// The same numbers as tests/image-editor.test.ts: a document means one picture in both kits.
import 'dart:convert';
import 'dart:math' as math;
import 'dart:ui';

import 'package:feeef_ui/image_editor/controller.dart';
import 'package:feeef_ui/image_editor/document.dart';
import 'package:feeef_ui/image_editor/geometry.dart';
import 'package:feeef_ui/image_editor/grade.dart';
import 'package:feeef_ui/image_editor/handles.dart';
import 'package:feeef_ui/image_editor/text_layout.dart';
import 'package:flutter_test/flutter_test.dart';

final doc = EditDocument.of('photo.jpg', 1000, 800);
Matcher near(Offset p, [double slack = 1e-6]) =>
    within(distance: slack, from: p, distanceFunction: _apart);
double _apart(Offset a, Offset b) => (a - b).distance;
EditDocument framed(EditFrame Function(EditFrame frame) to, [EditDocument? d]) {
  final of = d ?? doc;
  return of.copyWith(frame: to(of.frame));
}

List<double> crop(EditCrop c) => [c.x, c.y, c.width, c.height];

void main() {
  test('a saved document opens as it was; junk takes defaults and a newer '
      'version is refused', () {
    final full = doc.copyWith(
      adjust: {Adjustment.brightness: 0.3},
      filter: () => (id: 'vivid', strength: 0.5),
      background: () => '#ffffff',
      layers: const [
        EmojiLayer(id: 'a', x: 1, y: 2, rotation: 3, text: '🔥', size: 90),
        DrawingLayer(
          id: 'b',
          strokes: [
            EditStroke(
              brush: Brush.neon,
              color: '#ff0',
              width: 4,
              points: [0, 0, 5, 5],
            ),
          ],
        ),
      ],
    );
    final json = jsonEncode(full.toJson());
    expect(jsonEncode(EditDocument.parse(jsonDecode(json))!.toJson()), json);
    expect(EditDocument.parse({...full.toJson(), 'version': 2}), isNull);
    expect(EditDocument.parse('x'), isNull);
    final odd = EditDocument.parse({
      ...full.toJson(),
      'adjust': {'brightness': 9, 'nope': 1},
      'layers': [
        {'type': 'hologram'},
        {'type': 'text', 'text': 'hi', 'opacity': -4},
      ],
    })!;
    expect(odd.adjust, {Adjustment.brightness: 1});
    expect(odd.layers.single.opacity, 0);
    expect(doc.isUntouched, isTrue);
    expect(full.isUntouched, isFalse);
  });

  test('the frame maps the crop to the picture, and back', () {
    expect(frameMatrix(doc.frame).at(-500, -400), near(Offset.zero));
    final turned = turnedFrame(doc.frame);
    expect([turned.crop.width, turned.crop.height], [800, 1000]);
    // Clockwise: the top left corner goes to the top right.
    expect(frameMatrix(turned).at(-500, -400), near(const Offset(800, 0)));
    final m = frameMatrix(turned.copyWith(angle: 12, flip: true));
    expect((m.inverse * m).at(33, 44), near(const Offset(33, 44), 1e-9));
  });

  test('flip mirrors what is seen, whatever was turned before', () {
    final start = doc.frame.copyWith(
      turns: 1,
      angle: 10,
      crop: const EditCrop(30, -20, 300, 400),
    );
    final once = flippedFrame(start);
    final seen = turnMatrix(start).at(120, 75);
    expect(turnMatrix(once).at(120, 75), near(Offset(-seen.dx, seen.dy)));
    expect(flippedFrame(once).toJson(), start.toJson());
    var frame = start;
    for (var i = 0; i < 4; i++) {
      frame = turnedFrame(frame);
    }
    expect(frame.toJson(), start.toJson());
  });

  test('a layer is seen where it was put, on a turned and mirrored photo', () {
    final frame = doc.frame.copyWith(turns: 3, angle: -20, flip: true);
    final at = unplace(210, 90, 0, frame);
    final placed = place(
      EmojiLayer(
        id: 't',
        x: at.x,
        y: at.y,
        rotation: at.rotation,
        text: 'x',
        size: 10,
      ),
      frame,
    );
    expect(Offset(placed.x, placed.y), near(const Offset(210, 90), 1e-9));
    expect(placed.rotation, closeTo(0, 1e-9));
    expect(placed.mirror, isFalse);
    // A drawing turns over with the photo: its points land where the photo under them does.
    const ink = DrawingLayer(
      id: 'd',
      x: 40,
      y: 60,
      rotation: 15,
      scale: 2,
      strokes: [],
    );
    final onPhoto = (frameMatrix(frame) * Affine.place(40, 60, 15, 2)).at(
      12,
      -7,
    );
    expect(place(ink, frame).matrix.at(12, -7), near(onPhoto, 1e-9));
  });

  test('a crop never leaves the photo, however it is turned', () {
    for (final angle in const [0.0, 7.0, -30.0, 45.0]) {
      final d = framed((f) => f.copyWith(angle: angle));
      for (final c in const [
        EditCrop(0, 0, 1000, 800),
        EditCrop(900, -900, 300, 200),
        EditCrop(-50, 10, 5000, 100),
      ]) {
        final inside = insideCrop(d, c);
        expect(inside.width / inside.height, closeTo(c.width / c.height, 1e-9));
        for (final sx in const [1, -1]) {
          for (final sy in const [1, -1]) {
            final p = Affine.place(0, 0, -angle, 1).at(
              inside.x + sx * inside.width / 2,
              inside.y + sy * inside.height / 2,
            );
            expect(p.dx.abs(), lessThanOrEqualTo(500 + 1e-6));
            expect(p.dy.abs(), lessThanOrEqualTo(400 + 1e-6));
          }
        }
      }
    }
  });

  test(
    'a shape takes the most of the photo, or with padding goes around it',
    () {
      expect(crop(cropFor(doc, 1)), [0, 0, 800, 800]);
      expect(crop(cropFor(framed((f) => f.copyWith(pad: true)), 1)), [
        0,
        0,
        1000,
        1000,
      ]);
      expect(crop(cropFor(doc, null)), [0, 0, 1000, 800]);
    },
  );

  test('dragging a side keeps the other one and stops at the edge', () {
    const start = EditCrop(0, 0, 400, 400);
    expect(crop(draggedCrop(doc, start, (1, 0), 100, 0, 20)), [
      50,
      0,
      500,
      400,
    ]);
    final far = draggedCrop(doc, start, (1, 0), 9999, 0, 20);
    expect(far.x - far.width / 2, closeTo(-200, 0.1));
    expect(far.x + far.width / 2, closeTo(500, 0.1));
    final square = draggedCrop(
      framed((f) => f.copyWith(ratio: () => 1)),
      start,
      (1, 1),
      100,
      20,
      20,
    );
    expect(square.width, closeTo(square.height, 1e-6));
    expect(square.x - square.width / 2, closeTo(-200, 1e-6));
    expect(draggedCrop(doc, start, (-1, 0), 999, 0, 20).width, 20);
  });

  test('ink is touched on its line, not in its box', () {
    const arrow = ShapeLayer(
      id: 's',
      kind: ShapeKind.arrow,
      width: 200,
      bend: 0.5,
      stroke: 10,
    );
    const box = Rect.fromLTWH(-110, -10, 220, 80);
    expect(touchesLayer(arrow, box, const Offset(0, 50), 4), isTrue);
    expect(touchesLayer(arrow, box, const Offset(0, 5), 4), isFalse);
    final ink = recentred(
      const DrawingLayer(
        id: 'd',
        x: 10,
        rotation: 90,
        scale: 2,
        strokes: [
          EditStroke(color: '#fff', width: 2, points: [0, 0, 100, 0]),
        ],
      ),
    );
    expect(Offset(ink.x, ink.y), near(const Offset(10, 100)));
    expect(ink.strokes.single.points, [-50, 0, 50, 0]);
  });

  test('colours are the web kit\'s', () {
    expect(Grade.of().isPlain, isTrue);
    expect(Grade.of(filter: (id: 'noir', strength: 0)).isPlain, isTrue);
    final grey = Grade.of(filter: (id: 'mono', strength: 1))
        .color(0.9, 0.2, 0.4);
    expect(grey[0], closeTo(grey[1], 1e-6));
    final golden = Grade.of(
      adjust: {
        Adjustment.brightness: 0.2,
        Adjustment.contrast: 0.3,
        Adjustment.saturation: 0.1,
        Adjustment.warmth: 0.4,
        Adjustment.shadows: 0.5,
        Adjustment.highlights: -0.5,
        Adjustment.fade: 0.2,
      },
      filter: (id: 'film', strength: 0.7),
    ).color(0.6, 0.4, 0.2);
    for (final (i, value) in const [0.8023, 0.5038, 0.2397].indexed) {
      expect(golden[i], closeTo(value, 1e-4));
    }
  });

  test('words wrap at spaces and read in their own direction', () {
    double ten(String line) => line.length * 10;
    expect(wrapText('free delivery today', 130, ten), [
      'free delivery',
      'today',
    ]);
    expect(wrapText('a\nb', null, ten), ['a', 'b']);
    expect(wrapText('extraordinary', 20, ten), ['extraordinary']);
    expect(isRtl('-30% تخفيض'), isTrue);
    expect(isRtl('Sale تخفيض'), isFalse);
    const base = TextLayer(id: 't', text: 'Sale', size: 20);
    expect(layoutText(base, ten).size.width, 40);
    final burst = layoutText(base.copyWith(style: EditTextStyle.burst), ten);
    expect(burst.size.width, burst.size.height);
  });

  test('a movement is one step back, and a stroke after a stroke is one '
      'layer', () {
    final editor = ImageEditorController(doc)..addText('Hi');
    for (var i = 1; i <= 5; i++) {
      editor.update(editor.selected!.put(x: i.toDouble()), live: true);
    }
    editor
      ..commit()
      ..undo();
    expect(editor.doc.layers.single.x, 0);
    editor.redo();
    expect(editor.doc.layers.single.x, 5);
    editor.openTool(EditorTool.draw);
    for (final y in const [100.0, 200.0]) {
      editor
        ..beginStroke(Offset(100, y))
        ..extendStroke(Offset(300, y), Offset(100, y))
        ..endStroke();
    }
    expect(editor.doc.layers, hasLength(2));
    final ink = editor.doc.layers[1] as DrawingLayer;
    expect(ink.strokes, hasLength(2));
    final placed = place(ink, editor.doc.frame);
    expect(Offset(placed.x, placed.y), near(const Offset(200, 150), 0.1));
    editor
      ..undo()
      ..undo();
    expect(editor.doc.layers, hasLength(1));
  });

  test('an arrow goes from where the finger went down to where it lifted, '
      'mirrored too, and its ends follow the finger', () {
    for (final flip in const [false, true]) {
      final editor =
          ImageEditorController(framed((f) => f.copyWith(flip: flip)))
            ..setPen(mode: DrawMode.arrow)
            ..beginStroke(const Offset(100, 100))
            ..extendStroke(const Offset(400, 300), const Offset(100, 100))
            ..endStroke();
      (Offset, Offset) ends() {
        final arrow = editor.doc.layers.single as ShapeLayer;
        final m = place(arrow, editor.doc.frame).matrix;
        return (m.at(-arrow.width / 2, 0), m.at(arrow.width / 2, 0));
      }

      expect(ends().$1, near(const Offset(100, 100)));
      expect(ends().$2, near(const Offset(400, 300)));
      dragGrip(
        editor,
        editor.doc.layers.single,
        Grip.end,
        const Offset(400, 300),
        const Offset(200, 500),
      );
      editor.commit();
      expect(ends().$1, near(const Offset(100, 100)));
      expect(ends().$2, near(const Offset(200, 500)));
      editor
        ..beginStroke(const Offset(5, 5))
        ..endStroke();
      expect(editor.doc.layers, hasLength(1));
    }
  });

  test('a box keeps the corner across from the one that is dragged', () {
    final editor = ImageEditorController(doc)
      ..setPen(mode: DrawMode.rect)
      ..beginStroke(const Offset(100, 100))
      ..extendStroke(const Offset(300, 200), const Offset(100, 100))
      ..endStroke();
    final box = editor.doc.layers.single as ShapeLayer;
    dragGrip(
      editor,
      box,
      Grip.se,
      const Offset(300, 200),
      const Offset(360, 260),
    );
    final now = editor.doc.layers.single as ShapeLayer;
    final m = place(now, editor.doc.frame).matrix;
    expect(m.at(-now.width / 2, -now.height / 2), near(const Offset(100, 100)));
    expect(m.at(now.width / 2, now.height / 2), near(const Offset(360, 260)));
    expect(math.min(now.width, now.height), 160);
  });

  test('an AI picture of the same shape keeps the work; another shape starts '
      'from its full frame', () {
    final editor = ImageEditorController(
      framed((f) => f.copyWith(crop: const EditCrop(10, 0, 400, 400))),
    )..replacePhoto('b', 2000, 1600);
    expect(editor.doc.photo.width, 1000);
    expect(editor.doc.frame.crop.width, 400);
    editor.replacePhoto('c', 500, 500);
    expect(crop(editor.doc.frame.crop), [0, 0, 1000, 1000]);
    editor.undo();
    expect(editor.doc.photo.source, 'b');
  });
}

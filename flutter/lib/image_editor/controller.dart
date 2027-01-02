/// The editor's state: the document, its history, what is selected and which tool is open. Twin
/// `controller.ts`.
library;

import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/foundation.dart';

import 'document.dart';
import 'geometry.dart';

enum EditorTool { ai, crop, adjust, filters, text, draw, add }

/// What the draw tool does next: a brush or a shape.
enum DrawMode {
  pen,
  marker,
  neon,
  eraser,
  arrow,
  line,
  rect,
  ellipse;

  Brush? get brush => index < 4 ? Brush.values[index] : null;
  ShapeKind? get shape => index < 4 ? null : ShapeKind.values[index - 4];
}

/// Widths are shares of the kept picture's shorter side: a thick line looks as thick on any photo.
typedef EditorPen = ({DrawMode mode, String color, double width});
typedef MaskStroke = ({double width, List<double> points});

const _history = 100;

class ImageEditorController extends ChangeNotifier {
  ImageEditorController(this._doc, {this._tool});

  EditDocument _doc;
  EditorTool? _tool;
  String? _selected;
  EditorPen _pen = (mode: DrawMode.pen, color: '#ffffff', width: 0.014);
  List<MaskStroke>? _mask;
  List<EditDocument> _past = [];
  List<EditDocument> _future = [];

  /// The document before a movement that is still going on.
  EditDocument? _before;

  EditDocument get doc => _doc;
  EditorTool? get tool => _tool;
  EditLayer? get selected =>
      _doc.layers.where((layer) => layer.id == _selected).firstOrNull;
  EditorPen get pen => _pen;

  /// Painting what the AI should erase; null when it is not.
  List<MaskStroke>? get mask => _mask;
  bool get canUndo => _past.isNotEmpty;
  bool get canRedo => _future.isNotEmpty;

  /// The unit new things are sized in: the kept picture's shorter side.
  double get unit => math.min(_doc.frame.crop.width, _doc.frame.crop.height);

  // History -------------------------------------------------------------------------------------------

  /// Changes the document. [live] while a finger or slider is still moving: the whole movement is
  /// one step back.
  void change(EditDocument next, {bool live = false}) {
    if (!identical(next, _doc)) {
      _before ??= _doc;
      _doc = next;
      notifyListeners();
    }
    if (!live) commit();
  }

  /// Ends a live change.
  void commit() {
    final before = _before;
    _before = null;
    if (before == null || identical(before, _doc)) return;
    _past = [..._past.skip(math.max(0, _past.length - _history + 1)), before];
    _future = [];
    notifyListeners();
  }

  void _travel(List<EditDocument> from, List<EditDocument> to) {
    if (from.isEmpty) return;
    to.add(_doc);
    _doc = from.removeLast();
    if (selected == null) _selected = null;
    notifyListeners();
  }

  void undo() {
    commit();
    _travel(_past, _future);
  }

  void redo() {
    commit();
    _travel(_future, _past);
  }

  // Tools and selection -------------------------------------------------------------------------------

  /// Opens a tool, or closes it when it is open.
  void openTool(EditorTool? tool) {
    commit();
    _tool = tool == _tool && _selected == null ? null : tool;
    _selected = null;
    _mask = null;
    notifyListeners();
  }

  void select(String? id) {
    commit();
    if (id == _selected) return;
    _selected = id;
    if (id != null) {
      _tool = null;
      _mask = null;
    }
    notifyListeners();
  }

  void setPen({DrawMode? mode, String? color, double? width}) {
    _pen = (
      mode: mode ?? _pen.mode,
      color: color ?? _pen.color,
      width: width ?? _pen.width,
    );
    notifyListeners();
  }

  void setMask(List<MaskStroke>? mask) {
    _mask = mask;
    _selected = null;
    notifyListeners();
  }

  // The photo -----------------------------------------------------------------------------------------

  void setFrame(EditFrame frame, {bool live = false}) =>
      change(_doc.copyWith(frame: frame), live: live);

  /// Holds the crop to a shape, or around the whole photo with [pad].
  void setRatio(double? ratio, {bool? pad}) {
    final was = _doc.frame;
    final frame = was.copyWith(ratio: () => ratio, pad: pad);
    final free = ratio == null && !frame.pad && !was.pad;
    setFrame(
      free
          ? frame
          : frame.copyWith(crop: cropFor(_doc.copyWith(frame: frame), ratio)),
    );
  }

  void setAdjust(Adjustment key, double value, {bool live = false}) => change(
    _doc.copyWith(
      adjust: {
        for (final e in _doc.adjust.entries)
          if (e.key != key) e.key: e.value,
        if (value != 0) key: value,
      },
    ),
    live: live,
  );
  void setFilter(EditFilter? filter, {bool live = false}) =>
      change(_doc.copyWith(filter: () => filter), live: live);
  void setBackground(String? background, {bool live = false}) =>
      change(_doc.copyWith(background: () => background), live: live);

  /// Puts another picture under the layers (an AI result). One of another shape starts from its
  /// full frame.
  void replacePhoto(String source, double width, double height) {
    final photo = _doc.photo;
    final same = (width / height / (photo.width / photo.height) - 1).abs();
    // The same shape at another size keeps every position: lengths stay in the old photo's pixels.
    if (same < 0.02) {
      return change(
        _doc.copyWith(
          photo: (source: source, width: photo.width, height: photo.height),
        ),
      );
    }
    final next = _doc.copyWith(
      photo: (
        source: source,
        width: photo.width,
        height: photo.width * height / width,
      ),
    );
    final size = turnedSize(next);
    change(
      next.copyWith(
        frame: _doc.frame.copyWith(
          angle: 0,
          ratio: () => null,
          pad: false,
          crop: EditCrop(0, 0, size.width, size.height),
        ),
      ),
    );
  }

  // Layers --------------------------------------------------------------------------------------------

  void _layers(List<EditLayer> layers, {bool live = false}) =>
      change(_doc.copyWith(layers: layers), live: live);

  /// Adds a layer in the middle of what is kept, upright as it is seen.
  void _add(EditLayer layer) {
    final frame = _doc.frame;
    final at = unplace(frame.crop.width / 2, frame.crop.height / 2, 0, frame);
    final placed = layer.put(
      x: at.x,
      y: at.y,
      rotation: at.rotation + layer.rotation,
    );
    _layers([..._doc.layers, placed]);
    select(placed.id);
  }

  void addText(
    String text, {
    EditTextStyle style = EditTextStyle.label,
    String color = '#ffffff',
    String accent = '#17261b',
    double rotation = 0,
    double size = 0.1,
  }) => _add(
    TextLayer(
      id: layerId(),
      text: text,
      style: style,
      size: unit * size,
      color: color,
      accent: accent,
      rotation: rotation,
    ),
  );
  void addEmoji(String text) =>
      _add(EmojiLayer(id: layerId(), text: text, size: unit * 0.22));
  void addImage(String source, double width, double height) {
    final fit = unit * 0.5 / math.max(width, height);
    _add(
      ImageLayer(
        id: layerId(),
        source: source,
        width: width * fit,
        height: height * fit,
      ),
    );
  }

  /// Puts [layer] in the place of the one with its id.
  void update(EditLayer layer, {bool live = false}) => _layers([
    for (final l in _doc.layers) l.id == layer.id ? layer : l,
  ], live: live);

  /// Puts a layer where it should be seen.
  void move(EditLayer layer, Placed to, {bool live = false}) {
    final at = unplace(to.x, to.y, to.rotation, _doc.frame);
    update(
      layer.put(
        x: at.x,
        y: at.y,
        rotation: at.rotation,
        scale: to.scale.clamp(0.01, 100),
      ),
      live: live,
    );
  }

  void nudge(double dx, double dy) {
    final layer = selected;
    if (layer == null || layer.locked) return;
    final placed = place(layer, _doc.frame);
    move(layer, placed.to(placed.x + dx, placed.y + dy));
  }

  void remove(String id) {
    if (_selected == id) _selected = null;
    _layers([
      for (final l in _doc.layers)
        if (l.id != id) l,
    ]);
  }

  void duplicate(String id) {
    final layer = _doc.layers.where((l) => l.id == id).firstOrNull;
    if (layer == null) return;
    final placed = place(layer, _doc.frame);
    final aside = unit * 0.05;
    final at = unplace(
      placed.x + aside,
      placed.y + aside,
      placed.rotation,
      _doc.frame,
    );
    final copy = layer.put(
      id: layerId(),
      x: at.x,
      y: at.y,
      rotation: at.rotation,
    );
    _layers([
      for (final l in _doc.layers) ...[l, if (l.id == id) copy],
    ]);
    select(copy.id);
  }

  /// Moves a layer in the stack; 0 is the back.
  void reorder(int from, int to) {
    final next = [..._doc.layers];
    next.insert(to, next.removeAt(from));
    _layers(next);
  }

  void toFront(String id) => reorder(
    _doc.layers.indexWhere((l) => l.id == id),
    _doc.layers.length - 1,
  );

  /// Swaps an image layer's picture (an AI result), keeping its width.
  void replaceImage(
    ImageLayer layer,
    String source,
    double width,
    double height,
  ) => update(
    layer.copyWith(source: source, height: layer.width * height / width),
  );

  // Drawing -------------------------------------------------------------------------------------------

  /// Starts a stroke at [at] (in the kept picture). Strokes drawn one after another are one layer.
  void beginStroke(Offset at) {
    final frame = _doc.frame;
    if (_pen.mode.shape case final kind?) {
      final place = unplace(at.dx, at.dy, 0, frame);
      _layers([
        ..._doc.layers,
        ShapeLayer(
          id: layerId(),
          x: place.x,
          y: place.y,
          rotation: place.rotation,
          kind: kind,
          width: 1,
          height: kind.isLine ? 0 : 1,
          bend: kind == ShapeKind.arrow ? 0.16 : 0,
          color: _pen.color,
          stroke: _pen.width * unit,
        ),
      ], live: true);
      return;
    }
    final brush = _pen.mode.brush!;
    final wide = brush == Brush.marker || brush == Brush.eraser;
    final stroke = EditStroke(
      brush: brush,
      color: _pen.color,
      width: _pen.width * unit * (wide ? 2.4 : 1),
      points: const [],
    );
    final last = _doc.layers.lastOrNull;
    if (last is DrawingLayer && !last.hidden && !last.locked) {
      update(last.withStrokes([...last.strokes, stroke]), live: true);
    } else if (brush == Brush.eraser) {
      return;
    } else {
      _layers([
        ..._doc.layers,
        DrawingLayer(id: layerId(), strokes: [stroke]),
      ], live: true);
    }
    extendStroke(at, at);
  }

  /// Goes on with it to [to]; [start] is where it began.
  void extendStroke(Offset to, Offset start) {
    final layer = _doc.layers.lastOrNull;
    if (layer == null || _before == null) return;
    final frame = _doc.frame;
    if (layer is ShapeLayer) {
      final centre = (start + to) / 2, by = to - start;
      // Mirrored shapes run the other way, so they still point where the finger went.
      final angle = layer.kind.isLine
          ? by.direction * 180 / math.pi + (frame.flip ? 180 : 0)
          : 0.0;
      final at = unplace(centre.dx, centre.dy, angle, frame);
      update(
        layer
            .copyWith(
              width: math.max(1, layer.kind.isLine ? by.distance : by.dx.abs()),
              height: layer.kind.isLine ? 0 : math.max(1, by.dy.abs()),
            )
            .put(x: at.x, y: at.y, rotation: at.rotation),
        live: true,
      );
    } else if (layer is DrawingLayer) {
      final p = place(layer, frame).matrix.inverse(to);
      final stroke = layer.strokes.last;
      update(
        layer.withStrokes([
          ...layer.strokes.take(layer.strokes.length - 1),
          stroke.withPoints([...stroke.points, p.dx, p.dy]),
        ]),
        live: true,
      );
    }
  }

  /// Ends it. A shape too small to see was a tap: it is dropped.
  void endStroke() {
    final layer = _doc.layers.lastOrNull;
    if (_before == null || layer == null) return;
    if (layer is ShapeLayer &&
        math.max(layer.width, layer.height) < unit * 0.02) {
      return cancelLive();
    }
    if (layer is DrawingLayer) update(recentred(layer), live: true);
    commit();
  }

  /// Drops a live change: a stroke that turned out to be a pinch.
  void cancelLive() {
    final before = _before;
    if (before == null) return;
    _before = null;
    _doc = before;
    notifyListeners();
  }
}

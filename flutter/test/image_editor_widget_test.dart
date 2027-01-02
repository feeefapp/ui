// The editor in a page: fingers, words, AI and leaving.
import 'dart:async';
import 'dart:ui' as ui;

import 'package:feeef_ui/feeef_ui.dart' hide Action;
import 'package:feeef_ui/image_editor/context.dart' show EditorScope;
import 'package:feeef_ui/image_editor/controller.dart';
import 'package:feeef_ui/image_editor/stage.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

Future<Uint8List> picture(int width, int height, Color color) async {
  final recorder = ui.PictureRecorder();
  Canvas(recorder).drawColor(color, BlendMode.src);
  final image = await recorder.endRecording().toImage(width, height);
  final data = await image.toByteData(format: ui.ImageByteFormat.png);
  return data!.buffer.asUint8List();
}

/// Lets real decoding and painting happen, then the frames they cause.
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 4; i++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 40)),
    );
    await tester.pump(const Duration(milliseconds: 400));
  }
}

void main() {
  late Uint8List red;
  Object? out;
  var closed = false;

  Future<ImageEditorController> open(
    WidgetTester tester, {
    Size size = const Size(390, 844),
    EditorPreset preset = EditorPreset.product,
    Future<EditorImage> Function(AiRequest request)? onAi,
    FutureOr<Object?> Function(EditResult result)? onDone,
  }) async {
    tester.view
      ..physicalSize = size
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    red = (await tester.runAsync(
      () => picture(400, 300, const Color(0xffcc2222)),
    ))!;
    out = null;
    closed = false;
    late BuildContext page;
    await tester.pumpWidget(
      WidgetsApp(
        color: const Color(0xffffffff),
        pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
          settings: settings,
          pageBuilder: (context, _, _) => builder(context),
        ),
        home: I18nProvider(
          locale: 'en',
          child: ThemeModeProvider(
            child: Builder(
              builder: (context) {
                page = context;
                return const SizedBox.expand();
              },
            ),
          ),
        ),
      ),
    );
    unawaited(
      showImageEditor<Object?>(
        page,
        source: EditorImage.bytes(red),
        preset: preset,
        onAi: onAi,
        onDone: onDone ?? (result) => result.document,
      ).then((value) {
        out = value;
        closed = true;
      }),
    );
    await tester.pump();
    await settle(tester);
    return EditorScope.of(tester.element(find.byType(EditorStage))).editor;
  }

  Future<void> tap(WidgetTester tester, String label) async {
    await tester.tap(find.bySemanticsLabel(label).first);
    await settle(tester);
  }

  testWidgets('two fingers turn and grow the selected layer, and it is one '
      'step back', (tester) async {
    final editor = await open(tester);
    editor.addEmoji('x');
    await settle(tester);
    final before = editor.doc.layers.single;
    final at = tester
        .widget<EditorStage>(find.byType(EditorStage))
        .selection
        .value!
        .center;
    // The layer is small: one finger on it is enough, whichever lands first.
    final b = await tester.startGesture(at.translate(0, -80), pointer: 2);
    final a = await tester.startGesture(at, pointer: 1);
    await b.moveTo(at.translate(-160, 0));
    await tester.pump();
    await a.up();
    await b.up();
    await settle(tester);
    final after = editor.doc.layers.single;
    expect(after.scale, closeTo(before.scale * 2, 0.01));
    expect((after.rotation - before.rotation).abs(), closeTo(90, 0.5));
    editor.undo();
    expect(editor.doc.layers.single.scale, before.scale);
  });

  testWidgets('a pinch on the photo zooms and edits nothing', (tester) async {
    final editor = await open(tester);
    final was = editor.doc;
    final centre = tester.getCenter(find.byType(EditorStage));
    final a = await tester.startGesture(centre.translate(-40, 0), pointer: 1);
    final b = await tester.startGesture(centre.translate(40, 0), pointer: 2);
    await b.moveTo(centre.translate(160, 0));
    await a.up();
    await b.up();
    await settle(tester);
    expect(identical(editor.doc, was), isTrue);
  });

  testWidgets('a second finger takes back the stroke the first began', (
    tester,
  ) async {
    final editor = await open(tester);
    await tap(tester, 'Draw');
    final at = tester.getCenter(find.byType(EditorStage)).translate(0, -140);
    final a = await tester.startGesture(at, pointer: 1);
    await a.moveBy(const Offset(30, 0));
    expect(editor.doc.layers, hasLength(1));
    final b = await tester.startGesture(at.translate(60, 0), pointer: 2);
    await a.up();
    await b.up();
    await settle(tester);
    expect(editor.doc.layers, isEmpty);
    await tester.dragFrom(at, const Offset(40, 10));
    await settle(tester);
    expect(editor.doc.layers.single, isA<DrawingLayer>());
  });

  testWidgets('words are typed into the chosen text', (tester) async {
    final editor = await open(tester);
    await tap(tester, 'Text');
    tester.testTextInput.enterText('Sale');
    await tester.pump();
    expect((editor.doc.layers.single as TextLayer).text, 'Sale');
    // Only what fits over the keyboard stays.
    expect(find.bySemanticsLabel('Filters'), findsNothing);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await settle(tester);
    expect(editor.selected, isNull);
    expect(find.bySemanticsLabel('Filters'), findsWidgets);
  });

  testWidgets('the AI gets the photo, its picture takes the place, and a '
      'failure keeps the work', (tester) async {
    AiRequest? asked;
    var fail = false;
    final blue = (await tester.runAsync(
      () => picture(400, 300, const Color(0xff2222cc)),
    ))!;
    final editor = await open(
      tester,
      onAi: (request) async {
        asked = request;
        if (fail) throw StateError('no');
        return EditorImage.bytes(blue);
      },
    );
    await tap(tester, 'AI');
    await tap(tester, 'Remove background');
    expect(asked!.action, AiAction.removeBackground);
    expect(asked!.image, red);
    final now = editor.doc.photo.source;
    fail = true;
    await tap(tester, 'Remove background');
    expect(tester.takeException(), isA<StateError>());
    expect(editor.doc.photo.source, now);
    expect(find.textContaining('could not finish'), findsOneWidget);
    editor.undo();
    expect(editor.doc.photo.source, isNot(now));
  });

  testWidgets('Done waits, then closes with the value; leaving asks first', (
    tester,
  ) async {
    final wait = Completer<void>();
    final editor = await open(
      tester,
      onDone: (result) async {
        await wait.future;
        return 'kept';
      },
    );
    editor.addEmoji('x');
    await settle(tester);
    await tap(tester, 'Close');
    expect(find.text('Leave without saving?'), findsOneWidget);
    await tester.tap(find.text('Keep editing'));
    await settle(tester);
    expect(closed, isFalse);
    await tester.tap(find.text('Done'));
    await tester.pump();
    expect(closed, isFalse);
    wait.complete();
    await settle(tester);
    expect(out, 'kept');
  });

  testWidgets('the file is a JPEG, and a PNG when something is see-through', (
    tester,
  ) async {
    late EditFile plain, small;
    final editor = await open(
      tester,
      size: const Size(1200, 800),
      onDone: (result) async {
        plain = await result.toFile(format: EditImageFormat.png);
        small = await result.toFile(maxSide: 200);
        return null;
      },
    );
    editor.setAdjust(Adjustment.brightness, 0.3);
    await tester.tap(find.text('Done'));
    for (var i = 0; i < 20 && !closed; i++) {
      await settle(tester);
    }
    expect(closed, isTrue);
    expect(plain.format, EditImageFormat.png);
    expect(small.format, EditImageFormat.jpeg);
    final image = (await tester.runAsync(
      () async => (await (await ui.instantiateImageCodec(
        small.bytes,
      )).getNextFrame()).image,
    ))!;
    expect((image.width, image.height), (200, 150));
  });
}

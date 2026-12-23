import 'dart:ui' as ui;

import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

/// A page of two square thumbnails (a wide and a tall picture) that open the viewer.
class _Page extends StatelessWidget {
  const _Page(this.items);
  final List<MediaViewerItem> items;

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topLeft,
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final (i, item) in items.indexed)
          MediaViewerSource(
            id: item.id,
            radius: 12,
            child: GestureDetector(
              onTap: () => showMediaViewer(context, items: items, index: i),
              child: SizedBox.square(
                key: ValueKey('thumb-$i'),
                dimension: 80,
                child: const ColoredBox(color: Color(0xFF00FF00)),
              ),
            ),
          ),
      ],
    ),
  );
}

void main() {
  Widget block(BuildContext context) => ColoredBox(
    key: const ValueKey('media'),
    color: MediaViewerActive.of(context)
        ? const Color(0xFFFF0000)
        : const Color(0xFF880000),
  );
  final items = [
    MediaViewerItem(
      id: 'a',
      label: 'Photo A',
      title: 'Amine',
      size: const Size(1600, 800),
      builder: block,
    ),
    MediaViewerItem(
      id: 'b',
      label: 'Photo B',
      caption: 'The box',
      size: const Size(500, 1000),
      builder: block,
    ),
  ];

  Future<void> pump(
    WidgetTester tester, {
    List<MediaViewerItem>? shown,
    bool rtl = false,
  }) async {
    tester.view
      ..physicalSize = const Size(400, 800)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      I18nProvider(
        locale: rtl ? 'ar' : 'en',
        child: ThemeProvider(
          child: WidgetsApp(
            color: const Color(0xFFFFFFFF),
            pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
              settings: settings,
              pageBuilder: (context, _, _) => builder(context),
            ),
            home: _Page(shown ?? items),
          ),
        ),
      ),
    );
  }

  Finder media(String label) => find.bySemanticsLabel(label);
  Rect at(WidgetTester tester, String label) => tester.getRect(
    find.descendant(of: media(label), matching: find.byType(FittedBox)).first,
  );
  Finder close() =>
      find.byWidgetPredicate((w) => w is IconButton && w.ariaLabel == 'Close');

  testWidgets('grows out of its thumbnail and goes back into it', (
    tester,
  ) async {
    await pump(tester);
    await tester.tap(find.byKey(const ValueKey('thumb-0')));
    await tester.pump();
    expect(at(tester, 'Photo A'), const Rect.fromLTWH(0, 0, 80, 80));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 80));
    final midway = at(tester, 'Photo A');
    expect(midway.width, inExclusiveRange(80, 400));
    await tester.pumpAndSettle();
    expect(at(tester, 'Photo A'), const Rect.fromLTWH(0, 300, 400, 200));
    // The picture is in one place at a time.
    Visibility home() => tester.widget(
      find
          .ancestor(
            of: find.byKey(const ValueKey('thumb-0'), skipOffstage: false),
            matching: find.byType(Visibility, skipOffstage: false),
          )
          .first,
    );
    expect(home().visible, isFalse);

    await tester.tap(close());
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(at(tester, 'Photo A').width, inExclusiveRange(80, 400));
    await tester.pumpAndSettle();
    expect(media('Photo A'), findsNothing);
    expect(home().visible, isTrue);
  });

  testWidgets('a swipe goes to the next one, and closing finds its thumbnail', (
    tester,
  ) async {
    await pump(tester);
    await tester.tap(find.byKey(const ValueKey('thumb-0')));
    await tester.pumpAndSettle();
    expect(find.text('Amine'), findsOneWidget);
    expect(find.text('1 of 2'), findsOneWidget);
    await tester.fling(media('Photo A'), const Offset(-250, 0), 900);
    await tester.pumpAndSettle();
    expect(find.text('The box'), findsOneWidget);
    expect(at(tester, 'Photo B'), const Rect.fromLTWH(0, 0, 400, 800));

    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    Rect? last;
    for (var i = 0; i < 60 && media('Photo B').evaluate().isNotEmpty; i++) {
      last = at(tester, 'Photo B');
      await tester.pump(const Duration(milliseconds: 16));
    }
    expect(last!.left, closeTo(80, 2));
    expect(last.width, closeTo(80, 2));
  });

  testWidgets('a pull follows the finger, then closes or springs back', (
    tester,
  ) async {
    await pump(tester);
    await tester.tap(find.byKey(const ValueKey('thumb-0')));
    await tester.pumpAndSettle();
    final gesture = await tester.startGesture(const Offset(200, 400));
    await gesture.moveBy(const Offset(0, 20));
    await gesture.moveBy(const Offset(10, 60));
    await tester.pump();
    final pulled = at(tester, 'Photo A');
    expect(pulled.center.dy, greaterThan(455));
    expect(pulled.width, lessThan(400));
    await tester.pump(const Duration(milliseconds: 200));
    await gesture.up();
    await tester.pumpAndSettle();
    expect(at(tester, 'Photo A'), const Rect.fromLTWH(0, 300, 400, 200));

    await tester.timedDragFrom(
      const Offset(200, 400),
      const Offset(0, 260),
      const Duration(milliseconds: 200),
    );
    await tester.pumpAndSettle();
    expect(media('Photo A'), findsNothing);
  });

  testWidgets('a tap hides the bars; a double tap zooms, and pages stay', (
    tester,
  ) async {
    await pump(tester);
    await tester.tap(find.byKey(const ValueKey('thumb-0')));
    await tester.pumpAndSettle();
    double bars() => tester
        .widget<AnimatedOpacity>(
          find.ancestor(of: close(), matching: find.byType(AnimatedOpacity)),
        )
        .opacity;
    await tester.tapAt(const Offset(200, 400));
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pumpAndSettle();
    expect(bars(), 0);
    await tester.tapAt(const Offset(200, 400));
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pumpAndSettle();
    expect(bars(), 1);

    await tester.tapAt(const Offset(200, 400));
    await tester.pump(const Duration(milliseconds: 60));
    await tester.tapAt(const Offset(200, 400));
    await tester.pumpAndSettle();
    expect(at(tester, 'Photo A').width, closeTo(1000, 1));
    await tester.fling(media('Photo A'), const Offset(-150, 0), 900);
    await tester.pumpAndSettle();
    expect(find.text('1 of 2'), findsOneWidget);
    await tester.tap(close());
    await tester.pumpAndSettle();
    expect(media('Photo A'), findsNothing);
  });

  testWidgets('arrow keys follow the reading direction', (tester) async {
    await pump(tester, rtl: true);
    await tester.tap(find.byKey(const ValueKey('thumb-0')));
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(find.text('The box'), findsNothing);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(find.text('The box'), findsOneWidget);
  });

  testWidgets('a picture without a size takes its own', (tester) async {
    final image = await tester.runAsync(() async {
      final recorder = ui.PictureRecorder();
      Canvas(recorder).drawRect(
        const Rect.fromLTWH(0, 0, 40, 10),
        Paint()..color = const Color(0xFF0000FF),
      );
      final picture = await recorder.endRecording().toImage(40, 10);
      final bytes = await picture.toByteData(format: ui.ImageByteFormat.png);
      return MemoryImage(bytes!.buffer.asUint8List());
    });
    await pump(
      tester,
      shown: [MediaViewerItem.image(id: 'p', label: 'Photo', image: image!)],
    );
    await tester.tap(find.byKey(const ValueKey('thumb-0')));
    await tester.pump();
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pumpAndSettle();
    expect(at(tester, 'Photo'), const Rect.fromLTWH(0, 350, 400, 100));
  });
}

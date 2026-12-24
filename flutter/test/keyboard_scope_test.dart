import 'package:feeef_ui/containers/sheet.dart';
import 'package:feeef_ui/chat/message_list.dart';
import 'package:feeef_ui/containers/tab_view.dart';
import 'package:feeef_ui/icons/lucide.dart';
import 'package:feeef_ui/platform/keyboard_scope.dart';
import 'package:feeef_ui/scroll/metrics.dart';
import 'package:feeef_ui/theme.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

const screen = Size(390, 800);
const keyboard = 300.0, indicator = 34.0;

/// The engine's inset, and where the finger holds the keyboard.
final engine = ValueNotifier<double>(0);
double real = 0;

Widget app(Widget child) => Directionality(
  textDirection: TextDirection.ltr,
  child: ThemeProvider(
    brightness: Brightness.light,
    child: ValueListenableBuilder(
      valueListenable: engine,
      builder: (context, inset, child) => MediaQuery(
        data: MediaQueryData(
          size: screen,
          viewInsets: EdgeInsets.only(bottom: inset),
          viewPadding: const EdgeInsets.only(bottom: indicator),
          padding: EdgeInsets.only(
            bottom: (indicator - inset).clamp(0, indicator),
          ),
        ),
        child: child!,
      ),
      child: KeyboardScope(child: TapRegionSurface(child: child)),
    ),
  ),
);

const composer = Key('composer');

Widget chat() => TabView(
  value: 'chat',
  onChange: (_) {},
  minimize: TabMinimize.never,
  tabs: [
    Tab(
      id: 'chat',
      label: 'Chat',
      icon: const LucideX(),
      content: MessageList<int>(
        messages: [for (var i = 0; i < 60; i++) i],
        getId: (m) => '$m',
        getTime: (m) => DateTime(2026, 1, 1, 10, m),
        renderMessage: (m, _) => SizedBox(height: 40, child: Text('m$m')),
        bottom: const SizedBox(key: composer, height: 48),
      ),
    ),
    const Tab(id: 'more', label: 'More', icon: LucideX(), content: SizedBox()),
  ],
);

void main() {
  setUp(() {
    engine.value = 0;
    real = 0;
    KeyboardScope.debugHeight = () => real;
  });
  tearDown(() => KeyboardScope.debugHeight = null);

  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view
      ..physicalSize = screen
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(app(child));
    await tester.pumpAndSettle();
  }

  void set(double inset) => engine.value = real = inset;

  double composerGap(WidgetTester tester) =>
      screen.height - tester.getBottomLeft(find.byKey(composer)).dy;
  double barTop(WidgetTester tester) => tester.getTopLeft(find.text('Chat')).dy;
  double barOpacity(WidgetTester tester) => tester
      .widget<Opacity>(
        find
            .ancestor(of: find.text('Chat'), matching: find.byType(Opacity))
            .last,
      )
      .opacity;

  test('the bar gives way over twice its room', () {
    expect(tabBarPresence(0, 48), 1);
    expect(tabBarPresence(48, 48), 0.5);
    expect(tabBarPresence(300, 48), 0);
    // The float over it never dips while the keyboard rises.
    var last = 0.0;
    for (var k = 0.0; k <= 300; k += 2) {
      final safe = (indicator - k).clamp(0.0, indicator);
      final p = tabBarPresence((k - indicator).clamp(0, 300), 48);
      final at = k + floatingBottomBase(8, safe, 48 * p, p);
      expect(at, greaterThanOrEqualTo(last - 0.001), reason: 'at $k');
      last = at;
    }
  });

  testWidgets(
    'the bar stays in its place under the keyboard and the reply box rides it',
    (tester) async {
      await pump(tester, chat());
      final rest = composerGap(tester), bar = barTop(tester);
      var last = rest;
      for (final k in [10.0, 34.0, 60.0, 120.0, 220.0, keyboard]) {
        set(k);
        await tester.pump();
        expect(composerGap(tester), greaterThanOrEqualTo(last - 0.01));
        expect(barTop(tester), closeTo(bar, 0.01), reason: 'at $k');
        last = composerGap(tester);
      }
      expect(composerGap(tester), keyboard + 8);
      expect(barOpacity(tester), 0);
      set(0);
      await tester.pumpAndSettle();
      expect(composerGap(tester), rest);
      expect(barOpacity(tester), 1);
    },
  );

  testWidgets(
    'the keyboard follows the finger, with the reply box and the messages',
    (tester) async {
      await pump(tester, chat());
      final rest = composerGap(tester);
      set(keyboard);
      await tester.pumpAndSettle();

      final finger = await tester.startGesture(const Offset(200, 200));
      await finger.moveBy(const Offset(0, 40));
      await tester.pump();
      await finger.moveBy(const Offset(0, 40));
      await tester.pump();
      final row = find.text('m50');
      final before = tester.getTopLeft(row).dy;

      // At the keyboard's edge: both move 1:1, and the row stays under the finger.
      await finger.moveBy(const Offset(0, 100));
      real = keyboard - 100;
      await tester.pump();
      expect(composerGap(tester), keyboard - 100 + 8);
      expect(tester.getTopLeft(row).dy, closeTo(before + 100, 0.5));
      expect(barOpacity(tester), 0);

      await finger.moveBy(const Offset(0, -60));
      real = keyboard - 40;
      await tester.pump();
      expect(composerGap(tester), keyboard - 40 + 8);
      expect(tester.getTopLeft(row).dy, closeTo(before + 40, 0.5));

      // Released on the way down: UIKit takes it away, the engine hears of it late.
      await finger.up();
      real = 0;
      await tester.pump();
      engine.value = 200;
      await tester.pump(const Duration(milliseconds: 16));
      expect(composerGap(tester), lessThan(rest));
      engine.value = 0;
      await tester.pumpAndSettle();
      expect(composerGap(tester), rest);
      expect(barOpacity(tester), 1);
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets(
    "the real keyboard's place wins over the engine's guess, from the first frame",
    (tester) async {
      await pump(tester, chat());
      final rest = composerGap(tester);
      engine.value = 200;
      real = 40;
      await tester.pump();
      final first = composerGap(tester);
      expect(first, inInclusiveRange(rest, rest + 40));
      real = 250;
      await tester.pump();
      expect(composerGap(tester), 250 + 8);
      set(keyboard);
      await tester.pumpAndSettle();
      expect(composerGap(tester), keyboard + 8);
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets(
    'a focused field low in a form stays in view as the real keyboard rises',
    (tester) async {
      final focus = FocusNode();
      final text = TextEditingController();
      addTearDown(focus.dispose);
      addTearDown(text.dispose);
      await pump(
        tester,
        KeyboardInset(
          child: ListView(
            children: [
              const SizedBox(height: 700),
              EditableText(
                controller: text,
                focusNode: focus,
                style: const TextStyle(fontSize: 14),
                cursorColor: const Color(0xFF000000),
                backgroundCursorColor: const Color(0xFF000000),
              ),
              const SizedBox(height: 700),
            ],
          ),
        ),
      );
      focus.requestFocus();
      await tester.pump();
      // The engine is done before the keyboard moves.
      engine.value = keyboard;
      await tester.pump();
      for (final height in [20.0, 150.0, 290.0, keyboard]) {
        real = height;
        await tester.pump();
        await tester.pump();
        expect(
          tester.getBottomLeft(find.byType(EditableText)).dy,
          lessThanOrEqualTo(screen.height - height),
          reason: 'at $height',
        );
      }
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets(
    'a sideways drag and a drag that scrolls nothing leave the keyboard',
    (tester) async {
      final calls = <Object?>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel('feeef_ui/keyboard'),
        (call) async => calls.add(call.arguments),
      );
      await pump(
        tester,
        Column(
          children: [
            SizedBox(
              height: 100,
              child: ListView(
                scrollDirection: Axis.horizontal,
                children: const [SizedBox(width: 2000)],
              ),
            ),
            const Expanded(child: SizedBox.expand()),
          ],
        ),
      );
      set(keyboard);
      await tester.pump();
      await tester.dragFrom(const Offset(200, 50), const Offset(-100, 0));
      await tester.dragFrom(const Offset(200, 300), const Offset(0, 100));
      expect(calls, isNot(contains(true)));
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets(
    'iOS: a tap outside the field hides the keyboard, the end of a drag does not',
    (tester) async {
      final focus = FocusNode();
      addTearDown(focus.dispose);
      await pump(
        tester,
        Column(
          children: [
            EditableText(
              controller: TextEditingController(),
              focusNode: focus,
              style: const TextStyle(),
              cursorColor: const Color(0xFF000000),
              backgroundCursorColor: const Color(0xFF000000),
            ),
            Expanded(child: chat()),
          ],
        ),
      );
      focus.requestFocus();
      set(keyboard);
      await tester.pump();
      Iterable<String> calls() =>
          tester.testTextInput.log.map((call) => call.method);
      tester.testTextInput.log.clear();
      await tester.dragFrom(const Offset(200, 200), const Offset(0, 100));
      await tester.pump();
      expect(calls(), isNot(contains('TextInput.hide')));
      await tester.tapAt(const Offset(200, 200));
      await tester.pump();
      expect(calls(), contains('TextInput.hide'));
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets(
    'iOS: the field typed into rises clear of the keyboard and of a dock',
    (tester) async {
      final focus = FocusNode();
      addTearDown(focus.dispose);
      const dock = Key('dock');
      await pump(
        tester,
        Overlay(
          initialEntries: [
            OverlayEntry(
              builder: (_) => Sheet(
                open: true,
                label: 'Form',
                title: const Text('Form'),
                dock: const SizedBox(key: dock, height: 48),
                child: Column(
                  children: [
                    for (var i = 0; i < 20; i++)
                      SizedBox(
                        height: 60,
                        child: i != 8
                            ? null
                            : Center(
                                child: EditableText(
                                  controller: TextEditingController(),
                                  focusNode: focus,
                                  style: const TextStyle(fontSize: 16),
                                  cursorColor: const Color(0xFF000000),
                                  backgroundCursorColor: const Color(
                                    0xFF000000,
                                  ),
                                ),
                              ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      );
      focus.requestFocus();
      await tester.pump();
      engine.value = keyboard;
      for (var k = 0.0; k <= keyboard; k += keyboard / 10) {
        real = k;
        await tester.pump(const Duration(milliseconds: 16));
      }
      await tester.pumpAndSettle();
      expect(
        tester.getBottomLeft(find.byType(EditableText)).dy,
        lessThanOrEqualTo(tester.getTopLeft(find.byKey(dock)).dy),
      );
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets('Android: scrolling a list hides the keyboard', (tester) async {
    KeyboardScope.debugHeight = null;
    final focus = FocusNode();
    addTearDown(focus.dispose);
    await pump(
      tester,
      Column(
        children: [
          EditableText(
            controller: TextEditingController(),
            focusNode: focus,
            style: const TextStyle(),
            cursorColor: const Color(0xFF000000),
            backgroundCursorColor: const Color(0xFF000000),
          ),
          Expanded(child: chat()),
        ],
      ),
    );
    focus.requestFocus();
    await tester.pump();
    tester.testTextInput.log.clear();
    await tester.dragFrom(const Offset(200, 200), const Offset(0, 100));
    expect(
      tester.testTextInput.log.map((c) => c.method),
      contains('TextInput.hide'),
    );
  });
}

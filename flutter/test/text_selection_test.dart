import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide RadioGroup;
import 'package:flutter_test/flutter_test.dart';

const _phones = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

/// A plain app, as an app without Material is: the theme and the language sit under the overlay
/// the menu floats in, so the menu has to carry them.
Widget _app(
  Widget child, {
  String locale = 'en',
  Brightness brightness = Brightness.light,
  bool systemMenu = false,
  Alignment alignment = Alignment.center,
  double width = 320,
}) => WidgetsApp(
  color: const Color(0xFF000000),
  pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  builder: (context, home) => MediaQuery(
    data: MediaQuery.of(context)
        .copyWith(supportsShowingSystemContextMenu: systemMenu),
    child: home!,
  ),
  home: I18nProvider(
    locale: locale,
    child: ThemeProvider(
      brightness: brightness,
      child: Align(
        alignment: alignment,
        child: SizedBox(width: width, child: child),
      ),
    ),
  ),
);

EditableTextState _editor(WidgetTester tester) =>
    tester.state(find.byType(EditableText));

String _text(WidgetTester tester) => _editor(tester).textEditingValue.text;
TextSelection _selection(WidgetTester tester) =>
    _editor(tester).textEditingValue.selection;

/// The middle of the line at [offset].
Offset _at(WidgetTester tester, int offset) {
  final editable = _editor(tester).renderEditable;
  final caret = editable.getLocalRectForCaret(TextPosition(offset: offset));
  return editable.localToGlobal(caret.center);
}

Finder get _handles => find.byWidgetPredicate(
  (widget) =>
      widget is CustomPaint &&
      widget.painter.runtimeType.toString() == '_HandlePainter',
);

/// The visible handles: they fade out instead of leaving the tree.
int _visibleHandles(WidgetTester tester) => _handles
    .evaluate()
    .where(
      (handle) => tester
          .widgetList<FadeTransition>(
            find.ancestor(
              of: find.byWidget(handle.widget),
              matching: find.byType(FadeTransition),
            ),
          )
          .every((fade) => fade.opacity.value > 0),
    )
    .length;

Finder get _magnifier => find.byType(RawMagnifier);

void main() {
  String? clipboard;
  setUp(() {
    clipboard = 'pasted';
    TestWidgetsFlutterBinding.ensureInitialized().defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (call) async {
          switch (call.method) {
            case 'Clipboard.getData':
              return clipboard == null ? null : {'text': clipboard};
            case 'Clipboard.hasStrings':
              return {'value': clipboard != null};
            case 'Clipboard.setData':
              clipboard = (call.arguments as Map)['text'] as String?;
          }
          return null;
        });
  });

  final inputs = <String, Widget Function()>{
    'TextField': () => const TextField(label: 'Name', defaultValue: 'hello'),
    'RawInput': () => const RawInput(defaultValue: 'hello'),
    'Input': () => const Input(defaultValue: 'hello'),
    'Textarea': () => const Textarea(defaultValue: 'hello'),
    'ToolbarSearch': () => ToolbarSearch(
      label: 'Search',
      value: 'hello',
      onValueChange: (_) {},
      defaultExpanded: true,
    ),
  };

  for (final MapEntry(key: name, value: build) in inputs.entries) {
    testWidgets(
      '$name: a long press selects the word, shows handles and menu',
      (tester) async {
        await tester.pumpWidget(_app(build()));
        await tester.pumpAndSettle();
        await tester.longPressAt(_at(tester, 2));
        await tester.pumpAndSettle();
        if (name == 'ToolbarSearch' &&
            defaultTargetPlatform == TargetPlatform.iOS) {
          // The open search has the focus: iOS then moves the cursor instead.
          expect(_selection(tester).isCollapsed, isTrue);
          expect(find.text('Paste'), findsOneWidget);
          return;
        }
        expect(
          _selection(tester),
          const TextSelection(baseOffset: 0, extentOffset: 5),
        );
        for (final label in ['Cut', 'Copy', 'Paste']) {
          expect(find.text(label), findsOneWidget, reason: label);
        }
        expect(_visibleHandles(tester), 2);
        expect(tester.takeException(), isNull);
      },
      variant: _phones,
    );
  }

  testWidgets('NumberField: the value being typed has the menu too', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(const NumberField(label: 'Price', defaultValue: 120)),
    );
    await tester.tap(find.byType(NumberField));
    await tester.pumpAndSettle();
    await tester.longPressAt(_at(tester, 1));
    await tester.pumpAndSettle();
    clipboard = '45';
    await tester.tap(find.text('Paste'));
    await tester.pumpAndSettle();
    expect(_text(tester), contains('45'));
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(find.byType(EditableText), findsNothing);
    expect(tester.takeException(), isNull);
  }, variant: _phones);

  testWidgets('cut, copy, paste and select all work', (tester) async {
    await tester.pumpWidget(_app(const RawInput(defaultValue: 'hello world')));
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Copy'));
    await tester.pumpAndSettle();
    expect(clipboard, 'hello');
    expect(_text(tester), 'hello world');
    expect(find.text('Copy'), findsNothing);

    await tester.longPressAt(_at(tester, 8));
    await tester.pumpAndSettle();
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      // A long press in the focused field placed the cursor: select from the menu.
      await tester.tap(find.text('Select all'));
      await tester.pumpAndSettle();
      expect(_selection(tester).textInside(_text(tester)), 'hello world');
      if (find.text('Cut').evaluate().isEmpty) {
        _editor(tester).showToolbar();
        await tester.pumpAndSettle();
      }
      await tester.tap(find.text('Cut'));
      await tester.pumpAndSettle();
      expect(clipboard, 'hello world');
      expect(_text(tester), '');
    } else {
      await tester.tap(find.text('Cut'));
      await tester.pumpAndSettle();
      expect(clipboard, 'world');
      expect(_text(tester), 'hello ');
      await tester.longPressAt(_at(tester, 2));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Select all'));
      await tester.pumpAndSettle();
      expect(_selection(tester).textInside(_text(tester)), 'hello ');
    }

    clipboard = 'pasted';
    if (find.text('Paste').evaluate().isEmpty) {
      _editor(tester).showToolbar();
      await tester.pumpAndSettle();
    }
    await tester.tap(find.text('Paste'));
    await tester.pumpAndSettle();
    expect(_text(tester), 'pasted');
    expect(find.text('Paste'), findsNothing);
  }, variant: _phones);

  testWidgets('the keyboard is as dark as the app', (tester) async {
    for (final brightness in Brightness.values) {
      await tester.pumpWidget(
        _app(const TextField(hint: 'Name'), brightness: brightness),
      );
      expect(
        tester.widget<EditableText>(find.byType(EditableText)).keyboardAppearance,
        brightness,
      );
    }
  });

  testWidgets('a password can be pasted, never copied or cut', (tester) async {
    await tester.pumpWidget(
      _app(const RawInput(defaultValue: 'secret', obscureText: true)),
    );
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    expect(_selection(tester).isCollapsed, isFalse);
    expect(find.text('Copy'), findsNothing);
    expect(find.text('Cut'), findsNothing);
    await tester.tap(find.text('Paste'));
    await tester.pumpAndSettle();
    expect(_text(tester), 'pasted');
  }, variant: _phones);

  testWidgets('a read-only input offers copy and select all, no edits', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(const RawInput(defaultValue: 'hello world', readOnly: true)),
    );
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    expect(find.text('Copy'), findsOneWidget);
    expect(find.text('Cut'), findsNothing);
    expect(find.text('Paste'), findsNothing);
    // iOS offers it only while nothing is selected.
    expect(
      find.text('Select all'),
      defaultTargetPlatform == TargetPlatform.iOS
          ? findsNothing
          : findsOneWidget,
    );
  }, variant: _phones);

  testWidgets('a disabled input has no menu and no selection', (tester) async {
    for (final input in const [
      TextField(label: 'Name', defaultValue: 'hello', disabled: true),
      RawInput(defaultValue: 'hello', disabled: true),
      Input(defaultValue: 'hello', disabled: true),
    ]) {
      await tester.pumpWidget(_app(input));
      await tester.longPressAt(_at(tester, 2));
      await tester.pumpAndSettle();
      expect(find.text('Copy'), findsNothing);
      expect(find.text('Paste'), findsNothing);
      expect(_visibleHandles(tester), 0);
    }
  }, variant: _phones);

  testWidgets('iOS shows its own menu when it can', (tester) async {
    final calls = <MethodCall>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        calls.add(call);
        return call.method == 'Clipboard.hasStrings' ? {'value': true} : null;
      },
    );
    await tester.pumpWidget(
      _app(
        const RawInput(defaultValue: 'hello'),
        systemMenu: true,
        locale: 'fr',
      ),
    );
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    expect(find.byType(SystemContextMenu), findsOneWidget);
    expect(find.text('Coller'), findsNothing);
    final shown = calls.lastWhere(
      (call) => call.method == 'ContextMenu.showSystemContextMenu',
    );
    final items = ((shown.arguments as Map)['items'] as List).cast<Map>();
    expect(
      items.map((item) => item['type']),
      containsAll(['cut', 'copy', 'paste']),
    );
    expect(items.map((item) => item['title']), contains('Partager'));
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  for (final hidesFirst in [true, false]) {
    testWidgets(
      'Select All in the iOS menu brings the handles and the menu back '
      '(menu closes ${hidesFirst ? 'before' : 'after'} the selection)',
      (tester) async {
        await tester.pumpWidget(
          _app(const RawInput(defaultValue: 'hello you'), systemMenu: true),
        );
        await tester.longPressAt(_at(tester, 2));
        await tester.pumpAndSettle();
        expect(find.byType(SystemContextMenu), findsOneWidget);
        final hide = _editor(tester).hideToolbar;
        if (hidesFirst) {
          hide(false);
          await tester.pump();
        }
        tester.testTextInput.updateEditingValue(
          const TextEditingValue(
            text: 'hello you',
            selection: TextSelection(baseOffset: 0, extentOffset: 9),
          ),
        );
        if (!hidesFirst) {
          await tester.pump();
          hide(false);
        }
        await tester.pumpAndSettle();
        expect(find.byType(SystemContextMenu), findsOneWidget);
        expect(_visibleHandles(tester), 2);

        // A press outside closes it for good.
        await tester.tapAt(const Offset(5, 5));
        await tester.pumpAndSettle();
        expect(find.byType(SystemContextMenu), findsNothing);
      },
      variant: TargetPlatformVariant.only(TargetPlatform.iOS),
    );
  }

  testWidgets('a read-only input on iOS falls back to the kit menu', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(
        const RawInput(defaultValue: 'hello', readOnly: true),
        systemMenu: true,
      ),
    );
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    expect(find.byType(SystemContextMenu), findsNothing);
    expect(find.text('Copy'), findsOneWidget);
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  testWidgets('the menu speaks Arabic and reads from the right', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(
        const TextField(label: 'الاسم', defaultValue: 'مرحبا'),
        locale: 'ar',
        brightness: Brightness.dark,
      ),
    );
    await tester.pumpAndSettle();
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    final cut = tester.getCenter(find.text('قص')).dx;
    final copy = tester.getCenter(find.text('نسخ')).dx;
    final paste = tester.getCenter(find.text('لصق')).dx;
    expect(cut, greaterThan(copy));
    expect(copy, greaterThan(paste));
    // The dark theme's ink, though the overlay is above the provider.
    final ink = ColorTokens.resolve(
      ThemeConfig.defaults.palette,
      Brightness.dark,
    ).ink;
    expect(
      tester
          .renderObject<RenderParagraph>(
            find.descendant(
              of: find.text('نسخ'),
              matching: find.byType(RichText),
            ),
          )
          .text
          .style!
          .color,
      ink,
    );
  }, variant: _phones);

  testWidgets('the menu sits above, flips below, and stays on the screen', (
    tester,
  ) async {
    Future<Rect> menu(Alignment alignment) async {
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(
        _app(
          const RawInput(defaultValue: 'hello'),
          alignment: alignment,
          width: 60,
        ),
      );
      await tester.longPressAt(_at(tester, 2));
      await tester.pumpAndSettle();
      final rect = tester.getRect(find.byType(PopoverSurface));
      expect(rect.left, greaterThanOrEqualTo(8));
      expect(rect.right, lessThanOrEqualTo(tester.view.physicalSize.width - 8));
      return rect;
    }

    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(400, 600);
    addTearDown(tester.view.reset);
    expect(
      (await menu(Alignment.bottomRight)).bottom,
      lessThan(_at(tester, 0).dy),
    );
    expect((await menu(Alignment.topLeft)).top, greaterThan(_at(tester, 0).dy));
    // Too narrow for one row: the actions wrap, all of them on screen.
    tester.view.physicalSize = const Size(170, 600);
    await menu(Alignment.center);
    for (final label in ['Cut', 'Copy', 'Paste']) {
      expect(find.text(label).hitTestable(), findsOneWidget, reason: label);
    }
    expect(
      tester.getCenter(find.text('Paste')).dy,
      greaterThan(tester.getCenter(find.text('Cut')).dy),
    );
    expect(tester.takeException(), isNull);
  }, variant: _phones);

  testWidgets('dragging a handle changes the selection under a magnifier', (
    tester,
  ) async {
    await tester.pumpWidget(_app(const RawInput(defaultValue: 'hello world')));
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    expect(_selection(tester).end, 5);
    final gesture = await tester.startGesture(tester.getCenter(_handles.last));
    await tester.pump(const Duration(milliseconds: 50));
    final step = (_at(tester, 11).dx - _at(tester, 5).dx) / 4;
    for (var i = 0; i < 5; i++) {
      await gesture.moveBy(Offset(step, 0));
      await tester.pump(const Duration(milliseconds: 20));
    }
    expect(_magnifier, findsOneWidget);
    await gesture.up();
    await tester.pumpAndSettle();
    expect(_magnifier, findsNothing);
    expect(
      _selection(tester),
      const TextSelection(baseOffset: 0, extentOffset: 11),
    );
    expect(tester.takeException(), isNull);
  }, variant: _phones);

  testWidgets('a tap on the cursor toggles the menu', (tester) async {
    await tester.pumpWidget(_app(const RawInput(defaultValue: 'hello')));
    await tester.tapAt(_at(tester, 5));
    await tester.pumpAndSettle();
    expect(find.text('Paste'), findsNothing);
    Future<void> tapCursor() async {
      // Past the double tap's window.
      await tester.pump(const Duration(seconds: 1));
      if (defaultTargetPlatform == TargetPlatform.iOS) {
        await tester.tapAt(_at(tester, 5));
      } else {
        expect(_visibleHandles(tester), 1);
        await tester.tap(_handles.first);
      }
      await tester.pumpAndSettle();
    }

    await tapCursor();
    expect(find.text('Paste'), findsOneWidget);
    await tapCursor();
    expect(find.text('Paste'), findsNothing);
  }, variant: _phones);

  testWidgets('typing or a press outside hides the menu', (tester) async {
    await tester.pumpWidget(_app(const RawInput(defaultValue: 'hello')));
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    expect(find.text('Paste'), findsOneWidget);
    tester.testTextInput.updateEditingValue(
      const TextEditingValue(
        text: 'h',
        selection: TextSelection.collapsed(offset: 1),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Paste'), findsNothing);
    expect(_visibleHandles(tester), 0);

    _editor(tester).showToolbar();
    await tester.pumpAndSettle();
    expect(find.text('Paste'), findsOneWidget);
    await tester.tapAt(const Offset(5, 5));
    await tester.pumpAndSettle();
    expect(find.text('Paste'), findsNothing);
  }, variant: _phones);

  testWidgets('a mouse gets no handles; a right click opens the menu', (
    tester,
  ) async {
    await tester.pumpWidget(_app(const Input(defaultValue: 'hello')));
    final mouse = await tester.startGesture(
      _at(tester, 1),
      kind: PointerDeviceKind.mouse,
    );
    await tester.pump(const Duration(milliseconds: 50));
    await mouse.moveTo(_at(tester, 4));
    await tester.pump();
    await mouse.up();
    await tester.pumpAndSettle();
    expect(
      _selection(tester),
      const TextSelection(baseOffset: 1, extentOffset: 4),
    );
    expect(_visibleHandles(tester), 0);
    expect(find.text('Copy'), findsNothing);

    final at = _at(tester, 2);
    await tester.tapAt(
      at,
      kind: PointerDeviceKind.mouse,
      buttons: kSecondaryButton,
    );
    await tester.pumpAndSettle();
    expect(_visibleHandles(tester), 0);
    final menu = tester.getRect(find.byType(PopoverSurface));
    expect(menu.topLeft, offsetMoreOrLessEquals(at, epsilon: 1));
    await tester.tap(find.text('Copy'), kind: PointerDeviceKind.mouse);
    await tester.pumpAndSettle();
    expect(clipboard, 'ell');
    expect(find.text('Copy'), findsNothing);
  }, variant: TargetPlatformVariant.desktop());

  testWidgets('text cut in the iOS menu can be pasted at the first press', (
    tester,
  ) async {
    var full = false;
    final shown = <Map>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'ContextMenu.showSystemContextMenu') {
          shown.add(call.arguments as Map);
        }
        if (call.method != 'Clipboard.hasStrings') return null;
        // A phone answers after the menu's first frame.
        await Future<void>.delayed(const Duration(milliseconds: 300));
        return {'value': full};
      },
    );
    // The first one counts: iOS ignores new items while its menu opens.
    Iterable<Object?> items() =>
        (shown.first['items'] as List).cast<Map>().map((item) => item['type']);
    await tester.pumpWidget(
      _app(const RawInput(defaultValue: 'hello'), systemMenu: true),
    );
    await tester.longPressAt(_at(tester, 2));
    await tester.pumpAndSettle();
    expect(items(), isNot(contains('paste')));

    // iOS cuts by itself: the input only gets the new text.
    full = true;
    _editor(tester).hideToolbar(false);
    tester.testTextInput.updateEditingValue(
      const TextEditingValue(selection: TextSelection.collapsed(offset: 0)),
    );
    await tester.pumpAndSettle();
    shown.clear();
    await tester.longPressAt(_at(tester, 0));
    await tester.pumpAndSettle();
    expect(items(), contains('paste'));
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  testWidgets('without an overlay the input still takes text', (tester) async {
    await tester.pumpWidget(
      WidgetsApp(
        color: const Color(0xFF000000),
        builder: (_, _) => const ThemeProvider(
          child: Center(child: RawInput(defaultValue: 'hello')),
        ),
      ),
    );
    await tester.longPressAt(_at(tester, 2));
    await tester.enterText(find.byType(EditableText), 'typed');
    await tester.pumpAndSettle();
    expect(_text(tester), 'typed');
    expect(tester.takeException(), isNull);
  }, variant: _phones);
}

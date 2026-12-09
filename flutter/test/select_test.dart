import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide RadioGroup;
import 'package:flutter_test/flutter_test.dart';

import 'widgets_test.dart' show host;

Widget overlay(Widget child) => host(
  Overlay(
    initialEntries: [
      OverlayEntry(
        builder: (context) => Center(child: SizedBox(width: 300, child: child)),
      ),
    ],
  ),
);

/// The open menu's grain breathes forever, like the web kit's, so pump fixed steps.
/// Long enough for a menu to open, or to close and its glass to land back (`MenuMorph.closeEnd`).
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 14; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

void main() {
  test('a select menu grows out of its whole field frame and folds back onto it', () {
    const field = Rect.fromLTWH(20, 100, 320, 48);
    const menu = Rect.fromLTWH(20, 100, 320, 300);
    const setup = MenuMorphSetup(
      trigger: field,
      resting: menu,
      radius: 24,
      fieldRadius: 12,
    );
    final first = menuOpenFrame(setup, 0);
    // The frame itself, not a bubble at its centre.
    expect(first.platter!.rect, field);
    expect(first.platter!.radius, 12);
    for (var t = 0.016; t < MenuMorph.openEnd; t += 0.016) {
      final frame = menuOpenFrame(setup, t);
      expect(frame.platter!.rect.top, closeTo(field.top, 1e-6));
      expect(frame.platter!.rect.width, closeTo(field.width, 1e-6));
      expect(frame.trigger, MenuTriggerFrame.hidden);
    }
    final open = menuOpenFrame(setup, MenuMorph.openEnd);
    expect(open.settled, isTrue);
    expect(open.platter!.rect, menu);
    var landed = false;
    for (var t = 0.0; t <= MenuMorph.closeEnd; t += 0.008) {
      final frame = menuCloseFrame(setup, t);
      // The field neither recoils nor squashes: its hint and outline stay on it.
      expect(frame.trigger.offset, Offset.zero);
      expect((frame.trigger.scaleX, frame.trigger.scaleY), (1.0, 1.0));
      final platter = frame.platter;
      if (platter == null) {
        landed = true;
        expect(frame.trigger.opacity, 1);
        continue;
      }
      expect(landed, isFalse, reason: 'the platter came back after landing');
      expect(platter.rect.top, greaterThanOrEqualTo(field.top - 1e-6));
      expect(platter.rect.height, greaterThanOrEqualTo(field.height - 1e-6));
    }
    expect(landed, isTrue);
  });

  testWidgets('the field frame stays in place while its menu opens and closes', (
    tester,
  ) async {
    String? value = 'alger';
    await tester.pumpWidget(
      overlay(
        StatefulBuilder(
          builder: (context, setState) => Select(
            hint: 'Wilaya',
            supportingText: const Text('Where it ships from'),
            value: value,
            onValueChange: (v) => setState(() => value = v),
            children: const [
              Option(value: 'alger', child: Text('Alger')),
              Option(value: 'oran', child: Text('Oran')),
            ],
          ),
        ),
      ),
    );
    final frame = find.byType(FieldFrame);
    final rest = tester.getRect(frame);
    await tester.tap(find.byType(Select));
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(milliseconds: 16));
      expect(tester.getRect(frame), rest);
    }
    await tester.tap(find.text('Oran').last);
    for (var i = 0; i < 40; i++) {
      await tester.pump(const Duration(milliseconds: 16));
      expect(tester.getRect(frame), rest);
    }
    await settle(tester);
    expect(value, 'oran');
  }, variant: TargetPlatformVariant.only(TargetPlatform.macOS));

  testWidgets('tap opens the menu; choosing an option reports it and closes', (
    tester,
  ) async {
    String? value;
    await tester.pumpWidget(
      overlay(
        StatefulBuilder(
          builder: (context, setState) => Select(
            label: 'Wilaya',
            value: value,
            onValueChange: (v) => setState(() => value = v),
            children: const [
              Option(value: 'alger', child: Text('Alger')),
              Option(value: 'oran', child: Text('Oran')),
            ],
          ),
        ),
      ),
    );
    expect(find.text('Oran'), findsNothing);
    await tester.tap(find.byType(Select));
    await settle(tester);
    await tester.tap(find.text('Oran'));
    await settle(tester);
    expect(value, 'oran');
    // The trigger shows the choice; the menu is gone.
    expect(find.text('Alger'), findsNothing);
    expect(find.text('Oran'), findsOneWidget);
  }, variant: TargetPlatformVariant.only(TargetPlatform.macOS));

  testWidgets('keyboard: arrows move, Enter chooses, Escape closes', (
    tester,
  ) async {
    String? value = 'alger';
    await tester.pumpWidget(
      overlay(
        StatefulBuilder(
          builder: (context, setState) => Select(
            ariaLabel: 'Wilaya',
            value: value,
            onValueChange: (v) => setState(() => value = v),
            children: const [
              Option(value: 'alger', child: Text('Alger')),
              Option(value: 'blida', child: Text('Blida'), disabled: true),
              Option(value: 'oran', child: Text('Oran')),
            ],
          ),
        ),
      ),
    );
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await settle(tester);
    expect(find.text('Oran'), findsOneWidget, reason: 'menu open');
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await settle(tester);
    expect(value, 'oran', reason: 'skips the disabled option');
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await settle(tester);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await settle(tester);
    expect(find.text('Alger'), findsNothing, reason: 'menu closed');
    expect(value, 'oran');
  }, variant: TargetPlatformVariant.only(TargetPlatform.macOS));

  testWidgets(
    'a required select reports its error once the menu closes empty',
    (tester) async {
      await tester.pumpWidget(
        overlay(
          Select(
            label: 'Status',
            value: null,
            required: true,
            onValueChange: (_) {},
            children: const [Option(value: 'open', child: Text('Open'))],
          ),
        ),
      );
      expect(find.text('Choose an option.'), findsNothing);
      await tester.tap(find.byType(Select));
      await settle(tester);
      await tester.tapAt(const Offset(5, 5));
      await settle(tester);
      expect(find.text('Choose an option.'), findsOneWidget);
    },
    variant: TargetPlatformVariant.only(TargetPlatform.macOS),
  );
}

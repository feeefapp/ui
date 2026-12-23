import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'widgets_test.dart' show host;

void main() {
  testWidgets('the keypad gives its figures and keeps phone order right to left', (
    tester,
  ) async {
    var typed = '';
    await tester.pumpWidget(
      host(
        Directionality(
          textDirection: TextDirection.rtl,
          child: SizedBox(
            width: 360,
            child: Keypad(
              extraKey: '00',
              onKey: (key) => typed += key,
              onDelete: () => typed = typed.substring(0, typed.length - 1),
            ),
          ),
        ),
      ),
    );
    expect(
      tester.getCenter(find.text('1')).dx,
      lessThan(tester.getCenter(find.text('3')).dx),
    );
    for (final key in ['5', '00', '0']) {
      await tester.tap(find.text(key));
    }
    await tester.tap(find.byType(F7Icon));
    expect(typed, '500');
  });

  testWidgets('the stepper stops at its limits and removes at the minimum', (
    tester,
  ) async {
    int? next;
    var removed = false;
    Future<void> show(int value, {bool removable = false}) => tester.pumpWidget(
      host(
        QuantityStepper(
          label: 'Caps',
          value: value,
          max: 3,
          onValueChange: (n) => next = n,
          onRemove: removable ? () => removed = true : null,
        ),
      ),
    );
    final less = find.byType(IconButton).first,
        more = find.byType(IconButton).last;

    await show(2);
    await tester.tap(less);
    expect(next, 1);
    await tester.tap(more);
    expect(next, 3);

    next = null;
    await show(3);
    await tester.tap(more, warnIfMissed: false);
    await show(1);
    await tester.tap(less, warnIfMissed: false);
    expect(next, isNull);

    await show(1, removable: true);
    await tester.tap(less);
    expect(removed, isTrue);
  });

  testWidgets('a long ScrollArea builds only what is on screen', (tester) async {
    var built = 0;
    await tester.pumpWidget(
      host(
        SizedBox(
          height: 400,
          width: 300,
          child: ScrollArea.builder(
            label: 'Products',
            builder: (controller, physics, padding) => ListView.builder(
              controller: controller,
              physics: physics,
              padding: padding,
              itemExtent: 50,
              itemCount: 20000,
              itemBuilder: (_, i) {
                built++;
                return Text('$i');
              },
            ),
          ),
        ),
      ),
    );
    expect(built, lessThan(40));
    await tester.drag(find.byType(ListView), const Offset(0, -300));
    await tester.pump();
    expect(find.text('9'), findsOneWidget);
  });
}

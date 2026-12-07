import 'package:feeef_ui/containers/resizer.dart';
import 'package:feeef_ui/theme.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

Widget app(Widget child, {TextDirection direction = TextDirection.ltr}) =>
    WidgetsApp(
      color: const Color(0xFF000000),
      builder: (context, _) => Directionality(
        textDirection: direction,
        child: FocusScope(
          autofocus: true,
          child: ThemeProvider(brightness: Brightness.light, child: child),
        ),
      ),
    );

/// A start column of the resizer's size, its grip on the column's end edge.
Widget column({
  bool reverse = false,
  bool resizable = true,
  double? size,
  List<double>? sizes,
}) => Resizer(
  size: size,
  defaultSize: 300,
  min: 200,
  max: 400,
  reverse: reverse,
  resizable: resizable,
  onSizeChange: sizes?.add,
  label: 'Resize the column',
  // A start column grows with its edge; a reversed one sits at the end and grows toward the start.
  builder: (context, size, grip) => Stack(
    children: [
      PositionedDirectional(
        start: reverse ? null : size - 6,
        end: reverse ? size - 6 : null,
        top: 0,
        bottom: 0,
        width: 12,
        child: grip,
      ),
    ],
  ),
);

Finder get grip => find.bySemanticsLabel('Resize the column');

Future<void> focusGrip(WidgetTester tester) async {
  tester
      .widget<Focus>(
        find.descendant(of: grip, matching: find.byType(Focus)).first,
      )
      .focusNode!
      .requestFocus();
  await tester.pump();
}

void main() {
  test('a size clamps and rounds like Math.round', () {
    expect(resizedSize(100, 200, 400), 200);
    expect(resizedSize(500, 200, 400), 400);
    expect(resizedSize(300.5, 200, 400), 301);
    expect(resizedSize(300, 400, 200), 400, reason: 'max below min gives min');
  });

  testWidgets('dragging the grip resizes within the limits and springs back', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1000, 600));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    final sizes = <double>[];
    await tester.pumpWidget(app(column(sizes: sizes)));
    expect(tester.getCenter(grip).dx, 300);

    await tester.drag(grip, const Offset(40, 0));
    await tester.pumpAndSettle();
    expect(sizes.last, 340);
    expect(tester.getCenter(grip).dx, 340);

    await tester.drag(grip, const Offset(300, 0));
    await tester.pumpAndSettle();
    expect(sizes.last, 400, reason: 'rubber-banded past the limit, then bound');
    expect(tester.getCenter(grip).dx, 400);
    semantics.dispose();
  });

  testWidgets('a reversed grip grows toward the start (the end panel)', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1000, 600));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    final sizes = <double>[];
    await tester.pumpWidget(app(column(reverse: true, sizes: sizes)));
    expect(tester.getCenter(grip).dx, 1000 - 300);
    await tester.drag(grip, const Offset(-50, 0));
    await tester.pumpAndSettle();
    expect(sizes.last, 350);
    expect(tester.getCenter(grip).dx, 1000 - 350);
    semantics.dispose();
  });

  testWidgets('in RTL the end is the left, and dragging toward it grows', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1000, 600));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    final sizes = <double>[];
    await tester.pumpWidget(
      app(column(reverse: true, sizes: sizes), direction: TextDirection.rtl),
    );
    expect(tester.getCenter(grip).dx, 300);
    await tester.drag(grip, const Offset(60, 0));
    await tester.pumpAndSettle();
    expect(sizes.last, 360, reason: 'toward the start (the right) grows it');
    expect(tester.getCenter(grip).dx, 360);

    await tester.drag(grip, const Offset(-100, 0));
    await tester.pumpAndSettle();
    expect(sizes.last, 260);
    semantics.dispose();
  });

  testWidgets(
    'arrow keys step, Home and End go to the limits, a double tap resets',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(1000, 600));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final semantics = tester.ensureSemantics();
      final sizes = <double>[];
      await tester.pumpWidget(app(column(sizes: sizes)));
      await focusGrip(tester);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(sizes.last, 324);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pumpAndSettle();
      expect(sizes.last, 276);
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pumpAndSettle();
      expect(sizes.last, 400);
      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      await tester.pumpAndSettle();
      expect(sizes.last, 200);

      await tester.tap(grip);
      await tester.pump(const Duration(milliseconds: 50));
      await tester.tap(grip);
      await tester.pumpAndSettle();
      expect(sizes.last, 300, reason: 'a double tap brings the default back');
      semantics.dispose();
    },
  );

  testWidgets('a reversed grip flips the arrow keys', (tester) async {
    await tester.binding.setSurfaceSize(const Size(1000, 600));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    final sizes = <double>[];
    await tester.pumpWidget(app(column(reverse: true, sizes: sizes)));
    await focusGrip(tester);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(sizes.last, 324, reason: 'toward the start grows an end panel');
    semantics.dispose();
  });

  testWidgets(
    'a controlled size follows the parent and screen readers can step it',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(1000, 600));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final semantics = tester.ensureSemantics();
      final sizes = <double>[];
      await tester.pumpWidget(app(column(size: 250, sizes: sizes)));
      expect(tester.getCenter(grip).dx, 250);
      final node = tester.getSemantics(grip);
      expect(node.value, '250');
      expect(node.increasedValue, '274');
      expect(node.decreasedValue, '226');
      tester.semantics.performAction(
        find.semantics.byLabel('Resize the column'),
        SemanticsAction.increase,
      );
      await tester.pumpAndSettle();
      expect(sizes.last, 274);

      await tester.pumpWidget(app(column(size: 350, sizes: sizes)));
      await tester.pumpAndSettle();
      expect(tester.getCenter(grip).dx, 350);
      semantics.dispose();
    },
  );

  testWidgets('a fixed resizer has no grip to drag or focus', (tester) async {
    await tester.binding.setSurfaceSize(const Size(1000, 600));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(app(column(resizable: false)));
    expect(grip, findsNothing);
    semantics.dispose();
  });
}

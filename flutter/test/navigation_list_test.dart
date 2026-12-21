import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'widgets_test.dart' show host;

const _icon = LucideIcon(LucideIcons.shoppingBag);

Widget _shell({
  Widget? child,
  ScaffoldSideMode mode = ScaffoldSideMode.expanded,
  bool compact = false,
  Widget? leading,
  TextDirection direction = TextDirection.ltr,
}) => host(
  SizedBox(
    width: 900,
    height: 500,
    child: FloatingBoundary(
      child: Scaffold(
        sideMode: mode,
        compact: compact,
        side: ScaffoldSide(leading: leading, child: child),
        appBar: const ScaffoldAppBar(
          leading: ScaffoldToggleButton(action: ScaffoldToggleAction.drawer),
        ),
      ),
    ),
  ),
  direction: direction,
);

Widget _list({bool active = false, VoidCallback? onSelect}) => NavigationList(
  label: 'Store',
  children: [
    const NavigationItem(label: 'Home', icon: _icon),
    NavigationSection(
      label: 'Sales',
      children: [
        NavigationGroup(
          label: 'Orders',
          icon: _icon,
          active: active,
          children: [NavigationItem(label: 'Returns', onSelect: onSelect)],
        ),
      ],
    ),
  ],
);

Finder _row(String label) =>
    find.ancestor(of: find.text(label), matching: find.byType(Button)).first;

final _desktop = TargetPlatformVariant.only(TargetPlatform.macOS);

void main() {
  testWidgets('a group opens in place, indented, smaller inside', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    final changes = <bool>[];
    await tester.pumpWidget(
      _shell(
        child: NavigationList(
          label: 'Store',
          children: [
            NavigationGroup(
              label: 'Orders',
              icon: _icon,
              onOpenChange: changes.add,
              children: const [NavigationItem(label: 'Returns')],
            ),
          ],
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Returns'), findsNothing);
    expect(
      tester.getSemantics(_row('Orders')),
      isSemantics(hasExpandedState: true, isExpanded: false, isButton: true),
    );
    await tester.tap(_row('Orders'));
    await tester.pumpAndSettle();
    expect(changes, [true]);
    expect(
      tester.getSemantics(_row('Orders')),
      isSemantics(hasExpandedState: true, isExpanded: true),
    );
    final sizes = ThemeProvider.of(tester.element(_row('Orders'))).sizes;
    expect(tester.getSize(_row('Orders')).height, sizes.controlHeight);
    expect(tester.getSize(_row('Returns')).height, sizes.controlSmall);
    // Past the icon square and gap, less the small padding.
    expect(
      tester.getRect(_row('Returns')).left -
          tester.getRect(_row('Orders')).left,
      sizes.controlHeight + 6 - sizes.controlPaddingSmall,
    );
    handle.dispose();
  }, variant: _desktop);

  testWidgets('rows in a group are full height on touch', (tester) async {
    await tester.pumpWidget(_shell(child: _list(active: true)));
    await tester.pumpAndSettle();
    expect(tester.getSize(_row('Returns')).height, 36);
  });

  testWidgets('a group opens when it becomes active and is marked closed', (
    tester,
  ) async {
    await tester.pumpWidget(_shell(child: _list()));
    expect(find.text('Returns'), findsNothing);
    await tester.pumpWidget(_shell(child: _list(active: true)));
    await tester.pumpAndSettle();
    expect(find.text('Returns'), findsOneWidget);
    expect(tester.widget<Button>(_row('Orders')).current, isFalse);
    await tester.tap(_row('Orders'));
    await tester.pumpAndSettle();
    expect(find.text('Returns'), findsNothing);
    expect(tester.widget<Button>(_row('Orders')).current, isTrue);
  });

  testWidgets('a section keeps its name in the rail, with a hairline', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(_shell(child: _list()));
    await tester.pumpAndSettle();
    expect(find.text('Sales'), findsOneWidget);
    expect(find.bySemanticsLabel('Store'), findsOneWidget);
    await tester.pumpWidget(
      _shell(child: _list(), mode: ScaffoldSideMode.rail),
    );
    await tester.pumpAndSettle();
    expect(find.text('Sales'), findsNothing);
    expect(find.text('Home'), findsNothing);
    expect(find.bySemanticsLabel('Sales'), findsOneWidget);
    expect(find.bySemanticsLabel('Home'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('a rail group opens beside its icon and choosing closes it', (
    tester,
  ) async {
    for (final direction in TextDirection.values) {
      var picked = 0;
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(
        _shell(
          child: _list(onSelect: () => picked++),
          mode: ScaffoldSideMode.rail,
          direction: direction,
        ),
      );
      await tester.pumpAndSettle();
      final trigger = find.byWidgetPredicate(
        (w) => w is Button && w.ariaLabel == 'Orders',
      );
      await tester.tap(find.bySemanticsLabel('Orders'));
      await tester.pumpAndSettle();
      expect(find.text('Returns'), findsOneWidget);
      final panel = tester.getRect(_row('Returns'));
      final icon = tester.getRect(trigger);
      direction == TextDirection.ltr
          ? expect(panel.left, greaterThan(icon.right))
          : expect(panel.right, lessThan(icon.left));
      await tester.tap(_row('Returns'));
      await tester.pumpAndSettle();
      expect(picked, 1);
      expect(find.text('Returns'), findsNothing);
      expect(tester.takeException(), isNull);
    }
  }, variant: _desktop);

  testWidgets('Escape closes the rail panel', (tester) async {
    await tester.pumpWidget(
      _shell(child: _list(), mode: ScaffoldSideMode.rail),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('Orders'));
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('Returns'), findsNothing);
  }, variant: _desktop);

  testWidgets('the drawer shows full rows and a choice closes it', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    var picked = 0;
    await tester.pumpWidget(
      _shell(
        compact: true,
        mode: ScaffoldSideMode.rail,
        leading: const ScaffoldSideHeader(child: Text('Atlas')),
        child: NavigationList(
          label: 'Store',
          children: [
            NavigationItem(
              label: 'Orders',
              icon: _icon,
              onSelect: () => picked++,
            ),
          ],
        ),
      ),
    );
    await tester.tap(find.bySemanticsLabel('Open navigation'));
    await tester.pumpAndSettle();
    expect(find.text('Orders'), findsOneWidget);
    expect(find.text('Atlas'), findsOneWidget);
    expect(find.bySemanticsLabel('Expand sidebar'), findsNothing);
    await tester.tap(_row('Orders'));
    await tester.pumpAndSettle();
    expect(picked, 1);
    expect(find.text('Orders'), findsNothing);
    handle.dispose();
  });

  testWidgets('the header hides the brand in the rail', (tester) async {
    final handle = tester.ensureSemantics();
    const header = ScaffoldSideHeader(
      toggleLabel: 'Menu',
      child: Text('Atlas'),
    );
    await tester.pumpWidget(_shell(leading: header));
    await tester.pumpAndSettle();
    expect(find.text('Atlas'), findsOneWidget);
    expect(find.bySemanticsLabel('Menu'), findsOneWidget);
    await tester.pumpWidget(
      _shell(leading: header, mode: ScaffoldSideMode.rail),
    );
    await tester.pumpAndSettle();
    expect(find.text('Atlas'), findsNothing);
    expect(find.bySemanticsLabel('Menu'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('the current page scrolls clear of the floating header', (
    tester,
  ) async {
    Widget shell(int active) => _shell(
      leading: const SizedBox(height: 60),
      child: NavigationList(
        label: 'Store',
        children: [
          for (var i = 0; i < 30; i++)
            NavigationItem(label: 'Page $i', icon: _icon, active: i == active),
        ],
      ),
    );
    await tester.pumpWidget(shell(29));
    await tester.pumpAndSettle();
    final side = tester.getRect(find.byType(ScaffoldSide));
    expect(tester.getRect(_row('Page 29')).bottom, lessThan(side.bottom + 0.5));
    await tester.pumpWidget(shell(0));
    await tester.pumpAndSettle();
    expect(
      tester.getRect(_row('Page 0')).top,
      greaterThanOrEqualTo(side.top + 60),
    );
  });
}

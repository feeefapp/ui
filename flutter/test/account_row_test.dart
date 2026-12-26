import 'package:feeef_ui/feeef_ui.dart';
import 'package:feeef_ui/navigation/navigation_tile.dart' show NavigationCopy;
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart' hide Action;
import 'package:flutter_test/flutter_test.dart';

import 'widgets_test.dart' show host;

final _desktop = TargetPlatformVariant.only(TargetPlatform.macOS);

Widget _shell(
  Widget child, {
  ScaffoldSideMode mode = .expanded,
  bool compact = false,
}) => host(
  SizedBox(
    width: 900,
    height: 500,
    child: FloatingBoundary(
      child: Scaffold(
        sideMode: mode,
        compact: compact,
        side: ScaffoldSide(trailing: child),
        appBar: const ScaffoldAppBar(
          leading: ScaffoldToggleButton(action: ScaffoldToggleAction.drawer),
        ),
      ),
    ),
  ),
);

void main() {
  testWidgets('the account row opens its menu, in the rail too', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    var out = 0;
    final row = AccountRow(
      name: 'Amina Benali',
      detail: 'amina@atlas.dz',
      actions: [
        CommandAction(id: 'out', label: 'Sign out', onAction: () => out++),
      ],
      children: [
        IconButton(
          ariaLabel: 'Theme',
          icon: const F7Icon(F7Icons.gear),
          onClick: () {},
        ),
      ],
    );
    for (final mode in [ScaffoldSideMode.expanded, ScaffoldSideMode.rail]) {
      await tester.pumpWidget(_shell(row, mode: mode));
      await tester.pumpAndSettle();
      final rail = mode == ScaffoldSideMode.rail;
      expect(find.text('amina@atlas.dz'), rail ? findsNothing : findsOneWidget);
      expect(find.bySemanticsLabel('Theme'), findsOneWidget);
      await tester.tap(find.bySemanticsLabel('Account menu of Amina Benali'));
      await tester.pumpAndSettle();
      // The menu starts with whose account it is.
      expect(
        find.text('amina@atlas.dz'),
        rail ? findsOneWidget : findsNWidgets(2),
      );
      await tester.tap(find.text('Sign out'));
      await tester.pumpAndSettle();
      expect(find.text('Sign out'), findsNothing);
      expect(tester.takeException(), isNull);
    }
    expect(out, 2);
    handle.dispose();
  }, variant: _desktop);

  testWidgets('a choice in the drawer closes it', (tester) async {
    final handle = tester.ensureSemantics();
    var settings = 0;
    await tester.pumpWidget(
      _shell(
        AccountRow(
          name: 'Amina Benali',
          actions: [
            CommandAction(
              id: 'settings',
              label: 'Settings',
              onAction: () => settings++,
            ),
          ],
        ),
        compact: true,
      ),
    );
    await tester.tap(find.bySemanticsLabel('Open navigation'));
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('Account menu of Amina Benali'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Settings'));
    await tester.pumpAndSettle();
    expect(settings, 1);
    expect(find.text('Amina Benali'), findsNothing);
    handle.dispose();
  });

  testWidgets('the tile shows its choice, only its picture in the rail', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    var opened = 0;
    final tile = NavigationTile(
      label: 'Atlas Store',
      detail: 'atlas.feeef.store',
      icon: const Avatar(name: 'Atlas Store', alt: '', size: AvatarSize.sm),
      onClick: () => opened++,
    );
    await tester.pumpWidget(_shell(tile));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Atlas Store'));
    expect(tester.getSize(find.byType(NavigationTile)).height, 52);
    await tester.pumpWidget(_shell(tile, mode: ScaffoldSideMode.rail));
    await tester.pumpAndSettle();
    expect(find.text('Atlas Store'), findsNothing);
    await tester.tap(find.bySemanticsLabel('Atlas Store'));
    expect(opened, 2);
    handle.dispose();
  }, variant: _desktop);

  testWidgets('a Latin name in an Arabic page is cut at its own end', (
    tester,
  ) async {
    await tester.pumpWidget(
      host(
        const Directionality(
          textDirection: TextDirection.rtl,
          child: SizedBox(
            width: 120,
            child: NavigationCopy(
              label: 'Mohamed Amine Benabderrahmane',
              detail: 'متجر أطلس',
            ),
          ),
        ),
      ),
    );
    final name = tester.widget<Text>(find.textContaining('Mohamed'));
    expect(name.textDirection, TextDirection.ltr);
    expect(name.textAlign, TextAlign.right);
    expect(
      tester.widget<Text>(find.text('متجر أطلس')).textDirection,
      TextDirection.rtl,
    );
  });

  testWidgets('a shortcut shows beside a pointer and hides on touch', (
    tester,
  ) async {
    const row = NavigationItem(
      compact: false,
      label: 'Search',
      icon: F7Icon(F7Icons.search),
      shortcut: '⌘K',
    );
    await tester.pumpWidget(host(const SizedBox(width: 260, child: row)));
    expect(
      find.text('⌘K'),
      debugDefaultTargetPlatformOverride == TargetPlatform.macOS
          ? findsOneWidget
          : findsNothing,
    );
  }, variant: const TargetPlatformVariant({.macOS, .android}));
}

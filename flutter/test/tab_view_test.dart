import 'dart:ui' show CheckedState, SemanticsRole, Tristate;

import 'package:feeef_ui/containers/tab_view.dart';
import 'package:feeef_ui/icons/lucide.dart';
import 'package:feeef_ui/scaffold.dart' show GlassGroup;
import 'package:feeef_ui/scroll/scroll_area.dart';
import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'widgets_test.dart' show host;

class Counter extends StatefulWidget {
  const Counter({super.key, required this.name});
  final String name;
  static final built = <String>{};
  @override
  State<Counter> createState() => _CounterState();
}

class _CounterState extends State<Counter> {
  int count = 0;
  @override
  void initState() {
    super.initState();
    Counter.built.add(widget.name);
  }

  @override
  Widget build(BuildContext context) => GestureDetector(
    onTap: () => setState(() => count++),
    child: Text('${widget.name} $count'),
  );
}

/// A scrollable panel that records the reserved bottom space.
class Feed extends StatelessWidget {
  const Feed({super.key, required this.name, required this.extra});
  final String name;
  final ValueChanged<double> extra;
  @override
  Widget build(BuildContext context) {
    extra(ScrollExtraBottom.of(context));
    return ListView(
      children: [
        for (var i = 0; i < 60; i++)
          SizedBox(height: 60, child: Text('$name row $i')),
      ],
    );
  }
}

Widget app({
  String? initial,
  ValueChanged<String>? onReselect,
  ValueChanged<double>? extra,
  List<String>? changes,
  Widget? accessory,
  bool search = false,
  double width = 390,
  TextDirection direction = TextDirection.ltr,
  String ordersLabel = 'Orders',
  TabMinimize minimize = TabMinimize.scroll,
}) {
  var value = initial ?? 'home';
  return host(
    SizedBox(
      width: width,
      height: 700,
      child: StatefulBuilder(
        builder: (context, setState) => TabView(
          value: value,
          onChange: (id) {
            changes?.add(id);
            setState(() => value = id);
          },
          onReselect: onReselect,
          minimize: minimize,
          accessory: accessory,
          search: search
              ? SearchTab(
                  id: 'search',
                  label: 'Search',
                  content: Feed(name: 'Search', extra: extra ?? (_) {}),
                )
              : null,
          tabs: [
            Tab(
              id: 'home',
              label: 'Home',
              icon: const LucideIcon(LucideIcons.house),
              content: Feed(name: 'Home', extra: extra ?? (_) {}),
            ),
            Tab(
              id: 'orders',
              label: ordersLabel,
              icon: const LucideIcon(LucideIcons.package),
              badge: '3',
              content: const Counter(name: 'orders'),
            ),
            const Tab(
              id: 'more',
              label: 'More',
              icon: LucideIcon(LucideIcons.ellipsis),
              content: Counter(name: 'more'),
            ),
          ],
        ),
      ),
    ),
    direction: direction,
  );
}

Finder tab(String label) => find
    .ancestor(of: find.text(label), matching: find.byType(GestureDetector))
    .first;

/// The tab itself: the bar's option for [id] (its label hides while the bar is minimized).
Finder button(String id) => find.byWidgetPredicate(
  (w) =>
      w.runtimeType.toString().startsWith('_Segment<') &&
      (w as dynamic).option.value == id,
);

/// The tab bar's glass bubble.
final bar = find.byWidgetPredicate(
  (w) => w is GlassGroup && w.glassId == 'tabs',
);

/// The accessory's glass bubble.
final accessory = find.byWidgetPredicate(
  (w) => w is GlassGroup && w.glassId == 'accessory',
);

/// [finder]'s box relative to the tab view (the host centres it in the test screen).
Rect rect(WidgetTester tester, Finder finder) =>
    tester.getRect(finder).shift(-tester.getTopLeft(find.byType(TabView)));

/// The visible tab's scroll position.
ScrollPosition feed(WidgetTester tester) =>
    tester.state<ScrollableState>(find.byType(Scrollable).first).position;

/// Scrolls the feed to [to] and lets the bar settle on its nearer end (scrolling stops for
/// longer than 140ms).
Future<void> scrollTo(WidgetTester tester, double to) async {
  feed(tester).jumpTo(to);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 200));
  await tester.pumpAndSettle();
}

/// Presses at [from], moves to [to] in [steps] frames, holds still and lets go (a mouse drag).
Future<void> drag(
  WidgetTester tester,
  Offset from,
  Offset to, {
  int steps = 12,
  void Function()? midway,
}) async {
  final gesture = await tester.startGesture(
    from,
    kind: PointerDeviceKind.mouse,
  );
  await tester.pump(const Duration(milliseconds: 16));
  for (var i = 1; i <= steps; i++) {
    await gesture.moveTo(Offset.lerp(from, to, i / steps)!);
    await tester.pump(const Duration(milliseconds: 16));
  }
  // Hold still before letting go, so the release carries no flick.
  await tester.pump(const Duration(milliseconds: 120));
  midway?.call();
  await gesture.up();
}

void main() {
  testWidgets(
    'sidebar mode removes chrome reserve without remounting the panel',
    (tester) async {
      var show = true;
      late StateSetter update;
      double reserve = -1;
      final draft = GlobalKey();
      await tester.pumpWidget(
        host(
          StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return SizedBox(
                width: 900,
                height: 700,
                child: TabView(
                  showBar: show,
                  value: 'home',
                  onChange: (_) {},
                  tabs: [
                    Tab(
                      id: 'home',
                      label: 'Home',
                      icon: const LucideIcon(LucideIcons.house),
                      content: Builder(
                        key: draft,
                        builder: (context) {
                          reserve = ScrollExtraBottom.of(context);
                          return const Counter(name: 'Preserved draft');
                        },
                      ),
                    ),
                    const Tab(
                      id: 'other',
                      label: 'Other',
                      icon: LucideIcon(LucideIcons.package),
                      content: SizedBox(),
                    ),
                  ],
                ),
              );
            },
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Preserved draft 0'));
      await tester.pumpAndSettle();
      final element = draft.currentContext;
      expect(reserve, greaterThan(0));
      update(() => show = false);
      await tester.pumpAndSettle();
      expect(reserve, 0);
      expect(find.text('Preserved draft 1'), findsOneWidget);
      expect(identical(element, draft.currentContext), isTrue);
      expect(find.byType(GlassGroup), findsNothing);
      update(() => show = true);
      await tester.pumpAndSettle();
      expect(reserve, greaterThan(0));
      expect(find.text('Preserved draft 1'), findsOneWidget);
    },
  );

  setUp(Counter.built.clear);

  testWidgets('tabs mount on first visit and stay alive', (tester) async {
    await tester.pumpWidget(app());
    expect(Counter.built, isEmpty);
    await tester.tap(tab('Orders'));
    await tester.pumpAndSettle();
    expect(Counter.built, {'orders'});
    await tester.tap(find.text('orders 0'));
    await tester.pump();
    expect(find.text('orders 1'), findsOneWidget);
    await tester.tap(tab('Home'));
    await tester.pumpAndSettle();
    // Hidden, not unmounted: its state survives.
    expect(find.text('orders 1'), findsNothing);
    await tester.tap(tab('Orders'));
    await tester.pumpAndSettle();
    expect(find.text('orders 1'), findsOneWidget);
    expect(Counter.built, {'orders'});
  });

  testWidgets('arrow keys, Home and End select and focus tabs', (tester) async {
    await tester.pumpWidget(app());
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(Counter.built, {'orders'});
    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pumpAndSettle();
    expect(Counter.built, {'orders', 'more'});
    expect(find.text('more 0'), findsOneWidget);
    // Wraps around, and the focused tab follows.
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(find.text('Home row 0'), findsOneWidget);
    expect(find.text('more 0'), findsNothing);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(find.text('more 0'), findsOneWidget);
    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.pumpAndSettle();
    expect(find.text('Home row 0'), findsOneWidget);
  });

  testWidgets('right-to-left mirrors the arrows', (tester) async {
    await tester.pumpWidget(app(direction: TextDirection.rtl));
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(find.text('orders 0'), findsOneWidget);
  });

  testWidgets('tabs announce the tab role, selection and badge', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(app());
    await tester.pumpAndSettle();
    final orders = tester.getSemantics(find.text('Orders'));
    expect(orders.role, SemanticsRole.tab);
    expect(orders.getSemanticsData().label, contains('Orders'));
    expect(orders.getSemanticsData().label, contains('3'));
    expect(orders.flagsCollection.isSelected, Tristate.isFalse);
    final home = tester.getSemantics(find.text('Home'));
    expect(home.flagsCollection.isSelected, Tristate.isTrue);
    expect(find.semantics.byLabel('Tabs'), findsOneWidget);
    expect(tester.takeException(), isNull);
    handle.dispose();
  });

  testWidgets('iOS 26 bar: a 62pt capsule of equal tabs, each a tenth wider than its share', (
    tester,
  ) async {
    double? reserved;
    await tester.pumpWidget(app(extra: (v) => reserved = v));
    await tester.pumpAndSettle();
    // The bar's measured height + the toolbar inset (G, 8): 54pt tabs 4pt from the glass edge
    // (a 3pt inset inside the 1px border).
    expect(reserved, 62 + 8);
    // 3 tabs: min(chrome 374, 3 × 90 + 16) wide, centred.
    expect(tester.getSize(bar), const Size(286, 62));
    expect(rect(tester, bar).center.dx, 195);
    final home = tester.getRect(button('home'));
    final orders = tester.getRect(button('orders'));
    final more = tester.getRect(button('more'));
    // A step is the 278pt inside over 3.1; each tab 1.1 steps, overlapping the one before by 0.1.
    const step = (286 - 2 - 6) / 3.1;
    expect(home.width, closeTo(1.1 * step, 1e-6));
    expect(orders.width, home.width);
    expect(home.height, 54);
    expect(orders.left, closeTo(home.right - 0.1 * step, 1e-6));
    expect(more.right, closeTo(tester.getRect(bar).right - 4, 1e-6));
  });

  testWidgets('scrolling moves the bar continuously and it settles on an end', (
    tester,
  ) async {
    double? reserved;
    await tester.pumpWidget(app(extra: (v) => reserved = v));
    await tester.pumpAndSettle();
    final full = tester.getRect(bar);
    // A quarter of the 56px minimize distance: a quarter of the way, held there while scrolling.
    feed(tester).jumpTo(14);
    await tester.pump();
    final quarter = tester.getRect(bar);
    expect(quarter.width, lessThan(full.width));
    expect(quarter.width, greaterThan(48));
    // Scrolling stops: it springs back to the nearer end, full.
    await tester.pump(const Duration(milliseconds: 200));
    await tester.pumpAndSettle();
    expect(tester.getRect(bar), full);
    // Past halfway it settles minimized: a 48pt circle at the leading edge, on the bar's line.
    await scrollTo(tester, 300);
    final small = tester.getRect(bar);
    expect(small.size, const Size(48, 48));
    expect(rect(tester, bar).left, 20);
    expect(small.center.dy, closeTo(full.center.dy, 1e-6));
    // The selected tab is centred in it; the others and the labels are gone.
    expect(
      (tester.getCenter(find.byType(LucideIcon).first) - small.center).distance,
      lessThan(1),
    );
    expect(
      tester.getRect(button('home')).width,
      closeTo(1.1 * (286 - 2 - 6) / 3.1, 0.01),
    );
    // The reserve keeps the full bar's height.
    expect(reserved, 70);
    // Scrolling up 40px restores it.
    await scrollTo(tester, 260);
    expect(tester.getRect(bar), full);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'compact: scrolling down shrinks the bar about its bottom and fades the labels',
    (tester) async {
      await tester.pumpWidget(app(minimize: TabMinimize.compact));
      await tester.pumpAndSettle();
      final full = tester.getRect(bar);
      final icon = tester.getCenter(find.byType(LucideIcon).at(1));
      // A short run down changes nothing: scrolling only picks the end.
      feed(tester).jumpTo(12);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 200));
      expect(tester.getRect(bar), full);
      // A 20px run compacts it, a spring carries it there.
      feed(tester).jumpTo(40);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 120));
      final mid = tester.getRect(bar);
      expect(mid.height, lessThan(full.height));
      expect(mid.height, greaterThan(52));
      await tester.pumpAndSettle();
      final small = tester.getRect(bar);
      expect(small.height, closeTo(52, 1e-6));
      expect(small.width, closeTo(full.width * 52 / full.height, 1e-6));
      expect(small.bottom, closeTo(full.bottom, 1e-6));
      expect(small.center.dx, closeTo(full.center.dx, 1e-6));
      // Every tab is still there and tappable; the labels are transparent.
      for (final id in ['home', 'orders', 'more']) {
        expect(button(id).hitTestable(), findsOneWidget);
      }
      final label = tester.widget<DefaultTextStyle>(
        find
            .ancestor(
              of: find.text('Orders'),
              matching: find.byType(DefaultTextStyle),
            )
            .first,
      );
      expect(label.style.color!.a, 0);
      // The icons sit lower, in the middle of their (smaller) tabs.
      expect(
        tester.getCenter(find.byType(LucideIcon).at(1)).dy,
        greaterThan(icon.dy),
      );
      // A tap on a tab opens it at once and brings the bar back.
      await tester.tap(button('orders'));
      await tester.pumpAndSettle();
      expect(Counter.built, contains('orders'));
      expect(tester.getRect(bar), full);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('compact: a short run up keeps it, a longer one restores it', (
    tester,
  ) async {
    await tester.pumpWidget(app(minimize: TabMinimize.compact));
    await tester.pumpAndSettle();
    final full = tester.getRect(bar);
    await scrollTo(tester, 300);
    expect(tester.getSize(bar).height, closeTo(52, 1e-6));
    await scrollTo(tester, 294);
    expect(tester.getSize(bar).height, closeTo(52, 1e-6));
    await scrollTo(tester, 280);
    expect(tester.getRect(bar), full);
  });

  testWidgets('the top always restores the bar', (tester) async {
    await tester.pumpWidget(app());
    await tester.pumpAndSettle();
    final full = tester.getRect(bar);
    await scrollTo(tester, 300);
    expect(tester.getSize(bar), const Size(48, 48));
    await scrollTo(tester, 0);
    expect(tester.getRect(bar), full);
  });

  testWidgets('a tap on the minimized bar only expands it', (tester) async {
    await tester.pumpWidget(app());
    await tester.pumpAndSettle();
    final full = tester.getRect(bar);
    await scrollTo(tester, 300);
    await tester.tapAt(tester.getCenter(bar));
    await tester.pumpAndSettle();
    expect(tester.getRect(bar), full);
    expect(Counter.built, isEmpty);
  });

  testWidgets('picking the selected tab scrolls to the top or reselects', (
    tester,
  ) async {
    await tester.pumpWidget(app());
    final scrollable = tester.state<ScrollableState>(
      find.byType(Scrollable).first,
    );
    // A short scroll that stops settles the bar full again.
    scrollable.position.jumpTo(20);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    await tester.pumpAndSettle();
    await tester.tap(tab('Home'));
    await tester.pumpAndSettle();
    expect(scrollable.position.pixels, 0);

    final reselected = <String>[];
    await tester.pumpWidget(app(onReselect: reselected.add));
    await tester.tap(tab('Home'));
    await tester.pumpAndSettle();
    expect(reselected, ['home']);
  });

  testWidgets('wide tab views lay icon and label in a row', (tester) async {
    await tester.pumpWidget(app(width: 800, accessory: const Text('Player')));
    await tester.pumpAndSettle();
    final icon = tester.getCenter(find.byType(LucideIcon).first);
    final label = tester.getCenter(find.text('Home'));
    expect((icon.dy - label.dy).abs(), lessThan(2));
    expect(label.dx, greaterThan(icon.dx));
    // The accessory sits above the bar, 420px wide.
    final accessory = find
        .ancestor(of: find.text('Player'), matching: find.byType(SizedBox))
        .first;
    expect(tester.getSize(accessory).width, 420);
    expect(
      tester.getBottomLeft(accessory).dy,
      lessThan(tester.getTopLeft(tab('Home')).dy),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('wide RTL tabs keep their natural label widths', (tester) async {
    const label = 'Orders and returns';
    await tester.pumpWidget(
      app(width: 650, direction: TextDirection.rtl, ordersLabel: label),
    );
    await tester.pumpAndSettle();

    final paragraph = tester.renderObject<RenderParagraph>(find.text(label));
    expect(paragraph.didExceedMaxLines, isFalse);
    final orders = tester.getRect(tab(label));
    final home = tester.getRect(tab('Home'));
    expect(orders.width, greaterThan(home.width));
    expect(orders.right, lessThanOrEqualTo(home.left));
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'minimized, the current tab leads and the accessory fills the row',
    (tester) async {
      await tester.pumpWidget(app(accessory: const Text('Player')));
      await tester.pumpAndSettle();
      final full = rect(tester, bar);
      expect(
        rect(tester, accessory).bottom,
        lessThan(full.top),
        reason: 'above the bar at rest',
      );
      await scrollTo(tester, 300);
      final small = rect(tester, bar);
      final player = rect(tester, accessory);
      expect(small, Rect.fromLTWH(20, full.center.dy - 24, 48, 48));
      // Chrome = 390 − 2 × 8 (the toolbar inset, G): the accessory takes the row after the circle
      // and the 8px toolbar gap, centred on the bar's line.
      expect(player.left, 20 + 48 + 8);
      expect(player.right, 390 - 20);
      expect(player.center.dy, closeTo(full.center.dy, 1e-6));
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('right to left, the minimized bar leads on the right', (
    tester,
  ) async {
    await tester.pumpWidget(
      app(accessory: const Text('Player'), direction: TextDirection.rtl),
    );
    await tester.pumpAndSettle();
    await scrollTo(tester, 300);
    final small = rect(tester, bar);
    expect(small.right, 390 - 20);
    expect(small.width, 48);
    expect(rect(tester, accessory).right, small.left - 8);
    expect(
      (tester.getCenter(find.byType(LucideIcon).first) - tester.getCenter(bar))
          .distance,
      lessThan(1),
    );
  });

  group('the bar is a selection track', () {
    testWidgets('dragging the selected tab selects the tab it is released on', (
      tester,
    ) async {
      final changes = <String>[];
      await tester.pumpWidget(app(changes: changes));
      await tester.pumpAndSettle();
      await drag(
        tester,
        tester.getCenter(button('home')),
        tester.getCenter(button('more')),
        midway: () => expect(changes, isEmpty, reason: 'only on release'),
      );
      await tester.pumpAndSettle();
      expect(changes, ['more']);
      expect(find.text('more 0'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'holding a tab grows only its lens: the bar and the tabs keep their size',
      (tester) async {
        await tester.pumpWidget(app());
        await tester.pumpAndSettle();
        final home = tester.getRect(button('home'));
        final orders = tester.getRect(button('orders'));
        final gesture = await tester.startGesture(
          home.center,
          kind: PointerDeviceKind.mouse,
        );
        await tester.pump(const Duration(milliseconds: 400));
        expect(tester.getRect(button('home')), home);
        expect(tester.getRect(button('orders')), orders);
        await gesture.up();
        await tester.pumpAndSettle();
      },
    );

    testWidgets('right to left, dragging left selects the tab it lands on', (
      tester,
    ) async {
      final changes = <String>[];
      await tester.pumpWidget(
        app(changes: changes, direction: TextDirection.rtl),
      );
      await tester.pumpAndSettle();
      final home = tester.getCenter(button('home'));
      final orders = tester.getCenter(button('orders'));
      expect(home.dx, greaterThan(orders.dx), reason: 'first tab on the right');
      await drag(tester, home, orders);
      await tester.pumpAndSettle();
      expect(changes, ['orders']);
    });

    testWidgets('a drag released where it started changes nothing', (
      tester,
    ) async {
      final changes = <String>[];
      await tester.pumpWidget(app(changes: changes));
      await tester.pumpAndSettle();
      final home = tester.getCenter(button('home'));
      await drag(tester, home, home + const Offset(12, 0));
      await tester.pumpAndSettle();
      expect(changes, isEmpty);
    });

    testWidgets('a badge is part of the tab\'s name; the bar is a tab list', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      final orders = tester.getSemantics(button('orders'));
      expect(orders.role, SemanticsRole.tab);
      expect(orders.getSemanticsData().label, 'Orders, 3');
      final home = tester.getSemantics(button('home'));
      expect(home.getSemanticsData().label, 'Home');
      expect(home.flagsCollection.isSelected, Tristate.isTrue);
      // Tabs are selected, never checked (that is a radio group's state).
      expect(orders.flagsCollection.isChecked, CheckedState.none);
      final bar = tester.getSemantics(
        find.byWidgetPredicate(
          (w) => w is Semantics && w.properties.role == SemanticsRole.tabBar,
        ),
      );
      expect(bar.getSemanticsData().label, 'Tabs');
      // The badge is drawn on the icon, the count visible once.
      expect(find.text('3'), findsOneWidget);
      handle.dispose();
    });

    testWidgets('a tab list roves with Left and Right only', (tester) async {
      final changes = <String>[];
      await tester.pumpWidget(app(changes: changes));
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      // Up and Down belong to the page, not a horizontal tab list.
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      await tester.pumpAndSettle();
      expect(changes, isEmpty);
      // Tabs activate as the keyboard reaches them, and focus follows.
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(changes, ['orders']);
      expect(
        Focus.of(tester.element(find.text('Orders'))).hasPrimaryFocus,
        isTrue,
      );
      // Enter on the selected tab reselects it (scrolls it to the top), not another change.
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(changes, ['orders']);
    });

    testWidgets(
      'minimized, the bar shows the selected tab and cannot be dragged',
      (tester) async {
        final changes = <String>[];
        await tester.pumpWidget(app(changes: changes, initial: 'home'));
        await tester.pumpAndSettle();
        await scrollTo(tester, 300);
        expect(tester.getSize(bar), const Size(48, 48));
        // A drag across the small bar picks up nothing and selects nothing.
        final home = tester.getCenter(bar);
        await drag(tester, home, home + const Offset(120, 0));
        await tester.pumpAndSettle();
        expect(changes, isEmpty);
        // The hidden tabs take no pointer.
        await tester.tapAt(tester.getCenter(button('more')));
        await tester.pumpAndSettle();
        expect(changes, isEmpty);
        // Keys still pick tabs while it is small; the new tab is the one it shows.
        await scrollTo(tester, 300);
        expect(tester.getSize(bar), const Size(48, 48), reason: 'small again');
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pump();
        await tester.sendKeyEvent(LogicalKeyboardKey.end);
        await tester.pumpAndSettle();
        expect(changes, ['more']);
        expect(tester.takeException(), isNull);
      },
    );
  });

  group('search role', () {
    final search = find.byWidgetPredicate(
      (w) => w is GlassGroup && w.glassId == 'search',
    );
    final accessory = find.byWidgetPredicate(
      (w) => w is GlassGroup && w.glassId == 'accessory',
    );

    testWidgets(
      'search is a 62pt circle 8 after the bar, the accessory as wide as both',
      (tester) async {
        await tester.pumpWidget(
          app(search: true, accessory: const Text('Player')),
        );
        await tester.pumpAndSettle();
        final b = rect(tester, bar);
        final s = rect(tester, search);
        expect(s.size, const Size(62, 62));
        expect(s.left - b.right, 8);
        expect(s.center.dy, b.center.dy);
        // 3 tabs + search: min(350, 286 + 70) = 350 wide, centred.
        expect(s.right - b.left, 350);
        expect((b.left + s.right) / 2, 195);
        final a = rect(tester, accessory);
        expect(a.left, b.left);
        expect(a.right, s.right);
        expect(a.height, 48);
        expect(b.top - a.bottom, 8);
      },
    );

    testWidgets(
      'a tap on search shows its panel and the bar stays full while it shows',
      (tester) async {
        final changes = <String>[];
        await tester.pumpWidget(app(search: true, changes: changes));
        await tester.pumpAndSettle();
        final full = rect(tester, bar);
        await tester.tap(search);
        await tester.pumpAndSettle();
        expect(changes, ['search']);
        expect(find.text('Search row 0'), findsOneWidget);
        expect(
          tester
              .getSemantics(find.bySemanticsLabel('Search'))
              .flagsCollection
              .isSelected,
          Tristate.isTrue,
        );
        await scrollTo(tester, 300);
        expect(rect(tester, bar), full);
        await tester.tap(tab('Home'));
        await tester.pumpAndSettle();
        expect(changes, ['search', 'home']);
      },
    );

    testWidgets(
      'minimized: the tab leads, search trails, the accessory between',
      (tester) async {
        await tester.pumpWidget(
          app(search: true, accessory: const Text('Player')),
        );
        await tester.pumpAndSettle();
        await scrollTo(tester, 300);
        final b = rect(tester, bar);
        final s = rect(tester, search);
        final a = rect(tester, accessory);
        expect(b.size, const Size(48, 48));
        expect(s.size, const Size(48, 48));
        expect(b.left, 20);
        expect(s.right, 390 - 20);
        expect(s.center.dy, closeTo(b.center.dy, 1e-6));
        expect(a.left - b.right, closeTo(8, 1e-6));
        expect(s.left - a.right, closeTo(8, 1e-6));
        // A tap on the small search circle opens search and brings the bar back.
        await tester.tap(search);
        await tester.pumpAndSettle();
        expect(tester.getSize(bar).height, 62);
        expect(find.text('Search row 0'), findsOneWidget);
      },
    );
  });
}

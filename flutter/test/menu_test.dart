import 'dart:convert';
import 'dart:math' as math;
import 'dart:io';
import 'dart:ui' show PointerDeviceKind;

import 'package:feeef_ui/feeef_ui.dart';
import 'package:feeef_ui/glass/surface_glass.dart';
import 'package:flutter/foundation.dart'
    show TargetPlatform, debugDefaultTargetPlatformOverride;
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart' hide Action;
import 'package:flutter_test/flutter_test.dart';

import 'widgets_test.dart' show host;

/// A small app (320 × 260) in the middle of an 800 × 600 window: panels must stay inside it, not
/// just inside the window.
const _app = Size(320, 260);

Widget _frame(Widget child, {TextDirection direction = TextDirection.ltr}) =>
    host(
      SizedBox.fromSize(
        size: _app,
        child: FloatingBoundary(child: child),
      ),
      direction: direction,
    );

Rect _bounds(WidgetTester tester) =>
    tester.getRect(find.byType(FloatingBoundary));

void _expectInside(WidgetTester tester, Finder panel, {double padding = 12}) {
  final bounds = _bounds(tester).deflate(padding - 0.01);
  final rect = tester.getRect(panel);
  expect(
    bounds.contains(rect.topLeft) && bounds.contains(rect.bottomRight),
    isTrue,
    reason: '$rect is not inside $bounds',
  );
}

Future<void> _settle(WidgetTester tester, [int steps = 14]) async {
  for (var i = 0; i < steps; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

/// Places [trigger] at [alignment] inside the app.
Widget _at(Alignment alignment, Widget trigger) =>
    Align(alignment: alignment, child: trigger);

const _corners = {
  'top left': Alignment.topLeft,
  'top right': Alignment.topRight,
  'bottom left': Alignment.bottomLeft,
  'bottom right': Alignment.bottomRight,
  'left': Alignment.centerLeft,
  'right': Alignment.centerRight,
  'top': Alignment.topCenter,
  'bottom': Alignment.bottomCenter,
};

List<CommandAction> _actions(int n) => [
  for (var i = 0; i < n; i++)
    CommandAction(id: 'a$i', label: 'Action number $i', onAction: () {}),
];

void main() {
  final fixture = jsonDecode(
    File('test/fixtures/menu.json').readAsStringSync(),
  ) as Map<String, dynamic>;
  double n(Object? v) => (v as num).toDouble();

  group('menu glass and placement match the web kit', () {
    test('menu material', () {
      final m = fixture['material'] as Map<String, dynamic>;
      expect(glassMenuVeil, n(m['menu']['veil']));
      expect(glassMenuBlur, n(m['menu']['blur']));
      expect(glassMenuShadow.dy, n(m['menu']['shadow']['dy']));
      expect(glassMenuShadow.blur, n(m['menu']['shadow']['blur']));
      expect(glassMenuShadow.inset, n(m['menu']['shadow']['inset']));
      expect(glassMenuShadow.alpha, n(m['menu']['shadow']['alpha']));
      for (final dark in [false, true]) {
        final e = m[dark ? 'dark' : 'light'] as Map<String, dynamic>;
        final a = glassMenuMaterial(dark: dark);
        expect(a.veil, closeTo(n(e['veil']), 1e-9));
        expect(a.saturate, closeTo(n(e['saturate']), 1e-9));
        expect(a.gain, closeTo(n(e['gain']), 1e-9));
        expect(a.offset, closeTo(n(e['offset']), 1e-9));
      }
      for (final b in m['blur'] as List) {
        expect(
          glassKindBlur(GlassKind.menu, n(b[0]), 0.5, blurOn: false),
          closeTo(n(b[1]), 1e-9),
        );
      }
    });

    test('alignment', () {
      for (final a in fixture['align'] as List) {
        expect(
          menuAlign(
            a['toolbar'] as bool,
            n(a['center']),
            n(a['left']),
            n(a['right']),
            rtl: a['rtl'] as bool,
          ).name,
          a['align'],
        );
      }
    });
  });

  group('menu glass', () {
    Finder menuGlass() => find.byWidgetPredicate(
      (w) => w is GlassContainer && w.material == GlassKind.menu,
    );

    Rect glassRect(WidgetTester tester) {
      final element = tester.element(menuGlass());
      final paths = GlassContainer.debugPathsOf(element);
      final origin = tester.getTopLeft(menuGlass());
      final shape = paths.single.shapes.single;
      return Rect.fromLTWH(
        shape.x,
        shape.y,
        shape.width,
        shape.height,
      ).shift(origin);
    }

    Widget toolbarMenu() => _frame(
      _at(
        Alignment.topRight,
        GlassScope(
          child: ToolbarGroup(
            label: 'Order',
            children: [
              ActionsMenuAnchor(
                label: 'Order actions',
                actions: _actions(3),
                builder: (open) => IconButton(
                  appearance: ButtonAppearance.toolbar,
                  ariaLabel: 'Order actions',
                  onClick: open ?? () {},
                  icon: const LucideEllipsis(),
                ),
              ),
            ],
          ),
        ),
      ),
    );

    int shapesIn(WidgetTester tester, Finder container) =>
        GlassContainer.debugPathsOf(tester.element(container))
            .expand((path) => path.shapes)
            .length;

    Widget glassRow() => ToolbarGroup(
      label: 'Inner',
      children: [
        IconButton(
          appearance: ButtonAppearance.toolbar,
          ariaLabel: 'Inner',
          onClick: () {},
          icon: const LucideEllipsis(),
        ),
      ],
    );

    testWidgets(
      'a glass row inside a menu or popover never joins its glass or the glass around it',
      (tester) async {
        final outer = find.byWidgetPredicate(
          (w) => w is GlassContainer && w.material == GlassKind.regular,
        );
        await tester.pumpWidget(
          _frame(
            _at(
              Alignment.topLeft,
              GlassScope(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    glassRow(),
                    MenuSurface(
                      label: 'Menu',
                      top: glassRow(),
                      child: const SizedBox(height: 80, width: 200),
                    ),
                    Popover(
                      label: 'Note',
                      trigger: (context, toggle, open) => GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: toggle,
                        child: const SizedBox(
                          key: Key('trigger'),
                          width: 60,
                          height: 40,
                        ),
                      ),
                      content: (context, close) => glassRow(),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.byKey(const Key('trigger')));
        await _settle(tester);
        // The page row alone in the outer glass; the menu's and the popover's glass each one shape.
        expect(shapesIn(tester, outer.first), 1);
        for (final element in menuGlass().evaluate()) {
          expect(
            GlassContainer.debugPathsOf(element)
                .expand((path) => path.shapes)
                .length,
            1,
          );
        }
        expect(menuGlass(), findsNWidgets(2));
      },
    );

    double fadeOf(WidgetTester tester) =>
        PanelFade.of(tester.element(menuGlass())).value;

    testWidgets('fades in and out in place, glass and rows together', (
      tester,
    ) async {
      await tester.pumpWidget(toolbarMenu());
      final trigger = find.byType(IconButton);
      final rest = tester.getRect(trigger);
      await tester.tap(trigger);
      await tester.pump();
      expect(fadeOf(tester), 0);
      await _settle(tester, 4);
      final menu = tester.getRect(find.byType(MenuSurface));
      final glass = glassRect(tester).size;
      expect(fadeOf(tester), 1);
      expect(tester.getRect(trigger), rest);

      await tester.tap(find.text('Action number 1'));
      await tester.pump();
      var last = 1.0;
      for (var i = 0; i < 5; i++) {
        await tester.pump(const Duration(milliseconds: 16));
        // Never anywhere else, never another shape, and each frame fainter.
        final now = tester.getRect(find.byType(MenuSurface));
        expect((now.center - menu.center).distance, lessThan(0.5));
        expect(now.width / menu.width, inInclusiveRange(0.98, 1));
        expect(glassRect(tester).width, closeTo(glass.width, 0.01));
        expect(glassRect(tester).height, closeTo(glass.height, 0.01));
        expect(fadeOf(tester), lessThan(last));
        last = fadeOf(tester);
        expect(tester.getRect(trigger), rest);
      }
      await tester.pump(const Duration(milliseconds: 40));
      expect(find.byType(MenuSurface), findsNothing);
    });

    testWidgets('reopened while it leaves, it turns around', (tester) async {
      await tester.pumpWidget(toolbarMenu());
      await tester.tap(find.byType(IconButton));
      await _settle(tester, 4);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.escape);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));
      final before = fadeOf(tester);
      expect(before, inExclusiveRange(0, 1));
      await tester.tap(find.byType(IconButton), warnIfMissed: false);
      await tester.pump();
      expect(fadeOf(tester), closeTo(before, 0.001));
      await _settle(tester, 4);
      expect(fadeOf(tester), 1);
      await tester.pumpWidget(const SizedBox());
      await _settle(tester);
    });
  });

  group('placeAnchoredPanel', () {
    const bounds = Rect.fromLTWH(12, 12, 296, 236);

    test('opens below, flips above when there is no room, shifts inside', () {
      final below = placeAnchoredPanel(
        bounds: bounds,
        anchor: const Rect.fromLTWH(20, 20, 40, 40),
        size: const Size(120, 100),
        sideOffset: 8,
      );
      expect(below.side, PanelSide.bottom);
      expect(below.rect.top, 68);
      // Centred on the trigger would cross the left edge: shifted to it.
      expect(below.rect.left, 12);

      final above = placeAnchoredPanel(
        bounds: bounds,
        anchor: const Rect.fromLTWH(200, 200, 40, 40),
        size: const Size(120, 100),
        sideOffset: 8,
      );
      expect(above.side, PanelSide.top);
      expect(above.rect.bottom, 192);
      expect(above.rect.right, lessThanOrEqualTo(bounds.right));
    });

    test(
      'a covering panel starts at its trigger edge and slides, never flips',
      () {
        final down = placeAnchoredPanel(
          bounds: bounds,
          anchor: const Rect.fromLTWH(200, 20, 44, 44),
          size: const Size(150, 120),
          cover: true,
          align: PanelAlign.end,
        );
        expect(down.rect.top, 20);
        expect(down.rect.right, 244);
        final up = placeAnchoredPanel(
          bounds: bounds,
          anchor: const Rect.fromLTWH(100, 190, 44, 44),
          size: const Size(150, 120),
          cover: true,
        );
        // It slides up just enough to fit, still over its trigger.
        expect(up.side, PanelSide.bottom);
        expect(up.rect.bottom, bounds.bottom);
      },
    );

    test('logical sides and alignment mirror in RTL', () {
      final ltr = placeAnchoredPanel(
        bounds: bounds,
        anchor: const Rect.fromLTWH(100, 100, 40, 30),
        size: const Size(80, 40),
        side: PanelSide.end,
        align: PanelAlign.start,
        sideOffset: 4,
      );
      expect(ltr.rect.left, 144);
      expect(ltr.rect.top, 100);
      final rtl = placeAnchoredPanel(
        bounds: bounds,
        anchor: const Rect.fromLTWH(100, 100, 40, 30),
        size: const Size(80, 40),
        side: PanelSide.end,
        align: PanelAlign.start,
        sideOffset: 4,
        direction: TextDirection.rtl,
      );
      expect(rtl.rect.right, 96);
      // An end panel with no room on its side flips to the start.
      final flipped = placeAnchoredPanel(
        bounds: bounds,
        anchor: const Rect.fromLTWH(250, 100, 40, 30),
        size: const Size(80, 40),
        side: PanelSide.end,
        sideOffset: 4,
      );
      expect(flipped.side, PanelSide.start);
      expect(flipped.rect.right, 246);
    });

    test('a side panel that fits neither side drops below, never squeezed', () {
      // A 250-wide submenu beside a row of a menu that fills most of the bounds.
      const row = Rect.fromLTWH(22, 60, 230, 42);
      for (final dir in TextDirection.values) {
        final rtl = dir == TextDirection.rtl;
        final anchor = rtl ? const Rect.fromLTWH(68, 60, 230, 42) : row;
        final p = placeAnchoredPanel(
          bounds: bounds,
          anchor: anchor,
          size: const Size(250, 120),
          side: PanelSide.end,
          align: PanelAlign.start,
          sideOffset: 4,
          direction: dir,
        );
        expect(p.side, PanelSide.bottom);
        expect(p.rect.width, 250);
        expect(p.rect.top, anchor.bottom);
        // Lined up with the row's start edge, shifted inside.
        if (rtl) {
          expect(p.rect.right, anchor.right);
        } else {
          expect(p.rect.left, anchor.left);
        }
        expect(p.rect.left, greaterThanOrEqualTo(bounds.left));
        expect(p.rect.right, lessThanOrEqualTo(bounds.right));
      }
      // When one side fits, it still opens beside (flipped if needed).
      final beside = placeAnchoredPanel(
        bounds: bounds,
        anchor: const Rect.fromLTWH(200, 60, 100, 42),
        size: const Size(150, 120),
        side: PanelSide.end,
        sideOffset: 4,
      );
      expect(beside.side, PanelSide.start);
      expect(beside.rect.right, 196);
    });

    test('room caps the extent; bigger panels keep their start', () {
      expect(
        panelMaxExtent(
          bounds,
          const Rect.fromLTWH(20, 30, 40, 40),
          PanelSide.bottom,
        ),
        // Too little on either side: it may slide over its trigger.
        bounds.height,
      );
      expect(
        panelMaxExtent(
          const Rect.fromLTWH(0, 0, 400, 900),
          const Rect.fromLTWH(20, 30, 40, 40),
          PanelSide.bottom,
        ),
        900 - 70,
      );
      final huge = placeAnchoredPanel(
        bounds: bounds,
        anchor: const Rect.fromLTWH(20, 30, 40, 40),
        size: const Size(400, 400),
      );
      expect(huge.rect.topLeft, const Offset(12, 12));
    });
  });

  group('the on-screen keyboard', () {
    for (final alignment in [Alignment.bottomRight, Alignment.center]) {
      testWidgets('a menu opened at $alignment stays above it', (tester) async {
        final keyboard = ValueNotifier(0.0);
        addTearDown(keyboard.dispose);
        await tester.pumpWidget(
          host(
            SizedBox.fromSize(
              size: _app,
              child: ValueListenableBuilder(
                valueListenable: keyboard,
                builder: (context, height, child) => MediaQuery(
                  data: MediaQueryData(
                    size: _app,
                    viewInsets: EdgeInsets.only(bottom: height),
                  ),
                  child: child!,
                ),
                child: FloatingBoundary(
                  // A page that already made room for the keyboard hides it from its menus.
                  child: Builder(
                    builder: (context) => MediaQuery.removeViewInsets(
                      context: context,
                      removeBottom: true,
                      child: _at(
                        alignment,
                        ActionsMenuAnchor(
                          label: 'Order actions',
                          actions: _actions(3),
                          builder: (open) => IconButton(
                            key: const Key('trigger'),
                            ariaLabel: 'Order actions',
                            onClick: open ?? () {},
                            icon: const F7Icon(F7Icons.ellipsis),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.byKey(const Key('trigger')));
        await _settle(tester);
        final menu = find.byType(MenuSurface);
        final rest = tester.getRect(menu);
        // It rises under the open menu, frame by frame, and pushes it up without a jump.
        var last = rest.top;
        for (var height = 0.0; height <= _app.height * .55; height += 10) {
          keyboard.value = height;
          await tester.pump(const Duration(milliseconds: 16));
          final rect = tester.getRect(menu);
          expect(
            rect.bottom,
            lessThanOrEqualTo(_bounds(tester).bottom - height - 12 + .01),
          );
          expect(
            rect.top,
            greaterThanOrEqualTo(_bounds(tester).top + 12 - .01),
          );
          expect(last - rect.top, inInclusiveRange(-.01, 10.01));
          last = rect.top;
        }
        keyboard.value = 0;
        await tester.pump(const Duration(milliseconds: 16));
        expect(tester.getRect(menu), rest);
        await tester.pumpWidget(const SizedBox());
      });
    }
  });

  group('every kit popup stays inside its app', () {
    for (final MapEntry(key: where, value: alignment) in _corners.entries) {
      testWidgets('an actions menu opened at the $where', (tester) async {
        await tester.pumpWidget(
          _frame(
            _at(
              alignment,
              ActionsMenuAnchor(
                label: 'Order actions',
                actions: _actions(7),
                builder: (open) => IconButton(
                  variant: .text,
                  ariaLabel: 'Order actions',
                  onClick: open ?? () {},
                  icon: const LucideIcon(LucideIcons.ellipsis),
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.byType(IconButton));
        await _settle(tester);
        expect(find.byType(MenuSurface), findsOneWidget);
        _expectInside(tester, find.byType(MenuSurface));
      });

      testWidgets('a popover opened at the $where', (tester) async {
        await tester.pumpWidget(
          _frame(
            _at(
              alignment,
              Popover(
                label: 'Note',
                sideOffset: 8,
                collisionPadding: 12,
                width: 220,
                trigger: (context, toggle, open) => GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: toggle,
                  child: const SizedBox(
                    key: Key('trigger'),
                    width: 60,
                    height: 40,
                  ),
                ),
                content: (context, close) =>
                    const SizedBox(height: 140, child: Text('panel')),
              ),
            ),
          ),
        );
        await tester.tap(find.byKey(const Key('trigger')));
        await _settle(tester, 2);
        _expectInside(tester, find.byType(PopoverSurface));
      });

      testWidgets('a select opened at the $where', (tester) async {
        await tester.pumpWidget(
          _frame(
            _at(
              alignment,
              SizedBox(
                width: 140,
                child: Select(
                  ariaLabel: 'Wilaya',
                  value: 'alger',
                  onValueChange: (_) {},
                  children: [
                    for (final w in [
                      'Alger',
                      'Oran',
                      'Blida',
                      'Sétif',
                      'Annaba',
                    ])
                      Option(value: w.toLowerCase(), child: Text(w)),
                  ],
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.byType(Select));
        await _settle(tester);
        _expectInside(tester, find.byType(MenuSurface));
      });

      testWidgets('a tooltip shown at the $where', (tester) async {
        await tester.pumpWidget(
          _frame(
            _at(
              alignment,
              const Tooltip(
                label: 'A rather long tooltip label',
                child: SizedBox(width: 40, height: 40),
              ),
            ),
          ),
        );
        final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
        await mouse.addPointer(location: Offset.zero);
        await mouse.moveTo(tester.getCenter(find.byType(Tooltip)));
        await tester.pump(const Duration(milliseconds: 800));
        await tester.pump();
        final label = find.text('A rather long tooltip label');
        expect(label, findsOneWidget);
        _expectInside(tester, label);
        await mouse.removePointer();
      });
    }
  });

  testWidgets('the menu covers its trigger and fades out', (tester) async {
    await tester.pumpWidget(
      _frame(
        _at(
          Alignment.topCenter,
          Padding(
            padding: const EdgeInsets.only(top: 20),
            child: ActionsMenuAnchor(
              label: 'Order actions',
              actions: _actions(3),
              builder: (open) => IconButton(
                variant: .text,
                ariaLabel: 'Order actions',
                onClick: open ?? () {},
                icon: const LucideIcon(LucideIcons.ellipsis),
              ),
            ),
          ),
        ),
      ),
    );
    final trigger = tester.getRect(find.byType(IconButton));
    await tester.tap(find.byType(IconButton));
    await _settle(tester);
    final menu = tester.getRect(find.byType(MenuSurface));
    // Covers the trigger, top-aligned, centred (an in-content trigger), at least 250 wide.
    expect(menu.top, closeTo(trigger.top, 0.5));
    expect(menu.center.dx, closeTo(trigger.center.dx, 0.5));
    expect(menu.width, greaterThanOrEqualTo(250));

    await tester.tap(find.text('Action number 1'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    // Still mounted while it fades out.
    expect(find.byType(MenuSurface), findsOneWidget);
    await _settle(tester);
    expect(find.byType(MenuSurface), findsNothing);
  });

  testWidgets(
    'a toolbar menu lines up with the trigger edge nearest its side',
    (tester) async {
      for (final dir in TextDirection.values) {
        await tester.pumpWidget(
          _frame(
            _at(
              Alignment.topRight,
              ActionsBar(
                label: 'Tools',
                actions: [
                  for (var i = 0; i < 8; i++)
                    CommandAction(
                      id: 't$i',
                      label: 'Tool $i',
                      priority: i.toDouble(),
                      onAction: () {},
                    ),
                ],
              ),
            ),
            direction: dir,
          ),
        );
        await tester.pumpAndSettle();
        final more = find.bySemanticsLabel('More actions');
        final trigger = tester.getRect(more.first);
        await tester.tap(more.first);
        await _settle(tester);
        final menu = tester.getRect(find.byType(MenuSurface));
        // The menu lines up with the trigger's edge on the side of the app it sits on (or the
        // bounds' padded edge when the trigger sits in the padding).
        final bounds = _bounds(tester).deflate(12);
        if (trigger.center.dx < _bounds(tester).center.dx) {
          expect(menu.left, closeTo(math.max(trigger.left, bounds.left), 0.5));
        } else {
          expect(
            menu.right,
            closeTo(math.min(trigger.right, bounds.right), 0.5),
          );
        }
        _expectInside(tester, find.byType(MenuSurface));
        await tester.tapAt(_bounds(tester).bottomLeft + const Offset(4, -4));
        await _settle(tester);
      }
    },
  );

  testWidgets('an open panel follows its trigger when the page scrolls', (
    tester,
  ) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await tester.pumpWidget(
      _frame(
        ListView(
          controller: controller,
          children: [
            const SizedBox(height: 60),
            Center(
              child: Popover(
                label: 'Note',
                sideOffset: 8,
                width: 160,
                trigger: (context, toggle, open) => GestureDetector(
                  onTap: toggle,
                  child: const SizedBox(
                    width: 60,
                    height: 30,
                    child: Text('open'),
                  ),
                ),
                content: (context, close) =>
                    const SizedBox(height: 40, child: Text('panel')),
              ),
            ),
            const SizedBox(height: 600),
          ],
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await _settle(tester, 2);
    final before = tester.getRect(find.byType(PopoverSurface));
    controller.jumpTo(20);
    await tester.pump();
    final after = tester.getRect(find.byType(PopoverSurface));
    expect(after.top, closeTo(before.top - 20, 0.5));
    expect(
      after.top,
      closeTo(tester.getRect(find.text('open')).bottom + 8, 0.5),
    );
  });

  testWidgets('reduced motion: the menu only fades', (tester) async {
    await tester.pumpWidget(
      _frame(
        Builder(
          builder: (context) => MediaQuery(
            data: MediaQuery.of(context).copyWith(disableAnimations: true),
            child: _at(
              Alignment.center,
              ActionsMenuAnchor(
                label: 'Order actions',
                actions: _actions(2),
                builder: (open) => IconButton(
                  variant: .text,
                  ariaLabel: 'Order actions',
                  onClick: open ?? () {},
                  icon: const LucideIcon(LucideIcons.ellipsis),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.byType(IconButton));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.byType(MenuSurface), findsOneWidget);
    await tester.sendKeyDownEvent(LogicalKeyboardKey.escape);
    await _settle(tester, 4);
    expect(find.byType(MenuSurface), findsNothing);
  });

  group('narrow windows (390 px)', () {
    Future<Rect> phone(
      WidgetTester tester,
      Alignment alignment,
      Widget trigger, {
      TextDirection direction = TextDirection.ltr,
    }) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        host(
          SizedBox(
            width: 390,
            height: 844,
            child: FloatingBoundary(
              child: Align(
                alignment: alignment,
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: trigger,
                ),
              ),
            ),
          ),
          direction: direction,
        ),
      );
      return _bounds(tester);
    }

    Widget menuButton({
      required List<Action> actions,
      bool cover = true,
      PanelSide side = PanelSide.bottom,
      Size size = const Size(44, 44),
    }) => ActionsMenuAnchor(
      label: 'Order actions',
      actions: actions,
      cover: cover,
      side: side,
      builder: (open) => GestureDetector(
        key: const Key('trigger'),
        behavior: HitTestBehavior.opaque,
        onTap: open,
        child: SizedBox.fromSize(size: size),
      ),
    );

    final nested = <Action>[
      CommandAction(
        id: 'print',
        label: 'Print shipping label',
        icon: const LucideIcon(LucideIcons.printer),
        onAction: () {},
      ),
      GroupAction(
        id: 'courier',
        label: 'Send with',
        icon: const LucideIcon(LucideIcons.truck),
        actions: [
          for (final c in ['Yalidine', 'ZR Express', 'Maystro'])
            CommandAction(id: c, label: c, onAction: () {}),
          GroupAction(
            id: 'more',
            label: 'More couriers',
            actions: [
              for (final c in ['Ecotrack', 'Noest Express'])
                CommandAction(id: c, label: c, onAction: () {}),
            ],
          ),
        ],
      ),
    ];

    for (final direction in TextDirection.values) {
      for (final MapEntry(key: where, value: alignment) in {
        'top-left': Alignment.topLeft,
        'top-right': Alignment.topRight,
      }.entries) {
        testWidgets(
          'submenus keep their width at the $where (${direction.name})',
          (tester) async {
            final bounds = await phone(
              tester,
              alignment,
              menuButton(actions: nested),
              direction: direction,
            );
            final minWidth = math.min(250.0, bounds.width - 24);
            await tester.tap(find.byKey(const Key('trigger')));
            await _settle(tester);
            await tester.tap(find.text('Send with'));
            await _settle(tester);
            expect(find.byType(MenuSurface), findsNWidgets(2));
            final sub = find.byType(MenuSurface).last;
            expect(tester.getSize(sub).width, greaterThanOrEqualTo(minWidth));
            _expectInside(tester, sub);
            // One line per label, not one letter per line.
            expect(
              tester.getSize(find.text('ZR Express')).height,
              lessThan(30),
            );

            await tester.tap(find.text('More couriers'));
            await _settle(tester);
            expect(find.byType(MenuSurface), findsNWidgets(3));
            final third = find.byType(MenuSurface).last;
            expect(tester.getSize(third).width, greaterThanOrEqualTo(minWidth));
            _expectInside(tester, third);
            expect(tester.takeException(), isNull);
          },
        );
      }

      testWidgets('the submenu chevron points to the inline end '
          '(${direction.name})', (tester) async {
        await phone(
          tester,
          Alignment.center,
          menuButton(actions: nested),
          direction: direction,
        );
        await tester.tap(find.byKey(const Key('trigger')));
        await _settle(tester);
        final flip = tester.widget<Transform>(
          find
              .ancestor(
                of: find.byType(F7ChevronRight),
                matching: find.byType(Transform),
              )
              .first,
        );
        expect(
          flip.transform.storage[0],
          direction == TextDirection.rtl ? -1 : 1,
        );
      });

      testWidgets('cover: false opens beside a rail item on its side '
          '(${direction.name})', (tester) async {
        final rtl = direction == TextDirection.rtl;
        await phone(
          tester,
          rtl ? Alignment.centerRight : Alignment.centerLeft,
          menuButton(
            actions: _actions(3),
            cover: false,
            side: PanelSide.end,
            size: const Size(66, 66),
          ),
          direction: direction,
        );
        final trigger = tester.getRect(find.byKey(const Key('trigger')));
        await tester.tap(find.byKey(const Key('trigger')));
        await _settle(tester);
        final menu = tester.getRect(find.byType(MenuSurface));
        if (rtl) {
          expect(menu.right, closeTo(trigger.left - 4, 0.5));
        } else {
          expect(menu.left, closeTo(trigger.right + 4, 0.5));
        }
        // Lined up with the item's top.
        expect(menu.top, closeTo(trigger.top, 0.5));
        _expectInside(tester, find.byType(MenuSurface));
      });
    }

    for (final withIcon in [false, true]) {
      testWidgets(
        withIcon
            ? 'one row with an icon: every row keeps the icon slot'
            : 'no row with an icon: no row reserves the icon slot',
        (tester) async {
          await phone(
            tester,
            Alignment.center,
            menuButton(
              actions: [
                ..._actions(2),
                CommandAction(
                  id: 'print',
                  label: 'Print',
                  icon: withIcon ? const LucideIcon(LucideIcons.printer) : null,
                  onAction: () {},
                ),
              ],
            ),
          );
          await tester.tap(find.byKey(const Key('trigger')));
          await _settle(tester);
          const tokens = MenuTokens.comfortable;
          final menu = tester.getRect(find.byType(MenuSurface));
          final inset =
              tester.getRect(find.text('Action number 0')).left - menu.left;
          // The glass inset + row padding, plus the 18 px slot and its 12 px gap with an icon.
          expect(
            inset,
            closeTo(tokens.inset + tokens.rowInline + (withIcon ? 30 : 0), 0.5),
          );
        },
      );
    }

    test('menuHasLeading', () {
      expect(menuHasLeading(_actions(2), const {}), isFalse);
      expect(menuHasLeading(_actions(2), {'a1'}), isTrue);
      expect(
        menuHasLeading([
          ToggleAction(
            id: 't',
            label: 'Urgent',
            checked: false,
            onCheckedChange: (_) {},
          ),
        ], const {}),
        isTrue,
      );
    });
  });

  group('desktop menus', () {
    Widget trigger({String? search, List<Action>? actions}) =>
        ActionsMenuAnchor(
          label: 'Order actions',
          search: search,
          actions: actions ?? _actions(3),
          builder: (open) => IconButton(
            key: const Key('trigger'),
            variant: .text,
            ariaLabel: 'Order actions',
            onClick: open ?? () {},
            icon: const F7Icon(F7Icons.ellipsis),
          ),
        );

    testWidgets('a mouse on a wide screen makes menus dense (macOS)', (
      tester,
    ) async {
      debugDefaultTargetPlatformOverride = TargetPlatform.macOS;
      try {
        await tester.pumpWidget(_frame(trigger()));
        await tester.tap(find.byKey(const Key('trigger')));
        await _settle(tester);
        expect(tester.getSize(find.byType(MenuRow).first).height, 36);
        final context = tester.element(find.byType(MenuRow).first);
        expect(MenuTokens.of(context).radiusIn(context), 18);
        expect(MenuTokens.of(context).fontSize, 14);
      } finally {
        debugDefaultTargetPlatformOverride = null;
      }
    });

    testWidgets('touch keeps the comfortable rows', (tester) async {
      await tester.pumpWidget(_frame(trigger()));
      await tester.tap(find.byKey(const Key('trigger')));
      await _settle(tester);
      expect(tester.getSize(find.byType(MenuRow).first).height, 44);
    });

    testWidgets('a narrow window keeps the comfortable rows with a mouse', (
      tester,
    ) async {
      debugDefaultTargetPlatformOverride = TargetPlatform.macOS;
      tester.view.physicalSize = const Size(700, 600);
      tester.view.devicePixelRatio = 1;
      try {
        await tester.pumpWidget(_frame(trigger()));
        await tester.tap(find.byKey(const Key('trigger')));
        await _settle(tester);
        expect(tester.getSize(find.byType(MenuRow).first).height, 42);
      } finally {
        debugDefaultTargetPlatformOverride = null;
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      }
    });

    testWidgets('a search field filters the rows; Enter runs the first match', (
      tester,
    ) async {
      final ran = <String>[];
      await tester.pumpWidget(
        _frame(
          trigger(
            search: 'Search actions',
            actions: [
              for (var i = 0; i < 5; i++)
                CommandAction(
                  id: 'a$i',
                  label: 'Action number $i',
                  onAction: () => ran.add('a$i'),
                ),
            ],
          ),
        ),
      );
      await tester.tap(find.byKey(const Key('trigger')));
      await _settle(tester);
      expect(find.byType(MenuSearch), findsOneWidget);
      await tester.enterText(find.byType(EditableText), '3');
      await tester.pump();
      expect(find.text('Action number 3'), findsOneWidget);
      expect(find.text('Action number 2'), findsNothing);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await _settle(tester);
      expect(ran, ['a3']);

      await tester.tap(find.byKey(const Key('trigger')));
      await _settle(tester);
      await tester.enterText(find.byType(EditableText), 'zzz');
      await tester.pump();
      expect(find.byType(MenuEmpty), findsOneWidget);
      expect(find.text('No matches'), findsOneWidget);
      // Escape clears the search first, then closes the menu.
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pump();
      expect(find.text('Action number 0'), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await _settle(tester);
      expect(find.byType(MenuSurface), findsNothing);
    });

    testWidgets('a submenu appears in place, sharp, and goes at once', (
      tester,
    ) async {
      await tester.pumpWidget(
        _frame(
          trigger(
            actions: [
              GroupAction(
                id: 'courier',
                label: 'Send with',
                search: 'Search couriers',
                actions: [
                  for (final name in ['Yalidine', 'ZR Express', 'Maystro'])
                    CommandAction(id: name, label: name, onAction: () {}),
                ],
              ),
            ],
          ),
        ),
      );
      await tester.tap(find.byKey(const Key('trigger')));
      await _settle(tester);
      await tester.tap(find.text('Send with'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 16));
      final sub = find.byType(MenuSurface).last;
      // Opaque from its first frame.
      expect(PanelFade.of(tester.element(sub)).value, 1);
      expect(find.byType(MenuSearch), findsOneWidget);

      // Closing the submenu removes it on the next frame.
      await tester.tap(find.text('Send with'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 16));
      expect(find.byType(MenuSurface), findsOneWidget);
    });

    testWidgets(
      'a mouse resting on a row opens its submenu, kept on the way in',
      (tester) async {
        await tester.pumpWidget(
          _frame(
            trigger(
              actions: [
                GroupAction(
                  id: 'courier',
                  label: 'Send with',
                  actions: [
                    for (final name in ['Yalidine', 'ZR Express'])
                      CommandAction(id: name, label: name, onAction: () {}),
                  ],
                ),
                CommandAction(
                  id: 'cancel',
                  label: 'Cancel order',
                  onAction: () {},
                ),
              ],
            ),
          ),
        );
        await tester.tap(find.byKey(const Key('trigger')));
        await _settle(tester);
        final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
        addTearDown(mouse.removePointer);
        await mouse.addPointer(location: Offset.zero);
        await mouse.moveTo(tester.getCenter(find.text('Send with')));
        await tester.pump(const Duration(milliseconds: 150));
        expect(find.text('Yalidine'), findsNothing);
        // Still moving over the row: it waits for the pointer to rest.
        await mouse.moveBy(const Offset(12, 0));
        await tester.pump(const Duration(milliseconds: 150));
        expect(find.text('Yalidine'), findsNothing);
        await tester.pump(const Duration(milliseconds: 120));
        await tester.pump();
        expect(find.text('Yalidine'), findsOneWidget);

        // Clicking the hovered row keeps it open, like macOS.
        await mouse.down(tester.getCenter(find.text('Send with')));
        await mouse.up();
        await tester.pump(const Duration(milliseconds: 16));
        expect(find.text('Yalidine'), findsOneWidget);

        // Crossing another row on the way into the submenu keeps it.
        await mouse.moveTo(tester.getCenter(find.text('Cancel order')));
        await tester.pump(const Duration(milliseconds: 100));
        await mouse.moveTo(tester.getCenter(find.text('ZR Express')));
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.text('Yalidine'), findsOneWidget);

        // Leaving both the row and the submenu closes it after a moment.
        await mouse.moveTo(const Offset(4, 4));
        await tester.pump(const Duration(milliseconds: 100));
        expect(find.text('Yalidine'), findsOneWidget);
        await tester.pump(const Duration(milliseconds: 400));
        await tester.pump(const Duration(milliseconds: 16));
        expect(find.text('Yalidine'), findsNothing);
      },
    );
  });
}

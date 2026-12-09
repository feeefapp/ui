import 'dart:convert';
import 'dart:math' as math;
import 'dart:io';
import 'dart:ui' show PointerDeviceKind;

import 'package:feeef_ui/feeef_ui.dart';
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
  Rect box(Object? v) {
    final m = v! as Map<String, dynamic>;
    return Rect.fromLTWH(n(m['x']), n(m['y']), n(m['width']), n(m['height']));
  }

  void expectFrame(MenuMorphFrame a, Object? expected, String at) {
    final e = expected! as Map<String, dynamic>;
    final platter = e['platter'] as Map<String, dynamic>?;
    if (platter == null) {
      expect(a.platter, isNull, reason: at);
    } else {
      final p = a.platter!;
      expect(p.rect.left, closeTo(n(platter['x']), 1e-9), reason: at);
      expect(p.rect.top, closeTo(n(platter['y']), 1e-9), reason: at);
      expect(p.rect.width, closeTo(n(platter['width']), 1e-9), reason: at);
      expect(p.rect.height, closeTo(n(platter['height']), 1e-9), reason: at);
      expect(p.radius, closeTo(n(platter['radius']), 1e-9), reason: at);
    }
    expect(a.contentScale, closeTo(n(e['contentScale']), 1e-9), reason: at);
    expect(a.contentOpacity, closeTo(n(e['contentOpacity']), 1e-9), reason: at);
    expect(a.contentBlur, closeTo(n(e['contentBlur']), 1e-9), reason: at);
    final t = e['trigger'] as Map<String, dynamic>;
    expect(a.trigger.opacity, closeTo(n(t['opacity']), 1e-9), reason: at);
    expect(a.trigger.offset.dx, closeTo(n(t['x']), 1e-9), reason: at);
    expect(a.trigger.offset.dy, closeTo(n(t['y']), 1e-9), reason: at);
    expect(a.trigger.scaleX, closeTo(n(t['scaleX']), 1e-9), reason: at);
    expect(a.trigger.scaleY, closeTo(n(t['scaleY']), 1e-9), reason: at);
    expect(a.value, closeTo(n(e['value']), 1e-9), reason: at);
    expect(a.settled, e['settled'], reason: at);
  }

  MorphCarry? carryOf(Object? v) {
    if (v == null) return null;
    final m = v as Map<String, dynamic>;
    return MorphCarry(
      dx: n(m['dx']),
      dy: n(m['dy']),
      dw: n(m['dw']),
      dh: n(m['dh']),
      dr: n(m['dr']),
      opacity: n(m['opacity']),
      blur: n(m['blur']),
    );
  }

  group('menu morph matches the web kit', () {
    test('spring step responses', () {
      for (final s in fixture['step'] as List) {
        for (final sample in s['samples'] as List) {
          expect(
            stepResponse(n(sample[0]), n(s['omega']), n(s['zeta'])),
            closeTo(n(sample[1]), 1e-9),
          );
        }
      }
    });

    test('opening, closing and turning around, frame by frame', () {
      for (final c in fixture['frames'] as List) {
        final name = c['name'] as String;
        final s = c['setup'] as Map<String, dynamic>;
        final setup = MenuMorphSetup(
          trigger: box(s['trigger']),
          resting: box(s['resting']),
          radius: n(s['radius']),
        );
        final glassTrigger = c['glassTrigger'] as bool;
        final origin = menuMorphOrigin(setup);
        expect(origin.dx, n(c['origin']['x']));
        expect(origin.dy, n(c['origin']['y']));
        for (final f in c['open'] as List) {
          expectFrame(
            menuOpenFrame(setup, n(f['t']), glassTrigger: glassTrigger),
            f['frame'],
            '$name open ${f['t']}',
          );
        }
        for (final f in c['close'] as List) {
          expectFrame(
            menuCloseFrame(setup, n(f['t'])),
            f['frame'],
            '$name close ${f['t']}',
          );
        }
        final r = c['reversed'] as Map<String, dynamic>;
        final shown = menuOpenFrame(setup, 0.1, glassTrigger: glassTrigger);
        expect(shown.value, closeTo(n(r['closeStart']), 1e-12));
        expect(
          triggerWidthOf(shown, setup.trigger),
          closeTo(n(r['widthFrom']), 1e-12),
        );
        final closeCarry = carryOf(r['carry']);
        for (final f in r['frames'] as List) {
          expectFrame(
            menuCloseFrame(
              setup,
              n(f['t']),
              closeStart: n(r['closeStart']),
              triggerWidthFrom: n(r['widthFrom']),
              carry: closeCarry,
            ),
            f['frame'],
            '$name reversed ${f['t']}',
          );
        }
        final o = c['reopened'] as Map<String, dynamic>;
        final openCarry = carryOf(o['carry']);
        final computed = morphCarry(
          menuCloseFrame(setup, 0.12),
          menuOpenFrame(
            setup,
            0,
            openStart: n(o['openStart']),
            glassTrigger: glassTrigger,
            triggerWidthFrom: n(o['widthFrom']),
          ),
        );
        expect(computed?.dw, closeTo(openCarry!.dw, 1e-9));
        for (final f in o['frames'] as List) {
          expectFrame(
            menuOpenFrame(
              setup,
              n(f['t']),
              openStart: n(o['openStart']),
              glassTrigger: glassTrigger,
              triggerWidthFrom: n(o['widthFrom']),
              carry: openCarry,
            ),
            f['frame'],
            '$name reopened ${f['t']}',
          );
        }
      }
    });

    test('reduced motion crossfades the rows, in every motion setting', () {
      for (final c in fixture['fade'] as List) {
        final motion = Motion.values.byName(c['motion'] as String);
        for (final f in c['in'] as List) {
          final a = menuFadeIn(n(f['t']), motion);
          expect(a.opacity, closeTo(n(f['opacity']), 1e-9));
          expect(a.settled, f['settled']);
        }
        for (final f in c['out'] as List) {
          final a = menuFadeOut(n(f['t']), 0.8, motion);
          expect(a.opacity, closeTo(n(f['opacity']), 1e-9));
          expect(a.settled, f['settled']);
        }
      }
      expect(menuCloseDuration(Motion.none), 0);
      expect(
        menuCloseDuration(Motion.reduced),
        closeTo(MenuMorph.fadeOut, 1e-9),
      );
      expect(menuCloseDuration(), MenuMorph.closeEnd);
    });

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
    double triggerOpacity(WidgetTester tester, Finder trigger) => tester
        .widget<Opacity>(
          find.ancestor(of: trigger, matching: find.byType(Opacity)).first,
        )
        .opacity;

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

    testWidgets(
      'grows out of the trigger as a droplet and collapses back into it',
      (tester) async {
        await tester.pumpWidget(toolbarMenu());
        await _settle(tester);
        final button = tester.getRect(find.byType(IconButton));
        await tester.tap(find.bySemanticsLabel('Order actions'));
        await tester.pump();
        // The first frame after the menu is measured: the platter is the trigger's core.
        await tester.pump(Duration.zero);
        final born = glassRect(tester);
        final side = math.min(button.width, button.height);
        expect(
          (born.center - button.center).distance,
          lessThan(1),
          reason: 'born $born, button $button',
        );
        expect(born.width, closeTo(side, 1));
        expect(born.height, closeTo(side, 1));
        // A glass trigger gives way at once: the platter replaces its glass.
        expect(triggerOpacity(tester, find.byType(IconButton)), 0);
        await _settle(tester);
        final menu = tester.getRect(find.byType(MenuSurface));
        final open = glassRect(tester);
        expect(
          open.left,
          closeTo(menu.left, 0.5),
          reason: 'open $open menu $menu',
        );
        expect(open.width, closeTo(menu.width, 0.5));
        expect(open.height, closeTo(menu.height, 0.5));
        expect(find.text('Action number 0'), findsOneWidget);
        // Closing: the platter shrinks toward the button and the button comes back.
        await tester.tapAt(_bounds(tester).bottomLeft + const Offset(4, -4));
        await tester.pump();
        for (var i = 0; i < 10; i++) {
          await tester.pump(const Duration(milliseconds: 16));
        }
        final back = glassRect(tester);
        expect(back.width, lessThan(open.width * 0.6));
        expect(back.height, lessThan(open.height * 0.6));
        await _settle(tester);
        expect(menuGlass(), findsNothing);
        expect(triggerOpacity(tester, find.byType(IconButton)), 1);
        expect(tester.getRect(find.byType(IconButton)), button);
      },
    );

    testWidgets(
      'a plain trigger fades out as the droplet leaves it and recoils as it lands',
      (tester) async {
        await tester.pumpWidget(
          _frame(
            _at(
              Alignment.topCenter,
              ActionsMenuAnchor(
                label: 'Sort',
                actions: _actions(3),
                builder: (open) => Button(
                  variant: ButtonVariant.tonal,
                  onClick: open ?? () {},
                  children: const [Text('Sort')],
                ),
              ),
            ),
          ),
        );
        final button = tester.getRect(find.byType(Button));
        await tester.tap(find.byType(Button));
        await tester.pump();
        await tester.pump(Duration.zero);
        final born = glassRect(tester);
        expect((born.center - button.center).distance, lessThan(1));
        expect(born.width, closeTo(button.height, 1));
        expect(triggerOpacity(tester, find.byType(Button)), 1);
        await tester.pump(const Duration(milliseconds: 60));
        expect(triggerOpacity(tester, find.byType(Button)), 0);
        await _settle(tester);
        await tester.tapAt(_bounds(tester).bottomLeft + const Offset(4, -4));
        await tester.pump();
        // ~183 ms in: the button is pushed away from the menu (it grew downward) at its peak.
        for (var i = 0; i < 11; i++) {
          await tester.pump(const Duration(milliseconds: 16));
        }
        final recoil = tester.getRect(find.byType(Button));
        expect(recoil.center.dy - button.center.dy, lessThan(-8));
        expect(recoil.center.dx, closeTo(button.center.dx, 0.5));
        await _settle(tester);
        expect(tester.getRect(find.byType(Button)), button);
        expect(triggerOpacity(tester, find.byType(Button)), 1);
      },
    );

    testWidgets('reduced motion shows the glass in place', (tester) async {
      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(disableAnimations: true),
          child: toolbarMenu(),
        ),
      );
      await tester.tap(find.bySemanticsLabel('Order actions'));
      await tester.pump();
      // The first frame after the menu is measured: no spring time has passed yet.
      await tester.pump(Duration.zero);
      final menu = tester.getRect(find.byType(MenuSurface));
      expect(glassRect(tester).width, closeTo(menu.width, 0.5));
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

    test('a covering panel lines up with the trigger edge it grows from', () {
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
      expect(up.side, PanelSide.top);
      expect(up.rect.bottom, 234);
    });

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
        248 - 70,
      );
      final huge = placeAnchoredPanel(
        bounds: bounds,
        anchor: const Rect.fromLTWH(20, 30, 40, 40),
        size: const Size(400, 400),
      );
      expect(huge.rect.topLeft, const Offset(12, 12));
    });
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

  testWidgets('the menu covers its trigger, hides it, and flies back into it', (
    tester,
  ) async {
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
    double triggerOpacity() => tester
        .widget<Opacity>(
          find
              .ancestor(
                of: find.byType(IconButton),
                matching: find.byType(Opacity),
              )
              .first,
        )
        .opacity;

    await tester.tap(find.byType(IconButton));
    await _settle(tester);
    final menu = tester.getRect(find.byType(MenuSurface));
    // Covers the trigger, top-aligned, centred (an in-content trigger), at least 250 wide.
    expect(menu.top, closeTo(trigger.top, 0.5));
    expect(menu.center.dx, closeTo(trigger.center.dx, 0.5));
    expect(menu.width, greaterThanOrEqualTo(250));
    expect(triggerOpacity(), 0);

    await tester.tap(find.text('Action number 1'));
    await tester.pump(const Duration(milliseconds: 100));
    // Mid-flight: still mounted while it flies back.
    expect(find.byType(MenuSurface), findsOneWidget);
    await _settle(tester);
    expect(find.byType(MenuSurface), findsNothing);
    expect(triggerOpacity(), 1);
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

  testWidgets('reduced motion: the menu crossfades in place', (tester) async {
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
        // Lined up with the item's top; the item stays visible.
        expect(menu.top, closeTo(trigger.top, 0.5));
        expect(
          tester
              .widget<Opacity>(
                find
                    .ancestor(
                      of: find.byKey(const Key('trigger')),
                      matching: find.byType(Opacity),
                    )
                    .first,
              )
              .opacity,
          1,
        );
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
      expect(tester.widget<MenuSurface>(sub).instant, isTrue);
      expect(
        find.descendant(of: sub, matching: find.byType(GlassInstant)),
        findsOneWidget,
      );
      // Its rows are sharp and opaque from the first frame: no fade, no blur.
      expect(
        find.descendant(of: sub, matching: find.byType(ImageFiltered)),
        findsNothing,
      );
      final rows = tester.widget<Opacity>(
        find.descendant(of: sub, matching: find.byType(Opacity)).first,
      );
      expect(rows.opacity, 1);
      expect(find.byType(MenuSearch), findsOneWidget);

      // Closing the submenu removes it on the next frame.
      await tester.tap(find.text('Send with'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 16));
      expect(find.byType(MenuSurface), findsOneWidget);
    });

    testWidgets('a mouse opens a submenu on hover and keeps it on the way in', (
      tester,
    ) async {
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
      await tester.pump(const Duration(milliseconds: 120));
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
    });
  });
}

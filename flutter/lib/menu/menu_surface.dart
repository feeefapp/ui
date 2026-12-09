import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../glass/container.dart';
import '../glass/material.dart';
import '../glass/member.dart';
import '../glass/transitions.dart';
import '../performance.dart';
import '../theme.dart';
import '../theme/css_text.dart';
import 'anchored_panel.dart';
import 'morph_model.dart';

/// The menu metrics (`--lab-menu-*` in `menu/menu.css`): iOS 26 menus at comfortable density, one
/// step down for compact and thin. With a mouse on a wide screen menus are dense ([pointer]).
/// Override them for a subtree with [MenuTokensScope].
class MenuTokens {
  const MenuTokens({
    required this.minWidth,
    required this.maxWidth,
    required this.row,
    required this.separator,
    required this.inset,
    required this.rowInline,
    this.radius,
    this.fontSize = 14,
    this.lineHeight = 20,
  });

  /// The density's defaults; [pointer] with a mouse on a screen at least 768 wide (`(hover:
  /// hover) and (pointer: fine) and (min-width: 768px)`), rows as tall as a button there.
  factory MenuTokens.of(BuildContext context) {
    final scoped = context
        .dependOnInheritedWidgetOfExactType<MenuTokensScope>()
        ?.tokens;
    if (scoped != null) return scoped;
    final theme = ThemeProvider.of(context);
    final dense =
        !theme.coarsePointer(context) &&
        (MediaQuery.maybeSizeOf(context)?.width ?? 0) >= 768;
    return switch (theme.sizes.density) {
      Density.thin when dense => thinPointer._rows(theme.sizes.controlHeight),
      _ when dense => pointer._rows(theme.sizes.controlHeight),
      Density.comfortable => comfortable,
      Density.compact => compact,
      Density.thin => thin,
    };
  }

  static const comfortable = MenuTokens(
    minWidth: 250,
    maxWidth: 360,
    row: 42,
    separator: 21,
    inset: 10,
    rowInline: 14,
  );
  static const compact = MenuTokens(
    minWidth: 220,
    maxWidth: 360,
    row: 34,
    separator: 15,
    inset: 6,
    rowInline: 10,
  );
  static const thin = MenuTokens(
    minWidth: 200,
    maxWidth: 360,
    row: 28,
    separator: 11,
    inset: 4,
    rowInline: 8,
  );

  /// A mouse on a wide screen: rows as tall as a button (`--lab-control-height`, 36 here), 18
  /// corners.
  static const pointer = MenuTokens(
    minWidth: 220,
    maxWidth: 360,
    row: 36,
    separator: 13,
    inset: 6,
    rowInline: 12,
    radius: 18,
  );

  /// [thin] with a mouse on a wide screen: its insets, button-high rows (26), [pointer]'s corners.
  static const thinPointer = MenuTokens(
    minWidth: 200,
    maxWidth: 360,
    row: 26,
    separator: 11,
    inset: 4,
    rowInline: 8,
    radius: 18,
  );

  /// These tokens with rows [row] high (the theme's button height).
  MenuTokens _rows(double row) => MenuTokens(
    minWidth: minWidth,
    maxWidth: maxWidth,
    row: row,
    separator: separator,
    inset: inset,
    rowInline: rowInline,
    radius: radius,
    fontSize: fontSize,
    lineHeight: lineHeight,
  );

  /// Width bounds, before the room the menu has.
  final double minWidth, maxWidth;

  /// Row height and the height of the band between groups.
  final double row, separator;

  /// Space between the glass edge and the rows, and inside a row.
  final double inset, rowInline;

  /// Corner radius; null is the theme's glass radius (`--lab-radius-glass`).
  final double? radius;

  /// Row text size and line height.
  final double fontSize, lineHeight;

  /// The corner radius in [context]'s theme.
  double radiusIn(BuildContext context) =>
      radius ?? ThemeProvider.of(context).sizes.radiusGlass;
}

/// Replaces the [MenuTokens] for menus below it.
class MenuTokensScope extends InheritedWidget {
  const MenuTokensScope({
    super.key,
    required this.tokens,
    required super.child,
  });
  final MenuTokens tokens;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DoubleProperty('minWidth', tokens.minWidth))
      ..add(DoubleProperty('maxWidth', tokens.maxWidth))
      ..add(DoubleProperty('row', tokens.row))
      ..add(DoubleProperty('separator', tokens.separator))
      ..add(DoubleProperty('inset', tokens.inset))
      ..add(DoubleProperty('rowInline', tokens.rowInline))
      ..add(DoubleProperty('radius', tokens.radius, defaultValue: null))
      ..add(DoubleProperty('fontSize', tokens.fontSize, defaultValue: 14))
      ..add(DoubleProperty('lineHeight', tokens.lineHeight, defaultValue: 20));
  }

  @override
  bool updateShouldNotify(MenuTokensScope old) => old.tokens != tokens;
}

/// The thick glass menus are made of, for surfaces that paint it themselves (alerts): the
/// container's [GlassKind.menu] material ([glassMenuMaterial]: the full large material at least
/// [glassMenuVeil] veiled and [glassMenuBlur] blurred). `GlassStyle.solid` and more contrast make it
/// opaque. Menus get it from their [GlassContainer].
class MenuMaterial {
  const MenuMaterial._({
    required this.fill,
    required this.filter,
    required this.solid,
    required this.contrast,
  });

  /// The material in [context]'s theme.
  factory MenuMaterial.of(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final solid = glassStyleOf(context) == GlassStyle.solid;
    final material = glassMenuMaterial(
      dark: theme.brightness == Brightness.dark,
    );
    return MenuMaterial._(
      fill: solid ? c.surface : c.surface.withValues(alpha: material.veil),
      filter: ui.ImageFilter.compose(
        outer: ColorFilter.matrix(glassBackdropMatrix(material)),
        inner: ui.ImageFilter.blur(
          sigmaX: glassMenuBlur,
          sigmaY: glassMenuBlur,
        ),
      ),
      solid: solid,
      contrast: glassHighContrastOf(context),
    );
  }

  /// The veil over the blurred backdrop (the surface colour when [solid]).
  final Color fill;

  /// The backdrop filter: blur, then saturation and lift.
  final ui.ImageFilter filter;

  /// Paint [fill] alone, without a backdrop filter.
  final bool solid;

  /// More contrast: an ink outline and no shadow.
  final bool contrast;
}

/// The menu glass's shadow colour ([glassMenuShadow], `--lab-menu-shadow`).
final menuShadowColor = Color.from(
  alpha: glassMenuShadow.alpha,
  red: 0,
  green: 0,
  blue: 0,
);

/// The kit's menu: one glass platter, painted by a [GlassContainer] in the thick menu material (the
/// container's hairline, pointer-following rim light and lens included), that grows out of the
/// button that opened it as a droplet and collapses back into it as a teardrop, the rows ghosting
/// in sharp and blurring away inside it, the button giving way and recoiling as it catches the
/// glass ([menuOpenFrame], [menuCloseFrame]: a port of liquid_glass_widgets' menu morph). The twin
/// of `MenuSurface` in `@feeef.dev/ui/menu`. Put it in an [AnchoredPanel] (`cover: true`) as the
/// panel; outside one it shows at rest. [child] is the rows ([MenuRow], [MenuSeparator],
/// [MenuLabel] or your own); it scrolls when the menu has less room than it needs. Reduced motion
/// and the light effects tier show the glass in place and crossfade the rows; `GlassStyle.solid`
/// and more contrast paint it opaque.
class MenuSurface extends StatefulWidget {
  const MenuSurface({
    super.key,
    required this.child,
    this.label,
    this.minWidth = 0,
    this.top,
    this.instant = false,
  });

  final Widget child;

  /// Stays above the rows while they scroll: a [MenuSearch].
  final Widget? top;

  /// No morph: the menu appears in place and goes at once (a submenu, like macOS ones).
  final bool instant;

  /// Accessible name of the menu.
  final String? label;

  /// A wider minimum than the menu's own, such as the width of the field a select menu covers
  /// (the web kit sets it on the content's class, `.lab-select-menu`). Capped by the room.
  final double minWidth;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label, defaultValue: null))
      ..add(DoubleProperty('minWidth', minWidth, defaultValue: 0.0))
      ..add(FlagProperty('instant', value: instant, ifTrue: 'instant'));
  }

  @override
  State<MenuSurface> createState() => _MenuSurfaceState();
}

enum _Phase { pending, opening, open, closing, closed }

/// What the menu paints in one frame: its platter (in its own pixels; null at rest, filling it),
/// whether the glass is gone, and its rows.
class _MenuPaint {
  const _MenuPaint({
    this.platter,
    this.gone = false,
    this.opacity = 1,
    this.blur = 0,
    this.scale = 1,
  });

  static const rest = _MenuPaint();

  final MorphPlatter? platter;
  final bool gone;
  final double opacity, blur, scale;
}

class _MenuSurfaceState extends State<MenuSurface>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_tick);
  final _paint = ValueNotifier(_MenuPaint.rest);
  final _box = GlobalKey(debugLabel: 'MenuSurface');
  GlassMemberRegistry? _glass;
  AnchoredPanelScope? _scope;
  _Phase _phase = _Phase.open;
  Motion _motion = Motion.full;
  Duration _now = Duration.zero;
  Duration _started = Duration.zero;
  MenuMorphSetup? _setup;
  MenuMorphFrame? _shown;
  Offset _origin = Offset.zero;
  bool _glassTrigger = false;
  double _openStart = 0;
  double _closeStart = 1;
  double _widthFrom = 1;
  MorphCarry? _carry;
  double _fadeFrom = 0;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(EnumProperty<_Phase>('phase', _phase))
      ..add(EnumProperty<Motion>('motion', _motion, defaultValue: Motion.full))
      ..add(FlagProperty('anchored', value: _scope != null, ifFalse: 'at rest'))
      ..add(DoubleProperty('contentOpacity', _paint.value.opacity))
      ..add(DoubleProperty('contentBlur', _paint.value.blur))
      ..add(DoubleProperty('contentScale', _paint.value.scale));
  }

  /// No morph: reduced motion, or the light effects tier, where the glass takes every change at
  /// once ([PerformanceTier.glassMotion]): the rows crossfade.
  bool get _reduced =>
      _motion != Motion.full || !performanceOf(context).glassMotion;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _motion = widget.instant ? Motion.none : motionOf(context);
    final scope = AnchoredPanelScope.maybeOf(context);
    if (scope == _scope) return;
    _scope?.open.removeListener(_openChanged);
    _scope?.releaseExit();
    _scope = scope;
    if (scope == null) {
      _phase = _Phase.open;
      _paint.value = _MenuPaint.rest;
      return;
    }
    scope.holdExit();
    scope.open.addListener(_openChanged);
    if (scope.open.value) {
      _pend();
    } else {
      _phase = _Phase.closed;
      _paint.value = const _MenuPaint(gone: true, opacity: 0);
    }
  }

  @override
  void dispose() {
    _scope?.open.removeListener(_openChanged);
    _scope?.releaseExit();
    _ticker.dispose();
    _paint.dispose();
    super.dispose();
  }

  /// Invisible (but focusable) until the panel has been laid out and the morph can be measured.
  void _pend() {
    _phase = _Phase.pending;
    _paint.value = const _MenuPaint(gone: true, opacity: 0);
    _startLoop();
  }

  void _startLoop() {
    if (!_ticker.isActive) {
      _now = Duration.zero;
      _ticker.start();
    }
  }

  void _stopLoop() {
    if (_ticker.isActive) _ticker.stop();
  }

  void _openChanged() {
    if (_scope?.open.value ?? false) {
      _beginOpen();
    } else {
      _beginClose();
    }
  }

  double get _elapsed => (_now - _started).inMicroseconds / 1e6;

  /// The trigger's box and the menu's resting box, in the menu's pixels.
  MenuMorphSetup? _measure() {
    final menu = _box.currentContext?.findRenderObject();
    final trigger = _scope?.trigger;
    if (menu is! RenderBox || !menu.hasSize || menu.size.isEmpty) return null;
    if (trigger == null || !trigger.attached || !trigger.hasSize) return null;
    final rect = MatrixUtils.transformRect(
      trigger.getTransformTo(menu),
      Offset.zero & trigger.size,
    );
    return MenuMorphSetup(
      trigger: rect,
      resting: Offset.zero & menu.size,
      radius: MenuTokens.of(context).radiusIn(context),
      fieldRadius: _scope?.fieldRadius,
    );
  }

  void _paintTrigger(MenuTriggerFrame frame) {
    final scope = _scope;
    if (scope != null && scope.cover) scope.paintTrigger(frame);
  }

  void _show(MenuMorphFrame frame) {
    _shown = frame;
    _paint.value = _MenuPaint(
      platter: frame.platter,
      gone: frame.platter == null,
      opacity: frame.contentOpacity,
      blur: frame.contentBlur,
      scale: frame.contentScale,
    );
    _paintTrigger(frame.trigger);
    // The platter moved: the glass follows it on this frame.
    _glass?.requestMeasure();
  }

  void _tick(Duration elapsed) {
    _now = elapsed;
    switch (_phase) {
      case _Phase.pending:
        final placed = _scope?.geometry.placed ?? true;
        if (!placed && elapsed < const Duration(milliseconds: 500)) return;
        _setup = _reduced ? null : _measure();
        _glassTrigger = _scope?.glassTrigger ?? false;
        final setup = _setup;
        _origin = setup == null ? Offset.zero : menuMorphOrigin(setup);
        _openStart = 0;
        _widthFrom = 1;
        _carry = null;
        _fadeFrom = 0;
        _phase = _Phase.opening;
        _started = elapsed;
        _tick(elapsed);
      case _Phase.opening:
        // The menu may still move or resize (rows arriving late, a search filtering them): the
        // glass heads for where it is now.
        final was = _setup;
        final fresh = was == null ? null : _measure();
        if (was != null &&
            fresh != null &&
            (!sameRect(fresh.resting, was.resting) ||
                !sameRect(fresh.trigger, was.trigger))) {
          _setup = fresh;
          _origin = menuMorphOrigin(fresh);
        }
        final setup = _setup;
        if (setup == null) {
          final fade = menuFadeIn(_elapsed, _motion);
          _paint.value = _MenuPaint(
            opacity: _fadeFrom + (1 - _fadeFrom) * fade.opacity,
          );
          _paintTrigger(MenuTriggerFrame.hidden);
          if (fade.settled) _settleOpen();
          return;
        }
        final frame = menuOpenFrame(
          setup,
          _elapsed,
          openStart: _openStart,
          glassTrigger: _glassTrigger,
          triggerWidthFrom: _widthFrom,
          carry: _carry,
        );
        _show(frame);
        if (frame.settled) _settleOpen();
      case _Phase.closing:
        final setup = _setup;
        if (setup == null) {
          final fade = menuFadeOut(_elapsed, _fadeFrom, _motion);
          _paint.value = _MenuPaint(opacity: fade.opacity);
          if (fade.settled) {
            _paint.value = const _MenuPaint(gone: true, opacity: 0);
            _finishClose();
          }
          return;
        }
        final frame = menuCloseFrame(
          setup,
          _elapsed,
          closeStart: _closeStart,
          triggerWidthFrom: _widthFrom,
          carry: _carry,
        );
        _show(frame);
        if (frame.settled) _finishClose();
      case _Phase.open:
      case _Phase.closed:
        _stopLoop();
    }
  }

  void _settleOpen() {
    _phase = _Phase.open;
    _paint.value = _MenuPaint.rest;
    _glass?.requestMeasure();
    _stopLoop();
  }

  void _finishClose() {
    _phase = _Phase.closed;
    _paintTrigger(MenuTriggerFrame.rest);
    _stopLoop();
    _scope?.exited();
  }

  void _beginClose() {
    if (_phase == _Phase.closing || _phase == _Phase.closed) return;
    if (_phase == _Phase.pending) {
      _paint.value = const _MenuPaint(gone: true, opacity: 0);
      _finishClose();
      return;
    }
    final shown = _shown;
    final opening = _phase == _Phase.opening;
    final setup = _setup == null ? null : (_measure() ?? _setup);
    _setup = setup;
    if (setup != null) {
      // The menu may have changed size while open (a search filtering its rows).
      _closeStart = opening && shown != null ? shown.value.clamp(0.0, 1.0) : 1;
      _widthFrom = opening && shown != null
          ? triggerWidthOf(shown, setup.trigger)
          : 0;
      final first = menuCloseFrame(
        setup,
        0,
        closeStart: _closeStart,
        triggerWidthFrom: _widthFrom,
      );
      _carry = opening && shown != null ? morphCarry(shown, first) : null;
    } else {
      _fadeFrom = _paint.value.opacity;
    }
    _phase = _Phase.closing;
    _startLoop();
    _started = _now;
  }

  /// Reopened while it was closing: it turns around from the frame on screen.
  void _beginOpen() {
    if (_phase == _Phase.opening ||
        _phase == _Phase.open ||
        _phase == _Phase.pending) {
      return;
    }
    final setup = _setup;
    final shown = _shown;
    if (_phase == _Phase.closed && (setup == null || shown?.platter == null)) {
      _pend();
      return;
    }
    if (setup != null && shown != null) {
      _openStart = shown.value.clamp(0.0, 1.0);
      _widthFrom = triggerWidthOf(shown, setup.trigger);
      final first = menuOpenFrame(
        setup,
        0,
        openStart: _openStart,
        glassTrigger: _glassTrigger,
        triggerWidthFrom: _widthFrom,
      );
      _carry = morphCarry(shown, first);
      if (shown.platter == null) _openStart = 0;
    } else {
      _fadeFrom = _paint.value.opacity;
      _paint.value = _MenuPaint(opacity: _fadeFrom);
    }
    _phase = _Phase.opening;
    _startLoop();
    _started = _now;
  }

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final tokens = MenuTokens.of(context);
    final radius = tokens.radiusIn(context);

    final inset = tokens.inset;
    Widget rows(EdgeInsets padding) =>
        SingleChildScrollView(padding: padding, child: widget.child);
    final top = widget.top;
    final content = LayoutBuilder(
      builder: (context, constraints) {
        final maxWidth = math.min(tokens.maxWidth, constraints.maxWidth);
        return ConstrainedBox(
          constraints: BoxConstraints(
            minWidth: math.min(
              math.max(tokens.minWidth, widget.minWidth),
              maxWidth,
            ),
            maxWidth: maxWidth,
            maxHeight: constraints.maxHeight,
          ),
          child: IntrinsicWidth(
            child: DefaultTextStyle.merge(
              style: TextStyle(
                fontSize: tokens.fontSize,
                height: tokens.lineHeight / tokens.fontSize,
                leadingDistribution: TextLeadingDistribution.even,
                color: c.ink,
              ),
              child: IconTheme.merge(
                data: IconThemeData(color: c.ink, size: 18),
                child: top == null
                    ? rows(EdgeInsets.all(inset))
                    : Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Padding(
                            padding: EdgeInsets.fromLTRB(
                              inset,
                              inset,
                              inset,
                              0,
                            ),
                            child: top,
                          ),
                          Flexible(
                            child: rows(
                              EdgeInsets.fromLTRB(
                                inset,
                                inset / 2,
                                inset,
                                inset,
                              ),
                            ),
                          ),
                        ],
                      ),
              ),
            ),
          ),
        );
      },
    );

    // The rows: laid out at rest, scaled about the trigger's side of the menu, faded and blurred,
    // and clipped to the platter.
    final sheet = ValueListenableBuilder<_MenuPaint>(
      valueListenable: _paint,
      builder: (context, paint, child) {
        final opacity = paint.opacity.clamp(0.0, 1.0);
        Widget rows;
        // The light effects tier only fades the rows ([PerformanceTier.motionBlur]).
        if (paint.blur <= 0.05 ||
            opacity <= 0.001 ||
            !performanceOf(context).motionBlur) {
          rows = Opacity(opacity: opacity, child: child);
        } else {
          // Blur and fade in one offscreen pass: the opacity rides on the blur's filter as an
          // alpha scale (the matrix works on straight alpha), rather than a second layer over it.
          final blur = ui.ImageFilter.blur(
            sigmaX: paint.blur,
            sigmaY: paint.blur,
          );
          rows = ImageFiltered(
            imageFilter: opacity >= 0.999
                ? blur
                : ui.ImageFilter.compose(
                    outer: ColorFilter.matrix([
                      1, 0, 0, 0, 0, //
                      0, 1, 0, 0, 0, //
                      0, 0, 1, 0, 0, //
                      0, 0, 0, opacity, 0, //
                    ]),
                    inner: blur,
                  ),
            child: child!,
          );
        }
        rows = Transform.scale(
          scale: paint.scale,
          alignment: Alignment(_origin.dx * 2 - 1, _origin.dy * 2 - 1),
          child: rows,
        );
        final platter = paint.platter;
        return ClipRSuperellipse(
          clipper: platter == null && !paint.gone
              ? null
              : _PlatterClip(platter),
          borderRadius: BorderRadius.circular(radius),
          child: rows,
        );
      },
      child: content,
    );

    // The glass: one platter the container follows exactly, on the rows' box at rest.
    final glass = ValueListenableBuilder<_MenuPaint>(
      valueListenable: _paint,
      builder: (context, paint, _) {
        _glass = GlassMember.of(context);
        final platter = paint.platter;
        final member = GlassMemberBox(
          radius: platter?.radius ?? radius,
          motion: GlassMotion.follow,
          hidden: paint.gone,
          // A menu always has its container.
          standalone: (child) => child,
          child: const SizedBox.expand(),
        );
        if (platter == null) return Positioned.fill(child: member);
        return Positioned.fromRect(rect: platter.rect, child: member);
      },
    );

    final menu = Semantics(
      container: true,
      explicitChildNodes: true,
      label: widget.label,
      child: GlassContainer(
        material: GlassKind.menu,
        interactive: false,
        adaptive: false,
        child: Stack(
          key: _box,
          clipBehavior: Clip.none,
          // The rows start their own glass layer: a glass row in them never joins the platter.
          children: [
            glass,
            GlassLayer(child: sheet),
          ],
        ),
      ),
    );
    // A submenu's glass takes every change at once.
    return widget.instant ? GlassInstant(instant: true, child: menu) : menu;
  }
}

/// Clips the rows to the platter (nothing once it has landed).
class _PlatterClip extends CustomClipper<RSuperellipse> {
  const _PlatterClip(this.platter);
  final MorphPlatter? platter;

  @override
  RSuperellipse getClip(Size size) {
    final p = platter;
    if (p == null) return RSuperellipse.zero;
    return RSuperellipse.fromRectAndRadius(p.rect, Radius.circular(p.radius));
  }

  @override
  bool shouldReclip(_PlatterClip old) => old.platter != platter;
}

/// One row of a [MenuSurface] (`.lab-menu__item`): the menu's row height (44 on touch), inline
/// padding, an 18px leading slot, the label, an optional trailing widget; highlighted rows get an
/// ink wash with corners inset from the menu's. Destructive rows are red.
class MenuRow extends StatelessWidget {
  const MenuRow({
    super.key,
    this.leading,
    required this.label,
    this.trailing,
    this.highlighted = false,
    this.fill,
    this.destructive = false,
    this.enabled = true,
    this.onTap,
    this.onHover,
  });

  /// 18px slot before the label (an icon, a check); omit to drop the slot.
  final Widget? leading;
  final Widget label;
  final Widget? trailing;

  /// Keyboard or pointer highlight.
  final bool highlighted;

  /// Overrides the resting/highlight fill (for selected options).
  final Color? fill;
  final bool destructive, enabled;
  final VoidCallback? onTap;
  final VoidCallback? onHover;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(
        FlagProperty(
          'highlighted',
          value: highlighted,
          ifTrue: 'highlighted',
          defaultValue: false,
        ),
      )
      ..add(ColorProperty('fill', fill, defaultValue: null))
      ..add(
        FlagProperty(
          'destructive',
          value: destructive,
          ifTrue: 'destructive',
          defaultValue: false,
        ),
      )
      ..add(
        FlagProperty(
          'enabled',
          value: enabled,
          ifFalse: 'disabled',
          defaultValue: true,
        ),
      )
      ..add(ObjectFlagProperty<VoidCallback?>.has('onTap', onTap))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onHover', onHover));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final tokens = MenuTokens.of(context);
    final ink = destructive ? c.danger : c.ink;
    final background =
        fill ??
        (highlighted ? c.ink.withValues(alpha: 0.08) : const Color(0x00000000));
    final height = theme.coarsePointer(context)
        ? math.max(tokens.row, 44.0)
        : tokens.row;
    Widget row = DecoratedBox(
      decoration: ShapeDecoration(
        color: background,
        shape: SuperellipseBorder(
          radius: math.max(0, tokens.radiusIn(context) - tokens.inset),
        ),
      ),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: height),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: tokens.rowInline),
          child: IconTheme.merge(
            data: IconThemeData(size: 18, color: ink),
            child: DefaultTextStyle.merge(
              style: TextStyle(
                color: ink,
                fontSize: tokens.fontSize,
                height: tokens.lineHeight / tokens.fontSize,
              ),
              child: Row(
                spacing: 12,
                children: [
                  if (leading != null)
                    SizedBox.square(
                      dimension: 18,
                      child: Center(child: leading),
                    ),
                  Expanded(
                    child: CssBaseline(
                      lineHeight: tokens.lineHeight,
                      child: label,
                    ),
                  ),
                  ?trailing,
                ],
              ),
            ),
          ),
        ),
      ),
    );
    if (!enabled) row = Opacity(opacity: 0.5, child: row);
    return MouseRegion(
      onEnter: enabled && onHover != null ? (_) => onHover!() : null,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: enabled ? onTap : null,
        child: row,
      ),
    );
  }
}

/// The band between groups of a [MenuSurface] (`.lab-menu__separator`): the separator token's
/// height with a hairline in its middle, inset 24px from the glass edge.
class MenuSeparator extends StatelessWidget {
  const MenuSeparator({super.key});

  @override
  Widget build(BuildContext context) {
    final tokens = MenuTokens.of(context);
    final c = ThemeProvider.of(context).colors;
    final inset = math.max(0.0, 24 - tokens.inset);
    return ExcludeSemantics(
      child: SizedBox(
        height: tokens.separator,
        child: Center(
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: inset),
            child: SizedBox(
              height: 1,
              width: double.infinity,
              child: ColoredBox(color: c.line),
            ),
          ),
        ),
      ),
    );
  }
}

/// A group heading in a [MenuSurface] (`.lab-menu__label`): 12/16, muted.
class MenuLabel extends StatelessWidget {
  const MenuLabel({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final tokens = MenuTokens.of(context);
    final c = ThemeProvider.of(context).colors;
    return Padding(
      padding: EdgeInsets.fromLTRB(tokens.rowInline, 6, tokens.rowInline, 2),
      child: DefaultTextStyle.merge(
        style: TextStyle(fontSize: 12, height: 16 / 12, color: c.muted),
        child: CssBaseline(lineHeight: 16, child: child),
      ),
    );
  }
}

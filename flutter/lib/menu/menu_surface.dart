import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../glass/container.dart';
import '../glass/material.dart';
import '../glass/surface_glass.dart';
import '../theme.dart';
import '../theme/css_text.dart';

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

/// The kit's menu: its rows on one sheet of thick glass ([SurfaceGlass]). The twin of `MenuSurface`
/// in `@feeef.dev/ui/menu`. Put it in an [AnchoredPanel] (`cover: true`) as the panel, which brings
/// it in and out; outside one it shows at rest. [child] is the rows ([MenuRow], [MenuSeparator],
/// [MenuLabel] or your own); it scrolls when the menu has less room than it needs.
/// `GlassStyle.solid` and more contrast paint it opaque.
class MenuSurface extends StatelessWidget {
  const MenuSurface({
    super.key,
    required this.child,
    this.label,
    this.minWidth = 0,
    this.top,
  });

  final Widget child;

  /// Stays above the rows while they scroll: a [MenuSearch].
  final Widget? top;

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
      ..add(DoubleProperty('minWidth', minWidth, defaultValue: 0.0));
  }

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final tokens = MenuTokens.of(context);
    final radius = tokens.radiusIn(context);

    final inset = tokens.inset;
    Widget rows(EdgeInsets padding) =>
        SingleChildScrollView(padding: padding, child: child);
    final top = this.top;
    final content = LayoutBuilder(
      builder: (context, constraints) {
        final maxWidth = math.min(tokens.maxWidth, constraints.maxWidth);
        return ConstrainedBox(
          constraints: BoxConstraints(
            minWidth: math.min(math.max(tokens.minWidth, minWidth), maxWidth),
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

    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: label,
      child: SurfaceGlass(
        radius: radius,
        child: ClipRSuperellipse(
          borderRadius: BorderRadius.circular(radius),
          child: content,
        ),
      ),
    );
  }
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

/// What every sidebar row is made of, and the context rows share (the web kit's
/// `navigation-row`, `navigation-context` and `reveal`). Internal: not exported.
library;

import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../primitives/button.dart';
import '../primitives/square_slot.dart';
import '../primitives/tooltip.dart';
import '../theme.dart';
import '../theme/tokens.dart';
import '../workspace/scaffold.dart';

/// Overrides for the rows below: a rail group's floating panel shows full rows.
class NavigationScope extends InheritedWidget {
  const NavigationScope({
    super.key,
    this.rail,
    this.nested = false,
    this.onNavigate,
    required super.child,
  });

  /// Overrides the scaffold's rail.
  final bool? rail;

  /// Inside a `NavigationGroup`: its rows are one size smaller.
  final bool nested;

  /// Runs after a destination is chosen, e.g. to close the floating panel.
  final VoidCallback? onNavigate;

  static NavigationScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<NavigationScope>();

  /// Whether rows here show icons only.
  static bool railOf(BuildContext context) =>
      maybeOf(context)?.rail ?? Scaffold.maybeOf(context)?.rail ?? false;

  /// A choice was made: closes whatever covers the page, the drawer or a floating panel.
  static void leave(BuildContext context) {
    context
        .getInheritedWidgetOfExactType<NavigationScope>()
        ?.onNavigate
        ?.call();
    Scaffold.maybeOf(context)?.setDrawerOpen(false);
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<bool>('rail', rail, defaultValue: null))
      ..add(FlagProperty('nested', value: nested, ifTrue: 'nested'))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onNavigate', onNavigate));
  }

  @override
  bool updateShouldNotify(NavigationScope old) =>
      old.rail != rail || old.nested != nested || old.onNavigate != onNavigate;
}

/// The scroll view of the enclosing `ScaffoldSide`, so the current page can scroll into view
/// there and never move the page.
class SidebarScroll extends InheritedWidget {
  const SidebarScroll({
    super.key,
    required this.controller,
    required super.child,
  });

  final ScrollController controller;

  static ScrollController? maybeOf(BuildContext context) =>
      context.getInheritedWidgetOfExactType<SidebarScroll>()?.controller;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(
      DiagnosticsProperty<ScrollController>('controller', controller),
    );
  }

  @override
  bool updateShouldNotify(SidebarScroll old) => old.controller != controller;
}

/// `--lab-navigation-row`: two pixels over a regular button.
double navigationRowHeight(SizeTokens sizes) => sizes.controlHeight + 2;

/// `⌘K` and `Ctrl K` in words a screen reader says.
String _spokenShortcut(String keys) => keys.replaceFirst('⌘', 'Command ');

/// A ghost toolbar [Button] in the look every Feeef sidebar shares: quiet text, a soft corner
/// instead of a capsule, and a marker at the start that grows from a dot to a bar on the current
/// page. It holds an icon square, the label and a trailing square. In the rail only the icon stays
/// (the label's first letter without one), and the label moves to a tooltip.
class NavigationRow extends StatelessWidget {
  const NavigationRow({
    super.key,
    required this.label,
    this.icon,
    this.trailing,
    this.shortcut,
    required this.rail,
    this.current = false,
    this.holdsCurrent = false,
    this.onClick,
  });

  final String label;
  final Widget? icon, trailing;

  /// Keys that run the row, at its end and in the rail's tooltip.
  final String? shortcut;
  final bool rail, current;

  /// An open group with the current page inside: it keeps its ink, the page's row has the fill.
  final bool holdsCurrent;
  final VoidCallback? onClick;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(FlagProperty('rail', value: rail, ifTrue: 'rail'))
      ..add(StringProperty('shortcut', shortcut, defaultValue: null))
      ..add(FlagProperty('current', value: current, ifTrue: 'current'))
      ..add(
        FlagProperty(
          'holdsCurrent',
          value: holdsCurrent,
          ifTrue: 'holds current',
        ),
      )
      ..add(ObjectFlagProperty<VoidCallback?>.has('onClick', onClick));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final colors = theme.colors, sizes = theme.sizes;
    final keys = theme.coarsePointer(context) ? null : shortcut;
    final nested = NavigationScope.maybeOf(context)?.nested ?? false;
    Widget? mark = icon ?? (rail ? Text(label.characters.first) : null);
    if (mark != null) mark = ExcludeSemantics(child: mark);
    // The rail has no room for the trailing slot: unpainted, it stays in the accessible name.
    if (rail && trailing != null) {
      mark = Stack(
        alignment: Alignment.center,
        children: [
          mark!,
          Positioned.fill(
            child: IgnorePointer(
              child: Opacity(
                opacity: 0,
                alwaysIncludeSemantics: true,
                child: FittedBox(child: trailing),
              ),
            ),
          ),
        ],
      );
    }
    final button = Button(
      variant: ButtonVariant.ghost,
      appearance: ButtonAppearance.toolbar,
      controlSize: nested ? ControlSize.small : ControlSize.regular,
      current: current,
      // The full row is named by its own label and trailing text.
      ariaLabel: rail ? label : null,
      onClick: onClick,
      alignment: rail ? null : AlignmentDirectional.centerStart,
      // Without an icon the label needs room for the marker.
      padding: nested
          ? EdgeInsetsDirectional.symmetric(
              horizontal: sizes.controlPadding + 2,
            )
          : null,
      children: [
        if (mark != null) SquareSlot(child: mark),
        if (!rail) ...[
          Expanded(
            child: Text(
              label,
              maxLines: 1,
              softWrap: false,
              overflow: TextOverflow.ellipsis,
              style: nested
                  ? TextStyle(fontSize: sizes.controlFontSmall - 2)
                  : null,
            ),
          ),
          if (keys != null) _Keys(keys),
          if (trailing != null)
            SquareSlot(
              child: DefaultTextStyle.merge(
                style: TextStyle(
                  fontSize: nested ? sizes.controlFontSmall - 2 : null,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
                child: trailing!,
              ),
            ),
        ],
      ],
    );
    // Fingers get full-height rows inside a group; the small size is for pointers.
    final height = navigationRowHeight(sizes);
    final row = ControlOverrides.merge(
      context,
      height: height,
      smallHeight: theme.coarsePointer(context)
          ? height
          : sizes.controlSmall + 4,
      radius: 15 * sizes.radiusScale,
      ink: holdsCurrent ? colors.ink : colors.muted,
      // In the rail the fill alone says which page this is.
      pressedFill: colors.ink.withValues(alpha: rail ? .10 : .06),
      pressedEdge: const Color(0x00000000),
      child: button,
    );
    if (!rail) {
      return Stack(
        alignment: AlignmentDirectional.centerStart,
        children: [
          row,
          Padding(
            // Denser rows have less room before the icon.
            padding: EdgeInsetsDirectional.only(start: height < 40 ? 1 : 3),
            child: _Marker(current: current, rowHeight: height),
          ),
        ],
      );
    }
    // The rail row is just its square, centred in the rail, with the label in a tooltip.
    return Center(
      child: Tooltip(label: keys == null ? label : '$label  $keys', child: row),
    );
  }
}

/// `.lab-navigation-marker`: a 4px dot, a 2 × 25 bar on the current page; smaller in denser rows.
class _Marker extends StatelessWidget {
  const _Marker({required this.current, required this.rowHeight});
  final bool current;
  final double rowHeight;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(FlagProperty('current', value: current, ifTrue: 'current'))
      ..add(DoubleProperty('rowHeight', rowHeight));
  }

  @override
  Widget build(BuildContext context) {
    final colors = ThemeProvider.of(context).colors;
    final dot = rowHeight < 40 ? 3.0 : 4.0;
    return IgnorePointer(
      child: AnimatedContainer(
        duration: reducedMotionOf(context)
            ? Duration.zero
            : MotionTokens.durationNormal,
        curve: MotionTokens.ease,
        width: current ? 2 : dot,
        height: current ? math.min(25, rowHeight * .64) : dot,
        decoration: BoxDecoration(
          color: current ? colors.ink : colors.muted,
          borderRadius: BorderRadius.circular(2),
        ),
      ),
    );
  }
}

/// `.lab-navigation-shortcut`: the keys in a small outlined cap, always left to right.
class _Keys extends StatelessWidget {
  const _Keys(this.keys);
  final String keys;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(StringProperty('keys', keys));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
      decoration: BoxDecoration(
        border: Border.all(color: theme.colors.line),
        borderRadius: BorderRadius.circular(6 * theme.sizes.radiusScale),
      ),
      child: Text(
        keys,
        semanticsLabel: _spokenShortcut(keys),
        textDirection: TextDirection.ltr,
        style: const TextStyle(
          fontSize: 11,
          height: 16 / 11,
          fontWeight: FontWeight.w500,
        ),
      ),
    );
  }
}

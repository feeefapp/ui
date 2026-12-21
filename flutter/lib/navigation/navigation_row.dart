/// What every sidebar row is made of, and the context rows share (the web kit's
/// `navigation-row`, `navigation-context` and `reveal`). Internal: not exported.
library;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../primitives/button.dart';
import '../primitives/square_slot.dart';
import '../primitives/tooltip.dart';
import '../theme.dart';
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

/// A ghost toolbar [Button] holding an icon square, the label and a trailing square. In the rail
/// only the icon stays (the label's first letter without one), and the label moves to a tooltip.
class NavigationRow extends StatelessWidget {
  const NavigationRow({
    super.key,
    required this.label,
    this.icon,
    this.trailing,
    required this.rail,
    this.current = false,
    this.onClick,
  });

  final String label;
  final Widget? icon, trailing;
  final bool rail, current;
  final VoidCallback? onClick;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(FlagProperty('rail', value: rail, ifTrue: 'rail'))
      ..add(FlagProperty('current', value: current, ifTrue: 'current'))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onClick', onClick));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final muted = theme.colors.muted;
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
      children: [
        if (mark != null) SquareSlot(child: mark),
        if (!rail) ...[
          Expanded(
            child: Text(
              label,
              maxLines: 1,
              softWrap: false,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          if (trailing != null)
            SquareSlot(
              child: IconTheme.merge(
                data: IconThemeData(color: muted),
                child: DefaultTextStyle.merge(
                  style: TextStyle(
                    color: muted,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                  child: trailing!,
                ),
              ),
            ),
        ],
      ],
    );
    // Selection is the Button's current-page state, flat like an iOS sidebar row (no edge).
    // Fingers get full-height rows inside a group; the small size is for pointers.
    final row = ControlOverrides.merge(
      context,
      pressedEdge: const Color(0x00000000),
      smallHeight: nested && theme.coarsePointer(context)
          ? theme.sizes.controlHeight
          : null,
      child: button,
    );
    if (!rail) return row;
    // The rail row is just its square, centred in the rail, with the label in a tooltip.
    return Center(
      child: Tooltip(label: label, child: row),
    );
  }
}

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../icons/f7.dart';
import '../menu/placement.dart';
import '../primitives/popover_surface.dart';
import '../theme.dart';
import '../theme/tokens.dart';
import 'navigation_row.dart';

/// `gap` between sidebar rows.
const double _gap = 2;

/// The sidebar's navigation: stacks its items, groups and sections with the kit's spacing. The
/// twin of `NavigationList` in `@feeef.dev/ui/navigation/navigation-list`.
class NavigationList extends StatelessWidget {
  const NavigationList({
    super.key,
    required this.label,
    required this.children,
  });

  /// Accessible name of the landmark, e.g. "Store".
  final String label;

  final List<Widget> children;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(StringProperty('label', label));
  }

  @override
  Widget build(BuildContext context) {
    final rail = NavigationScope.railOf(context);
    final line = ThemeProvider.of(context).colors.line;
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: label,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: _gap,
        children: [
          for (final (i, child) in children.indexed)
            if (i > 0 && rail && child is NavigationSection)
              // In the rail a section's heading becomes this hairline.
              Container(
                key: child.key,
                margin: const EdgeInsets.only(top: 6),
                padding: const EdgeInsets.only(top: 8),
                decoration: BoxDecoration(
                  border: Border(top: BorderSide(color: line)),
                ),
                child: child,
              )
            else if (i > 0 &&
                (child is NavigationSection ||
                    children[i - 1] is NavigationSection))
              Padding(
                key: child.key,
                padding: const EdgeInsets.only(top: 14),
                child: child,
              )
            else
              child,
        ],
      ),
    );
  }
}

/// A headed run of items inside a [NavigationList]. In the rail the heading becomes a hairline.
class NavigationSection extends StatelessWidget {
  const NavigationSection({
    super.key,
    required this.label,
    required this.children,
  });

  /// Short heading, sentence case. Stays the section's accessible name in the rail.
  final String label;

  final List<Widget> children;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(StringProperty('label', label));
  }

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    explicitChildNodes: true,
    label: label,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: _gap,
      children: [
        if (!NavigationScope.railOf(context)) _Heading(label),
        ...children,
      ],
    ),
  );
}

/// `.lab-navigation-heading`: 12/16 medium, muted. Its group carries the name.
class _Heading extends StatelessWidget {
  const _Heading(this.label);
  final String label;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(StringProperty('label', label));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    return ExcludeSemantics(
      child: Padding(
        padding: EdgeInsets.symmetric(
          horizontal: theme.sizes.controlPadding,
          vertical: 4,
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            height: 16 / 12,
            leadingDistribution: TextLeadingDistribution.even,
            fontWeight: FontWeight.w500,
            color: theme.colors.muted,
          ),
        ),
      ),
    );
  }
}

/// A sidebar row that holds pages: it opens in place, and in the rail it opens them in a panel
/// beside its icon. Use it when a destination has pages of its own; use [NavigationSection] when
/// a heading is enough.
class NavigationGroup extends StatelessWidget {
  const NavigationGroup({
    super.key,
    required this.label,
    this.icon,
    this.active = false,
    this.open,
    this.defaultOpen = false,
    this.onOpenChange,
    required this.children,
  });

  /// The row's label; also names the pages inside it.
  final String label;

  /// 20px icon. Give one to top-level groups; nested groups read better without.
  final Widget? icon;

  /// Whether the current page is inside. Opens the group when it becomes true, and marks it while
  /// closed.
  final bool active;

  /// Controlled state. `open: filtering ? true : null` holds it open only while a filter is on.
  final bool? open;

  /// Initial state when uncontrolled.
  final bool defaultOpen;

  /// Called when the person opens or closes it.
  final ValueChanged<bool>? onOpenChange;

  /// `NavigationItem`s, or one more level of [NavigationGroup].
  final List<Widget> children;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(FlagProperty('active', value: active, ifTrue: 'active'))
      ..add(DiagnosticsProperty<bool>('open', open, defaultValue: null))
      ..add(FlagProperty('defaultOpen', value: defaultOpen, ifTrue: 'open'))
      ..add(
        ObjectFlagProperty<ValueChanged<bool>?>.has(
          'onOpenChange',
          onOpenChange,
        ),
      );
  }

  @override
  Widget build(BuildContext context) =>
      NavigationScope.railOf(context) ? _RailGroup(this) : _InlineGroup(this);
}

class _InlineGroup extends StatefulWidget {
  const _InlineGroup(this.group);
  final NavigationGroup group;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DiagnosticsProperty<NavigationGroup>('group', group));
  }

  @override
  State<_InlineGroup> createState() => _InlineGroupState();
}

class _InlineGroupState extends State<_InlineGroup> {
  late bool _local = widget.group.defaultOpen || widget.group.active;

  @override
  void didUpdateWidget(_InlineGroup old) {
    super.didUpdateWidget(old);
    if (widget.group.active && !old.group.active) _local = true;
  }

  @override
  Widget build(BuildContext context) {
    final group = widget.group;
    final sizes = ThemeProvider.of(context).sizes;
    final open = group.open ?? _local;
    final scope = NavigationScope.maybeOf(context);
    // Closed it points to the reading end.
    final turns = open
        ? 0.0
        : Directionality.of(context) == TextDirection.rtl
        ? .25
        : -.25;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MergeSemantics(
          child: Semantics(
            expanded: open,
            child: NavigationRow(
              label: group.label,
              icon: group.icon,
              rail: false,
              current: group.active && !open,
              trailing: AnimatedRotation(
                turns: turns,
                duration: reducedMotionOf(context)
                    ? Duration.zero
                    : MotionTokens.durationFast,
                curve: MotionTokens.ease,
                child: const F7Icon(F7Icons.chevronDown, size: 14),
              ),
              onClick: () {
                setState(() => _local = !open);
                group.onOpenChange?.call(!open);
              },
            ),
          ),
        ),
        // Closed pages stay mounted, out of sight, focus and semantics.
        Visibility(
          visible: open,
          maintainState: true,
          child: ExcludeFocus(
            excluding: !open,
            child: Padding(
              // Labels line up under the group's: past its icon square and the row's gap.
              padding: EdgeInsetsDirectional.only(
                top: _gap,
                start: group.icon == null
                    ? sizes.controlPadding
                    : sizes.controlHeight + 6 - sizes.controlPaddingSmall,
              ),
              child: NavigationScope(
                rail: scope?.rail,
                nested: true,
                onNavigate: scope?.onNavigate,
                child: Semantics(
                  container: true,
                  explicitChildNodes: true,
                  label: group.label,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: _gap,
                    children: group.children,
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _RailGroup extends StatelessWidget {
  const _RailGroup(this.group);
  final NavigationGroup group;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DiagnosticsProperty<NavigationGroup>('group', group));
  }

  @override
  Widget build(BuildContext context) => Popover(
    label: group.label,
    side: PanelSide.end,
    align: PanelAlign.start,
    sideOffset: 8,
    collisionPadding: 12,
    padding: const EdgeInsets.all(8),
    trigger: (context, toggle, open) => MergeSemantics(
      child: Semantics(
        expanded: open,
        child: NavigationRow(
          label: group.label,
          icon: group.icon,
          rail: true,
          current: group.active,
          onClick: toggle,
        ),
      ),
    ),
    // 200 to 320px wide, less the surface's 8px padding and 1px edge.
    content: (context, close) => ConstrainedBox(
      constraints: const BoxConstraints(minWidth: 182, maxWidth: 302),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: _gap,
          children: [
            _Heading(group.label),
            NavigationScope(
              rail: false,
              nested: true,
              onNavigate: close,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: _gap,
                children: group.children,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

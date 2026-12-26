import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../scroll/reveal.dart';
import '../workspace/scaffold.dart';
import 'navigation_row.dart';

/// One sidebar destination, the twin of `NavigationItem` in
/// `@feeef.dev/ui/navigation/navigation-item`: a row with an icon, a label and an optional count. It follows its [Scaffold] by itself: icon only in the rail, and
/// choosing it closes the drawer. Smaller inside a `NavigationGroup` (not on touch).
class NavigationItem extends StatefulWidget {
  const NavigationItem({
    super.key,
    required this.label,
    this.icon,
    this.trailing,
    this.shortcut,
    this.href,
    this.onSelect,
    this.active = false,
    this.compact,
  });

  /// Visible label; also the accessible name and the rail tooltip.
  final String label;

  /// 20px icon, centred in a square as tall as the item. Leave it out inside a `NavigationGroup`.
  final Widget? icon;

  /// A badge, count or chevron at the end, centred in a square like the icon. Hidden in the rail,
  /// where it stays in the accessible name.
  final Widget? trailing;

  /// Keys that do the same, shown at the end and in the rail's tooltip, e.g. `⌘K`. Hidden on touch.
  final String? shortcut;

  /// The item's destination. With it the item is announced as a link to [href] (the web kit
  /// renders an `<a href>`); route on [onSelect], since Flutter has no browser navigation.
  final String? href;

  /// Called on activation.
  final VoidCallback? onSelect;

  /// Marks the current page, paints it selected and scrolls it into view in its sidebar.
  final bool active;

  /// Icon-only with a tooltip label. Follows the enclosing Scaffold's rail when null.
  final bool? compact;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(StringProperty('shortcut', shortcut, defaultValue: null))
      ..add(StringProperty('href', href, defaultValue: null))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onSelect', onSelect))
      ..add(
        FlagProperty(
          'active',
          value: active,
          ifTrue: 'active',
          defaultValue: false,
        ),
      )
      ..add(
        FlagProperty(
          'compact',
          value: compact,
          ifTrue: 'rail',
          ifFalse: 'expanded',
        ),
      );
  }

  @override
  State<NavigationItem> createState() => _NavigationItemState();
}

class _NavigationItemState extends State<NavigationItem> {
  (bool, bool)? _seen;

  /// Brings the row clear of the sidebar's floating header and footer, once they are measured
  /// (the frame after the first layout).
  void _reveal() {
    final binding = WidgetsBinding.instance;
    binding.addPostFrameCallback((_) {
      binding.addPostFrameCallback((_) {
        if (!mounted || !Visibility.of(context)) return;
        revealScrollChild(SidebarScroll.maybeOf(context), context);
      });
      binding.scheduleFrame();
    });
  }

  /// A destination was chosen: close whatever covers the page.
  void _select() {
    final scope = NavigationScope.maybeOf(context);
    final scaffold = Scaffold.maybeOf(context);
    widget.onSelect?.call();
    scope?.onNavigate?.call();
    scaffold?.setDrawerOpen(false);
  }

  @override
  Widget build(BuildContext context) {
    final rail = widget.compact ?? NavigationScope.railOf(context);
    if (_seen != (widget.active, rail)) {
      _seen = (widget.active, rail);
      if (widget.active) _reveal();
    }
    final href = widget.href;
    return Semantics(
      link: href != null,
      linkUrl: href == null ? null : Uri.tryParse(href),
      child: NavigationRow(
        label: widget.label,
        icon: widget.icon,
        trailing: widget.trailing,
        shortcut: widget.shortcut,
        rail: rail,
        current: widget.active,
        onClick: _select,
      ),
    );
  }
}

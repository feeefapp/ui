import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../icons/f7.dart';
import '../primitives/button.dart';
import '../primitives/raw_input.dart' show autoTextDirection;
import '../primitives/tooltip.dart';
import '../theme.dart';
import 'navigation_row.dart';

/// `regular`, or `small` for a second choice under the main one.
enum NavigationTileSize { regular, small }

/// The card at the foot of a sidebar that says which store, project or workspace this is, and opens
/// the others: the twin of `NavigationTile` in `@feeef.dev/ui/navigation/navigation-tile`. Build it
/// in an `ActionsMenuAnchor` with `cover: false` and `side: PanelSide.top`. It follows its `Scaffold`
/// like the rows do.
class NavigationTile extends StatelessWidget {
  const NavigationTile({
    super.key,
    required this.label,
    this.detail,
    required this.icon,
    this.size = NavigationTileSize.regular,
    this.active = false,
    this.onClick,
  });

  /// What is chosen now, e.g. the store's name.
  final String label;

  /// A quieter second line: an id, or what kind of thing it is.
  final String? detail;

  /// An [Avatar] of `AvatarSize.sm` or a 20px icon. The rail shows only this.
  final Widget icon;
  final NavigationTileSize size;

  /// The choice narrows what every page shows: the tile reads in the primary colour.
  final bool active;

  /// Opens the menu of the others.
  final VoidCallback? onClick;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(StringProperty('detail', detail, defaultValue: null))
      ..add(
        EnumProperty<NavigationTileSize>(
          'size',
          size,
          defaultValue: NavigationTileSize.regular,
        ),
      )
      ..add(FlagProperty('active', value: active, ifTrue: 'active'))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onClick', onClick));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final colors = theme.colors, sizes = theme.sizes;
    final rail = NavigationScope.railOf(context);
    final small = size == NavigationTileSize.small;
    final tile = ControlOverrides.merge(
      context,
      height: small ? sizes.controlHeight + 4 : sizes.toolbarItem + 8,
      radius: (small ? 14 : 18) * sizes.radiusScale,
      fill: colors.ink.withValues(alpha: .07),
      hoverFill: colors.ink.withValues(alpha: .10),
      activeFill: colors.ink.withValues(alpha: .13),
      ink: active ? colors.primary : colors.ink,
      child: Button(
        variant: ButtonVariant.ghost,
        appearance: ButtonAppearance.toolbar,
        ariaLabel: rail ? label : null,
        alignment: rail
            ? AlignmentDirectional.center
            : AlignmentDirectional.centerStart,
        padding: rail
            ? EdgeInsetsDirectional.zero
            : const EdgeInsetsDirectional.only(start: 10, end: 12),
        gap: 10,
        onClick: onClick,
        children: [
          ExcludeSemantics(child: icon),
          if (!rail) ...[
            Expanded(
              child: NavigationCopy(label: label, detail: detail),
            ),
            F7Icon(F7Icons.chevronUpChevronDown, size: 16, color: colors.muted),
          ],
        ],
      ),
    );
    return rail ? Tooltip(label: label, child: tile) : tile;
  }
}

/// `.lab-navigation-copy`: a name over a quieter line, each cut off at the end.
class NavigationCopy extends StatelessWidget {
  const NavigationCopy({
    super.key,
    required this.label,
    this.detail,
    this.wrap = false,
  });
  final String label;
  final String? detail;

  /// Shows everything on as many lines as it takes: a menu has the room the row did not.
  final bool wrap;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(StringProperty('detail', detail, defaultValue: null))
      ..add(FlagProperty('wrap', value: wrap, ifTrue: 'wraps'));
  }

  /// Cut in the text's own direction, so a Latin name in an Arabic page keeps its beginning.
  Widget _line(BuildContext context, String text, TextStyle style) => Text(
    text,
    textDirection: autoTextDirection(text, Directionality.of(context)),
    textAlign: Directionality.of(context) == TextDirection.rtl
        ? TextAlign.right
        : TextAlign.left,
    maxLines: wrap ? null : 1,
    softWrap: wrap,
    overflow: wrap ? TextOverflow.visible : TextOverflow.ellipsis,
    style: style.copyWith(leadingDistribution: TextLeadingDistribution.even),
  );

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      _line(
        context,
        label,
        const TextStyle(
          fontSize: 14,
          height: 18 / 14,
          fontWeight: FontWeight.w600,
        ),
      ),
      if (detail != null)
        _line(
          context,
          detail!,
          TextStyle(
            fontSize: 12,
            height: 16 / 12,
            fontWeight: FontWeight.w400,
            color: ThemeProvider.of(context).colors.muted,
          ),
        ),
    ],
  );
}

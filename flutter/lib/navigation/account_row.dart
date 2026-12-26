import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart' hide Action;

import '../actions/actions_bar.dart';
import '../actions/types.dart';
import '../i18n/i18n.dart';
import '../menu/placement.dart';
import '../primitives/avatar.dart';
import '../primitives/button.dart';
import '../primitives/tooltip.dart';
import '../theme.dart';
import 'navigation_row.dart';
import 'navigation_tile.dart';

/// The signed-in person at the foot of a sidebar: the twin of `AccountRow` in
/// `@feeef.dev/ui/navigation/account-row`. Their avatar and name open the account's menu.
class AccountRow extends StatelessWidget {
  const AccountRow({
    super.key,
    required this.name,
    this.detail,
    this.image,
    required this.actions,
    this.children = const [],
  });

  /// Who is signed in.
  final String name;

  /// The line under the name, usually the email address.
  final String? detail;

  /// Their picture; the name's initials show without one.
  final ImageProvider? image;

  /// The account's menu: settings, then "Sign out" last and `destructive`.
  final List<Action> actions;

  /// Icon buttons after the name: `LanguageSwitcher(iconOnly: true)` and `ThemeSwitch`. Under the
  /// avatar in the rail.
  final List<Widget> children;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('name', name))
      ..add(StringProperty('detail', detail, defaultValue: null))
      ..add(
        DiagnosticsProperty<ImageProvider>('image', image, defaultValue: null),
      )
      ..add(IterableProperty<Action>('actions', actions));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final rail = NavigationScope.railOf(context);
    final t = I18n.of(context).t;
    final avatar = Avatar(
      image: image,
      name: name,
      alt: '',
      size: AvatarSize.sm,
    );
    final trigger = ActionsMenuAnchor(
      label: t('lab.nav.account'),
      actions: actions,
      cover: false,
      side: PanelSide.top,
      onSelect: () => NavigationScope.leave(context),
      heading: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        margin: const EdgeInsets.only(bottom: 6),
        decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: theme.colors.line)),
        ),
        child: Row(
          spacing: 10,
          children: [
            avatar,
            Expanded(
              child: NavigationCopy(label: name, detail: detail, wrap: true),
            ),
          ],
        ),
      ),
      builder: (open) => ControlOverrides.merge(
        context,
        height: theme.sizes.toolbarItem,
        ink: theme.colors.ink,
        child: Button(
          appearance: ButtonAppearance.toolbar,
          ariaLabel: t('lab.nav.accountMenu', {'name': name}),
          alignment: rail ? null : AlignmentDirectional.centerStart,
          // The rail is as narrow as the avatar with a little air.
          padding: rail
              ? EdgeInsetsDirectional.zero
              : const EdgeInsetsDirectional.only(start: 4, end: 10),
          gap: 10,
          onClick: open,
          children: [
            avatar,
            if (!rail)
              Expanded(
                // The button's own name says it.
                child: ExcludeSemantics(
                  child: NavigationCopy(label: name, detail: detail),
                ),
              ),
          ],
        ),
      ),
    );
    if (rail) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        spacing: 4,
        children: [
          Tooltip(label: name, child: trigger),
          ...children,
        ],
      );
    }
    return Row(
      children: [
        Expanded(child: trigger),
        const SizedBox(width: 4),
        ...children,
      ],
    );
  }
}

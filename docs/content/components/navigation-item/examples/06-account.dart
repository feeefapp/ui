import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

const _stores = [
  (name: 'Atlas Store', slug: 'atlas.feeef.store'),
  (name: 'Casbah Kids', slug: 'casbah.feeef.store'),
];

class Account extends StatefulWidget {
  const Account({super.key});

  @override
  State<Account> createState() => _AccountState();
}

class _AccountState extends State<Account> {
  var _store = _stores.first;

  @override
  Widget build(BuildContext context) => _NavDemoSide(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        const NavigationList(
          label: 'Store',
          children: [
            NavigationItem(
              label: 'Orders',
              icon: F7Icon(F7Icons.bag),
              active: true,
            ),
            NavigationItem(label: 'Products', icon: F7Icon(F7Icons.cubeBox)),
          ],
        ),
        AccountRow(
          name: 'Amina Benali',
          detail: 'amina@atlas.dz',
          actions: [
            CommandAction(
              id: 'settings',
              label: 'Settings',
              icon: const F7Icon(F7Icons.gear),
              onAction: () {},
            ),
            CommandAction(
              id: 'out',
              label: 'Sign out',
              icon: const F7Icon(F7Icons.squareArrowRight),
              destructive: true,
              onAction: () {},
            ),
          ],
          children: const [ThemeSwitch()],
        ),
        ActionsMenuAnchor(
          label: 'Stores',
          cover: false,
          side: PanelSide.top,
          actions: [
            for (final store in _stores)
              CommandAction(
                id: store.slug,
                label: store.name,
                onAction: () => setState(() => _store = store),
              ),
          ],
          builder: (open) => NavigationTile(
            label: _store.name,
            detail: _store.slug,
            icon: Avatar(name: _store.name, alt: '', size: AvatarSize.sm),
            onClick: open,
          ),
        ),
      ],
    ),
  );
}

/// `.nav-demo-side`: a sidebar stand-in, 260px or one rail button wide.
class _NavDemoSide extends StatelessWidget {
  const _NavDemoSide({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    return Container(
      width: 260,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: Color.lerp(c.ground, c.primary, 0.03),
        border: Border.all(color: c.line),
        borderRadius: BorderRadius.circular(theme.sizes.radiusPanel),
      ),
      child: child,
    );
  }
}

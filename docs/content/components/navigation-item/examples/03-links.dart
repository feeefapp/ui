import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

const _pages = [
  (label: 'Orders', href: '/orders', icon: F7Icons.bag),
  (label: 'Products', href: '/products', icon: F7Icons.cubeBox),
  (label: 'Deliveries', href: '/deliveries', icon: F7Icons.shippingbox),
];

class Links extends StatefulWidget {
  const Links({super.key});

  @override
  State<Links> createState() => _LinksState();
}

class _LinksState extends State<Links> {
  String _path = '/orders';

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    return SizedBox(
      width: double.infinity,
      // `.nav-demo-layout`
      child: Wrap(
        spacing: 16,
        runSpacing: 16,
        alignment: WrapAlignment.center,
        children: [
          _NavDemoSide(
            child: NavigationList(
              label: 'Store',
              children: [
                for (final item in _pages)
                  NavigationItem(
                    label: item.label,
                    icon: F7Icon(item.icon),
                    href: item.href,
                    active: _path == item.href,
                    // Flutter has no browser navigation: route on select.
                    onSelect: () => setState(() => _path = item.href),
                  ),
              ],
            ),
          ),
          Semantics(
            liveRegion: true,
            child: Text(
              'Current path: $_path',
              style: TextStyle(color: c.muted, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }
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

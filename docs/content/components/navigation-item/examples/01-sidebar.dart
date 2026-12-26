import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

const _main = [
  (label: 'Orders', icon: F7Icons.bag),
  (label: 'Products', icon: F7Icons.cubeBox),
  (label: 'Deliveries', icon: F7Icons.shippingbox),
  (label: 'Customers', icon: F7Icons.person2),
];
const _store = [
  (label: 'Analytics', icon: F7Icons.chartBar),
  (label: 'Settings', icon: F7Icons.gear),
];

class Sidebar extends StatefulWidget {
  const Sidebar({super.key});

  @override
  State<Sidebar> createState() => _SidebarState();
}

class _SidebarState extends State<Sidebar> {
  String _page = 'Orders';

  Widget _item(({String label, F7IconData icon}) item) => NavigationItem(
    label: item.label,
    icon: F7Icon(item.icon),
    active: _page == item.label,
    onSelect: () => setState(() => _page = item.label),
  );

  @override
  Widget build(BuildContext context) => _NavDemoSide(
    child: NavigationList(
      label: 'Main',
      children: [
        NavigationItem(
          label: 'Search',
          icon: const F7Icon(F7Icons.search),
          shortcut: '⌘K',
          onSelect: () => setState(() => _page = 'Orders'),
        ),
        ..._main.map(_item),
        NavigationSection(label: 'Store', children: [..._store.map(_item)]),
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

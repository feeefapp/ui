import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

const _groups = [
  (
    label: 'Orders',
    icon: F7Icons.bag,
    pages: ['All orders', 'To confirm', 'Shipped'],
  ),
  (
    label: 'Products',
    icon: F7Icons.cubeBox,
    pages: ['Catalog', 'Categories', 'Stock'],
  ),
];

class Groups extends StatefulWidget {
  const Groups({super.key});

  @override
  State<Groups> createState() => _GroupsState();
}

class _GroupsState extends State<Groups> {
  String _page = 'To confirm';

  @override
  Widget build(BuildContext context) => _NavDemoSide(
    child: NavigationList(
      label: 'Store',
      children: [
        for (final group in _groups)
          NavigationGroup(
            label: group.label,
            icon: F7Icon(group.icon),
            active: group.pages.contains(_page),
            children: [
              for (final label in group.pages)
                NavigationItem(
                  label: label,
                  active: _page == label,
                  onSelect: () => setState(() => _page = label),
                ),
            ],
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

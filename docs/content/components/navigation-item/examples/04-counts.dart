import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Counts extends StatefulWidget {
  const Counts({super.key});

  @override
  State<Counts> createState() => _CountsState();
}

class _CountsState extends State<Counts> {
  String _page = 'Orders';

  @override
  Widget build(BuildContext context) {
    final pages = [
      (
        label: 'Orders',
        icon: F7Icons.bag,
        trailing: const Text('12') as Widget?,
      ),
      (
        label: 'Deliveries',
        icon: F7Icons.shippingbox,
        trailing: const Text('3') as Widget?,
      ),
      (label: 'Products', icon: F7Icons.cubeBox, trailing: null),
      (
        label: 'Inbox',
        icon: F7Icons.tray,
        // `.lab-dir-flip`: the chevron points to the reading end.
        trailing: Transform.flip(
          flipX: Directionality.of(context) == TextDirection.rtl,
          child: const F7Icon(F7Icons.chevronRight),
        ) as Widget?,
      ),
    ];
    return _NavDemoSide(
      child: NavigationList(
        label: 'Store',
        children: [
          for (final item in pages)
            NavigationItem(
              label: item.label,
              icon: F7Icon(item.icon),
              trailing: item.trailing,
              active: _page == item.label,
              onSelect: () => setState(() => _page = item.label),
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

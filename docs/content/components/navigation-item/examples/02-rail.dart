import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

const _pages = [
  (label: 'Orders', icon: F7Icons.bag),
  (label: 'Products', icon: F7Icons.cubeBox),
  (label: 'Deliveries', icon: F7Icons.shippingbox),
  (label: 'Customers', icon: F7Icons.person2),
];

class Rail extends StatefulWidget {
  const Rail({super.key});

  @override
  State<Rail> createState() => _RailState();
}

class _RailState extends State<Rail> {
  String _page = 'Products';
  bool _compact = true;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      // `.nav-demo-layout`: the sidebar and the switch side by side, wrapping, centred.
      child: Wrap(
        spacing: 16,
        runSpacing: 16,
        alignment: WrapAlignment.center,
        children: [
          _NavDemoSide(
            rail: _compact,
            child: NavigationList(
              label: 'Store',
              children: [
                for (final item in _pages)
                  NavigationItem(
                    compact: _compact,
                    label: item.label,
                    icon: F7Icon(item.icon),
                    active: _page == item.label,
                    onSelect: () => setState(() => _page = item.label),
                  ),
              ],
            ),
          ),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            alignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              const ExcludeSemantics(child: Text('Rail')),
              SlideSwitch(
                label: 'Rail',
                checked: _compact,
                onCheckedChange: (value) => setState(() => _compact = value),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// `.nav-demo-side`: a sidebar stand-in, 260px or one rail button wide.
class _NavDemoSide extends StatelessWidget {
  const _NavDemoSide({required this.child, required this.rail});
  final Widget child;
  final bool rail;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    return Container(
      width: rail ? theme.sizes.controlHeight + 22 : 260,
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

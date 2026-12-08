import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

const _customers = [
  'Amina Benali',
  'Yacine Haddad',
  'Sara Meziane',
  'Karim Saidi',
  'Lina Cherif',
  'Omar Belkacem',
];
final _rows = [
  for (var i = 0; i < 30; i++) '#${1048 - i} · ${_customers[i % 6]}',
];

class Compact extends StatefulWidget {
  const Compact({super.key});

  @override
  State<Compact> createState() => _CompactState();
}

class _CompactState extends State<Compact> {
  String _tab = 'orders';

  @override
  Widget build(BuildContext context) => _Device(
    label: 'A phone whose tab bar shrinks and hides its labels while scrolling',
    child: TabView(
      label: 'Store',
      minimize: TabMinimize.compact,
      value: _tab,
      onChange: (tab) => setState(() => _tab = tab),
      tabs: [
        for (final (id, label, icon) in const [
          ('orders', 'Orders', LucideIcons.shoppingBag),
          ('inbox', 'Inbox', LucideIcons.messageSquare),
          ('products', 'Products', LucideIcons.package),
          ('settings', 'Settings', LucideIcons.settings),
        ])
          Tab(
            id: id,
            label: label,
            icon: LucideIcon(icon),
            content: _Page(title: label, child: const _Rows()),
          ),
      ],
    ),
  );
}

class _Page extends StatelessWidget {
  const _Page({required this.title, required this.child});
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => NavigationStack(
    label: title,
    children: [
      NavigationPage(
        key: const ValueKey('root'),
        title: title,
        child: child,
      ),
    ],
  );
}

class _Rows extends StatelessWidget {
  const _Rows();

  @override
  Widget build(BuildContext context) => ListSection(
    children: [
      for (final r in _rows)
        ListRow(
          key: ValueKey(r),
          chevron: true,
          title: Text(r),
          onClick: () {},
        ),
    ],
  );
}

/// The docs' pretend phone (docs/src/blocks/device.tsx): lays [child] out at a real phone size and
/// scales the screen down to fit the column, centred.
class _Device extends StatelessWidget {
  const _Device({required this.label, required this.child});
  final String label;
  final Widget child;

  static const _width = 402.0;
  // `<Device height={480}>`.
  static const height = 480.0;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final available = constraints.maxWidth;
        final scale = available.isFinite
            ? (available / _width).clamp(0.0, 1.0)
            : 1.0;
        final radius = BorderRadius.circular(44 * theme.config.radiusScale);
        return SizedBox(
          width: available.isFinite ? available : _width,
          height: (height * scale).roundToDouble(),
          child: Center(
            child: Semantics(
              container: true,
              label: label,
              child: Transform.scale(
                scale: scale,
                child: OverflowBox(
                  minWidth: _width,
                  maxWidth: _width,
                  minHeight: height,
                  maxHeight: height,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      borderRadius: radius,
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x59000000),
                          offset: Offset(0, 24),
                          blurRadius: 51,
                          spreadRadius: -32,
                        ),
                      ],
                    ),
                    child: ClipRRect(
                      borderRadius: radius,
                      child: ColoredBox(
                        color: theme.colors.ground,
                        // An iPhone floats its tab bar and accessory 21pt from the screen's sides
                        // and bottom (the kit's default is one shell gap, 8).
                        child: ThemeProvider(
                          config: theme.config.copyWith(
                            metrics: const Metrics(toolbarInset: 21),
                          ),
                          brightness: theme.brightness,
                          child: child,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

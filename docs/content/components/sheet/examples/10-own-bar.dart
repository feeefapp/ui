import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class ParcelSheet extends StatefulWidget {
  const ParcelSheet({super.key});

  @override
  State<ParcelSheet> createState() => _ParcelSheetState();
}

class _ParcelSheetState extends State<ParcelSheet> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    return _Device(
      label: 'A phone with a parcel sheet',
      height: 640,
      child: Stack(
        children: [
          Positioned.fill(
            child: ColoredBox(
              color: c.surface,
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  spacing: 16,
                  children: [
                    const Text('Parcel 7192140 · Submitted'),
                    Button(
                      variant: .filled,
                      onClick: () => setState(() => _open = true),
                      children: const [
                        F7Icon(F7Icons.cube, size: 18),
                        Text('Open parcel'),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
          Positioned.fill(
            child: Sheet(
              open: _open,
              onOpenChange: (open) => setState(() => _open = open),
              label: 'Parcel 7192140',
              container: true,
              detents: const [.large],
              // No title on the sheet: its content brings the bar, and the bar takes the close bubble.
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ScaffoldAppBar(
                    trailing: ToolbarGroup(
                      label: 'Parcel actions',
                      children: [
                        IconButton(
                          ariaLabel: 'Sync',
                          appearance: ButtonAppearance.toolbar,
                          onClick: () {},
                          icon: const F7Icon(F7Icons.arrowClockwise),
                        ),
                      ],
                    ),
                    child: const ToolbarGroup(
                      label: 'Parcel',
                      children: [
                        Padding(
                          padding: EdgeInsets.symmetric(horizontal: 12),
                          child: Text('Parcel'),
                        ),
                      ],
                    ),
                  ),
                  const ListSection(
                    header: Text('Recipient'),
                    children: [
                      ListRow(
                        title: Text('Name'),
                        trailing: Text('Amina Benali'),
                      ),
                      ListRow(
                        title: Text('Phone'),
                        trailing: Text('0555 12 34 56'),
                      ),
                      ListRow(title: Text('Delivery'), trailing: Text('Home')),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The docs' pretend phone (docs/src/blocks/device.tsx): lays [child] out at a real phone size and
/// scales the screen down to fit the column, centred.
class _Device extends StatelessWidget {
  const _Device({required this.label, this.height = 760, required this.child});
  final String label;
  final double height;
  final Widget child;

  static const _width = 402.0;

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
                        child: child,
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

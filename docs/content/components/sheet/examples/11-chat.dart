import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

const _lines = [
  'Salam, is my order on the way?',
  'Yes, it left Alger this morning.',
  'When will it arrive in Oran?',
  'Tomorrow before noon.',
];

class OrderChatSheet extends StatefulWidget {
  const OrderChatSheet({super.key});

  @override
  State<OrderChatSheet> createState() => _OrderChatSheetState();
}

class _OrderChatSheetState extends State<OrderChatSheet> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    return _Device(
      label: 'A phone with a chat sheet',
      height: 760,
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
                    const Text('Order #1048 · Shipped'),
                    Button(
                      variant: .filled,
                      onClick: () => setState(() => _open = true),
                      children: const [
                        F7Icon(F7Icons.bubbleLeftBubbleRight, size: 18),
                        Text('Open chat'),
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
              label: 'Order chat',
              title: const Text('Chat'),
              container: true,
              detents: const [.medium, .large],
              bleed: true,
              builder: (context, controller) => ScrollArea(
                label: 'Messages',
                bottom: ToolbarGroup(
                  label: 'Reply',
                  children: [
                    IconButton(
                      ariaLabel: 'Attach',
                      appearance: ButtonAppearance.toolbar,
                      onClick: () {},
                      icon: const F7Icon(F7Icons.plus),
                    ),
                    Button(
                      variant: .text,
                      appearance: .toolbar,
                      onClick: () {},
                      children: const [Text('Write a reply')],
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (var i = 0; i < 24; i++)
                      ChatBubble(
                        direction: i.isOdd
                            ? ChatDirection.outbound
                            : ChatDirection.inbound,
                        child: Text(_lines[i % _lines.length]),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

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

import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class States extends StatelessWidget {
  const States({super.key});

  @override
  Widget build(BuildContext context) => EmptyState(
    icon: const F7ChatBubbleText(),
    title: const Text('No conversations yet'),
    description: const Text(
      'Messages from your customers appear here as soon as they write to you.',
    ),
    action: Button(
      variant: ButtonVariant.filled,
      onClick: () {},
      children: const [Text('Connect WhatsApp')],
    ),
  );
}

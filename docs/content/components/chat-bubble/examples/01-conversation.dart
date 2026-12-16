import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Conversation extends StatelessWidget {
  const Conversation({super.key});

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(maxWidth: 520),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const ChatBubble(
          position: ChatPosition.first,
          author: 'Amine',
          text: 'Salam, is my order shipped yet?',
          time: '10:41',
        ),
        const ChatBubble(
          position: ChatPosition.last,
          text: 'I ordered the blue jacket on Monday.',
          time: '10:41',
        ),
        const ChatBubble(
          direction: ChatDirection.outbound,
          position: ChatPosition.first,
          text: 'Hi Amine! Yes, it left this morning with Yalidine.',
          time: '10:42',
          status: ChatStatus.read,
        ),
        const ChatBubble(
          direction: ChatDirection.outbound,
          position: ChatPosition.middle,
          text: 'Tracking: YAL-482910',
          time: '10:42',
          status: ChatStatus.delivered,
        ),
        const ChatBubble(
          direction: ChatDirection.outbound,
          position: ChatPosition.middle,
          text: 'Delivery takes 2 to 3 days.',
          time: '10:43',
          status: ChatStatus.sent,
        ),
        const ChatBubble(
          direction: ChatDirection.outbound,
          position: ChatPosition.middle,
          text: 'Sending now…',
          time: '10:43',
          status: ChatStatus.queued,
        ),
        ChatBubble(
          direction: ChatDirection.outbound,
          position: ChatPosition.last,
          text: 'Can you confirm your address?',
          time: '10:44',
          status: ChatStatus.failed,
          failureReason: 'WhatsApp window closed. Send a template instead.',
          onRetry: () {},
        ),
      ],
    ),
  );
}

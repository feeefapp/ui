import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Slots extends StatelessWidget {
  const Slots({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = ThemeProvider.of(context).colors;
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 520),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ChatBubble(
            avatar: const Avatar(name: 'Amine K.', size: AvatarSize.sm),
            quote: ChatQuote(
              author: 'You',
              text: 'Delivery takes 2 to 3 days.',
              onPress: () {},
            ),
            text: 'Perfect, thanks. Here is the photo of the box.',
            media: SizedBox(
              width: 220,
              height: 140,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [colors.primary, colors.surfaceSoft],
                  ),
                ),
              ),
            ),
            time: '11:02',
            reactions: const Chip(variant: ChipVariant.tonal, label: '👍 2'),
          ),
          const ChatBubble(
            position: ChatPosition.single,
            media: Padding(
              padding: EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                spacing: 10,
                children: [F7DocText(size: 26), Text('invoice-1042.pdf')],
              ),
            ),
            time: '11:03',
          ),
          ChatBubble(
            direction: ChatDirection.outbound,
            text: 'Your order is ready to ship. Pick a time:',
            time: '11:05',
            status: ChatStatus.delivered,
            actions: Column(
              spacing: 4,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Button(
                  variant: ButtonVariant.tonal,
                  controlSize: ControlSize.small,
                  onClick: () {},
                  children: const [Text('Today')],
                ),
                Button(
                  variant: ButtonVariant.tonal,
                  controlSize: ControlSize.small,
                  onClick: () {},
                  children: const [Text('Tomorrow')],
                ),
              ],
            ),
          ),
          const ChatBubble(
            variant: ChatVariant.note,
            direction: ChatDirection.outbound,
            author: 'Sara',
            text: 'Customer called twice. Do not ship before Friday.',
            time: '11:06',
          ),
          const ChatBubble(
            variant: ChatVariant.system,
            text: 'Conversation assigned to Sara',
            time: '11:07',
          ),
        ],
      ),
    );
  }
}

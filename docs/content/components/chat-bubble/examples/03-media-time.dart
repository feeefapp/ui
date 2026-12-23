import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class MediaTime extends StatelessWidget {
  const MediaTime({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = ThemeProvider.of(context).colors;
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 520),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ChatBubble(
            direction: ChatDirection.outbound,
            mediaMeta: ChatMediaMeta.over,
            media: SizedBox(width: 220, height: 140, child: ColoredBox(color: colors.primary)),
            time: '11:02',
            status: ChatStatus.read,
          ),
          const ChatBubble(
            direction: ChatDirection.outbound,
            mediaMeta: ChatMediaMeta.inside,
            media: Padding(
              padding: EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                spacing: 12,
                children: [Text('invoice-1042.pdf'), ChatMeta()],
              ),
            ),
            time: '11:03',
            status: ChatStatus.delivered,
          ),
        ],
      ),
    );
  }
}

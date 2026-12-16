import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Message {
  const Message(this.id, this.at, this.out, this.text);
  final int id;
  final DateTime at;
  final bool out;
  final String text;
}

class Thread extends StatefulWidget {
  const Thread({super.key});

  @override
  State<Thread> createState() => _ThreadState();
}

class _ThreadState extends State<Thread> {
  static const _words = [
    'Salam',
    'Yes, tomorrow is fine',
    'Can you send the address?',
    'Thanks!',
    'Your parcel left this morning',
  ];
  static const _total = 3000;
  final _now = DateTime.now();
  late List<Message> _messages = _make(2000, _total);
  bool _loading = false;

  List<Message> _make(int from, int to) => [
    for (var n = from; n < to; n++)
      Message(
        n,
        _now.subtract(Duration(minutes: (_total - 1 - n) * 3)),
        (n * 7) % 5 < 2,
        _words[n % _words.length],
      ),
  ];

  void _loadOlder() {
    setState(() => _loading = true);
    Future<void>.delayed(const Duration(milliseconds: 600), () {
      if (!mounted) return;
      final first = _messages.first.id;
      setState(() {
        _messages = [
          ..._make((first - 500).clamp(0, first), first),
          ..._messages,
        ];
        _loading = false;
      });
    });
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: 8,
    children: [
      SizedBox(
        height: 460,
        child: MessageList<Message>(
          messages: _messages,
          getId: (m) => '${m.id}',
          getTime: (m) => m.at,
          getDirection: (m) =>
              m.out ? ChatDirection.outbound : ChatDirection.inbound,
          unreadFromId: '2996',
          hasOlder: _messages.first.id > 0,
          loadingOlder: _loading,
          onLoadOlder: _loadOlder,
          empty: const EmptyState(
            icon: F7ChatBubbleText(),
            title: Text('No messages'),
          ),
          renderMessage: (m, c) => ChatBubble(
            direction: m.out ? ChatDirection.outbound : ChatDirection.inbound,
            position: c.position,
            text: m.text,
            time:
                '${m.at.hour.toString().padLeft(2, '0')}:${m.at.minute.toString().padLeft(2, '0')}',
            status: m.out ? ChatStatus.read : null,
          ),
        ),
      ),
      Button(
        variant: ButtonVariant.tonal,
        onClick: () => setState(
          () => _messages = [
            ..._messages,
            Message(
              _messages.last.id + 1,
              DateTime.now(),
              false,
              'New message from the customer',
            ),
          ],
        ),
        children: const [Text('Simulate an incoming message')],
      ),
    ],
  );
}

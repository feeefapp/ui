import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _host(
  Widget child, {
  TextDirection dir = TextDirection.ltr,
  String locale = 'en',
}) => WidgetsApp(
  color: const Color(0xff000000),
  builder: (_, _) => Directionality(
    textDirection: dir,
    child: I18nProvider(
      locale: locale,
      direction: dir,
      child: ThemeProvider(child: child),
    ),
  ),
);

class _Msg {
  _Msg(this.id, this.at, {this.out = false});
  final int id;
  final DateTime at;
  final bool out;
  String get text => 'Message number $id';
}

final _base = DateTime(2026, 12, 10, 8);
List<_Msg> _make(int from, int to) => [
  for (var i = from; i < to; i++)
    _Msg(i, _base.add(Duration(minutes: i * 3)), out: i % 3 == 0),
];

Widget _list(
  List<_Msg> messages, {
  MessageListController? controller,
  bool hasOlder = false,
  bool loadingOlder = false,
  VoidCallback? onLoadOlder,
  bool loading = false,
  Widget? empty,
}) => _host(
  SizedBox(
    width: 400,
    height: 600,
    child: MessageList<_Msg>(
      messages: messages,
      controller: controller,
      hasOlder: hasOlder,
      loadingOlder: loadingOlder,
      onLoadOlder: onLoadOlder,
      loading: loading,
      empty: empty,
      getId: (m) => '${m.id}',
      getTime: (m) => m.at,
      getDirection: (m) =>
          m.out ? ChatDirection.outbound : ChatDirection.inbound,
      renderMessage: (m, c) => ChatBubble(
        direction: m.out ? ChatDirection.outbound : ChatDirection.inbound,
        position: c.position,
        text: m.text,
        time: '10:42',
        status: m.out ? ChatStatus.read : null,
      ),
    ),
  ),
);

void main() {
  testWidgets(
    'inbound sits at the start edge, outbound at the end, and both flip in RTL',
    (tester) async {
      Widget col() => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: const [
          ChatBubble(text: 'In', key: Key('in')),
          ChatBubble(
            text: 'Out',
            direction: ChatDirection.outbound,
            key: Key('out'),
          ),
        ],
      );
      await tester.pumpWidget(_host(SizedBox(width: 400, child: col())));
      expect(tester.getTopLeft(find.text('In')).dx, lessThan(60));
      expect(tester.getTopRight(find.text('Out')).dx, greaterThan(340));
      await tester.pumpWidget(
        _host(SizedBox(width: 400, child: col()), dir: TextDirection.rtl),
      );
      expect(tester.getTopLeft(find.text('Out')).dx, lessThan(60));
      expect(tester.getTopRight(find.text('In')).dx, greaterThan(340));
    },
  );

  testWidgets(
    'a status is spoken, a note says it is internal, a failure offers a retry',
    (tester) async {
      final handle = tester.ensureSemantics();
      var retried = 0;
      await tester.pumpWidget(
        _host(
          Column(
            children: [
              const ChatBubble(
                direction: ChatDirection.outbound,
                text: 'Hello',
                time: '10:42',
                status: ChatStatus.read,
              ),
              const ChatBubble(
                variant: ChatVariant.note,
                text: 'Call twice',
                author: 'Sara',
              ),
              ChatBubble(
                direction: ChatDirection.outbound,
                text: 'Address?',
                status: ChatStatus.failed,
                failureReason: 'Window closed',
                onRetry: () => retried++,
              ),
              const ChatBubble(
                variant: ChatVariant.system,
                text: 'Assigned to Sara',
              ),
            ],
          ),
        ),
      );
      expect(find.bySemanticsLabel(RegExp('Read')), findsOneWidget);
      expect(find.text('Internal note'), findsOneWidget);
      expect(
        find.bySemanticsLabel(RegExp('Only your team can see this')),
        findsOneWidget,
      );
      expect(find.text('Window closed'), findsOneWidget);
      await tester.tap(find.text('Retry'));
      expect(retried, 1);
      expect(find.text('Assigned to Sara'), findsOneWidget);
      handle.dispose();
    },
  );

  testWidgets('quote, media, reactions and actions are drawn', (tester) async {
    var pressed = 0;
    await tester.pumpWidget(
      _host(
        SizedBox(
          width: 400,
          child: ChatBubble(
            text: 'Body',
            quote: ChatQuote(
              author: 'You',
              text: 'Earlier',
              onPress: () => pressed++,
            ),
            media: const SizedBox(width: 120, height: 80, key: Key('media')),
            reactions: const Text('R'),
            actions: const Text('Act'),
            avatar: const SizedBox(width: 32, height: 32, key: Key('avatar')),
          ),
        ),
      ),
    );
    expect(find.byKey(const Key('media')), findsOneWidget);
    expect(find.text('R'), findsOneWidget);
    expect(find.text('Act'), findsOneWidget);
    expect(find.byKey(const Key('avatar')), findsOneWidget);
    await tester.tap(find.text('Earlier'));
    expect(pressed, 1);
  });

  testWidgets(
    'the avatar shows on the last bubble of a run only; others keep its space',
    (tester) async {
      await tester.pumpWidget(
        _host(
          Column(
            children: [
              ChatBubble(
                text: 'a',
                position: ChatPosition.first,
                avatar: const SizedBox(key: Key('x'), width: 32, height: 32),
              ),
              ChatBubble(
                text: 'b',
                position: ChatPosition.last,
                avatar: const SizedBox(key: Key('y'), width: 32, height: 32),
              ),
            ],
          ),
        ),
      );
      expect(find.byKey(const Key('x')), findsNothing);
      expect(find.byKey(const Key('y')), findsOneWidget);
      expect(
        tester.getTopLeft(find.text('a')).dx,
        tester.getTopLeft(find.text('b')).dx,
      );
    },
  );

  testWidgets(
    'a long list builds only the rows near the viewport and starts at the newest',
    (tester) async {
      await tester.pumpWidget(_list(_make(0, 3000)));
      await tester.pumpAndSettle();
      expect(find.textContaining('Message number 2999'), findsOneWidget);
      expect(find.byType(ChatBubble).evaluate().length, lessThan(40));
    },
  );

  testWidgets(
    'a message arriving at the bottom is followed; while reading older ones it only counts',
    (tester) async {
      final messages = _make(0, 200);
      await tester.pumpWidget(_list([...messages]));
      await tester.pumpAndSettle();
      messages.add(_Msg(200, _base.add(const Duration(days: 1))));
      await tester.pumpWidget(_list([...messages]));
      await tester.pumpAndSettle();
      expect(find.textContaining('Message number 200'), findsOneWidget);
      expect(find.text('1 new message'), findsNothing);

      await tester.drag(find.byType(MessageList<_Msg>), const Offset(0, 900));
      await tester.pumpAndSettle();
      expect(find.textContaining('Message number 200'), findsNothing);
      final reading = tester.getTopLeft(find.byType(ChatBubble).first);
      messages.add(_Msg(201, _base.add(const Duration(days: 1, minutes: 5))));
      await tester.pumpWidget(_list([...messages]));
      await tester.pumpAndSettle();
      expect(find.text('1 new message'), findsOneWidget);
      expect(
        tester.getTopLeft(find.byType(ChatBubble).first),
        reading,
        reason: 'the reader keeps their place',
      );

      await tester.tap(find.text('1 new message'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Message number 201'), findsOneWidget);
      expect(find.text('1 new message'), findsNothing);
    },
  );

  testWidgets('older messages load at the top without moving what is read', (
    tester,
  ) async {
    var all = _make(100, 300);
    var asked = 0;
    Widget build({bool loading = false}) => _list(
      all,
      hasOlder: all.first.id > 0,
      loadingOlder: loading,
      onLoadOlder: () => asked++,
    );
    await tester.pumpWidget(build());
    await tester.pumpAndSettle();
    await tester.drag(find.byType(MessageList<_Msg>), const Offset(0, 1200));
    await tester.pumpAndSettle();
    expect(asked, 0);
    for (var i = 0; i < 12; i++) {
      await tester.drag(find.byType(MessageList<_Msg>), const Offset(0, 1000));
      await tester.pumpAndSettle();
    }
    expect(
      asked,
      1,
      reason: 'asked once when the top came near, not on every frame',
    );
    final shown = find.byType(ChatBubble).first;
    final text = (tester.widget(shown) as ChatBubble).text!;
    final before = tester.getTopLeft(find.textContaining(text)).dy;
    all = [..._make(0, 100), ...all];
    await tester.pumpWidget(build());
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(find.textContaining(text)).dy, before);
  });

  testWidgets('empty and loading states', (tester) async {
    await tester.pumpWidget(_list(const [], empty: const Text('Nothing yet')));
    expect(find.text('Nothing yet'), findsOneWidget);
    await tester.pumpWidget(
      _list(const [], loading: true, empty: const Text('Nothing yet')),
    );
    expect(find.text('Nothing yet'), findsNothing);
  });

  testWidgets('day headers and the unread divider show', (tester) async {
    final msgs = _make(0, 6);
    await tester.pumpWidget(
      _host(
        SizedBox(
          width: 400,
          height: 2000,
          child: MessageList<_Msg>(
            messages: msgs,
            unreadFromId: '4',
            getId: (m) => '${m.id}',
            getTime: (m) => m.at,
            formatDay: (_) => 'Day',
            renderMessage: (m, c) =>
                ChatBubble(text: m.text, position: c.position),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Day'), findsOneWidget);
    expect(find.text('2 unread messages'), findsOneWidget);
  });

  testWidgets(
    'Avatar: initials, size, badge; EmptyState: title, description, action',
    (tester) async {
      await tester.pumpWidget(
        _host(
          Column(
            children: const [
              Avatar(
                name: 'Sara Ben Ali',
                size: AvatarSize.lg,
                badge: SizedBox(),
                badgeLabel: 'WhatsApp',
              ),
              Avatar(pixels: 28),
              EmptyState(
                title: Text('No conversations'),
                description: Text('Write first'),
                action: Text('Connect'),
              ),
            ],
          ),
        ),
      );
      expect(find.text('SB'), findsOneWidget);
      expect(tester.getSize(find.byType(Avatar).first), const Size.square(56));
      expect(tester.getSize(find.byType(Avatar).last), const Size.square(28));
      expect(find.text('No conversations'), findsOneWidget);
      expect(find.text('Connect'), findsOneWidget);
    },
  );

  testWidgets('a web address in a bubble opens, the words around it do not', (
    tester,
  ) async {
    final opened = <Uri>[];
    await tester.pumpWidget(
      _host(
        ChatBubble(
          text: 'أكّد من هنا:\nhttps://a.co/c/x1',
          time: '10:42',
          onLink: opened.add,
        ),
      ),
    );
    await tester.tapOnText(find.textRange.ofSubstring('https://a.co/c/x1'));
    expect(opened, [Uri.parse('https://a.co/c/x1')]);
  });
}

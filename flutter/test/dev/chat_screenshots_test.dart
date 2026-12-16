// Renders the chat pieces (light/dark, LTR/RTL, phone and desktop widths) to PNGs:
// flutter test test/dev/chat_screenshots_test.dart --dart-define=CHAT_SHOTS=true
//   --dart-define=CHAT_OUT=/path/to/dir
import 'dart:io';
import 'dart:ui' as ui;

import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart' show ByteData, FontLoader;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

const _enabled = bool.fromEnvironment('CHAT_SHOTS');
const _outDir = String.fromEnvironment(
  'CHAT_OUT',
  defaultValue: 'build/chat-preview',
);

class _Msg {
  const _Msg(this.id, this.at, this.out, this.text);
  final int id;
  final DateTime at;
  final bool out;
  final String text;
}

Widget _scene(
  Brightness b,
  bool rtl,
  double width,
  double height,
  Widget Function(bool rtl) body,
  GlobalKey shot,
) {
  final dir = rtl ? TextDirection.rtl : TextDirection.ltr;
  return WidgetsApp(
    color: const Color(0xFF000000),
    builder: (context, _) => Directionality(
      textDirection: dir,
      child: I18nProvider(
        locale: rtl ? 'ar' : 'en',
        direction: dir,
        child: ThemeProvider(
          config: ThemeConfig.defaults,
          brightness: b,
          child: DefaultTextStyle(
            style: const TextStyle(fontFamily: 'IBM Plex Sans Arabic'),
            child: Center(
              child: RepaintBoundary(
                key: shot,
                child: Builder(
                  builder: (context) {
                    final c = ThemeProvider.of(context).colors;
                    return ColoredBox(
                      color: c.surface,
                      child: SizedBox(
                        width: width,
                        height: height,
                        child: body(rtl),
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

Widget _conversation(bool rtl) {
  final t = DateTime.now();
  String s(String en, String ar) => rtl ? ar : en;
  return ListView(
    padding: const EdgeInsets.all(16),
    children: [
      ChatBubble(
        direction: ChatDirection.inbound,
        position: ChatPosition.first,
        author: s('Amine', 'أمين'),
        text: s(
          'Salam, is my order shipped yet?',
          'السلام عليكم، هل تم شحن طلبي؟',
        ),
        time: '10:41',
      ),
      ChatBubble(
        direction: ChatDirection.inbound,
        position: ChatPosition.last,
        text: s(
          'I ordered the blue jacket on Monday.',
          'طلبت السترة الزرقاء يوم الاثنين.',
        ),
        time: '10:41',
      ),
      ChatBubble(
        direction: ChatDirection.outbound,
        position: ChatPosition.first,
        text: s(
          'Hi Amine! Yes, it left this morning with Yalidine.',
          'مرحبا أمين! نعم، غادر هذا الصباح مع ياليدين.',
        ),
        time: '10:42',
        status: ChatStatus.read,
      ),
      ChatBubble(
        direction: ChatDirection.outbound,
        position: ChatPosition.middle,
        text: s('Tracking: YAL-482910', 'رقم التتبع: YAL-482910'),
        time: '10:42',
        status: ChatStatus.delivered,
      ),
      ChatBubble(
        direction: ChatDirection.outbound,
        position: ChatPosition.middle,
        text: s(
          'Delivery takes 2 to 3 days.',
          'يستغرق التوصيل من 2 إلى 3 أيام.',
        ),
        time: '10:43',
        status: ChatStatus.sent,
      ),
      ChatBubble(
        direction: ChatDirection.outbound,
        position: ChatPosition.middle,
        text: s('Sending now…', 'جارٍ الإرسال…'),
        time: '10:43',
        status: ChatStatus.queued,
      ),
      ChatBubble(
        direction: ChatDirection.outbound,
        position: ChatPosition.last,
        text: s('Can you confirm your address?', 'هل يمكنك تأكيد عنوانك؟'),
        time: '10:44',
        status: ChatStatus.failed,
        failureReason: s(
          'WhatsApp window closed. Send a template instead.',
          'انتهت نافذة واتساب. أرسل قالبا بدلا منها.',
        ),
        onRetry: () {},
      ),
      ChatBubble(
        direction: ChatDirection.inbound,
        avatar: Avatar(name: s('Amine K.', 'أمين ك.'), size: AvatarSize.sm),
        quote: ChatQuote(
          author: s('You', 'أنت'),
          text: s(
            'Delivery takes 2 to 3 days.',
            'يستغرق التوصيل من 2 إلى 3 أيام.',
          ),
          onPress: () {},
        ),
        text: s(
          'Perfect, thanks. Here is the photo of the box.',
          'ممتاز، شكرا. هذه صورة الصندوق.',
        ),
        media: const _Photo(),
        time: '11:02',
        reactions: const Chip(variant: ChipVariant.tonal, label: '👍 2'),
      ),
      ChatBubble(
        direction: ChatDirection.outbound,
        text: s(
          'Your order is ready to ship. Pick a time:',
          'طلبك جاهز للشحن. اختر وقتا:',
        ),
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
              children: [Text(s('Today', 'اليوم'))],
            ),
            Button(
              variant: ButtonVariant.tonal,
              controlSize: ControlSize.small,
              onClick: () {},
              children: [Text(s('Tomorrow', 'غدا'))],
            ),
          ],
        ),
      ),
      ChatBubble(
        variant: ChatVariant.note,
        direction: ChatDirection.outbound,
        author: 'Sara',
        text: s(
          'Customer called twice. Do not ship before Friday.',
          'اتصل الزبون مرتين. لا تشحن قبل الجمعة.',
        ),
        time: '11:06',
      ),
      ChatBubble(
        variant: ChatVariant.system,
        text: s('Conversation assigned to Sara', 'أُسندت المحادثة إلى سارة'),
        time: '11:07',
      ),
      Text('${t.year}', style: const TextStyle(fontSize: 0)),
    ],
  );
}

class _Photo extends StatelessWidget {
  const _Photo();
  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    return SizedBox(
      width: 220,
      height: 140,
      child: DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [c.primary, c.surfaceSoft],
          ),
        ),
      ),
    );
  }
}

Widget _thread(bool rtl) {
  final base = DateTime.now().subtract(const Duration(days: 2));
  final msgs = [
    for (var i = 0; i < 3000; i++)
      _Msg(
        i,
        base.add(Duration(minutes: i * 3)),
        (i * 7) % 5 < 2,
        rtl
            ? (i % 4 == 0 ? 'هل يمكنك إرسال العنوان؟' : 'شكرا جزيلا')
            : (i % 4 == 0
                  ? 'Can you send the address?'
                  : 'Thanks, tomorrow is fine'),
      ),
  ];
  return MessageList<_Msg>(
    messages: msgs,
    getId: (m) => '${m.id}',
    getTime: (m) => m.at,
    getDirection: (m) => m.out ? ChatDirection.outbound : ChatDirection.inbound,
    unreadFromId: '2996',
    hasOlder: true,
    renderMessage: (m, c) => ChatBubble(
      direction: m.out ? ChatDirection.outbound : ChatDirection.inbound,
      position: c.position,
      text: m.text,
      time:
          '${(m.at.hour).toString().padLeft(2, '0')}:${m.at.minute.toString().padLeft(2, '0')}',
      status: m.out ? ChatStatus.read : null,
    ),
  );
}

Widget _primitives(bool rtl) {
  String s(String en, String ar) => rtl ? ar : en;
  return Padding(
    padding: const EdgeInsets.all(16),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 16,
      children: [
        Wrap(
          spacing: 12,
          runSpacing: 12,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            const Avatar(name: 'Amine Kaci', size: AvatarSize.xs),
            const Avatar(name: 'Sara Ben Ali', size: AvatarSize.sm),
            const Avatar(name: 'محمد أمين'),
            Avatar(
              name: 'Yacine',
              size: AvatarSize.lg,
              badge: const F7ChatBubbleFill(),
              badgeLabel: 'Messenger',
            ),
            const Avatar(name: 'Lina', size: AvatarSize.xl),
            const Avatar(),
          ],
        ),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            Chip(
              variant: ChipVariant.filled,
              color: ThemeProvider.of(_Ctx.c).colors.success,
              label: s('Confirmed', 'مؤكد'),
            ),
            Chip(
              variant: ChipVariant.tonal,
              color: ThemeProvider.of(_Ctx.c).colors.warning,
              label: s('Needs follow-up', 'يحتاج متابعة'),
            ),
            Chip(variant: ChipVariant.tonal, label: 'VIP'),
            Chip(label: s('Algiers', 'الجزائر')),
          ],
        ),
        SizedBox(
          height: 240,
          child: EmptyState(
            icon: const F7ChatBubbleText(),
            title: Text(s('No conversations yet', 'لا توجد محادثات بعد')),
            description: Text(
              s(
                'Messages from your customers appear here as soon as they write to you.',
                'تظهر رسائل زبائنك هنا بمجرد أن يكتبوا إليك.',
              ),
            ),
            action: Button(
              variant: ButtonVariant.filled,
              onClick: () {},
              children: [Text(s('Connect WhatsApp', 'اربط واتساب'))],
            ),
          ),
        ),
      ],
    ),
  );
}

class _Ctx {
  static late BuildContext c;
}

void main() {
  setUpAll(() async {
    final loader = FontLoader('IBM Plex Sans Arabic');
    for (final weight in ['Regular', 'Medium', 'SemiBold', 'Bold']) {
      loader.addFont(
        File('fonts/IBMPlexSansArabic-$weight.ttf')
            .readAsBytes()
            .then(ByteData.sublistView),
      );
    }
    await loader.load();
  });

  testWidgets('chat renders', (tester) async {
    final out = Directory(_outDir)..createSync(recursive: true);
    for (final (name, builder, height)
        in <(String, Widget Function(bool), double)>[
          ('conversation', _conversation, 1500),
          ('thread', _thread, 640),
          ('primitives', _primitives, 520),
        ]) {
      for (final width in [390.0, 900.0]) {
        for (final brightness in Brightness.values) {
          for (final rtl in [false, true]) {
            tester.view.physicalSize = Size(width + 40, height + 40);
            tester.view.devicePixelRatio = 1;
            final shot = GlobalKey();
            await tester.pumpWidget(
              _scene(
                brightness,
                rtl,
                width,
                height,
                (r) => Builder(
                  builder: (context) {
                    _Ctx.c = context;
                    return builder(r);
                  },
                ),
                shot,
              ),
            );
            await tester.pumpAndSettle();
            await tester.runAsync(() async {
              final boundary =
                  shot.currentContext!.findRenderObject()!
                      as RenderRepaintBoundary;
              final image = await boundary.toImage(pixelRatio: 2);
              final bytes = await image.toByteData(
                format: ui.ImageByteFormat.png,
              );
              File(
                '${out.path}/flutter-$name-${brightness.name}-${rtl ? 'rtl' : 'ltr'}-${width.toInt()}.png',
              ).writeAsBytesSync(bytes!.buffer.asUint8List());
              image.dispose();
            });
          }
        }
      }
    }
    addTearDown(tester.view.reset);
  }, skip: !_enabled);
}

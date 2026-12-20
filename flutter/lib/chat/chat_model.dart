/// Pure rules of the chat pieces (ChatBubble, MessageList): the Dart twin of
/// `src/chat/chat-model.ts`, tested against its vectors (`test/fixtures/chat.json`, from
/// `tool/generate_chat_fixture.ts`).
library;

import 'package:flutter/widgets.dart' show TextDirection;

/// Where a message sits in a run of consecutive messages from one sender. The tail is drawn on
/// [last] and [single].
enum ChatPosition { single, first, middle, last }

/// Messages from the same sender closer together than this share a group.
const chatGroupGap = Duration(minutes: 5);

/// What the list needs to know about one message.
class ChatMessageMeta {
  const ChatMessageMeta({required this.id, required this.at, this.group});
  final String id;
  final DateTime at;

  /// Sender key. Consecutive messages with the same key group; null never groups.
  final String? group;
}

enum ChatRowKind { day, unread, message }

class ChatRow {
  const ChatRow._(
    this.kind,
    this.key, {
    this.at,
    this.dayKey,
    this.index = -1,
    this.position = ChatPosition.single,
  });
  final ChatRowKind kind;
  final String key;
  final DateTime? at;
  final String? dayKey;
  final int index;
  final ChatPosition position;
}

String _pad(int n) => n.toString().padLeft(2, '0');

/// Local calendar day of a time, `YYYY-MM-DD`.
String chatDayKey(DateTime at) {
  final d = at.toLocal();
  return '${d.year}-${_pad(d.month)}-${_pad(d.day)}';
}

/// 0 today, 1 yesterday, otherwise the whole local days back (negative for the future).
int chatDaysAgo(DateTime at, DateTime now) {
  final a = at.toLocal();
  final b = now.toLocal();
  return DateTime.utc(
    b.year,
    b.month,
    b.day,
  ).difference(DateTime.utc(a.year, a.month, a.day)).inDays;
}

/// Flattens messages (oldest first) into rows: a day header before the first message of each
/// local day, the unread divider before [unreadFromId], and each message with its group position.
List<ChatRow> buildChatRows(
  List<ChatMessageMeta> messages, {
  String? unreadFromId,
  Duration groupGap = chatGroupGap,
}) {
  final rows = <ChatRow>[];
  final joins = List<bool>.filled(messages.length, false);
  var day = '';
  var unreadShown = false;
  final pending =
      <(String, int)>[]; // key → message index, positions are set below
  for (var i = 0; i < messages.length; i++) {
    final m = messages[i];
    final prev = i > 0 ? messages[i - 1] : null;
    final key = chatDayKey(m.at);
    var broke = i == 0;
    if (key != day) {
      day = key;
      rows.add(ChatRow._(ChatRowKind.day, 'day:$key', at: m.at, dayKey: key));
      broke = true;
    }
    if (!unreadShown && unreadFromId != null && m.id == unreadFromId) {
      unreadShown = true;
      rows.add(const ChatRow._(ChatRowKind.unread, 'unread'));
      broke = true;
    }
    joins[i] =
        !broke &&
        m.group != null &&
        prev?.group == m.group &&
        m.at.difference(prev!.at) <= groupGap;
    pending.add(('m:${m.id}', i));
    rows.add(ChatRow._(ChatRowKind.message, 'm:${m.id}', index: i));
  }
  return [
    for (final row in rows)
      if (row.kind != ChatRowKind.message)
        row
      else
        ChatRow._(
          ChatRowKind.message,
          row.key,
          index: row.index,
          position: () {
            final joinsPrev = joins[row.index];
            final joinsNext =
                row.index + 1 < joins.length && joins[row.index + 1];
            return joinsPrev
                ? (joinsNext ? ChatPosition.middle : ChatPosition.last)
                : (joinsNext ? ChatPosition.first : ChatPosition.single);
          }(),
        ),
  ];
}

/// Within this distance (px) of the end the list counts as at the bottom.
const chatBottomSlack = 40.0;

/// Within this distance (px) of the top the next page of older messages is requested.
const chatOlderReach = 320.0;

/// Count of messages appended after [lastSeenId]; 0 when the id is unknown.
int chatNewCount(List<String> ids, String? lastSeenId) {
  if (lastSeenId == null) return 0;
  final at = ids.lastIndexOf(lastSeenId);
  return at < 0 ? 0 : ids.length - 1 - at;
}

/// The direction the first strong character of [text] gives (what `dir="auto"` does); null when
/// it has none.
TextDirection? chatTextDirection(String text) {
  final letter = RegExp(r'\p{L}', unicode: true);
  for (final code in text.runes) {
    if ((code >= 0x0590 && code <= 0x08ff) ||
        (code >= 0xfb1d && code <= 0xfdff) ||
        (code >= 0xfe70 && code <= 0xfeff) ||
        (code >= 0x10800 && code <= 0x10fff) ||
        (code >= 0x1e800 && code <= 0x1efff)) {
      return TextDirection.rtl;
    }
    if (letter.hasMatch(String.fromCharCode(code))) return TextDirection.ltr;
  }
  return null;
}

/// A stretch of a message: plain words, or a web address with where it leads.
typedef ChatTextPart = ({String text, Uri? href});

final _url = RegExp(
  r'(?:https?:\/\/|www\.)[^\s<>"«»“”،؛؟]+',
  caseSensitive: false,
);
final _scheme = RegExp(r'^(?:https?:\/\/|www\.)', caseSensitive: false);

/// Splits a message at its web addresses (`https://…`, `http://…`, `www.…`). Punctuation that ends
/// the sentence, in any script, stays outside the address.
List<ChatTextPart> chatTextParts(String text) {
  final parts = <ChatTextPart>[];
  var end = 0;
  for (final match in _url.allMatches(text)) {
    var url = match[0]!.replaceFirst(RegExp(r"[.,;:!?'*_]+$"), '');
    if (RegExp(r'[)\]]$').hasMatch(url) && !RegExp(r'[([]').hasMatch(url)) {
      url = url.replaceFirst(RegExp(r"[)\].,;:!?'*_]+$"), '');
    }
    if (!RegExp(r'\w\.?\w').hasMatch(url.replaceFirst(_scheme, ''))) continue;
    final href = Uri.tryParse(
      url.toLowerCase().startsWith('http') ? url : 'https://$url',
    );
    if (href == null) continue;
    if (match.start > end) {
      parts.add((text: text.substring(end, match.start), href: null));
    }
    parts.add((text: url, href: href));
    end = match.start + url.length;
  }
  if (end < text.length) parts.add((text: text.substring(end), href: null));
  return parts;
}

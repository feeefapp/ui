import 'dart:convert';
import 'dart:io';

import 'package:feeef_ui/chat/chat_model.dart';
import 'package:feeef_ui/primitives/avatar_model.dart';
import 'package:flutter/widgets.dart' show TextDirection;
import 'package:flutter_test/flutter_test.dart';

DateTime _time(List<dynamic> t) =>
    DateTime(t[0] as int, t[1] as int, t[2] as int, t[3] as int, t[4] as int);

void main() {
  final fixture = jsonDecode(
    File('test/fixtures/chat.json').readAsStringSync(),
  ) as Map<String, dynamic>;

  test('rows, day headers, divider and positions match the web kit', () {
    for (final s in fixture['rows'] as List) {
      final rows = buildChatRows([
        for (final m in s['messages'] as List)
          ChatMessageMeta(
            id: m['id'] as String,
            at: _time(m['time'] as List),
            group: m['group'] as String?,
          ),
      ], unreadFromId: s['unreadFromId'] as String?);
      final expected = s['expected'] as List;
      expect(rows.length, expected.length, reason: s['name'] as String);
      for (var i = 0; i < rows.length; i++) {
        final e = expected[i] as Map<String, dynamic>;
        expect(rows[i].kind.name, e['kind'], reason: '${s['name']} #$i');
        expect(rows[i].key, e['key'], reason: '${s['name']} #$i');
        if (e['kind'] == 'message') {
          expect(rows[i].index, e['index']);
          expect(
            rows[i].position.name,
            e['position'],
            reason: '${s['name']} #$i',
          );
        }
        if (e['kind'] == 'day') expect(rows[i].dayKey, e['dayKey']);
      }
    }
  });

  test('day keys, days ago, new count and text direction match', () {
    for (final d in fixture['dayKeys'] as List) {
      expect(chatDayKey(_time(d['time'] as List)), d['key']);
    }
    for (final d in fixture['daysAgo'] as List) {
      expect(
        chatDaysAgo(_time(d['at'] as List), _time(d['now'] as List)),
        d['ago'],
      );
    }
    for (final d in fixture['newCount'] as List) {
      expect(
        chatNewCount((d['ids'] as List).cast<String>(), d['seen'] as String),
        d['count'],
      );
    }
    for (final d in fixture['directions'] as List) {
      final dir = chatTextDirection(d['text'] as String);
      expect(
        dir == null ? null : (dir == TextDirection.rtl ? 'rtl' : 'ltr'),
        d['dir'],
        reason: d['text'] as String,
      );
    }
  });

  test('avatar initials and tones match', () {
    for (final a in fixture['avatars'] as List) {
      expect(
        avatarInitials(a['name'] as String),
        a['initials'],
        reason: a['name'] as String,
      );
      expect(
        avatarTone(a['name'] as String).name,
        a['tone'],
        reason: a['name'] as String,
      );
    }
    expect(avatarTone(null), AvatarTone.neutral);
    expect(avatarInitials(null), '?');
  });

  test('web addresses are cut out of a message', () {
    for (final v in (fixture['parts'] as List).cast<Map<String, dynamic>>()) {
      expect([
        for (final p in chatTextParts(v['text'] as String))
          [p.text, p.href?.toString()],
      ], v['parts']);
    }
  });

  test('a run of 5000 builds its rows quickly', () {
    final base = DateTime(2026, 12, 10, 9);
    final sw = Stopwatch()..start();
    final rows = buildChatRows([
      for (var i = 0; i < 5000; i++)
        ChatMessageMeta(
          id: '$i',
          at: base.add(Duration(seconds: i)),
          group: 'a',
        ),
    ]);
    expect(rows.where((r) => r.kind == ChatRowKind.message).length, 5000);
    expect(sw.elapsedMilliseconds, lessThan(1500));
  });
}

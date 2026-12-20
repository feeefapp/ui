/**
 * Writes flutter/test/fixtures/chat.json: vectors of the chat model and the avatar rules from the
 * web kit, which the Dart twin must reproduce (test/chat_model_test.dart).
 * Run from ui/: npx tsx flutter/tool/generate_chat_fixture.ts
 */
import { writeFileSync } from 'node:fs'
import { buildChatRows, chatDayKey, chatDaysAgo, chatNewCount, chatTextDirection, chatTextParts } from '../../src/chat/chat-model'
import { avatarInitials, avatarTone } from '../../src/primitives/avatar-model'

type Time = [number, number, number, number, number] // y, m, d, h, min (local)
const ms = ([y, m, d, h, min]: Time) => new Date(y, m - 1, d, h, min).getTime()
const t = (d: number, h: number, min = 0): Time => [2026, 12, d, h, min]

const scenarios: { name: string; messages: [string, Time, string | null][]; unreadFromId?: string }[] = [
  { name: 'run', messages: [['1', t(10, 9), 'a'], ['2', t(10, 9, 1), 'a'], ['3', t(10, 9, 2), 'a'], ['4', t(10, 9, 3), 'b']] },
  { name: 'gap', messages: [['1', t(10, 9), 'a'], ['2', t(10, 9, 5), 'a'], ['3', t(10, 9, 11), 'a']] },
  { name: 'days', messages: [['1', t(10, 23, 59), 'a'], ['2', t(11, 0, 1), 'a'], ['3', t(11, 0, 2), 'a']] },
  { name: 'unread', messages: [['1', t(10, 9), 'a'], ['2', t(10, 9, 1), 'a'], ['3', t(10, 9, 2), 'a']], unreadFromId: '2' },
  { name: 'null-groups', messages: [['1', t(10, 9), null], ['2', t(10, 9, 1), null]] },
]

const out = {
  rows: scenarios.map((s) => ({
    name: s.name,
    unreadFromId: s.unreadFromId ?? null,
    messages: s.messages.map(([id, time, group]) => ({ id, time, group })),
    expected: buildChatRows(
      s.messages.map(([id, time, group]) => ({ id, at: ms(time), group })),
      { unreadFromId: s.unreadFromId }
    ).map((r) => (r.kind === 'message' ? { kind: r.kind, key: r.key, index: r.index, position: r.position } : r.kind === 'day' ? { kind: r.kind, key: r.key, dayKey: r.dayKey } : { kind: r.kind, key: r.key })),
  })),
  dayKeys: ([t(1, 0, 5), t(31, 23, 59)] as Time[]).map((time) => ({ time, key: chatDayKey(ms(time)) })),
  daysAgo: ([[t(10, 1), t(11, 23)], [t(11, 1), t(11, 23)], [t(1, 12), t(11, 12)]] as [Time, Time][]).map(([a, b]) => ({ at: a, now: b, ago: chatDaysAgo(ms(a), ms(b)) })),
  newCount: [[['a', 'b', 'c', 'd'], 'b'], [['a', 'b'], 'b'], [['a', 'b'], 'gone']].map(([ids, seen]) => ({ ids, seen, count: chatNewCount(ids as string[], seen as string) })),
  directions: ['مرحبا hello', '12 مرحبا', 'Bonjour مرحبا', '123 ?', ''].map((text) => ({ text, dir: chatTextDirection(text) })),
  parts: ['a https://api.feeef.org/c/abc~.x_-9.', 'أكّد من هنا: https://a.co/c/x1، شكرا', '(www.feeef.org/a) http://x.io/a_(b)', 'https://a.co\nhttps://b.co?q=1&r=2', 'no link, http:// www. feeef.org', ''].map((text) => ({ text, parts: chatTextParts(text).map((p) => [p.text, p.href ?? null]) })),
  avatars: ['Sara Ben Ali', '  mohamed ', 'محمد أمين', '', 'Yacine', 'Lina', 'Amine Kaci', 'Émilie Dupont'].map((name) => ({
    name,
    initials: avatarInitials(name),
    tone: avatarTone(name),
  })),
}
writeFileSync(new URL('../test/fixtures/chat.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log('wrote chat.json')

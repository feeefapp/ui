import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CHAT_GROUP_GAP_MS,
  buildChatRows,
  chatAtBottom,
  chatDayKey,
  chatDaysAgo,
  chatNewCount,
  chatOffsets,
  chatRowAt,
  chatTextDirection, chatTextParts,
  chatWindow,
} from '../src/chat/chat-model'
import { avatarInitials, avatarTone } from '../src/primitives/avatar-model'

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime()
const msg = (id: string, time: number, group: string | null = 'a') => ({ id, at: time, group })
const positions = (rows: ReturnType<typeof buildChatRows>) =>
  rows.flatMap((r) => (r.kind === 'message' ? [r.position] : []))

test('a run gets first, middle and last; a lone message is single', () => {
  const rows = buildChatRows([msg('1', at(10, 9)), msg('2', at(10, 9, 1)), msg('3', at(10, 9, 2)), msg('4', at(10, 9, 3), 'b')])
  assert.deepEqual(positions(rows), ['first', 'middle', 'last', 'single'])
})

test('a run breaks after the gap, at a day and at the unread divider', () => {
  const gap = CHAT_GROUP_GAP_MS / 60000
  assert.deepEqual(positions(buildChatRows([msg('1', at(10, 9)), msg('2', at(10, 9, gap))])), ['first', 'last'])
  assert.deepEqual(positions(buildChatRows([msg('1', at(10, 9)), msg('2', at(10, 9, gap + 1))])), ['single', 'single'])
  assert.deepEqual(positions(buildChatRows([msg('1', at(10, 23, 59)), msg('2', at(11, 0, 1))])), ['single', 'single'])
  const rows = buildChatRows([msg('1', at(10, 9)), msg('2', at(10, 9, 1))], { unreadFromId: '2' })
  assert.deepEqual(rows.map((r) => r.kind), ['day', 'message', 'unread', 'message'])
  assert.deepEqual(positions(rows), ['single', 'single'])
})

test('null groups never join (notes and activity lines)', () => {
  assert.deepEqual(positions(buildChatRows([msg('1', at(10, 9), null), msg('2', at(10, 9, 1), null)])), ['single', 'single'])
})

test('one day header per local day', () => {
  const rows = buildChatRows([msg('1', at(10, 9)), msg('2', at(10, 10)), msg('3', at(11, 9))])
  assert.deepEqual(rows.filter((r) => r.kind === 'day').map((r) => (r.kind === 'day' ? r.dayKey : '')), ['2026-12-10', '2026-12-11'])
  assert.equal(chatDayKey(at(1, 0, 5)), '2026-12-01')
  assert.equal(chatDaysAgo(at(10, 1), at(11, 23)), 1)
  assert.equal(chatDaysAgo(at(11, 1), at(11, 23)), 0)
})

test('windowing finds the visible rows with overscan, and stays inside the rows', () => {
  const offsets = chatOffsets(Array.from({ length: 1000 }, () => 50))
  assert.equal(chatRowAt(offsets, 0), 0)
  assert.equal(chatRowAt(offsets, 49.9), 0)
  assert.equal(chatRowAt(offsets, 50), 1)
  assert.equal(chatRowAt(offsets, 1e9), 999)
  assert.deepEqual(chatWindow(offsets, 10_000, 500, 100), { start: 198, end: 213 })
  assert.deepEqual(chatWindow(offsets, -400, 500, 0), { start: 0, end: 3 })
  assert.deepEqual(chatWindow([0], 0, 500, 100), { start: 0, end: 0 })
  const big = buildChatRows(Array.from({ length: 5000 }, (_, i) => msg(String(i), at(10, 0) + i * 1000)))
  assert.equal(big.filter((r) => r.kind === 'message').length, 5000)
})

test('bottom detection and new-message counting', () => {
  assert.equal(chatAtBottom(960, 500, 1500), true)
  assert.equal(chatAtBottom(900, 500, 1500), false)
  assert.equal(chatNewCount(['a', 'b', 'c', 'd'], 'b'), 2)
  assert.equal(chatNewCount(['a', 'b'], 'b'), 0)
  assert.equal(chatNewCount(['a', 'b'], 'gone'), 0)
})

test('text direction follows the first strong character', () => {
  assert.equal(chatTextDirection('مرحبا hello'), 'rtl')
  assert.equal(chatTextDirection('12 مرحبا'), 'rtl')
  assert.equal(chatTextDirection('Bonjour مرحبا'), 'ltr')
  assert.equal(chatTextDirection('123 ?'), null)
})

test('avatar initials and tones are stable', () => {
  assert.equal(avatarInitials('Sara Ben Ali'), 'SB')
  assert.equal(avatarInitials('  mohamed '), 'M')
  assert.equal(avatarInitials('محمد أمين'), 'مأ')
  assert.equal(avatarInitials(''), '?')
  assert.equal(avatarTone('Sara'), avatarTone(' sara '))
  assert.equal(avatarTone(''), 'neutral')
})

test('web addresses are cut out of a message, without the punctuation around them', () => {
  const links = (text: string) => chatTextParts(text).filter((p) => p.href).map((p) => p.href)
  assert.deepEqual(links('a https://api.feeef.org/c/abc~.x_-9.'), ['https://api.feeef.org/c/abc~.x_-9'])
  assert.deepEqual(links('أكّد من هنا: https://a.co/c/x1، شكرا'), ['https://a.co/c/x1'])
  assert.deepEqual(links('(www.feeef.org/a) http://x.io/a_(b)'), ['https://www.feeef.org/a', 'http://x.io/a_(b)'])
  assert.deepEqual(links('https://a.co\nhttps://b.co?q=1&r=2'), ['https://a.co', 'https://b.co?q=1&r=2'])
  assert.deepEqual(links('no link, http:// www. feeef.org javascript:alert(1)'), [])
  for (const text of ['a https://api.feeef.org/c/abc~.x_-9.', 'أكّد من هنا: https://a.co/c/x1، شكرا', '(www.feeef.org/a) http://x.io/a_(b)', 'https://a.co\nhttps://b.co?q=1&r=2', 'no link, http:// www. feeef.org', '']) assert.equal(chatTextParts(text).map((p) => p.text).join(''), text)
})

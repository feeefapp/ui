/**
 * Pure rules of the chat pieces (ChatBubble, MessageList), shared with the Flutter twin
 * (`flutter/lib/chat/chat_model.dart`, vectors in `flutter/test/fixtures/chat.json` from
 * `flutter/tool/generate_chat_fixture.ts`). No DOM, no React: tested in `tests/chat.test.ts`.
 */

/** Where a message sits in a run of consecutive messages from one sender. The tail is drawn on `last` and `single`. */
export type ChatPosition = 'single' | 'first' | 'middle' | 'last'

/** Messages from the same sender closer together than this share a group (ms). */
export const CHAT_GROUP_GAP_MS = 5 * 60 * 1000

/** What the list needs to know about one message. */
export interface ChatMessageMeta {
  id: string
  /** Epoch milliseconds. */
  at: number
  /** Sender key. Consecutive messages with the same key group; null never groups (notes, activity lines). */
  group: string | null
}

export type ChatRow =
  | { kind: 'day'; key: string; at: number; dayKey: string }
  | { kind: 'unread'; key: string }
  | { kind: 'message'; key: string; index: number; position: ChatPosition }

/** Local calendar day of a time, `YYYY-MM-DD`: the key day headers group by. */
export function chatDayKey(at: number): string {
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** `0` today, `1` yesterday, otherwise the number of whole local days back (negative for the future). */
export function chatDaysAgo(at: number, now: number): number {
  const a = new Date(at)
  const b = new Date(now)
  const dayA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const dayB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((dayB - dayA) / 86_400_000)
}

/**
 * Flattens messages (oldest first) into rows: a day header before the first message of each local
 * day, the unread divider before `unreadFromId`, and each message with its group position. A group
 * breaks at a day header, at the divider, after `groupGapMs` and wherever `group` is null or changes.
 */
export function buildChatRows(
  messages: readonly ChatMessageMeta[],
  options: { unreadFromId?: string | null; groupGapMs?: number } = {}
): ChatRow[] {
  const gap = options.groupGapMs ?? CHAT_GROUP_GAP_MS
  const rows: ChatRow[] = []
  const joins: boolean[] = [] // joins[i]: message i continues the group of message i - 1
  let day = ''
  let unreadShown = false
  messages.forEach((m, i) => {
    const prev = messages[i - 1]
    const key = chatDayKey(m.at)
    let broke = i === 0
    if (key !== day) {
      day = key
      rows.push({ kind: 'day', key: `day:${key}`, at: m.at, dayKey: key })
      broke = true
    }
    if (!unreadShown && options.unreadFromId != null && m.id === options.unreadFromId) {
      unreadShown = true
      rows.push({ kind: 'unread', key: 'unread' })
      broke = true
    }
    joins[i] = !broke && m.group != null && prev?.group === m.group && m.at - prev.at <= gap
    rows.push({ kind: 'message', key: `m:${m.id}`, index: i, position: 'single' })
  })
  for (const row of rows) {
    if (row.kind !== 'message') continue
    const joinsPrev = joins[row.index]!
    const joinsNext = joins[row.index + 1] === true
    row.position = joinsPrev ? (joinsNext ? 'middle' : 'last') : joinsNext ? 'first' : 'single'
  }
  return rows
}

/** `offsets[i]` is the top of row i; `offsets[rows]` the total height. */
export function chatOffsets(heights: readonly number[]): number[] {
  const offsets = new Array<number>(heights.length + 1)
  offsets[0] = 0
  for (let i = 0; i < heights.length; i++) offsets[i + 1] = offsets[i]! + heights[i]!
  return offsets
}

/** Index of the row containing `y` (binary search; clamped to the rows). */
export function chatRowAt(offsets: readonly number[], y: number): number {
  const rows = offsets.length - 1
  if (rows <= 0) return 0
  let lo = 0
  let hi = rows - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (offsets[mid]! <= y) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** The rows to build for a viewport (`top`, `height`), `overscan` px above and below; end exclusive. */
export function chatWindow(
  offsets: readonly number[],
  top: number,
  height: number,
  overscan: number
): { start: number; end: number } {
  const rows = offsets.length - 1
  if (rows <= 0) return { start: 0, end: 0 }
  const start = chatRowAt(offsets, Math.max(0, top - overscan))
  let end = chatRowAt(offsets, top + height + overscan) + 1
  end = Math.min(rows, Math.max(end, start + 1))
  return { start, end }
}

/** Within this distance (px) of the end the list counts as at the bottom. */
export const CHAT_BOTTOM_SLACK = 40

export function chatAtBottom(scrollTop: number, viewport: number, content: number): boolean {
  return content - (scrollTop + viewport) <= CHAT_BOTTOM_SLACK
}

/** Within this distance (px) of the top the next page of older messages is requested. */
export const CHAT_OLDER_REACH = 320

/** Count of messages appended after `lastSeenId` (new at the bottom); all when the id is gone. */
export function chatNewCount(ids: readonly string[], lastSeenId: string | null): number {
  if (lastSeenId == null) return 0
  const at = ids.lastIndexOf(lastSeenId)
  return at < 0 ? 0 : ids.length - 1 - at
}

/** Direction the first strong character of `text` gives (what `dir="auto"` does); null when it has none. */
export function chatTextDirection(text: string): 'rtl' | 'ltr' | null {
  for (const char of text) {
    const code = char.codePointAt(0)!
    if (
      (code >= 0x0590 && code <= 0x08ff) ||
      (code >= 0xfb1d && code <= 0xfdff) ||
      (code >= 0xfe70 && code <= 0xfeff) ||
      (code >= 0x10800 && code <= 0x10fff) ||
      (code >= 0x1e800 && code <= 0x1efff)
    )
      return 'rtl'
    if (/\p{L}/u.test(char)) return 'ltr'
  }
  return null
}

/** A stretch of a message: plain words, or a web address with where it leads. */
export interface ChatTextPart {
  text: string
  href?: string
}

/**
 * Splits a message at its web addresses (`https://…`, `http://…`, `www.…`). Punctuation that ends
 * the sentence, in any script, stays outside the address.
 */
export function chatTextParts(text: string): ChatTextPart[] {
  const parts: ChatTextPart[] = []
  let end = 0
  for (const match of text.matchAll(/(?:https?:\/\/|www\.)[^\s<>"«»“”،؛؟]+/gi)) {
    let url = match[0].replace(/[.,;:!?'*_]+$/, '')
    if (/[)\]]$/.test(url) && !/[([]/.test(url)) url = url.replace(/[)\].,;:!?'*_]+$/, '')
    if (!/\w\.?\w/.test(url.replace(/^(?:https?:\/\/|www\.)/i, ''))) continue
    if (match.index > end) parts.push({ text: text.slice(end, match.index) })
    parts.push({ text: url, href: /^http/i.test(url) ? url : `https://${url}` })
    end = match.index + url.length
  }
  if (end < text.length) parts.push({ text: text.slice(end) })
  return parts
}

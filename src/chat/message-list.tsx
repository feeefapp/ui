'use client'

import * as React from 'react'
import { F7ArrowDown } from '../icons'
import { useI18n } from '../i18n'
import type { Translate } from '../i18n-core'
import { Button } from '../primitives/button'
import { ScrollArea } from '../scroll'
import { cn } from '../utils'
import type { ChatDirection } from './chat-bubble'
import {
  CHAT_OLDER_REACH,
  buildChatRows,
  chatAtBottom,
  chatDaysAgo,
  chatNewCount,
  chatOffsets,
  chatRowAt,
  chatWindow,
  type ChatPosition,
  type ChatRow,
} from './chat-model'
import './chat.css'

/** What `renderMessage` is told about the message it draws. */
export interface MessageContext {
  /** Place in its run of messages from one sender; pass it to `ChatBubble position`. */
  position: ChatPosition
  /** Index in `messages`. */
  index: number
}

/** Controls a `MessageList` from code (pass a `ref`). */
export interface MessageListHandle {
  /** Scrolls to the newest message and keeps following new ones. */
  scrollToBottom: (behavior?: 'auto' | 'smooth') => void
  /** Scrolls the message with this id near the top. */
  scrollToMessage: (id: string) => void
}

export type MessageListProps<T> = {
  /** The loaded messages, oldest first. Add newer ones at the end and older ones at the start. */
  messages: readonly T[]
  /** Stable unique id of a message. */
  getId: (message: T) => string
  /** When it was sent, in epoch milliseconds: gives the day headers and the grouping. */
  getTime: (message: T) => number
  /** Which side it came from. A new outbound message at the end always scrolls to the bottom; it also groups runs when `getGroup` is missing. */
  getDirection?: (message: T) => ChatDirection
  /** Sender key: neighbours with the same key within five minutes form a run. Return null for notes and activity lines. Default: the direction. */
  getGroup?: (message: T) => string | null
  /** Draws one message, usually a `ChatBubble` with `position` from the context. */
  renderMessage: (message: T, context: MessageContext) => React.ReactNode
  /** The first message the reader has not seen: the unread divider goes above it. */
  unreadFromId?: string | null
  /** Number shown in the divider. Default: the messages from `unreadFromId` on. */
  unreadCount?: number
  /** Text of the divider. Default: the kit's translation of `unreadCount`. */
  unreadLabel?: string
  /** More messages exist before the first one: shows a load row at the top and asks for them when the reader scrolls near it. */
  hasOlder?: boolean
  /** An older page is being fetched. Shows its spinner row; no second request is made. */
  loadingOlder?: boolean
  /** Fetches the next older page. The list keeps the reader's place when it arrives. */
  onLoadOlder?: () => void
  /** The first page is loading: shows placeholder bubbles. */
  loading?: boolean
  /** Shown when there are no messages: usually an `EmptyState`. */
  empty?: React.ReactNode
  /** Chrome floating over the top edge (the contact's bar): messages scroll under it, and its height is reserved above the oldest one. */
  top?: React.ReactNode
  /** Chrome floating over the bottom edge (the reply box), as wide as the conversation. Reserved the same way under the newest message. */
  bottom?: React.ReactNode
  /** Day header text. Default: Today, Yesterday, then "10 December" in the active language. */
  formatDay?: (at: number) => string
  /** Text of the jump button when messages arrived while reading older ones. Default: the kit's "{count} new messages". */
  newMessagesLabel?: (count: number) => string
  /** Accessible name of the jump button when nothing new arrived. */
  jumpLabel?: string
  /** Label of the load-older button. */
  loadOlderLabel?: string
  /** Text of the loading-older row. */
  loadingOlderLabel?: string
  /** Accessible name of the message log. */
  label?: string
  /** Tells whether the reader is at the newest message. */
  onAtBottomChange?: (atBottom: boolean) => void
  /** Height guess in px for a message not yet drawn. Default 64. */
  estimateHeight?: (message: T) => number
  /** The widest the conversation gets, in px: on a wide screen it stays a centred column, so both sides of it are read
   * together. The scroll view keeps the full width, so a row may paint to its edges. Default 760. */
  contentWidth?: number
  className?: string
  ref?: React.Ref<MessageListHandle>
}

type Row = ChatRow | { kind: 'older'; key: string }

const OVERSCAN = 900
const ESTIMATE = { day: 44, unread: 44, older: 44, message: 64 }
const SKELETON = [
  ['inbound', '58%', 44],
  ['inbound', '36%', 30],
  ['outbound', '52%', 62],
  ['inbound', '66%', 78],
  ['outbound', '30%', 30],
  ['outbound', '44%', 44],
] as const

function defaultDay(at: number, t: Translate): string {
  const ago = chatDaysAgo(at, Date.now())
  if (ago === 0) return t('lab.chat.today')
  if (ago === 1) return t('lab.chat.yesterday')
  const date = new Date(at)
  const params = { day: date.getDate(), month: t(`lab.chat.month.${date.getMonth() + 1}`), year: date.getFullYear() }
  return date.getFullYear() === new Date().getFullYear() ? t('lab.chat.date', params) : t('lab.chat.dateYear', params)
}

/**
 * A conversation's messages: day headers, an unread divider, runs of messages from one sender, older
 * pages loaded at the top without moving what the reader is looking at, and a jump button when new
 * messages arrive while reading older ones. It follows new messages only while the reader is at the
 * bottom. Rows are drawn only near the viewport (heights are measured, so images and wrapped text
 * are exact), so thousands of messages stay fast. The log is a live region: screen readers hear
 * additions.
 */
export function MessageList<T>(props: MessageListProps<T>) {
  const {
    messages,
    getId,
    getTime,
    getDirection,
    getGroup,
    renderMessage,
    unreadFromId,
    unreadCount,
    contentWidth = 760,
    unreadLabel,
    hasOlder,
    loadingOlder,
    onLoadOlder,
    loading,
    empty,
    top,
    bottom,
    formatDay,
    newMessagesLabel,
    jumpLabel,
    loadOlderLabel,
    loadingOlderLabel,
    label,
    estimateHeight,
    className,
    ref,
  } = props
  const { t } = useI18n()
  const scroller = React.useRef<HTMLDivElement>(null)
  const heights = React.useRef(new Map<string, number>())
  const nodes = React.useRef(new Map<string, HTMLElement>())
  const [, bump] = React.useReducer((n: number) => n + 1, 0)
  const [view, setView] = React.useState({ top: 0, height: 0, padTop: 0, padBottom: 0 })
  const [atBottom, setAtBottom] = React.useState(true)
  const [far, setFar] = React.useState(false)
  const [newCount, setNewCount] = React.useState(0)
  const stick = React.useRef(true)
  const anchor = React.useRef<{ key: string; top: number } | null>(null)
  const lastSeen = React.useRef<string | null>(null)
  const requested = React.useRef(false)
  const frame = React.useRef(0)
  const live = React.useRef(props)
  live.current = props

  const showOlder = Boolean(hasOlder || loadingOlder)
  const rows = React.useMemo<Row[]>(() => {
    const metas = messages.map((m) => ({
      id: getId(m),
      at: getTime(m),
      group: getGroup ? getGroup(m) : getDirection ? getDirection(m) : null,
    }))
    const built = buildChatRows(metas, { unreadFromId })
    return showOlder ? [{ kind: 'older', key: 'older' }, ...built] : built
    // The accessors are read through `live` on later renders; the data decides the rows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, unreadFromId, showOlder])

  const estimate = (row: Row): number =>
    row.kind === 'message'
      ? (estimateHeight?.(messages[row.index]!) ?? ESTIMATE.message)
      : ESTIMATE[row.kind]
  const sizes = rows.map((row) => heights.current.get(row.key) ?? estimate(row))
  const offsets = chatOffsets(sizes)
  const total = offsets[rows.length]!
  const topPad = Math.max(0, view.height - view.padTop - view.padBottom - total)
  const innerTop = stick.current
    ? total + view.padBottom - view.height
    : view.top - view.padTop - topPad
  const range = chatWindow(offsets, innerTop, view.height, OVERSCAN)

  const latest = React.useRef({ rows, offsets, topPad, view, messages })
  latest.current = { rows, offsets, topPad, view, messages }

  // Viewport size and the content padding it adds around the rows.
  React.useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const content = el.firstElementChild!
    const measure = () => {
      const pad = getComputedStyle(content)
      const next = {
        height: el.clientHeight,
        padTop: parseFloat(pad.paddingTop) || 0,
        padBottom: parseFloat(pad.paddingBottom) || 0,
      }
      setView((v) =>
        v.height === next.height && v.padTop === next.padTop && v.padBottom === next.padBottom ? v : { ...v, ...next }
      )
    }
    measure()
    // The padding follows the floats (a reply box grows as it is typed in). No event tells it, but it
    // always moves one of the content's two boxes, and an observer watches one box only.
    const observer = new ResizeObserver(measure)
    const border = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(content)
    border.observe(content, { box: 'border-box' })
    return () => {
      observer.disconnect()
      border.disconnect()
    }
  }, [])

  // Row heights: measured on every commit before paint, and again when a row resizes (an image loads).
  const observer = React.useRef<ResizeObserver | null>(null)
  const pending = React.useRef(false)
  const getObserver = () =>
    (observer.current ??= new ResizeObserver((entries) => {
      let changed = false
      for (const entry of entries) {
        const key = (entry.target as HTMLElement).dataset.key
        if (!key) continue
        const h = entry.target.getBoundingClientRect().height
        if (Math.abs((heights.current.get(key) ?? -1) - h) > 0.5) {
          heights.current.set(key, h)
          changed = true
        }
      }
      if (changed && !pending.current) {
        pending.current = true
        requestAnimationFrame(() => {
          pending.current = false
          bump()
        })
      }
    }))
  React.useEffect(() => () => observer.current?.disconnect(), [])
  const rowRef = (key: string) => (node: HTMLElement | null) => {
    if (!node) return
    nodes.current.set(key, node)
    getObserver().observe(node)
    return () => {
      nodes.current.delete(key)
      observer.current?.unobserve(node)
    }
  }

  React.useLayoutEffect(() => {
    let changed = false
    for (const [key, node] of nodes.current) {
      const h = node.getBoundingClientRect().height
      if (Math.abs((heights.current.get(key) ?? -1) - h) > 0.5) {
        heights.current.set(key, h)
        changed = true
      }
    }
    if (changed) {
      bump()
      return
    }
    const el = scroller.current
    if (!el) return
    if (stick.current) {
      const target = el.scrollHeight - el.clientHeight
      if (Math.abs(el.scrollTop - target) > 0.5) el.scrollTop = target
    } else if (anchor.current) {
      const { rows: current, offsets: at, topPad: pad, view: v } = latest.current
      const index = current.findIndex((row) => row.key === anchor.current!.key)
      if (index >= 0) {
        const target = at[index]! + v.padTop + pad - anchor.current.top
        if (Math.abs(el.scrollTop - target) > 0.5) el.scrollTop = target
      }
    }
  })

  // Scrolling: follow at the bottom, remember what the reader looks at, ask for older pages.
  React.useEffect(() => {
    const el = scroller.current
    if (!el) return
    const onScroll = () => {
      const { rows: current, offsets: at, topPad: pad, view: v, messages: list } = latest.current
      const bottom = chatAtBottom(el.scrollTop, el.clientHeight, el.scrollHeight)
      stick.current = bottom
      if (!bottom) {
        let i = chatRowAt(at, el.scrollTop - v.padTop - pad)
        while (i < current.length - 1 && current[i]!.kind !== 'message') i++
        const row = current[i]
        anchor.current = row ? { key: row.key, top: at[i]! + v.padTop + pad - el.scrollTop } : null
      } else {
        anchor.current = null
      }
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => setView((old) => ({ ...old, top: el.scrollTop })))
      setAtBottom((was) => {
        if (was !== bottom) live.current.onAtBottomChange?.(bottom)
        return bottom
      })
      setFar(el.scrollHeight - el.scrollTop - el.clientHeight > el.clientHeight * 1.5)
      if (bottom) {
        const last = list[list.length - 1]
        lastSeen.current = last === undefined ? null : live.current.getId(last)
        setNewCount(0)
      }
      const p = live.current
      if (el.scrollTop < CHAT_OLDER_REACH && p.hasOlder && !p.loadingOlder && !requested.current && p.onLoadOlder) {
        requested.current = true
        p.onLoadOlder()
      }
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame.current)
    }
  }, [])

  // A finished (or failed) older request, or a new first message, allows the next request.
  const firstId = messages.length ? getId(messages[0]!) : null
  React.useEffect(() => {
    if (!loadingOlder) requested.current = false
  }, [firstId, loadingOlder, hasOlder])

  // New messages: follow them at the bottom (or when I sent one), otherwise count them for the jump button.
  const lastMessage = messages.length ? messages[messages.length - 1]! : undefined
  const lastId = lastMessage === undefined ? null : getId(lastMessage)
  React.useLayoutEffect(() => {
    if (lastId === null) return
    if (lastSeen.current === null || lastSeen.current === lastId) {
      lastSeen.current = lastId
      return
    }
    const mine = getDirection?.(lastMessage!) === 'outbound'
    if (stick.current || mine) {
      stick.current = true
      anchor.current = null
      lastSeen.current = lastId
      setNewCount(0)
      bump()
    } else {
      setNewCount(chatNewCount(messages.map(getId), lastSeen.current))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId])

  React.useImperativeHandle(
    ref,
    () => ({
      scrollToBottom: (behavior = 'smooth') => {
        const el = scroller.current
        if (!el) return
        stick.current = true
        anchor.current = null
        el.scrollTo({ top: el.scrollHeight, behavior })
        bump()
      },
      scrollToMessage: (id) => {
        const el = scroller.current
        const { rows: current, offsets: at, topPad: pad } = latest.current
        const index = current.findIndex((row) => row.key === `m:${id}`)
        if (!el || index < 0) return
        stick.current = false
        el.scrollTo({ top: at[index]! + pad - 4, behavior: 'smooth' })
      },
    }),
    []
  )

  const unread = unreadCount ?? (unreadFromId ? messages.length - Math.max(0, messages.findIndex((m) => getId(m) === unreadFromId)) : 0)
  const rowContent = (row: Row): React.ReactNode => {
    switch (row.kind) {
      case 'day':
        return (
          <div className="lab-message-list-day">
            <span>{(formatDay ?? ((at: number) => defaultDay(at, t)))(row.at)}</span>
          </div>
        )
      case 'unread':
        return (
          <div className="lab-message-list-unread" role="separator">
            <span>{unreadLabel ?? t('lab.chat.unread', { count: unread })}</span>
          </div>
        )
      case 'older':
        return (
          <div className="lab-message-list-older">
            {loadingOlder ? (
              <span>{loadingOlderLabel ?? t('lab.chat.loadingOlder')}</span>
            ) : (
              <Button variant="text" controlSize="small" onClick={() => onLoadOlder?.()}>
                {loadOlderLabel ?? t('lab.chat.loadOlder')}
              </Button>
            )}
          </div>
        )
      case 'message':
        return renderMessage(messages[row.index]!, { position: row.position, index: row.index })
    }
  }

  const showJump = !atBottom && (newCount > 0 || far)
  const jumpText = newCount > 0 ? (newMessagesLabel ?? ((count: number) => t('lab.chat.newMessages', { count })))(newCount) : null

  return (
    <div className={cn('lab-message-list', className)} style={{ '--lab-message-list-width': `${contentWidth}px` } as React.CSSProperties}>
      <ScrollArea
        ref={scroller}
        label={label ?? t('lab.chat.messages')}
        top={top}
        bottom={bottom}
        gradient={Boolean(top || bottom)}
        contentPadding={12}
        viewportProps={{
          role: 'log',
          'aria-label': label ?? t('lab.chat.messages'),
          'aria-live': 'polite',
          'aria-relevant': 'additions',
          'aria-busy': loading || undefined,
        }}
      >
        {messages.length === 0 && !loading && empty != null ? (
          <div className="lab-message-list-state" style={{ minBlockSize: Math.max(0, view.height - view.padTop - view.padBottom) }}>
            {empty}
          </div>
        ) : loading && messages.length === 0 ? (
          <div className="lab-message-list-skeleton" aria-hidden="true">
            {SKELETON.map(([side, width, h], i) => (
              <div key={i} className="lab-message-list-skeleton-row" data-direction={side}>
                <span style={{ inlineSize: width, blockSize: h }} />
              </div>
            ))}
          </div>
        ) : (
          <div className="lab-message-list-inner" style={{ blockSize: total + topPad, paddingBlockStart: topPad }}>
            {rows.slice(range.start, range.end).map((row, k) => {
              const i = range.start + k
              return (
                <div
                  key={row.key}
                  ref={rowRef(row.key)}
                  className="lab-message-list-row"
                  data-key={row.key}
                  data-kind={row.kind}
                  style={{ top: offsets[i]! + topPad }}
                >
                  {rowContent(row)}
                </div>
              )
            })}
          </div>
        )}
      </ScrollArea>
      {showJump && (
        <div className="lab-message-list-jump" style={{ insetBlockEnd: view.padBottom }}>
          <Button
            variant="elevated"
            controlSize="small"
            aria-label={jumpText ? undefined : (jumpLabel ?? t('lab.chat.jumpToLatest'))}
            onClick={() => {
              const el = scroller.current
              if (!el) return
              stick.current = true
              anchor.current = null
              el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
              bump()
            }}
          >
            <F7ArrowDown size={14} />
            {jumpText}
          </Button>
        </div>
      )}
    </div>
  )
}

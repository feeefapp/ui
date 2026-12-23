'use client'

import * as React from 'react'
import { F7LockFill } from '../icons'
import { useI18n } from '../i18n'
import { Button } from '../primitives/button'
import { cn } from '../utils'
import { ChatTicks, type ChatStatus } from './chat-ticks'
import type { ChatPosition } from './chat-model'
import { LinkText } from './link-text'
import './chat.css'

/** Which side the message came from: `inbound` from the customer (at the start edge), `outbound` from your team (at the end edge). Both flip in right-to-left. */
export type ChatDirection = 'inbound' | 'outbound'

/** `message` a bubble; `note` an internal note that is never sent to the customer; `system` a centred activity line. */
export type ChatVariant = 'message' | 'note' | 'system'

/**
 * Where a bubble with `media` and no words puts its time and ticks. With words they always end the text, and a message
 * that failed keeps them under, by the error. `under`: on a line under the media. `over`: on a chip in the media's bottom
 * end corner (pictures, videos, stickers). `inside`: where the media itself puts a `ChatMeta` (at the end of a voice
 * note's length, of a file's size).
 */
export type ChatMediaMeta = 'under' | 'over' | 'inside'

const MetaContext = React.createContext<React.ReactNode>(null)

/** The time and ticks of the bubble around it, for media that places them itself (`mediaMeta="inside"`). Nothing when the bubble shows them elsewhere. */
export function ChatMeta() {
  return <>{React.useContext(MetaContext)}</>
}

/** The message a bubble answers, shown inside it. */
export interface ChatQuote {
  /** Who wrote it. */
  author?: string
  /** What it said, cut to two lines. */
  text: string
  /** Jumps to the original. Makes the quote a button. */
  onPress?: () => void
}

export type ChatBubbleProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** Default `inbound`. */
  direction?: ChatDirection
  /** Default `message`. */
  variant?: ChatVariant
  /** Place in a run from one sender; the tail is drawn on `last` and `single`. `MessageList` sets it. Default `single`. */
  position?: ChatPosition
  /** Sender name above the text of the first bubble of a run, or the writer of a note. */
  author?: string
  /** The message text. Reads in its own direction (an Arabic text in a left-to-right app starts at the right); web addresses are links. Ignored when `children` is given. */
  text?: string
  /** Rich body instead of `text`. */
  children?: React.ReactNode
  /** Already formatted time, e.g. "10:42". Always left to right. */
  time?: string
  /** Delivery state, drawn as ticks next to the time. Only on outbound messages. */
  status?: ChatStatus
  /** Spoken name of the status. Default: the kit's translation ("Delivered"). */
  statusLabel?: string
  /** Why a `failed` message did not go out, shown under the bubble. */
  failureReason?: string
  /** Retries a `failed` message. Shows a retry button under the bubble. */
  onRetry?: () => void
  /** Label of the retry button. Default: the kit's translation. */
  retryLabel?: string
  /** The message this one answers. */
  quote?: ChatQuote
  /** Picture, file or voice note above the text: a picture or video (`mediaMeta="over"`) fills the bubble to its edges, the rest is inset in it. */
  media?: React.ReactNode
  /** Where the time and ticks go when `media` is all there is. Default `under`. */
  mediaMeta?: ChatMediaMeta
  /** Reactions, overlapping the bubble's bottom edge at its end. */
  reactions?: React.ReactNode
  /** Buttons under the bubble (quick replies, a call to action), as wide as the bubble. */
  actions?: React.ReactNode
  /** Avatar beside the bubble. Shown on the last bubble of a run; the others keep its space. */
  avatar?: React.ReactNode
  /** Heading of a `note`. Default: the kit's translation ("Internal note"). */
  noteLabel?: string
  /** Spoken reminder that a `note` stays inside the team. Default: the kit's translation. */
  noteHint?: string
}

/**
 * One message of a conversation. Incoming messages sit at the start edge on a soft surface, outgoing
 * ones at the end edge on the accent tint with delivery ticks; consecutive messages from one sender
 * join into a run with a tail on the last. An internal note is a dashed amber card with a lock, so it
 * can never be mistaken for something the customer sees, and a system line is a quiet centred pill.
 * Corners, colours and spacing come from the theme.
 */
export const ChatBubble = React.forwardRef<HTMLDivElement, ChatBubbleProps>(function ChatBubble(
  {
    direction = 'inbound',
    variant = 'message',
    position = 'single',
    author,
    text,
    children,
    time,
    status,
    statusLabel,
    failureReason,
    onRetry,
    retryLabel,
    quote,
    media,
    mediaMeta = 'under',
    reactions,
    actions,
    avatar,
    noteLabel,
    noteHint,
    className,
    ...props
  },
  ref
) {
  const { t } = useI18n()
  const body = children ?? (text != null ? <LinkText text={text} /> : undefined)
  const tail = position === 'last' || position === 'single'
  const showStatus = variant === 'message' && direction === 'outbound' && status != null
  const spoken = statusLabel ?? (status ? t(`lab.chat.status.${status}`) : '')

  if (variant === 'system') {
    return (
      <div
        {...props}
        ref={ref}
        className={cn('lab-chat-row', className)}
        data-variant="system"
        data-position={position}
      >
        <div className="lab-chat-system">
          <span dir="auto">{body}</span>
          {time && <span className="lab-chat-time" dir="ltr">{time}</span>}
        </div>
      </div>
    )
  }

  // Media without words carries the time and ticks itself; a failed one leaves them to the error.
  const carried: ChatMediaMeta = media == null || body != null || status === 'failed' ? 'under' : mediaMeta
  const over = carried === 'over'
  // A picture or a video fills the bubble to its edges, and alone it is the bubble: no colour behind it, no tail.
  const flush = media != null && mediaMeta === 'over' && variant === 'message'
  const bare = flush && body == null && quote == null && status !== 'failed'

  const meta = (time || showStatus) && (
    <span className="lab-chat-meta" data-status={showStatus ? status : undefined}>
      {time && <span className="lab-chat-time" dir="ltr">{time}</span>}
      {showStatus && <ChatTicks status={status} color={over ? '#fff' : undefined} />}
      {showStatus && <span className="lab-sr-only">{spoken}</span>}
    </span>
  )

  const quoteBlock = quote && (
    <QuoteBlock quote={quote} label={quote.author ? t('lab.chat.quote', { author: quote.author }) : undefined} />
  )

  return (
    <div
      {...props}
      ref={ref}
      className={cn('lab-chat-row', className)}
      data-direction={direction}
      data-variant={variant}
      data-position={position}
      data-status={showStatus ? status : undefined}
      data-avatar={avatar != null ? '' : undefined}
      data-flush={flush ? '' : undefined}
    >
      {avatar != null && (
        <div className="lab-chat-avatar" aria-hidden={tail ? undefined : true}>
          {tail ? avatar : null}
        </div>
      )}
      <div className="lab-chat-stack">
        {author && (position === 'first' || position === 'single') && variant === 'message' && (
          <div className="lab-chat-author" dir="auto">{author}</div>
        )}
        <div className="lab-chat-bubble" data-tail={tail && variant === 'message' && !bare ? '' : undefined} data-bare={bare ? '' : undefined}>
          {variant === 'note' && (
            <div className="lab-chat-note-head" title={noteHint ?? t('lab.chat.noteHint')}>
              <F7LockFill size={12} />
              <span>{noteLabel ?? t('lab.chat.note')}</span>
              {author && <span className="lab-chat-note-author"><span dir="auto">{author}</span></span>}
              <span className="lab-sr-only">{noteHint ?? t('lab.chat.noteHint')}</span>
            </div>
          )}
          {quoteBlock}
          {media != null && (
            <div className="lab-chat-media" data-meta={carried === 'under' ? undefined : carried}>
              <MetaContext.Provider value={carried === 'inside' ? meta || null : null}>{media}</MetaContext.Provider>
              {over && meta && <span className="lab-chat-meta-chip">{meta}</span>}
            </div>
          )}
          {(body != null || (meta && carried === 'under')) && (
            <div className="lab-chat-content" dir="auto">
              {body != null && (
                <span className="lab-chat-text">{body}</span>
              )}
              {carried === 'under' && meta}
            </div>
          )}
        </div>
        {reactions != null && <div className="lab-chat-reactions">{reactions}</div>}
        {status === 'failed' && (failureReason || onRetry) && (
          <div className="lab-chat-failure">
            {failureReason && <span dir="auto">{failureReason}</span>}
            {onRetry && (
              <Button variant="text" controlSize="inline" onClick={onRetry}>
                {retryLabel ?? t('lab.chat.retry')}
              </Button>
            )}
          </div>
        )}
        {actions != null && <div className="lab-chat-actions">{actions}</div>}
      </div>
    </div>
  )
})

function QuoteBlock({ quote, label }: { quote: ChatQuote; label?: string }) {
  const inner = (
    <>
      {quote.author && <span className="lab-chat-quote-author" dir="auto">{quote.author}</span>}
      <span className="lab-chat-quote-text" dir="auto">{quote.text}</span>
    </>
  )
  return quote.onPress ? (
    <button type="button" className="lab-chat-quote" onClick={quote.onPress} aria-label={label ? `${label}: ${quote.text}` : undefined}>
      {inner}
    </button>
  ) : (
    <div className="lab-chat-quote">{inner}</div>
  )
}


/** Delivery state of a message you sent. */
export type ChatStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed'

/** Tick geometry in a 16 × 11 box (the Flutter twin paints the same points). The last tick always sits at the same place. */
export const CHAT_TICK_BOX = { width: 16, height: 11 } as const
export const CHAT_TICK_FRONT: readonly number[] = [6, 6, 9, 9, 15, 2]
export const CHAT_TICK_BACK: readonly number[] = [1, 6, 4, 9, 10, 2]
export const CHAT_CLOCK = { cx: 11, cy: 5.5, r: 4.3, hands: [11, 3.2, 11, 5.6, 12.6, 6.6] } as const
export const CHAT_FAILED = { cx: 11, cy: 5.5, r: 5, bar: [11, 3.1, 11, 6.1], dot: [11, 7.9, 0.75] } as const

const polyline = (p: readonly number[]) => `${p[0]},${p[1]} ${p[2]},${p[3]} ${p[4]},${p[5]}`

/**
 * The delivery mark of an outgoing message: a clock while it is queued, one tick when sent, two when
 * delivered, two in the accent when read, and a red dot with "!" when it failed. Decorative: the
 * accessible state is the text next to it.
 */
export function ChatTicks({ status, color }: {
  /** How far the message got. */
  status: ChatStatus
  /** Colour of a clock or grey ticks, for a mark over a picture. Default: the text colour around it. */
  color?: string
}) {
  return (
    <svg
      className="lab-chat-ticks"
      style={color && status !== 'read' && status !== 'failed' ? { color } : undefined}
      data-status={status}
      width={CHAT_TICK_BOX.width}
      height={CHAT_TICK_BOX.height}
      viewBox={`0 0 ${CHAT_TICK_BOX.width} ${CHAT_TICK_BOX.height}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {status === 'queued' && (
        <>
          <circle cx={CHAT_CLOCK.cx} cy={CHAT_CLOCK.cy} r={CHAT_CLOCK.r} strokeWidth="1.2" />
          <polyline points={polyline(CHAT_CLOCK.hands)} strokeWidth="1.2" />
        </>
      )}
      {(status === 'sent' || status === 'delivered' || status === 'read') && (
        <polyline points={polyline(CHAT_TICK_FRONT)} />
      )}
      {(status === 'delivered' || status === 'read') && <polyline points={polyline(CHAT_TICK_BACK)} />}
      {status === 'failed' && (
        <>
          <circle cx={CHAT_FAILED.cx} cy={CHAT_FAILED.cy} r={CHAT_FAILED.r} fill="currentColor" stroke="none" />
          <line
            x1={CHAT_FAILED.bar[0]}
            y1={CHAT_FAILED.bar[1]}
            x2={CHAT_FAILED.bar[2]}
            y2={CHAT_FAILED.bar[3]}
            stroke="var(--lab-on-danger)"
            strokeWidth="1.4"
          />
          <circle cx={CHAT_FAILED.dot[0]} cy={CHAT_FAILED.dot[1]} r={CHAT_FAILED.dot[2]} fill="var(--lab-on-danger)" stroke="none" />
        </>
      )}
    </svg>
  )
}

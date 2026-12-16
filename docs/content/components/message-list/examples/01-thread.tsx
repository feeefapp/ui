import { useMemo, useRef, useState } from 'react'
import { ChatBubble, MessageList, type MessageListHandle } from '@feeef.dev/ui/chat'
import { Button } from '@feeef.dev/ui/primitives/button'
import { EmptyState } from '@feeef.dev/ui/primitives/empty-state'
import { F7ChatBubbleText } from '@feeef.dev/ui/icons'

export const meta = {
  title: 'A long thread',
  description: '3,000 messages: day groups, an unread divider, older pages and a jump button.',
}

interface Message { id: string; at: number; out: boolean; text: string }

const words = ['Salam', 'Yes, tomorrow is fine', 'Can you send the address?', 'Thanks!', 'Your parcel left this morning', 'ok', 'How much is delivery to Oran?']
const TOTAL = 3000
const make = (from: number, to: number, end: number): Message[] =>
  Array.from({ length: to - from }, (_, i) => {
    const n = from + i
    return { id: `m${n}`, at: end - (TOTAL - 1 - n) * 3 * 60_000, out: (n * 7) % 5 < 2, text: words[n % words.length]! + (n % 11 === 0 ? ' and a longer line that wraps onto a second row in a narrow window' : '') }
  })

export default function Thread() {
  const now = useMemo(() => Date.now(), [])
  const [messages, setMessages] = useState(() => make(2000, TOTAL, now))
  const first = Number(messages[0]?.id.slice(1) ?? 0)
  const [older, setOlder] = useState(false)
  const handle = useRef<MessageListHandle>(null)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', inlineSize: '100%', blockSize: 460, gap: 8 }}>
      <MessageList
        ref={handle}
        messages={messages}
        getId={(m) => m.id}
        getTime={(m) => m.at}
        getDirection={(m) => (m.out ? 'outbound' : 'inbound')}
        unreadFromId="m2996"
        hasOlder={first > 0}
        loadingOlder={older}
        onLoadOlder={() => {
          setOlder(true)
          setTimeout(() => {
            setMessages((list) => [...make(Math.max(0, first - 500), first, now), ...list])
            setOlder(false)
          }, 600)
        }}
        empty={<EmptyState icon={<F7ChatBubbleText />} title="No messages" />}
        renderMessage={(m, { position }) => (
          <ChatBubble
            direction={m.out ? 'outbound' : 'inbound'}
            position={position}
            text={m.text}
            time={new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            status={m.out ? 'read' : undefined}
          />
        )}
      />
      <Button
        variant="tonal"
        onClick={() => setMessages((list) => [...list, { id: `n${list.length}`, at: Date.now(), out: false, text: 'New message from the customer' }])}
      >
        Simulate an incoming message
      </Button>
    </div>
  )
}

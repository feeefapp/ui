import { ChatBubble } from '@feeef.dev/ui/chat'
import { Avatar } from '@feeef.dev/ui/primitives/avatar'
import { Button } from '@feeef.dev/ui/primitives/button'
import { Chip } from '@feeef.dev/ui/primitives/chip'
import { F7DocText, F7PlayFill } from '@feeef.dev/ui/icons'

export const meta = {
  title: 'Quote, media, reactions and actions',
  description: 'Slots for what a message carries. Notes and activity lines have their own look.',
}

const photo = {
  display: 'block',
  inlineSize: 220,
  blockSize: 140,
  background: 'linear-gradient(135deg, var(--lab-primary), var(--lab-surface-soft))',
} as const

export default function Slots() {
  return (
    <div style={{ inlineSize: '100%', maxInlineSize: 520 }}>
      <ChatBubble
        direction="inbound"
        avatar={<Avatar name="Amine K." size="sm" />}
        quote={{ author: 'You', text: 'Delivery takes 2 to 3 days.', onPress: () => {} }}
        text="Perfect, thanks. Here is the photo of the box."
        media={<span style={photo} role="img" aria-label="Photo of the parcel" />}
        time="11:02"
        reactions={<Chip variant="tonal" label="👍 2" />}
      />
      <ChatBubble
        direction="inbound"
        position="single"
        media={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px', minInlineSize: 200 }}>
            <F7DocText size={26} />
            <span>invoice-1042.pdf<br /><small style={{ color: 'var(--lab-muted)' }}>84 KB</small></span>
          </div>
        }
        time="11:03"
      />
      <ChatBubble
        direction="outbound"
        media={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 8px', minInlineSize: 220 }}>
            <F7PlayFill size={18} />
            <span style={{ flex: 1, blockSize: 4, borderRadius: 2, background: 'var(--lab-line)' }} />
            <small>0:14</small>
          </div>
        }
        time="11:04"
        status="read"
      />
      <ChatBubble
        direction="outbound"
        text="Your order is ready to ship. Pick a time:"
        time="11:05"
        status="delivered"
        actions={
          <>
            <Button variant="tonal" controlSize="small">Today</Button>
            <Button variant="tonal" controlSize="small">Tomorrow</Button>
          </>
        }
      />
      <ChatBubble variant="note" direction="outbound" author="Sara" text="Customer called twice. Do not ship before Friday." time="11:06" />
      <ChatBubble variant="system" text="Conversation assigned to Sara" time="11:07" />
    </div>
  )
}

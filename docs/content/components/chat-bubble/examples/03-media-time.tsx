import { ChatBubble, ChatMeta } from '@feeef.dev/ui/chat'

export const meta = {
  title: 'Time and ticks on media',
  description: 'Without words, a picture carries them on a chip and a file at the end of its own line.',
}

export default function MediaTime() {
  return (
    <div style={{ inlineSize: '100%', maxInlineSize: 520 }}>
      <ChatBubble
        direction="outbound"
        mediaMeta="over"
        media={<span style={{ display: 'block', inlineSize: 220, blockSize: 140, background: 'linear-gradient(135deg, var(--lab-primary), var(--lab-surface-soft))' }} role="img" aria-label="Photo of the parcel" />}
        time="11:02"
        status="read"
      />
      <ChatBubble
        direction="outbound"
        mediaMeta="inside"
        media={
          <div style={{ display: 'flex', flexDirection: 'column', padding: '8px 10px', minInlineSize: 220 }}>
            <span>invoice-1042.pdf</span>
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <small style={{ color: 'var(--lab-muted)' }}>84 KB</small>
              <ChatMeta />
            </span>
          </div>
        }
        time="11:03"
        status="delivered"
      />
    </div>
  )
}

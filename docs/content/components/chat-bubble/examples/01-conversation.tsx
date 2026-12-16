import { ChatBubble } from '@feeef.dev/ui/chat'

export const meta = {
  title: 'A conversation',
  description: 'Runs from one sender join; the tail sits on the last bubble. Ticks show delivery.',
}

export default function Conversation() {
  return (
    <div style={{ inlineSize: '100%', maxInlineSize: 520 }}>
      <ChatBubble direction="inbound" position="first" author="Amine" text="Salam, is my order shipped yet?" time="10:41" />
      <ChatBubble direction="inbound" position="last" text="I ordered the blue jacket on Monday." time="10:41" />
      <ChatBubble direction="outbound" position="first" text="Hi Amine! Yes, it left this morning with Yalidine." time="10:42" status="read" />
      <ChatBubble direction="outbound" position="middle" text="Tracking: YAL-482910" time="10:42" status="delivered" />
      <ChatBubble direction="outbound" position="middle" text="Delivery takes 2 to 3 days." time="10:43" status="sent" />
      <ChatBubble direction="outbound" position="middle" text="Sending now…" time="10:43" status="queued" />
      <ChatBubble
        direction="outbound"
        position="last"
        text="Can you confirm your address?"
        time="10:44"
        status="failed"
        failureReason="WhatsApp window closed. Send a template instead."
        onRetry={() => {}}
      />
    </div>
  )
}

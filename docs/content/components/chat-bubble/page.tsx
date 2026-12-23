import { ChatBubble } from '@feeef.dev/ui/chat'
import { definePage, examplesFrom } from '../../../src/model'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'
import { Stage } from '../../../src/blocks/example'
import Demo from './examples/01-conversation'
import Slots from './examples/02-slots'

export default definePage({
  section: 'components', id: 'chat-bubble', title: 'ChatBubble', group: 'Messaging', order: 10,
  summary: 'One message of a conversation: direction, delivery ticks, quote, media, reactions, actions, internal notes and activity lines.',
  importLine: "import { ChatBubble } from '@feeef.dev/ui/chat'",
  source: 'src/chat/chat-bubble.tsx', api: ['ChatBubble', 'ChatMeta', 'ChatTicks'],
  keywords: ['message','whatsapp','inbox','conversation','note'],
  Overview: () => <>
    <Section title="Usage">
      <p>Draw each message as a <C>ChatBubble</C>. <C>inbound</C> sits at the start edge, <C>outbound</C> at the end edge (both flip in right-to-left). Pass <C>position</C> from <C>MessageList</C> so runs join and only the last bubble has a tail. Use <C>variant="note"</C> for internal notes and <C>variant="system"</C> for activity lines.</p>
      <Stage align="start"><Demo /></Stage>
    </Section>
    <Section title="Quotes, media, reactions and actions">
      <p>Slots carry what a message holds. A note is a dashed amber card with a lock, and an activity line is a quiet centred pill.</p>
      <Stage align="start"><Slots /></Stage>
    </Section>
    <Section title="Time and ticks on media">
      <p>A picture or video fills the bubble to its edges, and alone it is the bubble (no colour behind it, no tail). With words the time ends the text. Media alone takes them by <C>mediaMeta</C>: <C>over</C> puts them on a chip in its corner, <C>inside</C> lets the media place a <C>ChatMeta</C>, <C>under</C> (default) keeps their own line. A failed message keeps them under, by the error.</p>
    </Section>
    <Section title="Guidelines">
      <DoDont doItems={['Show a note with variant="note": it can never be mistaken for a sent message.','Pass the time already formatted for the reader.']} dontItems={['Colour a note like a message.','Hide a failed message: show its reason and a retry.']} />
    </Section>
    <Section title="Accessibility">
      <p>Delivery ticks are decorative; the status is also written for screen readers (override with <C>statusLabel</C>). A note announces that only the team sees it. Text reads in its own direction, so Arabic inside a left-to-right app starts at the right.</p>
    </Section>
  </>,
  Preview: () => <ChatBubble direction="outbound" text="Shipped today" time="10:42" status="read" />,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
})

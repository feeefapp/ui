import { ChatBubble } from '@feeef.dev/ui/chat'
import { definePage, examplesFrom } from '../../../src/model'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'
import { Stage } from '../../../src/blocks/example'
import Demo from './examples/01-thread'

export default definePage({
  section: 'components', id: 'message-list', title: 'MessageList', group: 'Messaging', order: 11,
  summary: 'The messages of a conversation: day groups, unread divider, older pages, a jump button and a virtualised list.',
  importLine: "import { MessageList } from '@feeef.dev/ui/chat'",
  source: 'src/chat/message-list.tsx', api: ['MessageList'],
  keywords: ['thread','virtual','infinite scroll','inbox'],
  Overview: () => <>
    <Section title="Usage">
      <p><C>MessageList</C> takes the loaded messages (oldest first), accessors for id and time, and a <C>renderMessage</C> that draws a <C>ChatBubble</C>. It keeps the reader&apos;s place when older pages load, follows new messages only at the bottom, and offers a jump button otherwise. Only rows near the viewport are drawn.</p>
      <Stage align="start"><Demo /></Stage>
    </Section>
    <Section title="Guidelines">
      <DoDont doItems={['Give the list a bounded height (a flex child).','Let the list fill its view, and pass the contact bar as top and the reply box as bottom: messages scroll under them.','Return null from getGroup for notes and activity lines.']} dontItems={['Re-create the messages array on every render without need.','Load older pages by prepending in a new array, not by re-sorting.']} />
    </Section>
    <Section title="Accessibility">
      <p>The list is a live region (<C>role="log"</C>): additions are announced. It scrolls with the keyboard, and the top row is a real button for loading earlier messages.</p>
    </Section>
  </>,
  Preview: () => <ChatBubble direction="inbound" text="Is it shipped?" time="10:41" />,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
})

import { Avatar } from '@feeef.dev/ui/primitives/avatar'
import { definePage, examplesFrom } from '../../../src/model'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'
import { Stage } from '../../../src/blocks/example'
import Demo from './examples/01-sizes'

export default definePage({
  section: 'components', id: 'avatar', title: 'Avatar', group: 'Containment', order: 70,
  summary: 'A round picture of a person or channel, with initials on a stable tone when there is no picture.',
  importLine: "import { Avatar } from '@feeef.dev/ui/primitives/avatar'",
  source: 'src/primitives/avatar.tsx', api: ['Avatar'],
  keywords: ['person','profile','initials','user'],
  Overview: () => <>
    <Section title="Usage">
      <p>Use <C>Avatar</C> as the leading media of a row or beside a message. Pass the name even with a picture: it gives the fallback and the accessible name. A <C>badge</C> marks a channel or presence.</p>
      <Stage align="start"><Demo /></Stage>
    </Section>
    <Section title="Guidelines">
      <DoDont doItems={['Pass the name so a broken picture still shows initials.','Keep one size per list.']} dontItems={['Put the name in the picture alt and next to it: pass alt="" when the name is written beside it.','Use the badge for more than one small mark.']} />
    </Section>
    <Section title="Accessibility">
      <p>The avatar is an image named by <C>name</C> (or <C>alt</C>). Set <C>alt=""</C> when the name is written next to it so it is not read twice. A badge is announced only when it has a <C>badgeLabel</C>.</p>
    </Section>
  </>,
  Preview: () => <Avatar name="Sara Ben Ali" />,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
})

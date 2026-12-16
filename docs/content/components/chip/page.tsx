import { Chip } from '@feeef.dev/ui/primitives/chip'
import { definePage, examplesFrom } from '../../../src/model'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'
import { Stage } from '../../../src/blocks/example'
import Demo from './examples/01-variants'

export default definePage({
  section: 'components', id: 'chip', title: 'Chip', group: 'Actions', order: 15,
  summary: 'A compact capsule for a status, a tag or a small action in a dense row.',
  importLine: "import { Chip } from '@feeef.dev/ui/primitives/chip'",
  source: 'src/primitives/chip.tsx', api: ['Chip'],
  keywords: ['tag','status','label','pill'],
  Overview: () => <>
    <Section title="Usage">
      <p>Use <C>Chip</C> for an order status, a label or a small action such as “Add tag”. With <C>onPressed</C> it is a button; without it, a passive label that takes no focus. The Flutter twin is <C>Chip</C> with the same variants.</p>
      <Stage align="start"><Demo /></Stage>
    </Section>
    <Section title="Guidelines">
      <DoDont doItems={['Use filled for a status and outlined for a plain tag.','Give an icon-only chip an ariaLabel.']} dontItems={['Stack many filled chips: one colour per meaning.','Use a chip where a Button with a label fits better.']} />
    </Section>
    <Section title="Accessibility">
      <p>A pressable chip is a native button with a visible focus ring. An icon-only chip needs <C>ariaLabel</C>.</p>
    </Section>
  </>,
  Preview: () => <Chip variant="tonal" label="Confirmed" />,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
})

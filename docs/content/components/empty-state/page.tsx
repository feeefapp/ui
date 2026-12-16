import { EmptyState } from '@feeef.dev/ui/primitives/empty-state'
import { definePage, examplesFrom } from '../../../src/model'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'
import { Stage } from '../../../src/blocks/example'
import Demo from './examples/01-states'

export default definePage({
  section: 'components', id: 'empty-state', title: 'EmptyState', group: 'Feedback and motion', order: 12,
  summary: 'A centred message for a list or panel with nothing to show: icon, title, sentence and next step.',
  importLine: "import { EmptyState } from '@feeef.dev/ui/primitives/empty-state'",
  source: 'src/primitives/empty-state.tsx', api: ['EmptyState'],
  keywords: ['empty','blank','no results','zero'],
  Overview: () => <>
    <Section title="Usage">
      <p>Use <C>EmptyState</C> for first-run, filtered-out and failed-to-load states of a list or panel. Say why it is empty and put the next step in <C>action</C>.</p>
      <Stage align="start"><Demo /></Stage>
    </Section>
    <Section title="Guidelines">
      <DoDont doItems={['Explain what to do next.','Use compact inside a card or list.']} dontItems={['Show it while data is loading: use a loading state.','Leave out the action when there is one.']} />
    </Section>
    <Section title="Accessibility">
      <p>The title is plain text in reading order; the icon is decorative. Put <C>role="status"</C> on it when it appears after a user action such as a search.</p>
    </Section>
  </>,
  Preview: () => <EmptyState size="compact" title="Nothing here" description="Add an item to begin." />,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
})

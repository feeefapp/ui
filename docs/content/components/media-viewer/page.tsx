import { MediaViewerSource } from '@feeef.dev/ui/media'
import { definePage, examplesFrom } from '../../../src/model'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'
import { Stage } from '../../../src/blocks/example'
import Demo from './examples/01-pictures'

export default definePage({
  section: 'components', id: 'media-viewer', title: 'MediaViewer', group: 'Messaging', order: 12,
  summary: 'Pictures and videos over the whole screen: they grow out of their thumbnail, swipe, zoom and pull down to close.',
  importLine: "import { MediaViewer, MediaViewerSource } from '@feeef.dev/ui/media'",
  source: 'src/media/media-viewer.tsx', api: ['MediaViewer', 'MediaViewerSource'],
  keywords: ['lightbox', 'gallery', 'photo', 'video', 'zoom', 'picture'],
  Overview: () => <>
    <Section title="Usage">
      <p>Wrap each thumbnail in a <C>MediaViewerSource</C> with the <C>id</C> of its item, then mount <C>MediaViewer</C> to open it and unmount it in <C>onClose</C>. A picture is a <C>src</C> (an address, or a function that reads it when it comes near the screen); anything else, a video say, is a <C>render</C> that is told whether it is the item on screen.</p>
      <Stage><Demo /></Stage>
    </Section>
    <Section title="Gestures">
      <p>A swipe or the arrow keys move between items (mirrored in right-to-left), with side arrows from 720px. A pinch, a double tap (2.5×) or the wheel zooms. A tap hides the bars. A pull down, Escape or the close button puts the media back in its thumbnail; without one on screen it fades.</p>
    </Section>
    <Section title="Guidelines">
      <DoDont doItems={['Give each item its size when you know it: the picture then grows without jumping.', 'Mark controls of your own inside a rendered item with data-lab-media-own.']} dontItems={['Put a viewer inside a card: it takes the whole screen.', 'Play a video that is not the active item.']} />
    </Section>
    <Section title="Accessibility">
      <p>It is a modal dialog named after the item: focus is trapped inside and returns to where it was. Every item has a <C>label</C>. Reduced motion opens, closes and pages at once.</p>
    </Section>
  </>,
  Preview: () => <MediaViewerSource id="preview" style={{ inlineSize: 96, blockSize: 72, borderRadius: 12, background: 'linear-gradient(135deg, var(--lab-primary), var(--lab-surface-soft))' }} />,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
})

import { definePage, examplesFrom } from '../../../src/model'
import { DoDont, Keys, Section, Table } from '../../../src/blocks/prose'
import { C, Code } from '../../../src/blocks/code'
import { Stage } from '../../../src/blocks/example'
import Demo from './examples/01-edit'

const keep = `onDone={async (result) => {
  const url = await upload(await result.toBlob({ maxSide: 2048 }))
  const document = await result.save(upload) // uploads added pictures
  await keep(url, JSON.stringify(document))
}}

// Later: every layer is still there.
<ImageEditor document={parseDocument(JSON.parse(kept))!} … />`

export default definePage({
  section: 'components', id: 'image-editor', title: 'ImageEditor', group: 'Studio', order: 20,
  summary: 'Edits a picture: crop, colours, words, drawing, badges, pictures on top and AI. Every layer can be edited again later.',
  importLine: "import { ImageEditor } from '@feeef.dev/ui/image-editor'",
  source: 'src/image-editor/image-editor.tsx', api: ['ImageEditor', 'EditResult', 'parseDocument', 'renderDocument'],
  keywords: ['photo', 'crop', 'filter', 'sticker', 'emoji', 'draw', 'arrow', 'layers', 'story', 'background', 'AI'],
  Overview: () => <>
    <Section title="Usage">
      <p>Give it a <C>source</C> (an address or a file) and mount it: it covers the screen. <C>onDone</C> gets the result; the Done button waits for the promise, then you unmount it. <C>onClose</C> is the person leaving without keeping the edit. In Flutter, <C>showImageEditor</C> opens it and returns what <C>onDone</C> returned.</p>
      <Stage><Demo /></Stage>
    </Section>
    <Section title="The picture and its layers">
      <p>The result is two things: the finished picture (<C>toBlob</C>, or <C>toFile</C> and <C>toImage</C> in Flutter), and a small JSON <C>document</C> that opens again with every layer. React and Flutter read the same one. Keep it private: it names the original photo, before the crop.</p>
      <Code code={keep} lang="tsx" />
    </Section>
    <Section title="Presets">
      <Table head={['Preset', 'For']} rows={[
        ['product', 'Every tool. The default.'],
        ['story', 'A 9:16 page over the whole screen, with the tools floating on it.'],
        ['crop', 'Only the crop, for an avatar or a cover.'],
        ['markup', 'Arrows, drawing and words on a screenshot.'],
      ]} />
      <p>Or pass your own list of <C>tools</C> and crop <C>ratios</C>.</p>
    </Section>
    <Section title="Your app's part">
      <p><C>onPickImage</C> opens your media library; without it, the device's own picker. <C>onAi</C> makes an AI edit from <C>action</C>, <C>prompt</C>, <C>image</C> and <C>mask</C> and returns the new picture; without it there is no AI in the editor. Words need fonts that cover your languages: the kit's two cover Arabic and Latin.</p>
    </Section>
    <Section title="Guidelines">
      <DoDont doItems={['Save the document with each picture, so a price can be changed later.', 'Cap the exported size with maxSide.']} dontItems={['Store a document that still names an asset: address. Use save.', 'Put the editor inside a card: it takes the whole screen.']} />
    </Section>
    <Section title="Keyboard">
      <Keys rows={[
        ['⌘/Ctrl Z', 'Undo; with Shift, redo'],
        ['⌘/Ctrl D', 'Duplicate the selected layer'],
        ['Delete', 'Remove it'],
        ['Arrows', 'Move it; with Shift, further'],
        ['Escape', 'Let go of it'],
      ]} />
    </Section>
  </>,
  Preview: () => <span style={{ display: 'grid', placeItems: 'center', inlineSize: 96, blockSize: 72, borderRadius: 12, background: 'var(--lab-surface-soft)', color: 'var(--lab-primary)', fontWeight: 700 }}>Aa</span>,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
})

'use client'

/** What can be done to the selected layer, and the list of all of them. */
import * as React from 'react'
import { F7ArrowUpToLine, F7Eye, F7EyeSlash, F7Lock, F7LockFill, F7Pencil, F7PhotoFill, F7Scissors, F7SquareOnSquare, F7TextAligncenter, F7TextAlignleft, F7TextAlignright, F7TextformatAlt, F7Trash, F7ArrowUpRight, F7Square } from '../icons'
import { useI18n } from '../i18n'
import { Button, IconButton } from '../primitives/button'
import { ListRow, ListSection } from '../primitives/list'
import { SegmentedControl } from '../primitives/segmented'
import { SlideSwitch } from '../primitives/slider'
import { TextField } from '../primitives/text-field'
import { useEditor } from './context'
import { Dial, Swatches } from './controls'
import type { EditLayer, ImageLayer, ShapeLayer, TextLayer } from './document'

const percent = (value: number) => `${value}%`

export function LayerPanel({ layer }: { layer: EditLayer }) {
  const { t } = useI18n()
  const { editor, ask, busy } = useEditor()
  const commit = () => editor.commit()
  return (
    <>
      {layer.type === 'text' && <TextControls layer={layer} />}
      {layer.type === 'shape' && <ShapeControls layer={layer} />}
      {layer.type === 'image' && ask && (
        <Button variant="tonal" loading={busy} onClick={() => void ask({ action: 'remove-background', prompt: '' })}><F7Scissors size={18} />{t('lab.imageEditor.ai.removeBackground')}</Button>
      )}
      {layer.type === 'image' && (
        <Dial label={t('lab.imageEditor.corners')} value={layer.radius * 200} onCommit={commit} onChange={(value) => editor.update<ImageLayer>(layer.id, { radius: value / 200 }, true)} />
      )}
      <Dial label={t('lab.imageEditor.opacity')} value={layer.opacity * 100} text={percent} onCommit={commit} onChange={(value) => editor.update(layer.id, { opacity: value / 100 }, true)} />
      <LayerActions layer={layer} />
    </>
  )
}

function LayerActions({ layer }: { layer: EditLayer }) {
  const { t } = useI18n()
  const { editor, state: { doc } } = useEditor()
  const locked = layer.locked === true
  return (
    <div className="lab-imged-row">
      <IconButton variant="tonal" aria-label={t('lab.imageEditor.duplicate')} onClick={() => editor.duplicate(layer.id)}><F7SquareOnSquare size={18} /></IconButton>
      <IconButton variant="tonal" aria-label={t('lab.imageEditor.toFront')} disabled={doc.layers.at(-1) === layer} onClick={() => editor.toFront(layer.id)}><F7ArrowUpToLine size={18} /></IconButton>
      <IconButton variant="tonal" aria-label={t(locked ? 'lab.imageEditor.unlock' : 'lab.imageEditor.lock')} aria-pressed={locked} onClick={() => editor.update(layer.id, { locked: !locked })}>
        {locked ? <F7LockFill size={18} /> : <F7Lock size={18} />}
      </IconButton>
      <Button variant="tonal" className="lab-imged-delete" onClick={() => editor.remove(layer.id)}><F7Trash size={18} />{t('lab.imageEditor.delete')}</Button>
    </div>
  )
}

const ALIGN = ['start', 'center', 'end'] as const
function TextControls({ layer }: { layer: TextLayer }) {
  const { t, dir } = useI18n()
  const { editor, text, textField } = useEditor()
  const [behind, setBehind] = React.useState(false)
  const set = (patch: Partial<TextLayer>, live = false) => editor.update<TextLayer>(layer.id, patch, live)
  const plain = layer.style === 'plain'
  const accent = behind && !plain
  const end = ALIGN[(ALIGN.indexOf(layer.align) + 1) % 3]!
  const Align = layer.align === 'center' ? F7TextAligncenter : (layer.align === 'start') === (dir === 'ltr') ? F7TextAlignleft : F7TextAlignright
  return (
    <>
      <TextField
        multiline minLines={1} maxLines={3} dir="auto" hint={t('lab.imageEditor.text')} labelStyle="inside" value={layer.text} data-lab-imged-typing=""
        ref={(el) => void (textField.current = el as HTMLTextAreaElement | null)} onValueChange={(value) => set({ text: value }, true)} onBlur={() => editor.commit()}
      />
      <SegmentedControl
        label={t('lab.imageEditor.style')} overflow="scroll" value={layer.style} onChange={(style) => set({ style })}
        options={(['plain', 'label', 'soft', 'outline', 'burst', 'tag', 'circle'] as const).map((value) => ({ value, label: t(`lab.imageEditor.style.${value}`) }))}
      />
      {!plain && (
        <SegmentedControl
          label={t('lab.imageEditor.color')} equalWidth value={accent ? 'behind' : 'words'} onChange={(value) => setBehind(value === 'behind')}
          options={[{ value: 'words', label: t('lab.imageEditor.colorWords') }, { value: 'behind', label: t(layer.style === 'outline' ? 'lab.imageEditor.style.outline' : 'lab.imageEditor.colorBehind') }]}
        />
      )}
      <Swatches
        label={t('lab.imageEditor.color')} value={accent ? layer.accent : layer.color} onCommit={() => editor.commit()}
        onChange={(color, live) => color && set(accent ? { accent: color } : { color }, live)}
      />
      <div className="lab-imged-scroll" data-typing-hides="">
        <IconButton variant="tonal" aria-label={t('lab.imageEditor.align')} onClick={() => set({ align: end })}><Align size={18} /></IconButton>
        {text.fonts.map((font) => (
          <Button key={font.id} variant={layer.font === font.id ? 'tonal' : 'text'} aria-pressed={layer.font === font.id} onClick={() => set({ font: font.id })} style={{ fontFamily: `"${font.family}"` }}>{font.label}</Button>
        ))}
        {([[400, 'light'], [700, 'bold']] as const).map(([weight, name]) => (
          <Button key={weight} variant={layer.weight === weight ? 'tonal' : 'text'} aria-pressed={layer.weight === weight} onClick={() => set({ weight })} style={{ fontWeight: weight }}>{t(`lab.imageEditor.weight.${name}`)}</Button>
        ))}
      </div>
    </>
  )
}

function ShapeControls({ layer }: { layer: ShapeLayer }) {
  const { t } = useI18n()
  const { editor } = useEditor()
  const set = (patch: Partial<ShapeLayer>, live = false) => editor.update<ShapeLayer>(layer.id, patch, live)
  return (
    <>
      <Swatches label={t('lab.imageEditor.color')} value={layer.color} onCommit={() => editor.commit()} onChange={(color, live) => color && set({ color }, live)} />
      <Dial label={t('lab.imageEditor.thickness')} min={1} max={100} value={(layer.stroke / editor.unit) * 2000} onCommit={() => editor.commit()} onChange={(value) => set({ stroke: (value / 2000) * editor.unit }, true)} />
      {(layer.kind === 'rect' || layer.kind === 'ellipse') && (
        <label className="lab-imged-setting">
          <span>{t('lab.imageEditor.filled')}</span>
          <SlideSwitch label={t('lab.imageEditor.filled')} checked={layer.filled} onCheckedChange={(filled) => set({ filled })} />
        </label>
      )}
    </>
  )
}

/** Every layer, the front one first, with the photo under them. */
export function LayersPanel() {
  const { t } = useI18n()
  const { editor, pictures, state: { doc, selected } } = useEditor()
  const front = [...doc.layers].reverse()
  const last = doc.layers.length - 1
  const name = (layer: EditLayer) =>
    layer.type === 'text' ? layer.text.split('\n')[0] || t('lab.imageEditor.text') : layer.type === 'emoji' ? layer.text : layer.type === 'shape' ? t(`lab.imageEditor.brush.${layer.kind}`) : t(layer.type === 'image' ? 'lab.imageEditor.photo' : 'lab.imageEditor.drawing')
  const art = (layer: EditLayer) => {
    if (layer.type === 'image') return <img src={(pictures.get(layer.source) as HTMLImageElement | undefined)?.src} alt="" />
    if (layer.type === 'emoji') return <span>{layer.text}</span>
    if (layer.type === 'text') return <F7TextformatAlt size={18} />
    if (layer.type === 'shape') return layer.kind === 'rect' || layer.kind === 'ellipse' ? <F7Square size={18} /> : <F7ArrowUpRight size={18} />
    return <F7Pencil size={18} />
  }
  return (
    <div className="lab-imged-layers">
      {front.length > 0 && (
        <ListSection label={t('lab.imageEditor.layers')} onReorder={front.length > 1 ? (from, to) => editor.reorder(last - from, last - to) : undefined}>
          {front.map((layer) => (
            <ListRow
              key={layer.id} static selected={layer.id === selected} leading={<span className="lab-imged-layer-art">{art(layer)}</span>} reorderLabel={t('lab.imageEditor.reorder', { name: name(layer) })}
              title={<button type="button" data-variant="imged" dir="auto" aria-pressed={layer.id === selected} onClick={() => editor.select(layer.id === selected ? null : layer.id)}>{name(layer)}</button>}
              trailing={
                <IconButton variant="text" controlSize="small" aria-label={t(layer.hidden ? 'lab.imageEditor.show' : 'lab.imageEditor.hide')} aria-pressed={layer.hidden === true} onClick={() => editor.update(layer.id, { hidden: !layer.hidden })}>
                  {layer.hidden ? <F7EyeSlash size={18} /> : <F7Eye size={18} />}
                </IconButton>
              }
            />
          ))}
        </ListSection>
      )}
      <ListSection label={t('lab.imageEditor.thePhoto')}>
        <ListRow static leading={<span className="lab-imged-layer-art"><F7PhotoFill size={18} /></span>} title={t('lab.imageEditor.thePhoto')} trailing={<F7LockFill size={16} aria-hidden="true" />} />
      </ListSection>
    </div>
  )
}

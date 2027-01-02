'use client'

/** What each tool opens: crop, adjust, filters, draw, add and AI. */
import * as React from 'react'
import {
  F7ArrowUp, F7ArrowUpRight, F7Circle, F7Minus, F7Pencil, F7Paintbrush, F7PhotoOnRectangle, F7RotateRight, F7Scissors, F7Sparkles, F7Square, F7SquareLineVerticalSquare,
  F7BinXmark, F7WandStars,
} from '../icons'
import { useI18n } from '../i18n'
import { Button, IconButton } from '../primitives/button'
import { SegmentedControl } from '../primitives/segmented'
import { SlideSwitch } from '../primitives/slider'
import { TextField } from '../primitives/text-field'
import { useEditor } from './context'
import { Dial, Swatches, Tile, signed } from './controls'
import type { DrawMode } from './controller'
import { ADJUSTMENTS, type Adjustment, type TextLayer, type TextStyle } from './document'
import { flippedFrame, insideCrop, turnedFrame, turnedSize } from './geometry'
import { FILTERS, gradeOf } from './grade'
import { Grader, pictureSize } from './grader'

const ONE_WAY: readonly Adjustment[] = ['sharpness', 'fade', 'vignette']

export function CropPanel() {
  const { t } = useI18n()
  const { editor, state: { doc }, ratios, cutOut } = useEditor()
  const { frame } = doc
  // Straightening shrinks the crop; coming back gives it its size again.
  const start = React.useRef<typeof frame | null>(null)
  const size = turnedSize(doc)
  const shape = (ratio: (typeof ratios)[number]['ratio']) => (ratio === 'original' ? size.width / size.height : ratio)
  const current = ratios.find(({ ratio }) => (frame.ratio == null ? ratio === null : ratio !== null && Math.abs(shape(ratio)! - frame.ratio) < 0.005))
  const name = ({ label }: (typeof ratios)[number]) => (/^\d/.test(label) ? label : t(`lab.imageEditor.ratio.${label}`))
  return (
    <>
      <SegmentedControl
        label={t('lab.imageEditor.shape')} overflow="scroll" value={current?.label ?? ''} onChange={(label) => editor.setRatio(shape(ratios.find((r) => r.label === label)!.ratio))}
        options={ratios.map((ratio) => ({ value: ratio.label, label: name(ratio) }))}
      />
      <Dial
        label={t('lab.imageEditor.straighten')} min={-45} max={45} origin={0} value={frame.angle} text={(value) => `${value}°`}
        onChange={(angle) => {
          start.current ??= editor.doc.frame
          const from = start.current
          const next = { ...editor.doc, frame: { ...from, angle } }
          editor.setFrame({ ...next.frame, crop: insideCrop(next, from.crop) }, true)
        }}
        onCommit={() => {
          start.current = null
          editor.commit()
        }}
      />
      <div className="lab-imged-row">
        <Button variant="tonal" onClick={() => editor.setFrame(turnedFrame(frame))}><F7RotateRight size={18} />{t('lab.imageEditor.turn')}</Button>
        <Button variant="tonal" onClick={() => editor.setFrame(flippedFrame(frame))}><F7SquareLineVerticalSquare size={18} />{t('lab.imageEditor.flip')}</Button>
      </div>
      <label className="lab-imged-setting">
        <span>{t('lab.imageEditor.wholePhoto')}</span>
        <SlideSwitch label={t('lab.imageEditor.wholePhoto')} checked={frame.pad} onCheckedChange={(pad) => editor.setRatio(frame.ratio, pad)} />
      </label>
      {(frame.pad || cutOut) && <Background />}
    </>
  )
}

/** The colour behind a cut-out or around a padded photo. */
function Background() {
  const { t } = useI18n()
  const { editor, state: { doc } } = useEditor()
  return (
    <div className="lab-imged-field">
      <span className="lab-imged-label">{t('lab.imageEditor.background')}</span>
      <Swatches label={t('lab.imageEditor.background')} clear value={doc.background} onCommit={() => editor.commit()} onChange={(background, live) => editor.change((d) => ({ ...d, background }), live)} />
    </div>
  )
}

export function AdjustPanel() {
  const { t } = useI18n()
  const { editor, state: { doc } } = useEditor()
  const [key, setKey] = React.useState<Adjustment>('brightness')
  const oneWay = ONE_WAY.includes(key)
  return (
    <>
      <SegmentedControl
        label={t('lab.imageEditor.adjust')} overflow="scroll" value={key} onChange={setKey}
        options={ADJUSTMENTS.map((value) => ({ value, label: t(`lab.imageEditor.adjust.${value}`), badge: doc.adjust[value] ? (oneWayText(value, doc.adjust[value]!)) : undefined }))}
      />
      <Dial
        label={t(`lab.imageEditor.adjust.${key}`)} min={oneWay ? 0 : -100} max={100} origin={oneWay ? undefined : 0} value={(doc.adjust[key] ?? 0) * 100} text={oneWay ? String : signed}
        onChange={(value) => editor.setAdjust(key, value / 100, true)} onCommit={() => editor.commit()}
      />
    </>
  )
}
const oneWayText = (key: Adjustment, value: number) => (ONE_WAY.includes(key) ? String : signed)(Math.round(value * 100))

export function FiltersPanel() {
  const { t } = useI18n()
  const { editor, state: { doc }, pictures } = useEditor()
  const thumbs = React.useRef(new Map<string, HTMLCanvasElement>())
  const photo = pictures.get(doc.photo.source)
  // Every look on the person's own photo, drawn once for each photo.
  React.useEffect(() => {
    if (!photo) return
    const size = pictureSize(photo)
    const scale = 128 / Math.min(size.width, size.height)
    const grader = new Grader()
    for (const [id, canvas] of thumbs.current)
      grader.grade(photo, gradeOf({ adjust: {}, filter: id ? { id, strength: 1 } : null }), size.width * Math.min(1, scale), size.height * Math.min(1, scale), canvas)
    return () => grader.dispose()
  }, [photo])
  const active = doc.filter?.id ?? ''
  return (
    <>
      <div className="lab-imged-scroll" role="group" aria-label={t('lab.imageEditor.filters')}>
        {['', ...FILTERS.map((filter) => filter.id)].map((id) => (
          <Tile key={id} label={t(`lab.imageEditor.filter.${id || 'none'}`)} active={id === active} onClick={() => editor.setFilter(id ? { id, strength: 1 } : null)}>
            <canvas ref={(el) => void (el ? thumbs.current.set(id, el) : thumbs.current.delete(id))} />
          </Tile>
        ))}
      </div>
      {doc.filter && (
        <Dial
          label={t('lab.imageEditor.strength')} value={doc.filter.strength * 100} onCommit={() => editor.commit()}
          onChange={(value) => editor.setFilter({ id: active, strength: value / 100 }, true)}
        />
      )}
    </>
  )
}

const BRUSH_ICONS: readonly (readonly [DrawMode, React.ReactNode])[] = [
  ['pen', <F7Pencil size={20} />], ['marker', <F7Paintbrush size={20} />], ['neon', <F7WandStars size={20} />], ['eraser', <F7BinXmark size={20} />],
  ['arrow', <F7ArrowUpRight size={20} />], ['line', <F7Minus size={20} />], ['rect', <F7Square size={20} />], ['ellipse', <F7Circle size={20} />],
]
export function DrawPanel() {
  const { t } = useI18n()
  const { editor, state: { pen } } = useEditor()
  return (
    <>
      <div className="lab-imged-scroll" role="group" aria-label={t('lab.imageEditor.draw')}>
        {BRUSH_ICONS.map(([mode, icon]) => (
          <Tile key={mode} label={t(`lab.imageEditor.brush.${mode}`)} active={pen.mode === mode} onClick={() => editor.setPen({ mode })}>{icon}</Tile>
        ))}
      </div>
      {pen.mode !== 'eraser' && <Swatches label={t('lab.imageEditor.color')} value={pen.color} onCommit={() => {}} onChange={(color) => color && editor.setPen({ color })} />}
      <Dial label={t('lab.imageEditor.thickness')} min={1} max={100} value={pen.width * 2000} onCommit={() => {}} onChange={(value) => editor.setPen({ width: value / 2000 })} />
    </>
  )
}

const EMOJI = '🔥 ⭐ ❤️ 😍 🎁 🎉 ✅ 👉 👇 👆 👍 💯 ✨ 💥 ⚡ 🚚 📦 🛍️ 🛒 💸 💰 🏷️ 📞 📍 ⏰ 🆕 🔝 👑 💎 🌙 ☀️ 🌸 🌿 🍃 ❄️ 💧 😎 🤩 🥰 😱 👏 🙌 💪 🤝 🇩🇿 🏆 🎈 ☕'.split(' ')
const BADGES: readonly { key: string; style: TextStyle; look: Partial<TextLayer> }[] = [
  { key: 'sale', style: 'burst', look: { accent: '#ffe14d', color: '#17261b', rotation: -8 } },
  { key: 'price', style: 'tag', look: { accent: '#17261b', color: '#ffffff' } },
  { key: 'new', style: 'circle', look: { accent: '#e5322d', color: '#ffffff' } },
  { key: 'delivery', style: 'label', look: { accent: '#ffffff', color: '#17261b' } },
]
export function AddPanel() {
  const { t } = useI18n()
  const { editor, pickImage } = useEditor()
  return (
    <>
      <div className="lab-imged-scroll">
        <Tile label={t('lab.imageEditor.photo')} onClick={pickImage}><F7PhotoOnRectangle size={22} /></Tile>
        {BADGES.map(({ key, style, look }) => (
          <Tile key={key} label={t(`lab.imageEditor.badge.${key}`)} onClick={() => editor.addText(t(`lab.imageEditor.badge.${key}Text`), style, { size: editor.unit * 0.07, ...look })}>
            <span className="lab-imged-badge" data-style={style} style={{ background: look.accent, color: look.color }}>{t(`lab.imageEditor.badge.${key}Text`)}</span>
          </Tile>
        ))}
      </div>
      <div className="lab-imged-emoji" role="group" aria-label={t('lab.imageEditor.emoji')}>
        {EMOJI.map((emoji) => <button key={emoji} type="button" data-variant="imged" onClick={() => editor.addEmoji(emoji)}>{emoji}</button>)}
      </div>
    </>
  )
}

export function AiPanel() {
  const { t } = useI18n()
  const { editor, state: { mask, pen }, ask, busy, cutOut } = useEditor()
  if (!ask) return null
  if (mask)
    return (
      <>
        <p className="lab-imged-hint">{t('lab.imageEditor.ai.eraseHint')}</p>
        <Dial label={t('lab.imageEditor.thickness')} min={1} max={100} value={pen.width * 2000} onCommit={() => {}} onChange={(value) => editor.setPen({ width: value / 2000 })} />
        <div className="lab-imged-row">
          <Button variant="text" onClick={() => editor.setMask(null)}>{t('lab.imageEditor.cancel')}</Button>
          <Button variant="tonal" disabled={!mask.length} loading={busy} onClick={() => void ask({ action: 'erase', prompt: '' })}><F7Sparkles size={18} />{t('lab.imageEditor.ai.erase')}</Button>
        </div>
      </>
    )
  return (
    <>
      <AskField />
      <div className="lab-imged-wrap">
        <Button variant="tonal" disabled={busy} onClick={() => void ask({ action: 'remove-background', prompt: '' })}><F7Scissors size={18} />{t('lab.imageEditor.ai.removeBackground')}</Button>
        <Button variant="tonal" disabled={busy} onClick={() => editor.setMask([])}><F7BinXmark size={18} />{t('lab.imageEditor.ai.eraseSomething')}</Button>
        {['light', 'studio', 'wood', 'sharp'].map((idea) => (
          <Button key={idea} variant="tonal" disabled={busy} onClick={() => void ask({ action: 'ask', prompt: t(`lab.imageEditor.ai.idea.${idea}Prompt`) })}>{t(`lab.imageEditor.ai.idea.${idea}`)}</Button>
        ))}
      </div>
      {cutOut && <Background />}
    </>
  )
}

/** Says a change in words. */
export function AskField() {
  const { t } = useI18n()
  const { ask, busy } = useEditor()
  const [prompt, setPrompt] = React.useState('')
  const send = () => {
    if (!prompt.trim() || busy || !ask) return
    void ask({ action: 'ask', prompt: prompt.trim() })
    setPrompt('')
  }
  return (
    <form className="lab-imged-ask" onSubmit={(e) => { e.preventDefault(); send() }}>
      <TextField
        dir="auto" hint={t('lab.imageEditor.ai.ask')} labelStyle="inside" value={prompt} onValueChange={setPrompt} enterKeyHint="send" disabled={busy}
        trailing={<IconButton type="submit" variant="filled" controlSize="small" aria-label={t('lab.imageEditor.ai.send')} disabled={!prompt.trim() || busy}><F7ArrowUp size={16} /></IconButton>}
      />
    </form>
  )
}

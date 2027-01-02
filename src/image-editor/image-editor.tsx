'use client'

import * as React from 'react'
import { flushSync } from 'react-dom'
import {
  F7ArrowUturnLeft, F7ArrowUturnRight, F7ArrowUpToLine, F7Crop, F7Layers, F7Pencil, F7Plus, F7Scribble, F7SliderHorizontal3, F7Sparkles, F7SquareLefthalfFill, F7SquareOnSquare, F7TextformatAlt, F7Trash, F7Xmark,
  F7CircleLefthalfFill,
} from '../icons'
import { useI18n } from '../i18n'
import { PixelLoader } from '../pixel-art'
import { Alert } from '../presentation/alert'
import { PresentationHost } from '../presentation/host'
import { Button, IconButton } from '../primitives/button'
import { Notice } from '../primitives/notice'
import { Toolbar, ToolbarGroup } from '../toolbar'
import { EditorProvider, type AiRequest, type Editor } from './context'
import { ImageEditorController, type EditorTool } from './controller'
import { createDocument, type EditDocument } from './document'
import { cropFor, type Box } from './geometry'
import { pictureSize } from './grader'
import { LayerPanel, LayersPanel } from './layer-panel'
import { TextMeasurer } from './paint'
import { AddPanel, AdjustPanel, AiPanel, AskField, CropPanel, DrawPanel, FiltersPanel } from './panels'
import { EditResult, PictureStore, seeThrough } from './pictures'
import { EDITOR_PRESETS, type EditorPreset, type EditorPresetName } from './presets'
import { StageView } from './stage-view'
import type { EditorFont } from './text-layout'
import { useEditorAi } from './use-ai'
import './image-editor.css'

export type ImageEditorProps = {
  /** The photo to edit: its address or its bytes. Ignored with `document`. */
  source?: string | Blob
  /** An edit saved before (`EditResult.save`): it opens with every layer as it was. */
  document?: EditDocument
  /** The new pictures of a `document` that was not saved yet (`EditResult.assets`). */
  assets?: ReadonlyMap<string, Blob>
  /** Which tools there are: `product` (all, the default), `story`, `crop`, `markup`, or your own. */
  preset?: EditorPresetName | EditorPreset
  /** Called by Done with the result. The button waits for the promise; close the editor in it. */
  onDone: (result: EditResult) => void | Promise<void>
  /** Called when the person leaves without keeping the edit. Unmount the editor in it. */
  onClose: () => void
  /** Opens your picture picker for "Photo"; null when nothing was chosen. Without it the device's own opens. */
  onPickImage?: () => Promise<Blob | string | null>
  /** Makes an AI edit. Without it the editor shows no AI. */
  onAi?: (request: AiRequest) => Promise<Blob | string>
  /** Fonts for words. Default: the kit's two. Keep the ids, saved edits name them. */
  fonts?: readonly EditorFont[]
  /** Reads a picture's address when a plain `fetch` can't. */
  loadPicture?: (url: string) => Promise<Blob>
  /** Text of the button that finishes. Default "Done". */
  doneLabel?: string
}

const TOOL_ICONS: Record<EditorTool, React.ReactNode> = {
  ai: <F7Sparkles size={22} />, crop: <F7Crop size={22} />, adjust: <F7SliderHorizontal3 size={22} />, filters: <F7CircleLefthalfFill size={22} />,
  text: <F7TextformatAlt size={22} />, draw: <F7Scribble size={22} />, add: <F7Plus size={22} />,
}

/**
 * Edits a picture over the whole screen: crop, colours, words, drawing, badges, pictures on top and AI, each in one
 * row of tools. Tap anything on the photo to change it. The photo itself stays as it was: `onDone` gets the finished
 * picture and a document that opens again with every layer. The Flutter twin is `showImageEditor`.
 */
export function ImageEditor(props: ImageEditorProps) {
  const { source, document: saved, preset: named = 'product', fonts, loadPicture, assets, onClose } = props
  const { t } = useI18n()
  const preset: EditorPreset = typeof named === 'string' ? EDITOR_PRESETS[named] : named
  const [pictures] = React.useState(() => new PictureStore(undefined, loadPicture))
  const [text] = React.useState(() => new TextMeasurer(fonts))
  const [editor, setEditor] = React.useState<ImageEditorController | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [attempt, setAttempt] = React.useState(0)

  React.useEffect(() => {
    let gone = false
    setFailed(false)
    const open = async () => {
      if (saved) {
        for (const [id, blob] of assets ?? []) pictures.add(blob, id.replace('asset:', ''))
        await pictures.loadAll(saved)
        return saved
      }
      if (!source) throw new Error('ImageEditor needs a source or a document')
      const from = typeof source === 'string' ? source : pictures.add(source, 'photo')
      const size = pictureSize(await pictures.load(from))
      const doc = createDocument(from, size.width, size.height)
      if (!preset.ratio) return doc
      const framed = { ...doc, background: preset.background ?? null, frame: { ...doc.frame, ratio: preset.ratio, pad: preset.pad === true } }
      return { ...framed, frame: { ...framed.frame, crop: cropFor(framed, preset.ratio) } }
    }
    open().then(
      (doc) => !gone && setEditor(new ImageEditorController(doc, preset.start ?? null)),
      (error) => {
        console.error(error)
        if (!gone) setFailed(true)
      }
    )
    return () => void (gone = true)
  }, [attempt])
  React.useEffect(() => () => pictures.dispose(), [])

  if (editor) return <OpenEditor {...props} preset={preset} editor={editor} pictures={pictures} text={text} />
  return (
    <PresentationHost kind="image-editor" label={t('lab.imageEditor.title')} onEscape={onClose}>
      <div className="lab-imged" data-immersive={preset.immersive || undefined}>
        <Toolbar className="lab-imged-top" label={t('lab.imageEditor.title')} leading={<ToolbarGroup label={t('lab.common.close')}><IconButton appearance="toolbar" aria-label={t('lab.common.close')} onClick={onClose}><F7Xmark size={20} /></IconButton></ToolbarGroup>} />
        <div className="lab-imged-wait">
          {failed ? (
            <>
              <p>{t('lab.imageEditor.loadFailed')}</p>
              <Button variant="tonal" onClick={() => setAttempt(attempt + 1)}>{t('lab.imageEditor.retry')}</Button>
            </>
          ) : <PixelLoader label={t('lab.common.loading')} />}
        </div>
      </div>
    </PresentationHost>
  )
}

type OpenProps = Omit<ImageEditorProps, 'preset'> & { preset: EditorPreset; editor: ImageEditorController; pictures: PictureStore; text: TextMeasurer }

function OpenEditor({ preset, editor, pictures, text, onDone, onClose, onPickImage, onAi, doneLabel }: OpenProps) {
  const { t } = useI18n()
  const state = React.useSyncExternalStore(editor.subscribe, editor.getState, editor.getState)
  const { doc, tool, selected, mask } = state
  const [first] = React.useState(doc)
  const [layout, setLayout] = React.useState<'narrow' | 'wide' | 'short'>('narrow')
  const wide = layout !== 'narrow'
  const [layersOpen, setLayersOpen] = React.useState(false)
  const [compare, setCompare] = React.useState(false)
  const [asking, setAsking] = React.useState(false)
  const [finishing, setFinishing] = React.useState(false)
  const [problem, setProblem] = React.useState<'ai' | 'picture' | 'done' | null>(null)
  const root = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const room = React.useRef<HTMLDivElement>(null)
  const actions = React.useRef<HTMLDivElement>(null)
  const file = React.useRef<HTMLInputElement>(null)
  const textField = React.useRef<HTMLTextAreaElement>(null)
  const stage = React.useRef<StageView | null>(null)
  const { ask, busy, cancel } = useEditorAi(editor, pictures, onAi, () => setProblem('ai'))
  const layer = doc.layers.find((l) => l.id === selected) ?? null

  const editText = React.useCallback((id: string) => {
    // In the same press: phones only open the keyboard for a focus the finger caused.
    flushSync(() => {
      setLayersOpen(false)
      editor.select(id)
    })
    textField.current?.focus()
    textField.current?.select()
  }, [editor])

  // The stage, and the space left around it.
  React.useLayoutEffect(() => {
    const view = (stage.current = new StageView(canvas.current!, editor, pictures, text, () => ({
      editText,
      painted: (box) => {
        const bar = actions.current
        if (!bar) return
        bar.style.visibility = box ? 'visible' : 'hidden'
        if (!box) return
        const space = root.current!.getBoundingClientRect()
        const x = Math.min(Math.max(box.x + box.width / 2 - bar.offsetWidth / 2, 8), space.width - bar.offsetWidth - 8)
        const above = box.y - bar.offsetHeight - 14
        const y = above > 64 ? above : Math.min(box.y + box.height + 14, space.height - bar.offsetHeight - 8)
        bar.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      },
    })))
    const measure = () => {
      const box = root.current!.getBoundingClientRect()
      const inner = (preset.immersive ? root.current! : room.current!).getBoundingClientRect()
      setLayout(box.height < 480 && box.width >= 600 ? 'short' : box.width >= 900 ? 'wide' : 'narrow')
      const space: Box = { x: inner.left - box.left, y: inner.top - box.top, width: inner.width, height: inner.height }
      view.setOptions({ room: space })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root.current!)
    observer.observe(room.current!)
    return () => {
      observer.disconnect()
      view.destroy()
    }
  }, [])
  React.useEffect(() => stage.current?.setOptions({ compare }), [compare])

  // Pictures and fonts that are not here yet.
  const photo = pictures.get(doc.photo.source)
  const [, arrived] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => {
    let gone = false
    const redraw = () => {
      if (gone) return
      stage.current?.invalidate()
      arrived()
    }
    const missing = [doc.photo.source, ...doc.layers.flatMap((l) => (l.type === 'image' ? [l.source] : []))].filter((source) => !pictures.get(source))
    if (missing.length) void Promise.allSettled(missing.map((source) => pictures.load(source))).then(redraw)
    void text.load(doc).then((fresh) => fresh && redraw())
    return () => void (gone = true)
  }, [doc])
  const cutOut = React.useMemo(() => !!photo && seeThrough(photo), [photo])

  // A phone's keyboard covers the page: the editor keeps to what is left.
  React.useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const fit = () => {
      root.current?.style.setProperty('--imged-height', `${view.height}px`)
      root.current?.style.setProperty('--imged-top', `${view.offsetTop}px`)
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
    }
  }, [])

  const openTool = (next: EditorTool) => {
    setLayersOpen(false)
    if (next !== 'text') return editor.openTool(next)
    if (layer?.type === 'text') return editText(layer.id)
    flushSync(() => editor.addText(t('lab.imageEditor.yourText')))
    editText(editor.getState().selected!)
  }
  const addPicture = async (picked: Blob | string | null) => {
    if (!picked) return
    try {
      const source = typeof picked === 'string' ? picked : pictures.add(picked)
      const size = pictureSize(await pictures.load(source))
      editor.addImage(source, size.width, size.height)
    } catch (error) {
      console.error(error)
      setProblem('picture')
    }
  }
  const pickImage = () => {
    if (onPickImage) void onPickImage().then(addPicture, () => setProblem('picture'))
    else file.current?.click()
  }
  const leave = () => (doc === first ? onClose() : setAsking(true))
  const finish = async () => {
    editor.commit()
    setProblem(null)
    setFinishing(true)
    try {
      await onDone(new EditResult(editor.doc, pictures, text))
    } catch (error) {
      console.error(error)
      setProblem('done')
    } finally {
      setFinishing(false)
    }
  }
  const back = () => {
    if (busy) cancel()
    else if (mask) editor.setMask(null)
    else if (selected) editor.select(null)
    else if (layersOpen && !wide) setLayersOpen(false)
    else if (tool && preset.tools.length > 1) editor.openTool(null)
    else leave()
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.target as Element).closest('input, textarea, [role=slider], [role=alertdialog]')) return
    const command = e.metaKey || e.ctrlKey
    const step = e.shiftKey ? 10 : 1
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (command && e.key.toLowerCase() === 'z') (e.shiftKey ? editor.redo : editor.undo)()
    else if (command && e.key.toLowerCase() === 'd' && layer) editor.duplicate(layer.id)
    else if ((e.key === 'Delete' || e.key === 'Backspace') && layer) editor.remove(layer.id)
    else if (arrows[e.key] && layer && !(e.target as Element).closest('[role=radio], [role=radiogroup]')) editor.nudge(...(arrows[e.key]!.map((v) => (v * editor.unit) / 400) as [number, number]))
    else return
    e.preventDefault()
  }

  const shown: EditorTool | null = layer ? (layer.type === 'text' ? 'text' : null) : layersOpen && !wide ? null : tool
  const panel = layer ? <LayerPanel key={layer.id} layer={layer} /> : layersOpen && !wide ? <LayersPanel /> : tool === 'crop' ? <CropPanel /> : tool === 'adjust' ? <AdjustPanel /> : tool === 'filters' ? <FiltersPanel /> : tool === 'draw' ? <DrawPanel /> : tool === 'add' ? <AddPanel /> : tool === 'ai' ? <AiPanel /> : null
  const heading = layer
    ? t(layer.type === 'image' ? 'lab.imageEditor.photo' : layer.type === 'drawing' ? 'lab.imageEditor.drawing' : layer.type === 'shape' ? `lab.imageEditor.brush.${layer.kind}` : `lab.imageEditor.${layer.type}`)
    : layersOpen && !wide ? t('lab.imageEditor.layers') : tool && t(`lab.imageEditor.${tool}`)
  const tools = preset.tools.filter((name) => name !== 'ai' || ask)
  const context: Editor = { editor, state, pictures, text, ratios: preset.ratios, cutOut, ask, busy, pickImage, editText, textField }
  const colored = Object.keys(doc.adjust).length > 0 || doc.filter != null

  return (
    <EditorProvider value={context}>
      <PresentationHost kind="image-editor" label={t('lab.imageEditor.title')} onEscape={back}>
        <div ref={root} className="lab-imged" data-wide={wide || undefined} data-short={layout === 'short' || undefined} data-immersive={preset.immersive || undefined} onKeyDown={onKeyDown}>
          <canvas ref={canvas} className="lab-imged-stage" role="img" aria-label={t('lab.imageEditor.picture', { count: doc.layers.length })} />
          <Toolbar
            className="lab-imged-top" label={t('lab.imageEditor.title')}
            leading={
              <>
                <ToolbarGroup label={t('lab.common.close')}><IconButton appearance="toolbar" aria-label={t('lab.common.close')} onClick={leave}><F7Xmark size={20} /></IconButton></ToolbarGroup>
                <ToolbarGroup label={t('lab.imageEditor.history')}>
                  <IconButton appearance="toolbar" aria-label={t('lab.imageEditor.undo')} disabled={!state.canUndo} onClick={editor.undo}><F7ArrowUturnLeft size={20} /></IconButton>
                  <IconButton appearance="toolbar" aria-label={t('lab.imageEditor.redo')} disabled={!state.canRedo} onClick={editor.redo}><F7ArrowUturnRight size={20} /></IconButton>
                </ToolbarGroup>
              </>
            }
            trailing={
              <>
                {(colored || (!wide && preset.tools.length > 1)) && (
                  <ToolbarGroup label={t('lab.imageEditor.view')}>
                    {colored && (
                      <IconButton
                        appearance="toolbar" aria-label={t('lab.imageEditor.compare')} aria-pressed={compare} onPointerDown={() => setCompare(true)} onPointerUp={() => setCompare(false)} onPointerCancel={() => setCompare(false)}
                        onPointerLeave={() => setCompare(false)} onKeyDown={(e) => e.key === ' ' && setCompare(true)} onKeyUp={() => setCompare(false)} onBlur={() => setCompare(false)}
                      ><F7SquareLefthalfFill size={20} /></IconButton>
                    )}
                    {!wide && preset.tools.length > 1 && (
                      <IconButton appearance="toolbar" aria-label={t('lab.imageEditor.layers')} aria-pressed={layersOpen} onClick={() => { editor.select(null); setLayersOpen(!layersOpen) }}><F7Layers size={20} /></IconButton>
                    )}
                  </ToolbarGroup>
                )}
                <ToolbarGroup label={doneLabel ?? t('lab.imageEditor.done')}>
                  <Button variant="filled" appearance="toolbar" loading={finishing} disabled={busy} onClick={() => void finish()}>{doneLabel ?? t('lab.imageEditor.done')}</Button>
                </ToolbarGroup>
              </>
            }
          />
          <div ref={room} className="lab-imged-room" aria-hidden="true" />
          <div className="lab-imged-foot">
            {problem && (
              <Notice tone="danger" title={t(`lab.imageEditor.problem.${problem}`)}>
                <Button variant="text" controlSize="small" onClick={() => setProblem(null)}>{t('lab.imageEditor.gotIt')}</Button>
              </Notice>
            )}
            {layout === 'wide' && ask && !mask && tool !== 'ai' && <div className="lab-imged-bar"><AskField /></div>}
            {!wide && panel && <section className="lab-imged-panel" aria-label={heading || undefined}>{panel}</section>}
            {!wide && tools.length > 1 && <Tools tools={tools} active={shown} onOpen={openTool} />}
          </div>
          {wide && (
            <>
              {tools.length > 1 && <Tools tools={tools} active={shown} onOpen={openTool} vertical />}
              <div className="lab-imged-side">
                {panel && <section className="lab-imged-panel" aria-label={heading || undefined}><h2>{heading}</h2>{panel}</section>}
                {preset.tools.length > 1 && <section className="lab-imged-panel"><h2>{t('lab.imageEditor.layers')}</h2><LayersPanel /></section>}
              </div>
              {layer && !layer.locked && (
                <div ref={actions} className="lab-imged-actions">
                  <ToolbarGroup label={t('lab.imageEditor.layerActions')}>
                    {layer.type === 'text' && <Button variant="text" appearance="toolbar" onClick={() => editText(layer.id)}><F7Pencil size={18} />{t('lab.imageEditor.edit')}</Button>}
                    <IconButton appearance="toolbar" aria-label={t('lab.imageEditor.duplicate')} onClick={() => editor.duplicate(layer.id)}><F7SquareOnSquare size={18} /></IconButton>
                    <IconButton appearance="toolbar" aria-label={t('lab.imageEditor.toFront')} onClick={() => editor.toFront(layer.id)}><F7ArrowUpToLine size={18} /></IconButton>
                    <IconButton appearance="toolbar" aria-label={t('lab.imageEditor.delete')} onClick={() => editor.remove(layer.id)}><F7Trash size={18} /></IconButton>
                  </ToolbarGroup>
                </div>
              )}
            </>
          )}
          {busy && (
            <div className="lab-imged-busy" role="status">
              <div className="lab-imged-panel">
                <PixelLoader label={t('lab.imageEditor.ai.working')} />
                <span>{t('lab.imageEditor.ai.working')}</span>
                <Button variant="tonal" onClick={cancel}>{t('lab.imageEditor.cancel')}</Button>
              </div>
            </div>
          )}
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const [picked] = e.target.files ?? []; e.target.value = ''; void addPicture(picked ?? null) }} />
        </div>
      </PresentationHost>
      <Alert
        open={asking} onOpenChange={setAsking} title={t('lab.imageEditor.leaveTitle')} message={t('lab.imageEditor.leaveMessage')}
        actions={[{ label: t('lab.imageEditor.keepEditing'), role: 'cancel' }, { label: t('lab.imageEditor.leave'), role: 'destructive', onAction: onClose }]}
      />
    </EditorProvider>
  )
}

/** The one row (or column) of tools. */
function Tools({ tools, active, vertical, onOpen }: { tools: readonly EditorTool[]; active: EditorTool | null; vertical?: boolean; onOpen: (tool: EditorTool) => void }) {
  const { t } = useI18n()
  return (
    <ToolbarGroup label={t('lab.imageEditor.tools')} className="lab-imged-tools" orientation={vertical ? 'vertical' : 'horizontal'}>
      {tools.map((tool) => (
        <button key={tool} type="button" data-variant="imged" aria-pressed={active === tool} onClick={() => onOpen(tool)}>
          {TOOL_ICONS[tool]}
          <span>{t(`lab.imageEditor.${tool}`)}</span>
        </button>
      ))}
    </ToolbarGroup>
  )
}

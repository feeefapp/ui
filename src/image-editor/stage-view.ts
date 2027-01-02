/** The canvas under the tools: paints the picture with its grips and crop frame, and turns fingers into edits. Twin `stage.dart`. */
import { clampZoom, zoomAt, NO_ZOOM } from '../media/media-viewer-model'
import { MotionValue, motionOf } from '../physics/motion-value'
import type { ImageEditorController } from './controller'
import type { EditDocument, EditFrame, EditLayer } from './document'
import {
  apply, draggedCrop, fitMatrix, frameMatrix, invert, multiply, place, touches, turnedBounds, type Box, type CropHandle, type Matrix, type Point,
} from './geometry'
import { gradeOf } from './grade'
import { Grader, pictureSize, type Picture } from './grader'
import { dragGrip, gripAt, gripsOf, layerAt, layerMatrix, pinchLayer, snapCentre, type Grip } from './handles'
import { grouped, paintDocument, paintStroke, type TextMeasurer } from './paint'
import type { PictureStore } from './pictures'

export type StageOptions = {
  /** Shows the photo without its colours, to compare. */
  compare: boolean
  /** The space nothing floats over, in the canvas's own pixels. */
  room: Box
}
type Events = {
  editText: (id: string) => void
  /** After each paint: where the selection is on screen, or null (none, or being dragged). */
  painted: (selection: Box | null) => void
}

type Gesture =
  | { kind: 'idle' }
  | { kind: 'empty'; start: Point; zoom: { scale: number; x: number; y: number }; moved: boolean }
  | { kind: 'layer'; start: Point; layer: EditLayer; moved: boolean }
  | { kind: 'grip'; start: Point; layer: EditLayer; grip: Grip }
  | { kind: 'crop'; start: Point; crop: EditFrame['crop']; handle: CropHandle; view: Matrix }
  | { kind: 'stroke'; start: Point }
  | { kind: 'mask' }
  | { kind: 'pinch'; layer: EditLayer | null; zoom: { scale: number; x: number; y: number }; distance: number; angle: number; middle: Point }
  | { kind: 'done' }

const PREVIEW_SIDE = 2048

export class StageView {
  private context: CanvasRenderingContext2D
  private options: StageOptions = { compare: false, room: { x: 0, y: 0, width: 1, height: 1 } }
  private zoom = { ...NO_ZOOM }
  private pointers = new Map<number, Point>()
  private gesture: Gesture = { kind: 'idle' }
  private guides = { x: false, y: false }
  private lastTap = { time: 0, at: { x: 0, y: 0 } }
  private frame = 0
  private grader = new Grader()
  private graded: { key: unknown[]; canvas: HTMLCanvasElement } | null = null
  /** The view now on screen, and the one it is leaving while it moves to a new place. */
  private shown: Matrix | null = null
  private leaving: Matrix | null = null
  private travel = new MotionValue(1)
  private layout = ''
  private stop: (() => void)[] = []
  private checker: CanvasPattern | null = null

  constructor(
    private canvas: HTMLCanvasElement,
    private editor: ImageEditorController,
    private pictures: PictureStore,
    private text: TextMeasurer,
    private events: () => Events
  ) {
    this.context = canvas.getContext('2d')!
    this.stop.push(editor.subscribe(this.invalidate), this.travel.subscribe(this.invalidate), () => this.travel.stop())
    const observer = new ResizeObserver(this.invalidate)
    observer.observe(canvas)
    this.stop.push(() => observer.disconnect())
    const on = <K extends keyof HTMLElementEventMap>(type: K, listener: (e: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
      canvas.addEventListener(type, listener, options)
      this.stop.push(() => canvas.removeEventListener(type, listener))
    }
    on('pointerdown', this.down)
    on('pointermove', this.move)
    on('pointerup', this.up)
    on('pointercancel', this.up)
    on('wheel', this.wheel, { passive: false })
  }
  destroy() {
    cancelAnimationFrame(this.frame)
    for (const stop of this.stop) stop()
    this.grader.dispose()
  }
  setOptions(options: Partial<StageOptions>) {
    this.options = { ...this.options, ...options }
    this.invalidate()
  }
  invalidate = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.paint)
  }
  /** Back to the whole picture. */
  resetZoom() {
    this.zoom = { ...NO_ZOOM }
    this.invalidate()
  }

  // View --------------------------------------------------------------------------------------------------------------

  private get cropping() {
    const { tool, selected } = this.editor.getState()
    return tool === 'crop' && !selected
  }
  private target(): Matrix {
    const { doc } = this.editor
    const { crop } = doc.frame
    const { room } = this.options
    if (!this.cropping) return fitMatrix(crop, room, this.zoom)
    const bounds = turnedBounds(doc)
    const size = doc.frame.pad ? { width: Math.max(bounds.width, crop.width), height: Math.max(bounds.height, crop.height) } : bounds
    const inset = 18
    const inside = { x: room.x + inset, y: room.y + inset, width: Math.max(1, room.width - inset * 2), height: Math.max(1, room.height - inset * 2) }
    const fit = fitMatrix(size, inside, NO_ZOOM)
    return multiply(fit, [1, 0, 0, 1, (size.width - crop.width) / 2 + crop.x, (size.height - crop.height) / 2 + crop.y])
  }
  /** The view to paint: still where a finger holds it, moving when the space around it changed. */
  private view(): Matrix {
    if (this.pointers.size && this.shown && this.gesture.kind !== 'empty' && this.gesture.kind !== 'pinch') {
      // The crop's own corner moves while it is dragged; what is under it does not.
      if (this.gesture.kind !== 'crop') return this.shown
      const { crop } = this.editor.doc.frame
      const from = this.gesture.crop
      return multiply(this.gesture.view, [1, 0, 0, 1, crop.x - crop.width / 2 - (from.x - from.width / 2), crop.y - crop.height / 2 - (from.y - from.height / 2)])
    }
    const target = this.target()
    const { room } = this.options
    const { crop, turns, flip } = this.editor.doc.frame
    const layout = [this.cropping, room.x, room.y, room.width, room.height, !this.cropping && `${crop.width} ${crop.height} ${turns} ${flip}`].join()
    if (layout !== this.layout) {
      const first = !this.layout
      this.layout = layout
      if (!first && this.shown && motionOf() === 'full') {
        this.leaving = this.shown
        this.travel.set(0)
        void this.travel.animateTo(1, { spring: 'smooth' })
      }
    }
    const t = this.travel.get()
    if (!this.leaving || t >= 1) return target
    return target.map((value, i) => this.leaving![i]! + (value - this.leaving![i]!) * t) as unknown as Matrix
  }

  // Paint -------------------------------------------------------------------------------------------------------------

  private photo(doc: EditDocument, picture: Picture): HTMLCanvasElement {
    const look = this.options.compare ? { adjust: {}, filter: null } : doc
    const key = [picture, look.adjust, look.filter]
    if (!this.graded || key.some((value, i) => value !== this.graded!.key[i] && !(i === 1 && JSON.stringify(value) === JSON.stringify(this.graded!.key[1])))) {
      const size = pictureSize(picture)
      const scale = Math.min(1, PREVIEW_SIDE / Math.max(size.width, size.height))
      this.graded = { key, canvas: this.grader.grade(picture, gradeOf(look), size.width * scale, size.height * scale, this.graded?.canvas) }
    }
    return this.graded.canvas
  }

  private paint = () => {
    this.frame = 0
    const { canvas, context: ctx } = this
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const width = Math.round(canvas.clientWidth * dpr)
    const height = Math.round(canvas.clientHeight * dpr)
    if (!width || !height) return
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      this.checker = null
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const { doc, mask } = this.editor.getState()
    const picture = this.pictures.get(doc.photo.source)
    if (!picture) return
    const shown = (this.shown = this.view())
    const view = multiply([dpr, 0, 0, dpr, 0, 0], shown)
    const { crop } = doc.frame
    const colors = getComputedStyle(canvas)
    const color = (name: string) => colors.getPropertyValue(name).trim()
    paintDocument(ctx, {
      doc: this.options.compare ? { ...doc, adjust: {}, filter: null } : doc, view, photo: this.photo(doc, picture), image: this.pictures.get, text: this.text, clip: !this.cropping,
      behind: () => {
        ctx.beginPath()
        ctx.rect(0, 0, crop.width, crop.height)
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.fillStyle = this.checker ??= checkerPattern(ctx, 8 * dpr)
        ctx.fill()
      },
    })
    if (mask?.length)
      grouped(ctx, 0.55, (group) => {
        group.setTransform(...multiply(view, frameMatrix(doc.frame)))
        for (const stroke of mask) paintStroke(group, { brush: 'pen', color: color('--lab-tint-red') || '#ff3b30', ...stroke }, 1)
      })
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (this.cropping) this.paintCrop(ctx, shown, crop, color('--lab-ground'))
    const selection = this.paintSelection(ctx, shown, color('--lab-primary'), color('--lab-focus'))
    this.events().painted(this.pointers.size ? null : selection)
  }

  private paintCrop(ctx: CanvasRenderingContext2D, view: Matrix, crop: EditFrame['crop'], ground: string) {
    const a = apply(view, { x: 0, y: 0 })
    const b = apply(view, { x: crop.width, y: crop.height })
    const [w, h] = [b.x - a.x, b.y - a.y]
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight)
    ctx.rect(a.x, a.y, w, h)
    ctx.globalAlpha = 0.72
    ctx.fillStyle = ground
    ctx.fill('evenodd')
    ctx.globalAlpha = 1
    const line = (width: number, style: string, path: () => void) => {
      ctx.beginPath()
      path()
      ctx.lineWidth = width
      ctx.strokeStyle = style
      ctx.stroke()
    }
    // Dark under white, so the frame is seen on any photo.
    const both = (width: number, path: () => void) => {
      line(width + 2, 'rgb(0 0 0 / 28%)', path)
      line(width, '#fff', path)
    }
    if (this.gesture.kind === 'crop' || this.editor.doc.frame.angle)
      line(1, 'rgb(255 255 255 / 60%)', () => {
        for (const t of [1 / 3, 2 / 3]) {
          ctx.moveTo(a.x + w * t, a.y)
          ctx.lineTo(a.x + w * t, b.y)
          ctx.moveTo(a.x, a.y + h * t)
          ctx.lineTo(b.x, a.y + h * t)
        }
      })
    both(1.5, () => ctx.rect(a.x, a.y, w, h))
    const arm = Math.min(22, w / 3, h / 3)
    ctx.lineCap = ctx.lineJoin = 'round'
    both(4, () => {
      for (const [x, y, sx, sy] of [[a.x, a.y, 1, 1], [b.x, a.y, -1, 1], [b.x, b.y, -1, -1], [a.x, b.y, 1, -1]] as const) {
        ctx.moveTo(x + arm * sx, y)
        ctx.lineTo(x, y)
        ctx.lineTo(x, y + arm * sy)
      }
    })
    ctx.restore()
  }

  private paintSelection(ctx: CanvasRenderingContext2D, view: Matrix, primary: string, edge: string): Box | null {
    const layer = this.editor.selected
    if (!layer || layer.hidden) return null
    const { doc } = this.editor
    const grips = gripsOf(layer, this.text.box(layer), layerMatrix(view, place(layer, doc.frame)))
    ctx.save()
    ctx.lineJoin = 'round'
    if (this.guides.x || this.guides.y) {
      const { width, height } = doc.frame.crop
      ctx.strokeStyle = primary
      ctx.lineWidth = 1.5
      ctx.beginPath()
      const at = (x: number, y: number) => apply(view, { x, y })
      for (const [on, from, to] of [[this.guides.x, at(width / 2, 0), at(width / 2, height)], [this.guides.y, at(0, height / 2), at(width, height / 2)]] as const)
        if (on) {
          ctx.moveTo(from.x, from.y)
          ctx.lineTo(to.x, to.y)
        }
      ctx.stroke()
    }
    if (grips.outline.length) {
      ctx.beginPath()
      grips.outline.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      ctx.closePath()
      for (const [width, style] of [[3.5, 'rgb(255 255 255 / 70%)'], [1.5, edge]] as const) {
        ctx.lineWidth = width
        ctx.strokeStyle = style
        ctx.stroke()
      }
    }
    if (!layer.locked)
      for (const [grip, p] of grips.points) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, grip === 'bend' || grip === 'w' || grip === 'e' ? 5 : 7, 0, Math.PI * 2)
        ctx.fillStyle = grip === 'bend' ? primary : '#fff'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = edge
        ctx.stroke()
      }
    ctx.restore()
    const all = [...grips.outline, ...grips.points.map(([, p]) => p)]
    const xs = all.map((p) => p.x)
    const ys = all.map((p) => p.y)
    return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
  }

  // Fingers -----------------------------------------------------------------------------------------------------------

  private local(e: { clientX: number; clientY: number }): Point {
    const box = this.canvas.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  private inPicture = (p: Point) => apply(invert(this.shown!), p)
  private inPhoto = (p: Point) => apply(invert(multiply(this.shown!, frameMatrix(this.editor.doc.frame))), p)
  private get scale() { return Math.hypot(this.shown![0], this.shown![1]) }
  private layerUnder = (p: Point, touch: boolean) => layerAt(this.editor, this.text.box, this.inPicture(p), (touch ? 12 : 5) / this.scale, touches)
  private gripUnder(p: Point, touch: boolean): Grip | null {
    const layer = this.editor.selected
    if (!layer || layer.locked || layer.hidden) return null
    return gripAt(gripsOf(layer, this.text.box(layer), layerMatrix(this.shown!, place(layer, this.editor.doc.frame))), p, touch ? 24 : 14)
  }
  private cropHandle(p: Point, touch: boolean): CropHandle | null {
    const { crop } = this.editor.doc.frame
    const a = apply(this.shown!, { x: 0, y: 0 })
    const b = apply(this.shown!, { x: crop.width, y: crop.height })
    const reach = touch ? 26 : 14
    if (p.x < a.x - reach || p.x > b.x + reach || p.y < a.y - reach || p.y > b.y + reach) return null
    const near = (value: number, edge: number, other: number) => Math.abs(value - edge) <= Math.min(reach, Math.abs(other - edge) / 3 + 4) || (value - edge) * (other - edge) < 0
    const y = near(p.y, a.y, b.y) ? 'n' : near(p.y, b.y, a.y) ? 's' : ''
    const x = near(p.x, a.x, b.x) ? 'w' : near(p.x, b.x, a.x) ? 'e' : ''
    return ((y + x) as CropHandle) || 'move'
  }
  private two() {
    const [a, b] = [...this.pointers.values()] as [Point, Point]
    return { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }
  private fromMiddle(p: Point): Point {
    const { room } = this.options
    return { x: p.x - room.x - room.width / 2, y: p.y - room.y - room.height / 2 }
  }

  private down = (e: PointerEvent) => {
    if (e.button > 0 || !this.shown) return
    // A field being typed in gives up its focus, as a press anywhere on a page does.
    if (document.activeElement instanceof HTMLElement && document.activeElement.matches('input, textarea')) document.activeElement.blur()
    const p = this.local(e)
    const touch = e.pointerType !== 'mouse'
    this.pointers.set(e.pointerId, p)
    try {
      this.canvas.setPointerCapture(e.pointerId)
    } catch {
      // The pointer is already gone.
    }
    const { tool, mask, pen } = this.editor.getState()
    if (this.pointers.size === 2) {
      const held = this.gesture.kind === 'layer' || this.gesture.kind === 'grip' ? this.gesture.layer : this.gesture.kind === 'empty' ? this.layerUnder(p, touch) : null // One finger on a layer is enough: it may be too small for two.
      if (this.gesture.kind === 'stroke') this.editor.cancelLive()
      else this.editor.commit()
      if (this.gesture.kind === 'mask') this.editor.setMask(mask!.slice(0, -1))
      if (held) this.editor.select(held.id)
      this.gesture = this.cropping ? { kind: 'done' } : { kind: 'pinch', layer: held && this.editor.selected, zoom: this.zoom, ...this.two() }
      return
    }
    if (this.pointers.size > 2) return
    this.travel.set(1)
    if (this.cropping) {
      const handle = this.cropHandle(p, touch)
      this.gesture = handle ? { kind: 'crop', start: p, crop: this.editor.doc.frame.crop, handle, view: this.shown } : { kind: 'done' }
    } else if (mask) {
      const at = this.inPhoto(p)
      this.editor.setMask([...mask, { width: (pen.width * 4 * this.editor.unit), points: [at.x, at.y] }])
      this.gesture = { kind: 'mask' }
    } else if (tool === 'draw') {
      const start = this.inPicture(p)
      this.gesture = { kind: 'stroke', start }
      this.editor.beginStroke(start)
    } else {
      const grip = this.gripUnder(p, touch)
      const layer = grip ? this.editor.selected : this.layerUnder(p, touch)
      this.gesture = grip && layer ? { kind: 'grip', start: p, layer, grip } : layer ? { kind: 'layer', start: p, layer, moved: false } : { kind: 'empty', start: p, zoom: this.zoom, moved: false }
    }
    this.invalidate()
  }

  private move = (e: PointerEvent) => {
    const p = this.local(e)
    const touch = e.pointerType !== 'mouse'
    if (!this.pointers.has(e.pointerId)) {
      if (!touch && this.shown) this.canvas.style.cursor = this.cursorAt(p)
      return
    }
    this.pointers.set(e.pointerId, p)
    const { gesture } = this
    const moved = (start: Point) => Math.hypot(p.x - start.x, p.y - start.y) >= (touch ? 8 : 3)
    switch (gesture.kind) {
      case 'pinch': {
        if (this.pointers.size < 2) return
        const now = this.two()
        const by = { scale: now.distance / gesture.distance, dx: now.middle.x - gesture.middle.x, dy: now.middle.y - gesture.middle.y }
        if (gesture.layer) pinchLayer(this.editor, gesture.layer, { scale: by.scale, turn: now.angle - gesture.angle, dx: by.dx / this.scale, dy: by.dy / this.scale })
        else {
          const at = this.fromMiddle(gesture.middle)
          const zoomed = zoomAt(gesture.zoom, gesture.zoom.scale * by.scale, at.x, at.y, this.options.room)
          this.zoom = clampZoom({ ...zoomed, x: zoomed.x + by.dx, y: zoomed.y + by.dy }, this.options.room)
        }
        break
      }
      case 'empty':
        if (!gesture.moved && !moved(gesture.start)) return
        gesture.moved = true
        this.zoom = clampZoom({ ...gesture.zoom, x: gesture.zoom.x + p.x - gesture.start.x, y: gesture.zoom.y + p.y - gesture.start.y }, this.options.room)
        break
      case 'layer': {
        if (!gesture.moved && !moved(gesture.start)) return
        if (!gesture.moved) {
          gesture.moved = true
          this.editor.select(gesture.layer.id)
        }
        const placed = place(gesture.layer, this.editor.doc.frame)
        const to = { x: placed.x + (p.x - gesture.start.x) / this.scale, y: placed.y + (p.y - gesture.start.y) / this.scale }
        const snapped = snapCentre(to, this.editor.doc.frame.crop, 6 / this.scale)
        this.guides = snapped.guides
        this.editor.move(gesture.layer, { ...placed, x: snapped.x, y: snapped.y }, true)
        break
      }
      case 'grip':
        dragGrip(this.editor, gesture.layer, gesture.grip, this.inPicture(gesture.start), this.inPicture(p))
        break
      case 'crop': {
        const scale = Math.hypot(gesture.view[0], gesture.view[1])
        const { frame } = this.editor.doc
        const crop = draggedCrop(this.editor.doc, gesture.crop, gesture.handle, (p.x - gesture.start.x) / scale, (p.y - gesture.start.y) / scale, 40 / scale)
        this.editor.setFrame({ ...frame, crop }, true)
        break
      }
      case 'stroke': {
        const events = e.getCoalescedEvents?.() ?? []
        this.editor.extendStroke((events.length ? events : [e]).map((event) => this.inPicture(this.local(event))), gesture.start)
        break
      }
      case 'mask': {
        const mask = this.editor.getState().mask!
        const last = mask.at(-1)!
        const at = this.inPhoto(p)
        this.editor.setMask([...mask.slice(0, -1), { ...last, points: [...last.points, at.x, at.y] }])
        break
      }
    }
    this.invalidate()
  }

  private up = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return
    const { gesture } = this
    const tap = e.type === 'pointerup'
    if (gesture.kind === 'stroke') this.editor.endStroke()
    else this.editor.commit()
    if (tap && (gesture.kind === 'layer' || gesture.kind === 'empty') && !gesture.moved) {
      const again = e.timeStamp - this.lastTap.time < 320 && Math.hypot(gesture.start.x - this.lastTap.at.x, gesture.start.y - this.lastTap.at.y) < 32
      this.lastTap = again ? { time: 0, at: gesture.start } : { time: e.timeStamp, at: gesture.start }
      if (gesture.kind === 'layer') {
        const was = this.editor.getState().selected === gesture.layer.id
        this.editor.select(gesture.layer.id)
        if (gesture.layer.type === 'text' && (again || was)) this.events().editText(gesture.layer.id)
      } else if (again) {
        const at = this.fromMiddle(gesture.start)
        this.zoom = this.zoom.scale > 1.01 ? { ...NO_ZOOM } : zoomAt(NO_ZOOM, 2.5, at.x, at.y, this.options.room)
      } else this.editor.select(null)
    }
    this.guides = { x: false, y: false }
    // The finger left on the glass after a pinch does nothing until it lifts.
    this.gesture = this.pointers.size ? { kind: 'done' } : { kind: 'idle' }
    this.invalidate()
  }

  private wheel = (e: WheelEvent) => {
    e.preventDefault()
    if (this.cropping || this.pointers.size) return
    const at = this.fromMiddle(this.local(e))
    this.travel.set(1)
    this.zoom = clampZoom(zoomAt(this.zoom, this.zoom.scale * Math.exp(-e.deltaY / (e.ctrlKey ? 100 : 200)), at.x, at.y, this.options.room), this.options.room)
    this.invalidate()
  }

  private cursorAt(p: Point): string {
    const { tool, mask } = this.editor.getState()
    if (mask || tool === 'draw') return 'crosshair'
    if (this.cropping) {
      const handle = this.cropHandle(p, false)
      return !handle ? '' : handle === 'move' ? 'move' : `${handle}-resize`
    }
    const grip = this.gripUnder(p, false)
    if (grip) return grip === 'w' || grip === 'e' ? 'ew-resize' : 'grab'
    return this.layerUnder(p, false) ? 'move' : this.zoom.scale > 1.01 ? 'grab' : ''
  }
}

function checkerPattern(ctx: CanvasRenderingContext2D, size: number): CanvasPattern {
  const tile = document.createElement('canvas')
  tile.width = tile.height = size * 2
  const c = tile.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, size * 2, size * 2)
  c.fillStyle = '#e3e5e1'
  c.fillRect(0, 0, size, size)
  c.fillRect(size, size, size, size)
  return ctx.createPattern(tile, 'repeat')!
}

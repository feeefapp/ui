/** Paints an edit document on a canvas: the same code for the screen and for the exported picture. Twin `paint.dart`. */
import type { DrawingLayer, EditDocument, EditLayer, EmojiLayer, ImageLayer, ShapeLayer, Stroke, TextLayer } from './document'
import { bendPoint, frameMatrix, layerBox, multiply, place, placedMatrix, type Box, type Matrix } from './geometry'
import { BASELINE, BURST, KIT_FONTS, emojiBox, layoutText, type EditorFont, type TextLayout } from './text-layout'

const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

/** Measures words in the editor's fonts and remembers the result until a font arrives. */
export class TextMeasurer {
  private context = document.createElement('canvas').getContext('2d')!
  private layouts = new WeakMap<TextLayer, TextLayout>()
  private ready = new Map<string, Promise<boolean>>()
  constructor(readonly fonts: readonly EditorFont[] = KIT_FONTS) {}

  css = (layer: TextLayer) => {
    const font = this.fonts.find((f) => f.id === layer.font) ?? this.fonts[0]!
    return `${layer.weight} ${layer.size}px "${font.family}", "IBM Plex Sans Arabic", sans-serif`
  }
  layout = (layer: TextLayer): TextLayout => {
    let layout = this.layouts.get(layer)
    if (!layout) {
      this.context.font = this.css(layer)
      this.layouts.set(layer, (layout = layoutText(layer, (line) => this.context.measureText(line).width)))
    }
    return layout
  }
  words = (layer: TextLayer | EmojiLayer) => (layer.type === 'text' ? this.layout(layer) : emojiBox(layer))
  box = (layer: EditLayer): Box => layerBox(layer, this.words)

  /** Resolves once every font in `doc` can be drawn; true when one just arrived, so what was measured before is stale. */
  async load(doc: EditDocument): Promise<boolean> {
    const arrived = await Promise.all(
      doc.layers.filter((layer) => layer.type === 'text').map((layer) => {
        const key = `${layer.font} ${layer.weight} ${[...new Set(layer.text)].sort().join('')}`
        const known = this.ready.get(key)
        if (known) return known.then(() => false)
        const css = this.css({ ...layer, size: 40 })
        const loading = Promise.resolve(this.fonts.find((f) => f.id === layer.font)?.load?.())
          .then(() => document.fonts.load(css, layer.text || ' '))
          .then((faces) => faces.length > 0, () => false)
        this.ready.set(key, loading)
        return loading
      })
    )
    if (arrived.some(Boolean)) this.layouts = new WeakMap()
    return arrived.some(Boolean)
  }
}

type Context = CanvasRenderingContext2D

const roundRect = (ctx: Context, x: number, y: number, width: number, height: number, radius: number) => {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
}

function burstPath(ctx: Context, side: number) {
  const outer = side / 2
  const at = (i: number) => {
    const r = i % 2 ? outer * BURST.inner : outer
    const a = (i * Math.PI) / BURST.points - Math.PI / 2
    return [Math.cos(a) * r, Math.sin(a) * r] as const
  }
  const mid = (i: number, t: number) => {
    const [ax, ay] = at(i)
    const [bx, by] = at(i + 1)
    return [ax + (bx - ax) * t, ay + (by - ay) * t] as const
  }
  // Every point is rounded: the sides stop short of it and a curve goes around.
  ctx.beginPath()
  ctx.moveTo(...mid(0, 0.3))
  for (let i = 1; i <= BURST.points * 2; i++) {
    ctx.lineTo(...mid(i - 1, 0.7))
    ctx.quadraticCurveTo(...at(i), ...mid(i, 0.3))
  }
  ctx.closePath()
}

function tagPath(ctx: Context, { width, height }: TextLayout, size: number, rtl: boolean) {
  const r = size * 0.22
  const nose = Math.min(height * 0.42, size * 0.9)
  const side = rtl ? -1 : 1
  const x = (value: number) => value * side
  ctx.beginPath()
  ctx.moveTo(x(-width / 2), 0)
  ctx.lineTo(x(-width / 2 + nose), -height / 2)
  ctx.arcTo(x(width / 2), -height / 2, x(width / 2), 0, r)
  ctx.arcTo(x(width / 2), height / 2, x(0), height / 2, r)
  ctx.lineTo(x(-width / 2 + nose), height / 2)
  ctx.closePath()
  // The string's hole.
  const hole = size * 0.13
  ctx.moveTo(x(-width / 2 + nose) + hole, 0)
  ctx.arc(x(-width / 2 + nose), 0, hole, 0, Math.PI * 2, true)
}

function paintText(ctx: Context, layer: TextLayer, text: TextMeasurer) {
  const layout = text.layout(layer)
  const { size } = layer
  ctx.fillStyle = layer.accent
  if (layer.style === 'label' || layer.style === 'soft') {
    roundRect(ctx, -layout.width / 2, -layout.height / 2, layout.width, layout.height, size * 0.28)
    const alpha = ctx.globalAlpha
    if (layer.style === 'soft') ctx.globalAlpha = alpha * 0.55
    ctx.fill()
    ctx.globalAlpha = alpha
  } else if (layer.style === 'circle') {
    ctx.beginPath()
    ctx.arc(0, 0, layout.width / 2, 0, Math.PI * 2)
    ctx.fill()
  } else if (layer.style === 'burst') {
    burstPath(ctx, layout.width)
    ctx.fill()
  } else if (layer.style === 'tag') {
    tagPath(ctx, layout, size, layout.rtl)
    ctx.fill('evenodd')
  }
  ctx.font = text.css(layer)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.direction = layout.rtl ? 'rtl' : 'ltr'
  ctx.fillStyle = layer.color
  // A tag's words sit past its hole.
  const shift = layer.style === 'tag' ? size * 0.35 * (layout.rtl ? -1 : 1) : 0
  const toEnd = layer.align === 'center' ? 0.5 : (layer.align === 'end') !== layout.rtl ? 1 : 0
  layout.lines.forEach((line, i) => {
    const x = -layout.words.width / 2 + (layout.words.width - line.width) * toEnd + shift
    const y = -layout.words.height / 2 + layout.lineHeight * i + size * BASELINE
    if (layer.style === 'outline') {
      ctx.strokeStyle = layer.accent
      ctx.lineWidth = size * 0.18
      ctx.lineJoin = 'round'
      ctx.strokeText(line.text, x, y)
    }
    ctx.fillText(line.text, x, y)
  })
}

function paintEmoji(ctx: Context, layer: EmojiLayer) {
  ctx.font = `${layer.size}px ${EMOJI}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.direction = 'ltr'
  ctx.fillStyle = '#000'
  ctx.fillText(layer.text, 0, layer.size * 0.35)
}

function paintImage(ctx: Context, layer: ImageLayer, image: CanvasImageSource | undefined) {
  const { width, height } = layer
  const radius = layer.radius * Math.min(width, height)
  if (!image) {
    roundRect(ctx, -width / 2, -height / 2, width, height, radius)
    ctx.fillStyle = 'rgb(128 128 128 / 30%)'
    ctx.fill()
    return
  }
  ctx.save()
  if (radius) {
    roundRect(ctx, -width / 2, -height / 2, width, height, radius)
    ctx.clip()
  }
  ctx.drawImage(image, -width / 2, -height / 2, width, height)
  ctx.restore()
}

function paintShape(ctx: Context, layer: ShapeLayer) {
  const { width, height, stroke } = layer
  ctx.strokeStyle = ctx.fillStyle = layer.color
  ctx.lineWidth = stroke
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  if (layer.kind === 'rect') ctx.roundRect(-width / 2, -height / 2, width, height, Math.min(stroke * 1.5, width / 2, height / 2))
  else if (layer.kind === 'ellipse') ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2)
  else {
    const control = bendPoint(layer).y * 2
    ctx.moveTo(-width / 2, 0)
    ctx.quadraticCurveTo(0, control, width / 2, 0)
    if (layer.kind === 'arrow') {
      const head = Math.min(stroke * 3.6, width * 0.5)
      const tangent = Math.atan2(-control, width / 2)
      for (const side of [1, -1]) {
        const a = tangent + Math.PI + (side * Math.PI) / 5
        ctx.moveTo(width / 2 + Math.cos(a) * head, Math.sin(a) * head)
        ctx.lineTo(width / 2, 0)
      }
    }
  }
  if (layer.filled) ctx.fill()
  ctx.stroke()
}

/** One stroke, smoothed through the middles of its points. */
export function strokePath(ctx: Context, points: readonly number[]) {
  ctx.beginPath()
  ctx.moveTo(points[0]!, points[1]!)
  for (let i = 2; i + 3 < points.length; i += 2)
    ctx.quadraticCurveTo(points[i]!, points[i + 1]!, (points[i]! + points[i + 2]!) / 2, (points[i + 1]! + points[i + 3]!) / 2)
  // A tap leaves a dot.
  ctx.lineTo(points[points.length - 2]! + (points.length === 2 ? 0.01 : 0), points[points.length - 1]!)
}

export function paintStroke(ctx: Context, stroke: Stroke, scale: number) {
  ctx.save()
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth = stroke.width
  ctx.strokeStyle = stroke.color
  strokePath(ctx, stroke.points)
  if (stroke.brush === 'eraser') ctx.globalCompositeOperation = 'destination-out'
  if (stroke.brush === 'marker') ctx.globalAlpha *= 0.5
  if (stroke.brush === 'neon') {
    ctx.shadowColor = stroke.color
    ctx.shadowBlur = stroke.width * 2 * scale
    ctx.stroke()
    ctx.stroke()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = stroke.width * 0.45
  }
  ctx.stroke()
  ctx.restore()
}

let spare: HTMLCanvasElement | null = null
/** Paints several overlapping things as one, then puts them down with one opacity. */
export function grouped(ctx: Context, opacity: number, paint: (ctx: Context) => void) {
  const canvas = spare ?? document.createElement('canvas')
  spare = null
  if (canvas.width !== ctx.canvas.width || canvas.height !== ctx.canvas.height) {
    canvas.width = ctx.canvas.width
    canvas.height = ctx.canvas.height
  }
  const group = canvas.getContext('2d')!
  group.setTransform(1, 0, 0, 1, 0, 0)
  group.clearRect(0, 0, canvas.width, canvas.height)
  group.setTransform(ctx.getTransform())
  paint(group)
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = opacity
  ctx.drawImage(canvas, 0, 0)
  ctx.restore()
  spare = canvas
}

function paintDrawing(ctx: Context, layer: DrawingLayer, scale: number) {
  for (const stroke of layer.strokes) paintStroke(ctx, stroke, scale)
}

export type PaintInput = {
  doc: EditDocument
  /** From the kept picture to the canvas's pixels. */
  view: Matrix
  /** The photo with its colours already graded. */
  photo: CanvasImageSource
  /** An image layer's picture, once it is loaded. */
  image: (source: string) => CanvasImageSource | undefined
  text: TextMeasurer
  /** False shows the photo beyond the crop too. Default true. */
  clip?: boolean
  /** Paints behind everything, where the picture is see-through. */
  behind?: (ctx: Context) => void
}

export function paintDocument(ctx: Context, { doc, view, photo, image, text, clip = true, behind }: PaintInput) {
  const { width, height } = doc.frame.crop
  ctx.save()
  ctx.setTransform(...view)
  if (clip) {
    ctx.beginPath()
    ctx.rect(0, 0, width, height)
    ctx.clip()
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.setTransform(...multiply(view, frameMatrix(doc.frame)))
  ctx.drawImage(photo, -doc.photo.width / 2, -doc.photo.height / 2, doc.photo.width, doc.photo.height)
  ctx.setTransform(...view)
  const vignette = doc.adjust.vignette ?? 0
  if (vignette > 0) {
    const far = Math.hypot(width, height) / 2
    const shade = ctx.createRadialGradient(width / 2, height / 2, far * 0.4, width / 2, height / 2, far)
    shade.addColorStop(0, 'rgb(0 0 0 / 0)')
    shade.addColorStop(0.5, `rgb(0 0 0 / ${0.22 * vignette})`)
    shade.addColorStop(1, `rgb(0 0 0 / ${0.8 * vignette})`)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, width, height)
  }
  ctx.globalCompositeOperation = 'destination-over'
  if (doc.background) {
    ctx.fillStyle = doc.background
    ctx.fillRect(0, 0, width, height)
  } else behind?.(ctx)
  ctx.globalCompositeOperation = 'source-over'
  for (const layer of doc.layers) {
    if (layer.hidden || layer.opacity <= 0) continue
    const matrix = multiply(view, placedMatrix(place(layer, doc.frame)))
    ctx.setTransform(...matrix)
    const scale = Math.hypot(matrix[0], matrix[1])
    const paint = (to: Context) => {
      if (layer.type === 'text') paintText(to, layer, text)
      else if (layer.type === 'emoji') paintEmoji(to, layer)
      else if (layer.type === 'image') paintImage(to, layer, image(layer.source))
      else if (layer.type === 'shape') paintShape(to, layer)
      else paintDrawing(to, layer, scale)
    }
    const erased = layer.type === 'drawing' && layer.strokes.some((stroke) => stroke.brush === 'eraser')
    if (erased || layer.opacity < 1) grouped(ctx, layer.opacity, paint)
    else paint(ctx)
  }
  ctx.restore()
}

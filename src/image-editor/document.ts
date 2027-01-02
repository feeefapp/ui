/**
 * The edit document: everything done to a picture, as plain JSON. The picture itself is never touched, so a saved
 * document opens again with every layer still movable. React and Flutter read and write the same document
 * (`flutter/lib/image_editor/document.dart`); docs/engineering/image-editor.md has the format.
 *
 * Lengths and positions are in the photo's own pixels with the origin at its centre, angles in degrees clockwise.
 */

export const EDIT_VERSION = 1

/** The part of the photo that is kept, and how it is turned. */
export type EditFrame = {
  /** Quarter turns clockwise. */
  turns: 0 | 1 | 2 | 3
  /** Mirrored left to right, before it is turned. */
  flip: boolean
  /** Straightening, -45 to 45. */
  angle: number
  /** What is kept, in the turned photo: its centre (from the photo's centre) and its size. */
  crop: { x: number; y: number; width: number; height: number }
  /** The shape the crop is held to (width / height), or null when free. */
  ratio: number | null
  /** The whole photo stays and the crop may be larger than it: the background shows around it. */
  pad: boolean
}

/** Colour settings, each -1 to 1 with 0 as the photo is (fade, sharpness and vignette only go up). */
export const ADJUSTMENTS = ['brightness', 'contrast', 'saturation', 'warmth', 'shadows', 'highlights', 'sharpness', 'fade', 'vignette'] as const
export type Adjustment = (typeof ADJUSTMENTS)[number]
export type Adjust = Partial<Record<Adjustment, number>>

type LayerBase = {
  id: string
  /** Where its centre is. */
  x: number
  y: number
  rotation: number
  scale: number
  opacity: number
  hidden?: boolean
  locked?: boolean
}

/** How words are set: bare, on a filled or see-through label, outlined, or on a price badge. */
export const TEXT_STYLES = ['plain', 'label', 'soft', 'outline', 'burst', 'tag', 'circle'] as const
export type TextStyle = (typeof TEXT_STYLES)[number]

export type TextLayer = LayerBase & {
  type: 'text'
  text: string
  /** Font size. */
  size: number
  /** Id of one of the editor's fonts. */
  font: string
  weight: number
  color: string
  /** The label, badge or outline behind the words. */
  accent: string
  style: TextStyle
  align: 'start' | 'center' | 'end'
  /** Lines wrap at this width; null keeps them as typed. */
  width: number | null
}
export type EmojiLayer = LayerBase & { type: 'emoji'; text: string; size: number }
export type ImageLayer = LayerBase & {
  type: 'image'
  source: string
  width: number
  height: number
  /** Corner radius, as a share of the shorter side (0 to 0.5). */
  radius: number
}
export const SHAPES = ['arrow', 'line', 'rect', 'ellipse'] as const
export type ShapeKind = (typeof SHAPES)[number]
export type ShapeLayer = LayerBase & {
  type: 'shape'
  kind: ShapeKind
  /** An arrow or a line runs along its width, toward +x; its height is 0. */
  width: number
  height: number
  /** How far an arrow or line bows, as a share of its length. */
  bend: number
  color: string
  stroke: number
  filled: boolean
}
export const BRUSHES = ['pen', 'marker', 'neon', 'eraser'] as const
export type Brush = (typeof BRUSHES)[number]
/** One movement of the finger. `points` is x, y, x, y… from the layer's centre. */
export type Stroke = { brush: Brush; color: string; width: number; points: number[] }
export type DrawingLayer = LayerBase & { type: 'drawing'; strokes: Stroke[] }

export type EditLayer = TextLayer | EmojiLayer | ImageLayer | ShapeLayer | DrawingLayer

export type EditDocument = {
  version: typeof EDIT_VERSION
  /** The photo: an address, or `asset:<id>` for bytes the editor holds. */
  photo: { source: string; width: number; height: number }
  frame: EditFrame
  /** Behind see-through parts and around a padded photo; null leaves them see-through. */
  background: string | null
  adjust: Adjust
  filter: { id: string; strength: number } | null
  /** Back to front. */
  layers: EditLayer[]
}

export const fullFrame = (width: number, height: number): EditFrame => ({
  turns: 0, flip: false, angle: 0, crop: { x: 0, y: 0, width, height }, ratio: null, pad: false,
})

export const createDocument = (source: string, width: number, height: number): EditDocument => ({
  version: EDIT_VERSION, photo: { source, width, height }, frame: fullFrame(width, height), background: null, adjust: {}, filter: null, layers: [],
})

/** True when nothing was done to the photo. */
export const isUntouched = (doc: EditDocument) =>
  JSON.stringify({ ...doc, photo: 0 }) === JSON.stringify({ ...createDocument('', doc.photo.width, doc.photo.height), photo: 0 })

let counter = 0
/** An id unique in one document, also after it was saved and opened again. */
export const layerId = () => `l${Date.now().toString(36)}${(counter++).toString(36)}`

/** The defaults every new layer starts from. */
export const layerBase = () => ({ id: layerId(), x: 0, y: 0, rotation: 0, scale: 1, opacity: 1 })

const num = (value: unknown, fallback: number, min = -Infinity, max = Infinity) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
const str = (value: unknown, fallback: string) => (typeof value === 'string' ? value : fallback)
const oneOf = <T,>(value: unknown, all: readonly T[], fallback: T) => (all.includes(value as T) ? (value as T) : fallback)
const record = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {})

function parseLayer(value: unknown): EditLayer | null {
  const raw = record(value)
  const base: LayerBase = {
    id: str(raw.id, '') || layerId(),
    x: num(raw.x, 0), y: num(raw.y, 0), rotation: num(raw.rotation, 0), scale: num(raw.scale, 1, 0.01, 100), opacity: num(raw.opacity, 1, 0, 1),
    ...(raw.hidden === true && { hidden: true }),
    ...(raw.locked === true && { locked: true }),
  }
  switch (raw.type) {
    case 'text':
      return {
        ...base, type: 'text', text: str(raw.text, ''), size: num(raw.size, 48, 1), font: str(raw.font, 'plex'), weight: num(raw.weight, 700, 100, 900),
        color: str(raw.color, '#ffffff'), accent: str(raw.accent, '#17261b'), style: oneOf(raw.style, TEXT_STYLES, 'plain'),
        align: oneOf(raw.align, ['start', 'center', 'end'] as const, 'center'), width: raw.width == null ? null : num(raw.width, 400, 1),
      }
    case 'emoji':
      return raw.text ? { ...base, type: 'emoji', text: str(raw.text, ''), size: num(raw.size, 96, 1) } : null
    case 'image':
      return raw.source
        ? { ...base, type: 'image', source: str(raw.source, ''), width: num(raw.width, 1, 1), height: num(raw.height, 1, 1), radius: num(raw.radius, 0, 0, 0.5) }
        : null
    case 'shape':
      return {
        ...base, type: 'shape', kind: oneOf(raw.kind, SHAPES, 'rect'), width: num(raw.width, 1, 1), height: num(raw.height, 0, 0), bend: num(raw.bend, 0, -1, 1),
        color: str(raw.color, '#ffffff'), stroke: num(raw.stroke, 8, 0.1), filled: raw.filled === true,
      }
    case 'drawing':
      return {
        ...base, type: 'drawing',
        strokes: (Array.isArray(raw.strokes) ? raw.strokes : []).map(record).map((s) => ({
          brush: oneOf(s.brush, BRUSHES, 'pen'), color: str(s.color, '#ffffff'), width: num(s.width, 8, 0.1),
          points: (Array.isArray(s.points) ? s.points : []).filter((p): p is number => typeof p === 'number' && Number.isFinite(p)),
        })).filter((s) => s.points.length >= 2),
      }
    default:
      return null
  }
}

/**
 * Reads a saved document. Anything missing or out of range takes its default and a layer of an unknown type is left out;
 * null when it is not an edit document, or was written by a newer editor.
 */
export function parseDocument(value: unknown): EditDocument | null {
  const raw = record(value)
  const photo = record(raw.photo)
  const width = num(photo.width, 0)
  const height = num(photo.height, 0)
  if (raw.version !== EDIT_VERSION || !photo.source || width <= 0 || height <= 0) return null
  const frame = record(raw.frame)
  const crop = record(frame.crop)
  const turns = oneOf(frame.turns, [0, 1, 2, 3] as const, 0)
  const side = turns % 2 === 1
  const adjust: Adjust = {}
  for (const key of ADJUSTMENTS) {
    const amount = num(record(raw.adjust)[key], 0, -1, 1)
    if (amount) adjust[key] = amount
  }
  const filter = record(raw.filter)
  return {
    version: EDIT_VERSION,
    photo: { source: str(photo.source, ''), width, height },
    frame: {
      turns, flip: frame.flip === true, angle: num(frame.angle, 0, -45, 45),
      crop: { x: num(crop.x, 0), y: num(crop.y, 0), width: num(crop.width, side ? height : width, 1), height: num(crop.height, side ? width : height, 1) },
      ratio: frame.ratio == null ? null : num(frame.ratio, 1, 0.05, 20), pad: frame.pad === true,
    },
    background: typeof raw.background === 'string' ? raw.background : null,
    adjust,
    filter: filter.id ? { id: str(filter.id, ''), strength: num(filter.strength, 1, 0, 1) } : null,
    layers: (Array.isArray(raw.layers) ? raw.layers : []).map(parseLayer).filter((layer) => layer != null),
  }
}

/** Every picture a document needs: the photo and its image layers. */
export const documentSources = (doc: EditDocument) => [
  ...new Set([doc.photo.source, ...doc.layers.flatMap((layer) => (layer.type === 'image' ? [layer.source] : []))]),
]

/** The document with its pictures at other addresses (`asset:` ones after they were uploaded). */
export const withSources = (doc: EditDocument, to: (source: string) => string): EditDocument => ({
  ...doc,
  photo: { ...doc.photo, source: to(doc.photo.source) },
  layers: doc.layers.map((layer) => (layer.type === 'image' ? { ...layer, source: to(layer.source) } : layer)),
})

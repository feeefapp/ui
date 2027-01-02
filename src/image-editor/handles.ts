/** The grips of the selected layer and what dragging them does. Pure; twin `handles.dart`. */
import type { EditLayer, ShapeLayer, TextLayer } from './document'
import { apply, bendPoint, invert, multiply, normalAngle, place, placedMatrix, placement, type Box, type Matrix, type Placed, type Point } from './geometry'
import type { ImageEditorController } from './controller'

export type Grip = 'nw' | 'ne' | 'se' | 'sw' | 'w' | 'e' | 'start' | 'end' | 'bend'
export type Grips = { points: [Grip, Point][]; outline: Point[] }

const isLine = (layer: ShapeLayer) => layer.kind === 'arrow' || layer.kind === 'line'

/** Where the grips are on screen. `matrix` takes the layer there; a small layer gets room around it for a finger. */
export function gripsOf(layer: EditLayer, box: Box, matrix: Matrix): Grips {
  const at = (x: number, y: number) => apply(matrix, { x, y })
  if (layer.type === 'shape' && isLine(layer)) {
    const bend = bendPoint(layer)
    return { outline: [], points: [['start', at(-layer.width / 2, 0)], ['end', at(layer.width / 2, 0)], ['bend', at(bend.x, bend.y)]] }
  }
  const scale = Math.hypot(matrix[0], matrix[1]) || 1
  const pad = (length: number) => Math.max(6, (40 - length * scale) / 2) / scale
  const px = pad(box.width)
  const py = pad(box.height)
  const [left, top, right, bottom] = [box.x - px, box.y - py, box.x + box.width + px, box.y + box.height + py]
  const outline = [at(left, top), at(right, top), at(right, bottom), at(left, bottom)]
  const points: [Grip, Point][] = [['nw', outline[0]!], ['ne', outline[1]!], ['se', outline[2]!], ['sw', outline[3]!]]
  if (layer.type === 'text' && box.width * scale > 60) points.push(['w', at(left, box.y + box.height / 2)], ['e', at(right, box.y + box.height / 2)])
  return { outline, points }
}

/** The grip under `p`, the nearest when several are. */
export function gripAt(grips: Grips, p: Point, reach: number): Grip | null {
  let best: Grip | null = null
  let nearest = reach
  for (const [grip, at] of grips.points) {
    const distance = Math.hypot(at.x - p.x, at.y - p.y)
    if (distance <= nearest) {
      nearest = distance
      best = grip
    }
  }
  return best
}

/** Straightens an angle that is nearly upright, level or diagonal. */
export function snapAngle(degrees: number, within = 4): number {
  const near = Math.round(degrees / 45) * 45
  return Math.abs(degrees - near) <= within ? normalAngle(near) : normalAngle(degrees)
}

/** Drags a grip of `layer` (as it was when the drag began) from `from` to `to`, both in the kept picture. */
export function dragGrip(editor: ImageEditorController, layer: EditLayer, grip: Grip, from: Point, to: Point) {
  const { frame } = editor.doc
  const placed = place(layer, frame)
  if (layer.type === 'shape' && grip !== 'bend') {
    const matrix = placedMatrix(placed)
    if (isLine(layer)) {
      const ends = [apply(matrix, { x: -layer.width / 2, y: 0 }), apply(matrix, { x: layer.width / 2, y: 0 })] as const
      const [a, b] = grip === 'start' ? [to, ends[1]] : [ends[0], to]
      const width = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y) / layer.scale)
      const rotation = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + (placed.mirror ? 180 : 0)
      editor.update<ShapeLayer>(layer.id, { width }, true)
      editor.move({ ...layer, width }, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, rotation, scale: layer.scale }, true)
      return
    }
    // A box keeps its opposite corner.
    const signs = { x: grip.endsWith('e') ? 1 : -1, y: grip.startsWith('s') ? 1 : -1 }
    const level = placement(placed.x, placed.y, placed.rotation, placed.scale)
    const grabbed = apply(invert(level), from)
    const now = apply(invert(level), to)
    const fixed = { x: (-signs.x * layer.width) / 2, y: (-signs.y * layer.height) / 2 }
    const corner = { x: (signs.x * layer.width) / 2 + now.x - grabbed.x, y: (signs.y * layer.height) / 2 + now.y - grabbed.y }
    const min = layer.stroke
    const width = Math.max(min, signs.x * (corner.x - fixed.x))
    const height = Math.max(min, signs.y * (corner.y - fixed.y))
    const centre = apply(level, { x: fixed.x + (signs.x * width) / 2, y: fixed.y + (signs.y * height) / 2 })
    editor.update<ShapeLayer>(layer.id, { width, height }, true)
    editor.move(layer, { ...placed, ...centre }, true)
    return
  }
  const local = (p: Point) => apply(invert(placedMatrix(placed)), p)
  if (grip === 'bend' && layer.type === 'shape') {
    const bend = Math.min(1, Math.max(-1, (2 * local(to).y) / layer.width))
    editor.update<ShapeLayer>(layer.id, { bend: Math.abs(bend) < 0.03 ? 0 : bend }, true)
  } else if ((grip === 'w' || grip === 'e') && layer.type === 'text') {
    // From the width it had, or from where the grip is when its lines were free.
    const [grabbed, now] = [Math.abs(local(from).x), Math.abs(local(to).x)]
    editor.update<TextLayer>(layer.id, { width: Math.max(layer.size, 2 * ((layer.width ?? 2 * grabbed) / 2 + now - grabbed)) }, true)
  } else {
    const angle = (p: Point) => (Math.atan2(p.y - placed.y, p.x - placed.x) * 180) / Math.PI
    const reach = (p: Point) => Math.hypot(p.x - placed.x, p.y - placed.y)
    editor.move(layer, {
      ...placed, scale: placed.scale * (reach(to) / Math.max(1e-3, reach(from))), rotation: snapAngle(placed.rotation + angle(to) - angle(from)),
    }, true)
  }
}

/** Two fingers on a layer: it follows, grows and turns with them. */
export function pinchLayer(editor: ImageEditorController, layer: EditLayer, by: { dx: number; dy: number; scale: number; turn: number }) {
  const placed = place(layer, editor.doc.frame)
  editor.move(layer, { x: placed.x + by.dx, y: placed.y + by.dy, scale: placed.scale * by.scale, rotation: snapAngle(placed.rotation + by.turn) }, true)
}

/** Holds a moved layer's centre to the picture's middle when it is near; says which guides to show. */
export function snapCentre(at: Point, size: { width: number; height: number }, within: number): Point & { guides: { x: boolean; y: boolean } } {
  const x = Math.abs(at.x - size.width / 2) <= within
  const y = Math.abs(at.y - size.height / 2) <= within
  return { x: x ? size.width / 2 : at.x, y: y ? size.height / 2 : at.y, guides: { x, y } }
}

/** The topmost layer under `p` (in the kept picture), skipping hidden and locked ones. */
export function layerAt(editor: ImageEditorController, boxOf: (layer: EditLayer) => Box, p: Point, slop: number, touches: (layer: EditLayer, box: Box, p: Point, slop: number) => boolean): EditLayer | null {
  const { layers, frame } = editor.doc
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]!
    if (layer.hidden || layer.locked) continue
    const matrix = placedMatrix(place(layer, frame))
    if (touches(layer, boxOf(layer), apply(invert(matrix), p), slop / layer.scale)) return layer
  }
  return null
}

export const layerMatrix = (view: Matrix, placed: Placed): Matrix => multiply(view, placedMatrix(placed))

/** Where things are: the photo's own space (see document.ts), the kept frame, and the screen. Pure; twin `geometry.dart`. */
import type { DrawingLayer, EditDocument, EditFrame, EditLayer, ShapeLayer } from './document'

export type Point = { x: number; y: number }
export type Box = { x: number; y: number; width: number; height: number }
/** x' = a x + c y + e, y' = b x + d y + f: the order of `CanvasRenderingContext2D.setTransform`. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number]

const RAD = Math.PI / 180

export const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
]
export function invert(m: Matrix): Matrix {
  const det = m[0] * m[3] - m[1] * m[2]
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det]
}
export const apply = (m: Matrix, p: Point): Point => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] })
/** Moves to `x`, `y`, turns by `rotation` degrees and scales; `mirror` flips left to right first. */
export const placement = (x: number, y: number, rotation: number, scale: number, mirror = false): Matrix => {
  const cos = Math.cos(rotation * RAD) * scale
  const sin = Math.sin(rotation * RAD) * scale
  return mirror ? [-cos, -sin, -sin, cos, x, y] : [cos, sin, -sin, cos, x, y]
}
/** -180 to 180. */
export const normalAngle = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180

export const frameAngle = (frame: EditFrame) => frame.turns * 90 + frame.angle
/** The photo's size once it is turned. */
export const turnedSize = (doc: EditDocument) =>
  doc.frame.turns % 2 ? { width: doc.photo.height, height: doc.photo.width } : { width: doc.photo.width, height: doc.photo.height }

/** From the photo to the turned photo, both centred on the photo's centre: what the crop is measured in. */
export const turnMatrix = (frame: EditFrame): Matrix => placement(0, 0, frameAngle(frame), 1, frame.flip)
/** From the photo to the kept picture, whose top left is 0, 0. */
export function frameMatrix(frame: EditFrame): Matrix {
  const { x, y, width, height } = frame.crop
  return multiply([1, 0, 0, 1, width / 2 - x, height / 2 - y], turnMatrix(frame))
}

/** A layer as the kept picture shows it. Words and pictures are never mirrored; drawings and arrows turn with the photo. */
export type Placed = { x: number; y: number; rotation: number; scale: number; mirror: boolean }
export function place(layer: EditLayer, frame: EditFrame): Placed {
  const at = apply(frameMatrix(frame), layer)
  const turn = frameAngle(frame)
  return {
    ...at, scale: layer.scale, rotation: normalAngle(frame.flip ? turn - layer.rotation : turn + layer.rotation),
    mirror: frame.flip && (layer.type === 'shape' || layer.type === 'drawing'),
  }
}
/** The other way: what a layer's own position must be to be seen there. */
export function unplace(placed: Pick<Placed, 'x' | 'y' | 'rotation'>, frame: EditFrame): { x: number; y: number; rotation: number } {
  const turn = frameAngle(frame)
  return { ...apply(invert(frameMatrix(frame)), placed), rotation: normalAngle(frame.flip ? turn - placed.rotation : placed.rotation - turn) }
}
export const placedMatrix = (p: Placed): Matrix => placement(p.x, p.y, p.rotation, p.scale, p.mirror)

// The frame ---------------------------------------------------------------------------------------------------------

/** The smallest upright box around the turned photo. */
export function turnedBounds(doc: EditDocument): { width: number; height: number } {
  const { width, height } = turnedSize(doc)
  const cos = Math.cos(doc.frame.angle * RAD)
  const sin = Math.abs(Math.sin(doc.frame.angle * RAD))
  return { width: width * cos + height * sin, height: width * sin + height * cos }
}

/** The crop moved and, when it must be, shrunk around its centre until it lies inside the photo. */
export function insideCrop(doc: EditDocument, crop: EditFrame['crop']): EditFrame['crop'] {
  if (doc.frame.pad) return crop
  const size = turnedSize(doc)
  const back = placement(0, 0, -doc.frame.angle, 1)
  const half = { x: size.width / 2, y: size.height / 2 }
  // The crop's half extents along the photo's own sides.
  const cos = Math.cos(doc.frame.angle * RAD)
  const sin = Math.abs(Math.sin(doc.frame.angle * RAD))
  const ex = (crop.width * cos + crop.height * sin) / 2
  const ey = (crop.width * sin + crop.height * cos) / 2
  const shrink = Math.min(1, half.x / ex, half.y / ey)
  const centre = apply(back, crop)
  const clamp = (value: number, limit: number) => Math.min(Math.max(value, -limit), limit)
  const moved = apply(invert(back), {
    x: clamp(centre.x, Math.max(0, half.x - ex * shrink)), y: clamp(centre.y, Math.max(0, half.y - ey * shrink)),
  })
  return { ...moved, width: crop.width * shrink, height: crop.height * shrink }
}

/** The largest crop of a shape (the photo's own when null); with `pad`, the smallest one around the whole photo. */
export function cropFor(doc: EditDocument, ratio: number | null): EditFrame['crop'] {
  const bounds = turnedBounds(doc)
  const size = turnedSize(doc)
  const shape = ratio ?? size.width / size.height
  if (doc.frame.pad) {
    const width = Math.max(bounds.width, bounds.height * shape)
    return { x: 0, y: 0, width, height: width / shape }
  }
  const width = Math.max(bounds.width, bounds.height * shape)
  return insideCrop(doc, { x: 0, y: 0, width, height: width / shape })
}

/** A quarter turn clockwise; the crop turns with the photo. */
export function turnedFrame(frame: EditFrame): EditFrame {
  const { x, y, width, height } = frame.crop
  return {
    ...frame, turns: ((frame.turns + 1) % 4) as EditFrame['turns'], crop: { x: -y, y: x, width: height, height: width },
    ratio: frame.ratio && 1 / frame.ratio,
  }
}
/** Mirrored as it is seen. */
export const flippedFrame = (frame: EditFrame): EditFrame => ({
  ...frame, flip: !frame.flip, turns: ((4 - frame.turns) % 4) as EditFrame['turns'], angle: -frame.angle || 0, crop: { ...frame.crop, x: -frame.crop.x || 0 },
})

export type CropHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'move'
/** The crop after a drag of (`dx`, `dy`) on one of its handles, held to the shape and inside the photo. */
export function draggedCrop(doc: EditDocument, start: EditFrame['crop'], handle: CropHandle, dx: number, dy: number, min: number): EditFrame['crop'] {
  if (handle === 'move') return insideCrop(doc, { ...start, x: start.x + dx, y: start.y + dy })
  const { ratio } = doc.frame
  const sx = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0
  const sy = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0
  let width = Math.max(min, start.width + sx * dx)
  let height = Math.max(min, start.height + sy * dy)
  if (ratio) {
    if (!sx || (sy && height * ratio > width)) width = height * ratio
    else height = width / ratio
  }
  // The opposite side stays where it is; grow only as far as the photo goes.
  const at = (t: number) => {
    const w = start.width + (width - start.width) * t
    const h = start.height + (height - start.height) * t
    return { x: start.x + (sx * (w - start.width)) / 2, y: start.y + (sy * (h - start.height)) / 2, width: w, height: h }
  }
  const fits = (crop: EditFrame['crop']) => {
    const inside = insideCrop(doc, crop)
    return Math.abs(inside.x - crop.x) + Math.abs(inside.y - crop.y) + Math.abs(inside.width - crop.width) < 0.01
  }
  if (fits(at(1))) return at(1)
  let low = 0
  let high = 1
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2
    if (fits(at(mid))) low = mid
    else high = mid
  }
  return at(low)
}

// Layers ------------------------------------------------------------------------------------------------------------

/** The middle of an arrow or line, where it bows most. */
export const bendPoint = (layer: ShapeLayer): Point => ({ x: 0, y: (layer.bend * layer.width) / 2 })

/** A point on an arrow or line, 0 at its start and 1 at its tip. */
export function curvePoint(layer: ShapeLayer, t: number): Point {
  return { x: (t - 0.5) * layer.width, y: 2 * (1 - t) * t * layer.bend * layer.width }
}

/** What a drawing covers, from its centre. */
export function strokesBounds(layer: DrawingLayer): Box {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const stroke of layer.strokes) {
    if (stroke.brush === 'eraser') continue
    const pad = stroke.width / 2
    for (let i = 0; i + 1 < stroke.points.length; i += 2) {
      left = Math.min(left, stroke.points[i]! - pad)
      right = Math.max(right, stroke.points[i]! + pad)
      top = Math.min(top, stroke.points[i + 1]! - pad)
      bottom = Math.max(bottom, stroke.points[i + 1]! + pad)
    }
  }
  return left > right ? { x: 0, y: 0, width: 0, height: 0 } : { x: left, y: top, width: right - left, height: bottom - top }
}

/** The drawing with its centre in its middle again, so it turns and grows around it. It looks the same. */
export function recentred(layer: DrawingLayer): DrawingLayer {
  const box = strokesBounds(layer)
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const at = apply(placement(layer.x, layer.y, layer.rotation, layer.scale), centre)
  const round = (value: number) => Math.round(value * 10) / 10
  return {
    ...layer, ...at,
    strokes: layer.strokes.map((s) => ({ ...s, points: s.points.map((value, i) => round(value - (i % 2 ? centre.y : centre.x))) })),
  }
}

/** A layer's box before it is placed; `words` measures the ones that hold text. */
export function layerBox(layer: EditLayer, words: (layer: Extract<EditLayer, { text: string }>) => { width: number; height: number }): Box {
  if (layer.type === 'drawing') return strokesBounds(layer)
  const centred = (width: number, height: number, y = 0) => ({ x: -width / 2, y: -height / 2 + y, width, height })
  if (layer.type === 'image') return centred(layer.width, layer.height)
  if (layer.type === 'shape') {
    if (layer.kind === 'rect' || layer.kind === 'ellipse') return centred(layer.width + layer.stroke, layer.height + layer.stroke)
    const bow = Math.abs(bendPoint(layer).y)
    return centred(layer.width + layer.stroke, bow + layer.stroke * 2, bendPoint(layer).y / 2)
  }
  const size = words(layer)
  return centred(size.width, size.height)
}

const distanceTo = (p: Point, a: Point, b: Point) => {
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
  const t = length ? Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / length)) : 0
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y))
}

/** Whether `p` (in the layer's own space) touches it, give or take `slop`. Lines and drawings answer on their ink, not their box. */
export function touches(layer: EditLayer, box: Box, p: Point, slop: number): boolean {
  if (p.x < box.x - slop || p.y < box.y - slop || p.x > box.x + box.width + slop || p.y > box.y + box.height + slop) return false
  if (layer.type === 'drawing')
    return layer.strokes.some((stroke) => {
      if (stroke.brush === 'eraser') return false
      const at = (i: number) => ({ x: stroke.points[i]!, y: stroke.points[i + 1]! })
      for (let i = 0; i + 1 < stroke.points.length; i += 2)
        if (distanceTo(p, at(Math.max(0, i - 2)), at(i)) <= stroke.width / 2 + slop) return true
      return false
    })
  if (layer.type === 'shape' && (layer.kind === 'arrow' || layer.kind === 'line')) {
    for (let i = 0; i < 16; i++) if (distanceTo(p, curvePoint(layer, i / 16), curvePoint(layer, (i + 1) / 16)) <= layer.stroke / 2 + slop) return true
    return false
  }
  return true
}

/** The view that fits `size` in the middle of `room` (the stage without what floats over it), zoomed and moved by the person. */
export function fitMatrix(size: { width: number; height: number }, room: Box, zoom: { scale: number; x: number; y: number }): Matrix {
  const fit = Math.min(room.width / size.width, room.height / size.height)
  const scale = fit * zoom.scale
  return [scale, 0, 0, scale, room.x + room.width / 2 + zoom.x - (size.width * scale) / 2, room.y + room.height / 2 + zoom.y - (size.height * scale) / 2]
}

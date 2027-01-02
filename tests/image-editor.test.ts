import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDocument, isUntouched, parseDocument, type DrawingLayer, type EditDocument, type ShapeLayer, type TextLayer } from '../src/image-editor/document'
import {
  apply, cropFor, draggedCrop, flippedFrame, frameMatrix, insideCrop, invert, multiply, place, placedMatrix, recentred, touches, turnMatrix, turnedFrame, unplace,
} from '../src/image-editor/geometry'
import { FILTERS, gradeColor, gradeOf, gradePixels, isPlain } from '../src/image-editor/grade'
import { isRtl, layoutText, wrapText } from '../src/image-editor/text-layout'
import { ImageEditorController } from '../src/image-editor/controller'

const doc = createDocument('photo.jpg', 1000, 800)
const near = (a: number, b: number, slack = 1e-6) => assert.ok(Math.abs(a - b) <= slack, `${a} is not ${b}`)
const nearPoint = (a: { x: number; y: number }, b: { x: number; y: number }, slack = 1e-6) => { near(a.x, b.x, slack); near(a.y, b.y, slack) }
const framed = (frame: Partial<EditDocument['frame']>, d = doc): EditDocument => ({ ...d, frame: { ...d.frame, ...frame } })

test('a saved document opens as it was; junk takes defaults and a newer version is refused', () => {
  const full: EditDocument = { ...doc, adjust: { brightness: 0.3 }, filter: { id: 'vivid', strength: 0.5 }, background: '#ffffff', layers: [
    { id: 'a', x: 1, y: 2, rotation: 3, scale: 1, opacity: 1, type: 'emoji', text: '🔥', size: 90 },
    { id: 'b', x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, type: 'drawing', strokes: [{ brush: 'neon', color: '#ff0', width: 4, points: [0, 0, 5, 5] }] },
  ] }
  assert.deepEqual(parseDocument(JSON.parse(JSON.stringify(full))), full)
  assert.equal(parseDocument({ ...full, version: 2 }), null)
  assert.equal(parseDocument('x'), null)
  const odd = parseDocument({ ...full, adjust: { brightness: 9, nope: 1 }, layers: [{ type: 'hologram' }, { type: 'text', text: 'hi', opacity: -4 }] })!
  assert.deepEqual(odd.adjust, { brightness: 1 })
  assert.equal(odd.layers.length, 1)
  assert.equal(odd.layers[0]!.opacity, 0)
  assert.ok(isUntouched(doc))
  assert.ok(!isUntouched(full))
})

test('the frame maps the crop to the picture, and back', () => {
  nearPoint(apply(frameMatrix(doc.frame), { x: -500, y: -400 }), { x: 0, y: 0 })
  const turned = framed(turnedFrame(doc.frame))
  assert.deepEqual([turned.frame.crop.width, turned.frame.crop.height], [800, 1000])
  // Clockwise: the top left corner goes to the top right.
  nearPoint(apply(frameMatrix(turned.frame), { x: -500, y: -400 }), { x: 800, y: 0 })
  const m = frameMatrix({ ...turned.frame, angle: 12, flip: true })
  nearPoint(apply(multiply(invert(m), m), { x: 33, y: 44 }), { x: 33, y: 44 }, 1e-9)
})

test('flip mirrors what is seen, whatever was turned before, and twice is nothing', () => {
  const start = { ...doc.frame, turns: 1 as const, angle: 10, crop: { x: 30, y: -20, width: 300, height: 400 } }
  const once = flippedFrame(start)
  const p = { x: 120, y: 75 }
  const seen = apply(turnMatrix(start), p)
  nearPoint(apply(turnMatrix(once), p), { x: -seen.x, y: seen.y })
  assert.deepEqual(flippedFrame(once), start)
  let frame = start as EditDocument['frame']
  for (let i = 0; i < 4; i++) frame = turnedFrame(frame)
  assert.deepEqual([frame.turns, frame.crop], [start.turns, start.crop])
})

test('a layer is seen where it was put, on a turned and mirrored photo too', () => {
  const frame = { ...doc.frame, turns: 3 as const, angle: -20, flip: true }
  const text = { id: 't', ...unplace({ x: 210, y: 90, rotation: 0 }, frame), scale: 1, opacity: 1, type: 'emoji', text: 'x', size: 10 } as const
  const placed = place(text, frame)
  nearPoint(placed, { x: 210, y: 90 }, 1e-9)
  near(placed.rotation, 0, 1e-9)
  assert.equal(placed.mirror, false)
  // A drawing turns over with the photo: its points land where the photo under them does.
  const ink: DrawingLayer = { id: 'd', x: 40, y: 60, rotation: 15, scale: 2, opacity: 1, type: 'drawing', strokes: [] }
  const local = { x: 12, y: -7 }
  const onPhoto = apply(multiply(frameMatrix(frame), [Math.cos(Math.PI / 12) * 2, Math.sin(Math.PI / 12) * 2, -Math.sin(Math.PI / 12) * 2, Math.cos(Math.PI / 12) * 2, 40, 60]), local)
  nearPoint(apply(placedMatrix(place(ink, frame)), local), onPhoto, 1e-9)
})

test('a crop never leaves the photo, however it is turned', () => {
  for (const angle of [0, 7, -30, 45]) {
    const d = framed({ angle })
    for (const crop of [{ x: 0, y: 0, width: 1000, height: 800 }, { x: 900, y: -900, width: 300, height: 200 }, { x: -50, y: 10, width: 5000, height: 100 }]) {
      const inside = insideCrop(d, crop)
      near(inside.width / inside.height, crop.width / crop.height, 1e-9)
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const a = (-angle * Math.PI) / 180
        const x = inside.x + (sx * inside.width) / 2
        const y = inside.y + (sy * inside.height) / 2
        assert.ok(Math.abs(x * Math.cos(a) - y * Math.sin(a)) <= 500 + 1e-6)
        assert.ok(Math.abs(x * Math.sin(a) + y * Math.cos(a)) <= 400 + 1e-6)
      }
    }
  }
})

test('a shape takes the most of the photo, or with padding goes around it', () => {
  assert.deepEqual(cropFor(doc, 1), { x: 0, y: 0, width: 800, height: 800 })
  assert.deepEqual(cropFor(framed({ pad: true }), 1), { x: 0, y: 0, width: 1000, height: 1000 })
  assert.deepEqual(cropFor(doc, null), { x: 0, y: 0, width: 1000, height: 800 })
})

test('dragging a side keeps the other one and stops at the edge', () => {
  const start = { x: 0, y: 0, width: 400, height: 400 }
  assert.deepEqual(draggedCrop(doc, start, 'e', 100, 0, 20), { x: 50, y: 0, width: 500, height: 400 })
  const far = draggedCrop(doc, start, 'e', 9999, 0, 20)
  near(far.x - far.width / 2, -200, 0.1)
  near(far.x + far.width / 2, 500, 0.1)
  const square = draggedCrop(framed({ ratio: 1 }), start, 'se', 100, 20, 20)
  near(square.width, square.height)
  near(square.x - square.width / 2, -200)
  assert.equal(draggedCrop(doc, start, 'w', 999, 0, 20).width, 20)
})

test('ink is touched on its line, not in its box', () => {
  const arrow: ShapeLayer = { id: 's', x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, type: 'shape', kind: 'arrow', width: 200, height: 0, bend: 0.5, color: '#fff', stroke: 10, filled: false }
  const box = { x: -110, y: -10, width: 220, height: 80 }
  assert.ok(touches(arrow, box, { x: 0, y: 50 }, 4))
  assert.ok(!touches(arrow, box, { x: 0, y: 5 }, 4))
  const ink = recentred({ id: 'd', x: 10, y: 0, rotation: 90, scale: 2, opacity: 1, type: 'drawing', strokes: [{ brush: 'pen', color: '#fff', width: 2, points: [0, 0, 100, 0] }] })
  nearPoint(ink, { x: 10, y: 100 })
  assert.deepEqual(ink.strokes[0]!.points, [-50, 0, 50, 0])
})

test('colours: nothing set changes nothing, strength 0 too, and grey stays grey in mono', () => {
  assert.ok(isPlain(gradeOf(doc)))
  assert.ok(isPlain(gradeOf({ adjust: {}, filter: { id: 'noir', strength: 0 } })))
  const [r, g, b] = gradeColor(gradeOf({ adjust: {}, filter: { id: 'mono', strength: 1 } }), 0.9, 0.2, 0.4)
  near(r, g); near(g, b)
  assert.deepEqual(gradeColor(gradeOf({ adjust: { shadows: 1 }, filter: null }), 0, 0, 0), [0, 0, 0])
  // The Flutter kit checks the same numbers.
  const golden = gradeColor(gradeOf({ adjust: { brightness: 0.2, contrast: 0.3, saturation: 0.1, warmth: 0.4, shadows: 0.5, highlights: -0.5, fade: 0.2 }, filter: { id: 'film', strength: 0.7 } }), 0.6, 0.4, 0.2)
  assert.deepEqual(golden.map((v) => Math.round(v * 1e4) / 1e4), GOLDEN)
  assert.equal(new Set(FILTERS.map((f) => f.id)).size, FILTERS.length)
  const pixels = new Uint8ClampedArray([100, 100, 100, 255, 10, 20, 30, 0])
  gradePixels(pixels, 2, 1, gradeOf({ adjust: { brightness: 1 }, filter: null }), 1)
  assert.deepEqual([...pixels], [160, 160, 160, 255, 10, 20, 30, 0])
})
const GOLDEN = [0.8023, 0.5038, 0.2397]

test('words wrap at spaces and read in their own direction', () => {
  const ten = (line: string) => line.length * 10
  assert.deepEqual(wrapText('free delivery today', 130, ten), ['free delivery', 'today'])
  assert.deepEqual(wrapText('a\nb', null, ten), ['a', 'b'])
  assert.deepEqual(wrapText('extraordinary', 20, ten), ['extraordinary'])
  assert.ok(isRtl('-30% تخفيض'))
  assert.ok(!isRtl('Sale تخفيض'))
  const base = { id: 't', x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, type: 'text', text: 'Sale', size: 20, font: 'plex', weight: 700, color: '#fff', accent: '#000', align: 'center', width: null } as const
  assert.deepEqual(layoutText({ ...base, style: 'plain' } as TextLayer, ten).width, 40)
  const burst = layoutText({ ...base, style: 'burst' } as TextLayer, ten)
  assert.equal(burst.width, burst.height)
})

test('a movement is one step back, and a stroke after a stroke is one layer', () => {
  const editor = new ImageEditorController(doc)
  editor.addText('Hi')
  const id = editor.selected!.id
  for (let i = 1; i <= 5; i++) editor.update(id, { x: i }, true)
  editor.commit()
  editor.undo()
  assert.equal(editor.doc.layers[0]!.x, 0)
  editor.redo()
  assert.equal(editor.doc.layers[0]!.x, 5)
  editor.openTool('draw')
  for (const y of [100, 200]) {
    editor.beginStroke({ x: 100, y })
    editor.extendStroke([{ x: 300, y }], { x: 100, y })
    editor.endStroke()
  }
  assert.equal(editor.doc.layers.length, 2)
  const ink = editor.doc.layers[1] as DrawingLayer
  assert.equal(ink.strokes.length, 2)
  nearPoint(place(ink, editor.doc.frame), { x: 200, y: 150 }, 0.1)
  editor.undo(); editor.undo()
  assert.equal(editor.doc.layers.length, 1)
})

test('an arrow goes from where the finger went down to where it lifted, mirrored too', () => {
  for (const flip of [false, true]) {
    const editor = new ImageEditorController(framed({ flip }))
    editor.setPen({ mode: 'arrow' })
    editor.beginStroke({ x: 100, y: 100 })
    editor.extendStroke([{ x: 400, y: 300 }], { x: 100, y: 100 })
    editor.endStroke()
    const arrow = editor.doc.layers[0] as ShapeLayer
    const m = placedMatrix(place(arrow, editor.doc.frame))
    nearPoint(apply(m, { x: -arrow.width / 2, y: 0 }), { x: 100, y: 100 }, 1e-6)
    nearPoint(apply(m, { x: arrow.width / 2, y: 0 }), { x: 400, y: 300 }, 1e-6)
    editor.beginStroke({ x: 5, y: 5 })
    editor.endStroke()
    assert.equal(editor.doc.layers.length, 1)
  }
})

test('an AI picture of the same shape keeps the work; another shape starts from its full frame', () => {
  const editor = new ImageEditorController(framed({ crop: { x: 10, y: 0, width: 400, height: 400 } }))
  editor.replacePhoto('b', 2000, 1600)
  assert.deepEqual([editor.doc.photo.width, editor.doc.frame.crop.width], [1000, 400])
  editor.replacePhoto('c', 500, 500)
  assert.deepEqual(editor.doc.frame.crop, { x: 0, y: 0, width: 1000, height: 1000 })
  editor.undo()
  assert.equal(editor.doc.photo.source, 'b')
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  lensPillLift,
  LENS_LABEL_SCALE,
  LENS_THUMB_SCALE,
  SWITCH_OVERDRAG,
  lensCoverage,
  lensInkAlpha,
  lensInkZoom,
  lensPlainAlpha,
  lensPillShape,
  lensStretch,
  switchDragPosition,
  switchSnap,
  touchOutset,
} from '../src/primitives/lens-model.ts'
import { GLASS_STRETCH_LIMIT } from '../src/glass/press.ts'
import { LENS_MATERIAL, LENS_SHADOW, lensMaterial } from '../src/glass/material.ts'
import { LENS_BEND, lensBend, lensDisplacementMap, lensSplit } from '../src/glass/refraction.ts'
import { lensFixture } from '../flutter/tool/lens_fixture.ts'

test('the lens stretches with speed, signed and bounded', () => {
  assert.equal(lensStretch(0), 0)
  assert.ok(lensStretch(800) > 0 && lensStretch(-800) < 0)
  assert.equal(lensStretch(800), -lensStretch(-800))
  assert.ok(lensStretch(1600) > lensStretch(800))
  assert.ok(lensStretch(1e6) <= GLASS_STRETCH_LIMIT)
})

test('a dragged switch thumb follows the pointer between its ends', () => {
  assert.equal(switchDragPosition(0, 13, 26), 0.5)
  assert.equal(switchDragPosition(1, -13, 26), 0.5)
  assert.equal(switchDragPosition(0, 26, 26), 1)
  assert.equal(switchDragPosition(0, 0, 0), 0, 'no travel: stays')
})

test('past either end it rubber-bands, never further than the overdrag', () => {
  const a = switchDragPosition(1, 10, 26)
  const b = switchDragPosition(1, 1000, 26)
  assert.ok(a > 1 && b > a, 'keeps giving')
  assert.ok((b - 1) * 26 < SWITCH_OVERDRAG, 'bounded')
  assert.ok(switchDragPosition(0, -40, 26) < 0)
})

test('a release lands on the nearer side; a flick toggles', () => {
  assert.equal(switchSnap(0.3, 0), 0)
  assert.equal(switchSnap(0.7, 0), 1)
  assert.equal(switchSnap(0.5, 0), 1, 'the middle turns on')
  assert.equal(switchSnap(0.2, 20), 1, 'flicked on')
  assert.equal(switchSnap(0.8, -20), 0, 'flicked off')
  assert.equal(switchSnap(0.2, 1), 0, 'a slow push stays')
})

test('the hit area reaches out to the target, never in', () => {
  assert.equal(touchOutset(30, 44), 7)
  assert.equal(touchOutset(36, 44), 4)
  assert.equal(touchOutset(52, 44), 0)
})

test('the shared fixture is current', () => {
  const file = JSON.parse(readFileSync(new URL('../flutter/test/fixtures/lens.json', import.meta.url), 'utf8'))
  assert.deepEqual(file, JSON.parse(JSON.stringify(lensFixture())), 'run npx tsx flutter/tool/generate_lens_fixture.ts')
})

test('a bending pill lens grows as iOS 26.2: segment 96.6 × 27.7 → 119.7 × 43.3, tab 75.5 × 54 → 96 × 74.3', () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.6, `${a} ≈ ${b}`)
  const segment = lensPillShape({ x: 0, y: 0, width: 96.6, height: 27.7 }, 13.85, 1, true)
  near(segment.width, 119.7)
  near(segment.height, 43.3)
  near(segment.radius, 43.3 / 2)
  const tab = lensPillShape({ x: 0, y: 0, width: 75.5, height: 54 }, 27, 1, true)
  near(tab.width, 96)
  near(tab.height, 74.3)
  const pill = { x: 53, y: 184, width: 96, height: 28 }
  assert.deepEqual(lensPillShape(pill, 14, 0, true), { ...pill, radius: 14 }, 'no lens, no lift')
  const lift = lensPillLift(96, 28)
  const half = lensPillShape(pill, 14, 0.5, true)
  assert.equal(half.width, 96 + lift.x)
  assert.equal(half.height, 28 + lift.y)
  assert.deepEqual(lensPillShape(pill, 14, 1, false), { ...pill, radius: 14 }, 'a lens that cannot bend keeps the pill box')
  assert.equal(lensPillShape(pill, 80, 0, true).radius, 14, 'the corner never passes half the shorter side')
})

test('a thumb lens is iOS 26.2\'s 57 × 37 over its 37 × 24 thumb', () => {
  assert.ok(Math.abs(37 * LENS_THUMB_SCALE - 57) < 0.5 && Math.abs(24 * LENS_THUMB_SCALE - 37) < 0.5)
})

test('the selected option grows under the lens, eased in', () => {
  assert.equal(lensInkZoom(0), 1, 'at rest')
  assert.equal(lensInkZoom(1), LENS_LABEL_SCALE)
  assert.equal(lensInkZoom(0.5), 1 + (LENS_LABEL_SCALE - 1) / 2)
  assert.equal(lensInkZoom(2), LENS_LABEL_SCALE, 'clamped')
})

test('an option grows by how much of it the pill covers', () => {
  assert.equal(lensCoverage(0, 90, 0, 90), 1, 'centred')
  assert.equal(lensCoverage(90, 90, 0, 90), 0, 'a whole option away')
  assert.equal(lensCoverage(45, 90, 0, 90), 0.5, 'half way (smoothstep is symmetric)')
  assert.ok(lensCoverage(20, 90, 0, 90) > 0.5 && lensCoverage(20, 90, 0, 90) < 1)
  assert.equal(lensCoverage(0, 90, 0, 0), 0, 'no width')
  assert.equal(lensInkZoom(1, 0), 1, 'an option the lens is not over keeps its size')
  assert.equal(lensInkZoom(1, 0.5), 1 + (LENS_LABEL_SCALE - 1) / 2)
})

test('under the lens a label changes colour as one piece, plain and ink crossfading', () => {
  // At rest the ink is cut to the pill (full strength) and the plain content shows around it.
  assert.equal(lensInkAlpha(0, 0), 1)
  assert.equal(lensPlainAlpha(0, 0), 1)
  // Held on an option: only the ink shows; an option the lens is not over keeps its plain content.
  assert.equal(lensInkAlpha(1, 1), 1)
  assert.equal(lensPlainAlpha(1, 1), 0)
  assert.equal(lensInkAlpha(1, 0), 0)
  assert.equal(lensPlainAlpha(1, 0), 1)
  // Half way between two options: both halves fade evenly.
  assert.equal(lensInkAlpha(1, 0.5), 0.5)
  assert.equal(lensPlainAlpha(1, 0.5), 0.5)
})

test('the pill keeps iOS 26.2\'s measured profile: an inward rim, then outward, fading inside', () => {
  // research/liquid-glass/LENS-MEASURED.md §7 (positive = from further inside).
  const near = (a: number, b: number, tolerance: number) => assert.ok(Math.abs(a - b) <= tolerance, `${a} ≈ ${b}`)
  const { rim, peak, at } = LENS_BEND.pill
  assert.equal(lensBend('pill', 0), rim)
  near(lensBend('pill', at), -peak, 1e-9)
  // The held segment's end, 11 px in, shows the page 2.3 px further out; a tab lens's band 8.3 px in
  // shows the bar's edge 2–3 px further out.
  near(lensBend('pill', 11), -2.3, 0.3)
  near(lensBend('pill', 8.3), -2.6, 0.6)
  assert.ok(Math.abs(lensBend('pill', 60)) < 0.05, 'the middle barely bends')
  assert.equal(lensBend('pill', -1), 0, 'nothing outside')
})

test('the rim splits red and blue along the outline, growing with the lens', () => {
  const near = (a: number, b: number, tolerance: number) => assert.ok(Math.abs(a - b) <= tolerance, `${a} ≈ ${b}`)
  // The held segment (43 px): about 1.8 px at 1 px in, 0.7 at 4, nothing by 7.
  near(lensSplit(1, 43.3), 1.78, 0.1)
  near(lensSplit(4, 43.3), 0.7, 0.1)
  assert.ok(lensSplit(7, 43.3) < 0.15)
  // The held tab (74 px) splits about 2.8 px at 3.3 px in.
  near(lensSplit(3.3, 74.3), 2.8, 0.4)
  assert.equal(lensSplit(-1, 43.3), 0)
})

test('the thumb and the switch keep the measured iOS profiles', () => {
  // research/liquid-glass/LENS-MEASURED.md §2 (positive = from further inside).
  const near = (a: number, b: number, tolerance: number) => assert.ok(Math.abs(a - b) <= tolerance, `${a} ≈ ${b}`)
  near(lensBend('thumb', 0.5), 7.1, 0.1)
  near(lensBend('thumb', 2.17), 4.6, 0.3)
  near(lensBend('thumb', 4.17), 1.6, 0.3)
  near(lensBend('thumb', 6.17), 0.3, 0.3)
  assert.equal(lensBend('thumb', 8), 0, 'flat beyond 7.5 px')
  // The Toggle's lip peaks at about 2.9 px outward, 5 px in, with an inward rim.
  assert.ok(lensBend('switch', 0.2) > 0)
  near(lensBend('switch', 5), -2.9, 0.1)
  near(lensBend('switch', 20.17), -0.67, 0.1)
})

test('the pill map shows the backdrop from outside along its rim; red and blue split along it', () => {
  const shape = { x: 0, y: 0, width: 120, height: 44, radius: 22 }
  const read = (map: ReturnType<typeof lensDisplacementMap>) => {
    const density = map.width / shape.width
    return (x: number, y: number) => {
      const i = (Math.floor(y * density) * map.width + Math.floor(x * density)) * 4
      return { dx: ((map.data[i] - 128) / 127) * (map.scale / 2), dy: ((map.data[i + 1] - 128) / 127) * (map.scale / 2), alpha: map.data[i + 3], band: map.data[i + 2] }
    }
  }
  const green = read(lensDisplacementMap(shape, 'pill'))
  const red = read(lensDisplacementMap(shape, 'pill', 1))
  const blue = read(lensDisplacementMap(shape, 'pill', -1))
  // 4 px under the top edge it shows the backdrop from above (outside), leaning out from the centre.
  assert.ok(green(60, 4).dy < -3, `dy ${green(60, 4).dy}`)
  assert.ok(green(30, 4).dx < -0.3, 'left of the centre it leans left')
  // Red samples left of green along the top (so it lands right), blue right; flipped along the bottom.
  assert.ok(red(60, 1.5).dx - green(60, 1.5).dx < -1, 'red, top')
  assert.ok(blue(60, 1.5).dx - green(60, 1.5).dx > 1, 'blue, top')
  assert.ok(red(60, 42.5).dx - green(60, 42.5).dx > 1, 'red, bottom')
  assert.ok(red(60, 1.5).band > 150 && red(60, 22).band === 0, 'the split band')
  // The middle barely moves and doesn't split.
  assert.ok(Math.abs(green(60, 22).dx) < 0.1 && Math.abs(green(60, 22).dy) < 1)
  assert.ok(Math.abs(red(60, 22).dx - green(60, 22).dx) < 0.1)
  assert.equal(green(60, 22).alpha, 255)
  assert.equal(green(0.5, 0.5).alpha, 0, 'the cut corner')
  const thumb = lensDisplacementMap({ x: 0, y: 0, width: 57, height: 37, radius: 18.5 }, 'thumb')
  const td = thumb.width / 57
  const ti = (Math.floor(2 * td) * thumb.width + Math.floor(28.5 * td)) * 4
  assert.ok(((thumb.data[ti + 1] - 128) / 127) * (thumb.scale / 2) > 4, 'a thumb bends inward (down) under its top edge')
  assert.deepEqual(lensDisplacementMap({ x: 0, y: 0, width: 57, height: 37, radius: 18.5 }, 'thumb', 1).data, thumb.data, 'a thumb does not split')
})

test('a lens map is mirror-symmetric (one quadrant is computed, three mirrored)', () => {
  for (const [kind, shape] of [
    ['pill', { x: 0, y: 0, width: 121, height: 70, radius: 35 }],
    ['switch', { x: 0, y: 0, width: 57, height: 37, radius: 18.5 }],
    ['thumb', { x: 0, y: 0, width: 57, height: 37, radius: 18.5 }],
  ] as const) {
    const map = lensDisplacementMap(shape, kind)
    const at = (x: number, y: number) => (y * map.width + x) * 4
    for (let y = 0; y < map.height; y += 3) for (let x = 0; x < map.width; x += 3) {
      const i = at(x, y)
      const j = at(map.width - 1 - x, map.height - 1 - y)
      assert.equal(map.data[i + 3], map.data[j + 3], `${kind} alpha ${x},${y}`)
      assert.ok(Math.abs(map.data[i] - 128 + (map.data[j] - 128)) <= 1, `${kind} dx flips ${x},${y}`)
      assert.ok(Math.abs(map.data[i + 1] - 128 + (map.data[j + 1] - 128)) <= 1, `${kind} dy flips ${x},${y}`)
    }
  }
})

test('only the light pill lens catches a glint on its light-facing walls; the dark rim is even', () => {
  assert.equal(lensMaterial('pill', 1, 'dark').glint.line, 0)
  assert.ok(Math.abs(1 - (1 - lensMaterial('pill', 1, 'dark').rim.top) * (1 - lensMaterial('pill', 1, 'dark').rimEdge.top) - 0.51) < 0.03, 'about half white at the outline')
  for (const scheme of ['light', 'dark'] as const) {
    if (scheme === 'light') {
      assert.ok(lensMaterial('pill', 1, scheme).glint.line > 0)
      assert.ok(lensMaterial('pill', 1, scheme).glint.bleed < lensMaterial('pill', 1, scheme).glint.line)
    }
    assert.equal(lensMaterial('pill', 0, scheme).glint.line, 0, 'eased in with the lens')
    assert.equal(lensMaterial('thumb', 1, scheme).glint.line, 0)
    assert.equal(lensMaterial('switch', 1, scheme).glint.line, 0)
  }
})

test('the lens material: clear, a shade from the top, the measured rim and shadow', () => {
  for (const scheme of ['light', 'dark'] as const) {
    for (const kind of ['pill', 'thumb', 'switch'] as const) {
      const rest = lensMaterial(kind, 0, scheme)
      assert.equal(rest.veil, 0)
      assert.equal(rest.shade.top, 0)
      assert.equal(rest.shadow, 0)
      const glass = lensMaterial(kind, 1, scheme)
      assert.equal(glass.veil, LENS_MATERIAL[kind].veil)
      assert.ok(glass.shade.top > glass.shade.middle, 'darker along the top')
      assert.equal(glass.shadow, LENS_SHADOW.alpha)
      assert.ok(glass.rimEdge.side >= glass.rim.side, 'brightest at the outline')
      assert.equal(lensMaterial(kind, 0.5, scheme).shadow, LENS_SHADOW.alpha / 2)
    }
  }
  assert.equal(LENS_MATERIAL.pill.veil, 0, 'the pill never veils: black stays black')
})

test('a switch leans its lip away from the centre and zooms its middle out', () => {
  const map = lensDisplacementMap({ x: 0, y: 0, width: 57, height: 37, radius: 18.5 }, 'switch')
  const density = map.width / 57
  const dx = (x: number, y: number) => ((map.data[(Math.floor(y * density) * map.width + Math.floor(x * density)) * 4] - 128) / 127) * (map.scale / 2)
  // Across the middle it shows the backdrop from further out, growing with the offset.
  assert.ok(dx(48, 18.5) > dx(38, 18.5) && dx(38, 18.5) > 0)
  assert.ok(dx(9, 18.5) < 0)
  assert.ok(Math.abs(dx(28.5, 18.5)) < 0.1, 'the centre stays')
  assert.ok(LENS_BEND.switch.zoom.x > 0)
})

test('only a slider thumb softens its edge band', () => {
  const blue = (kind: 'pill' | 'thumb' | 'switch', x: number) => {
    const map = lensDisplacementMap({ x: 0, y: 0, width: 57, height: 37, radius: 18.5 }, kind)
    const density = map.width / 57
    return map.data[(Math.floor(18.5 * density) * map.width + Math.floor(x * density)) * 4 + 2]
  }
  assert.ok(blue('thumb', 0.5) > 200, 'full at the rim')
  assert.ok(blue('thumb', 3) > 0 && blue('thumb', 3) < blue('thumb', 0.5))
  assert.equal(blue('thumb', LENS_BEND.thumb.soft + 1), 0, 'sharp past the band')
  assert.equal(blue('pill', 0.5), 0)
  assert.equal(blue('switch', 0.5), 0)
})

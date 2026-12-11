import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  LENS_CONTENT_MAGNIFY,
  LENS_PILL_LIFT,
  LENS_THUMB_SCALE,
  SWITCH_OVERDRAG,
  lensMagnify,
  lensPillShape,
  lensStretch,
  switchDragPosition,
  switchSnap,
  touchOutset,
} from '../src/primitives/lens-model.ts'
import { GLASS_STRETCH_LIMIT } from '../src/glass/press.ts'
import { LENS_MATERIAL, LENS_SHADOW, lensMaterial, lensRimLight } from '../src/glass/material.ts'
import {
  LENS_BEND,
  LENS_OPTICS,
  LENS_SPECTRUM,
  lensBackdropInset,
  lensBackdropPull,
  lensBend,
  lensContentProfile,
  lensDisplacementMap,
  lensSplit,
  lensWarpMaps,
} from '../src/glass/refraction.ts'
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

test('a bending pill lens grows as iOS: tab 94.7 × 53.7 → 111.7 × 70.1, segment 96 × 28 → 120 × 44', () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.2, `${a} ≈ ${b}`)
  const tab = lensPillShape({ x: 0, y: 0, width: 94.7, height: 53.7 }, 26.85, 1, true, 'tab')
  near(tab.width, 111.7)
  near(tab.height, 70.1)
  near(tab.radius, 70.1 / 2)
  const segment = lensPillShape({ x: 0, y: 0, width: 96, height: 28 }, 14, 1, true, 'segmented')
  near(segment.width, 120)
  near(segment.height, 44)
  const pill = { x: 53, y: 184, width: 96, height: 28 }
  assert.deepEqual(lensPillShape(pill, 14, 0, true, 'segmented'), { ...pill, radius: 14 }, 'no lens, no lift')
  const half = lensPillShape(pill, 14, 0.5, true, 'segmented')
  assert.equal(half.width, 96 + LENS_PILL_LIFT.segmented.x)
  assert.equal(half.height, 28 + LENS_PILL_LIFT.segmented.y)
  assert.deepEqual(lensPillShape(pill, 14, 1, false, 'tab'), { ...pill, radius: 14 }, 'a lens that cannot bend keeps the pill box')
  assert.equal(lensPillShape(pill, 80, 0, true, 'tab').radius, 14, 'the corner never passes half the shorter side')
})

test('a thumb lens is iOS 26.2\'s 57 × 37 over its 37 × 24 thumb', () => {
  assert.ok(Math.abs(37 * LENS_THUMB_SCALE - 57) < 0.5 && Math.abs(24 * LENS_THUMB_SCALE - 37) < 0.5)
})

test('the selection lens keeps UIKit\'s optics (liquid_glass_widgets IndicatorLensOptics)', () => {
  const near = (a: number, b: number, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, `${a} ≈ ${b}`)
  // Backdrop (fitted to iOS): the band reads a ring 1.45 px inside the rim at 4.5 px in, deeper on
  // either side (2.45 at the rim, 3.5 at the inner edge), and nothing past the band.
  const tab = LENS_OPTICS.tab
  near(lensBackdropInset(0, tab), 2.45)
  near(lensBackdropInset(4.5, tab), 1.45)
  near(lensBackdropInset(tab.backdropBevel - 1e-9, tab), 3.5, 1e-6)
  near(lensBackdropPull(0, tab), -2.45)
  near(lensBackdropPull(4.5, tab), 3.05)
  assert.equal(lensBackdropPull(tab.backdropBevel, tab), 0)
  // Read twice: the same depth inside the rim on both sides of the ring.
  for (const d of [1, 2, 3]) assert.ok(lensBackdropInset(d, tab) > lensBackdropInset(4.5, tab), `depth ${d}`)
  for (const d of [5.5, 6.5, 7.5]) assert.ok(lensBackdropInset(d, tab) > lensBackdropInset(4.5, tab), `depth ${d}`)
  // Content: the regularised dome, 0 past the bevel, 1 at the rim.
  near(lensContentProfile(11.2, 11.2), 0)
  near(lensContentProfile(0, 11.2), 1)
  // The five taps' weights sum to 1 per channel: the spectrum keeps the colour.
  for (const channel of ['red', 'green', 'blue'] as const) near(LENS_SPECTRUM.reduce((sum, tap) => sum + tap[channel], 0), 1)
  assert.equal(LENS_OPTICS.tab.aberration, 2.7)
  assert.equal(LENS_OPTICS.segmented.aberration, 1.7)
})

test('the selection lens maps: backdrop pulled outward at the rim, content inward, both still inside', () => {
  const width = 96
  const height = 54
  const maps = lensWarpMaps(width, height, 27, LENS_OPTICS.tab)
  const read = (map: typeof maps.backdrop) => (x: number, y: number) => {
    const density = map.width / width
    const i = (Math.floor(y * density) * map.width + Math.floor(x * density)) * 4
    return { dx: ((map.data[i] - 128) / 127) * (map.scale / 2), dy: ((map.data[i + 1] - 128) / 127) * (map.scale / 2), alpha: map.data[i + 3] }
  }
  const backdrop = read(maps.backdrop)
  const content = read(maps.content)
  const spectrum = read(maps.spectrum)
  // 3 px under the top edge: the backdrop comes from further out (above), the content from further in.
  assert.ok(backdrop(48, 3).dy < -1, `backdrop dy ${backdrop(48, 3).dy}`)
  assert.ok(content(48, 3).dy > 3, `content dy ${content(48, 3).dy}`)
  // Never sampled from outside the capsule.
  assert.ok(3 + backdrop(48, 3).dy > 0)
  // The middle stays put.
  assert.ok(Math.abs(backdrop(48, 27).dy) < 0.5 && Math.abs(content(48, 27).dy) < 0.01)
  // The content clears over the rim's outer 2 px; the backdrop doesn't.
  assert.ok(content(48, 0.3).alpha < 40 && backdrop(48, 0.3).alpha > 200)
  // The split runs along the rim (here, sideways) and fades past its band.
  assert.ok(Math.abs(spectrum(48, 1).dx) > Math.abs(spectrum(48, 1).dy))
  assert.ok(Math.abs(spectrum(48, 27).dx) < 0.05)
  assert.equal(backdrop(0.5, 0.5).alpha, 0, 'the cut corner')
})

test('the backdrop warp runs smoothly along the rim band from an end into a side (its inner contour is the one step)', () => {
  const width = 120
  const height = 70
  const map = lensWarpMaps(width, height, 35, LENS_OPTICS.tab).backdrop
  const dy = (x: number, y: number) => {
    const density = map.width / width
    const i = (Math.floor(y * density) * map.width + Math.floor(x * density)) * 4
    return ((map.data[i + 1] - 128) / 127) * (map.scale / 2)
  }
  for (const y of [3, 5, 6.5]) {
    let previous = dy(30, y)
    for (let x = 31; x <= 90; x++) {
      const value = dy(x, y)
      assert.ok(Math.abs(value - previous) < 0.4, `step ${value - previous} at ${x}, ${y}`)
      previous = value
    }
  }
  // Outward (up) all along, and nothing past the band.
  assert.ok(dy(60, 3) < 0 && dy(30, 3) < 0)
  assert.ok(Math.abs(dy(60, 12)) < 0.05)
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

test('a thumb bends inward under its rim and never splits', () => {
  const thumb = lensDisplacementMap({ x: 0, y: 0, width: 57, height: 37, radius: 18.5 }, 'thumb')
  const td = thumb.width / 57
  const ti = (Math.floor(2 * td) * thumb.width + Math.floor(28.5 * td)) * 4
  assert.ok(((thumb.data[ti + 1] - 128) / 127) * (thumb.scale / 2) > 4, 'a thumb bends inward (down) under its top edge')
  assert.deepEqual(lensDisplacementMap({ x: 0, y: 0, width: 57, height: 37, radius: 18.5 }, 'thumb', 1).data, thumb.data, 'a thumb does not split')
})

test('a lens map is mirror-symmetric (one quadrant is computed, three mirrored)', () => {
  for (const [kind, shape] of [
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

test('the pill rim in dark is the measured hairline: even all round, never a bright ring', () => {
  const pill = lensMaterial('pill', 1, 'dark')
  for (const side of ['top', 'side', 'bottom'] as const) {
    // Outermost device px (edge over its third, band under it) ≈ 0.47, the rest of the px ≈ 0.25.
    const outline = 1 - (1 - pill.rimEdge[side]) * (1 - pill.rim[side])
    assert.ok(outline > 0.4 && outline < 0.6, `${side} outline ${outline}`)
    assert.ok(pill.rim[side] < 0.35, `${side} band ${pill.rim[side]}`)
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
  // The rim light comes from the top left: full there and at the bottom right, gone at the bottom
  // left and top right, 0.77 along the straight top and bottom (lens.css's mask stops).
  assert.equal(lensRimLight(315), 1)
  assert.equal(lensRimLight(135), 1)
  assert.ok(Math.abs(lensRimLight(45) - 0.03) < 1e-9)
  assert.ok(Math.abs(lensRimLight(0) - 0.765) < 0.005)
  const css = readFileSync(new URL('../src/primitives/lens.css', import.meta.url), 'utf8')
  for (let a = 0; a <= 360; a += 15) {
    const alpha = lensRimLight(a)
    assert.ok(css.includes(`rgb(0 0 0 / ${Number(alpha.toFixed(2))}) ${a}deg`), `mask stop ${a}deg = ${alpha.toFixed(2)}`)
  }
  // The pill's rim band reads a little darker than the page it shows (iOS: 6 % light, 5 % dark);
  // thumbs have none.
  assert.equal(lensMaterial('pill', 1, 'light').bandShade, 0.06)
  assert.equal(lensMaterial('pill', 1, 'dark').bandShade, 0.05)
  assert.equal(lensMaterial('pill', 0.5, 'light').bandShade, 0.03)
  // Its rim is lit: 0.8 over 2 px in light, a thin 0.15 over 1.5 px in dark.
  assert.equal(lensMaterial('pill', 1, 'light').rimGlow, 0.8)
  assert.equal(lensMaterial('pill', 1, 'dark').rimGlowWidth, 1.5)
  assert.equal(lensMaterial('thumb', 1, 'light').bandShade, 0)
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
  const blue = (kind: 'thumb' | 'switch', x: number) => {
    const map = lensDisplacementMap({ x: 0, y: 0, width: 57, height: 37, radius: 18.5 }, kind)
    const density = map.width / 57
    return map.data[(Math.floor(18.5 * density) * map.width + Math.floor(x * density)) * 4 + 2]
  }
  assert.ok(blue('thumb', 0.5) > 200, 'full at the rim')
  assert.ok(blue('thumb', 3) > 0 && blue('thumb', 3) < blue('thumb', 0.5))
  assert.equal(blue('thumb', LENS_BEND.thumb.soft + 1), 0, 'sharp past the band')
  assert.equal(blue('switch', 0.5), 0)
})

test('the held glass magnifies what it holds as iOS (Home label 27.3 → 32.1 pt)', () => {
  assert.ok(Math.abs(27.3 * LENS_CONTENT_MAGNIFY - 32.1) < 0.2)
  assert.equal(lensMagnify(0), 1)
  assert.equal(lensMagnify(1), LENS_CONTENT_MAGNIFY)
  assert.ok(Math.abs(lensMagnify(0.5) - (1 + (LENS_CONTENT_MAGNIFY - 1) / 2)) < 1e-9)
})

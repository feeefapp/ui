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
import { LENS_BEND, LENS_OPTICS, LENS_SPECTRUM, lensBackdropInset, lensBackdropPull, lensBend, lensContentProfile, lensSplit } from '../flutter/tool/optics.ts'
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
  const tab = LENS_OPTICS
  near(lensBackdropInset(0, tab), 2.45)
  near(lensBackdropInset(4.5, tab), 1.45)
  near(lensBackdropInset(tab.backdropBevel - 1e-9, tab), 3.5, 1e-6)
  near(lensBackdropPull(0, tab), -2.45)
  near(lensBackdropPull(4.5, tab), 3.05)
  // Past the band the pull eases out to nothing at the centre line: no seam.
  near(lensBackdropPull(tab.backdropBevel, tab, 22), tab.backdropBevel - 3.5, 1e-6)
  near(lensBackdropPull(tab.backdropBevel - 1e-9, tab, 22), tab.backdropBevel - 3.5, 1e-6)
  assert.equal(lensBackdropPull(22, tab, 22), 0)
  for (let d = 7.8; d < 22; d += 0.7) assert.ok(lensBackdropPull(d, tab, 22) >= lensBackdropPull(d + 0.7, tab, 22), `depth ${d}`)
  // Read twice: the same depth inside the rim on both sides of the ring.
  for (const d of [1, 2, 3]) assert.ok(lensBackdropInset(d, tab) > lensBackdropInset(4.5, tab), `depth ${d}`)
  for (const d of [5.5, 6.5, 7.5]) assert.ok(lensBackdropInset(d, tab) > lensBackdropInset(4.5, tab), `depth ${d}`)
  // Content: the regularised dome, 0 past the bevel, 1 at the rim.
  near(lensContentProfile(11.2, 11.2), 0)
  near(lensContentProfile(0, 11.2), 1)
  // The five taps' weights sum to 1 per channel: the spectrum keeps the colour.
  for (const channel of ['red', 'green', 'blue'] as const) near(LENS_SPECTRUM.reduce((sum, tap) => sum + tap[channel], 0), 1)
  assert.equal(LENS_OPTICS.aberration, 2.7)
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

test('the held glass magnifies what it holds as iOS (Home label 27.3 → 32.1 pt)', () => {
  assert.ok(Math.abs(27.3 * LENS_CONTENT_MAGNIFY - 32.1) < 0.2)
  assert.equal(lensMagnify(0), 1)
  assert.equal(lensMagnify(1), LENS_CONTENT_MAGNIFY)
  assert.ok(Math.abs(lensMagnify(0.5) - (1 + (LENS_CONTENT_MAGNIFY - 1) / 2)) < 1e-9)
})

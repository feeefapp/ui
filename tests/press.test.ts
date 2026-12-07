import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { GLASS_HELD_GLOW, GLASS_PRESS_SCALE, HELD_GLOW_RADIUS, heldGlowStops } from '../src/glass/press.ts'
import { CONTENT_PRESS_SCALE } from '../src/primitives/lens-model.ts'
import { SPRINGS, springTiming } from '../src/physics/spring.ts'

const css = readFileSync(new URL('../src/system.css', import.meta.url), 'utf8')
const token = (name: string) => {
  const match = css.match(new RegExp(`${name}:\\s*([^;]+);`))
  assert.ok(match, `${name} is defined in system.css`)
  return match[1].trim()
}

test('press scales in CSS are the shared constants', () => {
  assert.equal(Number(token('--lab-press-scale-glass')), GLASS_PRESS_SCALE)
  assert.equal(Number(token('--lab-press-scale')), CONTENT_PRESS_SCALE)
})

test('spring transitions are SPRINGS as springTiming draws them', () => {
  for (const name of ['snappy', 'bouncy', 'smooth'] as const) {
    const { duration, easing } = springTiming(SPRINGS[name])
    assert.equal(token(`--lab-spring-${name}`), `${duration}ms ${easing}`, `--lab-spring-${name}`)
  }
  assert.equal(token('--lab-spring-smooth-duration'), `${springTiming(SPRINGS.smooth).duration}ms`)
})

test('touch hit areas never change layout: no coarse-pointer control growth', () => {
  for (const file of ['../src/system.css', '../src/primitives/segmented.css', '../src/primitives/choice.css']) {
    const text = readFileSync(new URL(file, import.meta.url), 'utf8')
    assert.doesNotMatch(text, /max\(var\(--lab-control-(size|height)\), var\(--lab-control-touch-target\)\)/, file)
  }
})

test('a held bar is lit: flat to the core, then exponential, and as strong as the lift', () => {
  const stops = heldGlowStops()
  assert.equal(stops[0][0], 0)
  assert.equal(stops[0][1], GLASS_HELD_GLOW.halo)
  // The core: full strength to 58 px from the finger.
  assert.ok(Math.abs(stops[1][0] * HELD_GLOW_RADIUS - GLASS_HELD_GLOW.core) < 1e-9)
  assert.equal(stops[1][1], GLASS_HELD_GLOW.halo)
  // One falloff past the core it has dropped by e.
  const at = (d: number) => {
    const i = stops.findIndex(([o]) => o * HELD_GLOW_RADIUS >= d)
    const [o0, a0] = stops[i - 1], [o1, a1] = stops[i]
    return a0 + (a1 - a0) * ((d / HELD_GLOW_RADIUS - o0) / (o1 - o0))
  }
  assert.ok(Math.abs(at(GLASS_HELD_GLOW.core + GLASS_HELD_GLOW.falloff) / GLASS_HELD_GLOW.halo - Math.exp(-1)) < 0.03)
  assert.equal(stops.at(-1)![0], 1)
  assert.ok(stops.at(-1)![1] < 0.01 * GLASS_HELD_GLOW.halo)
})

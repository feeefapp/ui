import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JELLY, JELLY_REST, JellyDriver, resolveJelly } from '../src/primitives/indicator-jelly'

const base = { first: 0, last: 4, direction: 1, dragging: false }

test('a pill at rest keeps its shape', () => {
  assert.deepEqual(resolveJelly({ ...base, lead: 2, trail: 2 }), { scaleX: 1, scaleY: 1, offsetX: 0 })
  assert.deepEqual(resolveJelly({ ...base, lead: 2, trail: 2, last: 0 }), JELLY_REST)
})

test('the travel stretch pulls the leading edge ahead and thins the pill', () => {
  const j = resolveJelly({ ...base, lead: 1, trail: 1, stretch: 0.12, flatten: 0.04 })
  assert.ok(Math.abs(j.scaleX - 1.12) < 1e-9)
  assert.ok(Math.abs(j.offsetX - 0.06) < 1e-9)
  assert.ok(Math.abs(j.scaleY - (1 - JELLY.travelThinning * 0.12 - 0.04)) < 1e-9)
})

test('the trailing edge overshooting the lead squishes and bulges the pill, mostly from behind', () => {
  const j = resolveJelly({ ...base, lead: 2, trail: 2.2 })
  assert.ok(j.scaleX < 1 && j.scaleY > 1)
  // Anchored at 0.95: the centre moves toward the destination.
  assert.ok(j.offsetX > 0)
  assert.ok(Math.abs(j.scaleY - (1 + JELLY.compressionBulge * 0.2)) < 1e-9)
})

test('the leading edge stays pinned at the last option', () => {
  const j = resolveJelly({ ...base, lead: 4.05, trail: 4.05, stretch: 0.1 })
  // Right edge movement: 0.1 stretch less 0.15 past the end, so it ends 0.05 inside.
  assert.ok(Math.abs(j.offsetX - -0.025) < 1e-9)
})

test('a tap travels, lands squished and settles', () => {
  const driver = new JellyDriver()
  driver.snap(0)
  driver.travel(3, 0, 0)
  let squished = false
  let stretched = false
  // A snappy-ish lead from 0 to 3 over ~0.35 s.
  for (let t = 0; t <= 2; t += 1 / 120) {
    const lead = 3 - 3 * Math.exp(-t * 14) * (1 + t * 14)
    driver.advance(lead, t)
    const j = driver.shape(lead, 0, 4)
    if (j.scaleX > 1.05) stretched = true
    if (j.scaleX < 0.97 && j.scaleY > 1.02) squished = true
  }
  assert.ok(stretched, 'stretched while travelling')
  assert.ok(squished, 'squished on landing')
  assert.equal(driver.active, false)
  assert.deepEqual(driver.shape(3, 0, 4), { scaleX: 1, scaleY: 1, offsetX: 0 })
})

test('a drag that speeds up stretches, and slowing down squishes', () => {
  const driver = new JellyDriver()
  driver.snap(0)
  driver.grab(0, 0)
  let lead = 0
  let max = 1
  let min = 1
  for (let t = 1 / 120; t <= 1.2; t += 1 / 120) {
    lead += (t < 0.4 ? 4 : 0) / 120
    driver.advance(lead, t)
    const j = driver.shape(lead, 0, 4)
    max = Math.max(max, j.scaleX)
    min = Math.min(min, j.scaleX)
  }
  assert.ok(max > 1.03, `stretch ${max}`)
  assert.ok(min < 0.98, `squish ${min}`)
})

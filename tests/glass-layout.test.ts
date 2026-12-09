import assert from 'node:assert/strict'
import { test } from 'node:test'
import { glassLayoutRect } from '../src/glass/press.ts'

test('remeasuring pressed content recovers the same layout throughout a moving spring', () => {
  const layout = { x: 20, y: 12, width: 180, height: 44 }
  for (const contentScale of [1, 1.0125, 1.06, 1.067, 1.0005]) {
    const offset = { x: 8.25, y: -3.125 }
    const width = layout.width * contentScale
    const height = layout.height * contentScale
    const measured = {
      x: layout.x + offset.x + (layout.width - width) / 2,
      y: layout.y + offset.y + (layout.height - height) / 2,
      width,
      height,
    }
    const recovered = glassLayoutRect(measured, offset, contentScale)
    for (const key of ['x', 'y', 'width', 'height'] as const) assert.ok(Math.abs(recovered[key] - layout[key]) < 1e-10)
  }
})

test('content shows only inside glass smaller than it, and is never clipped once the glass covers it', async () => {
  const { glassContentClip } = await import('../src/glass/press.ts')
  const layout = { x: 100, y: 10, width: 160, height: 44 }
  // At rest, and while a press swells the glass past it: no clip.
  assert.equal(glassContentClip(layout, { x: 0, y: 0 }, { ...layout, radius: 22 }), null)
  assert.equal(glassContentClip(layout, { x: 0, y: 0 }, { x: 98, y: 8, width: 164, height: 48, radius: 24 }), null)
  // A title grown wider than its glass, riding centre to centre: cut evenly at both ends.
  assert.deepEqual(glassContentClip(layout, { x: 0, y: 0 }, { x: 120, y: 10, width: 120, height: 44, radius: 22 }), {
    top: 0, right: 20, bottom: 0, left: 20, radius: 22,
  })
  // Content riding 10 px left with its glass: the cut moves with it.
  assert.deepEqual(glassContentClip(layout, { x: -10, y: 0 }, { x: 110, y: 10, width: 120, height: 44, radius: 22 }), {
    top: 0, right: 20, bottom: 0, left: 20, radius: 22,
  })
})

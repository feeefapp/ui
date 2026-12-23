import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  NO_ZOOM, backdropOf, clampZoom, coverStyle, fittedRect, mixRect, pullCloses, pulledBy, pulledRect, swipeStep, zoomAt, zoomedRect,
} from '../src/media/media-viewer-model'

const view = { width: 400, height: 800 }

test('media takes the largest box of its shape, the whole view when it is unknown', () => {
  assert.deepEqual(fittedRect({ width: 1600, height: 800 }, view), { x: 0, y: 300, width: 400, height: 200 })
  assert.deepEqual(fittedRect({ width: 500, height: 1000 }, view), { x: 0, y: 0, width: 400, height: 800 })
  assert.deepEqual(fittedRect(null, view), { x: 0, y: 0, width: 400, height: 800 })
  assert.deepEqual(fittedRect({ width: 0, height: 3 }, view), { x: 0, y: 0, width: 400, height: 800 })
})

test('it grows out of a square thumbnail with the crop opening up', () => {
  const content = { width: 400, height: 200 }
  const thumb = { x: 0, y: 0, width: 80, height: 80 }
  const rest = fittedRect(content, view)
  // In the thumbnail: scaled to cover it, the sides cut away, its corners.
  assert.deepEqual(coverStyle(content, thumb, 12), { transform: 'translate(-40px, 0px) scale(0.4)', clipPath: 'inset(0px 100px round 30px)' })
  assert.deepEqual(coverStyle(content, rest, 0), { transform: 'translate(0px, 300px) scale(1)', clipPath: '' })
  const half = mixRect(thumb, rest, 0.5)
  assert.deepEqual(half, { x: 0, y: 150, width: 240, height: 140 })
})

test('a pull shrinks it and fades the backdrop, and only a real one closes', () => {
  assert.equal(pulledBy(200, 800), 0.5)
  assert.equal(pulledBy(-900, 800), 1)
  assert.equal(backdropOf(0), 1)
  assert.ok(Math.abs(backdropOf(1) - 0.2) < 1e-9)
  const rect = pulledRect({ x: 0, y: 300, width: 400, height: 200 }, 80, 800)
  assert.ok(rect.width < 400 && rect.y + rect.height / 2 === 480)
  assert.equal(pullCloses(60, 0), false)
  assert.equal(pullCloses(200, 0), true)
  assert.equal(pullCloses(-200, -100), true)
  assert.equal(pullCloses(40, 1500), true)
  // On its way back.
  assert.equal(pullCloses(200, -900), false)
})

test('a swipe follows the reading direction', () => {
  assert.equal(swipeStep(-250, 0, 420, false), 1)
  assert.equal(swipeStep(250, 0, 420, false), -1)
  assert.equal(swipeStep(-250, 0, 420, true), -1)
  assert.equal(swipeStep(250, 0, 420, true), 1)
  assert.equal(swipeStep(-60, -900, 420, false), 1)
  assert.equal(swipeStep(-60, 0, 420, false), 0)
  assert.equal(swipeStep(-250, 900, 420, false), 0)
})

test('zoom keeps the point under the finger and never uncovers the view', () => {
  const zoomed = zoomAt(NO_ZOOM, 2.5, 50, -20, view)
  assert.equal(zoomed.scale, 2.5)
  // The point under (50, -20) stays there.
  assert.equal(50 * 2.5 + zoomed.x, 50)
  assert.equal(-20 * 2.5 + zoomed.y, -20)
  assert.deepEqual(clampZoom({ scale: 2, x: 999, y: -999 }, view), { scale: 2, x: 200, y: -400 })
  assert.deepEqual(clampZoom({ scale: 0.4, x: 30, y: 30 }, view), NO_ZOOM)
  assert.equal(zoomAt(NO_ZOOM, 40, 0, 0, view).scale, 5)
  assert.deepEqual(zoomedRect({ x: 0, y: 300, width: 400, height: 200 }, { scale: 2.5, x: 0, y: 0 }, view), { x: -300, y: 150, width: 1000, height: 500 })
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COMPACT_HEIGHT, COMPACT_TRIGGER, RESTORE_TRIGGER, compactGeometry, compactScroll, minimizeGeometry, minimizeProgress, MINIMIZE_DISTANCE } from '../src/containers/tab-view-minimize'
import { tabMinimizeFixture } from '../flutter/tool/tab_minimize_fixture'

const at = {
  chrome: { x: 0, y: 0, width: 374, height: 120 },
  bar: { x: 47, y: 60, width: 280, height: 60 },
  track: 280,
  option: { x: 51, y: 64, width: 72, height: 52 },
  icon: { dx: 0, dy: 8 },
  accessory: { x: 0, y: 0, width: 374, height: 52 },
  search: null,
  gap: 8,
  rtl: false,
}

test('scrolling moves the progress continuously, both ways', () => {
  assert.equal(minimizeProgress(0, MINIMIZE_DISTANCE / 4, 200), 0.25)
  assert.equal(minimizeProgress(0.25, MINIMIZE_DISTANCE / 4, 200), 0.5)
  assert.ok(minimizeProgress(0.5, -10, 200) < 0.5)
  assert.equal(minimizeProgress(0.8, 4, 0), 0, 'the top restores the bar')
  assert.equal(minimizeProgress(0, 2, 2), 2 / 24 < 2 / MINIMIZE_DISTANCE ? 2 / 24 : 2 / MINIMIZE_DISTANCE)
  assert.equal(minimizeProgress(0.98, 50, 400), 1)
})

test('rest and minimized ends', () => {
  const full = minimizeGeometry(at, 0)
  assert.deepEqual(full.bar, { x: 47, y: 60, width: 280, height: 60 })
  assert.deepEqual(full.accessory, { x: 0, y: 0, width: 374 })
  assert.deepEqual({ x: full.trackShift.x + 0, y: full.trackShift.y + 0 }, { x: 0, y: 0 })
  const min = minimizeGeometry(at, 1)
  // A 48pt circle centred on the bar's line (iOS 27).
  assert.deepEqual(min.bar, { x: 0, y: 66, width: 48, height: 48 })
  assert.deepEqual(min.accessory, { x: 56, y: 64, width: 318 })
  // The selected tab's centre (4 + 36 = 40 from the bar's start, 30 down) ends at the circle's (24, 24).
  assert.deepEqual(min.trackShift, { x: -16, y: -6 })
  assert.deepEqual(min.icon, { dx: 0, dy: 8 })
})

test('the accessory never overlaps the shrinking bar', () => {
  for (let i = 0; i <= 20; i++) {
    const f = minimizeGeometry(at, i / 20)
    const a = f.accessory!
    if (a.y + at.accessory.height > at.bar.y) assert.ok(a.x >= f.bar.x + f.bar.width + at.gap - 1e-9, `t=${i / 20}`)
  }
})

test('right to left mirrors the ends', () => {
  const min = minimizeGeometry({ ...at, rtl: true }, 1)
  assert.deepEqual(min.bar, { x: 326, y: 66, width: 48, height: 48 })
  assert.deepEqual(min.accessory, { x: 0, y: 64, width: 318 })
})

test('the search bubble shrinks to a circle at the trailing edge, the accessory between', () => {
  const withSearch = { ...at, bar: { ...at.bar, x: 0, width: 304 }, search: { x: 312, y: 60, width: 60, height: 60 } }
  const min = minimizeGeometry(withSearch, 1)
  assert.deepEqual(min.search, { x: 326, y: 66, width: 48, height: 48 })
  assert.deepEqual(min.accessory, { x: 56, y: 64, width: 262 })
  for (let i = 0; i <= 20; i++) {
    const f = minimizeGeometry(withSearch, i / 20)
    const a = f.accessory!
    if (a.y + at.accessory.height > at.bar.y) assert.ok(a.x + a.width <= f.search!.x - at.gap + 1e-9, `t=${i / 20}`)
  }
  const rtl = minimizeGeometry({ ...withSearch, rtl: true, search: { ...withSearch.search, x: 0 } }, 1)
  assert.deepEqual(rtl.search, { x: 0, y: 66, width: 48, height: 48 })
  assert.deepEqual(rtl.accessory, { x: 56, y: 64, width: 262 })
})

test('the shared fixture is current', () => {
  const file = JSON.parse(readFileSync(new URL('../flutter/test/fixtures/tab_minimize.json', import.meta.url), 'utf8'))
  assert.deepEqual(file, JSON.parse(JSON.stringify(tabMinimizeFixture())), 'run npx tsx flutter/tool/generate_tab_minimize_fixture.ts')
})

test('compact: a run down compacts, a shorter run up or the top restores, jitter never flips it', () => {
  let s = { target: 0 as 0 | 1, run: 0 }
  s = compactScroll(s, COMPACT_TRIGGER - 1, 300)
  assert.equal(s.target, 0)
  s = compactScroll(s, 1, 300)
  assert.equal(s.target, 1)
  s = compactScroll(s, -(RESTORE_TRIGGER - 1), 300)
  assert.equal(s.target, 1, 'a short flick up keeps it compact')
  s = compactScroll(s, 3, 300)
  assert.equal(s.target, 1)
  s = compactScroll(s, -RESTORE_TRIGGER, 300)
  assert.equal(s.target, 0)
  assert.equal(compactScroll({ target: 1, run: 50 }, 5, 10).target, 0, 'near the top the bar is full')
})

test('compact geometry: the bar scales about its bottom edge, centred, every icon to the middle', () => {
  const rest = compactGeometry(at, 0)
  assert.deepEqual(rest.bar, at.bar)
  assert.equal(rest.scale, 1)
  const end = compactGeometry(at, 1)
  assert.equal(end.bar.height, COMPACT_HEIGHT)
  assert.equal(end.bar.y + end.bar.height, at.bar.y + at.bar.height)
  assert.equal(end.bar.x + end.bar.width / 2, at.bar.x + at.bar.width / 2)
  assert.equal(end.scale, COMPACT_HEIGHT / at.bar.height)
  assert.deepEqual(end.icon, { dx: 0, dy: at.icon.dy })
  assert.equal(end.accessory!.y, at.accessory.y + at.bar.height - COMPACT_HEIGHT)
  const withSearch = { ...at, bar: { ...at.bar, x: 10 }, search: { x: 298, y: 60, width: 60, height: 60 } }
  const s = compactGeometry(withSearch, 1)
  assert.equal(s.search!.x - (s.bar.x + s.bar.width), at.gap, 'the gap between bar and search holds')
  const rtl = compactGeometry({ ...withSearch, bar: { ...at.bar, x: 84 }, search: { x: 16, y: 60, width: 60, height: 60 }, rtl: true }, 1)
  assert.equal(rtl.bar.x - (rtl.search!.x + rtl.search!.width), at.gap)
})

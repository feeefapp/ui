import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compactNumber, groupedNumber, niceScale, scaleFraction } from '../src/charts/scale.ts'
import { tintVar } from '../src/charts/tint.ts'

test('niceScale picks round steps from zero', () => {
  assert.deepEqual(niceScale(100), { top: 100, step: 25, ticks: [0, 25, 50, 75, 100] })
  const s = niceScale(87)
  assert.equal(s.ticks[0], 0)
  assert.ok(s.top >= 87)
  assert.ok(s.ticks.length - 1 <= 4)
  assert.ok([1, 2, 2.5, 5].some((m) => Math.abs(Math.log10(s.step / m) % 1) < 1e-9))
})

test('niceScale falls back for empty or invalid maxima', () => {
  for (const v of [0, -5, NaN, Infinity]) assert.deepEqual(niceScale(v), { top: 1, step: 1, ticks: [0, 1] })
})

test('niceScale keeps whole steps for counts', () => {
  assert.deepEqual(niceScale(1.04, 4, true).ticks, [0, 1, 2])
  assert.deepEqual(niceScale(3.12, 4, true).ticks, [0, 1, 2, 3, 4])
  assert.deepEqual(niceScale(9.36, 4, true).ticks, [0, 5, 10])
  assert.deepEqual(niceScale(9.36).ticks, [0, 2.5, 5, 7.5, 10])
  assert.deepEqual(niceScale(93.6, 4, true).ticks, [0, 25, 50, 75, 100])
})

test('scaleFraction clamps to the axis', () => {
  const s = niceScale(40)
  assert.equal(scaleFraction(s, -3), 0)
  assert.equal(scaleFraction(s, s.top * 2), 1)
  assert.equal(scaleFraction(s, s.top / 2), 0.5)
  assert.equal(scaleFraction({ top: 0, step: 1, ticks: [0] }, 5), 0)
})

test('compactNumber shortens figures', () => {
  assert.equal(compactNumber(950), '950')
  assert.equal(compactNumber(1200), '1.2k')
  assert.equal(compactNumber(12000), '12k')
  assert.equal(compactNumber(1_500_000), '1.5M')
  assert.equal(compactNumber(2_000_000_000), '2B')
  assert.equal(compactNumber(0.25), '0.3')
  assert.equal(compactNumber(-1200), '-1.2k')
})

test('groupedNumber groups thousands and keeps sign and decimals', () => {
  assert.equal(groupedNumber(1284), '1,284')
  assert.equal(groupedNumber(612400), '612,400')
  assert.equal(groupedNumber(-1234567), '-1,234,567')
  assert.equal(groupedNumber(1234.5, 2), '1,234.50')
  assert.equal(groupedNumber(12), '12')
})

test('tintVar reads the theme token', () => {
  assert.equal(tintVar('teal'), 'var(--lab-tint-teal)')
})

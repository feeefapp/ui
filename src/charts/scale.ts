/** Pure chart math and number formatting (no DOM, no React). */

/** A value axis of round numbers: ticks from 0 to `top`, a 1 / 2 / 2.5 / 5 × 10ⁿ step, at most `maxTicks` intervals.
 * With `whole`, only whole steps: half an order means nothing. */
export type NiceScale = { top: number; step: number; ticks: number[] }

export const scaleFraction = (scale: NiceScale, value: number) => (scale.top <= 0 ? 0 : Math.min(Math.max(value / scale.top, 0), 1))

export function niceScale(max: number, maxTicks = 4, whole = false): NiceScale {
  if (!(max > 0) || !Number.isFinite(max)) return { top: 1, step: 1, ticks: [0, 1] }
  const raw = whole ? Math.max(max / maxTicks, 1) : max / maxTicks
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((v) => v * magnitude).find((v) => v >= raw - 1e-9 && (!whole || Number.isInteger(v)))!
  const count = Math.ceil(max / step - 1e-9)
  return { top: step * count, step, ticks: Array.from({ length: count + 1 }, (_, i) => Number((step * i).toFixed(6))) }
}

/** Short figures for axes and tiles: 950, 1.2k, 12k, 1.5M. Latin digits, as the app uses. */
export function compactNumber(value: number): string {
  const a = Math.abs(value)
  const trim = (x: number, digits: number) => {
    const v = x.toFixed(digits)
    return v.includes('.') ? v.replace(/\.?0+$/, '') : v
  }
  if (a >= 1e9) return `${trim(value / 1e9, a >= 1e10 ? 0 : 1)}B`
  if (a >= 1e6) return `${trim(value / 1e6, a >= 1e7 ? 0 : 1)}M`
  if (a >= 1e3) return `${trim(value / 1e3, a >= 1e4 ? 0 : 1)}k`
  if (a === Math.round(a)) return String(Math.round(value))
  return trim(value, 1)
}

/** Grouped figures for a single number shown large: 1,284 · 612,400. */
export function groupedNumber(value: number, decimals = 0): string {
  const [whole, frac] = Math.abs(value).toFixed(decimals).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const sign = value < 0 ? '-' : ''
  return frac === undefined ? `${sign}${grouped}` : `${sign}${grouped}.${frac}`
}

/** CSS colour [color] at [alpha] (Color.withValues(alpha:)). */
export const withAlpha = (color: string, alpha: number) => `color-mix(in srgb, ${color} ${alpha * 100}%, transparent)`

/** Color.lerp(a, b, t) as a CSS colour. */
export const lerpColor = (a: string, b: string, t: number) => `color-mix(in srgb, ${a} ${(1 - t) * 100}%, ${b})`

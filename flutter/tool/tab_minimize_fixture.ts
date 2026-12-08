/** The tab bar minimize vectors shared by tests/tab-view-minimize.test.ts and the Dart twin's test. */
import { compactGeometry, compactScroll, minimizeGeometry, minimizeProgress, type CompactScroll, type MinimizeBoxes } from '../../src/containers/tab-view-minimize'

const round = (value: number) => Math.round(value * 1e6) / 1e6
const box = (b: { x: number; y: number; width: number; height?: number } | null) =>
  b && { x: round(b.x), y: round(b.y), width: round(b.width), ...(b.height === undefined ? {} : { height: round(b.height) }) }

// A 402pt phone (iOS 27 kit): 21pt insets, a 290×62 bar of three tabs, a 62pt search circle 8pt
// after it, a 48pt accessory 8pt above. The other cases drop the search, the accessory, or both.
const phone: MinimizeBoxes = {
  chrome: { x: 0, y: 0, width: 360, height: 118 },
  bar: { x: 0, y: 56, width: 290, height: 62 },
  track: 290,
  option: { x: 99, y: 60, width: 102, height: 54 },
  icon: { dx: 0, dy: 6.75 },
  accessory: { x: 0, y: 0, width: 360, height: 48 },
  search: { x: 298, y: 56, width: 62, height: 62 },
  gap: 8,
  rtl: false,
}
const CASES: { name: string; at: MinimizeBoxes }[] = [
  { name: 'search and accessory', at: phone },
  { name: 'search only', at: { ...phone, chrome: { ...phone.chrome, height: 62 }, bar: { ...phone.bar, y: 0 }, option: { ...phone.option, y: 4 }, search: { ...phone.search!, y: 0 }, accessory: null } },
  { name: 'accessory only', at: { ...phone, bar: { ...phone.bar, x: 0, width: 360 }, track: 360, search: null } },
  { name: 'bar only', at: { ...phone, chrome: { ...phone.chrome, height: 62 }, bar: { x: 4, y: 0, width: 352, height: 62 }, track: 352, option: { x: 8, y: 4, width: 93, height: 54 }, accessory: null, search: null } },
  { name: 'right to left', at: { ...phone, bar: { ...phone.bar, x: 70 }, option: { ...phone.option, x: 169 }, search: { ...phone.search!, x: 0 }, rtl: true } },
]
const STEPS = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]

export function tabMinimizeFixture() {
  return {
    progress: [
      [0, 14, 200],
      [0.25, 14, 200],
      [0.5, -10, 200],
      [0.8, 4, 0],
      [0, 2, 2],
      [0.98, 50, 400],
      [1, -40, 300],
    ].map(([p, delta, top]) => [p, delta, top, round(minimizeProgress(p, delta, top))]),
    geometry: CASES.map(({ name, at }) => ({
      name,
      at,
      frames: STEPS.map((t) => {
        const f = minimizeGeometry(at, t)
        return {
          t,
          bar: box(f.bar),
          accessory: box(f.accessory),
          search: box(f.search),
          trackShift: { x: round(f.trackShift.x), y: round(f.trackShift.y) },
          icon: { dx: round(f.icon.dx), dy: round(f.icon.dy) },
        }
      }),
    })),
    compactScroll: (
      [
        [0, 0, 12, 200],
        [0, 12, 12, 200],
        [0, 12, -4, 200],
        [1, 30, -6, 200],
        [1, -6, -6, 200],
        [1, 30, 8, 20],
        [0, -12, 40, 400],
      ] as [CompactScroll['target'], number, number, number][]
    ).map(([target, run, delta, top]) => {
      const next = compactScroll({ target, run }, delta, top)
      return [target, run, delta, top, next.target, round(next.run)]
    }),
    compact: CASES.map(({ name, at }) => ({
      name,
      frames: STEPS.map((t) => {
        const f = compactGeometry(at, t)
        return { t, bar: box(f.bar), accessory: box(f.accessory), search: box(f.search), scale: round(f.scale), icon: { dx: round(f.icon.dx), dy: round(f.icon.dy) } }
      }),
    })),
  }
}

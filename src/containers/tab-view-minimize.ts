/**
 * The tab bar's minimize morph as pure geometry (twin: flutter/lib/containers/tab_view_minimize.dart).
 * One progress value runs from 0 (the full bar, the accessory above it) to 1 (the selected tab as a
 * round bubble at the leading edge, the search bubble, if any, a round bubble at the trailing edge,
 * the accessory filling the row between them). Scrolling moves the progress; every frame places the
 * pieces between the boxes measured at rest.
 */

export type MinimizeBox = { x: number; y: number; width: number; height: number }

/** Boxes measured with the bar full, in the chrome's coordinates. */
export type MinimizeBoxes = {
  chrome: MinimizeBox
  bar: MinimizeBox
  /** The tabs' resting width: held while minimizing, the bar clips them. */
  track: number
  /** The selected tab. */
  option: MinimizeBox
  /** How far the selected tab's icon is from the tab's centre (it moves there as the label goes). */
  icon: { dx: number; dy: number }
  accessory: MinimizeBox | null
  /** The search bubble (a tab with the search role, beside the bar). */
  search: MinimizeBox | null
  /** Space between the accessory and the bar. */
  gap: number
  rtl: boolean
}

export type MinimizeFrame = {
  bar: { x: number; y: number; width: number; height: number }
  accessory: { x: number; y: number; width: number } | null
  /** The search bubble: it shrinks to a circle as small as the bar's, at the trailing edge. */
  search: { x: number; y: number; width: number; height: number } | null
  /** Moves the tabs so the selected one ends centred in the round bubble. */
  trackShift: { x: number; y: number }
  /** Moves the selected icon to the centre of its tab. */
  icon: { dx: number; dy: number }
}

/** Scroll distance (px) that takes the bar from full to minimized. */
export const MINIMIZE_DISTANCE = 56
/** Scrolling back up restores it over a shorter distance, so the bar returns readily. */
export const RESTORE_DISTANCE = 40
/** The minimized bubble's diameter (iOS 27: a 40pt tab in a 48pt glass circle), centred on the
 * line the full bar sat on. */
export const MINIMIZED_SIZE = 48
/** Within this distance of the top the bar can't be more minimized than the scroll position allows. */
export const MINIMIZE_TOP = 24

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** The bar gives up its width early... */
const early = (t: number) => 1 - (1 - t) ** 4
/** ...and the accessory drops into the row only once the bar has made room (smoothstep, delayed). */
const descend = (t: number) => {
  const u = clamp01((t - 0.35) / 0.65)
  return u * u * (3 - 2 * u)
}

/** The progress after the content scrolled by `delta` px to `top`. */
export function minimizeProgress(progress: number, delta: number, top: number) {
  if (top <= 0) return 0
  const next = progress + delta / (delta > 0 ? MINIMIZE_DISTANCE : RESTORE_DISTANCE)
  return clamp01(Math.min(next, top / MINIMIZE_TOP))
}

/** Where the pieces sit at progress `t`. */
export function minimizeGeometry(at: MinimizeBoxes, t: number): MinimizeFrame {
  const p = clamp01(t)
  const round = Math.min(at.bar.height, MINIMIZED_SIZE)
  const barEnd = at.rtl ? at.chrome.width - round : 0
  const shrink = early(p)
  const height = lerp(at.bar.height, round, shrink)
  const bar = {
    x: lerp(at.bar.x, barEnd, shrink),
    y: at.bar.y + (at.bar.height - height) / 2,
    width: lerp(at.bar.width, round, shrink),
    height,
  }
  let search: MinimizeFrame['search'] = null
  if (at.search) {
    const s = at.search
    const size = lerp(s.height, round, shrink)
    search = {
      x: lerp(s.x, at.rtl ? 0 : at.chrome.width - round, shrink),
      y: at.bar.y + (at.bar.height - size) / 2,
      width: lerp(s.width, round, shrink),
      height: size,
    }
  }
  // Room the trailing circle keeps once minimized.
  const trailing = at.search ? round + at.gap : 0
  let accessory: MinimizeFrame['accessory'] = null
  if (at.accessory) {
    const a = at.accessory
    const y = lerp(a.y, at.bar.y + (at.bar.height - a.height) / 2, descend(p))
    // Its edges glide to the circles' sides; once it shares their row it never crosses them, so the
    // accessory makes room as the bar and the search bubble give it.
    const sharesRow = y + a.height > at.bar.y
    if (at.rtl) {
      let left = lerp(a.x, trailing, shrink)
      let right = lerp(a.x + a.width, at.chrome.width - round - at.gap, shrink)
      if (sharesRow) {
        right = Math.min(right, bar.x - at.gap)
        if (search) left = Math.max(left, search.x + search.width + at.gap)
      }
      accessory = { x: left, y, width: Math.max(0, right - left) }
    } else {
      let right = lerp(a.x + a.width, at.chrome.width - trailing, shrink)
      let left = lerp(a.x, round + at.gap, shrink)
      if (sharesRow) {
        left = Math.max(left, bar.x + bar.width + at.gap)
        if (search) right = Math.min(right, search.x - at.gap)
      }
      accessory = { x: left, y, width: Math.max(0, right - left) }
    }
  }
  const optionCentre = at.option.x - at.bar.x + at.option.width / 2
  const optionMiddle = at.option.y - at.bar.y + at.option.height / 2
  return {
    bar,
    accessory,
    search,
    trackShift: { x: (round / 2 - optionCentre) * shrink, y: (round / 2 - optionMiddle) * shrink },
    icon: { dx: at.icon.dx * p, dy: at.icon.dy * p },
  }
}

/*
 * Compact (`minimize="compact"`): the bar keeps every tab and shrinks a little, its labels fading
 * out and its icons gliding to the middle of their tabs, then grows back. Scrolling only picks the
 * end: a run of COMPACT_TRIGGER px down compacts it, RESTORE_TRIGGER px up (or the top) restores it,
 * and a spring carries it there, so wheel steps and finger jitter never show in the bar.
 */

/** The compact bar's height: the 62pt bar scaled by 52/62, so its 28pt glyphs ink about 23pt. */
export const COMPACT_HEIGHT = 52
/** Scroll run (px) down that compacts the bar. */
export const COMPACT_TRIGGER = 20
/** Scroll run (px) up that restores it: shorter, so the bar comes back readily. */
export const RESTORE_TRIGGER = 10

/** The scroll state compacting keeps: the end the bar is heading to and the run in one direction. */
export type CompactScroll = { target: 0 | 1; run: number }

/** The state after the content scrolled by `delta` px to `top`. */
export function compactScroll(state: CompactScroll, delta: number, top: number): CompactScroll {
  if (delta === 0) return state
  const run = Math.sign(delta) === Math.sign(state.run) ? state.run + delta : delta
  if (top <= MINIMIZE_TOP) return { target: 0, run }
  if (run >= COMPACT_TRIGGER) return { target: 1, run }
  if (run <= -RESTORE_TRIGGER) return { target: 0, run }
  return { target: state.target, run }
}

export type CompactFrame = {
  bar: { x: number; y: number; width: number; height: number }
  /** The accessory moves down with the bar's top edge; its width stays its own. */
  accessory: { x: number; y: number; width: number } | null
  search: { x: number; y: number; width: number; height: number } | null
  /** The tabs' scale (1 at rest), from their top-left corner: the bar's box scales by it too. */
  scale: number
  /** Moves every icon (in the tabs' own pixels) to the middle of its tab as the labels fade. */
  icon: { dx: number; dy: number }
}

/** Where the pieces sit at compact progress `t`: the bar and the search bubble scale about their
 * bottom edge and the row stays centred. */
export function compactGeometry(at: MinimizeBoxes, t: number): CompactFrame {
  const p = clamp01(t)
  const scale = lerp(1, Math.min(1, COMPACT_HEIGHT / at.bar.height), p)
  const width = at.bar.width * scale
  const height = at.bar.height * scale
  const s = at.search
  const searchWidth = s ? s.width * scale : 0
  const row = width + (s ? at.gap + searchWidth : 0)
  const restLeft = s ? Math.min(at.bar.x, s.x) : at.bar.x
  const restRight = s ? Math.max(at.bar.x + at.bar.width, s.x + s.width) : at.bar.x + at.bar.width
  const left = (restLeft + restRight) / 2 - row / 2
  const searchFirst = s !== null && s.x < at.bar.x
  const bar = { x: searchFirst ? left + searchWidth + at.gap : left, y: at.bar.y + at.bar.height - height, width, height }
  const search = s
    ? { x: searchFirst ? left : left + width + at.gap, y: s.y + s.height * (1 - scale), width: searchWidth, height: s.height * scale }
    : null
  const a = at.accessory
  return {
    bar,
    accessory: a ? { x: a.x, y: a.y + at.bar.height - height, width: a.width } : null,
    search,
    scale,
    icon: { dx: 0, dy: at.icon.dy * p },
  }
}

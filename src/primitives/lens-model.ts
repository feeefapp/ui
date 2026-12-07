import { glassStretch } from '../glass/press'
import type { GlassShape } from '../glass/geometry'
import { projectMomentum, rubberBandClamp } from '../physics/spring'

/**
 * Pure maths of a control's glass lens: the moving part of a segmented control, a switch or a
 * slider that turns into clear glass while pressed or dragged (iOS 26: "control thumbs … have a new
 * liquid glass appearance for interactions"). It swells, stretches along the drag with its speed,
 * shows the touch glow (`glass/press`) and springs back. Also the switch's drag-to-toggle, a
 * content button's press scale and the invisible touch hit area. Shared with the Flutter twin
 * (`lens_model.dart`, vectors in `flutter/test/fixtures/lens.json`).
 */

/** How much a pressed switch or slider thumb grows into its lens: iOS 26.2's 37 × 24 thumb becomes
 * a 57 × 37 lens (research/liquid-glass/LENS-MEASURED.md §1). A segmented pill grows by
 * `LENS_PILL_LIFT` instead. */
export const LENS_THUMB_SCALE = 1.54
/** How far (px) a liquid pill lens (segmented control, tab bar) reaches past each side of its
 * pill: `share` of the pill's size plus `px`. iOS 26.2's 96.6 × 27.7 segment pill becomes a
 * 119.7 × 43.3 lens and its 75.5 × 54 tab pill a 96 × 74.3 one, 10 px out of its bar (the light
 * tunnel, LENS-MEASURED.md §7). Flutter's `lensPillLiftX/Y` match. */
export const LENS_PILL_LIFT = { x: { share: 0.06, px: 5.8 }, y: { share: 0.09, px: 5.3 } } as const

/** The lift (px, each side) of a `width` × `height` pill at full lens. */
export function lensPillLift(width: number, height: number) {
  return { x: LENS_PILL_LIFT.x.share * width + LENS_PILL_LIFT.x.px, y: LENS_PILL_LIFT.y.share * height + LENS_PILL_LIFT.y.px }
}
/** How much a tab (its icon and label) grows under the lens, like iOS 26.2's tab item (26.7 → 32 pt
 * wide, LENS-MEASURED.md §4). A segment's label keeps its size under the lens (iOS 26.3, the light
 * tunnel, §7). The backdrop itself never grows. Flutter's
 * `lensLabelScale` matches. */
export const LENS_LABEL_SCALE = 1.2

/**
 * The glass a pill turns into at `lens` (0 rest … 1 glass): a lens that bends what is behind it
 * (`lifts`: liquid glass where refraction runs) lifts out by `LENS_PILL_LIFT` (corners grow with
 * it), out past the track as iOS's, its rim showing what lies just beyond it; a lens that can't
 * bend keeps the pill's own box, so it never shows the track's edge or what is past it. `radius` is
 * the pill's corner radius.
 */
export function lensPillShape(pill: { x: number; y: number; width: number; height: number }, radius: number, lens: number, lifts: boolean): GlassShape {
  const t = lifts ? clampLens(lens) : 0
  const lift = lensPillLift(pill.width, pill.height)
  const x = lift.x * t
  const y = lift.y * t
  return {
    x: pill.x - x,
    y: pill.y - y,
    width: pill.width + 2 * x,
    height: pill.height + 2 * y,
    radius: Math.min(radius, pill.width / 2, pill.height / 2) + y,
  }
}

/**
 * The scale of an option under the lens, around the option's own centre: `LENS_LABEL_SCALE` eased in
 * with the lens and by how much of the option it covers (`lensCoverage`; 1 for the option it rests
 * on), so a dragged lens grows the options it passes and never tears their content.
 */
export function lensInkZoom(lens: number, coverage = 1) {
  return 1 + (LENS_LABEL_SCALE - 1) * clampLens(lens) * clampLens(coverage)
}

/**
 * How strongly an option shows the selected ink, 0 … 1. At rest the ink is cut to the pill as it
 * passes (a label turns over where the opaque pill covers it, 1 inside it); under the lens the cut
 * opens to the whole option (`lens` of the way) and the ink fades with how much of the option the
 * lens covers, so a label changes colour as one piece, never split down a word.
 */
export function lensInkAlpha(lens: number, coverage: number) {
  return 1 - clampLens(lens) * (1 - clampLens(coverage))
}

/**
 * How much of an option's plain (unselected) content shows under its ink: all of it at rest (the
 * ink is cut to the pill and the plain content shows around it); under the lens it fades out as the
 * ink fades in, so the two copies crossfade and never show both at full strength (a scaled copy is
 * rasterized on its own pixel grid, which would leave a ghost edge).
 */
export function lensPlainAlpha(lens: number, coverage: number) {
  return 1 - clampLens(lens) * lensInkAlpha(lens, coverage)
}

/**
 * How much of an option (`start`, `width` along the track) the pill (`pillStart`, `pillWidth`)
 * covers, 0 … 1: 1 when their centres meet, 0 an option's width apart, eased (smoothstep) between.
 */
export function lensCoverage(pillStart: number, pillWidth: number, start: number, width: number) {
  if (!(width > 0) || ![pillStart, pillWidth, start].every(Number.isFinite)) return 0
  const t = 1 - Math.abs(pillStart + pillWidth / 2 - (start + width / 2)) / width
  if (t <= 0) return 0
  if (t >= 1) return 1
  return t * t * (3 - 2 * t)
}

function clampLens(lens: number) {
  return Number.isFinite(lens) ? Math.max(0, Math.min(1, lens)) : 0
}

/** The lens stretches by the distance the pointer covers in this many seconds (rubber-banded). */
export const LENS_STRETCH_TIME = 0.1
/** How far (px) a switch thumb can be pulled past either end, with rubber-band resistance. */
export const SWITCH_OVERDRAG = 6
/** Deceleration a released switch thumb is projected with (`projectMomentum`), like a segmented pill. */
export const SWITCH_DECELERATION = 0.97
/** How much a filled, tonal, elevated, outlined or destructive button in content grows while pressed:
 * a subtle, iOS-like give with no glow. Glass (toolbar) buttons swell by `GLASS_PRESS_SCALE`. */
export const CONTENT_PRESS_SCALE = 1.03
/** Travel (px) before a press on a switch becomes a drag: mouse and pen, then touch. */
export const SWITCH_SLOP = { mouse: 4, touch: 10 } as const

/** How far (px, signed) a lens stretches along a drag moving at `velocity` px/s. */
export function lensStretch(velocity: number) {
  return glassStretch(velocity * LENS_STRETCH_TIME, 0).x
}

/**
 * Where a dragged switch thumb is, as 0 (off) … 1 (on): where it started plus the pointer's travel
 * `dx` (px, logical: toward on is positive) over the thumb's `travel` (px), with a slight rubber
 * band past either end.
 */
export function switchDragPosition(start: number, dx: number, travel: number) {
  if (!(travel > 0)) return start
  return rubberBandClamp(start * travel + dx, 0, travel, SWITCH_OVERDRAG) / travel
}

/** The state a released switch thumb settles on: where its momentum (`velocity` in positions per
 * second) would carry it, so a flick toggles and a careful drop stays on its side. */
export function switchSnap(position: number, velocity: number) {
  return projectMomentum(position, velocity, SWITCH_DECELERATION) >= 0.5 ? 1 : 0
}

/** How far (px) a control `size` px long reaches past each edge to make a `target` px hit area. */
export function touchOutset(size: number, target: number) {
  return Math.max(0, (target - size) / 2)
}

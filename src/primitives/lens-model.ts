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
/** How far (px) a liquid pill lens reaches past its pill on each side, `x` left and right, `y`
 * above and below, per control, measured on iOS 26.3: the held tab bar
 * (`reference/lens-tabbar-ios-*-held.png`, 3.08 px/pt by its labels) grows CtlLab's 94.7 × 53.7 pt
 * rest pill (`plain` scene) into a 111.7 × 70.1 pt lens; a segment's 96 × 28 pill becomes 120 × 44
 * (liquid_glass_widgets' iOS 27 `indicatorExpansion`, LENS-MEASURED.md §1). Flutter's
 * `lensPillLift`. */
export const LENS_PILL_LIFT = { tab: { x: 8.5, y: 8.2 }, segmented: { x: 12, y: 8 } } as const

export type LensPillKind = keyof typeof LENS_PILL_LIFT

/** How much a held pill lens magnifies what it holds, about its centre, at full lift: iOS 26's held
 * tab bar draws its Home label 32.1 pt wide under the glass against 27.3 pt at rest (×1.18; the
 * badge keeps its size and is carried into the rim, where the glass smears it). Flutter's
 * `lensContentMagnify`. */
export const LENS_CONTENT_MAGNIFY = 1.18

/** The magnification at lift `lens` (0 rest … 1 glass): 1 at rest. */
export function lensMagnify(lens: number) {
  return 1 + (LENS_CONTENT_MAGNIFY - 1) * clampLens(lens)
}
/**
 * The glass a pill turns into at `lens` (0 rest … 1 glass): liquid glass (`lifts`, in every
 * browser, bent or not) lifts out by `LENS_PILL_LIFT` (corners grow with it), out past the track as
 * iOS's, its rim showing what lies just beyond it; transparent glass keeps the pill's own box.
 * `radius` is the pill's corner radius.
 */
export function lensPillShape(pill: { x: number; y: number; width: number; height: number }, radius: number, lens: number, lifts: boolean, kind: LensPillKind): GlassShape {
  const t = lifts ? clampLens(lens) : 0
  const x = LENS_PILL_LIFT[kind].x * t
  const y = LENS_PILL_LIFT[kind].y * t
  return {
    x: pill.x - x,
    y: pill.y - y,
    width: pill.width + 2 * x,
    height: pill.height + 2 * y,
    radius: Math.min(radius, pill.width / 2, pill.height / 2) + y,
  }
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

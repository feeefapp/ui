/**
 * The menu morph: its glass platter growing out of the button that opened it and collapsing back
 * into it as one teardrop, the rows fading and blurring with it, and the button giving way and
 * catching it. A port of liquid_glass_widgets' `LiquidMorphPhysics` and `GlassMorphController`
 * (MIT, Sebastian Degenaar; licenses/liquid_glass_widgets.txt), fitted there to 60 fps traces of
 * iOS 27 `UIMenu` (`MagicMorphView`, `_UIContextMenuView`). Pure, no DOM: `menu-surface.tsx` plays
 * it on the web and `flutter/lib/menu/morph_model.dart` is its twin (vectors in
 * flutter/test/fixtures/menu.json). Times in seconds, lengths in px.
 *
 * Left out of the port: the metaball neck to a glass trigger (our trigger and menu are separate
 * glass containers), the content lens warp while opening, and the platter's opacity dissolve (the
 * glass engine has no per-shape opacity: the droplet shrinks to nothing over the same window).
 */
import { motionFade, type Motion } from '../theme-config'

/** A rect with a corner radius, in px. */
export type MorphRect = { x: number; y: number; width: number; height: number }

/** The calibrated constants (LiquidMorphPhysics). */
export const MENU_MORPH = {
  /** The controller springs: the open value (ω₀ rad/s, ζ) and the close value. */
  openSpring: { omega: 17, zeta: 0.76 },
  closeSpring: { omega: 18, zeta: 0.86 },
  /** The platter's own open spring (size and bounds), its overshoot fading out by 0.4 s. */
  platterSpring: { omega: 18, zeta: 0.74 },
  overshootFadeStart: 0.29,
  overshootFadeDuration: 0.11,
  /** The open's first frames lag the input by this. */
  onsetLag: 0.02,
  /** While opening the platter stays a near-circle bubble this long, then relaxes into its corners. */
  roundnessHold: 0.14,
  roundnessRelax: 0.145,
  /** Closing, roundness climbs as `1 − (1 − ρ₀)·s^this`. */
  closeRoundnessExponent: 2.2,
  /** The rows' blur cap in px (CSS blur = Gaussian sigma). */
  contentBlurMax: 8,
  /** The square the open bounds start from before reaching the menu's height. */
  refSquareHeight: 250,
  maxBoundsRatio: 2.25,
  maxBoundsDelta: 310,
  /** Vertical neck drift peaks (open: compact / medium / tall menus; close: medium / tall). */
  openDriftPeak: { compact: 25.5, medium: 44, tall: 39.5, unit: 0.2865 },
  closeDriftPeak: { medium: 49, tall: 62, unit: 0.2047 },
  /** Absolute height envelope of a tall closing droplet. */
  closeHeightEnvelope: 400,
  /** The J-curve overshoot of the platter's path, reduced for long travels. */
  backOut: 2.5,
  minBackOut: 0.7,
  adaptiveTravel: 100,
  /** How far an opening platter's centre may lead its size (px). */
  maxAnchorDrift: 14,
  /** The button's recoil when the platter lands: peak px, its half-travel, the impact depth. */
  maxRecoil: 17.5,
  recoilHalfTravel: 8,
  impactHalfTravel: 75,
  /** A wide button narrows to a circle while the menu is open and splashes back to its width. */
  openTriggerWidth: { omega: 25, zeta: 0.94 },
  closeTriggerWidth: { omega: 13, zeta: 0.795 },
  /** The open settles by this; the close (the button's recoil and splash) by this. */
  openEnd: 0.42,
  closeEnd: 0.55,
  /** Reduced motion: a short crossfade of the rows in and out instead. */
  fadeIn: 0.15,
  fadeOut: 0.1,
} as const

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const clamp01 = (value: number) => clamp(value, 0, 1)
const smoothstep01 = (x: number) => {
  const c = clamp01(x)
  return c * c * (3 - 2 * c)
}
const center = (r: MorphRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })
const fromCenter = (cx: number, cy: number, width: number, height: number): MorphRect => ({
  x: cx - width / 2,
  y: cy - height / 2,
  width,
  height,
})

/** Unit step response of a damped spring (natural frequency `omega`, damping `zeta`), v(0) = 0. */
export function stepResponse(t: number, omega: number, zeta: number) {
  if (t <= 0) return 0
  if (zeta < 1 - 1e-6) {
    const r = zeta * omega
    const w = omega * Math.sqrt(1 - zeta * zeta)
    return 1 + Math.exp(-r * t) * (-Math.cos(w * t) - (r / w) * Math.sin(w * t))
  }
  if (zeta > 1 + 1e-6) {
    const s = Math.sqrt(zeta * zeta - 1)
    const r1 = -omega * (zeta - s)
    const r2 = -omega * (zeta + s)
    const c2 = r1 / (r2 - r1)
    const c1 = -1 - c2
    return 1 + c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t)
  }
  return 1 - (1 + omega * t) * Math.exp(-omega * t)
}

/** The morph value `t` into an open that started at `from` (0 = closed): 0 → 1, overshooting. */
export function menuOpenValue(t: number, from = 0) {
  const { omega, zeta } = MENU_MORPH.openSpring
  return from + (1 - from) * stepResponse(t, omega, zeta)
}

/** The morph value `t` into a close that started at `from` (1 = open): → 0, crossing it at ~283 ms. */
export function menuCloseValue(t: number, from = 1) {
  const { omega, zeta } = MENU_MORPH.closeSpring
  return from * (1 - stepResponse(t, omega, zeta))
}

/** J-curve back-out easing with `amplitude`. */
function backOut(t: number, amplitude: number) {
  const u = t - 1
  return u * u * ((amplitude + 1) * u + amplitude) + 1
}

/** The back-out amplitude for a travel of `dx`, `dy` px: 2.5, less past 100 px (≥ 0.7). */
export function adaptiveBackOut(dx: number, dy: number) {
  const travel = Math.hypot(dx, dy)
  if (travel <= MENU_MORPH.adaptiveTravel) return MENU_MORPH.backOut
  return clamp((MENU_MORPH.backOut * MENU_MORPH.adaptiveTravel) / travel, MENU_MORPH.minBackOut, MENU_MORPH.backOut)
}

/** The rows' opacity `t` into an open (soft ghosts at ~90 ms, full by ~190 ms). */
export function openContentOpacity(t: number, openStart = 0) {
  const time = t + clamp01(openStart) * 0.17 - MENU_MORPH.onsetLag
  return smoothstep01((time - 0.07) / 0.1)
}

/** The rows' blur `t` into an open: soft until ~100 ms, sharp by ~190 ms. */
export function openContentBlur(t: number, openStart = 0) {
  const time = t + clamp01(openStart) * 0.17 - MENU_MORPH.onsetLag
  return MENU_MORPH.contentBlurMax * (1 - smoothstep01((time - 0.08) / 0.09))
}

/** The rows' opacity at close value `u`: linear in the platter's scale. */
export function closeContentOpacity(u: number, closeStart = 1) {
  return clamp01(u / clamp(closeStart, 0.05, 1))
}

/** The rows' blur at close value `u`: soft almost at once. */
export function closeContentBlur(u: number, closeStart = 1) {
  const v = clamp01(u / clamp(closeStart, 0.05, 1))
  return clamp(28 * (1 - v), 0, MENU_MORPH.contentBlurMax)
}

/** The opening platter's corner radius: a bubble first, relaxing into `targetRadius`. */
export function openCornerRadius(width: number, height: number, resting: MorphRect, targetRadius: number, t: number, openStart = 0) {
  const shortestHalf = Math.max(0, Math.min(width, height) / 2)
  const restingHalf = Math.max(1e-3, Math.min(resting.width, resting.height) / 2)
  const rho0 = clamp01(targetRadius / restingHalf)
  // Taller menus leave the bubble shape sooner (flat outside 250…520 px).
  const heightF = clamp01((resting.height - 250) / 270)
  const hold = MENU_MORPH.roundnessHold * (1 - 0.5 * heightF)
  const relax = MENU_MORPH.roundnessRelax * (1 + 0.24 * heightF)
  const time = t + clamp01(openStart) * (hold + relax) - MENU_MORPH.onsetLag
  const k = clamp01((time - hold) / relax)
  return shortestHalf * clamp01(rho0 + (1 - rho0) * Math.pow(1 - k, 1.3))
}

/** The closing platter's corner radius: rounder as it shrinks, a circle at the trigger core. */
export function closeCornerRadius(width: number, height: number, resting: MorphRect, targetRadius: number, sizeProgress: number) {
  const shortestHalf = Math.max(0, Math.min(width, height) / 2)
  const restingHalf = Math.max(1e-3, Math.min(resting.width, resting.height) / 2)
  const rho0 = clamp01(targetRadius / restingHalf)
  const roundness = 1 - (1 - rho0) * Math.pow(clamp01(sizeProgress), MENU_MORPH.closeRoundnessExponent)
  return shortestHalf * clamp01(roundness)
}

/** The opening neck's vertical drift (unsigned px) for a menu `menuHeight` tall. */
export function openDrift(t: number, menuHeight: number, openStart = 0) {
  if (t <= 0) return 0
  const diff = stepResponse(t, 24, 0.6) - stepResponse(t, 20, 0.9)
  const fade = 1 - smoothstep01((t - 0.26) / 0.14)
  const { compact, medium, tall, unit } = MENU_MORPH.openDriftPeak
  let peak: number
  if (menuHeight < 250) {
    const tinyScale = clamp01((menuHeight - 48) / 56)
    const compactBase = compact * tinyScale
    peak = compactBase + (medium - compactBase) * clamp01((menuHeight - 104) / 146)
  } else peak = medium + (tall - medium) * clamp01((menuHeight - 250) / 270)
  return ((peak * diff) / unit) * fade * (1 - clamp01(openStart))
}

/** The closing neck's drift away from the trigger (unsigned px): ~49 px within 75 ms, back by ~300 ms. */
export function closeDrift(t: number, menuHeight: number, closeStart = 1) {
  if (t <= 0 || closeStart <= 0.001) return 0
  const unit = stepResponse(t, 20, 1) * (1 - stepResponse(t, 24, 1))
  const { medium, tall } = MENU_MORPH.closeDriftPeak
  const peak = menuHeight < 250 ? medium * clamp01((menuHeight - 95) / 155) : medium + (tall - medium) * clamp01((menuHeight - 250) / 270)
  return ((peak * unit) / MENU_MORPH.closeDriftPeak.unit) * clamp01(closeStart)
}

/** The platter's open progress `t` into an open from `openStart`: one underdamped spring, its overshoot fading out by 0.4 s. */
export function platterOpenProgress(t: number, openStart = 0) {
  const start = clamp01(openStart)
  if (t >= MENU_MORPH.overshootFadeStart + MENU_MORPH.overshootFadeDuration) return 1
  if (t <= 0) return start
  const { omega, zeta } = MENU_MORPH.platterSpring
  const raw = stepResponse(t, omega, zeta)
  const unit = raw <= 1 ? raw : 1 + (raw - 1) * (1 - smoothstep01((t - MENU_MORPH.overshootFadeStart) / MENU_MORPH.overshootFadeDuration))
  return start + (1 - start) * unit
}

/**
 * The opening platter `t` into the open: the trigger's core (`origin`) growing into `resting` with
 * one underdamped spring, starting from a 250 px square's height, plus the neck drift. Exactly
 * `origin` at 0 and `resting` from 0.4 s.
 */
export function openingPlatter(origin: MorphRect, resting: MorphRect, targetRadius: number, t: number, openStart = 0) {
  const targetW = resting.width
  const targetH = resting.height
  const settle = MENU_MORPH.overshootFadeStart + MENU_MORPH.overshootFadeDuration
  const start = clamp01(openStart)
  const remaining = 1 - start
  const time = Math.max(0, t)
  const restingRadius = clamp(targetRadius, 0, Math.min(targetW, targetH) / 2)
  if (targetW <= 1e-3 || targetH <= 1e-3 || remaining <= 0 || time >= settle)
    return { rect: resting, radius: restingRadius, progress: 1 }
  const r = platterOpenProgress(time, start)
  const coreW = origin.width
  const coreH = origin.height
  const tinyFloor = Math.max(coreH, 48)
  const tinyScale = clamp01((targetH - tinyFloor) / Math.max(104 - tinyFloor, 1))
  const ref = clamp(MENU_MORPH.refSquareHeight, targetH - MENU_MORPH.maxBoundsDelta, targetH * MENU_MORPH.maxBoundsRatio)
  const hb0 = Math.max(targetH + (ref - targetH) * tinyScale, Math.max(coreH, 1))
  const scW = coreW / targetW + (1 - coreW / targetW) * r
  const scH = coreH / hb0 + (1 - coreH / hb0) * r
  const hb = hb0 + (targetH - hb0) * r
  const width = r === 0 ? coreW : Math.max(0, targetW * scW)
  const height = r === 0 ? coreH : Math.max(0, hb * scH)
  const from = center(origin)
  const to = center(resting)
  const totalDy = to.y - from.y
  const dirScale = clamp(totalDy / 16, -1, 1)
  const linearH = coreH + (targetH - coreH) * r
  const ty = openDrift(time, targetH, start)
  const cx = from.x + (to.x - from.x) * r
  const cy = from.y + totalDy * r + dirScale * (0.5 * (height - linearH) + 0.5 * r * (targetH - hb) + ty)
  return {
    rect: fromCenter(cx, cy, width, height),
    radius: openCornerRadius(width, height, resting, targetRadius, time, start),
    progress: r,
  }
}

/**
 * The closing glass's uniform scale at close value `u`: `0.2 + 0.8·u`, its floor tapering below
 * 0.24 so the droplet forms a slender tail narrower than the trigger.
 */
export function closeGlassScale(u: number, minTriggerSide: number, menuWidth: number) {
  const v = clamp01(u)
  if (menuWidth <= 0) return clamp(0.2 + 0.8 * v, 0.08, 1)
  const tail = clamp((0.56 * minTriggerSide) / menuWidth, 0.08, 0.2)
  const floor = tail + (0.2 - tail) * smoothstep01(v / 0.24)
  return clamp(floor + (1 - floor) * v, 0.08, 1)
}

/**
 * The closing platter at close value `u`, `t` into the close: `resting` scaled uniformly about the
 * trigger's centre (which keeps its place inside it), a tall menu capped to a droplet's length,
 * pushed away by the neck drift and caught by the trigger's recoil, converging onto the trigger.
 */
export function closingPlatter(options: {
  u: number
  trigger: MorphRect
  resting: MorphRect
  targetRadius: number
  push: { x: number; y: number }
  t: number
  closeStart?: number
  alignX?: number
}) {
  const { trigger, resting, targetRadius, push, t } = options
  const u = clamp01(options.u)
  const closeStart = options.closeStart ?? 1
  const alignX = options.alignX ?? 0
  const minSide = Math.min(trigger.width, trigger.height)
  const pivot = center(trigger)
  const scale = closeGlassScale(u, minSide, resting.width)
  const coreH = minSide * (0.65 + 0.35 * smoothstep01(u / 0.24))
  const envelope = coreH + MENU_MORPH.closeHeightEnvelope * Math.pow(u, 1.1)
  const maxHeight = envelope + Math.max(0, resting.height - (coreH + MENU_MORPH.closeHeightEnvelope)) * Math.pow(u, 2.5)
  const fx = resting.width > 0 ? (pivot.x - resting.x) / resting.width : 0.5
  const fy = resting.height > 0 ? (pivot.y - resting.y) / resting.height : 0.5
  const width = clamp(resting.width * scale, 0, resting.width)
  const height = clamp(Math.min(resting.height * scale, maxHeight), 0, resting.height)
  const baseX = pivot.x - fx * width + width / 2
  const baseY = pivot.y - fy * height + height / 2
  const tail = resting.width > 0 ? clamp((0.56 * minSide) / resting.width, 0.08, 0.2) : 0.2
  const sizeProgress = clamp01((scale - tail) / (1 - tail))
  const radius = closeCornerRadius(width, height, resting, targetRadius, sizeProgress)
  const catchUp = 1 - u
  const drift = Math.sign(center(resting).y - pivot.y) * closeDrift(t, resting.height, closeStart)
  const rawX = baseX + push.x * catchUp
  const rawY = baseY + push.y * catchUp + drift
  const converge = smoothstep01((0.36 - u) / 0.28)
  const triggerX = pivot.x + push.x
  let cx = rawX + (triggerX - rawX) * converge
  if (alignX < -0.1) cx = Math.max(cx, triggerX - trigger.width / 2 + width / 2)
  else if (alignX > 0.1) cx = Math.min(cx, triggerX + trigger.width / 2 - width / 2)
  return { rect: fromCenter(cx, rawY, width, height), radius }
}

/** The trigger's recoil pulse: 0 at the start, 1 at ~183 ms, back to 0 by ~483 ms. */
export function recoilPulse(t: number) {
  if (t <= 0) return 0
  return (stepResponse(t, 17, 0.7) - stepResponse(t, 18, 1)) / 0.139711
}

/** The trigger pushed back as the platter lands in it, along `travel` (vertical only when it has a vertical part). */
export function triggerRecoil(travel: { x: number; y: number }, t: number, closeStart = 1) {
  if (t <= 0 || closeStart <= 0.001) return { x: 0, y: 0 }
  const pulse = recoilPulse(t) * clamp01(closeStart)
  const pureY = Math.abs(travel.y) > 1
  const dx = pureY ? 0 : travel.x
  const distance = pureY ? Math.abs(travel.y) : Math.hypot(travel.x, travel.y)
  const denom = distance + MENU_MORPH.recoilHalfTravel
  return { x: -((MENU_MORPH.maxRecoil * dx) / denom) * pulse || 0, y: -((MENU_MORPH.maxRecoil * travel.y) / denom) * pulse || 0 }
}

/** The trigger's impact compression (~0.96–1) during the close. */
export function triggerImpactScale(travel: { x: number; y: number }, t: number, closeStart = 1) {
  if (t <= 0 || closeStart <= 0.001) return 1
  const pulse = recoilPulse(t) * clamp01(closeStart)
  const magnitude = Math.hypot(travel.x, travel.y)
  const depth = 0.025 + 0.015 * (magnitude / (magnitude + MENU_MORPH.impactHalfTravel))
  return clamp(1 - depth * pulse, 0.92, 1.02)
}

/** A wide trigger's width progress (1 = its width, 0 = a circle) `t` into an open. */
export function openTriggerWidth(t: number, from = 1) {
  const { omega, zeta } = MENU_MORPH.openTriggerWidth
  return clamp01(clamp01(from) * (1 - stepResponse(t, omega, zeta)))
}

/** A wide trigger's width progress `t` into a close: back to its width with a +1.6 % splash at ~400 ms. */
export function closeTriggerWidth(t: number, from = 0) {
  const { omega, zeta } = MENU_MORPH.closeTriggerWidth
  const start = clamp01(from)
  return start + (1 - start) * stepResponse(t, omega, zeta)
}

/** What a menu needs to morph: its trigger, its resting rect and corner radius, and its button kind. */
export type MenuMorphSetup = {
  /** The trigger's box. */
  trigger: MorphRect
  /** The menu's box at rest. */
  resting: MorphRect
  /** The menu's corner radius at rest. */
  radius: number
  /**
   * Set when the trigger is a field frame the menu covers (a select): the frame's corner radius.
   * The menu grows out of the whole frame and lands back on it, corners to corners: no bubble, no
   * droplet, and the field neither recoils nor narrows (its label and outline would part from it).
   */
  fieldRadius?: number
}

/** One frame of the morph, everything the host paints. */
export type MenuMorphFrame = {
  /** The glass platter and its corner radius (null once it has landed in the trigger). */
  platter: (MorphRect & { radius: number }) | null
  /** Scale of the rows (laid out at rest), about `origin` (fractions of the resting rect). */
  contentScale: number
  contentOpacity: number
  /** Blur of the rows in px. */
  contentBlur: number
  /** The trigger: its opacity, offset and scale. */
  trigger: { opacity: number; x: number; y: number; scaleX: number; scaleY: number }
  /** The morph value (0 closed … 1 open), for a reversal to start from. */
  value: number
  /** True once nothing changes any more. */
  settled: boolean
}

/** Where the rows anchor while they scale: the trigger's side of the menu, as fractions. */
export function menuMorphOrigin(setup: MenuMorphSetup) {
  const { x, y } = morphAlignment(setup)
  return { x: (1 + x) / 2, y: (1 + y) / 2 }
}

/** The menu's alignment around its trigger (−1 start, 0 centre, 1 end; y −1 = grows downward). */
export function morphAlignment(setup: MenuMorphSetup) {
  const a = center(setup.trigger)
  const b = center(setup.resting)
  return { x: b.x > a.x + 1 ? -1 : b.x < a.x - 1 ? 1 : 0, y: b.y > a.y + 1 ? -1 : b.y < a.y - 1 ? 1 : 0 }
}

const triggerCore = (trigger: MorphRect) => {
  const side = Math.min(trigger.width, trigger.height)
  const c = center(trigger)
  return fromCenter(c.x, c.y, side, side)
}

/** Carried from the frame on screen when a menu reverses mid-flight, decaying as exp(−22 t). */
export type MorphCarry = {
  dx: number
  dy: number
  dw: number
  dh: number
  dr: number
  opacity: number
  blur: number
}

const NO_CARRY: MorphCarry = { dx: 0, dy: 0, dw: 0, dh: 0, dr: 0, opacity: 1, blur: 0 }

/**
 * The menu `t` into an open that started at morph value `openStart` (0 from rest). `glassTrigger`:
 * a glass button hides at once (the platter replaces its glass); a plain one fades out as the
 * platter detaches. `carry`: the closing frame it reversed from.
 */
export function menuOpenFrame(
  setup: MenuMorphSetup,
  t: number,
  options: { openStart?: number; glassTrigger?: boolean; triggerWidthFrom?: number; carry?: MorphCarry } = {}
): MenuMorphFrame {
  if (setup.fieldRadius !== undefined) return fieldOpenFrame(setup, t, options)
  const { trigger, resting, radius } = setup
  const openStart = options.openStart ?? 0
  const carry = options.carry ?? null
  const time = Math.max(0, t)
  const value = Math.min(menuOpenValue(time, openStart), 1.2)
  const core = triggerCore(trigger)
  const geo = openingPlatter(core, resting, radius, time, openStart)
  const from = center(core)
  const to = center(resting)
  const amplitude = adaptiveBackOut(to.x - from.x, to.y - from.y)
  const pathT = backOut(clamp01(value), amplitude)
  const anchorScale = clamp01(1 - clamp01(value) / 0.4)
  const release = 1 - anchorScale * 0.65
  const progress = clamp01(geo.progress)
  const drift = clamp((to.x - from.x) * (pathT - progress) * release, -MENU_MORPH.maxAnchorDrift, MENU_MORPH.maxAnchorDrift)
  const decay = carry ? Math.exp(-22 * time) : 0
  const c = carry ?? NO_CARRY
  const width = Math.max(0, geo.rect.width + c.dw * decay)
  const height = Math.max(0, geo.rect.height + c.dh * decay)
  const cx = geo.rect.x + geo.rect.width / 2 + drift + c.dx * decay
  const cy = geo.rect.y + geo.rect.height / 2 + c.dy * decay
  const platterRadius = clamp(geo.radius + c.dr * decay, 0, Math.min(width, height) / 2)
  const baseOpacity = openContentOpacity(time, openStart)
  const baseBlur = openContentBlur(time, openStart)
  const opacity = carry ? baseOpacity + (c.opacity - baseOpacity) * decay : baseOpacity
  const blur = carry ? baseBlur + (c.blur - baseBlur) * decay : baseBlur
  const triggerOpacity = options.glassTrigger ? 0 : 1 - clamp01(clamp01(value) / 0.2)
  const wide = trigger.width > trigger.height
  const widthProgress = openTriggerWidth(time, options.triggerWidthFrom ?? 1)
  const widthScale =
    wide && triggerOpacity > 0.001 ? clamp((core.width + (trigger.width - core.width) * widthProgress) / trigger.width, 0.9, 1.04) : 1
  return {
    platter: { ...fromCenter(cx, cy, width, height), radius: platterRadius },
    contentScale: resting.width > 0 ? clamp(width / resting.width, 0.2, 1.05) : 1,
    contentOpacity: opacity,
    contentBlur: blur,
    trigger: { opacity: triggerOpacity, x: 0, y: 0, scaleX: widthScale, scaleY: 1 },
    value,
    settled: time >= MENU_MORPH.openEnd,
  }
}

/**
 * The menu `t` into a close that started at morph value `closeStart` (1 from open), from rows at
 * `contentFrom` (their opacity and blur on screen). The platter collapses into the trigger and
 * vanishes at ~283 ms; the trigger fades back in under it and finishes its recoil and splash by 550 ms.
 */
export function menuCloseFrame(
  setup: MenuMorphSetup,
  t: number,
  options: { closeStart?: number; triggerWidthFrom?: number; carry?: MorphCarry } = {}
): MenuMorphFrame {
  if (setup.fieldRadius !== undefined) return fieldCloseFrame(setup, t, options)
  const { trigger, resting, radius } = setup
  const closeStart = clamp01(options.closeStart ?? 1)
  const carry = options.carry ?? null
  const time = Math.max(0, t)
  const value = menuCloseValue(time, closeStart)
  const u = clamp01(value)
  const travel = { x: center(resting).x - center(trigger).x, y: center(resting).y - center(trigger).y }
  const push = triggerRecoil(travel, time, closeStart)
  const active = value > 0.001
  const triggerWidth = closeTriggerWidth(time, options.triggerWidthFrom ?? 0)
  const triggerOpacity = active ? clamp01((0.38 - u) / 0.32) : 1
  const impact = triggerImpactScale(travel, time, closeStart)
  const wide = trigger.width > trigger.height
  const side = Math.min(trigger.width, trigger.height)
  const widthScale =
    wide && triggerOpacity > 0.001 ? clamp((side + (trigger.width - side) * triggerWidth) / trigger.width, 0.9, 1.04) : 1
  const triggerFrame = {
    opacity: triggerOpacity,
    x: push.x,
    y: push.y,
    scaleX: wide ? clamp(impact * widthScale, 0.9, 1.04) : impact * widthScale,
    scaleY: impact,
  }
  const settled = time >= MENU_MORPH.closeEnd
  if (!active)
    return { platter: null, contentScale: 0.2, contentOpacity: 0, contentBlur: 0, trigger: triggerFrame, value, settled }
  const geo = closingPlatter({ u, trigger, resting, targetRadius: radius, push, t: time, closeStart, alignX: morphAlignment(setup).x })
  const decay = carry ? Math.exp(-22 * time) : 0
  const c = carry ?? NO_CARRY
  // The glass engine has no per-shape opacity: over the native dissolve window (u < 0.25) the
  // droplet's area shrinks with it instead.
  const dissolve = Math.sqrt(clamp01(u / 0.25))
  const width = Math.max(0, (geo.rect.width + c.dw * decay) * dissolve)
  const height = Math.max(0, (geo.rect.height + c.dh * decay) * dissolve)
  const cx = geo.rect.x + geo.rect.width / 2 + c.dx * decay
  const cy = geo.rect.y + geo.rect.height / 2 + c.dy * decay
  const fullWidth = geo.rect.width + c.dw * decay
  return {
    platter: { ...fromCenter(cx, cy, width, height), radius: clamp((geo.radius + c.dr * decay) * dissolve, 0, Math.min(width, height) / 2) },
    contentScale: resting.width > 0 ? clamp(fullWidth / resting.width, 0.2, 1.05) : 1,
    contentOpacity: closeContentOpacity(value, closeStart) * c.opacity,
    contentBlur: Math.max(closeContentBlur(value, closeStart), c.blur),
    trigger: triggerFrame,
    value,
    settled,
  }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpRect = (a: MorphRect, b: MorphRect, t: number): MorphRect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  width: lerp(a.width, b.width, t),
  height: lerp(a.height, b.height, t),
})
const AT_REST = { x: 0, y: 0, scaleX: 1, scaleY: 1 }

/** A platter `rect` between the field frame and the menu, `t` of the way, plus a reversal's carry. */
function fieldPlatter(setup: MenuMorphSetup, t: number, carry: MorphCarry | null, decay: number) {
  const c = carry ?? NO_CARRY
  const rect = lerpRect(setup.trigger, setup.resting, t)
  const width = Math.max(0, rect.width + c.dw * decay)
  const height = Math.max(0, rect.height + c.dh * decay)
  const cx = rect.x + rect.width / 2 + c.dx * decay
  const cy = rect.y + rect.height / 2 + c.dy * decay
  const radius = lerp(setup.fieldRadius ?? 0, setup.radius, clamp01(t)) + c.dr * decay
  return { ...fromCenter(cx, cy, width, height), radius: clamp(radius, 0, Math.min(width, height) / 2) }
}

/** A field's menu `t` into an open: the frame itself springs open into the menu, edges first. */
function fieldOpenFrame(
  setup: MenuMorphSetup,
  t: number,
  options: { openStart?: number; glassTrigger?: boolean; carry?: MorphCarry }
): MenuMorphFrame {
  const openStart = options.openStart ?? 0
  const carry = options.carry ?? null
  const time = Math.max(0, t)
  const value = Math.min(menuOpenValue(time, openStart), 1.2)
  const decay = carry ? Math.exp(-22 * time) : 0
  const platter = fieldPlatter(setup, platterOpenProgress(time, openStart), carry, decay)
  const c = carry ?? NO_CARRY
  const baseOpacity = openContentOpacity(time, openStart)
  const baseBlur = openContentBlur(time, openStart)
  return {
    platter,
    contentScale: 1,
    contentOpacity: carry ? baseOpacity + (c.opacity - baseOpacity) * decay : baseOpacity,
    contentBlur: carry ? baseBlur + (c.blur - baseBlur) * decay : baseBlur,
    // The platter covers the frame from the first frame: the field goes under it at once.
    trigger: { opacity: options.glassTrigger || value > 0.001 ? 0 : 1, ...AT_REST },
    value,
    settled: time >= MENU_MORPH.openEnd,
  }
}

/** A field's menu `t` into a close: the menu folds back onto the frame, which shows again under it. */
function fieldCloseFrame(setup: MenuMorphSetup, t: number, options: { closeStart?: number; carry?: MorphCarry }): MenuMorphFrame {
  const closeStart = clamp01(options.closeStart ?? 1)
  const carry = options.carry ?? null
  const time = Math.max(0, t)
  const value = menuCloseValue(time, closeStart)
  const u = clamp01(value)
  const active = value > 0.001
  const trigger = { opacity: active ? clamp01((0.5 - u) / 0.4) : 1, ...AT_REST }
  const settled = !active && time > 0
  if (!active) return { platter: null, contentScale: 1, contentOpacity: 0, contentBlur: 0, trigger, value, settled }
  const decay = carry ? Math.exp(-22 * time) : 0
  return {
    platter: fieldPlatter(setup, u, carry, decay),
    contentScale: 1,
    contentOpacity: closeContentOpacity(value, closeStart) * (carry?.opacity ?? 1),
    contentBlur: Math.max(closeContentBlur(value, closeStart), carry?.blur ?? 0),
    trigger,
    value,
    settled,
  }
}

/** The difference from `next` (the first frame of a reversal) back to `shown` (the frame on screen). */
export function morphCarry(shown: MenuMorphFrame, next: MenuMorphFrame): MorphCarry | undefined {
  if (!shown.platter || !next.platter) return undefined
  const a = shown.platter
  const b = next.platter
  return {
    dx: a.x + a.width / 2 - (b.x + b.width / 2),
    dy: a.y + a.height / 2 - (b.y + b.height / 2),
    dw: a.width - b.width,
    dh: a.height - b.height,
    dr: a.radius - b.radius,
    opacity: clamp01(shown.contentOpacity),
    blur: clamp(shown.contentBlur, 0, MENU_MORPH.contentBlurMax),
  }
}

/** A wide trigger's width progress on screen in `frame` (for a reversal to start from). */
export function triggerWidthOf(frame: MenuMorphFrame, trigger: MorphRect) {
  if (trigger.width <= trigger.height) return 1
  const side = trigger.height
  return clamp01((frame.trigger.scaleX * trigger.width - side) / (trigger.width - side))
}

/** Reduced motion: the rows crossfade in over `MENU_MORPH.fadeIn` (none: at once). */
export function menuFadeIn(t: number, motion: Motion) {
  const duration = motionFade(motion, MENU_MORPH.fadeIn)
  return { opacity: duration === 0 ? 1 : smoothstep01(t / duration), settled: t >= duration }
}

/** Reduced motion: the rows fade out from `from` over `MENU_MORPH.fadeOut`. */
export function menuFadeOut(t: number, from: number, motion: Motion) {
  const duration = motionFade(motion, MENU_MORPH.fadeOut)
  return { opacity: duration === 0 ? 0 : from * (1 - smoothstep01(t / duration)), settled: t >= duration }
}

/** How long a dismissal takes in seconds, for the host that keeps the menu mounted until it ends. */
export function menuCloseDuration(motion: Motion = 'full') {
  return motion === 'full' ? MENU_MORPH.closeEnd : motionFade(motion, MENU_MORPH.fadeOut)
}

/**
 * Which edge of its trigger a menu lines up with (Radix `align`): a toolbar trigger lines up with
 * the edge on the side of its bounds it sits on, so the menu grows into the page; an in-content
 * trigger is centred on. `triggerCenter`, `boundsLeft` and `boundsRight` are physical x positions.
 */
export function menuAlign(
  toolbar: boolean,
  triggerCenter: number,
  boundsLeft: number,
  boundsRight: number,
  rtl = false
): 'start' | 'center' | 'end' {
  if (!toolbar) return 'center'
  const left = triggerCenter <= (boundsLeft + boundsRight) / 2
  return left !== rtl ? 'start' : 'end'
}

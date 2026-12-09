import { rubberBand } from '../physics/spring'
import type { GlassRect, GlassShape } from './geometry'

/**
 * Press response for interactive glass, after Apple's `.interactive()`: a pressed bubble swells a
 * little, then stretches toward a dragging finger with rubber-band resistance, and springs back on
 * release. Pure, so the Flutter twin can share the numbers.
 */

/** How much a pressed bubble grows. */
export const GLASS_PRESS_SCALE = 1.06
/** The farthest (px) a bubble stretches toward a drag, however far the finger goes. */
export const GLASS_STRETCH_LIMIT = 12
/** Fraction of the stretch the bubble's content follows. */
export const GLASS_CONTENT_FOLLOW = 0.4
/** Radius (px) the touch glow starts from; it spreads to `glassGlowRadius` on `SPRINGS.smooth`. */
export const GLASS_GLOW_START = 8

/**
 * The light a held tab bar takes (iOS 26.3, the light tunnel, LENS-MEASURED.md §7): over its whole
 * bubble, and only it, a uniform `lift` (the white laid over it) plus a `halo` as strong again,
 * flat to `core` px from the finger and fading as exp(-(d - core) / `falloff`) beyond. On the 62 pt
 * bar the glass and its icons rise 11 levels, 22 near the finger; the lens over the finger shows
 * the lit glass. It is full ~100 ms after the press and gone ~330 ms after release.
 */
export const GLASS_HELD_GLOW = { lift: 0.054, halo: 0.054, core: 58, falloff: 31 } as const

/** The held glow's halo radius (px): its core plus five falloffs. */
export const HELD_GLOW_RADIUS = GLASS_HELD_GLOW.core + 5 * GLASS_HELD_GLOW.falloff

/** Stops of the held glow's halo over `HELD_GLOW_RADIUS`: `[offset, opacity]`. */
export function heldGlowStops(): [number, number][] {
  const { halo, core, falloff } = GLASS_HELD_GLOW
  return [[0, halo], ...Array.from({ length: 9 }, (_, k): [number, number] => [(core + k * falloff * 5 / 8) / HELD_GLOW_RADIUS, halo * Math.exp(-k * 5 / 8)])]
}

/** How far the touch glow under a press spreads over glass `width` px wide. */
export function glassGlowRadius(width: number) {
  return Math.max(120, width)
}

/** Recover layout from the content transform we last painted, before measuring it again. */
export function glassLayoutRect(rect: GlassRect, offset: { x: number; y: number }, contentScale = 1): GlassRect {
  const width = rect.width / contentScale
  const height = rect.height / contentScale
  return {
    x: rect.x - offset.x + (rect.width - width) / 2,
    y: rect.y - offset.y + (rect.height - height) / 2,
    width,
    height,
  }
}

/**
 * Insets (px, in the content's own box) that keep a bubble's content inside its glass while the
 * glass is smaller than the content (a bubble springing to a wider layout, or materializing), so
 * the glass reveals the content instead of the content sticking out of it; null when the glass
 * covers it. `layout` is the content's box, `offset` how far it rides with the glass, `glass` the
 * glass drawn this frame (unpressed: a press swells content and glass together).
 */
export function glassContentClip(
  layout: GlassRect,
  offset: { x: number; y: number },
  glass: GlassRect & { radius: number }
): { top: number; right: number; bottom: number; left: number; radius: number } | null {
  const x = layout.x + offset.x
  const y = layout.y + offset.y
  const left = glass.x - x
  const top = glass.y - y
  const right = x + layout.width - (glass.x + glass.width)
  const bottom = y + layout.height - (glass.y + glass.height)
  if (Math.max(left, top, right, bottom) < 0.5) return null
  const clamp = (v: number) => Math.max(0, v)
  return { top: clamp(top), right: clamp(right), bottom: clamp(bottom), left: clamp(left), radius: Math.max(0, glass.radius) }
}

/** Stretch (px) for a drag of `dx`, `dy` from where the press started: quick at first, then resisting. */
export function glassStretch(dx: number, dy: number, limit = GLASS_STRETCH_LIMIT) {
  return { x: rubberBand(dx, limit * 4) / 4, y: rubberBand(dy, limit * 4) / 4 }
}

/**
 * The drawn shape of a pressed bubble: scaled around its centre, then lengthened toward the
 * stretch and slightly narrowed across it, so it reads as one soft drop pulled by the finger.
 */
export function pressedShape(shape: GlassShape, scale: number, stretchX: number, stretchY: number): GlassShape {
  const width = shape.width * scale
  const height = shape.height * scale
  const ax = Math.abs(stretchX)
  const ay = Math.abs(stretchY)
  const w = width + ax - ay * 0.25
  const h = height + ay - ax * 0.25
  const cx = shape.x + shape.width / 2 + stretchX / 2
  const cy = shape.y + shape.height / 2 + stretchY / 2
  return {
    x: cx - w / 2,
    y: cy - h / 2,
    width: Math.max(0, w),
    height: Math.max(0, h),
    // Drawing clamps the radius to half the shorter side, so a narrowed drop stays round.
    radius: shape.radius * scale,
    ...(shape.cornerExponent === undefined ? {} : { cornerExponent: shape.cornerExponent }),
  }
}

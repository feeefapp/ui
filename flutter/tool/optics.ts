/**
 * The Flutter kit's glass bend, as numbers: the reference its fixtures are generated from
 * (generate_glass_fixture.ts, lens_fixture.ts) and the TS tests check. Not part of the web kit,
 * which never bends the backdrop (an SVG backdrop filter cost too much per frame).
 */
import { clampGlassTint, type GlassMaterial } from '../../src/glass/material'
import type { LensKind } from '../../src/glass/lens-layer'

/** Bezel width (px) of large glass: where the bend fades to nothing. */
export const GLASS_BEZEL = 27
/** Largest shift (px), at the very edge of large glass. */
export const GLASS_REFRACTION = 47
/** Exponent of the bend's fall-off across the bezel. */
export const GLASS_BEZEL_POWER = 4
/** Glass whose shorter side reaches this (px) bends fully; smaller glass scales bezel and shift. */
export const GLASS_LARGE_SIDE = 88
/** How fast smaller glass shrinks its bezel: scale = (side / GLASS_LARGE_SIDE) ^ this. */
export const GLASS_SIZE_EXPONENT = 0.78

/** Bezel and shift scale for glass whose shorter side is `side` px (1 for large glass). */
export function refractionScale(side: number) {
  if (!(side > 0)) return 0
  return Math.min(1, side / GLASS_LARGE_SIDE) ** GLASS_SIZE_EXPONENT
}

/**
 * Bend at one point from its signed distance `d` (negative inside) and the outward normal
 * (`nx`, `ny`, unit length): a shift toward the inside that is strongest at the edge and fades to
 * zero across the bezel. Returns -1…1 per axis, as a share of the largest shift.
 */
export function refractionAt(d: number, nx: number, ny: number, bezel = GLASS_BEZEL) {
  if (d >= 0 || bezel <= 0) return { x: 0, y: 0 }
  const t = Math.min(1, -d / bezel)
  if (t >= 1) return { x: 0, y: 0 }
  const bend = (1 - t) ** GLASS_BEZEL_POWER
  return { x: -nx * bend, y: -ny * bend }
}

/** The lenses that bend by their measured profile (`lensBend`); the pill bends by `LENS_OPTICS`. */
export type ThumbKind = Exclude<LensKind, 'pill'>

/**
 * How iOS 26's thumbs bend what is behind them, measured with phase-shifted fringes under held stock
 * controls and checked against a light tunnel (research/liquid-glass/LENS-MEASURED.md §2, §7). The
 * shift (px, positive = the pixel shows the backdrop from further inside) at depth `d` px from the
 * outline:
 * - thumb (slider): inward, 7.1 px over the outer 1 px, then `7.1 · (1 - (d - 1) / 6.5)^2.2` to
 *   nothing at 7.5 px; its outer `soft` px are softened (`LENS_SOFT`).
 * - switch: a 0.6 px inward rim, then outward (it shows the backdrop from outside its edge, so lines
 *   crowd toward the rim): rising to `peak` px at `at` px deep, then fading as
 *   `exp(-(d - at) / decay)`, leaning away from the centre (`radial`: the direction is the outline's
 *   normal plus `radial` × the offset from the centre over the half size), all at `scale`; its whole
 *   middle zoomed out (`zoom`: it shows the backdrop `zoom` × the offset from the centre further out,
 *   so it looks about 13 % smaller across).
 * The selection pill (segmented control, tab bar) bends by UIKit's own lens instead (`LENS_OPTICS`).
 * All are the same in light and dark appearance.
 */
export const LENS_BEND = {
  thumb: { peak: 7.1, at: 1, reach: 6.5, power: 2.2, soft: 5 },
  switch: { rim: 6, rimWidth: 0.6, peak: 4.3, at: 5, decay: 10.5, radial: 1.5, scale: 0.67, zoom: { x: 0.04, y: 0 } },
} as const

/**
 * How UIKit's lifted selection lens (`_UILiquidLensView`, a segmented control or a tab bar) bends what
 * is under it, ported from liquid_glass_widgets' `IndicatorLensOptics` (MIT, Sebastian Degenaar,
 * github.com/sdegenaar/liquid_glass_widgets; licenses/liquid_glass_widgets.txt), which read it from a native `UITabBar` and
 * `UISegmentedControl` held lifted on the iOS 27 simulator. Two warps, both along the rim normal bent
 * `ovalization` of the way toward the inscribed ellipse's normal, by `displacement × profile` where a
 * sample `d` px in from the rim has `t = 1 - d / bevel`:
 * - backdrop (the bar and the page behind the lens): `lensBackdropPull`, along the capsule's own
 *   normal (no ovalization), so the rim band shows a thin ring just inside the rim, read twice
 *   across it, and ends in a clear inner contour: on iOS's held tab bar, a page stripe near the end
 *   loops through the band and the others cross it as crescents; the sides' stripes stay straight.
 * - content (the options' selected-colour copy): `profile = (1.0198 - √(1.04 - t²)) / 0.8198`,
 *   inward, so the rim band shows a mirrored, compressed copy of what lies further in: a label or a
 *   badge crossing the edge folds back on itself. Its outer 0.65 → 2 px stay clear for the rim light.
 * On top, red and blue split across the outer `aberrationBand` px (`aberration` px at the rim, fading
 * to nothing), along the position's normalised `(y, x)`, through a five-tap spectrum. One lens for
 * every pill (tab bar, segmented control), so they all bend alike. Lengths are px. What
 * the lens holds is magnified about its centre (`lensMagnify`, iOS's 1.18×). The backdrop was fitted
 * to iOS 26's held tab bar over 6 pt stripes (2026-12-10).
 */
export type LensOptics = {
  contentDisplacement: number
  contentBevel: number
  backdropBevel: number
  backdropRingDepth: number
  backdropRingInset: number
  backdropRimInset: number
  backdropEdgeInset: number
  backdropAberration: number
  ovalization: number
  aberration: number
  aberrationBand: number
}

export const LENS_OPTICS: LensOptics = { contentDisplacement: -17.5, contentBevel: 11.2, backdropBevel: 7.7, backdropRingDepth: 4.5, backdropRingInset: 1.45, backdropRimInset: 2.45, backdropEdgeInset: 3.5, backdropAberration: 2.1, ovalization: 0.5, aberration: 2.7, aberrationBand: 14 }

/** The spectrum's five taps along the split (-1 blue end … 1 red end) and each colour's weight
 * there: a triangle 1.2 wide around its own end (green the middle), normalised. */
export const LENS_SPECTRUM = [-1, -0.5, 0, 0.5, 1].map((at) => {
  const w = (end: number) => Math.max(0, 1 - Math.abs(at - end) / 1.2)
  return { at, red: w(1) / 1.75, green: w(0) / 2.5, blue: w(-1) / 1.75 }
})

/**
 * How far (px, outward) the backdrop warp pulls a sample `d` px inside the lens's rim, so it reads
 * the backdrop `lensBackdropInset(d)` px inside the rim. Past the band (`backdropBevel`) the pull
 * fades evenly to nothing at the lens's centre line, `half` px in (half its shorter side): one
 * surface from rim to middle, its middle evenly zoomed out (no uneven squeeze), never a clear
 * middle behind a seam.
 */
export function lensBackdropPull(d: number, optics: BackdropRing, half = Infinity) {
  if (!(d >= 0)) return 0
  const band = Math.max(optics.backdropBevel, 1e-3)
  if (d < band) return d - lensBackdropInset(d, optics)
  const end = Math.max(half, band + 1)
  if (d >= end) return 0
  const t = (d - band) / (end - band)
  return (band - optics.backdropEdgeInset) * (1 - t)
}

type BackdropRing = Pick<LensOptics, 'backdropBevel' | 'backdropRingDepth' | 'backdropRingInset' | 'backdropRimInset' | 'backdropEdgeInset'>

/**
 * How far inside the rim (px) the band reads at depth `d`, fitted to iOS 26's held tab bar over 6 pt
 * stripes (the left end, every band pixel against the stripes it can read, 2026-12-10): closest to
 * the rim, `backdropRingInset`, at `backdropRingDepth` px in, deeper on either side along a parabola
 * to `backdropRimInset` at the rim and `backdropEdgeInset` at the band's inner edge. Read twice
 * across the band, that ring makes a stripe near the end loop and the others cross as crescents.
 */
export function lensBackdropInset(d: number, optics: BackdropRing) {
  const ring = optics.backdropRingDepth
  const band = Math.max(optics.backdropBevel, ring + 1e-3)
  const t = d < ring ? (ring - d) / Math.max(ring, 1e-3) : (d - ring) / (band - ring)
  const to = d < ring ? optics.backdropRimInset : optics.backdropEdgeInset
  return optics.backdropRingInset + (to - optics.backdropRingInset) * t * t
}

/** The content warp's profile: the backdrop's dome eased by a small regulariser at the rim (UIKit's
 * rasterised SDF height map), so glyphs folding there are never crushed to a line. */
export function lensContentProfile(d: number, bevel: number) {
  const t = Math.min(1, Math.max(0, 1 - d / Math.max(bevel, 1e-3)))
  return (1.0198039 - Math.sqrt(1.04 - t * t)) / 0.8198039
}

/**
 * Colour split along a switch lens's rim (iOS 26.2, the light tunnel, LENS-MEASURED.md §7):
 * red shows the backdrop shifted one way along the outline and blue the other (along a held
 * segment's top band red lands right of green and blue left; flipped along the bottom), `px` at the
 * rim, fading as `exp(-(d / depth)²)` with depth `d`, so it is gone about 6 px in. Both grow with the
 * lens's shorter side over `size` (a 74 px tab lens splits about 3× a 43 px segment lens at 3 px).
 * iOS splits a continuous spectrum (red, orange, yellow … blue); three channels would show hard
 * primaries, so the bent copy is blurred by `soft` px where it splits and they mix into a rainbow.
 */
export const LENS_DISPERSION = { px: 1.9, depth: 4, size: 43.3, soft: 1.2 } as const

/** How far (px) red (or, the other way, blue) shifts along the rim at depth `d` px inside a lens
 * whose shorter side is `minor` px. */
export function lensSplit(d: number, minor: number) {
  if (!(d >= 0)) return 0
  const f = Number.isFinite(minor) && minor > 0 ? minor / LENS_DISPERSION.size : 1
  return LENS_DISPERSION.px * f * Math.exp(-((d / (LENS_DISPERSION.depth * f)) ** 2))
}

/** The bend (px, positive inward) of a thumb at depth `d` px inside its outline. */
export function lensBend(kind: ThumbKind, d: number) {
  if (!(d >= 0)) return 0
  if (kind === 'thumb') {
    const { peak, at, reach, power } = LENS_BEND.thumb
    if (d <= at) return peak
    const t = 1 - (d - at) / reach
    return t > 0 ? peak * t ** power : 0
  }
  const { rim, rimWidth, peak, at, decay, scale } = LENS_BEND.switch
  if (d < rimWidth) return scale * rim * (1 - d / rimWidth)
  if (d < at) return -scale * peak * Math.min(1, (d - rimWidth) / (at - 1 - rimWidth))
  return -scale * peak * Math.exp(-(d - at) / decay)
}

/**
 * The edge of the material (LIGHT-EDGES.md §4), applied to the bent backdrop before the veil:
 * `out = x + (thin + add.gain) · x · E + (add.base - thin · surface) · E`, with the edge mask
 * `E = mask(depth, cos a)`. `thin` gives part of the veil back to the backdrop over the outer
 * pixel (regular glass lets more of what is behind it through at its edge); `add` is clear glass's
 * dark-appearance rim, a light that scales with the backdrop.
 * - `mask`: `max(0, 1 - (d / width)³) · (floor + (1 - floor) · |cos a|)`.
 * - `thin` (share of the veil given back at the edge, × tint): light 0.35, dark 0.3.
 * - `add` (dark appearance, × (1 - tint)): `0.106 + 0.31 · x`.
 */
export const GLASS_EDGE = {
  mask: { width: 1, floor: 0.2 },
  thin: { light: 0.35, dark: 0.3 },
  add: { base: 0.106, gain: 0.31 },
} as const

/** The edge mask at `depth` px inside the outline (0 outside), for `cosine` against the light axis. */
export function edgeMask(depth: number, cosine: number) {
  const { width, floor } = GLASS_EDGE.mask
  if (!(depth >= 0) || depth >= width) return 0
  return (1 - (depth / width) ** 3) * (floor + (1 - floor) * Math.min(1, Math.abs(cosine)))
}

/**
 * The edge terms for one material, as the coefficients of `x + k1 · x · E + k3 · E`, where
 * `surface` is the grey level of the veil's colour (0–1). The veil `material.veil` is laid over
 * the result afterwards, so thinning it by K needs `veil · K / (1 - veil)` here.
 */
export function glassEdgeTerms(tint: number, scheme: 'light' | 'dark', material: GlassMaterial, surface: number) {
  const t = clampGlassTint(tint)
  const k = GLASS_EDGE.thin[scheme] * t
  const thin = material.veil < 1 ? (material.veil * k) / (1 - material.veil) : 0
  const add = scheme === 'dark' ? 1 - t : 0
  return { k1: thin + GLASS_EDGE.add.gain * add, k3: GLASS_EDGE.add.base * add - thin * surface }
}


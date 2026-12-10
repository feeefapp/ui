import { prepareUnionDistance, prepareUnionSide, unionBounds, type GlassShape, type GlassRect } from './geometry'
import { DEFAULT_GLASS_LIGHT } from './light'
import { edgeMask } from './material'

/** Regular uses the quarter-circle bevel in liquid_glass_renderer 1.0.0-dev.2.
 * Gentle and measured retain Feeef's earlier quartic optics. */
export type RefractionProfile = 'regular' | 'gentle' | 'measured'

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

/**
 * RGBA displacement map for `width` × `height` px (material coordinates) holding the blended
 * outlines of `clusters`. Red/green carry the shift (neutral in the flat middle) as a share of
 * `scale / 2` px, the value to pass to `feDisplacementMap`; blue is the edge mask
 * (`material.ts` `edgeMask`, lit by the default light so the map stays independent of the
 * pointer), averaged over each map pixel; alpha is the glass shape itself
 * (anti-aliased), so the filter can clip its own output: Chromium ignores an element's clip-path
 * for `backdrop-filter: url()`. Each cluster bends by its own size (its smallest shape).
 */
/**
 * The gentle lens (the opt-in non-mirroring profile): for the quartic bezel,
 * max |d(shift)/d(depth)| = 4 × shift / bezel, kept below one so the sampled background cannot
 * reverse direction along an edge. Flutter's `gentleRefractionShift` matches.
 */
export function gentleRefractionShift(side: number, bezel = GLASS_BEZEL) {
  const size = refractionScale(side)
  const band = Math.min(bezel * size, side / 2)
  return Math.max(0, Math.min(GLASS_REFRACTION * size, band * 0.8 / GLASS_BEZEL_POWER))
}

export function displacementMap(
  width: number,
  height: number,
  clusters: readonly (readonly GlassShape[])[],
  spacing: number,
  bezel: number | undefined = undefined,
  profile: RefractionProfile = 'regular'
) {
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  return sampleDisplacementMap(w, h, w, h, clusters, spacing, bezel ?? (profile === 'regular' ? 20 : GLASS_BEZEL), profile)
}

/** Maximum raster work per live map, independent of browser zoom or the host's area. */
export const GLASS_LIVE_MAP_PIXELS = 32768

/**
 * A bounded map for both moving and settled glass. Sampling always uses material coordinates:
 * lowering raster density changes neither the bezel nor the returned displacement scale in CSS
 * pixels. The caller stretches this image to the logical width/height. One density policy for
 * motion and rest avoids a visible change of lens when a gesture finishes.
 */
export function liveDisplacementMap(
  width: number,
  height: number,
  clusters: readonly (readonly GlassShape[])[],
  spacing: number,
  profile: RefractionProfile = 'regular',
  glintWidth = 0,
  regularity = 1
) {
  const logicalWidth = Number.isFinite(width) ? Math.max(1, width) : 1
  const logicalHeight = Number.isFinite(height) ? Math.max(1, height) : 1
  const density = Math.min(1, Math.sqrt(GLASS_LIVE_MAP_PIXELS / logicalWidth / logicalHeight))
  // Both axes start from one density. Clamp also covers an unusually thin, very long host where
  // the minimum one-pixel short side otherwise makes the total exceed the work budget.
  const w = Math.max(1, Math.min(GLASS_LIVE_MAP_PIXELS, Math.floor(logicalWidth * density)))
  const h = Math.max(1, Math.min(Math.floor(GLASS_LIVE_MAP_PIXELS / w), Math.floor(logicalHeight * density)))
  return sampleDisplacementMap(logicalWidth, logicalHeight, w, h, clusters, spacing, profile === 'regular' ? 20 : GLASS_BEZEL, profile, glintWidth, regularity)
}

function sampleDisplacementMap(
  logicalWidth: number,
  logicalHeight: number,
  w: number,
  h: number,
  clusters: readonly (readonly GlassShape[])[],
  spacing: number,
  bezel: number,
  profile: RefractionProfile,
  glintWidth = 0,
  regularity = 1
) {
  const pixelWidth = logicalWidth / w
  const pixelHeight = logicalHeight / h
  const coverageWidth = Math.max(pixelWidth, pixelHeight)
  // Pack the optional lighting field below the displacement map in one decoded image.
  // R/G store the weighted normal, B its weight. Rotating the light then costs one
  // filter matrix update, without another distance walk or bitmap upload.
  const plane = w * h * 4
  const data = new Uint8ClampedArray(glintWidth > 0 ? plane * 2 : plane)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 128
    data[i + 1] = 128
    if (i >= plane) data[i + 3] = 255
  }
  function regularOptics(side: number) {
    const clearScale = Math.min(1, side / 40)
    return {
      band: bezel * clearScale * (1 - regularity) + Math.min(bezel, side / 4) * regularity,
      shift: 50 * clearScale * (1 - regularity) + Math.min(60, side / 2) * regularity,
    }
  }
  const optics = clusters.map(shapes => {
    const sides = shapes.map(s => Math.min(s.width, s.height))
    if (profile === 'regular') return regularOptics(Math.max(0, ...sides))
    const side = shapes.length ? Math.min(...sides) : 0
    const size = refractionScale(side)
    return {
      band: Math.min(bezel * size, side / 2),
      shift: profile === 'measured' ? GLASS_REFRACTION * size : gentleRefractionShift(side, bezel),
    }
  })
  const largest = Math.max(0, ...optics.map(o => o.shift))
  clusters.forEach((shapes, index) => {
    if (!shapes.length) return
    const { band, shift } = optics[index]
    const firstSide = Math.min(shapes[0].width, shapes[0].height)
    const localSide = profile === 'regular' && shapes.some(s => Math.min(s.width, s.height) !== firstSide)
      ? prepareUnionSide(shapes, spacing) : null
    // This cluster's shift as a share of the map's (the largest cluster's) shift.
    const share = largest > 0 ? shift / largest : 0
    // A blended contour can extend outside all member boxes. Its map must cover the same
    // expanded surface as the clip and reflection, including the antialiased outer samples.
    const bounds = unionBounds(shapes, spacing)
    const x0 = Math.max(0, Math.floor(bounds.x / pixelWidth) - 1)
    const y0 = Math.max(0, Math.floor(bounds.y / pixelHeight) - 1)
    const x1 = Math.min(w, Math.ceil((bounds.x + bounds.width) / pixelWidth) + 1)
    const y1 = Math.min(h, Math.ceil((bounds.y + bounds.height) / pixelHeight) + 1)
    if (x1 <= x0 || y1 <= y0) return
    const distance = prepareUnionDistance(shapes, spacing)
    const stride = x1 - x0 + 2
    // At one pixel per CSS pixel, the unchanged +/-1 normal stencil lands on neighbouring
    // samples. Evaluate each distance once, with a one-pixel halo; fractional/coarse maps
    // retain direct sampling so this never changes the stencil or displacement bytes.
    const field = pixelWidth === 1 && pixelHeight === 1 ? new Float64Array(stride * (y1 - y0 + 2)) : null
    if (field) for (let y = y0 - 1; y <= y1; y++) for (let x = x0 - 1; x <= x1; x++) {
      field[(y - y0 + 1) * stride + x - x0 + 1] = distance(x + 0.5, y + 0.5)
    }
    // Circular/superellipse SDFs and their smooth minimum are 1-Lipschitz. A tile entirely
    // outside the silhouette or inside the flat centre needs no per-pixel distance/normal
    // work. Keep a small safety margin for interpolation of the superellipse norm table.
    const tile = 8
    const canCull = shapes.every(shape => shape.cornerExponent === undefined || shape.cornerExponent >= 2)
    const reachInside = Math.max(band, 4 * glintWidth)
    const neutralDepth = Math.max(reachInside, coverageWidth / 2)
    for (let row = y0; row < y1; row += tile) for (let column = x0; column < x1; column += tile) {
      const bottom = Math.min(y1, row + tile)
      const right = Math.min(x1, column + tile)
      if (canCull) {
        const cx = (column + right) * pixelWidth / 2
        const cy = (row + bottom) * pixelHeight / 2
        const reach = Math.hypot((right - column - 1) * pixelWidth, (bottom - row - 1) * pixelHeight) * 0.505 + 1e-8
        const centre = distance(cx, cy)
        if (centre - reach >= coverageWidth / 2) continue
        if (centre + reach <= -neutralDepth) {
          for (let y = row; y < bottom; y++) for (let x = column; x < right; x++) data[(y * w + x) * 4 + 3] = 255
          continue
        }
      }
      for (let y = row; y < bottom; y++) for (let x = column; x < right; x++) {
        const px = (x + 0.5) * pixelWidth
        const py = (y + 0.5) * pixelHeight
        const fieldIndex = (y - y0 + 1) * stride + x - x0 + 1
        const d = field ? field[fieldIndex] : distance(px, py)
        const i = (y * w + x) * 4
        // Clusters' boxes can overlap: only ever add coverage.
        data[i + 3] = Math.max(data[i + 3], Math.round(Math.min(1, Math.max(0, 0.5 - d / coverageWidth)) * 255))
        if (d >= coverageWidth / 2 || d <= -reachInside) continue
        const gx = field ? field[fieldIndex + 1] - field[fieldIndex - 1] : distance(px + 1, py) - distance(px - 1, py)
        const gy = field ? field[fieldIndex + stride] - field[fieldIndex - stride] : distance(px, py + 1) - distance(px, py - 1)
        const length = Math.hypot(gx, gy) || 1
        if (glintWidth > 0) {
          const z = Math.max(0, -d) / glintWidth
          const weight = (Math.max(0, 1 - z) + 0.21 * Math.max(0, 1 - z / 4)) / 1.21
          data[plane + i] = Math.round(128 + 127 * weight * gx / length)
          data[plane + i + 1] = Math.round(128 + 127 * weight * gy / length)
          data[plane + i + 2] = Math.round(255 * weight)
        } else {
          const cosine = (gx * DEFAULT_GLASS_LIGHT.x + gy * DEFAULT_GLASS_LIGHT.y) / length
          // The mask is ~1 px wide: average it across a coarse map pixel so its weight survives.
          let edge = 0
          for (let k = 0; k < 4; k++) edge += edgeMask(-d + ((k + 0.5) / 4 - 0.5) * coverageWidth, cosine)
          data[i + 2] = Math.max(data[i + 2], Math.round((edge / 4) * 255))
        }
        const local = localSide ? regularOptics(localSide(px, py)) : null
        const localShare = local && largest > 0 ? local.shift / largest : share
        const shoulder = Math.max(0, 1 - Math.max(-d, 0.001) / (local?.band ?? band))
        const shortening = profile === 'regular' && shapes.length > 1 ? Math.sqrt(Math.min(1, length / 2)) : 1
        const amount = profile === 'regular'
          ? 1 - Math.sqrt(1 - shoulder * shoulder)
          : shoulder ** GLASS_BEZEL_POWER
        data[i] = Math.round(128 - (gx / length) * amount * localShare * shortening * 127)
        data[i + 1] = Math.round(128 - (gy / length) * amount * localShare * shortening * 127)
      }
    }
  })
  return { width: w, height: glintWidth > 0 ? h * 2 : h, data, scale: 2 * largest }
}

/** A control lens's kind: a pill (segmented control, tab bar), a slider thumb or a switch thumb. */
export type LensKind = 'pill' | 'thumb' | 'switch'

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
 * to nothing), along the position's normalised `(y, x)`, through a five-tap spectrum. The segmented
 * control keeps the tab bar's warps with a split scaled to its shallower capsule. Lengths are px. What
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

export const LENS_OPTICS = {
  tab: { contentDisplacement: -17.5, contentBevel: 11.2, backdropBevel: 7.7, backdropRingDepth: 4.5, backdropRingInset: 1.45, backdropRimInset: 2.45, backdropEdgeInset: 3.5, backdropAberration: 2.1, ovalization: 0.5, aberration: 2.7, aberrationBand: 14 },
  segmented: { contentDisplacement: -17.5, contentBevel: 11.2, backdropBevel: 7.7, backdropRingDepth: 4.5, backdropRingInset: 1.45, backdropRimInset: 2.45, backdropEdgeInset: 3.5, backdropAberration: 2.1, ovalization: 0.5, aberration: 1.7, aberrationBand: 8.8 },
} as const satisfies Record<string, LensOptics>

/** The spectrum's five taps along the split (-1 blue end … 1 red end) and each colour's weight
 * there: a triangle 1.2 wide around its own end (green the middle), normalised. */
export const LENS_SPECTRUM = [-1, -0.5, 0, 0.5, 1].map((at) => {
  const w = (end: number) => Math.max(0, 1 - Math.abs(at - end) / 1.2)
  return { at, red: w(1) / 1.75, green: w(0) / 2.5, blue: w(-1) / 1.75 }
})

/**
 * How much (px, a Gaussian's standard deviation) a selection lens smooths what it bends. Chromium's
 * feDisplacementMap samples the nearest pixel where liquid_glass_widgets' shaders sample
 * bilinearly: unsmoothed, a compressed rim shows hard one-pixel steps and the spectrum's taps as
 * separate blocks of colour, where theirs (and iOS's) flow. The content is smoothed only where it
 * folds (its map's blue: the outer few px), so labels stay sharp.
 */
export const LENS_SMOOTH = 0.4

/** How far apart the content spectrum's taps sit, as a share of its split. */
export const LENS_CONTENT_SPECTRUM_STEP = 0.85

/** A spectrum tap: where along the split it samples (-1 … 1) and its weight in each colour. */
export type SpectrumTap = { at: number; red: number; green: number; blue: number }

/**
 * The backdrop's split, read off iOS 26's held tab bar over 6 pt stripes: across the rim band each
 * stripe shows whole, fringed by a continuous pastel spectrum along the rim, red `backdropAberration`
 * px one way (left along the top, right along the bottom) through yellow and cyan to blue as far
 * the other way, the same at every depth of the band and nothing past its inner contour. Five taps,
 * each colour's weights summing to 1.
 */
export const LENS_BACKDROP_SPECTRUM: readonly SpectrumTap[] = [
  { at: -1, red: 0.35, green: 0.05, blue: 0 },
  { at: -0.6, red: 0.15, green: 0.15, blue: 0 },
  { at: 0, red: 0.5, green: 0.6, blue: 0.5 },
  { at: 0.6, red: 0, green: 0.15, blue: 0.15 },
  { at: 1, red: 0, green: 0.05, blue: 0.35 },
]

/**
 * How far (px, outward) the backdrop warp pulls a sample `d` px inside the lens's rim, so it reads
 * the backdrop `lensBackdropInset(d)` px inside the rim; nothing past the band (`backdropBevel`):
 * a clear inner contour.
 */
export function lensBackdropPull(d: number, optics: BackdropRing) {
  if (!(d >= 0) || d >= Math.max(optics.backdropBevel, 1e-3)) return 0
  return d - lensBackdropInset(d, optics)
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

/** One lens's capsule: its signed distance at `(x, y)` (negative inside) and the warp direction there
 * (the outward rim normal bent `ovalization` toward the inscribed ellipse's normal). */
function lensField(width: number, height: number, radius: number, ovalization: number) {
  const hx = Math.max(0.5, width / 2)
  const hy = Math.max(0.5, height / 2)
  const r = Math.min(radius, hx, hy)
  return (x: number, y: number) => {
    const px = x - hx
    const py = y - hy
    const qx = Math.abs(px) - hx + r
    const qy = Math.abs(py) - hy + r
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
    const sx = px >= 0 ? 1 : -1
    const sy = py >= 0 ? 1 : -1
    let nx: number, ny: number
    if (qx > 0 && qy > 0) {
      const l = Math.hypot(qx, qy)
      nx = (qx / l) * sx
      ny = (qy / l) * sy
    } else if (qx > qy) {
      nx = sx
      ny = 0
    } else {
      nx = 0
      ny = sy
    }
    let ex = px / (hx * hx)
    let ey = py / (hy * hy)
    const el = Math.hypot(ex, ey)
    if (el > 1e-6) {
      ex /= el
      ey /= el
    } else {
      ex = nx
      ey = ny
    }
    let wx = nx + (ex - nx) * ovalization
    let wy = ny + (ey - ny) * ovalization
    const wl = Math.hypot(wx, wy)
    if (wl > 1e-6) {
      wx /= wl
      wy /= wl
    } else {
      wx = nx
      wy = ny
    }
    return { d, nx: wx, ny: wy, px, py }
  }
}

/** A lens map (see `displacementMap` for the encoding): red/green = the shift as a share of
 * `scale / 2`, alpha = where it applies. */
export type LensMap = { width: number; height: number; data: Uint8ClampedArray; scale: number }

/**
 * The maps of a selection lens `width` × `height` px with corners `radius` (its own box, at 0, 0),
 * at full lift, for `optics` (`LENS_OPTICS`): `backdrop` and `content` hold each warp's shift (the
 * backdrop's kept 1 px inside the capsule grown by `margin`, the px the map's box reaches past the
 * lens on every side; alpha the lens, the content's also clear over its outer
 * 0.65 → 2 px), `spectrum` the split's direction times how much of it shows (unit at the rim, scale 2:
 * a filter scales it by the split and the tap). Every shift is linear in the lift, so an owner eases
 * a lens in by scaling `scale`.
 */
export function lensWarpMaps(width: number, height: number, radius: number, optics: LensOptics, margin = 0) {
  const logicalWidth = Number.isFinite(width) ? Math.max(1, width) : 1
  const logicalHeight = Number.isFinite(height) ? Math.max(1, height) : 1
  const m = Number.isFinite(margin) ? Math.max(0, margin) : 0
  const boxWidth = logicalWidth + 2 * m
  const boxHeight = logicalHeight + 2 * m
  const density = Math.min(3, Math.sqrt(LENS_MAP_PIXELS / boxWidth / boxHeight))
  const w = Math.max(1, Math.floor(boxWidth * density))
  const h = Math.max(1, Math.floor(boxHeight * density))
  const pixelWidth = boxWidth / w
  const pixelHeight = boxHeight / h
  const coverageWidth = Math.max(pixelWidth, pixelHeight)
  const field = lensField(logicalWidth, logicalHeight, radius, optics.ovalization)
  const backdropField = lensField(logicalWidth, logicalHeight, radius, 0)
  const hx = logicalWidth / 2
  const hy = logicalHeight / 2
  const r = Math.min(radius, hx, hy)
  const segX = hx - r
  const segY = hy - r
  // A sample point pulled back inside the capsule (1 px in), or, with a `margin` (the box reaches
  // that far past the lens), inside the capsule grown by it.
  const inner = Math.max(r - 1, 0.5) + m
  const inside = (sx: number, sy: number): [number, number] => {
    const cx = Math.max(-segX, Math.min(segX, sx))
    const cy = Math.max(-segY, Math.min(segY, sy))
    const away = Math.hypot(sx - cx, sy - cy)
    return away > inner ? [cx + ((sx - cx) * inner) / away, cy + ((sy - cy) * inner) / away] : [sx, sy]
  }
  const n = w * h
  const backdrop = new Float32Array(n * 2)
  const content = new Float32Array(n * 2)
  const spectrum = new Float32Array(n * 2)
  const backdropSpectrum = new Float32Array(n * 2)
  const coverage = new Uint8ClampedArray(n)
  const reveal = new Uint8ClampedArray(n)
  const band = new Uint8ClampedArray(n)
  const soft = new Uint8ClampedArray(n)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const f = field((x + 0.5) * pixelWidth - m, (y + 0.5) * pixelHeight - m)
    const g = backdropField((x + 0.5) * pixelWidth - m, (y + 0.5) * pixelHeight - m)
    coverage[i] = Math.round(Math.min(1, Math.max(0, 0.5 - f.d / coverageWidth)) * 255)
    if (!coverage[i]) continue
    const d = Math.max(0, -f.d)
    // The backdrop: outward, then back inside the capsule.
    // Along the capsule's own normal: stripes cross the flat sides straight, the ends in rings.
    const push = lensBackdropPull(d, optics)
    const [sx, sy] = inside(f.px + g.nx * push, f.py + g.ny * push)
    backdrop[i * 2] = sx - f.px
    backdrop[i * 2 + 1] = sy - f.py
    const s = Math.min(1, Math.max(0, d / LENS_BAND_SOFT.depth))
    soft[i] = Math.round((1 - s * s * (3 - 2 * s)) * 255)
    // The content: inward (a negative displacement), folding the rim band back.
    const profile = lensContentProfile(d, optics.contentBevel)
    const fold = optics.contentDisplacement * profile
    content[i * 2] = f.nx * fold
    content[i * 2 + 1] = f.ny * fold
    const t = Math.min(1, Math.max(0, (d - 0.65) / (2 - 0.65)))
    reveal[i] = Math.round(coverage[i] * t * t * (3 - 2 * t))
    // Smoothed where the fold moves the content more than about a pixel (LENS_SMOOTH).
    band[i] = Math.round(Math.min(1, profile * 4) * 255)
    // The split: along the position's normalised (y, x), fading across the band.
    const amount = Math.min(1, Math.max(0, 1 - d / Math.max(optics.aberrationBand, 1e-3)))
    const ax = f.py / hy
    const ay = f.px / hx
    const al = Math.hypot(ax, ay)
    if (al > 1e-4 && amount > 0) {
      spectrum[i * 2] = (ax / al) * amount
      spectrum[i * 2 + 1] = (ay / al) * amount
    }
    // The backdrop's: the whole split across the band, none past its inner contour.
    if (al > 1e-4 && d < optics.backdropBevel) {
      backdropSpectrum[i * 2] = ax / al
      backdropSpectrum[i * 2 + 1] = ay / al
    }
  }
  smoothField(backdrop, coverage, w, h, LENS_BACKDROP_SMOOTH * density)
  // Smoothed, a rim sample can lean past the capsule again: pull it back in.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (!coverage[i]) continue
    const px = (x + 0.5) * pixelWidth - m - hx
    const py = (y + 0.5) * pixelHeight - m - hy
    const sx = px + backdrop[i * 2]
    const sy = py + backdrop[i * 2 + 1]
    const cx = Math.max(-segX, Math.min(segX, sx))
    const cy = Math.max(-segY, Math.min(segY, sy))
    const away = Math.hypot(sx - cx, sy - cy)
    if (away <= inner) continue
    backdrop[i * 2] = cx + ((sx - cx) * inner) / away - px
    backdrop[i * 2 + 1] = cy + ((sy - cy) * inner) / away - py
  }
  const encode = (shifts: Float32Array, alpha: Uint8ClampedArray, unit = false, blue?: Uint8ClampedArray): LensMap => {
    let largest = unit ? 1 : 0
    if (!unit) for (let i = 0; i < n * 2; i++) largest = Math.max(largest, Math.abs(shifts[i]))
    const data = new Uint8ClampedArray(n * 4)
    for (let i = 0; i < n; i++) {
      data[i * 4] = largest > 0 ? Math.round(128 + (shifts[i * 2] / largest) * 127) : 128
      data[i * 4 + 1] = largest > 0 ? Math.round(128 + (shifts[i * 2 + 1] / largest) * 127) : 128
      if (blue) data[i * 4 + 2] = blue[i]
      data[i * 4 + 3] = alpha[i]
    }
    return { width: w, height: h, data, scale: 2 * largest }
  }
  return {
    backdrop: encode(backdrop, coverage, false, soft),
    content: encode(content, reveal, false, band),
    spectrum: encode(spectrum, coverage, true),
    backdropSpectrum: encode(backdropSpectrum, coverage, true),
  }
}

/**
 * How much (px, a Gaussian's standard deviation) the backdrop warp's field is smoothed across the
 * lens: enough to round the corners' steps, little enough to keep the band's rings crisp.
 */
export const LENS_BACKDROP_SMOOTH = 0.3

/**
 * How far (px) past its edge a selection lens reads what lies behind it: its rim pulls from just
 * outside (the split's copies along the rim), and a backdrop filter only reads behind its own box, so the
 * glass element grows by this much on every side and its map cuts the capsule back out.
 */
export const LENS_BACKDROP_REACH = 4

/**
 * The held lens's rim band, blurred: what it pulls in is blurred by `blur` px (a Gaussian's standard
 * deviation) at the rim, fading to sharp `depth` px in, as iOS's band reads a touch soft, and only
 * there: what lies under the glass (a tab's icon and badge) stays crisp
 * (owner, 2026-12-10). The backdrop map's blue carries it.
 */
export const LENS_BAND_SOFT = { blur: 0.3, depth: 5 } as const

/** Blurs a two-channel field in place by about a Gaussian of `sigma` map pixels (two box passes
 * per axis, running sums: the cost doesn't grow with `sigma`), counting only covered samples;
 * uncovered ones stay as they are. */
function smoothField(field: Float32Array, weight: Uint8ClampedArray, w: number, h: number, sigma: number) {
  if (!(sigma > 0.25)) return
  const n = w * h
  // Per sample: the weighted shift (x, y) and the weight, blurred alike, then divided.
  const data = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    if (!weight[i]) continue
    data[i * 3] = field[i * 2]
    data[i * 3 + 1] = field[i * 2 + 1]
    data[i * 3 + 2] = 1
  }
  // Two passes of a box of `2 · half + 1` have the Gaussian's variance.
  const half = Math.max(1, Math.round((Math.sqrt(6 * sigma * sigma + 1) - 1) / 2))
  const line = new Float32Array(Math.max(w, h) * 3)
  const box = (count: number, stride: number, start: number) => {
    let x = 0, y = 0, c = 0
    for (let k = 0; k < Math.min(half, count); k++) {
      const j = (start + k * stride) * 3
      x += data[j]; y += data[j + 1]; c += data[j + 2]
    }
    for (let k = 0; k < count; k++) {
      if (k + half < count) {
        const j = (start + (k + half) * stride) * 3
        x += data[j]; y += data[j + 1]; c += data[j + 2]
      }
      if (k - half - 1 >= 0) {
        const j = (start + (k - half - 1) * stride) * 3
        x -= data[j]; y -= data[j + 1]; c -= data[j + 2]
      }
      line[k * 3] = x; line[k * 3 + 1] = y; line[k * 3 + 2] = c
    }
    for (let k = 0; k < count; k++) {
      const j = (start + k * stride) * 3
      data[j] = line[k * 3]; data[j + 1] = line[k * 3 + 1]; data[j + 2] = line[k * 3 + 2]
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) box(w, 1, y * w)
    for (let x = 0; x < w; x++) box(h, w, x)
  }
  for (let i = 0; i < n; i++) {
    const c = data[i * 3 + 2]
    if (!weight[i] || c <= 0) continue
    field[i * 2] = data[i * 3] / c
    field[i * 2 + 1] = data[i * 3 + 1] / c
  }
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

/**
 * The slider thumb's soft edge: iOS 26.2 blurs the band it bends (fringe contrast 0.45 of the middle
 * at its rim, back to full about 5 px in). A blur of `blur` px (standard deviation) mixed in by the
 * map's blue channel, `1 - d / soft`.
 */
export const LENS_SOFT = { blur: 2 } as const

/** Raster work allowed for one lens map: up to 3 samples per px on a control lens. */
export const LENS_MAP_PIXELS = 65536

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
 * The map of a control's lens (lens-layer.ts): one `shape` (its own box, at 0, 0) bending by
 * `lensBend` along its outline's normal, leaning away from the centre (a switch also zooms out).
 * Same encoding as `displacementMap` (red/green = shift as a share of `scale / 2`, alpha = the
 * shape, blue = how much of the softened copy shows: the thumb's `LENS_SOFT` band), sampled at most
 * `LENS_MAP_PIXELS`. The bend is linear in `scale`, so an owner eases a lens in by scaling `scale`.
 * `split` (1 red, -1 blue) adds that colour's shift along the rim (`lensSplit`; not on a thumb), and
 * its blue is then the split's share of its rim value (where lens-layer softens the colour).
 */
export function lensDisplacementMap(shape: GlassShape, kind: ThumbKind, split: -1 | 0 | 1 = 0) {
  const logicalWidth = Number.isFinite(shape.width) ? Math.max(1, shape.width) : 1
  const logicalHeight = Number.isFinite(shape.height) ? Math.max(1, shape.height) : 1
  // Every lens's rim is under 1 px wide: up to 3 map pixels per px.
  const density = Math.min(3, Math.sqrt(LENS_MAP_PIXELS / logicalWidth / logicalHeight))
  const w = Math.max(1, Math.floor(logicalWidth * density))
  const h = Math.max(1, Math.floor(logicalHeight * density))
  const pixelWidth = logicalWidth / w
  const pixelHeight = logicalHeight / h
  const coverageWidth = Math.max(pixelWidth, pixelHeight)
  const box = { x: 0, y: 0, width: logicalWidth, height: logicalHeight, radius: shape.radius, cornerExponent: shape.cornerExponent }
  const distance = prepareUnionDistance([box], 0)
  // A small lens can't bend further than half its shorter side.
  const limit = Math.min(logicalWidth, logicalHeight) / 2
  const shifts = new Float32Array(w * h * 2)
  const data = new Uint8ClampedArray(w * h * 4)
  let largest = 0
  // The lens is symmetric about both axes: work out one quadrant and mirror it (each shift flips
  // its sign across the axis it crosses).
  const mirror = (i: number, x: number, y: number, sx: number, sy: number) => {
    const j = y * w + x
    if (j === i) return
    shifts[j * 2] = sx * shifts[i * 2]
    shifts[j * 2 + 1] = sy * shifts[i * 2 + 1]
    data[j * 4 + 2] = data[i * 4 + 2]
    data[j * 4 + 3] = data[i * 4 + 3]
  }
  const qw = Math.ceil(w / 2)
  const qh = Math.ceil(h / 2)
  for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) {
    const px = (x + 0.5) * pixelWidth
    const py = (y + 0.5) * pixelHeight
    const d = distance(px, py)
    const i = y * w + x
    data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, 0.5 - d / coverageWidth)) * 255)
    if (d >= coverageWidth / 2) continue
    if (kind === 'thumb') data[i * 4 + 2] = Math.round(Math.max(0, 1 + d / LENS_BEND.thumb.soft) * 255)
    const offsetX = px - logicalWidth / 2
    const offsetY = py - logicalHeight / 2
    // A switch's middle is zoomed out: it shows the backdrop from further out.
    if (kind === 'switch') {
      shifts[i * 2] = offsetX * LENS_BEND.switch.zoom.x
      shifts[i * 2 + 1] = offsetY * LENS_BEND.switch.zoom.y
    }
    const bend = Math.max(-limit, Math.min(limit, lensBend(kind, Math.max(0, -d))))
    if (bend) {
      const gx = distance(px + 1, py) - distance(px - 1, py)
      const gy = distance(px, py + 1) - distance(px, py - 1)
      const g = Math.hypot(gx, gy) || 1
      const lean = kind === 'thumb' ? 0 : LENS_BEND.switch.radial
      const nx = gx / g + (lean * offsetX) / (logicalWidth / 2)
      const ny = gy / g + (lean * offsetY) / (logicalHeight / 2)
      const length = Math.hypot(nx, ny) || 1
      // Positive bends sample inward: against the outward direction.
      shifts[i * 2] += (-nx / length) * bend
      shifts[i * 2 + 1] += (-ny / length) * bend
    }
    largest = Math.max(largest, Math.abs(shifts[i * 2]), Math.abs(shifts[i * 2 + 1]))
    const mx = w - 1 - x
    const my = h - 1 - y
    mirror(i, mx, y, -1, 1)
    mirror(i, x, my, 1, -1)
    mirror(i, mx, my, -1, -1)
  }
  // One colour's split along the rim: along the outline, so it isn't mirrored like the bend.
  if (split && kind !== 'thumb') {
    const minor = Math.min(logicalWidth, logicalHeight)
    largest = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x
      const px = (x + 0.5) * pixelWidth
      const py = (y + 0.5) * pixelHeight
      const depth = -distance(px, py)
      const along = split * lensSplit(depth, minor)
      // Blue: where the split shows (lens-layer softens the split colours there).
      data[i * 4 + 2] = Math.round((Math.abs(along) / lensSplit(0, minor)) * 255)
      if (along) {
        const gx = distance(px + 1, py) - distance(px - 1, py)
        const gy = distance(px, py + 1) - distance(px, py - 1)
        const g = Math.hypot(gx, gy) || 1
        // The outline's normal turned a quarter: along the top, red samples to the left.
        shifts[i * 2] += (gy / g) * along
        shifts[i * 2 + 1] += (-gx / g) * along
      }
      largest = Math.max(largest, Math.abs(shifts[i * 2]), Math.abs(shifts[i * 2 + 1]))
    }
  }
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = largest > 0 ? Math.round(128 + (shifts[i * 2] / largest) * 127) : 128
    data[i * 4 + 1] = largest > 0 ? Math.round(128 + (shifts[i * 2 + 1] / largest) * 127) : 128
  }
  return { width: w, height: h, data, scale: 2 * largest }
}

/**
 * Encode an RGBA map without canvas readback or synchronous PNG compression. A top-down 32-bit
 * BITMAPV4HEADER carries explicit RGB/alpha masks, preserving the map's anti-aliased coverage in
 * Chromium and Firefox. The byte order is BGRA; the input remains unchanged.
 */
export function rgbaBmpBytes(width: number, height: number, rgba: Uint8ClampedArray | Uint8Array) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || rgba.length !== width * height * 4) {
    throw new RangeError('A bitmap requires positive integer dimensions and one RGBA value per pixel')
  }
  const offset = 14 + 108
  const bytes = new Uint8Array(offset + rgba.length)
  const header = new DataView(bytes.buffer)
  bytes[0] = 0x42
  bytes[1] = 0x4d
  header.setUint32(2, bytes.length, true)
  header.setUint32(10, offset, true)
  header.setUint32(14, 108, true)
  header.setInt32(18, width, true)
  header.setInt32(22, -height, true)
  header.setUint16(26, 1, true)
  header.setUint16(28, 32, true)
  header.setUint32(30, 3, true) // BI_BITFIELDS: use the explicit masks, including alpha.
  header.setUint32(34, rgba.length, true)
  header.setUint32(54, 0x00ff0000, true)
  header.setUint32(58, 0x0000ff00, true)
  header.setUint32(62, 0x000000ff, true)
  header.setUint32(66, 0xff000000, true)
  header.setUint32(70, 0x73524742, true) // LCS_sRGB
  for (let i = 0; i < rgba.length; i += 4) {
    bytes[offset + i] = rgba[i + 2]
    bytes[offset + i + 1] = rgba[i + 1]
    bytes[offset + i + 2] = rgba[i]
    bytes[offset + i + 3] = rgba[i + 3]
  }
  return bytes
}

/** Inline transport for engines that synchronously sample the map as a backdrop filter. */
export function rgbaBmpDataUrl(width: number, height: number, rgba: Uint8ClampedArray | Uint8Array) {
  const bytes = rgbaBmpBytes(width, height, rgba)
  const chunks: string[] = []
  for (let i = 0; i < bytes.length; i += 0x8000) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)))
  return `data:image/bmp;base64,${btoa(chunks.join(''))}`
}

/**
 * True where SVG filters work as a backdrop filter (Chromium). Elsewhere `backdrop-filter: url()`
 * is ignored or breaks the blur, so the canvas renderer keeps CSS glass.
 */
export function supportsRefraction() {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return false
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands
  return !!brands?.some((entry) => /Chromium/i.test(entry.brand))
}


/** Firefox can refract an explicitly supplied live element image with a regular SVG filter. */
export function supportsElementRefraction() {
  return typeof CSS !== 'undefined' && CSS.supports('background-image', '-moz-element(#glass-source)')
}

/**
 * What glass can do in this browser, for apps that show or log it (a settings screen, telemetry):
 * `refraction` = SVG backdrop filters bend the backdrop (Chromium), `elementRefraction` = a
 * supplied `backdropSource` can be bent (Firefox), `backdropBlur` = `backdrop-filter` blurs.
 * The kit already uses these checks itself; profiles never need a per-browser variant.
 */
export function glassCapabilities(): { refraction: boolean; elementRefraction: boolean; backdropBlur: boolean } {
  const supports = (property: string, value: string) => typeof CSS !== 'undefined' && CSS.supports(property, value)
  return {
    refraction: supportsRefraction(),
    elementRefraction: supportsElementRefraction(),
    backdropBlur: supports('backdrop-filter', 'blur(1px)') || supports('-webkit-backdrop-filter', 'blur(1px)'),
  }
}

/** Place a live background image in a glass piece, with both boxes in material coordinates. */
export function elementImagePlacement(source: GlassRect, piece: GlassRect) {
  return { width: source.width, height: source.height, x: source.x - piece.x, y: source.y - piece.y }
}

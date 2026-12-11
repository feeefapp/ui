/**
 * The glass material: how much it blurs, saturates and veils what is behind it, how its rim
 * catches the light and how far its shadow falls. Our own model, fitted to measurements of
 * rendered Liquid Glass (ui/research/liquid-glass/FINDINGS.md, data/model.json); colours live in
 * the theme tokens (`--lab-glass-*`), sizes and laws here. Pure, so the Flutter twin
 * (`glass/material.dart`) shares the numbers.
 *
 * Glass comes in two sizes: control-sized glass (shorter side up to `GLASS_SMALL_SIDE`) is denser
 * and lets more colour through; larger panels are more transparent.
 */

/** Glass whose shorter side is at most this (px) uses the small, denser material. */
export const GLASS_SMALL_SIDE = 72

export type GlassSize = 'small' | 'large'

export function glassSize(side: number): GlassSize {
  return side <= GLASS_SMALL_SIDE ? 'small' : 'large'
}

/** Backdrop blur (standard deviation, px): this much up to 64 px, growing to `max` on panels. */
export const GLASS_BLUR = { min: 2.9, max: 5.2, from: 64, slope: 0.025 } as const

/** Blur (px, a CSS `blur()` length = standard deviation) for glass whose shorter side is `side` px. */
export function glassBlur(side: number) {
  const { min, max, from, slope } = GLASS_BLUR
  return Math.min(max, Math.max(min, min + (side - from) * slope))
}

/**
 * Clear glass softens what it covers even when the theme's backdrop blur is off (σ 1.6 px,
 * LIGHT-EDGES.md): that is part of why it reads as a surface over detailed content.
 */
export const GLASS_CLEAR_BLUR = 1.6

/**
 * The blur (std dev, px) of glass at `tint` whose shorter side is `side` px: clear glass's 1.6 px
 * mixed with the regular blur (`glassBlur`, or none when ThemeConfig `glassBlur` is off).
 */
export function glassBlurAt(side: number, tint: number, blurOn: boolean) {
  const t = clampGlassTint(tint)
  return GLASS_CLEAR_BLUR * (1 - t) + t * (blurOn ? glassBlur(side) : 0)
}

/**
 * Saturation applied to the backdrop under the regular veil, so that the share of its colour that
 * reaches the eye, `(1 - veil) · gain · saturate`, is iOS 27's: 0.52 in light, 0.99 in dark
 * (Apple's Figma kit, research/liquid-glass/FIGMA-27.md). iOS 27 shows no size dependence (bars,
 * bubbles and 300 pt panels agree within 4 levels), so both sizes carry the same values.
 */
export const GLASS_SATURATE = {
  light: { small: 1.177, large: 1.177 },
  dark: { small: 1.207, large: 1.207 },
} as const

/**
 * Share of the theme surface laid over the backdrop by regular glass (`--lab-glass-fill*`): iOS 27
 * regular glass is `0.443 · x + 0.514` in light and `0.82 · x + 0.094` in dark over grey backdrops;
 * with the surface colour as the veil, that is a 52 % veil plus a slight dimming (light) and, in
 * dark (whose Figma veil is a light grey, not the dark surface), a 5 % veil over a lifted, dimmed
 * backdrop that never clips (`GLASS_REGULAR_LIFT`).
 */
export const GLASS_VEIL = {
  light: { small: 0.52, large: 0.52 },
  dark: { small: 0.05, large: 0.05 },
} as const

/** Regular glass's own `gain · backdrop + offset` under its veil (iOS 27, see GLASS_VEIL). */
export const GLASS_REGULAR_LIFT = {
  light: { gain: 0.92, offset: 0 },
  dark: { gain: 0.863, offset: 0.095 },
} as const

/**
 * Rim light, the twin of iOS's (research/liquid-glass/LIGHT-EDGES.md): a layer of white laid over the
 * material at the inner edge. Its alpha at depth `d` (px inward from the outline) and angle `a`
 * between the edge normal and the light axis (lit at both ends of the axis) is
 * `(w0 + w1 · |cos a|^p) · max(0, 1 - (d / width)³)`: flat over the outer ~⅔ px, gone by `width`,
 * nothing outside the outline. Clear (tint 0) and regular (tint 1) are the measured ends; the tint
 * mixes every parameter linearly. In dark appearance clear glass adds light that scales with the
 * backdrop instead (`GLASS_EDGE.add`), so its white layer stays faint.
 */
export interface GlassRim {
  w0: number
  w1: number
  p: number
  width: number
}

export const GLASS_RIM: Record<'light' | 'dark', { clear: GlassRim; regular: GlassRim }> = {
  light: { clear: { w0: 0.03, w1: 0.63, p: 1.1, width: 1.1 }, regular: { w0: 0.05, w1: 0.81, p: 0.9, width: 1 } },
  dark: { clear: { w0: 0, w1: 0.08, p: 1.1, width: 1.17 }, regular: { w0: 0, w1: 0.16, p: 1, width: 1.2 } },
}

/** The widest rim (px) at any tint: how deep the rim's samples must reach. */
export const GLASS_RIM_MAX_WIDTH = 1.2

/** The rim at one tint and colour scheme. */
export function glassRim(tint: number, scheme: 'light' | 'dark'): GlassRim {
  const t = clampGlassTint(tint)
  const { clear, regular } = GLASS_RIM[scheme]
  const mix = (a: number, b: number) => a + (b - a) * t
  return { w0: mix(clear.w0, regular.w0), w1: mix(clear.w1, regular.w1), p: mix(clear.p, regular.p), width: mix(clear.width, regular.width) }
}

/**
 * Rim alpha at `depth` px inside the outline, where `cosine` is the cosine of the angle between the
 * edge normal and the light axis (its sign does not matter: both ends are lit). 0 outside.
 */
export function rimLayer(depth: number, cosine: number, rim: GlassRim) {
  if (!(depth >= 0) || depth >= rim.width) return 0
  const angular = rim.w0 + rim.w1 * Math.min(1, Math.abs(cosine)) ** rim.p
  return Math.max(0, Math.min(1, angular * (1 - (depth / rim.width) ** 3)))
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

/**
 * Shadow under every glass, clear included (iOS 27's Figma kit: y 8, blur 15 = std dev 7.5):
 * black at `--lab-glass-shadow-alpha` (2 % light, 4 % dark), `dy` px down, blurred by `blur`.
 */
export const GLASS_SHADOW = { dy: 8, blur: 7.5, alpha: { light: 0.02, dark: 0.04 } } as const

/**
 * The dark hairline iOS 27 draws outside every glass shape, in light and dark (FIGMA-27.md): a
 * ring `ring.width` px wide all round, plus two slivers where the shape, moved `sliver.shift` px
 * left and right and shrunk by `sliver.inset` px, reaches past its own outline (strongest at the
 * left and right, up to 0.5 px). Both darken the backdrop by their strength (plus-darker in iOS;
 * the web paints black at that alpha, Flutter subtracts it). Strengths by colour scheme for clear (tint 0) and regular (tint 1) glass,
 * mixed by the tint. It is the contrast cue that keeps glass readable on white, so it stays with
 * reduced transparency and more contrast.
 */
export const GLASS_HAIRLINE = {
  ring: { width: 0.5 },
  sliver: { shift: 1.25, inset: 0.75 },
  strength: {
    light: { clear: { ring: 0.2, sliver: 0.184 }, regular: { ring: 0.09, sliver: 0.184 } },
    dark: { clear: { ring: 0.349, sliver: 0.349 }, regular: { ring: 0.349, sliver: 0.349 } },
  },
} as const

/** The hairline's ring and sliver strengths (0–1 subtracted) at one tint and colour scheme. */
export function glassHairline(tint: number, scheme: 'light' | 'dark') {
  const t = clampGlassTint(tint)
  const { clear, regular } = GLASS_HAIRLINE.strength[scheme]
  return { ring: clear.ring + (regular.ring - clear.ring) * t, sliver: clear.sliver + (regular.sliver - clear.sliver) * t }
}

/**
 * Measured clear glass (FINDINGS §3, and iOS 27's Figma kit): no veil, full colour, and a slight
 * brightness lift on what is behind it, `out = gain · backdrop + offset` in sRGB.
 */
export const GLASS_CLEAR = { gain: 1.03, offset: 0.076 } as const

/**
 * The tint (ThemeConfig `glassTint`, 0 clear … 1 tinted) an app gets by default: the midpoint, a
 * light veil (26 % light, 2.5 % dark), like iOS 27's default slider position. Flutter's `glassTintDefault` matches.
 */
export const GLASS_TINT_DEFAULT = 0.5

/**
 * The least tint of glass bars floating over scrolling content (a ScrollArea's app bar and dock,
 * a TabView's tab bar): their labels sit on moving content, so the glass stays this veiled even
 * when the theme's tint is clearer (GlassBar). Flutter's `glassBarTint` matches.
 */
export const GLASS_BAR_TINT = 0.85

/** A tint clamped to 0–1; anything that is not a finite number is the default. */
export function clampGlassTint(tint: unknown) {
  return typeof tint === 'number' && Number.isFinite(tint) ? Math.min(1, Math.max(0, tint)) : GLASS_TINT_DEFAULT
}

/**
 * The material at one tint, for one colour scheme and glass size. Mixed in sRGB over the backdrop:
 * `out = veil · surface + (1 - veil) · (gain · saturate(backdrop) + offset)`.
 */
export interface GlassMaterial {
  /** Share of the theme surface laid over the backdrop (`--lab-glass-fill*`). */
  veil: number
  /** Saturation of the backdrop under the veil (`--lab-glass-saturate*`). */
  saturate: number
  /** The backdrop's `gain · backdrop + offset` under the veil (clear lift … regular lift). */
  gain: number
  offset: number
}

/**
 * The tint curve. Clear (0) and regular (1) are the measured materials (iOS 27); between them every
 * parameter follows the tint in a straight line, except saturation: what stays linear is
 * `(1 - veil) · saturate`, which is 1 for clear glass and 0.565 (light) / 1.147 (dark) for regular
 * glass, so saturation is derived from it and the veil. At the default 0.5 the veil is 26 % (light)
 * / 2.5 % (dark) and the lift is halfway between clear and regular. `glass/material.dart` and the
 * `--lab-glass-*` formulas in system.css and glass.css follow the same curve.
 */
export function glassMaterial(tint: number, scheme: 'light' | 'dark', size: GlassSize): GlassMaterial {
  const t = clampGlassTint(tint)
  const regularVeil = GLASS_VEIL[scheme][size]
  const regularColour = (1 - regularVeil) * GLASS_SATURATE[scheme][size]
  const veil = t * regularVeil
  const colour = 1 - t * (1 - regularColour)
  const lift = GLASS_REGULAR_LIFT[scheme]
  return {
    veil,
    saturate: colour / (1 - veil),
    gain: GLASS_CLEAR.gain + (lift.gain - GLASS_CLEAR.gain) * t,
    offset: GLASS_CLEAR.offset + (lift.offset - GLASS_CLEAR.offset) * t,
  }
}

/**
 * The lift `gain · x + offset` as CSS filter functions, `contrast(c) brightness(b)` (applied in
 * that order: contrast maps x to `c · x + (1 - c) / 2`, brightness multiplies by b).
 */
export function liftFilter(gain: number, offset: number) {
  const brightness = gain + 2 * offset
  return { contrast: gain / brightness, brightness }
}

/**
 * The material of a control lens (pill: segmented control, tab bar; thumb: slider, switch), from
 * held iOS 26.2 controls over flat white, grey and black backdrops (LENS-MEASURED.md §3). Not the
 * container material: lenses never blur or lift the backdrop. Over it, in this order:
 * - `veil`: white laid at this alpha (the thumb's faint frost; the pill has none).
 * - `shade`: black at `top` alpha along the top edge fading to `middle` by half the height and
 *   staying there (the lens is a little darker on top, 0.89 → 0.965 on white).
 * - `rim`: white along the inner edge, by side (`top`, `side`, `bottom`), per colour scheme: `band`
 *   over 1 px and `edge` over its outermost third (iOS's is brightest at the outline and fades in
 *   about 1 px). The pill's is even all round, the thumb's lit at its sides.
 * - `line`: black along a thumb's top edge, `inner` over its inner 1 px and `outer` over 0.5 px
 *   outside it, and `bottom` along its bottom edge: a dark line that shows on light backdrops.
 * - `rimGlow`: white at `alpha` over the rim's outer `width` px, fading out over 2 px more (the held
 *   iOS 26 tab bar's rim reads lit: 0.8 for 2 pt over light, a thin 0.15 over dark).
 * - `bandShade`: black at this alpha over the pill's rim band (its outer 6 px, fading over 1.5 px
 *   more): on the held iOS 26 tab bar the band reads 6 % darker than the page it shows in light, 5 %
 *   in dark.
 * - `shadow`: black at `alpha` under it, `dy` px down, blurred by `blur` (CSS blur radius, px).
 * There is no hairline and no glint: iOS draws neither around control lenses (the rim is even on
 * every side, LENS-MEASURED.md §7).
 */
export const LENS_MATERIAL = {
  // The selection pill: clear, a faint shade at the top only (held iOS 26.2 tab bar, LENS-MEASURED §6:
  // ≈ 2–3 % darker than the bar near the top, none by the middle; the segmented pill's measured
  // 0.105 → 0.035 read as grey glass over a light bar), the measured rim.
  pill: {
    veil: 0,
    shade: { top: 0.03, middle: 0 },
    rim: {
      light: { band: { top: 0.27, side: 0.27, bottom: 0.27 }, edge: { top: 0.45, side: 0.45, bottom: 0.45 } },
      // Dark: an even hairline over a black page, 0.47 → 0.32 → 0.18 white across its 1 px, the
      // same on every side (the light tunnel, LENS-MEASURED.md §7; the held tab bar peaks ≈ 0.5).
      dark: { band: { top: 0.25, side: 0.25, bottom: 0.25 }, edge: { top: 0.35, side: 0.35, bottom: 0.35 } },
    },
    line: { light: { inner: 0, outer: 0, bottom: 0 }, dark: { inner: 0, outer: 0, bottom: 0 } },
    rimGlow: { light: { alpha: 0.8, width: 2 }, dark: { alpha: 0.15, width: 1.5 } },
    bandShade: { light: 0.06, dark: 0.05 },
  },
  thumb: {
    veil: 0.09,
    shade: { top: 0.14, middle: 0.04 },
    rim: {
      light: { band: { top: 0, side: 0.25, bottom: 0.08 }, edge: { top: 0, side: 0.3, bottom: 0.1 } },
      dark: { band: { top: 0, side: 0.15, bottom: 0.15 }, edge: { top: 0, side: 0.18, bottom: 0.18 } },
    },
    line: { light: { inner: 0.35, outer: 0.23, bottom: 0 }, dark: { inner: 0.24, outer: 0.31, bottom: 0 } },
    rimGlow: { light: { alpha: 0, width: 0 }, dark: { alpha: 0, width: 0 } },
    bandShade: { light: 0, dark: 0 },
  },
  // The switch thumb: the slider thumb's veil and shade, a dark line along its top and bottom edges
  // with the rim light over it (on white 0.4–0.55, on black 0.3–0.5 at those edges).
  switch: {
    veil: 0.09,
    shade: { top: 0.14, middle: 0.04 },
    rim: {
      light: { band: { top: 0.2, side: 0.2, bottom: 0.3 }, edge: { top: 0.25, side: 0.25, bottom: 0.45 } },
      dark: { band: { top: 0.2, side: 0.2, bottom: 0.3 }, edge: { top: 0.25, side: 0.25, bottom: 0.45 } },
    },
    line: { light: { inner: 0.55, outer: 0, bottom: 0.6 }, dark: { inner: 0.5, outer: 0, bottom: 0.6 } },
    rimGlow: { light: { alpha: 0, width: 0 }, dark: { alpha: 0, width: 0 } },
    bandShade: { light: 0, dark: 0 },
  },
} as const


/**
 * Where a selection pill's rim light comes from (lens.css `.lab-lens-shine`, Flutter `lensRimLight`):
 * at a rim point whose outward normal points `angle` from the light (`toward`, degrees clockwise
 * from up: 315 = the top left), the rim light shows at `floor + (1 − floor) · |cos angle|^power` of
 * its strength. Read off iOS 26's held tab bar (2026-12-11): full at the top left and bottom right,
 * gone at the bottom left and top right, 0.77 along the straight top and bottom.
 */
export const LENS_RIM_LIGHT = { toward: 315, power: 0.8, floor: 0.03 } as const

/** How much of the rim light shows where the rim's outward normal points `normal` degrees clockwise
 * from up (`LENS_RIM_LIGHT`). */
export function lensRimLight(normal: number) {
  const { toward, power, floor } = LENS_RIM_LIGHT
  return floor + (1 - floor) * Math.abs(Math.cos(((normal - toward) * Math.PI) / 180)) ** power
}

/** The shadow every control lens casts (LENS-MEASURED.md §3): 0.89 on white just under its bottom
 * edge, gone ~12 px below, barely any above. */
export const LENS_SHADOW = { dy: 6, blur: 11, alpha: 0.13 } as const

/** A `kind` lens's material at `lens` (0 rest … 1 glass): every alpha eased in with it. */
export function lensMaterial(kind: 'pill' | 'thumb' | 'switch', lens: number, scheme: 'light' | 'dark') {
  const t = Number.isFinite(lens) ? Math.max(0, Math.min(1, lens)) : 0
  const m = LENS_MATERIAL[kind]
  const rim = m.rim[scheme]
  return {
    veil: m.veil * t,
    shade: { top: m.shade.top * t, middle: m.shade.middle * t },
    rim: { top: rim.band.top * t, side: rim.band.side * t, bottom: rim.band.bottom * t },
    rimEdge: { top: rim.edge.top * t, side: rim.edge.side * t, bottom: rim.edge.bottom * t },
    line: { inner: m.line[scheme].inner * t, outer: m.line[scheme].outer * t, bottom: m.line[scheme].bottom * t },
    rimGlow: m.rimGlow[scheme].alpha * t,
    rimGlowWidth: m.rimGlow[scheme].width,
    bandShade: m.bandShade[scheme] * t,
    shadow: LENS_SHADOW.alpha * t,
  }
}

/**
 * The container's materials: `regular` is the tint curve above; `menu` is the thick glass menus are
 * made of (they carry text over anything, so content under them never reads as drawn on top of
 * them): regular glass (tint 1, large) veiled at least `GLASS_MENU.veil`, blurred at least
 * `GLASS_MENU.blur` px whatever ThemeConfig `glassBlur` says, and lifted higher off the page by a
 * deeper shadow (`GLASS_MENU.shadow`: `dy` px down, std dev `blur`, the shape shrunk by `inset` px
 * first, black at `alpha`; CSS `0 14px 40px -12px rgb(0 0 0 / 24%)`). The hairline, rim light and
 * lens are the container's as for every glass. The `--lab-menu-*` tokens in menu.css and Flutter's
 * `glassMenuMaterial` match.
 */
export type GlassKind = 'regular' | 'menu'

export const GLASS_MENU = {
  veil: 0.88,
  blur: 20,
  shadow: { dy: 14, blur: 20, inset: 12, alpha: 0.24 },
} as const

/** The menu material for one colour scheme (see `GLASS_MENU`). */
export function glassMenuMaterial(scheme: 'light' | 'dark'): GlassMaterial {
  const regular = glassMaterial(1, scheme, 'large')
  return { ...regular, veil: Math.max(regular.veil, GLASS_MENU.veil) }
}

/**
 * How much more than the measured blur glass takes where the browser can't bend the backdrop
 * (Firefox and Safari have no SVG backdrop filters). Liquid glass is a lens plus a light veil:
 * without the lens, clear glass over busy content all but vanishes, so it frosts instead.
 */
export const GLASS_FROSTED_BLUR_SCALE = 2

/**
 * The least share of the surface every glass fill keeps where the browser can't bend the backdrop
 * (or can't blur it at all), as `--lab-glass-floor`: the measured veil (5 % in dark) is made for a
 * lens; without one, glass would stay see-through, so it reads as a mostly opaque frosted surface, veiled like a menu (`GLASS_MENU`).
 */
export const GLASS_FLAT_FLOOR = 0.88

/**
 * The blur (std dev, px) of frosted glass whose shorter side is `side` px, whatever the tint:
 * about 5.8 px on a control, up to 10.4 px on a panel.
 */
export function glassFrostedBlur(side: number) {
  return glassBlur(side) * GLASS_FROSTED_BLUR_SCALE
}

/**
 * Backdrop blur (std dev, px) of `kind` glass whose shorter side is `side` px (see `glassBlurAt`).
 * `frosted`: the theme wants refraction this browser can't draw, so the glass frosts
 * (`glassFrostedBlur`) rather than turning into a bare veil.
 */
export function glassKindBlur(kind: GlassKind, side: number, tint: number, blurOn: boolean, frosted = false) {
  const blur = kind === 'menu' ? Math.max(glassBlur(side), GLASS_MENU.blur) : glassBlurAt(side, tint, blurOn)
  return frosted ? Math.max(blur, glassFrostedBlur(side)) : blur
}

/**
 * Regular glass in dark appearance as iOS 26.3 draws it (the light tunnel, LENS-MEASURED.md §7:
 * a 48 pt accessory and a 62 pt tab bar over 4-of-16 pt light bars): neutral grey, linear,
 * `out = transmission · Y + emission` with no lift curve, the same for both sizes.
 */
export const GLASS_DARK_REGULAR = { transmission: 0.42, emission: 0.072 } as const

/** Untinted face of liquid_glass_renderer 1.0.0-dev.2. Feeef's slider passes
 * through clear, regular, and fully tinted regular at 0, 0.5 and 1. In dark appearance regular
 * and tinted are iOS's measured regular glass (`GLASS_DARK_REGULAR`). */
export function liquidFace(tint: number, dark: boolean) {
  const t = clampGlassTint(tint) * 2
  const mix = (clear: number, regular: number, tinted: number) => t < 1
    ? clear + (regular - clear) * t
    : regular + (tinted - regular) * (t - 1)
  const { transmission, emission: glow } = GLASS_DARK_REGULAR
  const emission = (channel: number) => dark
    ? mix(0.126, glow, glow)
    : mix(0.126, 0.4032 * channel / 255, 0.7262 * channel / 255)
  return {
    transmission: dark ? mix(0.954, transmission, transmission) : mix(0.954, 0.5994, 0.2742),
    lift: dark ? 0 : mix(0, 0.216, 0.270),
    chroma: dark ? mix(1.057, 1.005, 0.7855) : mix(1.057, 1.169, 0.755),
    red: emission(253), green: emission(252), blue: emission(253),
  }
}

/** Base face matrix. The reference adds transmission * lift * Y * (1-Y) in the shader. */
export function liquidFaceMatrix(face: ReturnType<typeof liquidFace>) {
  const luma = [0.2126, 0.7152, 0.0722]
  return [face.red, face.green, face.blue].flatMap((emission, row) => [
    ...luma.map((w, col) => w * (face.transmission - face.chroma) + (row === col ? face.chroma : 0)),
    0, emission,
  ]).concat(0, 0, 0, 1, 0)
}

/**
 * iOS 26.3's frost is no single Gaussian: a sharp core under a wide blur (the light tunnel,
 * LENS-MEASURED.md §7: bars keep a flat top and fade in long tails). `wide` is its standard
 * deviation (px) on glass up to 63 px (panels grow it, `liquidFrost`); `core` of it is mixed in
 * at `share` (σ `core · wide`). The same at every tint from regular up, light and dark alike.
 */
export const LIQUID_FROST = { wide: 3.1, core: 0.155, share: 0.2 } as const

/** Frost (the wide blur's std dev, px) for glass whose shorter side is `side` px: none when clear,
 * `LIQUID_FROST.wide` from regular up, growing on panels; never under the Impeller downsample floor
 * at the device scale. */
export function liquidFrost(side: number, tint: number, dpr: number) {
  const amount = Math.min(1, 2 * clampGlassTint(tint))
  const smooth = (v: number) => {
    const x = Math.min(1, Math.max(0, v))
    return x * x * (3 - 2 * x)
  }
  const size = LIQUID_FROST.wide + 2.4 * smooth((side - 63) / 31) + 1.1 * smooth((side - 94) / 24)
    + 2.4 * Math.min(1, Math.max(0, (side - 118) / 32))
  return amount * Math.max(5.8 / Math.max(2, dpr), size)
}

/** Integrated coverage of the reference's 0.75 px exterior border in the
 * kit's half-pixel ring and side bands. A dark regular face has bare poles. */
export function liquidHairline(tint: number, dark: boolean) {
  const regular = Math.min(1, 2 * tint)
  const slider = Math.max(0, 2 * tint - 1)
  const border = 0.36 + ((dark ? 0.88 : 0.43) - 0.36) * regular
  const direction = 1 - (dark ? 0 : 0.23 * regular)
  const strength = border * (dark ? 1 + 0.95 * (0.52625 - 0.2533) * slider : 1) * 0.75
  return { ring: strength * (1 - direction), sliver: Math.min(1, strength * direction) }
}

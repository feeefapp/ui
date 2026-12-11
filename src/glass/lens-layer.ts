import type { GlassShape } from './geometry'
import { lensMaterial } from './material'
import {
  LENS_DISPERSION,
  LENS_SMOOTH,
  LENS_BACKDROP_REACH,
  LENS_BAND_SOFT,
  LENS_SOFT,
  LENS_SPECTRUM,
  LENS_BACKDROP_SPECTRUM,
  LENS_CONTENT_SPECTRUM_STEP,
  lensDisplacementMap,
  lensWarpMaps,
  rgbaBmpDataUrl,
  supportsElementRefraction,
  supportsRefraction,
  type LensKind,
  type LensOptics,
  type SpectrumTap,
  type ThumbKind,
} from './refraction'

/**
 * The real glass of a control's lens: the moving part of a slider, a switch, a segmented control or
 * a tab bar, pressed or dragged (lens.css `.lab-lens`), as iOS 26.2 draws it (research/liquid-glass/
 * LENS-MEASURED.md). The twin of Flutter's `GlassLens`. Clear: never blurred, lifted or magnified;
 * the measured veil and shade (`lensMaterial`), the rim light, the rim band's shade and the shadow, all
 * eased in by the lens amount. Liquid glass also bends what is behind it through an SVG backdrop
 * filter where the browser can (`supportsRefraction`, Chromium): a thumb by its measured profile
 * (`lensBend`), the selection pill by UIKit's lens (`LENS_OPTICS`: the backdrop pulled outward into
 * the rim, split into three copies along it: `LENS_BACKDROP_SPECTRUM`). Transparent glass and other browsers keep the clear
 * lens unbent. Solid glass, reduced transparency, more contrast and forced colours show no lens:
 * owners keep their rest paint.
 *
 * The element must sit above what it should bend (the track). A lens over content of its own (a
 * selection pill over its options) passes a `body` laid under that content, which takes the veil,
 * the shades and the shadow, and a `shine` laid over it, which takes the rim light, so
 * the content is lit by the glass like the page; the element keeps the bend (lens.css
 * `[data-lens-split]`). That content's selected-colour copy is bent by `LensContentWarp`; its plain
 * copy is cut out under the lens, so the backdrop warp only ever shows the bar and the page.
 */

/** What a lens is under the current theme and system settings. */
export type LensMode = 'liquid' | 'transparent' | 'off'

const SVG = 'http://www.w3.org/2000/svg'
const PLAIN_QUERY = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'
let plainQuery: MediaQueryList | null | undefined

/** The lens mode from `<html data-lab-glass>` and the user's transparency and contrast settings. */
export function lensMode(): LensMode {
  if (typeof document === 'undefined') return 'off'
  if (plainQuery === undefined) plainQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PLAIN_QUERY) : null
  if (plainQuery?.matches) return 'off'
  const glass = document.documentElement.getAttribute('data-lab-glass')
  return glass === 'solid' ? 'off' : glass === 'transparent' ? 'transparent' : 'liquid'
}

/** Whether lenses bend what is behind them: liquid, with the theme's refraction on, in a browser
 * whose backdrop filters bend (Chromium). */
export function lensBends() {
  return (
    lensMode() === 'liquid' &&
    document.documentElement.getAttribute('data-lab-glass-refraction') !== 'off' &&
    supportsRefraction()
  )
}

/** Whether the selection lens bends its own content (the options' selected ink): liquid, with the
 * theme's refraction on, in Chromium or Firefox. An SVG filter on an element, so Firefox runs it too
 * (unlike the backdrop warp, `lensBends`); WebKit scrambles its displacement maps, so Safari keeps
 * the ink unbent. */
export function lensWarpsContent() {
  return (
    lensMode() === 'liquid' &&
    document.documentElement.getAttribute('data-lab-glass-refraction') !== 'off' &&
    (supportsRefraction() || supportsElementRefraction())
  )
}

/** Lens maps by quantised geometry, shared by every lens (a drag revisits the same widths). */
const MAPS_KEPT = 192
const maps = new Map<string, { scale: number; href: string }>()
function lensMap(width: number, height: number, radius: number, kind: ThumbKind, split: -1 | 0 | 1 = 0) {
  // A thumb doesn't split: its colours share one map.
  if (kind === 'thumb') split = 0
  const key = `${width}|${height}|${radius}|${kind}|${split}`
  let map = maps.get(key)
  if (map) maps.delete(key)
  else {
    const pixels = lensDisplacementMap({ x: 0, y: 0, width, height, radius }, kind, split)
    map = { scale: pixels.scale, href: rgbaBmpDataUrl(pixels.width, pixels.height, pixels.data) }
  }
  maps.set(key, map)
  if (maps.size > MAPS_KEPT) maps.delete(maps.keys().next().value!)
  return map
}

/** A selection lens's maps (`lensWarpMaps`), encoded, by quantised geometry and optics. */
type WarpMaps = Record<'backdrop' | 'content' | 'spectrum' | 'backdropSpectrum', { scale: number; href: string }>
const warps = new Map<string, WarpMaps>()
/** The content's optics drawn `by` times their size: its band, fold and split (the backdrop's keep). */
function scaledOptics(optics: LensOptics, by: number): LensOptics {
  return {
    ...optics,
    contentDisplacement: optics.contentDisplacement * by,
    contentBevel: optics.contentBevel * by,
    aberration: optics.aberration * by,
    aberrationBand: optics.aberrationBand * by,
  }
}

function warpMaps(width: number, height: number, radius: number, optics: LensOptics, margin = 0) {
  const key = `${width}|${height}|${radius}|${margin}|${Object.values(optics).join(',')}`
  let map = warps.get(key)
  if (map) warps.delete(key)
  else {
    const pixels = lensWarpMaps(width, height, radius, optics, margin)
    const encode = (m: typeof pixels.backdrop) => ({ scale: m.scale, href: rgbaBmpDataUrl(m.width, m.height, m.data) })
    map = { backdrop: encode(pixels.backdrop), content: encode(pixels.content), spectrum: encode(pixels.spectrum), backdropSpectrum: encode(pixels.backdropSpectrum) }
  }
  warps.set(key, map)
  if (warps.size > MAPS_KEPT) warps.delete(warps.keys().next().value!)
  return map
}

/** Maps are cut on this grid (px): a moving lens reuses its neighbours' maps, stretched to fit. */
const MAP_GRID = 2
const grid = (value: number) => Math.max(MAP_GRID, Math.round(value / MAP_GRID) * MAP_GRID)

/** A lens's maps for its box: cut on the grid, stretched back to it by the filter. */
function gridded(width: number, height: number, radius: number) {
  const mapWidth = grid(width)
  const mapHeight = grid(height)
  const mapRadius = Math.round(Math.min(radius * (mapHeight / height), mapWidth / 2, mapHeight / 2))
  return { mapWidth, mapHeight, mapRadius }
}

/** Whether the glass around `el` is light or dark (its backdrop's tone, else the theme). */
export function lensScheme(el: Element): 'light' | 'dark' {
  const tone = el.closest('[data-glass-backdrop]')?.getAttribute('data-glass-backdrop')
  if (tone === 'light' || tone === 'dark') return tone
  return document.documentElement.getAttribute('data-lab-theme') === 'dark' ? 'dark' : 'light'
}

function filterRoot() {
  if (!filterHost || !filterHost.isConnected) {
    filterHost = node('svg', { 'width': 0, 'height': 0, 'aria-hidden': 'true', 'class': 'lab-lens-filters' }) as SVGSVGElement
    filterHost.style.position = 'absolute'
    filterHost.style.pointerEvents = 'none'
    document.body.append(filterHost)
  }
  return filterHost
}

/**
 * The spectrum of a warped image: five taps of `input`, each moved along the split (`spectrum`'s
 * feImage, by `step` × the tap's place) and then by the warp (`warp`'s feImage), each colour
 * weighted by `LENS_SPECTRUM`, summed into `result`. `over` lays each tap over that result first
 * (the content's taps over the lens's own colour), so a channel a tap misses reads as the lens, not
 * as black. Returns the nodes; `scales` sets the taps' moves on every frame.
 */
function spectrumNodes(input: string, warp: string, spectrum: string, result: string, over?: string, taps: readonly SpectrumTap[] = LENS_SPECTRUM) {
  const nodes: SVGElement[] = []
  const moves: SVGElement[] = []
  const bends: SVGElement[] = []
  taps.forEach((tap, i) => {
    let source = input
    if (tap.at !== 0) {
      const move = node('feDisplacementMap', { in: input, in2: spectrum, xChannelSelector: 'R', yChannelSelector: 'G', scale: 0, result: `${result}Move${i}` })
      move.dataset.at = String(tap.at)
      moves.push(move)
      nodes.push(move)
      source = `${result}Move${i}`
    }
    const bend = node('feDisplacementMap', { in: source, in2: warp, xChannelSelector: 'R', yChannelSelector: 'G', scale: 0, result: `${result}Tap${i}` })
    bends.push(bend)
    nodes.push(bend)
    let tapped = `${result}Tap${i}`
    if (over) {
      nodes.push(node('feComposite', { in: tapped, in2: over, operator: 'over', result: `${result}Over${i}` }))
      tapped = `${result}Over${i}`
    }
    // Each tap keeps its alpha, so the premultiplied sum is the weighted colour; the sum's alpha
    // saturates where any tap covers.
    const values = [`${tap.red} 0 0 0 0`, `0 ${tap.green} 0 0 0`, `0 0 ${tap.blue} 0 0`, '0 0 0 1 0'].join('  ')
    nodes.push(node('feColorMatrix', { in: tapped, type: 'matrix', values, result: `${result}Weighed${i}` }))
  })
  for (let i = 1; i < taps.length; i++) {
    nodes.push(
      node('feComposite', {
        in: i === 1 ? `${result}Weighed0` : `${result}Sum${i - 1}`,
        in2: `${result}Weighed${i}`,
        operator: 'arithmetic',
        k1: 0,
        k2: 1,
        k3: 1,
        k4: 0,
        result: i === taps.length - 1 ? result : `${result}Sum${i}`,
      })
    )
  }
  const scales = (warpScale: number, split: number) => {
    for (const move of moves) setAttribute(move, 'scale', (2 * Number(move.dataset.at) * split).toFixed(3))
    for (const bend of bends) setAttribute(bend, 'scale', warpScale.toFixed(3))
  }
  return { nodes, scales, taps: bends.map((_, i) => `${result}Tap${i}`) }
}

let filterHost: SVGSVGElement | null = null
let filterCount = 0

function node<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const el = document.createElementNS(SVG, tag)
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value))
  return el
}

function setAttribute(element: Element, name: string, value: string) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

function setProperty(style: CSSStyleDeclaration, name: string, value: string) {
  if (style.getPropertyValue(name) !== value) style.setProperty(name, value)
}

/** One lens element's glass. `update` runs on every frame the lens moves; it touches only what changed. */
export class GlassLensLayer {
  private filter: SVGFilterElement | null = null
  private readonly id = `lab-lens-${++filterCount}`
  private measured: { width: number; height: number; radius: number } | null = null
  private observer: ResizeObserver | null = null
  private last: number | null = null

  /**
   * `measure`: the lens takes its size and corners from the element (a thumb's own box, which CSS
   * sizes), watched with a ResizeObserver. Otherwise every `update` passes the shape.
   */
  private scales: ((warpScale: number, split: number) => void) | null = null

  /**
   * A pill passes its `optics` (`LENS_OPTICS.tab` or `.segmented`); thumbs bend by their measured
   * profile.
   */
  constructor(
    private readonly el: HTMLElement,
    private readonly kind: LensKind,
    measure = false,
    private readonly body: HTMLElement | null = null,
    private readonly optics: LensOptics | null = null,
    private readonly shine: HTMLElement | null = null
  ) {
    if (body) el.setAttribute('data-lens-split', '')
    if (shine) el.setAttribute('data-lens-shine', '')
    if (measure && typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => {
        this.measure()
        if (this.last !== null) this.update(this.last)
      })
      this.observer.observe(el)
    }
  }

  private measure() {
    const width = this.el.offsetWidth
    const height = this.el.offsetHeight
    const radius = Number.parseFloat(getComputedStyle(this.el).borderTopLeftRadius) || 0
    this.measured = { width, height, radius }
  }

  /**
   * Shows the lens at `lens` (0 rest … 1 glass). `shape` is the lens's box in its own pixels (only
   * its size and radius count; owners place the element) unless the layer measures itself. The
   * bend eases in with `lens`.
   */
  update(lens: number, shape?: GlassShape) {
    this.last = lens
    const el = this.el
    const t = Number.isFinite(lens) ? Math.max(0, Math.min(1, lens)) : 0
    const mode = lensMode()
    if (t <= 0.001 || mode === 'off') {
      this.hide()
      return
    }
    if (!shape && !this.measured) this.measure()
    const size = shape ?? this.measured!
    if (!(size.width > 0 && size.height > 0)) {
      this.hide()
      return
    }
    el.removeAttribute('data-hidden')
    this.body?.removeAttribute('data-hidden')
    this.shine?.removeAttribute('data-hidden')
    const material = lensMaterial(this.kind, t, lensScheme(el))
    const style = el.style
    const values: [string, number][] = [
      ['--lab-lens-veil', material.veil],
      ['--lab-lens-shade-top', material.shade.top],
      ['--lab-lens-shade-middle', material.shade.middle],
      ['--lab-lens-rim-top', material.rim.top],
      ['--lab-lens-rim-side', material.rim.side],
      ['--lab-lens-rim-bottom', material.rim.bottom],
      ['--lab-lens-rim-edge-top', material.rimEdge.top],
      ['--lab-lens-rim-edge-side', material.rimEdge.side],
      ['--lab-lens-rim-edge-bottom', material.rimEdge.bottom],
      ['--lab-lens-line', material.line.inner],
      ['--lab-lens-line-outer', material.line.outer],
      ['--lab-lens-line-bottom', material.line.bottom],
      ['--lab-lens-shadow', material.shadow],
      ['--lab-lens-rim-glow', material.rimGlow],
      ['--lab-lens-rim-glow-width', material.rimGlowWidth],
      ['--lab-lens-band-shade', material.bandShade],
    ]
    for (const target of [style, this.body?.style, this.shine?.style]) if (target)
      for (const [name, value] of values) setProperty(target, name, value.toFixed(4))
    const radius = Math.min(size.radius, size.width / 2, size.height / 2)
    // Where the shine's directional rim light (lens.css) centres each end.
    if (this.shine) setProperty(this.shine.style, '--lab-lens-radius', `${radius.toFixed(2)}px`)
    // Liquid glass this browser can't bend behind (Firefox, Safari): lens.css paints its rim's depth.
    const flat = mode === 'liquid' && !lensBends()
    el.toggleAttribute('data-lens-flat', flat)
    this.shine?.toggleAttribute('data-lens-flat', flat)
    const value =
      mode === 'liquid' && lensBends()
        ? this.kind === 'pill' && this.optics
          ? this.warp(size.width, size.height, radius, t, this.optics, el)
          : this.kind !== 'pill'
            ? this.refraction(size.width, size.height, radius, t, this.kind)
            : null
        : null
    if (value) {
      setProperty(style, 'backdrop-filter', value)
      setProperty(style, '-webkit-backdrop-filter', value)
    } else {
      this.dropFilter()
      if (style.getPropertyValue('margin')) style.removeProperty('margin')
      if (style.getPropertyValue('backdrop-filter')) {
        style.removeProperty('backdrop-filter')
        style.removeProperty('-webkit-backdrop-filter')
      }
    }
  }

  /**
   * The selection pill's SVG backdrop filter: UIKit's backdrop warp (`LENS_OPTICS`), the bar and the
   * page pulled outward into the rim, split into three copies along it (LENS_BACKDROP_SPECTRUM), cut to the shape. Both the warp
   * and the split scale with the lift `t`.
   */
  private warp(width: number, height: number, radius: number, t: number, optics: LensOptics, el: HTMLElement) {
    // The element reaches LENS_BACKDROP_REACH past the lens, so the rim can pull the page in from
    // beyond it; the map's alpha cuts the capsule back out.
    const reach = LENS_BACKDROP_REACH
    const style = el.style
    setProperty(style, 'margin', `${-reach}px`)
    setProperty(style, 'width', `${width + 2 * reach}px`)
    setProperty(style, 'height', `${height + 2 * reach}px`)
    setProperty(style, 'border-radius', `${radius + reach}px`)
    let filter = this.filter
    if (!filter || !filter.isConnected) {
      filter = node('filter', { 'id': this.id, 'color-interpolation-filters': 'sRGB', 'filterUnits': 'userSpaceOnUse', 'x': 0, 'y': 0 }) as SVGFilterElement
      const spectrum = spectrumNodes('SourceGraphic', 'warp', 'spectrum', 'bent', undefined, LENS_BACKDROP_SPECTRUM)
      this.scales = spectrum.scales
      filter.append(
        node('feImage', { result: 'warp', preserveAspectRatio: 'none', x: 0, y: 0 }),
        node('feImage', { result: 'spectrum', preserveAspectRatio: 'none', x: 0, y: 0 }),
        ...spectrum.nodes,
        // Nearest-pixel samples, smoothed (LENS_SMOOTH).
        node('feGaussianBlur', { in: 'bent', stdDeviation: LENS_SMOOTH, result: 'smooth' }),
        // The rim band blurred where the map's blue says so (LENS_BAND_SOFT): soft, milky glass.
        node('feGaussianBlur', { in: 'bent', stdDeviation: LENS_BAND_SOFT.blur, edgeMode: 'duplicate', result: 'bentBlur' }),
        node('feColorMatrix', { in: 'warp', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'band' }),
        node('feComposite', { in: 'bentBlur', in2: 'band', operator: 'in', result: 'bandSoft' }),
        node('feComposite', { in: 'bandSoft', in2: 'smooth', operator: 'over', result: 'softened' }),
        // Chromium ignores clip-path on an SVG backdrop filter: the map's alpha cuts the shape.
        node('feComposite', { in: 'softened', in2: 'warp', operator: 'in' })
      )
      filterRoot().append(filter)
      this.filter = filter
    }
    const { mapWidth, mapHeight, mapRadius } = gridded(width, height, radius)
    const maps = warpMaps(mapWidth, mapHeight, mapRadius, optics, reach)
    const [image, spectrumImage] = Array.from(filter.children) as SVGElement[]
    for (const element of [filter, image, spectrumImage]) {
      setAttribute(element, 'width', (width + 2 * reach).toFixed(2))
      setAttribute(element, 'height', (height + 2 * reach).toFixed(2))
    }
    setAttribute(image, 'href', maps.backdrop.href)
    setAttribute(spectrumImage, 'href', maps.backdropSpectrum.href)
    this.scales?.(maps.backdrop.scale * t, optics.backdropAberration * t)
    return `url(#${this.id})`
  }

  /** A thumb's SVG backdrop filter: the bend per colour channel (a switch's red and blue split along the rim, LENS_DISPERSION), cut to the shape. */
  private refraction(width: number, height: number, radius: number, t: number, kind: ThumbKind) {
    let filter = this.filter
    if (!filter || !filter.isConnected) {
      filter = node('filter', { 'id': this.id, 'color-interpolation-filters': 'sRGB', 'filterUnits': 'userSpaceOnUse', 'x': 0, 'y': 0 }) as SVGFilterElement
      const bend = (map: string, result: string) => node('feDisplacementMap', { in: 'SourceGraphic', in2: map, xChannelSelector: 'R', yChannelSelector: 'G', scale: 0, result })
      // The bent copy blurred by LENS_DISPERSION.soft where the colours split (the split map's blue):
      // the three primaries mix into iOS's continuous rainbow (orange, yellow, cyan between).
      const soften = (input: string, map: string, result: string) => [
        node('feGaussianBlur', { in: input, stdDeviation: LENS_DISPERSION.soft, edgeMode: 'duplicate', result: `${result}Blur` }),
        node('feColorMatrix', { in: map, type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: `${result}Band` }),
        node('feComposite', { in: `${result}Blur`, in2: `${result}Band`, operator: 'in', result: `${result}Soft` }),
        node('feComposite', { in: `${result}Soft`, in2: input, operator: 'over', result }),
      ]
      // One channel of a bent copy, opaque: the three add up to the colour.
      const channel = (input: string, keep: number, result: string) => {
        const rows = [0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((column) => Number(row === keep && column === keep)).join(' '))
        return node('feColorMatrix', { in: input, type: 'matrix', values: [...rows, '0 0 0 1 0'].join('  '), result })
      }
      filter.append(
        node('feImage', { result: 'map', preserveAspectRatio: 'none', x: 0, y: 0 }),
        node('feImage', { result: 'mapRed', preserveAspectRatio: 'none', x: 0, y: 0 }),
        node('feImage', { result: 'mapBlue', preserveAspectRatio: 'none', x: 0, y: 0 }),
        bend('mapRed', 'red'),
        bend('map', 'green'),
        bend('mapBlue', 'blue'),
        channel('red', 0, 'r'),
        channel('green', 1, 'g'),
        channel('blue', 2, 'b'),
        node('feComposite', { in: 'r', in2: 'g', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'rg' }),
        node('feComposite', { in: 'rg', in2: 'b', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'bentSharp' }),
        ...(kind === 'thumb' ? [node('feOffset', { in: 'bentSharp', result: 'bent' })] : soften('bentSharp', 'mapRed', 'bent')),
        // A slider thumb softens its edge band: the backdrop blurred, then bent like the rest (its band
        // magnifies, so blurring after the bend would soften nothing), where the map's blue says so.
        ...(kind === 'thumb'
          ? [
              node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: LENS_SOFT.blur, edgeMode: 'duplicate', result: 'blurred' }),
              node('feDisplacementMap', { 'in': 'blurred', 'in2': 'map', 'xChannelSelector': 'R', 'yChannelSelector': 'G', 'scale': 0, 'result': 'bentBlurred', 'data-lens-soft': '' }),
              node('feColorMatrix', { in: 'map', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'band' }),
              node('feComposite', { in: 'bentBlurred', in2: 'band', operator: 'in', result: 'soft' }),
              node('feComposite', { in: 'soft', in2: 'bent', operator: 'over', result: 'bent' }),
            ]
          : []),
        // Chromium ignores clip-path on an SVG backdrop filter: the map's alpha cuts the shape.
        node('feComposite', { in: 'bent', in2: 'map', operator: 'in' })
      )
      filterRoot().append(filter)
      this.filter = filter
    }
    const { mapWidth, mapHeight, mapRadius } = gridded(width, height, radius)
    const map = lensMap(mapWidth, mapHeight, mapRadius, kind)
    // Red and blue also shift along the rim, opposite ways (LENS_DISPERSION).
    const mapRed = lensMap(mapWidth, mapHeight, mapRadius, kind, 1)
    const mapBlue = lensMap(mapWidth, mapHeight, mapRadius, kind, -1)
    const [image, imageRed, imageBlue, red, green, blue] = Array.from(filter.children) as SVGElement[]
    for (const element of [filter, image, imageRed, imageBlue]) {
      setAttribute(element, 'width', width.toFixed(2))
      setAttribute(element, 'height', height.toFixed(2))
    }
    setAttribute(image, 'href', map.href)
    setAttribute(imageRed, 'href', mapRed.href)
    setAttribute(imageBlue, 'href', mapBlue.href)
    // The bend scales with the lens amount: the lens eases it in.
    const scale = map.scale * t
    setAttribute(red, 'scale', (mapRed.scale * t).toFixed(2))
    setAttribute(green, 'scale', scale.toFixed(2))
    setAttribute(blue, 'scale', (mapBlue.scale * t).toFixed(2))
    const soft = filter.querySelector('[data-lens-soft]')
    if (soft) setAttribute(soft, 'scale', scale.toFixed(2))
    return `url(#${this.id})`
  }

  private hide() {
    if (!this.el.hasAttribute('data-hidden')) this.el.setAttribute('data-hidden', '')
    for (const part of [this.body, this.shine]) if (part && !part.hasAttribute('data-hidden')) part.setAttribute('data-hidden', '')
    const style = this.el.style
    if (style.getPropertyValue('backdrop-filter')) {
      style.removeProperty('backdrop-filter')
      style.removeProperty('-webkit-backdrop-filter')
    }
  }

  private dropFilter() {
    this.filter?.remove()
    this.filter = null
    this.scales = null
  }

  dispose() {
    this.observer?.disconnect()
    this.observer = null
    this.dropFilter()
    this.hide()
  }
}

/** The most any of `taps` covers each pixel, as `result`'s alpha: each tap's alpha as an opaque grey,
 * their lightest (feBlend lighten is a per-channel max of opaque images), back to alpha. (feMerge
 * would give their union, which tints anti-aliased edges that don't split.) */
function mostCovered(taps: string[], result: string) {
  const nodes: SVGElement[] = []
  taps.forEach((tap, i) => {
    nodes.push(node('feColorMatrix', { in: tap, type: 'matrix', values: '0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 0 1', result: `${result}Grey${i}` }))
    if (i > 0) {
      nodes.push(node('feBlend', { in: i === 1 ? `${result}Grey0` : `${result}Most${i - 1}`, in2: `${result}Grey${i}`, mode: 'lighten', result: `${result}Most${i}` }))
    }
  })
  nodes.push(node('feColorMatrix', { in: `${result}Most${taps.length - 1}`, type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0', result }))
  return nodes
}

/** The colour a light selection lens shows behind its content, which the content's split is laid
 * over (a dark glyph fringes cyan and orange, not grey). A dark lens keeps the split translucent over
 * the glass instead. */
const LENS_CONTENT_BACKDROP = '#f5f5f7'

/**
 * UIKit's content warp of the selection lens (`LENS_OPTICS`) on one element: the options' selected-
 * colour copy, bent inward near the rim so whatever crosses it folds back on itself, split through
 * the five-tap spectrum (over the lens's own colour on a light lens) and cleared over the rim's
 * outer 2 px (the rim light shows there). The twin of liquid_glass_widgets' `lens_content_warp.frag`. One per element:
 * `update` returns the CSS `filter` for the lens at `lens` (its box in the element's own px, which
 * may reach past the element) and lift `t`, or `''` while it doesn't bend.
 */
export class LensContentWarp {
  private filter: SVGFilterElement | null = null
  private readonly id = `lab-lens-content-${++filterCount}`
  private scales: ((warpScale: number, split: number) => void) | null = null

  constructor(private readonly optics: LensOptics) {}

  /**
   * Bends `el` inside `lens` (in `el`'s own pixels) at lift `t`. `scale` is how much `el` is then
   * magnified on screen (the held glass, `LENS_CONTENT_MAGNIFY`): the rim's band, fold and split are
   * laid out that much smaller, so on screen they keep the optics' size and a magnified label clears
   * them.
   */
  update(el: Element, lens: { x: number; y: number; width: number; height: number; radius: number }, t: number, scale = 1) {
    if (!(t > 0.001) || !(lens.width > 0 && lens.height > 0) || !lensWarpsContent()) {
      this.dispose()
      return ''
    }
    let filter = this.filter
    if (!filter || !filter.isConnected) {
      filter = node('filter', { 'id': this.id, 'color-interpolation-filters': 'sRGB', 'filterUnits': 'userSpaceOnUse', 'primitiveUnits': 'userSpaceOnUse' }) as SVGFilterElement
      const spectrum = spectrumNodes('SourceGraphic', 'warp', 'spectrum', 'split', 'lens')
      this.scales = spectrum.scales
      filter.append(
        node('feImage', { result: 'warp', preserveAspectRatio: 'none' }),
        node('feImage', { result: 'spectrum', preserveAspectRatio: 'none' }),
        node('feFlood', { 'result': 'lens', 'flood-color': LENS_CONTENT_BACKDROP }),
        ...spectrum.nodes,
        // liquid_glass_widgets' fill: the split plus the lens colour in the channels its taps miss,
        // (most - coverage) × colour, alpha the most covered channel's. The taps laid over the lens
        // colour give split + (1 - coverage) × colour, opaque; less (1 - most) × colour (the colour
        // out of where any tap lands) leaves exactly that. A dark lens floods nothing: the split
        // as it is.
        ...mostCovered(spectrum.taps, 'covered'),
        node('feComposite', { in: 'lens', in2: 'covered', operator: 'out', result: 'gap' }),
        node('feComposite', { in: 'split', in2: 'gap', operator: 'arithmetic', k1: 0, k2: 1, k3: -1, k4: 0, result: 'fringed' }),
        // Nearest-pixel samples, smoothed where the content folds (the map's blue, LENS_SMOOTH); the
        // middle stays sharp.
        node('feGaussianBlur', { in: 'fringed', stdDeviation: LENS_SMOOTH, result: 'soft' }),
        node('feColorMatrix', { in: 'warp', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'band' }),
        node('feComposite', { in: 'soft', in2: 'band', operator: 'in', result: 'softBand' }),
        node('feComposite', { in: 'fringed', in2: 'band', operator: 'out', result: 'sharpMiddle' }),
        node('feComposite', { in: 'softBand', in2: 'sharpMiddle', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'smoothed' }),
        // Cut to the lens, clear over its rim's outer 2 px (the map's alpha).
        node('feComposite', { in: 'smoothed', in2: 'warp', operator: 'in' })
      )
      filterRoot().append(filter)
      this.filter = filter
    }
    const { mapWidth, mapHeight, mapRadius } = gridded(lens.width, lens.height, lens.radius)
    // Quantised, so a lift reuses its maps.
    const k = Math.round(Math.max(1, scale) * 50) / 50
    const optics = k === 1 ? this.optics : scaledOptics(this.optics, 1 / k)
    const maps = warpMaps(mapWidth, mapHeight, mapRadius, optics)
    const [image, spectrumImage, flood] = Array.from(filter.children) as SVGElement[]
    setAttribute(flood, 'flood-opacity', lensScheme(el) === 'light' ? '1' : '0')
    for (const element of [filter, image, spectrumImage]) {
      setAttribute(element, 'x', lens.x.toFixed(2))
      setAttribute(element, 'y', lens.y.toFixed(2))
      setAttribute(element, 'width', lens.width.toFixed(2))
      setAttribute(element, 'height', lens.height.toFixed(2))
    }
    setAttribute(image, 'href', maps.content.href)
    setAttribute(spectrumImage, 'href', maps.spectrum.href)
    this.scales?.(maps.content.scale * t, optics.aberration * LENS_CONTENT_SPECTRUM_STEP * t)
    return `url(#${this.id})`
  }

  dispose() {
    this.filter?.remove()
    this.filter = null
    this.scales = null
  }
}

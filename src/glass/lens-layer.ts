import type { GlassShape } from './geometry'
import { lensMaterial } from './material'

/**
 * The real glass of a control's lens: the moving part of a slider, a switch, a segmented control or
 * a tab bar, pressed or dragged (lens.css `.lab-lens`), as iOS 26.2 draws it (research/liquid-glass/
 * LENS-MEASURED.md). The twin of Flutter's `GlassLens`. Clear: never blurred, lifted or magnified;
 * the measured veil and shade (`lensMaterial`), the rim light, the rim band's shade and the shadow, all
 * eased in by the lens amount. The web never bends what is behind it (an SVG backdrop filter cost
 * too much per frame): liquid glass paints its rim's depth as light instead (lens.css
 * `[data-lens-flat]`). Solid glass, reduced transparency, more contrast and forced colours show no
 * lens: owners keep their rest paint.
 *
 * A lens over content of its own (a selection pill over its options) passes a `body` laid under that
 * content, which takes the veil, the shades and the shadow, and a `shine` laid over it, which takes
 * the rim light, so the content is lit by the glass like the page (lens.css `[data-lens-split]`).
 */

/** A control lens's kind: a pill (segmented control, tab bar), a slider thumb or a switch thumb. */
export type LensKind = 'pill' | 'thumb' | 'switch'

/** What a lens is under the current theme and system settings. */
export type LensMode = 'liquid' | 'transparent' | 'off'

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

/** Whether the glass around `el` is light or dark (its backdrop's tone, else the theme). */
export function lensScheme(el: Element): 'light' | 'dark' {
  const tone = el.closest('[data-glass-backdrop]')?.getAttribute('data-glass-backdrop')
  if (tone === 'light' || tone === 'dark') return tone
  return document.documentElement.getAttribute('data-lab-theme') === 'dark' ? 'dark' : 'light'
}

function setProperty(style: CSSStyleDeclaration, name: string, value: string) {
  if (style.getPropertyValue(name) !== value) style.setProperty(name, value)
}

/** One lens element's glass. `update` runs on every frame the lens moves; it touches only what changed. */
export class GlassLensLayer {
  private measured: { width: number; height: number; radius: number } | null = null
  private observer: ResizeObserver | null = null
  private last: number | null = null

  /**
   * `measure`: the lens takes its size and corners from the element (a thumb's own box, which CSS
   * sizes), watched with a ResizeObserver. Otherwise every `update` passes the shape.
   */
  constructor(
    private readonly el: HTMLElement,
    private readonly kind: LensKind,
    measure = false,
    private readonly body: HTMLElement | null = null,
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
   * its size and radius count; owners place the element) unless the layer measures itself.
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
    for (const target of [el.style, this.body?.style, this.shine?.style]) if (target)
      for (const [name, value] of values) setProperty(target, name, value.toFixed(4))
    const radius = Math.min(size.radius, size.width / 2, size.height / 2)
    // Where the shine's directional rim light (lens.css) centres each end.
    if (this.shine) setProperty(this.shine.style, '--lab-lens-radius', `${radius.toFixed(2)}px`)
    // Liquid glass paints its rim's depth as light (lens.css).
    const flat = mode === 'liquid'
    el.toggleAttribute('data-lens-flat', flat)
    this.shine?.toggleAttribute('data-lens-flat', flat)
  }

  private hide() {
    if (!this.el.hasAttribute('data-hidden')) this.el.setAttribute('data-hidden', '')
    for (const part of [this.body, this.shine]) if (part && !part.hasAttribute('data-hidden')) part.setAttribute('data-hidden', '')
  }

  dispose() {
    this.observer?.disconnect()
    this.observer = null
    this.hide()
  }
}

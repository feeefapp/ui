import { lensMaterial } from './material.js';
const PLAIN_QUERY = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)';
let plainQuery;
/** The lens mode from `<html data-lab-glass>` and the user's transparency and contrast settings. */
export function lensMode() {
    if (typeof document === 'undefined')
        return 'off';
    if (plainQuery === undefined)
        plainQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PLAIN_QUERY) : null;
    if (plainQuery?.matches)
        return 'off';
    const glass = document.documentElement.getAttribute('data-lab-glass');
    return glass === 'solid' ? 'off' : glass === 'transparent' ? 'transparent' : 'liquid';
}
/** Whether the glass around `el` is light or dark (its backdrop's tone, else the theme). */
export function lensScheme(el) {
    const tone = el.closest('[data-glass-backdrop]')?.getAttribute('data-glass-backdrop');
    if (tone === 'light' || tone === 'dark')
        return tone;
    return document.documentElement.getAttribute('data-lab-theme') === 'dark' ? 'dark' : 'light';
}
function setProperty(style, name, value) {
    if (style.getPropertyValue(name) !== value)
        style.setProperty(name, value);
}
/** One lens element's glass. `update` runs on every frame the lens moves; it touches only what changed. */
export class GlassLensLayer {
    el;
    kind;
    body;
    shine;
    measured = null;
    observer = null;
    last = null;
    /**
     * `measure`: the lens takes its size and corners from the element (a thumb's own box, which CSS
     * sizes), watched with a ResizeObserver. Otherwise every `update` passes the shape.
     */
    constructor(el, kind, measure = false, body = null, shine = null) {
        this.el = el;
        this.kind = kind;
        this.body = body;
        this.shine = shine;
        if (body)
            el.setAttribute('data-lens-split', '');
        if (shine)
            el.setAttribute('data-lens-shine', '');
        if (measure && typeof ResizeObserver !== 'undefined') {
            this.observer = new ResizeObserver(() => {
                this.measure();
                if (this.last !== null)
                    this.update(this.last);
            });
            this.observer.observe(el);
        }
    }
    measure() {
        const width = this.el.offsetWidth;
        const height = this.el.offsetHeight;
        const radius = Number.parseFloat(getComputedStyle(this.el).borderTopLeftRadius) || 0;
        this.measured = { width, height, radius };
    }
    /**
     * Shows the lens at `lens` (0 rest … 1 glass). `shape` is the lens's box in its own pixels (only
     * its size and radius count; owners place the element) unless the layer measures itself.
     */
    update(lens, shape) {
        this.last = lens;
        const el = this.el;
        const t = Number.isFinite(lens) ? Math.max(0, Math.min(1, lens)) : 0;
        const mode = lensMode();
        if (t <= 0.001 || mode === 'off') {
            this.hide();
            return;
        }
        if (!shape && !this.measured)
            this.measure();
        const size = shape ?? this.measured;
        if (!(size.width > 0 && size.height > 0)) {
            this.hide();
            return;
        }
        el.removeAttribute('data-hidden');
        this.body?.removeAttribute('data-hidden');
        this.shine?.removeAttribute('data-hidden');
        const material = lensMaterial(this.kind, t, lensScheme(el));
        const values = [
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
        ];
        for (const target of [el.style, this.body?.style, this.shine?.style])
            if (target)
                for (const [name, value] of values)
                    setProperty(target, name, value.toFixed(4));
        const radius = Math.min(size.radius, size.width / 2, size.height / 2);
        // Where the shine's directional rim light (lens.css) centres each end.
        if (this.shine)
            setProperty(this.shine.style, '--lab-lens-radius', `${radius.toFixed(2)}px`);
        // Liquid glass paints its rim's depth as light (lens.css).
        const flat = mode === 'liquid';
        el.toggleAttribute('data-lens-flat', flat);
        this.shine?.toggleAttribute('data-lens-flat', flat);
    }
    hide() {
        if (!this.el.hasAttribute('data-hidden'))
            this.el.setAttribute('data-hidden', '');
        for (const part of [this.body, this.shine])
            if (part && !part.hasAttribute('data-hidden'))
                part.setAttribute('data-hidden', '');
    }
    dispose() {
        this.observer?.disconnect();
        this.observer = null;
        this.hide();
    }
}
//# sourceMappingURL=lens-layer.js.map
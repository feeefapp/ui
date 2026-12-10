import type { GlassShape } from './geometry.js';
import { type LensKind, type LensOptics } from './refraction.js';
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
export type LensMode = 'liquid' | 'transparent' | 'off';
/** The lens mode from `<html data-lab-glass>` and the user's transparency and contrast settings. */
export declare function lensMode(): LensMode;
/** Whether lenses bend what is behind them: liquid, with the theme's refraction on, in a browser
 * whose backdrop filters bend (Chromium). */
export declare function lensBends(): boolean;
/** Whether the selection lens bends its own content (the options' selected ink): liquid, with the
 * theme's refraction on, in Chromium or Firefox. An SVG filter on an element, so Firefox runs it too
 * (unlike the backdrop warp, `lensBends`); WebKit scrambles its displacement maps, so Safari keeps
 * the ink unbent. */
export declare function lensWarpsContent(): boolean;
/** Whether the glass around `el` is light or dark (its backdrop's tone, else the theme). */
export declare function lensScheme(el: Element): 'light' | 'dark';
/** One lens element's glass. `update` runs on every frame the lens moves; it touches only what changed. */
export declare class GlassLensLayer {
    private readonly el;
    private readonly kind;
    private readonly body;
    private readonly optics;
    private readonly shine;
    private filter;
    private readonly id;
    private measured;
    private observer;
    private last;
    /**
     * `measure`: the lens takes its size and corners from the element (a thumb's own box, which CSS
     * sizes), watched with a ResizeObserver. Otherwise every `update` passes the shape.
     */
    private scales;
    /**
     * A pill passes its `optics` (`LENS_OPTICS.tab` or `.segmented`); thumbs bend by their measured
     * profile.
     */
    constructor(el: HTMLElement, kind: LensKind, measure?: boolean, body?: HTMLElement | null, optics?: LensOptics | null, shine?: HTMLElement | null);
    private measure;
    /**
     * Shows the lens at `lens` (0 rest … 1 glass). `shape` is the lens's box in its own pixels (only
     * its size and radius count; owners place the element) unless the layer measures itself. The
     * bend eases in with `lens`.
     */
    update(lens: number, shape?: GlassShape): void;
    /**
     * The selection pill's SVG backdrop filter: UIKit's backdrop warp (`LENS_OPTICS`), the bar and the
     * page pulled outward into the rim, split into three copies along it (LENS_BACKDROP_SPECTRUM), cut to the shape. Both the warp
     * and the split scale with the lift `t`.
     */
    private warp;
    /** A thumb's SVG backdrop filter: the bend per colour channel (a switch's red and blue split along the rim, LENS_DISPERSION), cut to the shape. */
    private refraction;
    private hide;
    private dropFilter;
    dispose(): void;
}
/**
 * UIKit's content warp of the selection lens (`LENS_OPTICS`) on one element: the options' selected-
 * colour copy, bent inward near the rim so whatever crosses it folds back on itself, split through
 * the five-tap spectrum (over the lens's own colour on a light lens) and cleared over the rim's
 * outer 2 px (the rim light shows there). The twin of liquid_glass_widgets' `lens_content_warp.frag`. One per element:
 * `update` returns the CSS `filter` for the lens at `lens` (its box in the element's own px, which
 * may reach past the element) and lift `t`, or `''` while it doesn't bend.
 */
export declare class LensContentWarp {
    private readonly optics;
    private filter;
    private readonly id;
    private scales;
    constructor(optics: LensOptics);
    /**
     * Bends `el` inside `lens` (in `el`'s own pixels) at lift `t`. `scale` is how much `el` is then
     * magnified on screen (the held glass, `LENS_CONTENT_MAGNIFY`): the rim's band, fold and split are
     * laid out that much smaller, so on screen they keep the optics' size and a magnified label clears
     * them.
     */
    update(el: Element, lens: {
        x: number;
        y: number;
        width: number;
        height: number;
        radius: number;
    }, t: number, scale?: number): string;
    dispose(): void;
}
//# sourceMappingURL=lens-layer.d.ts.map
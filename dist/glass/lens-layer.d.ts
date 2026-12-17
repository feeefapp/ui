import type { GlassShape } from './geometry.js';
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
export type LensKind = 'pill' | 'thumb' | 'switch';
/** What a lens is under the current theme and system settings. */
export type LensMode = 'liquid' | 'transparent' | 'off';
/** The lens mode from `<html data-lab-glass>` and the user's transparency and contrast settings. */
export declare function lensMode(): LensMode;
/** Whether the glass around `el` is light or dark (its backdrop's tone, else the theme). */
export declare function lensScheme(el: Element): 'light' | 'dark';
/** One lens element's glass. `update` runs on every frame the lens moves; it touches only what changed. */
export declare class GlassLensLayer {
    private readonly el;
    private readonly kind;
    private readonly body;
    private readonly shine;
    private measured;
    private observer;
    private last;
    /**
     * `measure`: the lens takes its size and corners from the element (a thumb's own box, which CSS
     * sizes), watched with a ResizeObserver. Otherwise every `update` passes the shape.
     */
    constructor(el: HTMLElement, kind: LensKind, measure?: boolean, body?: HTMLElement | null, shine?: HTMLElement | null);
    private measure;
    /**
     * Shows the lens at `lens` (0 rest … 1 glass). `shape` is the lens's box in its own pixels (only
     * its size and radius count; owners place the element) unless the layer measures itself.
     */
    update(lens: number, shape?: GlassShape): void;
    private hide;
    dispose(): void;
}
//# sourceMappingURL=lens-layer.d.ts.map
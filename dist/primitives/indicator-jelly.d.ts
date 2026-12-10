/**
 * The selection lens's jelly: how a segmented control's or a tab bar's pill deforms as it moves,
 * ported from liquid_glass_widgets' `indicator_jelly.dart` (MIT, measured from UIKit's
 * `_UILiquidLensView` on iOS 27.2; research/liquid-glass/SELECTION-LENS.md). Flutter twin:
 * `indicator_jelly.dart`.
 *
 * - Travel stretch: after a tap, the edge facing the destination is pulled ahead while the pill
 *   thins, peaking about 0.15 s in at about 12 % of its width.
 * - Landing squish: the trailing edge follows a slower, bouncier spring and overshoots the leading
 *   one as the pill lands, so it narrows and bulges (more the farther it went).
 * - Drag: an acceleration-driven damped oscillator stretches the pill as the finger speeds up and
 *   squishes it (bulging) as it slows down or turns.
 *
 * Positions are in cells (one option's width); the deformation is in fractions of the pill.
 */
export declare const JELLY: {
    readonly travelStretch: 0.19;
    readonly travelStretchSpring: {
        readonly duration: 0.41;
        readonly bounce: 0.15;
    };
    readonly travelStretchHold: 0.12;
    readonly travelStretchRelax: {
        readonly duration: 0.325;
        readonly bounce: 0;
    };
    readonly travelThinning: 0.55;
    readonly travelFlatten: 0.04;
    readonly travelFlattenSpring: {
        readonly duration: 0.35;
        readonly bounce: 0;
    };
    readonly travelFlattenHold: 0.28;
    readonly travelFlattenRelax: {
        readonly duration: 0.2;
        readonly bounce: 0;
    };
    readonly trailing: {
        readonly duration: 0.66;
        readonly bounce: 0.31;
    };
    readonly squishAnchor: 0.95;
    readonly compressionBulge: 1.15;
    readonly maxCompression: 0.4;
    readonly dragTrailing: 0.185;
    readonly maxDragStretch: 0.12;
    readonly dragThinning: 1.65;
};
/** A pill's deformation: scales about its centre, and a shift of that centre (fraction of its width). */
export type Jelly = {
    scaleX: number;
    scaleY: number;
    offsetX: number;
};
export declare const JELLY_REST: Jelly;
/**
 * The deformation from the jelly's springs. `lead` is the pill's centre and `trail` its trailing
 * edge's spring, `first`/`last` the end options' centres (all in cells); `direction` the last
 * travel's (+1 right, −1 left). `stretch` (signed) and `flatten` are the travel pulse; `drag` the
 * drag oscillator (positive stretches, negative squishes).
 */
export declare function resolveJelly(input: {
    lead: number;
    trail: number;
    first: number;
    last: number;
    direction: number;
    dragging: boolean;
    stretch?: number;
    flatten?: number;
    drag?: number;
}): Jelly;
/**
 * Runs the jelly for a pill whose position spring is driven elsewhere: call `travel` when it heads
 * for a new option, `grab`/`release` around a drag, `advance` every frame with its centre, then read
 * `shape`. Positions in cells; times in seconds.
 */
export declare class JellyDriver {
    private trail;
    private stretch;
    private flatten;
    private oscillator;
    private stretchRelaxAt;
    private flattenRelaxAt;
    private direction;
    private pending;
    private dragging;
    /** Pointer speed scale: one cell's width over the 72 pt reference cell, clamped 0.5 … 3. */
    velocityScale: number;
    /** Still deforming (or dragged): keep calling `advance`. */
    get active(): boolean;
    /** No jelly: everything at rest on `at`. */
    snap(at: number): void;
    private latch;
    /** The pill heads from `lead` for `target` (a tap, a key, the owner). */
    travel(target: number, lead: number, now: number): void;
    /** A finger takes the pill at `lead`. */
    grab(lead: number, now: number): void;
    /** The finger lets go at `lead`; the pill heads for `target`. */
    release(lead: number, target: number, now: number): void;
    /** One frame, with the pill's centre at `lead`. */
    advance(lead: number, now: number): void;
    /** The deformation now, for a pill centred at `lead` between options centred `first` … `last`. */
    shape(lead: number, first: number, last: number): Jelly;
}
//# sourceMappingURL=indicator-jelly.d.ts.map
import type { GlassRect } from './geometry.js';
/**
 * How bubbles change when the layout changes. A bubble's glass belongs to its content: it never
 * travels to or from another bubble.
 * - a new bubble overlapping a bubble that just left grows out of it (a replacement in its place,
 *   or one bubble splitting into several where it stood);
 * - any other new bubble materializes in its own place, its content fading in with it;
 * - a leaving bubble is absorbed into the new bubble it overlaps (several merging into one where
 *   they stood); any other leaves with its element, on the same frame.
 */
export type GlassBirth = 
/** Start at `from` (the bubble that just left there) and spring to the target. */
{
    id: string;
    kind: 'grow';
    source: string;
    from: GlassRect;
}
/** Start as a point at the target's centre and spring open. */
 | {
    id: string;
    kind: 'materialize';
};
export type GlassDeath = 
/** Keep drawing the leaving bubble while it springs into `into` (the new bubble it overlaps),
 * then drop it. */
{
    id: string;
    kind: 'absorb';
    target: string;
    into: GlassRect;
}
/** Drop it now, with its element. */
 | {
    id: string;
    kind: 'vanish';
};
export type GlassPlan = {
    births: GlassBirth[];
    deaths: GlassDeath[];
};
/**
 * Plans births and deaths between two measurements.
 * @param previous current visual rects of bubbles drawn before the change (including ones leaving)
 * @param next target rects of the bubbles present after the change
 */
export declare function planGlassTransition(previous: ReadonlyMap<string, GlassRect>, next: ReadonlyMap<string, GlassRect>): GlassPlan;
/** True when `a` and `b` have the same size within half a pixel, wherever they sit. */
export declare function sameSize(a: GlassRect, b: GlassRect): boolean;
/**
 * True when the window was resized and the container's bubbles only moved with it: the same
 * bubbles, each its own size. Their glass then follows the layout exactly: springing through a
 * window resize leaves every bubble anchored to the far edge (the start, right to left) trailing
 * behind its content. Bubbles coming, going or resizing still spring, and so does a row whose own
 * content moved them (the window kept its size).
 */
export declare function glassWindowResized(previousSize: {
    width: number;
    height: number;
} | null, size: {
    width: number;
    height: number;
}, previous: ReadonlyMap<string, GlassRect>, next: ReadonlyMap<string, GlassRect>): boolean;
/** True when `a` and `b` describe the same rect within half a pixel. */
export declare function sameRect(a: GlassRect, b: GlassRect): boolean;
/**
 * Mark an element with this attribute while it moves as one piece (a presentation surface entering
 * or leaving): the glass inside it takes every layout change at once, with no births, deaths or
 * springs, so it rides the element's transform and leaves with it in the same frames.
 */
export declare const GLASS_INSTANT_ATTRIBUTE = "data-glass-instant";
/**
 * Fired (bubbling) on an element that stops moving as one piece. A transform on an ancestor of a
 * container never reaches its observers, so the glass inside measures its resting layout now.
 */
export declare const GLASS_SETTLED_EVENT = "lab-glass-settled";
/** Ends an element's `GLASS_INSTANT_ATTRIBUTE` ride and has the glass inside it measure again. */
export declare function settleGlass(element: HTMLElement): void;
/**
 * Put this attribute on content that animates its own size inside a bubble (a segmented control
 * folding into its menu): while it is there, the glass of every bubble in that container follows
 * the layout exactly instead of springing after it (like `glassMotion="follow"`), so the content
 * never pokes out of its glass and the neighbours it pushes never overlap it.
 */
export declare const GLASS_FOLLOW_ATTRIBUTE = "data-glass-follow";
/** For this long (ms) after glass first appears, its bubbles appear in place (lazy content). */
export declare const GLASS_SETTLE_MS = 300;
/**
 * Whether a layout change applies at once instead of springing: with reduced motion, inside an
 * element marked `GLASS_INSTANT_ATTRIBUTE`, before the container has ever been rendered
 * (`shownAt` null: glass measured inside a closed dialog or a hidden panel must not grow in once
 * shown), and for `GLASS_SETTLE_MS` after it first was.
 */
export declare function glassChangesAtOnce(options: {
    reduceMotion: boolean;
    instant: boolean;
    shownAt: number | null;
    now: number;
}): boolean;
//# sourceMappingURL=transitions.d.ts.map
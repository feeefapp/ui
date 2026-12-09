import type { GlassRect, GlassShape } from './geometry.js';
/**
 * Press response for interactive glass, after Apple's `.interactive()`: a pressed bubble swells a
 * little, then stretches toward a dragging finger with rubber-band resistance, and springs back on
 * release. Pure, so the Flutter twin can share the numbers.
 */
/** How much a pressed bubble grows. */
export declare const GLASS_PRESS_SCALE = 1.06;
/** The farthest (px) a bubble stretches toward a drag, however far the finger goes. */
export declare const GLASS_STRETCH_LIMIT = 12;
/** Fraction of the stretch the bubble's content follows. */
export declare const GLASS_CONTENT_FOLLOW = 0.4;
/** Radius (px) the touch glow starts from; it spreads to `glassGlowRadius` on `SPRINGS.smooth`. */
export declare const GLASS_GLOW_START = 8;
/**
 * The light a held tab bar takes (iOS 26.3, the light tunnel, LENS-MEASURED.md §7): over its whole
 * bubble, and only it, a uniform `lift` (the white laid over it) plus a `halo` as strong again,
 * flat to `core` px from the finger and fading as exp(-(d - core) / `falloff`) beyond. On the 62 pt
 * bar the glass and its icons rise 11 levels, 22 near the finger; the lens over the finger shows
 * the lit glass. It is full ~100 ms after the press and gone ~330 ms after release.
 */
export declare const GLASS_HELD_GLOW: {
    readonly lift: 0.054;
    readonly halo: 0.054;
    readonly core: 58;
    readonly falloff: 31;
};
/** The held glow's halo radius (px): its core plus five falloffs. */
export declare const HELD_GLOW_RADIUS: number;
/** Stops of the held glow's halo over `HELD_GLOW_RADIUS`: `[offset, opacity]`. */
export declare function heldGlowStops(): [number, number][];
/** How far the touch glow under a press spreads over glass `width` px wide. */
export declare function glassGlowRadius(width: number): number;
/** Recover layout from the content transform we last painted, before measuring it again. */
export declare function glassLayoutRect(rect: GlassRect, offset: {
    x: number;
    y: number;
}, contentScale?: number): GlassRect;
/**
 * Insets (px, in the content's own box) that keep a bubble's content inside its glass while the
 * glass is smaller than the content (a bubble springing to a wider layout, or materializing), so
 * the glass reveals the content instead of the content sticking out of it; null when the glass
 * covers it. `layout` is the content's box, `offset` how far it rides with the glass, `glass` the
 * glass drawn this frame (unpressed: a press swells content and glass together).
 */
export declare function glassContentClip(layout: GlassRect, offset: {
    x: number;
    y: number;
}, glass: GlassRect & {
    radius: number;
}): {
    top: number;
    right: number;
    bottom: number;
    left: number;
    radius: number;
} | null;
/** Stretch (px) for a drag of `dx`, `dy` from where the press started: quick at first, then resisting. */
export declare function glassStretch(dx: number, dy: number, limit?: number): {
    x: number;
    y: number;
};
/**
 * The drawn shape of a pressed bubble: scaled around its centre, then lengthened toward the
 * stretch and slightly narrowed across it, so it reads as one soft drop pulled by the finger.
 */
export declare function pressedShape(shape: GlassShape, scale: number, stretchX: number, stretchY: number): GlassShape;
//# sourceMappingURL=press.d.ts.map
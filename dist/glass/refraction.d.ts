import { type GlassShape, type GlassRect } from './geometry.js';
/** Regular uses the quarter-circle bevel in liquid_glass_renderer 1.0.0-dev.2.
 * Gentle and measured retain Feeef's earlier quartic optics. */
export type RefractionProfile = 'regular' | 'gentle' | 'measured';
/** Bezel width (px) of large glass: where the bend fades to nothing. */
export declare const GLASS_BEZEL = 27;
/** Largest shift (px), at the very edge of large glass. */
export declare const GLASS_REFRACTION = 47;
/** Exponent of the bend's fall-off across the bezel. */
export declare const GLASS_BEZEL_POWER = 4;
/** Glass whose shorter side reaches this (px) bends fully; smaller glass scales bezel and shift. */
export declare const GLASS_LARGE_SIDE = 88;
/** How fast smaller glass shrinks its bezel: scale = (side / GLASS_LARGE_SIDE) ^ this. */
export declare const GLASS_SIZE_EXPONENT = 0.78;
/** Bezel and shift scale for glass whose shorter side is `side` px (1 for large glass). */
export declare function refractionScale(side: number): number;
/**
 * Bend at one point from its signed distance `d` (negative inside) and the outward normal
 * (`nx`, `ny`, unit length): a shift toward the inside that is strongest at the edge and fades to
 * zero across the bezel. Returns -1…1 per axis, as a share of the largest shift.
 */
export declare function refractionAt(d: number, nx: number, ny: number, bezel?: number): {
    x: number;
    y: number;
};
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
export declare function gentleRefractionShift(side: number, bezel?: number): number;
export declare function displacementMap(width: number, height: number, clusters: readonly (readonly GlassShape[])[], spacing: number, bezel?: number | undefined, profile?: RefractionProfile): {
    width: number;
    height: number;
    data: Uint8ClampedArray<ArrayBuffer>;
    scale: number;
};
/** Maximum raster work per live map, independent of browser zoom or the host's area. */
export declare const GLASS_LIVE_MAP_PIXELS = 32768;
/**
 * A bounded map for both moving and settled glass. Sampling always uses material coordinates:
 * lowering raster density changes neither the bezel nor the returned displacement scale in CSS
 * pixels. The caller stretches this image to the logical width/height. One density policy for
 * motion and rest avoids a visible change of lens when a gesture finishes.
 */
export declare function liveDisplacementMap(width: number, height: number, clusters: readonly (readonly GlassShape[])[], spacing: number, profile?: RefractionProfile, glintWidth?: number, regularity?: number): {
    width: number;
    height: number;
    data: Uint8ClampedArray<ArrayBuffer>;
    scale: number;
};
/** A control lens's kind: a pill (segmented control, tab bar), a slider thumb or a switch thumb. */
export type LensKind = 'pill' | 'thumb' | 'switch';
/** The lenses that bend by their measured profile (`lensBend`); the pill bends by `LENS_OPTICS`. */
export type ThumbKind = Exclude<LensKind, 'pill'>;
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
export declare const LENS_BEND: {
    readonly thumb: {
        readonly peak: 7.1;
        readonly at: 1;
        readonly reach: 6.5;
        readonly power: 2.2;
        readonly soft: 5;
    };
    readonly switch: {
        readonly rim: 6;
        readonly rimWidth: 0.6;
        readonly peak: 4.3;
        readonly at: 5;
        readonly decay: 10.5;
        readonly radial: 1.5;
        readonly scale: 0.67;
        readonly zoom: {
            readonly x: 0.04;
            readonly y: 0;
        };
    };
};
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
    contentDisplacement: number;
    contentBevel: number;
    backdropBevel: number;
    backdropRingDepth: number;
    backdropRingInset: number;
    backdropRimInset: number;
    backdropEdgeInset: number;
    backdropAberration: number;
    ovalization: number;
    aberration: number;
    aberrationBand: number;
};
export declare const LENS_OPTICS: {
    readonly tab: {
        readonly contentDisplacement: -17.5;
        readonly contentBevel: 11.2;
        readonly backdropBevel: 7.7;
        readonly backdropRingDepth: 4.5;
        readonly backdropRingInset: 1.45;
        readonly backdropRimInset: 2.45;
        readonly backdropEdgeInset: 3.5;
        readonly backdropAberration: 2.1;
        readonly ovalization: 0.5;
        readonly aberration: 2.7;
        readonly aberrationBand: 14;
    };
    readonly segmented: {
        readonly contentDisplacement: -17.5;
        readonly contentBevel: 11.2;
        readonly backdropBevel: 7.7;
        readonly backdropRingDepth: 4.5;
        readonly backdropRingInset: 1.45;
        readonly backdropRimInset: 2.45;
        readonly backdropEdgeInset: 3.5;
        readonly backdropAberration: 2.1;
        readonly ovalization: 0.5;
        readonly aberration: 1.7;
        readonly aberrationBand: 8.8;
    };
};
/** The spectrum's five taps along the split (-1 blue end … 1 red end) and each colour's weight
 * there: a triangle 1.2 wide around its own end (green the middle), normalised. */
export declare const LENS_SPECTRUM: {
    at: number;
    red: number;
    green: number;
    blue: number;
}[];
/**
 * How much (px, a Gaussian's standard deviation) a selection lens smooths what it bends. Chromium's
 * feDisplacementMap samples the nearest pixel where liquid_glass_widgets' shaders sample
 * bilinearly: unsmoothed, a compressed rim shows hard one-pixel steps and the spectrum's taps as
 * separate blocks of colour, where theirs (and iOS's) flow. The content is smoothed only where it
 * folds (its map's blue: the outer few px), so labels stay sharp.
 */
export declare const LENS_SMOOTH = 0.4;
/** How far apart the content spectrum's taps sit, as a share of its split. */
export declare const LENS_CONTENT_SPECTRUM_STEP = 0.85;
/** A spectrum tap: where along the split it samples (-1 … 1) and its weight in each colour. */
export type SpectrumTap = {
    at: number;
    red: number;
    green: number;
    blue: number;
};
/**
 * The backdrop's split, read off iOS 26's held tab bar over 6 pt stripes: across the rim band each
 * stripe shows whole, fringed by a continuous pastel spectrum along the rim, red `backdropAberration`
 * px one way (left along the top, right along the bottom) through yellow and cyan to blue as far
 * the other way, the same at every depth of the band and nothing past its inner contour. Five taps,
 * each colour's weights summing to 1.
 */
export declare const LENS_BACKDROP_SPECTRUM: readonly SpectrumTap[];
/**
 * How far (px, outward) the backdrop warp pulls a sample `d` px inside the lens's rim, so it reads
 * the backdrop `lensBackdropInset(d)` px inside the rim; nothing past the band (`backdropBevel`):
 * a clear inner contour.
 */
export declare function lensBackdropPull(d: number, optics: BackdropRing): number;
type BackdropRing = Pick<LensOptics, 'backdropBevel' | 'backdropRingDepth' | 'backdropRingInset' | 'backdropRimInset' | 'backdropEdgeInset'>;
/**
 * How far inside the rim (px) the band reads at depth `d`, fitted to iOS 26's held tab bar over 6 pt
 * stripes (the left end, every band pixel against the stripes it can read, 2026-12-10): closest to
 * the rim, `backdropRingInset`, at `backdropRingDepth` px in, deeper on either side along a parabola
 * to `backdropRimInset` at the rim and `backdropEdgeInset` at the band's inner edge. Read twice
 * across the band, that ring makes a stripe near the end loop and the others cross as crescents.
 */
export declare function lensBackdropInset(d: number, optics: BackdropRing): number;
/** The content warp's profile: the backdrop's dome eased by a small regulariser at the rim (UIKit's
 * rasterised SDF height map), so glyphs folding there are never crushed to a line. */
export declare function lensContentProfile(d: number, bevel: number): number;
/** A lens map (see `displacementMap` for the encoding): red/green = the shift as a share of
 * `scale / 2`, alpha = where it applies. */
export type LensMap = {
    width: number;
    height: number;
    data: Uint8ClampedArray;
    scale: number;
};
/**
 * The maps of a selection lens `width` × `height` px with corners `radius` (its own box, at 0, 0),
 * at full lift, for `optics` (`LENS_OPTICS`): `backdrop` and `content` hold each warp's shift (the
 * backdrop's kept 1 px inside the capsule grown by `margin`, the px the map's box reaches past the
 * lens on every side; alpha the lens, the content's also clear over its outer
 * 0.65 → 2 px), `spectrum` the split's direction times how much of it shows (unit at the rim, scale 2:
 * a filter scales it by the split and the tap). Every shift is linear in the lift, so an owner eases
 * a lens in by scaling `scale`.
 */
export declare function lensWarpMaps(width: number, height: number, radius: number, optics: LensOptics, margin?: number): {
    backdrop: LensMap;
    content: LensMap;
    spectrum: LensMap;
    backdropSpectrum: LensMap;
};
/**
 * How much (px, a Gaussian's standard deviation) the backdrop warp's field is smoothed across the
 * lens: enough to round the corners' steps, little enough to keep the band's rings crisp.
 */
export declare const LENS_BACKDROP_SMOOTH = 0.3;
/**
 * How far (px) past its edge a selection lens reads what lies behind it: its rim pulls from just
 * outside (the split's copies along the rim), and a backdrop filter only reads behind its own box, so the
 * glass element grows by this much on every side and its map cuts the capsule back out.
 */
export declare const LENS_BACKDROP_REACH = 4;
/**
 * The held lens's rim band, blurred: what it pulls in is blurred by `blur` px (a Gaussian's standard
 * deviation) at the rim, fading to sharp `depth` px in, as iOS's band reads a touch soft, and only
 * there: what lies under the glass (a tab's icon and badge) stays crisp
 * (owner, 2026-12-10). The backdrop map's blue carries it.
 */
export declare const LENS_BAND_SOFT: {
    readonly blur: 0.3;
    readonly depth: 5;
};
/**
 * Colour split along a switch lens's rim (iOS 26.2, the light tunnel, LENS-MEASURED.md §7):
 * red shows the backdrop shifted one way along the outline and blue the other (along a held
 * segment's top band red lands right of green and blue left; flipped along the bottom), `px` at the
 * rim, fading as `exp(-(d / depth)²)` with depth `d`, so it is gone about 6 px in. Both grow with the
 * lens's shorter side over `size` (a 74 px tab lens splits about 3× a 43 px segment lens at 3 px).
 * iOS splits a continuous spectrum (red, orange, yellow … blue); three channels would show hard
 * primaries, so the bent copy is blurred by `soft` px where it splits and they mix into a rainbow.
 */
export declare const LENS_DISPERSION: {
    readonly px: 1.9;
    readonly depth: 4;
    readonly size: 43.3;
    readonly soft: 1.2;
};
/** How far (px) red (or, the other way, blue) shifts along the rim at depth `d` px inside a lens
 * whose shorter side is `minor` px. */
export declare function lensSplit(d: number, minor: number): number;
/**
 * The slider thumb's soft edge: iOS 26.2 blurs the band it bends (fringe contrast 0.45 of the middle
 * at its rim, back to full about 5 px in). A blur of `blur` px (standard deviation) mixed in by the
 * map's blue channel, `1 - d / soft`.
 */
export declare const LENS_SOFT: {
    readonly blur: 2;
};
/** Raster work allowed for one lens map: up to 3 samples per px on a control lens. */
export declare const LENS_MAP_PIXELS = 65536;
/** The bend (px, positive inward) of a thumb at depth `d` px inside its outline. */
export declare function lensBend(kind: ThumbKind, d: number): number;
/**
 * The map of a control's lens (lens-layer.ts): one `shape` (its own box, at 0, 0) bending by
 * `lensBend` along its outline's normal, leaning away from the centre (a switch also zooms out).
 * Same encoding as `displacementMap` (red/green = shift as a share of `scale / 2`, alpha = the
 * shape, blue = how much of the softened copy shows: the thumb's `LENS_SOFT` band), sampled at most
 * `LENS_MAP_PIXELS`. The bend is linear in `scale`, so an owner eases a lens in by scaling `scale`.
 * `split` (1 red, -1 blue) adds that colour's shift along the rim (`lensSplit`; not on a thumb), and
 * its blue is then the split's share of its rim value (where lens-layer softens the colour).
 */
export declare function lensDisplacementMap(shape: GlassShape, kind: ThumbKind, split?: -1 | 0 | 1): {
    width: number;
    height: number;
    data: Uint8ClampedArray<ArrayBuffer>;
    scale: number;
};
/**
 * Encode an RGBA map without canvas readback or synchronous PNG compression. A top-down 32-bit
 * BITMAPV4HEADER carries explicit RGB/alpha masks, preserving the map's anti-aliased coverage in
 * Chromium and Firefox. The byte order is BGRA; the input remains unchanged.
 */
export declare function rgbaBmpBytes(width: number, height: number, rgba: Uint8ClampedArray | Uint8Array): Uint8Array<ArrayBuffer>;
/** Inline transport for engines that synchronously sample the map as a backdrop filter. */
export declare function rgbaBmpDataUrl(width: number, height: number, rgba: Uint8ClampedArray | Uint8Array): string;
/**
 * True where SVG filters work as a backdrop filter (Chromium). Elsewhere `backdrop-filter: url()`
 * is ignored or breaks the blur, so the canvas renderer keeps CSS glass.
 */
export declare function supportsRefraction(): boolean;
/** Firefox can refract an explicitly supplied live element image with a regular SVG filter. */
export declare function supportsElementRefraction(): boolean;
/**
 * What glass can do in this browser, for apps that show or log it (a settings screen, telemetry):
 * `refraction` = SVG backdrop filters bend the backdrop (Chromium), `elementRefraction` = a
 * supplied `backdropSource` can be bent (Firefox), `backdropBlur` = `backdrop-filter` blurs.
 * The kit already uses these checks itself; profiles never need a per-browser variant.
 */
export declare function glassCapabilities(): {
    refraction: boolean;
    elementRefraction: boolean;
    backdropBlur: boolean;
};
/** Place a live background image in a glass piece, with both boxes in material coordinates. */
export declare function elementImagePlacement(source: GlassRect, piece: GlassRect): {
    width: number;
    height: number;
    x: number;
    y: number;
};
export {};
//# sourceMappingURL=refraction.d.ts.map
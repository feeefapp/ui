export type MediaSize = {
    width: number;
    height: number;
};
export type MediaRect = {
    x: number;
    y: number;
    width: number;
    height: number;
};
/** A zoom about the view's centre: `scale`, then moved by `x`, `y`. */
export type MediaZoom = {
    scale: number;
    x: number;
    y: number;
};
export declare const MEDIA_GAP = 20;
export declare const MEDIA_MAX_ZOOM = 5;
export declare const MEDIA_TAP_ZOOM = 2.5;
export declare const NO_ZOOM: MediaZoom;
/** The largest box of `size`'s shape in `view`, centred; the whole view when the shape is unknown. */
export declare function fittedRect(size: MediaSize | null | undefined, view: MediaSize): MediaRect;
/** How far a pull is to closing, 0 to 1. */
export declare const pulledBy: (y: number, viewHeight: number) => number;
/** What the pull leaves of the black behind the media. */
export declare const backdropOf: (pulled: number) => number;
/** `rect` as the pull holds it: moved down (or up), and smaller the further it is. */
export declare function pulledRect(rect: MediaRect, y: number, viewHeight: number): MediaRect;
export declare function scaledRect(rect: MediaRect, scale: number): MediaRect;
export declare const mixRect: (from: MediaRect, to: MediaRect, t: number) => MediaRect;
/** A release closes when the pull is heading far enough, and not on its way back. */
export declare const pullCloses: (y: number, velocity: number) => boolean;
/** -1 previous, 0 stay, 1 next, for a swipe that moved `dx` px at `velocity` px/s. `rtl` puts the next one on the left. */
export declare function swipeStep(dx: number, velocity: number, width: number, rtl: boolean): -1 | 0 | 1;
/** Keeps the zoomed view covered. */
export declare function clampZoom({ scale, x, y }: MediaZoom, view: MediaSize): MediaZoom;
/** Zooms to `scale` keeping what is under (`px`, `py`, measured from the view's centre) where it is. */
export declare function zoomAt(zoom: MediaZoom, scale: number, px: number, py: number, view: MediaSize): MediaZoom;
/** Where `rect` shows once the view is zoomed. */
export declare function zoomedRect(rect: MediaRect, zoom: MediaZoom, view: MediaSize): MediaRect;
/**
 * How a box laid out at `content` size shows as `rect` with corners of `radius`: scaled to cover it and clipped to it,
 * so a thumbnail's crop opens up as it grows. For an element with `transform-origin: 0 0` at the view's start corner.
 */
export declare function coverStyle(content: MediaSize, rect: MediaRect, radius: number): {
    transform: string;
    clipPath: string;
};
//# sourceMappingURL=media-viewer-model.d.ts.map
import type { MediaZoom } from './media-viewer-model.js';
type Point = {
    x: number;
    y: number;
};
export type MediaGestureHandlers = {
    zoom: MediaZoom;
    disabled: boolean;
    /** Whether there is another item to swipe to. */
    swipes: boolean;
    pinch: (start: MediaZoom, scale: number, at: Point, moved: Point) => void;
    pan: (start: MediaZoom, dx: number, dy: number) => void;
    swipe: (dx: number) => void;
    swiped: (dx: number, velocity: number) => void;
    pull: (dy: number) => void;
    pulled: (dy: number, velocity: number) => void;
    tap: () => void;
    doubleTap: (at: Point) => void;
    wheel: (factor: number, at: Point) => void;
};
export declare function attachMediaGestures(element: HTMLElement, handlers: () => MediaGestureHandlers): () => void;
export {};
//# sourceMappingURL=media-gestures.d.ts.map
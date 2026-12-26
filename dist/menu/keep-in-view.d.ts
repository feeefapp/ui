import { type PlacementRect } from './placement.js';
/**
 * Where a floating panel may be, in client coordinates: the part of the page the reader sees (the
 * visual viewport, above the on-screen keyboard and where iOS panned to), cut to `boundary`.
 */
export declare function visibleBounds(boundary?: Element | null): PlacementRect;
/**
 * Keeps a Radix popper content (`element`) on screen. Radix only flips a panel or slides it along its
 * trigger, so one whose trigger is under the on-screen keyboard went under it too. This slides the
 * placed panel the rest of the way, and gives its CSS the room there is: `--lab-float-height` and
 * `--lab-float-width`. A panel that `cover`s its trigger may use the whole height; one beside it keeps
 * to its side while that has `FLOAT_MIN_ROOM`.
 */
export declare function useKeepInView(element: HTMLElement | null, boundary: Element | null | undefined, cover?: boolean): void;
//# sourceMappingURL=keep-in-view.d.ts.map
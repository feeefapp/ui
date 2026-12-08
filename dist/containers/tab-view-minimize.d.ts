/**
 * The tab bar's minimize morph as pure geometry (twin: flutter/lib/containers/tab_view_minimize.dart).
 * One progress value runs from 0 (the full bar, the accessory above it) to 1 (the selected tab as a
 * round bubble at the leading edge, the search bubble, if any, a round bubble at the trailing edge,
 * the accessory filling the row between them). Scrolling moves the progress; every frame places the
 * pieces between the boxes measured at rest.
 */
export type MinimizeBox = {
    x: number;
    y: number;
    width: number;
    height: number;
};
/** Boxes measured with the bar full, in the chrome's coordinates. */
export type MinimizeBoxes = {
    chrome: MinimizeBox;
    bar: MinimizeBox;
    /** The tabs' resting width: held while minimizing, the bar clips them. */
    track: number;
    /** The selected tab. */
    option: MinimizeBox;
    /** How far the selected tab's icon is from the tab's centre (it moves there as the label goes). */
    icon: {
        dx: number;
        dy: number;
    };
    accessory: MinimizeBox | null;
    /** The search bubble (a tab with the search role, beside the bar). */
    search: MinimizeBox | null;
    /** Space between the accessory and the bar. */
    gap: number;
    rtl: boolean;
};
export type MinimizeFrame = {
    bar: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    accessory: {
        x: number;
        y: number;
        width: number;
    } | null;
    /** The search bubble: it shrinks to a circle as small as the bar's, at the trailing edge. */
    search: {
        x: number;
        y: number;
        width: number;
        height: number;
    } | null;
    /** Moves the tabs so the selected one ends centred in the round bubble. */
    trackShift: {
        x: number;
        y: number;
    };
    /** Moves the selected icon to the centre of its tab. */
    icon: {
        dx: number;
        dy: number;
    };
};
/** Scroll distance (px) that takes the bar from full to minimized. */
export declare const MINIMIZE_DISTANCE = 56;
/** Scrolling back up restores it over a shorter distance, so the bar returns readily. */
export declare const RESTORE_DISTANCE = 40;
/** The minimized bubble's diameter (iOS 27: a 40pt tab in a 48pt glass circle), centred on the
 * line the full bar sat on. */
export declare const MINIMIZED_SIZE = 48;
/** Within this distance of the top the bar can't be more minimized than the scroll position allows. */
export declare const MINIMIZE_TOP = 24;
/** The progress after the content scrolled by `delta` px to `top`. */
export declare function minimizeProgress(progress: number, delta: number, top: number): number;
/** Where the pieces sit at progress `t`. */
export declare function minimizeGeometry(at: MinimizeBoxes, t: number): MinimizeFrame;
/** The compact bar's height: the 62pt bar scaled by 52/62, so its 28pt glyphs ink about 23pt. */
export declare const COMPACT_HEIGHT = 52;
/** Scroll run (px) down that compacts the bar. */
export declare const COMPACT_TRIGGER = 20;
/** Scroll run (px) up that restores it: shorter, so the bar comes back readily. */
export declare const RESTORE_TRIGGER = 10;
/** The scroll state compacting keeps: the end the bar is heading to and the run in one direction. */
export type CompactScroll = {
    target: 0 | 1;
    run: number;
};
/** The state after the content scrolled by `delta` px to `top`. */
export declare function compactScroll(state: CompactScroll, delta: number, top: number): CompactScroll;
export type CompactFrame = {
    bar: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    /** The accessory moves down with the bar's top edge; its width stays its own. */
    accessory: {
        x: number;
        y: number;
        width: number;
    } | null;
    search: {
        x: number;
        y: number;
        width: number;
        height: number;
    } | null;
    /** The tabs' scale (1 at rest), from their top-left corner: the bar's box scales by it too. */
    scale: number;
    /** Moves every icon (in the tabs' own pixels) to the middle of its tab as the labels fade. */
    icon: {
        dx: number;
        dy: number;
    };
};
/** Where the pieces sit at compact progress `t`: the bar and the search bubble scale about their
 * bottom edge and the row stays centred. */
export declare function compactGeometry(at: MinimizeBoxes, t: number): CompactFrame;
//# sourceMappingURL=tab-view-minimize.d.ts.map
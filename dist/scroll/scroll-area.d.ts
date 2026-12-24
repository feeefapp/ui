import { type ReactNode, type HTMLAttributes, type RefObject } from 'react';
import { type RefreshController } from './pull-refresh.js';
import './scroll.css';
export type ScrollAreaProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
    /** The scrolling content. */
    children: ReactNode;
    /** Chrome floating over the top edge (toolbar, filter bar). Its height is reserved as top padding. */
    top?: ReactNode;
    /** Chrome floating over the bottom edge (usually a Dock). Its height is reserved as bottom padding. */
    bottom?: ReactNode;
    /** Accessible name of the scroll region. */
    label: string;
    /** Space in px between a float and the area's edges; also added above and below it in the reservation. Default: the shell gap G (`--lab-shell-gap`, 8). */
    edgeGap?: number;
    /** Space in px between a float and the area's sides, when it differs from `edgeGap` (a scaffold's app bar uses `--lab-toolbar-inset`). */
    sideGap?: number;
    /** Content padding in px: inline sides, and top/bottom when no float is present. Default: the shell gap G (`--lab-shell-gap`, 8); cards bring their own inner padding. */
    contentPadding?: number;
    /** Paints the dithered edge washes that fade content under the floats. */
    gradient?: boolean;
    /** The children fill the area, under its floats, and bring the scroll area that reserves them. */
    bleed?: boolean;
    /** Top wash height in px. Defaults to the top float's height plus two edge gaps, at least 100. */
    topFadeHeight?: number;
    /** Bottom wash height in px. Defaults to the bottom float's height plus two edge gaps, at least 140. */
    bottomFadeHeight?: number;
    /** Attributes/events for the actual scroll viewport; the forwarded ref points here too. */
    viewportProps?: HTMLAttributes<HTMLDivElement>;
    /**
     * Turns on pull to refresh: on a touch screen, pulling down at the top past the threshold runs
     * it, and the content stays open over a loader until the promise settles. A mouse never pulls,
     * so also offer a Refresh button (`refreshController`).
     */
    onRefresh?: () => Promise<unknown>;
    /** Runs `onRefresh` from code with the same loader and announcements, for a Refresh button. */
    refreshController?: RefreshController;
};
/** Registers a scrolling element with the container that coupled its scroll; returns the release. */
export type ScrollClaim = (scroller: HTMLElement) => () => void;
/**
 * Hands a container's scroll to the content: a `Sheet` with `ownScroll` provides it, and the
 * outermost scroller below that claims it (every `ScrollArea` does; other scrolling elements call
 * `useScrollAreaPrimary`), so a drag over the content grows the sheet before it scrolls. The twin
 * of Flutter's `ScrollAreaPrimary`.
 */
export declare const ScrollAreaPrimary: import("react").Context<ScrollClaim | null>;
export declare const NO_INSET: {
    top: number;
    bottom: number;
};
/**
 * What a container floats over content that fills it (a `Sheet` with `bleed`: its header and dock),
 * in px. The next `ScrollArea` below reserves it, over its own floats; what opens from there (a menu,
 * another sheet) starts at none again. The twin of Flutter's `ScrollOverlayInset`.
 */
export declare const ScrollOverlayInset: import("react").Context<{
    top: number;
    bottom: number;
}>;
/**
 * Offers the element in `ref` as the scroll of the container above that hands one down
 * (`ScrollAreaPrimary`): `ScrollArea` calls it for its viewport; call it for any other element
 * that scrolls vertically on its own. The outermost claimant wins.
 */
export declare function useScrollAreaPrimary(ref: RefObject<HTMLElement | null>): void;
/**
 * Full-bleed scroll viewport with local floating chrome, measured spacers and edge washes. Fills its
 * parent, which must have a bounded height. The forwarded ref points at the scrolling element.
 */
export declare const ScrollArea: import("react").ForwardRefExoticComponent<Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    /** The scrolling content. */
    children: ReactNode;
    /** Chrome floating over the top edge (toolbar, filter bar). Its height is reserved as top padding. */
    top?: ReactNode;
    /** Chrome floating over the bottom edge (usually a Dock). Its height is reserved as bottom padding. */
    bottom?: ReactNode;
    /** Accessible name of the scroll region. */
    label: string;
    /** Space in px between a float and the area's edges; also added above and below it in the reservation. Default: the shell gap G (`--lab-shell-gap`, 8). */
    edgeGap?: number;
    /** Space in px between a float and the area's sides, when it differs from `edgeGap` (a scaffold's app bar uses `--lab-toolbar-inset`). */
    sideGap?: number;
    /** Content padding in px: inline sides, and top/bottom when no float is present. Default: the shell gap G (`--lab-shell-gap`, 8); cards bring their own inner padding. */
    contentPadding?: number;
    /** Paints the dithered edge washes that fade content under the floats. */
    gradient?: boolean;
    /** The children fill the area, under its floats, and bring the scroll area that reserves them. */
    bleed?: boolean;
    /** Top wash height in px. Defaults to the top float's height plus two edge gaps, at least 100. */
    topFadeHeight?: number;
    /** Bottom wash height in px. Defaults to the bottom float's height plus two edge gaps, at least 140. */
    bottomFadeHeight?: number;
    /** Attributes/events for the actual scroll viewport; the forwarded ref points here too. */
    viewportProps?: HTMLAttributes<HTMLDivElement>;
    /**
     * Turns on pull to refresh: on a touch screen, pulling down at the top past the threshold runs
     * it, and the content stays open over a loader until the promise settles. A mouse never pulls,
     * so also offer a Refresh button (`refreshController`).
     */
    onRefresh?: () => Promise<unknown>;
    /** Runs `onRefresh` from code with the same loader and announcements, for a Refresh button. */
    refreshController?: RefreshController;
} & import("react").RefAttributes<HTMLDivElement>>;
//# sourceMappingURL=scroll-area.d.ts.map
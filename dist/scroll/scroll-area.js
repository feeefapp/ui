'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, forwardRef, useContext, useMemo, useRef, useLayoutEffect, useState, useImperativeHandle, } from 'react';
import { cn } from '../utils.js';
import { GlassBar } from '../glass/container.js';
import { ScrollGradientOverlay } from './gradient-overlay.js';
import { scrollContentReserve } from './metrics.js';
import { useShellGap } from './shell-gap.js';
import { PullRefreshIndicator, usePullToRefresh } from './pull-refresh.js';
import './scroll.css';
/**
 * Hands a container's scroll to the content: a `Sheet` with `ownScroll` provides it, and the
 * outermost scroller below that claims it (every `ScrollArea` does; other scrolling elements call
 * `useScrollAreaPrimary`), so a drag over the content grows the sheet before it scrolls. The twin
 * of Flutter's `ScrollAreaPrimary`.
 */
export const ScrollAreaPrimary = createContext(null);
export const NO_INSET = { top: 0, bottom: 0 };
/**
 * What a container floats over content that fills it (a `Sheet` with `bleed`: its header and dock),
 * in px. The next `ScrollArea` below reserves it, over its own floats; what opens from there (a menu,
 * another sheet) starts at none again. The twin of Flutter's `ScrollOverlayInset`.
 */
export const ScrollOverlayInset = createContext(NO_INSET);
/**
 * Offers the element in `ref` as the scroll of the container above that hands one down
 * (`ScrollAreaPrimary`): `ScrollArea` calls it for its viewport; call it for any other element
 * that scrolls vertically on its own. The outermost claimant wins.
 */
export function useScrollAreaPrimary(ref) {
    const claim = useContext(ScrollAreaPrimary);
    useLayoutEffect(() => {
        const el = ref.current;
        if (claim && el)
            return claim(el);
    }, [claim, ref]);
}
/**
 * Full-bleed scroll viewport with local floating chrome, measured spacers and edge washes. Fills its
 * parent, which must have a bounded height. The forwarded ref points at the scrolling element.
 */
export const ScrollArea = forwardRef(function ScrollArea({ children, top, bottom, label, edgeGap: edgeGapProp, sideGap, contentPadding: contentPaddingProp, gradient = true, bleed = false, topFadeHeight, bottomFadeHeight, viewportProps, onRefresh, refreshController, className, style, ...props }, ref) {
    const root = useRef(null);
    const viewport = useRef(null);
    const shellGap = useShellGap(root);
    const edgeGap = edgeGapProp ?? shellGap, contentPadding = contentPaddingProp ?? shellGap;
    const over = useContext(ScrollOverlayInset);
    const topRef = useRef(null), bottomRef = useRef(null);
    const [heights, setHeights] = useState({ top: 0, bottom: 0 });
    useImperativeHandle(ref, () => viewport.current, []);
    const refresh = usePullToRefresh(viewport, onRefresh, refreshController);
    useScrollAreaPrimary(viewport);
    useLayoutEffect(() => {
        const measure = () => {
            const next = {
                top: topRef.current?.offsetHeight ?? 0,
                bottom: bottomRef.current?.offsetHeight ?? 0,
            };
            setHeights((previous) => previous.top === next.top && previous.bottom === next.bottom ? previous : next);
        };
        const resize = new ResizeObserver(measure);
        if (topRef.current)
            resize.observe(topRef.current);
        if (bottomRef.current)
            resize.observe(bottomRef.current);
        measure();
        return () => resize.disconnect();
    }, [Boolean(top), Boolean(bottom)]);
    const reserve = (height) => scrollContentReserve(height, edgeGap, bleed ? 0 : contentPadding);
    const topReserve = reserve(heights.top), bottomReserve = reserve(heights.bottom);
    const inset = useMemo(() => (bleed ? { top: topReserve, bottom: bottomReserve } : NO_INSET), [bleed, topReserve, bottomReserve]);
    return (_jsxs("div", { ...props, ref: root, className: cn('lab-scroll-area', className), "data-bottom": bottom ? '' : undefined, "data-bleed": bleed ? '' : undefined, style: {
            ...style,
            '--lab-scroll-gap': `${Math.max(0, edgeGap)}px`,
            ...(sideGap === undefined ? {} : { '--lab-scroll-side-gap': `${Math.max(0, sideGap)}px` }),
            '--lab-scroll-padding': `${Math.max(0, contentPadding)}px`,
            '--lab-scroll-over-top': `${over.top}px`,
            '--lab-scroll-over-bottom': `${over.bottom}px`,
            '--lab-scroll-top-reserve': `${topReserve + over.top}px`,
            '--lab-scroll-bottom-reserve': `${bottomReserve + over.bottom}px`,
        }, children: [top && (_jsx("div", { ref: topRef, className: "lab-scroll-float lab-scroll-float--top", children: _jsx(ScrollOverlayInset.Provider, { value: NO_INSET, children: _jsx(GlassBar, { children: top }) }) })), _jsx("div", { ...viewportProps, ref: viewport, className: cn('lab-scroll-viewport', viewportProps?.className), role: viewportProps?.role ?? 'region', "aria-label": viewportProps?.['aria-label'] ?? label, tabIndex: viewportProps?.tabIndex ?? 0, children: _jsx("div", { className: "lab-scroll-content", children: _jsx(ScrollOverlayInset.Provider, { value: inset, children: children }) }) }), gradient && !bleed && (_jsx(ScrollGradientOverlay, { viewport: viewport, topHeight: (topFadeHeight ?? Math.max(100, heights.top + edgeGap * 2)) + over.top, bottomHeight: (bottomFadeHeight ?? Math.max(140, heights.bottom + edgeGap * 2)) + over.bottom })), onRefresh && _jsx(PullRefreshIndicator, { pull: refresh.pull, state: refresh.state }), bottom && (_jsx("div", { ref: bottomRef, className: "lab-scroll-float lab-scroll-float--bottom", children: _jsx(ScrollOverlayInset.Provider, { value: NO_INSET, children: _jsx(GlassBar, { children: bottom }) }) }))] }));
});
//# sourceMappingURL=scroll-area.js.map
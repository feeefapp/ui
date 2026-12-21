'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { GlassScope } from '../glass/container.js';
import { PresentationCloseBubble } from '../presentation/header.js';
import { cn } from '../utils.js';
/** Narrower than this (px), a title squeezed by the bar's other groups leaves instead of showing a
 * sliver: its glass flows into the neighbouring bubble. Flutter: `appBarTitleMinWidth`. */
export const APP_BAR_TITLE_MIN_WIDTH = 64;
/** Transparent bar for the content panel's `appBar` slot; put controls in ToolbarGroups. At the top of a
 * Sheet or Modal with no title it also takes that presentation's close bubble (`PresentationCloseBubble`). A title
 * squeezed below `APP_BAR_TITLE_MIN_WIDTH` hides until there is room again. */
export function ScaffoldAppBar({ leading, children, trailing, className }) {
    const title = React.useRef(null);
    const [squeezed, setSqueezed] = React.useState(false);
    React.useLayoutEffect(() => {
        const slot = title.current;
        if (!slot || typeof ResizeObserver === 'undefined')
            return;
        // The slot keeps its flex size while hidden (visibility only), so this never flips back.
        const truncated = (node) => node.scrollWidth > node.clientWidth + 1;
        const check = () => setSqueezed(slot.clientWidth < APP_BAR_TITLE_MIN_WIDTH && (truncated(slot) || [...slot.querySelectorAll('*')].some(truncated)));
        check();
        const observer = new ResizeObserver(check);
        observer.observe(slot);
        for (const child of slot.children)
            observer.observe(child);
        const mutations = new MutationObserver(() => {
            for (const child of slot.children)
                observer.observe(child);
            check();
        });
        mutations.observe(slot, { childList: true });
        return () => {
            observer.disconnect();
            mutations.disconnect();
        };
    }, []);
    return (_jsxs(GlassScope, { as: "header", className: cn('lab-workspace-app-bar', className), children: [_jsx("div", { className: "lab-workspace-app-leading", children: leading }), _jsx("div", { ref: title, className: "lab-workspace-app-title", "data-squeezed": squeezed || undefined, "data-glass-hidden": squeezed ? '' : undefined, children: children }), _jsxs("div", { className: "lab-workspace-app-trailing", children: [trailing, _jsx(PresentationCloseBubble, {})] })] }));
}
/** Three-column bar for the `topSide` slot: start, centered brand, end. */
export function ScaffoldTopBar({ leading, children, trailing, className }) {
    return (_jsxs(GlassScope, { as: "header", className: cn('lab-workspace-top-bar', className), children: [_jsx("div", { children: leading }), _jsx("div", { className: "lab-workspace-top-brand", children: children }), _jsx("div", { children: trailing })] }));
}
//# sourceMappingURL=scaffold-bars.js.map
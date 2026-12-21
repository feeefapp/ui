'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { ResizeDivider } from '../containers/resize-divider.js';
import { createResizeDrag } from '../containers/resize-drag.js';
import { SidebarGlass } from './scaffold-side-surface.js';
const WIDTH = '--lab-workspace-end-width';
/**
 * The end-edge panel: the sidebar's glass, with a grip on its start edge. While dragged only the
 * scaffold's width variable changes; React learns the width once, at release.
 */
export function ScaffoldEndSide({ shell, open, glass, label, resizeLabel, resizable, width, min, max, reset, onWidthChange, children, }) {
    const drag = React.useRef(null);
    const clamp = (value) => Math.round(Math.max(min, Math.min(max, value)));
    const finish = (cancelled) => {
        drag.current?.finish(cancelled);
        drag.current = null;
    };
    React.useEffect(() => () => finish(true), []);
    const start = () => {
        finish(true);
        const host = shell.current;
        const paint = (value) => host.style.setProperty(WIDTH, `${clamp(value)}px`);
        host.setAttribute('data-end-resizing', '');
        drag.current = createResizeDrag({
            paint,
            restore: () => {
                paint(width);
                host.removeAttribute('data-end-resizing');
            },
            commit: (value) => onWidthChange(clamp(value)),
        });
        return width;
    };
    return (_jsxs("div", { className: "lab-workspace-end-boundary", "data-open": open || undefined, "aria-hidden": !open || undefined, inert: !open || undefined, children: [glass && _jsx(SidebarGlass, {}), _jsx("div", { className: "lab-workspace-end-content", role: "complementary", "aria-label": label, children: children }), _jsx(ResizeDivider, { className: "lab-workspace-end-divider", reverse: true, label: resizeLabel, value: Math.round(width), min: min, max: max, reset: reset, enabled: resizable && open, onChange: (value) => onWidthChange(clamp(value)), onDragStart: start, onDragMove: (value) => drag.current?.move(value), onDragEnd: ({ cancelled }) => finish(cancelled) })] }));
}
//# sourceMappingURL=scaffold-end-side.js.map
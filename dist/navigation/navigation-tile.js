'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { F7ChevronUpChevronDown } from '../icons/index.js';
import { Tooltip } from '../primitives/tooltip.js';
import { cn } from '../utils.js';
import { useNavigationScope } from './navigation-context.js';
import { usePageSide } from './navigation-row.js';
import './navigation-tile.css';
/**
 * The card at the foot of a sidebar that says which store, project or workspace this is, and opens
 * the others: put it in a `DropdownMenu.Trigger asChild`. It follows its `Scaffold` like the rows do.
 */
export const NavigationTile = React.forwardRef(function NavigationTile({ label, detail, icon, size = 'regular', active, className, ...props }, ref) {
    const { rail } = useNavigationScope();
    const side = usePageSide();
    return (_jsx(Tooltip, { text: rail ? label : undefined, side: side, children: _jsxs("button", { type: "button", "aria-label": rail ? label : undefined, ...props, ref: ref, className: cn('lab-navigation-tile', className), "data-size": size, "data-rail": rail || undefined, "data-active": active || undefined, children: [icon, !rail && (_jsxs(_Fragment, { children: [_jsx(NavigationCopy, { label: label, detail: detail }), _jsx(F7ChevronUpChevronDown, { className: "lab-navigation-tile-chevron", size: 16, "aria-hidden": "true" })] }))] }) }));
});
/** Two lines that cut off at the end. Each keeps its own direction: names and ids mix scripts. */
export function NavigationCopy({ label, detail }) {
    return (_jsxs("span", { className: "lab-navigation-copy", children: [_jsx("strong", { children: _jsx("bdi", { children: label }) }), detail != null && (_jsx("small", { children: _jsx("bdi", { children: detail }) }))] }));
}
//# sourceMappingURL=navigation-tile.js.map
'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { useI18n } from '../i18n.js';
import { Button } from '../primitives/button.js';
import { SquareSlot } from '../primitives/square-slot.js';
import { Tooltip } from '../primitives/tooltip.js';
import { cn } from '../utils.js';
import { useNavigationScope } from './navigation-context.js';
import './navigation.css';
/** The side of a sidebar row that faces the page. */
export const usePageSide = () => (useI18n().dir === 'rtl' ? 'left' : 'right');
/**
 * What every sidebar row is made of: a ghost toolbar Button holding an icon square, the label and a
 * trailing square. In the rail only the icon stays (the label's first letter without one), and the
 * label moves to a tooltip.
 */
export const NavigationRow = React.forwardRef(function NavigationRow({ label, icon, trailing, rail, link, className, ...props }, ref) {
    const { nested } = useNavigationScope();
    const side = usePageSide();
    const mark = icon ?? (rail ? Array.from(label)[0] : null);
    const content = (_jsxs(_Fragment, { children: [mark != null && _jsx(SquareSlot, { "aria-hidden": "true", children: mark }), _jsxs("span", { className: rail ? 'lab-sr-only' : 'lab-control-label', children: [label, rail && trailing != null && _jsxs(_Fragment, { children: [" ", trailing] })] }), !rail && trailing != null && _jsx(SquareSlot, { children: trailing })] }));
    const row = (_jsx(Button, { ...props, ref: ref, asChild: Boolean(link), variant: "ghost", appearance: "toolbar", controlSize: nested ? 'small' : 'regular', className: cn('lab-navigation-item', className), "data-compact": rail, children: link ? React.cloneElement(link, undefined, content) : content }));
    // Only the rail needs a tooltip, so a full row works without a TooltipProvider.
    return rail ? (_jsx(Tooltip, { text: label, side: side, children: row })) : (row);
});
//# sourceMappingURL=navigation-row.js.map
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { cn } from '../utils.js';
import './empty-state.css';
/**
 * A centred message for a list or panel with nothing to show: an icon, a title, a sentence and the
 * next step. Use it for first-run, filtered-out and failed-to-load states; always offer an action
 * when there is one.
 */
export const EmptyState = React.forwardRef(function EmptyState({ icon, title, description, action, size = 'regular', className, ...props }, ref) {
    return (_jsxs("div", { ...props, ref: ref, className: cn('lab-empty-state', className), "data-size": size, children: [icon != null && _jsx("span", { className: "lab-empty-state-icon", "aria-hidden": "true", children: icon }), _jsx("div", { className: "lab-empty-state-title", children: title }), description != null && _jsx("p", { className: "lab-empty-state-description", children: description }), action != null && _jsx("div", { className: "lab-empty-state-action", children: action })] }));
});
//# sourceMappingURL=empty-state.js.map
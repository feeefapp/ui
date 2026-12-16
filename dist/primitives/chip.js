'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { cn } from '../utils.js';
import './chip.css';
/**
 * A compact capsule for a status, a tag or a small action in a dense row (an order's status, its
 * tags, "+ Tag"): the control-small height, a 12px medium label and an optional leading mark. With no
 * `label` it is a square icon chip. The Flutter twin is `Chip`.
 */
export const Chip = React.forwardRef(function Chip({ variant = 'outlined', color, leading, label, onPressed, ariaLabel, className, style, ...props }, ref) {
    const content = (_jsxs(_Fragment, { children: [leading != null && _jsx("span", { className: "lab-chip-leading", "aria-hidden": "true", children: leading }), label != null && _jsx("span", { className: "lab-chip-label", children: label })] }));
    const common = {
        ...props,
        className: cn('lab-chip', className),
        'data-variant': variant,
        'data-icon-only': label == null ? '' : undefined,
        'data-leading': leading != null ? '' : undefined,
        'aria-label': ariaLabel,
        style: { ...style, ...(color ? { '--chip-accent': color, '--chip-accent-edge': color } : null) },
    };
    return onPressed ? (_jsx("button", { ...common, ref: ref, type: "button", onClick: onPressed, children: content })) : (_jsx("span", { ...common, ref: ref, children: content }));
});
//# sourceMappingURL=chip.js.map
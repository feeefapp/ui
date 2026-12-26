'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import * as Popover from '@radix-ui/react-popover';
import { F7ChevronDown } from '../icons/index.js';
import { useFloatingBoundary } from '../menu/boundary.js';
import { PopoverSurface } from '../primitives/popover-surface.js';
import { NavigationScopeProvider, useNavigationScope } from './navigation-context.js';
import { NavigationRow, usePageSide } from './navigation-row.js';
/** The sidebar's `<nav>`: stacks its items, groups and sections with the kit's spacing. */
export function NavigationList({ label, children, }) {
    const { rail } = useNavigationScope();
    return (_jsx("nav", { "aria-label": label, className: "lab-navigation-list", "data-rail": rail || undefined, children: children }));
}
/** A headed run of items inside a `NavigationList`. In the rail the heading becomes a hairline. */
export function NavigationSection({ label, children, }) {
    const { rail } = useNavigationScope();
    return (_jsxs("div", { role: "group", "aria-label": label, className: "lab-navigation-section", children: [!rail && (_jsx("div", { className: "lab-navigation-heading", "aria-hidden": "true", children: label })), children] }));
}
/**
 * A sidebar row that holds pages: it opens in place, and in the rail it opens them in a panel
 * beside its icon. Use it when a destination has pages of its own; use `NavigationSection` when a
 * heading is enough.
 */
export function NavigationGroup(props) {
    const { rail } = useNavigationScope();
    return rail ? _jsx(RailGroup, { ...props }) : _jsx(InlineGroup, { ...props });
}
function InlineGroup({ label, icon, active = false, open: controlled, defaultOpen = false, onOpenChange, children, }) {
    const id = React.useId();
    const [local, setLocal] = React.useState(defaultOpen || active);
    const [wasActive, setWasActive] = React.useState(active);
    if (wasActive !== active) {
        setWasActive(active);
        if (active)
            setLocal(true);
    }
    const open = controlled ?? local;
    return (_jsxs("div", { className: "lab-navigation-group", "data-icon": icon != null || undefined, children: [_jsx(NavigationRow, { label: label, icon: icon, trailing: _jsx(F7ChevronDown, { className: "lab-navigation-chevron" }), rail: false, "aria-expanded": open, "aria-controls": id, "data-state": active && !open ? 'on' : undefined, "data-holds-current": active || undefined, onClick: () => {
                    setLocal(!open);
                    onOpenChange?.(!open);
                } }), _jsx("div", { id: id, role: "group", "aria-label": label, hidden: !open, className: "lab-navigation-group-items", children: _jsx(NavigationScopeProvider, { value: { nested: true }, children: children }) })] }));
}
function RailGroup({ label, icon, active, children }) {
    const [open, setOpen] = React.useState(false);
    const boundary = useFloatingBoundary() ?? undefined;
    const side = usePageSide();
    return (_jsxs(Popover.Root, { open: open, onOpenChange: setOpen, children: [_jsx(Popover.Trigger, { asChild: true, children: _jsx(NavigationRow, { label: label, icon: icon, rail: true, "data-state": active ? 'on' : undefined }) }), _jsx(Popover.Portal, { container: boundary, children: _jsx(PopoverSurface, { asChild: true, children: _jsxs(Popover.Content, { className: "lab-navigation-panel", "aria-label": label, side: side, align: "start", sideOffset: 8, collisionPadding: 12, collisionBoundary: boundary, children: [_jsx("div", { className: "lab-navigation-heading", "aria-hidden": "true", children: label }), _jsx(NavigationScopeProvider, { value: { rail: false, nested: true, onNavigate: () => setOpen(false) }, children: children })] }) }) })] }));
}
//# sourceMappingURL=navigation-list.js.map
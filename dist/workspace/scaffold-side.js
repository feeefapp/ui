'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { useI18n } from '../i18n.js';
import { F7LineHorizontal3, F7SidebarLeft } from '../icons/index.js';
import { LayoutGroup } from '../physics/layout-group.js';
import { IconButton } from '../primitives/button.js';
import { TooltipProvider } from '../primitives/tooltip.js';
import { ScrollArea } from '../scroll/index.js';
import { ToolbarOrientationContext } from '../toolbar.js';
import { cn } from '../utils.js';
import { useOptionalScaffold, useScaffold } from './scaffold-state.js';
/**
 * Sidebar body: a scroll area with `leading` floating at the top and `trailing` at the bottom.
 * Fill it with a `ScaffoldSideHeader`, a `NavigationList` and the account tile; the current
 * destination scrolls into view by itself.
 */
export function ScaffoldSide({ leading, children, trailing, className }) {
    const { t } = useI18n();
    // In the rail the sidebar is one toolbar bubble wide: bottom groups stack their controls, and a
    // layout transition carries each control from its place in the row to its place in the column.
    const rail = useOptionalScaffold()?.rail ?? false;
    const trailingRef = React.useRef(null);
    React.useLayoutEffect(() => {
        trailingRef.current
            ?.querySelectorAll('.lab-toolbar-group > *')
            .forEach((control, i) => {
            control.dataset.labLayoutId ??= `side-trailing-${i}`;
        });
    });
    return (_jsx("aside", { className: cn('lab-workspace-side', className), "aria-label": t('lab.nav.sidebar'), children: _jsx(ScrollArea, { className: "lab-workspace-side-main", label: t('lab.nav.sidebarContent'), top: leading ? _jsx("div", { className: "lab-workspace-side-leading", children: leading }) : undefined, bottom: trailing ? (_jsx("div", { ref: trailingRef, className: "lab-workspace-side-trailing", children: _jsx(ToolbarOrientationContext.Provider, { value: rail ? 'vertical' : 'horizontal', children: _jsx(LayoutGroup, { layoutKey: rail, animateEnter: false, children: trailing }) }) })) : undefined, children: _jsx(TooltipProvider, { children: children }) }) }));
}
/**
 * The sidebar's top row: your brand, then the toggle. In the rail only the toggle stays; in the
 * drawer only the brand does (the drawer has its own close button). Put a `ToolbarSearch` after it
 * in `leading` to filter a long sidebar.
 */
export function ScaffoldSideHeader({ children, toggleLabel, }) {
    const { compact, rail } = useScaffold();
    return (_jsxs("div", { className: "lab-workspace-side-header", "data-rail": rail || undefined, children: [!rail && children, !compact && _jsx(ScaffoldToggleButton, { label: toggleLabel })] }));
}
/** Icon button that drives the nearest Scaffold's sidebar; opens the drawer when compact. */
export function ScaffoldToggleButton({ action = 'cycle', label, }) {
    const { t } = useI18n();
    const state = useScaffold();
    const drawer = action === 'drawer' || state.compact;
    const accessibleLabel = label ??
        t(drawer
            ? 'lab.nav.openNavigation'
            : action === 'restore' || state.sideMode === 'hidden'
                ? 'lab.nav.expandSidebar'
                : state.sideMode === 'expanded'
                    ? 'lab.nav.collapseSidebar'
                    : 'lab.nav.hideSidebar');
    return (_jsx(IconButton, { variant: "text", "aria-label": accessibleLabel, "aria-haspopup": drawer ? 'dialog' : undefined, "aria-controls": drawer ? undefined : state.sideId, "aria-expanded": drawer ? state.drawerOpen : state.sideMode !== 'hidden', onClick: () => drawer
            ? state.setDrawerOpen(true)
            : action === 'restore'
                ? state.setSideMode('expanded')
                : state.cycleSide(), children: drawer ? _jsx(F7LineHorizontal3, {}) : _jsx(F7SidebarLeft, { className: "lab-dir-flip" }) }));
}
//# sourceMappingURL=scaffold-side.js.map
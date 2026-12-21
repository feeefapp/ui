'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { useI18n } from '../i18n.js';
import { usePresence } from '../motion.js';
import { PixelShader } from '../pixel-art.js';
import { ScrollArea } from '../scroll/index.js';
import { cn } from '../utils.js';
import { ScaffoldEndSide } from './scaffold-end-side.js';
import { SidebarGlass, WorkspaceDrawer } from './scaffold-side-surface.js';
import { ScaffoldStateContext } from './scaffold-state.js';
import './scaffold.css';
export { APP_BAR_TITLE_MIN_WIDTH, ScaffoldAppBar, ScaffoldTopBar } from './scaffold-bars.js';
export { ScaffoldSide, ScaffoldSideHeader, ScaffoldToggleButton } from './scaffold-side.js';
export { useScaffold } from './scaffold-state.js';
/**
 * Workspace layout: optional top row, a sidebar (expanded, rail or hidden) and a content viewport
 * (edge to edge by default) with floating app bar and bottom slots. Fills its parent's height. Below the compact
 * breakpoint the sidebar moves into a modal drawer. Provider owns theme, services and portals.
 */
export function Scaffold({ children, renderViewport, contentSurface = 'card', glassSidebar = true, side, topSide, appBar, bottom, contentLabel, contentViewportRef, sideMode: controlledMode, defaultSideMode = 'expanded', onSideModeChange, compact: compactOverride, compactBreakpoint = 720, drawerLabel, drawerReturnFocusRef, className, style, dir, endSide, endSideOpen = true, endSideWidth: controlledEndWidth, defaultEndSideWidth = 420, onEndSideWidthChange, minEndSideWidth = 320, maxEndSideWidth = 640, endSideResizable = true, endSideLabel, endSideResizeLabel, extendBodyBehindSidebar = false, }) {
    const { t } = useI18n();
    const host = React.useRef(null);
    const main = React.useRef(null);
    const [localMode, setLocalMode] = React.useState(defaultSideMode);
    const [localEndWidth, setLocalEndWidth] = React.useState(defaultEndSideWidth);
    const [measuredCompact, setMeasuredCompact] = React.useState(false);
    const [drawerOpen, setDrawerOpen] = React.useState(false);
    const sideId = React.useId();
    const compact = compactOverride ?? measuredCompact;
    const sideMode = controlledMode ?? localMode;
    const endWidth = controlledEndWidth ?? localEndWidth;
    const setSideMode = React.useCallback((mode) => {
        if (typeof document !== 'undefined') {
            const sidebar = host.current?.querySelector('.lab-workspace-side-boundary');
            const top = host.current?.querySelector('.lab-workspace-top-side');
            if ((mode === 'hidden' && sidebar?.contains(document.activeElement)) ||
                (mode === 'expanded' && top?.contains(document.activeElement)))
                main.current?.focus({ preventScroll: true });
        }
        setLocalMode(mode);
        onSideModeChange?.(mode);
    }, [onSideModeChange]);
    React.useLayoutEffect(() => {
        if (!host.current)
            return;
        const element = host.current;
        const measure = () => setMeasuredCompact(element.clientWidth < compactBreakpoint);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        // The first layout appears in place; only later changes ease (a phone would slide in from the
        // sidebar's width on every load).
        const settled = requestAnimationFrame(() => element.setAttribute('data-settled', ''));
        return () => {
            cancelAnimationFrame(settled);
            observer.disconnect();
        };
    }, [compactBreakpoint]);
    React.useEffect(() => {
        if (!compact)
            setDrawerOpen(false);
    }, [compact]);
    const cycleSide = React.useCallback(() => {
        // Move keyboard focus before the sidebar containing the toggle becomes inert.
        if (sideMode === 'rail')
            main.current?.focus({ preventScroll: true });
        setSideMode(sideMode === 'expanded' ? 'rail' : sideMode === 'rail' ? 'hidden' : 'expanded');
    }, [sideMode, setSideMode]);
    const setEndWidth = (width) => {
        setLocalEndWidth(width);
        onEndSideWidthChange?.(width);
    };
    const rail = !compact && sideMode === 'rail';
    const state = React.useMemo(() => ({ compact, sideMode, rail, setSideMode, cycleSide, drawerOpen, setDrawerOpen, sideId }), [compact, sideMode, rail, setSideMode, cycleSide, drawerOpen, sideId]);
    const render = (slot) => (typeof slot === 'function' ? slot(state) : slot);
    const visibleSide = Boolean(side) && !compact && !drawerOpen && sideMode !== 'hidden';
    const visibleEnd = Boolean(endSide) && endSideOpen && !compact;
    // Closed, the panel slides away before its content unmounts.
    const end = usePresence(visibleEnd, 220);
    const showEndChrome = Boolean(endSide) && !compact && end.mounted;
    // The default card is inset only when something frames it (a top row or visible sidebar).
    // Surface-free viewports retain shell spacing so independent Panels sit clear of the window.
    const framed = Boolean(topSide) || visibleSide || visibleEnd;
    const overlay = extendBodyBehindSidebar && glassSidebar;
    return (_jsx(ScaffoldStateContext.Provider, { value: state, children: _jsxs("div", { ref: host, className: cn('lab-workspace-scaffold', className), style: {
                ...style,
                '--lab-workspace-end-width': showEndChrome ? `${Math.round(endWidth)}px` : '0px',
            }, dir: dir, "data-side-mode": visibleSide ? sideMode : 'hidden', "data-end-open": visibleEnd || undefined, "data-end-mounted": showEndChrome || undefined, "data-extend-body": overlay || undefined, "data-glass-sidebar": glassSidebar || undefined, "data-framed": framed, "data-compact": compact, "data-lab-sheet-backdrop": "", children: [_jsx(PixelShader, { className: "lab-workspace-scaffold-pixels", density: 0.8, speed: 0.18 }), topSide && _jsx("div", { className: "lab-workspace-top-side", children: render(topSide) }), _jsxs("div", { className: "lab-workspace-scaffold-row", children: [_jsxs("div", { className: "lab-workspace-side-boundary", inert: !visibleSide || undefined, "aria-hidden": !visibleSide || undefined, children: [glassSidebar && visibleSide && _jsx(SidebarGlass, {}), _jsx("div", { id: sideId, className: "lab-workspace-side-content", children: !compact && !drawerOpen && render(side) })] }), _jsx("div", { ref: main, className: "lab-workspace-main", "data-content-surface": glassSidebar ? 'none' : contentSurface, tabIndex: -1, children: renderViewport ? (renderViewport({ appBar: render(appBar), bottom: render(bottom) })) : (_jsx(ScrollArea, { ref: contentViewportRef, className: "lab-workspace-route", label: contentLabel ?? t('lab.nav.content'), contentPadding: glassSidebar ? 0 : undefined, top: appBar ? render(appBar) : undefined, bottom: bottom ? render(bottom) : undefined, children: render(children) })) }), showEndChrome && (_jsx(ScaffoldEndSide, { shell: host, open: visibleEnd, glass: glassSidebar, label: endSideLabel ?? t('lab.nav.sidePanel'), resizeLabel: endSideResizeLabel ?? t('lab.nav.resizeSidePanel'), resizable: endSideResizable, width: endWidth, min: minEndSideWidth, max: maxEndSideWidth, reset: defaultEndSideWidth, onWidthChange: setEndWidth, children: endSide }))] }), compact && (_jsx(WorkspaceDrawer, { glassSidebar: glassSidebar, open: drawerOpen, label: drawerLabel ?? t('lab.nav.workspaceNavigation'), returnFocusRef: drawerReturnFocusRef, onClose: () => setDrawerOpen(false), children: _jsx("div", { dir: dir, className: "lab-workspace-drawer-side", children: render(side) }) }))] }) }));
}
//# sourceMappingURL=scaffold.js.map
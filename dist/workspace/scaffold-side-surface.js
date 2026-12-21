'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { GlassContainer } from '../glass/container.js';
import { useI18n } from '../i18n.js';
import { F7Xmark } from '../icons/index.js';
import { usePresence } from '../motion.js';
import { PixelTexture } from '../pixel-art.js';
import { PresentationHost } from '../presentation/host.js';
import { IconButton } from '../primitives/button.js';
// Keep the stationary material behind navigation. Its links, search and floating
// controls retain their own focus, press feedback and glass membership.
function subscribeWindowFocus(update) {
    window.addEventListener('focus', update);
    window.addEventListener('blur', update);
    return () => {
        window.removeEventListener('focus', update);
        window.removeEventListener('blur', update);
    };
}
const windowFocused = () => document.hasFocus();
const initialFocus = () => true;
export function SidebarGlass({ drawer = false }) {
    const focused = React.useSyncExternalStore(subscribeWindowFocus, windowFocused, initialFocus);
    return (_jsx("div", { "aria-hidden": "true", className: "lab-workspace-sidebar-glass", "data-focused": focused, children: _jsx(GlassContainer, { solo: { motion: 'follow' }, highlightWidth: 2, material: drawer ? 'menu' : 'regular', interactive: false, adaptive: false }) }));
}
/** The compact navigation drawer: a full-height panel from the logical start over a dimmed page. */
export function WorkspaceDrawer({ glassSidebar, open, label, returnFocusRef, onClose, children, }) {
    const { t } = useI18n();
    const { mounted, state } = usePresence(open, 240);
    if (!mounted)
        return null;
    const close = () => {
        if (state === 'open')
            onClose();
    };
    return (_jsxs(PresentationHost, { kind: "drawer", label: label, returnFocusRef: returnFocusRef, onEscape: close, children: [_jsx("div", { className: "lab-presentation-scrim lab-workspace-drawer-scrim", "data-state": state, "aria-hidden": "true", onClick: close }), _jsxs("div", { className: "lab-workspace-drawer", "data-state": state, "data-glass-sidebar": glassSidebar || undefined, children: [glassSidebar ? _jsx(SidebarGlass, { drawer: true }) : (_jsx("span", { className: "lab-workspace-drawer-paint", "aria-hidden": "true", children: _jsx(PixelTexture, { variant: "grain", seed: "workspace-drawer", density: "sparse" }) })), _jsx(IconButton, { variant: "ghost", controlSize: "regular", className: "lab-workspace-drawer-close", "aria-label": t('lab.common.close'), onClick: close, children: _jsx(F7Xmark, { size: 18 }) }), children] })] }));
}
//# sourceMappingURL=scaffold-side-surface.js.map
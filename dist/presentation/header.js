'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { F7Xmark } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { cn } from '../utils.js';
import { IconButton } from '../primitives/button.js';
import { ToolbarGroup } from '../toolbar.js';
import { GlassScope } from '../glass/container.js';
import './presentation.css';
/**
 * The floating header of a presentation surface (Modal, Sheet): the title as plain text at the
 * start, optional trailing bubbles and a close bubble at the end. The bubbles are glass in one
 * `GlassScope` so they merge and share light; the title is not a control, so it has no glass. Put it in a `PresentationBody` `top` slot; it renders nothing when it has
 * nothing to show.
 */
export function PresentationHeader({ title, leading, titleId, trailing, onClose, closeLabel, closeDisabled = false, className, }) {
    const { t } = useI18n();
    if (title == null && leading == null && trailing == null && !onClose)
        return null;
    const close = closeLabel ?? t('lab.common.close');
    return (_jsxs(GlassScope, { as: "header", className: cn('lab-presentation-header', className), children: [_jsx("div", { className: "lab-presentation-header-start", children: leading ?? (title != null && (
                // Plain text on the scroll edge, like iOS: a title is not a control, so it gets no glass.
                _jsx("div", { className: "lab-presentation-header-title", children: _jsx("h2", { id: titleId, className: "lab-presentation-title", children: title }) }))) }), trailing, onClose && _jsx(CloseBubble, { label: close, disabled: closeDisabled, onClose: onClose })] }));
}
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const CloseSlotContext = React.createContext(null);
/**
 * A Sheet or Modal with no title, leading or trailing would give its close bubble a row of its
 * own, above the content's own top bar (a `ScaffoldAppBar`, a search row). Instead the first such
 * bar in the content takes the bubble (`PresentationCloseBubble`) and the header row goes away.
 * `enabled` is false when the header has anything else to show; the provider then still blocks an
 * outer presentation's slot, since portals inherit context. Kit-internal (Sheet, Modal).
 */
export function usePresentationCloseSlot(enabled, label, onClose) {
    const [owners, setOwners] = React.useState([]);
    const close = React.useRef(onClose);
    close.current = onClose;
    const claim = React.useCallback((key) => {
        setOwners((list) => [...list, key]);
        return () => setOwners((list) => list.filter((k) => k !== key));
    }, []);
    const owner = enabled ? (owners[0] ?? null) : null;
    const value = React.useMemo(() => (enabled ? { label, onClose: () => close.current(), owner, claim } : null), [enabled, label, owner, claim]);
    return { value, claimed: owner !== null };
}
/** Provides a `usePresentationCloseSlot` value to the content. Kit-internal. */
export const PresentationCloseSlot = CloseSlotContext.Provider;
/**
 * The close bubble of the Sheet or Modal around it, for a top bar of the content's own: it shows
 * only when that presentation has no title (so no header row of its own), and only in the first
 * bar that asks. Renders nothing elsewhere. `ScaffoldAppBar` puts it at its end by itself; put it
 * at the end of any other bar that opens a sheet's content (a search row, a wizard step's bar).
 */
export function PresentationCloseBubble({ className }) {
    const slot = React.useContext(CloseSlotContext);
    const [key] = React.useState(() => Symbol('close'));
    const claim = slot?.claim;
    useIsomorphicLayoutEffect(() => claim?.(key), [claim, key]);
    if (!slot || slot.owner !== key)
        return null;
    return _jsx(CloseBubble, { label: slot.label, onClose: slot.onClose, className: className });
}
/** The close bubble: one glass group holding the close button. Kit-internal (header and a sheet's pane). */
export function CloseBubble({ label, disabled = false, onClose, className, }) {
    return (_jsx(ToolbarGroup, { label: label, className: cn('lab-presentation-close', className), children: _jsx(IconButton, { variant: "text", appearance: "toolbar", controlSize: "regular", "aria-label": label, disabled: disabled, onClick: onClose, children: _jsx(F7Xmark, { size: 20, "aria-hidden": "true" }) }) }));
}
//# sourceMappingURL=header.js.map
'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import * as React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
/** How long a mouse rests on a submenu's row before it opens, in ms (`submenuRest` in Flutter). */
export const SUBMENU_REST = 250;
const SubmenuContext = React.createContext(null);
/**
 * Radix `DropdownMenu.Sub` that waits for intent: a click, the arrow key, or a mouse that comes to
 * rest on the row. Radix opens it 100 ms after the pointer enters, so a mouse only passing over the
 * row on its way down got the submenu in its face. Use it with `SubmenuTrigger`; the rest
 * (`Portal`, `SubContent`) stays Radix's.
 */
export function Submenu({ open: controlled, defaultOpen = false, onOpenChange, children }) {
    const [own, setOwn] = React.useState(defaultOpen);
    const open = controlled ?? own;
    const asked = React.useRef(false);
    const change = (next) => {
        asked.current = false;
        setOwn(next);
        onOpenChange?.(next);
    };
    return (_jsx(SubmenuContext.Provider, { value: { open, change, asked }, children: _jsx(DropdownMenu.Sub, { open: open, onOpenChange: (next) => (!next || asked.current) && change(next), children: children }) }));
}
/** The row that opens a `Submenu`: Radix `DropdownMenu.SubTrigger` with its props. */
export const SubmenuTrigger = React.forwardRef(({ onClick, onKeyDown, onPointerMove, onPointerLeave, ...props }, ref) => {
    const submenu = React.useContext(SubmenuContext);
    const latest = React.useRef(submenu);
    latest.current = submenu;
    const rest = React.useRef(0);
    const at = React.useRef(null);
    React.useEffect(() => () => clearTimeout(rest.current), []);
    const ask = (asked) => {
        if (submenu)
            submenu.asked.current = asked;
        clearTimeout(rest.current);
    };
    return (_jsx(DropdownMenu.SubTrigger, { ...props, ref: ref, onClick: (event) => {
            onClick?.(event);
            ask(true);
        }, onKeyDown: (event) => {
            onKeyDown?.(event);
            ask(true);
        }, onPointerMove: (event) => {
            onPointerMove?.(event);
            if (event.pointerType !== 'mouse' || props.disabled || submenu?.open)
                return;
            const { clientX: x, clientY: y, currentTarget: row } = event;
            // The menu opened under a still pointer; and a hand is never quite still.
            if (at.current ? Math.hypot(x - at.current.x, y - at.current.y) < 3 : !event.movementX && !event.movementY)
                return;
            at.current = { x, y };
            ask(false);
            rest.current = window.setTimeout(() => {
                // Focus moves here first: that closes the submenu of another row.
                row.focus({ preventScroll: true });
                latest.current?.change(true);
            }, SUBMENU_REST);
        }, onPointerLeave: (event) => {
            onPointerLeave?.(event);
            clearTimeout(rest.current);
            at.current = null;
        } }));
});
SubmenuTrigger.displayName = 'SubmenuTrigger';
//# sourceMappingURL=submenu.js.map
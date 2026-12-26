'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useI18n } from '../i18n.js';
import { F7Checkmark, F7ChevronRight } from '../icons/index.js';
import { MenuEmpty, MenuSearch } from '../menu/menu-search.js';
import { MenuSurface } from '../menu/menu-surface.js';
import { Submenu, SubmenuTrigger } from '../menu/submenu.js';
import { PixelLoader } from '../pixel-art.js';
import { menuHasLeading } from './layout.js';
import './actions.css';
/** A group's search (`GroupAction.search`): the field, and the group's rows filtered by label. */
export function useGroupSearch(action, open) {
    const { t } = useI18n();
    const [query, setQuery] = React.useState('');
    React.useEffect(() => {
        if (open)
            setQuery('');
    }, [open]);
    if (!action.search)
        return { top: undefined, actions: action.actions, empty: null };
    const term = query.trim().toLocaleLowerCase();
    const actions = term ? action.actions.filter((item) => item.label.toLocaleLowerCase().includes(term)) : action.actions;
    return {
        top: _jsx(MenuSearch, { label: action.search, value: query, onValueChange: setQuery }),
        actions,
        empty: actions.length ? null : _jsx(MenuEmpty, { children: t('lab.menu.noMatches') }),
    };
}
/** The menu a Radix `DropdownMenu.Trigger` opens. It covers its button, or opens on `side` of it. */
export function ActionsMenu({ menu, label, top, side, children, }) {
    return (_jsx(DropdownMenu.Portal, { container: menu.container, children: _jsx(MenuSurface, { asChild: true, top: top, cover: !side, side: side, children: _jsx(DropdownMenu.Content, { className: "lab-actions-menu", "data-lab-actions-owner": menu.ownerId, ...(menu.container ? { collisionBoundary: menu.container } : {}), "aria-label": label, children: children }) }) }));
}
/** One menu's rows. The 18px leading slot is reserved only when some row has an icon, check or loader. */
export function MenuActions({ actions, menu }) {
    const leading = menuHasLeading(actions, menu.pending);
    return (_jsx(_Fragment, { children: actions.map((action) => (_jsx(MenuAction, { action: action, menu: menu, leading: leading }, action.id))) }));
}
function MenuAction({ action, menu, leading, }) {
    const loading = action.loading || menu.pending.has(action.id);
    const disabled = action.disabled || loading;
    const content = (_jsxs(_Fragment, { children: [leading && (_jsx("span", { className: "lab-actions-menu__leading", "aria-hidden": "true", children: loading ? (_jsx(PixelLoader, { size: 17, decorative: true })) : action.type === 'toggle' ? (_jsx(DropdownMenu.ItemIndicator, { children: _jsx(F7Checkmark, { size: 18 }) })) : (action.icon) })), _jsx("span", { className: "lab-actions-menu__label", children: action.label })] }));
    if (action.type === 'group')
        return _jsx(SubmenuAction, { action: action, menu: menu, leading: leading });
    if (action.type === 'toggle')
        return (_jsx(DropdownMenu.CheckboxItem, { className: "lab-actions-menu__item", "data-lab-corners": true, "data-destructive": action.destructive || action.variant === 'destructive' || undefined, disabled: disabled, checked: action.checked, onCheckedChange: (checked) => menu.execute(action, checked === true), "aria-busy": loading || undefined, textValue: action.label, children: content }));
    return (_jsx(DropdownMenu.Item, { className: "lab-actions-menu__item", "data-lab-corners": true, "data-destructive": action.destructive || action.variant === 'destructive' || undefined, disabled: disabled, onSelect: () => menu.execute(action), "aria-busy": loading || undefined, textValue: action.label, children: content }));
}
function SubmenuAction({ action, menu, leading, }) {
    const [open, setOpen] = React.useState(false);
    const search = useGroupSearch(action, open);
    return (_jsxs(Submenu, { open: open, onOpenChange: (next) => {
            if (next && action.onOpen?.() === false)
                return;
            setOpen(next);
        }, children: [_jsxs(SubmenuTrigger, { className: "lab-actions-menu__item", "data-lab-corners": true, disabled: action.disabled || action.loading || !action.actions.length, "aria-busy": action.loading || undefined, "data-destructive": action.destructive || action.variant === 'destructive' || undefined, textValue: action.label, children: [leading && (_jsx("span", { className: "lab-actions-menu__leading", "aria-hidden": "true", children: action.loading ? _jsx(PixelLoader, { size: 17, decorative: true }) : action.icon })), _jsx("span", { className: "lab-actions-menu__label", children: action.label }), _jsx(F7ChevronRight, { className: "lab-actions-menu__chevron lab-dir-flip", size: 16, "aria-hidden": "true" })] }), _jsx(DropdownMenu.Portal, { container: menu.container, children: _jsx(MenuSurface, { asChild: true, cover: false, top: search.top, children: _jsxs(DropdownMenu.SubContent, { className: "lab-actions-menu", "data-lab-actions-owner": menu.ownerId, ...(menu.container ? { collisionBoundary: menu.container } : {}), "aria-label": action.label, children: [_jsx(MenuActions, { actions: search.actions, menu: menu }), search.empty] }) }) })] }));
}
//# sourceMappingURL=actions-menu.js.map
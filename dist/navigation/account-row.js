'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ActionsMenu, MenuActions } from '../actions/actions-menu.js';
import { useI18n } from '../i18n.js';
import { useFloatingBoundary } from '../menu/boundary.js';
import { Avatar } from '../primitives/avatar.js';
import { Button } from '../primitives/button.js';
import { Tooltip } from '../primitives/tooltip.js';
import { useNavigationScope } from './navigation-context.js';
import { usePageSide } from './navigation-row.js';
import { NavigationCopy } from './navigation-tile.js';
import './navigation-tile.css';
const NOTHING_PENDING = new Set();
/** The signed-in person at the foot of a sidebar. Their avatar and name open the account's menu. */
export function AccountRow({ name, detail, src, actions, children }) {
    const { t, dir } = useI18n();
    const { rail, leave } = useNavigationScope();
    const side = usePageSide();
    const menu = {
        container: useFloatingBoundary(),
        pending: NOTHING_PENDING,
        execute(action, checked) {
            leave();
            if (action.type === 'toggle')
                void action.onCheckedChange(checked ?? !action.checked);
            else
                void action.onAction();
        },
    };
    const avatar = _jsx(Avatar, { src: src, name: name, alt: "", size: "sm" });
    return (_jsxs("div", { className: "lab-account-row", "data-rail": rail || undefined, children: [_jsxs(DropdownMenu.Root, { modal: false, dir: dir, children: [_jsx(Tooltip, { text: rail ? name : undefined, side: side, children: _jsx(DropdownMenu.Trigger, { asChild: true, children: _jsxs(Button, { variant: "text", appearance: "toolbar", className: "lab-account-trigger", "aria-label": t('lab.nav.accountMenu', { name }), children: [avatar, !rail && _jsx(NavigationCopy, { label: name, detail: detail })] }) }) }), _jsxs(ActionsMenu, { menu: menu, label: t('lab.nav.account'), side: "top", children: [_jsxs(DropdownMenu.Label, { className: "lab-account-heading", children: [avatar, _jsx(NavigationCopy, { label: name, detail: detail })] }), _jsx(DropdownMenu.Separator, { className: "lab-menu__separator" }), _jsx(MenuActions, { actions: actions, menu: menu })] })] }), children != null && _jsx("div", { className: "lab-account-tools", children: children })] }));
}
//# sourceMappingURL=account-row.js.map
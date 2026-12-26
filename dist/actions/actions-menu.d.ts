import * as React from 'react';
import type { Action, GroupAction } from './types.js';
import './actions.css';
export type ExecuteAction = (action: Exclude<Action, GroupAction>, checked?: boolean) => void;
/** What the rows of one menu share: where it opens, what is running and how to run one. */
export interface MenuContext {
    ownerId?: string;
    container: HTMLElement | null | undefined;
    pending: ReadonlySet<string>;
    execute: ExecuteAction;
}
/** A group's search (`GroupAction.search`): the field, and the group's rows filtered by label. */
export declare function useGroupSearch(action: GroupAction, open: boolean): {
    top: undefined;
    actions: readonly Action[];
    empty: null;
} | {
    top: React.JSX.Element;
    actions: readonly Action[];
    empty: React.JSX.Element | null;
};
/** The menu a Radix `DropdownMenu.Trigger` opens. It covers its button, or opens on `side` of it. */
export declare function ActionsMenu({ menu, label, top, side, children, }: {
    menu: MenuContext;
    label: string;
    top?: React.ReactNode;
    side?: 'top' | 'bottom';
    children: React.ReactNode;
}): React.JSX.Element;
/** One menu's rows. The 18px leading slot is reserved only when some row has an icon, check or loader. */
export declare function MenuActions({ actions, menu }: {
    actions: readonly Action[];
    menu: MenuContext;
}): React.JSX.Element;
//# sourceMappingURL=actions-menu.d.ts.map
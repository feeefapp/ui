import * as React from 'react';
import type { Action } from '../actions/types.js';
import './navigation-tile.css';
export type AccountRowProps = {
    /** Who is signed in. */
    name: string;
    /** The line under the name, usually the email address. */
    detail?: string;
    /** Picture URL; the name's initials show without one. */
    src?: string;
    /** The account's menu: settings, then "Sign out" last and `destructive`. */
    actions: readonly Action[];
    /** Icon buttons after the name: `LanguageSwitcher iconOnly` and `ThemeSwitch`. Under the avatar in the rail. */
    children?: React.ReactNode;
};
/** The signed-in person at the foot of a sidebar. Their avatar and name open the account's menu. */
export declare function AccountRow({ name, detail, src, actions, children }: AccountRowProps): React.JSX.Element;
//# sourceMappingURL=account-row.d.ts.map
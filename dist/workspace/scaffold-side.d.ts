import * as React from 'react';
import { type ScaffoldSlots } from './scaffold-state.js';
/**
 * Sidebar body: a scroll area with `leading` floating at the top and `trailing` at the bottom.
 * Fill it with a `ScaffoldSideHeader`, a `NavigationList` and the account tile; the current
 * destination scrolls into view by itself.
 */
export declare function ScaffoldSide({ leading, children, trailing, className }: ScaffoldSlots): React.JSX.Element;
/**
 * The sidebar's top row: your brand, then the toggle. In the rail only the toggle stays; in the
 * drawer only the brand does (the drawer has its own close button). Put a `ToolbarSearch` after it
 * in `leading` to filter a long sidebar.
 */
export declare function ScaffoldSideHeader({ children, toggleLabel, }: {
    /** The brand or back link, shown while the sidebar has room for it. */
    children?: React.ReactNode;
    /** Accessible name of the toggle. Defaults to what the click does. */
    toggleLabel?: string;
}): React.JSX.Element;
/** Icon button that drives the nearest Scaffold's sidebar; opens the drawer when compact. */
export declare function ScaffoldToggleButton({ action, label, }: {
    /** `cycle` steps expanded → rail → hidden, `restore` expands, `drawer` always opens the drawer. */
    action?: 'cycle' | 'restore' | 'drawer';
    /** Accessible name. Defaults to a description of what the click does. */
    label?: string;
}): React.JSX.Element;
//# sourceMappingURL=scaffold-side.d.ts.map
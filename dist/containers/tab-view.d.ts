import * as React from 'react';
import './tab-view.css';
export type Tab = {
    /** Stable id; also the value of `value`. */
    id: string;
    /** Short label in sentence case (one word is best). */
    label: string;
    /** Icon shown above (phones) or before (wide) the label. */
    icon: React.ReactNode;
    /** A short count on the icon's corner for something that needs action, e.g. unconfirmed orders
     * ("8"). It is part of the tab's accessible name ("Orders, 8"). */
    badge?: string;
    /** The tab's content, usually a NavigationStack. It stays mounted while other tabs show. */
    content: React.ReactNode;
};
export type TabViewProps = {
    /** 2–5 top-level destinations. */
    tabs: readonly Tab[];
    /** Selected tab id (controlled). */
    value: string;
    /** Called when the person picks another tab: a tap, a drag of the selection released on it, or an
     * arrow, Home or End key (tabs activate as the keyboard reaches them). */
    onChange: (id: string) => void;
    /**
     * Called when the person picks the tab that is already selected: pop its stack to the root,
     * or (the default) scroll its content back to the top.
     */
    onReselect?: (id: string) => void;
    /**
     * `scroll` (default): the bar shrinks to the selected tab while content scrolls down and comes
     * back on scroll up or a tap, like iOS 26. `compact`: scrolling down shrinks the whole bar a
     * little (its labels fade, its icons centre, every tab stays tappable) and scrolling up grows it
     * back, each a spring to the end (phones only: the wide bar keeps its labels). `never` keeps it full.
     */
    minimize?: 'scroll' | 'compact' | 'never';
    /** A persistent control beside the tabs (a mini player, a call in progress). Sits above the bar, as
     * wide as the bar and the search bubble together, and between them when minimized. */
    accessory?: React.ReactNode;
    /**
     * A tab with the search role (iOS 26): its own round glass bubble after the bar, which stays a
     * small circle at the trailing edge when the bar minimizes. Selecting it shows its content like
     * any tab; `icon` defaults to a magnifying glass.
     */
    search?: Omit<Tab, 'icon' | 'badge'> & {
        icon?: React.ReactNode;
    };
    /** Accessible name of the tab bar. */
    label?: string;
    className?: string;
};
/**
 * App-level tabs, like iOS: each tab keeps its own content (and stack) alive, a floating glass
 * tab bar switches between them, and while the person scrolls down it shrinks to the selected
 * tab so content gets the screen. Picking the current tab again returns it to the top.
 *
 * The bar is a segmented control with tab semantics (the shared selection track): press the
 * selected tab and it becomes a glass lens you can drag across the tabs; the tab under it on
 * release is chosen. Tabs can carry a count (`badge`).
 */
export declare function TabView({ tabs, value, onChange, onReselect, minimize, accessory, search, label, className, }: TabViewProps): React.JSX.Element;
//# sourceMappingURL=tab-view.d.ts.map
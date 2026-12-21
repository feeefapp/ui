import * as React from 'react';
/** The sidebar's `<nav>`: stacks its items, groups and sections with the kit's spacing. */
export declare function NavigationList({ label, children, }: {
    /** Accessible name of the landmark, e.g. "Store". */
    label: string;
    children: React.ReactNode;
}): React.JSX.Element;
/** A headed run of items inside a `NavigationList`. In the rail the heading becomes a hairline. */
export declare function NavigationSection({ label, children, }: {
    /** Short heading, sentence case. Stays the section's accessible name in the rail. */
    label: string;
    children: React.ReactNode;
}): React.JSX.Element;
export type NavigationGroupProps = {
    /** The row's label; also names the pages inside it. */
    label: string;
    /** 20px icon. Give one to top-level groups; nested groups read better without. */
    icon?: React.ReactNode;
    /** Whether the current page is inside. Opens the group when it becomes true, and marks it while closed. */
    active?: boolean;
    /** Controlled state. `open={filtering || undefined}` holds it open only while a filter is on. */
    open?: boolean;
    /** Initial state when uncontrolled. */
    defaultOpen?: boolean;
    /** Called when the person opens or closes it. */
    onOpenChange?(open: boolean): void;
    /** `NavigationItem`s, or one more level of `NavigationGroup`. */
    children: React.ReactNode;
};
/**
 * A sidebar row that holds pages: it opens in place, and in the rail it opens them in a panel
 * beside its icon. Use it when a destination has pages of its own; use `NavigationSection` when a
 * heading is enough.
 */
export declare function NavigationGroup(props: NavigationGroupProps): React.JSX.Element;
//# sourceMappingURL=navigation-list.d.ts.map
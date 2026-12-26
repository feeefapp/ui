import * as React from 'react';
import './navigation-tile.css';
export type NavigationTileProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    /** What is chosen now, e.g. the store's name. */
    label: string;
    /** A quieter second line: an id, or what kind of thing it is. */
    detail?: React.ReactNode;
    /** An `Avatar size="sm"` or a 20px icon. The rail shows only this. */
    icon: React.ReactNode;
    /** `small` for a second choice under the main one. */
    size?: 'regular' | 'small';
    /** The choice narrows what every page shows: the tile reads in the primary colour. */
    active?: boolean;
};
/**
 * The card at the foot of a sidebar that says which store, project or workspace this is, and opens
 * the others: put it in a `DropdownMenu.Trigger asChild`. It follows its `Scaffold` like the rows do.
 */
export declare const NavigationTile: React.ForwardRefExoticComponent<Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
    /** What is chosen now, e.g. the store's name. */
    label: string;
    /** A quieter second line: an id, or what kind of thing it is. */
    detail?: React.ReactNode;
    /** An `Avatar size="sm"` or a 20px icon. The rail shows only this. */
    icon: React.ReactNode;
    /** `small` for a second choice under the main one. */
    size?: "regular" | "small";
    /** The choice narrows what every page shows: the tile reads in the primary colour. */
    active?: boolean;
} & React.RefAttributes<HTMLButtonElement>>;
/** Two lines that cut off at the end. Each keeps its own direction: names and ids mix scripts. */
export declare function NavigationCopy({ label, detail }: {
    label: string;
    detail?: React.ReactNode;
}): React.JSX.Element;
//# sourceMappingURL=navigation-tile.d.ts.map
import * as React from 'react';
export type MenuSearchProps = {
    /** Accessible name and placeholder ("Search couriers"). */
    label: string;
    value: string;
    onValueChange: (value: string) => void;
    /** Focus the field when the menu opens (default). */
    autoFocus?: boolean;
    className?: string;
};
/**
 * A search field built into a menu: pass it as `MenuSurface`'s `top` so it stays above the rows
 * while they scroll, and filter the rows yourself. It takes focus when the menu opens; typing on a
 * row types into it (no jumping by first letter), ↓ and ↑ move into the rows, Enter runs the first
 * row, and Escape clears the field before it closes the menu.
 */
export declare function MenuSearch({ label, value, onValueChange, autoFocus, className }: MenuSearchProps): React.JSX.Element;
/** The line a searchable menu shows when nothing matches. */
export declare function MenuEmpty({ children, className }: {
    children: React.ReactNode;
    className?: string;
}): React.JSX.Element;
//# sourceMappingURL=menu-search.d.ts.map
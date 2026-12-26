import * as React from 'react';
import { type ButtonProps } from '../primitives/button.js';
import './navigation.css';
/** The side of a sidebar row that faces the page. */
export declare const usePageSide: () => "left" | "right";
/**
 * What every sidebar row is made of: a ghost toolbar Button holding the marker at its start, an icon
 * square, the label and a trailing square. In the rail only the icon stays (the label's first letter
 * without one), and the label moves to a tooltip.
 */
export declare const NavigationRow: React.ForwardRefExoticComponent<Omit<ButtonProps, "children"> & {
    label: string;
    icon?: React.ReactNode;
    trailing?: React.ReactNode;
    /** Keys that run the row, at its end and in the rail's tooltip. */
    shortcut?: string;
    rail: boolean;
    /** With `asChild`, the link element that becomes the row. */
    link?: React.ReactElement;
} & React.RefAttributes<HTMLButtonElement>>;
//# sourceMappingURL=navigation-row.d.ts.map
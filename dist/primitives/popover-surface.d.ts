import * as React from 'react';
import './popover-surface.css';
export type PopoverSurfaceProps = React.HTMLAttributes<HTMLDivElement> & {
    /** Decorate the actual Radix/content host without adding a positioning wrapper. */
    asChild?: boolean;
};
/**
 * The shared material for popovers (pickers, editors, settings panels, the model ladder): one glass
 * shape in the thick menu material (`SurfaceGlass`), veiled enough to carry text over anything, drawn
 * behind the content. With `asChild` it also fades in and out in place and stays on the visible screen,
 * above the on-screen keyboard (`--lab-float-height` is the room it has); the owner (usually Radix)
 * keeps positioning and interaction. Menus (a trigger that opens a list of choices) use `MenuSurface`.
 */
export declare const PopoverSurface: React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLDivElement> & {
    /** Decorate the actual Radix/content host without adding a positioning wrapper. */
    asChild?: boolean;
} & React.RefAttributes<HTMLDivElement>>;
//# sourceMappingURL=popover-surface.d.ts.map
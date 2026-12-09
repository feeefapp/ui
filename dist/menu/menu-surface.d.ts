import * as React from 'react';
import { type MenuSide } from './placement.js';
import './menu.css';
/** Minimum distance between a floating panel and the edges of its bounds, in px. */
export declare const MENU_COLLISION_PADDING = 12;
export type MenuSurfaceProps = React.HTMLAttributes<HTMLDivElement> & {
    /** Decorate the Radix content part (DropdownMenu, Select or Popover `Content`) instead of rendering a div. */
    asChild?: boolean;
    /**
     * The menu covers the button that opened it and grows out of it (default). False opens it beside
     * its trigger on `side`, `gap` away and lined up with the trigger's start edge: submenus, or a
     * sidebar rail item's menu.
     */
    cover?: boolean;
    /**
     * Where the menu opens when `cover` is false (logical: `end` is right in LTR). Radix flips it when
     * there is no room; a menu beside its trigger that fits neither side drops below the trigger
     * instead of being squeezed. Submenus always open toward the inline end (Radix `SubContent`).
     */
    side?: MenuSide;
    /** Distance from the trigger when `cover` is false, in px. */
    gap?: number;
    /** Stays above the rows while they scroll: a `MenuSearch`. */
    top?: React.ReactNode;
};
/**
 * The kit's menu: one glass shape, painted by a GlassContainer in the thick menu material (the
 * container's hairline, pointer-following rim light and lens included), growing out of the button
 * that opened it and collapsing back into it as one teardrop (`menuOpenFrame` / `menuCloseFrame`,
 * the liquid_glass_widgets port in morph-model.ts), its rows laid out at rest, scaled, faded and
 * blurred with the glass, and the button fading out under it and catching it on the way back. It
 * covers its trigger, lines up with the trigger's edge in toolbars and centres on it elsewhere, and
 * stays inside the nearest `FloatingBoundary` (else the window). With `asChild` it decorates a
 * Radix content part: Radix keeps focus, keyboard and dismissal; the surface supplies placement
 * defaults (`sideOffset`, `align`, `collisionBoundary`, `collisionPadding`) that the content's own
 * props override. Reduced motion shows the glass in place and crossfades the rows; reduced
 * transparency, more contrast and `glass: 'solid'` paint it opaque. A submenu (opened from a menu
 * row) has no flight: it appears beside its row and goes at once, like macOS submenus.
 */
export declare const MenuSurface: React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLDivElement> & {
    /** Decorate the Radix content part (DropdownMenu, Select or Popover `Content`) instead of rendering a div. */
    asChild?: boolean;
    /**
     * The menu covers the button that opened it and grows out of it (default). False opens it beside
     * its trigger on `side`, `gap` away and lined up with the trigger's start edge: submenus, or a
     * sidebar rail item's menu.
     */
    cover?: boolean;
    /**
     * Where the menu opens when `cover` is false (logical: `end` is right in LTR). Radix flips it when
     * there is no room; a menu beside its trigger that fits neither side drops below the trigger
     * instead of being squeezed. Submenus always open toward the inline end (Radix `SubContent`).
     */
    side?: MenuSide;
    /** Distance from the trigger when `cover` is false, in px. */
    gap?: number;
    /** Stays above the rows while they scroll: a `MenuSearch`. */
    top?: React.ReactNode;
} & React.RefAttributes<HTMLDivElement>>;
//# sourceMappingURL=menu-surface.d.ts.map
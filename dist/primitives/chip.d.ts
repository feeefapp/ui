import * as React from 'react';
import './chip.css';
/** How a Chip uses its `color`. */
export type ChipVariant = 'filled' | 'tonal' | 'outlined';
export type ChipProps = Omit<React.HTMLAttributes<HTMLElement>, 'onClick' | 'children' | 'color'> & {
    /** `filled`: solid colour with readable ink, a status. `tonal`: a soft tint of the colour, a flag or a set value. `outlined`: an edge only, a tag or a neutral action. Default `outlined`. */
    variant?: ChipVariant;
    /** The accent, any CSS colour. Default: the primary for `filled` and `tonal`, the control border for `outlined`. */
    color?: string;
    /** An icon, dot or logo before the label (or alone). Icons take the chip's ink at 14px. */
    leading?: React.ReactNode;
    /** One line; ends in an ellipsis when the row is too narrow. */
    label?: string;
    /** Makes the chip a button. Without it the chip is a passive label: no hover, no focus, no button semantics. */
    onPressed?: () => void;
    /** Accessible name when there is no `label` (an icon chip) or it needs more context. */
    ariaLabel?: string;
};
/**
 * A compact capsule for a status, a tag or a small action in a dense row (an order's status, its
 * tags, "+ Tag"): the control-small height, a 12px medium label and an optional leading mark. With no
 * `label` it is a square icon chip. The Flutter twin is `Chip`.
 */
export declare const Chip: React.ForwardRefExoticComponent<Omit<React.HTMLAttributes<HTMLElement>, "children" | "color" | "onClick"> & {
    /** `filled`: solid colour with readable ink, a status. `tonal`: a soft tint of the colour, a flag or a set value. `outlined`: an edge only, a tag or a neutral action. Default `outlined`. */
    variant?: ChipVariant;
    /** The accent, any CSS colour. Default: the primary for `filled` and `tonal`, the control border for `outlined`. */
    color?: string;
    /** An icon, dot or logo before the label (or alone). Icons take the chip's ink at 14px. */
    leading?: React.ReactNode;
    /** One line; ends in an ellipsis when the row is too narrow. */
    label?: string;
    /** Makes the chip a button. Without it the chip is a passive label: no hover, no focus, no button semantics. */
    onPressed?: () => void;
    /** Accessible name when there is no `label` (an icon chip) or it needs more context. */
    ariaLabel?: string;
} & React.RefAttributes<HTMLElement>>;
//# sourceMappingURL=chip.d.ts.map
import { type RefObject } from 'react';
interface Measurements {
    availableWidth: number;
    widths: ReadonlyMap<string, number>;
    overflowWidth: number;
}
/**
 * A control's width in layout pixels, fractions included. A rect is painted pixels (glass zooms while
 * it is pressed), and scaling it by the bar's own rounded width would make every measure resize the bar.
 */
export declare function layoutWidth(element: Element): number;
/** Measure the same controls the user sees, including fonts, zoom and loading. */
export declare function useMeasuredActions(host: RefObject<HTMLDivElement | null>, measuringRow: RefObject<HTMLDivElement | null>, revision: unknown): {
    measurements: Measurements | null;
    focusAfterFit: RefObject<string | null>;
};
export {};
//# sourceMappingURL=use_measured_actions.d.ts.map
/** Pure chart math and number formatting (no DOM, no React). */
/** A value axis of round numbers: ticks from 0 to `top`, a 1 / 2 / 2.5 / 5 × 10ⁿ step, at most `maxTicks` intervals.
 * With `whole`, only whole steps: half an order means nothing. */
export type NiceScale = {
    top: number;
    step: number;
    ticks: number[];
};
export declare const scaleFraction: (scale: NiceScale, value: number) => number;
export declare function niceScale(max: number, maxTicks?: number, whole?: boolean): NiceScale;
/** Short figures for axes and tiles: 950, 1.2k, 12k, 1.5M. Latin digits, as the app uses. */
export declare function compactNumber(value: number): string;
/** Grouped figures for a single number shown large: 1,284 · 612,400. */
export declare function groupedNumber(value: number, decimals?: number): string;
/** CSS colour [color] at [alpha] (Color.withValues(alpha:)). */
export declare const withAlpha: (color: string, alpha: number) => string;
/** Color.lerp(a, b, t) as a CSS colour. */
export declare const lerpColor: (a: string, b: string, t: number) => string;
//# sourceMappingURL=scale.d.ts.map
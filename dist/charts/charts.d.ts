import { type ReactNode } from 'react';
import { type Tint } from './tint.js';
import './charts.css';
/** The element's size, kept current with a ResizeObserver. Returns a callback ref and the size. */
export declare function useBoxSize<T extends HTMLElement>(): [(node: T | null) => void, {
    width: number;
    height: number;
}];
/** Width of [text] at [px] in the page font. */
export declare function textWidth(text: string, px: number, weight?: number): number;
/** Which way a change is good for. */
export type DeltaTone = 'positive' | 'negative' | 'neutral';
export interface DeltaChipProps {
    /** The change as text ("12%", "3 pt"). */
    text: string;
    /** Which way the change is good for. Default `neutral`. */
    tone?: DeltaTone;
    /** Shows an up (true) or down (false) arrow; omit for none. */
    up?: boolean;
}
/** A change against the comparison period: "▲ 12%" in a soft chip, green when good, red when bad, grey when flat. */
export declare function DeltaChip({ text, tone, up }: DeltaChipProps): import("react").JSX.Element;
export interface SegmentMeterProps {
    /** Decided share, 0 to 1. */
    decided: number;
    /** Still-open share, 0 to 1, drawn hatched after the decided part. */
    pending: number;
    /** Bar height in px. Default 4. */
    height?: number;
}
/** A two-part bar: the decided share solid, the still-open share hatched. */
export declare function SegmentMeter({ decided, pending, height }: SegmentMeterProps): import("react").JSX.Element;
export interface SparklineProps {
    /** The series, oldest first (it follows the reading direction). */
    values: number[];
    /** A comparison series drawn dashed behind the line. */
    compare?: number[] | null;
    /** Line color, any CSS color. Default `var(--chart-accent, var(--lab-ink))`. */
    color?: string;
    /** Height in px. Default 28. */
    height?: number;
}
/** A small trend line, latest value at the reading end; `compare` draws dashed behind it. */
export declare function Sparkline({ values, compare, color, height }: SparklineProps): import("react").JSX.Element;
export interface StatTileProps {
    /** The metric name. */
    label: string;
    /** A small badge before the label, tinted with the tile's `--chart-accent`. */
    icon?: ReactNode;
    /** This figure's own `--chart-accent` (its badge and chart), any CSS color. */
    hue?: string;
    /** A content tint for `--chart-accent`; wins over `hue`. */
    tint?: Tint;
    /** The figure, already formatted. */
    value: string;
    /** Usually a `DeltaChip`, shown beside the figure. */
    delta?: ReactNode;
    /** A `Sparkline` or any chart under the figure. */
    chart?: ReactNode;
    /** Muted text under the chart, two lines at most. */
    footer?: string | null;
    /** Makes the tile a button. */
    onTap?: () => void;
    /** Outlines the tile. */
    selected?: boolean;
    /** Draws the tile's own surface. Default true. */
    framed?: boolean;
}
/**
 * A metric: label, big figure, a DeltaChip, then an optional chart and a muted footer. `framed` false drops the
 * tile's own surface, for tiles sharing one surface split by FadedRules.
 */
export declare function StatTile({ label, icon, hue, tint, value, delta, chart, footer, onTap, selected, framed, }: StatTileProps): import("react").JSX.Element;
export interface RankedRowProps {
    /** The item name. */
    label: string;
    /** The count, already formatted. */
    value: string;
    /** Share of the track filled, 0 to 1. */
    fraction: number;
    /** A rate shown after the count ("62%"). */
    rate?: string | null;
    /** Colors the rate as bad. */
    rateBad?: boolean;
    /** Fills the bar solid instead of soft. */
    emphasis?: boolean;
    /** Makes the row a button. */
    onTap?: () => void;
}
/** One line of a ranked list: name, a bar for the share, the count and an optional rate flagged when bad. */
export declare function RankedRow({ label, value, fraction, rate, rateBad, emphasis, onTap, }: RankedRowProps): import("react").JSX.Element;
export interface ChartLegendProps {
    /** Entries as `[label, color, dashed]`. */
    items: [string, string, boolean][];
}
/** A color key for chart series. */
export declare function ChartLegend({ items }: ChartLegendProps): import("react").JSX.Element;
export interface FadedRuleProps {
    /** `vertical` stretches to its row's height. Default `vertical`. */
    axis?: 'vertical' | 'horizontal';
    /** Margin at both ends in px. */
    inset?: number;
}
/** A hairline in the line colour fading toward both ends; vertical rules stretch to their row's height. */
export declare function FadedRule({ axis, inset }: FadedRuleProps): import("react").JSX.Element;
/** One part of a ProportionBar or DonutChart. */
export type ProportionPart = {
    label: string;
    value: number;
    color: string;
};
export interface ProportionBarProps {
    /** The segments, in reading order. */
    parts: ProportionPart[];
    /** Bar height in px. Default 10. */
    height?: number;
    /** Index of the part to keep; the others fade. */
    selected?: number | null;
    /** Called with the tapped part index. */
    onTap?: (index: number) => void;
    /** Accessible name; defaults to the parts listed. */
    semanticLabel?: string;
}
/** Shares of a whole as one rounded bar of segments in reading order, 2px apart; a tap reports the part index. */
export declare function ProportionBar({ parts, height, selected, onTap, semanticLabel, }: ProportionBarProps): import("react").JSX.Element;
/** One stacked layer of a BarChart (bottom first). */
export type BarSeries = {
    label: string;
    values: number[];
    color: string;
};
/** A line drawn over the bars, e.g. the comparison period (dashed). */
export type LineSeries = {
    label: string;
    values: number[];
    color: string;
    dashed?: boolean;
};
export interface BarChartProps {
    /** One label per bucket (days, hours). */
    labels: string[];
    /** Stacked layers, bottom first. */
    bars?: BarSeries[];
    /** Lines drawn over the bars. */
    lines?: LineSeries[];
    /** Chart height in px. Default 200. */
    height?: number;
    /** Formats axis values. Default `compactNumber`. */
    formatValue?: (v: number) => string;
    /** The selected bucket; the others fade. Overrides hover. */
    selected?: number | null;
    /** Called with the tapped bucket, or null to clear. */
    onSelect?: (index: number | null) => void;
    /** Accessible name of the chart. */
    semanticLabel?: string;
}
/**
 * Stacked bars over time with optional lines: the kit's daily chart. Time follows the reading direction, the value axis
 * sits on the start edge with round ticks (whole ones when every value is whole); tap or hover selects a bucket and the
 * others fade.
 */
export declare function BarChart({ labels, bars, lines, height, formatValue, selected, onSelect, semanticLabel, }: BarChartProps): import("react").JSX.Element;
export interface DonutChartProps {
    /** The segments, clockwise from the top. */
    parts: ProportionPart[];
    /** Large text in the middle. */
    centerValue?: string;
    /** Caption under the center value. */
    centerLabel?: string;
    /** Ring thickness in px. Default 14. */
    thickness?: number;
    /** Index of the part to keep; the others fade. */
    selected?: number | null;
    /** Accessible name; defaults to the parts listed. */
    semanticLabel?: string;
    /** The ring's side in px. */
    size: number;
}
/** Shares of a whole as a ring, clockwise from the top, with an optional value and caption in the middle. */
export declare function DonutChart({ parts, centerValue, centerLabel, thickness, selected, semanticLabel, size, }: DonutChartProps): import("react").JSX.Element;
export interface HeatmapProps {
    /** `values[row][column]`; columns run in reading order. */
    values: number[][];
    /** One label per row. */
    rowLabels: string[];
    /** The color of the strongest cell, any CSS color. */
    color: string;
    /** Labels by column index. */
    columnLabels?: Record<number, string>;
    /** Gap between cells in px. Default 2. */
    cellGap?: number;
    /** Cell height in px. Default follows the cell width. */
    rowHeight?: number;
    /** Accessible name of the chart. */
    semanticLabel?: string;
}
/**
 * A grid of values shaded from the track colour to [color] (`values[row][column]`); columns run in reading order.
 */
export declare function Heatmap({ values, rowLabels, color, columnLabels, cellGap, rowHeight, semanticLabel, }: HeatmapProps): import("react").JSX.Element;
//# sourceMappingURL=charts.d.ts.map
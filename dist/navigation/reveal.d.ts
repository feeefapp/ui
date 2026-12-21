type Span = {
    top: number;
    bottom: number;
};
/** How far to scroll so `item` sits inside `view`: 0 when it already does, its start wins when it is taller. */
export declare function revealDelta(view: Span, item: Span): number;
/**
 * Brings a sidebar row clear of the sidebar's floating header and footer. Scrolls only the sidebar,
 * never the page, and does nothing for a row outside a `ScaffoldSide`.
 */
export declare function revealInSidebar(row: HTMLElement): void;
export {};
//# sourceMappingURL=reveal.d.ts.map
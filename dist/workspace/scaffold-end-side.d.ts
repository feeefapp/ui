import * as React from 'react';
/**
 * The end-edge panel: the sidebar's glass, with a grip on its start edge. While dragged only the
 * scaffold's width variable changes; React learns the width once, at release.
 */
export declare function ScaffoldEndSide({ shell, open, glass, label, resizeLabel, resizable, width, min, max, reset, onWidthChange, children, }: {
    shell: React.RefObject<HTMLElement | null>;
    open: boolean;
    glass: boolean;
    label: string;
    resizeLabel: string;
    resizable: boolean;
    width: number;
    min: number;
    max: number;
    reset: number;
    onWidthChange: (width: number) => void;
    children: React.ReactNode;
}): React.JSX.Element;
//# sourceMappingURL=scaffold-end-side.d.ts.map
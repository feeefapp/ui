/** Small controls every panel of the editor shares. */
import * as React from 'react';
export declare const SWATCHES: readonly ["#ffffff", "#17261b", "#e5322d", "#ff9500", "#ffe14d", "#34c759", "#1f7ae0", "#af52de"];
/** A named slider with its value at the end. `origin` 0 makes it go both ways. */
export declare function Dial({ label, value, min, max, origin, text, onChange, onCommit }: {
    label: string;
    value: number;
    min?: number;
    max?: number;
    origin?: number;
    text?: (value: number) => string;
    onChange: (value: number) => void;
    onCommit: () => void;
}): React.JSX.Element;
export declare const signed: (value: number) => string;
/** A row of colours, ending in one that mixes any other. `clear` adds "see-through" before them. */
export declare function Swatches({ label, value, clear, onChange, onCommit }: {
    label: string;
    value: string | null;
    clear?: boolean;
    onChange: (color: string | null, live: boolean) => void;
    onCommit: () => void;
}): React.JSX.Element;
/** A tile with a picture of what it does over its name. */
export declare function Tile({ label, active, children, ...props }: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    label: string;
    active?: boolean;
    children: React.ReactNode;
}): React.JSX.Element;
//# sourceMappingURL=controls.d.ts.map
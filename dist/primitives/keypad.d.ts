import * as React from 'react';
import './keypad.css';
export type KeypadProps = {
    /** Called with the figure on the key, or with `extraKey`. */
    onKey: (key: string) => void;
    /** Called by the delete key. */
    onDelete: () => void;
    /** The key left of 0: `00` for amounts, `.` for decimals. Empty when missing. */
    extraKey?: string;
    /** Height of each key in px. Default 64. */
    keyHeight?: number;
    /** Makes every key inert. */
    disabled?: boolean;
    className?: string;
};
/**
 * A phone's number keys, big enough for a thumb: amounts at a till, PIN codes. It keeps no text; the
 * host adds what `onKey` gives and removes the last figure on `onDelete`. The keys stay in 1 2 3
 * order in every language, like on a phone. The twin of the Flutter `Keypad`.
 */
export declare function Keypad({ onKey, onDelete, extraKey, keyHeight, disabled, className }: KeypadProps): React.JSX.Element;
//# sourceMappingURL=keypad.d.ts.map
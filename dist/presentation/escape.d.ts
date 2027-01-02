import type * as React from 'react';
/**
 * Escape (or Android's back) on a native `<dialog>` the app opens and closes itself. Chrome closes a modal dialog on
 * its own at a second Escape in a row, after a `cancel` that can't be prevented, which left the surface mounted and
 * invisible: the key is taken first, and a dialog Chrome closed is shown again.
 */
export declare function dialogEscape({ modal, hidden, onEscape }: {
    modal: boolean;
    hidden?: boolean;
    onEscape: () => void;
}): {
    onKeyDown: (event: React.KeyboardEvent) => void;
    onCancel: (event: React.SyntheticEvent) => void;
    onClose: (event: React.SyntheticEvent<HTMLDialogElement>) => void;
};
//# sourceMappingURL=escape.d.ts.map
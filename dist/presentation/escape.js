/**
 * Escape (or Android's back) on a native `<dialog>` the app opens and closes itself. Chrome closes a modal dialog on
 * its own at a second Escape in a row, after a `cancel` that can't be prevented, which left the surface mounted and
 * invisible: the key is taken first, and a dialog Chrome closed is shown again.
 */
export function dialogEscape({ modal, hidden, onEscape }) {
    return {
        onKeyDown: (event) => {
            if (event.key !== 'Escape' || !modal || event.defaultPrevented || event.nativeEvent.isComposing)
                return;
            event.preventDefault();
            event.stopPropagation();
            onEscape();
        },
        onCancel: (event) => {
            event.preventDefault();
            event.stopPropagation();
            onEscape();
        },
        onClose: (event) => {
            const dialog = event.currentTarget;
            if (event.target !== dialog || dialog.open || hidden || !modal || !dialog.isConnected)
                return;
            dialog.showModal();
        },
    };
}
//# sourceMappingURL=escape.js.map
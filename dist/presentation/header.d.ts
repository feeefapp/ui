import * as React from 'react';
import './presentation.css';
export type PresentationHeaderProps = {
    /** The title, as plain text at the start (no glass: only controls float in glass). Omit for none. */
    title?: React.ReactNode;
    /** Custom content at the start instead of the title (a search field, a back button with a heading). */
    leading?: React.ReactNode;
    /** Id for the title heading, so the surface can be labelled by it. */
    titleId?: string;
    /** More bubbles before the close bubble: a Reset, a Done, a view switch. */
    trailing?: React.ReactNode;
    /** Shows the close bubble at the end and is called when it is pressed. */
    onClose?: () => void;
    /** Accessible name of the close button. Default “Close”. */
    closeLabel?: string;
    /** Disables the close button (while a save runs, say). A leaving surface keeps its look: closing twice does nothing. */
    closeDisabled?: boolean;
    className?: string;
};
/**
 * The floating header of a presentation surface (Modal, Sheet): the title as plain text at the
 * start, optional trailing bubbles and a close bubble at the end. The bubbles are glass in one
 * `GlassScope` so they merge and share light; the title is not a control, so it has no glass. Put it in a `PresentationBody` `top` slot; it renders nothing when it has
 * nothing to show.
 */
export declare function PresentationHeader({ title, leading, titleId, trailing, onClose, closeLabel, closeDisabled, className, }: PresentationHeaderProps): React.JSX.Element | null;
type CloseSlot = {
    label: string;
    onClose: () => void;
    /** The bar that shows the close bubble now: the first one that claimed it. */
    owner: symbol | null;
    claim: (key: symbol) => () => void;
};
/**
 * A Sheet or Modal with no title, leading or trailing would give its close bubble a row of its
 * own, above the content's own top bar (a `ScaffoldAppBar`, a search row). Instead the first such
 * bar in the content takes the bubble (`PresentationCloseBubble`) and the header row goes away.
 * `enabled` is false when the header has anything else to show; the provider then still blocks an
 * outer presentation's slot, since portals inherit context. Kit-internal (Sheet, Modal).
 */
export declare function usePresentationCloseSlot(enabled: boolean, label: string, onClose: () => void): {
    value: CloseSlot | null;
    claimed: boolean;
};
/** Provides a `usePresentationCloseSlot` value to the content. Kit-internal. */
export declare const PresentationCloseSlot: React.Provider<CloseSlot | null>;
/**
 * The close bubble of the Sheet or Modal around it, for a top bar of the content's own: it shows
 * only when that presentation has no title (so no header row of its own), and only in the first
 * bar that asks. Renders nothing elsewhere. `ScaffoldAppBar` puts it at its end by itself; put it
 * at the end of any other bar that opens a sheet's content (a search row, a wizard step's bar).
 */
export declare function PresentationCloseBubble({ className }: {
    className?: string;
}): React.JSX.Element | null;
/** The close bubble: one glass group holding the close button. Kit-internal (header and a sheet's pane). */
export declare function CloseBubble({ label, disabled, onClose, className, }: {
    label: string;
    disabled?: boolean;
    onClose: () => void;
    className?: string;
}): React.JSX.Element;
export {};
//# sourceMappingURL=header.d.ts.map
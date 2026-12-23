import * as React from 'react';
import { type MediaSize } from './media-viewer-model.js';
import './media-viewer.css';
/** Something `MediaViewer` can show: a picture (`src`) or anything that draws itself (`render`, a video). */
export type MediaViewerItem = {
    /** Ties the item to the `MediaViewerSource` it grows out of and goes back to. */
    id: string;
    /** What it is, for screen readers. */
    label: string;
    /** Its own width and height; only their ratio matters. Unknown, a picture takes its own once read. */
    size?: MediaSize | null;
    /** Who sent it, in the top bar. */
    title?: string;
    /** When, under the title. */
    subtitle?: string;
    /** Words under it. */
    caption?: string | null;
} & ({
    /** The picture's address, or how to read it when it first comes near the screen. */
    src: string | (() => Promise<string>);
    /** A tiny preview shown, blurred, until the picture is here. */
    placeholder?: string;
    render?: never;
    controls?: never;
} | {
    /** Fills the box it is given; `active` is true while it is the item on screen (a video plays only then). */
    render: (active: boolean) => React.ReactNode;
    /** A row over the bottom edge that hides with the bars (a video's timeline). */
    controls?: React.ReactNode;
    src?: never;
    placeholder?: never;
});
export type MediaViewerSourceProps = React.HTMLAttributes<HTMLSpanElement> & {
    /** The `id` of the item this is the thumbnail of. */
    id: string;
    /** Corner radius the thumbnail is drawn with. Default: the element's own (it inherits its parent's). */
    radius?: number;
};
/** The thumbnail of a `MediaViewer` item on the page. The viewer grows out of it, and closing puts the media back in it. */
export declare function MediaViewerSource({ id, radius, className, ...props }: MediaViewerSourceProps): React.JSX.Element;
export type MediaViewerProps = {
    /** What a swipe or the arrow keys move between. */
    items: readonly MediaViewerItem[];
    /** The item shown first. Default 0. */
    initialIndex?: number;
    /** Called once the viewer has closed; unmount it then. */
    onClose: () => void;
    /** Buttons that end the top bar, for the item on screen. */
    actions?: (item: MediaViewerItem) => React.ReactNode;
};
/**
 * Pictures and videos over the whole screen, like the photo library of a phone: the media grows out of its
 * `MediaViewerSource`; a swipe (or an arrow key) goes to the next one; a pinch, a double tap or the wheel zooms; a tap hides
 * the bars; a pull down (or Escape, or the close button) puts it back. Mount it to open it, and unmount it in `onClose`.
 */
export declare function MediaViewer({ items, initialIndex, onClose, actions }: MediaViewerProps): React.JSX.Element | null;
//# sourceMappingURL=media-viewer.d.ts.map
import * as React from 'react';
import { type AiRequest } from './context.js';
import { type EditDocument } from './document.js';
import { EditResult } from './pictures.js';
import { type EditorPreset, type EditorPresetName } from './presets.js';
import type { EditorFont } from './text-layout.js';
import './image-editor.css';
export type ImageEditorProps = {
    /** The photo to edit: its address or its bytes. Ignored with `document`. */
    source?: string | Blob;
    /** An edit saved before (`EditResult.save`): it opens with every layer as it was. */
    document?: EditDocument;
    /** The new pictures of a `document` that was not saved yet (`EditResult.assets`). */
    assets?: ReadonlyMap<string, Blob>;
    /** Which tools there are: `product` (all, the default), `story`, `crop`, `markup`, or your own. */
    preset?: EditorPresetName | EditorPreset;
    /** Called by Done with the result. The button waits for the promise; close the editor in it. */
    onDone: (result: EditResult) => void | Promise<void>;
    /** Called when the person leaves without keeping the edit. Unmount the editor in it. */
    onClose: () => void;
    /** Opens your picture picker for "Photo"; null when nothing was chosen. Without it the device's own opens. */
    onPickImage?: () => Promise<Blob | string | null>;
    /** Makes an AI edit. Without it the editor shows no AI. */
    onAi?: (request: AiRequest) => Promise<Blob | string>;
    /** Fonts for words. Default: the kit's two. Keep the ids, saved edits name them. */
    fonts?: readonly EditorFont[];
    /** Reads a picture's address when a plain `fetch` can't. */
    loadPicture?: (url: string) => Promise<Blob>;
    /** Text of the button that finishes. Default "Done". */
    doneLabel?: string;
};
/**
 * Edits a picture over the whole screen: crop, colours, words, drawing, badges, pictures on top and AI, each in one
 * row of tools. Tap anything on the photo to change it. The photo itself stays as it was: `onDone` gets the finished
 * picture and a document that opens again with every layer. The Flutter twin is `showImageEditor`.
 */
export declare function ImageEditor(props: ImageEditorProps): React.JSX.Element;
//# sourceMappingURL=image-editor.d.ts.map
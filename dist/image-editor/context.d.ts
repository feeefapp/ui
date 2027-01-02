/** What the panels of one open editor share. */
import * as React from 'react';
import type { EditorState, ImageEditorController } from './controller.js';
import type { TextMeasurer } from './paint.js';
import type { PictureStore } from './pictures.js';
/** What an AI edit asks for. Resolve with the new picture's bytes or address. */
export type AiRequest = {
    /** `ask` follows `prompt`; `erase` fills what `mask` covers; `remove-background` leaves only the subject. */
    action: 'ask' | 'remove-background' | 'erase';
    /** The person's own words; empty for the other two. */
    prompt: string;
    /** The photo (or the selected picture) without the layers over it. */
    image: Blob;
    /** With `erase`: a PNG as large as `image`, white where it should change. */
    mask?: Blob;
    /** What is changed: the photo, or a picture placed on it. */
    target: 'photo' | 'layer';
    /** Aborted when the person cancels or closes the editor. */
    signal: AbortSignal;
};
export type Editor = {
    editor: ImageEditorController;
    state: EditorState;
    pictures: PictureStore;
    text: TextMeasurer;
    /** The crop shapes offered: a name key or its own numbers, and width / height. */
    ratios: readonly EditorRatio[];
    /** The photo is see-through somewhere. */
    cutOut: boolean;
    /** Runs an AI edit on the photo or the selected picture; null when the app has no AI. */
    ask: ((request: Pick<AiRequest, 'action' | 'prompt'>) => Promise<void>) | null;
    /** What the AI is doing, until it is done or cancelled. */
    busy: boolean;
    /** Opens the app's picture picker, or the device's. */
    pickImage: () => void;
    /** Starts typing in the selected text. */
    editText: (id: string) => void;
    textField: React.RefObject<HTMLTextAreaElement | null>;
};
export type EditorRatio = {
    label: string;
    ratio: number | null | 'original';
};
export declare const EditorProvider: React.Provider<Editor | null>;
export declare const useEditor: () => Editor;
//# sourceMappingURL=context.d.ts.map
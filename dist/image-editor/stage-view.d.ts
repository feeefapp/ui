import type { ImageEditorController } from './controller.js';
import { type Box } from './geometry.js';
import { type TextMeasurer } from './paint.js';
import type { PictureStore } from './pictures.js';
export type StageOptions = {
    /** Shows the photo without its colours, to compare. */
    compare: boolean;
    /** The space nothing floats over, in the canvas's own pixels. */
    room: Box;
};
type Events = {
    editText: (id: string) => void;
    /** After each paint: where the selection is on screen, or null (none, or being dragged). */
    painted: (selection: Box | null) => void;
};
export declare class StageView {
    private canvas;
    private editor;
    private pictures;
    private text;
    private events;
    private context;
    private options;
    private zoom;
    private pointers;
    private gesture;
    private guides;
    private lastTap;
    private frame;
    private grader;
    private graded;
    /** The view now on screen, and the one it is leaving while it moves to a new place. */
    private shown;
    private leaving;
    private travel;
    private layout;
    private stop;
    private checker;
    constructor(canvas: HTMLCanvasElement, editor: ImageEditorController, pictures: PictureStore, text: TextMeasurer, events: () => Events);
    destroy(): void;
    setOptions(options: Partial<StageOptions>): void;
    invalidate: () => void;
    /** Back to the whole picture. */
    resetZoom(): void;
    private get cropping();
    private target;
    /** The view to paint: still where a finger holds it, moving when the space around it changed. */
    private view;
    private photo;
    private paint;
    private paintCrop;
    private paintSelection;
    private local;
    private inPicture;
    private inPhoto;
    private get scale();
    private layerUnder;
    private gripUnder;
    private cropHandle;
    private two;
    private fromMiddle;
    private down;
    private move;
    private up;
    private wheel;
    private cursorAt;
}
export {};
//# sourceMappingURL=stage-view.d.ts.map
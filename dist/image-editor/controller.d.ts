/** The editor's state: the document, its history, what is selected and which tool is open. No DOM; twin `controller.dart`. */
import { type Adjust, type Brush, type EditDocument, type EditFrame, type EditLayer, type ImageLayer, type ShapeKind, type TextLayer, type TextStyle } from './document.js';
import { type Placed, type Point } from './geometry.js';
export declare const EDITOR_TOOLS: readonly ["ai", "crop", "adjust", "filters", "text", "draw", "add"];
export type EditorTool = (typeof EDITOR_TOOLS)[number];
/** What the draw tool does next. */
export type DrawMode = Brush | ShapeKind;
export type Pen = {
    mode: DrawMode;
    color: string;
    width: number;
};
export type EditorState = {
    doc: EditDocument;
    tool: EditorTool | null;
    selected: string | null;
    pen: Pen;
    /** Painting what the AI should erase; null when it is not. */
    mask: {
        width: number;
        points: number[];
    }[] | null;
    canUndo: boolean;
    canRedo: boolean;
};
export declare class ImageEditorController {
    private listeners;
    private past;
    private future;
    /** The document before a movement that is still going on. */
    private before;
    private state;
    constructor(doc: EditDocument, tool?: EditorTool | null);
    getState: () => EditorState;
    subscribe: (listener: () => void) => () => undefined;
    private set;
    get doc(): EditDocument;
    get selected(): EditLayer | null;
    /** The unit new things are sized in: the kept picture's shorter side. */
    get unit(): number;
    /** Changes the document. `live` while a finger or slider is still moving: the whole movement is one step back. */
    change(next: EditDocument | ((doc: EditDocument) => EditDocument), live?: boolean): void;
    /** Ends a live change. */
    commit(): void;
    private travel;
    undo: () => void;
    redo: () => void;
    /** Opens a tool, or closes it when it is open. */
    openTool(tool: EditorTool | null): void;
    select(id: string | null): void;
    setPen: (pen: Partial<Pen>) => void;
    setMask: (mask: EditorState["mask"]) => void;
    setFrame: (next: EditFrame, live?: boolean) => void;
    /** Holds the crop to a shape, or around the whole photo with `pad`. */
    setRatio(ratio: number | null, pad?: boolean): void;
    setAdjust(key: keyof Adjust, value: number, live?: boolean): void;
    setFilter: (filter: EditDocument["filter"], live?: boolean) => void;
    setBackground: (background: string | null) => void;
    /** Puts another picture under the layers (an AI result). One of another shape starts from its full frame. */
    replacePhoto(source: string, width: number, height: number): void;
    private layers;
    /** Where a new layer goes: the middle of what is kept, upright as it is seen. */
    private middle;
    private add;
    addText(text: string, style?: TextStyle, look?: Partial<TextLayer>): void;
    addEmoji(text: string): void;
    addImage(source: string, width: number, height: number): void;
    update<T extends EditLayer>(id: string, patch: Partial<T>, live?: boolean): void;
    /** Puts a layer where it should be seen. */
    move(layer: EditLayer, to: Pick<Placed, 'x' | 'y' | 'rotation' | 'scale'>, live?: boolean): void;
    nudge(dx: number, dy: number): void;
    remove(id: string): void;
    duplicate(id: string): void;
    /** Moves a layer in the stack; 0 is the back. */
    reorder(from: number, to: number): void;
    toFront: (id: string) => void;
    /** Starts a stroke at `at` (in the kept picture). Strokes drawn one after another are one layer. */
    beginStroke(at: Point): void;
    /** Goes on with it: `points` are the new ones, `start` where it began. */
    extendStroke(points: readonly Point[], start: Point): void;
    /** Ends it. A shape too small to see was a tap: it is dropped. */
    endStroke(): void;
    /** Drops a stroke that turned out to be a pinch. */
    cancelLive(): void;
    /** Swaps an image layer's picture (an AI result), keeping its width. */
    replaceImage(layer: ImageLayer, source: string, width: number, height: number): void;
}
//# sourceMappingURL=controller.d.ts.map
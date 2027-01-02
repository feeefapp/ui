/** Paints an edit document on a canvas: the same code for the screen and for the exported picture. Twin `paint.dart`. */
import type { EditDocument, EditLayer, EmojiLayer, Stroke, TextLayer } from './document.js';
import { type Box, type Matrix } from './geometry.js';
import { type EditorFont, type TextLayout } from './text-layout.js';
/** Measures words in the editor's fonts and remembers the result until a font arrives. */
export declare class TextMeasurer {
    readonly fonts: readonly EditorFont[];
    private context;
    private layouts;
    private ready;
    constructor(fonts?: readonly EditorFont[]);
    css: (layer: TextLayer) => string;
    layout: (layer: TextLayer) => TextLayout;
    words: (layer: TextLayer | EmojiLayer) => {
        width: number;
        height: number;
    };
    box: (layer: EditLayer) => Box;
    /** Resolves once every font in `doc` can be drawn; true when one just arrived, so what was measured before is stale. */
    load(doc: EditDocument): Promise<boolean>;
}
type Context = CanvasRenderingContext2D;
/** One stroke, smoothed through the middles of its points. */
export declare function strokePath(ctx: Context, points: readonly number[]): void;
export declare function paintStroke(ctx: Context, stroke: Stroke, scale: number): void;
/** Paints several overlapping things as one, then puts them down with one opacity. */
export declare function grouped(ctx: Context, opacity: number, paint: (ctx: Context) => void): void;
export type PaintInput = {
    doc: EditDocument;
    /** From the kept picture to the canvas's pixels. */
    view: Matrix;
    /** The photo with its colours already graded. */
    photo: CanvasImageSource;
    /** An image layer's picture, once it is loaded. */
    image: (source: string) => CanvasImageSource | undefined;
    text: TextMeasurer;
    /** False shows the photo beyond the crop too. Default true. */
    clip?: boolean;
    /** Paints behind everything, where the picture is see-through. */
    behind?: (ctx: Context) => void;
};
export declare function paintDocument(ctx: Context, { doc, view, photo, image, text, clip, behind }: PaintInput): void;
export {};
//# sourceMappingURL=paint.d.ts.map
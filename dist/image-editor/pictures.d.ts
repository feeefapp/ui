/** The bytes behind a document: loads its pictures, holds new ones as `asset:<id>`, and renders the result. Twin `pictures.dart`. */
import { type EditDocument } from './document.js';
import { type Picture } from './grader.js';
import { TextMeasurer } from './paint.js';
export declare class PictureStore {
    /** Pictures are worked on at most this large; it is also the largest export. */
    readonly maxSide: number;
    private fetchSource;
    private blobs;
    private pictures;
    private loading;
    private urls;
    constructor(
    /** Pictures are worked on at most this large; it is also the largest export. */
    maxSide?: number, fetchSource?: (url: string) => Promise<Blob>);
    /** Keeps a picture's bytes and returns its `asset:` source. */
    add(blob: Blob, id?: string): string;
    /** The bytes of a source, read when they are not here yet. */
    blob(source: string): Promise<Blob>;
    get: (source: string) => Picture | undefined;
    load(source: string): Promise<Picture>;
    loadAll: (doc: EditDocument) => Promise<Picture[]>;
    /** The new pictures a document uses, by source: what to upload before saving it. */
    assets: (doc: EditDocument) => Map<string, Blob>;
    dispose(): void;
}
export type RenderOptions = {
    /** Longest side of the result, in pixels. Default: as large as the kept part of the photo. */
    maxSide?: number;
    /** Default: PNG when something is see-through, JPEG when nothing is. */
    type?: 'image/png' | 'image/jpeg' | 'image/webp';
    /** 0 to 1, for JPEG and WebP. Default 0.92. */
    quality?: number;
};
/** Paints the document at full size. */
export declare function renderCanvas(doc: EditDocument, pictures: PictureStore, text: TextMeasurer, maxSide?: number): Promise<HTMLCanvasElement>;
/** Whether any of a picture is see-through. */
export declare function seeThrough(canvas: Picture): boolean;
/** What the editor hands back: the document, and the picture when it is asked for. */
export declare class EditResult {
    readonly document: EditDocument;
    private pictures;
    private text;
    constructor(document: EditDocument, pictures: PictureStore, text: TextMeasurer);
    get width(): number;
    get height(): number;
    /** New pictures the document refers to as `asset:<id>`. */
    get assets(): Map<string, Blob>;
    /** The finished picture. */
    toBlob({ maxSide, type, quality }?: RenderOptions): Promise<Blob>;
    /** The document ready to keep: `upload` stores each new picture and returns its address. */
    save(upload: (blob: Blob) => Promise<string>): Promise<EditDocument>;
}
/** Renders a saved document without opening the editor. */
export declare function renderDocument(doc: EditDocument, options?: RenderOptions & {
    fonts?: TextMeasurer['fonts'];
    loadPicture?: (url: string) => Promise<Blob>;
}): Promise<Blob>;
/** What the AI is given: a picture at the size the editor works on, and the strokes over it as a mask (white is to change). */
export declare function pictureForAi(pictures: PictureStore, source: string, strokes: readonly {
    width: number;
    points: number[];
}[] | null, photoWidth: number): Promise<{
    image: Blob;
    mask?: undefined;
} | {
    image: Blob;
    mask: Blob;
}>;
//# sourceMappingURL=pictures.d.ts.map
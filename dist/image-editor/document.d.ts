/**
 * The edit document: everything done to a picture, as plain JSON. The picture itself is never touched, so a saved
 * document opens again with every layer still movable. React and Flutter read and write the same document
 * (`flutter/lib/image_editor/document.dart`); docs/engineering/image-editor.md has the format.
 *
 * Lengths and positions are in the photo's own pixels with the origin at its centre, angles in degrees clockwise.
 */
export declare const EDIT_VERSION = 1;
/** The part of the photo that is kept, and how it is turned. */
export type EditFrame = {
    /** Quarter turns clockwise. */
    turns: 0 | 1 | 2 | 3;
    /** Mirrored left to right, before it is turned. */
    flip: boolean;
    /** Straightening, -45 to 45. */
    angle: number;
    /** What is kept, in the turned photo: its centre (from the photo's centre) and its size. */
    crop: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    /** The shape the crop is held to (width / height), or null when free. */
    ratio: number | null;
    /** The whole photo stays and the crop may be larger than it: the background shows around it. */
    pad: boolean;
};
/** Colour settings, each -1 to 1 with 0 as the photo is (fade, sharpness and vignette only go up). */
export declare const ADJUSTMENTS: readonly ["brightness", "contrast", "saturation", "warmth", "shadows", "highlights", "sharpness", "fade", "vignette"];
export type Adjustment = (typeof ADJUSTMENTS)[number];
export type Adjust = Partial<Record<Adjustment, number>>;
type LayerBase = {
    id: string;
    /** Where its centre is. */
    x: number;
    y: number;
    rotation: number;
    scale: number;
    opacity: number;
    hidden?: boolean;
    locked?: boolean;
};
/** How words are set: bare, on a filled or see-through label, outlined, or on a price badge. */
export declare const TEXT_STYLES: readonly ["plain", "label", "soft", "outline", "burst", "tag", "circle"];
export type TextStyle = (typeof TEXT_STYLES)[number];
export type TextLayer = LayerBase & {
    type: 'text';
    text: string;
    /** Font size. */
    size: number;
    /** Id of one of the editor's fonts. */
    font: string;
    weight: number;
    color: string;
    /** The label, badge or outline behind the words. */
    accent: string;
    style: TextStyle;
    align: 'start' | 'center' | 'end';
    /** Lines wrap at this width; null keeps them as typed. */
    width: number | null;
};
export type EmojiLayer = LayerBase & {
    type: 'emoji';
    text: string;
    size: number;
};
export type ImageLayer = LayerBase & {
    type: 'image';
    source: string;
    width: number;
    height: number;
    /** Corner radius, as a share of the shorter side (0 to 0.5). */
    radius: number;
};
export declare const SHAPES: readonly ["arrow", "line", "rect", "ellipse"];
export type ShapeKind = (typeof SHAPES)[number];
export type ShapeLayer = LayerBase & {
    type: 'shape';
    kind: ShapeKind;
    /** An arrow or a line runs along its width, toward +x; its height is 0. */
    width: number;
    height: number;
    /** How far an arrow or line bows, as a share of its length. */
    bend: number;
    color: string;
    stroke: number;
    filled: boolean;
};
export declare const BRUSHES: readonly ["pen", "marker", "neon", "eraser"];
export type Brush = (typeof BRUSHES)[number];
/** One movement of the finger. `points` is x, y, x, y… from the layer's centre. */
export type Stroke = {
    brush: Brush;
    color: string;
    width: number;
    points: number[];
};
export type DrawingLayer = LayerBase & {
    type: 'drawing';
    strokes: Stroke[];
};
export type EditLayer = TextLayer | EmojiLayer | ImageLayer | ShapeLayer | DrawingLayer;
export type EditDocument = {
    version: typeof EDIT_VERSION;
    /** The photo: an address, or `asset:<id>` for bytes the editor holds. */
    photo: {
        source: string;
        width: number;
        height: number;
    };
    frame: EditFrame;
    /** Behind see-through parts and around a padded photo; null leaves them see-through. */
    background: string | null;
    adjust: Adjust;
    filter: {
        id: string;
        strength: number;
    } | null;
    /** Back to front. */
    layers: EditLayer[];
};
export declare const fullFrame: (width: number, height: number) => EditFrame;
export declare const createDocument: (source: string, width: number, height: number) => EditDocument;
/** True when nothing was done to the photo. */
export declare const isUntouched: (doc: EditDocument) => boolean;
/** An id unique in one document, also after it was saved and opened again. */
export declare const layerId: () => string;
/** The defaults every new layer starts from. */
export declare const layerBase: () => {
    id: string;
    x: number;
    y: number;
    rotation: number;
    scale: number;
    opacity: number;
};
/**
 * Reads a saved document. Anything missing or out of range takes its default and a layer of an unknown type is left out;
 * null when it is not an edit document, or was written by a newer editor.
 */
export declare function parseDocument(value: unknown): EditDocument | null;
/** Every picture a document needs: the photo and its image layers. */
export declare const documentSources: (doc: EditDocument) => string[];
/** The document with its pictures at other addresses (`asset:` ones after they were uploaded). */
export declare const withSources: (doc: EditDocument, to: (source: string) => string) => EditDocument;
export {};
//# sourceMappingURL=document.d.ts.map
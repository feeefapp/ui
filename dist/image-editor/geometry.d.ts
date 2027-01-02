/** Where things are: the photo's own space (see document.ts), the kept frame, and the screen. Pure; twin `geometry.dart`. */
import type { DrawingLayer, EditDocument, EditFrame, EditLayer, ShapeLayer } from './document.js';
export type Point = {
    x: number;
    y: number;
};
export type Box = {
    x: number;
    y: number;
    width: number;
    height: number;
};
/** x' = a x + c y + e, y' = b x + d y + f: the order of `CanvasRenderingContext2D.setTransform`. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
export declare const multiply: (m: Matrix, n: Matrix) => Matrix;
export declare function invert(m: Matrix): Matrix;
export declare const apply: (m: Matrix, p: Point) => Point;
/** Moves to `x`, `y`, turns by `rotation` degrees and scales; `mirror` flips left to right first. */
export declare const placement: (x: number, y: number, rotation: number, scale: number, mirror?: boolean) => Matrix;
/** -180 to 180. */
export declare const normalAngle: (degrees: number) => number;
export declare const frameAngle: (frame: EditFrame) => number;
/** The photo's size once it is turned. */
export declare const turnedSize: (doc: EditDocument) => {
    width: number;
    height: number;
};
/** From the photo to the turned photo, both centred on the photo's centre: what the crop is measured in. */
export declare const turnMatrix: (frame: EditFrame) => Matrix;
/** From the photo to the kept picture, whose top left is 0, 0. */
export declare function frameMatrix(frame: EditFrame): Matrix;
/** A layer as the kept picture shows it. Words and pictures are never mirrored; drawings and arrows turn with the photo. */
export type Placed = {
    x: number;
    y: number;
    rotation: number;
    scale: number;
    mirror: boolean;
};
export declare function place(layer: EditLayer, frame: EditFrame): Placed;
/** The other way: what a layer's own position must be to be seen there. */
export declare function unplace(placed: Pick<Placed, 'x' | 'y' | 'rotation'>, frame: EditFrame): {
    x: number;
    y: number;
    rotation: number;
};
export declare const placedMatrix: (p: Placed) => Matrix;
/** The smallest upright box around the turned photo. */
export declare function turnedBounds(doc: EditDocument): {
    width: number;
    height: number;
};
/** The crop moved and, when it must be, shrunk around its centre until it lies inside the photo. */
export declare function insideCrop(doc: EditDocument, crop: EditFrame['crop']): EditFrame['crop'];
/** The largest crop of a shape (the photo's own when null); with `pad`, the smallest one around the whole photo. */
export declare function cropFor(doc: EditDocument, ratio: number | null): EditFrame['crop'];
/** A quarter turn clockwise; the crop turns with the photo. */
export declare function turnedFrame(frame: EditFrame): EditFrame;
/** Mirrored as it is seen. */
export declare const flippedFrame: (frame: EditFrame) => EditFrame;
export type CropHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'move';
/** The crop after a drag of (`dx`, `dy`) on one of its handles, held to the shape and inside the photo. */
export declare function draggedCrop(doc: EditDocument, start: EditFrame['crop'], handle: CropHandle, dx: number, dy: number, min: number): EditFrame['crop'];
/** The middle of an arrow or line, where it bows most. */
export declare const bendPoint: (layer: ShapeLayer) => Point;
/** A point on an arrow or line, 0 at its start and 1 at its tip. */
export declare function curvePoint(layer: ShapeLayer, t: number): Point;
/** What a drawing covers, from its centre. */
export declare function strokesBounds(layer: DrawingLayer): Box;
/** The drawing with its centre in its middle again, so it turns and grows around it. It looks the same. */
export declare function recentred(layer: DrawingLayer): DrawingLayer;
/** A layer's box before it is placed; `words` measures the ones that hold text. */
export declare function layerBox(layer: EditLayer, words: (layer: Extract<EditLayer, {
    text: string;
}>) => {
    width: number;
    height: number;
}): Box;
/** Whether `p` (in the layer's own space) touches it, give or take `slop`. Lines and drawings answer on their ink, not their box. */
export declare function touches(layer: EditLayer, box: Box, p: Point, slop: number): boolean;
/** The view that fits `size` in the middle of `room` (the stage without what floats over it), zoomed and moved by the person. */
export declare function fitMatrix(size: {
    width: number;
    height: number;
}, room: Box, zoom: {
    scale: number;
    x: number;
    y: number;
}): Matrix;
//# sourceMappingURL=geometry.d.ts.map
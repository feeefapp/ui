/** The grips of the selected layer and what dragging them does. Pure; twin `handles.dart`. */
import type { EditLayer } from './document.js';
import { type Box, type Matrix, type Placed, type Point } from './geometry.js';
import type { ImageEditorController } from './controller.js';
export type Grip = 'nw' | 'ne' | 'se' | 'sw' | 'w' | 'e' | 'start' | 'end' | 'bend';
export type Grips = {
    points: [Grip, Point][];
    outline: Point[];
};
/** Where the grips are on screen. `matrix` takes the layer there; a small layer gets room around it for a finger. */
export declare function gripsOf(layer: EditLayer, box: Box, matrix: Matrix): Grips;
/** The grip under `p`, the nearest when several are. */
export declare function gripAt(grips: Grips, p: Point, reach: number): Grip | null;
/** Straightens an angle that is nearly upright, level or diagonal. */
export declare function snapAngle(degrees: number, within?: number): number;
/** Drags a grip of `layer` (as it was when the drag began) from `from` to `to`, both in the kept picture. */
export declare function dragGrip(editor: ImageEditorController, layer: EditLayer, grip: Grip, from: Point, to: Point): void;
/** Two fingers on a layer: it follows, grows and turns with them. */
export declare function pinchLayer(editor: ImageEditorController, layer: EditLayer, by: {
    dx: number;
    dy: number;
    scale: number;
    turn: number;
}): void;
/** Holds a moved layer's centre to the picture's middle when it is near; says which guides to show. */
export declare function snapCentre(at: Point, size: {
    width: number;
    height: number;
}, within: number): Point & {
    guides: {
        x: boolean;
        y: boolean;
    };
};
/** The topmost layer under `p` (in the kept picture), skipping hidden and locked ones. */
export declare function layerAt(editor: ImageEditorController, boxOf: (layer: EditLayer) => Box, p: Point, slop: number, touches: (layer: EditLayer, box: Box, p: Point, slop: number) => boolean): EditLayer | null;
export declare const layerMatrix: (view: Matrix, placed: Placed) => Matrix;
//# sourceMappingURL=handles.d.ts.map
/** Runs a `Grade` over the photo: on the GPU, or pixel by pixel where there is none. Twin: `shaders/photo_grade.frag`. */
import { type Grade } from './grade.js';
export type Picture = (HTMLImageElement | HTMLCanvasElement) & CanvasImageSource;
export declare const pictureSize: (picture: Picture) => {
    width: number;
    height: number;
};
/** Grades pictures, one at a time. It keeps the last one on the GPU, so moving a slider only redraws. */
export declare class Grader {
    private gpu;
    private loaded;
    /** The picture in its new colours at `width` × `height`, on `into` or a new canvas. */
    grade(picture: Picture, grade: Grade, width: number, height: number, into?: HTMLCanvasElement): HTMLCanvasElement;
    dispose(): void;
}
//# sourceMappingURL=grader.d.ts.map
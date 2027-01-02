/** The photo's colours: adjustments and filters, as one matrix and a few curves. The shaders and the CPU path use the same numbers; twin `grade.dart`. */
import type { Adjust, EditDocument } from './document.js';
/** What the shader is given: a 3 × 4 colour matrix (rows r, g, b; the last column is added), then the curves. */
export type Grade = {
    matrix: number[];
    shadows: number;
    highlights: number;
    sharpness: number;
};
type Filter = {
    id: string;
    adjust: Adjust;
    tint?: readonly [number, number, number];
};
/** The looks the editor offers, in order. Their names are `lab.imageEditor.filter.<id>`. */
export declare const FILTERS: readonly Filter[];
export declare function gradeOf(doc: Pick<EditDocument, 'adjust' | 'filter'>): Grade;
export declare const isPlain: (grade: Grade) => boolean;
/** One colour (0 to 1) through a grade, without the sharpening, which needs its neighbours. */
export declare function gradeColor({ matrix: m, shadows, highlights }: Grade, r: number, g: number, b: number): [number, number, number];
/** Grades RGBA bytes in place: what runs where there is no GPU. `step` is how far the sharpening looks. */
export declare function gradePixels(data: Uint8ClampedArray, width: number, height: number, grade: Grade, step: number): void;
/** How far the sharpening looks, in the photo's pixels: the same look at any size. */
export declare const sharpenStep: (width: number, height: number) => number;
export {};
//# sourceMappingURL=grade.d.ts.map
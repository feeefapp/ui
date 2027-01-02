/** Ready setups of the editor. Twin `presets.dart`. */
import type { EditorRatio } from './context.js';
import { type EditorTool } from './controller.js';
export type EditorPreset = {
    /** The tools, in order. */
    tools: readonly EditorTool[];
    /** The one that is open at the start. */
    start?: EditorTool;
    /** The crop shapes offered; the first is not applied by itself. */
    ratios: readonly EditorRatio[];
    /** A new photo starts held to this shape (width / height)… */
    ratio?: number;
    /** …whole, with the background around it. */
    pad?: boolean;
    /** Painted around a whole photo and behind a cut-out, from the start. */
    background?: string;
    /** The photo takes the whole screen on black and the tools float over it, as in stories. */
    immersive?: boolean;
};
/** `product`: everything. `story`: a 9:16 page over the whole screen. `crop`: only the crop. `markup`: pointing things out on a screenshot. */
export declare const EDITOR_PRESETS: {
    readonly product: {
        readonly tools: readonly ["ai", "crop", "adjust", "filters", "text", "draw", "add"];
        readonly ratios: readonly [EditorRatio, EditorRatio, EditorRatio, {
            readonly label: "4:5";
            readonly ratio: number;
        }, {
            readonly label: "3:4";
            readonly ratio: number;
        }, {
            readonly label: "9:16";
            readonly ratio: number;
        }, {
            readonly label: "4:3";
            readonly ratio: number;
        }, {
            readonly label: "16:9";
            readonly ratio: number;
        }];
    };
    readonly story: {
        readonly tools: readonly ["text", "draw", "add", "filters", "adjust", "crop", "ai"];
        readonly ratio: number;
        readonly pad: true;
        readonly background: "#ffffff";
        readonly immersive: true;
        readonly ratios: readonly [{
            readonly label: "9:16";
            readonly ratio: number;
        }, {
            readonly label: "4:5";
            readonly ratio: number;
        }, EditorRatio];
    };
    readonly crop: {
        readonly tools: readonly ["crop"];
        readonly start: "crop";
        readonly ratios: readonly [EditorRatio, EditorRatio, EditorRatio, {
            readonly label: "4:5";
            readonly ratio: number;
        }, {
            readonly label: "16:9";
            readonly ratio: number;
        }];
    };
    readonly markup: {
        readonly tools: readonly ["draw", "text", "add", "crop"];
        readonly start: "draw";
        readonly ratios: readonly [EditorRatio, EditorRatio];
    };
};
export type EditorPresetName = keyof typeof EDITOR_PRESETS;
//# sourceMappingURL=presets.d.ts.map
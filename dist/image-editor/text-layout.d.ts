/** Words into lines and the label or badge around them. Both kits break lines here, so a text wraps the same in each; twin `text_layout.dart`. */
import type { EmojiLayer, TextLayer } from './document.js';
/** A font the editor offers. */
export type EditorFont = {
    /** Kept in the document; never rename one. */
    id: string;
    /** The CSS family. */
    family: string;
    /** Its name in the font list. */
    label: string;
    /** Loads it before it is drawn, when the page doesn't have it yet. */
    load?: () => Promise<unknown>;
};
export declare const KIT_FONTS: readonly EditorFont[];
export type TextLayout = {
    lines: {
        text: string;
        width: number;
    }[];
    lineHeight: number;
    rtl: boolean;
    /** The words' block. */
    words: {
        width: number;
        height: number;
    };
    /** What is painted behind them, and the layer's size. */
    width: number;
    height: number;
};
/** The direction of the first letter that has one. */
export declare function isRtl(text: string): boolean;
/** Breaks `text` at spaces so each line fits `width`; a word longer than a line keeps its own. */
export declare function wrapText(text: string, width: number | null, measure: (line: string) => number): string[];
export declare const LINE_HEIGHT = 1.3;
/** From the top of a line to its baseline, as a share of the font size. */
export declare const BASELINE = 1;
/** Points of the price burst, and its inner radius as a share of the outer one. */
export declare const BURST: {
    points: number;
    inner: number;
};
export declare function layoutText(layer: TextLayer, measure: (line: string) => number): TextLayout;
export declare const emojiBox: (layer: EmojiLayer) => {
    width: number;
    height: number;
};
//# sourceMappingURL=text-layout.d.ts.map
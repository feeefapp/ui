import type { ImageOptions } from './types.js';
export declare function stageRatio(_model: undefined, options: ImageOptions): number;
export declare function elapsed(from: string, now: number): string;
export declare function takeErrorText(take: {
    error: string | null;
    errorCode?: string | null;
}, t: (key: string) => string, fallback: string): string;
/** Transparent takes sit on a checkerboard so their cut-out edges read. */
export declare function takeIsTransparent(take: {
    operation: string;
    options: {
        background?: string;
    };
}): boolean;
//# sourceMappingURL=board-utils.d.ts.map
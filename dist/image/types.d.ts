/** Shared payload shapes for the Lab image studio. See docs/lab-image-studio.md. */
export type ImageOptions = Partial<Record<'aspectRatio' | 'size' | 'imageSize' | 'quality' | 'background' | 'outputFormat' | 'thinkingLevel', string>>;
export type ImageOperation = 'generate' | 'edit' | 'inpaint' | 'variation' | 'upscale' | 'remove_bg' | 'expand'
/** An editable SVG next to a PNG preview (Nano Banana 3 SVG layering). */
 | 'layers'
/** Full-canvas raster layers: the filled-in background, then each element on alpha. */
 | 'split'
/** One transparent cut-out per object. */
 | 'objects';
/** An extra file of the same answer: SVG layering's SVG, or another image of a layer split. */
export type ImageTakeOutput = {
    mediaType: string;
    role: 'svg' | 'image';
    url: string;
    thumbUrl: string;
};
export type ImageDocument = {
    v: 1;
    prompt: string;
    model?: string;
    options: ImageOptions;
    selectedTakeId?: string;
};
export type TakeStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type ImageTake = {
    id: string;
    operation: ImageOperation;
    parentTakeId: string | null;
    status: TakeStatus;
    error: string | null;
    /** Stable failure code (Cloud/provider); the client shows a translated message when it knows it. */
    errorCode?: string | null;
    createdAt: string;
    starred: boolean;
    prompt: string;
    model: string;
    options: ImageOptions;
    referenceCount: number;
    hasMask: boolean;
    chargeDzd: string | null;
    /** What Cloud charged, in USD. */
    chargeUsd: number | null;
    /** `poster` for image landing pages, made in Poster mode. */
    kind: 'image' | 'poster';
    /** For posters: the copy Cloud wrote, reusable on a product page. */
    copy: {
        facts: string;
        copy: string;
    } | null;
    fileUrl: string;
    thumbUrl: string;
    outputs?: ImageTakeOutput[];
    /** Set on the takes made from a multi-image answer's later images (a layer split's layers, an
     * object cut-out): 1 for the answer's second image, and so on. The first image's take has none. */
    outputIndex?: number;
    /** Set on an edit of one layer of a split or cut-out: that layer's first take. The board shows
     * the newest such edit in the layer's place. */
    layerOf?: string;
};
/** One layer of a take, drawn as a tile above its card on the board. */
export type BoardLayer = {
    /** Stable key within the stack. */
    id: string;
    /** Set when the layer is a take of its own: its tile selects that take like a card. */
    takeId?: string;
    label: string;
    thumbUrl: string;
    /** Left out of the card's picture. */
    hidden: boolean;
};
/** A take shown as layers: tiles above its card, and the card drawn from the visible ones. */
export type BoardLayerStack = {
    /** Back to front. */
    layers: BoardLayer[];
    /** Pictures stacked in the card, back to front, in place of the take's own file. */
    composite: string[];
    /** Hides or shows one layer in the card. Without it the tiles only select. */
    onToggle?(id: string): void;
    /** Called with a layer id when its tile is clicked, in place of selecting the tile's take. */
    onSelectLayer?(id: string): void;
    /** The layer the host has picked (the card then reads as "a layer of it is selected"). */
    selectedLayerId?: string;
};
//# sourceMappingURL=types.d.ts.map
/** Delivery state of a message you sent. */
export type ChatStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
/** Tick geometry in a 16 × 11 box (the Flutter twin paints the same points). The last tick always sits at the same place. */
export declare const CHAT_TICK_BOX: {
    readonly width: 16;
    readonly height: 11;
};
export declare const CHAT_TICK_FRONT: readonly number[];
export declare const CHAT_TICK_BACK: readonly number[];
export declare const CHAT_CLOCK: {
    readonly cx: 11;
    readonly cy: 5.5;
    readonly r: 4.3;
    readonly hands: readonly [11, 3.2, 11, 5.6, 12.6, 6.6];
};
export declare const CHAT_FAILED: {
    readonly cx: 11;
    readonly cy: 5.5;
    readonly r: 5;
    readonly bar: readonly [11, 3.1, 11, 6.1];
    readonly dot: readonly [11, 7.9, 0.75];
};
/**
 * The delivery mark of an outgoing message: a clock while it is queued, one tick when sent, two when
 * delivered, two in the accent when read, and a red dot with "!" when it failed. Decorative: the
 * accessible state is the text next to it.
 */
export declare function ChatTicks({ status, color }: {
    /** How far the message got. */
    status: ChatStatus;
    /** Colour of a clock or grey ticks, for a mark over a picture. Default: the text colour around it. */
    color?: string;
}): import("react").JSX.Element;
//# sourceMappingURL=chat-ticks.d.ts.map
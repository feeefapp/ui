/**
 * Pure rules of the chat pieces (ChatBubble, MessageList), shared with the Flutter twin
 * (`flutter/lib/chat/chat_model.dart`, vectors in `flutter/test/fixtures/chat.json` from
 * `flutter/tool/generate_chat_fixture.ts`). No DOM, no React: tested in `tests/chat.test.ts`.
 */
/** Where a message sits in a run of consecutive messages from one sender. The tail is drawn on `last` and `single`. */
export type ChatPosition = 'single' | 'first' | 'middle' | 'last';
/** Messages from the same sender closer together than this share a group (ms). */
export declare const CHAT_GROUP_GAP_MS: number;
/** What the list needs to know about one message. */
export interface ChatMessageMeta {
    id: string;
    /** Epoch milliseconds. */
    at: number;
    /** Sender key. Consecutive messages with the same key group; null never groups (notes, activity lines). */
    group: string | null;
}
export type ChatRow = {
    kind: 'day';
    key: string;
    at: number;
    dayKey: string;
} | {
    kind: 'unread';
    key: string;
} | {
    kind: 'message';
    key: string;
    index: number;
    position: ChatPosition;
};
/** Local calendar day of a time, `YYYY-MM-DD`: the key day headers group by. */
export declare function chatDayKey(at: number): string;
/** `0` today, `1` yesterday, otherwise the number of whole local days back (negative for the future). */
export declare function chatDaysAgo(at: number, now: number): number;
/**
 * Flattens messages (oldest first) into rows: a day header before the first message of each local
 * day, the unread divider before `unreadFromId`, and each message with its group position. A group
 * breaks at a day header, at the divider, after `groupGapMs` and wherever `group` is null or changes.
 */
export declare function buildChatRows(messages: readonly ChatMessageMeta[], options?: {
    unreadFromId?: string | null;
    groupGapMs?: number;
}): ChatRow[];
/** `offsets[i]` is the top of row i; `offsets[rows]` the total height. */
export declare function chatOffsets(heights: readonly number[]): number[];
/** Index of the row containing `y` (binary search; clamped to the rows). */
export declare function chatRowAt(offsets: readonly number[], y: number): number;
/** The rows to build for a viewport (`top`, `height`), `overscan` px above and below; end exclusive. */
export declare function chatWindow(offsets: readonly number[], top: number, height: number, overscan: number): {
    start: number;
    end: number;
};
/** Within this distance (px) of the end the list counts as at the bottom. */
export declare const CHAT_BOTTOM_SLACK = 40;
export declare function chatAtBottom(scrollTop: number, viewport: number, content: number): boolean;
/** Within this distance (px) of the top the next page of older messages is requested. */
export declare const CHAT_OLDER_REACH = 320;
/** Count of messages appended after `lastSeenId` (new at the bottom); all when the id is gone. */
export declare function chatNewCount(ids: readonly string[], lastSeenId: string | null): number;
/** Direction the first strong character of `text` gives (what `dir="auto"` does); null when it has none. */
export declare function chatTextDirection(text: string): 'rtl' | 'ltr' | null;
/** A stretch of a message: plain words, or a web address with where it leads. */
export interface ChatTextPart {
    text: string;
    href?: string;
}
/**
 * Splits a message at its web addresses (`https://…`, `http://…`, `www.…`). Punctuation that ends
 * the sentence, in any script, stays outside the address.
 */
export declare function chatTextParts(text: string): ChatTextPart[];
//# sourceMappingURL=chat-model.d.ts.map
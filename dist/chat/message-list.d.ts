import * as React from 'react';
import type { ChatDirection } from './chat-bubble.js';
import { type ChatPosition } from './chat-model.js';
import './chat.css';
/** What `renderMessage` is told about the message it draws. */
export interface MessageContext {
    /** Place in its run of messages from one sender; pass it to `ChatBubble position`. */
    position: ChatPosition;
    /** Index in `messages`. */
    index: number;
}
/** Controls a `MessageList` from code (pass a `ref`). */
export interface MessageListHandle {
    /** Scrolls to the newest message and keeps following new ones. */
    scrollToBottom: (behavior?: 'auto' | 'smooth') => void;
    /** Scrolls the message with this id near the top. */
    scrollToMessage: (id: string) => void;
}
export type MessageListProps<T> = {
    /** The loaded messages, oldest first. Add newer ones at the end and older ones at the start. */
    messages: readonly T[];
    /** Stable unique id of a message. */
    getId: (message: T) => string;
    /** When it was sent, in epoch milliseconds: gives the day headers and the grouping. */
    getTime: (message: T) => number;
    /** Which side it came from. A new outbound message at the end always scrolls to the bottom; it also groups runs when `getGroup` is missing. */
    getDirection?: (message: T) => ChatDirection;
    /** Sender key: neighbours with the same key within five minutes form a run. Return null for notes and activity lines. Default: the direction. */
    getGroup?: (message: T) => string | null;
    /** Draws one message, usually a `ChatBubble` with `position` from the context. */
    renderMessage: (message: T, context: MessageContext) => React.ReactNode;
    /** The first message the reader has not seen: the unread divider goes above it. */
    unreadFromId?: string | null;
    /** Number shown in the divider. Default: the messages from `unreadFromId` on. */
    unreadCount?: number;
    /** Text of the divider. Default: the kit's translation of `unreadCount`. */
    unreadLabel?: string;
    /** More messages exist before the first one: shows a load row at the top and asks for them when the reader scrolls near it. */
    hasOlder?: boolean;
    /** An older page is being fetched. Shows its spinner row; no second request is made. */
    loadingOlder?: boolean;
    /** Fetches the next older page. The list keeps the reader's place when it arrives. */
    onLoadOlder?: () => void;
    /** The first page is loading: shows placeholder bubbles. */
    loading?: boolean;
    /** Shown when there are no messages: usually an `EmptyState`. */
    empty?: React.ReactNode;
    /** Chrome floating over the top edge (the contact's bar): messages scroll under it, and its height is reserved above the oldest one. */
    top?: React.ReactNode;
    /** Chrome floating over the bottom edge (the reply box), as wide as the conversation. Reserved the same way under the newest message. */
    bottom?: React.ReactNode;
    /** Day header text. Default: Today, Yesterday, then "10 December" in the active language. */
    formatDay?: (at: number) => string;
    /** Text of the jump button when messages arrived while reading older ones. Default: the kit's "{count} new messages". */
    newMessagesLabel?: (count: number) => string;
    /** Accessible name of the jump button when nothing new arrived. */
    jumpLabel?: string;
    /** Label of the load-older button. */
    loadOlderLabel?: string;
    /** Text of the loading-older row. */
    loadingOlderLabel?: string;
    /** Accessible name of the message log. */
    label?: string;
    /** Tells whether the reader is at the newest message. */
    onAtBottomChange?: (atBottom: boolean) => void;
    /** Height guess in px for a message not yet drawn. Default 64. */
    estimateHeight?: (message: T) => number;
    /** The widest the conversation gets, in px: on a wide screen it stays a centred column, so both sides of it are read
     * together. The scroll view keeps the full width, so a row may paint to its edges. Default 760. */
    contentWidth?: number;
    className?: string;
    ref?: React.Ref<MessageListHandle>;
};
/**
 * A conversation's messages: day headers, an unread divider, runs of messages from one sender, older
 * pages loaded at the top without moving what the reader is looking at, and a jump button when new
 * messages arrive while reading older ones. It follows new messages only while the reader is at the
 * bottom. Rows are drawn only near the viewport (heights are measured, so images and wrapped text
 * are exact), so thousands of messages stay fast. The log is a live region: screen readers hear
 * additions.
 */
export declare function MessageList<T>(props: MessageListProps<T>): React.JSX.Element;
//# sourceMappingURL=message-list.d.ts.map
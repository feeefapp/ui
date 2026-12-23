import * as React from 'react';
import { type ChatStatus } from './chat-ticks.js';
import type { ChatPosition } from './chat-model.js';
import './chat.css';
/** Which side the message came from: `inbound` from the customer (at the start edge), `outbound` from your team (at the end edge). Both flip in right-to-left. */
export type ChatDirection = 'inbound' | 'outbound';
/** `message` a bubble; `note` an internal note that is never sent to the customer; `system` a centred activity line. */
export type ChatVariant = 'message' | 'note' | 'system';
/**
 * Where a bubble with `media` and no words puts its time and ticks. With words they always end the text, and a message
 * that failed keeps them under, by the error. `under`: on a line under the media. `over`: on a chip in the media's bottom
 * end corner (pictures, videos, stickers). `inside`: where the media itself puts a `ChatMeta` (at the end of a voice
 * note's length, of a file's size).
 */
export type ChatMediaMeta = 'under' | 'over' | 'inside';
/** The time and ticks of the bubble around it, for media that places them itself (`mediaMeta="inside"`). Nothing when the bubble shows them elsewhere. */
export declare function ChatMeta(): React.JSX.Element;
/** The message a bubble answers, shown inside it. */
export interface ChatQuote {
    /** Who wrote it. */
    author?: string;
    /** What it said, cut to two lines. */
    text: string;
    /** Jumps to the original. Makes the quote a button. */
    onPress?: () => void;
}
export type ChatBubbleProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> & {
    /** Default `inbound`. */
    direction?: ChatDirection;
    /** Default `message`. */
    variant?: ChatVariant;
    /** Place in a run from one sender; the tail is drawn on `last` and `single`. `MessageList` sets it. Default `single`. */
    position?: ChatPosition;
    /** Sender name above the text of the first bubble of a run, or the writer of a note. */
    author?: string;
    /** The message text. Reads in its own direction (an Arabic text in a left-to-right app starts at the right); web addresses are links. Ignored when `children` is given. */
    text?: string;
    /** Rich body instead of `text`. */
    children?: React.ReactNode;
    /** Already formatted time, e.g. "10:42". Always left to right. */
    time?: string;
    /** Delivery state, drawn as ticks next to the time. Only on outbound messages. */
    status?: ChatStatus;
    /** Spoken name of the status. Default: the kit's translation ("Delivered"). */
    statusLabel?: string;
    /** Why a `failed` message did not go out, shown under the bubble. */
    failureReason?: string;
    /** Retries a `failed` message. Shows a retry button under the bubble. */
    onRetry?: () => void;
    /** Label of the retry button. Default: the kit's translation. */
    retryLabel?: string;
    /** The message this one answers. */
    quote?: ChatQuote;
    /** Picture, file or voice note above the text: a picture or video (`mediaMeta="over"`) fills the bubble to its edges, the rest is inset in it. */
    media?: React.ReactNode;
    /** Where the time and ticks go when `media` is all there is. Default `under`. */
    mediaMeta?: ChatMediaMeta;
    /** Reactions, overlapping the bubble's bottom edge at its end. */
    reactions?: React.ReactNode;
    /** Buttons under the bubble (quick replies, a call to action), as wide as the bubble. */
    actions?: React.ReactNode;
    /** Avatar beside the bubble. Shown on the last bubble of a run; the others keep its space. */
    avatar?: React.ReactNode;
    /** Heading of a `note`. Default: the kit's translation ("Internal note"). */
    noteLabel?: string;
    /** Spoken reminder that a `note` stays inside the team. Default: the kit's translation. */
    noteHint?: string;
};
/**
 * One message of a conversation. Incoming messages sit at the start edge on a soft surface, outgoing
 * ones at the end edge on the accent tint with delivery ticks; consecutive messages from one sender
 * join into a run with a tail on the last. An internal note is a dashed amber card with a lock, so it
 * can never be mistaken for something the customer sees, and a system line is a quiet centred pill.
 * Corners, colours and spacing come from the theme.
 */
export declare const ChatBubble: React.ForwardRefExoticComponent<Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
    /** Default `inbound`. */
    direction?: ChatDirection;
    /** Default `message`. */
    variant?: ChatVariant;
    /** Place in a run from one sender; the tail is drawn on `last` and `single`. `MessageList` sets it. Default `single`. */
    position?: ChatPosition;
    /** Sender name above the text of the first bubble of a run, or the writer of a note. */
    author?: string;
    /** The message text. Reads in its own direction (an Arabic text in a left-to-right app starts at the right); web addresses are links. Ignored when `children` is given. */
    text?: string;
    /** Rich body instead of `text`. */
    children?: React.ReactNode;
    /** Already formatted time, e.g. "10:42". Always left to right. */
    time?: string;
    /** Delivery state, drawn as ticks next to the time. Only on outbound messages. */
    status?: ChatStatus;
    /** Spoken name of the status. Default: the kit's translation ("Delivered"). */
    statusLabel?: string;
    /** Why a `failed` message did not go out, shown under the bubble. */
    failureReason?: string;
    /** Retries a `failed` message. Shows a retry button under the bubble. */
    onRetry?: () => void;
    /** Label of the retry button. Default: the kit's translation. */
    retryLabel?: string;
    /** The message this one answers. */
    quote?: ChatQuote;
    /** Picture, file or voice note above the text: a picture or video (`mediaMeta="over"`) fills the bubble to its edges, the rest is inset in it. */
    media?: React.ReactNode;
    /** Where the time and ticks go when `media` is all there is. Default `under`. */
    mediaMeta?: ChatMediaMeta;
    /** Reactions, overlapping the bubble's bottom edge at its end. */
    reactions?: React.ReactNode;
    /** Buttons under the bubble (quick replies, a call to action), as wide as the bubble. */
    actions?: React.ReactNode;
    /** Avatar beside the bubble. Shown on the last bubble of a run; the others keep its space. */
    avatar?: React.ReactNode;
    /** Heading of a `note`. Default: the kit's translation ("Internal note"). */
    noteLabel?: string;
    /** Spoken reminder that a `note` stays inside the team. Default: the kit's translation. */
    noteHint?: string;
} & React.RefAttributes<HTMLDivElement>>;
//# sourceMappingURL=chat-bubble.d.ts.map
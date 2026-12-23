'use client';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { F7LockFill } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { Button } from '../primitives/button.js';
import { cn } from '../utils.js';
import { ChatTicks } from './chat-ticks.js';
import { LinkText } from './link-text.js';
import './chat.css';
const MetaContext = React.createContext(null);
/** The time and ticks of the bubble around it, for media that places them itself (`mediaMeta="inside"`). Nothing when the bubble shows them elsewhere. */
export function ChatMeta() {
    return _jsx(_Fragment, { children: React.useContext(MetaContext) });
}
/**
 * One message of a conversation. Incoming messages sit at the start edge on a soft surface, outgoing
 * ones at the end edge on the accent tint with delivery ticks; consecutive messages from one sender
 * join into a run with a tail on the last. An internal note is a dashed amber card with a lock, so it
 * can never be mistaken for something the customer sees, and a system line is a quiet centred pill.
 * Corners, colours and spacing come from the theme.
 */
export const ChatBubble = React.forwardRef(function ChatBubble({ direction = 'inbound', variant = 'message', position = 'single', author, text, children, time, status, statusLabel, failureReason, onRetry, retryLabel, quote, media, mediaMeta = 'under', reactions, actions, avatar, noteLabel, noteHint, className, ...props }, ref) {
    const { t } = useI18n();
    const body = children ?? (text != null ? _jsx(LinkText, { text: text }) : undefined);
    const tail = position === 'last' || position === 'single';
    const showStatus = variant === 'message' && direction === 'outbound' && status != null;
    const spoken = statusLabel ?? (status ? t(`lab.chat.status.${status}`) : '');
    if (variant === 'system') {
        return (_jsx("div", { ...props, ref: ref, className: cn('lab-chat-row', className), "data-variant": "system", "data-position": position, children: _jsxs("div", { className: "lab-chat-system", children: [_jsx("span", { dir: "auto", children: body }), time && _jsx("span", { className: "lab-chat-time", dir: "ltr", children: time })] }) }));
    }
    // Media without words carries the time and ticks itself; a failed one leaves them to the error.
    const carried = media == null || body != null || status === 'failed' ? 'under' : mediaMeta;
    const over = carried === 'over';
    // A picture or a video fills the bubble to its edges, and alone it is the bubble: no colour behind it, no tail.
    const flush = media != null && mediaMeta === 'over' && variant === 'message';
    const bare = flush && body == null && quote == null && status !== 'failed';
    const meta = (time || showStatus) && (_jsxs("span", { className: "lab-chat-meta", "data-status": showStatus ? status : undefined, children: [time && _jsx("span", { className: "lab-chat-time", dir: "ltr", children: time }), showStatus && _jsx(ChatTicks, { status: status, color: over ? '#fff' : undefined }), showStatus && _jsx("span", { className: "lab-sr-only", children: spoken })] }));
    const quoteBlock = quote && (_jsx(QuoteBlock, { quote: quote, label: quote.author ? t('lab.chat.quote', { author: quote.author }) : undefined }));
    return (_jsxs("div", { ...props, ref: ref, className: cn('lab-chat-row', className), "data-direction": direction, "data-variant": variant, "data-position": position, "data-status": showStatus ? status : undefined, "data-avatar": avatar != null ? '' : undefined, "data-flush": flush ? '' : undefined, children: [avatar != null && (_jsx("div", { className: "lab-chat-avatar", "aria-hidden": tail ? undefined : true, children: tail ? avatar : null })), _jsxs("div", { className: "lab-chat-stack", children: [author && (position === 'first' || position === 'single') && variant === 'message' && (_jsx("div", { className: "lab-chat-author", dir: "auto", children: author })), _jsxs("div", { className: "lab-chat-bubble", "data-tail": tail && variant === 'message' && !bare ? '' : undefined, "data-bare": bare ? '' : undefined, children: [variant === 'note' && (_jsxs("div", { className: "lab-chat-note-head", title: noteHint ?? t('lab.chat.noteHint'), children: [_jsx(F7LockFill, { size: 12 }), _jsx("span", { children: noteLabel ?? t('lab.chat.note') }), author && _jsx("span", { className: "lab-chat-note-author", children: _jsx("span", { dir: "auto", children: author }) }), _jsx("span", { className: "lab-sr-only", children: noteHint ?? t('lab.chat.noteHint') })] })), quoteBlock, media != null && (_jsxs("div", { className: "lab-chat-media", "data-meta": carried === 'under' ? undefined : carried, children: [_jsx(MetaContext.Provider, { value: carried === 'inside' ? meta || null : null, children: media }), over && meta && _jsx("span", { className: "lab-chat-meta-chip", children: meta })] })), (body != null || (meta && carried === 'under')) && (_jsxs("div", { className: "lab-chat-content", dir: "auto", children: [body != null && (_jsx("span", { className: "lab-chat-text", children: body })), carried === 'under' && meta] }))] }), reactions != null && _jsx("div", { className: "lab-chat-reactions", children: reactions }), status === 'failed' && (failureReason || onRetry) && (_jsxs("div", { className: "lab-chat-failure", children: [failureReason && _jsx("span", { dir: "auto", children: failureReason }), onRetry && (_jsx(Button, { variant: "text", controlSize: "inline", onClick: onRetry, children: retryLabel ?? t('lab.chat.retry') }))] })), actions != null && _jsx("div", { className: "lab-chat-actions", children: actions })] })] }));
});
function QuoteBlock({ quote, label }) {
    const inner = (_jsxs(_Fragment, { children: [quote.author && _jsx("span", { className: "lab-chat-quote-author", dir: "auto", children: quote.author }), _jsx("span", { className: "lab-chat-quote-text", dir: "auto", children: quote.text })] }));
    return quote.onPress ? (_jsx("button", { type: "button", className: "lab-chat-quote", onClick: quote.onPress, "aria-label": label ? `${label}: ${quote.text}` : undefined, children: inner })) : (_jsx("div", { className: "lab-chat-quote", children: inner }));
}
//# sourceMappingURL=chat-bubble.js.map
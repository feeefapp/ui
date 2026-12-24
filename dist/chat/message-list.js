'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { F7ArrowDown } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { Button } from '../primitives/button.js';
import { ScrollArea } from '../scroll/index.js';
import { cn } from '../utils.js';
import { CHAT_OLDER_REACH, buildChatRows, chatAtBottom, chatDaysAgo, chatNewCount, chatOffsets, chatRowAt, chatWindow, } from './chat-model.js';
import './chat.css';
const OVERSCAN = 900;
const ESTIMATE = { day: 44, unread: 44, older: 44, message: 64 };
const SKELETON = [
    ['inbound', '58%', 44],
    ['inbound', '36%', 30],
    ['outbound', '52%', 62],
    ['inbound', '66%', 78],
    ['outbound', '30%', 30],
    ['outbound', '44%', 44],
];
function defaultDay(at, t) {
    const ago = chatDaysAgo(at, Date.now());
    if (ago === 0)
        return t('lab.chat.today');
    if (ago === 1)
        return t('lab.chat.yesterday');
    const date = new Date(at);
    const params = { day: date.getDate(), month: t(`lab.chat.month.${date.getMonth() + 1}`), year: date.getFullYear() };
    return date.getFullYear() === new Date().getFullYear() ? t('lab.chat.date', params) : t('lab.chat.dateYear', params);
}
/**
 * A conversation's messages: day headers, an unread divider, runs of messages from one sender, older
 * pages loaded at the top without moving what the reader is looking at, and a jump button when new
 * messages arrive while reading older ones. It follows new messages only while the reader is at the
 * bottom. Rows are drawn only near the viewport (heights are measured, so images and wrapped text
 * are exact), so thousands of messages stay fast. The log is a live region: screen readers hear
 * additions.
 */
export function MessageList(props) {
    const { messages, getId, getTime, getDirection, getGroup, renderMessage, unreadFromId, unreadCount, contentWidth = 760, unreadLabel, hasOlder, loadingOlder, onLoadOlder, loading, empty, top, bottom, formatDay, newMessagesLabel, jumpLabel, loadOlderLabel, loadingOlderLabel, label, estimateHeight, className, ref, } = props;
    const { t } = useI18n();
    const scroller = React.useRef(null);
    const heights = React.useRef(new Map());
    const nodes = React.useRef(new Map());
    const [, bump] = React.useReducer((n) => n + 1, 0);
    const [view, setView] = React.useState({ top: 0, height: 0, padTop: 0, padBottom: 0 });
    const [atBottom, setAtBottom] = React.useState(true);
    const [far, setFar] = React.useState(false);
    const [newCount, setNewCount] = React.useState(0);
    const stick = React.useRef(true);
    const anchor = React.useRef(null);
    const lastSeen = React.useRef(null);
    const requested = React.useRef(false);
    const frame = React.useRef(0);
    const live = React.useRef(props);
    live.current = props;
    const showOlder = Boolean(hasOlder || loadingOlder);
    const rows = React.useMemo(() => {
        const metas = messages.map((m) => ({
            id: getId(m),
            at: getTime(m),
            group: getGroup ? getGroup(m) : getDirection ? getDirection(m) : null,
        }));
        const built = buildChatRows(metas, { unreadFromId });
        return showOlder ? [{ kind: 'older', key: 'older' }, ...built] : built;
        // The accessors are read through `live` on later renders; the data decides the rows.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages, unreadFromId, showOlder]);
    const estimate = (row) => row.kind === 'message'
        ? (estimateHeight?.(messages[row.index]) ?? ESTIMATE.message)
        : ESTIMATE[row.kind];
    const sizes = rows.map((row) => heights.current.get(row.key) ?? estimate(row));
    const offsets = chatOffsets(sizes);
    const total = offsets[rows.length];
    const topPad = Math.max(0, view.height - view.padTop - view.padBottom - total);
    const innerTop = stick.current
        ? total + view.padBottom - view.height
        : view.top - view.padTop - topPad;
    const range = chatWindow(offsets, innerTop, view.height, OVERSCAN);
    const latest = React.useRef({ rows, offsets, topPad, view, messages });
    latest.current = { rows, offsets, topPad, view, messages };
    // Viewport size and the content padding it adds around the rows.
    React.useLayoutEffect(() => {
        const el = scroller.current;
        if (!el)
            return;
        const content = el.firstElementChild;
        const measure = () => {
            const pad = getComputedStyle(content);
            const next = {
                height: el.clientHeight,
                padTop: parseFloat(pad.paddingTop) || 0,
                padBottom: parseFloat(pad.paddingBottom) || 0,
            };
            setView((v) => v.height === next.height && v.padTop === next.padTop && v.padBottom === next.padBottom ? v : { ...v, ...next });
        };
        measure();
        // The padding follows the floats (a reply box grows as it is typed in). No event tells it, but it
        // always moves one of the content's two boxes, and an observer watches one box only.
        const observer = new ResizeObserver(measure);
        const border = new ResizeObserver(measure);
        observer.observe(el);
        observer.observe(content);
        border.observe(content, { box: 'border-box' });
        return () => {
            observer.disconnect();
            border.disconnect();
        };
    }, []);
    // Row heights: measured on every commit before paint, and again when a row resizes (an image loads).
    const observer = React.useRef(null);
    const pending = React.useRef(false);
    const getObserver = () => (observer.current ??= new ResizeObserver((entries) => {
        let changed = false;
        for (const entry of entries) {
            const key = entry.target.dataset.key;
            if (!key)
                continue;
            const h = entry.target.getBoundingClientRect().height;
            if (Math.abs((heights.current.get(key) ?? -1) - h) > 0.5) {
                heights.current.set(key, h);
                changed = true;
            }
        }
        if (changed && !pending.current) {
            pending.current = true;
            requestAnimationFrame(() => {
                pending.current = false;
                bump();
            });
        }
    }));
    React.useEffect(() => () => observer.current?.disconnect(), []);
    const rowRef = (key) => (node) => {
        if (!node)
            return;
        nodes.current.set(key, node);
        getObserver().observe(node);
        return () => {
            nodes.current.delete(key);
            observer.current?.unobserve(node);
        };
    };
    React.useLayoutEffect(() => {
        let changed = false;
        for (const [key, node] of nodes.current) {
            const h = node.getBoundingClientRect().height;
            if (Math.abs((heights.current.get(key) ?? -1) - h) > 0.5) {
                heights.current.set(key, h);
                changed = true;
            }
        }
        if (changed) {
            bump();
            return;
        }
        const el = scroller.current;
        if (!el)
            return;
        if (stick.current) {
            const target = el.scrollHeight - el.clientHeight;
            if (Math.abs(el.scrollTop - target) > 0.5)
                el.scrollTop = target;
        }
        else if (anchor.current) {
            const { rows: current, offsets: at, topPad: pad, view: v } = latest.current;
            const index = current.findIndex((row) => row.key === anchor.current.key);
            if (index >= 0) {
                const target = at[index] + v.padTop + pad - anchor.current.top;
                if (Math.abs(el.scrollTop - target) > 0.5)
                    el.scrollTop = target;
            }
        }
    });
    // Scrolling: follow at the bottom, remember what the reader looks at, ask for older pages.
    React.useEffect(() => {
        const el = scroller.current;
        if (!el)
            return;
        const onScroll = () => {
            const { rows: current, offsets: at, topPad: pad, view: v, messages: list } = latest.current;
            const bottom = chatAtBottom(el.scrollTop, el.clientHeight, el.scrollHeight);
            stick.current = bottom;
            if (!bottom) {
                let i = chatRowAt(at, el.scrollTop - v.padTop - pad);
                while (i < current.length - 1 && current[i].kind !== 'message')
                    i++;
                const row = current[i];
                anchor.current = row ? { key: row.key, top: at[i] + v.padTop + pad - el.scrollTop } : null;
            }
            else {
                anchor.current = null;
            }
            cancelAnimationFrame(frame.current);
            frame.current = requestAnimationFrame(() => setView((old) => ({ ...old, top: el.scrollTop })));
            setAtBottom((was) => {
                if (was !== bottom)
                    live.current.onAtBottomChange?.(bottom);
                return bottom;
            });
            setFar(el.scrollHeight - el.scrollTop - el.clientHeight > el.clientHeight * 1.5);
            if (bottom) {
                const last = list[list.length - 1];
                lastSeen.current = last === undefined ? null : live.current.getId(last);
                setNewCount(0);
            }
            const p = live.current;
            if (el.scrollTop < CHAT_OLDER_REACH && p.hasOlder && !p.loadingOlder && !requested.current && p.onLoadOlder) {
                requested.current = true;
                p.onLoadOlder();
            }
        };
        el.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            el.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(frame.current);
        };
    }, []);
    // A finished (or failed) older request, or a new first message, allows the next request.
    const firstId = messages.length ? getId(messages[0]) : null;
    React.useEffect(() => {
        if (!loadingOlder)
            requested.current = false;
    }, [firstId, loadingOlder, hasOlder]);
    // New messages: follow them at the bottom (or when I sent one), otherwise count them for the jump button.
    const lastMessage = messages.length ? messages[messages.length - 1] : undefined;
    const lastId = lastMessage === undefined ? null : getId(lastMessage);
    React.useLayoutEffect(() => {
        if (lastId === null)
            return;
        if (lastSeen.current === null || lastSeen.current === lastId) {
            lastSeen.current = lastId;
            return;
        }
        const mine = getDirection?.(lastMessage) === 'outbound';
        if (stick.current || mine) {
            stick.current = true;
            anchor.current = null;
            lastSeen.current = lastId;
            setNewCount(0);
            bump();
        }
        else {
            setNewCount(chatNewCount(messages.map(getId), lastSeen.current));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lastId]);
    React.useImperativeHandle(ref, () => ({
        scrollToBottom: (behavior = 'smooth') => {
            const el = scroller.current;
            if (!el)
                return;
            stick.current = true;
            anchor.current = null;
            el.scrollTo({ top: el.scrollHeight, behavior });
            bump();
        },
        scrollToMessage: (id) => {
            const el = scroller.current;
            const { rows: current, offsets: at, topPad: pad } = latest.current;
            const index = current.findIndex((row) => row.key === `m:${id}`);
            if (!el || index < 0)
                return;
            stick.current = false;
            el.scrollTo({ top: at[index] + pad - 4, behavior: 'smooth' });
        },
    }), []);
    const unread = unreadCount ?? (unreadFromId ? messages.length - Math.max(0, messages.findIndex((m) => getId(m) === unreadFromId)) : 0);
    const rowContent = (row) => {
        switch (row.kind) {
            case 'day':
                return (_jsx("div", { className: "lab-message-list-day", children: _jsx("span", { children: (formatDay ?? ((at) => defaultDay(at, t)))(row.at) }) }));
            case 'unread':
                return (_jsx("div", { className: "lab-message-list-unread", role: "separator", children: _jsx("span", { children: unreadLabel ?? t('lab.chat.unread', { count: unread }) }) }));
            case 'older':
                return (_jsx("div", { className: "lab-message-list-older", children: loadingOlder ? (_jsx("span", { children: loadingOlderLabel ?? t('lab.chat.loadingOlder') })) : (_jsx(Button, { variant: "text", controlSize: "small", onClick: () => onLoadOlder?.(), children: loadOlderLabel ?? t('lab.chat.loadOlder') })) }));
            case 'message':
                return renderMessage(messages[row.index], { position: row.position, index: row.index });
        }
    };
    const showJump = !atBottom && (newCount > 0 || far);
    const jumpText = newCount > 0 ? (newMessagesLabel ?? ((count) => t('lab.chat.newMessages', { count })))(newCount) : null;
    return (_jsxs("div", { className: cn('lab-message-list', className), style: { '--lab-message-list-width': `${contentWidth}px` }, children: [_jsx(ScrollArea, { ref: scroller, label: label ?? t('lab.chat.messages'), top: top, bottom: bottom, gradient: Boolean(top || bottom), contentPadding: 12, viewportProps: {
                    role: 'log',
                    'aria-label': label ?? t('lab.chat.messages'),
                    'aria-live': 'polite',
                    'aria-relevant': 'additions',
                    'aria-busy': loading || undefined,
                }, children: messages.length === 0 && !loading && empty != null ? (_jsx("div", { className: "lab-message-list-state", style: { minBlockSize: Math.max(0, view.height - view.padTop - view.padBottom) }, children: empty })) : loading && messages.length === 0 ? (_jsx("div", { className: "lab-message-list-skeleton", "aria-hidden": "true", children: SKELETON.map(([side, width, h], i) => (_jsx("div", { className: "lab-message-list-skeleton-row", "data-direction": side, children: _jsx("span", { style: { inlineSize: width, blockSize: h } }) }, i))) })) : (_jsx("div", { className: "lab-message-list-inner", style: { blockSize: total + topPad, paddingBlockStart: topPad }, children: rows.slice(range.start, range.end).map((row, k) => {
                        const i = range.start + k;
                        return (_jsx("div", { ref: rowRef(row.key), className: "lab-message-list-row", "data-key": row.key, "data-kind": row.kind, style: { top: offsets[i] + topPad }, children: rowContent(row) }, row.key));
                    }) })) }), showJump && (_jsx("div", { className: "lab-message-list-jump", style: { insetBlockEnd: view.padBottom }, children: _jsxs(Button, { variant: "elevated", controlSize: "small", "aria-label": jumpText ? undefined : (jumpLabel ?? t('lab.chat.jumpToLatest')), onClick: () => {
                        const el = scroller.current;
                        if (!el)
                            return;
                        stick.current = true;
                        anchor.current = null;
                        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                        bump();
                    }, children: [_jsx(F7ArrowDown, { size: 14 }), jumpText] }) }))] }));
}
//# sourceMappingURL=message-list.js.map
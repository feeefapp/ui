'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Button } from '../ui.js';
import { useI18n } from '../i18n.js';
import { GlassGroup } from '../scaffold.js';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, } from 'react';
import { F7ArrowClockwise, F7ArrowUpLeftArrowDownRight, F7Eye, F7EyeSlash, F7Minus, F7Plus, F7SquareStack3dUp, F7StarFill, F7Trash, F7Xmark, } from '../icons/index.js';
import { PixelArtwork, PixelLoader } from '../pixel-art.js';
import { revealCovered } from './freeform-frame.js';
import { elapsed, stageRatio, takeErrorText, takeIsTransparent } from './board-utils.js';
import './freeform-board.css';
import { GlassScope } from '../glass/container.js';
import { prefersReducedMotion } from '../physics/motion-value.js';
/** World height of every card; widths follow each image's proportions. */
const CARD_H = 560;
const GAP = 72;
const MIN_SCALE = 0.08;
const MAX_SCALE = 4;
const SCENE_PADDING = 16;
/** Layer tiles above a card: their height as a share of the card's, and the space between. */
const TILE_SHARE = 0.24;
const TILE_GAP = 14;
const TILE_LIFT = 36;
/** Tiles of a card's layer stack in one row above it, centred on the card. */
export function layoutTiles(card, count) {
    const h = Math.round(card.h * TILE_SHARE);
    const w = Math.round(h * (card.w / card.h));
    const row = count * w + (count - 1) * TILE_GAP;
    const x0 = card.x + (card.w - row) / 2;
    return Array.from({ length: count }, (_, i) => ({
        id: String(i),
        x: Math.round(x0 + i * (w + TILE_GAP)),
        y: card.y - TILE_LIFT - h,
        w,
        h,
    }));
}
/** Work that takes Google a minute or more: layers, cut-outs, and 4K/8K output. */
const slowTake = (take) => ['layers', 'split', 'objects'].includes(take.operation) ||
    take.options.imageSize === '4K' ||
    take.options.imageSize === '8K';
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
/** Lay the versions out left to right, oldest first, centred on the origin row. */
/** `google/gemini-3-pro-image-preview` → `Gemini 3 Pro Image Preview`. */
export function humanModel(id) {
    return (id.split('/').pop() || id)
        .replace(/[-_]+/g, ' ')
        .replace(/\b[a-z]/g, (c) => c.toUpperCase())
        .trim();
}
export function layoutCards(takes, ratios) {
    const ordered = [...takes].reverse();
    let x = 0;
    return ordered.map((take, i) => {
        const ratio = clamp(ratios[take.id] ?? stageRatio(undefined, take.options), 1 / 100, 100);
        const w = Math.round(CARD_H * ratio);
        const card = { take, x, y: -CARD_H / 2, w, h: CARD_H, number: i + 1 };
        x += w + GAP;
        return card;
    });
}
/** Scale and offset that fit a world rect into the visible area between floating panels. */
export function fitView(rect, viewport, insets, padding = 28, maxScale = 1) {
    const availW = Math.max(120, viewport.w - insets.left - insets.right - padding * 2);
    const availH = Math.max(120, viewport.h - insets.top - insets.bottom - padding * 2);
    const scale = clamp(Math.min(availW / rect.w, availH / rect.h, maxScale), MIN_SCALE, MAX_SCALE);
    const cx = insets.left + padding + availW / 2;
    const cy = insets.top + padding + availH / 2;
    return { scale, x: cx - (rect.x + rect.w / 2) * scale, y: cy - (rect.y + rect.h / 2) * scale };
}
/**
 * Freeform-style board: an endless dotted canvas behind every panel. Versions sit side by side;
 * the selected one glides into the free area between the floating panels. Drag to pan, scroll to
 * pan, pinch or ⌘/Ctrl+scroll to zoom, double-click a card to fit it.
 */
export function FreeformBoard({ embedded = false, takes, selectedId, onSelect, insets, now, signedIn, starters, onStarter, onRetry, onRemove, emptyContent, emptyScene, modelLabel, layersOf, }) {
    const { t } = useI18n();
    const root = useRef(null);
    const sceneRef = useRef(null);
    const [sceneSize, setSceneSize] = useState({ w: 0, h: 0 });
    // 0 × 0 until the board is measured: nothing is fitted to a guessed size.
    const [size, setSize] = useState({ w: 0, h: 0 });
    const fittedOnce = useRef(false);
    const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
    const [animate, setAnimate] = useState(false);
    const [ratios, setRatios] = useState({});
    const drag = useRef(null);
    const pinch = useRef(new Map());
    const suppressSceneClick = useRef(false);
    const [grabbing, setGrabbing] = useState(false);
    const cards = useMemo(() => layoutCards(takes, ratios), [takes, ratios]);
    const stacks = new Map();
    for (const card of cards) {
        const stack = card.take.status === 'completed' ? layersOf?.(card.take) : undefined;
        if (stack?.layers.length)
            stacks.set(card.take.id, stack);
    }
    /** Stacks whose tiles the user folded away under the card. */
    const [folded, setFolded] = useState(new Set());
    const openStack = (id) => (folded.has(id) ? undefined : stacks.get(id));
    const selected = cards.find((card) => card.take.id === selectedId) ??
        cards.find((card) => stacks.get(card.take.id)?.layers.some((layer) => layer.takeId && layer.takeId === selectedId)) ??
        cards[cards.length - 1];
    const scene = cards.length === 0 ? emptyScene : undefined;
    const hasScene = scene != null;
    const roomW = size.w - insets.left - insets.right;
    const roomH = size.h - insets.top - insets.bottom;
    const sceneWidth = Math.max(0, Math.min(scene?.maxWidth ?? 0, roomW - SCENE_PADDING * 2));
    const sceneReady = sceneWidth > 0 && roomH > 0 && sceneSize.h > 0 && Math.abs(sceneSize.w - sceneWidth) < 1;
    useLayoutEffect(() => {
        const el = root.current;
        if (!el)
            return;
        const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    useLayoutEffect(() => {
        const el = sceneRef.current;
        if (!el)
            return;
        const observer = new ResizeObserver(([entry]) => {
            setSceneSize({ w: entry.contentRect.width, h: entry.contentRect.height });
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [hasScene]);
    const glide = useCallback((next, instant = false) => {
        setAnimate(!instant && !prefersReducedMotion());
        setView(next);
    }, []);
    const fitCard = useCallback((card, instant = false) => {
        if (!card)
            return;
        // An open layer stack is fitted with its tiles above the card.
        const open = !folded.has(card.take.id) && stacks.has(card.take.id);
        const lift = open ? Math.round(card.h * TILE_SHARE) + TILE_LIFT : 0;
        const rect = { ...card, y: card.y - lift, h: card.h + lift };
        const fitted = fitView(rect, size, insets, 28, card.take.status === 'completed' ? 1.4 : 1);
        // Centering the selection leaves the poster beside it under the rail
        // whenever the free area is wider than the card. Pull that neighbor clear.
        glide(revealCovered(fitted, cards, card, size, insets, 28), instant);
    }, 
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [glide, size, insets, cards, folded, stacks.size]);
    const fitAll = () => {
        if (!cards.length)
            return;
        const last = cards[cards.length - 1];
        glide(fitView({ x: 0, y: -CARD_H / 2, w: last.x + last.w, h: CARD_H }, size, insets));
    };
    // Bring the selection (or a new version) into the free area whenever it, the panels or the window change.
    const layoutKey = cards.map((card) => `${card.take.id}:${card.x}:${card.w}`).join('|');
    const stackKey = [...stacks.keys()].filter((id) => !folded.has(id)).join(',');
    const key = `${selected?.take.id}:${stackKey}:${layoutKey}:${size.w}x${size.h}:${insets.left},${insets.top},${insets.right},${insets.bottom}:${scene ? `${sceneWidth},${sceneSize.h},${sceneReady}` : ''}`;
    useLayoutEffect(() => {
        if (scene) {
            if (!sceneReady)
                return;
            const scale = Math.min(1, (roomH - Math.min(SCENE_PADDING * 2, roomH / 4)) / sceneSize.h);
            glide({
                x: insets.left + (roomW - sceneWidth * scale) / 2,
                y: insets.top + (roomH - sceneSize.h * scale) / 2,
                scale,
            }, true);
            fittedOnce.current = true;
            return;
        }
        // Unmeasured or hidden (a viewport no bigger than the chrome around it): nothing to fit yet. The
        // first real fit snaps into place; later ones glide.
        if (roomW <= 56 || roomH <= 56)
            return;
        const instant = !fittedOnce.current;
        fittedOnce.current = true;
        if (selected)
            fitCard(selected, instant);
        else
            glide({
                x: insets.left + roomW / 2,
                y: insets.top + roomH / 2,
                scale: 1,
            }, instant);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
    const zoomAt = (factor, px, py) => {
        setAnimate(false);
        setView((old) => {
            const scale = clamp(old.scale * factor, MIN_SCALE, MAX_SCALE);
            const k = scale / old.scale;
            return { scale, x: px - (px - old.x) * k, y: py - (py - old.y) * k };
        });
    };
    const zoomCentre = (factor) => {
        setAnimate(true);
        zoomAt(factor, insets.left + (size.w - insets.left - insets.right) / 2, insets.top + (size.h - insets.top - insets.bottom) / 2);
    };
    // Native wheel listener: React's is passive, and pinch/scroll must not move the page.
    useEffect(() => {
        const el = root.current;
        if (!el)
            return;
        const wheel = (event) => {
            // An overlay may own its own scrolling; scene content uses the board gestures.
            const inPanel = event.target?.closest?.('[data-ff-scroll]');
            if (inPanel && !event.ctrlKey && !event.metaKey)
                return;
            event.preventDefault();
            if (inPanel)
                return;
            const rect = el.getBoundingClientRect();
            if (event.ctrlKey || event.metaKey) {
                zoomAt(Math.exp(-event.deltaY * 0.0045), event.clientX - rect.left, event.clientY - rect.top);
            }
            else {
                setAnimate(false);
                setView((old) => ({ ...old, x: old.x - event.deltaX, y: old.y - event.deltaY }));
            }
        };
        el.addEventListener('wheel', wheel, { passive: false });
        return () => el.removeEventListener('wheel', wheel);
    }, []);
    const layerAt = (target) => {
        const tile = target.closest('[data-layer]');
        return tile ? { stack: tile.dataset.stack, id: tile.dataset.layer } : undefined;
    };
    const down = (event) => {
        if (event.button !== 0 && event.button !== 1)
            return;
        if (pinch.current.size === 0)
            suppressSceneClick.current = false;
        else
            suppressSceneClick.current = true;
        pinch.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        const target = event.target;
        // Capture on the scene target so a tap retains native focus and click behavior.
        const capture = target.closest('[data-ff-scene]') ? target : event.currentTarget;
        capture.setPointerCapture(event.pointerId);
        if (pinch.current.size === 1)
            drag.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                vx: view.x,
                vy: view.y,
                moved: false,
                // Captured pointers report the board as their target on release, so the card (or a
                // stack's layer tile) is read here.
                card: event.target.closest('[data-card]')?.dataset.card,
                layer: layerAt(event.target),
            };
        setAnimate(false);
    };
    const move = (event) => {
        const points = pinch.current;
        if (!points.has(event.pointerId))
            return;
        const before = [...points.values()];
        points.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (points.size === 2) {
            const [a, b] = before;
            const [c, d] = [...points.values()];
            const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
            const rect = root.current.getBoundingClientRect();
            zoomAt(dist(c, d) / Math.max(1, dist(a, b)), (c.x + d.x) / 2 - rect.left, (c.y + d.y) / 2 - rect.top);
            if (drag.current)
                drag.current.moved = true;
            return;
        }
        const d = drag.current;
        if (!d || d.id !== event.pointerId)
            return;
        const dx = event.clientX - d.x;
        const dy = event.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 4)
            return;
        d.moved = true;
        suppressSceneClick.current = true;
        setGrabbing(true);
        setView((old) => ({ ...old, x: d.vx + dx, y: d.vy + dy }));
    };
    const up = (event) => {
        pinch.current.delete(event.pointerId);
        const d = drag.current;
        if (d?.id === event.pointerId) {
            // A click (no drag) on a card selects it.
            if (!d.moved && d.layer)
                stacks.get(d.layer.stack)?.onSelectLayer?.(d.layer.id);
            else if (!d.moved && d.card)
                onSelect(d.card);
            drag.current = null;
            setGrabbing(false);
        }
    };
    const percent = Math.round(view.scale * 100);
    const dot = 24 * view.scale;
    return (_jsxs("div", { ref: root, className: "lab-ff lab-workspace-canvas", "data-embedded": embedded || undefined, "data-grabbing": grabbing, style: {
            backgroundSize: `${dot}px ${dot}px`,
            backgroundPosition: `${view.x}px ${view.y}px`,
        }, onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onClickCapture: (event) => {
            if (event.detail &&
                suppressSceneClick.current &&
                event.target.closest('[data-ff-scene]')) {
                event.stopPropagation();
                event.preventDefault();
            }
        }, onDoubleClick: (event) => {
            const id = event.target.closest('[data-card]')?.dataset.card;
            const card = cards.find((row) => row.take.id === id);
            if (card)
                fitCard(card);
        }, role: "application", "aria-label": t('lab.board.canvasHint'), children: [_jsxs("div", { className: "lab-ff-world", "data-animate": animate, style: { transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }, onTransitionEnd: (event) => {
                    if (event.target === event.currentTarget)
                        setAnimate(false);
                }, children: [scene && (_jsx("div", { ref: sceneRef, className: "lab-ff-scene", "data-ff-scene": "", style: { width: sceneWidth, visibility: sceneReady ? undefined : 'hidden' }, children: scene.content })), cards.map((card) => {
                        const take = card.take;
                        const busy = take.status === 'pending' || take.status === 'processing';
                        const stack = stacks.get(take.id);
                        const open = openStack(take.id);
                        const tiles = open ? layoutTiles(card, open.layers.length) : [];
                        // One of its layers (a take of its own) is selected rather than the card itself.
                        const layerPicked = !!stack?.selectedLayerId ||
                            (take.id !== selectedId &&
                                !!stack?.layers.some((layer) => layer.takeId && layer.takeId === selectedId));
                        return (_jsxs(Fragment, { children: [open?.layers.map((layer, i) => {
                                    const tile = tiles[i];
                                    return (_jsxs("div", { className: "lab-ff-tile", "data-card": open.onSelectLayer ? undefined : layer.takeId, "data-hidden": layer.hidden || undefined, "aria-current": open.selectedLayerId !== undefined
                                            ? layer.id === open.selectedLayerId
                                            : !!layer.takeId && layer.takeId === selectedId && layer.takeId !== take.id, "data-layer": open.onSelectLayer ? layer.id : undefined, "data-stack": open.onSelectLayer ? take.id : undefined, style: { left: tile.x, top: tile.y, width: tile.w, height: tile.h }, children: [_jsx("img", { src: layer.thumbUrl, alt: layer.label, draggable: false }), _jsxs("span", { className: "lab-ff-tile-bar", style: { transform: `scale(${Math.min(3, 1 / view.scale)})` }, children: [_jsx("span", { className: "lab-ff-tile-label", children: layer.label }), open.onToggle && (_jsx("button", { type: "button", className: "lab-ff-tile-eye", "aria-pressed": !layer.hidden, "aria-label": layer.hidden
                                                            ? t('lab.board.showLayer', { name: layer.label })
                                                            : t('lab.board.hideLayer', { name: layer.label }), onPointerDown: (e) => e.stopPropagation(), onClick: (e) => {
                                                            e.stopPropagation();
                                                            open.onToggle(layer.id);
                                                        }, children: layer.hidden ? _jsx(F7EyeSlash, { size: 14 }) : _jsx(F7Eye, { size: 14 }) }))] })] }, layer.id));
                                }), _jsxs("figure", { "data-card": take.id, className: "lab-ff-card", "data-status": take.status, "data-transparent": takeIsTransparent(take) || undefined, "aria-current": take.id === selected?.take.id && !layerPicked, "data-layer-picked": layerPicked || undefined, style: { left: card.x, top: card.y, width: card.w, height: card.h }, children: [take.status === 'completed' && stack ? (_jsx("span", { className: "lab-ff-composite", children: stack.composite.map((url, i) => (_jsx("img", { src: url, alt: i === 0 ? take.prompt || t('lab.board.generatedImage') : '', draggable: false, onLoad: i === 0
                                                    ? (e) => {
                                                        const img = e.currentTarget;
                                                        const r = img.naturalWidth / Math.max(1, img.naturalHeight);
                                                        if (Number.isFinite(r) && Math.abs((ratios[take.id] ?? 0) - r) > 0.01)
                                                            setRatios((old) => ({ ...old, [take.id]: r }));
                                                    }
                                                    : undefined }, url))) })) : take.status === 'completed' ? (_jsx("img", { src: take.fileUrl, alt: take.prompt || t('lab.board.generatedImage'), draggable: false, onLoad: (e) => {
                                                const img = e.currentTarget;
                                                const r = img.naturalWidth / Math.max(1, img.naturalHeight);
                                                if (Number.isFinite(r) && Math.abs((ratios[take.id] ?? 0) - r) > 0.01)
                                                    setRatios((old) => ({ ...old, [take.id]: r }));
                                            } })) : busy ? (_jsxs("div", { className: "lab-ff-state", role: "status", children: [_jsx(PixelLoader, { size: 40, label: t('lab.board.creating') }), _jsx("b", { children: t('lab.board.takingShape') }), _jsxs("small", { children: [elapsed(take.createdAt, now), " \u00B7", ' ', t(slowTake(take) ? 'lab.board.usuallyLong' : 'lab.board.usually')] })] })) : (_jsxs("div", { className: "lab-ff-state", role: "alert", children: [_jsx("b", { children: t('lab.board.didntWork') }), _jsx("small", { children: takeErrorText(take, t, t('lab.board.tryAnother')) }), _jsxs("span", { className: "lab-ff-state-actions", children: [_jsxs(Button, { type: "button", variant: "elevated", onPointerDown: (e) => e.stopPropagation(), onClick: () => onRetry(take), children: [_jsx(F7ArrowClockwise, { size: 18 }), " ", t('lab.canvas.tryAgain')] }), _jsxs(Button, { type: "button", variant: "destructive", onPointerDown: (e) => e.stopPropagation(), onClick: () => onRemove(take), children: [_jsx(F7Trash, { size: 18 }), " ", t('lab.canvas.remove')] })] })] })), _jsxs("figcaption", { className: "lab-ff-label", style: { transform: `scale(${1 / view.scale})` }, children: [take.starred && _jsx(F7StarFill, { size: 11 }), _jsxs("span", { className: "lab-ff-label-text", children: [(take.model && (modelLabel?.(take.model) || humanModel(take.model))) ||
                                                            t(`lab.canvas.op_${take.operation}`), ' ', "#", card.number] }), take.outputs?.some((output) => output.role === 'svg') && (_jsx("span", { className: "lab-ff-label-tag", children: "SVG" })), stack ? (_jsxs("button", { type: "button", className: "lab-ff-label-tag lab-ff-layers-toggle", "aria-expanded": !!open, "aria-label": open ? t('lab.board.hideLayers') : t('lab.board.showLayers'), title: open ? t('lab.board.hideLayers') : t('lab.board.showLayers'), onPointerDown: (e) => e.stopPropagation(), onClick: () => setFolded((old) => {
                                                        const next = new Set(old);
                                                        if (!next.delete(take.id))
                                                            next.add(take.id);
                                                        return next;
                                                    }), children: [_jsx(F7SquareStack3dUp, { size: 12 }), " ", stack.layers.length] })) : ((take.outputs?.filter((output) => output.role === 'image').length ?? 0) > 0 && (_jsxs("span", { className: "lab-ff-label-tag", children: ["+", take.outputs.filter((output) => output.role === 'image').length] }))), take.status === 'failed' && _jsx(F7Xmark, { size: 11 })] })] }, take.id)] }, take.id));
                    })] }), !cards.length && !scene && (_jsx("div", { className: "lab-ff-empty-frame", style: {
                    top: insets.top,
                    right: insets.right,
                    bottom: insets.bottom,
                    left: insets.left,
                }, children: emptyContent ?? (_jsxs("div", { className: "lab-ff-empty", children: [_jsx(PixelArtwork, { variant: "orbit", seed: "image-canvas", size: 84, tone: "muted", animated: true }), _jsx("b", { children: t('lab.board.endless') }), _jsx("small", { children: signedIn
                                ? t('lab.board.describeBelow')
                                : t('lab.board.describeSignIn') }), _jsx("span", { className: "lab-ff-starters", children: starters.map((starter) => (_jsx(Button, { type: "button", variant: "elevated", onPointerDown: (e) => e.stopPropagation(), onClick: () => onStarter(starter.prompt), children: starter.label }, starter.label))) })] })) })), cards.length > 0 && (_jsx(GlassScope, { className: "lab-ff-zoom-layer", style: { right: insets.right + 14 }, children: _jsxs(GlassGroup, { className: "lab-ff-zoom", onPointerDown: (e) => e.stopPropagation(), role: "toolbar", "aria-label": t('lab.board.zoom'), children: [_jsx(Button, { type: "button", variant: "ghost", appearance: "toolbar", controlSize: "icon", "aria-label": t('lab.board.zoomOut'), onClick: () => zoomCentre(1 / 1.25), children: _jsx(F7Minus, { size: 20 }) }), _jsxs(Button, { type: "button", variant: "ghost", appearance: "toolbar", controlSize: "icon", className: "lab-ff-percent", "aria-label": t('lab.board.fitSelection'), title: t('lab.board.fitSelection'), onClick: () => fitCard(selected), children: [percent, "%"] }), _jsx(Button, { type: "button", variant: "ghost", appearance: "toolbar", controlSize: "icon", "aria-label": t('lab.board.zoomIn'), onClick: () => zoomCentre(1.25), children: _jsx(F7Plus, { size: 20 }) }), _jsx(Button, { type: "button", variant: "ghost", appearance: "toolbar", controlSize: "icon", "aria-label": t('lab.board.showAllVersions'), title: t('lab.board.showAll'), onClick: fitAll, disabled: cards.length < 2, children: _jsx(F7ArrowUpLeftArrowDownRight, { size: 20 }) })] }) }))] }));
}
//# sourceMappingURL=freeform-board.js.map
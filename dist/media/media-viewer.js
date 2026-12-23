'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from 'react';
import { F7ChevronLeft, F7ChevronRight, F7Photo, F7Xmark } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { motionOf } from '../physics/motion-value.js';
import { useMotionValue } from '../physics/react.js';
import { PresentationHost } from '../presentation/host.js';
import { IconButton } from '../primitives/button.js';
import { cn } from '../utils.js';
import { attachMediaGestures } from './media-gestures.js';
import { MEDIA_GAP, MEDIA_TAP_ZOOM, NO_ZOOM, backdropOf, coverStyle, fittedRect, mixRect, pullCloses, pulledBy, pulledRect, scaledRect, swipeStep, zoomAt, zoomedRect, clampZoom, } from './media-viewer-model.js';
import './media-viewer.css';
/** The thumbnail of a `MediaViewer` item on the page. The viewer grows out of it, and closing puts the media back in it. */
export function MediaViewerSource({ id, radius, className, ...props }) {
    return _jsx("span", { ...props, className: cn('lab-media-source', className), "data-lab-media-source": id, "data-radius": radius });
}
/** The newest thumbnail of `id` that is on the screen (the pressed one first: the same media may be there twice). */
function findSource(id, opener) {
    const seen = (el) => {
        const r = el.getBoundingClientRect();
        return el.isConnected && r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
    };
    if (opener?.dataset.labMediaSource === id && seen(opener))
        return opener;
    const all = [...document.querySelectorAll('[data-lab-media-source]')];
    return all.reverse().find((el) => el.dataset.labMediaSource === id && seen(el)) ?? null;
}
/**
 * Pictures and videos over the whole screen, like the photo library of a phone: the media grows out of its
 * `MediaViewerSource`; a swipe (or an arrow key) goes to the next one; a pinch, a double tap or the wheel zooms; a tap hides
 * the bars; a pull down (or Escape, or the close button) puts it back. Mount it to open it, and unmount it in `onClose`.
 */
export function MediaViewer({ items, initialIndex = 0, onClose, actions }) {
    const { t, dir } = useI18n();
    const rtl = dir === 'rtl';
    const [index, setIndex] = React.useState(() => Math.min(Math.max(initialIndex, 0), Math.max(0, items.length - 1)));
    const [bars, setBars] = React.useState(true);
    const [closing, setClosing] = React.useState(false);
    const [sizes, setSizes] = React.useState({});
    const [opener] = React.useState(() => (typeof document === 'undefined' ? null : (document.activeElement?.closest('[data-lab-media-source]') ?? null)));
    /** 0 = in its thumbnail, 1 = on the screen. */
    const open = useMotionValue(0);
    /** Which item is in the middle, as a fraction while swiping. */
    const page = useMotionValue(index);
    const pull = useMotionValue(0, 0.5);
    const stage = React.useRef(null);
    const backdrop = React.useRef(null);
    const root = React.useRef(null);
    const closeButton = React.useRef(null);
    const slides = React.useRef(new Map());
    const zoom = React.useRef(NO_ZOOM);
    const from = React.useRef(null);
    const home = React.useRef(null);
    const item = items[Math.min(index, items.length - 1)];
    const view = () => ({ width: stage.current?.clientWidth ?? 0, height: stage.current?.clientHeight ?? 0 });
    /** Moves the hidden thumbnail to the current item's: the media is in one place at a time. */
    const hide = (id) => {
        const element = id == null ? null : findSource(id, opener);
        if (home.current && home.current.element !== element)
            home.current.element.style.opacity = '';
        if (!element) {
            home.current = null;
            return;
        }
        const box = element.getBoundingClientRect();
        const host = stage.current?.getBoundingClientRect();
        const radius = element.dataset.radius ?? getComputedStyle(element).borderTopLeftRadius;
        element.style.opacity = '0';
        home.current = { element, radius: parseFloat(radius) || 0, rect: { x: box.x - (host?.x ?? 0), y: box.y - (host?.y ?? 0), width: box.width, height: box.height } };
    };
    // Read through a ref: motion values and listeners call the newest one.
    const paint = React.useRef(() => { });
    paint.current = () => {
        const box = view();
        if (!box.width)
            return;
        const t = Math.min(Math.max(open.get(), 0), 1);
        const pulled = pulledBy(pull.get(), box.height);
        if (backdrop.current)
            backdrop.current.style.opacity = String(t * backdropOf(pulled));
        items.forEach((it, i) => {
            const slide = slides.current.get(it.id);
            const frame = slide?.firstElementChild;
            if (!slide || !frame)
                return;
            const here = i === index;
            const fitted = fittedRect(it.size ?? sizes[it.id], box);
            let rect = fitted;
            let radius = 0;
            let opacity = 1;
            if (here) {
                rect = from.current ?? zoomedRect(pulledRect(fitted, pull.get(), box.height), zoom.current, box);
                if (t < 1) {
                    if (home.current) {
                        rect = mixRect(home.current.rect, rect, t);
                        radius = home.current.radius * (1 - t);
                    }
                    else {
                        // Nothing to go back to: it fades where it is.
                        opacity = t;
                        rect = scaledRect(rect, 0.9 + 0.1 * t);
                    }
                }
            }
            slide.style.transform = `translateX(${(i - page.get()) * (box.width + MEDIA_GAP) * (rtl ? -1 : 1)}px)`;
            frame.style.width = `${fitted.width}px`;
            frame.style.height = `${fitted.height}px`;
            frame.style.opacity = String(opacity);
            Object.assign(frame.style, coverStyle(fitted, rect, radius));
        });
    };
    React.useLayoutEffect(() => paint.current());
    React.useLayoutEffect(() => {
        const draw = () => paint.current();
        const offs = [open, page, pull].map((value) => value.subscribe(draw));
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw);
        if (stage.current)
            observer?.observe(stage.current);
        hide(item?.id ?? null);
        draw();
        void open.animateTo(1, { spring: 'smooth', instant: motionOf() !== 'full' });
        return () => {
            for (const off of offs)
                off();
            observer?.disconnect();
            for (const value of [open, page, pull])
                value.stop();
            hide(null);
        };
    }, []);
    const setZoom = (next) => {
        zoom.current = next;
        if (root.current)
            root.current.dataset.zoomed = String(next.scale > 1.01);
        paint.current();
    };
    const show = (next, velocity) => {
        if (closing)
            return;
        const to = Math.min(Math.max(next, 0), items.length - 1);
        if (to !== index) {
            zoom.current = NO_ZOOM;
            if (root.current)
                root.current.dataset.zoomed = 'false';
            setIndex(to);
            hide(items[to].id);
        }
        void page.animateTo(to, { spring: 'smooth', velocity, instant: motionOf() !== 'full' });
    };
    const close = async () => {
        if (closing || !item)
            return;
        const box = view();
        // From where it is now, zoomed or pulled.
        from.current = zoomedRect(pulledRect(fittedRect(item.size ?? sizes[item.id], box), pull.get(), box.height), zoom.current, box);
        pull.stop();
        zoom.current = NO_ZOOM;
        setClosing(true);
        hide(item.id);
        paint.current();
        const done = await open.animateTo(0, { spring: { duration: 0.38, bounce: 0 }, instant: motionOf() !== 'full' });
        if (!done)
            return;
        hide(null);
        onClose();
    };
    const gestures = React.useRef(null);
    gestures.current = () => ({
        zoom: zoom.current,
        disabled: closing,
        swipes: items.length > 1,
        pinch(start, scale, at, moved) {
            const box = view();
            const zoomed = zoomAt(start, start.scale * scale, at.x - box.width / 2, at.y - box.height / 2, box);
            setZoom(clampZoom({ ...zoomed, x: zoomed.x + moved.x, y: zoomed.y + moved.y }, box));
        },
        pan(start, dx, dy) {
            setZoom(clampZoom({ ...start, x: start.x + dx, y: start.y + dy }, view()));
        },
        swipe(dx) {
            const width = view().width + MEDIA_GAP;
            const at = index - (dx / width) * (rtl ? -1 : 1);
            // Past either end it follows with resistance.
            const last = items.length - 1;
            page.track(at < 0 ? at / 3 : at > last ? last + (at - last) / 3 : at);
        },
        swiped(dx, velocity) {
            const width = view().width + MEDIA_GAP;
            show(index + swipeStep(dx, velocity, width, rtl), (-velocity / width) * (rtl ? -1 : 1));
        },
        pull(dy) {
            pull.track(dy);
            if (root.current)
                root.current.dataset.pulled = String(pulledBy(dy, view().height) >= 0.02);
        },
        pulled(dy, velocity) {
            if (pullCloses(dy, velocity))
                return void close();
            if (root.current)
                root.current.dataset.pulled = 'false';
            void pull.animateTo(0, { spring: 'release', velocity, instant: motionOf() !== 'full' });
        },
        tap() {
            setBars((shown) => !shown);
        },
        doubleTap(at) {
            const box = view();
            setZoom(zoom.current.scale > 1.01 ? NO_ZOOM : zoomAt(NO_ZOOM, MEDIA_TAP_ZOOM, at.x - box.width / 2, at.y - box.height / 2, box));
        },
        wheel(factor, at) {
            const box = view();
            setZoom(zoomAt(zoom.current, zoom.current.scale * factor, at.x - box.width / 2, at.y - box.height / 2, box));
        },
    });
    React.useEffect(() => (stage.current ? attachMediaGestures(stage.current, () => gestures.current()) : undefined), []);
    const onKeyDown = (e) => {
        if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.target.closest('[role=slider], input, textarea'))
            return;
        e.preventDefault();
        show(index + ((e.key === 'ArrowRight') !== rtl ? 1 : -1));
    };
    if (!item)
        return null;
    const subtitle = [item.subtitle, items.length > 1 ? t('lab.media.count', { index: index + 1, count: items.length }) : null].filter(Boolean).join(' · ');
    return (_jsx(PresentationHost, { kind: "media-viewer", label: item.label, initialFocusRef: closeButton, onEscape: () => void close(), children: _jsxs("div", { ref: root, className: "lab-media-viewer", "data-bars": bars && !closing, onKeyDown: onKeyDown, children: [_jsx("div", { ref: backdrop, className: "lab-media-backdrop", "aria-hidden": "true" }), _jsx("div", { ref: stage, className: "lab-media-stage", children: items.map((it, i) => Math.abs(i - index) > 1 ? null : (_jsx("div", { className: "lab-media-slide", ref: (el) => void (el ? slides.current.set(it.id, el) : slides.current.delete(it.id)), "aria-hidden": i === index ? undefined : true, inert: i !== index, children: _jsx("div", { className: "lab-media-frame", role: "group", "aria-label": it.label, children: it.render ? (it.render(i === index && !closing)) : (_jsx(Picture, { src: it.src, placeholder: it.placeholder, onSize: (size) => !it.size && setSizes((all) => (all[it.id] ? all : { ...all, [it.id]: size })) })) }) }, it.id))) }), _jsxs("div", { className: "lab-media-bars", children: [_jsxs("div", { className: "lab-media-top", children: [_jsx(IconButton, { ref: closeButton, variant: "elevated", "aria-label": t('lab.common.close'), onClick: () => void close(), children: _jsx(F7Xmark, { size: 20, "aria-hidden": "true" }) }), _jsxs("div", { className: "lab-media-heading", children: [item.title && _jsx("span", { className: "lab-media-title", dir: "auto", children: item.title }), subtitle && _jsx("span", { className: "lab-media-subtitle", children: subtitle })] }), actions?.(item)] }), (item.caption || item.controls) && (_jsxs("div", { className: "lab-media-bottom", children: [item.caption && _jsx("p", { className: "lab-media-caption", dir: "auto", children: item.caption }), item.controls] })), index > 0 && (_jsx(IconButton, { className: "lab-media-arrow", "data-step": "previous", variant: "elevated", "aria-label": t('lab.media.previous'), onClick: () => show(index - 1), children: rtl ? _jsx(F7ChevronRight, { size: 20, "aria-hidden": "true" }) : _jsx(F7ChevronLeft, { size: 20, "aria-hidden": "true" }) })), index < items.length - 1 && (_jsx(IconButton, { className: "lab-media-arrow", "data-step": "next", variant: "elevated", "aria-label": t('lab.media.next'), onClick: () => show(index + 1), children: rtl ? _jsx(F7ChevronLeft, { size: 20, "aria-hidden": "true" }) : _jsx(F7ChevronRight, { size: 20, "aria-hidden": "true" }) }))] })] }) }));
}
/** A picture of the viewer: read when it first comes near the screen, its preview under it until then. */
function Picture({ src, placeholder, onSize }) {
    const [url, setUrl] = React.useState(typeof src === 'string' ? src : null);
    const [loaded, setLoaded] = React.useState(false);
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => {
        if (typeof src === 'string')
            return setUrl(src);
        let on = true;
        src().then((read) => on && setUrl(read), () => on && setFailed(true));
        return () => {
            on = false;
        };
        // Read once: a new function for the same item is the same picture.
    }, [typeof src === 'string' ? src : null]);
    return (_jsxs(_Fragment, { children: [!loaded && !failed && placeholder && _jsx("img", { className: "lab-media-placeholder", src: placeholder, alt: "", draggable: false }), failed ? (_jsx(F7Photo, { className: "lab-media-broken", size: 32, "aria-hidden": "true" })) : (url != null && (_jsx("img", { className: "lab-media-picture", src: url, alt: "", draggable: false, onLoad: (e) => {
                    setLoaded(true);
                    onSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight });
                }, onError: () => setFailed(true) })))] }));
}
//# sourceMappingURL=media-viewer.js.map
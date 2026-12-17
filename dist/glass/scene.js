import { MotionValue, onMeasureFrame, onRenderFrame } from '../physics/motion-value.js';
import { SPRINGS } from '../physics/spring.js';
import { boundsOf, clampRadius, clipAxes, clipInset, clippedGlassPaths, hostFrame, memberClip, openClip, shapePath, toLocalPoint, toLocalRect, toScreenPoint, translatePath, } from './geometry.js';
import { DEFAULT_GLASS_LIGHT, glassLightToward, rimGradient, surfaceReflection, surfaceShade, highlightSurface } from './light.js';
import { glassMemberRect } from './member-bounds.js';
import { GLASS_FOLLOW_ATTRIBUTE, GLASS_INSTANT_ATTRIBUTE, GLASS_SETTLED_EVENT, glassChangesAtOnce, glassWindowResized, planGlassTransition, sameRect, sameSize } from './transitions.js';
import { adaptiveGlassTone, backdropTone, parseCssColor } from './adaptive.js';
import { obsoleteRimRegions, rimBufferCapacity } from './rim-buffer.js';
import { GLASS_MENU, GLASS_SHADOW, liquidHairline, glassHairline, glassKindBlur, glassSize } from './material.js';
import { bandPath, hairlineBands } from './hairline.js';
import { GLASS_CONTENT_FOLLOW, GLASS_GLOW_START, HELD_GLOW_RADIUS, GLASS_HELD_GLOW, GLASS_PRESS_SCALE, glassContentClip, glassGlowRadius, glassLayoutRect, glassStretch, heldGlowStops, pressedShape } from './press.js';
import { cornerFit, cssCornerRadius, cssCornerShape, trueCornerRadius } from '../brand/corner-fit.js';
function node(tag, attrs) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs))
        element.setAttribute(key, String(value));
    return element;
}
/** How far (px) a member may reach past the container and still be drawn (overshoot, growing bubbles). */
export const GLASS_MARGIN = 32;
const SPRING = SPRINGS.snappy;
/** Least time between backdrop samples while scrolling. */
const SAMPLE_GAP_MS = 120;
/**
 * What sits behind still glass changes only through the page: its DOM (content, classes, backdrop
 * tones, the theme), images loading, transitions and animations settling, and the window's size.
 * One page-wide watch hears those and tells every scene, which re-reads its backdrop if it is on
 * screen (throttled like scrolling). Nothing polls, so a still page does no glass work at all.
 * Changes made inside glass containers (their own painting) are ignored.
 */
const backdropListeners = new Set();
let backdropObserver = null;
const BACKDROP_ATTRIBUTES = ['class', 'data-lab-backdrop', 'data-lab-theme', 'hidden', 'open', 'src'];
const BACKDROP_EVENTS = ['load', 'transitionend', 'animationend'];
const outsideGlass = (node) => {
    const element = node instanceof Element ? node : node?.parentElement;
    return !!element && !element.closest('[data-glass-container]');
};
const notifyBackdrop = () => {
    for (const listener of backdropListeners)
        listener();
};
const onBackdropEvent = (event) => {
    if (outsideGlass(event.target))
        notifyBackdrop();
};
function watchBackdrop(listener) {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined')
        return () => { };
    if (!backdropListeners.size) {
        backdropObserver = new MutationObserver((records) => {
            if (records.some((record) => outsideGlass(record.target)))
                notifyBackdrop();
        });
        backdropObserver.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: BACKDROP_ATTRIBUTES });
        for (const type of BACKDROP_EVENTS)
            document.addEventListener(type, onBackdropEvent, { capture: true, passive: true });
        window.addEventListener('resize', notifyBackdrop, { passive: true });
    }
    backdropListeners.add(listener);
    return () => {
        backdropListeners.delete(listener);
        if (backdropListeners.size)
            return;
        backdropObserver?.disconnect();
        backdropObserver = null;
        for (const type of BACKDROP_EVENTS)
            document.removeEventListener(type, onBackdropEvent, { capture: true });
        window.removeEventListener('resize', notifyBackdrop);
    };
}
/** One bubble's glass: an animated rect, its corner radius and, while alive, its element. */
class Shape {
    x;
    y;
    width;
    height;
    scale;
    /** Press response: swell and stretch toward a dragging finger. */
    press = new MotionValue(1, 0.0005);
    stretchX = new MotionValue(0, 0.05);
    stretchY = new MotionValue(0, 0.05);
    radius = 0;
    cornerExponent;
    layout = null;
    /** The part of the container this bubble may paint in (its clipping ancestors); undefined when unclipped. */
    clip;
    /** Translation written to the element so its content rides with the glass. */
    offset = { x: 0, y: 0 };
    /** The scale actually written to the content, which may lag the spring's next value. */
    contentScale = 1;
    /** Content follows the glass only for moves of the same bubble, not while growing out of another. */
    carry = true;
    /** Growing out of the bubble that left its place: springs to its rect even while its element is
     * animated, so a replacement that fades in with a transition still grows, not pops. */
    growing = false;
    leaving = false;
    token = 0;
    constructor(rect, scale = 1) {
        this.x = new MotionValue(rect.x, 0.05);
        this.y = new MotionValue(rect.y, 0.05);
        this.width = new MotionValue(rect.width, 0.05);
        this.height = new MotionValue(rect.height, 0.05);
        this.scale = new MotionValue(scale, 0.001);
    }
    rect() {
        return { x: this.x.get(), y: this.y.get(), width: this.width.get(), height: this.height.get() };
    }
    /** Where its springs are heading (its rect when at rest). */
    target() {
        return { x: this.x.getTarget(), y: this.y.getTarget(), width: this.width.getTarget(), height: this.height.getTarget() };
    }
    /** The rect drawn this frame (scaled around its centre while materializing). */
    /** The glass this frame before a press swells it (scaled about its centre while materializing). */
    unpressed() {
        const s = Math.max(0, this.scale.get());
        const w = this.width.get() * s;
        const h = this.height.get() * s;
        return { x: this.x.get() + (this.width.get() - w) / 2, y: this.y.get() + (this.height.get() - h) / 2, width: w, height: h, radius: this.radius * s };
    }
    visual() {
        const s = Math.max(0, this.scale.get());
        const w = this.width.get() * s;
        const h = this.height.get() * s;
        const base = {
            x: this.x.get() + (this.width.get() - w) / 2,
            y: this.y.get() + (this.height.get() - h) / 2,
            width: w,
            height: h,
            radius: this.radius * s,
            ...(this.cornerExponent === undefined ? {} : { cornerExponent: this.cornerExponent }),
        };
        return pressedShape(base, this.press.get(), this.stretchX.get(), this.stretchY.get());
    }
    values() {
        return [this.x, this.y, this.width, this.height, this.scale, this.press, this.stretchX, this.stretchY];
    }
    set(rect) {
        this.x.set(rect.x);
        this.y.set(rect.y);
        this.width.set(rect.width);
        this.height.set(rect.height);
    }
    animate(rect, instant, spring = SPRING) {
        return Promise.all([
            this.x.animateTo(rect.x, { spring, instant }),
            this.y.animateTo(rect.y, { spring, instant }),
            this.width.animateTo(rect.width, { spring, instant }),
            this.height.animateTo(rect.height, { spring, instant }),
        ]).then((done) => done.every(Boolean));
    }
}
/** Animated properties that move or resize a box (opacity and colour don't). */
const GEOMETRY = /^(all|transform|translate|scale|rotate|width|height|min-|max-|top|left|right|bottom|inset|margin|padding|offset|grid|flex|zoom)/;
/** True when `animation` is running and changes geometry (CSS transition, keyframes or WAAPI). */
export function movesGeometry(animation) {
    if (animation.playState !== 'running')
        return false;
    const transition = animation.transitionProperty;
    if (transition)
        return GEOMETRY.test(transition);
    const effect = animation.effect;
    // Keyframe objects also carry bookkeeping keys (offset, easing, composite); skip those.
    const properties = (effect?.getKeyframes?.().flatMap((frame) => Object.keys(frame)) ?? []).filter((name) => !['offset', 'computedOffset', 'easing', 'composite'].includes(name));
    return properties.some((name) => GEOMETRY.test(name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())));
}
const radiusOf = (element) => {
    const value = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius);
    return Number.isFinite(value) ? value : 0;
};
/**
 * The engine behind GlassContainer: tracks bubbles, springs their glass between layouts, plans
 * splits and merges, and paints one material (a backdrop clipped to the blended outline, plus an
 * SVG for edge, light and shadow). DOM-only; React just hands it elements.
 */
export class GlassScene {
    host;
    backdrop;
    paint;
    shadow;
    members = new Map();
    cornerFit = 1;
    /** The window's size at the last measure: a window resize alone moves the glass with it. */
    measuredViewport = null;
    shapes = new Map();
    /** When the container was first measured with a box (null while it has never been rendered). */
    shownAt = null;
    measureQueued = false;
    drawHook = null;
    wasMoving = false;
    /** The outline the shadow was last asked for, when it last changed, and whether it is resting. */
    shadowKey = '';
    shadowChangedAt = -Infinity;
    shadowHeld = false;
    drawInput = null;
    dirty = false;
    resize = null;
    mutations = null;
    pointer = null;
    cache = { key: '', paths: [] };
    /** The backdrop pieces drawn for `cache.paths` (see `backdropPaths`). */
    piecePaths = [];
    /** Scrollers inside the container that scrolled since the last measure: their bubbles follow exactly. */
    scrolled = new Set();
    uid;
    pressed = null;
    glow = null;
    spacing = 8;
    reduceMotion = false;
    followPointer = true;
    /** Bubbles swell, stretch and glow under a press (Apple's interactive glass). */
    interactive = true;
    /** Small glass flips light/dark to stay legible over what is behind it. */
    adaptive = true;
    /** ThemeConfig `glassTint`: 0 clear … 1 tinted (the CSS reads `--lab-glass-tint`; the blur and hairline need the number). */
    cornerShape = 'superellipse';
    tint = 0;
    /** Which material it paints (GlassContainer `material`): regular glass, or menus' thick glass. */
    material = 'regular';
    /** ThemeConfig `glassBlur`: the measured backdrop blur, sized per cluster. */
    blur = false;
    /** ThemeConfig `glassRefraction`: liquid glass, which frosts on the web (it never bends the backdrop). */
    refraction = true;
    highlightWidth = 1;
    highlightProfile = 'rim';
    highlightStrength = 1;
    disposed = false;
    /** True while some bubble (or an ancestor up to the container) runs a geometric animation. */
    tracking = false;
    /** One backdrop element per cluster: a lone bubble clips with border-radius, which every
     * browser applies to backdrop-filter; only merging bubbles need a path clip, in their own box. */
    pieces = [];
    /** Per cluster, the hairline's ring and sliver paths, in their own SVG layer above the glass. */
    hairlines = [];
    hairlineHost = null;
    /** Cancels a queued backdrop read (and the write that follows it). */
    stopSample = null;
    visibility = null;
    unwatchBackdrop = null;
    /** False while the container is off screen: scrolls and pointer moves then cost nothing. */
    onScreen = true;
    lastSample = 0;
    sampleLater = null;
    constructor(host, backdrop, paint, shadow, uid) {
        this.host = host;
        this.backdrop = backdrop;
        this.paint = paint;
        this.shadow = shadow;
        this.uid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
        backdrop.replaceChildren();
        // The shadow fades while the glass changes shape (see draw()).
        shadow.style.transition = 'opacity 160ms ease-out';
        if (typeof ResizeObserver !== 'undefined') {
            this.resize = new ResizeObserver(() => this.requestMeasure());
            this.resize.observe(host);
        }
        if (typeof MutationObserver !== 'undefined') {
            // Bubbles hidden with `inert`, `hidden` or `data-glass-hidden` (collapsed toolbars, search
            // taking over, a title scrolled away) leave the glass.
            this.mutations = new MutationObserver(() => this.requestMeasure());
            this.mutations.observe(host, { subtree: true, attributes: true, attributeFilter: ['inert', 'hidden', 'data-glass-hidden'] });
        }
        host.addEventListener('pointerdown', this.onPressStart, { passive: true });
        host.ownerDocument?.addEventListener(GLASS_SETTLED_EVENT, this.onSettled);
        window.addEventListener('scroll', this.onScroll, { passive: true, capture: true });
        // Content can change behind still glass (a photo loads, a tab switches, the theme flips): the
        // page-wide watch re-reads the backdrop on those changes, only while this glass is on screen.
        this.unwatchBackdrop = watchBackdrop(this.onBackdropChange);
        if (typeof IntersectionObserver !== 'undefined') {
            this.visibility = new IntersectionObserver(([entry]) => {
                const wasOnScreen = this.onScreen;
                this.onScreen = !!entry?.isIntersecting;
                // Coming back on screen: catch up on what changed behind it while it was away.
                if (this.onScreen && !wasOnScreen) {
                    this.requestSample();
                    this.scheduleDraw();
                }
            });
            this.visibility.observe(host);
        }
    }
    /**
     * The page changed somewhere (a dialog opened, content loaded): read the backdrop once things
     * settle, never in the frame of the change, which is often busy (a presentation's first frame).
     */
    onBackdropChange = () => {
        if (!this.onScreen || !this.adaptive || this.disposed)
            return;
        if (this.sampleLater)
            clearTimeout(this.sampleLater);
        this.sampleLater = setTimeout(() => {
            this.sampleLater = null;
            this.lastSample = performance.now();
            this.requestSample();
        }, SAMPLE_GAP_MS);
    };
    /** Any scroll changes what is behind the glass; a scroller inside the container also moves bubbles. */
    onScroll = (event) => {
        if (!this.onScreen)
            return;
        if (event.target instanceof Element && event.target !== this.host && this.host.contains(event.target)) {
            this.scrolled.add(event.target);
            this.requestMeasure();
        }
        this.requestSampleWhileScrolling();
    };
    /** Reading the backdrop (elementsFromPoint + styles) at most every SAMPLE_GAP_MS while scrolling, and once after. */
    requestSampleWhileScrolling() {
        const now = performance.now();
        if (now - this.lastSample >= SAMPLE_GAP_MS) {
            this.lastSample = now;
            this.requestSample();
        }
        if (this.sampleLater)
            clearTimeout(this.sampleLater);
        this.sampleLater = setTimeout(() => {
            this.sampleLater = null;
            this.lastSample = performance.now();
            this.requestSample();
        }, SAMPLE_GAP_MS);
    }
    /** Re-reads what is behind the glass on the next frame (scroll, theme or layout changed). */
    requestSample = () => {
        if (this.stopSample || this.disposed || typeof requestAnimationFrame === 'undefined')
            return;
        // Read in the shared measure phase, with every other glass read, and write in the render
        // phase: the read never forces a style or layout pass after another scene has painted.
        let stopRender = () => { };
        const stopMeasure = onMeasureFrame(() => {
            stopMeasure();
            const tone = this.readBackdropTone();
            stopRender = onRenderFrame(() => {
                stopRender();
                this.stopSample = null;
                this.applyBackdropTone(tone);
            });
        });
        this.stopSample = () => {
            stopMeasure();
            stopRender();
        };
    };
    /** The tone behind the glass when it should flip (adaptive tint), else null. Reads only. */
    readBackdropTone() {
        const paths = this.cache.paths;
        let tone = null;
        if (this.adaptive && this.material === 'regular' && paths.length && typeof document.elementsFromPoint === 'function') {
            const frame = this.frame();
            const tones = paths.map((path) => {
                const { x, y } = toScreenPoint(frame, path.bounds.x + path.bounds.width / 2, path.bounds.y + path.bounds.height / 2);
                const samples = document
                    .elementsFromPoint(x, y)
                    .filter((element) => !this.host.contains(element) && !element.closest('[data-glass-container]'))
                    .map((element) => ({
                    tone: element.closest('[data-lab-backdrop]')?.getAttribute('data-lab-backdrop'),
                    color: getComputedStyle(element).backgroundColor,
                }));
                return backdropTone(samples);
            });
            const mode = document.documentElement.getAttribute('data-lab-theme') === 'dark' ? 'dark' : 'light';
            tone = adaptiveGlassTone(tones, mode, Math.max(...paths.map((path) => path.bounds.height)));
        }
        return tone;
    }
    applyBackdropTone(tone) {
        if (this.disposed || (tone ?? null) === this.host.getAttribute('data-glass-backdrop'))
            return;
        if (tone)
            this.host.setAttribute('data-glass-backdrop', tone);
        else
            this.host.removeAttribute('data-glass-backdrop');
        // Update material uniforms without remeasuring geometry or replacing the optical layer.
        this.scheduleDraw();
    }
    onPressStart = (event) => {
        if (!this.interactive || this.reduceMotion || event.button > 0 || this.pressed)
            return;
        const target = event.target;
        // Fields, and controls that answer a press with glass of their own (a segmented control's lens).
        // A tab bar's track (`data-glass-own-press="glow"`) has its own lens but still lights its bar
        // under the held tab (GLASS_HELD_GLOW); the bar neither swells nor stretches, only the lens grows.
        if (!target || target.closest('input, textarea, select, [contenteditable="true"]'))
            return;
        const own = target.closest('[data-glass-own-press]')?.getAttribute('data-glass-own-press');
        if (own !== undefined && own !== null && own !== 'glow')
            return;
        const glowOnly = own === 'glow';
        const element = target.closest('[data-glass-member]');
        const id = element && [...this.members].find(([, member]) => member.element === element)?.[0];
        const shape = id ? this.shapes.get(id) : undefined;
        if (!id || !shape || shape.leaving)
            return;
        this.pressed = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, glowOnly };
        if (glowOnly) {
            const point = toLocalPoint(this.frame(), event.clientX, event.clientY);
            const glow = { x: point.x, y: point.y, radius: new MotionValue(HELD_GLOW_RADIUS, 0.5), opacity: new MotionValue(0, 0.005), held: id };
            this.glow = glow;
            void glow.opacity.animateTo(1, { spring: SPRINGS.snappy });
            window.addEventListener('pointermove', this.onPressMove, { passive: true });
            window.addEventListener('pointerup', this.onPressEnd, { passive: true });
            window.addEventListener('pointercancel', this.onPressEnd, { passive: true });
            this.scheduleDraw();
            return;
        }
        // Large surfaces (docks, panels) glow but don't swell.
        if (shape.height.get() <= 64)
            void shape.press.animateTo(GLASS_PRESS_SCALE, { spring: SPRING });
        const point = toLocalPoint(this.frame(), event.clientX, event.clientY);
        const glow = { x: point.x, y: point.y, radius: new MotionValue(GLASS_GLOW_START, 0.5), opacity: new MotionValue(1, 0.005) };
        this.glow = glow;
        void glow.radius.animateTo(glassGlowRadius(shape.width.get()), { spring: SPRINGS.smooth });
        window.addEventListener('pointermove', this.onPressMove, { passive: true });
        window.addEventListener('pointerup', this.onPressEnd, { passive: true });
        window.addEventListener('pointercancel', this.onPressEnd, { passive: true });
        this.scheduleDraw();
    };
    onPressMove = (event) => {
        const pressed = this.pressed;
        if (!pressed || event.pointerId !== pressed.pointer)
            return;
        const shape = this.shapes.get(pressed.id);
        if (!shape)
            return;
        const frame = this.frame();
        if (!pressed.glowOnly) {
            const stretch = glassStretch((event.clientX - pressed.x) / frame.scaleX, (event.clientY - pressed.y) / frame.scaleY);
            shape.stretchX.track(stretch.x, event.timeStamp);
            shape.stretchY.track(stretch.y, event.timeStamp);
        }
        if (this.glow) {
            const point = toLocalPoint(frame, event.clientX, event.clientY);
            this.glow.x = point.x;
            this.glow.y = point.y;
        }
        this.scheduleDraw();
    };
    onPressEnd = (event) => {
        const pressed = this.pressed;
        if (!pressed || event.pointerId !== pressed.pointer)
            return;
        this.pressed = null;
        window.removeEventListener('pointermove', this.onPressMove);
        window.removeEventListener('pointerup', this.onPressEnd);
        window.removeEventListener('pointercancel', this.onPressEnd);
        const shape = this.shapes.get(pressed.id);
        if (shape) {
            void shape.press.animateTo(1, { spring: SPRINGS.bouncy });
            void shape.stretchX.animateTo(0, { spring: SPRINGS.bouncy });
            void shape.stretchY.animateTo(0, { spring: SPRINGS.bouncy });
        }
        const glow = this.glow;
        if (glow)
            void glow.opacity.animateTo(0, { spring: SPRINGS.smooth }).then(() => {
                if (this.glow === glow)
                    this.glow = null;
                this.scheduleDraw();
            });
        this.scheduleDraw();
    };
    register(id, element, options) {
        this.members.set(id, { element, options });
        this.resize?.observe(element);
        this.requestMeasure();
        return () => {
            if (this.members.get(id)?.element === element)
                this.members.delete(id);
            this.resize?.unobserve(element);
            this.requestMeasure();
        };
    }
    /** A surface around this container came to rest (a dialog finished opening): measure again. */
    onSettled = (event) => {
        if (!(event.target instanceof Node) || !event.target.contains(this.host))
            return;
        // Growth that started while the surface rode its transform ends here: an unchanged layout
        // starts no spring whose arrival would end it, and a growing bubble draws free of its slot. The measure below restores its slot's clip.
        for (const shape of this.shapes.values()) {
            if (!shape.growing || !shape.layout || shape.leaving)
                continue;
            ++shape.token;
            shape.set(shape.layout);
            shape.carry = true;
            shape.growing = false;
        }
        this.requestMeasure();
    };
    requestMeasure() {
        if (this.disposed || this.measureQueued)
            return;
        this.measureQueued = true;
        // React and ResizeObserver can report several changes before the same refresh. Read the
        // final layout once, in the shared read phase, after all of those changes have landed.
        this.scheduleDraw();
    }
    setPointer(point) {
        this.pointer = point;
        // Off-screen glass catches up with the light when it comes back (the visibility observer).
        if (this.onScreen)
            this.scheduleDraw();
    }
    dispose() {
        this.host.removeEventListener('pointerdown', this.onPressStart);
        this.host.ownerDocument?.removeEventListener(GLASS_SETTLED_EVENT, this.onSettled);
        window.removeEventListener('scroll', this.onScroll, { capture: true });
        this.unwatchBackdrop?.();
        this.unwatchBackdrop = null;
        this.visibility?.disconnect();
        if (this.sampleLater)
            clearTimeout(this.sampleLater);
        this.stopSample?.();
        this.stopSample = null;
        window.removeEventListener('pointermove', this.onPressMove);
        window.removeEventListener('pointerup', this.onPressEnd);
        window.removeEventListener('pointercancel', this.onPressEnd);
        this.resize?.disconnect();
        this.mutations?.disconnect();
        this.drawHook?.();
        this.drawHook = null;
        for (const shape of this.shapes.values())
            for (const value of shape.values())
                value.stop();
        // Leave nothing painted behind: a remounted container (hot reload, React's development
        // double mount, a parent remount) starts from a clean layer.
        for (const piece of this.pieces)
            piece.remove();
        this.pieces = [];
        this.hairlineHost?.remove();
        this.hairlineHost = null;
        this.hairlines = [];
        reflectionLayers.get(this.paint)?.remove();
        reflectionLayers.delete(this.paint);
        this.paint.replaceChildren();
        this.shadow.replaceChildren();
        for (const member of this.members.values()) {
            member.element.style.translate = '';
            member.element.style.scale = '';
            member.element.style.clipPath = '';
        }
        this.host.removeAttribute('data-glass-backdrop');
        this.disposed = true;
    }
    /** Reads every bubble's layout box and moves the glass toward it. */
    measure() {
        if (this.disposed)
            return;
        const frame = this.frame();
        let tracking = false;
        const targets = new Map();
        const unions = new Map();
        const unionViews = new Map();
        const unionRadius = new Map();
        // Shapes keep the true continuous radius; without corner-shape the CSS radius of a smoothed
        // corner is shrunk (never a capsule's or circle's: trueCornerRadius).
        this.cornerFit = this.cornerShape === 'round' ? 1 : cornerFit();
        const size = { width: this.host.offsetWidth, height: this.host.offsetHeight };
        const viewport = { width: window.innerWidth / frame.scaleX, height: window.innerHeight / frame.scaleY };
        for (const [id, member] of this.members) {
            const { element, options } = member;
            if (!element.isConnected || element.closest('[inert],[hidden],[data-glass-hidden]'))
                continue;
            // Never a bubble inside a bubble: a grouped control inside a toolbar group joins its glass.
            if (element.parentElement?.closest('[data-glass-member]'))
                continue;
            const box = element.getBoundingClientRect();
            if (!box.width || !box.height)
                continue;
            const shape = this.shapes.get(id);
            // A solo container (GlassContainer `solo`) is its own bubble: its glass is its own box,
            // wherever the page moves it, and its content never rides (that would move the glass too).
            const solo = element === this.host;
            const offset = solo ? { x: 0, y: 0 } : (shape?.offset ?? { x: 0, y: 0 });
            const animated = this.animatedBetween(element);
            if (animated)
                tracking = true;
            // In the container's own pixels (ancestors may scale it), minus our own content offset.
            // Material pixels start inside the border: a solo bubble covers its whole border box.
            const local = solo ? { x: -this.host.clientLeft, y: -this.host.clientTop, width: size.width, height: size.height } : toLocalRect(frame, box);
            // A broken layout (an error box overflowing by thousands of px) is not glass, and nothing
            // is ever drawn past the material's reach around the container.
            const rect = glassMemberRect(glassLayoutRect(local, offset, shape?.contentScale), size, viewport, GLASS_MARGIN);
            if (!rect)
                continue;
            const radius = trueCornerRadius(radiusOf(element), rect.width, rect.height, this.cornerFit);
            const view = this.clipOf(element, frame);
            if (options.union) {
                const key = `union:${options.union}`;
                unions.set(key, [...(unions.get(key) ?? []), rect]);
                unionViews.set(key, [...(unionViews.get(key) ?? []), view]);
                unionRadius.set(key, Math.min(unionRadius.get(key) ?? Infinity, radius));
            }
            else
                targets.set(id, { rect, radius, member, animated, ...view });
        }
        this.scrolled.clear();
        for (const [key, rects] of unions) {
            const views = unionViews.get(key);
            const clips = views.map((view) => view.clip);
            targets.set(key, {
                rect: boundsOf(rects),
                radius: unionRadius.get(key),
                member: null,
                clip: clips.every((clip) => clip) ? boundsOf(clips) : undefined,
                scrolled: views.some((view) => view.scrolled),
            });
        }
        // Bubbles present when the glass appears just appear: no growing in on load (or when a
        // closed dialog or hidden panel first shows), even when they register a little after the
        // container (lazy content). Glass on a surface that is entering or leaving rides it as is.
        const now = performance.now();
        const rendered = this.host.getClientRects().length > 0;
        const instant = glassChangesAtOnce({
            reduceMotion: this.reduceMotion,
            instant: this.host.closest(`[${GLASS_INSTANT_ATTRIBUTE}]`) !== null,
            shownAt: this.shownAt,
            now,
        });
        if (rendered)
            this.shownAt ??= now;
        const previous = new Map([...this.shapes].map(([id, shape]) => [id, shape.rect()]));
        const next = new Map([...targets].map(([id, target]) => [id, target.rect]));
        const plan = planGlassTransition(previous, next);
        const layouts = new Map([...this.shapes].flatMap(([id, shape]) => (shape.layout && !shape.leaving ? [[id, shape.layout]] : [])));
        const resized = glassWindowResized(this.measuredViewport, viewport, layouts, next);
        this.measuredViewport = viewport;
        for (const birth of plan.births) {
            const target = targets.get(birth.id);
            // The same bubble remounted (a re-keyed row): its glass carries on, content riding it.
            const same = birth.kind === 'grow' && sameSize(birth.from, target.rect);
            const grow = birth.kind === 'grow' && !instant && !same;
            const shape = new Shape(grow || same ? birth.from : target.rect, grow || same || instant ? 1 : 0);
            shape.carry = !grow;
            shape.growing = grow;
            // A bubble growing out of the one that left its place may reach past its slot: no clip (the
            // slot's overflow box would cut it off) until it arrives.
            shape.clip = grow ? undefined : target.clip;
            this.shapes.set(birth.id, shape);
        }
        for (const death of plan.deaths) {
            const shape = this.shapes.get(death.id);
            if (!shape || shape.leaving)
                continue;
            shape.leaving = true;
            shape.layout = null;
            // It springs into the new bubble over it: free of its old slot's clip.
            if (death.kind === 'absorb')
                shape.clip = undefined;
            this.release(shape, death.id);
            const token = ++shape.token;
            const done = () => {
                if (shape.token === token && shape.leaving && this.shapes.get(death.id) === shape) {
                    this.shapes.delete(death.id);
                }
                this.scheduleDraw();
            };
            // A bubble that merges into nothing leaves with its element, on this frame.
            if (death.kind === 'vanish' || instant) {
                for (const value of shape.values())
                    value.stop();
                this.shapes.delete(death.id);
            }
            else {
                void shape.animate(death.into, false).then(done);
                // Springs only advance on animation frames, which a hidden or background tab pauses:
                // never leave a departed bubble's glass behind for longer than this.
                setTimeout(done, 900);
            }
        }
        // Content inside resizing itself smoothly (a segmented control folding): every bubble of the
        // row follows the layout exactly, the neighbours it pushes included, so nothing overlaps.
        const followAll = this.host.querySelector(`[${GLASS_FOLLOW_ATTRIBUTE}]`) !== null;
        for (const [id, target] of targets) {
            const shape = this.shapes.get(id);
            shape.leaving = false;
            shape.radius = target.radius;
            shape.cornerExponent = this.cornerShape === 'round' ? 2 : undefined;
            shape.clip = shape.growing ? undefined : target.clip;
            // Bubbles that animate their own size, that something else is animating right now, or that a
            // scroller moved, are followed exactly instead of sprung, so the glass never lags behind them.
            const follow = !shape.growing &&
                (target.member?.options.motion === 'follow' ||
                    !!target.animated ||
                    !!target.scrolled ||
                    resized ||
                    followAll);
            const changed = !shape.layout || !sameRect(shape.layout, target.rect);
            shape.layout = target.rect;
            if (shape.scale.getTarget() !== 1)
                void shape.scale.animateTo(1, { spring: SPRING, instant });
            if (follow || instant) {
                shape.set(target.rect);
                // A jump ends any growth in progress (its spring's arrival would have): the bubble is its
                // own shape again, back in its slot's clip, not a bridge out of the bubble it replaced.
                if (instant && shape.growing) {
                    ++shape.token;
                    shape.carry = true;
                    shape.growing = false;
                    shape.clip = target.clip;
                }
            }
            else if (changed || (!sameRect(shape.rect(), target.rect) && !sameRect(shape.target(), target.rect))) {
                // A spring already heading there keeps its course (tracking measures every frame).
                const token = ++shape.token;
                void shape.animate(target.rect, false).then((arrived) => {
                    if (arrived && shape.token === token) {
                        shape.carry = true;
                        shape.growing = false;
                        shape.clip = target.clip;
                    }
                    this.scheduleDraw();
                });
            }
        }
        this.tracking = tracking;
        this.scheduleDraw();
        this.requestSampleWhileScrolling();
    }
    /**
     * The part of the container `element`'s glass may paint in: the boxes of its ancestors below the
     * container that clip (overflow other than visible, clip-path, contain: paint), intersected. Also
     * whether one of them scrolled since the last measure.
     */
    clipOf(element, frame) {
        const clips = [];
        let scrolled = false;
        // A solo member is the host. Its ancestors already clip the whole material in CSS;
        // recording their current screen positions would freeze the clip mid-drawer animation.
        if (element === this.host || !this.host.contains(element))
            return { scrolled };
        for (let node = element.parentElement; node && node !== this.host; node = node.parentElement) {
            if (this.scrolled.has(node))
                scrolled = true;
            const axes = clipAxes(getComputedStyle(node));
            if (!axes.x && !axes.y)
                continue;
            const box = node.getBoundingClientRect();
            const sx = node.offsetWidth ? box.width / node.offsetWidth : 1;
            const sy = node.offsetHeight ? box.height / node.offsetHeight : 1;
            // Overflow clips at the padding box (inside borders and scrollbars), clip-path at the border box.
            const edge = axes.box === 'padding'
                ? { left: box.left + node.clientLeft * sx, top: box.top + node.clientTop * sy, width: node.clientWidth * sx, height: node.clientHeight * sy }
                : box;
            clips.push(openClip(toLocalRect(frame, edge), axes));
        }
        return { clip: memberClip(clips), scrolled };
    }
    release(shape, id) {
        const member = this.members.get(id);
        if (member) {
            member.element.style.translate = '';
            member.element.style.scale = '';
            member.element.style.clipPath = '';
        }
        shape.offset = { x: 0, y: 0 };
        shape.contentScale = 1;
    }
    scheduleDraw() {
        if (this.disposed)
            return;
        this.dirty = true;
        if (this.drawHook)
            return;
        let paint = false;
        // All springs advance first, then every glass scene reads layout/styles, then they paint.
        // Measurements from React/ResizeObserver only request a paint; they never paint twice in
        // one refresh or force the next scene to read layout after this scene has changed it.
        const stopMeasure = onMeasureFrame(() => {
            if (this.measureQueued || this.tracking) {
                this.measureQueued = false;
                this.measure();
            }
            const glow = this.glow;
            const moving = [...this.shapes.values()].some((shape) => shape.values().some((v) => v.isAnimating())) ||
                (glow !== null && (glow.radius.isAnimating() || glow.opacity.isAnimating()));
            paint = this.dirty || moving || this.wasMoving;
            this.wasMoving = moving;
            if (paint) {
                this.dirty = false;
                this.drawInput = this.readDrawInput();
            }
        });
        const stopRender = onRenderFrame(() => {
            if (paint) {
                this.draw();
                this.drawInput = null;
                paint = false;
            }
            if (!this.dirty && !this.wasMoving && !this.tracking) {
                this.drawHook?.();
                this.drawHook = null;
            }
        });
        this.drawHook = () => {
            stopMeasure();
            stopRender();
            this.drawInput = null;
        };
    }
    readDrawInput() {
        return { frame: this.frame(), paint: readPaintStyle(this.paint) };
    }
    /** Paints the current frame: element offsets, backdrop clip, edge, light and shadow. */
    draw() {
        if (this.disposed)
            return;
        const input = this.drawInput ?? this.readDrawInput();
        const { frame } = input;
        const visuals = [];
        const clips = [];
        for (const [id, shape] of this.shapes) {
            const visual = shape.visual();
            visuals.push({ ...visual, id });
            clips.push(shape.clip);
            const member = this.members.get(id);
            // A solo container's content is the container: it never rides with its own glass.
            if (member?.element === this.host)
                continue;
            if (!member || shape.leaving || !shape.layout)
                continue;
            // Content rides with its glass (centre to centre) while the bubble moves.
            const dx = shape.carry ? shape.x.get() + shape.width.get() / 2 - (shape.layout.x + shape.layout.width / 2) : 0;
            const dy = shape.carry ? shape.y.get() + shape.height.get() / 2 - (shape.layout.y + shape.layout.height / 2) : 0;
            const fx = dx + shape.stretchX.get() * GLASS_CONTENT_FOLLOW;
            const fy = dy + shape.stretchY.get() * GLASS_CONTENT_FOLLOW;
            const x = Math.abs(fx) < 0.05 ? 0 : fx;
            const y = Math.abs(fy) < 0.05 ? 0 : fy;
            if (x !== shape.offset.x || y !== shape.offset.y) {
                member.element.style.translate = x || y ? `${x}px ${y}px` : '';
                shape.offset = { x, y };
            }
            const press = shape.press.get();
            shape.contentScale = Math.abs(press - 1) < 0.001 ? 1 : press;
            setStyleIfChanged(member.element.style, 'scale', shape.contentScale === 1 ? '' : String(shape.contentScale));
            // Smaller glass than content (resizing, materializing): the glass reveals the content.
            const cut = glassContentClip(shape.layout, shape.offset, shape.unpressed());
            setStyleIfChanged(member.element.style, 'clipPath', cut ? `inset(${cut.top.toFixed(1)}px ${cut.right.toFixed(1)}px ${cut.bottom.toFixed(1)}px ${cut.left.toFixed(1)}px round ${cut.radius.toFixed(1)}px)` : '');
        }
        const placed = visuals;
        const key = `${this.cornerShape}|${this.spacing}|${placed.map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)},${v.width.toFixed(1)},${v.height.toFixed(1)},${v.radius.toFixed(1)}`).join(';')}|${clips.map((c) => (c ? `${c.x.toFixed(1)},${c.y.toFixed(1)},${c.width.toFixed(1)},${c.height.toFixed(1)}` : '')).join(';')}`;
        if (key !== this.cache.key)
            this.cache = { key, paths: clippedGlassPaths(placed, clips, this.spacing) };
        const paths = this.cache.paths;
        this.piecePaths = backdropPaths(paths);
        this.syncBackdrops(this.piecePaths);
        const regularRim = this.regularEdge();
        this.syncHairlines(paths, regularRim);
        const base = regularRim ? { x: 0, y: -1 } : DEFAULT_GLASS_LIGHT;
        const lights = paths.map((p) => this.lightFor(p.bounds, frame, base));
        const glow = this.glow;
        renderPaint(this.paint, paths, lights, this.uid, this.spacing, this.highlightWidth, this.highlightStrength, 
        // Frosted regular glass paints its rim light without the edge stroke.
        regularRim ? 'frost' : this.highlightProfile, input.paint, glow ? this.glowPaint(glow) : null);
        // iOS 27 casts the faint shadow under clear glass too. It is a masked, blurred SVG filter, which
        // Safari (and Chrome on many phones) draws on the CPU: redrawn on every frame of a menu opening,
        // bubbles merging or glass scrolling it cost whole frames on an iPhone. A one-off change redraws
        // it at once; while the outline keeps changing (again within GLASS_SHADOW_REST ms) the shadow
        // fades out as it was, and is drawn and faded back in once the outline has rested that long.
        const now = performance.now();
        if (key !== this.shadowKey) {
            // A second change soon after the last one: the outline is moving.
            if (now - this.shadowChangedAt < GLASS_SHADOW_REST)
                this.shadowHeld = true;
            this.shadowKey = key;
            this.shadowChangedAt = now;
        }
        if (this.shadowHeld && now - this.shadowChangedAt < GLASS_SHADOW_REST) {
            setStyleIfChanged(this.shadow.style, 'opacity', '0');
            // Keep drawing until the outline has rested, then draw the shadow there.
            this.scheduleDraw();
        }
        else {
            this.shadowHeld = false;
            renderShadow(this.shadow, paths, this.uid, this.material === 'menu' ? GLASS_MENU.shadow : GLASS_SHADOW);
            setStyleIfChanged(this.shadow.style, 'opacity', '');
        }
        if (!this.host.hasAttribute('data-glass-ready'))
            this.host.setAttribute('data-glass-ready', '');
    }
    syncBackdrops(paths) {
        while (this.pieces.length < paths.length) {
            const piece = document.createElement('div');
            piece.className = 'lab-glass-backdrop';
            this.backdrop.append(piece);
            this.pieces.push(piece);
        }
        while (this.pieces.length > paths.length)
            this.pieces.pop().remove();
        paths.forEach((path, i) => {
            const { x, y, width, height } = path.bounds;
            const piece = this.pieces[i];
            const style = piece.style;
            // A lone shape's own clamped corner (a capsule or circle is round); merged clusters clip by path.
            const lone = path.shapes.length === 1 ? path.shapes[0] : null;
            setPropertyIfChanged(style, 'corner-shape', this.cornerShape === 'round' || !lone ? 'round' : cssCornerShape(clampRadius(lone), lone.width, lone.height));
            // The material follows the cluster's smallest bubble: control-sized glass is denser.
            const side = smallestSide(path.shapes);
            const size = glassSize(side);
            if (piece.dataset.glassSize !== size)
                piece.dataset.glassSize = size;
            // Clear glass always softens a little (1.6 px); the regular blur joins with the tint when on.
            // Liquid glass frosts (the web never bends the backdrop).
            setPropertyIfChanged(style, '--lab-glass-blur', `${glassKindBlur(this.material, side, this.tint, this.blur, this.frosted()).toFixed(2)}px`);
            setStyleIfChanged(style, 'left', `${x}px`);
            setStyleIfChanged(style, 'top', `${y}px`);
            setStyleIfChanged(style, 'width', `${width}px`);
            setStyleIfChanged(style, 'height', `${height}px`);
            if (path.shapes.length === 1) {
                // A lone shape clips with CSS: hand back the radius CSS would use (the circle fallback's),
                // cut straight at the scroller or clip around it.
                const r = clampRadius(path.shapes[0]);
                setStyleIfChanged(style, 'borderRadius', `${cssCornerRadius(r, path.shapes[0].width, path.shapes[0].height, this.cornerFit)}px`);
                setStyleIfChanged(style, 'clipPath', clipInset(path.bounds, path.clip));
                setPropertyIfChanged(style, 'mask', '');
            }
            else {
                // A merged outline masks rather than clips: inside an overflow-clip ancestor (a dialog's
                // scroll area) Chromium ignores clip-path on a backdrop-filter and blurs the whole box.
                setStyleIfChanged(style, 'borderRadius', '');
                setStyleIfChanged(style, 'clipPath', '');
                setPropertyIfChanged(style, 'mask', outlineMask(translatePath(path.visible, -x, -y), width, height));
            }
        });
    }
    /**
     * The dark hairline outside each cluster (material.ts GLASS_HAIRLINE): per cluster, the ring and
     * the side slivers as even-odd SVG paths filled black at their strength, in their own layer above
     * the glass. On white that is exactly iOS 27's plus-darker; over darker content it darkens
     * proportionally (a backdrop-filter clipped to the band would be exact, but Chromium clips such
     * filters to the clip's bounding box inside glass, darkening the whole box). Bands are cached
     * per cluster shape and follow merged outlines.
     */
    /** The glow as painted this frame: a held one lights only its own bubble. */
    glowPaint(glow) {
        const paint = { x: glow.x, y: glow.y, radius: glow.radius.get(), opacity: glow.opacity.get() };
        const shape = glow.held ? this.shapes.get(glow.held) : undefined;
        return shape ? { ...paint, outline: shapePath(shape.visual()) } : paint;
    }
    syncHairlines(paths, regular) {
        if (!this.hairlineHost) {
            this.hairlineHost = node('svg', { 'aria-hidden': 'true', 'class': 'lab-glass-hairlines' });
        }
        if (this.hairlineHost.parentElement !== this.backdrop.parentElement)
            this.backdrop.after(this.hairlineHost);
        const strength = regular ? liquidHairline(this.tint, this.scheme() === 'dark') : glassHairline(this.tint, this.scheme());
        while (this.hairlines.length > paths.length) {
            const gone = this.hairlines.pop();
            gone.ring.remove();
            gone.sliver.remove();
        }
        paths.forEach((path, i) => {
            let line = this.hairlines[i];
            if (!line) {
                const make = (kind) => node('path', { 'class': 'lab-glass-hairline', 'fill-rule': 'evenodd', 'data-glass-hairline': kind });
                line = { ring: make('ring'), sliver: make('sliver'), key: '', bands: { ring: [], sliver: [] } };
                this.hairlines[i] = line;
                this.hairlineHost.append(line.ring, line.sliver);
            }
            const clip = path.clip;
            const key = `${this.spacing}|${path.shapes.map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.width.toFixed(2)},${v.height.toFixed(2)},${v.radius.toFixed(2)},${v.cornerExponent ?? ''}`).join(';')}|${clip ? `${clip.x.toFixed(1)},${clip.y.toFixed(1)},${clip.width.toFixed(1)},${clip.height.toFixed(1)}` : ''}`;
            if (line.key !== key) {
                const bands = hairlineBands(path.shapes, this.spacing);
                // A scroller's clip cuts the bands straight at its edge.
                const cut = (loops) => clip
                    ? loops.map((points) => points.map(([px, py]) => [Math.min(clip.x + clip.width, Math.max(clip.x, px)), Math.min(clip.y + clip.height, Math.max(clip.y, py))]))
                    : loops;
                line.bands = { ring: cut(bands.ring), sliver: cut(bands.sliver) };
                line.key = key;
                setAttributeIfChanged(line.ring, 'd', bandPath(line.bands.ring));
                setAttributeIfChanged(line.sliver, 'd', bandPath(line.bands.sliver));
            }
            setAttributeIfChanged(line.ring, 'fill-opacity', strength.ring.toFixed(4));
            setAttributeIfChanged(line.sliver, 'fill-opacity', strength.sliver.toFixed(4));
        });
    }
    /** Whether the glass frosts: liquid glass (ThemeConfig `glassRefraction`), which the web never bends. */
    frosted() {
        return this.refraction;
    }
    /**
     * Regular liquid glass with the rim light (iOS 26's toolbar glass) draws one edge, the liquid
     * hairline and its rim light: the older edge stroke, directional rim and two-band hairline would
     * read as a second border on frosted glass.
     */
    regularEdge() {
        return this.highlightProfile === 'rim' && this.material === 'regular' && this.frosted() && liquidAllowed();
    }
    /** The colour scheme the glass paints in: the adaptive tone when it flipped, else the page's. */
    scheme() {
        const tone = this.host.getAttribute('data-glass-backdrop');
        if (tone === 'light' || tone === 'dark')
            return tone;
        return document.documentElement.getAttribute('data-lab-theme') === 'dark' ? 'dark' : 'light';
    }
    lightFor(bounds, frame, base) {
        if (!this.followPointer || this.reduceMotion || !this.pointer)
            return base;
        const centre = toScreenPoint(frame, bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        return glassLightToward(centre, this.pointer, base);
    }
    /** True when `element`, or an ancestor below the container, runs a geometric animation. */
    animatedBetween(element) {
        for (let node = element; node && node !== this.host; node = node.parentElement)
            if (node.getAnimations?.().some(movesGeometry))
                return true;
        return false;
    }
    /** The container on screen and the scale its ancestors apply to it. */
    frame() {
        const host = this.host;
        return hostFrame(host.getBoundingClientRect(), host.offsetWidth, host.offsetHeight, host.clientLeft, host.clientTop);
    }
}
/** Shorter side of the smallest bubble in a cluster: the material and bend follow it. */
function smallestSide(shapes) {
    return Math.min(...shapes.map((shape) => Math.min(shape.width, shape.height)));
}
/** Liquid glass may show: not solid glass, reduced transparency or more contrast. */
function liquidAllowed() {
    return document.documentElement.getAttribute('data-lab-glass') !== 'solid' &&
        !window.matchMedia?.('(prefers-reduced-transparency: reduce), (prefers-contrast: more)').matches;
}
/**
 * The backdrop pieces for the clusters: a cluster whose shapes are not joined (as many outlines
 * as shapes) blurs per shape, each cut by its CSS corner radius. Inside an overflow-clip ancestor
 * (a dialog's scroll area) Chromium blurs a clipped or masked piece's whole bounding box; only a
 * border radius cuts its backdrop. Joined outlines keep one masked piece.
 */
function backdropPaths(paths) {
    return paths.flatMap((path) => {
        if (path.shapes.length < 2 || (path.d.match(/M/g)?.length ?? 0) < path.shapes.length)
            return [path];
        return path.shapes.map((shape) => ({
            ...path,
            shapes: [shape],
            bounds: { x: shape.x, y: shape.y, width: shape.width, height: shape.height },
        }));
    });
}
/** A CSS mask of `d` (an outline in a `width` × `height` box) as an inline SVG image. */
function outlineMask(d, width, height) {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}' viewBox='0 0 ${width} ${height}'><path d='${d}'/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / 100% 100% no-repeat`;
}
function setAttributeIfChanged(element, name, value) {
    if (element.getAttribute(name) !== value)
        element.setAttribute(name, value);
}
/** How long (ms) an outline must hold still before its shadow is drawn again after changing twice. */
const GLASS_SHADOW_REST = 100;
function setStyleIfChanged(style, name, value) {
    if (style[name] !== value)
        style[name] = value;
}
function setPropertyIfChanged(style, name, value) {
    if (style.getPropertyValue(name) !== value)
        style.setProperty(name, value);
}
/** Resolve inherited paint tokens in the frame's read phase, before any geometry writes. */
function readPaintStyle(svg) {
    const styles = getComputedStyle(svg);
    const lightColor = parseCssColor(styles.getPropertyValue('--lab-glass-edge-light')) ?? { r: 1, g: 1, b: 1, a: 0.2 };
    return {
        lightColor,
        lightAlpha: Math.min(1, lightColor.a * 2.5 + 0.24),
        shadowAlpha: Math.min(1, (Number.parseFloat(styles.getPropertyValue('--lab-glass-shadow-alpha')) || 0.1) * (Number.parseFloat(styles.getPropertyValue('--lab-glass-tint')) || 0) * 2),
    };
}
const rimSurfaces = new WeakMap();
const edgeLayers = new WeakMap();
const reflectionLayers = new WeakMap();
/** Edge and light, one clipped group per cluster so each bubble is lit on its own. */
function renderPaint(svg, paths, lights, uid, spacing, highlightWidth, highlightStrength, 
/** `frost`: regular glass this browser frosts, its rim light painted (`rim`) without the edge stroke. */
highlightProfile, paint, glow) {
    let layer = reflectionLayers.get(svg);
    if (!layer) {
        layer = document.createElement('div');
        layer.className = 'lab-glass-reflection-layer';
        svg.parentElement?.insertBefore(layer, svg);
        reflectionLayers.set(svg, layer);
    }
    const { lightColor, lightAlpha, shadowAlpha } = paint;
    const frost = highlightProfile === 'frost';
    const sampleWidth = highlightWidth;
    let surfaces = rimSurfaces.get(svg);
    if (!surfaces) {
        surfaces = [];
        rimSurfaces.set(svg, surfaces);
    }
    let edges = edgeLayers.get(svg);
    if (!edges || edges.defs.parentNode !== svg) {
        edges = { defs: node('defs', {}), clusters: [] };
        edgeLayers.set(svg, edges);
        svg.replaceChildren(edges.defs);
    }
    while (surfaces.length > paths.length)
        surfaces.pop().canvas.remove();
    while (edges.clusters.length > paths.length) {
        const departed = edges.clusters.pop();
        departed.clip.remove();
        departed.gradient.remove();
        departed.group.remove();
    }
    const defs = edges.defs;
    paths.forEach((path, i) => {
        let edge = edges.clusters[i];
        if (!edge) {
            const clip = node('clipPath', { id: `${uid}-c${i}` });
            const outline = node('path', {});
            clip.append(outline);
            defs.append(clip);
            const group = node('g', { 'clip-path': `url(#${uid}-c${i})` });
            const stroke = node('path', { class: 'lab-glass-edge' });
            const gradient = node('linearGradient', { id: `${uid}-rim${i}`, gradientUnits: 'userSpaceOnUse' });
            for (const [offset, name] of [[0, 'light'], [0.22, 'low'], [0.48, 'none'], [0.72, 'none'], [1, 'low']])
                gradient.append(node('stop', { offset, class: `lab-glass-stop-${name}` }));
            defs.append(gradient);
            const rim = node('path', { class: 'lab-glass-rim lab-glass-directional-rim', stroke: `url(#${uid}-rim${i})` });
            group.append(stroke, rim);
            svg.append(group);
            edge = { clip, outline, group, edge: stroke, gradient, rim, d: '', visible: '' };
            edges.clusters[i] = edge;
        }
        // The stroke keeps the whole outline; its clip is cut at the scroller, so the cut edge is bare.
        if (edge.d !== path.d) {
            edge.edge.setAttribute('d', path.d);
            edge.rim.setAttribute('d', path.d);
            edge.d = path.d;
        }
        setAttributeIfChanged(edge.edge, 'display', frost && highlightStrength > 0 && highlightWidth > 0 ? 'none' : '');
        const gradient = rimGradient(path.bounds, lights[i]);
        for (const [name, value] of Object.entries(gradient))
            setAttributeIfChanged(edge.gradient, name, String(value));
        // Stops inherit from their gradient in defs, not the path that references it.
        // Scale colour alpha before clamping; path opacity would cap every strength above one.
        setPropertyIfChanged(edge.gradient.style, '--lab-glass-rim-strength', String(highlightStrength));
        setPropertyIfChanged(edge.rim.style, 'stroke-width', String(2 * highlightWidth));
        setAttributeIfChanged(edge.rim, 'display', highlightProfile === 'rim' || highlightProfile === 'frost' ? '' : 'none');
        if (edge.visible !== path.visible) {
            edge.outline.setAttribute('d', path.visible);
            edge.visible = path.visible;
        }
        // The regular filter shades its own edge. Only the optional broad bevel needs a canvas.
        if (highlightProfile !== 'surface' || !highlightStrength || !sampleWidth) {
            if (surfaces[i])
                setStyleIfChanged(surfaces[i].canvas.style, 'display', 'none');
            return;
        }
        // Merged path bounds already include a fringe. The exact CSS box of a lone shape does
        // not, so give its reflection the same room for antialiasing without resizing the lens.
        const fringe = path.shapes.length === 1 ? 1 : 0;
        const x = path.bounds.x - fringe;
        const y = path.bounds.y - fringe;
        const width = path.bounds.width + fringe * 2;
        const height = path.bounds.height + fringe * 2;
        // A moved cluster has the same optical surface. Normalize to its own bounds instead of
        // tying the cache to a freshly allocated path object or its position in the container.
        const local = path.shapes.map(shape => ({ ...shape, x: shape.x - x, y: shape.y - y }));
        const geometry = `${spacing}|${sampleWidth}|${width.toFixed(3)},${height.toFixed(3)}|${local.map(shape => `${shape.x.toFixed(3)},${shape.y.toFixed(3)},${shape.width.toFixed(3)},${shape.height.toFixed(3)},${shape.radius.toFixed(3)},${shape.cornerExponent ?? ''}`).join(';')}`;
        let cached = surfaces[i];
        if (!cached || cached.geometry !== geometry) {
            const surface = highlightSurface(local, spacing, { x: 0, y: 0, width, height }, sampleWidth);
            const canvas = cached?.canvas ?? document.createElement('canvas');
            const capacityWidth = rimBufferCapacity(surface.width, cached ? canvas.width : 0);
            const capacityHeight = rimBufferCapacity(surface.height, cached ? canvas.height : 0);
            const resized = canvas.width !== capacityWidth || canvas.height !== capacityHeight;
            if (canvas.width !== capacityWidth)
                canvas.width = capacityWidth;
            if (canvas.height !== capacityHeight)
                canvas.height = capacityHeight;
            // Resizing clears the whole backing. With retained capacity, erase only the old pixels
            // beyond the new image; putImageData replaces every active pixel, including transparency.
            if (cached && !resized) {
                const context = canvas.getContext('2d');
                for (const rect of obsoleteRimRegions(cached.surface, surface))
                    context?.clearRect(rect.x, rect.y, rect.width, rect.height);
            }
            canvas.className = 'lab-glass-rim lab-glass-reflection-canvas';
            cached = { geometry, surface, canvas, image: null, key: '' };
            surfaces[i] = cached;
        }
        const light = lights[i];
        const key = `${light.x.toFixed(3)},${light.y.toFixed(3)}|${highlightProfile}|${highlightWidth}|${highlightStrength}|${lightColor.r},${lightColor.g},${lightColor.b},${lightAlpha}|${shadowAlpha}`;
        if (cached.key !== key) {
            const { surface, canvas } = cached;
            const context = canvas.getContext('2d');
            if (context) {
                const image = cached.image ??= context.createImageData(surface.width, surface.height);
                for (const sample of surface.samples) {
                    const reflection = surfaceReflection(sample.depth, sample.nx, sample.ny, light, surface.bezel) * lightAlpha;
                    const highlight = Math.min(1, reflection * highlightStrength) * sample.coverage;
                    const shade = surfaceShade(sample.depth, sample.nx, sample.ny, light, surface.bezel) * Math.min(1, highlightStrength) * shadowAlpha * sample.coverage;
                    const alpha = highlight + shade * (1 - highlight);
                    const share = alpha > 0 ? highlight / alpha : 0;
                    image.data[sample.index] = Math.round(lightColor.r * share * 255);
                    image.data[sample.index + 1] = Math.round(lightColor.g * share * 255);
                    image.data[sample.index + 2] = Math.round(lightColor.b * share * 255);
                    image.data[sample.index + 3] = Math.round(alpha * 255);
                }
                context.putImageData(image, 0, 0);
                cached.key = key;
            }
        }
        // highlightSurface samples at exactly 2×. Preserve that scale when fractional spring
        // dimensions round its bitmap upward; squeezing it back into the unrounded box moved
        // the rim inward by up to half a pixel on each frame.
        setStyleIfChanged(cached.canvas.style, 'display', '');
        setStyleIfChanged(cached.canvas.style, 'left', `${x}px`);
        setStyleIfChanged(cached.canvas.style, 'top', `${y}px`);
        setStyleIfChanged(cached.canvas.style, 'width', `${cached.canvas.width / 2}px`);
        setStyleIfChanged(cached.canvas.style, 'height', `${cached.canvas.height / 2}px`);
        setStyleIfChanged(cached.canvas.style, 'clipPath', clipInset({ x, y, width: cached.canvas.width / 2, height: cached.canvas.height / 2 }, path.clip));
        if (cached.canvas.parentElement !== layer)
            layer.append(cached.canvas);
    });
    if (glow && glow.opacity > 0.01 && paths.length) {
        // Keep the pointer glow's paint server alive as well: changing its numbers must not
        // destroy/recreate every rim, clip and gradient during a press animation.
        let effect = edges.glow;
        if (!effect) {
            const clip = node('clipPath', { id: `${uid}-gc` });
            const outline = node('path', {});
            clip.append(outline);
            const gradient = node('radialGradient', { id: `${uid}-gg`, gradientUnits: 'userSpaceOnUse' });
            defs.append(clip, gradient);
            const group = node('g', { 'clip-path': `url(#${uid}-gc)` });
            const lift = node('rect', { class: 'lab-glass-held-lift' });
            const circle = node('circle', { fill: `url(#${uid}-gg)` });
            group.append(lift, circle);
            svg.append(group);
            effect = edges.glow = { clip, outline, gradient, group, circle, lift, held: null };
        }
        // The touch glow fades linearly in the theme's glow colour; a held bar's halo falls off
        // exponentially in white over its uniform lift.
        const held = glow.outline !== undefined;
        if (effect.held !== held) {
            effect.held = held;
            effect.gradient.replaceChildren(...(held
                ? heldGlowStops().map(([offset, opacity]) => node('stop', { offset, class: 'lab-glass-held-stop', 'stop-opacity': opacity.toFixed(4) }))
                : [node('stop', { offset: 0, class: 'lab-glass-glow-stop' }), node('stop', { offset: 1, class: 'lab-glass-glow-stop', 'stop-opacity': 0 })]));
            setAttributeIfChanged(effect.lift, 'display', held ? '' : 'none');
        }
        if (effect.group.hasAttribute('display'))
            effect.group.removeAttribute('display');
        const outline = glow.outline ?? paths.map(path => path.visible).join('');
        setAttributeIfChanged(effect.outline, 'd', outline);
        if (held) {
            const b = paths.reduce((r, p) => ({ x0: Math.min(r.x0, p.bounds.x), y0: Math.min(r.y0, p.bounds.y), x1: Math.max(r.x1, p.bounds.x + p.bounds.width), y1: Math.max(r.y1, p.bounds.y + p.bounds.height) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
            setAttributeIfChanged(effect.lift, 'x', String(b.x0 - 16));
            setAttributeIfChanged(effect.lift, 'y', String(b.y0 - 16));
            setAttributeIfChanged(effect.lift, 'width', String(b.x1 - b.x0 + 32));
            setAttributeIfChanged(effect.lift, 'height', String(b.y1 - b.y0 + 32));
            setAttributeIfChanged(effect.lift, 'fill-opacity', String(GLASS_HELD_GLOW.lift));
        }
        setAttributeIfChanged(effect.group, 'opacity', String(glow.opacity));
        for (const element of [effect.gradient, effect.circle]) {
            setAttributeIfChanged(element, 'cx', String(glow.x));
            setAttributeIfChanged(element, 'cy', String(glow.y));
            setAttributeIfChanged(element, 'r', String(Math.max(1, glow.radius)));
        }
        // New clusters can be appended after the glow; it stays the topmost paint layer.
        if (svg.lastElementChild !== effect.group)
            svg.append(effect.group);
    }
    else if (edges.glow)
        setAttributeIfChanged(edges.glow.group, 'display', 'none');
}
/**
 * A wide, soft shadow outside the glass only (masked), like CSS box-shadow: `GLASS_SHADOW.dy` down,
 * blurred by `GLASS_SHADOW.blur`, lighter under control-sized glass. It reaches past the material
 * box (the SVG overflows), so its regions extend well beyond it.
 */
const shadowLayers = new WeakMap();
function renderShadow(svg, paths, uid, shadow) {
    let layer = shadowLayers.get(svg);
    const inset = shadow.inset ?? 0;
    const key = `${shadow.dy},${shadow.blur},${inset}|` + paths.map(path => `${path.d}|${glassSize(smallestSide(path.shapes))}|${path.clip ? Object.values(path.clip).join(',') : ''}`).join(';');
    if (layer?.key === key && layer.defs.parentNode === svg)
        return;
    if (!paths.length) {
        svg.replaceChildren();
        shadowLayers.delete(svg);
        return;
    }
    const spec = `${shadow.dy},${shadow.blur},${inset}`;
    if (!layer || layer.defs.parentNode !== svg || layer.spec !== spec) {
        const defs = node('defs', {});
        const mask = node('mask', { id: `${uid}-m`, maskUnits: 'userSpaceOnUse' });
        const bounds = node('rect', { fill: 'white' });
        const cutout = node('path', { fill: 'black' });
        mask.append(bounds, cutout);
        const blur = node('filter', { id: `${uid}-b`, filterUnits: 'userSpaceOnUse' });
        // A negative spread (the menu's) shrinks the shape before it blurs.
        if (inset > 0)
            blur.append(node('feMorphology', { operator: 'erode', radius: inset }));
        blur.append(node('feGaussianBlur', { stdDeviation: shadow.blur }));
        defs.append(mask, blur);
        const group = node('g', { mask: `url(#${uid}-m)` });
        svg.replaceChildren(defs, group);
        layer = { key: '', spec, defs, mask, bounds, cutout, blur, group, shapes: [], scissors: [] };
        shadowLayers.set(svg, layer);
    }
    layer.key = key;
    const reach = shadow.blur * 3 + shadow.dy;
    const box = boundsOf(paths.map(path => path.bounds));
    const region = { x: box.x - reach, y: box.y - reach, width: box.width + reach * 2, height: box.height + reach * 2 };
    for (const element of [layer.mask, layer.bounds, layer.blur])
        for (const [name, value] of Object.entries(region))
            element.setAttribute(name, String(value));
    layer.cutout.setAttribute('d', paths.map(path => path.visible).join(''));
    while (layer.shapes.length > paths.length)
        layer.shapes.pop().remove();
    // Sparse: only clipped paths have a scissor.
    while (layer.scissors.length > paths.length)
        layer.scissors.pop()?.remove();
    paths.forEach((path, i) => {
        let shape = layer.shapes[i];
        if (!shape) {
            shape = node('path', {
                'class': 'lab-glass-shadow-shape',
                'transform': `translate(0 ${shadow.dy})`,
                'filter': `url(#${uid}-b)`,
            });
            layer.group.append(shape);
            layer.shapes[i] = shape;
        }
        shape.setAttribute('d', path.d);
        shape.setAttribute('data-glass-size', glassSize(smallestSide(path.shapes)));
        // Glass in a scroller casts its shadow inside it only. The clip is in the shape's own
        // (translated) space, so it moves back up by the shadow's offset.
        if (path.clip) {
            let scissor = layer.scissors[i];
            if (!scissor) {
                scissor = node('clipPath', { id: `${uid}-s${i}`, clipPathUnits: 'userSpaceOnUse' });
                scissor.append(node('rect', {}));
                layer.defs.append(scissor);
                layer.scissors[i] = scissor;
            }
            const rect = scissor.firstElementChild;
            const clip = { ...path.clip, y: path.clip.y - shadow.dy };
            for (const [name, value] of Object.entries(clip))
                rect.setAttribute(name, String(value));
            shape.setAttribute('clip-path', `url(#${uid}-s${i})`);
        }
        else
            shape.removeAttribute('clip-path');
    });
}
//# sourceMappingURL=scene.js.map
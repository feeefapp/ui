'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { cn } from '../utils.js';
import { useReducedMotion } from '../physics/react.js';
import { GlassContext, GlassBarContext } from './context.js';
import { GlassScene } from './scene.js';
import { clampGlassTint, GLASS_BAR_TINT } from './material.js';
import './glass.css';
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
/** A value read from `<html>`, live: `read` runs again whenever one of `attributes` changes. */
function useRootValue(attributes, read, fallback) {
    return React.useSyncExternalStore((notify) => {
        const observer = new MutationObserver(notify);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: attributes });
        return () => observer.disconnect();
    }, () => read(document.documentElement), () => fallback);
}
/** The app's glass style (ThemeConfig `glass`, on `<html data-lab-glass>`), live. */
export function useGlassStyle() {
    const value = useRootValue(['data-lab-glass'], (root) => root.getAttribute('data-lab-glass') ?? '', 'liquid');
    return value === 'transparent' || value === 'solid' ? value : 'liquid';
}
/**
 * The app's glass material options (ThemeConfig `glassTint`, `glassBlur`, `glassRefraction`, on
 * `<html>` as `--lab-glass-tint`, `data-lab-glass-blur` and `data-lab-glass-refraction`), live.
 */
export function useGlassOptions() {
    const blur = useRootValue(['data-lab-glass-blur'], (root) => root.getAttribute('data-lab-glass-blur') ?? '', 'off') === 'on';
    const refraction = useRootValue(['data-lab-glass-refraction'], (root) => root.getAttribute('data-lab-glass-refraction') ?? '', 'on') !== 'off';
    const tint = useRootValue(['style'], 
    // The inline variable (themeAttributes / applyThemeConfig), else the stylesheet's default.
    (root) => root.style.getPropertyValue('--lab-glass-tint') || getComputedStyle(root).getPropertyValue('--lab-glass-tint'), '');
    return { tint: clampGlassTint(Number.parseFloat(tint)), blur, refraction };
}
/**
 * Draws ONE glass material for every bubble inside it (GlassGroup, ToolbarGroup, Dock, …), like
 * Apple's GlassEffectContainer. The app's ThemeConfig `glass` sets the style: `liquid` (moving
 * light, press response, the bend), `transparent` (fixed light, no press, unbent) or `solid` (opaque); `glassTint`,
 * `glassBlur` and `glassRefraction` set the material. Bubbles that come within `spacing` bend toward each other and
 * merge; a bubble that splits into several grows them out of itself where it stood; any other new
 * bubble materializes in its own place and a removed one leaves with its element: glass never
 * travels to or from another bubble. Bubbles keep their layout, focus and semantics; only the paint moves here. Without
 * JavaScript, or in forced colors, every bubble paints its own glass as before.
 */
export const GlassContainer = React.forwardRef(function GlassContainer({ as = 'div', spacing = 8, cornerShape = 'superellipse', light = 'pointer', interactive = true, adaptive = true, highlightWidth = 1, highlightProfile = 'rim', highlightStrength = 1, refractionStrength = 1, refractionProfile = 'regular', tint, backdropSource, material = 'regular', solo, className, children, ...props }, ref) {
    const host = React.useRef(null);
    const backdrop = React.useRef(null);
    const paint = React.useRef(null);
    const shadow = React.useRef(null);
    const scene = React.useRef(null);
    const pending = React.useRef([]);
    const uid = React.useId();
    const autoSoloId = React.useId();
    const soloId = solo?.id ?? autoSoloId;
    const reduced = useReducedMotion();
    const style = useGlassStyle();
    // The light effects tier (ThemeProvider, performance.ts): bubbles never merge, so no union
    // outline is traced on every frame they move.
    const lightTier = useRootValue(['data-lab-performance'], (root) => root.getAttribute('data-lab-performance') ?? '', '') === 'light';
    // Inside a GlassBar the theme tint is raised and the backdrop blurred (an explicit `tint` wins).
    const bar = React.useContext(GlassBarContext);
    tint ??= bar?.tint;
    // Menu glass is always the full regular material under its veil.
    if (material === 'menu')
        tint = 1;
    const options = useGlassOptions();
    const liquid = style === 'liquid';
    const setHost = React.useCallback((element) => {
        host.current = element;
        if (typeof ref === 'function')
            ref(element);
        else if (ref)
            ref.current = element;
    }, [ref]);
    // Bubbles register from their own layout effects, which run before ours: queue until ready.
    const registry = React.useMemo(() => ({
        register(id, element, options) {
            if (scene.current)
                return scene.current.register(id, element, options);
            let unregister = null;
            let cancelled = false;
            pending.current.push(() => {
                if (!cancelled)
                    unregister = scene.current.register(id, element, options);
            });
            return () => {
                cancelled = true;
                unregister?.();
            };
        },
        requestMeasure() {
            scene.current?.requestMeasure();
        },
    }), []);
    useIsomorphicLayoutEffect(() => {
        if (!host.current || !backdrop.current || !paint.current || !shadow.current)
            return;
        const created = new GlassScene(host.current, backdrop.current, paint.current, shadow.current, uid);
        scene.current = created;
        const own = solo ? created.register(soloId, host.current, { union: solo.union, motion: solo.motion }) : null;
        for (const register of pending.current.splice(0))
            register();
        created.measure();
        // Paint before the browser does, so the bubbles never show a frame of their own fallback.
        created.draw();
        return () => {
            own?.();
            created.dispose();
            scene.current = null;
            host.current?.removeAttribute('data-glass-ready');
        };
    }, [uid]);
    useIsomorphicLayoutEffect(() => {
        const current = scene.current;
        if (!current)
            return;
        current.cornerShape = cornerShape;
        current.spacing = lightTier ? 0 : Math.max(0, spacing);
        // The light tier takes every change at once: no spring rebuilds the outline on every frame.
        current.reduceMotion = reduced || lightTier;
        current.followPointer = light === 'pointer' && liquid;
        current.interactive = interactive && liquid && !lightTier;
        current.adaptive = adaptive;
        current.material = material;
        current.tint = tint === undefined ? options.tint : clampGlassTint(tint);
        current.blur = options.blur || bar !== null;
        current.highlightWidth = Number.isFinite(highlightWidth) ? Math.min(100, Math.max(0, highlightWidth)) : 1;
        current.highlightProfile = highlightProfile;
        current.highlightStrength = Number.isFinite(highlightStrength) ? Math.min(10, Math.max(0, highlightStrength)) : 1;
        current.refractionProfile = refractionProfile;
        current.refractionStrength = Number.isFinite(refractionStrength) ? Math.min(10, Math.max(0, refractionStrength)) : 1;
        current.backdropSource = backdropSource;
        // The bend is part of the liquid effect: transparent glass stays unbent.
        current.refraction = options.refraction && liquid;
        current.requestMeasure();
    });
    React.useEffect(() => {
        const source = backdropSource ? document.getElementById(backdropSource) : null;
        if (!source || typeof ResizeObserver === 'undefined')
            return;
        const observer = new ResizeObserver(() => scene.current?.requestMeasure());
        observer.observe(source);
        return () => observer.disconnect();
    }, [backdropSource]);
    React.useEffect(() => {
        if (light !== 'pointer' || reduced || !liquid)
            return;
        const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)');
        if (!fine?.matches)
            return;
        const move = (event) => {
            if (event.pointerType === 'touch')
                return;
            // The scene already coalesces pointer updates on the shared paint clock. A second
            // animation-frame gate here delayed its light by one refresh during a drag.
            scene.current?.setPointer({ x: event.clientX, y: event.clientY });
        };
        const leave = () => scene.current?.setPointer(null);
        window.addEventListener('pointermove', move, { passive: true });
        document.documentElement.addEventListener('pointerleave', leave);
        return () => {
            window.removeEventListener('pointermove', move);
            document.documentElement.removeEventListener('pointerleave', leave);
        };
    }, [light, reduced, liquid]);
    return React.createElement(as, { ...props, 'ref': setHost, 'className': cn('lab-glass-container', className), 'data-glass-container': '', 'data-glass-member': solo ? '' : undefined, 'data-glass-corners': cornerShape, 'data-glass-material': material, 'data-glass-local-tint': '', style: { ...props.style, ...(tint === undefined ? {} : { '--lab-glass-tint': clampGlassTint(tint) }) } }, _jsxs("div", { className: "lab-glass-material", "aria-hidden": "true", children: [_jsx("svg", { ref: shadow, className: "lab-glass-shadow" }), _jsx("div", { ref: backdrop, className: "lab-glass-backdrops" }), _jsx("svg", { ref: paint, className: "lab-glass-paint" })] }), _jsx(GlassContext.Provider, { value: registry, children: children }));
});
/**
 * A GlassContainer unless one already encloses it, then a plain element. Kit rows (app bar,
 * toolbar, dock, search) use it so they share one material without ever nesting containers.
 */
export const GlassScope = React.forwardRef(function GlassScope({ as = 'div', spacing, cornerShape, light, interactive, adaptive, tint, highlightWidth, highlightProfile, highlightStrength, refractionStrength, refractionProfile, backdropSource, material, ...props }, ref) {
    const outer = React.useContext(GlassContext);
    if (outer)
        return React.createElement(as, { ...props, ref });
    return _jsx(GlassContainer, { ...props, as: as, spacing: spacing, cornerShape: cornerShape, light: light, interactive: interactive, adaptive: adaptive, tint: tint, highlightWidth: highlightWidth, highlightProfile: highlightProfile, highlightStrength: highlightStrength, refractionStrength: refractionStrength, refractionProfile: refractionProfile, backdropSource: backdropSource, material: material, ref: ref });
});
/**
 * Starts a new glass layer: bubbles below it never join a container above it. Floating surfaces
 * (dialogs, sheets, menus, popovers, the scaffold's floating layer) wrap their content in one: a
 * portal inherits React context from the element that opened it but paints elsewhere, and content
 * inside a menu or popover must not join that surface's own glass (it would keep its full size
 * while the menu is still a droplet, and melt into the platter). Glass rows inside start their own
 * container. The twin of Flutter's `GlassLayer`.
 */
export function GlassLayer({ children }) {
    return _jsx(GlassContext.Provider, { value: null, children: children });
}
/**
 * Glass bars floating over scrolling content (a ScrollArea's app bar and dock, a TabView's tab
 * bar): their labels sit on moving content, so every glass inside is at least `GLASS_BAR_TINT`
 * tinted and blurred with the measured blur, whatever the theme's `glassTint` and `glassBlur`
 * (glass elsewhere keeps them), as iOS bars are. Wraps its children in a layout-neutral element.
 */
export function GlassBar({ children, className }) {
    const { tint } = useGlassOptions();
    const raised = Math.max(tint, GLASS_BAR_TINT);
    const bar = React.useMemo(() => ({ tint: raised }), [raised]);
    return (_jsx(GlassBarContext.Provider, { value: bar, children: _jsx("div", { className: cn('lab-glass-bar', className), style: { '--lab-glass-tint': raised }, children: children }) }));
}
//# sourceMappingURL=container.js.map
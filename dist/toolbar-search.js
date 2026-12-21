'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { F7ArrowLeft, F7Search, F7Xmark } from './icons/index.js';
import { ToolbarGroup } from './toolbar.js';
import { GlassScope } from './glass/container.js';
import { IconButton } from './primitives/button.js';
import { RawInput } from './primitives/raw-input.js';
import { useI18n } from './i18n.js';
import { cn } from './utils.js';
import { stepSearchMorph, searchMorphVisibility } from './toolbar-search-motion.js';
import './toolbar-search.css';
import { reducedMotionQuery } from './physics/motion-value.js';
/**
 * Search button at the end of its row that springs open into a field inside the same glass pill,
 * growing toward the start across the whole row. Persistent material, stable control geometry and
 * a velocity-preserving spring. The row's other bubbles (`children`, `trailing`) are absorbed into
 * the search glass as it opens and grow back out of it when it closes.
 */
export function ToolbarSearch({ label, value, onValueChange, placeholder, children, trailing, disabled, className, defaultExpanded = false, collapsible = true, inputRef, renderInput, onInputKeyDown, onExpandedChange }) {
    const { t } = useI18n();
    const id = useId();
    const [expanded, setExpanded] = useState(!collapsible || defaultExpanded || !!value);
    const [moving, setMoving] = useState(false);
    const [closingValue, setClosingValue] = useState('');
    const main = useRef(null);
    const surface = useRef(null);
    const trigger = useRef(null);
    const field = useRef(null);
    const spring = useRef({ position: 0, velocity: 0 });
    const target = useRef(0);
    const frame = useRef(0);
    const last = useRef(0);
    const run = useRef(() => { });
    const requested = useRef(expanded);
    const reduced = useRef(false);
    const compact = useRef(46);
    const wide = useRef(46);
    const paint = () => {
        const progress = Math.min(1, Math.max(0, (spring.current.position - compact.current) / Math.max(1, wide.current - compact.current)));
        const opacity = searchMorphVisibility(progress);
        main.current?.style.setProperty('--lab-search-width', `${spring.current.position}px`);
        main.current?.style.setProperty('--lab-search-editor-opacity', String(opacity.editor));
        main.current?.style.setProperty('--lab-search-controls-opacity', String(opacity.controls));
    };
    const start = () => {
        if (reduced.current) {
            spring.current = { position: target.current, velocity: 0 };
            paint();
            setMoving(false);
            return;
        }
        setMoving(true);
        if (frame.current)
            return;
        last.current = performance.now();
        const tick = (now) => {
            spring.current = stepSearchMorph(spring.current, target.current, (now - last.current) / 1000);
            last.current = now;
            if (Math.abs(spring.current.position - target.current) < .15 && Math.abs(spring.current.velocity) < .6) {
                spring.current = { position: target.current, velocity: 0 };
                paint();
                frame.current = 0;
                setMoving(false);
                return;
            }
            paint();
            frame.current = requestAnimationFrame(tick);
        };
        frame.current = requestAnimationFrame(tick);
    };
    run.current = start;
    useLayoutEffect(() => {
        const host = main.current, material = surface.current;
        if (!host || !material)
            return;
        const media = reducedMotionQuery();
        reduced.current = media.matches;
        const measure = (initial = false) => {
            // The closed pill is the trigger plus the pill's own padding and border, measured: the
            // control-size tokens are calc() strings, which a computed-style read can't turn into px.
            const box = getComputedStyle(material);
            const edges = ['paddingInlineStart', 'paddingInlineEnd', 'borderInlineStartWidth', 'borderInlineEndWidth'];
            compact.current = (trigger.current?.offsetWidth ?? 0) + edges.reduce((sum, edge) => sum + (Number.parseFloat(box[edge]) || 0), 0);
            host.style.setProperty('--lab-search-compact-width', `${compact.current}px`);
            wide.current = Math.max(compact.current, host.clientWidth);
            target.current = requested.current ? wide.current : compact.current;
            // A resize follows the row at once. Only an open or close in flight keeps springing (to the
            // new size): restarting it would mark the controls moving, hence inert, and an inert bubble
            // loses its glass, so every resize step would make the row's bubbles vanish and regrow.
            if (initial || !frame.current) {
                spring.current = { position: target.current, velocity: 0 };
                paint();
            }
        };
        measure(true);
        let width = host.clientWidth;
        const observer = new ResizeObserver(() => { if (host.clientWidth !== width) {
            width = host.clientWidth;
            measure();
        } });
        observer.observe(host);
        const motion = () => { reduced.current = media.matches; run.current(); };
        media.addEventListener('change', motion);
        return () => { cancelAnimationFrame(frame.current); frame.current = 0; observer.disconnect(); media.removeEventListener('change', motion); };
    }, []);
    useLayoutEffect(() => {
        requested.current = expanded;
        target.current = expanded ? wide.current : compact.current;
        if (spring.current.position !== target.current)
            run.current();
        else
            setMoving(false);
        if (expanded && collapsible)
            field.current?.focus({ preventScroll: true });
    }, [expanded, collapsible]);
    const change = (next) => {
        if (next === expanded)
            return;
        if (!next) {
            setClosingValue(value);
            if (value)
                onValueChange('');
            trigger.current?.focus({ preventScroll: true });
        }
        setMoving(true);
        setExpanded(next);
        onExpandedChange?.(next);
    };
    const input = {
        ref: node => { field.current = node; if (typeof inputRef === 'function')
            inputRef(node);
        else if (inputRef)
            inputRef.current = node; },
        id, type: 'search', 'aria-label': label, placeholder: placeholder ?? label,
        value: expanded ? value : moving ? closingValue : value, disabled, tabIndex: expanded ? 0 : -1,
        className: 'lab-toolbar-search-input', onValueChange,
        onKeyDown: event => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing && (collapsible || value)) {
                event.preventDefault();
                event.stopPropagation();
                if (collapsible)
                    change(false);
                else
                    onValueChange('');
            }
            else
                onInputKeyDown?.(event);
        },
    };
    // Its own glass container when standalone, so neighbours can be absorbed into it; inside an app
    // bar or toolbar it joins that one.
    return _jsx(GlassScope, { className: cn('lab-toolbar-search', className), role: "group", "aria-label": label, "data-expanded": expanded, "data-moving": moving, children: _jsxs("div", { ref: main, className: "lab-toolbar-search-main", children: [_jsxs("div", { className: "lab-toolbar-search-controls", inert: expanded || moving, "aria-hidden": expanded || moving, children: [children && _jsx("div", { className: "lab-toolbar-search-leading", children: children }), trailing && _jsx("div", { className: "lab-toolbar-search-trailing", children: trailing })] }), _jsxs(ToolbarGroup, { ref: surface, label: label, className: "lab-toolbar-search-surface", glassMotion: "follow", children: [collapsible ? _jsx(IconButton, { ref: trigger, variant: "text", appearance: "toolbar", controlSize: "regular", "aria-label": expanded ? t('lab.search.collapse') : label, "aria-expanded": expanded, "aria-controls": id, disabled: disabled, onClick: () => change(!expanded), children: _jsxs("span", { className: "lab-toolbar-search-glyph", "data-expanded": expanded, children: [_jsx(F7Search, {}), _jsx(F7ArrowLeft, { className: "lab-dir-flip" })] }) }) : _jsx("label", { htmlFor: id, className: "lab-toolbar-search-mark", "aria-hidden": "true", children: _jsx(F7Search, {}) }), _jsxs("div", { className: "lab-toolbar-search-editor", inert: !expanded, "aria-hidden": !expanded, children: [renderInput ? renderInput(input) : _jsx(RawInput, { ...input }), _jsx(IconButton, { variant: "text", appearance: "toolbar", controlSize: "regular", "aria-label": t('lab.search.clear'), disabled: !value || disabled, onClick: () => { if (value)
                                        onValueChange(''); field.current?.focus({ preventScroll: true }); }, children: _jsx(F7Xmark, {}) })] })] })] }) });
}
//# sourceMappingURL=toolbar-search.js.map
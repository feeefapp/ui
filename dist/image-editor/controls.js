'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Small controls every panel of the editor shares. */
import * as React from 'react';
import { useI18n } from '../i18n.js';
import { Slider } from '../primitives/slider.js';
import { hslToHex, hexToHsl } from './color.js';
export const SWATCHES = ['#ffffff', '#17261b', '#e5322d', '#ff9500', '#ffe14d', '#34c759', '#1f7ae0', '#af52de'];
/** A named slider with its value at the end. `origin` 0 makes it go both ways. */
export function Dial({ label, value, min = 0, max = 100, origin, text = String, onChange, onCommit }) {
    const shown = text(Math.round(value));
    return (_jsxs("div", { className: "lab-imged-dial", children: [_jsx("span", { className: "lab-imged-dial-label", children: label }), _jsx(Slider, { label: label, trackStyle: "thin", min: min, max: max, origin: origin, value: Math.round(value), getValueText: () => shown, onValueChange: onChange, onValueCommit: onCommit }), _jsx("span", { className: "lab-imged-dial-value", dir: "ltr", children: shown })] }));
}
export const signed = (value) => (value > 0 ? `+${value}` : String(value));
/** A row of colours, ending in one that mixes any other. `clear` adds "see-through" before them. */
export function Swatches({ label, value, clear = false, onChange, onCommit }) {
    const { t } = useI18n();
    const known = value == null || SWATCHES.some((color) => color === value.toLowerCase());
    const [mixing, setMixing] = React.useState(false);
    const hsl = hexToHsl(value ?? '#808080');
    // Grey has no hue of its own: the slider keeps the last one.
    const hue = React.useRef(hsl.h);
    if (hsl.s > 0.02 && hsl.l > 0.02 && hsl.l < 0.98)
        hue.current = hsl.h;
    return (_jsxs("div", { className: "lab-imged-colors", children: [_jsxs("div", { className: "lab-imged-scroll", role: "group", "aria-label": label, children: [clear && _jsx("button", { type: "button", "data-variant": "imged", className: "lab-imged-swatch", "data-clear": true, "aria-label": t('lab.imageEditor.clear'), "aria-pressed": value == null, onClick: () => onChange(null, false) }), SWATCHES.map((color) => (_jsx("button", { type: "button", "data-variant": "imged", className: "lab-imged-swatch", style: { '--swatch': color }, "aria-label": `${label} ${color}`, "aria-pressed": value?.toLowerCase() === color, onClick: () => onChange(color, false) }, color))), _jsx("button", { type: "button", "data-variant": "imged", className: "lab-imged-swatch", "data-mix": true, "aria-label": t('lab.imageEditor.otherColor'), "aria-expanded": mixing, "aria-pressed": !known, style: { '--swatch': known ? undefined : value }, onClick: () => setMixing(!mixing) })] }), mixing && (_jsxs("div", { className: "lab-imged-mix", children: [_jsx(Slider, { className: "lab-imged-hue", label: t('lab.imageEditor.hue'), trackStyle: "thin", min: 0, max: 359, value: hue.current, onValueChange: (h) => {
                            hue.current = h;
                            onChange(hslToHex({ h, s: Math.max(hsl.s, 0.75), l: Math.min(0.75, Math.max(0.3, hsl.l)) }), true);
                        }, onValueCommit: onCommit }), _jsx(Slider, { className: "lab-imged-shade", label: t('lab.imageEditor.shade'), trackStyle: "thin", min: 0, max: 100, value: Math.round(hsl.l * 100), style: { '--hue': hslToHex({ h: hue.current, s: 0.85, l: 0.5 }) }, onValueChange: (l) => onChange(hslToHex({ h: hue.current, s: Math.max(hsl.s, 0.75), l: l / 100 }), true), onValueCommit: onCommit })] }))] }));
}
/** A tile with a picture of what it does over its name. */
export function Tile({ label, active, children, ...props }) {
    return (_jsxs("button", { ...props, type: "button", "data-variant": "imged", className: "lab-imged-tile", "aria-pressed": active, children: [_jsx("span", { className: "lab-imged-tile-art", "aria-hidden": "true", children: children }), _jsx("span", { className: "lab-imged-tile-label", children: label })] }));
}
//# sourceMappingURL=controls.js.map
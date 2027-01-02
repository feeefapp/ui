'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/** What each tool opens: crop, adjust, filters, draw, add and AI. */
import * as React from 'react';
import { F7ArrowUp, F7ArrowUpRight, F7Circle, F7Minus, F7Pencil, F7Paintbrush, F7PhotoOnRectangle, F7RotateRight, F7Scissors, F7Sparkles, F7Square, F7SquareLineVerticalSquare, F7BinXmark, F7WandStars, } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { Button, IconButton } from '../primitives/button.js';
import { SegmentedControl } from '../primitives/segmented.js';
import { SlideSwitch } from '../primitives/slider.js';
import { TextField } from '../primitives/text-field.js';
import { useEditor } from './context.js';
import { Dial, Swatches, Tile, signed } from './controls.js';
import { ADJUSTMENTS } from './document.js';
import { flippedFrame, insideCrop, turnedFrame, turnedSize } from './geometry.js';
import { FILTERS, gradeOf } from './grade.js';
import { Grader, pictureSize } from './grader.js';
const ONE_WAY = ['sharpness', 'fade', 'vignette'];
export function CropPanel() {
    const { t } = useI18n();
    const { editor, state: { doc }, ratios, cutOut } = useEditor();
    const { frame } = doc;
    // Straightening shrinks the crop; coming back gives it its size again.
    const start = React.useRef(null);
    const size = turnedSize(doc);
    const shape = (ratio) => (ratio === 'original' ? size.width / size.height : ratio);
    const current = ratios.find(({ ratio }) => (frame.ratio == null ? ratio === null : ratio !== null && Math.abs(shape(ratio) - frame.ratio) < 0.005));
    const name = ({ label }) => (/^\d/.test(label) ? label : t(`lab.imageEditor.ratio.${label}`));
    return (_jsxs(_Fragment, { children: [_jsx(SegmentedControl, { label: t('lab.imageEditor.shape'), overflow: "scroll", value: current?.label ?? '', onChange: (label) => editor.setRatio(shape(ratios.find((r) => r.label === label).ratio)), options: ratios.map((ratio) => ({ value: ratio.label, label: name(ratio) })) }), _jsx(Dial, { label: t('lab.imageEditor.straighten'), min: -45, max: 45, origin: 0, value: frame.angle, text: (value) => `${value}°`, onChange: (angle) => {
                    start.current ??= editor.doc.frame;
                    const from = start.current;
                    const next = { ...editor.doc, frame: { ...from, angle } };
                    editor.setFrame({ ...next.frame, crop: insideCrop(next, from.crop) }, true);
                }, onCommit: () => {
                    start.current = null;
                    editor.commit();
                } }), _jsxs("div", { className: "lab-imged-row", children: [_jsxs(Button, { variant: "tonal", onClick: () => editor.setFrame(turnedFrame(frame)), children: [_jsx(F7RotateRight, { size: 18 }), t('lab.imageEditor.turn')] }), _jsxs(Button, { variant: "tonal", onClick: () => editor.setFrame(flippedFrame(frame)), children: [_jsx(F7SquareLineVerticalSquare, { size: 18 }), t('lab.imageEditor.flip')] })] }), _jsxs("label", { className: "lab-imged-setting", children: [_jsx("span", { children: t('lab.imageEditor.wholePhoto') }), _jsx(SlideSwitch, { label: t('lab.imageEditor.wholePhoto'), checked: frame.pad, onCheckedChange: (pad) => editor.setRatio(frame.ratio, pad) })] }), (frame.pad || cutOut) && _jsx(Background, {})] }));
}
/** The colour behind a cut-out or around a padded photo. */
function Background() {
    const { t } = useI18n();
    const { editor, state: { doc } } = useEditor();
    return (_jsxs("div", { className: "lab-imged-field", children: [_jsx("span", { className: "lab-imged-label", children: t('lab.imageEditor.background') }), _jsx(Swatches, { label: t('lab.imageEditor.background'), clear: true, value: doc.background, onCommit: () => editor.commit(), onChange: (background, live) => editor.change((d) => ({ ...d, background }), live) })] }));
}
export function AdjustPanel() {
    const { t } = useI18n();
    const { editor, state: { doc } } = useEditor();
    const [key, setKey] = React.useState('brightness');
    const oneWay = ONE_WAY.includes(key);
    return (_jsxs(_Fragment, { children: [_jsx(SegmentedControl, { label: t('lab.imageEditor.adjust'), overflow: "scroll", value: key, onChange: setKey, options: ADJUSTMENTS.map((value) => ({ value, label: t(`lab.imageEditor.adjust.${value}`), badge: doc.adjust[value] ? (oneWayText(value, doc.adjust[value])) : undefined })) }), _jsx(Dial, { label: t(`lab.imageEditor.adjust.${key}`), min: oneWay ? 0 : -100, max: 100, origin: oneWay ? undefined : 0, value: (doc.adjust[key] ?? 0) * 100, text: oneWay ? String : signed, onChange: (value) => editor.setAdjust(key, value / 100, true), onCommit: () => editor.commit() })] }));
}
const oneWayText = (key, value) => (ONE_WAY.includes(key) ? String : signed)(Math.round(value * 100));
export function FiltersPanel() {
    const { t } = useI18n();
    const { editor, state: { doc }, pictures } = useEditor();
    const thumbs = React.useRef(new Map());
    const photo = pictures.get(doc.photo.source);
    // Every look on the person's own photo, drawn once for each photo.
    React.useEffect(() => {
        if (!photo)
            return;
        const size = pictureSize(photo);
        const scale = 128 / Math.min(size.width, size.height);
        const grader = new Grader();
        for (const [id, canvas] of thumbs.current)
            grader.grade(photo, gradeOf({ adjust: {}, filter: id ? { id, strength: 1 } : null }), size.width * Math.min(1, scale), size.height * Math.min(1, scale), canvas);
        return () => grader.dispose();
    }, [photo]);
    const active = doc.filter?.id ?? '';
    return (_jsxs(_Fragment, { children: [_jsx("div", { className: "lab-imged-scroll", role: "group", "aria-label": t('lab.imageEditor.filters'), children: ['', ...FILTERS.map((filter) => filter.id)].map((id) => (_jsx(Tile, { label: t(`lab.imageEditor.filter.${id || 'none'}`), active: id === active, onClick: () => editor.setFilter(id ? { id, strength: 1 } : null), children: _jsx("canvas", { ref: (el) => void (el ? thumbs.current.set(id, el) : thumbs.current.delete(id)) }) }, id))) }), doc.filter && (_jsx(Dial, { label: t('lab.imageEditor.strength'), value: doc.filter.strength * 100, onCommit: () => editor.commit(), onChange: (value) => editor.setFilter({ id: active, strength: value / 100 }, true) }))] }));
}
const BRUSH_ICONS = [
    ['pen', _jsx(F7Pencil, { size: 20 })], ['marker', _jsx(F7Paintbrush, { size: 20 })], ['neon', _jsx(F7WandStars, { size: 20 })], ['eraser', _jsx(F7BinXmark, { size: 20 })],
    ['arrow', _jsx(F7ArrowUpRight, { size: 20 })], ['line', _jsx(F7Minus, { size: 20 })], ['rect', _jsx(F7Square, { size: 20 })], ['ellipse', _jsx(F7Circle, { size: 20 })],
];
export function DrawPanel() {
    const { t } = useI18n();
    const { editor, state: { pen } } = useEditor();
    return (_jsxs(_Fragment, { children: [_jsx("div", { className: "lab-imged-scroll", role: "group", "aria-label": t('lab.imageEditor.draw'), children: BRUSH_ICONS.map(([mode, icon]) => (_jsx(Tile, { label: t(`lab.imageEditor.brush.${mode}`), active: pen.mode === mode, onClick: () => editor.setPen({ mode }), children: icon }, mode))) }), pen.mode !== 'eraser' && _jsx(Swatches, { label: t('lab.imageEditor.color'), value: pen.color, onCommit: () => { }, onChange: (color) => color && editor.setPen({ color }) }), _jsx(Dial, { label: t('lab.imageEditor.thickness'), min: 1, max: 100, value: pen.width * 2000, onCommit: () => { }, onChange: (value) => editor.setPen({ width: value / 2000 }) })] }));
}
const EMOJI = '🔥 ⭐ ❤️ 😍 🎁 🎉 ✅ 👉 👇 👆 👍 💯 ✨ 💥 ⚡ 🚚 📦 🛍️ 🛒 💸 💰 🏷️ 📞 📍 ⏰ 🆕 🔝 👑 💎 🌙 ☀️ 🌸 🌿 🍃 ❄️ 💧 😎 🤩 🥰 😱 👏 🙌 💪 🤝 🇩🇿 🏆 🎈 ☕'.split(' ');
const BADGES = [
    { key: 'sale', style: 'burst', look: { accent: '#ffe14d', color: '#17261b', rotation: -8 } },
    { key: 'price', style: 'tag', look: { accent: '#17261b', color: '#ffffff' } },
    { key: 'new', style: 'circle', look: { accent: '#e5322d', color: '#ffffff' } },
    { key: 'delivery', style: 'label', look: { accent: '#ffffff', color: '#17261b' } },
];
export function AddPanel() {
    const { t } = useI18n();
    const { editor, pickImage } = useEditor();
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "lab-imged-scroll", children: [_jsx(Tile, { label: t('lab.imageEditor.photo'), onClick: pickImage, children: _jsx(F7PhotoOnRectangle, { size: 22 }) }), BADGES.map(({ key, style, look }) => (_jsx(Tile, { label: t(`lab.imageEditor.badge.${key}`), onClick: () => editor.addText(t(`lab.imageEditor.badge.${key}Text`), style, { size: editor.unit * 0.07, ...look }), children: _jsx("span", { className: "lab-imged-badge", "data-style": style, style: { background: look.accent, color: look.color }, children: t(`lab.imageEditor.badge.${key}Text`) }) }, key)))] }), _jsx("div", { className: "lab-imged-emoji", role: "group", "aria-label": t('lab.imageEditor.emoji'), children: EMOJI.map((emoji) => _jsx("button", { type: "button", "data-variant": "imged", onClick: () => editor.addEmoji(emoji), children: emoji }, emoji)) })] }));
}
export function AiPanel() {
    const { t } = useI18n();
    const { editor, state: { mask, pen }, ask, busy, cutOut } = useEditor();
    if (!ask)
        return null;
    if (mask)
        return (_jsxs(_Fragment, { children: [_jsx("p", { className: "lab-imged-hint", children: t('lab.imageEditor.ai.eraseHint') }), _jsx(Dial, { label: t('lab.imageEditor.thickness'), min: 1, max: 100, value: pen.width * 2000, onCommit: () => { }, onChange: (value) => editor.setPen({ width: value / 2000 }) }), _jsxs("div", { className: "lab-imged-row", children: [_jsx(Button, { variant: "text", onClick: () => editor.setMask(null), children: t('lab.imageEditor.cancel') }), _jsxs(Button, { variant: "tonal", disabled: !mask.length, loading: busy, onClick: () => void ask({ action: 'erase', prompt: '' }), children: [_jsx(F7Sparkles, { size: 18 }), t('lab.imageEditor.ai.erase')] })] })] }));
    return (_jsxs(_Fragment, { children: [_jsx(AskField, {}), _jsxs("div", { className: "lab-imged-wrap", children: [_jsxs(Button, { variant: "tonal", disabled: busy, onClick: () => void ask({ action: 'remove-background', prompt: '' }), children: [_jsx(F7Scissors, { size: 18 }), t('lab.imageEditor.ai.removeBackground')] }), _jsxs(Button, { variant: "tonal", disabled: busy, onClick: () => editor.setMask([]), children: [_jsx(F7BinXmark, { size: 18 }), t('lab.imageEditor.ai.eraseSomething')] }), ['light', 'studio', 'wood', 'sharp'].map((idea) => (_jsx(Button, { variant: "tonal", disabled: busy, onClick: () => void ask({ action: 'ask', prompt: t(`lab.imageEditor.ai.idea.${idea}Prompt`) }), children: t(`lab.imageEditor.ai.idea.${idea}`) }, idea)))] }), cutOut && _jsx(Background, {})] }));
}
/** Says a change in words. */
export function AskField() {
    const { t } = useI18n();
    const { ask, busy } = useEditor();
    const [prompt, setPrompt] = React.useState('');
    const send = () => {
        if (!prompt.trim() || busy || !ask)
            return;
        void ask({ action: 'ask', prompt: prompt.trim() });
        setPrompt('');
    };
    return (_jsx("form", { className: "lab-imged-ask", onSubmit: (e) => { e.preventDefault(); send(); }, children: _jsx(TextField, { dir: "auto", hint: t('lab.imageEditor.ai.ask'), labelStyle: "inside", value: prompt, onValueChange: setPrompt, enterKeyHint: "send", disabled: busy, trailing: _jsx(IconButton, { type: "submit", variant: "filled", controlSize: "small", "aria-label": t('lab.imageEditor.ai.send'), disabled: !prompt.trim() || busy, children: _jsx(F7ArrowUp, { size: 16 }) }) }) }));
}
//# sourceMappingURL=panels.js.map
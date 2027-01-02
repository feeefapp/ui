'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/** What can be done to the selected layer, and the list of all of them. */
import * as React from 'react';
import { F7ArrowUpToLine, F7Eye, F7EyeSlash, F7Lock, F7LockFill, F7Pencil, F7PhotoFill, F7Scissors, F7SquareOnSquare, F7TextAligncenter, F7TextAlignleft, F7TextAlignright, F7TextformatAlt, F7Trash, F7ArrowUpRight, F7Square } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { Button, IconButton } from '../primitives/button.js';
import { ListRow, ListSection } from '../primitives/list.js';
import { SegmentedControl } from '../primitives/segmented.js';
import { SlideSwitch } from '../primitives/slider.js';
import { TextField } from '../primitives/text-field.js';
import { useEditor } from './context.js';
import { Dial, Swatches } from './controls.js';
const percent = (value) => `${value}%`;
export function LayerPanel({ layer }) {
    const { t } = useI18n();
    const { editor, ask, busy } = useEditor();
    const commit = () => editor.commit();
    return (_jsxs(_Fragment, { children: [layer.type === 'text' && _jsx(TextControls, { layer: layer }), layer.type === 'shape' && _jsx(ShapeControls, { layer: layer }), layer.type === 'image' && ask && (_jsxs(Button, { variant: "tonal", loading: busy, onClick: () => void ask({ action: 'remove-background', prompt: '' }), children: [_jsx(F7Scissors, { size: 18 }), t('lab.imageEditor.ai.removeBackground')] })), layer.type === 'image' && (_jsx(Dial, { label: t('lab.imageEditor.corners'), value: layer.radius * 200, onCommit: commit, onChange: (value) => editor.update(layer.id, { radius: value / 200 }, true) })), _jsx(Dial, { label: t('lab.imageEditor.opacity'), value: layer.opacity * 100, text: percent, onCommit: commit, onChange: (value) => editor.update(layer.id, { opacity: value / 100 }, true) }), _jsx(LayerActions, { layer: layer })] }));
}
function LayerActions({ layer }) {
    const { t } = useI18n();
    const { editor, state: { doc } } = useEditor();
    const locked = layer.locked === true;
    return (_jsxs("div", { className: "lab-imged-row", children: [_jsx(IconButton, { variant: "tonal", "aria-label": t('lab.imageEditor.duplicate'), onClick: () => editor.duplicate(layer.id), children: _jsx(F7SquareOnSquare, { size: 18 }) }), _jsx(IconButton, { variant: "tonal", "aria-label": t('lab.imageEditor.toFront'), disabled: doc.layers.at(-1) === layer, onClick: () => editor.toFront(layer.id), children: _jsx(F7ArrowUpToLine, { size: 18 }) }), _jsx(IconButton, { variant: "tonal", "aria-label": t(locked ? 'lab.imageEditor.unlock' : 'lab.imageEditor.lock'), "aria-pressed": locked, onClick: () => editor.update(layer.id, { locked: !locked }), children: locked ? _jsx(F7LockFill, { size: 18 }) : _jsx(F7Lock, { size: 18 }) }), _jsxs(Button, { variant: "tonal", className: "lab-imged-delete", onClick: () => editor.remove(layer.id), children: [_jsx(F7Trash, { size: 18 }), t('lab.imageEditor.delete')] })] }));
}
const ALIGN = ['start', 'center', 'end'];
function TextControls({ layer }) {
    const { t, dir } = useI18n();
    const { editor, text, textField } = useEditor();
    const [behind, setBehind] = React.useState(false);
    const set = (patch, live = false) => editor.update(layer.id, patch, live);
    const plain = layer.style === 'plain';
    const accent = behind && !plain;
    const end = ALIGN[(ALIGN.indexOf(layer.align) + 1) % 3];
    const Align = layer.align === 'center' ? F7TextAligncenter : (layer.align === 'start') === (dir === 'ltr') ? F7TextAlignleft : F7TextAlignright;
    return (_jsxs(_Fragment, { children: [_jsx(TextField, { multiline: true, minLines: 1, maxLines: 3, dir: "auto", hint: t('lab.imageEditor.text'), labelStyle: "inside", value: layer.text, "data-lab-imged-typing": "", ref: (el) => void (textField.current = el), onValueChange: (value) => set({ text: value }, true), onBlur: () => editor.commit() }), _jsx(SegmentedControl, { label: t('lab.imageEditor.style'), overflow: "scroll", value: layer.style, onChange: (style) => set({ style }), options: ['plain', 'label', 'soft', 'outline', 'burst', 'tag', 'circle'].map((value) => ({ value, label: t(`lab.imageEditor.style.${value}`) })) }), !plain && (_jsx(SegmentedControl, { label: t('lab.imageEditor.color'), equalWidth: true, value: accent ? 'behind' : 'words', onChange: (value) => setBehind(value === 'behind'), options: [{ value: 'words', label: t('lab.imageEditor.colorWords') }, { value: 'behind', label: t(layer.style === 'outline' ? 'lab.imageEditor.style.outline' : 'lab.imageEditor.colorBehind') }] })), _jsx(Swatches, { label: t('lab.imageEditor.color'), value: accent ? layer.accent : layer.color, onCommit: () => editor.commit(), onChange: (color, live) => color && set(accent ? { accent: color } : { color }, live) }), _jsxs("div", { className: "lab-imged-scroll", "data-typing-hides": "", children: [_jsx(IconButton, { variant: "tonal", "aria-label": t('lab.imageEditor.align'), onClick: () => set({ align: end }), children: _jsx(Align, { size: 18 }) }), text.fonts.map((font) => (_jsx(Button, { variant: layer.font === font.id ? 'tonal' : 'text', "aria-pressed": layer.font === font.id, onClick: () => set({ font: font.id }), style: { fontFamily: `"${font.family}"` }, children: font.label }, font.id))), [[400, 'light'], [700, 'bold']].map(([weight, name]) => (_jsx(Button, { variant: layer.weight === weight ? 'tonal' : 'text', "aria-pressed": layer.weight === weight, onClick: () => set({ weight }), style: { fontWeight: weight }, children: t(`lab.imageEditor.weight.${name}`) }, weight)))] })] }));
}
function ShapeControls({ layer }) {
    const { t } = useI18n();
    const { editor } = useEditor();
    const set = (patch, live = false) => editor.update(layer.id, patch, live);
    return (_jsxs(_Fragment, { children: [_jsx(Swatches, { label: t('lab.imageEditor.color'), value: layer.color, onCommit: () => editor.commit(), onChange: (color, live) => color && set({ color }, live) }), _jsx(Dial, { label: t('lab.imageEditor.thickness'), min: 1, max: 100, value: (layer.stroke / editor.unit) * 2000, onCommit: () => editor.commit(), onChange: (value) => set({ stroke: (value / 2000) * editor.unit }, true) }), (layer.kind === 'rect' || layer.kind === 'ellipse') && (_jsxs("label", { className: "lab-imged-setting", children: [_jsx("span", { children: t('lab.imageEditor.filled') }), _jsx(SlideSwitch, { label: t('lab.imageEditor.filled'), checked: layer.filled, onCheckedChange: (filled) => set({ filled }) })] }))] }));
}
/** Every layer, the front one first, with the photo under them. */
export function LayersPanel() {
    const { t } = useI18n();
    const { editor, pictures, state: { doc, selected } } = useEditor();
    const front = [...doc.layers].reverse();
    const last = doc.layers.length - 1;
    const name = (layer) => layer.type === 'text' ? layer.text.split('\n')[0] || t('lab.imageEditor.text') : layer.type === 'emoji' ? layer.text : layer.type === 'shape' ? t(`lab.imageEditor.brush.${layer.kind}`) : t(layer.type === 'image' ? 'lab.imageEditor.photo' : 'lab.imageEditor.drawing');
    const art = (layer) => {
        if (layer.type === 'image')
            return _jsx("img", { src: pictures.get(layer.source)?.src, alt: "" });
        if (layer.type === 'emoji')
            return _jsx("span", { children: layer.text });
        if (layer.type === 'text')
            return _jsx(F7TextformatAlt, { size: 18 });
        if (layer.type === 'shape')
            return layer.kind === 'rect' || layer.kind === 'ellipse' ? _jsx(F7Square, { size: 18 }) : _jsx(F7ArrowUpRight, { size: 18 });
        return _jsx(F7Pencil, { size: 18 });
    };
    return (_jsxs("div", { className: "lab-imged-layers", children: [front.length > 0 && (_jsx(ListSection, { label: t('lab.imageEditor.layers'), onReorder: front.length > 1 ? (from, to) => editor.reorder(last - from, last - to) : undefined, children: front.map((layer) => (_jsx(ListRow, { static: true, selected: layer.id === selected, leading: _jsx("span", { className: "lab-imged-layer-art", children: art(layer) }), reorderLabel: t('lab.imageEditor.reorder', { name: name(layer) }), title: _jsx("button", { type: "button", "data-variant": "imged", dir: "auto", "aria-pressed": layer.id === selected, onClick: () => editor.select(layer.id === selected ? null : layer.id), children: name(layer) }), trailing: _jsx(IconButton, { variant: "text", controlSize: "small", "aria-label": t(layer.hidden ? 'lab.imageEditor.show' : 'lab.imageEditor.hide'), "aria-pressed": layer.hidden === true, onClick: () => editor.update(layer.id, { hidden: !layer.hidden }), children: layer.hidden ? _jsx(F7EyeSlash, { size: 18 }) : _jsx(F7Eye, { size: 18 }) }) }, layer.id))) })), _jsx(ListSection, { label: t('lab.imageEditor.thePhoto'), children: _jsx(ListRow, { static: true, leading: _jsx("span", { className: "lab-imged-layer-art", children: _jsx(F7PhotoFill, { size: 18 }) }), title: t('lab.imageEditor.thePhoto'), trailing: _jsx(F7LockFill, { size: 16, "aria-hidden": "true" }) }) })] }));
}
//# sourceMappingURL=layer-panel.js.map
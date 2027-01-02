'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { flushSync } from 'react-dom';
import { F7ArrowUturnLeft, F7ArrowUturnRight, F7ArrowUpToLine, F7Crop, F7Layers, F7Pencil, F7Plus, F7Scribble, F7SliderHorizontal3, F7Sparkles, F7SquareLefthalfFill, F7SquareOnSquare, F7TextformatAlt, F7Trash, F7Xmark, F7CircleLefthalfFill, } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { PixelLoader } from '../pixel-art.js';
import { Alert } from '../presentation/alert.js';
import { PresentationHost } from '../presentation/host.js';
import { Button, IconButton } from '../primitives/button.js';
import { Notice } from '../primitives/notice.js';
import { Toolbar, ToolbarGroup } from '../toolbar.js';
import { EditorProvider } from './context.js';
import { ImageEditorController } from './controller.js';
import { createDocument } from './document.js';
import { cropFor } from './geometry.js';
import { pictureSize } from './grader.js';
import { LayerPanel, LayersPanel } from './layer-panel.js';
import { TextMeasurer } from './paint.js';
import { AddPanel, AdjustPanel, AiPanel, AskField, CropPanel, DrawPanel, FiltersPanel } from './panels.js';
import { EditResult, PictureStore, seeThrough } from './pictures.js';
import { EDITOR_PRESETS } from './presets.js';
import { StageView } from './stage-view.js';
import { useEditorAi } from './use-ai.js';
import './image-editor.css';
const TOOL_ICONS = {
    ai: _jsx(F7Sparkles, { size: 22 }), crop: _jsx(F7Crop, { size: 22 }), adjust: _jsx(F7SliderHorizontal3, { size: 22 }), filters: _jsx(F7CircleLefthalfFill, { size: 22 }),
    text: _jsx(F7TextformatAlt, { size: 22 }), draw: _jsx(F7Scribble, { size: 22 }), add: _jsx(F7Plus, { size: 22 }),
};
/**
 * Edits a picture over the whole screen: crop, colours, words, drawing, badges, pictures on top and AI, each in one
 * row of tools. Tap anything on the photo to change it. The photo itself stays as it was: `onDone` gets the finished
 * picture and a document that opens again with every layer. The Flutter twin is `showImageEditor`.
 */
export function ImageEditor(props) {
    const { source, document: saved, preset: named = 'product', fonts, loadPicture, assets, onClose } = props;
    const { t } = useI18n();
    const preset = typeof named === 'string' ? EDITOR_PRESETS[named] : named;
    const [pictures] = React.useState(() => new PictureStore(undefined, loadPicture));
    const [text] = React.useState(() => new TextMeasurer(fonts));
    const [editor, setEditor] = React.useState(null);
    const [failed, setFailed] = React.useState(false);
    const [attempt, setAttempt] = React.useState(0);
    React.useEffect(() => {
        let gone = false;
        setFailed(false);
        const open = async () => {
            if (saved) {
                for (const [id, blob] of assets ?? [])
                    pictures.add(blob, id.replace('asset:', ''));
                await pictures.loadAll(saved);
                return saved;
            }
            if (!source)
                throw new Error('ImageEditor needs a source or a document');
            const from = typeof source === 'string' ? source : pictures.add(source, 'photo');
            const size = pictureSize(await pictures.load(from));
            const doc = createDocument(from, size.width, size.height);
            if (!preset.ratio)
                return doc;
            const framed = { ...doc, background: preset.background ?? null, frame: { ...doc.frame, ratio: preset.ratio, pad: preset.pad === true } };
            return { ...framed, frame: { ...framed.frame, crop: cropFor(framed, preset.ratio) } };
        };
        open().then((doc) => !gone && setEditor(new ImageEditorController(doc, preset.start ?? null)), (error) => {
            console.error(error);
            if (!gone)
                setFailed(true);
        });
        return () => void (gone = true);
    }, [attempt]);
    React.useEffect(() => () => pictures.dispose(), []);
    if (editor)
        return _jsx(OpenEditor, { ...props, preset: preset, editor: editor, pictures: pictures, text: text });
    return (_jsx(PresentationHost, { kind: "image-editor", label: t('lab.imageEditor.title'), onEscape: onClose, children: _jsxs("div", { className: "lab-imged", "data-immersive": preset.immersive || undefined, children: [_jsx(Toolbar, { className: "lab-imged-top", label: t('lab.imageEditor.title'), leading: _jsx(ToolbarGroup, { label: t('lab.common.close'), children: _jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.common.close'), onClick: onClose, children: _jsx(F7Xmark, { size: 20 }) }) }) }), _jsx("div", { className: "lab-imged-wait", children: failed ? (_jsxs(_Fragment, { children: [_jsx("p", { children: t('lab.imageEditor.loadFailed') }), _jsx(Button, { variant: "tonal", onClick: () => setAttempt(attempt + 1), children: t('lab.imageEditor.retry') })] })) : _jsx(PixelLoader, { label: t('lab.common.loading') }) })] }) }));
}
function OpenEditor({ preset, editor, pictures, text, onDone, onClose, onPickImage, onAi, doneLabel }) {
    const { t } = useI18n();
    const state = React.useSyncExternalStore(editor.subscribe, editor.getState, editor.getState);
    const { doc, tool, selected, mask } = state;
    const [first] = React.useState(doc);
    const [layout, setLayout] = React.useState('narrow');
    const wide = layout !== 'narrow';
    const [layersOpen, setLayersOpen] = React.useState(false);
    const [compare, setCompare] = React.useState(false);
    const [asking, setAsking] = React.useState(false);
    const [finishing, setFinishing] = React.useState(false);
    const [problem, setProblem] = React.useState(null);
    const root = React.useRef(null);
    const canvas = React.useRef(null);
    const room = React.useRef(null);
    const actions = React.useRef(null);
    const file = React.useRef(null);
    const textField = React.useRef(null);
    const stage = React.useRef(null);
    const { ask, busy, cancel } = useEditorAi(editor, pictures, onAi, () => setProblem('ai'));
    const layer = doc.layers.find((l) => l.id === selected) ?? null;
    const editText = React.useCallback((id) => {
        // In the same press: phones only open the keyboard for a focus the finger caused.
        flushSync(() => {
            setLayersOpen(false);
            editor.select(id);
        });
        textField.current?.focus();
        textField.current?.select();
    }, [editor]);
    // The stage, and the space left around it.
    React.useLayoutEffect(() => {
        const view = (stage.current = new StageView(canvas.current, editor, pictures, text, () => ({
            editText,
            painted: (box) => {
                const bar = actions.current;
                if (!bar)
                    return;
                bar.style.visibility = box ? 'visible' : 'hidden';
                if (!box)
                    return;
                const space = root.current.getBoundingClientRect();
                const x = Math.min(Math.max(box.x + box.width / 2 - bar.offsetWidth / 2, 8), space.width - bar.offsetWidth - 8);
                const above = box.y - bar.offsetHeight - 14;
                const y = above > 64 ? above : Math.min(box.y + box.height + 14, space.height - bar.offsetHeight - 8);
                bar.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
            },
        })));
        const measure = () => {
            const box = root.current.getBoundingClientRect();
            const inner = (preset.immersive ? root.current : room.current).getBoundingClientRect();
            setLayout(box.height < 480 && box.width >= 600 ? 'short' : box.width >= 900 ? 'wide' : 'narrow');
            const space = { x: inner.left - box.left, y: inner.top - box.top, width: inner.width, height: inner.height };
            view.setOptions({ room: space });
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(root.current);
        observer.observe(room.current);
        return () => {
            observer.disconnect();
            view.destroy();
        };
    }, []);
    React.useEffect(() => stage.current?.setOptions({ compare }), [compare]);
    // Pictures and fonts that are not here yet.
    const photo = pictures.get(doc.photo.source);
    const [, arrived] = React.useReducer((n) => n + 1, 0);
    React.useEffect(() => {
        let gone = false;
        const redraw = () => {
            if (gone)
                return;
            stage.current?.invalidate();
            arrived();
        };
        const missing = [doc.photo.source, ...doc.layers.flatMap((l) => (l.type === 'image' ? [l.source] : []))].filter((source) => !pictures.get(source));
        if (missing.length)
            void Promise.allSettled(missing.map((source) => pictures.load(source))).then(redraw);
        void text.load(doc).then((fresh) => fresh && redraw());
        return () => void (gone = true);
    }, [doc]);
    const cutOut = React.useMemo(() => !!photo && seeThrough(photo), [photo]);
    // A phone's keyboard covers the page: the editor keeps to what is left.
    React.useEffect(() => {
        const view = window.visualViewport;
        if (!view)
            return;
        const fit = () => {
            root.current?.style.setProperty('--imged-height', `${view.height}px`);
            root.current?.style.setProperty('--imged-top', `${view.offsetTop}px`);
        };
        fit();
        view.addEventListener('resize', fit);
        view.addEventListener('scroll', fit);
        return () => {
            view.removeEventListener('resize', fit);
            view.removeEventListener('scroll', fit);
        };
    }, []);
    const openTool = (next) => {
        setLayersOpen(false);
        if (next !== 'text')
            return editor.openTool(next);
        if (layer?.type === 'text')
            return editText(layer.id);
        flushSync(() => editor.addText(t('lab.imageEditor.yourText')));
        editText(editor.getState().selected);
    };
    const addPicture = async (picked) => {
        if (!picked)
            return;
        try {
            const source = typeof picked === 'string' ? picked : pictures.add(picked);
            const size = pictureSize(await pictures.load(source));
            editor.addImage(source, size.width, size.height);
        }
        catch (error) {
            console.error(error);
            setProblem('picture');
        }
    };
    const pickImage = () => {
        if (onPickImage)
            void onPickImage().then(addPicture, () => setProblem('picture'));
        else
            file.current?.click();
    };
    const leave = () => (doc === first ? onClose() : setAsking(true));
    const finish = async () => {
        editor.commit();
        setProblem(null);
        setFinishing(true);
        try {
            await onDone(new EditResult(editor.doc, pictures, text));
        }
        catch (error) {
            console.error(error);
            setProblem('done');
        }
        finally {
            setFinishing(false);
        }
    };
    const back = () => {
        if (busy)
            cancel();
        else if (mask)
            editor.setMask(null);
        else if (selected)
            editor.select(null);
        else if (layersOpen && !wide)
            setLayersOpen(false);
        else if (tool && preset.tools.length > 1)
            editor.openTool(null);
        else
            leave();
    };
    const onKeyDown = (e) => {
        if (e.target.closest('input, textarea, [role=slider], [role=alertdialog]'))
            return;
        const command = e.metaKey || e.ctrlKey;
        const step = e.shiftKey ? 10 : 1;
        const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        if (command && e.key.toLowerCase() === 'z')
            (e.shiftKey ? editor.redo : editor.undo)();
        else if (command && e.key.toLowerCase() === 'd' && layer)
            editor.duplicate(layer.id);
        else if ((e.key === 'Delete' || e.key === 'Backspace') && layer)
            editor.remove(layer.id);
        else if (arrows[e.key] && layer && !e.target.closest('[role=radio], [role=radiogroup]'))
            editor.nudge(...arrows[e.key].map((v) => (v * editor.unit) / 400));
        else
            return;
        e.preventDefault();
    };
    const shown = layer ? (layer.type === 'text' ? 'text' : null) : layersOpen && !wide ? null : tool;
    const panel = layer ? _jsx(LayerPanel, { layer: layer }, layer.id) : layersOpen && !wide ? _jsx(LayersPanel, {}) : tool === 'crop' ? _jsx(CropPanel, {}) : tool === 'adjust' ? _jsx(AdjustPanel, {}) : tool === 'filters' ? _jsx(FiltersPanel, {}) : tool === 'draw' ? _jsx(DrawPanel, {}) : tool === 'add' ? _jsx(AddPanel, {}) : tool === 'ai' ? _jsx(AiPanel, {}) : null;
    const heading = layer
        ? t(layer.type === 'image' ? 'lab.imageEditor.photo' : layer.type === 'drawing' ? 'lab.imageEditor.drawing' : layer.type === 'shape' ? `lab.imageEditor.brush.${layer.kind}` : `lab.imageEditor.${layer.type}`)
        : layersOpen && !wide ? t('lab.imageEditor.layers') : tool && t(`lab.imageEditor.${tool}`);
    const tools = preset.tools.filter((name) => name !== 'ai' || ask);
    const context = { editor, state, pictures, text, ratios: preset.ratios, cutOut, ask, busy, pickImage, editText, textField };
    const colored = Object.keys(doc.adjust).length > 0 || doc.filter != null;
    return (_jsxs(EditorProvider, { value: context, children: [_jsx(PresentationHost, { kind: "image-editor", label: t('lab.imageEditor.title'), onEscape: back, children: _jsxs("div", { ref: root, className: "lab-imged", "data-wide": wide || undefined, "data-short": layout === 'short' || undefined, "data-immersive": preset.immersive || undefined, onKeyDown: onKeyDown, children: [_jsx("canvas", { ref: canvas, className: "lab-imged-stage", role: "img", "aria-label": t('lab.imageEditor.picture', { count: doc.layers.length }) }), _jsx(Toolbar, { className: "lab-imged-top", label: t('lab.imageEditor.title'), leading: _jsxs(_Fragment, { children: [_jsx(ToolbarGroup, { label: t('lab.common.close'), children: _jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.common.close'), onClick: leave, children: _jsx(F7Xmark, { size: 20 }) }) }), _jsxs(ToolbarGroup, { label: t('lab.imageEditor.history'), children: [_jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.imageEditor.undo'), disabled: !state.canUndo, onClick: editor.undo, children: _jsx(F7ArrowUturnLeft, { size: 20 }) }), _jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.imageEditor.redo'), disabled: !state.canRedo, onClick: editor.redo, children: _jsx(F7ArrowUturnRight, { size: 20 }) })] })] }), trailing: _jsxs(_Fragment, { children: [(colored || (!wide && preset.tools.length > 1)) && (_jsxs(ToolbarGroup, { label: t('lab.imageEditor.view'), children: [colored && (_jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.imageEditor.compare'), "aria-pressed": compare, onPointerDown: () => setCompare(true), onPointerUp: () => setCompare(false), onPointerCancel: () => setCompare(false), onPointerLeave: () => setCompare(false), onKeyDown: (e) => e.key === ' ' && setCompare(true), onKeyUp: () => setCompare(false), onBlur: () => setCompare(false), children: _jsx(F7SquareLefthalfFill, { size: 20 }) })), !wide && preset.tools.length > 1 && (_jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.imageEditor.layers'), "aria-pressed": layersOpen, onClick: () => { editor.select(null); setLayersOpen(!layersOpen); }, children: _jsx(F7Layers, { size: 20 }) }))] })), _jsx(ToolbarGroup, { label: doneLabel ?? t('lab.imageEditor.done'), children: _jsx(Button, { variant: "filled", appearance: "toolbar", loading: finishing, disabled: busy, onClick: () => void finish(), children: doneLabel ?? t('lab.imageEditor.done') }) })] }) }), _jsx("div", { ref: room, className: "lab-imged-room", "aria-hidden": "true" }), _jsxs("div", { className: "lab-imged-foot", children: [problem && (_jsx(Notice, { tone: "danger", title: t(`lab.imageEditor.problem.${problem}`), children: _jsx(Button, { variant: "text", controlSize: "small", onClick: () => setProblem(null), children: t('lab.imageEditor.gotIt') }) })), layout === 'wide' && ask && !mask && tool !== 'ai' && _jsx("div", { className: "lab-imged-bar", children: _jsx(AskField, {}) }), !wide && panel && _jsx("section", { className: "lab-imged-panel", "aria-label": heading || undefined, children: panel }), !wide && tools.length > 1 && _jsx(Tools, { tools: tools, active: shown, onOpen: openTool })] }), wide && (_jsxs(_Fragment, { children: [tools.length > 1 && _jsx(Tools, { tools: tools, active: shown, onOpen: openTool, vertical: true }), _jsxs("div", { className: "lab-imged-side", children: [panel && _jsxs("section", { className: "lab-imged-panel", "aria-label": heading || undefined, children: [_jsx("h2", { children: heading }), panel] }), preset.tools.length > 1 && _jsxs("section", { className: "lab-imged-panel", children: [_jsx("h2", { children: t('lab.imageEditor.layers') }), _jsx(LayersPanel, {})] })] }), layer && !layer.locked && (_jsx("div", { ref: actions, className: "lab-imged-actions", children: _jsxs(ToolbarGroup, { label: t('lab.imageEditor.layerActions'), children: [layer.type === 'text' && _jsxs(Button, { variant: "text", appearance: "toolbar", onClick: () => editText(layer.id), children: [_jsx(F7Pencil, { size: 18 }), t('lab.imageEditor.edit')] }), _jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.imageEditor.duplicate'), onClick: () => editor.duplicate(layer.id), children: _jsx(F7SquareOnSquare, { size: 18 }) }), _jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.imageEditor.toFront'), onClick: () => editor.toFront(layer.id), children: _jsx(F7ArrowUpToLine, { size: 18 }) }), _jsx(IconButton, { appearance: "toolbar", "aria-label": t('lab.imageEditor.delete'), onClick: () => editor.remove(layer.id), children: _jsx(F7Trash, { size: 18 }) })] }) }))] })), busy && (_jsx("div", { className: "lab-imged-busy", role: "status", children: _jsxs("div", { className: "lab-imged-panel", children: [_jsx(PixelLoader, { label: t('lab.imageEditor.ai.working') }), _jsx("span", { children: t('lab.imageEditor.ai.working') }), _jsx(Button, { variant: "tonal", onClick: cancel, children: t('lab.imageEditor.cancel') })] }) })), _jsx("input", { ref: file, type: "file", accept: "image/*", hidden: true, onChange: (e) => { const [picked] = e.target.files ?? []; e.target.value = ''; void addPicture(picked ?? null); } })] }) }), _jsx(Alert, { open: asking, onOpenChange: setAsking, title: t('lab.imageEditor.leaveTitle'), message: t('lab.imageEditor.leaveMessage'), actions: [{ label: t('lab.imageEditor.keepEditing'), role: 'cancel' }, { label: t('lab.imageEditor.leave'), role: 'destructive', onAction: onClose }] })] }));
}
/** The one row (or column) of tools. */
function Tools({ tools, active, vertical, onOpen }) {
    const { t } = useI18n();
    return (_jsx(ToolbarGroup, { label: t('lab.imageEditor.tools'), className: "lab-imged-tools", orientation: vertical ? 'vertical' : 'horizontal', children: tools.map((tool) => (_jsxs("button", { type: "button", "data-variant": "imged", "aria-pressed": active === tool, onClick: () => onOpen(tool), children: [TOOL_ICONS[tool], _jsx("span", { children: t(`lab.imageEditor.${tool}`) })] }, tool))) }));
}
//# sourceMappingURL=image-editor.js.map
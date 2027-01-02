/** The editor's state: the document, its history, what is selected and which tool is open. No DOM; twin `controller.dart`. */
import { layerBase, layerId, } from './document.js';
import { apply, cropFor, invert, place, placedMatrix, recentred, turnedSize, unplace } from './geometry.js';
export const EDITOR_TOOLS = ['ai', 'crop', 'adjust', 'filters', 'text', 'draw', 'add'];
const HISTORY = 100;
export class ImageEditorController {
    listeners = new Set();
    past = [];
    future = [];
    /** The document before a movement that is still going on. */
    before = null;
    state;
    constructor(doc, tool = null) {
        // Widths are in the photo's pixels: a thick line looks as thick on any photo.
        this.state = { doc, tool, selected: null, mask: null, canUndo: false, canRedo: false, pen: { mode: 'pen', color: '#ffffff', width: 0.014 } };
    }
    getState = () => this.state;
    subscribe = (listener) => {
        this.listeners.add(listener);
        return () => void this.listeners.delete(listener);
    };
    set(patch) {
        this.state = { ...this.state, ...patch };
        for (const listener of this.listeners)
            listener();
    }
    get doc() { return this.state.doc; }
    get selected() { return this.doc.layers.find((layer) => layer.id === this.state.selected) ?? null; }
    /** The unit new things are sized in: the kept picture's shorter side. */
    get unit() { return Math.min(this.doc.frame.crop.width, this.doc.frame.crop.height); }
    // History -----------------------------------------------------------------------------------------------------------
    /** Changes the document. `live` while a finger or slider is still moving: the whole movement is one step back. */
    change(next, live = false) {
        const doc = typeof next === 'function' ? next(this.doc) : next;
        if (doc !== this.doc) {
            this.before ??= this.doc;
            this.set({ doc });
        }
        if (!live)
            this.commit();
    }
    /** Ends a live change. */
    commit() {
        const { before } = this;
        this.before = null;
        if (!before || before === this.doc)
            return;
        this.past = [...this.past.slice(1 - HISTORY), before];
        this.future = [];
        this.set({ canUndo: true, canRedo: false });
    }
    travel(from, to) {
        this.commit();
        const doc = from.pop();
        if (!doc)
            return;
        to.push(this.doc);
        const { selected } = this.state;
        this.set({
            doc, canUndo: this.past.length > 0, canRedo: this.future.length > 0,
            selected: doc.layers.some((layer) => layer.id === selected) ? selected : null,
        });
    }
    undo = () => this.travel(this.past, this.future);
    redo = () => this.travel(this.future, this.past);
    // Tools and selection -----------------------------------------------------------------------------------------------
    /** Opens a tool, or closes it when it is open. */
    openTool(tool) {
        this.commit();
        this.set({ tool: tool === this.state.tool && !this.state.selected ? null : tool, selected: null, mask: null });
    }
    select(id) {
        this.commit();
        if (id === this.state.selected)
            return;
        this.set({ selected: id, ...(id && { tool: null, mask: null }) });
    }
    setPen = (pen) => this.set({ pen: { ...this.state.pen, ...pen } });
    setMask = (mask) => this.set({ mask, selected: null });
    // The photo ---------------------------------------------------------------------------------------------------------
    setFrame = (next, live = false) => this.change((doc) => ({ ...doc, frame: next }), live);
    /** Holds the crop to a shape, or around the whole photo with `pad`. */
    setRatio(ratio, pad = this.doc.frame.pad) {
        const doc = { ...this.doc, frame: { ...this.doc.frame, ratio, pad } };
        const free = ratio == null && !pad && !this.doc.frame.pad;
        this.setFrame({ ...doc.frame, crop: free ? doc.frame.crop : cropFor(doc, ratio) });
    }
    setAdjust(key, value, live = false) {
        this.change((doc) => {
            const adjust = { ...doc.adjust, [key]: value };
            if (!value)
                delete adjust[key];
            return { ...doc, adjust };
        }, live);
    }
    setFilter = (filter, live = false) => this.change((doc) => ({ ...doc, filter }), live);
    setBackground = (background) => this.change((doc) => ({ ...doc, background }));
    /** Puts another picture under the layers (an AI result). One of another shape starts from its full frame. */
    replacePhoto(source, width, height) {
        this.change((doc) => {
            const { photo } = doc;
            // The same shape at another size keeps every position: lengths stay in the old photo's pixels.
            if (Math.abs(width / height / (photo.width / photo.height) - 1) < 0.02)
                return { ...doc, photo: { ...photo, source } };
            const next = { ...doc, photo: { source, width: photo.width, height: (photo.width * height) / width } };
            const frame = { ...doc.frame, angle: 0, ratio: null, pad: false, crop: { x: 0, y: 0, ...turnedSize(next) } };
            return { ...next, frame };
        });
    }
    // Layers ------------------------------------------------------------------------------------------------------------
    layers = (to, live = false) => this.change((doc) => ({ ...doc, layers: to(doc.layers) }), live);
    /** Where a new layer goes: the middle of what is kept, upright as it is seen. */
    middle() {
        const { frame } = this.doc;
        return { ...layerBase(), ...unplace({ x: frame.crop.width / 2, y: frame.crop.height / 2, rotation: 0 }, frame) };
    }
    add(layer) {
        this.layers((layers) => [...layers, layer]);
        this.select(layer.id);
    }
    addText(text, style = 'label', look) {
        this.add({
            ...this.middle(), type: 'text', text, style, size: this.unit * 0.1, font: 'plex', weight: 700, color: '#ffffff', accent: '#17261b', align: 'center',
            width: null, ...look,
        });
    }
    addEmoji(text) {
        this.add({ ...this.middle(), type: 'emoji', text, size: this.unit * 0.22 });
    }
    addImage(source, width, height) {
        const fit = (this.unit * 0.5) / Math.max(width, height);
        this.add({ ...this.middle(), type: 'image', source, width: width * fit, height: height * fit, radius: 0 });
    }
    update(id, patch, live = false) {
        this.layers((layers) => layers.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)), live);
    }
    /** Puts a layer where it should be seen. */
    move(layer, to, live = false) {
        this.update(layer.id, { ...unplace(to, this.doc.frame), scale: Math.min(100, Math.max(0.01, to.scale)) }, live);
    }
    nudge(dx, dy) {
        const layer = this.selected;
        if (!layer || layer.locked)
            return;
        const placed = place(layer, this.doc.frame);
        this.move(layer, { ...placed, x: placed.x + dx, y: placed.y + dy });
    }
    remove(id) {
        this.layers((layers) => layers.filter((layer) => layer.id !== id));
        if (this.state.selected === id)
            this.set({ selected: null });
    }
    duplicate(id) {
        const layer = this.doc.layers.find((l) => l.id === id);
        if (!layer)
            return;
        const placed = place(layer, this.doc.frame);
        const aside = this.unit * 0.05;
        const copy = { ...layer, id: layerId(), ...unplace({ ...placed, x: placed.x + aside, y: placed.y + aside }, this.doc.frame) };
        this.layers((layers) => layers.flatMap((l) => (l === layer ? [l, copy] : [l])));
        this.select(copy.id);
    }
    /** Moves a layer in the stack; 0 is the back. */
    reorder(from, to) {
        this.layers((layers) => {
            const next = [...layers];
            const [layer] = next.splice(from, 1);
            next.splice(to, 0, layer);
            return next;
        });
    }
    toFront = (id) => this.reorder(this.doc.layers.findIndex((layer) => layer.id === id), this.doc.layers.length - 1);
    // Drawing -----------------------------------------------------------------------------------------------------------
    /** Starts a stroke at `at` (in the kept picture). Strokes drawn one after another are one layer. */
    beginStroke(at) {
        const { mode, color, width } = this.state.pen;
        const { frame } = this.doc;
        if (mode === 'arrow' || mode === 'line' || mode === 'rect' || mode === 'ellipse') {
            this.layers((layers) => [...layers, {
                    ...layerBase(), ...unplace({ ...at, rotation: 0 }, frame), type: 'shape', kind: mode, width: 1, height: mode === 'rect' || mode === 'ellipse' ? 1 : 0,
                    bend: mode === 'arrow' ? 0.16 : 0, color, stroke: width * this.unit, filled: false,
                }], true);
            return;
        }
        const stroke = { brush: mode, color, width: width * this.unit * (mode === 'marker' || mode === 'eraser' ? 2.4 : 1), points: [] };
        const last = this.doc.layers.at(-1);
        if (last?.type === 'drawing' && !last.hidden && !last.locked)
            this.update(last.id, { strokes: [...last.strokes, stroke] }, true);
        else if (mode === 'eraser')
            return;
        else
            this.layers((layers) => [...layers, { ...layerBase(), type: 'drawing', strokes: [stroke] }], true);
        this.extendStroke([at], at);
    }
    /** Goes on with it: `points` are the new ones, `start` where it began. */
    extendStroke(points, start) {
        const layer = this.doc.layers.at(-1);
        const { frame } = this.doc;
        const end = points.at(-1);
        if (!layer || !end || !this.before)
            return;
        if (layer.type === 'shape') {
            const box = layer.kind === 'rect' || layer.kind === 'ellipse';
            const centre = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
            const length = Math.max(1, Math.hypot(end.x - start.x, end.y - start.y));
            // Mirrored shapes run the other way, so they still point where the finger went.
            const angle = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI + (frame.flip ? 180 : 0);
            this.update(layer.id, {
                ...unplace({ ...centre, rotation: box ? 0 : angle }, frame),
                width: box ? Math.max(1, Math.abs(end.x - start.x)) : length, height: box ? Math.max(1, Math.abs(end.y - start.y)) : 0,
            }, true);
        }
        else if (layer.type === 'drawing') {
            const back = invert(placedMatrix(place(layer, frame)));
            const stroke = layer.strokes.at(-1);
            const added = points.flatMap((p) => {
                const q = apply(back, p);
                return [q.x, q.y];
            });
            this.update(layer.id, { strokes: [...layer.strokes.slice(0, -1), { ...stroke, points: [...stroke.points, ...added] }] }, true);
        }
    }
    /** Ends it. A shape too small to see was a tap: it is dropped. */
    endStroke() {
        const layer = this.doc.layers.at(-1);
        if (!this.before || !layer)
            return;
        if (layer.type === 'shape' && Math.max(layer.width, layer.height) < this.unit * 0.02) {
            const { before } = this;
            this.before = null;
            this.set({ doc: before });
            return;
        }
        if (layer.type === 'drawing')
            this.update(layer.id, recentred(layer), true);
        this.commit();
    }
    /** Drops a stroke that turned out to be a pinch. */
    cancelLive() {
        if (!this.before)
            return;
        const { before } = this;
        this.before = null;
        this.set({ doc: before });
    }
    /** Swaps an image layer's picture (an AI result), keeping its width. */
    replaceImage(layer, source, width, height) {
        this.update(layer.id, { source, height: (layer.width * height) / width });
    }
}
//# sourceMappingURL=controller.js.map
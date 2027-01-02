'use client';
/** Runs the app's AI on the photo or the selected picture and puts the result in its place. */
import * as React from 'react';
import { pictureSize } from './grader.js';
import { pictureForAi } from './pictures.js';
export function useEditorAi(editor, pictures, onAi, onError) {
    const [busy, setBusy] = React.useState(false);
    const running = React.useRef(null);
    React.useEffect(() => () => running.current?.abort(), []);
    const cancel = () => {
        running.current?.abort();
        running.current = null;
        setBusy(false);
    };
    const ask = async ({ action, prompt }) => {
        if (!editor || !onAi || running.current)
            return;
        const abort = (running.current = new AbortController());
        setBusy(true);
        try {
            const layer = editor.selected?.type === 'image' ? editor.selected : null;
            const source = layer?.source ?? editor.doc.photo.source;
            const sent = await pictureForAi(pictures, source, action === 'erase' ? editor.getState().mask : null, editor.doc.photo.width);
            const made = await onAi({ action, prompt, ...sent, target: layer ? 'layer' : 'photo', signal: abort.signal });
            if (abort.signal.aborted)
                return;
            const next = typeof made === 'string' ? made : pictures.add(made);
            const size = pictureSize(await pictures.load(next));
            if (abort.signal.aborted)
                return;
            if (layer)
                editor.replaceImage(layer, next, size.width, size.height);
            else
                editor.replacePhoto(next, size.width, size.height);
            if (action === 'erase')
                editor.setMask(null);
        }
        catch (error) {
            if (abort.signal.aborted)
                return;
            console.error(error);
            onError();
        }
        finally {
            if (running.current === abort) {
                running.current = null;
                setBusy(false);
            }
        }
    };
    return { busy, cancel, ask: onAi ? ask : null };
}
//# sourceMappingURL=use-ai.js.map
import type { AiRequest } from './context.js';
import type { ImageEditorController } from './controller.js';
import { type PictureStore } from './pictures.js';
export declare function useEditorAi(editor: ImageEditorController | null, pictures: PictureStore, onAi: ((request: AiRequest) => Promise<Blob | string>) | undefined, onError: () => void): {
    busy: boolean;
    cancel: () => void;
    ask: (({ action, prompt }: Pick<AiRequest, "action" | "prompt">) => Promise<void>) | null;
};
//# sourceMappingURL=use-ai.d.ts.map
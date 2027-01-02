import { EDITOR_TOOLS } from './controller.js';
const FREE = { label: 'free', ratio: null };
const ORIGINAL = { label: 'original', ratio: 'original' };
const SQUARE = { label: '1:1', ratio: 1 };
/** `product`: everything. `story`: a 9:16 page over the whole screen. `crop`: only the crop. `markup`: pointing things out on a screenshot. */
export const EDITOR_PRESETS = {
    product: {
        tools: EDITOR_TOOLS,
        ratios: [FREE, ORIGINAL, SQUARE, { label: '4:5', ratio: 4 / 5 }, { label: '3:4', ratio: 3 / 4 }, { label: '9:16', ratio: 9 / 16 }, { label: '4:3', ratio: 4 / 3 }, { label: '16:9', ratio: 16 / 9 }],
    },
    story: {
        tools: ['text', 'draw', 'add', 'filters', 'adjust', 'crop', 'ai'], ratio: 9 / 16, pad: true, background: '#ffffff', immersive: true,
        ratios: [{ label: '9:16', ratio: 9 / 16 }, { label: '4:5', ratio: 4 / 5 }, SQUARE],
    },
    crop: { tools: ['crop'], start: 'crop', ratios: [FREE, ORIGINAL, SQUARE, { label: '4:5', ratio: 4 / 5 }, { label: '16:9', ratio: 16 / 9 }] },
    markup: { tools: ['draw', 'text', 'add', 'crop'], start: 'draw', ratios: [FREE, ORIGINAL] },
};
//# sourceMappingURL=presets.js.map
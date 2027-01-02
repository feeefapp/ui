/** Ready setups of the editor. Twin `presets.dart`. */
import type { EditorRatio } from './context'
import { EDITOR_TOOLS, type EditorTool } from './controller'

export type EditorPreset = {
  /** The tools, in order. */
  tools: readonly EditorTool[]
  /** The one that is open at the start. */
  start?: EditorTool
  /** The crop shapes offered; the first is not applied by itself. */
  ratios: readonly EditorRatio[]
  /** A new photo starts held to this shape (width / height)… */
  ratio?: number
  /** …whole, with the background around it. */
  pad?: boolean
  /** Painted around a whole photo and behind a cut-out, from the start. */
  background?: string
  /** The photo takes the whole screen on black and the tools float over it, as in stories. */
  immersive?: boolean
}

const FREE: EditorRatio = { label: 'free', ratio: null }
const ORIGINAL: EditorRatio = { label: 'original', ratio: 'original' }
const SQUARE: EditorRatio = { label: '1:1', ratio: 1 }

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
} as const satisfies Record<string, EditorPreset>
export type EditorPresetName = keyof typeof EDITOR_PRESETS

/** Words into lines and the label or badge around them. Both kits break lines here, so a text wraps the same in each; twin `text_layout.dart`. */
import type { EmojiLayer, TextLayer } from './document'

/** A font the editor offers. */
export type EditorFont = {
  /** Kept in the document; never rename one. */
  id: string
  /** The CSS family. */
  family: string
  /** Its name in the font list. */
  label: string
  /** Loads it before it is drawn, when the page doesn't have it yet. */
  load?: () => Promise<unknown>
}
export const KIT_FONTS: readonly EditorFont[] = [
  { id: 'plex', family: 'IBM Plex Sans Arabic', label: 'Plex' },
  { id: 'outfit', family: 'Outfit', label: 'Outfit' },
]

export type TextLayout = {
  lines: { text: string; width: number }[]
  lineHeight: number
  rtl: boolean
  /** The words' block. */
  words: { width: number; height: number }
  /** What is painted behind them, and the layer's size. */
  width: number
  height: number
}

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/
const LTR = /[A-Za-z\u00c0-\u024f\u0370-\u052f]/
/** The direction of the first letter that has one. */
export function isRtl(text: string): boolean {
  for (const char of text) {
    if (RTL.test(char)) return true
    if (LTR.test(char)) return false
  }
  return false
}

/** Breaks `text` at spaces so each line fits `width`; a word longer than a line keeps its own. */
export function wrapText(text: string, width: number | null, measure: (line: string) => number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    if (width == null) return [paragraph]
    const lines: string[] = []
    let line = ''
    for (const word of paragraph.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && measure(next) > width) {
        lines.push(line)
        line = word
      } else line = next
    }
    return [...lines, line]
  })
}

export const LINE_HEIGHT = 1.3
/** From the top of a line to its baseline, as a share of the font size. */
export const BASELINE = 1
/** Points of the price burst, and its inner radius as a share of the outer one. */
export const BURST = { points: 12, inner: 0.8 }

export function layoutText(layer: TextLayer, measure: (line: string) => number): TextLayout {
  const { size } = layer
  const lines = wrapText(layer.text || ' ', layer.width, measure).map((text) => ({ text, width: measure(text) }))
  const lineHeight = size * LINE_HEIGHT
  const words = { width: Math.max(size * 0.3, ...lines.map((line) => line.width)), height: lineHeight * lines.length }
  const rtl = isRtl(layer.text)
  const around = (width: number, height: number): TextLayout => ({ lines, lineHeight, rtl, words, width, height })
  switch (layer.style) {
    case 'label':
    case 'soft':
      return around(words.width + size * 0.8, words.height + size * 0.24)
    case 'tag':
      return around(words.width + size * 1.9, words.height + size * 0.4)
    case 'circle': {
      const side = Math.hypot(words.width, words.height * 0.8) + size * 0.5
      return around(side, side)
    }
    case 'burst': {
      const side = (Math.hypot(words.width, words.height * 0.7) + size * 0.25) / BURST.inner
      return around(side, side)
    }
    case 'outline':
      return around(words.width + size * 0.2, words.height)
    default:
      return around(words.width, words.height)
  }
}

export const emojiBox = (layer: EmojiLayer) => ({ width: layer.size * 1.2, height: layer.size * 1.2 })

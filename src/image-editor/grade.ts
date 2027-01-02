/** The photo's colours: adjustments and filters, as one matrix and a few curves. The shaders and the CPU path use the same numbers; twin `grade.dart`. */
import type { Adjust, EditDocument } from './document'

/** What the shader is given: a 3 × 4 colour matrix (rows r, g, b; the last column is added), then the curves. */
export type Grade = { matrix: number[]; shadows: number; highlights: number; sharpness: number }

const LUMA = [0.2126, 0.7152, 0.0722] as const
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]

/** `next` after `first`. */
function after(next: number[], first: number[]): number[] {
  const out: number[] = []
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      out.push(next[r * 4]! * first[c]! + next[r * 4 + 1]! * first[4 + c]! + next[r * 4 + 2]! * first[8 + c]! + (c === 3 ? next[r * 4 + 3]! : 0))
  return out
}
const gains = (r: number, g: number, b: number, add = 0) => [r, 0, 0, add, 0, g, 0, add, 0, 0, b, add]

function adjustMatrix({ warmth = 0, saturation = 0, brightness = 0, contrast = 0, fade = 0 }: Adjust): number[] {
  let m = gains(1 + 0.18 * warmth, 1 + 0.02 * warmth, 1 - 0.18 * warmth)
  const s = 1 + saturation
  m = after(LUMA.flatMap((_, row) => [...LUMA.map((l, col) => l * (1 - s) + (row === col ? s : 0)), 0]), m)
  const light = 1 + 0.6 * brightness
  m = after(gains(light, light, light), m)
  const k = 1 + 0.6 * contrast
  m = after(gains(k, k, k, 0.5 - 0.5 * k), m)
  const f = 1 - 0.28 * fade
  return after(gains(f, f, f, 0.18 * fade), m)
}

type Filter = { id: string; adjust: Adjust; tint?: readonly [number, number, number] }
/** The looks the editor offers, in order. Their names are `lab.imageEditor.filter.<id>`. */
export const FILTERS: readonly Filter[] = [
  { id: 'clean', adjust: { brightness: 0.14, contrast: 0.14, saturation: 0.06, warmth: -0.08 } },
  { id: 'vivid', adjust: { contrast: 0.16, saturation: 0.38 } },
  { id: 'bright', adjust: { brightness: 0.24, saturation: 0.08 } },
  { id: 'soft', adjust: { brightness: 0.1, contrast: -0.22, fade: 0.2 } },
  { id: 'warm', adjust: { warmth: 0.5, saturation: 0.1 } },
  { id: 'golden', adjust: { brightness: 0.06, contrast: 0.06, fade: 0.15 }, tint: [1.1, 1, 0.82] },
  { id: 'rose', adjust: { brightness: 0.06, fade: 0.25 }, tint: [1.08, 0.95, 1] },
  { id: 'cool', adjust: { warmth: -0.5, contrast: 0.05 } },
  { id: 'film', adjust: { fade: 0.55, contrast: 0.18, saturation: -0.2, warmth: 0.14 } },
  { id: 'sepia', adjust: { saturation: -1, fade: 0.1 }, tint: [1.1, 0.96, 0.76] },
  { id: 'mono', adjust: { saturation: -1, contrast: 0.1 } },
  { id: 'noir', adjust: { saturation: -1, contrast: 0.6, brightness: -0.06 } },
]

export function gradeOf(doc: Pick<EditDocument, 'adjust' | 'filter'>): Grade {
  const { adjust } = doc
  let matrix = adjustMatrix(adjust)
  const filter = FILTERS.find((f) => f.id === doc.filter?.id)
  if (filter && doc.filter) {
    const look = after(filter.tint ? gains(...filter.tint) : IDENTITY, adjustMatrix(filter.adjust))
    const { strength } = doc.filter
    matrix = after(look.map((value, i) => IDENTITY[i]! + (value - IDENTITY[i]!) * strength), matrix)
  }
  return { matrix, shadows: adjust.shadows ?? 0, highlights: adjust.highlights ?? 0, sharpness: Math.max(0, adjust.sharpness ?? 0) }
}

export const isPlain = (grade: Grade) =>
  !grade.shadows && !grade.highlights && !grade.sharpness && grade.matrix.every((value, i) => Math.abs(value - IDENTITY[i]!) < 1e-6)

/** One colour (0 to 1) through a grade, without the sharpening, which needs its neighbours. */
export function gradeColor({ matrix: m, shadows, highlights }: Grade, r: number, g: number, b: number): [number, number, number] {
  const out = [0, 4, 8].map((i) => m[i]! * r + m[i + 1]! * g + m[i + 2]! * b + m[i + 3]!)
  const luma = Math.min(1, Math.max(0, out[0]! * LUMA[0] + out[1]! * LUMA[1] + out[2]! * LUMA[2]))
  const gain = (1 + 0.9 * shadows * (1 - luma) ** 2) * (1 + 0.3 * highlights * luma ** 2)
  return out.map((value) => Math.min(1, Math.max(0, value * gain))) as [number, number, number]
}

/** Grades RGBA bytes in place: what runs where there is no GPU. `step` is how far the sharpening looks. */
export function gradePixels(data: Uint8ClampedArray, width: number, height: number, grade: Grade, step: number): void {
  const source = grade.sharpness ? data.slice() : data
  const reach = Math.max(1, Math.round(step))
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      if (!source[i + 3]) continue
      const at = [source[i]! / 255, source[i + 1]! / 255, source[i + 2]! / 255]
      if (grade.sharpness) {
        const near = [
          (y * width + Math.max(0, x - reach)) * 4, (y * width + Math.min(width - 1, x + reach)) * 4,
          (Math.max(0, y - reach) * width + x) * 4, (Math.min(height - 1, y + reach) * width + x) * 4,
        ]
        for (let c = 0; c < 3; c++) at[c]! += (at[c]! - near.reduce((sum, n) => sum + source[n + c]!, 0) / 1020) * 1.2 * grade.sharpness
      }
      const [r, g, b] = gradeColor(grade, at[0]!, at[1]!, at[2]!)
      data[i] = r * 255
      data[i + 1] = g * 255
      data[i + 2] = b * 255
    }
}

/** How far the sharpening looks, in the photo's pixels: the same look at any size. */
export const sharpenStep = (width: number, height: number) => Math.max(1, Math.max(width, height) / 1600)

import { prepareUnionDistance, unionLoops, type GlassShape } from './geometry'
import { GLASS_DARK_RIM, GLASS_HAIRLINE } from './material'

/**
 * The hairline's two bands outside a cluster's blended outline (material.ts `GLASS_HAIRLINE`), as
 * closed loops in the shapes' coordinates: `ring` is `ring.width` px wide all round; `sliver` is
 * where the outline moved `sliver.shift` px left or right and pulled in by `sliver.inset` px still
 * reaches past it (0 to 0.5 px, at the left and right). Each band is its outer loop plus the
 * outline itself, as separate loops filled even-odd: the band is exactly what lies between them,
 * whatever their winding, and it follows merged clusters because it walks the union's own contour.
 * Pure, so the Flutter twin (`glass/hairline.dart`) draws the same bands.
 */
export interface HairlineBands {
  ring: [number, number][][]
  sliver: [number, number][][]
  /** The dark rim's bands inside the outline (`GLASS_DARK_RIM`), outermost first: each its outer
   * and inner loop, `GLASS_DARK_RIM.band` px apart. */
  rim: [number, number][][][]
}

/** Contour cell (px) of the walk; points are then settled exactly on the outline. */
const STEP = 2

export function hairlineBands(shapes: readonly GlassShape[], spacing: number): HairlineBands {
  const ring: [number, number][][] = []
  const sliver: [number, number][][] = []
  const rim: [number, number][][][] = GLASS_DARK_RIM.alpha.map(() => [])
  if (!shapes.length) return { ring, sliver, rim }
  const distance = prepareUnionDistance(shapes, spacing)
  const { width } = GLASS_HAIRLINE.ring
  const { shift, inset } = GLASS_HAIRLINE.sliver
  for (const loop of unionLoops(shapes, spacing, STEP)) {
    const outline: [number, number][] = []
    const normals: [number, number][] = []
    const ringOuter: [number, number][] = []
    const sliverOuter: [number, number][] = []
    let reach = 0
    for (const [x0, y0] of loop) {
      // Settle the contour point on the zero level along the gradient (marching squares interpolate).
      let x = x0
      let y = y0
      let nx = 0
      let ny = 0
      for (let i = 0; i < 2; i++) {
        nx = distance(x + 0.25, y) - distance(x - 0.25, y)
        ny = distance(x, y + 0.25) - distance(x, y - 0.25)
        const length = Math.hypot(nx, ny) || 1
        nx /= length
        ny /= length
        const d = distance(x, y)
        x -= nx * d
        y -= ny * d
      }
      // The outline moved left / right and pulled in: how far it still reaches past this point.
      const right = -(distance(x - shift, y) + inset)
      const left = -(distance(x + shift, y) + inset)
      const t = Math.max(0, right, left)
      reach = Math.max(reach, t)
      outline.push([x, y])
      normals.push([nx, ny])
      ringOuter.push([x + nx * width, y + ny * width])
      sliverOuter.push([x + nx * t, y + ny * t])
    }
    if (outline.length < 3 || !outline.every(([px, py]) => Number.isFinite(px) && Number.isFinite(py))) continue
    ring.push(ringOuter, outline)
    if (reach > 0.01) sliver.push(sliverOuter, outline)
    const inside = (depth: number) => outline.map(([px, py], i) => [px - normals[i][0] * depth, py - normals[i][1] * depth] as [number, number])
    rim.forEach((band, k) => band.push(k ? inside(k * GLASS_DARK_RIM.band) : outline, inside((k + 1) * GLASS_DARK_RIM.band)))
  }
  return { ring, sliver, rim }
}

/** Loops as one SVG path, moved by (`dx`, `dy`); fill it even-odd. Empty when there are none. */
export function bandPath(loops: readonly (readonly [number, number][])[], dx = 0, dy = 0) {
  return loops
    .map((points) => `M${points.map(([x, y]) => `${(x + dx).toFixed(2)},${(y + dy).toFixed(2)}`).join('L')}Z`)
    .join('')
}

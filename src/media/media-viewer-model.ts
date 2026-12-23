/** The geometry and rules of `MediaViewer` (the Flutter twin: lib/media/media_viewer.dart). Points are px in the viewer's box. */
import { mix, projectMomentum } from '../physics/spring'

export type MediaSize = { width: number; height: number }
export type MediaRect = { x: number; y: number; width: number; height: number }
/** A zoom about the view's centre: `scale`, then moved by `x`, `y`. */
export type MediaZoom = { scale: number; x: number; y: number }

export const MEDIA_GAP = 20
export const MEDIA_MAX_ZOOM = 5
export const MEDIA_TAP_ZOOM = 2.5
export const NO_ZOOM: MediaZoom = { scale: 1, x: 0, y: 0 }

/** The largest box of `size`'s shape in `view`, centred; the whole view when the shape is unknown. */
export function fittedRect(size: MediaSize | null | undefined, view: MediaSize): MediaRect {
  if (!size || size.width <= 0 || size.height <= 0) return { x: 0, y: 0, ...view }
  const scale = Math.min(view.width / size.width, view.height / size.height)
  const width = size.width * scale
  const height = size.height * scale
  return { x: (view.width - width) / 2, y: (view.height - height) / 2, width, height }
}

/** How far a pull is to closing, 0 to 1. */
export const pulledBy = (y: number, viewHeight: number) => Math.min(Math.abs(y) / Math.max(1, viewHeight * 0.5), 1)

/** What the pull leaves of the black behind the media. */
export const backdropOf = (pulled: number) => 1 - 0.8 * pulled

/** `rect` as the pull holds it: moved down (or up), and smaller the further it is. */
export function pulledRect(rect: MediaRect, y: number, viewHeight: number): MediaRect {
  return scaledRect({ ...rect, y: rect.y + y }, 1 - 0.35 * pulledBy(y, viewHeight))
}

export function scaledRect(rect: MediaRect, scale: number): MediaRect {
  const width = rect.width * scale
  const height = rect.height * scale
  return { x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width, height }
}

export const mixRect = (from: MediaRect, to: MediaRect, t: number): MediaRect => ({
  x: mix(from.x, to.x, t),
  y: mix(from.y, to.y, t),
  width: mix(from.width, to.width, t),
  height: mix(from.height, to.height, t),
})

/** A release closes when the pull is heading far enough, and not on its way back. */
export const pullCloses = (y: number, velocity: number) => Math.abs(projectMomentum(y, velocity, 0.99)) > 140 && velocity * y >= 0

/** -1 previous, 0 stay, 1 next, for a swipe that moved `dx` px at `velocity` px/s. `rtl` puts the next one on the left. */
export function swipeStep(dx: number, velocity: number, width: number, rtl: boolean): -1 | 0 | 1 {
  const flung = Math.abs(velocity) > 300
  if (!flung && Math.abs(dx) < width / 2) return 0
  const toward = flung ? velocity : dx
  // Against a fling the other way, stay.
  if (flung && dx * velocity < 0) return 0
  return (toward < 0) !== rtl ? 1 : -1
}

/** Keeps the zoomed view covered. */
export function clampZoom({ scale, x, y }: MediaZoom, view: MediaSize): MediaZoom {
  const s = Math.min(Math.max(scale, 1), MEDIA_MAX_ZOOM)
  const most = (side: number) => (side * (s - 1)) / 2
  const hold = (value: number, limit: number) => Math.min(Math.max(value, -limit), limit) + 0
  return { scale: s, x: hold(x, most(view.width)), y: hold(y, most(view.height)) }
}

/** Zooms to `scale` keeping what is under (`px`, `py`, measured from the view's centre) where it is. */
export function zoomAt(zoom: MediaZoom, scale: number, px: number, py: number, view: MediaSize): MediaZoom {
  const s = Math.min(Math.max(scale, 1), MEDIA_MAX_ZOOM)
  const by = s / zoom.scale
  return clampZoom({ scale: s, x: px - (px - zoom.x) * by, y: py - (py - zoom.y) * by }, view)
}

/** Where `rect` shows once the view is zoomed. */
export function zoomedRect(rect: MediaRect, zoom: MediaZoom, view: MediaSize): MediaRect {
  const cx = view.width / 2
  const cy = view.height / 2
  return {
    x: cx + (rect.x - cx) * zoom.scale + zoom.x,
    y: cy + (rect.y - cy) * zoom.scale + zoom.y,
    width: rect.width * zoom.scale,
    height: rect.height * zoom.scale,
  }
}

/**
 * How a box laid out at `content` size shows as `rect` with corners of `radius`: scaled to cover it and clipped to it,
 * so a thumbnail's crop opens up as it grows. For an element with `transform-origin: 0 0` at the view's start corner.
 */
export function coverStyle(content: MediaSize, rect: MediaRect, radius: number): { transform: string; clipPath: string } {
  const scale = Math.max(rect.width / Math.max(1, content.width), rect.height / Math.max(1, content.height))
  const round = (n: number) => Math.round(n * 1000) / 1000
  const x = rect.x + (rect.width - content.width * scale) / 2
  const y = rect.y + (rect.height - content.height * scale) / 2
  const cropX = round(Math.max(0, (content.width - rect.width / scale) / 2))
  const cropY = round(Math.max(0, (content.height - rect.height / scale) / 2))
  return {
    transform: `translate(${round(x)}px, ${round(y)}px) scale(${round(scale)})`,
    clipPath: cropX || cropY || radius ? `inset(${cropY}px ${cropX}px round ${round(radius / scale)}px)` : '',
  }
}

/** The pointers of `MediaViewer`'s stage: two pinch; one pans when zoomed, else swipes sideways or pulls; taps and the wheel. */
import { VelocityTracker } from '../physics/velocity'
import type { MediaZoom } from './media-viewer-model'

type Point = { x: number; y: number }

export type MediaGestureHandlers = {
  zoom: MediaZoom
  disabled: boolean
  /** Whether there is another item to swipe to. */
  swipes: boolean
  pinch: (start: MediaZoom, scale: number, at: Point, moved: Point) => void
  pan: (start: MediaZoom, dx: number, dy: number) => void
  swipe: (dx: number) => void
  swiped: (dx: number, velocity: number) => void
  pull: (dy: number) => void
  pulled: (dy: number, velocity: number) => void
  tap: () => void
  doubleTap: (at: Point) => void
  wheel: (factor: number, at: Point) => void
}

/** How long a tap waits for a second one. */
const DOUBLE_TAP_MS = 300

export function attachMediaGestures(element: HTMLElement, handlers: () => MediaGestureHandlers): () => void {
  const pointers = new Map<number, Point>()
  let start: Point = { x: 0, y: 0 }
  let zoom: MediaZoom = { scale: 1, x: 0, y: 0 }
  let mode: 'idle' | 'pending' | 'swipe' | 'pull' | 'pan' | 'pinch' | 'done' = 'idle'
  let pinch = { distance: 1, at: start }
  const x = new VelocityTracker()
  const y = new VelocityTracker()
  let lastTap: { time: number; at: Point } | null = null
  let tapTimer: ReturnType<typeof setTimeout> | undefined

  const local = (e: { clientX: number; clientY: number }): Point => {
    const box = element.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  const two = () => {
    const [a, b] = [...pointers.values()]
    return { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }
  // Buttons and players inside the media answer for themselves.
  const own = (target: EventTarget | null) => target instanceof Element && target.closest('button, a, input, [role=slider], [data-lab-media-own]') != null

  const down = (e: PointerEvent) => {
    if (e.button > 0 || own(e.target) || handlers().disabled) return
    pointers.set(e.pointerId, local(e))
    element.setPointerCapture?.(e.pointerId)
    zoom = handlers().zoom
    if (pointers.size === 1) {
      mode = 'pending'
      start = local(e)
      x.reset()
      y.reset()
      x.add(start.x, e.timeStamp)
      y.add(start.y, e.timeStamp)
    } else if (pointers.size === 2) {
      if (mode === 'swipe') handlers().swiped(0, 0)
      if (mode === 'pull') handlers().pulled(0, 0)
      mode = 'pinch'
      pinch = two()
    }
  }
  const move = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return
    const at = local(e)
    pointers.set(e.pointerId, at)
    const h = handlers()
    if (mode === 'pinch') {
      if (pointers.size < 2) return
      const now = two()
      h.pinch(zoom, now.distance / pinch.distance, pinch.at, { x: now.at.x - pinch.at.x, y: now.at.y - pinch.at.y })
      return
    }
    const dx = at.x - start.x
    const dy = at.y - start.y
    x.add(at.x, e.timeStamp)
    y.add(at.y, e.timeStamp)
    if (mode === 'pending') {
      if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 4 : 10)) return
      mode = zoom.scale > 1.01 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? (h.swipes ? 'swipe' : 'done') : 'pull'
    }
    if (mode === 'pan') h.pan(zoom, dx, dy)
    else if (mode === 'swipe') h.swipe(dx)
    else if (mode === 'pull') h.pull(dy)
  }
  const up = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    const h = handlers()
    const at = local(e)
    const cancelled = e.type !== 'pointerup'
    if (mode === 'swipe') h.swiped(cancelled ? 0 : at.x - start.x, cancelled ? 0 : x.velocity(e.timeStamp))
    else if (mode === 'pull') h.pulled(cancelled ? 0 : at.y - start.y, cancelled ? 0 : y.velocity(e.timeStamp))
    else if (mode === 'pending' && !cancelled) {
      clearTimeout(tapTimer)
      if (lastTap && e.timeStamp - lastTap.time < DOUBLE_TAP_MS && Math.hypot(at.x - lastTap.at.x, at.y - lastTap.at.y) < 40) {
        lastTap = null
        h.doubleTap(at)
      } else {
        lastTap = { time: e.timeStamp, at }
        tapTimer = setTimeout(() => handlers().tap(), DOUBLE_TAP_MS)
      }
    }
    // The finger left on the glass after a pinch does nothing until it lifts.
    mode = pointers.size > 0 ? 'done' : 'idle'
  }
  const wheel = (e: WheelEvent) => {
    e.preventDefault()
    if (handlers().disabled) return
    handlers().wheel(Math.exp(-e.deltaY / (e.ctrlKey ? 100 : 200)), local(e))
  }

  element.addEventListener('pointerdown', down)
  element.addEventListener('pointermove', move)
  element.addEventListener('pointerup', up)
  element.addEventListener('pointercancel', up)
  element.addEventListener('wheel', wheel, { passive: false })
  return () => {
    clearTimeout(tapTimer)
    element.removeEventListener('pointerdown', down)
    element.removeEventListener('pointermove', move)
    element.removeEventListener('pointerup', up)
    element.removeEventListener('pointercancel', up)
    element.removeEventListener('wheel', wheel)
  }
}

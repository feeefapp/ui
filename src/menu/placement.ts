/**
 * Pure placement rules shared with the Flutter twin (`flutter/lib/menu/placement.dart`). All
 * rects are physical, in one coordinate space (the viewport on the web).
 */

/** Where a menu that doesn't cover its trigger opens. `start`/`end` follow the reading direction. */
export type MenuSide = 'top' | 'bottom' | 'start' | 'end'

export type PlacementRect = { left: number; top: number; right: number; bottom: number }

/** Minimum distance between a floating panel and the edges of its bounds, in px. */
export const FLOAT_PADDING = 12

/**
 * A panel beside its trigger with less room than this on both sides (a phone with its keyboard up)
 * takes this much and slides over the trigger instead (`panelMinRoom` in Flutter).
 */
export const FLOAT_MIN_ROOM = 320

/** How far `rect` moves to be inside `bounds`. One bigger than `bounds` keeps its start. */
export function slideInside(rect: PlacementRect, bounds: PlacementRect): { x: number; y: number } {
  const slide = (start: number, end: number, min: number, max: number) =>
    Math.max(min - start, Math.min(0, max - end))
  return {
    x: slide(rect.left, rect.right, bounds.left, bounds.right),
    y: slide(rect.top, rect.bottom, bounds.top, bounds.bottom),
  }
}

/** The Radix (physical) side for a logical menu side. */
export function physicalMenuSide(side: MenuSide, rtl: boolean): 'top' | 'bottom' | 'left' | 'right' {
  if (side === 'start') return rtl ? 'right' : 'left'
  if (side === 'end') return rtl ? 'left' : 'right'
  return side
}

/**
 * A panel beside its trigger (Radix side `left`/`right`, start-aligned) that fits neither side is
 * never squeezed: it drops right below the trigger, lined up with the trigger's start edge and
 * shifted inside `bounds` (a submenu in a narrow window covers its parent menu under its row, like
 * iOS).
 * Returns the Radix `sideOffset` and `alignOffset` that put it there while Radix keeps `side`, or
 * null when one side has room for `width`. `bounds` is already inset by the collision padding.
 * The Flutter twin is the side fallback in `placeAnchoredPanel`.
 */
export function sidePanelFallback({
  trigger,
  bounds,
  width,
  gap,
  side,
  rtl,
}: {
  trigger: PlacementRect
  bounds: PlacementRect
  width: number
  gap: number
  side: 'left' | 'right'
  rtl: boolean
}): { sideOffset: number; alignOffset: number } | null {
  const right = bounds.right - Math.max(bounds.left, trigger.right + gap)
  const left = Math.min(bounds.right, trigger.left - gap) - bounds.left
  if (width <= Math.max(right, left, 0)) return null
  const start = rtl ? trigger.right - width : trigger.left
  const x = Math.min(Math.max(start, bounds.left), Math.max(bounds.left, bounds.right - width))
  return {
    sideOffset: side === 'right' ? x - trigger.right : trigger.left - (x + width),
    // Right under the row: Radix's sticky shift never moves a side panel past its trigger's edge.
    alignOffset: trigger.bottom - trigger.top,
  }
}

/**
 * Which edge of its trigger a menu lines up with (Radix `align`): a toolbar trigger lines up with
 * the edge on the side of its bounds it sits on, so the menu grows into the page; an in-content
 * trigger is centred on. `triggerCenter`, `boundsLeft` and `boundsRight` are physical x positions.
 */
export function menuAlign(
  toolbar: boolean,
  triggerCenter: number,
  boundsLeft: number,
  boundsRight: number,
  rtl = false
): 'start' | 'center' | 'end' {
  if (!toolbar) return 'center'
  const left = triggerCenter <= (boundsLeft + boundsRight) / 2
  return left !== rtl ? 'start' : 'end'
}

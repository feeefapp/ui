'use client'

import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '../utils'
import { GlassLayer } from '../glass/container'
import { SurfaceGlass } from '../glass/surface-glass'
import { useFloatingBoundary } from './boundary'
import { useKeepInView, visibleBounds } from './keep-in-view'
import { FLOAT_PADDING, menuAlign, physicalMenuSide, sidePanelFallback, type MenuSide } from './placement'
import './menu.css'

/** Minimum distance between a floating panel and the edges of its bounds, in px. */
export const MENU_COLLISION_PADDING = FLOAT_PADDING

export type MenuSurfaceProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Decorate the Radix content part (DropdownMenu, Select or Popover `Content`) instead of rendering a div. */
  asChild?: boolean
  /**
   * The menu covers the button that opened it (default). False opens it beside its trigger on `side`, `gap` away and lined up with the trigger's start edge: submenus, or a
   * sidebar rail item's menu.
   */
  cover?: boolean
  /**
   * Where the menu opens when `cover` is false (logical: `end` is right in LTR). Radix flips it when
   * there is no room; a menu beside its trigger that fits neither side drops below the trigger
   * instead of being squeezed. Submenus always open toward the inline end (Radix `SubContent`).
   */
  side?: MenuSide
  /** Distance from the trigger when `cover` is false, in px. */
  gap?: number
  /** Stays above the rows while they scroll: a `MenuSearch`. */
  top?: React.ReactNode
}

/**
 * The kit's menu: rows on one glass shape in the thick menu material (`SurfaceGlass`). It covers its
 * trigger, lines up with the trigger's edge in toolbars and centres on it elsewhere, slides to stay
 * inside the nearest `FloatingBoundary` and the visible screen (above the on-screen keyboard), and fades in and out in place. With `asChild` it
 * decorates a Radix content part: Radix keeps focus, keyboard and dismissal; the surface supplies
 * placement defaults (`sideOffset`, `align`, `collisionBoundary`, `collisionPadding`) that the
 * content's own props override. A submenu (opened from a menu row) appears and goes at once, like
 * macOS submenus.
 */
export const MenuSurface = React.forwardRef<HTMLDivElement, MenuSurfaceProps>(
  ({ asChild = false, cover = true, side = 'bottom', gap = 4, top, className, children, ...props }, ref) => {
    const boundary = useFloatingBoundary()
    const node = React.useRef<HTMLElement | null>(null)
    // Radix Select first renders its content into a detached fragment: the menu runs on whichever
    // element is current.
    const [element, setElement] = React.useState<HTMLElement | null>(null)
    const [placement, setPlacement] = React.useState<{
      offset: number
      alignOffset: number
      align: 'start' | 'center' | 'end'
      side: 'top' | 'bottom' | 'left' | 'right'
      boundary: Element | null
      submenu: boolean
    } | null>(null)

    const setNode = React.useCallback(
      (element: HTMLElement | null) => {
        node.current = element
        setElement(element)
        if (typeof ref === 'function') ref(element as HTMLDivElement | null)
        else if (ref) ref.current = element as HTMLDivElement | null
      },
      [ref]
    )

    React.useLayoutEffect(() => {
      if (!asChild || !node.current) return
      const trigger = findTrigger(node.current)
      const submenu = isSubmenuTrigger(trigger)
      const bounds = (boundary ?? trigger?.closest('[data-lab-boundary]') ?? null) as HTMLElement | null
      const rtl = getComputedStyle(node.current).direction === 'rtl'
      const area = visibleBounds(bounds)
      let align: 'start' | 'center' | 'end' = cover ? 'center' : 'start'
      // Radix forces a submenu (opened from a menu row) toward the inline end.
      const physical = physicalMenuSide(submenu ? 'end' : side, rtl)
      let offset = cover && trigger ? -trigger.offsetHeight : gap
      let alignOffset = 0
      if (trigger) {
        const rect = trigger.getBoundingClientRect()
        if (cover) {
          align = menuAlign(isToolbarTrigger(trigger), rect.left + rect.width / 2, area.left, area.right, rtl)
        } else if (physical === 'left' || physical === 'right') {
          const fallback = sidePanelFallback({
            trigger: rect,
            bounds: area,
            // Its natural width before Radix sizes it (at least the menu's minimum).
            width: Math.min(node.current.offsetWidth, area.right - area.left),
            gap,
            side: physical,
            rtl,
          })
          if (fallback) {
            offset = fallback.sideOffset
            alignOffset = fallback.alignOffset
          }
        }
      }
      setPlacement({ offset, alignOffset, align, side: physical, boundary: bounds, submenu })
    }, [asChild, boundary, cover, side, gap, element])

    const child = asChild
      ? (React.Children.only(children) as React.ReactElement<{
          children?: React.ReactNode
          collisionBoundary?: unknown
        }>)
      : null
    const own = child?.props.collisionBoundary
    useKeepInView(element, own instanceof Element ? own : placement?.boundary, cover)

    React.useEffect(() => (asChild && element ? ignoreOpeningRelease(element) : undefined), [asChild, element])

    const content = (inner: React.ReactNode) => (
      <>
        <SurfaceGlass />
        <GlassLayer>
          {top != null && <div className="lab-menu__top">{top}</div>}
          <div className="lab-menu__body">{inner}</div>
        </GlassLayer>
      </>
    )

    if (!child)
      return (
        <div {...props} ref={setNode} className={cn('lab-menu', className)}>
          {content(children)}
        </div>
      )

    const radix = {
      sideOffset: placement?.offset ?? 0,
      align: placement?.align ?? (cover ? 'center' : 'start'),
      // One that covers its trigger slides (`useKeepInView`): flipping would jump as a keyboard rises.
      ...(cover ? { avoidCollisions: false } : { side: placement?.side ?? physicalMenuSide(side, false), alignOffset: placement?.alignOffset ?? 0 }),
      collisionPadding: MENU_COLLISION_PADDING,
      collisionBoundary: placement?.boundary ?? undefined,
    }
    return (
      <Slot {...radix} {...props} ref={setNode} className={cn('lab-menu', !placement?.submenu && 'lab-float', className)}>
        {React.cloneElement(child, undefined, content(child.props.children))}
      </Slot>
    )
  }
)
MenuSurface.displayName = 'MenuSurface'

/** The element that opened `content`: Radix marks it with `aria-controls` while open. */
function findTrigger(content: HTMLElement) {
  if (!content.id) return null
  return content.ownerDocument.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(content.id)}"]`)
}

/** A Radix submenu trigger: a menu row that opens a menu. */
function isSubmenuTrigger(trigger: HTMLElement | null) {
  return trigger?.getAttribute('role') === 'menuitem' && trigger.hasAttribute('aria-haspopup')
}

function isToolbarTrigger(trigger: HTMLElement) {
  return !!trigger.closest(
    '[role="toolbar"], .lab-toolbar-group, .lab-glass-group, .lab-actions-bar, .lab-dock, .lab-scaffold-app-bar'
  )
}

/**
 * The menu opens over its own trigger, so the release of the press that opened it lands on a row
 * (under a finger its click too), and Radix would run that row. Only a press inside the menu, or a
 * pointer that travelled to another row before its release, selects. Returns the cleanup.
 */
function ignoreOpeningRelease(content: HTMLElement) {
  let pressedInside = false
  let travel = 0
  let last: { x: number; y: number } | null = null
  const onDown = (event: PointerEvent) => {
    pressedInside = content.contains(event.target as Node)
  }
  const onMove = (event: PointerEvent) => {
    if (last) travel += Math.hypot(event.clientX - last.x, event.clientY - last.y)
    last = { x: event.clientX, y: event.clientY }
  }
  const onUp = (event: PointerEvent) => {
    if (!pressedInside && travel < 8) event.stopPropagation()
  }
  const onClick = (event: MouseEvent) => {
    // `detail` is 0 for a key or a script, which press nothing.
    if (pressedInside || !event.detail) return
    event.preventDefault()
    event.stopPropagation()
  }
  const doc = content.ownerDocument
  doc.addEventListener('pointerdown', onDown, true)
  content.addEventListener('click', onClick, true)
  content.addEventListener('pointerup', onUp, true)
  doc.addEventListener('pointermove', onMove, true)
  return () => {
    doc.removeEventListener('pointerdown', onDown, true)
    content.removeEventListener('click', onClick, true)
    content.removeEventListener('pointerup', onUp, true)
    doc.removeEventListener('pointermove', onMove, true)
  }
}

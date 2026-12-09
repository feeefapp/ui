'use client'

import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '../utils'
import { motionOf, onAnimationFrame } from '../physics/motion-value'
import { GlassContainer, GlassLayer } from '../glass/container'
import { GLASS_INSTANT_ATTRIBUTE, sameRect } from '../glass/transitions'
import { GlassContext } from '../glass/context'
import { useGlassMember } from '../glass/member'
import { useFloatingBoundary } from './boundary'
import {
  menuAlign,
  menuCloseFrame,
  menuFadeIn,
  menuFadeOut,
  menuMorphOrigin,
  menuOpenFrame,
  morphCarry,
  triggerWidthOf,
  type MenuMorphFrame,
  type MenuMorphSetup,
  type MorphCarry,
  type MorphRect,
} from './morph-model'
import { physicalMenuSide, sidePanelFallback, type MenuSide } from './placement'
import './menu.css'

/** Minimum distance between a floating panel and the edges of its bounds, in px. */
export const MENU_COLLISION_PADDING = 12

export type MenuSurfaceProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Decorate the Radix content part (DropdownMenu, Select or Popover `Content`) instead of rendering a div. */
  asChild?: boolean
  /**
   * The menu covers the button that opened it and grows out of it (default). False opens it beside
   * its trigger on `side`, `gap` away and lined up with the trigger's start edge: submenus, or a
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
 * The platter: the menu's one glass shape, a GlassContainer bubble that follows this element
 * exactly while the morph moves it (`runMenu`). `measure` is filled with the container's
 * re-measure, which the morph calls on every frame it moves the platter.
 */
const MenuPlatter = React.forwardRef<HTMLDivElement, { ready: boolean; measure: React.MutableRefObject<(() => void) | null> }>(
  function MenuPlatter({ ready, measure }, ref) {
    const element = React.useRef<HTMLDivElement | null>(null)
    const registry = React.useContext(GlassContext)
    const glass = useGlassMember(element, undefined, { motion: 'follow', enabled: ready })
    measure.current = registry ? () => registry.requestMeasure() : null
    return (
      <div
        ref={(node) => {
          element.current = node
          if (typeof ref === 'function') ref(node)
          else if (ref) ref.current = node
        }}
        className="lab-menu__platter"
        aria-hidden="true"
        data-glass-member={glass ? '' : undefined}
      />
    )
  }
)

/**
 * The kit's menu: one glass shape, painted by a GlassContainer in the thick menu material (the
 * container's hairline, pointer-following rim light and lens included), growing out of the button
 * that opened it and collapsing back into it as one teardrop (`menuOpenFrame` / `menuCloseFrame`,
 * the liquid_glass_widgets port in morph-model.ts), its rows laid out at rest, scaled, faded and
 * blurred with the glass, and the button fading out under it and catching it on the way back. It
 * covers its trigger, lines up with the trigger's edge in toolbars and centres on it elsewhere, and
 * stays inside the nearest `FloatingBoundary` (else the window). With `asChild` it decorates a
 * Radix content part: Radix keeps focus, keyboard and dismissal; the surface supplies placement
 * defaults (`sideOffset`, `align`, `collisionBoundary`, `collisionPadding`) that the content's own
 * props override. Reduced motion shows the glass in place and crossfades the rows; reduced
 * transparency, more contrast and `glass: 'solid'` paint it opaque. A submenu (opened from a menu
 * row) has no flight: it appears beside its row and goes at once, like macOS submenus.
 */
export const MenuSurface = React.forwardRef<HTMLDivElement, MenuSurfaceProps>(
  ({ asChild = false, cover = true, side = 'bottom', gap = 4, top, className, children, ...props }, ref) => {
    const boundary = useFloatingBoundary()
    const node = React.useRef<HTMLElement | null>(null)
    const platter = React.useRef<HTMLDivElement | null>(null)
    const bubble = React.useRef<HTMLDivElement | null>(null)
    const sheet = React.useRef<HTMLDivElement | null>(null)
    const measure = React.useRef<(() => void) | null>(null)
    const placed = React.useRef(false)
    // Radix Select first renders its content into a detached fragment: the menu runs on whichever
    // element is current.
    const [element, setElement] = React.useState<HTMLElement | null>(null)
    const [ready, setReady] = React.useState(!asChild)
    // Opened from a menu row: no flight, it appears beside its row and goes at once (macOS).
    const [submenu, setSubmenu] = React.useState(false)
    const [placement, setPlacement] = React.useState<{
      offset: number
      alignOffset: number
      align: 'start' | 'center' | 'end'
      side: 'top' | 'bottom' | 'left' | 'right'
      boundary: Element | null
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
      const sub = isSubmenuTrigger(trigger)
      setSubmenu(sub)
      const bounds = (boundary ?? trigger?.closest('[data-lab-boundary]') ?? null) as HTMLElement | null
      const rtl = getComputedStyle(node.current).direction === 'rtl'
      const area = bounds?.getBoundingClientRect() ?? {
        left: 0,
        top: 0,
        right: window.innerWidth,
        bottom: window.innerHeight,
      }
      let align: 'start' | 'center' | 'end' = cover ? 'center' : 'start'
      // Radix forces a submenu (opened from a menu row) toward the inline end.
      const physical = physicalMenuSide(isSubmenuTrigger(trigger) ? 'end' : side, rtl)
      let offset = cover && trigger ? -trigger.offsetHeight : gap
      let alignOffset = 0
      if (trigger) {
        const rect = trigger.getBoundingClientRect()
        if (cover) {
          align = menuAlign(isToolbarTrigger(trigger), rect.left + rect.width / 2, area.left, area.right, rtl)
        } else if (physical === 'left' || physical === 'right') {
          const pad = MENU_COLLISION_PADDING
          const fallback = sidePanelFallback({
            trigger: rect,
            bounds: {
              left: area.left + pad,
              top: area.top + pad,
              right: area.right - pad,
              bottom: area.bottom - pad,
            },
            // Its natural width before Radix sizes it (at least the menu's minimum).
            width: Math.min(node.current.offsetWidth, area.right - area.left - 2 * pad),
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
      setPlacement({ offset, alignOffset, align, side: physical, boundary: bounds })
    }, [asChild, boundary, cover, side, gap, element])
    React.useLayoutEffect(() => {
      placed.current = !!placement
    }, [placement])

    React.useLayoutEffect(() => {
      if (!asChild || !element?.isConnected || !platter.current || !bubble.current || !sheet.current) return
      const parts = { platter: platter.current, bubble: bubble.current, sheet: sheet.current }
      return runMenu(element, parts, cover, () => placed.current, () => setReady(true), () => measure.current?.())
    }, [asChild, cover, element])

    const content = (inner: React.ReactNode) => (
      <GlassContainer className="lab-menu__glass" material="menu" interactive={false} adaptive={false}>
        <MenuPlatter ref={platter} ready={ready} measure={measure} />
        <div className="lab-menu__bubble" ref={bubble}>
          <div className="lab-menu__sheet" ref={sheet}>
            <GlassLayer>
              {top != null && <div className="lab-menu__top">{top}</div>}
              <div className="lab-menu__body">{inner}</div>
            </GlassLayer>
          </div>
        </div>
      </GlassContainer>
    )

    if (!asChild)
      return (
        <div {...props} ref={setNode} className={cn('lab-menu', className)} data-lab-menu-phase="open">
          {content(children)}
        </div>
      )

    const child = React.Children.only(children) as React.ReactElement<{ children?: React.ReactNode }>
    const radix = {
      sideOffset: placement?.offset ?? 0,
      align: placement?.align ?? (cover ? 'center' : 'start'),
      ...(cover ? {} : { side: placement?.side ?? physicalMenuSide(side, false), alignOffset: placement?.alignOffset ?? 0 }),
      collisionPadding: MENU_COLLISION_PADDING,
      collisionBoundary: placement?.boundary ?? undefined,
    }
    return (
      <Slot
        {...radix}
        {...props}
        ref={setNode}
        className={cn('lab-menu', className)}
        data-lab-menu-phase="pending"
        data-lab-submenu={submenu ? '' : undefined}
        {...{ [GLASS_INSTANT_ATTRIBUTE]: submenu ? '' : undefined }}
      >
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


/** The parts of a menu the morph moves. */
type MenuParts = {
  /** The glass shape (a GlassContainer bubble following this element). */
  platter: HTMLElement
  /** The rows' box at rest, clipped to the platter while it morphs. */
  bubble: HTMLElement
  /** The rows, scaled, faded and blurred with the platter. */
  sheet: HTMLElement
}

/**
 * Plays one menu: waits for Radix to place it, then grows its platter out of the trigger
 * (`menuOpenFrame`), and when Radix marks it closed (`data-state="closed"`, or the kit's
 * `data-closing` for Select) collapses it back into the trigger (`menuCloseFrame`), the trigger
 * catching it; a menu reopened or closed mid-flight turns around from the frame on screen.
 * `measure` asks the glass to re-measure the platter. Returns the cleanup.
 */
function runMenu(
  content: HTMLElement,
  { platter, bubble, sheet }: MenuParts,
  cover: boolean,
  placed: () => boolean,
  start: () => void,
  measure: () => void
) {
  let trigger = findTrigger(content)
  // A field (a select's frame: its outline, hint and icons) is what the menu covers: it grows out of
  // the whole frame and the whole frame hides under it, not just the control inside.
  const frameOf = (element: HTMLElement | null) =>
    (cover ? element?.closest<HTMLElement>('.lab-text-field-shell') : null) ?? element
  let host = frameOf(trigger)
  // A submenu animates nothing: it appears beside its row and goes at once.
  const motion = isSubmenuTrigger(trigger) ? 'none' : motionOf()
  const lightTier = document.documentElement.getAttribute('data-lab-performance') === 'light'
  // The light tier's glass takes every change at once and can't morph: the rows crossfade.
  const reduced = motion !== 'full' || lightTier
  const saved = { opacity: host?.style.opacity ?? '', transform: host?.style.transform ?? '' }

  let phase: 'pending' | 'opening' | 'open' | 'closing' | 'closed' = 'pending'
  let started = 0
  let waited = 0
  let setup: MenuMorphSetup | null = null
  let glassTrigger = false
  let shown: MenuMorphFrame | null = null
  let openStart = 0
  let closeStart = 1
  let widthFrom = 1
  let carry: MorphCarry | undefined
  let fadeFrom = 0
  let placedAt: MorphRect | null = null

  /** The trigger's box at rest, in viewport px (it may be mid-recoil: its transform is undone). */
  const triggerRect = (element: HTMLElement): MorphRect => {
    const box = element.getBoundingClientRect()
    const sx = element.offsetWidth ? box.width / element.offsetWidth : 1
    const width = element.offsetWidth * (sx || 1)
    const height = element.offsetHeight * (sx || 1)
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    return { x: cx - width / 2, y: cy - height / 2, width, height }
  }
  const measureSetup = (): MenuMorphSetup | null => {
    if (!host) return null
    const box = bubble.getBoundingClientRect()
    if (!box.width || !box.height) return null
    const radius = Number.parseFloat(getComputedStyle(bubble).borderTopLeftRadius) || 0
    const scale = bubble.offsetWidth ? box.width / bubble.offsetWidth : 1
    const resting = { x: box.left, y: box.top, width: box.width, height: box.height }
    if (host === trigger) return { trigger: triggerRect(host), resting, radius: radius * scale }
    const frame = triggerRect(host)
    const fieldRadius = Number.parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0
    return { trigger: frame, resting, radius: radius * scale, fieldRadius: Math.min(fieldRadius * scale, frame.height / 2) }
  }

  /** The rows scale about the trigger's side of the menu. */
  const placeOrigin = (at: MenuMorphSetup | null) => {
    sheet.style.transformOrigin = at
      ? (({ x, y }) => `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`)(menuMorphOrigin(at))
      : ''
  }

  const paintTrigger = (frame: MenuMorphFrame['trigger'] | null) => {
    if (!host || !cover) return
    if (!frame) {
      host.style.opacity = saved.opacity
      host.style.transform = saved.transform
      return
    }
    host.style.opacity = frame.opacity >= 0.999 ? saved.opacity : String(frame.opacity)
    const moved = Math.abs(frame.x) > 0.01 || Math.abs(frame.y) > 0.01
    const scaled = Math.abs(frame.scaleX - 1) > 1e-4 || Math.abs(frame.scaleY - 1) > 1e-4
    host.style.transform =
      moved || scaled
        ? `${saved.transform} translate(${frame.x.toFixed(2)}px, ${frame.y.toFixed(2)}px) scale(${frame.scaleX.toFixed(4)}, ${frame.scaleY.toFixed(4)})`.trim()
        : saved.transform
  }

  const paintRows = (opacity: number, blur: number, scale: number) => {
    sheet.style.opacity = opacity >= 0.999 ? '' : String(Math.max(0, opacity))
    // The light effects tier only fades the rows: a blur draws them offscreen on every frame.
    sheet.style.filter = blur > 0.05 && !lightTier ? `blur(${blur.toFixed(2)}px)` : ''
    sheet.style.scale = Math.abs(scale - 1) < 1e-4 ? '' : scale.toFixed(4)
  }

  /** Puts the platter (viewport px) in the menu's own pixels and clips the rows to it. */
  const paintPlatter = (rect: (MorphRect & { radius: number }) | null) => {
    if (!rect) {
      platter.setAttribute('data-glass-hidden', '')
      bubble.style.clipPath = 'inset(50%)'
      measure()
      return
    }
    platter.removeAttribute('data-glass-hidden')
    const box = bubble.getBoundingClientRect()
    const scale = bubble.offsetWidth ? box.width / bubble.offsetWidth : 1
    const x = (rect.x - box.left) / scale
    const y = (rect.y - box.top) / scale
    const width = rect.width / scale
    const height = rect.height / scale
    const radius = rect.radius / scale
    const style = platter.style
    style.left = `${(bubble.offsetLeft + x).toFixed(2)}px`
    style.top = `${(bubble.offsetTop + y).toFixed(2)}px`
    style.width = `${width.toFixed(2)}px`
    style.height = `${height.toFixed(2)}px`
    style.borderRadius = `${radius.toFixed(2)}px`
    const right = bubble.offsetWidth - x - width
    const bottom = bubble.offsetHeight - y - height
    bubble.style.clipPath = `inset(${y.toFixed(2)}px ${right.toFixed(2)}px ${bottom.toFixed(2)}px ${x.toFixed(2)}px round ${radius.toFixed(2)}px)`
    measure()
  }
  /** The platter back on the rows' box, unclipped. */
  const rest = () => {
    for (const name of ['left', 'top', 'width', 'height', 'borderRadius'] as const) platter.style[name] = ''
    platter.removeAttribute('data-glass-hidden')
    bubble.style.clipPath = ''
    measure()
  }

  const paint = (frame: MenuMorphFrame) => {
    shown = frame
    paintPlatter(frame.platter)
    paintRows(frame.contentOpacity, frame.contentBlur, frame.contentScale)
    paintTrigger(frame.trigger)
  }

  // Invisible (but focusable) until Radix has placed it.
  paintRows(0, 0, 1)

  const isClosing = () => content.getAttribute('data-state') === 'closed' || content.hasAttribute('data-closing')

  let stop: (() => void) | null = null
  const tick = (now: number) => {
    if (!content.isConnected) return finish()
    if (phase === 'pending') {
      const wrapper = content.parentElement
      const positioned = !wrapper?.style.transform.includes('-200%')
      waited++
      // Placed, and where it was on the last frame: Radix's first pass may still flip or resize it.
      const box = bubble.getBoundingClientRect()
      const at = { x: box.left, y: box.top, width: box.width, height: box.height }
      const still = placedAt !== null && sameRect(at, placedAt)
      placedAt = at
      if (waited < 30 && (!positioned || !placed() || !still)) return
      trigger = trigger ?? findTrigger(content)
      host = host ?? frameOf(trigger)
      glassTrigger = !!trigger?.closest('[data-glass-member]')
      setup = reduced ? null : measureSetup()
      placeOrigin(setup)
      content.setAttribute('data-lab-menu-phase', 'opening')
      phase = 'opening'
      started = now
      start()
    }
    const elapsed = (now - started) / 1000
    if (phase === 'opening') {
      if (isClosing()) return beginClose(now)
      if (!setup) {
        const fade = menuFadeIn(elapsed, motion)
        paintRows(fadeFrom + (1 - fadeFrom) * fade.opacity, 0, 1)
        if (cover && trigger) paintTrigger({ opacity: 0, x: 0, y: 0, scaleX: 1, scaleY: 1 })
        if (fade.settled) settleOpen()
        return
      }
      // Radix may still move or resize it (a searchable menu flipping side once its available height
      // is known, rows arriving late): the glass heads for where the menu is now.
      const fresh = measureSetup()
      if (fresh && !sameRect(fresh.resting, setup.resting)) {
        setup = { ...setup, resting: fresh.resting, radius: fresh.radius }
        placeOrigin(setup)
      }
      const frame = menuOpenFrame(setup, elapsed, { openStart, glassTrigger, triggerWidthFrom: widthFrom, carry })
      paint(frame)
      if (frame.settled) settleOpen()
      return
    }
    if (phase === 'closing') {
      if (!isClosing()) return beginOpen(now)
      if (!setup) {
        const fade = menuFadeOut(elapsed, fadeFrom, motion)
        paintRows(fade.opacity, 0, 1)
        if (fade.settled) {
          paintPlatter(null)
          paintTrigger(null)
          phase = 'closed'
          stopLoop()
        }
        return
      }
      const frame = menuCloseFrame(setup, elapsed, { closeStart, triggerWidthFrom: widthFrom, carry })
      paint(frame)
      if (frame.settled) {
        paintTrigger(null)
        phase = 'closed'
        stopLoop()
      }
    }
  }

  const settleOpen = () => {
    phase = 'open'
    content.setAttribute('data-lab-menu-phase', 'open')
    paintRows(1, 0, 1)
    rest()
    stopLoop()
  }

  const beginClose = (now: number) => {
    if (phase === 'closing' || phase === 'closed') return
    if (phase === 'pending') {
      paintTrigger(null)
      phase = 'closed'
      return
    }
    if (setup) {
      // The menu may have changed size while open (a search filtering its rows).
      setup = measureSetup() ?? setup
      closeStart = Math.min(1, Math.max(0, shown && phase === 'opening' ? shown.value : 1))
      widthFrom = shown && trigger ? triggerWidthOf(shown, setup.trigger) : 0
      if (phase === 'open') widthFrom = 0
      const first = menuCloseFrame(setup, 0, { closeStart, triggerWidthFrom: widthFrom })
      carry = shown && phase === 'opening' ? morphCarry(shown, first) : undefined
    } else fadeFrom = Number.parseFloat(sheet.style.opacity || '1')
    phase = 'closing'
    content.setAttribute('data-lab-menu-phase', 'closing')
    started = now
    startLoop()
  }

  /** Reopened while it was closing: it turns around from the frame on screen. */
  const beginOpen = (now: number) => {
    if (setup && shown) {
      openStart = Math.max(0, Math.min(1, shown.value))
      widthFrom = trigger ? triggerWidthOf(shown, setup.trigger) : 1
      const first = menuOpenFrame(setup, 0, { openStart, glassTrigger, triggerWidthFrom: widthFrom })
      carry = morphCarry(shown, first)
      if (!shown.platter) openStart = 0
    } else {
      fadeFrom = Number.parseFloat(sheet.style.opacity || '0')
      rest()
    }
    phase = 'opening'
    content.setAttribute('data-lab-menu-phase', 'opening')
    started = now
    startLoop()
  }

  const startLoop = () => {
    if (!stop) stop = onAnimationFrame(tick)
  }
  const stopLoop = () => {
    stop?.()
    stop = null
  }
  // The menu opens over its own trigger, so the release of the press that opened it lands on a
  // row; Radix would run that row (press-drag-release). Only a release after a press inside the
  // menu, or after the pointer travelled to another row, selects.
  let pressedInside = false
  let travel = 0
  let last: { x: number; y: number } | null = null
  const onDown = () => {
    pressedInside = true
  }
  const onMove = (event: PointerEvent) => {
    if (last) travel += Math.hypot(event.clientX - last.x, event.clientY - last.y)
    last = { x: event.clientX, y: event.clientY }
  }
  const onUp = (event: PointerEvent) => {
    if (!pressedInside && travel < 8) event.stopPropagation()
    pressedInside = false
  }
  const doc = content.ownerDocument
  content.addEventListener('pointerdown', onDown, true)
  content.addEventListener('pointerup', onUp, true)
  doc.addEventListener('pointermove', onMove, true)

  const observer = new MutationObserver(() => {
    if (isClosing()) beginClose(performance.now())
    else if (phase === 'closing' || phase === 'closed') beginOpen(performance.now())
  })
  observer.observe(content, { attributes: true, attributeFilter: ['data-state', 'data-closing'] })

  const finish = () => {
    stopLoop()
    observer.disconnect()
    content.removeEventListener('pointerdown', onDown, true)
    content.removeEventListener('pointerup', onUp, true)
    doc.removeEventListener('pointermove', onMove, true)
    paintTrigger(null)
  }
  startLoop()
  return finish
}

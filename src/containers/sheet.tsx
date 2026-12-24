'use client'

import * as React from 'react'
import { useI18n } from '../i18n'
import { PresentationHost, usePresented } from '../presentation/host'
import type { InPlacePresentation } from '../presentation/in-place-host'
import { PresentationCloseSlot, PresentationHeader, usePresentationCloseSlot } from '../presentation/header'
import { PresentationBody } from '../presentation/body'
import { ScrollAreaPrimary, type ScrollClaim } from '../scroll/scroll-area'
import type { PresentationChromeProps } from '../presentation/modal'
import { attachPan, canChildPan } from '../physics/gesture'
import { MotionValue, motionOf, prefersReducedMotion } from '../physics/motion-value'
import { motionFade } from '../theme-config'
import { SPRINGS, projectMomentum, rubberBand, type Spring } from '../physics/spring'
import {
  detentHeight,
  detentHeights,
  dragHeight,
  flingStep,
  focusRaise,
  freeTarget,
  nearestDetent,
  releaseTarget,
  sheetDim,
  sheetFrame,
  sheetMorphFrame,
  sheetPull,
  sheetPullBack,
  sheetRecede,
  sheetScrollStep,
  wheelDismisses,
  wheelHeight,
  wheelTarget,
  sheetShortHost,
  type SheetDetent,
  type SheetFrame,
  type SheetRect,
} from './sheet-model'
import { cn } from '../utils'
import { GLASS_INSTANT_ATTRIBUTE, settleGlass } from '../glass/transitions'
import { POP_MOTION } from '../presentation/motion'
import { SheetPane, useHostWidth } from './sheet-pane'
import '../presentation/presentation.css'
import './sheet.css'

export type { SheetDetent } from './sheet-model'

export type SheetProps = PresentationChromeProps & {
  /** Shows the sheet. It animates in and out; keep it mounted and toggle this. */
  open: boolean
  /** Called with `false` when the person dismisses it (drag down, scrim, Escape, close bubble), never with `true`. */
  onOpenChange: (open: boolean) => void
  /** Sheet content; it scrolls inside the sheet under the floating header and dock. */
  children: React.ReactNode
  /**
   * The content brings its own scroll view (the twin of Flutter's `Sheet.builder`): it fills the
   * sheet instead of scrolling in the sheet's body, and the outermost scroller in it (a
   * `ScrollArea`, or an element passed to `useScrollAreaPrimary`) takes the sheet's scroll, so a
   * drag over it grows the sheet to its highest detent before it scrolls, and scrolls back to the top
   * before it shrinks it. Laid out at the live height between the detents, so what floats over its bottom (a reply
   * box) stays put while the top edge moves. A `fit` detent then takes all the room.
   */
  ownScroll?: boolean
  /**
   * With `ownScroll`: the content fills the whole sheet and runs under the floating header and dock,
   * instead of starting below them. Its outermost `ScrollArea` (a `MessageList` has one) reserves
   * them, and `contentPadding` is not used.
   */
  bleed?: boolean
  /**
   * Heights the sheet rests at, in any order. Default `['large']`. `peek` is just the header (a
   * search field, like Maps), so a sheet with `['peek', 'medium', 'large']` lives on the page.
   */
  detents?: readonly SheetDetent[]
  /** Controlled detent. Pair with `onDetentChange`. */
  detent?: SheetDetent
  /** Detent to open at when uncontrolled. Default: the first in `detents`. */
  defaultDetent?: SheetDetent
  /** Called when the person drags, taps the grabber, focuses a field or taps the dimmed page. */
  onDetentChange?: (detent: SheetDetent) => void
  /**
   * `true` (default): a released sheet snaps to the detent its flick projects to. `false`: it rests
   * wherever it is let go (after the flick's momentum), anywhere between its lowest and highest
   * detents, like Flutter's DraggableScrollableSheet without snapping.
   */
  snap?: boolean
  /** Whether dragging down, the scrim and Escape close it. Default true. The close bubble always does. */
  dismissible?: boolean
  /** Shows the grabber. Default: when there is more than one detent. */
  grabber?: boolean
  /**
   * `true` (default) dims and blocks the page. `false` leaves the page usable behind the sheet at
   * every height, with no scrim and no Escape dismissal (a `pane` still closes on Escape while focus
   * is inside it).
   */
  modal?: boolean
  /**
   * The page stays usable (no dim) while the sheet rests at or below this detent, and dims as it
   * rises past it, like iOS `presentationBackgroundInteraction(.enabled(upThrough:))`: a map with
   * its results sheet. Tapping the dimmed page brings the sheet back down to it.
   */
  backgroundInteraction?: SheetDetent
  /**
   * Whether a phone sheet with a partial detent floats: inset from the edges on glass, reaching
   * the edges and turning opaque as it rises to full height (iOS 26). Default: true when a detent
   * is below `large`. A sheet with only full-height detents is always attached and opaque.
   */
  floating?: boolean
  /**
   * The control that opened the sheet. The sheet grows out of it and returns into it when it
   * closes (unless it is dragged away), and the control hides meanwhile, like an iOS 26 toolbar
   * button morphing into its sheet.
   */
  source?: React.RefObject<HTMLElement | null>
  /**
   * The detent a text field focused inside raises the sheet to. Default: from `peek`, the highest
   * detent (typing in a Maps search bar opens the sheet); otherwise it stays. `null` never raises.
   */
  focusDetent?: SheetDetent | null
  /**
   * What the sheet becomes on wide screens: a centered `dialog` (default), still a bottom `sheet`,
   * a floating glass `card` at the leading edge with the same detents (iPad Maps), or a `pane`: an
   * inspector beside the page, a full-height opaque panel sliding in from `paneSide` with the close
   * bubble floating beside it. Use `pane` for the details of the thing the page is about; with it
   * the phone sheet fits its content by default (`detents` `['fit']`) and pads 16 (a card's
   * inside), and `useSheet()` is null in the wide panel.
   */
  regular?: 'dialog' | 'sheet' | 'card' | 'pane'
  /** Width in px from which the sheet is “regular” (wide). Default 720. */
  regularBreakpoint?: number
  /** Width of the `card` presentation in px. Default 380. */
  cardWidth?: number
  /** Width of the `pane` presentation in px. Default 420, at most 60% of the window. */
  paneWidth?: number
  /** The side the `pane` presentation slides in from: `end` (default; the right in LTR) or `start`. */
  paneSide?: 'end' | 'start'
  /** Renders inside this element (absolutely positioned) instead of the top layer: for embedded previews. */
  container?: HTMLElement | null
  /** On phones, let the page behind recede (scale back) as a large modal sheet rises. Default true. */
  recede?: boolean
  /** Content padding in px. Default: the shell gap G (list sections bring their own inset); 16 with `regular: 'pane'`. */
  contentPadding?: number
  /** Focused when the sheet opens. Default: the sheet itself. */
  initialFocusRef?: React.RefObject<HTMLElement | null>
  /** Focused after it closes, when the control that opened it may be gone. */
  returnFocusRef?: React.RefObject<HTMLElement | null>
  /** Class name of the sheet panel. */
  className?: string
}

/** What content inside a sheet can read: where it rests and how far it is expanded. */
export type SheetState = {
  /** The detent the sheet rests at (it changes when a drag or a tap settles). */
  detent: SheetDetent
  /** 0 at the lowest partial height … 1 at full height, every frame (subscribe to paint with it). */
  expansion: MotionValue
  /** The visible height in px, every frame (a free sheet rests between detents). */
  height: MotionValue
  /** Moves the sheet to another of its detents. */
  setDetent: (detent: SheetDetent) => void
  /** How the sheet is presented right now. */
  presentation: 'sheet' | 'card' | 'dialog'
}

const SheetContext = React.createContext<SheetState | null>(null)

/**
 * The sheet this component is inside, or null: its resting detent, its live expansion and a way
 * to move it. Use it to show more at higher detents (Maps shows only its search bar at `peek`).
 */
export function useSheet() {
  return React.useContext(SheetContext)
}

const DEFAULT_DETENTS: readonly SheetDetent[] = ['large']
const PANE_DETENTS: readonly SheetDetent[] = ['fit']
/** The sheet growing out of its source, and flying back into it. */
const MORPH_OPEN: Spring = { duration: 0.46, bounce: 0.16 }
const MORPH_CLOSE: Spring = { duration: 0.36, bounce: 0.08 }

/**
 * A sheet that rises from the bottom, like iOS 26/27: it rests at detents (just its header, half,
 * full, fit or custom heights), follows the finger, snaps where a flick projects and closes when
 * flicked down. Below full height it floats inset from the edges on glass; rising, it reaches the
 * edges and turns opaque in one continuous motion. It can grow out of the button that opened it,
 * leave the page usable at low detents, and becomes a dialog, a floating card or an inspector pane
 * on wide screens, so you write the content once.
 */
export function Sheet(props: SheetProps) {
  return props.regular === 'pane' ? <PaneSheet {...props} /> : <BottomSheet {...props} />
}

/** @internal A permanently mounted Sheet tree, restyled as a column without moving its children. */
export function InPlaceSheet(props: SheetProps & { inPlace: InPlacePresentation }) {
  return <SheetPresentation {...props} onExited={() => {}} />
}

function BottomSheet(props: SheetProps) {
  const { mounted, exited } = usePresented(props.open)
  if (!mounted) return null
  return <SheetPresentation {...props} onExited={exited} />
}

/** `regular: 'pane'`: the side panel from the breakpoint, a bottom sheet below it. */
function PaneSheet(props: SheetProps) {
  const width = useHostWidth(props.container)
  if (width >= (props.regularBreakpoint ?? 720)) return <SheetPane {...props} />
  return (
    <BottomSheet
      {...props}
      regular="sheet"
      detents={props.detents ?? PANE_DETENTS}
      contentPadding={props.contentPadding ?? 16}
    />
  )
}

type Metrics = {
  width: number
  hostHeight: number
  topInset: number
  natural: number
  peek: number
  /** The floating gap and the sheet radius, resolved from the theme tokens. */
  inset: number
  radius: number
  /** The floating gap that `natural` and `peek` include right now. */
  gap: number
}

/** Rendered px per layout px of `el` (a sheet inside a scaled demo frame). */
function scaleOf(el: HTMLElement) {
  return el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1
}

/** How far a scroller can scroll. */
const scrollRange = (v: HTMLElement) => Math.max(0, v.scrollHeight - v.clientHeight)
/** A `column-reverse` list (a chat resting on its latest message) scrolls in negative offsets from its bottom. */
const isReversed = (v: HTMLElement) => getComputedStyle(v).flexDirection === 'column-reverse'
/** The distance scrolled from the content's top edge, whichever way it scrolls. */
const fromTop = (v: HTMLElement) => (isReversed(v) ? scrollRange(v) + v.scrollTop : v.scrollTop)
const scrollFromTop = (v: HTMLElement, top: number) => {
  v.scrollTop = isReversed(v) ? top - scrollRange(v) : top
}

const EDITABLE = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]), textarea, [contenteditable=""], [contenteditable="true"]'

function SheetPresentation({
  open,
  onOpenChange,
  label,
  children,
  ownScroll = false,
  bleed = false,
  detents = DEFAULT_DETENTS,
  detent: controlledDetent,
  defaultDetent,
  onDetentChange,
  dismissible = true,
  snap = true,
  grabber,
  title,
  leading,
  trailing,
  showClose = true,
  header,
  dock,
  modal = true,
  backgroundInteraction,
  floating,
  source,
  focusDetent,
  regular = 'dialog',
  regularBreakpoint = 720,
  cardWidth = 380,
  container,
  recede = true,
  contentPadding,
  initialFocusRef,
  returnFocusRef,
  className,
  onExited,
  inPlace,
}: SheetProps & { onExited: () => void; inPlace?: InPlacePresentation }) {
  const { t } = useI18n()
  const host = React.useRef<HTMLElement | null>(null)
  const panel = React.useRef<HTMLDivElement>(null)
  const surface = React.useRef<HTMLDivElement>(null)
  const solid = React.useRef<HTMLDivElement>(null)
  const column = React.useRef<HTMLDivElement>(null)
  const scrim = React.useRef<HTMLDivElement>(null)
  const viewport = React.useRef<HTMLDivElement>(null)
  /** [ownScroll]: the scrollers in the content that offered to take the sheet's scroll. */
  const claims = React.useRef(new Set<HTMLElement>())
  const ownScrollRef = React.useRef(ownScroll)
  ownScrollRef.current = ownScroll
  const grabRow = React.useRef<HTMLDivElement>(null)
  const probe = React.useRef<HTMLDivElement>(null)
  const tokens = React.useRef<HTMLDivElement>(null)
  const titleId = React.useId()
  const [metrics, setMetrics] = React.useState<Metrics | null>(null)
  /** The body's natural height (content + reserved chrome), reported by PresentationBody. */
  const bodyNatural = React.useRef(0)
  const measureRef = React.useRef<() => void>(() => {})
  /** [ownScroll]: a scroller in the content offers to take the sheet's scroll (`ScrollAreaPrimary`). */
  const claimScroll = React.useCallback<ScrollClaim>((scroller) => {
    claims.current.add(scroller)
    return () => {
      claims.current.delete(scroller)
    }
  }, [])
  // `fit` follows whether the content brings its own scroll.
  React.useLayoutEffect(() => measureRef.current(), [ownScroll])

  const wide = !!metrics && metrics.width >= regularBreakpoint && metrics.hostHeight >= sheetShortHost
  const presentation: 'sheet' | 'card' | 'dialog' = wide && regular !== 'sheet' && regular !== 'pane' ? regular : 'sheet'
  const heights = metrics ? detentHeights(detents, metrics) : []
  const large = metrics ? detentHeight('large', metrics) : 0
  // Without the floating gap: with it, a fit sheet within one gap of `large` would turn attached (no gap), then float
  // again, forever.
  const hasPartial =
    !!metrics &&
    detentHeights(detents, { ...metrics, natural: metrics.natural - metrics.gap, peek: metrics.peek - metrics.gap }).some((h) => h < large - 0.5)
  const mode: 'float' | 'attached' | 'card' =
    presentation === 'card' ? 'card' : (floating ?? hasPartial) ? 'float' : 'attached'
  /** The content column keeps the floating gap at every height, so nothing reflows while it moves. */
  const columnInset = presentation === 'dialog' || mode === 'attached' ? 0 : (metrics?.inset ?? 0)
  const undimmed = backgroundInteraction !== undefined && metrics ? detentHeight(backgroundInteraction, metrics) : null
  const columnMode = !!inPlace && !inPlace.sheet
  const dims = !columnMode && (modal || backgroundInteraction !== undefined)
  const hostModal = !columnMode && modal && backgroundInteraction === undefined
  const showGrabber = !columnMode && presentation !== 'dialog' && (grabber ?? detents.length > 1)
  const [localIndex, setLocalIndex] = React.useState(() =>
    Math.max(0, detents.indexOf(defaultDetent ?? detents[0]))
  )
  const index =
    controlledDetent !== undefined ? Math.max(0, detents.indexOf(controlledDetent)) : Math.min(localIndex, detents.length - 1)
  /** A free sheet's rest height, and the detent reported with it (a controlled host echoes it back). */
  const [freeHeight, setFreeHeight] = React.useState<number | null>(null)
  const reported = React.useRef<SheetDetent | null>(null)
  const minHeight = heights.length ? Math.min(...heights) : 0
  const maxHeight = heights.length ? Math.max(...heights) : 0
  const free = !snap && freeHeight !== null && detents[index] === reported.current
  /** A sheet that changes height: its content gestures grow it to the top, then scroll; and back. */
  const resizable = presentation !== 'dialog' && (!snap || new Set(heights).size > 1)

  // Motion: `visible` is the sheet's visible height (sheet, card); `shown` 0–1 and `lift` px
  // (dialog); `morph` 0–1 the growth out of the source; `expansion` mirrors the frame for content.
  const visible = React.useRef(new MotionValue(0, 0.5)).current
  const shown = React.useRef(new MotionValue(0, 0.004)).current
  const lift = React.useRef(new MotionValue(0, 0.5)).current
  const morph = React.useRef(new MotionValue(1, 0.002)).current
  const expansion = React.useRef(new MotionValue(0, 0.001)).current
  const motionHeight = React.useRef(0)
  /**
   * Set while the sheet moves with its content laid out at the live height, never below this one:
   * content with its own scroll, or scrolled away from its top (a taller viewport would clamp it).
   */
  const liveFloor = React.useRef<number | null>(null)
  /** Px the content is pulled past its bottom edge by a drag that grows the sheet. */
  const pull = React.useRef(new MotionValue(0, 0.5)).current
  /** Set by that pull: the content stays on its end while the sheet settles. */
  const heldEnd = React.useRef(false)
  /** Set by a gesture over the content that grows the sheet: the content rides its top edge. */
  const ridesTop = React.useRef(false)
  const presented = React.useRef(false)
  const dragging = React.useRef(false)
  /** Set while the sheet grows out of (or back into) its source: the rects of that morph. */
  const morphing = React.useRef<{ source: SheetRect; radius: number; element: HTMLElement; opacity: string } | null>(null)
  const draggedAway = React.useRef(false)
  const live = React.useRef({
    heights,
    large,
    metrics,
    presentation,
    mode,
    index,
    open,
    dismissible,
    dims,
    hostModal,
    undimmed,
    onOpenChange,
  })
  live.current = { heights, large, metrics, presentation, mode, index, open, dismissible, dims, hostModal, undimmed, onOpenChange }
  const gesture = React.useRef({ snap, resizable, minHeight, maxHeight })
  gesture.current = { snap, resizable, minHeight, maxHeight }

  const backdrop = React.useMemo<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null
    return (container ?? document).querySelector<HTMLElement>('[data-lab-sheet-backdrop]')
  }, [container])

  const pinned = () => {
    const area = panel.current?.querySelector('.lab-presentation-scroll')
    return area
      ? Array.from(
          area.querySelectorAll<HTMLElement>(
            ':scope > .lab-scroll-float--bottom, :scope > .lab-scroll-gradient > .lab-scroll-wash--bottom'
          )
        )
      : []
  }
  /**
   * The element that scrolls: the outermost scroller that claimed it ([ownScroll]), else the body's
   * scroll area viewport (inside its frame with the floats).
   */
  const scroller = () => {
    const claimed = [...claims.current]
    const outer = claimed.find((el) => el.isConnected && !claimed.some((other) => other !== el && other.contains(el)))
    return outer ?? viewport.current?.querySelector<HTMLElement>(':scope > .lab-scroll-viewport') ?? viewport.current
  }
  const paintRecede = (v: number) => {
    const m = live.current.metrics
    if (!backdrop || !m) return
    const q =
      recede && live.current.hostModal && live.current.presentation === 'sheet' && !prefersReducedMotion()
        ? sheetRecede(v, m.hostHeight - m.topInset) * morph.get()
        : 0
    backdrop.style.transformOrigin = '50% 0'
    backdrop.style.transform = q ? `translate3d(0, ${q * 10}px, 0) scale(${1 - q * 0.06})` : ''
    backdrop.style.clipPath = q ? `inset(0 round ${q * 22}px)` : ''
  }
  /** The surface (glass + opaque layer) at one frame; `offset` is how far the panel hangs below. */
  const paintSurface = (frame: SheetFrame, offset: number) => {
    const s = surface.current
    if (!s) return
    s.style.insetInline = `${frame.gap}px`
    s.style.bottom = `${offset + frame.gap}px`
    s.style.borderEndStartRadius = s.style.borderEndEndRadius = `${frame.bottomRadius}px`
    if (solid.current) solid.current.style.opacity = String(frame.solid)
    if (expansion.get() !== frame.expansion) expansion.set(frame.expansion)
  }
  const paintScrim = (v: number) => {
    const L = live.current
    const el = scrim.current
    if (!el) return
    const dim = L.dims ? sheetDim(v, L.heights, L.undimmed, L.large) * morph.get() : 0
    el.style.opacity = String(dim)
    // Below the undimmed detent the page under the scrim stays usable.
    if (L.undimmed !== null) el.style.pointerEvents = dim > 0.02 ? 'auto' : 'none'
  }
  const columnRef = React.useRef(columnMode)
  columnRef.current = columnMode
  const paintSheet = (v: number) => {
    if (columnRef.current) return
    const el = panel.current
    const L = live.current
    if (!el || L.presentation === 'dialog' || !L.metrics) return
    const floor = liveFloor.current
    const H = floor !== null ? Math.max(v, floor) : motionHeight.current
    const offset = H ? H - v : 0
    // What the content rests on stays put while its view changes height: the end it was pulled past,
    // or the top edge for a reversed list (it would keep its distance from its latest message) at its
    // oldest message, or following the gesture that grows the sheet.
    const s = floor !== null ? scroller() : null
    const range = s && isReversed(s) ? scrollRange(s) : 0
    const top = s && range > 0 ? fromTop(s) : 0
    const atTop = range > 0 && top <= 1
    if (H) {
      if (floor !== null) el.style.height = `${H}px`
      el.style.transform = `translate3d(0, ${offset}px, 0)`
      for (const node of pinned()) node.style.translate = `0 ${-offset}px`
    }
    if (s && (heldEnd.current || atTop)) scrollFromTop(s, heldEnd.current ? scrollRange(s) : 0)
    else if (s && range > 0 && ridesTop.current) {
      const now = scrollRange(s)
      if (now < range) scrollFromTop(s, Math.min(top, now))
    }
    paintSurface(
      sheetFrame(v, { heights: L.heights, large: L.large, inset: L.metrics.inset, radius: L.metrics.radius, mode: L.mode }),
      offset
    )
    paintScrim(v)
    paintRecede(v)
  }
  /** The pulled content moves as one, clipped to the box it had, so nothing draws outside it. */
  const paintPull = (past: number) => {
    const v = scroller()
    if (!v) return
    v.style.translate = past ? `0 ${-past}px` : ''
    v.style.clipPath = past ? `inset(${past}px 0 0 0)` : ''
  }
  /** One frame of the morph: the panel at rest, clipped to the source's size and moved over it. */
  const paintMorph = (p: number) => {
    const el = panel.current
    const m = morphing.current
    if (!el || !m || live.current.presentation === 'dialog') return
    const height = el.offsetHeight
    const rect: SheetRect = {
      x: el.offsetLeft,
      y: (live.current.metrics?.hostHeight ?? height) - height,
      width: el.offsetWidth,
      height,
    }
    const frame = sheetMorphFrame(p, rect, m.source, m.radius, live.current.metrics?.radius ?? 28)
    el.style.transform = frame.transform
    el.style.clipPath = frame.clip
    if (column.current) column.current.style.opacity = String(frame.content)
    // The source hides once the sheet covers it, and shows again as the sheet lands back in it.
    m.element.style.opacity = p > 0.08 ? '0' : m.opacity
    paintScrim(visible.get())
    paintRecede(visible.get())
  }
  const endMorph = () => {
    const m = morphing.current
    const el = panel.current
    morphing.current = null
    if (m) m.element.style.opacity = m.opacity
    if (el) {
      el.style.clipPath = ''
      if (!motionHeight.current) el.style.transform = ''
    }
    if (column.current) column.current.style.opacity = ''
  }
  /** While the panel moves, its glass rides it as is (no springs of its own) and leaves with it. */
  const riding = (on: boolean) => {
    const el = panel.current
    if (!el) return
    if (on) el.setAttribute(GLASS_INSTANT_ATTRIBUTE, '')
    else settleGlass(el)
  }
  /**
   * Switches to transform-only motion: the panel is tall enough for any position, nothing reflows.
   * Content that would lose its scroll position or its bottom floats that way is laid out live.
   */
  const beginMotion = () => {
    const el = panel.current
    riding(true)
    if (morphing.current) {
      morph.stop()
      morph.set(1)
      endMorph()
    }
    if (!el || motionHeight.current || liveFloor.current !== null) return
    const low = gesture.current.minHeight
    if (visible.get() >= low - 0.5 && (ownScrollRef.current || (scroller()?.scrollTop ?? 0) !== 0)) {
      liveFloor.current = low
      return paintSheet(visible.get())
    }
    motionHeight.current = Math.max(...live.current.heights, visible.get(), 1) + 240
    el.style.height = `${motionHeight.current}px`
    paintSheet(visible.get())
  }
  /** At rest the panel is exactly as tall as it shows, so its scroll area and dock lay out normally. */
  const rest = (height: number) => {
    const el = panel.current
    if (!el) return
    motionHeight.current = 0
    liveFloor.current = null
    if (!morphing.current) riding(false)
    el.style.height = `${height}px`
    if (!morphing.current) el.style.transform = ''
    for (const node of pinned()) node.style.translate = ''
    paintSheet(height)
    heldEnd.current = false
    ridesTop.current = false
  }
  const moveTo = (height: number, spring: Spring = SPRINGS.smooth, velocity?: number) => {
    beginMotion()
    return visible.animateTo(height, { spring, velocity }).then((arrived) => {
      if (arrived) rest(height)
      return arrived
    })
  }
  /** The source to grow out of, in host pixels, or null when there is none to see. */
  const sourceRect = () => {
    const box = host.current
    const origin = source?.current
    if (!box || !origin?.isConnected) return null
    // A button hugged by its glass bubble grows out of the bubble.
    const member = origin.closest<HTMLElement>('[data-glass-member]')
    const element =
      member && member.getBoundingClientRect().width - origin.getBoundingClientRect().width < 16 ? member : origin
    const r = element.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    if (!r.width || !r.height) return null
    const scale = b.width / (box.offsetWidth || 1) || 1
    const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || r.height / 2
    return {
      element: origin,
      radius,
      source: {
        x: (r.left - b.left) / scale,
        y: (r.top - b.top) / scale,
        width: r.width / scale,
        height: r.height / scale,
      },
    }
  }
  const paintDialog = () => {
    const el = panel.current
    if (!el) return
    const p = shown.get()
    el.style.opacity = String(Math.max(0, Math.min(1, p)))
    el.style.transform = `translate3d(0, ${(1 - p) * 28 + lift.get()}px, 0) scale(${0.96 + 0.04 * p})`
    if (scrim.current) scrim.current.style.opacity = live.current.dims ? String(Math.max(0, Math.min(1, p))) : '0'
  }
  React.useLayoutEffect(() => visible.subscribe(paintSheet), [])
  React.useLayoutEffect(() => morph.subscribe(paintMorph), [])
  React.useLayoutEffect(() => pull.subscribe(paintPull), [])
  React.useLayoutEffect(() => {
    const a = shown.subscribe(paintDialog),
      b = lift.subscribe(paintDialog)
    return () => {
      a()
      b()
    }
  }, [])

  // Mount: start measuring the host and the body.
  React.useLayoutEffect(() => {
    const measure = () => {
      if (columnRef.current) return
      const box = host.current
      if (!box) return
      const token = tokens.current
      const inset = token?.offsetWidth ?? 8
      const radius = token?.offsetHeight ?? 28
      const L = live.current
      const gap = L.presentation === 'dialog' || L.mode === 'attached' ? 0 : inset
      const grab = grabRow.current?.offsetHeight ?? 0
      // Peek: the grabber, the floating header and the same gap again below it.
      const float = panel.current?.querySelector<HTMLElement>('.lab-presentation-scroll > .lab-scroll-float--top')
      const peek = float ? grab + 2 * float.offsetTop + float.offsetHeight + gap : grab + 64 + gap
      const next: Metrics = {
        width: box.clientWidth,
        hostHeight: box.clientHeight,
        topInset: 10 + (probe.current?.offsetHeight ?? 0),
        // Content with its own scroll has no height of its own: `fit` takes all the room.
        natural: ownScrollRef.current ? box.clientHeight : Math.ceil(grab + bodyNatural.current + gap),
        peek: Math.ceil(peek),
        inset,
        radius,
        gap,
      }
      setMetrics((m) =>
        m &&
        m.width === next.width &&
        m.hostHeight === next.hostHeight &&
        m.topInset === next.topInset &&
        m.natural === next.natural &&
        m.peek === next.peek &&
        m.inset === next.inset &&
        m.radius === next.radius &&
        m.gap === next.gap
          ? m
          : next
      )
    }
    measureRef.current = measure
    const observer = new ResizeObserver(measure)
    if (host.current) observer.observe(host.current)
    measure()
    return () => {
      observer.disconnect()
      if (backdrop) {
        backdrop.style.transform = ''
        backdrop.style.clipPath = ''
      }
      const m = morphing.current
      if (m) m.element.style.opacity = m.opacity
    }
  }, [container])
  // The column inset (and with it fit and peek) follows the presentation and floating mode.
  React.useLayoutEffect(() => measureRef.current(), [columnInset, columnMode])

  // Present, follow detent and size changes, and leave.
  const target = free ? Math.max(minHeight, Math.min(maxHeight, freeHeight!)) : (heights[index] ?? 0)
  const dialogHeight = metrics ? Math.min(metrics.natural, metrics.hostHeight - 64) : 0
  React.useLayoutEffect(() => {
    if (columnMode) {
      // Resizing snaps layout; the shared Sheet engine animates presentation.
      visible.stop()
      shown.stop()
      lift.stop()
      morph.stop()
      pull.set(0)
      endMorph()
      motionHeight.current = 0
      liveFloor.current = null
      presented.current = false
      for (const node of [panel.current, surface.current, solid.current, column.current]) node?.removeAttribute('style')
      for (const node of pinned()) node.style.translate = ''
      riding(false)
      return
    }
    if (!metrics) return
    const reduced = prefersReducedMotion()
    const motion = motionOf()
    if (!open) {
      presented.current = false
      // Unmounting the host leaves the top layer and returns focus.
      const done = () => onExited()
      if (presentation === 'dialog') {
        // Like Modal: the panel and the dim fade out on one fixed curve that ends exactly at its
        // length (a spring's tail would leave it faintly on screen), while the move eases back.
        const length = motionFade(motion, POP_MOTION.fadeOut)
        riding(true)
        void shown.animateTo(0, { spring: reduced ? { duration: length, bounce: 0 } : SPRINGS.smooth, instant: length === 0 })
        const el = panel.current
        const fades = [el, scrim.current].flatMap((node) => {
          if (!node || !length || typeof node.animate !== 'function') return []
          const from = getComputedStyle(node).opacity
          node.getAnimations().forEach((animation) => animation.cancel())
          return [node.animate([{ opacity: from }, { opacity: 0 }], { duration: length * 1000, easing: POP_MOTION.fadeEasing, fill: 'forwards' })]
        })
        if (!fades.length) done()
        else void Promise.all(fades.map((fade) => fade.finished)).then(done, () => {})
      } else if (reduced) {
        // The panel fades out, then unmounts once the fade has ended.
        const fade = motionFade(motion, 0.16)
        const el = panel.current
        if (el) el.style.transition = fade ? `opacity ${fade * 1000}ms` : ''
        if (el) el.style.opacity = '0'
        if (scrim.current) scrim.current.style.opacity = '0'
        if (fade) window.setTimeout(done, fade * 1000 + 10)
        else done()
      } else {
        const back = !draggedAway.current && !dragging.current ? sourceRect() : null
        draggedAway.current = false
        if (back && !visible.isAnimating()) {
          // Fly back into the control that opened it.
          riding(true)
          morphing.current = { ...back, opacity: morphing.current?.opacity ?? back.element.style.opacity }
          void morph.animateTo(0, { spring: MORPH_CLOSE }).then((arrived) => {
            if (!arrived) return
            endMorph()
            done()
          })
        } else {
          beginMotion()
          // It slides away whole.
          if (liveFloor.current !== null) liveFloor.current = Math.max(liveFloor.current, visible.get())
          void visible.animateTo(0, { spring: SPRINGS.smooth }).then((a) => a && done())
        }
      }
      return
    }
    if (presentation === 'dialog') {
      const el = panel.current
      if (morphing.current) {
        morph.stop()
        morph.set(1)
        endMorph()
      }
      if (el) {
        el.style.height = `${dialogHeight}px`
        motionHeight.current = 0
        liveFloor.current = null
        for (const node of pinned()) node.style.translate = ''
      }
      const s = surface.current
      if (s) s.removeAttribute('style')
      if (solid.current) solid.current.style.opacity = ''
      paintRecede(0)
      if (!presented.current) {
        presented.current = true
        // Opened again while fading out: the fade gives way to the spring.
        for (const node of [el, scrim.current]) node?.getAnimations?.().forEach((animation) => animation.cancel())
        if (!shown.isAnimating()) shown.set(0)
        const fade = motionFade(motion, 0.2)
        riding(true)
        void shown
          .animateTo(1, { spring: reduced ? { duration: fade, bounce: 0 } : SPRINGS.smooth, instant: fade === 0 })
          .then((arrived) => arrived && riding(false))
      } else paintDialog()
      return
    }
    const el = panel.current
    if (el) {
      el.style.opacity = ''
      el.style.translate = ''
    }
    if (!presented.current) {
      presented.current = true
      if (reduced) {
        visible.set(target)
        rest(target)
        return
      }
      const from = !visible.isAnimating() && !morph.isAnimating() ? sourceRect() : null
      if (from) {
        // Grow out of the control that opened it: the panel takes its place at rest at once and
        // a clip the size of the control opens up to it.
        morphing.current = { ...from, opacity: from.element.style.opacity }
        riding(true)
        visible.stop()
        visible.set(target)
        rest(target)
        morph.set(0)
        void morph.animateTo(1, { spring: MORPH_OPEN }).then((arrived) => {
          if (!arrived) return
          endMorph()
          riding(false)
          rest(visible.get())
        })
        return
      }
      if (morph.isAnimating() && morphing.current) {
        // Reopened while flying back into the source: turn around.
        void morph.animateTo(1, { spring: MORPH_OPEN }).then((arrived) => {
          if (!arrived) return
          endMorph()
          riding(false)
        })
        return
      }
      // Reopened while still leaving: turn around from where it is.
      if (!visible.isAnimating()) visible.set(0)
      // Content with its own scroll slides in at the height it opens to.
      if (ownScrollRef.current) liveFloor.current = target
      void moveTo(target)
      return
    }
    if (dragging.current) return
    if (morphing.current) {
      // The detent moved while growing (a fit sheet measured late): the clip follows the panel.
      visible.set(target)
      rest(target)
      paintMorph(morph.get())
      return
    }
    if (visible.isAnimating()) {
      // The detent moved while rising (a fit sheet's content measured late): retarget in flight.
      if (Math.abs(visible.getTarget() - target) >= 1) void moveTo(target)
    } else if (Math.abs(visible.get() - target) < 1) rest(target)
    else void moveTo(target)
  }, [open, metrics, presentation, mode, target, dialogHeight, columnMode])

  const setDetentIndex = (next: number) => {
    setFreeHeight(null)
    reported.current = null
    if (controlledDetent === undefined) setLocalIndex(next)
    if (next !== live.current.index) onDetentChange?.(detents[next])
  }
  const setDetentRef = React.useRef(setDetentIndex)
  setDetentRef.current = setDetentIndex
  /** A free sheet rests at `height`; the nearest detent is reported as its detent. */
  const settleFree = (height: number) => {
    const next = nearestDetent(height, live.current.heights)
    reported.current = detents[next]
    setFreeHeight(height)
    if (controlledDetent === undefined) setLocalIndex(next)
    if (next !== live.current.index) onDetentChange?.(detents[next])
  }
  const settleFreeRef = React.useRef(settleFree)
  settleFreeRef.current = settleFree
  /** Where a released sheet goes (snap or free) at `velocity`; false when it was dismissed. */
  const releaseSheet = (velocity: number, cancelled: boolean) => {
    const L = live.current
    const G = gesture.current
    if (!G.snap) {
      const landing = freeTarget(visible.get(), velocity, L.heights, L.dismissible)
      if (landing.dismiss && !cancelled) return dismissAway(velocity)
      const height = landing.dismiss ? visible.get() : landing.height
      settleFreeRef.current(height)
      void moveTo(height, SPRINGS.release, velocity)
      return
    }
    const landing = releaseTarget(visible.get(), velocity, L.heights, L.dismissible)
    if (landing.dismiss && !cancelled) return dismissAway(velocity)
    const next = landing.dismiss ? L.index : landing.index
    setDetentRef.current(next)
    void moveTo(L.heights[next] ?? landing.height, SPRINGS.release, velocity)
  }
  /** Leave at the finger's speed; the close that follows continues this same motion. */
  const dismissAway = (velocity: number) => {
    draggedAway.current = true
    void visible.animateTo(0, { spring: SPRINGS.smooth, velocity })
    live.current.onOpenChange(false)
    // A host that keeps the sheet open gets it back at its detent.
    window.setTimeout(() => {
      draggedAway.current = false
      if (live.current.open && !visible.isAnimating()) void moveTo(live.current.heights[live.current.index] ?? 0)
    }, 400)
  }
  const releaseRef = React.useRef(releaseSheet)
  releaseRef.current = releaseSheet

  // Drag: the grabber and chrome always move the sheet. On a resizable sheet a gesture over the
  // content is split between the sheet and its scroll (grow to the top, then scroll; scroll back,
  // then shrink: `sheetScrollStep`), so the sheet drives the content's scroll and momentum itself
  // for touch. On a fixed sheet the content scrolls
  // natively and drags the sheet down only from its top. Touch claims early so the browser does
  // not start scrolling first.
  React.useEffect(() => {
    const el = panel.current
    if (!el || columnMode) return
    let start = 0
    let scale = 1
    /** A content gesture on a resizable sheet: the split state, where it began and the last finger offset. */
    let content: { raw: number; scroll: number; from: number; last: number } | null = null
    let fling = 0
    const stopFling = () => {
      if (fling) cancelAnimationFrame(fling)
      fling = 0
    }
    // The grabber, the floating header and dock, and anything marked as a handle move the sheet.
    const isChrome = (target: Element | null) =>
      !!target && (!scroller()?.contains(target) || !!target.closest('[data-lab-sheet-handle]'))
    /** The content keeps moving after a flick, and stops at its edges: the next gesture moves the sheet. */
    const flingContent = (velocity: number) => {
      const v = scroller()
      if (!v) return
      stopFling()
      heldEnd.current = false
      let speed = velocity
      let scroll = fromTop(v)
      let last = performance.now()
      const frame = (now: number) => {
        const step = flingStep(scroll, speed, Math.min(64, now - last))
        last = now
        scroll = step.scroll
        speed = step.velocity
        // Read every frame: the sheet may still be settling.
        const max = scrollRange(v)
        scrollFromTop(v, Math.max(0, Math.min(max, scroll)))
        if ((speed < 0 ? scroll <= 0 : scroll >= max) || Math.abs(speed) < 12) {
          fling = 0
          return
        }
        fling = requestAnimationFrame(frame)
      }
      fling = requestAnimationFrame(frame)
    }
    const stopPan = attachPan(el, () => ({
      axis: 'y',
      touch: 'claim',
      canBegin: ({ target, pointerType }) => {
        stopFling()
        // A field keeps the mouse (text selection) and its own drags while focused; a finger
        // dragging across an unfocused field moves the sheet (a tap still focuses it), as in Maps.
        const field = target?.closest(EDITABLE)
        if (field && (pointerType === 'mouse' || field === document.activeElement)) return false
        return (
          live.current.open &&
          (pointerType !== 'mouse' || isChrome(target) || !!target?.closest('.lab-sheet-grabber'))
        )
      },
      shouldStart: ({ direction, target }) => {
        const L = live.current
        if (L.presentation === 'dialog') return direction === 1 && L.dismissible && isChrome(target)
        if (isChrome(target)) return true
        // A nested scroller or draggable control inside the content keeps its own gesture.
        if (gesture.current.resizable) return !canChildPan(target, scroller() ?? el, 'y', direction)
        if (direction === 1) return !canChildPan(target, el, 'y', 1)
        return visible.get() < Math.max(...L.heights) - 1
      },
      onStart: ({ pointerType }) => {
        dragging.current = true
        scale = el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1
        if (live.current.presentation === 'dialog') {
          lift.stop()
          start = lift.get()
          return
        }
        visible.stop()
        content = null
        start = visible.get()
        const target = lastTarget
        if (gesture.current.resizable && !isChrome(target) && pointerType !== 'mouse') {
          // Laid out at the height it shows, so its scroll range is the real one all along.
          if (motionHeight.current) rest(start)
          riding(true)
          liveFloor.current = gesture.current.minHeight
          // A finger catches content still springing back, where it is.
          pull.stop()
          heldEnd.current = pull.get() > 0
          const v = scroller()
          content = { raw: start, scroll: v ? fromTop(v) : 0, from: start, last: 0 }
          return
        }
        beginMotion()
      },
      onMove: ({ dy, time }) => {
        const L = live.current
        const move = dy / scale
        if (L.presentation === 'dialog') {
          const y = start + move
          lift.track(y < 0 ? -rubberBand(-y, 300) * 0.5 : y, time)
          return
        }
        const c = content
        if (c) {
          const G = gesture.current
          const v = scroller()
          // Growing shortens the range and the browser keeps the content at its end, so its scroll is
          // read back (but for the fraction of a pixel scrollTop may round away).
          if (v && Math.abs(fromTop(v) - c.scroll) >= 1) c.scroll = fromTop(v)
          const { past, delta } = sheetPullBack(pull.get(), -(move - c.last))
          c.last = move
          const range = v ? scrollRange(v) : 0
          const from = c.scroll
          const height = c.raw
          Object.assign(c, sheetScrollStep(c, delta, G.minHeight, G.maxHeight, range))
          ridesTop.current = c.raw > height
          if (v) scrollFromTop(v, c.scroll)
          // At its end, what the finger moves beyond the scroll pulls the content past it: the end
          // rides the sheet's bottom while it grows, so it would stand still. Content shorter than a
          // view it starts at already rides the top edge.
          const extra = delta - (c.scroll - from)
          const next = v && extra > 0 && c.scroll >= range - 0.5 && (range > 0 || isReversed(v)) ? sheetPull(past, extra, v.clientHeight) : past
          heldEnd.current = next > 0
          pull.set(next)
          visible.track(dragHeight(c.raw, L.heights, L.metrics?.hostHeight ?? 800, L.dismissible), time)
          return
        }
        visible.track(dragHeight(start - move, L.heights, L.metrics?.hostHeight ?? 800, L.dismissible), time)
      },
      onEnd: ({ vy, cancelled, time }) => {
        dragging.current = false
        const L = live.current
        if (L.presentation === 'dialog') {
          const away = !cancelled && L.dismissible && projectMomentum(lift.get(), vy / scale, 0.99) > 160
          if (away) {
            L.onOpenChange(false)
            void lift.animateTo(0, { spring: SPRINGS.smooth })
          } else void lift.animateTo(0, { spring: SPRINGS.release, velocity: lift.getVelocity(time) })
          return
        }
        const c = content
        content = null
        if (c) void pull.animateTo(0, { spring: SPRINGS.smooth, instant: prefersReducedMotion() })
        if (c && !cancelled) {
          const max = gesture.current.maxHeight
          const speed = -vy / scale
          const full = c.raw >= max - 0.5
          const v = scroller()
          // Up, the flick is the sheet's until it is at its full height; down, the content's until its top.
          const room = speed > 0 ? full && !!v && c.scroll < scrollRange(v) - 0.5 : speed < 0 && c.scroll > 0.5
          if (full || room || (speed <= 0 && Math.abs(c.raw - c.from) < 0.5)) {
            if (!full) releaseRef.current(0, true)
            else {
              if (c.raw > max + 0.5) void moveTo(max, SPRINGS.release, visible.getVelocity(time))
              else rest(max)
              // It rests at its highest detent: report it.
              if (gesture.current.snap) setDetentRef.current(L.heights.indexOf(max))
              else settleFreeRef.current(max)
            }
            if (room) flingContent(speed)
            return
          }
        }
        releaseRef.current(visible.getVelocity(time), cancelled)
      },
    }))
    // The element the current pointer went down on (attachPan reports it to shouldStart only).
    let lastTarget: Element | null = null
    const remember = (event: Event) => {
      lastTarget = event.target instanceof Element ? event.target : null
    }
    el.addEventListener('pointerdown', remember, true)
    el.addEventListener('touchstart', remember, { capture: true, passive: true })

    // Wheel and trackpad: grow before the content scrolls, shrink once it is scrolled back to the top,
    // and on a dismissible sheet go on below the lowest height until it closes. A snapping sheet
    // settles on a detent when the wheel stops (`wheelTarget`).
    let idle = 0
    /** The height the wheel moved the sheet from. */
    let wheelFrom = 0
    const settleWheel = () => {
      idle = 0
      if (dragging.current || visible.isAnimating()) return
      const L = live.current
      const G = gesture.current
      const height = visible.get()
      if (height < G.minHeight - 0.5) {
        if (L.dismissible && wheelDismisses(height, G.minHeight)) return dismissAway(0)
        if (G.snap) setDetentRef.current(L.heights.indexOf(G.minHeight))
        else settleFreeRef.current(G.minHeight)
        void moveTo(G.minHeight, SPRINGS.release)
        return
      }
      if (G.snap) {
        const next = wheelTarget(height, wheelFrom, L.heights)
        setDetentRef.current(next)
        void moveTo(L.heights[next], SPRINGS.release)
      } else {
        settleFreeRef.current(height)
        rest(height)
      }
    }
    const onWheel = (event: WheelEvent) => {
      const L = live.current
      const G = gesture.current
      const v = scroller()
      if (!v || !L.open || L.presentation === 'dialog' || event.ctrlKey || dragging.current) return
      const target = event.target instanceof Element ? event.target : null
      if (!target || target.closest(EDITABLE)) return
      const delta =
        (event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? v.clientHeight : 1)) / scaleOf(el)
      // A nested scroller inside the content keeps its own wheel.
      if (!delta || (v.contains(target) && canChildPan(target, v, 'y', delta > 0 ? -1 : 1))) return
      const height = visible.get()
      // A fixed sheet only moves to close, and back up when it was pulled below its height.
      const grow = delta > 0 && height < (G.resizable ? G.maxHeight : G.minHeight) - 0.5
      const shrink =
        delta < 0 && fromTop(v) <= 0.5 && (L.dismissible ? height > 0.5 : G.resizable && height > G.minHeight + 0.5)
      if (!grow && !shrink) return
      event.preventDefault()
      stopFling()
      heldEnd.current = false
      visible.stop()
      beginMotion()
      ridesTop.current = grow
      if (!idle) wheelFrom = height
      visible.set(wheelHeight(height, delta, G.minHeight, G.maxHeight, L.dismissible))
      window.clearTimeout(idle)
      idle = window.setTimeout(settleWheel, 160)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      stopPan()
      stopFling()
      pull.stop()
      window.clearTimeout(idle)
      el.removeEventListener('pointerdown', remember, true)
      el.removeEventListener('touchstart', remember, { capture: true })
      el.removeEventListener('wheel', onWheel)
    }
    // A sheet open before its container exists gets its panel when the container arrives.
  }, [container, columnMode])

  const cycle = (step: 1 | -1) => {
    const order = heights.map((h, i) => [h, i] as const).sort((a, b) => a[0] - b[0])
    const at = order.findIndex(([, i]) => i === index)
    const next = order[(at + step + order.length) % order.length][1]
    setDetentIndex(next)
  }
  /** Back down to where the page is usable, or closed. */
  const collapse = () => {
    const L = live.current
    if (L.undimmed !== null && backgroundInteraction !== undefined && heights[index] > L.undimmed + 0.5) {
      setDetentIndex(detents.indexOf(backgroundInteraction))
      return
    }
    if (dismissible) onOpenChange(false)
  }
  const sheetState = React.useMemo<SheetState>(
    () => ({
      detent: detents[index],
      expansion,
      height: visible,
      presentation,
      setDetent: (d) => {
        const i = detents.indexOf(d)
        if (i >= 0) setDetentRef.current(i)
      },
    }),
    [detents[index], presentation]
  )
  const closeLabel = t('lab.composer.closeLabel', { label })
  const closeSheet = () => open && onOpenChange(false)
  // With nothing but the close to show, the content's own top bar takes it (no empty header row).
  const closeSlot = usePresentationCloseSlot(
    header === undefined && title == null && leading == null && trailing == null && showClose,
    closeLabel,
    closeSheet
  )
  const top =
    header !== undefined ? (
      header
    ) : (
      <PresentationHeader
        title={title}
        leading={leading}
        titleId={titleId}
        trailing={trailing}
        onClose={showClose && !closeSlot.claimed ? closeSheet : undefined}
        closeLabel={closeLabel}
      />
    )

  return (
    <PresentationHost
      ref={host}
      inPlace={inPlace}
      kind="sheet"
      label={label}
      labelledBy={header === undefined && leading == null && title != null ? titleId : undefined}
      modal={hostModal}
      container={container}
      initialFocusRef={initialFocusRef ?? panel}
      returnFocusRef={returnFocusRef}
      onEscape={collapse}
    >
      {(dims || inPlace) && <div ref={scrim} className="lab-sheet-scrim" aria-hidden="true" onClick={collapse} />}
      <div ref={probe} className="lab-sheet-safe-probe" aria-hidden="true" />
      <div ref={tokens} className="lab-sheet-token-probe" aria-hidden="true" />
      <div
        ref={panel}
        className={cn('lab-sheet', className)}
        data-own-scroll={ownScroll ? '' : undefined}
        data-presentation={presentation}
        data-mode={mode}
        data-detent={typeof detents[index] === 'string' ? detents[index] : undefined}
        data-ready={metrics ? '' : undefined}
        style={presentation === 'card' ? ({ '--lab-sheet-card-width': `${cardWidth}px` } as React.CSSProperties) : undefined}
        tabIndex={-1}
        onKeyDown={(event) => {
          // A non-modal host gets no cancel event: Escape still lowers or closes the sheet.
          if (event.key !== 'Escape' || hostModal || event.defaultPrevented) return
          event.preventDefault()
          event.stopPropagation()
          collapse()
        }}
        onFocus={(event) => {
          if (!(event.target instanceof Element) || !event.target.matches(EDITABLE)) return
          const next = focusRaise(detents, heights, index, focusDetent)
          if (next !== null) setDetentIndex(next)
        }}
      >
        <div ref={surface} className="lab-sheet-surface" aria-hidden="true">
          <div ref={solid} className="lab-sheet-solid" />
        </div>
        <div
          ref={column}
          className="lab-sheet-column"
          style={columnInset ? { insetInline: columnInset, bottom: columnInset } : undefined}
        >
          {showGrabber && (
            <div ref={grabRow} className="lab-sheet-grabber-row" data-lab-sheet-handle="">
              <button
                type="button"
                className="lab-sheet-grabber"
                aria-label={t('lab.sheet.grabber')}
                onClick={() => cycle(1)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                    event.preventDefault()
                    cycle(event.key === 'ArrowUp' ? 1 : -1)
                  }
                }}
              />
            </div>
          )}
          <SheetContext.Provider value={sheetState}>
            <PresentationCloseSlot value={closeSlot.value}>
              <PresentationBody
                ref={viewport}
                label={label}
                top={top}
                bottom={dock}
                fill
                contentPadding={contentPadding}
                bleed={ownScroll && bleed}
                onNaturalHeight={(height) => {
                  bodyNatural.current = height
                  measureRef.current()
                }}
              >
                {ownScroll ? <ScrollAreaPrimary.Provider value={claimScroll}>{children}</ScrollAreaPrimary.Provider> : children}
              </PresentationBody>
            </PresentationCloseSlot>
          </SheetContext.Provider>
        </div>
      </div>
    </PresentationHost>
  )
}

'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { F7Checkmark, F7ChevronDown } from '../icons'
import { Button } from './button'
import { useMeasuredActions } from '../actions/use_measured_actions'
import { scheduleFitRows, useFitRow } from '../actions/fit-row'
import { useActionsWidth } from '../actions/width-context'
import { MenuSurface } from '../menu/menu-surface'
import { useFloatingBoundary } from '../menu/boundary'
import { cn } from '../utils'
import { scrollEdgeOpacities } from '../scroll/metrics'
import { revealScrollChild } from '../scroll/reveal'
import { GLASS_PRESS_SCALE, pressedShape } from '../glass/press'
import { GLASS_FOLLOW_ATTRIBUTE } from '../glass/transitions'
import { useMotionValue, useReducedMotion } from '../physics/react'
import { onAnimationFrame } from '../physics/motion-value'
import { SPRINGS, springTiming, type Spring } from '../physics/spring'
import {
  SEGMENTED_FADE,
  SEGMENTED_SLOP,
  segmentIndexAt,
  segmentedAutoScrollSpeed,
  segmentedDragCenter,
  segmentedPillWidth,
  segmentedSnapIndex,
  selectionKeyTarget,
  type SegmentSpan,
  type SelectionSemantics,
} from './segmented-model'
import { lensMagnify, lensPillShape } from './lens-model'
import { JELLY_REST, JellyDriver } from './indicator-jelly'
import { GlassLensLayer, LensContentWarp, lensMode } from '../glass/lens-layer'
import { LENS_OPTICS } from '../glass/refraction'
import type { SegmentOption } from './segmented'
import '../actions/actions.css'
import './lens.css'
import './segmented.css'

/**
 * The selection engine shared by `SegmentedControl` and `TabView`'s tab bar (Flutter twin:
 * `selection_track.dart`). Internal: apps use those two, which own the semantics and the look;
 * a third selection widget extends this instead of forking it.
 */

/** One option of a selection track: a segment, or a tab. */
export type SelectionOption<T extends string> = SegmentOption<T> & {
  /** The option element's id (a tab, which its panel is labelled by). */
  id?: string
  /** Id of the element the option controls (a tab's panel). */
  controls?: string
}

/** What chose an option: a click or tap (also Enter and Space), a released drag, or an arrow, Home or End key. */
export type SelectionSource = 'press' | 'drag' | 'key'

/** How an option lays out its content: icon, label and badge in a row (a segment), or the icon over
 * the label with the badge on the icon (a tab). */
export type SelectionLayout = 'inline' | 'stacked'

/** What a track does when its options don't fit: scroll them inside itself, or fold into one
 * capsule (the selection and a chevron) that opens the options as a single-choice menu. */
export type SelectionOverflow = 'scroll' | 'menu'

/** A measured option, in the track's own (unscaled) pixels. */
/** An option's box in the track and where its content sits (`contentCentres`). */
type Box = { x: number; y: number; w: number; h: number; border: number; content: ReturnType<typeof contentCentres> }

/**
 * A rounded rectangle as an SVG path (for `clip-path: path()`), in the clipped element's px. With
 * `hole`, everything but it (evenodd).
 */
function capsulePath(x: number, y: number, w: number, h: number, radius: number, hole = false) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2))
  const n = (v: number) => v.toFixed(2)
  const shape =
    `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}` +
    `A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}` +
    `V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`
  return hole ? `path(evenodd, 'M-9999 -9999H9999V9999H-9999Z${shape}')` : `path('${shape}')`
}

/**
 * Where an option's content sits, in its padding box: the plain content's box (fractional px;
 * offset* rounds) and the centre the ink copy lays its content out on (its padding-box copy, inside
 * the option's padding). They can differ by a fraction of a pixel, which the copy is moved by, or
 * the two would read as a ghost. Null before the content renders. `scale` is the track's scale on
 * screen.
 */
function contentCentres(button: HTMLElement, scale: number) {
  const plain = button.firstElementChild as HTMLElement | null
  if (!plain || !plain.offsetWidth) return null
  const outer = button.getBoundingClientRect()
  const inner = plain.getBoundingClientRect()
  const style = getComputedStyle(button)
  const pad = (side: string) => Number.parseFloat(style.getPropertyValue(`padding-${side}`)) || 0
  const innerW = button.clientWidth
  const innerH = button.clientHeight
  return {
    plain: {
      x: (inner.left + inner.width / 2 - outer.left) / scale - button.clientLeft,
      y: (inner.top + inner.height / 2 - outer.top) / scale - button.clientTop,
      width: inner.width / scale,
      height: inner.height / scale,
    },
    ink: {
      x: pad('left') + (innerW - pad('left') - pad('right')) / 2,
      y: pad('top') + (innerH - pad('top') - pad('bottom')) / 2,
    },
  }
}

type Drag = {
  pointer: number
  touch: boolean
  startX: number
  startY: number
  /** The latest pointer position (client px), for auto-scroll frames between moves. */
  clientX: number
  clientY: number
  /** Pressed on the pill itself (it lifts at once) rather than on another option. */
  onPill: boolean
  /** Pointer x less the pill centre when grabbed. */
  grab: number
  /** Past the slop: the pill follows the pointer. */
  active: boolean
  /** Pressed off the pill: it springs to the pointer before tracking it. */
  catching: boolean
  /** Reduced motion: the option under the pointer. */
  index: number
}

const COLLAPSE = springTiming(SPRINGS.snappy)

/** True when an element around `el` scrolls sideways and has more to show (segmented.css then
 * lets a swipe on the control pan it, and only the pill drags). */
/** Where `track` lies in `host` (px, unscaled): scrolled and padded as laid out. */
function trackOrigin(track: HTMLElement, host: HTMLElement | null) {
  if (!host) return { x: 0, y: 0 }
  const a = track.getBoundingClientRect()
  const b = host.getBoundingClientRect()
  const scale = host.offsetWidth > 0 ? b.width / host.offsetWidth : 1
  return { x: (a.left - b.left) / scale, y: (a.top - b.top) / scale }
}

function scrollsInParent(el: HTMLElement) {
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    const x = getComputedStyle(node).overflowX
    if ((x === 'auto' || x === 'scroll') && node.scrollWidth - node.clientWidth > 0.5) return true
  }
  return false
}

/**
 * One row of options and one moving pill: measuring, the pill and its glass lens, drag with rubber band and momentum snap, auto-scroll, one-row overflow with edge fades and
 * reveal, keyboard roving, right-to-left, badges, tones, reduced motion and solid glass.
 *
 * `semantics` makes it a radio group (`radio`, `aria-checked`) or a tab list (`tab`, `aria-selected`
 * and `aria-controls`); `layout`, `pill` and the host's CSS (sizes) make it a segmented control or
 * a tab bar.
 * `overflow="menu"` folds it, when its row has no room (fitted with the row's other foldable
 * controls, `useFitRow`), into the selected option plus a chevron that opens a radio menu.
 */
export function SelectionTrack<const T extends string>({
  value,
  onSelect,
  options,
  label,
  semantics = 'radio',
  layout = 'inline',
  disabled = false,
  equalWidth = false,
  draggable = true,
  overflow: overflowMode = 'scroll',
  className,
}: {
  /** The selected option's value. */
  value: T
  /** Called with the chosen value and what chose it: on every press, when a dragged pill is
   * released on another option, and on every arrow, Home or End key. */
  onSelect(value: NoInfer<T>, source: SelectionSource): void
  /** Options, in display order. */
  options: readonly SelectionOption<T>[]
  /** Accessible name of the group. */
  label: string
  /** `radio`: a radio group (also Up and Down keys). `tab`: a tab list (Left and Right only). */
  semantics?: SelectionSemantics
  /** `inline` icon, label, badge; `stacked` icon (badge on it) over the label. */
  layout?: SelectionLayout
  /** Disables every option. */
  disabled?: boolean
  /** Fills the width with equal options that ellipsize (never scrolls). */
  equalWidth?: boolean
  /** False: presses select but never pick up the pill. */
  draggable?: boolean
  /** When the options don't fit: `scroll` inside the track, or `menu`: fold into the selection and
   * a chevron that opens the options as a menu (never with `equalWidth`). */
  overflow?: SelectionOverflow
  /** Class name for the group (sizes and a background). */
  className?: string
}) {
  const group = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const lensRef = useRef<HTMLSpanElement>(null)
  const lensBodyRef = useRef<HTMLSpanElement>(null)
  const lensHostRef = useRef<HTMLDivElement>(null)
  const lensShineRef = useRef<HTMLSpanElement>(null)
  const lensLayer = useRef<GlassLensLayer | null>(null)
  /** Each option's content warp (its selected ink bent by the lens), by index. */
  const contentWarps = useRef<LensContentWarp[]>([])
  const reduced = useReducedMotion()
  // Pill: centre, width and top; press response: swell, lens (0 filled … 1 glass).
  const center = useMotionValue(0, 0.05)
  const width = useMotionValue(0, 0.05)
  const top = useMotionValue(0, 0.05)
  const press = useMotionValue(1, 0.0005)
  const lens = useMotionValue(0, 0.002)
  // The pill's jelly (indicator-jelly.ts): its stretch, squish and bulge as it travels or is dragged.
  const jelly = useRef<JellyDriver>(null as unknown as JellyDriver)
  if (!jelly.current) jelly.current = new JellyDriver()
  /** Held (pressed on the pill, or dragged): the lens shows whatever the pill does. */
  const held = useRef(false)
  /** Where the lens is heading: shown (1) or put away (0). */
  const lensUp = useRef(false)
  /** The frame loop running the jelly and the travel lift, while it runs. */
  const frames = useRef<(() => void) | null>(null)
  const layoutState = useRef({
    boxes: [] as Box[],
    spans: [] as SegmentSpan[],
    corner: 1,
    /** One option's mean width (px): the jelly's unit. */
    cell: 0,
    /** The end options' centres (px): where the jelly pins the leading edge. */
    first: 0,
    last: 0,
    /** The pill's drawn corner radius at rest (CSS), which the selected ink's clip follows. */
    pillRadius: Infinity,
    placed: false,
    /** The options are wider than the track: it scrolls. */
    overflow: false,
    rtl: false,
  })
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const autoFrame = useRef(0)
  /** The value last scrolled into view. */
  const revealed = useRef<T | undefined>(undefined)
  const menu = overflowMode === 'menu' && !equalWidth
  const [foldedState, setFolded] = useState(false)
  const folded = menu && foldedState
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuDir, setMenuDir] = useState<'ltr' | 'rtl'>('ltr')
  const [menuContainer, setMenuContainer] = useState<HTMLElement | null>()
  const boundary = useFloatingBoundary()
  const measuringRow = useRef<HTMLDivElement>(null)
  /** Focus follows the selection onto the capsule after a key changed it while folded. */
  const refocus = useRef(false)
  const live = useRef({ value, options, disabled, reduced, onSelect, equalWidth, draggable, folded })
  live.current = { value, options, disabled, reduced, onSelect, equalWidth, draggable, folded }

  const tab = semantics === 'tab'
  const stacked = layout === 'stacked'
  const enabled = options.filter((option) => !disabled && !option.disabled)
  const tabValue = enabled.some((option) => option.value === value) ? value : enabled[0]?.value
  const optionKey = options
    .map((option) => `${option.value}:${option.label}:${option.badge ?? ''}:${option.disabled ? 1 : 0}`)
    .join('|')

  const buttons = () =>
    trackRef.current ? [...trackRef.current.querySelectorAll<HTMLElement>(':scope > .lab-segmented-option')] : []

  /** Client point → the track's own pixels (undoes scaled ancestors, like a pressed bubble, and the
   * scroll: the track moves with it). */
  const local = (clientX: number, clientY: number) => {
    const el = trackRef.current!
    const rect = el.getBoundingClientRect()
    const scale = el.offsetWidth ? rect.width / el.offsetWidth : 1
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale }
  }

  /** Edge fades of a scrolling track: each edge fades in as content moves past it. The lens, under
   * the scroller, follows the track. */
  const onScroll = () => {
    fade()
    paint()
  }
  const fade = () => {
    const scroller = scrollerRef.current
    if (!scroller) return
    if (!layoutState.current.overflow) {
      scroller.style.removeProperty('--lab-segmented-fade-left')
      scroller.style.removeProperty('--lab-segmented-fade-right')
      return
    }
    const max = scroller.scrollWidth - scroller.clientWidth
    // Right-to-left scrollers run from -max (far left) to 0.
    const left = layoutState.current.rtl ? max + scroller.scrollLeft : scroller.scrollLeft
    const edges = scrollEdgeOpacities(left, max, SEGMENTED_FADE)
    scroller.style.setProperty('--lab-segmented-fade-left', String(edges.top))
    scroller.style.setProperty('--lab-segmented-fade-right', String(edges.bottom))
  }

  /** Scrolls the track (never the page) to show option `index` clear of the edge fades. */
  const reveal = (index: number, behavior: ScrollBehavior) => {
    if (!layoutState.current.overflow) return
    revealScrollChild(scrollerRef.current, buttons()[index], { block: false, behavior })
  }

  const measure = () => {
    const root = group.current
    const el = trackRef.current
    const scroller = scrollerRef.current
    if (!root || !el || !scroller) return
    const rect = el.getBoundingClientRect()
    const scale = el.offsetWidth ? rect.width / el.offsetWidth : 1
    const { options, disabled, equalWidth } = live.current
    const boxes = buttons().map((button) => {
      const r = button.getBoundingClientRect()
      return {
        x: (r.left - rect.left) / scale,
        y: (r.top - rect.top) / scale,
        w: r.width / scale,
        h: r.height / scale,
        border: button.clientLeft,
        content: contentCentres(button, scale),
      }
    })
    const state = layoutState.current
    state.boxes = boxes
    if (boxes.length) {
      const centres = boxes.map((box) => box.x + box.w / 2)
      state.cell = boxes.reduce((sum, box) => sum + box.w, 0) / boxes.length
      state.first = Math.min(...centres)
      state.last = Math.max(...centres)
      jelly.current.velocityScale = Math.max(0.5, Math.min(3, state.cell / 72))
    }
    state.spans = boxes.map((box, i) => ({
      start: box.x,
      width: box.w,
      disabled: disabled || !!options[i]?.disabled,
    }))
    const style = getComputedStyle(root)
    state.corner = parseFloat(style.getPropertyValue('--lab-corner-scale')) || 1
    const drawn = pillRef.current ? parseFloat(getComputedStyle(pillRef.current).borderTopLeftRadius) : NaN
    state.pillRadius = Number.isFinite(drawn) && drawn > 0 ? drawn / (press.get() || 1) : Infinity
    state.rtl = style.direction === 'rtl'
    const overflow = !equalWidth && overflowMode !== 'menu' && scroller.scrollWidth - scroller.clientWidth > 0.5
    const changed = overflow !== state.overflow
    state.overflow = overflow
    root.toggleAttribute('data-overflow', overflow)
    root.toggleAttribute('data-scroll-parent', scrollsInParent(root))
    fade()
    return changed
  }

  const paint = () => {
    const el = group.current
    const pillEl = pillRef.current
    const { boxes, corner, pillRadius } = layoutState.current
    if (!el || !pillEl || !boxes.length) return
    const height = boxes[0].h
    const w = width.get()
    const scale = press.get()
    // The pill at its rest size, deformed by the jelly (scaled about its centre, the centre shifted).
    const { cell, first, last } = layoutState.current
    const j = live.current.reduced || !cell ? JELLY_REST : jelly.current.shape(center.get() / cell, first / cell, last / cell)
    const rest = {
      x: center.get() + j.offsetX * w - (w * j.scaleX) / 2,
      y: top.get() + (height * (1 - j.scaleY)) / 2,
      width: w * j.scaleX,
      height: height * j.scaleY,
      radius: 0,
    }
    const shape = pressedShape(rest, scale, 0, 0)
    pillEl.style.transform = `translate(${shape.x}px, ${shape.y}px)`
    pillEl.style.width = `${shape.width}px`
    pillEl.style.height = `${shape.height}px`
    el.style.setProperty('--lab-segmented-press', String(scale))
    const lensAmount = Math.max(0, Math.min(1, lens.get()))
    el.style.setProperty('--lab-lens', String(lensAmount))
    // A tile-shaped pill (e.g. the ladder's shape tiles) is rounder than it is wide: clipping the
    // ink to a full capsule there cut the label off, so the clip follows the pill as drawn.
    const radius = Math.min((Math.min(shape.width, shape.height) / 2) * corner, pillRadius * scale)
    // Held, dragged or travelling, the pill turns into glass over the options: their icons, labels
    // and badges keep their size and read through it, bent at its rim like the rest of the backdrop
    // (its body, the veil and the shadow, lies under them). Liquid glass lifts out of the pill (from
    // its rest size: the lift is iOS's whole growth), past the track, its rim showing what lies just
    // beyond it, split into colour where the browser bends (iOS 26.2's measured lip,
    // LENS-MEASURED.md §7).
    const mode = lensMode()
    const lifts = mode === 'liquid'
    const glass = lensPillShape(rest, (Math.min(rest.width, rest.height) / 2) * corner, lensAmount, lifts, tab ? 'tab' : 'segmented')
    // The body and the glass lie in the lens host, under the scroller (its edge-fade mask would
    // keep the glass from the page): placed where the track is, scrolled.
    const origin = trackRef.current ? trackOrigin(trackRef.current, lensHostRef.current) : { x: 0, y: 0 }
    for (const part of [lensRef.current, lensBodyRef.current, lensShineRef.current]) {
      if (!part) continue
      const o = part === lensShineRef.current ? { x: 0, y: 0 } : origin
      part.style.transform = `translate(${glass.x + o.x}px, ${glass.y + o.y}px)`
      part.style.width = `${glass.width}px`
      part.style.height = `${glass.height}px`
      part.style.borderRadius = `${glass.radius}px`
    }
    lensLayer.current?.update(lensAmount, glass)
    // The glass is the press feedback: no focus ring around the option while it shows.
    el.toggleAttribute('data-lens', mode !== 'off' && lensAmount > 0.01)
    // The selected ink shows exactly inside the pill, or the lens while it shows (a label turns over
    // as either crosses it), and the plain content everywhere else (liquid_glass_widgets' tab bar:
    // the unselected layer clipped out of the lens, the selected one over the glass). The lens
    // bends that ink inward at its rim (`LensContentWarp`); the plain content's hole leaves the
    // backdrop warp only the bar and the page.
    const lensShows = mode !== 'off' && lensAmount > 0.001
    const cutShape = lensShows ? glass : { ...shape, radius }
    // The glass magnifies what it holds about its centre (LENS_CONTENT_MAGNIFY): the ink is scaled
    // there, so its cut and its warp are laid out in its own, unscaled pixels.
    const m = lensShows ? lensMagnify(lensAmount) : 1
    const optics = LENS_OPTICS
    const warps = contentWarps.current
    buttons().forEach((button, i) => {
      const box = boxes[i]
      if (!box) return
      const b = box.border
      // The copy moves onto the plain content's pixels; the cut is in each copy's own pixels.
      const t = box.content ? { x: box.content.plain.x - box.content.ink.x, y: box.content.plain.y - box.content.ink.y } : { x: 0, y: 0 }
      const cx = cutShape.x - (box.x + b) - t.x + cutShape.width / 2
      const cy = cutShape.y - (box.y + b) - t.y + cutShape.height / 2
      const ink = { x: cx - cutShape.width / 2 / m, y: cy - cutShape.height / 2 / m, width: cutShape.width / m, height: cutShape.height / m, radius: cutShape.radius / m }
      button.style.setProperty('--lab-segmented-clip', capsulePath(ink.x, ink.y, ink.width, ink.height, ink.radius))
      button.style.setProperty('--lab-segmented-ink-scale', m.toFixed(4))
      button.style.setProperty('--lab-segmented-ink-origin', `${cx}px ${cy}px`)
      const plain = box.content?.plain
      if (plain) {
        const px = cutShape.x - (box.x + b) - (plain.x - plain.width / 2)
        const py = cutShape.y - (box.y + b) - (plain.y - plain.height / 2)
        button.style.setProperty('--lab-segmented-hole', capsulePath(px, py, cutShape.width, cutShape.height, cutShape.radius, true))
      }
      if (!warps[i]) warps[i] = new LensContentWarp(optics)
      const inkEl = button.querySelector<HTMLElement>(':scope > .lab-segmented-ink')
      const filter = inkEl && lensShows ? warps[i].update(inkEl, ink, lensAmount, m) : (warps[i].dispose(), '')
      button.style.setProperty('--lab-segmented-warp', filter || 'none')
      button.style.setProperty('--lab-segmented-ink-shift', `${t.x}px ${t.y}px`)
    })
  }

  useLayoutEffect(() => {
    const el = lensRef.current
    if (!el) return
    // The selection's own lens: a clear capsule with iOS's measured lip and rim colour split, its
    // body under the options.
    const layer = new GlassLensLayer(el, 'pill', false, lensBodyRef.current, LENS_OPTICS, lensShineRef.current)
    lensLayer.current = layer
    return () => {
      layer.dispose()
      lensLayer.current = null
      for (const warp of contentWarps.current) warp.dispose()
      contentWarps.current = []
    }
  }, [])

  useLayoutEffect(() => {
    const values = [center, width, top, press, lens]
    const off = values.map((motion) => motion.subscribe(paint))
    // While dragged, the width follows the centre: one option's width to the next.
    off.push(
      center.subscribe((c) => {
        if (drag.current?.active) width.set(segmentedPillWidth(c, layoutState.current.spans))
      })
    )
    return () => off.forEach((unsubscribe) => unsubscribe())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selectedIndex = () => live.current.options.findIndex((option) => option.value === live.current.value)

  /** The pill is on its way to an option, farther than LGW's 0.05 of the track (`isMoving`). */
  const travelling = () => {
    const { cell, boxes } = layoutState.current
    return center.isAnimating() && Math.abs(center.get() - center.getTarget()) > 0.025 * Math.max(1, boxes.length - 1) * cell
  }

  /** Shows the lens while the pill is held or travelling (liquid_glass_widgets: `_isDown || isMoving`):
   * a tap on another option lifts the glass out of the pill, carries it over and sets it down. */
  const liftLens = () => {
    const up = held.current || (!live.current.reduced && travelling())
    if (up === lensUp.current) return
    lensUp.current = up
    void lens.animateTo(up ? 1 : 0, { spring: SPRINGS.snappy })
  }

  /** Runs the jelly and the travel lift every frame until the pill is still and let go. */
  const wake = () => {
    if (frames.current) return
    frames.current = onAnimationFrame((time) => {
      const { cell } = layoutState.current
      if (cell) jelly.current.advance(center.get() / cell, time / 1000)
      liftLens()
      paint()
      if (!jelly.current.active && !center.isAnimating() && !drag.current) {
        frames.current?.()
        frames.current = null
      }
    })
  }
  useEffect(
    () => () => {
      frames.current?.()
      frames.current = null
    },
    []
  )

  /** Springs (or, with reduced motion or before the first placement, jumps) the pill onto `index`;
   * `travel`: a new trip (a tap, a key, the owner), which starts the jelly's travel pulse. */
  const moveTo = (index: number, spring: Spring, travel = true) => {
    const box = layoutState.current.boxes[index]
    const pillEl = pillRef.current
    if (!box || !pillEl) {
      pillEl?.setAttribute('data-hidden', '')
      return
    }
    pillEl.removeAttribute('data-hidden')
    const instant = live.current.reduced || !layoutState.current.placed
    layoutState.current.placed = true
    const target = box.x + box.w / 2
    const { cell } = layoutState.current
    if (cell) {
      if (instant) jelly.current.snap(target / cell)
      else if (travel) jelly.current.travel(target / cell, center.get() / cell, performance.now() / 1000)
    }
    void center.animateTo(target, { spring, instant })
    void width.animateTo(box.w, { spring, instant })
    void top.animateTo(box.y, { spring, instant })
    if (!instant) wake()
    paint()
  }

  // Follow the selection and the layout (option text, density, container width).
  const selected = options.findIndex((option) => option.value === value)
  useLayoutEffect(() => {
    measure()
    if (drag.current?.active) return
    // Whatever chose it (a press, a key, a release, the owner), a new selection scrolls into view;
    // new labels or counts leave the scroll where the person put it.
    if (revealed.current !== value) {
      revealed.current = value
      reveal(selected, layoutState.current.placed ? 'smooth' : 'instant')
    }
    const box = layoutState.current.boxes[selected]
    // A released pill already heading here keeps its release spring.
    if (box && center.isAnimating() && Math.abs(center.getTarget() - (box.x + box.w / 2)) < 0.5) return
    moveTo(selected, SPRINGS.snappy)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, optionKey, equalWidth, disabled, reduced])

  useLayoutEffect(() => {
    const el = group.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      const overflowChanged = measure()
      if (drag.current?.active) return
      const index = selectedIndex()
      if (overflowChanged) reveal(index, 'instant')
      if (center.isAnimating()) moveTo(index, SPRINGS.snappy, false)
      else {
        // At rest: snap to the new geometry without animating a resize (a folding track's options
        // spring their own widths; the pill follows them frame by frame).
        const box = layoutState.current.boxes[index]
        if (!box) return moveTo(index, SPRINGS.snappy)
        center.set(box.x + box.w / 2)
        width.set(box.w)
        top.set(box.y)
      }
    })
    observer.observe(el)
    if (trackRef.current) observer.observe(trackRef.current)
    for (const button of buttons()) observer.observe(button)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionKey])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', onScroll)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pressIn = () => {
    if (live.current.reduced) return
    group.current?.setAttribute('data-pressed', '')
    void press.animateTo(GLASS_PRESS_SCALE, { spring: SPRINGS.snappy })
    held.current = true
    liftLens()
  }
  const pressOut = () => {
    group.current?.removeAttribute('data-pressed')
    void press.animateTo(1, { spring: SPRINGS.bouncy })
    held.current = false
    liftLens()
  }

  /** Reports a released choice; if the owner keeps the old value, the pill goes back to it. */
  const commit = (index: number) => {
    const option = live.current.options[index]
    if (!option || option.value === live.current.value) return
    live.current.onSelect(option.value, 'drag')
    requestAnimationFrame(() => {
      if (!drag.current && live.current.value !== option.value) moveTo(selectedIndex(), SPRINGS.snappy)
    })
  }

  const detach = useRef<() => void>(() => {})
  useEffect(
    () => () => {
      detach.current()
      cancelAnimationFrame(autoFrame.current)
    },
    []
  )

  /** Moves a dragged pill to the pointer. `auto`: an auto-scroll frame moved the track under a
   * still pointer, so the pill springs after it instead of tracking pointer samples. */
  const follow = (d: Drag, time: number, auto: boolean) => {
    const point = local(d.clientX, d.clientY)
    const { spans, boxes } = layoutState.current
    if (live.current.reduced) {
      // No sliding: the pill sits on the option under the pointer.
      const index = segmentIndexAt(point.x, spans)
      if (index >= 0 && !spans[index].disabled && index !== d.index) {
        d.index = index
        center.set(boxes[index].x + boxes[index].w / 2)
        width.set(boxes[index].w)
      }
      return
    }
    const target = segmentedDragCenter(point.x, d.grab, spans)
    if (d.catching || auto) {
      void center.animateTo(target, { spring: SPRINGS.interactive })
      if (d.catching && Math.abs(center.get() - target) < 1) d.catching = false
    } else center.track(target, time)
    paint()
  }

  /** While a pill is dragged, a pointer near an edge of a scrolling track scrolls it. */
  const autoScroll = () => {
    if (autoFrame.current) return
    let last = performance.now()
    const frame = (now: number) => {
      const d = drag.current
      const scroller = scrollerRef.current
      if (!d?.active || !scroller) {
        autoFrame.current = 0
        return
      }
      autoFrame.current = requestAnimationFrame(frame)
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (!layoutState.current.overflow) return
      const rect = scroller.getBoundingClientRect()
      const scale = scroller.offsetWidth ? rect.width / scroller.offsetWidth : 1
      const speed = segmentedAutoScrollSpeed((d.clientX - rect.left) / scale, 0, scroller.clientWidth)
      if (!speed) return
      const before = scroller.scrollLeft
      scroller.scrollLeft = before + speed * dt
      if (scroller.scrollLeft !== before) follow(d, now, true)
    }
    autoFrame.current = requestAnimationFrame(frame)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (live.current.disabled || !live.current.draggable || live.current.folded || event.button > 0 || drag.current || !group.current)
      return
    measure()
    const { spans, boxes, overflow } = layoutState.current
    if (!boxes.length) return
    const point = local(event.clientX, event.clientY)
    const index = segmentIndexAt(point.x, spans)
    if (index < 0 || spans[index].disabled) return
    const onPill = index === selectedIndex() && !center.isAnimating()
    const touch = event.pointerType === 'touch'
    // Where the row scrolls sideways (its own track, or a row it sits in, like an orders status
    // strip), only the pill drags: a press anywhere else scrolls (a tap still selects).
    const nested = scrollsInParent(group.current)
    group.current.toggleAttribute('data-scroll-parent', nested)
    if (!onPill && (overflow || nested)) return
    drag.current = {
      pointer: event.pointerId,
      touch,
      startX: event.clientX,
      startY: event.clientY,
      clientX: event.clientX,
      clientY: event.clientY,
      onPill,
      grab: onPill ? point.x - center.get() : 0,
      active: false,
      catching: !onPill,
      index,
    }
    if (onPill) pressIn()
    const move = (e: globalThis.PointerEvent) => onPointerMove(e)
    const up = (e: globalThis.PointerEvent) => onPointerEnd(e, false)
    const cancel = (e: globalThis.PointerEvent) => onPointerEnd(e, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    detach.current = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      detach.current = () => {}
    }
  }

  const onPointerMove = (event: globalThis.PointerEvent) => {
    const d = drag.current
    if (!d || event.pointerId !== d.pointer || !group.current) return
    const dx = event.clientX - d.startX
    const dy = event.clientY - d.startY
    d.clientX = event.clientX
    d.clientY = event.clientY
    if (!d.active) {
      if (Math.abs(dx) < (d.touch ? SEGMENTED_SLOP.touch : SEGMENTED_SLOP.mouse) || Math.abs(dx) < Math.abs(dy)) return
      d.active = true
      group.current.setAttribute('data-dragging', '')
      if (!d.onPill) pressIn()
      const { cell } = layoutState.current
      if (cell && !live.current.reduced) jelly.current.grab(center.get() / cell, event.timeStamp / 1000)
      wake()
      autoScroll()
    }
    event.preventDefault()
    follow(d, event.timeStamp, false)
  }

  const onPointerEnd = (event: globalThis.PointerEvent, cancelled: boolean) => {
    const d = drag.current
    if (!d || event.pointerId !== d.pointer) return
    detach.current()
    drag.current = null
    cancelAnimationFrame(autoFrame.current)
    autoFrame.current = 0
    group.current?.removeAttribute('data-dragging')
    pressOut()
    if (!d.active) return
    // The click that ends a drag is not a press.
    suppressClick.current = true
    setTimeout(() => (suppressClick.current = false), 0)
    const { spans } = layoutState.current
    const index = cancelled
      ? selectedIndex()
      : live.current.reduced
        ? d.index
        : segmentedSnapIndex(center.get(), center.getVelocity(event.timeStamp), spans)
    const target = index >= 0 ? index : selectedIndex()
    const { cell, boxes } = layoutState.current
    const box = boxes[target]
    if (cell && box) jelly.current.release(center.get() / cell, (box.x + box.w / 2) / cell, performance.now() / 1000)
    moveTo(target, SPRINGS.release, false)
    if (!cancelled) commit(target)
  }

  const openMenu = () => {
    if (!group.current) return
    setMenuDir(getComputedStyle(group.current).direction === 'rtl' ? 'rtl' : 'ltr')
    setMenuOpen(true)
  }

  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    const rtl = !!group.current && getComputedStyle(group.current).direction === 'rtl'
    const index = enabled.findIndex((option) => option.value === value)
    // Folded: Up and Down open the menu (a pop-up button); Left, Right, Home and End still step
    // through the options without opening it.
    if (folded && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      openMenu()
      return
    }
    const target = selectionKeyTarget(event.key, index, enabled.length, rtl, folded ? 'tab' : semantics)
    if (target === null) return
    event.preventDefault()
    const next = enabled[target]
    if (folded) {
      refocus.current = true
      onSelect(next.value, 'key')
      return
    }
    onSelect(next.value, 'key')
    const position = options.findIndex((option) => option.value === next.value)
    const button = buttons()[position]
    // The track scrolls the option into view as the selection follows (see above); an enclosing
    // scroll area shows the track.
    button?.focus({ preventScroll: true })
    revealScrollChild(group.current?.closest<HTMLElement>('.lab-scroll-viewport'), button, {
      inline: false,
    })
  }

  // Folding into a menu: hidden copies of the options give the unfolded and folded widths, and
  // the row (with its other foldable controls) decides when there is no room.
  const { measurements } = useMeasuredActions(group, measuringRow, `${optionKey}|${menu}`)
  // Inside a Dock the parent says how much it can give (like ActionsBar); elsewhere the row decides.
  const room = useActionsWidth()
  // The first fit after mounting lands at once: a control that mounts into a narrow row is folded
  // from its first frames, never seen folding (its glass stretched across the unfolded width).
  const fitted = useRef(false)
  const [foldInstant, setFoldInstant] = useState(true)
  useFitRow(group, menu, {
    room,
    widths: () => {
      const scroller = scrollerRef.current
      const row = measuringRow.current
      if (!measurements || !scroller || !row) return null
      const list = live.current.options
      const widths = list.map((option) => measurements.widths.get(option.value) ?? 0)
      if (!widths.length || widths.some((width) => !width)) return null
      const style = getComputedStyle(scroller)
      const inset = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      const index = Math.max(0, list.findIndex((option) => option.value === live.current.value))
      return {
        full: widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1) + inset,
        compact: widths[index] + measurements.overflowWidth + inset,
      }
    },
    fold: (next) => {
      if (!fitted.current) {
        fitted.current = true
        requestAnimationFrame(() => requestAnimationFrame(() => setFoldInstant(false)))
      }
      setFolded(next)
      if (!next) setMenuOpen(false)
    },
  })
  useEffect(() => {
    if (menu) scheduleFitRows()
  }, [menu, measurements, value, room])
  // While it folds or unfolds, the bubble around it follows its size instead of springing after it.
  const foldedBefore = useRef(folded)
  useLayoutEffect(() => {
    const root = group.current
    if (!root || foldedBefore.current === folded) return
    foldedBefore.current = folded
    root.setAttribute(GLASS_FOLLOW_ATTRIBUTE, '')
    const timer = setTimeout(() => root.removeAttribute(GLASS_FOLLOW_ATTRIBUTE), COLLAPSE.duration + 50)
    return () => {
      clearTimeout(timer)
      root.removeAttribute(GLASS_FOLLOW_ATTRIBUTE)
    }
  }, [folded])
  useLayoutEffect(() => {
    if (menu) setMenuContainer(group.current?.closest('dialog') ?? boundary)
  }, [menu, boundary])
  // The menu opens on the chosen option, like a pop-up button (Radix focuses the first one).
  const menuContent = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!menuOpen || !folded) return
    const frame = requestAnimationFrame(() =>
      menuContent.current
        ?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]')
        ?.focus({ preventScroll: true })
    )
    return () => cancelAnimationFrame(frame)
  }, [menuOpen, folded])
  useLayoutEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    buttons()[selected]?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])

  // Stacked, the badge sits on the icon (or after a label with no icon). The selected option of a
  // track that can fold into a menu carries the chevron (shown only while folded).
  const renderContent = (option: SelectionOption<T>, chevron: boolean): ReactNode => {
    const badgeOnIcon = stacked && !!option.icon
    const badge = option.badge ? <span className="lab-segmented-badge">{option.badge}</span> : null
    return (
      <>
        {option.icon && (
          <span className="lab-segmented-icon" data-tone={option.tone} aria-hidden="true">
            {option.icon}
            {badgeOnIcon && badge}
          </span>
        )}
        <span className="lab-segmented-label">{option.label}</span>
        {!badgeOnIcon && badge}
        {chevron && (
          <span className="lab-segmented-chevron" aria-hidden="true">
            <F7ChevronDown />
          </span>
        )}
      </>
    )
  }
  return (
    <div
      ref={group}
      className={cn('lab-segmented', className)}
      data-equal-width={equalWidth || undefined}
      data-layout={layout}
      data-overflow-mode={menu ? 'menu' : undefined}
      data-menu-folded={folded || undefined}
      // A press here lifts the pill, not the glass bubble around the track; a tab bar's still glows
      // under the held tab (the bar keeps its size: only the lens grows).
      data-glass-own-press={tab ? 'glow' : ''}
      // Folded, the capsule is a pop-up button; the radios live in its menu.
      role={folded ? 'group' : tab ? 'tablist' : 'radiogroup'}
      aria-label={label}
      aria-disabled={disabled || undefined}
      style={
        menu
          ? ({
              '--lab-segmented-fold-ease': COLLAPSE.easing,
              '--lab-segmented-fold-duration': foldInstant ? '0ms' : `${COLLAPSE.duration}ms`,
            } as CSSProperties)
          : undefined
      }
      onKeyDown={navigate}
      onPointerDown={onPointerDown}
      onClickCapture={(event) => {
        if (!suppressClick.current) return
        event.preventDefault()
        event.stopPropagation()
      }}
      data-lab-corners
    >
      {/* The lens's body (veil, shade, shadow) and glass, under the track and outside the scroller:
      glass under its edge-fade mask would bend only the options, never the bar and the page. */}
      <div ref={lensHostRef} className="lab-segmented-lens-host" aria-hidden="true">
        <span ref={lensBodyRef} className="lab-lens-body lab-segmented-lens-body" aria-hidden="true" data-hidden="" />
        <span ref={lensRef} className="lab-lens lab-segmented-lens" aria-hidden="true" data-hidden="" />
      </div>
      {/* Scrolls when the options don't fit; the track holds the options and the pill. */}
      <div ref={scrollerRef} className="lab-segmented-scroller">
        <div ref={trackRef} className="lab-segmented-track" style={{ '--lab-segmented-count': options.length } as CSSProperties}>
          <span ref={pillRef} className="lab-segmented-pill" aria-hidden="true" data-hidden="">
            <span className="lab-segmented-fill" />
          </span>
          {options.map((option) => {
            const isSelected = option.value === value
            const content = renderContent(option, menu && isSelected)
            // Folded: the selected option is the capsule that opens the menu; the rest fold away.
            const trigger = folded && isSelected
            const name = option.badge ? `${option.label}, ${option.badge}` : undefined
            return (
              <Button
                key={option.value}
                id={option.id}
                variant="ghost"
                appearance="toolbar"
                controlSize="regular"
                className="lab-segmented-option"
                role={trigger ? undefined : tab ? 'tab' : 'radio'}
                aria-checked={tab || trigger ? undefined : isSelected}
                aria-selected={tab && !trigger ? isSelected : undefined}
                aria-controls={trigger ? undefined : option.controls}
                aria-haspopup={trigger ? 'menu' : undefined}
                aria-expanded={trigger ? menuOpen : undefined}
                aria-label={trigger ? `${label}: ${name ?? option.label}` : name}
                data-selected={isSelected || undefined}
                // Folding springs max-width from the option's own width, never from a far cap.
                style={
                  menu && measurements?.widths.get(option.value)
                    ? ({ '--lab-segmented-natural': `${measurements.widths.get(option.value)}px` } as CSSProperties)
                    : undefined
                }
                inert={folded && !isSelected ? true : undefined}
                tabIndex={folded ? (isSelected ? 0 : -1) : option.value === tabValue ? 0 : -1}
                disabled={disabled || option.disabled}
                onClick={() => (trigger ? openMenu() : onSelect(option.value, 'press'))}
              >
                <span className="lab-segmented-content">{content}</span>
                {/* The selected ink, cut to the pill's shape as it passes. */}
                <span className="lab-segmented-content lab-segmented-ink" aria-hidden="true">
                  {content}
                </span>
              </Button>
            )
          })}
          {/* Its shine (rim light, glow) over everything: the options under the glass are lit by it. */}
          <span ref={lensShineRef} className="lab-lens-shine lab-segmented-lens-shine" aria-hidden="true" data-hidden="" />
        </div>
      </div>
      {menu && (
        <>
          {/* Real options, inert and hidden, keep font/zoom measurement exact (like ActionsBar). */}
          <div className="lab-segmented-measure" aria-hidden="true" inert>
            <div ref={measuringRow} className="lab-segmented-track" style={{ '--lab-segmented-count': options.length } as CSSProperties}>
              {options.map((option) => (
                <Button
                  key={option.value}
                  variant="ghost"
                  appearance="toolbar"
                  controlSize="regular"
                  className="lab-segmented-option"
                  tabIndex={-1}
                  data-lab-action-id={option.value}
                >
                  <span className="lab-segmented-content">{renderContent(option, false)}</span>
                </Button>
              ))}
              <span className="lab-segmented-chevron" data-lab-overflow-measure="">
                <F7ChevronDown />
              </span>
            </div>
          </div>
          <DropdownMenu.Root modal={false} open={folded && menuOpen} onOpenChange={setMenuOpen} dir={menuDir}>
            {/* The menu grows out of the whole capsule. */}
            <DropdownMenu.Trigger asChild>
              <span className="lab-segmented-menu-anchor" aria-hidden="true" tabIndex={-1} />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal container={menuContainer}>
              <MenuSurface asChild>
                <DropdownMenu.Content
                  className="lab-actions-menu lab-segmented-menu"
                  aria-label={label}
                  {...(menuContainer ? { collisionBoundary: menuContainer } : {})}
                  ref={menuContent}
                  onCloseAutoFocus={(event) => {
                    event.preventDefault()
                    buttons()[selectedIndex()]?.focus({ preventScroll: true })
                  }}
                >
                  <DropdownMenu.RadioGroup value={value} onValueChange={(next) => onSelect(next as T, 'press')}>
                    {options.map((option) => (
                      <DropdownMenu.RadioItem
                        key={option.value}
                        value={option.value}
                        disabled={disabled || option.disabled}
                        className="lab-actions-menu__item"
                        data-lab-corners
                        textValue={option.label}
                      >
                        <span className="lab-actions-menu__leading" aria-hidden="true">
                          <DropdownMenu.ItemIndicator>
                            <F7Checkmark size={18} />
                          </DropdownMenu.ItemIndicator>
                        </span>
                        {option.icon && (
                          <span className="lab-segmented-icon" data-tone={option.tone} aria-hidden="true">
                            {option.icon}
                          </span>
                        )}
                        <span className="lab-actions-menu__label">{option.label}</span>
                        {option.badge && <span className="lab-segmented-badge">{option.badge}</span>}
                      </DropdownMenu.RadioItem>
                    ))}
                  </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
              </MenuSurface>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </>
      )}
    </div>
  )
}

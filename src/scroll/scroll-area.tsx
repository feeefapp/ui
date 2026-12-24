'use client'

import {
  createContext,
  forwardRef,
  useContext,
  useMemo,
  useRef,
  useLayoutEffect,
  useState,
  useImperativeHandle,
  type ReactNode,
  type HTMLAttributes,
  type CSSProperties,
  type RefObject,
} from 'react'
import { cn } from '../utils'
import { GlassBar } from '../glass/container'
import { ScrollGradientOverlay } from './gradient-overlay'
import { scrollContentReserve } from './metrics'
import { useShellGap } from './shell-gap'
import { PullRefreshIndicator, usePullToRefresh, type RefreshController } from './pull-refresh'
import './scroll.css'

export type ScrollAreaProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The scrolling content. */
  children: ReactNode
  /** Chrome floating over the top edge (toolbar, filter bar). Its height is reserved as top padding. */
  top?: ReactNode
  /** Chrome floating over the bottom edge (usually a Dock). Its height is reserved as bottom padding. */
  bottom?: ReactNode
  /** Accessible name of the scroll region. */
  label: string
  /** Space in px between a float and the area's edges; also added above and below it in the reservation. Default: the shell gap G (`--lab-shell-gap`, 8). */
  edgeGap?: number
  /** Space in px between a float and the area's sides, when it differs from `edgeGap` (a scaffold's app bar uses `--lab-toolbar-inset`). */
  sideGap?: number
  /** Content padding in px: inline sides, and top/bottom when no float is present. Default: the shell gap G (`--lab-shell-gap`, 8); cards bring their own inner padding. */
  contentPadding?: number
  /** Paints the dithered edge washes that fade content under the floats. */
  gradient?: boolean
  /** The children fill the area, under its floats, and bring the scroll area that reserves them. */
  bleed?: boolean
  /** Top wash height in px. Defaults to the top float's height plus two edge gaps, at least 100. */
  topFadeHeight?: number
  /** Bottom wash height in px. Defaults to the bottom float's height plus two edge gaps, at least 140. */
  bottomFadeHeight?: number
  /** Attributes/events for the actual scroll viewport; the forwarded ref points here too. */
  viewportProps?: HTMLAttributes<HTMLDivElement>
  /**
   * Turns on pull to refresh: on a touch screen, pulling down at the top past the threshold runs
   * it, and the content stays open over a loader until the promise settles. A mouse never pulls,
   * so also offer a Refresh button (`refreshController`).
   */
  onRefresh?: () => Promise<unknown>
  /** Runs `onRefresh` from code with the same loader and announcements, for a Refresh button. */
  refreshController?: RefreshController
}

/** Registers a scrolling element with the container that coupled its scroll; returns the release. */
export type ScrollClaim = (scroller: HTMLElement) => () => void

/**
 * Hands a container's scroll to the content: a `Sheet` with `ownScroll` provides it, and the
 * outermost scroller below that claims it (every `ScrollArea` does; other scrolling elements call
 * `useScrollAreaPrimary`), so a drag over the content grows the sheet before it scrolls. The twin
 * of Flutter's `ScrollAreaPrimary`.
 */
export const ScrollAreaPrimary = createContext<ScrollClaim | null>(null)

export const NO_INSET = { top: 0, bottom: 0 }

/**
 * What a container floats over content that fills it (a `Sheet` with `bleed`: its header and dock),
 * in px. The next `ScrollArea` below reserves it, over its own floats; what opens from there (a menu,
 * another sheet) starts at none again. The twin of Flutter's `ScrollOverlayInset`.
 */
export const ScrollOverlayInset = createContext(NO_INSET)

/**
 * Offers the element in `ref` as the scroll of the container above that hands one down
 * (`ScrollAreaPrimary`): `ScrollArea` calls it for its viewport; call it for any other element
 * that scrolls vertically on its own. The outermost claimant wins.
 */
export function useScrollAreaPrimary(ref: RefObject<HTMLElement | null>): void {
  const claim = useContext(ScrollAreaPrimary)
  useLayoutEffect(() => {
    const el = ref.current
    if (claim && el) return claim(el)
  }, [claim, ref])
}

/**
 * Full-bleed scroll viewport with local floating chrome, measured spacers and edge washes. Fills its
 * parent, which must have a bounded height. The forwarded ref points at the scrolling element.
 */
export const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(function ScrollArea(
  {
    children,
    top,
    bottom,
    label,
    edgeGap: edgeGapProp,
    sideGap,
    contentPadding: contentPaddingProp,
    gradient = true,
    bleed = false,
    topFadeHeight,
    bottomFadeHeight,
    viewportProps,
    onRefresh,
    refreshController,
    className,
    style,
    ...props
  },
  ref
) {
  const root = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const shellGap = useShellGap(root)
  const edgeGap = edgeGapProp ?? shellGap,
    contentPadding = contentPaddingProp ?? shellGap
  const over = useContext(ScrollOverlayInset)
  const topRef = useRef<HTMLDivElement>(null),
    bottomRef = useRef<HTMLDivElement>(null)
  const [heights, setHeights] = useState({ top: 0, bottom: 0 })
  useImperativeHandle(ref, () => viewport.current!, [])
  const refresh = usePullToRefresh(viewport, onRefresh, refreshController)
  useScrollAreaPrimary(viewport)
  useLayoutEffect(() => {
    const measure = () => {
      const next = {
        top: topRef.current?.offsetHeight ?? 0,
        bottom: bottomRef.current?.offsetHeight ?? 0,
      }
      setHeights((previous) =>
        previous.top === next.top && previous.bottom === next.bottom ? previous : next
      )
    }
    const resize = new ResizeObserver(measure)
    if (topRef.current) resize.observe(topRef.current)
    if (bottomRef.current) resize.observe(bottomRef.current)
    measure()
    return () => resize.disconnect()
  }, [Boolean(top), Boolean(bottom)])

  const reserve = (height: number) => scrollContentReserve(height, edgeGap, bleed ? 0 : contentPadding)
  const topReserve = reserve(heights.top),
    bottomReserve = reserve(heights.bottom)
  const inset = useMemo(
    () => (bleed ? { top: topReserve, bottom: bottomReserve } : NO_INSET),
    [bleed, topReserve, bottomReserve]
  )

  return (
    <div
      {...props}
      ref={root}
      className={cn('lab-scroll-area', className)}
      data-bottom={bottom ? '' : undefined}
      data-bleed={bleed ? '' : undefined}
      style={
        {
          ...style,
          '--lab-scroll-gap': `${Math.max(0, edgeGap)}px`,
          ...(sideGap === undefined ? {} : { '--lab-scroll-side-gap': `${Math.max(0, sideGap)}px` }),
          '--lab-scroll-padding': `${Math.max(0, contentPadding)}px`,
          '--lab-scroll-over-top': `${over.top}px`,
          '--lab-scroll-over-bottom': `${over.bottom}px`,
          '--lab-scroll-top-reserve': `${topReserve + over.top}px`,
          '--lab-scroll-bottom-reserve': `${bottomReserve + over.bottom}px`,
        } as CSSProperties
      }
    >
      {top && (
        <div ref={topRef} className="lab-scroll-float lab-scroll-float--top">
          <ScrollOverlayInset.Provider value={NO_INSET}>
            <GlassBar>{top}</GlassBar>
          </ScrollOverlayInset.Provider>
        </div>
      )}
      <div
        {...viewportProps}
        ref={viewport}
        className={cn('lab-scroll-viewport', viewportProps?.className)}
        role={viewportProps?.role ?? 'region'}
        aria-label={viewportProps?.['aria-label'] ?? label}
        tabIndex={viewportProps?.tabIndex ?? 0}
      >
        <div className="lab-scroll-content">
          <ScrollOverlayInset.Provider value={inset}>{children}</ScrollOverlayInset.Provider>
        </div>
      </div>
      {gradient && !bleed && (
        <ScrollGradientOverlay
          viewport={viewport}
          topHeight={(topFadeHeight ?? Math.max(100, heights.top + edgeGap * 2)) + over.top}
          bottomHeight={(bottomFadeHeight ?? Math.max(140, heights.bottom + edgeGap * 2)) + over.bottom}
        />
      )}
      {/* Over the washes, under the floats. */}
      {onRefresh && <PullRefreshIndicator pull={refresh.pull} state={refresh.state} />}
      {bottom && (
        <div ref={bottomRef} className="lab-scroll-float lab-scroll-float--bottom">
          <ScrollOverlayInset.Provider value={NO_INSET}>
            <GlassBar>{bottom}</GlassBar>
          </ScrollOverlayInset.Provider>
        </div>
      )}
    </div>
  )
})

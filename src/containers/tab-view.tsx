'use client'

import * as React from 'react'
import { useI18n } from '../i18n'
import { F7Search } from '../icons'
import { GlassGroup } from '../scaffold'
import { MotionValue, prefersReducedMotion } from '../physics/motion-value'
import { SelectionTrack, type SelectionSource } from '../primitives/selection-track'
import { cn } from '../utils'
import './tab-view.css'
import { GlassBar, GlassScope } from '../glass/container'
import { GlassContext } from '../glass/context'
import { SPRINGS } from '../physics/spring'
import { compactGeometry, compactScroll, minimizeGeometry, minimizeProgress, type CompactScroll, type MinimizeBoxes } from './tab-view-minimize'

export type Tab = {
  /** Stable id; also the value of `value`. */
  id: string
  /** Short label in sentence case (one word is best). */
  label: string
  /** Icon shown above (phones) or before (wide) the label. */
  icon: React.ReactNode
  /** A short count on the icon's corner for something that needs action, e.g. unconfirmed orders
   * ("8"). It is part of the tab's accessible name ("Orders, 8"). */
  badge?: string
  /** The tab's content, usually a NavigationStack. It stays mounted while other tabs show. */
  content: React.ReactNode
}

export type TabViewProps = {
  /** 2–5 top-level destinations. */
  tabs: readonly Tab[]
  /** Selected tab id (controlled). */
  value: string
  /** Called when the person picks another tab: a tap, a drag of the selection released on it, or an
   * arrow, Home or End key (tabs activate as the keyboard reaches them). */
  onChange: (id: string) => void
  /**
   * Called when the person picks the tab that is already selected: pop its stack to the root,
   * or (the default) scroll its content back to the top.
   */
  onReselect?: (id: string) => void
  /**
   * `scroll` (default): the bar shrinks to the selected tab while content scrolls down and comes
   * back on scroll up or a tap, like iOS 26. `compact`: scrolling down shrinks the whole bar a
   * little (its labels fade, its icons centre, every tab stays tappable) and scrolling up grows it
   * back, each a spring to the end (phones only: the wide bar keeps its labels). `never` keeps it full.
   */
  minimize?: 'scroll' | 'compact' | 'never'
  /** A persistent control beside the tabs (a mini player, a call in progress). Sits above the bar, as
   * wide as the bar and the search bubble together, and between them when minimized. */
  accessory?: React.ReactNode
  /**
   * A tab with the search role (iOS 26): its own round glass bubble after the bar, which stays a
   * small circle at the trailing edge when the bar minimizes. Selecting it shows its content like
   * any tab; `icon` defaults to a magnifying glass.
   */
  search?: Omit<Tab, 'icon' | 'badge'> & { icon?: React.ReactNode }
  /** Accessible name of the tab bar. */
  label?: string
  className?: string
}

/**
 * App-level tabs, like iOS: each tab keeps its own content (and stack) alive, a floating glass
 * tab bar switches between them, and while the person scrolls down it shrinks to the selected
 * tab so content gets the screen. Picking the current tab again returns it to the top.
 *
 * The bar is a segmented control with tab semantics (the shared selection track): press the
 * selected tab and it becomes a glass lens you can drag across the tabs; the tab under it on
 * release is chosen. Tabs can carry a count (`badge`).
 */
export function TabView({
  tabs,
  value,
  onChange,
  onReselect,
  minimize = 'scroll',
  accessory,
  search,
  label,
  className,
}: TabViewProps) {
  const { t } = useI18n()
  const id = React.useId()
  const root = React.useRef<HTMLDivElement>(null)
  const chrome = React.useRef<HTMLDivElement>(null)
  const panels = React.useRef(new Map<string, HTMLElement>())
  const [minimized, setMinimized] = React.useState(false)
  const [visited, setVisited] = React.useState(() => new Set([value]))
  if (!visited.has(value)) setVisited(new Set(visited).add(value))
  // While the search tab shows, the bar stays full: no tab of its own is selected to fold to.
  const searching = search !== undefined && value === search.id
  const panes: readonly (Omit<Tab, 'icon'> & { icon?: React.ReactNode })[] = search ? [...tabs, search] : tabs

  // The bar's own height becomes extra bottom space for every scroll area inside the tabs.
  React.useLayoutEffect(() => {
    const el = chrome.current,
      host = root.current
    if (!el || !host) return
    // Measured only while full: shrinking the reserve would clamp scroll positions and read as a
    // scroll up, expanding the bar again.
    const measure = () => {
      if (progress.get() === 0) host.style.setProperty('--lab-tab-chrome', `${el.offsetHeight}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [Boolean(accessory), Boolean(search)])

  // Minimizing is one progress value, 0 (full bar, accessory above) to 1 (the selected tab as a
  // bubble with the accessory beside it). Scrolling moves it directly, so the morph follows the
  // finger and reverses with it; when scrolling stops it settles on the nearer end. Every frame
  // writes positions from boxes measured at rest (tab-view-minimize.ts) and asks the chrome's
  // glass container to re-measure, so the material tracks the bubbles exactly.
  const progress = React.useRef(new MotionValue(0, 0.001)).current
  const glass = React.useRef<{ requestMeasure(): void } | null>(null)
  const boxes = React.useRef<MinimizeBoxes | null>(null)
  const measureBoxes = (): MinimizeBoxes | null => {
    const el = chrome.current
    const bar = el?.querySelector<HTMLElement>('.lab-tab-bar')
    const option = bar?.querySelector<HTMLElement>('.lab-segmented-option[data-selected]')
    if (!el || !bar || !option) return null
    const rect = (node: Element) => node.getBoundingClientRect()
    const c = rect(el)
    const local = (node: Element) => {
      const r = rect(node)
      return { x: r.left - c.left, y: r.top - c.top, width: r.width, height: r.height }
    }
    const accessoryEl = el.querySelector<HTMLElement>('.lab-tab-accessory')
    const searchEl = el.querySelector<HTMLElement>('.lab-tab-search')
    const icon = option.querySelector<HTMLElement>('.lab-segmented-content:not(.lab-segmented-ink) .lab-segmented-icon')
    const o = local(option)
    const i = icon ? local(icon) : o
    return {
      chrome: { x: 0, y: 0, width: c.width, height: c.height },
      bar: local(bar),
      track: bar.querySelector('.lab-segmented')?.getBoundingClientRect().width ?? local(bar).width,
      option: o,
      icon: { dx: o.x + o.width / 2 - (i.x + i.width / 2), dy: o.y + o.height / 2 - (i.y + i.height / 2) },
      accessory: accessoryEl ? local(accessoryEl) : null,
      search: searchEl ? local(searchEl) : null,
      gap: parseFloat(getComputedStyle(el).rowGap) || 0,
      rtl: getComputedStyle(el).direction === 'rtl',
    }
  }
  const paint = (p: number) => {
    const el = chrome.current
    if (!el) return
    const bar = el.querySelector<HTMLElement>('.lab-tab-bar')
    const accessoryEl = el.querySelector<HTMLElement>('.lab-tab-accessory')
    const searchEl = el.querySelector<HTMLElement>('.lab-tab-search')
    const track = el.querySelector<HTMLElement>('.lab-segmented-track')
    const scroller = el.querySelector<HTMLElement>('.lab-segmented')
    if (!bar) return
    const pieces = [bar, accessoryEl, searchEl].filter(Boolean) as HTMLElement[]
    if (p <= 0) {
      el.style.height = ''
      el.removeAttribute('data-minimizing')
      el.removeAttribute('data-compacting')
      for (const name of ['--lab-tab-minimize', '--lab-tab-icon-x', '--lab-tab-icon-y', '--lab-tab-scale']) el.style.removeProperty(name)
      for (const piece of pieces) for (const key of ['position', 'left', 'top', 'width', 'height', 'margin'] as const) piece.style[key] = ''
      if (track) {
        track.style.transform = ''
        track.style.width = ''
      }
      if (scroller) scroller.style.width = ''
      boxes.current = null
      glass.current?.requestMeasure()
      return
    }
    const at = (boxes.current ??= measureBoxes())
    if (!at) return
    el.style.height = `${at.chrome.height}px`
    el.style.setProperty('--lab-tab-minimize', String(p))
    const place = (piece: HTMLElement, box: { x: number; y: number; width: number; height?: number }) => {
      piece.style.position = 'absolute'
      piece.style.margin = '0'
      piece.style.left = `${box.x}px`
      piece.style.top = `${box.y}px`
      piece.style.width = `${box.width}px`
      if (box.height !== undefined) piece.style.height = `${box.height}px`
    }
    // The tabs keep their resting widths (equal-width tabs would otherwise shrink with the bar).
    if (scroller) scroller.style.width = `${at.track}px`
    if (live.current.minimize === 'compact') {
      // Compact: the bar's box and its tabs scale together; the labels fade and every icon centres.
      const g = compactGeometry(at, p)
      el.setAttribute('data-compacting', '')
      el.style.setProperty('--lab-tab-scale', String(g.scale))
      el.style.setProperty('--lab-tab-icon-y', `${g.icon.dy}px`)
      place(bar, g.bar)
      if (accessoryEl && g.accessory) place(accessoryEl, g.accessory)
      if (searchEl && g.search) place(searchEl, g.search)
      glass.current?.requestMeasure()
      return
    }
    const g = minimizeGeometry(at, p)
    el.setAttribute('data-minimizing', '')
    el.style.setProperty('--lab-tab-icon-x', `${g.icon.dx}px`)
    el.style.setProperty('--lab-tab-icon-y', `${g.icon.dy}px`)
    place(bar, g.bar)
    if (accessoryEl && g.accessory) place(accessoryEl, g.accessory)
    if (searchEl && g.search) place(searchEl, g.search)
    // The bar clips the tabs as it narrows.
    if (track) track.style.transform = `translate(${g.trackShift.x}px, ${g.trackShift.y}px)`
    glass.current?.requestMeasure()
  }
  React.useEffect(() => progress.subscribe(paint), [])
  // Another minimize mode starts from the full bar.
  const mode = React.useRef(minimize)
  React.useEffect(() => {
    if (mode.current === minimize) return
    mode.current = minimize
    progress.stop()
    progress.set(0)
    showMinimized(false)
  }, [minimize])
  // Opening search brings the bar back in full.
  React.useEffect(() => {
    if (searching && progress.get() > 0) settle(0)
  }, [searching])

  const live = React.useRef({ minimized, minimize, value, searching })
  live.current = { minimized, minimize, value, searching }
  const showMinimized = (next: boolean) => {
    if (next !== live.current.minimized) setMinimized(next)
  }
  /** Spring to one end (a tap on the small bar, a tab change, scrolling stopped halfway). */
  const settle = (to: 0 | 1) => {
    showMinimized(to === 1)
    if (prefersReducedMotion()) {
      progress.stop()
      progress.set(to)
      return
    }
    // Compact rides Apple's `.smooth` spring (no bounce: the bar never grows past its rest size).
    void progress.animateTo(to, { spring: live.current.minimize === 'compact' ? SPRINGS.smooth : SPRINGS.snappy })
  }

  // Scrolling the visible tab drives the progress: down shrinks, up (or reaching the top) restores.
  React.useEffect(() => {
    const host = root.current
    if (!host) return
    const last = new WeakMap<EventTarget, number>()
    let idle = 0
    let run: CompactScroll = { target: 0, run: 0 }
    const onScroll = (event: Event) => {
      const target = event.target
      const mode = live.current.minimize
      if (!(target instanceof HTMLElement) || mode === 'never' || live.current.searching) return
      const panel = panels.current.get(live.current.value)
      if (!panel?.contains(target)) return
      const top = target.scrollTop
      const previous = last.get(target)
      last.set(target, top)
      if (mode === 'compact') {
        // The wide bar keeps its labels side by side: nothing to compact.
        if ((root.current?.clientWidth ?? 0) >= 600) return
        // A scroller's first event counts from the top, so one long step (a page key) compacts too.
        run = compactScroll({ target: live.current.minimized ? 1 : 0, run: run.run }, top - (previous ?? 0), top)
        if (run.target !== (live.current.minimized ? 1 : 0)) settle(run.target)
        return
      }
      if (previous === undefined) return
      const next = minimizeProgress(progress.get(), top - previous, top)
      if (prefersReducedMotion()) {
        if (Math.round(next) !== Math.round(progress.get())) settle(Math.round(next) as 0 | 1)
        else progress.set(next)
        return
      }
      progress.stop()
      progress.set(next)
      showMinimized(next >= 0.5)
      window.clearTimeout(idle)
      idle = window.setTimeout(() => {
        const p = progress.get()
        if (p > 0 && p < 1) settle(p >= 0.5 ? 1 : 0)
      }, 140)
    }
    host.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      window.clearTimeout(idle)
      host.removeEventListener('scroll', onScroll, { capture: true })
    }
  }, [])

  // A switched-to panel fades in quickly; it never slides (tabs are siblings, not depth).
  const fade = React.useRef(new MotionValue(1, 0.004)).current
  const previous = React.useRef(value)
  React.useLayoutEffect(() => {
    if (previous.current === value) return
    previous.current = value
    const panel = panels.current.get(value)
    if (!panel || prefersReducedMotion()) return
    const unsubscribe = fade.subscribe((v) => (panel.style.opacity = String(v)))
    fade.set(0)
    void fade.animateTo(1, { spring: { duration: 0.22, bounce: 0 } }).then(() => {
      unsubscribe()
      panel.style.opacity = ''
    })
    return unsubscribe
  }, [value])

  const reselect = (tabId: string) => {
    if (onReselect) onReselect(tabId)
    else
      panels.current
        .get(tabId)
        ?.querySelector('.lab-scroll-viewport')
        ?.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  const select = (next: string, source: SelectionSource | 'search') => {
    // Keys activate the tab they reach and leave the bar as it is.
    if (source === 'key') return onChange(next)
    // A press on the small bar only brings it back (compact keeps every tab tappable).
    if (minimized && source === 'press' && minimize === 'scroll') return settle(0)
    settle(0)
    if (next === value) reselect(next)
    else onChange(next)
  }

  return (
    <div
      ref={root}
      className={cn('lab-tab-view', className)}
    >
      {panes.map((tab) =>
        visited.has(tab.id) ? (
          <div
            key={tab.id}
            ref={(el) => {
              if (el) panels.current.set(tab.id, el)
              else panels.current.delete(tab.id)
            }}
            id={`${id}-panel-${tab.id}`}
            role="tabpanel"
            aria-labelledby={`${id}-tab-${tab.id}`}
            className="lab-tab-panel"
            data-active={tab.id === value || undefined}
            inert={tab.id !== value || undefined}
          >
            {tab.content}
          </div>
        ) : null
      )}
      <GlassBar>
        <GlassScope
          ref={chrome}
          className="lab-tab-chrome"
          data-minimized={(minimized && minimize === 'scroll') || undefined}
          data-compact={(minimized && minimize === 'compact') || undefined}
          data-search={search ? '' : undefined}
          style={{ '--lab-tab-count': tabs.length } as React.CSSProperties}
        >
          <GlassHandle handle={glass} />
          {accessory && (
            <GlassGroup className="lab-tab-accessory" data-lab-tab-piece="" glassId="accessory" glassMotion="follow">
              {accessory}
            </GlassGroup>
          )}
          <div className="lab-tab-row">
            <GlassGroup
              glassId="tabs"
              glassMotion="follow"
              className="lab-tab-bar"
              data-lab-tab-piece=""
              onClick={() => minimized && minimize === 'scroll' && settle(0)}
            >
              <SelectionTrack
                semantics="tab"
                layout="stacked"
                equalWidth
                className="lab-tab-track"
                label={label ?? t('lab.nav.tabs')}
                value={value}
                onSelect={select}
                draggable={!minimized || minimize === 'compact'}
                options={tabs.map((tab) => ({
                  value: tab.id,
                  label: tab.label,
                  icon: tab.icon,
                  badge: tab.badge,
                  id: `${id}-tab-${tab.id}`,
                  controls: `${id}-panel-${tab.id}`,
                }))}
              />
            </GlassGroup>
            {search && (
              <GlassGroup glassId="search" glassMotion="follow" className="lab-tab-search" data-lab-tab-piece="">
                <button
                  type="button"
                  id={`${id}-tab-${search.id}`}
                  className="lab-tab-search-button"
                  aria-label={search.label}
                  aria-controls={`${id}-panel-${search.id}`}
                  aria-current={searching ? 'page' : undefined}
                  data-selected={searching || undefined}
                  onClick={() => select(search.id, 'search')}
                >
                  {search.icon ?? <F7Search aria-hidden="true" />}
                </button>
              </GlassGroup>
            )}
          </div>
        </GlassScope>
      </GlassBar>
    </div>
  )
}

/** Hands the chrome's glass registry to TabView, which re-measures it on every minimize frame. */
function GlassHandle({ handle }: { handle: React.MutableRefObject<{ requestMeasure(): void } | null> }) {
  handle.current = React.useContext(GlassContext)
  return null
}

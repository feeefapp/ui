'use client'

import * as React from 'react'
import { useI18n } from '../i18n'
import { usePresence } from '../motion'
import { PixelShader } from '../pixel-art'
import { ScrollArea } from '../scroll'
import { cn } from '../utils'
import { ScaffoldEndSide } from './scaffold-end-side'
import { SidebarGlass, WorkspaceDrawer } from './scaffold-side-surface'
import { ScaffoldStateContext, type ScaffoldSideMode, type ScaffoldState } from './scaffold-state'
import './scaffold.css'

export { APP_BAR_TITLE_MIN_WIDTH, ScaffoldAppBar, ScaffoldTopBar } from './scaffold-bars'
export { ScaffoldSide, ScaffoldSideHeader, ScaffoldToggleButton } from './scaffold-side'
export { useScaffold, type ScaffoldSideMode, type ScaffoldState } from './scaffold-state'

type ScaffoldSlot = React.ReactNode | ((state: ScaffoldState) => React.ReactNode)

export type ScaffoldProps = {
  /**
   * Replaces the default content scroll area. Receives the rendered `appBar` and `bottom` so an
   * editor with its own ScrollArea can float them itself; `children` is then not rendered.
   */
  renderViewport?: (slots: { appBar: React.ReactNode; bottom: React.ReactNode }) => React.ReactNode
  /** Outer content paint when glassSidebar is false. Defaults to `card`; use `none` for independently painted Panels.
   * Shell spacing and focus remain in either mode, independently of `renderViewport`. */
  contentSurface?: 'card' | 'none'
  /** Enabled by default. Float navigation on glass and give the main viewport the full unframed area.
   * Page-owned panels and the floating toolbar's safe spacing remain independent. */
  glassSidebar?: boolean
  /** Page content, rendered inside the content panel's scroll area. Can be a function of the state. */
  children: ScaffoldSlot
  /** Sidebar content, usually a ScaffoldSide. Rendered in the drawer when compact. */
  side?: ScaffoldSlot
  /** Full-width row above the sidebar and content, usually a ScaffoldTopBar. */
  topSide?: ScaffoldSlot
  /** Floats over the top of the content panel, usually a ScaffoldAppBar. */
  appBar?: ScaffoldSlot
  /** Floats over the bottom of the content panel, usually a Dock. */
  bottom?: ScaffoldSlot
  /** Ref to the content scroll viewport (the element that scrolls). */
  contentViewportRef?: React.Ref<HTMLDivElement>
  /** Accessible name of the content scroll region. */
  contentLabel?: string
  /** Controlled sidebar mode. Pair with `onSideModeChange`. */
  sideMode?: ScaffoldSideMode
  /** Initial sidebar mode when uncontrolled. */
  defaultSideMode?: ScaffoldSideMode
  /** Called whenever the sidebar mode changes (toggle button, `setSideMode`, `cycleSide`). */
  onSideModeChange?: (mode: ScaffoldSideMode) => void
  /** Override for embedded previews; otherwise the host's width selects compact mode. */
  compact?: boolean
  /** Host width in px below which the scaffold becomes compact. */
  compactBreakpoint?: number
  /** Element that receives focus when the compact drawer closes. */
  drawerReturnFocusRef?: React.RefObject<HTMLElement | null>
  /** Accessible name of the compact drawer dialog. */
  drawerLabel?: string
  className?: string
  style?: React.CSSProperties
  /** Text direction for the scaffold and its drawer. Inherited when omitted. */
  dir?: 'ltr' | 'rtl'
  /**
   * End-edge panel (assistant / inspector), same glass as the sidebar. Hidden while compact —
   * give the same content a Sheet there. Null: none.
   */
  endSide?: React.ReactNode
  /** Whether the end panel is open. Closed, it slides away then unmounts its content. */
  endSideOpen?: boolean
  /** Controlled width of the end panel in px. Pair with `onEndSideWidthChange`. */
  endSideWidth?: number
  /** Initial width when uncontrolled; double-click on the grip restores it. */
  defaultEndSideWidth?: number
  /** Called with the new whole-px width when the end panel is resized. */
  onEndSideWidthChange?: (width: number) => void
  minEndSideWidth?: number
  maxEndSideWidth?: number
  endSideResizable?: boolean
  /** Accessible name of the end panel. */
  endSideLabel?: string
  /** Accessible name of the end panel resize edge. */
  endSideResizeLabel?: string
  /**
   * Viewport fills under the sidebars; reserved widths become inline padding (CSS logical).
   * Off: the page sits beside the side and end panels in the row.
   */
  extendBodyBehindSidebar?: boolean
}

/**
 * Workspace layout: optional top row, a sidebar (expanded, rail or hidden) and a content viewport
 * (edge to edge by default) with floating app bar and bottom slots. Fills its parent's height. Below the compact
 * breakpoint the sidebar moves into a modal drawer. Provider owns theme, services and portals.
 */
export function Scaffold({
  children,
  renderViewport,
  contentSurface = 'card',
  glassSidebar = true,
  side,
  topSide,
  appBar,
  bottom,
  contentLabel,
  contentViewportRef,
  sideMode: controlledMode,
  defaultSideMode = 'expanded',
  onSideModeChange,
  compact: compactOverride,
  compactBreakpoint = 720,
  drawerLabel,
  drawerReturnFocusRef,
  className,
  style,
  dir,
  endSide,
  endSideOpen = true,
  endSideWidth: controlledEndWidth,
  defaultEndSideWidth = 420,
  onEndSideWidthChange,
  minEndSideWidth = 320,
  maxEndSideWidth = 640,
  endSideResizable = true,
  endSideLabel,
  endSideResizeLabel,
  extendBodyBehindSidebar = false,
}: ScaffoldProps) {
  const { t } = useI18n()
  const host = React.useRef<HTMLDivElement>(null)
  const main = React.useRef<HTMLDivElement>(null)
  const [localMode, setLocalMode] = React.useState(defaultSideMode)
  const [localEndWidth, setLocalEndWidth] = React.useState(defaultEndSideWidth)
  const [measuredCompact, setMeasuredCompact] = React.useState(false)
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const sideId = React.useId()
  const compact = compactOverride ?? measuredCompact
  const sideMode = controlledMode ?? localMode
  const endWidth = controlledEndWidth ?? localEndWidth
  const setSideMode = React.useCallback(
    (mode: ScaffoldSideMode) => {
      if (typeof document !== 'undefined') {
        const sidebar = host.current?.querySelector('.lab-workspace-side-boundary')
        const top = host.current?.querySelector('.lab-workspace-top-side')
        if (
          (mode === 'hidden' && sidebar?.contains(document.activeElement)) ||
          (mode === 'expanded' && top?.contains(document.activeElement))
        )
          main.current?.focus({ preventScroll: true })
      }
      setLocalMode(mode)
      onSideModeChange?.(mode)
    },
    [onSideModeChange]
  )
  React.useLayoutEffect(() => {
    if (!host.current) return
    const element = host.current
    const measure = () => setMeasuredCompact(element.clientWidth < compactBreakpoint)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    // The first layout appears in place; only later changes ease (a phone would slide in from the
    // sidebar's width on every load).
    const settled = requestAnimationFrame(() => element.setAttribute('data-settled', ''))
    return () => {
      cancelAnimationFrame(settled)
      observer.disconnect()
    }
  }, [compactBreakpoint])
  React.useEffect(() => {
    if (!compact) setDrawerOpen(false)
  }, [compact])
  const cycleSide = React.useCallback(() => {
    // Move keyboard focus before the sidebar containing the toggle becomes inert.
    if (sideMode === 'rail') main.current?.focus({ preventScroll: true })
    setSideMode(sideMode === 'expanded' ? 'rail' : sideMode === 'rail' ? 'hidden' : 'expanded')
  }, [sideMode, setSideMode])
  const setEndWidth = (width: number) => {
    setLocalEndWidth(width)
    onEndSideWidthChange?.(width)
  }
  const rail = !compact && sideMode === 'rail'
  const state = React.useMemo<ScaffoldState>(
    () => ({ compact, sideMode, rail, setSideMode, cycleSide, drawerOpen, setDrawerOpen, sideId }),
    [compact, sideMode, rail, setSideMode, cycleSide, drawerOpen, sideId]
  )
  const render = (slot: ScaffoldSlot) => (typeof slot === 'function' ? slot(state) : slot)
  const visibleSide = Boolean(side) && !compact && !drawerOpen && sideMode !== 'hidden'
  const visibleEnd = Boolean(endSide) && endSideOpen && !compact
  // Closed, the panel slides away before its content unmounts.
  const end = usePresence(visibleEnd, 220)
  const showEndChrome = Boolean(endSide) && !compact && end.mounted
  // The default card is inset only when something frames it (a top row or visible sidebar).
  // Surface-free viewports retain shell spacing so independent Panels sit clear of the window.
  const framed = Boolean(topSide) || visibleSide || visibleEnd
  const overlay = extendBodyBehindSidebar && glassSidebar
  return (
    <ScaffoldStateContext.Provider value={state}>
      <div
        ref={host}
        className={cn('lab-workspace-scaffold', className)}
        style={
          {
            ...style,
            '--lab-workspace-end-width': showEndChrome ? `${Math.round(endWidth)}px` : '0px',
          } as React.CSSProperties
        }
        dir={dir}
        data-side-mode={visibleSide ? sideMode : 'hidden'}
        data-end-open={visibleEnd || undefined}
        data-end-mounted={showEndChrome || undefined}
        data-extend-body={overlay || undefined}
        data-glass-sidebar={glassSidebar || undefined}
        data-framed={framed}
        data-compact={compact}
        // A full-height Sheet makes the workspace recede behind it.
        data-lab-sheet-backdrop=""
      >
        <PixelShader className="lab-workspace-scaffold-pixels" density={0.8} speed={0.18} />
        {topSide && <div className="lab-workspace-top-side">{render(topSide)}</div>}
        <div className="lab-workspace-scaffold-row">
          <div
            className="lab-workspace-side-boundary"
            inert={!visibleSide || undefined}
            aria-hidden={!visibleSide || undefined}
          >
            {glassSidebar && visibleSide && <SidebarGlass />}
            <div id={sideId} className="lab-workspace-side-content">
              {!compact && !drawerOpen && render(side)}
            </div>
          </div>
          <div
            ref={main}
            className="lab-workspace-main"
            data-content-surface={glassSidebar ? 'none' : contentSurface}
            tabIndex={-1}
          >
            {renderViewport ? (
              renderViewport({ appBar: render(appBar), bottom: render(bottom) })
            ) : (
              <ScrollArea
                ref={contentViewportRef}
                className="lab-workspace-route"
                label={contentLabel ?? t('lab.nav.content')}
                contentPadding={glassSidebar ? 0 : undefined}
                top={appBar ? render(appBar) : undefined}
                bottom={bottom ? render(bottom) : undefined}
              >
                {render(children)}
              </ScrollArea>
            )}
          </div>
          {showEndChrome && (
            <ScaffoldEndSide
              shell={host}
              open={visibleEnd}
              glass={glassSidebar}
              label={endSideLabel ?? t('lab.nav.sidePanel')}
              resizeLabel={endSideResizeLabel ?? t('lab.nav.resizeSidePanel')}
              resizable={endSideResizable}
              width={endWidth}
              min={minEndSideWidth}
              max={maxEndSideWidth}
              reset={defaultEndSideWidth}
              onWidthChange={setEndWidth}
            >
              {endSide}
            </ScaffoldEndSide>
          )}
        </div>
        {compact && (
          <WorkspaceDrawer
            glassSidebar={glassSidebar}
            open={drawerOpen}
            label={drawerLabel ?? t('lab.nav.workspaceNavigation')}
            returnFocusRef={drawerReturnFocusRef}
            onClose={() => setDrawerOpen(false)}
          >
            <div dir={dir} className="lab-workspace-drawer-side">
              {render(side)}
            </div>
          </WorkspaceDrawer>
        )}
      </div>
    </ScaffoldStateContext.Provider>
  )
}

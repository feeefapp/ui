'use client'

import * as React from 'react'
import { useI18n } from '../i18n'
import { F7LineHorizontal3, F7SidebarLeft } from '../icons'
import { LayoutGroup } from '../physics/layout-group'
import { IconButton } from '../primitives/button'
import { TooltipProvider } from '../primitives/tooltip'
import { ScrollArea } from '../scroll'
import { ToolbarOrientationContext } from '../toolbar'
import { cn } from '../utils'
import { useOptionalScaffold, useScaffold, type ScaffoldSlots } from './scaffold-state'

/**
 * Sidebar body: a scroll area with `leading` floating at the top and `trailing` at the bottom.
 * Fill it with a `ScaffoldSideHeader`, a `NavigationList` and the account tile; the current
 * destination scrolls into view by itself.
 */
export function ScaffoldSide({ leading, children, trailing, className }: ScaffoldSlots) {
  const { t } = useI18n()
  // In the rail the sidebar is one toolbar bubble wide: bottom groups stack their controls, and a
  // layout transition carries each control from its place in the row to its place in the column.
  const rail = useOptionalScaffold()?.rail ?? false
  const trailingRef = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    trailingRef.current
      ?.querySelectorAll<HTMLElement>('.lab-toolbar-group > *')
      .forEach((control, i) => {
        control.dataset.labLayoutId ??= `side-trailing-${i}`
      })
  })
  return (
    <aside className={cn('lab-workspace-side', className)} aria-label={t('lab.nav.sidebar')}>
      {/* The ScrollArea's default shell gap G: from the window, between the header/footer and the
          items, and (as the content panel's start margin is 0 beside it) between the items and the panel. */}
      <ScrollArea
        className="lab-workspace-side-main"
        label={t('lab.nav.sidebarContent')}
        top={leading ? <div className="lab-workspace-side-leading">{leading}</div> : undefined}
        bottom={
          trailing ? (
            <div ref={trailingRef} className="lab-workspace-side-trailing">
              <ToolbarOrientationContext.Provider value={rail ? 'vertical' : 'horizontal'}>
                <LayoutGroup layoutKey={rail} animateEnter={false}>
                  {trailing}
                </LayoutGroup>
              </ToolbarOrientationContext.Provider>
            </div>
          ) : undefined
        }
      >
        <TooltipProvider>{children}</TooltipProvider>
      </ScrollArea>
    </aside>
  )
}

/**
 * The sidebar's top row: your brand, then the toggle. In the rail only the toggle stays; in the
 * drawer only the brand does (the drawer has its own close button). Put a `ToolbarSearch` after it
 * in `leading` to filter a long sidebar.
 */
export function ScaffoldSideHeader({
  children,
  toggleLabel,
}: {
  /** The brand or back link, shown while the sidebar has room for it. */
  children?: React.ReactNode
  /** Accessible name of the toggle. Defaults to what the click does. */
  toggleLabel?: string
}) {
  const { compact, rail } = useScaffold()
  return (
    <div className="lab-workspace-side-header" data-rail={rail || undefined}>
      {!rail && children}
      {!compact && <ScaffoldToggleButton label={toggleLabel} />}
    </div>
  )
}

/** Icon button that drives the nearest Scaffold's sidebar; opens the drawer when compact. */
export function ScaffoldToggleButton({
  action = 'cycle',
  label,
}: {
  /** `cycle` steps expanded → rail → hidden, `restore` expands, `drawer` always opens the drawer. */
  action?: 'cycle' | 'restore' | 'drawer'
  /** Accessible name. Defaults to a description of what the click does. */
  label?: string
}) {
  const { t } = useI18n()
  const state = useScaffold()
  const drawer = action === 'drawer' || state.compact
  const accessibleLabel =
    label ??
    t(
      drawer
        ? 'lab.nav.openNavigation'
        : action === 'restore' || state.sideMode === 'hidden'
          ? 'lab.nav.expandSidebar'
          : state.sideMode === 'expanded'
            ? 'lab.nav.collapseSidebar'
            : 'lab.nav.hideSidebar'
    )
  return (
    <IconButton
      variant="text"
      aria-label={accessibleLabel}
      aria-haspopup={drawer ? 'dialog' : undefined}
      aria-controls={drawer ? undefined : state.sideId}
      aria-expanded={drawer ? state.drawerOpen : state.sideMode !== 'hidden'}
      onClick={() =>
        drawer
          ? state.setDrawerOpen(true)
          : action === 'restore'
            ? state.setSideMode('expanded')
            : state.cycleSide()
      }
    >
      {drawer ? <F7LineHorizontal3 /> : <F7SidebarLeft className="lab-dir-flip" />}
    </IconButton>
  )
}

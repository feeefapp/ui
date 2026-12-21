'use client'

import * as React from 'react'

/** Sidebar width: `expanded` (304px), `rail` (64px icons) or `hidden` (0). */
export type ScaffoldSideMode = 'expanded' | 'rail' | 'hidden'

/** What `useScaffold()` and function slots receive. */
export type ScaffoldState = {
  /** True below the compact breakpoint: the sidebar is replaced by a modal drawer. */
  compact: boolean
  /** Current sidebar mode (ignored while compact). */
  sideMode: ScaffoldSideMode
  /** True while the sidebar shows icons only. Never in the drawer, which is always full width. */
  rail: boolean
  /** Sets the sidebar mode and calls `onSideModeChange`. */
  setSideMode: (mode: ScaffoldSideMode) => void
  /** Steps expanded → rail → hidden → expanded. */
  cycleSide: () => void
  /** Whether the compact drawer is open. */
  drawerOpen: boolean
  /** Opens or closes the compact drawer. */
  setDrawerOpen: (open: boolean) => void
  /** Id of the sidebar region, for `aria-controls`. */
  sideId: string
}

export const ScaffoldStateContext = React.createContext<ScaffoldState | null>(null)

/** The nearest Scaffold's state, or null outside one: for parts that also work on their own. */
export const useOptionalScaffold = () => React.useContext(ScaffoldStateContext)

/** Reads the nearest Scaffold's state. Throws outside a scaffold. */
export function useScaffold() {
  const state = useOptionalScaffold()
  if (!state) throw new Error('useScaffold requires Scaffold')
  return state
}

/** The three places of a scaffold bar or sidebar. */
export type ScaffoldSlots = {
  /** Start content: a brand, back button or toggle. Pinned at the top in a sidebar. */
  leading?: React.ReactNode
  /** Main content: navigation in a sidebar, the title in a bar. */
  children?: React.ReactNode
  /** End content: actions, or the account tile pinned at the bottom of a sidebar. */
  trailing?: React.ReactNode
  className?: string
}

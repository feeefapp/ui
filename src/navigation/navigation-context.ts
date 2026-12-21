'use client'

import * as React from 'react'
import { useOptionalScaffold } from '../workspace/scaffold-state'

type NavigationScope = {
  /** Overrides the scaffold: a rail group's floating panel shows full rows. */
  rail?: boolean
  /** Inside a `NavigationGroup`: its rows are one size smaller. */
  nested: boolean
  /** Runs after a destination is chosen, e.g. to close the floating panel. */
  onNavigate?: () => void
}

const NavigationContext = React.createContext<NavigationScope>({ nested: false })
export const NavigationScopeProvider = NavigationContext.Provider

/** How a navigation row shows itself here: icon only in the rail, smaller inside a group. */
export function useNavigationScope() {
  const scope = React.useContext(NavigationContext)
  const scaffold = useOptionalScaffold()
  return {
    rail: scope.rail ?? scaffold?.rail ?? false,
    nested: scope.nested,
    /** A destination was chosen: close whatever covers the page. */
    leave() {
      scope.onNavigate?.()
      scaffold?.setDrawerOpen(false)
    },
  }
}

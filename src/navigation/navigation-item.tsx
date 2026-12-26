'use client'

import * as React from 'react'
import { useNavigationScope } from './navigation-context'
import { NavigationRow } from './navigation-row'
import { revealInSidebar } from './reveal'

/** A navigation entry described as data. */
export type WorkspaceAction = {
  id: string
  label: string
  icon: React.ReactNode
  active?: boolean
  onSelect(): void
}

export type NavigationItemProps = {
  /** Visible label; also the accessible name and the rail tooltip. */
  label: string
  /** 20px icon, centred in a square as tall as the item. Leave it out inside a `NavigationGroup`. */
  icon?: React.ReactNode
  /** A badge, count or chevron at the end, centred in a square like the icon. Hidden in the rail, where it stays in the accessible name. */
  trailing?: React.ReactNode
  /** Keys that do the same, shown at the end and in the rail's tooltip, e.g. `⌘K`. Hidden on touch. */
  shortcut?: string
  /** Renders a plain link. With a client-side router use `asChild`; without either the item is a button. */
  href?: string
  /** Turns the single child, your router's link, into the row. The kit fills in its content. */
  asChild?: boolean
  /** The router link for `asChild`, e.g. `<Link to="/orders" />`. */
  children?: React.ReactElement
  /** Called on click, links included. `event.preventDefault()` stops a link from loading. */
  onSelect?(event: React.MouseEvent<HTMLElement>): void
  /** Marks the current page (`aria-current="page"`), paints it selected and scrolls it into view. */
  active?: boolean
  /** Icon-only with a tooltip label. Follows the enclosing Scaffold's rail when omitted. */
  compact?: boolean
}

/** A click that opens a new tab or window leaves this page, and its drawer, as they are. */
const opensElsewhere = (event: React.MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey

/**
 * One sidebar destination: a row with an icon, a label and an optional count. It follows its `Scaffold` by itself: icon only in the rail, and choosing it closes
 * the drawer. Smaller inside a `NavigationGroup`.
 */
export function NavigationItem({
  label,
  icon,
  trailing,
  shortcut,
  href,
  asChild,
  children,
  onSelect,
  active = false,
  compact,
}: NavigationItemProps) {
  const row = React.useRef<HTMLButtonElement>(null)
  const scope = useNavigationScope()
  const rail = compact ?? scope.rail
  React.useEffect(() => {
    if (!active) return
    // After the scroll area has measured its floating header and footer.
    const frame = requestAnimationFrame(() => row.current && revealInSidebar(row.current))
    return () => cancelAnimationFrame(frame)
  }, [active, rail])
  return (
    <NavigationRow
      ref={row}
      label={label}
      icon={icon}
      trailing={trailing}
      shortcut={shortcut}
      rail={rail}
      link={asChild ? React.Children.only(children) : href ? <a href={href} /> : undefined}
      aria-current={active ? 'page' : undefined}
      onClick={(event) => {
        onSelect?.(event)
        if (!opensElsewhere(event)) scope.leave()
      }}
    />
  )
}

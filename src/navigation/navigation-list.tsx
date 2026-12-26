'use client'

import * as React from 'react'
import * as Popover from '@radix-ui/react-popover'
import { F7ChevronDown } from '../icons'
import { useFloatingBoundary } from '../menu/boundary'
import { PopoverSurface } from '../primitives/popover-surface'
import { NavigationScopeProvider, useNavigationScope } from './navigation-context'
import { NavigationRow, usePageSide } from './navigation-row'

/** The sidebar's `<nav>`: stacks its items, groups and sections with the kit's spacing. */
export function NavigationList({
  label,
  children,
}: {
  /** Accessible name of the landmark, e.g. "Store". */
  label: string
  children: React.ReactNode
}) {
  const { rail } = useNavigationScope()
  return (
    <nav aria-label={label} className="lab-navigation-list" data-rail={rail || undefined}>
      {children}
    </nav>
  )
}

/** A headed run of items inside a `NavigationList`. In the rail the heading becomes a hairline. */
export function NavigationSection({
  label,
  children,
}: {
  /** Short heading, sentence case. Stays the section's accessible name in the rail. */
  label: string
  children: React.ReactNode
}) {
  const { rail } = useNavigationScope()
  return (
    <div role="group" aria-label={label} className="lab-navigation-section">
      {!rail && (
        <div className="lab-navigation-heading" aria-hidden="true">
          {label}
        </div>
      )}
      {children}
    </div>
  )
}

export type NavigationGroupProps = {
  /** The row's label; also names the pages inside it. */
  label: string
  /** 20px icon. Give one to top-level groups; nested groups read better without. */
  icon?: React.ReactNode
  /** Whether the current page is inside. Opens the group when it becomes true, and marks it while closed. */
  active?: boolean
  /** Controlled state. `open={filtering || undefined}` holds it open only while a filter is on. */
  open?: boolean
  /** Initial state when uncontrolled. */
  defaultOpen?: boolean
  /** Called when the person opens or closes it. */
  onOpenChange?(open: boolean): void
  /** `NavigationItem`s, or one more level of `NavigationGroup`. */
  children: React.ReactNode
}

/**
 * A sidebar row that holds pages: it opens in place, and in the rail it opens them in a panel
 * beside its icon. Use it when a destination has pages of its own; use `NavigationSection` when a
 * heading is enough.
 */
export function NavigationGroup(props: NavigationGroupProps) {
  const { rail } = useNavigationScope()
  return rail ? <RailGroup {...props} /> : <InlineGroup {...props} />
}

function InlineGroup({
  label,
  icon,
  active = false,
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  children,
}: NavigationGroupProps) {
  const id = React.useId()
  const [local, setLocal] = React.useState(defaultOpen || active)
  const [wasActive, setWasActive] = React.useState(active)
  if (wasActive !== active) {
    setWasActive(active)
    if (active) setLocal(true)
  }
  const open = controlled ?? local
  return (
    <div className="lab-navigation-group" data-icon={icon != null || undefined}>
      <NavigationRow
        label={label}
        icon={icon}
        trailing={<F7ChevronDown className="lab-navigation-chevron" />}
        rail={false}
        aria-expanded={open}
        aria-controls={id}
        data-state={active && !open ? 'on' : undefined}
        data-holds-current={active || undefined}
        onClick={() => {
          setLocal(!open)
          onOpenChange?.(!open)
        }}
      />
      <div id={id} role="group" aria-label={label} hidden={!open} className="lab-navigation-group-items">
        <NavigationScopeProvider value={{ nested: true }}>{children}</NavigationScopeProvider>
      </div>
    </div>
  )
}

function RailGroup({ label, icon, active, children }: NavigationGroupProps) {
  const [open, setOpen] = React.useState(false)
  const boundary = useFloatingBoundary() ?? undefined
  const side = usePageSide()
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <NavigationRow label={label} icon={icon} rail data-state={active ? 'on' : undefined} />
      </Popover.Trigger>
      <Popover.Portal container={boundary}>
        <PopoverSurface asChild>
          <Popover.Content
            className="lab-navigation-panel"
            aria-label={label}
            side={side}
            align="start"
            sideOffset={8}
            collisionPadding={12}
            collisionBoundary={boundary}
          >
            <div className="lab-navigation-heading" aria-hidden="true">
              {label}
            </div>
            <NavigationScopeProvider value={{ rail: false, nested: true, onNavigate: () => setOpen(false) }}>
              {children}
            </NavigationScopeProvider>
          </Popover.Content>
        </PopoverSurface>
      </Popover.Portal>
    </Popover.Root>
  )
}

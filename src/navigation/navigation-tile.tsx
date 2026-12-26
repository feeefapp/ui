'use client'

import * as React from 'react'
import { F7ChevronUpChevronDown } from '../icons'
import { Tooltip } from '../primitives/tooltip'
import { cn } from '../utils'
import { useNavigationScope } from './navigation-context'
import { usePageSide } from './navigation-row'
import './navigation-tile.css'

export type NavigationTileProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** What is chosen now, e.g. the store's name. */
  label: string
  /** A quieter second line: an id, or what kind of thing it is. */
  detail?: React.ReactNode
  /** An `Avatar size="sm"` or a 20px icon. The rail shows only this. */
  icon: React.ReactNode
  /** `small` for a second choice under the main one. */
  size?: 'regular' | 'small'
  /** The choice narrows what every page shows: the tile reads in the primary colour. */
  active?: boolean
}

/**
 * The card at the foot of a sidebar that says which store, project or workspace this is, and opens
 * the others: put it in a `DropdownMenu.Trigger asChild`. It follows its `Scaffold` like the rows do.
 */
export const NavigationTile = React.forwardRef<HTMLButtonElement, NavigationTileProps>(function NavigationTile(
  { label, detail, icon, size = 'regular', active, className, ...props },
  ref
) {
  const { rail } = useNavigationScope()
  const side = usePageSide()
  return (
    <Tooltip text={rail ? label : undefined} side={side}>
      <button
        type="button"
        aria-label={rail ? label : undefined}
        {...props}
        ref={ref}
        className={cn('lab-navigation-tile', className)}
        data-size={size}
        data-rail={rail || undefined}
        data-active={active || undefined}
      >
        {icon}
        {!rail && (
          <>
            <NavigationCopy label={label} detail={detail} />
            <F7ChevronUpChevronDown className="lab-navigation-tile-chevron" size={16} aria-hidden="true" />
          </>
        )}
      </button>
    </Tooltip>
  )
})

/** Two lines that cut off at the end. Each keeps its own direction: names and ids mix scripts. */
export function NavigationCopy({ label, detail }: { label: string; detail?: React.ReactNode }) {
  return (
    <span className="lab-navigation-copy">
      <strong>
        <bdi>{label}</bdi>
      </strong>
      {detail != null && (
        <small>
          <bdi>{detail}</bdi>
        </small>
      )}
    </span>
  )
}

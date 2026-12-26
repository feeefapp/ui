'use client'

import * as React from 'react'
import { useI18n } from '../i18n'
import { Button, type ButtonProps } from '../primitives/button'
import { SquareSlot } from '../primitives/square-slot'
import { Tooltip } from '../primitives/tooltip'
import { cn } from '../utils'
import { useNavigationScope } from './navigation-context'
import './navigation.css'

/** The side of a sidebar row that faces the page. */
export const usePageSide = () => (useI18n().dir === 'rtl' ? 'left' : 'right')

type NavigationRowProps = Omit<ButtonProps, 'children'> & {
  label: string
  icon?: React.ReactNode
  trailing?: React.ReactNode
  /** Keys that run the row, at its end and in the rail's tooltip. */
  shortcut?: string
  rail: boolean
  /** With `asChild`, the link element that becomes the row. */
  link?: React.ReactElement
}

/** `⌘K` and `Ctrl K` the way `aria-keyshortcuts` spells them. */
const spokenShortcut = (keys: string) => keys.replace('⌘', 'Meta+').replace(/Ctrl[ +]/, 'Control+')

/**
 * What every sidebar row is made of: a ghost toolbar Button holding the marker at its start, an icon
 * square, the label and a trailing square. In the rail only the icon stays (the label's first letter
 * without one), and the label moves to a tooltip.
 */
export const NavigationRow = React.forwardRef<HTMLButtonElement, NavigationRowProps>(function NavigationRow(
  { label, icon, trailing, shortcut, rail, link, className, ...props },
  ref
) {
  const { nested } = useNavigationScope()
  const side = usePageSide()
  const mark = icon ?? (rail ? Array.from(label)[0] : null)
  const content = (
    <>
      {!rail && <span className="lab-navigation-marker" aria-hidden="true" />}
      {mark != null && <SquareSlot aria-hidden="true">{mark}</SquareSlot>}
      <span className={rail ? 'lab-sr-only' : 'lab-control-label'}>
        {label}
        {rail && trailing != null && <> {trailing}</>}
      </span>
      {!rail && shortcut && (
        <kbd className="lab-navigation-shortcut" dir="ltr" aria-hidden="true">
          {shortcut}
        </kbd>
      )}
      {!rail && trailing != null && <SquareSlot>{trailing}</SquareSlot>}
    </>
  )
  const row = (
    <Button
      {...props}
      ref={ref}
      asChild={Boolean(link)}
      variant="ghost"
      appearance="toolbar"
      controlSize={nested ? 'small' : 'regular'}
      className={cn('lab-navigation-item', className)}
      data-compact={rail}
      aria-keyshortcuts={shortcut && spokenShortcut(shortcut)}
    >
      {link ? React.cloneElement(link, undefined, content) : content}
    </Button>
  )
  // Only the rail needs a tooltip, so a full row works without a TooltipProvider.
  return rail ? (
    <Tooltip text={label} shortcut={shortcut} side={side}>
      {row}
    </Tooltip>
  ) : (
    row
  )
})

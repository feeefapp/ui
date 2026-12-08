'use client'

import * as React from 'react'
import { cn } from '../utils'
import { F7Search } from '../icons'
import { RawInput } from '../primitives/raw-input'

export type MenuSearchProps = {
  /** Accessible name and placeholder ("Search couriers"). */
  label: string
  value: string
  onValueChange: (value: string) => void
  /** Focus the field when the menu opens (default). */
  autoFocus?: boolean
  className?: string
}

const ROWS = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'

/** The menu's enabled rows, in order. */
function rowsOf(menu: Element | null) {
  return menu ? [...menu.querySelectorAll<HTMLElement>(ROWS)].filter((row) => !row.hasAttribute('data-disabled')) : []
}

/**
 * A search field built into a menu: pass it as `MenuSurface`'s `top` so it stays above the rows
 * while they scroll, and filter the rows yourself. It takes focus when the menu opens; typing on a
 * row types into it (no jumping by first letter), ↓ and ↑ move into the rows, Enter runs the first
 * row, and Escape clears the field before it closes the menu.
 */
export function MenuSearch({ label, value, onValueChange, autoFocus = true, className }: MenuSearchProps) {
  const input = React.useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const latest = React.useRef({ value, onValueChange })
  latest.current = { value, onValueChange }

  React.useEffect(() => {
    const field = input.current
    const menu = field?.closest('[role="menu"]')
    if (!field || !menu) return
    let frame = 0
    if (autoFocus) frame = requestAnimationFrame(() => field.focus({ preventScroll: true }))
    // Keys pressed on a row go to the field instead of Radix's jump-by-letter.
    const onKey = (event: Event) => {
      const key = event as KeyboardEvent
      if (key.target === field || key.ctrlKey || key.metaKey || key.altKey || key.isComposing) return
      const { value: current, onValueChange: change } = latest.current
      if (key.key.length === 1 && key.key !== ' ') change(current + key.key)
      else if (key.key === 'Backspace') change(current.slice(0, -1))
      else return
      key.preventDefault()
      key.stopPropagation()
      field.focus({ preventScroll: true })
    }
    menu.addEventListener('keydown', onKey, true)
    return () => {
      cancelAnimationFrame(frame)
      menu.removeEventListener('keydown', onKey, true)
    }
  }, [autoFocus])

  return (
    // The whole pill focuses the field; it is the menu's own quiet fill, not a form field.
    <div className={cn('lab-menu-search', className)} onPointerDown={(event) => {
      if (event.target !== input.current) {
        event.preventDefault()
        input.current?.focus()
      }
    }}>
      <F7Search size={14} aria-hidden="true" className="lab-menu-search__icon" />
      <RawInput
        ref={input}
        className="lab-menu-search__input"
        aria-label={label}
        placeholder={label}
        value={value}
        onValueChange={onValueChange}
        autoComplete="off"
        spellCheck={false}
        onKeyDown={(event) => {
          const rows = rowsOf(event.currentTarget.closest('[role="menu"]'))
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            ;(event.key === 'ArrowDown' ? rows[0] : rows.at(-1))?.focus()
          } else if (event.key === 'Enter') {
            event.preventDefault()
            rows[0]?.click()
          } else if (event.key === 'Escape') {
            if (!value) return
            event.preventDefault()
            onValueChange('')
          } else if (event.key === 'Tab') {
            event.preventDefault()
          }
          // The menu's own keys (jump by letter, Space to select) stay out of the field.
          event.stopPropagation()
        }}
      />
    </div>
  )
}

/** The line a searchable menu shows when nothing matches. */
export function MenuEmpty({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" className={cn('lab-menu__empty', className)}>
      {children}
    </div>
  )
}

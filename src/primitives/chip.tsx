'use client'

import * as React from 'react'
import { cn } from '../utils'
import './chip.css'

/** How a Chip uses its `color`. */
export type ChipVariant = 'filled' | 'tonal' | 'outlined'

export type ChipProps = Omit<React.HTMLAttributes<HTMLElement>, 'onClick' | 'children' | 'color'> & {
  /** `filled`: solid colour with readable ink, a status. `tonal`: a soft tint of the colour, a flag or a set value. `outlined`: an edge only, a tag or a neutral action. Default `outlined`. */
  variant?: ChipVariant
  /** The accent, any CSS colour. Default: the primary for `filled` and `tonal`, the control border for `outlined`. */
  color?: string
  /** An icon, dot or logo before the label (or alone). Icons take the chip's ink at 14px. */
  leading?: React.ReactNode
  /** One line; ends in an ellipsis when the row is too narrow. */
  label?: string
  /** Makes the chip a button. Without it the chip is a passive label: no hover, no focus, no button semantics. */
  onPressed?: () => void
  /** Accessible name when there is no `label` (an icon chip) or it needs more context. */
  ariaLabel?: string
}

/**
 * A compact capsule for a status, a tag or a small action in a dense row (an order's status, its
 * tags, "+ Tag"): the control-small height, a 12px medium label and an optional leading mark. With no
 * `label` it is a square icon chip. The Flutter twin is `Chip`.
 */
export const Chip = React.forwardRef<HTMLElement, ChipProps>(function Chip(
  { variant = 'outlined', color, leading, label, onPressed, ariaLabel, className, style, ...props },
  ref
) {
  const content = (
    <>
      {leading != null && <span className="lab-chip-leading" aria-hidden="true">{leading}</span>}
      {label != null && <span className="lab-chip-label">{label}</span>}
    </>
  )
  const common = {
    ...props,
    className: cn('lab-chip', className),
    'data-variant': variant,
    'data-icon-only': label == null ? '' : undefined,
    'data-leading': leading != null ? '' : undefined,
    'aria-label': ariaLabel,
    style: { ...style, ...(color ? { '--chip-accent': color, '--chip-accent-edge': color } : null) } as React.CSSProperties,
  }
  return onPressed ? (
    <button {...common} ref={ref as React.Ref<HTMLButtonElement>} type="button" onClick={onPressed}>
      {content}
    </button>
  ) : (
    <span {...common} ref={ref as React.Ref<HTMLSpanElement>}>
      {content}
    </span>
  )
})

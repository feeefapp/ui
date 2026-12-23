'use client'

import { F7Minus, F7Plus, F7Trash } from '../icons'
import { useI18n } from '../i18n'
import { cn } from '../utils'
import { Button, IconButton } from './button'
import './quantity-stepper.css'

export type QuantityStepperProps = {
  /** What is counted, for screen readers. */
  label: string
  /** The count (controlled). */
  value: number
  /** Called with the next count. */
  onValueChange: (value: number) => void
  /** Called by the bin shown instead of the minus at `min`. */
  onRemove?: () => void
  /** Makes the number a button, usually to type it. */
  onValueClick?: () => void
  /** The smallest count. Default 1. */
  min?: number
  /** The largest count. */
  max?: number
  /** Height of the buttons. Default `small`. */
  controlSize?: 'small' | 'regular' | 'large'
  className?: string
}

/**
 * How many of something, one tap at a time: − 2 +. At `min` the minus becomes a bin when `onRemove`
 * is given. For typing or dragging a number use `NumberField`. The twin of the Flutter
 * `QuantityStepper`.
 */
export function QuantityStepper({
  label,
  value,
  onValueChange,
  onRemove,
  onValueClick,
  min = 1,
  max,
  controlSize = 'small',
  className,
}: QuantityStepperProps) {
  const { t } = useI18n()
  const atMin = value <= min
  const bin = atMin && onRemove !== undefined
  return (
    <span
      role="group"
      aria-label={label}
      data-control-size={controlSize}
      className={cn('lab-quantity-stepper', className)}
    >
      <IconButton
        variant="tonal"
        controlSize={controlSize}
        aria-label={t(bin ? 'lab.stepper.remove' : 'lab.stepper.less')}
        disabled={atMin && !bin}
        onClick={bin ? onRemove : () => onValueChange(value - 1)}
      >
        {bin ? <F7Trash /> : <F7Minus />}
      </IconButton>
      {onValueClick ? (
        <Button variant="text" controlSize={controlSize} onClick={onValueClick}>
          {value}
        </Button>
      ) : (
        <output>{value}</output>
      )}
      <IconButton
        variant="tonal"
        controlSize={controlSize}
        aria-label={t('lab.stepper.more')}
        disabled={max !== undefined && value >= max}
        onClick={() => onValueChange(value + 1)}
      >
        <F7Plus />
      </IconButton>
    </span>
  )
}

'use client'

import * as React from 'react'
import { F7DeleteLeft } from '../icons'
import { useI18n } from '../i18n'
import { cn } from '../utils'
import { Button } from './button'
import './keypad.css'

export type KeypadProps = {
  /** Called with the figure on the key, or with `extraKey`. */
  onKey: (key: string) => void
  /** Called by the delete key. */
  onDelete: () => void
  /** The key left of 0: `00` for amounts, `.` for decimals. Empty when missing. */
  extraKey?: string
  /** Height of each key in px. Default 64. */
  keyHeight?: number
  /** Makes every key inert. */
  disabled?: boolean
  className?: string
}

/**
 * A phone's number keys, big enough for a thumb: amounts at a till, PIN codes. It keeps no text; the
 * host adds what `onKey` gives and removes the last figure on `onDelete`. The keys stay in 1 2 3
 * order in every language, like on a phone. The twin of the Flutter `Keypad`.
 */
export function Keypad({ onKey, onDelete, extraKey, keyHeight = 64, disabled, className }: KeypadProps) {
  const { t } = useI18n()
  const text = (key: string) => (
    <Button key={key} variant="tonal" disabled={disabled} onClick={() => onKey(key)}>
      {key}
    </Button>
  )
  return (
    <div
      dir="ltr"
      className={cn('lab-keypad', className)}
      style={{ '--lab-keypad-key': `${keyHeight}px` } as React.CSSProperties}
    >
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(text)}
      {extraKey === undefined ? <span /> : text(extraKey)}
      {text('0')}
      <Button variant="text" disabled={disabled} aria-label={t('lab.keypad.delete')} onClick={onDelete}>
        <F7DeleteLeft size={26} />
      </Button>
    </div>
  )
}

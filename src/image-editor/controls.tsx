'use client'

/** Small controls every panel of the editor shares. */
import * as React from 'react'
import { useI18n } from '../i18n'
import { Slider } from '../primitives/slider'
import { hslToHex, hexToHsl } from './color'

export const SWATCHES = ['#ffffff', '#17261b', '#e5322d', '#ff9500', '#ffe14d', '#34c759', '#1f7ae0', '#af52de'] as const

/** A named slider with its value at the end. `origin` 0 makes it go both ways. */
export function Dial({ label, value, min = 0, max = 100, origin, text = String, onChange, onCommit }: {
  label: string
  value: number
  min?: number
  max?: number
  origin?: number
  text?: (value: number) => string
  onChange: (value: number) => void
  onCommit: () => void
}) {
  const shown = text(Math.round(value))
  return (
    <div className="lab-imged-dial">
      <span className="lab-imged-dial-label">{label}</span>
      <Slider label={label} trackStyle="thin" min={min} max={max} origin={origin} value={Math.round(value)} getValueText={() => shown} onValueChange={onChange} onValueCommit={onCommit} />
      <span className="lab-imged-dial-value" dir="ltr">{shown}</span>
    </div>
  )
}
export const signed = (value: number) => (value > 0 ? `+${value}` : String(value))

/** A row of colours, ending in one that mixes any other. `clear` adds "see-through" before them. */
export function Swatches({ label, value, clear = false, onChange, onCommit }: {
  label: string
  value: string | null
  clear?: boolean
  onChange: (color: string | null, live: boolean) => void
  onCommit: () => void
}) {
  const { t } = useI18n()
  const known = value == null || SWATCHES.some((color) => color === value.toLowerCase())
  const [mixing, setMixing] = React.useState(false)
  const hsl = hexToHsl(value ?? '#808080')
  // Grey has no hue of its own: the slider keeps the last one.
  const hue = React.useRef(hsl.h)
  if (hsl.s > 0.02 && hsl.l > 0.02 && hsl.l < 0.98) hue.current = hsl.h
  return (
    <div className="lab-imged-colors">
      <div className="lab-imged-scroll" role="group" aria-label={label}>
        {clear && <button type="button" data-variant="imged" className="lab-imged-swatch" data-clear aria-label={t('lab.imageEditor.clear')} aria-pressed={value == null} onClick={() => onChange(null, false)} />}
        {SWATCHES.map((color) => (
          <button
            key={color} type="button" data-variant="imged" className="lab-imged-swatch" style={{ '--swatch': color } as React.CSSProperties}
            aria-label={`${label} ${color}`} aria-pressed={value?.toLowerCase() === color} onClick={() => onChange(color, false)}
          />
        ))}
        <button
          type="button" data-variant="imged" className="lab-imged-swatch" data-mix aria-label={t('lab.imageEditor.otherColor')} aria-expanded={mixing} aria-pressed={!known}
          style={{ '--swatch': known ? undefined : value } as React.CSSProperties} onClick={() => setMixing(!mixing)}
        />
      </div>
      {mixing && (
        <div className="lab-imged-mix">
          <Slider
            className="lab-imged-hue" label={t('lab.imageEditor.hue')} trackStyle="thin" min={0} max={359} value={hue.current}
            onValueChange={(h) => {
              hue.current = h
              onChange(hslToHex({ h, s: Math.max(hsl.s, 0.75), l: Math.min(0.75, Math.max(0.3, hsl.l)) }), true)
            }}
            onValueCommit={onCommit}
          />
          <Slider
            className="lab-imged-shade" label={t('lab.imageEditor.shade')} trackStyle="thin" min={0} max={100} value={Math.round(hsl.l * 100)}
            style={{ '--hue': hslToHex({ h: hue.current, s: 0.85, l: 0.5 }) } as React.CSSProperties}
            onValueChange={(l) => onChange(hslToHex({ h: hue.current, s: Math.max(hsl.s, 0.75), l: l / 100 }), true)}
            onValueCommit={onCommit}
          />
        </div>
      )}
    </div>
  )
}

/** A tile with a picture of what it does over its name. */
export function Tile({ label, active, children, ...props }: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { label: string; active?: boolean; children: React.ReactNode }) {
  return (
    <button {...props} type="button" data-variant="imged" className="lab-imged-tile" aria-pressed={active}>
      <span className="lab-imged-tile-art" aria-hidden="true">{children}</span>
      <span className="lab-imged-tile-label">{label}</span>
    </button>
  )
}

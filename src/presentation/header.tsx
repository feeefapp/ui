'use client'

import * as React from 'react'
import { F7Xmark } from '../icons'
import { useI18n } from '../i18n'
import { cn } from '../utils'
import { IconButton } from '../primitives/button'
import { ToolbarGroup } from '../toolbar'
import { GlassScope } from '../glass/container'
import './presentation.css'

export type PresentationHeaderProps = {
  /** The title, as plain text at the start (no glass: only controls float in glass). Omit for none. */
  title?: React.ReactNode
  /** Custom content at the start instead of the title (a search field, a back button with a heading). */
  leading?: React.ReactNode
  /** Id for the title heading, so the surface can be labelled by it. */
  titleId?: string
  /** More bubbles before the close bubble: a Reset, a Done, a view switch. */
  trailing?: React.ReactNode
  /** Shows the close bubble at the end and is called when it is pressed. */
  onClose?: () => void
  /** Accessible name of the close button. Default “Close”. */
  closeLabel?: string
  /** Disables the close button (while a save runs, say). A leaving surface keeps its look: closing twice does nothing. */
  closeDisabled?: boolean
  className?: string
}

/**
 * The floating header of a presentation surface (Modal, Sheet): the title as plain text at the
 * start, optional trailing bubbles and a close bubble at the end. The bubbles are glass in one
 * `GlassScope` so they merge and share light; the title is not a control, so it has no glass. Put it in a `PresentationBody` `top` slot; it renders nothing when it has
 * nothing to show.
 */
export function PresentationHeader({
  title,
  leading,
  titleId,
  trailing,
  onClose,
  closeLabel,
  closeDisabled = false,
  className,
}: PresentationHeaderProps) {
  const { t } = useI18n()
  if (title == null && leading == null && trailing == null && !onClose) return null
  const close = closeLabel ?? t('lab.common.close')
  return (
    <GlassScope as="header" className={cn('lab-presentation-header', className)}>
      <div className="lab-presentation-header-start">
        {leading ?? (title != null && (
          // Plain text on the scroll edge, like iOS: a title is not a control, so it gets no glass.
          <div className="lab-presentation-header-title">
            <h2 id={titleId} className="lab-presentation-title">
              {title}
            </h2>
          </div>
        ))}
      </div>
      {trailing}
      {onClose && <CloseBubble label={close} disabled={closeDisabled} onClose={onClose} />}
    </GlassScope>
  )
}

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect

type CloseSlot = {
  label: string
  onClose: () => void
  /** The bar that shows the close bubble now: the first one that claimed it. */
  owner: symbol | null
  claim: (key: symbol) => () => void
}

const CloseSlotContext = React.createContext<CloseSlot | null>(null)

/**
 * A Sheet or Modal with no title, leading or trailing would give its close bubble a row of its
 * own, above the content's own top bar (a `ScaffoldAppBar`, a search row). Instead the first such
 * bar in the content takes the bubble (`PresentationCloseBubble`) and the header row goes away.
 * `enabled` is false when the header has anything else to show; the provider then still blocks an
 * outer presentation's slot, since portals inherit context. Kit-internal (Sheet, Modal).
 */
export function usePresentationCloseSlot(enabled: boolean, label: string, onClose: () => void) {
  const [owners, setOwners] = React.useState<readonly symbol[]>([])
  const close = React.useRef(onClose)
  close.current = onClose
  const claim = React.useCallback((key: symbol) => {
    setOwners((list) => [...list, key])
    return () => setOwners((list) => list.filter((k) => k !== key))
  }, [])
  const owner = enabled ? (owners[0] ?? null) : null
  const value = React.useMemo<CloseSlot | null>(
    () => (enabled ? { label, onClose: () => close.current(), owner, claim } : null),
    [enabled, label, owner, claim]
  )
  return { value, claimed: owner !== null }
}

/** Provides a `usePresentationCloseSlot` value to the content. Kit-internal. */
export const PresentationCloseSlot = CloseSlotContext.Provider

/**
 * The close bubble of the Sheet or Modal around it, for a top bar of the content's own: it shows
 * only when that presentation has no title (so no header row of its own), and only in the first
 * bar that asks. Renders nothing elsewhere. `ScaffoldAppBar` puts it at its end by itself; put it
 * at the end of any other bar that opens a sheet's content (a search row, a wizard step's bar).
 */
export function PresentationCloseBubble({ className }: { className?: string }) {
  const slot = React.useContext(CloseSlotContext)
  const [key] = React.useState(() => Symbol('close'))
  const claim = slot?.claim
  useIsomorphicLayoutEffect(() => claim?.(key), [claim, key])
  if (!slot || slot.owner !== key) return null
  return <CloseBubble label={slot.label} onClose={slot.onClose} className={className} />
}

/** The close bubble: one glass group holding the close button. Kit-internal (header and a sheet's pane). */
export function CloseBubble({
  label,
  disabled = false,
  onClose,
  className,
}: {
  label: string
  disabled?: boolean
  onClose: () => void
  className?: string
}) {
  return (
    <ToolbarGroup label={label} className={cn('lab-presentation-close', className)}>
      <IconButton
        variant="text"
        appearance="toolbar"
        controlSize="regular"
        aria-label={label}
        disabled={disabled}
        onClick={onClose}
      >
        <F7Xmark size={20} aria-hidden="true" />
      </IconButton>
    </ToolbarGroup>
  )
}

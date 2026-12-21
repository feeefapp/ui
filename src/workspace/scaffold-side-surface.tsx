'use client'

import * as React from 'react'
import { GlassContainer } from '../glass/container'
import { useI18n } from '../i18n'
import { F7Xmark } from '../icons'
import { usePresence } from '../motion'
import { PixelTexture } from '../pixel-art'
import { PresentationHost } from '../presentation/host'
import { IconButton } from '../primitives/button'

// Keep the stationary material behind navigation. Its links, search and floating
// controls retain their own focus, press feedback and glass membership.
function subscribeWindowFocus(update: () => void) {
  window.addEventListener('focus', update)
  window.addEventListener('blur', update)
  return () => {
    window.removeEventListener('focus', update)
    window.removeEventListener('blur', update)
  }
}
const windowFocused = () => document.hasFocus()
const initialFocus = () => true

export function SidebarGlass({ drawer = false }: { drawer?: boolean }) {
  const focused = React.useSyncExternalStore(subscribeWindowFocus, windowFocused, initialFocus)
  return (
    <div aria-hidden="true" className="lab-workspace-sidebar-glass" data-focused={focused}>
      <GlassContainer
        solo={{ motion: 'follow' }}
        highlightWidth={2}
        material={drawer ? 'menu' : 'regular'}
        interactive={false}
        adaptive={false}
      />
    </div>
  )
}

/** The compact navigation drawer: a full-height panel from the logical start over a dimmed page. */
export function WorkspaceDrawer({
  glassSidebar,
  open,
  label,
  returnFocusRef,
  onClose,
  children,
}: {
  glassSidebar: boolean
  open: boolean
  label: string
  returnFocusRef?: React.RefObject<HTMLElement | null>
  onClose: () => void
  children: React.ReactNode
}) {
  const { t } = useI18n()
  const { mounted, state } = usePresence(open, 240)
  if (!mounted) return null
  const close = () => {
    if (state === 'open') onClose()
  }
  return (
    <PresentationHost kind="drawer" label={label} returnFocusRef={returnFocusRef} onEscape={close}>
      <div className="lab-presentation-scrim lab-workspace-drawer-scrim" data-state={state} aria-hidden="true" onClick={close} />
      <div className="lab-workspace-drawer" data-state={state} data-glass-sidebar={glassSidebar || undefined}>
        {glassSidebar ? <SidebarGlass drawer /> : (
          <span className="lab-workspace-drawer-paint" aria-hidden="true">
            <PixelTexture variant="grain" seed="workspace-drawer" density="sparse" />
          </span>
        )}
        <IconButton
          variant="ghost"
          controlSize="regular"
          className="lab-workspace-drawer-close"
          aria-label={t('lab.common.close')}
          onClick={close}
        >
          <F7Xmark size={18} />
        </IconButton>
        {children}
      </div>
    </PresentationHost>
  )
}

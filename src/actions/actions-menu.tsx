'use client'

import * as React from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useI18n } from '../i18n'
import { F7Checkmark, F7ChevronRight } from '../icons'
import { MenuEmpty, MenuSearch } from '../menu/menu-search'
import { MenuSurface } from '../menu/menu-surface'
import { Submenu, SubmenuTrigger } from '../menu/submenu'
import { PixelLoader } from '../pixel-art'
import { menuHasLeading } from './layout'
import type { Action, GroupAction } from './types'
import './actions.css'

export type ExecuteAction = (action: Exclude<Action, GroupAction>, checked?: boolean) => void
/** What the rows of one menu share: where it opens, what is running and how to run one. */
export interface MenuContext {
  ownerId?: string
  container: HTMLElement | null | undefined
  pending: ReadonlySet<string>
  execute: ExecuteAction
}

/** A group's search (`GroupAction.search`): the field, and the group's rows filtered by label. */
export function useGroupSearch(action: GroupAction, open: boolean) {
  const { t } = useI18n()
  const [query, setQuery] = React.useState('')
  React.useEffect(() => {
    if (open) setQuery('')
  }, [open])
  if (!action.search) return { top: undefined, actions: action.actions, empty: null }
  const term = query.trim().toLocaleLowerCase()
  const actions = term ? action.actions.filter((item) => item.label.toLocaleLowerCase().includes(term)) : action.actions
  return {
    top: <MenuSearch label={action.search} value={query} onValueChange={setQuery} />,
    actions,
    empty: actions.length ? null : <MenuEmpty>{t('lab.menu.noMatches')}</MenuEmpty>,
  }
}

/** The menu a Radix `DropdownMenu.Trigger` opens. It covers its button, or opens on `side` of it. */
export function ActionsMenu({
  menu,
  label,
  top,
  side,
  children,
}: {
  menu: MenuContext
  label: string
  top?: React.ReactNode
  side?: 'top' | 'bottom'
  children: React.ReactNode
}) {
  return (
    <DropdownMenu.Portal container={menu.container}>
      <MenuSurface asChild top={top} cover={!side} side={side}>
        <DropdownMenu.Content
          className="lab-actions-menu"
          data-lab-actions-owner={menu.ownerId}
          {...(menu.container ? { collisionBoundary: menu.container } : {})}
          aria-label={label}
        >
          {children}
        </DropdownMenu.Content>
      </MenuSurface>
    </DropdownMenu.Portal>
  )
}

/** One menu's rows. The 18px leading slot is reserved only when some row has an icon, check or loader. */
export function MenuActions({ actions, menu }: { actions: readonly Action[]; menu: MenuContext }) {
  const leading = menuHasLeading(actions, menu.pending)
  return (
    <>
      {actions.map((action) => (
        <MenuAction key={action.id} action={action} menu={menu} leading={leading} />
      ))}
    </>
  )
}

function MenuAction({
  action,
  menu,
  leading,
}: {
  action: Action
  menu: MenuContext
  leading: boolean
}) {
  const loading = action.loading || menu.pending.has(action.id)
  const disabled = action.disabled || loading
  const content = (
    <>
      {leading && (
        <span className="lab-actions-menu__leading" aria-hidden="true">
          {loading ? (
            <PixelLoader size={17} decorative />
          ) : action.type === 'toggle' ? (
            <DropdownMenu.ItemIndicator>
              <F7Checkmark size={18} />
            </DropdownMenu.ItemIndicator>
          ) : (
            action.icon
          )}
        </span>
      )}
      <span className="lab-actions-menu__label">{action.label}</span>
    </>
  )
  if (action.type === 'group')
    return <SubmenuAction action={action} menu={menu} leading={leading} />
  if (action.type === 'toggle')
    return (
      <DropdownMenu.CheckboxItem
        className="lab-actions-menu__item"
        data-lab-corners
        data-destructive={action.destructive || action.variant === 'destructive' || undefined}
        disabled={disabled}
        checked={action.checked}
        onCheckedChange={(checked) => menu.execute(action, checked === true)}
        aria-busy={loading || undefined}
        textValue={action.label}
      >
        {content}
      </DropdownMenu.CheckboxItem>
    )
  return (
    <DropdownMenu.Item
      className="lab-actions-menu__item"
      data-lab-corners
      data-destructive={action.destructive || action.variant === 'destructive' || undefined}
      disabled={disabled}
      onSelect={() => menu.execute(action)}
      aria-busy={loading || undefined}
      textValue={action.label}
    >
      {content}
    </DropdownMenu.Item>
  )
}

function SubmenuAction({
  action,
  menu,
  leading,
}: {
  action: GroupAction
  menu: MenuContext
  leading: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const search = useGroupSearch(action, open)
  return (
    <Submenu
      open={open}
      onOpenChange={(next) => {
        if (next && action.onOpen?.() === false) return
        setOpen(next)
      }}
    >
      <SubmenuTrigger
        className="lab-actions-menu__item"
        data-lab-corners
        disabled={action.disabled || action.loading || !action.actions.length}
        aria-busy={action.loading || undefined}
        data-destructive={action.destructive || action.variant === 'destructive' || undefined}
        textValue={action.label}
      >
        {leading && (
          <span className="lab-actions-menu__leading" aria-hidden="true">
            {action.loading ? <PixelLoader size={17} decorative /> : action.icon}
          </span>
        )}
        <span className="lab-actions-menu__label">{action.label}</span>
        <F7ChevronRight
          className="lab-actions-menu__chevron lab-dir-flip"
          size={16}
          aria-hidden="true"
        />
      </SubmenuTrigger>
      <DropdownMenu.Portal container={menu.container}>
        <MenuSurface asChild cover={false} top={search.top}>
          <DropdownMenu.SubContent
            className="lab-actions-menu"
            data-lab-actions-owner={menu.ownerId}
            {...(menu.container ? { collisionBoundary: menu.container } : {})}
            aria-label={action.label}
          >
            <MenuActions actions={search.actions} menu={menu} />
            {search.empty}
          </DropdownMenu.SubContent>
        </MenuSurface>
      </DropdownMenu.Portal>
    </Submenu>
  )
}

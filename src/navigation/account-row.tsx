'use client'

import * as React from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ActionsMenu, MenuActions, type MenuContext } from '../actions/actions-menu'
import type { Action } from '../actions/types'
import { useI18n } from '../i18n'
import { useFloatingBoundary } from '../menu/boundary'
import { Avatar } from '../primitives/avatar'
import { Button } from '../primitives/button'
import { Tooltip } from '../primitives/tooltip'
import { useNavigationScope } from './navigation-context'
import { usePageSide } from './navigation-row'
import { NavigationCopy } from './navigation-tile'
import './navigation-tile.css'

export type AccountRowProps = {
  /** Who is signed in. */
  name: string
  /** The line under the name, usually the email address. */
  detail?: string
  /** Picture URL; the name's initials show without one. */
  src?: string
  /** The account's menu: settings, then "Sign out" last and `destructive`. */
  actions: readonly Action[]
  /** Icon buttons after the name: `LanguageSwitcher iconOnly` and `ThemeSwitch`. Under the avatar in the rail. */
  children?: React.ReactNode
}

const NOTHING_PENDING: ReadonlySet<string> = new Set()

/** The signed-in person at the foot of a sidebar. Their avatar and name open the account's menu. */
export function AccountRow({ name, detail, src, actions, children }: AccountRowProps) {
  const { t, dir } = useI18n()
  const { rail, leave } = useNavigationScope()
  const side = usePageSide()
  const menu: MenuContext = {
    container: useFloatingBoundary(),
    pending: NOTHING_PENDING,
    execute(action, checked) {
      leave()
      if (action.type === 'toggle') void action.onCheckedChange(checked ?? !action.checked)
      else void action.onAction()
    },
  }
  const avatar = <Avatar src={src} name={name} alt="" size="sm" />
  return (
    <div className="lab-account-row" data-rail={rail || undefined}>
      <DropdownMenu.Root modal={false} dir={dir}>
        <Tooltip text={rail ? name : undefined} side={side}>
          <DropdownMenu.Trigger asChild>
            <Button
              variant="text"
              appearance="toolbar"
              className="lab-account-trigger"
              aria-label={t('lab.nav.accountMenu', { name })}
            >
              {avatar}
              {!rail && <NavigationCopy label={name} detail={detail} />}
            </Button>
          </DropdownMenu.Trigger>
        </Tooltip>
        <ActionsMenu menu={menu} label={t('lab.nav.account')} side="top">
          <DropdownMenu.Label className="lab-account-heading">
            {avatar}
            <NavigationCopy label={name} detail={detail} />
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="lab-menu__separator" />
          <MenuActions actions={actions} menu={menu} />
        </ActionsMenu>
      </DropdownMenu.Root>
      {children != null && <div className="lab-account-tools">{children}</div>}
    </div>
  )
}

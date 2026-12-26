import { useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { F7Bag, F7CubeBox, F7Gear, F7SquareArrowRight } from '@feeef.dev/ui/icons'
import { MenuSurface } from '@feeef.dev/ui/menu'
import { AccountRow, NavigationItem, NavigationList, NavigationTile } from '@feeef.dev/ui/navigation'
import { Avatar } from '@feeef.dev/ui/primitives/avatar'
import { ThemeSwitch } from '@feeef.dev/ui/theme'
import '../nav-demo.css'

const STORES = [
  { name: 'Atlas Store', slug: 'atlas.feeef.store' },
  { name: 'Casbah Kids', slug: 'casbah.feeef.store' },
]

export default function Account() {
  const [store, setStore] = useState(STORES[0])
  return (
    <div className="nav-demo-side" data-footer>
      <NavigationList label="Store">
        <NavigationItem label="Orders" icon={<F7Bag />} active />
        <NavigationItem label="Products" icon={<F7CubeBox />} />
      </NavigationList>
      <AccountRow
        name="Amina Benali"
        detail="amina@atlas.dz"
        actions={[
          { type: 'action', id: 'settings', label: 'Settings', icon: <F7Gear />, onAction: () => {} },
          { type: 'action', id: 'out', label: 'Sign out', icon: <F7SquareArrowRight />, destructive: true, onAction: () => {} },
        ]}
      >
        <ThemeSwitch />
      </AccountRow>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <NavigationTile label={store.name} detail={store.slug} icon={<Avatar name={store.name} alt="" size="sm" />} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <MenuSurface asChild cover={false} side="top">
            <DropdownMenu.Content className="lab-actions-menu" aria-label="Stores">
              {STORES.map((item) => (
                <DropdownMenu.Item key={item.slug} className="lab-actions-menu__item" onSelect={() => setStore(item)}>
                  {item.name}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </MenuSurface>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}

export const meta = {
  title: 'Account and store',
  description:
    'The foot of a sidebar: AccountRow opens the account menu, NavigationTile opens the other stores. Both show only their picture in the rail.',
}

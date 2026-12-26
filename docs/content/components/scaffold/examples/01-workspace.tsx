import { useState } from 'react'
import { F7Bag, F7CubeBox, F7Gear, F7Person2, F7Plus, F7Search, F7Shippingbox, F7SquareArrowRight } from '@feeef.dev/ui/icons'
import {
  Scaffold,
  ScaffoldAppBar,
  ScaffoldSide,
  ScaffoldSideHeader,
  ScaffoldToggleButton,
} from '@feeef.dev/ui/workspace/scaffold'
import { AccountRow, NavigationGroup, NavigationItem, NavigationList } from '@feeef.dev/ui/navigation'
import { ThemeSwitch } from '@feeef.dev/ui/theme'
import { ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { Dock } from '@feeef.dev/ui/dock'
import { Button, IconButton } from '@feeef.dev/ui/primitives/button'
import '../scaffold-demo.css'

const PAGES = [
  { label: 'Products', icon: <F7CubeBox /> },
  { label: 'Deliveries', icon: <F7Shippingbox /> },
  { label: 'Customers', icon: <F7Person2 /> },
]

/** The pages inside Orders. `null` is every order. */
const ROOMS = [
  { id: null, label: 'All orders' },
  { id: 'open', label: 'Open' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
]

const ORDERS = [
  { id: '#1048', customer: 'Amina Benali', city: 'Alger', total: '4 500 DA', room: 'open' },
  { id: '#1047', customer: 'Yacine Haddad', city: 'Oran', total: '2 900 DA', room: 'open' },
  { id: '#1046', customer: 'Sara Meziane', city: 'Constantine', total: '7 200 DA', room: 'confirmed' },
  { id: '#1045', customer: 'Karim Saidi', city: 'Blida', total: '3 100 DA', room: 'shipped' },
  { id: '#1044', customer: 'Lina Cherif', city: 'Sétif', total: '5 650 DA', room: 'shipped' },
  { id: '#1043', customer: 'Omar Belkacem', city: 'Annaba', total: '1 800 DA', room: 'delivered' },
]

export default function Workspace() {
  const [page, setPage] = useState('Orders')
  const [room, setRoom] = useState<string | null>(null)
  const title = page === 'Orders' ? ROOMS.find((r) => r.id === room)!.label : page
  const orders = ORDERS.filter((o) => room == null || o.room === room)

  const select = (next: string, nextRoom: string | null = null) => {
    setPage(next)
    setRoom(nextRoom)
  }

  // The rows follow the scaffold by themselves: icons in the rail, and a choice closes the drawer.
  const side = (
    <ScaffoldSide
      leading={<ScaffoldSideHeader>Atlas Store</ScaffoldSideHeader>}
      trailing={
        <AccountRow
          name="Amina Benali"
          detail="amina@atlas.dz"
          actions={[
            { type: 'action', id: 'settings', label: 'Settings', icon: <F7Gear />, onAction: () => select('Settings') },
            { type: 'action', id: 'out', label: 'Sign out', icon: <F7SquareArrowRight />, destructive: true, onAction: () => {} },
          ]}
        >
          <ThemeSwitch />
        </AccountRow>
      }
    >
      <NavigationList label="Store pages">
        <NavigationGroup label="Orders" icon={<F7Bag />} active={page === 'Orders'}>
          {ROOMS.map((r) => (
            <NavigationItem
              key={r.label}
              label={r.label}
              trailing={ORDERS.filter((o) => r.id == null || o.room === r.id).length}
              active={page === 'Orders' && room === r.id}
              onSelect={() => select('Orders', r.id)}
            />
          ))}
        </NavigationGroup>
        {PAGES.map((item) => (
          <NavigationItem
            key={item.label}
            label={item.label}
            icon={item.icon}
            active={page === item.label}
            onSelect={() => select(item.label)}
          />
        ))}
      </NavigationList>
    </ScaffoldSide>
  )

  return (
    <div className="scaffold-demo-frame">
      {/* The demo frame is a small page, so it switches to the drawer below 560px instead of 720px. */}
      <Scaffold
        contentLabel={title}
        compactBreakpoint={560}
        side={side}
        appBar={(state) => (
          <ScaffoldAppBar
            leading={
              (state.compact || state.sideMode === 'hidden') && (
                <ToolbarGroup label="Navigation">
                  <ScaffoldToggleButton />
                </ToolbarGroup>
              )
            }
            trailing={
              <ToolbarGroup label="Page actions">
                <IconButton
                  variant="text"
                  appearance="toolbar"
                  aria-label="Search orders"
                >
                  <F7Search />
                </IconButton>
              </ToolbarGroup>
            }
          >
            <ToolbarGroup label="Current page">
              <span className="scaffold-demo-title">{title}</span>
            </ToolbarGroup>
          </ScaffoldAppBar>
        )}
        bottom={
          <Dock label="Order actions">
            <Button variant="filled">
              <F7Plus />
              New order
            </Button>
          </Dock>
        }
      >
        <div className="scaffold-demo-list">
          {orders.map((order) => (
            <div key={order.id} className="scaffold-demo-row">
              <span>
                <strong>
                  {order.id} · {order.customer}
                </strong>
                <small>{order.city} · Cash on delivery</small>
              </span>
              <strong>{order.total}</strong>
            </div>
          ))}
        </div>
      </Scaffold>
    </div>
  )
}

export const meta = {
  title: 'Workspace',
  description:
    'Sidebar, floating app bar, content and a bottom dock. Use the toggle to step the sidebar from expanded to rail to hidden; on a narrow screen it opens the drawer.',
}

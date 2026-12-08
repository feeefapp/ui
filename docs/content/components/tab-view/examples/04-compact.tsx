import { useState, type ReactNode } from 'react'
import { MessageSquare, Package, Settings, ShoppingBag } from 'lucide-react'
import { NavigationPage, NavigationStack, TabView } from '@feeef.dev/ui/containers'
import { ListRow, ListSection } from '@feeef.dev/ui/primitives/list'
import { Device } from '../../../../src/blocks/device'

const CUSTOMERS = ['Amina Benali', 'Yacine Haddad', 'Sara Meziane', 'Karim Saidi', 'Lina Cherif', 'Omar Belkacem']
const ROWS = Array.from({ length: 30 }, (_, i) => `#${1048 - i} · ${CUSTOMERS[i % 6]}`)

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <NavigationStack label={title}>
      <NavigationPage key="root" title={title}>
        {children}
      </NavigationPage>
    </NavigationStack>
  )
}

function Rows() {
  return (
    <ListSection>
      {ROWS.map((row) => (
        <ListRow key={row} chevron title={row} onClick={() => {}} />
      ))}
    </ListSection>
  )
}

export default function Compact() {
  const [tab, setTab] = useState('orders')
  return (
    <Device label="A phone whose tab bar shrinks and hides its labels while scrolling" height={480}>
      <div className="demo-fill">
        <TabView
          label="Store"
          minimize="compact"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'orders', label: 'Orders', icon: <ShoppingBag />, content: <Page title="Orders"><Rows /></Page> },
            { id: 'inbox', label: 'Inbox', icon: <MessageSquare />, content: <Page title="Inbox"><Rows /></Page> },
            { id: 'products', label: 'Products', icon: <Package />, content: <Page title="Products"><Rows /></Page> },
            { id: 'settings', label: 'Settings', icon: <Settings />, content: <Page title="Settings"><Rows /></Page> },
          ]}
        />
      </div>
    </Device>
  )
}

export const meta = {
  title: 'Compact on scroll',
  description:
    'minimize="compact": scroll down and the whole bar shrinks a little, its labels fading as the icons settle in the middle of their tabs; scroll up and it grows back. Every tab stays a tap away.',
}

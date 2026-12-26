import { useState, type ReactNode } from 'react'
import { F7Bag, F7ChartBar, F7CubeBox, F7Gear, F7Person2, F7Search, F7Shippingbox } from '@feeef.dev/ui/icons'
import { NavigationItem, NavigationList, NavigationSection } from '@feeef.dev/ui/navigation'
import '../nav-demo.css'

const MAIN = [
  { label: 'Orders', icon: <F7Bag /> },
  { label: 'Products', icon: <F7CubeBox /> },
  { label: 'Deliveries', icon: <F7Shippingbox /> },
  { label: 'Customers', icon: <F7Person2 /> },
]
const STORE = [
  { label: 'Analytics', icon: <F7ChartBar /> },
  { label: 'Settings', icon: <F7Gear /> },
]

export default function Sidebar() {
  const [page, setPage] = useState('Orders')
  const item = ({ label, icon }: { label: string; icon: ReactNode }) => (
    <NavigationItem key={label} label={label} icon={icon} active={page === label} onSelect={() => setPage(label)} />
  )
  return (
    <div className="nav-demo-side">
      <NavigationList label="Main">
        <NavigationItem label="Search" icon={<F7Search />} shortcut="⌘K" onSelect={() => setPage('Orders')} />
        {MAIN.map(item)}
        <NavigationSection label="Store">{STORE.map(item)}</NavigationSection>
      </NavigationList>
    </div>
  )
}

export const meta = {
  title: 'Sidebar navigation',
  description:
    'NavigationList is the nav landmark and spaces the rows; NavigationSection puts a heading over a run of them. active marks the current page, and shortcut shows the keys that do the same.',
}

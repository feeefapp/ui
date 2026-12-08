import { useState, type ReactNode } from 'react'
import { F7Bag, F7ChartBar, F7CubeBox, F7Gear, F7Person2, F7Shippingbox } from '@feeef.dev/ui/icons'
import { NavigationItem } from '@feeef.dev/ui/navigation/navigation-item'
import '../nav-demo.css'

const MAIN = [
  { label: 'Orders', icon: <F7Bag /> },
  { label: 'Products', icon: <F7CubeBox /> },
  { label: 'Deliveries', icon: <F7Shippingbox /> },
  { label: 'Customers', icon: <F7Person2 /> },
]
const MORE = [
  { label: 'Analytics', icon: <F7ChartBar /> },
  { label: 'Settings', icon: <F7Gear /> },
]

export default function Sidebar() {
  const [page, setPage] = useState('Orders')
  const item = ({ label, icon }: { label: string; icon: ReactNode }) => (
    <NavigationItem
      key={label}
      compact={false}
      label={label}
      icon={icon}
      active={page === label}
      onSelect={() => setPage(label)}
    />
  )
  return (
    <nav aria-label="Store" className="nav-demo-side">
      {MAIN.map(item)}
      <span className="nav-demo-side-heading">STORE</span>
      {MORE.map(item)}
    </nav>
  )
}

export const meta = {
  title: 'Sidebar navigation',
  description:
    'Each item is an icon and a label. active marks the current page; put the items in a nav with an aria-label.',
}

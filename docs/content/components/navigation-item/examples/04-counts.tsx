import { useState } from 'react'
import { F7Bag, F7ChevronRight, F7CubeBox, F7Shippingbox, F7Tray } from '@feeef.dev/ui/icons'
import { NavigationItem, NavigationList } from '@feeef.dev/ui/navigation'
import '../nav-demo.css'

const PAGES = [
  { label: 'Orders', icon: <F7Bag />, trailing: '12' },
  { label: 'Deliveries', icon: <F7Shippingbox />, trailing: '3' },
  { label: 'Products', icon: <F7CubeBox /> },
  { label: 'Inbox', icon: <F7Tray />, trailing: <F7ChevronRight className="lab-dir-flip" aria-hidden="true" /> },
]

export default function Counts() {
  const [page, setPage] = useState('Orders')
  return (
    <div className="nav-demo-side">
      <NavigationList label="Store">
        {PAGES.map((item) => (
          <NavigationItem
            key={item.label}
            label={item.label}
            icon={item.icon}
            trailing={item.trailing}
            active={page === item.label}
            onSelect={() => setPage(item.label)}
          />
        ))}
      </NavigationList>
    </div>
  )
}

export const meta = {
  title: 'Counts and chevrons',
  description:
    'trailing puts a count, badge or chevron in a square at the end, the same size as the icon square at the start.',
}

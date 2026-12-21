import { useState } from 'react'
import { F7Bag, F7CubeBox } from '@feeef.dev/ui/icons'
import { NavigationGroup, NavigationItem, NavigationList } from '@feeef.dev/ui/navigation'
import '../nav-demo.css'

const GROUPS = [
  { label: 'Orders', icon: <F7Bag />, pages: ['All orders', 'To confirm', 'Shipped'] },
  { label: 'Products', icon: <F7CubeBox />, pages: ['Catalog', 'Categories', 'Stock'] },
]

export default function Groups() {
  const [page, setPage] = useState('To confirm')
  return (
    <div className="nav-demo-side">
      <NavigationList label="Store">
        {GROUPS.map((group) => (
          <NavigationGroup key={group.label} label={group.label} icon={group.icon} active={group.pages.includes(page)}>
            {group.pages.map((label) => (
              <NavigationItem key={label} label={label} active={page === label} onSelect={() => setPage(label)} />
            ))}
          </NavigationGroup>
        ))}
      </NavigationList>
    </div>
  )
}

export const meta = {
  title: 'Groups',
  description:
    'A group opens itself when the current page is inside, and shows as selected while closed. In a rail its icon opens the pages in a panel beside it.',
}

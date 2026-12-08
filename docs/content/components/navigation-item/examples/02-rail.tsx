import { useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { F7Bag, F7CubeBox, F7Person2, F7Shippingbox } from '@feeef.dev/ui/icons'
import { NavigationItem } from '@feeef.dev/ui/navigation/navigation-item'
import { SlideSwitch } from '@feeef.dev/ui/primitives/slider'
import '../nav-demo.css'

const PAGES = [
  { label: 'Orders', icon: <F7Bag /> },
  { label: 'Products', icon: <F7CubeBox /> },
  { label: 'Deliveries', icon: <F7Shippingbox /> },
  { label: 'Customers', icon: <F7Person2 /> },
]

export default function Rail() {
  const [page, setPage] = useState('Products')
  const [compact, setCompact] = useState(true)
  return (
    // Rail tooltips need a Radix Tooltip.Provider; apps usually mount one at the root.
    <Tooltip.Provider delayDuration={200}>
      <div className="nav-demo-layout">
        <nav aria-label="Store" className="nav-demo-side" data-compact={compact}>
          {PAGES.map((item) => (
            <NavigationItem
              key={item.label}
              compact={compact}
              label={item.label}
              icon={item.icon}
              active={page === item.label}
              onSelect={() => setPage(item.label)}
            />
          ))}
        </nav>
        <div className="demo-row">
          <span aria-hidden="true">Rail</span>
          <SlideSwitch label="Rail" checked={compact} onCheckedChange={setCompact} />
        </div>
      </div>
    </Tooltip.Provider>
  )
}

export const meta = {
  title: 'Rail',
  description:
    'compact hides the label visually (it stays the accessible name) and shows it as a tooltip on hover and focus. Use it in a 64px sidebar rail.',
}

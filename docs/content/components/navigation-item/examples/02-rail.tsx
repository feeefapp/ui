import { useState } from 'react'
import { F7Bag, F7CubeBox, F7Person2, F7Shippingbox } from '@feeef.dev/ui/icons'
import { NavigationItem, NavigationList } from '@feeef.dev/ui/navigation'
import { TooltipProvider } from '@feeef.dev/ui/primitives/tooltip'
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
    // A ScaffoldSide brings its own TooltipProvider and sets the rail; this one stands alone.
    <TooltipProvider>
      <div className="nav-demo-layout">
        <div className="nav-demo-side" data-compact={compact}>
          <NavigationList label="Store">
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
          </NavigationList>
        </div>
        <div className="demo-row">
          <span aria-hidden="true">Rail</span>
          <SlideSwitch label="Rail" checked={compact} onCheckedChange={setCompact} />
        </div>
      </div>
    </TooltipProvider>
  )
}

export const meta = {
  title: 'Rail',
  description:
    'In a rail the label becomes a tooltip and stays the accessible name. Inside a Scaffold this happens by itself; compact forces it elsewhere.',
}

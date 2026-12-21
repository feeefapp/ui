import { useState, type AnchorHTMLAttributes } from 'react'
import { F7Bag, F7CubeBox, F7Shippingbox } from '@feeef.dev/ui/icons'
import { NavigationItem, NavigationList } from '@feeef.dev/ui/navigation'
import '../nav-demo.css'

const PAGES = [
  { label: 'Orders', to: '/orders', icon: <F7Bag /> },
  { label: 'Products', to: '/products', icon: <F7CubeBox /> },
  { label: 'Deliveries', to: '/deliveries', icon: <F7Shippingbox /> },
]

export default function Links() {
  const [path, setPath] = useState('/orders')
  return (
    <div className="nav-demo-layout">
      <div className="nav-demo-side">
        <NavigationList label="Store">
          {PAGES.map((page) => (
            <NavigationItem key={page.to} label={page.label} icon={page.icon} active={path === page.to} asChild>
              <RouterLink to={page.to} navigate={setPath} />
            </NavigationItem>
          ))}
        </NavigationList>
      </div>
      <p className="nav-demo-status" role="status">
        Current path: {path}
      </p>
    </div>
  )
}

/** Stands in for your router's Link (React Router, TanStack Router, next/link). */
function RouterLink({ to, navigate, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & {
  to: string
  navigate: (to: string) => void
}) {
  return (
    <a
      {...props}
      href={to}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        navigate(to)
      }}
    />
  )
}

export const meta = {
  title: 'Router links',
  description:
    'asChild turns your router’s link into the row, so pages change without a reload while middle-click and “open in new tab” still work. For a plain link use href.',
}

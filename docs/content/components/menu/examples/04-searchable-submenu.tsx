import { useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { F7ChevronRight, F7Ellipsis, F7Printer, F7Shippingbox, F7Trash } from '@feeef.dev/ui/icons'
import { IconButton } from '@feeef.dev/ui/primitives/button'
import { MenuEmpty, MenuSearch, MenuSurface } from '@feeef.dev/ui/menu'
import '@feeef.dev/ui/actions/actions.css'

const item = 'lab-actions-menu__item'

const couriers = [
  'Yalidine', 'ZR Express', 'Maystro', 'Ecotrack', 'Noest', 'Procolis', 'Guepex', 'World Express',
  'Anderson', 'DHD', 'Speed Mail', 'EMS Algérie',
]

export default function SearchableSubmenu() {
  const [status, setStatus] = useState('Order #10482 · Confirmed')
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const matches = couriers.filter((name) => name.toLowerCase().includes(term))

  return (
    <div className="demo-row">
      <span role="status">{status}</span>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <IconButton variant="text" aria-label="Order actions">
            <F7Ellipsis size={20} />
          </IconButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <MenuSurface asChild>
            <DropdownMenu.Content className="lab-actions-menu" aria-label="Order actions">
              <DropdownMenu.Item className={item} onSelect={() => setStatus('Label sent to printer.')}>
                <F7Printer size={18} aria-hidden="true" />
                Print shipping label
              </DropdownMenu.Item>
              <DropdownMenu.Sub onOpenChange={(open) => open && setQuery('')}>
                <DropdownMenu.SubTrigger className={item}>
                  <F7Shippingbox size={18} aria-hidden="true" />
                  <span style={{ flex: 1 }}>Send with</span>
                  <F7ChevronRight size={16} aria-hidden="true" className="lab-dir-flip" />
                </DropdownMenu.SubTrigger>
                <DropdownMenu.Portal>
                  <MenuSurface
                    asChild
                    cover={false}
                    top={<MenuSearch label="Search couriers" value={query} onValueChange={setQuery} />}
                  >
                    <DropdownMenu.SubContent
                      className="lab-actions-menu"
                      aria-label="Couriers"
                      style={{ maxBlockSize: 'min(300px, var(--radix-dropdown-menu-content-available-height))' }}
                    >
                      {matches.map((courier) => (
                        <DropdownMenu.Item
                          key={courier}
                          className={item}
                          onSelect={() => setStatus(`Order #10482 · Sent with ${courier}`)}
                        >
                          {courier}
                        </DropdownMenu.Item>
                      ))}
                      {matches.length === 0 && <MenuEmpty>No courier matches “{query}”</MenuEmpty>}
                    </DropdownMenu.SubContent>
                  </MenuSurface>
                </DropdownMenu.Portal>
              </DropdownMenu.Sub>
              <DropdownMenu.Item className={item} data-destructive onSelect={() => setStatus('Order #10482 · Cancelled')}>
                <F7Trash size={18} aria-hidden="true" />
                Cancel order
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </MenuSurface>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}

export const meta = {
  title: 'Searchable submenu',
  description:
    'A long submenu with its own search field. Submenus have no flight: they appear beside their row and go at once.',
}

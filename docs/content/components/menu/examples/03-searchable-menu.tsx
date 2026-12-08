import { useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { F7Checkmark, F7ChevronDown } from '@feeef.dev/ui/icons'
import { Button } from '@feeef.dev/ui/primitives/button'
import { MenuEmpty, MenuSearch, MenuSurface } from '@feeef.dev/ui/menu'
import '@feeef.dev/ui/actions/actions.css'

const item = 'lab-actions-menu__item'

const wilayas = [
  '01 Adrar', '05 Batna', '06 Béjaïa', '09 Blida', '13 Tlemcen', '15 Tizi Ouzou', '16 Alger',
  '19 Sétif', '23 Annaba', '25 Constantine', '30 Ouargla', '31 Oran', '35 Boumerdès', '47 Ghardaïa',
]

export default function SearchableMenu() {
  const [wilaya, setWilaya] = useState('16 Alger')
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const matches = wilayas.filter((name) => name.toLowerCase().includes(term))

  return (
    <DropdownMenu.Root modal={false} onOpenChange={(open) => open && setQuery('')}>
      <DropdownMenu.Trigger asChild>
        <Button variant="outlined">
          Wilaya · {wilaya} <F7ChevronDown size={16} aria-hidden="true" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <MenuSurface asChild top={<MenuSearch label="Search wilayas" value={query} onValueChange={setQuery} />}>
          <DropdownMenu.Content className="lab-actions-menu" aria-label="Wilaya" style={{ maxBlockSize: 'min(360px, var(--radix-dropdown-menu-content-available-height))' }}>
            {matches.map((name) => (
              <DropdownMenu.Item key={name} className={item} onSelect={() => setWilaya(name)}>
                <span style={{ flex: 1 }}>{name}</span>
                {name === wilaya && <F7Checkmark size={16} aria-hidden="true" />}
              </DropdownMenu.Item>
            ))}
            {matches.length === 0 && <MenuEmpty>No wilaya matches “{query}”</MenuEmpty>}
          </DropdownMenu.Content>
        </MenuSurface>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export const meta = {
  title: 'Searchable menu',
  description:
    'MenuSearch as the menu’s top: the field takes focus when the menu opens and stays while the rows scroll. Typing on a row types into it, ↓ moves into the rows, Enter picks the first match.',
}

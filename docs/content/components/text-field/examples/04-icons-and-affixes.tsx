import { useState } from 'react'
import { F7Phone, F7Search, F7Xmark } from '@feeef.dev/ui/icons'
import { IconButton } from '@feeef.dev/ui/primitives/button'
import { TextField } from '@feeef.dev/ui/primitives/text-field'

export default function IconsAndAffixes() {
  const [query, setQuery] = useState('Sneakers')
  return (
    <div className="demo-column">
      <TextField
        aria-label="Search products"
        placeholder="Search products"
        type="search"
        leadingIcon={<F7Search size={18} />}
        value={query}
        onValueChange={setQuery}
        trailing={
          query && (
            <IconButton variant="text" controlSize="small" aria-label="Clear search" onClick={() => setQuery('')}>
              <F7Xmark size={16} />
            </IconButton>
          )
        }
      />
      <TextField
        hint="Phone number"
        type="tel"
        inputMode="tel"
        leadingIcon={<F7Phone size={18} />}
        leading="+213"
      />
      <TextField hint="Delivery price" inputMode="numeric" defaultValue="600" trailing="DZD" />
    </div>
  )
}

export const meta = {
  title: 'Icons, prefixes and actions',
  description: 'leadingIcon is decorative; leading and trailing hold prefixes, units or a small action. The text inset follows their width.',
}

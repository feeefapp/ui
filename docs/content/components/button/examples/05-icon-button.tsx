import { F7Bell, F7Ellipsis, F7Gear, F7Trash } from '@feeef.dev/ui/icons'
import { IconButton } from '@feeef.dev/ui/primitives/button'

export default function IconButtons() {
  return (
    <div className="demo-row">
      <IconButton variant="text" aria-label="Notifications">
        <F7Bell size={20} />
      </IconButton>
      <IconButton variant="elevated" aria-label="Settings">
        <F7Gear size={20} />
      </IconButton>
      <IconButton variant="tonal" aria-label="More actions">
        <F7Ellipsis size={20} />
      </IconButton>
      <IconButton variant="destructive" controlSize="small" aria-label="Delete">
        <F7Trash size={18} />
      </IconButton>
    </div>
  )
}

export const meta = {
  title: 'Icon buttons',
  description: 'IconButton is square and requires an aria-label, because the icon is its only content.',
}

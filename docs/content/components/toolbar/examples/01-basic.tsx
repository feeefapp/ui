import { F7ArrowDownToLine, F7ArrowLeft, F7Ellipsis, F7Plus } from '@feeef.dev/ui/icons'
import { Toolbar, ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { Button, IconButton } from '@feeef.dev/ui/primitives/button'
import '../toolbar-demo.css'

export default function Basic() {
  return (
    <div className="toolbar-demo-surface">
      <Toolbar
        label="Products"
        leading={
          <ToolbarGroup label="Navigation">
            <IconButton variant="text" appearance="toolbar" aria-label="Back to store">
              <F7ArrowLeft className="lab-dir-flip" />
            </IconButton>
            <span className="toolbar-demo-title">Products</span>
          </ToolbarGroup>
        }
        trailing={
          <ToolbarGroup label="Product actions">
            <IconButton variant="text" appearance="toolbar" aria-label="Export CSV">
              <F7ArrowDownToLine />
            </IconButton>
            <IconButton variant="text" appearance="toolbar" aria-label="More actions">
              <F7Ellipsis />
            </IconButton>
            <Button variant="filled" appearance="toolbar">
              <F7Plus />
              Add product
            </Button>
          </ToolbarGroup>
        }
      />
    </div>
  )
}

export const meta = {
  title: 'Leading and trailing groups',
  description:
    'Toolbar only lays out its two sides. Each ToolbarGroup is one glass pill for related controls; the gap between them stays click-through.',
}

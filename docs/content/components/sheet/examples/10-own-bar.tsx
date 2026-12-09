import { useState } from 'react'
import { F7ArrowClockwise, F7Cube } from '@feeef.dev/ui/icons'
import { Sheet } from '@feeef.dev/ui/containers'
import { ListRow, ListSection } from '@feeef.dev/ui/primitives/list'
import { Button, IconButton } from '@feeef.dev/ui/primitives/button'
import { ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { ScaffoldAppBar } from '@feeef.dev/ui/workspace/scaffold'
import { Device } from '../../../../src/blocks/device'

export default function ParcelSheet() {
  const [open, setOpen] = useState(false)
  return (
    <Device label="A phone with a parcel sheet" height={640}>
      {(screen) => (
        <>
          <div className="demo-fill demo-sheet-page">
            <p>Parcel 7192140 · Submitted</p>
            <Button variant="filled" onClick={() => setOpen(true)}>
              <F7Cube size={18} /> Open parcel
            </Button>
          </div>
          <Sheet open={open} onOpenChange={setOpen} label="Parcel 7192140" container={screen} detents={['large']}>
            {/* No title on the sheet: its content brings the bar, and the bar takes the close bubble. */}
            <ScaffoldAppBar
              trailing={
                <ToolbarGroup label="Parcel actions">
                  <IconButton variant="ghost" appearance="toolbar" aria-label="Sync">
                    <F7ArrowClockwise />
                  </IconButton>
                </ToolbarGroup>
              }
            >
              <ToolbarGroup label="Parcel">
                <span style={{ padding: '0 12px', fontWeight: 600 }}>Parcel</span>
              </ToolbarGroup>
            </ScaffoldAppBar>
            <ListSection header="Recipient">
              <ListRow title="Name" trailing="Amina Benali" />
              <ListRow title="Phone" trailing="0555 12 34 56" />
              <ListRow title="Delivery" trailing="Home" />
            </ListSection>
          </Sheet>
        </>
      )}
    </Device>
  )
}

export const meta = {
  title: 'Content with its own bar',
  description:
    'A sheet with no title, leading or trailing gives its close bubble to the first top bar in its content (a ScaffoldAppBar, or any bar ending in PresentationCloseBubble): no row holds only the close.',
}

import { useId, useState } from 'react'
import { F7Heart, F7SquareArrowUp, F7Xmark } from '@feeef.dev/ui/icons'
import { GlassContainer, GlassScope } from '@feeef.dev/ui/glass'
import { ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { IconButton } from '@feeef.dev/ui/primitives/button'
import { SegmentedControl } from '@feeef.dev/ui/primitives/segmented'
import '../glass-container-demo.css'

export default function Adaptive() {
  const backdropId = `container-demo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const [backdrop, setBackdrop] = useState<'photo' | 'page'>('photo')
  return (
    <div className="glass-stage">
      <div className="glass-adaptive-stage" data-lab-backdrop={backdrop === 'photo' ? 'dark' : undefined}>
        <div id={backdropId} className={`glass-stage-source ${backdrop === 'photo' ? 'glass-photo' : 'glass-page'}`} aria-hidden="true" />
        <GlassContainer tint={0} backdropSource={backdropId} className="glass-row">
          <ToolbarGroup label="Close">
            <IconButton variant="text" appearance="toolbar" aria-label="Close">
              <F7Xmark />
            </IconButton>
          </ToolbarGroup>
          <ToolbarGroup label="Photo actions">
            <IconButton variant="text" appearance="toolbar" aria-label="Save">
              <F7Heart />
            </IconButton>
            <IconButton variant="text" appearance="toolbar" aria-label="Share">
              <F7SquareArrowUp />
            </IconButton>
          </ToolbarGroup>
        </GlassContainer>
      </div>
      <GlassScope>
        <ToolbarGroup label="Behind the glass">
          <SegmentedControl
            label="Behind the glass"
            value={backdrop}
            onChange={setBackdrop}
            options={[
              { value: 'photo', label: 'Dark photo' },
              { value: 'page', label: 'Page' },
            ]}
          />
        </ToolbarGroup>
      </GlassScope>
    </div>
  )
}

export const meta = {
  title: 'Adapting to a dark photo',
  description:
    'Over a region marked data-lab-backdrop="dark" the bubbles switch to dark glass with light icons; over the page they keep the theme. In dark mode it works the other way round over light content.',
}

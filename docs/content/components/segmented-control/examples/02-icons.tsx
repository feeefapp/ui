import { useState } from 'react'
import { F7ListBullet, F7RectangleSplit3x1, F7SquareGrid2x2 } from '@feeef.dev/ui/icons'
import { GlassScope } from '@feeef.dev/ui/glass'
import { SegmentedControl } from '@feeef.dev/ui/primitives/segmented'
import { ToolbarGroup } from '@feeef.dev/ui/toolbar'

export default function WithIcons() {
  const [view, setView] = useState<'list' | 'board' | 'grid'>('board')
  return (
    <GlassScope>
      <ToolbarGroup label="Orders view">
        <SegmentedControl
          label="Orders view"
          value={view}
          onChange={setView}
          options={[
            { value: 'list', label: 'List', icon: <F7ListBullet /> },
            { value: 'board', label: 'Board', icon: <F7RectangleSplit3x1 /> },
            { value: 'grid', label: 'Grid', icon: <F7SquareGrid2x2 /> },
          ]}
        />
      </ToolbarGroup>
    </GlassScope>
  )
}

export const meta = {
  title: 'With icons',
  description:
    'Icons are decorative and sit before the label; keep the label. In glass: a ToolbarGroup bubble.',
}

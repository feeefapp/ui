import { useMemo, useState } from 'react'
import { F7Archivebox, F7ArrowDownToLine, F7DocOnDoc, F7Paperplane, F7Pencil, F7Trash } from '@feeef.dev/ui/icons'
import { ActionsBar, type Action } from '@feeef.dev/ui/actions'
import { Slider } from '@feeef.dev/ui/primitives/slider'

export default function Priority() {
  const [width, setWidth] = useState(520)
  const actions = useMemo<Action[]>(
    () => [
      { id: 'delete', type: 'action', label: 'Delete', icon: <F7Trash />, destructive: true, priority: -1, onAction: () => {} },
      { id: 'archive', type: 'action', label: 'Archive', icon: <F7Archivebox />, priority: 0, onAction: () => {} },
      { id: 'duplicate', type: 'action', label: 'Duplicate', icon: <F7DocOnDoc />, priority: 0, onAction: () => {} },
      { id: 'export', type: 'action', label: 'Export', icon: <F7ArrowDownToLine />, priority: 2, onAction: () => {} },
      { id: 'edit', type: 'action', label: 'Edit', icon: <F7Pencil />, priority: 5, onAction: () => {} },
      { id: 'publish', type: 'action', label: 'Publish', icon: <F7Paperplane />, variant: 'filled', priority: 10, onAction: () => {} },
    ],
    []
  )
  return (
    <div className="demo-wide" style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'grid', gap: 4 }}>
        <span aria-hidden="true">Width: {width}px</span>
        <Slider label="Bar width" min={120} max={560} step={10} value={width} onValueChange={setWidth} />
      </div>
      <div style={{ width, maxWidth: '100%', outline: '1px dashed var(--lab-line)', borderRadius: 12, padding: 4 }}>
        <ActionsBar label="Product actions" actions={actions} />
      </div>
      <p style={{ margin: 0, fontSize: 14 }}>
        Priorities: Delete −1 · Archive 0 · Duplicate 0 · Export 2 · Edit 5 · Publish 10. Delete spills
        first, then Duplicate (the later of the two zeros), then Archive.
      </p>
    </div>
  )
}

export const meta = {
  title: 'Overflow by priority',
  description:
    'Drag the slider. Lower priorities shrink into “More actions” first and grow back out of it as space returns; both lists keep source order.',
}

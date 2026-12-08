import { useMemo, useState } from 'react'
import { F7Checkmark, F7PersonCropCircle, F7Printer, F7Shippingbox, F7Trash } from '@feeef.dev/ui/icons'
import { ActionsBar, type Action } from '@feeef.dev/ui/actions'
import { Dock } from '@feeef.dev/ui/dock'

export default function InADock() {
  const [status, setStatus] = useState('3 selected')
  const actions = useMemo<Action[]>(
    () => [
      { id: 'delete', type: 'action', label: 'Delete', icon: <F7Trash />, destructive: true, priority: -1, onAction: () => setStatus('3 orders deleted') },
      { id: 'print', type: 'action', label: 'Print labels', icon: <F7Printer />, onAction: () => setStatus('Labels sent to the printer') },
      { id: 'assign', type: 'action', label: 'Assign agent', icon: <F7PersonCropCircle />, priority: 1, onAction: () => setStatus('Assigned to Amina') },
      { id: 'ship', type: 'action', label: 'Ship', icon: <F7Shippingbox />, priority: 2, onAction: () => setStatus('3 orders sent to Yalidine') },
      { id: 'confirm', type: 'action', label: 'Confirm', icon: <F7Checkmark />, variant: 'filled', priority: 10, onAction: () => setStatus('3 orders confirmed') },
    ],
    []
  )
  return (
    <div className="demo-wide">
      <Dock label="Selected orders" content={<span role="status">{status}</span>}>
        <ActionsBar label="Selected order actions" actions={actions} />
      </Dock>
    </div>
  )
}

export const meta = {
  title: 'In a dock',
  description:
    'The usual home: a dock holds a status tile and the bar, and tells the bar how much room it has.',
}

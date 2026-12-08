import { useMemo, useState } from 'react'
import { F7ArrowDownToLine, F7DocText, F7Eye, F7Flag, F7Table, F7Tag } from '@feeef.dev/ui/icons'
import { ActionsBar, type Action } from '@feeef.dev/ui/actions'

export default function GroupsAndToggles() {
  const [urgent, setUrgent] = useState(false)
  const [hidePaid, setHidePaid] = useState(true)
  const [status, setStatus] = useState('')
  const actions = useMemo<Action[]>(
    () => [
      { id: 'urgent', type: 'toggle', label: 'Urgent', icon: <F7Flag />, checked: urgent, onCheckedChange: setUrgent },
      { id: 'hide-paid', type: 'toggle', label: 'Hide paid', icon: <F7Eye />, display: 'icon', checked: hidePaid, onCheckedChange: setHidePaid },
      {
        id: 'tag',
        type: 'group',
        label: 'Tag',
        icon: <F7Tag />,
        actions: [
          { id: 'tag-vip', type: 'action', label: 'VIP customer', onAction: () => setStatus('Tagged VIP customer') },
          { id: 'tag-return', type: 'action', label: 'Return risk', onAction: () => setStatus('Tagged return risk') },
        ],
      },
      {
        id: 'export',
        type: 'group',
        label: 'Export',
        icon: <F7ArrowDownToLine />,
        actions: [
          { id: 'export-csv', type: 'action', label: 'CSV', icon: <F7DocText />, onAction: () => setStatus('Exported CSV') },
          {
            id: 'export-sheet',
            type: 'group',
            label: 'Spreadsheet',
            icon: <F7Table />,
            actions: [
              { id: 'export-xlsx', type: 'action', label: 'Excel (.xlsx)', onAction: () => setStatus('Exported Excel') },
              { id: 'export-sheets', type: 'action', label: 'Google Sheets', disabled: true, onAction: () => {} },
            ],
          },
        ],
      },
    ],
    [urgent, hidePaid]
  )
  return (
    <div className="demo-wide" style={{ display: 'grid', gap: 12 }}>
      <ActionsBar label="Order list actions" actions={actions} align="start" />
      <p role="status" style={{ margin: 0 }}>
        {status || `Urgent: ${urgent ? 'on' : 'off'} · Hide paid: ${hidePaid ? 'on' : 'off'}`}
      </p>
    </div>
  )
}

export const meta = {
  title: 'Toggles and nested groups',
  description:
    'Toggles are pressed buttons inline and checkbox items in menus. Groups open menus and nest as submenus.',
}

import { useState } from 'react'
import { F7Archivebox, F7Checkmark, F7CubeBox, F7Trash } from '@feeef.dev/ui/icons'
import { ListRow, ListSection } from '@feeef.dev/ui/primitives/list'
import { Button } from '@feeef.dev/ui/primitives/button'

const START = [
  { id: 1048, customer: 'Amina Benali', city: 'Alger' },
  { id: 1047, customer: 'Yacine Haddad', city: 'Oran' },
  { id: 1046, customer: 'Sara Meziane', city: 'Constantine' },
  { id: 1045, customer: 'Karim Saidi', city: 'Blida' },
]

export default function SwipeInbox() {
  const [orders, setOrders] = useState(START)
  const [confirmed, setConfirmed] = useState<number[]>([])
  const [log, setLog] = useState('Swipe a row either way.')
  const remove = (id: number, what: string) => {
    setOrders((list) => list.filter((o) => o.id !== id))
    setLog(`#${id} ${what}.`)
  }
  return (
    <div className="demo-wide" style={{ display: 'grid', gap: 12 }}>
      <ListSection header="To confirm" footer="Swipe right to confirm, left to archive or delete. A long swipe runs the first action.">
        {orders.map((o) => (
          <ListRow
            key={o.id}
            leading={<F7CubeBox />}
            title={`#${o.id} · ${o.customer}`}
            subtitle={o.city}
            trailing={confirmed.includes(o.id) ? 'Confirmed' : undefined}
            onClick={() => setLog(`Opened #${o.id}.`)}
            leadingActions={[
              {
                label: 'Confirm',
                tone: 'primary',
                icon: <F7Checkmark />,
                onAction: () => {
                  setConfirmed((c) => [...c, o.id])
                  setLog(`#${o.id} confirmed.`)
                },
              },
            ]}
            trailingActions={[
              { label: 'Delete', tone: 'destructive', icon: <F7Trash />, onAction: () => remove(o.id, 'deleted') },
              { label: 'Archive', icon: <F7Archivebox />, onAction: () => remove(o.id, 'archived') },
            ]}
          />
        ))}
      </ListSection>
      <div className="demo-row" style={{ justifyContent: 'space-between' }}>
        <span className="docs-muted" role="status">
          {log}
        </span>
        <Button
          variant="text"
          controlSize="small"
          onClick={() => {
            setOrders(START)
            setConfirmed([])
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  )
}

export const meta = {
  title: 'Swipe actions',
  description:
    'Drag a row with a finger, pen or mouse. Release past half the buttons to keep them open, flick far to run the first action. With the keyboard, focus a row and press the arrow keys; Escape closes.',
}

import { useState } from 'react'
import { F7MapPin } from '@feeef.dev/ui/icons'
import { Button } from '@feeef.dev/ui/primitives/button'
import { TextField } from '@feeef.dev/ui/primitives/text-field'
import { Modal, PresentationDock } from '@feeef.dev/ui/presentation'

const SAVED = { state: 'Alger', city: 'Bab Ezzouar', street: 'Cité 2068 Logements, Bt 12' }

export default function FormDialog() {
  const [open, setOpen] = useState(false)
  const [address, setAddress] = useState(SAVED)
  const [draft, setDraft] = useState(SAVED)
  const close = () => setOpen(false)
  return (
    <div className="demo-column">
      <Button
        variant="elevated"
        onClick={() => {
          setDraft(address)
          setOpen(true)
        }}
      >
        <F7MapPin size={18} /> {address.city}, {address.state}
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        label="Edit delivery address"
        title="Edit delivery address"
        dock={
          <PresentationDock>
            <Button variant="text" onClick={close}>
              Cancel
            </Button>
            <Button
              variant="filled"
              onClick={() => {
                setAddress(draft)
                close()
              }}
            >
              Save address
            </Button>
          </PresentationDock>
        }
      >
        <div style={{ display: 'grid', gap: 16 }}>
          <TextField hint="State" value={draft.state} onValueChange={(state) => setDraft({ ...draft, state })} />
          <TextField hint="City" value={draft.city} onValueChange={(city) => setDraft({ ...draft, city })} />
          <TextField
            hint="Street and building"
            value={draft.street}
            onValueChange={(street) => setDraft({ ...draft, street })}
          />
        </div>
      </Modal>
    </div>
  )
}

export const meta = {
  title: 'Form dialog',
  description:
    'Modal for a short form: the card hugs the fields, the title and close float in glass at the top and the actions float in a dock, so they never scroll away.',
}

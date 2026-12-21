import { useState } from 'react'
import { F7Shippingbox } from '@feeef.dev/ui/icons'
import { Button } from '@feeef.dev/ui/primitives/button'
import { Option, Select } from '@feeef.dev/ui/primitives/select'

export default function Validation() {
  const [method, setMethod] = useState<string | null>(null)
  const [state, setState] = useState<string | null>('Tamanrasset')
  const [status, setStatus] = useState('')
  return (
    <form
      className="demo-column"
      onSubmit={(event) => {
        event.preventDefault()
        setStatus(`Shipping ${method} to ${state}.`)
      }}
    >
      <Select
        hint="Delivery method"
        name="method"
        required
        requiredMessage="Choose how the order is delivered."
        leadingIcon={<F7Shippingbox size={18} />}
        value={method}
        onValueChange={setMethod}
      >
        <Option value="home">Home delivery</Option>
        <Option value="desk">Stop desk</Option>
      </Select>
      <Select
        hint="State"
        name="state"
        value={state}
        onValueChange={setState}
        validator={(value) =>
          method === 'home' && value === 'Tamanrasset' ? 'Home delivery is not available here yet.' : null
        }
        validationMode="change"
        supportingText="Try home delivery to Tamanrasset."
      >
        <Option>Alger</Option>
        <Option>Oran</Option>
        <Option>Tamanrasset</Option>
      </Select>
      <Button variant="filled" type="submit">
        Ship order
      </Button>
      <p role="status">{status}</p>
    </form>
  )
}

export const meta = {
  title: 'Required and validated',
  description:
    'required blocks submit and focuses the select; a validator rejects values that are listed but not allowed in this context.',
}

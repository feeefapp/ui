import { useState } from 'react'
import { Keypad } from '@feeef.dev/ui/primitives/keypad'

export default function Amount() {
  const [amount, setAmount] = useState(0)
  return (
    <div style={{ display: 'grid', gap: 16, width: 360, maxWidth: '100%' }}>
      <output style={{ fontSize: 40, fontWeight: 700, textAlign: 'center' }}>{amount} DA</output>
      <Keypad
        extraKey="00"
        onKey={(key) => setAmount((now) => Math.min(Number(`${now}${key}`), 99_999_999))}
        onDelete={() => setAmount((now) => Math.floor(now / 10))}
      />
    </div>
  )
}

export const meta = {
  title: 'Amount',
  description: 'The page keeps the number; 00 makes whole amounts quick.',
}

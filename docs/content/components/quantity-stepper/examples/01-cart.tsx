import { useState } from 'react'
import { ListRow, ListSection } from '@feeef.dev/ui/primitives/list'
import { QuantityStepper } from '@feeef.dev/ui/primitives/quantity-stepper'

export default function Cart() {
  const [lines, setLines] = useState({ 'T-shirt': 2, 'Cap': 1 })
  const set = (name: string, count: number) =>
    setLines((now) => Object.fromEntries(Object.entries({ ...now, [name]: count }).filter(([, n]) => n > 0)) as typeof now)
  return (
    <div className="demo-wide">
      <ListSection>
        {Object.entries(lines).map(([name, count]) => (
          <ListRow
            key={name}
            title={name}
            trailing={
              <QuantityStepper
                label={name}
                value={count}
                onValueChange={(next) => set(name, next)}
                onRemove={() => set(name, 0)}
              />
            }
          />
        ))}
      </ListSection>
    </div>
  )
}

export const meta = {
  title: 'Cart line',
  description: 'At one, the minus becomes a bin that takes the line away.',
}

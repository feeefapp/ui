import { useState } from 'react'
import { QuantityStepper } from '@feeef.dev/ui/primitives/quantity-stepper'
import { definePage, examplesFrom } from '../../../src/model'
import { Playground, jsx } from '../../../src/blocks/playground'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'

const controls = {
  min: { type: 'number', min: 0, max: 5, default: 1 },
  max: { type: 'number', min: 5, max: 50, default: 20 },
  controlSize: { type: 'select', options: ['small', 'regular', 'large'], default: 'small' },
  removable: { type: 'boolean', label: 'Bin at the minimum', default: true },
} as const

function Demo(props: Omit<React.ComponentProps<typeof QuantityStepper>, 'value' | 'onValueChange' | 'label'>) {
  const [count, setCount] = useState(2)
  return <QuantityStepper {...props} label="T-shirts" value={count} onValueChange={setCount} />
}

function Overview() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (
          <Demo
            min={v.min}
            max={v.max}
            controlSize={v.controlSize as 'small' | 'regular' | 'large'}
            onRemove={v.removable ? () => {} : undefined}
          />
        )}
        code={(v) =>
          jsx(
            'QuantityStepper',
            {
              label: 'T-shirts',
              min: v.min,
              max: v.max,
              controlSize: v.controlSize,
              value: '__VALUE__',
              onValueChange: '__SET__',
              onRemove: v.removable ? '__REMOVE__' : undefined,
            },
            undefined,
            { min: 1, controlSize: 'small' }
          )
            .replace('value="__VALUE__"', 'value={count}')
            .replace('onValueChange="__SET__"', 'onValueChange={setCount}')
            .replace('onRemove="__REMOVE__"', 'onRemove={remove}')
        }
      />

      <Section title="When to use">
        <p>
          Use it for a small count that changes by one: units in a cart, copies to print. When people
          type the number, or it runs into the hundreds, use a number field.
        </p>
      </Section>

      <Section title="At the minimum">
        <p>
          With <C>onRemove</C> the minus becomes a bin at <C>min</C>: taking the last one away removes
          the line. Without it the minus is off. <C>onValueClick</C> makes the number a button, usually to
          type a large count.
        </p>
      </Section>

      <Section title="Guidelines">
        <DoDont
          doItems={['Put it at the end of the row it counts.', <>Set <C>max</C> when there is a real limit.</>]}
          dontItems={['Ask to confirm the bin; put the line back with an undo instead.']}
        />
      </Section>

      <Section title="Accessibility">
        <p>
          The three parts are a group named by <C>label</C>. The buttons say “One less”, “One more” and
          “Remove” in the user’s language, and the new count is announced.
        </p>
      </Section>
    </>
  )
}

export default definePage({
  section: 'components',
  id: 'quantity-stepper',
  title: 'Quantity stepper',
  group: 'Inputs',
  order: 3.6,
  summary: 'A quantity stepper changes a small count one at a time, and can remove the thing it counts.',
  importLine: "import { QuantityStepper } from '@feeef.dev/ui/primitives/quantity-stepper'",
  source: 'src/primitives/quantity-stepper.tsx',
  api: ['QuantityStepper'],
  keywords: ['counter', 'cart', 'plus', 'minus', 'units'],
  Overview,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
  Preview: () => <Demo />,
})

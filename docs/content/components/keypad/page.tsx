import { Keypad } from '@feeef.dev/ui/primitives/keypad'
import { definePage, examplesFrom } from '../../../src/model'
import { Playground, jsx } from '../../../src/blocks/playground'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'

const controls = {
  extraKey: { type: 'select', options: ['none', '00', '.'], default: '00' },
  keyHeight: { type: 'number', min: 44, max: 80, step: 4, default: 64 },
  disabled: { type: 'boolean', default: false },
} as const

const nothing = () => {}

function Overview() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (
          <div style={{ width: 360, maxWidth: '100%' }}>
            <Keypad
              extraKey={v.extraKey === 'none' ? undefined : v.extraKey}
              keyHeight={v.keyHeight}
              disabled={v.disabled}
              onKey={nothing}
              onDelete={nothing}
            />
          </div>
        )}
        code={(v) =>
          jsx(
            'Keypad',
            {
              extraKey: v.extraKey === 'none' ? undefined : v.extraKey,
              keyHeight: v.keyHeight,
              disabled: v.disabled,
              onKey: '__KEY__',
              onDelete: '__DELETE__',
            },
            undefined,
            { keyHeight: 64 }
          )
            .replace('onKey="__KEY__"', 'onKey={add}')
            .replace('onDelete="__DELETE__"', 'onDelete={removeLast}')
        }
      />

      <Section title="When to use">
        <p>
          Use a keypad when typing a number is the whole task and it happens all day with a thumb: the
          amount a customer hands over, a PIN, a count. In a form, use a text or number field; the
          phone brings its own keys.
        </p>
      </Section>

      <Section title="The host keeps the number">
        <p>
          The keypad holds no text. <C>onKey</C> gives the figure and <C>onDelete</C> asks to remove the
          last one, so the page decides what a key means and shows the number as large as it likes.
          <C>extraKey</C> fills the place left of 0.
        </p>
      </Section>

      <Section title="Guidelines">
        <DoDont
          doItems={[
            'Show the number right above the keys, in the largest text on the page.',
            'Listen to the keyboard too: a till often has one.',
            <>Use <C>00</C> for whole amounts and <C>.</C> only where decimals exist.</>,
          ]}
          dontItems={['Put it beside a text field for the same value.', 'Shrink the keys under 44px.']}
        />
      </Section>

      <Section title="Accessibility">
        <p>
          Every key is a button named by its figure; the delete key is named in the user’s language. The
          keys keep their order in right-to-left languages, like a phone’s.
        </p>
      </Section>
    </>
  )
}

export default definePage({
  section: 'components',
  id: 'keypad',
  title: 'Keypad',
  group: 'Inputs',
  order: 3.5,
  summary: 'A keypad is a phone’s number keys on the page, for amounts and PIN codes typed with a thumb.',
  importLine: "import { Keypad } from '@feeef.dev/ui/primitives/keypad'",
  source: 'src/primitives/keypad.tsx',
  api: ['Keypad'],
  keywords: ['pin', 'amount', 'till', 'pos', 'digits', 'numpad'],
  Overview,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
  Preview: () => (
    <div style={{ width: 150 }}>
      <Keypad keyHeight={22} onKey={nothing} onDelete={nothing} />
    </div>
  ),
})

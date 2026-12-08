import { useDeferredValue, useState } from 'react'
import * as Icons from '@feeef.dev/ui/icons'
import { F7Search } from '@feeef.dev/ui/icons'
import type { F7Icon } from '@feeef.dev/ui/icons'
import { TextField } from '@feeef.dev/ui/primitives/text-field'
import { definePage } from '../../../src/model'
import { C, Code } from '../../../src/blocks/code'
import { Callout, Lead, Section, Table } from '../../../src/blocks/prose'
import '../_lib/foundations.css'

const ALL = Object.entries(Icons)
  .filter((entry): entry is [string, F7Icon] => entry[0].startsWith('F7') && typeof entry[1] === 'function')
  .map(([component, icon]) => ({ component, icon, name: icon.iconName }))

/** Every icon, filtered by name; a click copies the component name. */
function Gallery() {
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const q = useDeferredValue(query.trim().toLowerCase().replace(/[\s.-]+/g, '_'))
  const shown = q ? ALL.filter((i) => i.name.includes(q)) : ALL
  const copy = (component: string) => {
    void navigator.clipboard?.writeText(component)
    setCopied(component)
  }
  return (
    <>
      <TextField
        aria-label="Search icons"
        placeholder={`Search ${ALL.length} icons (house, arrow up, fill…)`}
        type="search"
        leadingIcon={<F7Search size={18} />}
        value={query}
        onValueChange={setQuery}
      />
      <p className="fd-icon-status" role="status">
        {copied ? <>Copied <C>{copied}</C></> : `${shown.length} icons`}
      </p>
      <ul className="fd-icon-grid">
        {shown.map(({ component, icon: Icon, name }) => (
          <li key={component}>
            <button type="button" className="fd-icon-cell" title={`${component} · ${name}`} onClick={() => copy(component)}>
              <Icon size={28} />
              <span>{name.replace(/_/g, ' ')}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function Overview() {
  return (
    <>
      <Lead>
        The kit draws Framework7 Icons: {ALL.length} iOS-style glyphs named after SF Symbols, filled in the current
        text colour. The kit's own controls use them, and both kits draw them from the same path data.
      </Lead>

      <Section title="Use">
        <p>
          Each icon is a component named <C>F7</C> plus the symbol name in PascalCase: <C>house.fill</C> is{' '}
          <C>F7HouseFill</C>, <C>square.grid.2x2</C> is <C>F7SquareGrid2x2</C>.
        </p>
        <Code
          title="React"
          code={`import { F7HouseFill, F7Plus } from '@feeef.dev/ui/icons'

<Button variant="filled"><F7Plus size={18} /> New order</Button>
<F7HouseFill size={28} aria-label="Home" />`}
        />
        <Code
          title="Flutter"
          lang="dart"
          code={`import 'package:feeef_ui/feeef_ui.dart';

Button(
  variant: .filled,
  onClick: () {},
  children: const [F7Plus(), Text('New order')],
)
const F7Icon(F7Icons.houseFill, size: 28, semanticLabel: 'Home')`}
        />
        <Table
          head={['Prop', 'Default', 'What it does']}
          rows={[
            [<C>size</C>, '24 (Flutter: the IconTheme size)', 'Width and height. The 56 × 56 view box scales to it.'],
            [<C>color</C>, 'currentColor (Flutter: the IconTheme colour)', 'The fill.'],
            [<><C>aria-label</C> / <C>title</C> (Flutter <C>semanticLabel</C>)</>, 'none: decorative', 'Gives the icon a name for screen readers.'],
          ]}
        />
      </Section>

      <Section title="Sizes">
        <Table
          head={['Where', 'Size', 'Why']}
          rows={[
            ['Tab bar (compact)', '28', 'Inks within ⅔ pt of iOS 26 tab symbols: F7HouseFill 27.4 × 24.6, house.fill 27 × 24.'],
            ['Tab bar search bubble', '28', 'F7Search inks 22 pt; the native magnifier 22.7.'],
            ['Buttons, fields, menus', '16–18', 'Inside regular controls; small controls use 14–16.'],
            ['Standalone', '24', 'The default.'],
          ]}
        />
        <Callout title="Filled or outlined">
          Most symbols come in both: <C>F7Heart</C> and <C>F7HeartFill</C>. Use the fill for selected tabs, toggled
          states and small solid glyphs (play, pause), the outline everywhere else, as iOS does.
        </Callout>
      </Section>

      <Section title="All icons">
        <Gallery />
      </Section>

      <Section title="Lucide">
        <p>
          Apps can still pass Lucide icons (<C>lucide-react</C>, Flutter <C>LucideIcon</C>) to kit controls: controls
          size them and set their stroke. The kit itself no longer depends on <C>lucide-react</C>.
        </p>
      </Section>

      <Section title="License">
        <p>
          Framework7 Icons are MIT licensed, © Vladimir Kharlampidi (github.com/framework7io/framework7-icons), the
          same set Flutter ships as CupertinoIcons. Apple's SF Symbols may only ship in apps on Apple platforms, so
          the kit doesn't bundle them.
        </p>
      </Section>
    </>
  )
}

export default definePage({
  section: 'foundations',
  id: 'icons',
  title: 'Icons',
  order: 6,
  summary: 'Framework7 Icons: iOS-style glyphs named after SF Symbols, in React and Flutter.',
  keywords: ['icon', 'icons', 'framework7', 'f7', 'sf symbols', 'glyph', 'svg', 'lucide', 'cupertino'],
  Overview,
})

import { F7Bag, F7CubeBox, F7Shippingbox } from '@feeef.dev/ui/icons'
import { NavigationItem, NavigationList } from '@feeef.dev/ui/navigation'
import { definePage, examplesFrom } from '../../../src/model'
import { Playground, jsx } from '../../../src/blocks/playground'
import { Callout, DoDont, Keys, Section, Table } from '../../../src/blocks/prose'
import { C, Code } from '../../../src/blocks/code'
import './nav-demo.css'

const controls = {
  label: { type: 'text', default: 'Deliveries' },
  compact: { type: 'boolean', label: 'Compact (rail)', default: false },
  active: { type: 'boolean', default: true },
  link: { type: 'boolean', label: 'As link (href)', default: false },
  count: { type: 'boolean', label: 'Trailing count', default: false },
} as const

function Overview() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (
          <div className="nav-demo-side" data-compact={v.compact} onClick={(event) => event.preventDefault()}>
            <NavigationList label="Store">
              <NavigationItem compact={v.compact} label="Orders" icon={<F7Bag />} />
              <NavigationItem
                compact={v.compact}
                label={v.label}
                icon={<F7Shippingbox />}
                active={v.active}
                href={v.link ? '/deliveries' : undefined}
                trailing={v.count ? '12' : undefined}
              />
              <NavigationItem compact={v.compact} label="Products" icon={<F7CubeBox />} />
            </NavigationList>
          </div>
        )}
        code={(v) =>
          jsx(
            'NavigationItem',
            {
              label: v.label,
              icon: '__ICON__',
              compact: v.compact || undefined,
              active: v.active,
              href: v.link ? '/deliveries' : undefined,
              trailing: v.count ? '12' : undefined,
              onSelect: v.link ? undefined : '__SELECT__',
            }
          )
            .replace('icon="__ICON__"', 'icon={<F7Shippingbox />}')
            .replace('onSelect="__SELECT__"', "onSelect={() => setPage('deliveries')}")
        }
      />

      <Section title="The parts">
        <p>
          A sidebar is these parts inside a <C>ScaffoldSide</C>. They follow the scaffold on their own: icons
          with tooltips in the rail, full rows in the drawer, and choosing a page closes the drawer.
        </p>
        <Table
          head={['Part', 'What it does']}
          rows={[
            [<C>ScaffoldSideHeader</C>, 'Your brand and the sidebar toggle, at the top.'],
            [<C>NavigationList</C>, 'The <nav> landmark. Give it a label; it spaces everything inside.'],
            [<C>NavigationSection</C>, 'A small heading over related rows. A thin line in the rail.'],
            [<C>NavigationGroup</C>, 'A row that opens to show its own pages. In the rail they open in a panel beside the icon.'],
            [<C>NavigationItem</C>, 'One page: icon, label and an optional count. The current one is selected and kept in view.'],
            [<C>AccountRow</C>, 'Who is signed in, at the foot. The avatar and name open the account menu; language and theme sit beside them.'],
            [<C>NavigationTile</C>, 'The store, project or workspace this is, under the account. Opens a menu of the others.'],
          ]}
        />
        <Code
          code={`<ScaffoldSide
  leading={<ScaffoldSideHeader><Brand /></ScaffoldSideHeader>}
  trailing={
    <>
      <AccountRow name={user.name} detail={user.email} actions={accountActions}>
        <LanguageSwitcher iconOnly />
        <ThemeSwitch />
      </AccountRow>
      <StoreMenu />
    </>
  }
>
  <NavigationList label="Store">
    <NavigationItem label="Home" icon={<F7House />} active={path === '/'} asChild>
      <Link to="/" />
    </NavigationItem>
    <NavigationGroup label="Orders" icon={<F7Bag />} active={path.startsWith('/orders')}>
      {rooms.map((room) => (
        <NavigationItem key={room.to} label={room.name} trailing={room.count} active={path === room.to} asChild>
          <Link to={room.to} />
        </NavigationItem>
      ))}
    </NavigationGroup>
    <NavigationSection label="Store settings">…</NavigationSection>
  </NavigationList>
</ScaffoldSide>`}
        />
        <Callout title="Outside a scaffold">
          <p>
            Rows also work alone. Set <C>compact</C> to force the rail look, and put a <C>TooltipProvider</C>{' '}
            around them for its tooltips.
          </p>
        </Callout>
      </Section>

      <Section title="Section or group">
        <Table
          head={['The rows are…', 'Use']}
          rows={[
            ['The whole app, seven pages or fewer', 'Items only'],
            ['More, but people use most of them every day', <C>NavigationSection</C>],
            ['Pages that belong to one destination, like order rooms', <C>NavigationGroup</C>],
            ['Views of the same records (All, Late, Paid)', 'Not the sidebar: a SegmentedControl or FilterBar on the page'],
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          doItems={[
            'Use short nouns for destinations: Orders, Products, Deliveries.',
            'Mark exactly one item active, the page being shown.',
            'Use real links (asChild or href), so pages can open in new tabs.',
            'Give every top-level row its own icon; leave icons out inside groups.',
          ]}
          dontItems={[
            'Use navigation items for actions like “New order”; use a button in the dock.',
            'Nest groups more than one level inside another.',
            'Put counts inside the label or add a second line; use trailing.',
            'Restyle rows per app. If the sidebar looks wrong, fix it in the kit.',
          ]}
        />
      </Section>

      <Section title="Square slots">
        <p>
          The icon and trailing squares are <C>SquareSlot</C>, the kit's one leading/trailing slot: a
          square as tall as its row with the content centred. Inside a <C>Button</C> it is the button's
          height and replaces the padding at the end it sits on; <C>ListRow</C> uses it for its leading
          media. Use it for your own rows instead of sizing an icon box by hand.
        </p>
        <Code
          code={`<Button variant="ghost">
  <SquareSlot aria-hidden="true"><Inbox /></SquareSlot>
  Inbox
  <SquareSlot>4</SquareSlot>
</Button>`}
        />
      </Section>

      <Section title="Accessibility">
        <p>
          <C>NavigationList</C> is a named <C>nav</C> landmark. The label (and any trailing text) is always
          the accessible name, also in the rail where it is only visually hidden; the icon is{' '}
          <C>aria-hidden</C>. The active item has <C>aria-current="page"</C>, and a group reports whether it
          is open with <C>aria-expanded</C>. Tooltips appear on hover and keyboard focus.
        </p>
        <Keys
          rows={[
            ['Tab', 'Moves to the next item.'],
            ['Enter', 'Follows the link, or opens and closes a group.'],
            ['Space', 'Opens and closes a group.'],
            ['Escape', 'Closes a group’s panel in the rail and returns to its icon.'],
          ]}
        />
      </Section>
    </>
  )
}

export default definePage({
  section: 'components',
  id: 'navigation-item',
  title: 'Sidebar navigation',
  group: 'Navigation and layout',
  order: 6,
  summary: 'Rows, sections, groups, the account and the store tile of a sidebar. They turn into icons in a rail and close the drawer by themselves.',
  importLine: "import { NavigationItem, NavigationList } from '@feeef.dev/ui/navigation'",
  source: 'src/navigation/navigation-item.tsx',
  api: ['NavigationItem', 'NavigationGroup', 'NavigationSection', 'NavigationList', 'AccountRow', 'NavigationTile', 'SquareSlot'],
  keywords: ['navigation item', 'navigation group', 'navigation section', 'navigation list', 'sidebar', 'nav', 'menu item', 'rail', 'link', 'aria-current', 'badge', 'count', 'shortcut', 'account', 'store switcher', 'project switcher', 'tile', 'square slot'],
  Overview,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
  Preview: () => (
    <span className="nav-demo-side" style={{ width: 180 }}>
      <NavigationItem label="Orders" icon={<F7Bag />} active />
      <NavigationItem label="Products" icon={<F7CubeBox />} />
    </span>
  ),
})

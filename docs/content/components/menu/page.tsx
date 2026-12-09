import { F7DocOnDoc, F7Printer, F7Trash } from '@feeef.dev/ui/icons'
import { MenuSurface } from '@feeef.dev/ui/menu'
import '@feeef.dev/ui/actions/actions.css'
import { definePage, examplesFrom } from '../../../src/model'
import { Callout, DoDont, Keys, Section, Table } from '../../../src/blocks/prose'
import { C, Code } from '../../../src/blocks/code'
import { Stage } from '../../../src/blocks/example'
import { Link } from '../../../src/router'

function StaticMenu() {
  return (
    <MenuSurface role="menu" aria-label="Order actions" style={{ width: 260 }}>
      <div className="lab-actions-menu__item" role="menuitem">
        <span className="lab-actions-menu__leading">
          <F7DocOnDoc aria-hidden="true" />
        </span>
        Copy tracking number
      </div>
      <div className="lab-actions-menu__item" role="menuitem">
        <span className="lab-actions-menu__leading">
          <F7Printer aria-hidden="true" />
        </span>
        Print shipping label
      </div>
      <div className="lab-menu__separator" role="separator" />
      <div className="lab-actions-menu__item" role="menuitem" data-destructive>
        <span className="lab-actions-menu__leading">
          <F7Trash aria-hidden="true" />
        </span>
        Cancel order
      </div>
    </MenuSurface>
  )
}

function Overview() {
  return (
    <>
      <Stage>
        <StaticMenu />
      </Stage>

      <Section title="When to use">
        <p>
          <C>MenuSurface</C> is the kit’s menu: a list of choices or commands that a button opens.
          It is one glass shape of the kit’s <Link to="/components/glass-container">glass
          container</Link>, in the thick menu material, that grows out of the button as a droplet
          and covers it, like menus on iOS 26. The <Link to="/components/actions-bar">Actions bar</Link> overflow and group menus,{' '}
          <Link to="/components/select">Select</Link>, the language switcher and the prompt
          composer’s add menu all use it. For a panel that holds a form or a picker (a delivery note,
          a date), use <Link to="/components/popover-surface">PopoverSurface</Link> instead: popovers
          sit beside their trigger in the same thick glass and don’t morph.
        </p>
      </Section>

      <Section title="Decorating a Radix component">
        <p>
          With <C>asChild</C>, put it directly around a Radix <C>DropdownMenu.Content</C>,{' '}
          <C>Select.Content</C> or <C>Popover.Content</C>, inside the <C>Portal</C>. Radix keeps
          focus, typeahead, keyboard and dismissal; the surface adds the glass, the motion and its
          placement: <C>sideOffset</C> (it covers the trigger), <C>align</C> (the trigger’s outer edge
          in a toolbar, centred elsewhere), <C>collisionPadding</C> and <C>collisionBoundary</C>.
          Props you set on the content win, so leave those out unless you mean them. Submenus pass{' '}
          <C>{'cover={false}'}</C> and open beside their row.
        </p>
        <Code
          code={`import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { MenuSurface } from '@feeef.dev/ui/menu'

<DropdownMenu.Root modal={false}>
  <DropdownMenu.Trigger asChild>
    <IconButton variant="text" aria-label="Order actions"><MoreHorizontal /></IconButton>
  </DropdownMenu.Trigger>
  <DropdownMenu.Portal>
    <MenuSurface asChild>
      <DropdownMenu.Content className="lab-actions-menu" aria-label="Order actions">
        <DropdownMenu.Item className="lab-actions-menu__item">Print shipping label</DropdownMenu.Item>
        <DropdownMenu.Separator className="lab-menu__separator" />
        <DropdownMenu.Item className="lab-actions-menu__item" data-destructive>Cancel order</DropdownMenu.Item>
      </DropdownMenu.Content>
    </MenuSurface>
  </DropdownMenu.Portal>
</DropdownMenu.Root>`}
        />
        <p>
          In Flutter, put <C>MenuSurface</C> in an <C>AnchoredPanel</C> with <C>cover: true</C>, or
          use <C>ActionsMenuAnchor</C>, which does both. Rows are <C>MenuRow</C>,{' '}
          <C>MenuSeparator</C> and <C>MenuLabel</C>.
        </p>
      </Section>

      <Section title="Glass">
        <p>
          The menu is a <C>GlassContainer</C> with <C>{'material="menu"'}</C> holding one bubble, so
          it has everything container glass has: the dark exterior hairline, the rim light that
          turns toward the pointer, the lens at the rim and the shadow. Its material is thicker than
          a toolbar’s because menus carry text over anything: the full regular material veiled at
          least 88 % and blurred at least 20 px whatever the theme’s <C>glassBlur</C>, with a
          deeper shadow (<C>GLASS_MENU</C>; Flutter <C>GlassKind.menu</C>). Reduced transparency,
          more contrast and <C>{"glass: 'solid'"}</C> make it opaque; forced colors paint system
          colors.
        </p>
      </Section>

      <Section title="How it moves">
        <p>
          The motion is a port of{' '}
          <a href="https://github.com/sdegenaar/liquid_glass_widgets">liquid_glass_widgets</a>’
          menu morph (MIT), fitted to frame traces of iOS menus, in <C>morph-model.ts</C> and its
          Dart twin. Opening, the glass platter starts as a circle the size of the button’s core and
          grows into the menu on one underdamped spring, a bubble first that relaxes into the menu’s
          corners, settled by 0.42 s. A plain button fades out as the droplet leaves it; a glass
          button (a toolbar’s) gives way at once. The rows are laid out at full size and scaled with
          the platter, clipped to it: they ghost in at about 90 ms and are sharp by 190 ms.
        </p>
        <p>
          Closing, the platter collapses back into the button as one teardrop: it scales about the
          button’s centre, rounds into a circle, narrows into a tail and lands at about 280 ms. The
          rows blur at once and fade with it, so no empty glass flies home. The button fades back in
          under the landing glass, is pushed away from the menu (up to 17.5 px) and springs back,
          settled by 0.55 s (<C>--lab-menu-exit</C>). A menu closed while it opens, or reopened
          while it closes, turns around from the frame on screen. Nothing behind the menu dims.
          Reduced motion and the light effects tier show the glass in place and crossfade the rows.
        </p>
        <p>
          A menu that covers a field (a <Link to="/components/select">Select</Link>) grows out of
          the field’s whole frame instead: the glass starts on the field’s edges and corners and
          springs open into the menu, and closing folds back onto them. The whole frame (outline,
          hint and icons) hides under the glass and fades back in as it lands; it never recoils or
          narrows, so nothing parts from it.
        </p>
        <p>
          A submenu has no flight, like macOS ones: it appears beside its row at once, sharp, and
          goes on the frame its row loses the pointer. Its row keeps the highlight while it is open.
          The surface tells a submenu by its trigger (a menu row) and marks it{' '}
          <C>data-lab-submenu</C> and <C>data-glass-instant</C>; in Flutter, <C>GroupAction</C> rows
          open theirs with <C>MenuSurface(instant: true)</C>.
        </p>
      </Section>

      <Section title="Search">
        <p>
          A long menu gets a search field on top: pass <C>MenuSearch</C> as the surface’s{' '}
          <C>top</C> and filter the rows yourself; <C>MenuEmpty</C> says when nothing matches. The
          field takes focus when the menu opens and stays while the rows scroll. Typing on a row
          types into it (no jumping by first letter), <C>↓</C> and <C>↑</C>{' '}
          move into the rows, <C>Enter</C> runs the first match, and{' '}
          <C>Esc</C> clears the field before it closes the menu.
        </p>
        <Code
          code={`<MenuSurface asChild top={<MenuSearch label="Search couriers" value={query} onValueChange={setQuery} />}>
  <DropdownMenu.Content className="lab-actions-menu" aria-label="Couriers">
    {matches.map((name) => <DropdownMenu.Item key={name} className="lab-actions-menu__item">{name}</DropdownMenu.Item>)}
    {matches.length === 0 && <MenuEmpty>No courier matches</MenuEmpty>}
  </DropdownMenu.Content>
</MenuSurface>

// ActionsBar groups (web and Flutter), ActionsMenuAnchor (Flutter): a label filters by row label
GroupAction(id: 'courier', label: 'Send with', search: 'Search couriers', actions: couriers)
ActionsMenuAnchor(label: 'Wilaya', search: 'Search wilayas', actions: wilayas, builder: …)`}
        />
      </Section>

      <Section title="Placement and app bounds">
        <p>
          A menu covers its button. It lines up with the edge it grows from: top-aligned when it
          opens down, bottom-aligned when there is only room above. In a toolbar, glass group or dock
          it also lines up with the button’s edge on its side of the app (a menu at the end of a bar
          grows toward the start), elsewhere it is centred on the button. It is at least 250 px wide,
          grows with its content up to 360 px, and scrolls when it is taller than the room it has.
        </p>
        <p>
          Every floating panel stays 12 px inside the window. When your app does not fill the window
          (a phone frame, an embedded preview), wrap it in <C>FloatingBoundary</C>: menus, selects,
          popovers and tooltips opened inside then render inside it and never cross its edges. In
          Flutter, <C>FloatingBoundary</C> hosts their overlay, and every popup lays out inside the
          overlay that hosts it, not the screen.
        </p>
        <Code
          code={`import { FloatingBoundary } from '@feeef.dev/ui/menu'

<FloatingBoundary className="preview-frame">
  <App />
</FloatingBoundary>`}
        />
      </Section>

      <Section title="Beside the trigger">
        <p>
          A menu that should leave its trigger visible, such as a sidebar rail item’s menu, passes{' '}
          <C>{'cover={false}'}</C> and a <C>side</C> (<C>start</C>, <C>end</C>, <C>top</C> or{' '}
          <C>bottom</C>, logical, so <C>end</C> is the left in RTL). It opens <C>gap</C> px away
          (4 by default), lined up with the trigger’s start edge, and flips to the other side when
          there is no room. Submenus always open toward the inline end. A menu beside its trigger is
          never squeezed under its minimum width: when neither side has room for it (a submenu in a
          390 px window), it drops below its row over the parent menu, like iOS, and shifts to stay
          inside the app.
        </p>
        <Code
          code={`<MenuSurface asChild cover={false} side="end">
  <DropdownMenu.Content className="lab-actions-menu" aria-label="Orders">…</DropdownMenu.Content>
</MenuSurface>

// Flutter
ActionsMenuAnchor(
  label: 'Orders',
  actions: actions,
  cover: false,
  side: PanelSide.end,
  builder: (open) => IconButton(
    ariaLabel: 'Orders',
    onClick: open ?? () {},
    icon: const F7Icon(F7Icons.cubeBox),
  ),
)`}
        />
        <p>
          Rows keep an 18 px icon slot only when some row of that menu has an icon, a check or a
          loader, so labels line up; a menu of plain labels has no empty slot.
        </p>
      </Section>

      <Section title="Tokens">
        <p>
          Touch gets iOS menus; a mouse on a screen at least 768 px wide gets dense ones: rows as
          tall as a button (<C>--lab-control-height</C>) and 18 px corners, so a long menu shows more
          at once. The switch is <C>(hover: hover) and (pointer: fine) and (min-width: 768px)</C>;
          thin keeps its insets.
        </p>
        <Table
          head={['Token', 'Default', 'Compact · thin', 'Mouse, wide screen']}
          rows={[
            [<C>--lab-menu-min-width</C>, '250px', '220px · 200px', '220px'],
            [<C>--lab-menu-max-width</C>, '360px', '360px', '360px'],
            [<C>--lab-menu-row</C>, '42px (44px on touch)', '34px · 28px', 'the button height: 36px · 30px · 26px'],
            [<C>--lab-menu-separator</C>, '21px band, hairline in the middle', '15px · 11px', '13px'],
            [<C>--lab-menu-inset</C>, '10px around the rows', '6px · 4px', '6px (thin 4px)'],
            [<C>--lab-menu-radius</C>, <C>--lab-radius-glass</C>, 'same', '18px'],
            [<C>--lab-menu-font-size</C>, '14px (20px lines)', 'same', 'same'],
            [<C>--lab-menu-tint</C>, '1: the full regular material', 'same', 'same'],
            [<C>--lab-menu-veil</C>, 'the large glass veil, at least 88%', 'same', 'same'],
            [<C>--lab-menu-blur</C>, 'the large glass blur, at least 20px', 'same', 'same'],
            [<C>--lab-menu-exit</C>, '570ms: mounted until the button has caught the glass', '120ms with reduced motion', 'same; 0 for a submenu'],
          ]}
        />
        <p>
          Flutter reads the same numbers from <C>MenuTokens</C>; override them for a subtree with{' '}
          <C>MenuTokensScope</C>.
        </p>
      </Section>

      <Section title="Guidelines">
        <p>
          Give a menu of more than about a dozen rows a search field: see the{' '}
          <Link to="/components/menu/examples#example-03-searchable-menu">searchable menu</Link>. For
          a picker with a form around it, use a popover: see the{' '}
          <Link to="/components/select/examples#example-07-searchable-dropdown">searchable wilaya picker</Link>.
        </p>
        <DoDont
          doItems={[
            'Use a menu for choices and commands, a popover for forms and pickers.',
            'Group related rows and split groups with a separator.',
            'Put destructive commands last, in their own group, with data-destructive.',
            'Wrap an app that lives in a frame in FloatingBoundary.',
          ]}
          dontItems={[
            'Set sideOffset or align on the content unless you mean to override the morph’s placement.',
            'Paint your own background, border or shadow on the content; the surface owns them.',
            'Put a form in a menu; use a popover or a sheet.',
          ]}
        />
      </Section>

      <Section title="Accessibility">
        <p>
          The glass is the container’s <C>aria-hidden</C> material and ignores the pointer; roles, focus and keys come
          from Radix. The button is hidden while the menu covers it and keeps its focus state, and
          focus returns to it when the menu closes.
        </p>
        <Keys
          rows={[
            ['Enter', 'On the button, opens the menu; on a row, runs it.'],
            ['ArrowDown', 'Next row.'],
            ['ArrowUp', 'Previous row.'],
            ['ArrowRight', 'Opens a submenu.'],
            ['Escape', 'Closes the menu and returns focus to its button.'],
          ]}
        />
        <Callout title="Reduced motion and transparency">
          <p>
            Reduced motion shows the glass in place and crossfades the rows instead of springing. Reduced transparency, more contrast and{' '}
            <C>glass: 'solid'</C> paint the menu on the opaque surface; forced colors use system
            colors.
          </p>
        </Callout>
      </Section>
    </>
  )
}

export default definePage({
  section: 'components',
  id: 'menu',
  title: 'Menu',
  group: 'Containment',
  order: 3,
  summary: 'A glass menu that grows out of the button that opens it and collapses back into it, inside the app.',
  importLine: "import { MenuSurface, MenuSearch, FloatingBoundary } from '@feeef.dev/ui/menu'",
  source: 'src/menu/menu-surface.tsx',
  api: ['MenuSurface', 'MenuSearch', 'MenuEmpty', 'FloatingBoundary'],
  keywords: ['menu', 'dropdown', 'context menu', 'glass', 'morph', 'popup', 'boundary', 'radix', 'search', 'searchable menu', 'submenu', 'dense'],
  Overview,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
  Preview: () => (
    <MenuSurface aria-label="Order actions" style={{ width: 220 }}>
      <div className="lab-actions-menu__item">Print label</div>
      <div className="lab-actions-menu__item" data-destructive>
        Cancel order
      </div>
    </MenuSurface>
  ),
})

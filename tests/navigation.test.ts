import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { render } from './render'
import { revealDelta } from '../src/navigation/reveal'

const { AccountRow, NavigationGroup, NavigationItem, NavigationList, NavigationSection, NavigationTile } = await import('../src/navigation')
const { ScaffoldStateContext } = await import('../src/workspace/scaffold-state')
const { ScaffoldSideHeader } = await import('../src/workspace/scaffold-side')
const { TooltipProvider } = await import('../src/primitives/tooltip')

/** Renders inside a scaffold in the given state. */
const inScaffold = (state: { rail?: boolean; compact?: boolean }, node: React.ReactNode) =>
  render(
    h(
      ScaffoldStateContext.Provider,
      {
        value: {
          compact: false,
          rail: false,
          sideMode: state.rail ? 'rail' : 'expanded',
          setSideMode() {},
          cycleSide() {},
          drawerOpen: Boolean(state.compact),
          setDrawerOpen() {},
          sideId: 'side',
          ...state,
        } as never,
      },
      h(TooltipProvider, null, node)
    )
  )

const orders = (active: boolean) =>
  h(
    NavigationGroup,
    { label: 'Orders', icon: h('i'), active },
    h(NavigationItem, { label: 'To confirm', active, trailing: 12 })
  )

test('a row is a button, a link with href, and the router link with asChild', () => {
  assert.match(render(h(NavigationItem, { label: 'Orders' })), /^<button[^>]*type="button"/)
  assert.match(render(h(NavigationItem, { label: 'Orders', href: '/orders', active: true })), /^<a[^>]*aria-current="page"/)
  const link = render(h(NavigationItem, { label: 'Orders', asChild: true }, h('a', { href: '/x', id: 'router' })))
  assert.match(link, /^<a[^>]*id="router"[^>]*>.*Orders<\/span><\/a>$/)
})

test('rows follow the scaffold: icon only in the rail, with the count kept in the name', () => {
  const row = h(NavigationItem, { label: 'Orders', icon: h('i'), trailing: 12 })
  assert.match(inScaffold({}, row), /data-compact="false".*lab-control-label.*Orders/)
  assert.match(inScaffold({ rail: true }, row), /data-compact="true".*lab-sr-only">Orders 12</)
})

test('a group opens for the current page, and shows as selected only while closed', () => {
  const open = render(orders(true))
  assert.match(open, /aria-expanded="true"/)
  assert.doesNotMatch(open, /data-state="on"/)
  const closed = render(orders(false))
  assert.match(closed, /aria-expanded="false"/)
  assert.match(closed, /<div[^>]*role="group"[^>]*hidden=""/)
  const held = render(h(NavigationGroup, { label: 'Orders', active: true, open: false }, null))
  assert.match(held, /aria-expanded="false"[^>]*data-state="on"|data-state="on"[^>]*aria-expanded="false"/)
})

test('a group is a pop-out button in the rail, and its pages are one size smaller', () => {
  const rail = inScaffold({ rail: true }, orders(true))
  assert.match(rail, /aria-haspopup="dialog"/)
  assert.doesNotMatch(rail, /To confirm/)
  assert.match(render(orders(true)), /data-control-size="small"[^>]*>(?:(?!<button).)*To confirm/)
})

test('a section keeps its name in the rail, where its heading is a line', () => {
  const section = h(NavigationList, { label: 'Store' }, h(NavigationSection, { label: 'Settings' }, null))
  assert.match(inScaffold({}, section), /<nav aria-label="Store".*lab-navigation-heading/)
  const rail = inScaffold({ rail: true }, section)
  assert.match(rail, /aria-label="Settings"/)
  assert.doesNotMatch(rail, /lab-navigation-heading/)
})

test('the side header drops the brand in the rail and the toggle in the drawer', () => {
  const header = h(ScaffoldSideHeader, null, 'Atlas')
  assert.match(inScaffold({}, header), /Atlas.*Collapse sidebar|Atlas.*aria-label/)
  assert.doesNotMatch(inScaffold({ rail: true }, header), /Atlas/)
  assert.doesNotMatch(inScaffold({ compact: true }, header), /<button/)
})

test('a row shows its keys and spells them for screen readers, and has its marker only with room for it', () => {
  const row = h(NavigationItem, { label: 'Search', shortcut: '⌘K' })
  assert.match(inScaffold({}, row), /aria-keyshortcuts="Meta\+K".*lab-navigation-marker.*<kbd[^>]*>⌘K<\/kbd>/)
  assert.match(render(h(NavigationItem, { label: 'Search', shortcut: 'Ctrl K' })), /aria-keyshortcuts="Control\+K"/)
  assert.doesNotMatch(inScaffold({ rail: true }, row), /<kbd|lab-navigation-marker/)
})

test('an open group with the current page inside keeps its ink', () => {
  assert.match(render(orders(true)), /data-holds-current="true"/)
  assert.doesNotMatch(render(orders(false)), /data-holds-current/)
})

test('the account row opens a named menu, and the rail keeps only the picture', () => {
  const row = h(AccountRow, { name: 'Amina Benali', detail: 'amina@atlas.dz', actions: [] }, h('i', { id: 'tools' }))
  assert.match(inScaffold({}, row), /aria-label="lab.nav.accountMenu".*amina@atlas\.dz.*id="tools"/)
  const rail = inScaffold({ rail: true }, row)
  assert.match(rail, /aria-label="lab.nav.accountMenu"/)
  assert.doesNotMatch(rail, /amina@atlas\.dz/)
  assert.match(rail, /id="tools"/)
})

test('a tile shows what is chosen, and is named by it in the rail', () => {
  const tile = h(NavigationTile, { label: 'Atlas', detail: 'prj_1', icon: h('i') })
  assert.match(inScaffold({}, tile), /<button type="button" class="lab-navigation-tile".*Atlas.*prj_1/)
  const rail = inScaffold({ rail: true }, tile)
  assert.match(rail, /aria-label="Atlas"/)
  assert.doesNotMatch(rail, /prj_1/)
})

test('the current row scrolls into view by the smallest distance', () => {
  const view = { top: 100, bottom: 300 }
  assert.equal(revealDelta(view, { top: 120, bottom: 160 }), 0)
  assert.equal(revealDelta(view, { top: 60, bottom: 100 }), -40)
  assert.equal(revealDelta(view, { top: 290, bottom: 330 }), 30)
  assert.equal(revealDelta(view, { top: 150, bottom: 500 }), 50)
})

test('the marker leaves the icon square flush with the row, under the dot', () => {
  const css = readFileSync(new URL('../src/primitives/square-slot.css', import.meta.url), 'utf8')
  const ends = css.match(/:nth-(?:last-)?child\(1 of :not\([^)]*\)\)/g) ?? []
  assert.equal(ends.length, 2)
  for (const end of ends) assert.match(end, /\.lab-navigation-marker/)
})

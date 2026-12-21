import { useState } from 'react'
import {
  F7Book,
  F7Calendar,
  F7CheckmarkSquare,
  F7Compass,
  F7HandPointRight,
  type F7Icon,
  F7Layers,
  F7Macwindow,
  F7SidebarLeft,
  F7SquareGrid2x2,
  F7SquareStack3dUp,
  F7TextBubble,
  F7Textformat,
  F7WandStars,
  F7Waveform,
} from '@feeef.dev/ui/icons'
import { FoAnimatedLogo } from '@feeef.dev/ui/brand/logo'
import { NavigationGroup, NavigationItem, NavigationList, NavigationSection } from '@feeef.dev/ui/navigation'
import { ToolbarSearch } from '@feeef.dev/ui/toolbar-search'
import { ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { ThemeSwitch } from '@feeef.dev/ui/theme'
import { ScaffoldSide, ScaffoldSideHeader, useScaffold } from '@feeef.dev/ui/workspace/scaffold'
import { GROUPS, SECTIONS, type DocGroup, type DocPage, type DocSection } from '../model'
import { pageHref, pagesIn } from '../registry'
import { Link } from '../router'
import { Customize } from './customize'
import pkg from '../../../package.json'

const ICONS: Record<DocSection | DocGroup, F7Icon> = {
  'get-started': F7Book,
  guidelines: F7Compass,
  foundations: F7Layers,
  components: F7SquareGrid2x2,
  Actions: F7HandPointRight,
  Inputs: F7Textformat,
  Selection: F7CheckmarkSquare,
  'Date and time': F7Calendar,
  Containment: F7Macwindow,
  'Navigation and layout': F7SidebarLeft,
  'Feedback and motion': F7Waveform,
  Messaging: F7TextBubble,
  Studio: F7WandStars,
}

/** One sidebar branch: a section of guides, or a group of components. */
function Branch({ id, title, pages, path, query }: {
  id: DocSection | DocGroup
  title: string
  pages: DocPage[]
  path: string
  query: string
}) {
  const Icon = ICONS[id] ?? F7SquareStack3dUp
  const shown = pages.filter((p) => `${title} ${p.title} ${p.summary}`.toLowerCase().includes(query))
  const current = (page: DocPage) => path === pageHref(page) || path.startsWith(pageHref(page) + '/')
  if (!shown.length) return null
  return (
    <NavigationGroup
      label={title}
      icon={<Icon />}
      active={pages.some(current)}
      open={query ? true : undefined}
      defaultOpen={id === 'get-started' && path === '/'}
    >
      {shown.map((page) => (
        <NavigationItem key={page.id} label={page.title} active={current(page)} asChild>
          <Link to={pageHref(page)} />
        </NavigationItem>
      ))}
    </NavigationGroup>
  )
}

export function DocsSide({ path }: { path: string }) {
  const { rail, setDrawerOpen } = useScaffold()
  const [filter, setFilter] = useState('')
  const query = rail ? '' : filter.trim().toLowerCase()
  const components = pagesIn('components')
  return (
    <ScaffoldSide
      leading={
        <>
          <ScaffoldSideHeader>
            <Link to="/" className="docs-brand" aria-label="Feeef UI home" onClick={() => setDrawerOpen(false)}>
              <FoAnimatedLogo width={84} height={22} />
              <span>UI</span>
              <span className="docs-version">v{pkg.version}</span>
            </Link>
          </ScaffoldSideHeader>
          {!rail && <ToolbarSearch label="Filter pages" value={filter} onValueChange={setFilter} collapsible={false} />}
        </>
      }
      trailing={
        <ToolbarGroup label="Appearance" orientation={rail ? 'vertical' : 'horizontal'}>
          <Customize />
          <ThemeSwitch />
        </ToolbarGroup>
      }
    >
      <NavigationList label="Documentation">
        {SECTIONS.filter((s) => s.id !== 'components').map((s) => (
          <Branch key={s.id} id={s.id} title={s.title} pages={pagesIn(s.id)} path={path} query={query} />
        ))}
        <NavigationSection label="Components">
          {!query && (
            <NavigationItem label="All components" icon={<F7SquareGrid2x2 />} active={path === '/components'} asChild>
              <Link to="/components" />
            </NavigationItem>
          )}
          {GROUPS.map((group) => (
            <Branch
              key={group}
              id={group}
              title={group}
              pages={components.filter((p) => p.group === group)}
              path={path}
              query={query}
            />
          ))}
        </NavigationSection>
      </NavigationList>
    </ScaffoldSide>
  )
}

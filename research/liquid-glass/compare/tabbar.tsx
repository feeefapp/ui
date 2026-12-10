/**
 * The web twin of CtlLab's plain `scene=lens&badge=5&pattern=lights` (app/controls/CtlLab.swift):
 * the kit's TabView with iOS's four tabs (Home with a 5 badge, Inbox, Products, Settings; SF
 * Symbols house, tray, cube, gearshape, filled as iOS fills them; iOS's system blue) over the light tunnel, to hold its lens next to iOS's.
 *   ?theme=light|dark  ?period=16  ?bar=4  ?bg=141414  ?ink=f2f2f2  ?icon=w,h (each symbol's ink)
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from '@feeef.dev/ui/provider'
import { TabView } from '@feeef.dev/ui/containers'

const q = new URLSearchParams(location.search)
const mode = q.get('theme') === 'dark' ? 'dark' : 'light'
const period = Number(q.get('period') ?? 16)
const bar = Number(q.get('bar') ?? 4)
const ground = `#${q.get('bg') ?? '141414'}`
const ink = `#${q.get('ink') ?? 'f2f2f2'}`
const backdrop = `repeating-linear-gradient(90deg, ${ink} 0 ${bar}px, ${ground} ${bar}px ${period}px)`

/** An SF Symbol (tools/sf_symbols.swift, medium, trimmed to its ink) at `size` pt, in currentColor. */
function Symbol({ name, size }: { name: string; size: [number, number] }) {
  return (
    <span
      aria-hidden
      style={{
        display: 'block',
        width: size[0],
        height: size[1],
        background: 'currentColor',
        mask: `url(./sf/${name}.png) center / 100% 100% no-repeat`,
        WebkitMask: `url(./sf/${name}.png) center / 100% 100% no-repeat`,
      }}
    />
  )
}

// Ink sizes (pt) of each symbol as iOS 26.3 draws it in the tab bar (filled, measured in the
// native frame at 3x).
const ICONS: Record<string, [number, number]> = {
  'house.fill': [27.92, 24],
  'tray.fill': [26.83, 19.33],
  'cube.fill': [22.85, 25],
  'gearshape.fill': [23.67, 23.67],
}

function App() {
  const [tab, setTab] = useState('home')
  const page = <div style={{ position: 'absolute', inset: 0, background: backdrop }} />
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <TabView
        label="Lens"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'home', label: 'Home', icon: <Symbol name="house.fill" size={ICONS['house.fill']} />, badge: '5', content: page },
          { id: 'inbox', label: 'Inbox', icon: <Symbol name="tray.fill" size={ICONS['tray.fill']} />, content: page },
          { id: 'products', label: 'Products', icon: <Symbol name="cube.fill" size={ICONS['cube.fill']} />, content: page },
          { id: 'settings', label: 'Settings', icon: <Symbol name="gearshape.fill" size={ICONS['gearshape.fill']} />, content: page },
        ]}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <Provider
    services={{ preferences: { get: () => null, set: () => {}, remove: () => {} } }}
    i18n={{ locale: 'en', dir: 'ltr' }}
    initialTheme={mode}
    theme={{ palette: 'mono', density: 'comfortable', primary: q.get('primary') ?? (mode === 'dark' ? '#0091ff' : '#0088ff') }}
  >
    <App />
  </Provider>,
)
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.setAttribute('data-ready', '')))

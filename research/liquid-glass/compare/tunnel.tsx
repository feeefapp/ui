/**
 * The web twin of CtlLab's `scene=lens&music=1&pattern=lights` (app/controls/CtlLab.swift): the
 * kit's TabView (four tabs, the search role, an accessory) and a SegmentedControl over a body-shop
 * light tunnel, so bends, rims and reflections show as kinks in parallel bars.
 *   ?theme=light|dark  ?axis=x|y|d  ?period=16  ?bar=4  ?bg=141414  ?ink=f2f2f2
 * tools/tunnel_kit.mjs holds and drags it in headless Chrome and records frames at 3x.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from '@feeef.dev/ui/provider'
import { TabView } from '@feeef.dev/ui/containers'
import { SegmentedControl } from '@feeef.dev/ui/primitives/segmented'

const q = new URLSearchParams(location.search)
const mode = q.get('theme') === 'dark' ? 'dark' : 'light'
const period = Number(q.get('period') ?? 16)
const bar = Number(q.get('bar') ?? 4)
const ground = `#${q.get('bg') ?? '141414'}`
const ink = `#${q.get('ink') ?? 'f2f2f2'}`
const axis = q.get('axis') ?? 'x'
const angle = axis === 'y' ? '180deg' : axis === 'd' ? '135deg' : '90deg'
const step = axis === 'd' ? period * Math.SQRT1_2 * 2 ** 0.5 : period
const backdrop = `repeating-linear-gradient(${angle}, ${ink} 0 ${bar}px, ${ground} ${bar}px ${step}px)`

/**
 * An SF Symbol as iOS draws it in the scene: the medium-weight glyph (tools/sf_symbols.swift,
 * trimmed to its ink in sf/, local only) at the ink size measured in the native frame, in currentColor.
 */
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

function Page() {
  const [pick, setPick] = useState('one')
  return (
    <div style={{ position: 'absolute', inset: 0, background: backdrop }}>
      <div style={{ position: 'absolute', left: Number(q.get('segx') ?? 51), top: Number(q.get('segy') ?? 182), width: 300 }}>
        <SegmentedControl
          label="Pick"
          equalWidth
          value={pick}
          onChange={setPick}
          options={[{ value: 'one', label: 'One' }, { value: 'two', label: 'Two' }, { value: 'three', label: 'Three' }]}
        />
      </div>
    </div>
  )
}

// CtlLab's music accessory, measured in the native frame: a 32pt artwork 14pt in (radius 7, the
// measured pink), the title in SF Pro Medium 15, play and forward 14.7pt apart and 14.7pt from the end.
function Accessory() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', padding: '0 10.7px 0 10px', width: '100%', fontWeight: 500, fontSize: 15, letterSpacing: 0.15 }}>
      <span style={{ flex: 'none', width: 32, height: 32, borderRadius: 7, background: 'linear-gradient(rgb(255 98 135), rgb(255 52 92))' }} />
      <span style={{ flex: 1, marginInlineStart: 12, translate: '0 -0.67px' }}>Not Playing</span>
      <Symbol name="play.fill" size={[12.33, 13.67]} />
      <span style={{ width: 14.67 }} />
      <Symbol name="forward.fill" size={[22.33, 12.67]} />
    </div>
  )
}

function App() {
  const [tab, setTab] = useState('home')
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <TabView
        label="Music"
        value={tab}
        onChange={setTab}
        accessory={<Accessory />}
        search={{ id: 'search', label: 'Search', icon: <Symbol name="magnifyingglass" size={[22.67, 22.67]} />, content: <Page /> }}
        tabs={[
          { id: 'home', label: 'Home', icon: <Symbol name="house.fill" size={[27, 24]} />, content: <Page /> },
          { id: 'new', label: 'New', icon: <Symbol name="square.grid.2x2.fill" size={[21, 21]} />, content: <Page /> },
          { id: 'radio', label: 'Radio', icon: <Symbol name="dot.radiowaves.left.and.right" size={[29.33, 20]} />, content: <Page /> },
          { id: 'library', label: 'Library', icon: <Symbol name="music.note.square.stack.fill" size={[19.67, 26]} />, content: <Page /> },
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
    theme={{ palette: 'mono', density: 'comfortable', primary: q.get('primary') ?? undefined }}
  >
    <App />
  </Provider>,
)
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.setAttribute('data-ready', '')))

// Motion probe: every frame, the box of each visible lens and pill (tools/tunnel_kit.mjs reads it).
const track: { t: number; boxes: Record<string, number[]> }[] = []
;(window as unknown as { __track: typeof track }).__track = track
const probe = (now: number) => {
  const boxes: Record<string, number[]> = {}
  document.querySelectorAll<HTMLElement>('.lab-segmented-lens, .lab-segmented-pill').forEach((el, i) => {
    const r = el.getBoundingClientRect()
    const owner = el.closest('.lab-tab-track') ? 'tab' : 'seg'
    const kind = el.classList.contains('lab-segmented-lens') ? 'lens' : 'pill'
    const lens = getComputedStyle(el).getPropertyValue('--lab-lens').trim()
    boxes[`${owner}-${kind}-${i}`] = [r.x, r.y, r.width, r.height, Number(getComputedStyle(el).opacity), Number(lens || 0)]
  })
  track.push({ t: now, boxes })
  if (track.length > 4000) track.shift()
  requestAnimationFrame(probe)
}
requestAnimationFrame(probe)

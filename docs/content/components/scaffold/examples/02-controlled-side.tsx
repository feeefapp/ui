import { useState } from 'react'
import { F7Bag, F7CubeBox, F7Shippingbox } from '@feeef.dev/ui/icons'
import {
  Scaffold,
  ScaffoldSide,
  ScaffoldToggleButton,
  type ScaffoldSideMode,
} from '@feeef.dev/ui/workspace/scaffold'
import { NavigationItem } from '@feeef.dev/ui/navigation/navigation-item'
import { SegmentedControl } from '@feeef.dev/ui/primitives/segmented'
import '../scaffold-demo.css'

const PAGES = [
  { label: 'Orders', icon: <F7Bag /> },
  { label: 'Products', icon: <F7CubeBox /> },
  { label: 'Deliveries', icon: <F7Shippingbox /> },
]

export default function ControlledSide() {
  // Keep the mode in your own state (or a saved preference) and let the scaffold report changes.
  const [mode, setMode] = useState<ScaffoldSideMode>('rail')
  const [changes, setChanges] = useState(0)

  return (
    <div className="scaffold-demo-stack">
      <SegmentedControl
        label="Sidebar mode"
        className="demo-segmented-box"
        equalWidth
        value={mode}
        onChange={setMode}
        options={[
          { value: 'expanded', label: 'Expanded' },
          { value: 'rail', label: 'Rail' },
          { value: 'hidden', label: 'Hidden' },
        ]}
      />
      <div className="scaffold-demo-frame">
        <Scaffold
          compactBreakpoint={420}
          sideMode={mode}
          onSideModeChange={(next) => {
            setMode(next)
            setChanges((count) => count + 1)
          }}
          side={(state) => (
            <ScaffoldSide leading={<ScaffoldToggleButton />}>
              <nav aria-label="Store pages" className="scaffold-demo-nav">
                {PAGES.map((item, index) => (
                  <NavigationItem
                    key={item.label}
                    compact={state.sideMode === 'rail' && !state.drawerOpen}
                    label={item.label}
                    icon={item.icon}
                    active={index === 0}
                  />
                ))}
              </nav>
            </ScaffoldSide>
          )}
        >
          <div className="scaffold-demo-list">
            <h3>Orders</h3>
            <p>
              The sidebar is {mode}. The toggle inside it changed the mode {changes}{' '}
              {changes === 1 ? 'time' : 'times'}.
            </p>
          </div>
        </Scaffold>
      </div>
    </div>
  )
}

export const meta = {
  title: 'Controlled sidebar mode',
  description:
    'Pass sideMode and onSideModeChange to own the mode, for example to save it as a user preference.',
}

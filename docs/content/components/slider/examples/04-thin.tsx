import { useState } from 'react'
import { F7Speaker1, F7Speaker3 } from '@feeef.dev/ui/icons'
import { Slider } from '@feeef.dev/ui/primitives/slider'

export default function Thin() {
  const [volume, setVolume] = useState(60)
  return (
    <div className="demo-wide" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <F7Speaker1 size={18} aria-hidden="true" />
      <div style={{ flex: 1 }}>
        <Slider
          label="Notification volume"
          trackStyle="thin"
          value={volume}
          onValueChange={setVolume}
          getValueText={(value) => `${value}%`}
        />
      </div>
      <F7Speaker3 size={18} aria-hidden="true" />
    </div>
  )
}

export const meta = {
  title: 'Thin track',
  description: 'trackStyle="thin" draws a 4px rail with a round thumb for settings panels.',
}

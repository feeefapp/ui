import { useState } from 'react'
import { F7DocOnDoc, F7Ellipsis, F7Phone, F7TextBubble } from '@feeef.dev/ui/icons'
import { ViewThatFits } from '@feeef.dev/ui/containers'
import { Button, IconButton } from '@feeef.dev/ui/primitives/button'
import { Slider } from '@feeef.dev/ui/primitives/slider'
import '../adaptive-demo.css'

export default function ContactActions() {
  const [width, setWidth] = useState(520)
  return (
    <div className="ad-demo">
      <Slider label="Width" min={60} max={600} value={width} onValueChange={setWidth} />
      <div className="ad-frame" style={{ width }}>
        <ViewThatFits>
          <div className="ad-actions">
            <Button variant="tonal"><F7Phone size={18} /> Call customer</Button>
            <Button variant="tonal"><F7TextBubble size={18} /> Send SMS</Button>
            <Button variant="tonal"><F7DocOnDoc size={18} /> Copy number</Button>
          </div>
          <div className="ad-actions">
            <IconButton variant="tonal" aria-label="Call customer"><F7Phone /></IconButton>
            <IconButton variant="tonal" aria-label="Send SMS"><F7TextBubble /></IconButton>
            <IconButton variant="tonal" aria-label="Copy number"><F7DocOnDoc /></IconButton>
          </div>
          <IconButton variant="tonal" aria-label="Contact actions"><F7Ellipsis /></IconButton>
        </ViewThatFits>
      </div>
    </div>
  )
}

export const meta = {
  title: 'The view that fits',
  description:
    'Three versions of the same actions, most preferred first: labelled buttons, icons, one menu button. The first one that fits is shown.',
}

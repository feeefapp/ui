import { F7ArrowDownToLine, F7ArrowRight, F7Plus } from '@feeef.dev/ui/icons'
import { Button } from '@feeef.dev/ui/primitives/button'

export default function WithIcons() {
  return (
    <div className="demo-row">
      <Button variant="filled">
        <F7Plus size={18} />
        New order
      </Button>
      <Button variant="elevated">
        <F7ArrowDownToLine size={18} />
        Export CSV
      </Button>
      <Button variant="text">
        Continue
        <F7ArrowRight size={18} />
      </Button>
    </div>
  )
}

export const meta = {
  title: 'With icons',
  description: 'Put an icon before the label for an object, after it for direction. The gap is built in.',
}

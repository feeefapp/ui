import { DeltaChip, Sparkline, StatTile } from '@feeef.dev/ui/charts'
import { F7Cart } from '@feeef.dev/ui/icons'

export default function StatTileExample() {
  return (
    <div className="demo-wide" style={{ maxWidth: 260 }}>
      <StatTile
        label="Orders"
        icon={<F7Cart />}
        tint="blue"
        value="1,284"
        delta={<DeltaChip text="12%" tone="positive" up />}
        chart={<Sparkline values={[4, 6, 5, 9, 8, 12, 11, 15]} compare={[3, 5, 5, 6, 7, 6, 8, 9]} />}
        footer="Against the previous 7 days"
      />
    </div>
  )
}

export const meta = {
  title: 'Stat tile',
  description: 'A figure with a delta chip and a sparkline. `tint` colors the icon badge and the chart.',
}

import { Heatmap, tintVar } from '@feeef.dev/ui/charts'

const values = Array.from({ length: 7 }, (_, r) => Array.from({ length: 24 }, (_, c) => Math.max(0, Math.round(10 * Math.sin((c - 6) / 4) * (1 + r / 10)))))

export default function HeatmapExample() {
  return (
    <div className="demo-wide">
      <Heatmap
        values={values}
        rowLabels={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']}
        columnLabels={{ 0: '0h', 6: '6h', 12: '12h', 18: '18h' }}
        color={tintVar('indigo')}
        semanticLabel="Orders by weekday and hour"
      />
    </div>
  )
}

export const meta = {
  title: 'Heatmap',
  description: 'Cells shaded from the surface to one color; columns run in reading order.',
}

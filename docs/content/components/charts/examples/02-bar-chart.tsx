import { useState } from 'react'
import { BarChart, ChartLegend, tintVar } from '@feeef.dev/ui/charts'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function BarChartExample() {
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <div className="demo-wide demo-column">
      <ChartLegend items={[['Confirmed', tintVar('green'), false], ['Cancelled', tintVar('red'), false], ['Last week', tintVar('gray'), true]]} />
      <BarChart
        labels={days}
        bars={[
          { label: 'Confirmed', values: [12, 18, 15, 22, 19, 9, 7], color: tintVar('green') },
          { label: 'Cancelled', values: [3, 2, 4, 3, 5, 2, 1], color: tintVar('red') },
        ]}
        lines={[{ label: 'Last week', values: [14, 17, 16, 20, 21, 12, 9], color: tintVar('gray'), dashed: true }]}
        selected={selected}
        onSelect={setSelected}
        semanticLabel="Orders per day"
      />
    </div>
  )
}

export const meta = {
  title: 'Bar chart',
  description: 'Stacked bars with a dashed comparison line. Tap or hover a day to focus it.',
}

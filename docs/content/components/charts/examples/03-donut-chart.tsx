import { DonutChart, tintVar } from '@feeef.dev/ui/charts'

export default function DonutChartExample() {
  return (
    <DonutChart
      size={140}
      centerValue="1,284"
      centerLabel="Orders"
      parts={[
        { label: 'Delivered', value: 820, color: tintVar('green') },
        { label: 'In transit', value: 260, color: tintVar('blue') },
        { label: 'Returned', value: 204, color: tintVar('orange') },
      ]}
    />
  )
}

export const meta = {
  title: 'Donut chart',
  description: 'Shares of a whole, clockwise from the top, with a value in the middle.',
}

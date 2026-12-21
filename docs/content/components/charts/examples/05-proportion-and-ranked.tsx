import { ProportionBar, RankedRow, tintVar } from '@feeef.dev/ui/charts'

export default function ProportionAndRanked() {
  return (
    <div className="demo-wide demo-column">
      <ProportionBar
        parts={[
          { label: 'Algiers', value: 40, color: tintVar('blue') },
          { label: 'Oran', value: 25, color: tintVar('teal') },
          { label: 'Other', value: 35, color: tintVar('gray') },
        ]}
      />
      <div style={{ '--chart-accent': tintVar('blue') } as React.CSSProperties}>
        <RankedRow label="Algiers" value="512" fraction={1} rate="94%" emphasis />
        <RankedRow label="Oran" value="320" fraction={0.62} rate="88%" />
        <RankedRow label="Constantine" value="140" fraction={0.27} rate="61%" rateBad />
      </div>
    </div>
  )
}

export const meta = {
  title: 'Proportion bar and ranked rows',
  description: 'A one-line share bar, and a ranked list whose bars read `--chart-accent`.',
}

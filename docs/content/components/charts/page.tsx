import { Sparkline, StatTile, DeltaChip, tintVar } from '@feeef.dev/ui/charts'
import { definePage, examplesFrom } from '../../../src/model'
import { DoDont, Section } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'

function Overview() {
  return (
    <>
      <Section title="Usage">
        <p>
          Charts draw the content of a screen, so they carry the only color a calm screen has. Chrome stays neutral. Series colors
          come from the content tints (<C>tintVar('blue')</C>), which follow light and dark but ignore the palette.
          Charts read <C>--chart-accent</C> (default <C>--lab-ink</C>); set it on a wrapper or pass <C>tint</C> to a <C>StatTile</C>.
        </p>
        <p>
          Import the module and its stylesheet loads with it: <C>@feeef.dev/ui/charts</C>. Scales and number formatting are pure
          functions: <C>niceScale</C>, <C>compactNumber</C>, <C>groupedNumber</C>.
        </p>
      </Section>
      <Section title="Guidelines">
        <DoDont
          doItems={[
            'Use one tint per meaning and keep it across screens.',
            'Give every chart a semanticLabel.',
            'Pair color with a label or legend.',
          ]}
          dontItems={[
            'Use tints on buttons, bars or other chrome.',
            'Hard-code hex colors; use tintVar or a --lab-* token.',
            'Rely on color alone to tell series apart.',
          ]}
        />
      </Section>
    </>
  )
}

export default definePage({
  section: 'components',
  id: 'charts',
  title: 'Charts',
  group: 'Containment',
  order: 70,
  summary: 'Stat tiles, sparklines, bar and donut charts, heatmaps and ranked rows, colored by content tints.',
  importLine: "import { StatTile, BarChart, DonutChart, tintVar } from '@feeef.dev/ui/charts'",
  source: 'src/charts/charts.tsx',
  api: ['StatTile', 'DeltaChip', 'SegmentMeter', 'Sparkline', 'RankedRow', 'ChartLegend', 'FadedRule', 'ProportionBar', 'BarChart', 'DonutChart', 'Heatmap'],
  keywords: ['chart', 'graph', 'stat', 'kpi', 'sparkline', 'bar', 'donut', 'heatmap', 'tint', 'color'],
  Overview,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
  Preview: () => (
    <div style={{ width: 160, ['--chart-accent' as string]: tintVar('blue') }}>
      <StatTile label="Orders" value="1,284" delta={<DeltaChip text="12%" tone="positive" up />} chart={<Sparkline values={[4, 6, 5, 9, 8, 12]} height={24} />} framed={false} />
    </div>
  ),
})

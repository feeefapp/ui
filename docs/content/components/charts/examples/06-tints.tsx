import { TINTS, tintVar } from '@feeef.dev/ui/charts'

export default function Tints() {
  return (
    <div className="demo-row">
      {TINTS.map((tint) => (
        <span key={tint} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 14, height: 14, borderRadius: 4, background: tintVar(tint) }} />
          {tint}
        </span>
      ))}
    </div>
  )
}

export const meta = {
  title: 'Tints',
  description: 'The content colors. They follow light and dark but never the palette.',
}

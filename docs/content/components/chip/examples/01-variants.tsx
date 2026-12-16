import { Chip } from '@feeef.dev/ui/primitives/chip'
import { F7Plus } from '@feeef.dev/ui/icons'

export const meta = { title: 'Variants', description: 'Filled for a status, tonal for a flag, outlined for a tag or an action.' }

export default function Variants() {
  return (
    <div className="demo-row">
      <Chip variant="filled" color="var(--lab-success)" label="Confirmed" />
      <Chip variant="tonal" color="var(--lab-warning)" label="Needs follow-up" />
      <Chip variant="tonal" label="VIP" />
      <Chip variant="outlined" label="Algiers" />
      <Chip label="Add tag" leading={<F7Plus />} onPressed={() => {}} />
      <Chip leading={<F7Plus />} ariaLabel="Add tag" onPressed={() => {}} />
    </div>
  )
}

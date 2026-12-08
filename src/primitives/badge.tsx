import { F7Lock } from '../icons'
import './badge.css'

/** A small lock + "PRO" tag for a feature that needs a paid plan. Takes no props. */
export function ProBadge() {
  return (
    <span className="lab-badge">
      <F7Lock size={10} /> PRO
    </span>
  )
}

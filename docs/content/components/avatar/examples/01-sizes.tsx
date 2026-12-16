import { Avatar } from '@feeef.dev/ui/primitives/avatar'
import { F7ChatBubbleFill } from '@feeef.dev/ui/icons'

export const meta = { title: 'Sizes, tones and badge', description: 'Initials take a stable tone from the name. A badge marks the channel.' }

export default function Sizes() {
  return (
    <div className="demo-row">
      <Avatar name="Amine Kaci" size="xs" />
      <Avatar name="Sara Ben Ali" size="sm" />
      <Avatar name="محمد أمين" size="md" />
      <Avatar name="Yacine" size="lg" badge={<F7ChatBubbleFill size={14} />} badgeLabel="Messenger" />
      <Avatar name="Lina" size="xl" />
      <Avatar size="md" />
    </div>
  )
}

import { EmptyState } from '@feeef.dev/ui/primitives/empty-state'
import { Button } from '@feeef.dev/ui/primitives/button'
import { F7ChatBubbleText } from '@feeef.dev/ui/icons'

export const meta = { title: 'First run', description: 'Say why it is empty and offer the next step.' }

export default function States() {
  return (
    <EmptyState
      icon={<F7ChatBubbleText />}
      title="No conversations yet"
      description="Messages from your customers appear here as soon as they write to you."
      action={<Button variant="filled">Connect WhatsApp</Button>}
    />
  )
}

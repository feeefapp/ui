import { useId, useState } from 'react'
import { F7ArrowLeft, F7Lightbulb, F7SquareArrowUp } from '@feeef.dev/ui/icons'
import { GlassContainer } from '@feeef.dev/ui/glass'
import { ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { Button, IconButton } from '@feeef.dev/ui/primitives/button'
import '../glass-container-demo.css'

export default function Appear() {
  const backdropId = `container-demo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const [started, setStarted] = useState(false)
  return (
    <div className="glass-stage" data-lab-backdrop="light">
      <div id={backdropId} className="glass-stage-source" aria-hidden="true" />
      <GlassContainer tint={0} backdropSource={backdropId} className="glass-row">
        <ToolbarGroup label="Navigation">
          <IconButton variant="text" appearance="toolbar" aria-label="Back">
            <F7ArrowLeft />
          </IconButton>
        </ToolbarGroup>
        <ToolbarGroup label="Conversation" glassId="title">
          <span className="glass-title">{started ? 'Weekly sales summary' : 'New chat'}</span>
        </ToolbarGroup>
        {started && (
          <ToolbarGroup label="Chat actions" glassId="actions">
            <IconButton variant="text" appearance="toolbar" aria-label="Share">
              <F7SquareArrowUp />
            </IconButton>
            <IconButton variant="text" appearance="toolbar" aria-label="Memory">
              <F7Lightbulb />
            </IconButton>
          </ToolbarGroup>
        )}
      </GlassContainer>
      <Button variant="tonal" onClick={() => setStarted(!started)}>
        {started ? 'Clear the chat' : 'Send the first message'}
      </Button>
    </div>
  )
}

export const meta = {
  title: 'Bubbles that come and go',
  description:
    'A new bubble materializes in its own place as its content fades in; bubbles that move because of it slide with their content. Removing it takes its glass away with its content: glass never travels to or from a neighbour.',
}

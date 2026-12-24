import { useState } from 'react'
import { F7BubbleLeftBubbleRight, F7Plus } from '@feeef.dev/ui/icons'
import { Sheet } from '@feeef.dev/ui/containers'
import { ScrollArea } from '@feeef.dev/ui/scroll'
import { ChatBubble } from '@feeef.dev/ui/chat'
import { Button, IconButton } from '@feeef.dev/ui/primitives/button'
import { ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { Device } from '../../../../src/blocks/device'

const LINES = ['Salam, is my order on the way?', 'Yes, it left Alger this morning.', 'When will it arrive in Oran?', 'Tomorrow before noon.']

export default function OrderChatSheet() {
  const [open, setOpen] = useState(false)
  return (
    <Device label="A phone with a chat sheet">
      {(screen) => (
        <>
          <div className="demo-fill demo-sheet-page">
            <p>Order #1048 · Shipped</p>
            <Button variant="filled" onClick={() => setOpen(true)}>
              <F7BubbleLeftBubbleRight size={18} /> Open chat
            </Button>
          </div>
          <Sheet open={open} onOpenChange={setOpen} label="Order chat" title="Chat" container={screen} detents={['medium', 'large']} ownScroll bleed>
            <ScrollArea
              label="Messages"
              bottom={
                <ToolbarGroup label="Reply">
                  <IconButton variant="ghost" appearance="toolbar" aria-label="Attach">
                    <F7Plus />
                  </IconButton>
                  <Button variant="text" appearance="toolbar">
                    Write a reply
                  </Button>
                </ToolbarGroup>
              }
            >
              {Array.from({ length: 24 }, (_, i) => (
                <ChatBubble key={i} direction={i % 2 ? 'outbound' : 'inbound'}>
                  {LINES[i % LINES.length]}
                </ChatBubble>
              ))}
            </ScrollArea>
          </Sheet>
        </>
      )}
    </Device>
  )
}

export const meta = {
  title: 'Content with its own scroll',
  description:
    'ownScroll with bleed (Flutter: builder with bleed): the content brings one scroll area that takes the sheet’s drags. The sheet grows to its highest detent before it scrolls, and the reply bar floating over its bottom stays put while the top edge moves.',
}

import { useState } from 'react'
import { F7ArrowUturnLeft, F7ArrowUturnRight, F7Bold, F7Italic, F7Link } from '@feeef.dev/ui/icons'
import { Toolbar, ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { Button, IconButton } from '@feeef.dev/ui/primitives/button'
import '../toolbar-demo.css'

export default function Segments() {
  const [bold, setBold] = useState(false)
  const [italic, setItalic] = useState(false)
  return (
    <div className="toolbar-demo-surface">
      <Toolbar
        label="Product description editor"
        leading={
          <>
            <ToolbarGroup label="History">
              <IconButton variant="text" appearance="toolbar" aria-label="Undo">
                <F7ArrowUturnLeft />
              </IconButton>
              <IconButton variant="text" appearance="toolbar" aria-label="Redo" disabled>
                <F7ArrowUturnRight />
              </IconButton>
            </ToolbarGroup>
            <ToolbarGroup label="Text style" style={{ marginInlineStart: 8 }}>
              <IconButton
                variant="text"
                appearance="toolbar"
                aria-label="Bold"
                aria-pressed={bold}
                onClick={() => setBold(!bold)}
              >
                <F7Bold />
              </IconButton>
              <IconButton
                variant="text"
                appearance="toolbar"
                aria-label="Italic"
                aria-pressed={italic}
                onClick={() => setItalic(!italic)}
              >
                <F7Italic />
              </IconButton>
              <IconButton variant="text" appearance="toolbar" aria-label="Insert link">
                <F7Link />
              </IconButton>
            </ToolbarGroup>
          </>
        }
        trailing={
          <ToolbarGroup label="Document">
            <Button variant="filled" appearance="toolbar">
              Save
            </Button>
          </ToolbarGroup>
        }
      />
    </div>
  )
}

export const meta = {
  title: 'Several groups',
  description:
    'Split unrelated controls into separate groups (history, text style, document) so each pill reads as one set. Toggles use aria-pressed.',
}

import * as React from 'react'
import { chatTextParts } from './chat-model'
import './chat.css'

/** Text whose web addresses open in a new tab. `ChatBubble` draws its `text` with it; use it inside a rich body. */
export function LinkText({ text }: { text: string }) {
  return chatTextParts(text).map((part, i) =>
    part.href ? (
      <a key={i} className="lab-chat-link" href={part.href} target="_blank" rel="noopener noreferrer" dir="ltr">
        {part.text}
      </a>
    ) : (
      <React.Fragment key={i}>{part.text}</React.Fragment>
    )
  )
}

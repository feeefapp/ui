import { jsx as _jsx } from "react/jsx-runtime";
import * as React from 'react';
import { chatTextParts } from './chat-model.js';
import './chat.css';
/** Text whose web addresses open in a new tab. `ChatBubble` draws its `text` with it; use it inside a rich body. */
export function LinkText({ text }) {
    return chatTextParts(text).map((part, i) => part.href ? (_jsx("a", { className: "lab-chat-link", href: part.href, target: "_blank", rel: "noopener noreferrer", dir: "ltr", children: part.text }, i)) : (_jsx(React.Fragment, { children: part.text }, i)));
}
//# sourceMappingURL=link-text.js.map
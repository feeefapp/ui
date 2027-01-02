'use client';
/** What the panels of one open editor share. */
import * as React from 'react';
const EditorContext = React.createContext(null);
export const EditorProvider = EditorContext.Provider;
export const useEditor = () => React.useContext(EditorContext);
//# sourceMappingURL=context.js.map
'use client';
import * as React from 'react';
export const ScaffoldStateContext = React.createContext(null);
/** The nearest Scaffold's state, or null outside one: for parts that also work on their own. */
export const useOptionalScaffold = () => React.useContext(ScaffoldStateContext);
/** Reads the nearest Scaffold's state. Throws outside a scaffold. */
export function useScaffold() {
    const state = useOptionalScaffold();
    if (!state)
        throw new Error('useScaffold requires Scaffold');
    return state;
}
//# sourceMappingURL=scaffold-state.js.map
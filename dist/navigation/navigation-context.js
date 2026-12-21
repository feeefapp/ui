'use client';
import * as React from 'react';
import { useOptionalScaffold } from '../workspace/scaffold-state.js';
const NavigationContext = React.createContext({ nested: false });
export const NavigationScopeProvider = NavigationContext.Provider;
/** How a navigation row shows itself here: icon only in the rail, smaller inside a group. */
export function useNavigationScope() {
    const scope = React.useContext(NavigationContext);
    const scaffold = useOptionalScaffold();
    return {
        rail: scope.rail ?? scaffold?.rail ?? false,
        nested: scope.nested,
        /** A destination was chosen: close whatever covers the page. */
        leave() {
            scope.onNavigate?.();
            scaffold?.setDrawerOpen(false);
        },
    };
}
//# sourceMappingURL=navigation-context.js.map
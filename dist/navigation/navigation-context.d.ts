import * as React from 'react';
type NavigationScope = {
    /** Overrides the scaffold: a rail group's floating panel shows full rows. */
    rail?: boolean;
    /** Inside a `NavigationGroup`: its rows are one size smaller. */
    nested: boolean;
    /** Runs after a destination is chosen, e.g. to close the floating panel. */
    onNavigate?: () => void;
};
export declare const NavigationScopeProvider: React.Provider<NavigationScope>;
/** How a navigation row shows itself here: icon only in the rail, smaller inside a group. */
export declare function useNavigationScope(): {
    rail: boolean;
    nested: boolean;
    /** A destination was chosen: close whatever covers the page. */
    leave(): void;
};
export {};
//# sourceMappingURL=navigation-context.d.ts.map
'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import * as React from 'react';
import { useNavigationScope } from './navigation-context.js';
import { NavigationRow } from './navigation-row.js';
import { revealInSidebar } from './reveal.js';
/** A click that opens a new tab or window leaves this page, and its drawer, as they are. */
const opensElsewhere = (event) => event.metaKey || event.ctrlKey || event.shiftKey;
/**
 * One sidebar destination: a row as tall as every regular button with an icon, a label and an
 * optional count. It follows its `Scaffold` by itself: icon only in the rail, and choosing it closes
 * the drawer. Smaller inside a `NavigationGroup`.
 */
export function NavigationItem({ label, icon, trailing, href, asChild, children, onSelect, active = false, compact, }) {
    const row = React.useRef(null);
    const scope = useNavigationScope();
    const rail = compact ?? scope.rail;
    React.useEffect(() => {
        if (!active)
            return;
        // After the scroll area has measured its floating header and footer.
        const frame = requestAnimationFrame(() => row.current && revealInSidebar(row.current));
        return () => cancelAnimationFrame(frame);
    }, [active, rail]);
    return (_jsx(NavigationRow, { ref: row, label: label, icon: icon, trailing: trailing, rail: rail, link: asChild ? React.Children.only(children) : href ? _jsx("a", { href: href }) : undefined, "aria-current": active ? 'page' : undefined, onClick: (event) => {
            onSelect?.(event);
            if (!opensElsewhere(event))
                scope.leave();
        } }));
}
//# sourceMappingURL=navigation-item.js.map
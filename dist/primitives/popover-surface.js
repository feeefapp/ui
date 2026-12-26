import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '../utils.js';
import { GlassLayer } from '../glass/container.js';
import { SurfaceGlass } from '../glass/surface-glass.js';
import { useFloatingBoundary } from '../menu/boundary.js';
import { useKeepInView } from '../menu/keep-in-view.js';
import './popover-surface.css';
/**
 * The shared material for popovers (pickers, editors, settings panels, the model ladder): one glass
 * shape in the thick menu material (`SurfaceGlass`), veiled enough to carry text over anything, drawn
 * behind the content. With `asChild` it also fades in and out in place and stays on the visible screen,
 * above the on-screen keyboard (`--lab-float-height` is the room it has); the owner (usually Radix)
 * keeps positioning and interaction. Menus (a trigger that opens a list of choices) use `MenuSurface`.
 */
export const PopoverSurface = React.forwardRef(({ asChild = false, className, children, ...props }, ref) => {
    const boundary = useFloatingBoundary();
    const [element, setElement] = React.useState(null);
    const setNode = React.useCallback((node) => {
        setElement(node);
        if (typeof ref === 'function')
            ref(node);
        else if (ref)
            ref.current = node;
    }, [ref]);
    const child = asChild
        ? React.Children.only(children)
        : null;
    const own = child?.props.collisionBoundary;
    useKeepInView(element, own instanceof Element ? own : boundary);
    const shared = {
        ...props,
        'ref': setNode,
        'className': cn('lab-popover-surface', asChild && 'lab-float', className),
        'data-lab-corners': true,
    };
    const content = (inner) => (_jsxs(_Fragment, { children: [_jsx(SurfaceGlass, {}), _jsx(GlassLayer, { children: inner })] }));
    if (!child)
        return _jsx("div", { ...shared, children: content(children) });
    return _jsx(Slot, { ...shared, children: React.cloneElement(child, undefined, content(child.props.children)) });
});
PopoverSurface.displayName = 'PopoverSurface';
//# sourceMappingURL=popover-surface.js.map
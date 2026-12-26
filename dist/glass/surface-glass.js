'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import { GlassContainer } from './container.js';
import './surface-glass.css';
/**
 * The glass of a floating surface (menu, popover): one shape in the thick menu material that fills the
 * surface behind its content. Put it first in the surface and give the surface `lab-float`, which
 * fades and scales both in place as they open and close.
 */
export function SurfaceGlass() {
    return (_jsx(GlassContainer, { className: "lab-surface-glass", material: "menu", interactive: false, adaptive: false, solo: { motion: 'follow' }, "aria-hidden": "true" }));
}
//# sourceMappingURL=surface-glass.js.map
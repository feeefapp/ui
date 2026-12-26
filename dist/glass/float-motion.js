import { motionFade } from '../theme-config.js';
/** Seconds a closing menu or popover takes to fade out: `--lab-float-out` in surface-glass.css. */
export const FLOAT_EXIT = 0.1;
/** How long, in ms, a host that unmounts a menu itself (Select) keeps it mounted after it closes. */
export function floatExitMs(motion) {
    return motionFade(motion, FLOAT_EXIT) * 1000;
}
//# sourceMappingURL=float-motion.js.map
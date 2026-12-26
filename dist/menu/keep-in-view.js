import * as React from 'react';
import { FLOAT_MIN_ROOM, FLOAT_PADDING, slideInside } from './placement.js';
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
/**
 * Where a floating panel may be, in client coordinates: the part of the page the reader sees (the
 * visual viewport, above the on-screen keyboard and where iOS panned to), cut to `boundary`.
 */
export function visibleBounds(boundary) {
    const visual = window.visualViewport;
    const left = visual?.offsetLeft ?? 0;
    const top = visual?.offsetTop ?? 0;
    const seen = {
        left: left + FLOAT_PADDING,
        top: top + FLOAT_PADDING,
        right: left + (visual?.width ?? document.documentElement.clientWidth) - FLOAT_PADDING,
        bottom: top + (visual?.height ?? window.innerHeight) - FLOAT_PADDING,
    };
    if (!boundary)
        return seen;
    const box = boundary.getBoundingClientRect();
    const cut = {
        left: Math.max(seen.left, box.left + FLOAT_PADDING),
        top: Math.max(seen.top, box.top + FLOAT_PADDING),
        right: Math.min(seen.right, box.right - FLOAT_PADDING),
        bottom: Math.min(seen.bottom, box.bottom - FLOAT_PADDING),
    };
    // Behind the keyboard altogether: on screen matters more than inside.
    return cut.right > cut.left && cut.bottom > cut.top ? cut : seen;
}
/**
 * Keeps a Radix popper content (`element`) on screen. Radix only flips a panel or slides it along its
 * trigger, so one whose trigger is under the on-screen keyboard went under it too. This slides the
 * placed panel the rest of the way, and gives its CSS the room there is: `--lab-float-height` and
 * `--lab-float-width`. A panel that `cover`s its trigger may use the whole height; one beside it keeps
 * to its side while that has `FLOAT_MIN_ROOM`.
 */
export function useKeepInView(element, boundary, cover = false) {
    useIsomorphicLayoutEffect(() => {
        const placed = element?.closest('[data-radix-popper-content-wrapper]');
        if (!element || !placed)
            return;
        const keep = () => {
            // Leaving, it stays where it was, though the keyboard may leave with it.
            if (element.matches('[data-state="closed"], [data-closing]'))
                return;
            const bounds = visibleBounds(boundary);
            const height = bounds.bottom - bounds.top;
            element.style.setProperty('--lab-float-width', `${bounds.right - bounds.left}px`);
            element.style.setProperty('--lab-float-height', cover
                ? `${height}px`
                : `max(var(--radix-popper-available-height, 0px), ${Math.min(FLOAT_MIN_ROOM, height)}px)`);
            // Radix parks a panel it hasn't placed yet above the page.
            if (placed.style.transform.includes('-200%'))
                return;
            const { x, y } = slideInside(placed.getBoundingClientRect(), bounds);
            element.style.translate = x || y ? `${x}px ${y}px` : '';
        };
        keep();
        // Both run before the next paint: Radix moved the panel, or its content grew.
        const moved = new MutationObserver(keep);
        moved.observe(placed, { attributeFilter: ['style'] });
        const resized = new ResizeObserver(keep);
        resized.observe(placed);
        const visual = window.visualViewport ?? window;
        visual.addEventListener('resize', keep);
        visual.addEventListener('scroll', keep);
        return () => {
            moved.disconnect();
            resized.disconnect();
            visual.removeEventListener('resize', keep);
            visual.removeEventListener('scroll', keep);
        };
    }, [element, boundary, cover]);
}
//# sourceMappingURL=keep-in-view.js.map
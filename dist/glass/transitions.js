const overlap = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
/** The candidate `rect` overlaps most, if any. */
function covering(rect, candidates) {
    let best = null;
    for (const [id, other] of candidates) {
        const shared = overlap(rect, other);
        if (shared > 0 && (!best || shared > best.overlap))
            best = { id, rect: other, overlap: shared };
    }
    return best;
}
/**
 * Plans births and deaths between two measurements.
 * @param previous current visual rects of bubbles drawn before the change (including ones leaving)
 * @param next target rects of the bubbles present after the change
 */
export function planGlassTransition(previous, next) {
    const leaving = new Map([...previous].filter(([id]) => !next.has(id)));
    const births = [];
    for (const [id, rect] of next) {
        if (previous.has(id))
            continue;
        const source = covering(rect, leaving);
        births.push(source ? { id, kind: 'grow', source: source.id, from: source.rect } : { id, kind: 'materialize' });
    }
    const born = new Map([...next].filter(([id]) => !previous.has(id)));
    const deaths = [];
    for (const [id, rect] of leaving) {
        // A neighbour sliding into its place is not a merge: only a new bubble takes its glass.
        const target = covering(rect, born);
        deaths.push(target ? { id, kind: 'absorb', target: target.id, into: target.rect } : { id, kind: 'vanish' });
    }
    return { births, deaths };
}
/** True when `a` and `b` have the same size within half a pixel, wherever they sit. */
export function sameSize(a, b) {
    return Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
}
/**
 * True when the window was resized and the container's bubbles only moved with it: the same
 * bubbles, each its own size. Their glass then follows the layout exactly: springing through a
 * window resize leaves every bubble anchored to the far edge (the start, right to left) trailing
 * behind its content. Bubbles coming, going or resizing still spring, and so does a row whose own
 * content moved them (the window kept its size).
 */
export function glassWindowResized(previousSize, size, previous, next) {
    if (!previousSize || (Math.abs(previousSize.width - size.width) < 0.5 && Math.abs(previousSize.height - size.height) < 0.5))
        return false;
    if (previous.size !== next.size)
        return false;
    for (const [id, rect] of next) {
        const before = previous.get(id);
        if (!before || !sameSize(before, rect))
            return false;
    }
    return true;
}
/** True when `a` and `b` describe the same rect within half a pixel. */
export function sameRect(a, b) {
    return (Math.abs(a.x - b.x) < 0.5 &&
        Math.abs(a.y - b.y) < 0.5 &&
        Math.abs(a.width - b.width) < 0.5 &&
        Math.abs(a.height - b.height) < 0.5);
}
/**
 * Mark an element with this attribute while it moves as one piece (a presentation surface entering
 * or leaving): the glass inside it takes every layout change at once, with no births, deaths or
 * springs, so it rides the element's transform and leaves with it in the same frames.
 */
export const GLASS_INSTANT_ATTRIBUTE = 'data-glass-instant';
/**
 * Fired (bubbling) on an element that stops moving as one piece. A transform on an ancestor of a
 * container never reaches its observers, so the glass inside measures its resting layout now.
 */
export const GLASS_SETTLED_EVENT = 'lab-glass-settled';
/** Ends an element's `GLASS_INSTANT_ATTRIBUTE` ride and has the glass inside it measure again. */
export function settleGlass(element) {
    element.removeAttribute(GLASS_INSTANT_ATTRIBUTE);
    element.dispatchEvent(new Event(GLASS_SETTLED_EVENT, { bubbles: true }));
}
/**
 * Put this attribute on content that animates its own size inside a bubble (a segmented control
 * folding into its menu): while it is there, the glass of every bubble in that container follows
 * the layout exactly instead of springing after it (like `glassMotion="follow"`), so the content
 * never pokes out of its glass and the neighbours it pushes never overlap it.
 */
export const GLASS_FOLLOW_ATTRIBUTE = 'data-glass-follow';
/** For this long (ms) after glass first appears, its bubbles appear in place (lazy content). */
export const GLASS_SETTLE_MS = 300;
/**
 * Whether a layout change applies at once instead of springing: with reduced motion, inside an
 * element marked `GLASS_INSTANT_ATTRIBUTE`, before the container has ever been rendered
 * (`shownAt` null: glass measured inside a closed dialog or a hidden panel must not grow in once
 * shown), and for `GLASS_SETTLE_MS` after it first was.
 */
export function glassChangesAtOnce(options) {
    const { reduceMotion, instant, shownAt, now } = options;
    return reduceMotion || instant || shownAt === null || now - shownAt < GLASS_SETTLE_MS;
}
//# sourceMappingURL=transitions.js.map
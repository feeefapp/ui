import { solveSpring } from '../physics/spring.js';
/**
 * The selection lens's jelly: how a segmented control's or a tab bar's pill deforms as it moves,
 * ported from liquid_glass_widgets' `indicator_jelly.dart` (MIT, measured from UIKit's
 * `_UILiquidLensView` on iOS 27.2; research/liquid-glass/SELECTION-LENS.md). Flutter twin:
 * `indicator_jelly.dart`.
 *
 * - Travel stretch: after a tap, the edge facing the destination is pulled ahead while the pill
 *   thins, peaking about 0.15 s in at about 12 % of its width.
 * - Landing squish: the trailing edge follows a slower, bouncier spring and overshoots the leading
 *   one as the pill lands, so it narrows and bulges (more the farther it went).
 * - Drag: an acceleration-driven damped oscillator stretches the pill as the finger speeds up and
 *   squishes it (bulging) as it slows down or turns.
 *
 * Positions are in cells (one option's width); the deformation is in fractions of the pill.
 */
export const JELLY = {
    travelStretch: 0.19,
    travelStretchSpring: { duration: 0.41, bounce: 0.15 },
    travelStretchHold: 0.12,
    travelStretchRelax: { duration: 0.325, bounce: 0 },
    travelThinning: 0.55,
    travelFlatten: 0.04,
    travelFlattenSpring: { duration: 0.35, bounce: 0 },
    travelFlattenHold: 0.28,
    travelFlattenRelax: { duration: 0.2, bounce: 0 },
    trailing: { duration: 0.66, bounce: 0.31 },
    squishAnchor: 0.95,
    compressionBulge: 1.15,
    maxCompression: 0.4,
    dragTrailing: 0.185,
    maxDragStretch: 0.12,
    dragThinning: 1.65,
};
export const JELLY_REST = { scaleX: 1, scaleY: 1, offsetX: 0 };
const TOLERANCE = 5e-4;
function softLimit(x, cap) {
    if (cap <= 0)
        return 0;
    const e = Math.exp((-2 * x) / cap);
    return (cap * (1 - e)) / (1 + e);
}
/**
 * The deformation from the jelly's springs. `lead` is the pill's centre and `trail` its trailing
 * edge's spring, `first`/`last` the end options' centres (all in cells); `direction` the last
 * travel's (+1 right, −1 left). `stretch` (signed) and `flatten` are the travel pulse; `drag` the
 * drag oscillator (positive stretches, negative squishes).
 */
export function resolveJelly(input) {
    const { lead, trail, first, last, dragging, stretch = 0, flatten = 0, drag } = input;
    if (![lead, trail, first, last, stretch, flatten].every(Number.isFinite) || last - first < 1e-6)
        return JELLY_REST;
    if (drag !== undefined && !Number.isFinite(drag))
        return JELLY_REST;
    const separation = lead - trail;
    let right = Math.max(stretch, 0);
    let left = Math.min(stretch, 0);
    let scaleY = 1 - JELLY.travelThinning * Math.abs(stretch) - flatten;
    const deform = (u) => {
        if (u >= 0) {
            const dx = softLimit(u, JELLY.maxDragStretch);
            left -= dx / 2;
            right += dx / 2;
            scaleY -= JELLY.dragThinning * dx;
        }
        else {
            // iOS 27's deceleration/reversal squish and bulge (peak scaleX ≈ 0.870, scaleY ≈ 1.149).
            const squish = softLimit(-u, 0.13);
            left += squish / 2;
            right -= squish / 2;
            scaleY += 1.55 * squish;
        }
    };
    if (dragging) {
        if (drag !== undefined)
            deform(drag);
        else {
            const lag = softLimit(Math.abs(separation), JELLY.maxDragStretch);
            if (separation >= 0)
                left -= lag;
            else
                right += lag;
            scaleY -= JELLY.dragThinning * lag;
        }
    }
    else {
        const direction = input.direction >= 0 ? 1 : -1;
        const overshoot = -separation * direction;
        if (overshoot > 0) {
            const squish = Math.min(overshoot, JELLY.maxCompression);
            const trailing = (squish * (1 + JELLY.squishAnchor)) / 2;
            const leading = (squish * (1 - JELLY.squishAnchor)) / 2;
            if (direction > 0) {
                left += trailing;
                right -= leading;
            }
            else {
                right -= trailing;
                left += leading;
            }
            scaleY *= 1 + JELLY.compressionBulge * squish;
        }
        if (drag !== undefined && Math.abs(drag) > 1e-6)
            deform(drag);
        // The leading edge stays pinned at the end of the track, as UIKit's: the overshoot and the
        // relaxing stretch become squish instead of pushing the pill past the last option.
        if (direction > 0) {
            const past = lead - last + right;
            if (past > 0)
                right -= past;
        }
        else {
            const past = first - lead - left;
            if (past > 0)
                left += past;
        }
    }
    return { scaleX: Math.max(1 + right - left, 0.05), scaleY: Math.max(scaleY, 0.05), offsetX: (right + left) / 2 };
}
/** One spring of the jelly, on the frame clock (seconds). */
class JellySpring {
    value;
    target;
    velocity = 0;
    solver = null;
    start = 0;
    constructor(value) {
        this.value = value;
        this.target = value;
    }
    get active() {
        return this.solver !== null;
    }
    advance(now) {
        if (!this.solver)
            return;
        const state = this.solver(Math.max(0, now - this.start));
        this.value = state.position;
        this.velocity = state.velocity;
        if (Math.abs(this.value - this.target) <= TOLERANCE && Math.abs(this.velocity) <= TOLERANCE * 10)
            this.jumpTo(this.target);
    }
    animateTo(next, spring, now) {
        this.advance(now);
        this.target = next;
        if (Math.abs(this.value - next) <= TOLERANCE && Math.abs(this.velocity) <= TOLERANCE * 10) {
            this.jumpTo(next);
            return;
        }
        this.solver = solveSpring(spring, this.value, next, this.velocity);
        this.start = now;
    }
    jumpTo(next) {
        this.value = next;
        this.target = next;
        this.velocity = 0;
        this.solver = null;
    }
}
/**
 * The drag oscillator fitted to iOS 27's `_UILiquidLensView` drag frames: low-passed signed speed
 * (85 ms, normalised to a 72 pt cell), high-passed against a slower average, driving a damped
 * oscillator (ω 13.5, ζ 0.45, gain 0.027) in sub-steps of at most 1/120 s.
 */
class DragOscillator {
    static referenceCell = 72;
    u = 0;
    ud = 0;
    vSmooth = 0;
    speedAvg = 0;
    lastNow = 0;
    lastLead = 0;
    primed = false;
    get value() {
        return this.u;
    }
    get active() {
        return Math.abs(this.u) >= 2e-4 || Math.abs(this.ud) >= 2e-3 || Math.abs(this.vSmooth) >= 5e-3 || this.speedAvg >= 5e-3;
    }
    prime(now, lead) {
        this.lastNow = now;
        this.lastLead = lead;
        this.primed = true;
    }
    advance(now, lead, dragging, velocityScale) {
        if (!this.primed) {
            this.prime(now, lead);
            return;
        }
        const raw = now - this.lastNow;
        if (raw <= 1e-6)
            return;
        const dt = Math.min(raw, 0.05);
        const v = dragging ? ((lead - this.lastLead) * velocityScale) / dt : 0;
        this.lastNow = now;
        this.lastLead = lead;
        const steps = Math.max(1, Math.min(8, Math.ceil(dt / (1 / 120))));
        const h = dt / steps;
        const alphaIn = 1 - Math.exp(-h / 0.085);
        const alphaHp = 1 - Math.exp(-h / JELLY.dragTrailing);
        const omega = 13.5;
        for (let s = 0; s < steps; s++) {
            this.vSmooth += alphaIn * (v - this.vSmooth);
            const speed = Math.abs(this.vSmooth);
            this.speedAvg += alphaHp * (speed - this.speedAvg);
            const target = 0.027 * (speed - this.speedAvg);
            this.ud += (omega * omega * (target - this.u) - 2 * 0.45 * omega * this.ud) * h;
            this.u += this.ud * h;
        }
        if (!this.active) {
            this.reset();
            if (dragging)
                this.prime(now, lead);
        }
    }
    reset() {
        this.u = this.ud = this.vSmooth = this.speedAvg = 0;
        this.primed = false;
    }
}
/**
 * Runs the jelly for a pill whose position spring is driven elsewhere: call `travel` when it heads
 * for a new option, `grab`/`release` around a drag, `advance` every frame with its centre, then read
 * `shape`. Positions in cells; times in seconds.
 */
export class JellyDriver {
    trail = new JellySpring(0);
    stretch = new JellySpring(0);
    flatten = new JellySpring(0);
    oscillator = new DragOscillator();
    stretchRelaxAt = null;
    flattenRelaxAt = null;
    direction = 1;
    pending = null;
    dragging = false;
    /** Pointer speed scale: one cell's width over the 72 pt reference cell, clamped 0.5 … 3. */
    velocityScale = 1;
    /** Still deforming (or dragged): keep calling `advance`. */
    get active() {
        return (this.dragging ||
            this.trail.active ||
            this.stretch.active ||
            this.flatten.active ||
            this.oscillator.active ||
            this.stretchRelaxAt !== null ||
            this.flattenRelaxAt !== null);
    }
    /** No jelly: everything at rest on `at`. */
    snap(at) {
        this.trail.jumpTo(at);
        this.stretch.jumpTo(0);
        this.flatten.jumpTo(0);
        this.oscillator.reset();
        this.stretchRelaxAt = this.flattenRelaxAt = null;
        this.pending = null;
        this.dragging = false;
    }
    latch(next, lead) {
        if (next === this.direction)
            this.pending = null;
        else if ((lead - this.trail.value) * next >= 0) {
            this.direction = next;
            this.pending = null;
        }
        else
            this.pending = next;
    }
    /** The pill heads from `lead` for `target` (a tap, a key, the owner). */
    travel(target, lead, now) {
        if (this.dragging)
            return;
        const heading = Math.sign(target - lead);
        if (heading) {
            this.stretch.animateTo(heading * JELLY.travelStretch, JELLY.travelStretchSpring, now);
            this.flatten.animateTo(JELLY.travelFlatten, JELLY.travelFlattenSpring, now);
            this.stretchRelaxAt = now + JELLY.travelStretchHold;
            this.flattenRelaxAt = now + JELLY.travelFlattenHold;
        }
        const delta = target - this.trail.value;
        if (Math.abs(delta) > 1e-6)
            this.latch(Math.sign(delta), lead);
        this.trail.animateTo(target, JELLY.trailing, now);
    }
    /** A finger takes the pill at `lead`. */
    grab(lead, now) {
        this.stretch.animateTo(0, JELLY.travelStretchRelax, now);
        this.flatten.animateTo(0, JELLY.travelFlattenRelax, now);
        this.stretchRelaxAt = this.flattenRelaxAt = null;
        this.oscillator.prime(now, lead);
        this.trail.jumpTo(lead);
        this.dragging = true;
    }
    /** The finger lets go at `lead`; the pill heads for `target`. */
    release(lead, target, now) {
        if (!this.dragging)
            return;
        this.dragging = false;
        this.oscillator.advance(now, lead, false, this.velocityScale);
        this.trail.jumpTo(lead);
        const delta = target - lead;
        if (Math.abs(delta) > 1e-6) {
            this.latch(Math.sign(delta), lead);
            this.trail.animateTo(target, JELLY.trailing, now);
        }
    }
    /** One frame, with the pill's centre at `lead`. */
    advance(lead, now) {
        if (this.stretchRelaxAt !== null && now >= this.stretchRelaxAt) {
            this.stretchRelaxAt = null;
            this.stretch.animateTo(0, JELLY.travelStretchRelax, now);
        }
        if (this.flattenRelaxAt !== null && now >= this.flattenRelaxAt) {
            this.flattenRelaxAt = null;
            this.flatten.animateTo(0, JELLY.travelFlattenRelax, now);
        }
        if (this.dragging)
            this.trail.jumpTo(lead);
        else
            this.trail.advance(now);
        this.stretch.advance(now);
        this.flatten.advance(now);
        if (this.dragging || this.oscillator.active)
            this.oscillator.advance(now, lead, this.dragging, this.velocityScale);
    }
    /** The deformation now, for a pill centred at `lead` between options centred `first` … `last`. */
    shape(lead, first, last) {
        if (this.pending !== null && (lead - this.trail.value) * this.pending >= 0) {
            this.direction = this.pending;
            this.pending = null;
        }
        const drag = this.dragging || this.oscillator.active ? this.oscillator.value : undefined;
        return resolveJelly({
            lead,
            trail: this.trail.value,
            first,
            last,
            direction: this.direction,
            dragging: this.dragging,
            stretch: this.stretch.value,
            flatten: this.flatten.value,
            drag,
        });
    }
}
//# sourceMappingURL=indicator-jelly.js.map
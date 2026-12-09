/**
 * The menu morph: its glass platter growing out of the button that opened it and collapsing back
 * into it as one teardrop, the rows fading and blurring with it, and the button giving way and
 * catching it. A port of liquid_glass_widgets' `LiquidMorphPhysics` and `GlassMorphController`
 * (MIT, Sebastian Degenaar; licenses/liquid_glass_widgets.txt), fitted there to 60 fps traces of
 * iOS 27 `UIMenu` (`MagicMorphView`, `_UIContextMenuView`). Pure, no DOM: `menu-surface.tsx` plays
 * it on the web and `flutter/lib/menu/morph_model.dart` is its twin (vectors in
 * flutter/test/fixtures/menu.json). Times in seconds, lengths in px.
 *
 * Left out of the port: the metaball neck to a glass trigger (our trigger and menu are separate
 * glass containers), the content lens warp while opening, and the platter's opacity dissolve (the
 * glass engine has no per-shape opacity: the droplet shrinks to nothing over the same window).
 */
import { type Motion } from '../theme-config.js';
/** A rect with a corner radius, in px. */
export type MorphRect = {
    x: number;
    y: number;
    width: number;
    height: number;
};
/** The calibrated constants (LiquidMorphPhysics). */
export declare const MENU_MORPH: {
    /** The controller springs: the open value (ω₀ rad/s, ζ) and the close value. */
    readonly openSpring: {
        readonly omega: 17;
        readonly zeta: 0.76;
    };
    readonly closeSpring: {
        readonly omega: 18;
        readonly zeta: 0.86;
    };
    /** The platter's own open spring (size and bounds), its overshoot fading out by 0.4 s. */
    readonly platterSpring: {
        readonly omega: 18;
        readonly zeta: 0.74;
    };
    readonly overshootFadeStart: 0.29;
    readonly overshootFadeDuration: 0.11;
    /** The open's first frames lag the input by this. */
    readonly onsetLag: 0.02;
    /** While opening the platter stays a near-circle bubble this long, then relaxes into its corners. */
    readonly roundnessHold: 0.14;
    readonly roundnessRelax: 0.145;
    /** Closing, roundness climbs as `1 − (1 − ρ₀)·s^this`. */
    readonly closeRoundnessExponent: 2.2;
    /** The rows' blur cap in px (CSS blur = Gaussian sigma). */
    readonly contentBlurMax: 8;
    /** The square the open bounds start from before reaching the menu's height. */
    readonly refSquareHeight: 250;
    readonly maxBoundsRatio: 2.25;
    readonly maxBoundsDelta: 310;
    /** Vertical neck drift peaks (open: compact / medium / tall menus; close: medium / tall). */
    readonly openDriftPeak: {
        readonly compact: 25.5;
        readonly medium: 44;
        readonly tall: 39.5;
        readonly unit: 0.2865;
    };
    readonly closeDriftPeak: {
        readonly medium: 49;
        readonly tall: 62;
        readonly unit: 0.2047;
    };
    /** Absolute height envelope of a tall closing droplet. */
    readonly closeHeightEnvelope: 400;
    /** The J-curve overshoot of the platter's path, reduced for long travels. */
    readonly backOut: 2.5;
    readonly minBackOut: 0.7;
    readonly adaptiveTravel: 100;
    /** How far an opening platter's centre may lead its size (px). */
    readonly maxAnchorDrift: 14;
    /** The button's recoil when the platter lands: peak px, its half-travel, the impact depth. */
    readonly maxRecoil: 17.5;
    readonly recoilHalfTravel: 8;
    readonly impactHalfTravel: 75;
    /** A wide button narrows to a circle while the menu is open and splashes back to its width. */
    readonly openTriggerWidth: {
        readonly omega: 25;
        readonly zeta: 0.94;
    };
    readonly closeTriggerWidth: {
        readonly omega: 13;
        readonly zeta: 0.795;
    };
    /** The open settles by this; the close (the button's recoil and splash) by this. */
    readonly openEnd: 0.42;
    readonly closeEnd: 0.55;
    /** Reduced motion: a short crossfade of the rows in and out instead. */
    readonly fadeIn: 0.15;
    readonly fadeOut: 0.1;
};
/** Unit step response of a damped spring (natural frequency `omega`, damping `zeta`), v(0) = 0. */
export declare function stepResponse(t: number, omega: number, zeta: number): number;
/** The morph value `t` into an open that started at `from` (0 = closed): 0 → 1, overshooting. */
export declare function menuOpenValue(t: number, from?: number): number;
/** The morph value `t` into a close that started at `from` (1 = open): → 0, crossing it at ~283 ms. */
export declare function menuCloseValue(t: number, from?: number): number;
/** The back-out amplitude for a travel of `dx`, `dy` px: 2.5, less past 100 px (≥ 0.7). */
export declare function adaptiveBackOut(dx: number, dy: number): number;
/** The rows' opacity `t` into an open (soft ghosts at ~90 ms, full by ~190 ms). */
export declare function openContentOpacity(t: number, openStart?: number): number;
/** The rows' blur `t` into an open: soft until ~100 ms, sharp by ~190 ms. */
export declare function openContentBlur(t: number, openStart?: number): number;
/** The rows' opacity at close value `u`: linear in the platter's scale. */
export declare function closeContentOpacity(u: number, closeStart?: number): number;
/** The rows' blur at close value `u`: soft almost at once. */
export declare function closeContentBlur(u: number, closeStart?: number): number;
/** The opening platter's corner radius: a bubble first, relaxing into `targetRadius`. */
export declare function openCornerRadius(width: number, height: number, resting: MorphRect, targetRadius: number, t: number, openStart?: number): number;
/** The closing platter's corner radius: rounder as it shrinks, a circle at the trigger core. */
export declare function closeCornerRadius(width: number, height: number, resting: MorphRect, targetRadius: number, sizeProgress: number): number;
/** The opening neck's vertical drift (unsigned px) for a menu `menuHeight` tall. */
export declare function openDrift(t: number, menuHeight: number, openStart?: number): number;
/** The closing neck's drift away from the trigger (unsigned px): ~49 px within 75 ms, back by ~300 ms. */
export declare function closeDrift(t: number, menuHeight: number, closeStart?: number): number;
/** The platter's open progress `t` into an open from `openStart`: one underdamped spring, its overshoot fading out by 0.4 s. */
export declare function platterOpenProgress(t: number, openStart?: number): number;
/**
 * The opening platter `t` into the open: the trigger's core (`origin`) growing into `resting` with
 * one underdamped spring, starting from a 250 px square's height, plus the neck drift. Exactly
 * `origin` at 0 and `resting` from 0.4 s.
 */
export declare function openingPlatter(origin: MorphRect, resting: MorphRect, targetRadius: number, t: number, openStart?: number): {
    rect: MorphRect;
    radius: number;
    progress: number;
};
/**
 * The closing glass's uniform scale at close value `u`: `0.2 + 0.8·u`, its floor tapering below
 * 0.24 so the droplet forms a slender tail narrower than the trigger.
 */
export declare function closeGlassScale(u: number, minTriggerSide: number, menuWidth: number): number;
/**
 * The closing platter at close value `u`, `t` into the close: `resting` scaled uniformly about the
 * trigger's centre (which keeps its place inside it), a tall menu capped to a droplet's length,
 * pushed away by the neck drift and caught by the trigger's recoil, converging onto the trigger.
 */
export declare function closingPlatter(options: {
    u: number;
    trigger: MorphRect;
    resting: MorphRect;
    targetRadius: number;
    push: {
        x: number;
        y: number;
    };
    t: number;
    closeStart?: number;
    alignX?: number;
}): {
    rect: MorphRect;
    radius: number;
};
/** The trigger's recoil pulse: 0 at the start, 1 at ~183 ms, back to 0 by ~483 ms. */
export declare function recoilPulse(t: number): number;
/** The trigger pushed back as the platter lands in it, along `travel` (vertical only when it has a vertical part). */
export declare function triggerRecoil(travel: {
    x: number;
    y: number;
}, t: number, closeStart?: number): {
    x: number;
    y: number;
};
/** The trigger's impact compression (~0.96–1) during the close. */
export declare function triggerImpactScale(travel: {
    x: number;
    y: number;
}, t: number, closeStart?: number): number;
/** A wide trigger's width progress (1 = its width, 0 = a circle) `t` into an open. */
export declare function openTriggerWidth(t: number, from?: number): number;
/** A wide trigger's width progress `t` into a close: back to its width with a +1.6 % splash at ~400 ms. */
export declare function closeTriggerWidth(t: number, from?: number): number;
/** What a menu needs to morph: its trigger, its resting rect and corner radius, and its button kind. */
export type MenuMorphSetup = {
    /** The trigger's box. */
    trigger: MorphRect;
    /** The menu's box at rest. */
    resting: MorphRect;
    /** The menu's corner radius at rest. */
    radius: number;
    /**
     * Set when the trigger is a field frame the menu covers (a select): the frame's corner radius.
     * The menu grows out of the whole frame and lands back on it, corners to corners: no bubble, no
     * droplet, and the field neither recoils nor narrows (its label and outline would part from it).
     */
    fieldRadius?: number;
};
/** One frame of the morph, everything the host paints. */
export type MenuMorphFrame = {
    /** The glass platter and its corner radius (null once it has landed in the trigger). */
    platter: (MorphRect & {
        radius: number;
    }) | null;
    /** Scale of the rows (laid out at rest), about `origin` (fractions of the resting rect). */
    contentScale: number;
    contentOpacity: number;
    /** Blur of the rows in px. */
    contentBlur: number;
    /** The trigger: its opacity, offset and scale. */
    trigger: {
        opacity: number;
        x: number;
        y: number;
        scaleX: number;
        scaleY: number;
    };
    /** The morph value (0 closed … 1 open), for a reversal to start from. */
    value: number;
    /** True once nothing changes any more. */
    settled: boolean;
};
/** Where the rows anchor while they scale: the trigger's side of the menu, as fractions. */
export declare function menuMorphOrigin(setup: MenuMorphSetup): {
    x: number;
    y: number;
};
/** The menu's alignment around its trigger (−1 start, 0 centre, 1 end; y −1 = grows downward). */
export declare function morphAlignment(setup: MenuMorphSetup): {
    x: number;
    y: number;
};
/** Carried from the frame on screen when a menu reverses mid-flight, decaying as exp(−22 t). */
export type MorphCarry = {
    dx: number;
    dy: number;
    dw: number;
    dh: number;
    dr: number;
    opacity: number;
    blur: number;
};
/**
 * The menu `t` into an open that started at morph value `openStart` (0 from rest). `glassTrigger`:
 * a glass button hides at once (the platter replaces its glass); a plain one fades out as the
 * platter detaches. `carry`: the closing frame it reversed from.
 */
export declare function menuOpenFrame(setup: MenuMorphSetup, t: number, options?: {
    openStart?: number;
    glassTrigger?: boolean;
    triggerWidthFrom?: number;
    carry?: MorphCarry;
}): MenuMorphFrame;
/**
 * The menu `t` into a close that started at morph value `closeStart` (1 from open), from rows at
 * `contentFrom` (their opacity and blur on screen). The platter collapses into the trigger and
 * vanishes at ~283 ms; the trigger fades back in under it and finishes its recoil and splash by 550 ms.
 */
export declare function menuCloseFrame(setup: MenuMorphSetup, t: number, options?: {
    closeStart?: number;
    triggerWidthFrom?: number;
    carry?: MorphCarry;
}): MenuMorphFrame;
/** The difference from `next` (the first frame of a reversal) back to `shown` (the frame on screen). */
export declare function morphCarry(shown: MenuMorphFrame, next: MenuMorphFrame): MorphCarry | undefined;
/** A wide trigger's width progress on screen in `frame` (for a reversal to start from). */
export declare function triggerWidthOf(frame: MenuMorphFrame, trigger: MorphRect): number;
/** Reduced motion: the rows crossfade in over `MENU_MORPH.fadeIn` (none: at once). */
export declare function menuFadeIn(t: number, motion: Motion): {
    opacity: number;
    settled: boolean;
};
/** Reduced motion: the rows fade out from `from` over `MENU_MORPH.fadeOut`. */
export declare function menuFadeOut(t: number, from: number, motion: Motion): {
    opacity: number;
    settled: boolean;
};
/** How long a dismissal takes in seconds, for the host that keeps the menu mounted until it ends. */
export declare function menuCloseDuration(motion?: Motion): number;
/**
 * Which edge of its trigger a menu lines up with (Radix `align`): a toolbar trigger lines up with
 * the edge on the side of its bounds it sits on, so the menu grows into the page; an in-content
 * trigger is centred on. `triggerCenter`, `boundsLeft` and `boundsRight` are physical x positions.
 */
export declare function menuAlign(toolbar: boolean, triggerCenter: number, boundsLeft: number, boundsRight: number, rtl?: boolean): 'start' | 'center' | 'end';
//# sourceMappingURL=morph-model.d.ts.map
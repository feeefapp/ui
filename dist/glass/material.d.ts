/**
 * The glass material: how much it blurs, saturates and veils what is behind it, how its rim
 * catches the light and how far its shadow falls. Our own model, fitted to measurements of
 * rendered Liquid Glass (ui/research/liquid-glass/FINDINGS.md, data/model.json); colours live in
 * the theme tokens (`--lab-glass-*`), sizes and laws here. Pure, so the Flutter twin
 * (`glass/material.dart`) shares the numbers.
 *
 * Glass comes in two sizes: control-sized glass (shorter side up to `GLASS_SMALL_SIDE`) is denser
 * and lets more colour through; larger panels are more transparent.
 */
/** Glass whose shorter side is at most this (px) uses the small, denser material. */
export declare const GLASS_SMALL_SIDE = 72;
export type GlassSize = 'small' | 'large';
export declare function glassSize(side: number): GlassSize;
/** Backdrop blur (standard deviation, px): this much up to 64 px, growing to `max` on panels. */
export declare const GLASS_BLUR: {
    readonly min: 2.9;
    readonly max: 5.2;
    readonly from: 64;
    readonly slope: 0.025;
};
/** Blur (px, a CSS `blur()` length = standard deviation) for glass whose shorter side is `side` px. */
export declare function glassBlur(side: number): number;
/**
 * Clear glass softens what it covers even when the theme's backdrop blur is off (σ 1.6 px,
 * LIGHT-EDGES.md): that is part of why it reads as a surface over detailed content.
 */
export declare const GLASS_CLEAR_BLUR = 1.6;
/**
 * The blur (std dev, px) of glass at `tint` whose shorter side is `side` px: clear glass's 1.6 px
 * mixed with the regular blur (`glassBlur`, or none when ThemeConfig `glassBlur` is off).
 */
export declare function glassBlurAt(side: number, tint: number, blurOn: boolean): number;
/**
 * Saturation applied to the backdrop under the regular veil, so that the share of its colour that
 * reaches the eye, `(1 - veil) · gain · saturate`, is iOS 27's: 0.52 in light, 0.99 in dark
 * (Apple's Figma kit, research/liquid-glass/FIGMA-27.md). iOS 27 shows no size dependence (bars,
 * bubbles and 300 pt panels agree within 4 levels), so both sizes carry the same values.
 */
export declare const GLASS_SATURATE: {
    readonly light: {
        readonly small: 1.177;
        readonly large: 1.177;
    };
    readonly dark: {
        readonly small: 1.207;
        readonly large: 1.207;
    };
};
/**
 * Share of the theme surface laid over the backdrop by regular glass (`--lab-glass-fill*`): iOS 27
 * regular glass is `0.443 · x + 0.514` in light and `0.82 · x + 0.094` in dark over grey backdrops;
 * with the surface colour as the veil, that is a 52 % veil plus a slight dimming (light) and, in
 * dark (whose Figma veil is a light grey, not the dark surface), a 5 % veil over a lifted, dimmed
 * backdrop that never clips (`GLASS_REGULAR_LIFT`).
 */
export declare const GLASS_VEIL: {
    readonly light: {
        readonly small: 0.52;
        readonly large: 0.52;
    };
    readonly dark: {
        readonly small: 0.05;
        readonly large: 0.05;
    };
};
/** Regular glass's own `gain · backdrop + offset` under its veil (iOS 27, see GLASS_VEIL). */
export declare const GLASS_REGULAR_LIFT: {
    readonly light: {
        readonly gain: 0.92;
        readonly offset: 0;
    };
    readonly dark: {
        readonly gain: 0.863;
        readonly offset: 0.095;
    };
};
/**
 * Rim light, the twin of iOS's (research/liquid-glass/LIGHT-EDGES.md): a layer of white laid over the
 * material at the inner edge. Its alpha at depth `d` (px inward from the outline) and angle `a`
 * between the edge normal and the light axis (lit at both ends of the axis) is
 * `(w0 + w1 · |cos a|^p) · max(0, 1 - (d / width)³)`: flat over the outer ~⅔ px, gone by `width`,
 * nothing outside the outline. Clear (tint 0) and regular (tint 1) are the measured ends; the tint
 * mixes every parameter linearly. In dark appearance clear glass adds light that scales with the
 * backdrop instead (`GLASS_EDGE.add`), so its white layer stays faint.
 */
export interface GlassRim {
    w0: number;
    w1: number;
    p: number;
    width: number;
}
export declare const GLASS_RIM: Record<'light' | 'dark', {
    clear: GlassRim;
    regular: GlassRim;
}>;
/** The widest rim (px) at any tint: how deep the rim's samples must reach. */
export declare const GLASS_RIM_MAX_WIDTH = 1.2;
/** The rim at one tint and colour scheme. */
export declare function glassRim(tint: number, scheme: 'light' | 'dark'): GlassRim;
/**
 * Rim alpha at `depth` px inside the outline, where `cosine` is the cosine of the angle between the
 * edge normal and the light axis (its sign does not matter: both ends are lit). 0 outside.
 */
export declare function rimLayer(depth: number, cosine: number, rim: GlassRim): number;
/**
 * The edge of the material (LIGHT-EDGES.md §4), applied to the bent backdrop before the veil:
 * `out = x + (thin + add.gain) · x · E + (add.base - thin · surface) · E`, with the edge mask
 * `E = mask(depth, cos a)`. `thin` gives part of the veil back to the backdrop over the outer
 * pixel (regular glass lets more of what is behind it through at its edge); `add` is clear glass's
 * dark-appearance rim, a light that scales with the backdrop.
 * - `mask`: `max(0, 1 - (d / width)³) · (floor + (1 - floor) · |cos a|)`.
 * - `thin` (share of the veil given back at the edge, × tint): light 0.35, dark 0.3.
 * - `add` (dark appearance, × (1 - tint)): `0.106 + 0.31 · x`.
 */
export declare const GLASS_EDGE: {
    readonly mask: {
        readonly width: 1;
        readonly floor: 0.2;
    };
    readonly thin: {
        readonly light: 0.35;
        readonly dark: 0.3;
    };
    readonly add: {
        readonly base: 0.106;
        readonly gain: 0.31;
    };
};
/** The edge mask at `depth` px inside the outline (0 outside), for `cosine` against the light axis. */
export declare function edgeMask(depth: number, cosine: number): number;
/**
 * The edge terms for one material, as the coefficients of `x + k1 · x · E + k3 · E`, where
 * `surface` is the grey level of the veil's colour (0–1). The veil `material.veil` is laid over
 * the result afterwards, so thinning it by K needs `veil · K / (1 - veil)` here.
 */
export declare function glassEdgeTerms(tint: number, scheme: 'light' | 'dark', material: GlassMaterial, surface: number): {
    k1: number;
    k3: number;
};
/**
 * Shadow under every glass, clear included (iOS 27's Figma kit: y 8, blur 15 = std dev 7.5):
 * black at `--lab-glass-shadow-alpha` (2 % light, 4 % dark), `dy` px down, blurred by `blur`.
 */
export declare const GLASS_SHADOW: {
    readonly dy: 8;
    readonly blur: 7.5;
    readonly alpha: {
        readonly light: 0.02;
        readonly dark: 0.04;
    };
};
/**
 * The dark hairline iOS 27 draws outside every glass shape, in light and dark (FIGMA-27.md): a
 * ring `ring.width` px wide all round, plus two slivers where the shape, moved `sliver.shift` px
 * left and right and shrunk by `sliver.inset` px, reaches past its own outline (strongest at the
 * left and right, up to 0.5 px). Both darken the backdrop by their strength (plus-darker in iOS;
 * the web paints black at that alpha, Flutter subtracts it). Strengths by colour scheme for clear (tint 0) and regular (tint 1) glass,
 * mixed by the tint. It is the contrast cue that keeps glass readable on white, so it stays with
 * reduced transparency and more contrast.
 */
export declare const GLASS_HAIRLINE: {
    readonly ring: {
        readonly width: 0.5;
    };
    readonly sliver: {
        readonly shift: 1.25;
        readonly inset: 0.75;
    };
    readonly strength: {
        readonly light: {
            readonly clear: {
                readonly ring: 0.2;
                readonly sliver: 0.184;
            };
            readonly regular: {
                readonly ring: 0.09;
                readonly sliver: 0.184;
            };
        };
        readonly dark: {
            readonly clear: {
                readonly ring: 0.349;
                readonly sliver: 0.349;
            };
            readonly regular: {
                readonly ring: 0.349;
                readonly sliver: 0.349;
            };
        };
    };
};
/** The hairline's ring and sliver strengths (0–1 subtracted) at one tint and colour scheme. */
export declare function glassHairline(tint: number, scheme: 'light' | 'dark'): {
    ring: number;
    sliver: number;
};
/**
 * Measured clear glass (FINDINGS §3, and iOS 27's Figma kit): no veil, full colour, and a slight
 * brightness lift on what is behind it, `out = gain · backdrop + offset` in sRGB.
 */
export declare const GLASS_CLEAR: {
    readonly gain: 1.03;
    readonly offset: 0.076;
};
/**
 * The tint (ThemeConfig `glassTint`, 0 clear … 1 tinted) an app gets by default: the midpoint, a
 * light veil (26 % light, 2.5 % dark), like iOS 27's default slider position. Flutter's `glassTintDefault` matches.
 */
export declare const GLASS_TINT_DEFAULT = 0.5;
/**
 * The least tint of glass bars floating over scrolling content (a ScrollArea's app bar and dock,
 * a TabView's tab bar): their labels sit on moving content, so the glass stays this veiled even
 * when the theme's tint is clearer (GlassBar). Flutter's `glassBarTint` matches.
 */
export declare const GLASS_BAR_TINT = 0.85;
/** A tint clamped to 0–1; anything that is not a finite number is the default. */
export declare function clampGlassTint(tint: unknown): number;
/**
 * The material at one tint, for one colour scheme and glass size. Mixed in sRGB over the backdrop:
 * `out = veil · surface + (1 - veil) · (gain · saturate(backdrop) + offset)`.
 */
export interface GlassMaterial {
    /** Share of the theme surface laid over the backdrop (`--lab-glass-fill*`). */
    veil: number;
    /** Saturation of the backdrop under the veil (`--lab-glass-saturate*`). */
    saturate: number;
    /** The backdrop's `gain · backdrop + offset` under the veil (clear lift … regular lift). */
    gain: number;
    offset: number;
}
/**
 * The tint curve. Clear (0) and regular (1) are the measured materials (iOS 27); between them every
 * parameter follows the tint in a straight line, except saturation: what stays linear is
 * `(1 - veil) · saturate`, which is 1 for clear glass and 0.565 (light) / 1.147 (dark) for regular
 * glass, so saturation is derived from it and the veil. At the default 0.5 the veil is 26 % (light)
 * / 2.5 % (dark) and the lift is halfway between clear and regular. `glass/material.dart` and the
 * `--lab-glass-*` formulas in system.css and glass.css follow the same curve.
 */
export declare function glassMaterial(tint: number, scheme: 'light' | 'dark', size: GlassSize): GlassMaterial;
/**
 * The lift `gain · x + offset` as CSS filter functions, `contrast(c) brightness(b)` (applied in
 * that order: contrast maps x to `c · x + (1 - c) / 2`, brightness multiplies by b).
 */
export declare function liftFilter(gain: number, offset: number): {
    contrast: number;
    brightness: number;
};
/**
 * The material of a control lens (pill: segmented control, tab bar; thumb: slider, switch), from
 * held iOS 26.2 controls over flat white, grey and black backdrops (LENS-MEASURED.md §3). Not the
 * container material: lenses never blur or lift the backdrop. Over it, in this order:
 * - `veil`: white laid at this alpha (the thumb's faint frost; the pill has none).
 * - `shade`: black at `top` alpha along the top edge fading to `middle` by half the height and
 *   staying there (the lens is a little darker on top, 0.89 → 0.965 on white).
 * - `rim`: white along the inner edge, by side (`top`, `side`, `bottom`), per colour scheme: `band`
 *   over 1 px and `edge` over its outermost third (iOS's is brightest at the outline and fades in
 *   about 1 px). The pill's is even all round, the thumb's lit at its sides.
 * - `line`: black along a thumb's top edge, `inner` over its inner 1 px and `outer` over 0.5 px
 *   outside it, and `bottom` along its bottom edge: a dark line that shows on light backdrops.
 * - `rimGlow`: white at `alpha` over the rim's outer `width` px, fading out over 2 px more (the held
 *   iOS 26 tab bar's rim reads lit: 0.8 for 2 pt over light, a thin 0.15 over dark).
 * - `bandShade`: black at this alpha over the pill's rim band (its outer 6 px, fading over 1.5 px
 *   more): on the held iOS 26 tab bar the band reads 6 % darker than the page it shows in light, 5 %
 *   in dark.
 * - `shadow`: black at `alpha` under it, `dy` px down, blurred by `blur` (CSS blur radius, px).
 * There is no hairline and no glint: iOS draws neither around control lenses (the rim is even on
 * every side, LENS-MEASURED.md §7).
 */
export declare const LENS_MATERIAL: {
    readonly pill: {
        readonly veil: 0;
        readonly shade: {
            readonly top: 0.03;
            readonly middle: 0;
        };
        readonly rim: {
            readonly light: {
                readonly band: {
                    readonly top: 0.27;
                    readonly side: 0.27;
                    readonly bottom: 0.27;
                };
                readonly edge: {
                    readonly top: 0.45;
                    readonly side: 0.45;
                    readonly bottom: 0.45;
                };
            };
            readonly dark: {
                readonly band: {
                    readonly top: 0.25;
                    readonly side: 0.25;
                    readonly bottom: 0.25;
                };
                readonly edge: {
                    readonly top: 0.35;
                    readonly side: 0.35;
                    readonly bottom: 0.35;
                };
            };
        };
        readonly line: {
            readonly light: {
                readonly inner: 0;
                readonly outer: 0;
                readonly bottom: 0;
            };
            readonly dark: {
                readonly inner: 0;
                readonly outer: 0;
                readonly bottom: 0;
            };
        };
        readonly rimGlow: {
            readonly light: {
                readonly alpha: 0.8;
                readonly width: 2;
            };
            readonly dark: {
                readonly alpha: 0.15;
                readonly width: 1.5;
            };
        };
        readonly bandShade: {
            readonly light: 0.06;
            readonly dark: 0.05;
        };
    };
    readonly thumb: {
        readonly veil: 0.09;
        readonly shade: {
            readonly top: 0.14;
            readonly middle: 0.04;
        };
        readonly rim: {
            readonly light: {
                readonly band: {
                    readonly top: 0;
                    readonly side: 0.25;
                    readonly bottom: 0.08;
                };
                readonly edge: {
                    readonly top: 0;
                    readonly side: 0.3;
                    readonly bottom: 0.1;
                };
            };
            readonly dark: {
                readonly band: {
                    readonly top: 0;
                    readonly side: 0.15;
                    readonly bottom: 0.15;
                };
                readonly edge: {
                    readonly top: 0;
                    readonly side: 0.18;
                    readonly bottom: 0.18;
                };
            };
        };
        readonly line: {
            readonly light: {
                readonly inner: 0.35;
                readonly outer: 0.23;
                readonly bottom: 0;
            };
            readonly dark: {
                readonly inner: 0.24;
                readonly outer: 0.31;
                readonly bottom: 0;
            };
        };
        readonly rimGlow: {
            readonly light: {
                readonly alpha: 0;
                readonly width: 0;
            };
            readonly dark: {
                readonly alpha: 0;
                readonly width: 0;
            };
        };
        readonly bandShade: {
            readonly light: 0;
            readonly dark: 0;
        };
    };
    readonly switch: {
        readonly veil: 0.09;
        readonly shade: {
            readonly top: 0.14;
            readonly middle: 0.04;
        };
        readonly rim: {
            readonly light: {
                readonly band: {
                    readonly top: 0.2;
                    readonly side: 0.2;
                    readonly bottom: 0.3;
                };
                readonly edge: {
                    readonly top: 0.25;
                    readonly side: 0.25;
                    readonly bottom: 0.45;
                };
            };
            readonly dark: {
                readonly band: {
                    readonly top: 0.2;
                    readonly side: 0.2;
                    readonly bottom: 0.3;
                };
                readonly edge: {
                    readonly top: 0.25;
                    readonly side: 0.25;
                    readonly bottom: 0.45;
                };
            };
        };
        readonly line: {
            readonly light: {
                readonly inner: 0.55;
                readonly outer: 0;
                readonly bottom: 0.6;
            };
            readonly dark: {
                readonly inner: 0.5;
                readonly outer: 0;
                readonly bottom: 0.6;
            };
        };
        readonly rimGlow: {
            readonly light: {
                readonly alpha: 0;
                readonly width: 0;
            };
            readonly dark: {
                readonly alpha: 0;
                readonly width: 0;
            };
        };
        readonly bandShade: {
            readonly light: 0;
            readonly dark: 0;
        };
    };
};
/**
 * Where a selection pill's rim light comes from (lens.css `.lab-lens-shine`, Flutter `lensRimLight`):
 * at a rim point whose outward normal points `angle` from the light (`toward`, degrees clockwise
 * from up: 315 = the top left), the rim light shows at `floor + (1 − floor) · |cos angle|^power` of
 * its strength. Read off iOS 26's held tab bar (2026-12-11): full at the top left and bottom right,
 * gone at the bottom left and top right, 0.77 along the straight top and bottom.
 */
export declare const LENS_RIM_LIGHT: {
    readonly toward: 315;
    readonly power: 0.8;
    readonly floor: 0.03;
};
/** How much of the rim light shows where the rim's outward normal points `normal` degrees clockwise
 * from up (`LENS_RIM_LIGHT`). */
export declare function lensRimLight(normal: number): number;
/** The shadow every control lens casts (LENS-MEASURED.md §3): 0.89 on white just under its bottom
 * edge, gone ~12 px below, barely any above. */
export declare const LENS_SHADOW: {
    readonly dy: 6;
    readonly blur: 11;
    readonly alpha: 0.13;
};
/** A `kind` lens's material at `lens` (0 rest … 1 glass): every alpha eased in with it. */
export declare function lensMaterial(kind: 'pill' | 'thumb' | 'switch', lens: number, scheme: 'light' | 'dark'): {
    veil: number;
    shade: {
        top: number;
        middle: number;
    };
    rim: {
        top: number;
        side: number;
        bottom: number;
    };
    rimEdge: {
        top: number;
        side: number;
        bottom: number;
    };
    line: {
        inner: number;
        outer: number;
        bottom: number;
    };
    rimGlow: number;
    rimGlowWidth: 0 | 2 | 1.5;
    bandShade: number;
    shadow: number;
};
/**
 * The container's materials: `regular` is the tint curve above; `menu` is the thick glass menus are
 * made of (they carry text over anything, so content under them never reads as drawn on top of
 * them): regular glass (tint 1, large) veiled at least `GLASS_MENU.veil`, blurred at least
 * `GLASS_MENU.blur` px whatever ThemeConfig `glassBlur` says, and lifted higher off the page by a
 * deeper shadow (`GLASS_MENU.shadow`: `dy` px down, std dev `blur`, the shape shrunk by `inset` px
 * first, black at `alpha`; CSS `0 14px 40px -12px rgb(0 0 0 / 24%)`). The hairline, rim light and
 * lens are the container's as for every glass. The `--lab-menu-*` tokens in menu.css and Flutter's
 * `glassMenuMaterial` match.
 */
export type GlassKind = 'regular' | 'menu';
export declare const GLASS_MENU: {
    readonly veil: 0.88;
    readonly blur: 20;
    readonly shadow: {
        readonly dy: 14;
        readonly blur: 20;
        readonly inset: 12;
        readonly alpha: 0.24;
    };
};
/** The menu material for one colour scheme (see `GLASS_MENU`). */
export declare function glassMenuMaterial(scheme: 'light' | 'dark'): GlassMaterial;
/**
 * How much more than the measured blur glass takes where the browser can't bend the backdrop
 * (Firefox and Safari have no SVG backdrop filters). Liquid glass is a lens plus a light veil:
 * without the lens, clear glass over busy content all but vanishes, so it frosts instead.
 */
export declare const GLASS_FROSTED_BLUR_SCALE = 2;
/**
 * The least share of the surface every glass fill keeps where the browser can't bend the backdrop
 * (or can't blur it at all), as `--lab-glass-floor`: the measured veil (5 % in dark) is made for a
 * lens; without one, glass would stay see-through, so it reads as a mostly opaque frosted surface, veiled like a menu (`GLASS_MENU`).
 */
export declare const GLASS_FLAT_FLOOR = 0.88;
/**
 * The blur (std dev, px) of frosted glass whose shorter side is `side` px, whatever the tint:
 * about 5.8 px on a control, up to 10.4 px on a panel.
 */
export declare function glassFrostedBlur(side: number): number;
/**
 * Backdrop blur (std dev, px) of `kind` glass whose shorter side is `side` px (see `glassBlurAt`).
 * `frosted`: the theme wants refraction this browser can't draw, so the glass frosts
 * (`glassFrostedBlur`) rather than turning into a bare veil.
 */
export declare function glassKindBlur(kind: GlassKind, side: number, tint: number, blurOn: boolean, frosted?: boolean): number;
/**
 * Regular glass in dark appearance as iOS 26.3 draws it (the light tunnel, LENS-MEASURED.md §7:
 * a 48 pt accessory and a 62 pt tab bar over 4-of-16 pt light bars): neutral grey, linear,
 * `out = transmission · Y + emission` with no lift curve, the same for both sizes.
 */
export declare const GLASS_DARK_REGULAR: {
    readonly transmission: 0.42;
    readonly emission: 0.072;
};
/** Untinted face of liquid_glass_renderer 1.0.0-dev.2. Feeef's slider passes
 * through clear, regular, and fully tinted regular at 0, 0.5 and 1. In dark appearance regular
 * and tinted are iOS's measured regular glass (`GLASS_DARK_REGULAR`). */
export declare function liquidFace(tint: number, dark: boolean): {
    transmission: number;
    lift: number;
    chroma: number;
    red: number;
    green: number;
    blue: number;
};
/** Base face matrix. The reference adds transmission * lift * Y * (1-Y) in the shader. */
export declare function liquidFaceMatrix(face: ReturnType<typeof liquidFace>): number[];
/**
 * iOS 26.3's frost is no single Gaussian: a sharp core under a wide blur (the light tunnel,
 * LENS-MEASURED.md §7: bars keep a flat top and fade in long tails). `wide` is its standard
 * deviation (px) on glass up to 63 px (panels grow it, `liquidFrost`); `core` of it is mixed in
 * at `share` (σ `core · wide`). The same at every tint from regular up, light and dark alike.
 */
export declare const LIQUID_FROST: {
    readonly wide: 3.1;
    readonly core: 0.155;
    readonly share: 0.2;
};
/** Frost (the wide blur's std dev, px) for glass whose shorter side is `side` px: none when clear,
 * `LIQUID_FROST.wide` from regular up, growing on panels; never under the Impeller downsample floor
 * at the device scale. */
export declare function liquidFrost(side: number, tint: number, dpr: number): number;
/** Integrated coverage of the reference's 0.75 px exterior border in the
 * kit's half-pixel ring and side bands. A dark regular face has bare poles. */
export declare function liquidHairline(tint: number, dark: boolean): {
    ring: number;
    sliver: number;
};
//# sourceMappingURL=material.d.ts.map
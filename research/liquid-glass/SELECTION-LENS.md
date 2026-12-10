# The selection lens (segmented control, tab bar)

How the held/dragged selection pill bends light, in both kits, since v0.21.4 (2026-12-08). Read this
before touching the lens, `selection-track.tsx` / `selection_track.dart`, or anything in
`glass/refraction*`, `glass/lens-layer.ts`, `glass_refraction.frag` or `lens_content_warp.frag`.

**Source of truth: [liquid_glass_widgets](https://github.com/sdegenaar/liquid_glass_widgets)**
(MIT, Sebastian Degenaar; `licenses/liquid_glass_widgets.txt` in both kits). Its authors read the
optics from UIKit's `_UILiquidLensView` on a natively held `UITabBar` / `UISegmentedControl`. We
port their model and follow their code's shape, even in React. Don't re-derive it from screenshots
and don't add compatibility layers. The older measured pill lip and `LENS_CRISP` (LENS-MEASURED §6,
§7) were deleted for this reason: the owner judged them wrong next to iOS. Thumbs and switches still
use the measured profiles (LENS-MEASURED §2).

## The model

Every length is in logical px (CSS px = Flutter logical px; their shaders multiply by dpr). `d` is
the depth in from the lens's rim. `t = clamp(1 − d / bevel, 0, 1)`. `n` is the outward rim normal
mixed `ovalization` (0.5) toward the inscribed ellipse's normal.

| Warp | What it bends | Shift | Profile |
|---|---|---|---|
| Backdrop | the bar and the page behind the lens | `+9 · profile` along `n` (outward), over a 36 px bevel; samples clamped 1 px inside the capsule | `1 − √(1 − t²)` |
| Content | the options' selected-colour copy only | `−17.5 · profile` (inward), over an 11.2 px bevel; clear over the outer 0.65 → 2 px | `(1.0198039 − √(1.04 − t²)) / 0.8198039` |

**Split.** Applied after each warp. `amount = aberration · (1 − d / band)` along
`dir = normalize(rel.y, rel.x)`, where `rel` is the offset from the centre over the half size.
- Tab: 2.7 px over a 14 px band. Segmented: 1.7 over 8.8.
- Five taps at `st ∈ {−1, −0.5, 0, 0.5, 1}`, each `amount · st · step` apart. The step is 0.65 for
  the backdrop and 0.85 for the content.
- Channel weights: `max(0, 1 − |st − end| / 1.2)`, normalised by R 1.75, G 2.5, B 1.75
  (`LENS_SPECTRUM` / `lensSpectrum`).
- On a **light** lens the content fills the channels its taps miss with the lens colour `#f5f5f7`:
  `premultiplied + (most − coverage) · colour`, alpha = `most`. A dark lens (`#2a2a2c`) fills
  nothing and keeps the split translucent.

**Lift.** Both displacements and both splits scale with the lift (0 rest … 1 held).

**Not ported, on purpose:** UIKit draws tab items at 1.16×. The owner wants items unzoomed.

## Size and edge (since v0.21.14)

- **Lift.** A constant 12 px across and 8 px along (`LENS_PILL_LIFT`, LGW's iOS 27
  `indicatorExpansion`): a 54 pt tab pill becomes 70 pt, 4 pt past its 62 pt bar, as the held iOS
  tab bar (70.5 pt). The iOS 26.2 tunnel fit (`0.09 h + 5.3`, 74 pt) read too tall by eye. The ends
  stay true half-circles: the held reference fits a capsule to 0.01 of its height.
- **Edge.** The backdrop pulls 12 px (UIKit 9) and its field is smoothed (σ 4 px,
  `LENS_BACKDROP_SMOOTH`; Flutter `pillSmooth`, 13 taps), then clamped inside again. The page
  pulled into the rim band now curves out into the corners instead of stopping in a step.
- **Depth.** The rim band is blurred (1.6 px at the rim, sharp by 12 px in: `LENS_BAND_SOFT`,
  Flutter `pillBandBlur`) and a white glow runs inside the edge (`inset 0 0 9px 1px` at
  `--lab-lens-glow`, 0.7 light / 0.12 dark; Flutter `_LensPainter`), as the held iOS lens reads
  milky and rounded, not cut glass.

## Motion (since v0.21.13)

- **Travel lift.** The lens shows while the pill is held *or travelling* (LGW's
  `_isDown || isMoving`: more than 0.05 of the track from its target). A tap on another option
  lifts the glass out of the pill, carries it over and sets it down; a release far from its option
  stays glass until it lands.
- **Jelly.** Ported from LGW's `indicator_jelly.dart` (measured from UIKit): the travel stretch
  (leading edge pulled ahead, the pill thinning), the landing squish (a slower, bouncier trailing
  edge overshoots, the pill narrows and bulges, the leading edge pinned at the track's ends) and the
  drag oscillator (stretch while speeding up, squish and bulge while slowing or turning). Web
  `primitives/indicator-jelly.ts` (`JellyDriver`), Flutter `lib/primitives/indicator_jelly.dart`;
  tests `tests/indicator-jelly.test.ts`, `test/indicator_jelly_test.dart`. Positions are in cells
  (the options' mean width), so unequal segments work. It replaces the old velocity stretch.
- **Lift everywhere.** Liquid glass lifts out of the pill in every browser, bent or not.

## Paint order (the part that is easy to get wrong)

From bottom to top:

1. The track and the pill.
2. The lens body (veil, shade, shadow).
3. The lens glass: the backdrop warp and the rim light.
4. **The options.** They lie *over* the glass while it shows:
   - Web: `.lab-segmented[data-lens]` raises them to `z-index: 3`.
   - Flutter: `LensPart.glass` sits before the row in the `Stack`.
5. Inside each option:
   - The plain content is clipped *out* of the lens (an evenodd hole).
   - The selected ink is clipped *to* the lens and bent by the content warp.

If the glass sits above the options, its backdrop filter bends (and on the web, smooths) the ink a
second time, and labels go soft. If the plain content isn't holed, a second, unbent label shows
under the ink. At rest (no lens) the ink is cut to the pill as before.

## Where it lives

| | Web (`src/`) | Flutter (`flutter/`) |
|---|---|---|
| Constants, profiles | `glass/refraction.ts` `LENS_OPTICS`, `LENS_SPECTRUM`, `LENS_SPECTRUM_STEP`, `lensBackdropProfile`, `lensContentProfile` | `lib/glass/refraction.dart` `LensOptics.tab/.segmented`, `lensSpectrum`, same profile functions |
| Backdrop warp | `glass/lens-layer.ts` `GlassLensLayer` (pass `optics` for `'pill'`): SVG backdrop filter built from `lensWarpMaps(...).backdrop/.spectrum` | `shaders/glass_refraction.frag` `pillLens` (uniforms `uPillLens`, `uPillSplit`), set by `GlassRefraction(optics:)` via `GlassLens(optics:)` |
| Content warp | `glass/lens-layer.ts` `LensContentWarp`, one per option, applied as CSS `filter` on `.lab-segmented-ink` | `shaders/lens_content_warp.frag` + `lib/glass/lens_content_warp.dart`, pushed as an `ImageFilterLayer` by `_RenderInkOverlay` |
| Wiring | `primitives/selection-track.tsx` `paint()`: `--lab-segmented-clip` (ink) / `--lab-segmented-hole` (plain) as `path()`, `--lab-segmented-warp` | `lib/primitives/selection_track.dart` `_InkClip.lens()`, `_RenderInkOverlay.paint` |
| Tests | `tests/lens.test.ts` (profiles, maps), fixture `flutter/tool/lens_fixture.ts` | `test/lens_model_test.dart` (fixture parity), `test/glass_shader_test.dart` (shader runs the profile) |

The tab bar uses `tab` optics and the segmented control uses `segmented`, chosen by
`semantics === 'tab'`.

## Platform traps (each one cost a debugging round)

- **Chromium's `feDisplacementMap` samples the nearest pixel.** Their shaders sample bilinearly.
  Unsmoothed, a compressed rim shows one-pixel stairs and the five taps as separate blocks of
  colour; the owner called it "sharp, wrong" next to "smooth like liquid". So the web smooths:
  - The backdrop result gets a `LENS_SMOOTH` (0.4 px) blur.
  - The content is smoothed only where it folds (the content map's blue channel =
    `min(1, 4 · profile)`), so labels stay sharp.
- **SVG `arithmetic` sums premultiplied colour.** Keep each tap's alpha at 1 in its weighting
  `feColorMatrix`. Weighting alpha too (for example by the mean weight) darkens the whole lens about
  5×.
- **`feMerge` gives the union of alphas, not the max.** The light-lens fill needs `most`, or every
  anti-aliased edge gets a light halo. `mostCovered()` computes the max: alpha becomes an opaque
  grey, then `feBlend mode="lighten"` takes the max, then grey goes back to alpha.
- **The fill without negative alpha.** Lay each tap over the lens colour
  (`split + (1 − coverage)·colour`, opaque), then subtract the colour `out` the covered area
  (`(1 − most)·colour`). This gives exactly their formula, including alpha = `most`.
- **Filter regions.** The content filter uses `filterUnits`/`primitiveUnits="userSpaceOnUse"`, with
  the lens rect in the ink element's *pre-transform* px, minus the ink's sub-pixel shift. It may
  reach past the element; CSS applies `filter` before `clip-path`, so clip to the lens afterwards.
- **Flutter `ImageFilter.shader`.** The filtered texture must cover exactly the lens box. Clip to it
  and paint a `0x01000000` fill, or sparse content shrinks the texture and the shader's coordinates
  drift. The shader masks to the lens itself. Impeller only (`GlassRefraction.supported`); elsewhere
  the ink is only clipped.
- **Shader assets in package tests** load by their unprefixed path. Set
  `GlassRefraction.debugProgram` *and* `LensContentWarp.debugProgram` (see
  `test/dev/tab_lens_screenshots_test.dart`).
- **Firefox and Safari don't bend the backdrop.** `supportsRefraction` is false there. The lens
  still lifts and travels; `data-lens-flat` (`lens.css`; Flutter `_LensPainter.flat` off Impeller)
  paints the rim's depth as light instead. Firefox still bends the ink (`lensWarpsContent`: an SVG
  filter on an element). WebKit scrambles those displacement maps, so Safari's ink stays unbent.
  Film with Playwright WebKit and puppeteer Firefox, not only Chrome.

## Changing it

- Tune numbers in one place per kit (`LENS_OPTICS` / `LensOptics`). The Flutter shader takes them as
  uniforms; the web regenerates maps (cached by size and optics).
- After any change to constants, regenerate the parity fixture:
  `npx tsx flutter/tool/generate_lens_fixture.ts` (from `ui/`).
- Keep the web and Flutter in step. A change to one kit's look without the other's is a bug (see
  `AGENTS.md`).

## Checking it

Look at it yourself before reporting. The owner judges this by eye, against iOS.

1. **Web.** Start launch config `lg-compare`, then run
   `node research/liquid-glass/tools/lens_held.mjs <out>`. It writes light/dark, tab/segment,
   held/drag stills. Crop the rim, upscale 4× with nearest-neighbour, and check three things: no
   pixel stairs, labels crisp, no halo around glyphs.
   Reference: `reference/lens-tabbar-web-dark-drag-lgw.png`. iOS:
   `reference/lens-tabbar-ios-{light,dark}-held.png`.
2. **Flutter.** Run
   `flutter test --enable-impeller test/dev/tab_lens_screenshots_test.dart --dart-define=TAB_LENS_SHOTS=true`.
   It writes to `flutter/build/tab-lens-preview/`. Labels render as Ahem boxes, so judge the fold and
   split at the rim, not the glyphs.
3. **Tests.** Run `npm test` (web) and
   `flutter test --enable-impeller test/lens_model_test.dart test/glass_shader_test.dart`.

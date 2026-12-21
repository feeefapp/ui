# Glass and corners

How the kit's glass works and what must stay true when you change it. Design rules (where glass
belongs) are in [DESIGN.md](../../DESIGN.md). Research and measurements are in `research/liquid-glass/`.

## Corners

Corners are clamped continuous corners: one pure rule, `cornerSmoothing(radius, width, height)`
(`brand/geometry.ts`, Dart twin `brand/geometry.dart`, vectors `flutter/test/fixtures/corners.json`
from `flutter/tool/generate_corners_fixture.ts`): full superellipse(1.5) smoothing up to 0.75 of
half the shorter side, a smoothstep to none (a circular arc) at it, so circles and capsules are
round. Everything drawn in code (foSuperellipsePath, glass SDF/paths/refraction, menus, Flutter
superellipsePath and its callers) applies it per corner; never pass a fixed exponent to get the old
squared capsule. CSS uses native corner-shape: superellipse(1.5) for ordinary radii and the capsule
tokens above for capsules; unsupported browsers use rounded corners, shrunk by the fit only where
smoothed (`cssCornerRadius` / `trueCornerRadius` in `corner-fit.ts`). The shared SVG engine is opt-in
through Provider enableCornerFallback.
Never clip interactive hosts or fork this geometry.

## Material and containers

Liquid glass uses the kit's clamped continuous corners by default (`cornerShape` 'superellipse':
bubbles and capsules come out round; 'round' forces circular corners at every radius), the rounded regular bevel and 1.2px directional glint from liquid_glass_renderer 1.0.0-dev.2. Keep these defaults shared by
GlassContainer and GlassScene so GlassScope consumers inherit them. Theme tint/blur and
member CSS radii remain configurable.
Liquid glass (`src/glass`): `GlassContainer` paints ONE material for every GlassGroup, ToolbarGroup
and Dock inside it: a backdrop clipped to the blended outline plus an SVG edge, pointer-following
rim light and masked shadow. Bubbles keep layout, focus and semantics; the container springs their
glass (`SPRINGS.snappy`) and plans splits and merges where bubbles stand, births in place and deaths with their element (glass never travels to or from another bubble) in
`transitions.ts`. Geometry (`geometry.ts`: superellipse SDF, smooth union with k = spacing, marching
squares) and light (`light.ts`) are pure and tested in `tests/glass.test.ts`; keep them pure, they
are the contract the Flutter twin ports. Bubbles that animate their own size pass
`glassMotion="follow"`. Content that animates its own size inside a bubble (a segmented control folding
into its menu) sets `data-glass-follow` (Flutter: `GlassMember.of(context)?.followLayoutFor(…)`) while
it moves, so every bubble of that container follows its layout instead of springing after it. A
window resize that only moves the bubbles (same bubbles, same sizes: `glassWindowResized`) follows the
layout too; a bubble remounted at its own size carries its glass on. While its glass is smaller than
its content, the content shows only inside it (`glassContentClip`): new content is revealed by its
growing glass, never faded in. Never restart a spring or set `inert` on a resize: an inert bubble
loses its glass (ToolbarSearch once did, so every resize step made the row vanish). A bubble
born out of a neighbour keeps springing out of it even while its element animates (`growing`). Hide bubbles with `inert`/removal, never with opacity, filter, mask or
clip-path on a container or its ancestors (they cut the backdrop). Glass is clipped like content: a bubble inside a clipping ancestor below its container (overflow,
clip-path, contain: paint; Flutter: any render object's `describeApproximatePaintClip`, e.g. a scroll
view or ClipRect) paints only inside it, cut straight at the edge (`clippedGlassPaths`), and only
bubbles sharing a clip merge; a scroll there moves the glass exactly. One container per floating row;
never nest containers or put one inside a bubble.

Kit rows (ScaffoldAppBar, ScaffoldTopBar, Toolbar, Dock host, ToolbarSearch) are GlassScopes:
a container unless one encloses them. Wrap any other row of bubbles in GlassScope so they share
one material. Floating surfaces (dialogs, sheets, menu rows, popover content, the scaffold's
floating layer) wrap their content in `GlassLayer` (both kits): a portal or overlay inherits the
opener's context but paints elsewhere, and glass in a menu must never join the menu's own glass.
A GlassGroup with no container around it is the only bubble of its own container
(web `GlassContainer solo`, Flutter wraps itself), so every bubble paints the same glass; there is
no standalone glass look (Flutter's `GlassSurface` is gone). Containers draw their first frame
before the browser paints, so a bubble never shows its CSS fallback while JavaScript runs.
Bubbles leave the glass when they or an ancestor are `inert`, `hidden` or `data-glass-hidden`
(use it for a bubble that fades out but stays mounted).
The regular liquid face, bevel and glint follow liquid_glass_renderer 1.0.0-dev.2. Fallback materials, the legacy refraction profiles and the merge width follow our fit to measured Liquid Glass (`research/liquid-glass/FINDINGS.md`, `data/model.json`); change
them there first and keep `material.ts`/`refraction.ts`/`geometry.ts`, their Dart twins,
`shaders/glass_refraction.frag` and the tokens in step.
ThemeConfig `glass` (liquid/still/solid), `glassTint` (0 clear … 1 tinted, `--lab-glass-tint`),
`glassBlur` and `glassRefraction` (`data-lab-glass-blur|refraction` on/off) are read live from
`<html>`; the tint curve is `glassMaterial()` (material.ts / material.dart) and the
`--lab-glass-*` calc() formulas in system.css + glass.css (tests/glass-tint.test.ts checks the
anchors); refraction (glass/refraction.ts, pure) stays active during motion in Chromium and with Firefox live sources. Reuse maps for translation/material changes; never clear optics on spring frames or defer them until rest.

## Measuring and following

The glass scene measures in the container's own pixels (`hostFrame`), so scaled ancestors (demo
frames, receding sheets) stay exact; bubbles moved by a running transform/transition/WAAPI animation
(on them or an ancestor below the container) are followed every frame; departed glass is removed
within 900 ms even when frames are paused; dispose clears every painted piece. Glass measured
before its container was ever rendered (a closed dialog, a hidden panel) appears in place when it
first shows. Inside an element marked `data-glass-instant` (Flutter: `GlassInstant`) glass takes
every layout change at once (no births, deaths or springs): presentation surfaces set it while they
enter and leave, so their glass rides the surface and leaves with it. Members with non-finite or
absurd sizes (over `GLASS_MAX_SIDE` or `GLASS_MAX_SPAN` × container/viewport) are not glass, and
the rest are clamped (`glassMemberRect`, `member-bounds.ts` / `member_bounds.dart`) before any
path, map or image is built.

## Border and rim

Web and Flutter glass retain one theme-aware 1px inside border on the shared silhouette,
beneath the original directional rim in liquid and transparent modes (solid keeps the border).
The rim fades from its lit end through low light to clear, then a faint opposite edge; use the
same five gradient stops on web and Flutter, never a uniform or symmetric normal-based ring.
The border remains when highlights are disabled; high-contrast surfaces use ink. Never add per-member borders or a
second inset contour on toolbar bubbles. Exterior hairlines and reflections remain material effects.
The native refraction shader and painted clip must share the clamped continuous-corner
distance, including its fade to circular capsules, so the material has one silhouette.

Flutter ToolbarGroup opts into a single reflective rim at every width and orientation.
A wide label in a vertical rail must not add the exterior panel hairline; the shared
GlassGroup singleRim flag follows that member through merges and motion.

## Tint, refraction and Firefox

Glass defaults to tint 0.5 (a light veil) on web and Flutter alike (`GLASS_TINT_DEFAULT`,
`glassTintDefault`). Firefox bends only glass given an explicit backdropSource: a separate,
non-scrolling background layer (a scroller is refused: Firefox scrolls it on the compositor,
so an element-image copy trails it). Keep source ancestry guards and
reduced-transparency/contrast handling when changing Firefox refraction.
Merged paint bounds include smooth-union growth and an antialias fringe. Keep rim canvases at
their exact sampling scale through fractional sizes. Firefox clips the live outline independently
from its predecoded map; bound pending work and release Blob URLs on eviction/disposal. Never
apply a stale map alpha as a second Firefox silhouette. Undo the last written content press scale
when measuring layout, and clear it when a member leaves.

## Cost of Flutter glass

Flutter glass stays cheap by contract (`flutter/lib/glass`, tested in `test/glass_test.dart` and
`test/glass_widgets_test.dart`; timings in `test/dev/glass_bench_test.dart --dart-define=bench=true`):
a container's outlines are rebuilt at most once per frame (`_GlassScene.paths` is lazy; springs,
presses and measures only mark it stale, and compare to a tenth of a pixel), a cluster walks its
contour once (`clusterOutline`: a lone shape is its exact superellipse polygon, a blend the marching
squares loops) and its rim light and hairline sample those polygons (`loopNormals`,
`hairlineBandsOfLoops`) rather than walking the field or the path again; the pointer light is kept to
2° steps and notifies a separate `light` listenable, so a mouse far from the glass repaints it only
when the rim can show the turn and never reclips its backdrops; every bubble's content paints in its
own layer under the glass transform (dropped while the bubble is out of the glass, so an offstage
bubble never paints), and `superellipsePath`/`superellipsePoints`/`outlineBand` are cached per
geometry and shared, so never mutate a path they return. The hairline is painted by the glass
painter as black at its strength (as the web does), never as a backdrop filter: a cluster has one
backdrop pass, the material's. Still shadows (buttons, pills, thumbs, fields, tooltips, alerts,
sheets) go through `paintStill` (`theme/raster.dart`), rendered once per geometry at the device
pixel ratio and drawn as an image: Impeller keeps no raster cache, so a `MaskFilter.blur` drawn
live is a Gaussian pass on every frame. Any new blurred shadow at rest uses it; a shadow that
changes shape every frame (a lens, a transition) stays live. Keep these when touching the scene.

## Selection lens

SegmentedControl and TabView's tab bar are one engine, the internal selection track
(`primitives/selection-track.tsx`, Flutter `selection_track.dart`): pill, lens, drag, overflow (scroll,
or fold into a radio menu: `overflow="menu"`, fitted per row with the row's other foldable controls by
`actions/fit-row.ts` + the pure `computeFitRow` in `actions/layout.ts`; Flutter folds by its own
constraints), keyboard and badges live there, parameterised by semantics (radio | tab), layout and sizes. Extend
it for a new selection control; never fork its selection code. Its lens (`'pill'`) is UIKit's,
ported from liquid_glass_widgets (MIT) in both kits: read `research/liquid-glass/SELECTION-LENS.md`
before touching it (the model, paint order, Chromium/Flutter traps, how to check it). In short: the
glass (backdrop warp, rim light) lies under the options while it shows; each option's plain content
is holed out of the lens and its selected ink is clipped to the lens and bent by the content warp
(`LensContentWarp`), both split through the five-tap spectrum. Numbers live only in `LENS_OPTICS` /
`LensOptics` (tab vs segmented); items never zoom. Port from liquid_glass_widgets' code, in its style,
rather than re-measuring or adding compatibility layers.

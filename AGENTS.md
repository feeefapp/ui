# @feeef.dev/ui changes

This repo is the single source of the Feeef UI kit. Apps (Lab, Cloud console, …) install it
from git; never copy kit files into an app or fork them there. App-specific chrome and features
live in the app and compose these pieces.

Workflow: edit `src/`, add or update tests in `tests/` for pure logic, run `npm run check`,
then `npm run release -- <patch|minor|major>` and bump consumers. The docs live in this repo
(`docs/`, `npm run docs`; authoring contract `docs/README.md`): update the component's docs page
and its examples when a public primitive changes, and JSDoc every public prop (the API tables are
generated from it). `DESIGN.md` ships with the package and is the short form of the docs'
Guidelines; keep it in sync when a principle or decision rule changes.

Theming is configuration, not code: apps pass `ThemeConfig` (palette, density, radius;
README "Theme config") and the kit CSS reads the resulting tokens. Never hard-code a color,
control height/padding or radius in kit CSS: use `--lab-*` color tokens, the density size
tokens, and `var(--lab-radius-*)` or `calc(Npx * var(--lab-corner-scale, 1))` (never the raw `--lab-radius-scale`: `--lab-corner-scale` also carries the corner fit that keeps circle-only browsers looking like the superellipse). A capsule (radius = half its own height) uses `--lab-capsule-scale` and `corner-shape: var(--lab-corner-shape-capsule)` instead, so it stays a capsule in every browser. Inside an inset surface the gap between its controls never exceeds the inset (tie both to one variable, like `--lab-segmented-inset`).

Keep the kit framework-neutral: no Inertia, Next.js or router imports. Hosts pass locale,
translations, URL and navigation through `Provider` / `Services`. Modules using hooks
start with `'use client'`. Kit strings use the `lab.*` keys in `src/messages.ts` (en/ar/fr);
keep all three locales in sync.

## Shared chrome invariants

- Toolbar icon actions use `appearance="toolbar"`, regular sizing and accessible names. Refresh, Filter, Close, Back and selection share the same geometry; no small icon exceptions.
- Bare `Checkbox` goes directly into `ToolbarGroup`; its shared square footprint equals an icon button. Never compensate for row alignment with a sized wrapper. Labeled choices put the name/count in `label`.
- Ask for a component, not a look. Name the kit piece (`TabView`, `Dock`, `ToolbarGroup`, `Sheet`, `MenuSurface`); a prompt like "make it glassy" ends in hand-made glass. Never write `backdrop-filter`, `BackdropFilter` or a painted rim when a kit component exists. Glass goes on controls and navigation only, never on content and never on other glass (DESIGN.md principle 1); docs examples follow the same rules.
- Default to the glass sidebar and an edge-to-edge main viewport. With `glassSidebar={false}`, independent `PanelHost` surfaces should set `contentSurface="none"`.
- Regressions require shared tests plus browser measurements at desktop/phone, light/dark and RTL. Keep `tests/toolbar-workspace-browser.*` and `DESIGN.md` consistent. Apply consumer fixes across shared and page-specific toolbar entry points, not one screenshot.

The live contract is lab.feeef.org/ui and the Lab README.
Reuse ui.tsx controls, system.css tokens and scaffold.tsx layout/materials.
Lab buttons and fields own native elements; do not inherit generic UI visual classes.
New buttons use explicit variant/controlSize props. Never add class-name inference.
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
Never clip interactive hosts or fork geometry.
Update the /ui live examples and this contract when a public primitive changes.
Run npm run check here and the consuming apps' lint/tests. Preserve browser zoom and reduced-motion,
reduced-transparency, forced-colors and opaque material fallbacks.
Reduced motion is one resolved flag: ThemeConfig `motion` (`data-lab-motion`) made stricter by the OS.
JS reads `prefersReducedMotion()` / `motionOf()` / `useReducedMotion()` / `reducedMotionQuery()`
(physics/motion-value.ts), Flutter `reducedMotionOf(context)` / `motionOf(context)`; never call
`matchMedia('(prefers-reduced-motion…)')` or `MediaQuery.disableAnimations` directly. Under `none`
ambient loops (tickers, rAF, polling) must not run.

Page speed (DESIGN.md "Page speed"): kit images use `Image` (lazy + async decode by default;
`priority` only for the one LCP image), fonts stay WOFF2 `unicode-range` subsets
(`brand/fonts.ts`), no `data:` images over a few KB in kit CSS/JS, and kit animations move
transform/opacity only (no animated `filter`, `box-shadow`, `background-position` on large areas).

Architecture: use Provider as the composition root. Keep primitives in focused
modules behind ui.tsx. Use typed props/callbacks for independent widgets, local
state for local interactions, and context only for inherited/shared dependencies.
Inject platform dependencies through Services; do not access browser storage
or clipboard in leaf widgets. Keep feature orchestration in feature hooks.

Containers and physics (`src/containers`, `src/physics`): navigation stack, sheet, split view and
layout transitions share one physics core (analytic springs with velocity, pan recognizer, momentum
projection, rubber band). Gestures write transform/opacity/clip-path only and track velocity with
event timestamps; layout changes happen once at rest. Pure geometry lives in `*-model.ts` with tests
in `tests/physics.test.ts` and `tests/containers.test.ts`. Never hand-roll a drag or a page
transition in a feature: extend these.

Merchant patterns are normative for new bounded scrolling surfaces: use
ScrollArea to fill the nearest closed/bordered container. Float controls in
its top/bottom slots; reserve measured height + twice the edge gap, never fixed
spacer guesses. Use Dock + ActionsBar for responsive grouped controls.
Keep dock swap keys coarse and action effects injected. Read the Merchant
layout/dock/action/pixel sections in README and update /ui examples with changes.

General form fields use TextField with an integrated floating label (inside or outlined), meaningful
leading icons/affixes and actionable validation feedback; see /ui#controls.
Use RawInput for unpainted bespoke editors, preserving native input semantics.
Do not add new label-above-input form patterns.

New common buttons prefer explicit filled, tonal, elevated, outlined or text
variants (Material categories, Feeef visual styling); see /ui#controls.

TextField defaults to outlined labels. Use labelStyle="inside" only when an
internal floating label is intentional. Migrate general text/search fields to
TextField; legacy Input is for non-text controls and Textarea for existing
specialized composers only.

Buttons, TextField and Select share ControlVariant and control-variants.css.
Reuse the five shared paint recipes; keep labelStyle independent of variant.

General selects supply a floating label through Select. Reuse FieldShell for
new field decoration (icons, helper/error text, sizes and labels); keep behavior
in the owning control. Supply actionable, localized validation messages.

For a row with one primary action, give the interactive element the row’s full bounds.
Place leading media, text, passive trailing values and padding inside it. For selection,
style the outer Checkbox label and put the metadata inside its rich label. For navigation,
use ListRow with a row-level link or action. Give independent actions their own sibling
controls. Verify clicks on the leading mark, trailing value and empty padding, plus keyboard activation.

Field interaction rule: the native input/textarea/select trigger fills the entire
visible field and owns its outer border/focus ring. Use measured logical padding
for overlay adornments; decorative overlays pass clicks through, independent
actions retain their own focus. Do not fake hit areas with wrapper clicks or
pseudo-elements. See README: Field surfaces are interaction surfaces.

Field copy rule: hint is the floating label (label is a compatibility alias).
Placeholders appear only for empty fields without a hint, including while focused.
Keep field chrome in UI direction; auto text direction must not swap measured
adornment padding. Select portals inherit the trigger direction.

All dropdown/popover hosts use PopoverSurface (asChild for Radix Content and
SubContent); preserve portal/focus/collision behavior and avoid nested paint.
Use filled for primary actions. The primary variant spelling is deprecated.

Icon-only actions use IconButton with an accessible name and explicit variant;
filled uses the same primary decoration. Icon-triggered menus/popovers use the
same PopoverSurface as labeled triggers. Do not fork icon paint or hit targets.

Scaffold (workspace/scaffold.tsx) is used by /ui and the Image, Voice and Chat tool shells; see /ui#layout.
Keep application routing/account behavior in slot owners and useScaffold events.
Image, Voice and Chat compose workspace/tool-scaffold.tsx. Billing retains its existing adapter.

Scaffold compact navigation uses a full-height, logical-start drawer (not a bottom
sheet), leaving a visible backdrop. Keep account identity and trailing appearance/
language actions in one full-width tile; quota/upgrade cards reuse PixelTexture
and shared surface tokens. Portal menus opened inside native dialogs stay inside
that dialog so they remain interactive.
Scaffold main content fills one ScrollArea. Its appBar floats transparently in
that area's top slot and bottom task controls use Dock in the bottom slot.
Retain ScrollGradientOverlay and ResizeObserver-measured clearance; do not
restore a separate header row or nest route scroll containers.
Toolbar bubbles and Scaffold titles fit their content by default; flexible space
belongs between groups, not inside a stretched bubble. Titles are plain text, never glass. Filter toolbars use
FilterBar with injected query behavior and measured ScrollArea placement.
Filter pins and query values are independent. Clear preserves a pin with a null
value; unpin removes the shortcut, not its query. Filter catalogs autofocus search,
use typed editors and trailing pin actions. Keep action-group width allocation
separate from painted content width so overflow remains responsive without blank
space inside bubbles. Controls inside bubbles inherit the inset corner radius.

Filter catalogs use plain menu rows. Enum values edit directly from pinned chips
in small searchable popovers; reserve dialogs for date-range/custom editors.
Apply the full ScrollArea contract inside menus too: floating search, floating
action dock, measured reservations and ScrollGradientOverlay. Scaffold side
leading/trailing slots float within the same boundary as the scrollable tree.

General sliders use Slider and boolean sliding toggles use SlideSwitch.
Keep geometry, pointer/keyboard behavior and motion in the shared primitive.
Extend decorative renderFill/renderThumb slots for domain controls such as ModelLadder;
use onValueChange for previews and onValueCommit for expensive effects. See /ui#controls.
Temporal filters reuse filters/temporal.ts and TemporalFilterEditor; do not fork
calendar/time validation or presets. Date/time/datetime each support single and
range values. Keep timezone conversion in the query owner. Scrollable dialogs use
transparent title/close groups and a measured action dock; no full-width painted
header or fixed footer clearance. Test temporal boundaries and open/overnight ranges.

Temporal inputs are selection-first: preset list/dropdown, calendar day/range
selection, and hour/minute menus. Manual entry is optional and initially collapsed.
Reuse the shared calendar and date-selection model; preserve native form values,
keyboard navigation, bounds and validation.

Selection controls use Checkbox, Radio and RadioGroup; keep native inputs,
label hit areas, form semantics and browser keyboard navigation. Use Checkbox's
indeterminate state for partial selection. Slider motion shares one damped spring
clock for fill, thumb travel and shape; do not stack independent easing timelines.

General date/time fields use TemporalField or its six typed date/time/datetime
single/range wrappers. Reuse FieldShell and TemporalFilterEditor; keep local
ISO form values separate from formatted display. Preserve draft Apply/cancel,
native required/custom validity, trigger focus and measured floating picker chrome.

Use Checkbox/Radio/RadioGroup for every checkbox/radio field, including
feature cards, generated forms and docs. Native or Input choice inputs are
lint errors outside primitives. Owner CSS may arrange controls, never replace or
resize shared marks/input hit areas. Segmented view/mode pickers remain shared
SegmentedControl; do not fork their radio semantics into feature buttons.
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

Every slider/toggle uses Slider/SlideSwitch, including docs and specialized
features. Menu indicators use noninteractive SlideSwitchIndicator while the
menu owns checkbox semantics. Switch names are compatibility-only; native
ranges and feature-authored slider/switch roles are lint errors. /ui mounts the
shared Scaffold and uses its measured appBar/content/side slots; do not restore
a separate documentation shell or a nested reader scroll area.

All general selects require an integrated hint/label. Do not wrap TextField/Select
in Label. Bespoke composers use RawInput multiline; autoResize=false is for
an existing measured editor sizing engine. Textarea is compatibility-only.
Docs chrome uses ScaffoldSide/AppBar and NavigationItem like /ui#layout,
including the sidebar logo/toggle/search and trailing appearance actions.


Names carry no prefix: components, hooks and constants are `Button`, `useTheme`, `SPRINGS`, not
`LabButton`. CSS classes (`.lab-*`), tokens (`--lab-*`), data attributes (`data-lab-*`) and message
keys (`lab.*`) keep the `lab` namespace so they never collide with app styles. Never reintroduce a
prefixed alias.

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

Presentation surfaces (`src/presentation`, `flutter/lib/presentation`): Alert and Modal (and
Sheet in containers, whose `regular: 'pane'` is the inspector beside the page) are built from the same parts (motion: `useSurfaceMotion` plays transform and
opacity as Web Animations on the compositor, `will-change` only while moving, the scrim on the same
timing, entering from nothing one frame after the costly first frame; fades use a fixed curve
that ends on time, never a spring tail; Flutter fades with `MotionValue.easeTo` and moves the
surface as a layer: motion ticks rebuild only the wrappers around a `RepaintBoundary`, never the
surface; a leaving surface keeps its controls' look (handlers ignore a second close); the dialog
element is shown before its content's layout effects run, so nothing measures inside display:
none): `PresentationHost` (top layer or container,
Escape, focus in and back), `PresentationHeader` (glass title, trailing and close bubbles; with
nothing but the close to show it hands the close to the content's first own top bar,
`PresentationCloseBubble`, which `ScaffoldAppBar` includes, so no row ever holds only the close),
`PresentationBody` (a ScrollArea that hugs content + chrome up to its room, or fills) and
`PresentationDock`. Alert and Modal share the pop motion (`motion.ts`: spring from 1.1, fade out
only); the alert layout rule is pure (`alert-model.ts`, tested on both sides). Flutter adds
`PresentationRoute` and `showAlert/showModal/showSheet`; a routed surface reads
`PresentationRouteScope` instead of `open`. Never hand-roll a dialog shell: compose these parts.

Menus and floating panels (`src/menu`, `flutter/lib/menu`): a list of commands or choices behind a
button is a `MenuSurface` (asChild on the Radix content): a `GlassContainer` with `material="menu"`
(Flutter `GlassKind.menu`; `GLASS_MENU` in material.ts: the full regular material veiled ≥ 88 %,
blurred ≥ 20 px, deeper shadow; hairline, pointer light and lens as all container glass) holding one
`motion: 'follow'` platter bubble the surface moves every frame. The morph (platter droplet ↔
teardrop, rows scaled/faded/blurred and clipped to it, trigger fade, recoil and squash) is a port of
liquid_glass_widgets' `LiquidMorphPhysics`, pure in `morph-model.ts` and its Dart twin (vectors in
`flutter/test/fixtures/menu.json` via `flutter/tool/generate_menu_fixture.ts`); a closing menu stays
mounted `MENU_MORPH.closeEnd` (`--lab-menu-exit`) while the trigger catches the glass. Film it with
`research/liquid-glass/tools/menu_morph.mjs`. No menu paints its own glass. A menu covering a field
(Select) morphs out of the field's whole frame instead (`fieldRadius` on the setup; web: the
`.lab-text-field-shell`, Flutter: `FieldShell.frameKey` → `FieldFrame` as the panel's anchor): edges
on edges, the whole frame (outline, hint, icons) hides under it, no bubble, droplet, recoil or
narrowing. Never mark a closing menu `inert` (its glass would die; `.lab-menu[data-closing]` already
takes no pointer), and menu rows show focus with their highlight fill, never a ring.
It supplies the Radix placement (cover offset, align, collision padding and boundary); don't set those
on the content. Forms and pickers stay on `PopoverSurface`. Every floating panel respects the app's
bounds: pass `useFloatingBoundary()` as portal container and `collisionBoundary`; apps in a frame wrap
themselves in `FloatingBoundary`. In Flutter every popup lays out in `AnchoredPanel` (inside the
hosting overlay, flip, shift, max extent, follows scrolling); never position a popup with
`CompositedTransformFollower` or screen maths. A bubble in an overlay opened from inside another bubble
(a menu from a toolbar button) belongs to its own container, not the opener's (`_InsideBubble.registry`).

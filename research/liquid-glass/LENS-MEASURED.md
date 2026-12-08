# iOS control lenses, measured

What the moving part of a stock control becomes while it is held: the segmented `Picker` pill
("pill lens") and the `Slider` / `Toggle` thumb ("thumb lens"), measured in the iOS 26.2 simulator
(Xcode 26.2, iPhone 17 Pro, 402 × 874 pt, 3×). Black box only: screen recordings of public SwiftUI
controls, nothing from Apple code. All lengths in pt (= CSS px = Flutter logical px). Both kits
implement these numbers: web `src/glass/{refraction,material,lens-layer}.ts` + `primitives/lens.css`,
Flutter `glass/lens_glass.dart` (GlassLens).

> **Selection pill (segmented control, tab bar): superseded.** Since 2026-12-08 its bend is
> liquid_glass_widgets' UIKit lens, not the lip measured in §2, §6 and §7. See §8 and
> [SELECTION-LENS.md](SELECTION-LENS.md). The thumb and switch numbers here still hold.

## Method

- App: `app/controls/CtlLab.swift`, `scene=lens`: a 3-segment `Picker(.segmented)` 300 pt wide at
  (51, 182), a `Slider` 300 pt wide at (51, 261) at value 0.5, a `Toggle`, and a 4-tab `TabView`.
  `pattern=cycle&step=0.6` steps the backdrop every 0.6 s through 22 images (`LENS_CYCLE`): flat
  white, black, grey, then phase-shifted fringes `0.5 + 0.4 cos(2π c / P + 2πk / 3)` along x and y
  (P = 96 and 24 device px, k = 0, 1, 2; c = the device-pixel centre), 1 pt stripes every 6 pt, five
  flat colours and 6 pt hue bars. Each image's index is drawn as 5 bits at (14 + 12i, 104) pt.
- Capture: `xcrun simctl io booted recordVideo` while a two-finger touch holds the selected
  segment (101, 197.5) and the slider thumb (201, 276.5), then the switch thumb (98, 354) and the
  Home tab (87, 823), each for a full cycle. Frames at 20 fps;
  for every index, the held frame and the same index before the press (rest) are averaged over 3
  frames. Light and dark appearance (`scheme=dark`) recorded separately.
- Decoding: 3-step phase shifting per colour channel gives, for every pixel, which backdrop
  coordinate it shows: the displacement field, unwrapped from P = 96 to 24. Flat images give the
  material (`out = a·in + b` per pixel). `tools/measure_lens.py` reduces both to the numbers below.
- The web twin: `compare/lens.html` draws the same backdrops under the kit's lenses at the same
  boxes; `tools/lens_kit.mjs` screenshots it at 3× and the same `measure_lens.py` measures it.

## 1. Size

| Lens | Rest | Held lens | Rule |
|---|---|---|---|
| Segmented pill | 96 × 28 at (53, 184) | **120 × 44** at (41, 176), centred | +12 pt each side across, +8 pt along: `LENS_PILL_LIFT {x: 12, y: 8}` |
| Tab bar pill | ≈ 95 × 54 | ≈ 73 pt tall, sticks out of the 62 pt bar | same +8 pt along (+9 measured) |
| Slider / switch thumb | 37 × 24 | **≈ 57 × 37** (switch ≈ 58 × 37) | ×1.54 both ways: `LENS_THUMB_SCALE` |

## 2. Bend (displacement), same in light and dark

Shift along the outline's normal, in pt, positive = the pixel shows the backdrop from further inside.
Depth `d` = distance inside the outline.

**Pill** (outward: lines crowd toward the rim, the middle stays put):

| d | 0.17 | 1.17 | 2.17 | 3.17 | 4.17 | 5.17 | 7.17 | 9.17 | 13.17 | 20.17 | 25.17 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| shift | +3.7…+6.4 (rim) | −0.2…−0.7 | −2.0 | −3.0 | −4.0 | −4.3 | −3.6 | −3.0 | −2.0 | −1.0 | −0.6 |

Model (`lensBend('pill', d)`): inward rim 6 × (1 − d / 0.6) for d < 0.6; then outward rising to
4.3 at d = 5; then 4.3 · exp(−(d − 5) / 10.5). The direction leans away from the centre: normal +
1.5 × (offset from centre / half size), normalised. That is why vertical stripes bow along the top
and bottom bands (iOS: dx ≈ ±1.5 pt 36 pt off-centre, 4 pt under the top edge). The middle is never
magnified: the backdrop and the label keep their size (label "One" 23.7 → 24.0 pt wide, within a
device pixel).

**Thumb** (inward):

| d | 0.17 | 1.17 | 2.17 | 3.17 | 4.17 | 5.17 | 6.17 | 7.17 |
|---|---|---|---|---|---|---|---|---|
| shift | ≈ 7.0 | 6.9…7.3 | 4.5…4.7 | 2.7…2.9 | 1.5…1.6 | 0.7…0.8 | 0.3 | 0.1 |

Model (`lensBend('thumb', d)`): 7.1 for d ≤ 1, then 7.1 · (1 − (d − 1) / 6.5)^2.2.

The slider thumb also **softens** its edge band. Fringe contrast (P = 24 device px), relative to the
middle's 0.83, at depths 0.5, 1.5, 2.5, 3.5, 4.5 pt: sides 0.28, 0.36, 0.41, 0.57, 0.70; top 0.29,
0.65, 0.72, 0.75, 0.78; full again by ~6 pt. Model (`LENS_SOFT`): the backdrop blurred by 2 px
(std dev), bent by the same map, mixed in by `1 − d / 5`. The blur must come before the bend: the
band magnifies so strongly (it shows almost one backdrop row) that blurring the bent image softens
nothing. Web: sides 0.35, 0.45, 0.56, 0.66; top 0.75, 0.76, 0.78.

**Switch** (Toggle; the lip of the pill at two thirds, not the slider's thumb): outward along its top
band 2.5–2.9 pt at 5–6 pt deep, decaying like the pill's, an inward rim (+4.8 at the outline), and
its middle zoomed out: across the band 10 pt under the centre the shift grows from −2.7 at 18 pt
left to +2.5 at 20 pt right. Model (`lensBend('switch', d)` = 0.67 × the pill's, the pill's lean,
plus `0.04 × (x − centre)` outward along x). Web: top band −2.7 at the peak, sideways ±2.3–2.9.

**Tab bar pill**: where it reaches past the bar it bends like the pill (outward −0.5 → −4.4 over the
first 8 pt); inside the bar what shows is the bar's own glass edge, bent through the lens.

**Colour split:** red bends ≈ 6 % less and blue ≈ 5 % more than green across the pill's strongest
band (`LENS_DISPERSION` 0.06): the rainbow along the rim.

## 3. Material, rim and shadow

No blur, no brightening lift (the container material's clear-glass lift does not apply). Fitted as
"white veil α, then black shade β" (`out = (in·(1 − α) + α)·(1 − β)`):

| | Veil α | Shade β, top edge → half height (then flat) |
|---|---|---|
| Pill | 0 (black stays 0.00) | 0.105 → 0.035 (white 0.89 → 0.965) |
| Thumb | 0.09 (black → 0.08–0.09) | 0.14 → 0.04 (white 0.86 → 0.96) |
| Switch | 0.08–0.09 | ≈ 0.14 → 0.1 (white 0.85 → 0.90) |

Rim on black (max over the outer 1 pt; it fades over about 1 pt: 0.60, 0.42, 0.23 per device px):

| | Light | Dark |
|---|---|---|
| Pill | 0.60 all round | 1.0 at the outline, ≈ 0.2 inside |
| Thumb | ≈ 0.1 top, 0.3–0.46 sides and bottom | ≈ 0.29 all round (incl. the 0.09 veil) |

The thumb also has a dark line on its top edge over light backdrops: 0.56 just inside, 0.77 just
outside (dark appearance 0.65 / 0.69). The switch has one along its top and its bottom edge with the
rim over it (white 0.40–0.55, black 0.3 top / 0.5 bottom, grey 0.24–0.33 at those pixels): model
line 0.55 top / 0.6 bottom, rim edge 0.25 top / 0.45 bottom. No hairline around any lens otherwise.

**Colour:** over flat colours (#ca6465, #62ca62, #6465ca, #de9e3d, #3d9fdf) the lenses keep the
backdrop's saturation: ×0.90 on every channel along the top (the shade), a small lift low down and in
the thumb (the veil), white added at the rim. No saturation boost.

Shadow on white (both lenses, both appearances): 0.90 right under the bottom edge, 0.93 at 5 pt,
0.98 at 12 pt; 0.98–0.99 above the top edge: `0 6px 11px rgb(0 0 0 / 0.13)`.

No touch glow: the pill's interior on black stays 0.00 under the finger.

## 4. What changes under the lens

- Segmented control: nothing but the lens (labels keep size and colour rules of the control).
- Tab bar: the selected item (icon + label) grows ×1.2 in the capture (ink 26.7 × 34.7 → 32 × 38.3 pt).
  The kit does not copy this (owner's call, 2026-12-08): items keep their size and sit under the
  glass, flat in the middle and bent at the rim (`LENS_CRISP`).

Raw numbers: `data/lens-ios-{light,dark}.json`, `data/lens-web-{light,dark}.json`. Side by side on the
stripes backdrop: `reference/lens-stripes-ios-vs-web.png` (iOS left).

## 5. Web match (`measure_lens.py` on `lens_kit.mjs` captures, Chrome 155)

Box: exact for both lenses. Bend: within one device pixel at every depth (Chromium samples whole
device pixels). Material, rim on black, shadow: within ±0.03 except the thumb's 1-device-pixel rim
corners. Slider thumb softness and the switch's bend: see §2. Not reproduced: iOS's continuous
(sub-pixel) sampling, the full strength of the rim's rainbow. Reference: kube.io's "Liquid Glass in
the Browser" derives the same kinds of field from a bezel surface and Snell's law; its "lip" surface
(convex at the edge, concave inside, zoomed-out middle) is what iOS's pill and switch lenses
measure as, and its convex squircle is the slider thumb.

## 6. Tab bar, held (2026-10-29)

Held stock `TabView` (4 tabs, `.badge(5)` on the first) in the iOS 26.2 simulator, dark over dark
stripes and light over light stripes (`app/controls` lens scene, `badge=5`):
`reference/lens-tabbar-ios-{dark,light}-held.png`.

- One clear capsule ≈ 12 pt past the pill along, ≈ 9 pt across (73 pt tall over the 62 pt bar):
  `LENS_PILL_LIFT` holds.
- A thin bright rim all round (dark: 0.15 → 0.46 over the page on the top row, light: 0.88 → 0.96).
- Its rim band (≈ 5–8 pt) shows the surroundings: past the bar, the page; the bar's own edge shows
  ~1.5 pt in, soft. In light appearance that band is strongly iridescent; in dark it reads as a
  slightly darker band (0.17 over the bar's 0.24).
- The middle is flat; the tab item stays sharp (the capture grows it ×1.2, the kit does not, §4); the badge stays whole and crisp
  on the icon, with a red smear where the rim bends it.

What the kit keeps from it, and where it departs (owner's call, after the band read as "dark bands
with notched ends" and a second outline in our renders):

- The selection lens (`'pill'`) sits **under** the options: labels, icons and badges draw above it,
  crisp, never tinted or bent by it (iOS's middle is flat, so only the badge smear is lost).
- Its rim is **convex and bounded by the rest pill**: with `gap` = how far the lens reaches past its
  rest pill (the lift), it shows the backdrop from `G = gap + 1` px in at the rim, falling as
  `G · (1 - d / (2.5 G))²` to nothing (`lensBend('pill', d, gap)`). It magnifies near the rim, never
  folds and never shows what lies past the rest pill, so the bar's edge, its hairline and the page
  past the bar never show inside it: one capsule, no band, no second outline.
- A lens only lifts out where it bends (Chromium, Impeller); elsewhere (Safari, Firefox, Flutter web)
  it stays on the rest pill's box and is plain clear glass.
- **No colour split** on any lens: Chromium samples `feDisplacementMap` at whole device pixels, so
  a 6 % channel split became 1 px RGB fringes over everything behind the lens; iOS 27's regular and
  clear glass show none either. The thumb keeps its measured bend (§2), the switch its measured lip.
- Options keep their size under the lens (2026-12-08; the ×1.2 growth was dropped). The lens is
  split: its body (veil, shade, shadow) under the options, its glass (bend, rim light) over them, so
  labels bend with the backdrop. The pill map's blue channel marks where it bends (`LENS_CRISP`,
  1.6 → 2.4 px of shift or split); inside that the source shows unbent, because Chromium samples
  whole device pixels and map value 128 is not a true zero, which fringed and squashed text.
- Follow-up (2026-10-31), to match the held capture on web and Flutter alike:
  - The pill's shade is `0.03` at the top and none by the middle (the tab capture: ≈ 2–3 % darker
    than the bar near the top); the segmented pill's measured 0.105 → 0.035 read as grey glass.
  - Under the lens a label changes colour as one piece: the ink copy's cut to the pill opens to the
    whole option and the ink fades with the lens's coverage (`lensInkAlpha`), while the plain
    content fades out as it fades in (`lensPlainAlpha`). Before, mid-drag labels split down a word,
    and Chrome's own raster grid for the scaled copy left a ghost edge on the held icon.
  - Count badges use `--lab-badge` / `--lab-on-badge` (iOS system red #ff3b30 / #ff453a, white
    figures) in both appearances; the dark palette's error tone is a pastel for text.
- Second pass (2026-10-31), after reading the open iOS 27 renderers' shaders
  (whynotmake.it `liquid_glass_renderer` 1.0.0-dev.2, `liquid_glass_easy` 5.1.0):
  - The pill bends by their dome bevel, `amount · (1 - √(1 - x²))`, `x = 1 - d / bevel`, bevel
    20 px (≤ a quarter of the shorter side), amount 60 px (≤ half of it): a compressed, mirrored band
    at the rim and a flat face. The rest-pill floor above stays under it.
  - A glint on both walls along the light axis (top-left, bottom-right): a 1.2 px line and a bleed
    four times deeper, as those renderers fit iOS 27. Removed 2026-12-08: stacked on the rim it read
    as a bright white ring, and no iOS 26 capture shows it (§7: top, sides and bottom read alike).
  - Speed: a lens map computes one quadrant and mirrors it, and a pill (no sub-pixel rim) samples
    1.5 per px: 15 → 1.6 ms for a 121 × 70 tab lens (Node), so easing in and stretching no longer
    drop frames building maps. Like the renderers, nothing splits colour (their default too).

## 7. The light tunnel (2026-12-07)

Like a body shop checking a panel under parallel strip lights: CtlLab (`scene=lens&music=1&pattern=lights`,
4 pt white bars every 16 pt on #141414) holds and drags the real iOS 26.2 tab bar (four tabs, the
search role, a bottom accessory) and a segmented Picker, driven by XCUITest (`app/uitest`,
`tools/lens_gestures.sh`) under `simctl io recordVideo`. The kit's twin page is
`compare/tunnel.html`, driven by `tools/tunnel_kit.mjs` (puppeteer, 3x). Frames: iPhone 17 Pro, 3x.

**Size.** Segment pill 96.6 × 27.7 → lens 119.7 × 43.3; tab pill 75.5 × 54 → 96 × 74.3, about
10 pt past the bar on every side. Both fit `side + 2 · (share · side + px)` with x (0.06, 5.8) and
y (0.09, 5.3): `LENS_PILL_LIFT`. The lens stays a capsule.

**Bend.** Over vertical bars the held segment barely moves horizontally in its middle (~4 %
minified) and 2.3 pt at its ends 11 pt in; a tab lens shows the bar's own edge 2 pt further out
8.3 pt in. Along the top band green leans out from the centre by 0.04 × the offset. All fit the
§2 lip (inward rim, then 4.3 pt outward at 5 pt, `exp(-(d - 5) / 10.5)`, lean 1.5), unscaled
by the lens size.

**Colour.** The split runs along the rim, not across it: along a held segment's top band red lands
right of green and blue left (R/B ±1.75 pt at 1 pt in, ±1.25 at 3, ±0.7 at 4, none at 6), flipped
along the bottom; the middle never splits. ≈ `1.9 · exp(-(d / 4)²)` for the 43 pt segment; the
74 pt tab lens splits ±2.8 pt at 3.3 pt in, so amount and depth grow with the shorter side
(`LENS_DISPERSION`, `lensSplit`). iOS's spectrum is continuous (orange, yellow, cyan between), so
the web kit blurs the bent copy by 1.2 px where it splits (the primaries mix into a rainbow; blurring
only red and blue left green hard) and the Flutter shader samples five points along the rim.

**Rim (dark).** Over the black page an even 1 pt white ramp, 0.47 → 0.32 → 0.18 from the outline
in (segment); 0.55 at its peak on the larger tab lens. No glint: top, sides and bottom read alike.
The pill lens draws exactly this in dark (edge 0.35 over the outer third, band 0.25 over 1 px:
0.51 → 0.25 → 0.25, owner's call 2026-12-08 after the restored 1.0 edge + glint read as a white
ring). Container glass keeps the kit's own dark edge (below). Open replicas (Kyant0/AndroidLiquidGlass,
kube.io, liquid-glass-studio, Prismal) light the rim along a diagonal instead, ≈ 0.5 peak, soft; the
iOS 26 captures here do not.

**Bar.** Held, the tab bar swells (62 → 65 tall) and grows toward the search circle until they
neck together, with no stretch. The kit does not swell the bar (owner's call, 2026-12-08: a held
tab bar keeps its size, `data-glass-own-press="glow"` / `GlassOwnPress.glow`). It also lights up, and only it (the accessory, the search circle and the page stay put): glass and
icons rise 11 levels everywhere, more toward the finger (22 at 58 pt from it, 16 at 88, 13 at 118),
and the lens over the finger shows that lit glass. Full ~100 ms after the press, gone ~330 ms after
release; dragging pushes it to ~26, settling at ~15 once the finger stops. The kit's
`GLASS_HELD_GLOW` (web `glass/press.ts`, Flutter `glassHeldGlow`): a 0.054 white lift plus a halo
as strong again, flat to 58 pt and fading as exp(-(d - 58) / 31) beyond, clipped to the held
bubble; the drag boost is not modelled. A held segmented control takes no light.

**Motion.** Tab lens: in over ~165 ms with a ~6 % overshoot, settled by ~0.3 s; out in ~120 ms.
Segment lens: in over ~245 ms with no overshoot, out in ~105 ms. The kit's lens springs (snappy in,
snappy out) land within a frame or two of these.

**Labels under the lens.** Both keep their size in the kit and bend at the rim (§4, §6).

**Rest.** Unselected tabs and segments are drawn in the label colour (white in dark), not grey.
Bar 21 pt from the sides and bottom on the phone (the kit floats it one shell gap, 8 pt), search
circle 62 pt, accessory 48 pt as wide as the row, 8 pt above the bar.

**Glass at rest (dark, regular).** Fitted on the 48 pt accessory and the 62 pt bar over the bars:
- Face: neutral grey, linear, `out = 0.42 · Y + 0.072` (`GLASS_DARK_REGULAR`), no lift curve.
- Frost: no single Gaussian. A sharp core (σ 0.48 pt, ~20 %) under a wide blur (σ 3.1 px):
  `LIQUID_FROST`. Flutter's backdrop takes one blur, so it draws the wide part only.
- Rim: an even white ramp inside the outline, 0.14 / 0.104 / 0.068 per ⅓ pt, no dark hairline
  outside and no glint. The kit does not copy it: on a dark page that rim reads as a bare 1 px line,
  so dark glass keeps the kit's own edge (the dark hairline and the glint, as in v0.17.0; owner's
  call, 2026-12-08).
- Kit vs native at rest: bar and accessory bodies ≈ 1 level RMS.

**Segmented control.** A 300 × 32 capsule. The track is the tertiary system fill, rgb(118 118 128)
at 24 % in dark (12 % in light, not measured here). The pill sits 2 pt in, its segments equal
thirds; in dark it is a flat rgb(235 235 245 / 0.30) with no shadow. The kit keeps its own height (a regular
button, so a segmented control lines up with the actions beside it) and draws the track fill only
on a control standing alone: inside a glass bubble the glass is its container (one edge).

**Tabs.** Four 75.5 pt pills span the 290 pt bar's 282 pt inside: neighbours overlap by 20/3 pt.
The selected pill is 16 % white in dark. Its ink is about half the glass plus (0, 145, 255),
mean (42, 185, 255) for #0A84FF; the kit uses the seed lifted by 40 levels (53, 172, 253).

**Type and symbols** (fitted in Chromium against SF Pro):
- Tab label: Medium 10.
- Accessory title: Medium 15, tracked +0.15.
- Segment label: Regular 13.5, tracked −0.35.
- SF Symbols, as drawn: ~22.7 pt (tabs), 23.4 (search), 16.2 (accessory controls).
- Kit stand-ins: Lucide tab icons at 28px (stroke 2) ink 23–26 pt, the magnifier at 26px inks 22; the docs player draws Framework7 Icons (MIT, the set behind Flutter's CupertinoIcons) plus our own library stack, fitted to the native ink (docs/scripts/glyphs.py).
- `compare/tunnel.tsx` masks exported symbols (`tools/sf_symbols.swift`, monochrome).
- Kit glyphs and labels land within ⅔ pt of native, accessory content exactly.

**Still apart.** Refraction at the bar's round ends and in the search circle is weaker or shifted
(p95 ~38 levels there). The search rim peaks ~70 against native ~80. A held segment's lens is ~5
levels brighter. Light appearance is not measured in the tunnel.

## 8. Selection lens optics from liquid_glass_widgets (2026-12-08)

The pill's measured lip (§2, §6, §7) and `LENS_CRISP` are gone: the segmented control's and the tab
bar's lens now use liquid_glass_widgets' `IndicatorLensOptics` (MIT, read from a native `UITabBar` /
`UISegmentedControl` held lifted), web `LENS_OPTICS` + `lensWarpMaps` + `LensContentWarp`, Flutter
`LensOptics` + `glass_refraction.frag` `pillLens` + `lens_content_warp.frag`.

- Backdrop: +9 px outward over a 36 px bevel, `1 − √(1 − t²)`, along the rim normal mixed 0.5 toward
  the inscribed ellipse's; samples kept 1 px inside the capsule.
- Content (the selected-colour copy, drawn over the glass; the plain copy is cut out under it):
  −17.5 px over 11.2 px, `(1.0198 − √(1.04 − t²)) / 0.8198`; clear over the outer 0.65 → 2 px.
- Split: tab 2.7 px over 14 px, segmented 1.7 over 8.8, along the normalised `(y, x)`, five taps
  (step × 0.65 backdrop, × 0.85 content); a light lens fills missing channels with `#f5f5f7`.
- Not ported: UIKit's 1.16× item magnification (the owner wants items unzoomed) and the jelly
  transform.
- Web only: Chromium's feDisplacementMap samples the nearest pixel, so the bent result is smoothed
  by `LENS_SMOOTH` (0.4 px; the content only where it folds), or the rim shows one-pixel steps and
  blocks of colour.

The thumb and switch keep §2's measured profiles.

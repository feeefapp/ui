## Unreleased

* `ImageEditor`, both kits: crop, colours and filters, words, drawing, arrows, badges, emoji, pictures on top and
  AI, over the whole screen. It returns the picture and a JSON document that opens again with every layer, the
  same in React and Flutter. Web: `@feeef.dev/ui/image-editor`; Flutter: `showImageEditor`.
* React: a second Escape in a row no longer makes a dialog, sheet or full-screen surface vanish while the app
  still has it open, with everything in it lost. Chrome closed the dialog by itself.
* `Slider.origin`, both kits: the fill starts from this value instead of the minimum.
* Flutter: `ThemeConfig.flat`, for apps where nothing casts a shadow: no shadows under glass, menus, sheets,
  dialogs and tooltips, and no gloss or pixel texture on controls. Off by default.
* Flutter: `NavigationPage.surface`, a page's own ground (the web kit's `--lab-nav-page-surface`), and
  `Carousel.edge`, room before the first slide and after the last one.
* React: an `ActionsBar` in a `Dock` keeps a steady width. It resized by a fraction of a pixel on every
  frame, forever, which wasted CPU and kept browser tests from clicking its buttons.
* Flutter: the iOS keyboard is dark in a dark app. It was always light.
* Flutter: Paste is in the edit menu at the first press after a Cut or Copy in the iOS menu or in another input.
* Flutter, iOS: Select All in the edit menu now shows the handles and the menu again, with Cut and Copy.
* Flutter: every text input (`TextField`, `RawInput`, `Input`, `Textarea`, `NumberField`, `ToolbarSearch`)
  has the edit menu (cut, copy, paste, select all), selection handles and a magnifier. They had none:
  selecting text on a phone showed nothing. iOS shows its own menu, so pasting asks no permission; elsewhere
  the menu is the kit's, in the app's language and theme. A right click opens it on a desktop. No Material
  or Cupertino ancestor is needed. New message keys: `lab.edit.*`.
* Menus, selects and popovers come and go in place, both kits: a short fade with a slight scale, glass and
  content together. The glass no longer flies out of the button and back, which was slow and flashed.
  Popovers and tooltips fade out too. Removed: the menu morph exports (`MENU_MORPH`, `menuOpenFrame`, …),
  `--lab-menu-exit`, `data-lab-menu-phase`, `.lab-menu__platter/bubble/sheet/glass` and
  `.lab-popover-glass`; Flutter `morph_model.dart`, `AnchoredPanelScope`, `AnchoredGeometry`, `FieldFrame`
  and `MenuSurface.instant` (now `AnchoredPanel.instant`).
* A submenu opens once the mouse rests on its row, not when it passes over it, both kits. Web: use the new
  `Submenu` and `SubmenuTrigger` (`@feeef.dev/ui/menu`) in place of Radix's `Sub` and `SubTrigger`.
* Menus, selects and popovers stay on the visible screen, above the on-screen keyboard, both kits. A menu
  slides instead of flipping, so a rising keyboard pushes it up smoothly. Web content sizes itself with
  `--lab-float-height` and `--lab-float-width` instead of Radix's `available` variables.
* React: on touch, the tap that opens a menu no longer presses the row that appears under the finger.
* One sidebar for every app. `NavigationItem`, `NavigationGroup` and `NavigationSection` now carry the
  look Feeef's apps used to paint over them: quiet text, a dot that grows into a bar on the current
  page, soft corners, 38px rows, and a line down the pages of a group. Remove your own row styles.
  Both kits.
* `NavigationItem.shortcut`: the keys that do the same, at the row's end and in the rail's tooltip.
  Both kits.
* New `AccountRow` (who is signed in, with the account's menu) and `NavigationTile` (which store or
  project this is) for the foot of a sidebar. They replace `account/profile-menu.css`, which is
  removed. Both kits.
* Flutter: `ActionsMenuAnchor.heading` shows something above the rows of a menu, and `onSelect` runs
  when one is chosen.
* Flutter: `ScrollArea.fadeContent`: rows fade out under the sidebar's header and foot, as on the web.
* React: `ActionsBar` menus open the right way in Arabic.
* `AccountRow` and `NavigationTile`: a long name is cut at its own end, so a Latin name in an Arabic page
  keeps its beginning. Both kits.
* `Sheet`: moving up over the content (finger, wheel, trackpad) grows the sheet to its highest detent
  first, and only then scrolls. A flick up grows it too, and one wheel notch carries it to its next
  detent. Moving down is unchanged: back to the top, then the sheet shrinks. Both kits.
* React: `MessageList` takes `top` and `bottom` like its Flutter twin: the contact's bar and the reply box
  float over a list that fills its view, instead of cutting it. Its scrollbar is thin and paints no
  track over the bubbles.
* React: `Sheet` takes `bleed` like its Flutter twin: content with its own scroll fills the sheet and
  runs under its header and dock, which the `ScrollArea` or `MessageList` in it reserves.
* `DESIGN.md`, "Open over, never away": a record another page mentions opens over that page, and Cancel
  gives the page back as it was.
* Flutter: `KeyboardScope` (one, in the app's `builder`) makes the on-screen keyboard native
  everywhere. On iOS it follows the finger that scrolls a list down to it, down and back up, and
  sheets, dialogs, pages and reply boxes ride on it. On Android and in phone browsers scrolling hides
  it. A tap outside a field hides it. `KeyboardInset` ends any other surface at its top edge.
  `feeef_ui` is now a plugin on iOS (15 or later): run `pod install`.
* Flutter: `TabView` gives its place to the keyboard: the bar stays under it, fading, and what floated
  above the bar rests on the keyboard. The bar comes back when the keyboard leaves.
* Flutter: a `Sheet` keeps its top edge still while the keyboard moves (it slid along and sprang back),
  and the field typed into rises clear of the sheet's dock.
* Flutter: a `MessageList` shorter than its view still answers the finger.
* Flutter: `ThemeConfig.fontFamily` sets the app's text font. Glass, docks and tab bars reset an
  app's own font to the kit's; now they keep it.
* `BarChart`: when every value is whole (orders, people), the axis only has whole steps: no more
  empty half lines. `niceScale` gained `whole`. Both kits.
* Web `BarChart`: in Arabic, dates sit under their bars and axis numbers beside the plot again.
* New `Keypad`: a phone's number keys for amounts and PIN codes, and `QuantityStepper`: − 2 +, with a
  bin at the minimum. Both kits.
* Flutter: `ScrollArea.builder` for long lists and grids that build only what is on screen;
  `showSheet` also takes a widget that builds the `Sheet`, so a stateful one keeps its title and dock
  in step.
* New `MediaViewer` and `MediaViewerSource` (Flutter `showMediaViewer`): pictures and videos over the whole screen, growing
  out of their thumbnail, with swipe, zoom and pull to close. Web: `@feeef.dev/ui/media`.
* `ChatBubble.mediaMeta` (`under`, `over`, `inside`), `ChatMeta` and `ChatTicks.color`: media without words carries the time
  and ticks itself.
* New `NavigationList`, `NavigationSection` and `NavigationGroup` for sidebars: a group opens in
  place, and in the rail opens its pages in a panel beside its icon (`Popover` gained `side`).
* `NavigationItem` follows its `Scaffold`: `compact` and `icon` are optional, it closes the drawer
  when chosen and scrolls into view in its sidebar when active. New `ScaffoldState.rail`.
* New `ScaffoldSideHeader`: the brand hides in the rail, the toggle hides in the drawer.
* `ToolbarSearch.collapsible: false` keeps the field open. The clear button is now invisible while
  the query is empty.
* Built-in accessible names of `Scaffold`, `SplitView`, `TabView`, `Carousel` and `NavigationStack`
  are translated (label props are now nullable). English wording changed, e.g. "Collapse sidebar".
* `NumberField` and `TemporalField` (web): the step and clear buttons' names are translated
  (`lab.field.*`).
* Web `@feeef.dev/ui/navigation`: the same parts. `NavigationItem asChild` turns a router link into
  the row. `ScaffoldSide` fades its rows under the floating header and footer; the first layout of a
  `Scaffold` appears in place instead of sliding in.
* Web, when upgrading: `account-sidebar.css` and `tabbar.css` are gone (delete the imports),
  `navigation-item.css` is now `navigation/navigation.css`, and `.lab-navigation-tooltip`,
  `.lab-workspace-actions` and `.lab-workspace-toolgroup` no longer exist. Drop hand-written
  `compact={rail}` and "close the drawer" code: the rows do both.
* Flutter: a `FilterBar` alone inside a `ToolbarSearch` no longer fails to lay out; it scrolls in
  the width the search leaves.
* Guidelines: DESIGN.md has a philosophy, a "how to decide" order and a Sidebar section; AGENTS.md is
  short, with the deep contracts in `docs/engineering/`.

* Chat pieces, twins of the web kit's: `ChatBubble` (direction inbound/outbound at the start/end
  edge, runs with the tail on the last bubble, `ChatTicks` status, reply quote, media, reactions
  and action slots, internal-note and system variants, RTL), `MessageList<T>` (day groups, unread
  divider, older pages that keep the reader's place, stick-to-bottom only when at the bottom, jump
  button with a new-message count, empty and loading states, lazy rows), `Avatar` (image or
  initials with a stable tone, channel badge) and `EmptyState`. Pure rules live in
  `chat/chat_model.dart` and `primitives/avatar_model.dart`, checked against
  `test/fixtures/chat.json` (`tool/generate_chat_fixture.ts`). New `lab.chat.*` messages.

## Kit v0.23.0 (2026-12-20)

* Web addresses in a `ChatBubble`'s text are links: the web opens them in a new tab, Flutter calls
  the new `onLink`. `LinkText` does the same inside a rich body; the split is `chatTextParts`.

## Kit v0.22.1 (2026-12-19)

* The held lens is one surface from rim to middle: the backdrop pull no longer stops dead at the
  rim band's inner edge (4.2 px → 0, a visible seam) but fades evenly to nothing at the centre
  line, so the middle is gently zoomed out like the rest of the glass. The band's shade fades over
  6 px into the middle (web and Flutter). Before/after: `research/liquid-glass/lens-seam-before-after.png`.

## Kit v0.21.20 (2026-12-10)

* The held lens's rim band is fitted to iOS 26's: it shows the thin ring just inside the rim
  stretched across the band, so page stripes cross a tab's ends as rings and its sides straight,
  ending in a clear inner contour. `lensBackdropPull(d, optics)` replaces `lensBackdropProfile`:
  1 px at the rim (`backdropRimDisplacement`, new), 4.7 px at the band's inner edge 7.7 px in,
  then 0, along the capsule's own normal. Reach 4 px (was 24), field smoothing 0.75 px (was 1.5),
  band blur 0.3 px (was 0.8). Flutter: `uPillLens` is a vec4 (its lift in `w`).

## Kit v0.21.19 (2026-12-10)

* The held lens magnifies what it holds as iOS 26 (1.18×, `lensMagnify` / `LENS_CONTENT_MAGNIFY`):
  a tab's icon and label grow, and its badge reaches into the rim, where the content warp smears it.
* The rim band mirrors the page around the lens, as iOS's: the glass reads up to 24 px past its edge
  (`LENS_BACKDROP_REACH`, Flutter `pillReach`) and pulls it in 18 px over a 10 px band, linearly
  (`lensBackdropProfile` is now `t`; was 12 px over 36, a dome), so stripes show as crisp rings
  with a clear inner edge and the inside stays flat. Field smoothing 1.5 px (was 4), band blur
  0.8 px (was 1.6). `lensWarpMaps` takes a `margin`.
* Safari and Firefox: the held lens's shine keeps its rim depth (the shine had none since v0.21.16).

## Kit v0.21.16 (2026-12-10)

* The held lens's light lies over what it holds: a new shine layer (web `.lab-lens-shine`, passed
  to `GlassLensLayer` as `shine`; Flutter `LensPart.shine`) carries the rim light and the milky
  glow over the options, so a tab's icon, label and badge are lit by the glass like the page
  instead of sitting flat on it. `LensPart.glass` is now the backdrop warp only.
* The rim band's blur stays at the edge: sharp by 5 px in (`LENS_BAND_SOFT.depth`, Flutter
  `pillBandDepth`; was 12).

## Kit v0.21.15 (2026-12-10)

* The tab bar matches iOS 26.3 side by side (CtlLab's four-tab bar, `compare/tabbar.html`): each tab
  is a tenth wider than its share and overlaps the one before by that tenth (was a fixed 20/3 px;
  Flutter `SelectionTrackSizes.overlapShare` replaces `overlap`), and its held lens grows 8.5 px
  across and 8.2 px along: 111.4 × 70.4 against iOS's 111.7 × 70.1.
* `LENS_PILL_LIFT` / `lensPillLift` hold a lift per control (`tab`, `segmented`);
  `lensPillShape` takes the kind (Flutter `LensPillKind`). Segments keep 12 × 8.
* A tab's badge is iOS's: a 20 px circle, regular 12 px figures, 1.5 px inside the icon's trailing
  edge and 4 px above it (was 18 px, semibold 11).

## Kit v0.21.14 (2026-12-10)

* The tab bar and segmented lens match iOS's size: it reaches 12 px past the pill on the sides and
  8 px above and below (it was taller and narrower). `LENS_PILL_LIFT` / `lensPillLiftX/Y` are now
  plain numbers; `lensPillLift` is gone.
* The lens's edge bend is smoother and deeper: what it pulls in at the rim curves out into the
  corners instead of ending in a hard step (web and Flutter).
* The lens reads rounded, like iOS's: its rim band is blurred (`LENS_BAND_SOFT`) and a soft white
  glow runs inside its edge (`lensMaterial(...).glow`: 0.7 light, 0.12 dark), in every browser.

## Kit v0.21.13 (2026-12-10)

* Segmented controls and tab bars move like liquid glass (web and Flutter). A tap on another option
  lifts the pill into its glass lens, carries it over and sets it down (liquid_glass_widgets'
  `isMoving`); the lens also stays up while a released pill travels.
* The pill's jelly, ported from liquid_glass_widgets (measured from UIKit): it stretches toward
  where it goes and thins, lands with a squish and a bulge (more the farther it went, pinned at the
  ends of the track), and stretches or squishes with a drag's speeding up and slowing down. It
  replaces the old velocity stretch. `JellyDriver` / `resolveJelly`.
* Firefox and Safari: the held lens lifts out of the pill as in Chrome (it stayed pill-sized and
  looked flat), with a glass rim painted where the backdrop can't bend (`data-lens-flat`). Firefox
  also bends the lens's ink; Safari keeps it unbent (WebKit garbles that filter). Flutter off
  Impeller matches.

## Kit v0.21.12 (2026-12-09)

* Transparent image takes (cut-outs, `background: transparent` in any case) sit on a checkerboard on
  the freeform board, so their edges read (web and Flutter).
* `ImageTake.outputs`: extra files of the same answer, such as SVG layering's SVG or the other
  images of a layer split. The card label tags them `SVG` and `+N`. New `layers` operation and
  `thinkingLevel` option.

## Kit v0.21.11 (2026-12-09)

* A select's menu grows out of the field's whole frame and folds back onto it, edges on edges (web
  and Flutter). It used to start as a bubble at the field's centre and land as a droplet that
  knocked the field aside and narrowed it, so the field's outline, hint and icons parted from it.
  `MenuMorphSetup.fieldRadius`; Flutter `FieldShell.frameKey` and `FieldFrame`, the panel's anchor.
* A closing select menu keeps its glass (web): it was marked `inert`, and an inert bubble loses it.
* Menu rows show keyboard focus with their highlight fill only, no focus ring on the row (web).

## Kit v0.21.10 (2026-12-09)

* Resizing a window no longer breaks a toolbar's glass. ToolbarSearch restarted its spring on every
  resize, marking its controls inert, so every bubble in the row lost its glass and regrew from
  nothing; a resize now follows the row at once (web; Flutter follows an open field at once too).
* A window resize that only moves bubbles (`glassWindowResized`) moves their glass with them: right
  to left, end-anchored bubbles no longer trail behind their icons.
* A bubble remounted at its own size carries its glass on, content riding it.
* SegmentedControl's first fold lands at once (no stretched empty pill on mount). New content is
  revealed by its growing glass, no longer faded in (web), as in Flutter.

## Kit v0.21.8 (2026-12-09)

* A bubble's content never sticks out of its glass: while the glass is smaller than its content (a
  title growing wider, a bubble materializing) the content shows only inside it, so the glass
  reveals it as it springs open. Web `glassContentClip` (clip-path on the member), Flutter
  `glassContentClip` + `GlassContent` (`GlassMemberHandle.content` now carries offset, scale and
  clip).

## Kit v0.21.7 (2026-12-09)

* Glass inside a floating surface starts its own layer (`GlassLayer`, new on the web; Flutter's
  now also wraps a menu's rows and a popover's content). A glass row in a menu or popover (a
  toolbar, a search row) no longer joins the surface's own glass, where it kept its full size while
  the menu was still a droplet and melted into the platter; on the web, popover content, dialogs,
  sheets and the scaffold's floating layer no longer join the glass of the element that opened them.

## Kit v0.21.6 (2026-12-09)

* Glass never travels to or from another bubble: a new bubble materializes in its own place as its
  content fades in, and a leaving one goes with its content. Only a replacement in a bubble's place
  (or a split or merge where they stand) grows out of the old glass. Removed `glassSeed` and
  `sameGlassRow` (web) / `glassSeed` and `sameGlassRow` (Flutter).
* Menus follow where they are while opening: a menu Radix places or sizes late (a searchable menu
  flipping side once its height is known) or whose rows change mid-open no longer flies to a stale
  spot and snaps into place at the end.

## Kit v0.21.5 (2026-12-09)

* Menus morph like liquid_glass_widgets' (MIT, a port of its `LiquidMorphPhysics`, fitted to iOS
  27 `UIMenu` traces): the glass platter grows out of the button's core as a droplet and collapses
  back into it as a teardrop, the rows scaled with it, clipped to it, ghosting in sharp and blurring
  away inside it (no more empty glass flying home); the button fades out (a glass one gives way at
  once), then fades back in, recoils and splashes as it catches the glass. Reversals turn around
  from the frame on screen. `morph_model.dart` is new (`menuOpenFrame`, `menuCloseFrame`,
  `MenuMorphSetup`, `MenuMorphFrame`, `MenuTriggerFrame`, `MorphCarry`, `menuFadeIn/Out`);
  `MenuMorph.closeEnd` is 0.55 s (`--lab-menu-exit` 570 ms). `AnchoredPanelScope.paintTrigger`
  replaces `hideTrigger`, `glassTrigger` replaces `triggerGlass`.
* Removed with the old flight: `MenuContentFrame`, `menuContentOpenFrame/CloseFrame`, the glass
  `origin` option (`GlassOrigin`, `glassOrigin`, `glassOriginId/Springs/Seed/Hug`,
  `GlassMemberHandle.clip`, `planGlassTransition`'s `origins`) and `Springs.menu/menuDismiss`
  (web: `GLASS_ORIGIN*`, `glassOrigin`, `SPRINGS.menu/menuDismiss`).
* `GlassMemberRegistry.requestMeasure()` measures on the same frame (the glass repaints and paint
  measures first), so `follow` bubbles moved by their host never lag a frame.

## Kit v0.21.4 (2026-12-08)

* The selection lens (`SegmentedControl`, `TabView`'s tab bar) bends like UIKit's, ported from
  liquid_glass_widgets (MIT): `LensOptics.tab` / `.segmented` drive a backdrop warp in
  `glass_refraction.frag` (`pillLens`) and a content warp of the selected ink in the new
  `lens_content_warp.frag` (`LensContentWarp`), both split through a five-tap spectrum. The options
  now lie over the lens glass; their plain content is cut out under it. `GlassLens` and
  `GlassRefraction` take `optics`. Removed: the measured pill lip (`lensPill*`, now `lensSwitch*` for
  the switch only), `lensCrispFrom/To`, `lensCoverage`, `lensInkAlpha`, `lensPlainAlpha`; `lensBend`
  no longer accepts `LensKind.pill`. Guide: `research/liquid-glass/SELECTION-LENS.md`.
* The held lens's rim is iOS's measured hairline, with no white ring.

## 0.17.0

* Glass leaves with its element: a bubble removed from a container drops its glass on the same
  frame instead of springing into its nearest neighbour after its content is gone (`GlassVanish`
  replaces `GlassDematerialize`). Only a bubble that overlaps a new one (a merge, a split or a
  replacement in its place) is still absorbed into it, and a menu still returns into its button. A
  new bubble grows only out of a leaving bubble it overlaps, else out of a staying neighbour, else
  materializes: never out of glass that is already gone. `planGlassTransition` drops its unused
  `spacing` parameter. Web twin: `kind: 'vanish'` (`src/glass/transitions.ts`).
* A bubble handed an id that another one is still letting go of (unkeyed children shifting up after
  a removal) keeps its glass (`GlassMemberHandle.unregister` only removes its own registration, as
  on the web).
* The light effects tier (`Performance.light`, and `auto` on weak devices) is economic throughout:
  glass takes every layout change at once with no press response (`PerformanceTier.glassMotion`),
  menus open and close without the morph, and icon swaps and menu rows fade without the animated
  blur (`PerformanceTier.motionBlur`). Web twin: the same on `data-lab-performance='light'`, which
  now also paints liquid glass filled (`solid`) like Flutter instead of as a transparent veil.
* Faster blended glass: the outline's distance field measures only the shapes that can change each
  point (exact: the same numbers as before), its contour walk uses integer keys, and clusters that
  did not move keep their outline and hairline between frames (`clippedGlassPaths(…, reuse)`;
  `GlassShape` compares by value). A merged row of six toolbar groups rebuilds its outline about
  2.4× faster and its hairline 2.2× faster.

* `showModal`, `showAlert` and `showSheet` keep the host's translations: only a theme or i18n
  scope missing above the `Navigator` is carried into the pushed surface (`I18nProvider.carry`),
  so strings no longer fall back to their keys and live theme or language changes still reach it.
* `Scaffold.endSide`: a panel at the end edge on the same glass as the sidebar, as tall as the
  workspace (an assistant, an inspector). With `extendBodyBehindSidebar` the viewport keeps filling
  the window and gets the panel's width as directional `MediaQuery` padding at the end, exactly
  like the sidebar's at the start; otherwise the page sits beside it. `endSideOpen` slides it in
  and out in 220 ms (closing, it keeps its content until it is gone; with no `endSide` it closes
  at once). The person resizes it by dragging its inner edge (or the arrow keys, Home and End; a
  double tap resets); it is not shown while compact. Controlled with `endSideWidth` /
  `onEndSideWidthChange`, limited by `minEndSideWidth` / `maxEndSideWidth`, named by
  `endSideLabel` / `endSideResizeLabel`. Web twin: same props on React `Scaffold`
  (`src/workspace/scaffold.tsx`).
* `Resizer` (`containers/resizer.dart`): the divider behind `SplitView`, extracted so any layout can
  have a resizable side: spring size, rubber band past the limits, arrow-key steps, double-tap
  reset, screen-reader increase and decrease. `SplitView` is now built on it with no change in
  behavior.
* `LayoutGroupItem` removed while its enter animation runs no longer repaints a disposed box (an
  assertion in debug builds): stopping the spring settled its future with the item still entering.
* `NavigationPage.background`: a widget painted behind the page's content (a photo, a wash) that sits at
  the top, scrolls away with the content and follows an overscroll. It is skipped by assistive
  technology and taps, and the glass bar bends it like any backdrop.
* Glass refraction on Android's OpenGLES Impeller path no longer samples the backdrop upside down:
  bars near the bottom edge showed a mirrored copy of the top of the screen. The shader's GLES
  flip is gone (`shaders/glass_refraction.frag`).
* `Chip` (`primitives/chip.dart`): a small-control capsule for statuses, tags and compact actions
  in dense rows, `filled` / `tonal` / `outlined` around one accent, optional leading mark, square
  when icon-only, passive when `onPressed` is null.

Flutter DevTools:

* Every widget, State and render object describes its properties for the inspector, and the
  theme objects are `Diagnosticable`; `diagnostic_describe_all_properties` is on for `lib/`.
* A `feeef_ui` DevTools tab (`extension/devtools`, source `devtools_extension/`): the themes in the
  tree with their tokens, the effects tier, live theme overrides and a slow-device switch, over the
  new `ext.feeef_ui.*` service extensions (`KitDevTools`, `ThemeOverride`).
* `feeef_ui:` timeline events for glass outlines and rasters, and `feeef_ui.*` logs for shader load
  failures and a device measured slow (`kitTimeline`, `kitLog`).

Performance, with no change to the look:

* Glass: a container rebuilds its outlines at most once per frame (springs, presses and measures
  only mark them stale) and compares them to a tenth of a pixel; each cluster walks its contour
  once (`clusterOutline`) and its rim light and hairline sample that polygon (`loopNormals`,
  `hairlineBandsOfLoops`) instead of running marching squares and path metrics again: a lone
  bubble's hairline costs about 3% of what it did. The ring-and-sliver band no longer needs a
  path union.
* Glass: the pointer light is kept to 2° steps and notifies on its own (`GlassContainer.debugLightOf`
  in tests), so a mouse far from the glass repaints it only when the rim can show the turn and never
  reclips its backdrop filters.
* Glass: every bubble's content paints in its own layer under the glass transform, so the moving
  light, springs and presses no longer re-record the buttons inside each bubble, and a control's
  hover or press no longer repaints the glass and its backdrop filters. A bubble out of the glass
  (hidden, squeezed away, closing) paints with its container again, keeping its state.
* `superellipsePath` / `superellipsePoints` are cached per geometry and round without going
  through strings (13× cheaper per call); `outlineBand` caches the inset-shadow bands lenses,
  buttons and floating surfaces draw. Cached paths are shared: never mutate them.
* Theme: resolved colour tokens are cached per palette, brightness, tint and primary.
* Menus: rows blur and fade in one offscreen pass while a menu opens or closes.
* Lists: while a row is reordered, the rows it moves are layers shifted per frame, not repainted;
  each keeps its element and state across the move.
* Glass: the hairline outside every shape is painted (black at its strength, as the web kit
  paints it: on white exactly iOS 27's plus-darker) instead of filtered: a cluster now costs one
  backdrop pass, the material's, instead of two or three. Over dark content it reads a touch
  lighter than the old subtract and the same as on the web.
* Still shadows (elevated and prominent buttons, segmented pills, slider thumbs, fields, tooltips,
  alerts, sheets, lifted speech blocks) are rendered once per geometry at the device pixel ratio
  and drawn as images (`paintStill`, `theme/raster.dart`, 24 MB kept, oldest dropped): Impeller
  has no raster cache, so every blur on screen was a Gaussian pass on every frame anything moved.
  A fading shadow scales the image's alpha; nothing is re-rendered.
* `test/dev/glass_bench_test.dart` (`--dart-define=bench=true`) prints the glass costs.

## 0.0.1

* TODO: Describe initial release.

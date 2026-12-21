# Designing with @feeef.dev/ui

Read this before building or changing a screen with the kit. It is the short form of the docs'
Guidelines (`docs/` → Guidelines: Principles, Layout, Choosing components, Page patterns, Writing,
Review checklist). The components only make a good product when they are used for the right job.

Feeef apps are used by merchants, confirmation agents and couriers, all day, often on a phone, often
in Arabic, often in a hurry. Every rule here protects their speed and their trust.

The glass and platform rules follow Apple's Human Interface Guidelines (Materials, Color,
Toolbars, Accessibility) and its Liquid Glass sessions.

## Principles

1. **Content first; chrome floats.** Content sits on opaque surfaces (the scaffold panel, content
   cards, dialogs). Tools float over it in glass groups (app bar, docks), one `GlassContainer` per floating
   row so neighbouring bubbles merge, split and share light. Floating cards are glass too: menus and
   popovers (`PopoverSurface`: the model ladder, pickers, filter editors) use the thick `menu`
   material. A number field is an opaque field in content and joins the glass only inside a glass
   row (a dock, a toolbar). Titles are plain text, never bubbles. `ScrollArea` reserves the floats' space
   and fades content under them. Never stack fixed header bars. Remove chrome before adding it.
   - **Glass is for controls and navigation.** Bars, docks, the sidebar, menus, popovers and a sheet
     below full height are glass. Lists, cards, images, page backgrounds and blocks of text never
     are. A control inside content keeps its own look and its card stays opaque. Sliders,
     switches and segmented thumbs turn to glass only while held (the lens).
   - **No glass on glass.** Glass can't see through other glass. What sits on a glass surface
     (sidebar rows and footer, a menu's items, a sheet's content) uses flat fills, never another
     `GlassContainer` or `GlassGroup`. Only a bar's own controls (a sheet's close and done) ride on glass.
   - **Clear glass is for media.** The theme's glass reads over anything. A local `tint={0}`
     (clear) goes only over photos and video, with bold content on it and a dark dim (about 35 %)
     where the media is bright.
2. **One primary action per view.** One `filled` button per view or dialog, at the end of the reading
   direction. Supporting actions `tonal`, cancel/secondary `text`. Destructive is `destructive`, never
   the default, and confirms.
3. **Related tools travel together.** One `ToolbarGroup` (bubble) per purpose: navigation/identity,
   title, page views, tools, page actions. Controls inside use `appearance="toolbar"`. When space runs
   out, overflow into a menu (`ActionsBar`; a `SegmentedControl` folds into its own), don't shrink or wrap.
   Two levels at most: a surface, then the bubbles on it, never a bubble inside a bubble. Content on a
   surface stays flat (a calendar heading is a plain row); bubbles on one surface share height and
   line up with its content. Example: `TemporalDialog` (top bar · calendars · action bar).
   - **One row, one height.** Every bubble, button, field and checkbox in a row (a toolbar, a dock)
     is as tall as the others. A checkbox in a dock or bar takes its count or name as `label` so
     the whole thing is one control of button height, never a bare mark beside loose text.
     Icon-only select-all is the exception: put a bare `Checkbox` directly in `ToolbarGroup`.
     The kit gives it exactly the icon button's square footprint; never wrap it in a sized spacer.
   - **One row, one icon size.** Icon buttons in a row are all the same size: the toolbar's
     (`appearance="toolbar"`, regular), never a smaller one beside a bigger one.
   - **Back leads.** A back button is the first control of the leading group; when the app shows a
     navigation bubble (menu toggle, logo) back joins that bubble at its start.
   - **Search ends the row.** `ToolbarSearch` is the last bubble of its toolbar: filters start the
     row (`children`), views and tools sit just before the search (`trailing`), and the open field
     grows toward the start over them.
   - **Rows don't wrap.** Actions that don't fit fold into a "…" bubble whose menu holds them
     (`ActionsBar`); `FilterBar` chips scroll sideways instead. A chip is one control with one short
     text (its value, or its name while unset); its secondary actions (clear, unpin) live in what it
     opens.
   - **Selection lines up.** A list's select-all checkbox sits in its top bar, and every row's
     checkbox sits in one column right under it. When selection is the row action, its checkbox
     spans the painted row, including the amount, status and padding. A navigable row gives the
     same area to its link. Independent actions such as an overflow menu have their own controls.
   - **One glass.** Every bubble paints the same material, edge and light. A bubble on its own is
     its own container; never give one a look of its own.
   - **Three groups on a phone.** A bar holds about three groups at phone width: navigation, the
     page's tools, its primary action. Views move to their own row under the page title and the
     rest folds into "…". A text button never shares a bubble with icon buttons; it gets its own.
   - **The dock is for actions.** A dock holds the task's actions (and a count or selection beside
     them), never views or filters. Views and filters stay with the content they change.
   - **Selected runs read as one block.** Selected rows next to each other alternate between two
     tints (14 % / 9 % primary) so each row stays distinct, lose the hairline between them, and
     only the run's outer corners are rounded: the first row rounds its top, the last its bottom,
     the ones between none. `ListSection` does this (its card supplies the outer corners); lists
     with their own rounded rows follow the same rule.
4. **Navigation, work, details: in that order.** Sidebar → content → inspector. As the screen shrinks:
   inspector → pane → sheet, sidebar → rail → hidden → drawer, the logo rises into the app bar, page
   views move to a row under the page title on phones, the page title collapses into the bar on scroll.
   Nothing disappears; it moves. Familiar controls keep their meaning: back goes back, close
   closes, swipe-back and Escape work, and they use the kit's back and close icons, never the
   words. Wide screens are not stretched phones: more on screen with fewer levels, keyboard
   shortcuts and context menus for frequent actions.
5. **Comfortable by default, dense on purpose.** Density is one app-wide `theme.density`
   (`comfortable` merchant apps, `compact` consoles, `thin` very dense tools). Comfortable is iOS's
   control sizes (capsule buttons 30 / 36 / 52, 44px toolbar bubbles, 54px list rows); compact steps
   one size down. Change a single size app-wide with `theme.metrics`, never one screen by hand. Touch
   keeps the look and reaches 44px: controls gain an invisible 44 × 44 hit area, layout untouched.
6. **Color means something.** Primary = main action, selection, focus. Red = destructive/error. Green =
   success. Everything else neutral. Never decorate with color; never rely on color alone. Brand through
   `theme.primary` / `palette`, not by painting components. Glass stays neutral: tint a control
   because it matters, not because it's the brand. Only the view's one `filled` action carries the
   tint, on its background, not its icon. Never tint several controls in one bar. Brand lives in
   the content: imagery, charts, illustration, type.
   Chrome stays neutral; color lives in content. Charts, badges and figure icons take the content
   tints (`--lab-tint-blue` … `--lab-tint-gray`, `Tint` / `tintVar` from `@feeef.dev/ui/charts`), which
   ignore the palette and never paint chrome.
7. **Motion explains change.** Springs for direct manipulation, short fades for presence
   (`Presence`). Never animate data being read or block input. Respect reduced motion and the app's ThemeConfig
   `motion` (`full`/`reduced`/`none`): read `prefersReducedMotion()` / `reducedMotionOf(context)`;
   a crossfade that replaces movement under reduced motion takes its length from `motionFade()` (0 under `none`).
   Under reduced motion slides and zooms become fades, springs lose their bounce, glass stops
   stretching, and nothing animates into or out of a blur. Every animation can be interrupted.
8. **Speak like a helpful colleague.** Sentence case. Buttons name the outcome ("Confirm order", not
   "Submit"). Errors say how to fix it, at the field. Limits are next steps ("Add funds"), not toasts.
9. **For everyone, in every language.** RTL is not a later mode: logical properties, mirrored
   directional icons (`lab-dir-flip`), check every screen in Arabic. Native elements, real labels,
   visible keyboard focus (the hugging `--lab-focus-ring-*` ring; fields tint their own edge), focus
   that returns. Don't lighten text or borders below the tokens. Text contrast is at least 4.5:1
   (3:1 from 18px or bold). Text grows with the person's setting up to 200 % (browser zoom, iOS
   Dynamic Type, Android font size): rows and buttons grow taller instead of clipping, side-by-side
   pieces stack. With reduced transparency or more contrast on, the kit's glass turns solid with an
   ink edge; your own colors must hold up there too.
10. **Configure, don't override.** Change the look only through `ThemeConfig` and tokens. Lay kit
    components out freely (position, gaps); never repaint them (color, radius, height, shadow). If the
    kit can't do something, extend the kit instead of hand-rolling a one-off. Inside an inset surface
    (segmented control, dock, a glass group of buttons) controls sit no farther apart than the inset
    around them: a 4px inset means a 4px gap.
    - **Nested corners are concentric.** A shape set close inside another (rows in a group, a thumb
      in its track, an image in a card) takes the outer radius minus the inset between them: an
      18px group with an 8px inset holds 10px rows. Capsules are half their height. A shape far
      from the outer corner keeps its own (a control's capsule), never an unrelated number.

## Choosing components (short)

| Need | Use | Not |
|---|---|---|
| The one main action | `Button variant="filled"` | two filled buttons side by side |
| Icon-only action | `IconButton` with `aria-label` | an unlabeled icon in a `<div>` |
| Navigate with button looks | `Button asChild` + your router link | `onClick={() => navigate()}` on a button |
| Switch views or modes (2–5), or filter a list by status (counts as `badge`; many take `overflow="scroll"`) | `SegmentedControl`, in a glass bubble when it floats, on a plain box in content; it folds into a menu when its row runs out of room | tabs drawn from buttons |
| Pick one of a few, all visible | `RadioGroup` | a select with 3 options |
| Pick one of many | `Select` | a long radio list |
| Independent on/off in a form | `Checkbox` | a switch that only applies on Save |
| Setting that applies immediately | `SlideSwitch` | a checkbox plus a Save button |
| Text | `TextField` (`hint`) | a label stacked above an input |
| Numbers people tweak | `NumberField` (drag, type `1250*3`) | a plain text input for a price |
| Bounded continuous value | `Slider` | a number field for 0–100% when feel matters |
| Dates and times | `DateField`, `DateRangeField`… | free text dates |
| A decision that blocks the task ("Delete order?") | `Alert` (title, message, 2–3 actions; cancel + destructive) | a popover, or a Modal with hand-made buttons |
| A short form that blocks the task (edit an address) | `Modal` (floating title + close, actions in a `PresentationDock`) | a full-width painted header and footer |
| Details of the thing the page is about, with the page still in view | `Sheet` with `regular: 'pane'` (beside the page; a bottom sheet below 720 automatically) | a modal that hides the page |
| An assistant or inspector the person keeps open next to the whole workspace (Flutter) | `Scaffold.endSide` (the sidebar's glass at the end; the page runs under it; drag its edge to resize; a `Sheet` on phones) | a hand-made `Row` beside the scaffold, or a `Sheet` pane that stops at the page |
| A short task about the page on a phone (filters, contact, quick edit) | `Sheet` (detents, `fit` for short forms; dialog when wide; `source` to grow out of its button) | a new page that loses the person's place |
| Results or tools that live over the page (a map's search and places) | `Sheet` with `peek`/`medium`/`large`, `dismissible={false}`, `backgroundInteraction`, `regular="card"` | a pane or a page that hides the map |
| Going deeper and coming back | `NavigationStack` + `NavigationPage` | swapping content with no back or swipe |
| Many items from one list, deeper pages inside its detail | `SplitView` (navigation stack on phones) | a modal per item |
| A chain of related records sharing space | `PanelHost` + independent `Panel` surfaces (stacked sheets on phones) | nested split views or independently managed floating panes |
| Rows that open, choose or show values | `ListSection` + `ListRow` | hand-made `<div>` rows |
| Sidebar destinations | `NavigationItem` (a regular-height button; icon and count in square slots) | list rows or hand-made links |
| An icon, count or chevron at the start or end of your own row or button | `SquareSlot` | a hand-sized icon box |
| Things that move because of the person | `LayoutGroup` (`data-lab-layout-id`) | teleporting cards |
| 2–5 top-level places on a phone | `TabView` (each tab its own stack) | a segmented control as app navigation |
| Quick per-row actions | `ListRow` `leadingActions`/`trailingActions` (also offered elsewhere) | swipe as the only way |
| Person-defined order | `ListSection onReorder` | up/down buttons on every row |
| Browsing a few items sideways | `Carousel` | auto-advancing slides |
| One component, any pane width | `AdaptiveStack`, `ViewThatFits`, `useSizeClass` | window media queries in components |
| Commands or choices behind a button | `MenuSurface` (a thick glass shape growing out of the button and collapsing back into it) | a popover with a column of buttons |
| Light, anchored, dismissable extra | `PopoverSurface` | a modal for a color picker |
| Task actions for the whole view | `Dock` (+ `ActionsBar`) | buttons scattered through content |
| Fresh data in a list people keep open | `ScrollArea onRefresh` (pull) + a Refresh button on the same `RefreshController` | pull as the only way to reload |
| Problem the user must act on | inline error or in-page notice with the next step | a toast that disappears |

## Layout recipe

One spacing rhythm: the shell gap **G** (`--lab-shell-gap`, 8px, `metrics.shellGap`) between every
chrome neighbour: window ↔ top bar ↔ panel ↔ sidebar items, toolbar groups (`--lab-toolbar-gap`), a
floating bar and its panel's sides (`--lab-toolbar-inset`), a `ScrollArea`'s floats and content and
its edges. Inside cards (list sections, dialog bodies) it's 16. Change G once in the theme; set
`toolbarGap`/`toolbarInset` only to break one away from it.

```
Provider (theme once)
└─ Scaffold
   ├─ side: ScaffoldSide → brand + toggle, ToolbarSearch filter, NavigationItem…, account/appearance at the bottom
   ├─ appBar: ScaffoldAppBar → bubbles: [nav/identity] title … [views] [tools] [page actions]
   ├─ children: page content on opaque surfaces (scrolls in the scaffold's ScrollArea)
   └─ bottom: Dock → task actions only (page views go under the title on phones)
```

Drill-down areas swap the scaffold's scroll area for a container (`renderViewport`).
Navigation sits in a glass sidebar by default on web and Flutter. The main viewport runs edge to edge, and secondary panels keep their own surfaces. Set `glassSidebar` to false for the inset content card. In that layout a React `PanelHost` can still use `contentSurface="none"`.
Toolbar controls always use `appearance="toolbar"` and regular sizing, including Refresh and Back;
never resize individual toolbar controls in app CSS or keep a legacy small icon beside Close.


```
Scaffold renderViewport
└─ SplitView                        (wide: list | detail · phones: one stack)
   ├─ list:   NavigationPage → ListSection → ListRow selected…
   └─ detail: NavigationPage (bar: back · title · actions, bottom: Dock) → deeper pages push
Sheet over any of it                (filters, contact, quick edits; recedes the scaffold)
Sheet regular=pane beside it        (an inspector; a bottom sheet on phones)
Scaffold endSide                    (Flutter: an assistant at the end edge, resizable, under the same glass)
```

Presentation surfaces share three parts (`@feeef.dev/ui/presentation`): `PresentationHeader`
(a plain-text title, then trailing and close bubbles in glass), `PresentationBody` (a ScrollArea that
hugs its content up to the room it has, or fills it) and `PresentationDock` (the actions). Alert,
Modal and Sheet (its pane too) are built from them; Flutter shows them from events with
`showAlert`, `showModal` and `showSheet`, which complete with the value passed to `Navigator.pop`.

## Physics

Direct manipulation follows the finger 1:1, releases with its velocity (`getVelocity(event time)`),
decides by momentum projection (`projectMomentum`), rubber-bands at limits and settles on springs
(`SPRINGS`: smooth for layout, snappy for small changes, release after drags). Only transform and
opacity animate; layout switches once at rest. Gestures never replace a visible control.

## Page speed (web)

Measured on the Helium storefronts (Lighthouse mobile, 78–94 → 92–100); the same rules hold for
any page built with the kit.

- **One priority image.** Only the page's largest above-the-fold image (its LCP) gets
  `<Image priority>` (eager, `fetchpriority=high`); everything else stays lazy. Ten "high" images
  compete for bandwidth and the hero arrives last. A preload for it must name the same
  `srcset`/`sizes` the `<picture>` uses, or the browser downloads two files.
- **Reserve every box.** Images carry `width`+`height` or an `aspect-ratio` container, including
  the `<picture>` wrapper when the `<img>` is sized in %, so nothing shifts when the file lands (CLS).
- **No binary in CSS or HTML.** Never inline images as `data:` URIs over a few KB; serve them as
  cacheable files (AVIF/WebP). Inline SVG repeated on a page gets integer coordinates or a `<use>`.
- **Fonts:** WOFF2 subsets with `unicode-range` and `font-display: swap` (the kit's `Provider`
  ships these); never whole TTF files.
- **Below the fold:** long marketing sections take `content-visibility: auto` with a
  `contain-intrinsic-size`, except around sticky elements and forms.
- **Scripts that hydrate after paint** load at low priority (`modulepreload` with
  `fetchpriority="low"`) so they never delay the first frame.
- **Load animations stay compositable:** transform and opacity only. Never animate `filter: blur`,
  `box-shadow` or `background-position` on large or LCP elements; the hero appears without a
  blur-in. Every decorative loop respects reduced motion.

## Before shipping a screen

- One filled action; destructive actions confirm; nothing important only on hover.
- No hand-made bars, spacers, paddings for floats, or repainted kit components.
- Chrome gaps come from G (`--lab-shell-gap`), never a literal 12/16/24.
- Every field has a `hint`; every error says how to fix it; every icon button has a name.
- Checked in light, dark, Arabic (RTL), a 360px phone and the app's density.
- Glass only on controls and navigation, nothing glass on glass, one tinted action, nested corners
  concentric.
- Checked with reduced transparency, more contrast, reduced motion and the largest text size.
- An app that lives in a frame (a preview, an embed) is wrapped in `FloatingBoundary`, so menus and
  popovers never leave it.
- Empty, loading and error states each offer a next step.
- Keyboard: Tab order follows the reading order, focus is visible and returns after dialogs.

Menus are glass container shapes (`GlassContainer material="menu"` / `GlassKind.menu`): thicker
than toolbar glass so their text reads over anything, with the container's hairline, moving light
and lens. A menu grows out of its button as a droplet and collapses back into it as a teardrop, the
button giving way and catching it. Never paint your own menu glass or morph: use `MenuSurface`.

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

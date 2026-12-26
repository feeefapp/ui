# Designing with @feeef.dev/ui

Read this before building or changing a screen. It ships with the package, so point your coding
agent at `node_modules/@feeef.dev/ui/DESIGN.md`. The docs' Guidelines show the same rules with live
examples.

## Philosophy

**The work is the interface.** Merchants, confirmation agents and couriers use Feeef apps all day,
often on a phone, often in Arabic, often in a hurry. They come to confirm an order, not to use our
UI. Five beliefs follow:

- **The work comes first.** Orders, products and numbers get the space and the contrast. Everything
  else floats lightly over them, or isn't there.
- **One way to do each thing.** The same action is the same control, in the same place, at the same
  size, in every app. Hands learn it once.
- **Things move; they don't vanish.** A smaller screen, a new page or a closed panel shows where
  things went.
- **Fast is part of the design.** It answers at once on a cheap phone and a slow network. A beautiful
  effect that costs a frame is a bug.
- **Everyone, from the start.** Arabic, keyboard, large text and dark mode are the first version, not
  a later one.

### How to decide

1. Say what the person came to do, in one sentence.
2. Remove what doesn't help that sentence.
3. Take the page pattern (Layout recipe), then the component (Choosing components).
4. Configure it with props and theme. Don't repaint it.
5. Still missing something? Add it to the kit, for every app.

When two rules pull apart, the earlier one wins: don't lose the person's work → let them read it → let
them act fast → stay consistent → look good.

## Principles

### 1. Content first; chrome floats

Content sits on opaque surfaces: the page, cards, dialogs. Tools float over it on glass: the app bar,
docks, the sidebar, menus. `ScrollArea` keeps room for them and fades content underneath; never stack
fixed header bars. Titles are plain text, never bubbles. Remove chrome before adding it.

- **Glass is for controls and navigation.** Lists, cards, images, backgrounds and blocks of text are
  never glass. Sliders, switches and segmented thumbs turn to glass only while held.
- **No glass on glass.** Sidebar rows, menu items and sheet content use flat fills. Only a bar's own
  controls (a sheet's close and done) ride on glass.
- **Clear glass is for media.** `tint={0}` only over photos and video, with bold content on it and a
  dark dim (about 35 %) where the media is bright.

### 2. One primary action per view

One `filled` button per view or dialog, at the end of the reading direction. Supporting actions are
`tonal`; cancel is `text`. `destructive` is never the default, and it confirms.

### 3. Related tools travel together

One `ToolbarGroup` (bubble) per purpose: navigation, page views, tools, page actions. Controls
inside use `appearance="toolbar"`. Two levels at most: a surface, then the bubbles on it.

- **One row, one height, one icon size.** Every bubble, button, field and checkbox in a row matches.
  A checkbox in a bar takes its count or name as `label`. A bare select-all `Checkbox` goes straight
  into the `ToolbarGroup`, without a sized wrapper.
- **Back leads, search ends.** Back is the first control of the leading group. `ToolbarSearch` is the
  last bubble; filters start the row (`children`), views and tools sit before the search (`trailing`).
- **Rows don't wrap.** What doesn't fit folds into a "…" menu (`ActionsBar`, `SegmentedControl`);
  `FilterBar` chips scroll sideways. A chip is one control with one short text.
- **Three groups on a phone:** navigation, tools, the primary action. A text button never shares a
  bubble with icon buttons.
- **The dock is for the task's actions**, with a count beside them. Views and filters stay with the
  content they change.
- **Selection lines up.** Select-all sits above a single column of row checkboxes. Neighbouring
  selected rows read as one block (`ListSection` does this). A row's whole area is its target;
  independent actions get their own control.

### 4. Navigation, work, details: in that order

Sidebar → content → inspector. As the screen shrinks: inspector → pane → sheet; sidebar → rail →
drawer; the logo rises into the app bar; page views move under the page title; the title collapses
into the bar on scroll. Nothing disappears.

Familiar controls keep their meaning: back goes back, close closes, swipe-back and Escape work, with
the kit's icons rather than words. A wide screen is not a stretched phone: show more with fewer
levels, and add shortcuts and context menus for frequent actions.

### 5. Comfortable by default, dense on purpose

Density is one app-wide `theme.density`: `comfortable` for merchant apps, `compact` for consoles,
`thin` for very dense tools. Change a single size with `theme.metrics`, never one screen by hand. On
touch the look stays and every control still reaches 44 px.

### 6. Color means something

Primary is the main action, selection and focus. Red is destructive or an error, green is success,
the rest is neutral. Never rely on color alone. Brand comes from `theme.primary` and from content
(images, charts, type), not from painting components; tint only the view's one filled action.
Charts, badges and figure icons use the content tints (`Tint` / `tintVar` in `@feeef.dev/ui/charts`),
which never paint chrome.

### 7. Motion explains change

Springs for things a person moves; short fades for things that appear. Never animate data being
read, never block input, and let every animation be interrupted. Under reduced motion slides and
zooms become fades. Read it with `useReducedMotion()` (Flutter `reducedMotionOf(context)`) and
take fade lengths from `motionFade()`.

A drag follows the finger 1:1, keeps its speed on release and settles on a spring (`SPRINGS`). Only
transform and opacity animate; layout changes once, at rest. A gesture never replaces a visible
control.

### 8. Speak like a helpful colleague

Sentence case. Buttons name the outcome: "Confirm order", not "Submit". Errors say how to fix it, at
the field. A limit is a next step ("Add funds"), not a toast.

### 9. For everyone, in every language

Logical properties, mirrored directional icons (`lab-dir-flip`), every screen checked in Arabic.
Native elements, real labels, visible focus that returns where it came from. Contrast at least 4.5:1
(3:1 from 18 px or bold): don't lighten text or borders below the tokens. Text grows to 200 %
without clipping. With reduced transparency or more contrast the kit's glass turns solid; your own
colors must hold up there too.

### 10. Configure, don't override

Change the look through `ThemeConfig` and tokens only. Place kit components freely; never repaint
them (color, radius, height, shadow). If the kit can't do it, extend the kit.

- **Nested corners are concentric.** A shape close inside another takes the outer radius minus the
  inset: an 18 px group with an 8 px inset holds 10 px rows. Capsules stay half their height.
- **Gaps never exceed the inset** inside a surface: a 4 px inset means a 4 px gap.

## Sidebar

The sidebar answers two questions: where am I, and where can I go. Nothing else lives there.

```tsx
<ScaffoldSide
  leading={<ScaffoldSideHeader><Brand /></ScaffoldSideHeader>}
  trailing={<><AccountRow name={user.name} detail={user.email} actions={…}>…</AccountRow><StoreMenu /></>}
>
  <NavigationList label="Store">
    <NavigationItem label="Home" icon={<F7House />} active asChild><Link to="/" /></NavigationItem>
    <NavigationGroup label="Orders" icon={<F7Bag />} active={inOrders}>…</NavigationGroup>
    <NavigationSection label="Settings">…</NavigationSection>
  </NavigationList>
</ScaffoldSide>
```

- **It adapts by itself.** Rows become icons with tooltips in the rail, groups open beside their icon,
  and choosing a page closes the drawer. Don't compute `rail` or close the drawer in the app.
- **Up to seven rows: a flat list.** More: `NavigationSection` headings. A destination with pages of its
  own: `NavigationGroup`, one level deep, two at the very most.
- **Order by use**, not by alphabet or team. The page people open most is first. Settings are last.
- **Top-level rows have an icon, nested rows don't.** One distinct icon each: the rail shows
  nothing else.
- **Labels are nouns of one or two words.** Counts go in `trailing`, and only when they ask for work.
- **Exactly one row is active.** The kit marks it, opens its group and scrolls it into view.
- **Rows are links** (`asChild` with your router, or `href`), so a page can open in a new tab.
- **Actions don't live here.** "New order" goes in the dock. Views of the same records are a
  `SegmentedControl` or `FilterBar` on the page.
- **Header, list, footer.** Brand and toggle on top, a filter (`ToolbarSearch collapsible={false}`)
  only when the list is longer than the screen. At the bottom `AccountRow` (its menu holds settings and
  "Sign out"; language and theme beside it), then a `NavigationTile` that switches store or project.
- **One look in every app.** Rows, marker, corners and colours come from the kit. Never restyle
  `.lab-navigation-*` in an app.

## Layout recipe

One spacing rhythm: the shell gap **G** (`--lab-shell-gap`, 8 px) between every chrome neighbour: the
window, top bar, panels, sidebar, toolbar groups, and a `ScrollArea`'s floats and edges. Inside cards
it's 16. Change G once in the theme.

```
Provider (theme once)
└─ Scaffold
   ├─ side: ScaffoldSide → header, NavigationList, account
   ├─ appBar: ScaffoldAppBar → [navigation] title … [views] [tools] [page actions]
   ├─ children: the page (scrolls in the scaffold's ScrollArea)
   └─ bottom: Dock → the task's actions
```

The sidebar is glass and the page runs edge to edge. `glassSidebar={false}` gives an inset content
card instead; there a `PanelHost` sets `contentSurface="none"`.

Areas that drill down swap the scroll area for a container (`renderViewport`):

```
Scaffold renderViewport
└─ SplitView                        (wide: list | detail · phones: one stack)
   ├─ list:   NavigationPage → ListSection → ListRow selected…
   └─ detail: NavigationPage (bar: back · title · actions, bottom: Dock) → deeper pages push
Sheet over any of it                (filters, contact, quick edits)
Sheet regular=pane beside it        (an inspector; a bottom sheet on phones)
Scaffold endSide                    (an assistant at the end edge, resizable)
```

`Alert`, `Modal` and `Sheet` share three parts (`@feeef.dev/ui/presentation`): `PresentationHeader`,
`PresentationBody` and `PresentationDock`. Flutter opens them with `showAlert`, `showModal` and
`showSheet`.

### Open over, never away

Tapping a record another page mentions (the order of a conversation, the customer of an order, the
payment of a receivable) opens it **over** that page. The page stays mounted underneath, with its
scroll, its selection and what was typed in it.

- Wide screens: a pane at the end (`Sheet regular="pane"`, or a `Panel` in a `PanelHost`). Phones: a sheet.
- From inside a pane, the next record opens on top of it. Don't close the first one.
- Cancel, Save, close, Escape and a swipe down go back exactly one level. The page underneath then
  reads again what may have changed.
- Changing the route is for places: the sidebar, "See all", a link the person shares. A record tapped
  in passing is not a place. A route change from inside a pane closes the panes first.

The test: open it, cancel, and you are where you were. Landing on a list you did not come from is a bug.

## Choosing components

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
| An assistant or inspector the person keeps open next to the whole workspace | `Scaffold endSide` (the sidebar's glass at the end; the page runs under it; drag its edge to resize; a `Sheet` on phones) | a hand-made `Row` beside the scaffold, or a `Sheet` pane that stops at the page |
| A short task about the page on a phone (filters, contact, quick edit) | `Sheet` (detents, `fit` for short forms; dialog when wide; `source` to grow out of its button) | a new page that loses the person's place |
| Results or tools that live over the page (a map's search and places) | `Sheet` with `peek`/`medium`/`large`, `dismissible={false}`, `backgroundInteraction`, `regular="card"` | a pane or a page that hides the map |
| Going deeper and coming back | `NavigationStack` + `NavigationPage` | swapping content with no back or swipe |
| Many items from one list, deeper pages inside its detail | `SplitView` (navigation stack on phones) | a modal per item |
| A record another page mentions (an order in a conversation) | the app's opener for that record, or a `Sheet` with `regular: 'pane'`, over the page | a route change to the record's own page |
| A chain of related records sharing space | `PanelHost` + independent `Panel` surfaces (stacked sheets on phones) | nested split views or independently managed floating panes |
| Rows that open, choose or show values | `ListSection` + `ListRow` | hand-made `<div>` rows |
| Sidebar pages | `NavigationItem` in a `NavigationList` | list rows, hand-made links, a copy per router (use `asChild`) |
| A sidebar destination with pages of its own | `NavigationGroup` | an accordion, or icons on every nested row |
| Who is signed in, and their menu | `AccountRow` | a `NavigationItem` with an avatar, or a hand-made dropdown |
| The store, project or workspace switcher | `NavigationTile` in a `DropdownMenu.Trigger` | a `Select` in the header |
| A run of related sidebar rows | `NavigationSection` | a hand-styled heading |
| The field that filters a sidebar | `ToolbarSearch collapsible={false}` | a bare input, or a search button that has to be opened |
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

- You can say its task in one sentence, and one filled action does it.
- Every state is designed: empty, loading, error. Each offers a next step.
- Destructive actions confirm; nothing important appears only on hover.
- No hand-made bars, spacers for floats or repainted kit components. Chrome gaps come from G.
- Glass only on controls and navigation, nothing glass on glass, nested corners concentric.
- Every field has a `hint`, every error says how to fix it, every icon button has a name.
- Checked in light, dark, Arabic, on a 360 px phone, and in the app's density.
- Checked with the largest text, reduced motion, reduced transparency and more contrast.
- Keyboard: Tab follows the reading order, focus is visible and returns after dialogs.
- An app inside a frame (a preview, an embed) is wrapped in `FloatingBoundary`.

# Dialogs, sheets, menus and scrolling

## Dialogs and sheets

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

## Menus and floating panels

Menus are glass container shapes (`GlassContainer material="menu"` / `GlassKind.menu`): thicker
than toolbar glass so their text reads over anything, with the container's hairline, moving light
and lens. Never paint your own menu glass: use `MenuSurface`.

Menus and floating panels (`src/menu`, `flutter/lib/menu`): a list of commands or choices behind a
button is a `MenuSurface` (asChild on the Radix content): a `GlassContainer` with `material="menu"`
(Flutter `GlassKind.menu`; `GLASS_MENU` in material.ts: the full regular material veiled ≥ 88 %,
blurred ≥ 20 px, deeper shadow; hairline, pointer light and lens as all container glass) holding one
`motion: 'follow'` shape that fills it (`SurfaceGlass`, shared with `PopoverSurface`).

Menus and popovers come and go in place, glass and content together: in 140 ms from scale .97, out
100 ms to .985, about their centre; submenus at once; reduced motion only fades. Scale and opacity
only, so nothing is laid out or measured per frame. Never fly, grow or reshape the glass. Opacity goes
on each painted part, never on an ancestor of the glass: that stops the backdrop blur, which then snaps
in as the fade ends. Web: `lab-float` in `glass/surface-glass.css`; a surface Radix unmounts at once
(Select) is held for `floatExitMs`. Flutter: `AnchoredPanel` runs it and `SurfaceGlass` paints it
through `PanelFade`. Never mark a closing menu `inert` (its glass would die; a closing surface already
takes no pointer), and menu rows show focus with their highlight fill, never a ring.
It supplies the Radix placement (cover offset, align, collision padding and boundary); don't set those
on the content. Forms and pickers stay on `PopoverSurface`. Every floating panel respects the app's
bounds: pass `useFloatingBoundary()` as portal container and `collisionBoundary`; apps in a frame wrap
themselves in `FloatingBoundary`. In Flutter every popup lays out in `AnchoredPanel` (inside the
hosting overlay above the keyboard, flip, shift, max extent, follows scrolling); on the web
`useKeepInView` (`src/menu/keep-in-view.ts`, inside `MenuSurface` and `PopoverSurface`) finishes what
Radix leaves off screen, as it only flips and slides along the trigger. A panel over its trigger slides
and never flips; one beside it slides over it below 320 px of room. Size content with
`--lab-float-height`/`--lab-float-width`, never Radix's `available` variables. Submenus open on a mouse
at rest (`Submenu`/`SubmenuTrigger`, Flutter `HoverIntent`), never on a passing one. Never position a popup with
`CompositedTransformFollower` or screen maths. A bubble in an overlay opened from inside another bubble
(a menu from a toolbar button) belongs to its own container, not the opener's (`_InsideBubble.registry`).

## Containers and physics

Containers and physics (`src/containers`, `src/physics`): navigation stack, sheet, split view and
layout transitions share one physics core (analytic springs with velocity, pan recognizer, momentum
projection, rubber band). Gestures write transform/opacity/clip-path only and track velocity with
event timestamps; layout changes happen once at rest. Pure geometry lives in `*-model.ts` with tests
in `tests/physics.test.ts` and `tests/containers.test.ts`. Never hand-roll a drag or a page
transition in a feature: extend these.

## Scrolling surfaces

A bounded scrolling surface is a `ScrollArea` filling the nearest closed or bordered container. Controls
float in its `top`/`bottom` slots, which reserve their measured height plus twice the edge gap: never a
fixed spacer. A menu with a search field or an action dock uses the same contract. Never nest scroll
containers for one task, and never restore a separate header row above the scroll area.

## The on-screen keyboard (Flutter)

`KeyboardScope` (`flutter/lib/platform/keyboard_scope.dart`) sits once in the app's `builder` and owns
the keyboard for everything below. Surfaces only respect `MediaQuery.viewInsets`; none hides the
keyboard on scroll or sets `keyboardDismissBehavior` itself, or it fights the finger.

- iOS: `FeeefUiPlugin` lends the pan of an unseen `UIScrollView` (`keyboardDismissMode = .interactive`)
  to the Flutter view, so UIKit moves the real keyboard. It follows only once a vertical scroll view
  really scrolled under the finger: a sheet pulled down by its content leaves the keyboard alone.
- The engine only knows where the keyboard will rest, and guesses the way there. The scope reads the
  layout guide at the start of each frame (a direct call, not a message) and overrides `viewInsets`
  with it for every movement: opening, closing and under the finger.
- The field typed into is kept clear of the rising keyboard and of the floats of its scroll view.
- A tap outside a field hides the keyboard; the end of a drag does not.
- A `Sheet` takes its new room in the same frame, so its top edge stays put while its content grows.
- A list hanging from its bottom edge (a chat) moves with its room. The scope takes that part out of its
  scroll offset, or it would move twice.
- `TabView` reads `KeyboardScope.of`: its bar keeps its place on the screen, and floats above it glide
  to the keyboard through `ScrollExtraBottom.presence`.

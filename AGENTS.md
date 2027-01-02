# Working on @feeef.dev/ui

The single source of the Feeef UI kit, for React (`src/`) and Flutter (`flutter/`). Apps install it from
git. [DESIGN.md](DESIGN.md) says how screens should be; this file says how the code should be.

## The change, step by step

1. Look for what exists: the docs (`npm run docs`), then `git grep` in `src/`.
2. Edit `src/`, and the Flutter twin in `flutter/lib/` (same name, same props, same behavior).
3. Test the logic in `tests/` (Flutter: `flutter/test/`).
4. Update the component's docs page and examples (`docs/README.md`), both `.tsx` and `.dart`.
5. Add a line to `flutter/CHANGELOG.md` under Unreleased (it covers both kits). A rename or removal says
   what replaces it.
6. Look at it: light, dark, Arabic, phone width. Then `npm run check`.
7. Release with `npm run release -- patch|minor|major`, push the tag, bump the consumers.

`dist/` is committed, because consumers install from git. `npm run check` fails when it is stale.

## Code style

- **Least code that is clear.** Reuse a kit part before writing one. Delete what nothing imports.
- **One job per file**, about 300 lines at most. A component that grows gets a folder: the component,
  its parts, its `*-model.ts`. `workspace/scaffold*.tsx` and `navigation/` are the examples to copy.
- **Pure logic apart.** Geometry, layout and rules are plain functions in `*-model.ts` (or a named file)
  with tests; components only wire them to the DOM.
- **No legacy.** No aliases, deprecated props or second code paths. Rename everywhere, say so in the
  changelog, and let consumers move when they bump.
- **Names have no prefix**: `Button`, `useTheme`, not `LabButton`. Only CSS classes (`.lab-*`), tokens
  (`--lab-*`), data attributes (`data-lab-*`) and message keys (`lab.*`) carry one.
- **Comments say why**, in one or two plain sentences. No history, no restating the code.

## Component API

- Props describe meaning (`active`, `variant`), not looks (`green`, `bigger`). Every public prop has a
  one-sentence JSDoc: the API tables are made from it.
- **The right thing happens by default.** A part reads its surroundings from context (a sidebar row
  knows it is in a rail) instead of asking every app for a flag. A prop can still override it.
- Controlled and uncontrolled both work: `value`/`onValueChange`, `open`/`defaultOpen`/`onOpenChange`.
- `asChild` for anything that can be a link, so any router works. The kit never imports a router,
  Next.js or Inertia; locale, storage, clipboard and URLs come through `Provider` and `Services`.
- Compose with children and slots before adding a prop. Three booleans that exclude each other are
  one prop.
- State lives where it is used. Context is only for what a subtree shares.
- Modules with hooks start with `'use client'`.

## CSS

- Tokens only: `--lab-*` colors, control sizes and `--lab-space-*`, `var(--lab-radius-*)` or
  `calc(Npx * var(--lab-corner-scale, 1))`. A capsule uses `--lab-capsule-scale` with
  `corner-shape: var(--lab-corner-shape-capsule)`. Never a literal color, height or radius.
- A component's CSS sits next to it and is imported by it. No class-name inference in JS: use
  `data-*` attributes for state.
- Logical properties only (`inline-start`, not `left`).
- Two values that must agree share one variable.
- Animate transform and opacity only, never `filter`, `box-shadow` or a size on a large area.
- Never write `backdrop-filter` or a painted rim: glass comes from `GlassContainer`, `ToolbarGroup`,
  `Dock`, `MenuSurface` and `Scaffold`.

## Words

Every visible or spoken string, `aria-label` included, is a `lab.*` key in `src/messages.ts`, in
English, Arabic and French. `tests/messages.test.ts` checks that the languages match and that no
component hard-codes an accessible name. Flutter reads the same keys (`flutter/tool/generate_i18n.ts`).

## Behavior that must not regress

- **Native first.** Inputs, buttons, links and dialogs own their semantics, focus and keyboard.
- **Reduced motion** is one flag, `ThemeConfig.motion` made stricter by the system. Read it with
  `useReducedMotion()`, `motionOf()` or `reducedMotionQuery()` (Flutter `reducedMotionOf(context)`), never
  with `matchMedia` or `MediaQuery` directly. Under `none` no loop runs.
- Browser zoom, forced colors, reduced transparency and opaque fallbacks keep working.
- **Speed.** Gestures write transform, opacity or clip-path and change layout once, at rest. Never
  hand-roll a drag or a page transition: extend `src/physics` and `src/containers`. Images use `Image`,
  fonts stay WOFF2 subsets, no `data:` image over a few KB. The rules are in DESIGN.md "Page speed".
- A regression gets a shared test first, then the fix in the kit, not in one app.

## Read before you touch

| Area | Read |
|---|---|
| Glass, corners, rim light, the selection lens | [docs/engineering/glass.md](docs/engineering/glass.md) |
| Dialogs, sheets, menus, gestures, scrolling | [docs/engineering/surfaces.md](docs/engineering/surfaces.md) |
| Fields, checkboxes, sliders, dates, filters, toolbars | [docs/engineering/controls.md](docs/engineering/controls.md) |
| The image editor and its saved document | [docs/engineering/image-editor.md](docs/engineering/image-editor.md) |
| The scaffold and sidebar | `src/workspace/scaffold*.tsx`, `src/navigation/`, DESIGN.md "Sidebar" |
| The docs site | [docs/README.md](docs/README.md) |

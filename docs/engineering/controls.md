# Fields, selection and toolbars

## Fields

- General text fields are `TextField` with an integrated floating label: `hint`, outlined by default,
  `labelStyle="inside"` only on purpose. Never a label stacked above an input, never `TextField` or
  `Select` inside a `Label`. Placeholders show only in fields without a hint.
- The native `input`, `textarea` or select trigger fills the whole visible field and owns its outer
  border and focus ring. Icons and affixes overlay it with measured logical padding and let clicks
  through; independent actions keep their own focus. No wrapper clicks or pseudo-element hit areas.
- `FieldShell` draws every field's decoration (icons, helper and error text, sizes, label). Behavior
  stays in the control that owns it. Field chrome follows the UI direction, even when the text's own
  direction differs.
- `Button`, `TextField` and `Select` share `ControlVariant` and the recipes in `control-variants.css`:
  filled, tonal, elevated, outlined, text (plus ghost and destructive for buttons).
- Unpainted editors and composers use `RawInput`; `autoResize={false}` only for an editor that measures
  itself.
- `Select` menus open over the field and inherit its direction.

## Checkbox, radio, switch, slider

- `Checkbox`, `Radio` and `RadioGroup` keep native inputs, label hit areas and keyboard behavior.
  `indeterminate` is a partial selection. App CSS may place them, never resize or replace their marks.
- `Slider` and `SlideSwitch` share one damped spring for fill, thumb and shape: don't stack easing
  timelines. Domain controls use `renderFill` / `renderThumb`; `onValueChange` previews,
  `onValueCommit` runs the expensive part. `SlideSwitchIndicator` is the non-interactive one for menus.
- A selection row is a `Checkbox` whose label holds the whole row; a navigation row is a `ListRow` with
  a row-level link. Check clicks on the leading mark, the trailing value and the empty padding.

## Dates and times

`TemporalField` and its six typed wrappers reuse `FieldShell`, `TemporalFilterEditor` and
`filters/temporal.ts`; never fork the calendar, validation or presets. Input is selection first
(presets, calendar, hour and minute menus); typing is optional. Local ISO values stay separate from
what is shown; the query owner converts time zones. Keep draft Apply/Cancel, native validity and focus
return, and test boundaries, open ranges and overnight ranges.

## Filters

`FilterBar` takes injected query behavior. A pin and its value are independent: clearing keeps the pin
with a null value, unpinning removes the shortcut and not the query. Enum values edit in a small
searchable popover from the chip; dialogs are for ranges and custom editors.

## Toolbars

- Toolbar controls use `appearance="toolbar"` and the regular size, so Refresh, Filter, Close, Back and
  selection match at every density. A bare `Checkbox` has exactly an icon button's footprint.
- Bubbles fit their content; the free space is between groups. Keep the width a group is given apart
  from the width it paints, or overflow stops responding.
- A change to a toolbar is checked with `tests/toolbar-workspace-browser.*` at desktop and phone, light
  and dark, and RTL.

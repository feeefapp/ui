# Image editor

One editor in two languages: `src/image-editor` (React) and `flutter/lib/image_editor` (Flutter). Files have the
same names and the same jobs; a change in one goes in the other.

| File | Job |
|---|---|
| `document` | The edit document: types, defaults, reading a saved one |
| `geometry` | Crop, turn, handles and hit tests, no drawing |
| `controller` | The document being edited, selection, undo |
| `filters`, `grader` | Colour: the numbers, and the shader that applies them |
| `paint`, `text-layout` | Draws layers, on the screen and in the finished picture |
| `pictures` | Loads pictures, keeps new ones, renders the result |
| `stage` | The photo on screen: fingers, mouse, keyboard |
| `panels`, `layer-panel`, `image-editor` | The tools around it |

Rules:

- The photo is never changed. Every edit is in the document, and the finished picture is drawn from it by the same
  code that draws the screen.
- The editor knows nothing about stores, accounts or upload: `onPickImage`, `onAi`, `loadPicture` and
  `EditResult.save` are the app's.
- New tools add a layer type or a document field, never a picture baked in on the way.

## Document, version 1

Plain JSON. Lengths are in the photo's own pixels, the origin is its centre, angles are degrees clockwise.

```json
{
  "version": 1,
  "photo": { "source": "https://…/shoe.jpg", "width": 1600, "height": 1200 },
  "frame": {
    "turns": 0, "flip": false, "angle": 0,
    "crop": { "x": 0, "y": 0, "width": 1200, "height": 1200 },
    "ratio": 1, "pad": false
  },
  "background": null,
  "adjust": { "brightness": 0.2 },
  "filter": { "id": "golden", "strength": 1 },
  "layers": []
}
```

- `frame`: mirrored first, then quarter `turns`, then `angle` (-45 to 45). `crop` is in the turned photo. `ratio` holds
  the crop's shape. With `pad` the crop may be larger than the photo and `background` shows around it.
- `adjust`: `brightness`, `contrast`, `saturation`, `warmth`, `shadows`, `highlights` from -1 to 1; `sharpness`, `fade`,
  `vignette` from 0 to 1. Only what was moved is written.
- `layers`, back to front. Each has `id`, `x`, `y` (its centre), `rotation`, `scale`, `opacity`, and when set `hidden`
  and `locked`:

| `type` | Fields |
|---|---|
| `text` | `text`, `size`, `font`, `weight`, `color`, `accent`, `style`, `align`, `width` (null: no wrapping) |
| `emoji` | `text`, `size` |
| `image` | `source`, `width`, `height`, `radius` (0 to 0.5 of the shorter side) |
| `shape` | `kind` (`arrow`, `line`, `rect`, `ellipse`), `width`, `height`, `bend`, `color`, `stroke`, `filled` |
| `drawing` | `strokes`: `brush` (`pen`, `marker`, `neon`, `eraser`), `color`, `width`, `points` (x, y, x, y…) |

A `source` is an address, or `asset:<id>` for a new picture still in memory. `EditResult.save(upload)` uploads those
and returns a document with addresses only: never store one that still has an `asset:`.

Reading is forgiving: a missing or wild value takes its default and an unknown layer is left out. A document with
another `version` reads as null. Raise the version only when an old editor would draw the new document wrongly.

Keep documents private. The photo they name is the uncropped original, which may show what was cropped or covered.

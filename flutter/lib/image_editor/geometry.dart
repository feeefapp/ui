/// Where things are: the photo's own space (see document.dart), the kept frame, and the screen.
/// Pure; twin `geometry.ts`.
library;

import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui';

import 'document.dart';

const _rad = math.pi / 180;

/// x' = a x + c y + e, y' = b x + d y + f.
class Affine {
  const Affine(this.a, this.b, this.c, this.d, this.e, this.f);
  const Affine.shift(double x, double y) : this(1, 0, 0, 1, x, y);

  /// Moves to [x], [y], turns by [rotation] degrees and scales; [mirror] flips left to right first.
  factory Affine.place(
    double x,
    double y,
    double rotation,
    double scale, {
    bool mirror = false,
  }) {
    final cos = math.cos(rotation * _rad) * scale;
    final sin = math.sin(rotation * _rad) * scale;
    return mirror
        ? Affine(-cos, -sin, -sin, cos, x, y)
        : Affine(cos, sin, -sin, cos, x, y);
  }
  final double a, b, c, d, e, f;

  /// [n] first, then this.
  Affine operator *(Affine n) => Affine(
    a * n.a + c * n.b,
    b * n.a + d * n.b,
    a * n.c + c * n.d,
    b * n.c + d * n.d,
    a * n.e + c * n.f + e,
    b * n.e + d * n.f + f,
  );
  Affine get inverse {
    final det = a * d - b * c;
    return Affine(
      d / det,
      -b / det,
      -c / det,
      a / det,
      (c * f - d * e) / det,
      (b * e - a * f) / det,
    );
  }

  Offset at(double x, double y) => Offset(a * x + c * y + e, b * x + d * y + f);
  Offset call(Offset p) => at(p.dx, p.dy);

  /// How much larger it makes things.
  double get scale => math.sqrt(a * a + b * b);

  /// For [Canvas.transform].
  Float64List get storage => Float64List(16)
    ..[0] = a
    ..[1] = b
    ..[4] = c
    ..[5] = d
    ..[10] = 1
    ..[12] = e
    ..[13] = f
    ..[15] = 1;

  static Affine lerp(Affine p, Affine q, double t) => Affine(
    p.a + (q.a - p.a) * t,
    p.b + (q.b - p.b) * t,
    p.c + (q.c - p.c) * t,
    p.d + (q.d - p.d) * t,
    p.e + (q.e - p.e) * t,
    p.f + (q.f - p.f) * t,
  );
}

/// -180 to 180.
double normalAngle(double degrees) => (degrees + 180) % 360 - 180;

double frameAngle(EditFrame frame) => frame.turns * 90 + frame.angle;

/// The photo's size once it is turned.
Size turnedSize(EditDocument doc) => doc.frame.turns.isOdd
    ? Size(doc.photo.height, doc.photo.width)
    : Size(doc.photo.width, doc.photo.height);

/// From the photo to the turned photo, both centred on the photo's centre: what the crop is
/// measured in.
Affine turnMatrix(EditFrame frame) =>
    Affine.place(0, 0, frameAngle(frame), 1, mirror: frame.flip);

/// From the photo to the kept picture, whose top left is 0, 0.
Affine frameMatrix(EditFrame frame) {
  final crop = frame.crop;
  return Affine.shift(crop.width / 2 - crop.x, crop.height / 2 - crop.y) *
      turnMatrix(frame);
}

/// A layer as the kept picture shows it. Words and pictures are never mirrored; drawings and
/// arrows turn with the photo.
class Placed {
  const Placed(
    this.x,
    this.y, {
    this.rotation = 0,
    this.scale = 1,
    this.mirror = false,
  });
  final double x, y, rotation, scale;
  final bool mirror;
  Affine get matrix => Affine.place(x, y, rotation, scale, mirror: mirror);
  Placed to(double x, double y, {double? rotation, double? scale}) => Placed(
    x,
    y,
    rotation: rotation ?? this.rotation,
    scale: scale ?? this.scale,
    mirror: mirror,
  );
}

Placed place(EditLayer layer, EditFrame frame) {
  final at = frameMatrix(frame).at(layer.x, layer.y);
  final turn = frameAngle(frame);
  return Placed(
    at.dx,
    at.dy,
    scale: layer.scale,
    rotation: normalAngle(
      frame.flip ? turn - layer.rotation : turn + layer.rotation,
    ),
    mirror: frame.flip && (layer is ShapeLayer || layer is DrawingLayer),
  );
}

/// The other way: what a layer's own position must be to be seen there.
({double x, double y, double rotation}) unplace(
  double x,
  double y,
  double rotation,
  EditFrame frame,
) {
  final turn = frameAngle(frame);
  final at = frameMatrix(frame).inverse.at(x, y);
  return (
    x: at.dx,
    y: at.dy,
    rotation: normalAngle(frame.flip ? turn - rotation : rotation - turn),
  );
}

// The frame ------------------------------------------------------------------------------------------

/// The smallest upright box around the turned photo.
Size turnedBounds(EditDocument doc) {
  final size = turnedSize(doc);
  final cos = math.cos(doc.frame.angle * _rad);
  final sin = math.sin(doc.frame.angle * _rad).abs();
  return Size(
    size.width * cos + size.height * sin,
    size.width * sin + size.height * cos,
  );
}

/// The crop moved and, when it must be, shrunk around its centre until it lies inside the photo.
EditCrop insideCrop(EditDocument doc, EditCrop crop) {
  if (doc.frame.pad) return crop;
  final size = turnedSize(doc);
  final back = Affine.place(0, 0, -doc.frame.angle, 1);
  final hx = size.width / 2, hy = size.height / 2;
  // The crop's half extents along the photo's own sides.
  final cos = math.cos(doc.frame.angle * _rad);
  final sin = math.sin(doc.frame.angle * _rad).abs();
  final ex = (crop.width * cos + crop.height * sin) / 2;
  final ey = (crop.width * sin + crop.height * cos) / 2;
  final shrink = math.min(1.0, math.min(hx / ex, hy / ey));
  final centre = back.at(crop.x, crop.y);
  double clamp(double value, double limit) =>
      math.min(math.max(value, -limit), limit);
  final moved = back.inverse.at(
    clamp(centre.dx, math.max(0, hx - ex * shrink)),
    clamp(centre.dy, math.max(0, hy - ey * shrink)),
  );
  return EditCrop(
    moved.dx,
    moved.dy,
    crop.width * shrink,
    crop.height * shrink,
  );
}

/// The largest crop of a shape (the photo's own when null); with `pad`, the smallest one around the
/// whole photo.
EditCrop cropFor(EditDocument doc, double? ratio) {
  final bounds = turnedBounds(doc);
  final shape = ratio ?? turnedSize(doc).aspectRatio;
  final width = math.max(bounds.width, bounds.height * shape);
  final around = EditCrop(0, 0, width, width / shape);
  return doc.frame.pad ? around : insideCrop(doc, around);
}

/// A quarter turn clockwise; the crop turns with the photo.
EditFrame turnedFrame(EditFrame frame) {
  final crop = frame.crop;
  return frame.copyWith(
    turns: (frame.turns + 1) % 4,
    crop: EditCrop(-crop.y, crop.x, crop.height, crop.width),
    ratio: () => frame.ratio == null ? null : 1 / frame.ratio!,
  );
}

/// Mirrored as it is seen.
EditFrame flippedFrame(EditFrame frame) => frame.copyWith(
  flip: !frame.flip,
  turns: (4 - frame.turns) % 4,
  angle: 0 - frame.angle,
  crop: EditCrop(
    0 - frame.crop.x,
    frame.crop.y,
    frame.crop.width,
    frame.crop.height,
  ),
);

/// The crop after a drag of ([dx], [dy]) on one of its handles, held to the shape and inside the
/// photo. [sx] and [sy] say which side is held: -1 start or top, 1 end or bottom, 0 neither; both 0
/// moves it.
EditCrop draggedCrop(
  EditDocument doc,
  EditCrop start,
  (int, int) handle,
  double dx,
  double dy,
  double min,
) {
  final (sx, sy) = handle;
  if (sx == 0 && sy == 0) {
    return insideCrop(
      doc,
      EditCrop(start.x + dx, start.y + dy, start.width, start.height),
    );
  }
  final ratio = doc.frame.ratio;
  var width = math.max(min, start.width + sx * dx);
  var height = math.max(min, start.height + sy * dy);
  if (ratio != null) {
    if (sx == 0 || (sy != 0 && height * ratio > width)) {
      width = height * ratio;
    } else {
      height = width / ratio;
    }
  }
  // The opposite side stays where it is; grow only as far as the photo goes.
  EditCrop at(double t) {
    final w = start.width + (width - start.width) * t;
    final h = start.height + (height - start.height) * t;
    return EditCrop(
      start.x + sx * (w - start.width) / 2,
      start.y + sy * (h - start.height) / 2,
      w,
      h,
    );
  }

  bool fits(EditCrop crop) {
    final inside = insideCrop(doc, crop);
    return (inside.x - crop.x).abs() +
            (inside.y - crop.y).abs() +
            (inside.width - crop.width).abs() <
        0.01;
  }

  if (fits(at(1))) return at(1);
  var low = 0.0, high = 1.0;
  for (var i = 0; i < 20; i++) {
    final mid = (low + high) / 2;
    if (fits(at(mid))) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return at(low);
}

// Layers ---------------------------------------------------------------------------------------------

/// The middle of an arrow or line, where it bows most.
Offset bendPoint(ShapeLayer layer) => Offset(0, layer.bend * layer.width / 2);

/// A point on an arrow or line, 0 at its start and 1 at its tip.
Offset curvePoint(ShapeLayer layer, double t) =>
    Offset((t - 0.5) * layer.width, 2 * (1 - t) * t * layer.bend * layer.width);

/// What a drawing covers, from its centre.
Rect strokesBounds(DrawingLayer layer) {
  Rect? box;
  for (final stroke in layer.strokes) {
    if (stroke.brush == Brush.eraser) continue;
    for (var i = 0; i + 1 < stroke.points.length; i += 2) {
      final dot = Rect.fromCircle(
        center: Offset(stroke.points[i], stroke.points[i + 1]),
        radius: stroke.width / 2,
      );
      box = box?.expandToInclude(dot) ?? dot;
    }
  }
  return box ?? Rect.zero;
}

/// The drawing with its centre in its middle again, so it turns and grows around it. It looks the
/// same.
DrawingLayer recentred(DrawingLayer layer) {
  final centre = strokesBounds(layer).center;
  final at = Affine.place(layer.x, layer.y, layer.rotation, layer.scale)(
    centre,
  );
  double round(double value) => (value * 10).roundToDouble() / 10;
  return layer
      .withStrokes([
        for (final s in layer.strokes)
          s.withPoints([
            for (final (i, value) in s.points.indexed)
              round(value - (i.isOdd ? centre.dy : centre.dx)),
          ]),
      ])
      .put(x: at.dx, y: at.dy);
}

/// A layer's box before it is placed; [words] measures the ones that hold text.
Rect layerBox(EditLayer layer, Size Function(EditLayer layer) words) {
  Rect centred(double width, double height, [double y = 0]) =>
      Rect.fromLTWH(-width / 2, -height / 2 + y, width, height);
  switch (layer) {
    case DrawingLayer():
      return strokesBounds(layer);
    case ImageLayer(:final width, :final height):
      return centred(width, height);
    case ShapeLayer(:final kind, :final width, :final height, :final stroke):
      if (!kind.isLine) return centred(width + stroke, height + stroke);
      final bow = bendPoint(layer).dy;
      return centred(width + stroke, bow.abs() + stroke * 2, bow / 2);
    case TextLayer() || EmojiLayer():
      final size = words(layer);
      return centred(size.width, size.height);
  }
}

double _distanceTo(Offset p, Offset a, Offset b) {
  final ab = b - a;
  final length = ab.distanceSquared;
  final t = length == 0
      ? 0.0
      : (((p.dx - a.dx) * ab.dx + (p.dy - a.dy) * ab.dy) / length).clamp(
          0.0,
          1.0,
        );
  return (p - a - ab * t).distance;
}

/// Whether [p] (in the layer's own space) touches it, give or take [slop]. Lines and drawings
/// answer on their ink, not their box.
bool touchesLayer(EditLayer layer, Rect box, Offset p, double slop) {
  final around = box.inflate(slop);
  if (p.dx < around.left ||
      p.dy < around.top ||
      p.dx > around.right ||
      p.dy > around.bottom) {
    return false;
  }
  if (layer is DrawingLayer) {
    return layer.strokes.any((stroke) {
      if (stroke.brush == Brush.eraser) return false;
      Offset at(int i) => Offset(stroke.points[i], stroke.points[i + 1]);
      for (var i = 0; i + 1 < stroke.points.length; i += 2) {
        if (_distanceTo(p, at(math.max(0, i - 2)), at(i)) <=
            stroke.width / 2 + slop) {
          return true;
        }
      }
      return false;
    });
  }
  if (layer is ShapeLayer && layer.kind.isLine) {
    for (var i = 0; i < 16; i++) {
      if (_distanceTo(
            p,
            curvePoint(layer, i / 16),
            curvePoint(layer, (i + 1) / 16),
          ) <=
          layer.stroke / 2 + slop) {
        return true;
      }
    }
    return false;
  }
  return true;
}

/// How far the person zoomed and moved the picture from where it fits.
typedef StageZoom = ({double scale, double x, double y});
const _maxZoom = 5.0;
const noZoom = (scale: 1.0, x: 0.0, y: 0.0);

/// The view that fits [size] in the middle of [room] (the stage without what floats over it).
Affine fitMatrix(Size size, Rect room, StageZoom zoom) {
  final scale =
      math.min(room.width / size.width, room.height / size.height) * zoom.scale;
  return Affine(
    scale,
    0,
    0,
    scale,
    room.center.dx + zoom.x - size.width * scale / 2,
    room.center.dy + zoom.y - size.height * scale / 2,
  );
}

/// The zoom changed to [scale] with the point [p] (from the room's middle) staying under the finger.
StageZoom zoomAt(StageZoom zoom, double scale, Offset p, Size room) {
  final next = scale.clamp(1.0, _maxZoom);
  final by = next / zoom.scale;
  return clampZoom((
    scale: next,
    x: p.dx - (p.dx - zoom.x) * by,
    y: p.dy - (p.dy - zoom.y) * by,
  ), room);
}

/// Keeps the picture over the middle of the room.
StageZoom clampZoom(StageZoom zoom, Size room) {
  final scale = zoom.scale.clamp(1.0, _maxZoom);
  final x = room.width * (scale - 1) / 2;
  final y = room.height * (scale - 1) / 2;
  return (scale: scale, x: zoom.x.clamp(-x, x), y: zoom.y.clamp(-y, y));
}

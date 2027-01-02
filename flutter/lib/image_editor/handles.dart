/// The grips of the selected layer and what dragging them does. Twin `handles.ts`.
library;

import 'dart:math' as math;
import 'dart:ui';

import 'controller.dart';
import 'document.dart';
import 'geometry.dart';

enum Grip { nw, ne, se, sw, w, e, start, end, bend }

typedef Grips = ({List<(Grip, Offset)> points, List<Offset> outline});

/// Where the grips are on screen. [matrix] takes the layer there; a small layer gets room around it
/// for a finger.
Grips gripsOf(EditLayer layer, Rect box, Affine matrix) {
  if (layer is ShapeLayer && layer.kind.isLine) {
    return (
      outline: const [],
      points: [
        (Grip.start, matrix.at(-layer.width / 2, 0)),
        (Grip.end, matrix.at(layer.width / 2, 0)),
        (Grip.bend, matrix(bendPoint(layer))),
      ],
    );
  }
  final scale = matrix.scale == 0 ? 1.0 : matrix.scale;
  double pad(double length) => math.max(6.0, (40 - length * scale) / 2) / scale;
  final px = pad(box.width), py = pad(box.height);
  final r = Rect.fromLTRB(
    box.left - px,
    box.top - py,
    box.right + px,
    box.bottom + py,
  );
  final outline = [
    matrix(r.topLeft),
    matrix(r.topRight),
    matrix(r.bottomRight),
    matrix(r.bottomLeft),
  ];
  return (
    outline: outline,
    points: [
      for (final (i, p) in outline.indexed) (Grip.values[i], p),
      if (layer is TextLayer && box.width * scale > 60) ...[
        (Grip.w, matrix(r.centerLeft)),
        (Grip.e, matrix(r.centerRight)),
      ],
    ],
  );
}

/// The grip under [p], the nearest when several are.
Grip? gripAt(Grips grips, Offset p, double reach) {
  Grip? best;
  var nearest = reach;
  for (final (grip, at) in grips.points) {
    final distance = (at - p).distance;
    if (distance <= nearest) {
      nearest = distance;
      best = grip;
    }
  }
  return best;
}

/// Straightens an angle that is nearly upright, level or diagonal.
double snapAngle(double degrees, [double within = 4]) {
  final near = (degrees / 45).roundToDouble() * 45;
  return normalAngle((degrees - near).abs() <= within ? near : degrees);
}

double _degrees(Offset p) => p.direction * 180 / math.pi;

/// Drags a grip of [layer] (as it was when the drag began) from [from] to [to], both in the kept
/// picture.
void dragGrip(
  ImageEditorController editor,
  EditLayer layer,
  Grip grip,
  Offset from,
  Offset to,
) {
  final placed = place(layer, editor.doc.frame);
  final matrix = placed.matrix;
  if (layer is ShapeLayer && grip == Grip.bend) {
    final bend = (2 * matrix.inverse(to).dy / layer.width).clamp(-1.0, 1.0);
    editor.update(
      layer.copyWith(bend: bend.abs() < 0.03 ? 0 : bend),
      live: true,
    );
  } else if (layer is ShapeLayer && layer.kind.isLine) {
    final a = grip == Grip.start ? to : matrix.at(-layer.width / 2, 0);
    final b = grip == Grip.start ? matrix.at(layer.width / 2, 0) : to;
    final centre = (a + b) / 2;
    editor.move(
      layer.copyWith(width: math.max(1, (b - a).distance / layer.scale)),
      placed.to(
        centre.dx,
        centre.dy,
        rotation: _degrees(b - a) + (placed.mirror ? 180 : 0),
      ),
      live: true,
    );
  } else if (layer is ShapeLayer) {
    // A box keeps its opposite corner.
    final sx = grip == Grip.ne || grip == Grip.se ? 1 : -1;
    final sy = grip == Grip.se || grip == Grip.sw ? 1 : -1;
    final level = Affine.place(
      placed.x,
      placed.y,
      placed.rotation,
      placed.scale,
    );
    final by = level.inverse(to) - level.inverse(from);
    final width = math.max(layer.stroke, layer.width + sx * by.dx);
    final height = math.max(layer.stroke, layer.height + sy * by.dy);
    final centre = level.at(
      sx * (width - layer.width) / 2,
      sy * (height - layer.height) / 2,
    );
    editor.move(
      layer.copyWith(width: width, height: height),
      placed.to(centre.dx, centre.dy),
      live: true,
    );
  } else if (layer is TextLayer && (grip == Grip.w || grip == Grip.e)) {
    // From the width it had, or from where the grip is when its lines were free.
    final grabbed = matrix.inverse(from).dx.abs();
    final now = matrix.inverse(to).dx.abs();
    final half = (layer.width ?? 2 * grabbed) / 2 + now - grabbed;
    editor.update(
      layer.copyWith(width: math.max(layer.size, 2 * half)),
      live: true,
    );
  } else {
    final centre = Offset(placed.x, placed.y);
    final a = from - centre, b = to - centre;
    editor.move(
      layer,
      placed.to(
        placed.x,
        placed.y,
        scale: placed.scale * b.distance / math.max(1e-3, a.distance),
        rotation: snapAngle(placed.rotation + _degrees(b) - _degrees(a)),
      ),
      live: true,
    );
  }
}

/// Two fingers on a layer: it follows, grows and turns with them.
void pinchLayer(
  ImageEditorController editor,
  EditLayer layer, {
  required Offset by,
  required double scale,
  required double turn,
}) {
  final placed = place(layer, editor.doc.frame);
  editor.move(
    layer,
    placed.to(
      placed.x + by.dx,
      placed.y + by.dy,
      scale: placed.scale * scale,
      rotation: snapAngle(placed.rotation + turn),
    ),
    live: true,
  );
}

/// Holds a moved layer's centre to the picture's middle when it is near; says which guides to show.
({Offset at, bool x, bool y}) snapCentre(Offset at, Size size, double within) {
  final x = (at.dx - size.width / 2).abs() <= within;
  final y = (at.dy - size.height / 2).abs() <= within;
  return (
    at: Offset(x ? size.width / 2 : at.dx, y ? size.height / 2 : at.dy),
    x: x,
    y: y,
  );
}

/// The topmost layer under [p] (in the kept picture), skipping hidden and locked ones.
EditLayer? layerAt(
  EditDocument doc,
  Rect Function(EditLayer layer) boxOf,
  Offset p,
  double slop,
) {
  for (final layer in doc.layers.reversed) {
    if (layer.hidden || layer.locked) continue;
    final local = place(layer, doc.frame).matrix.inverse(p);
    if (touchesLayer(layer, boxOf(layer), local, slop / layer.scale)) {
      return layer;
    }
  }
  return null;
}

import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui';

import 'package:flutter/foundation.dart' show listEquals;

import '../brand/geometry.dart';

/// Glass geometry: the outline that one glass material takes around a set of bubbles. Shapes far
/// apart keep their exact superellipse outline. Shapes closer than the container's `spacing` bend
/// toward each other and join (smooth union of signed distance fields), like Apple's
/// GlassEffectContainer. The twin of `@feeef.dev/ui/glass/geometry`, tested against its numbers
/// (`test/fixtures/glass.json`).
class GlassShape {
  const GlassShape({
    required this.x,
    required this.y,
    required this.width,
    required this.height,
    required this.radius,
  });

  factory GlassShape.fromRect(Rect rect, double radius) => GlassShape(
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
    radius: radius,
  );

  final double x, y, width, height;

  /// Corner radius before clamping to half the shorter side.
  final double radius;

  Rect get rect => Rect.fromLTWH(x, y, width, height);

  @override
  bool operator ==(Object other) =>
      other is GlassShape &&
      other.x == x &&
      other.y == y &&
      other.width == width &&
      other.height == height &&
      other.radius == radius;

  @override
  int get hashCode => Object.hash(x, y, width, height, radius);

  GlassShape shift(double dx, double dy) => GlassShape(
    x: x + dx,
    y: y + dy,
    width: width,
    height: height,
    radius: radius,
  );
}

double _finite(double value) => value.isFinite ? value : 0;

/// Corner radius a shape actually draws with: never more than half its shorter side.
double clampRadius(GlassShape shape) => math.max(
  0,
  math.min(_finite(shape.radius), math.min(shape.width / 2, shape.height / 2)),
);

const _normSteps = 512;
final Float64List _norm = Float64List.fromList([
  for (var i = 0; i <= _normSteps; i++)
    math
        .pow(1 + math.pow(i / _normSteps, cornerExponent), 1 / cornerExponent)
        .toDouble(),
]);

/// The exponent a shape's corners draw with: the kit's clamped continuous corner
/// ([cornerExponentFor]: superellipse(1.5) fading to a circle at full radius).
double shapeExponent(GlassShape shape) =>
    cornerExponentFor(clampRadius(shape), shape.width, shape.height);

/// Signed distance from a point to a rounded box with the kit's clamped continuous corners
/// ([shapeExponent]): negative inside, zero on the outline.
double shapeDistance(double px, double py, GlassShape shape) =>
    _Field(shape).distance(px, py);

/// What [shapeDistance] needs of a shape, worked out once: the field reads it for every grid
/// point, and the corner exponent alone is a `pow`.
final class _Field {
  _Field(GlassShape shape)
    : r = clampRadius(shape),
      exponent = shapeExponent(shape),
      hx = shape.width / 2,
      hy = shape.height / 2,
      cx = shape.x + shape.width / 2,
      cy = shape.y + shape.height / 2;

  final double r, exponent, hx, hy, cx, cy;

  /// A lower bound of [distance] (the box's Chebyshev distance): no corner rounding with an
  /// exponent of 1 or more ever brings the outline closer than the box's sides.
  double floor(double px, double py) =>
      math.max((px - cx).abs() - hx, (py - cy).abs() - hy);

  double distance(double px, double py) {
    final r = this.r;
    final exponent = this.exponent;
    final qx = (px - cx).abs() - hx + r;
    final qy = (py - cy).abs() - hy + r;
    final ox = math.max(qx, 0.0);
    final oy = math.max(qy, 0.0);
    double outside;
    if (ox == 0 || oy == 0) {
      outside = ox + oy;
    } else if (exponent == 2) {
      outside = math.sqrt(ox * ox + oy * oy);
    } else if (exponent != cornerExponent) {
      outside = math
          .pow(math.pow(ox, exponent) + math.pow(oy, exponent), 1 / exponent)
          .toDouble();
    } else {
      // (a^n + b^n)^(1/n) = max · (1 + (min/max)^n)^(1/n), read from a table: this runs per pixel.
      final high = math.max(ox, oy);
      final t = (math.min(ox, oy) / high) * _normSteps;
      final index = math.min(_normSteps - 1, t.floor());
      outside =
          high *
          (_norm[index] + (_norm[index + 1] - _norm[index]) * (t - index));
    }
    return outside + math.min(math.max(qx, qy), 0.0) - r;
  }
}

/// Each shape's [_Field], cached per list (the outline and the hairline read the same list).
final _fields = Expando<List<_Field>>();

List<_Field> _fieldsOf(List<GlassShape> shapes) {
  final cached = _fields[shapes];
  if (cached != null && cached.length == shapes.length) return cached;
  return _fields[shapes] = [for (final shape in shapes) _Field(shape)];
}

/// Margin (px) the bounds keep over rounding before a shape is skipped.
const double _skipMargin = 1e-6;

/// Smooth minimum (quadratic). Outlines start to bend toward each other when the gap between
/// shapes drops below [k] and join below `k / 2`. `k <= 0` is the plain union.
double smoothMin(double a, double b, double k) {
  if (!(k > 0)) return math.min(a, b);
  final h = math.max(k - (a - b).abs(), 0.0) / k;
  return math.min(a, b) - (h * h * k) / 4;
}

/// Share of `spacing` two touching shapes blend with (measured on rendered Liquid Glass).
const double glassMergeBase = 0.65;

/// How much the blend widens per unit of gap / spacing, up to the full `spacing`.
const double glassMergeGap = 0.65;

/// Blend width for two shapes [gap] px apart in a container with [spacing]: the full spacing while
/// they approach (they bend at `spacing` and join at half of it), then narrower as they close in,
/// so the neck between touching shapes stays slim. Twin of the web kit's `mergeWidth`.
double mergeWidth(double gap, double spacing) {
  if (!(spacing > 0)) return 0;
  return spacing *
      math.min(
        1.0,
        glassMergeBase + glassMergeGap * math.max(0.0, gap) / spacing,
      );
}

final _widths = Expando<(double, List<double>)>();

/// Each shape's blend width against the shapes before it (its nearest one), cached per list.
List<double> _blendWidths(List<GlassShape> shapes, double spacing) {
  final cached = _widths[shapes];
  if (cached != null &&
      cached.$1 == spacing &&
      cached.$2.length == shapes.length) {
    return cached.$2;
  }
  final k = <double>[
    for (var i = 0; i < shapes.length; i++)
      if (i == 0)
        0
      else
        mergeWidth(
          [for (var j = 0; j < i; j++) rectGap(shapes[i], shapes[j])]
              .reduce(math.min),
          spacing,
        ),
  ];
  _widths[shapes] = (spacing, k);
  return k;
}

/// Distance to the union of [shapes], blended by [spacing] (see [mergeWidth]).
///
/// The blend runs in list order, `d = smoothMin(d, s_i, k_i)`, and a shape that is at least `k_i`
/// past `d` leaves it exactly as it is. So only the shapes near the point are measured: each
/// shape's box bound ([_Field.floor]) says when it can't reach, and shapes before the first one
/// measured are skipped only when their bounds prove they would have yielded to it. Anything
/// unproven is measured, so the result is the same number as measuring every shape.
double unionDistance(
  double px,
  double py,
  List<GlassShape> shapes,
  double spacing,
) {
  final n = shapes.length;
  if (n == 0) return double.infinity;
  final fields = _fieldsOf(shapes);
  if (n == 1) return fields[0].distance(px, py);
  final k = _blendWidths(shapes, spacing);
  // The nearest box and the widest blend: shapes past both can't change the result.
  var nearest = double.infinity;
  var widest = 0.0;
  for (var i = 0; i < n; i++) {
    nearest = math.min(nearest, fields[i].floor(px, py));
    if (k[i] > widest) widest = k[i];
  }
  final far = nearest + 2 * widest + _skipMargin;
  var d = 0.0;
  var measured = false;
  // A lower bound of what the skipped prefix would have blended to (smoothMin never goes more
  // than k / 4 below the smaller of its two values).
  var prefix = double.infinity;
  for (var i = 0; i < n; i++) {
    final field = fields[i];
    final ki = i == 0 ? 0.0 : k[i];
    if (measured) {
      if (field.floor(px, py) >= d + ki + _skipMargin) continue;
      d = smoothMin(d, field.distance(px, py), ki);
      continue;
    }
    final bound = field.floor(px, py);
    if (bound > far) {
      prefix = math.min(prefix, bound) - (ki > 0 ? ki / 4 : 0);
      continue;
    }
    final s = field.distance(px, py);
    if (i > 0 && prefix - _skipMargin < s + ki) {
      return _unionDistanceAll(px, py, fields, k);
    }
    // The prefix yields to this shape whole: the blend continues from it.
    d = s;
    measured = true;
  }
  return measured ? d : _unionDistanceAll(px, py, fields, k);
}

/// [unionDistance] measuring every shape.
double _unionDistanceAll(
  double px,
  double py,
  List<_Field> fields,
  List<double> k,
) {
  var d = double.infinity;
  for (var i = 0; i < fields.length; i++) {
    final s = fields[i].distance(px, py);
    d = d == double.infinity ? s : smoothMin(d, s, k[i]);
  }
  return d;
}

/// Gap between two boxes (0 when they touch or overlap).
double rectGap(GlassShape a, GlassShape b) {
  final dx = math.max(
    math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)),
    0.0,
  );
  final dy = math.max(
    math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)),
    0.0,
  );
  return math.sqrt(dx * dx + dy * dy);
}

/// Groups shapes that are close enough to blend (gap below [spacing]), in input order.
List<List<T>> glassClusters<T extends GlassShape>(
  List<T> shapes,
  double spacing,
) {
  final parent = [for (var i = 0; i < shapes.length; i++) i];
  int find(int i) => parent[i] == i ? i : (parent[i] = find(parent[i]));
  for (var i = 0; i < shapes.length; i++) {
    for (var j = i + 1; j < shapes.length; j++) {
      if (rectGap(shapes[i], shapes[j]) < spacing) parent[find(j)] = find(i);
    }
  }
  final groups = <int, List<T>>{};
  for (var i = 0; i < shapes.length; i++) {
    groups.putIfAbsent(find(i), () => []).add(shapes[i]);
  }
  return groups.values.toList();
}

/// Bounding box of several shapes.
Rect boundsOf(List<GlassShape> shapes) {
  var left = double.infinity, top = double.infinity;
  var right = -double.infinity, bottom = -double.infinity;
  for (final s in shapes) {
    left = math.min(left, s.x);
    top = math.min(top, s.y);
    right = math.max(right, s.x + s.width);
    bottom = math.max(bottom, s.y + s.height);
  }
  return Rect.fromLTRB(left, top, right, bottom);
}

// Math.round(v * 100) / 100: halves round up, like JavaScript.
double _round(double value) => (value * 100 + 0.5).floorToDouble() / 100;

/// The exact outline of one shape, as the kit draws it elsewhere.
Path shapePath(GlassShape shape) {
  final r = clampRadius(shape);
  return superellipsePath(shape.rect, [r, r, r, r]);
}

/// Conservative bounds of the blended surface, including the growth outside member boxes: a
/// smooth minimum can move the outline outwards by k / 4, so the same blend is repeated on the
/// distance lower bound. Twin of the web kit's `unionBounds`.
Rect unionBounds(List<GlassShape> shapes, double spacing) {
  if (shapes.isEmpty) return Rect.zero;
  var growth = 0.0;
  for (final width in _blendWidths(shapes, spacing)) {
    growth = -smoothMin(-growth, 0, width);
  }
  return boundsOf(shapes).inflate(growth);
}

/// Closed outlines of the blended union of [shapes] (marching squares on a [cell]-sized grid with
/// linear interpolation). Every loop keeps the inside on its left, so outer outlines and holes
/// wind opposite ways and fill correctly with the nonzero rule.
List<List<Offset>> unionLoops(
  List<GlassShape> shapes,
  double spacing, [
  double cell = 2,
]) {
  if (shapes.isEmpty) return [];
  final box = unionBounds(shapes, spacing);
  final pad = cell * 2;
  final ox = box.left - pad;
  final oy = box.top - pad;
  final nx = math.max(1, ((box.width + pad * 2) / cell).ceil());
  final ny = math.max(1, ((box.height + pad * 2) / cell).ceil());
  final field = Float64List((nx + 1) * (ny + 1));
  double at(int i, int j) => field[j * (nx + 1) + i];
  for (var j = 0; j <= ny; j++) {
    for (var i = 0; i <= nx; i++) {
      final value = unionDistance(
        ox + i * cell,
        oy + j * cell,
        shapes,
        spacing,
      );
      field[j * (nx + 1) + i] = value == 0 ? 1e-9 : value;
    }
  }
  // Crossings are keyed by their grid edge: 2 · vertex for the horizontal edge to its right,
  // + 1 for the vertical edge below it. Maps keep insertion order, so the loops come out as before.
  final points = <int, Offset>{};
  int point(int key, int ax, int ay, double av, int bx, int by, double bv) {
    points.putIfAbsent(key, () {
      final t = av / (av - bv);
      return Offset(
        _round(ox + (ax + (bx - ax) * t) * cell),
        _round(oy + (ay + (by - ay) * t) * cell),
      );
    });
    return key;
  }

  final links = <int, List<int>>{};
  void link(int a, int b) {
    (links[a] ??= []).add(b);
    (links[b] ??= []).add(a);
  }

  final row = nx + 1;
  int h(int i, int j) => (j * row + i) * 2;
  int v(int i, int j) => (j * row + i) * 2 + 1;

  for (var j = 0; j < ny; j++) {
    for (var i = 0; i < nx; i++) {
      final tl = at(i, j), tr = at(i + 1, j);
      final br = at(i + 1, j + 1), bl = at(i, j + 1);
      final top = (tl < 0) != (tr < 0)
          ? point(h(i, j), i, j, tl, i + 1, j, tr)
          : null;
      final bottom = (bl < 0) != (br < 0)
          ? point(h(i, j + 1), i, j + 1, bl, i + 1, j + 1, br)
          : null;
      final left = (tl < 0) != (bl < 0)
          ? point(v(i, j), i, j, tl, i, j + 1, bl)
          : null;
      final right = (tr < 0) != (br < 0)
          ? point(v(i + 1, j), i + 1, j, tr, i + 1, j + 1, br)
          : null;
      final count =
          (top == null ? 0 : 1) +
          (right == null ? 0 : 1) +
          (bottom == null ? 0 : 1) +
          (left == null ? 0 : 1);
      if (count == 2) {
        final first = top ?? right ?? bottom!;
        final second = left ?? bottom ?? right!;
        link(first, second);
      } else if (count == 4) {
        // Saddle: decide by the centre whether the inside corners connect through it.
        final centre =
            unionDistance(
              ox + (i + 0.5) * cell,
              oy + (j + 0.5) * cell,
              shapes,
              spacing,
            ) <
            0;
        if ((tl < 0) == centre) {
          link(top!, right!);
          link(bottom!, left!);
        } else {
          link(left!, top!);
          link(right!, bottom!);
        }
      }
    }
  }
  final loops = <List<Offset>>[];
  final seen = <int>{};
  for (final start in links.keys) {
    if (seen.contains(start)) continue;
    final loop = <Offset>[];
    var previous = -1;
    var current = start;
    while (!seen.contains(current)) {
      seen.add(current);
      loop.add(points[current]!);
      int? next;
      for (final key in links[current]!) {
        if (key != previous && !seen.contains(key)) {
          next = key;
          break;
        }
      }
      if (next == null) break;
      previous = current;
      current = next;
    }
    // Crossings that land on a grid vertex appear twice; drop the repeats.
    final unique = <Offset>[
      for (var index = 0; index < loop.length; index++)
        if ((loop[index].dx - loop[(index + loop.length - 1) % loop.length].dx)
                    .abs() >
                1e-3 ||
            (loop[index].dy - loop[(index + loop.length - 1) % loop.length].dy)
                    .abs() >
                1e-3)
          loop[index],
    ];
    if (unique.length < 3) continue;
    // Keep the inside on the left: sample just left of the longest of the first few segments.
    var best = 0;
    var bestLength = 0.0;
    for (var k = 0; k < math.min(unique.length, 8); k++) {
      final length = (unique[(k + 1) % unique.length] - unique[k]).distance;
      if (length > bestLength) {
        best = k;
        bestLength = length;
      }
    }
    final a = unique[best], b = unique[(best + 1) % unique.length];
    final sx = (a.dx + b.dx) / 2 + ((b.dy - a.dy) / bestLength) * cell * 0.4;
    final sy = (a.dy + b.dy) / 2 - ((b.dx - a.dx) / bestLength) * cell * 0.4;
    loops.add(
      unionDistance(sx, sy, shapes, spacing) > 0
          ? unique.reversed.toList()
          : unique,
    );
  }
  return loops;
}

/// Signed area of a loop (screen coordinates, y down): positive for clockwise.
double loopArea(List<Offset> loop) {
  var area = 0.0;
  for (var i = 0; i < loop.length; i++) {
    final a = loop[i], b = loop[(i + 1) % loop.length];
    area += a.dx * b.dy - b.dx * a.dy;
  }
  return area / 2;
}

/// The outward unit normal at each vertex of a closed [loop] (the mean of its two edges'
/// normals), as x, y pairs. Which side is out follows the loop's winding ([loopArea]), so it holds
/// for outer outlines and holes alike.
Float64List loopNormals(List<Offset> loop) {
  final n = loop.length;
  final normals = Float64List(n * 2);
  if (n < 2) return normals;
  final outward = loopArea(loop) > 0 ? 1.0 : -1.0;
  for (var i = 0; i < n; i++) {
    final p = loop[i];
    final before = loop[(i + n - 1) % n];
    final after = loop[(i + 1) % n];
    var nx = 0.0, ny = 0.0;
    final ax = p.dx - before.dx, ay = p.dy - before.dy;
    final al = math.sqrt(ax * ax + ay * ay);
    if (al > 0) {
      nx += ay / al;
      ny -= ax / al;
    }
    final bx = after.dx - p.dx, by = after.dy - p.dy;
    final bl = math.sqrt(bx * bx + by * by);
    if (bl > 0) {
      nx += by / bl;
      ny -= bx / bl;
    }
    final l = math.sqrt(nx * nx + ny * ny);
    if (l > 0) {
      nx /= l;
      ny /= l;
    }
    normals[i * 2] = nx * outward;
    normals[i * 2 + 1] = ny * outward;
  }
  return normals;
}

/// One cluster's outline, as a path and as the closed polygons it is made of: the exact shape
/// when alone ([superellipsePoints]), the blended union when several ([unionLoops]). The rim and
/// the hairline sample the polygons, so the contour is walked once per cluster.
({Path path, List<List<Offset>> loops}) clusterOutline(
  List<GlassShape> shapes,
  double spacing, [
  double cell = 2,
]) {
  if (shapes.length == 1) {
    final shape = shapes.first;
    final r = clampRadius(shape);
    final radii = [r, r, r, r];
    final origin = Offset(shape.x, shape.y);
    return (
      path: superellipsePath(shape.rect, radii),
      loops: [
        [
          for (final p in superellipsePoints(shape.width, shape.height, radii))
            p + origin,
        ],
      ],
    );
  }
  final loops = unionLoops(shapes, spacing, cell);
  final path = Path()..fillType = PathFillType.nonZero;
  for (final loop in loops) {
    path.addPolygon(loop, true);
  }
  return (path: path, loops: loops);
}

/// One cluster's outline: the exact shape when alone, the blended union when several.
Path clusterPath(List<GlassShape> shapes, double spacing, [double cell = 2]) =>
    clusterOutline(shapes, spacing, cell).path;

/// One cluster of blended bubbles and its outline.
class GlassPath {
  GlassPath(
    this.shapes,
    this.bounds,
    this.path, [
    this.clip,
    this.loops = const [],
  ]);
  final List<GlassShape> shapes;
  final Rect bounds;
  final Path path;

  /// The outline's closed polygons (the vertices [path] is drawn from), when known: the rim light
  /// and the hairline sample them instead of walking the path again.
  final List<List<Offset>> loops;

  /// The scissor its paint (material, rim, shadow, refraction) is cut to, in the container's
  /// pixels: the visible part of the scroll view or clip around its bubbles; null when none is.
  /// The outline itself stays whole, so the cut is a straight edge, like CSS overflow clip.
  final Rect? clip;

  /// The outline cut to [clip]: what the backdrop and the glow are clipped to. Built once: the
  /// backdrop clip and the glow read it on every frame.
  late final Path visiblePath = () {
    final clip = this.clip;
    if (clip == null || _covers(clip, path.getBounds())) return path;
    return Path.combine(PathOperation.intersect, path, Path()..addRect(clip));
  }();
}

/// The visible part of the container a bubble may paint in: the intersection of the clips of the
/// render objects between it and the container (viewports, ClipRect, …), or null when nothing clips
/// it. Disjoint clips give an empty rect: the bubble is scrolled or clipped out of view.
Rect? intersectClips(Iterable<Rect> clips) {
  Rect? visible;
  for (final clip in clips) {
    visible = visible == null ? clip : visible.intersect(clip);
  }
  if (visible == null) return null;
  return visible.width <= 0 || visible.height <= 0
      ? Rect.fromLTWH(visible.left, visible.top, 0, 0)
      : visible;
}

/// [glassPaths] for bubbles that may sit in clipped views: [clips] holds each shape's visible rect
/// ([intersectClips]; null = unclipped). Only bubbles sharing a clip blend (glass inside a scroll
/// view never merges with glass outside it); each cluster is cut straight at its clip, and a
/// cluster wholly outside its clip draws nothing. A clipped-out bubble stays in its cluster while
/// it is within [spacing] of the visible part, so the neck toward it is cut, not dropped.
///
/// A cluster whose shapes and clip match one of [reuse] (the last frame's paths at the same
/// [spacing] and [cell]) is that path again: while one bubble springs, the others keep their
/// outline and the hairline built from it.
List<GlassPath> clippedGlassPaths(
  List<GlassShape> shapes,
  List<Rect?> clips,
  double spacing, [
  double cell = 2,
  List<GlassPath> reuse = const [],
]) {
  final groups = <String, (Rect?, List<GlassShape>)>{};
  for (var i = 0; i < shapes.length; i++) {
    final clip = i < clips.length ? clips[i] : null;
    final shape = shapes[i];
    if (clip != null && !clip.overlaps(shape.rect.inflate(spacing))) continue;
    final key = clip == null
        ? ''
        : [
            clip.left,
            clip.top,
            clip.right,
            clip.bottom,
          ].map((v) => v.toStringAsFixed(2)).join(',');
    groups.putIfAbsent(key, () => (clip, <GlassShape>[])).$2.add(shape);
  }
  GlassPath? reused(List<GlassShape> cluster, Rect? clip) {
    for (final path in reuse) {
      if (path.clip == clip && listEquals(path.shapes, cluster)) return path;
    }
    return null;
  }

  return [
    for (final (clip, members) in groups.values)
      for (final cluster in _clusters(members, spacing))
        if (clip == null || clip.overlaps(boundsOf(cluster)))
          reused(cluster, clip) ?? _glassPath(cluster, spacing, cell, clip),
  ];
}

List<List<GlassShape>> _clusters(List<GlassShape> shapes, double spacing) =>
    glassClusters(
      shapes.where((s) => s.width > 0.5 && s.height > 0.5).toList(),
      spacing,
    );

bool _covers(Rect outer, Rect inner) =>
    outer.left <= inner.left &&
    outer.top <= inner.top &&
    outer.right >= inner.right &&
    outer.bottom >= inner.bottom;

/// Outline of every cluster, one path per cluster.
List<GlassPath> glassPaths(
  List<GlassShape> shapes,
  double spacing, [
  double cell = 2,
]) => [
  for (final cluster in _clusters(shapes, spacing))
    _glassPath(cluster, spacing, cell),
];

GlassPath _glassPath(
  List<GlassShape> cluster,
  double spacing,
  double cell, [
  Rect? clip,
]) {
  final outline = clusterOutline(cluster, spacing, cell);
  return GlassPath(
    cluster,
    boundsOf(cluster),
    outline.path,
    clip,
    outline.loops,
  );
}

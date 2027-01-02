/// The photo's colours: adjustments and filters, as one matrix and a few curves. The shaders of
/// both kits use the same numbers; twin `grade.ts`.
library;

import 'dart:math' as math;

import 'document.dart';

const _luma = [0.2126, 0.7152, 0.0722];
const _identity = <double>[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/// What the shader is given: a 3 × 4 colour matrix (rows r, g, b; the last column is added), then
/// the curves.
class Grade {
  const Grade(
    this.matrix, {
    this.shadows = 0,
    this.highlights = 0,
    this.sharpness = 0,
  });

  factory Grade.of({Adjust adjust = const {}, EditFilter? filter}) {
    var matrix = _adjustMatrix(adjust);
    final look = filter == null
        ? null
        : editFilters.where((f) => f.id == filter.id).firstOrNull;
    if (look != null) {
      final full = _after(
        look.tint == null
            ? _identity
            : _gains(look.tint![0], look.tint![1], look.tint![2]),
        _adjustMatrix(look.adjust),
      );
      matrix = _after([
        for (final (i, value) in full.indexed)
          _identity[i] + (value - _identity[i]) * filter!.strength,
      ], matrix);
    }
    return Grade(
      matrix,
      shadows: adjust[Adjustment.shadows] ?? 0,
      highlights: adjust[Adjustment.highlights] ?? 0,
      sharpness: math.max(0, adjust[Adjustment.sharpness] ?? 0),
    );
  }

  final List<double> matrix;
  final double shadows, highlights, sharpness;

  /// It changes nothing.
  bool get isPlain =>
      shadows == 0 &&
      highlights == 0 &&
      sharpness == 0 &&
      matrix.indexed.every((e) => (e.$2 - _identity[e.$1]).abs() < 1e-6);

  /// One colour (0 to 1) through it, without the sharpening, which needs its neighbours. What the
  /// shader does, for tests.
  List<double> color(double r, double g, double b) {
    final m = matrix;
    final out = [
      for (final i in const [0, 4, 8])
        m[i] * r + m[i + 1] * g + m[i + 2] * b + m[i + 3],
    ];
    final luma = (out[0] * _luma[0] + out[1] * _luma[1] + out[2] * _luma[2])
        .clamp(0.0, 1.0);
    final gain =
        (1 + 0.9 * shadows * (1 - luma) * (1 - luma)) *
        (1 + 0.3 * highlights * luma * luma);
    return [for (final value in out) (value * gain).clamp(0.0, 1.0)];
  }
}

/// [next] after [first].
List<double> _after(List<double> next, List<double> first) => [
  for (var r = 0; r < 3; r++)
    for (var c = 0; c < 4; c++)
      next[r * 4] * first[c] +
          next[r * 4 + 1] * first[4 + c] +
          next[r * 4 + 2] * first[8 + c] +
          (c == 3 ? next[r * 4 + 3] : 0),
];
List<double> _gains(double r, double g, double b, [double add = 0]) => [
  r, 0, 0, add, //
  0, g, 0, add,
  0, 0, b, add,
];

List<double> _adjustMatrix(Adjust adjust) {
  double of(Adjustment key) => adjust[key] ?? 0;
  final warmth = of(Adjustment.warmth), fade = of(Adjustment.fade);
  var m = _gains(1 + 0.18 * warmth, 1 + 0.02 * warmth, 1 - 0.18 * warmth);
  final s = 1 + of(Adjustment.saturation);
  m = _after([
    for (var row = 0; row < 3; row++) ...[
      for (var col = 0; col < 3; col++)
        _luma[col] * (1 - s) + (row == col ? s : 0),
      0,
    ],
  ], m);
  final light = 1 + 0.6 * of(Adjustment.brightness);
  m = _after(_gains(light, light, light), m);
  final k = 1 + 0.6 * of(Adjustment.contrast);
  m = _after(_gains(k, k, k, 0.5 - 0.5 * k), m);
  final f = 1 - 0.28 * fade;
  return _after(_gains(f, f, f, 0.18 * fade), m);
}

typedef EditLook = ({String id, Adjust adjust, List<double>? tint});
const _b = Adjustment.brightness,
    _c = Adjustment.contrast,
    _s = Adjustment.saturation,
    _w = Adjustment.warmth,
    _f = Adjustment.fade;

/// The looks the editor offers, in order. Their names are `lab.imageEditor.filter.<id>`.
const List<EditLook> editFilters = [
  (id: 'clean', adjust: {_b: 0.14, _c: 0.14, _s: 0.06, _w: -0.08}, tint: null),
  (id: 'vivid', adjust: {_c: 0.16, _s: 0.38}, tint: null),
  (id: 'bright', adjust: {_b: 0.24, _s: 0.08}, tint: null),
  (id: 'soft', adjust: {_b: 0.1, _c: -0.22, _f: 0.2}, tint: null),
  (id: 'warm', adjust: {_w: 0.5, _s: 0.1}, tint: null),
  (id: 'golden', adjust: {_b: 0.06, _c: 0.06, _f: 0.15}, tint: [1.1, 1, 0.82]),
  (id: 'rose', adjust: {_b: 0.06, _f: 0.25}, tint: [1.08, 0.95, 1]),
  (id: 'cool', adjust: {_w: -0.5, _c: 0.05}, tint: null),
  (id: 'film', adjust: {_f: 0.55, _c: 0.18, _s: -0.2, _w: 0.14}, tint: null),
  (id: 'sepia', adjust: {_s: -1, _f: 0.1}, tint: [1.1, 0.96, 0.76]),
  (id: 'mono', adjust: {_s: -1, _c: 0.1}, tint: null),
  (id: 'noir', adjust: {_s: -1, _c: 0.6, _b: -0.06}, tint: null),
];

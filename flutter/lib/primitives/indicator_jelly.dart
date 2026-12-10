import 'dart:math' as math;

import '../physics/spring.dart';

/// The selection lens's jelly: how a segmented control's or a tab bar's pill deforms as it moves,
/// ported from liquid_glass_widgets' `indicator_jelly.dart` (MIT, measured from UIKit's
/// `_UILiquidLensView` on iOS 27.2; research/liquid-glass/SELECTION-LENS.md). Twin of the web
/// kit's `indicator-jelly.ts`.
///
/// * Travel stretch: after a tap, the edge facing the destination is pulled ahead while the pill
///   thins, peaking about 0.15 s in at about 12 % of its width.
/// * Landing squish: the trailing edge follows a slower, bouncier spring and overshoots the
///   leading one as the pill lands, so it narrows and bulges (more the farther it went).
/// * Drag: an acceleration-driven damped oscillator stretches the pill as the finger speeds up
///   and squishes it (bulging) as it slows down or turns.
///
/// Positions are in cells (one option's width); the deformation is in fractions of the pill.
abstract final class Jelly {
  static const travelStretch = 0.19;
  static const travelStretchSpring = Spring(duration: 0.41, bounce: 0.15);
  static const travelStretchHold = 0.12;
  static const travelStretchRelax = Spring(duration: 0.325, bounce: 0);
  static const travelThinning = 0.55;
  static const travelFlatten = 0.04;
  static const travelFlattenSpring = Spring(duration: 0.35, bounce: 0);
  static const travelFlattenHold = 0.28;
  static const travelFlattenRelax = Spring(duration: 0.2, bounce: 0);
  static const trailing = Spring(duration: 0.66, bounce: 0.31);
  static const squishAnchor = 0.95;
  static const compressionBulge = 1.15;
  static const maxCompression = 0.4;
  static const dragTrailing = 0.185;
  static const maxDragStretch = 0.12;
  static const dragThinning = 1.65;
}

/// A pill's deformation: scales about its centre, and a shift of that centre (fraction of its
/// width).
typedef JellyShape = ({double scaleX, double scaleY, double offsetX});

const JellyShape jellyRest = (scaleX: 1, scaleY: 1, offsetX: 0);

const _tolerance = 5e-4;

double _softLimit(double x, double cap) {
  if (cap <= 0) return 0;
  final e = math.exp(-2 * x / cap);
  return cap * (1 - e) / (1 + e);
}

/// The deformation from the jelly's springs. [lead] is the pill's centre and [trail] its trailing
/// edge's spring, [first]/[last] the end options' centres (all in cells); [direction] the last
/// travel's (+1 right, −1 left). [stretch] (signed) and [flatten] are the travel pulse; [drag] the
/// drag oscillator (positive stretches, negative squishes).
JellyShape resolveJelly({
  required double lead,
  required double trail,
  required double first,
  required double last,
  required double direction,
  required bool dragging,
  double stretch = 0,
  double flatten = 0,
  double? drag,
}) {
  if (![lead, trail, first, last, stretch, flatten].every((v) => v.isFinite) ||
      last - first < 1e-6 ||
      (drag != null && !drag.isFinite)) {
    return jellyRest;
  }
  final separation = lead - trail;
  var right = math.max(stretch, 0.0);
  var left = math.min(stretch, 0.0);
  var scaleY = 1 - Jelly.travelThinning * stretch.abs() - flatten;

  void deform(double u) {
    if (u >= 0) {
      final dx = _softLimit(u, Jelly.maxDragStretch);
      left -= dx / 2;
      right += dx / 2;
      scaleY -= Jelly.dragThinning * dx;
    } else {
      // iOS 27's deceleration/reversal squish and bulge (peak scaleX ≈ 0.870, scaleY ≈ 1.149).
      final squish = _softLimit(-u, 0.13);
      left += squish / 2;
      right -= squish / 2;
      scaleY += 1.55 * squish;
    }
  }

  if (dragging) {
    if (drag != null) {
      deform(drag);
    } else {
      final lag = _softLimit(separation.abs(), Jelly.maxDragStretch);
      if (separation >= 0) {
        left -= lag;
      } else {
        right += lag;
      }
      scaleY -= Jelly.dragThinning * lag;
    }
  } else {
    final dir = direction >= 0 ? 1.0 : -1.0;
    final overshoot = -separation * dir;
    if (overshoot > 0) {
      final squish = math.min(overshoot, Jelly.maxCompression);
      final trailing = squish * (1 + Jelly.squishAnchor) / 2;
      final leading = squish * (1 - Jelly.squishAnchor) / 2;
      if (dir > 0) {
        left += trailing;
        right -= leading;
      } else {
        right -= trailing;
        left += leading;
      }
      scaleY *= 1 + Jelly.compressionBulge * squish;
    }
    if (drag != null && drag.abs() > 1e-6) deform(drag);
    // The leading edge stays pinned at the end of the track, as UIKit's: the overshoot and the
    // relaxing stretch become squish instead of pushing the pill past the last option.
    if (dir > 0) {
      final past = lead - last + right;
      if (past > 0) right -= past;
    } else {
      final past = first - lead - left;
      if (past > 0) left += past;
    }
  }
  return (
    scaleX: math.max(1 + right - left, 0.05),
    scaleY: math.max(scaleY, 0.05),
    offsetX: (right + left) / 2,
  );
}

/// One spring of the jelly, on the frame clock (seconds).
class _JellySpring {
  _JellySpring(this.value) : target = value;

  double value;
  double target;
  double velocity = 0;
  SpringState Function(double t)? _solver;
  double _start = 0;

  bool get active => _solver != null;

  void advance(double now) {
    final solver = _solver;
    if (solver == null) return;
    final state = solver(math.max(0, now - _start));
    value = state.position;
    velocity = state.velocity;
    if ((value - target).abs() <= _tolerance &&
        velocity.abs() <= _tolerance * 10) {
      jumpTo(target);
    }
  }

  void animateTo(double next, Spring spring, double now) {
    advance(now);
    target = next;
    if ((value - next).abs() <= _tolerance &&
        velocity.abs() <= _tolerance * 10) {
      jumpTo(next);
      return;
    }
    _solver = solveSpring(spring, value, next, velocity);
    _start = now;
  }

  void jumpTo(double next) {
    value = next;
    target = next;
    velocity = 0;
    _solver = null;
  }
}

/// The drag oscillator fitted to iOS 27's `_UILiquidLensView` drag frames: low-passed signed
/// speed (85 ms, normalised to a 72 pt cell), high-passed against a slower average, driving a
/// damped oscillator (ω 13.5, ζ 0.45, gain 0.027) in sub-steps of at most 1/120 s.
class _DragOscillator {
  double _u = 0;
  double _ud = 0;
  double _vSmooth = 0;
  double _speedAvg = 0;
  double _lastNow = 0;
  double _lastLead = 0;
  bool _primed = false;

  double get value => _u;

  bool get active =>
      _u.abs() >= 2e-4 ||
      _ud.abs() >= 2e-3 ||
      _vSmooth.abs() >= 5e-3 ||
      _speedAvg >= 5e-3;

  void prime(double now, double lead) {
    _lastNow = now;
    _lastLead = lead;
    _primed = true;
  }

  void advance(
    double now,
    double lead, {
    required bool dragging,
    required double velocityScale,
  }) {
    if (!_primed) {
      prime(now, lead);
      return;
    }
    final raw = now - _lastNow;
    if (raw <= 1e-6) return;
    final dt = math.min(raw, 0.05);
    final v = dragging ? (lead - _lastLead) * velocityScale / dt : 0.0;
    _lastNow = now;
    _lastLead = lead;
    final steps = (dt * 120).ceil().clamp(1, 8);
    final h = dt / steps;
    final alphaIn = 1 - math.exp(-h / 0.085);
    final alphaHp = 1 - math.exp(-h / Jelly.dragTrailing);
    const omega = 13.5;
    for (var s = 0; s < steps; s++) {
      _vSmooth += alphaIn * (v - _vSmooth);
      final speed = _vSmooth.abs();
      _speedAvg += alphaHp * (speed - _speedAvg);
      final target = 0.027 * (speed - _speedAvg);
      _ud += (omega * omega * (target - _u) - 2 * 0.45 * omega * _ud) * h;
      _u += _ud * h;
    }
    if (!active) {
      reset();
      if (dragging) prime(now, lead);
    }
  }

  void reset() {
    _u = _ud = _vSmooth = _speedAvg = 0;
    _primed = false;
  }
}

/// Runs the jelly for a pill whose position spring is driven elsewhere: call [travel] when it
/// heads for a new option, [grab]/[release] around a drag, [advance] every frame with its centre,
/// then read [shape]. Positions in cells; times in seconds.
class JellyDriver {
  final _trail = _JellySpring(0);
  final _stretch = _JellySpring(0);
  final _flatten = _JellySpring(0);
  final _oscillator = _DragOscillator();
  double? _stretchRelaxAt;
  double? _flattenRelaxAt;
  double _direction = 1;
  double? _pending;
  bool _dragging = false;

  /// Pointer speed scale: one cell's width over the 72 pt reference cell, clamped 0.5 … 3.
  double velocityScale = 1;

  /// Still deforming (or dragged): keep calling [advance].
  bool get active =>
      _dragging ||
      _trail.active ||
      _stretch.active ||
      _flatten.active ||
      _oscillator.active ||
      _stretchRelaxAt != null ||
      _flattenRelaxAt != null;

  /// No jelly: everything at rest on [at].
  void snap(double at) {
    _trail.jumpTo(at);
    _stretch.jumpTo(0);
    _flatten.jumpTo(0);
    _oscillator.reset();
    _stretchRelaxAt = _flattenRelaxAt = null;
    _pending = null;
    _dragging = false;
  }

  void _latch(double next, double lead) {
    if (next == _direction) {
      _pending = null;
    } else if ((lead - _trail.value) * next >= 0) {
      _direction = next;
      _pending = null;
    } else {
      _pending = next;
    }
  }

  /// The pill heads from [lead] for [target] (a tap, a key, the owner).
  void travel(double target, double lead, double now) {
    if (_dragging) return;
    final heading = (target - lead).sign;
    if (heading != 0) {
      _stretch.animateTo(
        heading * Jelly.travelStretch,
        Jelly.travelStretchSpring,
        now,
      );
      _flatten.animateTo(Jelly.travelFlatten, Jelly.travelFlattenSpring, now);
      _stretchRelaxAt = now + Jelly.travelStretchHold;
      _flattenRelaxAt = now + Jelly.travelFlattenHold;
    }
    final delta = target - _trail.value;
    if (delta.abs() > 1e-6) _latch(delta.sign, lead);
    _trail.animateTo(target, Jelly.trailing, now);
  }

  /// A finger takes the pill at [lead].
  void grab(double lead, double now) {
    _stretch.animateTo(0, Jelly.travelStretchRelax, now);
    _flatten.animateTo(0, Jelly.travelFlattenRelax, now);
    _stretchRelaxAt = _flattenRelaxAt = null;
    _oscillator.prime(now, lead);
    _trail.jumpTo(lead);
    _dragging = true;
  }

  /// The finger lets go at [lead]; the pill heads for [target].
  void release(double lead, double target, double now) {
    if (!_dragging) return;
    _dragging = false;
    _oscillator.advance(
      now,
      lead,
      dragging: false,
      velocityScale: velocityScale,
    );
    _trail.jumpTo(lead);
    final delta = target - lead;
    if (delta.abs() > 1e-6) {
      _latch(delta.sign, lead);
      _trail.animateTo(target, Jelly.trailing, now);
    }
  }

  /// One frame, with the pill's centre at [lead].
  void advance(double lead, double now) {
    final stretchAt = _stretchRelaxAt;
    if (stretchAt != null && now >= stretchAt) {
      _stretchRelaxAt = null;
      _stretch.animateTo(0, Jelly.travelStretchRelax, now);
    }
    final flattenAt = _flattenRelaxAt;
    if (flattenAt != null && now >= flattenAt) {
      _flattenRelaxAt = null;
      _flatten.animateTo(0, Jelly.travelFlattenRelax, now);
    }
    if (_dragging) {
      _trail.jumpTo(lead);
    } else {
      _trail.advance(now);
    }
    _stretch.advance(now);
    _flatten.advance(now);
    if (_dragging || _oscillator.active) {
      _oscillator.advance(
        now,
        lead,
        dragging: _dragging,
        velocityScale: velocityScale,
      );
    }
  }

  /// The deformation now, for a pill centred at [lead] between options centred [first] …
  /// [last].
  JellyShape shape(double lead, double first, double last) {
    final pending = _pending;
    if (pending != null && (lead - _trail.value) * pending >= 0) {
      _direction = pending;
      _pending = null;
    }
    return resolveJelly(
      lead: lead,
      trail: _trail.value,
      first: first,
      last: last,
      direction: _direction,
      dragging: _dragging,
      stretch: _stretch.value,
      flatten: _flatten.value,
      drag: _dragging || _oscillator.active ? _oscillator.value : null,
    );
  }
}

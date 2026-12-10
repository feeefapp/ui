import 'dart:math' as math;
import 'dart:ui' show Rect;

import '../glass/press.dart';
import '../physics/spring.dart';

/// Pure maths of a control's glass lens (the moving part of a segmented control, a switch or a
/// slider that turns into clear glass while pressed or dragged), the switch's drag-to-toggle, a
/// content button's press scale and the invisible touch hit area: the twin of `@feeef.dev/ui/primitives/lens-model` (vectors in
/// `test/fixtures/lens.json`).

/// How much a pressed switch or slider thumb grows into its lens: iOS 26.2's 37 × 24 thumb becomes
/// a 57 × 37 lens (`research/liquid-glass/LENS-MEASURED.md` §1). A segmented pill grows by
/// [lensPillLift] instead.
const double lensThumbScale = 1.54;

/// How much a held pill lens magnifies what it holds, about its centre, at full lift: iOS 26's held
/// tab bar draws its Home label 32.1 pt wide under the glass against 27.3 pt at rest (×1.18; the
/// badge keeps its size and is carried into the rim, where the glass smears it). The web kit's
/// `LENS_CONTENT_MAGNIFY`.
const double lensContentMagnify = 1.18;

/// The magnification at lift [lens] (0 rest … 1 glass): 1 at rest.
double lensMagnify(double lens) =>
    1 + (lensContentMagnify - 1) * (lens.isFinite ? lens.clamp(0.0, 1.0) : 0.0);

/// Which control a pill lens belongs to: its lift differs ([lensPillLift]).
enum LensPillKind { tab, segmented }

/// How far (px) a liquid pill lens reaches past its rest pill on each side, `x` left and right,
/// `y` above and below, per control, measured on iOS 26.3: the held tab bar grows a 94.7 × 53.7 pt
/// rest pill into a 111.7 × 70.1 pt lens; a segment's 96 × 28 pill becomes 120 × 44
/// (liquid_glass_widgets' iOS 27 `indicatorExpansion`). The web kit's `LENS_PILL_LIFT`.
const Map<LensPillKind, ({double x, double y})> lensPillLift = {
  LensPillKind.tab: (x: 8.5, y: 8.2),
  LensPillKind.segmented: (x: 12, y: 8),
};

/// The glass a pill [rect] at rest (corner [radius]) turns into at [lens] (0 rest … 1 glass): a
/// lens that bends what is behind it ([lifts]: liquid glass where refraction runs) lifts out by
/// [lensPillLift] for its [kind] (corners grow with it), out past the track as iOS's, its rim showing what lies
/// just beyond it; one that can't bend keeps the pill's own box, so it never shows
/// the track's edge or what is past it. The twin of the web kit's `lensPillShape`.
({Rect rect, double radius}) lensPillShape(
  Rect rect,
  double radius,
  double lens,
  bool lifts,
  LensPillKind kind,
) {
  final t = lifts && lens.isFinite ? lens.clamp(0.0, 1.0) : 0.0;
  final lift = lensPillLift[kind]!;
  final x = lift.x * t;
  final y = lift.y * t;
  final r = math.min(radius, math.min(rect.width, rect.height) / 2);
  return (
    rect: Rect.fromLTRB(
      rect.left - x,
      rect.top - y,
      rect.right + x,
      rect.bottom + y,
    ),
    radius: r + y,
  );
}

/// The lens stretches by the distance the pointer covers in this many seconds (rubber-banded).
const double lensStretchTime = 0.1;

/// How far (px) a switch thumb can be pulled past either end, with rubber-band resistance.
const double switchOverdrag = 6;

/// Deceleration a released switch thumb is projected with ([projectMomentum]), like a segmented
/// pill.
const double switchDeceleration = 0.97;

/// How much a filled, tonal, elevated, outlined or destructive button in content grows while
/// pressed: a subtle, iOS-like give with no glow. Glass (toolbar) buttons swell by
/// [glassPressScale].
const double contentPressScale = 1.03;

/// Travel (px) before a press on a switch becomes a drag: mouse and pen.
const double switchSlopMouse = 4;

/// Travel (px) before a press on a switch becomes a drag: touch.
const double switchSlopTouch = 10;

/// How far (px, signed) a lens stretches along a drag moving at [velocity] px/s.
double lensStretch(double velocity) =>
    glassStretch(velocity * lensStretchTime, 0).x;

/// Where a dragged switch thumb is, as 0 (off) … 1 (on): where it started plus the pointer's
/// travel [dx] (px, logical: toward on is positive) over the thumb's [travel] (px), with a slight
/// rubber band past either end.
double switchDragPosition(double start, double dx, double travel) {
  if (!(travel > 0)) return start;
  return rubberBandClamp(start * travel + dx, 0, travel, switchOverdrag) /
      travel;
}

/// The state a released switch thumb settles on: where its momentum ([velocity] in positions per
/// second) would carry it, so a flick toggles and a careful drop stays on its side.
double switchSnap(double position, double velocity) =>
    projectMomentum(position, velocity, switchDeceleration) >= 0.5 ? 1 : 0;

/// How far (px) a control [size] px long reaches past each edge to make a [target] px hit area.
double touchOutset(double size, double target) =>
    target > size ? (target - size) / 2 : 0;

import 'dart:math' as math;
import 'dart:ui' show Rect, Size;

import '../glass/press.dart';
import '../physics/spring.dart';

/// Pure maths of a control's glass lens (the moving part of a segmented control, a switch or a
/// slider that turns into clear glass while pressed or dragged), the switch's drag-to-toggle, a
/// content button's press scale and the invisible touch hit area: the twin of `@feeef.dev/ui/primitives/lens-model` (vectors in
/// `test/fixtures/lens.json`).

/// How much a pressed switch or slider thumb grows into its lens: iOS 26.2's 37 × 24 thumb becomes
/// a 57 × 37 lens (`research/liquid-glass/LENS-MEASURED.md` §1). A segmented pill grows by
/// [lensPillLiftX] and [lensPillLiftY] instead.
const double lensThumbScale = 1.54;

/// How far (px) a liquid pill lens (segmented control, tab bar) reaches past its rest pill on the
/// left and the right: [share] of the pill's width plus [px]. iOS 26.2's 96.6 × 27.7 segment pill
/// becomes a 119.7 × 43.3 lens and its 75.5 × 54 tab pill a 96 × 74.3 one (the light tunnel,
/// LENS-MEASURED.md §7). The web kit's `LENS_PILL_LIFT.x`.
const ({double share, double px}) lensPillLiftX = (share: 0.06, px: 5.8);

/// How far (px) a liquid pill lens reaches past its rest pill above and below (its corners grow
/// by the same): [share] of the pill's height plus [px]. The web kit's `LENS_PILL_LIFT.y`.
const ({double share, double px}) lensPillLiftY = (share: 0.09, px: 5.3);

/// The lift (px, each side) of a [size] pill at full lens. The web kit's `lensPillLift`.
({double x, double y}) lensPillLift(Size size) => (
  x: lensPillLiftX.share * size.width + lensPillLiftX.px,
  y: lensPillLiftY.share * size.height + lensPillLiftY.px,
);

/// How much a tab (its icon and label) grows under the lens, like iOS 26.2's tab item (26.7 → 32 pt
/// wide, LENS-MEASURED.md §4). A segment's label keeps its size under the lens (iOS 26.3, the light
/// tunnel, §7). The backdrop itself never grows. The web kit's `LENS_LABEL_SCALE`.
const double lensLabelScale = 1.2;

/// The glass a pill [rect] at rest (corner [radius]) turns into at [lens] (0 rest … 1 glass): a
/// lens that bends what is behind it ([lifts]: liquid glass where refraction runs) lifts out by
/// [lensPillLift] (corners grow with it), out past the track as iOS's, its rim showing what lies
/// just beyond it; one that can't bend keeps the pill's own box, so it never shows
/// the track's edge or what is past it. The twin of the web kit's `lensPillShape`.
({Rect rect, double radius}) lensPillShape(
  Rect rect,
  double radius,
  double lens,
  bool lifts,
) {
  final t = lifts && lens.isFinite ? lens.clamp(0.0, 1.0) : 0.0;
  final lift = lensPillLift(rect.size);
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

/// The scale of an option under the lens, around the option's own centre: [lensLabelScale] eased in
/// with [lens] and by how much of the option it covers ([lensCoverage]; 1 for the option it rests
/// on), so a dragged lens grows the options it passes and never tears their content. The twin of
/// the web kit's `lensInkZoom`.
double lensInkZoom(double lens, [double coverage = 1]) {
  if (!lens.isFinite || !coverage.isFinite) return 1;
  return 1 +
      (lensLabelScale - 1) * lens.clamp(0.0, 1.0) * coverage.clamp(0.0, 1.0);
}

/// How strongly an option shows the selected ink, 0 … 1. At rest the ink is cut to the pill as it
/// passes (1 inside it); under the lens the cut opens to the whole option ([lens] of the way) and
/// the ink fades with how much of the option the lens covers ([coverage]), so a label changes
/// colour as one piece. The twin of the web kit's `lensInkAlpha`.
double lensInkAlpha(double lens, double coverage) {
  final l = lens.isFinite ? lens.clamp(0.0, 1.0) : 0.0;
  final c = coverage.isFinite ? coverage.clamp(0.0, 1.0) : 0.0;
  return 1 - l * (1 - c);
}

/// How much of an option's plain (unselected) content shows under its ink: all of it at rest (the
/// ink is cut to the pill and the plain content shows around it); under the lens it fades out as
/// the ink fades in, so the two copies crossfade and never stack at full strength. The twin of the
/// web kit's `lensPlainAlpha`.
double lensPlainAlpha(double lens, double coverage) {
  final l = lens.isFinite ? lens.clamp(0.0, 1.0) : 0.0;
  return 1 - l * lensInkAlpha(lens, coverage);
}

/// How much of an option ([start], [width] along the track) the pill ([pillStart], [pillWidth])
/// covers, 0 … 1: 1 when their centres meet, 0 an option's width apart, eased (smoothstep) between.
/// The twin of the web kit's `lensCoverage`.
double lensCoverage(
  double pillStart,
  double pillWidth,
  double start,
  double width,
) {
  if (!(width > 0) ||
      !pillStart.isFinite ||
      !pillWidth.isFinite ||
      !start.isFinite) {
    return 0;
  }
  final t = 1 - (pillStart + pillWidth / 2 - (start + width / 2)).abs() / width;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * (3 - 2 * t);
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

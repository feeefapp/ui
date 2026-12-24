import 'dart:math' as math;
import 'dart:typed_data';

import '../brand/pixel_noise.dart' show imul32;

/// Scroll distance (px) over which an edge wash fades in.
const double scrollFadeZone = 80;

/// Wash strength at rest when the content doesn't scroll.
const double scrollRestTop = 0.28, scrollRestBottom = 0.48;

double _nonnegative(double value) => value.isFinite ? math.max(0, value) : 0;

/// Edge wash opacities for a scroll [offset] within [extent] (max scroll), including underflow and
/// overscroll: the twin of `scrollEdgeOpacities` in `@feeef.dev/ui/scroll`.
({double top, double bottom}) scrollEdgeOpacities(
  double offset,
  double extent, [
  double fadeZone = scrollFadeZone,
]) {
  final max = _nonnegative(extent);
  if (max <= 1) return (top: scrollRestTop, bottom: scrollRestBottom);
  final position = math.min(max, _nonnegative(offset));
  final zone = math.max(1.0, _nonnegative(fadeZone));
  return (
    top: (position / zone).clamp(0.0, 1.0),
    bottom: ((max - position) / zone).clamp(0.0, 1.0),
  );
}

/// How much of the bottom safe area a floating bar or dock overlaps. The inset (34 on an iPhone)
/// reserves the home indicator's room, but iOS 26's floating bars (Music, Photos) sit over its
/// upper part: their bottom edge is 20 from the screen's, not 34 + the gap.
const double floatingIndicatorBand = 14;

/// The side margin of a floating tab bar on a phone: iOS 26's bars (Music, Photos) float in from
/// both edges by about the distance they keep from the bottom, not edge to edge.
const double floatingBarSide = 20;

/// How far a floating bar's bottom edge rises from the screen's: the safe inset less the band it
/// overlaps ([floatingIndicatorBand]), and never below [gap] (no home indicator).
///
/// An inset taller than [floatingIndicatorMaxInset] is a row of system buttons (Android's
/// 3-button or 2-button bar, 48), not a thin indicator: the bar sits [gap] above it instead.
double floatingBarBottom(double gap, double safeBottom) {
  final safe = _nonnegative(safeBottom);
  if (safe > floatingIndicatorMaxInset) return safe + _nonnegative(gap);
  return math.max(_nonnegative(gap), safe - floatingIndicatorBand);
}

/// The tallest bottom inset that is a home indicator or gesture handle (iPhone 34, Android
/// gesture bars 16 to 34). Android's button bars are 48.
const double floatingIndicatorMaxInset = 40;

/// What a bottom float sits above, beyond its edge [gap]: a host's reservation over the safe area
/// ([extra], a tab bar), or on its own the lowered inset of [floatingBarBottom]. [presence] is how
/// much of the host's bar is there: the float glides between the two while the bar comes or goes.
double floatingBottomBase(
  double gap,
  double safeBottom,
  double extra, [
  double presence = 1,
]) {
  final own = floatingBarBottom(gap, safeBottom) - _nonnegative(gap);
  if (extra <= 0 && presence == 1) return own;
  return own * (1 - presence) + safeBottom * presence + extra;
}

/// How much of a tab bar shows when the keyboard covers [covered] px of what is above the home
/// indicator: it is gone once the keyboard has risen twice the room it takes ([reserve]), so a
/// float above the bar rises from the first frame and never dips.
double tabBarPresence(double covered, double reserve) => reserve <= 0
    ? (covered > 0 ? 0 : 1)
    : (1 - covered / (2 * reserve)).clamp(0.0, 1.0);

/// Float height plus the edge gap on both sides. A missing float leaves normal content padding.
double scrollContentReserve(double height, double gap, double padding) =>
    height > 0
    ? _nonnegative(height) + _nonnegative(gap) * 2
    : _nonnegative(padding);

/// Minimum movement to reveal one interval.
double scrollRevealDelta(
  double start,
  double end,
  double visibleStart,
  double visibleEnd, {
  bool center = false,
}) {
  if (![start, end, visibleStart, visibleEnd].every((v) => v.isFinite)) {
    return 0;
  }
  if (center) return (start + end - visibleStart - visibleEnd) / 2;
  if (start < visibleStart && end > visibleEnd) return 0;
  if (start < visibleStart) return start - visibleStart;
  if (end > visibleEnd) return end - visibleEnd;
  return 0;
}

/// Static seeded square dithering for a wash: one level 0–11 per cell, row by row (the twin of
/// `scrollWashPaths`, which returns the same cells as SVG paths).
Uint8List scrollWashLevels(int columns, int rows) {
  final levels = Uint8List(columns * rows);
  for (var y = 0; y < rows; y++) {
    final falloff = math.pow(1 - y / math.max(1, rows - 1), 2);
    for (var x = 0; x < columns; x++) {
      final hash =
          (imul32(x + 17, 374761393) ^ imul32(y + 31, 668265263)) & 0xffffffff;
      final noise = (hash % 100) / 100;
      levels[y * columns + x] =
          ((falloff + (noise - 0.5) * 0.3).clamp(0.0, 1.0) * 11).round();
    }
  }
  return levels;
}

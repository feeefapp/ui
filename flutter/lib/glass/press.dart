import 'dart:math' as math;
import 'dart:ui';

import '../physics/spring.dart';
import 'geometry.dart';

/// Press response for interactive glass, after Apple's `.interactive()`: the twin of
/// `@feeef.dev/ui/glass/press`.

/// How much a pressed bubble grows.
const double glassPressScale = 1.06;

/// The farthest (px) a bubble stretches toward a drag, however far the finger goes.
const double glassStretchLimit = 12;

/// Fraction of the stretch the bubble's content follows.
const double glassContentFollow = 0.4;

/// Radius (px) the touch glow starts from; it spreads to [glassGlowRadius] on [Springs.smooth].
const double glassGlowStart = 8;

/// The light a held tab bar takes (iOS 26.3, the light tunnel, LENS-MEASURED.md §7): over its whole
/// bubble, and only it, a uniform `lift` (the white laid over it) plus a `halo` as strong again,
/// flat to `core` px from the finger and fading as exp(-(d - core) / `falloff`) beyond. On the 62 pt
/// bar the glass and its icons rise 11 levels, 22 near the finger; the lens over the finger shows
/// the lit glass. It is full ~100 ms after the press and gone ~330 ms after release. The twin of
/// the web kit's `GLASS_HELD_GLOW`.
const glassHeldGlow = (lift: .054, halo: .054, core: 58.0, falloff: 31.0);

/// The held glow's halo radius (px): its core plus five falloffs.
const double heldGlowRadius = 58 + 5 * 31;

/// Stops of the held glow's halo over [heldGlowRadius]: (offset, opacity).
List<(double, double)> heldGlowStops() {
  const g = glassHeldGlow;
  return [
    (0, g.halo),
    for (var k = 0; k < 9; k++)
      (
        (g.core + k * g.falloff * 5 / 8) / heldGlowRadius,
        g.halo * math.exp(-k * 5 / 8),
      ),
  ];
}

/// How far the touch glow under a press spreads over glass [width] px wide.
double glassGlowRadius(double width) => width > 120 ? width : 120;

/// Stretch (px) for a drag of [dx], [dy] from where the press started.
({double x, double y}) glassStretch(
  double dx,
  double dy, [
  double limit = glassStretchLimit,
]) => (x: rubberBand(dx, limit * 4) / 4, y: rubberBand(dy, limit * 4) / 4);

/// The drawn shape of a pressed bubble: scaled around its centre, then lengthened toward the
/// stretch and slightly narrowed across it.
/// Where a bubble's content sits this frame: how far it rides with its glass, its press swell,
/// and the clip that keeps it inside its glass ([glassContentClip]).
typedef GlassContent = ({
  Offset offset,
  double scale,
  ({Rect rect, double radius})? clip,
});

/// Content at rest: in its place, unscaled, unclipped.
const GlassContent glassContentAtRest = (
  offset: Offset.zero,
  scale: 1,
  clip: null,
);

/// The part of a bubble's content box (its own px) that keeps a bubble's content inside its glass while the
/// glass is smaller than the content (a bubble springing to a wider layout, or materializing), so
/// the glass reveals the content instead of the content sticking out of it; null when the glass
/// covers it. [layout] is the content's box, [offset] how far it rides with the glass, [glass]
/// the glass drawn this frame (unpressed: a press swells content and glass together). The twin of
/// the web kit's `glassContentClip`.
({Rect rect, double radius})? glassContentClip(
  Rect layout,
  Offset offset,
  GlassShape glass,
) {
  final box = layout.shift(offset);
  final left = glass.x - box.left;
  final top = glass.y - box.top;
  final right = box.right - (glass.x + glass.width);
  final bottom = box.bottom - (glass.y + glass.height);
  if ([left, top, right, bottom].reduce(math.max) < 0.5) return null;
  return (
    rect: Rect.fromLTRB(
      math.max(0, left),
      math.max(0, top),
      layout.width - math.max(0, right),
      layout.height - math.max(0, bottom),
    ),
    radius: math.max(0, glass.radius),
  );
}

GlassShape pressedShape(
  GlassShape shape,
  double scale,
  double stretchX,
  double stretchY,
) {
  final width = shape.width * scale;
  final height = shape.height * scale;
  final ax = stretchX.abs(), ay = stretchY.abs();
  final w = width + ax - ay * 0.25;
  final h = height + ay - ax * 0.25;
  final cx = shape.x + shape.width / 2 + stretchX / 2;
  final cy = shape.y + shape.height / 2 + stretchY / 2;
  return GlassShape(
    x: cx - w / 2,
    y: cy - h / 2,
    width: w < 0 ? 0 : w,
    height: h < 0 ? 0 : h,
    radius: shape.radius * scale,
  );
}

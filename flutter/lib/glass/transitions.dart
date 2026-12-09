import 'dart:math' as math;
import 'dart:ui';

/// How bubbles change when the layout changes: the twin of `@feeef.dev/ui/glass/transitions`. A
/// bubble's glass belongs to its content: it never travels to or from another bubble.
/// - a new bubble overlapping a bubble that just left grows out of it (a replacement in its place,
///   or one bubble splitting into several where it stood);
/// - any other new bubble materializes in its own place, its content fading in with it;
/// - a leaving bubble is absorbed into the new bubble it overlaps (several merging into one where
///   they stood); any other leaves with its element, on the same frame.
sealed class GlassBirth {
  const GlassBirth(this.id);
  final String id;
}

/// Start at [from] (the bubble that just left there) and spring to the target.
final class GlassGrow extends GlassBirth {
  const GlassGrow(super.id, this.source, this.from);
  final String source;
  final Rect from;
}

/// Start as a point at the target's centre and spring open.
final class GlassMaterialize extends GlassBirth {
  const GlassMaterialize(super.id);
}

sealed class GlassDeath {
  const GlassDeath(this.id);
  final String id;
}

/// Keep drawing the leaving bubble while it springs into [into] (the new bubble it overlaps), then
/// drop it.
final class GlassAbsorb extends GlassDeath {
  const GlassAbsorb(super.id, this.target, this.into);
  final String target;
  final Rect into;
}

/// Drop it now, with its element.
final class GlassVanish extends GlassDeath {
  const GlassVanish(super.id);
}

double _overlap(Rect a, Rect b) =>
    math.max(0.0, math.min(a.right, b.right) - math.max(a.left, b.left)) *
    math.max(0.0, math.min(a.bottom, b.bottom) - math.max(a.top, b.top));

/// The candidate [rect] overlaps most, if any.
(String, Rect)? _covering(Rect rect, Map<String, Rect> candidates) {
  (String, Rect, double)? best;
  for (final MapEntry(key: id, value: other) in candidates.entries) {
    final shared = _overlap(rect, other);
    if (shared > 0 && (best == null || shared > best.$3)) {
      best = (id, other, shared);
    }
  }
  return best == null ? null : (best.$1, best.$2);
}

/// Plans births and deaths between two measurements. [previous]: current visual rects of bubbles
/// drawn before the change (including ones leaving); [next]: targets after the change.
({List<GlassBirth> births, List<GlassDeath> deaths}) planGlassTransition(
  Map<String, Rect> previous,
  Map<String, Rect> next,
) {
  final leaving = {
    for (final e in previous.entries)
      if (!next.containsKey(e.key)) e.key: e.value,
  };
  final births = <GlassBirth>[
    for (final MapEntry(key: id, value: rect) in next.entries)
      if (!previous.containsKey(id))
        switch (_covering(rect, leaving)) {
          (final source, final from) => GlassGrow(id, source, from),
          null => GlassMaterialize(id),
        },
  ];
  final born = {
    for (final e in next.entries)
      if (!previous.containsKey(e.key)) e.key: e.value,
  };
  final deaths = <GlassDeath>[
    // A neighbour sliding into its place is not a merge: only a new bubble takes its glass.
    for (final MapEntry(key: id, value: rect) in leaving.entries)
      switch (_covering(rect, born)) {
        (final target, final into) => GlassAbsorb(id, target, into),
        null => GlassVanish(id),
      },
  ];
  return (births: births, deaths: deaths);
}

/// True when [a] and [b] have the same size within half a pixel, wherever they sit.
bool sameSize(Rect a, Rect b) =>
    (a.width - b.width).abs() < 0.5 && (a.height - b.height).abs() < 0.5;

/// True when the window was resized and the container's bubbles only moved with it: the same
/// bubbles, each its own size. Their glass then follows the layout exactly: springing through a
/// window resize leaves every bubble anchored to the far edge (the start, right to left) trailing
/// behind its content. Bubbles coming, going or resizing still spring, and so does a row whose own
/// content moved them (the window kept its size). The twin of the web kit's `glassWindowResized`.
bool glassWindowResized(
  Size? previousSize,
  Size size,
  Map<String, Rect> previous,
  Map<String, Rect> next,
) {
  if (previousSize == null ||
      ((previousSize.width - size.width).abs() < 0.5 &&
          (previousSize.height - size.height).abs() < 0.5)) {
    return false;
  }
  if (previous.length != next.length) return false;
  for (final MapEntry(key: id, value: rect) in next.entries) {
    final before = previous[id];
    if (before == null || !sameSize(before, rect)) return false;
  }
  return true;
}

/// True when [a] and [b] describe the same rect within half a pixel.
bool sameRect(Rect a, Rect b) =>
    (a.left - b.left).abs() < 0.5 &&
    (a.top - b.top).abs() < 0.5 &&
    (a.width - b.width).abs() < 0.5 &&
    (a.height - b.height).abs() < 0.5;

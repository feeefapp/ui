import 'dart:math' as math;
import 'dart:ui' show Offset, Rect;

/// The tab bar's minimize morph as pure geometry: the twin of
/// `src/containers/tab-view-minimize.ts`. One progress value runs from 0 (the full bar, the
/// accessory above it) to 1 (the selected tab as a round bubble at the leading edge, the search
/// bubble, if any, a round bubble at the trailing edge, the accessory filling the row between
/// them). Scrolling moves the progress; every frame places the pieces between the boxes measured
/// at rest.

/// Boxes measured with the bar full, in the chrome's coordinates.
class MinimizeBoxes {
  const MinimizeBoxes({
    required this.chrome,
    required this.bar,
    required this.track,
    required this.option,
    required this.icon,
    required this.accessory,
    this.search,
    required this.gap,
    required this.rtl,
  });

  final Rect chrome;
  final Rect bar;

  /// The tabs' resting width: held while minimizing, the bar clips them.
  final double track;

  /// The selected tab.
  final Rect option;

  /// How far the selected tab's icon is from the tab's centre (it moves there as the label goes).
  final Offset icon;
  final Rect? accessory;

  /// The search bubble (a tab with the search role, beside the bar).
  final Rect? search;

  /// Space between the accessory and the bar.
  final double gap;
  final bool rtl;
}

/// Where the pieces sit at one progress value.
class MinimizeFrame {
  const MinimizeFrame({
    required this.bar,
    required this.accessory,
    this.search,
    required this.trackShift,
    required this.icon,
  });

  final Rect bar;

  /// The accessory's left, top and width (its height stays its own): `Rect.fromLTWH(x, y, w, 0)`.
  final Rect? accessory;

  /// The search bubble: it shrinks to a circle as small as the bar's, at the trailing edge.
  final Rect? search;

  /// Moves the tabs so the selected one ends centred in the round bubble.
  final Offset trackShift;

  /// Moves the selected icon to the centre of its tab.
  final Offset icon;
}

/// Scroll distance (px) that takes the bar from full to minimized.
const double minimizeDistance = 56;

/// Scrolling back up restores it over a shorter distance, so the bar returns readily.
const double restoreDistance = 40;

/// The minimized bubble's diameter (iOS 27: a 40pt tab in a 48pt glass circle), centred on the
/// line the full bar sat on.
const double minimizedSize = 48;

/// Within this distance of the top the bar can't be more minimized than the scroll position
/// allows.
const double minimizeTop = 24;

double _lerp(double a, double b, double t) => a + (b - a) * t;
double _clamp01(double v) => math.min(1, math.max(0, v));

/// The bar gives up its width early...
double _early(double t) => 1 - math.pow(1 - t, 4).toDouble();

/// ...and the accessory drops into the row only once the bar has made room (smoothstep, delayed).
double _descend(double t) {
  final u = _clamp01((t - 0.35) / 0.65);
  return u * u * (3 - 2 * u);
}

/// The progress after the content scrolled by [delta] px to [top].
double minimizeProgress(double progress, double delta, double top) {
  if (top <= 0) return 0;
  final next =
      progress + delta / (delta > 0 ? minimizeDistance : restoreDistance);
  return _clamp01(math.min(next, top / minimizeTop));
}

/// Where the pieces sit at progress [t].
MinimizeFrame minimizeGeometry(MinimizeBoxes at, double t) {
  final p = _clamp01(t);
  final round = math.min(at.bar.height, minimizedSize);
  final barEnd = at.rtl ? at.chrome.width - round : 0.0;
  final shrink = _early(p);
  final height = _lerp(at.bar.height, round, shrink);
  final bar = Rect.fromLTWH(
    _lerp(at.bar.left, barEnd, shrink),
    at.bar.top + (at.bar.height - height) / 2,
    _lerp(at.bar.width, round, shrink),
    height,
  );
  Rect? search;
  final s = at.search;
  if (s != null) {
    final size = _lerp(s.height, round, shrink);
    search = Rect.fromLTWH(
      _lerp(s.left, at.rtl ? 0 : at.chrome.width - round, shrink),
      at.bar.top + (at.bar.height - size) / 2,
      _lerp(s.width, round, shrink),
      size,
    );
  }
  // Room the trailing circle keeps once minimized.
  final trailing = s != null ? round + at.gap : 0.0;
  Rect? accessory;
  final a = at.accessory;
  if (a != null) {
    final y = _lerp(
      a.top,
      at.bar.top + (at.bar.height - a.height) / 2,
      _descend(p),
    );
    // Its edges glide to the circles' sides; once it shares their row it never crosses them, so
    // the accessory makes room as the bar and the search bubble give it.
    final sharesRow = y + a.height > at.bar.top;
    if (at.rtl) {
      var left = _lerp(a.left, trailing, shrink);
      var right = _lerp(a.right, at.chrome.width - round - at.gap, shrink);
      if (sharesRow) {
        right = math.min(right, bar.left - at.gap);
        if (search != null) left = math.max(left, search.right + at.gap);
      }
      accessory = Rect.fromLTWH(left, y, math.max(0, right - left), 0);
    } else {
      var right = _lerp(a.right, at.chrome.width - trailing, shrink);
      var left = _lerp(a.left, round + at.gap, shrink);
      if (sharesRow) {
        left = math.max(left, bar.right + at.gap);
        if (search != null) right = math.min(right, search.left - at.gap);
      }
      accessory = Rect.fromLTWH(left, y, math.max(0, right - left), 0);
    }
  }
  final optionCentre = at.option.left - at.bar.left + at.option.width / 2;
  final optionMiddle = at.option.top - at.bar.top + at.option.height / 2;
  return MinimizeFrame(
    bar: bar,
    accessory: accessory,
    search: search,
    trackShift: Offset(
      (round / 2 - optionCentre) * shrink,
      (round / 2 - optionMiddle) * shrink,
    ),
    icon: at.icon * p,
  );
}

// Compact (`TabMinimize.compact`): the bar keeps every tab and shrinks a little, its labels fading
// out and its icons gliding to the middle of their tabs, then grows back. Scrolling only picks the
// end: a run of [compactTrigger] px down compacts it, [restoreTrigger] px up (or the top) restores
// it, and a spring carries it there, so wheel steps and finger jitter never show in the bar.

/// The compact bar's height: the 62pt bar scaled by 52/62, so its 28pt glyphs ink about 23pt.
const double compactHeight = 52;

/// Scroll run (px) down that compacts the bar.
const double compactTrigger = 20;

/// Scroll run (px) up that restores it: shorter, so the bar comes back readily.
const double restoreTrigger = 10;

/// The scroll state compacting keeps: the end the bar is heading to and the run in one direction.
typedef CompactScroll = ({int target, double run});

/// The state after the content scrolled by [delta] px to [top].
CompactScroll compactScroll(CompactScroll state, double delta, double top) {
  if (delta == 0) return state;
  final run = delta.sign == state.run.sign ? state.run + delta : delta;
  if (top <= minimizeTop) return (target: 0, run: run);
  if (run >= compactTrigger) return (target: 1, run: run);
  if (run <= -restoreTrigger) return (target: 0, run: run);
  return (target: state.target, run: run);
}

/// Where the pieces sit at one compact progress value.
class CompactFrame {
  const CompactFrame({
    required this.bar,
    required this.accessory,
    this.search,
    required this.scale,
    required this.icon,
  });

  final Rect bar;

  /// The accessory's left, top and width (it moves down with the bar's top edge; its height stays
  /// its own): `Rect.fromLTWH(x, y, w, 0)`.
  final Rect? accessory;
  final Rect? search;

  /// The tabs' scale (1 at rest), from their top-left corner: the bar's box scales by it too.
  final double scale;

  /// Moves every icon (in the tabs' own pixels) to the middle of its tab as the labels fade.
  final Offset icon;
}

/// Where the pieces sit at compact progress [t]: the bar and the search bubble scale about their
/// bottom edge and the row stays centred.
CompactFrame compactGeometry(MinimizeBoxes at, double t) {
  final p = _clamp01(t);
  final scale = _lerp(1, math.min(1, compactHeight / at.bar.height), p);
  final width = at.bar.width * scale;
  final height = at.bar.height * scale;
  final s = at.search;
  final searchWidth = s == null ? 0.0 : s.width * scale;
  final row = width + (s == null ? 0 : at.gap + searchWidth);
  final restLeft = s == null ? at.bar.left : math.min(at.bar.left, s.left);
  final restRight = s == null ? at.bar.right : math.max(at.bar.right, s.right);
  final left = (restLeft + restRight) / 2 - row / 2;
  final searchFirst = s != null && s.left < at.bar.left;
  final bar = Rect.fromLTWH(
    searchFirst ? left + searchWidth + at.gap : left,
    at.bar.bottom - height,
    width,
    height,
  );
  final search = s == null
      ? null
      : Rect.fromLTWH(
          searchFirst ? left : left + width + at.gap,
          s.top + s.height * (1 - scale),
          searchWidth,
          s.height * scale,
        );
  final a = at.accessory;
  return CompactFrame(
    bar: bar,
    accessory: a == null
        ? null
        : Rect.fromLTWH(a.left, a.top + at.bar.height - height, a.width, 0),
    search: search,
    scale: scale,
    icon: Offset(0, at.icon.dy * p),
  );
}

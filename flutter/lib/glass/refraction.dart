import 'dart:math' as math;

import 'package:flutter/foundation.dart';

/// Refraction profile, the twin of `@feeef.dev/ui/glass/refraction`: at depth `t` from the edge a
/// pixel shows the backdrop from `shift · (1 - t / bezel)^4` deeper inside. Our own fit to
/// measurements of rendered Liquid Glass (`ui/research/liquid-glass/FINDINGS.md`). The fragment
/// shader `shaders/glass_refraction.frag` evaluates the same profile per pixel.

/// Bezel width (px) of large glass: where the bend fades to nothing.
const double glassBezel = 27;

/// Largest shift (px), at the very edge of large glass.
const double glassRefraction = 47;

/// Exponent of the bend's fall-off across the bezel.
const double glassBezelPower = 4;

/// Glass whose shorter side reaches this (px) bends fully; smaller glass scales bezel and shift.
const double glassLargeSide = 88;

/// How fast smaller glass shrinks its bezel: scale = (side / [glassLargeSide]) ^ this.
const double glassSizeExponent = 0.78;

/// Bezel and shift scale for glass whose shorter side is [side] px (1 for large glass).
double refractionScale(double side) {
  if (!(side > 0)) return 0;
  return math
      .pow(math.min(1.0, side / glassLargeSide), glassSizeExponent)
      .toDouble();
}

/// Bend at one point from its signed distance [d] (negative inside) and the outward normal
/// ([nx], [ny]): a shift toward the inside, -1…1 per axis as a share of the largest shift.
({double x, double y}) refractionAt(
  double d,
  double nx,
  double ny, [
  double bezel = glassBezel,
]) {
  if (d >= 0 || bezel <= 0) return (x: 0, y: 0);
  final t = math.min(1.0, -d / bezel);
  if (t >= 1) return (x: 0, y: 0);
  final bend = math.pow(1 - t, glassBezelPower).toDouble();
  return (x: -nx * bend, y: -ny * bend);
}

/// The legacy gentle lens with a non-reversing quartic bevel, the twin of
/// the web kit's `gentleRefractionShift`: the largest shift (px) for glass whose shorter side is
/// [side] px, capped so the quartic bezel's slope `4 · shift / band` stays below one.
double gentleRefractionShift(double side, [double bezel = glassBezel]) {
  final size = refractionScale(side);
  final band = math.min(bezel * size, side / 2);
  return math.max(
    0.0,
    math.min(glassRefraction * size, band * 0.8 / glassBezelPower),
  );
}

/// A control lens's kind: a pill (segmented control, tab bar), a slider's thumb or a switch's
/// thumb (they bend and edge differently on iOS 26.2).
enum LensKind { pill, thumb, switchThumb }

/// How a thumb lens bends what is behind it, the twin of the web kit's `LENS_BEND` (the selection
/// pill bends by [LensOptics] instead). The slider thumb (iOS 26.2, `research/liquid-glass/
/// LENS-MEASURED.md` §2): inward, [lensThumbPeak] px over its outer [lensThumbAt] px, then
/// `peak · (1 - (d - at) / reach)^power`, its outer [lensThumbSoft] px softened ([lensSoftBlur],
/// [lensSoftWeight]). The switch thumb (§7): an inward rim of [lensSwitchRim] px over its outer
/// [lensSwitchRimWidth] px, then outward rising to [lensSwitchPeak] px at [lensSwitchAt] px deep,
/// fading as `exp(-(d - at) / decay)` ([lensSwitchDecay]), all × [lensSwitchScale], leaning away from
/// the centre ([lensSwitchRadial]), its whole middle zoomed out ([lensSwitchZoomX],
/// [lensSwitchZoomY]), red and blue split along its rim ([lensSplit]). All the same in light and dark.
const double lensSwitchRim = 6;
const double lensSwitchRimWidth = 0.6;
const double lensSwitchPeak = 4.3;
const double lensSwitchAt = 5;
const double lensSwitchDecay = 10.5;
const double lensSwitchRadial = 1.5;

/// The colour split along a switch lens's rim, the web kit's `LENS_DISPERSION`: red shows the
/// backdrop shifted one way along the outline and blue the other, [lensSplitPx] px at the rim, fading
/// as `exp(-(d / depth)²)` ([lensSplitDepth]); both grow with the lens's shorter side over
/// [lensSplitSize]. The shader samples a continuous spectrum between the two ends.
const double lensSplitPx = 1.9;
const double lensSplitDepth = 4;
const double lensSplitSize = 43.3;

/// How far (px) red (or, the other way, blue) shifts along the rim at depth [d] px inside a lens
/// whose shorter side is [minor] px. The web kit's `lensSplit`.
double lensSplit(double d, double minor) {
  if (!(d >= 0)) return 0;
  final f = minor.isFinite && minor > 0 ? minor / lensSplitSize : 1.0;
  final x = d / (lensSplitDepth * f);
  return lensSplitPx * f * math.exp(-x * x);
}

/// How UIKit's lifted selection lens (`_UILiquidLensView`, a segmented control or a tab bar) bends
/// what is under it, ported from liquid_glass_widgets' `IndicatorLensOptics` (MIT, Sebastian
/// Degenaar, github.com/sdegenaar/liquid_glass_widgets; `shaders/licenses/liquid_glass_widgets.txt`), which
/// read it from a native `UITabBar` and `UISegmentedControl` held lifted. Two warps, both along the
/// rim normal bent [ovalization] of the way toward the inscribed ellipse's normal, by
/// `displacement × profile` where a sample `d` px in from the rim has `t = 1 - d / bevel`:
/// - backdrop (the bar and the page behind the lens): [lensBackdropPull], along the capsule's own
///   normal, so the rim band shows a thin ring just inside the rim read twice across it, as iOS's
///   held tab bar (a stripe near an end loops through the band, the others cross it as crescents,
///   the sides' stay straight), ending in a clear inner contour.
/// - content (the options' selected-colour copy): [lensContentProfile], inward, so the rim band
///   shows a mirrored, compressed copy of what lies further in: a label crossing the edge folds back
///   on itself. Its outer 0.65 → 2 px stay clear for the rim light.
/// On top, the content's red and blue split across its outer [aberrationBand] px ([aberration] px
/// at the rim, fading to nothing), along the position's normalised `(y, x)`, through a five-tap
/// spectrum ([lensSpectrum]); the backdrop's across its rim band, a pastel spectrum
/// [backdropAberration] px either way ([lensBackdropSpectrum]). Lengths are px. What the lens holds is magnified about its centre
/// ([lensContentMagnify]). The twin of the web kit's `LENS_OPTICS`.
@immutable
class LensOptics {
  const LensOptics({
    this.contentDisplacement = -17.5,
    this.contentBevel = 11.2,
    this.backdropBevel = 7.7,
    this.backdropRingDepth = 4.5,
    this.backdropRingInset = 1.45,
    this.backdropRimInset = 2.45,
    this.backdropEdgeInset = 3.5,
    this.backdropAberration = 2.1,
    this.ovalization = 0.5,
    this.aberration = 2.7,
    this.aberrationBand = 14,
  });

  /// Every pill's lens (tab bar, segmented control): one, so they all bend alike.
  static const LensOptics pill = LensOptics();

  final double contentDisplacement;
  final double contentBevel;
  final double backdropBevel;
  final double backdropRingDepth;
  final double backdropRingInset;
  final double backdropRimInset;
  final double backdropEdgeInset;
  final double backdropAberration;
  final double ovalization;
  final double aberration;
  final double aberrationBand;

  @override
  bool operator ==(Object other) =>
      other is LensOptics &&
      other.contentDisplacement == contentDisplacement &&
      other.contentBevel == contentBevel &&
      other.backdropBevel == backdropBevel &&
      other.backdropRingDepth == backdropRingDepth &&
      other.backdropRingInset == backdropRingInset &&
      other.backdropRimInset == backdropRimInset &&
      other.backdropEdgeInset == backdropEdgeInset &&
      other.backdropAberration == backdropAberration &&
      other.ovalization == ovalization &&
      other.aberration == aberration &&
      other.aberrationBand == aberrationBand;

  @override
  int get hashCode => Object.hash(
    contentDisplacement,
    contentBevel,
    backdropBevel,
    backdropRingDepth,
    backdropRingInset,
    backdropRimInset,
    backdropEdgeInset,
    backdropAberration,
    ovalization,
    aberration,
    aberrationBand,
  );
}

/// The spectrum's five taps along the split (-1 blue end … 1 red end) and each colour's weight
/// there: a triangle 1.2 wide around its own end (green the middle), normalised. The web kit's
/// `LENS_SPECTRUM`; the shaders evaluate the same.
final List<({double at, double red, double green, double blue})> lensSpectrum =
    [
      for (final at in const [-1.0, -0.5, 0.0, 0.5, 1.0])
        (
          at: at,
          red: math.max(0.0, 1 - (at - 1).abs() / 1.2) / 1.75,
          green: math.max(0.0, 1 - at.abs() / 1.2) / 2.5,
          blue: math.max(0.0, 1 - (at + 1).abs() / 1.2) / 1.75,
        ),
    ];

/// How far apart the content spectrum's taps sit, as a share of its split.
const double lensContentSpectrumStep = 0.85;

/// The backdrop's split, read off iOS 26's held tab bar over 6 pt stripes: across the rim band each
/// stripe shows whole, plus a red copy [LensOptics.backdropAberration] px one way along the rim
/// (left along the top, right along the bottom) and a blue copy as far the other way, each about
/// 0.4 of its channel, the same at every depth of the band and nothing past its inner contour.
/// The web kit's `LENS_BACKDROP_SPECTRUM`; the shader evaluates the same.
const List<({double at, double red, double green, double blue})>
lensBackdropSpectrum = [
  (at: -1, red: 0.35, green: 0.05, blue: 0),
  (at: -0.6, red: 0.15, green: 0.15, blue: 0),
  (at: 0, red: 0.5, green: 0.6, blue: 0.5),
  (at: 0.6, red: 0, green: 0.15, blue: 0.15),
  (at: 1, red: 0, green: 0.05, blue: 0.35),
];

/// How far (px, outward) the backdrop warp pulls a sample [d] px inside the rim, so it reads the
/// backdrop [lensBackdropInset] px inside the rim. Past the band (`backdropBevel`) the pull eases
/// out evenly to nothing at the lens's centre line, [half] px in (half its shorter side): one
/// surface from rim to middle, its middle evenly zoomed out (no uneven squeeze), never a clear
/// middle behind a seam.
/// The web kit's `lensBackdropPull`.
double lensBackdropPull(
  double d,
  LensOptics optics, {
  double half = double.infinity,
}) {
  if (!(d >= 0)) return 0;
  final band = math.max(optics.backdropBevel, 1e-3);
  if (d < band) return d - lensBackdropInset(d, optics);
  final end = math.max(half, band + 1);
  if (d >= end) return 0;
  final t = (d - band) / (end - band);
  return (band - optics.backdropEdgeInset) * (1 - t);
}

/// How far inside the rim (px) the band reads at depth [d], fitted to iOS 26's held tab bar over
/// 6 pt stripes: closest to the rim, `backdropRingInset`, at `backdropRingDepth` px in, deeper on
/// either side along a parabola to `backdropRimInset` at the rim and `backdropEdgeInset` at the
/// band's inner edge. Read twice across the band, that ring makes a stripe near the end loop and
/// the others cross as crescents. The web kit's `lensBackdropInset`.
double lensBackdropInset(double d, LensOptics optics) {
  final ring = optics.backdropRingDepth;
  final band = math.max(optics.backdropBevel, ring + 1e-3);
  final inner = d < ring;
  final t = inner
      ? (ring - d) / math.max(ring, 1e-3)
      : (d - ring) / (band - ring);
  final to = inner ? optics.backdropRimInset : optics.backdropEdgeInset;
  return optics.backdropRingInset + (to - optics.backdropRingInset) * t * t;
}

/// The content warp's profile: the backdrop's dome eased by a small regulariser at the rim, so
/// glyphs folding there are never crushed to a line.
double lensContentProfile(double d, double bevel) {
  final t = (1 - d / math.max(bevel, 1e-3)).clamp(0.0, 1.0);
  return (1.0198039 - math.sqrt(1.04 - t * t)) / 0.8198039;
}

const double lensThumbPeak = 7.1;
const double lensThumbAt = 1;
const double lensThumbReach = 6.5;
const double lensThumbPower = 2.2;

/// How deep (px) the slider thumb's soft band reaches: [lensSoftWeight] falls from 1 at the rim
/// to 0 here.
const double lensThumbSoft = 5;

/// The slider thumb's soft edge: iOS 26.2 blurs the band it bends (fringe contrast 0.45 of the
/// middle at its rim, back to full about 5 px in). The backdrop blurred by this standard deviation
/// (px), then bent like the rest, mixed over the sharp bend by [lensSoftWeight]. The web kit's
/// `LENS_SOFT`.
const double lensSoftBlur = 2;

/// The switch thumb's profile scale (2.9 px outward at 5 px deep).
const double lensSwitchScale = 0.67;

/// The switch thumb's middle is zoomed out: a point shows the backdrop this × its offset from the
/// centre further out, per axis (it looks about 13 % smaller across).
const double lensSwitchZoomX = 0.04;
const double lensSwitchZoomY = 0;

/// The bend (px, positive inward) of a thumb lens ([kind] thumb or switch thumb) at depth [d] px
/// inside its outline: the twin of the web kit's `lensBend`. `shaders/glass_refraction.frag`
/// evaluates the same per pixel. A pill bends by [LensOptics].
double lensBend(LensKind kind, double d) {
  assert(kind != LensKind.pill, 'a pill bends by LensOptics');
  if (!(d >= 0) || kind == LensKind.pill) return 0;
  if (kind == LensKind.thumb) {
    if (d <= lensThumbAt) return lensThumbPeak;
    final t = 1 - (d - lensThumbAt) / lensThumbReach;
    return t > 0 ? lensThumbPeak * math.pow(t, lensThumbPower) : 0;
  }
  const scale = lensSwitchScale;
  if (d < lensSwitchRimWidth) {
    return scale * lensSwitchRim * (1 - d / lensSwitchRimWidth);
  }
  if (d < lensSwitchAt) {
    return -scale *
        lensSwitchPeak *
        math.min(
          1.0,
          (d - lensSwitchRimWidth) / (lensSwitchAt - 1 - lensSwitchRimWidth),
        );
  }
  return -scale *
      lensSwitchPeak *
      math.exp(-(d - lensSwitchAt) / lensSwitchDecay);
}

/// How much of the softened (blurred, then bent) backdrop shows at depth [d] px inside a [kind]
/// lens: `max(0, 1 - d / lensThumbSoft)` for the slider thumb, 0 otherwise. The web kit's lens map
/// blue channel.
double lensSoftWeight(LensKind kind, double d) {
  if (kind != LensKind.thumb || !(d >= 0)) return 0;
  return math.max(0.0, 1 - d / lensThumbSoft);
}

/// The switch thumb's zoom-out at ([dx], [dy]) px from its centre: the extra shift (px, outward
/// positive) of the sample along each axis. Zero for other kinds.
({double x, double y}) lensZoom(LensKind kind, double dx, double dy) =>
    kind == LensKind.switchThumb
    ? (x: dx * lensSwitchZoomX, y: dy * lensSwitchZoomY)
    : (x: 0, y: 0);

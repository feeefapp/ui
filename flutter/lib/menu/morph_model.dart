import 'dart:math' as math;
import 'dart:ui' show Offset, Rect;

import '../theme_config.dart' show Motion, motionFade;
import 'placement.dart';

/// The menu morph: its glass platter growing out of the button that opened it and collapsing back
/// into it as one teardrop, the rows fading and blurring with it, and the button giving way and
/// catching it. A port of liquid_glass_widgets' `LiquidMorphPhysics` and `GlassMorphController`
/// (MIT, Sebastian Degenaar), fitted there to 60 fps traces of iOS 27 `UIMenu`. Pure: the twin of
/// `@feeef.dev/ui/menu/morph-model` (vectors in `test/fixtures/menu.json`); `menu_surface.dart`
/// plays it. Times in seconds, lengths in px.
///
/// Left out of the port: the metaball neck to a glass trigger, the content lens warp while
/// opening, and the platter's opacity dissolve (the droplet shrinks to nothing instead).

/// A damped spring's natural frequency (rad/s) and damping ratio.
typedef MorphSpring = ({double omega, double zeta});

/// The calibrated constants (`MENU_MORPH`).
abstract final class MenuMorph {
  /// The controller springs: the open value and the close value.
  static const MorphSpring openSpring = (omega: 17, zeta: 0.76);
  static const MorphSpring closeSpring = (omega: 18, zeta: 0.86);

  /// The platter's own open spring, its overshoot fading out by 0.4 s.
  static const MorphSpring platterSpring = (omega: 18, zeta: 0.74);
  static const overshootFadeStart = 0.29;
  static const overshootFadeDuration = 0.11;

  /// The open's first frames lag the input by this.
  static const onsetLag = 0.02;

  /// While opening the platter stays a near-circle bubble this long, then relaxes into its corners.
  static const roundnessHold = 0.14;
  static const roundnessRelax = 0.145;

  /// Closing, roundness climbs as `1 − (1 − ρ₀)·s^this`.
  static const closeRoundnessExponent = 2.2;

  /// The rows' blur cap in px (Gaussian sigma).
  static const contentBlurMax = 8.0;

  /// The square the open bounds start from before reaching the menu's height.
  static const refSquareHeight = 250.0;
  static const maxBoundsRatio = 2.25;
  static const maxBoundsDelta = 310.0;

  /// Vertical neck drift peaks (open: compact / medium / tall; close: medium / tall).
  static const openDriftCompact = 25.5;
  static const openDriftMedium = 44.0;
  static const openDriftTall = 39.5;
  static const openDriftUnit = 0.2865;
  static const closeDriftMedium = 49.0;
  static const closeDriftTall = 62.0;
  static const closeDriftUnit = 0.2047;

  /// Absolute height envelope of a tall closing droplet.
  static const closeHeightEnvelope = 400.0;

  /// The J-curve overshoot of the platter's path, reduced for long travels.
  static const backOut = 2.5;
  static const minBackOut = 0.7;
  static const adaptiveTravel = 100.0;

  /// How far an opening platter's centre may lead its size (px).
  static const maxAnchorDrift = 14.0;

  /// The button's recoil when the platter lands: peak px, its half-travel, the impact depth.
  static const maxRecoil = 17.5;
  static const recoilHalfTravel = 8.0;
  static const impactHalfTravel = 75.0;

  /// A wide button narrows to a circle while the menu is open and splashes back to its width.
  static const MorphSpring openTriggerWidth = (omega: 25, zeta: 0.94);
  static const MorphSpring closeTriggerWidth = (omega: 13, zeta: 0.795);

  /// The open settles by this; the close (the button's recoil and splash) by this.
  static const openEnd = 0.42;
  static const closeEnd = 0.55;

  /// Reduced motion: a short crossfade of the rows in and out instead.
  static const fadeIn = 0.15;
  static const fadeOut = 0.1;
}

double _clamp(double v, double min, double max) =>
    math.max(min, math.min(max, v));
double _clamp01(double v) => _clamp(v, 0, 1);
double _smoothstep01(double x) {
  final c = _clamp01(x);
  return c * c * (3 - 2 * c);
}

double _sign(double v) => v > 0 ? 1 : (v < 0 ? -1 : 0);

/// Unit step response of a damped spring ([omega], [zeta]), starting at rest.
double stepResponse(double t, double omega, double zeta) {
  if (t <= 0) return 0;
  if (zeta < 1 - 1e-6) {
    final r = zeta * omega;
    final w = omega * math.sqrt(1 - zeta * zeta);
    return 1 +
        math.exp(-r * t) * (-math.cos(w * t) - (r / w) * math.sin(w * t));
  }
  if (zeta > 1 + 1e-6) {
    final s = math.sqrt(zeta * zeta - 1);
    final r1 = -omega * (zeta - s);
    final r2 = -omega * (zeta + s);
    final c2 = r1 / (r2 - r1);
    final c1 = -1 - c2;
    return 1 + c1 * math.exp(r1 * t) + c2 * math.exp(r2 * t);
  }
  return 1 - (1 + omega * t) * math.exp(-omega * t);
}

/// The morph value [t] into an open that started at [from] (0 = closed): 0 → 1, overshooting.
double menuOpenValue(double t, [double from = 0]) =>
    from +
    (1 - from) *
        stepResponse(t, MenuMorph.openSpring.omega, MenuMorph.openSpring.zeta);

/// The morph value [t] into a close that started at [from] (1 = open): → 0, crossing it at ~283 ms.
double menuCloseValue(double t, [double from = 1]) =>
    from *
    (1 -
        stepResponse(
          t,
          MenuMorph.closeSpring.omega,
          MenuMorph.closeSpring.zeta,
        ));

double _backOut(double t, double amplitude) {
  final u = t - 1;
  return u * u * ((amplitude + 1) * u + amplitude) + 1;
}

/// The back-out amplitude for a travel of [dx], [dy] px: 2.5, less past 100 px (≥ 0.7).
double adaptiveBackOut(double dx, double dy) {
  final travel = math.sqrt(dx * dx + dy * dy);
  if (travel <= MenuMorph.adaptiveTravel) return MenuMorph.backOut;
  return _clamp(
    MenuMorph.backOut * MenuMorph.adaptiveTravel / travel,
    MenuMorph.minBackOut,
    MenuMorph.backOut,
  );
}

/// The rows' opacity [t] into an open (soft ghosts at ~90 ms, full by ~190 ms).
double openContentOpacity(double t, [double openStart = 0]) {
  final time = t + _clamp01(openStart) * 0.17 - MenuMorph.onsetLag;
  return _smoothstep01((time - 0.07) / 0.1);
}

/// The rows' blur [t] into an open: soft until ~100 ms, sharp by ~190 ms.
double openContentBlur(double t, [double openStart = 0]) {
  final time = t + _clamp01(openStart) * 0.17 - MenuMorph.onsetLag;
  return MenuMorph.contentBlurMax * (1 - _smoothstep01((time - 0.08) / 0.09));
}

/// The rows' opacity at close value [u]: linear in the platter's scale.
double closeContentOpacity(double u, [double closeStart = 1]) =>
    _clamp01(u / _clamp(closeStart, 0.05, 1));

/// The rows' blur at close value [u]: soft almost at once.
double closeContentBlur(double u, [double closeStart = 1]) {
  final v = _clamp01(u / _clamp(closeStart, 0.05, 1));
  return _clamp(28 * (1 - v), 0, MenuMorph.contentBlurMax);
}

/// The opening platter's corner radius: a bubble first, relaxing into [targetRadius].
double openCornerRadius(
  double width,
  double height,
  Rect resting,
  double targetRadius,
  double t, [
  double openStart = 0,
]) {
  final shortestHalf = math.max(0.0, math.min(width, height) / 2);
  final restingHalf = math.max(
    1e-3,
    math.min(resting.width, resting.height) / 2,
  );
  final rho0 = _clamp01(targetRadius / restingHalf);
  final heightF = _clamp01((resting.height - 250) / 270);
  final hold = MenuMorph.roundnessHold * (1 - 0.5 * heightF);
  final relax = MenuMorph.roundnessRelax * (1 + 0.24 * heightF);
  final time = t + _clamp01(openStart) * (hold + relax) - MenuMorph.onsetLag;
  final k = _clamp01((time - hold) / relax);
  return shortestHalf *
      _clamp01(rho0 + (1 - rho0) * math.pow(1 - k, 1.3).toDouble());
}

/// The closing platter's corner radius: rounder as it shrinks, a circle at the trigger core.
double closeCornerRadius(
  double width,
  double height,
  Rect resting,
  double targetRadius,
  double sizeProgress,
) {
  final shortestHalf = math.max(0.0, math.min(width, height) / 2);
  final restingHalf = math.max(
    1e-3,
    math.min(resting.width, resting.height) / 2,
  );
  final rho0 = _clamp01(targetRadius / restingHalf);
  final roundness =
      1 -
      (1 - rho0) *
          math
              .pow(_clamp01(sizeProgress), MenuMorph.closeRoundnessExponent)
              .toDouble();
  return shortestHalf * _clamp01(roundness);
}

/// The opening neck's vertical drift (unsigned px) for a menu [menuHeight] tall.
double openDrift(double t, double menuHeight, [double openStart = 0]) {
  if (t <= 0) return 0;
  final diff = stepResponse(t, 24, 0.6) - stepResponse(t, 20, 0.9);
  final fade = 1 - _smoothstep01((t - 0.26) / 0.14);
  double peak;
  if (menuHeight < 250) {
    final tinyScale = _clamp01((menuHeight - 48) / 56);
    final compactBase = MenuMorph.openDriftCompact * tinyScale;
    peak =
        compactBase +
        (MenuMorph.openDriftMedium - compactBase) *
            _clamp01((menuHeight - 104) / 146);
  } else {
    peak =
        MenuMorph.openDriftMedium +
        (MenuMorph.openDriftTall - MenuMorph.openDriftMedium) *
            _clamp01((menuHeight - 250) / 270);
  }
  return peak *
      diff /
      MenuMorph.openDriftUnit *
      fade *
      (1 - _clamp01(openStart));
}

/// The closing neck's drift away from the trigger (unsigned px).
double closeDrift(double t, double menuHeight, [double closeStart = 1]) {
  if (t <= 0 || closeStart <= 0.001) return 0;
  final unit = stepResponse(t, 20, 1) * (1 - stepResponse(t, 24, 1));
  final peak = menuHeight < 250
      ? MenuMorph.closeDriftMedium * _clamp01((menuHeight - 95) / 155)
      : MenuMorph.closeDriftMedium +
            (MenuMorph.closeDriftTall - MenuMorph.closeDriftMedium) *
                _clamp01((menuHeight - 250) / 270);
  return peak * unit / MenuMorph.closeDriftUnit * _clamp01(closeStart);
}

/// A platter: its rect and corner radius.
typedef MorphPlatter = ({Rect rect, double radius});

/// The platter's open progress [t] into an open from [openStart]: one underdamped spring, its
/// overshoot fading out by 0.4 s.
double platterOpenProgress(double t, [double openStart = 0]) {
  final start = _clamp01(openStart);
  if (t >= MenuMorph.overshootFadeStart + MenuMorph.overshootFadeDuration) {
    return 1;
  }
  if (t <= 0) return start;
  final raw = stepResponse(
    t,
    MenuMorph.platterSpring.omega,
    MenuMorph.platterSpring.zeta,
  );
  final unit = raw <= 1
      ? raw
      : 1 +
            (raw - 1) *
                (1 -
                    _smoothstep01(
                      (t - MenuMorph.overshootFadeStart) /
                          MenuMorph.overshootFadeDuration,
                    ));
  return start + (1 - start) * unit;
}

/// The opening platter [t] into the open: [origin] (the trigger's core) growing into [resting].
({Rect rect, double radius, double progress}) openingPlatter(
  Rect origin,
  Rect resting,
  double targetRadius,
  double t, [
  double openStart = 0,
]) {
  final targetW = resting.width;
  final targetH = resting.height;
  const settle = MenuMorph.overshootFadeStart + MenuMorph.overshootFadeDuration;
  final start = _clamp01(openStart);
  final remaining = 1 - start;
  final time = math.max(0.0, t);
  final restingRadius = _clamp(targetRadius, 0, math.min(targetW, targetH) / 2);
  if (targetW <= 1e-3 || targetH <= 1e-3 || remaining <= 0 || time >= settle) {
    return (rect: resting, radius: restingRadius, progress: 1);
  }
  final r = platterOpenProgress(time, start);
  final coreW = origin.width;
  final coreH = origin.height;
  final tinyFloor = math.max(coreH, 48.0);
  final tinyScale = _clamp01(
    (targetH - tinyFloor) / math.max(104 - tinyFloor, 1),
  );
  final ref = _clamp(
    MenuMorph.refSquareHeight,
    targetH - MenuMorph.maxBoundsDelta,
    targetH * MenuMorph.maxBoundsRatio,
  );
  final hb0 = math.max(
    targetH + (ref - targetH) * tinyScale,
    math.max(coreH, 1.0),
  );
  final scW = coreW / targetW + (1 - coreW / targetW) * r;
  final scH = coreH / hb0 + (1 - coreH / hb0) * r;
  final hb = hb0 + (targetH - hb0) * r;
  final width = r == 0 ? coreW : math.max(0.0, targetW * scW);
  final height = r == 0 ? coreH : math.max(0.0, hb * scH);
  final from = origin.center;
  final to = resting.center;
  final totalDy = to.dy - from.dy;
  final dirScale = _clamp(totalDy / 16, -1, 1);
  final linearH = coreH + (targetH - coreH) * r;
  final ty = openDrift(time, targetH, start);
  final cx = from.dx + (to.dx - from.dx) * r;
  final cy =
      from.dy +
      totalDy * r +
      dirScale * (0.5 * (height - linearH) + 0.5 * r * (targetH - hb) + ty);
  return (
    rect: Rect.fromCenter(center: Offset(cx, cy), width: width, height: height),
    radius: openCornerRadius(width, height, resting, targetRadius, time, start),
    progress: r,
  );
}

/// The closing glass's uniform scale at close value [u]: `0.2 + 0.8·u`, its floor tapering below
/// 0.24 so the droplet forms a slender tail narrower than the trigger.
double closeGlassScale(double u, double minTriggerSide, double menuWidth) {
  final v = _clamp01(u);
  if (menuWidth <= 0) return _clamp(0.2 + 0.8 * v, 0.08, 1);
  final tail = _clamp(0.56 * minTriggerSide / menuWidth, 0.08, 0.2);
  final floor = tail + (0.2 - tail) * _smoothstep01(v / 0.24);
  return _clamp(floor + (1 - floor) * v, 0.08, 1);
}

/// The closing platter at close value [u], [t] into the close: [resting] scaled uniformly about the
/// trigger's centre, a tall menu capped to a droplet's length, pushed away by the neck drift and
/// caught by the trigger's recoil, converging onto the trigger.
MorphPlatter closingPlatter({
  required double u,
  required Rect trigger,
  required Rect resting,
  required double targetRadius,
  required Offset push,
  required double t,
  double closeStart = 1,
  double alignX = 0,
}) {
  final v = _clamp01(u);
  final minSide = math.min(trigger.width, trigger.height);
  final pivot = trigger.center;
  final scale = closeGlassScale(v, minSide, resting.width);
  final coreH = minSide * (0.65 + 0.35 * _smoothstep01(v / 0.24));
  final envelope =
      coreH + MenuMorph.closeHeightEnvelope * math.pow(v, 1.1).toDouble();
  final maxHeight =
      envelope +
      math.max(0.0, resting.height - (coreH + MenuMorph.closeHeightEnvelope)) *
          math.pow(v, 2.5).toDouble();
  final fx = resting.width > 0
      ? (pivot.dx - resting.left) / resting.width
      : 0.5;
  final fy = resting.height > 0
      ? (pivot.dy - resting.top) / resting.height
      : 0.5;
  final width = _clamp(resting.width * scale, 0, resting.width);
  final height = _clamp(
    math.min(resting.height * scale, maxHeight),
    0,
    resting.height,
  );
  final baseX = pivot.dx - fx * width + width / 2;
  final baseY = pivot.dy - fy * height + height / 2;
  final tail = resting.width > 0
      ? _clamp(0.56 * minSide / resting.width, 0.08, 0.2)
      : 0.2;
  final sizeProgress = _clamp01((scale - tail) / (1 - tail));
  final radius = closeCornerRadius(
    width,
    height,
    resting,
    targetRadius,
    sizeProgress,
  );
  final catchUp = 1 - v;
  final drift =
      _sign(resting.center.dy - pivot.dy) *
      closeDrift(t, resting.height, closeStart);
  final rawX = baseX + push.dx * catchUp;
  final rawY = baseY + push.dy * catchUp + drift;
  final converge = _smoothstep01((0.36 - v) / 0.28);
  final triggerX = pivot.dx + push.dx;
  var cx = rawX + (triggerX - rawX) * converge;
  if (alignX < -0.1) {
    cx = math.max(cx, triggerX - trigger.width / 2 + width / 2);
  } else if (alignX > 0.1) {
    cx = math.min(cx, triggerX + trigger.width / 2 - width / 2);
  }
  return (
    rect: Rect.fromCenter(
      center: Offset(cx, rawY),
      width: width,
      height: height,
    ),
    radius: radius,
  );
}

/// The trigger's recoil pulse: 0 at the start, 1 at ~183 ms, back to 0 by ~483 ms.
double recoilPulse(double t) {
  if (t <= 0) return 0;
  return (stepResponse(t, 17, 0.7) - stepResponse(t, 18, 1)) / 0.139711;
}

/// The trigger pushed back as the platter lands in it, along [travel] (vertical only when it has
/// a vertical part).
Offset triggerRecoil(Offset travel, double t, [double closeStart = 1]) {
  if (t <= 0 || closeStart <= 0.001) return Offset.zero;
  final pulse = recoilPulse(t) * _clamp01(closeStart);
  final pureY = travel.dy.abs() > 1;
  final dx = pureY ? 0.0 : travel.dx;
  final distance = pureY ? travel.dy.abs() : travel.distance;
  final denom = distance + MenuMorph.recoilHalfTravel;
  return Offset(
    -(MenuMorph.maxRecoil * dx / denom) * pulse,
    -(MenuMorph.maxRecoil * travel.dy / denom) * pulse,
  );
}

/// The trigger's impact compression (~0.96–1) during the close.
double triggerImpactScale(Offset travel, double t, [double closeStart = 1]) {
  if (t <= 0 || closeStart <= 0.001) return 1;
  final pulse = recoilPulse(t) * _clamp01(closeStart);
  final magnitude = travel.distance;
  final depth =
      0.025 + 0.015 * (magnitude / (magnitude + MenuMorph.impactHalfTravel));
  return _clamp(1 - depth * pulse, 0.92, 1.02);
}

/// A wide trigger's width progress (1 = its width, 0 = a circle) [t] into an open.
double openTriggerWidth(double t, [double from = 1]) => _clamp01(
  _clamp01(from) *
      (1 -
          stepResponse(
            t,
            MenuMorph.openTriggerWidth.omega,
            MenuMorph.openTriggerWidth.zeta,
          )),
);

/// A wide trigger's width progress [t] into a close: back to its width with a small splash.
double closeTriggerWidth(double t, [double from = 0]) {
  final start = _clamp01(from);
  return start +
      (1 - start) *
          stepResponse(
            t,
            MenuMorph.closeTriggerWidth.omega,
            MenuMorph.closeTriggerWidth.zeta,
          );
}

/// What a menu needs to morph: its trigger's box, its resting box and corner radius.
class MenuMorphSetup {
  const MenuMorphSetup({
    required this.trigger,
    required this.resting,
    required this.radius,
    this.fieldRadius,
  });

  final Rect trigger;
  final Rect resting;
  final double radius;

  /// Set when the trigger is a field frame the menu covers (a select): the frame's corner radius.
  /// The menu grows out of the whole frame and lands back on it, corners to corners: no bubble, no
  /// droplet, and the field neither recoils nor narrows (its label and outline would part from it).
  final double? fieldRadius;
}

/// The trigger in one frame: its opacity, offset and scale.
class MenuTriggerFrame {
  const MenuTriggerFrame({
    required this.opacity,
    this.offset = Offset.zero,
    this.scaleX = 1,
    this.scaleY = 1,
  });

  /// The trigger at rest.
  static const rest = MenuTriggerFrame(opacity: 1);

  /// The trigger hidden (the menu covers it).
  static const hidden = MenuTriggerFrame(opacity: 0);

  final double opacity;
  final Offset offset;
  final double scaleX, scaleY;

  @override
  bool operator ==(Object other) =>
      other is MenuTriggerFrame &&
      other.opacity == opacity &&
      other.offset == offset &&
      other.scaleX == scaleX &&
      other.scaleY == scaleY;

  @override
  int get hashCode => Object.hash(opacity, offset, scaleX, scaleY);
}

/// One frame of the morph, everything the host paints.
class MenuMorphFrame {
  const MenuMorphFrame({
    required this.platter,
    required this.contentScale,
    required this.contentOpacity,
    required this.contentBlur,
    required this.trigger,
    required this.value,
    required this.settled,
  });

  /// The glass platter (null once it has landed in the trigger).
  final MorphPlatter? platter;

  /// Scale of the rows (laid out at rest), about [menuMorphOrigin].
  final double contentScale;
  final double contentOpacity;

  /// Blur of the rows in px.
  final double contentBlur;
  final MenuTriggerFrame trigger;

  /// The morph value (0 closed … 1 open), for a reversal to start from.
  final double value;

  /// True once nothing changes any more.
  final bool settled;
}

/// The menu's alignment around its trigger (−1 start, 0 centre, 1 end; y −1 = grows downward).
Offset morphAlignment(MenuMorphSetup setup) {
  final a = setup.trigger.center;
  final b = setup.resting.center;
  double side(double to, double from) =>
      to > from + 1 ? -1 : (to < from - 1 ? 1 : 0);
  return Offset(side(b.dx, a.dx), side(b.dy, a.dy));
}

/// Where the rows anchor while they scale: the trigger's side of the menu, as fractions.
Offset menuMorphOrigin(MenuMorphSetup setup) {
  final a = morphAlignment(setup);
  return Offset((1 + a.dx) / 2, (1 + a.dy) / 2);
}

Rect _triggerCore(Rect trigger) {
  final side = math.min(trigger.width, trigger.height);
  return Rect.fromCenter(center: trigger.center, width: side, height: side);
}

/// Carried from the frame on screen when a menu reverses mid-flight, decaying as exp(−22 t).
class MorphCarry {
  const MorphCarry({
    this.dx = 0,
    this.dy = 0,
    this.dw = 0,
    this.dh = 0,
    this.dr = 0,
    this.opacity = 1,
    this.blur = 0,
  });

  final double dx, dy, dw, dh, dr, opacity, blur;
}

/// The menu [t] into an open that started at morph value [openStart] (0 from rest). [glassTrigger]:
/// a glass button hides at once; a plain one fades out as the platter detaches. [carry]: the
/// closing frame it reversed from.
MenuMorphFrame menuOpenFrame(
  MenuMorphSetup setup,
  double t, {
  double openStart = 0,
  bool glassTrigger = false,
  double triggerWidthFrom = 1,
  MorphCarry? carry,
}) {
  if (setup.fieldRadius != null) {
    return _fieldOpenFrame(
      setup,
      t,
      openStart: openStart,
      glassTrigger: glassTrigger,
      carry: carry,
    );
  }
  final trigger = setup.trigger;
  final resting = setup.resting;
  final time = math.max(0.0, t);
  final value = math.min(menuOpenValue(time, openStart), 1.2);
  final core = _triggerCore(trigger);
  final geo = openingPlatter(core, resting, setup.radius, time, openStart);
  final from = core.center;
  final to = resting.center;
  final amplitude = adaptiveBackOut(to.dx - from.dx, to.dy - from.dy);
  final pathT = _backOut(_clamp01(value), amplitude);
  final anchorScale = _clamp01(1 - _clamp01(value) / 0.4);
  final release = 1 - anchorScale * 0.65;
  final progress = _clamp01(geo.progress);
  final drift = _clamp(
    (to.dx - from.dx) * (pathT - progress) * release,
    -MenuMorph.maxAnchorDrift,
    MenuMorph.maxAnchorDrift,
  );
  final decay = carry != null ? math.exp(-22 * time) : 0.0;
  final c = carry ?? const MorphCarry();
  final width = math.max(0.0, geo.rect.width + c.dw * decay);
  final height = math.max(0.0, geo.rect.height + c.dh * decay);
  final cx = geo.rect.center.dx + drift + c.dx * decay;
  final cy = geo.rect.center.dy + c.dy * decay;
  final platterRadius = _clamp(
    geo.radius + c.dr * decay,
    0,
    math.min(width, height) / 2,
  );
  final baseOpacity = openContentOpacity(time, openStart);
  final baseBlur = openContentBlur(time, openStart);
  final opacity = carry != null
      ? baseOpacity + (c.opacity - baseOpacity) * decay
      : baseOpacity;
  final blur = carry != null
      ? baseBlur + (c.blur - baseBlur) * decay
      : baseBlur;
  final triggerOpacity = glassTrigger
      ? 0.0
      : 1 - _clamp01(_clamp01(value) / 0.2);
  final wide = trigger.width > trigger.height;
  final widthProgress = openTriggerWidth(time, triggerWidthFrom);
  final widthScale = wide && triggerOpacity > 0.001
      ? _clamp(
          (core.width + (trigger.width - core.width) * widthProgress) /
              trigger.width,
          0.9,
          1.04,
        )
      : 1.0;
  return MenuMorphFrame(
    platter: (
      rect: Rect.fromCenter(
        center: Offset(cx, cy),
        width: width,
        height: height,
      ),
      radius: platterRadius,
    ),
    contentScale: resting.width > 0
        ? _clamp(width / resting.width, 0.2, 1.05)
        : 1,
    contentOpacity: opacity,
    contentBlur: blur,
    trigger: MenuTriggerFrame(opacity: triggerOpacity, scaleX: widthScale),
    value: value,
    settled: time >= MenuMorph.openEnd,
  );
}

/// The menu [t] into a close that started at morph value [closeStart] (1 from open). The platter
/// collapses into the trigger and vanishes at ~283 ms; the trigger fades back in under it and
/// finishes its recoil and splash by [MenuMorph.closeEnd].
MenuMorphFrame menuCloseFrame(
  MenuMorphSetup setup,
  double t, {
  double closeStart = 1,
  double triggerWidthFrom = 0,
  MorphCarry? carry,
}) {
  if (setup.fieldRadius != null) {
    return _fieldCloseFrame(setup, t, closeStart: closeStart, carry: carry);
  }
  final trigger = setup.trigger;
  final resting = setup.resting;
  final start = _clamp01(closeStart);
  final time = math.max(0.0, t);
  final value = menuCloseValue(time, start);
  final u = _clamp01(value);
  final travel = resting.center - trigger.center;
  final push = triggerRecoil(travel, time, start);
  final active = value > 0.001;
  final triggerWidth = closeTriggerWidth(time, triggerWidthFrom);
  final triggerOpacity = active ? _clamp01((0.38 - u) / 0.32) : 1.0;
  final impact = triggerImpactScale(travel, time, start);
  final wide = trigger.width > trigger.height;
  final side = math.min(trigger.width, trigger.height);
  final widthScale = wide && triggerOpacity > 0.001
      ? _clamp(
          (side + (trigger.width - side) * triggerWidth) / trigger.width,
          0.9,
          1.04,
        )
      : 1.0;
  final triggerFrame = MenuTriggerFrame(
    opacity: triggerOpacity,
    offset: push,
    scaleX: wide ? _clamp(impact * widthScale, 0.9, 1.04) : impact * widthScale,
    scaleY: impact,
  );
  final settled = time >= MenuMorph.closeEnd;
  if (!active) {
    return MenuMorphFrame(
      platter: null,
      contentScale: 0.2,
      contentOpacity: 0,
      contentBlur: 0,
      trigger: triggerFrame,
      value: value,
      settled: settled,
    );
  }
  final geo = closingPlatter(
    u: u,
    trigger: trigger,
    resting: resting,
    targetRadius: setup.radius,
    push: push,
    t: time,
    closeStart: start,
    alignX: morphAlignment(setup).dx,
  );
  final decay = carry != null ? math.exp(-22 * time) : 0.0;
  final c = carry ?? const MorphCarry();
  // No per-shape opacity in the glass: over the native dissolve window the droplet shrinks instead.
  final dissolve = math.sqrt(_clamp01(u / 0.25));
  final width = math.max(0.0, (geo.rect.width + c.dw * decay) * dissolve);
  final height = math.max(0.0, (geo.rect.height + c.dh * decay) * dissolve);
  final cx = geo.rect.center.dx + c.dx * decay;
  final cy = geo.rect.center.dy + c.dy * decay;
  final fullWidth = geo.rect.width + c.dw * decay;
  return MenuMorphFrame(
    platter: (
      rect: Rect.fromCenter(
        center: Offset(cx, cy),
        width: width,
        height: height,
      ),
      radius: _clamp(
        (geo.radius + c.dr * decay) * dissolve,
        0,
        math.min(width, height) / 2,
      ),
    ),
    contentScale: resting.width > 0
        ? _clamp(fullWidth / resting.width, 0.2, 1.05)
        : 1,
    contentOpacity: closeContentOpacity(value, start) * c.opacity,
    contentBlur: math.max(closeContentBlur(value, start), c.blur),
    trigger: triggerFrame,
    value: value,
    settled: settled,
  );
}

double _lerp(double a, double b, double t) => a + (b - a) * t;

/// A platter between the field frame and the menu, [t] of the way, plus a reversal's carry.
MorphPlatter _fieldPlatter(
  MenuMorphSetup setup,
  double t,
  MorphCarry? carry,
  double decay,
) {
  final c = carry ?? const MorphCarry();
  final a = setup.trigger;
  final b = setup.resting;
  final rect = Rect.fromLTWH(
    _lerp(a.left, b.left, t),
    _lerp(a.top, b.top, t),
    _lerp(a.width, b.width, t),
    _lerp(a.height, b.height, t),
  );
  final width = math.max(0.0, rect.width + c.dw * decay);
  final height = math.max(0.0, rect.height + c.dh * decay);
  final radius =
      _lerp(setup.fieldRadius ?? 0, setup.radius, _clamp01(t)) + c.dr * decay;
  return (
    rect: Rect.fromCenter(
      center: rect.center + Offset(c.dx * decay, c.dy * decay),
      width: width,
      height: height,
    ),
    radius: _clamp(radius, 0, math.min(width, height) / 2),
  );
}

/// A field's menu [t] into an open: the frame itself springs open into the menu, edges first.
MenuMorphFrame _fieldOpenFrame(
  MenuMorphSetup setup,
  double t, {
  required double openStart,
  required bool glassTrigger,
  MorphCarry? carry,
}) {
  final time = math.max(0.0, t);
  final value = math.min(menuOpenValue(time, openStart), 1.2);
  final decay = carry != null ? math.exp(-22 * time) : 0.0;
  final c = carry ?? const MorphCarry();
  final baseOpacity = openContentOpacity(time, openStart);
  final baseBlur = openContentBlur(time, openStart);
  return MenuMorphFrame(
    platter: _fieldPlatter(
      setup,
      platterOpenProgress(time, openStart),
      carry,
      decay,
    ),
    contentScale: 1,
    contentOpacity: carry != null
        ? baseOpacity + (c.opacity - baseOpacity) * decay
        : baseOpacity,
    contentBlur: carry != null
        ? baseBlur + (c.blur - baseBlur) * decay
        : baseBlur,
    // The platter covers the frame from the first frame: the field goes under it at once.
    trigger: glassTrigger || value > 0.001
        ? MenuTriggerFrame.hidden
        : MenuTriggerFrame.rest,
    value: value,
    settled: time >= MenuMorph.openEnd,
  );
}

/// A field's menu [t] into a close: the menu folds back onto the frame, which shows again under it.
MenuMorphFrame _fieldCloseFrame(
  MenuMorphSetup setup,
  double t, {
  required double closeStart,
  MorphCarry? carry,
}) {
  final start = _clamp01(closeStart);
  final time = math.max(0.0, t);
  final value = menuCloseValue(time, start);
  final u = _clamp01(value);
  final active = value > 0.001;
  final trigger = MenuTriggerFrame(
    opacity: active ? _clamp01((0.5 - u) / 0.4) : 1,
  );
  final settled = !active && time > 0;
  if (!active) {
    return MenuMorphFrame(
      platter: null,
      contentScale: 1,
      contentOpacity: 0,
      contentBlur: 0,
      trigger: trigger,
      value: value,
      settled: settled,
    );
  }
  final decay = carry != null ? math.exp(-22 * time) : 0.0;
  return MenuMorphFrame(
    platter: _fieldPlatter(setup, u, carry, decay),
    contentScale: 1,
    contentOpacity: closeContentOpacity(value, start) * (carry?.opacity ?? 1),
    contentBlur: math.max(closeContentBlur(value, start), carry?.blur ?? 0),
    trigger: trigger,
    value: value,
    settled: settled,
  );
}

/// The difference from [next] (the first frame of a reversal) back to [shown] (the frame on screen).
MorphCarry? morphCarry(MenuMorphFrame shown, MenuMorphFrame next) {
  final a = shown.platter;
  final b = next.platter;
  if (a == null || b == null) return null;
  return MorphCarry(
    dx: a.rect.center.dx - b.rect.center.dx,
    dy: a.rect.center.dy - b.rect.center.dy,
    dw: a.rect.width - b.rect.width,
    dh: a.rect.height - b.rect.height,
    dr: a.radius - b.radius,
    opacity: _clamp01(shown.contentOpacity),
    blur: _clamp(shown.contentBlur, 0, MenuMorph.contentBlurMax),
  );
}

/// A wide trigger's width progress on screen in [frame] (for a reversal to start from).
double triggerWidthOf(MenuMorphFrame frame, Rect trigger) {
  if (trigger.width <= trigger.height) return 1;
  final side = trigger.height;
  return _clamp01(
    (frame.trigger.scaleX * trigger.width - side) / (trigger.width - side),
  );
}

/// [motionFade] in seconds, the unit the motion runs in.
double _fadeSeconds(Motion motion, double seconds) =>
    motionFade(
      motion,
      Duration(microseconds: (seconds * 1e6).round()),
    ).inMicroseconds /
    1e6;

/// Reduced motion: the rows crossfade in over [MenuMorph.fadeIn] (none: at once).
({double opacity, bool settled}) menuFadeIn(double t, Motion motion) {
  final duration = _fadeSeconds(motion, MenuMorph.fadeIn);
  return (
    opacity: duration == 0 ? 1 : _smoothstep01(t / duration),
    settled: t >= duration,
  );
}

/// Reduced motion: the rows fade out from [from] over [MenuMorph.fadeOut].
({double opacity, bool settled}) menuFadeOut(
  double t,
  double from,
  Motion motion,
) {
  final duration = _fadeSeconds(motion, MenuMorph.fadeOut);
  return (
    opacity: duration == 0 ? 0 : from * (1 - _smoothstep01(t / duration)),
    settled: t >= duration,
  );
}

/// How long a dismissal takes in seconds, for the host that keeps the menu mounted until it ends.
double menuCloseDuration([Motion motion = Motion.full]) => motion == Motion.full
    ? MenuMorph.closeEnd
    : _fadeSeconds(motion, MenuMorph.fadeOut);

/// Which edge of its trigger a menu lines up with (`menuAlign`): a toolbar trigger lines up with
/// the edge on the side of its bounds it sits on, so the menu grows into the page; an in-content
/// trigger is centred on. Positions are physical x.
PanelAlign menuAlign(
  bool toolbar,
  double triggerCenter,
  double boundsLeft,
  double boundsRight, {
  bool rtl = false,
}) {
  if (!toolbar) return PanelAlign.center;
  final left = triggerCenter <= (boundsLeft + boundsRight) / 2;
  return left != rtl ? PanelAlign.start : PanelAlign.end;
}

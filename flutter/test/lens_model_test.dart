import 'dart:convert';
import 'dart:io';
import 'dart:ui' show Rect;

import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter_test/flutter_test.dart';

/// The web kit's glass lens model (`src/primitives/lens-model.ts`) and its Dart twin agree on every
/// vector in fixtures/lens.json (written by tool/generate_lens_fixture.ts).
void main() {
  final fixture = jsonDecode(
    File('test/fixtures/lens.json').readAsStringSync(),
  ) as Map<String, dynamic>;
  double n(Object? v) => (v! as num).toDouble();

  test('constants', () {
    final c = fixture['constants'] as Map<String, dynamic>;
    expect(lensThumbScale, n(c['lensThumbScale']));
    expect(lensStretchTime, n(c['lensStretchTime']));
    expect(switchOverdrag, n(c['switchOverdrag']));
    expect(switchDeceleration, n(c['switchDeceleration']));
    expect(switchSlopMouse, n(c['switchSlopMouse']));
    expect(switchSlopTouch, n(c['switchSlopTouch']));
    expect(contentPressScale, n(c['contentPressScale']));
    expect(lensContentMagnify, n(c['lensContentMagnify']));
    expect(lensMagnify(0), 1);
    expect(lensMagnify(1), lensContentMagnify);
    final lift = c['lensPillLift'] as Map<String, dynamic>;
    for (final kind in LensPillKind.values) {
      final web = lift[kind.name] as Map<String, dynamic>;
      expect(lensPillLift[kind]!.x, n(web['x']));
      expect(lensPillLift[kind]!.y, n(web['y']));
    }
  });
  test('lensPillShape lifts a liquid pill from its rest size', () {
    // iOS 26.3: CtlLab's 94.7 × 53.7 tab pill becomes a 111.7 × 70.1 lens; iOS 27's 96 × 28
    // segment pill a 120 × 44 one, centred.
    final segment = lensPillShape(
      const Rect.fromLTWH(0, 0, 96, 28),
      14,
      1,
      true,
      LensPillKind.segmented,
    );
    expect(segment.rect.width, 120);
    expect(segment.rect.height, 44);
    expect(segment.radius, 22);
    final tab = lensPillShape(
      const Rect.fromLTWH(0, 0, 94.7, 53.7),
      26.85,
      1,
      true,
      LensPillKind.tab,
    );
    expect(tab.rect.width, closeTo(111.7, 0.05));
    expect(tab.rect.height, closeTo(70.1, 0.05));
    const rest = Rect.fromLTWH(53, 184, 96, 28);
    final half = lensPillShape(rest, 14, 0.5, true, LensPillKind.segmented);
    expect(half.rect.center, rest.center);
    final lift = lensPillLift[LensPillKind.segmented]!;
    expect(half.rect.width, closeTo(96 + lift.x, 1e-9));
    expect(half.rect.height, closeTo(28 + lift.y, 1e-9));
    // A lens that can't bend keeps the pill's own box; corners clamp to the shorter side.
    final plain = lensPillShape(rest, 40, 1, false, LensPillKind.tab);
    expect(plain.rect, rest);
    expect(plain.radius, 14);
  });
  test('lensBend matches the web kit on every vector', () {
    for (final (key, kind) in [
      ('switchBend', LensKind.switchThumb),
      ('thumbBend', LensKind.thumb),
    ]) {
      for (final row in fixture[key] as List<dynamic>) {
        final v = (row as List<dynamic>).map(n).toList();
        expect(
          lensBend(kind, v[0]),
          closeTo(v[1], 1e-6),
          reason: '$key ${v[0]}',
        );
      }
    }
    expect(lensBend(LensKind.thumb, -1), 0);
  });
  test('lensSplit matches the web kit on every vector', () {
    for (final row in fixture['split'] as List<dynamic>) {
      final v = (row as List<dynamic>).map(n).toList();
      expect(
        lensSplit(v[0], v[1]),
        closeTo(v[2], 1e-6),
        reason: 'split d ${v[0]} minor ${v[1]}',
      );
    }
    expect(lensSplit(-1, 43.3), 0);
  });
  test('the selection lens optics match the web kit', () {
    final optics = fixture['optics'] as Map<String, dynamic>;
    for (final (key, value) in [
      ('tab', LensOptics.tab),
      ('segmented', LensOptics.segmented),
    ]) {
      final o = optics[key] as Map<String, dynamic>;
      expect(value.contentDisplacement, n(o['contentDisplacement']));
      expect(value.contentBevel, n(o['contentBevel']));
      expect(value.backdropBevel, n(o['backdropBevel']));
      expect(value.backdropRingDepth, n(o['backdropRingDepth']));
      expect(value.backdropRingInset, n(o['backdropRingInset']));
      expect(value.backdropRimInset, n(o['backdropRimInset']));
      expect(value.backdropEdgeInset, n(o['backdropEdgeInset']));
      expect(value.backdropAberration, n(o['backdropAberration']));
      expect(value.ovalization, n(o['ovalization']));
      expect(value.aberration, n(o['aberration']));
      expect(value.aberrationBand, n(o['aberrationBand']));
    }
    final spectrum = fixture['spectrum'] as List<dynamic>;
    for (var i = 0; i < spectrum.length; i++) {
      final v = (spectrum[i] as List<dynamic>).map(n).toList();
      expect(lensSpectrum[i].at, v[0]);
      expect(lensSpectrum[i].red, closeTo(v[1], 1e-6));
      expect(lensSpectrum[i].green, closeTo(v[2], 1e-6));
      expect(lensSpectrum[i].blue, closeTo(v[3], 1e-6));
    }
    for (final row in fixture['backdropProfile'] as List<dynamic>) {
      final v = (row as List<dynamic>).map(n).toList();
      expect(lensBackdropPull(v[0], LensOptics.tab), closeTo(v[1], 1e-6));
    }
    for (final row in fixture['contentProfile'] as List<dynamic>) {
      final v = (row as List<dynamic>).map(n).toList();
      expect(
        lensContentProfile(v[0], LensOptics.tab.contentBevel),
        closeTo(v[1], 1e-6),
      );
    }
  });
  test('the switch thumb zooms its middle out', () {
    expect(lensZoom(LensKind.switchThumb, 0, 0), (x: 0.0, y: 0.0));
    expect(lensZoom(LensKind.switchThumb, 10, 8).x, closeTo(0.4, 1e-12));
    expect(lensZoom(LensKind.switchThumb, -20, 8).x, closeTo(-0.8, 1e-12));
    expect(lensZoom(LensKind.switchThumb, 20, 8).y, 0);
    expect(lensZoom(LensKind.pill, 20, 8), (x: 0.0, y: 0.0));
    expect(lensZoom(LensKind.thumb, 20, 8), (x: 0.0, y: 0.0));
  });
  test('only the slider thumb softens its band', () {
    expect(lensSoftBlur, 2);
    expect(lensSoftWeight(LensKind.thumb, 0), 1);
    expect(lensSoftWeight(LensKind.thumb, 1), closeTo(0.8, 1e-12));
    expect(lensSoftWeight(LensKind.thumb, 2.5), closeTo(0.5, 1e-12));
    expect(lensSoftWeight(LensKind.thumb, 5), 0);
    expect(lensSoftWeight(LensKind.thumb, 8), 0);
    expect(lensSoftWeight(LensKind.thumb, -1), 0);
    expect(lensSoftWeight(LensKind.pill, 0), 0);
    expect(lensSoftWeight(LensKind.switchThumb, 0), 0);
  });
  test('lensMaterial eases the measured material in', () {
    final pill = lensMaterial(kind: LensKind.pill, lens: 1, dark: false);
    expect(pill.veil, 0);
    expect(pill.shade, (top: 0.03, middle: 0.0));
    expect(pill.band, (top: 0.27, side: 0.27, bottom: 0.27));
    expect(pill.edge, (top: 0.45, side: 0.45, bottom: 0.45));
    expect(pill.shadow, lensShadowAlpha);
    final pillDark = lensMaterial(kind: LensKind.pill, lens: 1, dark: true);
    // Dark: the measured even hairline, never a bright ring (LENS-MEASURED.md §7).
    expect(pillDark.band, (top: 0.25, side: 0.25, bottom: 0.25));
    expect(pillDark.edge, (top: 0.35, side: 0.35, bottom: 0.35));
    final thumb = lensMaterial(kind: LensKind.thumb, lens: 1, dark: false);
    expect(thumb.veil, 0.09);
    expect(thumb.shade, (top: 0.14, middle: 0.04));
    expect(thumb.band, (top: 0.0, side: 0.25, bottom: 0.08));
    expect(thumb.edge, (top: 0.0, side: 0.3, bottom: 0.1));
    expect(thumb.line, (inner: 0.35, outer: 0.23, bottom: 0.0));
    final thumbDark = lensMaterial(kind: LensKind.thumb, lens: 1, dark: true);
    expect(thumbDark.band, (top: 0.0, side: 0.15, bottom: 0.15));
    expect(thumbDark.edge, (top: 0.0, side: 0.18, bottom: 0.18));
    expect(thumbDark.line, (inner: 0.24, outer: 0.31, bottom: 0.0));
    expect(pill.line, (inner: 0.0, outer: 0.0, bottom: 0.0));
    for (final dark in [false, true]) {
      final s = lensMaterial(kind: LensKind.switchThumb, lens: 1, dark: dark);
      expect(s.veil, 0.09);
      expect(s.shade, (top: 0.14, middle: 0.04));
      expect(s.band, (top: 0.2, side: 0.2, bottom: 0.3));
      expect(s.edge, (top: 0.25, side: 0.25, bottom: 0.45));
      expect(s.line, (inner: dark ? 0.5 : 0.55, outer: 0.0, bottom: 0.6));
    }
    final half = lensMaterial(kind: LensKind.thumb, lens: 0.5, dark: false);
    expect(half.veil, closeTo(0.045, 1e-12));
    expect(half.shadow, closeTo(0.065, 1e-12));
    expect(lensMaterial(kind: LensKind.pill, lens: 0, dark: false).shadow, 0);
    // The pill's rim band shade and lit rim, as the web kit's `bandShade` and `rimGlow`.
    expect(pill.bandShade, 0.06);
    expect(pillDark.bandShade, 0.05);
    expect(
      lensMaterial(kind: LensKind.pill, lens: 0.5, dark: false).bandShade,
      0.03,
    );
    expect(pill.rimGlow, 0.8);
    expect(pill.rimGlowWidth, 2);
    expect(pillDark.rimGlow, 0.15);
    expect(pillDark.rimGlowWidth, 1.5);
    expect(thumb.bandShade, 0);
    expect(thumb.rimGlow, 0);
    // The pill's rim light comes from the top left, as the web kit's `lensRimLight`.
    expect(lensRimLight(315), closeTo(1, 1e-12));
    expect(lensRimLight(135), closeTo(1, 1e-12));
    expect(lensRimLight(45), closeTo(0.03, 1e-12));
    expect(lensRimLight(0), closeTo(0.765, 0.005));
  });
  test('lensStretch', () {
    for (final v in fixture['stretch'] as List) {
      expect(lensStretch(n(v[0])), closeTo(n(v[1]), 1e-5), reason: 'v ${v[0]}');
    }
  });
  test('switchDragPosition', () {
    for (final v in fixture['dragPosition'] as List) {
      expect(
        switchDragPosition(n(v[0]), n(v[1]), n(v[2])),
        closeTo(n(v[3]), 1e-5),
        reason: 'start ${v[0]} dx ${v[1]} travel ${v[2]}',
      );
    }
  });
  test('switchSnap', () {
    for (final v in fixture['snap'] as List) {
      expect(
        switchSnap(n(v[0]), n(v[1])),
        n(v[2]),
        reason: 'position ${v[0]} velocity ${v[1]}',
      );
    }
  });
  test('touchOutset', () {
    for (final v in fixture['outset'] as List) {
      expect(
        touchOutset(n(v[0]), n(v[1])),
        closeTo(n(v[2]), 1e-9),
        reason: 'size ${v[0]} target ${v[1]}',
      );
    }
  });
}

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:feeef_ui/glass/geometry.dart';
import 'package:feeef_ui/glass/refraction.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'native shader edge follows the painted continuous-corner outline',
    () async {
      final program = await ui.FragmentProgram.fromAsset(
        'shaders/glass_refraction.frag',
      );
      // Include the vertical editor rail, its horizontal twin, a corner in the
      // smoothing transition, and a full-radius capsule.
      for (final shape in [
        GlassShape(x: 0, y: 0, width: 50, height: 140, radius: 18),
        GlassShape(x: 0, y: 0, width: 140, height: 50, radius: 18),
        GlassShape(x: 0, y: 0, width: 50, height: 140, radius: 22),
        GlassShape(x: 0, y: 0, width: 50, height: 140, radius: 25),
      ]) {
        final width = shape.width.toInt(), height = shape.height.toInt();
        final sourceRecorder = ui.PictureRecorder();
        ui.Canvas(sourceRecorder)
            .drawColor(const ui.Color(0xFFFFFFFF), ui.BlendMode.src);
        final sourcePicture = sourceRecorder.endRecording();
        final source = await sourcePicture.toImage(width, height);
        final shader = program.fragmentShader();
        final uniforms = <double>[
          shape.width, shape.height, // filter input size
          0, 0, 1, 1, 0, 1, // origin, DPR, bezel, shift, count
          shape.x, shape.y, shape.width, shape.height,
          ...List.filled(20, 0.0), // unused rectangles
          shape.radius, ...List.filled(7, 0.0),
          ...List.filled(8, 0.0), // blends
          1, 0, 0, -1, // light, edge: white minus edge mask
          0, // container glass, not a control lens
        ];
        for (var i = 0; i < uniforms.length; i++) {
          shader.setFloat(i, uniforms[i]);
        }
        shader.setImageSampler(0, source);
        final recorder = ui.PictureRecorder();
        ui.Canvas(recorder).drawRect(
          ui.Rect.fromLTWH(0, 0, shape.width, shape.height),
          ui.Paint()..shader = shader,
        );
        final picture = recorder.endRecording();
        final output = await picture.toImage(width, height);
        final bytes = (await output.toByteData())!;
        var edgePixels = 0;
        for (var y = 0; y < height; y++) {
          for (var x = 0; x < width; x++) {
            // Any shader edge must lie within one logical pixel of the same
            // silhouette the Dart painter clips. A circular shader fails here.
            if (bytes.getUint8((y * width + x) * 4) < 250) {
              edgePixels++;
              final distance = shapeDistance(x + 0.5, y + 0.5, shape);
              expect(
                distance,
                inInclusiveRange(-1.01, 0.01),
                reason: 'shader edge at ($x, $y), radius ${shape.radius}',
              );
            }
          }
        }
        expect(edgePixels, greaterThan(0));
        output.dispose();
        picture.dispose();
        shader.dispose();
        source.dispose();
        sourcePicture.dispose();
      }
    },
  );

  test('lens mode bends a pill by UIKit\'s lens, a thumb and a switch by their profiles', () async {
    final program = await ui.FragmentProgram.fromAsset(
      'shaders/glass_refraction.frag',
    );
    const width = 120, height = 44;
    // Every channel = 2 · x, so a pixel's value / 2 is the backdrop column it shows (a blur of a
    // linear ramp leaves it unchanged, so the thumb's soft band reads the same).
    Future<ui.Image> backdrop(int Function(int x) value) async {
      final recorder = ui.PictureRecorder();
      final canvas = ui.Canvas(recorder);
      for (var x = 0; x < width; x++) {
        final v = value(x);
        canvas.drawRect(
          ui.Rect.fromLTWH(x.toDouble(), 0, 1, height.toDouble()),
          ui.Paint()..color = ui.Color.fromARGB(255, v, v, v),
        );
      }
      final picture = recorder.endRecording();
      final image = await picture.toImage(width, height);
      picture.dispose();
      return image;
    }

    var source = await backdrop((x) => 2 * x);

    Future<double Function(int x, int y)> render(LensKind kind) async {
      final shader = program.fragmentShader();
      final uniforms = <double>[
        width.toDouble(), height.toDouble(), // filter input size
        0, 0, 1, 0, 1, 1, // origin, DPR, bezel (unused), lens amount, count
        0, 0, width.toDouble(), height.toDouble(),
        ...List.filled(20, 0.0), // unused rectangles
        height / 2, ...List.filled(7, 0.0), // a capsule
        ...List.filled(8, 0.0), // blends
        0, -1, 0, 0, // light, no edge terms
        switch (kind) {
          LensKind.pill => 1,
          LensKind.thumb => 2,
          LensKind.switchThumb => 3,
        },
        ...List.filled(9, 0.0), // face, emission, regularity, glint
        // A pill: the tab bar's backdrop warp, no split (so green reads the column).
        LensOptics.pill.backdropBevel,
        LensOptics.pill.backdropRingDepth,
        LensOptics.pill.backdropRingInset,
        1, // full lift
        0, 1,
        LensOptics.pill.backdropRimInset,
        LensOptics.pill.backdropEdgeInset,
      ];
      for (var i = 0; i < uniforms.length; i++) {
        shader.setFloat(i, uniforms[i]);
      }
      shader.setImageSampler(0, source);
      final recorder = ui.PictureRecorder();
      ui.Canvas(recorder).drawRect(
        ui.Rect.fromLTWH(0, 0, width.toDouble(), height.toDouble()),
        ui.Paint()..shader = shader,
      );
      final picture = recorder.endRecording();
      final output = await picture.toImage(width, height);
      final bytes = (await output.toByteData())!;
      output.dispose();
      picture.dispose();
      shader.dispose();
      return (x, y) => bytes.getUint8((y * width + x) * 4 + 1) / 2;
    }

    // Halfway down the capsule's left end the depth is x + 0.5 and the warp runs along x, by
    // lensBackdropPull: the band reads the ring just inside the rim.
    final pill = await render(LensKind.pill);
    // (Clear of the band's inner edge, where pillSmooth rounds the step.)
    for (final x in [0, 4, 20]) {
      final d = x + 0.5;
      final expected = math.max(
        0.5,
        d - lensBackdropPull(d, LensOptics.pill, half: height / 2),
      );
      expect(pill(x, height ~/ 2), closeTo(expected, 1), reason: 'x $x');
    }
    // The middle barely moves.
    expect(pill(width ~/ 2, height ~/ 2), closeTo(60.5, 1));
    final thumb = await render(LensKind.thumb);
    // Inward at 2.5 px deep: 4 px further in.
    expect(
      thumb(2, height ~/ 2),
      closeTo(2.5 + lensBend(LensKind.thumb, 2.5), 1),
    );
    expect(thumb(width ~/ 2, height ~/ 2), closeTo(60.5, 1));
    final switchThumb = await render(LensKind.switchThumb);
    // The measured lip, outward at 10.5 px deep, plus the zoom-out: 4 % of the offset from the
    // centre.
    for (final x in [10, 30, 90]) {
      expect(
        switchThumb(x, height ~/ 2),
        closeTo(
          x +
              0.5 +
              lensBend(
                    LensKind.switchThumb,
                    math.min(x + 0.5, width - x - 0.5),
                  ) *
                  (x < width / 2 ? 1 : -1) +
              lensZoom(LensKind.switchThumb, x + 0.5 - width / 2, 0).x,
          // The shader steps its normal half a pixel each way: within a pixel and a half.
          1.5,
        ),
        reason: 'x $x',
      );
    }
    expect(switchThumb(width ~/ 2, height ~/ 2), closeTo(60.5, 1));
    source.dispose();

    // Black and white stripes 4 px wide: the slider thumb's band shows them blurred (grey), its
    // middle stays sharp.
    source = await backdrop((x) => (x ~/ 4).isOdd ? 254 : 0);
    final softThumb = await render(LensKind.thumb);
    // 1.5 px deep: the sharp bend lands on a white stripe; 70 % of it is the blurred copy.
    expect(softThumb(1, height ~/ 2) * 2, inInclusiveRange(60, 230));
    final middle = softThumb(width ~/ 2, height ~/ 2) * 2;
    expect(middle < 10 || middle > 244, isTrue, reason: 'middle $middle');
    source.dispose();
  });
}

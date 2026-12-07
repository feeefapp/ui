// ignore_for_file: avoid_print
import 'package:feeef_ui/glass/geometry.dart';
import 'package:feeef_ui/glass/hairline.dart';
import 'package:flutter_test/flutter_test.dart';

const _enabled = bool.fromEnvironment('bench');

void main() {
  test('profile: a row of six toolbar groups, one swelling', () {
    List<GlassShape> row(double grow) => [
      for (var g = 0; g < 6; g++)
        GlassShape(
          x: 10 + g * 130 - (g == 1 ? grow : 0),
          y: 10 - (g == 1 ? grow / 3 : 0),
          width: 120 + (g == 1 ? 2 * grow : 0),
          height: 44 + (g == 1 ? 2 * grow / 3 : 0),
          radius: 22,
        ),
    ];
    // warm up
    for (var i = 0; i < 20; i++) {
      clippedGlassPaths(row(i * 0.1), List.filled(6, null), 16);
    }
    final sw = Stopwatch()..start();
    var paths = <GlassPath>[];
    for (var i = 0; i < 60; i++) {
      paths = clippedGlassPaths(row(i * 0.1), List.filled(6, null), 16);
    }
    print(
      'BENCH clippedGlassPaths x60: ${sw.elapsedMicroseconds / 60} us each, clusters ${paths.length}',
    );
    sw.reset();
    for (var i = 0; i < 60; i++) {
      unionLoops(row(i * 0.1), 16);
    }
    print('BENCH unionLoops x60: ${sw.elapsedMicroseconds / 60} us each');
    sw.reset();
    for (var i = 0; i < 60; i++) {
      final shapes = row(i * 0.1);
      final b = unionBounds(shapes, 16);
      for (var y = b.top; y < b.bottom; y += 2) {
        for (var x = b.left; x < b.right; x += 2) {
          unionDistance(x, y, shapes, 16);
        }
      }
    }
    print('BENCH field only x60: ${sw.elapsedMicroseconds / 60} us each');
    sw.reset();
    for (var i = 0; i < 20; i++) {
      final p = paths.first;
      hairlineBandsOfLoops(p.loops, p.shapes, 16, settle: p.shapes.length > 1);
    }
    print(
      'BENCH hairlineBandsOfLoops x20: ${sw.elapsedMicroseconds / 20} us each',
    );
  }, skip: !_enabled);
}

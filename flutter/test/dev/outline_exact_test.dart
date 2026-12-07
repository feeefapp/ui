// Compares the blended outline and hairline against a dump taken before a geometry change.
// Record: flutter test test/dev/outline_exact_test.dart --dart-define=record=PATH
// Check:  flutter test test/dev/outline_exact_test.dart --dart-define=check=PATH
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:feeef_ui/glass/geometry.dart';
import 'package:feeef_ui/glass/hairline.dart';
import 'package:flutter_test/flutter_test.dart';

const _record = String.fromEnvironment('record');
const _check = String.fromEnvironment('check');

List<double> _flat(List<List<Offset>> loops) => [
  for (final loop in loops)
    for (final p in loop) ...[p.dx, p.dy],
  -1e300,
];

void main() {
  test('outlines are bit-identical', () {
    final random = math.Random(7);
    final out = <List<double>>[];
    for (var c = 0; c < 120; c++) {
      final n = 2 + random.nextInt(6);
      final shapes = [
        for (var i = 0; i < n; i++)
          GlassShape(
            x: random.nextDouble() * 400,
            y: random.nextDouble() * 120,
            width: 8 + random.nextDouble() * 160,
            height: 8 + random.nextDouble() * 60,
            radius: random.nextDouble() * 40,
          ),
      ];
      final spacing = [0.0, 4.0, 8.0, 16.0, 24.0][c % 5];
      for (final path in glassPaths(shapes, spacing)) {
        out.add(_flat(path.loops));
        final bands = hairlineBandsOfLoops(
          path.loops,
          path.shapes,
          spacing,
          settle: path.shapes.length > 1,
        );
        out
          ..add(_flat(bands.ring))
          ..add(_flat(bands.sliver));
      }
      for (var k = 0; k < 50; k++) {
        out.add([
          unionDistance(
            random.nextDouble() * 500 - 50,
            random.nextDouble() * 200 - 40,
            shapes,
            spacing,
          ),
        ]);
      }
    }
    if (_record.isNotEmpty) File(_record).writeAsStringSync(jsonEncode(out));
    if (_check.isNotEmpty) {
      final want = jsonDecode(File(_check).readAsStringSync()) as List;
      expect(out.length, want.length);
      for (var i = 0; i < out.length; i++) {
        final w = (want[i] as List).cast<num>();
        expect(out[i].length, w.length, reason: 'entry $i');
        for (var j = 0; j < w.length; j++) {
          expect(out[i][j], w[j].toDouble(), reason: 'entry $i value $j');
        }
      }
    }
  }, skip: _record.isEmpty && _check.isEmpty);
}

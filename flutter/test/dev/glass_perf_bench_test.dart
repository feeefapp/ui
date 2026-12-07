// Before/after timings for the glass engine, in flutter_test (debug JIT: compare runs, not absolute
// numbers). Uses only API that predates the 2026-12 glass changes, so it runs on older checkouts too:
// flutter test test/dev/glass_perf_bench_test.dart --dart-define=bench=true
// Prints one `BENCH <name> <ms> ms <frames> frames` line per scenario (median of 5).
// ignore_for_file: avoid_print
import 'package:feeef_ui/feeef_ui.dart';
import 'package:feeef_ui/glass/geometry.dart';
import 'package:feeef_ui/glass/hairline.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

const _enabled = bool.fromEnvironment('bench');
const _reps = 5;

double _median(List<double> v) => (v.toList()..sort())[v.length ~/ 2];

Widget _toolbar(Performance tier, List<String> ids, double gap) =>
    Directionality(
      textDirection: TextDirection.ltr,
      child: ThemeProvider(
        config: ThemeConfig(performance: tier),
        child: Align(
          alignment: Alignment.centerLeft,
          child: GlassContainer(
            spacing: 16,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              spacing: gap,
              children: [
                for (final id in ids)
                  ToolbarGroup(
                    key: ValueKey(id),
                    label: id,
                    glassId: id,
                    children: [
                      for (var b = 0; b < 3; b++)
                        IconButton(
                          appearance: ButtonAppearance.toolbar,
                          ariaLabel: '$id $b',
                          onClick: () {},
                          icon: const LucideBold(),
                        ),
                    ],
                  ),
              ],
            ),
          ),
        ),
      ),
    );

/// Pumps 16 ms frames until nothing is scheduled (max 240): elapsed wall time and frames.
Future<(double, int)> _settle(WidgetTester tester) async {
  final sw = Stopwatch()..start();
  var frames = 0;
  await tester.pump();
  frames++;
  while (tester.binding.hasScheduledFrame && frames < 240) {
    await tester.pump(const Duration(milliseconds: 16));
    frames++;
  }
  return (sw.elapsedMicroseconds / 1000, frames);
}

void main() {
  Future<void> scenario(
    WidgetTester tester,
    String name,
    Performance tier,
    List<String> before,
    List<String> after,
    double gapBefore,
    double gapAfter,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1600, 400));
    final ms = <double>[];
    final frames = <double>[];
    for (var r = 0; r < _reps + 1; r++) {
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(_toolbar(tier, before, gapBefore));
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      await tester.pumpWidget(_toolbar(tier, after, gapAfter));
      final (t, f) = await _settle(tester);
      if (r == 0) continue; // warm-up
      ms.add(t);
      frames.add(f.toDouble());
    }
    print(
      'BENCH $name ${_median(ms).toStringAsFixed(1)} ms ${_median(frames).toInt()} frames',
    );
  }

  const six = ['a', 'b', 'c', 'd', 'e', 'f'];
  const five = ['a', 'b', 'd', 'e', 'f'];

  testWidgets('remove a group (full, merged row)', (tester) async {
    await scenario(tester, 'remove/full', Performance.full, six, five, 10, 10);
  }, skip: !_enabled);
  testWidgets('remove a group (balanced)', (tester) async {
    await scenario(
      tester,
      'remove/balanced',
      Performance.balanced,
      six,
      five,
      10,
      10,
    );
  }, skip: !_enabled);
  testWidgets('remove a group (light)', (tester) async {
    await scenario(
      tester,
      'remove/light',
      Performance.light,
      six,
      five,
      10,
      10,
    );
  }, skip: !_enabled);
  testWidgets('spread the row (full, merged row)', (tester) async {
    await scenario(tester, 'spread/full', Performance.full, six, six, 10, 40);
  }, skip: !_enabled);
  testWidgets('spread the row (balanced)', (tester) async {
    await scenario(
      tester,
      'spread/balanced',
      Performance.balanced,
      six,
      six,
      10,
      40,
    );
  }, skip: !_enabled);
  testWidgets('spread the row (light)', (tester) async {
    await scenario(tester, 'spread/light', Performance.light, six, six, 10, 40);
  }, skip: !_enabled);

  testWidgets('press a bubble in a merged row (full)', (tester) async {
    await tester.binding.setSurfaceSize(const Size(1600, 400));
    final ms = <double>[];
    for (var r = 0; r < _reps + 1; r++) {
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(_toolbar(Performance.full, six, 10));
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      final at = tester.getCenter(find.byType(ToolbarGroup).at(1));
      final sw = Stopwatch()..start();
      final gesture = await tester.startGesture(at);
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
      await gesture.up();
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
      if (r > 0) ms.add(sw.elapsedMicroseconds / 1000);
    }
    print('BENCH press/full ${_median(ms).toStringAsFixed(1)} ms 60 frames');
  }, skip: !_enabled);

  test('geometry: merged six-group row, one swelling', () {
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
    final outline = <double>[];
    final hairline = <double>[];
    for (var r = 0; r < _reps + 1; r++) {
      final sw = Stopwatch()..start();
      var paths = <GlassPath>[];
      for (var i = 0; i < 30; i++) {
        paths = clippedGlassPaths(row(i * 0.1 + r), List.filled(6, null), 16);
      }
      final o = sw.elapsedMicroseconds / 30 / 1000;
      sw.reset();
      for (var i = 0; i < 10; i++) {
        final p = paths.first;
        hairlineBandsOfLoops(p.loops, p.shapes, 16, settle: true);
      }
      final h = sw.elapsedMicroseconds / 10 / 1000;
      if (r > 0) {
        outline.add(o);
        hairline.add(h);
      }
    }
    print(
      'BENCH outline/merged6 ${_median(outline).toStringAsFixed(2)} ms 1 frames',
    );
    print(
      'BENCH hairline/merged6 ${_median(hairline).toStringAsFixed(2)} ms 1 frames',
    );
  }, skip: !_enabled);
}

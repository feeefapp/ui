import 'dart:math' as math;

import 'package:feeef_ui/primitives/indicator_jelly.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  JellyShape at({
    required double lead,
    required double trail,
    double stretch = 0,
    double flatten = 0,
    double last = 4,
  }) => resolveJelly(
    lead: lead,
    trail: trail,
    first: 0,
    last: last,
    direction: 1,
    dragging: false,
    stretch: stretch,
    flatten: flatten,
  );

  test('a pill at rest keeps its shape', () {
    expect(at(lead: 2, trail: 2), jellyRest);
    expect(at(lead: 2, trail: 2, last: 0), jellyRest);
  });

  test(
    'the travel stretch pulls the leading edge ahead and thins the pill',
    () {
      final j = at(lead: 1, trail: 1, stretch: 0.12, flatten: 0.04);
      expect(j.scaleX, closeTo(1.12, 1e-9));
      expect(j.offsetX, closeTo(0.06, 1e-9));
      expect(j.scaleY, closeTo(1 - Jelly.travelThinning * 0.12 - 0.04, 1e-9));
    },
  );

  test(
    'the trailing edge overshooting squishes and bulges, mostly from behind',
    () {
      final j = at(lead: 2, trail: 2.2);
      expect(j.scaleX, lessThan(1));
      expect(j.scaleY, closeTo(1 + Jelly.compressionBulge * 0.2, 1e-9));
      expect(j.offsetX, greaterThan(0));
    },
  );

  test('the leading edge stays pinned at the last option', () {
    expect(
      at(lead: 4.05, trail: 4.05, stretch: 0.1).offsetX,
      closeTo(-0.025, 1e-9),
    );
  });

  test('a tap travels, lands squished and settles', () {
    final driver = JellyDriver()..snap(0);
    driver.travel(3, 0, 0);
    var stretched = false, squished = false;
    for (var t = 0.0; t <= 2; t += 1 / 120) {
      final lead = 3 - 3 * math.exp(-t * 14) * (1 + t * 14);
      driver.advance(lead, t);
      final j = driver.shape(lead, 0, 4);
      if (j.scaleX > 1.05) stretched = true;
      if (j.scaleX < 0.97 && j.scaleY > 1.02) squished = true;
    }
    expect(stretched, isTrue);
    expect(squished, isTrue);
    expect(driver.active, isFalse);
    expect(driver.shape(3, 0, 4), jellyRest);
  });

  test('a drag that speeds up stretches, and slowing down squishes', () {
    final driver = JellyDriver()..snap(0);
    driver.grab(0, 0);
    var lead = 0.0, max = 1.0, min = 1.0;
    for (var t = 1 / 120; t <= 1.2; t += 1 / 120) {
      lead += (t < 0.4 ? 4 : 0) / 120;
      driver.advance(lead, t);
      final j = driver.shape(lead, 0, 4);
      max = math.max(max, j.scaleX);
      min = math.min(min, j.scaleX);
    }
    expect(max, greaterThan(1.03));
    expect(min, lessThan(0.98));
  });
}

import 'dart:convert';
import 'dart:io';
import 'dart:ui';

import 'package:feeef_ui/containers/tab_view_minimize.dart';
import 'package:flutter_test/flutter_test.dart';

/// The web kit's tab bar minimize model (`src/containers/tab-view-minimize.ts`) and its Dart twin
/// agree on every vector in fixtures/tab_minimize.json (written by
/// tool/generate_tab_minimize_fixture.ts).
void main() {
  final fixture = jsonDecode(
    File('test/fixtures/tab_minimize.json').readAsStringSync(),
  ) as Map<String, dynamic>;
  double n(Object? v) => (v! as num).toDouble();
  Rect? rect(Object? v) {
    if (v == null) return null;
    final m = v as Map<String, dynamic>;
    return Rect.fromLTWH(
      n(m['x']),
      n(m['y']),
      n(m['width']),
      n(m['height'] ?? 0),
    );
  }

  void close(Rect? actual, Rect? expected, String what) {
    if (expected == null) {
      expect(actual, isNull, reason: what);
      return;
    }
    expect(actual, isNotNull, reason: what);
    for (final (a, e) in [
      (actual!.left, expected.left),
      (actual.top, expected.top),
      (actual.width, expected.width),
      (actual.height, expected.height),
    ]) {
      expect(a, closeTo(e, 1e-6), reason: what);
    }
  }

  test('minimizeProgress', () {
    for (final v in fixture['progress'] as List) {
      expect(
        minimizeProgress(n(v[0]), n(v[1]), n(v[2])),
        closeTo(n(v[3]), 1e-6),
        reason: '$v',
      );
    }
  });

  for (final c in fixture['geometry'] as List) {
    final name = c['name'] as String;
    test('minimizeGeometry: $name', () {
      final at = c['at'] as Map<String, dynamic>;
      final icon = at['icon'] as Map<String, dynamic>;
      final boxes = MinimizeBoxes(
        chrome: rect(at['chrome'])!,
        bar: rect(at['bar'])!,
        track: n(at['track']),
        option: rect(at['option'])!,
        icon: Offset(n(icon['dx']), n(icon['dy'])),
        accessory: rect(at['accessory']),
        search: rect(at['search']),
        gap: n(at['gap']),
        rtl: at['rtl'] as bool,
      );
      for (final f in c['frames'] as List) {
        final t = n(f['t']);
        final frame = minimizeGeometry(boxes, t);
        close(frame.bar, rect(f['bar']), '$name bar at $t');
        close(frame.search, rect(f['search']), '$name search at $t');
        final a = f['accessory'] as Map<String, dynamic>?;
        if (a == null) {
          expect(frame.accessory, isNull);
        } else {
          close(
            frame.accessory,
            rect({...a, 'height': 0}),
            '$name accessory at $t',
          );
        }
        final shift = f['trackShift'] as Map<String, dynamic>;
        expect(frame.trackShift.dx, closeTo(n(shift['x']), 1e-6));
        expect(frame.trackShift.dy, closeTo(n(shift['y']), 1e-6));
        final i = f['icon'] as Map<String, dynamic>;
        expect(frame.icon.dx, closeTo(n(i['dx']), 1e-6));
        expect(frame.icon.dy, closeTo(n(i['dy']), 1e-6));
      }
    });
  }

  test('compactScroll', () {
    for (final v in fixture['compactScroll'] as List) {
      final next = compactScroll(
        (target: (v[0] as num).toInt(), run: n(v[1])),
        n(v[2]),
        n(v[3]),
      );
      expect(next.target, (v[4] as num).toInt(), reason: '$v');
      expect(next.run, closeTo(n(v[5]), 1e-6), reason: '$v');
    }
  });

  final cases = {
    for (final c in fixture['geometry'] as List)
      c['name'] as String: c['at'] as Map<String, dynamic>,
  };
  for (final c in fixture['compact'] as List) {
    final name = c['name'] as String;
    test('compactGeometry: $name', () {
      final at = cases[name]!;
      final icon = at['icon'] as Map<String, dynamic>;
      final boxes = MinimizeBoxes(
        chrome: rect(at['chrome'])!,
        bar: rect(at['bar'])!,
        track: n(at['track']),
        option: rect(at['option'])!,
        icon: Offset(n(icon['dx']), n(icon['dy'])),
        accessory: rect(at['accessory']),
        search: rect(at['search']),
        gap: n(at['gap']),
        rtl: at['rtl'] as bool,
      );
      for (final f in c['frames'] as List) {
        final t = n(f['t']);
        final frame = compactGeometry(boxes, t);
        close(frame.bar, rect(f['bar']), '$name bar at $t');
        close(frame.search, rect(f['search']), '$name search at $t');
        final a = f['accessory'] as Map<String, dynamic>?;
        if (a == null) {
          expect(frame.accessory, isNull);
        } else {
          close(
            frame.accessory,
            rect({...a, 'height': 0}),
            '$name accessory at $t',
          );
        }
        expect(frame.scale, closeTo(n(f['scale']), 1e-6));
        final i = f['icon'] as Map<String, dynamic>;
        expect(frame.icon.dx, closeTo(n(i['dx']), 1e-6));
        expect(frame.icon.dy, closeTo(n(i['dy']), 1e-6));
      }
    });
  }
}

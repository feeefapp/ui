/// Hex colours of the edit document. Pure; twin `color.ts`.
library;

import 'dart:math' as math;
import 'dart:ui';

/// `#rgb`, `#rrggbb` or `#rrggbbaa`; grey when it is none of them.
Color editColor(String hex) {
  var digits = hex.replaceFirst('#', '');
  if (digits.length == 3) {
    digits = [for (final d in digits.split('')) d + d].join();
  }
  final value = int.tryParse(digits, radix: 16);
  if (value == null) return const Color(0xff808080);
  return switch (digits.length) {
    6 => Color(0xff000000 | value),
    8 => Color((value & 0xff) << 24 | value >> 8),
    _ => const Color(0xff808080),
  };
}

/// Hue (0–360), saturation and lightness (0–1).
typedef Hsl = ({double h, double s, double l});

Hsl hexToHsl(String hex) {
  final color = editColor(hex);
  final (r, g, b) = (color.r, color.g, color.b);
  final max = math.max(r, math.max(g, b)), min = math.min(r, math.min(g, b));
  final l = (max + min) / 2, range = max - min;
  if (range == 0) return (h: 0, s: 0, l: l);
  final h = max == r
      ? (g - b) / range % 6
      : max == g
      ? (b - r) / range + 2
      : (r - g) / range + 4;
  return (h: h * 60, s: range / (1 - (2 * l - 1).abs()), l: l);
}

String hslToHex(double h, double s, double l) {
  final a = s * math.min(l, 1 - l);
  String channel(int n) {
    final k = (n + h / 30) % 12;
    final value = l - a * math.max(-1, math.min(k - 3, math.min(9 - k, 1)));
    return (value * 255).round().toRadixString(16).padLeft(2, '0');
  }

  return '#${channel(0)}${channel(8)}${channel(4)}';
}

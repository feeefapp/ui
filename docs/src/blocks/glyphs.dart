import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

/// The docs player's glyphs (docs/src/blocks/glyphs.tsx) where the kit's Framework7 icons at their
/// usual sizes don't land on iOS 26's ink: our own library stack in the 28 tab box, and the mini
/// player's play, forward and pause (Framework7 shapes, MIT) at their own ink.
enum GlyphName {
  library(
    28.0,
    28.0,
    'M4.16 10.7L4.22 10.11L4.39 9.55L4.67 9.03L5.04 8.58L5.5 8.21L6.02 7.93L6.58 7.76L7.16 7.7L20.84 7.7L21.42 7.76L21.98 7.93L22.5 8.21L22.96 8.58L23.33 9.03L23.61 9.55L23.78 10.11L23.84 10.7L23.84 24L23.78 24.59L23.61 25.15L23.33 25.67L22.96 26.12L22.5 26.49L21.98 26.77L21.42 26.94L20.84 27L7.16 27L6.58 26.94L6.02 26.77L5.5 26.49L5.04 26.12L4.67 25.67L4.39 25.15L4.22 24.59L4.16 24Z M12.81 18.85L12.81 18.85L12.33 18.76L11.85 18.77L11.37 18.89L10.94 19.11L10.56 19.42L10.26 19.81L10.04 20.25L9.93 20.72L9.93 21.21L10.02 21.69L10.22 22.14L10.52 22.53L10.88 22.85L11.31 23.08L11.78 23.22L12.27 23.25L12.75 23.17L13.21 22.99L13.61 22.72L13.95 22.37L14.21 21.95L14.36 21.49L14.26 21L14.26 14.5L18.13 13.88L18.25 13.85L18.35 13.8L18.45 13.72L18.53 13.63L18.59 13.52L18.62 13.41L18.64 13.29L18.64 12.48L18.62 12.35L18.58 12.23L18.52 12.12L18.43 12.03L18.33 11.95L18.21 11.9L18.09 11.88L17.96 11.88L13.66 12.4L13.56 12.42L13.46 12.46L13.38 12.53L13.31 12.6L13.26 12.69L13.23 12.79L13.22 12.9L13.23 13L13.26 13.1L13.31 13.19Z M5.96 6.5L6.84 4.74L6.94 4.59L7.07 4.47L7.22 4.38L7.38 4.32L7.56 4.3L20.44 4.3L20.62 4.32L20.78 4.38L20.93 4.47L21.06 4.59L21.16 4.74L22.04 6.5Z M8.46 2.65L8.81 1.5L8.87 1.36L8.96 1.24L9.07 1.14L9.2 1.06L9.34 1.02L9.48 1L18.52 1L18.66 1.02L18.8 1.06L18.93 1.14L19.04 1.24L19.13 1.36L19.19 1.5L19.54 2.65Z',
  ),
  play(
    12.33,
    13.67,
    'M1.03 13.67C1.35 13.67 1.63 13.54 1.95 13.36L11.36 7.91C12.04 7.52 12.27 7.26 12.27 6.83C12.27 6.4 12.04 6.14 11.36 5.76L1.95 0.31C1.63 0.12 1.35 0 1.03 0C0.43 0 0.06 0.45 0.06 1.15L0.06 12.51C0.06 13.21 0.43 13.67 1.03 13.67Z',
  ),
  forward(
    22.33,
    12.67,
    'M1.22 12.67C1.55 12.67 1.83 12.57 2.15 12.37L10.37 7.53C10.81 7.27 11.05 6.98 11.14 6.65L11.14 11.29C11.14 12.19 11.67 12.67 12.3 12.67C12.63 12.67 12.91 12.57 13.23 12.37L21.46 7.53C22.02 7.19 22.27 6.8 22.27 6.33C22.27 5.87 22.02 5.48 21.46 5.14L13.23 0.3C12.91 0.1 12.63 0 12.3 0C11.67 0 11.14 0.48 11.14 1.38L11.14 6.02C11.05 5.69 10.81 5.4 10.37 5.14L2.15 0.3C1.82 0.1 1.55 0 1.22 0C0.59 0 0.06 0.48 0.06 1.38L0.06 11.29C0.06 12.19 0.59 12.67 1.22 12.67Z',
  ),
  pause(
    11.0,
    13.67,
    'M1.5 13.67L3.41 13.67C4.14 13.67 4.52 13.28 4.52 12.55L4.52 1.12C4.52 0.35 4.14 0 3.41 0L1.5 0C0.76 0 0.38 0.39 0.38 1.12L0.38 12.55C0.38 13.28 0.76 13.67 1.5 13.67ZM7.59 13.67L9.5 13.67C10.24 13.67 10.62 13.28 10.62 12.55L10.62 1.12C10.62 0.35 10.24 0 9.5 0L7.59 0C6.86 0 6.48 0.39 6.48 1.12L6.48 12.55C6.48 13.28 6.86 13.67 7.59 13.67Z',
  );

  const GlyphName(this.width, this.height, this.d);
  final double width, height;
  final String d;

  /// The outline, parsed once (F7IconData reads SVG path data).
  F7IconData get data => F7IconData('glyph-$name', d);
}

/// A glyph in the icon colour, [size] tall (default: the [IconTheme] size, else its box). Like the
/// web's SVG, the radio waves overhang their box.
class Glyph extends StatelessWidget {
  const Glyph(this.name, {super.key, this.size});
  final GlyphName name;
  final double? size;

  @override
  Widget build(BuildContext context) {
    final theme = IconTheme.of(context);
    final height = size ?? theme.size ?? name.height;
    return SizedBox(
      width: height * name.width / name.height,
      height: height,
      child: CustomPaint(
        painter: _GlyphPainter(
          name,
          theme.color ?? ThemeProvider.of(context).colors.ink,
        ),
      ),
    );
  }
}

class _GlyphPainter extends CustomPainter {
  _GlyphPainter(this.name, this.color);
  final GlyphName name;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..save()
      ..scale(size.height / name.height)
      ..drawPath(name.data.path, Paint()..color = color)
      ..restore();
  }

  @override
  bool shouldRepaint(_GlyphPainter old) =>
      old.name != name || old.color != color;
}

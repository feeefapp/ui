import 'dart:math' as math;
import 'dart:ui' as ui show Gradient;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../theme.dart';
import 'geometry.dart';
import 'lens_content_warp.dart' show LensContentWarp;
import 'material.dart';
import 'refraction.dart';
import 'refraction_filter.dart';

/// The real glass of a control's lens: the moving part of a slider, a switch, a segmented control
/// or a tab bar, pressed or dragged, as iOS 26.2 draws it (`research/liquid-glass/
/// LENS-MEASURED.md`), the twin of the web kit's `GlassLensLayer` and `lens.css`. Clear: never
/// blurred, lifted, saturated or magnified; over the backdrop the measured veil and shade, the rim
/// light, a thumb's dark lines and the shadow ([lensMaterial]), with no hairline and no touch
/// glow. Liquid glass also bends what is behind it on Impeller with the theme's refraction on: a
/// pill by UIKit's lens ([optics]), a thumb by the profile of its [kind] ([lensBend]; a switch also
/// splits red and blue along its rim, [lensSplit]); transparent glass keeps the clear lens unbent. [lens] (0 rest … 1 glass) eases
/// every part in, so the owner's rest paint can fade out under it.
///
/// It fills its parent and draws over [rect] (in the parent's pixels) with corner [radius]. Put it
/// above what it should bend. A selection pill is drawn in three [part]s around its options:
/// [LensPart.body] (the veil, the shades and the shadow), then [LensPart.glass] (the backdrop warp)
/// under them, and [LensPart.shine] (the rim light) over them, so an icon or a badge
/// under the glass is lit by it like the page; the options' selected ink is bent by its own warp
/// ([LensContentWarp]) and never washed. Off for solid glass, more contrast and reduced transparency, where owners keep their rest
/// paint.
class GlassLens extends StatelessWidget {
  const GlassLens({
    super.key,
    required this.kind,
    required this.rect,
    required this.radius,
    required this.lens,
    this.optics = LensOptics.pill,
    this.part = LensPart.whole,
  });

  /// A lens over the whole of its parent: a thumb's own box.
  static Widget fill({
    Key? key,
    required LensKind kind,
    required double radius,
    required double lens,
  }) => LayoutBuilder(
    key: key,
    builder: (context, box) => GlassLens(
      kind: kind,
      rect: Offset.zero & box.biggest,
      radius: radius,
      lens: lens,
    ),
  );

  /// A pill (segmented control, tab bar), a slider thumb or a switch thumb: its bend and material.
  final LensKind kind;
  final Rect rect;
  final double radius;

  /// How much of the lens shows, 0 … 1.
  final double lens;

  /// How a pill bends ([LensOptics.pill]). Thumbs ignore it.
  final LensOptics optics;

  /// Which of the lens this draws: all of it, or the body or the glass under content, or the shine
  /// over it.
  final LensPart part;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(EnumProperty<LensKind>('kind', kind))
      ..add(DiagnosticsProperty<Rect>('rect', rect))
      ..add(DoubleProperty('radius', radius))
      ..add(DoubleProperty('lens', lens))
      ..add(
        DiagnosticsProperty<LensOptics>(
          'optics',
          optics,
          defaultValue: LensOptics.pill,
        ),
      )
      ..add(EnumProperty<LensPart>('part', part, defaultValue: LensPart.whole));
  }

  /// Whether lenses under [context] are liquid: a pill lifts out bigger and lenses bend. False for
  /// transparent glass (a plain clear lens) and solid (none).
  static bool liquidOf(BuildContext context) =>
      glassStyleOf(context) == GlassStyle.liquid;

  /// Whether lenses under [context] bend what is behind them: liquid, with the theme's refraction
  /// on, on Impeller.
  static bool bendsOf(BuildContext context) =>
      liquidOf(context) &&
      ThemeProvider.of(context).config.glassRefraction &&
      GlassRefraction.supported;

  /// Whether a lens can show under [context]'s theme and platform settings.
  static bool enabledOf(BuildContext context) =>
      glassStyleOf(context) != GlassStyle.solid;

  @override
  Widget build(BuildContext context) {
    final t = lens.isFinite ? lens.clamp(0.0, 1.0) : 0.0;
    if (t <= 0.001 || rect.width <= 0 || rect.height <= 0) {
      return const SizedBox.shrink();
    }
    if (!enabledOf(context)) return const SizedBox.shrink();
    final dark = ThemeProvider.of(context).brightness == Brightness.dark;
    final r = math.min(radius, math.min(rect.width, rect.height) / 2);
    final outline = superellipsePath(Offset.zero & rect.size, [r, r, r, r]);
    final material = lensMaterial(kind: kind, lens: t, dark: dark);
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned.fromRect(
          rect: rect,
          child: IgnorePointer(
            child: Stack(
              clipBehavior: Clip.none,
              fit: StackFit.expand,
              children: [
                // The bend is the liquid effect; transparent lenses are plain clear glass.
                if ((part == LensPart.whole || part == LensPart.glass) &&
                    bendsOf(context))
                  ClipPath(
                    clipper: _PathClip(outline),
                    child: GlassRefraction(
                      path: GlassPath(
                        [
                          GlassShape(
                            x: 0,
                            y: 0,
                            width: rect.width,
                            height: rect.height,
                            radius: r,
                          ),
                        ],
                        Offset.zero & rect.size,
                        outline,
                      ),
                      spacing: 0,
                      // Lenses stay sharp and untinted, as iOS's: whatever they cross reads
                      // through them.
                      blur: 0,
                      colour: GlassRefraction.identityColour,
                      strength: t,
                      lens: kind,
                      optics: optics,
                    ),
                  ),
                CustomPaint(
                  painter: _LensPainter(
                    outline: outline,
                    radius: r,
                    material: material,
                    part: part,
                    flat: liquidOf(context) && !bendsOf(context),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// A part of a [GlassLens] (the web kit's `.lab-lens-body` and `.lab-lens[data-lens-split]`).
enum LensPart {
  /// The whole lens: a thumb's, over its track.
  whole,

  /// The veil, the shade and the shadow.
  body,

  /// The backdrop warp, over the body.
  glass,

  /// The rim light, over the content.
  shine,
}

class _PathClip extends CustomClipper<Path> {
  _PathClip(this.path);
  final Path path;

  @override
  Path getClip(Size size) => path;

  @override
  bool shouldReclip(_PathClip old) => old.path != path;
}

/// The lens's material over the backdrop (the web kit's `.lab-lens` background and box shadows):
/// the shadow outside, the veil and the shade inside, the rim light by side and a thumb's dark
/// top and bottom lines.
class _LensPainter extends CustomPainter {
  _LensPainter({
    required this.outline,
    required this.radius,
    required this.material,
    required this.part,
    this.flat = false,
  });
  final Path outline;
  final LensPart part;

  /// Liquid glass that can't bend what is behind it (no Impeller): the rim's depth is painted as
  /// light instead (the web kit's `.lab-lens[data-lens-flat]`).
  final bool flat;

  /// The corner radius [outline] was drawn with, for the cached bands along it.
  final double radius;
  final LensMaterial material;

  static const _black = Color(0xFF000000);
  static const _white = Color(0xFFFFFFFF);

  /// The rim's brightest band: its outermost third of a px.
  static const _edge = 0.34;

  @override
  void paint(Canvas canvas, Size size) {
    final m = material;
    final bounds = Offset.zero & size;
    // `inset dx dy`: what of the outline the outline moved by (dx, dy) leaves uncovered. Drawn
    // under the clip to [outline], so it is everything but the moved outline: a dragged pill
    // changes size on every frame, and a boolean path operation per band (Path.combine) cost
    // half of each frame on the web.
    Path band(Offset by) => Path()
      ..fillType = PathFillType.evenOdd
      ..addRect(bounds.inflate(30))
      ..addPath(outline, by);
    void fill(Path path, Color colour, double alpha) {
      if (alpha <= 0.001) return;
      canvas.drawPath(path, Paint()..color = colour.withValues(alpha: alpha));
    }

    final body = part == LensPart.whole || part == LensPart.body;
    final light = part == LensPart.whole || part == LensPart.shine;
    // `0 6px 11px` black, only outside the lens (a CSS box shadow never shows through it).
    if (body && m.shadow > 0.001) {
      canvas.save();
      canvas.clipPath(
        Path()
          ..fillType = PathFillType.evenOdd
          ..addRect(bounds.inflate(lensShadowDy + lensShadowBlur * 2))
          ..addPath(outline, Offset.zero),
      );
      canvas.drawPath(
        outline.shift(const Offset(0, lensShadowDy)),
        Paint()
          ..color = _black.withValues(alpha: m.shadow)
          ..maskFilter = const MaskFilter.blur(
            BlurStyle.normal,
            lensShadowBlur / 2,
          ),
      );
      canvas.restore();
    }
    // The thumb's dark line just outside its top edge (`0 -0.5px`).
    if (body && m.line.outer > 0.001) {
      canvas.save();
      canvas.clipPath(
        Path()
          ..fillType = PathFillType.evenOdd
          ..addRect(bounds.inflate(2))
          ..addPath(outline, Offset.zero),
      );
      fill(outline.shift(const Offset(0, -0.5)), _black, m.line.outer);
      canvas.restore();
    }

    canvas.save();
    canvas.clipPath(outline);
    if (body) fill(Path()..addRect(bounds), _white, m.veil);
    if (body && (m.shade.top > 0.001 || m.shade.middle > 0.001)) {
      canvas.drawRect(
        bounds,
        Paint()
          ..shader = ui.Gradient.linear(
            Offset.zero,
            Offset(0, size.height / 2),
            [
              _black.withValues(alpha: m.shade.top),
              _black.withValues(alpha: m.shade.middle),
            ],
          ),
      );
    }
    // White (rim glow) or black (band shade) over the outline's outer [spread] px, fading over
    // [blur] px more (`inset 0 0 blur spread`).
    void inset(double spread, double blur, Color colour, double alpha) {
      if (alpha <= 0.001) return;
      canvas.drawPath(
        Path()
          ..fillType = PathFillType.evenOdd
          ..addRect(bounds.inflate(30))
          ..addRRect(
            RRect.fromRectAndRadius(
              bounds.deflate(spread),
              Radius.circular(math.max(0, radius - spread)),
            ),
          ),
        Paint()
          ..color = colour.withValues(alpha: alpha.clamp(0.0, 1.0))
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, blur / 2),
      );
    }

    // The pill's rim band a little darker than the page it shows, under its content.
    if (body) inset(6, 1.5, _black, m.bandShade);
    // The rim (CSS paints the last inset shadow first): 1 px bands, then the outermost third,
    // then a thumb's dark lines inside its bottom and top edges.
    if (!light) {
      canvas.restore();
      return;
    }
    // A selection pill's shine is lit from the top left ([lensRimLight]): drawn in a layer, then
    // kept by direction.
    final directional = part == LensPart.shine;
    if (directional) canvas.saveLayer(bounds, Paint());
    void rim(Offset by, Color colour, double alpha) {
      if (alpha > 0.001) fill(band(by), colour, alpha);
    }

    rim(const Offset(-1, 0), _white, m.band.side);
    rim(const Offset(1, 0), _white, m.band.side);
    rim(const Offset(0, -1), _white, m.band.bottom);
    rim(const Offset(0, 1), _white, m.band.top);
    rim(const Offset(-_edge, 0), _white, m.edge.side);
    rim(const Offset(_edge, 0), _white, m.edge.side);
    rim(const Offset(0, -_edge), _white, m.edge.bottom);
    rim(const Offset(0, _edge), _white, m.edge.top);
    rim(const Offset(0, -1), _black, m.line.bottom);
    rim(const Offset(0, 1), _black, m.line.inner);
    // The pill's lit rim (`inset 0 0 2px <rimGlowWidth>px`).
    inset(m.rimGlowWidth, 2, _white, m.rimGlow);
    if (flat) {
      // A crisp 0.5 px edge and soft inner bands, brightest along the top (`inset 0 4px 7px -3px`
      // and its siblings), scaled by the rim's own strength.
      for (final by in const [
        Offset(0.5, 0),
        Offset(-0.5, 0),
        Offset(0, 0.5),
        Offset(0, -0.5),
      ]) {
        rim(by, _white, (1.4 * m.edge.side).clamp(0.0, 1.0));
      }
      void glow(Offset by, double alpha) {
        if (alpha <= 0.001) return;
        canvas.drawPath(
          band(by),
          Paint()
            ..color = _white.withValues(alpha: alpha.clamp(0.0, 1.0))
            ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2.5),
        );
      }

      glow(const Offset(0, 1.5), 1.6 * m.edge.top);
      glow(const Offset(0, -1.5), 1.1 * m.edge.bottom);
      glow(const Offset(1.5, 0), 1.1 * m.edge.side);
      glow(const Offset(-1.5, 0), 1.1 * m.edge.side);
    }
    if (directional) {
      _keepByDirection(canvas, size);
      canvas.restore();
    }
    canvas.restore();
  }

  /// Keeps the layer under it at [lensRimLight] of the rim's normal: each end by its angle about
  /// its own centre ([radius] in from the side), the straight top and bottom by theirs (lens.css's
  /// mask on `.lab-lens-shine`).
  void _keepByDirection(Canvas canvas, Size size) {
    final r = math.min(radius, math.min(size.width, size.height) / 2);
    final mid = size.height / 2;
    const steps = 48;
    final colours = [
      for (var i = 0; i <= steps; i++)
        _black.withValues(alpha: lensRimLight(360.0 * i / steps + 90)),
    ];
    final stops = [for (var i = 0; i <= steps; i++) i / steps];
    Paint sweep(Offset centre) => Paint()
      ..blendMode = BlendMode.dstIn
      ..shader = ui.Gradient.sweep(centre, colours, stops);
    canvas.drawRect(Rect.fromLTRB(0, 0, r, size.height), sweep(Offset(r, mid)));
    canvas.drawRect(
      Rect.fromLTRB(size.width - r, 0, size.width, size.height),
      sweep(Offset(size.width - r, mid)),
    );
    canvas.drawRect(
      Rect.fromLTRB(r, 0, size.width - r, size.height),
      Paint()
        ..blendMode = BlendMode.dstIn
        ..color = _black.withValues(alpha: lensRimLight(0)),
    );
  }

  @override
  bool shouldRepaint(_LensPainter old) =>
      old.outline != outline ||
      old.material != material ||
      old.part != part ||
      old.flat != flat;
}

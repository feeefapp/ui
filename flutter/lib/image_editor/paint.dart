/// Paints an edit document on a canvas: the same code for the screen and for the exported picture.
/// Twin `paint.ts`.
library;

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import 'color.dart';
import 'document.dart';
import 'geometry.dart';
import 'text_layout.dart';

/// Measures words in the editor's fonts and remembers the result.
class TextMeasurer {
  TextMeasurer([this.fonts = kitFonts]);
  final List<EditorFont> fonts;
  Expando<TextLayout> _layouts = Expando();
  Expando<List<TextPainter>> _painters = Expando();

  /// Forgets everything: a font arrived.
  void clear() {
    _layouts = Expando();
    _painters = Expando();
  }

  TextStyle style(TextLayer layer) {
    final font = fonts.firstWhere(
      (f) => f.id == layer.font,
      orElse: () => fonts.first,
    );
    return TextStyle(
      inherit: false,
      fontFamily: font.family,
      fontFamilyFallback: [kitFonts.first.family],
      fontSize: layer.size,
      fontWeight: FontWeight.values[(layer.weight / 100).round() - 1],
      fontVariations: [
        if (font.variable) FontVariation.weight(layer.weight.toDouble()),
      ],
      color: editColor(layer.color),
      textBaseline: TextBaseline.alphabetic,
    );
  }

  TextPainter _paint(String text, TextStyle style, bool rtl) => TextPainter(
    text: TextSpan(text: text, style: style),
    textDirection: rtl ? TextDirection.rtl : TextDirection.ltr,
    maxLines: 1,
  )..layout();

  TextLayout layout(TextLayer layer) => _layouts[layer] ??= () {
    final style = this.style(layer);
    return layoutText(layer, (line) {
      final painter = _paint(line, style, false);
      final width = painter.width;
      painter.dispose();
      return width;
    });
  }();

  /// The lines ready to paint; with an outline, each one's outline comes right before it.
  List<TextPainter> lines(TextLayer layer) => _painters[layer] ??= () {
    final style = this.style(layer), layout = this.layout(layer);
    final outline = TextStyle(
      inherit: false,
      fontFamily: style.fontFamily,
      fontFamilyFallback: style.fontFamilyFallback,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      fontVariations: style.fontVariations,
      textBaseline: style.textBaseline,
      foreground: Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = layer.size * 0.18
        ..strokeJoin = StrokeJoin.round
        ..color = editColor(layer.accent),
    );
    return [
      for (final line in layout.lines) ...[
        if (layer.style == EditTextStyle.outline)
          _paint(line.text, outline, layout.rtl),
        _paint(line.text, style, layout.rtl),
      ],
    ];
  }();

  Size words(EditLayer layer) => switch (layer) {
    TextLayer() => layout(layer).size,
    EmojiLayer() => emojiBox(layer),
    _ => Size.zero,
  };
  Rect box(EditLayer layer) => layerBox(layer, words);
}

Path _burstPath(double side) {
  final outer = side / 2;
  Offset at(int i) => Offset.fromDirection(
    i * math.pi / burstPoints - math.pi / 2,
    i.isOdd ? outer * burstInner : outer,
  );
  Offset mid(int i, double t) => Offset.lerp(at(i), at(i + 1), t)!;
  // Every point is rounded: the sides stop short of it and a curve goes around.
  final start = mid(0, 0.3);
  final path = Path()..moveTo(start.dx, start.dy);
  for (var i = 1; i <= burstPoints * 2; i++) {
    final a = mid(i - 1, 0.7), p = at(i), b = mid(i, 0.3);
    path
      ..lineTo(a.dx, a.dy)
      ..quadraticBezierTo(p.dx, p.dy, b.dx, b.dy);
  }
  return path..close();
}

Path _tagPath(Size box, double size, bool rtl) {
  final w = box.width / 2, h = box.height / 2, r = size * 0.22;
  final nose = math.min(box.height * 0.42, size * 0.9);
  final side = rtl ? -1.0 : 1.0;
  final corner = Radius.circular(r);
  return Path()
    ..fillType = PathFillType.evenOdd
    ..moveTo(-w * side, 0)
    ..lineTo((-w + nose) * side, -h)
    ..lineTo((w - r) * side, -h)
    ..arcToPoint(Offset(w * side, -h + r), radius: corner, clockwise: !rtl)
    ..lineTo(w * side, h - r)
    ..arcToPoint(Offset((w - r) * side, h), radius: corner, clockwise: !rtl)
    ..lineTo((-w + nose) * side, h)
    ..close()
    // The string's hole.
    ..addOval(
      Rect.fromCircle(
        center: Offset((-w + nose) * side, 0),
        radius: size * 0.13,
      ),
    );
}

void _paintText(Canvas canvas, TextLayer layer, TextMeasurer text) {
  final layout = text.layout(layer);
  final size = layer.size, box = layout.size, rtl = layout.rtl;
  final accent = editColor(layer.accent);
  final back = Paint()..color = accent;
  switch (layer.style) {
    case EditTextStyle.label || EditTextStyle.soft:
      if (layer.style == EditTextStyle.soft) {
        back.color = accent.withValues(alpha: accent.a * 0.55);
      }
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(
            center: Offset.zero,
            width: box.width,
            height: box.height,
          ),
          Radius.circular(size * 0.28),
        ),
        back,
      );
    case EditTextStyle.circle:
      canvas.drawCircle(Offset.zero, box.width / 2, back);
    case EditTextStyle.burst:
      canvas.drawPath(_burstPath(box.width), back);
    case EditTextStyle.tag:
      canvas.drawPath(_tagPath(box, size, rtl), back);
    case EditTextStyle.plain || EditTextStyle.outline:
  }
  // A tag's words sit past its hole.
  final shift = layer.style == EditTextStyle.tag
      ? size * 0.35 * (rtl ? -1 : 1)
      : 0.0;
  final toEnd = layer.align == EditTextAlign.center
      ? 0.5
      : (layer.align == EditTextAlign.end) != rtl
      ? 1.0
      : 0.0;
  final painters = text.lines(layer);
  final each = layer.style == EditTextStyle.outline ? 2 : 1;
  for (final (i, painter) in painters.indexed) {
    final line = i ~/ each;
    final width = layout.lines[line].width, words = layout.words;
    final baseline =
        -words.height / 2 + layout.lineHeight * line + size * baselineFactor;
    painter.paint(
      canvas,
      Offset(
        -words.width / 2 + (words.width - width) * toEnd + shift,
        baseline -
            painter.computeDistanceToActualBaseline(TextBaseline.alphabetic),
      ),
    );
  }
}

void _paintEmoji(Canvas canvas, EmojiLayer layer) {
  final painter = TextPainter(
    text: TextSpan(
      text: layer.text,
      style: TextStyle(
        inherit: false,
        fontSize: layer.size,
        color: const Color(0xff000000),
        fontFamilyFallback: const [
          'Apple Color Emoji',
          'Segoe UI Emoji',
          'Noto Color Emoji',
        ],
        textBaseline: TextBaseline.alphabetic,
      ),
    ),
    textDirection: TextDirection.ltr,
  )..layout();
  painter.paint(
    canvas,
    Offset(
      -painter.width / 2,
      layer.size * 0.35 -
          painter.computeDistanceToActualBaseline(TextBaseline.alphabetic),
    ),
  );
  painter.dispose();
}

void _paintImage(Canvas canvas, ImageLayer layer, ui.Image? image) {
  final rect = Rect.fromCenter(
    center: Offset.zero,
    width: layer.width,
    height: layer.height,
  );
  final shape = RRect.fromRectAndRadius(
    rect,
    Radius.circular(layer.radius * rect.shortestSide),
  );
  if (image == null) {
    canvas.drawRRect(shape, Paint()..color = const Color(0x4d808080));
    return;
  }
  canvas.save();
  if (layer.radius > 0) canvas.clipRRect(shape);
  _drawWhole(canvas, image, rect);
  canvas.restore();
}

void _drawWhole(Canvas canvas, ui.Image image, Rect to) => canvas.drawImageRect(
  image,
  Rect.fromLTWH(0, 0, image.width.toDouble(), image.height.toDouble()),
  to,
  Paint()
    ..filterQuality = FilterQuality.medium
    ..isAntiAlias = true,
);

void _paintShape(Canvas canvas, ShapeLayer layer) {
  final ShapeLayer(:width, :height, :stroke) = layer;
  final rect = Rect.fromCenter(
    center: Offset.zero,
    width: width,
    height: height,
  );
  final path = Path();
  switch (layer.kind) {
    case ShapeKind.rect:
      path.addRRect(
        RRect.fromRectAndRadius(
          rect,
          Radius.circular(math.min(stroke * 1.5, rect.shortestSide / 2)),
        ),
      );
    case ShapeKind.ellipse:
      path.addOval(rect);
    case ShapeKind.arrow || ShapeKind.line:
      final control = bendPoint(layer).dy * 2;
      path
        ..moveTo(-width / 2, 0)
        ..quadraticBezierTo(0, control, width / 2, 0);
      if (layer.kind == ShapeKind.arrow) {
        final head = math.min(stroke * 3.6, width * 0.5);
        final tangent = math.atan2(-control, width / 2);
        for (final side in const [1, -1]) {
          final a = Offset.fromDirection(
            tangent + math.pi + side * math.pi / 5,
            head,
          );
          path
            ..moveTo(width / 2 + a.dx, a.dy)
            ..lineTo(width / 2, 0);
        }
      }
  }
  final paint = Paint()
    ..color = editColor(layer.color)
    ..strokeWidth = stroke
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round;
  if (layer.filled) canvas.drawPath(path, paint);
  canvas.drawPath(path, paint..style = PaintingStyle.stroke);
}

/// One stroke, smoothed through the middles of its points.
Path _strokePath(List<double> points) {
  final path = Path()..moveTo(points[0], points[1]);
  for (var i = 2; i + 3 < points.length; i += 2) {
    path.quadraticBezierTo(
      points[i],
      points[i + 1],
      (points[i] + points[i + 2]) / 2,
      (points[i + 1] + points[i + 3]) / 2,
    );
  }
  // A tap leaves a dot.
  final n = points.length;
  return path..lineTo(points[n - 2] + (n == 2 ? 0.01 : 0), points[n - 1]);
}

void paintStroke(Canvas canvas, EditStroke stroke) {
  if (stroke.points.length < 2) return;
  final path = _strokePath(stroke.points);
  final color = editColor(stroke.color);
  final paint = Paint()
    ..style = PaintingStyle.stroke
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round
    ..strokeWidth = stroke.width
    ..color = color;
  switch (stroke.brush) {
    case Brush.pen:
      canvas.drawPath(path, paint);
    case Brush.marker:
      canvas.drawPath(
        path,
        paint..color = color.withValues(alpha: color.a * 0.5),
      );
    case Brush.eraser:
      canvas.drawPath(
        path,
        paint
          ..color = const Color(0xff000000)
          ..blendMode = BlendMode.dstOut,
      );
    case Brush.neon:
      final glow = Paint.from(paint)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, stroke.width);
      canvas
        ..drawPath(path, glow)
        ..drawPath(path, glow)
        ..drawPath(path, paint)
        ..drawPath(
          path,
          paint
            ..color = const Color(0xffffffff)
            ..strokeWidth = stroke.width * 0.45,
        );
  }
}

/// Paints [doc]. [view] goes from the kept picture to the canvas; [photo] already has its colours;
/// [image] gives an image layer's picture once it is loaded. Without [clip] the photo beyond the
/// crop is seen too; [behind] paints where the picture is see-through.
void paintDocument(
  Canvas canvas, {
  required EditDocument doc,
  required Affine view,
  required ui.Image photo,
  required ui.Image? Function(String source) image,
  required TextMeasurer text,
  bool clip = true,
  void Function(Canvas canvas, Rect kept)? behind,
}) {
  final kept = Rect.fromLTWH(0, 0, doc.frame.crop.width, doc.frame.crop.height);
  canvas
    ..save()
    ..transform(view.storage);
  if (clip) canvas.clipRect(kept);
  if (doc.background case final color?) {
    canvas.drawRect(kept, Paint()..color = editColor(color));
  } else {
    behind?.call(canvas, kept);
  }
  final vignette = doc.adjust[Adjustment.vignette] ?? 0;
  if (vignette > 0) canvas.saveLayer(null, Paint());
  canvas
    ..save()
    ..transform(frameMatrix(doc.frame).storage);
  _drawWhole(
    canvas,
    photo,
    Rect.fromCenter(
      center: Offset.zero,
      width: doc.photo.width,
      height: doc.photo.height,
    ),
  );
  canvas.restore();
  if (vignette > 0) {
    canvas
      ..drawRect(
        kept,
        Paint()
          ..blendMode = BlendMode.srcATop
          ..shader = ui.Gradient.radial(
            kept.center,
            kept.size.bottomRight(Offset.zero).distance / 2,
            [
              for (final alpha in const [0, 0.22, 0.8])
                Color.fromRGBO(0, 0, 0, alpha * vignette),
            ],
            const [0.4, 0.7, 1],
          ),
      )
      ..restore();
  }
  for (final layer in doc.layers) {
    if (layer.hidden || layer.opacity <= 0) continue;
    canvas
      ..save()
      ..transform(place(layer, doc.frame).matrix.storage);
    final erased =
        layer is DrawingLayer &&
        layer.strokes.any((stroke) => stroke.brush == Brush.eraser);
    // Overlapping things take one opacity together.
    final grouped = erased || layer.opacity < 1;
    if (grouped) {
      canvas.saveLayer(
        null,
        Paint()..color = Color.fromRGBO(0, 0, 0, layer.opacity),
      );
    }
    switch (layer) {
      case TextLayer():
        _paintText(canvas, layer, text);
      case EmojiLayer():
        _paintEmoji(canvas, layer);
      case ImageLayer():
        _paintImage(canvas, layer, image(layer.source));
      case ShapeLayer():
        _paintShape(canvas, layer);
      case DrawingLayer():
        for (final stroke in layer.strokes) {
          paintStroke(canvas, stroke);
        }
    }
    if (grouped) canvas.restore();
    canvas.restore();
  }
  canvas.restore();
}

/// A text layer on its own, at its size.
class LayerPreview extends StatelessWidget {
  const LayerPreview({super.key, required this.layer, required this.text});
  final TextLayer layer;
  final TextMeasurer text;
  @override
  Widget build(BuildContext context) =>
      CustomPaint(size: text.words(layer), painter: _LayerPainter(layer, text));
}

class _LayerPainter extends CustomPainter {
  const _LayerPainter(this.layer, this.text);
  final TextLayer layer;
  final TextMeasurer text;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.translate(size.width / 2, size.height / 2);
    _paintText(canvas, layer, text);
  }

  @override
  bool shouldRepaint(_LayerPainter old) => true;
}

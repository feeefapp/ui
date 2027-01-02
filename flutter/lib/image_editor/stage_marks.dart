/// What the stage paints around the picture: see-through squares, the crop frame and the grips.
library;

import 'dart:math' as math;

import 'package:flutter/painting.dart';

import 'handles.dart';

const _white = Color(0xffffffff);

/// Squares of [side] where the picture is see-through.
void paintChecker(Canvas canvas, Rect kept, double side) {
  canvas.drawRect(kept, Paint()..color = _white);
  final squares = Path();
  for (var row = 0; row * side < kept.height; row++) {
    for (var x = row.isOdd ? side : 0.0; x < kept.width; x += side * 2) {
      squares.addRect(Rect.fromLTWH(x, row * side, side, side));
    }
  }
  canvas
    ..save()
    ..clipRect(kept)
    ..drawPath(squares, Paint()..color = const Color(0xffe3e5e1))
    ..restore();
}

Paint _line(double width, Color color) => Paint()
  ..style = PaintingStyle.stroke
  ..strokeWidth = width
  ..strokeCap = StrokeCap.round
  ..strokeJoin = StrokeJoin.round
  ..color = color;

/// The crop: what is left out fades into [ground].
void paintCropFrame(
  Canvas canvas,
  Size size,
  Rect box,
  Color ground, {
  required bool thirds,
}) {
  canvas.drawPath(
    Path()
      ..fillType = PathFillType.evenOdd
      ..addRect(Offset.zero & size)
      ..addRect(box),
    Paint()..color = ground.withValues(alpha: 0.72),
  );
  if (thirds) {
    final line = _line(1, _white.withValues(alpha: 0.6));
    for (final t in const [1 / 3, 2 / 3]) {
      final x = box.left + box.width * t, y = box.top + box.height * t;
      canvas
        ..drawLine(Offset(x, box.top), Offset(x, box.bottom), line)
        ..drawLine(Offset(box.left, y), Offset(box.right, y), line);
    }
  }
  final arm = math.min(22.0, box.shortestSide / 3);
  final corners = Path();
  for (final (p, sx, sy) in [
    (box.topLeft, 1, 1),
    (box.topRight, -1, 1),
    (box.bottomRight, -1, -1),
    (box.bottomLeft, 1, -1),
  ]) {
    corners
      ..moveTo(p.dx + arm * sx, p.dy)
      ..lineTo(p.dx, p.dy)
      ..lineTo(p.dx, p.dy + arm * sy);
  }
  // Dark under white, so the frame is seen on any photo.
  const dark = Color(0x47000000);
  canvas
    ..drawRect(box, _line(3.5, dark))
    ..drawRect(box, _line(1.5, _white))
    ..drawPath(corners, _line(6, dark))
    ..drawPath(corners, _line(4, _white));
}

/// The selected layer's outline and grips, and the guides of the picture's middle.
void paintSelection(
  Canvas canvas,
  Grips grips,
  Rect kept, {
  required Color primary,
  required Color edge,
  required bool locked,
  required bool guideX,
  required bool guideY,
}) {
  final guide = _line(1.5, primary);
  if (guideX) canvas.drawLine(kept.topCenter, kept.bottomCenter, guide);
  if (guideY) canvas.drawLine(kept.centerLeft, kept.centerRight, guide);
  if (grips.outline.isNotEmpty) {
    final outline = Path()..addPolygon(grips.outline, true);
    canvas
      ..drawPath(outline, _line(3.5, _white.withValues(alpha: 0.7)))
      ..drawPath(outline, _line(1.5, edge));
  }
  if (locked) return;
  for (final (grip, p) in grips.points) {
    final small = grip == Grip.bend || grip == Grip.w || grip == Grip.e;
    canvas
      ..drawCircle(
        p,
        small ? 5 : 7,
        Paint()..color = grip == Grip.bend ? primary : _white,
      )
      ..drawCircle(p, small ? 5 : 7, _line(2, edge));
  }
}

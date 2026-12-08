import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:path_parsing/path_parsing.dart';

export 'f7.g.dart';

/// A Framework7 icon's data (MIT, iOS-style, SF Symbols names): its name and one filled outline
/// in a 56 × 56 view box. The web kit draws the same data (`F7Search`, …).
@immutable
class F7IconData {
  const F7IconData(this.name, this.d, {this.evenOdd = false});
  final String name;

  /// SVG path data (absolute M, L, C, Z).
  final String d;

  /// Fills with the even-odd rule instead of non-zero.
  final bool evenOdd;

  static final _paths = <String, Path>{};

  /// The outline in its 56 × 56 view box (cached).
  Path get path => _paths.putIfAbsent(name, () {
    final path = Path()
      ..fillType = evenOdd ? PathFillType.evenOdd : PathFillType.nonZero;
    writeSvgPathDataToPath(d, _PathProxy(path));
    return path;
  });

  @override
  bool operator ==(Object other) => other is F7IconData && other.name == name;

  @override
  int get hashCode => name.hashCode;
}

class _PathProxy extends PathProxy {
  _PathProxy(this.path);
  final Path path;
  @override
  void close() => path.close();
  @override
  void cubicTo(
    double x1,
    double y1,
    double x2,
    double y2,
    double x3,
    double y3,
  ) => path.cubicTo(x1, y1, x2, y2, x3, y3);
  @override
  void lineTo(double x, double y) => path.lineTo(x, y);
  @override
  void moveTo(double x, double y) => path.moveTo(x, y);
}

/// Draws a Framework7 icon like the web kit's `F7*` components: the 56 × 56 view box scaled to
/// [size], filled in the current icon colour. Size and colour come from [IconTheme] unless given
/// (24 by default). Decorative unless [semanticLabel].
class F7Icon extends StatelessWidget {
  const F7Icon(
    this.data, {
    super.key,
    this.size,
    this.color,
    this.semanticLabel,
  });

  final F7IconData data;
  final double? size;
  final Color? color;
  final String? semanticLabel;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('data', data.name))
      ..add(
        DoubleProperty('size', size, ifNull: 'icon theme', defaultValue: null),
      )
      ..add(ColorProperty('color', color, defaultValue: null))
      ..add(StringProperty('semanticLabel', semanticLabel, defaultValue: null));
  }

  @override
  Widget build(BuildContext context) {
    final theme = IconTheme.of(context);
    final side = size ?? theme.size ?? 24;
    final ink = color ?? theme.color ?? const Color(0xFF000000);
    final icon = SizedBox.square(
      dimension: side,
      child: CustomPaint(painter: _F7Painter(data, ink)),
    );
    return semanticLabel == null
        ? ExcludeSemantics(child: icon)
        : Semantics(label: semanticLabel, image: true, child: icon);
  }
}

class _F7Painter extends CustomPainter {
  _F7Painter(this.data, this.color);
  final F7IconData data;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..save()
      ..scale(size.width / 56, size.height / 56)
      ..drawPath(data.path, Paint()..color = color)
      ..restore();
  }

  @override
  bool shouldRepaint(_F7Painter old) => old.data != data || old.color != color;
}

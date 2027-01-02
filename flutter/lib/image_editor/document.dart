/// The edit document: everything done to a picture, as plain JSON. The picture itself is never
/// touched, so a saved document opens again with every layer still movable. React and Flutter read
/// and write the same one (`src/image-editor/document.ts`); docs/engineering/image-editor.md has
/// the format.
///
/// Lengths and positions are in the photo's own pixels with the origin at its centre, angles in
/// degrees clockwise.
library;

import 'dart:convert';

import 'package:flutter/foundation.dart';

const editVersion = 1;

/// What is kept of the turned photo: its centre (from the photo's centre) and its size.
@immutable
class EditCrop {
  const EditCrop(this.x, this.y, this.width, this.height);
  final double x, y, width, height;

  Map<String, Object> toJson() => {
    'x': _n(x),
    'y': _n(y),
    'width': _n(width),
    'height': _n(height),
  };
}

/// The part of the photo that is kept, and how it is turned.
@immutable
class EditFrame {
  const EditFrame({
    this.turns = 0,
    this.flip = false,
    this.angle = 0,
    required this.crop,
    this.ratio,
    this.pad = false,
  });

  /// Quarter turns clockwise, 0 to 3.
  final int turns;

  /// Mirrored left to right, before it is turned.
  final bool flip;

  /// Straightening, -45 to 45.
  final double angle;
  final EditCrop crop;

  /// The shape the crop is held to (width / height), or null when free.
  final double? ratio;

  /// The whole photo stays and the crop may be larger than it: the background shows around it.
  final bool pad;

  EditFrame copyWith({
    int? turns,
    bool? flip,
    double? angle,
    EditCrop? crop,
    double? Function()? ratio,
    bool? pad,
  }) => EditFrame(
    turns: turns ?? this.turns,
    flip: flip ?? this.flip,
    angle: angle ?? this.angle,
    crop: crop ?? this.crop,
    ratio: ratio == null ? this.ratio : ratio(),
    pad: pad ?? this.pad,
  );

  Map<String, Object?> toJson() => {
    'turns': turns,
    'flip': flip,
    'angle': _n(angle),
    'crop': crop.toJson(),
    'ratio': ratio == null ? null : _n(ratio!),
    'pad': pad,
  };
}

/// Colour settings, each -1 to 1 with 0 as the photo is (fade, sharpness and vignette only go up).
enum Adjustment {
  brightness,
  contrast,
  saturation,
  warmth,
  shadows,
  highlights,
  sharpness,
  fade,
  vignette;

  /// It only goes up from 0.
  bool get oneWay => this == sharpness || this == fade || this == vignette;
}

typedef Adjust = Map<Adjustment, double>;
typedef EditFilter = ({String id, double strength});
typedef EditPhoto = ({String source, double width, double height});

/// Something on top of the photo.
@immutable
sealed class EditLayer {
  const EditLayer({
    required this.id,
    this.x = 0,
    this.y = 0,
    this.rotation = 0,
    this.scale = 1,
    this.opacity = 1,
    this.hidden = false,
    this.locked = false,
  });
  final String id;

  /// Where its centre is.
  final double x, y;
  final double rotation, scale, opacity;
  final bool hidden, locked;

  /// The same layer with another place or state.
  EditLayer put({
    String? id,
    double? x,
    double? y,
    double? rotation,
    double? scale,
    double? opacity,
    bool? hidden,
    bool? locked,
  });

  Map<String, Object?> toJson();

  Map<String, Object?> _base(String type) => {
    'id': id,
    'x': _n(x),
    'y': _n(y),
    'rotation': _n(rotation),
    'scale': _n(scale),
    'opacity': _n(opacity),
    if (hidden) 'hidden': true,
    if (locked) 'locked': true,
    'type': type,
  };
}

/// How words are set: bare, on a filled or see-through label, outlined, or on a price badge.
enum EditTextStyle { plain, label, soft, outline, burst, tag, circle }

enum EditTextAlign { start, center, end }

class TextLayer extends EditLayer {
  const TextLayer({
    required super.id,
    super.x,
    super.y,
    super.rotation,
    super.scale,
    super.opacity,
    super.hidden,
    super.locked,
    required this.text,
    required this.size,
    this.font = 'plex',
    this.weight = 700,
    this.color = '#ffffff',
    this.accent = '#17261b',
    this.style = EditTextStyle.plain,
    this.align = EditTextAlign.center,
    this.width,
  });
  final String text;

  /// Font size.
  final double size;

  /// Id of one of the editor's fonts.
  final String font;
  final int weight;
  final String color;

  /// The label, badge or outline behind the words.
  final String accent;
  final EditTextStyle style;
  final EditTextAlign align;

  /// Lines wrap at this width; null keeps them as typed.
  final double? width;

  TextLayer copyWith({
    String? text,
    double? size,
    String? font,
    int? weight,
    String? color,
    String? accent,
    EditTextStyle? style,
    EditTextAlign? align,
    double? width,
  }) => TextLayer(
    id: id,
    x: x,
    y: y,
    rotation: rotation,
    scale: scale,
    opacity: opacity,
    hidden: hidden,
    locked: locked,
    text: text ?? this.text,
    size: size ?? this.size,
    font: font ?? this.font,
    weight: weight ?? this.weight,
    color: color ?? this.color,
    accent: accent ?? this.accent,
    style: style ?? this.style,
    align: align ?? this.align,
    width: width ?? this.width,
  );

  @override
  TextLayer put({
    String? id,
    double? x,
    double? y,
    double? rotation,
    double? scale,
    double? opacity,
    bool? hidden,
    bool? locked,
  }) => TextLayer(
    id: id ?? this.id,
    x: x ?? this.x,
    y: y ?? this.y,
    rotation: rotation ?? this.rotation,
    scale: scale ?? this.scale,
    opacity: opacity ?? this.opacity,
    hidden: hidden ?? this.hidden,
    locked: locked ?? this.locked,
    text: text,
    size: size,
    font: font,
    weight: weight,
    color: color,
    accent: accent,
    style: style,
    align: align,
    width: width,
  );

  @override
  Map<String, Object?> toJson() => {
    ..._base('text'),
    'text': text,
    'size': _n(size),
    'font': font,
    'weight': weight,
    'color': color,
    'accent': accent,
    'style': style.name,
    'align': align.name,
    'width': width == null ? null : _n(width!),
  };
}

class EmojiLayer extends EditLayer {
  const EmojiLayer({
    required super.id,
    super.x,
    super.y,
    super.rotation,
    super.scale,
    super.opacity,
    super.hidden,
    super.locked,
    required this.text,
    required this.size,
  });
  final String text;
  final double size;

  @override
  EmojiLayer put({
    String? id,
    double? x,
    double? y,
    double? rotation,
    double? scale,
    double? opacity,
    bool? hidden,
    bool? locked,
  }) => EmojiLayer(
    id: id ?? this.id,
    x: x ?? this.x,
    y: y ?? this.y,
    rotation: rotation ?? this.rotation,
    scale: scale ?? this.scale,
    opacity: opacity ?? this.opacity,
    hidden: hidden ?? this.hidden,
    locked: locked ?? this.locked,
    text: text,
    size: size,
  );

  @override
  Map<String, Object?> toJson() => {
    ..._base('emoji'),
    'text': text,
    'size': _n(size),
  };
}

class ImageLayer extends EditLayer {
  const ImageLayer({
    required super.id,
    super.x,
    super.y,
    super.rotation,
    super.scale,
    super.opacity,
    super.hidden,
    super.locked,
    required this.source,
    required this.width,
    required this.height,
    this.radius = 0,
  });
  final String source;
  final double width, height;

  /// Corner radius, as a share of the shorter side (0 to 0.5).
  final double radius;

  ImageLayer copyWith({
    String? source,
    double? width,
    double? height,
    double? radius,
  }) => ImageLayer(
    id: id,
    x: x,
    y: y,
    rotation: rotation,
    scale: scale,
    opacity: opacity,
    hidden: hidden,
    locked: locked,
    source: source ?? this.source,
    width: width ?? this.width,
    height: height ?? this.height,
    radius: radius ?? this.radius,
  );

  @override
  ImageLayer put({
    String? id,
    double? x,
    double? y,
    double? rotation,
    double? scale,
    double? opacity,
    bool? hidden,
    bool? locked,
  }) => ImageLayer(
    id: id ?? this.id,
    x: x ?? this.x,
    y: y ?? this.y,
    rotation: rotation ?? this.rotation,
    scale: scale ?? this.scale,
    opacity: opacity ?? this.opacity,
    hidden: hidden ?? this.hidden,
    locked: locked ?? this.locked,
    source: source,
    width: width,
    height: height,
    radius: radius,
  );

  @override
  Map<String, Object?> toJson() => {
    ..._base('image'),
    'source': source,
    'width': _n(width),
    'height': _n(height),
    'radius': _n(radius),
  };
}

enum ShapeKind {
  arrow,
  line,
  rect,
  ellipse;

  /// An arrow or a line: it has two ends instead of a box.
  bool get isLine => this == arrow || this == line;
}

class ShapeLayer extends EditLayer {
  const ShapeLayer({
    required super.id,
    super.x,
    super.y,
    super.rotation,
    super.scale,
    super.opacity,
    super.hidden,
    super.locked,
    required this.kind,
    required this.width,
    this.height = 0,
    this.bend = 0,
    this.color = '#ffffff',
    required this.stroke,
    this.filled = false,
  });
  final ShapeKind kind;

  /// An arrow or a line runs along its width, toward +x; its height is 0.
  final double width, height;

  /// How far an arrow or line bows, as a share of its length.
  final double bend;
  final String color;
  final double stroke;
  final bool filled;

  ShapeLayer copyWith({
    double? width,
    double? height,
    double? bend,
    String? color,
    double? stroke,
    bool? filled,
  }) => ShapeLayer(
    id: id,
    x: x,
    y: y,
    rotation: rotation,
    scale: scale,
    opacity: opacity,
    hidden: hidden,
    locked: locked,
    kind: kind,
    width: width ?? this.width,
    height: height ?? this.height,
    bend: bend ?? this.bend,
    color: color ?? this.color,
    stroke: stroke ?? this.stroke,
    filled: filled ?? this.filled,
  );

  @override
  ShapeLayer put({
    String? id,
    double? x,
    double? y,
    double? rotation,
    double? scale,
    double? opacity,
    bool? hidden,
    bool? locked,
  }) => ShapeLayer(
    id: id ?? this.id,
    x: x ?? this.x,
    y: y ?? this.y,
    rotation: rotation ?? this.rotation,
    scale: scale ?? this.scale,
    opacity: opacity ?? this.opacity,
    hidden: hidden ?? this.hidden,
    locked: locked ?? this.locked,
    kind: kind,
    width: width,
    height: height,
    bend: bend,
    color: color,
    stroke: stroke,
    filled: filled,
  );

  @override
  Map<String, Object?> toJson() => {
    ..._base('shape'),
    'kind': kind.name,
    'width': _n(width),
    'height': _n(height),
    'bend': _n(bend),
    'color': color,
    'stroke': _n(stroke),
    'filled': filled,
  };
}

enum Brush { pen, marker, neon, eraser }

/// One movement of the finger. [points] is x, y, x, y… from the layer's centre.
@immutable
class EditStroke {
  const EditStroke({
    this.brush = Brush.pen,
    required this.color,
    required this.width,
    required this.points,
  });
  final Brush brush;
  final String color;
  final double width;
  final List<double> points;

  EditStroke withPoints(List<double> points) =>
      EditStroke(brush: brush, color: color, width: width, points: points);

  Map<String, Object> toJson() => {
    'brush': brush.name,
    'color': color,
    'width': _n(width),
    'points': [for (final p in points) _n(p)],
  };
}

class DrawingLayer extends EditLayer {
  const DrawingLayer({
    required super.id,
    super.x,
    super.y,
    super.rotation,
    super.scale,
    super.opacity,
    super.hidden,
    super.locked,
    required this.strokes,
  });
  final List<EditStroke> strokes;

  DrawingLayer withStrokes(List<EditStroke> strokes) => DrawingLayer(
    id: id,
    x: x,
    y: y,
    rotation: rotation,
    scale: scale,
    opacity: opacity,
    hidden: hidden,
    locked: locked,
    strokes: strokes,
  );

  @override
  DrawingLayer put({
    String? id,
    double? x,
    double? y,
    double? rotation,
    double? scale,
    double? opacity,
    bool? hidden,
    bool? locked,
  }) => DrawingLayer(
    id: id ?? this.id,
    x: x ?? this.x,
    y: y ?? this.y,
    rotation: rotation ?? this.rotation,
    scale: scale ?? this.scale,
    opacity: opacity ?? this.opacity,
    hidden: hidden ?? this.hidden,
    locked: locked ?? this.locked,
    strokes: strokes,
  );

  @override
  Map<String, Object?> toJson() => {
    ..._base('drawing'),
    'strokes': [for (final s in strokes) s.toJson()],
  };
}

/// A picture's edit. Save [toJson] next to the picture and open it again with [EditDocument.parse].
@immutable
class EditDocument {
  const EditDocument({
    required this.photo,
    required this.frame,
    this.background,
    this.adjust = const {},
    this.filter,
    this.layers = const [],
  });

  /// A photo nothing was done to yet.
  EditDocument.of(String source, double width, double height)
    : this(
        photo: (source: source, width: width, height: height),
        frame: EditFrame(crop: EditCrop(0, 0, width, height)),
      );

  /// The photo: an address, or `asset:<id>` for bytes the editor holds.
  final EditPhoto photo;
  final EditFrame frame;

  /// Behind see-through parts and around a padded photo; null leaves them see-through.
  final String? background;
  final Adjust adjust;
  final EditFilter? filter;

  /// Back to front.
  final List<EditLayer> layers;

  EditDocument copyWith({
    EditPhoto? photo,
    EditFrame? frame,
    String? Function()? background,
    Adjust? adjust,
    EditFilter? Function()? filter,
    List<EditLayer>? layers,
  }) => EditDocument(
    photo: photo ?? this.photo,
    frame: frame ?? this.frame,
    background: background == null ? this.background : background(),
    adjust: adjust ?? this.adjust,
    filter: filter == null ? this.filter : filter(),
    layers: layers ?? this.layers,
  );

  /// True when nothing was done to the photo.
  bool get isUntouched {
    final plain = EditDocument.of(photo.source, photo.width, photo.height);
    return jsonEncode(toJson()) == jsonEncode(plain.toJson());
  }

  /// Every picture it needs: the photo and its image layers.
  Set<String> get sources => {
    photo.source,
    for (final layer in layers)
      if (layer is ImageLayer) layer.source,
  };

  /// The document with its pictures at other addresses (`asset:` ones after they were uploaded).
  EditDocument withSources(String Function(String source) to) => copyWith(
    photo: (source: to(photo.source), width: photo.width, height: photo.height),
    layers: [
      for (final layer in layers)
        layer is ImageLayer ? layer.copyWith(source: to(layer.source)) : layer,
    ],
  );

  Map<String, Object?> toJson() => {
    'version': editVersion,
    'photo': {
      'source': photo.source,
      'width': _n(photo.width),
      'height': _n(photo.height),
    },
    'frame': frame.toJson(),
    'background': background,
    'adjust': {
      for (final MapEntry(:key, :value) in adjust.entries) key.name: _n(value),
    },
    'filter': filter == null
        ? null
        : {'id': filter!.id, 'strength': _n(filter!.strength)},
    'layers': [for (final layer in layers) layer.toJson()],
  };

  /// Reads a saved document. Anything missing or out of range takes its default and a layer of an
  /// unknown type is left out; null when it is not an edit document, or was written by a newer
  /// editor.
  static EditDocument? parse(Object? value) {
    final raw = _map(value);
    final photo = _map(raw['photo']);
    final width = _num(photo['width'], 0), height = _num(photo['height'], 0);
    final source = _str(photo['source'], '');
    if (raw['version'] != editVersion ||
        source.isEmpty ||
        width <= 0 ||
        height <= 0) {
      return null;
    }
    final frame = _map(raw['frame']), crop = _map(frame['crop']);
    final quarter = _num(frame['turns'], 0);
    final turns = const [0, 1, 2, 3].contains(quarter) ? quarter.toInt() : 0;
    final side = turns.isOdd;
    final adjust = _map(raw['adjust']), filter = _map(raw['filter']);
    final look = _str(filter['id'], '');
    return EditDocument(
      photo: (source: source, width: width, height: height),
      frame: EditFrame(
        turns: turns,
        flip: frame['flip'] == true,
        angle: _num(frame['angle'], 0, -45, 45),
        crop: EditCrop(
          _num(crop['x'], 0),
          _num(crop['y'], 0),
          _num(crop['width'], side ? height : width, 1),
          _num(crop['height'], side ? width : height, 1),
        ),
        ratio: frame['ratio'] == null
            ? null
            : _num(frame['ratio'], 1, 0.05, 20),
        pad: frame['pad'] == true,
      ),
      background: raw['background'] is String
          ? raw['background']! as String
          : null,
      adjust: {
        for (final key in Adjustment.values)
          if (_num(adjust[key.name], 0, -1, 1) case final amount
              when amount != 0)
            key: amount,
      },
      filter: look.isEmpty
          ? null
          : (id: look, strength: _num(filter['strength'], 1, 0, 1)),
      layers: [
        if (raw['layers'] case final List<Object?> layers)
          for (final layer in layers) ?_parseLayer(layer),
      ],
    );
  }
}

int _counter = 0;

/// An id unique in one document, also after it was saved and opened again.
String layerId() =>
    'l${DateTime.now().millisecondsSinceEpoch.toRadixString(36)}${(_counter++).toRadixString(36)}';

/// Whole numbers without their `.0`, as JavaScript writes them.
num _n(double value) => value == value.truncateToDouble() && value.abs() < 1e15
    ? value.toInt()
    : value;

double _num(
  Object? value,
  double fallback, [
  double min = double.negativeInfinity,
  double max = double.infinity,
]) => value is num && value.isFinite
    ? value.toDouble().clamp(min, max)
    : fallback;
String _str(Object? value, String fallback) =>
    value is String ? value : fallback;
T _oneOf<T extends Enum>(Object? value, List<T> all, T fallback) =>
    all.where((e) => e.name == value).firstOrNull ?? fallback;
Map<Object?, Object?> _map(Object? value) =>
    value is Map<Object?, Object?> ? value : const {};

EditLayer? _parseLayer(Object? value) {
  final raw = _map(value);
  final id = _str(raw['id'], '');
  final EditLayer? layer = switch (raw['type']) {
    'text' => TextLayer(
      id: '',
      text: _str(raw['text'], ''),
      size: _num(raw['size'], 48, 1),
      font: _str(raw['font'], 'plex'),
      weight: _num(raw['weight'], 700, 100, 900).round(),
      color: _str(raw['color'], '#ffffff'),
      accent: _str(raw['accent'], '#17261b'),
      style: _oneOf(raw['style'], EditTextStyle.values, EditTextStyle.plain),
      align: _oneOf(raw['align'], EditTextAlign.values, EditTextAlign.center),
      width: raw['width'] == null ? null : _num(raw['width'], 400, 1),
    ),
    'emoji' when _str(raw['text'], '').isNotEmpty => EmojiLayer(
      id: '',
      text: _str(raw['text'], ''),
      size: _num(raw['size'], 96, 1),
    ),
    'image' when _str(raw['source'], '').isNotEmpty => ImageLayer(
      id: '',
      source: _str(raw['source'], ''),
      width: _num(raw['width'], 1, 1),
      height: _num(raw['height'], 1, 1),
      radius: _num(raw['radius'], 0, 0, 0.5),
    ),
    'shape' => ShapeLayer(
      id: '',
      kind: _oneOf(raw['kind'], ShapeKind.values, ShapeKind.rect),
      width: _num(raw['width'], 1, 1),
      height: _num(raw['height'], 0, 0),
      bend: _num(raw['bend'], 0, -1, 1),
      color: _str(raw['color'], '#ffffff'),
      stroke: _num(raw['stroke'], 8, 0.1),
      filled: raw['filled'] == true,
    ),
    'drawing' => DrawingLayer(
      id: '',
      strokes: [
        if (raw['strokes'] case final List<Object?> strokes)
          for (final stroke in strokes.map(_map))
            if (stroke['points'] case final List<Object?> points
                when points.whereType<num>().length >= 2)
              EditStroke(
                brush: _oneOf(stroke['brush'], Brush.values, Brush.pen),
                color: _str(stroke['color'], '#ffffff'),
                width: _num(stroke['width'], 8, 0.1),
                points: [
                  for (final p in points.whereType<num>())
                    if (p.isFinite) p.toDouble(),
                ],
              ),
      ],
    ),
    _ => null,
  };
  return layer?.put(
    id: id.isEmpty ? layerId() : id,
    x: _num(raw['x'], 0),
    y: _num(raw['y'], 0),
    rotation: _num(raw['rotation'], 0),
    scale: _num(raw['scale'], 1, 0.01, 100),
    opacity: _num(raw['opacity'], 1, 0, 1),
    hidden: raw['hidden'] == true,
    locked: raw['locked'] == true,
  );
}

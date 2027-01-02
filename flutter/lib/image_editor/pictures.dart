/// The bytes behind a document: loads its pictures, holds new ones as `asset:<id>`, and renders the
/// result. Twin `pictures.ts`.
library;

import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart' show compute;
import 'package:image/image.dart' as img;

import '../platform/read_url.dart'
    if (dart.library.js_interop) '../platform/read_url_web.dart';
import 'document.dart';
import 'geometry.dart';
import 'grade.dart';
import 'grader.dart';
import 'paint.dart';
import 'text_layout.dart';

const _asset = 'asset:';

/// The longest side a picture is worked on and written at.
const _fullSide = 4096;

/// The longest side on screen while it is edited.
const _screenSide = 2048;

/// A picture ready to paint: what is on screen, the size it is worked on at, and whether its file is
/// larger than that.
typedef EditPicture = ({ui.Image image, int width, int height, bool shrunk});

Future<EditPicture> _decode(Uint8List bytes, int side) async {
  late (int, int) full;
  var shrunk = false;
  final buffer = await ui.ImmutableBuffer.fromUint8List(bytes);
  final codec = await ui.instantiateImageCodecWithSize(
    buffer,
    getTargetSize: (width, height) {
      (int, int) within(int most) {
        final scale = math.min(1.0, most / math.max(width, height));
        return (
          math.max(1, (width * scale).round()),
          math.max(1, (height * scale).round()),
        );
      }

      full = within(_fullSide);
      shrunk = math.max(width, height) > _fullSide;
      final (w, h) = within(side);
      return ui.TargetImageSize(width: w, height: h);
    },
  );
  try {
    final image = (await codec.getNextFrame()).image;
    return (image: image, width: full.$1, height: full.$2, shrunk: shrunk);
  } finally {
    codec.dispose();
  }
}

/// A picture from outside: its address or its file.
class EditorImage {
  const EditorImage.url(String this.url) : bytes = null;
  const EditorImage.bytes(Uint8List this.bytes) : url = null;
  final String? url;
  final Uint8List? bytes;
}

class PictureStore {
  PictureStore([this._read = readUrl, Map<String, Uint8List> assets = const {}])
    : _bytes = {...assets};
  final Future<Uint8List> Function(String url) _read;

  /// A plain request.
  static const Future<Uint8List> Function(String url) read = readUrl;
  final Map<String, Uint8List> _bytes;
  final _pictures = <String, EditPicture>{};
  final _loading = <String, Future<EditPicture>>{};
  bool _gone = false;

  /// Keeps a picture's bytes and returns its `asset:` source.
  String add(Uint8List bytes) {
    final source =
        '$_asset${DateTime.now().millisecondsSinceEpoch.toRadixString(36)}${_bytes.length.toRadixString(36)}';
    _bytes[source] = bytes;
    return source;
  }

  /// The source of a picture from outside.
  String sourceOf(EditorImage image) => image.url ?? add(image.bytes!);

  /// The bytes of a source, read when they are not here yet.
  Future<Uint8List> bytes(String source) async {
    if (_bytes[source] case final known?) return known;
    if (source.startsWith(_asset)) throw StateError('Missing $source');
    return _bytes[source] = await _read(source);
  }

  EditPicture? operator [](String source) => _pictures[source];
  ui.Image? image(String source) => _pictures[source]?.image;

  Future<EditPicture> load(String source) => _loading[source] ??= () async {
    try {
      final picture = await _decode(await bytes(source), _screenSide);
      if (_gone) {
        picture.image.dispose();
      } else {
        _pictures[source] = picture;
      }
      return picture;
    } on Object {
      // A failed picture can be asked for again.
      unawaited(_loading.remove(source));
      rethrow;
    }
  }();
  Future<void> loadAll(EditDocument doc) => doc.sources.map(load).wait;

  /// The picture at the size it is written at. The caller disposes it.
  Future<ui.Image> full(String source) async {
    final picture = await load(source);
    return math.max(picture.width, picture.height) <= _screenSide
        ? picture.image.clone()
        : (await _decode(await bytes(source), _fullSide)).image;
  }

  /// The new pictures a document uses, by source: what to upload before saving it.
  Map<String, Uint8List> assets(EditDocument doc) => {
    for (final source in doc.sources)
      if (source.startsWith(_asset)) source: ?_bytes[source],
  };

  void dispose() {
    _gone = true;
    for (final picture in _pictures.values) {
      picture.image.dispose();
    }
    _pictures.clear();
  }
}

/// Paints the document at full size. The caller disposes the image.
Future<ui.Image> renderImage(
  EditDocument doc,
  PictureStore pictures,
  TextMeasurer text, {
  int maxSide = _fullSide,
}) async {
  await (pictures.loadAll(doc), loadGrader()).wait;
  final crop = doc.frame.crop;
  final scale = math.min(
    1.0,
    math.min(maxSide, _fullSide) / math.max(crop.width, crop.height),
  );
  final width = math.max(1, (crop.width * scale).round());
  final height = math.max(1, (crop.height * scale).round());
  final full = <String, ui.Image>{
    for (final source in doc.sources) source: await pictures.full(source),
  };
  final source = full[doc.photo.source]!;
  final grade = Grade.of(adjust: doc.adjust, filter: doc.filter);
  final photo = grade.isPlain ? source : graded(source, grade);
  final recorder = ui.PictureRecorder();
  paintDocument(
    ui.Canvas(recorder),
    doc: doc,
    view: Affine(width / crop.width, 0, 0, height / crop.height, 0, 0),
    photo: photo,
    image: (source) => full[source],
    text: text,
  );
  final picture = recorder.endRecording();
  try {
    return await picture.toImage(width, height);
  } finally {
    picture.dispose();
    if (photo != source) photo.dispose();
    for (final image in full.values) {
      image.dispose();
    }
  }
}

/// Whether any of a picture is see-through.
Future<bool> seeThrough(ui.Image image) async {
  final recorder = ui.PictureRecorder();
  ui.Canvas(recorder).drawImageRect(
    image,
    ui.Rect.fromLTWH(0, 0, image.width.toDouble(), image.height.toDouble()),
    const ui.Rect.fromLTWH(0, 0, 64, 64),
    ui.Paint()..filterQuality = ui.FilterQuality.medium,
  );
  final picture = recorder.endRecording();
  final small = await picture.toImage(64, 64);
  picture.dispose();
  final data = (await small.toByteData())!;
  small.dispose();
  for (var i = 3; i < data.lengthInBytes; i += 4) {
    if (data.getUint8(i) < 250) return true;
  }
  return false;
}

enum EditImageFormat {
  png('image/png', 'png'),
  jpeg('image/jpeg', 'jpg');

  const EditImageFormat(this.mimeType, this.extension);
  final String mimeType, extension;
}

/// A finished picture's file.
typedef EditFile = ({Uint8List bytes, EditImageFormat format});

/// Its PNG; disposes it.
Future<Uint8List> _png(ui.Image image) async {
  final data = await image.toByteData(format: ui.ImageByteFormat.png);
  image.dispose();
  return data!.buffer.asUint8List();
}

Uint8List _jpeg((ByteBuffer, int, int, int) of) => img.encodeJpg(
  img.Image.fromBytes(
    width: of.$2,
    height: of.$3,
    bytes: of.$1,
    numChannels: 4,
  ),
  quality: of.$4,
);

/// What the editor hands back: the document, and the picture when it is asked for. It works until
/// the future `onDone` returns completes: the editor then frees its pictures.
class EditResult {
  EditResult(this.document, this._pictures, this._text);
  final EditDocument document;
  final PictureStore _pictures;
  final TextMeasurer _text;

  int get width => document.frame.crop.width.round();
  int get height => document.frame.crop.height.round();

  /// New pictures the document refers to as `asset:<id>`.
  Map<String, Uint8List> get assets => _pictures.assets(document);

  /// The finished picture, to paint. The caller disposes it.
  Future<ui.Image> toImage({int? maxSide}) =>
      renderImage(document, _pictures, _text, maxSide: maxSide ?? _fullSide);

  /// The finished picture's file, at most [maxSide] pixels long. Without a [format] it is a PNG
  /// when something is see-through and a JPEG when nothing is. [quality] (0 to 1) is the JPEG's.
  Future<EditFile> toFile({
    int? maxSide,
    EditImageFormat? format,
    double quality = 0.92,
  }) async {
    final image = await toImage(maxSide: maxSide);
    try {
      final as =
          format ??
          (await seeThrough(image)
              ? EditImageFormat.png
              : EditImageFormat.jpeg);
      if (as == EditImageFormat.png) {
        return (bytes: await _png(image.clone()), format: as);
      }
      final data = (await image.toByteData())!;
      final bytes = await compute(_jpeg, (
        data.buffer,
        image.width,
        image.height,
        (quality * 100).round(),
      ));
      return (bytes: bytes, format: as);
    } finally {
      image.dispose();
    }
  }

  /// The document ready to keep: [upload] stores each new picture and returns its address.
  Future<EditDocument> save(
    Future<String> Function(Uint8List bytes) upload,
  ) async {
    final moved = <String, String>{
      for (final MapEntry(:key, :value) in assets.entries)
        key: await upload(value),
    };
    return document.withSources((source) => moved[source] ?? source);
  }
}

/// Renders a saved document without opening the editor.
Future<EditFile> renderDocument(
  EditDocument document, {
  int? maxSide,
  EditImageFormat? format,
  double quality = 0.92,
  List<EditorFont> fonts = kitFonts,
  Map<String, Uint8List> assets = const {},
  Future<Uint8List> Function(String url)? loadPicture,
}) async {
  final result = EditResult(
    document,
    PictureStore(loadPicture ?? readUrl, assets),
    TextMeasurer(fonts),
  );
  try {
    return await result.toFile(
      maxSide: maxSide,
      format: format,
      quality: quality,
    );
  } finally {
    result._pictures.dispose();
  }
}

/// What the AI is given: a picture's file, and the strokes over it as a mask of the same size
/// (white is to change).
Future<({Uint8List image, Uint8List? mask})> pictureForAi(
  PictureStore pictures,
  String source,
  List<({double width, List<double> points})>? strokes,
  double photoWidth,
) async {
  final (image: _, :width, :height, :shrunk) = await pictures.load(source);
  final image = shrunk
      ? await _png(await pictures.full(source))
      : await pictures.bytes(source);
  if (strokes == null || strokes.isEmpty) return (image: image, mask: null);
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder)
    ..drawColor(const ui.Color(0xff000000), ui.BlendMode.src)
    ..translate(width / 2, height / 2)
    ..scale(width / photoWidth);
  for (final stroke in strokes) {
    paintStroke(
      canvas,
      EditStroke(color: '#ffffff', width: stroke.width, points: stroke.points),
    );
  }
  final picture = recorder.endRecording();
  final mask = await picture.toImage(width, height);
  picture.dispose();
  return (image: image, mask: await _png(mask));
}

/// Shared payload shapes for the Lab image studio: the twin of `@feeef.dev/ui/image/types`. See
/// docs/lab-image-studio.md.
library;

import 'package:flutter/foundation.dart';

/// Output options of a generation. Every field is optional, as in the web kit's
/// `Partial<Record<…, string>>`.
@immutable
class ImageOptions {
  const ImageOptions({
    this.aspectRatio,
    this.size,
    this.imageSize,
    this.quality,
    this.background,
    this.outputFormat,
    this.thinkingLevel,
  });

  /// Reads the options as the Lab API serves them.
  factory ImageOptions.fromJson(Map<String, Object?> json) => ImageOptions(
    aspectRatio: json['aspectRatio'] as String?,
    size: json['size'] as String?,
    imageSize: json['imageSize'] as String?,
    quality: json['quality'] as String?,
    background: json['background'] as String?,
    outputFormat: json['outputFormat'] as String?,
    thinkingLevel: json['thinkingLevel'] as String?,
  );

  /// `1:1`, `4:5`, `16:9`…
  final String? aspectRatio;

  /// Pixel size such as `1024x1536`; used for the shape when there is no [aspectRatio].
  final String? size;
  final String? imageSize, quality, background, outputFormat;

  /// How long the model thinks first: `minimal`, `medium`, `high` (Nano Banana 3).
  final String? thinkingLevel;

  Map<String, String> toJson() => {
    'aspectRatio': ?aspectRatio,
    'size': ?size,
    'imageSize': ?imageSize,
    'quality': ?quality,
    'background': ?background,
    'outputFormat': ?outputFormat,
    'thinkingLevel': ?thinkingLevel,
  };

  @override
  bool operator ==(Object other) =>
      other is ImageOptions &&
      other.aspectRatio == aspectRatio &&
      other.size == size &&
      other.imageSize == imageSize &&
      other.quality == quality &&
      other.background == background &&
      other.outputFormat == outputFormat &&
      other.thinkingLevel == thinkingLevel;

  @override
  int get hashCode => Object.hash(
    aspectRatio,
    size,
    imageSize,
    quality,
    background,
    outputFormat,
    thinkingLevel,
  );
}

/// What produced a take.
enum ImageOperation {
  generate,
  edit,
  inpaint,
  variation,
  upscale,
  // ignore: constant_identifier_names
  remove_bg,
  expand,
  layers,
}

/// An extra file of the same answer: SVG layering's SVG, or another image of a layer split.
@immutable
class ImageTakeOutput {
  const ImageTakeOutput({
    required this.mediaType,
    required this.role,
    required this.url,
    required this.thumbUrl,
  });

  /// Reads one entry of a take's `outputs` as the Lab API serves it; null when malformed.
  static ImageTakeOutput? fromJson(Object? json) {
    if (json is! Map) return null;
    final mediaType = json['mediaType'], role = json['role'], url = json['url'];
    if (mediaType is! String ||
        url is! String ||
        (role != 'svg' && role != 'image')) {
      return null;
    }
    return ImageTakeOutput(
      mediaType: mediaType,
      role: role as String,
      url: url,
      thumbUrl: json['thumbUrl'] is String ? json['thumbUrl'] as String : url,
    );
  }

  final String mediaType;

  /// `svg` or `image`.
  final String role;
  final String url, thumbUrl;
  bool get isSvg => role == 'svg';
}

/// The saved state of an image project.
@immutable
class ImageDocument {
  const ImageDocument({
    required this.prompt,
    this.model,
    this.options = const ImageOptions(),
    this.selectedTakeId,
  });

  /// Schema version (always 1).
  int get v => 1;
  final String prompt;
  final String? model;
  final ImageOptions options;
  final String? selectedTakeId;
}

/// A take's progress.
enum TakeStatus { pending, processing, completed, failed }

/// `image` for pictures; `poster` for image landing pages, made in Poster mode.
enum ImageTakeKind { image, poster }

/// The copy Cloud wrote for a poster, reusable on a product page.
@immutable
class PosterCopy {
  const PosterCopy({required this.facts, required this.copy});
  final String facts, copy;
}

/// One version of an image: the twin of `ImageTake`.
@immutable
class ImageTake {
  const ImageTake({
    required this.id,
    this.operation = ImageOperation.generate,
    this.parentTakeId,
    required this.status,
    this.error,
    this.errorCode,
    required this.createdAt,
    this.starred = false,
    this.prompt = '',
    this.model = '',
    this.options = const ImageOptions(),
    this.referenceCount = 0,
    this.hasMask = false,
    this.chargeDzd,
    this.chargeUsd,
    this.kind = ImageTakeKind.image,
    this.copy,
    this.fileUrl = '',
    this.thumbUrl = '',
    this.outputs = const [],
  });

  final String id;
  final ImageOperation operation;
  final String? parentTakeId;
  final TakeStatus status;
  final String? error;

  /// Stable failure code (Cloud/provider); the board shows a translated message when it knows it.
  final String? errorCode;

  /// ISO 8601 creation time.
  final String createdAt;
  final bool starred;
  final String prompt;
  final String model;
  final ImageOptions options;
  final int referenceCount;
  final bool hasMask;
  final String? chargeDzd;

  /// What Cloud charged, in USD.
  final double? chargeUsd;

  /// `poster` for image landing pages, made in Poster mode.
  final ImageTakeKind kind;

  /// For posters: the copy Cloud wrote, reusable on a product page.
  final PosterCopy? copy;
  final String fileUrl;
  final String thumbUrl;

  /// Extra files of the same answer (SVG layering's SVG, layer-split images).
  final List<ImageTakeOutput> outputs;

  /// Cut-outs sit on a checkerboard so their edges read.
  bool get transparent =>
      operation == ImageOperation.remove_bg ||
      options.background?.toLowerCase() == 'transparent';

  ImageTake copyWith({
    TakeStatus? status,
    String? error,
    String? errorCode,
    bool? starred,
    String? fileUrl,
    String? thumbUrl,
  }) => ImageTake(
    id: id,
    operation: operation,
    parentTakeId: parentTakeId,
    status: status ?? this.status,
    error: error ?? this.error,
    errorCode: errorCode ?? this.errorCode,
    createdAt: createdAt,
    starred: starred ?? this.starred,
    prompt: prompt,
    model: model,
    options: options,
    referenceCount: referenceCount,
    hasMask: hasMask,
    chargeDzd: chargeDzd,
    chargeUsd: chargeUsd,
    kind: kind,
    copy: copy,
    fileUrl: fileUrl ?? this.fileUrl,
    thumbUrl: thumbUrl ?? this.thumbUrl,
    outputs: outputs,
  );
}

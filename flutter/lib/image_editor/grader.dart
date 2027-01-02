/// Runs a [Grade] over the photo on the GPU. Twin `grader.ts`.
library;

import 'dart:math' as math;
import 'dart:ui' as ui;

import '../devtools/devtools.dart';
import 'grade.dart';

Future<void>? _loading;
bool _tried = false;
ui.FragmentProgram? _program;

/// Loads the shader. Until then, and where it can't run, [graded] changes the colours without the
/// shadows, highlights and sharpness.
Future<void> loadGrader() async {
  if (!_tried) await (_loading ??= _load());
}

Future<void> _load() async {
  try {
    _program = await ui.FragmentProgram.fromAsset(
      'packages/feeef_ui/shaders/photo_grade.frag',
    );
  } on Object catch (error, stack) {
    kitLog(
      'image_editor',
      'Photo colour shader failed to load; using a plain colour filter',
      level: 900,
      error: error,
      stackTrace: stack,
    );
  }
  _tried = true;
}

/// Whether the shader is here.
bool get graderReady => _program != null;

/// The colour matrix alone.
ui.ColorFilter gradeFilter(Grade grade) {
  final m = grade.matrix;
  return ui.ColorFilter.matrix([
    for (final row in const [0, 4, 8]) ...[
      m[row], m[row + 1], m[row + 2], 0, m[row + 3] * 255, //
    ],
    0,
    0,
    0,
    1,
    0,
  ]);
}

/// [photo] in its new colours, at its own size. The caller disposes it.
ui.Image graded(ui.Image photo, Grade grade) {
  final recorder = ui.PictureRecorder(), canvas = ui.Canvas(recorder);
  final shader = _program?.fragmentShader();
  if (shader == null) {
    canvas.drawImage(
      photo,
      ui.Offset.zero,
      ui.Paint()..colorFilter = gradeFilter(grade),
    );
  } else {
    final width = photo.width.toDouble(), height = photo.height.toDouble();
    // The same look at any size.
    final step = math.max(1.0, math.max(width, height) / 1600);
    for (final (i, value) in [
      width,
      height,
      ...grade.matrix,
      grade.shadows,
      grade.highlights,
      grade.sharpness,
      step / width,
      step / height,
    ].indexed) {
      shader.setFloat(i, value);
    }
    shader.setImageSampler(0, photo);
    canvas.drawRect(
      ui.Rect.fromLTWH(0, 0, width, height),
      ui.Paint()..shader = shader,
    );
  }
  final picture = recorder.endRecording();
  try {
    return picture.toImageSync(photo.width, photo.height);
  } finally {
    picture.dispose();
    shader?.dispose();
  }
}

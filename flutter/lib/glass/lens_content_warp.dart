import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

import '../devtools/devtools.dart';
import 'refraction.dart';
import 'refraction_filter.dart';

/// UIKit's content warp of the selection lens (`shaders/lens_content_warp.frag`, ported from
/// liquid_glass_widgets' `LensContentWarp`, MIT): the options' selected-colour copy bent inward near
/// the lens's rim, so whatever crosses it folds back on itself, split through the five-tap spectrum
/// and cleared over the rim's outer 2 px. The twin of the web kit's `LensContentWarp`.
///
/// The filtered texture must cover exactly the lens's box (clip the content to it and fill it with
/// a near-transparent colour), so the shader maps its pixels back to logical ones; the shader masks
/// to the lens itself. Impeller only ([GlassRefraction.supported]); elsewhere the copy is only
/// clipped.
abstract final class LensContentWarp {
  static ui.FragmentProgram? _loaded;
  static Future<void>? _loading;

  /// Whether the shader is ready.
  static bool get ready => _loaded != null;

  /// Uses [program] as the loaded shader (a package's own tests load it by its unprefixed path).
  @visibleForTesting
  static set debugProgram(ui.FragmentProgram program) => _loaded = program;

  /// Loads the shader once; [then] runs when it is ready.
  static void load(VoidCallback then) {
    if (_loaded != null || !GlassRefraction.supported) return;
    _loading ??=
        ui.FragmentProgram.fromAsset(
          'packages/feeef_ui/shaders/lens_content_warp.frag',
        ).then<void>(
          (program) => _loaded = program,
          onError: (Object error, StackTrace stack) {
            kitLog(
              'glass',
              'Lens content warp shader failed to load; the lens keeps its content unbent',
              level: 900,
              error: error,
              stackTrace: stack,
            );
          },
        );
    _loading!.then((_) => then());
  }

  /// A new shader for one warp, or null until [ready].
  static ui.FragmentShader? shader() => _loaded?.fragmentShader();

  /// The filter for a lens whose box is [size] (logical px, the filtered texture's) with corners
  /// [radius], at lift [lift], showing [backdrop] behind the content.
  static ui.ImageFilter filter(
    ui.FragmentShader shader, {
    required Size size,
    required double radius,
    required LensOptics optics,
    required double lift,
    required Color backdrop,
  }) {
    var i = 2; // 0 and 1 are uSize, set by the engine.
    void set(double value) => shader.setFloat(i++, value);
    set(size.width);
    set(size.height);
    set(size.width / 2);
    set(size.height / 2);
    set(size.width / 2);
    set(size.height / 2);
    set(radius);
    set(optics.contentDisplacement * lift);
    set(optics.contentBevel);
    set(optics.ovalization);
    set(optics.aberration * lift);
    set(optics.aberrationBand);
    set(backdrop.r);
    set(backdrop.g);
    set(backdrop.b);
    return ui.ImageFilter.shader(shader);
  }

  /// The colour a lens shows behind its content: a light lens's, which the split is laid over, or
  /// a dark one's, which keeps it translucent.
  static Color backdropOf({required bool dark}) =>
      dark ? const Color(0xFF2A2A2C) : const Color(0xFFF5F5F7);
}

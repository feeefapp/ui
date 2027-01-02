/// Ready setups of the editor. Twin `presets.ts`.
library;

import 'context.dart';
import 'controller.dart';

class EditorPreset {
  const EditorPreset({
    required this.tools,
    this.start,
    required this.ratios,
    this.ratio,
    this.pad = false,
    this.background,
    this.immersive = false,
  });

  /// The tools, in order.
  final List<EditorTool> tools;

  /// The one that is open at the start.
  final EditorTool? start;

  /// The crop shapes offered; the first is not applied by itself.
  final List<EditorRatio> ratios;

  /// A new photo starts held to this shape (width / height)…
  final double? ratio;

  /// …whole, with the background around it.
  final bool pad;

  /// Painted around a whole photo and behind a cut-out, from the start.
  final String? background;

  /// The photo takes the whole screen on black and the tools float over it, as in stories.
  final bool immersive;

  /// Everything.
  static const product = EditorPreset(
    tools: EditorTool.values,
    ratios: [
      EditorRatio.free(),
      EditorRatio.original(),
      EditorRatio('1:1', 1),
      EditorRatio('4:5', 4 / 5),
      EditorRatio('3:4', 3 / 4),
      EditorRatio('9:16', 9 / 16),
      EditorRatio('4:3', 4 / 3),
      EditorRatio('16:9', 16 / 9),
    ],
  );

  /// A 9:16 page over the whole screen.
  static const story = EditorPreset(
    tools: [
      EditorTool.text,
      EditorTool.draw,
      EditorTool.add,
      EditorTool.filters,
      EditorTool.adjust,
      EditorTool.crop,
      EditorTool.ai,
    ],
    ratio: 9 / 16,
    pad: true,
    background: '#ffffff',
    immersive: true,
    ratios: [
      EditorRatio('9:16', 9 / 16),
      EditorRatio('4:5', 4 / 5),
      EditorRatio('1:1', 1),
    ],
  );

  /// Only the crop.
  static const crop = EditorPreset(
    tools: [EditorTool.crop],
    start: EditorTool.crop,
    ratios: [
      EditorRatio.free(),
      EditorRatio.original(),
      EditorRatio('1:1', 1),
      EditorRatio('4:5', 4 / 5),
      EditorRatio('16:9', 16 / 9),
    ],
  );

  /// Pointing things out on a screenshot.
  static const markup = EditorPreset(
    tools: [EditorTool.draw, EditorTool.text, EditorTool.add, EditorTool.crop],
    start: EditorTool.draw,
    ratios: [EditorRatio.free(), EditorRatio.original()],
  );
}

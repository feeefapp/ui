/// Words into lines and the label or badge around them. Both kits break lines here, so a text wraps
/// the same in each; twin `text-layout.ts`.
library;

import 'dart:math' as math;
import 'dart:ui';

import 'document.dart';

/// A font the editor offers.
class EditorFont {
  const EditorFont({
    required this.id,
    required this.family,
    required this.label,
    this.variable = false,
  });

  /// Kept in the document; never rename one.
  final String id;

  /// The font family, with its `packages/…/` prefix when a package has it.
  final String family;

  /// Its name in the font list.
  final String label;

  /// One file with a weight axis.
  final bool variable;
}

const kitFonts = [
  EditorFont(
    id: 'plex',
    family: 'packages/feeef_ui/IBM Plex Sans Arabic',
    label: 'Plex',
  ),
  EditorFont(
    id: 'outfit',
    family: 'packages/feeef_ui/Outfit',
    label: 'Outfit',
    variable: true,
  ),
];

typedef TextLine = ({String text, double width});

class TextLayout {
  const TextLayout({
    required this.lines,
    required this.lineHeight,
    required this.rtl,
    required this.words,
    required this.size,
  });
  final List<TextLine> lines;
  final double lineHeight;
  final bool rtl;

  /// The words' block.
  final Size words;

  /// What is painted behind them, and the layer's size.
  final Size size;
}

final _rtl = RegExp('[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]');
final _ltr = RegExp('[A-Za-z\u00c0-\u024f\u0370-\u052f]');

/// The direction of the first letter that has one.
bool isRtl(String text) {
  final rtl = text.indexOf(_rtl), ltr = text.indexOf(_ltr);
  return rtl >= 0 && (ltr < 0 || rtl < ltr);
}

/// Breaks [text] at spaces so each line fits [width]; a word longer than a line keeps its own.
List<String> wrapText(
  String text,
  double? width,
  double Function(String line) measure,
) {
  if (width == null) return text.split('\n');
  final lines = <String>[];
  for (final paragraph in text.split('\n')) {
    var line = '';
    for (final word in paragraph.split(' ')) {
      final next = line.isEmpty ? word : '$line $word';
      if (line.isNotEmpty && measure(next) > width) {
        lines.add(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.add(line);
  }
  return lines;
}

const lineHeightFactor = 1.3;

/// From the top of a line to its baseline, as a share of the font size.
const baselineFactor = 1.0;

/// Points of the price burst, and its inner radius as a share of the outer one.
const burstPoints = 12, burstInner = 0.8;

TextLayout layoutText(TextLayer layer, double Function(String line) measure) {
  final size = layer.size;
  final lines = [
    for (final text in wrapText(
      layer.text.isEmpty ? ' ' : layer.text,
      layer.width,
      measure,
    ))
      (text: text, width: measure(text)),
  ];
  final lineHeight = size * lineHeightFactor;
  final w = lines.fold(size * 0.3, (most, line) => math.max(most, line.width));
  final h = lineHeight * lines.length;
  double diagonal(double x, double y) => math.sqrt(x * x + y * y);
  return TextLayout(
    lines: lines,
    lineHeight: lineHeight,
    rtl: isRtl(layer.text),
    words: Size(w, h),
    size: switch (layer.style) {
      EditTextStyle.label ||
      EditTextStyle.soft => Size(w + size * 0.8, h + size * 0.24),
      EditTextStyle.tag => Size(w + size * 1.9, h + size * 0.4),
      EditTextStyle.circle => Size.square(diagonal(w, h * 0.8) + size * 0.5),
      EditTextStyle.burst => Size.square(
        (diagonal(w, h * 0.7) + size * 0.25) / burstInner,
      ),
      EditTextStyle.outline => Size(w + size * 0.2, h),
      EditTextStyle.plain => Size(w, h),
    },
  );
}

Size emojiBox(EmojiLayer layer) => Size.square(layer.size * 1.2);

/// Small controls every panel of the editor shares. Twin `controls.tsx`.
library;

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../i18n/i18n.dart';
import '../primitives/slider.dart';
import '../theme.dart';
import '../theme/color_mix.dart';
import '../theme/surfaces.dart';
import 'color.dart';
import 'context.dart';
import 'stage_marks.dart';

const swatches = [
  '#ffffff',
  '#17261b',
  '#e5322d',
  '#ff9500',
  '#ffe14d',
  '#34c759',
  '#1f7ae0',
  '#af52de',
];

/// A press area with the kit's focus ring, for what is not a [Button].
class EditorTap extends StatefulWidget {
  const EditorTap({
    super.key,
    required this.label,
    required this.onTap,
    this.pressed,
    required this.radius,
    required this.child,
  });
  final String label;
  final VoidCallback? onTap;

  /// Whether it is the chosen one, for one of several.
  final bool? pressed;
  final double radius;
  final Widget child;

  @override
  State<EditorTap> createState() => _EditorTapState();
}

class _EditorTapState extends State<EditorTap> {
  bool _focused = false;
  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: true,
    toggled: widget.pressed,
    label: widget.label,
    excludeSemantics: true,
    onTap: widget.onTap,
    child: FocusableActionDetector(
      enabled: widget.onTap != null,
      mouseCursor: SystemMouseCursors.click,
      onShowFocusHighlight: (focused) => setState(() => _focused = focused),
      actions: {
        ActivateIntent: CallbackAction<ActivateIntent>(
          onInvoke: (_) {
            widget.onTap?.call();
            return null;
          },
        ),
      },
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: widget.onTap,
        child: FocusRing(
          visible: _focused,
          radius: widget.radius,
          child: widget.child,
        ),
      ),
    ),
  );
}

/// The panels' text.
TextStyle editorText(
  BuildContext context, {
  double size = 14,
  double line = 20,
  FontWeight weight = FontWeight.w500,
  Color? color,
}) => TextStyle(
  fontSize: size,
  height: line / size,
  leadingDistribution: TextLeadingDistribution.even,
  fontWeight: weight,
  color: color ?? ThemeProvider.of(context).colors.ink,
);

/// A named slider with its value at the end. [origin] 0 makes it go both ways.
class Dial extends StatelessWidget {
  const Dial({
    super.key,
    required this.label,
    required this.value,
    this.min = 0,
    this.max = 100,
    this.origin,
    this.text,
    this.stacked = false,
    required this.onChange,
    this.onCommit,
  });
  final String label;
  final double value, min, max;
  final double? origin;
  final String Function(int value)? text;

  /// The slider takes its own line under the name.
  final bool stacked;
  final ValueChanged<double> onChange;
  final VoidCallback? onCommit;

  @override
  Widget build(BuildContext context) {
    final shown = (text ?? (v) => '$v')(value.round());
    final name = Text(
      label,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: editorText(context),
    );
    final amount = Text(
      shown,
      textAlign: TextAlign.end,
      textDirection: TextDirection.ltr,
      style: editorText(
        context,
        weight: FontWeight.w400,
        color: ThemeProvider.of(context).colors.muted,
      ).copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
    );
    final slider = Slider(
      label: label,
      trackStyle: TrackStyle.thin,
      min: min,
      max: max,
      origin: origin,
      value: value.roundToDouble(),
      getValueText: (_) => shown,
      onValueChange: onChange,
      onValueCommit: (_) => onCommit?.call(),
    );
    if (stacked) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: name),
              amount,
            ],
          ),
          slider,
        ],
      );
    }
    return Row(
      spacing: 12,
      children: [
        ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 64, maxWidth: 110),
          child: name,
        ),
        Expanded(child: slider),
        SizedBox(width: 40, child: amount),
      ],
    );
  }
}

String signed(int value) => value > 0 ? '+$value' : '$value';

/// A row that scrolls sideways to the panel's edges. Beside the picture it wraps: a mouse has no
/// easy way to scroll it.
class EditorStrip extends StatelessWidget {
  const EditorStrip({super.key, required this.label, required this.children});
  final String label;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    explicitChildNodes: true,
    label: label,
    child: EditorScope.of(context).wide
        ? Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: children,
          )
        : SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            clipBehavior: Clip.none,
            child: Row(spacing: 8, children: children),
          ),
  );
}

/// A row of colours, ending in one that mixes any other. [clear] adds "see-through" before them.
class Swatches extends StatefulWidget {
  const Swatches({
    super.key,
    required this.label,
    required this.value,
    this.clear = false,
    required this.onChange,
    this.onCommit,
  });
  final String label;
  final String? value;
  final bool clear;

  /// The colour (null is see-through), and whether it is still moving.
  // ignore: avoid_positional_boolean_parameters
  final void Function(String? color, bool live) onChange;
  final VoidCallback? onCommit;

  @override
  State<Swatches> createState() => _SwatchesState();
}

class _SwatchesState extends State<Swatches> {
  bool _mixing = false;

  /// Grey has no hue of its own: the slider keeps the last one.
  double _hue = 0;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final value = widget.value?.toLowerCase();
    final known = value == null || swatches.contains(value);
    final hsl = hexToHsl(value ?? '#808080');
    if (hsl.s > 0.02 && hsl.l > 0.02 && hsl.l < 0.98) _hue = hsl.h;
    final s = math.max(hsl.s, 0.75);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        EditorStrip(
          label: widget.label,
          children: [
            if (widget.clear)
              _Swatch(
                label: t('lab.imageEditor.clear'),
                chosen: value == null,
                onTap: () => widget.onChange(null, false),
              ),
            for (final color in swatches)
              _Swatch(
                label: '${widget.label} $color',
                color: editColor(color),
                chosen: value == color,
                onTap: () => widget.onChange(color, false),
              ),
            _Swatch(
              label: t('lab.imageEditor.otherColor'),
              color: known ? null : editColor(value),
              rainbow: known,
              chosen: !known,
              onTap: () => setState(() => _mixing = !_mixing),
            ),
          ],
        ),
        if (_mixing) ...[
          _mixer(
            t('lab.imageEditor.hue'),
            _hue,
            359,
            const [
              Color(0xffff0000),
              Color(0xffffff00),
              Color(0xff00ff00),
              Color(0xff00ffff),
              Color(0xff0000ff),
              Color(0xffff00ff),
              Color(0xffff0000),
            ],
            (h) {
              _hue = h;
              widget.onChange(hslToHex(h, s, hsl.l.clamp(0.3, 0.75)), true);
            },
          ),
          _mixer(t('lab.imageEditor.shade'), hsl.l * 100, 100, [
            const Color(0xff000000),
            editColor(hslToHex(_hue, 0.85, 0.5)),
            const Color(0xffffffff),
          ], (l) => widget.onChange(hslToHex(_hue, s, l / 100), true)),
        ],
      ],
    );
  }

  Widget _mixer(
    String label,
    double value,
    double max,
    List<Color> colors,
    ValueChanged<double> onChange,
  ) => Slider(
    label: label,
    trackStyle: TrackStyle.thin,
    max: max,
    value: value.roundToDouble(),
    renderFill: (_) => const SizedBox.shrink(),
    renderTrack: (_) => DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(99),
        gradient: LinearGradient(
          begin: AlignmentDirectional.centerStart,
          end: AlignmentDirectional.centerEnd,
          colors: colors,
        ),
      ),
    ),
    onValueChange: onChange,
    onValueCommit: (_) => widget.onCommit?.call(),
  );
}

class _Swatch extends StatelessWidget {
  const _Swatch({
    required this.label,
    this.color,
    this.rainbow = false,
    required this.chosen,
    required this.onTap,
  });
  final String label;

  /// Null is see-through, or every colour with [rainbow].
  final Color? color;
  final bool rainbow, chosen;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => EditorTap(
    label: label,
    pressed: chosen,
    radius: 16,
    onTap: onTap,
    child: CustomPaint(
      size: const Size.square(32),
      painter: _SwatchPainter(
        color,
        ThemeProvider.of(context).colors,
        rainbow: rainbow,
        chosen: chosen,
      ),
    ),
  );
}

class _SwatchPainter extends CustomPainter {
  const _SwatchPainter(
    this.color,
    this.colors, {
    required this.rainbow,
    required this.chosen,
  });
  final Color? color;
  final ColorTokens colors;
  final bool rainbow, chosen;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final centre = rect.center, r = size.width / 2;
    final disc = Rect.fromCircle(center: centre, radius: chosen ? r - 3 : r);
    if (color == null && !rainbow) {
      canvas
        ..save()
        ..clipPath(Path()..addOval(disc));
      paintChecker(canvas, rect, 6);
      canvas.restore();
    } else {
      final paint = Paint()..color = color ?? const Color(0xffffffff);
      if (rainbow) {
        paint.shader = SweepGradient(
          colors: [
            for (final i in const [2, 3, 4, 5, 6, 7, 2]) editColor(swatches[i]),
          ],
        ).createShader(rect);
      }
      canvas.drawOval(disc, paint);
    }
    final edge = Paint()..style = PaintingStyle.stroke;
    canvas.drawCircle(
      centre,
      chosen ? r - 0.5 : r - 0.5,
      edge
        ..strokeWidth = chosen ? 2.5 : 1
        ..color = chosen ? colors.focus : colors.ink.withValues(alpha: 0.18),
    );
  }

  @override
  bool shouldRepaint(_SwatchPainter old) =>
      old.color != color ||
      old.chosen != chosen ||
      old.rainbow != rainbow ||
      old.colors != colors;
}

/// A tile with a picture of what it does over its name.
class EditorTile extends StatelessWidget {
  const EditorTile({
    super.key,
    required this.label,
    this.active,
    required this.onTap,
    required this.child,
  });
  final String label;
  final bool? active;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context), c = theme.colors;
    final radius = 14 * theme.sizes.radiusScale;
    final on = active ?? false;
    return EditorTap(
      label: label,
      pressed: active,
      radius: radius,
      onTap: onTap,
      child: SizedBox(
        width: 60,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: 4,
          children: [
            Container(
              width: 60,
              height: 60,
              alignment: Alignment.center,
              clipBehavior: Clip.antiAlias,
              decoration: ShapeDecoration(
                color: on ? mixSrgb(c.primary, 0.3, c.surface) : c.surfaceSoft,
                shape: SuperellipseBorder(radius: radius),
              ),
              foregroundDecoration: on
                  ? ShapeDecoration(
                      shape: SuperellipseBorder(
                        radius: radius,
                        side: BorderSide(color: c.focus, width: 2.5),
                      ),
                    )
                  : null,
              child: IconTheme.merge(
                data: IconThemeData(size: 22, color: c.ink),
                child: child,
              ),
            ),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: editorText(context, size: 11, line: 14),
            ),
          ],
        ),
      ),
    );
  }
}

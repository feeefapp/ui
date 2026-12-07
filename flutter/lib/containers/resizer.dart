import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../physics/motion_value.dart';
import '../physics/spring.dart';
import '../theme.dart';
import '../theme/color_mix.dart';
import '../theme/tokens.dart';

/// JavaScript's `Math.round`: halves round up (toward +∞), unlike Dart's `round()`.
double jsRound(double value) => (value + 0.5).floorToDouble();

/// The size a [Resizer] commits: [next] clamped to [min]–[max] and rounded like the web kit
/// (`Math.round`).
double resizedSize(double next, double min, double max) =>
    jsRound(next.clamp(min, max < min ? min : max));

/// What a [Resizer] lays out: the [size] to give the resizable side now (it tracks the pointer
/// while dragging and springs into bounds on release) and the [grip] to place on the boundary
/// (about 12 px wide, full height, around a hairline).
typedef ResizerBuilder = Widget Function(
  BuildContext context,
  double size,
  Widget grip,
);

/// One side of a layout the person can resize: a divider that is dragged, moved with the arrow
/// keys (Home and End go to the limits), reset by a double tap, and announced to screen readers as
/// an adjustable value. It owns the size, the spring and the grip; the layout around it is the
/// [builder]'s. [SplitView] resizes its list with it and [Scaffold] its end panel.
///
/// Controlled with [size] and [onSizeChange], or uncontrolled from [defaultSize]. The size
/// [onSizeChange] reports is always within [min]–[max] and whole.
class Resizer extends StatefulWidget {
  const Resizer({
    super.key,
    this.size,
    this.defaultSize = 360,
    this.onSizeChange,
    this.min = 280,
    this.max = 520,
    this.resizable = true,
    this.reverse = false,
    this.restingLine = true,
    this.step = 24,
    this.label = 'Resize',
    required this.builder,
  });

  /// Controlled size in px.
  final double? size;

  /// Initial size when uncontrolled; a double tap on the grip brings it back.
  final double defaultSize;

  /// Called when the grip is dragged or moved with the keyboard; persist it if you like.
  final ValueChanged<double>? onSizeChange;

  /// Smallest size.
  final double min;

  /// Largest size.
  final double max;

  /// Lets the grip be dragged and moved with the arrow keys. Off, it is only the hairline.
  final bool resizable;

  /// The side being resized lies at the far side of its grip, so moving the grip toward the start
  /// grows it (an end panel). Default: moving it toward the end grows it (a start column).
  final bool reverse;

  /// Draws the hairline at rest. Off, the grip is invisible until it is hovered, focused or
  /// dragged (a divider between two surfaces that already have edges).
  final bool restingLine;

  /// How far an arrow key or a screen reader's increase and decrease move the size.
  final double step;

  /// Accessible name of the grip.
  final String label;

  final ResizerBuilder builder;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DoubleProperty('size', size, defaultValue: null))
      ..add(DoubleProperty('defaultSize', defaultSize, defaultValue: 360.0))
      ..add(
        ObjectFlagProperty<ValueChanged<double>?>.has(
          'onSizeChange',
          onSizeChange,
        ),
      )
      ..add(DoubleProperty('min', min, defaultValue: 280.0))
      ..add(DoubleProperty('max', max, defaultValue: 520.0))
      ..add(
        FlagProperty(
          'resizable',
          value: resizable,
          ifFalse: 'fixed',
          defaultValue: true,
        ),
      )
      ..add(FlagProperty('reverse', value: reverse, ifTrue: 'reverse'))
      ..add(
        FlagProperty(
          'restingLine',
          value: restingLine,
          ifFalse: 'no resting line',
          defaultValue: true,
        ),
      )
      ..add(DoubleProperty('step', step, defaultValue: 24.0))
      ..add(StringProperty('label', label, defaultValue: 'Resize'))
      ..add(ObjectFlagProperty<ResizerBuilder>.has('builder', builder));
  }

  @override
  State<Resizer> createState() => _ResizerState();
}

class _ResizerState extends State<Resizer> {
  late double _local = widget.defaultSize;

  /// The size is a motion value: dragging tracks it, release springs it into bounds.
  late final _motion = MotionValue(_size, 0.5);
  late double _painted = _size;
  late final void Function() _unsubscribe;
  final _focus = FocusNode(debugLabel: 'Resize grip');
  bool _resizing = false, _hovered = false, _focused = false;
  double _start = 0, _dragged = 0;

  double get _size => widget.size ?? _local;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DoubleProperty('size', _size, unit: 'px'))
      ..add(DoubleProperty('painted', _painted, unit: 'px'))
      ..add(FlagProperty('resizing', value: _resizing, ifTrue: 'resizing'))
      ..add(FlagProperty('hovered', value: _hovered, ifTrue: 'hovered'))
      ..add(FlagProperty('focused', value: _focused, ifTrue: 'focused'));
  }

  @override
  void initState() {
    super.initState();
    _unsubscribe = _motion.subscribe((value) {
      if (mounted && jsRound(value) != _painted) {
        setState(() => _painted = jsRound(value));
      }
    });
  }

  @override
  void didUpdateWidget(Resizer old) {
    super.didUpdateWidget(old);
    if (!_motion.isAnimating && _motion.get() != _size) {
      _motion.set(_size);
      _painted = _size;
    }
  }

  @override
  void dispose() {
    _unsubscribe();
    _motion.stop();
    _focus.dispose();
    super.dispose();
  }

  double _commit(double next) {
    final clamped = resizedSize(next, widget.min, widget.max);
    if (widget.size == null) setState(() => _local = clamped);
    widget.onSizeChange?.call(clamped);
    return clamped;
  }

  void _step(double delta) {
    final target = _commit(_size + delta);
    _motion.animateTo(target, spring: Springs.snappy);
  }

  bool get _rtl => Directionality.of(context) == TextDirection.rtl;

  /// +1 when the pointer moving toward the right grows the size, -1 when it shrinks it.
  double get _sign => (_rtl ? -1.0 : 1.0) * (widget.reverse ? -1.0 : 1.0);

  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (!widget.resizable || event is KeyUpEvent) return KeyEventResult.ignored;
    final key = event.logicalKey;
    if (key == LogicalKeyboardKey.arrowLeft ||
        key == LogicalKeyboardKey.arrowRight) {
      final grow = (key == LogicalKeyboardKey.arrowRight) == (_sign > 0);
      _step(grow ? widget.step : -widget.step);
    } else if (key == LogicalKeyboardKey.home) {
      _step(widget.min - _size);
    } else if (key == LogicalKeyboardKey.end) {
      _step(widget.max - _size);
    } else {
      return KeyEventResult.ignored;
    }
    return KeyEventResult.handled;
  }

  Widget _grip(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final strong = _resizing || _focused;
    final lit = strong || (_hovered && widget.resizable);
    final lineWidth = lit ? 3.0 : (widget.restingLine ? 1.0 : 0.0);
    final lineColor = strong
        ? c.primary
        : _hovered && widget.resizable
        ? mixSrgb(c.primary, 0.55, c.line)
        : c.line;
    final line = Center(
      child: AnimatedContainer(
        duration: MotionTokens.durationFast,
        curve: MotionTokens.ease,
        width: lineWidth,
        color: lineColor,
      ),
    );
    if (!widget.resizable) return IgnorePointer(child: line);
    final step = widget.step;
    final up = resizedSize(_painted + step, widget.min, widget.max).round();
    final down = resizedSize(_painted - step, widget.min, widget.max).round();
    return Semantics(
      label: widget.label,
      value: '${_painted.round()}',
      increasedValue: '$up',
      decreasedValue: '$down',
      onIncrease: () => _step(step),
      onDecrease: () => _step(-step),
      child: Focus(
        focusNode: _focus,
        onKeyEvent: _onKey,
        onFocusChange: (focused) => setState(
          () => _focused =
              focused &&
              FocusManager.instance.highlightMode ==
                  FocusHighlightMode.traditional,
        ),
        child: MouseRegion(
          cursor: SystemMouseCursors.resizeColumn,
          onEnter: (_) => setState(() => _hovered = true),
          onExit: (_) => setState(() => _hovered = false),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            dragStartBehavior: DragStartBehavior.down,
            onDoubleTap: () => _step(widget.defaultSize - _size),
            onHorizontalDragStart: (_) {
              // A press focuses the grip, like the web kit's focusable separator.
              _focus.requestFocus();
              _motion.stop();
              _start = _motion.get();
              _dragged = 0;
              setState(() => _resizing = true);
            },
            onHorizontalDragUpdate: (details) {
              _dragged += details.delta.dx;
              final raw = _start + _sign * _dragged;
              _motion.set(rubberBandClamp(raw, widget.min, widget.max, 240));
            },
            onHorizontalDragEnd: (details) {
              setState(() => _resizing = false);
              final raw = _start + _sign * _dragged;
              final inside = raw >= widget.min && raw <= widget.max;
              final v = (details.primaryVelocity ?? 0) * _sign;
              final target = _commit(_motion.get());
              _motion.animateTo(
                target,
                spring: Springs.release,
                velocity: inside ? v : 0,
              );
            },
            onHorizontalDragCancel: () {
              if (!_resizing) return;
              setState(() => _resizing = false);
              _motion.animateTo(
                _commit(_motion.get()),
                spring: Springs.release,
              );
            },
            child: line,
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => MouseRegion(
    // The cursor stays a resize cursor for the whole drag, off the grip too.
    cursor: _resizing ? SystemMouseCursors.resizeColumn : MouseCursor.defer,
    child: widget.builder(context, _painted, _grip(context)),
  );
}

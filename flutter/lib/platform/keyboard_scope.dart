/// The on-screen keyboard as one value the whole app follows.
library;

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart' show PointerDeviceKind, kTouchSlop;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../physics/motion_value.dart' show onAnimationFrame;
import '../scroll/reveal.dart' show ScrollRevealPadding;
import 'keyboard_native.dart'
    if (dart.library.js_interop) 'keyboard_native_stub.dart';

/// Where the keyboard is: its [height] over the window's bottom edge, the [safeBottom] inset it
/// covers first (the home indicator), and whether the finger [dragging] it still decides its place.
@immutable
class KeyboardState {
  const KeyboardState({
    this.height = 0,
    this.safeBottom = 0,
    this.dragging = false,
  });

  final double height, safeBottom;
  final bool dragging;

  @override
  bool operator ==(Object other) =>
      other is KeyboardState &&
      other.height == height &&
      other.safeBottom == safeBottom &&
      other.dragging == dragging;

  @override
  int get hashCode => Object.hash(height, safeBottom, dragging);
}

/// Makes the keyboard behave natively everywhere below it. Put one inside the app's `builder`,
/// above the navigator:
///
/// * iOS: a finger scrolling a list down to the keyboard's top edge takes the keyboard with it, down
///   and back up, and lets go of it open or closed. The real keyboard moves (UIKit's own interactive
///   dismissal), and `MediaQuery.viewInsets` follows it on every frame, so a sheet, a dialog, a page
///   or a `Scaffold` that respects the insets rides on it with nothing to add.
/// * Android and phone browsers: scrolling a list hides the keyboard.
/// * Touch: a tap outside the field hides the keyboard; the field keeps its focus.
///
/// Desktop keeps Flutter's own behavior. Read [KeyboardScope.of] only to react to the
/// keyboard itself (a [TabView] gives its place to it).
class KeyboardScope extends StatefulWidget {
  const KeyboardScope({super.key, required this.child});

  final Widget child;

  /// Where the keyboard is, also where a parent already made room for it. All zero without a scope.
  static KeyboardState of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_Keyboard>()?.state ??
      const KeyboardState();

  /// Stands in for the native keyboard in tests.
  @visibleForTesting
  static double Function()? debugHeight;

  @override
  State<KeyboardScope> createState() => _KeyboardScopeState();
}

class _KeyboardScopeState extends State<KeyboardScope> {
  /// How tall the keyboard is right now. Null where the finger can't drag it.
  double Function()? _read;

  /// The inset the engine reports: its own guess of UIKit's animation, a little late, and the resting
  /// height as long as the finger moves the keyboard.
  double _engine = 0;

  /// The real height, from the keyboard's first move until it rests.
  double? _live;

  /// The finger moved it since it last rested.
  bool _dragged = false;

  /// Frames since it last moved.
  int _still = 0;

  /// The fingers on the screen and where each came down.
  final _fingers = <int, Offset>{};

  /// A finger moved since the first came down: lifting it is no tap.
  bool _moved = false;

  /// The scroll view the finger moves.
  ScrollPosition? _scroll;
  void Function()? _stopWatch;

  static bool get _mobile =>
      (defaultTargetPlatform == TargetPlatform.iOS ||
      defaultTargetPlatform == TargetPlatform.android);

  @override
  void initState() {
    super.initState();
    // The native view is there from the first frame on.
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      _read = KeyboardScope.debugHeight ?? await attachKeyboard();
    });
  }

  @override
  void dispose() {
    _stopWatch?.call();
    super.dispose();
  }

  void _onDown(PointerDownEvent event) {
    if (!_mobile || event.kind == PointerDeviceKind.mouse) return;
    if (_fingers.isEmpty) {
      _scroll = null;
      _moved = false;
      if (_read != null) followFinger(false);
    }
    _fingers[event.pointer] = event.position;
  }

  void _onMove(PointerMoveEvent event) {
    final start = _fingers[event.pointer];
    if (start != null && (event.position - start).distance > kTouchSlop) {
      _moved = true;
    }
  }

  void _onUp(PointerEvent event) => _fingers.remove(event.pointer);

  /// The first move of a scroll view under the finger. A drag that moves something else (a sheet
  /// pulled down by its content) scrolls nothing, so the keyboard stays.
  bool _onScroll(ScrollNotification scroll) {
    if (_fingers.isEmpty || _scroll != null) return false;
    final drag = switch (scroll) {
      ScrollUpdateNotification(:final dragDetails) => dragDetails,
      OverscrollNotification(:final dragDetails) => dragDetails,
      _ => null,
    };
    final context = scroll.context;
    if (drag == null ||
        context == null ||
        scroll.metrics.axis != Axis.vertical ||
        _inField(context)) {
      return false;
    }
    _scroll = Scrollable.maybeOf(context)?.position;
    if (_read != null) {
      if (_engine <= 0) return false;
      followFinger(true);
      _follow();
    } else if ((kIsWeb || defaultTargetPlatform == TargetPlatform.android) &&
        _editing) {
      _hide();
    }
    return false;
  }

  void _follow() {
    _still = 0;
    _stopWatch ??= onAnimationFrame(_watch);
  }

  /// Every frame from the first sign of a move until the keyboard rests.
  void _watch(double _) {
    final height = _read?.call() ?? -1;
    if (height < 0 || height == (_live ?? _engine)) {
      if (_fingers.isEmpty && ++_still > 30) {
        _stopWatch?.call();
        _stopWatch = null;
        if (_live != null) {
          setState(() {
            _live = null;
            _dragged = false;
          });
        }
      }
      return;
    }
    _still = 0;
    final scroll = _scroll;
    // A list that hangs from its bottom edge (a chat) already moves with the keyboard: without this
    // it would move twice, for the finger and for the room.
    if (_fingers.isNotEmpty && scroll != null) {
      _dragged = true;
      if (scroll.hasPixels && scroll.axisDirection == AxisDirection.up) {
        scroll.correctBy(height - (_live ?? _engine));
      }
    }
    _rise(height);
    setState(() => _live = height);
  }

  /// Keeps the focused field in view as the keyboard rises over it to [height]. The field does so
  /// itself, but by the engine's inset, when the real keyboard is still on its way.
  void _rise(double height) {
    if (_dragged || height <= (_live ?? _engine)) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final field = FocusManager.instance.primaryFocus?.context
          ?.findAncestorStateOfType<EditableTextState>();
      if (field == null) return;
      // No selection yet (-1) counts as the start.
      final caret = TextPosition(
        offset: math.max(0, field.textEditingValue.selection.extentOffset),
      );
      final box = field.renderEditable;
      box.showOnScreen(
        // Clear of the floats over the page or sheet too (its Save button).
        rect:
            (field.widget.scrollPadding +
                    EdgeInsets.only(
                      bottom: ScrollRevealPadding.of(field.context).bottom,
                    ))
                .resolve(TextDirection.ltr)
                .inflateRect(box.getLocalRectForCaret(caret)),
      );
    });
  }

  /// Whether [context] is inside a text field (its own scroll view, its focus node).
  static bool _inField(BuildContext context) =>
      context.findAncestorStateOfType<EditableTextState>() != null;

  static bool get _editing {
    final focused = FocusManager.instance.primaryFocus?.context;
    return focused != null && _inField(focused);
  }

  static void _hide() =>
      unawaited(SystemChannels.textInput.invokeMethod<void>('TextInput.hide'));

  /// A touch outside waits for its release, and only a tap counts.
  late final _tapOutside = <Type, Action<Intent>>{
    EditableTextTapOutsideIntent: CallbackAction<EditableTextTapOutsideIntent>(
      onInvoke: (intent) {
        if (intent.pointerDownEvent.kind != PointerDeviceKind.touch) {
          intent.focusNode.unfocus();
        }
        return null;
      },
    ),
    EditableTextTapUpOutsideIntent:
        CallbackAction<EditableTextTapUpOutsideIntent>(
          onInvoke: (intent) {
            if (_moved ||
                intent.pointerUpEvent.kind != PointerDeviceKind.touch) {
              return null;
            }
            // Not when the tap moved the focus to another field: the keyboard stays for it.
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (FocusManager.instance.primaryFocus == intent.focusNode) {
                _hide();
              }
            });
            return null;
          },
        ),
  };

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    if (_engine != media.viewInsets.bottom) {
      final height = _read?.call() ?? -1;
      if (height >= 0) {
        // Not one frame of the engine's guess.
        _rise(height);
        _live = height;
        _follow();
      }
      _engine = media.viewInsets.bottom;
    }
    final live = _live;
    final height = live == null
        ? _engine
        : live < 0.5
        ? 0.0
        : live;
    final safe = media.viewPadding.bottom;
    Widget child = _Keyboard(
      state: KeyboardState(
        height: height,
        safeBottom: safe,
        dragging: _dragged && height > 0,
      ),
      child: MediaQuery(
        data: live == null
            ? media
            : media.copyWith(
                viewInsets: media.viewInsets.copyWith(bottom: height),
                padding: media.padding.copyWith(
                  bottom: math.max(0, safe - height),
                ),
              ),
        child: widget.child,
      ),
    );
    if (_mobile) {
      child = Actions(actions: _tapOutside, child: child);
    }
    return Listener(
      onPointerDown: _onDown,
      onPointerMove: _onMove,
      onPointerUp: _onUp,
      onPointerCancel: _onUp,
      child: NotificationListener<ScrollNotification>(
        onNotification: _onScroll,
        child: child,
      ),
    );
  }
}

class _Keyboard extends InheritedWidget {
  const _Keyboard({required this.state, required super.child});

  final KeyboardState state;

  @override
  bool updateShouldNotify(_Keyboard old) => old.state != state;
}

/// Ends [child] at the keyboard's top edge and tells it so: no inset is left for it to add.
class KeyboardInset extends StatelessWidget {
  const KeyboardInset({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
    // Always there, also at 0, so the tree does not change as the keyboard opens.
    padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
    child: MediaQuery.removeViewInsets(
      context: context,
      removeBottom: true,
      child: child,
    ),
  );
}

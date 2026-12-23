// The private pieces of the viewer say what they are; only the public API describes itself.
// ignore_for_file: diagnostic_describe_all_properties

import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../glass/container.dart' show GlassBar;
import '../i18n/i18n.dart';
import '../icons/lucide.dart';
import '../physics/motion_value.dart';
import '../physics/spring.dart';
import '../primitives/button.dart';
import '../theme.dart';

/// A picture or a video [showMediaViewer] can show.
@immutable
class MediaViewerItem {
  const MediaViewerItem({
    required this.id,
    required this.label,
    required WidgetBuilder this.builder,
    this.size,
    this.title,
    this.subtitle,
    this.caption,
    this.controls,
  }) : image = null,
       placeholder = null;

  /// A picture. Without a [size] it takes the picture's own once it is read.
  const MediaViewerItem.image({
    required this.id,
    required this.label,
    required ImageProvider this.image,
    this.placeholder,
    this.size,
    this.title,
    this.subtitle,
    this.caption,
  }) : builder = null,
       controls = null;

  /// Ties the item to the [MediaViewerSource] it grows out of and goes back to.
  final Object id;

  /// What it is, for screen readers.
  final String label;

  /// Fills the box it is given. [MediaViewerActive.of] tells whether it is the item on screen.
  final WidgetBuilder? builder;

  /// The picture, and what is shown until it is here (a blurred preview).
  final ImageProvider? image;
  final Widget? placeholder;

  /// Its own width and height; only their ratio matters. Unknown, it gets the whole view.
  final Size? size;

  /// Who sent it and when, in the top bar.
  final String? title, subtitle;

  /// Words under it.
  final String? caption;

  /// A row over the bottom edge that hides with the bars (a video's timeline).
  final WidgetBuilder? controls;
}

/// Whether the item around it is the one on screen: a video plays only then.
class MediaViewerActive extends InheritedWidget {
  const MediaViewerActive({
    super.key,
    required this.active,
    required super.child,
  });
  final bool active;

  static bool of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<MediaViewerActive>()?.active ??
      false;

  @override
  bool updateShouldNotify(MediaViewerActive old) => old.active != active;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(FlagProperty('active', value: active, ifTrue: 'active'));
  }
}

/// The thumbnail of a [MediaViewerItem] on the page. The viewer grows out of it, and closing puts
/// the picture back in it.
class MediaViewerSource extends StatefulWidget {
  const MediaViewerSource({
    super.key,
    required this.id,
    this.radius = 0,
    required this.child,
  });

  final Object id;

  /// Corner radius the thumbnail is drawn with.
  final double radius;
  final Widget child;

  static final _sources = <_MediaViewerSourceState>[];

  /// The newest thumbnail of [id] that is on the screen.
  static _MediaViewerSourceState? _of(Object id) => _sources.reversed
      .where((s) => s.widget.id == id && s._rect != null)
      .firstOrNull;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<Object>('id', id))
      ..add(DoubleProperty('radius', radius));
  }

  @override
  State<MediaViewerSource> createState() => _MediaViewerSourceState();
}

class _MediaViewerSourceState extends State<MediaViewerSource> {
  bool _hidden = false;

  @override
  void initState() {
    super.initState();
    MediaViewerSource._sources.add(this);
  }

  @override
  void dispose() {
    MediaViewerSource._sources.remove(this);
    super.dispose();
  }

  // The picture is in one place at a time.
  void _hide(bool hidden) {
    if (mounted && _hidden != hidden) setState(() => _hidden = hidden);
  }

  /// Where it is on the screen; null when it is scrolled away.
  Rect? get _rect {
    final box = context.findRenderObject();
    if (box is! RenderBox || !box.hasSize || !box.attached) return null;
    final rect = box.localToGlobal(Offset.zero) & box.size;
    final view = Offset.zero & MediaQuery.sizeOf(context);
    return rect.overlaps(view) ? rect : null;
  }

  @override
  Widget build(BuildContext context) => Visibility(
    visible: !_hidden,
    maintainState: true,
    maintainAnimation: true,
    maintainSize: true,
    maintainSemantics: true,
    maintainInteractivity: true,
    child: widget.child,
  );
}

/// Shows [items] over the whole screen, like the photo library of a phone: the picture grows out of
/// its [MediaViewerSource]; a swipe goes to the next one; a pinch, a double tap or the wheel zooms;
/// a tap hides the bars; a pull down (or Escape, or the close button) puts it back.
///
/// [actions] end the top bar for the item on screen. Completes when it is closed.
Future<void> showMediaViewer(
  BuildContext context, {
  required List<MediaViewerItem> items,
  int index = 0,
  List<Widget> Function(BuildContext context, MediaViewerItem item)? actions,
}) {
  assert(items.isNotEmpty, 'Nothing to show');
  final reduced = reducedMotionOf(context);
  final theme = ThemeProvider.of(context).config;
  final strings = I18n.of(context);
  final opener = context.findAncestorStateOfType<_MediaViewerSourceState>();
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder<void>(
      opaque: false,
      // The viewer runs its own way in and out.
      transitionDuration: Duration.zero,
      reverseTransitionDuration: Duration.zero,
      pageBuilder: (context, _, _) => I18nProvider.carry(
        strings,
        // Always dark, as pictures are looked at.
        child: ThemeProvider(
          config: theme,
          brightness: Brightness.dark,
          child: _MediaViewer(
            items: items,
            initial: index,
            actions: actions,
            reduced: reduced,
            opener: opener,
          ),
        ),
      ),
    ),
  );
}

class _MediaViewer extends StatefulWidget {
  const _MediaViewer({
    required this.items,
    required this.initial,
    required this.actions,
    required this.reduced,
    required this.opener,
  });
  final List<MediaViewerItem> items;
  final int initial;
  final List<Widget> Function(BuildContext, MediaViewerItem)? actions;
  final bool reduced;

  /// The thumbnail that was pressed, when it is known: the same picture may be on the page twice.
  final _MediaViewerSourceState? opener;

  @override
  State<_MediaViewer> createState() => _MediaViewerState();
}

class _MediaViewerState extends State<_MediaViewer> {
  static const _gap = 20.0, _maxZoom = 5.0, _tapZoom = 2.5;

  late int _index = widget.initial;
  late final _pages = PageController(initialPage: widget.initial);
  final _focus = FocusNode(debugLabel: 'media viewer');

  /// 0 = in its thumbnail, 1 = on the screen.
  final _open = MotionValue(0);

  /// The pull that closes it.
  final _pullX = MotionValue(0, 0.5), _pullY = MotionValue(0, 0.5);
  final _tick = ValueNotifier(0);
  final _zoom = TransformationController();
  late final _subs = [
    _open.subscribe((_) => _tick.value++),
    _pullX.subscribe((_) => _tick.value++),
    _pullY.subscribe((_) => _tick.value++),
  ];

  /// Where the picture was let go, as it leaves.
  Rect? _from;
  bool _bars = true, _closing = false, _zoomed = false;
  Offset _tap = Offset.zero;
  Size _view = Size.zero;
  _MediaViewerSourceState? _hidden;

  MediaViewerItem get _item => widget.items[_index];

  @override
  void initState() {
    super.initState();
    _subs.length; // subscribed
    _zoom.addListener(_onZoom);
    // Where it starts, from the first frame; hidden once the viewer covers it.
    _hidden = _source();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _hideSource();
      unawaited(
        _open.animateTo(1, spring: Springs.smooth, instant: widget.reduced),
      );
    });
  }

  @override
  void dispose() {
    for (final off in _subs) {
      off();
    }
    for (final value in [_open, _pullX, _pullY]) {
      value.stop();
    }
    _hidden?._hide(false);
    _pages.dispose();
    _focus.dispose();
    _zoom.dispose();
    _tick.dispose();
    super.dispose();
  }

  /// Sizes of pictures that came without one.
  final _sizes = <Object, Size>{};

  /// Reads the size of the item at [index]; at once for a picture the page already shows.
  void _measure(int index) {
    if (index < 0 || index >= widget.items.length) return;
    final item = widget.items[index], image = item.image;
    if (image == null || item.size != null || _sizes.containsKey(item.id)) {
      return;
    }
    final stream = image.resolve(createLocalImageConfiguration(context));
    late final ImageStreamListener listener;
    listener = ImageStreamListener((info, now) {
      _sizes[item.id] = Size(
        info.image.width.toDouble(),
        info.image.height.toDouble(),
      );
      info.dispose();
      stream.removeListener(listener);
      if (!now && mounted) setState(() {});
    }, onError: (_, _) => stream.removeListener(listener));
    stream.addListener(listener);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    for (final near in const [0, 1, -1]) {
      _measure(_index + near);
    }
  }

  _MediaViewerSourceState? _source() {
    final opener = widget.opener;
    return opener != null && opener.mounted && opener.widget.id == _item.id
        ? opener
        : MediaViewerSource._of(_item.id);
  }

  void _hideSource() {
    final source = _source();
    if (source != _hidden) _hidden?._hide(false);
    _hidden = source?.._hide(true);
  }

  void _onZoom() {
    final zoomed = _zoom.value.getMaxScaleOnAxis() > 1.01;
    if (zoomed != _zoomed) setState(() => _zoomed = zoomed);
  }

  void _onPage(int index) {
    setState(() => _index = index);
    _zoom.value = Matrix4.identity();
    _measure(index - 1);
    _measure(index);
    _measure(index + 1);
    _hideSource();
  }

  void _go(int step) {
    final next = _index + step;
    if (next < 0 || next >= widget.items.length || _closing) return;
    if (widget.reduced) return _pages.jumpToPage(next);
    unawaited(
      _pages.animateToPage(
        next,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOutCubic,
      ),
    );
  }

  void _doubleTap() {
    if (_zoomed) {
      _zoom.value = Matrix4.identity();
      return;
    }
    _zoom.value = Matrix4.identity()
      ..translateByDouble(_tap.dx, _tap.dy, 0, 1)
      ..scaleByDouble(_tapZoom, _tapZoom, 1, 1)
      ..translateByDouble(-_tap.dx, -_tap.dy, 0, 1);
  }

  /// The largest box of [item]'s shape in the view.
  Rect _fitted(MediaViewerItem item) {
    final size = item.size ?? _sizes[item.id];
    if (size == null || size.isEmpty) return Offset.zero & _view;
    final fit = applyBoxFit(BoxFit.contain, size, _view).destination;
    return Alignment.center.inscribe(fit, Offset.zero & _view);
  }

  /// How far the pull is to closing it, 0 to 1.
  double get _pulled =>
      (_pullY.get().abs() / math.max(1, _view.height * 0.5)).clamp(0.0, 1.0);

  Rect _placed(Rect rect) {
    final scale = 1 - 0.35 * _pulled;
    return Rect.fromCenter(
      center: rect.center + Offset(_pullX.get(), _pullY.get()),
      width: rect.width * scale,
      height: rect.height * scale,
    );
  }

  void _pull(DragUpdateDetails d) {
    _pullX.set(_pullX.get() + d.delta.dx);
    _pullY.set(_pullY.get() + d.delta.dy);
  }

  void _release(DragEndDetails d) {
    final speed = d.velocity.pixelsPerSecond;
    final away =
        projectMomentum(_pullY.get(), speed.dy, 0.99).abs() > 140 &&
        speed.dy * _pullY.get() >= 0;
    if (away) {
      unawaited(_close());
      return;
    }
    _pullX.animateTo(0, spring: Springs.release, velocity: speed.dx);
    _pullY.animateTo(0, spring: Springs.release, velocity: speed.dy);
  }

  Future<void> _close() async {
    if (_closing) return;
    // From where it is now, zoomed or pulled.
    final now = MatrixUtils.transformRect(_zoom.value, _placed(_fitted(_item)));
    setState(() {
      _closing = true;
      _from = now;
    });
    _pullX.stop();
    _pullY.stop();
    _zoom.value = Matrix4.identity();
    await _open.animateTo(
      0,
      spring: const Spring(duration: 0.38, bounce: 0),
      instant: widget.reduced,
    );
    if (!mounted) return;
    _hidden?._hide(false);
    _hidden = null;
    Navigator.of(context).pop();
  }

  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is KeyUpEvent) return KeyEventResult.ignored;
    final ahead = Directionality.of(context) == TextDirection.ltr ? 1 : -1;
    switch (event.logicalKey) {
      case LogicalKeyboardKey.escape:
        _close();
      case LogicalKeyboardKey.arrowRight:
        _go(ahead);
      case LogicalKeyboardKey.arrowLeft:
        _go(-ahead);
      default:
        return KeyEventResult.ignored;
    }
    return KeyEventResult.handled;
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: _closing,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) _close();
    },
    child: Focus(
      focusNode: _focus,
      autofocus: true,
      onKeyEvent: _onKey,
      child: LayoutBuilder(
        builder: (context, box) {
          _view = box.biggest;
          return ListenableBuilder(
            listenable: _tick,
            builder: (context, _) => _frame(context),
          );
        },
      ),
    ),
  );

  Widget _frame(BuildContext context) {
    final t = _open.get().clamp(0.0, 1.0);
    final bars = _bars && !_closing && _pulled < 0.02;
    return Stack(
      fit: StackFit.expand,
      children: [
        ColoredBox(color: Color.fromRGBO(0, 0, 0, t * _backed)),
        GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => setState(() => _bars = !_bars),
          onDoubleTapDown: (d) => _tap = d.localPosition,
          onDoubleTap: _doubleTap,
          onVerticalDragUpdate: _zoomed || _closing ? null : _pull,
          onVerticalDragEnd: _zoomed || _closing ? null : _release,
          child: OverflowBox(
            maxWidth: _view.width + _gap,
            child: PageView.builder(
              controller: _pages,
              clipBehavior: Clip.none,
              physics: _zoomed || _closing || widget.items.length < 2
                  ? const NeverScrollableScrollPhysics()
                  : null,
              scrollBehavior: const _MediaScroll(),
              onPageChanged: _onPage,
              itemCount: widget.items.length,
              itemBuilder: (context, i) => Padding(
                padding: const EdgeInsets.symmetric(horizontal: _gap / 2),
                child: _page(context, i, t),
              ),
            ),
          ),
        ),
        _Bars(
          shown: bars,
          item: _item,
          index: _index,
          count: widget.items.length,
          actions: widget.actions?.call(context, _item) ?? const [],
          onClose: _close,
          onGo: _go,
        ),
      ],
    );
  }

  /// What the pull leaves of the black behind it, kept as it closes.
  double get _backed => 1 - 0.8 * _pulled;

  Widget _page(BuildContext context, int i, double t) {
    final item = widget.items[i];
    final here = i == _index;
    final fitted = _fitted(item);
    var rect = fitted;
    var radius = 0.0, opacity = 1.0;
    if (here) {
      rect = _from ?? _placed(fitted);
      if (t < 1) {
        final source = _hidden, home = source?._rect;
        if (home == null) {
          // Nothing to go back to: it fades where it is.
          opacity = t;
          rect = Rect.fromCenter(
            center: rect.center,
            width: rect.width * (0.9 + 0.1 * t),
            height: rect.height * (0.9 + 0.1 * t),
          );
        } else {
          rect = Rect.lerp(home, rect, t)!;
          radius = lerpDouble(source!.widget.radius, 0, t)!;
        }
      }
    }
    final image = item.image;
    Widget child = MediaViewerActive(
      active: here && !_closing,
      child: image == null
          ? Builder(builder: item.builder!)
          : _Picture(image: image, placeholder: item.placeholder),
    );
    // Laid out at one shape and cropped, so a thumbnail's crop opens up as it grows.
    child = FittedBox(
      fit: BoxFit.cover,
      clipBehavior: Clip.hardEdge,
      child: SizedBox.fromSize(size: fitted.size, child: child),
    );
    if (radius > 0) {
      child = ClipPath(
        clipper: ShapeBorderClipper(shape: SuperellipseBorder(radius: radius)),
        child: child,
      );
    }
    child = Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned.fromRect(
          rect: rect,
          child: Opacity(
            opacity: opacity,
            child: Semantics(image: true, label: item.label, child: child),
          ),
        ),
      ],
    );
    return InteractiveViewer(
      transformationController: here ? _zoom : null,
      maxScale: _maxZoom,
      minScale: 1,
      panEnabled: _zoomed,
      scaleEnabled: here && !_closing,
      clipBehavior: Clip.none,
      child: child,
    );
  }
}

class _Picture extends StatelessWidget {
  const _Picture({required this.image, required this.placeholder});
  final ImageProvider image;
  final Widget? placeholder;

  @override
  Widget build(BuildContext context) => Image(
    image: image,
    fit: BoxFit.contain,
    gaplessPlayback: true,
    excludeFromSemantics: true,
    frameBuilder: (context, child, frame, now) => Stack(
      fit: StackFit.expand,
      children: [if (frame == null) ?placeholder, child],
    ),
    errorBuilder: (context, _, _) =>
        const Center(child: LucideImageOff(size: 32, color: Color(0x99FFFFFF))),
  );
}

/// Mice swipe too.
class _MediaScroll extends ScrollBehavior {
  const _MediaScroll();
  @override
  Set<PointerDeviceKind> get dragDevices => PointerDeviceKind.values.toSet();
  @override
  Widget buildScrollbar(BuildContext _, Widget child, ScrollableDetails _) =>
      child;
}

/// What floats over the picture: close, whose it is and its actions on top; the caption and a
/// video's timeline at the bottom; arrows at the sides where there is a pointer.
class _Bars extends StatelessWidget {
  const _Bars({
    required this.shown,
    required this.item,
    required this.index,
    required this.count,
    required this.actions,
    required this.onClose,
    required this.onGo,
  });
  final bool shown;
  final MediaViewerItem item;
  final int index, count;
  final List<Widget> actions;
  final VoidCallback onClose;
  final ValueChanged<int> onGo;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final safe = MediaQuery.paddingOf(context);
    final caption = item.caption, controls = item.controls;
    final subtitle = [
      ?item.subtitle,
      if (count > 1) t('lab.media.count', {'index': index + 1, 'count': count}),
    ].join(' · ');
    const shade = [Color(0x99000000), Color(0x00000000)];
    Widget arrow(int step) {
      final end = step > 0;
      final rtl = Directionality.of(context) == TextDirection.rtl;
      return PositionedDirectional(
        start: end ? null : 16,
        end: end ? 16 : null,
        top: 0,
        bottom: 0,
        child: Center(
          child: IconButton(
            variant: ButtonVariant.elevated,
            ariaLabel: t(end ? 'lab.media.next' : 'lab.media.previous'),
            onClick: () => onGo(step),
            icon: end != rtl
                ? const LucideChevronRight()
                : const LucideChevronLeft(),
          ),
        ),
      );
    }

    return IgnorePointer(
      ignoring: !shown,
      child: AnimatedOpacity(
        opacity: shown ? 1 : 0,
        duration: motionFade(
          motionOf(context),
          const Duration(milliseconds: 160),
        ),
        child: DefaultTextStyle.merge(
          style: const TextStyle(color: Color(0xFFFFFFFF)),
          child: Stack(
            children: [
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                child: DecoratedBox(
                  decoration: const BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: shade,
                    ),
                  ),
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(
                      12 + safe.left,
                      12 + safe.top,
                      12 + safe.right,
                      28,
                    ),
                    child: GlassBar(
                      child: Row(
                        spacing: 12,
                        children: [
                          IconButton(
                            variant: ButtonVariant.elevated,
                            ariaLabel: t('lab.common.close'),
                            onClick: onClose,
                            icon: const LucideX(),
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                if (item.title case final title?)
                                  Text(
                                    title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 15,
                                      height: 20 / 15,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                if (subtitle.isNotEmpty)
                                  Text(
                                    subtitle,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      height: 16 / 12,
                                      color: Color(0xB3FFFFFF),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          ...actions,
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              if (caption != null || controls != null)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  child: DecoratedBox(
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.bottomCenter,
                        end: Alignment.topCenter,
                        colors: shade,
                      ),
                    ),
                    child: Padding(
                      padding: EdgeInsets.fromLTRB(
                        16 + safe.left,
                        32,
                        16 + safe.right,
                        16 + safe.bottom,
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        spacing: 12,
                        children: [
                          if (caption != null)
                            Text(
                              caption,
                              maxLines: 4,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontSize: 15,
                                height: 21 / 15,
                              ),
                            ),
                          if (controls != null) Builder(builder: controls),
                        ],
                      ),
                    ),
                  ),
                ),
              if (MediaQuery.sizeOf(context).width >= 720) ...[
                if (index > 0) arrow(-1),
                if (index < count - 1) arrow(1),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

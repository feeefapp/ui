import 'dart:convert';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../pixel_art.dart';
import '../glass/container.dart';
import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../layout/size_reporter.dart';
import '../primitives/button.dart';
import '../primitives/touch_target.dart';
import '../scaffold.dart';
import '../theme.dart';
import '../theme/color_mix.dart';
import '../theme/surfaces.dart';
import '../theme/tokens.dart' show MotionTokens;
import 'board_utils.dart';
import 'freeform_frame.dart';
import 'types.dart';
import 'image_url_metadata.dart';

/// Room taken by floating chrome on each edge of the board, in pixels.
typedef Insets = ({double top, double right, double bottom, double left});

/// One take on the board, in world coordinates.
class FreeformCard implements FrameCard {
  const FreeformCard({
    required this.take,
    required this.x,
    required this.y,
    required this.w,
    required this.h,
    required this.number,
  });
  final ImageTake take;
  @override
  final double x;
  final double y;
  @override
  final double w;
  final double h;

  /// 1-based version number, oldest first.
  final int number;
}

/// World height of every card; widths follow each image's proportions.
const double cardHeight = 560;
const double _gap = 72;
const double _minScale = 0.08;
const double _maxScale = 4;
const double _scenePadding = 16;

/// Layer tiles above a card: their height as a share of the card's, and the space between.
const double _tileShare = 0.24;
const double _tileGap = 14;
const double _tileLift = 36;

/// One layer tile, in world coordinates.
typedef TileRect = ({double x, double y, double w, double h});

/// Tiles of a card's layer stack in one row above it, centred on the card.
List<TileRect> layoutTiles(FreeformCard card, int count) {
  final h = _jsRound(card.h * _tileShare);
  final w = _jsRound(h * (card.w / card.h));
  final row = count * w + (count - 1) * _tileGap;
  final x0 = card.x + (card.w - row) / 2;
  return [
    for (var i = 0; i < count; i++)
      (
        x: _jsRound(x0 + i * (w + _tileGap)),
        y: card.y - _tileLift - h,
        w: w,
        h: h,
      ),
  ];
}

/// Work that takes Google a minute or more: layers, cut-outs, and 4K/8K output.
bool _slowTake(ImageTake take) =>
    take.operation == ImageOperation.layers ||
    take.operation == ImageOperation.split ||
    take.operation == ImageOperation.objects ||
    take.options.imageSize == '4K' ||
    take.options.imageSize == '8K';

/// A model id as a card label: its last path segment, words capitalised
/// (`google/nano-banana-3` → `Nano Banana 3`).
String humanModel(String id) {
  final tail = id.split('/').last;
  return (tail.isEmpty ? id : tail)
      .replaceAll(RegExp('[-_]+'), ' ')
      .replaceAllMapped(RegExp(r'\b[a-z]'), (m) => m.group(0)!.toUpperCase())
      .trim();
}

double _clamp(double v, double min, double max) =>
    math.min(max, math.max(min, v));

/// JavaScript `Math.round`: halves go up.
double _jsRound(double value) => (value + 0.5).floorToDouble();

/// Lays the versions out left to right, oldest first, centred on the origin row. [takes] are
/// newest first; [ratios] are measured image proportions by take id.
List<FreeformCard> layoutCards(
  List<ImageTake> takes,
  Map<String, double> ratios,
) {
  var x = 0.0;
  final cards = <FreeformCard>[];
  for (final (i, take) in takes.reversed.indexed) {
    final ratio = _clamp(
      ratios[take.id] ??
          ImageUrlMetadata.parse(take.fileUrl)?.aspectRatio ??
          stageRatio(null, take.options),
      1 / 100,
      100,
    );
    final w = _jsRound(cardHeight * ratio);
    cards.add(
      FreeformCard(
        take: take,
        x: x,
        y: -cardHeight / 2,
        w: w,
        h: cardHeight,
        number: i + 1,
      ),
    );
    x += w + _gap;
  }
  return cards;
}

/// Scale and offset that fit a world rect into the visible area between floating panels.
FrameView fitView(
  ({double x, double y, double w, double h}) rect,
  ({double w, double h}) viewport,
  Insets insets, [
  double padding = 28,
  double maxScale = 1,
]) {
  final availW = math.max(
    120.0,
    viewport.w - insets.left - insets.right - padding * 2,
  );
  final availH = math.max(
    120.0,
    viewport.h - insets.top - insets.bottom - padding * 2,
  );
  final scale = _clamp(
    math.min(math.min(availW / rect.w, availH / rect.h), maxScale),
    _minScale,
    _maxScale,
  );
  final cx = insets.left + padding + availW / 2;
  final cy = insets.top + padding + availH / 2;
  return FrameView(
    scale: scale,
    x: cx - (rect.x + rect.w / 2) * scale,
    y: cy - (rect.y + rect.h / 2) * scale,
  );
}

/// An image for a take's `fileUrl`: `data:` URLs with base64 raster data decode in memory,
/// anything else loads over the network. (SVG data URLs need a host [FreeformBoard.imageBuilder].)
ImageProvider imageProviderFor(String url) {
  if (url.startsWith('data:')) {
    final comma = url.indexOf(',');
    final header = comma < 0 ? '' : url.substring(5, comma);
    if (comma >= 0 && header.endsWith(';base64')) {
      return MemoryImage(base64Decode(url.substring(comma + 1)));
    }
  }
  return NetworkImage(url);
}

/// A starter prompt on the empty board.
typedef BoardStarter = ({String label, String prompt});

/// Freeform-style board: an endless dotted canvas behind every panel: the twin of
/// `FreeformBoard` in `@feeef.dev/ui/image/freeform-board`. Versions sit side by side; the
/// selected one glides into the free area between the floating panels. Drag to pan, scroll to
/// pan, pinch or ⌘/Ctrl+scroll to zoom, double-click a card to fit it.
class FreeformBoard extends StatefulWidget {
  const FreeformBoard({
    super.key,
    this.embedded = false,
    required this.takes,
    required this.selectedId,
    required this.onSelect,
    required this.insets,
    required this.now,
    required this.signedIn,
    required this.starters,
    required this.onStarter,
    required this.onRetry,
    required this.onRemove,
    this.emptyContent,
    this.emptyScene,
    this.imageBuilder,
    this.imageRatios = const {},
    this.layersOf,
    this.layerImageBuilder,
    this.modelLabel,
  });

  /// Kept for parity with the web kit, where a board without it covers the whole window
  /// (`position: fixed`). A Flutter widget can't leave its parent: the board always fills it.
  final bool embedded;

  /// Versions to show, newest first; they are laid out oldest to newest, left to right.
  final List<ImageTake> takes;

  /// The selected take; the board glides it into view. Defaults to the newest.
  final String? selectedId;

  /// Called with a take id when its card is clicked (not dragged).
  final ValueChanged<String> onSelect;

  /// Room taken by floating chrome on each edge, in pixels; cards fit between them.
  final Insets insets;

  /// Current time in ms since the epoch, for the elapsed timer on pending cards. Tick it while
  /// work runs.
  final int now;

  /// Picks the empty-board hint for signed-in or signed-out users.
  final bool signedIn;

  /// Starter prompts on the empty board.
  final List<BoardStarter> starters;

  /// Called with the prompt of the starter the user clicked.
  final ValueChanged<String> onStarter;

  /// Called from a failed card's "Try again".
  final ValueChanged<ImageTake> onRetry;

  /// Called from a failed card's "Remove".
  final ValueChanged<ImageTake> onRemove;

  /// Replaces the default welcome with content fixed to the viewport.
  final Widget? emptyContent;

  /// Interactive content at the world origin. The board fits its measured bounds on entry and resize.
  final ({double maxWidth, Widget child})? emptyScene;

  /// Draws a completed take instead of loading its `fileUrl` (for images the host already holds,
  /// or formats Flutter can't decode, such as SVG). Its card keeps the take's aspect ratio.
  final Widget Function(BuildContext context, ImageTake take)? imageBuilder;

  /// Decoded dimensions supplied by hosts rendering authenticated/memory images.
  /// Custom builders cannot be probed by NetworkImage; these ratios keep layout truthful.
  final Map<String, double> imageRatios;

  /// A take shown as layers (SVG layering, a layer split, object cut-outs): tiles above its card
  /// that select a layer or hide it from the card's picture, opened and closed from under the card.
  final BoardLayerStack? Function(ImageTake take)? layersOf;

  /// Draws a layer tile's or a stacked card's picture from its URL (files the host must load
  /// itself, SVG). It fills its box, contained. Defaults to [imageProviderFor].
  final Widget Function(BuildContext context, String url)? layerImageBuilder;

  /// Display name of a take's model for its card label ("{model} #{n}"). Defaults to a tidied id.
  final String? Function(String modelId)? modelLabel;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(
        FlagProperty(
          'embedded',
          value: embedded,
          ifTrue: 'embedded',
          defaultValue: false,
        ),
      )
      ..add(IterableProperty<ImageTake>('takes', takes))
      ..add(
        DiagnosticsProperty<Map<String, double>>('imageRatios', imageRatios),
      )
      ..add(StringProperty('selectedId', selectedId, defaultValue: null))
      ..add(ObjectFlagProperty<ValueChanged<String>>.has('onSelect', onSelect))
      ..add(DiagnosticsProperty<Insets>('insets', insets))
      ..add(IntProperty('now', now))
      ..add(FlagProperty('signedIn', value: signedIn, ifTrue: 'signed in'))
      ..add(IterableProperty<BoardStarter>('starters', starters))
      ..add(DiagnosticsProperty('emptyScene', emptyScene))
      ..add(
        ObjectFlagProperty<ValueChanged<String>>.has('onStarter', onStarter),
      )
      ..add(ObjectFlagProperty<ValueChanged<ImageTake>>.has('onRetry', onRetry))
      ..add(
        ObjectFlagProperty<ValueChanged<ImageTake>>.has('onRemove', onRemove),
      )
      ..add(
        ObjectFlagProperty<
          Widget Function(BuildContext context, ImageTake take)
        >.has('imageBuilder', imageBuilder),
      )
      ..add(
        ObjectFlagProperty<BoardLayerStack? Function(ImageTake take)>.has(
          'layersOf',
          layersOf,
        ),
      )
      ..add(
        ObjectFlagProperty<
          Widget Function(BuildContext context, String url)
        >.has('layerImageBuilder', layerImageBuilder),
      )
      ..add(
        ObjectFlagProperty<String? Function(String modelId)>.has(
          'modelLabel',
          modelLabel,
        ),
      );
  }

  @override
  State<FreeformBoard> createState() => _FreeformBoardState();
}

class _Drag {
  _Drag(this.id, this.start, this.view, this.card, this.pick);
  final int id;
  final Offset start;
  final FrameView view;
  final String? card;

  /// A host-picked layer tile under the pointer ([BoardLayerStack.onSelectLayer]).
  final VoidCallback? pick;
  bool moved = false;
}

class _FreeformBoardState extends State<FreeformBoard>
    with SingleTickerProviderStateMixin {
  Size _size = const Size(1280, 800);
  FrameView? _view;
  Size _sceneSize = Size.zero;
  late final _glide = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 520),
  );
  FrameView _from = const FrameView(x: 0, y: 0, scale: 1);
  FrameView _to = const FrameView(x: 0, y: 0, scale: 1);
  final Map<String, double> _ratios = {};
  final Map<int, Offset> _points = {};
  final Set<int> _swallowed = {};
  _Drag? _drag;
  bool _grabbing = false;
  String? _fitKey;
  ({int time, Offset at})? _lastClick;
  List<FreeformCard> _cards = const [];

  /// Layer stacks of completed takes, by take id.
  Map<String, BoardLayerStack> _stacks = const {};

  /// Stacks whose tiles the user folded away under the card.
  final Set<String> _folded = {};

  BoardLayerStack? _openStack(String id) =>
      _folded.contains(id) ? null : _stacks[id];

  /// Whether one of [card]'s layers (a take of its own) is selected rather than the card itself.
  bool _layerPicked(FreeformCard card) {
    final stack = _stacks[card.take.id];
    if (stack == null) return false;
    return stack.selectedLayerId != null ||
        (card.take.id != widget.selectedId &&
            stack.layers.any(
              (layer) =>
                  layer.takeId != null && layer.takeId == widget.selectedId,
            ));
  }

  FrameView get _current => _view ?? const FrameView(x: 0, y: 0, scale: 1);

  @override
  void initState() {
    super.initState();
    _glide.addListener(() {
      setState(
        () => _view = FrameView.lerp(
          _from,
          _to,
          MotionTokens.easeOut.transform(_glide.value),
        ),
      );
    });
  }

  @override
  void dispose() {
    _glide.dispose();
    super.dispose();
  }

  bool get _reduced => reducedMotionOf(context);

  void _glideTo(FrameView next) {
    if (_reduced || _view == null) {
      _glide.stop();
      setState(() => _view = next);
      return;
    }
    _from = _current;
    _to = next;
    _glide.forward(from: 0);
  }

  void _set(FrameView next) {
    _glide.stop();
    setState(() => _view = next);
  }

  FreeformCard? get _selected {
    for (final card in _cards) {
      if (card.take.id == widget.selectedId) return card;
    }
    for (final card in _cards) {
      if (_layerPicked(card)) return card;
    }
    return _cards.isEmpty ? null : _cards.last;
  }

  ({double w, double h}) get _viewport => (w: _size.width, h: _size.height);

  FrameView _fitted(FreeformCard card) {
    // The zoom rail floats 14px inside the right inset; a fitted card stays clear of it.
    final rail = 14 + ThemeProvider.of(context).sizes.toolbarItem + 8;
    final insets = (
      top: widget.insets.top,
      right: widget.insets.right + rail,
      bottom: widget.insets.bottom,
      left: widget.insets.left,
    );
    // An open layer stack is fitted with its tiles above the card.
    final lift = _openStack(card.take.id) != null
        ? _jsRound(card.h * _tileShare) + _tileLift
        : 0.0;
    final fitted = fitView(
      (x: card.x, y: card.y - lift, w: card.w, h: card.h + lift),
      _viewport,
      insets,
      28,
      card.take.status == TakeStatus.completed ? 1.4 : 1,
    );
    // Centering the selection leaves the poster beside it under the rail whenever the free area
    // is wider than the card. Pull that neighbor clear.
    return revealCovered(
      fitted,
      _cards,
      card,
      (w: _size.width),
      (left: insets.left, right: insets.right),
      28,
    );
  }

  void _fitCard(FreeformCard? card) {
    if (card != null) _glideTo(_fitted(card));
  }

  FrameView _home() {
    final insets = widget.insets;
    return FrameView(
      x: insets.left + (_size.width - insets.left - insets.right) / 2,
      y: insets.top + (_size.height - insets.top - insets.bottom) / 2,
      scale: 1,
    );
  }

  void _fitAll() {
    if (_cards.isEmpty) return;
    final last = _cards.last;
    _glideTo(
      fitView(
        (x: 0, y: -cardHeight / 2, w: last.x + last.w, h: cardHeight),
        _viewport,
        widget.insets,
      ),
    );
  }

  void _zoomAt(double factor, Offset at) {
    final old = _current;
    final scale = _clamp(old.scale * factor, _minScale, _maxScale);
    final k = scale / old.scale;
    _set(
      FrameView(
        scale: scale,
        x: at.dx - (at.dx - old.x) * k,
        y: at.dy - (at.dy - old.y) * k,
      ),
    );
  }

  void _zoomCentre(double factor) {
    final insets = widget.insets;
    _zoomAt(
      factor,
      Offset(
        insets.left + (_size.width - insets.left - insets.right) / 2,
        insets.top + (_size.height - insets.top - insets.bottom) / 2,
      ),
    );
  }

  /// The card under a board point, if any, or a layer tile the host picks itself.
  ({String? card, VoidCallback? pick}) _hitAt(Offset point) {
    final view = _current;
    final world = Offset(
      (point.dx - view.x) / view.scale,
      (point.dy - view.y) / view.scale,
    );
    for (final card in _cards.reversed) {
      if (Rect.fromLTWH(card.x, card.y, card.w, card.h).contains(world)) {
        return (card: card.take.id, pick: null);
      }
      // A layer tile with a take of its own selects it like a card, unless the host picks its
      // stack's layers itself.
      final open = _openStack(card.take.id);
      if (open == null) continue;
      final tiles = layoutTiles(card, open.layers.length);
      for (final (i, tile) in tiles.indexed) {
        if (Rect.fromLTWH(tile.x, tile.y, tile.w, tile.h).contains(world)) {
          final layer = open.layers[i];
          final pick = open.onSelectLayer;
          return pick != null
              ? (card: null, pick: () => pick(layer.id))
              : (card: layer.takeId, pick: null);
        }
      }
    }
    return (card: null, pick: null);
  }

  // Pointer handling -----------------------------------------------------------------------

  void _down(PointerDownEvent event) {
    if (_swallowed.contains(event.pointer)) return;
    if (event.kind == PointerDeviceKind.mouse &&
        event.buttons & (kPrimaryMouseButton | kMiddleMouseButton) == 0) {
      return;
    }
    _points[event.pointer] = event.localPosition;
    if (_points.length == 1) {
      final hit = _hitAt(event.localPosition);
      _drag = _Drag(
        event.pointer,
        event.localPosition,
        _current,
        hit.card,
        hit.pick,
      );
    }
    _glide.stop();
  }

  void _move(PointerMoveEvent event) {
    if (!_points.containsKey(event.pointer)) return;
    final before = _points.values.toList();
    _points[event.pointer] = event.localPosition;
    if (_points.length == 2) {
      final after = _points.values.toList();
      final a = before[0], b = before[1], c = after[0], d = after[1];
      _zoomAt((c - d).distance / math.max(1, (a - b).distance), (c + d) / 2);
      _drag?.moved = true;
      return;
    }
    final drag = _drag;
    if (drag == null || drag.id != event.pointer) return;
    final delta = event.localPosition - drag.start;
    if (!drag.moved && delta.distance < 4) return;
    drag.moved = true;
    if (!_grabbing) setState(() => _grabbing = true);
    _set(
      drag.view.copyWith(x: drag.view.x + delta.dx, y: drag.view.y + delta.dy),
    );
  }

  void _up(PointerEvent event) {
    _swallowed.remove(event.pointer);
    _points.remove(event.pointer);
    final drag = _drag;
    if (drag?.id != event.pointer) return;
    _drag = null;
    if (_grabbing) setState(() => _grabbing = false);
    if (drag!.moved || event is PointerCancelEvent) return;
    // A click (no drag) on a card selects it; a second one soon after fits it (double-click).
    final card = drag.card;
    if (card != null) widget.onSelect(card);
    drag.pick?.call();
    final now = event.timeStamp.inMilliseconds;
    final last = _lastClick;
    if (last != null &&
        now - last.time < 400 &&
        (last.at - event.localPosition).distance < 8) {
      _lastClick = null;
      for (final row in _cards) {
        if (row.take.id == card) _fitCard(row);
      }
    } else {
      _lastClick = (time: now, at: event.localPosition);
    }
  }

  void _signal(PointerSignalEvent event) {
    if (event is PointerScrollEvent) {
      GestureBinding.instance.pointerSignalResolver.register(event, (event) {
        final scroll = event as PointerScrollEvent;
        final keys = HardwareKeyboard.instance;
        if (keys.isControlPressed || keys.isMetaPressed) {
          _zoomAt(
            math.exp(-scroll.scrollDelta.dy * 0.0045),
            scroll.localPosition,
          );
        } else {
          final old = _current;
          _set(
            old.copyWith(
              x: old.x - scroll.scrollDelta.dx,
              y: old.y - scroll.scrollDelta.dy,
            ),
          );
        }
      });
    } else if (event is PointerScaleEvent) {
      GestureBinding.instance.pointerSignalResolver.register(event, (event) {
        _zoomAt((event as PointerScaleEvent).scale, event.localPosition);
      });
    }
  }

  // Trackpad gestures (desktop): two-finger pans and pinches.
  double _panScale = 1;
  void _panZoomStart(PointerPanZoomStartEvent event) {
    _panScale = 1;
    _glide.stop();
  }

  void _panZoomUpdate(PointerPanZoomUpdateEvent event) {
    final old = _current;
    _set(
      old.copyWith(
        x: old.x + event.localPanDelta.dx,
        y: old.y + event.localPanDelta.dy,
      ),
    );
    if (event.scale != _panScale && _panScale > 0) {
      _zoomAt(event.scale / _panScale, event.localPosition);
      _panScale = event.scale;
    }
  }

  /// Pointers that start on the board's own controls never pan it (`stopPropagation`).
  Widget _stop(Widget child) => Listener(
    onPointerDown: (event) => _swallowed.add(event.pointer),
    child: child,
  );

  /// A layer tile's or a stacked card's picture, filling its box, contained.
  Widget _layerImage(BuildContext context, String url) =>
      widget.layerImageBuilder?.call(context, url) ??
      Image(
        image: imageProviderFor(url),
        fit: BoxFit.contain,
        gaplessPlayback: true,
        excludeFromSemantics: true,
        errorBuilder: (_, _, _) => const SizedBox.expand(),
      );

  void _measured(ImageTake take, double ratio) {
    if (!ratio.isFinite || ((_ratios[take.id] ?? 0) - ratio).abs() <= 0.01) {
      return;
    }
    setState(() => _ratios[take.id] = ratio);
  }

  @override
  Widget build(BuildContext context) {
    final i18n = I18n.of(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final size = Size(
          constraints.maxWidth.isFinite ? constraints.maxWidth : 1280,
          constraints.maxHeight.isFinite ? constraints.maxHeight : 800,
        );
        _size = size;
        _cards = layoutCards(widget.takes, {..._ratios, ...widget.imageRatios});
        _stacks = {
          for (final card in _cards)
            if (card.take.status == TakeStatus.completed)
              if (widget.layersOf?.call(card.take) case final stack?
                  when stack.layers.isNotEmpty)
                card.take.id: stack,
        };
        final selected = _selected;
        final insets = widget.insets;
        final scene = _cards.isEmpty ? widget.emptyScene : null;
        final roomW = size.width - insets.left - insets.right;
        final roomH = size.height - insets.top - insets.bottom;
        final sceneWidth = math.max(
          0.0,
          math.min(scene?.maxWidth ?? 0, roomW - _scenePadding * 2),
        );
        final sceneReady =
            sceneWidth > 0 &&
            roomH > 0 &&
            _sceneSize.height > 0 &&
            (_sceneSize.width - sceneWidth).abs() < 1;
        // Bring the selection (or a new version) into the free area whenever it, the panels or
        // the window change.
        final key = [
          selected?.take.id,
          _stacks.keys.where((id) => !_folded.contains(id)).join(','),
          for (final card in _cards) '${card.take.id}:${card.x}:${card.w}',
          '${size.width}x${size.height}',
          '${insets.left},${insets.top},${insets.right},${insets.bottom}',
          if (scene != null) '$sceneWidth,${_sceneSize.height},$sceneReady',
        ].join('|');
        // Unmeasured or hidden (a viewport no bigger than the chrome around it): nothing to fit
        // yet, so the first real layout snaps straight to the right view instead of gliding from
        // a fit made for a zero-size board.
        final canFit = scene != null ? sceneReady : roomW > 56 && roomH > 56;
        if (canFit && key != _fitKey) {
          _fitKey = key;
          if (scene != null) {
            final scale = math.min(
              1.0,
              (roomH - math.min(_scenePadding * 2, roomH / 4)) /
                  _sceneSize.height,
            );
            _glide.stop();
            _view = FrameView(
              x: insets.left + (roomW - sceneWidth * scale) / 2,
              y: insets.top + (roomH - _sceneSize.height * scale) / 2,
              scale: scale,
            );
          } else {
            final target = selected != null ? _fitted(selected) : _home();
            if (_view == null) {
              _view = target;
            } else {
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (mounted && _fitKey == key) _glideTo(target);
              });
            }
          }
        }
        final view = _current;
        return _board(
          context,
          i18n,
          size,
          view,
          selected,
          scene?.child,
          sceneWidth,
          sceneReady,
        );
      },
    );
  }

  Widget _board(
    BuildContext context,
    I18n i18n,
    Size size,
    FrameView view,
    FreeformCard? selected,
    Widget? scene,
    double sceneWidth,
    bool sceneReady,
  ) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final insets = widget.insets;
    final t = i18n.t;
    final children = <Widget>[
      Positioned.fill(
        child: CustomPaint(
          painter: _DotsPainter(
            view: view,
            ground: c.ground,
            dot: mixSrgb(c.ink, 0.16, transparent),
          ),
        ),
      ),
    ];
    for (final card in _cards) {
      final stack = _stacks[card.take.id];
      final open = _openStack(card.take.id);
      final layerPicked = _layerPicked(card);
      final current = card.take.id == selected?.take.id && !layerPicked;
      if (open != null) {
        final tiles = layoutTiles(card, open.layers.length);
        for (final (i, layer) in open.layers.indexed) {
          final tile = tiles[i];
          children.add(
            Positioned(
              key: ValueKey('tile-${card.take.id}-${layer.id}'),
              left: view.x + tile.x * view.scale,
              top: view.y + tile.y * view.scale,
              width: tile.w * view.scale,
              height: tile.h * view.scale,
              child: FittedBox(
                fit: BoxFit.fill,
                alignment: Alignment.topLeft,
                child: SizedBox(
                  width: tile.w,
                  height: tile.h,
                  child: _TileView(
                    layer: layer,
                    current: open.selectedLayerId != null
                        ? layer.id == open.selectedLayerId
                        : layer.takeId != null &&
                              layer.takeId == widget.selectedId &&
                              layer.takeId != card.take.id,
                    barScale: math.min(3, 1 / view.scale),
                    onToggle: open.onToggle == null
                        ? null
                        : () => open.onToggle!(layer.id),
                    image: _layerImage,
                    stop: _stop,
                  ),
                ),
              ),
            ),
          );
        }
      }
      children.add(
        Positioned(
          left: view.x + card.x * view.scale,
          top: view.y + card.y * view.scale,
          width: card.w * view.scale,
          height: card.h * view.scale,
          child: FittedBox(
            fit: BoxFit.fill,
            alignment: Alignment.topLeft,
            child: SizedBox(
              width: card.w,
              height: card.h,
              child: _CardView(
                key: ValueKey(card.take.id),
                take: card.take,
                current: current,
                layerPicked: layerPicked,
                stack: stack,
                layerImage: _layerImage,
                measureLayers: widget.layerImageBuilder == null,
                now: widget.now,
                imageBuilder: widget.imageBuilder,
                onRatio: (ratio) => _measured(card.take, ratio),
                onRetry: () => widget.onRetry(card.take),
                onRemove: () => widget.onRemove(card.take),
                stop: _stop,
              ),
            ),
          ),
        ),
      );
      // The caption stays 12px whatever the zoom (`transform: scale(1 / view.scale)`).
      children.add(
        Positioned(
          left: view.x + (card.x + 4) * view.scale,
          top: view.y + (card.y + card.h + 10) * view.scale,
          child: _CardLabel(
            take: card.take,
            number: card.number,
            current: current,
            model: card.take.model.isEmpty
                ? null
                : widget.modelLabel?.call(card.take.model) ??
                      humanModel(card.take.model),
            layers: stack?.layers.length,
            layersOpen: open != null,
            onToggleLayers: () => setState(() {
              if (!_folded.remove(card.take.id)) _folded.add(card.take.id);
            }),
            stop: _stop,
          ),
        ),
      );
    }
    if (scene != null) {
      children.add(
        Positioned(
          left: view.x,
          top: view.y,
          width: sceneWidth,
          child: Transform.scale(
            alignment: Alignment.topLeft,
            scale: view.scale,
            child: SizeReporter(
              onSize: (size) {
                if (mounted && _sceneSize != size) {
                  setState(() => _sceneSize = size);
                }
              },
              child: IgnorePointer(
                ignoring: !sceneReady,
                child: Opacity(
                  opacity: sceneReady ? 1 : 0,
                  // The board's listener moves the view. Win the gesture arena when a drag or
                  // pinch starts over a control so its tap recognizer cancels activation.
                  child: RawGestureDetector(
                    excludeFromSemantics: true,
                    gestures: {
                      ScaleGestureRecognizer:
                          GestureRecognizerFactoryWithHandlers<
                            ScaleGestureRecognizer
                          >(
                            ScaleGestureRecognizer.new,
                            (recognizer) => recognizer
                              ..gestureSettings = const DeviceGestureSettings(
                                touchSlop: 2,
                              )
                              ..onStart = (_) {},
                          ),
                    },
                    child: scene,
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    } else if (_cards.isEmpty) {
      children.add(
        Positioned(
          top: insets.top,
          right: insets.right,
          bottom: insets.bottom,
          left: insets.left,
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Center(
              child: _stop(
                widget.emptyContent ??
                    _Welcome(
                      signedIn: widget.signedIn,
                      starters: widget.starters,
                      onStarter: widget.onStarter,
                    ),
              ),
            ),
          ),
        ),
      );
    } else {
      final ghost = ControlOverrides.maybeOf(context);
      children.add(
        Positioned(
          top: insets.top,
          bottom: insets.bottom,
          right: insets.right + 14,
          child: Center(
            child: _stop(
              GlassScope(
                child: Semantics(
                  container: true,
                  explicitChildNodes: true,
                  label: t('lab.board.zoom'),
                  child: GlassGroup(
                    radius: 24,
                    padding: const EdgeInsets.all(4),
                    child: ControlOverrides(
                      height: ghost?.height,
                      radius: ghost?.radius,
                      child: SingleChildScrollView(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          spacing: 4,
                          children: [
                            IconButton(
                              variant: ButtonVariant.ghost,
                              appearance: ButtonAppearance.toolbar,
                              ariaLabel: t('lab.board.zoomOut'),
                              onClick: () => _zoomCentre(1 / 1.25),
                              icon: const F7Icon(F7Icons.minus),
                            ),
                            Button(
                              variant: ButtonVariant.ghost,
                              appearance: ButtonAppearance.toolbar,
                              controlSize: ControlSize.icon,
                              ariaLabel: t('lab.board.fitSelection'),
                              onClick: () => _fitCard(selected),
                              children: [
                                // The label may be wider than the square button; it overflows
                                // centred, like the web's visible overflow.
                                SizedBox(
                                  width: 24,
                                  child: OverflowBox(
                                    maxWidth: double.infinity,
                                    child: Text(
                                      '${_jsRound(view.scale * 100).toInt()}%',
                                      style: const TextStyle(
                                        fontFeatures: [
                                          FontFeature.tabularFigures(),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            IconButton(
                              variant: ButtonVariant.ghost,
                              appearance: ButtonAppearance.toolbar,
                              ariaLabel: t('lab.board.zoomIn'),
                              onClick: () => _zoomCentre(1.25),
                              icon: const F7Icon(F7Icons.plus),
                            ),
                            IconButton(
                              variant: ButtonVariant.ghost,
                              appearance: ButtonAppearance.toolbar,
                              ariaLabel: t('lab.board.showAllVersions'),
                              disabled: _cards.length < 2,
                              onClick: _fitAll,
                              icon: const F7Icon(
                                F7Icons.arrowUpLeftArrowDownRight,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: t('lab.board.canvasHint'),
      child: MouseRegion(
        cursor: _grabbing
            ? SystemMouseCursors.grabbing
            : SystemMouseCursors.grab,
        child: Listener(
          behavior: HitTestBehavior.opaque,
          onPointerDown: _down,
          onPointerMove: _move,
          onPointerUp: _up,
          onPointerCancel: _up,
          onPointerSignal: _signal,
          onPointerPanZoomStart: _panZoomStart,
          onPointerPanZoomUpdate: _panZoomUpdate,
          child: ClipRect(
            child: SizedBox(
              width: size.width,
              height: size.height,
              child: Stack(clipBehavior: Clip.none, children: children),
            ),
          ),
        ),
      ),
    );
  }
}

/// `.lab-workspace-canvas`: the ground with a 24px dot grid (`radial-gradient(circle, ink 16%
/// 1.1px, transparent 1.3px)`) that pans and scales with the view.
class _DotsPainter extends CustomPainter {
  _DotsPainter({required this.view, required this.ground, required this.dot});
  final FrameView view;
  final Color ground, dot;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = ground);
    final step = 24 * view.scale;
    if (step < 1.5) return;
    double start(double origin) =>
        origin - (origin / step).floorToDouble() * step;
    final x0 = start(view.x), y0 = start(view.y);
    final points = <Offset>[];
    for (var y = y0 - step; y < size.height + step; y += step) {
      for (var x = x0 - step; x < size.width + step; x += step) {
        points.add(Offset(x + step / 2, y + step / 2));
      }
    }
    // A 1.2px disc (solid to 1.1px, fading to 1.3px).
    canvas.drawPoints(
      ui.PointMode.points,
      points,
      Paint()
        ..color = dot
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(_DotsPainter old) =>
      old.view != view || old.ground != ground || old.dot != dot;
}

/// `.lab-ff-label`: model (or operation), version number, a star when starred, the SVG and +N
/// tags or the layers chip that folds the tiles, a cross when failed.
class _CardLabel extends StatelessWidget {
  const _CardLabel({
    required this.take,
    required this.number,
    required this.current,
    required this.model,
    required this.layers,
    required this.layersOpen,
    required this.onToggleLayers,
    required this.stop,
  });
  final ImageTake take;
  final int number;
  final bool current;

  /// The model's display name; null shows the operation.
  final String? model;

  /// Count of the take's layer stack; null when it has none.
  final int? layers;
  final bool layersOpen;
  final VoidCallback onToggleLayers;
  final Widget Function(Widget) stop;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<ImageTake>('take', take))
      ..add(IntProperty('number', number))
      ..add(FlagProperty('current', value: current, ifTrue: 'current'))
      ..add(StringProperty('model', model, defaultValue: null))
      ..add(IntProperty('layers', layers, defaultValue: null))
      ..add(FlagProperty('layersOpen', value: layersOpen, ifTrue: 'open'))
      ..add(
        ObjectFlagProperty<VoidCallback>.has('onToggleLayers', onToggleLayers),
      )
      ..add(ObjectFlagProperty<Widget Function(Widget)>.has('stop', stop));
  }

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final t = I18n.of(context).t;
    final ink = current ? c.ink : c.muted;
    final count = layers;
    final images = take.outputs.where((o) => !o.isSvg).length;
    return IconTheme.merge(
      data: IconThemeData(size: 11, color: ink),
      child: DefaultTextStyle.merge(
        style: TextStyle(
          fontSize: 12,
          height: 1,
          fontWeight: FontWeight.w500,
          color: ink,
        ),
        maxLines: 1,
        softWrap: false,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: 5,
          children: [
            if (take.starred) F7StarFill(size: 11, color: ink),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 260),
              child: Text(
                '${model ?? t('lab.canvas.op_${take.operation.name}')} #$number',
                overflow: TextOverflow.ellipsis,
              ),
            ),
            if (take.outputs.any((o) => o.isSvg)) _LabelTag('SVG', color: ink),
            if (count != null)
              stop(
                _LayersChip(
                  count: count,
                  open: layersOpen,
                  color: ink,
                  onToggle: onToggleLayers,
                ),
              )
            else if (images > 0)
              _LabelTag('+$images', color: ink),
            if (take.status == TakeStatus.failed) const F7Icon(F7Icons.xmark),
          ],
        ),
      ),
    );
  }
}

/// `.lab-ff-layers-toggle`: the layer count under a layered card; folds or unfolds its tiles.
class _LayersChip extends StatelessWidget {
  const _LayersChip({
    required this.count,
    required this.open,
    required this.color,
    required this.onToggle,
  });
  final int count;
  final bool open;
  final Color color;
  final VoidCallback onToggle;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(IntProperty('count', count))
      ..add(FlagProperty('open', value: open, ifTrue: 'open'))
      ..add(ColorProperty('color', color))
      ..add(ObjectFlagProperty<VoidCallback>.has('onToggle', onToggle));
  }

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final label = I18n.of(context)
        .t(open ? 'lab.board.hideLayers' : 'lab.board.showLayers');
    final ink = open ? c.ink : color;
    return _Pressable(
      label: label,
      expanded: open,
      onPressed: onToggle,
      child: _LabelTag.box(
        background: open
            ? mixSrgb(c.primary, 0.22, transparent)
            : color.withValues(alpha: 0.08),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: 3,
          children: [
            F7SquareStack3dUp(size: 12, color: ink),
            Text('$count', style: _LabelTag.style(ink)),
          ],
        ),
      ),
    );
  }
}

/// A plain focusable press target for the board's small custom controls (`<button>` with its own
/// CSS): click, Enter/Space, a pointer cursor and button semantics.
class _Pressable extends StatelessWidget {
  const _Pressable({
    required this.label,
    required this.onPressed,
    required this.child,
    this.expanded,
    this.toggled,
  });
  final String label;
  final VoidCallback onPressed;
  final Widget child;

  /// `aria-expanded`.
  final bool? expanded;

  /// `aria-pressed`.
  final bool? toggled;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(ObjectFlagProperty<VoidCallback>.has('onPressed', onPressed))
      ..add(DiagnosticsProperty<bool>('expanded', expanded, defaultValue: null))
      ..add(DiagnosticsProperty<bool>('toggled', toggled, defaultValue: null));
  }

  @override
  Widget build(BuildContext context) => FocusableActionDetector(
    mouseCursor: SystemMouseCursors.click,
    actions: {
      ActivateIntent: CallbackAction<ActivateIntent>(
        onInvoke: (_) {
          onPressed();
          return null;
        },
      ),
    },
    child: Semantics(
      container: true,
      button: true,
      label: label,
      expanded: expanded,
      toggled: toggled,
      excludeSemantics: true,
      onTap: onPressed,
      child: TouchTarget(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onPressed,
          child: child,
        ),
      ),
    ),
  );
}

/// `.lab-ff-tile`: one layer above its card: its picture on a checkerboard, its name, and an eye
/// that hides it from the card when the stack can toggle.
class _TileView extends StatelessWidget {
  const _TileView({
    required this.layer,
    required this.current,
    required this.barScale,
    required this.onToggle,
    required this.image,
    required this.stop,
  });
  final BoardLayer layer;
  final bool current;

  /// The name and eye keep their screen size up to 3× (`scale(min(3, 1 / view.scale))`).
  final double barScale;
  final VoidCallback? onToggle;
  final Widget Function(BuildContext, String) image;
  final Widget Function(Widget) stop;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<BoardLayer>('layer', layer))
      ..add(FlagProperty('current', value: current, ifTrue: 'current'))
      ..add(DoubleProperty('barScale', barScale))
      ..add(ObjectFlagProperty<VoidCallback>.has('onToggle', onToggle))
      ..add(
        ObjectFlagProperty<Widget Function(BuildContext, String)>.has(
          'image',
          image,
        ),
      )
      ..add(ObjectFlagProperty<Widget Function(Widget)>.has('stop', stop));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final t = I18n.of(context).t;
    const radius = 14.0;
    final glass = mixSrgb(c.surface, 0.70, transparent);
    final toggle = onToggle;
    return Semantics(
      container: true,
      selected: current,
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        child: CustomPaint(
          painter: _CardPainter(
            radius: radius,
            surface: c.surface,
            shadow: glassShadowColor(theme.brightness),
            outline: current ? c.primary : null,
          ),
          child: ClipPath(
            clipper: _ShapeClipper(radius),
            child: Stack(
              fit: StackFit.expand,
              children: [
                CustomPaint(
                  painter: _CheckerPainter(
                    light: transparent,
                    dark: mixSrgb(c.ink, 0.07, transparent),
                    cell: 8,
                    flip: true,
                  ),
                ),
                Opacity(
                  opacity: layer.hidden ? 0.35 : 1,
                  child: IgnorePointer(child: image(context, layer.thumbUrl)),
                ),
                // The scaled bar is hit-tested inside the whole tile, not its unscaled box, and
                // is narrowed so its scaled width still fits: the label ellipsizes before the eye
                // is clipped.
                Positioned.fill(
                  left: 6,
                  top: 6,
                  right: 6,
                  bottom: 6,
                  child: LayoutBuilder(
                    builder: (context, box) => Align(
                      alignment: Alignment.bottomLeft,
                      child: Transform.scale(
                        scale: barScale,
                        alignment: Alignment.bottomLeft,
                        child: ConstrainedBox(
                          constraints: BoxConstraints(
                            maxWidth: box.maxWidth / barScale,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            spacing: 4,
                            children: [
                              Flexible(
                                child: _Blurred(
                                  color: glass,
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 6,
                                      vertical: 3,
                                    ),
                                    child: Text(
                                      layer.label,
                                      maxLines: 1,
                                      softWrap: false,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 10,
                                        height: 1.1,
                                        fontWeight: FontWeight.w600,
                                        color: c.ink,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                              if (toggle != null)
                                stop(
                                  _Pressable(
                                    label: layer.hidden
                                        ? t('lab.board.showLayer', {
                                            'name': layer.label,
                                          })
                                        : t('lab.board.hideLayer', {
                                            'name': layer.label,
                                          }),
                                    toggled: !layer.hidden,
                                    onPressed: toggle,
                                    child: _Blurred(
                                      color: glass,
                                      child: SizedBox.square(
                                        dimension: 22,
                                        child: Center(
                                          child: F7Icon(
                                            layer.hidden
                                                ? F7Icons.eyeSlash
                                                : F7Icons.eye,
                                            size: 14,
                                            color: layer.hidden
                                                ? c.muted
                                                : c.ink,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A 7px-round chip on an 8px backdrop blur (`backdrop-filter: blur(8px)`).
class _Blurred extends StatelessWidget {
  const _Blurred({required this.color, required this.child});
  final Color color;
  final Widget child;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(ColorProperty('color', color));
  }

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(7),
    child: BackdropFilter(
      filter: ui.ImageFilter.blur(sigmaX: 8, sigmaY: 8),
      child: ColoredBox(color: color, child: child),
    ),
  );
}

/// `.lab-ff-card`: the image, a loader while the take works, or the failure with its actions.
class _CardView extends StatefulWidget {
  const _CardView({
    super.key,
    required this.take,
    required this.current,
    required this.layerPicked,
    required this.stack,
    required this.layerImage,
    required this.measureLayers,
    required this.now,
    required this.imageBuilder,
    required this.onRatio,
    required this.onRetry,
    required this.onRemove,
    required this.stop,
  });
  final ImageTake take;
  final bool current;

  /// One of its layers (a take of its own) is selected: a dashed outline instead of the solid one.
  final bool layerPicked;

  /// Its layer stack: the card stacks [BoardLayerStack.composite] instead of the take's file.
  final BoardLayerStack? stack;
  final Widget Function(BuildContext, String) layerImage;

  /// Whether the board measures the first composite picture itself (no host layer builder).
  final bool measureLayers;
  final int now;
  final Widget Function(BuildContext, ImageTake)? imageBuilder;
  final ValueChanged<double> onRatio;
  final VoidCallback onRetry, onRemove;
  final Widget Function(Widget) stop;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<ImageTake>('take', take))
      ..add(FlagProperty('current', value: current, ifTrue: 'current'))
      ..add(
        FlagProperty('layerPicked', value: layerPicked, ifTrue: 'layer picked'),
      )
      ..add(DiagnosticsProperty<BoardLayerStack>('stack', stack))
      ..add(
        ObjectFlagProperty<Widget Function(BuildContext, String)>.has(
          'layerImage',
          layerImage,
        ),
      )
      ..add(
        FlagProperty(
          'measureLayers',
          value: measureLayers,
          ifTrue: 'measures layers',
        ),
      )
      ..add(IntProperty('now', now))
      ..add(
        ObjectFlagProperty<Widget Function(BuildContext, ImageTake)>.has(
          'imageBuilder',
          imageBuilder,
        ),
      )
      ..add(ObjectFlagProperty<ValueChanged<double>>.has('onRatio', onRatio))
      ..add(ObjectFlagProperty<VoidCallback>.has('onRetry', onRetry))
      ..add(ObjectFlagProperty<VoidCallback>.has('onRemove', onRemove))
      ..add(ObjectFlagProperty<Widget Function(Widget)>.has('stop', stop));
  }

  @override
  State<_CardView> createState() => _CardViewState();
}

class _CardViewState extends State<_CardView> with TickerProviderStateMixin {
  // `lab-ff-sheen`: 1800ms linear, forever, while the take works.
  late final _sheen = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1800),
  );
  // `lab-ff-in`: the image fades and grows in over 520ms.
  late final _enter = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 520),
  );
  ImageStream? _stream;
  ImageStreamListener? _listener;

  bool get _busy =>
      widget.take.status == TakeStatus.pending ||
      widget.take.status == TakeStatus.processing;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
    _resolve();
  }

  @override
  void didUpdateWidget(_CardView old) {
    super.didUpdateWidget(old);
    _sync();
    if (old.take.fileUrl != widget.take.fileUrl ||
        old.take.status != widget.take.status ||
        old.imageBuilder != widget.imageBuilder ||
        old.measureLayers != widget.measureLayers ||
        old.stack?.composite.firstOrNull !=
            widget.stack?.composite.firstOrNull) {
      _resolve();
    }
  }

  void _sync() {
    final reduced = reducedMotionOf(context);
    if (_busy && !reduced) {
      if (!_sheen.isAnimating) _sheen.repeat();
    } else {
      _sheen.stop();
      _sheen.value = 0;
    }
  }

  void _resolve() {
    _unlisten();
    final take = widget.take;
    final stack = widget.stack;
    // A stacked card measures its first picture, as the web's first `<img>` does.
    final url = stack != null
        ? (widget.measureLayers ? stack.composite.firstOrNull : null)
        : (widget.imageBuilder == null ? take.fileUrl : null);
    if (take.status != TakeStatus.completed || url == null || url.isEmpty) {
      return;
    }
    final stream = imageProviderFor(url)
        .resolve(createLocalImageConfiguration(context));
    final listener = ImageStreamListener((info, _) {
      final ratio = info.image.width / math.max(1, info.image.height);
      if (mounted) widget.onRatio(ratio);
    }, onError: (_, _) {});
    stream.addListener(listener);
    _stream = stream;
    _listener = listener;
  }

  void _unlisten() {
    final listener = _listener;
    if (listener != null) _stream?.removeListener(listener);
    _stream = null;
    _listener = null;
  }

  @override
  void initState() {
    super.initState();
    _enter.value = 0;
  }

  @override
  void dispose() {
    _unlisten();
    _sheen.dispose();
    _enter.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final t = I18n.of(context).t;
    final take = widget.take;
    final reduced = reducedMotionOf(context);
    const radius = 22.0;
    Widget? content;
    if (take.status == TakeStatus.completed) {
      if (!reduced && _enter.value == 0 && !_enter.isAnimating) {
        _enter.forward();
      } else if (reduced) {
        _enter.value = 1;
      }
      final stack = widget.stack;
      final image = stack != null
          ? Semantics(
              image: true,
              label: take.prompt.isNotEmpty
                  ? take.prompt
                  : t('lab.board.generatedImage'),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  for (final url in stack.composite)
                    KeyedSubtree(
                      key: ValueKey(url),
                      child: widget.layerImage(context, url),
                    ),
                ],
              ),
            )
          : widget.imageBuilder?.call(context, take) ??
                (take.fileUrl.isEmpty
                    ? const SizedBox.expand()
                    : Image(
                        image: imageProviderFor(take.fileUrl),
                        fit: BoxFit.cover,
                        semanticLabel: take.prompt.isNotEmpty
                            ? take.prompt
                            : t('lab.board.generatedImage'),
                        gaplessPlayback: true,
                        errorBuilder: (_, _, _) => const SizedBox.expand(),
                      ));
      final labelled = widget.imageBuilder != null && stack == null
          ? Semantics(
              image: true,
              label: take.prompt.isNotEmpty
                  ? take.prompt
                  : t('lab.board.generatedImage'),
              child: image,
            )
          : image;
      content = AnimatedBuilder(
        animation: _enter,
        builder: (context, child) {
          final p = MotionTokens.easeOut.transform(_enter.value);
          return Opacity(
            opacity: p,
            child: Transform.scale(scale: 0.98 + 0.02 * p, child: child),
          );
        },
        child: ClipPath(
          clipper: _ShapeClipper(radius),
          child: SizedBox.expand(
            child: take.transparent
                ? CustomPaint(
                    painter: const _CheckerPainter(),
                    child: SizedBox.expand(child: labelled),
                  )
                : labelled,
          ),
        ),
      );
    } else {
      content = _StateView(
        take: take,
        busy: _busy,
        now: widget.now,
        onRetry: widget.onRetry,
        onRemove: widget.onRemove,
        stop: widget.stop,
      );
    }
    return Semantics(
      selected: widget.current,
      container: true,
      child: CustomPaint(
        painter: _CardPainter(
          radius: radius,
          surface: c.surface,
          shadow: glassShadowColor(theme.brightness),
          outline: widget.current
              ? c.primary
              : widget.layerPicked
              ? mixSrgb(c.primary, 0.60, transparent)
              : null,
          dashed: widget.layerPicked,
        ),
        child: _busy
            ? Stack(
                children: [
                  // The sheen moves every frame: it repaints in its own layer, not the card.
                  Positioned.fill(
                    child: RepaintBoundary(
                      child: CustomPaint(
                        painter: _SheenPainter(
                          radius: radius,
                          color: mixSrgb(c.primary, 0.20, transparent),
                          progress: _sheen,
                        ),
                      ),
                    ),
                  ),
                  content,
                ],
              )
            : content,
      ),
    );
  }
}

class _ShapeClipper extends CustomClipper<Path> {
  _ShapeClipper(this.radius);
  final double radius;
  @override
  Path getClip(Size size) =>
      superellipsePath(Offset.zero & size, [radius, radius, radius, radius]);
  @override
  bool shouldReclip(_ShapeClipper old) => old.radius != radius;
}

/// Card paint: the glass shadow (0 8px 24px -14px), the surface, and the 2px primary outline 3px
/// outside when it is the selection.
class _CardPainter extends CustomPainter {
  _CardPainter({
    required this.radius,
    required this.surface,
    required this.shadow,
    required this.outline,
    this.dashed = false,
  });
  final double radius;
  final Color surface, shadow;
  final Color? outline;

  /// A dashed outline (a card whose layer is selected) instead of the solid one.
  final bool dashed;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    List<double> r(double v) => [v, v, v, v];
    final shape = superellipsePath(rect, r(radius));
    final spread = rect.deflate(14);
    if (!spread.isEmpty) {
      canvas.drawPath(
        superellipsePath(
          spread,
          r(math.max(0, radius - 14)),
        ).shift(const Offset(0, 8)),
        Paint()
          ..color = shadow
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 12),
      );
    }
    canvas.drawPath(shape, Paint()..color = surface);
    if (outline != null) {
      final ring = superellipsePath(rect.inflate(5), r(radius + 5), inset: 1);
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..color = outline!;
      if (!dashed) {
        canvas.drawPath(ring, paint);
      } else {
        // CSS `dashed` at 2px: 6px dashes, 6px gaps.
        for (final metric in ring.computeMetrics()) {
          for (var d = 0.0; d < metric.length; d += 12) {
            canvas.drawPath(
              metric.extractPath(d, math.min(d + 6, metric.length)),
              paint,
            );
          }
        }
      }
    }
  }

  @override
  bool shouldRepaint(_CardPainter old) =>
      old.radius != radius ||
      old.surface != surface ||
      old.shadow != shadow ||
      old.outline != outline ||
      old.dashed != dashed;
}

/// The sheen moving over a card while its take works: linear-gradient(100deg, transparent 30%,
/// sheen 50%, transparent 70%) 0 0 / 220% 100%, from background-position 160% to -60%; still at 0
/// under reduced motion (the controller doesn't run).
class _SheenPainter extends CustomPainter {
  _SheenPainter({
    required this.radius,
    required this.color,
    required this.progress,
  }) : super(repaint: progress);
  final double radius;
  final Color color;
  final AnimationController progress;
  Size? _size;
  Path? _shape;

  @override
  void paint(Canvas canvas, Size size) {
    // The card's outline is the same every frame: built once per size.
    if (_size != size) {
      _size = size;
      _shape = superellipsePath(Offset.zero & size, [
        radius,
        radius,
        radius,
        radius,
      ]);
    }
    final shape = _shape!;
    final tileW = size.width * 2.2;
    final position = progress.isAnimating ? 1.6 - 2.2 * progress.value : 0.0;
    final left = (size.width - tileW) * position;
    final tile = Rect.fromLTWH(left, 0, tileW, size.height);
    const angle = 100 * math.pi / 180;
    final direction = Offset(math.sin(angle), -math.cos(angle));
    final half =
        (tileW * math.sin(angle).abs() + size.height * math.cos(angle).abs()) /
        2;
    canvas.save();
    canvas.clipPath(shape);
    canvas.drawRect(
      tile,
      Paint()
        ..shader = ui.Gradient.linear(
          tile.center - direction * half,
          tile.center + direction * half,
          [transparent, color, transparent],
          const [0.3, 0.5, 0.7],
        ),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_SheenPainter old) =>
      old.radius != radius || old.color != color || old.progress != progress;
}

/// `.lab-ff-state`: loader, title and timer while the take works; the failure and its actions.
class _StateView extends StatelessWidget {
  const _StateView({
    required this.take,
    required this.busy,
    required this.now,
    required this.onRetry,
    required this.onRemove,
    required this.stop,
  });
  final ImageTake take;
  final bool busy;
  final int now;
  final VoidCallback onRetry, onRemove;
  final Widget Function(Widget) stop;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<ImageTake>('take', take))
      ..add(FlagProperty('busy', value: busy, ifTrue: 'busy'))
      ..add(IntProperty('now', now))
      ..add(ObjectFlagProperty<VoidCallback>.has('onRetry', onRetry))
      ..add(ObjectFlagProperty<VoidCallback>.has('onRemove', onRemove))
      ..add(ObjectFlagProperty<Widget Function(Widget)>.has('stop', stop));
  }

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final t = I18n.of(context).t;
    final vw = MediaQuery.maybeSizeOf(context)?.width ?? 800;
    // `font-size: clamp(14px, 2.4vw, 22px); line-height: round(1.2em, 1px)`.
    final title = _clamp(vw * 0.024, 14, 22);
    final titleStyle = TextStyle(
      fontSize: title,
      height: (title * 1.2).roundToDouble() / title,
      fontWeight: FontWeight.w500,
      color: c.ink,
    );
    final smallStyle = TextStyle(fontSize: 12, height: 16 / 12, color: c.muted);
    final children = busy
        ? <Widget>[
            Semantics(
              liveRegion: true,
              child: PixelLoader(size: 40, label: t('lab.board.creating')),
            ),
            Text(t('lab.board.takingShape'), style: titleStyle),
            Text(
              '${elapsed(take.createdAt, now)} · ${t(_slowTake(take) ? 'lab.board.usuallyLong' : 'lab.board.usually')}',
              style: smallStyle,
            ),
          ]
        : <Widget>[
            Text(t('lab.board.didntWork'), style: titleStyle),
            Text(
              takeErrorText(
                (error: take.error, errorCode: take.errorCode),
                t,
                t('lab.board.tryAnother'),
              ),
              style: smallStyle,
            ),
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: stop(
                Wrap(
                  alignment: WrapAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    Button(
                      variant: ButtonVariant.elevated,
                      onClick: onRetry,
                      children: [
                        const F7Icon(F7Icons.arrowClockwise),
                        Text(t('lab.canvas.tryAgain')),
                      ],
                    ),
                    Button(
                      variant: ButtonVariant.destructive,
                      onClick: onRemove,
                      children: [
                        const F7Icon(F7Icons.trash),
                        Text(t('lab.canvas.remove')),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ];
    return Semantics(
      liveRegion: !busy,
      container: true,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 320),
            child: DefaultTextStyle.merge(
              textAlign: TextAlign.center,
              style: TextStyle(color: c.ink),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                spacing: 8,
                children: children,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// `.lab-ff-empty`: the orbit artwork, the welcome and the starter prompts.
class _Welcome extends StatelessWidget {
  const _Welcome({
    required this.signedIn,
    required this.starters,
    required this.onStarter,
  });
  final bool signedIn;
  final List<BoardStarter> starters;
  final ValueChanged<String> onStarter;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(FlagProperty('signedIn', value: signedIn, ifTrue: 'signed in'))
      ..add(IterableProperty<BoardStarter>('starters', starters))
      ..add(
        ObjectFlagProperty<ValueChanged<String>>.has('onStarter', onStarter),
      );
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final t = I18n.of(context).t;
    final vw = MediaQuery.maybeSizeOf(context)?.width ?? 800;
    final title = _clamp(vw * 0.03, 20, 26);
    // The board reserves room for the floating composer via [insets]; when that
    // free area is shorter than this welcome, scale it down instead of overflowing.
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 460),
        child: DefaultTextStyle.merge(
          textAlign: TextAlign.center,
          style: TextStyle(color: c.ink),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: 10,
            children: [
              const PixelArtwork(
                variant: PixelVariant.orbit,
                seed: 'image-canvas',
                size: 84,
                tone: PixelTone.muted,
                animated: true,
              ),
              Text(
                t('lab.board.endless'),
                style: TextStyle(
                  fontSize: title,
                  // `line-height: round(1.15em, 1px)`.
                  height: (title * 1.15).roundToDouble() / title,
                  fontWeight: FontWeight.w500,
                  letterSpacing: -0.03 * title,
                ),
              ),
              Text(
                signedIn
                    ? t('lab.board.describeBelow')
                    : t('lab.board.describeSignIn'),
                style: TextStyle(fontSize: 14, height: 1.5, color: c.muted),
              ),
              if (starters.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Wrap(
                    alignment: WrapAlignment.center,
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final starter in starters)
                        Button(
                          variant: ButtonVariant.elevated,
                          onClick: () => onStarter(starter.prompt),
                          children: [Text(starter.label)],
                        ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// `.lab-ff-label-tag`: a small format/count chip after the label (SVG, +3).
class _LabelTag extends StatelessWidget {
  const _LabelTag(this.text, {required this.color});
  final String text;
  final Color color;

  /// The tag's text: 600 10px, 0.02em tracking.
  static TextStyle style(Color color) => TextStyle(
    fontSize: 10,
    fontWeight: FontWeight.w600,
    letterSpacing: 0.2,
    color: color,
  );

  /// The tag's surface: 6px round, 2px × 5px padding.
  static Widget box({required Color background, required Widget child}) =>
      DecoratedBox(
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(6),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
          child: child,
        ),
      );

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('text', text))
      ..add(ColorProperty('color', color));
  }

  @override
  Widget build(BuildContext context) => box(
    background: color.withValues(alpha: 0.08),
    child: Text(text, style: style(color)),
  );
}

/// The checkerboard behind transparent takes (20 px squares, white and #e6e6e6), as on the web;
/// layer tiles use a fainter one (ink 7% on the surface, 8 px squares).
class _CheckerPainter extends CustomPainter {
  const _CheckerPainter({
    this.light = const Color(0xFFFFFFFF),
    this.dark = const Color(0xFFE6E6E6),
    this.cell = 10,
    this.flip = false,
  });
  final Color light, dark;
  final double cell;

  /// Starts the dark squares one cell in (the tiles' conic gradient darkens the top-right one).
  final bool flip;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = light);
    final paint = Paint()..color = dark;
    for (var y = 0; y * cell < size.height; y++) {
      for (var x = y.isEven == flip ? 1 : 0; x * cell < size.width; x += 2) {
        canvas.drawRect(Rect.fromLTWH(x * cell, y * cell, cell, cell), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_CheckerPainter old) =>
      old.light != light ||
      old.dark != dark ||
      old.cell != cell ||
      old.flip != flip;
}

/// The picture under the tools, with its grips and crop frame; turns fingers into edits. Twin
/// `stage-view.ts`.
library;

import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';

import '../physics/motion_value.dart';
import '../physics/spring.dart';
import '../theme.dart';
import 'controller.dart';
import 'document.dart';
import 'geometry.dart';
import 'grade.dart';
import 'grader.dart';
import 'handles.dart';
import 'paint.dart';
import 'pictures.dart';
import 'stage_marks.dart';

sealed class _Gesture {}

class _Done extends _Gesture {}

class _Empty extends _Gesture {
  _Empty(this.start, this.zoom);
  final Offset start;
  final StageZoom zoom;
  bool moved = false;
}

class _Layer extends _Gesture {
  _Layer(this.start, this.layer);
  final Offset start;
  final EditLayer layer;
  bool moved = false;
}

class _Grip extends _Gesture {
  _Grip(this.start, this.layer, this.grip);
  final Offset start;
  final EditLayer layer;
  final Grip grip;
}

class _Crop extends _Gesture {
  _Crop(this.start, this.crop, this.handle, this.view);
  final Offset start;
  final EditCrop crop;
  final (int, int) handle;
  final Affine view;
}

class _Stroke extends _Gesture {
  _Stroke(this.start);
  final Offset start;
}

class _Mask extends _Gesture {}

class _Pinch extends _Gesture {
  _Pinch(this.layer, this.zoom, this.was);
  final EditLayer? layer;
  final StageZoom zoom;
  final _Two was;
}

typedef _Two = ({double distance, double angle, Offset middle});

class EditorStage extends StatefulWidget {
  const EditorStage({
    super.key,
    required this.editor,
    required this.pictures,
    required this.text,
    required this.room,
    required this.ground,
    required this.compare,
    required this.selection,
    required this.onEditText,
  });
  final ImageEditorController editor;
  final PictureStore pictures;
  final TextMeasurer text;

  /// The space nothing floats over.
  final Rect room;

  /// What is behind the picture.
  final Color ground;

  /// Shows the photo without its colours.
  final bool compare;

  /// Set to where the selection is on screen; null without one, or while a finger moves it.
  final ValueNotifier<Rect?> selection;
  final ValueChanged<String> onEditText;

  @override
  State<EditorStage> createState() => EditorStageState();
}

class EditorStageState extends State<EditorStage> {
  ImageEditorController get _editor => widget.editor;
  EditDocument get _doc => _editor.doc;

  StageZoom _zoom = noZoom;
  final _pointers = <int, Offset>{};
  _Gesture? _gesture;
  bool _guideX = false, _guideY = false;
  (Duration, Offset) _lastTap = (Duration.zero, Offset.infinite);
  MouseCursor _cursor = MouseCursor.defer;

  /// The view now on screen, and the one it is leaving while it moves to a new place.
  Affine? _shown, _leaving;
  Object? _place;
  final _travel = MotionValue(1);
  late final _offTravel = _travel.subscribe((_) => _refresh());
  final _repaint = ValueNotifier(0);

  ui.Image? _graded;
  (ui.Image, Adjust, EditFilter?, bool)? _gradedFrom;

  @override
  void initState() {
    super.initState();
    _offTravel;
    _editor.addListener(_refresh);
    unawaited(loadGrader().then((_) => mounted ? _refresh() : null));
  }

  @override
  void didUpdateWidget(EditorStage old) {
    super.didUpdateWidget(old);
    _refresh();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _refresh();
  }

  @override
  void dispose() {
    _editor.removeListener(_refresh);
    _offTravel();
    _travel.stop();
    _repaint.dispose();
    _graded?.dispose();
    super.dispose();
  }

  /// Paints again: a picture or a font arrived.
  void refresh() => _refresh();

  // View ----------------------------------------------------------------------------------------------

  bool get _cropping =>
      _editor.tool == EditorTool.crop && _editor.selected == null;
  double get _scale => _shown!.scale;

  Affine _target() {
    final crop = _doc.frame.crop, room = widget.room;
    if (!_cropping) {
      return fitMatrix(Size(crop.width, crop.height), room, _zoom);
    }
    var size = turnedBounds(_doc);
    if (_doc.frame.pad) {
      size = Size(
        math.max(size.width, crop.width),
        math.max(size.height, crop.height),
      );
    }
    final inside = Rect.fromCenter(
      center: room.center,
      width: math.max(1, room.width - 36),
      height: math.max(1, room.height - 36),
    );
    return fitMatrix(size, inside, noZoom) *
        Affine.shift(
          (size.width - crop.width) / 2 + crop.x,
          (size.height - crop.height) / 2 + crop.y,
        );
  }

  /// The view to paint: still where a finger holds it, moving when the space around it changed.
  Affine _view() {
    final gesture = _gesture;
    if (_pointers.isNotEmpty &&
        _shown != null &&
        gesture is! _Empty &&
        gesture is! _Pinch) {
      if (gesture is! _Crop) return _shown!;
      // The crop's own corner moves while it is dragged; what is under it does not.
      final crop = _doc.frame.crop, from = gesture.crop;
      return gesture.view *
          Affine.shift(
            crop.x - crop.width / 2 - (from.x - from.width / 2),
            crop.y - crop.height / 2 - (from.y - from.height / 2),
          );
    }
    final EditFrame(:crop, :turns, :flip) = _doc.frame;
    final place = (
      widget.room,
      _cropping ? null : (crop.width, crop.height, turns, flip),
    );
    if (place != _place) {
      final first = _place == null;
      _place = place;
      if (!first && _shown != null && !reducedMotionOf(context)) {
        _leaving = _shown;
        _travel.set(0);
        unawaited(_travel.animateTo(1, spring: Springs.smooth));
      }
    }
    final target = _target(), t = _travel.get();
    return _leaving == null || t >= 1
        ? target
        : Affine.lerp(_leaving!, target, t);
  }

  void _refresh() {
    if (widget.room.isEmpty) return;
    _shown = _view();
    final layer = _editor.selected;
    Rect? box;
    if (layer != null && !layer.hidden && _pointers.isEmpty) {
      final grips = _grips(layer);
      for (final p in [
        ...grips.outline,
        for (final (_, p) in grips.points) p,
      ]) {
        final dot = p & Size.zero;
        box = box?.expandToInclude(dot) ?? dot;
      }
    }
    _repaint.value++;
    if (box == widget.selection.value) return;
    // Others build on it, and this may be a build.
    scheduleMicrotask(() {
      if (mounted) widget.selection.value = box;
    });
  }

  /// The photo in its colours; made again only when they change.
  ui.Image? _photo() {
    final photo = widget.pictures.image(_doc.photo.source);
    if (photo == null || widget.compare) return photo;
    final grade = Grade.of(adjust: _doc.adjust, filter: _doc.filter);
    if (grade.isPlain) return photo;
    final from = _gradedFrom;
    if (from == null ||
        from.$1 != photo ||
        !mapEquals(from.$2, _doc.adjust) ||
        from.$3 != _doc.filter ||
        from.$4 != graderReady) {
      _graded?.dispose();
      _graded = graded(photo, grade);
      _gradedFrom = (photo, _doc.adjust, _doc.filter, graderReady);
    }
    return _graded;
  }

  void _paint(Canvas canvas, Size size) {
    final view = _shown, photo = _photo();
    if (view == null || photo == null) return;
    final colors = ThemeProvider.of(context).colors;
    paintDocument(
      canvas,
      doc: widget.compare
          ? _doc.copyWith(adjust: const {}, filter: () => null)
          : _doc,
      view: view,
      photo: photo,
      image: widget.pictures.image,
      text: widget.text,
      clip: !_cropping,
      behind: (canvas, kept) => paintChecker(canvas, kept, 8 / view.scale),
    );
    if (_editor.mask case final mask? when mask.isNotEmpty) {
      canvas
        ..saveLayer(null, Paint()..color = const Color(0x8c000000))
        ..transform((view * frameMatrix(_doc.frame)).storage);
      for (final stroke in mask) {
        paintStroke(
          canvas,
          EditStroke(
            color: '#ff3b30',
            width: stroke.width,
            points: stroke.points,
          ),
        );
      }
      canvas.restore();
    }
    if (_cropping) {
      paintCropFrame(
        canvas,
        size,
        _kept(view),
        widget.ground,
        thirds: _gesture is _Crop || _doc.frame.angle != 0,
      );
    }
    final layer = _editor.selected;
    if (layer == null || layer.hidden) return;
    paintSelection(
      canvas,
      _grips(layer),
      _kept(view),
      primary: colors.primary,
      edge: colors.focus,
      locked: layer.locked,
      guideX: _guideX,
      guideY: _guideY,
    );
  }

  Rect _kept(Affine view) => Rect.fromPoints(
    view.at(0, 0),
    view.at(_doc.frame.crop.width, _doc.frame.crop.height),
  );
  Grips _grips(EditLayer layer) => gripsOf(
    layer,
    widget.text.box(layer),
    _shown! * place(layer, _doc.frame).matrix,
  );

  // Fingers -------------------------------------------------------------------------------------------

  Offset _inPicture(Offset p) => _shown!.inverse(p);
  Offset _inPhoto(Offset p) => (_shown! * frameMatrix(_doc.frame)).inverse(p);
  EditLayer? _layerUnder(Offset p, bool touch) =>
      layerAt(_doc, widget.text.box, _inPicture(p), (touch ? 12 : 5) / _scale);
  Grip? _gripUnder(Offset p, bool touch) {
    final layer = _editor.selected;
    if (layer == null || layer.locked || layer.hidden) return null;
    return gripAt(_grips(layer), p, touch ? 24 : 14);
  }

  (int, int)? _cropHandle(Offset p, bool touch) {
    final box = _kept(_shown!), reach = touch ? 26.0 : 14.0;
    if (!box.inflate(reach).contains(p)) return null;
    bool near(double value, double edge, double other) =>
        (value - edge).abs() <= math.min(reach, (other - edge).abs() / 3 + 4) ||
        (value - edge) * (other - edge) < 0;
    int side(double value, double low, double high) => near(value, low, high)
        ? -1
        : near(value, high, low)
        ? 1
        : 0;
    return (side(p.dx, box.left, box.right), side(p.dy, box.top, box.bottom));
  }

  _Two _two() {
    final [a, b, ...] = [..._pointers.values];
    return (
      distance: math.max(1, (a - b).distance),
      angle: (b - a).direction * 180 / math.pi,
      middle: (a + b) / 2,
    );
  }

  Offset _fromMiddle(Offset p) => p - widget.room.center;

  void _down(PointerDownEvent e) {
    if (e.kind == PointerDeviceKind.mouse && e.buttons != kPrimaryButton) {
      return;
    }
    if (_shown == null) return;
    final p = e.localPosition, touch = e.kind != PointerDeviceKind.mouse;
    _pointers[e.pointer] = p;
    final gesture = _gesture, mask = _editor.mask;
    if (_pointers.length == 2) {
      final held = switch (gesture) {
        _Layer(:final layer) || _Grip(:final layer) => layer.id,
        // One finger on a layer is enough: it may be too small for two.
        _Empty() => _layerUnder(p, touch)?.id,
        _ => null,
      };
      if (gesture is _Stroke) {
        _editor.cancelLive();
      } else {
        _editor.commit();
      }
      if (gesture is _Mask) {
        _editor.setMask([...mask!.take(mask.length - 1)]);
      }
      if (held != null) _editor.select(held);
      _gesture = _cropping
          ? _Done()
          : _Pinch(held == null ? null : _editor.selected, _zoom, _two());
      return;
    }
    if (_pointers.length > 2) return;
    _travel.set(1);
    if (_cropping) {
      final handle = _cropHandle(p, touch);
      _gesture = handle == null
          ? _Done()
          : _Crop(p, _doc.frame.crop, handle, _shown!);
    } else if (mask != null) {
      final at = _inPhoto(p);
      _gesture = _Mask();
      _editor.setMask([
        ...mask,
        (width: _editor.pen.width * 4 * _editor.unit, points: [at.dx, at.dy]),
      ]);
    } else if (_editor.tool == EditorTool.draw) {
      final start = _inPicture(p);
      _gesture = _Stroke(start);
      _editor.beginStroke(start);
    } else {
      final grip = _gripUnder(p, touch);
      final layer = grip == null ? _layerUnder(p, touch) : _editor.selected;
      _gesture = layer == null
          ? _Empty(p, _zoom)
          : grip == null
          ? _Layer(p, layer)
          : _Grip(p, layer, grip);
    }
    _refresh();
  }

  void _move(PointerMoveEvent e) {
    if (!_pointers.containsKey(e.pointer)) return;
    final p = _pointers[e.pointer] = e.localPosition;
    final slop = e.kind == PointerDeviceKind.mouse ? 3 : 8;
    bool moved(Offset start) => (p - start).distance >= slop;
    switch (_gesture) {
      case _Pinch(:final layer, :final zoom, :final was):
        if (_pointers.length < 2) return;
        final now = _two();
        final by = now.middle - was.middle;
        final scale = now.distance / was.distance;
        if (layer != null) {
          pinchLayer(
            _editor,
            layer,
            by: by / _scale,
            scale: scale,
            turn: now.angle - was.angle,
          );
        } else {
          final z = zoomAt(
            zoom,
            zoom.scale * scale,
            _fromMiddle(was.middle),
            widget.room.size,
          );
          _zoom = clampZoom((
            scale: z.scale,
            x: z.x + by.dx,
            y: z.y + by.dy,
          ), widget.room.size);
        }
      case final _Empty gesture:
        if (!gesture.moved && !moved(gesture.start)) return;
        gesture.moved = true;
        final by = p - gesture.start;
        _zoom = clampZoom((
          scale: gesture.zoom.scale,
          x: gesture.zoom.x + by.dx,
          y: gesture.zoom.y + by.dy,
        ), widget.room.size);
      case final _Layer gesture:
        if (!gesture.moved && !moved(gesture.start)) return;
        if (!gesture.moved) {
          gesture.moved = true;
          _editor.select(gesture.layer.id);
        }
        final placed = place(gesture.layer, _doc.frame);
        final crop = _doc.frame.crop;
        final snapped = snapCentre(
          Offset(placed.x, placed.y) + (p - gesture.start) / _scale,
          Size(crop.width, crop.height),
          6 / _scale,
        );
        _guideX = snapped.x;
        _guideY = snapped.y;
        _editor.move(
          gesture.layer,
          placed.to(snapped.at.dx, snapped.at.dy),
          live: true,
        );
      case _Grip(:final start, :final layer, :final grip):
        dragGrip(_editor, layer, grip, _inPicture(start), _inPicture(p));
      case _Crop(:final start, :final crop, :final handle, :final view):
        final by = (p - start) / view.scale;
        _editor.setFrame(
          _doc.frame.copyWith(
            crop: draggedCrop(
              _doc,
              crop,
              handle,
              by.dx,
              by.dy,
              40 / view.scale,
            ),
          ),
          live: true,
        );
      case _Stroke(:final start):
        _editor.extendStroke(_inPicture(p), start);
      case _Mask():
        final mask = _editor.mask!, at = _inPhoto(p);
        _editor.setMask([
          ...mask.take(mask.length - 1),
          (width: mask.last.width, points: [...mask.last.points, at.dx, at.dy]),
        ]);
      case _Done() || null:
        return;
    }
    _refresh();
  }

  void _up(PointerEvent e) {
    if (_pointers.remove(e.pointer) == null) return;
    final gesture = _gesture;
    if (gesture is _Stroke) {
      _editor.endStroke();
    } else {
      _editor.commit();
    }
    if (e is PointerUpEvent) {
      bool twice(Offset at) {
        final again =
            e.timeStamp - _lastTap.$1 < const Duration(milliseconds: 320) &&
            (at - _lastTap.$2).distance < 32;
        _lastTap = (again ? Duration.zero : e.timeStamp, at);
        return again;
      }

      if (gesture is _Layer && !gesture.moved) {
        final again = twice(gesture.start), id = gesture.layer.id;
        final was = _editor.selected?.id == id;
        _editor.select(id);
        if (gesture.layer is TextLayer && (again || was)) widget.onEditText(id);
      } else if (gesture is _Empty && !gesture.moved) {
        if (twice(gesture.start)) {
          _zoom = _zoom.scale > 1.01
              ? noZoom
              : zoomAt(
                  noZoom,
                  2.5,
                  _fromMiddle(gesture.start),
                  widget.room.size,
                );
        } else {
          _editor.select(null);
        }
      }
    }
    _guideX = _guideY = false;
    // The finger left on the glass after a pinch does nothing until it lifts.
    _gesture = _pointers.isEmpty ? null : _Done();
    _refresh();
  }

  void _zoomTo(double scale, Offset at, [Offset by = Offset.zero]) {
    if (_cropping || _pointers.isNotEmpty) return;
    _travel.set(1);
    final z = zoomAt(_zoom, scale, _fromMiddle(at), widget.room.size);
    _zoom = clampZoom((
      scale: z.scale,
      x: z.x + by.dx,
      y: z.y + by.dy,
    ), widget.room.size);
    _refresh();
  }

  void _signal(PointerSignalEvent e) {
    final factor = switch (e) {
      PointerScrollEvent(:final scrollDelta) => math.exp(-scrollDelta.dy / 200),
      PointerScaleEvent(:final scale) => scale,
      _ => null,
    };
    if (factor == null) return;
    GestureBinding.instance.pointerSignalResolver.register(
      e,
      (_) => _zoomTo(_zoom.scale * factor, e.localPosition),
    );
  }

  double _panScale = 1;
  void _hover(PointerHoverEvent e) {
    if (_shown == null) return;
    final cursor = _cursorAt(e.localPosition);
    if (cursor != _cursor) setState(() => _cursor = cursor);
  }

  MouseCursor _cursorAt(Offset p) {
    if (_editor.mask != null || _editor.tool == EditorTool.draw) {
      return SystemMouseCursors.precise;
    }
    if (_cropping) {
      return switch (_cropHandle(p, false)) {
        null => MouseCursor.defer,
        (0, 0) => SystemMouseCursors.move,
        (0, _) => SystemMouseCursors.resizeUpDown,
        (_, 0) => SystemMouseCursors.resizeLeftRight,
        (final x, final y) =>
          x == y
              ? SystemMouseCursors.resizeUpLeftDownRight
              : SystemMouseCursors.resizeUpRightDownLeft,
      };
    }
    return switch (_gripUnder(p, false)) {
      Grip.w || Grip.e => SystemMouseCursors.resizeLeftRight,
      null =>
        _layerUnder(p, false) != null
            ? SystemMouseCursors.move
            : _zoom.scale > 1.01
            ? SystemMouseCursors.grab
            : MouseCursor.defer,
      _ => SystemMouseCursors.grab,
    };
  }

  @override
  Widget build(BuildContext context) => MouseRegion(
    cursor: _cursor,
    child: Listener(
      behavior: HitTestBehavior.opaque,
      onPointerDown: _down,
      onPointerMove: _move,
      onPointerUp: _up,
      onPointerCancel: _up,
      onPointerHover: _hover,
      onPointerSignal: _signal,
      onPointerPanZoomStart: (_) => _panScale = 1,
      onPointerPanZoomUpdate: (e) {
        _zoomTo(
          _zoom.scale * e.scale / _panScale,
          e.localPosition,
          e.localPanDelta,
        );
        _panScale = e.scale;
      },
      child: RepaintBoundary(
        child: CustomPaint(
          painter: _StagePainter(_paint, _repaint),
          size: Size.infinite,
        ),
      ),
    ),
  );
}

class _StagePainter extends CustomPainter {
  const _StagePainter(this._draw, Listenable repaint) : super(repaint: repaint);
  final void Function(Canvas canvas, Size size) _draw;

  @override
  void paint(Canvas canvas, Size size) => _draw(canvas, size);

  @override
  bool shouldRepaint(_StagePainter old) => true;
}

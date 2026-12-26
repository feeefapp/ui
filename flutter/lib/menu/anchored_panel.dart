import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../glass/container.dart';
import '../glass/surface_glass.dart';
import '../platform/pointer_shield.dart';
import '../theme.dart';
import '../theme/tokens.dart' show MotionTokens;
import '../theme_config.dart';
import 'placement.dart';

export 'placement.dart';

/// Minimum distance between a floating panel and the edges of its bounds (`MENU_COLLISION_PADDING`).
const double menuCollisionPadding = 12;

/// The bounds of an app that does not fill the window (a phone frame, an embedded preview, a
/// resizable pane): the twin of `FloatingBoundary` in `@feeef.dev/ui/menu`. Menus, selects,
/// popovers and tooltips opened inside it lay out inside it (it hosts their [Overlay]) and never
/// cross its edges; outside one they stay inside the app's overlay.
class FloatingBoundary extends StatelessWidget {
  const FloatingBoundary({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Overlay.wrap(child: child);
}

/// A panel anchored to its trigger ([child]) in the nearest [Overlay]: the kit's one floating-panel
/// primitive (menus, selects, popovers, tooltips), the Flutter side of Radix Popper. It lays out
/// inside the overlay that hosts it (minus its safe area, the on-screen keyboard and
/// [collisionPadding]), not the screen; opens on [side] ([sideOffset] away, or over the trigger
/// when it [cover]s it), flips to the other side when there is no room, shifts along both axes to stay inside, caps its height to the
/// room it has (the panel scrolls), follows the trigger when it scrolls and mirrors in RTL. A
/// panel beside its trigger keeps its natural width and drops below the trigger when neither side
/// fits it ([placeAnchoredPanel]).
///
/// The panel comes and goes in place: a short fade with a slight scale about its centre, a fade alone
/// under reduced motion. Its surface ([MenuSurface], [PopoverSurface]) paints the fade.
/// [onDismiss] runs on a press outside. Focus and keys belong to the panel's owner.
class AnchoredPanel extends StatefulWidget {
  const AnchoredPanel({
    super.key,
    required this.open,
    required this.panel,
    required this.child,
    this.onDismiss,
    this.anchor,
    this.side = PanelSide.bottom,
    this.align = PanelAlign.center,
    this.sideOffset = 0,
    this.cover = false,
    this.instant = false,
    this.collisionPadding = menuCollisionPadding,
  });

  /// Shows the panel. When it turns false the panel fades out as it last looked.
  final bool open;

  /// Builds the panel. It gets loose constraints no bigger than the room it has.
  final WidgetBuilder panel;

  /// The trigger.
  final Widget child;

  /// Called on a press outside the panel. Without it nothing blocks the page (tooltips).
  final VoidCallback? onDismiss;

  /// Anchors the panel to another widget than [child] (one of several triggers inside it, Radix
  /// `Popover.Anchor`). Null anchors it to [child].
  final GlobalKey? anchor;
  final PanelSide side;

  /// Where the panel lines up with the trigger. Null lines it up with the trigger's edge on the
  /// side of the bounds the trigger sits on, so it grows into the page (toolbar menus).
  final PanelAlign? align;

  /// Gap between the trigger and the panel (ignored when it [cover]s the trigger).
  final double sideOffset;

  /// The panel covers its trigger, aligned to the trigger's edge on the side it grows from
  /// (menus).
  final bool cover;

  /// The panel appears and goes at once (a submenu, like macOS ones).
  final bool instant;

  /// Minimum distance between the panel and the edges of its bounds.
  final double collisionPadding;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(
        FlagProperty('open', value: open, ifTrue: 'open', ifFalse: 'closed'),
      )
      ..add(ObjectFlagProperty<WidgetBuilder>.has('panel', panel))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onDismiss', onDismiss))
      ..add(
        DiagnosticsProperty<GlobalKey?>('anchor', anchor, defaultValue: null),
      )
      ..add(
        EnumProperty<PanelSide>('side', side, defaultValue: PanelSide.bottom),
      )
      ..add(
        EnumProperty<PanelAlign?>(
          'align',
          align,
          defaultValue: PanelAlign.center,
        ),
      )
      ..add(DoubleProperty('sideOffset', sideOffset, defaultValue: 0.0))
      ..add(
        FlagProperty(
          'cover',
          value: cover,
          ifTrue: 'covers trigger',
          defaultValue: false,
        ),
      )
      ..add(FlagProperty('instant', value: instant, ifTrue: 'instant'))
      ..add(
        DoubleProperty(
          'collisionPadding',
          collisionPadding,
          defaultValue: menuCollisionPadding,
        ),
      );
  }

  @override
  State<AnchoredPanel> createState() => _AnchoredPanelState();
}

class _AnchoredPanelState extends State<AnchoredPanel>
    with WidgetsBindingObserver, SingleTickerProviderStateMixin {
  final _portal = OverlayPortalController();
  final _anchor = GlobalKey(debugLabel: 'AnchoredPanel trigger');
  final _openNotifier = ValueNotifier<bool>(false);
  final _relayout = _Relayout();
  final _positions = <ScrollPosition>[];
  late final AnimationController _motion;
  late final CurvedAnimation _fade;

  /// The scale the panel fades from, or to.
  double _scaleFrom = 1;

  /// The panel as last built open: it leaves looking the same, whatever closing it changed.
  Widget? _panel;

  /// Whether the overlay child shows the panel (open, or leaving). The portal itself stays
  /// attached for the widget's whole life: an [OverlayPortalController] can't be shown or hidden
  /// while the tree builds, and `open` arrives during a build.
  bool _visible = false;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(FlagProperty('visible', value: _visible, ifTrue: 'visible'))
      ..add(
        FlagProperty(
          'open',
          value: _openNotifier.value,
          ifTrue: 'open',
          ifFalse: 'closed',
        ),
      )
      ..add(DoubleProperty('opacity', _fade.value))
      ..add(IntProperty('scrollPositions', _positions.length, defaultValue: 0));
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (Overlay.maybeOf(context) != null) _portal.show();
    _motion = AnimationController(
      vsync: this,
      // The kit's own [motionOf] already answers the platform's setting.
      animationBehavior: AnimationBehavior.preserve,
    )..addStatusListener(_faded);
    _fade = CurvedAnimation(
      parent: _motion,
      curve: MotionTokens.ease,
      reverseCurve: Curves.linear,
    );
  }

  @override
  void didUpdateWidget(AnchoredPanel old) {
    super.didUpdateWidget(old);
    if (widget.open != old.open) widget.open ? _show() : _hide();
    if (widget.side != old.side ||
        widget.align != old.align ||
        widget.cover != old.cover ||
        widget.sideOffset != old.sideOffset ||
        widget.collisionPadding != old.collisionPadding) {
      _relayout.ping();
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (widget.open && !_visible) _show();
    // Its page went out of sight while it was leaving: nothing would tick to the end.
    if (_visible && !widget.open && !TickerMode.valuesOf(context).enabled) {
      _remove();
    }
    if (_visible) _follow();
  }

  @override
  void didChangeMetrics() => _relayout.ping();

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _unfollow();
    _openNotifier.dispose();
    _fade.dispose();
    _motion.dispose();
    _relayout.dispose();
    super.dispose();
  }

  void _show() {
    _openNotifier.value = true;
    _visible = true;
    _follow();
    final motion = widget.instant ? Motion.none : motionOf(context);
    // Reopened while it leaves, it turns around from the frame on screen.
    if (_motion.isDismissed) _scaleFrom = motion == Motion.full ? 0.97 : 1;
    _motion
      ..duration = motionFade(motion, const Duration(milliseconds: 140))
      ..forward();
    // Raise it above panels opened before it, once the frame is built.
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (mounted && _visible && Overlay.maybeOf(context) != null) {
        _portal.show();
      }
    });
  }

  void _hide() {
    _openNotifier.value = false;
    final motion = widget.instant ? Motion.none : motionOf(context);
    if (motion == Motion.none) return _remove();
    if (_motion.isCompleted) _scaleFrom = motion == Motion.full ? 0.985 : 1;
    _motion
      ..reverseDuration = motionFade(motion, const Duration(milliseconds: 100))
      ..reverse();
  }

  void _faded(AnimationStatus status) {
    if (status == AnimationStatus.dismissed && _visible && !widget.open) {
      setState(_remove);
    }
  }

  void _remove() {
    _visible = false;
    _panel = null;
    _motion.value = 0;
    _unfollow();
  }

  /// Follows every scrollable the trigger sits in.
  void _follow() {
    _unfollow();
    var scrollable = Scrollable.maybeOf(context);
    while (scrollable != null) {
      _positions.add(scrollable.position..addListener(_moved));
      scrollable = Scrollable.maybeOf(scrollable.context);
    }
  }

  void _unfollow() {
    for (final position in _positions) {
      position.removeListener(_moved);
    }
    _positions.clear();
  }

  void _moved() => _relayout.ping();

  @override
  Widget build(BuildContext context) {
    final direction = Directionality.of(context);
    // The root overlay, with presentation surfaces: a menu opened inside a modal stays above it.
    return OverlayPortal(
      controller: _portal,
      overlayLocation: OverlayChildLocation.rootOverlay,
      overlayChildBuilder: (overlayContext) {
        if (!_visible) return const SizedBox.shrink();
        final overlay = Overlay.maybeOf(overlayContext, rootOverlay: true);
        final safe = overlay == null
            ? EdgeInsets.zero
            : _unusable(overlayContext, overlay);
        return GlassLayer(
          child: ValueListenableBuilder<bool>(
            valueListenable: _openNotifier,
            builder: (context, open, panel) => Stack(
              children: [
                // Always in the tree (ignored while leaving) so the panel never changes slot.
                if (widget.onDismiss != null)
                  Positioned.fill(
                    child: IgnorePointer(
                      ignoring: !open,
                      // Over an embedded web page too: a tap there closes the panel.
                      child: PointerShield(
                        enabled: open,
                        child: GestureDetector(
                          behavior: HitTestBehavior.translucent,
                          onTap: widget.onDismiss,
                        ),
                      ),
                    ),
                  ),
                Positioned.fill(
                  child: IgnorePointer(ignoring: !open, child: panel),
                ),
              ],
            ),
            child: _AnchoredLayout(
              open: widget.open,
              anchor: widget.anchor ?? _anchor,
              side: widget.side,
              align: widget.align,
              sideOffset: widget.sideOffset,
              cover: widget.cover,
              padding: safe + EdgeInsets.all(widget.collisionPadding),
              direction: direction,
              relayout: _relayout,
              child: AnimatedBuilder(
                animation: _motion,
                builder: (context, child) => Transform.scale(
                  scale: _scaleFrom + (1 - _scaleFrom) * _fade.value,
                  // It paints once and only its layer moves: glass inside rides it as is.
                  child: GlassInstant(
                    instant: _motion.isAnimating,
                    child: RepaintBoundary(child: child),
                  ),
                ),
                child: PanelFade(
                  opacity: _fade,
                  child: Directionality(
                    textDirection: direction,
                    child: PointerShield(
                      child: Builder(
                        builder: (context) =>
                            _openNotifier.value || _panel == null
                            ? _panel = widget.panel(context)
                            : _panel!,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
      child: KeyedSubtree(key: _anchor, child: widget.child),
    );
  }
}

/// What the system covers of [overlay]: the notch, the home indicator, the on-screen keyboard. Read
/// where the overlay stands, as the page may have used its insets up, and followed by [context]:
/// the keyboard moves while a panel is open.
EdgeInsets _unusable(BuildContext context, OverlayState overlay) {
  final element = overlay.context
      .getElementForInheritedWidgetOfExactType<MediaQuery>();
  if (element == null) return EdgeInsets.zero;
  final media = (context.dependOnInheritedElement(element) as MediaQuery).data;
  return media.padding.copyWith(
    bottom: math.max(media.padding.bottom, media.viewInsets.bottom),
  );
}

class _Relayout extends ChangeNotifier {
  void ping() => notifyListeners();
}

class _AnchoredLayout extends SingleChildRenderObjectWidget {
  const _AnchoredLayout({
    required this.open,
    required this.anchor,
    required this.side,
    required this.align,
    required this.sideOffset,
    required this.cover,
    required this.padding,
    required this.direction,
    required this.relayout,
    super.child,
  });
  final bool open;
  final GlobalKey anchor;
  final PanelSide side;
  final PanelAlign? align;
  final double sideOffset;
  final bool cover;
  final EdgeInsets padding;
  final TextDirection direction;
  final Listenable relayout;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(FlagProperty('open', value: open, ifFalse: 'leaving'))
      ..add(DiagnosticsProperty<GlobalKey>('anchor', anchor))
      ..add(EnumProperty<PanelSide>('side', side))
      ..add(EnumProperty<PanelAlign?>('align', align, defaultValue: null))
      ..add(DoubleProperty('sideOffset', sideOffset))
      ..add(FlagProperty('cover', value: cover, ifTrue: 'covers trigger'))
      ..add(DiagnosticsProperty<EdgeInsets>('padding', padding))
      ..add(EnumProperty<TextDirection>('direction', direction))
      ..add(DiagnosticsProperty<Listenable>('relayout', relayout));
  }

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderAnchoredLayout(
        open: open,
        anchor: anchor,
        side: side,
        align: align,
        sideOffset: sideOffset,
        cover: cover,
        padding: padding,
        direction: direction,
        relayout: relayout,
      );

  @override
  void updateRenderObject(
    BuildContext context,
    _RenderAnchoredLayout renderObject,
  ) {
    renderObject
      ..open = open
      ..anchor = anchor
      ..side = side
      ..align = align
      ..sideOffset = sideOffset
      ..cover = cover
      ..padding = padding
      ..direction = direction
      ..relayout = relayout;
  }
}

class _RenderAnchoredLayout extends RenderShiftedBox {
  _RenderAnchoredLayout({
    required this._open,
    required this._anchor,
    required this._side,
    required this._align,
    required this._sideOffset,
    required this._cover,
    required this._padding,
    required this._direction,
    required this._relayout,
  }) : super(null);

  /// False until the first layout.
  bool _placed = false;

  /// While the panel leaves it keeps its place: closing it may have moved its trigger, or removed it.
  bool _open;
  set open(bool v) {
    if (v == _open) return;
    _open = v;
    markNeedsLayout();
  }

  GlobalKey _anchor;
  set anchor(GlobalKey v) {
    if (v == _anchor) return;
    _anchor = v;
    markNeedsLayout();
  }

  PanelSide _side;
  set side(PanelSide v) {
    if (v == _side) return;
    _side = v;
    markNeedsLayout();
  }

  PanelAlign? _align;
  set align(PanelAlign? v) {
    if (v == _align) return;
    _align = v;
    markNeedsLayout();
  }

  double _sideOffset;
  set sideOffset(double v) {
    if (v == _sideOffset) return;
    _sideOffset = v;
    markNeedsLayout();
  }

  bool _cover;
  set cover(bool v) {
    if (v == _cover) return;
    _cover = v;
    markNeedsLayout();
  }

  EdgeInsets _padding;
  set padding(EdgeInsets v) {
    if (v == _padding) return;
    _padding = v;
    markNeedsLayout();
  }

  TextDirection _direction;
  set direction(TextDirection v) {
    if (v == _direction) return;
    _direction = v;
    markNeedsLayout();
  }

  Listenable _relayout;
  set relayout(Listenable v) {
    if (v == _relayout) return;
    if (attached) {
      _relayout.removeListener(markNeedsLayout);
      v.addListener(markNeedsLayout);
    }
    _relayout = v;
    markNeedsLayout();
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(FlagProperty('open', value: _open, ifFalse: 'leaving'))
      ..add(DiagnosticsProperty<GlobalKey>('anchor', _anchor))
      ..add(EnumProperty<PanelSide>('side', _side))
      ..add(EnumProperty<PanelAlign?>('align', _align, defaultValue: null))
      ..add(DoubleProperty('sideOffset', _sideOffset))
      ..add(FlagProperty('cover', value: _cover, ifTrue: 'covers trigger'))
      ..add(DiagnosticsProperty<EdgeInsets>('padding', _padding))
      ..add(EnumProperty<TextDirection>('direction', _direction))
      ..add(FlagProperty('placed', value: _placed, ifFalse: 'not placed yet'));
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _relayout.addListener(markNeedsLayout);
  }

  @override
  void detach() {
    _relayout.removeListener(markNeedsLayout);
    super.detach();
  }

  /// The trigger's rect in this box's coordinates (through any transforms between them).
  Rect? _anchorRect() {
    final box = _anchor.currentContext?.findRenderObject() as RenderBox?;
    if (box == null || !box.attached || !box.hasSize) return null;
    final self = Matrix4.tryInvert(getTransformTo(null));
    if (self == null) return null;
    return MatrixUtils.transformRect(
      self..multiply(box.getTransformTo(null)),
      Offset.zero & box.size,
    );
  }

  /// Skip hit-testing until [performLayout] has placed the panel and the child
  /// has a size — otherwise pointer events during the first open frame assert
  /// `Cannot hit test a render box with no size` and cascade into mouse_tracker.
  @override
  bool hitTest(BoxHitTestResult result, {required Offset position}) {
    if (!_placed) return false;
    final child = this.child;
    if (child == null || !child.hasSize) return false;
    return super.hitTest(result, position: position);
  }

  @override
  void performLayout() {
    size = constraints.biggest;
    final child = this.child;
    if (child == null) return;
    if (!_open && _placed) {
      child.layout(child.constraints, parentUsesSize: true);
      return;
    }
    final bounds = _padding.deflateRect(Offset.zero & size);
    // The trigger is laid out before its overlay child (OverlayPortal defers this layout), but
    // it isn't our child: read it inside a layout callback, where that is permitted.
    Rect? measured;
    invokeLayoutCallback<BoxConstraints>((_) => measured = _anchorRect());
    final anchor =
        measured ?? Rect.fromLTWH(bounds.center.dx, bounds.top, 0, 0);
    final vertical = _side == PanelSide.top || _side == PanelSide.bottom;
    final width = math.max(0.0, bounds.width);
    // Above or below: the room caps its height (it scrolls). Beside: it keeps its natural width
    // (capped to the bounds) and drops below the trigger when neither side fits it, so a menu is
    // never squeezed under its minimum width.
    child.layout(
      BoxConstraints(
        maxWidth: width,
        maxHeight: vertical
            ? panelMaxExtent(
                bounds,
                anchor,
                _side,
                sideOffset: _sideOffset,
                cover: _cover,
                direction: _direction,
              )
            : math.max(0.0, bounds.height),
      ),
      parentUsesSize: true,
    );
    final placement = placeAnchoredPanel(
      bounds: bounds,
      anchor: anchor,
      size: child.size,
      side: _side,
      align:
          _align ??
          menuAlign(
            true,
            anchor.center.dx,
            bounds.left,
            bounds.right,
            rtl: _direction == TextDirection.rtl,
          ),
      sideOffset: _sideOffset,
      cover: _cover,
      direction: _direction,
    );
    (child.parentData! as BoxParentData).offset = placement.rect.topLeft;
    _placed = true;
  }
}

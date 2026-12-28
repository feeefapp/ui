import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../i18n/i18n.dart';
import '../menu/menu_surface.dart' show MenuTokens;
import '../menu/placement.dart';
import '../theme.dart';
import '../theme/color_mix.dart';
import 'popover_surface.dart';

bool get _apple => defaultTargetPlatform == TargetPlatform.iOS;

/// Platforms people select text on with a finger: they get handles and a magnifier.
bool get _touch => switch (defaultTargetPlatform) {
  TargetPlatform.android ||
  TargetPlatform.iOS ||
  TargetPlatform.fuchsia => true,
  _ => false,
};

/// Selecting text in a kit input: the gestures, the handles, the magnifier and the edit menu (cut,
/// copy, paste, select all). A state that builds an [EditableText] mixes it in, gives the editor
/// [editableTextKey] and the `selection…` members below, and wraps it in [selectionTapRegion] and
/// [selectionGestures]. It needs no Material or Cupertino ancestor.
mixin TextSelectionHost<T extends StatefulWidget> on State<T>
    implements TextSelectionGestureDetectorBuilderDelegate {
  @override
  final editableTextKey = GlobalKey<EditableTextState>();
  @override
  bool get forcePressEnabled => false;

  /// Builds the detector around the area that takes the input's taps.
  late final selectionGestures = TextSelectionGestureDetectorBuilder(
    delegate: this,
  );

  EditableTextState? get _editor => editableTextKey.currentState;

  /// Handles and menus float in the app's overlay. An input without one still edits text.
  bool get _floats =>
      selectionEnabled && Overlay.maybeOf(context, rootOverlay: true) != null;

  /// [EditableText.selectionControls].
  TextSelectionControls? get selectionHandles =>
      _floats ? _Handles(ThemeProvider.of(context).colors.focus) : null;

  /// [EditableText.contextMenuBuilder].
  EditableTextContextMenuBuilder? get selectionMenuBuilder =>
      _floats ? _buildMenu : null;

  /// [EditableText.magnifierConfiguration]. One object for the state's life: the editor drops its
  /// handles, even one being dragged, when it gets another.
  late final selectionMagnifier = TextMagnifierConfiguration(
    shouldDisplayHandlesInMagnifier: _apple,
    magnifierBuilder: (_, _, info) =>
        _touch ? _Magnifier(info, ThemeProvider.of(context).colors.line) : null,
  );

  /// [EditableText.showSelectionHandles].
  bool get showSelectionHandles => _showHandles;
  bool _showHandles = false;

  /// [EditableText.onSelectionChanged]: the rules of Flutter's own text field.
  void selectionChanged(TextSelection selection, SelectionChangedCause? cause) {
    final all = _systemSelectAll(selection, cause);
    _reopenMenu = all;
    final show = all || _handlesFor(selection, cause);
    if (show != _showHandles) setState(() => _showHandles = show);
    if (cause == SelectionChangedCause.longPress) {
      _editor?.bringIntoView(selection.extent);
    } else if (cause == SelectionChangedCause.drag && !_touch) {
      _editor?.hideToolbar();
    }
    if (all && !_systemMenuOpen) _systemMenuClosed();
  }

  bool _systemMenuOpen = false;
  bool _reopenMenu = false;
  DateTime? _systemMenuClosedAt;

  /// Select All in the iOS menu reaches Flutter as a keyboard selection, right before or after the
  /// menu closes. A native field then shows its handles and the menu again, with Copy in it.
  bool _systemSelectAll(TextSelection selection, SelectionChangedCause? cause) {
    final editor = _editor;
    final closed = _systemMenuClosedAt;
    return cause == SelectionChangedCause.keyboard &&
        editor != null &&
        !selection.isCollapsed &&
        selection.start == 0 &&
        selection.end == editor.textEditingValue.text.length &&
        (_systemMenuOpen ||
            closed != null &&
                DateTime.now().difference(closed) <
                    const Duration(milliseconds: 500));
  }

  void _systemMenuClosed() {
    _systemMenuOpen = false;
    _systemMenuClosedAt = DateTime.now();
    if (!_reopenMenu) return;
    _reopenMenu = false;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _editor?.showToolbar();
    });
    WidgetsBinding.instance.scheduleFrame();
  }

  bool _handlesFor(TextSelection selection, SelectionChangedCause? cause) {
    final editor = _editor;
    // The gestures know whether a finger or a mouse made the selection.
    if (editor == null ||
        !selectionEnabled ||
        !selectionGestures.shouldShowSelectionToolbar ||
        !selectionGestures.shouldShowSelectionHandles ||
        cause == SelectionChangedCause.keyboard ||
        (editor.widget.readOnly && selection.isCollapsed)) {
      return false;
    }
    return cause == SelectionChangedCause.longPress ||
        cause == SelectionChangedCause.stylusHandwriting ||
        editor.textEditingValue.text.isNotEmpty;
  }

  /// [EditableText.onSelectionHandleTapped]: a tap on the cursor's handle toggles the menu.
  void selectionHandleTapped() {
    final editor = _editor;
    if (editor != null && editor.textEditingValue.selection.isCollapsed) {
      editor.toggleToolbar();
    }
  }

  /// Wraps the [EditableText]: a press inside checks the clipboard, one outside closes the menu. On a
  /// phone a press outside does not take the focus away, so nothing else would.
  Widget selectionTapRegion({required Widget child}) => TextFieldTapRegion(
    // Cut and Copy in the iOS menu, or in another input, never tell this one: asked at the press,
    // the menu that opens knows whether there is something to paste.
    onTapInside: (_) => _editor?.clipboardStatus.update(),
    onTapOutside: (event) {
      // A press on the input's own frame belongs to [selectionGestures].
      final box = context.findRenderObject()! as RenderBox;
      if (!box.size.contains(box.globalToLocal(event.position))) {
        _reopenMenu = false;
        _editor?.hideToolbar(false);
      }
    },
    child: child,
  );

  Widget _buildMenu(BuildContext overlay, EditableTextState editor) {
    // The overlay may sit above the app's providers: the menu takes the input's language, theme,
    // direction and font.
    final t = I18n.of(context).t;
    if (SystemContextMenu.isSupportedByField(editor)) {
      return _Lifetime(
        onOpen: () => _systemMenuOpen = true,
        onClose: _systemMenuClosed,
        child: SystemContextMenu.editableText(
          editableTextState: editor,
          items: [
            // iOS names the other items itself.
            for (final item in SystemContextMenu.getDefaultItems(editor))
              switch (item) {
                IOSSystemContextMenuItemLookUp() =>
                  IOSSystemContextMenuItemLookUp(title: t('lab.edit.lookUp')),
                IOSSystemContextMenuItemSearchWeb() =>
                  IOSSystemContextMenuItemSearchWeb(
                    title: t('lab.edit.searchWeb'),
                  ),
                IOSSystemContextMenuItemShare() =>
                  IOSSystemContextMenuItemShare(title: t('lab.edit.share')),
                _ => item,
              },
          ],
        ),
      );
    }
    final items = editor.contextMenuButtonItems;
    if (items.isEmpty) return const SizedBox.shrink();
    final theme = ThemeProvider.of(context);
    return Directionality(
      textDirection: Directionality.of(context),
      child: ThemeProvider(
        config: theme.config,
        brightness: theme.brightness,
        colors: theme.colors,
        child: DefaultTextStyle(
          style: DefaultTextStyle.of(context).style.merge(
            TextStyle(
              color: theme.colors.ink,
              fontSize: 14,
              height: 20 / 14,
              letterSpacing: 0,
              leadingDistribution: TextLeadingDistribution.even,
              fontWeight: FontWeight.w500,
              decoration: TextDecoration.none,
            ),
          ),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          child: _EditMenu(
            anchors: editor.contextMenuAnchors,
            handles: _showHandles,
            children: [
              for (final item in items)
                _EditMenuButton(
                  label: item.label ?? t('lab.edit.${item.type.name}'),
                  onPressed: item.onPressed,
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The edit menu the kit draws: a row of actions above the selection, or below it when there is no
/// room. Actions that don't fit the screen's width wrap onto another row.
class _EditMenu extends StatelessWidget {
  const _EditMenu({
    required this.anchors,
    required this.handles,
    required this.children,
  });
  final TextSelectionToolbarAnchors anchors;

  /// Leaves room for the selection's handles.
  final bool handles;
  final List<Widget> children;

  static const _margin = 8.0;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(
        DiagnosticsProperty<TextSelectionToolbarAnchors>('anchors', anchors),
      )
      ..add(FlagProperty('handles', value: handles, ifTrue: 'with handles'));
  }

  @override
  Widget build(BuildContext context) {
    final top = anchors.primaryAnchor;
    final bottom = anchors.secondaryAnchor;
    return CustomSingleChildLayout(
      delegate: _EditMenuLayout(
        // Only a right click has no second anchor: the menu then opens from the pointer.
        anchor: Rect.fromPoints(
          top - Offset(0, handles && _apple ? _Handles.knob : 0),
          (bottom ?? top) +
              Offset(0, handles ? (_apple ? _Handles.knob : _Handles.drop) : 0),
        ),
        atPointer: bottom == null,
        insets:
            MediaQuery.paddingOf(context) +
            MediaQuery.viewInsetsOf(context) +
            const EdgeInsets.all(_margin),
        direction: Directionality.of(context),
      ),
      child: PopoverSurface(
        padding: const EdgeInsets.all(3),
        child: SingleChildScrollView(child: Wrap(children: children)),
      ),
    );
  }
}

class _EditMenuLayout extends SingleChildLayoutDelegate {
  const _EditMenuLayout({
    required this.anchor,
    required this.atPointer,
    required this.insets,
    required this.direction,
  });
  final Rect anchor;
  final bool atPointer;
  final EdgeInsets insets;
  final TextDirection direction;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      constraints.deflate(insets).loosen();

  @override
  Offset getPositionForChild(Size size, Size childSize) => placeAnchoredPanel(
    bounds: insets.deflateRect(Offset.zero & size),
    anchor: anchor,
    size: childSize,
    side: atPointer ? PanelSide.bottom : PanelSide.top,
    align: atPointer ? PanelAlign.start : PanelAlign.center,
    sideOffset: atPointer ? 0 : _EditMenu._margin,
    direction: direction,
  ).rect.topLeft;

  @override
  bool shouldRelayout(_EditMenuLayout old) =>
      old.anchor != anchor ||
      old.atPointer != atPointer ||
      old.insets != insets ||
      old.direction != direction;
}

/// One action. It never takes the focus: the input would lose its selection.
class _EditMenuButton extends StatefulWidget {
  const _EditMenuButton({required this.label, required this.onPressed});
  final String label;
  final VoidCallback? onPressed;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onPressed', onPressed));
  }

  @override
  State<_EditMenuButton> createState() => _EditMenuButtonState();
}

class _EditMenuButtonState extends State<_EditMenuButton> {
  bool _hovered = false, _pressed = false;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final ink = theme.colors.ink;
    final sizes = theme.sizes;
    final wash = _pressed ? 0.12 : (_hovered ? 0.07 : 0.0);
    return Semantics(
      button: true,
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() => _hovered = false),
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapDown: (_) => setState(() => _pressed = true),
          onTapUp: (_) => setState(() => _pressed = false),
          onTapCancel: () => setState(() => _pressed = false),
          onTap: widget.onPressed,
          child: Container(
            height: theme.coarsePointer(context)
                ? sizes.touchTarget
                : MenuTokens.of(context).row,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: ShapeDecoration(
              color: mixSrgb(ink, wash, transparent),
              shape: SuperellipseBorder(
                radius: math.max(0, sizes.radiusGroup - 4),
              ),
            ),
            child: Center(widthFactor: 1, child: Text(widget.label)),
          ),
        ),
      ),
    );
  }
}

/// The selection's handles in the platform's shape: a bar with a knob on iOS, a drop elsewhere,
/// nothing on a desktop. [TextSelectionHandleControls] leaves the menu to the menu builder.
@immutable
class _Handles extends TextSelectionControls with TextSelectionHandleControls {
  _Handles(this.color);
  final Color color;

  /// Diameter of the iOS knob and of the drop.
  static const knob = 12.0, drop = 22.0;

  // A rebuilt input gives equal controls: only a new colour rebuilds the handles.
  @override
  bool operator ==(Object other) => other is _Handles && other.color == color;
  @override
  int get hashCode => color.hashCode;

  @override
  Size getHandleSize(double textLineHeight) => !_touch
      ? Size.zero
      : _apple
      ? Size(knob, textLineHeight + knob)
      : const Size.square(drop);

  @override
  Offset getHandleAnchor(TextSelectionHandleType type, double textLineHeight) {
    if (!_touch) return Offset.zero;
    if (_apple) {
      return switch (type) {
        TextSelectionHandleType.left => Offset(knob / 2, textLineHeight + knob),
        TextSelectionHandleType.right => Offset(knob / 2, textLineHeight),
        TextSelectionHandleType.collapsed => Offset(
          knob / 2,
          textLineHeight + knob / 2,
        ),
      };
    }
    return switch (type) {
      TextSelectionHandleType.left => const Offset(drop, 0),
      TextSelectionHandleType.right => Offset.zero,
      TextSelectionHandleType.collapsed => const Offset(drop / 2, -4),
    };
  }

  @override
  Widget buildHandle(
    BuildContext context,
    TextSelectionHandleType type,
    double textLineHeight, [
    VoidCallback? onTap,
  ]) {
    final size = getHandleSize(textLineHeight);
    // iOS shows no handle under a lone cursor, but the cursor still drags.
    if (!_touch || (_apple && type == TextSelectionHandleType.collapsed)) {
      return SizedBox.fromSize(size: size);
    }
    return CustomPaint(
      size: size,
      painter: _HandlePainter(color, type, bar: _apple),
      child: SizedBox.fromSize(
        size: size,
        child: _apple
            ? null
            : GestureDetector(
                behavior: HitTestBehavior.translucent,
                onTap: onTap,
              ),
      ),
    );
  }
}

class _HandlePainter extends CustomPainter {
  const _HandlePainter(this.color, this.type, {required this.bar});
  final Color color;
  final TextSelectionHandleType type;
  final bool bar;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color;
    final r = size.width / 2;
    if (bar) {
      final start = type == TextSelectionHandleType.left;
      // The knob sits above the first line's start and below the last line's end.
      final path = Path()
        ..addOval(
          Rect.fromCircle(
            center: Offset(r, start ? r : size.height - r),
            radius: r,
          ),
        )
        ..addRect(
          start
              ? Rect.fromLTRB(r - 1, r, r + 1, size.height)
              : Rect.fromLTRB(r - 1, 0, r + 1, size.height - r),
        );
      canvas.drawPath(path, paint);
      return;
    }
    // A circle with one square corner that points at the text.
    canvas
      ..translate(r, r)
      ..rotate(switch (type) {
        TextSelectionHandleType.left => math.pi / 2,
        TextSelectionHandleType.right => 0,
        TextSelectionHandleType.collapsed => math.pi / 4,
      })
      ..drawPath(
        Path()
          ..addOval(Rect.fromCircle(center: Offset.zero, radius: r))
          ..addRect(Rect.fromLTRB(-r, -r, 0, 0)),
        paint,
      );
  }

  @override
  bool shouldRepaint(_HandlePainter old) =>
      old.color != color || old.type != type || old.bar != bar;
}

/// The lens over the line while a finger drags a handle or the cursor.
class _Magnifier extends StatelessWidget {
  const _Magnifier(this.info, this.edge);
  final ValueListenable<MagnifierInfo> info;
  final Color edge;

  static const _size = Size(96, 44);

  /// Space between the lens and the line it shows.
  static const _gap = 12.0;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<ValueListenable<MagnifierInfo>>('info', info))
      ..add(ColorProperty('edge', edge));
  }

  @override
  Widget build(BuildContext context) {
    final screen = Offset.zero & MediaQuery.sizeOf(context);
    return ValueListenableBuilder(
      valueListenable: info,
      builder: (context, info, _) {
        final line = info.currentLineBoundaries;
        final focus = Offset(
          info.globalGesturePosition.dx.clamp(
            line.left,
            math.max(line.left, line.right),
          ),
          info.caretRect.center.dy,
        );
        final lens = MagnifierController.shiftWithinBounds(
          bounds: screen,
          rect: Rect.fromLTWH(
            focus.dx - _size.width / 2,
            info.caretRect.top - _gap - _size.height,
            _size.width,
            _size.height,
          ),
        );
        return Positioned(
          left: lens.left,
          top: lens.top,
          child: RawMagnifier(
            size: _size,
            magnificationScale: 1.25,
            focalPointOffset: focus - lens.center,
            decoration: MagnifierDecoration(
              shape: SuperellipseBorder(
                radius: _size.height / 2,
                side: BorderSide(color: edge),
              ),
              shadows: const [
                BoxShadow(
                  color: Color(0x33000000),
                  blurRadius: 12,
                  offset: Offset(0, 3),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// Tells when [child] comes and goes.
class _Lifetime extends StatefulWidget {
  const _Lifetime({
    required this.onOpen,
    required this.onClose,
    required this.child,
  });

  final VoidCallback onOpen, onClose;
  final Widget child;

  @override
  State<_Lifetime> createState() => _LifetimeState();
}

class _LifetimeState extends State<_Lifetime> {
  @override
  void initState() {
    super.initState();
    widget.onOpen();
  }

  @override
  void dispose() {
    widget.onClose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

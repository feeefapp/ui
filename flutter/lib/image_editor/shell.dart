/// Where everything of the editor stands: the stage fills the surface and the tools float over its
/// edges. Twin `image-editor.css`.
library;

import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../brand/pixel_loader.dart';
import '../glass/container.dart';
import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../primitives/button.dart';
import '../scaffold.dart' show GlassGroup;
import '../theme.dart';
import '../toolbar.dart';
import 'context.dart';
import 'controller.dart';
import 'controls.dart';
import 'document.dart';

/// [wide] has the panels beside the picture; [short] is a phone on its side.
enum EditorLayout {
  narrow,
  wide,
  short;

  static EditorLayout of(Size size) => size.height < 480 && size.width >= 600
      ? short
      : size.width >= 900
      ? wide
      : narrow;
}

class EditorShell extends StatelessWidget {
  const EditorShell({
    super.key,
    required this.layout,
    required this.ground,
    required this.room,
    required this.stage,
    required this.top,
    this.notice,
    this.askBar,
    required this.heading,
    this.panel,
    this.layers,
    this.tools,
    this.actions,
    this.busy,
  });
  final EditorLayout layout;
  final Color ground;

  /// Set to the space nothing floats over.
  final ValueNotifier<Rect> room;
  final Widget stage, top;
  final Widget? notice, askBar, panel, layers, tools, actions, busy;

  /// Names the panel.
  final String heading;

  @override
  Widget build(BuildContext context) {
    final gap = ThemeProvider.of(context).sizes.shellGap;
    final side = layout != EditorLayout.narrow;
    final foot = [
      ?notice,
      if (askBar case final bar?)
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: bar,
        ),
      if (!side) ...[
        if (panel case final panel?)
          LayoutBuilder(
            builder: (context, box) => ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: 560,
                maxHeight: math.min(
                  MediaQuery.sizeOf(context).height * 0.46,
                  400,
                ),
              ),
              child: _Panel(label: heading, child: panel),
            ),
          ),
        ?tools,
      ],
    ];
    final middle = Column(
      children: [
        Expanded(
          child: Padding(
            padding: switch (layout) {
              EditorLayout.narrow => const EdgeInsets.fromLTRB(12, 4, 12, 12),
              EditorLayout.wide => const EdgeInsets.fromLTRB(24, 4, 24, 20),
              EditorLayout.short => const EdgeInsets.fromLTRB(12, 0, 12, 10),
            },
            child: IgnorePointer(child: _RoomProbe(room)),
          ),
        ),
        for (final (i, child) in foot.indexed)
          Padding(
            padding: EdgeInsets.only(top: i == 0 ? 0 : gap),
            child: child,
          ),
      ],
    );
    return _Root(
      child: ColoredBox(
        color: ground,
        child: Stack(
          fit: StackFit.expand,
          children: [
            stage,
            Padding(
              padding: EdgeInsets.only(
                bottom: MediaQuery.viewInsetsOf(context).bottom,
              ),
              child: SafeArea(
                child: Padding(
                  padding: EdgeInsets.all(gap),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: gap,
                    children: [
                      top,
                      Expanded(
                        child: side
                            ? Row(
                                children: [
                                  ?tools,
                                  Expanded(child: middle),
                                  SizedBox(
                                    width: 300,
                                    child: _side(context, gap),
                                  ),
                                ],
                              )
                            : middle,
                      ),
                    ],
                  ),
                ),
              ),
            ),
            ?actions,
            ?busy,
          ],
        ),
      ),
    );
  }

  /// The cards beside the picture, scrolling as one.
  Widget _side(BuildContext context, double gap) => Align(
    alignment: Alignment.topCenter,
    child: SingleChildScrollView(
      child: Column(
        spacing: gap,
        children: [
          if (panel case final panel?)
            _Panel(label: heading, titled: true, scrolls: false, child: panel),
          if (layers case final layers?)
            _Panel(
              label: I18n.of(context).t('lab.imageEditor.layers'),
              titled: true,
              scrolls: false,
              child: layers,
            ),
        ],
      ),
    ),
  );
}

/// A solid card: it holds sliders and text.
class _Panel extends StatelessWidget {
  const _Panel({
    required this.label,
    this.titled = false,
    this.scrolls = true,
    required this.child,
  });
  final String label;
  final bool titled, scrolls;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final shape = SuperellipseBorder(
      radius: 24 * theme.sizes.radiusScale,
      side: BorderSide(color: theme.colors.line),
    );
    Widget content = Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: 14,
        children: [
          if (titled)
            Text(
              label,
              style: editorText(context, size: 15, weight: FontWeight.w600),
            ),
          child,
        ],
      ),
    );
    if (scrolls) content = SingleChildScrollView(child: content);
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: label,
      child: DecoratedBox(
        decoration: ShapeDecoration(color: theme.colors.surface, shape: shape),
        child: ClipPath(
          clipper: ShapeBorderClipper(
            shape: shape,
            textDirection: Directionality.of(context),
          ),
          child: content,
        ),
      ),
    );
  }
}

const _toolIcons = {
  EditorTool.ai: F7Sparkles(size: 22),
  EditorTool.crop: F7Crop(size: 22),
  EditorTool.adjust: F7SliderHorizontal3(size: 22),
  EditorTool.filters: F7CircleLefthalfFill(size: 22),
  EditorTool.text: F7TextformatAlt(size: 22),
  EditorTool.draw: F7Scribble(size: 22),
  EditorTool.add: F7Plus(size: 22),
};

/// The one row (or column) of tools: an icon over its name. It never scrolls on a phone.
class EditorTools extends StatelessWidget {
  const EditorTools({
    super.key,
    required this.tools,
    required this.active,
    required this.layout,
    required this.onOpen,
  });
  final List<EditorTool> tools;
  final EditorTool? active;
  final EditorLayout layout;
  final ValueChanged<EditorTool> onOpen;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final theme = ThemeProvider.of(context);
    final radius = 28 * theme.sizes.radiusScale;
    final row = layout == EditorLayout.narrow;
    final short = layout == EditorLayout.short;
    final tiny = MediaQuery.sizeOf(context).width < 360;
    Widget button(EditorTool tool) {
      final label = t('lab.imageEditor.${tool.name}');
      return EditorTap(
        label: label,
        pressed: tool == active,
        radius: radius - 4,
        onTap: () => onOpen(tool),
        child: Container(
          width: row
              ? null
              : short
              ? 44
              : 68,
          padding: EdgeInsets.symmetric(
            horizontal: tiny ? 0 : 2,
            vertical: row ? 6.5 : 8.5,
          ),
          decoration: ShapeDecoration(
            color: theme.colors.primary.withValues(
              alpha: tool == active ? 0.3 : 0,
            ),
            shape: SuperellipseBorder(radius: radius - 4),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: 3,
            children: [
              IconTheme.merge(
                data: IconThemeData(color: theme.colors.ink),
                child: _toolIcons[tool]!,
              ),
              if (!short)
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: editorText(
                    context,
                    size: tiny ? 9.5 : 11,
                    line: 14,
                    weight: FontWeight.w600,
                  ),
                ),
            ],
          ),
        ),
      );
    }

    final buttons = Flex(
      direction: row ? Axis.horizontal : Axis.vertical,
      mainAxisSize: row ? MainAxisSize.max : MainAxisSize.min,
      spacing: 2,
      children: [
        for (final tool in tools)
          row ? Expanded(child: button(tool)) : button(tool),
      ],
    );
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: t('lab.imageEditor.tools'),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: row ? 560 : double.infinity),
        child: GlassScope(
          child: GlassGroup(
            radius: radius,
            padding: const EdgeInsets.all(3),
            child: short ? SingleChildScrollView(child: buttons) : buttons,
          ),
        ),
      ),
    );
  }
}

/// What is done most to the selected layer, next to it.
class LayerBar extends StatelessWidget {
  const LayerBar({
    super.key,
    required this.at,
    required this.layer,
    this.onEdit,
  });

  /// Where the selection is; null hides the bar.
  final ValueNotifier<Rect?> at;
  final EditLayer layer;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final editor = EditorScope.of(context).editor;
    Widget button(String label, Widget icon, VoidCallback onClick) =>
        IconButton(
          appearance: ButtonAppearance.toolbar,
          ariaLabel: t('lab.imageEditor.$label'),
          onClick: onClick,
          icon: icon,
        );
    return ValueListenableBuilder(
      valueListenable: at,
      builder: (context, box, child) => box == null
          ? const SizedBox.shrink()
          : CustomSingleChildLayout(
              delegate: _BesideSelection(box),
              child: child,
            ),
      child: GlassScope(
        child: ToolbarGroup(
          label: t('lab.imageEditor.layerActions'),
          children: [
            if (onEdit != null)
              Button(
                appearance: ButtonAppearance.toolbar,
                onClick: onEdit,
                children: [
                  const F7Pencil(size: 18),
                  Text(t('lab.imageEditor.edit')),
                ],
              ),
            button(
              'duplicate',
              const F7SquareOnSquare(size: 18),
              () => editor.duplicate(layer.id),
            ),
            button(
              'toFront',
              const F7ArrowUpToLine(size: 18),
              () => editor.toFront(layer.id),
            ),
            button(
              'delete',
              const F7Trash(size: 18),
              () => editor.remove(layer.id),
            ),
          ],
        ),
      ),
    );
  }
}

class _BesideSelection extends SingleChildLayoutDelegate {
  const _BesideSelection(this.box);
  final Rect box;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      constraints.loosen();

  @override
  Offset getPositionForChild(Size size, Size child) {
    final above = box.top - child.height - 14;
    return Offset(
      (box.center.dx - child.width / 2)
          .clamp(8, math.max(8, size.width - child.width - 8))
          .roundToDouble(),
      (above > 64
              ? above
              : math.min(box.bottom + 14, size.height - child.height - 8))
          .roundToDouble(),
    );
  }

  @override
  bool shouldRelayout(_BesideSelection old) => old.box != box;
}

/// Covers everything while the AI works.
class EditorBusy extends StatelessWidget {
  const EditorBusy({super.key, required this.onCancel});
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final working = t('lab.imageEditor.ai.working');
    return ColoredBox(
      color: ThemeProvider.of(context).colors.ground.withValues(alpha: 0.6),
      child: Center(
        child: IntrinsicWidth(
          child: _Panel(
            label: working,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              child: Column(
                spacing: 14,
                children: [
                  PixelLoader(label: working),
                  Semantics(
                    liveRegion: true,
                    child: Text(
                      working,
                      style: editorText(context, weight: FontWeight.w600),
                    ),
                  ),
                  Button(
                    variant: ButtonVariant.tonal,
                    onClick: onCancel,
                    children: [Text(t('lab.imageEditor.cancel'))],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// What [_RoomProbe] measures from.
class _Root extends SingleChildRenderObjectWidget {
  const _Root({super.child});
  @override
  RenderObject createRenderObject(BuildContext context) => _RenderRoot();
}

class _RenderRoot extends RenderProxyBox {}

/// Tells where it is, after each layout that moved it.
class _RoomProbe extends LeafRenderObjectWidget {
  const _RoomProbe(this.room);
  final ValueNotifier<Rect> room;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderRoomProbe(room);
  @override
  void updateRenderObject(BuildContext context, _RenderRoomProbe probe) =>
      probe.room = room;
}

class _RenderRoomProbe extends RenderBox {
  _RenderRoomProbe(this.room);
  ValueNotifier<Rect> room;

  @override
  bool get sizedByParent => true;
  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  void paint(PaintingContext context, Offset offset) {
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (!attached || !hasSize) return;
      RenderObject? root = parent;
      while (root != null && root is! _RenderRoot) {
        root = root.parent;
      }
      room.value = localToGlobal(Offset.zero, ancestor: root) & size;
    });
  }
}

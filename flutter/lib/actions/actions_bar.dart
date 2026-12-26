import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Action;

import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../layout/size_reporter.dart';
import '../physics/motion_value.dart';
import '../physics/spring.dart';
import '../primitives/button.dart';
import '../menu/anchored_panel.dart';
import '../scaffold.dart' show GlassGroup;
import '../menu/menu_search.dart';
import '../menu/menu_surface.dart';
import '../theme.dart';
import 'layout.dart';
import 'types.dart';

/// The width a shrink-wrapping parent (a Dock) offers its actions, before fitting. Without it,
/// each bar fits its own host. The twin of `ActionsWidthProvider` in the web kit.
class ActionsWidthProvider extends InheritedWidget {
  const ActionsWidthProvider({
    super.key,
    required this.value,
    required super.child,
  });
  final double? value;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DoubleProperty('value', value, defaultValue: null));
  }

  static double? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ActionsWidthProvider>()?.value;

  @override
  bool updateShouldNotify(ActionsWidthProvider old) => old.value != value;
}

/// Which side the row hugs inside a wider host.
enum ActionsAlign { start, end }

/// Responsive, priority-based actions: the twin of `ActionsBar` in `@feeef.dev/ui/actions`. It
/// measures its real controls and moves the lowest-priority ones into a "More actions" menu when
/// they don't fit; entries shrink into the More button and grow back out of it.
class ActionsBar extends StatefulWidget {
  const ActionsBar({
    super.key,
    required this.actions,
    required this.label,
    this.align = ActionsAlign.end,
    this.axis = Axis.horizontal,
    this.size = ControlSize.regular,
    this.gap = 4,
    this.overflowLabel,
    this.onActionError,
  });

  /// The action tree, in display order.
  final List<Action> actions;

  /// Accessible name of the group.
  final String label;
  final ActionsAlign align;

  /// [Axis.vertical] stacks the same controls and spills the rest into More by height.
  final Axis axis;

  /// Control height: `regular` (36px, or the host's height in a dock or toolbar) or `small` 30px.
  final ControlSize size;

  /// Space between controls, included in the fit.
  final double gap;

  /// Accessible name of the overflow trigger.
  final String? overflowLabel;

  /// Application effects are injected; this primitive never calls business APIs.
  final void Function(Object error, Action action)? onActionError;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(IterableProperty<Action>('actions', actions))
      ..add(StringProperty('label', label))
      ..add(
        EnumProperty<ActionsAlign>(
          'align',
          align,
          defaultValue: ActionsAlign.end,
        ),
      )
      ..add(EnumProperty<Axis>('axis', axis, defaultValue: Axis.horizontal))
      ..add(
        EnumProperty<ControlSize>(
          'size',
          size,
          defaultValue: ControlSize.regular,
        ),
      )
      ..add(DoubleProperty('gap', gap, defaultValue: 4))
      ..add(StringProperty('overflowLabel', overflowLabel, defaultValue: null))
      ..add(
        ObjectFlagProperty<void Function(Object error, Action action)?>.has(
          'onActionError',
          onActionError,
        ),
      );
  }

  @override
  State<ActionsBar> createState() => _ActionsBarState();
}

class _ActionsBarState extends State<ActionsBar> {
  final _widths = <String, double>{};
  double _overflowWidth = 40;
  final _pending = <String>{};
  String _error = '';
  final _moreKey = GlobalKey();
  final _entryKeys = <String, GlobalKey>{};
  // Overflow motion: where entries and the More button were last frame.
  var _lastVisible = <String>[];
  final _lastRects = <String, Rect>{};
  Rect? _lastMore;
  final _motion = <String, _EntryMotion>{};
  final _ghosts = <String, _Ghost>{};

  GlobalKey _keyFor(String id) => _entryKeys.putIfAbsent(id, GlobalKey.new);

  /// Stopping the motions in [dispose] notifies their listeners; they must not rebuild.
  bool _disposing = false;

  @override
  void didUpdateWidget(ActionsBar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.axis != widget.axis) {
      _widths.clear();
      _overflowWidth = 40;
    }
  }

  @override
  void dispose() {
    _disposing = true;
    for (final m in _motion.values) {
      m.dispose();
    }
    for (final g in _ghosts.values) {
      g.motion.stop();
    }
    super.dispose();
  }

  double _extent(Size size) =>
      widget.axis == Axis.vertical ? size.height : size.width;

  void _measured(String id, Size size) {
    final extent = _extent(size);
    if (_widths[id] == extent) return;
    setState(() => _widths[id] = extent);
  }

  void _execute(Action action, [bool? checked]) {
    if (action is GroupAction) return;
    if (action.disabled || action.loading || _pending.contains(action.id)) {
      return;
    }
    setState(() {
      _pending.add(action.id);
      _error = '';
    });
    () async {
      try {
        switch (action) {
          case ToggleAction():
            await action.onCheckedChange(checked ?? !action.checked);
          case CommandAction():
            await action.onAction();
          case GroupAction():
            break;
        }
      } catch (error) {
        if (mounted) {
          setState(
            () => _error = '${action.label} could not complete. Try again.',
          );
        }
        widget.onActionError?.call(error, action);
      } finally {
        if (mounted) setState(() => _pending.remove(action.id));
      }
    }();
  }

  /// After layout: slide entries that moved, grow returning entries out of the More button,
  /// shrink leaving ones into it (the web kit's useOverflowMotion).
  void _afterLayout(List<String> visible) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final host = context.findRenderObject() as RenderBox?;
      if (host == null || !host.hasSize) return;
      Rect? rectOf(GlobalKey key) {
        final box = key.currentContext?.findRenderObject() as RenderBox?;
        if (box == null || !box.hasSize || !box.attached) return null;
        return box.localToGlobal(Offset.zero, ancestor: host) & box.size;
      }

      final rects = <String, Rect>{
        for (final id in visible) id: ?rectOf(_keyFor(id)),
      };
      final more = rectOf(_moreKey) ?? _lastMore;
      final reduced = reducedMotionOf(context);
      final previous = _lastVisible;
      if (previous.isNotEmpty && !reduced) {
        final diff = diffVisibleActions(previous, visible);
        for (final id in diff.staying) {
          final now = rects[id], before = _lastRects[id];
          if (now == null || before == null) continue;
          final d = before.topLeft - now.topLeft;
          if (d.distance > 0.5) _motionFor(id).slideFrom(d);
        }
        for (final id in diff.entering) {
          final now = rects[id];
          if (now == null) continue;
          _motionFor(id)
              .growFrom(more != null ? more.center - now.center : Offset.zero);
        }
        for (final id in diff.leaving) {
          final before = _lastRects[id];
          final action = _find(widget.actions, id) ?? _ghostAction[id];
          if (before == null || action == null) continue;
          final ghost = _Ghost(action, before, MotionValue(0, 0.002));
          setState(() => _ghosts[id] = ghost);
          final to = more != null ? more.center - before.center : Offset.zero;
          ghost.to = to;
          ghost.motion.subscribe((_) {
            if (mounted && !_disposing) setState(() {});
          });
          ghost.motion.animateTo(1, spring: Springs.snappy).then((_) {
            if (mounted && !_disposing) setState(() => _ghosts.remove(id));
          });
        }
      }
      _lastVisible = visible;
      _lastRects
        ..clear()
        ..addAll(rects);
      _lastMore = more;
      for (final a in widget.actions) {
        _ghostAction[a.id] = a;
      }
    });
  }

  final _ghostAction = <String, Action>{};

  _EntryMotion _motionFor(String id) => _motion.putIfAbsent(id, () {
    final m = _EntryMotion();
    m.listenable.addListener(() {
      if (mounted && !_disposing) setState(() {});
    });
    return m;
  });

  Action? _find(List<Action> list, String id) {
    for (final a in list) {
      if (a.id == id) return a;
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    if (widget.actions.isEmpty) return const SizedBox.shrink();
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final overflowLabel =
        widget.overflowLabel ?? I18n.of(context).t('lab.common.moreActions');
    final s = theme.sizes;
    final inherited = ActionsWidthProvider.maybeOf(context);
    final small = widget.size == ControlSize.small;
    final overrides = ControlOverrides.maybeOf(context);
    // A toolbar/dock owns the visual height; TouchTarget keeps coarse-pointer
    // reach independently. Growing this row to 44 would add 3px above and below
    // its 38px buttons, breaking the host's equal inset.
    final minHeight = !small && overrides?.height != null
        ? overrides!.height!
        : theme.coarsePointer(context)
        ? overrides?.touchTarget ?? s.touchTarget
        : small
        ? s.controlSmall
        : s.controlHeight;
    final measured = widget.actions.every((a) => _widths.containsKey(a.id));

    return LayoutBuilder(
      builder: (context, constraints) {
        final vertical = widget.axis == Axis.vertical;
        final available = vertical
            ? (constraints.maxHeight.isFinite ? constraints.maxHeight : 1e9)
            : inherited ??
                  (constraints.maxWidth.isFinite ? constraints.maxWidth : 1e9);
        final layout = measured
            ? computeActionsLayout<Action>(
                actions: widget.actions,
                maxWidth: math.max(0, available),
                measure: (a) => _widths[a.id] ?? _overflowWidth,
                priority: (a) => a.priority,
                overflowWidth: _overflowWidth,
                gap: widget.gap,
              )
            : (
                visible: widget.actions,
                overflow: <Action>[],
                requiredWidth: 0.0,
              );
        _afterLayout([for (final a in layout.visible) a.id]);

        Widget entry(Action action) {
          final motion = _motion[action.id];
          Widget control = action is GroupAction
              ? _MenuAnchor(
                  label: action.label,
                  actions: action.actions,
                  search: action.search,
                  pending: _pending,
                  execute: _execute,
                  onOpen: action.onOpen,
                  enabled: !action.disabled && action.actions.isNotEmpty,
                  builder: (open) => _ActionControl(
                    action: action,
                    size: widget.size,
                    loading: _pending.contains(action.id),
                    onClick: open,
                  ),
                )
              : _ActionControl(
                  action: action,
                  size: widget.size,
                  loading: _pending.contains(action.id),
                  onClick: () => _execute(action),
                );
          if (motion != null) control = motion.wrap(control);
          return KeyedSubtree(key: _keyFor(action.id), child: control);
        }

        final lineChildren = <Widget>[
          for (final action in layout.visible) entry(action),
          if (layout.overflow.isNotEmpty)
            KeyedSubtree(
              key: _moreKey,
              child: _MenuAnchor(
                label: overflowLabel,
                actions: layout.overflow,
                pending: _pending,
                execute: _execute,
                enabled: true,
                builder: (open) =>
                    _moreButton(widget.size, overflowLabel, open),
              ),
            ),
        ];
        final row = vertical
            ? Column(
                mainAxisSize: MainAxisSize.min,
                spacing: widget.gap,
                children: lineChildren,
              )
            : Row(
                mainAxisSize: MainAxisSize.min,
                spacing: widget.gap,
                children: lineChildren,
              );

        // A checked toggle reads as a selected chip: soft surface, focus-coloured edge.
        return ControlOverrides.merge(
          context,
          pressedFill: c.surfaceSoft,
          pressedEdge: c.focus,
          child: Semantics(
            container: true,
            explicitChildNodes: true,
            label: widget.label,
            child: SizedBox(
              width: vertical || inherited == null
                  ? null
                  : layout.requiredWidth,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: widget.align == ActionsAlign.end
                    ? CrossAxisAlignment.end
                    : CrossAxisAlignment.start,
                children: [
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      // Real controls, hidden and inert, keep the measurement exact.
                      // Positioned, so the row takes its natural width whatever the host.
                      Positioned(
                        left: 0,
                        top: 0,
                        child: Offstage(
                          child: ExcludeSemantics(
                            child: _MeasureLine(
                              vertical: vertical,
                              children: [
                                // Keyed: an inserted action gets its own reporter even when
                                // it is as wide as the one whose slot it takes.
                                for (final action in widget.actions)
                                  SizeReporter(
                                    key: ValueKey(action.id),
                                    onSize: (size) =>
                                        _measured(action.id, size),
                                    child: _ActionControl(
                                      action: action,
                                      size: widget.size,
                                      loading: _pending.contains(action.id),
                                    ),
                                  ),
                                SizeReporter(
                                  onSize: (size) {
                                    final extent = _extent(size);
                                    if (_overflowWidth != extent) {
                                      setState(() => _overflowWidth = extent);
                                    }
                                  },
                                  child: _moreButton(
                                    widget.size,
                                    overflowLabel,
                                    null,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      Visibility.maintain(
                        visible: measured,
                        child: ConstrainedBox(
                          constraints: vertical
                              ? BoxConstraints(minWidth: minHeight)
                              : BoxConstraints(minHeight: minHeight),
                          child: Align(
                            widthFactor: vertical ? null : 1,
                            heightFactor: vertical ? 1 : null,
                            alignment: widget.align == ActionsAlign.end
                                ? AlignmentDirectional.centerEnd
                                : AlignmentDirectional.centerStart,
                            // An action that grows (a loader, a longer label) is laid out one
                            // frame before it is measured again and refitted: that frame clips
                            // instead of overflowing.
                            child: UnconstrainedBox(
                              constrainedAxis: vertical
                                  ? Axis.horizontal
                                  : Axis.vertical,
                              clipBehavior: Clip.hardEdge,
                              alignment: widget.align == ActionsAlign.end
                                  ? AlignmentDirectional.centerEnd
                                  : AlignmentDirectional.centerStart,
                              child: row,
                            ),
                          ),
                        ),
                      ),
                      for (final ghost in _ghosts.values)
                        Positioned.fromRect(
                          rect: ghost.from,
                          child: IgnorePointer(
                            child: ExcludeSemantics(
                              child: Opacity(
                                opacity: (1 - ghost.motion.get()).clamp(
                                  0.0,
                                  1.0,
                                ),
                                child: Transform.translate(
                                  offset: ghost.to * ghost.motion.get(),
                                  child: Transform.scale(
                                    scale: 1 - 0.6 * ghost.motion.get(),
                                    child: _ActionControl(
                                      action: ghost.action,
                                      size: widget.size,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  if (_error.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Semantics(
                        liveRegion: true,
                        child: Text(
                          _error,
                          style: TextStyle(color: c.danger, fontSize: 13),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _MeasureLine extends StatelessWidget {
  const _MeasureLine({required this._vertical, required this._children});

  final bool _vertical;
  final List<Widget> _children;

  @override
  Widget build(BuildContext context) => _vertical
      ? Column(mainAxisSize: MainAxisSize.min, children: _children)
      : Row(mainAxisSize: MainAxisSize.min, children: _children);
}

class _Ghost {
  _Ghost(this.action, this.from, this.motion);
  final Action action;
  final Rect from;
  final MotionValue motion;
  Offset to = Offset.zero;
}

/// One entry's motion: a slide from where it was, or a growth out of the More button.
class _EntryMotion {
  final _progress = MotionValue(1, 0.002);
  Offset _from = Offset.zero;
  bool _grow = false;
  final listenable = ValueNotifier<int>(0);

  _EntryMotion() {
    _progress.subscribe((_) => listenable.value++);
  }

  void slideFrom(Offset delta) {
    _from = delta;
    _grow = false;
    _progress.set(0);
    _progress.animateTo(1, spring: Springs.snappy);
  }

  void growFrom(Offset delta) {
    _from = delta;
    _grow = true;
    _progress.set(0);
    _progress.animateTo(1, spring: Springs.snappy);
  }

  Widget wrap(Widget child) {
    final p = _progress.get();
    if ((p - 1).abs() < 0.001) return child;
    final offset = _from * (1 - p);
    Widget moved = Transform.translate(offset: offset, child: child);
    if (_grow) {
      moved = Opacity(
        opacity: p.clamp(0.0, 1.0),
        child: Transform.translate(
          offset: offset,
          child: Transform.scale(scale: 0.4 + 0.6 * p, child: child),
        ),
      );
    }
    return moved;
  }

  void dispose() {
    _progress.stop();
    listenable.dispose();
  }
}

Widget _moreButton(ControlSize size, String label, VoidCallback? onClick) =>
    IconButton(
      variant: ButtonVariant.ghost,
      appearance: ButtonAppearance.toolbar,
      controlSize: size == ControlSize.small
          ? ControlSize.small
          : ControlSize.regular,
      ariaLabel: label,
      onClick: onClick ?? () {},
      icon: const F7Ellipsis(size: 20),
    );

/// One inline action: the web kit's ActionControl recipe.
class _ActionControl extends StatelessWidget {
  const _ActionControl({
    required this.action,
    required this.size,
    this.loading = false,
    this.onClick,
  });
  final Action action;
  final ControlSize size;
  final bool loading;
  final VoidCallback? onClick;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<Action>('action', action))
      ..add(EnumProperty<ControlSize>('size', size))
      ..add(FlagProperty('loading', value: loading, ifTrue: 'loading'))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onClick', onClick));
  }

  @override
  Widget build(BuildContext context) {
    final a = action;
    final iconOnly =
        a.display == ActionDisplay.icon &&
        (a is ToggleAction || a.icon != null);
    final blocked = a.disabled || (a is GroupAction && a.actions.isEmpty);
    final variant = a.destructive
        ? ButtonVariant.destructive
        : (a.variant ??
              (a is ToggleAction && a.checked
                  ? ButtonVariant.elevated
                  : ButtonVariant.ghost));
    final appearance =
        a.appearance ??
        (!a.destructive &&
                (a.variant == null || a.variant == ButtonVariant.ghost)
            ? ButtonAppearance.toolbar
            : ButtonAppearance.defaultAppearance);
    final Widget? icon = a.icon != null
        ? IconTheme.merge(
            data: IconThemeData(size: iconOnly ? 20 : 18),
            child: a.icon!,
          )
        : a is ToggleAction
        ? (a.checked
              ? const F7CheckmarkSquare(size: 18)
              : const F7Square(size: 18))
        : null;
    final children = <Widget>[
      ?icon,
      if (!iconOnly) Text(a.label),
      if (a is GroupAction && !iconOnly) const F7ChevronDown(size: 14),
    ];
    if (iconOnly) {
      return IconButton(
        variant: variant,
        appearance: appearance,
        controlSize: size == ControlSize.small
            ? ControlSize.small
            : ControlSize.regular,
        disabled: blocked,
        loading: loading || a.loading,
        pressed: a is ToggleAction ? a.checked : null,
        ariaLabel: a.label,
        onClick: onClick ?? () {},
        icon: icon ?? Text(a.label),
      );
    }
    return Button(
      variant: variant,
      controlSize: size,
      appearance: appearance,
      disabled: blocked,
      loading: loading || a.loading,
      pressed: a is ToggleAction ? a.checked : null,
      ariaLabel: a.label,
      onClick: onClick ?? () {},
      children: children,
    );
  }
}

/// A trigger that opens a menu of [actions] as a glass bubble that grows out of it and covers it
/// ([MenuSurface]; in a glass group or toolbar it lines up with the trigger's edge on its side of
/// the app, elsewhere it is centred on the trigger), or opens beside it on [side] when [cover] is
/// false (a sidebar rail item): rows with icons, checkable toggles, nested submenus, destructive
/// rows, arrow keys and Escape. The Flutter stand-in for a Radix `DropdownMenu` on
/// `MenuSurface` with the kit's `.lab-actions-menu` rows, and the same menu an [ActionsBar] opens
/// for its groups and overflow. Commands run like in the bar: a returned future blocks repeats
/// until it completes.
class ActionsMenuAnchor extends StatefulWidget {
  const ActionsMenuAnchor({
    super.key,
    required this.label,
    required this.actions,
    required this.builder,
    this.enabled = true,
    this.cover = true,
    this.side = PanelSide.bottom,
    this.gap = 4,
    this.onActionError,
    this.search,
    this.heading,
    this.onSelect,
  });

  /// Accessible name of the menu.
  final String label;
  final List<Action> actions;

  /// Shows a search field on top of the menu (this is its label, "Search wilayas") that filters
  /// the rows by label. For long menus.
  final String? search;

  /// Shown above the rows, with a line under it: who the account menu belongs to.
  final Widget? heading;

  /// Runs when a row is chosen, before its action: closes what the menu was opened from.
  final VoidCallback? onSelect;

  /// Builds the trigger; `open` toggles the menu (null when disabled).
  final Widget Function(VoidCallback? open) builder;
  final bool enabled;

  /// The menu covers its trigger and grows out of it (default). False opens it beside the
  /// trigger on [side], [gap] away, lined up with the trigger's start edge (`MenuSurface`
  /// `cover={false}` on the web).
  final bool cover;

  /// Where the menu opens when it doesn't [cover] its trigger: `end` for a sidebar rail item. It
  /// flips to the other side when there is no room, and drops below the trigger when a side
  /// panel fits neither side.
  final PanelSide side;

  /// Distance from the trigger when the menu doesn't [cover] it, in px.
  final double gap;
  final void Function(Object error, Action action)? onActionError;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(IterableProperty<Action>('actions', actions))
      ..add(
        ObjectFlagProperty<Widget Function(VoidCallback? open)>.has(
          'builder',
          builder,
        ),
      )
      ..add(
        FlagProperty(
          'enabled',
          value: enabled,
          ifFalse: 'disabled',
          defaultValue: true,
        ),
      )
      ..add(
        FlagProperty(
          'cover',
          value: cover,
          ifFalse: 'beside trigger',
          defaultValue: true,
        ),
      )
      ..add(
        EnumProperty<PanelSide>('side', side, defaultValue: PanelSide.bottom),
      )
      ..add(DoubleProperty('gap', gap, defaultValue: 4))
      ..add(StringProperty('search', search, defaultValue: null))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onSelect', onSelect))
      ..add(
        ObjectFlagProperty<void Function(Object error, Action action)?>.has(
          'onActionError',
          onActionError,
        ),
      );
  }

  @override
  State<ActionsMenuAnchor> createState() => _ActionsMenuAnchorState();
}

class _ActionsMenuAnchorState extends State<ActionsMenuAnchor> {
  final _pending = <String>{};

  void _execute(Action action, [bool? checked]) {
    if (action is GroupAction) return;
    if (action.disabled || action.loading || _pending.contains(action.id)) {
      return;
    }
    widget.onSelect?.call();
    setState(() => _pending.add(action.id));
    () async {
      try {
        switch (action) {
          case ToggleAction():
            await action.onCheckedChange(checked ?? !action.checked);
          case CommandAction():
            await action.onAction();
          case GroupAction():
            break;
        }
      } catch (error) {
        widget.onActionError?.call(error, action);
      } finally {
        if (mounted) setState(() => _pending.remove(action.id));
      }
    }();
  }

  @override
  Widget build(BuildContext context) => _MenuAnchor(
    label: widget.label,
    actions: widget.actions,
    pending: _pending,
    execute: _execute,
    enabled: widget.enabled && widget.actions.isNotEmpty,
    toolbar: null,
    cover: widget.cover,
    side: widget.side,
    gap: widget.gap,
    search: widget.search,
    heading: widget.heading,
    builder: widget.builder,
  );
}

/// A trigger that opens a menu of actions: a glass bubble growing out of it and covering it (in a
/// toolbar lined up with the trigger's edge on its side of the bounds, else centred), or beside
/// it on [side] (a submenu: beside its row, toward the inline end).
class _MenuAnchor extends StatefulWidget {
  const _MenuAnchor({
    required this.label,
    required this.actions,
    required this.pending,
    required this.execute,
    required this.enabled,
    required this.builder,
    this.onOpen,
    this.cover = true,
    this.side = PanelSide.bottom,
    this.gap = 4,
    this.toolbar = true,
    this.submenu = false,
    this.search,
    this.heading,
  });
  final String label;

  /// Opened from a menu row: no flight, it appears beside its row and goes at once (macOS).
  final bool submenu;

  /// The menu's search field label; null for none.
  final String? search;
  final Widget? heading;

  /// Covers the trigger; false opens beside it on [side], [gap] away, start-aligned (a submenu
  /// is `side: end`, like Radix `SubContent`).
  final bool cover;
  final PanelSide side;
  final double gap;

  /// The trigger sits in a toolbar (the bar), not in content. Null: when it is inside a
  /// [GlassGroup] (a toolbar group, a dock), like the web kit's check of the trigger's ancestors.
  final bool? toolbar;
  final List<Action> actions;
  final Set<String> pending;
  final void Function(Action action, [bool? checked]) execute;
  final bool enabled;
  final bool Function()? onOpen;
  final Widget Function(VoidCallback? open) builder;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(
        FlagProperty(
          'cover',
          value: cover,
          ifFalse: 'beside trigger',
          defaultValue: true,
        ),
      )
      ..add(
        EnumProperty<PanelSide>('side', side, defaultValue: PanelSide.bottom),
      )
      ..add(DoubleProperty('gap', gap, defaultValue: 4))
      ..add(
        FlagProperty(
          'toolbar',
          value: toolbar,
          ifTrue: 'toolbar',
          ifFalse: 'content',
          defaultValue: true,
        ),
      )
      ..add(IterableProperty<Action>('actions', actions))
      ..add(IterableProperty<String>('pending', pending))
      ..add(
        ObjectFlagProperty<void Function(Action action, [bool? checked])>.has(
          'execute',
          execute,
        ),
      )
      ..add(FlagProperty('enabled', value: enabled, ifFalse: 'disabled'))
      ..add(FlagProperty('submenu', value: submenu, ifTrue: 'submenu'))
      ..add(StringProperty('search', search, defaultValue: null))
      ..add(ObjectFlagProperty<bool Function()?>.has('onOpen', onOpen))
      ..add(
        ObjectFlagProperty<Widget Function(VoidCallback? open)>.has(
          'builder',
          builder,
        ),
      );
  }

  @override
  State<_MenuAnchor> createState() => _MenuAnchorState();
}

class _MenuAnchorState extends State<_MenuAnchor> {
  bool _open = false;
  final _anchor = FocusNode(
    debugLabel: 'Menu trigger',
    canRequestFocus: false,
    skipTraversal: true,
  );

  /// A submenu under a mouse: opens while its row is hovered and closes a moment after the
  /// pointer leaves both the row and the submenu, so a diagonal move toward it keeps it (macOS).
  Timer? _hover;
  bool _overRow = false, _overPanel = false;
  static const _openDelay = Duration(milliseconds: 90);
  static const _closeGrace = Duration(milliseconds: 260);

  @override
  void dispose() {
    _hover?.cancel();
    _anchor.dispose();
    super.dispose();
  }

  void _toggle() {
    _hover?.cancel();
    // A hovered submenu stays open on click, like a macOS menu.
    if (_open) return widget.submenu && _overRow ? null : _close();
    _show();
  }

  void _show() {
    if (_open || !widget.enabled) return;
    if (widget.onOpen?.call() == false) return;
    setState(() => _open = true);
  }

  void _pointer({bool? row, bool? panel}) {
    _overRow = row ?? _overRow;
    _overPanel = panel ?? _overPanel;
    _hover?.cancel();
    if (_overRow || _overPanel) {
      if (!_open) _hover = Timer(_openDelay, _show);
    } else if (_open) {
      _hover = Timer(_closeGrace, () {
        if (_overRow || _overPanel) return;
        setState(() => _open = false);
      });
    }
  }

  /// Closes the menu and returns focus to its trigger, like Radix.
  void _close() {
    _hover?.cancel();
    if (!_open) return;
    setState(() => _open = false);
    for (final node in _anchor.descendants) {
      if (node.canRequestFocus && !node.skipTraversal) {
        node.requestFocus();
        break;
      }
    }
  }

  @override
  Widget build(BuildContext context) => AnchoredPanel(
    open: _open,
    // A click on a hovered submenu's own row is not a press outside it.
    onDismiss: () => widget.submenu && _overRow ? null : _close(),
    cover: widget.cover,
    side: widget.cover ? PanelSide.bottom : widget.side,
    align: !widget.cover
        ? PanelAlign.start
        : ((widget.toolbar ??
                  context.findAncestorWidgetOfExactType<GlassGroup>() != null)
              ? null
              : PanelAlign.center),
    sideOffset: widget.cover ? 0 : widget.gap,
    panel: (context) => _hoverable(
      panel: true,
      child: _ActionsMenu(
        label: widget.label,
        actions: widget.actions,
        instant: widget.submenu,
        search: widget.search,
        heading: widget.heading,
        pending: widget.pending,
        execute: (action, [checked]) {
          _close();
          widget.execute(action, checked);
        },
        close: _close,
      ),
    ),
    child: _hoverable(
      panel: false,
      child: Focus(
        focusNode: _anchor,
        child: widget.builder(widget.enabled ? _toggle : null),
      ),
    ),
  );

  Widget _hoverable({required bool panel, required Widget child}) =>
      !widget.submenu
      ? child
      : MouseRegion(
          onEnter: (_) => panel ? _pointer(panel: true) : _pointer(row: true),
          onExit: (_) => panel ? _pointer(panel: false) : _pointer(row: false),
          child: child,
        );
}

/// `.lab-actions-menu` on a [MenuSurface]: rows of actions, checkable toggles, submenus.
class _ActionsMenu extends StatefulWidget {
  const _ActionsMenu({
    required this.label,
    required this.actions,
    required this.pending,
    required this.execute,
    required this.close,
    this.instant = false,
    this.search,
    this.heading,
  });
  final String label;
  final List<Action> actions;
  final Set<String> pending;
  final void Function(Action action, [bool? checked]) execute;
  final VoidCallback close;

  /// A submenu: [MenuSurface.instant].
  final bool instant;

  /// The search field's label; null for none.
  final String? search;
  final Widget? heading;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(IterableProperty<Action>('actions', actions))
      ..add(IterableProperty<String>('pending', pending))
      ..add(
        ObjectFlagProperty<void Function(Action action, [bool? checked])>.has(
          'execute',
          execute,
        ),
      )
      ..add(ObjectFlagProperty<VoidCallback>.has('close', close))
      ..add(FlagProperty('instant', value: instant, ifTrue: 'instant'))
      ..add(StringProperty('search', search, defaultValue: null));
  }

  @override
  State<_ActionsMenu> createState() => _ActionsMenuState();
}

class _ActionsMenuState extends State<_ActionsMenu> {
  int _highlight = -1;
  String _query = '';
  final _scope = FocusScopeNode(debugLabel: 'Actions menu');

  /// The rows the search leaves (all of them without one).
  List<Action> get _visible {
    final term = _query.trim().toLowerCase();
    if (widget.search == null || term.isEmpty) return widget.actions;
    return [
      for (final action in widget.actions)
        if (action.label.toLowerCase().contains(term)) action,
    ];
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _scope.requestFocus();
    });
  }

  @override
  void dispose() {
    _scope.dispose();
    super.dispose();
  }

  void _move(int delta) {
    final actions = _visible;
    final n = actions.length;
    if (n == 0) return;
    var next = _highlight;
    for (var i = 0; i < n; i++) {
      next = (next + delta + n) % n;
      if (!actions[next].disabled) break;
    }
    setState(() => _highlight = next);
  }

  @override
  Widget build(BuildContext context) {
    final actions = _visible;
    final search = widget.search;
    final leading = menuHasLeading(actions, widget.pending);
    return FocusScope(
      node: _scope,
      onKeyEvent: (_, event) {
        if (event is! KeyDownEvent && event is! KeyRepeatEvent) {
          return KeyEventResult.ignored;
        }
        final key = event.logicalKey;
        if (key == LogicalKeyboardKey.escape) {
          // Escape clears the search before it closes the menu.
          if (_query.isNotEmpty) {
            setState(() => _query = '');
          } else {
            widget.close();
          }
        } else if (key == LogicalKeyboardKey.arrowDown) {
          _move(1);
        } else if (key == LogicalKeyboardKey.arrowUp) {
          _move(-1);
        } else if (key == LogicalKeyboardKey.enter ||
            // With a search field, Space types.
            (key == LogicalKeyboardKey.space && search == null)) {
          // Enter in the search runs the first match.
          final index = _highlight < 0 && search != null
              ? actions.indexWhere((a) => !a.disabled)
              : _highlight;
          if (index < 0 || index >= actions.length) {
            return KeyEventResult.ignored;
          }
          final a = actions[index];
          if (a is! GroupAction) widget.execute(a);
        } else {
          return KeyEventResult.ignored;
        }
        return KeyEventResult.handled;
      },
      child: MenuSurface(
        label: widget.label,
        instant: widget.instant,
        top: search == null
            ? null
            : MenuSearch(
                label: search,
                value: _query,
                onValueChange: (value) => setState(() {
                  _query = value;
                  _highlight = -1;
                }),
              ),
        child: Column(
          // The menu hugs its rows; it scrolls when it has less room.
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ?widget.heading,
            for (var i = 0; i < actions.length; i++)
              _MenuRow(
                action: actions[i],
                highlighted: i == _highlight,
                loading:
                    actions[i].loading ||
                    widget.pending.contains(actions[i].id),
                leadingSlot: leading,
                onHover: () => setState(() => _highlight = i),
                pending: widget.pending,
                execute: widget.execute,
              ),
            if (search != null && actions.isEmpty)
              MenuEmpty(child: Text(I18n.of(context).t('lab.menu.noMatches'))),
          ],
        ),
      ),
    );
  }
}

class _MenuRow extends StatelessWidget {
  const _MenuRow({
    required this.action,
    required this.highlighted,
    required this.loading,
    required this.leadingSlot,
    required this.onHover,
    required this.pending,
    required this.execute,
  });
  final Action action;
  final bool highlighted, loading;

  /// Some row of this menu has an icon (or a check, or a loader): every row keeps the slot so the
  /// labels line up. Without one, no row reserves it.
  final bool leadingSlot;
  final VoidCallback onHover;
  final Set<String> pending;
  final void Function(Action action, [bool? checked]) execute;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<Action>('action', action))
      ..add(
        FlagProperty('highlighted', value: highlighted, ifTrue: 'highlighted'),
      )
      ..add(FlagProperty('loading', value: loading, ifTrue: 'loading'))
      ..add(
        FlagProperty('leadingSlot', value: leadingSlot, ifTrue: 'leading slot'),
      )
      ..add(ObjectFlagProperty<VoidCallback>.has('onHover', onHover))
      ..add(IterableProperty<String>('pending', pending))
      ..add(
        ObjectFlagProperty<void Function(Action action, [bool? checked])>.has(
          'execute',
          execute,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final a = action;
    final disabled =
        a.disabled || loading || (a is GroupAction && a.actions.isEmpty);
    final destructive = a.destructive || a.variant == ButtonVariant.destructive;
    final Widget? leading = !leadingSlot
        ? null
        : loading
        ? const SizedBox.square(dimension: 17)
        : a is ToggleAction
        ? (a.checked ? const F7Checkmark(size: 18) : const SizedBox.shrink())
        : (a.icon ?? const SizedBox.shrink());
    Widget row(VoidCallback? onTap) => MenuRow(
      leading: leading,
      label: Text(a.label),
      trailing: a is GroupAction
          ? Padding(
              padding: const EdgeInsetsDirectional.only(start: 12),
              // Points toward the inline end, where the submenu opens.
              child: Transform.flip(
                flipX: Directionality.of(context) == TextDirection.rtl,
                child: const F7ChevronRight(size: 16),
              ),
            )
          : null,
      highlighted: highlighted,
      destructive: destructive,
      enabled: !disabled,
      onHover: onHover,
      onTap: onTap,
    );
    final Widget item = a is GroupAction
        ? _MenuAnchor(
            label: a.label,
            actions: a.actions,
            pending: pending,
            execute: execute,
            enabled: !disabled,
            onOpen: a.onOpen,
            cover: false,
            side: PanelSide.end,
            submenu: true,
            search: a.search,
            builder: row,
          )
        : row(() => execute(a));
    return Semantics(
      button: true,
      checked: a is ToggleAction ? a.checked : null,
      enabled: !disabled,
      label: a.label,
      excludeSemantics: true,
      child: item,
    );
  }
}

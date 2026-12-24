import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../scroll/metrics.dart'
    show floatingBarBottom, floatingBarSide, tabBarPresence;
import '../scroll/scroll_area.dart';

import '../glass/container.dart';
import '../i18n/i18n.dart';
import '../icons/f7.dart' show F7Search;
import '../layout/size_reporter.dart';
import '../physics/motion_value.dart';
import '../physics/spring.dart';
import '../platform/keyboard_scope.dart';
import '../primitives/segmented.dart' show SegmentOption;
import '../primitives/segmented_model.dart' show SelectionSemantics;
import '../primitives/selection_track.dart';
import '../scaffold.dart';
import '../theme.dart';
import '../theme/surfaces.dart' show FocusRing;
import '../theme/tokens.dart';
import 'tab_view_minimize.dart';

/// One top-level destination of a [TabView].
@immutable
class Tab {
  const Tab({
    required this.id,
    required this.label,
    required this.icon,
    this.badge,
    required this.content,
  });

  /// Stable id; also the value of `value`.
  final String id;

  /// Short label in sentence case (one word is best).
  final String label;

  /// Icon shown above (phones) or before (wide) the label.
  final Widget icon;

  /// A short count on the icon's corner for something that needs action, e.g. unconfirmed orders
  /// ("8"). It is part of the tab's accessible name ("Orders, 8").
  final String? badge;

  /// The tab's content, usually a NavigationStack. It stays mounted while other tabs show.
  final Widget content;
}

/// A tab with the search role (iOS 26) of a [TabView]: its own round glass bubble after the bar,
/// which stays a small circle at the trailing edge when the bar minimizes. Selecting it shows its
/// content like any tab.
@immutable
class SearchTab {
  const SearchTab({
    required this.id,
    required this.label,
    this.icon,
    required this.content,
  });

  /// Stable id; also the value of `value` while search shows.
  final String id;

  /// Accessible name of the bubble ("Search").
  final String label;

  /// The bubble's glyph; a magnifying glass by default.
  final Widget? icon;

  /// The search screen. It stays mounted while other tabs show.
  final Widget content;
}

/// How the tab bar reacts to scrolling.
enum TabMinimize {
  /// The bar shrinks to the selected tab while content scrolls down and comes back on scroll up
  /// or a tap, like iOS 26.
  scroll,

  /// Scrolling down shrinks the whole bar a little (its labels fade, its icons centre, every tab
  /// stays tappable) and scrolling up grows it back, each a spring to the end. Phones only: the
  /// wide bar keeps its labels.
  compact,

  /// The bar stays full.
  never,
}

/// App-level tabs, like iOS: each tab keeps its own content (and stack) alive, a floating glass
/// tab bar switches between them, and while the person scrolls down it shrinks to the selected
/// tab so content gets the screen. Picking the current tab again returns it to the top. The twin
/// of `TabView` in `@feeef.dev/ui/containers/tab-view`. The bar's height (+ the toolbar inset) is
/// reserved in every panel through [ScrollExtraBottom].
///
/// The bar is a segmented control with tab semantics (the shared selection track): press the
/// selected tab and it becomes a glass lens you can drag across the tabs; the tab under it on
/// release is chosen. Tabs can carry a count ([Tab.badge]).
class TabView extends StatefulWidget {
  const TabView({
    super.key,
    required this.tabs,
    required this.value,
    required this.onChange,
    this.onReselect,
    this.minimize = TabMinimize.scroll,
    this.accessory,
    this.search,
    this.label,
    this.showBar = true,
  });

  /// 2–5 top-level destinations.
  final List<Tab> tabs;

  /// Selected tab id (controlled).
  final String value;

  /// Called when the person picks another tab: a tap, a drag of the selection released on it, or
  /// an arrow, Home or End key (tabs activate as the keyboard reaches them).
  final ValueChanged<String> onChange;

  /// Called when the person picks the tab that is already selected: pop its stack to the root,
  /// or (the default) scroll its content back to the top.
  final ValueChanged<String>? onReselect;

  /// `scroll` (default) minimizes the bar while content scrolls down; `compact` shrinks it a
  /// little and hides its labels; `never` keeps it full.
  final TabMinimize minimize;

  /// A persistent control beside the tabs (a mini player, a call in progress). Sits above the bar,
  /// as wide as the bar and the search bubble together, and between them when minimized.
  final Widget? accessory;

  /// A tab with the search role: its own round bubble after the bar. While it shows, the bar
  /// stays full.
  final SearchTab? search;

  /// Accessible name of the tab bar. Translated when null.
  final String? label;

  /// Shows the floating phone tab bar. Set false when the same destinations live in a
  /// wide scaffold sidebar; mounted panels and their state stay intact, with no bar reservation.
  final bool showBar;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(IterableProperty<String>('tabs', [for (final tab in tabs) tab.id]))
      ..add(StringProperty('value', value))
      ..add(ObjectFlagProperty<ValueChanged<String>>.has('onChange', onChange))
      ..add(
        ObjectFlagProperty<ValueChanged<String>?>.has('onReselect', onReselect),
      )
      ..add(
        EnumProperty<TabMinimize>(
          'minimize',
          minimize,
          defaultValue: TabMinimize.scroll,
        ),
      )
      ..add(StringProperty('search', search?.id, defaultValue: null))
      ..add(StringProperty('label', label, defaultValue: null))
      ..add(
        FlagProperty(
          'showBar',
          value: showBar,
          ifFalse: 'bar hidden',
          defaultValue: true,
        ),
      );
  }

  @override
  State<TabView> createState() => _TabViewState();
}

class _TabViewState extends State<TabView> {
  late final Set<String> _visited = {widget.value};

  /// Past halfway minimized: a press on the bar only brings it back and the pill can't be dragged.
  bool _minimized = false;

  /// `--lab-tab-chrome`: the full chrome's measured height (64 before the first layout).
  double _chrome = 64;
  final _panelKeys = <String, GlobalKey>{};

  /// How much of the bar shows (1: all). The keyboard takes its place: the bar stays where it is,
  /// under the keyboard, and comes back when the keyboard leaves.
  final _presence = MotionValue(1, 0.002);
  bool _keyboardDragged = false;

  /// A switched-to panel fades in quickly; it never slides (tabs are siblings, not depth).
  final _fade = MotionValue(1, 0.004);
  final _opacity = ValueNotifier<double>(1);
  final _unsubscribe = <void Function()>[];

  // Minimizing is one progress value, 0 (full bar, accessory above) to 1 (the selected tab as a
  // bubble with the accessory beside it). Scrolling moves it directly, so the morph follows the
  // finger and reverses with it; when scrolling stops it settles on the nearer end. Every frame
  // places the pieces from boxes measured at rest (tab_view_minimize.dart) and asks the chrome's
  // glass container to re-measure, so the material tracks the bubbles exactly.
  final _progress = MotionValue(0, 0.001);
  final _minimize = SelectionMinimize();
  final _frame = ValueNotifier<MinimizeFrame?>(null);
  MinimizeBoxes? _boxes;

  /// Compacting: the tabs' scale from their top-left corner (1 otherwise).
  double _trackScale = 1;

  /// Compacting: the end the bar heads to and the scroll run in one direction.
  CompactScroll _run = (target: 0, run: 0);
  bool _wide = false;
  GlassMemberRegistry? _glass;
  Timer? _idle;

  /// With reduced motion, the scroll position's progress: the bar shows only its nearer end.
  double _reducedProgress = 0;
  final _chromeKey = GlobalKey();
  final _barKey = GlobalKey();
  final _trackKey = GlobalKey();
  final _accessoryKey = GlobalKey();
  final _searchKey = GlobalKey();

  bool get _searching => widget.search?.id == widget.value;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(IterableProperty<String>('visited', _visited))
      ..add(DoubleProperty('minimizeProgress', _progress.get()))
      ..add(FlagProperty('minimized', value: _minimized, ifTrue: 'minimized'))
      ..add(DoubleProperty('chromeHeight', _chrome, unit: 'px'))
      ..add(DoubleProperty('panelOpacity', _opacity.value, defaultValue: 1.0));
  }

  @override
  void initState() {
    super.initState();
    _unsubscribe
      ..add(_fade.subscribe((v) => _opacity.value = v))
      ..add(_progress.subscribe(_paint))
      ..add(
        _presence.subscribe((_) {
          if (mounted) setState(() {});
        }),
      );
  }

  /// The safe area under the resting bar, also while the keyboard covers it.
  double _safeBottom(BuildContext context) {
    final keyboard = KeyboardScope.of(context);
    return keyboard.height > 0
        ? keyboard.safeBottom
        : MediaQuery.maybePaddingOf(context)?.bottom ?? 0;
  }

  /// Room the full bar takes over the safe area.
  double _reserve(BuildContext context) {
    final safe = _safeBottom(context);
    final inset = ThemeProvider.of(context).sizes.toolbarInset;
    return _chrome + floatingBarBottom(inset, safe) - safe;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final keyboard = KeyboardScope.of(context);
    if (keyboard.height > 0) {
      final next = keyboard.dragging
          ? 0.0
          : tabBarPresence(
              math.max(0, keyboard.height - keyboard.safeBottom),
              _reserve(context),
            );
      if (_presence.isAnimating || _presence.get() != next) _presence.set(next);
    } else if (_keyboardDragged) {
      // Dragged away: the keyboard is gone from under the finger, so the bar arrives by itself.
      _presence.animateTo(1, instant: reducedMotionOf(context));
    } else if (!_presence.isAnimating && _presence.get() != 1) {
      _presence.set(1);
    }
    _keyboardDragged = keyboard.dragging;
  }

  @override
  void didUpdateWidget(TabView old) {
    super.didUpdateWidget(old);
    if (old.value != widget.value) {
      _visited.add(widget.value);
      final reduced = reducedMotionOf(context);
      if (reduced) {
        _fade.set(1);
      } else {
        _fade.set(0);
        _fade.animateTo(1, spring: const Spring(duration: 0.22, bounce: 0));
      }
    }
    if ((old.accessory == null) != (widget.accessory == null) ||
        (old.search == null) != (widget.search == null)) {
      _boxes = null;
    }
    // Another minimize mode starts from the full bar.
    if (old.minimize != widget.minimize && _progress.get() > 0) {
      _progress.stop();
      _progress.set(0);
      _setMinimized(false);
    }
    // Opening search brings the bar back in full.
    if (_searching && _progress.get() > 0) _settle(0);
  }

  @override
  void dispose() {
    for (final off in _unsubscribe) {
      off();
    }
    _idle?.cancel();
    _fade.stop();
    _progress.stop();
    _presence.stop();
    _opacity.dispose();
    _frame.dispose();
    _minimize.dispose();
    super.dispose();
  }

  void _setMinimized(bool next) {
    if (next != _minimized) setState(() => _minimized = next);
  }

  /// The boxes of the full chrome, in its own pixels (measured on the first minimizing frame,
  /// while the layout is still the full bar's).
  MinimizeBoxes? _measure() {
    final chrome = _chromeKey.currentContext?.findRenderObject() as RenderBox?;
    if (chrome == null || !chrome.attached || !chrome.hasSize) return null;
    Rect? local(GlobalKey key) {
      final box = key.currentContext?.findRenderObject() as RenderBox?;
      if (box == null || !box.attached || !box.hasSize) return null;
      return MatrixUtils.transformRect(
        box.getTransformTo(chrome),
        Offset.zero & box.size,
      );
    }

    final bar = local(_barKey);
    final track = local(_trackKey);
    final selected = _minimize.measure(chrome);
    if (bar == null || track == null || selected == null) return null;
    return MinimizeBoxes(
      chrome: Offset.zero & chrome.size,
      bar: bar,
      track: track.width,
      option: selected.option,
      icon: selected.icon,
      accessory: local(_accessoryKey),
      search: local(_searchKey),
      gap: ThemeProvider.of(context).sizes.toolbarGap,
      rtl: Directionality.of(context) == TextDirection.rtl,
    );
  }

  void _paint(double p) {
    if (!mounted) return;
    if (p <= 0) {
      _boxes = null;
      _trackScale = 1;
      _minimize.set(0, Offset.zero);
      _frame.value = null;
      _glass?.requestMeasure();
      return;
    }
    final at = _boxes ??= _measure();
    if (at == null) return;
    if (widget.minimize == TabMinimize.compact) {
      // Compact: the bar's box and its tabs scale together; the labels fade and every icon centres.
      final compact = compactGeometry(at, p);
      _trackScale = compact.scale;
      _minimize.set(p, compact.icon, compact: true);
      _frame.value = MinimizeFrame(
        bar: compact.bar,
        accessory: compact.accessory,
        search: compact.search,
        trackShift: Offset.zero,
        icon: compact.icon,
      );
      _glass?.requestMeasure();
      return;
    }
    _trackScale = 1;
    final frame = minimizeGeometry(at, p);
    _minimize.set(p, frame.icon);
    _frame.value = frame;
    _glass?.requestMeasure();
  }

  /// Springs to one end (a tap on the small bar, a tab change, scrolling stopped halfway).
  void _settle(int to) {
    _idle?.cancel();
    _reducedProgress = to.toDouble();
    _setMinimized(to == 1);
    if (reducedMotionOf(context)) {
      _progress.stop();
      _progress.set(to.toDouble());
      return;
    }
    // Compact rides Apple's `.smooth` spring (no bounce: the bar never grows past its rest size).
    _progress.animateTo(
      to.toDouble(),
      spring: widget.minimize == TabMinimize.compact
          ? Springs.smooth
          : Springs.snappy,
    );
  }

  /// Scrolling the visible tab drives the progress: down shrinks, up (or reaching the top)
  /// restores.
  bool _onScroll(String id, ScrollUpdateNotification n) {
    if (!widget.showBar) return false;
    // While search shows the bar stays full: no tab of its own is selected to fold to.
    if (widget.minimize == TabMinimize.never ||
        id != widget.value ||
        _searching) {
      return false;
    }
    if (n.metrics.axis != Axis.vertical) return false;
    final delta = n.scrollDelta ?? 0;
    final top = n.metrics.pixels;
    if (widget.minimize == TabMinimize.compact) {
      // The wide bar keeps its labels side by side: nothing to compact.
      if (_wide) return false;
      final current = _minimized ? 1 : 0;
      _run = compactScroll((target: current, run: _run.run), delta, top);
      if (_run.target != current) _settle(_run.target);
      return false;
    }
    if (reducedMotionOf(context)) {
      // Reduced motion: the bar jumps between its ends, never showing a frame between them.
      _reducedProgress = minimizeProgress(_reducedProgress, delta, top);
      final end = _reducedProgress >= 0.5 ? 1 : 0;
      if (end != _progress.get()) _settle(end);
      return false;
    }
    final next = minimizeProgress(_progress.get(), delta, top);
    _progress.stop();
    _progress.set(next);
    _setMinimized(next >= 0.5);
    _idle?.cancel();
    _idle = Timer(const Duration(milliseconds: 140), () {
      if (!mounted) return;
      final p = _progress.get();
      if (p > 0 && p < 1) _settle(p >= 0.5 ? 1 : 0);
    });
    return false;
  }

  /// The panel's first vertical scroll view (the web kit's first `.lab-scroll-viewport`).
  ScrollableState? _scrollableIn(String id) {
    final root = _panelKeys[id]?.currentContext;
    if (root == null) return null;
    ScrollableState? found;
    void visit(Element element) {
      if (found != null) return;
      if (element is StatefulElement &&
          element.state is ScrollableState &&
          (element.state as ScrollableState).position.axis == Axis.vertical) {
        found = element.state as ScrollableState;
        return;
      }
      element.visitChildren(visit);
    }

    (root as Element).visitChildren(visit);
    return found;
  }

  void _reselect(String id) {
    final reselect = widget.onReselect;
    if (reselect != null) {
      reselect(id);
      return;
    }
    final position = _scrollableIn(id)?.position;
    if (position == null) return;
    final reduced = reducedMotionOf(context);
    if (reduced) {
      position.jumpTo(0);
    } else {
      position.animateTo(
        0,
        duration: const Duration(milliseconds: 420),
        curve: MotionTokens.ease,
      );
    }
  }

  void _select(String id, [SelectionSource? source]) {
    // Keys activate the tab they reach and leave the bar as it is.
    if (source == SelectionSource.key) {
      widget.onChange(id);
      return;
    }
    // A press on the small bar only brings it back (compact keeps every tab tappable).
    if (_minimized &&
        source == SelectionSource.press &&
        widget.minimize == TabMinimize.scroll) {
      _settle(0);
      return;
    }
    _settle(0);
    if (id == widget.value) {
      _reselect(id);
    } else {
      widget.onChange(id);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final scale = theme.sizes.radiusScale;
    final safe = MediaQuery.maybePaddingOf(context) ?? EdgeInsets.zero;
    final inset = theme.sizes.toolbarInset;
    final side = math.max(inset, floatingBarSide);
    // The fill also reaches under the keyboard, whose corners are round.
    return ColoredBox(
      color: c.surface,
      child: KeyboardInset(
        child: LayoutBuilder(
          builder: (context, constraints) {
            // Wide (container ≥ 600px): icon and label in one row, the bar as wide as its tabs.
            final wide = _wide = constraints.maxWidth >= 600;
            final chromeWidth = math.max(0.0, constraints.maxWidth - side * 2);
            final search = widget.search;
            final panels = [
              for (final tab in widget.tabs)
                if (_visited.contains(tab.id)) _panel(tab.id, tab.content),
              if (search != null && _visited.contains(search.id))
                _panel(search.id, search.content),
            ];
            // iOS's selected tab: a quiet pill (light: the ground 7% darker; dark: 16% lighter, iOS
            // 26.3 in the light tunnel, LENS-MEASURED.md §7) under accent ink, with no shadow; the lens
            // keeps the accent, so the tab under a dragged drop reads as the one that opens.
            final dark =
                ThemeProvider.of(context).brightness == Brightness.dark;
            final pill = c.ink.withValues(
              alpha: c.ink.a * (dark ? 0.16 : 0.07),
            );
            final ink = tabInk(c, dark: dark);
            final track = KeyedSubtree(
              key: _trackKey,
              child: SelectionTrack<String>(
                semantics: SelectionSemantics.tab,
                layout: SelectionLayout.stacked,
                // Side-by-side labels need their own width, as in the web tab bar.
                equalWidth: !wide,
                sizes: wide ? _wideTabs : _tabs,
                pill: SelectionPillPaint(fill: pill, ink: ink, lensInk: ink),
                label: widget.label ?? I18n.of(context).t('lab.nav.tabs'),
                value: widget.value,
                onSelect: _select,
                draggable:
                    !_minimized || widget.minimize == TabMinimize.compact,
                minimize: _minimize,
                options: [
                  for (final tab in widget.tabs)
                    SegmentOption(
                      value: tab.id,
                      label: tab.label,
                      icon: tab.icon,
                      badge: tab.badge,
                    ),
                ],
              ),
            );
            final accessory = widget.accessory;
            final gap = theme.sizes.toolbarGap;
            // The search bubble's share of the row: a 62pt circle `gap` after the bar.
            final searchShare = search == null ? 0.0 : 62 + gap;
            // The row is never wider than its tabs need (90pt a tab, like Figma's bars) and centres;
            // the accessory is as wide as the row. Minimized, the pieces spread to the chrome's edges.
            final rowWidth = math.min(
              chromeWidth,
              widget.tabs.length * 90.0 + 16 + searchShare,
            );

            final chrome = ValueListenableBuilder<MinimizeFrame?>(
              valueListenable: _frame,
              builder: (context, frame, _) {
                final at = frame == null ? null : _boxes;
                // iOS 27's bar: a 62pt capsule (its 1px border included) as wide as the chrome allows, 90pt
                // a tab; wide, as wide as its tabs. Minimizing, it clips the tabs (held at their
                // resting width) and moves them so the selected one ends centred in the circle.
                final barHeight = frame?.bar.height ?? 0;
                final radius = frame == null
                    ? 31 * scale
                    : math.min(31 * scale, barHeight / 2);
                Widget bar = GlassGroup(
                  glassId: 'tabs',
                  glassMotion: GlassMotion.follow,
                  radius: radius,
                  child: ClipRRect(
                    clipBehavior: frame == null ? Clip.none : Clip.antiAlias,
                    borderRadius: BorderRadius.circular(
                      math.max(0, radius - 1),
                    ),
                    child: OverflowBox(
                      alignment: Alignment.topLeft,
                      fit: OverflowBoxFit.deferToChild,
                      minWidth: at?.track,
                      maxWidth: at?.track,
                      maxHeight: at == null ? null : double.infinity,
                      child: Transform.scale(
                        scale: frame == null ? 1 : _trackScale,
                        alignment: Alignment.topLeft,
                        child: Transform.translate(
                          offset: frame?.trackShift ?? Offset.zero,
                          child: track,
                        ),
                      ),
                    ),
                  ),
                );
                bar = wide
                    ? ConstrainedBox(
                        constraints: BoxConstraints(maxWidth: chromeWidth),
                        child: IntrinsicWidth(child: bar),
                      )
                    : SizedBox(width: rowWidth - searchShare, child: bar);
                bar = GestureDetector(
                  key: _barKey,
                  behavior: HitTestBehavior.opaque,
                  excludeFromSemantics: true,
                  onTap: _minimized && widget.minimize == TabMinimize.scroll
                      ? () => _settle(0)
                      : null,
                  child: bar,
                );
                Widget? searchBubble;
                if (search != null) {
                  final size = frame?.search?.height ?? 62;
                  searchBubble = _Placed(
                    rest: at?.search,
                    to: frame?.search,
                    child: KeyedSubtree(
                      key: _searchKey,
                      child: SizedBox.square(
                        dimension: frame == null ? 62 : null,
                        child: GlassGroup(
                          glassId: 'search',
                          glassMotion: GlassMotion.follow,
                          radius: math.min(31 * scale, size / 2),
                          // 4 from the glass edge, counting the bubble's 1px border.
                          padding: const EdgeInsets.all(3),
                          child: _SearchButton(
                            label: search.label,
                            selected: _searching,
                            pill: pill,
                            onTap: () => _select(search.id),
                            icon: search.icon,
                          ),
                        ),
                      ),
                    ),
                  );
                }
                return Column(
                  key: _chromeKey,
                  mainAxisSize: MainAxisSize.min,
                  spacing: gap,
                  children: [
                    if (accessory != null)
                      _Placed(
                        rest: at?.accessory,
                        to: frame?.accessory,
                        looseHeight: true,
                        child: KeyedSubtree(
                          key: _accessoryKey,
                          child: SizedBox(
                            width: frame != null
                                ? null
                                : wide
                                ? math.min(chromeWidth, 420)
                                : rowWidth,
                            // iOS 26's bottom accessory: a 48pt capsule as wide as the row.
                            child: GlassGroup(
                              glassId: 'accessory',
                              glassMotion: GlassMotion.follow,
                              radius: 24 * scale,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 3,
                              ),
                              // min-height 48 (border-box).
                              child: ConstrainedBox(
                                constraints: const BoxConstraints(
                                  minHeight: 46,
                                ),
                                child: Align(
                                  alignment: AlignmentDirectional.centerStart,
                                  widthFactor: 1,
                                  child: accessory,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    // The bar and the search bubble, `gap` apart, centred in a row as wide as the
                    // chrome (minimized pieces reach its edges and are hit there).
                    SizedBox(
                      width: chromeWidth,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        spacing: gap,
                        children: [
                          _Placed(rest: at?.bar, to: frame?.bar, child: bar),
                          ?searchBubble,
                        ],
                      ),
                    ),
                  ],
                );
              },
            );

            final presence = _presence.get();
            final hidden = presence < 0.5;
            return ClipRect(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  ...panels,
                  // A floating bar: --lab-toolbar-inset (the shell gap G by default) from the panel,
                  // the accessory --lab-toolbar-gap above it.
                  if (widget.showBar)
                    Positioned(
                      left: side + safe.left,
                      right: side + safe.right,
                      // It rests on the screen's edge, not on the keyboard, which covers it.
                      bottom:
                          floatingBarBottom(inset, _safeBottom(context)) -
                          KeyboardScope.of(context).height,
                      child: SizeReporter(
                        onSize: (size) {
                          // Measured only while full: shrinking the reserve would clamp scroll
                          // positions and read as a scroll up, expanding the bar again.
                          if (!mounted ||
                              _progress.get() > 0 ||
                              size.height == _chrome) {
                            return;
                          }
                          setState(() => _chrome = size.height);
                        },
                        child: IgnorePointer(
                          ignoring: hidden,
                          child: ExcludeFocus(
                            excluding: hidden,
                            child: ExcludeSemantics(
                              excluding: hidden,
                              child: Opacity(
                                opacity: presence.clamp(0.0, 1.0),
                                child: GlassBar(
                                  child: GlassScope(
                                    child: Builder(
                                      builder: (context) {
                                        _glass = GlassMember.of(context);
                                        return chrome;
                                      },
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }

  Widget _panel(String id, Widget child) {
    final active = id == widget.value;
    final key = _panelKeys.putIfAbsent(id, GlobalKey.new);
    Widget content = NotificationListener<ScrollUpdateNotification>(
      onNotification: (n) => _onScroll(id, n),
      child: ScrollExtraBottom(
        // The scroll area adds the safe area itself: what the bar takes above it.
        value: widget.showBar ? _reserve(context) * _presence.get() : 0,
        presence: widget.showBar ? _presence.get() : 1,
        child: child,
      ),
    );
    // The wrapper stays the same for every panel so switching never remounts content.
    content = ValueListenableBuilder<double>(
      valueListenable: _opacity,
      builder: (context, v, child) =>
          Opacity(opacity: active ? v.clamp(0.0, 1.0) : 1, child: child),
      child: content,
    );
    return Positioned.fill(
      key: ValueKey(id),
      child: Offstage(
        offstage: !active,
        child: TickerMode(
          enabled: active,
          child: ExcludeFocus(
            excluding: !active,
            child: Semantics(
              container: true,
              role: SemanticsRole.tabPanel,
              child: KeyedSubtree(key: key, child: content),
            ),
          ),
        ),
      ),
    );
  }
}

/// The selected tab's ink (`--lab-tab-ink`): the primary in light appearance. In dark iOS adds the
/// tint to the glass under it (about the seed plus half the glass), not the theme's whitened
/// accent: the seed lifted by 40 levels stands in for half a typical glass.
Color tabInk(ColorTokens c, {required bool dark}) {
  if (!dark) return c.primary;
  double lift(double channel) => math.min(1.0, channel + 40 / 255);
  final seed = c.seed;
  return Color.from(
    alpha: 1,
    red: lift(seed.r),
    green: lift(seed.g),
    blue: lift(seed.b),
  );
}

/// `.lab-tab-track` (iOS 27): 54pt tabs in a 4pt inset sharing the bar equally, each a tenth
/// wider than its share, at least 72 wide; padding 6 / 8 / 7, the glyph in a 28pt line over a Semibold 10 / 12
/// label, 0.5pt apart. The inset counts the bubble's 1px border (the web track overlaps it), so
/// the bar is 62 tall.
const _tabs = SelectionTrackSizes(
  height: 54,
  inset: 3,
  gap: 0,
  // iOS 26.3: four 75.5pt pills in the light tunnel's 282pt inside, four 94.7pt pills in
  // CtlLab's 352pt: a tenth wider than a share, overlapping the one before by that tenth.
  overlapShare: 0.1,
  padding: 8,
  paddingTop: 6,
  paddingBottom: 7,
  minWidth: 72,
  fontSize: 10,
  fontWeight: FontWeight.w500,
  lineHeight: 12,
  iconLine: 28,
  // Framework7 at 28 inks within ⅔pt of iOS 26's tab symbols (F7HouseFill 27.4 × 24.6 vs
  // house.fill 27 × 24, the light tunnel).
  iconSize: 28,
  contentGap: 0.5,
);

/// Wide (`@container lab-tab-view (min-width: 600px)`): 44px tabs, 16px sides, 14px / 17px labels
/// beside the icon, 8px apart.
const _wideTabs = SelectionTrackSizes(
  height: 44,
  inset: 3,
  gap: 0,
  padding: 16,
  fontSize: 14,
  fontWeight: FontWeight.w500,
  lineHeight: 17,
  iconLine: 28,
  contentGap: 8,
  direction: Axis.horizontal,
);

/// A piece of the chrome placed by the minimize geometry: at rest ([rest] null) it lays out as its
/// child; minimizing, it keeps the size it had at rest (so the chrome keeps its height) and draws
/// its child in [to] (relative to the chrome, like [rest]), the child's height its own when
/// [looseHeight].
class _Placed extends SingleChildRenderObjectWidget {
  const _Placed({
    required this.rest,
    required this.to,
    this.looseHeight = false,
    required super.child,
  });
  final Rect? rest, to;
  final bool looseHeight;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<Rect?>('rest', rest, defaultValue: null))
      ..add(DiagnosticsProperty<Rect?>('to', to, defaultValue: null))
      ..add(
        FlagProperty(
          'looseHeight',
          value: looseHeight,
          ifTrue: 'loose height',
          defaultValue: false,
        ),
      );
  }

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderPlaced(rest, to, looseHeight);

  @override
  void updateRenderObject(BuildContext context, _RenderPlaced renderObject) {
    renderObject
      ..rest = rest
      ..to = to
      ..looseHeight = looseHeight;
  }
}

class _RenderPlaced extends RenderShiftedBox {
  _RenderPlaced(this._rest, this._to, this._looseHeight) : super(null);

  Rect? _rest;
  set rest(Rect? value) {
    if (value == _rest) return;
    _rest = value;
    markNeedsLayout();
  }

  Rect? _to;
  set to(Rect? value) {
    if (value == _to) return;
    _to = value;
    markNeedsLayout();
  }

  bool _looseHeight;
  set looseHeight(bool value) {
    if (value == _looseHeight) return;
    _looseHeight = value;
    markNeedsLayout();
  }

  bool get _placing => _rest != null && _to != null;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DiagnosticsProperty<Rect?>('rest', _rest, defaultValue: null))
      ..add(DiagnosticsProperty<Rect?>('to', _to, defaultValue: null))
      ..add(
        FlagProperty(
          'looseHeight',
          value: _looseHeight,
          ifTrue: 'loose height',
          defaultValue: false,
        ),
      );
  }

  /// Placed, the child is hit where it is drawn, outside this box's resting bounds too.
  @override
  bool hitTest(BoxHitTestResult result, {required Offset position}) {
    if (!_placing) return super.hitTest(result, position: position);
    if (!hitTestChildren(result, position: position)) return false;
    result.add(BoxHitTestEntry(this, position));
    return true;
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) => _placing
      ? constraints.constrain(_rest!.size)
      : child?.getDryLayout(constraints) ?? constraints.smallest;

  @override
  void performLayout() {
    final child = this.child;
    if (child == null) {
      size = constraints.smallest;
      return;
    }
    final data = child.parentData! as BoxParentData;
    if (!_placing) {
      child.layout(constraints, parentUsesSize: true);
      size = child.size;
      data.offset = Offset.zero;
      return;
    }
    final to = _to!;
    child.layout(
      BoxConstraints(
        minWidth: to.width,
        maxWidth: to.width,
        minHeight: _looseHeight ? 0 : to.height,
        maxHeight: _looseHeight ? double.infinity : to.height,
      ),
      parentUsesSize: true,
    );
    size = constraints.constrain(_rest!.size);
    data.offset = to.topLeft - _rest!.topLeft;
  }
}

/// The search role's tab (`.lab-tab-search-button`): a 54pt circle in the bubble's 4pt inset, the
/// magnifying glass in the ink; selected, the bar's quiet pill under accent ink.
class _SearchButton extends StatefulWidget {
  const _SearchButton({
    required this.label,
    required this.selected,
    required this.pill,
    required this.onTap,
    this.icon,
  });

  final String label;
  final bool selected;
  final Color pill;
  final VoidCallback onTap;
  final Widget? icon;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(FlagProperty('selected', value: selected, ifTrue: 'selected'))
      ..add(ColorProperty('pill', pill))
      ..add(ObjectFlagProperty<VoidCallback>.has('onTap', onTap));
  }

  @override
  State<_SearchButton> createState() => _SearchButtonState();
}

class _SearchButtonState extends State<_SearchButton> {
  bool _focused = false;

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final reduced = reducedMotionOf(context);
    final dark = ThemeProvider.of(context).brightness == Brightness.dark;
    final ink = widget.selected ? tabInk(c, dark: dark) : c.ink;
    return Semantics(
      button: true,
      selected: widget.selected,
      label: widget.label,
      onTap: widget.onTap,
      excludeSemantics: true,
      child: FocusableActionDetector(
        mouseCursor: SystemMouseCursors.click,
        onShowFocusHighlight: (v) => setState(() => _focused = v),
        actions: {
          ActivateIntent: CallbackAction<ActivateIntent>(
            onInvoke: (_) {
              widget.onTap();
              return null;
            },
          ),
        },
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onTap,
          child: LayoutBuilder(
            builder: (context, constraints) => FocusRing(
              visible: _focused,
              radius: constraints.biggest.shortestSide / 2,
              child: AnimatedContainer(
                duration: reduced
                    ? Duration.zero
                    : const Duration(milliseconds: 140),
                curve: MotionTokens.ease,
                decoration: ShapeDecoration(
                  shape: const CircleBorder(),
                  color: widget.selected
                      ? widget.pill
                      : widget.pill.withValues(alpha: 0),
                ),
                alignment: Alignment.center,
                child: IconTheme(
                  // F7Search at 28 inks 22pt, the native magnifyingglass's 22.7.
                  data: IconThemeData(color: ink, size: 28),
                  child: widget.icon ?? F7Search(color: ink, size: 28),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

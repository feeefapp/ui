import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../glass/container.dart' show GlassBar;
import '../layout/size_reporter.dart';
import '../scroll/gradient_overlay.dart';
import '../scroll/metrics.dart';
import '../scroll/scroll_area.dart'
    show ScrollAreaPrimary, ScrollExtraBottom, ScrollOverlayInset;
import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../primitives/button.dart';
import '../theme.dart';
import '../theme/color_mix.dart';
import 'chat_bubble.dart';
import 'chat_model.dart';

/// What `renderMessage` is told about the message it draws.
class MessageContext {
  const MessageContext({required this.position, required this.index});

  /// Place in its run of messages from one sender; pass it to `ChatBubble.position`.
  final ChatPosition position;

  /// Index in `messages`.
  final int index;
}

/// Controls a [MessageList] from code.
class MessageListController {
  _MessageListState? _state;

  /// Scrolls to the newest message and keeps following new ones.
  void scrollToBottom({bool animated = true}) =>
      _state?._toBottom(animated: animated);

  /// Scrolls the message with this id into view.
  void scrollToMessage(String id) => _state?._toMessage(id);
}

/// The messages of a conversation: day headers, an unread divider, runs of messages from one
/// sender, older pages loaded at the top without moving what the reader is looking at, and a jump
/// button when new messages arrive while reading older ones. The twin of `MessageList` in
/// `@feeef.dev/ui/chat`. It follows new messages only while the reader is at the bottom, and
/// builds only the rows near the viewport, so thousands of messages stay fast.
class MessageList<T> extends StatefulWidget {
  const MessageList({
    super.key,
    required this.messages,
    required this.getId,
    required this.getTime,
    required this.renderMessage,
    this.getDirection,
    this.getGroup,
    this.unreadFromId,
    this.unreadCount,
    this.unreadLabel,
    this.hasOlder = false,
    this.loadingOlder = false,
    this.onLoadOlder,
    this.loading = false,
    this.empty,
    this.formatDay,
    this.newMessagesLabel,
    this.jumpLabel,
    this.loadOlderLabel,
    this.loadingOlderLabel,
    this.label,
    this.onAtBottomChange,
    this.controller,
    this.top,
    this.bottom,
    this.contentWidth = 760,
  });

  /// The loaded messages, oldest first. Add newer ones at the end and older ones at the start.
  final List<T> messages;

  /// Stable unique id of a message.
  final String Function(T message) getId;

  /// When it was sent: gives the day headers and the grouping.
  final DateTime Function(T message) getTime;

  /// Draws one message, usually a [ChatBubble] with `position` from the context.
  final Widget Function(T message, MessageContext context) renderMessage;

  /// Which side it came from. A new outbound message at the end always scrolls to the bottom; it
  /// also groups runs when [getGroup] is missing.
  final ChatDirection Function(T message)? getDirection;

  /// Sender key: neighbours with the same key within five minutes form a run. Return null for
  /// notes and activity lines. Default: the direction.
  final String? Function(T message)? getGroup;

  /// The first message the reader has not seen: the unread divider goes above it.
  final String? unreadFromId;

  /// Number shown in the divider. Default: the messages from [unreadFromId] on.
  final int? unreadCount;

  /// Text of the divider. Default: the kit's translation of the count.
  final String? unreadLabel;

  /// More messages exist before the first one: shows a load row at the top and asks for them when
  /// the reader scrolls near it.
  final bool hasOlder;

  /// An older page is being fetched. Shows its spinner row; no second request is made.
  final bool loadingOlder;

  /// Fetches the next older page. The list keeps the reader's place when it arrives.
  final VoidCallback? onLoadOlder;

  /// The first page is loading: shows placeholder bubbles.
  final bool loading;

  /// Shown when there are no messages: usually an `EmptyState`.
  final Widget? empty;

  /// Day header text. Default: Today, Yesterday, then "10 December" in the active language.
  final String Function(DateTime at)? formatDay;

  /// Text of the jump button when messages arrived while reading older ones.
  final String Function(int count)? newMessagesLabel;

  /// Accessible name of the jump button when nothing new arrived.
  final String? jumpLabel;

  /// Label of the load-older button.
  final String? loadOlderLabel;

  /// Text of the loading-older row.
  final String? loadingOlderLabel;

  /// Accessible name of the message log.
  final String? label;

  /// The widest the conversation gets: on a wide screen it (and [bottom]) stays a centred column,
  /// so both sides of it are read together.
  final double contentWidth;

  /// Tells whether the reader is at the newest message.
  final ValueChanged<bool>? onAtBottomChange;

  final MessageListController? controller;

  /// Chrome floating over the top edge (a header). The list fills the whole view and runs under
  /// it; its measured height (plus the edge gap on both sides) is reserved at the oldest end.
  final Widget? top;

  /// Chrome floating over the bottom edge (the reply box). Reserved the same way at the newest
  /// end, and lowered over the safe area like a [ScrollArea]'s bottom float.
  final Widget? bottom;

  @override
  State<MessageList<T>> createState() => _MessageListState<T>();
}

class _MessageListState<T> extends State<MessageList<T>> {
  final _own = ScrollController();
  ScrollController? _primary;

  /// A sheet's content controller when one is handed down ([ScrollAreaPrimary]), so the sheet and
  /// the list hand a drag to each other; else the list's own.
  ScrollController get _scroll => _primary ?? _own;
  double _top = 0, _bottom = 0;
  final _olderKey = GlobalKey();
  final _rowKeys = <String, GlobalKey>{};
  String? _anchor; // id of the newest message at the last rebase: the last row of the older sliver
  bool _stick = true;
  bool _atBottom = true;
  bool _far = false;
  int _newCount = 0;
  String? _lastSeen;
  bool _requested = false;
  List<ChatRow> _rows = const [];

  @override
  void initState() {
    super.initState();
    widget.controller?._state = this;
    _rebuildRows();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _primary = ScrollAreaPrimary.of(context);
  }

  void _measured(bool top, Size size) {
    if ((top ? _top : _bottom) == size.height) return;
    setState(() => top ? _top = size.height : _bottom = size.height);
  }

  @override
  void didUpdateWidget(MessageList<T> old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller?._state = null;
      widget.controller?._state = this;
    }
    if (!widget.loadingOlder) _requested = false;
    final before = old.messages.isEmpty ? null : old.getId(old.messages.last);
    _rebuildRows();
    final last = widget.messages.isEmpty
        ? null
        : widget.getId(widget.messages.last);
    if (last != null && last != before) _onAppended(last);
  }

  @override
  void dispose() {
    widget.controller?._state = null;
    _own.dispose();
    super.dispose();
  }

  void _rebuildRows() {
    final w = widget;
    final ids = [for (final m in w.messages) w.getId(m)];
    if (_anchor == null || !ids.contains(_anchor)) {
      _anchor = ids.isEmpty ? null : ids.last;
    }
    _rows = buildChatRows([
      for (final m in w.messages)
        ChatMessageMeta(
          id: w.getId(m),
          at: w.getTime(m),
          group: w.getGroup != null
              ? w.getGroup!(m)
              : w.getDirection != null
              ? w.getDirection!(m).name
              : null,
        ),
    ], unreadFromId: w.unreadFromId);
  }

  void _onAppended(String lastId) {
    if (_lastSeen == null || _lastSeen == lastId) {
      _lastSeen = lastId;
      return;
    }
    final w = widget;
    final mine =
        w.getDirection?.call(w.messages.last) == ChatDirection.outbound;
    if (_stick || mine) {
      _stick = true;
      _lastSeen = lastId;
      _newCount = 0;
      _anchor = lastId; // the reader follows the bottom: nothing moves when the split does
      WidgetsBinding.instance.addPostFrameCallback(
        (_) => _toBottom(animated: true),
      );
    } else {
      _newCount = chatNewCount([
        for (final m in w.messages) w.getId(m),
      ], _lastSeen);
    }
  }

  void _toBottom({bool animated = false}) {
    if (!_scroll.hasClients) return;
    _stick = true;
    final min = _scroll.position.minScrollExtent;
    if (animated &&
        !reducedMotionOf(context) &&
        (_scroll.position.pixels - min).abs() < 4000) {
      _scroll.animateTo(
        min,
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOutCubic,
      );
    } else {
      _scroll.jumpTo(min);
    }
  }

  void _toMessage(String id) {
    final key = _rowKeys['m:$id'];
    final ctx = key?.currentContext;
    if (ctx != null) {
      _stick = false;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 250),
        alignment: 0.2,
      );
    }
  }

  bool _onScroll(ScrollNotification n) {
    if (n.depth != 0) return false;
    final m = n.metrics;
    final bottom = m.extentBefore <= chatBottomSlack;
    _stick = bottom;
    final far = m.extentBefore > m.viewportDimension * 1.5;
    if (bottom != _atBottom || far != _far || (bottom && _newCount != 0)) {
      if (bottom != _atBottom) widget.onAtBottomChange?.call(bottom);
      setState(() {
        _atBottom = bottom;
        _far = far;
        if (bottom) {
          if (widget.messages.isNotEmpty)
            _anchor = widget.getId(widget.messages.last);
          _newCount = 0;
          _lastSeen = widget.messages.isEmpty
              ? null
              : widget.getId(widget.messages.last);
        }
      });
    }
    if (m.extentAfter < chatOlderReach &&
        widget.hasOlder &&
        !widget.loadingOlder &&
        !_requested &&
        widget.onLoadOlder != null) {
      _requested = true;
      widget.onLoadOlder!();
    }
    return false;
  }

  /// Whether the reader's finger (or a fling) is moving the list: it is theirs then, never
  /// snapped back to the bottom, or the drag is cancelled in its first pixels (a sheet around the
  /// list would feel it as a scroll that will not link with its own).
  bool get _moving =>
      _scroll.hasClients && _scroll.position.isScrollingNotifier.value;

  bool _onMetrics(ScrollMetricsNotification n) {
    // The content grew or measured differently while the reader follows the bottom: stay on it.
    if (_stick && n.metrics.extentBefore.abs() > 0.5 && !_moving) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _stick && _scroll.hasClients && !_moving) {
          _scroll.jumpTo(_scroll.position.minScrollExtent);
        }
      });
    }
    return false;
  }

  GlobalKey _key(String k) => _rowKeys.putIfAbsent(k, GlobalKey.new);

  String _dayText(DateTime at, I18n i18n) {
    final ago = chatDaysAgo(at, DateTime.now());
    if (ago == 0) return i18n.t('lab.chat.today');
    if (ago == 1) return i18n.t('lab.chat.yesterday');
    final p = {
      'day': at.day,
      'month': i18n.t('lab.chat.month.${at.month}'),
      'year': at.year,
    };
    return at.year == DateTime.now().year
        ? i18n.t('lab.chat.date', p)
        : i18n.t('lab.chat.dateYear', p);
  }

  Widget _row(ChatRow row, ThemeData theme, I18n i18n) {
    final c = theme.colors;
    switch (row.kind) {
      case ChatRowKind.day:
        return Center(
          key: _key(row.key),
          child: Padding(
            padding: const EdgeInsets.only(top: 14, bottom: 4),
            child: DecoratedBox(
              decoration: ShapeDecoration(
                color: c.surfaceSoft,
                shape: _capsule(theme),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 2,
                ),
                child: Text(
                  (widget.formatDay ?? (at) => _dayText(at, i18n))(row.at!),
                  style: TextStyle(
                    fontSize: 12,
                    height: 18 / 12,
                    fontWeight: FontWeight.w600,
                    color: c.muted,
                  ),
                ),
              ),
            ),
          ),
        );
      case ChatRowKind.unread:
        final count =
            widget.unreadCount ??
            (widget.unreadFromId == null
                ? 0
                : widget.messages.length -
                      math.max(
                        0,
                        widget.messages.indexWhere(
                          (m) => widget.getId(m) == widget.unreadFromId,
                        ),
                      ));
        final line = ColoredBox(
          color: mixSrgb(c.focus, 0.35, const Color(0x00000000)),
          child: const SizedBox(height: 1),
        );
        return Padding(
          key: _key(row.key),
          padding: const EdgeInsets.only(top: 14, bottom: 6),
          child: Semantics(
            container: true,
            child: Row(
              spacing: 12,
              children: [
                Expanded(child: line),
                Text(
                  widget.unreadLabel ??
                      i18n.t('lab.chat.unread', {'count': count}),
                  style: TextStyle(
                    fontSize: 12,
                    height: 16 / 12,
                    fontWeight: FontWeight.w600,
                    color: c.focus,
                  ),
                ),
                Expanded(child: line),
              ],
            ),
          ),
        );
      case ChatRowKind.message:
        return KeyedSubtree(
          key: _key(row.key),
          child: widget.renderMessage(
            widget.messages[row.index],
            MessageContext(position: row.position, index: row.index),
          ),
        );
    }
  }

  ShapeBorder _capsule(ThemeData theme) =>
      SuperellipseBorder(radius: 15 * theme.sizes.radiusScale);

  Widget _olderRow(ThemeData theme, I18n i18n) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: Center(
      child: widget.loadingOlder
          ? Text(
              widget.loadingOlderLabel ?? i18n.t('lab.chat.loadingOlder'),
              style: TextStyle(
                fontSize: 13,
                height: 18 / 13,
                fontWeight: FontWeight.w500,
                color: theme.colors.muted,
              ),
            )
          : Button(
              variant: ButtonVariant.text,
              controlSize: ControlSize.small,
              onClick: widget.onLoadOlder,
              children: [
                Text(widget.loadOlderLabel ?? i18n.t('lab.chat.loadOlder')),
              ],
            ),
    ),
  );

  @override
  Widget build(BuildContext context) =>
      LayoutBuilder(builder: (context, box) => _build(context, box.maxWidth));

  Widget _build(BuildContext context, double width) {
    final theme = ThemeProvider.of(context);
    final i18n = I18n.of(context);
    final w = widget;

    // Floats over the view, as a ScrollArea does: the list fills it, the floats are measured and
    // their height (plus the edge gap on both sides) is reserved at the matching end.
    final gap = theme.sizes.shellGap < 0 ? 0.0 : theme.sizes.shellGap;
    final safe = MediaQuery.maybePaddingOf(context) ?? EdgeInsets.zero;
    final extra = ScrollExtraBottom.of(context);
    // What an ancestor floats over this view (a bleeding sheet's header and dock).
    final over = ScrollOverlayInset.of(context);
    final topPad = w.top == null
        ? 12.0 + over.top
        : scrollContentReserve(_top, gap, 12) + safe.top + over.top;
    final bottomBase = w.bottom == null
        ? 0.0
        : floatingBottomBase(
            gap,
            safe.bottom,
            extra,
            ScrollExtraBottom.presenceOf(context),
          );
    final bottomPad = w.bottom == null
        ? 12.0 + over.bottom
        : scrollContentReserve(_bottom, gap, 12) + bottomBase + over.bottom;
    // The column's margins. They are inside the scroll view: a row may paint over them.
    final margin = math.max(0.0, (width - w.contentWidth) / 2);
    final side = EdgeInsets.symmetric(
      horizontal: math.max(theme.sizes.shellGap + 4, margin),
    );
    Widget float(Widget child, bool top) => Positioned(
      left: math.max(safe.left + gap, top ? 0 : margin),
      right: math.max(safe.right + gap, top ? 0 : margin),
      top: top ? gap + safe.top + over.top : null,
      bottom: top ? null : gap + bottomBase + over.bottom,
      child: SizeReporter(
        onSize: (size) => _measured(top, size),
        child: MediaQuery.removePadding(
          context: context,
          removeTop: true,
          removeLeft: true,
          removeRight: true,
          child: GlassBar(child: child),
        ),
      ),
    );

    Widget body;
    if (w.messages.isEmpty && !w.loading && w.empty != null) {
      body = Padding(
        padding: side.copyWith(top: topPad, bottom: bottomPad),
        child: w.empty!,
      );
    } else if (w.loading && w.messages.isEmpty) {
      body = ExcludeSemantics(
        child: Padding(
          padding: side + EdgeInsets.fromLTRB(12, topPad, 12, bottomPad),
          child: Column(
            spacing: 8,
            children: [
              for (final (side, width, h) in const [
                (false, 0.58, 44.0),
                (false, 0.36, 30.0),
                (true, 0.52, 62.0),
                (false, 0.66, 78.0),
                (true, 0.30, 30.0),
                (true, 0.44, 44.0),
              ])
                Align(
                  alignment: side
                      ? AlignmentDirectional.centerEnd
                      : AlignmentDirectional.centerStart,
                  child: FractionallySizedBox(
                    widthFactor: width,
                    child: DecoratedBox(
                      decoration: ShapeDecoration(
                        color: theme.colors.surfaceSoft,
                        shape: SuperellipseBorder(
                          radius: theme.sizes.radiusGroup,
                        ),
                      ),
                      child: SizedBox(height: h),
                    ),
                  ),
                ),
            ],
          ),
        ),
      );
    } else {
      final split = _rows.indexWhere((r) => r.key == 'm:$_anchor');
      final at = split < 0 ? 0 : split + 1;
      final newer = _rows.sublist(at);
      final older = _rows.sublist(0, at);
      final showOlder = w.hasOlder || w.loadingOlder;
      body = NotificationListener<ScrollNotification>(
        onNotification: _onScroll,
        child: NotificationListener<ScrollMetricsNotification>(
          onNotification: _onMetrics,
          child: CustomScrollView(
            controller: _scroll,
            reverse: true,
            // A short conversation still answers the finger (and so does the keyboard).
            physics: const AlwaysScrollableScrollPhysics(),
            center: _olderKey,
            semanticChildCount: _rows.length,
            slivers: [
              SliverPadding(
                padding: side.copyWith(bottom: bottomPad),
                sliver: SliverList(
                  delegate: SliverChildBuilderDelegate(
                    (context, i) => _row(newer[i], theme, i18n),
                    childCount: newer.length,
                    findChildIndexCallback: (key) {
                      final i = newer.indexWhere((r) => _rowKeys[r.key] == key);
                      return i < 0 ? null : i;
                    },
                  ),
                ),
              ),
              SliverPadding(
                key: _olderKey,
                padding: side.copyWith(top: topPad),
                sliver: SliverList(
                  delegate: SliverChildBuilderDelegate(
                    (context, i) => i < older.length
                        ? _row(older[older.length - 1 - i], theme, i18n)
                        : _olderRow(theme, i18n),
                    childCount: older.length + (showOlder ? 1 : 0),
                  ),
                ),
              ),
            ],
          ),
        ),
      );
      if (_stick && _scroll.hasClients == false) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && _scroll.hasClients) {
            _scroll.jumpTo(_scroll.position.minScrollExtent);
          }
        });
      }
      _lastSeen ??= w.messages.isEmpty ? null : w.getId(w.messages.last);
    }

    final showJump = !_atBottom && (_newCount > 0 || _far);
    final jumpText = _newCount > 0
        ? (w.newMessagesLabel ??
              (n) => i18n.t('lab.chat.newMessages', {'count': n}))(_newCount)
        : null;

    return Semantics(
      container: true,
      liveRegion: true,
      label: w.label ?? i18n.t('lab.chat.messages'),
      child: Stack(
        children: [
          Positioned.fill(child: body),
          if (w.top != null ||
              w.bottom != null ||
              over.top > 0 ||
              over.bottom > 0)
            Positioned.fill(
              child: ScrollGradientOverlay(
                controller: _scroll,
                reversed: true,
                topHeight: (over.top + (w.top == null ? 0 : _top + gap * 2))
                    .clamp(100, double.infinity),
                bottomHeight:
                    (over.bottom + (w.bottom == null ? 0 : _bottom + gap * 2))
                        .clamp(140, double.infinity),
                color: theme.colors.surface,
              ),
            ),
          if (showJump)
            PositionedDirectional(
              start: 0,
              end: 0,
              bottom: bottomPad,
              child: Center(
                child: Button(
                  variant: ButtonVariant.elevated,
                  controlSize: ControlSize.small,
                  ariaLabel: jumpText == null
                      ? (w.jumpLabel ?? i18n.t('lab.chat.jumpToLatest'))
                      : null,
                  onClick: () => _toBottom(animated: true),
                  children: [
                    const F7ArrowDown(size: 14),
                    if (jumpText != null) Text(jumpText),
                  ],
                ),
              ),
            ),
          if (w.top != null) float(w.top!, true),
          if (w.bottom != null) float(w.bottom!, false),
        ],
      ),
    );
  }
}

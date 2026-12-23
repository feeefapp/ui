import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../primitives/button.dart';
import '../theme.dart';
import '../theme/color_mix.dart';
import 'chat_model.dart';
import 'chat_ticks.dart';
import 'link_text.dart';

/// Which side the message came from: [inbound] from the customer (at the start edge),
/// [outbound] from your team (at the end edge). Both flip in right-to-left.
enum ChatDirection { inbound, outbound }

/// [message] a bubble; [note] an internal note that is never sent to the customer; [system] a
/// centred activity line.
enum ChatVariant { message, note, system }

/// Where a bubble with [ChatBubble.media] and no words puts its time and ticks. With words they
/// always end the text, and a message that failed keeps them on a line of their own.
enum ChatMediaMeta {
  /// On a line under the media.
  under,

  /// On a chip in the media's bottom end corner: pictures, videos, stickers.
  over,

  /// Where the media itself puts a [ChatMeta]: at the end of a voice note's length, of a file's
  /// size.
  inside,
}

/// The time and ticks of the bubble around it, for media that places them itself
/// ([ChatMediaMeta.inside]). Nothing when the bubble shows them elsewhere.
class ChatMeta extends StatelessWidget {
  const ChatMeta({super.key});

  @override
  Widget build(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_MetaScope>()?.meta ??
      const SizedBox.shrink();
}

class _MetaScope extends InheritedWidget {
  const _MetaScope({required this.meta, required super.child});
  // ignore: diagnostic_describe_all_properties
  final Widget? meta;

  @override
  bool updateShouldNotify(_MetaScope old) => old.meta != meta;
}

/// The message a bubble answers, shown inside it.
@immutable
class ChatQuote {
  const ChatQuote({this.author, required this.text, this.onPress});

  /// Who wrote it.
  final String? author;

  /// What it said, cut to two lines.
  final String text;

  /// Jumps to the original. Makes the quote a button.
  final VoidCallback? onPress;
}

const _radius = 18.0;
const _join = 5.0;

/// The bubble outline: per-corner superellipse radii (top-left, top-right, bottom-right,
/// bottom-left, physical) and an optional tail on the bottom-left or bottom-right corner.
@immutable
class _BubbleBorder extends ShapeBorder {
  const _BubbleBorder(this.radii, {this.tail});

  final List<double> radii;

  /// `true` tail on the bottom-left, `false` on the bottom-right, null none.
  final bool? tail;

  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.zero;

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) =>
      superellipsePath(rect, radii);

  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) {
    final body = superellipsePath(rect, radii);
    final left = tail;
    if (left == null) return body;
    // Messages' tail, flowing out of the rounded corner: `x` inward from the bubble's side, `y`
    // up from its bottom.
    Offset p(double x, double y) =>
        Offset(left ? rect.left + x : rect.right - x, rect.bottom - y);
    void curve(Path path, Offset a, Offset b, Offset end) =>
        path.cubicTo(a.dx, a.dy, b.dx, b.dy, end.dx, end.dy);
    final start = p(0, 18);
    final hook = Path()
      ..moveTo(start.dx, start.dy)
      ..lineTo(p(0, 11).dx, p(0, 11).dy);
    curve(hook, p(0, 1), p(-5, 0), p(-5, 0));
    curve(hook, p(0, -.4), p(4.2, 1), p(7, 4));
    hook
      ..lineTo(p(18, 18).dx, p(18, 18).dy)
      ..close();
    return Path.combine(PathOperation.union, body, hook);
  }

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {}

  @override
  ShapeBorder scale(double t) => this;
}

/// One message of a conversation: the twin of `ChatBubble` in `@feeef.dev/ui/chat`. Incoming
/// messages sit at the start edge on a soft surface, outgoing ones at the end edge on the accent
/// tint with delivery ticks; consecutive messages from one sender join into a run with a tail on
/// the last. An internal note is a dashed amber card with a lock, so it can never be mistaken for
/// something the customer sees, and a system line is a quiet centred pill.
class ChatBubble extends StatelessWidget {
  const ChatBubble({
    super.key,
    this.direction = ChatDirection.inbound,
    this.variant = ChatVariant.message,
    this.position = ChatPosition.single,
    this.author,
    this.text,
    this.onLink,
    this.child,
    this.time,
    this.status,
    this.statusLabel,
    this.failureReason,
    this.onRetry,
    this.retryLabel,
    this.quote,
    this.media,
    this.mediaMeta = ChatMediaMeta.under,
    this.reactions,
    this.actions,
    this.avatar,
    this.noteLabel,
    this.noteHint,
  });

  /// Default [ChatDirection.inbound].
  final ChatDirection direction;

  /// Default [ChatVariant.message].
  final ChatVariant variant;

  /// Place in a run from one sender; the tail is drawn on `last` and `single`. [MessageList] sets
  /// it. Default `single`.
  final ChatPosition position;

  /// Sender name above the text of the first bubble of a run, or the writer of a note.
  final String? author;

  /// The message text. Reads in its own direction. Ignored when [child] is given.
  final String? text;

  /// Opens a web address tapped in [text]. Null leaves addresses as plain text.
  final ValueChanged<Uri>? onLink;

  /// Rich body instead of [text].
  final Widget? child;

  /// Already formatted time, e.g. "10:42". Always left to right.
  final String? time;

  /// Delivery state, drawn as ticks next to the time. Only on outbound messages.
  final ChatStatus? status;

  /// Spoken name of the status. Default: the kit's translation ("Delivered").
  final String? statusLabel;

  /// Why a `failed` message did not go out, shown under the bubble.
  final String? failureReason;

  /// Retries a `failed` message. Shows a retry button under the bubble.
  final VoidCallback? onRetry;

  /// Label of the retry button. Default: the kit's translation.
  final String? retryLabel;

  /// The message this one answers.
  final ChatQuote? quote;

  /// Picture, file or voice note above the text: a picture or video ([ChatMediaMeta.over]) fills
  /// the bubble to its edges, the rest is inset in it.
  final Widget? media;

  /// Where the time and ticks go when [media] is all there is. Default [ChatMediaMeta.under].
  final ChatMediaMeta mediaMeta;

  /// Reactions, overlapping the bubble's bottom edge at its end.
  final Widget? reactions;

  /// Buttons under the bubble (quick replies, a call to action), as wide as the bubble.
  final Widget? actions;

  /// Avatar beside the bubble. Shown on the last bubble of a run; the others keep its space.
  final Widget? avatar;

  /// Heading of a note. Default: the kit's translation ("Internal note").
  final String? noteLabel;

  /// Spoken reminder that a note stays inside the team. Default: the kit's translation.
  final String? noteHint;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(EnumProperty<ChatDirection>('direction', direction))
      ..add(EnumProperty<ChatVariant>('variant', variant))
      ..add(EnumProperty<ChatPosition>('position', position))
      ..add(EnumProperty<ChatStatus>('status', status, defaultValue: null))
      ..add(
        EnumProperty<ChatMediaMeta>(
          'mediaMeta',
          mediaMeta,
          defaultValue: ChatMediaMeta.under,
        ),
      )
      ..add(StringProperty('text', text, defaultValue: null));
  }

  static const double avatarSide = 32;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final i18n = I18n.of(context);
    final ambient = Directionality.of(context);
    final scale = theme.sizes.radiusScale;
    final outbound = direction == ChatDirection.outbound;
    final lastOfRun =
        variant == ChatVariant.message &&
        (position == ChatPosition.last || position == ChatPosition.single);
    // A picture or a video fills the bubble to its edges, and alone it is the bubble.
    final flush =
        media != null &&
        mediaMeta == ChatMediaMeta.over &&
        variant == ChatVariant.message;
    final gap =
        (position == ChatPosition.middle || position == ChatPosition.last)
        ? 2.0
        : 10.0;
    final body =
        child ?? (text != null ? LinkText(text!, onLink: onLink) : null);

    if (variant == ChatVariant.system) {
      return Padding(
        padding: EdgeInsets.only(top: 12, bottom: 2),
        child: Center(
          child: DecoratedBox(
            decoration: ShapeDecoration(
              color: c.surfaceSoft,
              shape: SuperellipseBorder(radius: 18 * theme.sizes.radiusScale),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 3),
              child: DefaultTextStyle.merge(
                style: TextStyle(
                  fontSize: 12,
                  height: 18 / 12,
                  fontWeight: FontWeight.w500,
                  color: c.muted,
                ),
                textAlign: TextAlign.center,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  spacing: 8,
                  children: [
                    if (body != null)
                      Flexible(
                        child: _Auto(text: text, child: body),
                      ),
                    if (time != null)
                      Opacity(
                        opacity: 0.8,
                        child: Text(
                          time!,
                          textDirection: TextDirection.ltr,
                          style: const TextStyle(fontWeight: FontWeight.w400),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    }

    final note = variant == ChatVariant.note;
    final bg = note
        ? mixSrgb(c.warning, 0.13, c.surface)
        : outbound
        ? mixSrgb(c.primary, 0.24, c.surface)
        : mixSrgb(c.ink, 0.07, c.surface);
    final soft = note ? mixSrgb(c.warning, 0.45, c.muted) : c.muted;
    final bare =
        flush && body == null && quote == null && status != ChatStatus.failed;
    final tail = lastOfRun && !bare;
    final r = _radius * scale;
    final j = _join * scale;
    // Corners on the sender's side join a run: small between messages.
    final senderLeft = outbound == (ambient == TextDirection.rtl);
    List<double> radii() {
      if (note) return List.filled(4, 14 * scale);
      final topJoin =
          position == ChatPosition.middle || position == ChatPosition.last;
      final bottomJoin =
          position == ChatPosition.first || position == ChatPosition.middle;
      final top = topJoin ? j : r;
      final bottom = bottomJoin ? j : r;
      return senderLeft ? [top, r, r, bottom] : [r, top, bottom, r];
    }

    final showStatus =
        variant == ChatVariant.message && outbound && status != null;
    final spoken =
        statusLabel ??
        (status != null ? i18n.t('lab.chat.status.${status!.name}') : '');

    // Media without words carries the time and ticks itself; a failed one leaves them to the error.
    final carried = media == null || body != null || status == ChatStatus.failed
        ? ChatMediaMeta.under
        : mediaMeta;
    final over = carried == ChatMediaMeta.over;
    const light = Color(0xFFFFFFFF);

    final textStyle = TextStyle(fontSize: 15, height: 21 / 15, color: c.ink);
    final metaStyle = TextStyle(
      fontSize: 11,
      height: 16 / 11,
      color: over ? light : soft,
    );

    Widget? meta;
    double metaWidth = 0;
    if (time != null || showStatus) {
      final timeWidth = time == null
          ? 0.0
          : (TextPainter(
              text: TextSpan(text: time, style: metaStyle),
              textDirection: TextDirection.ltr,
              maxLines: 1,
            )..layout()).width;
      metaWidth =
          timeWidth +
          (showStatus ? chatTickBox.width + (time == null ? 0 : 4) : 0);
      meta = Row(
        mainAxisSize: MainAxisSize.min,
        spacing: 4,
        children: [
          if (time != null)
            Text(time!, textDirection: TextDirection.ltr, style: metaStyle),
          if (showStatus)
            ChatTicks(status: status!, color: over ? light : null),
          if (showStatus)
            Semantics(label: spoken, child: const SizedBox.shrink()),
        ],
      );
    }

    // Text with the time and ticks at the end of its last line (or on a line of their own when
    // they do not fit): a spacer as wide as the meta ends the text, the meta floats over it.
    Widget? content;
    if (body != null || (meta != null && carried == ChatMediaMeta.under)) {
      final inner = body == null
          ? Align(alignment: AlignmentDirectional.centerEnd, child: meta)
          : Stack(
              children: [
                DefaultTextStyle.merge(
                  style: textStyle,
                  child: meta == null
                      ? body
                      : _WithSpacer(spacer: metaWidth + 12, child: body),
                ),
                if (meta != null)
                  PositionedDirectional(end: 0, bottom: -1, child: meta),
              ],
            );
      content = Padding(
        padding: flush
            ? const EdgeInsets.fromLTRB(12, 6, 12, 8)
            : const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        child: Directionality(
          textDirection:
              (text != null ? chatTextDirection(text!) : null) ?? ambient,
          child: inner,
        ),
      );
    }

    Widget bubbleBody = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (note)
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 4, 8, 0),
            child: Semantics(
              label: noteHint ?? i18n.t('lab.chat.noteHint'),
              child: DefaultTextStyle.merge(
                style: TextStyle(
                  fontSize: 12,
                  height: 16 / 12,
                  fontWeight: FontWeight.w600,
                  color: mixSrgb(c.warning, 0.85, c.ink),
                ),
                child: Row(
                  spacing: 5,
                  children: [
                    F7LockFill(
                      size: 12,
                      color: mixSrgb(c.warning, 0.85, c.ink),
                    ),
                    Text(noteLabel ?? i18n.t('lab.chat.note')),
                    if (author != null)
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsetsDirectional.only(start: 12),
                          child: Align(
                            alignment: AlignmentDirectional.centerEnd,
                            child: _Auto(
                              text: author,
                              child: Text(
                                author!,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: soft,
                                  fontWeight: FontWeight.w500,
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
        if (quote != null)
          Padding(
            padding: EdgeInsets.all(flush ? 4 : 0),
            child: _QuoteBlock(quote: quote!, bg: bg, radius: r - 8),
          ),
        if (media != null)
          ClipPath(
            clipper: ShapeBorderClipper(
              shape: SuperellipseBorder(
                // The bubble's own outline cuts what fills it.
                radius: flush ? 0 : math.max(0, r - 4),
              ),
            ),
            child: over && meta != null
                ? Stack(
                    children: [
                      media!,
                      PositionedDirectional(
                        end: 8,
                        bottom: 8,
                        child: IgnorePointer(child: _MetaChip(child: meta)),
                      ),
                    ],
                  )
                : _MetaScope(
                    meta: carried == ChatMediaMeta.inside ? meta : null,
                    child: media!,
                  ),
          ),
        if (content != null)
          Padding(
            padding: EdgeInsets.only(top: media != null && !flush ? 2 : 0),
            child: content,
          ),
      ],
    );
    bubbleBody = Padding(
      padding: EdgeInsets.all(
        note
            ? 3
            : flush
            ? 0
            : 4,
      ),
      child: IntrinsicWidth(child: bubbleBody),
    );

    if (flush) {
      bubbleBody = ClipPath(
        clipper: ShapeBorderClipper(shape: _BubbleBorder(radii())),
        child: bubbleBody,
      );
    }

    Widget bubble = DecoratedBox(
      decoration: ShapeDecoration(
        color: bare ? const Color(0x00000000) : bg,
        shape: _BubbleBorder(radii(), tail: tail ? senderLeft : null),
      ),
      child: bubbleBody,
    );
    if (note) {
      bubble = CustomPaint(
        foregroundPainter: _DashedOutline(
          radius: 14 * scale,
          color: mixSrgb(c.warning, 0.6, c.surface),
        ),
        child: bubble,
      );
    }

    final side = outbound
        ? AlignmentDirectional.centerEnd
        : AlignmentDirectional.centerStart;
    final cross = outbound ? CrossAxisAlignment.end : CrossAxisAlignment.start;
    final authorLine =
        author != null &&
            !note &&
            (position == ChatPosition.first || position == ChatPosition.single)
        ? Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: _Auto(
              text: author,
              child: Text(
                author!,
                style: TextStyle(
                  fontSize: 12,
                  height: 16 / 12,
                  fontWeight: FontWeight.w600,
                  color: soft,
                ),
              ),
            ),
          )
        : null;
    final failure =
        status == ChatStatus.failed &&
            (failureReason != null || onRetry != null)
        ? Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: DefaultTextStyle.merge(
              style: TextStyle(
                fontSize: 12,
                height: 16 / 12,
                fontWeight: FontWeight.w500,
                color: c.danger,
              ),
              child: Wrap(
                alignment: outbound ? WrapAlignment.end : WrapAlignment.start,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 8,
                runSpacing: 4,
                children: [
                  if (failureReason != null)
                    _Auto(text: failureReason, child: Text(failureReason!)),
                  if (onRetry != null)
                    Button(
                      variant: ButtonVariant.text,
                      controlSize: ControlSize.small,
                      padding: EdgeInsetsDirectional.zero,
                      onClick: onRetry,
                      children: [Text(retryLabel ?? i18n.t('lab.chat.retry'))],
                    ),
                ],
              ),
            ),
          )
        : null;

    final stackChildren = <Widget>[
      ?authorLine,
      Align(alignment: side, child: bubble),
      if (reactions != null)
        Align(
          alignment: side,
          child: Padding(
            // Clear of the tail.
            padding: const EdgeInsets.symmetric(horizontal: 14),
            child: _Pull(pull: 12, child: reactions!),
          ),
        ),
      ?failure == null ? null : Align(alignment: side, child: failure),
      if (actions != null)
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 4,
          children: [actions!],
        ),
    ];
    Widget stack = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: actions != null ? CrossAxisAlignment.stretch : cross,
      spacing: 4,
      children: stackChildren,
    );
    if (actions != null) stack = IntrinsicWidth(child: stack);

    final avatarSlot = avatar == null
        ? null
        : SizedBox.square(
            dimension: avatarSide,
            child: lastOfRun ? avatar : null,
          );

    return Semantics(
      container: true,
      child: Padding(
        padding: EdgeInsets.only(top: gap),
        child: LayoutBuilder(
          builder: (context, box) {
            // A caption wraps under its picture instead of stretching it.
            final maxStack = math.min(
              box.maxWidth * 0.78,
              flush ? 280.0 : 544.0,
            );
            return Row(
              textDirection: outbound ? flipDirection(ambient) : ambient,
              crossAxisAlignment: CrossAxisAlignment.end,
              spacing: 8,
              children: [
                ?avatarSlot,
                Flexible(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: maxStack),
                    child: Directionality(textDirection: ambient, child: stack),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// The dark chip that keeps the time readable on any picture.
class _MetaChip extends StatelessWidget {
  const _MetaChip({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: const ShapeDecoration(
      color: Color(0x80000000),
      shape: StadiumBorder(),
    ),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1),
      child: child,
    ),
  );
}

/// The opposite of [d].
TextDirection flipDirection(TextDirection d) =>
    d == TextDirection.ltr ? TextDirection.rtl : TextDirection.ltr;

/// Lays a child's text in the direction its first strong character gives (the web's `dir="auto"`).
class _Auto extends StatelessWidget {
  const _Auto({required this.text, required this.child});
  final String? text;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final d = text == null ? null : chatTextDirection(text!);
    return d == null ? child : Directionality(textDirection: d, child: child);
  }
}

/// A body followed by an invisible spacer on its last line: text gets room for the time and ticks.
class _WithSpacer extends StatelessWidget {
  const _WithSpacer({required this.spacer, required this.child});
  final double spacer;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final inner = child;
    if (inner is LinkText) {
      return LinkText(
        inner.text,
        onLink: inner.onLink,
        trailing: WidgetSpan(
          alignment: PlaceholderAlignment.bottom,
          child: SizedBox(width: spacer, height: 22),
        ),
      );
    }
    if (inner is Text && inner.data != null) {
      return Text.rich(
        TextSpan(
          children: [
            TextSpan(text: inner.data),
            WidgetSpan(
              alignment: PlaceholderAlignment.bottom,
              child: SizedBox(width: spacer, height: 22),
            ),
          ],
        ),
        style: inner.style,
        textAlign: inner.textAlign,
      );
    }
    // A rich body: the meta goes on a line of its own under it.
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [inner, const SizedBox(height: 18)],
    );
  }
}

class _QuoteBlock extends StatelessWidget {
  const _QuoteBlock({
    required this.quote,
    required this.bg,
    required this.radius,
  });
  final ChatQuote quote;
  final Color bg;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final i18n = I18n.of(context);
    final block = ClipPath(
      clipper: ShapeBorderClipper(
        shape: SuperellipseBorder(radius: math.max(0, radius)),
      ),
      child: ColoredBox(
        color: mixSrgb(c.ink, 0.07, bg),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ColoredBox(color: c.focus, child: const SizedBox(width: 3)),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  child: DefaultTextStyle.merge(
                    style: const TextStyle(fontSize: 13, height: 18 / 13),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (quote.author != null)
                          _Auto(
                            text: quote.author,
                            child: Text(
                              quote.author!,
                              style: TextStyle(
                                color: c.focus,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        _Auto(
                          text: quote.text,
                          child: Text(
                            quote.text,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(color: c.muted),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    final label = quote.author != null
        ? '${i18n.t('lab.chat.quote', {'author': quote.author!})}: ${quote.text}'
        : null;
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: quote.onPress == null
          ? block
          : Semantics(
              button: true,
              label: label,
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: quote.onPress,
                child: block,
              ),
            ),
    );
  }
}

/// Paints [pull] px of its child above its own box: the child's top overlaps what is before it.
class _Pull extends SingleChildRenderObjectWidget {
  const _Pull({required this.pull, required super.child});
  final double pull;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderPull(pull);

  @override
  void updateRenderObject(BuildContext context, _RenderPull renderObject) =>
      renderObject.pull = pull;
}

class _RenderPull extends RenderShiftedBox {
  _RenderPull(this._pull) : super(null);
  double _pull;
  set pull(double v) {
    if (v == _pull) return;
    _pull = v;
    markNeedsLayout();
  }

  @override
  void performLayout() {
    final c = child!;
    c.layout(constraints.loosen(), parentUsesSize: true);
    size = constraints.constrain(
      Size(c.size.width, math.max(0, c.size.height - _pull)),
    );
    (c.parentData! as BoxParentData).offset = Offset(0, -_pull);
  }
}

/// A dashed hairline along the superellipse outline.
class _DashedOutline extends CustomPainter {
  _DashedOutline({required this.radius, required this.color});
  final double radius;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final outline = superellipsePath(
      Offset.zero & size,
      List.filled(4, radius),
      inset: 0.5,
    );
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    const dash = 4.0;
    const gap = 3.0;
    for (final metric in outline.computeMetrics()) {
      var at = 0.0;
      while (at < metric.length) {
        canvas.drawPath(
          metric.extractPath(at, math.min(at + dash, metric.length)),
          paint,
        );
        at += dash + gap;
      }
    }
  }

  @override
  bool shouldRepaint(_DashedOutline old) =>
      old.radius != radius || old.color != color;
}

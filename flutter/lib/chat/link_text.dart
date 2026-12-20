import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';

import 'chat_model.dart';

/// Text whose web addresses are underlined and tappable. `ChatBubble` draws its text with it; use
/// it inside a rich body.
class LinkText extends StatefulWidget {
  const LinkText(
    this.text, {
    super.key,
    required this.onLink,
    this.style,
    this.textDirection,
    this.trailing,
  });

  final String text;

  /// Opens an address. Null draws plain text.
  final ValueChanged<Uri>? onLink;
  final TextStyle? style;
  final TextDirection? textDirection;

  /// Ends the last line (the room a bubble keeps for its time).
  final InlineSpan? trailing;

  @override
  State<LinkText> createState() => _LinkTextState();
}

class _LinkTextState extends State<LinkText> {
  List<({String text, TapGestureRecognizer? tap})> _parts = const [];

  @override
  void initState() {
    super.initState();
    _split();
  }

  @override
  void didUpdateWidget(LinkText old) {
    super.didUpdateWidget(old);
    if (old.text != widget.text ||
        (old.onLink == null) != (widget.onLink == null)) {
      _dispose();
      _split();
    }
  }

  void _split() => _parts = widget.onLink == null
      ? [(text: widget.text, tap: null)]
      : [
          for (final (:text, :href) in chatTextParts(widget.text))
            (
              text: text,
              tap: href == null
                  ? null
                  : (TapGestureRecognizer()
                      ..onTap = () => widget.onLink?.call(href)),
            ),
        ];

  void _dispose() {
    for (final part in _parts) {
      part.tap?.dispose();
    }
  }

  @override
  void dispose() {
    _dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Text.rich(
    TextSpan(
      children: [
        for (final (:text, :tap) in _parts)
          TextSpan(
            text: text,
            recognizer: tap,
            style: tap == null
                ? null
                : const TextStyle(decoration: TextDecoration.underline),
          ),
        ?widget.trailing,
      ],
    ),
    style: widget.style,
    textDirection: widget.textDirection,
  );
}

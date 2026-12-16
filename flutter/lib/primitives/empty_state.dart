import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../theme.dart';

/// `regular` fills a page or panel; `compact` fits a list or a card.
enum EmptyStateSize { regular, compact }

/// A centred message for a list or panel with nothing to show: an icon, a title, a sentence and
/// the next step. The twin of `EmptyState` in `@feeef.dev/ui/primitives/empty-state`. Use it for
/// first-run, filtered-out and failed-to-load states; always offer an action when there is one.
class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    this.icon,
    required this.title,
    this.description,
    this.action,
    this.size = EmptyStateSize.regular,
  });

  /// A glyph shown in a soft tile above the title. Decorative.
  final Widget? icon;

  /// What is missing or what happened, in a few words.
  final Widget title;

  /// One or two sentences: why it is empty and what to do next.
  final Widget? description;

  /// The next step: usually one [Button].
  final Widget? action;

  final EmptyStateSize size;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(
      EnumProperty<EmptyStateSize>(
        'size',
        size,
        defaultValue: EmptyStateSize.regular,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final compact = size == EmptyStateSize.compact;
    final gap = theme.sizes.shellGap;
    final tile = compact ? 40.0 : 56.0;
    return Center(
      child: Padding(
        padding: EdgeInsets.symmetric(
          horizontal: gap * 2,
          vertical: gap * (compact ? 2 : 3),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: compact ? 4 : 8,
          children: [
            if (icon != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: ExcludeSemantics(
                  child: DecoratedBox(
                    decoration: ShapeDecoration(
                      color: c.surfaceSoft,
                      shape: SuperellipseBorder(
                        radius: theme.sizes.radiusGroup,
                      ),
                    ),
                    child: SizedBox.square(
                      dimension: tile,
                      child: Center(
                        child: IconTheme.merge(
                          data: IconThemeData(
                            size: compact ? 20 : 26,
                            color: c.muted,
                          ),
                          child: icon!,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            DefaultTextStyle.merge(
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: compact ? 15 : 17,
                height: (compact ? 20 : 22) / (compact ? 15 : 17),
                fontWeight: FontWeight.w600,
                color: c.ink,
              ),
              child: title,
            ),
            if (description != null)
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: compact ? 260 : 320),
                child: DefaultTextStyle.merge(
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: compact ? 13 : 15,
                    height: (compact ? 18 : 20) / (compact ? 13 : 15),
                    color: c.muted,
                  ),
                  child: description!,
                ),
              ),
            if (action != null)
              Padding(padding: const EdgeInsets.only(top: 8), child: action),
          ],
        ),
      ),
    );
  }
}

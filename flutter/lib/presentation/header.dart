import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../glass/container.dart';
import '../i18n/i18n.dart';
import '../icons/lucide.dart';
import '../primitives/button.dart';
import '../theme.dart';
import '../theme/css_text.dart';
import '../toolbar.dart';

/// The floating header of a presentation surface (Modal, Sheet): the title as plain text at the
/// start, optional [trailing] bubbles and a close bubble at the end. The bubbles are glass in one
/// [GlassScope] so they merge and share light; the title is not a control, so it has no glass. The twin of `PresentationHeader` in
/// `@feeef.dev/ui/presentation`. Put it in a [PresentationBody]'s `top`; it draws nothing when it
/// has nothing to show.
class PresentationHeader extends StatelessWidget {
  const PresentationHeader({
    super.key,
    this.title,
    this.leading,
    this.trailing = const [],
    this.onClose,
    this.closeLabel,
    this.closeDisabled = false,
  });

  /// The title, as plain text at the start (no glass: only controls float in glass).
  final Widget? title;

  /// Custom content at the start instead of the title (a search field, a back button with a
  /// heading).
  final Widget? leading;

  /// More bubbles before the close bubble: a Reset, a Done, a view switch.
  final List<Widget> trailing;

  /// Shows the close bubble at the end and is called when it is pressed.
  final VoidCallback? onClose;

  /// Accessible name of the close button. Default “Close”.
  final String? closeLabel;

  /// Disables the close button (while a save runs, say). A leaving surface keeps its look: closing
  /// twice does nothing.
  final bool closeDisabled;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(IntProperty('trailing', trailing.length, defaultValue: 0))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onClose', onClose))
      ..add(StringProperty('closeLabel', closeLabel, defaultValue: null))
      ..add(
        FlagProperty(
          'closeDisabled',
          value: closeDisabled,
          ifTrue: 'close disabled',
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final title = this.title;
    final leading = this.leading;
    final onClose = this.onClose;
    if (title == null &&
        leading == null &&
        trailing.isEmpty &&
        onClose == null) {
      return const SizedBox.shrink();
    }
    final i18n = I18n.of(context);
    return GlassScope(
      child: Row(
        // --lab-toolbar-gap (the shell gap G by default) between the bubbles.
        spacing: ThemeProvider.of(context).sizes.toolbarGap,
        children: [
          Expanded(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child:
                  leading ??
                  (title == null
                      ? const SizedBox.shrink()
                      // Plain text on the scroll edge, like iOS: a title is not a control.
                      : ConstrainedBox(
                          constraints: BoxConstraints(
                            minHeight: ThemeProvider.of(context)
                                .sizes
                                .toolbarItem,
                          ),
                          child: Align(
                            alignment: AlignmentDirectional.centerStart,
                            widthFactor: 1,
                            child: PresentationTitle(child: title),
                          ),
                        )),
            ),
          ),
          ...trailing,
          if (onClose != null)
            CloseBubble(
              label: closeLabel ?? i18n.t('lab.common.close'),
              disabled: closeDisabled,
              onClose: onClose,
            ),
        ],
      ),
    );
  }
}

/// `.lab-presentation-title`: a header title, 17/22 semibold (iOS headline), one line, 6px inline
/// padding.
class PresentationTitle extends StatelessWidget {
  const PresentationTitle({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 6),
    child: DefaultTextStyle.merge(
      style: const TextStyle(
        fontSize: 17,
        height: 22 / 17,
        leadingDistribution: TextLeadingDistribution.even,
        fontWeight: FontWeight.w600,
        letterSpacing: 17 * -0.01,
      ),
      maxLines: 1,
      softWrap: false,
      overflow: TextOverflow.ellipsis,
      child: CssBaseline(
        lineHeight: 22,
        child: Semantics(header: true, child: child),
      ),
    ),
  );
}

/// The close bubble: one glass group holding the close button (the header's, and the one
/// floating beside a sheet's pane).
class CloseBubble extends StatelessWidget {
  const CloseBubble({
    super.key,
    required this.label,
    required this.onClose,
    this.disabled = false,
  });

  /// Accessible name of the button.
  final String label;
  final VoidCallback onClose;
  final bool disabled;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(ObjectFlagProperty<VoidCallback>.has('onClose', onClose))
      ..add(FlagProperty('disabled', value: disabled, ifTrue: 'disabled'));
  }

  @override
  Widget build(BuildContext context) => ToolbarGroup(
    label: label,
    children: [
      IconButton(
        appearance: ButtonAppearance.toolbar,
        controlSize: ControlSize.regular,
        ariaLabel: label,
        onClick: disabled ? null : onClose,
        icon: const LucideX(size: 20),
      ),
    ],
  );
}

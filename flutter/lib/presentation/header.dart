import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../glass/container.dart';
import '../i18n/i18n.dart';
import '../icons/f7.dart';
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

/// A Sheet or Modal with no title, leading or trailing would give its close bubble a row of its
/// own, above the content's own top bar (a [ScaffoldAppBar], a search row). Instead the first such
/// bar in the content takes the bubble ([PresentationCloseBubble]) and the header row goes away.
/// The surface keeps one, calls [update] each build ([enabled] is false when the header has
/// anything else to show; its scope then still blocks an outer surface's slot), and gives
/// the header `onClose` only while not [claimed]. The twin of `usePresentationCloseSlot` on the
/// web. Kit-internal (Sheet, Modal).
class PresentationCloseSlot extends ChangeNotifier {
  bool _enabled = false;
  String _label = '';
  VoidCallback _onClose = _noop;
  final _owners = <Object>[];

  static void _noop() {}

  bool get enabled => _enabled;
  String get label => _label;
  VoidCallback get onClose => _onClose;

  /// Called from the surface's build: its bars and header are below it, so they rebuild now.
  void update({
    required bool enabled,
    required String label,
    required VoidCallback onClose,
  }) {
    final changed = enabled != _enabled || label != _label;
    _enabled = enabled;
    _label = label;
    _onClose = onClose;
    if (changed) notifyListeners();
  }

  /// The bar that shows the close bubble now: the first one that claimed it.
  Object? get owner => _enabled && _owners.isNotEmpty ? _owners.first : null;

  bool get claimed => owner != null;

  void _claim(Object key) {
    _owners.add(key);
    _changed();
  }

  void _release(Object key) {
    if (_owners.remove(key)) _changed();
  }

  bool _disposed = false;

  // Claims arrive while the content builds: tell the header after the frame.
  void _changed() {
    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.idle ||
        SchedulerBinding.instance.schedulerPhase ==
            SchedulerPhase.postFrameCallbacks) {
      notifyListeners();
    } else {
      SchedulerBinding.instance.addPostFrameCallback((_) {
        if (!_disposed) notifyListeners();
      });
    }
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

/// Gives a [PresentationCloseSlot] to the content. Kit-internal.
class PresentationCloseSlotScope
    extends InheritedNotifier<PresentationCloseSlot> {
  const PresentationCloseSlotScope({
    super.key,
    required PresentationCloseSlot slot,
    required super.child,
  }) : super(notifier: slot);

  static PresentationCloseSlot? _of(BuildContext context) => context
      .dependOnInheritedWidgetOfExactType<PresentationCloseSlotScope>()
      ?.notifier;
}

/// The close bubble of the Sheet or Modal around it, for a top bar of the content's own: it shows
/// only when that surface has no title (so no header row of its own), and only in the first bar
/// that asks. Draws nothing elsewhere. [ScaffoldAppBar] puts it at its end by itself; put it at
/// the end of any other bar that opens a sheet's content. [gap] goes before the bubble when it
/// shows (a Row's spacing would also space out the empty one). The twin of
/// `PresentationCloseBubble` on the web.
class PresentationCloseBubble extends StatefulWidget {
  const PresentationCloseBubble({super.key, this.gap = 0});

  final double gap;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DoubleProperty('gap', gap, defaultValue: 0));
  }

  @override
  State<PresentationCloseBubble> createState() =>
      _PresentationCloseBubbleState();
}

class _PresentationCloseBubbleState extends State<PresentationCloseBubble> {
  final _key = Object();
  PresentationCloseSlot? _slot;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final slot = PresentationCloseSlotScope._of(context);
    if (slot == _slot) return;
    _slot?._release(_key);
    _slot = slot?.._claim(_key);
  }

  @override
  void dispose() {
    _slot?._release(_key);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final slot = _slot;
    if (slot == null || slot.owner != _key) return const SizedBox.shrink();
    return Padding(
      padding: EdgeInsetsDirectional.only(start: widget.gap),
      child: CloseBubble(label: slot.label, onClose: slot.onClose),
    );
  }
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
        icon: const F7Xmark(size: 20),
      ),
    ],
  );
}

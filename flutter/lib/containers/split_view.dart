import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../i18n/i18n.dart';
import '../brand/geometry.dart';
import '../theme.dart';
import '../theme/color_mix.dart';
import 'navigation_stack.dart';
import 'resizer.dart';

export 'resizer.dart' show jsRound;

/// The list width a split view commits: [next] clamped to [min]–[max] and rounded like the web
/// kit (`Math.round`).
double splitListWidth(double next, double min, double max) =>
    resizedSize(next, min, max);

/// A list beside its detail, like Mail on iPad: two columns with a resizable divider on wide
/// screens, collapsing into one [NavigationStack] (list → detail, swipe back) on narrow ones. The
/// same pages render in both. The twin of `SplitView` in `@feeef.dev/ui/containers`.
class SplitView extends StatefulWidget {
  const SplitView({
    super.key,
    required this.list,
    this.detail = const [],
    this.placeholder,
    required this.onBack,
    this.listWidth,
    this.defaultListWidth = 360,
    this.onListWidthChange,
    this.minListWidth = 280,
    this.maxListWidth = 520,
    this.resizable = true,
    this.compactBreakpoint = 720,
    this.label,
    this.resizeLabel,
  });

  /// The list column: usually a NavigationPage with selectable rows.
  final Widget list;

  /// The open item's pages, first page first, each keyed. Empty when nothing is selected. Wide:
  /// they form the detail column's own stack. Narrow: they are pushed on top of the list.
  final List<Widget> detail;

  /// Shown in the detail column while nothing is selected (wide only).
  final Widget? placeholder;

  /// The person went back from the top detail page. Remove it (or clear the selection).
  final VoidCallback onBack;

  /// Controlled list column width in px.
  final double? listWidth;

  /// Initial list column width when uncontrolled.
  final double defaultListWidth;

  /// Called when the divider is dragged or moved with the keyboard; persist it if you like.
  final ValueChanged<double>? onListWidthChange;

  /// Narrowest list column.
  final double minListWidth;

  /// Widest list column.
  final double maxListWidth;

  /// Lets the divider be dragged or moved with the arrow keys.
  final bool resizable;

  /// Below this width (px) the split collapses into one navigation stack.
  final double compactBreakpoint;

  /// Accessible name of the split view.
  final String? label;

  /// Accessible name of the divider.
  final String? resizeLabel;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(IntProperty('detail', detail.length, defaultValue: 0))
      ..add(ObjectFlagProperty<VoidCallback>.has('onBack', onBack))
      ..add(DoubleProperty('listWidth', listWidth, defaultValue: null))
      ..add(
        DoubleProperty(
          'defaultListWidth',
          defaultListWidth,
          defaultValue: 360.0,
        ),
      )
      ..add(
        ObjectFlagProperty<ValueChanged<double>?>.has(
          'onListWidthChange',
          onListWidthChange,
        ),
      )
      ..add(DoubleProperty('minListWidth', minListWidth, defaultValue: 280.0))
      ..add(DoubleProperty('maxListWidth', maxListWidth, defaultValue: 520.0))
      ..add(
        FlagProperty(
          'resizable',
          value: resizable,
          ifFalse: 'fixed',
          defaultValue: true,
        ),
      )
      ..add(
        DoubleProperty(
          'compactBreakpoint',
          compactBreakpoint,
          defaultValue: 720.0,
        ),
      )
      ..add(StringProperty('label', label, defaultValue: null))
      ..add(StringProperty('resizeLabel', resizeLabel, defaultValue: null));
  }

  @override
  State<SplitView> createState() => _SplitViewState();
}

class _SplitViewState extends State<SplitView> {
  bool get _rtl => Directionality.of(context) == TextDirection.rtl;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final compact = constraints.maxWidth < widget.compactBreakpoint;
      final label = widget.label ?? I18n.of(context).t('lab.nav.listAndDetail');
      if (compact) {
        return Semantics(
          container: true,
          explicitChildNodes: true,
          label: label,
          child: NavigationStack(
            label: label,
            onBack: widget.onBack,
            children: [widget.list, ...widget.detail],
          ),
        );
      }
      return _wide(context, label);
    },
  );

  Widget _wide(BuildContext context, String label) {
    final c = ThemeProvider.of(context).colors;
    // Under a scaffold that extends its body behind the sidebar, the start padding is the
    // sidebar: the list column grows by it (its pages pad past it) and the detail drops it.
    final media = MediaQuery.of(context);
    final inset = _rtl ? media.padding.right : media.padding.left;
    final detail = widget.detail.isEmpty
        ? widget.placeholder ?? const SizedBox.shrink()
        : NavigationStack(
            label: I18n.of(context).t('lab.nav.detailOf', {'label': label}),
            onBack: widget.onBack,
            children: widget.detail,
          );
    return Resizer(
      size: widget.listWidth,
      defaultSize: widget.defaultListWidth,
      onSizeChange: widget.onListWidthChange,
      min: widget.minListWidth,
      max: widget.maxListWidth,
      resizable: widget.resizable,
      label: widget.resizeLabel ?? I18n.of(context).t('lab.panel.resize'),
      builder: (context, painted, grip) {
        final width = painted + inset;
        return Semantics(
          container: true,
          explicitChildNodes: true,
          label: label,
          child: ColoredBox(
            color: c.surface,
            child: Stack(
              fit: StackFit.expand,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SizedBox(
                      width: width,
                      child: ClipRect(child: widget.list),
                    ),
                    Expanded(
                      child: ClipRect(
                        child: inset == 0
                            ? detail
                            : MediaQuery(
                                data: media.copyWith(
                                  padding: _rtl
                                      ? media.padding.copyWith(right: 0)
                                      : media.padding.copyWith(left: 0),
                                ),
                                child: detail,
                              ),
                      ),
                    ),
                  ],
                ),
                // A 12px invisible grip around the hairline, above both columns.
                PositionedDirectional(
                  start: width - 6,
                  top: 0,
                  bottom: 0,
                  width: 12,
                  child: grip,
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// Quiet centered message for an empty detail column: the twin of `SplitPlaceholder`.
class SplitPlaceholder extends StatelessWidget {
  const SplitPlaceholder({
    super.key,
    this.icon,
    required this.title,
    this.child,
  });

  /// A large, muted icon.
  final Widget? icon;

  /// One line: what to do ("Select an order").
  final Widget title;

  /// Optional help under the title.
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Center(
        child: DefaultTextStyle.merge(
          textAlign: TextAlign.center,
          style: TextStyle(color: c.muted),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: 8,
            children: [
              if (icon != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: DecoratedBox(
                    decoration: ShapeDecoration(
                      color: mixSrgb(c.ink, 0.05, c.surface),
                      shape: SuperellipseBorder(
                        radius: theme.sizes.radiusGroup,
                      ),
                    ),
                    child: SizedBox.square(
                      dimension: 56,
                      child: Center(
                        child: IconTheme.merge(
                          data: IconThemeData(size: 26, color: c.muted),
                          child: icon!,
                        ),
                      ),
                    ),
                  ),
                ),
              DefaultTextStyle.merge(
                style: TextStyle(
                  color: c.ink,
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                ),
                child: title,
              ),
              if (child != null)
                ConstrainedBox(
                  // 34ch at 14px: the width of 34 zeros (0.55em each).
                  constraints: const BoxConstraints(maxWidth: 34 * 14 * 0.55),
                  child: DefaultTextStyle.merge(
                    style: const TextStyle(
                      fontSize: 14,
                      height: 20 / 14,
                      leadingDistribution: TextLeadingDistribution.even,
                    ),
                    child: child!,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

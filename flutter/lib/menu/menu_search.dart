import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../brand/geometry.dart';
import '../icons/f7.dart';
import '../primitives/raw_input.dart';
import '../theme.dart';
import 'menu_surface.dart';

/// A search field built into a menu (`MenuSearch` on the web): pass it as [MenuSurface.top] so it
/// stays above the rows while they scroll, and filter the rows yourself. A quiet pill with a row's
/// corners and an ink wash (macOS menu search), no ring; it takes focus when the menu opens.
/// [ActionsMenuAnchor] and `GroupAction` build one from their `search` label.
class MenuSearch extends StatefulWidget {
  const MenuSearch({
    super.key,
    required this.label,
    required this.value,
    required this.onValueChange,
    this.autofocus = true,
    this.focusNode,
  });

  /// Accessible name and placeholder ("Search couriers").
  final String label;
  final String value;
  final ValueChanged<String> onValueChange;

  /// Focus the field when the menu opens (default).
  final bool autofocus;
  final FocusNode? focusNode;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(StringProperty('value', value))
      ..add(
        FlagProperty(
          'autofocus',
          value: autofocus,
          ifFalse: 'no autofocus',
          defaultValue: true,
        ),
      )
      ..add(
        ObjectFlagProperty<ValueChanged<String>>.has(
          'onValueChange',
          onValueChange,
        ),
      )
      ..add(DiagnosticsProperty<FocusNode?>('focusNode', focusNode));
  }

  @override
  State<MenuSearch> createState() => _MenuSearchState();
}

class _MenuSearchState extends State<MenuSearch> {
  late final FocusNode _ownFocus = FocusNode(debugLabel: 'Menu search');
  FocusNode get _focus => widget.focusNode ?? _ownFocus;
  bool _focused = false;

  @override
  void initState() {
    super.initState();
    _focus.addListener(_focusChanged);
  }

  @override
  void didUpdateWidget(MenuSearch old) {
    super.didUpdateWidget(old);
    if (old.focusNode != widget.focusNode) {
      (old.focusNode ?? _ownFocus).removeListener(_focusChanged);
      _focus.addListener(_focusChanged);
    }
  }

  @override
  void dispose() {
    _focus.removeListener(_focusChanged);
    _ownFocus.dispose();
    super.dispose();
  }

  void _focusChanged() {
    if (_focus.hasFocus != _focused) setState(() => _focused = _focus.hasFocus);
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final tokens = MenuTokens.of(context);
    final row = theme.coarsePointer(context)
        ? math.max(tokens.row, 44.0)
        : tokens.row;
    final text = TextStyle(
      fontSize: tokens.fontSize,
      height: tokens.lineHeight / tokens.fontSize,
      color: c.ink,
    );
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      // The whole pill focuses the field.
      onTap: _focus.requestFocus,
      child: DecoratedBox(
        decoration: ShapeDecoration(
          color: c.ink.withValues(alpha: _focused ? 0.09 : 0.06),
          shape: SuperellipseBorder(
            radius: math.max(0, tokens.radiusIn(context) - tokens.inset),
          ),
        ),
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: row + 2),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: tokens.rowInline - 2),
            child: Row(
              spacing: 6,
              children: [
                F7Search(size: 14, color: c.muted),
                Expanded(
                  child: Stack(
                    alignment: AlignmentDirectional.centerStart,
                    children: [
                      if (widget.value.isEmpty)
                        IgnorePointer(
                          child: ExcludeSemantics(
                            child: Text(
                              widget.label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: text.copyWith(color: c.muted),
                            ),
                          ),
                        ),
                      RawInput(
                        label: widget.label,
                        value: widget.value,
                        onValueChange: widget.onValueChange,
                        autofocus: widget.autofocus,
                        focusNode: _focus,
                        style: text,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The line a searchable menu shows when nothing matches (`.lab-menu__empty`): a row's height,
/// muted.
class MenuEmpty extends StatelessWidget {
  const MenuEmpty({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final tokens = MenuTokens.of(context);
    final c = ThemeProvider.of(context).colors;
    return Semantics(
      liveRegion: true,
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: tokens.row),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: tokens.rowInline),
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            child: DefaultTextStyle.merge(
              style: TextStyle(color: c.muted),
              child: child,
            ),
          ),
        ),
      ),
    );
  }
}

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'i18n/i18n.dart';
import 'icons/f7.dart';
import 'motion.dart';
import 'primitives/button.dart';
import 'theme.dart';

/// Colour mode: `system` follows the platform's brightness and updates when it changes.
enum ThemeMode { system, light, dark }

/// What [ThemeModeProvider.of] returns: the twin of `useTheme()` in `@feeef.dev/ui/theme`.
@immutable
class ThemeModeState {
  const ThemeModeState({
    required this.mode,
    required this.resolvedMode,
    required this.setMode,
  });

  /// `system`, `light` or `dark`.
  final ThemeMode mode;

  /// The brightness in use: [mode], or the platform's for `system`.
  final Brightness resolvedMode;

  /// Changes the mode and calls `onModeChange`.
  final ValueChanged<ThemeMode> setMode;

  @override
  bool operator ==(Object other) =>
      other is ThemeModeState &&
      other.mode == mode &&
      other.resolvedMode == resolvedMode;

  @override
  int get hashCode => Object.hash(mode, resolvedMode);
}

/// Owns the colour mode and renders a [ThemeProvider] with the resolved brightness: the part of the
/// web kit's `ThemeProvider` that stores `system | light | dark`. Persist the mode yourself with
/// [onModeChange] (the web kit writes it to the `preferences` service under `feeef-lab-theme`) and
/// pass it back as [initialMode].
class ThemeModeProvider extends StatefulWidget {
  const ThemeModeProvider({
    super.key,
    this.initialMode = ThemeMode.system,
    this.config = ThemeConfig.defaults,
    this.onModeChange,
    required this.child,
  });

  /// Mode used at first. Default: `system`.
  final ThemeMode initialMode;

  /// App-level palette, density, radius and glass.
  final ThemeConfig config;

  /// Called after the mode changes.
  final ValueChanged<ThemeMode>? onModeChange;
  final Widget child;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(
        EnumProperty<ThemeMode>(
          'initialMode',
          initialMode,
          defaultValue: ThemeMode.system,
        ),
      )
      ..add(
        DiagnosticsProperty<ThemeConfig>(
          'config',
          config,
          defaultValue: ThemeConfig.defaults,
        ),
      )
      ..add(
        ObjectFlagProperty<ValueChanged<ThemeMode>?>.has(
          'onModeChange',
          onModeChange,
        ),
      );
  }

  /// The nearest provider's mode. Throws outside one, like `useTheme()`.
  static ThemeModeState of(BuildContext context) {
    final state = maybeOf(context);
    if (state == null) {
      throw FlutterError('ThemeModeProvider.of requires a ThemeModeProvider');
    }
    return state;
  }

  /// The nearest provider's mode, or null.
  static ThemeModeState? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_ModeScope>()?.state;

  @override
  State<ThemeModeProvider> createState() => _ThemeModeProviderState();
}

class _ThemeModeProviderState extends State<ThemeModeProvider> {
  late ThemeMode _mode = widget.initialMode;

  void _set(ThemeMode mode) {
    if (mode == _mode) return;
    setState(() => _mode = mode);
    widget.onModeChange?.call(mode);
  }

  @override
  Widget build(BuildContext context) {
    final resolved = switch (_mode) {
      ThemeMode.light => Brightness.light,
      ThemeMode.dark => Brightness.dark,
      ThemeMode.system =>
        MediaQuery.maybePlatformBrightnessOf(context) ?? Brightness.light,
    };
    return _ModeScope(
      state: ThemeModeState(mode: _mode, resolvedMode: resolved, setMode: _set),
      child: ThemeProvider(
        config: widget.config,
        brightness: resolved,
        child: widget.child,
      ),
    );
  }
}

class _ModeScope extends InheritedWidget {
  const _ModeScope({required this.state, required super.child});
  final ThemeModeState state;
  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(
        DiagnosticsProperty<ThemeModeState>(
          'state',
          state,
          level: DiagnosticLevel.hidden,
        ),
      )
      ..add(EnumProperty<ThemeMode>('mode', state.mode))
      ..add(EnumProperty<Brightness>('resolvedMode', state.resolvedMode));
  }

  @override
  bool updateShouldNotify(_ModeScope old) => old.state != state;
}

/// The mode a click on [ThemeSwitch] moves to: system → light → dark → system.
ThemeMode nextThemeMode(ThemeMode mode) => switch (mode) {
  ThemeMode.system => ThemeMode.light,
  ThemeMode.light => ThemeMode.dark,
  ThemeMode.dark => ThemeMode.system,
};

/// Icon button that cycles system → light → dark → system: the twin of `ThemeSwitch` in
/// `@feeef.dev/ui/theme`. Its label comes from `lab.common.themeSwitchTo`, with the modes named by
/// `lab.common.themeMode.*`; the icon (monitor, sun, moon) cross-fades. Needs a [ThemeModeProvider] above it.
class ThemeSwitch extends StatelessWidget {
  const ThemeSwitch({super.key});

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final state = ThemeModeProvider.of(context);
    final next = nextThemeMode(state.mode);
    final Widget icon = switch (state.mode) {
      ThemeMode.system => const F7Desktopcomputer(size: 20),
      ThemeMode.dark => const F7Moon(size: 20),
      ThemeMode.light => const F7SunMax(size: 20),
    };
    return IconButton(
      variant: ButtonVariant.ghost,
      appearance: ButtonAppearance.toolbar,
      controlSize: ControlSize.icon,
      ariaLabel: t('lab.common.themeSwitchTo', {
        'mode': t('lab.common.themeMode.${state.mode.name}'),
        'next': t('lab.common.themeMode.${next.name}'),
      }),
      onClick: () => state.setMode(next),
      icon: Swap(swapKey: state.mode.name, child: icon),
    );
  }
}

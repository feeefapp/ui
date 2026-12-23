import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter/widgets.dart';

import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../theme.dart';
import 'button.dart';

/// A phone's number keys, big enough for a thumb: amounts at a till, PIN codes. It keeps no text;
/// the host adds what [onKey] gives and removes the last figure on [onDelete]. The keys stay in
/// 1 2 3 order in every language, like on a phone. The twin of `Keypad` in `@feeef.dev/ui`.
class Keypad extends StatelessWidget {
  const Keypad({
    super.key,
    required this.onKey,
    required this.onDelete,
    this.extraKey,
    this.keyHeight = 64,
    this.disabled = false,
  });

  /// Called with the figure on the key, or with [extraKey].
  final ValueChanged<String> onKey;

  /// Called by the delete key.
  final VoidCallback onDelete;

  /// The key left of 0: `00` for amounts, `.` for decimals. Empty when null.
  final String? extraKey;

  /// Height of each key.
  final double keyHeight;

  /// Makes every key inert.
  final bool disabled;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(ObjectFlagProperty<ValueChanged<String>>.has('onKey', onKey))
      ..add(ObjectFlagProperty<VoidCallback>.has('onDelete', onDelete))
      ..add(StringProperty('extraKey', extraKey, defaultValue: null))
      ..add(DoubleProperty('keyHeight', keyHeight, defaultValue: 64))
      ..add(FlagProperty('disabled', value: disabled, ifTrue: 'disabled'));
  }

  @override
  Widget build(BuildContext context) {
    final sizes = ThemeProvider.of(context).sizes;
    void press(VoidCallback action) {
      HapticFeedback.selectionClick();
      action();
    }

    Widget text(String key) => Button(
      variant: ButtonVariant.tonal,
      disabled: disabled,
      onClick: () => press(() => onKey(key)),
      children: [
        Text(
          key,
          style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w500),
        ),
      ],
    );
    final last = [
      extraKey == null ? const SizedBox.shrink() : text(extraKey!),
      text('0'),
      Button(
        disabled: disabled,
        ariaLabel: I18n.of(context).t('lab.keypad.delete'),
        onClick: () => press(onDelete),
        children: const [F7Icon(F7Icons.deleteLeft, size: 26)],
      ),
    ];
    return Directionality(
      textDirection: TextDirection.ltr,
      child: ControlOverrides(
        height: keyHeight,
        radius: sizes.radiusGroup,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: sizes.shellGap,
          children: [
            for (final row in [
              for (var i = 1; i < 10; i += 3)
                [for (var j = i; j < i + 3; j++) text('$j')],
              last,
            ])
              Row(
                spacing: sizes.shellGap,
                children: [
                  for (final key in row)
                    Expanded(child: SizedBox(height: keyHeight, child: key)),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

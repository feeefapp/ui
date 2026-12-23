import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../theme.dart';
import 'button.dart';

/// How many of something, one tap at a time: − 2 +. At [min] the minus becomes a bin when
/// [onRemove] is given. For typing or dragging a number use [NumberField]. The twin of
/// `QuantityStepper` in `@feeef.dev/ui`.
class QuantityStepper extends StatelessWidget {
  const QuantityStepper({
    super.key,
    required this.label,
    required this.value,
    required this.onValueChange,
    this.onRemove,
    this.onValueTap,
    this.min = 1,
    this.max,
    this.controlSize = ControlSize.small,
  });

  /// What is counted, for screen readers.
  final String label;
  final int value;
  final ValueChanged<int> onValueChange;

  /// Called by the bin shown instead of the minus at [min].
  final VoidCallback? onRemove;

  /// Makes the number a button, usually to type it.
  final VoidCallback? onValueTap;
  final int min;
  final int? max;
  final ControlSize controlSize;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('label', label))
      ..add(IntProperty('value', value))
      ..add(IntProperty('min', min, defaultValue: 1))
      ..add(IntProperty('max', max, defaultValue: null))
      ..add(EnumProperty<ControlSize>('controlSize', controlSize))
      ..add(
        ObjectFlagProperty<ValueChanged<int>>.has(
          'onValueChange',
          onValueChange,
        ),
      )
      ..add(ObjectFlagProperty<VoidCallback?>.has('onRemove', onRemove))
      ..add(ObjectFlagProperty<VoidCallback?>.has('onValueTap', onValueTap));
  }

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final sizes = ThemeProvider.of(context).sizes;
    final regular = controlSize != ControlSize.small;
    final number = Text(
      '$value',
      textAlign: TextAlign.center,
      style: TextStyle(
        fontSize: regular ? sizes.controlFont : sizes.controlFontSmall,
        fontWeight: FontWeight.w600,
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
    );
    final atMin = value <= min;
    return Semantics(
      container: true,
      label: label,
      value: '$value',
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            variant: ButtonVariant.tonal,
            controlSize: controlSize,
            ariaLabel: atMin && onRemove != null
                ? t('lab.stepper.remove')
                : t('lab.stepper.less'),
            disabled: atMin && onRemove == null,
            onClick: atMin ? onRemove : () => onValueChange(value - 1),
            icon: F7Icon(
              atMin && onRemove != null ? F7Icons.trash : F7Icons.minus,
            ),
          ),
          ConstrainedBox(
            constraints: BoxConstraints(minWidth: regular ? 52 : 34),
            child: onValueTap == null
                ? number
                : Button(
                    controlSize: controlSize,
                    padding: EdgeInsetsDirectional.zero,
                    onClick: onValueTap,
                    children: [number],
                  ),
          ),
          IconButton(
            variant: ButtonVariant.tonal,
            controlSize: controlSize,
            ariaLabel: t('lab.stepper.more'),
            disabled: max != null && value >= max!,
            onClick: () => onValueChange(value + 1),
            icon: const F7Icon(F7Icons.plus),
          ),
        ],
      ),
    );
  }
}

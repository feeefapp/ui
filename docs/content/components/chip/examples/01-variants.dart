import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Variants extends StatelessWidget {
  const Variants({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = ThemeProvider.of(context).colors;
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        Chip(
          variant: ChipVariant.filled,
          color: colors.success,
          label: 'Confirmed',
        ),
        Chip(
          variant: ChipVariant.tonal,
          color: colors.warning,
          label: 'Needs follow-up',
        ),
        const Chip(variant: ChipVariant.tonal, label: 'VIP'),
        const Chip(variant: ChipVariant.outlined, label: 'Algiers'),
        Chip(label: 'Add tag', leading: const F7Plus(), onPressed: () {}),
        Chip(
          leading: const F7Plus(),
          semanticLabel: 'Add tag',
          onPressed: () {},
        ),
      ],
    );
  }
}

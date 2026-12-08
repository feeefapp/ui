import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class IconButtons extends StatelessWidget {
  const IconButtons({super.key});

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: 12,
    runSpacing: 12,
    alignment: WrapAlignment.center,
    crossAxisAlignment: WrapCrossAlignment.center,
    children: [
      IconButton(
        variant: .text,
        ariaLabel: 'Notifications',
        onClick: () {},
        icon: const F7Icon(F7Icons.bell),
      ),
      IconButton(
        variant: .elevated,
        ariaLabel: 'Settings',
        onClick: () {},
        icon: const F7Icon(F7Icons.gear),
      ),
      IconButton(
        variant: .tonal,
        ariaLabel: 'More actions',
        onClick: () {},
        icon: const F7Icon(F7Icons.ellipsis),
      ),
      IconButton(
        variant: .destructive,
        controlSize: .small,
        ariaLabel: 'Delete',
        onClick: () {},
        icon: const F7Icon(F7Icons.trash),
      ),
    ],
  );
}

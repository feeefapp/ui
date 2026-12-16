import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Sizes extends StatelessWidget {
  const Sizes({super.key});

  @override
  Widget build(BuildContext context) => const Wrap(
    spacing: 12,
    runSpacing: 12,
    crossAxisAlignment: WrapCrossAlignment.center,
    children: [
      Avatar(name: 'Amine Kaci', size: AvatarSize.xs),
      Avatar(name: 'Sara Ben Ali', size: AvatarSize.sm),
      Avatar(name: 'محمد أمين'),
      Avatar(
        name: 'Yacine',
        size: AvatarSize.lg,
        badge: F7ChatBubbleFill(size: 14),
        badgeLabel: 'Messenger',
      ),
      Avatar(name: 'Lina', size: AvatarSize.xl),
      Avatar(),
    ],
  );
}

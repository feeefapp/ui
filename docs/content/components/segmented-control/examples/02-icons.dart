import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class WithIcons extends StatefulWidget {
  const WithIcons({super.key});

  @override
  State<WithIcons> createState() => _WithIconsState();
}

class _WithIconsState extends State<WithIcons> {
  String _view = 'board';

  @override
  Widget build(BuildContext context) => GlassScope(
    child: ToolbarGroup(
      label: 'Orders view',
      children: [
        SegmentedControl<String>(
          label: 'Orders view',
          value: _view,
          onChange: (value) => setState(() => _view = value),
          options: const [
            SegmentOption(
              value: 'list',
              label: 'List',
              icon: F7Icon(F7Icons.listBullet),
            ),
            SegmentOption(
              value: 'board',
              label: 'Board',
              icon: F7Icon(F7Icons.rectangleSplit3x1),
            ),
            SegmentOption(
              value: 'grid',
              label: 'Grid',
              icon: F7Icon(F7Icons.squareGrid2x2),
            ),
          ],
        ),
      ],
    ),
  );
}

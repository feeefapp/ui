import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Pictures extends StatelessWidget {
  const Pictures({super.key});

  static const _urls = [
    'https://picsum.photos/id/10/1600/1000',
    'https://picsum.photos/id/20/900/1400',
  ];

  @override
  Widget build(BuildContext context) {
    final items = [
      for (final (i, url) in _urls.indexed)
        MediaViewerItem.image(id: url, label: 'Photo ${i + 1}', image: NetworkImage(url)),
    ];
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: 12,
      children: [
        for (final (i, url) in _urls.indexed)
          MediaViewerSource(
            id: url,
            radius: 14,
            child: GestureDetector(
              onTap: () => showMediaViewer(context, items: items, index: i),
              child: Image.network(url, width: 96, height: 96, fit: BoxFit.cover),
            ),
          ),
      ],
    );
  }
}

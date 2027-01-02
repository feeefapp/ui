import 'dart:typed_data';

import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Edit extends StatefulWidget {
  const Edit({super.key});

  @override
  State<Edit> createState() => _EditState();
}

class _EditState extends State<Edit> {
  static const _photo = 'https://picsum.photos/id/30/1200/900';
  ({Uint8List bytes, EditResult result})? _edited;

  Future<void> _edit() async {
    final edited = await showImageEditor(
      context,
      source: const EditorImage.url(_photo),
      document: _edited?.result.document,
      assets: _edited?.result.assets ?? const {},
      onDone: (result) async =>
          (bytes: (await result.toFile(maxSide: 1600)).bytes, result: result),
    );
    if (edited != null && mounted) setState(() => _edited = edited);
  }

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: 12,
    children: [
      ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: switch (_edited) {
          final edited? => Image.memory(edited.bytes, width: 240),
          null => Image.network(_photo, width: 240),
        },
      ),
      Button(
        onPressed: _edit,
        child: Text(_edited == null ? 'Edit' : 'Edit again'),
      ),
    ],
  );
}

/// What the panels of one open editor share. Twin `context.tsx`.
library;

import 'dart:typed_data';

import 'package:flutter/widgets.dart';

import 'controller.dart';
import 'paint.dart';
import 'pictures.dart';

/// What an [AiRequest] does: follow the person's words, leave only the subject, or fill what the
/// mask covers.
enum AiAction { ask, removeBackground, erase }

/// An AI edit to make: answer with the new picture.
class AiRequest {
  const AiRequest({
    required this.action,
    required this.prompt,
    required this.image,
    this.mask,
    required this.onLayer,
    required this.cancelled,
  });
  final AiAction action;

  /// The person's own words; empty for the other two.
  final String prompt;

  /// The photo (or the selected picture) without the layers over it: a picture's file.
  final Uint8List image;

  /// With [AiAction.erase]: a PNG as large as [image], white where it should change.
  final Uint8List? mask;

  /// A picture placed on the photo is changed, not the photo.
  final bool onLayer;

  /// Completes when the person cancels or closes the editor.
  final Future<void> cancelled;
}

/// A crop shape: a name (`free`, `original`) or its own numbers, and width / height. [original] is
/// the photo's own; neither is free.
class EditorRatio {
  const EditorRatio(this.label, this.ratio) : original = false;
  const EditorRatio.free() : label = 'free', ratio = null, original = false;
  const EditorRatio.original()
    : label = 'original',
      ratio = null,
      original = true;
  final String label;
  final double? ratio;
  final bool original;
}

class EditorScope extends InheritedWidget {
  const EditorScope({
    super.key,
    required this.editor,
    required this.pictures,
    required this.text,
    required this.ratios,
    required this.cutOut,
    required this.ask,
    required this.busy,
    required this.pickImage,
    required this.typing,
    required this.words,
    required this.brief,
    required this.wide,
    required super.child,
  });
  final ImageEditorController editor;
  final PictureStore pictures;
  final TextMeasurer text;

  /// The crop shapes offered.
  final List<EditorRatio> ratios;

  /// The photo is see-through somewhere.
  final bool cutOut;

  /// Runs an AI edit on the photo or the selected picture; null when the app has no AI.
  final void Function(AiAction action, [String prompt])? ask;

  /// The AI is at work.
  final bool busy;

  /// Opens the app's picture picker; null when it has none.
  final VoidCallback? pickImage;

  /// The selected text's field, and what is in it.
  final FocusNode typing;
  final TextEditingController words;

  /// A phone's keyboard is up: only the field, its style and its colour have room.
  final bool brief;

  /// The panels stand beside the picture.
  final bool wide;

  static EditorScope of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<EditorScope>()!;

  // The editor itself changes under it: everything below builds again with it.
  @override
  bool updateShouldNotify(EditorScope old) => true;
}

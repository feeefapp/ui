/// Runs the app's AI on the photo or the selected picture and puts the result in its place. Twin
/// `use-ai.ts`.
library;

import 'dart:async';

import 'package:flutter/foundation.dart';

import 'context.dart';
import 'controller.dart';
import 'document.dart';
import 'pictures.dart';

class EditorAi extends ChangeNotifier {
  EditorAi(this._editor, this._pictures, this._run, this._onError);
  final ImageEditorController _editor;
  final PictureStore _pictures;
  final Future<EditorImage> Function(AiRequest request) _run;
  final VoidCallback _onError;

  Completer<void>? _running;
  bool get busy => _running != null;

  void cancel() {
    _running?.complete();
    _running = null;
    notifyListeners();
  }

  @override
  void dispose() {
    _running?.complete();
    _running = null;
    super.dispose();
  }

  Future<void> ask(AiAction action, [String prompt = '']) async {
    if (busy) return;
    final running = _running = Completer<void>();
    notifyListeners();
    try {
      final selected = _editor.selected;
      final layer = selected is ImageLayer ? selected : null;
      final (:image, :mask) = await pictureForAi(
        _pictures,
        layer?.source ?? _editor.doc.photo.source,
        action == AiAction.erase ? _editor.mask : null,
        _editor.doc.photo.width,
      );
      final made = await _run(
        AiRequest(
          action: action,
          prompt: prompt,
          image: image,
          mask: mask,
          onLayer: layer != null,
          cancelled: running.future,
        ),
      );
      if (running.isCompleted) return;
      final next = _pictures.sourceOf(made);
      final EditPicture(:width, :height) = await _pictures.load(next);
      if (running.isCompleted) return;
      if (layer != null) {
        _editor.replaceImage(layer, next, width.toDouble(), height.toDouble());
      } else {
        _editor.replacePhoto(next, width.toDouble(), height.toDouble());
      }
      if (action == AiAction.erase) _editor.setMask(null);
    } on Object catch (error, stack) {
      if (running.isCompleted) return;
      reportEditorError(error, stack);
      _onError();
    } finally {
      if (_running == running) {
        _running = null;
        notifyListeners();
      }
    }
  }
}

/// Keeps what went wrong for the app's own error reports; the person sees a short notice.
void reportEditorError(Object error, StackTrace stack) =>
    FlutterError.reportError(
      FlutterErrorDetails(
        exception: error,
        stack: stack,
        library: 'feeef_ui image editor',
      ),
    );

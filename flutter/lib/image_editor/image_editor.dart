/// The full-screen picture editor. Twin `image-editor.tsx`.
library;

import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../brand/pixel_loader.dart';
import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../presentation/host.dart';
import '../presentation/routes.dart';
import '../presentation/alert.dart';
import '../primitives/button.dart';
import '../primitives/notice.dart';
import '../theme.dart';
import '../toolbar.dart';
import 'ai.dart';
import 'context.dart';
import 'controller.dart';
import 'document.dart';
import 'geometry.dart';
import 'layer_panel.dart';
import 'paint.dart';
import 'panels.dart';
import 'pictures.dart';
import 'presets.dart';
import 'shell.dart';
import 'stage.dart';
import 'text_layout.dart';

/// Opens an [ImageEditor] over the whole app. Done waits for [onDone], closes the editor and
/// completes with its value; leaving without keeping the edit completes with null.
///
/// ```dart
/// final file = await showImageEditor(
///   context,
///   source: EditorImage.url(photo),
///   onDone: (result) => result.toFile(maxSide: 2048),
/// );
/// ```
Future<T?> showImageEditor<T>(
  BuildContext context, {
  EditorImage? source,
  EditDocument? document,
  Map<String, Uint8List> assets = const {},
  EditorPreset preset = EditorPreset.product,
  required FutureOr<T> Function(EditResult result) onDone,
  Future<EditorImage?> Function(BuildContext context)? onPickImage,
  Future<EditorImage> Function(AiRequest request)? onAi,
  List<EditorFont> fonts = kitFonts,
  Future<Uint8List> Function(String url)? loadPicture,
  String? doneLabel,
}) {
  final theme = ThemeProvider.of(context);
  final strings = I18n.of(context);
  final style = DefaultTextStyle.of(context).style;
  return Navigator.of(context, rootNavigator: true).push(
    PageRouteBuilder<T>(
      fullscreenDialog: true,
      transitionDuration: reducedMotionOf(context)
          ? Duration.zero
          : const Duration(milliseconds: 200),
      transitionsBuilder: (_, animation, _, child) =>
          FadeTransition(opacity: animation, child: child),
      pageBuilder: (context, _, _) => I18nProvider.carry(
        strings,
        child: ThemeProvider(
          config: theme.config,
          brightness: theme.brightness,
          colors: theme.colors,
          child: DefaultTextStyle(
            style: style,
            child: ImageEditor(
              source: source,
              document: document,
              assets: assets,
              preset: preset,
              onDone: (result) async {
                final value = await onDone(result);
                if (context.mounted) Navigator.pop(context, value);
              },
              onClose: () => Navigator.pop(context),
              onPickImage: onPickImage == null
                  ? null
                  : () => onPickImage(context),
              onAi: onAi,
              fonts: fonts,
              loadPicture: loadPicture,
              doneLabel: doneLabel,
            ),
          ),
        ),
      ),
    ),
  );
}

/// Edits a picture over the space it is given: crop, colours, words, drawing, badges, pictures on
/// top and AI, each in one row of tools. Tap anything on the photo to change it. The photo itself
/// stays as it was: [onDone] gets the finished picture and a document that opens again with every
/// layer. [showImageEditor] opens it over the app. The twin of `ImageEditor` in
/// `@feeef.dev/ui/image-editor`.
class ImageEditor extends StatefulWidget {
  const ImageEditor({
    super.key,
    this.source,
    this.document,
    this.assets = const {},
    this.preset = EditorPreset.product,
    required this.onDone,
    required this.onClose,
    this.onPickImage,
    this.onAi,
    this.fonts = kitFonts,
    this.loadPicture,
    this.doneLabel,
  }) : assert(source != null || document != null, 'Nothing to edit');

  /// The photo to edit. Ignored with [document].
  final EditorImage? source;

  /// An edit saved before ([EditResult.save]): it opens with every layer as it was.
  final EditDocument? document;

  /// The new pictures of a [document] that was not saved yet ([EditResult.assets]).
  final Map<String, Uint8List> assets;

  /// Which tools there are.
  final EditorPreset preset;

  /// Called by Done with the result. The button waits for it; close the editor in it.
  final Future<void> Function(EditResult result) onDone;

  /// Called when the person leaves without keeping the edit. Close the editor in it.
  final VoidCallback onClose;

  /// Opens your picture picker for "Photo"; null when nothing was chosen. Without it there is no
  /// "Photo".
  final Future<EditorImage?> Function()? onPickImage;

  /// Makes an AI edit. Without it the editor shows no AI.
  final Future<EditorImage> Function(AiRequest request)? onAi;

  /// Fonts for words. Keep the ids: saved edits name them.
  final List<EditorFont> fonts;

  /// Reads a picture's address when a plain request can't.
  final Future<Uint8List> Function(String url)? loadPicture;

  /// Text of the button that finishes. Default "Done".
  final String? doneLabel;

  @override
  State<ImageEditor> createState() => _ImageEditorState();
}

enum _Problem { ai, picture, done }

class _ImageEditorState extends State<ImageEditor> {
  late final _pictures = PictureStore(
    widget.loadPicture ?? PictureStore.read,
    widget.assets,
  );
  late final _text = TextMeasurer(widget.fonts);
  ImageEditorController? _opened;
  EditorAi? _ai;
  late EditDocument _first;
  bool _failed = false;

  final _stage = GlobalKey<EditorStageState>();
  final _room = ValueNotifier(Rect.zero);
  final _selection = ValueNotifier<Rect?>(null);
  final _typing = FocusNode(debugLabel: 'Image editor words');
  final _words = TextEditingController();
  bool _layersOpen = false, _compare = false, _finishing = false;
  bool _cutOut = false;
  String? _photo;
  _Problem? _problem;

  /// The pictures already asked for.
  final _wanted = <String>{};

  EditorPreset get _preset => widget.preset;
  ImageEditorController get _editor => _opened!;

  @override
  void initState() {
    super.initState();
    _typing.addListener(_onTyping);
    PaintingBinding.instance.systemFonts.addListener(_onFonts);
    unawaited(_open());
  }

  @override
  void dispose() {
    PaintingBinding.instance.systemFonts.removeListener(_onFonts);
    _ai?.dispose();
    _opened?.dispose();
    _room.dispose();
    _selection.dispose();
    _typing.dispose();
    _words.dispose();
    _pictures.dispose();
    super.dispose();
  }

  Future<void> _open() async {
    try {
      final doc = await _document();
      if (!mounted) return;
      final editor = ImageEditorController(doc, tool: _preset.start)
        ..addListener(_onEdit);
      _first = doc;
      if (widget.onAi case final run?) {
        _ai = EditorAi(
          editor,
          _pictures,
          run,
          () => setState(() => _problem = _Problem.ai),
        )..addListener(() => setState(() {}));
      }
      setState(() => _opened = editor);
      _onEdit();
    } on Object catch (error, stack) {
      reportEditorError(error, stack);
      if (mounted) setState(() => _failed = true);
    }
  }

  Future<EditDocument> _document() async {
    if (widget.document case final saved?) {
      await _pictures.loadAll(saved);
      return saved;
    }
    final source = _pictures.sourceOf(widget.source!);
    final EditPicture(:width, :height) = await _pictures.load(source);
    final doc = EditDocument.of(source, width.toDouble(), height.toDouble());
    final ratio = _preset.ratio;
    if (ratio == null) return doc;
    final framed = doc.copyWith(
      background: () => _preset.background,
      frame: doc.frame.copyWith(ratio: () => ratio, pad: _preset.pad),
    );
    return framed.copyWith(
      frame: framed.frame.copyWith(crop: cropFor(framed, ratio)),
    );
  }

  void _onFonts() {
    _text.clear();
    _stage.currentState?.refresh();
  }

  void _onTyping() {
    if (!_typing.hasFocus) _opened?.commit();
    setState(() {});
  }

  void _onEdit() {
    final editor = _editor, doc = editor.doc;
    if (editor.selected case TextLayer(:final text) when text != _words.text) {
      _words.text = text;
    }
    for (final source in doc.sources) {
      if (_pictures[source] == null && _wanted.add(source)) {
        unawaited(_pictures.load(source).then(_arrived, onError: (_) {}));
      }
    }
    if (_photo != doc.photo.source) {
      _photo = doc.photo.source;
      unawaited(_checkCutOut());
    }
    setState(() {});
  }

  void _arrived(EditPicture _) {
    if (!mounted) return;
    setState(() {});
    _stage.currentState?.refresh();
  }

  Future<void> _checkCutOut() async {
    final source = _photo!;
    final cutOut = await seeThrough((await _pictures.load(source)).image);
    if (mounted && source == _photo) setState(() => _cutOut = cutOut);
  }

  // What the person does ------------------------------------------------------------------------------

  void _editText(String id) {
    setState(() => _layersOpen = false);
    _editor.select(id);
    // The field is there after this frame.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _typing.requestFocus();
      _words.selection = TextSelection(
        baseOffset: 0,
        extentOffset: _words.text.length,
      );
    });
  }

  void _openTool(EditorTool tool) {
    setState(() => _layersOpen = false);
    if (tool != EditorTool.text) return _editor.openTool(tool);
    if (_editor.selected is! TextLayer) {
      _editor.addText(I18n.of(context).t('lab.imageEditor.yourText'));
    }
    _editText(_editor.selected!.id);
  }

  Future<void> _pickImage() async {
    try {
      final picked = await widget.onPickImage!();
      if (picked == null) return;
      final source = _pictures.sourceOf(picked);
      final EditPicture(:width, :height) = await _pictures.load(source);
      if (!mounted) return;
      _editor.addImage(source, width.toDouble(), height.toDouble());
    } on Object catch (error, stack) {
      reportEditorError(error, stack);
      if (mounted) setState(() => _problem = _Problem.picture);
    }
  }

  Future<void> _leave() async {
    if (_opened == null || identical(_editor.doc, _first)) {
      return widget.onClose();
    }
    final t = I18n.of(context).t;
    final leave = await showAlert<bool>(
      context,
      builder: (_) => Alert(
        title: t('lab.imageEditor.leaveTitle'),
        message: Text(t('lab.imageEditor.leaveMessage')),
        actions: [
          AlertAction<bool>(
            label: t('lab.imageEditor.keepEditing'),
            role: AlertActionRole.cancel,
          ),
          AlertAction<bool>(
            label: t('lab.imageEditor.leave'),
            role: AlertActionRole.destructive,
            value: true,
          ),
        ],
      ),
    );
    if (leave == true && mounted) widget.onClose();
  }

  Future<void> _finish() async {
    _editor.commit();
    setState(() {
      _problem = null;
      _finishing = true;
    });
    try {
      await widget.onDone(EditResult(_editor.doc, _pictures, _text));
    } on Object catch (error, stack) {
      reportEditorError(error, stack);
      if (mounted) setState(() => _problem = _Problem.done);
    } finally {
      if (mounted) setState(() => _finishing = false);
    }
  }

  void _back(bool wide) {
    if (_finishing) return;
    if (_opened == null) return widget.onClose();
    if (_ai?.busy ?? false) {
      _ai!.cancel();
    } else if (_editor.mask != null) {
      _editor.setMask(null);
    } else if (_editor.selected != null) {
      _editor.select(null);
    } else if (_layersOpen && !wide) {
      setState(() => _layersOpen = false);
    } else if (_editor.tool != null && _preset.tools.length > 1) {
      _editor.openTool(null);
    } else {
      unawaited(_leave());
    }
  }

  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is KeyUpEvent || _opened == null || _typingAnywhere) {
      return KeyEventResult.ignored;
    }
    final keys = HardwareKeyboard.instance, key = event.logicalKey;
    final command = keys.isMetaPressed || keys.isControlPressed;
    final layer = _editor.selected;
    final step = (keys.isShiftPressed ? 10 : 1) * _editor.unit / 400;
    final VoidCallback? run = switch (key) {
      LogicalKeyboardKey.keyZ when command =>
        keys.isShiftPressed ? _editor.redo : _editor.undo,
      _ when layer == null => null,
      LogicalKeyboardKey.keyD when command => () => _editor.duplicate(layer.id),
      LogicalKeyboardKey.delete ||
      LogicalKeyboardKey.backspace => () => _editor.remove(layer.id),
      LogicalKeyboardKey.arrowLeft => () => _editor.nudge(-step, 0),
      LogicalKeyboardKey.arrowRight => () => _editor.nudge(step, 0),
      LogicalKeyboardKey.arrowUp => () => _editor.nudge(0, -step),
      LogicalKeyboardKey.arrowDown => () => _editor.nudge(0, step),
      _ => null,
    };
    if (run == null) return KeyEventResult.ignored;
    run();
    return KeyEventResult.handled;
  }

  bool get _typingAnywhere =>
      FocusManager.instance.primaryFocus?.context
          ?.findAncestorStateOfType<EditableTextState>() !=
      null;

  // Screen --------------------------------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    return LayoutBuilder(
      builder: (context, box) {
        final wide = EditorLayout.of(box.biggest) != EditorLayout.narrow;
        return PopScope(
          canPop: false,
          onPopInvokedWithResult: (popped, _) => popped ? null : _back(wide),
          child: Focus(
            canRequestFocus: false,
            skipTraversal: true,
            onKeyEvent: _onKey,
            child: PresentationHost(
              label: t('lab.imageEditor.title'),
              onEscape: () => _back(wide),
              child: _opened == null
                  ? _waiting(context)
                  : _screen(context, box.biggest),
            ),
          ),
        );
      },
    );
  }

  Color get _ground => _preset.immersive
      ? const Color(0xff000000)
      : ThemeProvider.of(context).colors.ground;

  Widget _closeButton(VoidCallback onClick) {
    final label = I18n.of(context).t('lab.common.close');
    return ToolbarGroup(
      label: label,
      children: [
        IconButton(
          appearance: ButtonAppearance.toolbar,
          ariaLabel: label,
          onClick: onClick,
          icon: const F7Xmark(size: 20),
        ),
      ],
    );
  }

  Widget _waiting(BuildContext context) {
    final t = I18n.of(context).t;
    return ColoredBox(
      color: _ground,
      child: SafeArea(
        child: Padding(
          padding: EdgeInsets.all(ThemeProvider.of(context).sizes.shellGap),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Toolbar(
                label: t('lab.imageEditor.title'),
                leading: _closeButton(widget.onClose),
              ),
              Expanded(
                child: Center(
                  child: _failed
                      ? Column(
                          mainAxisSize: MainAxisSize.min,
                          spacing: 14,
                          children: [
                            Text(
                              t('lab.imageEditor.loadFailed'),
                              textAlign: TextAlign.center,
                            ),
                            Button(
                              variant: ButtonVariant.tonal,
                              onClick: () {
                                setState(() => _failed = false);
                                unawaited(_open());
                              },
                              children: [Text(t('lab.imageEditor.retry'))],
                            ),
                          ],
                        )
                      : PixelLoader(label: t('lab.common.loading')),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _screen(BuildContext context, Size size) {
    final t = I18n.of(context).t;
    final editor = _editor, layer = editor.selected, tool = editor.tool;
    final layout = EditorLayout.of(size);
    final wide = layout != EditorLayout.narrow;
    final listed = _layersOpen && !wide && layer == null;
    final ai = _ai, busy = ai?.busy ?? false;
    final many = _preset.tools.length > 1;
    // The field tells nothing when it goes away with the focus.
    final brief = !wide && layer is TextLayer && _typing.hasFocus;
    final tools = [
      for (final tool in _preset.tools)
        if (tool != EditorTool.ai || ai != null) tool,
    ];
    final heading = switch (layer) {
      null =>
        listed
            ? t('lab.imageEditor.layers')
            : tool == null
            ? ''
            : t('lab.imageEditor.${tool.name}'),
      TextLayer() => t('lab.imageEditor.text'),
      EmojiLayer() => t('lab.imageEditor.emoji'),
      ImageLayer() => t('lab.imageEditor.photo'),
      DrawingLayer() => t('lab.imageEditor.drawing'),
      ShapeLayer(:final kind) => t('lab.imageEditor.brush.${kind.name}'),
    };
    final Widget? panel = layer != null
        ? LayerPanel(key: ValueKey(layer.id), layer: layer)
        : listed
        ? const LayersPanel()
        : switch (tool) {
            EditorTool.crop => const CropPanel(),
            EditorTool.adjust => const AdjustPanel(),
            EditorTool.filters => const FiltersPanel(),
            EditorTool.draw => const DrawPanel(),
            EditorTool.add => const AddPanel(),
            EditorTool.ai when ai != null => const AiPanel(),
            _ => null,
          };
    return EditorScope(
      editor: editor,
      pictures: _pictures,
      text: _text,
      ratios: _preset.ratios,
      cutOut: _cutOut,
      ask: ai == null
          ? null
          : (action, [prompt = '']) => unawaited(ai.ask(action, prompt)),
      busy: busy,
      pickImage: widget.onPickImage == null
          ? null
          : () => unawaited(_pickImage()),
      typing: _typing,
      words: _words,
      brief: brief,
      wide: wide,
      child: EditorShell(
        layout: layout,
        ground: _ground,
        room: _room,
        stage: Semantics(
          image: true,
          label: t('lab.imageEditor.picture', {
            'count': editor.doc.layers.length,
          }),
          child: ValueListenableBuilder(
            valueListenable: _room,
            builder: (context, room, _) => EditorStage(
              key: _stage,
              editor: editor,
              pictures: _pictures,
              text: _text,
              room: _preset.immersive ? Offset.zero & size : room,
              ground: _ground,
              compare: _compare,
              selection: _selection,
              onEditText: _editText,
            ),
          ),
        ),
        top: _topBar(context, wide: wide, many: many, busy: busy),
        notice: switch (_problem) {
          null => null,
          final problem => Notice(
            tone: NoticeTone.danger,
            liveRegion: true,
            title: Text(t('lab.imageEditor.problem.${problem.name}')),
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: Button(
                controlSize: ControlSize.small,
                onClick: () => setState(() => _problem = null),
                children: [Text(t('lab.imageEditor.gotIt'))],
              ),
            ),
          ),
        },
        askBar:
            layout == EditorLayout.wide &&
                ai != null &&
                editor.mask == null &&
                tool != EditorTool.ai
            ? const AskField()
            : null,
        heading: heading,
        panel: panel,
        layers: many && wide ? const LayersPanel() : null,
        tools: tools.length > 1 && !brief
            ? EditorTools(
                tools: tools,
                active: layer != null
                    ? (layer is TextLayer ? EditorTool.text : null)
                    : listed
                    ? null
                    : tool,
                layout: layout,
                onOpen: _openTool,
              )
            : null,
        actions: wide && layer != null && !layer.locked
            ? LayerBar(
                at: _selection,
                layer: layer,
                onEdit: layer is TextLayer ? () => _editText(layer.id) : null,
              )
            : null,
        busy: busy ? EditorBusy(onCancel: ai!.cancel) : null,
      ),
    );
  }

  Widget _topBar(
    BuildContext context, {
    required bool wide,
    required bool many,
    required bool busy,
  }) {
    final t = I18n.of(context).t;
    final editor = _editor, doc = editor.doc;
    final colored = doc.adjust.isNotEmpty || doc.filter != null;
    final gap = ThemeProvider.of(context).sizes.toolbarGap;
    final done = widget.doneLabel ?? t('lab.imageEditor.done');
    Widget button(
      String label,
      Widget icon,
      VoidCallback? onClick, {
      bool disabled = false,
      bool? pressed,
    }) => IconButton(
      appearance: ButtonAppearance.toolbar,
      ariaLabel: t('lab.imageEditor.$label'),
      disabled: disabled,
      pressed: pressed,
      onClick: onClick,
      icon: icon,
    );
    return Toolbar(
      label: t('lab.imageEditor.title'),
      leading: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: gap,
        children: [
          _closeButton(() => unawaited(_leave())),
          ToolbarGroup(
            label: t('lab.imageEditor.history'),
            children: [
              button(
                'undo',
                const F7ArrowUturnLeft(size: 20),
                editor.undo,
                disabled: !editor.canUndo,
              ),
              button(
                'redo',
                const F7ArrowUturnRight(size: 20),
                editor.redo,
                disabled: !editor.canRedo,
              ),
            ],
          ),
        ],
      ),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: gap,
        children: [
          if (colored || (!wide && many))
            ToolbarGroup(
              label: t('lab.imageEditor.view'),
              children: [
                if (colored)
                  // Held down, it shows the photo as it was; a key or a screen reader turns it.
                  Listener(
                    onPointerDown: (_) => setState(() => _compare = true),
                    onPointerUp: (_) => setState(() => _compare = false),
                    onPointerCancel: (_) => setState(() => _compare = false),
                    child: button(
                      'compare',
                      const F7SquareLefthalfFill(size: 20),
                      () {},
                      pressed: _compare,
                    ),
                  ),
                if (!wide && many)
                  button('layers', const F7Layers(size: 20), () {
                    editor.select(null);
                    setState(() => _layersOpen = !_layersOpen);
                  }, pressed: _layersOpen),
              ],
            ),
          ToolbarGroup(
            label: done,
            children: [
              Button(
                variant: ButtonVariant.filled,
                appearance: ButtonAppearance.toolbar,
                loading: _finishing,
                disabled: busy,
                onClick: () => unawaited(_finish()),
                children: [Text(done)],
              ),
            ],
          ),
        ],
      ),
    );
  }
}

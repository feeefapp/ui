/// What can be done to the selected layer, and the list of all of them. Twin `layer-panel.tsx`.
library;

import 'package:flutter/widgets.dart';

import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../primitives/button.dart';
import '../primitives/list.dart';
import '../primitives/segmented.dart';
import '../primitives/text_field.dart';
import '../theme.dart';
import 'context.dart';
import 'controls.dart';
import 'document.dart';
import 'panels.dart';

class LayerPanel extends StatelessWidget {
  const LayerPanel({super.key, required this.layer});
  final EditLayer layer;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final EditorScope(:editor, :ask, :busy, :brief, :wide) = EditorScope.of(
      context,
    );
    final layer = this.layer;
    return EditorStack(
      children: [
        if (layer is TextLayer) _TextControls(layer: layer),
        if (layer is ShapeLayer) _ShapeControls(layer: layer),
        if (layer is ImageLayer) ...[
          if (ask != null)
            Button(
              variant: ButtonVariant.tonal,
              loading: busy,
              onClick: () => ask(AiAction.removeBackground),
              children: [
                const F7Scissors(size: 18),
                Text(t('lab.imageEditor.ai.removeBackground')),
              ],
            ),
          Dial(
            label: t('lab.imageEditor.corners'),
            stacked: wide,
            value: layer.radius * 200,
            onCommit: editor.commit,
            onChange: (value) =>
                editor.update(layer.copyWith(radius: value / 200), live: true),
          ),
        ],
        if (!brief) ...[
          Dial(
            label: t('lab.imageEditor.opacity'),
            stacked: wide,
            value: layer.opacity * 100,
            text: (value) => '$value%',
            onCommit: editor.commit,
            onChange: (value) =>
                editor.update(layer.put(opacity: value / 100), live: true),
          ),
          _LayerActions(layer: layer),
        ],
      ],
    );
  }
}

class _LayerActions extends StatelessWidget {
  const _LayerActions({required this.layer});
  final EditLayer layer;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final editor = EditorScope.of(context).editor;
    final EditLayer(:id, :locked) = layer;
    final danger = ThemeProvider.of(context).colors.danger;
    return Row(
      spacing: 8,
      children: [
        IconButton(
          variant: ButtonVariant.tonal,
          ariaLabel: t('lab.imageEditor.duplicate'),
          onClick: () => editor.duplicate(id),
          icon: const F7SquareOnSquare(size: 18),
        ),
        IconButton(
          variant: ButtonVariant.tonal,
          ariaLabel: t('lab.imageEditor.toFront'),
          disabled: editor.doc.layers.last == layer,
          onClick: () => editor.toFront(id),
          icon: const F7ArrowUpToLine(size: 18),
        ),
        IconButton(
          variant: ButtonVariant.tonal,
          ariaLabel: t(
            locked ? 'lab.imageEditor.unlock' : 'lab.imageEditor.lock',
          ),
          pressed: locked,
          onClick: () => editor.update(layer.put(locked: !locked)),
          icon: locked ? const F7LockFill(size: 18) : const F7Lock(size: 18),
        ),
        Expanded(
          child: Button(
            variant: ButtonVariant.tonal,
            onClick: () => editor.remove(id),
            children: [
              F7Trash(size: 18, color: danger),
              Text(
                t('lab.imageEditor.delete'),
                style: TextStyle(color: danger),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _TextControls extends StatefulWidget {
  const _TextControls({required this.layer});
  final TextLayer layer;

  @override
  State<_TextControls> createState() => _TextControlsState();
}

class _TextControlsState extends State<_TextControls> {
  bool _behind = false;

  @override
  Widget build(BuildContext context) {
    final i18n = I18n.of(context), t = i18n.t;
    final EditorScope(:editor, :text, :typing, :words, :brief) = EditorScope.of(
      context,
    );
    final layer = widget.layer;
    void set(TextLayer next, {bool live = false}) =>
        editor.update(next, live: live);
    final plain = layer.style == EditTextStyle.plain;
    final accent = _behind && !plain;
    final next = EditTextAlign
        .values[(layer.align.index + 1) % EditTextAlign.values.length];
    final left =
        (layer.align == EditTextAlign.start) ==
        (i18n.direction == TextDirection.ltr);
    return EditorStack(
      children: [
        TextField(
          multiline: true,
          maxLines: 3,
          hint: t('lab.imageEditor.text'),
          labelStyle: FieldLabelStyle.inside,
          controller: words,
          focusNode: typing,
          textDirection: layer.text.isEmpty
              ? null
              : text.layout(layer).rtl
              ? TextDirection.rtl
              : TextDirection.ltr,
          onValueChange: (value) =>
              set(layer.copyWith(text: value), live: true),
        ),
        SegmentedControl<EditTextStyle>(
          label: t('lab.imageEditor.style'),
          overflow: SelectionOverflow.scroll,
          value: layer.style,
          onChange: (style) => set(layer.copyWith(style: style)),
          options: [
            for (final style in EditTextStyle.values)
              SegmentOption(
                value: style,
                label: t('lab.imageEditor.style.${style.name}'),
              ),
          ],
        ),
        if (!plain)
          SegmentedControl<bool>(
            label: t('lab.imageEditor.color'),
            equalWidth: true,
            value: accent,
            onChange: (behind) => setState(() => _behind = behind),
            options: [
              SegmentOption(
                value: false,
                label: t('lab.imageEditor.colorWords'),
              ),
              SegmentOption(
                value: true,
                label: t(
                  layer.style == EditTextStyle.outline
                      ? 'lab.imageEditor.style.outline'
                      : 'lab.imageEditor.colorBehind',
                ),
              ),
            ],
          ),
        Swatches(
          label: t('lab.imageEditor.color'),
          value: accent ? layer.accent : layer.color,
          onCommit: editor.commit,
          onChange: (color, live) => set(
            accent
                ? layer.copyWith(accent: color)
                : layer.copyWith(color: color),
            live: live,
          ),
        ),
        if (!brief)
          EditorStrip(
            label: t('lab.imageEditor.style'),
            children: [
              IconButton(
                variant: ButtonVariant.tonal,
                ariaLabel: t('lab.imageEditor.align'),
                onClick: () => set(layer.copyWith(align: next)),
                icon: layer.align == EditTextAlign.center
                    ? const F7TextAligncenter(size: 18)
                    : left
                    ? const F7TextAlignleft(size: 18)
                    : const F7TextAlignright(size: 18),
              ),
              for (final font in text.fonts)
                _Choice(
                  chosen: layer.font == font.id,
                  style: TextStyle(fontFamily: font.family),
                  label: font.label,
                  onTap: () => set(layer.copyWith(font: font.id)),
                ),
              for (final (weight, name) in const [
                (400, 'light'),
                (700, 'bold'),
              ])
                _Choice(
                  chosen: layer.weight == weight,
                  style: TextStyle(
                    fontWeight: FontWeight.values[weight ~/ 100 - 1],
                    fontVariations: [FontVariation.weight(weight.toDouble())],
                  ),
                  label: t('lab.imageEditor.weight.$name'),
                  onTap: () => set(layer.copyWith(weight: weight)),
                ),
            ],
          ),
      ],
    );
  }
}

class _Choice extends StatelessWidget {
  const _Choice({
    required this.chosen,
    required this.style,
    required this.label,
    required this.onTap,
  });
  final bool chosen;
  final TextStyle style;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Button(
    variant: chosen ? ButtonVariant.tonal : ButtonVariant.text,
    pressed: chosen,
    onClick: onTap,
    children: [Text(label, style: style)],
  );
}

class _ShapeControls extends StatelessWidget {
  const _ShapeControls({required this.layer});
  final ShapeLayer layer;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final EditorScope(:editor, :wide) = EditorScope.of(context);
    return EditorStack(
      children: [
        Swatches(
          label: t('lab.imageEditor.color'),
          value: layer.color,
          onCommit: editor.commit,
          onChange: (color, live) =>
              editor.update(layer.copyWith(color: color), live: live),
        ),
        Dial(
          label: t('lab.imageEditor.thickness'),
          min: 1,
          stacked: wide,
          value: layer.stroke / editor.unit * 2000,
          onCommit: editor.commit,
          onChange: (value) => editor.update(
            layer.copyWith(stroke: value / 2000 * editor.unit),
            live: true,
          ),
        ),
        if (!layer.kind.isLine)
          EditorSetting(
            label: t('lab.imageEditor.filled'),
            value: layer.filled,
            onChange: (filled) => editor.update(layer.copyWith(filled: filled)),
          ),
      ],
    );
  }
}

/// Every layer, the front one first, with the photo under them.
class LayersPanel extends StatelessWidget {
  const LayersPanel({super.key});

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final EditorScope(:editor, :pictures) = EditorScope.of(context);
    final selected = editor.selected?.id;
    final front = editor.doc.layers.reversed.toList();
    final last = front.length - 1;
    String name(EditLayer layer) => switch (layer) {
      TextLayer(:final text) =>
        text.trim().isEmpty
            ? t('lab.imageEditor.text')
            : text.trim().split('\n').first,
      EmojiLayer(:final text) => text,
      ShapeLayer(:final kind) => t('lab.imageEditor.brush.${kind.name}'),
      ImageLayer() => t('lab.imageEditor.photo'),
      DrawingLayer() => t('lab.imageEditor.drawing'),
    };
    Widget art(EditLayer layer) => switch (layer) {
      ImageLayer(:final source) => RawImage(
        image: pictures.image(source),
        width: 32,
        height: 32,
        fit: BoxFit.cover,
        filterQuality: FilterQuality.medium,
      ),
      EmojiLayer(:final text) => Text(
        text,
        style: const TextStyle(fontSize: 18, height: 1),
      ),
      TextLayer() => const F7TextformatAlt(size: 18),
      ShapeLayer(:final kind) =>
        kind.isLine ? const F7ArrowUpRight(size: 18) : const F7Square(size: 18),
      DrawingLayer() => const F7Pencil(size: 18),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: 6,
      children: [
        if (front.isNotEmpty)
          ListSection(
            label: t('lab.imageEditor.layers'),
            onReorder: front.length > 1
                ? (from, to) => editor.reorder(last - from, last - to)
                : null,
            children: [
              for (final layer in front)
                ListRow(
                  key: ValueKey(layer.id),
                  selected: layer.id == selected,
                  onClick: () =>
                      editor.select(layer.id == selected ? null : layer.id),
                  reorderLabel: t('lab.imageEditor.reorder', {
                    'name': name(layer),
                  }),
                  leading: _Art(child: art(layer)),
                  title: Text(
                    name(layer),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  trailing: IconButton(
                    controlSize: ControlSize.small,
                    ariaLabel: t(
                      layer.hidden
                          ? 'lab.imageEditor.show'
                          : 'lab.imageEditor.hide',
                    ),
                    pressed: layer.hidden,
                    onClick: () =>
                        editor.update(layer.put(hidden: !layer.hidden)),
                    icon: layer.hidden
                        ? const F7EyeSlash(size: 18)
                        : const F7Eye(size: 18),
                  ),
                ),
            ],
          ),
        ListSection(
          label: t('lab.imageEditor.thePhoto'),
          children: [
            ListRow(
              leading: const _Art(child: F7PhotoFill(size: 18)),
              title: Text(t('lab.imageEditor.thePhoto')),
              trailing: const F7LockFill(size: 16),
            ),
          ],
        ),
      ],
    );
  }
}

class _Art extends StatelessWidget {
  const _Art({required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Container(
    width: 32,
    height: 32,
    alignment: Alignment.center,
    clipBehavior: Clip.antiAlias,
    decoration: BoxDecoration(
      color: ThemeProvider.of(context).colors.surfaceSoft,
      borderRadius: BorderRadius.circular(9),
    ),
    child: child,
  );
}

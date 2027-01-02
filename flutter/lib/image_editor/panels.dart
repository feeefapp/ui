/// What each tool opens: crop, adjust, filters, draw, add and AI. Twin `panels.tsx`.
library;

import 'dart:ui' as ui;

import 'package:flutter/services.dart' show TextInputAction;
import 'package:flutter/widgets.dart' hide Action;

import '../i18n/i18n.dart';
import '../icons/f7.dart';
import '../primitives/button.dart';
import '../primitives/segmented.dart';
import '../primitives/slider.dart';
import '../primitives/text_field.dart';
import '../theme.dart';
import 'context.dart';
import 'controller.dart';
import 'controls.dart';
import 'document.dart';
import 'geometry.dart';
import 'grade.dart';
import 'grader.dart';
import 'paint.dart';

/// A panel's controls, one under the other.
class EditorStack extends StatelessWidget {
  const EditorStack({super.key, required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    spacing: 14,
    children: children,
  );
}

/// Buttons sharing a row in equal parts.
class EditorPair extends StatelessWidget {
  const EditorPair({super.key, required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Row(
    spacing: 8,
    children: [for (final child in children) Expanded(child: child)],
  );
}

/// A named switch.
class EditorSetting extends StatelessWidget {
  const EditorSetting({
    super.key,
    required this.label,
    required this.value,
    required this.onChange,
  });
  final String label;
  final bool value;
  final ValueChanged<bool> onChange;
  @override
  Widget build(BuildContext context) => Row(
    spacing: 12,
    children: [
      Expanded(child: Text(label, style: editorText(context))),
      SlideSwitch(label: label, checked: value, onCheckedChange: onChange),
    ],
  );
}

class CropPanel extends StatefulWidget {
  const CropPanel({super.key});
  @override
  State<CropPanel> createState() => _CropPanelState();
}

class _CropPanelState extends State<CropPanel> {
  /// Straightening shrinks the crop; coming back gives it its size again.
  EditFrame? _start;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final EditorScope(:editor, :ratios, :cutOut, :wide) = EditorScope.of(
      context,
    );
    final doc = editor.doc, frame = doc.frame;
    final own = turnedSize(doc).aspectRatio;
    double? shape(EditorRatio r) => r.original ? own : r.ratio;
    final current = ratios.where((r) {
      final of = shape(r), now = frame.ratio;
      return now == null || of == null ? now == of : (of - now).abs() < 0.005;
    }).firstOrNull;
    return EditorStack(
      children: [
        SegmentedControl<String>(
          label: t('lab.imageEditor.shape'),
          overflow: SelectionOverflow.scroll,
          value: current?.label ?? '',
          onChange: (label) => editor.setRatio(
            shape(ratios.firstWhere((r) => r.label == label)),
          ),
          options: [
            for (final r in ratios)
              SegmentOption(
                value: r.label,
                label: r.ratio == null
                    ? t('lab.imageEditor.ratio.${r.label}')
                    : r.label,
              ),
          ],
        ),
        Dial(
          label: t('lab.imageEditor.straighten'),
          min: -45,
          max: 45,
          origin: 0,
          stacked: wide,
          value: frame.angle,
          text: (value) => '$value°',
          onChange: (angle) {
            final from = _start ??= frame;
            final next = from.copyWith(angle: angle);
            editor.setFrame(
              next.copyWith(
                crop: insideCrop(doc.copyWith(frame: next), from.crop),
              ),
              live: true,
            );
          },
          onCommit: () {
            _start = null;
            editor.commit();
          },
        ),
        EditorPair(
          children: [
            Button(
              variant: ButtonVariant.tonal,
              onClick: () => editor.setFrame(turnedFrame(editor.doc.frame)),
              children: [
                const F7RotateRight(size: 18),
                Text(t('lab.imageEditor.turn')),
              ],
            ),
            Button(
              variant: ButtonVariant.tonal,
              onClick: () => editor.setFrame(flippedFrame(editor.doc.frame)),
              children: [
                const F7SquareLineVerticalSquare(size: 18),
                Text(t('lab.imageEditor.flip')),
              ],
            ),
          ],
        ),
        EditorSetting(
          label: t('lab.imageEditor.wholePhoto'),
          value: frame.pad,
          onChange: (pad) => editor.setRatio(frame.ratio, pad: pad),
        ),
        if (frame.pad || cutOut) const _Background(),
      ],
    );
  }
}

/// The colour behind a cut-out or around a padded photo.
class _Background extends StatelessWidget {
  const _Background();
  @override
  Widget build(BuildContext context) {
    final label = I18n.of(context).t('lab.imageEditor.background');
    final editor = EditorScope.of(context).editor;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        Text(label, style: editorText(context)),
        Swatches(
          label: label,
          clear: true,
          value: editor.doc.background,
          onChange: (color, live) => editor.setBackground(color, live: live),
          onCommit: editor.commit,
        ),
      ],
    );
  }
}

class AdjustPanel extends StatefulWidget {
  const AdjustPanel({super.key});
  @override
  State<AdjustPanel> createState() => _AdjustPanelState();
}

class _AdjustPanelState extends State<AdjustPanel> {
  Adjustment _key = Adjustment.brightness;

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final EditorScope(:editor, :wide) = EditorScope.of(context);
    final adjust = editor.doc.adjust;
    String text(Adjustment key, int value) =>
        key.oneWay ? '$value' : signed(value);
    return EditorStack(
      children: [
        SegmentedControl<Adjustment>(
          label: t('lab.imageEditor.adjust'),
          overflow: SelectionOverflow.scroll,
          value: _key,
          onChange: (key) => setState(() => _key = key),
          options: [
            for (final key in Adjustment.values)
              SegmentOption(
                value: key,
                label: t('lab.imageEditor.adjust.${key.name}'),
                badge: switch (adjust[key]) {
                  null => null,
                  final value => text(key, (value * 100).round()),
                },
              ),
          ],
        ),
        Dial(
          label: t('lab.imageEditor.adjust.${_key.name}'),
          min: _key.oneWay ? 0 : -100,
          origin: _key.oneWay ? null : 0,
          stacked: wide,
          value: (adjust[_key] ?? 0) * 100,
          text: (value) => text(_key, value),
          onChange: (value) => editor.setAdjust(_key, value / 100, live: true),
          onCommit: editor.commit,
        ),
      ],
    );
  }
}

class FiltersPanel extends StatelessWidget {
  const FiltersPanel({super.key});
  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final EditorScope(:editor, :pictures, :wide) = EditorScope.of(context);
    final filter = editor.doc.filter;
    final photo = pictures.image(editor.doc.photo.source);
    return EditorStack(
      children: [
        EditorStrip(
          label: t('lab.imageEditor.filters'),
          children: [
            for (final id in ['', for (final look in editFilters) look.id])
              EditorTile(
                label: t('lab.imageEditor.filter.${id.isEmpty ? 'none' : id}'),
                active: id == (filter?.id ?? ''),
                onTap: () =>
                    editor.setFilter(id.isEmpty ? null : (id: id, strength: 1)),
                child: _Look(photo: photo, id: id),
              ),
          ],
        ),
        if (filter != null)
          Dial(
            label: t('lab.imageEditor.strength'),
            stacked: wide,
            value: filter.strength * 100,
            onChange: (value) => editor.setFilter((
              id: filter.id,
              strength: value / 100,
            ), live: true),
            onCommit: editor.commit,
          ),
      ],
    );
  }
}

/// A look on the person's own photo. Looks are only a matrix, so they need no shader.
class _Look extends StatelessWidget {
  const _Look({required this.photo, required this.id});
  final ui.Image? photo;
  final String id;
  @override
  Widget build(BuildContext context) => ColorFiltered(
    colorFilter: gradeFilter(Grade.of(filter: (id: id, strength: 1))),
    child: RawImage(
      image: photo,
      width: 60,
      height: 60,
      fit: BoxFit.cover,
      filterQuality: FilterQuality.medium,
    ),
  );
}

const _brushes = {
  DrawMode.pen: F7Pencil(),
  DrawMode.marker: F7Paintbrush(),
  DrawMode.neon: F7WandStars(),
  DrawMode.eraser: F7BinXmark(),
  DrawMode.arrow: F7ArrowUpRight(),
  DrawMode.line: F7Minus(),
  DrawMode.rect: F7Square(),
  DrawMode.ellipse: F7Circle(),
};

class DrawPanel extends StatelessWidget {
  const DrawPanel({super.key});
  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final editor = EditorScope.of(context).editor, pen = editor.pen;
    return EditorStack(
      children: [
        EditorStrip(
          label: t('lab.imageEditor.draw'),
          children: [
            for (final MapEntry(key: mode, value: icon) in _brushes.entries)
              EditorTile(
                label: t('lab.imageEditor.brush.${mode.name}'),
                active: pen.mode == mode,
                onTap: () => editor.setPen(mode: mode),
                child: icon,
              ),
          ],
        ),
        if (pen.mode != DrawMode.eraser)
          Swatches(
            label: t('lab.imageEditor.color'),
            value: pen.color,
            onChange: (color, _) => editor.setPen(color: color),
          ),
        const _PenWidth(),
      ],
    );
  }
}

class _PenWidth extends StatelessWidget {
  const _PenWidth();
  @override
  Widget build(BuildContext context) {
    final EditorScope(:editor, :wide) = EditorScope.of(context);
    return Dial(
      label: I18n.of(context).t('lab.imageEditor.thickness'),
      min: 1,
      stacked: wide,
      value: editor.pen.width * 2000,
      onChange: (value) => editor.setPen(width: value / 2000),
    );
  }
}

const _emoji =
    '🔥 ⭐ ❤️ 😍 🎁 🎉 ✅ 👉 👇 👆 👍 💯 ✨ 💥 ⚡ 🚚 📦 🛍️ 🛒 💸 💰 🏷️ 📞 📍 ⏰ 🆕 🔝 👑 💎 🌙 ☀️ 🌸 🌿 🍃 ❄️ 💧 😎 🤩 🥰 😱 👏 🙌 💪 🤝 🇩🇿 🏆 🎈 ☕';

const _badges = <(String, EditTextStyle, String accent, String color)>[
  ('sale', EditTextStyle.burst, '#ffe14d', '#17261b'),
  ('price', EditTextStyle.tag, '#17261b', '#ffffff'),
  ('new', EditTextStyle.circle, '#e5322d', '#ffffff'),
  ('delivery', EditTextStyle.label, '#ffffff', '#17261b'),
];

class AddPanel extends StatelessWidget {
  const AddPanel({super.key});
  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final EditorScope(:editor, :pickImage, :text) = EditorScope.of(context);
    return EditorStack(
      children: [
        EditorStrip(
          label: t('lab.imageEditor.add'),
          children: [
            if (pickImage != null)
              EditorTile(
                label: t('lab.imageEditor.photo'),
                onTap: pickImage,
                child: const F7PhotoOnRectangle(),
              ),
            for (final (key, style, accent, color) in _badges)
              EditorTile(
                label: t('lab.imageEditor.badge.$key'),
                onTap: () => editor.addText(
                  t('lab.imageEditor.badge.${key}Text'),
                  style: style,
                  accent: accent,
                  color: color,
                  size: 0.07,
                  rotation: key == 'sale' ? -8 : 0,
                ),
                child: Padding(
                  padding: const EdgeInsets.all(6),
                  child: FittedBox(
                    child: LayerPreview(
                      text: text,
                      layer: TextLayer(
                        id: '',
                        text: t('lab.imageEditor.badge.${key}Text'),
                        size: 16,
                        style: style,
                        accent: accent,
                        color: color,
                        // Two words go under each other.
                        width: key == 'delivery' ? 60 : null,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
        LayoutBuilder(
          builder: (context, box) => Wrap(
            children: [
              for (final emoji in _emoji.split(' '))
                EditorTap(
                  label: emoji,
                  radius: 12,
                  onTap: () => editor.addEmoji(emoji),
                  child: SizedBox(
                    width: box.maxWidth / (box.maxWidth ~/ 44),
                    height: 44,
                    child: Center(
                      child: Text(
                        emoji,
                        style: const TextStyle(fontSize: 26, height: 1.2),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class AiPanel extends StatelessWidget {
  const AiPanel({super.key});
  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final EditorScope(:editor, :ask, :busy, :cutOut) = EditorScope.of(context);
    if (ask == null) return const SizedBox.shrink();
    if (editor.mask case final mask?) {
      return EditorStack(
        children: [
          Text(
            t('lab.imageEditor.ai.eraseHint'),
            style: editorText(
              context,
              weight: FontWeight.w400,
              color: ThemeProvider.of(context).colors.muted,
            ),
          ),
          const _PenWidth(),
          EditorPair(
            children: [
              Button(
                onClick: () => editor.setMask(null),
                children: [Text(t('lab.imageEditor.cancel'))],
              ),
              Button(
                variant: ButtonVariant.tonal,
                disabled: mask.isEmpty,
                loading: busy,
                onClick: () => ask(AiAction.erase),
                children: [
                  const F7Sparkles(size: 18),
                  Text(t('lab.imageEditor.ai.erase')),
                ],
              ),
            ],
          ),
        ],
      );
    }
    return EditorStack(
      children: [
        const AskField(),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            Button(
              variant: ButtonVariant.tonal,
              disabled: busy,
              onClick: () => ask(AiAction.removeBackground),
              children: [
                const F7Scissors(size: 18),
                Text(t('lab.imageEditor.ai.removeBackground')),
              ],
            ),
            Button(
              variant: ButtonVariant.tonal,
              disabled: busy,
              onClick: () => editor.setMask(const []),
              children: [
                const F7BinXmark(size: 18),
                Text(t('lab.imageEditor.ai.eraseSomething')),
              ],
            ),
            for (final idea in const ['light', 'studio', 'wood', 'sharp'])
              Button(
                variant: ButtonVariant.tonal,
                disabled: busy,
                onClick: () => ask(
                  AiAction.ask,
                  t('lab.imageEditor.ai.idea.${idea}Prompt'),
                ),
                children: [Text(t('lab.imageEditor.ai.idea.$idea'))],
              ),
          ],
        ),
        if (cutOut) const _Background(),
      ],
    );
  }
}

/// Says a change in words.
class AskField extends StatefulWidget {
  const AskField({super.key});
  @override
  State<AskField> createState() => _AskFieldState();
}

class _AskFieldState extends State<AskField> {
  final _text = TextEditingController();

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _send() {
    final EditorScope(:ask, :busy) = EditorScope.of(context);
    final prompt = _text.text.trim();
    if (prompt.isEmpty || busy) return;
    ask?.call(AiAction.ask, prompt);
    _text.clear();
  }

  @override
  Widget build(BuildContext context) {
    final t = I18n.of(context).t;
    final busy = EditorScope.of(context).busy;
    return ListenableBuilder(
      listenable: _text,
      builder: (context, _) => TextField(
        hint: t('lab.imageEditor.ai.ask'),
        labelStyle: FieldLabelStyle.inside,
        controller: _text,
        textInputAction: TextInputAction.send,
        disabled: busy,
        onSubmitted: (_) => _send(),
        trailing: IconButton(
          variant: ButtonVariant.filled,
          controlSize: ControlSize.small,
          ariaLabel: t('lab.imageEditor.ai.send'),
          disabled: busy || _text.text.trim().isEmpty,
          onClick: _send,
          icon: const F7ArrowUp(size: 16),
        ),
      ),
    );
  }
}

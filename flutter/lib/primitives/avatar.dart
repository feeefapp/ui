import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../theme.dart';
import '../theme/color_mix.dart';
import 'avatar_model.dart';

export 'avatar_model.dart'
    show AvatarSize, AvatarTone, avatarInitials, avatarTone;

/// A round picture of a person or channel, with initials on a stable tone when there is no
/// picture: the twin of `Avatar` in `@feeef.dev/ui/primitives/avatar`. It is a square of its
/// size, so it sits as the leading media of a row and aligns with text.
class Avatar extends StatelessWidget {
  const Avatar({
    super.key,
    this.image,
    this.name,
    this.alt,
    this.size = AvatarSize.md,
    this.pixels,
    this.badge,
    this.badgeLabel,
    this.fallback,
  });

  /// The picture. When it is missing or fails to load, the initials show instead.
  final ImageProvider? image;

  /// The person or channel's name: gives the initials, their tone and the accessible name.
  final String? name;

  /// Text alternative of the picture. Defaults to [name]; pass an empty string when the name is
  /// written next to the avatar.
  final String? alt;

  /// `xs` 24, `sm` 32, `md` 40, `lg` 56, `xl` 80. Default `md`.
  final AvatarSize size;

  /// Any size in px, instead of [size].
  final double? pixels;

  /// Small mark on the bottom-end corner, ringed in the surface colour: a channel logo, a
  /// presence dot.
  final Widget? badge;

  /// Accessible name of the badge. Without it the badge is decorative.
  final String? badgeLabel;

  /// Shown instead of the initials when there is no picture and no name (an icon).
  final Widget? fallback;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('name', name, defaultValue: null))
      ..add(EnumProperty<AvatarSize>('size', size, defaultValue: AvatarSize.md))
      ..add(DoubleProperty('pixels', pixels, defaultValue: null));
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final side = pixels ?? size.pixels;
    final tone = switch (avatarTone(name)) {
      AvatarTone.primary => c.primary,
      AvatarTone.success => c.success,
      AvatarTone.warning => c.warning,
      AvatarTone.danger => c.danger,
      AvatarTone.accent => c.accent,
      AvatarTone.neutral => c.muted,
    };
    final label = alt ?? name;
    Widget initials() => DecoratedBox(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: mixSrgb(tone, 0.24, c.surface),
      ),
      child: Center(
        child: name == null || name!.trim().isEmpty
            ? (fallback ??
                  Text(
                    '?',
                    style: _initialsStyle(side, mixSrgb(tone, 0.7, c.ink)),
                  ))
            : Text(
                avatarInitials(name),
                maxLines: 1,
                style: _initialsStyle(side, mixSrgb(tone, 0.7, c.ink)),
              ),
      ),
    );
    final face = SizedBox.square(
      dimension: side,
      child: ClipOval(
        child: image == null
            ? initials()
            : ColoredBox(
                color: c.surfaceSoft,
                child: Image(
                  image: image!,
                  fit: BoxFit.cover,
                  errorBuilder: (_, _, _) => initials(),
                ),
              ),
      ),
    );
    final mark = badge;
    final ring = math.max(2.0, side * 0.05);
    final inner = math.max(10.0, side * 0.36);
    return Semantics(
      container: true,
      image: true,
      label: (label == null || label.isEmpty) ? null : label,
      excludeSemantics: label != null && label.isNotEmpty,
      child: SizedBox.square(
        dimension: side,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            face,
            if (mark != null)
              PositionedDirectional(
                end: -side * 0.04,
                bottom: -side * 0.04,
                child: Semantics(
                  image: badgeLabel != null,
                  label: badgeLabel,
                  excludeSemantics: badgeLabel != null,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: c.surface,
                    ),
                    child: Padding(
                      padding: EdgeInsets.all(ring),
                      child: SizedBox.square(
                        dimension: inner,
                        child: ClipOval(
                          child: IconTheme.merge(
                            data: IconThemeData(
                              size: inner * 0.72,
                              color: c.ink,
                            ),
                            child: Center(child: mark),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  static TextStyle _initialsStyle(double side, Color color) => TextStyle(
    fontSize: side * 0.4,
    height: 1,
    fontWeight: FontWeight.w600,
    letterSpacing: side * 0.4 * 0.02,
    color: color,
    leadingDistribution: TextLeadingDistribution.even,
  );
}

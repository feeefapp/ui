/// Pure rules of Avatar: the Dart twin of `src/primitives/avatar-model.ts`.
library;

/// Tones an initials avatar picks from, by name; each is a theme colour mixed with the surface.
enum AvatarTone { primary, success, warning, danger, accent, neutral }

/// Named sizes: `xs` 24, `sm` 32, `md` 40, `lg` 56, `xl` 80.
enum AvatarSize {
  xs(24),
  sm(32),
  md(40),
  lg(56),
  xl(80);

  const AvatarSize(this.pixels);
  final double pixels;
}

/// First letters of the first two words of [name], upper-cased ("Sara Ben Ali" → "SB"); "?" for
/// nothing.
String avatarInitials(String? name) {
  final words = (name ?? '')
      .trim()
      .split(RegExp(r'[\s ]+'))
      .where((w) => w.isNotEmpty)
      .toList();
  if (words.isEmpty) return '?';
  String first(String w) => String.fromCharCode(w.runes.first).toUpperCase();
  return words.length == 1
      ? first(words[0])
      : first(words[0]) + first(words[1]);
}

/// A stable tone for a name (FNV-1a over its code points), so one person keeps one colour.
AvatarTone avatarTone(String? name) {
  final text = (name ?? '').trim().toLowerCase();
  if (text.isEmpty) return AvatarTone.neutral;
  var hash = 2166136261;
  for (final code in text.runes) {
    hash = _mul32(hash ^ code, 16777619);
  }
  return AvatarTone.values[hash % (AvatarTone.values.length - 1)];
}

/// `a * b` modulo 2^32, exact on the web too (plain `*` would pass 2^53).
int _mul32(int a, int b) {
  final low = (a & 0xffff) * b;
  final high = ((a >> 16) * b) & 0xffff;
  return (low + (high << 16)) & 0xffffffff;
}

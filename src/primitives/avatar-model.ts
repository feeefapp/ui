/** Pure rules of Avatar, shared with the Flutter twin (`primitives/avatar_model.dart`, vectors in `test/fixtures/chat.json`). */

/** Tones an initials avatar picks from, by name. Each is a theme token the CSS mixes with the surface. */
export const AVATAR_TONES = ['primary', 'success', 'warning', 'danger', 'accent', 'neutral'] as const
export type AvatarTone = (typeof AVATAR_TONES)[number]

/** Named sizes in px. A number is used as is. */
export const AVATAR_SIZES = { xs: 24, sm: 32, md: 40, lg: 56, xl: 80 } as const
export type AvatarSize = keyof typeof AVATAR_SIZES

export function avatarPixels(size: AvatarSize | number): number {
  return typeof size === 'number' ? size : AVATAR_SIZES[size]
}

/** First letters of the first two words of `name`, upper-cased ("Sara Ben Ali" → "SB"); "?" for nothing. */
export function avatarInitials(name: string | undefined | null): string {
  const words = (name ?? '').trim().split(/[\s ]+/u).filter(Boolean)
  if (words.length === 0) return '?'
  const first = (word: string) => [...word][0]!.toLocaleUpperCase()
  return words.length === 1 ? first(words[0]!) : first(words[0]!) + first(words[1]!)
}

/** A stable tone for a name (FNV-1a over its code points), so one person keeps one colour everywhere. */
export function avatarTone(name: string | undefined | null): AvatarTone {
  const text = (name ?? '').trim().toLowerCase()
  if (!text) return 'neutral'
  let hash = 2166136261
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619) >>> 0
  return AVATAR_TONES[hash % (AVATAR_TONES.length - 1)]!
}

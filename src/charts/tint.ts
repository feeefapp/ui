/** Content tints: the system colors for figures, charts and badges (never for chrome). They do not follow the palette. */
export type Tint = 'blue' | 'indigo' | 'purple' | 'teal' | 'green' | 'orange' | 'red' | 'pink' | 'gray'

/** Every tint, in a pleasant series order. */
export const TINTS: readonly Tint[] = ['blue', 'indigo', 'purple', 'teal', 'green', 'orange', 'red', 'pink', 'gray']

/** The CSS color of a tint (`var(--lab-tint-blue)`); light and dark values come from the theme tokens. */
export const tintVar = (tint: Tint): string => `var(--lab-tint-${tint})`

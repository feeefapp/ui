/** Content tints: the system colors for figures, charts and badges (never for chrome). They do not follow the palette. */
export type Tint = 'blue' | 'indigo' | 'purple' | 'teal' | 'green' | 'orange' | 'red' | 'pink' | 'gray';
/** Every tint, in a pleasant series order. */
export declare const TINTS: readonly Tint[];
/** The CSS color of a tint (`var(--lab-tint-blue)`); light and dark values come from the theme tokens. */
export declare const tintVar: (tint: Tint) => string;
//# sourceMappingURL=tint.d.ts.map
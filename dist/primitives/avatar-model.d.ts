/** Pure rules of Avatar, shared with the Flutter twin (`primitives/avatar_model.dart`, vectors in `test/fixtures/chat.json`). */
/** Tones an initials avatar picks from, by name. Each is a theme token the CSS mixes with the surface. */
export declare const AVATAR_TONES: readonly ["primary", "success", "warning", "danger", "accent", "neutral"];
export type AvatarTone = (typeof AVATAR_TONES)[number];
/** Named sizes in px. A number is used as is. */
export declare const AVATAR_SIZES: {
    readonly xs: 24;
    readonly sm: 32;
    readonly md: 40;
    readonly lg: 56;
    readonly xl: 80;
};
export type AvatarSize = keyof typeof AVATAR_SIZES;
export declare function avatarPixels(size: AvatarSize | number): number;
/** First letters of the first two words of `name`, upper-cased ("Sara Ben Ali" → "SB"); "?" for nothing. */
export declare function avatarInitials(name: string | undefined | null): string;
/** A stable tone for a name (FNV-1a over its code points), so one person keeps one colour everywhere. */
export declare function avatarTone(name: string | undefined | null): AvatarTone;
//# sourceMappingURL=avatar-model.d.ts.map
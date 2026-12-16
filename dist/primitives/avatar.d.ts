import * as React from 'react';
import { AVATAR_SIZES, avatarInitials, avatarTone, type AvatarSize } from './avatar-model.js';
import './avatar.css';
export type AvatarProps = Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> & {
    /** Picture URL. When it is missing or fails to load, the initials show instead. */
    src?: string;
    /** The person or channel's name: gives the initials, their tone and the accessible name. */
    name?: string;
    /** Text alternative of the picture. Defaults to `name`; pass an empty string when the name is written next to the avatar. */
    alt?: string;
    /** `xs` 24, `sm` 32, `md` 40, `lg` 56, `xl` 80 px, or any number of px. Default `md`. */
    size?: AvatarSize | number;
    /** Small mark on the bottom-end corner, ringed in the surface colour: a channel logo, a presence dot. */
    badge?: React.ReactNode;
    /** Accessible name of the badge. Without it the badge is decorative. */
    badgeLabel?: string;
    /** Shown instead of the initials when there is no picture and no name (an icon). */
    fallback?: React.ReactNode;
};
/**
 * A round picture of a person or channel, with initials on a stable tone when there is no picture.
 * It is a square slot of its size, so it sits as the leading media of a row and aligns with text.
 */
export declare const Avatar: React.ForwardRefExoticComponent<Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> & {
    /** Picture URL. When it is missing or fails to load, the initials show instead. */
    src?: string;
    /** The person or channel's name: gives the initials, their tone and the accessible name. */
    name?: string;
    /** Text alternative of the picture. Defaults to `name`; pass an empty string when the name is written next to the avatar. */
    alt?: string;
    /** `xs` 24, `sm` 32, `md` 40, `lg` 56, `xl` 80 px, or any number of px. Default `md`. */
    size?: AvatarSize | number;
    /** Small mark on the bottom-end corner, ringed in the surface colour: a channel logo, a presence dot. */
    badge?: React.ReactNode;
    /** Accessible name of the badge. Without it the badge is decorative. */
    badgeLabel?: string;
    /** Shown instead of the initials when there is no picture and no name (an icon). */
    fallback?: React.ReactNode;
} & React.RefAttributes<HTMLSpanElement>>;
export { AVATAR_SIZES, avatarInitials, avatarTone };
export type { AvatarSize, AvatarTone } from './avatar-model.js';
//# sourceMappingURL=avatar.d.ts.map
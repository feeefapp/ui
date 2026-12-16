'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { cn } from '../utils.js';
import { AVATAR_SIZES, avatarInitials, avatarPixels, avatarTone } from './avatar-model.js';
import './avatar.css';
/**
 * A round picture of a person or channel, with initials on a stable tone when there is no picture.
 * It is a square slot of its size, so it sits as the leading media of a row and aligns with text.
 */
export const Avatar = React.forwardRef(function Avatar({ src, name, alt, size = 'md', badge, badgeLabel, fallback, className, style, ...props }, ref) {
    const [failed, setFailed] = React.useState(null);
    const px = avatarPixels(size);
    const shown = src && failed !== src;
    const label = alt ?? name;
    return (_jsxs("span", { ...props, ref: ref, className: cn('lab-avatar', className), "data-tone": shown ? undefined : avatarTone(name), "data-size": typeof size === 'string' ? size : undefined, style: { ...style, '--lab-avatar-size': `${px}px` }, children: [shown ? (_jsx("img", { className: "lab-avatar-image", src: src, alt: label ?? '', decoding: "async", loading: "lazy", draggable: false, onError: () => setFailed(src ?? null) })) : (_jsx("span", { className: "lab-avatar-initials", role: label ? 'img' : undefined, "aria-label": label || undefined, "aria-hidden": label ? undefined : true, children: name ? _jsx("span", { "aria-hidden": label ? true : undefined, children: avatarInitials(name) }) : (fallback ?? avatarInitials(name)) })), badge != null && (_jsx("span", { className: "lab-avatar-badge", role: badgeLabel ? 'img' : undefined, "aria-label": badgeLabel, "aria-hidden": badgeLabel ? undefined : true, children: badge }))] }));
});
export { AVATAR_SIZES, avatarInitials, avatarTone };
//# sourceMappingURL=avatar.js.map
'use client'

import * as React from 'react'
import { cn } from '../utils'
import { AVATAR_SIZES, avatarInitials, avatarPixels, avatarTone, type AvatarSize } from './avatar-model'
import './avatar.css'

export type AvatarProps = Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> & {
  /** Picture URL. When it is missing or fails to load, the initials show instead. */
  src?: string
  /** The person or channel's name: gives the initials, their tone and the accessible name. */
  name?: string
  /** Text alternative of the picture. Defaults to `name`; pass an empty string when the name is written next to the avatar. */
  alt?: string
  /** `xs` 24, `sm` 32, `md` 40, `lg` 56, `xl` 80 px, or any number of px. Default `md`. */
  size?: AvatarSize | number
  /** Small mark on the bottom-end corner, ringed in the surface colour: a channel logo, a presence dot. */
  badge?: React.ReactNode
  /** Accessible name of the badge. Without it the badge is decorative. */
  badgeLabel?: string
  /** Shown instead of the initials when there is no picture and no name (an icon). */
  fallback?: React.ReactNode
}

/**
 * A round picture of a person or channel, with initials on a stable tone when there is no picture.
 * It is a square slot of its size, so it sits as the leading media of a row and aligns with text.
 */
export const Avatar = React.forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  { src, name, alt, size = 'md', badge, badgeLabel, fallback, className, style, ...props },
  ref
) {
  const [failed, setFailed] = React.useState<string | null>(null)
  const px = avatarPixels(size)
  const shown = src && failed !== src
  const label = alt ?? name
  return (
    <span
      {...props}
      ref={ref}
      className={cn('lab-avatar', className)}
      data-tone={shown ? undefined : avatarTone(name)}
      data-size={typeof size === 'string' ? size : undefined}
      style={{ ...style, '--lab-avatar-size': `${px}px` } as React.CSSProperties}
    >
      {shown ? (
        <img
          className="lab-avatar-image"
          src={src}
          alt={label ?? ''}
          decoding="async"
          loading="lazy"
          draggable={false}
          onError={() => setFailed(src ?? null)}
        />
      ) : (
        <span
          className="lab-avatar-initials"
          role={label ? 'img' : undefined}
          aria-label={label || undefined}
          aria-hidden={label ? undefined : true}
        >
          {name ? <span aria-hidden={label ? true : undefined}>{avatarInitials(name)}</span> : (fallback ?? avatarInitials(name))}
        </span>
      )}
      {badge != null && (
        <span
          className="lab-avatar-badge"
          role={badgeLabel ? 'img' : undefined}
          aria-label={badgeLabel}
          aria-hidden={badgeLabel ? undefined : true}
        >
          {badge}
        </span>
      )}
    </span>
  )
})

export { AVATAR_SIZES, avatarInitials, avatarTone }
export type { AvatarSize, AvatarTone } from './avatar-model'

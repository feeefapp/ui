import type { SVGProps } from 'react'

/**
 * Props of every Framework7 icon. `size` sets both sides (default 24, like lucide-react); the
 * glyph fills with the current text colour. Decorative unless `aria-label` or `title` is given.
 */
export interface F7IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number | string
  title?: string
}

/** A Framework7 icon component (`F7Search`, `F7HouseFill`, …). */
export type F7Icon = ((props: F7IconProps) => React.JSX.Element) & { readonly iconName: string }

/** Builds one icon component from its 56 × 56 path data (scripts/generate-f7.mjs calls this). */
export function f7Icon(name: string, d: string, evenOdd = false): F7Icon {
  function Icon({ size = 24, title, className, ...rest }: F7IconProps) {
    const labelled = title != null || rest['aria-label'] != null
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 56 56"
        fill="currentColor"
        aria-hidden={labelled ? undefined : true}
        role={labelled ? 'img' : undefined}
        {...rest}
        className={className ? `f7-icon ${className}` : 'f7-icon'}
        data-icon={name}
      >
        {title != null && <title>{title}</title>}
        <path d={d} fillRule={evenOdd ? 'evenodd' : undefined} />
      </svg>
    )
  }
  Icon.displayName = `F7(${name})`
  return Object.assign(Icon, { iconName: name })
}

import type { SVGProps } from 'react';
/**
 * Props of every Framework7 icon. `size` sets both sides (default 24, like lucide-react); the
 * glyph fills with the current text colour. Decorative unless `aria-label` or `title` is given.
 */
export interface F7IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
    size?: number | string;
    title?: string;
}
/** A Framework7 icon component (`F7Search`, `F7HouseFill`, …). */
export type F7Icon = ((props: F7IconProps) => React.JSX.Element) & {
    readonly iconName: string;
};
/** Builds one icon component from its 56 × 56 path data (scripts/generate-f7.mjs calls this). */
export declare function f7Icon(name: string, d: string, evenOdd?: boolean): F7Icon;
//# sourceMappingURL=f7.d.ts.map
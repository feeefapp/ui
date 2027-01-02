/** Hex and hue, saturation, lightness (0–360, 0–1, 0–1). Pure; twin `color.dart`. */
export type Hsl = {
    h: number;
    s: number;
    l: number;
};
export declare function hexToHsl(hex: string): Hsl;
export declare function hslToHex({ h, s, l }: Hsl): string;
//# sourceMappingURL=color.d.ts.map
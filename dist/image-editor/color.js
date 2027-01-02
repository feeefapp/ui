export function hexToHsl(hex) {
    const digits = hex.replace('#', '');
    const full = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits.slice(0, 6);
    const [r, g, b] = [0, 2, 4].map((i) => (parseInt(full.slice(i, i + 2), 16) || 0) / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const range = max - min;
    if (!range)
        return { h: 0, s: 0, l };
    const h = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    return { h: h * 60, s: range / (1 - Math.abs(2 * l - 1)), l };
}
export function hslToHex({ h, s, l }) {
    const a = s * Math.min(l, 1 - l);
    const channel = (n) => {
        const k = (n + h / 30) % 12;
        return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0');
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
}
//# sourceMappingURL=color.js.map
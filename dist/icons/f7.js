import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Builds one icon component from its 56 × 56 path data (scripts/generate-f7.mjs calls this). */
export function f7Icon(name, d, evenOdd = false) {
    function Icon({ size = 24, title, className, ...rest }) {
        const labelled = title != null || rest['aria-label'] != null;
        return (_jsxs("svg", { xmlns: "http://www.w3.org/2000/svg", width: size, height: size, viewBox: "0 0 56 56", fill: "currentColor", "aria-hidden": labelled ? undefined : true, role: labelled ? 'img' : undefined, ...rest, className: className ? `f7-icon ${className}` : 'f7-icon', "data-icon": name, children: [title != null && _jsx("title", { children: title }), _jsx("path", { d: d, fillRule: evenOdd ? 'evenodd' : undefined })] }));
    }
    Icon.displayName = `F7(${name})`;
    return Object.assign(Icon, { iconName: name });
}
//# sourceMappingURL=f7.js.map
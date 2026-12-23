'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { F7DeleteLeft } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { cn } from '../utils.js';
import { Button } from './button.js';
import './keypad.css';
/**
 * A phone's number keys, big enough for a thumb: amounts at a till, PIN codes. It keeps no text; the
 * host adds what `onKey` gives and removes the last figure on `onDelete`. The keys stay in 1 2 3
 * order in every language, like on a phone. The twin of the Flutter `Keypad`.
 */
export function Keypad({ onKey, onDelete, extraKey, keyHeight = 64, disabled, className }) {
    const { t } = useI18n();
    const text = (key) => (_jsx(Button, { variant: "tonal", disabled: disabled, onClick: () => onKey(key), children: key }, key));
    return (_jsxs("div", { dir: "ltr", className: cn('lab-keypad', className), style: { '--lab-keypad-key': `${keyHeight}px` }, children: [['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(text), extraKey === undefined ? _jsx("span", {}) : text(extraKey), text('0'), _jsx(Button, { variant: "text", disabled: disabled, "aria-label": t('lab.keypad.delete'), onClick: onDelete, children: _jsx(F7DeleteLeft, { size: 26 }) })] }));
}
//# sourceMappingURL=keypad.js.map
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { F7Minus, F7Plus, F7Trash } from '../icons/index.js';
import { useI18n } from '../i18n.js';
import { cn } from '../utils.js';
import { Button, IconButton } from './button.js';
import './quantity-stepper.css';
/**
 * How many of something, one tap at a time: − 2 +. At `min` the minus becomes a bin when `onRemove`
 * is given. For typing or dragging a number use `NumberField`. The twin of the Flutter
 * `QuantityStepper`.
 */
export function QuantityStepper({ label, value, onValueChange, onRemove, onValueClick, min = 1, max, controlSize = 'small', className, }) {
    const { t } = useI18n();
    const atMin = value <= min;
    const bin = atMin && onRemove !== undefined;
    return (_jsxs("span", { role: "group", "aria-label": label, "data-control-size": controlSize, className: cn('lab-quantity-stepper', className), children: [_jsx(IconButton, { variant: "tonal", controlSize: controlSize, "aria-label": t(bin ? 'lab.stepper.remove' : 'lab.stepper.less'), disabled: atMin && !bin, onClick: bin ? onRemove : () => onValueChange(value - 1), children: bin ? _jsx(F7Trash, {}) : _jsx(F7Minus, {}) }), onValueClick ? (_jsx(Button, { variant: "text", controlSize: controlSize, onClick: onValueClick, children: value })) : (_jsx("output", { children: value })), _jsx(IconButton, { variant: "tonal", controlSize: controlSize, "aria-label": t('lab.stepper.more'), disabled: max !== undefined && value >= max, onClick: () => onValueChange(value + 1), children: _jsx(F7Plus, {}) })] }));
}
//# sourceMappingURL=quantity-stepper.js.map
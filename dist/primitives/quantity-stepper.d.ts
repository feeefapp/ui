import './quantity-stepper.css';
export type QuantityStepperProps = {
    /** What is counted, for screen readers. */
    label: string;
    /** The count (controlled). */
    value: number;
    /** Called with the next count. */
    onValueChange: (value: number) => void;
    /** Called by the bin shown instead of the minus at `min`. */
    onRemove?: () => void;
    /** Makes the number a button, usually to type it. */
    onValueClick?: () => void;
    /** The smallest count. Default 1. */
    min?: number;
    /** The largest count. */
    max?: number;
    /** Height of the buttons. Default `small`. */
    controlSize?: 'small' | 'regular' | 'large';
    className?: string;
};
/**
 * How many of something, one tap at a time: − 2 +. At `min` the minus becomes a bin when `onRemove`
 * is given. For typing or dragging a number use `NumberField`. The twin of the Flutter
 * `QuantityStepper`.
 */
export declare function QuantityStepper({ label, value, onValueChange, onRemove, onValueClick, min, max, controlSize, className, }: QuantityStepperProps): import("react").JSX.Element;
//# sourceMappingURL=quantity-stepper.d.ts.map
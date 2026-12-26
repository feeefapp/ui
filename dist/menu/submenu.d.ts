import * as React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
/** How long a mouse rests on a submenu's row before it opens, in ms (`submenuRest` in Flutter). */
export declare const SUBMENU_REST = 250;
export type SubmenuProps = React.ComponentProps<typeof DropdownMenu.Sub>;
/**
 * Radix `DropdownMenu.Sub` that waits for intent: a click, the arrow key, or a mouse that comes to
 * rest on the row. Radix opens it 100 ms after the pointer enters, so a mouse only passing over the
 * row on its way down got the submenu in its face. Use it with `SubmenuTrigger`; the rest
 * (`Portal`, `SubContent`) stays Radix's.
 */
export declare function Submenu({ open: controlled, defaultOpen, onOpenChange, children }: SubmenuProps): React.JSX.Element;
export type SubmenuTriggerProps = React.ComponentPropsWithoutRef<typeof DropdownMenu.SubTrigger>;
/** The row that opens a `Submenu`: Radix `DropdownMenu.SubTrigger` with its props. */
export declare const SubmenuTrigger: React.ForwardRefExoticComponent<Omit<DropdownMenu.DropdownMenuSubTriggerProps & React.RefAttributes<HTMLDivElement>, "ref"> & React.RefAttributes<HTMLDivElement>>;
//# sourceMappingURL=submenu.d.ts.map
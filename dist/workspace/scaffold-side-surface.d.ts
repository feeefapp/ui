import * as React from 'react';
export declare function SidebarGlass({ drawer }: {
    drawer?: boolean;
}): React.JSX.Element;
/** The compact navigation drawer: a full-height panel from the logical start over a dimmed page. */
export declare function WorkspaceDrawer({ glassSidebar, open, label, returnFocusRef, onClose, children, }: {
    glassSidebar: boolean;
    open: boolean;
    label: string;
    returnFocusRef?: React.RefObject<HTMLElement | null>;
    onClose: () => void;
    children: React.ReactNode;
}): React.JSX.Element | null;
//# sourceMappingURL=scaffold-side-surface.d.ts.map
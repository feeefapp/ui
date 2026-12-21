import * as React from 'react';
import type { ScaffoldSlots } from './scaffold-state.js';
/** Narrower than this (px), a title squeezed by the bar's other groups leaves instead of showing a
 * sliver: its glass flows into the neighbouring bubble. Flutter: `appBarTitleMinWidth`. */
export declare const APP_BAR_TITLE_MIN_WIDTH = 64;
/** Transparent bar for the content panel's `appBar` slot; put controls in ToolbarGroups. At the top of a
 * Sheet or Modal with no title it also takes that presentation's close bubble (`PresentationCloseBubble`). A title
 * squeezed below `APP_BAR_TITLE_MIN_WIDTH` hides until there is room again. */
export declare function ScaffoldAppBar({ leading, children, trailing, className }: ScaffoldSlots): React.JSX.Element;
/** Three-column bar for the `topSide` slot: start, centered brand, end. */
export declare function ScaffoldTopBar({ leading, children, trailing, className }: ScaffoldSlots): React.JSX.Element;
//# sourceMappingURL=scaffold-bars.d.ts.map
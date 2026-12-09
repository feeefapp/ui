/** Menus: the menu's glass shape (a GlassContainer shape growing out of its button), its motion and the app bounds every floating panel respects. */
export { MenuSurface, MENU_COLLISION_PADDING } from './menu-surface'
export type { MenuSurfaceProps } from './menu-surface'
export { MenuSearch, MenuEmpty } from './menu-search'
export type { MenuSearchProps } from './menu-search'
export { FloatingBoundary, FloatingPortalScope, useFloatingBoundary } from './boundary'
export { physicalMenuSide, sidePanelFallback } from './placement'
export type { MenuSide, PlacementRect } from './placement'
export type { FloatingBoundaryProps } from './boundary'
export {
  MENU_MORPH,
  menuAlign,
  menuCloseDuration,
  menuCloseFrame,
  menuOpenFrame,
  menuMorphOrigin,
  menuOpenValue,
  menuCloseValue,
} from './morph-model'
export type { MenuMorphFrame, MenuMorphSetup, MorphRect } from './morph-model'

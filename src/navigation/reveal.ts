type Span = { top: number; bottom: number }

/** How far to scroll so `item` sits inside `view`: 0 when it already does, its start wins when it is taller. */
export function revealDelta(view: Span, item: Span): number {
  if (item.top < view.top) return item.top - view.top
  if (item.bottom > view.bottom) return Math.min(item.bottom - view.bottom, item.top - view.top)
  return 0
}

/**
 * Brings a sidebar row clear of the sidebar's floating header and footer. Scrolls only the sidebar,
 * never the page, and does nothing for a row outside a `ScaffoldSide`.
 */
export function revealInSidebar(row: HTMLElement) {
  const viewport = row.closest('.lab-workspace-side')?.querySelector<HTMLElement>('.lab-scroll-viewport')
  if (!viewport?.contains(row)) return
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(viewport)
  const view = viewport.getBoundingClientRect()
  viewport.scrollTop += revealDelta(
    { top: view.top + (parseFloat(scrollPaddingTop) || 0), bottom: view.bottom - (parseFloat(scrollPaddingBottom) || 0) },
    row.getBoundingClientRect()
  )
}

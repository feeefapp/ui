'use client'

import * as React from 'react'
import { ResizeDivider } from '../containers/resize-divider'
import { createResizeDrag } from '../containers/resize-drag'
import { SidebarGlass } from './scaffold-side-surface'

const WIDTH = '--lab-workspace-end-width'

/**
 * The end-edge panel: the sidebar's glass, with a grip on its start edge. While dragged only the
 * scaffold's width variable changes; React learns the width once, at release.
 */
export function ScaffoldEndSide({
  shell,
  open,
  glass,
  label,
  resizeLabel,
  resizable,
  width,
  min,
  max,
  reset,
  onWidthChange,
  children,
}: {
  shell: React.RefObject<HTMLElement | null>
  open: boolean
  glass: boolean
  label: string
  resizeLabel: string
  resizable: boolean
  width: number
  min: number
  max: number
  reset: number
  onWidthChange: (width: number) => void
  children: React.ReactNode
}) {
  const drag = React.useRef<ReturnType<typeof createResizeDrag> | null>(null)
  const clamp = (value: number) => Math.round(Math.max(min, Math.min(max, value)))
  const finish = (cancelled: boolean) => {
    drag.current?.finish(cancelled)
    drag.current = null
  }
  React.useEffect(() => () => finish(true), [])
  const start = () => {
    finish(true)
    const host = shell.current!
    const paint = (value: number) => host.style.setProperty(WIDTH, `${clamp(value)}px`)
    host.setAttribute('data-end-resizing', '')
    drag.current = createResizeDrag({
      paint,
      restore: () => {
        paint(width)
        host.removeAttribute('data-end-resizing')
      },
      commit: (value) => onWidthChange(clamp(value)),
    })
    return width
  }
  return (
    <div
      className="lab-workspace-end-boundary"
      data-open={open || undefined}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
    >
      {glass && <SidebarGlass />}
      <div className="lab-workspace-end-content" role="complementary" aria-label={label}>
        {children}
      </div>
      <ResizeDivider
        className="lab-workspace-end-divider"
        reverse
        label={resizeLabel}
        value={Math.round(width)}
        min={min}
        max={max}
        reset={reset}
        enabled={resizable && open}
        onChange={(value) => onWidthChange(clamp(value))}
        onDragStart={start}
        onDragMove={(value) => drag.current?.move(value)}
        onDragEnd={({ cancelled }) => finish(cancelled)}
      />
    </div>
  )
}

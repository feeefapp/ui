import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '../utils'
import { GlassLayer } from '../glass/container'
import { SurfaceGlass } from '../glass/surface-glass'
import { useFloatingBoundary } from '../menu/boundary'
import { useKeepInView } from '../menu/keep-in-view'
import './popover-surface.css'

export type PopoverSurfaceProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Decorate the actual Radix/content host without adding a positioning wrapper. */
  asChild?: boolean
}

/**
 * The shared material for popovers (pickers, editors, settings panels, the model ladder): one glass
 * shape in the thick menu material (`SurfaceGlass`), veiled enough to carry text over anything, drawn
 * behind the content. With `asChild` it also fades in and out in place and stays on the visible screen,
 * above the on-screen keyboard (`--lab-float-height` is the room it has); the owner (usually Radix)
 * keeps positioning and interaction. Menus (a trigger that opens a list of choices) use `MenuSurface`.
 */
export const PopoverSurface = React.forwardRef<HTMLDivElement, PopoverSurfaceProps>(
  ({ asChild = false, className, children, ...props }, ref) => {
    const boundary = useFloatingBoundary()
    const [element, setElement] = React.useState<HTMLElement | null>(null)
    const setNode = React.useCallback(
      (node: HTMLDivElement | null) => {
        setElement(node)
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      },
      [ref]
    )
    const child = asChild
      ? (React.Children.only(children) as React.ReactElement<{
          children?: React.ReactNode
          collisionBoundary?: unknown
        }>)
      : null
    const own = child?.props.collisionBoundary
    useKeepInView(element, own instanceof Element ? own : boundary)
    const shared = {
      ...props,
      'ref': setNode,
      'className': cn('lab-popover-surface', asChild && 'lab-float', className),
      'data-lab-corners': true,
    }
    const content = (inner: React.ReactNode) => (
      <>
        <SurfaceGlass />
        <GlassLayer>{inner}</GlassLayer>
      </>
    )
    if (!child) return <div {...shared}>{content(children)}</div>
    return <Slot {...shared}>{React.cloneElement(child, undefined, content(child.props.children))}</Slot>
  }
)
PopoverSurface.displayName = 'PopoverSurface'

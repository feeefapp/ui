/** Renders kit components to HTML in Node: stylesheets load as empty modules. */
import { register } from 'node:module'
import type { ReactNode } from 'react'

const hooks = `export const load = (url, context, next) =>
  url.split('?')[0].endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)`
register(`data:text/javascript,${encodeURIComponent(hooks)}`)

const { renderToStaticMarkup } = await import('react-dom/server')
export const render = (node: ReactNode) => renderToStaticMarkup(node)

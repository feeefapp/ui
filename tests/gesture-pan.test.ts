import { test } from 'node:test'
import assert from 'node:assert/strict'

// A bare window and document: attachPan only listens and toggles a dataset flag.
const win = new EventTarget() as EventTarget & { getSelection?: () => null }
win.getSelection = () => null
Object.assign(globalThis, { Element: class {}, window: win, document: { documentElement: { dataset: {} as Record<string, string> } } })
const { attachPan } = await import('../src/physics/gesture.ts')

/** A pointer event as the browser sends it (Node has no PointerEvent). */
function pointer(type: string, fields: { x: number; y: number; buttons: number; time: number }) {
  const event = new Event(type)
  const values = { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: fields.buttons, clientX: fields.x, clientY: fields.y, timeStamp: fields.time }
  for (const [key, value] of Object.entries(values)) Object.defineProperty(event, key, { value })
  return event
}

test('a mouse that lost its pointerup does not pan on the next hover', () => {
  // A menu trigger inside a swipeable row opens on pointerdown and takes the pointerup; moving the mouse over the
  // menu with no button held then looked like a drag, and the drag's click guard swallowed the menu item's click.
  const row = Object.assign(new EventTarget(), { setPointerCapture() {} }) as unknown as HTMLElement
  let started = 0
  attachPan(row, () => ({ axis: 'x', threshold: 8, onStart: () => started++ }))

  row.dispatchEvent(pointer('pointerdown', { x: 100, y: 10, buttons: 1, time: 0 }))
  win.dispatchEvent(pointer('pointermove', { x: 60, y: 12, buttons: 0, time: 16 }))
  assert.equal(started, 0, 'no button held: not a drag')

  // The session ended, so a real drag afterwards still pans.
  row.dispatchEvent(pointer('pointerdown', { x: 100, y: 10, buttons: 1, time: 100 }))
  win.dispatchEvent(pointer('pointermove', { x: 60, y: 12, buttons: 1, time: 116 }))
  assert.equal(started, 1)
})

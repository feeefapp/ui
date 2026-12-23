import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement, type ReactNode } from 'react'
import { render } from './render.ts'

const { Keypad } = await import('../src/primitives/keypad.tsx')
const { QuantityStepper } = await import('../src/primitives/quantity-stepper.tsx')
const { I18nProvider } = await import('../src/i18n.tsx')

const nothing = () => {}
const show = (locale: string, node: ReactNode) => render(createElement(I18nProvider, { locale, children: node }))
const names = (html: string) => [...html.matchAll(/<button[^>]*>/g)].map(([tag]) => /aria-label="([^"]*)"/.exec(tag)?.[1])

test('the keypad keeps phone order in every language and names its delete key', () => {
  const html = show(
    'ar',
    createElement(Keypad, { onKey: nothing, onDelete: nothing, extraKey: '00' })
  )
  assert.match(html, /dir="ltr"/)
  const keys = [...html.matchAll(/lab-control-label">([^<]+)</g)].map((m) => m[1])
  assert.deepEqual(keys, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'])
  assert.equal(names(html).at(-1), 'حذف')
})

test('without an extra key its place stays empty', () => {
  assert.equal(names(show('en', createElement(Keypad, { onKey: nothing, onDelete: nothing }))).length, 11)
})

const stepper = (props: object) =>
  show('en', createElement(QuantityStepper, { label: 'Caps', value: 1, onValueChange: nothing, ...props }))
const off = (html: string) => [...html.matchAll(/<button[^>]*>/g)].map(([tag]) => / disabled=""/.test(tag))

test('the stepper: off at its limits, a bin at the minimum when it can be removed', () => {
  assert.deepEqual(names(stepper({})), ['One less', 'One more'])
  assert.deepEqual(off(stepper({})), [true, false])
  assert.deepEqual(names(stepper({ onRemove: nothing })), ['Remove', 'One more'])
  assert.deepEqual(off(stepper({ onRemove: nothing })), [false, false])
  assert.deepEqual(off(stepper({ value: 5, max: 5 })), [false, true])
})

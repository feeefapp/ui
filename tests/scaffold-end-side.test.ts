import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const scaffold = readFileSync(join(root, 'src/workspace/scaffold.tsx'), 'utf8')
const css = readFileSync(join(root, 'src/workspace/scaffold.css'), 'utf8')

test('Scaffold declares endSide props matching Flutter', () => {
  for (const key of [
    'endSide?',
    'endSideOpen?',
    'endSideWidth?',
    'defaultEndSideWidth?',
    'onEndSideWidthChange?',
    'minEndSideWidth?',
    'maxEndSideWidth?',
    'endSideResizable?',
    'endSideLabel?',
    'endSideResizeLabel?',
    'extendBodyBehindSidebar?',
  ]) {
    assert.match(scaffold, new RegExp(key.replace('?', '\\?')))
  }
})

test('scaffold CSS reserves end width and reverse divider', () => {
  assert.match(css, /--lab-workspace-end-width/)
  assert.match(css, /\.lab-workspace-end-boundary/)
  assert.match(css, /\.lab-workspace-end-divider/)
  assert.match(css, /data-extend-body/)
})

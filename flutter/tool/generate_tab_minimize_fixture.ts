/**
 * Writes flutter/test/fixtures/tab_minimize.json from the web kit's tab bar minimize model, so the
 * Dart twin is tested against the same numbers (tests/tab-view-minimize.test.ts checks the file is
 * current). Run from ui/: npx tsx flutter/tool/generate_tab_minimize_fixture.ts
 */
import { writeFileSync } from 'node:fs'
import { tabMinimizeFixture } from './tab_minimize_fixture'

writeFileSync(
  new URL('../test/fixtures/tab_minimize.json', import.meta.url),
  `${JSON.stringify(tabMinimizeFixture(), null, 2)}\n`
)

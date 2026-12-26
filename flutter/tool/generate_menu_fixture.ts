/**
 * Writes flutter/test/fixtures/menu.json from the web kit's menu material and placement, so the Dart
 * twin is tested against the same numbers. Run from ui/: npx tsx flutter/tool/generate_menu_fixture.ts
 */
import { writeFileSync } from 'node:fs'
import { menuAlign } from '../../src/menu/placement'
import { GLASS_MENU, glassKindBlur, glassMenuMaterial } from '../../src/glass/material'

const fixture = {
  material: {
    menu: GLASS_MENU,
    light: glassMenuMaterial('light'),
    dark: glassMenuMaterial('dark'),
    blur: [10, 44, 300].map((side) => [side, glassKindBlur('menu', side, 0.5, false)]),
  },
  align: [
    [false, 50, 0, 400, false],
    [true, 30, 0, 400, false],
    [true, 370, 0, 400, false],
    [true, 30, 0, 400, true],
    [true, 370, 0, 400, true],
    [true, 200, 0, 400, false],
  ].map(([toolbar, center, left, right, rtl]) => ({
    toolbar,
    center,
    left,
    right,
    rtl,
    align: menuAlign(toolbar as boolean, center as number, left as number, right as number, rtl as boolean),
  })),
}

writeFileSync(new URL('../test/fixtures/menu.json', import.meta.url), `${JSON.stringify(fixture, null, 1)}\n`)
console.log('wrote flutter/test/fixtures/menu.json')

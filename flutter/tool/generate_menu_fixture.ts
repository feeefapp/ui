/**
 * Writes flutter/test/fixtures/menu.json from the web kit's menu morph model, so the Dart twin is
 * tested against the same numbers. Run from ui/: npx tsx flutter/tool/generate_menu_fixture.ts
 */
import { writeFileSync } from 'node:fs'
import {
  menuAlign,
  menuCloseFrame,
  menuFadeIn,
  menuFadeOut,
  menuMorphOrigin,
  menuOpenFrame,
  morphCarry,
  stepResponse,
  triggerWidthOf,
  type MenuMorphSetup,
} from '../../src/menu/morph-model'
import { GLASS_MENU, glassKindBlur, glassMenuMaterial } from '../../src/glass/material'
import type { Motion } from '../../src/theme-config'

const times = [0, 0.008, 0.02, 0.05, 0.08, 0.1, 0.12, 0.15, 0.183, 0.2, 0.25, 0.28, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.7]
const motions: Motion[] = ['full', 'reduced', 'none']

const setups: Record<string, MenuMorphSetup> = {
  // A round toolbar button at the top right; the menu grows down and to the left.
  toolbar: { trigger: { x: 206, y: 0, width: 44, height: 44 }, resting: { x: 0, y: 0, width: 250, height: 209 }, radius: 32.7 },
  // A wide button in content; a short menu centred below it.
  wide: { trigger: { x: 60, y: 300, width: 120, height: 36 }, resting: { x: 10, y: 300, width: 220, height: 133 }, radius: 26 },
  // A tall menu opening upward from a button at the bottom.
  tall: { trigger: { x: 20, y: 600, width: 36, height: 36 }, resting: { x: 20, y: 40, width: 260, height: 596 }, radius: 30 },
}

const frames = Object.entries(setups).map(([name, setup]) => {
  const glassTrigger = name === 'toolbar'
  const open = times.map((t) => ({ t, frame: menuOpenFrame(setup, t, { glassTrigger }) }))
  const close = times.map((t) => ({ t, frame: menuCloseFrame(setup, t) }))
  // Closed while still opening, then reopened while closing: both turn around from the frame on screen.
  const shown = menuOpenFrame(setup, 0.1, { glassTrigger })
  const closeStart = shown.value
  const widthFrom = triggerWidthOf(shown, setup.trigger)
  const closeCarry = morphCarry(shown, menuCloseFrame(setup, 0, { closeStart, triggerWidthFrom: widthFrom }))
  const reversed = times.map((t) => ({ t, frame: menuCloseFrame(setup, t, { closeStart, triggerWidthFrom: widthFrom, carry: closeCarry }) }))
  const closing = menuCloseFrame(setup, 0.12)
  const openStart = closing.value
  const reopenWidth = triggerWidthOf(closing, setup.trigger)
  const openCarry = morphCarry(closing, menuOpenFrame(setup, 0, { openStart, glassTrigger, triggerWidthFrom: reopenWidth }))
  const reopened = times.map((t) => ({ t, frame: menuOpenFrame(setup, t, { openStart, glassTrigger, triggerWidthFrom: reopenWidth, carry: openCarry }) }))
  return {
    name,
    setup,
    glassTrigger,
    origin: menuMorphOrigin(setup),
    open,
    close,
    reversed: { closeStart, widthFrom, carry: closeCarry, frames: reversed },
    reopened: { openStart, widthFrom: reopenWidth, carry: openCarry, frames: reopened },
  }
})

const fixture = {
  step: [
    [17, 0.76],
    [18, 0.86],
    [20, 1],
    [24, 1.2],
  ].map(([omega, zeta]) => ({ omega, zeta, samples: times.map((t) => [t, stepResponse(t, omega, zeta)]) })),
  frames,
  fade: motions.map((motion) => ({
    motion,
    in: times.map((t) => ({ t, ...menuFadeIn(t, motion) })),
    out: times.map((t) => ({ t, ...menuFadeOut(t, 0.8, motion) })),
  })),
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

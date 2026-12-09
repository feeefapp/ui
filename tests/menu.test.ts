import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  MENU_MORPH,
  menuAlign,
  menuCloseDuration,
  menuCloseFrame,
  menuCloseValue,
  menuFadeIn,
  menuFadeOut,
  menuOpenFrame,
  menuOpenValue,
  morphCarry,
  openContentBlur,
  openContentOpacity,
  recoilPulse,
} from '../src/menu/morph-model.ts'
import { physicalMenuSide, sidePanelFallback } from '../src/menu/placement.ts'

const trigger = { x: 206, y: 0, width: 44, height: 44 }
const resting = { x: 0, y: 0, width: 250, height: 209 }
const setup = { trigger, resting, radius: 32.7 }

test('the open grows the platter out of the trigger core and settles exactly on the menu', () => {
  const first = menuOpenFrame(setup, 0)
  assert.ok(first.platter)
  assert.ok(Math.abs(first.platter.width - 44) < 1e-6 && Math.abs(first.platter.height - 44) < 1e-6)
  // A bubble first: a circle at the trigger's centre.
  assert.ok(Math.abs(first.platter.radius - 22) < 1e-6)
  assert.equal(first.contentOpacity, 0)
  const done = menuOpenFrame(setup, MENU_MORPH.openEnd)
  assert.ok(done.settled && done.platter)
  assert.deepEqual({ ...done.platter, radius: Math.round(done.platter.radius * 10) / 10 }, { ...resting, radius: 32.7 })
  assert.equal(done.contentOpacity, 1)
  assert.equal(done.contentBlur, 0)
})

test('the rows ghost in late and sharp: soft at ~100 ms, crisp by ~190 ms', () => {
  assert.equal(openContentOpacity(0.08), 0)
  assert.ok(openContentOpacity(0.14) > 0.3 && openContentOpacity(0.14) < 0.8)
  assert.equal(openContentOpacity(0.19), 1)
  assert.equal(openContentBlur(0.05), MENU_MORPH.contentBlurMax)
  assert.equal(openContentBlur(0.19), 0)
})

test('a plain trigger fades out as the platter detaches; a glass one hides at once', () => {
  assert.equal(menuOpenFrame(setup, 0).trigger.opacity, 1)
  assert.equal(menuOpenFrame(setup, 0.1).trigger.opacity, 0)
  assert.equal(menuOpenFrame(setup, 0, { glassTrigger: true }).trigger.opacity, 0)
})

test('the close value crosses zero at ~283 ms (the platter lands) and the close settles by 550 ms', () => {
  assert.ok(menuCloseValue(0.28) > 0 && menuCloseValue(0.29) < 0)
  assert.ok(Math.abs(menuOpenValue(0) - 0) < 1e-12 && Math.abs(menuCloseValue(0) - 1) < 1e-12)
  assert.equal(menuCloseFrame(setup, 0.3).platter, null)
  assert.equal(menuCloseFrame(setup, 0.3).trigger.opacity, 1)
  assert.ok(menuCloseFrame(setup, MENU_MORPH.closeEnd).settled)
  assert.equal(menuCloseDuration(), MENU_MORPH.closeEnd)
})

test('closing, the rows blur at once and fade with the platter; the trigger fades in under it', () => {
  const start = menuCloseFrame(setup, 0)
  assert.equal(start.contentOpacity, 1)
  assert.equal(start.contentBlur, 0)
  const early = menuCloseFrame(setup, 0.05)
  assert.ok(early.contentBlur > 3 && early.contentOpacity > 0.5)
  assert.equal(early.trigger.opacity, 0)
  let last = start
  for (let t = 0; t < 0.28; t += 1 / 120) {
    const frame = menuCloseFrame(setup, t)
    assert.ok(frame.platter && frame.platter.width <= last.platter!.width + 1e-6)
    assert.ok(frame.contentOpacity <= last.contentOpacity + 1e-9)
    last = frame
  }
  assert.ok(menuCloseFrame(setup, 0.25).trigger.opacity > 0.5)
})

test('the closing platter rounds into a circle and converges on the trigger', () => {
  const late = menuCloseFrame(setup, 0.26)
  assert.ok(late.platter)
  const p = late.platter
  assert.ok(Math.abs(p.radius - Math.min(p.width, p.height) / 2) < 0.5)
  const cx = p.x + p.width / 2
  assert.ok(Math.abs(cx - (trigger.x + trigger.width / 2)) < 2)
})

test('the trigger recoils away from the menu and comes back (vertical only)', () => {
  const peak = menuCloseFrame(setup, 0.183).trigger
  assert.equal(peak.x, 0)
  assert.ok(peak.y < -10 && peak.y > -MENU_MORPH.maxRecoil)
  assert.ok(peak.scaleY < 1)
  assert.ok(Math.abs(recoilPulse(0.183) - 1) < 0.02)
  const end = menuCloseFrame(setup, MENU_MORPH.closeEnd).trigger
  assert.ok(Math.abs(end.y) < 0.5 && Math.abs(end.scaleY - 1) < 0.002)
})

test('a close mid-open starts from the frame on screen', () => {
  const shown = menuOpenFrame(setup, 0.08)
  const first = menuCloseFrame(setup, 0, { closeStart: shown.value })
  const carry = morphCarry(shown, first)
  assert.ok(carry)
  const turned = menuCloseFrame(setup, 0, { closeStart: shown.value, carry })
  for (const key of ['x', 'y', 'width', 'height'] as const) assert.ok(Math.abs(turned.platter![key] - shown.platter![key]) < 1e-6)
})

test('reduced motion crossfades the rows; motion none shows the end state at once', () => {
  const half = menuFadeIn(MENU_MORPH.fadeIn / 2, 'reduced')
  assert.ok(half.opacity > 0.4 && half.opacity < 0.6)
  assert.equal(menuFadeOut(MENU_MORPH.fadeOut, 1, 'reduced').opacity, 0)
  assert.ok(menuFadeIn(0, 'none').settled && menuFadeIn(0, 'none').opacity === 1)
  assert.equal(menuFadeOut(0, 1, 'none').opacity, 0)
  assert.equal(menuCloseDuration('none'), 0)
  assert.equal(menuCloseDuration('reduced'), MENU_MORPH.fadeOut)
})

test('toolbar menus line up with the near edge, in-content menus centre', () => {
  assert.equal(menuAlign(false, 50, 0, 400), 'center')
  assert.equal(menuAlign(true, 30, 0, 400), 'start')
  assert.equal(menuAlign(true, 370, 0, 400), 'end')
  assert.equal(menuAlign(true, 30, 0, 400, true), 'end')
  assert.equal(menuAlign(true, 370, 0, 400, true), 'start')
})

test('a submenu that fits neither side drops below its row, never squeezed', () => {
  // A 390 px window: a 250 px menu at the top-left, its row 22…252, a 250 px submenu.
  const bounds = { left: 12, top: 12, right: 378, bottom: 832 }
  const row = { left: 22, top: 60, right: 252, bottom: 102 }
  const ltr = sidePanelFallback({ trigger: row, bounds, width: 250, gap: 4, side: 'right', rtl: false })
  assert.ok(ltr)
  // Radix keeps side right: x = row.right + sideOffset lines it up with the row's start edge.
  assert.equal(row.right + ltr.sideOffset, row.left)
  assert.equal(ltr.alignOffset, 42)
  // RTL: the row at the top-right, side left, lined up with the row's right edge.
  const rtlRow = { left: 138, top: 60, right: 368, bottom: 102 }
  const rtl = sidePanelFallback({ trigger: rtlRow, bounds, width: 250, gap: 4, side: 'left', rtl: true })
  assert.ok(rtl)
  const right = rtlRow.left - rtl.sideOffset
  assert.equal(right, rtlRow.right)
  assert.ok(right - 250 >= bounds.left)
  // A wide row at the far side: shifted inside the bounds.
  const wide = sidePanelFallback({
    trigger: { left: 200, top: 60, right: 370, bottom: 102 },
    bounds,
    width: 250,
    gap: 4,
    side: 'right',
    rtl: false,
  })
  assert.ok(wide)
  assert.equal(370 + wide.sideOffset + 250, bounds.right)
  // Room on one side: no fallback (Radix flips if needed).
  assert.equal(
    sidePanelFallback({ trigger: { left: 12, top: 60, right: 100, bottom: 102 }, bounds, width: 250, gap: 4, side: 'right', rtl: false }),
    null
  )
  assert.equal(physicalMenuSide('end', true), 'left')
  assert.equal(physicalMenuSide('start', false), 'left')
  assert.equal(physicalMenuSide('top', true), 'top')
})

test('a select menu grows out of its whole field frame and folds back onto it, edges on edges', () => {
  const field = { x: 20, y: 100, width: 320, height: 48 }
  const menu = { x: 20, y: 100, width: 320, height: 300 }
  const select = { trigger: field, resting: menu, radius: 24, fieldRadius: 12 }
  const first = menuOpenFrame(select, 0)
  assert.ok(first.platter)
  // The frame itself, not a bubble at its centre.
  assert.deepEqual({ ...first.platter }, { ...field, radius: 12 })
  assert.equal(first.trigger.opacity, 1)
  for (let t = 0.016; t < MENU_MORPH.openEnd; t += 0.016) {
    const frame = menuOpenFrame(select, t)
    assert.ok(frame.platter)
    // Grows down from the field's top edge, never narrower than it, no neck drift.
    assert.ok(Math.abs(frame.platter.y - field.y) < 1e-6)
    assert.ok(Math.abs(frame.platter.width - field.width) < 1e-6)
    assert.deepEqual(frame.trigger, { opacity: 0, x: 0, y: 0, scaleX: 1, scaleY: 1 })
  }
  const open = menuOpenFrame(select, MENU_MORPH.openEnd)
  assert.ok(open.settled && open.platter)
  assert.deepEqual({ ...open.platter }, { ...menu, radius: 24 })
  let landed = false
  for (let t = 0; t <= MENU_MORPH.closeEnd; t += 0.008) {
    const frame = menuCloseFrame(select, t)
    // The field neither recoils nor squashes: its hint and outline stay on it.
    assert.deepEqual({ ...frame.trigger, opacity: 0 }, { opacity: 0, x: 0, y: 0, scaleX: 1, scaleY: 1 })
    if (!frame.platter) {
      landed = true
      assert.equal(frame.trigger.opacity, 1)
      continue
    }
    assert.ok(!landed, 'the platter does not come back once it has landed')
    assert.ok(frame.platter.y >= field.y - 1e-6 && frame.platter.height >= field.height - 1e-6)
    assert.ok(Math.abs(frame.platter.width - field.width) < 1e-6)
  }
  assert.ok(landed)
})

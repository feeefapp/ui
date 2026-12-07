#!/usr/bin/env node
/**
 * Holds and drags the kit's tab bar and segmented control on compare/tunnel.html (the light
 * tunnel) in headless Chrome at 3x, as the iOS recordings: frames with their times.
 *   node tunnel_kit.mjs <page url> <out dir> <script>
 * script: rest | hold-tab | drag-tab | hold-seg | drag-seg. Coordinates in pt (CSS px).
 * Writes <out>/<script>/f<ms>.png and times.json.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const puppeteer = require(process.env.PUPPETEER_CORE ?? '/Users/mohamad/Desktop/ideas/feeefapps/feeef.all/helium/node_modules/puppeteer-core')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const [url, out, script = 'rest'] = process.argv.slice(2)
const P = JSON.parse(process.env.POINTS ?? '{}')
const tab = P.tab ?? [64, 818], tab2 = P.tab2 ?? [214, 818], seg = P.seg ?? [101, 197], seg2 = P.seg2 ?? [301, 197]

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, timeout: 180_000, args: ['--force-device-scale-factor=3', '--hide-scrollbars'] })
const page = await browser.newPage()
await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 3, hasTouch: false })
await page.goto(url, { waitUntil: 'networkidle0' })
await page.waitForSelector('html[data-ready]')
await new Promise((r) => setTimeout(r, 600))
const dir = join(out, script)
await mkdir(dir, { recursive: true })
const times = []
const t0 = Date.now()
const shot = async (label) => {
  const t = Date.now() - t0
  const name = `${label}-${String(t).padStart(5, '0')}.png`
  await page.screenshot({ path: join(dir, name) })
  times.push({ t, name })
}
const film = async (label, ms) => { const end = Date.now() + ms; while (Date.now() < end) await shot(label) }
const glide = async (from, to, ms, label) => {
  const steps = Math.max(2, Math.round(ms / 16))
  for (let i = 1; i <= steps; i++) {
    const u = i / steps, e = u * u * (3 - 2 * u)
    await page.mouse.move(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e)
    if (i % 3 === 0) await shot(label)
  }
}
const motion = script.startsWith('motion-')
if (motion) {
  // Only the probe: no screenshots, so the timing is the page's own (60 Hz rAF).
  const [a, b] = script.endsWith('tab') ? [tab, tab2] : [seg, seg2]
  await page.evaluate(() => { window.__track.length = 0 })
  const t = await page.evaluate(() => performance.now())
  const marks = { start: t }
  await new Promise((r) => setTimeout(r, 200))
  await page.mouse.move(...a); await page.mouse.down()
  marks.down = await page.evaluate(() => performance.now())
  await new Promise((r) => setTimeout(r, 700))
  marks.move = await page.evaluate(() => performance.now())
  const steps = 36
  for (let i = 1; i <= steps; i++) { const u = i / steps, e = u * u * (3 - 2 * u); await page.mouse.move(a[0] + (b[0] - a[0]) * e, a[1]); await new Promise((r) => setTimeout(r, 16)) }
  marks.moved = await page.evaluate(() => performance.now())
  await new Promise((r) => setTimeout(r, 500))
  await page.mouse.up()
  marks.up = await page.evaluate(() => performance.now())
  await new Promise((r) => setTimeout(r, 1200))
  const track = await page.evaluate(() => window.__track)
  await writeFile(join(dir, 'track.json'), JSON.stringify({ marks, track }))
  await browser.close()
  process.exit(0)
}
await shot('rest')
if (script !== 'rest') {
  const [a, b] = script.endsWith('tab') ? [tab, tab2] : [seg, seg2]
  await page.mouse.move(...a)
  await page.mouse.down()
  await film('press', 700)
  if (script.startsWith('drag')) { await glide(a, b, 600, 'drag'); await film('hold2', 400) }
  await page.mouse.up()
  await film('release', 800)
}
await writeFile(join(dir, 'times.json'), JSON.stringify(times, null, 1))
await browser.close()
process.exit(0)

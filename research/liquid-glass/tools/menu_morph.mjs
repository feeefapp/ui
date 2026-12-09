#!/usr/bin/env node
/**
 * Films a menu opening and closing in slow motion: headless Chrome with the page clock and every
 * CSS/Web animation slowed `SLOW` times, a still roughly every few ms of morph time, each named
 * with its morph time:
 *   node tools/menu_morph.mjs <out dir> [page url] [trigger selector] [light|dark]
 * Defaults to the docs' version menu (launch config `ui-docs`, port 4180). Tile the stills with
 * ffmpeg or PIL to judge the motion against liquid_glass_widgets (SELECTION-LENS.md's sibling:
 * the menu morph section of CONTROLS-MEASURED.md §8).
 */
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const puppeteer = require(process.env.PUPPETEER_CORE ?? '/Users/mohamad/Desktop/ideas/feeefapps/feeef.all/helium/node_modules/puppeteer-core')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const [out = '.', url = 'http://localhost:4180/components/menu', selector = '.docs-version-trigger', theme = 'light'] = process.argv.slice(2)
const SLOW = Number(process.env.SLOW ?? 30)
await mkdir(out, { recursive: true })
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, timeout: 180_000, args: ['--hide-scrollbars'] })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await browser.newPage()
page.on('pageerror', (error) => console.log('pageerror', error.message))
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }])
await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 })
await page.evaluateOnNewDocument(() => {
  const real = performance.now.bind(performance)
  const clock = { slow: 1, base: 0, virtualBase: 0 }
  window.__morphClock = clock
  performance.now = () => clock.virtualBase + (real() - clock.base) / clock.slow
  window.__setSlow = (slow) => {
    clock.virtualBase = performance.now()
    clock.base = real()
    clock.slow = slow
  }
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) => raf(() => callback(performance.now()))
})
await page.goto(url, { waitUntil: 'networkidle0' })
await wait(2500)
const client = await page.createCDPSession()
await client.send('Animation.enable')
// LABEL=text keeps the matches whose label or text has it, INDEX=n picks the nth match,
// CLIP=WxH sizes the stills, SLOW=n sets the slow-down.
const label = process.env.LABEL ?? ''
const matches = []
for (const element of await page.$$(selector)) {
  const text = await element.evaluate((el) => `${el.getAttribute('aria-label') ?? ''} ${el.textContent ?? ''}`)
  if (text.includes(label)) matches.push(element)
}
const trigger = matches[Number(process.env.INDEX ?? 0)]
await trigger.evaluate((el) => el.scrollIntoView({ block: 'center' }))
await wait(400)
const box = await trigger.boundingBox()
const [cw, ch] = (process.env.CLIP ?? '360x240').split('x').map(Number)
const clip = { x: Math.max(0, Math.min(1280 - cw, box.x + box.width / 2 - cw / 2)), y: Math.max(0, Math.min(800 - ch, box.y - 16)), width: cw, height: ch }
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
await wait(400)

async function film(name, act, seconds) {
  await page.evaluate((slow) => window.__setSlow(slow), SLOW)
  await client.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW })
  const start = await page.evaluate(() => performance.now())
  await act()
  for (;;) {
    const now = await page.evaluate(() => performance.now())
    const ms = Math.round(now - start)
    await page.screenshot({ path: `${out}/${name}-${String(ms).padStart(4, '0')}.png`, clip, captureBeyondViewport: false })
    if (ms > seconds * 1000) break
  }
  await page.evaluate(() => window.__setSlow(1))
  await client.send('Animation.setPlaybackRate', { playbackRate: 1 })
}

await film('open', () => trigger.focus().then(() => page.keyboard.press('Enter')), 0.5)
await wait(600)
await film('close', () => page.keyboard.press('Escape'), 0.62)
await browser.close()

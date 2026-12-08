#!/usr/bin/env node
/**
 * Holds, then drags, the kit's tab bar and segmented control on compare/tunnel.html in headless
 * Chrome at 3x, light and dark, and writes one still of each to <out>:
 *   <theme>-<tab|seg>-<held|drag>.png
 *   node tools/lens_held.mjs <out dir> [page url]
 * Start the page first (launch config `lg-compare`, port 4195). Crop and upscale the rim with
 * PIL (Image.NEAREST) to judge it: the selection lens's rim should flow, never step
 * (SELECTION-LENS.md, "Checking it").
 */
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const puppeteer = require(process.env.PUPPETEER_CORE ?? '/Users/mohamad/Desktop/ideas/feeefapps/feeef.all/helium/node_modules/puppeteer-core')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const [out = '.', url = 'http://localhost:4195/tunnel.html'] = process.argv.slice(2)
await mkdir(out, { recursive: true })
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, timeout: 180_000, args: ['--force-device-scale-factor=3', '--hide-scrollbars'] })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (const theme of ['light', 'dark']) {
  const page = await browser.newPage()
  page.on('pageerror', (error) => console.log('pageerror', error.message))
  await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 3 })
  await page.goto(`${url}?theme=${theme}`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('html[data-ready]')
  await wait(600)
  for (const [name, at, to, clip] of [
    ['tab', [64, 818], [140, 818], { x: 0, y: 760, width: 402, height: 114 }],
    ['seg', [101, 197], [170, 197], { x: 0, y: 160, width: 402, height: 80 }],
  ]) {
    await page.mouse.move(...at)
    await page.mouse.down()
    await wait(900)
    await page.screenshot({ path: `${out}/${theme}-${name}-held.png`, clip })
    for (let i = 1; i <= 12; i++) {
      await page.mouse.move(at[0] + ((to[0] - at[0]) * i) / 12, at[1])
      await wait(16)
    }
    await wait(500)
    await page.screenshot({ path: `${out}/${theme}-${name}-drag.png`, clip })
    await page.mouse.up()
    await wait(900)
  }
  await page.close()
}
await browser.close()

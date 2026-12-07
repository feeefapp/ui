// text_ink.mjs: white labels on black at 3x in Chromium's system font; prints each candidate's ink
// (sum of coverage, px at 3x) and box, to fit iOS's label weight from the light tunnel's frames.
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const puppeteer = require(process.env.PUPPETEER_CORE ?? '/Users/mohamad/Desktop/ideas/feeefapps/feeef.all/helium/node_modules/puppeteer-core')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--force-device-scale-factor=3'] })
const page = await browser.newPage()
await page.setViewport({ width: 400, height: 60, deviceScaleFactor: 3 })
const [text, size, weights, tracks] = [process.argv[2], process.argv[3], process.argv[4].split(','), process.argv[5].split(',')]
for (const w of weights) for (const t of tracks) {
  await page.setContent(`<body style="margin:0;background:#000"><span id=s style="position:absolute;left:10px;top:10px;color:#fff;font:${w} ${size}px -apple-system,system-ui;letter-spacing:${t}px;white-space:pre">${text}</span></body>`)
  const shot = await page.screenshot({ encoding: 'base64', type: 'png' })
  console.log(JSON.stringify({ w, t, png: shot }))
}
await browser.close()

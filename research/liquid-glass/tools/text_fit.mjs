// text_fit.mjs: ink widths of labels in Chromium's system font (SF Pro on macOS) over sizes,
// weights and tracking, to fit iOS's measured label boxes (the light tunnel, LENS-MEASURED.md §7).
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const puppeteer = require(process.env.PUPPETEER_CORE ?? '/Users/mohamad/Desktop/ideas/feeefapps/feeef.all/helium/node_modules/puppeteer-core')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await puppeteer.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage()
const targets = JSON.parse(process.argv[2])
const out = await page.evaluate((targets) => {
  const c = document.createElement('canvas').getContext('2d')
  const rows = []
  for (const t of targets) {
    let best = []
    for (const size of t.sizes) for (const weight of (t.weights ?? [400, 500, 510, 590, 600, 700])) for (let track = -0.5; track <= 0.51; track += 0.05) {
      c.font = `${weight} ${size}px -apple-system, system-ui`
      c.letterSpacing = `${track.toFixed(2)}px`
      const m = c.measureText(t.text)
      const width = m.actualBoundingBoxRight + m.actualBoundingBoxLeft
      const cap = (() => { const k = c.measureText('H'); return k.actualBoundingBoxAscent })()
      best.push({ size, weight, track: +track.toFixed(2), width: +width.toFixed(2), cap: +cap.toFixed(2), err: Math.abs(width - t.width) + Math.abs(cap - t.cap) * 2 })
    }
    best.sort((a, b) => a.err - b.err)
    rows.push({ text: t.text, want: [t.width, t.cap], best: best.slice(0, 6) })
  }
  return rows
}, targets)
console.log(JSON.stringify(out, null, 1))
await browser.close()

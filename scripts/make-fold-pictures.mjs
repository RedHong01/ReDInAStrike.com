// The pictures of the piece in which the OFF SCREEN poster becomes its brochure
// (src/print-fold.js), all in public/assets/print-fold:
//
//   node scripts/make-fold-pictures.mjs            both
//   node scripts/make-fold-pictures.mjs pages      the twelve pages as silver alone
//   node scripts/make-fold-pictures.mjs still      the poster as the first frame shows it
//
// pages: from the film version's pages (assets/booklets/hd/offscreen-film-*.jpg), whose green
// runs from bare film (20) to full silver (198), as print-paper-shaders.js reads them. One
// byte a point goes to the graphics card instead of four. The middle row of the poster (5 to
// 8) is seen closest, and the cover (1) lies there last, where the site's own book takes over; the
// others are a third smaller. Run it after replacing those pages.
// still: from the running site, with a real GPU; it holds the poster's place until the first
// frame. Run it, with the dev server up, after a change to the film's look or its light.
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { graphicsCard } from "./graphics-card.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const what = process.argv[2], base = process.env.BASE || "http://127.0.0.1:5173"
const root = new URL("../public/assets/", import.meta.url), folder = new URL("print-fold/", root)
await mkdir(folder, { recursive: true })
const browser = await playwright.chromium.launch({ args: ["--force-color-profile=srgb", ...graphicsCard] })
const page = await browser.newPage({ viewport: { width: 1440, height: 914 }, deviceScaleFactor: 2 })
// A picture, changed point by point if asked, as WebP.
const webp = (data, type, { width, height, quality, silver }) => page.evaluate(async ([data, type, width, height, quality, silver]) => {
  const picture = new Image(); picture.src = `data:${type};base64,${data}`; await picture.decode()
  let canvas = Object.assign(document.createElement("canvas"), { width: picture.naturalWidth, height: picture.naturalHeight })
  const pen = canvas.getContext("2d"); pen.drawImage(picture, 0, 0)
  if (silver) { const points = pen.getImageData(0, 0, canvas.width, canvas.height), d = points.data; for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = Math.min(255, Math.max(0, (d[i + 1] - 20) / 178 * 255)); pen.putImageData(points, 0, 0) }
  // in steps of one half at most, so that small type goes grey instead of breaking up
  while (canvas.width !== width) {
    const next = Object.assign(document.createElement("canvas"), { width: Math.max(width, Math.ceil(canvas.width / 2)), height: Math.max(height, Math.ceil(canvas.height / 2)) }), to = next.getContext("2d")
    to.imageSmoothingQuality = "high"; to.drawImage(canvas, 0, 0, next.width, next.height); canvas = next
  }
  const blob = await new Promise((done) => canvas.toBlob(done, "image/webp", quality)), bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ""; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}, [data, type, width, height, quality, silver])

if (what !== "still") {
  let total = 0
  for (let n = 1; n <= 12; n++) {
    const name = String(n).padStart(2, "0"), data = (await readFile(new URL(`booklets/hd/offscreen-film-${name}.jpg`, root))).toString("base64"), width = n === 1 || (n >= 5 && n <= 8) ? 1152 : 800
    const made = Buffer.from(await webp(data, "image/jpeg", { width, height: width * 2, quality: 0.8, silver: true }), "base64")
    await writeFile(new URL(`offscreen-silver-${name}.webp`, folder), made); total += made.length
  }
  console.log(`12 pages, ${Math.round(total / 1024)} KB`)
}
if (what !== "pages") {
  await page.goto(`${base}/off-screen`)
  await page.waitForFunction(() => document.querySelector("[data-print-fold]")?.dataset.state === "live", null, { timeout: 30000 })
  // the poster's own place, without the words and the bar over it
  const clip = await page.evaluate(async () => {
    const stage = document.querySelector(".pf-stage"); scrollTo({ top: scrollY + stage.getBoundingClientRect().top - 200, behavior: "instant" }); await new Promise((done) => setTimeout(done, 700))
    const { left, top, width, height } = document.querySelector(".pf-hit").getBoundingClientRect(); return { x: left, y: top, width, height }
  })
  const png = (await page.screenshot({ clip })).toString("base64"), made = Buffer.from(await webp(png, "image/png", { width: 800, height: 1200, quality: 0.82 }), "base64")
  await writeFile(new URL("offscreen-poster.webp", folder), made)
  console.log(`the poster from ${clip.width.toFixed(1)} × ${clip.height.toFixed(1)}, ${Math.round(made.length / 1024)} KB`)
}
await browser.close()

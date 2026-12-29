// The light copies of the booklets' pages that the page map draws
// (src/page-map.js): one picture a page, in two widths, as WebP.
//
//   node scripts/make-page-map-pictures.mjs [pitchfork,hohhot,…]
//
// Run it after replacing pages in public/assets/booklets. A page that is half
// of a spread file (Pitchfork) is cut out here, so every booklet gives the map
// the same thing: whole pages, in reading order. Chromium does the scaling, in
// steps of one half, so small type goes grey instead of breaking up.
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { mapPages, MAP_WIDTHS } from "../src/page-map-data.js"
import { printPublications } from "../src/print-mockup-data.js"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const root = new URL("../public/", import.meta.url)
const only = process.argv[2]?.split(",")
const books = Object.keys(printPublications).filter((id) => !only || only.includes(id))
await mkdir(new URL("assets/booklets/map/", root), { recursive: true })

const browser = await playwright.chromium.launch()
async function make(id) {
  const page = await browser.newPage()
  const total = Object.fromEntries(MAP_WIDTHS.map((width) => [width, 0]))
  for (const { src, crop, small } of mapPages(id)) {
    const data = (await readFile(new URL(src, root))).toString("base64")
    const made = await page.evaluate(async ({ data, crop, widths, aspect }) => {
      const picture = new Image()
      picture.src = `data:image/jpeg;base64,${data}`
      await picture.decode()
      const [from, share] = crop || [0, 1]
      const cut = { x: Math.round(picture.naturalWidth * from), w: Math.round(picture.naturalWidth * share), h: picture.naturalHeight }
      let canvas = Object.assign(document.createElement("canvas"), { width: cut.w, height: cut.h })
      const draw = (target, source, ...from) => { const pen = target.getContext("2d"); pen.imageSmoothingEnabled = true; pen.imageSmoothingQuality = "high"; pen.drawImage(source, ...from, 0, 0, target.width, target.height) }
      draw(canvas, picture, cut.x, 0, cut.w, cut.h)
      const out = []
      for (const width of [...widths].sort((a, b) => b - a)) {
        const height = Math.round(width * aspect)
        while (canvas.width / 2 >= width) {
          const half = Object.assign(document.createElement("canvas"), { width: Math.round(canvas.width / 2), height: Math.round(canvas.height / 2) })
          draw(half, canvas, 0, 0, canvas.width, canvas.height)
          canvas = half
        }
        const last = Object.assign(document.createElement("canvas"), { width, height })
        draw(last, canvas, 0, 0, canvas.width, canvas.height)
        const blob = await new Promise((done) => last.toBlob(done, "image/webp", width > 400 ? 0.8 : 0.82))
        const bytes = new Uint8Array(await blob.arrayBuffer())
        let text = ""
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
        out.push([width, btoa(text)])
      }
      return out
    }, { data, crop, widths: MAP_WIDTHS, aspect: printPublications[id].aspect })
    for (const [width, text] of made) {
      const bytes = Buffer.from(text, "base64")
      total[width] += bytes.length
      await writeFile(new URL(small(width), root), bytes)
    }
  }
  await page.close()
  console.log(`${id}: ${MAP_WIDTHS.map((width) => `${width}px ${Math.round(total[width] / 1024)} KB`).join(", ")}`)
}
await Promise.all(books.map(make))
await browser.close()

// The pictures a print project's drawer opens on: the engine's own first frame
// of each lead, with its shadow, as WebP with alpha, and src/print-stills.js.
//
//   node scripts/capture-print-stills.mjs [base URL] [publication,...] [open|folded]
//
// Run it with the dev server up, on a machine with a real GPU, whenever a
// lead's artwork, stock, light or camera changes. The pictures are boxed round
// the centre of the stage in page widths; .print-lead-still in styles.css lays
// them out from the same numbers.
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { graphicsCard } from "./graphics-card.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const base = process.argv[2] || "http://127.0.0.1:5173/"
const { printPublications } = await import("../src/print-mockup-data.js")
const module = new URL("../src/print-stills.js", import.meta.url)
const { printStills } = await import(module)
const only = process.argv[3] ? process.argv[3].split(",") : null
// The spread each case study opens on (printMockup.start in its case data).
const leads = { pitchfork: 2, specimen: 1, enlargements: 2, offscreen: 1, hohhot: 4 }
const folder = new URL("../public/assets/print-stills/", import.meta.url)
await mkdir(folder, { recursive: true })

// Page widths from the middle of the book to the picture's edges, and how many
// page widths bookCamera fits across the stage. (Sideways, folded, from the
// stage's middle, where the page and its roll are centred together.)
const kinds = {
  open: { window: { width: 1920, height: 1080 }, scale: 2, side: 1.36, above: 0.12, below: 0.36, across: 2.24, quality: 0.9 },
  folded: { window: { width: 430, height: 932 }, scale: 3, side: 0.72, above: 0.22, below: 0.18, across: 1.2, quality: 0.84 },
}
const browser = await playwright.chromium.launch({ args: ["--force-color-profile=srgb", ...graphicsCard] })
const stills = { ...printStills }
for (const [kind, box] of Object.entries(kinds)) {
  if (process.argv[4] && process.argv[4] !== kind) continue
  const page = await browser.newPage({ viewport: box.window, deviceScaleFactor: box.scale })
  await page.goto(base, { waitUntil: "load" })
  await page.waitForSelector("[data-project-card]")
  await page.evaluate(async () => {
    const { mountPrintMockup, printPublications } = await import("/src/print-mockup.js")
    window.__mount = (id, start) => {
      document.body.innerHTML = '<section class="case-print-lead" style="margin:0"><div></div></section>'
      const lead = document.body.firstElementChild
      window.__book = mountPrintMockup(lead.firstElementChild, printPublications[id], { mode: "embed", bleed: lead, start })
    }
    const css = document.createElement("link")
    css.rel = "stylesheet"
    css.href = "/src/print-mockup.css"
    await new Promise((resolve) => { css.onload = resolve; document.head.append(css) })
  })
  for (const [id, start] of Object.entries(leads)) {
    if (only && !only.includes(id)) continue
    await page.evaluate(([id, start]) => window.__mount(id, start), [id, start])
    await page.waitForFunction(() => window.__book.getState().ready && window.__book.getDiagnostics()?.pendingTextures === 0)
    await page.waitForTimeout(400)
    const aspect = printPublications[id].aspect
    const shot = await page.evaluate(async ({ aspect, side, above, below, across, quality }) => {
      const { test } = window.__book
      const stage = test.stage()
      const { width, overscan } = test.canvas()
      const canvas = document.querySelector(".pm-canvas")
      test.renderNow()
      const k = canvas.width / width
      const unit = Math.min(stage.height / (1.1 * aspect + 0.04), stage.width / across) * k
      const x = (overscan.left * stage.width + stage.width / 2) * k - side * unit
      // A folded book lies lower than the stage's middle, how much depends on the
      // stage: the style sheet works it out again from `rise`.
      const y = (overscan.top * stage.height + stage.height / 2) * k + (test.camera().target[1] - aspect / 2 - above) * unit
      const out = document.createElement("canvas")
      out.width = Math.round(2 * side * unit)
      out.height = Math.round((aspect + above + below) * unit)
      out.getContext("2d").drawImage(canvas, -x, -y)
      const blob = await new Promise((resolve) => out.toBlob(resolve, "image/webp", quality))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ""
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
      // Folded: the outline of the paper within the picture (it is no rectangle).
      const fan = test.fan(), paper = fan?.outline.map(([px, py]) => `${(((overscan.left * stage.width + px) * k - x) / out.width * 100).toFixed(1)}% ${(((overscan.top * stage.height + py) * k - y) / out.height * 100).toFixed(1)}%`)
      return { paper: paper ? `polygon(${paper.join(",")})` : null, rise: fan ? Number(fan.rise.toFixed(4)) : null, data: btoa(text), size: [out.width, out.height], folded: window.__book.getState().fold, renderer: window.__book.getState().renderer, label: document.querySelector(".pm-hit").getAttribute("aria-label") }
    }, { aspect, ...box })
    if (shot.renderer !== "webgl" || Boolean(shot.folded) !== (kind === "folded")) throw new Error(`${id} ${kind}: not the picture asked for`)
    const name = `${id}-${kind}.webp`
    const file = Buffer.from(shot.data, "base64")
    await writeFile(new URL(name, folder), file)
    stills[id] = { ...stills[id], start, aspect: Number(aspect.toFixed(5)), ...(kind === "open" ? { alt: shot.label } : {}), [kind]: `assets/print-stills/${name}`, ...(shot.paper ? { paper: shot.paper, rise: shot.rise } : {}) }
    console.log(name, shot.size.join(" × "), `${Math.round(file.length / 1024)} KB`)
  }
  await page.close()
}
await browser.close()

const header = `// Written by scripts/capture-print-stills.mjs. Do not edit by hand.
// The print engine's own first frame of the spread each case study opens on,
// with its shadow (WebP with alpha). It lies in the drawer until the live book
// is ready, so it has to be captured again when an artwork, a stock, the light
// or the camera changes. paper: the outline of the folded book in its picture;
// rise: how much lower than the middle of its stage it lies, in page widths.
`
await writeFile(module, `${header}export const printStills = ${JSON.stringify(stills, null, 2).replace(/"([a-z]+)":/g, "$1:")}\n`)

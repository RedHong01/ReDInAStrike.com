// The shadow each closed booklet throws on the page, as its cover lies on a
// catalogue card (styles.css, .card-shadow): public/assets/booklets/card/<id>-shadow.webp.
// Black with alpha, drawn by the engine that opens the booklet, under the same
// light (src/print-card.js, coverShadow), so a resting cover and the live booklet
// that takes its place have the same one.
//
// And the shade along each one's spine, which lies on that cover (.card-spine): a
// gradient, in src/card-spines.js.
//
//   node scripts/make-card-shadows.mjs [base URL] [publication,...]
//
// Run it with the dev server up after changing a booklet's cover, its paper, its
// number of pages, or the light of the cards. REACH is --reach in styles.css.
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { mkdir, writeFile } from "node:fs/promises"
import { printPublications } from "../src/print-mockup-data.js"
import { cardSpines } from "../src/card-spines.js"
import { graphicsCard } from "./graphics-card.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const base = process.argv[2] || "http://127.0.0.1:5173/"
const only = process.argv[3]?.split(",")
// Of the cover, in pixels: as many as the largest card shows. (The line where a booklet touches the table is
// a pixel or two wide. OFF SCREEN's shadow is soft throughout, and none the worse for it.)
const HEIGHT = 1040, REACH = 0.12
const folder = new URL("../public/assets/booklets/card/", import.meta.url)
await mkdir(folder, { recursive: true })
const browser = await playwright.chromium.launch({ args: ["--force-color-profile=srgb", ...graphicsCard] })
try {
  const page = await browser.newPage()
  await page.goto(base, { waitUntil: "domcontentloaded" })
  for (const id of Object.keys(printPublications).filter((id) => printPublications[id].preview && (!only || only.includes(id)))) {
    const { data, size, spine } = await page.evaluate(async ({ id, HEIGHT, REACH }) => {
      const { coverShadow, coverSpine } = await import("/src/print-card.js")
      const { canvas, size } = await coverShadow(id, HEIGHT, REACH)
      const bytes = new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.8))).arrayBuffer())
      return { data: btoa(String.fromCharCode(...bytes)), size, spine: await coverSpine(id) }
    }, { id, HEIGHT, REACH })
    const file = Buffer.from(data, "base64")
    await writeFile(new URL(`${id}-shadow.webp`, folder), file)
    console.log(`${id}-shadow.webp`.padEnd(32), size.join(" × ").padEnd(12), `${Math.round(file.length / 1024)} KB`.padEnd(8), `spine ${(spine.hair * 100).toFixed(2)} % in, ${spine.shade.split(",").length} stops`)
    cardSpines[id] = spine
  }
  await writeFile(new URL("../src/card-spines.js", import.meta.url), `// Written by scripts/make-card-shadows.mjs, from the engine that opens the booklets.
// How each closed booklet's cover lies in its binding (styles.css, .card-spine). hair: how
// far inside its picture the sheet begins; wide: how far in the shade along the spine goes,
// both in widths of the cover. shade: how dark it is along that strip, a gradient.
export const cardSpines = {
${Object.keys(printPublications).filter((id) => cardSpines[id]).map((id) => `  ${id}: { hair: ${cardSpines[id].hair}, wide: ${cardSpines[id].wide}, shade: "${cardSpines[id].shade}" },\n`).join("")}}
`)
} finally { await browser.close() }

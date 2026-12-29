// The pages a catalogue card's booklet shows (src/print-card.js), at the size a
// card shows them: public/assets/booklets/card/. A card's page is two or three
// hundred pixels wide; the project's own page images are 250 to 500 KB each.
//
//   node scripts/make-card-pages.mjs [base URL] [publication,...]
//
// Run it with the dev server up after changing a booklet's pages or its
// `preview` (src/print-mockup-data.js). It asks print-card.js which pages it needs.
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { mkdir, writeFile } from "node:fs/promises"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const base = process.argv[2] || "http://127.0.0.1:5173/"
const only = process.argv[3]?.split(",")
// Twice what a card shows on a laptop; a very large window loads the full page.
const HEIGHT = 1040, QUALITY = 0.82
const folder = new URL("../public/assets/booklets/card/", import.meta.url)
await mkdir(folder, { recursive: true })
const browser = await playwright.chromium.launch({ args: ["--force-color-profile=srgb", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] })
try {
  const page = await browser.newPage()
  await page.goto(base, { waitUntil: "domcontentloaded" })
  const wanted = await page.evaluate(async (only) => {
    const { previewPages } = await import("/src/print-card.js")
    const { printPublications } = await import("/src/print-mockup-data.js")
    return [...new Map(Object.keys(printPublications).filter((id) => printPublications[id].preview && (!only || only.includes(id))).flatMap((id) => previewPages(id).filter((entry) => entry.hd !== entry.src).map((entry) => [entry.src, entry.hd])))]
  }, only)
  // The cover of a booklet whose paper is the point is a picture of the booklet
  // (preview.cover): its card shows that, and the booklet that opens is the same.
  const covers = await page.evaluate(async (only) => {
    const { coverPicture } = await import("/src/print-card.js")
    const { printPublications } = await import("/src/print-mockup-data.js")
    const out = []
    for (const id of Object.keys(printPublications)) {
      const path = printPublications[id].preview?.cover
      if (!path || (only && !only.includes(id))) continue
      const { canvas, size } = await coverPicture(id, 1304)
      const bytes = new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.92))).arrayBuffer())
      let text = ""
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
      out.push({ path, data: btoa(text), size: [canvas.width, canvas.height], drawn: size })
    }
    return out
  }, only)
  for (const { path, data, size, drawn } of covers) {
    const file = Buffer.from(data, "base64")
    await writeFile(new URL(`../public/${path}`, import.meta.url), file)
    console.log(path.split("/").pop().padEnd(32), size.join(" × ").padEnd(12), `${Math.round(file.length / 1024)} KB (drawn at ${drawn.join(" × ")})`)
  }
  let total = 0
  for (const [small, full] of wanted) {
    const shot = await page.evaluate(async ({ full, HEIGHT, QUALITY }) => {
      const image = new Image()
      image.src = `/${full}`
      await image.decode()
      const scale = Math.min(1, HEIGHT / image.naturalHeight), canvas = document.createElement("canvas")
      canvas.width = Math.round(image.naturalWidth * scale); canvas.height = Math.round(image.naturalHeight * scale)
      const context = canvas.getContext("2d")
      context.imageSmoothingQuality = "high"
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const bytes = new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY))).arrayBuffer())
      let text = ""
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
      return { data: btoa(text), size: [canvas.width, canvas.height] }
    }, { full, HEIGHT, QUALITY })
    const file = Buffer.from(shot.data, "base64"), name = small.split("/").pop()
    await writeFile(new URL(name, folder), file)
    total += file.length
    console.log(name.padEnd(32), shot.size.join(" × ").padEnd(12), `${Math.round(file.length / 1024)} KB`)
  }
  console.log(`${wanted.length} pages, ${Math.round(total / 1024)} KB`)
} finally { await browser.close() }

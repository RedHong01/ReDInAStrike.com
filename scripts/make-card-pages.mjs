// The pages a catalogue card's booklet shows (src/print-card.js), at the size a
// card shows them: public/assets/booklets/card/. A card's page is two or three
// hundred pixels wide; the project's own page images are 250 to 500 KB each.
// (The live booklet takes them too, for the sheets that lie under others while it is taken
// apart: print-loose-model.js, smallPage.)
// And the heads of all the pages in one picture, for the pages that show behind a
// booklet folded back on itself, on a phone: public/assets/booklets/fan/.
//
//   node scripts/make-card-pages.mjs [base URL] [publication,...]
//
// Run it with the dev server up after changing a booklet's pages or its
// `preview` (src/print-mockup-data.js). It asks print-card.js which pages it needs,
// and print-paper-model.js where a head goes (fanStrip).
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { paperStocks, printPublications } from "../src/print-mockup-data.js"
import { wrapperFaces } from "../src/print-paper-model.js"
import { graphicsCard } from "./graphics-card.mjs"
import { headsStamp } from "./page-heads.mjs"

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
await mkdir(new URL("../public/assets/booklets/fan/", import.meta.url), { recursive: true })
const browser = await playwright.chromium.launch({ args: ["--force-color-profile=srgb", ...graphicsCard] })
try {
  const page = await browser.newPage()
  await page.goto(base, { waitUntil: "domcontentloaded" })
  const wanted = await page.evaluate(async (only) => {
    const { previewPages } = await import("/src/print-card.js")
    const { printPublications } = await import("/src/print-mockup-data.js")
    const { smallPage } = await import("/src/print-loose-model.js")
    const ids = Object.keys(printPublications).filter((id) => !only || only.includes(id))
    const onCards = ids.filter((id) => printPublications[id].preview).flatMap((id) => previewPages(id).filter((entry) => entry.hd !== entry.src).map((entry) => [entry.src, entry.hd]))
    // A version with pages of its own (OFF SCREEN on red film) is on no card; the live booklet needs them.
    const ofVersions = ids.flatMap((id) => (printPublications[id].versions || []).flatMap((version) => version.pages || [])).map((page) => [smallPage(page).src, page.src])
    return [...new Map([...onCards, ...ofVersions])]
  }, only)
  // The cover of a booklet whose paper is the point is a picture of the booklet
  // (preview.cover, and preview.back for its other side): its card shows that, and
  // the booklet that opens is the same.
  const covers = await page.evaluate(async (only) => {
    const { coverPicture } = await import("/src/print-card.js")
    const { printPublications } = await import("/src/print-mockup-data.js")
    const out = []
    for (const id of Object.keys(printPublications)) {
      if (only && !only.includes(id)) continue
      for (const side of ["cover", "back"]) {
        const path = printPublications[id].preview?.[side]
        if (!path) continue
        const { canvas, size } = await coverPicture(id, 1304, { back: side === "back" })
        // The front is the card's own picture. The back is only ever a page: a JPEG, like those.
        const bytes = new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve, path.endsWith(".jpg") ? "image/jpeg" : "image/webp", 0.92))).arrayBuffer())
        let text = ""
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
        out.push({ path, data: btoa(text), size: [canvas.width, canvas.height], drawn: size })
      }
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
  // The heads, each with its own edges carried on round it (FAN_STRIP.pad).
  const heads = await page.evaluate(async ({ only, QUALITY }) => {
    const { printPublications, paperStocks } = await import("/src/print-mockup-data.js")
    const { wrapperFaces, fanStrip } = await import("/src/print-paper-model.js")
    const { pageTextureFit } = await import("/src/print-paper-renderer.js")
    const out = []
    for (const [id, book] of Object.entries(printPublications)) {
      if (only && !only.includes(id)) continue
      for (const [at, version] of (book.versions || [null]).entries()) {
        const path = version?.fan ?? book.fan
        if (!path) continue
        const pages = wrapperFaces(version?.pages || book.pages, book.wrapper, book.wrapper && paperStocks[book.wrapper.stock])
        const canvas = document.createElement("canvas"); [canvas.width, canvas.height] = fanStrip(0, pages.length).sheet
        const context = canvas.getContext("2d")
        context.imageSmoothingQuality = "high"
        context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height)
        for (const [index, face] of pages.entries()) {
          if (!face.src) continue
          const image = new Image()
          image.src = `/${face.hd || face.src}`
          await image.decode()
          const { x, y, width, height, pad } = fanStrip(index, pages.length), high = width * book.aspect, [from, share] = face.crop || [0, 1]
          const [fx, fy] = pageTextureFit(image.naturalWidth, image.naturalHeight, face.crop, book.aspect)
          context.save()
          context.beginPath(); context.rect(x, y, width, height); context.clip()
          context.drawImage(image, from * image.naturalWidth, 0, share * image.naturalWidth, image.naturalHeight, x + width * (1 - fx) / 2, y + high * (1 - fy) / 2, width * fx, high * fy)
          context.restore()
          context.imageSmoothingEnabled = false
          context.drawImage(canvas, x, y, 1, height, x - pad, y, pad, height); context.drawImage(canvas, x + width - 1, y, 1, height, x + width, y, pad, height)
          context.drawImage(canvas, x - pad, y, width + pad * 2, 1, x - pad, y - pad, width + pad * 2, pad); context.drawImage(canvas, x - pad, y + height - 1, width + pad * 2, 1, x - pad, y + height, width + pad * 2, pad)
          context.imageSmoothingEnabled = true
        }
        const bytes = new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY))).arrayBuffer())
        let text = ""
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
        out.push({ id, version: at, path, data: btoa(text), size: [canvas.width, canvas.height] })
      }
    }
    return out
  }, { only, QUALITY })
  const made = new URL("../public/assets/booklets/fan/made-from.json", import.meta.url), stamps = JSON.parse(await readFile(made, "utf8").catch(() => "{}"))
  for (const { id, version, path, data, size } of heads) {
    const file = Buffer.from(data, "base64"), book = printPublications[id]
    await writeFile(new URL(`../public/${path}`, import.meta.url), file)
    stamps[path] = await headsStamp(wrapperFaces(book.versions?.[version]?.pages || book.pages, book.wrapper, book.wrapper && paperStocks[book.wrapper.stock]), book.aspect)
    console.log(path.split("/").slice(-2).join("/").padEnd(32), size.join(" × ").padEnd(12), `${Math.round(file.length / 1024)} KB`)
  }
  await writeFile(made, `${JSON.stringify(stamps, null, 2)}\n`)
} finally { await browser.close() }

// Every project has to be recognisable as dots (Red, 2026-12-22): none may
// vanish into the paper, none may close up into one dark field, and what the
// dots show has to be what the picture shows.
//
//   node scripts/audit-dither-legibility.mjs [origin] [--sizes=1440x900,390x844]
//     [--engines=chromium,webkit]
//
// In Safari's engine as well: it makes pictures small in its own way, and what
// could be recognised in Chrome was gone there.
//
// For every card in the state in which another category is chosen: the share of
// the picture that is ink, the contrast that is left between its parts, and how
// well the dots go with the picture, all as seen from a little way off (5 cells
// blurred together).
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const args = process.argv.slice(2)
const origin = args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173"
const sizes = (args.find((arg) => arg.startsWith("--sizes="))?.slice(8) || "1440x900,834x1194,390x844").split(",")
const engines = (args.find((arg) => arg.startsWith("--engines="))?.slice(10) || "chromium,webkit").split(",")
// Between them these two leave no card in colour in both.
const CATEGORIES = ["ongoing", "graphic"]
const LEAST_INK = 0.05
const MOST_INK = 0.69
const LEAST_CONTRAST = 0.3
const LEAST_LIKENESS = 0.7

const failures = []
const check = async (browser, size, category) => {
  const [width, height] = size.split("x").map(Number)
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(`${origin}/#${category}`, { waitUntil: "domcontentloaded" })
  await page.waitForSelector("[data-project-card]")
  await page.waitForTimeout(1200)
  const cards = page.locator("[data-project-card].is-filter-muted")
  const count = await cards.count()
  assert(count > 5, `${size} ${category}: ${count} dotted cards`)
  const found = new Map()
  for (let index = 0; index < count; index += 1) {
    const card = cards.nth(index)
    await card.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }))
    await card.locator('.dither-preview-canvas[data-active="true"]').waitFor({ state: "attached", timeout: 15000 })
    const result = await card.evaluate((element) => {
      const media = element.querySelector(".project-media")
      const canvas = media.querySelector(".dither-preview-canvas")
      const image = media.querySelector("img")
      const { width: cols, height: rows } = canvas
      const name = element.querySelector("h2")?.textContent.trim() || element.getAttribute("href")
      const style = getComputedStyle(image)
      const scale = (style.objectFit === "cover" ? Math.max : Math.min)(cols / image.naturalWidth, rows / image.naturalHeight) *
        (Number.parseFloat(style.getPropertyValue("--image-scale")) || 1)
      const w = image.naturalWidth * scale
      const h = image.naturalHeight * scale
      const draw = document.createElement("canvas")
      draw.width = cols
      draw.height = rows
      const context = draw.getContext("2d", { willReadFrequently: true })
      context.imageSmoothingQuality = "high"
      context.fillStyle = "#f8f7f5"
      context.fillRect(0, 0, cols, rows)
      context.drawImage(image, (cols - w) / 2, (rows - h) / 2, w, h)
      const light = (data, i) => (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255
      const picture = context.getImageData(0, 0, cols, rows).data
      const dots = canvas.getContext("2d").getImageData(0, 0, cols, rows).data
      const left = Math.max(0, Math.round((cols - w) / 2)), right = Math.min(cols, Math.round((cols + w) / 2))
      const top = Math.max(0, Math.round((rows - h) / 2)), bottom = Math.min(rows, Math.round((rows + h) / 2))
      const near = (read) => {
        const values = []
        for (let y = top + 2; y < bottom - 2; y += 2) for (let x = left + 2; x < right - 2; x += 2) {
          let sum = 0
          for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) sum += read(((y + dy) * cols + x + dx) * 4)
          values.push(sum / 25)
        }
        return values
      }
      const ink = near((i) => light(dots, i) < 0.6 ? 1 : 0)
      const dark = near((i) => 1 - light(picture, i))
      // The order of the tones, not their distance: the curve may bend.
      const rank = (values) => {
        const order = values.map((value, i) => [value, i]).sort((a, b) => a[0] - b[0])
        const ranks = new Array(values.length)
        for (let i = 0; i < order.length;) {
          let j = i
          while (j + 1 < order.length && order[j + 1][0] - order[i][0] < 0.004) j += 1
          for (let k = i; k <= j; k += 1) ranks[order[k][1]] = (i + j) / 2
          i = j + 1
        }
        return ranks
      }
      const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
      const a = rank(ink), b = rank(dark), ma = mean(a), mb = mean(b)
      const cross = a.reduce((sum, value, i) => sum + (value - ma) * (b[i] - mb), 0)
      const spread = Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0) * b.reduce((s, v) => s + (v - mb) ** 2, 0))
      const sorted = [...ink].sort((x, y) => x - y)
      const at = (share) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]
      return { name, ink: mean(ink), contrast: at(0.97) - at(0.03), likeness: spread ? cross / spread : 0 }
    })
    found.set(result.name, result)
  }
  await page.close()
  return found
}
for (const engine of engines) {
  const browser = await playwright[engine].launch({ headless: true })
  await Promise.all(sizes.map((size) => judge(browser, engine, size)))
  await browser.close()
}
assert.deepEqual(failures, [], failures.join("\n"))

async function judge(browser, engine, size) {
  const found = new Map()
  for (const part of await Promise.all(CATEGORIES.map((category) => check(browser, size, category)))) for (const [name, result] of part) found.set(name, result)
  for (const { name, ink, contrast, likeness } of found.values()) {
    const faults = [
      ink < LEAST_INK && "it has all but vanished", ink > MOST_INK && "it is one dark field",
      contrast < LEAST_CONTRAST && "its parts cannot be told apart", likeness < LEAST_LIKENESS && "the dots do not show the picture",
    ].filter(Boolean)
    const line = `${engine} ${size} ${name}: ink ${(ink * 100).toFixed(0)}%, contrast ${contrast.toFixed(2)}, likeness ${likeness.toFixed(2)}`
    if (faults.length) failures.push(`${line}: ${faults.join(", ")}`)
    console.log(`${faults.length ? "FAIL" : "PASS"} ${line}`)
  }
  console.log(`---- ${engine} ${size}: ${found.size} projects`)
}

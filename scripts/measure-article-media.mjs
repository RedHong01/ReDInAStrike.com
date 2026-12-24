// The size of every picture and video in the articles, and of the cards' own
// pictures, written to src/media-sizes.js. An article gives each its room
// before it has loaded (reserveMediaRoom in src/main.js), and so does a card
// (pictureRoomAttr); without it everything under a picture jumps down when the
// picture arrives, and a bar opened before that is measured too low.
//
//   node scripts/measure-article-media.mjs [base URL]
//
// Run it with the dev server up after adding or replacing pictures.
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { writeFile } from "node:fs/promises"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const base = process.argv[2] || "http://127.0.0.1:5173/"
const browser = await playwright.chromium.launch()
const first = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } })
await first.goto(base, { waitUntil: "load" })
const hrefs = await first.locator("[data-project-card]").evaluateAll((cards) => cards.map((card) => card.getAttribute("href")))
await first.close()

async function measure(list) {
  const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } })
  await page.goto(base, { waitUntil: "load" })
  const sizes = {}
  for (const href of list) {
    Object.assign(sizes, await page.evaluate(async (href) => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
      const until = async (test) => { for (let i = 0; i < 160 && !test(); i++) await wait(50); if (!test()) throw new Error(`${href}: nothing happened`) }
      const card = [...document.querySelectorAll("[data-project-card]")].find((element) => element.getAttribute("href") === href)
      card.click()
      await until(() => card.dataset.projectPreviewReady === "true")
      await wait(250)
      card.click()
      await until(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled")
      await wait(1500)
      const found = {}
      const media = [card.querySelector(".project-media > img"), ...document.querySelectorAll(".project-detail-drawer :is(img, video)")].filter((item) => item && !item.closest("[data-print-mockup]"))
      await Promise.all(media.map(async (item) => {
        if (item instanceof HTMLImageElement) {
          item.loading = "eager"
          await item.decode().catch(() => {})
        } else if (!item.videoWidth) {
          item.preload = "metadata"
          await Promise.race([new Promise((resolve) => item.addEventListener("loadedmetadata", resolve, { once: true })), wait(8000)])
        }
        const address = item.getAttribute("src") || item.querySelector("source")?.getAttribute("src")
        const width = item.naturalWidth || item.videoWidth
        const height = item.naturalHeight || item.videoHeight
        if (address && width && height) found[new URL(address, document.baseURI).pathname.replace(/^\//, "")] = [width, height]
      }))
      const escape = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
      escape()
      await until(() => !document.querySelector(".project-detail-drawer"))
      escape()
      await until(() => !document.querySelector(".is-project-preview"))
      return found
    }, href))
  }
  await page.close()
  return sizes
}

const lanes = 3
const parts = await Promise.all(Array.from({ length: lanes }, (_, lane) => measure(hrefs.filter((_, index) => index % lanes === lane))))
await browser.close()
const entries = Object.entries(Object.assign({}, ...parts)).sort(([a], [b]) => (a < b ? -1 : 1))
await writeFile(new URL("../src/media-sizes.js", import.meta.url), `// Written by scripts/measure-article-media.mjs. Do not edit by hand.
// Natural sizes of the cards' pictures and of the pictures and videos in the
// articles, by address.
export const mediaSizes = new Map([
${entries.map(([address, [width, height]]) => `  [${JSON.stringify(address)}, [${width}, ${height}]],`).join("\n")}
])
`)
console.log(entries.length, "pictures and videos of", hrefs.length, "projects")

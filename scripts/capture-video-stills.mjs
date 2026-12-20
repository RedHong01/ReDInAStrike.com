// The picture a YouTube player shows before it plays, without the player's
// buttons, as WebP: public/assets/video-stills/<video id>.webp. It stands under
// the player (youtubeEmbed in main.js), so an article opens on the video's
// picture and not on an empty box.
//
//   node scripts/capture-video-stills.mjs [base URL]
//
// Run it with the dev server up, after changing the video's thumbnail on
// YouTube. Only a project's own videos have one ({ still: true } in main.js):
// the pictures of other people's videos are not ours to keep.
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { mkdir, readFile, writeFile } from "node:fs/promises"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const base = process.argv[2] || "http://127.0.0.1:5173/"
const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8")
const ids = [...source.matchAll(/youtubeEmbed\("([\w-]+)"[^)]*\{ still: true \}/g)].map((match) => match[1])
if (!ids.length) throw new Error("No youtubeEmbed(…, { still: true }) in src/main.js")
const folder = new URL("../public/assets/video-stills/", import.meta.url)
await mkdir(folder, { recursive: true })

const browser = await playwright.chromium.launch({ args: ["--force-color-profile=srgb"] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
await page.goto(base, { waitUntil: "load" })
for (const id of ids) {
  await page.evaluate((id) => {
    document.body.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}" style="position:fixed;inset:0;width:1280px;height:720px;border:0;z-index:99999"></iframe>`
  }, id)
  const frame = await (await page.waitForSelector("iframe")).contentFrame()
  await frame.waitForFunction(() => [...document.querySelectorAll("*")].some((element) => getComputedStyle(element).backgroundImage.includes("ytimg") && element.clientWidth > 600), null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  // Only the thumbnail stays, and what holds it.
  const found = await frame.evaluate(() => {
    const picture = [...document.querySelectorAll("*")].find((element) => getComputedStyle(element).backgroundImage.includes("ytimg") && element.clientWidth > 600)
    const address = getComputedStyle(picture).backgroundImage
    const sheet = document.createElement("div")
    sheet.style.cssText = `position:fixed;inset:0;z-index:2147483647;background:${address} center / cover no-repeat`
    document.body.replaceChildren(sheet)
    return address.match(/vi(?:_webp)?\/([\w-]+)\//)?.[1]
  })
  if (found !== id) throw new Error(`${id}: the player shows another video's picture (${found})`)
  await page.waitForTimeout(400)
  const png = (await page.screenshot()).toString("base64")
  const webp = await page.evaluate(async (data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = document.createElement("canvas")
    canvas.width = 1280
    canvas.height = 720
    canvas.getContext("2d").drawImage(image, 0, 0)
    return canvas.toDataURL("image/webp", 0.84).split(",")[1]
  }, png)
  const bytes = Buffer.from(webp, "base64")
  await writeFile(new URL(`${id}.webp`, folder), bytes)
  console.log(`${id}.webp ${Math.round(bytes.length / 1024)} KB`)
}
await browser.close()

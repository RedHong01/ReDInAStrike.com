// The inside pages stay short and plainly set (Red, 23 December 2026).
//
//   node scripts/audit-inner-pages.mjs [origin] [--widths=390,834,1440] [--only=curtain,hohhot] [--words]
//
// The words are read from src/project-pages.js: length, one idea a paragraph,
// no dashes, Simplified Chinese, both languages everywhere. --words stops there.
// Then every page is opened in its drawer: three sizes (each with its Chinese),
// one left edge, Chinese on the middle line and on the baseline of the English
// beside it, no last line of a word or two, whole rows of pictures, every
// picture and every stage there, nothing wider than the window. The served
// Chinese font has to hold every character (scripts/subset-chinese-font.py), and an
// arrow is a letter of a face, never a phone's emoji.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { projectPages } from "../src/project-pages.js"

const args = process.argv.slice(2)
const origin = args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173"
const list = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3).split(",") || fallback
const widths = list("widths", ["390", "834", "1440"]).map(Number)
const only = list("only", null)
const pages = Object.entries(projectPages).filter(([path]) => path !== "/uiux-prototype" && (!only || only.includes(path.slice(1))))

const WORDS = 180 // English words a page; the portfolios measured hold 25 to 370
const PARAGRAPH = 48
const words = (text) => text.split(/\s+/).filter(Boolean).length
const traditional = /[這個們為時會說過後來對開關與還沒讓樣戲遊點東車馬長門間書買賣見聽說話語讀寫畫圖國學實現發電動機錢鐘聲體頭顏應該從無]/

for (const [path, page] of pages) {
  // book.fold: a book that is shown being made first (print-fold.js), its steps and its hint.
  const pairs = [page.intro, page.play, page.lead?.caption, ...(page.book?.fold ? [...page.book.fold.steps, page.book.fold.hint] : []), ...page.sections.flatMap((section) => [section.title, section.text])].filter(Boolean)
  const captions = page.sections.flatMap((section) => (section.media || []).flatMap((block) =>
    [block, ...(block.items || []), ...(block.people || []), ...(block.scenes || [])].flatMap((item) => [item.caption, item.line, item.label, item.note]))).filter(Array.isArray)
  const total = [...pairs, ...captions].reduce((sum, [english]) => sum + words(english), 0)
  assert(total <= WORDS, `${path}: ${total} English words, at most ${WORDS}`)
  assert(words(page.summary) <= 16, `${path}: the bar's line is one short sentence`)
  assert(page.facts.length === 4, `${path}: four facts fill the row`)
  for (const [english, chinese] of [...pairs, ...captions]) {
    assert(english && chinese, `${path}: both languages: ${english || chinese}`)
    assert(words(english) <= PARAGRAPH, `${path}: a paragraph of ${words(english)} words: ${english}`)
    assert(!/[—–]/.test(english) && !/—/.test(chinese), `${path}: no dashes: ${english}`)
    assert(!traditional.test(chinese), `${path}: Traditional Chinese: ${chinese}`)
    assert(!/[\u4e00-\u9fff][,;:?!]/.test(chinese), `${path}: half-width punctuation: ${chinese}`)
  }
}
console.log(`PASS the words of ${pages.length} pages`)
if (args.includes("--words")) process.exit(0)

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const browser = await playwright.chromium.launch()
const failures = []
// A character the font lacks is drawn by whatever stands behind it: two
// different faces behind it, two different pictures.
{
  const page = await browser.newPage()
  await page.goto(origin, { waitUntil: "domcontentloaded" })
  const characters = [...new Set(JSON.stringify(pages).match(/[\u2e80-\uffef]/g))]
  for (const file of ["NotoSerifSC-Regular-Subset", "NotoSerifSC-SemiBold-Subset"]) {
    const missing = await page.evaluate(async ({ characters, file }) => {
      const face = await new FontFace(file, `url(/fonts/${file}.woff2)`).load()
      document.fonts.add(face)
      const canvas = Object.assign(document.createElement("canvas"), { width: 40, height: 40 })
      const pen = canvas.getContext("2d", { willReadFrequently: true })
      const draw = (character, behind) => { pen.clearRect(0, 0, 40, 40); pen.font = `30px "${file}", ${behind}`; pen.fillText(character, 4, 32); return pen.getImageData(0, 0, 40, 40).data.join() }
      return characters.filter((character) => draw(character, "'PingFang SC', sans-serif") !== draw(character, "'Songti SC', serif"))
    }, { characters, file })
    if (missing.length) failures.push(`${file} lacks ${missing.length} of ${characters.length} characters, run scripts/subset-chinese-font.py: ${missing.join("")}`)
  }
  await page.close()
}
// ↗ (Red, 30 December 2026: 「确保在任何断点下这个不应该出现这个 emoji 箭头，需要使用 typography 箭头」).
// An iPhone sets its emoji where no face named for the text has one, and so may an Android
// phone. A Mac has always another face for it, so what is asked is who draws it: a font the
// site serves, or San Francisco where a page is set in that.
// And a second time without the files of EB Garamond, on a line that has broken off.
for (const without of [false, true]) {
  const page = await browser.newPage()
  if (without) await page.route(/EBGaramond/, (route) => route.abort())
  await page.goto(origin, { waitUntil: "load" })
  const names = await page.evaluate(() => {
    const sheets = [...document.styleSheets].flatMap((sheet) => { try { return [...sheet.cssRules] } catch { return [] } })
    const systems = [...new Set(sheets.flatMap((rule) => [...(rule.selectorText || "").matchAll(/data-type-system="([\w-]+)"/g)].map((match) => match[1])))]
    const line = (name, inside, style = "") => `<div ${inside}><span data-arrow="${name}" style="${style}">↗</span></div>`
    const holder = document.createElement("div")
    holder.innerHTML = systems.flatMap((name) => ["text", "label"].map((role) => line(`${name}, ${role}`, `class="project-detail-drawer" data-type-system="${name}"`, `font-family: var(--type-system-${role}, var(--type-system-text))`))).join("") +
      ["--serif", "--body-latin-font", "--mono", "--type-subtitle-font"].map((name) => line(name, "", `font-family: var(${name})`)).join("")
    document.body.append(holder)
    return [...holder.querySelectorAll("[data-arrow]")].map((element) => element.dataset.arrow)
  })
  await page.evaluate(() => document.fonts.ready)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("DOM.enable")
  await cdp.send("CSS.enable")
  const { root } = await cdp.send("DOM.getDocument", { depth: 0 })
  assert(names.length > 20, "every type system is asked")
  for (const name of names) {
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-arrow="${name}"]` })
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId })
    if (!fonts.length || fonts.some((font) => !font.isCustomFont && !/^\.?SF/.test(font.familyName))) failures.push(`an arrow in "${name}"${without ? ", with EB Garamond missing," : ""} comes from ${fonts.map((font) => font.familyName).join(", ") || "nowhere"}: put "Red Arrows" behind its face (src/project-type-systems.css)`)
  }
  await page.close()
}
async function look(path, width, motion = false) {
  const page = await browser.newPage({ viewport: { width, height: width < 700 ? 844 : 1000 }, reducedMotion: motion ? "no-preference" : "reduce" })
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  // Games, prototypes and films are other audits' business.
  await page.route(/figma\.com|youtube|\/(dad|curtain-play|innovative-game-mechanic-redw)\//, (route) => route.abort())
  try {
    await page.goto(`${origin}${path}/`, { waitUntil: "domcontentloaded" })
    await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled")
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "End" })))
    const sections = projectPages[path].sections.length
    await page.waitForFunction((count) => document.querySelectorAll(".project-article > .pa-section").length > count, sections)
    const found = await page.evaluate(async () => {
      await document.fonts.ready
      const article = document.querySelector(".project-article")
      const pictures = [...article.querySelectorAll("img")]
      pictures.forEach((picture) => { picture.loading = "eager" })
      await Promise.all(pictures.map((picture) => picture.decode().catch(() => {})))
      const text = [...article.querySelectorAll("p, h2, dt, dd, .pa-caption, .pa-symbols span")].filter((element) => element.getClientRects().length && !element.closest("[data-print-mockup], .case-study-prototype"))
      const left = (element) => element.getBoundingClientRect().left
      const range = (element) => { const r = document.createRange(); r.selectNodeContents(element); return r.getBoundingClientRect() }
      const rows = (selector, name) => [...article.querySelectorAll(selector)].map((field) => [...field.children].reduce((sum, item) => sum + Number(item.style.getPropertyValue(name) || 12), 0))
      const baseline = (element) => { const mark = document.createElement("span"); mark.style.cssText = "display:inline-block;width:0;height:0"; element.prepend(mark); const y = mark.getBoundingClientRect().bottom; mark.remove(); return y }
      const halves = [...article.querySelectorAll(".pa-intro, .pa-text")].flatMap((block) => [".pa-lead", "h2", "p:not([class])"].map((name) => ["en", "zh-Hans"].map((lang) => block.querySelector(`:scope > ${name}[lang=${lang}], :scope > [lang=${lang}] > ${name}`))).filter(([one, other]) => one && other))
      // The width of a paragraph's last line, in its own characters.
      const lastLine = (element) => { const lines = document.createRange(); lines.selectNodeContents(element); const boxes = [...lines.getClientRects()].filter((box) => box.width); const foot = Math.max(...boxes.map((box) => box.bottom)); const top = Math.min(...boxes.map((box) => box.top)); const size = Number.parseFloat(getComputedStyle(element).fontSize); return foot - top < size * 1.9 ? 99 : boxes.filter((box) => foot - box.bottom < size / 2).reduce((sum, box) => sum + box.width, 0) / size }
      // A phone sets plates in plain rows: what stands beside each other is of one height.
      const uneven = innerWidth > 700 ? [] : [...article.querySelectorAll(".gdd-plates")].flatMap((field) => { const tops = Map.groupBy([...field.children], (plate) => Math.round(plate.offsetTop)); return [...tops.values()].filter((row) => Math.max(...row.map((plate) => plate.offsetHeight)) - Math.min(...row.map((plate) => plate.offsetHeight)) > 3 || row.reduce((sum, plate) => sum + plate.offsetWidth, 0) < (innerWidth - 36) * 0.9).map((row) => row.map((plate) => plate.querySelector("img").alt).join(" + ")) })
      return {
        uneven,
        level: halves.map(([one, other]) => [Math.abs(baseline(one) - baseline(other)), one.textContent]).filter(([gap]) => gap > 1.5).map(([gap, name]) => `${gap.toFixed(1)}px: ${name.slice(0, 40)}`),
        short: [...article.querySelectorAll("p[lang|=zh], [lang|=zh] > p")].filter((element) => !element.closest(".pa-caption") && lastLine(element) < 4).map((element) => element.textContent.slice(-12)),
        sizes: [...new Set(text.map((element) => Number.parseFloat(getComputedStyle(element).fontSize).toFixed(1)))],
        english: [...new Set([...article.querySelectorAll(".pa-lead[lang=en], .pa-column[lang=en], .pa-facts, .pa-media > .pa-figure:first-child")].map((element) => Math.round(left(element))))],
        chinese: [...new Set([...article.querySelectorAll(".pa-intro > .pa-lead[lang|=zh], .pa-column[lang|=zh]")].map((element) => Math.round(left(element))))],
        rows: [...rows(".pa-media", "--span"), ...rows(".gdd-plates", "--plate-span"), ...[...article.querySelectorAll(".page-map-sheets")].map((map) => (map.children.length % getComputedStyle(map).gridTemplateColumns.split(" ").length ? 1 : 12))],
        flat: [...article.querySelectorAll("[data-print-hang], [data-print-scene], .print-lead-stage, .detail-playable, .case-study-prototype-stage, .pa-frame, video")].filter((stage) => stage.getBoundingClientRect().height < 180).map((stage) => stage.className),
        missing: pictures.filter((picture) => !picture.naturalWidth).map((picture) => picture.getAttribute("src")),
        spills: text.filter((element) => range(element).right > innerWidth + 1).map((element) => element.textContent),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        middle: document.documentElement.clientWidth / 2,
      }
    })
    const at = `${path} at ${width}${motion ? ", with motion" : ""}`
    assert(found.sizes.length <= 6, `${at}: ${found.sizes.length} type sizes (${found.sizes})`)
    assert.equal(found.english.length, 1, `${at}: one left edge (${found.english})`)
    if (width > 700) assert(found.chinese.length === 1 && Math.abs(found.chinese[0] - found.middle) < 16, `${at}: Chinese on the middle line (${found.chinese})`)
    if (width > 700) assert.deepEqual(found.level, [], `${at}: both halves on one baseline (${found.level})`)
    assert.deepEqual(found.short, [], `${at}: no last line of a word or two (${found.short})`)
    assert.deepEqual(found.uneven, [], `${at}: plates side by side are of one height and fill the row (${found.uneven})`)
    assert(found.rows.every((sum) => sum % 12 === 0), `${at}: whole rows of pictures (${found.rows})`)
    assert.deepEqual(found.flat, [], `${at}: every game, film and scene has its height`)
    assert.deepEqual(found.missing, [], `${at}: every picture is there`)
    assert.deepEqual(found.spills, [], `${at}: no words past the edge`)
    assert(found.wide <= 0, `${at}: nothing wider than the window (${found.wide})`)
    assert.deepEqual(errors, [], `${at}: no page errors`)
  } catch (error) {
    failures.push(error.message.split("\n")[0])
  }
  await page.close()
}
const queue = widths.flatMap((width) => pages.map(([path]) => [path, width]))
// With motion such a page has another beginning.
queue.push(...widths.flatMap((width) => pages.filter(([, page]) => page.book?.fold).map(([path]) => [path, width, true])))
await Promise.all(Array.from({ length: 4 }, async () => { for (let job = queue.shift(); job; job = queue.shift()) await look(...job) }))
await browser.close()

// On a phone a very wide picture shows a part, and a tap opens the whole of it.
// Safari makes a click of a tap only where something listens for one.
if (!only || only.includes("to-be-chosen")) {
  const safari = await playwright.webkit.launch()
  const context = await safari.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" })
  const page = await context.newPage()
  try {
    await page.goto(`${origin}/to-be-chosen/`, { waitUntil: "domcontentloaded" })
    await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled")
    await page.waitForTimeout(1200)
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "End" })))
    await page.waitForTimeout(500)
    await page.evaluate(() => document.querySelector(".is-cut-on-phones").scrollIntoView({ block: "center", behavior: "instant" }))
    await page.waitForTimeout(500)
    const cut = await page.locator(".is-cut-on-phones").boundingBox()
    await page.locator(".is-cut-on-phones").tap()
    await page.waitForSelector(".project-lightbox.is-open img", { timeout: 4000 })
    await page.waitForTimeout(900)
    const whole = await page.locator(".project-lightbox.is-open img").boundingBox()
    assert(whole.width / whole.height > 1.5 * (cut.width / cut.height), "the opened picture is whole")
  } catch (error) {
    failures.push(`a tap on a picture in Safari's engine: ${error.message.split("\n")[0]}`)
  }
  await safari.close()
}
failures.forEach((message) => console.log("FAIL", message))
if (failures.length) process.exit(1)
console.log(`PASS ${pages.length} pages at ${widths.join(", ")}`)

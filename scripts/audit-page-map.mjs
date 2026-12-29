// The page map of the booklets (src/page-map.js).
//
//   node scripts/audit-page-map.mjs [origin] [--engine=chromium|webkit] [--only=shape,mouse,keys,phone,still,swipe,plan,wires,line] [--widths=390,1440]
//
// shape: at every width and for every booklet, all pages are there in reading
// order with their light picture, their words and their drawing; the rows are
// whole and end on the margins, a plate is as tall as the map; opened, the
// large sheet and the map stand in one block inside the page's margins, and on
// the way there no two sheets cross. The others: what a mouse, the keys, a
// finger do, and what is left without motion.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { mapBook } from "../src/page-map-data.js"
import { pageWires } from "../src/page-map-wires.js"
import { projectPages } from "../src/project-pages.js"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const args = process.argv.slice(2)
const origin = args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173"
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) || fallback
const engine = option("engine", "chromium")
const only = option("only", "")
const heights = { 390: 844, 834: 1194, 1024: 1366, 1440: 900, 1512: 982, 1920: 1080, 2560: 1300 }
const widths = option("widths", Object.keys(heights).join(",")).split(",").map(Number)
const books = Object.entries(projectPages).flatMap(([path, page]) => page.sections.flatMap((section) => (section.media || []).filter(({ kind }) => kind === "pagemap").map(({ book }) => ({ path, book }))))

// The drawings and the pages are the same pages.
for (const { book } of books) {
  const pages = mapBook(book).sheets.flat()
  assert.equal(pageWires[book].length, pages.length, `${book}: a drawing for every page`)
  assert.deepEqual(pages.map(({ number }) => number), [pages.length, ...pages.slice(1).map((_, i) => i + 1)], `${book}: the cover laid open, then every spread`)
  assert(pages.every(({ alt }) => alt), `${book}: every page says what it is`)
}

const browser = await playwright[engine].launch(engine === "chromium" ? { args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] } : {})
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
async function open(path, { width = 1440, height = heights[width] || 900, touch = width < 700, reduced = false, query = "" } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: reduced ? "reduce" : "no-preference" })
  const page = await context.newPage()
  page.errors = []
  page.on("pageerror", (error) => page.errors.push(error.message))
  await page.goto(`${origin}${path}/${query}`, { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 45000 })
  await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "End" })) })
  await page.waitForFunction((drawn) => document.querySelector("page-map")?.map && (!drawn || document.querySelector(".page-map-wire")), !query.includes("map=line"), { timeout: 30000 })
  await page.evaluate(() => { const map = document.querySelector("page-map"); window.scrollTo({ top: map.getBoundingClientRect().top + scrollY - 200, behavior: "instant" }) })
  await sleep(500)
  return page
}
const state = (page) => page.evaluate(() => {
  const map = document.querySelector("page-map"), { test, current } = map.map
  return {
    state: map.dataset.mapState || "rest", current, busy: test.busy, y: Math.round(scrollY),
    large: map.querySelectorAll(".page-map-stage > .page-map-large").length, strip: test.film ? Math.round(test.film.at() * 100) / 100 : null,
    focus: [...map.querySelectorAll(".page-map-key")].indexOf(document.activeElement), height: Math.round(map.querySelector(".page-map-stage").getBoundingClientRect().height),
    real: [...map.querySelectorAll(".page-map-real")].flatMap((real, i) => (real.style.clipPath ? [] : [i])),
  }
})
const landed = async (page) => { await page.waitForFunction(() => !document.querySelector("page-map").map.test.busy, null, { timeout: 20000 }); await sleep(200) }
const spot = async (page, sheet, side = 0) => { const box = await page.locator(".page-map-sheet").nth(sheet).boundingBox(); return [box.x + box.width * (side ? 0.75 : 0.25), box.y + box.height / 2] }
const article = (page) => page.evaluate(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState)

async function shape(path, book, width) {
  const page = await open(path, { width })
  const at = `${book} at ${width}`
  const found = await page.evaluate(async () => {
    const map = document.querySelector("page-map"), stage = map.querySelector(".page-map-stage"), sheets = [...map.querySelectorAll(".page-map-sheet")], plate = map.querySelector(".page-map-plate")
    const pictures = [...map.querySelectorAll(".page-map-page")]
    pictures.forEach((picture) => { picture.loading = "eager" })
    await Promise.all(pictures.map((picture) => picture.decode().catch(() => {})))
    const box = (element) => { const a = element.getBoundingClientRect(), b = stage.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.width, a.height] }
    const rest = sheets.map(box), wide = stage.clientWidth, across = getComputedStyle(map.querySelector(".page-map-sheets")).gridTemplateColumns.split(" ").length
    const out = {
      pages: pictures.filter((picture) => picture.naturalWidth).length, words: pictures.every((picture) => picture.alt), drawings: map.querySelectorAll(".page-map-half").length,
      whole: sheets.length % across, across,
      order: rest.every((now, i) => !i || now[1] > rest[i - 1][1] + 1 || now[0] > rest[i - 1][0] + 1),
      right: Math.max(...rest.map(([x, , w]) => x + w)) - wide, left: Math.min(...rest.map(([x]) => x), plate ? box(plate)[0] : 0),
      plate: plate && box(plate)[1] + 1 < rest.at(-1)[1] && box(plate)[0] + 1 < rest[0][0] ? box(plate)[3] - (rest.at(-1)[1] + rest.at(-1)[3]) : 0,
    }
    map.map.press(1, 0)
    map.map.test.at(1)
    const { plan, placeAt } = map.map.test, ratio = Number(map.style.getPropertyValue("--map-sheet"))
    out.cross = ""
    for (let step = 0; step <= 60; step++) {
      const now = sheets.map((_, i) => { const { x, y, w } = placeAt(i, step / 60); return [x, y, w, w / ratio] })
      now.forEach((a, i) => now.slice(i + 1).forEach((b, j) => {
        const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])
        if (w > 12 && h > 12) out.cross ||= `sheets ${i} and ${i + j + 1} at ${(step / 60).toFixed(2)}, ${Math.round(w)} × ${Math.round(h)}`
      }))
    }
    const { large, beside, height, map: small } = plan
    out.beside = beside
    out.block = [large.x >= -0.5, large.x + large.w <= wide + 0.5, Math.abs(large.y + large.h - height) < 1, !beside || Math.abs(small.y + small.height - height) < 1.5, !beside || Math.abs(large.x + large.w - wide) < 1]
    out.grows = large.w / (rest[0][2] / (plan.one ? 2 : 1))
    out.spills = document.documentElement.scrollWidth - document.documentElement.clientWidth
    return out
  })
  const count = mapBook(book).sheets.length
  assert.equal(found.pages, count * 2, `${at}: every page has its picture`)
  assert(found.words, `${at}: every page has its words`)
  assert.equal(found.drawings, count * 2, `${at}: every page has its drawing`)
  assert.equal(found.whole, 0, `${at}: whole rows (${count} sheets, ${found.across} across)`)
  assert(found.order, `${at}: reading order`)
  assert(Math.abs(found.right) < 1 && Math.abs(found.left) < 1, `${at}: the rows end on the margins (${found.left}, ${found.right})`)
  assert(Math.abs(found.plate) < 1.5, `${at}: the plate is as tall as the map (${found.plate})`)
  assert.equal(found.cross, "", `${at}: nothing crosses (${found.cross})`)
  assert(found.block.every(Boolean), `${at}: one block (${found.block})`)
  assert(found.grows > 1.6, `${at}: opened, a page is worth opening (${found.grows.toFixed(2)} times as large)`)
  assert(found.spills <= 0, `${at}: nothing wider than the window`)
  assert.deepEqual(page.errors, [], at)
  await page.context().close()
}

const tests = {
  async mouse() {
    const page = await open("/hohhot"), before = await state(page)
    assert.equal(before.state, "rest")
    await page.mouse.click(...await spot(page, 2)); await landed(page)
    let now = await state(page)
    assert.deepEqual([now.state, now.current, now.large, now.real], ["open", 2, 1, [2]], "one sheet out, and only it is real in the map")
    const room = await page.evaluate(() => { const box = document.querySelector(".page-map-large").getBoundingClientRect(); return [box.top, innerHeight - box.bottom] })
    assert(room[0] >= 170 && room[1] >= 0, `the open sheet is on screen (${room})`)
    await page.mouse.move(...await spot(page, 6)); await sleep(700)
    assert.deepEqual((await state(page)).real, [2, 6], "a pointer uncovers a page")
    await page.mouse.click(...await spot(page, 5)); await landed(page); await page.mouse.move(4, 600); await sleep(600); now = await state(page)
    assert.deepEqual([now.current, now.large, now.real], [5, 1, [5]])
    await page.mouse.click(1000, 500); await landed(page); now = await state(page)
    assert.deepEqual([now.state, now.current, now.large, now.height, now.y, now.real.length], ["rest", -1, 0, before.height, before.y, 8], "a press on the large one puts all of it back")
    await page.mouse.click(...await spot(page, 1)); await sleep(200); await page.keyboard.press("Escape"); await sleep(120); await page.mouse.click(...await spot(page, 6)); await landed(page); now = await state(page)
    assert.deepEqual([now.state, now.current, now.large], ["open", 6, 1], "the last choice counts")
    await page.keyboard.press("Escape"); await landed(page)
    assert.deepEqual([(await state(page)).state, await article(page)], ["rest", "settled"], "Escape puts the page back and leaves the article")
    await page.keyboard.press("Escape"); await sleep(1000)
    assert.notEqual(await article(page), "settled", "the next Escape closes the article")
    return page
  },
  async keys() {
    const page = await open("/hohhot")
    await page.evaluate(() => { document.querySelector(".page-map-key").focus({ preventScroll: true }) })
    await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowDown")
    assert.equal((await state(page)).focus, 5, "arrows walk over the map")
    await page.keyboard.press("Enter"); await landed(page); let now = await state(page)
    assert.deepEqual([now.state, now.current, now.focus], ["open", 5, 5])
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight")
    await landed(page); now = await state(page)
    assert.deepEqual([now.current, now.focus, now.large], [7, 7, 1], "arrows go on to the end and stop")
    await page.keyboard.press("Home"); await landed(page); now = await state(page)
    assert.deepEqual([now.current, now.focus], [0, 0])
    return page
  },
  async phone() {
    const page = await open("/hohhot", { width: 390 })
    await page.touchscreen.tap(...await spot(page, 4, 1)); await landed(page); let now = await state(page)
    assert.deepEqual([now.state, now.current, now.strip, now.large], ["open", 4, 9, 0], "one page, in the strip")
    await page.evaluate(() => { document.querySelector(".page-map-film").scrollBy({ left: 372, behavior: "instant" }) }); await sleep(700); now = await state(page)
    assert.deepEqual([now.current, now.strip], [5, 10], "the map follows the strip")
    await page.touchscreen.tap(...await spot(page, 1)); await landed(page); now = await state(page)
    assert.deepEqual([now.current, now.strip], [1, 2])
    await page.touchscreen.tap(200, 700); await landed(page); now = await state(page)
    assert.deepEqual([now.state, now.strip], ["rest", null], "a tap on the page puts it back")
    return page
  },
  async still() {
    const page = await open("/hohhot", { reduced: true })
    await page.mouse.click(...await spot(page, 3)); let now = await state(page)
    assert.deepEqual([now.state, now.current, now.busy], ["open", 3, false], "without motion it is there at once")
    await page.setViewportSize({ width: 834, height: 1194 }); await sleep(900); now = await state(page)
    assert.deepEqual([now.state, now.current, now.strip], ["open", 3, 3], "a turned tablet keeps the open sheet")
    await page.setViewportSize({ width: 1440, height: 900 }); await sleep(900); now = await state(page)
    assert.deepEqual([now.current, now.strip, now.large], [3, null, 1])
    return page
  },
  async swipe() {
    const page = await open("/hohhot", { width: 1194, height: 834, touch: true })
    await page.touchscreen.tap(...await spot(page, 2)); await landed(page)
    assert.deepEqual([(await state(page)).current, (await state(page)).large], [2, 1])
    // Only Chromium takes a drawn-out touch from a script.
    if (engine !== "chromium") return page
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: 500 }] })
    const draw = async (from, to) => { await touch("touchStart", from); for (let i = 1; i <= 12; i++) { await touch("touchMove", from + ((to - from) * i) / 12); await sleep(16) } }
    await draw(1000, 760); assert.equal((await state(page)).large, 2, "a finger brings the next sheet out"); await touch("touchEnd"); await landed(page)
    assert.deepEqual([(await state(page)).current, (await state(page)).large], [3, 1])
    await draw(700, 755); await touch("touchEnd"); await landed(page)
    assert.deepEqual([(await state(page)).current, (await state(page)).large], [3, 1], "a short way lets it go back")
    return page
  },
  async plan() {
    const page = await open("/hohhot", { query: "?map=plan" })
    assert.deepEqual([(await state(page)).current, (await state(page)).real], [0, [0]], "drawn from the start, the cover open")
    await page.mouse.click(...await spot(page, 5)); await landed(page); await page.mouse.move(4, 600); await sleep(600)
    assert.deepEqual([(await state(page)).current, (await state(page)).real], [5, [5]])
    return page
  },
  // Every way of drawing a page, for every booklet, changed in place.
  async wires() {
    for (const { path, book } of books) {
      const page = await open(path, { query: "?try" })
      const halves = mapBook(book).sheets.length * 2
      for (const wire of ["lines", "black", "cut", "dots"]) {
        await page.evaluate((index) => { document.querySelectorAll(".page-map-try > div:first-child button")[index].click() }, ["lines", "black", "cut", "dots"].indexOf(wire))
        await page.waitForSelector(`.page-map-wire.is-${wire}`, { state: "attached", timeout: 20000 })
        const found = await page.evaluate(async () => {
          const map = document.querySelector("page-map"), halves = [...map.querySelectorAll(".page-map-half")], pictures = [...map.querySelectorAll(".page-map-half > img")]
          await Promise.all(pictures.map((picture) => picture.decode().catch(() => {})))
          return { halves: halves.length, pictures: pictures.filter((picture) => picture.naturalWidth).length, numbers: halves.map((half) => half.textContent.trim()).join(" "), kinds: new Set([...map.querySelectorAll(".page-map-wire")].map((wire) => wire.className)).size, drawn: map.querySelectorAll(".page-map-half path").length }
        })
        assert.deepEqual([found.halves, found.kinds, found.pictures], [halves, 1, wire === "cut" || wire === "dots" ? halves : 0], `${book}, ${wire}`)
        if (wire === "lines") assert.equal(found.numbers, mapBook(book).sheets.flat().map(({ number }) => number).join(" "), `${book}: every page has its number`)
        else assert(found.drawn > halves, `${book}, ${wire}: the pages are drawn`)
      }
      assert.deepEqual(page.errors, [], book)
      if (book !== books.at(-1).book) await page.context().close()
      else return page
    }
  },
  async line() {
    const page = await open("/hohhot", { query: "?map=line" })
    const [x, y] = await spot(page, 1), [to] = await spot(page, 6)
    await page.mouse.move(x, y); await page.mouse.down()
    for (let i = 1; i <= 12; i++) await page.mouse.move(x + ((to - x) * i) / 12, y)
    const during = await state(page)
    await page.mouse.up(); await landed(page)
    assert(during.strip > 5 && (await state(page)).current === 6, `the strip follows a hand along the line (${during.strip})`)
    await page.mouse.click(...await spot(page, 2)); await landed(page); await page.keyboard.press("ArrowRight"); await landed(page)
    assert.equal((await state(page)).current, 3)
    return page
  },
}

const wanted = (name) => !only || only.split(",").includes(name)
const queue = [
  ...Object.entries(tests).filter(([name]) => wanted(name)).map(([name, test]) => [name, async () => { const page = await test(); assert.deepEqual(page.errors, []); await page.context().close() }]),
  ...(wanted("shape") ? widths.flatMap((width) => books.map(({ path, book }) => [`${book} at ${width}`, () => shape(path, book, width)])) : []),
]
const failures = []
let done = 0
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    try { await job[1](); done++ } catch (error) { failures.push(`${job[0]}: ${error.message.split("\n").slice(0, 9).join(" ")}`) }
  }
}))
await browser.close()
failures.forEach((message) => console.log("FAIL", engine, message))
if (failures.length) process.exit(1)
console.log(`PASS ${engine}: ${done} checks of the page map`)

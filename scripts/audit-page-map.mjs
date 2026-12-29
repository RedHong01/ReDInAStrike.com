// The page map of the booklets (src/page-map.js).
//
//   node scripts/audit-page-map.mjs [origin] [--engine=chromium|webkit] [--only=shape,arrive,book,turn,mouse,keys,phone,still,swipe,plan,wires,line] [--widths=390,1440]
//
// shape: at every width and for every booklet, all pages are there in reading
// order with their light picture, their words and their drawing; the rows are
// whole and end on the margins, a plate is as tall as the map; opened, the
// large sheet and the map stand in one block inside the page's margins, and on
// the way there no two sheets cross. arrive: the pictures come by themselves.
// book: the live book at the top is turned through, and the strip under it and
// the map always mark what its own counter says. turn: while a leaf goes over,
// both are cut where the leaf's edge is on the screen, in the same frame, and
// wait as long as it does. The others: what a mouse, the keys, a finger do, and
// what is left without motion.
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
const wait = async (page, what, until, given, timeout = 45000) => {
  try { await page.waitForFunction(until, given, { timeout }) } catch { throw new Error(`${page.url()}: not in ${timeout / 1000} s: ${what}`) }
}
async function open(path, { width = 1440, height = heights[width] || 900, touch = width < 700, reduced = false, query = "" } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: reduced ? "reduce" : "no-preference" })
  const page = await context.newPage()
  page.errors = []
  page.on("pageerror", (error) => page.errors.push(error.message))
  await page.goto(`${origin}${path}/${query}`, { waitUntil: "domcontentloaded" })
  await wait(page, `${path} open`, () => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled")
  await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "End" })) })
  await wait(page, `${path}, the map drawn`, (drawn) => document.querySelector("page-map")?.map && (!drawn || document.querySelector("page-map .page-map-wire")), !query.includes("map=line"))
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
const landed = async (page) => { await wait(page, "the motion over", () => !document.querySelector("page-map").map.test.busy); await sleep(200) }
const spot = async (page, sheet, side = 0) => { const box = await page.locator("page-map .page-map-sheet").nth(sheet).boundingBox(); return [box.x + box.width * (side ? 0.75 : 0.25), box.y + box.height / 2] }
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
    // Whichever is opened, the large one goes there without a jump: in a
    // sixtieth of the way never more than a fifteenth of the window.
    out.jump = ""
    for (let i = 0; i < sheets.length; i++) {
      map.rebuild()
      map.map.press(i, 1)
      let was = null
      for (let step = 0; step <= 60; step++) {
        map.map.test.at(step / 60)
        const now = map.querySelector(".page-map-stage > .page-map-large").getBoundingClientRect()
        const far = was ? Math.max(Math.abs(now.left - was.left), Math.abs(now.right - was.right)) : 0
        if (far > innerWidth / 15) out.jump ||= `sheet ${i} at ${(step / 60).toFixed(2)}, ${Math.round(far)} px`
        was = now
      }
    }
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
  assert.equal(found.jump, "", `${at}: the large one never jumps (${found.jump})`)
  assert.deepEqual(page.errors, [], at)
  await page.context().close()
}

/** The pages that are marked under the live book and in the map, and what the book's counter says. */
const marked = (page) => page.evaluate(async () => {
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  const seen = (host) => [...host.querySelectorAll(".page-map-sheet")].flatMap((sheet) => {
    const clip = sheet.querySelector(".page-map-real").style.clipPath, [, right, , left] = clip ? clip.match(/[\d.]+/g).map(Number) : [0, 0, 0, 0]
    return [...sheet.querySelectorAll(".page-map-half")].flatMap((half, i) => (left <= i * 50 + 1 && 100 - right >= i * 50 + 49 ? [half.textContent.trim()] : []))
  })
  const ruled = (host) => {
    const rules = [...host.querySelectorAll(".page-map-here")].map((rule) => rule.getBoundingClientRect())
    return [...host.querySelectorAll(".page-map-half")].flatMap((half) => {
      const box = half.getBoundingClientRect(), over = (rule) => rule.left < box.left + 2 && rule.right > box.right - 2
      const near = (from, to) => rules.some((rule) => over(rule) && rule.top > from - 7 && rule.top < to + 7)
      return near(box.top, box.top) && near(box.bottom, box.bottom) ? [half.textContent.trim()] : []
    })
  }
  const strip = document.querySelector("page-strip"), map = document.querySelector("page-map")
  return { counter: document.querySelector(".pm-counter").textContent, strip: seen(strip).join(" "), rules: ruled(strip).join(" "), map: ruled(map).join(" "), current: map.map.current }
})
const said = (counter, last) => (counter.startsWith("Cover") || counter.startsWith("Wrapper") ? "1" : counter.startsWith("Back") ? `${last}` : counter.match(/\d+(?=.*\/)/g).join(" "))

const tests = {
  async arrive() {
    const page = await open("/hohhot")
    await wait(page, "every page arrived", () => document.querySelectorAll("page-map .is-there").length === 8)
    assert.equal(await page.evaluate(() => [...document.querySelectorAll(".page-map-page")].filter((picture) => picture.naturalWidth).length), 32, "every page of the map and of the strip has come")
    return page
  },
  async book() {
    for (const [path, width, last] of [["/enlargements", 1440, 16], ["/hohhot", 390, 16], ["/hohhot", 1440, 16]]) {
      // A window that shows both: a book nobody sees stands still.
      const page = await open(path, { width, height: 2300, reduced: true })
      const turn = async (by) => { await page.evaluate((by) => { const book = document.querySelector("[data-print-mockup]").printMockup; if (typeof by === "string") book.setView(by); else if (by > 0) book.next(); else book.previous() }, by); await sleep(120) }
      await page.evaluate(() => window.scrollTo({ top: document.querySelector(".case-print-lead").getBoundingClientRect().top + scrollY - 200, behavior: "instant" }))
      await wait(page, `${path}, the live book`, () => document.querySelector("[data-print-mockup] .print-mockup")?.dataset.ready === "true")
      const check = async (where) => {
        const now = await marked(page), pages = said(now.counter, last)
        // The wrapper at the back is still the back cover.
        const right = now.counter.startsWith("Wrapper") && now.strip === `${last}` ? `${last}` : pages
        assert.deepEqual([now.strip, now.rules], [right, right], `${path} at ${width}, ${where}: the strip marks what the book shows (${now.counter})`)
        if (now.current < 0) assert.equal(now.map, right, `${path} at ${width}, ${where}: so does the map (${now.counter})`)
        return now
      }
      await sleep(300); await check("at first")
      for (let i = 0, was = ""; i < 12; i++) { await turn(-1); const { counter } = await check(`back ${i}`); if (counter === was) break; was = counter }
      let steps = 0
      for (let was = ""; steps < 24; steps++) { await turn(1); const { counter } = await check(`on ${steps}`); if (counter === was) break; was = counter }
      assert(steps >= last / 2, `${path} at ${width}: turned through (${steps})`)
      await turn("sheet"); await check("single sheets"); await turn(-1); await check("a sheet back"); await turn("book"); await check("the book again")
      // An open sheet goes along.
      await turn(-1)
      await page.evaluate(() => { document.querySelector("page-map").map.press(1, 1) }); await landed(page)
      assert.equal((await marked(page)).current, 1)
      await turn(-1); await landed(page)
      const now = await check("with a sheet open")
      assert.equal(now.current, await page.evaluate(() => document.querySelector("page-strip").book.parts[0].sheet), `${path} at ${width}: the open sheet is the book's`)
      assert.deepEqual(page.errors, [], path)
      if (path === "/hohhot" && width === 1440) return page
      await page.context().close()
    }
  },
  async turn() {
    const lead = (page, offset = 200) => page.evaluate((offset) => window.scrollTo({ top: document.querySelector(".case-print-lead").getBoundingClientRect().top + scrollY - offset, behavior: "instant" }), offset)
    // The book held still with a leaf `share` of the way over; then where its
    // edge is seen, 1 right to 0 left, and what is uncovered under the book and
    // ruled in both places, as [sheet, from, to].
    const hold = (page, direction, share) => page.evaluate(async ([direction, share]) => {
      const { test, getState } = document.querySelector("[data-print-mockup]").printMockup
      if (direction) test.pose({ direction, theta: share * Math.PI, mode: "held" })
      await new Promise((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = done; port2.postMessage(0) })
      // The upper rule stands `off` over its sheet; the lower one of the row before is nearer.
      const ruled = (host, off) => {
        const sheets = [...host.querySelectorAll(".page-map-sheet")].map((sheet) => sheet.getBoundingClientRect())
        return [...host.querySelectorAll(".page-map-here")].map((rule) => rule.getBoundingClientRect()).flatMap((rule) => {
          const i = sheets.findIndex((box) => Math.abs(box.top - off - rule.top) < 1.6 && rule.left > box.left - 2 && rule.right < box.right + 2)
          return i < 0 ? [] : [[i, (rule.left - sheets[i].left) / sheets[i].width, (rule.right - sheets[i].left) / sheets[i].width]]
        })
      }
      const strip = document.querySelector("page-strip"), { edge, spread } = getState()
      const open = [...strip.querySelectorAll(".page-map-real")].map((real, i) => { const at = real.style.clipPath.match(/[\d.]+/g)?.map(Number); return [i, at ? (at[3] ?? at[1]) / 100 : 0, at ? 1 - at[1] / 100 : 1] })
      return { edge: Math.min(1, Math.max(0, (1 + edge) / 2)), spread, open: open.filter(([, from, to]) => to - from > 0.02), strip: ruled(strip, 4), map: ruled(document.querySelector("page-map"), Math.min(5, document.querySelector("page-map").map.test.plan.map.down / 2)) }
    }, [direction, share])
    const near = (parts, wanted, what) => {
      const sorted = (list) => list.filter(([, from, to]) => to - from > 0.02).sort((a, b) => a[0] - b[0])
      const [a, b] = [sorted(parts), sorted(wanted)]
      assert(a.length === b.length && a.every((part, i) => part[0] === b[i][0] && Math.abs(part[1] - b[i][1]) < 0.02 && Math.abs(part[2] - b[i][2]) < 0.02), `${what}: ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`)
    }
    const ready = (page, path) => wait(page, `${path}, the live book`, () => document.querySelector("[data-print-mockup] .print-mockup")?.dataset.ready === "true")
    for (const [path, width] of [["/enlargements", 1440], ["/hohhot", 390], ["/hohhot", 1440]]) {
      const page = await open(path, { width, height: 2300 }), at = `${path} at ${width}`
      await lead(page); await ready(page, path); await sleep(400)
      if (path === "/enlargements") {
        // The wrapper opens over a cover that stays the cover.
        for (let i = 0; i < 2; i++) { await page.evaluate(() => { document.querySelector("[data-print-mockup]").printMockup.previous() }); await wait(page, "the book closed", (spread) => { const now = document.querySelector("[data-print-mockup]").printMockup.getState(); return !now.turning && now.spread === spread }, 1 - i) }
        await sleep(500)
        for (const share of [0.4, 0.6, 0.9]) { const now = await hold(page, 1, share); for (const parts of [now.open, now.strip, now.map]) near(parts, [[0, 0.5, 1]], `${at}: the wrapper ${share} open`) }
        assert.deepEqual(page.errors, []); await page.context().close()
        continue
      }
      // Folded, as on a phone, only right pages are seen.
      const [first, last] = width < 700 ? [0.5, 1] : [0, 1]
      let seen = 0
      for (const direction of [1, -1]) for (const share of [0.1, 0.4, 0.5, 0.56, 0.62, 0.7, 0.9]) {
        const { edge, spread, ...now } = await hold(page, direction, share), low = direction > 0 ? spread : spread - 1
        if (edge > 0.02 && edge < 0.98) seen++
        for (const [name, parts] of Object.entries(now)) near(parts, [[low, first, Math.min(last, edge)], [low + 1, Math.max(first, edge), last]], `${at}, a leaf ${share} ${direction > 0 ? "on" : "back"}, its edge at ${edge.toFixed(2)}, ${name}`)
      }
      assert(seen >= 6, `${at}: seen with the edge between the sides (${seen})`)
      if (width < 700) { assert.deepEqual(page.errors, []); await page.context().close(); continue }
      // Held in the air it is waited for.
      const held = await hold(page, 1, 0.6); await sleep(900)
      const later = await hold(page, 0); near(later.open, held.open, `${at}: 900 ms later`)
      await page.evaluate(() => { document.querySelector("[data-print-mockup]").printMockup.test.clear() }); await sleep(500)
      const down = await marked(page); assert.equal(down.strip, said(down.counter, 16), "put back")
      // Turned and left at once: the book stands still out of the window, the mark does not.
      await page.setViewportSize({ width: 1440, height: 800 }); await lead(page); await sleep(500)
      await page.evaluate(() => { document.querySelector("[data-print-mockup]").printMockup.next() }); await sleep(330)
      await page.evaluate(() => { window.scrollBy({ top: 1500, behavior: "instant" }) }); await sleep(1300)
      const away = await page.evaluate(() => { const { turning, spread, edge } = document.querySelector("[data-print-mockup]").printMockup.getState(); return { turning, spread, edge, parts: document.querySelector("page-map").book.parts } })
      assert.equal(away.parts.length, 1, `out of sight the mark is on one sheet (${JSON.stringify(away)})`)
      await lead(page); await wait(page, "the leaf down", () => !document.querySelector("[data-print-mockup]").printMockup.getState().turning); await sleep(500)
      const now = await marked(page); assert.equal(now.strip, said(now.counter, 16), "and it is right when the reader is back")
      return page
    }
  },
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
    assert.deepEqual([(await state(page)).current, (await state(page)).real], [4, [4]], "drawn from the start, open where the live book is")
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
        await page.waitForSelector(`page-map .page-map-wire.is-${wire}`, { state: "attached", timeout: 20000 })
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
assert(done, `nothing to check for --only=${only} --widths=${widths}`)
console.log(`PASS ${engine}: ${done} checks of the page map`)

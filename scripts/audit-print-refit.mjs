// A window that becomes narrow folds the live booklet, one that becomes wide opens it
// ("from wide to narrow" in src/print-mockup.js): the pages go round, the book fits
// its new frame, and nothing on the way changes at once.
//
//   npm run audit:print-refit
//   npm run audit:print-refit -- --parts=way,live --engines=webkit
//   BASE=http://127.0.0.1:5173     the one that is always running
//
// Parts: way, live, stroke, text, hand, place, turned, view, calm. They do not depend on
// each other; one browser takes them two at a time.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { graphicsCard } from "./graphics-card.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const flag = (name, fallback) => (process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] || fallback).split(",")
const parts = flag("parts", "way,live,stroke,text,hand,place,turned,view,calm"), engines = flag("engines", "chromium,webkit")
const base = process.env.BASE || "http://127.0.0.1:5173", HIGH = 1000, WIDE = 690, NARROW = 634
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Runs in the page.
const helpers = () => {
  window.__book = () => document.querySelector("[data-print-mockup]")?.printMockup
  window.__now = () => {
    const book = window.__book(), state = book.getState(), stage = document.querySelector(".pm-stage").getBoundingClientRect(), at = (x) => book.test.project([x, 0, 0])[0]
    return {
      t: performance.now(), top: stage.top, high: stage.height, wide: stage.width, spine: at(0), page: at(1) - at(0), fold: state.fold, folded: state.folded, fitted: state.fitted, refitting: state.refitting,
      mode: state.mode, theta: state.theta, spread: state.spread, zoom: state.zoom.s, view: state.view, label: document.querySelector(".pm-counter").textContent, text: window.__line?.getBoundingClientRect().top,
    }
  }
  // Every frame from now on, until it is called; each right after it has been
  // painted, when everybody has had their say.
  window.__film = () => {
    const film = [], after = new MessageChannel(); let on = true
    const look = () => { after.port2.postMessage(0); if (on) requestAnimationFrame(look) }
    after.port1.onmessage = () => { if (on) film.push(window.__now()) }
    requestAnimationFrame(look)
    return () => { on = false; return film }
  }
}
async function open(browser, book, { width = WIDE, height = HIGH, below = 150, ...context } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...context })).newPage()
  page.errors = []
  page.on("pageerror", (error) => page.errors.push(error.message))
  await page.addInitScript(helpers)
  await page.goto(`${base}/${book}/`, { waitUntil: "load" })
  await page.waitForFunction(() => window.__book()?.getState().ready && document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 40000 })
  await sleep(700)
  // The book under the bars, as it is read.
  await page.evaluate((below) => { const { top } = document.querySelector(".pm-stage").getBoundingClientRect(); scrollTo({ top: scrollY + top - below, behavior: "instant" }) }, below)
  await sleep(500)
  // A machine too busy to give it WebGL shows flat pages, and those do not fold.
  assert.equal(await page.evaluate(() => window.__book().getState().renderer), "webgl", "the live book has no WebGL here")
  return page
}
const now = (page) => page.evaluate(() => window.__now())
// (Beside other work a browser may draw four frames a second; the book's clock goes by frames.)
const until = async (page, wanted, what, ms = 25000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(20)) { const state = await now(page); if (wanted(state)) return state } assert.fail(`${what}: ${JSON.stringify(await now(page))}`) }
const settled = (page, what) => until(page, (s) => !s.refitting && !s.mode, what)
// (Safari's engine gives the page its new size a little later: until the book knows.)
const sized = (page, width) => page.waitForFunction((width) => { const state = window.__book().getState(); return innerWidth === width && (state.refitting || state.fold === width <= 640) }, width)
const drag = async (page, from, to, steps = 5) => { for (let i = 1; i <= steps; i++) { await page.setViewportSize({ width: Math.round(from + (to - from) * i / steps), height: HIGH }); await sleep(12) } await sized(page, to) }
const close = async (page) => { assert.deepEqual(page.errors, []); await page.context().close() }
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`)
// The film of a crossing: no frame's height or place may be far from the one before (four or five
// frames late on a busy machine, at the pace of REFIT_SECONDS: at sixty a second a fifth of that).
function smooth(film, what) {
  for (let i = 1; i < film.length; i++) for (const [key, most] of [["high", 85], ["page", 64], ["spine", 64]]) {
    if (film[i].wide === film[i - 1].wide) assert.ok(Math.abs(film[i][key] - film[i - 1][key]) < most, `${what}: ${key} jumps from ${film[i - 1][key].toFixed(1)} to ${film[i][key].toFixed(1)} at ${film[i].fitted.toFixed(2)}`)
  }
}

const audits = {
  // Small steps, drawn: the first and the last are the book at rest, and none in
  // between stands out.
  async way(browser) {
    const out = []
    // (At OFF SCREEN's third spread and Hohhot's, silver and white pages lie on dark
    // ones: there an inside sheet once cut through beside the spine.)
    await Promise.all([["pitchfork", 2], ["hohhot", 3], ["enlargements", 1], ["off-screen", 3]].map(async ([book, spread]) => {
      const page = await open(browser, book, { width: NARROW })
      const rows = await page.evaluate(async (spread) => {
        const book = window.__book(), { test } = book, canvas = document.querySelector("canvas.pm-canvas"), wait = (ms) => new Promise((r) => setTimeout(r, ms))
        const there = async () => { for (let i = 0; i < 150; i++) { test.renderNow(); if (!book.getDiagnostics().pendingTextures && !book.getDiagnostics().detailPending) return; await wait(20) } }
        for (let i = 0; i < 30 && book.getState().spread !== spread; i++) { await there(); book.getState().spread < spread ? book.next() : book.previous(); test.advance(6) }
        test.refit(0.5); await there()
        const flat = document.createElement("canvas"), context = flat.getContext("2d", { willReadFrequently: true })
        flat.width = innerWidth; flat.height = 900
        const draw = (x) => {
          test.refit(x); test.renderNow()
          const { width, height, overscan } = test.canvas(), stage = test.stage()
          context.fillStyle = "#f7f6f4"; context.fillRect(0, 0, flat.width, flat.height)
          context.drawImage(canvas, (innerWidth - stage.width) / 2 - overscan.left * stage.width, 100 - overscan.top * stage.height, width, height)
          const left = (innerWidth - stage.width) / 2
          return { x, high: stage.height, spine: left + test.project([0, 0, 0])[0], right: left + test.project([1, 0, 0])[0], pixels: context.getImageData(0, 0, flat.width, flat.height).data }
        }
        const rows = [], blocks = (a, b) => {
          let sum = 0, worst = 0
          for (let y = 0; y < flat.height; y += 16) for (let x = 0; x < flat.width; x += 16) {
            let s = 0, n = 0
            for (let v = y; v < Math.min(flat.height, y + 16); v += 4) for (let u = x; u < Math.min(flat.width, x + 16); u += 4) { const i = (v * flat.width + u) * 4; s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n += 3 }
            sum += s / n; worst = Math.max(worst, s / n)
          }
          return [sum / Math.ceil(flat.height / 16) / Math.ceil(flat.width / 16), worst]
        }
        let was = null
        for (const x of [0, 0.0004, ...Array.from({ length: 99 }, (_, i) => (i + 1) / 100), 0.9996, 1]) { const is = draw(x), [mean, worst] = was ? blocks(is.pixels, was.pixels) : [0, 0]; rows.push({ x, high: is.high, spine: is.spine, right: is.right, mean, worst }); was = is }
        test.refit()
        return rows
      }, spread)
      const ends = [rows[1], rows.at(-1)], mid = rows.slice(2, -1), what = `${book}, spread ${spread}`
      for (const row of ends) assert.ok(row.worst < 4, `${what}: not the book at rest at ${row.x} (${row.worst.toFixed(1)} levels)`)
      mid.forEach((row, i) => { if (i > 1 && i < mid.length - 2) assert.ok(row.mean < 0.15 || row.mean < 1.6 * Math.max(mid[i - 1].mean, mid[i + 1].mean), `${what}: something changes at once at ${row.x} (${row.mean.toFixed(2)} levels, ${mid[i - 1].mean.toFixed(2)} before)`) })
      rows.forEach((row, i) => {
        assert.ok(row.right < NARROW + 2 && row.spine > -2, `${what}: the page leaves the window at ${row.x} (${row.spine.toFixed(0)} to ${row.right.toFixed(0)})`)
        if (i) assert.ok(row.high >= rows[i - 1].high - 0.6 && row.right - row.spine >= rows[i - 1].right - rows[i - 1].spine - 0.01, `${what}: it goes back on the way at ${row.x}`)
      })
      out.push(`${book} ${Math.max(...ends.map((r) => r.worst)).toFixed(1)}`)
      await close(page)
    }))
    return `at both ends the book at rest, levels off at most: ${out.join(", ")}`
  },
  // Dragged over the breakpoint and back, as fast as it goes.
  async live(browser) {
    const [page, fresh] = await Promise.all([open(browser, "pitchfork"), open(browser, "pitchfork", { width: NARROW })])
    const wide = await now(page)
    await page.evaluate(() => { window.__stop = window.__film() })
    await drag(page, WIDE, NARROW)
    const narrow = await settled(page, "narrow"), there = await page.evaluate(() => window.__stop()), first = await now(fresh)
    smooth(there, "there")
    // (The site's header and the bar take another height for another width, a few
    // pixels, and the book goes with them.)
    for (const frame of there) near(frame.top, there[0].top, 10, "the book's place in the window")
    assert.ok(there.some((f) => f.folded > 0.2 && f.folded < 0.8), "it is seen folding")
    for (const key of ["high", "page", "spine"]) near(narrow[key], first[key], 0.6, `${key}, folded and opened there`)
    assert.equal(narrow.label, first.label)
    await page.evaluate(() => { window.__stop = window.__film() })
    await drag(page, NARROW, WIDE)
    const again = await settled(page, "wide"), back = await page.evaluate(() => window.__stop())
    smooth(back, "back")
    for (const key of ["high", "page", "spine", "label"]) typeof wide[key] === "string" ? assert.equal(again[key], wide[key]) : near(again[key], wide[key], 0.6, `${key}, there and back`)
    await close(page); await close(fresh)
    const seconds = (film) => { const under = film.filter((f) => f.folded > 0 && f.fitted < 1); return ((under.at(-1).t - under[0].t) / 1000).toFixed(2) }
    return `folds in ${seconds(there)} s and opens in ${seconds(back)} s, in one place, as a window that opens there`
  },
  // Another width at one stroke: the page keeps its size and goes from there.
  async stroke(browser) {
    const page = await open(browser, "pitchfork", { width: 1300 }), wide = await now(page)
    await page.evaluate(() => { window.__stop = window.__film() })
    await page.setViewportSize({ width: 560, height: HIGH }); await sized(page, 560)
    const narrow = await settled(page, "narrow"), narrower = (await page.evaluate(() => window.__stop())).filter((f) => f.wide < 700)
    // (Safari's engine is asked now and then between a new size and the page's
    // knowing of it: nothing is painted then.)
    const film = narrower.filter((f) => f.refitting || f.fold)
    if (browser.browserType().name() === "chromium") assert.equal(film.length, narrower.length, "a frame before the book knew of the new width")
    near(film[0].page, wide.page, wide.page * 0.03, "the page at first"); near(film[0].high, wide.high, 4, "the frame at first")
    smooth(film, "at one stroke")
    await close(page)
    return `from ${wide.page.toFixed(0)} px a page to ${narrow.page.toFixed(0)}`
  },
  // The words under a book that is mostly passed stay where they are read; out of
  // the window the book changes at once.
  async text(browser) {
    const out = []
    for (const [name, below, book = "pitchfork"] of [["passed", -190], ["out of the window", -700], ["OFF SCREEN, after its film", -190, "off-screen"]]) {
      const page = await open(browser, book, { below })
      await page.evaluate(() => { window.__line = [...document.querySelectorAll(".project-article p")].find((p) => p.getBoundingClientRect().top > 180); window.__stop = null })
      await sleep(400)
      const was = await now(page)
      await drag(page, WIDE, NARROW)
      // Its lines break elsewhere now: from here on it stands still.
      await sleep(60); await page.evaluate(() => { window.__stop = window.__film() })
      await settled(page, name)
      await sleep(200)
      const film = await page.evaluate(() => window.__stop())
      for (const frame of film) near(frame.text, film.at(-1).text, 1.6, `${name}: the line that is read`)
      if (below < -600) assert.equal(film[0].fitted, 1, "out of the window it changes at once")
      out.push(`${name} ${was.text.toFixed(0)} → ${film.at(-1).text.toFixed(0)}`)
      await close(page)
    }
    return out.join(", ")
  },
  // A page in the hand comes down first; a page asked for on the way turns after it.
  async hand(browser) {
    const page = await open(browser, "pitchfork"), at = await page.evaluate(() => { const { test } = window.__book(), r = document.querySelector(".pm-stage").getBoundingClientRect(), p = test.project([0.95, -0.3, 0]), q = test.project([-0.3, -0.3, 0]); return [r.left + p[0], r.top + p[1], r.left + q[0]] })
    await page.mouse.move(at[0], at[1]); await page.mouse.down(); await page.mouse.move((at[0] + at[2]) / 2, at[1], { steps: 6 })
    const held = await until(page, (s) => s.mode === "held", "a page in the hand")
    await drag(page, WIDE, NARROW); await sleep(250)
    const waits = await now(page)
    assert.equal(waits.mode, "held"); assert.equal(waits.folded, 0); assert.ok(waits.high < held.high + 1 && waits.high > held.high * 0.85, `its frame waits too (${waits.high}, ${held.high} before)`)
    // (On a busy machine the page is a while behind the hand: it is let go once it has followed.)
    await page.mouse.move(at[2] - 60, at[1], { steps: 6 }); await until(page, (s) => s.theta > 1.9, "the page follows the hand"); await page.mouse.up()
    const down = await until(page, (s) => !s.refitting && !s.mode && s.folded === 1, "down and folded")
    assert.equal(down.spread, held.spread + 1)
    await drag(page, NARROW, WIDE); await until(page, (s) => s.fitted < 0.7 && s.refitting, "on the way back")
    await page.evaluate(() => window.__book().next())
    assert.equal((await now(page)).mode, null)
    await until(page, (s) => !s.refitting && !s.mode && s.spread === down.spread + 1, "the page asked for on the way")
    await close(page)
    return "waits for the hand, and turns afterwards what was asked for"
  },
  // There and back before the page has come to rest, with a key of the book's own on
  // the way: it stands where it stood.
  async place(browser) {
    const page = await open(browser, "hohhot", { width: 1000 }), was = await now(page), tops = []
    for (const width of [NARROW, 1000, 560, 1000, 700, NARROW, 1000]) {
      await page.setViewportSize({ width, height: HIGH }); await sleep(140)
      if (width === 560) { await page.evaluate(() => document.querySelector(".pm-hit").focus({ preventScroll: true })); await page.keyboard.press("ArrowRight") }
      tops.push(Math.round((await now(page)).top))
    }
    await settled(page, "at rest"); await sleep(900)
    near((await now(page)).top, was.top, 12, `the book's place after ${tops.join(", ")}`)
    await close(page)
    return `${Math.round(was.top)} px from the window's edge before, ${Math.round(tops.at(-1))} after seven widths in a second`
  },
  // Turned round half way, again and again.
  async turned(browser) {
    const page = await open(browser, "hohhot"), wide = await now(page)
    await page.evaluate(() => { window.__stop = window.__film() })
    await drag(page, WIDE, NARROW, 2); await until(page, (s) => s.folded > 0.35, "half way")
    await drag(page, NARROW, WIDE, 2); await until(page, (s) => s.folded < 0.25 && s.refitting || !s.refitting, "back again")
    await drag(page, WIDE, NARROW, 2); await until(page, (s) => s.fitted > 0.5, "there again")
    await drag(page, NARROW, WIDE, 2)
    const end = await settled(page, "wide"), film = await page.evaluate(() => window.__stop())
    smooth(film, "turned round")
    for (const key of ["high", "page", "spine"]) near(end[key], wide[key], 0.6, key)
    await close(page)
    return `${film.length} frames, none of them a jump`
  },
  // Enlarged it comes back to its size first; a single sheet takes the new frame too.
  async view(browser) {
    const page = await open(browser, "pitchfork")
    await page.evaluate(() => window.__book().test.zoom({ s: 2, x: 0.2, y: 0.1 })); await sleep(150)
    // Pressed beside the enlarged book and let go over it: no click beside the project.
    await page.mouse.move(WIDE - 3, 400); await page.mouse.down(); await page.mouse.move(WIDE / 2, 330, { steps: 4 }); await page.mouse.up(); await sleep(150)
    assert.equal(await page.evaluate(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState), "settled", "a press beside the enlarged book closes the project")
    await drag(page, WIDE, NARROW)
    const folded = await settled(page, "enlarged")
    assert.equal(folded.zoom, 1); assert.equal(folded.folded, 1)
    await page.evaluate(() => window.__book().setView("sheet"))
    const sheet = await now(page)
    await page.evaluate(() => { window.__stop = window.__film() })
    await drag(page, NARROW, WIDE)
    const wide = await settled(page, "a single sheet"), film = await page.evaluate(() => window.__stop())
    smooth(film, "a single sheet")
    assert.equal(wide.view, "sheet"); assert.ok(wide.page < sheet.page - 50)
    await close(page)
    return "enlarged, and as single sheets"
  },
  // Less motion, and a window that is narrow but low: the book lies open there.
  async calm(browser) {
    const page = await open(browser, "pitchfork", { reducedMotion: "reduce" })
    await page.evaluate(() => { window.__stop = window.__film() })
    await page.setViewportSize({ width: NARROW, height: HIGH }); await sleep(250)
    const film = await page.evaluate(() => window.__stop()), end = await now(page)
    assert.ok(film.every((f) => f.folded === 0 || f.folded === 1), "no way between with less motion"); assert.equal(end.folded, 1); assert.ok(end.high > 600)
    await page.setViewportSize({ width: NARROW, height: 560 }); await sleep(250)
    const low = await now(page)
    assert.equal(low.folded, 0); assert.ok(low.high < 380, `a low window's frame (${low.high})`)
    await close(page)
    return "at once with less motion, open in a low window"
  },
}

let failed = 0
await Promise.all(engines.map(async (engine) => {
  const browser = engine === "webkit" ? await playwright.webkit.launch() : await playwright.chromium.launch({ args: graphicsCard }), left = [...parts]
  const work = async () => {
    for (let part = left.shift(); part; part = left.shift()) {
      const started = Date.now()
      try { const said = await audits[part](browser); console.log(`PASS ${engine} ${part}: ${said} (${Math.round((Date.now() - started) / 1000)} s)`) } catch (error) { failed++; console.log(`FAIL ${engine} ${part}: ${String(error.message).slice(0, 700)}`) }
    }
  }
  await Promise.all([work(), work()])
  await browser.close()
}))
process.exitCode = failed ? 1 : 0

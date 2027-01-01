// The booklets on the catalogue's cards (src/print-card.js, print-mockup-entry.js):
// no ground behind the cover, and a booklet that opens in the cover's place while
// a mouse rests on it.
//
//   npm run audit:print-cards
//   npm run audit:print-cards -- --parts=hover,click --engines=webkit
//   BASE=http://127.0.0.1:5173     the one that is always running
//
// Parts: ground, fit, shadow, edges, hover, stays, sizes, end, home, closing, room, bar, mind,
// tone, click, pair, undo, dots, category, quiet. They
// do not depend on each other, so they can run side by side, each in a process of its
// own; that is also the fastest way (with BASE set: without it all of them use the server
// that the first one has started, and lose it as that one ends). `end`, `room` and `mind` open several pages at a time;
// AUDIT_ONE=1: one after the other, for a machine that has other work, and --books=pitchfork,hohhot
// for `end`, which is long then.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { printPublications } from "../src/print-mockup-data.js"
import { graphicsCard } from "./graphics-card.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const flag = (name, fallback) => (process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] || fallback).split(",")
const parts = flag("parts", "ground,fit,shadow,edges,hover,stays,sizes,end,home,closing,room,bar,mind,tone,click,pair,undo,dots,category,quiet"), engines = flag("engines", "chromium,webkit")
const BOOKS = Object.keys(printPublications).filter((id) => printPublications[id].preview)
// Where a booklet lies on its back cover. A wrapper is a leaf of its own at each end.
const lastSpread = (id) => printPublications[id].pages.length / 2 + (printPublications[id].wrapper ? 2 : 0)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const each = async (list, run) => { if (process.env.AUDIT_ONE !== "1") return Promise.all(list.map(run)); const out = []; for (const item of list) out.push(await run(item)); return out }

let base = process.env.BASE, server = null
if (!base) {
  server = spawn(process.execPath, ["server.mjs", ".", "5237"], { stdio: "ignore" })
  base = "http://127.0.0.1:5237"
  for (let i = 0; i < 60; i += 1) { try { if ((await fetch(base)).ok) break } catch { await sleep(100) } }
}

// Runs in the page. A watch on one card, once a frame: who shows the picture.
const helpers = () => {
  window.__card = (id) => document.querySelector(`.project-card[data-booklet="${id}"]`)
  window.__books = null
  // A full address: Safari does not know where a script like this one lies.
  window.__load = async () => (window.__books ||= await import(new URL("/src/print-card.js", location.href).href))
  window.__watch = (id) => {
    const card = window.__card(id), img = card.querySelector(".project-media > img"), log = []
    const box = card.querySelector(".project-media").getBoundingClientRect(), t0 = performance.now()
    let on = true
    const look = () => {
      const book = card.querySelector(".card-book"), state = window.__books.cardTest.state(card), now = card.querySelector(".project-media").getBoundingClientRect()
      log.push({
        at: Math.round(performance.now() - t0),
        picture: getComputedStyle(img).visibility !== "hidden" && Number(getComputedStyle(img).opacity) > 0.99,
        book: book ? Number(book.style.opacity) : 0, spread: state?.spread ?? 0, turning: Boolean(state?.turning), live: Boolean(state),
        moved: Math.max(Math.abs(now.left - box.left), Math.abs(now.top - box.top), Math.abs(now.width - box.width)),
      })
      if (on) requestAnimationFrame(look)
    }
    look()
    return () => { on = false; return log }
  }
  // Every frame, as it has been painted: how far a booklet's canvas lies from its card's frame, whether that frame is ever
  // empty, and whether the booklet sets off for home, is gone, or begins anew. (Asked in requestAnimationFrame it is too
  // early: what follows the size of a card, a ResizeObserver, comes after that. And if the window has got another size
  // since that frame, the page is asked for something that nobody has seen yet: such a look does not count. Firefox, on a
  // busy machine: 159 px beside a card that was right in every frame on the screen.)
  window.__guard = (id) => {
    const card = window.__card(id), media = card.querySelector(".project-media"), img = media.querySelector(":scope > img"), seen = { frames: 0, off: 0, empty: 0, leaves: 0, gone: 0, back: 0 }
    const size = () => `${innerWidth} ${innerHeight}`
    let on = true, made = size(), spread = 0
    const painted = new MessageChannel(), look = () => {
      if (!on) return
      if (made === size()) {
        const book = card.querySelector(":scope > .card-book"), frame = media.getBoundingClientRect(), canvas = book?.getBoundingClientRect(), { visibility, opacity } = getComputedStyle(img), state = window.__books.cardTest.state(card)
        seen.frames += 1
        if (canvas) seen.off = Math.max(seen.off, Math.abs(canvas.left - frame.left), Math.abs(canvas.right - frame.right), canvas.top - frame.top, frame.bottom - canvas.bottom)
        if (Math.max(book ? Number(book.style.opacity) : 0, visibility === "hidden" ? 0 : Number(opacity)) < 0.99) seen.empty += 1
        if (!state) seen.gone += 1
        else { if (state.leaving) seen.leaves += 1; if (state.spread < spread) seen.back += 1; spread = state.spread }
      }
      requestAnimationFrame(() => { made = size(); painted.port2.postMessage(0) })
    }
    painted.port1.onmessage = look
    look()
    return () => { on = false; return seen }
  }
  // Where the open page that is drawn begins and ends, against the frame it is as high as (px). The canvas goes further
  // than that, by how much says nothing of what is on it.
  window.__lies = async (id) => {
    const card = window.__card(id), state = () => window.__books.cardTest.state(card)
    while (state()?.turning) await new Promise(requestAnimationFrame)
    const book = card.querySelector(":scope > .card-book"), frame = card.querySelector(".project-media").getBoundingClientRect()
    if (!book) return null
    const copy = document.createElement("canvas"), box = book.getBoundingClientRect(), k = book.height / box.height, column = Math.round(book.width * 0.64)
    copy.width = book.width; copy.height = book.height
    const paint = copy.getContext("2d", { willReadFrequently: true }); paint.drawImage(book, 0, 0)
    const { data } = paint.getImageData(column, 0, 1, copy.height), paper = Array.from({ length: copy.height }, (_, y) => data[y * 4 + 3] > 250)
    return [box.top + paper.indexOf(true) / k - frame.top, box.top + (paper.lastIndexOf(true) + 1) / k - frame.bottom, Math.max(Math.abs(box.left - frame.left), Math.abs(box.right - frame.right))]
  }
  // (Safari's engine has no real mouse in its window here: a while after that got another size the system says where the
  // mouse of this machine is, thousands of pixels away. `__alone`: what is said of a place outside the window is not
  // listened to.)
  for (const type of ["pointerover", "pointerout", "pointerleave", "pointermove"]) addEventListener(type, (event) => { if (window.__alone && event.isTrusted && (event.clientX < 0 || event.clientY < 0 || event.clientX > innerWidth || event.clientY > innerHeight)) event.stopImmediatePropagation() }, true)
  // Every frame: the shade along a cover's spine is there when its cover is, and only
  // then, on a cover that has its picture; also in the copy of a clicked row.
  window.__shades = () => {
    const wrong = new Set(), there = (node) => { const { visibility, display, opacity } = getComputedStyle(node); return visibility !== "hidden" && display !== "none" && Number(opacity) > 0.5 }
    let on = true
    const look = () => {
      if (!on) return
      for (const spine of document.querySelectorAll(".project-card[data-cover-shown]:not(.is-project-preview, .project-preview-exit-ghost) .card-spine")) {
        const card = spine.closest(".project-card"), picture = spine.parentElement.querySelector(":scope > img"), says = (what) => wrong.add(`${card.dataset.booklet}: ${what} (${card.className}, ${document.querySelector(".catalog")?.dataset.filterPhase || "no category moves"})`)
        if (there(picture) !== there(spine)) says(there(spine) ? "a shade without its cover" : "a cover without its shade")
        else if (there(picture) && !picture.naturalWidth) says("a shade on an empty frame")
      }
      requestAnimationFrame(look)
    }
    look()
    window.__shaded = () => { on = false; return [...wrong] }
  }
}
const together = async (page) => assert.deepEqual(await page.evaluate(() => window.__shaded()), [], "the shade along a spine comes and goes with its cover")
async function open(engine, hash, { width = 1512, height = 860, dpr = 1, ...context } = {}) {
  const browser = await playwright[engine].launch(engine === "chromium" ? { args: graphicsCard } : {})
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, ...context })).newPage(), errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()) })
  await page.addInitScript(helpers)
  await page.goto(`${base}/${hash}`, { waitUntil: "load" })
  await page.waitForFunction(() => document.querySelector(".project-card[data-booklet]") && !document.querySelector(".catalog")?.dataset.filterPhase)
  await sleep(1500)
  await page.evaluate(() => window.__load())
  return { browser, page, errors }
}
const centre = (page, id) => page.evaluate(async (id) => {
  const card = window.__card(id)
  card.scrollIntoView({ block: "center", behavior: "instant" })
  await new Promise((r) => setTimeout(r, 700))
  const box = card.querySelector(".project-media").getBoundingClientRect()
  return [box.left + box.width / 2, box.top + box.height / 2]
}, id)
// Where a card is now, without bringing it to the middle.
const middle = (page, id) => page.evaluate((id) => { const box = window.__card(id).querySelector(".project-media").getBoundingClientRect(); return [box.left + box.width / 2, box.top + box.height / 2] }, id)
const rest = async (page, [x, y]) => { await page.mouse.move(x - 24, y - 6); await page.mouse.move(x, y) }
// (Says what it has waited for: Playwright only says how long.)
const until = (page, check, id, timeout = 15000) => page.waitForFunction(check, id, { timeout }).catch((error) => { throw new Error(`${error.message.trim()} (${check}${id == null ? "" : `, ${JSON.stringify(id)}`})`.replace(/\s+/g, " ")) })

const audits = {
  // The cover lies on the page's paper; the colour is the bar's.
  async ground(engine) {
    const { browser, page, errors } = await open(engine, "")
    try {
      const cards = await page.evaluate(() => [...document.querySelectorAll(".project-card[data-booklet]")].map((card) => {
        const media = card.querySelector(".project-media"), probe = document.createElement("i")
        probe.style.color = "var(--paper)"; document.body.append(probe)
        const paper = getComputedStyle(probe).color; probe.remove()
        return { id: card.dataset.booklet, ground: getComputedStyle(media).backgroundColor, paper, bar: card.style.getPropertyValue("--preview-media-bg"), own: media.classList.contains("has-media-background"), books: card.querySelectorAll(".card-book").length }
      }))
      assert.deepEqual(cards.map((card) => card.id).sort(), [...BOOKS].sort(), "every project with a booklet, and no other")
      for (const card of cards) {
        assert.ok(card.ground === card.paper || card.ground === "rgba(0, 0, 0, 0)", `${card.id}: no ground of its own (${card.ground})`)
        assert.ok(/^#[\da-f]{6}$/i.test(card.bar) && !card.own, `${card.id}: its colour is said for the bar (${card.bar})`)
        assert.equal(card.books, 0, `${card.id}: a plain picture at rest`)
      }
      for (const id of BOOKS) {
        await page.evaluate((id) => { window.__card(id).scrollIntoView({ block: "center", behavior: "instant" }) }, id)
        await sleep(250)
        await page.evaluate((id) => window.__card(id).click(), id)
        await until(page, (id) => window.__card(id).classList.contains("is-project-preview") && !document.documentElement.dataset.projectPreviewTransition, id)
        const { bar, half } = await page.evaluate((id) => ({ bar: getComputedStyle(window.__card(id)).backgroundColor, half: getComputedStyle(window.__card(id).querySelector(".project-media")).backgroundColor }), id)
        const want = await page.evaluate((id) => { const probe = document.createElement("i"); probe.style.color = window.__card(id).style.getPropertyValue("--preview-media-bg"); document.body.append(probe); const color = getComputedStyle(probe).color; probe.remove(); return color }, id)
        const seen = [bar, half].filter((color) => color !== "rgba(0, 0, 0, 0)")
        assert.ok(seen.length && seen.every((color) => color === want), `${id}: the open bar is ${want} (${seen})`)
        await page.keyboard.press("Escape")
        await until(page, () => !document.querySelector(".project-card.is-project-preview") && !document.documentElement.dataset.projectPreviewTransition)
        await sleep(150)
      }
      assert.deepEqual(errors, [])
      return `${cards.length} covers on the page's paper, their bars in their own colour`
    } finally { await browser.close() }
  },

  // Every cover is as high as its card's frame, whole, at every width, and lies on its
  // own shadow (Red, 2026-12-29).
  async fit(engine) {
    const { browser, page, errors } = await open(engine, "#graphic"), out = []
    try {
      for (const [width, height] of [[390, 844], [834, 1112], [1024, 1366], [1280, 900], [1512, 860], [2560, 1300]]) {
        await page.setViewportSize({ width, height })
        await sleep(900)
        const rows = await page.evaluate(async (ids) => {
          const found = []
          for (const id of ids) {
            const card = window.__card(id), img = card.querySelector(".project-media > img"), shadow = card.querySelector(":scope > .card-shadow")
            card.scrollIntoView({ block: "center", behavior: "instant" })
            await img.decode(); await new Promise((r) => setTimeout(r, 450))
            const media = card.querySelector(".project-media").getBoundingClientRect(), box = img.getBoundingClientRect(), k = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight)
            const w = img.naturalWidth * k, h = img.naturalHeight * k, x = box.left + (box.width - w) / 2, y = box.top + (box.height - h) / 2, lies = shadow.getBoundingClientRect()
            const picture = new Image(); picture.src = /url\("(.+)"\)/.exec(getComputedStyle(shadow).backgroundImage)[1]; await picture.decode()
            const reach = parseFloat(getComputedStyle(shadow).getPropertyValue("--reach")) * h
            // And the shade along its spine, on the cover itself.
            const spine = card.querySelector(".project-media > .card-spine"), on = spine.getBoundingClientRect(), inside = parseFloat(getComputedStyle(spine).paddingLeft), cut = (node) => getComputedStyle(node).clipPath
            found.push({ id, high: h - media.height, top: y - media.top, off: Math.max(Math.abs(lies.left - x + reach), Math.abs(lies.top - y + reach), Math.abs(lies.right - x - w - reach), Math.abs(lies.bottom - y - h - reach)), shape: Math.abs(picture.naturalWidth / picture.naturalHeight / (lies.width / lies.height) - 1), opacity: Number(getComputedStyle(shadow).opacity), shaded: getComputedStyle(spine).visibility === "visible", beside: cut(spine) === cut(img) ? Math.max(Math.abs(on.left + inside - x), Math.abs(on.top - y), Math.abs(on.width - inside * 2 - w), Math.abs(on.height - h)) : Infinity, fit: getComputedStyle(img).objectFit })
          }
          return found
        }, BOOKS)
        for (const { id, high, top, off, shape, opacity, shaded, beside, fit } of rows) {
          assert.ok(Math.abs(high) < 0.6 && Math.abs(top) < 0.6, `${width}px ${id}: as high as its frame (${high.toFixed(1)} px off, ${top.toFixed(1)} from its upper edge)`)
          assert.equal(fit, "contain", `${width}px ${id}: whole, not cropped`)
          assert.ok(opacity === 1 && off < 1.2 && shape < 0.012, `${width}px ${id}: on its shadow (opacity ${opacity}, ${off.toFixed(1)} px off, ${(shape * 100).toFixed(1)} % out of shape)`)
          assert.ok(shaded && beside < 0.1, `${width}px ${id}: in shade along its spine, on the very cover (${shaded ? `${beside.toFixed(2)} px off` : "none"})`)
        }
        out.push(width)
      }
      assert.deepEqual(errors, [])
      return `as high as the frame and on their shadow at ${out.join(", ")} px`
    } finally { await browser.close() }
  },

  // That shadow is the closed booklet's own, and so is the shade on the cover along its
  // spine: beside the cover and along its spine nothing changes while the
  // one takes the other's place. Dots throw none; the copy of a clicked row keeps it.
  async shadow(engine) {
    const { browser, page, errors } = await open(engine, "#graphic", { dpr: 2 }), out = []
    try {
      for (const id of ["pitchfork", "hohhot"]) {
        await centre(page, id)
        const at = await page.evaluate((id) => {
          const img = window.__card(id).querySelector(".project-media > img"), box = img.getBoundingClientRect(), w = box.height * img.naturalWidth / img.naturalHeight
          return { x: Math.round(box.left + (box.width + w) / 2), y: Math.round(box.bottom), across: Math.round(box.left + box.width / 2), down: Math.round(box.top + box.height / 2), spine: Math.round(box.left + (box.width - w) / 2), head: Math.round(box.top) }
        }, id)
        const look = async () => {
          const tones = [], lines = []
          for (const [clip, down] of [[{ x: at.x - 2, y: at.down - 5, width: 16, height: 10 }, false], [{ x: at.across - 5, y: at.y - 2, width: 10, height: 16 }, true]]) {
            const shot = (await page.screenshot({ clip })).toString("base64")
            const seen = await page.evaluate(async ({ shot, down }) => {
              const image = new Image(); image.src = `data:image/png;base64,${shot}`; await image.decode()
              const c = document.createElement("canvas"); c.width = image.width; c.height = image.height
              const g = c.getContext("2d"); g.drawImage(image, 0, 0)
              const tone = (at, high) => { const { data } = down ? g.getImageData(0, at, c.width, high) : g.getImageData(at, 0, high, c.height); let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i]; return sum * 4 / data.length }
              // 5 and 9 px from the cover's edge. And how far from it the dark line goes where the booklet touches the
              // table: that is a pixel or two, and in it a level says less than its place.
              const light = tone(22, 2) - 12
              let end = 16
              while (end > 4 && tone(end, 1) >= light) end--
              const [last, next] = [tone(end, 1), tone(end + 1, 1)]
              return { tones: [tone(14, 2), tone(22, 2)], line: Math.max(0, (end + (light - last) / Math.max(1, next - last) - 4) / 2) }
            }, { shot, down })
            tones.push(...seen.tones); lines.push(seen.line)
          }
          // Along the spine, half a pixel at a time from 4 px beside the cover to 4 px on it. (On
          // white: on black its edge alone, half a pixel further in or out, is a hundred levels.)
          if (id === "pitchfork") {
            const shot = (await page.screenshot({ clip: { x: at.spine - 4, y: at.head + 6, width: 8, height: 8 } })).toString("base64")
            tones.push(...await page.evaluate(async (shot) => {
              const image = new Image(); image.src = `data:image/png;base64,${shot}`; await image.decode()
              const c = document.createElement("canvas"); c.width = image.width; c.height = image.height
              const g = c.getContext("2d"); g.drawImage(image, 0, 0)
              return Array.from({ length: c.width }, (_, x) => { const { data } = g.getImageData(x, 0, 1, c.height); let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i]; return sum * 4 / data.length })
            }, shot))
          }
          return Object.assign(tones, { lines })
        }
        const step = (what) => page.evaluate(async ([id, what]) => {
          const { openCard, closeCard, holdCard, cardTest } = window.__books, card = window.__card(id)
          if (what === "open") {
            cardTest.hold(true); openCard(card); holdCard(card)
            for (let i = 0; i < 400 && !cardTest.state(card).ready; i++) { cardTest.advance(1 / 60); await new Promise((r) => setTimeout(r, 15)) }
          } else if (what === "close") closeCard(card)
          else cardTest.advance(1 / 60)
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          return cardTest.state(card)?.alpha ?? null
        }, [id, what])
        const film = [await look()]
        assert.ok(film[0][0] < 240 && film[0][2] < 240 && film[0].lines.every((line) => line > 0.3), `${id}: a shadow at its right and lower edge at rest (${film[0].slice(0, 4).map(Math.round)}; the line where it lies ${film[0].lines.map((v) => v.toFixed(1))} px)`)
        // Always, not only under the pointer (Red, 2026-12-29: 「每一个booklet的正侧方阴影也应该
        // 保持一直存在」): darkest where the sheet goes into the binding, and still in shade 4 px on.
        const along = film[0].slice(4)
        if (along.length) assert.ok(Math.min(...along) < 232 && along.at(-1) > Math.min(...along) + 6 && along.at(-1) < 246, `${id}: in shade along its spine at rest (${along.map(Math.round)})`)
        await step("open")
        let over = 0; for (let i = 0; i < 11; i++) { over = await step(); film.push(await look()) }
        assert.equal(over, 1, `${id}: its booklet lies in the cover's place`)
        await step("close")
        for (let i = 0; i < 12; i++) { const alpha = await step(); film.push(await look()); if (alpha === null) break }
        const jump = Math.max(...film.slice(1).flatMap((tones, i) => tones.map((tone, k) => Math.abs(tone - film[i][k])))), off = Math.max(...film.flatMap((tones) => tones.map((tone, k) => Math.abs(tone - film[0][k]))))
        const moved = Math.max(...film.flatMap(({ lines }) => lines.map((line, k) => Math.abs(line - film[0].lines[k]))))
        assert.ok(jump < 3.5 && off < 9 && moved < 1.3, `${id}: nothing changes beside it as the booklet comes and goes (${jump.toFixed(1)} levels from frame to frame, ${off.toFixed(1)} at most; the line where it lies ${moved.toFixed(1)} px)`)
        out.push(`${id} ${off.toFixed(1)}, ${moved.toFixed(1)} px`)
        await page.evaluate(() => window.__books.cardTest.hold(false))
      }
      const shade = (scope) => page.evaluate((scope) => [...document.querySelectorAll(`${scope} :is(.card-shadow, .card-spine)`)].map((shadow) => (getComputedStyle(shadow).visibility === "hidden" ? 0 : Number(getComputedStyle(shadow).opacity))), scope)
      await page.evaluate(() => window.__card("offscreen").scrollIntoView({ block: "center", behavior: "instant" }))
      await sleep(400)
      const copied = await page.evaluate(() => new Promise((resolve) => {
        window.__card("offscreen").click()
        const look = () => { const shadows = document.querySelectorAll(".project-preview-source-layer :is(.card-shadow, .card-spine)"); if (shadows.length) resolve([...shadows].map((shadow) => (getComputedStyle(shadow).visibility === "hidden" ? 0 : Number(getComputedStyle(shadow).opacity)))); else requestAnimationFrame(look) }
        look()
      }))
      assert.ok(copied.length && copied.every((opacity) => opacity === 1), `the clicked row goes out with its shadows (${copied})`)
      await until(page, () => document.querySelector('.is-project-preview[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition)
      await sleep(900)
      assert.ok((await shade(".project-card.is-filter-muted")).every((opacity) => opacity === 0), "dots throw no shadow")
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".is-project-preview :is(.card-shadow, .card-spine)")].map((shadow) => getComputedStyle(shadow).display)), ["none", "none"], "nor does the cover on the bar")
      assert.deepEqual(errors, [])
      return `${out.join(", ")} levels off at most, and the line where it lies, as the booklet comes and goes; none with dots`
    } finally { await browser.close() }
  },

  // The hand has gone, and the booklet is closed as a hand would close it: in one
  // movement, never hasty (Red, 2026-12-29); quicker only when the catalogue waits.
  async home(engine) {
    const { browser, page, errors } = await open(engine, "#graphic")
    try {
      const rows = await page.evaluate(async (ids) => {
        const { openCard, closeCard, cardTest } = window.__books, found = [], wait = (ms) => new Promise((r) => setTimeout(r, ms))
        cardTest.hold(true)
        for (const [id, last] of ids) for (const [from, quick] of [["first", false], ["back", false], ["cover", false], ["page", false], ["over", false], ["first", true], ["back", true]]) {
          const card = window.__card(id), state = () => cardTest.state(card)
          card.scrollIntoView({ block: "center", behavior: "instant" }); await wait(300)
          openCard(card)
          // (Or while its cover is still going over: the hand takes that back from where it is.)
          for (let i = 0; from === "cover" && i < 400 && !(state().theta > 1.9); i++) { cardTest.advance(1 / 60); await wait(8) }
          for (let i = 0; from !== "cover" && i < 5000 && !(state().spread === last || (from !== "back" && state().spread > 0 && !state().turning && !state().gliding)); i++) { cardTest.advance(1 / 60); if (i % 4 === 0) await wait(8) }
          for (let i = 0; from !== "cover" && i < 200 && (state().turning || state().gliding); i++) cardTest.advance(1 / 60)
          // Or while a page further in stands up, or is well over: it is not thrown, whichever way it goes.
          for (let i = 0; (from === "page" || from === "over") && i < 400 && !(state().theta > (from === "page" ? 1.5 : 1.85)); i++) { cardTest.advance(1 / 60); if (!state().turning) await wait(8) }
          const was = state(), there = from === "cover" ? was.theta > 1.9 : from === "first" ? was.spread > 0 && was.spread < last && !was.turning : from === "back" ? was.spread === last && !was.turning : was.spread > 0 && was.theta > (from === "page" ? 1.5 : 1.85)
          closeCard(card, { quick: quick && from === "first" })
          // Asked to hurry only when it is on its way already: the book hurries with its pages.
          if (quick && from === "back") { cardTest.advance(0.3); closeCard(card, { quick }) }
          // The angle still to go, whichever way it is counted.
          const left = () => { const now = state(); return now?.turning ? (from === "cover" ? now.theta : Math.PI - now.theta) : null }
          let seconds = 0, before = null, fastest = 0, back = 0
          if (from === "page" || from === "over") {
            let was = state().theta, at = state().spread
            while (state() && seconds < 5) {
              cardTest.advance(1 / 60); seconds += 1 / 60; const now = state()
              if (now?.spread !== at) { was = 0; at = now?.spread } // (this one is down, and the next sets off)
              if (now?.turning) fastest = Math.max(fastest, Math.abs(now.theta - was) * 60 * 180 / Math.PI)
              was = now?.turning ? now.theta : 0
            }
          }
          while (state() && seconds < 5) {
            cardTest.advance(1 / 60); seconds += 1 / 60
            const now = left()
            // (One that is just going over needs a moment to turn round.)
            if (now !== null && before !== null && (from !== "cover" || seconds > 0.2)) { fastest = Math.max(fastest, (before - now) * 60 * 180 / Math.PI); back = Math.max(back, now - before) }
            before = now
          }
          found.push({ id, from, quick, seconds, fastest, back, there, lay: `${was.spread}, ${was.theta.toFixed(2)}` })
        }
        return found
      }, BOOKS.map((id) => [id, lastSpread(id)]))
      // There is an angle for every moment of it, and it only grows. (A hair past the end there was none: a
      // booklet that was asked at just that moment never got home.)
      const curve = await page.evaluate(() => { const { closing } = window.__books.cardTest; let last = 0, wrong = 0; for (let i = 0; i <= 2e6; i++) { const angle = closing(i < 1e6 ? i / 1e6 : 0.99 + (i - 1e6) / 1e8); if (i === 1e6) last = angle; if (!(angle >= last - 1e-6)) wrong++; last = angle } return wrong })
      assert.equal(curve, 0, "an angle for every moment of the way home")
      for (const { id, from, quick, seconds, fastest, back, there, lay } of rows) {
        const what = `${id}, from its ${{ back: "back cover", first: "first spread", cover: "cover, half open", page: "second page, standing up", over: "second page, well over" }[from]}${quick ? ", in a hurry" : ""}`
        assert.ok(there, `${what}: it had got there before it was left (its spread and its page's angle: ${lay})`)
        if (from === "page" || from === "over") { assert.ok(fastest < 340 && seconds < 2.8, `${what}: not thrown, and not slow (${seconds.toFixed(2)} s, ${fastest.toFixed(0)} degrees a second at most)`); continue }
        assert.ok(back < 0.01, `${what}: it never goes back on its way`)
        if (quick) assert.ok(seconds < 0.8, `${what}: home at once (${seconds.toFixed(2)} s)`)
        else assert.ok(fastest < 240 && seconds > (from === "cover" ? 0.6 : 1) && seconds < 1.8, `${what}: closed calmly (${seconds.toFixed(2)} s, ${fastest.toFixed(0)} degrees a second at most)`)
      }
      assert.deepEqual(errors, [])
      const calm = rows.filter((row) => !row.quick && row.from !== "page" && row.from !== "over"), half = rows.filter((row) => row.from === "page" || row.from === "over")
      return `left in the middle of a page ${Math.min(...half.map((r) => r.seconds)).toFixed(2)} to ${Math.max(...half.map((r) => r.seconds)).toFixed(2)} s, ${Math.max(...half.map((r) => r.fastest)).toFixed(0)} degrees a second; home in ${Math.min(...calm.map((r) => r.seconds)).toFixed(2)} to ${Math.max(...calm.map((r) => r.seconds)).toFixed(2)} s, ${Math.max(...calm.map((r) => r.fastest)).toFixed(0)} degrees a second at most; ${Math.max(...rows.filter((r) => r.quick).map((r) => r.seconds)).toFixed(2)} s in a hurry`
    } finally { await browser.close() }
  },

  // The way home, frame by frame. (30 Dec 2026, found by a reviewer with a held clock: in its first frame the open
  // sheets at the fore-edge became a dark line down the whole page; coming down, the cover had no shadow for a tenth
  // of a second; and it ended a step early, so that cover and shadow dropped into place at once.)
  async closing(engine) {
    const { browser, page, errors } = await open(engine, "#graphic")
    try {
      const rows = await page.evaluate(async (ids) => {
        const { openCard, closeCard, cardTest } = window.__books, found = [], wait = (ms) => new Promise((r) => setTimeout(r, ms))
        cardTest.hold(true)
        for (const [id, at] of ids) {
          const card = window.__card(id), state = () => cardTest.state(card)
          card.scrollIntoView({ block: "center", behavior: "instant" }); await wait(300); openCard(card)
          for (let i = 0; i < 9000 && !(state()?.spread >= at && !state().turning && !state().gliding); i++) { cardTest.advance(1 / 60); if (i % 4 === 0) await wait(8) }
          const canvas = card.querySelector(".card-book"), copy = document.createElement("canvas"), paint = copy.getContext("2d", { willReadFrequently: true }), w = copy.width = canvas.width, h = copy.height = canvas.height
          // As it is seen, on the card's ground; and how opaque it is in the middle (the paper is, its shadow is not).
          const seen = () => {
            paint.clearRect(0, 0, w, h); paint.drawImage(canvas, 0, 0)
            const { data } = paint.getImageData(0, 0, w, h), tone = new Uint8Array(w * h), row = (h >> 1) * w
            for (let i = 0; i < tone.length; i++) { const a = 248 * (1 - data[i * 4 + 3] / 255); tone[i] = Math.min(255, 0.3 * data[i * 4] * data[i * 4 + 3] / 255 + 0.59 * data[i * 4 + 1] * data[i * 4 + 3] / 255 + 0.11 * data[i * 4 + 2] * data[i * 4 + 3] / 255 + a) }
            return { tone, paper: Array.from({ length: w }, (_, x) => data[(row + x) * 4 + 3] > 250) }
          }
          const apart = (a, b, by) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > by) n++; return n / a.length }
          const shade = ({ tone }, edge) => { let sum = 0, n = 0; for (let y = (h >> 1) - 30; y < (h >> 1) + 30; y++) for (let x = edge + 2; x < edge + 8; x++) { sum += 248 - tone[y * w + x]; n++ } return sum / n }
          cardTest.advance(1 / 60); let before = seen(), first = 0, last = 0, turned = false; const late = []
          closeCard(card)
          for (let i = 0; i < 400 && state(); i++) {
            cardTest.advance(1 / 60); const now = state(); if (!now || now.alpha < 1) break
            const is = seen()
            if (i < 3) first = Math.max(first, apart(is.tone, before.tone, 20))
            if (now.turning) { turned = true; if (now.theta > Math.PI - 0.25) late.push(is) } else if (turned) { last = apart(is.tone, before.tone, 8); before = is; break }
            before = is
          }
          const edge = before.paper.lastIndexOf(true), rest = shade(before, edge)
          found.push({ id, at, first, last, rest, least: Math.min(...late.map((frame) => shade(frame, edge))), frames: late.length })
          for (let i = 0; i < 400 && state(); i++) cardTest.advance(1 / 60)
        }
        return found
      }, [["pitchfork", 5], ["hohhot", 4], ["pitchfork", lastSpread("pitchfork")], ["enlargements", lastSpread("enlargements")]])
      // A page further in that is left in the middle comes down first, carried on or taken back, and lies there when the
      // book sets off. (30 Dec 2026: it was taken for down half a degree early, and dropped into place in one frame.)
      const landings = await page.evaluate(async (ways) => {
        const { openCard, closeCard, cardTest } = window.__books, found = [], wait = (ms) => new Promise((r) => setTimeout(r, ms))
        for (const [id, over] of ways) {
          const card = window.__card(id), state = () => cardTest.state(card), film = []
          card.scrollIntoView({ block: "center", behavior: "instant" }); await wait(300)
          for (let i = 0; i < 100 && !openCard(card); i++) await wait(20)
          for (let i = 0; i < 9000 && !(state().spread === 2 && state().theta > (over ? 1.9 : 1.3)); i++) { cardTest.advance(1 / 60); if (!state().turning) await wait(6) }
          const canvas = card.querySelector(".card-book"), copy = document.createElement("canvas"), paint = copy.getContext("2d", { willReadFrequently: true }), w = copy.width = canvas.width, h = copy.height = canvas.height
          const seen = () => { paint.fillStyle = "#f8f7f5"; paint.fillRect(0, 0, w, h); paint.drawImage(canvas, 0, 0); return paint.getImageData(0, 0, w, h).data }
          let before = seen(); const air = state().turning && state().spread === 2; closeCard(card)
          for (let i = 0; i < 300 && state() && !(film.length > 3 && state().turning && state().theta > 0.02 && film.at(-2).theta < state().theta && film.some(({ down }) => down)); i++) {
            const was = state(); cardTest.advance(1 / 60); const now = state(), is = seen(); let much = 0
            for (let q = 0; q < is.length; q += 4) if (Math.max(Math.abs(is[q] - before[q]), Math.abs(is[q + 1] - before[q + 1]), Math.abs(is[q + 2] - before[q + 2])) > 20) much += 1
            film.push({ theta: now?.theta ?? 0, much: much / w / h, down: over ? now?.spread !== was.spread : now?.theta === 0 }); before = is
          }
          // (Taken back it may lie at 0 for some frames before it is flat: the last of them is the one.)
          found.push({ id, over, air, much: film.findLast(({ down }) => down)?.much ?? null })
          for (let i = 0; i < 400 && state(); i++) cardTest.advance(1 / 60)
        }
        return found
      }, [["hohhot", true], ["hohhot", false], ["specimen", true], ["pitchfork", false]])
      for (const { id, over, air, much } of landings) assert.ok(air && much !== null && much < 0.0002, `${id}, ${air ? "" : "NOT "}left in the middle of its second page: ${over ? "carried on" : "taken back"}, that lies where it comes down (${much === null ? "it never did" : `${(much * 100).toFixed(3)} % of the picture changes in that frame`})`)
      // A category may be chosen in any frame of it: the dots are laid under the booklet once, while it covers all.
      const dots = await page.evaluate(async () => {
        const { openCard, closeCard, holdCard, cardTest } = window.__books, card = window.__card("hohhot"), state = () => cardTest.state(card), wrong = [], wait = (ms) => new Promise((r) => setTimeout(r, ms))
        card.scrollIntoView({ block: "center", behavior: "instant" }); await wait(300)
        for (let at = 0; at < 24; at++) {
          for (let i = 0; i < 100 && !openCard(card); i++) await wait(20)
          holdCard(card)
          for (let i = 0; i < 400 && !(state().ready && state().alpha === 1 && !state().picture); i++) { cardTest.advance(1 / 60); await wait(4) }
          closeCard(card); for (let i = 0; i < at && state(); i++) cardTest.advance(1 / 60)
          if (!state()) return [wrong, at]
          const laid = []; closeCard(card, { quick: true, beforeSwap: () => { laid.push(state().alpha); return true } })
          for (let i = 0; i < 200 && state(); i++) cardTest.advance(1 / 60)
          if (state() || laid.length !== 1 || laid[0] !== 1) wrong.push(`${at}: ${laid.join(" ") || "never"}`)
        }
        return [wrong, 24]
      })
      assert.deepEqual(dots[0], [], "a category chosen in any frame of the way home: dots under the booklet, once, while it covers its picture (frame: how opaque it was)"); assert.ok(dots[1] > 10, `${dots[1]} frames to choose in`)
      for (const { id, at, first, last, rest, least, frames } of rows) {
        const what = `${id} from spread ${at}`
        assert.ok(first < 0.0005, `${what}: nothing jumps as it sets off (${(first * 100).toFixed(2)} % of the picture)`)
        assert.ok(last < 0.008, `${what}: it lies where it comes down (${(last * 100).toFixed(2)} % of the picture changes in the last frame)`)
        assert.ok(frames > 4 && least > rest * 0.5, `${what}: its shadow is there all the time (${least.toFixed(1)} levels at least, ${rest.toFixed(1)} at rest, ${frames} frames)`)
      }
      assert.deepEqual(errors, [])
      return `nothing jumps as they set off (${(Math.max(...rows.map((r) => r.first)) * 100).toFixed(2)} % of the picture) or lie down (${(Math.max(...rows.map((r) => r.last)) * 100).toFixed(2)} %), nor does a page left in the middle (${(Math.max(...landings.map((r) => r.much)) * 100).toFixed(3)} %), a category may come in any of ${dots[1]} frames, and the shadow stays: ${rows.map((r) => `${r.id} ${r.least.toFixed(0)} of ${r.rest.toFixed(0)} levels`).join(", ")}`
    } finally { await browser.close() }
  },

  // A real mouse: it opens, turns its pages, closes, and leaves nothing behind.
  async hover(engine) {
    const { browser, page, errors } = await open(engine, "#graphic"), out = []
    try {
      // One after the other: as long as the front page is still being set (opening.js, which a test does not see) nothing opens
      // in it, and then the hand that lies there needs no other step.
      const [x, y] = await centre(page, "hohhot"), books = () => page.evaluate(() => document.querySelectorAll(".card-book").length)
      await page.evaluate(() => { window.__RED_OPENING__ = { state: "setting" } }); await rest(page, [x, y]); await sleep(900)
      assert.equal(await books(), 0, "nothing opens while the front page is still being set")
      await page.evaluate(() => { window.__RED_OPENING__.state = "set" }); await until(page, () => document.querySelectorAll(".card-book").length > 0)
      await page.mouse.move(5, 5); await until(page, () => !window.__books.liveCards().length)
      // Nor does a hand on its way across a card open it: 1.5 px a millisecond by the page's own clock, as quick on any machine.
      const crossed = await page.evaluate(async (y) => {
        const { left, width } = window.__card("hohhot").querySelector(".project-media").getBoundingClientRect(), from = performance.now(); let most = 0
        for (let x = 2; x < width - 2; x = 2 + 1.5 * (performance.now() - from)) {
          document.elementFromPoint(left + x, y).dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: left + x, clientY: y }))
          await new Promise((r) => setTimeout(r, 10)); most = Math.max(most, document.querySelectorAll(".card-book").length)
        }
        return most
      }, y)
      assert.equal(crossed, 0, "a hand on its way across a card opens nothing")
      await page.mouse.move(6, 5); await until(page, () => !window.__books.liveCards().length)
      for (const id of BOOKS) {
        const at = await centre(page, id), opensAt = printPublications[id].preview.first
        await page.evaluate((id) => { window.__stop = window.__watch(id); window.__ticks = 0 }, id)
        await rest(page, at)
        await until(page, (id) => window.__books.cardTest.state(window.__card(id))?.spread > 0, id)
        await sleep(300)
        await page.mouse.move(at[0], 3)
        await until(page, (id) => !window.__books.cardIsLive(window.__card(id)), id, 6000)
        await sleep(120)
        const log = await page.evaluate(() => window.__stop())
        const bare = log.filter((frame) => !frame.picture && frame.book < 0.999)
        assert.equal(bare.length, 0, `${id}: the picture or the booklet is there in every frame (${JSON.stringify(bare[0])})`)
        assert.ok(log.every((frame) => frame.moved < 0.6), `${id}: the card does not move`)
        assert.ok(log.some((frame) => frame.spread === opensAt && frame.book === 1 && !frame.picture), `${id}: it opened at its first spread`)
        const first = log.find((frame) => frame.turning).at
        const last = log.at(-1)
        assert.ok(!last.live && last.picture && last.book === 0, `${id}: closed, it is a picture again`)
        assert.deepEqual(await page.evaluate((id) => [document.querySelectorAll(".card-book").length, window.__card(id).hasAttribute("data-booklet-live"), window.__card(id).querySelector("img").style.visibility, window.__card(id).querySelector("img").style.clipPath], id), [0, false, "", ""], `${id}: nothing is left behind`)
        out.push(`${id} ${first} ms`)
      }
      // The clock runs once a frame, whoever asks for the next one.
      const id = BOOKS[0], at = await centre(page, id)
      const rate = page.evaluate(async (id) => {
        const real = window.requestAnimationFrame
        let asked = 0, frames = 0, on = true
        window.requestAnimationFrame = (run) => { if (/\btick\b/.test(run.name)) asked += 1; return real(run) }
        const count = () => { frames += 1; if (on) real(count) }
        real(count)
        await new Promise((r) => setTimeout(r, 1800))
        on = false; window.requestAnimationFrame = real
        return { asked, frames }
      }, id)
      await rest(page, at)
      const { asked, frames } = await rate
      assert.ok(asked > 5 && asked <= frames + 2, `one step a frame, not more (${asked} in ${frames} frames)`)
      assert.deepEqual(errors, [])
      return `first page lifts after ${out.join(", ")}; ${asked} steps in ${frames} frames`
    } finally { await browser.close() }
  },

  // A hand that stays sees every page, one after the other, to the back cover (Red,
  // 2026-12-29), also when every picture comes late. There the booklet lies until the
  // hand goes, and it is home in one swing.
  async end(engine) {
    const out = await each(flag("books", BOOKS.join(",")), async (id) => {
      const { browser, page, errors } = await open(engine, "#graphic"), last = lastSpread(id), { first } = printPublications[id].preview
      try {
        await page.route("**/assets/booklets/card/*", async (route) => { await sleep(300); await route.continue().catch(() => {}) })
        const at = await centre(page, id), from = Date.now()
        await page.evaluate((id) => { window.__stop = window.__watch(id) }, id)
        await rest(page, at)
        await until(page, ([id, last]) => { const s = window.__books.cardTest.state(window.__card(id)); return s?.spread === last && !s.turning }, [id, last], 60000).catch(() => {})
        const there = Date.now() - from
        await sleep(900)
        const now = await page.evaluate((id) => window.__books.cardTest.state(window.__card(id)), id)
        assert.ok(now?.spread === last && !now.turning, `${id}: it comes to its back cover and lies there (at ${now?.spread} of ${last})`)
        await page.mouse.move(at[0], 3)
        const left = Date.now()
        await until(page, (id) => !window.__books.cardIsLive(window.__card(id)), id, 6000)
        const home = Date.now() - left, log = await page.evaluate(() => window.__stop())
        const seen = log.map((frame) => frame.spread).filter((spread, i, all) => spread !== all[i - 1])
        assert.deepEqual(seen, [0, ...Array.from({ length: last - first + 1 }, (_, i) => first + i), 0], `${id}: every page, one after the other, then home in one swing`)
        assert.ok(log.every((frame) => frame.picture || frame.book > 0.999), `${id}: the picture or the booklet is there in every frame`)
        assert.deepEqual(errors, [])
        return `${id} ${last - first + 1} turns in ${(there / 1000).toFixed(0)} s, home in ${(home / 1000).toFixed(1)}`
      } finally { await browser.close() }
    })
    return out.join("; ")
  },

  // A lifted page and its shadow stay between the rules and inside the card: the
  // canvas ends there. From the first page to the back cover, and home from there; and
  // when the pointer leaves early.
  async room(engine, mind = false) {
    const out = []
    await each([[1024, 700], [1512, 860], [2560, 1300], [834, 1112]], async ([width, height]) => {
      const { browser, page, errors } = await open(engine, "#graphic", { width, height })
      try {
        const worst = await page.evaluate(async ({ ids, mind }) => {
          const { openCard, closeCard, cardTest } = window.__books, found = []
          cardTest.hold(true)
          for (const [id, last] of ids) {
            const card = window.__card(id)
            card.scrollIntoView({ block: "center", behavior: "instant" })
            await new Promise((r) => setTimeout(r, 350))
            if (!openCard(card)) throw new Error(`${id} did not open`)
            for (let i = 0; i < 400 && !cardTest.state(card).ready; i++) { cardTest.advance(1 / 60); await new Promise((r) => setTimeout(r, 15)) }
            const canvas = card.querySelector(".card-book"), copy = document.createElement("canvas")
            copy.width = canvas.width; copy.height = canvas.height
            const paint = copy.getContext("2d", { willReadFrequently: true })
            const edge = { top: 0, bottom: 0, left: 0, right: 0 }
            const read = () => {
              paint.clearRect(0, 0, copy.width, copy.height); paint.drawImage(canvas, 0, 0)
              for (const [name, ...box] of [["top", 0, 0, copy.width, 2], ["bottom", 0, copy.height - 2, copy.width, 2], ["left", 0, 0, 2, copy.height], ["right", copy.width - 2, 0, 2, copy.height]]) { const { data } = paint.getImageData(...box); for (let i = 3; i < data.length; i += 4) if (data[i] > edge[name]) edge[name] = data[i] }
            }
            if (!mind) {
              for (let i = 0, idle = 0; i < 1500 && idle < 30; i++) {
                cardTest.advance(1 / 30)
                const now = cardTest.state(card)
                if (now.turning || now.gliding) { idle = 0; read() } else if (now.spread === last) idle += 1; else if (++idle > 24) { idle = 24; await new Promise((r) => setTimeout(r, 15)) }
              }
              if (cardTest.state(card).spread !== last) throw new Error(`${id} did not get to its back cover`)
              closeCard(card)
              for (let i = 0; i < 60 && cardTest.state(card); i++) { cardTest.advance(1 / 30); if (cardTest.state(card)) read() }
              // Left while its first page (or a wrapper's flap) is coming down, and just after.
              for (const early of [0.85, 1.3]) {
                if (!openCard(card)) throw new Error(`${id} did not open again`)
                for (let i = 0; i < 400 && !cardTest.state(card).ready; i++) { cardTest.advance(1 / 60); await new Promise((r) => setTimeout(r, 15)) }
                for (let t = 0; t < early; t += 1 / 30) cardTest.advance(1 / 30)
                closeCard(card)
                for (let i = 0; i < 60 && cardTest.state(card); i++) { cardTest.advance(1 / 30); if (cardTest.state(card)) read() }
              }
            } else {
              closeCard(card); cardTest.advance(3)
              // The pointer goes, is there again while the book closes, and goes once more: the
              // page and the book turn round together. (It was thrown back, and the book came after.)
              for (const angle of [1, 1.8]) {
                if (!openCard(card)) throw new Error(`${id} did not open once more`)
                const lies = () => { const now = cardTest.state(card); return now.ready && now.spread > 0 && !now.turning && !now.gliding }
                for (let i = 0; i < 400 && !lies(); i++) { cardTest.advance(1 / 60); if (!cardTest.state(card).ready) await new Promise((r) => setTimeout(r, 15)) }
                closeCard(card)
                for (let i = 0; i < 60 && cardTest.state(card).theta < angle; i++) cardTest.advance(1 / 60)
                openCard(card)
                for (let i = 0; i < 10; i++) { cardTest.advance(1 / 30); read() }
                closeCard(card)
                for (let i = 0; i < 5; i++) { cardTest.advance(1 / 30); read() }
                openCard(card)
                for (let i = 0; i < 30; i++) { cardTest.advance(1 / 30); read() }
                closeCard(card)
                for (let i = 0; i < 90 && cardTest.state(card); i++) { cardTest.advance(1 / 30); if (cardTest.state(card)) read() }
                if (cardTest.state(card)) throw new Error(`${id} did not get home`)
              }
              // The turn onto the back cover takes the book with it: left half way, they come back together.
              if (!openCard(card)) throw new Error(`${id} did not open for its last turn`)
              const turns = () => { const now = cardTest.state(card); return now.spread === last - 1 && now.theta > 1.2 }
              for (let i = 0, idle = 0; i < 3000 && !turns(); i++) { cardTest.advance(1 / 30); const now = cardTest.state(card); if (now.turning || now.gliding) idle = 0; else if (++idle > 24) { idle = 24; await new Promise((r) => setTimeout(r, 15)) } }
              if (!turns()) throw new Error(`${id} did not come to its last turn`)
              closeCard(card)
              for (let i = 0; i < 120 && cardTest.state(card); i++) { cardTest.advance(1 / 30); if (cardTest.state(card)) read() }
              if (cardTest.state(card)) throw new Error(`${id} did not get home from its last turn`)
            }
            found.push([id, edge.top, edge.bottom, Math.max(edge.left, edge.right)])
          }
          return found
        }, { ids: BOOKS.map((id) => [id, lastSpread(id)]), mind })
        for (const [id, top, bottom, side] of worst) {
          // (The covers are as high as the frame, 24 px under the rule: of a page standing up
          // a shade of 2 % reaches it, and ends at a dark line.)
          // With a pointer that changes its mind the rim of the shadow may come to the side of a
          // narrow card for a quarter of a second (12 % there; a page would be 255).
          assert.ok(top <= (mind ? 12 : 6), `${width}px ${id}: no page is cut at the upper rule (alpha ${top})`)
          assert.ok(side <= (mind ? 36 : 6), `${width}px ${id}: no page is cut at the side of its card (alpha ${side})`)
          assert.ok(bottom <= 16, `${width}px ${id}: its shadow has faded at the lower rule (alpha ${bottom})`)
        }
        assert.deepEqual(errors, [])
        out.push(`${width}: ${[1, 2, 3].map((n) => Math.max(...worst.map((w) => w[n]))).join("/")}`)
      } finally { await browser.close() }
    })
    return `strongest alpha at the canvas's upper/lower/side edges, of 255: ${out.join("  ")}`
  },

  // Under an open bar, in one column: a page that stands up stays below that bar.
  async bar(engine) {
    const out = []
    for (const [width, height] of [[541, 900], [900, 900]]) {
      const { browser, page, errors } = await open(engine, "#graphic", { width, height })
      try {
        const ids = await page.evaluate(() => [...document.querySelectorAll(".project-card[data-booklet]")].map((card) => card.dataset.booklet)), [first, id] = ids
        await centre(page, first); await page.evaluate((id) => window.__card(id).querySelector("a, button, .project-media").closest(".project-card").querySelector(".project-media").click(), first)
        await until(page, (id) => window.__card(id).dataset.projectPreviewReady === "true", first)
        await sleep(400)
        const seen = await page.evaluate(async ([first, id]) => {
          const { openCard, closeCard, cardTest } = window.__books, card = window.__card(id), bar = window.__card(first), state = () => cardTest.state(card), wait = (ms) => new Promise((r) => setTimeout(r, ms))
          cardTest.hold(true); for (let i = 0; i < 200 && !openCard(card); i++) await wait(30)
          for (let i = 0; i < 400 && !state()?.ready; i++) { cardTest.advance(1 / 60); await wait(12) }
          const canvas = card.querySelector(".card-book"), copy = document.createElement("canvas"), paint = copy.getContext("2d", { willReadFrequently: true }); copy.width = canvas.width; copy.height = 2
          let most = 0, stood = 0, over = Math.max(0, bar.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top)
          const drawn = () => { paint.clearRect(0, 0, copy.width, 2); paint.drawImage(canvas, 0, -(canvas.height >> 1)); const { data } = paint.getImageData(0, 0, copy.width, 2); let paper = 0; for (let k = 3; k < data.length; k += 4) paper += data[k] > 250; return paper / data.length * 4 }
          for (let i = 0; i < 600 && !(state().spread > 1 && !state().turning); i++) { cardTest.advance(1 / 30); if (!state().turning) await wait(6); if (state().turning) stood = Math.max(stood, Math.sin(state().theta)); paint.clearRect(0, 0, copy.width, 2); paint.drawImage(canvas, 0, 0); const { data } = paint.getImageData(0, 0, copy.width, 2); for (let k = 3; k < data.length; k += 4) most = Math.max(most, data[k]) }
          const { ready, alpha, spread } = state(), paper = drawn()
          closeCard(card); for (let i = 0; i < 300 && state(); i++) cardTest.advance(1 / 30); cardTest.hold(false)
          return { over, most, stood, ready, alpha, spread, paper, below: card.getBoundingClientRect().top - bar.getBoundingClientRect().bottom }
        }, [first, id])
        // (A booklet that never came would be cut nowhere.)
        assert.ok(seen.ready && seen.alpha === 1 && seen.spread > 1 && seen.stood > 0.95 && seen.paper > 0.3, `${width}px ${id}: its booklet has opened, and pages have stood up (${JSON.stringify(seen)})`)
        assert.ok(Math.abs(seen.below) < 3, `${width}px: ${id} lies right under the open bar of ${first} (${seen.below.toFixed(1)} px)`)
        assert.ok(seen.over < 1, `${width}px ${id}: its booklet has no room behind that bar (${seen.over.toFixed(1)} px)`)
        assert.ok(seen.most <= 6, `${width}px ${id}: no page is cut there (alpha ${seen.most})`)
        assert.deepEqual(errors, []); out.push(`${width}: ${id} under ${first}, alpha ${seen.most}`)
      } finally { await browser.close() }
    }
    return out.join(", ")
  },

  // What does not send a booklet away: another size of the window, or a page that has come to lie still under the hand
  // after a project closed, once the wheel has turned.
  async stays(engine) {
    const { browser, page, errors } = await open(engine, "#graphic", { width: 1440, height: 900 })
    try {
      const id = "hohhot", at = await centre(page, id), state = () => page.evaluate((id) => window.__books.cardTest.state(window.__card(id)), id)
      await rest(page, at); await until(page, (id) => window.__books.cardTest.state(window.__card(id))?.spread > 0, id)
      await page.evaluate(() => { window.__alone = true })
      for (const size of [{ width: 1440, height: 840 }, { width: 1400, height: 840 }]) {
        const was = await state(); await page.setViewportSize(size); await sleep(60); const now = await state(), off = await page.evaluate((id) => window.__lies(id), id)
        assert.ok(now && now.spread >= was.spread && !now.leaving, `${size.width} x ${size.height}: the booklet is still open (${JSON.stringify(now)})`)
        assert.ok(off && Math.max(...off.map(Math.abs)) < 3, `${size.width} x ${size.height}: and lies on its card (head, foot, sides: ${off?.map((v) => v.toFixed(1))} px off)`)
      }
      // (Once the page lies still again the loader looks for the hand: until then nothing is said.)
      await page.evaluate(() => new Promise((r) => setTimeout(r, 1000)))
      const goes = await state(); assert.ok(goes?.spread > 0 && !goes.leaving, `and goes on (${JSON.stringify(goes)})`)
      await page.evaluate(() => { window.__alone = false }); await page.setViewportSize({ width: 1440, height: 900 }); await page.mouse.move(5, 5); await until(page, () => !window.__books.liveCards().length)
      // A project opened and closed again under a hand that lies still: what comes to lie under it stays shut. The wheel
      // counts as a movement, and so does a way the hand goes while the project closes (more than it trembles).
      const opened = []
      for (const how of ["trembles", "wheel", "way"]) {
        const again = await centre(page, id); await page.mouse.move(...again); await page.mouse.down(); await page.mouse.up()
        await until(page, (id) => window.__card(id).dataset.projectPreviewReady === "true", id); await sleep(300)
        await page.keyboard.press("Escape"); await page.waitForFunction(() => document.documentElement.dataset.projectPreviewTransition || document.documentElement.dataset.projectPreviewScrollMotion, null, { timeout: 3000, polling: "raf" }).catch(() => {})
        if (how === "trembles") await page.mouse.move(again[0] + 2, again[1] + 1)
        if (how === "way") await page.mouse.move(again[0] + 20, again[1] + 6, { steps: 4 })
        await until(page, () => !document.querySelector(".is-project-preview") && !document.documentElement.dataset.projectPreviewTransition && !document.documentElement.dataset.projectPreviewScrollMotion); await sleep(900)
        const under = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest(".project-card[data-booklet]")?.dataset.booklet || null, again)
        assert.ok(under, "a booklet lies under the hand after the project closed")
        const open = () => page.evaluate(() => window.__books.liveCards().length)
        if (how !== "way") assert.equal(await open(), 0, `${how}: what comes to lie under a hand that lies still stays shut`)
        if (how === "wheel") await page.mouse.wheel(0, 4)
        if (how !== "trembles") { await until(page, () => window.__books.liveCards().length > 0, null, 6000); opened.push(how) }
        await page.mouse.move(5, 5); await until(page, () => !window.__books.liveCards().length)
      }
      assert.deepEqual(errors, [])
      return `through two other sizes of the window; after a project has closed a hand that lies still opens nothing, ${opened.join(" and ")} do`
    } finally { await browser.close() }
  },

  // Another width, and a zoom (Cmd +), under a hand that lies still on an open booklet. All the while it lies on its card,
  // and its frame is never empty. Is the card still under the hand, then it goes on, turns its next page, and has not set
  // off for home on the way; else it closes. Far down the front page and on the second card of a row, for that is where the page answers from
  // a store of places (performance-prelude.js). (30 Dec 2026, live for some hours: there the booklet was drawn thousands of
  // pixels away and its card stood empty; and after a zoom it shut under the hand.)
  async sizes(engine) {
    const { browser, page, errors } = await open(engine, "", { width: 1440, height: 900 }), out = []
    try {
      const [first, last] = await page.evaluate(() => [...document.querySelectorAll(".project-card[data-booklet]")].filter((card) => card.previousElementSibling?.matches(".project-card")).map((card) => [card.dataset.booklet, card.getBoundingClientRect().top + scrollY]).sort((a, b) => a[1] - b[1]).map(([id]) => id).filter((_, i, all) => i === 0 || i === all.length - 1))
      const state = (id) => page.evaluate((id) => window.__books.cardTest.state(window.__card(id)), id), goes = async (id) => (await state(id))?.leaving === false, says = async (id) => JSON.stringify(await state(id)), under = ([x, y]) => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest(".project-card")?.dataset.booklet ?? null, [x, y])
      // After another size the page lies still again in 0.7 s of its own time.
      const still = () => page.evaluate(() => new Promise((r) => setTimeout(r, 1500)))
      const opened = async (id, width, x = 0.5, y = 0.5) => {
        await page.evaluate(() => { window.__alone = false }); await page.mouse.move(4, 4); await until(page, () => !window.__books.liveCards().length)
        await page.setViewportSize({ width, height: 900 }); await sleep(800); await centre(page, id)
        const at = await page.evaluate(([id, x, y]) => { const box = window.__card(id).querySelector(".project-media").getBoundingClientRect(); return [Math.round(box.left + box.width * x), Math.round(box.top + box.height * y)] }, [id, x, y]), down = await page.evaluate(() => scrollY)
        assert.ok(id === last ? down > 1500 : down < 2, `${width}px: ${id} lies ${id === last ? "far down the page" : "at the top of the page"} (${down})`)
        await rest(page, at); await until(page, (id) => { const s = window.__books.cardTest.state(window.__card(id)); return s?.spread > 0 && !s.turning }, id)
        await page.evaluate(() => { window.__alone = true })
        return at
      }
      const changed = async (id, what, at, width, height = 900) => {
        // (Beside a window that got smaller the mouse really has left it.)
        const inside = at[0] < width && at[1] < height
        const { spread } = await state(id)
        await page.evaluate(([id, inside]) => { window.__alone = inside; window.__seen = window.__guard(id) }, [id, inside]); await page.setViewportSize({ width, height })
        // (Safari looks under the mouse once more a tenth of a second after a scroll. This one has just been told that the
        // mouse is elsewhere, and does not: so it is told again where it lies. At the top of the page nothing scrolls.)
        if (engine === "webkit" && inside && id === last) { await sleep(450); await page.mouse.move(...at) }
        await still()
        const stays = (await under(at)) === id
        if (!stays) await until(page, (id) => !window.__books.cardIsLive(window.__card(id)), id, 6000).catch(() => {})
        const seen = await page.evaluate(() => window.__seen()), going = await goes(id)
        assert.ok(seen.frames > 10 && seen.off < 2, `${what}: ${id} lies on its card all the while (${seen.off.toFixed(0)} px off, ${seen.frames} frames)`)
        assert.equal(seen.empty, 0, `${what}: the frame of ${id} is never empty (it was in ${seen.empty} of ${seen.frames} frames)`)
        if (stays) {
          assert.ok(going && !seen.leaves && !seen.gone && !seen.back, `${what}: with the hand still on it ${id} goes on, and did not set off for home (${going ? "" : "it has gone, "}${seen.leaves} frames on its way, ${seen.gone} without it, begun anew ${seen.back} times)`)
          const off = await page.evaluate((id) => window.__lies(id), id)
          assert.ok(off && Math.max(...off.map(Math.abs)) < 3, `${what}: its pages lie in its frame (head, foot, sides: ${off?.map((v) => v.toFixed(1))} px off)`)
          await until(page, ([id, spread]) => window.__books.cardTest.state(window.__card(id))?.spread > spread, [id, spread], 5000).catch(async () => assert.fail(`${what}: ${id} turns its next page (at ${spread} before, now ${await says(id)})`))
        } else assert.ok(!(await state(id)), `${what}: ${id} is not under the hand any more, and closes (${await says(id)}; under the hand: ${await under(at)})`)
        out.push(`${what} ${stays ? "goes on" : "closes"}`)
        return stays
      }
      const stayed = []
      for (const [from, to, x, what = ""] of [[1440, 900, 0.1], [1440, 900, 0.5, ", the hand beside the window"], [541, 700, 0.5], [1440, 1400, 0.5]]) stayed.push(await changed(last, `${from} > ${to}${what}`, await opened(last, from, x), to))
      assert.deepEqual(stayed, [false, false, true, true], "the hand is on the card after a small change, and not after two columns became one")
      // At the top of the page nothing scrolls, and Safari says nothing of a hand that lies still.
      // (Near the card's upper edge: taken for a zoom, this new width would put the hand above it.)
      assert.ok(await changed(first, "1440 > 1200 at the top", await opened(first, 1440, 0.3, 0.1), 1200), "after another width at the top the hand is on the card as well")
      // The hand leaves, the window gets another size, and the hand is back before the page lies still again: what was on its
      // way home is called back. (Back in time: a busy machine may need more than one try for that.)
      let away = Infinity
      for (let i = 0; i < 3 && away > 650; i++) {
        const at = await opened(last, 1440); await page.evaluate(() => { window.__away = null; addEventListener("resize", () => { const from = performance.now(); addEventListener("pointermove", () => { window.__away = performance.now() - from }, true) }, { once: true }) })
        await page.mouse.move(4, 4); await page.setViewportSize({ width: 1400, height: 900 })
        await rest(page, at); away = (await page.evaluate(() => window.__away)) ?? Infinity
      }
      assert.ok(away < 650, `the hand is back before the page lies still again (${Math.round(away)} ms after the new size: this machine is too slow for that)`)
      await still(); assert.ok(await goes(last), `${last} is called back by a hand that was away for a moment as the window changed (${await says(last)})`)
      out.push("a hand that was away for a moment calls it back")
      // A zoom: the window is as large as before but counts as fewer pixels, and the hand lies where it lay on the glass,
      // which has another number now. Nobody tells the page; at its top, where nothing scrolls, Safari says nothing at all.
      // (Here the mouse stands there from the first, and the page is told the place from before by the last step before it.)
      // With Ctrl and the wheel, on Windows, the page is told of the wheel by the new numbers, and then of the new size.
      const k = 1.25
      for (const [id, x, y, what, stays, wheel] of [
        [last, 0.8, 0.62, "a zoom to 125 % far down", true], [first, 0.8, 0.62, "a zoom to 125 % at the top", true],
        [first, 0.8, 0.05, "a zoom that takes the card from under the hand", false], [first, 0.8, 0.3, "a zoom by Ctrl and the wheel", true, true],
      ]) {
        const was = await opened(id, 1440, x, y), now = was.map((v) => Math.round(v / k))
        if (stays) assert.equal(await under(now), id, `${what}: before it the mouse is on ${id} as well`)
        await page.mouse.move(...now)
        await page.evaluate(([id, [x, y], wheel]) => {
          window.__outer = ["outerWidth", "outerHeight"].map((name) => [name, Object.getOwnPropertyDescriptor(window, name)])
          for (const [name] of window.__outer) { const size = window[name]; Object.defineProperty(window, name, { configurable: true, get: () => size }) }
          window.__card(id).querySelector(".project-media > img").dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: x, clientY: y }))
          if (wheel) addEventListener("resize", () => dispatchEvent(new WheelEvent("wheel", { ctrlKey: true, clientX: wheel[0], clientY: wheel[1] })), { capture: true, once: true })
        }, [id, was, wheel ? now : null])
        // (Near the edge of the card the page may think it left for a moment, between those two places.)
        await sleep(400); assert.ok(await goes(id), `${what}: before it ${id} is open under the hand (${await says(id)})`)
        assert.equal(await changed(id, what, now, Math.round(1440 / k), Math.round(900 / k)), stays, `${what}: the mouse is ${stays ? "on the same card" : "beside it"} after it`)
        if (stays) {
          if (!wheel) assert.notEqual(await under(was), id, `${what}: where the hand was by its old numbers that card is not now`)
          await page.mouse.move(now[0] + 3, now[1] + 1); await sleep(300); assert.ok(await goes(id), `${what}: nor does the next step of the hand send it away (${await says(id)})`)
        }
        // (The window is as large as it says again.)
        await page.evaluate(() => { for (const [name, own] of window.__outer) if (own) Object.defineProperty(window, name, own); else delete window[name] })
      }
      await page.mouse.move(4, 4); await until(page, () => !window.__books.liveCards().length)
      assert.deepEqual(errors, [])
      return `${last} and ${first}, each second in its row: ${out.join(", ")}`
    } finally { await browser.close() }
  },

  // `room` once more, with a pointer that cannot make up its mind: gone and back while the book
  // closes, and gone during the turn that takes the whole book along.
  mind(engine) { return audits.room(engine, true) },

  // All round a cover nothing comes or goes in one frame as booklet and picture change
  // places. They differ by a pixel there; on a dark cover that is a line on the page.
  // (On 30 Dec the first row of every cover jumped, live, and no other part saw it.)
  async edges(engine) {
    const { browser, page, errors } = await open(engine, "#graphic", { dpr: 2 }), out = []
    try {
      // (In a hurry as well: a third booklet is asked for while two are still out, and nothing is laid over them.)
      for (const [id, close] of [["offscreen", "close"], ["hohhot", "close"], ["offscreen", "hurry"], ["specimen", "hurry"], ["hohhot", "hurry"]]) {
        await centre(page, id)
        const box = await page.evaluate((id) => { const img = window.__card(id).querySelector(".project-media > img"), r = img.getBoundingClientRect(), w = r.height * img.naturalWidth / img.naturalHeight; return [r.left + (r.width - w) / 2, r.top, w, r.height] }, id)
        const clip = { x: Math.floor(box[0]) - 6, y: Math.floor(box[1]) - 6, width: Math.ceil(box[2]) + 14, height: Math.ceil(box[3]) + 14 }
        // Of every line of pixels within 5 px of an edge: its mean change since the frame before.
        const look = async () => page.evaluate(async ({ shot, at: [l, t, r, b] }) => {
          const image = new Image(); image.src = `data:image/png;base64,${shot}`; await image.decode()
          const c = document.createElement("canvas"), W = c.width = image.width, H = c.height = image.height
          const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(image, 0, 0)
          const now = g.getImageData(0, 0, W, H).data, was = window.__seen; window.__seen = now
          if (!was) return [0, 0, 0, 0]
          const most = (at, from, to, down) => { let worst = 0; for (let k = at - 10; k < at + 10; k++) { let sum = 0; for (let q = from + 40; q < to - 40; q++) { const o = (down ? k * W + q : q * W + k) * 4; sum += Math.abs(now[o] - was[o]) + Math.abs(now[o + 1] - was[o + 1]) + Math.abs(now[o + 2] - was[o + 2]) } worst = Math.max(worst, sum / 3 / (to - from - 80)) } return worst }
          return [most(t, l, r, true), most(r, t, b, false), most(b, l, r, true), most(l, t, b, false)]
        }, { shot: (await page.screenshot({ clip })).toString("base64"), at: [box[0] - clip.x, box[1] - clip.y, box[0] + box[2] - clip.x, box[1] + box[3] - clip.y].map((v) => Math.round(v * 2)) })
        const step = (what) => page.evaluate(async ([id, what]) => {
          const { openCard, closeCard, holdCard, cardTest } = window.__books, card = window.__card(id)
          if (what === "open") {
            window.__seen = null; cardTest.hold(true); openCard(card); holdCard(card)
            for (let i = 0; i < 400 && !cardTest.state(card).ready; i++) { cardTest.advance(1 / 60); await new Promise((r) => setTimeout(r, 15)) }
          } else if (what) closeCard(card, { quick: what === "hurry" })
          else cardTest.advance(1 / 60)
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          return cardTest.state(card)
        }, [id, what])
        const film = []
        await step("open"); await look()
        for (let i = 0; i < 20; i++) { await step(); film.push(await look()) }
        assert.deepEqual(await page.evaluate((id) => { const { alpha, picture } = window.__books.cardTest.state(window.__card(id)); return [alpha, picture] }, id), [1, false], `${id}: the booklet is there, its picture gone`)
        await step(close)
        for (let i = 0; i < 24; i++) { const state = await step(); film.push(await look()); if (!state) break }
        const worst = [0, 1, 2, 3].map((k) => Math.max(...film.map((edges) => edges[k])))
        assert.ok(worst.every((most) => most < 50), `${id}${close === "hurry" ? ", in a hurry" : ""}: no edge of it comes or goes in one frame (head, fore-edge, foot, spine: ${worst.map(Math.round)} levels at most)`)
        assert.equal(await page.evaluate((id) => { const card = window.__card(id); return [".project-media > img", ".card-spine", ".card-shadow"].map((q) => card.querySelector(q).style).map((style) => style.visibility + style.opacity + style.transition + style.clipPath).join("") }, id), "", `${id}: nothing is left behind on its picture`)
        out.push(`${id}${close === "hurry" ? " in a hurry" : ""} ${worst.map(Math.round).join("/")}`)
        await page.evaluate(() => window.__books.cardTest.hold(false))
      }
      assert.deepEqual(errors, [])
      return `head/fore-edge/foot/spine, most in one frame: ${out.join(", ")}`
    } finally { await browser.close() }
  },

  // The closed booklet looks like the picture it stands in for.
  async tone(engine) {
    const { browser, page, errors } = await open(engine, "#graphic", { dpr: 2 })
    try {
      const rows = await page.evaluate(async (ids) => {
        const { openCard, closeCard, cardTest } = window.__books, found = []
        cardTest.hold(true)
        for (const id of ids) {
          const card = window.__card(id), img = card.querySelector(".project-media > img")
          card.scrollIntoView({ block: "center", behavior: "instant" })
          await img.decode(); await new Promise((r) => setTimeout(r, 300))
          openCard(card)
          for (let i = 0; i < 400 && !cardTest.state(card).ready; i++) { cardTest.advance(1 / 60); await new Promise((r) => setTimeout(r, 15)) }
          cardTest.advance(0.12)
          const canvas = card.querySelector(".card-book"), box = canvas.getBoundingClientRect(), r = img.getBoundingClientRect(), k = canvas.width / box.width
          // Both at the size they are seen, then the mean of every 12 pixels square.
          const wide = r.height * img.naturalWidth / img.naturalHeight, x = r.left + (r.width - wide) / 2, W = Math.round(wide * k), H = Math.round(r.height * k), cell = 12
          const seen = (draw) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.fillStyle = "#f8f7f5"; g.fillRect(0, 0, W, H); draw(g); return g.getImageData(0, 0, W, H).data }
          const a = seen((g) => g.drawImage(img, 0, 0, W, H)), b = seen((g) => g.drawImage(canvas, -(x - box.left) * k, -(r.top - box.top) * k))
          let sum = 0, n = 0
          // Not the first tenth: there the booklet dips into its binding.
          for (let cy = cell; cy + cell * 2 < H; cy += cell) for (let cx = Math.round(W * 0.1); cx + cell * 2 < W; cx += cell) {
            const means = [0, 0, 0]
            for (let y = 0; y < cell; y++) for (let q = 0; q < cell; q++) { const o = ((cy + y) * W + cx + q) * 4; for (let i = 0; i < 3; i++) means[i] += a[o + i] - b[o + i] }
            sum += means.reduce((all, v) => all + Math.abs(v), 0) / 3 / cell ** 2; n++
          }
          found.push([id, sum / n])
          closeCard(card); cardTest.advance(3)
        }
        return found
      }, BOOKS)
      for (const [id, off] of rows) assert.ok(off < 5, `${id}: the booklet comes in the picture's own tones (${off.toFixed(1)} levels off)`)
      assert.deepEqual(errors, [])
      return rows.map(([id, off]) => `${id} ${off.toFixed(1)}`).join(", ") + " levels from the picture"
    } finally { await browser.close() }
  },

  // A click while a page is in the air: the row goes out with it, and it lands.
  async click(engine) {
    const { browser, page, errors } = await open(engine, "#graphic")
    try {
      const id = "hohhot", at = await centre(page, id)
      await rest(page, at)
      await until(page, (id) => { const s = window.__books.cardTest.state(window.__card(id)); return s?.turning && s.spread > 0 }, id)
      await page.evaluate((id) => {
        window.__copies = []
        const seen = () => { const copy = document.querySelector("body > .project-preview-source-layer .card-book"); if (copy) { const c = document.createElement("canvas"); c.width = 60; c.height = 40; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(copy, 0, 0, 60, 40); window.__copies.push([...g.getImageData(0, 0, 60, 40).data].reduce((a, b, i) => (a * 31 + b * (i % 97)) % 1000003, 7)) } requestAnimationFrame(seen) }
        seen()
      }, id)
      await page.mouse.down(); await page.mouse.up()
      await until(page, (id) => window.__card(id).classList.contains("is-project-preview"), id)
      const now = await page.evaluate((id) => ({ live: window.__books.liveCards().length, books: window.__card(id).querySelectorAll(".card-book").length, picture: window.__card(id).querySelector("img").style.visibility }), id)
      assert.deepEqual(now, { live: 0, books: 0, picture: "" }, "the bar's picture is its own")
      await until(page, () => document.querySelector(".project-card.is-project-preview")?.dataset.projectPreviewReady === "true")
      const copies = await page.evaluate(() => window.__copies)
      assert.ok(copies.length > 5 && new Set(copies).size > 3, `the page comes down in the copy (${new Set(copies).size} pictures in ${copies.length} frames)`)
      await sleep(300)
      assert.equal(await page.evaluate(() => document.querySelectorAll(".card-book").length), 0, "no canvas is left")
      // Closed with the hand where it is: the booklet waits until it has been away.
      await page.keyboard.press("Escape")
      await until(page, () => !document.querySelector(".project-card.is-project-preview") && !document.documentElement.dataset.projectPreviewTransition)
      await sleep(900)
      assert.equal(await page.evaluate(() => window.__books.liveCards().length), 0, "a still hand opens nothing after a project has closed")
      assert.deepEqual(errors, [])
      return "the open booklet goes out with its row, its page lands on the way"
    } finally { await browser.close() }
  },

  // From one booklet to the one beside it, and a click there at once: the row
  // goes out with two open booklets, each on its own card.
  async pair(engine) {
    const { browser, page, errors } = await open(engine, "#graphic")
    try {
      const left = "hohhot", right = "offscreen", at = await centre(page, left)
      // Both have a page in the air when the click comes: their clock is stopped
      // there. (On a slow machine the first may have closed by then: once more.)
      let both = false
      for (let i = 0; i < 4 && !both; i++) {
        await rest(page, at)
        await until(page, (id) => window.__books.cardTest.state(window.__card(id))?.spread > 0, left)
        await rest(page, await middle(page, right))
        both = await page.evaluate(([left, right]) => new Promise((resolve) => {
          const state = (id) => window.__books.cardTest.state(window.__card(id))
          const look = () => {
            if (!state(left)) resolve(false)
            else if (state(right)?.turning && state(left).turning) { window.__books.cardTest.hold(true); resolve(true) }
            else requestAnimationFrame(look)
          }
          look()
        }), [left, right])
        if (!both) { await page.mouse.move(at[0], 3); await until(page, () => !window.__books.liveCards().length) }
      }
      assert.ok(both, "two booklets of a row can be under way together")
      await page.evaluate(([left, right]) => {
        const log = window.__pair = { [left]: [], [right]: [] }, under = window.__under = [], small = document.createElement("canvas")
        small.width = 40; small.height = 30
        const paint = small.getContext("2d", { willReadFrequently: true })
        const look = () => {
          for (const id of [left, right]) {
            const copy = document.querySelector(`body > .project-preview-source-layer [data-booklet="${id}"] > .card-book`)
            if (!copy) continue
            // The picture was on its way from under the booklet as the row was copied: half of it stayed there, and was
            // seen as the book moved over (30 Dec 2026, live for some hours).
            for (const node of copy.parentElement.querySelectorAll(":scope > .project-media > :is(img, .card-spine)")) if (getComputedStyle(node).visibility !== "hidden") under.push(`${id} ${node.tagName} ${getComputedStyle(node).opacity}`)
            paint.clearRect(0, 0, 40, 30); paint.drawImage(copy, 0, 0, 40, 30)
            const { data } = paint.getImageData(0, 0, 40, 30)
            let red = 0, sum = 0
            for (let i = 0; i < data.length; i += 4) { red += data[i] - (data[i + 1] + data[i + 2]) / 2; sum = (sum * 31 + data[i] + data[i + 1] * 3 + data[i + 3]) % 1000003 }
            log[id].push([red / 1200, sum])
          }
          requestAnimationFrame(look)
        }
        look()
      }, [left, right])
      await page.mouse.down(); await page.mouse.up()
      await until(page, (id) => window.__card(id).classList.contains("is-project-preview"), right)
      await page.evaluate(() => window.__books.cardTest.hold(false))
      await until(page, (id) => window.__card(id).dataset.projectPreviewReady === "true", right)
      const seen = await page.evaluate(() => window.__pair)
      assert.deepEqual(await page.evaluate(() => [...new Set(window.__under)].slice(0, 4)), [], "nothing is left under the booklets in the copied row")
      // OFF SCREEN is the red one.
      const redness = (id) => seen[id].map(([red]) => red), pictures = (id) => new Set(seen[id].map(([, sum]) => sum)).size
      assert.ok(seen[left].length > 5 && seen[right].length > 5, `both cards of the row go out with their booklets (${seen[left].length}, ${seen[right].length} frames)`)
      assert.ok(Math.max(...redness(left)) < 6, `the other card keeps its own book (${Math.max(...redness(left)).toFixed(0)})`)
      assert.ok(Math.min(...redness(right)) > 12, `and so does the clicked one (${Math.min(...redness(right)).toFixed(0)})`)
      assert.ok(pictures(right) > 3 && pictures(left) > 3, `what is in the air comes down on both (${pictures(right)}, ${pictures(left)} pictures)`)
      assert.deepEqual(await page.evaluate(() => [window.__books.liveCards().length, document.querySelectorAll(".card-book").length]), [0, 0], "no canvas is left")
      assert.deepEqual(errors, [])
      return `each goes on in its own copy, ${pictures(left)} and ${pictures(right)} pictures`
    } finally { await browser.close() }
  },

  // Clicked while it is closing, the opening called off, the hand gone: the
  // booklet still gets home, and a category can still be chosen.
  async undo(engine) {
    const { browser, page, errors } = await open(engine, "#graphic")
    try {
      const id = "hohhot", at = await centre(page, id)
      await rest(page, at)
      await until(page, (id) => window.__books.cardTest.state(window.__card(id))?.spread > 0, id)
      await page.mouse.move(at[0], 3)
      await sleep(120)
      await page.mouse.move(at[0], at[1])
      await page.mouse.down(); await page.mouse.up()
      await page.keyboard.press("Escape")
      await page.mouse.move(at[0], 3)
      await until(page, () => !document.documentElement.dataset.projectPreviewTransition && !document.documentElement.dataset.projectPreviewScrollMotion && !document.querySelector(".project-card.is-project-preview"))
      await until(page, () => !window.__books.liveCards().length && !document.querySelector(".card-book"), null, 5000)
      // One single step onto a card, and rest.
      await page.mouse.move(at[0], at[1])
      await until(page, (id) => window.__books.cardIsLive(window.__card(id)), id, 4000)
      assert.deepEqual(errors, [])
      return "a called-off click leaves nothing behind, one step onto the card opens it again"
    } finally { await browser.close() }
  },

  // A card shown as dots: colour, booklet, picture, dots, in this order.
  async dots(engine) {
    const { browser, page, errors } = await open(engine, "#game")
    try {
      const id = "pitchfork", at = await centre(page, id)
      await sleep(900)
      await page.evaluate(() => window.__shades())
      await page.evaluate((id) => {
        const card = window.__card(id), log = window.__order = []
        const look = () => {
          const now = card.querySelector(".card-book") ? "booklet" : card.hasAttribute("data-active-color-return") ? "to dots" : card.hasAttribute("data-active-color-motion") ? "to colour" : card.classList.contains("is-muted-restore-intent") ? "colour" : "dots"
          if (log.at(-1) !== now) log.push(now)
          requestAnimationFrame(look)
        }
        look()
      }, id)
      const ways = {
        "the hand goes": () => page.mouse.move(at[0], 3),
        // Carried away from under a hand that lies still.
        "a scroll": async () => { for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 130); await sleep(30) } },
      }
      const out = []
      for (const [way, leave] of Object.entries(ways)) {
        await page.evaluate(() => { window.__order.length = 0 })
        await rest(page, await centre(page, id))
        await until(page, (id) => window.__books.cardTest.state(window.__card(id))?.spread > 0, id)
        await leave()
        await until(page, (id) => !window.__books.cardIsLive(window.__card(id)), id)
        await until(page, (id) => { const c = window.__card(id); return !c.hasAttribute("data-active-color-return") && !c.hasAttribute("data-active-color-motion") && !c.classList.contains("is-muted-restore-intent") }, id)
        await sleep(200)
        const order = (await page.evaluate(() => [...window.__order])).filter((name, i, all) => !(name === "to colour" && all[i - 1] === "to dots"))
        const book = order.indexOf("booklet")
        assert.ok(book > 0 && order.slice(0, book).includes("to colour") && order.slice(book + 1).includes("to dots") && !order.slice(book + 1, order.indexOf("to dots", book)).includes("dots"), `${way}: colour first, then the booklet, then home, then dots (${order.join(" > ")})`)
        assert.equal(order.at(-1), "dots")
        out.push(`${way}: ${order.join(" > ")}`)
        await page.mouse.move(at[0], 3)
        await sleep(700)
      }
      await together(page)
      assert.deepEqual(errors, [])
      return out.join("; ")
    } finally { await browser.close() }
  },

  // A category chosen while a booklet is open waits until it has closed.
  async category(engine) {
    const { browser, page, errors } = await open(engine, "#graphic")
    try {
      const id = "hohhot", at = await centre(page, id)
      await rest(page, at)
      await until(page, (id) => window.__books.cardTest.state(window.__card(id))?.spread > 0, id)
      await page.evaluate(() => window.__shades())
      const choose = (name) => page.evaluate((name) => new Promise((resolve) => {
        const catalog = document.querySelector(".catalog"), t0 = performance.now()
        new MutationObserver((_, self) => { if (catalog.dataset.filterPhase) { self.disconnect(); resolve({ live: document.querySelectorAll(".card-book").length, after: Math.round(performance.now() - t0) }) } }).observe(catalog, { attributes: true, attributeFilter: ["data-filter-phase"] })
        document.querySelector(`.nav-item[data-nav-category="${name}"]`).click()
        setTimeout(() => resolve({ live: document.querySelectorAll(".card-book").length, after: Infinity }), 6000)
      }), name)
      // A hand that comes back to the closing card, and stays on it.
      await page.mouse.move(at[0], 3)
      const seen = choose("game")
      for (let i = 0; i < 8; i++) { await page.mouse.move(at[0] + i, at[1]); await sleep(40) }
      const { live, after } = await seen
      assert.ok(after < 1500, `the catalogue does not wait long (${after} ms)`)
      assert.equal(live, 0, "no booklet is on a card when the snow begins")
      await until(page, () => !document.querySelector(".catalog").dataset.filterPhase)
      assert.equal(await page.evaluate(() => document.querySelector(".catalog").dataset.activeFilter), "game")
      // From a dotted card that is in colour: it is dots again by the time it leaves.
      await page.mouse.move(at[0], 3)
      await rest(page, await centre(page, id))
      await until(page, (id) => window.__books.cardTest.state(window.__card(id))?.spread > 0, id)
      const dotted = page.evaluate((id) => new Promise((resolve) => {
        const card = window.__card(id), look = () => { if (document.querySelector(".catalog").dataset.filterPhase) resolve(card.classList.contains("is-muted-restore-intent") || card.hasAttribute("data-active-color-return")); else requestAnimationFrame(look) }
        look()
      }), id)
      await choose("interaction")
      assert.equal(await dotted, false, "a dotted card leaves from its dots")
      await until(page, () => !document.querySelector(".catalog").dataset.filterPhase)
      assert.equal(await page.evaluate(() => document.querySelectorAll(".card-book").length + document.querySelectorAll("[data-filter-waits]").length), 0, "nothing is left behind")
      await together(page)
      assert.deepEqual(errors, [])
      return `closed first, the category followed after ${after} ms, also under a hand that came back`
    } finally { await browser.close() }
  },

  // No motion where none is wanted, and none for a finger.
  async quiet(engine) {
    const still = await open(engine, "#graphic", { reducedMotion: "reduce" })
    try {
      await rest(still.page, await centre(still.page, "hohhot"))
      await sleep(900)
      assert.equal(await still.page.evaluate(() => document.querySelectorAll(".card-book").length), 0, "reduced motion: the cover stays a picture")
      assert.deepEqual(still.errors, [])
    } finally { await still.browser.close() }
    const phone = await open(engine, "#graphic", { width: 390, height: 844, hasTouch: true })
    let fingerFirst = false
    try {
      const [x, y] = await centre(phone.page, "hohhot")
      await phone.page.evaluate(([x, y]) => { const target = document.elementFromPoint(x, y); for (const pointerType of ["mouse", "pen", "touch"]) for (const type of ["pointerover", "pointerenter", "pointerdown"]) target.dispatchEvent(new PointerEvent(type, { bubbles: true, view: window, pointerType, buttons: 1, clientX: x, clientY: y })) }, [x, y])
      await sleep(700)
      const books = () => phone.page.evaluate(() => document.querySelectorAll(".card-book").length)
      assert.equal(await books(), 0, "a finger opens no booklet")
      // A finger leaves a mouse behind that is not there. It lies still, on the glass or (iPhones) on the page that is scrolled,
      // and is spoken of again when something else comes to lie under it. One that has moved on both is real: a tablet has one.
      // (invert-cursor.js says which it is, 1.2 s after the finger; not on a device that is used with a mouse first.)
      const says = (type, pointerType, at) => phone.page.evaluate(([x, y, type, pointerType]) => { document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(type, { bubbles: true, view: window, pointerType, clientX: x, clientY: y })) }, [...at, type, pointerType])
      const finger = async (at) => { await says("pointerover", "touch", at); await phone.page.evaluate(() => { const touch = { identifier: 1, target: document.body, clientX: 1, clientY: 1, pageX: 1, pageY: 1 }; for (const type of ["touchstart", "touchend"]) dispatchEvent(Object.assign(new Event(type), { touches: type === "touchstart" ? [touch] : [], changedTouches: [touch] })) }); await says("pointerup", "touch", at); await sleep(1300) }
      const leftBehind = async (at, where) => { await says("pointerover", "mouse", at); await says("pointermove", "mouse", at); await sleep(900); assert.equal(await books(), 0, `nor does the mouse that a finger leaves behind (${where})`) }
      fingerFirst = await phone.page.evaluate(() => !matchMedia("(hover: hover) and (pointer: fine)").matches)
      if (fingerFirst) {
        await finger([x, y]); await leftBehind([x, y], "at its place"); await leftBehind([x, y], "at its place, later")
        await finger([x, 40]); await leftBehind([x, y], "after another tap that leaves none")
        await phone.page.evaluate(() => scrollBy({ top: 40, behavior: "instant" })); await sleep(300)
        await leftBehind([x, y - 40], "scrolled away with the page"); await leftBehind([x, y], "under which the page was scrolled")
      }
      await phone.page.mouse.move(x - 60, y); await phone.page.mouse.move(x - 30, y, { steps: 3 }); await until(phone.page, () => document.querySelectorAll(".card-book").length > 0)
      assert.deepEqual(phone.errors, [])
    } finally { await phone.browser.close() }
    return `a plain picture with reduced motion, under a finger, under a pencil that presses${fingerFirst ? ", and under the mouse that a finger leaves behind" : ""}; a real mouse opens it`
  },
}

// Of a comparison only the lines that differ.
const says = (error) => { const lines = error.message.replace(/\x1b\[\d+m/g, "").split("\n").filter((line) => line.trim()), diff = lines.indexOf("+ actual - expected") + 1; return [...lines.slice(0, diff), ...lines.slice(diff).filter((line) => !diff || /^[+-]/.test(line))].slice(0, 8).join(" ") }
let failed = 0
try {
  for (const engine of engines) for (const part of parts) {
    if (engine === "webkit" && (part === "room" || part === "mind")) { console.log(`SKIP ${engine} ${part}: the geometry is Chromium's, and is read slowly there`); continue }
    const from = Date.now()
    try { console.log(`PASS ${engine} ${part}: ${await audits[part](engine)} (${((Date.now() - from) / 1000).toFixed(0)} s)`) } catch (error) { failed += 1; console.error(`FAIL ${engine} ${part}: ${says(error)}`) }
  }
} finally { server?.kill() }
process.exit(failed ? 1 : 0)

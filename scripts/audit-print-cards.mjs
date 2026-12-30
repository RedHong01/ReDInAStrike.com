// The booklets on the catalogue's cards (src/print-card.js, print-mockup-entry.js):
// no ground behind the cover, and a booklet that opens in the cover's place while
// a mouse rests on it.
//
//   npm run audit:print-cards
//   npm run audit:print-cards -- --parts=hover,click --engines=webkit
//   BASE=http://127.0.0.1:5173     the one that is always running
//
// Parts: ground, fit, shadow, edges, hover, end, home, room, mind, tone, click, pair, undo,
// dots, category, quiet. They
// do not depend on each other, so they can run side by side, each in a process of its
// own; that is also the fastest way.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { printPublications } from "../src/print-mockup-data.js"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const flag = (name, fallback) => (process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] || fallback).split(",")
const parts = flag("parts", "ground,fit,shadow,edges,hover,end,home,room,mind,tone,click,pair,undo,dots,category,quiet"), engines = flag("engines", "chromium,webkit")
const BOOKS = Object.keys(printPublications).filter((id) => printPublications[id].preview)
// Where a booklet lies on its back cover. A wrapper is a leaf of its own at each end.
const lastSpread = (id) => printPublications[id].pages.length / 2 + (printPublications[id].wrapper ? 2 : 0)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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
  const browser = engine === "webkit" ? await playwright.webkit.launch() : await playwright.chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] })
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
const until = (page, check, id, timeout = 15000) => page.waitForFunction(check, id, { timeout })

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
        for (let i = 0; i < 11; i++) { await step(); film.push(await look()) }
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
        for (const [id, last] of ids) for (const [from, quick] of [["first", false], ["back", false], ["cover", false], ["first", true], ["back", true]]) {
          const card = window.__card(id), state = () => cardTest.state(card)
          card.scrollIntoView({ block: "center", behavior: "instant" }); await wait(300)
          openCard(card)
          // (Or while its cover is still going over: the hand takes that back from where it is.)
          for (let i = 0; from === "cover" && i < 400 && !(state().theta > 1.9); i++) { cardTest.advance(1 / 60); await wait(8) }
          for (let i = 0; from !== "cover" && i < 5000 && !(state().spread === last || (from === "first" && state().spread > 0 && !state().turning && !state().gliding)); i++) { cardTest.advance(1 / 60); if (i % 4 === 0) await wait(8) }
          for (let i = 0; from !== "cover" && i < 200 && (state().turning || state().gliding); i++) cardTest.advance(1 / 60)
          closeCard(card, { quick: quick && from === "first" })
          // Asked to hurry only when it is on its way already: the book hurries with its pages.
          if (quick && from === "back") { cardTest.advance(0.3); closeCard(card, { quick }) }
          // The angle still to go, whichever way it is counted.
          const left = () => { const now = state(); return now?.turning ? (from === "cover" ? now.theta : Math.PI - now.theta) : null }
          let seconds = 0, before = null, fastest = 0, back = 0
          while (state() && seconds < 5) {
            cardTest.advance(1 / 60); seconds += 1 / 60
            const now = left()
            // (One that is just going over needs a moment to turn round.)
            if (now !== null && before !== null && (from !== "cover" || seconds > 0.2)) { fastest = Math.max(fastest, (before - now) * 60 * 180 / Math.PI); back = Math.max(back, now - before) }
            before = now
          }
          found.push({ id, from, quick, seconds, fastest, back })
        }
        return found
      }, BOOKS.map((id) => [id, lastSpread(id)]))
      // There is an angle for every moment of it, and it only grows. (A hair past the end there was none: a
      // booklet that was asked at just that moment never got home.)
      const curve = await page.evaluate(() => { const { closing } = window.__books.cardTest; let last = 0, wrong = 0; for (let i = 0; i <= 2e6; i++) { const angle = closing(i < 1e6 ? i / 1e6 : 0.99 + (i - 1e6) / 1e8); if (i === 1e6) last = angle; if (!(angle >= last - 1e-6)) wrong++; last = angle } return wrong })
      assert.equal(curve, 0, "an angle for every moment of the way home")
      for (const { id, from, quick, seconds, fastest, back } of rows) {
        const what = `${id}, from its ${{ back: "back cover", first: "first spread", cover: "cover, half open" }[from]}${quick ? ", in a hurry" : ""}`
        assert.ok(back < 0.01, `${what}: it never goes back on its way`)
        if (quick) assert.ok(seconds < 0.8, `${what}: home at once (${seconds.toFixed(2)} s)`)
        else assert.ok(fastest < 240 && seconds > (from === "cover" ? 0.6 : 1) && seconds < 1.8, `${what}: closed calmly (${seconds.toFixed(2)} s, ${fastest.toFixed(0)} degrees a second at most)`)
      }
      assert.deepEqual(errors, [])
      const calm = rows.filter((row) => !row.quick)
      return `home in ${Math.min(...calm.map((r) => r.seconds)).toFixed(2)} to ${Math.max(...calm.map((r) => r.seconds)).toFixed(2)} s, ${Math.max(...calm.map((r) => r.fastest)).toFixed(0)} degrees a second at most; ${Math.max(...rows.filter((r) => r.quick).map((r) => r.seconds)).toFixed(2)} s in a hurry`
    } finally { await browser.close() }
  },

  // A real mouse: it opens, turns its pages, closes, and leaves nothing behind.
  async hover(engine) {
    const { browser, page, errors } = await open(engine, "#graphic"), out = []
    try {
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
    const out = await Promise.all(BOOKS.map(async (id) => {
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
    }))
    return out.join("; ")
  },

  // A lifted page and its shadow stay between the rules and inside the card: the
  // canvas ends there. From the first page to the back cover, and home from there; and
  // when the pointer leaves early.
  async room(engine, mind = false) {
    const out = []
    await Promise.all([[1024, 700], [1512, 860], [2560, 1300], [834, 1112]].map(async ([width, height]) => {
      const { browser, page } = await open(engine, "#graphic", { width, height })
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
        out.push(`${width}: ${[1, 2, 3].map((n) => Math.max(...worst.map((w) => w[n]))).join("/")}`)
      } finally { await browser.close() }
    }))
    return `strongest alpha at the canvas's upper/lower/side edges, of 255: ${out.join("  ")}`
  },

  // The same, with a pointer that cannot make up its mind: gone and back while the book
  // closes, and gone during the turn that takes the whole book along.
  mind(engine) { return audits.room(engine, true) },

  // All round a cover nothing comes or goes in one frame as booklet and picture change
  // places. They differ by a pixel there; on a dark cover that is a line on the page.
  // (On 30 Dec the first row of every cover jumped, live, and no other part saw it.)
  async edges(engine) {
    const { browser, page, errors } = await open(engine, "#graphic", { dpr: 2 }), out = []
    try {
      for (const id of ["offscreen", "hohhot"]) {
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
          } else if (what === "close") closeCard(card)
          else cardTest.advance(1 / 60)
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          return cardTest.state(card)
        }, [id, what])
        const film = []
        await step("open"); await look()
        for (let i = 0; i < 20; i++) { await step(); film.push(await look()) }
        assert.deepEqual(await page.evaluate((id) => { const { alpha, picture } = window.__books.cardTest.state(window.__card(id)); return [alpha, picture] }, id), [1, false], `${id}: the booklet is there, its picture gone`)
        await step("close")
        for (let i = 0; i < 24; i++) { const state = await step(); film.push(await look()); if (!state) break }
        const worst = [0, 1, 2, 3].map((k) => Math.max(...film.map((edges) => edges[k])))
        assert.ok(worst.every((most) => most < 50), `${id}: no edge of it comes or goes in one frame (head, fore-edge, foot, spine: ${worst.map(Math.round)} levels at most)`)
        assert.equal(await page.evaluate((id) => { const card = window.__card(id); return [".project-media > img", ".card-spine", ".card-shadow"].map((q) => card.querySelector(q).style).map((style) => style.visibility + style.opacity + style.transition + style.clipPath).join("") }, id), "", `${id}: nothing is left behind on its picture`)
        out.push(`${id} ${worst.map(Math.round).join("/")}`)
        await page.evaluate(() => window.__books.cardTest.hold(false))
      }
      assert.deepEqual(errors, [])
      return `head/fore-edge/foot/spine, most in one frame: ${out.join(", ")}`
    } finally { await browser.close() }
  },

  // The closed booklet looks like the picture it stands in for.
  async tone(engine) {
    const { browser, page } = await open(engine, "#graphic", { dpr: 2 })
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
        const log = window.__pair = { [left]: [], [right]: [] }, small = document.createElement("canvas")
        small.width = 40; small.height = 30
        const paint = small.getContext("2d", { willReadFrequently: true })
        const look = () => {
          for (const id of [left, right]) {
            const copy = document.querySelector(`body > .project-preview-source-layer [data-booklet="${id}"] > .card-book`)
            if (!copy) continue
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
    } finally { await still.browser.close() }
    const phone = await open(engine, "#graphic", { width: 390, height: 844, hasTouch: true })
    try {
      const [x, y] = await centre(phone.page, "hohhot")
      await phone.page.evaluate(([x, y]) => { const target = document.elementFromPoint(x, y); for (const type of ["pointerover", "pointerenter", "pointerdown"]) target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch", clientX: x, clientY: y })) }, [x, y])
      await sleep(700)
      assert.equal(await phone.page.evaluate(() => document.querySelectorAll(".card-book").length), 0, "a finger opens no booklet")
    } finally { await phone.browser.close() }
    return "a plain picture with reduced motion and under a finger"
  },
}

let failed = 0
try {
  for (const engine of engines) for (const part of parts) {
    if (engine === "webkit" && (part === "room" || part === "mind")) continue // the same geometry, read slowly
    const from = Date.now()
    try { console.log(`PASS ${engine} ${part}: ${await audits[part](engine)} (${((Date.now() - from) / 1000).toFixed(0)} s)`) } catch (error) { failed += 1; console.error(`FAIL ${engine} ${part}: ${error.message.split("\n").slice(0, 3).join(" ")}`) }
  }
} finally { server?.kill() }
process.exit(failed ? 1 : 0)

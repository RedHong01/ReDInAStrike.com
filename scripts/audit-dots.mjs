// The rules of the cards that are shown as dots (Red, 2026-12-28), see
// MOTION_SYSTEM_SPEC.md, section 3:
//
//   1. A card of dots shows its colours only while the pointer is on it, or, for
//      whoever goes from card to card with the Tab key, the focus. The page can
//      move as it likes, it lights nothing.
//   2. How much of the dots is gone near the header, under a pinned bar and near
//      the window's lower edge depends on where they are, now. A card that turns
//      back to dots comes back as its place asks, and nothing follows.
//   3. One motion at a time, and none of them jumps.
//   4. The dots of a picture are those of the picture as it stands in its card now,
//      also when the window has taken another width.
//
//   npm run audit:dots                      both engines, phone to desktop
//   npm run audit:dots -- --engines=webkit --sizes=1512x850 --only=scroll,return
//   (The site has one local server, 5173. To check another version, answer its files
//   with page.route() from `git show <commit>:<path>`, as `--self-test` does with its own.)
//   npm run audit:dots -- --trace=myfridge  what one card (or `all`) goes through
//   npm run audit:dots -- --self-test       breaks the rules on purpose, one by
//                                           one, and has to find every one of them
//
// The page's clock is stepped by hand, one frame at a time: a busy machine makes
// this slower, never different.
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const args = process.argv.slice(2)
const flag = (name, fallback) => (args.find((arg) => arg.startsWith(`--${name}=`))?.split("=")[1] || fallback).split(",")
const origin = args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173"
const selfTest = args.includes("--self-test")
const engines = flag("engines", selfTest ? "webkit" : "chromium,webkit")
const sizes = flag("sizes", selfTest ? "1512x850" : "390x844,1024x768,1512x850,2000x1037").map((size) => size.split("x").map(Number))
const only = flag("only", "")[0] ? flag("only", "") : null

// How many of the dots may be missing or too many where they thin out (the noise
// makes up to a tenth of it where a picture has only a few), and how much of a
// card may change between two frames.
const OFF = 0.15
const JUMP = 0.1
// Half way between colour and dots the noise of the motion comes on top.
const OFF_ON_THE_WAY = 0.22

/* ---------- in the page ---------- */

function instruments() {
  const clock = (window.__clock = { on: false, now: 0, frames: [], timers: [], id: 1e6 })
  const now = performance.now.bind(performance)
  const real = (window.__real = { raf: requestAnimationFrame.bind(window), caf: cancelAnimationFrame.bind(window), set: setTimeout.bind(window), clear: clearTimeout.bind(window) })
  performance.now = () => (clock.on ? clock.now : now())
  window.requestAnimationFrame = (run) => {
    if (!clock.on) return real.raf((time) => (clock.on ? clock.frames.push([++clock.id, run]) : run(time)))
    clock.frames.push([++clock.id, run])
    return clock.id
  }
  window.cancelAnimationFrame = (id) => { clock.frames = clock.frames.filter(([key]) => key !== id); real.caf(id) }
  window.setTimeout = (run, delay = 0, ...rest) => {
    if (!clock.on || typeof run !== "function") return real.set(run, delay, ...rest)
    clock.timers.push([++clock.id, clock.now + delay, () => run(...rest)])
    return clock.id
  }
  window.clearTimeout = (id) => { clock.timers = clock.timers.filter(([key]) => key !== id); real.clear(id) }
  // The browser tells of a scroll in its own time; a real frame begins with it.
  window.__scroll = (distance) => new Promise((done) => {
    const before = window.scrollY
    let told = false
    const end = () => { if (!told) { told = true; removeEventListener("scroll", end); done() } }
    addEventListener("scroll", end)
    scrollBy(0, distance)
    real.set(end, window.scrollY === before ? 0 : 1500)
  })
  window.__hold = () => { clock.now = now(); clock.on = true }
  window.__letGo = () => {
    clock.on = false
    const { frames, timers } = clock
    clock.frames = []
    clock.timers = []
    for (const [, run] of frames) requestAnimationFrame(run)
    for (const [, at, run] of timers) setTimeout(run, Math.max(0, at - clock.now))
  }
  window.__frame = () => {
    clock.now += 1000 / 60
    const due = clock.timers.filter(([, at]) => at <= clock.now)
    clock.timers = clock.timers.filter(([, at]) => at > clock.now)
    for (const [, , run] of due) run()
    const frames = clock.frames
    clock.frames = []
    for (const [, run] of frames) run(clock.now)
  }
}

// What every card shows, and what its place asks of it. The rule is written out
// here once more on purpose: this does not ask the code it checks.
async function eyes() {
  const core = await import("/src/binary-surface-core.js?v=20260905-perf1")
  const motion = await import("/src/motion-default.js?v=20260905-perf1")
  const { PUBLISHED_DITHER_CONFIG } = await import("/src/dither-default.js?v=20260905-perf1")
  const { paper, ink } = core.readBinaryColors()
  const config = motion.boundaryRevealMotionConfig()
  const softness = 0.052 + config.revealNoisePersistence * 0.052
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
  const smooth = (value) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t) }
  const zone = (span) => ({ hold: clamp(span * 0.012, 6, 18), depth: clamp(span * 0.12, 96, 310) })
  const gone = (distance, { hold, depth }) => (distance <= hold ? 1 : distance >= hold + depth ? 0 : 1 - smooth((distance - hold) / depth))
  const bottomOf = (selector) => document.querySelector(selector)?.getBoundingClientRect().bottom || 0
  // At the header and at the window's lower edge there is always a zone. A bar
  // that lies under the header adds one of its own for the cards after it, as
  // deep as the next row has gone under it.
  const placeOf = (card) => {
    const head = bottomOf(".site-header")
    const window_ = zone(innerHeight - head)
    const bar = document.querySelector(".project-card.is-project-preview:not(.project-preview-exit-ghost)")
    const box = bar?.getBoundingClientRect()
    const after = (other) => Boolean(bar.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING)
    let edge = head
    let own = null
    if (box && box.top <= head + 1.5 && box.bottom > head + 1.5 && after(card)) {
      const first = [...bar.closest(".catalog").querySelectorAll(".project-card:not(.project-preview-exit-ghost)")].find((other) => after(other) && other.getClientRects().length)
      const row = first?.closest(".project-row")
      const next = (row !== bar.closest(".project-row") && row?.getClientRects()[0]) || first?.getClientRects()[0]
      const under = Math.max(0, box.bottom - (next?.top ?? box.bottom))
      const full = zone(innerHeight - box.bottom)
      const open = Math.min(1, under / (full.hold + full.depth))
      edge = box.bottom
      own = open ? { hold: full.hold * open, depth: full.depth * open } : null
    }
    return {
      edge,
      gone: (y) => (y <= edge || y >= innerHeight ? 1 : Math.max(gone(y - head, window_), gone(innerHeight - y, window_), own ? gone(y - edge, own) : 0)),
    }
  }
  const sheet = document.createElement("canvas")
  const pen = sheet.getContext("2d", { willReadFrequently: true })
  const seen = (element) => {
    if (!element) return 0
    const style = getComputedStyle(element)
    return style.display === "none" || style.visibility === "hidden" ? 0 : Number(style.opacity)
  }
  const plates = new WeakMap()
  const plateOf = (plate) => {
    const key = plate.dataset.ditherRenderSignature
    if (plates.get(plate)?.key !== key) plates.set(plate, { key, bits: core.sampleBinaryCanvas(plate, plate.width, plate.height, paper, ink) })
    return plates.get(plate).bits
  }
  // Where the browser puts a picture, in cells: fitted and placed in its box at full
  // size, then scaled round the middle of the box.
  const standsAt = (picture, box, cols, rows, fit = getComputedStyle(picture).objectFit) => {
    const style = getComputedStyle(picture)
    const fits = [box.width / picture.naturalWidth, box.height / picture.naturalHeight]
    const size = fit === "contain" ? Math.min(...fits) : Math.max(...fits)
    const scale = Number(style.getPropertyValue("--image-scale")) || 1
    const [left, top] = style.objectPosition.split(" ").map((share) => parseFloat(share) / 100)
    const along = (room, length, share, cells) => [(room / 2 + ((room - length) * share - room / 2) * scale) * (cells / room), length * scale * (cells / room)]
    const [x, w] = along(box.width, picture.naturalWidth * size, left, cols)
    const [y, h] = along(box.height, picture.naturalHeight * size, top, rows)
    return [x, y, w, h]
  }
  const last = new WeakMap()
  let tick = 0
  const span = 3 * (paper[0] - ink[0])
  window.__look = (card) => {
    const media = card.querySelector(".project-media")
    const plate = media.querySelector('.dither-preview-canvas[data-active="true"]')
    const picture = media.querySelector(":scope > img")
    const box = media.getBoundingClientRect()
    if (!box.width || box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth || !seen(card)) { last.delete(card); return null }
    const muted = card.classList.contains("is-filter-muted")
    const dots = plate?.width > 1
    // In the cells its dots have, or had: so that one look can be laid on the next.
    const grid = dots ? plate : [media.querySelector(".dither-preview-canvas"), last.get(card), media.querySelector(".binary-pixel-handoff-canvas")].find((other) => other?.width > 2)
    const cols = grid?.width || 240
    const rows = grid?.height || 135
    if (sheet.width !== cols || sheet.height !== rows) { sheet.width = cols; sheet.height = rows }
    pen.globalAlpha = 1
    pen.fillStyle = `rgb(${paper.slice(0, 3)})`
    pen.fillRect(0, 0, cols, rows)
    const shows = picture?.naturalWidth ? seen(picture) : 0
    // (Safari loads the picture of a card again now and then: that is another matter.)
    const loading = !shows && seen(picture) > 0
    if (shows) {
      pen.globalAlpha = shows
      pen.imageSmoothingEnabled = true
      pen.drawImage(picture, ...standsAt(picture, box, cols, rows))
    }
    pen.imageSmoothingEnabled = false
    const layers = [...media.querySelectorAll(":scope > canvas:not(.project-halftone)")]
      .map((canvas) => ({ canvas, over: Number(getComputedStyle(canvas).zIndex) || 0, alpha: seen(canvas) }))
      .filter((layer) => layer.alpha && layer.canvas.width > 1)
      .sort((a, b) => a.over - b.over)
    for (const { canvas, alpha } of layers) { pen.globalAlpha = alpha; pen.drawImage(canvas, 0, 0, cols, rows) }
    const shown = pen.getImageData(0, 0, cols, rows).data
    const before = last.get(card)
    const since = before?.tick === tick - 1 ? before.since : tick
    let change = null
    // (Moved a long way in one frame, its dots thin out elsewhere: that is no jump.
    // Nor is what happens as it comes into sight: Safari decodes its picture then.)
    if (tick - since > 2 && before.shown.length === shown.length && Math.abs(before.top - box.top) < 40) {
      change = 0
      for (let at = 0; at < shown.length; at += 4) {
        change += Math.abs(shown[at] - before.shown[at]) + Math.abs(shown[at + 1] - before.shown[at + 1]) + Math.abs(shown[at + 2] - before.shown[at + 2])
      }
      change /= (shown.length / 4) * 765
    }
    last.set(card, { tick: loading ? -1 : tick, since, shown, width: cols, height: rows, top: box.top })
    if (loading) change = null
    const place = placeOf(card)
    const whole = card.getBoundingClientRect()
    const hand = window.__hand
    const bits = dots ? plateOf(plate) : null
    let coloured = 0
    // Two neighbours of which one is a dot and the other is not: how different
    // they are says how much of the dots shows, also half way, also over a grey
    // picture. Where nothing thins out it says how far the card has turned.
    const pattern = { edge: 0, wanted: 0, edges: 0, clear: 0, clears: 0 }
    // The dots that lie where nothing thins out, and how much of them shows.
    const clear = { dots: 0, shown: 0 }
    const inkOf = (at) => ((paper[0] - shown[at]) + (paper[1] - shown[at + 1]) + (paper[2] - shown[at + 2])) / span
    let have = 0
    let want = 0
    let full = 0
    let cells = 0
    let onScreen = 0
    for (let row = 0; row < rows; row += 1) {
      const y = box.top + ((row + 0.5) / rows) * box.height
      if (y < place.edge || y > innerHeight) continue
      const share = place.gone(y)
      for (let col = 0; col < cols; col += 1) {
        const index = row * cols + col
        const at = index * 4
        onScreen += 1
        if (Math.max(shown[at], shown[at + 1], shown[at + 2]) - Math.min(shown[at], shown[at + 1], shown[at + 2]) > 14) coloured += 1
        if (!bits) continue
        if (col + 1 < cols && bits[index] !== bits[index + 1] && (share > 0.05 || share < 0.0005)) {
          const dot = bits[index] ? col : col + 1
          const contrast = (inkOf(at) - inkOf(at + 4)) * (bits[index] ? 1 : -1)
          if (share < 0.0005) { pattern.clear += contrast; pattern.clears += 1 }
          else {
            pattern.edge += contrast
            pattern.wanted += 1 - smooth((share - (0.08 + core.hash01(config.revealSeed, dot, row, 1) * 0.84) + softness) / (softness * 2))
            pattern.edges += 1
          }
        }
        if (share < 0.0005 && bits[index]) { clear.dots += 1; clear.shown += inkOf(at) }
        if (share <= 0.05) continue
        cells += 1
        have += Math.min(1, (Math.abs(shown[at] - paper[0]) + Math.abs(shown[at + 1] - paper[1]) + Math.abs(shown[at + 2] - paper[2])) / span)
        if (!bits[index]) continue
        full += 1
        const threshold = 0.08 + core.hash01(config.revealSeed, col, row, 1) * 0.84
        want += 1 - smooth((share - threshold + softness) / (softness * 2))
      }
    }
    return {
      name: window.__name(card),
      muted,
      // Whether a resting pointer lies on it.
      under: Boolean(hand && hand.x >= whole.left && hand.x < whole.right && hand.y >= whole.top && hand.y < whole.bottom),
      // How much of what can be seen of the card is coloured, and how many dots
      // too many (or too few, below 0) lie where they thin out: a share of all
      // the dots the picture has there.
      colour: onScreen ? coloured / onScreen : 0,
      over: cells > cols * 4 ? (have - want) / Math.max(cells * 0.05, full) : null,
      // The same on the way from colour to dots, by their pattern alone.
      late: pattern.edges > 150 && pattern.clears > 150 && pattern.clear / pattern.clears > 0.4
        ? pattern.edge / pattern.edges / (pattern.clear / pattern.clears) - pattern.wanted / pattern.edges
        : null,
      // Dots that are gone where nothing asks for it.
      missing: clear.dots > 200 ? 1 - clear.shown / clear.dots : 0,
      picture: shows > 0.01,
      change,
      dots,
      turning: card.getAttribute("data-active-color-motion") === "true",
      arriving: card.hasAttribute("data-binary-handoff") || card.hasAttribute("data-dither-resize-motion"),
      marks: [...card.classList].filter((name) => /muted|preview/.test(name)).concat([...card.attributes].filter((mark) => /^data-(active|dither|binary)/.test(mark.name)).map((mark) => `${mark.name.slice(5)}=${mark.value}`),
        layers.map((layer) => layer.canvas.className)).join(" "),
      where: `top ${Math.round(box.top)}, edge ${Math.round(place.edge)}${hand ? `, the card from ${whole.top.toFixed(1)} to ${whole.bottom.toFixed(1)}, the pointer at ${hand.y}` : ""}`,
    }
  }
  // A picture without colour could come and go over its dots unseen.
  const vivid = new WeakMap()
  window.__vivid = (card) => {
    const picture = card.querySelector(".project-media > img")
    if (!picture?.naturalWidth) return false
    if (!vivid.has(picture)) {
      sheet.width = 40
      sheet.height = 24
      pen.globalAlpha = 1
      pen.drawImage(picture, 0, 0, 40, 24)
      const data = pen.getImageData(0, 0, 40, 24).data
      let coloured = 0
      for (let at = 0; at < data.length; at += 4) if (Math.max(data[at], data[at + 1], data[at + 2]) - Math.min(data[at], data[at + 1], data[at + 2]) > 14) coloured += 1
      vivid.set(picture, coloured > 960 * 0.4)
    }
    return vivid.get(picture)
  }
  const main = () => document.querySelector(".catalog")
  // The card whose picture is least of all shaped like its card, of those that stand
  // otherwise in a narrow window than in a wide one. (None, until it has loaded.)
  window.__odd = () => {
    const bent = (card) => {
      const picture = card.querySelector(".project-media > img")
      const box = card.querySelector(".project-media").getBoundingClientRect()
      return Math.abs(Math.log(picture.naturalWidth / picture.naturalHeight / (box.width / box.height)))
    }
    return [...main().querySelectorAll(".project-card.is-filter-muted:not([data-booklet])")]
      .filter((card) => {
        const picture = card.querySelector(".project-media > img")
        return picture?.naturalWidth && getComputedStyle(picture).getPropertyValue("--image-fit").trim() === "cover" && bent(card) > 0.1
      })
      .sort((a, b) => bent(b) - bent(a))[0]
  }
  const cellsOf = (card) => core.logicalGridForMedia(card.querySelector(".project-media"), PUBLISHED_DITHER_CONFIG)
  window.__cells = () => { const { cols, rows } = cellsOf(window.__odd()); return `${cols}x${rows}` }
  // It has as many dots as its size asks for, and no others are on the way.
  window.__fresh = (card) => card.querySelector('.dither-preview-canvas[data-active="true"]')?.width === cellsOf(card).cols && !card.hasAttribute("data-dither-pending")
  // How far the dots of a card are from its picture, block by block: the picture as it
  // stands in the card, and as it would with the other fit.
  window.__unlike = (card) => {
    const picture = card.querySelector(".project-media > img")
    const plate = card.querySelector('.dither-preview-canvas[data-active="true"]')
    const box = card.querySelector(".project-media").getBoundingClientRect()
    const [cols, rows, block] = [plate.width, plate.height, 8]
    const bits = plateOf(plate)
    const off = (fit) => {
      sheet.width = cols
      sheet.height = rows
      pen.globalAlpha = 1
      pen.imageSmoothingEnabled = true
      pen.fillStyle = `rgb(${paper.slice(0, 3)})`
      pen.fillRect(0, 0, cols, rows)
      pen.drawImage(picture, ...standsAt(picture, box, cols, rows, fit))
      const data = pen.getImageData(0, 0, cols, rows).data
      let sum = 0
      let blocks = 0
      for (let top = 0; top + block <= rows; top += block) for (let left = 0; left + block <= cols; left += block) {
        let dots = 0
        let dark = 0
        for (let row = top; row < top + block; row += 1) for (let col = left; col < left + block; col += 1) {
          const at = (row * cols + col) * 4
          dots += bits[row * cols + col] ? 1 : 0
          dark += 1 - (data[at] * 0.2126 + data[at + 1] * 0.7152 + data[at + 2] * 0.0722) / 255
        }
        sum += Math.abs(dots - dark) / (block * block)
        blocks += 1
      }
      return sum / blocks
    }
    const fit = getComputedStyle(picture).objectFit
    return { fit, own: off(fit), other: off(fit === "contain" ? "cover" : "contain") }
  }
  window.__cards = (selector = ".is-filter-muted") => [...main().querySelectorAll(`.project-card${selector}:not(.project-preview-exit-ghost)`)].filter((card) => {
    const box = card.getClientRects()[0]
    return box && box.bottom > 0 && box.top < innerHeight && card.closest(".catalog") === main()
  })
  window.__name = (card) => card.getAttribute?.("href")?.split("/").filter(Boolean).pop() || card.dataset.index || card.querySelector("img")?.alt.slice(0, 24) || "?"
  // Frames as the browser has them (its own observers run between them), and what
  // is seen after each. `list` names what to look at.
  const frame = () => new Promise((done) => window.__real.raf(done))
  window.__film = async (count, scroll = 0, list = null) => {
    const film = []
    for (let i = 0; i < count; i += 1) {
      const distance = Array.isArray(scroll) ? scroll[i] || 0 : scroll
      if (distance) await window.__scroll(distance)
      await frame()
      window.__frame()
      await frame()
      tick += 1
      const cards = list ? [...document.querySelectorAll(list)] : window.__cards(":not(.is-project-preview)")
      film.push(cards.map(window.__look).filter(Boolean))
    }
    return film
  }
}

/* ---------- on the way through ---------- */

// Each of them breaks one rule in the code as it is served: [where, what, by
// what, which checks have to notice].
const sabotages = {
  "a card turns back to all its dots, and they thin out at the end": ["reveal-motion.js", "if (state.boundaryVisible) layFieldOver(dots, state)", "", ["return", "moving", "leave"]],
  "nothing thins out": ["viewport-boundary-core.js", "if (y <= bounds.top || y >= bounds.bottom) return 1\n", "return 0\n", ["return", "bar", "article"]],
  "a card in colour is left behind by the scroll": ["active-color-snow.js", "if (event?.type !== \"wheel\") settleColours({ light: false })", "", ["scroll"]],
  "the topmost card is lit after a scroll": ["active-color-snow.js", "if (pointed && handCounts) bringColour(pointed)", "if (pointed) bringColour([...catalog.querySelectorAll('.project-card.is-filter-muted')].find((card) => card.getBoundingClientRect().bottom > 80))", ["scroll"]],
  "the dots follow the page a frame late": ["reveal-motion.js", "subscribe(drawFieldWithScroll, { priority: 30 })", "subscribe(drawFieldWithScroll, { priority: 5 })", ["bar"]],
  "a bar's edge comes at once": ["viewport-boundary-core.js", "const open = Math.min(1, bounds.reach / (full.hold + full.depth))", "const open = 1", ["bar"]],
  "a lit card gets dots over it when its project closes": ["binary-pixel-handoff.js", "if (!isMuted && window.__RED_ACTIVE_COLOR_SNOW__?.keepColour?.(card)) {", "if (false) {", ["close"]],
  "a card is lit while its dots are still coming": ["active-color-snow.js", "!card.matches(COMING_SELECTOR) &&", "", ["hand"]],
  "borrowed faces are lit": ["active-color-snow.js", "card.closest(\".catalog\") === catalog &&", "", ["faces"]],
  "the pointer brings up the dots of another width": ["reveal-motion.js", "    finalCanvasSignature(finalCanvas),\n    `${cols}x${rows}`,", "    `${cols}x${rows}`,", ["widths"]],
  "a card that was no card of dots at its turn gets none any more": ["dither-public-scheduler.js", "  if (!card) return\n  state.pendingCards.delete(card)\n", "  if (!card) return\n", ["turn"]],
  "the dots stay those of another width": ["dither-public-scheduler.js", "if (canvas.dataset.ditherPlacement !== picturePlacement(img)) return false", "", ["widths"]],
}

async function openPage(browser, width, height, sabotage) {
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.addInitScript(instruments)
  if (sabotage) {
    const [file, from, to] = sabotage
    await page.route(`**/src/${file}*`, async (route) => {
      const source = await (await route.fetch()).text()
      if (source.split(from).length !== 2) throw new Error(`${file} does not say "${from}" once any more: this sabotage has to be written anew`)
      await route.fulfill({ contentType: "text/javascript; charset=utf-8", body: source.replace(from, () => to) })
    })
  }
  await load(page, "/")
  return { page, errors }
}

async function load(page, path) {
  await page.evaluate(() => window.__clock && (window.__clock.on = false)).catch(() => {})
  await page.goto(new URL(path, origin).href, { waitUntil: "load" })
  await page.waitForFunction(() => document.querySelectorAll(".catalog .project-card").length > 10)
  await page.waitForTimeout(900)
  await page.evaluate(eyes)
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto" })
}

async function chooseCategory(page, name = "graphic") {
  await page.locator(`[data-nav-category="${name}"]`).first().click()
  await page.waitForFunction(() => document.querySelector(".catalog[data-active-filter]") && !document.querySelector(".catalog[data-filter-phase]"))
  await page.waitForTimeout(900)
}

const hold = (page) => page.evaluate(() => window.__hold())
const letGo = (page) => page.evaluate(() => window.__letGo())
// `--trace=name` tells what one card (or `all`) goes through.
const trace = flag("trace", "")[0]
async function film(page, count, scroll = 0, list = null) {
  const frames = await page.evaluate(([count, scroll, list]) => window.__film(count, scroll, list), [count, scroll, list])
  if (trace) {
    const last = new Map()
    console.log(`  film of ${count}${scroll ? ", scrolled" : ""}`)
    frames.forEach((cards, i) => cards.forEach((card) => {
      if (trace !== "all" && card.name !== trace) return
      if (last.get(card.name) !== card.marks || card.change > 0.05) console.log(`    ${String(i).padStart(3)} ${card.name} change ${card.change?.toFixed(3) ?? "-"} colour ${card.colour.toFixed(2)}${card.picture ? " picture" : ""} (${card.where}; ${card.marks})`)
      last.set(card.name, card.marks)
    }))
  }
  return frames
}
const scrollBy = (page, distance) => page.evaluate((y) => window.__scroll(y), distance)
// The n-th card of dots in the column the pointer is in.
const target = (page, x, n) => page.evaluate(([x, n]) => {
  const column = [...document.querySelector(".catalog").querySelectorAll(".project-card.is-filter-muted")].filter((card) => {
    const box = card.getClientRects()[0]
    return box && box.left < x && box.right > x
  })
  const card = (window.__target = column[n])
  const box = card.getBoundingClientRect()
  const media = card.querySelector(".project-media").getBoundingClientRect()
  return { name: window.__name(card), top: media.top, height: media.height, bottom: box.bottom, head: document.querySelector(".site-header").getBoundingClientRect().bottom }
}, [x, n])

// Nothing on any card changes from one frame to the next as if it had been cut.
function noJumps(frames, fail, when, most = JUMP) {
  const worst = new Map()
  frames.forEach((cards, i) => cards.forEach((card) => {
    if (card.change > (worst.get(card.name)?.change ?? most)) worst.set(card.name, { ...card, i })
  }))
  for (const card of worst.values()) fail(`${card.name}: ${Math.round(card.change * 100)} % of it changes in one frame, ${card.i} frames after ${when} (${card.where}; ${card.picture ? "picture " : ""}${card.marks})`)
}

// Everywhere the dots are those of their place.
function atTheirPlace(frames, fail, when, from = 0) {
  let worst = { over: 0 }
  let gap = null
  let looks = 0
  frames.forEach((cards, i) => cards.forEach((card) => {
    if (i < from || !card.muted || !card.dots || card.turning || card.arriving || card.picture) return
    if (card.missing > (gap?.missing ?? 0.01)) gap = { ...card, i }
    if (card.over === null) return
    looks += 1
    if (Math.abs(card.over) > Math.abs(worst.over)) worst = { ...card, i }
  }))
  if (gap) fail(`${gap.name}: ${(gap.missing * 100).toFixed(1)} % of its dots are gone where nothing thins out, ${gap.i} frames into it ${when} (${gap.where}; ${gap.marks})`)
  if (!looks) fail(`nothing thinned out ${when}: there was nothing to check`)
  else if (Math.abs(worst.over) > OFF) fail(`${worst.name}: the dots are ${Math.round(worst.over * 100)} % off what their place asks, ${worst.i} frames into it ${when} (${worst.where}; ${worst.marks})`)
}

// A card in colour under a resting pointer.
async function light(page, x, y, n) {
  let card = await target(page, x, n)
  await page.mouse.move(x, 3)
  for (let i = 0; i < 3; i += 1) { // the header folds on the way, and the column with it
    await scrollBy(page, card.top + card.height * 0.75 - y)
    await film(page, 4)
    card = await target(page, x, n)
  }
  await film(page, 24)
  await page.mouse.move(x, y)
  let lit = false
  for (let i = 0; i < 26 && !lit; i += 1) {
    await film(page, 10)
    lit = await page.evaluate(() => window.__target.getAttribute("data-active-color-restore-ready") === "true" &&
      window.__target.getAttribute("data-active-color-motion") !== "true")
  }
  card = await target(page, x, n)
  if (!lit) {
    const why = await page.evaluate(([x, y]) => ({
      under: document.elementFromPoint(x, y)?.closest(".project-card") === window.__target,
      dots: Boolean(window.__target.querySelector('.dither-preview-canvas[data-active="true"]')),
      marks: [...window.__target.attributes].filter((a) => /^data-(active|dither|binary)|class/.test(a.name)).map((a) => `${a.name}=${a.value}`).join(" "),
    }), [x, y])
    throw new Error(`${card.name}: the pointer rests on it and it stays dots (${JSON.stringify(why)})`)
  }
  return card
}

// From colour to dots: a motion, never a jump; on the way already the dots its
// place asks for, and nothing after it.
function turnsBack(frames, name, label, fail, { atAnEdge = true } = {}) {
  let done = -1
  let coloured = 0
  let looks = 0
  let worst = { off: 0 }
  frames.forEach((cards, i) => {
    const now = cards.find((card) => card.name === name)
    if (!now) return
    const colour = now.picture ? 1 : now.colour
    if (now.turning) coloured += 1
    if (done < 0 && colour < 0.004 && !now.turning) done = i
    const off = now.turning ? now.late : now.over
    if (off === null || now.picture) return
    looks += now.turning ? 1 : 0
    if (Math.abs(off) > (now.turning ? OFF_ON_THE_WAY : OFF) && Math.abs(off) > Math.abs(worst.off)) worst = { off, i, after: done < 0 ? null : i - done }
  })
  if (worst.off) fail(`${label}: ${worst.after === null ? `on its way back, ${worst.i} frames after it was left` : `${worst.after} frames after it is back`}, ${Math.round(worst.off * 100)} % of the dots at the edge are too many`)
  if (done < 0) fail(`${label}: it does not turn back to dots`)
  else if (coloured < 8) fail(`${label}: it is back in ${coloured} frames, that is a jump`)
  else if (!looks && atAnEdge) fail(`${label}: nothing of it lay where dots thin out while it turned, there was nothing to check`)
  noJumps(frames, fail, "it was left")
}

// Opens the n-th card and leaves the pointer above the list.
async function openProject(page, n, x) {
  const opener = page.locator(".catalog .project-card").nth(n)
  await opener.scrollIntoViewIfNeeded()
  await opener.click()
  await opened(page)
  await page.mouse.move(x, 3)
  await page.waitForTimeout(80)
  await page.waitForFunction(() => !document.querySelector(".project-card[data-active-color-motion]"))
}
const opened = async (page) => {
  await page.waitForTimeout(700)
  await page.waitForFunction(() => document.querySelector(".is-project-preview") && !document.documentElement.dataset.projectPreviewTransition &&
    !document.documentElement.dataset.projectPreviewScrollMotion && !document.querySelector("[data-project-bar-push], .project-card[data-binary-handoff]") &&
    window.__cards().every((card) => card.querySelector('.dither-preview-canvas[data-active="true"]')))
}
// A card of dots that can be reached beside an open bar, and a point on it.
const reachable = (page) => page.evaluate(async () => {
  // (One with a booklet would open it.)
  const next = [...document.querySelector(".catalog").querySelectorAll(".project-card.is-filter-muted:not([data-booklet])")].find((card) =>
    document.querySelector(".is-project-preview").compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING && card.getClientRects().length && window.__vivid(card))
  const low = next ? next.getBoundingClientRect().top - innerHeight * 0.62 : 0
  if (low > 0 && !window.__clock.on) { scrollBy(0, low); await new Promise((done) => window.__real.set(done, 700)) }
  for (const card of window.__cards()) {
    if (card.dataset.booklet || !window.__vivid(card)) continue
    const box = card.querySelector(".project-media").getBoundingClientRect()
    const [x, y] = [box.left + box.width / 2, Math.max(box.top + 40, Math.min(innerHeight - 30, box.top + box.height * 0.4))]
    if (document.elementFromPoint(x, y)?.closest(".project-card") === card) { window.__target = card; return { name: window.__name(card), x, y } }
  }
  return null
})
const isLit = (card) => Boolean(card && card.picture && !card.turning)

const checks = {
  // 1. The page moves under a pointer that does not.
  async scroll({ page, x, y, fail }) {
    await light(page, x, y, 2)
    await page.evaluate(([x, y]) => { window.__hand = { x, y } }, [x, y])
    const lit = new Map()
    const away = new Map()
    for (const distance of [240, 330, 170, 420, -260, -380, 520, 300, -480]) {
      const frames = [...await film(page, 12, distance / 12), ...await film(page, 34)]
      for (const cards of frames) for (const card of cards) {
        if (card.muted && !card.dots && card.picture && !card.arriving) fail(`${card.name} shows its picture, its dots are not made yet (${card.marks})`)
        const before = lit.get(card.name) || 0
        away.set(card.name, card.under ? 0 : (away.get(card.name) || 0) + 1)
        // Off the pointer a card may only lose colour, from the next frame on. (On the
        // way back the cells that close over its picture are more coloured than the
        // picture, and their noise is a little coloured itself.)
        const cells = !card.turning ? 0.02 : before > 0.5 ? 0.25 : 0.08
        if (card.muted && away.get(card.name) > 1 && card.colour > before + cells) {
          fail(`${card.name} gains colour (${before.toFixed(2)} to ${card.colour.toFixed(2)}) and the pointer is not on it (${card.where}; ${card.marks})`)
        }
        if (card.muted && away.get(card.name) > 40 && card.picture) fail(`${card.name} is still in colour, ${away.get(card.name)} frames after the pointer was on it`)
        lit.set(card.name, card.colour)
      }
    }
    // And where the page has come to rest, the card under the pointer is lit.
    const rest = (await film(page, 70)).at(-1).find((card) => card.muted && card.under)
    if (rest && !rest.picture) fail(`${rest.name}: the page lies still, the pointer rests on it, and it stays dots (${rest.where}; ${rest.marks})`)
  },
  // 2. Scrolled off the pointer, up to the header, and left there.
  async return({ page, x, y, fail }) {
    const card = await light(page, x, y, 3)
    turnsBack(await film(page, 74, [Math.max(card.bottom - y + 10, card.top - card.head)]), card.name, card.name, fail)
  },
  // The same, and the page goes on moving while it turns back.
  async moving({ page, x, y, fail }) {
    const card = await light(page, x, y, 3)
    const first = card.bottom - y + 4
    turnsBack(await film(page, 74, [first, ...Array(26).fill(Math.max(3, Math.ceil((card.top - card.head - first) / 18)))]), card.name, card.name, fail)
  },
  // The pointer itself leaves, also early and also to come back.
  async leave({ page, x, y, fail }) {
    const card = await light(page, x, y, 3)
    // So near the header that its dots thin out.
    await film(page, 1, [card.top - card.head + card.height * 0.2])
    const edge = await page.evaluate(() => document.querySelector(".site-header").getBoundingClientRect().bottom)
    const box = await page.evaluate(() => { const box = window.__target.querySelector(".project-media").getBoundingClientRect(); return { x: box.left + box.width / 2, y: Math.min(innerHeight - 20, box.bottom - 30) } })
    if (box.y < edge) throw new Error(`${card.name} has gone under the header`)
    await film(page, 60)
    await page.mouse.move(box.x, box.y)
    await film(page, 90)
    await page.mouse.move(x, 3)
    turnsBack(await film(page, 74), card.name, card.name, fail)
    await page.mouse.move(box.x, box.y)
    await film(page, 9)
    await page.mouse.move(x, 3)
    turnsBack(await film(page, 74), card.name, `${card.name} (left early)`, fail)
  },
  // Beside a project's bar, which pins under the header and folds.
  async bar({ page, width, x, fail }) {
    await load(page, "/")
    await openProject(page, width < 981 ? 2 : 4, x)
    await hold(page)
    // Slowly, so that nothing jumps; and fast, so that a frame's delay shows.
    const frames = await film(page, 130, [...Array(95).fill(9), ...Array(35).fill(-9)])
    atTheirPlace(frames, fail, "with a bar")
    noJumps(frames, fail, "the scroll began")
    await film(page, 1, [-520])
    await film(page, 30)
    atTheirPlace(await film(page, 44, [...Array(22).fill(34), ...Array(22).fill(-34)]), fail, "with a bar, scrolled fast")
  },
  // An article: its end pushes the bar out, and the next cards come up behind it.
  async article({ page, width, x, fail }) {
    await load(page, "/")
    await openProject(page, width < 981 ? 2 : 4, x)
    await page.locator(".is-project-preview").first().click({ position: { x: 60, y: 40 } })
    await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 15000 })
    await page.mouse.move(x, 3)
    await page.waitForTimeout(500)
    // To where the next card is about to reach the bar.
    for (let i = 0; i < 3; i += 1) {
      await page.evaluate(() => {
        const bar = document.querySelector(".is-project-preview:not(.project-preview-exit-ghost)")
        const next = [...document.querySelector(".catalog").querySelectorAll(".project-card.is-filter-muted")].find((card) => bar.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING && card.getClientRects().length)
        scrollBy(0, next.getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 60)
      })
      await page.waitForTimeout(450)
    }
    await hold(page)
    const frames = await film(page, 130, [...Array(80).fill(6), ...Array(50).fill(-6)])
    atTheirPlace(frames, fail, "at an article's end")
    noJumps(frames, fail, "the scroll began")
  },
  // Another project is opened while cards lie under the bar of the first.
  async switch({ page, width, x, fail }) {
    await load(page, "/")
    await openProject(page, width < 981 ? 2 : 4, x)
    await hold(page)
    await film(page, 90, 9)
    const next = await reachable(page)
    if (!next) throw new Error("no card to change to")
    await page.mouse.move(next.x, next.y)
    await film(page, 4)
    await page.mouse.down()
    await page.mouse.up()
    const frames = await film(page, 110)
    // The old bar's edge goes in a quarter of a second; from then on it is the place alone.
    atTheirPlace(frames, fail, "after another project was chosen", 20)
    noJumps(frames.map((cards) => cards.filter((card) => card.name !== next.name)), fail, "another project was chosen")
  },
  // A project closes while the pointer rests on a card of dots.
  async close({ page, width, x, fail }) {
    // In "graphic" the card stays dots when the project closes, in "game" it is one
    // of the category's own and does not.
    for (const category of ["", "graphic", "game"]) {
      await load(page, "/")
      if (category) await chooseCategory(page, category)
      const label = category ? "in a category" : "in the whole list"
      const n = category ? 1 : width < 981 ? 2 : 4
      // Lit, half lit, just touched.
      for (const early of category === "game" ? [3] : [0, 12]) {
        await openProject(page, n, x)
        const card = await reachable(page)
        if (!card) throw new Error(`no card of dots beside the bar ${label}`)
        const stays = await page.evaluate(() => window.__target.dataset.filterMuted === "true")
        await hold(page)
        await page.mouse.move(card.x - 4, card.y)
        await page.mouse.move(card.x, card.y)
        await film(page, early || 60)
        await page.keyboard.press("Escape")
        const frames = await film(page, 80)
        noJumps(frames, fail, `the project closed ${label}${early ? `, ${early} frames after the pointer came on the card` : ""}`)
        // A card that is no longer dots goes to its picture, and only there.
        const colours = frames.map((cards) => cards.find((other) => other.name === card.name)).filter((now) => now && !now.muted)
        const back = colours.findIndex((now, i) => i && now.turning && now.colour < Math.max(...colours.slice(0, i).map((then) => then.colour)) - 0.3)
        if (back > 0) fail(`${card.name}: ${back} frames after its project closed ${label} it is on its way to dots again`)
        if (!early) {
          const under = await page.evaluate(([x, y]) => window.__name(document.elementFromPoint(x, y)?.closest(".project-card") || document.body), [card.x, card.y])
          const own = frames.map((cards) => cards.find((other) => other.name === card.name)).filter(Boolean)
          const lost = own.findIndex((now) => !now.picture)
          if (lost >= 0 && (!stays || under === card.name)) fail(`${card.name}: in colour under the pointer, it loses its picture ${lost} frames after the project closed ${label}`)
        }
        await letGo(page)
        await page.mouse.move(x, 3)
        await page.waitForTimeout(700)
      }
    }
  },
  // A hand that lies still while projects open and close under it lights nothing.
  async hand({ page, width, fail }) {
    await load(page, "/")
    const two = width >= 981
    let tried = 0
    for (const n of two ? [2, 4, 6, 8] : [1, 2, 3, 4]) {
      const at = await page.evaluate(([n, height]) => {
        const card = document.querySelectorAll(".catalog .project-card")[n]
        scrollBy(0, card.querySelector(".project-media").getBoundingClientRect().bottom - height + 60)
        const box = card.querySelector(".project-media").getBoundingClientRect()
        return { x: box.left + box.width / 2, y: box.bottom - 16 }
      }, [n, await page.evaluate(() => innerHeight)])
      await page.waitForTimeout(400)
      await page.mouse.move(at.x, at.y)
      await hold(page)
      await film(page, 4)
      await page.mouse.down()
      await page.mouse.up()
      const frames = await film(page, 4)
      await page.mouse.move(at.x + 1, at.y) // a hand trembles
      frames.push(...await film(page, 126))
      noJumps(frames.map((cards) => cards.filter((card) => card.muted)), fail, "a project was clicked, the hand still there")
      const under = await page.evaluate(([x, y]) => {
        const card = document.elementFromPoint(x, y)?.closest(".project-card.is-filter-muted")
        window.__target = card
        return card ? window.__name(card) : ""
      }, [at.x, at.y])
      if (under) {
        tried += 1
        if (frames.at(-1).find((card) => card.name === under)?.picture) fail(`${under}: lit under a hand that has not moved since it opened a project`)
        await page.mouse.move(at.x + 6, at.y - 4)
        const after = await film(page, 60)
        if (!isLit(after.at(-1).find((card) => card.name === under))) fail(`${under}: the hand moves on it and it stays dots`)
        noJumps(after, fail, "the hand moved")
      }
      await page.keyboard.press("Escape")
      await letGo(page)
      await page.waitForTimeout(1300)
      if (tried > 1) break
    }
    if (!tried && two) fail("no card came to lie under the hand: there was nothing to check")
    // The hand goes on to a neighbour while that one still gives way.
    await load(page, "/")
    const opener = page.locator(".catalog .project-card").nth(two ? 4 : 2)
    await opener.evaluate((card) => scrollBy(0, card.getBoundingClientRect().top - 260))
    await page.waitForTimeout(400)
    const box = await opener.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + 60)
    await hold(page)
    await page.mouse.down()
    await page.mouse.up()
    let near = null
    for (let i = 0; i < 90 && !near; i += 1) {
      await film(page, 2)
      near = await page.evaluate(() => {
        if (!document.querySelector(".is-project-preview")) return null
        const bar = document.querySelector(".is-project-preview")
        const card = window.__cards().find((card) => card.getAttribute("data-binary-handoff") === "in" && !card.dataset.booklet && window.__vivid(card) &&
          bar.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING && card.getBoundingClientRect().top < innerHeight - 60)
        const box = card?.querySelector(".project-media").getBoundingClientRect()
        return box ? { name: window.__name(card), x: box.left + box.width / 2, y: Math.min(innerHeight - 24, box.top + 60) } : null
      })
    }
    if (!near) throw new Error("no neighbour gave way where the hand could go on to it")
    await page.mouse.move(near.x, near.y - 6)
    await page.mouse.move(near.x, near.y)
    const frames = await film(page, 120)
    noJumps(frames.map((cards) => cards.filter((card) => card.name === near.name)), fail, "the hand went on to it")
    if (!isLit(frames.at(-1).find((card) => card.name === near.name))) fail(`${near.name}: the hand has gone on to it and it stays dots`)
    await letGo(page)
    // A project that is dots in its category goes home under the hand: its dots
    // are laid over it first, and then it is lit.
    await load(page, "/")
    await chooseCategory(page)
    const name = await page.evaluate(() => {
      const card = (window.__target = [...document.querySelector(".catalog").querySelectorAll(".project-card.is-filter-muted:not([data-booklet])")].filter(window.__vivid)[1])
      scrollBy(0, card.getBoundingClientRect().top - innerHeight * 0.35)
      return window.__name(card)
    })
    await page.waitForTimeout(500)
    const middle = () => page.evaluate(() => { const box = window.__target.querySelector(".project-media").getBoundingClientRect(); return { x: box.left + box.width / 2, y: Math.min(innerHeight - 40, box.top + box.height / 2) } })
    let on = await middle()
    await page.mouse.move(on.x, on.y)
    await page.waitForTimeout(150)
    await page.mouse.down()
    await page.mouse.up()
    await opened(page)
    on = await middle()
    await page.mouse.move(on.x, on.y)
    await page.waitForTimeout(500)
    await hold(page)
    await page.keyboard.press("Escape")
    const home = await film(page, 26)
    on = await middle()
    await page.mouse.move(on.x + 8, on.y)
    home.push(...await film(page, 110))
    noJumps(home.map((cards) => cards.filter((card) => card.name === name)), fail, "its project closed under the hand")
    // (It slid home from the side, and may have come to lie beside the hand.)
    const under = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest(".project-card") === window.__target, [on.x + 8, on.y])
    if (!under) {
      on = await middle()
      await page.mouse.move(on.x, on.y)
      home.push(...await film(page, 60))
    }
    if (!isLit(home.at(-1).find((card) => card.name === name))) fail(`${name}: the hand has moved on it since it came home, and it stays dots (${under ? "it lay under it" : "it has gone on to it"})`)
  },
  async focus({ page, x, fail }) {
    await page.mouse.move(x, 3)
    await page.keyboard.press("Tab") // goes somewhere, and may scroll there
    await film(page, 30)
    const name = await page.evaluate(() => {
      const card = [...document.querySelectorAll(".catalog .project-card.is-filter-muted")][2]
      window.__target = card
      card.scrollIntoView({ block: "end" })
      return window.__name(card)
    })
    await film(page, 30)
    await page.evaluate(() => window.__target.focus({ focusVisible: true, preventScroll: true }))
    const lit = await film(page, 70)
    if (!lit.at(-1).find((card) => card.name === name)?.picture) fail(`${name}: the keyboard's focus is on it and it stays dots`)
    await page.evaluate(() => document.activeElement.blur())
    turnsBack(await film(page, 74), name, `${name} (focus)`, fail, { atAnEdge: false })
    // The mouse rests on a lit card, and the focus goes to another one: one is lit.
    const pair = await page.evaluate(() => {
      const cards = window.__cards().filter((card) => !card.dataset.booklet).map((card) => ({ card, box: card.querySelector(".project-media").getBoundingClientRect() }))
      const under = cards.find(({ card, box }) => document.elementFromPoint(box.left + box.width / 2, box.top + box.height * 0.7)?.closest(".project-card") === card)
      const other = cards.find(({ card }) => card !== under?.card)
      if (!under || !other) return null
      window.__target = other.card
      return { x: under.box.left + under.box.width / 2, y: under.box.top + under.box.height * 0.7, under: window.__name(under.card), other: window.__name(other.card) }
    })
    if (!pair) return
    await page.mouse.move(pair.x - 9, pair.y)
    await page.mouse.move(pair.x, pair.y)
    await film(page, 60)
    await page.evaluate(() => dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" })))
    await page.evaluate(() => window.__target.focus({ focusVisible: true, preventScroll: true }))
    const both = (await film(page, 70)).at(-1)
    const shown = both.filter((card) => card.muted && card.picture).map((card) => card.name)
    if (shown.join() !== pair.other) fail(`the focus is on ${pair.other}, the mouse rests on ${pair.under}, and in colour ${shown.length ? `are ${shown.join(" and ")}` : "is none"}`)
    await page.evaluate(() => document.activeElement.blur())
  },
  // An open booklet keeps its card in colour until it has closed (print-card.js).
  async booklet({ page, x, y, fail }) {
    const card = await light(page, x, y, 2)
    await page.evaluate(() => window.__target.setAttribute("data-booklet-live", "true"))
    const held = await film(page, 50, [Math.max(card.bottom - y + 10, card.top - card.head)])
    if (!held.at(-1).find((other) => other.name === card.name)?.picture) fail(`${card.name}: its colours went while its booklet was open`)
    await page.evaluate(() => window.__target.removeAttribute("data-booklet-live"))
    turnsBack(await film(page, 74), card.name, `${card.name} (booklet closed)`, fail, { atAnEdge: false })
  },
  // One category after another, and a project opened while one is still coming in.
  async category({ page, width, height, x, fail }) {
    const press = async (name) => {
      const box = await page.locator(`[data-nav-category="${name}"]`).first().boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.up()
    }
    const until = async (state, limit = 40) => {
      for (let i = 0; i < limit; i += 1) {
        await film(page, 8)
        if (await page.evaluate((state) => new Function("phase", `return ${state}`)(document.querySelector(".catalog").dataset.filterPhase || ""), state)) return
      }
      throw new Error(`the category never got to ${state}`)
    }
    await load(page, "/")
    await page.evaluate(() => scrollTo(0, 500))
    await page.waitForTimeout(400)
    await hold(page)
    await press("interaction")
    await until('phase === "entering"')
    // (Where only cards of the category are in sight, none is being printed in.)
    await film(page, 12)
    await press("game")
    // The exit takes over what is there, in its first frames. (Then its own snow
    // flickers, and that is a lot of change on a picture of many colours.)
    noJumps((await film(page, 14)).slice(0, 3), fail, "a second category was chosen while the first came in")
    await until('phase === ""', 60)
    await film(page, 60)
    await press("interaction")
    await until('phase === "entering"')
    await until("document.querySelectorAll('[data-dither-resize-motion]').length > 0", 12).catch(() => {})
    await film(page, 14)
    await press("game")
    noJumps((await film(page, 14)).slice(0, 3), fail, "a second category was chosen while the dots of the first were printed in")
    await until('phase === ""', 60)
    await film(page, 60)
    if (width < 981 || height < 700) return
    await press("graphic")
    await until('phase === "color-snow"')
    const card = await page.evaluate(() => {
      const card = window.__cards(":not(.is-filter-muted)")[0]
      const box = card?.querySelector(".project-media").getBoundingClientRect()
      return box && { x: box.left + box.width / 2, y: Math.max(box.top + 40, 120), name: window.__name(card) }
    })
    if (!card) return
    await page.mouse.move(card.x, card.y)
    await film(page, 2)
    await page.mouse.down()
    await page.mouse.up()
    const frames = await film(page, 130)
    noJumps(frames.map((cards) => cards.filter((other) => other.name !== card.name)), fail, "a project was clicked while the category came in", 0.35)
    await letGo(page)
    await page.mouse.move(x, 3)
    // A project is closed, and a category chosen while the others still come back.
    await load(page, "/")
    await openProject(page, 4, x)
    await hold(page)
    await page.keyboard.press("Escape")
    await film(page, 5)
    await press("game")
    // (A picture that is half covered leaves in cells: fine lines lose something by that.)
    noJumps((await film(page, 14)).slice(0, 3), fail, "a category was chosen just after a project was closed", 0.14)
    await letGo(page)
  },
  // The window takes another width. Up to 700px a picture is shown whole and above that
  // it fills its card, and there are widths on both sides with as many cells: then only
  // how the picture stands tells that its dots are old.
  // (Curtain was the one picture bent enough to tell by. It fills its card at every width
  // since 30 December 2026, --narrow-image-fit in main.js, so here it is shown whole again.)
  async widths({ page, width, height, fail }) {
    const to = async (width) => {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(90)
    }
    // Two widths with as many cells, one of each list.
    const pair = async (from, into) => {
      const cells = new Map()
      for (const width of from) { await to(width); cells.set(await page.evaluate(() => window.__cells()), width) }
      for (const width of into) {
        await to(width)
        const same = cells.get(await page.evaluate(() => window.__cells()))
        if (same) return [same, width]
      }
      return null
    }
    const ready = async () => {
      await load(page, "/")
      await page.addStyleTag({ content: "@media (max-width: 700px) { .project-card:not(.is-project-preview) .project-media > img { object-fit: contain !important } }" })
      await chooseCategory(page)
      await page.waitForFunction(() => window.__odd() && window.__fresh(window.__odd()))
    }
    await ready()
    // Beside the breakpoint, where no other number of cells lies between the two, and
    // from far away (a very wide window has more cells than any narrow one).
    const [above, below] = [[722, 716, 710, 706, 702], [680, 686, 690, 694, 698]]
    const near = await (width > 980 ? pair(below, above) : pair(above, below))
    if (!near) throw new Error("no two widths beside 700px have as many cells")
    const far = await pair(width > 700 ? [380, 440, 480, 520, 560, 600, 640] : [1600, 1500, 1400, 1300, 1200, 1100, 981], [width])
    for (const [before, now] of [near, far].filter(Boolean)) {
      const label = `the window ${now}px wide, and ${before}px before`
      await to(before)
      await ready()
      const middle = () => page.evaluate(async () => {
        const card = (window.__target = window.__odd())
        const box = () => card.querySelector(".project-media").getBoundingClientRect()
        scrollBy(0, box().top + box().height / 2 - innerHeight * 0.55)
        await new Promise((done) => window.__real.set(done, 450))
        return { name: window.__name(card), x: box().left + box().width / 2, y: box().top + box().height / 2 }
      })
      await middle()
      await to(now)
      // The header glides to its height, then the dots are made and printed over the old ones.
      await page.waitForTimeout(1400)
      const card = await middle()
      const { fit, own, other } = await page.evaluate(() => window.__unlike(window.__target))
      if (own > other * 0.8) fail(`${card.name}: its picture stands as "${fit}" and its dots do not (${own.toFixed(3)} off it, ${other.toFixed(3)} off the other), ${label}`)
      const mine = async (count) => (await film(page, count)).map((cards) => cards.filter((one) => one.name === card.name))
      await hold(page)
      await page.mouse.move(card.x - 5, card.y)
      await page.mouse.move(card.x, card.y)
      const lit = await mine(42)
      noJumps(lit, fail, `the pointer came on it, ${label}`)
      if (!isLit(lit.at(-1)[0])) fail(`${card.name}: the pointer rests on it and it stays dots, ${label}`)
      await page.mouse.move(card.x, 3)
      const back = await mine(42)
      noJumps(back, fail, `the pointer left it, ${label}`)
      if (!back.at(-1)[0] || back.at(-1)[0].picture || back.at(-1)[0].turning) fail(`${card.name}: it does not turn back to dots, ${label}`)
      await letGo(page)
    }
    await to(width)
  },
  // Cards get new dots one after the other. One that is no card of dots any more when
  // its turn comes (its project is opened just then) gets them when it comes home.
  async turn({ page, width, height, fail }) {
    await load(page, "/")
    await chooseCategory(page)
    await page.evaluate(() => {
      window.__target = document.querySelector(".catalog").querySelectorAll(".project-card.is-filter-muted:not([data-booklet])")[2]
      window.__target.scrollIntoView({ block: "center" })
    })
    await page.waitForTimeout(500) // the header folds, and the column widens with it
    await page.waitForFunction(() => window.__fresh(window.__target))
    const name = await page.evaluate(() => {
      const card = window.__target
      const watch = new MutationObserver(() => {
        if (!card.hasAttribute("data-dither-pending")) return
        watch.disconnect()
        card.classList.remove("is-filter-muted")
        card.dataset.asked = "true"
      })
      watch.observe(card, { attributes: true, attributeFilter: ["data-dither-pending"] })
      return window.__name(card)
    })
    // A width with more cells, in the same layout.
    await page.setViewportSize({ width: Math.round(width * 1.25), height })
    const asked = await page.waitForFunction(() => window.__target.dataset.asked, null, { timeout: 8000 }).catch(() => null)
    if (!asked) throw new Error(`${name}: no new dots were asked for, there was nothing to check`)
    await page.waitForTimeout(700)
    await page.evaluate(() => window.__target.classList.add("is-filter-muted"))
    const home = await page.waitForFunction(() => window.__target.querySelector('.dither-preview-canvas[data-active="true"]') && !window.__target.hasAttribute("data-binary-handoff"), null, { timeout: 8000 }).catch(() => null)
    if (!home) fail(`${name}: no card of dots when its turn came, it comes home and gets none`)
    await page.setViewportSize({ width, height })
  },
  // The faces that To Be Chosen borrows are dots, whoever points at them.
  async faces({ page, fail }) {
    await load(page, "/to-be-chosen")
    await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 15000 })
    await page.locator(".pa-cast .project-card").first().scrollIntoViewIfNeeded()
    await page.waitForFunction(() => document.querySelector('.pa-cast .dither-preview-canvas[data-active="true"]'))
    await page.waitForTimeout(500)
    await hold(page)
    const box = await page.locator(".pa-cast .project-card").first().boundingBox()
    await page.mouse.move(box.x + box.width / 2 - 5, box.y + box.height / 2)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const frames = await film(page, 60, 0, ".pa-cast .project-card")
    const shown = frames.flat().find((face) => face.picture || face.turning)
    if (shown) fail(`${shown.name}: the photograph is not ours to show, and it is seen under the pointer (${shown.marks})`)
    if (!frames.flat().some((face) => face.dots)) fail("no face was seen: there was nothing to check")
  },
  // The pages of a booklet's field, held as dots behind the one that is open.
  async plates({ page, fail }) {
    await load(page, "/pitchfork")
    await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 15000 })
    if (!await page.locator(".gdd-plate").count()) return
    await page.locator(".gdd-plate").nth(1).scrollIntoViewIfNeeded()
    await page.waitForTimeout(700)
    await page.locator(".gdd-plate img").nth(1).click()
    await page.waitForTimeout(1500)
    if (!await page.locator('.gdd-plate[data-plate-halftone="true"]').count()) return
    await hold(page)
    await film(page, 5, 0, ".gdd-plate")
    await page.keyboard.press("Escape")
    const frames = await film(page, 80, 0, ".gdd-plate")
    noJumps(frames, fail, "the page in front was closed")
    if (!frames.at(-1).every((plate) => plate.picture)) fail("a page has not come back")
  },
}

async function run(browser, engine, [width, height], names, sabotage) {
  const { page, errors } = await openPage(browser, width, height, sabotage)
  const label = `${engine} ${width}x${height}`
  const x = Math.round(width * (width < 981 ? 0.5 : 0.27))
  const y = Math.round(height * 0.6)
  const inCategory = new Set(["scroll", "return", "moving", "leave", "focus", "booklet"])
  const broken = []
  let prepared = false
  for (const name of names) {
    const own = []
    const fail = (message) => { if (own.length < 4 && !own.includes(message)) own.push(message) }
    try {
      if (inCategory.has(name) && !prepared) {
        await load(page, "/")
        await chooseCategory(page)
        await hold(page)
      }
      prepared = inCategory.has(name)
      await checks[name]({ page, width, height, x, y, fail })
    } catch (error) { fail(error.message.split("\n")[0]) }
    broken.push(...own.map((message) => ({ name, message })))
    if (!sabotage) console.log(`${own.length ? "FAIL" : "PASS"} ${label} ${name}${own.map((message) => `\n     ${message}`).join("")}`)
  }
  if (errors.length) broken.push({ name: "page", message: errors[0] })
  await page.context().close()
  return broken
}

let failed = 0
for (const engine of engines) {
  const browser = await playwright[engine].launch({ args: engine === "chromium" ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] : [] })
  try {
    if (selfTest) {
      for (const [what, sabotage] of Object.entries(sabotages)) {
        for (const name of sabotage[3].filter((name) => !only || only.includes(name))) {
          const broken = await run(browser, engine, sizes[0], [name], sabotage)
          const found = broken.find((one) => one.name === name)
          if (!found) failed += 1
          console.log(`${found ? "FOUND" : "MISSED"} ${name}: ${what}${found ? `\n     ${found.message}` : ""}`)
        }
      }
    } else {
      const names = Object.keys(checks).filter((name) => !only || only.includes(name))
      const all = await Promise.all(sizes.map((size) => run(browser, engine, size, names)))
      for (const { name, message } of all.flat()) {
        failed += 1
        if (name === "page") console.log(`FAIL ${engine} page: ${message}`)
      }
    }
  } finally {
    await browser.close()
  }
}
if (failed) {
  console.error(selfTest ? `${failed} broken rules went unnoticed` : `${failed} of the dots' rules are broken`)
  process.exitCode = 1
}

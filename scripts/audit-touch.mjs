// The page under a finger (Red, 30 December 2026: 「给触摸屏端的放大和缩小做一下单独的优化，
// 包括通用的安卓机型等」; src/scroll-clock.js, header-touch-fold.js, project-bar-ground.js,
// side-strip.js). A finger moves the page before a script hears of it, so what grows and
// shrinks with the scroll is drawn by the browser itself. Checked here:
//
//   columns  one or two columns is asked in the same words everywhere, and comes out right
//            for phones, tablets, unfolded phones and small windows on a computer. On an
//            unfolded phone all rows are as high as the bar that opens in them.
//   width    the header is measured by the page's width, not by a window that Android
//            reports wider while something still hangs out of it.
//   header   at every stop of the fold the browser has the logo and each word where the
//            script has them for a mouse; also with a chosen word and its line. The page is
//            no wider than the window after a jump to the top.
//   words    a word chosen part-way, or right after a pull: the others go over to their new
//            places, none is there in one frame.
//   pull     quick pulls with a real finger's scroll on a phone four times slower than this
//            computer: in every frame shown the header is there, the logo is where its rule
//            says, no paper lies between an open bar and what is under it, and there is one
//            rule between the two.
//   seam     wherever the page stops, there is one rule under the bar, and it is as thick as
//            any other: looked at a fraction of a pixel apart where the bar gets small.
//   foot     Safari fills the foot of a phone's screen with the colour of whatever pinned thing
//            touches the window's lower edge, and does not stop when it has gone: an open bar
//            is pinned only when all of it is on the screen, and then it is, in time.
//   column   the iPhone Duo's outer screen: the header, the bar with its rules and the sheet
//            go on past the page's edge, row for row and in the same colours, and nothing
//            there keeps Safari from showing it. (Whether it does is only seen on the phone
//            or in its simulator.)
//   mouse    no cursor and no caret of the site's own before there is a mouse.
//   pinch    a page enlarged with two fingers stays where it is, and nothing on it is set
//            out anew. In Chromium with a real pinch; in WebKit, which takes none here, as
//            Safari tells a page of one: innerWidth and scrollY are those of the part that
//            is seen (src/enlarged-view.js).
//
//   node scripts/audit-touch.mjs [origin] [--only=columns,width,header,words,pull,seam,foot,column,mouse,pinch]
//                                [--windows=412x780,…]   only these, in the parts that look at several
//                                [--self-test]           breaks the site on purpose, in one place
//                                                        after another, and has to find each of them
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { spawn } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { readFileSync, readdirSync } from "node:fs"

const require = createRequire(import.meta.url)
const dependency = (name) => { try { return require(name) } catch { return require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules", name)) } }
const playwright = dependency("playwright")
const { PNG } = dependency("pngjs")
const args = process.argv.slice(2)
const origin = (args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173").replace(/\/$/, "")
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const only = flag("only")?.split(",")
const wanted = (name) => !only || only.includes(name)
const windows = flag("windows")?.split(",")
const looked = (list, size = ([, value]) => value) => list.filter((entry) => !windows || windows.includes(size(entry).join("x")))
const src = new URL("../src/", import.meta.url)

// ---------- the checks themselves ----------
// One damage each, and the part that has to find it. `css` and `script` are put into the
// page, `text` changes what `columns` reads.
const BREAKS = {
  "one place no longer asks about unfolded phones": { part: "columns", windows: "none", text: (file, text) => (file === "styles.css" ? text.replace(/@media\s+\(min-width: 981px\) and \(orientation: landscape\),[^{]*\{/, "@media (min-width: 981px) {") : text) },
  "rows of an unfolded phone lose the room for a third line": { part: "columns", css: "@media (max-width: 706px) { html:root body { --project-slot-height: round(up, calc(var(--project-slot-media) + var(--project-caption-step) * 6), 1px) !important } }" },
  "the header goes by the window's width": { part: "width", script: () => Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, get() { return this === document.documentElement ? innerWidth : this.offsetWidth } }) },
  "the chosen word's line cannot be seen": { part: "header", windows: "412x780", css: 'html[data-header-fold="touch"] .nav-item .nav-detail { opacity: 0 !important }' },
  "the page is wider than the window after a jump": { part: "header", windows: "382x580", css: ".header-inner { overflow-x: visible !important }" },
  "the words are at their new places at once": { part: "words", windows: "390x844", script: () => { const animate = Element.prototype.animate; Element.prototype.animate = function (frames, options) { return animate.call(this, frames, options?.composite ? { ...options, duration: 0 } : options) } } },
  "the header is gone in some frames": { part: "pull", windows: "360x640", css: '@keyframes gone { 0%, 49% { opacity: 0 } 50%, 100% { opacity: 1 } } html[data-header-motion="moving"] .site-header { animation: gone 100ms steps(1) infinite }' },
  "a bar that is still too long covers the rule": { part: "pull", windows: "820x1106", css: ".project-bar-over { display: none !important }" },
  "the small bar has a second line": { part: "seam", windows: "390x700", css: "html[data-project-bar-small] .catalog .project-row > .project-card.is-project-preview[data-project-card][data-card-side]::before { opacity: 1 !important; translate: none !important; top: auto !important; bottom: 4px !important }" },
  "the small bar's rule is not at its edge": { part: "seam", windows: "390x700", css: "html[data-project-bar-small] .catalog .project-row > .project-card.is-project-preview[data-project-card][data-card-side]::after { bottom: 4px !important }" },
  "a bar is pinned at the foot of the screen": { part: "foot", css: ".catalog .project-row > .project-card.is-project-preview[data-project-card][data-card-side][data-project-bar-loose] { position: sticky !important; top: 84px !important }" },
  "a bar is not pinned at the header": { part: "foot", css: ".catalog .project-row > .project-card.is-project-preview[data-project-card][data-card-side]:not([data-project-bar-loose]) { top: 40px !important }" },
  "the column beside the page has neither colours nor rules": { part: "column", css: "html[data-side-strip] :is(.project-detail-drawer, .project-detail-drawer-inner) { box-shadow: none !important } .side-strip--bar > b { background: none !important } .side-strip--bar i { display: none !important }" },
}
const broken = BREAKS[flag("broken")]
if (args.includes("--self-test")) {
  let missed = 0
  const names = Object.keys(BREAKS)
  const work = async () => {
    for (let name; (name = names.shift());) {
      const { part, windows: at } = BREAKS[name]
      const run = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), origin, `--only=${part}`, `--broken=${name}`, ...(at ? [`--windows=${at}`] : [])], { stdio: ["ignore", "ignore", "pipe"] })
      let said = ""
      run.stderr.on("data", (data) => { said += data })
      const code = await new Promise((done) => run.on("close", done))
      const found = code !== 0 && said.includes("AssertionError")
      if (!found) missed += 1
      console.log(`${found ? "FOUND " : "MISSED"} ${part.padEnd(8)} ${name}${found ? `: ${said.match(/AssertionError[^:]*: (.*)/)[1].slice(0, 110)}` : ` (exit ${code}) ${said.trim().split("\n").at(-1)}`}`)
    }
  }
  await Promise.all([work(), work()])
  console.log(missed ? `${missed} of the damages were not found` : "every damage was found")
  process.exit(missed ? 1 : 0)
}
const PHONE = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36"
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const pass = (text) => console.log(`PASS ${text}`)

// A Firefox whose scroll clock has been switched on (about:config).
const CLOCKED = { firefoxUserPrefs: { "layout.css.scroll-driven-animations.enabled": true } }
const browsers = {}
const launch = async (engine) => (browsers[engine] ||= await playwright[engine.split("+")[0]].launch(engine.endsWith("+clock") ? CLOCKED : {}))
async function open(engine, [width, height], options = {}) {
  const { touch = true, before, ...rest } = options
  const context = await (await launch(engine)).newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch && !engine.startsWith("firefox"), ...rest })
  const page = await context.newPage(), errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  if (before) await page.addInitScript(before)
  if (broken?.script) await page.addInitScript(broken.script)
  if (broken?.css) await page.addInitScript((css) => addEventListener("DOMContentLoaded", () => { const style = document.createElement("style"); style.textContent = css; document.head.append(style) }), broken.css)
  await page.goto(`${origin}/`, { waitUntil: "load", timeout: 60000 })
  await page.waitForFunction(() => document.querySelector(".nav-title") && document.fonts.status === "loaded")
  await sleep(1500)
  return { context, page, errors, to: async (y, wait = 450) => { await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y); await sleep(wait) } }
}

// The first project's bar, and its article, open and lying still, however long a busy
// machine takes.
const tapFirst = async (page, x) => { const y = await page.evaluate(() => (document.querySelector(".project-card.is-project-preview") || document.querySelector(".project-card")).getBoundingClientRect().top + 90); await page.touchscreen.tap(x, y) }
async function openBar(page, x) {
  await tapFirst(page, x)
  await page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 })
  await sleep(900)
}
async function openArticle(page, x) {
  await openBar(page, x); await tapFirst(page, x)
  await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 })
  await sleep(1200)
}

// ---------- columns ----------
const PLACES = { stacked: 9, paired: 11 }
if (wanted("columns")) {
  const tidy = (list) => list.split(",").map((query) => query.replace(/\s+/g, " ").trim()).filter(Boolean).join(", ")
  const read = (file) => { const text = readFileSync(new URL(file, src), "utf8"); return broken?.text ? broken.text(file, text) : text }
  const js = read("stacked-project-bar.js").match(/STACKED_QUERY = \[([\s\S]*?)\]/)[1].replace(/["\n]/g, " ")
  const stacked = tidy(js), seen = { stacked: 0, paired: 0 }
  let paired = ""
  for (const file of readdirSync(src).filter((name) => name.endsWith(".css") && !/ \d\./.test(name))) {
    for (const [, list] of read(file).matchAll(/@media\s+([^{]*orientation[^{]*)\{/g)) {
      const query = tidy(list)
      if (query.startsWith("(max-width: 639.98px)")) { assert.equal(query, stacked, `${file}: one column, in other words`); seen.stacked += 1 }
      else if (query.startsWith("(min-width: 981px) and (orientation: landscape)")) { paired ||= query; assert.equal(query, paired, `${file}: two columns, in other words`); seen.paired += 1 }
    }
  }
  // One that asks in other words altogether is not found by them, but it is missing. (Another
  // place has been added, or one taken out? Then the numbers here change with it.)
  assert.deepEqual(seen, PLACES, "as many places as there are ask for one column and for two")
  // Whatever size a window has, it is told one of the two, and only one.
  const holds = (list, [width, height], touch) => list.split(",").some((query) => query.split(" and ").every((part) => {
    const [, name, value] = part.match(/\(([\w-]+): ([^)]+)\)/), number = value.includes("/") ? value.split("/").reduce((a, b) => a / b) : parseFloat(value)
    switch (name) {
      case "min-width": return width >= number
      case "max-width": return width <= number
      case "min-height": return height >= number
      case "max-height": return height <= number
      case "min-aspect-ratio": return width / height >= number
      case "max-aspect-ratio": return width / height <= number
      case "orientation": return (value === "portrait") === height >= width
      case "hover": return (value === "none") === touch
      case "pointer": return value === (touch ? "coarse" : "fine")
      default: throw new Error(`not known: ${name}`)
    }
  }))
  for (const touch of [true, false]) for (let width = 280; width <= 1500; width += 1) for (let height = 280; height <= 1500; height += 1) {
    if (holds(stacked, [width, height], touch) === holds(paired, [width, height], touch)) assert.fail(`${width}x${height}${touch ? ", touch" : ""}: one column and two, or neither`)
  }
  for (const [name, size, touch, two] of [
    ["phone", [390, 700], true, false], ["phone lying down", [844, 340], true, false], ["iPhone Duo, outer screen", [382, 580], true, false],
    ["iPhone Duo, unfolded", [951, 585], true, true], ["iPhone Duo, unfolded and upright", [669, 867], true, true], ["iPhone Duo, two windows", [385, 571], true, false],
    ["folding phone, unfolded", [841, 700], true, true], ["folding phone, unfolded and upright", [707, 760], true, true],
    ["small tablet upright", [744, 1059], true, false], ["tablet upright", [820, 1106], true, false], ["old tablet upright", [810, 1006], true, false], ["tablet lying down", [1180, 746], true, true],
    ["small window on a computer", [900, 760], false, false], ["computer", [1440, 900], false, true],
  ]) {
    const context = await (await launch("chromium")).newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: touch, isMobile: touch }), page = await context.newPage()
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">')
    const [one, both] = await page.evaluate((lists) => lists.map((list) => matchMedia(list).matches), [stacked, paired])
    assert.equal(both, two, `${name} ${size.join("x")}: ${two ? "two columns" : "one column"}`)
    assert.equal(one, !two, `${name} ${size.join("x")}: one or the other, never both or none`)
    await context.close()
  }
  pass(`columns: ${seen.stacked + seen.paired} places ask in the same words, and 14 windows get what they should`)
  for (const [, size] of looked([["upright", [669, 867]], ["lying", [951, 585]]])) {
    const { page, context } = await open("webkit", size)
    await openBar(page, size[0] * 0.25)
    const { rows, bar } = await page.evaluate(() => {
      const high = (element) => element.getBoundingClientRect().height, card = document.querySelector(".project-card.is-project-preview")
      return { rows: [...document.querySelectorAll(".project-row")].slice(0, -1).filter((row) => row !== card.closest(".project-row")).map(high), bar: high(card) }
    })
    // (The first row has a little less over it, the last a little less under it.)
    assert(Math.max(...rows) - Math.min(...rows) < 1, `${size.join("x")}: rows of ${Math.min(...rows)} to ${Math.max(...rows)} px`)
    assert(Math.abs(bar - rows[0]) < 1, `${size.join("x")}: a bar of ${bar} px opens in rows of ${rows[0]}`)
    pass(`columns ${size.join("x")}: ${rows.length} rows and the open bar are ${bar.toFixed(0)} px high`)
    await context.close()
  }
}

// ---------- width ----------
if (wanted("width")) {
  const { page, context } = await open("chromium", [390, 700], { before: () => {
    // (A resize that comes soon after puts it right again, and for a moment it was wrong.)
    addEventListener("resize", (event) => event.stopImmediatePropagation(), true)
    // What Android does while the menu still hangs out of a page that is being set.
    const real = Object.getOwnPropertyDescriptor(window, "innerWidth")
    Object.defineProperty(window, "innerWidth", { configurable: true, get: () => (document.body?.dataset.navDensity ? real.get.call(window) : 560) })
  } })
  const compact = await page.evaluate(() => document.querySelector(".site-header").style.getPropertyValue("--header-compact-height"))
  assert.equal(compact, "84px", "a phone of 390 px has a phone's header")
  pass("width: a window that reports 560 px while it is being set still gets a phone's header")
  await context.close()
}

// ---------- header ----------
const readHeader = (page) => page.evaluate(() => {
  const range = document.createRange(), box = (r) => [r.left, r.top, r.right, r.bottom]
  return {
    logo: box(document.querySelector(".brand-logo").getBoundingClientRect()),
    words: [...document.querySelectorAll(".nav-title")].map((title) => { range.selectNodeContents(title); return box(range.getBoundingClientRect()) }),
    line: (() => { const line = document.querySelector(".nav-detail.is-typewriter-visible"); return line ? box(line.getBoundingClientRect()) : null })(),
    // How much of it is cut off at its end, in per cent.
    cut: (() => { const line = document.querySelector(".nav-detail.is-typewriter-visible"); return line ? Number(getComputedStyle(line).clipPath.match(/inset\(\S+ ([\d.]+)%/)?.[1] || 0) : 0 })(),
    // How much of its ink is seen.
    ink: (() => {
      const line = document.querySelector(".nav-detail.is-typewriter-visible"), text = line && document.createTreeWalker(line, NodeFilter.SHOW_TEXT).nextNode()
      let ink = text ? 1 : 0
      for (let at = text?.parentElement; at; at = at.parentElement) { const style = getComputedStyle(at); ink *= style.visibility === "hidden" || style.display === "none" ? 0 : Number(style.opacity) }
      return ink
    })(),
    rule: document.querySelector(".header-rule").getBoundingClientRect().bottom,
    fold: document.documentElement.dataset.headerFold || "",
  }
})
// Home, however long a busy machine takes: with a mouse the inside follows a beat behind.
// It has been the same then for a dozen of the page's own frames.
async function settled(page) {
  await page.evaluate(() => new Promise((done) => {
    let last = "", same = 0
    const look = () => {
      const now = [".site-header", ".brand-logo", ".nav-item:first-child .nav-title", ".nav-item:last-child .nav-title"]
        .map((part) => { const { left, top, width } = document.querySelector(part).getBoundingClientRect(); return [left, top, width].map((value) => value.toFixed(2)) }).join()
      same = now === last && document.documentElement.dataset.headerMotion !== "moving" ? same + 1 : 0
      last = now
      if (same > 12) done()
      else requestAnimationFrame(look)
    }
    requestAnimationFrame(() => requestAnimationFrame(look))
  }))
  return readHeader(page)
}
if (wanted("header")) {
  for (const [engine, size, chosen] of looked([["webkit", [382, 580]], ["chromium", [360, 640]], ["chromium", [412, 780], "graphic"], ["webkit", [390, 700], "game"], ["webkit", [820, 1106]], ["webkit", [951, 585]], ["firefox", [390, 700]], ["firefox+clock", [390, 700]]])) {
    const read = []
    for (const touch of [true, false]) {
      const { page, context, errors, to } = await open(engine, size, { touch })
      if (chosen) { await page.evaluate((name) => document.querySelector(`.nav-item[data-nav-category="${name}"]`).click(), chosen); await sleep(3200); await to(0, 1200) }
      const [full, compact] = await page.evaluate(() => ["--header-full-height", "--header-compact-height"].map((name) => parseFloat(document.querySelector(".site-header").style.getPropertyValue(name))))
      const stops = []
      for (const at of [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1, 1.5, 0.8, 0.3, 0]) { await to(Math.round(at * (full - compact)), 250); stops.push({ at, ...(await settled(page)) }) }
      await to(400); await to(0, 600)
      const wide = await page.evaluate(() => document.documentElement.scrollWidth)
      assert(wide <= size[0], `${engine} ${size.join("x")}: back at the top the page is ${wide} px wide`)
      read.push({ stops, errors }); await context.close()
    }
    const [finger, mouse] = read, far = (a, b) => Math.max(...a.map((value, index) => Math.abs(value - b[index])))
    if (!engine.startsWith("firefox") || finger.stops[0].fold) assert(finger.stops.every((stop) => stop.fold === "touch"), `${engine} ${size.join("x")}: the browser draws it`)
    assert(mouse.stops.every((stop) => stop.fold === ""), `${engine} ${size.join("x")}: with a mouse the script does`)
    let most = 0
    finger.stops.forEach((stop, index) => {
      const other = mouse.stops[index], off = Math.max(far(stop.logo, other.logo), Math.abs(stop.rule - other.rule), ...stop.words.map((word, k) => far(word, other.words[k])))
      most = Math.max(most, off)
      assert(off < (stop.at === 0 || stop.at >= 1 ? 0.75 : 1), `${engine} ${size.join("x")} at ${stop.at}: ${off.toFixed(2)} px from where a mouse has it`)
      assert(Math.abs(stop.cut - other.cut) < 9, `${engine} ${size.join("x")} at ${stop.at}: ${stop.cut} % of the line is cut off, and ${other.cut} % with a mouse`)
      assert(Math.abs(stop.ink - other.ink) < 0.1, `${engine} ${size.join("x")} at ${stop.at}: ${stop.ink} of the line's ink is seen, and ${other.ink} with a mouse`)
      if (chosen && (stop.at === 0 || stop.at >= 1)) assert(stop.line && stop.ink > 0.9, `${engine} ${size.join("x")} at ${stop.at}: the chosen word has its line`)
      if (stop.line && other.line && (stop.at === 0 || stop.at >= 1)) assert(far(stop.line, other.line) < 1, `${engine} ${size.join("x")} at ${stop.at}: the detail line`)
    })
    assert.deepEqual(finger.errors, [], "no errors")
    if (chosen === "game") assert(Math.max(...mouse.stops.map(({ cut }) => cut)) > 90, "a line that is in the way is taken back")
    pass(`header ${engine} ${size.join("x")}${chosen ? `, ${chosen} chosen` : ""}: as with a mouse, ${most.toFixed(2)} px off at most${finger.stops[0].fold ? "" : " (drawn by the script: no scroll clock here)"}`)
  }
}

// ---------- words ----------
if (wanted("words")) {
  for (const [engine, size] of looked([["chromium", [390, 844]], ["webkit", [820, 1106]]])) {
    const { page, context, errors, to } = await open(engine, size)
    const choose = (name) => page.evaluate((name) => document.querySelector(`.nav-item[data-nav-category="${name}"]`).click(), name)
    // How far a word went in one frame while the page stood, told for a frame of 1/60 s.
    const film = (ms) => page.evaluate((ms) => new Promise((done) => {
      const range = document.createRange(), places = () => [...document.querySelectorAll(".nav-title")].map((title) => { range.selectNodeContents(title); const { right, top } = range.getBoundingClientRect(); return [right, top] })
      const start = document.timeline.currentTime
      let last = null, most = 0
      const look = () => {
        const now = { at: document.timeline.currentTime, y: scrollY, places: places() }
        if (last && last.y === now.y) now.places.forEach(([right, top], index) => { most = Math.max(most, Math.hypot(right - last.places[index][0], top - last.places[index][1]) / Math.max(1, (now.at - last.at) / 16.7)) })
        last = now
        if (now.at - start < ms) requestAnimationFrame(look)
        else done(most)
      }
      requestAnimationFrame(look)
    }), ms)
    const steps = {}
    await to(0); await choose("graphic"); await sleep(2600); await to(50, 900)
    let seen = film(1100); await sleep(60); await choose("game"); steps["part-way"] = await seen
    // A word chosen part-way, the page pulled on, and another word right after that.
    await sleep(900); await choose("graphic"); await sleep(90)
    seen = film(1300)
    await page.evaluate(() => new Promise((done) => { const from = scrollY, start = performance.now(), step = () => { const share = Math.min(1, (performance.now() - start) / 200); scrollTo({ top: from + (300 - from) * share, behavior: "instant" }); share < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step) }))
    await choose("interaction"); steps["right after a pull"] = await seen
    for (const [when, step] of Object.entries(steps)) assert(step < 20, `${engine} ${size.join("x")}, a word chosen ${when}: another goes ${step.toFixed(0)} px in one frame`)
    assert.deepEqual(errors, [], "no errors"); await context.close()
    pass(`words ${engine} ${size.join("x")}: they go over to their new places, ${Object.entries(steps).map(([when, step]) => `${when} by ${step.toFixed(0)} px a frame`).join(", ")} at most`)
  }
}

// ---------- pull ----------
// What is in a picture of the page: the header's rule, the logo's rows, and what stands down
// the left margin, all in CSS px.
// (Two dozen at a time: a tablet's two hundred at once were more than a page can be told.)
const measure = async (paper, frames, width) => {
  const seen = []
  for (let from = 0; from < frames.length; from += 24) seen.push(...await measureSome(paper, frames.slice(from, from + 24), width))
  return seen
}
const measureSome = (paper, frames, width) => paper.evaluate(async ({ frames, width }) => {
  const out = [], canvas = new OffscreenCanvas(1, 1), ink = canvas.getContext("2d", { willReadFrequently: true })
  for (const data of frames) {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
    canvas.width = image.width; canvas.height = image.height; ink.drawImage(image, 0, 0)
    const { data: px } = ink.getImageData(0, 0, image.width, image.height), s = image.width / width, W = image.width
    const light = (x, y) => (px[(y * W + x) * 4] + px[(y * W + x) * 4 + 1] + px[(y * W + x) * 4 + 2]) / 3
    const share = (y) => { let n = 0; for (let x = 0; x < W; x += 3) n += light(x, y) < 165; return n / Math.ceil(W / 3) }
    // (It goes from edge to edge, as no line in a picture does; a picture may stand right
    // under it.)
    const across = (y) => share(y) > 0.93 && light(Math.round(4 * s), y) < 165 && light(W - Math.round(4 * s), y) < 165
    let rule = null
    for (let y = Math.min(image.height, Math.round(215 * s)) - 1; y > 60 * s; y -= 1) if (across(y) && Math.max(share(y - 4), share(y - 5)) < 0.75) { rule = y; break }
    let first = null, last = null
    for (let y = 0; y < (rule ? rule - 3 : 80 * s); y += 1) { let n = 0; for (let x = Math.round(12 * s); x < 140 * s; x += 1) n += light(x, y) < 140; if (n > 1) { first ??= y; last = y } }
    const margin = []; for (let y = 0; y < image.height; y += 1) { const k = (y * W + Math.round(5 * s)) * 4; margin.push([px[k], px[k + 1], px[k + 2]]) }
    out.push({ rule: rule && rule / s, logo: first === null ? null : [first / s, last / s], margin, s })
  }
  return out
}, { frames, width })
if (wanted("pull")) {
  const paper = await (await launch("chromium")).newPage()
  const pulls = async (page, list) => {
    const cdp = await page.context().newCDPSession(page), frames = []
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
    cdp.on("Page.screencastFrame", ({ data, sessionId }) => { frames.push(data); cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}) })
    await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 })
    const { width, height } = page.viewportSize()
    for (const [yDistance, speed] of list) { await cdp.send("Input.synthesizeScrollGesture", { x: Math.round(width * 0.4), y: Math.round(height * (yDistance < 0 ? 0.85 : 0.4)), yDistance, speed, gestureSourceType: "touch", preventFling: true }); await sleep(450) }
    await cdp.send("Page.stopScreencast"); return frames
  }
  for (const size of looked([[412, 780], [360, 640]], (size) => size)) {
    const { page, context } = await open("chromium", size, { userAgent: PHONE, deviceScaleFactor: 2 })
    const seen = await measure(paper, await pulls(page, [[-420, 2600], [420, 2600], [-420, 1200], [420, 1200]]), size[0])
    const rest = seen.find((frame) => frame.rule && Math.abs(frame.rule - 185.5) < 1.5 && frame.logo), high = rest.logo[1] - rest.logo[0], middle = (rest.logo[0] + rest.logo[1]) / 2 - rest.rule / 2
    let moving = 0, most = 0
    for (const { rule, logo } of seen) {
      assert(rule && rule > 82, `${size.join("x")}: the header is there, with its rule (${rule})`)
      if (rule > 187) continue // (Pulled down past the top.)
      const at = Math.min(1, Math.max(0, (185.5 - rule) / 102)), scale = (150 - 98 * at) / 150
      if (at > 0.02 && at < 0.98) moving += 1
      assert(logo, `${size.join("x")}: the logo is there with the rule at ${rule}`)
      const off = Math.max(Math.abs((logo[0] + logo[1]) / 2 - rule / 2 - middle * scale), Math.abs(logo[1] - logo[0] - high * scale) / 2)
      most = Math.max(most, off); assert(off < 3, `${size.join("x")}: the logo is ${off.toFixed(1)} px from where the rule at ${rule} says`)
    }
    assert(moving > 6, `enough frames on the way (${moving})`)
    pass(`pull ${size.join("x")}: ${seen.length} frames, ${moving} on the way, the logo ${most.toFixed(1)} px off at most`)
    await context.close()
  }
  for (const [name, size, x] of looked([["phone", [412, 780], 206], ["unfolded phone", [951, 585], 240], ["tablet", [820, 1106], 410], ["tablet lying down", [1180, 746], 400]])) {
    const { page, context } = await open("chromium", size, { userAgent: PHONE })
    await openArticle(page, x)
    const colours = await page.evaluate(() => [".project-card.is-project-preview", ".project-detail-drawer"].map((name) => { const c = new OffscreenCanvas(1, 1).getContext("2d"); c.fillStyle = getComputedStyle(document.querySelector(name)).backgroundColor; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) }))
    const seen = await measure(paper, await pulls(page, [[-420, 1600], [420, 1600], [-420, 2800], [420, 2800]]), size[0]), near = (a, b) => Math.max(...a.map((value, k) => Math.abs(value - b[k]))) < 26
    let most = 0, with_ = 0
    const odd = []
    for (const { margin, s } of seen) {
      const bar = margin.map((colour, y) => (near(colour, colours[0]) ? y : -1)).filter((y) => y > 60 * s); if (!bar.length) continue
      const end = bar.at(-1), sheet = margin.findIndex((colour, y) => y > end && near(colour, colours[1])); with_ += 1
      if (sheet > 0) most = Math.max(most, (sheet - end - 1) / s)
      // The bar in one piece, right under it one rule, and then what is under the bar.
      if (end > margin.length - 10) continue
      const under = margin.slice(end + 1, end + 9).map((colour) => colour[0] + colour[1] + colour[2] < 330), rows = under.filter(Boolean).length
      if (bar.length !== end - bar[0] + 1) odd.push("something of the bar below the rule")
      else if (!rows) odd.push("no rule under the bar")
      else if (under.indexOf(true) > 1 || rows > 2) odd.push(`${rows} dark rows, ${under.indexOf(true)} under the bar`)
    }
    assert(with_ > 20, `${name}: enough frames with the bar (${with_})`)
    assert(most <= 6, `${name}: ${most} px of paper between the bar and its article`)
    // (One frame in a hundred: the browser itself may show the page and what goes with it by
    // its clock a frame apart.)
    assert(odd.length <= Math.max(1, with_ / 100), `${name}: in ${odd.length} of ${with_} frames ${[...new Set(odd)].join(", ")}`)
    pass(`pull ${name} ${size.join("x")}: the bar reaches its article in all of ${with_} frames, with one rule between them${odd.length ? ` in all but ${odd.length}` : ""}`)
    await context.close()
  }
}

// ---------- seam ----------
if (wanted("seam")) {
  for (const [engine, size, dots, article] of looked([["webkit", [390, 700], 3], ["chromium", [820, 1106], 2, true], ["webkit", [951, 585], 2], ["chromium", [412, 780], 3, true]])) {
    const { page, context, to } = await open(engine, size, { deviceScaleFactor: dots }), name = `${engine} ${size.join("x")}${article ? ", article" : ""}`
    await (article ? openArticle : openBar)(page, size[0] * (size[0] < size[1] ? 0.5 : 0.25))
    const { top, high, header } = await page.evaluate(() => { const { style } = document.querySelector(".project-bar-ground"); return { top: parseFloat(style.top), high: parseFloat(style.height), header: parseFloat(document.querySelector(".site-header").style.getPropertyValue("--header-compact-height")) } })
    const bar = () => page.evaluate(() => { const { top, bottom } = document.querySelector(".project-card.is-project-preview").getBoundingClientRect(); return [top, bottom] })
    await to(top + high, 600); const [upper, lower] = await bar(), small = top + high - (lower - upper) - header, meets = top - header
    const places = [...[0.1, 0.27, 0.44, 0.61, 0.78, 0.95].map((share) => meets + (small - meets) * share), ...[-1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5].map((off) => small + off), small + 20, small + 77.5]
    let thin = 99, thick = 0, passing = 0
    for (const y of places) {
      await to(y, 260)
      const [, end] = await bar(), { data, width, height } = PNG.sync.read(await page.screenshot({ clip: { x: 0, y: Math.floor(end) - 12, width: 8, height: 24 } }))
      const colour = (row) => [0, 1, 2].map((k) => data[(row * width + 4) * 4 + k])
      const dark = Array.from({ length: height }, (_, row) => colour(row).reduce((a, b) => a + b) < 330)
      const rows = dark.filter(Boolean).length, lines = dark.filter((is, row) => is && !dark[row - 1]).length, where = `${name}, ${(y - small).toFixed(1)} px from where the bar is small`
      assert(lines === 1, `${where}: ${lines} rules under it`)
      const after = colour(Math.min(height - 1, dark.lastIndexOf(true) + 2)), own = colour(0)
      assert(Math.max(...own.map((value, k) => Math.abs(value - after[k]))) > 20, `${where}: the bar goes on below its rule`)
      // (While the page's rule goes in under the bar and the bar's own comes out, a row at
      // either end may be mixed.)
      if (y > small && y < small + 1.6) passing = Math.max(passing, rows)
      else { thin = Math.min(thin, rows); thick = Math.max(thick, rows) }
    }
    assert(thin >= dots - 1 && thick <= dots + 1 && passing <= dots + 2, `${name}: a rule of ${dots} rows has ${thin} to ${thick}, and ${passing} as one takes the other's place`)
    pass(`seam ${name}: one rule under the bar at ${places.length} places, ${thin === thick ? thin : `${thin} to ${thick}`} rows of ${dots}`)
    await context.close()
  }
}

// ---------- foot ----------
if (wanted("foot")) {
  const { page, context, errors, to } = await open("webkit", [390, 700])
  const second = () => page.evaluate(() => { const card = document.querySelectorAll("[data-project-card]")[1]; card.scrollIntoView({ block: "center", behavior: "instant" }); return card.getBoundingClientRect().top + 60 })
  const look = () => page.evaluate(() => {
    const card = document.querySelector(".project-card.is-project-preview"), { top, bottom } = card.getBoundingClientRect()
    const pinned = document.elementsFromPoint(innerWidth / 2, innerHeight - 3).filter((element) => { for (let at = element; at; at = at.parentElement) if (/fixed|sticky/.test(getComputedStyle(at).position) && getComputedStyle(at).display !== "contents") return true })
    return { top, bottom, position: getComputedStyle(card).position, over: getComputedStyle(card.querySelector(".project-bar-over")).visibility, pinned: pinned.map((element) => element.className || element.tagName).slice(0, 2).join(", ") }
  })
  for (const article of [false, true]) {
    const y = await second(); await sleep(500)
    await page.touchscreen.tap(195, y)
    await page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 }); await sleep(900)
    if (article) {
      const { top } = await look()
      await page.touchscreen.tap(195, top + 90)
      await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(900)
    }
    const what = article ? "with its article" : "in the list"
    // Its place on the page, from the ground it stands on.
    const { from, high, header } = await page.evaluate(() => { const { style } = document.querySelector(".project-bar-ground"); return { from: parseFloat(style.top), high: parseFloat(style.height), header: parseFloat(document.querySelector(".site-header").style.getPropertyValue("--header-compact-height")) } })
    for (const [where, at] of [["half below the window", from + high / 2 - 700], ["a little below it", from + high + 12 - 700], ["just on it", from + high - 6 - 700], ["at the header", from - header], ["small", from - header + 500], ["below the window again", from + high / 2 - 700]]) {
      await to(Math.max(0, at), 500)
      const now = await look()
      assert.equal(now.pinned, "", `${what}, ${where}: nothing pinned at the foot of the screen`)
      if (now.position === "relative") assert.equal(now.over, "hidden", `${what}, ${where}: nothing comes up in a bar that goes with the page`)
      if (where === "at the header" || where === "small") assert(now.position === "sticky" && Math.abs(now.top - header) < 1, `${what}, ${where}: the bar is pinned at ${header}, not ${now.position} at ${now.top.toFixed(1)}`)
    }
    // A flick that is told to the script in two steps: it is there after the second.
    await to(from + high / 2 - 700); await page.evaluate((y) => new Promise((done) => { scrollTo({ top: y - 60, behavior: "instant" }); requestAnimationFrame(() => { scrollTo({ top: y + 40, behavior: "instant" }); requestAnimationFrame(() => requestAnimationFrame(done)) }) }), from - header)
    assert(Math.abs((await look()).top - header) < 1, `${what}: pinned in time`)
    await page.keyboard.press("Escape")
    await page.waitForFunction(() => !document.querySelector(".is-project-preview, .project-detail-drawer, .project-preview-exit-ghost") && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 }); await sleep(500)
    assert.equal(await page.evaluate(() => document.querySelectorAll("[data-project-bar-loose]").length), 0, "nothing of it is left")
  }
  assert.deepEqual(errors, [], "no errors"); await context.close()
  pass("foot: an open bar is pinned only when all of it is on the screen, in the list and with its article")
}

// ---------- column ----------
if (wanted("column")) {
  const look = (page) => page.evaluate(() => {
    const box = (name) => { const element = document.querySelector(name); if (!element?.getClientRects().length) return null; const r = element.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] }
    const middle = innerHeight / 2, edge = innerWidth - 5, stands = []
    for (const element of document.querySelectorAll("*")) {
      const style = getComputedStyle(element)
      if (element.matches(":popover-open, dialog[open]")) stands.push(`${element.className || element.tagName} in the top layer`)
      if (style.position !== "fixed" && style.position !== "sticky" || style.display === "none") continue
      const r = element.getBoundingClientRect()
      if (r.width && r.right > edge && r.left < innerWidth && r.top <= middle && r.bottom >= middle) stands.push(`${style.position} ${element.className}`)
    }
    return {
      on: document.documentElement.hasAttribute("data-side-strip"), stands, wide: document.documentElement.scrollWidth, side: scrollX,
      header: box(".site-header"), head: box(".side-strip--head"), card: box(".project-card.is-project-preview"), bar: box(".side-strip--bar > b"), sheet: box(".project-detail-drawer"),
      free: [...document.querySelectorAll("body, body *")].filter((element) => ["auto", "manipulation", "pan-x"].includes(getComputedStyle(element).touchAction)).length,
    }
  })
  const { page, context, errors, to } = await open("webkit", [382, 580], { screen: { width: 466, height: 678 }, deviceScaleFactor: 3 })
  const same = (a, b, what) => { assert(Math.abs(a[1] - b[1]) < 0.6 && Math.abs(a[3] - b[3]) < 0.6, `${what}: ${a[1].toFixed(1)}..${a[3].toFixed(1)} beside ${b[1].toFixed(1)}..${b[3].toFixed(1)}`) }
  // The same colours beside the page as at its left margin, where nothing is printed, row for
  // row. (Between two of them a row or two may be mixed otherwise.)
  const beside = async (what) => {
    const y = await page.evaluate(() => scrollY), { data, width, height } = PNG.sync.read(await page.screenshot({ fullPage: true, clip: { x: 0, y, width: 466, height: 580 } })), s = width / 466
    const off = Array.from({ length: height }, (_, row) => { const [a, b] = [4, 430].map((x) => (row * width + Math.round(x * s)) * 4); return Math.max(...[0, 1, 2].map((k) => Math.abs(data[a + k] - data[b + k]))) > 24 })
    let run = 0, most = 0, at = 0
    off.forEach((is, row) => { run = is ? run + 1 : 0; if (run > most) { most = run; at = row / s } })
    assert(most <= 2 * s, `${what}: ${(most / s).toFixed(0)} rows beside the page have another colour, down to ${at.toFixed(0)}`)
  }
  const check = async (now, what) => {
    assert(now.on && now.wide >= 466, `${what}: the page goes on past its edge`)
    assert.deepEqual(now.stands, [], `${what}: nothing pinned at the page's edge, half way down`)
    assert.equal(now.free, 0, `${what}: no finger can push the page to the side`)
    same(now.head, now.header, `${what}: the header's end`)
    if (now.card) { same(now.bar, now.card, `${what}: the bar's end`); assert(now.bar[0] <= now.card[2] && now.bar[2] >= 466, `${what}: the bar reaches the screen's edge`) }
    await beside(what)
  }
  await check(await look(page), "list")
  await to(300); await check(await look(page), "list, scrolled"); await to(0)
  await openBar(page, 190); await sleep(900); await check(await look(page), "bar")
  for (const y of [60, 160, 260, 500]) { await to(y); await check(await look(page), `bar at ${y}`) }
  await to(0); await tapFirst(page, 190)
  await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(1200); await check(await look(page), "article")
  for (const y of [180, 320, 800]) { await to(y, 700); await check(await look(page), `article at ${y}`) }
  // Its last rule comes to the small bar and carries it off.
  const end = await page.evaluate(() => { const drawer = document.querySelector(".project-detail-drawer").getBoundingClientRect(), bar = document.querySelector(".project-card.is-project-preview").getBoundingClientRect(); return drawer.bottom + scrollY - bar.bottom })
  for (const off of [-30, 0, 24, 60]) { await to(end + off, 700); await check(await look(page), `article, ${off} px from where it carries the bar off`) }
  // From this project to the next, and that one closed again.
  const parts = () => page.evaluate(() => [...document.querySelectorAll(".side-strip, .project-bar-ground")].map(({ className }) => className.replace(/^side-strip /, "")).sort().join(", "))
  const quiet = () => page.waitForFunction(() => !document.querySelector(".project-preview-exit-ghost, [data-project-preview-motion]") && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 })
  await to(0); await page.keyboard.press("Escape")
  await page.waitForFunction(() => !document.querySelector(".is-project-preview, .project-detail-drawer, .project-preview-exit-ghost") && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 }); await sleep(600)
  assert.equal(await parts(), "side-strip--head, side-strip--room", "closed, nothing of the bar is left beside the page")
  for (const card of [0, 1, 0]) {
    const y = await page.evaluate((card) => { const c = document.querySelectorAll("[data-project-card]")[card]; c.scrollIntoView({ block: "center", behavior: "instant" }); return c.getBoundingClientRect().top + 60 }, card)
    await sleep(500); await page.touchscreen.tap(190, y); await sleep(900); await quiet(); await sleep(1200)
  }
  assert.equal(await parts(), "project-bar-ground, side-strip--bar, side-strip--head, side-strip--room", "one bar open, and only its own parts are there")
  await page.setViewportSize({ width: 669, height: 867 }); await sleep(1200)
  const unfolded = await look(page)
  assert(!unfolded.on && !unfolded.head && unfolded.wide <= 670, "unfolded, nothing of it is left")
  assert.deepEqual(errors, [], "no errors"); await context.close()
  const plain = await open("webkit", [390, 664], { screen: { width: 390, height: 844 } })
  assert.equal((await look(plain.page)).on, false, "no other phone has it"); await plain.context.close()
  pass("column: header, bar and sheet go on to the edge of the Duo's outer screen in every state, and only there")
}

// ---------- mouse ----------
if (wanted("mouse")) {
  // An iPhone Duo and phones with a pen say that a fine pointer could hover.
  const { page, context } = await open("webkit", [382, 580], { before: () => {
    const real = matchMedia.bind(window)
    window.matchMedia = (query) => real(query.replace(/\(any-hover: hover\)|\(any-pointer: fine\)/g, "(min-width: 0px)"))
  } })
  const own = () => page.evaluate(() => document.querySelectorAll(".red-invert-cursor, [data-paragraph-hover-caret]").length)
  await page.touchscreen.tap(190, 500); await sleep(400)
  assert.equal(await own(), 0, "nothing under a finger")
  await sleep(1200)
  await page.mouse.move(150, 300); await page.mouse.move(160, 310); await sleep(300)
  assert.equal(await own(), 2, "both, once a mouse has moved")
  await context.close()
  pass("mouse: the site's cursor and caret wait for a mouse")
}

// ---------- pinch ----------
if (wanted("pinch")) {
  const markup = readFileSync(new URL("../index.html", import.meta.url), "utf8"), scripts = [...markup.slice(markup.indexOf("<body")).matchAll(/<script[^>]*src="[^"]*?([\w-]+\.js)/g)].map(([, name]) => name)
  assert.equal(scripts[0], "enlarged-view.js", "it hears of a resize before every other script")
  assert.match(markup, /name="viewport" content="[^"]*minimum-scale=1"/, "the page cannot be made smaller than the screen")
  const count = () => { window.__resizes = 0; addEventListener("load", () => addEventListener("resize", () => { window.__resizes += 1 })) }
  {
    const { page, context, errors } = await open("chromium", [412, 780], { userAgent: PHONE, before: count }), cdp = await context.newCDPSession(page)
    await openArticle(page, 206)
    const look = () => page.evaluate(() => ({ words: document.querySelector(".project-detail-drawer p").getBoundingClientRect().top + scrollY, y: scrollY, bar: document.querySelector(".project-card.is-project-preview").getBoundingClientRect().height, scale: visualViewport.scale, resizes: window.__resizes }))
    const before = await look()
    await cdp.send("Input.synthesizePinchGesture", { x: 206, y: 580, scaleFactor: 2, relativeSpeed: 800, gestureSourceType: "touch" }); await sleep(1500)
    const near = await look()
    assert(near.scale > 1.8, `the pinch enlarges (${near.scale})`)
    assert.equal(near.resizes, before.resizes, "no resize comes of it")
    assert(Math.abs(near.y - before.y) < 1 && Math.abs(near.words - before.words) < 1 && Math.abs(near.bar - before.bar) < 1, `the page stays where it is: ${JSON.stringify([before, near])}`)
    await cdp.send("Input.synthesizePinchGesture", { x: 103, y: 180, scaleFactor: 0.4, relativeSpeed: 800, gestureSourceType: "touch" }); await sleep(1500)
    const back = await look()
    assert.equal(back.scale, 1, "and is never smaller than the screen")
    assert(Math.abs(back.words - before.words) < 1, "nothing on it has another place")
    assert.deepEqual(errors, [], "no errors"); await context.close()
  }
  {
    const { page, context, errors, to } = await open("webkit", [390, 664], { screen: { width: 390, height: 844 }, before: `(${count})();(${() => {
      const own = Object.fromEntries(["innerWidth", "innerHeight"].map((name) => [name, Object.getOwnPropertyDescriptor(window, name)])), size = (name) => own[name].get.call(window)
      const now = window.__pinch = { scale: 1, top: 0 }, view = new EventTarget()
      for (const name of Object.keys(own)) Object.defineProperty(window, name, { configurable: true, enumerable: true, get: () => Math.round(size(name) / now.scale) })
      for (const [name, get] of Object.entries({ scale: () => now.scale, width: () => size("innerWidth") / now.scale, height: () => size("innerHeight") / now.scale, offsetTop: () => now.top, offsetLeft: () => 0, pageTop: () => scrollY, pageLeft: () => scrollX })) Object.defineProperty(view, name, { get })
      Object.defineProperty(window, "visualViewport", { configurable: true, get: () => view })
      Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, get: () => 5 })
    }})()` })
    const pinch = async (scale, top) => { await page.evaluate(([scale, top]) => { Object.assign(window.__pinch, { scale, top }); visualViewport.dispatchEvent(new Event("resize")) }, [scale, top]); await sleep(700) }
    const look = () => page.evaluate(() => ({ width: innerWidth, resizes: window.__resizes, fold: document.documentElement.dataset.headerFold || "", enlarged: document.documentElement.hasAttribute("data-enlarged"), logo: document.querySelector(".brand-logo").getBoundingClientRect().height, header: document.querySelector(".site-header").getBoundingClientRect().height, y: scrollY }))
    const before = await look()
    assert.equal(before.fold, "touch", "the browser draws the header")
    await pinch(1.7, 0)
    await page.setViewportSize({ width: 391, height: 664 }); await sleep(500)
    const near = await look()
    assert(near.enlarged && near.width === before.width && near.resizes === before.resizes, `the window is as wide as before, and nobody hears of a resize: ${JSON.stringify(near)}`)
    assert.equal(near.fold, "", "the script draws the header meanwhile")
    // The part that is seen has moved down in the window, and the window not at all.
    await pinch(1.7, 60); await to(60, 700)
    const down = await look()
    assert(Math.abs(down.header - before.header) < 1 && Math.abs(down.logo - before.logo) < 1, `the header stays as it is: ${JSON.stringify([before, down])}`)
    await page.setViewportSize({ width: 390, height: 664 }); await to(0); await pinch(1, 0)
    const back = await look()
    assert(back.fold === "touch" && !back.enlarged && Math.abs(back.logo - before.logo) < 1, `and the browser draws it again: ${JSON.stringify(back)}`)
    assert.deepEqual(errors, [], "no errors"); await context.close()
  }
  pass("pinch: a page enlarged with two fingers stays where it is, and nothing on it is set out anew")
}

for (const browser of Object.values(browsers)) await browser.close()

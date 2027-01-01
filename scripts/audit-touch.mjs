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
//   words    a word chosen part-way, or right after a pull, or right before one: the others go
//            over to their new places, in size too, none is there in one frame.
//   pull     quick pulls with a real finger's scroll on a phone four times slower than this
//            computer: in every frame shown the header is there, the logo is where its rule
//            says, the menu is seen, no paper lies between an open bar and what is under it,
//            and there is one rule between the two.
//   carried  what lies at an open bar's place goes with it in every frame: when its article
//            comes out and the last of its faces with it, when that is called back after a
//            pull, and when the phone is turned.
//   seam     wherever the page stops, there is one rule under the bar, and it is as thick as
//            any other: looked at a fraction of a pixel apart where the bar gets small.
//   foot     Safari fills the foot of a phone's screen with the colour of whatever pinned thing
//            touches the window's lower edge, and does not stop when it has gone: an open bar
//            is pinned only when all of it is on the screen, and then it is, in time. Nor is
//            it for a single frame when the article of a tall one comes out.
//   column   the iPhone Duo's outer screen: the header, the bar with its rules and the sheet
//            go on past the page's edge, row for row and in the same colours, and nothing
//            there keeps Safari from showing it. (Whether it does is only seen on the phone
//            or in its simulator.) What is held in the window there is pinned by the browser,
//            in a box of its own beside the page; the rules that go by the scroll's clock are
//            told Safari anew in every frame of a scroll (src/scroll-clock.js). Unfolded and
//            folded again it is all there in the first frame at the old width, and in between
//            Safari has found nothing that it would keep the column for (src/side-strip.js).
//   mouse    no cursor and no caret of the site's own before there is a mouse.
//   pinch    a page enlarged with two fingers stays where it is, and nothing on it is set
//            out anew. In Chromium with a real pinch; in WebKit, which takes none here, as
//            Safari tells a page of one: innerWidth and scrollY are those of the part that
//            is seen (src/enlarged-view.js).
//
//   node scripts/audit-touch.mjs [origin] [--only=columns,width,header,words,pull,carried,seam,foot,column,mouse,pinch]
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
// One damage each, the part that has to find it, and what it has to say of it: another
// complaint does not count. `css` and `script` are put into the page, `source` changes a
// module on its way there, `text` what `columns` reads.
const BREAKS = {
  "one place no longer asks about unfolded phones": { part: "columns", says: /in the same words|places/, windows: "none", text: (file, text) => (file === "styles.css" ? text.replace(/@media\s+\(min-width: 981px\) and \(orientation: landscape\),[^{]*\{/, "@media (min-width: 981px) {") : text) },
  "rows of an unfolded phone lose the room for a third line": { part: "columns", says: /row|high/, css: "@media (max-width: 706px) { html:root body { --project-slot-height: round(up, calc(var(--project-slot-media) + var(--project-caption-step) * 6), 1px) !important } }" },
  "the header goes by the window's width": { part: "width", says: /a phone of 390 px/, script: () => Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, get() { return this === document.documentElement ? innerWidth : this.offsetWidth } }) },
  "the chosen word's line cannot be seen": { part: "header", says: /ink|has its line/, windows: "412x780", css: 'html[data-header-fold="touch"] .nav-item .nav-detail { opacity: 0 !important }' },
  "the page is wider than the window after a jump": { part: "header", says: /px wide/, windows: "382x580", css: ".header-inner { overflow-x: visible !important }" },
  "the words are at their new places at once": { part: "words", says: /in one frame/, windows: "390x844", script: () => { const animate = Element.prototype.animate; Element.prototype.animate = function (frames, options) { return animate.call(this, frames, options?.composite ? { ...options, duration: 0 } : options) } } },
  "a pull right after a choice begins where the words were before it": { part: "words", says: /right before a pull/, windows: "390x844", source: ["header-touch-fold.js", "between || !nav.stale() ? null : nav.rested(small)", "null"] },
  "the room for a line is worked out while the words still glide": { part: "words", says: /rest|in one frame/, windows: "390x844", source: ["nav-spacing-guard.js", "nav.glide?.(item) || [0, 1]", "[0, 1]"], also: ["header-touch-fold.js", "(between || onTheWay()) && nav.stale()", "nav.stale()"] },
  "a word's size is changed in one frame": { part: "words", says: /letters grow/, windows: "390x844", source: ["header-touch-fold.js", "if (Math.hypot(x, y) < 0.3 && Math.abs(scale - 1) < 0.002) return", "if (Math.hypot(x, y) < 0.3) return"] },
  "the chosen word's line lies beside its place part-way": { part: "header", says: /the detail line/, windows: "412x780", source: ["header-touch-fold.js", "line.map(({ x, y, scale }) => ({ translate: `${px(x)} ${px(y)}`", "line.map(({ x, y, scale }, k) => ({ translate: `${px(x + (k > 3 && k < 21 ? 20 : 0))} ${px(y)}`"] },
  "the menu cannot be seen while the page moves": { part: "pull", says: /the menu is seen/, windows: "360x640", css: 'html[data-header-motion="moving"] .nav-list { visibility: hidden !important }' },
  "faces that arrive leave the bar's ground behind": { part: "carried", says: /comes out/, source: ["main.js", "  paintProjectBarGround()\n  requestProjectDetailHeaderUpdate()", "  takeProjectBarGround()\n  requestProjectDetailHeaderUpdate()"], also: ["main.js", "drawerState.motion?.bring?.(barGroundParts())", ""] },
  "carried up, the bar has no upper rule": { part: "carried", says: /keeps its upper rule/, source: ["project-bar-ground.js", "(stage ? { ...rules", "(false ? { ...rules"] },
  "carried up, the bar has two": { part: "carried", says: /one upper rule/, source: ["project-bar-ground.js", "ground.style.clipPath = bar > slot ?", "ground.style.clipPath = false ?"] },
  "called back, the edge in the bar stays behind": { part: "carried", says: /called back/, source: ["main.js", "      raiseProjectBarGround(unfolded)\n", ""] },
  "turned, the edge in the bar goes by the header to come": { part: "carried", says: /turned/, css: "body[data-layout-transition] .project-bar-over { visibility: visible !important }" },
  "landed, the bar has its upper rule for a frame": { part: "carried", says: /no upper rule of its own/, source: ["project-bar-ground.js", "(!landing || ", "(true || "] },
  "off the header again, the bar's end stands where it was pulled to": { part: "carried", says: /stands where the bar does/, source: ["project-bar-ground.js", "  alignSideBar(bar)", "  if (away > 0) alignSideBar(bar)"] },
  "the ground is still asked for once a wheel has taken it": { part: "carried", says: /never lands/, source: ["project-bar-ground.js", "  if (!of) return\n  const [bar, slot]", "  const [bar, slot]"] },
  "a picture that comes late colours the bar alone": { part: "carried", says: /comes late gives/, source: ["main.js", "    paintProjectBarGround()\n    requestProjectDetailHeaderUpdate()\n  }\n  return true", "  }\n  return true"] },
  "a tall bar is pinned for a frame as its article comes out": { part: "foot", says: /comes out/, source: ["main.js", "  state.from = scene.bar.bottom\n", ""] },
  "what is held in the window is told Safari once": { part: "column", says: /in every frame/, source: ["scroll-clock.js", "if (!enlarged()) handOver(!moving)", "if (!enlarged() && !moving) handOver(true)"] },
  "the header is gone in some frames": { part: "pull", says: /the header is there|the logo is there/, windows: "360x640", css: '@keyframes gone { 0%, 49% { opacity: 0 } 50%, 100% { opacity: 1 } } html[data-header-motion="moving"] .site-header { animation: gone 100ms steps(1) infinite }' },
  "a bar that is still too long covers the rule": { part: "pull", says: /no rule under the bar|dark rows/, windows: "820x1106", css: ".project-bar-over { display: none !important }" },
  "the small bar has a second line": { part: "seam", says: /rules under it/, windows: "390x700", css: "html[data-project-bar-small] .catalog .project-row > .project-card.is-project-preview[data-project-card][data-card-side]::before { opacity: 1 !important; translate: none !important; top: auto !important; bottom: 4px !important }" },
  "the small bar's rule is not at its edge": { part: "seam", says: /rules under it|goes on below/, windows: "390x700", css: "html[data-project-bar-small] .catalog .project-row > .project-card.is-project-preview[data-project-card][data-card-side]::after { bottom: 4px !important }" },
  "a bar is pinned at the foot of the screen": { part: "foot", says: /pinned at the foot/, css: ".catalog .project-row > .project-card.is-project-preview[data-project-card][data-card-side][data-project-bar-loose] { position: sticky !important; top: 84px !important }" },
  "a bar is not pinned at the header": { part: "foot", says: /the bar is pinned at|pinned in time/, css: ".catalog .project-row > .project-card.is-project-preview[data-project-card][data-card-side]:not([data-project-bar-loose]) { top: 40px !important }" },
  "what is held beside the page is pinned on the page itself": { part: "column", says: /a layer of its own/, css: ".side-strip { will-change: auto !important }" },
  "the header's end lies on the level of what goes by under it": { part: "column", says: /goes by under its end|carries the bar off/, css: ".side-strip--over { z-index: 18 !important }" },
  "lying, the open header has the column": { part: "column", says: /lying, Safari finds nothing/, css: "@media (max-height: 420px) { .side-guard { z-index: 19 !important } }" },
  "turned upright again, the page stays beside its place": { part: "column", says: /brought back at once/, source: ["side-strip.js", "    straighten(performance.now() + 1200)\n", ""] },
  "the old bar's end beside the page is left pinned while a script moves that": { part: "column", says: /goes with every step/, source: ["main.js", "follow() { seatBar(); ground.follow() }", "follow() { seatBar() }"] },
  "a bar's ground does not go on beside the page while it comes": { part: "column", says: /while a bar comes/, css: ".side-strip--ground > b { width: 0 !important }" },
  "no guard lies over the page": { part: "column", says: /Safari finds/, css: ".side-guard { display: none !important }" },
  "unfolded, the guard lies over the header as well": { part: "column", says: /upper edge/, css: ".side-guard { z-index: 90 !important }" },
  "the page goes on by so many pixels, whatever the window": { part: "column", says: /same share/, css: "html[data-side-strip] { --side-past: 100px !important }" },
  "a bar that is not pinned yet has its end pinned": { part: "column", says: /not pinned yet/, css: ".side-strip--bar[data-loose] > b { position: sticky !important; top: 84px !important }" },
  "the guard has nothing pinned in it": { part: "column", says: /Safari finds/, css: ".side-guard > i { position: static !important }" },
  "folded again, the column waits for the window to say so": { part: "column", says: /first frame/, source: ["side-strip.js", "new ResizeObserver(again).observe(root)", ""], also: ["side-strip.js", 'visualViewport?.addEventListener("resize", again, { passive: true })', ""] },
  "a mouse that a tap has left behind counts": { part: "mouse", says: /leaves a mouse behind/, source: ["invert-cursor.js", "Math.min(Math.hypot(clientX - x, clientY - y), Math.hypot(pageX - onPageX, pageY - onPageY)) > MOUSE_MOVES_PX", "true"] },
  "a mouse that is left behind twice counts": { part: "mouse", says: /at two places/, source: ["invert-cursor.js", 'type === "pointermove" && Math.min(', "Math.min("] },
  "a trackpad that only scrolls does not count": { part: "mouse", says: /turns a wheel/, source: ["invert-cursor.js", 'window.addEventListener("wheel", () => { noted = null }', 'window.addEventListener("wheel", () => {}'] },
  "a finger that has lifted a card is a pointer afterwards": { part: "mouse", says: /lift a card/, source: ["active-color-snow.js", "else if (draggedByPointer) rememberFinePointer(event)", "else rememberFinePointer(event)"] },
  "the mouse of a tap opens a booklet": { part: "mouse", says: /opens no booklet/, source: ["print-mockup-entry.js", 'event.pointerType === "touch" || window.__RED_MOUSE__?.isLeftBehind?.(event)', 'event.pointerType === "touch"'] },
  "a finger has a caret": { part: "mouse", says: /in the text has no caret/, source: ["main.js", 'if (event.pointerType === "touch" || window.__RED_MOUSE__?.isLeftBehind?.(event)) {\n      leave()', "if (false) {\n      leave()"] },
  "a computer's mouse is not heard after a finger": { part: "mouse", says: /heard right after a finger/, source: ["invert-cursor.js", " || ownPointer?.matches) return false", ") return false"] },
  "a mouse that clicks after a finger is taken for one": { part: "mouse", says: /nothing of taps/, source: ["header-touch-fold.js", 'if (pointerType === "mouse") took(false)', "if (false) took(false)"] },
  "a finger does not know which layout the mouse has left": { part: "mouse", says: /takes over/, source: ["header-touch-fold.js", '        small = document.body.dataset.headerCompact === "true"\n', ""] },
  "the column beside the page has neither colours nor rules": { part: "column", says: /have another colour/, css: "html[data-side-strip] :is(.project-detail-drawer, .project-detail-drawer-inner) { box-shadow: none !important } .side-strip--bar > b { background: none !important } .side-strip--bar i { display: none !important }" },
}
const broken = BREAKS[flag("broken")]
if (args.includes("--self-test")) {
  let missed = 0
  const names = Object.keys(BREAKS).filter((name) => wanted(BREAKS[name].part))
  const work = async () => {
    for (let name; (name = names.shift());) {
      const { part, windows: at } = BREAKS[name]
      const run = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), origin, `--only=${part}`, `--broken=${name}`, ...(at ? [`--windows=${at}`] : [])], { stdio: ["ignore", "ignore", "pipe"] })
      let said = ""
      run.stderr.on("data", (data) => { said += data })
      const code = await new Promise((done) => run.on("close", done))
      const found = code !== 0 && BREAKS[name].says.test(said.match(/AssertionError[^:]*: ([^\n]*)/)?.[1] || "")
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
// A finger that pulls the page, and two that enlarge it. On Windows the finger that Chromium makes up only comes down and
// goes up again, and the page stays where it is. There it is told step by step (and held a moment, so that nothing is
// flung), and the page is enlarged as on a trackpad.
const WINDOWS = process.platform === "win32"
const drag = async (cdp, { x, y, yDistance, speed }) => {
  if (!WINDOWS) return cdp.send("Input.synthesizeScrollGesture", { x, y, yDistance, speed, gestureSourceType: "touch", preventFling: true })
  const tell = (type, share) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: y + yDistance * share }] })
  await tell("touchStart", 0)
  for (let start = performance.now(), share = 0; share < 1; await sleep(4)) { share = Math.min(1, (performance.now() - start) * speed / 1000 / Math.abs(yDistance)); await tell("touchMove", share) }
  await sleep(120); await tell("touchMove", 1); await tell("touchEnd")
}
const enlarge = (cdp, { x, y, scaleFactor }) => cdp.send("Input.synthesizePinchGesture", { x, y, scaleFactor, relativeSpeed: 800, gestureSourceType: WINDOWS ? "mouse" : "touch" })
async function open(engine, [width, height], options = {}) {
  // held: what is asked for by such an address comes only once `free()` is called.
  const { touch = true, before, held, ...rest } = options
  const context = await (await launch(engine)).newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch && !engine.startsWith("firefox"), ...rest })
  const page = await context.newPage(), errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  if (before) await page.addInitScript(before)
  if (broken?.script) await page.addInitScript(broken.script)
  if (broken?.source) await page.route(new RegExp(`/src/(${[broken.source, broken.also].filter(Boolean).map(([name]) => name.replace(".", "\\.")).join("|")})`), async (route) => {
    const answer = await route.fetch()
    let text = await answer.text()
    for (const [name, from, to] of [broken.source, broken.also].filter(Boolean)) if (route.request().url().includes(`/${name}`)) { if (!text.includes(from)) throw new Error(`nothing to break: ${from}`); text = text.replace(from, to) }
    await route.fulfill({ response: answer, body: text })
  })
  if (broken?.css) await page.addInitScript((css) => addEventListener("DOMContentLoaded", () => { const style = document.createElement("style"); style.textContent = css; document.head.append(style) }), broken.css)
  let free = null
  if (held) { const gate = new Promise((done) => { free = done }); await page.route(held, async (route) => { await gate; await route.continue().catch(() => {}) }) }
  await page.goto(`${origin}/`, { waitUntil: held ? "commit" : "load", timeout: 60000 })
  await page.waitForFunction(() => document.querySelector(".nav-title") && document.fonts.status === "loaded")
  await sleep(1500)
  return { context, page, errors, free, to: async (y, wait = 450) => { await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y); await sleep(wait) } }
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
      // (Part-way it is of another length for a script that lays it out: what counts is where it ends.)
      if (stop.line && other.line && Math.max(stop.cut, other.cut) < 60) assert(far(stop.line.slice(1, 3), other.line.slice(1, 3)) < 1.5, `${engine} ${size.join("x")} at ${stop.at}: the detail line ends at ${stop.line.slice(1, 3).map((v) => v.toFixed(1))}, and with a mouse at ${other.line.slice(1, 3).map((v) => v.toFixed(1))}`)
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
    const typed = (name) => page.waitForFunction((name) => { const line = document.querySelector(`.nav-item[data-nav-category="${name}"] .nav-detail`), now = line?.classList.contains("is-typewriter-visible") ? line.textContent.length : 0, same = now && now === window.__typed?.[0] ? window.__typed[1] + 1 : 0; window.__typed = [now, same]; return same > 12 }, name)
    // How far a word went in one frame while the page stood, told for a frame of 1/60 s.
    const film = (ms) => page.evaluate((ms) => new Promise((done) => {
      const range = document.createRange(), places = () => [...document.querySelectorAll(".nav-title")].map((title) => { range.selectNodeContents(title); const { right, top, height } = range.getBoundingClientRect(); return [right, top, height] })
      const start = document.timeline.currentTime
      let last = null, most = 0, grown = 0
      const look = () => {
        const now = { at: document.timeline.currentTime, y: scrollY, places: places() }
        if (last && last.y === now.y) now.places.forEach(([right, top, height], index) => {
          const frames = Math.max(1, (now.at - last.at) / 16.7)
          most = Math.max(most, Math.hypot(right - last.places[index][0], top - last.places[index][1]) / frames); grown = Math.max(grown, Math.abs(height / last.places[index][2] - 1) / frames)
        })
        last = now
        if (now.at - start < ms) requestAnimationFrame(look)
        else done([most, grown])
      }
      requestAnimationFrame(look)
    }), ms)
    const steps = {}, sizes = {}
    // The word that was chosen has another size than the rest for as long as the others move.
    await to(0); await choose("game"); await typed("game"); await to(20, 900)
    let seen = film(1100); await sleep(60); await choose("interaction"); sizes["part-way"] = (await seen)[1]
    await to(0); await choose("graphic"); await sleep(2600); await to(50, 900)
    seen = film(1100); await sleep(60); await choose("game"); [steps["part-way"], sizes["further on"]] = await seen
    // A word chosen part-way, the page pulled on, and another word right after that.
    await sleep(900); await choose("graphic"); await sleep(90)
    seen = film(1300)
    await page.evaluate(() => new Promise((done) => { const from = scrollY, start = performance.now(), step = () => { const share = Math.min(1, (performance.now() - start) / 200); scrollTo({ top: from + (300 - from) * share, behavior: "instant" }); share < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step) }))
    await choose("interaction"); [steps["right after a pull"]] = await seen
    // Chosen, typed out, and the page pulled before the menu has been measured anew. The words
    // go on along the way they had and over to the new one. What neither of the two accounts
    // for: how far each word is from where it lies at rest at the same place of the fold, with
    // the one word chosen or with the other. The logo tells the place.
    const lie = () => page.evaluate(() => { const range = document.createRange(), logo = document.querySelector(".brand-logo").getBoundingClientRect(); return { high: logo.height, words: [...document.querySelectorAll(".nav-title")].map((title) => { range.selectNodeContents(title); const { right, top } = range.getBoundingClientRect(); return [right, top] }) } })
    const fold = await page.evaluate(() => { const { style } = document.querySelector(".site-header"); return parseFloat(style.getPropertyValue("--header-full-height")) - parseFloat(style.getPropertyValue("--header-compact-height")) })
    for (const [first, second, from, dest] of [["game", "interaction", 0, fold + 200], ["", "graphic", fold, 0]]) {
      const tables = []
      for (const name of [first, second]) {
        await page.reload({ waitUntil: "load" }); await page.waitForFunction(() => document.querySelector(".nav-title") && document.fonts.status === "loaded"); await sleep(1500)
        const table = []
        if (name) { await choose(name); await typed(name); await sleep(900) }
        for (let k = 0; k <= 16; k += 1) { await to(fold * k / 16, 200); table.push(await lie()) }
        tables.push(table)
      }
      await page.reload({ waitUntil: "load" }); await page.waitForFunction(() => document.querySelector(".nav-title") && document.fonts.status === "loaded"); await sleep(1500)
      if (first) { await choose(first); await typed(first); await sleep(900) }
      await to(from, 900); await choose(second); await typed(second); await sleep(150)
      const rows = await page.evaluate((dest) => new Promise((done) => {
        const range = document.createRange(), rows = [], after = new MessageChannel(), from = scrollY, start = performance.now()
        after.port1.onmessage = () => rows.push({ at: performance.now(), high: document.querySelector(".brand-logo").getBoundingClientRect().height, words: [...document.querySelectorAll(".nav-title")].map((title) => { range.selectNodeContents(title); const { right, top } = range.getBoundingClientRect(); return [right, top] }) })
        const step = () => { const share = Math.min(1, (performance.now() - start) / 300); scrollTo({ top: from + (dest - from) * share, behavior: "instant" }); after.port2.postMessage(0); if (performance.now() - start < 900) requestAnimationFrame(step); else done(rows) }
        requestAnimationFrame(step)
      }), dest)
      const at = (table, high) => { const k = Math.max(1, table.findIndex((row) => row.high <= high + 0.01)), [a, b] = [table[k - 1], table[k < 1 ? 1 : k] || table.at(-1)], share = Math.min(1, Math.max(0, (a.high - high) / (a.high - b.high || 1))); return a.words.map((word, i) => word.map((value, n) => value + (b.words[i][n] - value) * share)) }
      const off = tables.map((table) => rows.map(({ high, words }) => { const there = at(table, high); return words.map((word, i) => [word[0] - there[i][0], word[1] - there[i][1]]) }))
      const step = (of, k, i) => Math.hypot(of[k][i][0] - of[k - 1][i][0], of[k][i][1] - of[k - 1][i][1])
      // (Told for a frame of 1/60 s: a busy machine leaves some out, and the page goes on meanwhile.)
      const hop = Math.max(...rows.slice(1).flatMap(({ words, at }, k) => words.map((_, i) => Math.min(step(off[0], k + 1, i), step(off[1], k + 1, i)) / Math.max(1, (at - rows[k].at) / 16.7))))
      steps[`right before a pull ${from ? "up" : "down"}`] = hop * 20 / 13 // (at most 13)
    }
    for (const [when, step] of Object.entries(steps)) assert(step < 20, `${engine} ${size.join("x")}, a word chosen ${when}: another goes ${step.toFixed(0)} px in one frame`)
    for (const [when, grown] of Object.entries(sizes)) assert(grown < 0.05, `${engine} ${size.join("x")}, a word chosen ${when}: another's letters grow by ${(grown * 100).toFixed(0)} % in one frame`)
    // Chosen in the small header, and the page pulled on there: where they come to rest is where
    // they lie with that word chosen and nothing else done.
    {
      await page.reload({ waitUntil: "load" }); await page.waitForFunction(() => document.querySelector(".nav-title") && document.fonts.status === "loaded"); await sleep(1500)
      await to(fold + 100, 900)
      const there = {}, off = []
      for (const name of ["graphic", "interaction"]) { await choose(name); await typed(name); await sleep(1500); there[name] = (await lie()).words }
      for (const [first, second, wait] of [["game", "graphic", 250], ["graphic", "interaction", 600]]) {
        await choose(first); await typed(first); await sleep(1200); await choose(second); await sleep(wait)
        await page.evaluate((by) => new Promise((done) => { const from = scrollY, start = performance.now(), step = () => { const share = Math.min(1, (performance.now() - start) / 250); scrollTo({ top: from + by * share, behavior: "instant" }); share < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step) }), 220); await typed(second); await sleep(1500)
        off.push(...(await lie()).words.map((word, i) => Math.hypot(word[0] - there[second][i][0], word[1] - there[second][i][1])))
      }
      assert(Math.max(...off) < 0.5, `${engine} ${size.join("x")}, a word chosen in the small header and the page pulled on: the words rest ${Math.max(...off).toFixed(1)} px beside their places`)
    }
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
    const isRule = (y) => across(y) && Math.max(share(y - 4), share(y - 5)) < 0.75
    const logoAbove = (end) => { let first = null, last = null; for (let y = 0; y < end; y += 1) { let n = 0; for (let x = Math.round(12 * s); x < 140 * s; x += 1) n += light(x, y) < 140; if (n > 1) { first ??= y; last = y } } return [first, last] }
    let rule = null
    for (let y = Math.min(image.height, Math.round(215 * s)) - 1; y > 60 * s; y -= 1) if (isRule(y)) { rule = y; break }
    // Pulled down past the page's top the header comes down whole. Then its rule lies further down, and the large logo has come
    // with it: as high as ever, and as far above the rule. No other line of the page has that.
    for (let y = Math.round(215 * s); rule === null && y < Math.min(image.height, 420 * s); y += 1) if (isRule(y)) { const [top, foot] = logoAbove(y - 3); if (top !== null && Math.abs(foot - top - 150 * s) < 6 * s && Math.abs(y - foot - 18 * s) < 6 * s) rule = y; else break }
    // The menu's ink, beside the logo and above the rule, in CSS px.
    let menu = 0
    for (let y = 0; y < (rule ? rule - 3 : 80 * s); y += 1) for (let x = Math.round(W * 0.45); x < W * 0.98; x += 1) menu += light(x, y) < 140
    const [first, last] = logoAbove(rule ? rule - 3 : 80 * s)
    const margin = []; for (let y = 0; y < image.height; y += 1) { const k = (y * W + Math.round(5 * s)) * 4; margin.push([px[k], px[k + 1], px[k + 2]]) }
    out.push({ menu: menu / s / s, rule: rule && rule / s, logo: first === null ? null : [first / s, last / s], margin, s })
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
    for (const [yDistance, speed] of list) { await drag(cdp, { x: Math.round(width * 0.4), y: Math.round(height * (yDistance < 0 ? 0.85 : 0.4)), yDistance, speed }); await sleep(450) }
    await cdp.send("Page.stopScreencast"); return frames
  }
  for (const size of looked([[412, 780], [360, 640]], (size) => size)) {
    const { page, context } = await open("chromium", size, { userAgent: PHONE, deviceScaleFactor: 2 })
    // (A finger told step by step is seen in fewer frames: it pulls twice more.)
    const seen = await measure(paper, await pulls(page, [[-420, 2600], [420, 2600], [-420, 1200], [420, 1200], ...(WINDOWS ? [[-420, 1200], [420, 1200]] : [])]), size[0])
    const rest = seen.find((frame) => frame.rule && Math.abs(frame.rule - 185.5) < 1.5 && frame.logo), high = rest.logo[1] - rest.logo[0], middle = (rest.logo[0] + rest.logo[1]) / 2 - rest.rule / 2
    let moving = 0, most = 0
    const least = Math.min(...[rest, seen.findLast((frame) => frame.rule && frame.rule < 86)].map((frame) => frame.menu)) * 0.4
    for (const { rule, logo, menu } of seen) {
      assert(rule && rule > 82, `${size.join("x")}: the header is there, with its rule (${rule})`)
      assert(menu > least, `${size.join("x")}: the menu is seen with the rule at ${rule} (${menu.toFixed(0)} px of ink)`)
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
    // (One frame in sixty: the browser itself may show the page and what goes with it by its clock a frame apart, and on a
    // busy machine it does so a little more often. What is broken is so in far more.)
    assert(odd.length <= Math.max(1, with_ / 60), `${name}: in ${odd.length} of ${with_} frames ${[...new Set(odd)].join(", ")}`)
    pass(`pull ${name} ${size.join("x")}: the bar reaches its article in all of ${with_} frames, with one rule between them${odd.length ? ` in all but ${odd.length}` : ""}`)
    await context.close()
  }
}

// ---------- carried ----------
if (wanted("carried")) {
  const quiet = (page) => page.waitForFunction(() => !document.querySelector(".project-detail-drawer, .project-preview-exit-ghost, .is-project-preview") && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 })
  const openCard = async (page, index) => {
    const [x, y] = await page.evaluate((index) => { const card = document.querySelectorAll("[data-project-card]")[index]; card.scrollIntoView({ block: "center", behavior: "instant" }); const { left, width, top } = card.getBoundingClientRect(); return [left + width / 2, Math.max(top + 80, 160)] }, index)
    await sleep(500); await page.touchscreen.tap(x, y)
    await page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 }); await sleep(900)
  }
  // Where the bar, its ground and the edge that comes up in it are, after each frame's own layout.
  const film = (page, ms) => page.evaluate((ms) => new Promise((done) => {
    const seen = [], start = performance.now(), after = new MessageChannel()
    after.port1.onmessage = () => {
      const card = document.querySelector(".project-card.is-project-preview"), ground = document.querySelector(".project-bar-ground"), over = card?.querySelector(":scope > .project-bar-over")
      if (!card || !ground) return
      const bar = card.getBoundingClientRect(), under = ground.getBoundingClientRect(), edge = over?.getBoundingClientRect(), rule = getComputedStyle(card, "::before")
      seen.push({ ruled: rule.opacity !== "0" && !rule.translate.includes("-"), above: bar.top - under.top - (Number.parseFloat(ground.style.clipPath.slice(6)) || 0), off: bar.top - document.querySelector(".site-header").getBoundingClientRect().bottom, turning: document.body.hasAttribute("data-layout-transition"), y: scrollY, top: bar.top, bottom: bar.bottom, ground: under.top, foot: under.bottom, over: edge?.height && getComputedStyle(over).visibility === "visible" ? edge.top : null, state: document.querySelector(".project-detail-drawer")?.dataset.drawerState || "" })
    }
    const step = () => { after.port2.postMessage(0); if (performance.now() - start < ms) requestAnimationFrame(step); else done(seen) }
    requestAnimationFrame(step)
  }), ms)
  // (Under a finger the page may be a frame ahead; standing still it is all in one place.)
  const still = (seen) => seen.filter((now, k) => k && now.y === seen[k - 1].y)
  const tapBar = async (page) => { const y = await page.evaluate(() => document.querySelector(".project-card.is-project-preview").getBoundingClientRect().top + 60); await page.touchscreen.tap(page.viewportSize().width / 2, y) }
  {
    // (Unfolded: there a bar opens in the middle of the window and is carried up. On a phone it opens
    // at the header, audit-phone.mjs.)
    const { page, context, errors, to } = await open("chromium", [669, 867], { userAgent: PHONE })
    // The Chinese faces of the first article arrive while that is on its way.
    await page.route(/NotoSerif.*woff2/, async (route) => { await sleep(160); await route.continue() })
    await openCard(page, 3)
    let faces = page.evaluate(() => new Promise((done) => { const start = performance.now(); document.fonts.addEventListener("loadingdone", () => done(performance.now() - start)); setTimeout(() => done(0), 1500) }))
    let seen = film(page, 1500); await tapBar(page); seen = await seen
    const coming = seen.filter(({ state }) => state === "open"), apart = coming.filter(({ top, ground }) => Math.abs(top - ground) > 2)
    assert(coming.length > 12 && await faces > 0, `enough frames of an article that comes out, and faces that arrive meanwhile (${coming.length})`)
    assert.equal(apart.length, 0, `while an article comes out the bar's ground goes with it: ${apart.length} of ${coming.length} frames, up to ${Math.max(0, ...apart.map(({ top, ground }) => Math.abs(top - ground))).toFixed(0)} px apart`)
    // Where the page is by then the bar stands at the header, whose rule is its upper one.
    const bare = coming.filter(({ off, ruled }) => off > 4 && !ruled)
    assert(coming.filter(({ off }) => off > 4).length > 6, "enough frames of a bar on its way up")
    assert.equal(bare.length, 0, `carried up to the header a bar keeps its upper rule until it is there: none in ${bare.length} of ${coming.length} frames`)
    assert(!seen.at(-1).ruled, "and there it has none of its own")
    // Its ground has one there, too, and lies up to 2 px higher.
    const twice = coming.filter(({ off, above }) => off > 4 && above > 0.3)
    assert.equal(twice.length, 0, `carried up to the header a bar has one upper rule, not two: its ground begins ${Math.max(0, ...twice.map(({ above }) => above)).toFixed(2)} px over it in ${twice.length} of ${coming.length} frames`)
    // Called back after the reader has pulled on.
    await page.keyboard.press("Escape"); await quiet(page); await sleep(600)
    await openCard(page, 9)
    await to(await page.evaluate(() => parseFloat(document.querySelector(".project-bar-ground").style.top) - 84 - 270), 900)
    const cdp = await context.newCDPSession(page)
    seen = film(page, 2600); await tapBar(page); await sleep(60)
    await drag(cdp, { x: 165, y: 690, yDistance: -230, speed: 3000 })
    await tapBar(page); seen = await seen
    const back = still(seen).filter(({ state, over }) => state === "closing" && over !== null), off = back.filter(({ bottom, over }) => over < bottom - 2)
    assert(back.length > 5, `enough frames of an article called back (${back.length})`)
    const plain = seen.filter(({ state, off, ruled }) => state === "closing" && off > 4 && !ruled)
    assert.equal(plain.length, 0, `on its way back down the bar has its upper rule, not in ${plain.length} frames`)
    assert.equal(off.length, 0, `called back after a pull, the edge of what is under the bar comes up in it no further than its end: ${off.length} of ${back.length} frames, up to ${Math.max(0, ...off.map(({ bottom, over }) => bottom - over)).toFixed(0)} px`)
    assert.deepEqual(errors, [], "no errors"); await context.close()
  }
  {
    const { page, context, errors, to } = await open("chromium", [915, 412], { userAgent: PHONE })
    await openCard(page, 3)
    const half = await page.evaluate(() => { const { style } = document.querySelector(".project-bar-ground"); return parseFloat(style.top) - 84 + (parseFloat(style.height) - 84) / 2 }); await to(half, 900)
    let seen = film(page, 1600); await sleep(60); await page.setViewportSize({ width: 412, height: 915 }); seen = await seen
    // A script has the page meanwhile, and Chrome shows what goes by the scroll's clock a frame
    // behind that: two rules, 2 to 5 px apart. (Only a film of it shows that. So nothing may
    // come up in the bar before the page lies still again.)
    const turning = seen.filter((frame) => frame.turning), shown = turning.filter(({ over }) => over !== null)
    assert(turning.length > 10 && seen.some(({ over, turning }) => over !== null && !turning), `enough frames of a phone that is turned (${turning.length} of ${seen.length}), and the edge is there otherwise`)
    assert.equal(shown.length, 0, `turned with half a bar, nothing comes up in it by the scroll's clock: ${shown.length} of ${turning.length} frames`)
    assert.deepEqual(errors, [], "no errors"); await context.close()
  }
  {
    // Safari. A bar has the place at the header, whose rule is its upper one, from the frame in which it lands on: on an
    // unfolded phone the page took another length just then, and the bar's own rule was there once more. And on the
    // iPhone Duo's outer screen its end in the column stands where the bar does when it comes off the header again,
    // though the page was pulled on under it as it came. (A bar opens at the header there; pulled down, it is carried up.)
    for (const [size, screen, cards] of [[[669, 867], { width: 669, height: 965 }, [5, 9]], [[382, 580], { width: 466, height: 678 }, [3, 3]]]) {
      const { page, context, errors, to } = await open("webkit", size, { screen, deviceScaleFactor: 2 }), folded = size[0] < 500
      for (const [round, card] of cards.entries()) {
        const pulled = folded ? round * 150 : 0
        await openCard(page, card); if (folded) await page.evaluate(() => scrollBy({ top: -170, behavior: "instant" })); await sleep(700)
        const [top, height] = await page.evaluate(() => { const { style } = document.querySelector(".project-bar-ground"); return [parseFloat(style.top), parseFloat(style.height)] })
        await page.evaluate(() => {
          window.__painted = []; const { port1, port2 } = new MessageChannel(), step = () => { port2.postMessage(0); if (__painted.filter(({ state }) => state === "settled").length < 30) requestAnimationFrame(step) }
          const shown = (style) => style && style.visibility !== "hidden" && style.opacity !== "0" && !/-\d{2,}/.test(style.translate)
          port1.onmessage = () => {
            const card = document.querySelector(".project-card.is-project-preview"), ground = document.querySelector(".project-bar-ground"), end = document.querySelector('.side-strip--bar i[data-rule="upper"]')
            if (card && ground) __painted.push({ state: document.querySelector(".project-detail-drawer")?.dataset.drawerState, above: card.getBoundingClientRect().top - ground.getBoundingClientRect().top - (Number.parseFloat(ground.style.clipPath.slice(6)) || 0), off: card.getBoundingClientRect().top - document.querySelector(".site-header").getBoundingClientRect().bottom, ruled: shown(getComputedStyle(card, "::before")) || shown(end && getComputedStyle(end)) })
          }
          step()
        })
        await tapBar(page); if (pulled) { await sleep(260); await page.evaluate((by) => scrollBy({ top: by, behavior: "instant" }), pulled) }
        await page.waitForFunction(() => __painted.filter(({ state }) => state === "settled").length >= 30, null, { timeout: 60000 })
        const coming = await page.evaluate(() => __painted.filter(({ state, off }) => state === "open" && off > 4)), two = coming.filter(({ above }) => above > 0.3)
        assert(coming.length > 3, `enough frames of a bar that is carried up from lower down (${coming.length})`)
        // (One frame may be read while it changes.)
        if (!pulled) assert(two.length < 3, `carried up to the header a bar has one upper rule, not two: its ground begins ${Math.max(0, ...two.map(({ above }) => above)).toFixed(2)} px over it in ${two.length} of ${coming.length} frames`)
        const landed = await page.evaluate(() => __painted.filter(({ state }) => state === "settled")), twice = landed.filter(({ off, ruled }) => Math.abs(off) < 1.5 && ruled)
        assert.equal(twice.length, 0, `landed at the header a bar has no upper rule of its own: it has in ${twice.length} of ${landed.length} frames, ${size}, ${pulled} px pulled`)
        if (folded) {
          await to(top + height - 600, 700)
          const [bar, end, loose] = await page.evaluate(() => { const card = document.querySelector(".project-card.is-project-preview"); return [card.getBoundingClientRect().top, document.querySelector(".side-strip--bar > b").getBoundingClientRect().top, card.hasAttribute("data-project-bar-loose")] })
          assert(loose && Math.abs(bar - end) < 1, `off the header again, the bar's end beside the page stands where the bar does: at ${end.toFixed(1)}, that at ${bar.toFixed(1)}, ${pulled} px pulled (${loose ? "" : "not "}loose)`)
        }
        await page.keyboard.press("Escape"); await quiet(page); await sleep(600)
      }
      assert.deepEqual(errors, [], "no errors"); await context.close()
    }
  }
  {
    // A slow line: the bar is opened while its picture is half there, its size known and its colour not. When all of it
    // has come, the bar, what lies under it and its end beside the page have one colour, and so have their rules.
    const { page, context, errors, free } = await open("webkit", [382, 580], { screen: { width: 466, height: 678 }, deviceScaleFactor: 2, held: /\/assets\/.*\.(webp|png|jpe?g|avif)/ })
    await page.evaluate(() => { for (const image of document.querySelectorAll("[data-project-card] .project-media > img")) Object.defineProperty(image, "naturalWidth", { configurable: true, get: () => 1024 }) })
    await openCard(page, 12)
    const colours = () => page.evaluate(() => { const card = document.querySelector(".project-card.is-project-preview"), ground = document.querySelector(".project-bar-ground"), end = document.querySelector(".side-strip--bar > b"), of = (element, pseudo) => getComputedStyle(element, pseudo).backgroundColor; return { there: card.querySelector(".project-media > img").complete, all: [of(card), of(ground), of(end)], rules: [of(card, "::after"), of(ground, "::after"), of(end.querySelector('[data-rule="lower"]'))] } })
    const before = await colours(); assert(!before.there, "the bar stands before its picture is there")
    await page.evaluate(() => { for (const image of document.querySelectorAll("[data-project-card] .project-media > img")) delete image.naturalWidth }); free()
    await page.waitForFunction(() => document.querySelector(".project-card.is-project-preview .project-media > img").complete, null, { timeout: 60000 }); await sleep(1500)
    const after = await colours(); assert(after.all[0] !== before.all[0], `the picture has given the bar its colour (${after.all[0]})`)
    assert(new Set(after.all).size === 1 && new Set(after.rules).size === 1, `a picture that comes late gives the bar, its ground and its end beside the page one colour: ${after.all.join(" / ")}, rules ${after.rules.join(" / ")}`)
    assert.deepEqual(errors, [], "no errors"); await context.close()
  }
  {
    // A screen for both: touched once, then a wheel turned, and the bar pressed before it is at the header. (Its ground
    // was gone by then, and the article never landed.)
    const { page, context, errors } = await open("chromium", [1180, 760], { isMobile: false })
    const at = await page.evaluate(() => { const card = document.querySelectorAll("[data-project-card]")[3]; card.scrollIntoView({ block: "center", behavior: "instant" }); const r = card.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })
    await sleep(500); await page.touchscreen.tap(...at)
    await page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 }); await sleep(900)
    assert(await page.evaluate(() => Boolean(document.querySelector(".project-bar-ground"))), "after a touch the bar has its ground")
    await page.mouse.move(600, 500); await page.mouse.wheel(0, -40); await sleep(900); assert(!await page.evaluate(() => Boolean(document.querySelector(".project-bar-ground"))), "and none once a wheel is turned")
    await page.evaluate(() => document.querySelector(".project-card.is-project-preview").click())
    await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 8000 }).catch(() => assert.fail(`a wheel turned after a touch, and the article never lands: ${errors[0] || "no error"}`))
    await page.keyboard.press("Escape"); await quiet(page); assert.deepEqual(errors, [], "no errors"); await context.close()
  }
  pass("carried: the bar's ground and the edge of what is under it go with the bar, with late faces, called back, turned, pulled on, after a wheel and with a late picture")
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
  // A tall bar low on the screen: its article comes out, and it is carried up from there.
  {
    const y = await page.evaluate(() => { const card = document.querySelector('[data-type-system="hohhot"]'); card.scrollIntoView({ block: "center", behavior: "instant" }); return card.getBoundingClientRect().top + 60 })
    await sleep(500); await page.touchscreen.tap(195, y)
    await page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 }); await sleep(900)
    const { from, high } = await page.evaluate(() => { const { style } = document.querySelector(".project-bar-ground"); return { from: parseFloat(style.top), high: parseFloat(style.height) } })
    await to(from + high - 40 - 700, 700)
    const { top } = await look()
    const film = page.evaluate(() => new Promise((done) => {
      const seen = [], start = performance.now(), after = new MessageChannel(), card = document.querySelector(".project-card.is-project-preview")
      const look = () => seen.push([card.getBoundingClientRect().bottom, getComputedStyle(card).position, document.querySelector(".project-detail-drawer")?.dataset.drawerState || ""])
      after.port1.onmessage = look
      // (And whenever it is pinned or let loose: for Safari a layout in between will do.)
      new MutationObserver(look).observe(card, { attributes: true, attributeFilter: ["data-project-bar-loose"] })
      const step = () => { after.port2.postMessage(0); if (performance.now() - start < 1800) requestAnimationFrame(step); else done(seen) }
      requestAnimationFrame(step)
    }))
    await sleep(100); await page.touchscreen.tap(195, top + 60)
    const seen = await film
    assert(seen.some(([bottom, , state]) => state === "open" && bottom > 700), "a tall bar reaches past the window as its article comes out")
    assert.deepEqual(seen.filter(([bottom, position]) => bottom > 698 && position === "sticky"), [], "as the article of a tall bar comes out that is not pinned before it is clear of the foot")
    assert.equal(seen.at(-1)[1], "sticky", "and then it is")
  }
  assert.deepEqual(errors, [], "no errors"); await context.close()
  pass("foot: an open bar is pinned only when all of it is on the screen, in the list, with its article and while that comes out")
}

// ---------- column ----------
if (wanted("column")) {
  const look = (page) => page.evaluate(() => {
    const box = (name) => { const element = document.querySelector(name); if (!element?.getClientRects().length) return null; const r = element.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] }
    // What Safari finds at the page's right edge, half way down the window, and at the middle of its
    // foot (LocalFrameView::fixedContainerEdges): the topmost thing there, whether it takes the
    // pointer or not, but only one that is pinned, or in something pinned, or has something pinned
    // in it. If that is pinned or in something pinned, it has the column, or the foot of the screen;
    // and the third time, at the middle of the upper edge, Safari's bar above the page.
    const pinned = (element) => /fixed|sticky/.test(getComputedStyle(element).position), all = document.head.appendChild(document.createElement("style"))
    all.textContent = "*, *::before, *::after { pointer-events: auto !important }"
    const points = [[innerWidth - 4, innerHeight / 2], [innerWidth / 2, innerHeight - 4], [innerWidth / 2, 4]].map(([x, y]) => document.elementsFromPoint(x, y)); all.remove()
    const above = (element) => { const out = []; for (let e = element; e && e !== document.body; e = e.parentElement) out.push(e); return out }
    const layer = (element) => above(element).find((e) => getComputedStyle(e).position !== "static") || document.body
    const [side, foot, top] = points.map((at) => {
      const found = at.find((element) => above(element).some(pinned) || layer(element) !== document.body && [...layer(element).querySelectorAll("*")].some(pinned))
      return (found ? above(found).filter(pinned) : []).map((element) => `${getComputedStyle(element).position} ${element.className}`)
    }), stands = [...side, ...foot]
    for (const element of document.querySelectorAll(":popover-open, dialog[open]")) stands.push(`${element.className || element.tagName} in the top layer`)
    const strip = document.querySelector(".side-strip"), boxes = [...document.querySelectorAll(".side-strip")]
    return {
      on: document.documentElement.hasAttribute("data-side-strip"), top, own: !strip || boxes.every((box) => /transform/.test(getComputedStyle(box).willChange) && [...box.querySelectorAll("*")].every((element) => getComputedStyle(element).position !== "fixed")), stands, wide: document.documentElement.scrollWidth, side: scrollX,
      header: box(".site-header"), head: box(".side-strip--head > b"), card: box(".project-card.is-project-preview"), bar: box(".side-strip--bar > b"), sheet: box(".project-detail-drawer"),
      free: [...document.querySelectorAll("body, body *")].filter((element) => ["auto", "manipulation", "pan-x"].includes(getComputedStyle(element).touchAction)).length,
    }
  })
  // (With a new viewport the screen has its size here, too. The phone's window goes on being as
  // wide as its screen. Said before any code has asked: later it would not reach what has run often.
  // And folded, the phone tells the page of its new width 0.7 s late: here from __late on.)
  const { page, context, errors, to } = await open("webkit", [382, 580], { screen: { width: 466, height: 678 }, deviceScaleFactor: 3, before: () => {
    Object.defineProperty(window, "outerWidth", { configurable: true, get: () => { const wide = document.documentElement.clientWidth; return wide < 500 ? 466 : wide } })
    addEventListener("resize", (event) => { if (!window.__late || !event.isTrusted) return; event.stopImmediatePropagation(); setTimeout(() => dispatchEvent(new Event("resize")), 700) }, { capture: true })
  } })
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
    assert.deepEqual(now.stands, [], `${what}: Safari finds nothing pinned at the page's edge, half way down, nor at the foot of the window`)
    assert(now.own, `${what}: what is held beside the page is pinned in a layer of its own`)
    assert.equal(now.free, 0, `${what}: no finger can push the page to the side`)
    same(now.head, now.header, `${what}: the header's end`)
    if (now.card) { same(now.bar, now.card, `${what}: the bar's end`); assert(now.bar[0] <= now.card[2] - 1.5 && now.bar[2] >= 466, `${what}: the bar reaches the screen's edge, and the two lie over each other by a little (enlarged, a pale line was between them): ${now.card[2]}, ${now.bar[0]}`) }
    await beside(what)
  }
  await check(await look(page), "list")
  await to(300); await check(await look(page), "list, scrolled"); await to(0)
  // While a bar comes in, its ground goes on beside the page, as high as it is.
  await page.evaluate(() => {
    window.__came = []; const step = () => {
      const bar = document.querySelector(".project-card.is-project-preview[data-project-preview-motion], .project-card.is-project-preview[data-project-bar-push]"), ground = document.querySelector(".side-strip--ground > b")
      if (bar && ground) { const a = bar.getBoundingClientRect(), b = ground.getBoundingClientRect(); __came.push([b.width, Math.abs(b.top - a.top), b.right]) } requestAnimationFrame(step)
    }; requestAnimationFrame(step)
  })
  await openBar(page, 190); await sleep(900); await check(await look(page), "bar")
  const came = await page.evaluate(() => __came)
  assert(came.length > 5, `while a bar comes in, its ground is beside the page (${came.length} frames)`)
  assert(came.every(([wide, off, right]) => wide > 90 && off < 0.6 && right >= 466), `while a bar comes in, its ground goes on to the screen's edge, in line with it: ${came.find(([wide, off, right]) => wide <= 90 || off >= 0.6 || right < 466)}`)
  // What goes by the scroll's clock, Safari's own bar would have beside its place by its coming and going.
  const [told, of] = await page.evaluate(() => new Promise((done) => {
    const { effect } = document.querySelector('.side-strip--bar i[data-rule="over"]').getAnimations()[0], set = effect.setKeyframes
    let told = 0, frame = 0
    effect.setKeyframes = function (...frames) { told += 1; return set.apply(this, frames) }
    const step = () => { scrollTo({ top: 100 + (frame += 1) * 4, behavior: "instant" }); if (frame < 40) requestAnimationFrame(step); else done([told, frame]) }
    requestAnimationFrame(step)
  }))
  // (A machine that stands still for a fifth of a second loses the next one.)
  assert(told > of * 0.6, `the rule in the bar's end is handed over in every frame of a scroll, not in ${told} of ${of}`)
  for (const y of [60, 160, 260, 500]) { await to(y); await check(await look(page), `bar at ${y}`) }
  await to(0); await tapFirst(page, 190)
  await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(1200); await check(await look(page), "article")
  for (const y of [180, 320, 800]) { await to(y, 700); await check(await look(page), `article at ${y}`) }
  // Its last rule comes to the small bar and carries it off.
  const end = await page.evaluate(() => { const drawer = document.querySelector(".project-detail-drawer").getBoundingClientRect(), bar = document.querySelector(".project-card.is-project-preview").getBoundingClientRect(); return drawer.bottom + scrollY - bar.bottom })
  for (const off of [-30, 0, 24, 60]) { await to(end + off, 700); await check(await look(page), `article, ${off} px from where it carries the bar off`) }
  // From this project to the next, and that one closed again.
  const parts = () => page.evaluate(() => [...document.querySelectorAll(".side-strip > *, .side-guard, .project-bar-ground")].map(({ className }) => className).sort().join(", "))
  const quiet = () => page.waitForFunction(() => !document.querySelector(".project-preview-exit-ghost, [data-project-preview-motion]") && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 })
  await to(0); await page.keyboard.press("Escape")
  await page.waitForFunction(() => !document.querySelector(".is-project-preview, .project-detail-drawer, .project-preview-exit-ghost") && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 }); await sleep(600)
  assert.equal(await parts(), "side-guard, side-strip--head", "closed, nothing of the bar is left beside the page")
  for (const card of [0, 1, 0]) {
    const y = await page.evaluate((card) => { const c = document.querySelectorAll("[data-project-card]")[card]; c.scrollIntoView({ block: "center", behavior: "instant" }); return c.getBoundingClientRect().top + 60 }, card)
    await sleep(500); await page.touchscreen.tap(190, y); await sleep(900); await quiet(); await sleep(1200)
  }
  assert.equal(await parts(), "project-bar-ground, side-guard, side-strip--bar, side-strip--head", "one bar open, and only its own parts are there")
  {
    // The rules of a bar in motion (.project-bar-seams) go by under the header, and so they do under its end.
    const y = await page.evaluate(() => { const layer = document.body.appendChild(document.createElement("div")), line = layer.appendChild(document.createElement("span")); layer.className = "project-bar-seams"; layer.id = "goes-by"; line.style.cssText = `left:0;top:${scrollY + 40}px;width:calc(100vw + var(--side-past));height:3px;background:#000`; return scrollY + 40 })
    const { data, width, height } = PNG.sync.read(await page.screenshot({ fullPage: true, clip: { x: 0, y: y - 3, width: 466, height: 9 } })); let dark = 0
    for (let row = 0; row < height; row++) for (let x = Math.ceil(width * 374 / 466); x < width; x++) if (data[(row * width + x) * 4 + 1] < 120) dark++
    await page.evaluate(() => document.querySelector("#goes-by").remove())
    assert.equal(dark, 0, `what goes by under the header goes by under its end beside the page as well: ${dark} dark points there`)
  }
  {
    // An article is open and passed, its small bar at the header, and the next card is pressed: the old bar goes while a
    // script brings the page to the new one. The bar is fixed; what is pinned beside it Safari has a step behind then
    // (only seen in a film: 1 to 2 px, another way in every frame). So that lies on the page, and goes with every step.
    await page.evaluate(() => document.querySelectorAll("[data-project-card]")[5].click()); await sleep(900); await quiet(); await sleep(900)
    await page.evaluate(() => document.querySelectorAll("[data-project-card]")[5].click()); await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(900)
    await page.evaluate(() => { const at = document.querySelectorAll("[data-project-card]")[6].getBoundingClientRect(); scrollBy({ top: at.top + at.height / 2 - innerHeight / 2, behavior: "instant" }) }); await sleep(900)
    const seen = await page.evaluate(() => new Promise((done) => {
      const all = [], { port1, port2 } = new MessageChannel(), start = performance.now(), step = () => { port2.postMessage(0); if (performance.now() - start < 1300) requestAnimationFrame(step); else done(all) }
      port1.onmessage = () => { const bar = document.querySelector(".project-preview-exit-ghost"), end = document.querySelector(".side-strip--ground > b"); if (bar && end) all.push([scrollY, bar.getBoundingClientRect().top, end.getBoundingClientRect().top, getComputedStyle(bar).position, getComputedStyle(end).position]) }
      document.querySelectorAll("[data-project-card]")[6].click(); requestAnimationFrame(step)
    }))
    const moved = seen.filter(([y], k) => k > 1 && y !== seen[k - 1][0] && y !== seen[k - 2][0]), off = moved.filter(([, bar, end]) => Math.abs(bar - end) > 0.6), pinned = moved.filter(([, , , , how]) => how === "sticky")
    assert(moved.length > 8 && seen[0][3] === "fixed", `enough frames of a small bar that goes while the page is moved by a script (${moved.length}, ${seen[0]?.[3]})`)
    assert(!off.length && !pinned.length, `while a script moves the page the old bar's end beside it goes with every step: ${off.length} of ${moved.length} frames apart, pinned in ${pinned.length}`)
    await quiet(); await sleep(900)
  }
  // A bar that ends at the foot of the window goes with the page until all of it is on the screen, and
  // so does its end: when its article comes out it is not pinned at first.
  {
    const y = await page.evaluate(() => { const card = document.querySelectorAll("[data-project-card]")[4]; card.scrollIntoView({ block: "center", behavior: "instant" }); return card.getBoundingClientRect().top + 60 })
    await sleep(500); await page.touchscreen.tap(190, y); await sleep(900); await quiet()
    await page.waitForFunction(() => document.querySelectorAll("[data-project-card]")[4].matches('.is-project-preview[data-project-preview-ready="true"]'), null, { timeout: 60000 }); await sleep(1200)
    await page.evaluate(() => {
      scrollBy({ top: document.querySelector(".project-card.is-project-preview").getBoundingClientRect().bottom - innerHeight + 12, behavior: "instant" })
      window.__ends = []; const painted = new MessageChannel(), step = () => { painted.port2.postMessage(0); requestAnimationFrame(step) }
      painted.port1.onmessage = () => { const card = document.querySelector(".project-card.is-project-preview"), end = document.querySelector(".side-strip--bar > b"); if (card && end) __ends.push([card.hasAttribute("data-project-bar-loose"), Math.abs(card.getBoundingClientRect().top - end.getBoundingClientRect().top)]) }
      setTimeout(step, 600)
    }); await sleep(700)
    await tapFirst(page, 190); await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(600)
    const ends = await page.evaluate(() => __ends), apart = ends.filter(([, by]) => by > 0.3)
    assert(ends.some(([loose]) => loose) && ends.some(([loose]) => !loose), "a bar at the foot of the window is loose first and pinned then")
    assert.equal(apart.length, 0, `the end of a bar that is not pinned yet goes with it: ${apart.length} of ${ends.length} frames, up to ${Math.max(0, ...apart.map(([, by]) => by)).toFixed(2)} px apart`)
    // (And the first project again, for what follows.)
    await page.keyboard.press("Escape"); await sleep(900); await quiet(); await sleep(900)
    const first = await page.evaluate(() => { const card = document.querySelector("[data-project-card]"); card.scrollIntoView({ block: "center", behavior: "instant" }); return card.getBoundingClientRect().top + 60 })
    await sleep(500); await page.touchscreen.tap(190, first); await sleep(900); await quiet()
    await page.waitForFunction(() => document.querySelector("[data-project-card]").matches('.is-project-preview[data-project-preview-ready="true"]'), null, { timeout: 60000 }); await sleep(1200)
  }
  // How much wider than its window the page is. Once a reader has enlarged it with two fingers Safari
  // keeps the part that is seen of all its width when the window takes another one: wider by another
  // share there, it stood 14 % too large on the unfolded screen, and 4 % on the outer one after that.
  const share = () => page.evaluate(() => {
    const root = document.documentElement, had = root.hasAttribute("data-side-strip"), box = document.createElement("div")
    root.setAttribute("data-side-strip", ""); box.className = "side-strip"; document.body.append(box)
    const share = root.scrollWidth / root.clientWidth; box.remove(); root.toggleAttribute("data-side-strip", had); return share
  })
  const before = await share()
  await page.setViewportSize({ width: 669, height: 867 }); await sleep(1200)
  const unfolded = await look(page), after = await share()
  assert(before > 1.22 && Math.abs(before - after) < 0.004, `the page goes on past its edge by the same share of its width in every window: ${before.toFixed(3)} and ${after.toFixed(3)}`)
  assert(!unfolded.on && !unfolded.head && unfolded.wide <= 670, "unfolded, nothing of it is left")
  // (With the guard over it, the open project's colour was seen in the bar as it went by behind that.)
  assert.deepEqual(unfolded.top, ["sticky site-header"], "unfolded, Safari finds the header at the page's upper edge, for its own bar above that")
  // What Safari has once taken for the foot of the screen, or for the column, it keeps when the phone
  // is folded again: so an open bar must not be found there either, at the foot of the window.
  await page.evaluate(() => scrollBy({ top: document.querySelector(".project-card.is-project-preview").getBoundingClientRect().top - innerHeight + 150, behavior: "instant" })); await sleep(700)
  assert.deepEqual((await look(page)).stands, [], "unfolded, Safari finds no open bar at the foot of the window")
  // Folded again: from the first frame at the old width on, with the bar half way down the window.
  await page.evaluate(() => {
    const card = document.querySelector(".project-card.is-project-preview"), root = document.documentElement
    scrollBy({ top: card.getBoundingClientRect().top - 190, behavior: "instant" })
    // (Asked once each frame has been painted.)
    window.__late = true; window.__widths = []; const painted = new MessageChannel(), step = () => { painted.port2.postMessage(0); requestAnimationFrame(step) }
    painted.port1.onmessage = () => { __widths.push([root.clientWidth, root.hasAttribute("data-side-strip"), Boolean(document.querySelector(".side-guard"))]) }; requestAnimationFrame(step)
  })
  await page.setViewportSize({ width: 382, height: 580 }); await sleep(1400)
  const widths = await page.evaluate(() => __widths)
  assert(widths.every(([, , guard]) => guard), "the guard is there all the way, on the other screen as well")
  const late = widths.filter(([wide, on]) => wide === 382 && !on).length
  assert.equal(late, 0, `folded again, the column is there in the first frame at the page's old width, not ${late} later`)
  await check(await look(page), "folded again"); await to(await page.evaluate(() => scrollY + 90)); await check(await look(page), "folded again, scrolled")
  assert.deepEqual(errors, [], "no errors"); await context.close()
  const plain = await open("webkit", [390, 664], { screen: { width: 390, height: 844 } })
  assert.equal((await look(plain.page)).on, false, "no other phone has it"); await plain.context.close()
  {
    // The outer screen lying: it is so low that the open header reaches half way down, where Safari looks, at the edge with
    // the column. What it finds pinned there has the column from then on, upright again as well: nothing may be found.
    const { page, context, errors } = await open("webkit", [594, 368], { screen: { width: 466, height: 678 }, deviceScaleFactor: 2, before: `Object.defineProperty(window, "outerWidth", { configurable: true, get: () => (document.documentElement?.clientWidth < 500 ? 466 : 678) })` })
    const [low, found] = await page.evaluate(() => {
      const all = document.head.appendChild(document.createElement("style")), pinned = (element) => /fixed|sticky/.test(getComputedStyle(element).position); all.textContent = "*, *::before, *::after { pointer-events: auto !important }"
      const out = [4, innerWidth - 4].map((x) => { const top = document.elementsFromPoint(x, innerHeight / 2).find((element) => { for (let e = element; e && e !== document.body; e = e.parentElement) if (pinned(e)) return true; return [...element.querySelectorAll("*")].some(pinned) }); return top && top.className !== "side-guard" ? top.className || top.tagName : "" })
      all.remove(); return [document.querySelector(".site-header").getBoundingClientRect().bottom >= innerHeight / 2, out.filter(Boolean)]
    })
    assert(low, "lying, the open header reaches half way down the window")
    assert.deepEqual(found, [], `lying, Safari finds nothing pinned at the page's edges, half way down: ${found}`)
    assert.deepEqual(errors, [], "no errors"); await context.close()
  }
  {
    // Turned upright again Safari keeps room on both sides for a moment. A script that scrolls just then has the page 84 px
    // to the right for good, and Safari says so: scrollX is -84. (No browser here does that by itself.)
    const { page, context, errors } = await open("webkit", [594, 368], { screen: { width: 466, height: 678 }, deviceScaleFactor: 2, before: `(() => {
      Object.defineProperty(window, "outerWidth", { configurable: true, get: () => (document.documentElement?.clientWidth < 500 ? 466 : 678) })
      const go = window.scrollTo; window.__aside = 0; Object.defineProperty(window, "scrollX", { configurable: true, get: () => window.__aside })
      window.scrollTo = (...to) => { if (to[0]?.left === 0) window.__aside = 0; return go.apply(window, to) }
    })()` })
    await page.evaluate(() => { new ResizeObserver(() => { if (document.documentElement.clientWidth === 382 && !window.__once) { window.__once = true; setTimeout(() => { window.__aside = -84; window.__since = performance.now(); const wait = () => { if (window.__aside) requestAnimationFrame(wait); else window.__took = performance.now() - window.__since }; wait() }, 60) } }).observe(document.documentElement) })
    await page.setViewportSize({ width: 382, height: 580 }); await sleep(1600)
    const [once, took] = await page.evaluate(() => [window.__once, window.__took])
    assert(once, "it was turned upright"); assert(took < 80, `turned upright again, a page that Safari has left beside its place is brought back at once: ${took === undefined ? "never" : `${Math.round(took)} ms`}`)
    assert.deepEqual(errors, [], "no errors"); await context.close()
  }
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
  // Then Safari speaks of a mouse that is not there: at the place of the tap, and once more when a finger has
  // pulled the page on. It lies still on the page or on the screen. (The pull is told by hand: a test
  // browser's Safari cannot be pulled.)
  const ghost = async (y, what) => { await page.mouse.move(190, y); await sleep(250); assert.equal(await own(), 0, `a tap leaves a mouse behind that is not there: it counts ${what}`) }
  await sleep(1000); await ghost(500, "at the place of the tap")
  // (The tap may have opened a project, and the page has gone to it.)
  const on = (by) => page.evaluate((by) => { const from = scrollY; scrollTo({ top: from + by, behavior: "instant" }); return scrollY - from }, by)
  const gone = await on(120); assert(gone > 40, `the page can be scrolled (${gone})`); await sleep(300); await ghost(500 - gone, "when the page has been scrolled and it lies still on it")
  await page.evaluate(() => { for (const type of ["touchstart", "touchend"]) dispatchEvent(Object.assign(new Event(type), { touches: [], changedTouches: [{ clientX: 200, clientY: 420 }] })) })
  await sleep(1300); await ghost(380, "after a pull"); await on(90); await sleep(300); await ghost(380.5, "when the page has been scrolled and it lies still on the screen")
  await page.mouse.move(150, 300); await page.mouse.move(160, 310); await sleep(300)
  assert.equal(await own(), 2, "both, once a mouse has moved")
  // A tablet with a trackpad, and a finger again: it has neither, and what it leaves behind has none.
  const seen = () => page.evaluate(() => [".red-invert-cursor", "[data-paragraph-hover-caret]"].filter((name) => { const element = document.querySelector(name), { opacity, visibility, display } = getComputedStyle(element); return element.hasAttribute("data-visible") || (name.startsWith(".") && element.classList.contains("is-visible")) || (name.startsWith(".") && opacity > 0.05 && visibility !== "hidden" && display !== "none") }))
  const words = await page.evaluate(() => { const p = [...document.querySelectorAll(".about-section p")].find((p) => p.getClientRects().length && getComputedStyle(p).userSelect !== "none"); p.scrollIntoView({ block: "center", behavior: "instant" }); const range = document.createRange(); range.selectNodeContents(p); const b = range.getClientRects()[0]; return [b.left + b.width / 2, b.top + b.height / 2] })
  await sleep(500); await page.mouse.move(words[0] - 9, words[1]); await page.mouse.move(...words); await sleep(300)
  assert((await seen()).length, "the mouse has its caret in the text")
  await page.touchscreen.tap(words[0], words[1]); await sleep(700)
  assert.deepEqual(await seen(), [], "a finger in the text has no caret, and no cursor stays where it was")
  await sleep(900); await page.mouse.move(...words); await sleep(300); assert.deepEqual(await seen(), [], "nor does the mouse that it leaves behind")
  await context.close()
  // No finger, no mouse: nothing lights a card and no booklet opens. A card that Safari has let a resting
  // finger lift tells of the end of its drag, and the mouse of a tap lies on whatever comes to lie there.
  {
    const { page, context } = await open("webkit", [382, 580], { before: () => { const real = matchMedia.bind(window); window.matchMedia = (query) => real(query.replace(/\(any-hover: hover\)|\(any-pointer: fine\)/g, "(min-width: 0px)")) } })
    const card = (name, at = 300) => page.evaluate(([name, at]) => { const card = document.querySelector(`[data-project-card][href*="${name}"]`), b = card.getBoundingClientRect(); scrollBy({ top: b.top + 60 - at, behavior: "instant" }); return [b.left + b.width / 2, at] }, [name, at])
    const booklet = await card("pitchfork"); await sleep(1200)
    await page.evaluate(() => { for (const type of ["touchstart", "touchend"]) dispatchEvent(Object.assign(new Event(type), { touches: [], changedTouches: [] })) }); await sleep(1300)
    await page.mouse.move(...booklet); await sleep(900)
    assert.equal(await page.evaluate(() => document.querySelectorAll(".card-book, [data-booklet-live]").length), 0, "the mouse of a tap opens no booklet")
    await page.evaluate(() => scrollTo({ top: 700, behavior: "instant" })); await sleep(700); await page.evaluate(() => document.querySelector('.nav-item[data-nav-category="graphic"] a, .nav-item[data-nav-category="graphic"]').click()); await sleep(2200)
    const lit = () => page.evaluate(() => [...document.querySelectorAll("[data-project-card].is-filter-muted.is-muted-restore-intent")].map((card) => card.getAttribute("href")).join(" "))
    const dotted = await page.evaluate(() => { const card = [...document.querySelectorAll("[data-project-card].is-filter-muted")][3], b = card.getBoundingClientRect(); scrollBy({ top: b.top - 200, behavior: "instant" }); return card.getAttribute("href") }); await sleep(900)
    await page.evaluate((href) => { const card = document.querySelector(`[data-project-card][href="${href}"]`), at = { bubbles: true, clientX: 190, clientY: 260 }; for (const type of ["dragstart", "dragend"]) card.dispatchEvent(new DragEvent(type, at)) }, dotted); await sleep(900)
    assert.equal(await lit(), "", "a finger that Safari has let lift a card lights none once it has gone")
    // Two at two places: they only enter and leave things. And a trackpad that only scrolls is there.
    const own = () => page.evaluate(() => document.querySelectorAll(".red-invert-cursor, [data-paragraph-hover-caret]").length), finger = async () => { await page.evaluate(() => { for (const type of ["touchstart", "touchend"]) dispatchEvent(Object.assign(new Event(type), { touches: [], changedTouches: [] })) }); await sleep(1300) }
    await finger(); assert.deepEqual(await page.evaluate(() => [[60, 300], [300, 420], [300, 420]].map(([x, y]) => window.__RED_MOUSE__.isLeftBehind({ type: "pointerover", pointerType: "mouse", clientX: x, clientY: y, pageX: x, pageY: y + scrollY }))), [true, true, true], "taps leave mice behind at two places, and none of them counts")
    await finger(); await page.evaluate(() => dispatchEvent(new WheelEvent("wheel", { deltaY: 1 }))); await page.mouse.move(150, 300); await sleep(250); assert.equal(await own(), 2, "whoever turns a wheel has a mouse or a trackpad, and it counts with its first step")
    await context.close()
    // With a mouse as its first pointer a computer is as it was: the mouse counts right after a finger as well,
    // and a project that it opens says nothing of taps.
    // (A test browser that knows touch says that a finger comes first.)
    const both = await open("chromium", [1280, 800], { isMobile: false, before: () => { const real = matchMedia.bind(window); window.matchMedia = (query) => real(query.replace(/\((any-)?(hover: hover|pointer: fine)\)/g, "(min-width: 0px)").replace(/\((hover: none|pointer: coarse)\)/g, "(max-width: 0px)")) } })
    await both.page.evaluate(() => document.querySelector('.nav-item[data-nav-category="graphic"] a, .nav-item[data-nav-category="graphic"]').click()); await sleep(2200)
    await both.page.evaluate(() => scrollBy({ top: [...document.querySelectorAll("[data-project-card].is-filter-muted")][2].getBoundingClientRect().top - 300, behavior: "instant" })); await sleep(900)
    // (Whichever dotted card lies in the window now: the header has grown small meanwhile.)
    const place = await both.page.evaluate(() => { for (const card of document.querySelectorAll("[data-project-card].is-filter-muted")) { const b = card.querySelector(".project-media").getBoundingClientRect(); if (b.top > 160 && b.bottom < innerHeight - 40) return [b.left + b.width / 2, b.top + b.height / 2, card.getAttribute("href")] } }); assert(place, "a dotted card lies in the window")
    await both.page.evaluate(() => { for (const type of ["touchstart", "touchend"]) dispatchEvent(Object.assign(new Event(type), { touches: [], changedTouches: [] })) })
    await both.page.mouse.move(place[0], place[1]); await sleep(900)
    assert.equal(await both.page.evaluate(() => [...document.querySelectorAll("[data-project-card].is-filter-muted.is-muted-restore-intent")].map((card) => card.getAttribute("href")).join(" ")), place[2], "on a computer with a touch screen the mouse is heard right after a finger")
    await both.page.touchscreen.tap(20, 700); await sleep(500); await both.page.mouse.click(place[0], place[1])
    await both.page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 60000 }); await sleep(500)
    assert.equal(await both.page.evaluate(() => document.querySelectorAll(".project-tap-hint").length), 0, "a project that a mouse opens says nothing of taps, on a screen that has been touched")
    await both.context.close()
  }
  // A computer with a touch screen. The mouse has scrolled and chosen a word, and a moment later a finger
  // comes down: the header changes hands, and no word goes anywhere in one frame.
  for (const [end, y] of [["small", 700], ["large", 0]]) {
    const both = await open("chromium", [1280, 800], { isMobile: false }), at = (name) => both.page.evaluate((name) => { const b = document.querySelector(`.nav-item[data-nav-category="${name}"] .nav-title`).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] }, name)
    // (Before the large one a finger has had it small.)
    if (!y) { await both.page.touchscreen.tap(20, 700); await both.to(700, 700); await both.page.mouse.move(640, 600); await both.page.mouse.wheel(0, -1200); await sleep(1600) } else { await both.page.mouse.move(640, 600); await both.page.mouse.wheel(0, y); await sleep(1600) }
    await both.page.mouse.click(...await at("interaction")); await sleep(400)
    const film = both.page.evaluate(() => new Promise((done) => { const range = document.createRange(), places = () => [...document.querySelectorAll(".nav-title")].map((title) => { range.selectNodeContents(title); const { right, top } = range.getBoundingClientRect(); return [right, top] }), start = performance.now(); let last = places(), then = start, most = 0; const look = () => { const now = performance.now(), next = places(), frames = Math.max(1, (now - then) / 16.7); next.forEach(([right, top], i) => { most = Math.max(most, Math.hypot(right - last[i][0], top - last[i][1]) / frames) }); last = next; then = now; if (now - start < 800) requestAnimationFrame(look); else done(most) }; requestAnimationFrame(look) }))
    await sleep(120); await both.page.touchscreen.tap(20, 700); const step = await film
    assert(step < 20, `a finger takes over from a mouse at the ${end} header: a word goes ${step.toFixed(0)} px in one frame`); await both.context.close()
  }
  pass("mouse: the site's cursor and caret wait for a mouse, and not for one that a tap has left behind")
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
    await enlarge(cdp, { x: 206, y: 580, scaleFactor: 2 }); await sleep(1500)
    const near = await look()
    assert(near.scale > 1.8, `the pinch enlarges (${near.scale})`)
    assert.equal(near.resizes, before.resizes, "no resize comes of it")
    assert(Math.abs(near.y - before.y) < 1 && Math.abs(near.words - before.words) < 1 && Math.abs(near.bar - before.bar) < 1, `the page stays where it is: ${JSON.stringify([before, near])}`)
    await enlarge(cdp, { x: 103, y: 180, scaleFactor: 0.4 }); await sleep(1500)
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

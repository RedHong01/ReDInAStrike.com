// What a phone's reader meets (Red's films of 30 December 2026, 18 points: 「全部开始修」). How the
// header and an open bar move under a finger is looked at by audit-touch.mjs; here it is what is
// tapped, said, read and seen. Everything asked here holds for touch screens only, and a part ends
// with a mouse where that must not have changed.
//
//   taps      no grey box over what is tapped, and a line under what a finger rests on, though not
//             under what a pull begins on. The menu's words in the small header, the controls under
//             a booklet and links in small type are 44px high to a finger, and nobody's room lies
//             over anybody else's.
//   says      an open bar's sentence ends in what a second tap does. The article wipes it off, and
//             whoever has opened one is not told again.
//   finger    with a project open the list is dots, and the finger is the pointer: the card it rests
//             on shows its colours, one it has tapped too, a pull lights none.
//   room      on a phone a project opens right under the small header, whole, and the list has the rest.
//             What it comes in beside keeps its dots and its rules, and a phone that is folded or
//             turned keeps it in sight.
//   twice     a card pressed twice in one place opens, and not what lies there by the second.
//   rule      a bar that goes or comes in has its lower rule at its end, in every frame.
//   turn      a phone turned with a project open: the header keeps its logo and its words inside. So long
//             it does not go by the scroll's clock, and it and the open bar lie on the page, each where it
//             is pinned: Safari has them where the page was before. Then they are pinned again.
//   sides     turned upright, the iPhone Duo's page is narrower than 320px for a moment, and stands aside: the
//             header and the open bar end at the same places, and the small bar's name is in the middle after it.
//   switch    another card chosen at an article's end goes one way only, and the project that closes
//             comes home as dots, never in its colours.
//   reading   the first line is begun as the sheet arrives; whoever flicks finds words, not a caret
//             under a heading; there is one caret at a time.
//   pictures  an open article fetches its pictures in the order they are read, and one that comes
//             while it is looked at is printed on its ground.
//   article   films say that they are films, and have no black line at their sides; small pictures
//             stand in whole rows, large enough; the end is as empty as a section's; no fact ends on
//             a word alone or breaks a name.
//   enlarge   a picture tapped twice is enlarged once, and tapped twice beside it goes back without
//             anything else happening; the next one is chosen without a flash, with a mouse too.
//   desk      with a mouse on a computer: a chosen card goes up on one line to the middle of the window,
//             and the project that closes comes home as dots.
//   desk-article  and an article ends as empty as a section, its facts break well, its pictures come
//             in the order they are read, and while it goes back the cards below can be chosen.
//   type      captions take the room there is and stand on one line with their date; the small bar's
//             line is 12px; the header's rule has the ink of the bar's.
//
//   node scripts/audit-phone.mjs [origin] [--only=taps,says,finger,room,turn,sides,switch,reading,pictures,article,enlarge,desk,type]
//                                [--self-test]   breaks the site on purpose, in one place after
//                                                another, and has to find each of them
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { spawn } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const require = createRequire(import.meta.url)
const dependency = (name) => { try { return require(name) } catch { return require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules", name)) } }
const playwright = dependency("playwright")
const { PNG } = dependency("pngjs")
const args = process.argv.slice(2)
const origin = (args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173").replace(/\/$/, "")
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const only = flag("only")?.split(",")
const wanted = (name) => !only || only.includes(name)

// ---------- broken on purpose ----------
const BREAKS = {
  "Safari's grey box is back": { part: "taps", says: /grey box/, css: "html { -webkit-tap-highlight-color: rgba(26, 26, 26, 0.3) !important }" },
  "a word of the menu is as small to hit as it is drawn": { part: "taps", says: /menu/, css: ".nav-item::before { content: none !important }" },
  "a pull draws a line under the card it begins on": { part: "taps", says: /pull/, css: ".project-card:active .project-title { animation: none !important }" },
  "nobody says what a second tap does": { part: "says", says: /second tap/, source: ["main.js", "sayTapHint(card, expanded && headerTouchFold.finger)", "sayTapHint(card, false)"] },
  "it stands on a line by itself": { part: "says", says: /by itself/, source: ["main.js", 'sentence.append("\\u00a0", hint)', 'sentence.append(" ", hint)'] },
  "it is said again and again": { part: "says", says: /told again/, source: ["main.js", "  if (!siteState.projectRouteEntry) tapHintIsKnown = true\n", ""] },
  "a finger brings no colours": { part: "finger", says: /resting finger/, source: ["active-color-snow.js", "    finger = { id: pointerId", "    return\n    finger = { id: pointerId"] },
  "a change of mind is not seen": { part: "finger", says: /change of mind/, source: ["active-color-snow.js", "settleColours({ order: Boolean(finger.card) })", "settleColours()"] },
  "every pull lights a card": { part: "finger", says: /pull/, source: ["active-color-snow.js", "const FINGER_RESTS_MS = 200", "const FINGER_RESTS_MS = 0"] },
  "a bar opens in the middle of a phone": { part: "room", says: /small header|right under/, source: ["main.js", "const target = barOpensAtHeader()", "const target = false"] },
  "folded, a bar hangs as low as it stood in the middle": { part: "room", says: /assethub, opened at 669x867, then/, source: ["main.js", "(atHeader ? 0 : Math.min(place.below, window.innerHeight / 2))", "Math.min(place.below, window.innerHeight / 2)"] },
  "turned, the first project waits under the large header": { part: "room", says: /serialdeminer, opened at .*, then/, source: ["main.js", "const edge = atHeader ? Math.min(header, readHeaderMetrics().compactHeight) : header", "const edge = header"] },
  "at the top of the page nobody keeps the open bar in sight": { part: "room", says: /pitchfork, opened at .*, then/, source: ["main.js", "if (atTop && !headerTouchFold.finger) return null", "if (atTop) return null"] },
  "unfolded, the page glides on to where the card was": { part: "room", says: /a moment ago/, source: ["main.js", "if (headerTouchFold.finger && siteState.projectPreviewScrollFinish) {", "if (false) {"], also: ["main.js", "    readingPlace = findReadingPlace()\n    if (readingPlace) readingPlace.moved", "    if (readingPlace) readingPlace.moved"] },
  "the pin of a bar that comes in is read once": { part: "room", says: /scrolled while its bar comes in/, source: ["main.js", "calc(var(--project-preview-sticky-top) + ${(row - top).toFixed(2)}px)", "${(row - top + (heldBox.pin ??= top)).toFixed(2)}px"] },
  "the place of a bar that comes in is read once": { part: "room", says: /unfolded while its bar comes in/, source: ["main.js", "if (Number.isFinite(flow)) heldBox.style.top =", "if (Number.isFinite(flow)) heldBox.style.top ||="] },
  "the second tap of two closes what the first has opened": { part: "enlarge", says: /enlarged and stays so/, source: ["project-lightbox.js", "performance.now() - openedBy[2] < LIGHTBOX_OPEN_MS", "false"] },
  "the second tap of two opens the picture under it": { part: "enlarge", says: /nothing else happens/, source: ["project-lightbox.js", "pressedAt = [event.clientX, event.clientY, performance.now()]", "pressedAt = null"] },
  "the paper vanishes as the next picture is chosen": { part: "enlarge", says: /in one frame as the next picture/, source: ["project-lightbox.js", "finishClose(null, activeSourceImage); root.hidden = false }", "finishClose(null, activeSourceImage) }"] },
  "turned, the header takes its other layout while it glides": { part: "turn", says: /outside the header/, source: ["header-touch-fold.js", "const settles = () => glides() || turns() || window.innerWidth !== wide", "const settles = () => false"] },
  "turned, a small header is drawn for where the page still stands": { part: "turn", says: /outside the header/, source: ["header-touch-fold.js", "const waits = on && (held || (small && progress >= 1) || goesDown) && settles()", "const waits = false && settles()"] },
  "turned upright, a small header goes by the scroll's clock": { part: "turn", says: /goes by the scroll's clock|outside the header/, source: ["header-touch-fold.js", "    if (held) {\n      clear()", "    if (false) {\n      clear()"] },
  "turned, what is pinned stays pinned": { part: "turn", says: /pinned, and not laid/, source: ["header-touch-fold.js", "lying = lies ?", "lying = false ?"] },
  "turned, the header glides to where it lies": { part: "turn", says: /off its place|outside the header/, source: ["header-touch-fold.js", "    put(header, \"transition\", \"none\")\n", ""] },
  "turned, a page that goes on carries the header along": { part: "turn", says: /still lies/, source: ["header-touch-fold.js", "> 1 && !put()) alone = true", "> 1 && !put()) alone = false"] },
  "turned, the header is pinned again only after the glide": { part: "turn", says: /still lies/, source: ["header-touch-fold.js", "const deaf = () => ENLARGES_PAINTINGS && turns() && widths === 1", "const deaf = () => ENLARGES_PAINTINGS"] },
  "turned, the small bar's rule goes by the scroll's clock": { part: "turn", says: /no rule of its own/, source: ["styles.css", "  translate: 0 0 !important;", ""] },
  "put away while the phone is turned, the bar goes on lying": { part: "turn", says: /still lies/, source: ["header-touch-fold.js", '"click", "keydown"]', '"click"]'] },
  "turned to the page's top, the header is small until the glide is over": { part: "turn", says: /px wide, and/, source: ["header-touch-fold.js", "const opens = on && next <= 0 && put()", "const opens = false"] },
  "turned at the page's top, the header is large until the turn is over": { part: "turn", says: /at the page's top/, source: ["header-touch-fold.js", "const goesDown = next >= 1 && deaf() && put()", "const goesDown = false"] },
  "folded, the header is laid on the page as well": { part: "turn", says: /nobody turns it|still lies/, source: ["header-touch-fold.js", "turns() && widths === 1", "glides()"] },
  "turned, a small bar takes the window's edge for the page's": { part: "sides", says: /off the middle/, source: ["project-bar-parts.js", "cardBox.left - document.documentElement.getClientRects()[0].left", "cardBox.left"] },
  "turned, the page is wider than the window": { part: "sides", says: /sides are at/, source: ["styles.css", "min-width: clamp(280px, 100vw, 320px);", "min-width: 320px;"] },
  "the finger that holds the phone lets the header go": { part: "turn", says: /holds the phone/, source: ["header-touch-fold.js", 'type.startsWith("touch") && deaf() && performance.now() - turnedAt < HOLDS_MS', "false"] },
  "the old bar's rule is put down before the page is scrolled": { part: "rule", says: /is up to/, source: ["main.js", "    siteState.projectPreviewExitGhosts.forEach((ghost) => ghost.__projectBarMotion?.follow())\n", ""] },
  "the place of a bar that was pushed up comes out in one frame": { part: "rule", says: /in the first frame/, source: ["main.js", "if (Number.isNaN(hangs)) hangs = Math.max(0, (slab?.bottom ?? 0) - box.bottom)", "hangs = 0"] },
  "a bar comes in a pixel below where it will lie": { part: "rule", says: /once it is in/, source: ["main.js", "return ruleUnderBar() && lead?.card === card &&", "return false && lead?.card === card &&"] },
  "the second press of two chooses what has come there": { part: "twice", says: /another project opens/, source: ["main.js", "now - first.at < 500", "now - first.at < 0"] },
  "a bar that comes in takes the dots of the next card": { part: "room", says: /loses its dots/, source: ["viewport-boundary-core.js", 'if (expandedCard?.hasAttribute("data-project-bar-seams")', 'if (false && expandedCard?.hasAttribute("data-project-bar-seams")'] },
  "a rule goes with the page and leaves its bar": { part: "room", says: /goes .* with the page/, source: ["main.js", "const pinned = FINGER.matches ?", "const pinned = false ?"] },
  "the chosen card goes up and down again": { part: "switch", says: /turns round/, source: ["main.js", "const past = target === null ? 0 : now - Math.round(now - (rest - (target - now)))", "const past = 0"] },
  "the closed project comes home in its colours": { part: "switch", says: /in its colours/, source: ["main.js", "  bringHomeAsDots(current)\n", ""] },
  "a bar jumps as it sets out": { part: "switch", says: /as its bar goes/, source: ["main.js", "PROJECT_BAR_REST_EPSILON) ? held : 0,", "PROJECT_BAR_REST_EPSILON) ? 0 : 0,"] },
  "with a mouse a card goes past the middle and comes back": { part: "desk", says: /turns round/, source: ["main.js", "const past = target === null ? 0 : now - Math.round(now - (rest - (target - now)))", "const past = 0"] },
  "a card before the article sends the page to its top": { part: "desk", says: /above an open article/, source: ["main.js", "if (!towards?.isConnected || !(state.element.compareDocumentPosition(towards) & Node.DOCUMENT_POSITION_FOLLOWING)) return", "if (!towards?.isConnected) return"] },
  "called off, the header is said to go on moving": { part: "desk", says: /called off/, source: ["main.js", "    takePageBack(state, 1)\n    publishHeaderMotionState()\n", "    takePageBack(state, 1)\n"] },
  "a card chosen late goes past the middle": { part: "desk", says: /goes back already/, source: ["main.js", "      aimPageBack(state, towards, state.goes * (1 - state.motion.progress()))\n", ""] },
  "a card far from the window is where it was before the jump": { part: "desk", says: /it has jumped to/, source: ["main.js", "const rect = card?.isConnected ? card.getClientRects()[0] : null\n  if (!(rect?.height > 0)) return null", "const rect = card?.isConnected ? card.getBoundingClientRect() : null\n  if (!(rect?.height > 0)) return null"] },
  "the sheet that goes back lets a click through": { part: "desk", says: /a click on the sheet/, source: ["styles.css", ".project-detail-drawer[data-drawer-state=\"closing\"] > .project-detail-drawer-inner {\n  pointer-events: auto;", ".project-detail-drawer[data-drawer-state=\"closing\"] > .project-detail-drawer-inner {\n  pointer-events: none;"] },
  "a tap that trembles takes the page": { part: "switch", says: /trembles/, source: ["main.js", "const FINGER_TAKEOVER_PX = 8", "const FINGER_TAKEOVER_PX = 0"] },
  "a card is not heard while the article goes back": { part: "desk-article", says: /is not heard/, source: ["styles.css", ".project-detail-drawer[data-drawer-state=\"closing\"] {\n  pointer-events: none;\n}\n", ".project-detail-drawer[data-drawer-state=\"closing\"] {\n}\n"] },
  "with a mouse an article ends in a large empty area": { part: "desk-article", says: /empty sheet/, css: ".project-article { padding-bottom: 150px !important }" },
  "with a mouse pictures are left to the browser": { part: "desk-article", says: /pictures/, source: ["main.js", "  state.pictures = askForPictures(article)\n", ""] },
  "the sheet lies there empty first": { part: "reading", says: /first letter/, source: ["main.js", "const DRAWER_PRINT_FROM = 0.94", "const DRAWER_PRINT_FROM = 2"] },
  "a flick finds headings without words": { part: "reading", says: /without a word/, source: ["typewriter.js", "const FAST = 1200", "const FAST = 1e9"] },
  "a calm pull passes for a flick": { part: "reading", says: /calmly/, source: ["typewriter.js", "const FAST = 1200", "const FAST = 250"] },
  "carets everywhere": { part: "reading", says: /carets/, source: ["typewriter.js", "[data-typewriter-body=\"typing\"]:not([data-typewriter-here])::after { content: none; }", ""] },
  "pictures are fetched as the reader comes to them": { part: "pictures", says: /fetched/, source: ["main.js", "  state.pictures = askForPictures(article)\n", ""] },
  "a picture is there in one frame": { part: "pictures", says: /printed/, source: ["main.js", "  place.append(slip)\n", ""] },
  "a film's cover says nothing": { part: "article", says: /cover/, css: ".pa-watch { display: none !important }" },
  "the level maps stand three to a row": { part: "article", says: /to a row/, css: ".pa-media--rows > .pa-figure { grid-column: span 4 !important }" },
  "an article ends in a large empty area": { part: "article", says: /empty/, css: ".project-article { padding-bottom: 96px !important }" },
  "a fact breaks a name": { part: "article", says: /fact/, css: ".pa-part { display: inline !important }" },
  "captions break beside free room": { part: "type", says: /two lines/, css: ".project-title { max-width: 54.24% !important }" },
  "the date stands lower than the words": { part: "type", says: /one line with its date/, css: ".project-date { padding-top: 0.08em !important }" },
  "the small bar's line is small": { part: "type", says: /small bar/, source: ["stacked-project-bar.js", "underFinger() ? clamp(viewport * 0.018, 12, 14) : phone", "phone"] },
  "the header's rule is paler": { part: "type", says: /header's rule/, css: ".header-rule { background: rgba(0, 17, 34, 0.82) !important }" },
}
const broken = flag("broken") && BREAKS[flag("broken")]
if (flag("broken") && !broken) throw new Error(`not known: ${flag("broken")}`)

if (args.includes("--self-test")) {
  let missed = 0
  const names = Object.keys(BREAKS).filter((name) => wanted(BREAKS[name].part))
  const work = async () => {
    for (let name = names.shift(); name; name = names.shift()) {
      const run = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), origin, `--only=${BREAKS[name].part}`, `--broken=${name}`], { stdio: ["ignore", "ignore", "pipe"] })
      let said = ""
      run.stderr.on("data", (data) => { said += data })
      const code = await new Promise((done) => run.on("close", done)), what = said.match(/AssertionError[^:]*: ([^\n]*)/)?.[1] || ""
      const found = code !== 0 && BREAKS[name].says.test(what)
      if (!found) missed += 1
      console.log(`${found ? "FOUND " : "MISSED"} ${BREAKS[name].part.padEnd(8)} ${name}: ${(what || `exit ${code} ${said.trim().split("\n").at(-1)}`).slice(0, 130)}`)
    }
  }
  await Promise.all([work(), work()])
  console.log(missed ? `${missed} of the damages were not found` : "every damage was found")
  process.exit(missed ? 1 : 0)
}

// ---------- phones, taps, fingers ----------
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36"
const DUO = [382, 598], PHONE = [390, 700], PIXEL = [412, 780], SMALL = [360, 640], TABLET = [820, 1106]
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const pass = (text) => console.log(`PASS ${text}`)
const browsers = {}
let failed = 0
async function part(name, look) {
  if (!wanted(name)) return
  try { await look() } catch (error) {
    failed += 1
    console.error(error.name === "AssertionError" ? `AssertionError: ${name}: ${error.message.split("\n")[0]}` : `${name}: ${error.stack}`)
    for (const browser of Object.values(browsers)) for (const context of browser.contexts()) await context.close()
  }
}
async function open(engine, [width, height], { touch = true, path = "/", before, ...rest } = {}) {
  browsers[engine] ||= await playwright[engine].launch()
  const context = await browsers[engine].newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch && engine !== "firefox", deviceScaleFactor: 2, ...(touch && engine === "chromium" ? { userAgent: ANDROID } : {}), ...rest })
  const page = await context.newPage(), errors = []
  // (--slow=6: a machine that is six times as slow. Chrome only.)
  if (flag("slow") && engine === "chromium") await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(flag("slow")) })
  page.on("pageerror", (error) => errors.push(error.message))
  if (broken?.source) await page.route(new RegExp(`/src/${broken.source[0].replace(".", "\\.")}`), async (route) => {
    const answer = await route.fetch(); let text = await answer.text()
    // (`also`: another place in the same file.)
    for (const [, from, to] of [broken.source, broken.also].filter(Boolean)) { if (!text.includes(from)) throw new Error(`nothing to break: ${from}`); text = text.replace(from, () => to) }
    await route.fulfill({ response: answer, body: text })
  })
  if (broken?.css) await page.addInitScript((css) => addEventListener("DOMContentLoaded", () => { const style = document.createElement("style"); style.textContent = css; document.head.append(style) }), broken.css)
  if (before) await page.addInitScript(before)
  await page.goto(`${origin}${path}`, { waitUntil: "load", timeout: 60000 })
  await page.waitForFunction(() => document.querySelector(".nav-title") && document.fonts.status === "loaded", null, { timeout: 60000 })
  await sleep(1500)
  return { page, context, errors, close: async () => { assert.deepEqual(errors, [], `no errors on the page (${errors.join(" | ")})`); await context.close() } }
}
const to = async (page, y, wait = 500) => { await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y); await sleep(wait) }
const CARD = `(name) => [...document.querySelectorAll("[data-project-card]")].find((one) => (one.getAttribute("href") || "").includes(name))`
const bring = async (page, slug, at = 260) => { await page.evaluate(`{ const card = (${CARD})("${slug}"); scrollTo({ top: Math.max(0, card.getClientRects()[0].top + scrollY - ${at}), behavior: "instant" }) }`); await sleep(600) }
const place = (page, slug) => page.evaluate(`(() => { const { left, top, width, height } = (${CARD})("${slug}").getClientRects()[0]; return { x: left + width / 2, y: Math.min(innerHeight - 40, Math.max(top + Math.min(height / 2, 90), 100)) } })()`)
const ready = async (page, wait = 1200) => { await page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition && !document.documentElement.dataset.projectPreviewScrollMotion, null, { timeout: 60000 }); await sleep(wait) }
async function openBar(page, slug, at) { await bring(page, slug, at); const { x, y } = await place(page, slug); await page.touchscreen.tap(x, y); await sleep(120)
  // (The one before it may have an article to put away first.)
  await page.waitForFunction((slug) => (document.querySelector(".project-card.is-project-preview")?.getAttribute("href") || "").includes(slug), slug, { timeout: 20000 }); await ready(page) }
async function openArticle(page, slug, wait = 900) {
  if (slug) await openBar(page, slug)
  const { x, y } = await page.evaluate(() => { const { left, top, width, height } = document.querySelector(".project-card.is-project-preview").getClientRects()[0]; return { x: left + width / 2, y: top + Math.min(height / 2, 70) } })
  await page.touchscreen.tap(x, y)
  await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(wait)
}
const hand = async (page) => { const cdp = await page.context().newCDPSession(page); return (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }] }) }
async function pull(page, by, ms, from = 520, rests = 0) { const touch = await hand(page); await touch("touchStart", 190, from); await sleep(rests); for (let i = 1; i <= 8; i += 1) { await sleep(ms / 8); await touch("touchMove", 190, from - (by * i) / 8) } await touch("touchEnd") }
// The hand of somebody who reads: soft at both ends.
async function softPull(page, by, ms, from = 480) { const touch = await hand(page), start = performance.now(); await touch("touchStart", 190, from); for (let t = 0; t < 1;) { await sleep(6); t = Math.min(1, (performance.now() - start) / ms); await touch("touchMove", 190, from - by * t * t * (3 - 2 * t)) } await sleep(60); await touch("touchEnd") }

// ---------- taps ----------
await part("taps", async () => {
  const { page, close } = await open("chromium", DUO)
  const grey = await page.evaluate(() => [...document.querySelectorAll("a, button, [role=button], .nav-item")].filter((e) => !/, 0\)$|^transparent$/.test(getComputedStyle(e).webkitTapHighlightColor)).length)
  assert.equal(grey, 0, `a grey box comes over ${grey} things when they are tapped`)
  // A finger rests on a card. (The touches of a test do not press anything in Chromium, so the card
  // is told that it is pressed. A pull is over it for some 50 ms before the browser takes it.)
  await bring(page, "analog-game", 300)
  const cdp = await page.context().newCDPSession(page); await cdp.send("DOM.enable"); await cdp.send("CSS.enable")
  const { root } = await cdp.send("DOM.getDocument"), { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: '[data-project-card][href*="analog-game"]' })
  await page.evaluate(`{ const words = (${CARD})("analog-game").querySelector(".project-title"); window.__lines = []; let from = 0; const look = (now) => { const style = getComputedStyle(words), line = style.textDecorationLine !== "none"; if (line) from ||= now; if (line) window.__lines.push([now - from, !/, 0\\)$/.test(style.textDecorationColor)]); requestAnimationFrame(look) }; requestAnimationFrame(look) }`)
  await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] }); await sleep(400); const lines = await page.evaluate(() => window.__lines.splice(0)); await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] }); await sleep(120)
  assert(lines.some(([at, seen]) => at > 100 && seen), "a card under a resting finger has a line under its words"); assert(!lines.some(([at, seen]) => at < 50 && seen), "a pull that begins on a card would draw a line under it")
  await page.evaluate(() => window.__lines.splice(0)); await sleep(80); assert.equal(await page.evaluate(() => window.__lines.length), 0, "the line goes with the finger")
  // The menu, every point of the small header asked for its owner.
  await to(page, 900, 700)
  const owners = () => page.evaluate(() => {
    const words = [...document.querySelectorAll(".nav-item")], found = new Map(words.map((word) => [word, { l: 1e9, r: -1, t: 1e9, b: -1 }])), brand = document.querySelector(".brand").getClientRects()[0], rule = document.querySelector(".header-rule").getBoundingClientRect().bottom
    let stolen = 0, below = 0
    for (let y = 0; y < rule + 30; y += 1) for (let x = 0; x < innerWidth; x += 1) {
      const hit = document.elementFromPoint(x + 0.5, y + 0.5), word = hit?.closest(".nav-item")
      if (x + 0.5 > brand.left && x + 0.5 < brand.right && y + 0.5 > brand.top && y + 0.5 < brand.bottom && !hit?.closest(".brand")) stolen += 1
      if (!word) continue
      if (y >= rule) below += 1
      const box = found.get(word); box.l = Math.min(box.l, x); box.r = Math.max(box.r, x + 1); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y + 1)
    }
    return { words: [...found].map(([word, { l, r, t, b }]) => ({ name: word.querySelector(".nav-title").textContent, wide: r - l, high: b - t })), stolen, below, over: document.documentElement.scrollWidth - innerWidth }
  })
  const menu = await owners()
  for (const { name, wide, high } of menu.words) assert(high >= 43.5 && wide >= 39, `the menu's word ${name} is ${wide} by ${high} px to a finger`)
  assert.equal(menu.stolen, 0, "the logo keeps all of its room"); assert.equal(menu.below, 0, "no word of the menu takes taps from what lies under the header"); assert(menu.over <= 0, `the page is ${menu.over} px wider than the window`)
  // Under a booklet, and links in small type. (The page is brought there first, and the bar over it
  // has become small, before anything is asked.)
  const reach = async (where, selector) => {
    await where.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: "center", behavior: "instant" }), selector); await sleep(1300)
    return where.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects()[0]?.width).map((element) => {
      const box = element.getClientRects()[0], x = box.left + box.width / 2, y = box.top + box.height / 2, mine = (a, b) => document.elementFromPoint(a, b)?.closest("a, button") === element
      const far = (dx, dy) => { let n = 0; while (n < 90 && mine(x + dx * n, y + dy * n)) n += 0.5; return n }
      return { name: element.textContent.trim() || element.getAttribute("aria-label"), wide: far(-1, 0) + far(1, 0), high: far(0, -1) + far(0, 1) }
    }), selector)
  }
  await openArticle(page, "pitchfork", 1600)
  const controls = await reach(page, ".pm-caption button")
  assert(controls.length >= 5, "a booklet has its controls"); for (const { name, wide, high } of controls) assert(high >= 43 && wide >= 38, `the control ${name} is ${wide} by ${high} px to a finger`)
  await openArticle(page, "serialdeminer", 900)
  const [link] = await reach(page, ".pa-facts a"); assert(link.high >= 43, `the link ${link.name} in the facts is ${link.high} px high to a finger`)
  await close()
  pass(`taps: no grey box, a line under what is held; the menu's words are ${menu.words.map(({ wide, high }) => `${wide}x${high}`).join(", ")}, the booklet's controls at least ${Math.min(...controls.map(({ high }) => high))} px high`)
})

// ---------- says ----------
await part("says", async () => {
  const { page, close } = await open("chromium", DUO)
  const hint = () => page.evaluate(() => { const card = document.querySelector(".project-card.is-project-preview"), hint = card.querySelector(".project-tap-hint"); return { sentence: card.querySelector(".project-preview-summary").textContent.replace(/\u00a0/g, " "), pieces: hint?.getClientRects().length || 0, seen: hint ? getComputedStyle(hint).visibility === "visible" : false, height: card.getClientRects()[0].height, inside: hint ? hint.getBoundingClientRect().bottom <= card.getClientRects()[0].bottom - 12 : true } })
  await openBar(page, "serialdeminer")
  const first = await hint()
  assert.match(first.sentence, /\. Tap to view\.$/, "an open bar's sentence says what a second tap does"); assert(first.seen && first.inside, "it is seen, inside the bar"); assert.equal(first.pieces, 1, "it is not broken into two lines")
  // In a tall bar with a sentence that fills its line, too: in the window, and with the word before it.
  for (const slug of ["curtain", "frontrooms-3d"]) {
    await openBar(page, slug)
    const at = await page.evaluate(() => { const hint = document.querySelector(".project-card.is-project-preview .project-tap-hint"), word = hint.previousSibling.previousSibling || hint.previousSibling, range = document.createRange(), end = word.nodeValue.trimEnd().length; range.setStart(word, end - 1); range.setEnd(word, end); const box = hint.getClientRects()[0]; return { left: innerHeight - box.bottom, off: Math.abs(range.getClientRects()[0].bottom - box.bottom) } })
    assert(at.left > 8, `${slug}: what a second tap does is said ${at.left.toFixed(0)} px over the window's end`); assert(at.off < 4, `${slug}: it stands on a line by itself`)
  }
  await openBar(page, "serialdeminer", 420)
  await openArticle(page, null, 500)
  assert.equal((await hint()).seen, false, "with the article out nothing asks for a second tap"); assert(Math.abs((await hint()).height - first.height) < 1.1, `the bar is as high as before (${first.height}, now ${(await hint()).height})`)
  await openBar(page, "pitchfork", 420)
  assert(!/Tap to view/.test((await hint()).sentence), "whoever has opened an article is not told again")
  await close()
  // Whoever comes by a project's own address finds its article open, and has not learnt it by that.
  const link = await open("chromium", DUO, { path: "/myfridge/" }); await link.page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(900)
  assert.equal(await link.page.evaluate(() => { const hint = document.querySelector(".project-tap-hint"); return Boolean(hint) && getComputedStyle(hint).visibility === "visible" }), false, "an article that is open by its address asks for no second tap")
  await openBar(link.page, "serialdeminer", 420); assert.match(await link.page.evaluate(() => document.querySelector(".project-card.is-project-preview .project-preview-summary").textContent.replace(/\u00a0/g, " ")), /Tap to view/, "the next bar says what a second tap does to whoever came by an address"); await link.close()
  const mouse = await open("chromium", [1280, 800], { touch: false }); await mouse.page.locator("[data-project-card]").first().click(); await ready(mouse.page)
  assert.equal(await mouse.page.locator(".project-tap-hint").count(), 0, "with a mouse the cursor says it, and nothing on the bar"); await mouse.close()
  pass(`says: “${first.sentence}”, once, and not with a mouse`)
})

// ---------- finger ----------
await part("finger", async () => {
  const { page, close } = await open("chromium", DUO)
  await openBar(page, "serialdeminer"); await bring(page, "analog-game", 260); await sleep(600)
  const { x, y } = await place(page, "analog-game"), touch = await hand(page), lit = () => page.evaluate(() => [...document.querySelectorAll(".catalog .is-muted-restore-intent")].map((card) => card.getAttribute("href").split("/").filter(Boolean).pop()))
  assert.deepEqual(await lit(), [], "no card is lit by itself")
  await touch("touchStart", x, y); await sleep(700); const under = await lit(); await touch("touchCancel"); await sleep(1100)
  assert.deepEqual(under, ["analog-game"], "the card under a resting finger shows its colours, and no other"); assert.deepEqual(await lit(), [], "the finger gone, it is dots again")
  await page.evaluate(() => { window.__lit = 0; const look = () => { if (document.querySelector(".catalog .is-muted-restore-intent")) window.__lit += 1; requestAnimationFrame(look) }; look() })
  // (Begun on a card, and as a hand begins it: it lies there for a moment first, longer than a card takes to light and
  // shorter than a finger has to rest for it. The page has lain still for a while, or no card is lit on that account.)
  for (const by of [160, -160, 200, -200]) { await sleep(900); await pull(page, by, 110, (await place(page, "analog-game")).y, 130); await sleep(500); await bring(page, "analog-game", 260) }
  assert.equal(await page.evaluate(() => window.__lit), 0, "a pull lights no card")
  await bring(page, "analog-game", 260); const tapped = await place(page, "analog-game"); await page.touchscreen.tap(tapped.x, tapped.y); await sleep(90)
  assert.deepEqual(await lit(), ["analog-game"], "a card that has been tapped shows its colours until it is the bar"); await ready(page); assert.deepEqual(await lit(), [], "and nothing stays lit behind it"); await close()
  // Whoever changes their mind: one card, and while the page still makes room for it another one.
  const second = await open("chromium", [390, 844]); await openBar(second.page, "serialdeminer"); await sleep(500)
  const all = () => second.page.evaluate(() => [...document.querySelectorAll(".catalog .is-muted-restore-intent")].map((card) => card.getAttribute("href").split("/").filter(Boolean).pop()))
  const one = await place(second.page, "pitchfork"); await second.page.touchscreen.tap(one.x, one.y); await sleep(230)
  const other = await second.page.evaluate(() => { const card = [...document.querySelectorAll(".project-card.is-filter-muted:not(.is-muted-restore-intent)")].find((c) => { const box = c.querySelector(".project-media").getClientRects()[0]; return box.top > 300 && box.top < innerHeight - 60 }), box = card?.querySelector(".project-media").getClientRects()[0]; return box && { x: box.left + box.width / 2, y: Math.min(innerHeight - 20, box.top + 50), name: card.getAttribute("href").split("/").filter(Boolean).pop() } })
  assert(other, "a second card can be seen meanwhile"); await second.page.touchscreen.tap(other.x, other.y); await sleep(60); const after = await all()
  assert.deepEqual(after, [other.name], `after a change of mind ${after.join(" and ") || "no card"} shows its colours, and ${other.name} was tapped last`); await ready(second.page); await second.close()
  pass("finger: the card under it shows its colours, a pull lights none, and after a change of mind it is the last one")
})

// ---------- room ----------
await part("room", async () => {
  // The first project from the top of the page, then the tallest bars and the last one, each out of the middle of the window.
  for (const [engine, size, from, slugs] of [["chromium", DUO, 0, ["serialdeminer", "pitchfork", "curtain", "hohhot"]], ["webkit", PHONE, 0, ["serialdeminer", "narrative-design-document"]], ["chromium", SMALL, 60, ["serialdeminer", "assethub"]]]) {
    const { page, close } = await open(engine, size), left = []; await to(page, from)
    for (const [i, slug] of slugs.entries()) {
      if (i) await openBar(page, slug)
      else { const { x, y } = await place(page, slug); await page.touchscreen.tap(x, y); await sleep(200); await ready(page) }
      const at = await page.evaluate(() => { const bar = document.querySelector(".project-card.is-project-preview").getClientRects()[0], rule = document.querySelector(".header-rule").getBoundingClientRect().bottom, small = parseFloat(getComputedStyle(document.querySelector(".site-header")).getPropertyValue("--header-compact-height") || getComputedStyle(document.documentElement).getPropertyValue("--header-compact-height")); return { rule, small, top: bar.top, left: innerHeight - bar.bottom, folded: document.documentElement.hasAttribute("data-project-bar-folded") } })
      const name = `${size.join("x")}, ${slug}`
      assert(Math.abs(at.rule - at.small) < 1.5, `${name}: a project opens under the small header (${at.rule.toFixed(0)} px high, small it is ${at.small})`)
      assert(Math.abs(at.top - at.rule) <= 1.5 && !at.folded, `${name}: the bar stands right under the header, unfolded (${(at.top - at.rule).toFixed(0)} px from it)`)
      assert(at.left > 60, `${name}: ${at.left.toFixed(0)} px are left for the list`); left.push(at.left.toFixed(0))
    }
    pass(`room ${engine} ${size.join("x")}: ${left.join(", ")} px are left for the list`); await close()
  }
  // While the bar comes in at its pin: the next card has nothing over it and keeps its dots, and the bar's
  // lower rule stays with it when the page is pulled, up and down, and until the bar is in. (Pulled between
  // two frames, as a finger does it.)
  for (const last of [false, true]) {
    const { page, close } = await open("chromium", PHONE); if (!last) await openBar(page, "serialdeminer")
    const slug = last ? await page.evaluate(() => [...document.querySelectorAll("[data-project-card]")].at(-1).getAttribute("href").split("/").filter(Boolean).at(-1)) : "pitchfork"
    await bring(page, slug, 300)
    await page.evaluate(`{
      const find = ${CARD}, bar = find("${slug}"), next = ${last ? "null" : 'find("analog-game")'}, log = window.__log = [], start = performance.now()
      const sheet = document.createElement("canvas"), pen = sheet.getContext("2d", { willReadFrequently: true })
      // (As it is seen: the plate, and over it what thins it out.)
      const ink = () => {
        const layers = [...next.querySelectorAll(".project-media > canvas")].filter((c) => c.width > 2 && getComputedStyle(c).visibility !== "hidden" && getComputedStyle(c).display !== "none" && getComputedStyle(c).opacity > 0.05).sort((a, b) => (Number(getComputedStyle(a).zIndex) || 0) - (Number(getComputedStyle(b).zIndex) || 0))
        sheet.width = 120; sheet.height = 68; pen.imageSmoothingEnabled = false; pen.fillStyle = "#fff"; pen.fillRect(0, 0, 120, 68); for (const c of layers) pen.drawImage(c, 0, 0, 120, 68)
        const d = pen.getImageData(0, 0, 120, 34).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2] < 360; return n
      }
      const look = () => {
        const line = document.querySelector('.project-bar-seams [data-seam="bar-lower"]'), at = () => line.getBoundingClientRect().top - bar.getBoundingClientRect().top
        const one = { coming: bar.hasAttribute("data-project-bar-seams"), ink: next ? ink() : 0 }
        if (one.coming && line) {
          one.above = bar.getBoundingClientRect().height - at()
          const seen = log.filter((l) => l.coming).length, by = seen === 14 ? 30 : seen === 18 ? -70 : 0
          if (by && next) { const before = at(); scrollBy({ top: by, behavior: "instant" }); one.slip = at() - before; one.by = by }
        }
        log.push(one); if (performance.now() - start < 2600) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    }`)
    const { x, y } = await place(page, slug); await page.touchscreen.tap(x, y); await sleep(2900)
    const log = await page.evaluate(() => window.__log), coming = log.filter((l) => l.coming), above = coming.at(-1)?.above
    assert(coming.length > 20 && above !== undefined, `the bar is seen coming in (${coming.length} frames)`)
    assert(Math.abs(above) < 10, `the lower rule of ${last ? "the last project" : slug} ends ${above.toFixed(0)} px above its bar's edge as that comes in`)
    if (!last) {
      const before = coming[0].ink, least = Math.min(...coming.slice(0, 14).map((l) => l.ink)), slips = coming.filter((l) => "slip" in l)
      assert(before > 100 && slips.length === 2, `there are dots under the bar, and the page is pulled twice (${before}, ${slips.length})`)
      assert(least > before * 0.9, `the card under a bar that comes in loses its dots though nothing lies over it (${before}, then ${least})`)
      for (const { slip, by } of slips) assert(Math.abs(slip) < 1.1, `pulled by ${by} px, the lower rule of a bar that comes in goes ${slip.toFixed(0)} px with the page and leaves the bar`)
    }
    await close()
  }
  // Where nothing draws by the scroll the pin itself goes up with the header, and a phone may be unfolded
  // meanwhile: the rule is under the bar all the same when that is in.
  for (const [engine, from, to, slug] of [["firefox", TABLET, null, "serialdeminer"], ["chromium", PHONE, [951, 585], "service-game-ui-2"]]) {
    const { page, close } = await open(engine, from); if (to) await bring(page, slug, 300)
    await page.evaluate(`{
      const bar = (${CARD})("${slug}"), log = window.__log = [], start = performance.now()
      const look = () => {
        const line = document.querySelector('.project-bar-seams [data-seam="bar-lower"]')
        if (bar.hasAttribute("data-project-bar-seams") && line) { log.push(bar.getBoundingClientRect().bottom - line.getBoundingClientRect().top); if (${!to} && log.length > 4 && log.length < 15) scrollBy({ top: 12, behavior: "instant" }) }
        if (performance.now() - start < 3200) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    }`)
    const { x, y } = await place(page, slug); await page.touchscreen.tap(x, y)
    if (to) { await page.waitForFunction(() => window.__log.length > 3, null, { polling: "raf", timeout: 5000 }); await page.setViewportSize({ width: to[0], height: to[1] }) }
    await sleep(3300); const log = await page.evaluate(() => window.__log), above = log.at(-1)
    assert(log.length > 10 && Math.abs(above) < 10, `${engine}, ${slug}, ${to ? "unfolded" : "scrolled"} while its bar comes in (${log.length} frames): the lower rule ends ${above?.toFixed(0)} px above the bar's edge`); await close()
  }
  // Folded, turned, or unfolded while the bar still comes in: the open project stays in sight, and where
  // bars open at the header it stands there. (The second project of a row lies under the first in one column.)
  // (The place of the first one is the edge of the header, however large that is: sideways it has to grow small.)
  for (const [from, to, slug, wait] of [[[669, 867], DUO, "assethub", 700], [[669, 867], DUO, "pitchfork", 700], [[1180, 746], TABLET, "pitchfork", 700], [DUO, [951, 585], "service-game-ui-2", 0], [PHONE, [844, 390], "serialdeminer", 700]]) {
    const { page, close } = await open("chromium", from), name = `${slug}, opened at ${from.join("x")}${wait ? "" : " a moment ago"}, then ${to.join("x")}`
    if (slug !== "pitchfork") await bring(page, slug, Math.round(from[1] * 0.45))
    const { x, y } = await place(page, slug); await page.touchscreen.tap(x, y); await sleep(wait ? 120 : 600); if (wait) { await ready(page); await sleep(wait) }
    if (slug === "serialdeminer") { await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await sleep(700) }
    await page.setViewportSize({ width: to[0], height: to[1] }); await sleep(2200)
    const { top, bottom, header, high, folded } = await page.evaluate(() => { const bar = document.querySelector(".project-card.is-project-preview").getClientRects()[0]; return { top: bar.top, bottom: bar.bottom, header: document.querySelector("[data-site-header]").getClientRects()[0].bottom, high: innerHeight, folded: document.documentElement.hasAttribute("data-project-bar-folded") } })
    assert(!folded && header < 100 && top > header - 1.5 && top < header + (to === TABLET ? 400 : 1.5) && bottom < high + 1, `${name}: the bar stands at ${top.toFixed(0)} to ${bottom.toFixed(0)} of ${high}${folded ? ", folded" : ""}, under a header of ${header.toFixed(0)}`); await close()
  }
  pass("room: folded, unfolded or turned, the open project stays in sight")
  const tablet = await open("chromium", TABLET), { x, y } = await place(tablet.page, "serialdeminer"); await tablet.page.touchscreen.tap(x, y); await sleep(200); await ready(tablet.page)
  assert(await tablet.page.evaluate(() => scrollY) < 2, "a tablet has the room, and its page stays where it is"); await tablet.close()
})

// ---------- switch ----------
await part("switch", async () => {
  for (const [engine, size, article] of [["chromium", DUO, true], ["webkit", PHONE, true], ["chromium", PHONE, false], ["webkit", DUO, false], ["chromium", TABLET, true], ["chromium", PHONE, "trembles"]]) {
    const { page, close } = await open(engine, size), name = `${engine} ${size.join("x")}, ${article ? "at the end of an article" : "with only the bar open"}${article === "trembles" ? ", and a second tap trembles" : ""}`
    if (article) {
      await openArticle(page, "serialdeminer")
      for (let i = 0; i < 12; i += 1) { await page.evaluate(() => scrollBy({ top: 500, behavior: "instant" })); await sleep(120) }
      await page.evaluate(() => { const end = document.querySelector(".project-detail-drawer").getClientRects()[0].bottom + scrollY; scrollTo({ top: end - 84 - 76 - 100, behavior: "instant" }) }); await sleep(1300)
    } else await openBar(page, "serialdeminer")
    await page.evaluate(`{
      const find = ${CARD}, chosen = find("pitchfork"), closed = find("serialdeminer"), log = window.__log = { turn: 0, top: 1e9, low: -1e9, fell: 0, rose: 0, coloured: 0, frames: 0 }
      const look = () => {
        const card = chosen.querySelector(".project-media").getClientRects()[0], home = closed.querySelector(".project-media").getClientRects()[0], picture = closed.querySelector(".project-media > img"), open = closed.classList.contains("is-project-preview")
        if (!chosen.classList.contains("is-project-preview")) { log.top = Math.min(log.top, card.top); log.low = Math.max(log.low, card.top); log.fell = Math.max(log.fell, card.top - log.top); log.rose = Math.max(log.rose, log.low - card.top); log.turn = Math.min(log.fell, log.rose) }
        if (!open && home && home.bottom > 86 && home.top < innerHeight && home.right > 0 && home.left < innerWidth) { log.frames += 1; const style = getComputedStyle(picture); if (style.visibility !== "hidden" && Number(style.opacity) > 0.01) log.coloured += 1 }
        if (!chosen.hasAttribute("data-project-preview-ready")) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    }`)
    const { x, y } = await page.evaluate(`(() => { const box = (${CARD})("pitchfork").querySelector(".project-media").getClientRects()[0]; return { x: box.left + box.width / 2, y: Math.min(innerHeight - 30, box.top + 60) } })()`)
    await page.touchscreen.tap(x, y)
    // (Told to the page by hand: an iPhone tells it of every pixel, Chrome keeps so small a move to itself.)
    if (article === "trembles") { await sleep(150); await page.evaluate(async ([x, y]) => { const send = (type, dx, dy, gone) => { const touch = new Touch({ identifier: 7, target: document.body, clientX: x + dx, clientY: y + dy }); window.dispatchEvent(new TouchEvent(type, { touches: gone ? [] : [touch], changedTouches: [touch], bubbles: true })) }; send("touchstart", 0, 0); await new Promise((done) => setTimeout(done, 30)); send("touchmove", 1, -2); await new Promise((done) => setTimeout(done, 30)); send("touchcancel", 1, -2, true) }, [x, y - 40]) }
    await sleep(500); await ready(page, 300)
    if (article === "trembles") { const from = await page.evaluate(() => document.querySelector(".project-card.is-project-preview").getClientRects()[0].top - document.querySelector("[data-site-header]").getClientRects()[0].bottom); assert(Math.abs(from) < 2, `${name}: the bar opens ${from.toFixed(0)} px from the header`) }
    const { turn, coloured, frames } = await page.evaluate(() => window.__log)
    assert(turn <= 1.5, `${name}: the chosen card turns round and goes back by ${turn.toFixed(0)} px`)
    assert.equal(coloured, 0, `${name}: the project that closes comes home in its colours in ${coloured} of ${frames} frames`)
    // (It goes up with the page and is soon behind the header.)
    if (!article) assert(frames > 3, `${name}: the closed card has to be seen for this (${frames} frames)`)
    pass(`switch ${name}: the chosen card goes one way${frames ? `, and the closed one is dots in all of ${frames} frames` : ""}`); await close()
  }
  // A bar that sets out begins where it lay. (Opened at the header the page stands up to a pixel past its place.)
  const { page, close } = await open("chromium", DUO, { deviceScaleFactor: 3 }), jumps = []
  for (const slug of ["analog-game", "curtain", "myfridge", "bns_gdd"]) {
    await openBar(page, slug)
    const rest = await page.evaluate(() => { const bar = document.querySelector(".project-card.is-project-preview"), over = bar.querySelector(":scope > .project-bar-over"); return over && getComputedStyle(over).display !== "none" ? over.getBoundingClientRect().top : document.querySelector(".project-bar-ground").getBoundingClientRect().bottom })
    await page.evaluate(() => { window.__out = null; const look = () => { const bar = document.querySelector(".project-preview-exit-ghost"), line = document.querySelector('.project-bar-seams [data-seam="bar-lower"]'); if (bar && line && !window.__out) { const box = bar.getBoundingClientRect(), clip = getComputedStyle(bar).clipPath.match(/inset\(([^)]*)\)/)?.[1].split(" ").map(parseFloat) || [0]; window.__out = { end: box.bottom - (clip[2] ?? clip[0]), line: line.getBoundingClientRect().top } } else if (!window.__out) requestAnimationFrame(look) }; requestAnimationFrame(look) })
    await page.keyboard.press("Escape"); await sleep(1500); const out = await page.evaluate(() => window.__out)
    jumps.push([slug, out.end - rest, out.line - rest, out.line - out.end])
  }
  for (const [slug, colour, rule, pale] of jumps) assert(Math.abs(colour) < 0.5 && Math.abs(rule) < 0.5 && pale < 0.2, `${slug}: as its bar goes, the colour's edge jumps by ${colour.toFixed(2)} px, the rule by ${rule.toFixed(2)}, and ${Math.max(0, pale).toFixed(2)} px between them are pale`)
  pass("switch: a bar that goes sets out from where it lay"); await close()
})

// ---------- reading ----------
const watchReading = (page) => page.evaluate(() => {
  const log = window.__log = []
  let start = 0
  addEventListener("click", () => { start = performance.now() }, { capture: true, once: true })
  const letters = (block) => { if (block.dataset.typewriterBody === "observing") return 0; let n = 0; const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); while (walk.nextNode()) n += walk.currentNode.nodeValue.replace(/\s/g, "").length; return n } // (Line ends are only there while it is typed.)
  const look = () => {
    const drawer = document.querySelector(".project-detail-drawer"), inner = drawer?.firstElementChild
    if (start && inner) {
      const blocks = [...drawer.querySelectorAll("[data-typewriter-body]")].map((block) => [block, block.getClientRects()[0]]).filter(([, box]) => box?.height > 4)
      const read = blocks.filter(([block, box]) => box.top >= 160 && box.top + parseFloat(getComputedStyle(block).lineHeight) <= innerHeight - 45)
      const matrix = new DOMMatrixReadOnly(getComputedStyle(inner).transform)
      log.push({ at: performance.now() - start, moves: Math.abs(matrix.m42), y: scrollY, bare: read.filter(([block]) => !letters(block)).length, all: blocks.reduce((sum, [block]) => sum + letters(block), 0), carets: blocks.filter(([block]) => block.dataset.typewriterBody === "typing" && getComputedStyle(block, "::after").content !== "none").length })
    }
    requestAnimationFrame(look)
  }
  look()
})
await part("reading", async () => {
  for (const [engine, size] of [["chromium", DUO], ["webkit", PHONE]]) {
    const { page, close } = await open(engine, size); await openBar(page, "serialdeminer"); await watchReading(page); await openArticle(page, null, 2600)
    let log = await page.evaluate(() => window.__log.splice(0))
    const moved = log.findLastIndex(({ moves }) => moves > 0.5), lands = log[moved + 1].at, first = log.find(({ all }) => all > 0).at
    assert(first <= lands + 35, `${engine}: the first letter comes ${(first - lands).toFixed(0)} ms after the sheet has arrived`)
    assert(Math.max(...log.map(({ carets }) => carets)) <= 1, `${engine}: there are ${Math.max(...log.map(({ carets }) => carets))} carets at a time`)
    assert(log.every(({ all }, i) => !i || all >= log[i - 1].all), `${engine}: a letter that has been written stays`)
    if (engine === "webkit") { await close(); pass(`reading ${engine}: the first letter ${(first - lands).toFixed(0)} ms after the sheet has arrived`); continue }
    // Four flicks, one after the other, as whoever looks for something else.
    let fast = 0, longest = 0, run = 0
    for (let i = 0; i < 4; i += 1) { await pull(page, 340, 100); await sleep(420) }
    await sleep(700); log = await page.evaluate(() => window.__log.splice(0))
    log.forEach(({ at, y, bare }, i) => { if (i) fast = Math.max(fast, Math.abs(y - log[i - 1].y) / Math.max(4, at - log[i - 1].at)); run = bare ? run + (i ? at - log[i - 1].at : 0) : 0; longest = Math.max(longest, run) })
    assert(fast > 1.2, `the page was really flicked (${fast.toFixed(1)} px a millisecond)`)
    assert(longest <= 130, `a heading stands without a word under it for ${longest.toFixed(0)} ms while the page flies by`)
    await close()
    // A page that is pulled calmly is typed as ever.
    const calm = await open(engine, size); await openArticle(calm.page, "myfridge", 1800)
    await calm.page.evaluate(() => {
      const typed = window.__typed = new Map(), fresh = [...document.querySelectorAll('.project-article [data-typewriter-body="observing"]')]
      const look = () => { for (const block of fresh) { const box = block.getClientRects()[0]; if (box && box.top < innerHeight - 4 && box.bottom > 90) typed.set(block, (typed.get(block) || 0) + (block.dataset.typewriterBody === "typing")) } requestAnimationFrame(look) }
      look()
    })
    for (let i = 0; i < 11; i += 1) { await softPull(calm.page, 250, 540); await sleep(600) }
    const frames = await calm.page.evaluate(() => [...window.__typed.values()]), read = frames.filter((n) => n > 5).length; await calm.close()
    assert(frames.length >= 5, `the calm pulls have brought paragraphs into the window (${frames.length})`)
    assert(read >= frames.length * 0.6, `of a page that is pulled calmly only ${read} of ${frames.length} paragraphs are seen being typed`)
    pass(`reading ${engine}: the first letter ${(first - lands).toFixed(0)} ms after the sheet has arrived, no heading bare for more than ${longest.toFixed(0)} ms in a flick, one caret, ${read} of ${frames.length} paragraphs typed in calm pulls`)
  }
})

// ---------- pictures ----------
await part("pictures", async () => {
  const { page, close } = await open("chromium", DUO), asked = []
  page.on("request", (request) => { if (/serial-deminer\//.test(request.url())) asked.push(request.url().split("/").pop().split(".")[0]) })
  await openArticle(page, "serialdeminer", 200)
  const inOrder = await page.evaluate(async () => { const wait = (ms) => new Promise((done) => setTimeout(done, ms)); for (let i = 0; i < 80 && document.querySelector('.project-article .pa-figure > img[loading="lazy"]'); i += 1) await wait(100); await wait(500); return [...document.querySelectorAll(".project-article .pa-figure > img")].map((img) => ({ name: (img.currentSrc || img.src).split("/").pop().split(".")[0], there: img.complete && img.naturalWidth > 0 })) })
  assert(inOrder.length >= 8 && inOrder.every(({ there }) => there), `all pictures of an open article are fetched before the reader is at them (${inOrder.filter(({ there }) => there).length} of ${inOrder.length})`)
  const order = inOrder.map(({ name }) => asked.indexOf(name)), late = order.filter((at, i) => order.slice(0, i).some((before) => before > at + 3)).length
  assert.equal(late, 0, `pictures are fetched in the order they are read (${asked.join(", ")})`); await close()
  // One that comes while it is looked at.
  const slow = await open("chromium", DUO, { before: () => { window.__slips = 0; new MutationObserver((records) => { for (const { addedNodes } of records) for (const node of addedNodes) if (node.className === "pa-slip") window.__slips += 1 }).observe(document, { subtree: true, childList: true }) } })
  await slow.page.route(/serial-deminer\//, async (route) => { await sleep(2500); await route.continue().catch(() => {}) })
  await openArticle(slow.page, "serialdeminer", 100); await slow.page.evaluate(() => document.querySelector(".pa-media--rows").scrollIntoView({ block: "center", behavior: "instant" })); await sleep(500)
  const ground = await slow.page.evaluate(() => { const img = document.querySelector(".pa-media--rows img"); return { ground: getComputedStyle(img).backgroundColor, there: img.complete && img.naturalWidth > 0 } })
  assert(!ground.there && !/, 0\)$/.test(ground.ground), "the place of a picture that has not come shows its ground"); await sleep(6000)
  assert(await slow.page.evaluate(() => window.__slips) >= 2, "a picture that comes while it is looked at is printed on its ground"); assert.equal(await slow.page.locator(".pa-slip").count(), 0, "and nothing is left over it"); await slow.close()
  pass(`pictures: ${inOrder.length} fetched in order, late ones are printed on their ground`)
})

// ---------- article ----------
await part("article", async () => {
  const read = (page) => page.evaluate(() => {
    const drawer = document.querySelector(".project-detail-drawer"), range = document.createRange()
    const lines = (e) => { const out = []; let last = null; const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (walk.nextNode()) for (const { 0: word, index } of walk.currentNode.nodeValue.matchAll(/\S+/g)) { range.setStart(walk.currentNode, index); range.setEnd(walk.currentNode, index + word.length); const box = range.getClientRects()[0]; if (!box) continue; if (last === null || box.top - last > box.height * 0.5) out.push(word); else out[out.length - 1] += ` ${word}`; last = box.top } return out }
    const rows = [...drawer.querySelectorAll(".pa-media--rows")].map((row) => { const all = [...row.querySelectorAll(":scope > .pa-figure > img")].map((e) => e.getClientRects()[0]), pad = parseFloat(getComputedStyle(row).paddingLeft), byTop = Object.groupBy(all, ({ top }) => Math.round(top)); return { across: Object.values(byTop).map((r) => r.length), whole: Object.values(byTop).every((r) => Math.abs(r[0].left - pad) < 1.5 && Math.abs(r.at(-1).right - (innerWidth - pad)) < 1.5), width: all[0].width } })
    const last = [...drawer.querySelectorAll(".pa-section:last-of-type img, .pa-section:last-of-type p, .pa-section:last-of-type figcaption, .pa-section:last-of-type video")].map((e) => e.getClientRects()[0]).filter((r) => r?.height > 2).reduce((m, r) => Math.max(m, r.bottom), 0)
    return { facts: [...drawer.querySelectorAll(".pa-facts dd")].map(lines), rows, end: drawer.getClientRects()[0].bottom - last, space: parseFloat(getComputedStyle(drawer.querySelector(".pa-section + .pa-section") || drawer).marginTop) || 76, covers: [...drawer.querySelectorAll(".pa-frame, .pa-film")].map((film) => { const words = film.querySelector(".pa-watch > span")?.getClientRects()[0], box = film.getClientRects()[0]; return words ? Math.max(Math.abs(words.left - box.left), Math.abs(words.bottom - box.bottom)) : null }) }
  })
  for (const [slug, films, across] of [["serialdeminer", 1, 2], ["myfridge", 0, 2], ["game-prototype", 0, 3], ["service-game-ui-2", 1, null], ["alt-controller-2025-a", null, null]]) {
    const { page, close } = await open("chromium", films === null ? SMALL : DUO); await openArticle(page, slug, 700); const found = await read(page)
    if (films !== null) assert.equal(found.covers.length, films, `${slug}: ${films} films`); assert(found.covers.every((off) => off !== null && off < 2), `${slug}: a film's cover says in its corner that it is a film`)
    if (across) { assert(found.rows.every((row) => row.across.every((n) => n === across)), `${slug}: small pictures stand ${found.rows.map((row) => row.across.join("+"))} to a row, not ${across}`); assert(found.rows.every((row) => row.whole), `${slug}: every row of pictures is whole`) }
    assert(Math.abs(found.end - found.space) < 4 || found.end < found.space, `${slug}: the article ends in ${found.end.toFixed(0)} px of empty sheet, between two sections there are ${found.space}`)
    for (const lines of found.facts) { /* (but for a name that would have to be broken) */ assert(lines.length < 2 || lines.at(-1).includes(" ") || lines.at(-1).length > 14 || /(Neighbor|Simulator|Ways to Die)$/.test(lines.at(-2)), `${slug}: a fact ends on a word alone: ${lines.join(" / ")}`); assert(!/(Game \/ Jam|Monster \/ Hunter|Vision \/ Pro|The \/ Quarry|Kris \/ Kuerten|Supermarket \/ Sim|Ways \/ to|Dumb \/ Ways|to \/ Die)/.test(lines.join(" / ")), `${slug}: a fact breaks a name: ${lines.join(" / ")}`) }
    if (slug === "serialdeminer") {
      const frame = page.locator(".pa-frame"); await frame.scrollIntoViewIfNeeded(); await sleep(700); const png = PNG.sync.read(await frame.screenshot()), column = (x) => { let sum = 0; for (let y = Math.round(png.height * 0.3); y < png.height * 0.6; y += 1) { const i = (y * png.width + x) * 4; sum += png.data[i] + png.data[i + 1] + png.data[i + 2] } return sum / (png.height * 0.9) }
      for (const [edge, inside] of [[0, 8], [png.width - 1, png.width - 9]]) assert(Math.abs(column(edge) - column(inside)) < 26, `a film has a dark line at its side (${column(edge).toFixed(0)} beside ${column(inside).toFixed(0)})`)
    }
    if (slug === "service-game-ui-2") {
      // Pressed, its cover is a button no longer; and it stays in its frame when a mouse is attached to the tablet.
      const film = page.locator(".pa-film").first(); await film.scrollIntoViewIfNeeded(); await sleep(500); await film.locator(".pa-watch").click(); await sleep(400)
      const session = await page.context().newCDPSession(page), state = () => page.evaluate(() => { const f = document.querySelector(".pa-film"), v = f.querySelector("video"), [a, b] = [f, v].map((e) => e.getClientRects()[0]); return { again: !f.querySelector(".pa-watch").inert, controls: v.controls, over: Math.round(b.width - a.width), finger: matchMedia("(hover: none) and (pointer: coarse)").matches } })
      const pressed = await state(); assert(!pressed.again && pressed.controls, "a cover that has been pressed is the player, not a button any more"); assert.equal(pressed.over, 4, "a film stands 2px past its frame on both sides")
      await session.send("Emulation.setTouchEmulationEnabled", { enabled: false }); await sleep(300); const later = await state(); assert(!later.finger, "the check has not taken the finger away"); assert.equal(later.over, 4, "a film leaves its frame when a mouse is attached")
    }
    await close()
  }
  // A fact that has room for it stands on one line, and has no empty one under it.
  for (const engine of ["chromium", "webkit"]) {
    const { page, close } = await open(engine, DUO, { path: "/curtain/" }); await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(500)
    const facts = await page.evaluate(() => [...document.querySelectorAll(".pa-facts dd")].map((dd) => { const whole = dd.getClientRects()[0], style = getComputedStyle(dd), twin = dd.cloneNode(true); twin.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;width:auto"; dd.after(twin); const need = twin.getClientRects()[0].width; twin.remove(); return { words: dd.textContent, fits: need <= whole.width, lines: Math.round(whole.height / parseFloat(style.lineHeight)) } }))
    for (const { words, fits, lines } of facts) assert(lines === (fits ? 1 : 2), `${engine}, curtain: “${words}” ${fits ? "has room on one line and takes" : "takes"} ${lines}`)
    await close()
  }
  const mouse = await open("chromium", [1280, 800], { touch: false, path: "/serialdeminer/" }); await sleep(2500); assert.equal(await mouse.page.locator(".pa-watch, .pa-film").count(), 0, "with a mouse a film has the browser's own controls, and no words on its cover"); await mouse.close()
  pass("article: films say so, rows are whole, the end is as empty as a section's, facts break well")
})

// ---------- enlarge ----------
await part("enlarge", async () => {
  const pictures = (page) => page.evaluate(() => [...document.querySelectorAll(".project-detail-drawer .pa-figure > img, .project-detail-drawer .pa-media img")].map((image, k, all) => { image.dataset.k = k; const { width, height } = image.getBoundingClientRect(); return { k, width, height, fits: image.dataset.lightboxDisabled !== "true" && !image.closest("a, button, [role=button]") } }).filter(({ width, height, fits }) => fits && width > 140 && height > 60))
  const lay = (page, k, top) => page.evaluate(([k, top]) => { const image = document.querySelector(`.project-detail-drawer img[data-k="${k}"]`); scrollBy({ top: image.getBoundingClientRect().top - top, behavior: "instant" }); return new Promise((done) => setTimeout(() => { const { left, top, width, height } = image.getBoundingClientRect(); done({ x: left + width / 2, y: top + height / 2, bottom: top + height }) }, 700)) }, [k, top])
  const state = (page) => page.evaluate(() => ({ open: Boolean(document.querySelector(".project-lightbox.is-open:not([hidden])")), shown: Boolean(document.querySelector(".project-lightbox:not([hidden])")), held: getComputedStyle(document.documentElement).overflowY === "hidden", article: document.querySelector(".project-detail-drawer")?.dataset.drawerState }))
  {
    const { page, close } = await open("chromium", [390, 664]); await openArticle(page, "serialdeminer"); const [one] = await pictures(page); assert(one, "the article has a picture that can be enlarged")
    const { x, y, bottom } = await lay(page, one.k, 400)
    await page.touchscreen.tap(x, y); await sleep(170); await page.touchscreen.tap(x, y); await sleep(900)
    assert((await state(page)).open, "tapped twice, a picture is enlarged and stays so")
    const box = await page.evaluate(() => document.querySelector(".project-lightbox img").getBoundingClientRect().bottom), beside = Math.min(640, Math.max(box + 25, bottom - 20))
    await page.touchscreen.tap(x, beside); await sleep(130); await page.touchscreen.tap(x, beside); await sleep(1100)
    const after = await state(page); assert(!after.shown && !after.held && after.article === "settled", `tapped twice beside it, the picture goes back, and nothing else happens (${JSON.stringify(after)})`); await close()
  }
  {
    const { page, close } = await open("chromium", [1280, 800], { touch: false }), card = await place(page, "serialdeminer"); await page.mouse.click(card.x, card.y); await sleep(200); await ready(page)
    const bar = await page.evaluate(() => { const b = document.querySelector(".project-card.is-project-preview").getClientRects()[0]; return { x: b.left + b.width / 2, y: b.top + 60 } }); await page.mouse.click(bar.x, bar.y)
    await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(900)
    const [one] = await pictures(page), { x, y } = await lay(page, one.k, 300); await page.mouse.click(x, y); await sleep(900); assert((await state(page)).open, "a mouse enlarges it, too")
    await page.evaluate(() => { const seen = window.__paper = [], paper = document.querySelector(".project-lightbox__backdrop"), start = performance.now(); const look = () => { const root = paper.parentElement; seen.push(root.hidden ? 0 : Number(getComputedStyle(paper).opacity)); if (performance.now() - start < 1600) requestAnimationFrame(look) }; requestAnimationFrame(look) })
    await page.mouse.click(12, 780); await sleep(110); await page.mouse.click(x, y); await sleep(1700)
    const seen = await page.evaluate(() => window.__paper), drop = Math.max(...seen.slice(1).map((now, k) => seen[k] - now)); assert(seen.some((o) => o < 0.95) && seen.at(-1) > 0.9, `the next picture is opened while the last one goes back (${seen.at(-1)})`)
    assert(drop < 0.3, `the paper over the page loses ${(drop * 100).toFixed(0)} % in one frame as the next picture is chosen`); await close()
  }
  pass("enlarge: a picture tapped twice is enlarged once, tapped twice beside it goes back and touches nothing, and the next one is chosen without a flash")
})

// ---------- desk ----------
// Six of the points hold with a mouse on a computer, too (Red, 「电脑上也改」).
// A card pressed twice in one place is chosen once, and it is that one that opens, though the page is on its way by then.
await part("twice", async () => {
  for (const [size, touch, gap] of [[PHONE, true, 140], [[390, 844], true, 260], [[1512, 850], false, 220]]) {
    const { page, close } = await open("chromium", size, touch ? {} : { touch, deviceScaleFactor: 1 }), name = `${touch ? "a finger" : "a mouse"} at ${size.join("x")}, ${gap} ms apart`
    await bring(page, "assethub", Math.round(size[1] * 0.6)); const { x, y } = await place(page, "assethub"), press = () => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    await press(); await sleep(gap); await press(); await sleep(400); await ready(page, 900)
    assert.equal(await page.evaluate(() => document.querySelector(".project-card.is-project-preview")?.getAttribute("href").split("/").filter(Boolean).at(-1) || "nothing"), "assethub", `${name}: pressed twice, another project opens, or none`); await close()
  }
  pass("twice: a card pressed twice opens, and no other one")
})

// The lower rule of a bar that goes is under that bar in every painted frame, however the page is scrolled meanwhile, and
// one that comes in has it at the end where it will lie. (Read as it is painted: after everybody else's frame, too.)
await part("rule", async () => {
  const watch = (page, ms) => page.evaluate((ms) => {
    const log = window.__log = [], start = performance.now(), { port1, port2 } = new MessageChannel(), after = () => port2.postMessage(0)
    const cut = (e) => Number(/inset\(\s*\S+\s+\S+\s+(-?[\d.]+)px/.exec(e.style.clipPath || "")?.[1] || 0)
    port1.onmessage = () => {
      const old = document.querySelector(".project-preview-exit-ghost"), slab = document.querySelector(".project-preview-exit-slab"), bar = document.querySelector(".project-card.is-project-preview:not(.project-preview-exit-ghost)"), seam = document.querySelector('.project-bar-seams [data-seam="bar-lower"]'), over = bar?.querySelector(":scope > .project-bar-over")
      const rule = seam && !seam.hidden ? seam.getBoundingClientRect() : null, low = (e) => e.getBoundingClientRect().bottom - cut(e)
      log.push({ t: performance.now() - start, y: scrollY, old: old ? Math.max(low(old), slab ? low(slab) : 0) : null, own: old ? low(old) : null, rule: rule && { top: rule.top, bottom: rule.bottom }, coming: Boolean(bar && rule && !old), rest: bar && !rule && over && getComputedStyle(over).display !== "none" ? over.getBoundingClientRect().top : null, end: bar ? low(bar) : null })
      if (performance.now() - start < ms) requestAnimationFrame(after)
    }
    requestAnimationFrame(after)
  }, ms)
  // An article read to its end, whose last rule has pushed the small bar up. The next card is tapped, and the page glides.
  for (const [size, from] of [[DUO, 5], [[951, 585], 4]]) {
    const { page, close } = await open("webkit", size, { deviceScaleFactor: 3 }), slugs = await page.evaluate(() => [...document.querySelectorAll("[data-project-card]")].map((c) => c.getAttribute("href").split("/").filter(Boolean).at(-1))), name = `${size.join("x")}, from ${slugs[from]} to ${slugs[6]}`
    await openArticle(page, slugs[from], 1500)
    await page.evaluate((n) => { const { top, height } = document.querySelectorAll("[data-project-card]")[n].getClientRects()[0]; scrollBy({ top: top + height / 2 - innerHeight / 2, behavior: "instant" }) }, 6); await sleep(1500)
    await watch(page, 1700); const { x, y } = await place(page, slugs[6]); await page.touchscreen.tap(x, y); await sleep(1900)
    const log = (await page.evaluate(() => window.__log)).filter((f) => f.old !== null && f.rule), first = log[0], off = log.map((f) => f.rule.bottom - f.own), worst = off.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0), moved = Math.max(...log.map((f) => f.y)) - Math.min(...log.map((f) => f.y))
    assert(log.length > 15 && moved > 20, `${name}: the old bar goes while the page glides (${log.length} frames, ${moved.toFixed(0)} px)`)
    assert(Math.abs(off[0]) < 0.7 && first.old - first.own < 0.7, `${name}: in the first frame the old bar's rule is ${off[0].toFixed(1)} px off its end, and its colour hangs ${(first.old - first.own).toFixed(1)} px out under it`)
    assert(Math.abs(worst) < 0.7, `${name}: the old bar's rule is up to ${worst.toFixed(1)} px off its end`); await close()
  }
  const { page, close } = await open("webkit", DUO, { deviceScaleFactor: 3 }), jumps = []
  for (const slug of ["curtain", "alt-controller-2025-a"]) {
    await bring(page, slug, 260); await watch(page, 3400); const { x, y } = await place(page, slug); await page.touchscreen.tap(x, y); await sleep(3600)
    const log = await page.evaluate(() => window.__log), last = log.filter((f) => f.coming).at(-1), rest = log.filter((f) => f.rest !== null).at(-1); jumps.push([slug, rest.rest - last.rule.top, rest.rest - last.end])
  }
  for (const [slug, rule, colour] of jumps) assert(Math.abs(rule) < 0.34 && Math.abs(colour) < 0.34, `${slug}: once it is in, the bar's rule jumps by ${rule.toFixed(2)} px and its colour's end by ${colour.toFixed(2)}`)
  await close(); pass("rule: a bar that goes or comes has its lower rule at its end in every frame")
})

await part("turn", async () => {
  // Turned with a project under the small header: the header stays small, and its logo and words in it.
  for (const [engine, from] of [["chromium", [390, 844]], ["webkit", [390, 844]], ["chromium", [700, 390]]]) {
    const { page, close } = await open(engine, from), { x, y } = await place(page, "serialdeminer"); await page.touchscreen.tap(x, y); await sleep(200); await ready(page); await sleep(900)
    await page.evaluate(() => {
      const log = window.__log = [], width = innerWidth, start = performance.now()
      let turned = false
      const look = () => {
        if (turned) { const low = document.querySelector("[data-site-header]").getBoundingClientRect().bottom, logo = document.querySelector(".brand").getBoundingClientRect(); log.push({ out: Math.max(...[...document.querySelectorAll(".nav-title"), document.querySelector(".brand")].map((e) => { const { top, bottom } = e.getBoundingClientRect(); return Math.max(-top, bottom - low) })), logo: logo.width }) }
        if (performance.now() - start < 1700) requestAnimationFrame(after)
      }
      // (As it has been painted: after everybody else's frame, too, and not before the page has heard of its new width.)
      const { port1, port2 } = new MessageChannel(), after = () => { turned = innerWidth !== width; port2.postMessage(0) }; port1.onmessage = look
      requestAnimationFrame(after)
    })
    await page.setViewportSize({ width: from[1], height: from[0] }); await sleep(1900)
    const log = await page.evaluate(() => window.__log), out = Math.max(...log.map((f) => f.out)), wide = Math.max(...log.map((f) => f.logo)), end = log.at(-1).logo
    assert(log.length > 20 && out < 4 && wide < end * 1.25, `${engine} ${from.join("x")}, turned: the logo or a word stands ${out.toFixed(0)} px outside the header, the logo is up to ${wide.toFixed(0)} px wide and then ${end.toFixed(0)}`); await close()
  }
  // The iPhone Duo's Safari has the page at its top for a moment as the phone is turned upright, and the scroll's clock stays
  // there for a third of a second after the page has been brought back. A small header does not go by it so long.
  {
    const { page, close } = await open("webkit", [594, 368]), { x, y } = await place(page, "serialdeminer"); await page.touchscreen.tap(x, Math.min(y, 330)); await sleep(200); await ready(page); await sleep(900)
    const seen = page.evaluate(() => new Promise((done) => {
      const wide = () => document.querySelector(".brand").getBoundingClientRect().width, before = wide(), width = innerWidth, out = []
      const step = (n = 0) => { if (innerWidth === width) { requestAnimationFrame(() => step()); return } if (n === 9) { done([before, ...out]); return } const { scrollY: at } = window; if (n > 1) { scrollTo({ top: 0, behavior: "instant" }); out.push(wide()); scrollTo({ top: at, behavior: "instant" }) } setTimeout(() => requestAnimationFrame(() => step(n + 1)), 24) }
      requestAnimationFrame(() => step())
    }))
    await page.setViewportSize({ width: 382, height: 580 }); const [before, ...wide] = await seen
    assert(wide.length > 5 && Math.max(...wide) < before + 6, `turned upright, a small header goes by the scroll's clock: the logo is ${Math.max(...wide).toFixed(0)} px wide where that stands at 0, and was ${before.toFixed(0)}`); await close()
  }
  // Nor does that Safari hear of a page that a script moves meanwhile, and has what is pinned where it was before. So the header
  // and the bar lie on the page so long, in the very place where they are pinned; the bar's own place is right under the header.
  // (On the Duo's outer screen the width changes twice in a turn, 0.36 s apart, and with the second time they are pinned again.)
  // Where the page belongs at its top at the new width the header is large at once, and small where a project opened at the
  // top lies further down at that width. And a phone that is folded turns nothing.
  const UPRIGHT = [382, 580], LYING = [594, 368]
  await Promise.all([["in an article", 1500, LYING, [298, 580], UPRIGHT], ["with a bar open", "curtain", LYING, [298, 580], UPRIGHT], ["while the page goes on", 1500, LYING, UPRIGHT], ["with a finger on it", 1500, LYING, UPRIGHT], ["and an article put away", 1500, LYING, UPRIGHT], ["to the page's top", "pitchfork", [820, 1106], [1180, 746]], ["at the page's top", "pitchfork", [1180, 746], [820, 1106]], ["by nobody, but folded", 1500, [669, 867], UPRIGHT]].map(async ([how, where, from, ...sizes]) => {
    const inside = where === 1500, { page, close } = await open("webkit", from, { path: inside ? "/serialdeminer/" : "/" }), name = `turned ${how}`, twice = sizes.length > 1, goes = how.endsWith("goes on"), finger = how.endsWith("finger on it"), away = how.endsWith("put away"), folded = how.endsWith("folded")
    if (inside) { await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(600); await to(page, where) }
    else { await (how.startsWith("at") ? to(page, 0) : bring(page, where, 120)); const { x, y } = await place(page, where); await page.touchscreen.tap(x, y); await sleep(200); await ready(page); await sleep(900) }
    const seen = page.evaluate((how) => new Promise((done) => {
      const width = innerWidth, log = [], header = document.querySelector("[data-site-header]"); let start = 0, pressed = 0, wide = 0
      const touch = { identifier: 1, target: document.body, clientX: 190, clientY: 400, pageX: 190, pageY: 400 }
      const press = (at) => { if (pressed >= at || performance.now() - start < at) return; pressed = at; for (const [type, touches] of [["touchstart", [touch]], ["touchend", []]]) document.body.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { touches, targetTouches: touches, changedTouches: [touch] })) }
      // (As it has been painted: not at a width that nobody has heard of yet.)
      const look = () => {
        if (wide !== width && wide === innerWidth) {
          start ||= performance.now(); const now = performance.now() - start, bar = document.querySelector(".project-card.is-project-preview:not(.project-preview-exit-ghost)"), lies = [header, bar].map((e) => e && getComputedStyle(e).position === "relative"), { scrollY: at } = window
          // (The small bar's own rule, with the clock at the top of the page.)
          let rule = null
          if (how === "in an article" && lies[1]) { scrollTo({ top: 0, behavior: "instant" }); rule = getComputedStyle(bar, "::after").translate; scrollTo({ top: at, behavior: "instant" }) }
          log.push({ now, wide, lies, rule, logo: document.querySelector(".brand").getBoundingClientRect().width, head: header.getClientRects()[0].bottom, bar: bar?.getClientRects()[0].top ?? null, left: [header, bar].map((e) => (e ? `${e.style.position}${e.style.top}${e.style.transition}${e.hasAttribute("data-lies") ? " data-lies" : ""}` : "")).join("") })
          // (Flicked before the turn: a third of a second later Safari tells where the page has got to.)
          if (how.endsWith("goes on") && !pressed && now > 200) { pressed = 1; scrollBy({ top: 300, behavior: "instant" }); dispatchEvent(new Event("resize")) }
          if (how.endsWith("finger on it")) { press(120); press(480) }
          if (how.endsWith("put away") && !pressed && now > 120) { pressed = 1; document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })) }
          if (now > 1500) { done(log); return }
        }
        requestAnimationFrame(after)
      }
      const { port1, port2 } = new MessageChannel(), after = () => { wide = innerWidth; port2.postMessage(0) }; port1.onmessage = look
      requestAnimationFrame(after)
    }), how)
    for (const [index, [width, height]] of sizes.entries()) { if (index) await sleep(360); await page.setViewportSize({ width, height }) }
    const log = await seen, ends = twice ? log.find(({ wide }) => wide === 382)?.now + 40 : goes ? 260 : away ? 170 : finger ? 540 : 700, after = log.filter(({ now }) => now > 60), last = log.at(-1)
    const turning = log.filter(({ now }) => now >= 60 && now < (twice ? ends - 60 : away ? 110 : goes ? 190 : 420)), later = log.filter(({ now }) => now >= ends)
    assert((turning.length > 2 || away) && later.length > 8, `${name}: ${turning.length} and ${later.length} frames`)
    if (folded) { const laid = log.find(({ lies }) => lies.some(Boolean)); assert(!laid, `${name}: after ${laid?.now.toFixed(0)} ms the header or the bar lies on the page, and nobody turns it`); await close(); return }
    const loose = turning.find(({ lies }) => !lies.every(Boolean)); assert(!loose, `${name}: after ${loose?.now.toFixed(0)} ms the ${loose?.lies[0] ? "bar" : "header"} is pinned, and not laid on the page${finger ? " (by the finger that holds the phone)" : ""}`)
    if (how.endsWith("top")) { const odd = after.find(({ logo }) => Math.abs(logo - last.logo) > 2); assert((how.startsWith("at") ? last.logo < 100 : last.logo > 100) && !odd, `${name}: after ${odd?.now.toFixed(0)} ms the logo is ${odd?.logo.toFixed(0)} px wide, and ${last.logo.toFixed(0)} in the end`); await close(); return }
    const off = after.filter(({ bar }) => bar !== null && !away).map(({ now, head, bar }) => [now, head - 84, bar - 84]).find(([, a, b]) => Math.abs(a) > 0.1 || Math.abs(b) > 0.1); assert(!off, `${name}: after ${off?.[0].toFixed(0)} ms the header's edge is ${off?.[1].toFixed(2)} px off its place, and the bar ${off?.[2].toFixed(2)}`)
    const bare = turning.find(({ rule }) => rule !== null && !/^(none|0px( 0px)?)$/.test(rule)); assert(!bare, `${name}: after ${bare?.now.toFixed(0)} ms the small bar has no rule of its own (${bare?.rule})`)
    const stuck = later.find(({ left }) => left); assert(!stuck, `${name}: after ${stuck?.now.toFixed(0)} ms the header or the bar still lies on the page (${stuck?.left})`)
    assert.equal(last.left, "", `${name}: what laid them there is taken off again`); await close()
  }))
  pass("turn: turned, the header keeps its logo and its words, and it and the bar their place")
})

await part("sides", async () => {
  // For that third of a second the Duo's page is 298 px wide, and 84 px to the right of where it is then: room for Safari's
  // buttons at both sides. The header and the bar are both as wide as the page. And it is at the last width that the page
  // still stands aside, when the small bar is measured anew: its name and its line are in the middle all the same.
  for (const slug of ["serialdeminer", "curtain"]) {
    const { page, close } = await open("webkit", [594, 368]), sides = () => page.evaluate(() => {
      const bar = document.querySelector(".project-card.is-project-preview"), at = (e) => { const { left, right } = e.getClientRects()[0]; return [left, right] }
      const seen = [...bar.querySelectorAll(".project-preview-logo, .project-preview-head > h2, .project-preview-meta-subtitle, .project-preview-meta-date")].filter((e) => e.getClientRects()[0]?.width > 1 && getComputedStyle(e).visibility !== "hidden" && !(e.matches("h2") && e.classList.contains("has-project-logo")))
      const line = seen.filter((e) => /meta/.test(e.className)).map((e) => { const all = document.createRange(); all.selectNodeContents(e); return at(all) }), name = seen.filter((e) => !/meta/.test(e.className)).map(at)
      const middle = (boxes) => (boxes.length ? (Math.min(...boxes.map(([l]) => l)) + Math.max(...boxes.map(([, r]) => r))) / 2 - document.documentElement.clientWidth / 2 : null)
      return { header: at(document.querySelector("[data-site-header]")), bar: at(bar), high: bar.getClientRects()[0].height, name: middle(name), line: middle(line) }
    })
    await bring(page, slug, 120); const { x, y } = await place(page, slug); await page.touchscreen.tap(x, y); await sleep(200); await ready(page); await sleep(900)
    await page.evaluate(() => scrollBy({ top: 420, behavior: "instant" })); await sleep(700)
    await page.setViewportSize({ width: 298, height: 580 }); await sleep(300); const thin = await sides()
    for (const k of [0, 1]) assert(Math.abs(thin.header[k] - thin.bar[k]) < 0.6, `${slug}, turned upright: the header's sides are at ${thin.header.map((v) => v.toFixed(0)).join(" and ")}, and the bar's at ${thin.bar.map((v) => v.toFixed(0)).join(" and ")}`)
    await page.evaluate(() => { const { style } = document.documentElement; style.position = "relative"; style.left = "84px"; addEventListener("resize", () => setTimeout(() => { style.position = style.left = "" }, 120), { once: true }) })
    await page.setViewportSize({ width: 382, height: 580 }); await sleep(1500); const { name, line, high, bar } = await sides()
    assert(high < 90 && Math.abs(bar[0]) < 0.6 && line !== null, `${slug}: a small bar, and the page back in its place (${high.toFixed(0)} px high, from ${bar[0].toFixed(0)})`)
    assert(Math.abs(line) < 1.5 && (name === null || Math.abs(name) < 1.5), `${slug}, turned upright: in the small bar the name is ${name?.toFixed(0) ?? "-"} px off the middle, and the line under it ${line.toFixed(0)}`); await close()
  }
  pass("sides: turned upright, the header and the bar end at the same places, and the small bar's name is in the middle")
})

// With a mouse: a card chosen, and the open bar's article.
const click = async (page, slug) => { const { x, y } = await page.evaluate(`(() => { const { left, width, top } = (${CARD})("${slug}").querySelector(".project-media").getClientRects()[0]; return { x: left + width / 2, y: Math.min(innerHeight - 24, Math.max(110, top + 60)) } })()`); await page.mouse.click(x, y) }
const article = async (page) => { const { x, y } = await page.evaluate(() => { const { left, width, top } = document.querySelector(".project-card.is-project-preview").getClientRects()[0]; return { x: left + width / 2, y: top + 60 } }); await page.mouse.click(x, y); await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(700) }
await part("desk", async () => {
  // Another card, at an article's end and with only the bar open: up on one line to the middle of the window
  // (Red, 15 September 2026: 「滚动到这一个卡片内容居中之后，再展开」), and the one that closes comes home as dots.
  // (Or one that stands before the open article: that is not drawn up, and the page has no way back to go. In a window so
  // high that the card, the bar and some of its article are seen at once.)
  for (const [size, from, slug, how] of [[[1512, 850], "serialdeminer", "analog-game", "at the end of an article"], [[834, 1112], "serialdeminer", "pitchfork", "at the end of an article"], [[834, 1112], "serialdeminer", "pitchfork", "with only the bar open"], [[1512, 1250], "assethub", "analog-game", "above an open article"], [[1512, 850], "serialdeminer", "analog-game", "at the end of an article that goes back already"], [[1512, 850], "serialdeminer", "myfridge", "at the end of an article it has jumped to"]]) for (let again = 3; again; again -= 1) {
    const { page, errors, close } = await open("chromium", size, { touch: false, deviceScaleFactor: 1 }), name = `a mouse at ${size.join("x")}, ${how}`
    await bring(page, from, 300); await click(page, from); await sleep(200); await ready(page, 500)
    if (how !== "with only the bar open") await article(page)
    // (An article goes on growing after it has landed, as its last pieces come. Places remembered since then are wrong by that.)
    if (how.endsWith("jumped to")) { await page.evaluate(() => { const more = document.createElement("div"); more.style.height = "1500px"; document.querySelector(".project-article").append(more) }); await sleep(500) }
    if (how.startsWith("at the end") && !how.endsWith("jumped to")) for (let i = 0; i < 12; i += 1) { await page.evaluate(() => scrollBy({ top: 700, behavior: "instant" })); await sleep(90) }
    await page.evaluate(`{ const card = (${CARD})("${slug}"); scrollBy({ top: card.querySelector(".project-media").getClientRects()[0].top - innerHeight * ${how.startsWith("above") ? 0.14 : 0.62}, behavior: "instant" }) }`); await sleep(1200)
    await page.evaluate(`{
      const find = ${CARD}, chosen = find("${slug}"), closed = find("${from}"), log = window.__log = { turn: 0, top: 1e9, low: -1e9, fell: 0, rose: 0, coloured: 0, frames: 0 }
      const look = () => {
        const card = chosen.querySelector(".project-media").getClientRects()[0], home = closed.querySelector(".project-media").getClientRects()[0], picture = closed.querySelector(".project-media > img")
        if (!chosen.classList.contains("is-project-preview")) { const { top, height } = chosen.getClientRects()[0]; log.mid = top + height / 2; log.top = Math.min(log.top, card.top); log.low = Math.max(log.low, card.top); log.fell = Math.max(log.fell, card.top - log.top); log.rose = Math.max(log.rose, log.low - card.top); log.turn = Math.min(log.fell, log.rose) }
        if (!closed.classList.contains("is-project-preview") && home?.bottom > 86 && home.top < innerHeight && home.right > 0 && home.left < innerWidth) { log.frames += 1; const style = getComputedStyle(picture); if (style.visibility !== "hidden" && Number(style.opacity) > 0.01) log.coloured += 1 }
        if (!chosen.matches('.is-project-preview[data-project-preview-ready="true"]')) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    }`)
    await page.evaluate(`{ const chosen = (${CARD})("${slug}"); addEventListener("pointerdown", ({ target, clientY }) => { const { top, bottom } = chosen.getClientRects()[0]; window.__press = { hit: chosen.contains(target), over: clientY > top && clientY < bottom } }, { capture: true, once: true }) }`)
    if (how.endsWith("already")) { await page.keyboard.press("Escape"); await sleep(140) }
    await click(page, slug)
    // (On a busy machine a card that goes up may have gone from under the mouse before that is down: pressed again then.)
    const { hit, over } = await page.evaluate(() => window.__press)
    if (!over && again > 1 && how.endsWith("already")) { await close(); continue }
    assert(hit, `${name}: ${slug} is pressed ${over ? "and does not hear it" : "beside"}`); again = 1
    await page.waitForFunction(`(${CARD})("${slug}").matches('.is-project-preview[data-project-preview-ready="true"]')`, null, { timeout: 20000 })
      .catch(async () => { throw new Error(`${name}: ${slug} does not open (${await page.evaluate(() => `open: ${[...document.querySelectorAll(".project-card.is-project-preview")].map((c) => c.getAttribute("href")).join(", ") || "nothing"}, article ${document.querySelector(".project-detail-drawer")?.dataset.drawerState || "none"}, ${JSON.stringify({ ...document.documentElement.dataset }).slice(0, 400)}`)}; errors: ${errors.join(" | ") || "none"})`) }); await sleep(300)
    const { turn, coloured, frames, off } = await page.evaluate(() => { const header = document.querySelector("[data-site-header]").getClientRects()[0].bottom; return { ...window.__log, off: window.__log.mid - (header + (innerHeight - header) / 2) } })
    assert(turn <= 1.5, `${name}: the chosen card turns round and goes back by ${turn.toFixed(0)} px`)
    assert(Math.abs(off) < 3, `${name}: the card is ${off.toFixed(0)} px off the middle of the window as it opens`)
    assert((frames > 3 || how.startsWith("above")) && coloured === 0, `${name}: the project that closes comes home in its colours in ${coloured} of ${frames} frames`)
    await close()
  }
  // Called off while the article goes back: nothing goes on moving, and the page does not say that it does.
  const off = await open("chromium", [1512, 850], { touch: false, deviceScaleFactor: 1 })
  await bring(off.page, "serialdeminer", 300); await click(off.page, "serialdeminer"); await sleep(200); await ready(off.page, 500); await article(off.page)
  // (The sheet itself takes a click as it goes, and does nothing with it: let through, that was one beside the bar, and closed it as well.)
  const { x: over, y: bar, sheet } = await off.page.evaluate(() => { const { left, width, top, bottom } = document.querySelector(".project-card.is-project-preview").getClientRects()[0]; return { x: left + width / 2, y: top + 60, sheet: bottom + 70 } })
  assert(sheet < 700, `the sheet is seen under the bar (from ${sheet - 70} px)`)
  await off.page.mouse.click(over, bar); await sleep(130); await off.page.mouse.click(over, sheet); await sleep(1500)
  assert.equal(await off.page.evaluate(() => `${document.querySelectorAll(".project-detail-drawer").length}, ${document.querySelectorAll(".project-card.is-project-preview").length}`), "0, 1", "a mouse: a click on the sheet as it goes back does something (articles, bars open)"); await article(off.page)
  for (let i = 0; i < 12; i += 1) { await off.page.evaluate(() => scrollBy({ top: 700, behavior: "instant" })); await sleep(90) }
  await off.page.evaluate(`{ const card = (${CARD})("analog-game"); scrollBy({ top: card.querySelector(".project-media").getClientRects()[0].top - innerHeight * 0.62, behavior: "instant" }) }`); await sleep(900)
  await click(off.page, "analog-game"); await sleep(260); await off.page.keyboard.press("Escape"); await sleep(1600)
  assert.equal(await off.page.evaluate(() => `${document.documentElement.dataset.headerMotion}, ${document.querySelectorAll(".project-detail-drawer, .project-card.is-project-preview").length} open`), "settled, 0 open", "a mouse: a choice called off while the article goes back leaves the header 'moving', or a project open"); await off.close()
  pass("desk: with a mouse a chosen card goes one way to the middle, and the closed one is dots")
})

await part("desk-article", async () => {
  // An article ends with as much room as lies between two of its sections, and its facts break well.
  for (const [size, slug] of [[[1512, 850], "myfridge"], [[834, 1112], "serialdeminer"], [[834, 1112], "myfridge"]]) {
    const { page, close } = await open("chromium", size, { touch: false, path: `/${slug}/`, deviceScaleFactor: 1 })
    await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(1500)
    const { end, space, facts } = await page.evaluate(() => {
      const drawer = document.querySelector(".project-detail-drawer"), range = document.createRange(), last = Math.max(...[...drawer.querySelectorAll("img, video, iframe, p, figcaption, canvas, h2, .pm-stage")].map((e) => e.getClientRects()[0]).filter((r) => r?.height > 2).map((r) => r.bottom))
      const lines = (e) => { const out = []; let top = null; const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (walk.nextNode()) for (const { 0: word, index } of walk.currentNode.nodeValue.matchAll(/\S+/g)) { range.setStart(walk.currentNode, index); range.setEnd(walk.currentNode, index + word.length); const box = range.getClientRects()[0]; if (!box) continue; if (top === null || box.top - top > 4) out.push([word]); else out.at(-1).push(word); top = box.top } return out }
      return { end: drawer.getClientRects()[0].bottom - last, space: parseFloat(getComputedStyle(drawer.querySelector(".pa-section + .pa-section")).marginTop), facts: [...drawer.querySelectorAll(".pa-facts dd")].map(lines) }
    })
    assert(Math.abs(end - space) < 4, `a mouse at ${size.join("x")}, ${slug}: the article ends in ${end.toFixed(0)} px of empty sheet, between two sections there are ${space}`)
    const bad = facts.filter((l) => l.length > 1 && l.at(-1).length === 1 && l.at(-2).length > 1 && !l.at(-2).at(-1).endsWith(",")); assert.equal(bad.length, 0, `a mouse at ${size.join("x")}, ${slug}: a fact ends on a word alone (${bad.map((l) => l.map((w) => w.join(" ")).join(" / ")).join("; ")})`)
    await close()
  }
  // On a slow line the pictures come in the order they are read, and one that comes while it is looked at is printed.
  const slow = await open("chromium", [1512, 850], { touch: false, deviceScaleFactor: 1, before: () => { window.__slips = 0; new MutationObserver((records) => { for (const { addedNodes } of records) for (const node of addedNodes) if (node.className === "pa-slip") window.__slips += 1 }).observe(document, { subtree: true, childList: true }) } }), asked = []
  slow.page.on("request", (request) => { if (/serial-deminer\//.test(request.url())) asked.push(request.url().split("/").pop().split(".")[0]) })
  await slow.page.route(/serial-deminer\//, async (route) => { await sleep(900); await route.continue().catch(() => {}) })
  await click(slow.page, "serialdeminer"); await sleep(200); await ready(slow.page, 100); await article(slow.page); await slow.page.evaluate(() => document.querySelector(".pa-media--rows").scrollIntoView({ block: "center", behavior: "instant" })); await sleep(5200)
  const order = await slow.page.evaluate(() => [...document.querySelectorAll(".project-article .pa-figure > img")].map((img) => ({ name: (img.currentSrc || img.src).split("/").pop().split(".")[0], there: img.complete && img.naturalWidth > 0 }))), at = order.map(({ name }) => asked.indexOf(name))
  assert(order.length >= 8 && order.every(({ there }) => there), `a mouse: all pictures of an open article are there (${order.filter(({ there }) => there).length} of ${order.length})`)
  assert.equal(at.filter((n, i) => at.slice(0, i).some((before) => before > n + 3)).length, 0, `a mouse: pictures are fetched in the order they are read (${asked.join(", ")})`)
  assert(await slow.page.evaluate(() => window.__slips) >= 2 && await slow.page.locator(".pa-slip").count() === 0, "a mouse: a picture that comes while it is looked at is printed on its ground, and nothing is left over it")
  // And while that article goes back, the cards that come up in its place can be chosen.
  await slow.page.evaluate(`{ const card = (${CARD})("analog-game"); scrollBy({ top: card.querySelector(".project-media").getClientRects()[0].top - innerHeight * 0.62, behavior: "instant" }) }`); await sleep(700); await slow.page.keyboard.press("Escape")
  const heard = await slow.page.evaluate(`(async () => { const card = (${CARD})("analog-game"), slot = document.querySelector(".project-detail-drawer"), seen = []; for (;;) { await new Promise(requestAnimationFrame); if (!slot.isConnected || slot.dataset.drawerState !== "closing") return seen; const { left, width, top } = card.querySelector(".project-media").getClientRects()[0]; if (top + 40 < slot.getClientRects()[0].bottom) seen.push(document.elementFromPoint(left + width / 2, top + 40)?.closest("[data-project-card]") === card) } })()`)
  assert(heard.length > 3 && heard.every(Boolean), `a mouse: a card that comes up in the place of an article that goes back is not heard in ${heard.filter((yes) => !yes).length} of ${heard.length} frames`); await slow.close()
  pass("desk-article: with a mouse an article ends in time, its facts break well, its pictures come in order, and what comes up as it goes can be chosen")
})

// ---------- type ----------
await part("type", async () => {
  for (const size of [DUO, PIXEL]) {
    const { page, close } = await open("chromium", size, { deviceScaleFactor: 3 })
    const captions = await page.evaluate(() => { const range = document.createRange(); return [...document.querySelectorAll(".project-row .project-card")].map((card) => {
      const [title, date] = [".project-title", ".project-date"].map((name) => card.querySelector(name)), rects = (e) => { range.selectNodeContents(e); return [...range.getClientRects()].filter(({ width }) => width > 1) }, words = rects(title), day = rects(date), copy = title.cloneNode(true)
      copy.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;max-width:none"; title.after(copy); const needs = copy.getBoundingClientRect().width; copy.remove()
      return { name: title.textContent, lines: new Set(words.map(({ top }) => Math.round(top))).size, fits: needs + 14 + day[0].width < title.parentElement.getClientRects()[0].width - 0.5, dates: new Set(day.map(({ top }) => Math.round(top))).size, off: Math.abs(words[0].bottom - day[0].bottom) }
    }) })
    for (const { name, lines, fits, dates, off } of captions) { assert(lines === 1 || !fits, `${size.join("x")}: “${name}” stands in two lines with room beside it`); assert.equal(dates, 1, `${size.join("x")}: the date of “${name}” is broken`); assert(off < 0.15, `${size.join("x")}: “${name}” stands on one line with its date (${off.toFixed(2)} px off)`) }
    await openBar(page, "serialdeminer"); await page.evaluate(() => scrollBy({ top: 330, behavior: "instant" })); await sleep(1300)
    const at = await page.evaluate(() => { const card = document.querySelector(".project-card.is-project-preview"), line = card.querySelector(".project-preview-meta-subtitle"), box = line.getBoundingClientRect(), bar = card.getClientRects()[0]; return { size: (parseFloat(getComputedStyle(line).fontSize) * box.width) / line.offsetWidth, header: document.querySelector(".header-rule").getBoundingClientRect().bottom, bar: bar.bottom, high: bar.height } })
    assert(at.high < 90, `the bar is small (${at.high.toFixed(0)} px)`); assert(at.size >= 11.9, `${size.join("x")}: the small bar's line is ${at.size.toFixed(1)} px`)
    const png = PNG.sync.read(await page.screenshot()), dpr = png.width / size[0], ink = (y) => { let low = [255, 255, 255]; for (let row = Math.round((y - 2) * dpr); row <= Math.round((y + 1) * dpr); row += 1) { const i = (row * png.width + Math.round(6 * dpr)) * 4, tone = [...png.data.subarray(i, i + 3)]; if (tone[0] + tone[1] + tone[2] < low[0] + low[1] + low[2]) low = tone } return low }
    const [header, bar] = [ink(at.header), ink(at.bar)]; assert(header.every((tone, i) => Math.abs(tone - bar[i]) < 6), `${size.join("x")}: the header's rule is ${header}, the bar's ${bar}`)
    pass(`type ${size.join("x")}: ${captions.filter(({ lines }) => lines > 1).length} of ${captions.length} captions need two lines, the small bar's line is ${at.size.toFixed(1)} px, both rules are ${bar}`); await close()
  }
})

for (const browser of Object.values(browsers)) await browser.close()
if (failed) { console.error(`${failed} parts have failed`); process.exit(1) }

// What is enlarged goes on to the right edge of the iPhone Duo's outer screen (Red, 30 December
// 2026: 「我在放大booklet和一众mock up的时候，我也希望能够bleed out」; src/side-room.js,
// side-strip.js). Safari shows behind its buttons there whatever the page paints past its right
// edge. (Whether it does is only seen on the phone or in its simulator; that nothing pinned keeps it
// from it is `audit:touch --only=column`.) Checked here, for each of them:
//
//   cut     nothing ends at the page's edge: at rest, half way in, enlarged, moved to its sides,
//           in the frames of a pinch, and on the way back;
//   place   what is on the page stands where it would without the column, to the pixel;
//   only    on every other screen nothing reaches past the page.
//
//   book    the live book: enlarged, a page half way over, taken apart
//   hang    the banners and the badges      scene   the bus shelter
//   fold    the poster, as the scroll goes in to it; it goes down to the foot of the screen, too
//   map     a page of the page map beside the next one
//   picture a picture of an article, opened: its ground covers the column as well
//   opening the header's rule, while the front page sets itself
//
//   node scripts/audit-side-bleed.mjs [origin] [--only=book,hang,scene,fold,map,picture,opening,others] [--shots=folder]
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { mkdirSync, writeFileSync } from "node:fs"

const require = createRequire(import.meta.url)
const dependency = (name) => { try { return require(name) } catch { return require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules", name)) } }
const { webkit } = dependency("playwright"), { PNG } = dependency("pngjs")
const args = process.argv.slice(2), flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const origin = (args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173").replace(/\/$/, ""), only = flag("only")?.split(","), shots = flag("shots")
const wanted = (name) => !only || only.includes(name), sleep = (ms) => new Promise((done) => setTimeout(done, ms)), pass = (text) => console.log(`PASS ${text}`)
const PAGE = 382, SEEN = 466, HIGH = 580, DOTS = 2
if (shots) mkdirSync(shots, { recursive: true })

const browser = await webkit.launch()
// column: false, the same page on a phone that is no wider than it. high: the screen's height.
// fold: it opens on the unfolded screen, and the phone will be folded.
// mouse: a computer. still: the reader wants no motion.
async function open(path, { column = true, size = [PAGE, HIGH], high = size[1] + 98, fold = false, mouse = false, still = false } = {}) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, screen: { width: column ? SEEN : size[0], height: high }, deviceScaleFactor: DOTS, hasTouch: !mouse, isMobile: !mouse, reducedMotion: still ? "reduce" : "no-preference" })
  const page = await context.newPage(), errors = []; page.on("pageerror", (error) => errors.push(error.message))
  // (With another viewport the screen takes its size here. The phone's window is as wide as its screen.)
  // And folded, the page has its new width at once, and the window says so 0.7 s later.
  if (fold) await page.addInitScript((seen) => {
    Object.defineProperty(window, "outerWidth", { configurable: true, get: () => { const wide = document.documentElement.clientWidth; return wide < 500 ? seen : wide } })
    let told = 0; window.addEventListener("resize", (event) => { if (!event.isTrusted) return; event.stopImmediatePropagation(); clearTimeout(told); told = setTimeout(() => window.dispatchEvent(new Event("resize")), 700) }, true)
  }, SEEN)
  await page.goto(`${origin}/${path}`, { waitUntil: "load" })
  await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 })
  assert.equal(await page.evaluate(() => document.documentElement.hasAttribute("data-side-strip")), column, "the column is there, and only there")
  return { page, errors, close: () => context.close() }
}
// The window and the column beside it, as they are seen now.
async function seen(page, name, wide = SEEN) {
  const [y, low] = await page.evaluate(() => [scrollY, document.querySelector(".site-header").getBoundingClientRect().bottom]), picture = PNG.sync.read(await page.screenshot({ fullPage: true, clip: { x: 0, y, width: wide, height: HIGH } }))
  if (shots) writeFileSync(join(shots, `${name}.png`), PNG.sync.write(picture))
  return Object.assign(picture, { low: Math.ceil(low * DOTS) + 1 })
}
// How many rows have an edge just there where the page ends, and none beside it. (An edge in the
// artwork may run there for a while, but not down the whole window.)
function cut({ data, width, height }) {
  const at = (x, y) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2]] }, far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
  const x = Math.round(PAGE * width / SEEN); let rows = 0
  for (let y = 0; y < height; y++) if (far(at(x - 1, y), at(x + 1, y)) > 10 && far(at(x - 4, y), at(x - 1, y)) < 6 && far(at(x + 1, y), at(x + 4, y)) < 6) rows++
  return rows / height
}
const whole = async (page, name, most = 0.06) => { const share = cut(await seen(page, name)); assert(share <= most, `${name}: ${Math.round(share * 100)} % of the rows are cut off at the page's edge`); return share }
// The same state with and without the column: the page itself is the same picture, no point of it a
// pixel of the screen from its place: what it is lies between what its neighbours are. (A wider canvas
// has another number of pixels in all, and an edge falls between two of them a little otherwise. Under
// the header: that is of frosted glass where nothing goes on beside it.)
function samePage(a, b, name) {
  let off = 0, all = 0; const edge = (PAGE - 9) * DOTS, NEAR = 5
  for (let y = Math.max(a.low, b.low) + 1; y < a.height - 1; y++) for (let x = 1; x < edge; x++) {
    all++
    for (let k = 0; k < 3; k++) {
      const is = a.data[(y * a.width + x) * 4 + k], there = b.data[(y * b.width + x) * 4 + k]; if (Math.abs(is - there) <= NEAR) continue
      let low = 255, high = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const at = b.data[((y + v) * b.width + x + u) * 4 + k]; if (at < low) low = at; if (at > high) high = at }
      if (is < low - NEAR || is > high + NEAR) { off++; break }
    }
  }
  assert(off <= all * 0.001, `${name}: ${off} points of the page are not where they are without the column`)
}
const reaches = async (page, selector, name) => { const right = await page.evaluate((selector) => Math.max(...[...document.querySelectorAll(selector)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect().right)), selector); assert(right >= SEEN - 0.5, `${name}: ends at ${right.toFixed(1)}, not at the screen's edge`) }
const bring = (page, selector, low = 0) => page.evaluate(async ([selector, low]) => { for (let i = 0; i < 40; i++) { const e = document.querySelector(selector); if (e) { const r = e.getBoundingClientRect(); scrollBy({ top: r.top - Math.max(100, (innerHeight - r.height) / 2) + low, behavior: "instant" }); if (i > 6) return } await new Promise((done) => setTimeout(done, 90)) } }, [selector, low])
// Two fingers on the thing, as the page hears of them; each frame of it is looked at.
const pinch = (page, selector, by, canvas) => page.evaluate(async ([selector, by, canvas, seen]) => {
  const el = document.querySelector(selector), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = Math.min(innerHeight - 60, Math.max(140, r.top + r.height / 2)), frame = () => new Promise((done) => requestAnimationFrame(done)), short = []
  // (Enlarged, a thing is drawn on another canvas than at rest: the one that is seen counts.)
  const reach = () => Math.max(...[...document.querySelectorAll(canvas)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect().right))
  const say = (type, id, at) => (document.elementFromPoint(at, y) || el).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", bubbles: true, cancelable: true, clientX: at, clientY: y, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1 }))
  const wide = by > 1 ? 60 : 160, n = 24; for (const k of [0, 1]) say("pointerdown", 41 + k, x + (k - 0.5) * wide)
  for (let i = 1; i <= n; i++) { await frame(); for (const k of [0, 1]) say("pointermove", 41 + k, x + (k - 0.5) * wide * by ** (i / n)); const right = reach(); if (right < seen - 0.5) short.push(Math.round(right)) }
  await frame(); for (const k of [0, 1]) say("pointerup", 41 + k, x + (k - 0.5) * wide * by)
  for (let i = 0; i < 30; i++) { await frame(); const right = reach(); if (right < seen - 0.5) short.push(Math.round(right)) }
  return short
}, [selector, by, canvas, SEEN])

if (wanted("book")) {
  const ready = (page) => page.waitForFunction(() => document.querySelector("[data-print-mockup]")?.printMockup?.test.lifted(), null, { timeout: 60000 })
  const apart = async (page, look, places) => { for (const x of places) { await page.evaluate((x) => { document.querySelector("[data-print-mockup]").printMockup.test.loose(x) }, x); await sleep(260); await look(`book taken apart, ${x}`) } }
  const states = async (page, look) => {
    await bring(page, ".pm-stage"); await ready(page); await sleep(700)
    const zoom = (z) => page.evaluate((z) => { document.querySelector("[data-print-mockup]").printMockup.test.zoom(z) }, z)
    await look("book at rest")
    for (const [name, z] of [["a little", { s: 1.08 }], ["half way", { s: 1.6 }], ["enlarged", { s: 2.4 }], ["at its left", { s: 2.4, x: 1.4 }], ["at its right", { s: 2.4, x: -1.4 }], ["as large as it gets", { s: 3, x: 0.5, y: 0.4 }]]) { await zoom(z); await sleep(260); await look(`book ${name}`) }
    await page.evaluate(() => { document.querySelector("[data-print-mockup]").printMockup.test.pose({ direction: 1, theta: 1.1 }) }); await sleep(120); await look("book enlarged, a page half way over")
    await page.evaluate(() => { const { test } = document.querySelector("[data-print-mockup]").printMockup; test.clear(); test.zoom({ s: 1 }) }); await sleep(300); await look("book at rest again")
    await apart(page, look, [0.25, 0.5, 0.75])
  }
  const pictures = new Map(), { page, errors, close } = await open("pitchfork")
  await states(page, async (name) => { await reaches(page, ".pm-canvas", name); await whole(page, name); pictures.set(name, await seen(page, name)) })
  await page.evaluate(() => { document.querySelector("[data-print-mockup]").printMockup.test.loose(0) }); await sleep(300)
  const large = () => page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.test.zoom().s)
  assert.deepEqual(await pinch(page, ".pm-hit", 2.2, ".pm-canvas"), [], "book: in every frame of a pinch it reaches the screen's edge"); assert(await large() > 1.9, `the pinch has enlarged the book (${await large()})`)
  assert.deepEqual(await pinch(page, ".pm-hit", 0.3, ".pm-canvas"), [], "book: and in every frame on the way back"); await sleep(600); assert(await large() < 1.02, `and made it small again (${await large()})`)
  assert.deepEqual(errors, [], "no errors"); await close()
  const plain = await open("pitchfork", { column: false })
  // (Loose, or with a page in the air, it is on its way: no two pictures of that are the same.)
  await states(plain.page, async (name) => { if (!/apart|a page half way/.test(name)) samePage(pictures.get(name), await seen(plain.page, `${name}, without`, PAGE), name) }); await plain.close()
  // As it is taken apart and bound on trial (src/trials/sheets.js; the public site does not know the word): in a
  // narrow window it is laid open first, two pages wide.
  const trial = await open("pitchfork?closes=fold"); await bring(trial.page, ".pm-stage"); await ready(trial.page); await sleep(700)
  await apart(trial.page, async (name) => { await reaches(trial.page, ".pm-canvas", `${name}, on trial`); await whole(trial.page, `${name}, on trial`) }, [0.08, 0.16, 0.25, 0.35, 0.5, 0.65, 0.75, 0.85, 0.93])
  assert.deepEqual(trial.errors, [], "no errors"); await trial.close()
  pass("book: at rest, enlarged, with a page in the air and taken apart it goes on to the screen's edge, and stands where it stood")
}
if (wanted("hang")) {
  const { page, errors, close } = await open("hohhot")
  for (const [n, name] of [[0, "banners"], [1, "badge on a cord"], [2, "badge on a lanyard"]]) {
    await page.waitForFunction((n) => { const stage = document.querySelectorAll(".case-hang-stage")[n]; if (stage) stage.id = `hang${n}`; return Boolean(stage) }, n, { timeout: 60000 }); await bring(page, `#hang${n}`)
    await page.waitForFunction((n) => document.querySelector(`#hang${n} .ph-stage`)?.dataset.ready === "true", n, { timeout: 60000 }); await sleep(1500); await bring(page, `#hang${n}`)
    await whole(page, `${name} at rest`); assert.deepEqual(await pinch(page, `#hang${n} .ph-hit`, 2.3, ".ph-canvas"), [], `${name}: in every frame of a pinch it reaches the screen's edge`)
    await sleep(300); await reaches(page, ".ph-canvas", `${name} enlarged`); await whole(page, `${name} enlarged`)
    await page.keyboard.press("Escape"); await sleep(900); await whole(page, `${name} at rest again`)
  }
  assert.deepEqual(errors, [], "no errors"); await close(); pass("hang: banners and badges go on to the screen's edge")
}
if (wanted("scene")) {
  const { page, errors, close } = await open("off-screen")
  await bring(page, ".pa-scene-stage"); await page.waitForFunction(() => document.querySelector("[data-print-scene]")?.printScene?.test.ready(), null, { timeout: 60000 }); await sleep(900); await bring(page, ".pa-scene-stage")
  for (const [name, look] of [["as it opens", [0, 0]], ["nearer", [0, 0, 1]], ["from the left", [-40, 0]], ["from the right", [40, 0]]]) { await page.evaluate((look) => { document.querySelector("[data-print-scene]").printScene.test.look(...look) }, look); await sleep(1100); await reaches(page, ".ps-canvas", `scene ${name}`); await whole(page, `scene ${name}`) }
  assert.deepEqual(errors, [], "no errors"); await close(); pass("scene: the picture goes on to the screen's edge from wherever one looks")
}
if (wanted("fold")) {
  const states = async (page, look) => {
    await bring(page, ".pf-stage"); await page.waitForFunction(() => document.querySelector(".pf")?.dataset.state === "live", null, { timeout: 60000 }); await sleep(500)
    for (const p of [0, 0.03, 0.05, 0.068, 0.09, 0.12, 0.2, 0.3, 0.45, 0.6]) { await page.evaluate((p) => { document.querySelector(".pf").printFold.test.pose(p) }, p); await sleep(140); await look(`fold at ${p}`) }
  }
  // (As high as the window: otherwise the poster has more room there, and comes nearer in it.)
  const pictures = new Map(), { page, errors, close } = await open("off-screen", { high: HIGH })
  await states(page, async (name) => { await reaches(page, ".pf-canvas", name); await whole(page, name); pictures.set(name, await seen(page, name)) })
  assert.deepEqual(errors, [], "no errors"); await close()
  const tall = await open("off-screen"); await bring(tall.page, ".pf-stage"); await tall.page.waitForFunction(() => document.querySelector(".pf")?.dataset.state === "live", null, { timeout: 60000 })
  const foot = await tall.page.evaluate(() => { const { top, bottom } = document.querySelector(".pf-canvas").getBoundingClientRect(), pinned = parseFloat(getComputedStyle(document.querySelector(".pf-stage")).top); return bottom - top + pinned })
  assert(foot >= HIGH + 98 - 1, `fold: pinned, it goes down to the foot of the screen, not to ${foot.toFixed(1)}`); await tall.close()
  const plain = await open("off-screen", { column: false }); await states(plain.page, async (name) => samePage(pictures.get(name), await seen(plain.page, `${name}, without`, PAGE), name)); await plain.close()
  pass("fold: the poster goes on to the screen's edge as the scroll goes in to it, and stands where it stood")
}
if (wanted("map")) {
  const { page, errors, close } = await open("pitchfork")
  await bring(page, "page-map .page-map-stage"); await sleep(500)
  await page.evaluate(() => { document.querySelectorAll("page-map .page-map-key")[4].click() }); await page.waitForFunction(() => document.querySelector(".page-map-film"), null, { timeout: 20000 }); await sleep(600)
  const middle = await page.evaluate(() => { const r = [...document.querySelectorAll(".page-map-unit")].map((e) => e.getBoundingClientRect()).find((r) => r.left < 191 && r.right > 191); return [(r.left + r.right) / 2, r.right] })
  assert(Math.abs(middle[0] - PAGE / 2) < 0.6, `map: a page comes to rest in the middle of the page, not at ${middle[0]}`)
  const next = await page.evaluate((right) => Math.min(...[...document.querySelectorAll(".page-map-unit")].map((e) => e.getBoundingClientRect().left).filter((left) => left > right)), middle[1])
  assert(next >= SEEN - 0.5, `map: the next page waits outside the screen, not at ${next}`); await reaches(page, ".page-map-film", "map"); await whole(page, "map at rest")
  for (const by of [60, 140, 240]) { await page.evaluate((by) => { const film = document.querySelector(".page-map-film"); film.classList.add("is-carried"); film.scrollLeft += by }, by); await sleep(200); await whole(page, `map, ${by} px on`) }
  assert.deepEqual(errors, [], "no errors"); await close(); pass("map: a page beside the next one goes on to the screen's edge, and rests in the middle of the page")
}
if (wanted("picture")) {
  // Under the opened picture everything lies where it lay. (Not only here: the header and the bar
  // were gone in one frame on every device, the body having become a scroller of its own.)
  const lie = (page) => page.evaluate(() => [scrollY, ...[".site-header", ".project-card.is-project-preview", ".side-strip--head > b", ".side-strip--bar > b"].map((name) => { const at = document.querySelector(name)?.getBoundingClientRect(); return at ? [Math.round(at.top), Math.round(at.bottom)] : null })])
  for (const column of [true, false]) {
    const { page, errors, close } = await open("myfridge", { column }), where = column ? "beside the page" : "on a phone without the column"
    await page.evaluate(() => { const picture = [...document.querySelectorAll(".project-detail-drawer img")].filter((image) => image.dataset.lightboxDisabled !== "true" && !image.closest("a, button, .page-map-sheet") && image.getBoundingClientRect().width > 60)[3]; picture.id = "to-open"; picture.scrollIntoView({ block: "center", behavior: "instant" }) }); await sleep(900)
    const before = await lie(page); assert(before[2]?.[1] > 84, `picture, ${where}: the bar is there (${JSON.stringify(before)})`)
    await page.evaluate(() => { document.querySelector("#to-open").click() })
    for (const [wait, name] of [[80, "coming"], [120, "half way"], [700, "open"]]) {
      await sleep(wait); assert.deepEqual(await lie(page), before, `picture ${name}, ${where}: header, bar and page lie where they lay`)
      if (column) { await reaches(page, ".project-lightbox", `picture ${name}`); await whole(page, `picture ${name}`) }
    }
    assert(await page.evaluate((wide) => { const { left, right } = document.querySelector(".project-lightbox__image").getBoundingClientRect(); return Math.abs((left + right) / 2 - wide / 2) < 1 && right <= wide }, PAGE), `picture, ${where}: it stands in the middle of the page`)
    await page.keyboard.press("Escape"); await sleep(120); if (column) await whole(page, "picture going"); await sleep(600)
    assert.deepEqual(await lie(page), before, `picture closed, ${where}: all of it lies where it lay`); if (column) await whole(page, "picture closed")
    assert.deepEqual(errors, [], "no errors"); await close()
  }
  {
    // The phone is folded with a picture open: the page is moved for a moment, to keep the reader's place.
    const { page, errors, close } = await open("myfridge", { column: false, size: [951, 585], fold: true })
    await page.evaluate(() => { const picture = [...document.querySelectorAll(".project-detail-drawer img")].filter((image) => image.dataset.lightboxDisabled !== "true" && !image.closest("a, button, .page-map-sheet") && image.getBoundingClientRect().width > 60)[3]; picture.scrollIntoView({ block: "center", behavior: "instant" }); picture.click() }); await sleep(1500)
    // (In every frame, as it is painted: the page is moved some 25 px in half a second, and a ground that hears of
    // that by the scroll comes a frame later. A size that changes between two frames is not painted yet: only frames
    // that began with the new one count.)
    await page.evaluate((wide) => { const { port1, port2 } = new MessageChannel(), step = () => { port2.postMessage(document.documentElement.clientWidth); requestAnimationFrame(step) }; window.__ground = []; port1.onmessage = ({ data }) => { if (data !== wide) return; const at = document.querySelector(".project-lightbox").getBoundingClientRect(), picture = document.querySelector(".project-lightbox__image").getBoundingClientRect(); __ground.push([scrollY, at.top, at.bottom, at.right, (picture.left + picture.right) / 2]) }; step() }, PAGE)
    await page.setViewportSize({ width: PAGE, height: HIGH }); await sleep(2600)
    const ground = await page.evaluate(() => __ground), moved = new Set(ground.map(([y]) => Math.round(y))).size, short = ground.filter(([, top, bottom, right, middle]) => Math.abs(top) > 0.6 || bottom < HIGH - 0.6 || right < SEEN - 0.5 || Math.abs(middle - PAGE / 2) > 1)
    assert(ground.length > 20 && moved > 3, `folded with a picture open: the page was seen on its way (${ground.length} frames, ${moved} places)`)
    assert(!short.length, `folded with a picture open, that covers the screen in every frame: not in ${short.length} of ${ground.length}, ${short[0]?.map((v) => v.toFixed(0))}`)
    assert.deepEqual(errors, [], "no errors"); await close()
  }
  {
    // Another picture pressed while the last one is on its way back. (The page was held for good.)
    const { page, errors, close } = await open("myfridge", { column: false })
    const press = (index) => page.evaluate((index) => { [...document.querySelectorAll(".project-detail-drawer img")].filter((image) => image.dataset.lightboxDisabled !== "true" && !image.closest("a, button, .page-map-sheet") && image.getBoundingClientRect().width > 60)[index].click() }, index)
    await press(3); await sleep(700); await page.keyboard.press("Escape"); await sleep(120); await press(4); await sleep(700); await page.keyboard.press("Escape"); await sleep(700)
    const [held, gone] = await page.evaluate(() => [getComputedStyle(document.documentElement).overflowY, [...document.querySelectorAll(".project-detail-drawer img")].filter((image) => image.style.opacity === "0").length])
    assert(held !== "hidden" && gone === 0, `one picture after another, and the page is free again and has all its pictures: ${held}, ${gone} missing`)
    assert.deepEqual(errors, [], "no errors"); await close()
  }
  {
    // Two presses beside an opened picture: the second one lands on the bar, which lies there again. (The project was
    // closed.) And two on the picture itself, before the first has laid it over the page. (That was held for good.)
    for (const [size, mouse, still] of [[[PAGE, HIGH], false], [[1280, 800], false], [[1280, 800], true], [[1280, 800], true, true]]) {
      const { page, errors, close } = await open("myfridge", { column: false, size, mouse, still })
      const press = (at) => page.evaluate(([x, y]) => { document.elementFromPoint(x, y).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 })) }, at)
      const [picture, bar] = await page.evaluate(async () => { const picture = [...document.querySelectorAll(".project-detail-drawer img")].filter((image) => image.dataset.lightboxDisabled !== "true" && !image.closest("a, button, .page-map-sheet") && image.getBoundingClientRect().width > 60)[3]; picture.id = "to-open"; picture.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise((done) => setTimeout(done, 900)); const a = picture.getBoundingClientRect(), b = document.querySelector(".project-card.is-project-preview").getBoundingClientRect(); return [[a.left + a.width / 2, a.top + a.height / 2], [b.right - 24, (Math.max(b.top, 0) + b.bottom) / 2]] })
      await press(picture); await sleep(900); assert(await page.evaluate(() => document.querySelector(".project-lightbox.is-open")), "the picture is open")
      await press(bar); await sleep(150); const under = await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y).closest(".project-card.is-project-preview")), bar); await press(bar); await sleep(1200)
      assert(under, `${size}: the second press lands on the bar`)
      assert.equal(await page.evaluate(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState), "settled", `${size}: two presses beside an opened picture close it, and not its project`)
      await page.evaluate(() => { const picture = document.querySelector("#to-open"); picture.click(); picture.click() }); await sleep(900); await page.keyboard.press("Escape"); await sleep(700)
      const [held, gone] = await page.evaluate(() => [getComputedStyle(document.documentElement).overflowY, document.querySelector("#to-open").style.opacity])
      assert(held !== "hidden" && gone !== "0", `${size}: two presses on a picture at once, and the page is free again and has it (${held}, ${gone || "shown"})`)
      if (mouse) {
        // So quick that the second goes down on the page and is let go on the paper over it.
        await page.mouse.move(...picture); await page.mouse.down(); await page.mouse.up(); await page.mouse.down(); await sleep(60); await page.mouse.up(); await sleep(900)
        const [state, open] = await page.evaluate(() => [document.querySelector(".project-detail-drawer")?.dataset.drawerState, Boolean(document.querySelector(".project-lightbox.is-open"))])
        assert(state === "settled" && open, `two very quick presses on a picture open it, and leave its project open${still ? ", without motion" : ""}: ${state || "closed"}, the picture ${open ? "open" : "not open"}`)
      }
      assert.deepEqual(errors, [], "no errors"); await close()
    }
    // On a page enlarged with two fingers the picture's ground ends with the page (Safari holds nothing there that
    // lies on it): the column has its own meanwhile, or the header, the bar and the article stood beside it.
    const { page, close } = await open("myfridge")
    await page.evaluate(() => { document.documentElement.setAttribute("data-enlarged", ""); window.__RED_ENLARGED__ = { ...window.__RED_ENLARGED__, now: true }; const picture = [...document.querySelectorAll(".project-detail-drawer img")].filter((image) => image.dataset.lightboxDisabled !== "true" && !image.closest("a, button, .page-map-sheet") && image.getBoundingClientRect().width > 60)[3]; picture.scrollIntoView({ block: "center", behavior: "instant" }); picture.click() }); await sleep(900)
    const most = async (name) => { const { data, width, height } = await seen(page, name); let far = 0; for (let y = 0; y < height; y++) for (let x = Math.round((PAGE + 2) * width / SEEN); x < width; x++) { const i = (y * width + x) * 4; far = Math.max(far, 248 - data[i], 247 - data[i + 1], 245 - data[i + 2]) } return far }
    const beside = await most("enlarged page, picture open"); assert(beside < 14, `with a picture open on an enlarged page nothing stands beside it but paper: ${beside} levels darker`)
    await page.keyboard.press("Escape"); await sleep(1000); assert(await most("enlarged page, picture closed") > 60, "and the header, the bar and the article are there again after it"); await close()
  }
  pass("picture: its ground covers the column as well, also when the phone is folded, and what is under it lies still; presses in quick succession leave the page free and the project open")
}
if (wanted("others")) {
  for (const [path, size] of [["pitchfork", [390, 700]], ["hohhot", [669, 867]]]) {
    const { page, errors, close } = await open(path, { column: false, size }); await bring(page, ".pm-stage"); await page.waitForFunction(() => document.querySelector("[data-print-mockup]")?.printMockup?.test.lifted(), null, { timeout: 60000 }); await sleep(500)
    for (const s of [1, 2.2]) { await page.evaluate((s) => { document.querySelector("[data-print-mockup]").printMockup.test.zoom({ s }) }, s); await sleep(250); const right = await page.evaluate(() => document.querySelector(".pm-lift .pm-canvas").getBoundingClientRect().right); assert(right <= size[0] + 0.5, `${path} at ${size[0]}: the canvas ends with the page, not at ${right}`) }
    assert(await page.evaluate(() => document.documentElement.scrollWidth) <= size[0], `${path} at ${size[0]}: the page is no wider than its window`); assert.equal(await page.evaluate(() => Boolean(document.querySelector(".side-strip"))), false, "no column"); assert.deepEqual(errors, [], "no errors"); await close()
  }
  pass("others: on a phone without the column, and unfolded, nothing reaches past the page")
}
if (wanted("opening")) {
  // (A window on an iPad may be as much narrower than its screen as the Duo's page is.)
  {
    const context = await browser.newContext({ viewport: { width: 750, height: 900 }, screen: { width: 834, height: 1112 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), page = await context.newPage()
    await page.addInitScript(() => { window.__wide = []; const step = () => { if (document.body) __wide.push([document.documentElement.scrollWidth, document.querySelectorAll("[data-opening]").length]); requestAnimationFrame(step) }; requestAnimationFrame(step) })
    await page.goto(`${origin}/?opening`, { waitUntil: "load" }); await sleep(2200)
    const wide = await page.evaluate(() => __wide); assert(wide.some(([, layers]) => layers), "the opening plays"); assert(wide.every(([width]) => width <= 750), `while it does the page is no wider than its window, not ${Math.max(...wide.map(([width]) => width))}`); await context.close()
  }
  // And on the Duo the rule that is drawn beside the page then has the colour of the page's own, once the column's lies
  // under it. (The opening is over within a second: a busy machine may miss it, so it is given some tries.)
  {
    let compared = 0
    for (let again = 0; again < 8 && !compared; again++) {
      const context = await browser.newContext({ viewport: { width: PAGE, height: HIGH }, screen: { width: SEEN, height: 678 }, deviceScaleFactor: DOTS, hasTouch: true, isMobile: true }), page = await context.newPage()
      await page.addInitScript(() => { const step = () => { if (!document.querySelector("[data-opening]") || !document.querySelector(".side-strip--head > b")) { requestAnimationFrame(step); return } const all = document.getAnimations(); for (const one of all) { one.pause(); if (one.effect.getTiming().duration < 5000) one.currentTime = 900 } window.__held = true }; requestAnimationFrame(step) })
      await page.goto(`${origin}/?opening`, { waitUntil: "commit" })
      const row = await page.waitForFunction(() => { const rule = document.querySelector(".header-rule"); return window.__held && rule && document.querySelector("[data-opening]") ? rule.getBoundingClientRect().top : 0 }, null, { timeout: 8000, polling: 20 }).then((handle) => handle.jsonValue(), () => 0)
      if (row) {
        const picture = PNG.sync.read(await page.screenshot({ fullPage: true, clip: { x: 0, y: Math.floor(row) - 2, width: SEEN, height: 6 } })), still = await page.evaluate(() => document.querySelectorAll("[data-opening]").length)
        const dark = (x) => { let least = 765; for (let y = 0; y < picture.height; y++) { const i = (y * picture.width + Math.round(x * picture.width / SEEN)) * 4; least = Math.min(least, picture.data[i] + picture.data[i + 1] + picture.data[i + 2]) } return least }
        const [page1, column] = [dark(PAGE - 40), dark(SEEN - 40)]
        if (still && page1 < 500 && column < 500) { compared = 1; assert(Math.abs(page1 - column) < 24, `while the front page sets itself its rule is as dark beside the page (${column}) as on it (${page1})`) }
      }
      await context.close()
    }
    assert(compared, "the opening was seen with the column under it")
  }
  pass("opening: while the front page sets itself its rule goes on beside the page as one rule, and in a window on an iPad nothing reaches past the page")
}
await browser.close()

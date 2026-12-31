import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { readFile } from "node:fs/promises"
import { graphicsCard } from "./graphics-card.mjs"
import { createPrintFixture } from "./print-mockup-fixture.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const output = process.env.AUDIT_OUTPUT_DIR || "/tmp/red-print-mockup"
// AUDIT_GPU=1 draws on the real GPU, many times faster than the software one
// (which rounds the same way every time; a real one may be off by a level or two).
// AUDIT_PARTS runs some of it (a width, or "rest": what comes after the
// widths), so that the parts can run side by side.
const parts = (process.env.AUDIT_PARTS || "1440,390,320,rest").split(",")
const gpu = process.env.AUDIT_GPU ? { args: graphicsCard } : {}
const file = await createPrintFixture(join(output, "preview.html"))
const html = await readFile(file,"utf8")
// An isolated served response exercises ordinary browser origin semantics
// without listening on a network port or accessing an external website.
const fixtureUrl="http://print-mockup.test/"
async function openFixture(page){
  await page.route(fixtureUrl,route=>route.fulfill({status:200,contentType:"text/html; charset=utf-8",body:html}))
  await page.goto(fixtureUrl)
}
const browser = await playwright.chromium.launch({ headless: true, ...gpu })
try {
  for (const width of parts.map(Number).filter(Boolean)) {
    const page = await browser.newPage({ viewport: { width, height: 1050 } })
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    await openFixture(page)
    await page.evaluate((levels) => { window.__rounding = levels; return window.runPrintVerification() }, process.env.AUDIT_GPU ? 2 : 0)
    assert.equal(await page.locator("html").getAttribute("data-test"), "passed")
    assert.deepEqual(errors, [])
    // Repeat the identical material and geometry after all assets are loaded.
    // Compare actual browser raster output, not just the JavaScript state.
    await page.waitForFunction(()=>document.querySelector('#fixture').printMockup.getDiagnostics()?.pendingTextures===0)
    const canvas=page.locator('.pm-canvas')
    const before=await canvas.screenshot()
    const count=await page.locator('#fixture').evaluate(host=>host.printMockup.getState().frames)
    await page.locator('#fixture').evaluate(host=>host.printMockup.configure(host.printMockup.getConfig()))
    await page.waitForFunction(old=>document.querySelector('#fixture').printMockup.getState().frames>old,count)
    const after=await canvas.screenshot()
    assert.deepEqual(after,before,`${width}px: stable paper pixels under identical state`)
    await page.locator(".print-mockup").screenshot({ path: join(output, `mockup-${width}.png`) })
    console.log(`PASS ${width}px: ${await page.locator("#results").innerText()}`)
    await page.close()
  }
  if (parts.includes("rest")) await rest()
} finally { await browser.close() }
async function rest() {
  // Force a real WebGL failure and confirm navigation and source access still
  // work, rather than merely checking that a fallback element exists.
  const fallback = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await fallback.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === "webgl" || type === "webgl2" ? null : getContext.call(this, type, ...args)
    }
  })
  await openFixture(fallback)
  await fallback.waitForSelector('[data-renderer="flat"]')
  await fallback.locator('[data-step="1"]').click()
  assert.match(await fallback.locator(".pm-counter").innerText(), /^Pages I–II$/)
  assert.equal(await fallback.locator(".pm-fallback img").count(), 2)
  assert.ok(await fallback.locator("[data-original]").getAttribute("href"))
  console.log("PASS WebGL unavailable: flat pages, navigation and original artwork remain available")
  await fallback.close()
  const reduced = await browser.newPage({ reducedMotion: "reduce" })
  await openFixture(reduced)
  await reduced.locator('[data-step="1"]').click()
  const state = await reduced.locator("#fixture").evaluate((host) => host.printMockup.getState())
  assert.equal(state.page, 3)
  assert.equal(state.turning, false)
  console.log("PASS reduced motion: immediate page change")
  await reduced.close()
  // A press focuses the stage for the arrow keys, but a drag must not leave a
  // focus ring (it drew a blue line along the stage); the keyboard gets one.
  const focus = await browser.newPage({ viewport: { width: 1440, height: 1050 } })
  await openFixture(focus)
  await focus.evaluate(async () => {
    const engine = window.__embed = PrintMockup.mountPrintMockup(document.getElementById("fixture"), PrintMockup.printPublications.pitchfork, { mode: "embed", start: 2, bleed: document.getElementById("lead") })
    for (let i = 0; i < 450 && !(engine.getState().ready && engine.getDiagnostics()?.pendingTextures === 0); i++) await new Promise((r) => setTimeout(r, 20))
  })
  const ring = () => focus.evaluate(() => { const hit = document.querySelector(".pm-hit"), style = getComputedStyle(hit); return { focused: document.activeElement === hit, style: style.outlineStyle, offset: style.outlineOffset } })
  const box = await focus.locator(".pm-stage").boundingBox()
  const [cx, cy] = await focus.evaluate(() => { const A = PrintMockup.printPublications.pitchfork.aspect; return window.__embed.test.project([0.97, -A / 2 + 0.04, 0.01]) })
  await focus.mouse.move(box.x + cx, box.y + cy)
  await focus.mouse.down()
  for (let i = 1; i <= 24; i++) await focus.mouse.move(box.x + cx - i * box.width / 30, box.y + cy - i * 3)
  await focus.mouse.up()
  await focus.waitForFunction(() => !window.__embed.getState().turning)
  let focusState = await ring()
  assert(focusState.focused && focusState.style === "none", `a drag leaves no focus ring (${JSON.stringify(focusState)})`)
  assert.equal(await focus.evaluate(() => window.__embed.getState().page), 7)
  await focus.keyboard.press("Tab")
  await focus.keyboard.press("Shift+Tab")
  focusState = await ring()
  assert(focusState.focused && focusState.style === "solid" && focusState.offset === "-3px", `keyboard focus shows the ring inside the stage (${JSON.stringify(focusState)})`)
  console.log("PASS focus: a drag turns the page without a focus ring; keyboard focus shows it inside the stage")
  await focus.close()
  // Lifted (options.lift): the magazine is drawn over the page's sticky
  // chrome at rest and while a page turns. In its drawer it leaves the stage
  // only once the drawer has settled and returns before it closes; neither
  // move changes a pixel that nothing covers, and what the chrome covers
  // rises out from under its edge and sinks back under it.
  const chrome = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await openFixture(chrome)
  const band = await chrome.evaluate(async () => {
    const header = document.createElement("header")
    header.style.cssText = "position:sticky;top:0;z-index:20;height:150px;background:#fff;border-bottom:1px solid #222"
    document.body.prepend(header)
    const drawer = document.getElementById("lead")
    drawer.dataset.drawerState = "open"
    const engine = window.__embed = PrintMockup.mountPrintMockup(document.getElementById("fixture"), PrintMockup.printPublications.pitchfork, { mode: "embed", start: 2, bleed: drawer, lift: { container: drawer } })
    for (let i = 0; i < 450 && !(engine.getState().ready && engine.getDiagnostics()?.pendingTextures === 0); i++) await new Promise((r) => setTimeout(r, 20))
    return Math.ceil(header.getBoundingClientRect().bottom)
  })
  const at = () => chrome.evaluate(() => ({
    lifted: window.__embed.test.lifted(),
    layer: !!document.querySelector("body > .pm-lift > canvas.pm-canvas"),
    inStage: document.querySelector(".pm-canvas").parentElement.classList.contains("pm-stage"),
    clip: document.querySelector(".pm-canvas").style.clipPath,
  }))
  const setState = (state) => chrome.evaluate((state) => { document.getElementById("lead").dataset.drawerState = state }, state)
  const render = () => chrome.evaluate(() => { window.__embed.test.renderNow() })
  const shoot = (clip) => chrome.screenshot({ clip: clip || { x: 0, y: 0, width: 1440, height: 900 } })
  let liftState = await at()
  assert(!liftState.lifted && liftState.inStage, `in a drawer that is still opening the canvas stays in its stage (${JSON.stringify(liftState)})`)
  await render()
  const inStage = await shoot()
  await setState("settled"); await chrome.waitForTimeout(450)
  liftState = await at()
  assert(liftState.lifted && liftState.layer && !liftState.clip, `a settled drawer's canvas is lifted above the page chrome (${JSON.stringify(liftState)})`)
  await render()
  assert.deepEqual(await shoot(), inStage, "lifting changes no pixel that nothing covers")
  // Scroll the book's top under the sticky header.
  await chrome.evaluate((band) => { const stage = document.querySelector(".pm-stage").getBoundingClientRect(); scrollBy(0, stage.top - (band - 90)) }, band)
  await chrome.waitForTimeout(100); await render()
  const headerBand = { x: 0, y: 0, width: 1440, height: band }
  const lifted = await shoot(headerBand)
  await setState("closing"); await chrome.waitForTimeout(450)
  liftState = await at()
  assert(!liftState.lifted && liftState.inStage, `a closing drawer takes its canvas back once it has sunk under the chrome (${JSON.stringify(liftState)})`)
  await render()
  const under = await shoot(headerBand)
  assert.notDeepEqual(lifted, under, "lifted, the book is drawn over the sticky header")
  await setState("settled"); await chrome.waitForTimeout(450)
  await render()
  assert.deepEqual(await shoot(headerBand), lifted, "it rises back over the header to exactly the same pixels")
  await chrome.evaluate(() => { const A = PrintMockup.printPublications.pitchfork.aspect; window.__embed.test.pose({ direction: 1, grip: [1, A / 2], theta: 1.75 }) })
  assert.notDeepEqual(await shoot(headerBand), lifted, "a turning page is drawn over the header too")
  await chrome.evaluate(() => window.__embed.test.clear())
  // The enlarged book takes the pointer on two surfaces. Pressed on the one and
  // let go over the other, the browser calls it a click on the page: the page must
  // not hear it, or it closes the project. A real one it hears.
  const heard = await chrome.evaluate(() => {
    const heard = [], hear = (event) => heard.push(event.target.tagName)
    const click = (pressed) => {
      pressed.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 77, button: 1 }))
      document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }))
    }
    document.addEventListener("click", hear)
    click(document.querySelector(".pm-lift-hit")); click(document.querySelector(".pm-hit")); click(document.body)
    document.removeEventListener("click", hear)
    return heard
  })
  assert.deepEqual(heard, ["BODY"], "a press on the book is never a click beside the project")
  await chrome.evaluate(() => window.__embed.destroy())
  assert.equal(await chrome.evaluate(() => !!document.querySelector(".pm-lift")), false, "destroy removes the lifted layer")
  console.log("PASS chrome: lifted over a sticky header at rest and while turning; lifts and returns with its drawer without a pixel changing that nothing covers")
  await chrome.close()
  // Folded and enlarged, the book keeps the pointer all through the turn onto its
  // back cover. That turn leaves no page on the right, and the very tap that asked
  // for it used to go through the book, to a link on the page under it.
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await openFixture(phone)
  const kept = await phone.evaluate(async () => {
    const drawer = document.getElementById("lead"), host = document.getElementById("fixture"), book = PrintMockup.printPublications.pitchfork
    drawer.dataset.drawerState = "settled"; drawer.style.setProperty("--pm-lead-height", "420px"); host.style.maxWidth = "300px"
    const engine = window.__embed = PrintMockup.mountPrintMockup(host, book, { mode: "embed", start: book.pages.length / 2 - 1, bleed: drawer, lift: { container: drawer } })
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    for (let i = 0; i < 450 && !(engine.getState().ready && engine.getDiagnostics()?.pendingTextures === 0); i++) await wait(20)
    await wait(500)
    const r = document.querySelector(".pm-stage").getBoundingClientRect(), spot = [r.left + r.width * 0.6, r.top + r.height * 0.5]
    const mine = () => document.elementFromPoint(...spot)?.classList.contains("pm-lift-hit")
    engine.test.zoomAt(2, ...spot); engine.test.renderNow()
    const rest = mine(); let frames = 0, lost = 0
    engine.next()
    for (; frames < 300 && engine.getState().turning; frames++) { engine.test.advance(1 / 60, 1 / 60); if (engine.getState().turning && !mine()) lost++ }
    return { fold: engine.getState().fold, rest, frames, lost, last: engine.getState().spread === book.pages.length / 2 }
  })
  assert(kept.fold && kept.rest && kept.frames > 20 && kept.lost === 0 && kept.last, `the enlarged book keeps the pointer through the turn onto its back cover (${JSON.stringify(kept)})`)
  console.log("PASS phone: enlarged, the folded book keeps the pointer all through the turn onto its back cover")
  await phone.close()
}

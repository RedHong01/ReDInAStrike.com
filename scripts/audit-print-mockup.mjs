import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { readFile } from "node:fs/promises"
import { createPrintFixture } from "./print-mockup-fixture.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const output = process.env.AUDIT_OUTPUT_DIR || "/tmp/red-print-mockup"
const file = await createPrintFixture(join(output, "preview.html"))
const html = await readFile(file,"utf8")
// An isolated served response exercises ordinary browser origin semantics
// without listening on a network port or accessing an external website.
const fixtureUrl="http://print-mockup.test/"
async function openFixture(page){
  await page.route(fixtureUrl,route=>route.fulfill({status:200,contentType:"text/html; charset=utf-8",body:html}))
  await page.goto(fixtureUrl)
}
const browser = await playwright.chromium.launch({ headless: true })
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 1050 } })
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    await openFixture(page)
    await page.evaluate(() => window.runPrintVerification())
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
  assert.match(await fallback.locator(".pm-counter").innerText(), /2–3/)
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
  // While a page turns, its risen part is drawn over the page's sticky header;
  // the overlay that carries it is empty when it appears and when it goes.
  const chrome = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await openFixture(chrome)
  const band = await chrome.evaluate(async () => {
    const header = document.createElement("header")
    header.style.cssText = "position:sticky;top:0;z-index:20;height:150px;background:#fff;border-bottom:1px solid #222"
    document.body.prepend(header)
    const engine = window.__embed = PrintMockup.mountPrintMockup(document.getElementById("fixture"), PrintMockup.printPublications.pitchfork, { mode: "embed", start: 2, bleed: document.getElementById("lead") })
    for (let i = 0; i < 450 && !(engine.getState().ready && engine.getDiagnostics()?.pendingTextures === 0); i++) await new Promise((r) => setTimeout(r, 20))
    const stage = document.querySelector(".pm-stage").getBoundingClientRect()
    scrollBy(0, stage.top - 110)
    return Math.ceil(header.getBoundingClientRect().bottom)
  })
  const pose = (state) => chrome.evaluate((state) => {
    const engine = window.__embed, A = PrintMockup.printPublications.pitchfork.aspect
    if (state) engine.test.pose({ direction: 1, grip: [1, A / 2], ...state }); else engine.test.clear()
    engine.test.renderNow()
    return { overlay: !!document.querySelector("body > .pm-lift > .pm-rise"), canvasInStage: document.querySelector(".pm-canvas").parentElement.classList.contains("pm-stage"), rows: engine.getDiagnostics().riseRows }
  }, state)
  const shoot = (height = band) => chrome.screenshot({ clip: { x: 0, y: 0, width: 1440, height } })
  let at = await pose(null)
  assert(!at.overlay && at.canvasInStage, "no overlay at rest")
  const rest = await shoot(900)
  at = await pose({ theta: 0, bend: 0 })
  assert(at.overlay && at.rows > 0 && at.canvasInStage, `a turning page gets an overlay above the header (${JSON.stringify(at)})`)
  assert.deepEqual(await shoot(900), rest, "the overlay appears at the start of a turn without a pixel changing")
  await pose({ theta: 1.75 })
  const risen = await shoot()
  await pose(null)
  assert.notDeepEqual(risen, await shoot(), "the rising page is drawn over the sticky header")
  await pose({ theta: Math.PI, bend: 0 })
  const landed = await shoot()
  await pose(null)
  await chrome.evaluate(() => { window.__embed.next(); window.__embed.test.advance(3) })
  assert.equal(await chrome.evaluate(() => !!document.querySelector(".pm-lift")), false, "the overlay goes when the page has landed")
  assert.deepEqual(await shoot(), landed, "the overlay goes without a pixel changing")
  console.log("PASS chrome: a turning magazine comes out over a sticky header; its overlay comes and goes without a pixel changing")
  await chrome.close()
} finally { await browser.close() }

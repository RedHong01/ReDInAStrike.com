// The opening (src/opening.js): the front page is set line by line whenever it is loaded, and then it is simply the page.
//
//   npm run audit:opening                     screens, the late drawing, and when it plays; Chromium, then WebKit
//   npm run audit:opening -- --only=screens   one part: screens, beat, visits, exits, missing
//   npm run audit:opening -- --engines=webkit --widths=390,1440
//   npm run audit:opening -- --only=visits --engines=firefox    it keeps its place differently
//   BASE=http://127.0.0.1:5173                the local site, which is always running
//
// On every screen: the copy of the name stands exactly where the page's own name stands, the whole takes no longer than
// LIMIT when nothing has to be waited for, nothing is left behind, and the page is not moved by a pixel. A page driven by
// a test opens without it; the parts below ask for it by the address, or look like a visitor.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const flag = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1]
const base = `${(process.env.BASE || "http://127.0.0.1:5173").replace(/\/$/, "")}/`
const parts = (flag("only") || "screens,beat,visits,exits,missing").split(","), engines = (flag("engines") || "chromium,webkit").split(",")
const heights = { 390: 844, 820: 1180, 1120: 800, 1280: 800, 1440: 900, 1920: 1080, 2560: 1300 }
const widths = (flag("widths") || Object.keys(heights).join(",")).split(",").map(Number)
const LIMIT = 1250

const failures = []
const say = (ok, what, more = "") => { console.log(`${ok ? "ok " : "NO "} ${what}${more ? `  (${more})` : ""}`); if (!ok) failures.push(what) }
const slips = "[data-opening]"
const state = (page) => page.evaluate((slips) => ({ ...window.__RED_OPENING__, left: document.querySelectorAll(slips).length, y: Math.round(scrollY) }), slips)
const over = (page, ms = 15000) => page.waitForFunction(() => window.__RED_OPENING__?.state === "set", null, { timeout: ms }).then(() => true, () => false)

for (const engine of engines) {
  const browser = await playwright[engine].launch(engine === "chromium" ? { args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] } : {})
  const visit = async ({ visitor = true, ...options } = {}) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options }), page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.setDefaultNavigationTimeout(30000)
    page.on("pageerror", (error) => say(false, `${engine}: ${error.message.slice(0, 140)}`))
    if (visitor) await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }))
    return page
  }
  const begun = (page, what = ".project-row") => page.waitForFunction((what) => window.__RED_OPENING__ && document.querySelector(what), what)
  const run = {
    async screens() {
      for (const width of widths) {
        const height = heights[width] || 900, page = await visit({ viewport: { width, height } })
        await page.goto(base)
        const ended = await over(page), s = await state(page)
        const places = (one = page) => one.evaluate(() => [...document.querySelectorAll(".brand-logo, .nav-title, .project-media")].slice(0, 10).map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => v.toFixed(2)).join(" ") }).join("|"))
        const with_ = await places()
        // The same page without it, as a test gets it.
        const plain = await visit({ visitor: false, viewport: { width, height } })
        await plain.goto(base)
        await plain.waitForTimeout(900)
        const same = with_ === (await places(plain))
        await plain.context().close()
        say(ended && !s.left && s.shift === 0 && s.length <= LIMIT && s.lines > 0 && same, `${engine} ${width}x${height}: set, gone, and the page is where it would have been`, `${s.lines} lines in ${s.length}ms${s.shift ? `, the copy of the name is ${s.shift}px off` : ""}${same ? "" : ", something has moved"}`)
        await page.context().close()
      }
    },
    // However late its drawing comes, the name is set stroke by stroke: 刹 ReD, 那 In, 繁 A, 紅 StrikE.
    async beat() {
      const page = await visit()
      await page.route("**/assets/logo-vector.svg", async (route) => { await new Promise((r) => setTimeout(r, 900)); await route.continue() })
      await page.goto(base, { waitUntil: "commit" })
      await page.waitForFunction(() => window.__RED_OPENING__)
      const seen = await page.evaluate(() => new Promise((done) => {
        const all = [], first = new Set(document.getAnimations())
        const look = () => {
          const strokes = document.getAnimations().filter((a) => !first.has(a) && a.effect.target?.closest("[data-opening]") && a.effect.getComputedTiming().duration === 100)
          if (strokes.length >= 8) return done(strokes.map((a) => Math.round(a.effect.getComputedTiming().delay)).sort((x, y) => x - y))
          if (performance.now() < 12000) requestAnimationFrame(look); else done(all)
        }
        look()
      }))
      const steps = seen.filter((_, i) => i % 2 === 0).slice(1).map((v, i) => v - seen[i * 2])
      say(steps.length === 3 && steps.every((v) => Math.abs(v - 67) <= 1), `${engine}: the name keeps its beat when its drawing comes late`, `${steps.join(", ")}ms apart`)
      await page.context().close()
    },
    async visits() {
      let page = await visit()
      await page.goto(base)
      say(await over(page), `${engine}: the first visit plays it`)
      // Every refresh does (Red, 2026-12-29), wherever the page was, and from its top.
      for (const [from, what] of [[0, "at the top"], [700, "half way down"], [700, "and once more"]]) {
        await page.evaluate((top) => { window.scrollTo({ top, behavior: "instant" }) }, from)
        await page.waitForTimeout(300)
        await page.reload()
        const played = await over(page), s = await state(page)
        await page.waitForTimeout(500)
        const after = await page.evaluate(() => ({ y: Math.round(scrollY), keeps: history.scrollRestoration }))
        say(played && !s.hurried && !s.left && !after.y && after.keeps === "auto", `${engine}: a refresh plays it again, ${what}, and the page stands at its top`, `at ${after.y}, place kept: ${after.keeps}`)
      }
      // Twice in a row, the second time while it still plays: the browser's own memory for places is not left switched off.
      await page.reload({ waitUntil: "commit" })
      await page.waitForFunction(() => window.__RED_OPENING__).catch(() => {})
      await page.reload()
      await over(page)
      await page.waitForTimeout(500)
      say((await page.evaluate(() => history.scrollRestoration)) === "auto", `${engine}: refreshed twice in a row, the page still keeps its place afterwards`)
      await page.goto(base)
      say(await over(page), `${engine}: so does the address, entered once more`)
      await page.goto(`${base}?opening`)
      await begun(page)
      say((await state(page)).state, `${engine}: asked for by the address (?opening) it does`)
      // Another page of the site leads here: it has been seen in this visit. (A plain page: a project's own is the same document.)
      await page.route(`${base}elsewhere`, (route) => route.fulfill({ contentType: "text/html", body: `<a href="${base}">home</a>` }))
      await page.goto(`${base}elsewhere`)
      const away = await page.evaluate(() => performance.timeOrigin)
      await page.click("a")
      await page.waitForSelector(".project-row")
      await page.waitForTimeout(700)
      const led = await page.evaluate((away) => performance.timeOrigin !== away && document.referrer.endsWith("/elsewhere"), away)
      say(led && !(await state(page)).state, `${engine}: led here by another page of the site it does not, once seen`)
      await page.context().close()
      page = await visit()
      await page.goto(`${base}pitchfork/`)
      await page.waitForTimeout(900)
      say(!(await state(page)).state, `${engine}: straight to a project it does not`)
      await page.goto(base)
      say(await over(page), `${engine}: from there to the front page for the first time it does`)
      await page.goto(`${base}pitchfork/`)
      await page.waitForTimeout(500)
      await page.goBack()
      await page.waitForTimeout(900)
      const back = await state(page)
      say(!back.left && back.state !== "setting", `${engine}: back from a project it does not`)
      await page.context().close()
      for (const [what, address, options] of [["straight to a category", `${base}#graphic`, {}], ["where stillness is asked for", base, { reducedMotion: "reduce" }], ["driven by a test", base, { visitor: false }]]) {
        page = await visit(options)
        await page.goto(address)
        await page.waitForTimeout(700)
        say(!(await state(page)).state, `${engine}: ${what} it does not`)
        await page.context().close()
      }
    },
    async exits() {
      for (const [when, wait] of [["in the first line", 60], ["while the lines run", 420], ["while pictures print", 720]]) {
        const page = await visit()
        await page.goto(base, { waitUntil: "commit" })
        await begun(page)
        await page.mouse.move(700, 600)
        await page.waitForTimeout(wait)
        await page.mouse.wheel(0, 160)
        await over(page, 5000)
        const s = await state(page)
        await page.waitForTimeout(400)
        const e = await state(page), took = s.hurried ? s.end - s.hurried : 0
        say(!e.left && took < 450 && e.y > 100, `${engine}: scrolled ${when}, it is over at once and the page has moved`, `${Math.round(took)}ms`)
        await page.context().close()
      }
      let page
      // A hand on the wheel before the page is even laid out: the page is given to it as soon as it is there. (Not in
      // WebKit: while a script is held back, its test build answers only after ten seconds, and the opening is long over.)
      if (engine !== "webkit") {
        page = await visit()
        // main.js is held back until the wheel has turned, however long that takes on a busy machine.
        let give
        const turned = new Promise((resolve) => { give = resolve })
        await page.route("**/src/main.js*", async (route) => { await turned; await route.continue() })
        await page.goto(base, { waitUntil: "commit" })
        await page.waitForFunction(() => window.__RED_OPENING__)
        const early = await page.evaluate(() => {
          document.documentElement.dispatchEvent(new WheelEvent("wheel", { deltaY: 1, bubbles: true, cancelable: true }))
          return Boolean(window.__RED_OPENING__.hurried) && !document.querySelector(".project-row")
        })
        give()
        await begun(page)
        await page.waitForTimeout(600)
        say(early && !(await state(page)).left, `${engine}: used before it is laid out, the page is free as soon as it is there`)
        await page.context().close()
      }
      page = await visit()
      await page.goto(base, { waitUntil: "commit" })
      await begun(page, ".project-card")
      await page.waitForTimeout(450)
      await page.mouse.click(430, 370)
      await page.waitForSelector(".is-project-preview").catch(() => {})
      await page.waitForTimeout(300)
      say(!(await state(page)).left && (await page.locator(".is-project-preview").count()) > 0, `${engine}: a project clicked meanwhile opens, and nothing lies over it`)
      await page.context().close()
      page = await visit()
      await page.goto(base, { waitUntil: "commit" })
      await begun(page)
      await page.waitForTimeout(200)
      await page.setViewportSize({ width: 1000, height: 900 })
      await page.waitForTimeout(300)
      say(!(await state(page)).left, `${engine}: the window changes its width, and it ends`)
      await page.context().close()
    },
    async missing() {
      const page = await visit()
      await page.route(/analog-game\.(webp|png)/, () => {})
      await page.goto(base, { waitUntil: "commit" })
      await begun(page)
      say(await over(page), `${engine}: a picture that never comes does not hold the page`)
      await page.context().close()
    },
  }
  for (const part of parts) await run[part]().catch((error) => say(false, `${engine} ${part}: ${error.message.split("\n")[0]}`))
  await browser.close()
}
assert.deepEqual(failures, [], `The opening keeps its rules:\n${failures.join("\n")}`)
console.log(`PASS opening: ${parts.join(", ")} in ${engines.join(" and ")}`)

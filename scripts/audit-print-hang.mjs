// The hanging print scenes (src/print-hang.js): Hohhot's badge on cords and
// on a lanyard, and its posters as banners on a street pole. An offline
// fixture (no server, real artwork inlined) in headless Chromium:
// - every scene mounts on WebGL with its artwork and draws nothing while idle;
// - an identical state renders identical pixels;
// - left alone the pole and its banners turn slowly; with the pointer over
//   them they come to a stop, and start again when it leaves;
// - a drag turns what it takes hold of: a badge on cords only so far, a badge
//   on a lanyard all the way round, the pole and its banners about its axis;
//   let go, a badge comes back to rest and its picture is the first one again
//   to the pixel; the pole stays turned until a double click brings it home;
// - zoom: the canvas lifts into a layer over the page, the window's size, and
//   its first frame at 1× is the stage's picture (a sticky bar over the
//   stage included); back at 1× it returns to the stage, picture unchanged;
// - Escape while zoomed zooms out and goes no further;
// - reduced motion: nothing turns; WebGL unavailable: a note, no errors;
//   destroy leaves nothing behind;
// - the artwork files: sizes and proportions of the print.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { readFile, mkdir, writeFile } from "node:fs/promises"
import { build } from "esbuild"
import { hangScenes } from "../src/print-hang-data.js"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const output = process.env.AUDIT_OUTPUT_DIR || "/tmp/red-print-hang"
await mkdir(output, { recursive: true })

/* ---------------- the artwork files ---------------- */
function pngSize(bytes) {
  assert.equal(bytes.readUInt32BE(0), 0x89504e47, "Expected a PNG")
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}
function jpegSize(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8, "Expected a JPEG")
  let cursor = 2
  while (cursor < bytes.length) {
    while (bytes[cursor] === 0xff) cursor++
    const marker = bytes[cursor++], size = bytes.readUInt16BE(cursor)
    if ([0xc0, 0xc1, 0xc2].includes(marker)) return { height: bytes.readUInt16BE(cursor + 3), width: bytes.readUInt16BE(cursor + 5) }
    cursor += size
  }
  throw new Error("JPEG dimensions not found")
}
const sizeOf = async (path) => { const bytes = await readFile(join("public", path)); return path.endsWith(".png") ? pngSize(bytes) : jpegSize(bytes) }
const artwork = {}
for (const [id, scene] of Object.entries(hangScenes)) {
  for (const [side, path] of Object.entries(scene.art)) {
    const size = await sizeOf(path)
    // Badge 6 × 9 in, posters 36 × 72 in: the print's own proportions.
    const ratio = scene.kind === "badges" ? 1.5 : 2
    assert(Math.abs(size.height / size.width - ratio) < 0.002, `${path}: proportions of the print (${size.width} × ${size.height})`)
    assert(Math.max(size.width, size.height) <= 4096, `${path}: within the texture limit`)
    const hd = path.replace("assets/print-hang/", "assets/print-hang/hd/")
    const big = await sizeOf(hd)
    assert(big.width > size.width && Math.abs(big.height / big.width - ratio) < 0.002 && Math.max(big.width, big.height) <= 4096, `${hd}: larger, same framing`)
    if (!artwork[path]) artwork[path] = `data:image/${path.endsWith(".png") ? "png" : "jpeg"};base64,${(await readFile(join("public", path))).toString("base64")}`
    void side
  }
  assert(scene.label?.length > 20, `${id}: an accessible description`)
}
console.log(`PASS artwork: ${Object.keys(artwork).length} files at the proportions of the print, each with a larger copy`)

/* ---------------- the fixture ---------------- */
const bundle = await build({ entryPoints: ["src/print-hang.js"], bundle: true, format: "iife", globalName: "PrintHang", write: false, target: "es2022" })
const css = await readFile("src/print-hang.css", "utf8")
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Print hang — offline verification</title>
<style>body{margin:0;background:#dad9d8;font:14px Georgia,serif}.bar{position:sticky;top:0;height:84px;background:#000;z-index:20}.gap{height:160px}.stage{position:relative;margin:0 24px 40px;border-top:3px solid #000;height:500px}#hohhot-banners{height:620px;border-bottom:3px solid #000}.tail{height:1600px}${css}</style>
<div class="bar"></div><div class="gap"></div>
<div class="stage" id="hohhot-badge-cord"></div><div class="stage" id="hohhot-badge-lanyard"></div><div class="stage" id="hohhot-banners"></div><div class="tail"></div>
<script>${bundle.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script>
<script>
const artwork = ${JSON.stringify(artwork)};
for (const scene of Object.values(PrintHang.hangScenes)) for (const key of Object.keys(scene.art)) scene.art[key] = artwork[scene.art[key]];
window.engines = {};
window.mountAll = (options = {}) => { for (const id of Object.keys(PrintHang.hangScenes)) window.engines[id] = PrintHang.mountHangMockup(document.getElementById(id), PrintHang.hangScenes[id], options) };
window.escapes = 0;
window.addEventListener("keydown", (event) => { if (event.key === "Escape") window.escapes++ });
</script>`
await writeFile(join(output, "fixture.html"), html)
const fixtureUrl = "http://print-hang.test/"
async function open(page, options = {}) {
  await page.route(fixtureUrl, (route) => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html }))
  await page.goto(fixtureUrl)
  await page.evaluate((options) => window.mountAll(options), options)
}
async function ready(page, id) {
  await page.evaluate((id) => document.getElementById(id).scrollIntoView({ block: "center", behavior: "instant" }), id)
  await page.waitForFunction((id) => document.getElementById(id).printHang?.test.state().ready, id, { timeout: 30000 })
}

const browser = await playwright.chromium.launch({ headless: true, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] })
try {
  for (const [width, height, scale] of [[1440, 900, 2], [390, 844, 3]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()) })
    await open(page)
    // The pole turns on its own while the pointer is elsewhere: hold it
    // still (pointer over it) while the other scenes are compared on screen.
    await page.evaluate(() => document.getElementById("hohhot-banners").printHang.test.hover(true))
    for (const id of Object.keys(hangScenes)) {
      await ready(page, id)
      const result = await page.evaluate(async (id) => {
        const host = document.getElementById(id), ph = host.printHang, t = ph.test
        const delay = (ms) => new Promise((r) => setTimeout(r, ms))
        const checks = []
        const check = (ok, name) => { if (!ok) throw new Error(`${id}: ${name}`); checks.push(name) }
        if (ph.scene.kind === "banners") {
          t.hover(false)
          const a0 = t.state().scene.angle
          t.advance(3)
          check(t.state().scene.velocity > 0.08 && t.state().scene.angle !== a0, "Left alone, the pole turns slowly on its own")
          t.hover(true)
          t.advance(3)
          check(t.state().scene.velocity === 0, "With the pointer over it, it comes to a stop")
          t.hover(false)
          t.advance(3)
          check(t.state().scene.velocity > 0.08, "The pointer gone, it turns again")
          t.hover(true)
          ph.scene.home()
          for (let k = 0; k < 900 && t.advance(1 / 60); k++) {}
          check(t.state().scene.angle === 0 && !t.state().awake, "Brought home under the pointer, it stays still")
        }
        // A frame already asked for (by the hover above) may still come once.
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        await delay(60)
        const state = t.state()
        check(state.stats.samples === 2 && state.stats.pendingTextures === 0, "WebGL2, multisampled, artwork uploaded")
        check(Math.abs(host.querySelector("canvas").width - Math.round(parseFloat(host.querySelector("canvas").style.width) * Math.min(devicePixelRatio, 3))) <= 1, "Backing store at device pixels")
        const frames = state.stats.frames
        await delay(300)
        check(t.state().stats.frames === frames, "No render loop while idle")
        const a = t.snapshot(), b = t.snapshot()
        check(a === b, "An identical state renders identical pixels")
        // Turn what the pointer takes hold of, by the test's own fixed steps.
        const kind = ph.scene.kind
        const target = kind === "badges" ? ph.scene.badges[0].body.toWorld([40, -40, 0]) : [700, 0, 0]
        const [x, y] = t.project(target)
        check(t.press(x, y), "A press on the object takes hold of it")
        const turns = []
        for (let k = 1; k <= 16; k++) {
          t.move(x + k * (kind === "badges" ? 14 : 18), y)
          t.advance(1 / 30)
          const s = t.state().scene
          turns.push(kind === "badges" ? s[0].twist : s.angle)
        }
        if (!(turns.every((v, i) => i === 0 || v >= turns[i - 1] - 0.05) && turns.at(-1) > 0.4)) throw new Error(`${id}: A drag turns it the way the hand moves: ${turns.map((v) => v.toFixed(3)).join(" ")}`)
        checks.push("A drag turns it the way the hand moves")
        if (kind === "badges" && ph.scene.hardware === "cord") check(Math.max(...turns) < 1.25, "On two cords a badge turns only so far")
        if (kind === "badges" && ph.scene.hardware === "lanyard") {
          for (let k = 17; k <= 60; k++) { t.move(x + k * 14, y); t.advance(1 / 30) }
          check(Math.abs(t.state().scene[0].twist) > Math.PI, "On a lanyard a badge turns all the way round")
        }
        t.release()
        let settled = false
        for (let k = 0; k < 900 && !settled; k++) settled = !t.advance(1 / 60)
        if (kind === "badges") {
          check(settled, "Let go, the badge comes to rest")
          check(t.snapshot() === a, "At rest the picture is the first one again, to the pixel")
        } else {
          check(settled && Math.abs(t.state().scene.angle) > 0.3, "Let go, the pole stays turned and the cloth settles")
          ph.scene.home()
          for (let k = 0; k < 600 && t.advance(1 / 60); k++) {}
          check(t.state().scene.angle === 0 && t.snapshot() === a, "Brought home, the picture is the first one again")
        }
        // Zoom: the canvas lifts over the page and comes back.
        const rect = host.getBoundingClientRect()
        t.zoom(2.4, rect.width * 0.5, rect.height * 0.4)
        const zoomed = t.state()
        check(zoomed.lifted && document.querySelector(".ph-lift canvas") && Math.abs(zoomed.zoom.s - 2.4) < 1e-6, "Zoomed, the canvas is lifted into the layer over the page")
        const lifted = document.querySelector(".ph-lift").getBoundingClientRect()
        check(lifted.left <= 0.5 && lifted.right >= document.documentElement.clientWidth - 0.5 && lifted.top <= 0.5 && lifted.bottom >= innerHeight - 0.5, "The lifted canvas covers the window")
        t.zoom(1)
        t.advance(0.1)
        check(!t.state().lifted && host.querySelector(".ph-stage canvas") && !document.querySelector(".ph-lift"), "Back at 1×, the canvas returns to the stage")
        check(t.snapshot() === a, "Back at 1×, the picture is unchanged")
        return checks
      }, id)
      console.log(`PASS ${width}px ${id}: ${result.join("; ")}`)
      // The first lifted frame at 1× is the stage's picture: compared on the
      // page itself, with the sticky bar over the top of the stage.
      await page.evaluate((id) => { const h = document.getElementById(id); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 40) }, id)
      await page.waitForTimeout(200)
      const before = await page.screenshot()
      await page.evaluate((id) => document.getElementById(id).printHang.test.lift(), id)
      await page.waitForTimeout(50)
      const after = await page.screenshot()
      const diff = await page.evaluate(async ([a, b]) => {
        const load = (src) => new Promise((resolve) => { const image = new Image(); image.onload = () => resolve(image); image.src = src })
        const [ia, ib] = await Promise.all([load(a), load(b)])
        const c = document.createElement("canvas"); c.width = ia.width; c.height = ia.height
        const ctx = c.getContext("2d", { willReadFrequently: true })
        ctx.drawImage(ia, 0, 0); const da = ctx.getImageData(0, 0, c.width, c.height).data
        ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(ib, 0, 0); const db = ctx.getImageData(0, 0, c.width, c.height).data
        let worst = 0, over = 0
        for (let i = 0; i < da.length; i += 4) { const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])); worst = Math.max(worst, d); if (d > 3) over++ }
        return { worst, over }
      }, [`data:image/png;base64,${before.toString("base64")}`, `data:image/png;base64,${after.toString("base64")}`])
      // Within a few levels on a handful of edge pixels: the two canvases'
      // projections differ in their last float bits, so a sample at the very
      // edge of a triangle may land on the other side.
      assert(diff.worst <= 12 && diff.over <= 24, `${width}px ${id}: the lifted canvas's first frame is the stage's picture (worst ${diff.worst}, ${diff.over} pixels over 3 levels)`)
      // Escape zooms out and goes no further.
      const escape = await page.evaluate((id) => {
        const host = document.getElementById(id), t = host.printHang.test
        t.zoom(2, 100, 100)
        const before = window.escapes
        host.querySelector(".ph-hit").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
        t.advance(1)
        return { zoom: t.state().zoom.s, lifted: t.state().lifted, reached: window.escapes - before }
      }, id)
      assert(escape.zoom === 1 && !escape.lifted && escape.reached === 0, `${width}px ${id}: Escape zooms out and goes no further (${JSON.stringify(escape)})`)
      console.log(`PASS ${width}px ${id}: the first lifted frame at 1× is the stage's picture (worst ${diff.worst} levels); Escape zooms out only`)
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}px: no sideways scroll`)
    await page.screenshot({ path: join(output, `hang-${width}.png`), fullPage: false })
    // Destroy leaves nothing behind.
    const left = await page.evaluate(() => { for (const engine of Object.values(window.engines)) engine.destroy(); return document.querySelectorAll(".ph-stage, .ph-lift").length + Object.keys(window.engines).filter((id) => document.getElementById(id).printHang).length })
    assert.equal(left, 0, `${width}px: destroy removes the stage, the layer and the public instance`)
    assert.deepEqual(errors, [], `${width}px: no console errors`)
    console.log(`PASS ${width}px: no sideways scroll, nothing left after destroy, no console errors`)
    await page.close()
  }

  // Reduced motion: nothing turns; the scene still zooms, at once.
  {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: "reduce" })
    await open(page)
    await ready(page, "hohhot-badge-lanyard")
    const r = await page.evaluate(() => {
      const host = document.getElementById("hohhot-badge-lanyard"), t = host.printHang.test, ph = host.printHang
      const box = host.querySelector(".ph-hit")
      const p = t.project(ph.scene.badges[0].body.toWorld([0, 0, 0]))
      const rect = box.getBoundingClientRect()
      box.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 7, pointerType: "mouse", button: 0, clientX: rect.left + p[0], clientY: rect.top + p[1] }))
      box.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 7, pointerType: "mouse", clientX: rect.left + p[0] + 120, clientY: rect.top + p[1] }))
      box.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 7, pointerType: "mouse", clientX: rect.left + p[0] + 120, clientY: rect.top + p[1] }))
      return { reduced: t.state().reduced, twist: t.state().scene[0].twist, awake: t.state().awake }
    })
    assert(r.reduced && r.twist === 0 && !r.awake, `reduced motion: a drag turns nothing (${JSON.stringify(r)})`)
    await ready(page, "hohhot-banners")
    const pole = await page.evaluate(() => { const t = document.getElementById("hohhot-banners").printHang.test; t.advance(3); return t.state() })
    assert(pole.scene.angle === 0 && !pole.awake, `reduced motion: the pole does not turn on its own (${JSON.stringify(pole.scene)})`)
    console.log("PASS reduced motion: a drag turns nothing; the pole does not turn on its own")
    await page.close()
  }

  // WebGL unavailable: a note where the model would be, no errors.
  {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.addInitScript(() => { const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === "webgl2" ? null : original.call(this, type, ...rest) } })
    await open(page)
    const notes = await page.evaluate(() => [...document.querySelectorAll(".ph-fallback")].length)
    assert.equal(notes, 3, "WebGL unavailable: each stage says the model could not load")
    assert.deepEqual(errors, [], "WebGL unavailable: no errors")
    console.log("PASS WebGL unavailable: a note in each stage, no errors")
    await page.close()
  }
} finally {
  await browser.close()
}

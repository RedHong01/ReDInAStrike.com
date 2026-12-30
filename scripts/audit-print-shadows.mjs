// The shadows of the print mockups (src/print-paper-shaders.js, print-hang-shaders.js).
//
//   npm run audit:print-shadows
//   AUDIT_GPU=1 npm run audit:print-shadows      on the real GPU, much faster
//
// - A page in the air throws the shadow a ray tracer says it throws: a booklet of
//   blank paper against seven pictures from Blender's Cycles
//   (scripts/shadow-reference; make them again if the light or the leaf changes).
// - The same shadow is as dark on the table as on the page it runs off.
// - It is clear where the paper touches and soft where the paper is high up.
// - No lines in a soft edge, no rings round the book, nothing cut by the canvas.
// - A corner that has only come up a little throws no edge of its own.
// - The hanging badges: a smooth outline, and no grey frame where the stage ends.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"
import { bookLayout, heightOf, leafLoose, leafPose, leafPoint, restingBend, lightRays, shadowField, softBox, studioLight, CAST_START, GUTTER, KEY_RAYS, ROOM_RAYS } from "../src/print-paper-model.js"
import { paperStocks, printPublications } from "../src/print-mockup-data.js"
import { poses, view } from "./shadow-reference/poses.mjs"

/* ---------------- the rays ---------------- */
{
  assert(255 % KEY_RAYS === 0 && 255 % ROOM_RAYS === 0, "Every ray adds a whole level to an 8-bit mask")
  for (const softness of [0, 0.6, 1]) {
    const { direction } = studioLight({ light: -0.52, lightElevation: 55 }, [1, 1, 1]), rays = lightRays(direction, softBox(softness))
    assert(rays.length === (KEY_RAYS + ROOM_RAYS) * 2 && rays.every(Number.isFinite), "A ray for every instance")
    const mean = [0, 1].map((k) => Array.from({ length: KEY_RAYS }, (_, i) => rays[i * 2 + k]).reduce((a, b) => a + b) / KEY_RAYS)
    assert(Math.hypot(mean[0] + direction[0] / direction[2], mean[1] + direction[1] / direction[2]) < 0.04, "The soft box stands where the key light is")
    const room = [0, 1].map((k) => Array.from({ length: ROOM_RAYS }, (_, i) => rays[(KEY_RAYS + i) * 2 + k] / Math.hypot(1, rays[(KEY_RAYS + i) * 2], rays[(KEY_RAYS + i) * 2 + 1])).reduce((a, b) => a + b) / ROOM_RAYS)
    assert(Math.hypot(...room) < 0.03, "The room's light comes from all round alike")
  }
  // A page lying in its book throws nothing: it is never so far off its bed, as the shader reckons it, that a ray counts.
  let worst = 0, turns = 0
  for (const book of Object.values(printPublications)) for (const stock of new Set([paperStocks[book.stock], ...(book.versions || []).map((v) => paperStocks[v.stock] || paperStocks[book.stock])])) {
    const layout = bookLayout(book, { ...stock }, stock), aspect = book.aspect, field = shadowField(lightRays(studioLight({ light: -0.52, lightElevation: 55 }, [1, 1, 1]).direction, softBox(0.6)), aspect)
    for (let spread = 0; spread <= layout.maxSpread; spread++) for (const direction of [1, -1]) {
      if (spread + direction < 0 || spread + direction > layout.maxSpread) continue
      const { leaf } = layout.scene(spread, { direction }), mech = layout.mechanicsFor(leaf.leafIndex), p = [0, 0, 0]
      const pose = (theta, bend = 0) => leafPose({ theta, bend, aspect, mech, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1, lies0: leaf.lies0, lies1: leaf.lies1 })
      for (const [theta, base, rise, lies] of [[0, leaf.base0, leaf.rise0, leaf.lies0], [Math.PI, leaf.base1, leaf.rise1, leaf.lies1]]) {
        assert.equal(leafLoose(pose(theta), leaf), 0, "A page lying in its pile belongs to it")
        for (let i = 0; i <= 60; i++) { leafPoint(pose(theta), i / 60, 0, p); const t = 1 - Math.min(Math.abs(p[0]) / GUTTER, 1); worst = Math.max(worst, p[2] - (lies ? heightOf(lies, Math.abs(p[0])) : base + rise * (1 - t ** 3))) }
      }
      assert.equal(leafLoose(pose(1.9, restingBend(1.9, mech)), leaf), 1, "A page standing up does not")
      for (let theta = 0.1; theta < 3.1; theta += 0.3) for (const y of [-aspect / 2, aspect / 2]) { leafPoint(pose(theta, restingBend(theta, mech)), 1, y, p); assert([0, 1].every((k) => p[k] > field.min[k] && p[k] < field.min[k] + field.size[k]), "The mask holds the whole page"); turns++ }
    }
  }
  assert(worst < CAST_START * 0.75, `A resting page is no higher off its bed than ${worst.toFixed(5)}`)
  console.log(`PASS rays: ${KEY_RAYS} of the soft box and ${ROOM_RAYS} of the room, evenly spread; a resting page throws nothing (${worst.toFixed(5)} page widths off its bed, ${CAST_START} before a ray counts); ${turns} places inside the mask`)
}

/* ---------------- the pictures ---------------- */
const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const bundle = async (entry, globalName) => (await build({ entryPoints: [entry], bundle: true, format: "iife", globalName, write: false, target: "es2022" })).outputFiles[0].text
const inline = async (path, type) => `data:${type};base64,${(await readFile(path)).toString("base64")}`
const [book, hang, css, hangCss] = await Promise.all([bundle("src/print-mockup.js", "PrintMockup"), bundle("src/print-hang.js", "PrintHang"), readFile("src/print-mockup.css", "utf8"), readFile("src/print-hang.css", "utf8")])
const truth = Object.fromEntries(await Promise.all(poses.map(async ({ name }) => [name, await inline(new URL(`./shadow-reference/${name}.png`, import.meta.url), "image/png")])))
const html = `<!doctype html><meta charset="utf-8"><style>${css}${hangCss}body{margin:0;background:#fff}#lead{padding:0 32px;margin-top:300px;--pm-lead-height:${view.stage[1]}px}#wall{position:relative;width:700px;height:640px;margin:900px auto 200px}</style><section id="lead"><div id="host"></div></section><div id="wall"></div><script>${book.replaceAll("</script", "<\\/script")}</script><script>${hang.replaceAll("</script", "<\\/script")}</script>`
const browser = await playwright.chromium.launch(process.env.AUDIT_GPU ? { args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] } : {})
try {
  const page = await browser.newPage({ viewport: { width: view.stage[0] + 64, height: 1200 } }), errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.route("**/*", async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === "/") return route.fulfill({ contentType: "text/html; charset=utf-8", body: html })
    try { return route.fulfill({ body: await readFile(join("public", pathname)) }) } catch { return route.fulfill({ status: 404, body: "" }) }
  })
  await page.goto("http://print-shadows.test/")
  const seen = await page.evaluate(async ({ poses, truth, view }) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const sheet = Object.assign(document.createElement("canvas"), { width: 8, height: 8 }), pen = sheet.getContext("2d")
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, 8, 8)
    const blank = { src: sheet.toDataURL(), alt: "" }, paper = { ...PrintMockup.printPublications.pitchfork, pages: Array.from({ length: 20 }, () => blank) }
    const engine = PrintMockup.mountPrintMockup(document.getElementById("host"), paper, { mode: "embed", start: 3, bleed: document.getElementById("lead") })
    for (let i = 0; i < 1500 && !(engine.getState().ready && engine.getDiagnostics()?.pendingTextures === 0); i++) await wait(20)
    if (engine.getState().renderer !== "webgl") throw new Error("The shaders did not compile")
    engine.configure({ showThrough: 0, grain: 0, inkGloss: 0, roughness: 1 })
    const A = paper.aspect, { test } = engine, glass = document.querySelector(".pm-canvas"), TINT = 0.983 // the green of the bond
    // The engine's picture over white, the same window as the reference's, in green (0..1 of a sheet lying flat).
    const [W, H] = view.size, flat = Object.assign(document.createElement("canvas"), { width: W, height: H }), on = flat.getContext("2d", { willReadFrequently: true })
    const place = (point) => { const s = test.stage(), p = test.project(point); return [p[0] - s.width / 2 + W / 2, p[1] - s.height / 2 + H / 2] }
    const shoot = () => {
      const { overscan } = test.canvas(), s = test.stage()
      on.fillStyle = "#fff"; on.fillRect(0, 0, W, H)
      test.renderNow()
      on.drawImage(glass, W / 2 - s.width / 2 - overscan.left * s.width, H / 2 - s.height / 2 - overscan.top * s.height, test.canvas().width, test.canvas().height)
      return on.getImageData(0, 0, W, H).data
    }
    const pose = (direction, theta, more = {}) => { test.clear(); test.pose({ direction, theta, grip: [0.97, -A * 0.32], ...more }) }
    const out = { errors: {}, steps: 0, rings: 0 }

    // Against the ray tracer.
    let sum = 0, count = 0
    for (const { name, direction, theta } of poses) {
      const picture = new Image(); picture.src = truth[name]; await picture.decode()
      const theirs = Object.assign(document.createElement("canvas"), { width: W, height: H }), t = theirs.getContext("2d")
      t.drawImage(picture, 0, 0, W, H)
      const there = t.getImageData(0, 0, W, H).data
      pose(direction, theta); const here = shoot()
      let s = 0, n = 0
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
        const i = (y * W + x) * 4 + 1, a = there[i], b = Math.min(255, here[i] / TINT)
        if (Math.min(a, b) > 249) continue
        s += Math.abs(a - b); n++
      }
      out.errors[name] = s / n; sum += s; count += n
    }
    out.error = sum / count

    // Off the page's foot and on over the table.
    pose(1, 2); let data = shoot()
    const at = ([x, y]) => { const i = (Math.round(y) * W + Math.round(x)) * 4 + 1; return data[i] }
    out.foot = [0.58, 0.64, 0.7].map((x) => [at(place([x, -A / 2 + 0.03, 0.02])) / TINT, at(place([x, -A / 2 - 0.09, 0]))])

    // How wide the soft edge is, along the page, from full shadow to none: near the spine's head, where the leaf has only just left the paper, and where it is high.
    pose(1, 2.5); data = shoot()
    const across = (y) => { const row = []; for (let x = 0.012; x < 0.95; x += 0.002) row.push(at(place([x, y, 0.02])) / 255 / TINT); const dark = Math.min(...row), rise = (k) => row.findIndex((v, i) => i > row.indexOf(dark) && v > dark + (1 - dark) * k) * 0.002; return { soft: rise(0.9) - rise(0.1) } }
    out.near = across(A / 2 - 0.05); out.high = across(-A / 4)
    out.dark = at(place([0.09, -A / 4, 0.02])) / 255 / TINT // clear of the binding's own shade

    // From pixel to pixel inside the soft edges, away from the paper's own edges.
    const steps = (from, to) => { const a = place(from), b = place(to), n = Math.hypot(b[0] - a[0], b[1] - a[1]); let last = null, worst = 0; for (let k = 0; k <= n; k++) { const v = at([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); if (last !== null) worst = Math.max(worst, Math.abs(v - last)); last = v } return worst }
    pose(1, 2); data = shoot()
    out.steps = Math.max(steps([0.62, -0.1, 0.02], [0.96, -0.1, 0.02]), steps([0.62, -A / 2 - 0.12, 0], [1.2, -A / 2 - 0.12, 0]), steps([0.75, -A / 2 - 0.1, 0], [0.75, -A / 2 - 0.42, 0]))

    // Nothing of a shadow reaches the canvas's edge.
    out.edge = 0
    for (const [direction, theta] of [[1, 0.6], [1, 1.2], [1, 1.8], [1, 2.6], [-1, 0.8], [-1, 1.6], [-1, 2.4]]) {
      pose(direction, theta)
      for (const [x, y, w, h] of [[0, 0, glass.width, 1], [0, glass.height - 1, glass.width, 1], [0, 0, 1, glass.height], [glass.width - 1, 0, 1, glass.height]]) { const line = test.probe(x, y, w, h); for (let i = 3; i < line.length; i += 4) out.edge = Math.max(out.edge, line[i]) }
    }

    // A corner lifted under a pointer: its shadow on the table stays as soft as the book's.
    const beside = () => Math.max(steps([0.8, -A / 2 - 0.045, 0], [0.8, -A / 2 - 0.16, 0]), steps([1.05, -0.3, 0], [1.2, -0.3, 0]))
    test.clear(); data = shoot(); out.atRest = beside()
    pose(1, 0.09); data = shoot(); out.lifted = beside()
    engine.destroy()

    // The badges, turned and still.
    const wall = document.getElementById("wall"); wall.scrollIntoView({ block: "center" })
    const badges = PrintHang.mountHangMockup(wall, PrintHang.hangScenes["hohhot-badge-cord"]), hung = wall.printHang
    for (let i = 0; i < 900 && !hung.test.state().ready; i++) await wait(20)
    // Dropped and come to rest, whatever the clock of a busy machine says; then turned, one of them.
    if (hung.test.entrance() !== "rest") { hung.test.drop(); hung.test.advance(12) }
    hung.test.rest(); hung.test.press(210, 330); hung.test.move(300, 330); hung.test.advance(0.5)
    const image = new Image(); image.src = hung.test.snapshot(); await image.decode()
    const shot = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }), q = shot.getContext("2d")
    q.drawImage(image, 0, 0)
    const px = q.getImageData(0, 0, shot.width, shot.height).data, alpha = (x, y) => px[(Math.round(y) * shot.width + Math.round(x)) * 4 + 3]
    const box = wall.getBoundingClientRect(), c = hung.canvas.getBoundingClientRect(), k = shot.width / c.width, L = (box.left - c.left) * k, T = (box.top - c.top) * k, R = L + box.width * k, B = T + box.height * k
    out.frame = 0
    for (let y = T + 4; y < B - 2; y += 2) out.frame = Math.max(out.frame, alpha(L + 1, y), alpha(R - 2, y))
    for (let x = L + 2; x < R - 2; x += 2) out.frame = Math.max(out.frame, alpha(x, B - 2))
    out.wallDark = 0; out.wallSteps = 0
    // Up from the stage's foot to just under each badge.
    for (let x = L; x < R; x += 7) {
      const column = []
      for (let y = B - 2; y > T + (B - T) * 0.6; y--) { const a = alpha(x, y); if (a > 200) { column.length = Math.max(0, column.length - 3); break } column.push(a) }
      column.forEach((a, i) => { out.wallDark = Math.max(out.wallDark, a); if (i) out.wallSteps = Math.max(out.wallSteps, Math.abs(a - column[i - 1])) })
    }
    badges?.destroy?.()
    return out
  }, { poses, truth, view })
  assert.deepEqual(errors, [])
  const list = Object.entries(seen.errors).map(([name, e]) => `${name} ${e.toFixed(1)}`).join(", ")
  assert(seen.error < 9.5 && Object.values(seen.errors).every((e) => e < 15), `The shadows are those of the ray tracer (levels apart: ${list}; ${seen.error.toFixed(1)} in all)`)
  console.log(`PASS against the ray tracer: ${seen.error.toFixed(1)} levels of 255 apart on average (${list})`)
  assert(seen.foot.every(([page, table]) => Math.abs(page - table) < 16), `A shadow goes on over the table as dark as it was on the page (${JSON.stringify(seen.foot.map((v) => v.map(Math.round)))})`)
  assert(seen.near.soft < 0.09 && seen.high.soft > seen.near.soft * 1.7, `Clear near the paper, soft high up (${seen.near.soft.toFixed(3)} and ${seen.high.soft.toFixed(3)} page widths)`)
  assert(seen.dark > 0.6 && seen.dark < 0.8, `Neither black nor faint (${seen.dark.toFixed(2)} of a lit page)`)
  console.log(`PASS page and table: ${seen.foot.map(([a, b]) => `${Math.round(a)}/${Math.round(b)}`).join(", ")}; the soft edge is ${(seen.near.soft * 100).toFixed(1)} % of a page wide near the paper and ${(seen.high.soft * 100).toFixed(1)} % high up`)
  assert(seen.steps <= 3, `No lines in a soft edge (${seen.steps} levels from pixel to pixel)`)
  assert(seen.edge <= 1, `Nothing is cut by the canvas (${seen.edge})`)
  assert(seen.lifted <= seen.atRest + 3, `A corner lifted a little throws no edge of its own (${seen.atRest} levels at rest, ${seen.lifted} lifted)`)
  console.log(`PASS soft edges: at most ${seen.steps} levels from pixel to pixel, ${seen.edge} at the canvas's edge; beside a lifted corner ${seen.lifted}, at rest ${seen.atRest}`)
  assert(seen.frame <= 1, `The badges' stage has no frame (${seen.frame})`)
  assert(seen.wallDark > 25 && seen.wallSteps <= 6, `The badges' shadows are smooth (${seen.wallSteps} levels from pixel to pixel, ${seen.wallDark} at the darkest)`)
  console.log(`PASS badges: no grey at the stage's edge, at most ${seen.wallSteps} levels from pixel to pixel under them`)
} finally { await browser.close() }

// The shadows of the OFF SCREEN fold (src/print-fold-light.js).
//
//   npm run audit:print-fold-light                     about a minute
//   node scripts/audit-print-fold-light.mjs --only=rays,gaps,lines,held,jumps,same,calm
//
// rays   what the shaders say of the light, against a ray tracer (scripts/shadow-reference/rays.mjs):
//        the poster in a hand, the sheets in the air, the stack, the pages going over; and the red
//        light that comes through bare film
// gaps   between pages that go over close to each other, place by place on what one sees of them: no
//        light where the rays say it is dark, nor the other way round
// lines  no line and no edge in a shadow that is clearer than the height it falls from allows,
//        neither in its shape nor in the red light
// held   the poster in a hand as a visitor pulls it, much bent: its shadow begins at the paper, with no
//        bright line between them; it turns red little by little as the paper comes off the table;
//        and its soft end falls off evenly, with no rings, neither of light and dark nor of pink and grey
// jumps  walked through in small steps, the light never changes all at once: no page, no pile and
//        no way of reckoning it comes in with a step; and wherever something in the reckoning is
//        switched, the picture just before is the picture just after
// same   the same moment is the same picture, to the last bit, wherever one comes from
// calm   every program is built while the poster lies still, and that draws nothing
//
// It opens the site at http://127.0.0.1:5173 (BASE=… for another), on the real GPU.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import { COLUMNS, ROWS } from "../src/print-fold-model.js"
import { softBox, studioLight } from "../src/print-paper-model.js"
import { graphicsCard } from "./graphics-card.mjs"
import { free, trace } from "./shadow-reference/rays.mjs"

const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",") || null, base = process.env.BASE || "http://127.0.0.1:5173", root = new URL("..", import.meta.url)
const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const browser = await playwright.chromium.launch({ args: ["--force-color-profile=srgb", ...graphicsCard] })

// The same programs, made to draw the light alone: red, how much of the soft box is seen; green, of
// the room; blue, what one looks at (nothing: the table). bare: as the ray tracer has it, with
// sheets nothing gets through or bounces off, and without the site's own rules for loose paper. film:
// the sheets are bare film instead, and red is how much of the red light arrives. low: green is how
// soft the shadow there is by right (a 64th of 255 for every pixel), from how high the lowest thing
// hangs that throws one (the small picture tells the paper so where it holds the room's light).
async function lightAlone({ bare, low = false, film = false }) {
  const files = await Promise.all(["renderer", "light"].map((n) => readFile(new URL(`src/print-fold-${n}.js`, root), "utf8")))
  const put = (i, from, to) => { assert.equal(files[i].split(from).length, 2, `the audit no longer finds its place: ${from.slice(0, 70)}`); files[i] = files[i].replace(from, () => to) }
  put(0, "c = filmShade(silver, behind, plies, n, front, shaded(light.xy).xyy, shaded(light.zw).xyy);", "float nl = dot(n, uLight); o = vec4(1.0 - (1.0 - light.y) * clamp(nl * 3.0, 0.0, 1.0), light.w, (20.0 + 4.0 * float(uSelf * 8 + (vS.x < 0.0 ? 4 : 0) + (front ? 2 : 0) + (nl > 0.0 ? 1 : 0))) / 255.0, 1.0); return;")
  put(0, "    if (staples.length) {\n", "    if (0) {\n"); put(0, "this.lines(frame.tracks,", "this.lines([],"); put(0, "    if (live > 0) { gl.disable", "    if (0) { gl.disable")
  put(1, "  vec3 lit = mix(vec3(1.0), srgb(", "  { o = vec4(keyLight(vP, vFrom.x, -1, 0).y, vRoom.y * roomLight(vP, vec3(0.0, 0.0, 1.0), vFrom.y).y, 0.0, 1.0); return; }\n  vec3 lit = mix(vec3(1.0), srgb(")
  if (bare) {
    put(0, "1.0 - (1.0 - light.y) * clamp(nl * 3.0, 0.0, 1.0)", "nl > 0.0 ? light.y : 0.0")
    if (film) { put(1, "float clear(int k, vec2 at, float lod) {\n", "float clear(int k, vec2 at, float lod) {\n  if (true) return 1.0;\n"); put(0, "nl > 0.0 ? light.y : 0.0", "nl > 0.0 ? light.x : 0.0"); put(1, "keyLight(vP, vFrom.x, -1, 0).y, vRoom.y", "keyLight(vP, vFrom.x, -1, 0).x, vRoom.y") } else put(1, "pass[0], (pass[1] + pass[2]) / 2])", "0, 0])")
    put(1, "const vec2 DARK = vec2(0.7, 0.1);", "const vec2 DARK = vec2(1.0);"); put(1, 'const float LOOSE = ${place === "table" || place === "whole" ? "1.0" : "0.0"};', "const float LOOSE = 0.0;"); put(1, "this.wires = Math.min(4, staples.length) * 6", "this.wires = 0"); put(1, "0.7 - 0.6 * smooth(Math.sign(bend) * faces / 0.4)", "1")
  }
  if (low) {
    const soft = "vec3 ux = dFdx(vP), uy = dFdy(vP); float px = 0.28 * LOW / max(max(length(ux), length(uy)), 1e-6);", seen = "if (c > 0.01) LOW = min(LOW, at.z); if (c2 > 0.01) LOW = min(LOW, at2.z);", of = film ? "x" : "y"
    put(0, `float nl = dot(n, uLight); o = vec4(nl > 0.0 ? light.${of} : 0.0, light.w,`, `float nl = dot(n, uLight); ${soft} o = vec4(1.0 - (1.0 - light.${of}) * clamp(nl * 3.0, 0.0, 1.0), clamp(px / 64.0, 0.0, 1.0),`)
    put(1, `{ o = vec4(keyLight(vP, vFrom.x, -1, 0).${of}, vRoom.y * roomLight(vP, vec3(0.0, 0.0, 1.0), vFrom.y).y, 0.0, 1.0); return; }`, `{ float key = keyLight(vP, vFrom.x, -1, 0).${of}; ${soft} o = vec4(key, clamp(px / 64.0, 0.0, 1.0), 0.0, 1.0); return; }`)
    put(1, "// What a sheet stands in front of is a box, in shares of the light", "float LOW = 9.0;\n// What a sheet stands in front of is a box, in shares of the light")
    put(1, " if (c2 <= 0.0) return c;\n", ` ${seen} if (c2 <= 0.0) return c;\n`); put(1, "float both = max(c.x + c.y - all_, 0.0); c -= ", `float both = max(c.x + c.y - all_, 0.0); ${seen.replace("c >", "c.x >").replace("c2 >", "c.y >")} c -= `)
    put(1, "o = vec4(1.0, 1.0, keyLight(vT, uAsks[vTile.x], vTile.x, -1));", "vec2 key = keyLight(vT, uAsks[vTile.x], vTile.x, -1); o = vec4(LOW, 1.0, key);"); put(1, "vTile.y, vV), 1.0, 1.0);", "vTile.y, vV), 1.0, 1.0); o.x = LOW;"); put(1, "gl.colorMask(false, false, true, true)", "gl.colorMask(true, false, true, true)"); put(1, "vS).zw * light.zw;", "vS).zw * light.zw; LOW = min(LOW, seen_.x);")
  }
  return { "print-fold-renderer.js": files[0], "print-fold-light.js": files[1] }
}
async function open({ swap = {}, dpr = 1 } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr }), page = await context.newPage(), errors = []
  page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (m) => { if (m.type() === "error" || /GL_INVALID|WebGL/.test(m.text())) errors.push(m.text()) })
  for (const [name, body] of Object.entries(swap)) await context.route(new RegExp(`/src/${name.replace(".", "\\.")}(\\?|$)`), (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body }))
  await page.goto(`${base}/off-screen`); await page.waitForFunction(() => document.querySelector("[data-print-fold]")?.dataset.state === "live", null, { timeout: 60000 })
  // S: screens of the play. moment: "6.6", so many of them, or "h:phi:theta:bend:spin", the poster in
  // a hand: the way it comes up, how far round (degrees), how much bent, how much askew (degrees).
  await page.evaluate(async () => {
    const { SCREENS, at } = await import("/src/print-fold-play.js"), test = window.test = document.querySelector("[data-print-fold]").printFold.test; test.keep(true); test.pose(0.02)
    const { view } = test.state(), renderer = test.renderer(), gl = renderer.gl, turned = (d) => d * Math.PI / 180
    window.frame = (moment) => { const [, phi, theta, bend, spin = 0] = moment.split(":"), hand = moment[0] === "h" ? { side: [1, 1], to: [Math.cos(turned(phi)), Math.sin(turned(phi))], theta: turned(theta), bend: +bend, spin: turned(spin) } : null; return at(hand ? 0 : moment / SCREENS, view, { hand }) }
    // the picture at such a moment, from its lower left corner
    window.picture = (moment) => { const f = window.frame(moment), { drawingBufferWidth: w, drawingBufferHeight: h } = gl, px = new Uint8Array(w * h * 4); renderer.render(f, { land: view.land }); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return { px, w, h, f } }
  })
  await page.waitForTimeout(300)
  return { page, close: async () => { assert.deepEqual(errors, [], "nothing is complained of"); await context.close() } }
}

const parts = {
  /* ---------- against the ray tracer ---------- */
  async rays() {
    const { page, close } = await open({ swap: await lightAlone({ bare: true }) }), light = studioLight({ light: -0.52, lightElevation: 55 }, [1, 1, 1]).direction, done = [], wrong = []
    // The levels (of 255) the two may be apart, as a root mean square: the table's soft box and its
    // room; the sheets' the same, the first weighed by how steeply it falls there. (A little more for
    // the pages since they curl as they are turned: wide and soft, and nowhere to be seen as such. More again
    // since they bend as film does and not as paper, 30 Dec: under the foot of a page our shadow is the lighter one.)
    for (const [moment, ...most] of [["h:0:50:0.87", 3, 3, 2, 4], ["h:180:50:0.87", 3, 3, 4, 4], ["h:0:107:1.34", 3, 3, 3, 2], ["h:-12:112:1.33", 3, 4, 3, 2], ["h:20:60:0.95:18", 3, 4, 4, 4], ["h:155:179.4:0.012", 3, 3, 3, 3], ["h:25:1.2:0.01:8", 3, 3, 3, 3], ["3.17", 3, 3, 3, 3], ["3.4", 3, 3, 3, 3], ["3.53", 4, 4, 4, 5], ["4.18", 4, 4, 4, 7], ["4.3", 4, 4, 8, 8], ["5.5", 3, 4, 5, 5], ["6.6", 3, 3, 6, 6], ["8.54", 2, 2, 13, 7], ["9.4", 2, 2, 4, 7], ["10.3", 2, 2, 3, 7], ["10.78", 2, 3, 2, 7], ["12.04", 4, 4, 9, 9], ["12.12", 4, 4, 9, 8], ["12.2", 4, 3, 8, 8], ["12.32", 4, 3, 8, 8], ["12.5", 3, 3, 10, 7]]) {
      const { sheets, vp, eye, px, w, h } = await page.evaluate((moment) => { const { px, w, h, f } = window.picture(moment); let s = ""; for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode(...px.subarray(i, i + 32768)); return { sheets: f.sheets.map((s) => Array.from(s.v, (x) => +x.toFixed(6))), vp: [...f.camera.vp], eye: f.camera.eye, px: btoa(s), w, h } }, moment)
      const got = Buffer.from(px, "base64"), step = 14, places = await trace({ sheets, columns: COLUMNS, rows: ROWS, vp, eye, floor: -0.018, light, radius: softBox(0.6), width: w, height: h, step }), on = new Map(places.map(([x, y, k]) => [`${x},${y}`, k]))
      const apart = [[], [], [], []]
      for (const [x, y, sheet, key, room, falls] of places) {
        // not where an edge runs between two of them
        if ([[step, 0], [-step, 0], [0, step], [0, -step]].some(([a, b]) => (on.get(`${x + a},${y + b}`) ?? sheet) !== sheet)) continue
        const i = ((h - 1 - y) * w + x) * 4, bare = got[i + 3] === 0, paper = got[i + 2] > 10; if (paper !== sheet >= 0) continue
        const off = [(bare ? 255 : got[i]) - key * 255, (bare ? 255 : got[i + 1]) - room * 255]
        if (paper) apart[2].push(off[0] * Math.max(0, falls) / light[2]), apart[3].push(off[1]); else apart[0].push(off[0]), apart[1].push(off[1])
      }
      const rms = apart.map((a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / Math.max(1, a.length))), names = ["the soft box on the table", "the room on the table", "the soft box on the sheets", "the room on the sheets"]
      rms.forEach((v, i) => { if (v >= most[i]) wrong.push(`${moment}: ${names[i]} by ${v.toFixed(1)} levels (${most[i]} may be)`) }); done.push(`${moment} ${rms.map((v) => v.toFixed(1)).join("/")}`)
    }
    await close()
    // The red light through bare film, on the table: as much of it as gets through every ply on its way.
    const red = await open({ swap: await lightAlone({ bare: true, film: true }) }), film = await red.page.evaluate(() => window.test.renderer().pass[0]), through = []
    for (const [moment, most] of [["h:0:15:0.28", 2], ["h:0:35:0.6", 2], ["h:180:23:0.4:20", 2], ["h:0:85:1.2", 4], ["3.2", 2.5], ["3.55", 2.5], ["4.3", 2]]) {
      const { sheets, vp, eye, px, w, h } = await red.page.evaluate((moment) => { const { px, w, h, f } = window.picture(moment); let s = ""; for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode(...px.subarray(i, i + 32768)); return { sheets: f.sheets.map((s) => Array.from(s.v, (x) => +x.toFixed(6))), vp: [...f.camera.vp], eye: f.camera.eye, px: btoa(s), w, h } }, moment)
      const got = Buffer.from(px, "base64"), places = await trace({ sheets, columns: COLUMNS, rows: ROWS, vp, eye, floor: -0.018, light, radius: softBox(0.6), width: w, height: h, room: 1, film }), off = []
      for (const [x, y, sheet, , , , arrives] of places) { const i = ((h - 1 - y) * w + x) * 4, bare = got[i + 3] === 0; if (sheet < 0 && got[i + 2] <= 10 && (!bare || arrives < 0.999)) off.push((bare ? 255 : got[i]) - arrives * 255) }
      const v = Math.sqrt(off.reduce((s, x) => s + x * x, 0) / Math.max(1, off.length)); if (v >= most) wrong.push(`${moment}: the red light on the table by ${v.toFixed(1)} levels (${most} may be)`); through.push(`${moment} ${v.toFixed(1)}`)
    }
    await red.close(); assert(!wrong.length, `off the ray tracer's: ${wrong.join("; ")}  (all: ${done.join(", ")}; red: ${through.join(", ")})`)
    console.log(`PASS rays: table and sheets, soft box and room, in levels of 255 off the ray tracer's: ${done.join(", ")}; the red light through bare film, where there is shadow: ${through.join(", ")}`)
  },

  /* ---------- between the pages ---------- */
  // A page that another stands edge on over has the soft box from the small picture (ROOMF). Where
  // they are a hair apart the lines cannot tell a gap of light from an edge as good as touching, so
  // the picture is asked place by place (not at the crease and the binding), as far as one sees it.
  async gaps() {
    const { page, close } = await open({ swap: await lightAlone({ bare: true }) }), light = studioLight({ light: -0.52, lightElevation: 55 }, [1, 1, 1]).direction, moments = [8.54, 9, 9.44, 9.92, 10.38, 10.84, ...Array.from({ length: 16 }, (_, i) => 12 + i * 0.036)], wrong = []; let many = 0
    for (const moment of moments) {
      const { small, sheets, eye, box } = await page.evaluate((moment) => {
        const { f } = window.picture(String(moment)), l = window.test.renderer().light, gl = l.gl, px = new Float32Array(512 * 384 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, l.rooms); gl.readPixels(0, 0, 512, 384, gl.RGBA, gl.FLOAT, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        return { small: Array.from(l.at.uSmall.slice(0, 6)), sheets: f.sheets.map((s) => Array.from(s.v)), eye: f.camera.eye, box: Array.from({ length: 512 * 384 }, (_, i) => +px[i * 4 + 3].toFixed(3)) }
      }, moment)
      const places = [], ours = []
      sheets.forEach((v, k) => { if (small[k] === 1) for (const half of [0, 1]) for (let r = 0; r <= ROWS; r += 2) for (let c = 1; c < COLUMNS / 2; c++) {
        const i = (r * (COLUMNS + 1) + c + half * COLUMNS / 2) * 8, s = v[i + 6]; if (1 - Math.abs(s) < 0.06 || Math.abs(s) < 0.02) continue
        const tile = k * 4 + half * 2, x = (tile & 7) * 64 + 1.5 + 60 * (half ? s : 1 + s), y = (tile >> 3) * 128 + 1.5 + 124 * r / ROWS, X = Math.floor(x), Y = Math.floor(y), at = (a, b) => box[(Y + b) * 512 + X + a], p = x - X, q = y - Y
        places.push(v.slice(i, i + 6)); ours.push([(at(0, 0) * (1 - p) + at(1, 0) * p) * (1 - q) + (at(0, 1) * (1 - p) + at(1, 1) * p) * q, `sheet ${k}, ${s.toFixed(2)} across and ${(r / ROWS).toFixed(2)} up`])
      } })
      const off = (await free({ sheets, columns: COLUMNS, rows: ROWS, eye, light, radius: softBox(0.6), places })).flatMap((v, i) => { const falls = places[i].slice(3).reduce((s, x, j) => s + x * light[j], 0) / light[2]; if (v < 0 || falls <= 0) return []; many++; const d = (ours[i][0] - v) * falls; return Math.abs(d) > 0.3 ? [[d, ours[i][1]]] : [] })
      if (off.length > 1) wrong.push(`${moment.toFixed(3)}: ${off.length} places, ${off.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0].map((v) => (typeof v === "number" ? `${Math.abs(v * 255).toFixed(0)} levels too ${v > 0 ? "light" : "dark"}` : v)).join(" at ")}`)
    }
    await close(); assert(!wrong.length, wrong.join("; ")); console.log(`PASS gaps: ${many} places on what one sees of the pages, at ${moments.length} moments, as light as the rays say, to a third`)
  },

  /* ---------- no lines ---------- */
  // An edge is as soft as it hangs high. Where the light bends quicker than that between places two
  // pixels apart, along the picture or down it, there is a line. Not looked at: the table close to
  // where paper comes down to it, and what is as good as touching.
  async lines() {
    const shape = await lightAlone({ bare: true, low: true }), red = await lightAlone({ bare: true, low: true, film: true }), wrong = []
    const look = async (name, moments, swap = shape) => {
      const { page, close } = await open({ swap })
      const found = await page.evaluate((moments) => moments.flatMap((moment) => {
        const { px: d, w, h, f } = window.picture(moment), near = new Uint8Array(w * h); let many = 0, worst = 0, at = ""
        for (const { v } of f.sheets) for (let i = 0; i < v.length; i += 8) if (v[i + 2] < 0.12) { const [X, Y] = f.camera.project([v[i], v[i + 1], -0.018]).map(Math.round); for (let y = Math.max(0, Y - 16); y < Math.min(h, Y + 16); y++) near.fill(1, (h - 1 - y) * w + Math.max(0, X - 16), (h - 1 - y) * w + Math.max(0, Math.min(w, X + 16))) }
        for (let y = 7; y < h - 7; y++) for (let x = 7; x < w - 7; x++) {
          const i = (y * w + x) * 4, id = d[i + 2]; if (!d[i + 3] || (!id && near[y * w + x]) || d[i + 1] < 20) continue
          for (const s of [4, w * 4]) {
            let soft = d[i + 1], same = true
            for (let q = 1; q <= 6 && same; q++) for (const o of [q * s, -q * s]) { if (d[i + o + 2] !== id || d[i + o + 3] !== 255) { same = false; break } if (d[i + o + 1] < soft) soft = d[i + o + 1] }
            if (!same || soft < 20) continue
            const off = Math.abs(2 * d[i] - d[i - 2 * s] - d[i + 2 * s]) - 0.5 * Math.abs(2 * d[i] - d[i - 6 * s] - d[i + 6 * s]) - 4 - 2350 / (soft / 4) ** 2
            if (off > 0) { many++; if (off > worst) { worst = off; at = `${x}, ${h - 1 - y} on ${id ? `sheet ${(id - 20) / 4 >> 3}` : "the table"}` } }
          }
        }
        return many > 40 ? [`${moment}: ${many} pixels, ${worst.toFixed(0)} levels at ${at}`] : []
      }), moments)
      await close(); wrong.push(...found.length ? [`${name}, ${found.length} of ${moments.length} moments: ${found.slice(0, 3).join("; ")}`] : []); return `${moments.length} of ${name}`
    }
    const from = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => (a + (b - a) * i / n).toFixed(4)), turn = (phi, spin = 0) => Array.from({ length: 20 }, (_, i) => { const d = 6 + i * 8.6, q = d / 180; return `h:${phi}:${d.toFixed(1)}:${Math.min(d * Math.PI / 180, 1.112 * d * Math.PI / 180 * (1 - q * q)).toFixed(4)}:${spin}` })
    const bent = [-1.2, 178, 60, 25].flatMap((phi) => [60, 85, 100, 125, 138, 150].map((d) => `h:${phi}:${d}:${Math.min(d * Math.PI / 180, 1.6, (Math.PI - d * Math.PI / 180) * 1.7).toFixed(4)}`))
    const done = await Promise.all([look("the poster in a hand, also askew and much bent", [...turn(0), ...turn(140), ...turn(180, 20), ...bent]), look("the sheets being folded", from(2.76, 5.1, 130)), look("the stack and the pages", [...from(5.2, 10.98, 56), ...from(11.88, 12.66, 78)])])
    done.push(...await Promise.all([look("the red light under the poster", [...turn(0), ...turn(180, 20), ...bent], red), look("the red light under the sheets", from(2.76, 5.1, 80), red)]))
    assert(!wrong.length, `there is a line in the shadow of ${wrong.join("; of ")}`); console.log(`PASS lines: ${done.join(", ")}`)
  },

  /* ---------- in a hand ---------- */
  async held() {
    const { page, close } = await open({ dpr: 2 }), wrong = []
    // The page as it is seen: the picture laid over its grey. show: a pose in radians, "side:x:y:theta:bend".
    await page.evaluate(() => {
      const r = window.test.renderer(), gl = r.gl, { view } = window.test.state()
      window.seen = async (pose) => { const { at } = await import("/src/print-fold-play.js"), [side, x, y, theta, bend] = pose.split(":").map(Number), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); r.render(at(0, view, { hand: { side: [side, 1], to: [x, y], theta, bend } }), { land: view.land }); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return { w, h, level: (x, y, c) => { const i = ((h - 1 - y) * w + x) * 4; return Math.round(px[i + c] + (1 - px[i + 3] / 255) * 218) }, paper: (x, y) => px[((h - 1 - y) * w + x) * 4 + 3] === 255 } }
    })
    // Standing on its right edge, away from the light: outward from the paper no place may be lighter
    // than one a little further on, but for the first two pixels, which it shares with the table.
    for (const pose of ["1:0.99976:-0.0218:2.1902:1.4624", "1:0.99986:-0.0166:2.2524:1.4281", "1:0.99994:-0.0109:2.41:1.3152", "-1:0.9995:-0.0316:2.2483:1.4482", "1:0.9998:0.02:2.3:1.38"]) {
      const share = await page.evaluate(async (pose) => { const { w, h, level, paper } = await window.seen(pose); let bright = 0, rows = 0; for (let y = 60; y < h - 60; y += 9) { let x = w - 1; while (x > 0 && !paper(x, y)) x--; if (x < w * 0.3 || x > w - 60) continue; const near = Math.min(level(x + 3, y, 1), level(x + 4, y, 1)); let dark = 255; for (let q = 6; q < 40; q++) dark = Math.min(dark, level(x + q, y, 1)); if (dark > 200) continue; rows++; if (near - dark > 12) bright++ } return rows > 20 ? bright / rows : 1 }, pose)
      if (share > 0.1) wrong.push(`${pose}: a bright line beside the paper along ${(share * 100).toFixed(0)} % of its edge`)
    }
    // Pulled a few degrees askew that edge stands on one corner. Beside it, over 60 pixels, nothing may
    // break off: neither how dark the shadow is nor how red.
    const askew = [[1, 183, 1.3, 0.65], [-1, 184, 1.3, 0.65], [1, 175.9, 1.516, 0.688], [-1, 186, 1.5, 0.644], [1, -2, 1.9, 0.8], [-1, 2, 2.2, 1.6], [-1, -8.9, 2.118, 1.23], [1, 4, 1.9, 1.4]].map(([side, way, theta, bend]) => `${side}:${Math.cos(way * Math.PI / 180).toFixed(5)}:${Math.sin(way * Math.PI / 180).toFixed(5)}:${theta}:${bend}`)
    for (const pose of askew) {
      const [light, red] = await page.evaluate(async (pose) => {
        const { w, h, level, paper } = await window.seen(pose); let rows = 0, light = 0, red = 0
        for (let y = 80; y < h - 80; y += 12) {
          let x = w - 1; while (x > 0 && !paper(x, y)) x--; if (x < 40 || x > w - 80) continue
          const mean = (q, c) => (level(x + q, y - 2, c) + level(x + q, y - 1, c) + level(x + q, y, c) + level(x + q, y + 1, c) + level(x + q, y + 2, c)) / 5, g = [], r = []; for (let q = 2; q < 70; q++) { g.push(mean(q, 1)); r.push(mean(q, 0) - g.at(-1)) } if (Math.min(...g) > 200) continue; rows++
          const breaks = (a, most) => a.some((v, q) => q >= 4 && q < 64 && Math.abs(a[q + 2] - v) - 0.5 * Math.abs(a[q + 4] - a[q - 2]) > most); if (breaks(g, 6)) light++; if (breaks(r, 4)) red++
        }
        return [light / Math.max(1, rows), red / Math.max(1, rows)]
      }, pose)
      if (light > 0.12) wrong.push(`${pose}: the shadow breaks off beside the paper along ${(light * 100).toFixed(0)} % of its edge`); if (red > 0.12) wrong.push(`${pose}: a stripe of another colour beside the paper along ${(red * 100).toFixed(0)} % of its edge`)
    }
    // Coming off the table: how much redder than grey the shadow beside it is, from one picture of a quick pull to the next.
    const red = await page.evaluate(async () => { const out = []; for (const pose of ["1:1:0:0.0271:0.0069", "1:1:0:0.0644:0.0103", "1:1:0:0.1:0.016", "1:1:0:0.137:0.024", "1:1:0:0.174:0.034", "1:1:0:0.211:0.045"]) { const { w, h, level, paper } = await window.seen(pose); let sum = 0, n = 0; for (let y = Math.round(h * 0.72); y < h * 0.86; y += 5) { let x = w - 1; while (x > 0 && !paper(x, y)) x--; for (let q = 5; q < 9; q++) { sum += level(x + q, y, 0) - level(x + q, y, 1); n++ } } out.push(sum / n) } return out })
    red.slice(1).forEach((v, i) => { if (v - red[i] > 22 || v < red[i] - 3) wrong.push(`the shadow beside the paper turns from ${red[i].toFixed(0)} to ${v.toFixed(0)} levels redder than grey in one picture`) })
    // The soft end: from one tall column of it to the next it falls about as much as round there. Where
    // it stands still for a while and then falls again, there is a ring.
    let still = 1
    for (const pose of ["1:0.99976:-0.0218:2.1902:1.4624", "1:1:0:0.9:0.8"]) {
      const dark = await page.evaluate(async (pose) => { const { w, h, level, paper } = await window.seen(pose), out = []; for (let x = Math.round(w * 0.56); x + 16 < w; x += 32) { let sum = 0, n = 0; for (let y = Math.round(h * 0.45); y < h * 0.6; y++) for (let q = 0; q < 16; q++) if (!paper(x + q, y)) { sum += 218 - level(x + q, y, 1); n++ } out.push(n ? sum / n : 99) } return out }, pose)
      const falls = dark.map((v, i) => v - dark[i + 1]); let least = 1; falls.forEach((v, i) => { if (dark[i] < 4.6 && dark[i] > 0.8) least = Math.min(least, v / Math.min(falls[i - 2], falls[i + 2])) })
      still = Math.min(still, least); if (least < 0.5) wrong.push(`${pose}: a ring in the soft end of the shadow, where it falls only ${(least * 100).toFixed(0)} % of what it does round there`)
    }
    await close(); assert(!wrong.length, wrong.join("; "))
    console.log(`PASS held: the shadow begins at the paper in five poses, and in eight more, pulled askew, nothing in it breaks off; it turns red by at most ${Math.max(...red.slice(1).map((v, i) => v - red[i])).toFixed(0)} levels from one picture to the next; its soft end falls evenly (never less than ${(still * 100).toFixed(0)} % of what it does round there)`)
  },

  /* ---------- nothing comes in with a step ---------- */
  // The picture in blocks of 10 × 10, each with the mean light on every sheet seen there; the
  // change of one step is set against that of the steps before and after. An edge that moves past
  // changes it too: only blocks that show as much of the sheet as before count, and the parts of
  // the play where the view goes in on a flat sheet are left out.
  async jumps() {
    const swap = await lightAlone({ bare: false })
    const walk = async (name, ...stretches) => {
      const { page, close } = await open({ swap }), found = []; let steps = 0
      for (const stretch of stretches) {
        const log = await page.evaluate((moments) => {
          const log = []; let was = null, count = null
          for (const moment of moments) {
            const { px, w, h } = window.picture(moment), B = 20, wide = Math.floor(w / B), tall = Math.floor(h / B), N = 49, sum = new Float64Array(wide * tall * N * 3)
            for (let y = 0; y < tall * B; y += 2) for (let x = 0; x < wide * B; x += 2) { const i = (y * w + x) * 4, id = px[i + 2] < 12 ? 0 : (px[i + 2] - 20) / 4 + 1; if (!Number.isInteger(id) || id >= N) continue; const k = ((y / B | 0) * wide + (x / B | 0)) * N + id, bare = px[i + 3] === 0; sum[k * 3] += bare ? 255 : px[i]; sum[k * 3 + 1] += bare ? 255 : px[i + 1]; sum[k * 3 + 2]++ }
            const now = new Float64Array(sum.length / 3 * 2), seen = new Float64Array(sum.length / 3); for (let k = 0; k < seen.length; k++) { const n = seen[k] = sum[k * 3 + 2]; if (n) { now[k * 2] = sum[k * 3] / n; now[k * 2 + 1] = sum[k * 3 + 1] / n } }
            if (was) { let most = 0, at = 0; for (let k = 0; k < seen.length; k++) if (seen[k] > 50 && count[k] > 50 && Math.abs(seen[k] - count[k]) < 20) for (const e of [0, 1]) { const d = Math.abs(now[k * 2 + e] - was[k * 2 + e]); if (d > most) { most = d; at = k * 2 + e } } const b = Math.floor(at / 2 / N), id = Math.floor(at / 2) % N; log.push([moment, most, `the ${at % 2 ? "room" : "soft box"} on ${id ? `sheet ${((id - 1) >> 3) + 1}` : "the table"} at ${b % wide * B + 10}, ${h - Math.floor(b / wide) * B - 10}`]) }
            was = now; count = seen
          }
          return log
        }, stretch)
        steps += log.length; found.push(...log.filter(([, d], i) => { const near = [...log.slice(Math.max(0, i - 6), i), ...log.slice(i + 1, i + 7)].map((x) => x[1]).sort((a, b) => a - b); return d > 24 && d > 3 * near[near.length >> 1] + 10 }))
      }
      await close()
      assert(!found.length, `${name}: the light jumps by ${found[0]?.[1].toFixed(0)} levels at ${found[0]?.[0]}: ${found[0]?.[2]}`)
      return `${steps} steps of ${name}`
    }
    const from = (a, b) => Array.from({ length: Math.round((b - a) * 120) + 1 }, (_, i) => (a + i / 120).toFixed(4)), turn = (phi) => Array.from({ length: 121 }, (_, i) => { const d = i * 1.5, q = d / 180; return `h:${phi}:${d}:${Math.min(d * Math.PI / 180, 1.112 * d * Math.PI / 180 * (1 - q * q)).toFixed(4)}` })
    const done = await Promise.all([walk("the poster coming up on the right, on the left and aslant", turn(0), turn(180), turn(140)), walk("the sheets on their way", from(2.8, 6.45)), walk("the pack and the pages", from(6.45, 7.6), from(8.32, 10.98), from(11.88, 12.64))])
    // What the reckoning switches (who is asked for a shadow where, what is hidden in the pile, how many
    // pieces, posts or strips a sheet is taken as): the table just before and just after, 20 × 20
    // pixels at a time; and on the paper, how many pixels change by eight levels or more.
    const { page, close } = await open(), [many, worst, when, what, spots, where] = await page.evaluate(() => {
      const r = window.test.renderer(), gl = r.gl, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, says = (t) => { window.picture(t); const l = r.light; return JSON.stringify([l.hidden, [...l.bits], [0, 1, 2, 3, 4, 5].map((k) => { const { key, wires } = l.on(k); return [key, wires] }), l.kin.map((m) => m && [m.flat, m.shut, m.edgeOn > 0, m.pieces.length, m.lies, m.up])]) }
      let many = 0, worst = 0, when = 0, what = "", spots = 0, where = 0, was = says("2.7")
      for (let i = 1; i <= 10.2 * 400; i++) {
        const t = 2.7 + i / 400, is = says(String(t)); if (is === was) continue
        let lo = t - 1 / 400, hi = t; for (let j = 0; j < 24; j++) { const mid = (lo + hi) / 2; if (says(String(mid)) === was) lo = mid; else hi = mid }
        const a = window.picture(String(lo)).px, b = window.picture(String(hi)).px, cells = new Float64Array(Math.ceil(W / 20) * Math.ceil(H / 20)); let on = 0; many++
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = (y * W + x) * 4; if (a[p + 3] < 255 && b[p + 3] < 255) cells[Math.floor(y / 20) * Math.ceil(W / 20) + Math.floor(x / 20)] += (a[p + 1] - 218 / 255 * a[p + 3]) - (b[p + 1] - 218 / 255 * b[p + 3]); else if (a[p + 3] === 255 && b[p + 3] === 255 && Math.max(Math.abs(a[p] - b[p]), Math.abs(a[p + 1] - b[p + 1])) >= 8) on++ }
        if (on > spots) { spots = on; where = hi }
        for (const c of cells) if (Math.abs(c) / 400 > worst) { worst = Math.abs(c) / 400; when = hi; const x = JSON.parse(was), y = JSON.parse(is); what = ["hidden", "pieces", "asked", "taken as"].filter((_, q) => JSON.stringify(x[q]) !== JSON.stringify(y[q])).join(", ") }
        was = is
      }
      return [many, worst, when, what, spots, where]
    })
    await close(); assert(worst < 3, `the table's shadow jumps by ${worst.toFixed(1)} levels at ${when.toFixed(4)}, where the reckoning is switched (${what})`); assert(spots < 120, `${spots} pixels on the paper jump by eight levels or more at ${where.toFixed(4)}, where the reckoning is switched`)
    console.log(`PASS jumps: ${done.join(", ")}; at ${many} switches in the reckoning the table changes by ${worst.toFixed(1)} levels at most, and on the paper ${spots} pixels by eight or more`)
  },

  /* ---------- one moment, one picture ---------- */
  async same() {
    const { page, close } = await open({ dpr: 2 })
    const off = await page.evaluate(() => { const moments = ["0", "3.4", "6.7", "8.54", "12.2", "h:140:60:0.9"], once = moments.map((m) => window.picture(m).px.slice()); for (const m of ["9.9", "h:0:120:1.2", "1.4", "5"]) window.picture(m); return moments.filter((m, i) => { const again = window.picture(m).px; return again.some((v, k) => v !== once[i][k]) }) })
    assert.deepEqual(off, [], "the same moment is the same picture"); await close(); console.log("PASS same: six moments drawn twice, with others between them, to the last bit")
  },

  /* ---------- at rest ---------- */
  async calm() {
    const { page, close } = await open()
    await page.evaluate(() => window.test.pose(null)); const left = () => page.evaluate(() => { const { toPrime, scrap } = window.test.renderer(); return toPrime ? toPrime.length + (scrap ? 1 : 0) : 99 })
    for (const end = Date.now() + 20000; await left() > 0;) { assert(Date.now() < end, `still not built: ${await left()}`); await page.waitForTimeout(100) }
    const drawn = await page.evaluate(async () => { const r = window.test.renderer(), was = r.render; let n = 0; r.render = function (...a) { n++; return was.apply(this, a) }; await new Promise((done) => setTimeout(done, 500)); r.render = was; return n })
    assert.equal(drawn, 0, "at rest nothing is drawn"); await close(); console.log("PASS calm: every program is built while the poster lies still, and nothing is drawn then")
  },
}

const names = Object.keys(parts).filter((name) => !only || only.includes(name)), failures = (only || []).filter((name) => !parts[name]).map((name) => `FAIL there is no part called ${name}`)
for (const name of names) await parts[name]().catch((error) => failures.push(`FAIL ${name}: ${error.message.split("\n")[0]}`))
await browser.close()
failures.forEach((line) => console.log(line))
process.exit(failures.length ? 1 : 0)

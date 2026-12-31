// OFF SCREEN's poster becomes its brochure by the scroll (src/print-fold.js).
//
//   npm run audit:print-fold                      everything, about a minute
//   node scripts/audit-print-fold.mjs --only=play,pages,thick,paper,land,near,hand,sizes,life,calm
//
// play   the play itself, in numbers: no sheet, staple, track or part of the plan jumps or is
//        suddenly there, neither the view nor a sheet changes its pace from one frame to the next,
//        and the plan does not look out through the cuts, whatever the size of the window
// pages  the brochure is turned to its last page: every page lies open once, in order, and is lit in
//        the plan, and only when it has closed on its back does the view leave the plan; and it comes
//        back to its front cover page by page, each as slowly as it went, one close after the other;
//        left open by the reader it goes with the scroll too: their pages lie, only the others turn
// thick  a folded leaf is two halves of 0.1 mm film: how far they stand apart, in millimetres, hanging and
//        on the way over, and that the one never comes through the other; the pile is a wedge, thin at the
//        cut edges and high at the folds, and a staple moves nothing but the strip it goes through
// paper  no sheet passes through another, however hard the page is scrolled
// sizes  on ten windows: the paper stays clear of the row of steps and of the words that
//        come up at the end, and the closed brochure lies where the live book does
// land   the last picture against the live book; the live book takes over and gives back,
//        also when it was left open; nothing is drawn at rest
// near   round the end: the closing brochure answers a press before it is the live book; the
//        live book keeps its keys, its enlarged page and its open page, whatever is scrolled
//        a little or turned; its arrows stay where they are; pages that come late are waited for
// hand   the poster turns over under a mouse and a finger, falls back, goes back by itself
// life   closing the project half way, another category, another size, a lost graphics card
// calm   without motion, without WebGL2, without its script, in a low window: the book alone,
//        as elsewhere
//
// It opens the site at http://127.0.0.1:5173 (BASE=… for another), on the real GPU.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { CLOSING, HANDS, LANDED, SCREENS, at } from "../src/print-fold-play.js"
import { COLUMNS, ROWS, sheetIndices } from "../src/print-fold-model.js"
import { STAPLES, STAPLE_LENGTH } from "../src/print-staples.js"
import { landing, printFolds } from "../src/print-fold.js"
import { graphicsCard } from "./graphics-card.mjs"

const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",") || null
const base = process.env.BASE || "http://127.0.0.1:5173", wait = (ms) => new Promise((done) => setTimeout(done, ms))
const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
let browser = null, met = null
// Direct3D (Windows) compiles the shaders for seconds when a browser meets them, the live book's and the bus shelter's
// longer than the film's; and a page that is closed meanwhile holds up all the others. None of that is asked here, so
// the browser meets all of them once beforehand.
async function meet() {
  const page = await (await browser).newPage({ viewport: { width: 1440, height: 900 } }); await page.goto(`${base}/off-screen`)
  await page.waitForFunction(() => document.querySelector("[data-print-fold]")?.dataset.state === "live" && document.querySelector("[data-print-mockup]")?.printMockup?.getState().ready, null, { timeout: 60000 })
  await page.evaluate(async () => { await (await import("/src/print-scene-renderer.js")).prepareScene() }); await page.close()
}
async function open(width, height, { dpr = 1, without = null, ...options } = {}, before = null) {
  browser ||= playwright.chromium.launch({ args: graphicsCard }); await (met ||= meet())
  const context = await (await browser).newContext({ viewport: { width, height }, deviceScaleFactor: dpr, ...options }), page = await context.newPage(), errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  if (before) await page.addInitScript(before)
  if (without) await page.route(without, (route) => route.abort())
  await page.goto(`${base}/off-screen`)
  await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 30000 })
  // to the moment p of the play (px: so many pixels further)
  const go = (p, px = 0) => page.evaluate(([p, px]) => {
    const h = document.querySelector(".pf"), s = h.querySelector(".pf-stage"), top = Number.parseFloat(getComputedStyle(s).top)
    scrollTo({ top: scrollY + h.getBoundingClientRect().top - top + p * (h.offsetHeight - s.offsetHeight) + px, behavior: "instant" })
  }, [p, px])
  const state = () => page.evaluate(() => { const h = document.querySelector("[data-print-fold]"); return { ...h?.printFold?.test.state(), shown: h?.dataset.state, over: h?.dataset.over } })
  const live = () => page.waitForFunction(() => document.querySelector("[data-print-fold]")?.dataset.state === "live", null, { timeout: 30000 })
  const until = async (test, what, ms = 6000) => { for (const end = Date.now() + ms; ;) { const s = await state(); if (test(s)) return s; assert(Date.now() < end, `${what}: ${JSON.stringify({ p: s.p, goal: s.goal, over: s.over, open: s.open, hand: s.hand })}`); await wait(50) } }
  return { page, errors, go, state, live, until, close: async () => { assert.deepEqual(errors, [], "no page errors"); await context.close() } }
}

// Where an edge of one sheet's net goes through the other sheet (null: nowhere). Beside the spine
// they are pressed into each other, where nobody sees it.
function crossing({ v: A }, { v: B }) {
  const G = 0.06, w = COLUMNS + 1, cells = new Map(), tri = sheetIndices(), point = (v, i) => [v[i * 8], v[i * 8 + 1], v[i * 8 + 2]], spine = (q) => Math.abs(q[0]) < 0.06
  const within = (list, visit) => { const [a, b] = [Math.min, Math.max].map((f) => [0, 1, 2].map((n) => Math.floor(f(...list.map((q) => q[n])) / G))); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) visit(`${x},${y},${z}`) }
  const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  for (let i = 0; i < tri.length; i += 3) { const T = [0, 1, 2].map((n) => point(B, tri[i + n])); if (!T.some(spine)) within(T, (id) => cells.has(id) ? cells.get(id).push(T) : cells.set(id, [T])) }
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLUMNS; c++) for (const to of [c < COLUMNS && r * w + c + 1, r < ROWS && (r + 1) * w + c]) {
    if (to === false) continue
    const p = point(A, r * w + c), q = point(A, to); if (spine(p) || spine(q)) continue
    let found = null
    within([p, q], (id) => { for (const [a, b, d] of found ? [] : cells.get(id) || []) {
      const way = less(q, p), e = less(b, a), f = less(d, a), h = cross(way, f), det = dot(e, h); if (Math.abs(det) < 1e-12) continue
      const s = less(p, a), u = dot(s, h) / det, k = cross(s, e), m = dot(way, k) / det, t = dot(f, k) / det
      if (u >= 0 && m >= 0 && u + m <= 1 && t >= 0 && t <= 1) found = p.map((x, n) => (x + way[n] * t).toFixed(2)).join(" ")
    } })
    if (found) return found
  }
  return null
}

const parts = {
  /* ---------- the play, in numbers ---------- */
  async play() {
    for (const [W, H, lead] of [[1440, 730, [1265, 700]], [390, 684, [354, 443]], [834, 1032, [760, 434]]]) {
      const view = { W, H, top: 0, stage: H - 56, land: landing({ width: lead[0], height: lead[1], above: 0 }, printFolds.offscreen) }
      // Where every thirteenth point is seen on the canvas (null: not on it).
      const seen = (p) => {
        const { sheets, camera, staples, tracks, plan, ink } = at(p, view, { wind: 0 }), out = [], add = (point) => { const [x, y] = point ? camera.project(point) : [-99, -99]; out.push(...(x > -4 && x < W + 4 && y > -4 && y < H + 4 ? [x, y] : [null, null])) }
        for (const s of sheets) for (let i = 0; i < s.v.length; i += 8 * 13) add([s.v[i], s.v[i + 1], s.v[i + 2]])
        for (const { y } of STAPLES.map((y) => ({ y }))) { const s = staples.find((s) => s.y === y), t = tracks.find(({ quad }) => Math.abs((quad[1] + quad[4]) / 2 - y) < 1e-6); add(s && [s.x, s.y, s.z]); add(t && t.quad.slice(0, 3)); add(t && t.quad.slice(6, 9)) }
        const [shown, reach, right, left, whole] = plan; for (const [x, y] of [[right, reach], [right, 1], [-left, reach], [0, reach]]) add(shown > 0 && [x, Math.min(y, reach), 0]) // its corners as they roll in
        // and its two long edges as they are drawn, once all of it can be seen
        const drawn = whole < 1 ? [] : [...ink.matchAll(/<path d="M(\S+) (\S+)L(\S+) (\S+)" stroke="currentColor" stroke-opacity="0\.80"/g)].slice(0, 2).flatMap((m) => m.slice(1, 5).map(Number))
        for (let i = 0; i < 8; i += 2) { const x = drawn[i], y = drawn[i + 1]; out.push(...(x > -4 && x < W + 4 && y > -4 && y < H + 4 ? [x, y] : [null, null])) }
        out.push(shown * 40); return out
      }
      // Between two moments nothing strays far from the straight way: where it does, half the
      // way is looked at, and half of that. What moves quickly strays a quarter as far each
      // time; what jumps strays as far however close one looks.
      let looks = 0, most = 0
      const between = (p0, a, p1, b, depth) => {
        const p = (p0 + p1) / 2, m = seen(p); looks++
        let off = 0; for (let i = 0; i < m.length; i++) if (a[i] !== null && b[i] !== null && m[i] !== null) off = Math.max(off, Math.abs(a[i] - 2 * m[i] + b[i]))
        if (off < 0.45) { most = Math.max(most, depth); return }
        assert(depth < 9, `${W}×${H}: something jumps by ${off.toFixed(2)} px at p ${p.toFixed(5)} (${(p * SCREENS).toFixed(3)} screens)`)
        between(p0, a, p, m, depth + 1); between(p, m, p1, b, depth + 1)
      }
      const N = 200; let before = seen(0); for (let n = 1; n <= N; n++) { const now = seen(n / N); between((n - 1) / N, before, n / N, now, 0); before = now }
      const a = seen(0.437), b = (seen(0.9), seen(0.1), seen(0.437)); assert.deepEqual(a, b, "the same moment is the same picture, from wherever one comes")
      const end = seen(1), still = seen(LANDED).map((v, i) => Math.abs(v - end[i])); assert(Math.max(...still) < 1.6, `at LANDED the brochure lies as good as still (${Math.max(...still).toFixed(2)} px)`)
      // And nothing is suddenly there: a staple and its track come from over the upper edge.
      const had = new Set()
      for (let t = 6.3; t < 7.95; t += 1 / 240) {
        const { staples, tracks, camera } = at(t / SCREENS, view), over = (x, y, z) => camera.project([x, y, z])[1] < 1
        for (const { x, y, z } of staples) if (!had.has(y)) { had.add(y); assert(over(x, y, z), `${W}×${H}: the staple at ${y.toFixed(2)} is suddenly there at ${t.toFixed(3)} screens`) }
        for (const { quad: [x, , , , y], ends } of tracks) assert(had.has(STAPLES.find((s) => Math.abs(s - STAPLE_LENGTH / 2 - y) < 1e-6)) || over(x, y, ends[1]), `${W}×${H}: a staple's track begins in mid-air at ${t.toFixed(3)} screens`)
      }
      assert.equal(had.size, 4)
      // Neither the view nor a sheet on its way changes its pace from one frame to the next, scrolled
      // through in 25 s. (Where the pack closes, a leaf goes at once with the one that comes down on it.)
      const pace = SCREENS / 25 / 60, tracks = Array.from({ length: 10 }, () => []); let worst = [0, 0]
      for (let t = 0; t < SCREENS; t += pace) {
        const { camera, sheets } = at(t / SCREENS, view, { wind: 0 }), middle = ({ v }) => { const m = [0, 0, 0]; for (let i = 0; i < v.length; i += 8) for (let k = 0; k < 3; k++) m[k] += v[i + k] * 8 / v.length; return m }
        ;[[0, 0, 0], [1, 1, 0], [1, -1, 0], [-1, 1, 0], ...sheets.map(middle)].forEach((q, i) => { const list = tracks[i]; list.push(camera.project(q)); const [a, b, c] = list.slice(-3); if (c) { const jerk = Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]); if (jerk > worst[0] && (i < 4 || t < 6.38)) worst = [jerk, t, i] } })
      }
      assert(worst[0] < 2.4, `${W}×${H}: ${worst[2] < 4 ? "the view" : `sheet ${worst[2] - 3}`} changes its pace by ${worst[0].toFixed(2)} px in one frame at ${worst[1].toFixed(2)} screens`)
      // Nothing of the plan looks out through the cuts before a sheet has left.
      for (let t = 1; t < 2.75; t += 0.05) assert.equal(at(t / SCREENS, view, { wind: 0 }).ink, "", `${W}×${H}: the plan is drawn under the sheets at ${t.toFixed(2)} screens`)
      console.log(`PASS play ${W}×${H}: nothing jumps or changes its pace at once (${worst[0].toFixed(2)} px), nothing is suddenly there (${looks} moments looked at)`)
    }
  },

  /* ---------- to the last page ---------- */
  async pages() {
    for (const [W, H, lead] of [[1440, 730, [1265, 700]], [390, 684, [354, 443]], [834, 1032, [760, 434]]]) {
      const view = { W, H, top: 0, stage: H - 56, land: landing({ width: lead[0], height: lead[1], above: 0 }, printFolds.offscreen) }, open = [], whole = at(8.6 / SCREENS, view).plan.slice(1, 4)
      for (let t = 8.29; t < SCREENS; t += 0.02) {
        const boxes = (t) => at(t / SCREENS, view).sheets.map(({ box }) => [...box]), then = boxes(t + 0.002), { sheets, ink, plan } = at(t / SCREENS, view)
        if (sheets.some(({ box }, k) => box.some((v, i) => Math.abs(v - then[k][i]) > 2e-4))) continue // something is on its way
        // the leaves on the left, the back of the last of them up; and the front of the next one, on the right
        const over = sheets.filter(({ box }) => box[0] + box[3] < 0).length, up = [over * 2 - 1, over * 2].filter((n) => n >= 0 && n < 12).join("|")
        if (open.at(-1)?.up !== up) open.push({ up, t, lit: [...ink.matchAll(/id="pf-lit(\d+)"/g)].map((m) => m[1]).join("|"), whole: whole.every((v, i) => Math.abs(plan[i + 1] - v) < 1e-6) })
      }
      const said = open.map(({ up }) => up).join(", "), turned = open.slice(0, 7)
      assert.equal(said, "0, 1|2, 3|4, 5|6, 7|8, 9|10, 11, 0", `${W}×${H}: the pages that lie open, one spread after the other, to the last page, and closed again`)
      // (Pages 5 and 6 are the two cells the brochure lies on.)
      // The way back: the last leaf first; each sets off when the one before it has hardly risen, takes as
      // long as it took to come, and all the while the paper keeps inside the window.
      const middle = (t) => at(t / SCREENS, view).sheets.map(({ v }) => { let z = 0; for (let i = 0; i < v.length; i += 8) z += v[i + 2]; return z / v.length * 8 }) // how high its middle is: on its way, it is up
      const flight = (from, to) => { const times = Array.from({ length: 6 }, () => []); for (let t = from; t < to; t += 0.004) middle(t).forEach((z, k) => { if (z > 0.06) times[k].push(t) }); return times.map((list) => [list[0], list.at(-1)]) }
      const there = flight(8.25, 11.05), back = flight(11.8, 12.7), order = [5, 4, 3, 2, 1, 0]
      order.forEach((k, i) => {
        const [a, b] = there[k], [c, d] = back[k], next = back[order[i + 1]]; assert(Math.abs((d - c) - (b - a)) < 0.05, `${W}×${H}: leaf ${k + 1} takes ${(d - c).toFixed(2)} screens to come back, and took ${(b - a).toFixed(2)} to go`)
        if (next) assert(next[0] - c > 0.04 && next[0] - c < 0.4 * (d - c), `${W}×${H}: leaf ${order[i + 1] + 1} sets off ${(next[0] - c).toFixed(2)} screens after leaf ${k + 1}, which is ${(d - c).toFixed(2)} on its way`)
      })
      // Closed on its back it lies just on its cell, and the pages under the last leaf have hardly stirred.
      const lies = at(11.03 / SCREENS, view).sheets.map(({ box }) => box); assert(lies.every((b) => Math.abs(b[0] + 1) < 0.012 && Math.abs(b[3]) < 0.006), `${W}×${H}: closed on its back it lies from ${lies[5][0].toFixed(3)} to ${lies[5][3].toFixed(3)}, its cell from -1 to 0`)
      // Left open on its n-th leaf, and the page goes up: those leaves lie on the left, the others are turned
      // over to them by the scroll alone, on the ways they take without a reader (so the paper goes no
      // higher and no quicker); where all of them are over it is the same picture, open or not.
      const points = (t, n) => { const f = at(t / SCREENS, view, { open: n ? { n, a: 1 } : null }); return f.sheets.map(({ v }) => { const out = []; for (let i = 0; i < v.length; i += 136) out.push(f.camera.project([v[i], v[i + 1], v[i + 2]])); return out }) }
      const apart = (a, b) => a.map((list, k) => Math.max(...list.map((q, i) => Math.hypot(q[0] - b[k][i][0], q[1] - b[k][i][1])))), high = (list) => Math.min(...list.flat().map((q) => q[1])), low = (list) => Math.max(...list.flat().map((q) => q[1]))
      const way = (n) => { let before = null, quick = 0, top = 1e9, foot = 0, held = 0, side = 1e9; for (let t = CLOSING + 1e-4; t <= SCREENS; t += 0.02) { const now = points(t, n); if (before) { const d = apart(before, now); quick = Math.max(quick, ...d); held = Math.max(held, ...d.slice(0, n)) } before = now; top = Math.min(top, high(now)); foot = Math.max(foot, low(now)); side = Math.min(side, ...now.flat().map((q) => Math.min(q[0], W - q[0]))) } return { quick, top, foot, held, side } }
      const alone = way(0)
      for (const n of [1, 3, 5, 6]) {
        const once = Math.max(...apart(points(CLOSING - 1e-6, n), points(CLOSING + 1e-6, n))), mine = way(n)
        assert(once < 0.05, `${W}×${H}: left open on ${n} it jumps ${once.toFixed(1)} px where it is given up`)
        assert(mine.quick < alone.quick * 1.15 && mine.top > alone.top - 6 && mine.foot < alone.foot + 6 && mine.side > 3, `${W}×${H}: left open on ${n}: ${JSON.stringify(mine)}, by itself ${JSON.stringify(alone)}`)
        // In the gutter one sees the page on the left, the one on the right or one on its way, never what is under them.
        for (let t = CLOSING + 0.06; t <= SCREENS && n < 6; t += 0.03) { const { sheets } = at(t / SCREENS, view, { open: { n, a: 1 } }), r = ROWS / 2; for (const x of [-0.034, -0.026, -0.018, -0.01, -0.002]) { let top = -1, who = -1; sheets.forEach(({ v }, k) => { for (let c = 0; c < COLUMNS; c++) { const i = (r * (COLUMNS + 1) + c) * 8, a = v[i], b = v[i + 8]; if (a !== b && (a - x) * (b - x) <= 0) { const z = v[i + 2] + (v[i + 10] - v[i + 2]) * (x - a) / (b - a); if (z > top) { top = z; who = k } } } }); const next = sheets.findIndex(({ v }) => { const i = (r * (COLUMNS + 1) + COLUMNS / 2) * 8; return v[i] > 0.9 }); assert(who < 0 || next < 0 || who <= next, `${W}×${H}: left open on ${n}, at ${t.toFixed(2)} screens leaf ${who + 1} looks out in the gutter, and ${next + 1} is the one that is open`) } }
        // and the staples, which are in the cover they have turned over, lie under what is seen there
        for (let t = CLOSING + 0.02; t <= SCREENS && n < 6; t += 0.05) { const { sheets, staples } = at(t / SCREENS, view, { open: { n, a: 1 } }); for (const s of staples) if (!s.rides) for (const x of [s.x - 0.0035, s.x, s.x + 0.0035]) { let top = -1; const r = Math.round((s.y + 1) / 2 * ROWS); for (const { v } of sheets) for (let c = 0; c < COLUMNS; c++) { const i = (r * (COLUMNS + 1) + c) * 8, a = v[i], b = v[i + 8]; if (a !== b && (a - x) * (b - x) <= 0) top = Math.max(top, v[i + 2] + (v[i + 10] - v[i + 2]) * (x - a) / (b - a)) } assert(s.z < top, `${W}×${H}: left open on ${n}, at ${t.toFixed(2)} screens a staple looks through the page over it (${s.z.toFixed(4)} over ${top.toFixed(4)})`) } }
        assert(mine.held < 0.25 * alone.quick, `${W}×${H}: left open on ${n}, their own pages stir: ${mine.held.toFixed(1)} px in a step`)
      }
      // As the cover comes down the staples are there and stay there: its strip goes in under them.
      let wire = 0; for (let t = 12.5; t <= 12.7; t += 0.002) { const { staples } = at(t / SCREENS, view), z = Math.min(...staples.map((s) => s.z)); assert(staples.length === 4 && z > wire - 1e-6, `${W}×${H}: at ${t.toFixed(3)} screens a staple goes under the cover (${z.toFixed(4)}, it was ${wire.toFixed(4)})`); wire = z }
      for (const { up, lit, t, whole } of turned) { assert.equal(lit, up === "5|6" ? "" : up, `${W}×${H}: what is lit in the plan at ${t.toFixed(2)} screens`); assert(whole || up === "0", `${W}×${H}: the plan is not all there at ${t.toFixed(2)} screens, with ${up} open`) }
    }
    console.log("PASS pages: the brochure is turned to its last page, every page lit in the whole plan, before the view goes on, and comes back page by page, one close after the other, none quicker than it went; left open, only the pages that are left turn, with the scroll; wide, on a phone and upright")
  },

  /* ---------- as thick as it is ---------- */
  // Red, 29 Dec 2026: two pages folded together looked as if they had no thickness. (print-fold-model.js, piled)
  async thick() {
    const MM = 139.7, view = { W: 1440, H: 730, top: 0, stage: 674, land: landing({ width: 1265, height: 700, above: 0 }, printFolds.offscreen) }, w = COLUMNS + 1, F = COLUMNS / 2, m = ROWS / 2, sheets = (t) => at(t / SCREENS, view, { wind: 0 }).sheets
    const place = ({ v }, c, r) => { const i = (r * w + c) * 8; return v.subarray(i, i + 6) }, gap = (s, c, r) => { const a = place(s, c, r), b = place(s, COLUMNS - c, r); return ((a[0] - b[0]) * a[3] + (a[1] - b[1]) * a[4] + (a[2] - b[2]) * a[5]) * MM } // from the front half to the back one
    const column = ({ v }, u) => { let c = 0; while (c < F - 1 && 1 + v[(c + 1) * 8 + 6] < u) c++; return c }, high = (s, u, r = m) => (place(s[0], column(s[0], u), r)[2] - place(s[5], COLUMNS - column(s[5], u), r)[2]) * MM // the whole pile, so far from the spine
    // (the play lends its nets out only until it is asked again)
    const mouths = sheets(6).map((s) => gap(s, 0, m)), said = (v) => v.toFixed(1), [at0, at1] = [0, 0.85].map((u) => high(sheets(7.06), u)), pinned = Math.round((STAPLES[1] + 1) / 2 * ROWS), [held, free, fold] = [[0.01, pinned], [0.01, m], [0.85, m]].map(([u, r]) => high(sheets(7.93), u, r)), under = Math.min(...sheets(7.93).map((s) => s.box[2])) * MM
    assert(mouths.every((v) => v > 6 && v < 12), `hanging, a leaf is open by ${mouths.map(said).join(", ")} mm`)
    assert(at1 > 6.5 && at1 < 9 && at0 > 1.2 && at0 < at1 / 2, `the loose pile is ${said(at0)} mm high at the spine and ${said(at1)} at the fold`)
    assert(held > 1.2 && held < 1.75 && free > held && free < at0 && Math.abs(fold - at1) < 0.3 && under < 0.3, `at a staple it is ${said(held)} mm thick (twelve times 0.1), between two ${said(free)}, at the fold ${said(fold)}, and ${said(under)} off the table`)
    let over = 0, least = 9, when = 0
    for (let t = 3.45; t < SCREENS; t += 0.02) for (const s of sheets(t)) if (s.closed >= 1) for (let r = 0; r <= ROWS; r += 3) for (let c = 0; c < F - 6; c += 2) { const v = gap(s, c, r); if (v < least) { least = v; when = t } if (t > 8.3 && v > over) over = v }
    assert(over > 2 && over < 4.5, `on the way over the halves of a page are ${said(over)} mm apart at most`); assert(least > 0, `the two halves of a leaf go through each other at ${when.toFixed(2)} screens`)
    console.log(`PASS thick: a leaf hangs open by ${mouths.map(said).join(", ")} mm; the loose pile is ${said(at0)} mm high at the spine and ${said(at1)} at the fold, at a staple ${said(held)}, between two ${said(free)}; a page on its way over up to ${said(over)}; no half comes through the other`)
  },

  /* ---------- paper is not passed through ---------- */
  // Seen from straight above, over the area two sheets share, one of them is the higher one
  // throughout, and stays so while they lie over each other. (How the sheets go depends only on
  // whether the window is wide or upright.) Once they are bound they are pressed into each other
  // along the spine, where nobody sees it: there the strip beside it is left out.
  async paper() {
    const G = 0.04, TOUCH = 2e-4, tri = sheetIndices()
    // the lowest and the highest point of a sheet over every point of a grid
    const raster = ({ v, box }) => {
      const x0 = Math.floor(box[0] / G), y0 = Math.floor(box[1] / G), nx = Math.ceil(box[3] / G) - x0 + 1, ny = Math.ceil(box[4] / G) - y0 + 1, lo = new Float32Array(nx * ny).fill(1e9), hi = new Float32Array(nx * ny).fill(-1e9)
      for (let i = 0; i < tri.length; i += 3) {
        const a = tri[i] * 8, b = tri[i + 1] * 8, c = tri[i + 2] * 8, ax = v[a] / G - x0, ay = v[a + 1] / G - y0, ux = v[b] / G - x0 - ax, uy = v[b + 1] / G - y0 - ay, wx = v[c] / G - x0 - ax, wy = v[c + 1] / G - y0 - ay, det = ux * wy - wx * uy
        if (Math.abs(det) < 1e-7) continue
        const X = Math.floor(ax + Math.max(0, ux, wx)), Y = Math.floor(ay + Math.max(0, uy, wy))
        for (let y = Math.ceil(ay + Math.min(0, uy, wy)); y <= Y; y++) for (let x = Math.ceil(ax + Math.min(0, ux, wx)); x <= X; x++) {
          const q = ((x - ax) * wy - wx * (y - ay)) / det, r = (ux * (y - ay) - (x - ax) * uy) / det; if (q < -1e-6 || r < -1e-6 || q + r > 1.000001) continue
          const z = v[a + 2] + q * (v[b + 2] - v[a + 2]) + r * (v[c + 2] - v[a + 2]), k = y * nx + x; if (z < lo[k]) lo[k] = z; if (z > hi[k]) hi[k] = z
        }
      }
      return { x0, y0, nx, ny, lo, hi }
    }
    // (n: left open by the reader on its n-th leaf, while the page goes up)
    for (const [W, H, lead] of [[1440, 730, [1265, 700]], [834, 1032, [760, 434]]]) for (const [wind, n] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, 3], [0, 5]]) {
      const view = { W, H, top: 0, stage: H - 56, land: landing({ width: lead[0], height: lead[1], above: 0 }, printFolds.offscreen) }, order = new Map()
      for (let t = n ? CLOSING + 0.01 : 2.7; t <= (n ? SCREENS : 12.7); t += t > 6.3 && t < 7.1 ? 1 / 120 : 1 / 40) {
        const { sheets } = at(t / SCREENS, view, { wind, open: n ? { n, a: 1 } : null }), maps = []
        for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
          const A = sheets[i].box, B = sheets[j].box, pair = i * 6 + j
          if (A[0] > B[3] || B[0] > A[3] || A[1] > B[4] || B[1] > A[4]) { order.delete(pair); continue }
          let over = 0, under = 0, through = 0, deep = 0; const bound = t > 7.08, p = maps[i] ||= raster(sheets[i]), q = maps[j] ||= raster(sheets[j])
          for (let y = Math.max(p.y0, q.y0); y < Math.min(p.y0 + p.ny, q.y0 + q.ny); y++) for (let x = Math.max(p.x0, q.x0); x < Math.min(p.x0 + p.nx, q.x0 + q.nx); x++) {
            const m = (y - p.y0) * p.nx + x - p.x0, n = (y - q.y0) * q.nx + x - q.x0; if (p.hi[m] < -1e8 || q.hi[n] < -1e8 || (bound && Math.abs(x * G) < 0.1)) continue
            const above = p.lo[m] - q.hi[n], below = q.lo[n] - p.hi[m]
            if (above > -TOUCH && below > -TOUCH) continue
            if (above > -TOUCH) over++; else if (below > -TOUCH) under++; else { through++; deep = Math.max(deep, Math.min(-above, -below)) }
          }
          if (!over && !under && !through) { order.delete(pair); continue }
          // Pages that stand and twist round each other: from above one may lie both over and under the
          // other. Then it is looked at whether any edge of the one goes through the other.
          if (t > 8.2 && (through || (over && under))) { const where = crossing(sheets[i], sheets[j]) || crossing(sheets[j], sheets[i]); assert(!where, `sheets ${i + 1} and ${j + 1} pass through each other at ${t.toFixed(2)} screens, at ${where}`); continue }
          const side = Math.sign(over - under), was = order.get(pair); if (side) order.set(pair, side)
          assert(!through && !(over && under) && !(side && was && side !== was && t < 8.2), `${W > H ? "wide" : "upright"}, wind ${wind}, open on ${n}: sheets ${i + 1} and ${j + 1} pass through each other at ${t.toFixed(2)} screens (p ${(t / SCREENS).toFixed(4)}; ${over} over, ${under} under, ${through} through, ${deep.toFixed(4)} deep)`)
        }
      }
    }
    // Nor does a staple look through a page that has gone over it: the wire stays under the lowest
    // of what lies there past the line the pages bend along.
    const view = { W: 1440, H: 730, top: 0, stage: 674, land: landing({ width: 1265, height: 700, above: 0 }, printFolds.offscreen) }, w = COLUMNS + 1
    // (Not while the last leaf has the binding with it, there and back: then they lie on the back cover.)
    for (let t = 8.6; t < 12.64; t += t > 10.58 && t < 12.26 ? 1.7 : 0.04) {
      const { sheets, staples } = at(t / SCREENS, view, { wind: 0 }); assert.equal(staples.length, 4)
      for (const { x, y, z } of staples) for (const { v } of sheets) for (let i = 0; i < v.length - 8; i += 8) {
        if ((i / 8) % w === COLUMNS || Math.abs(v[i + 1] - y) > STAPLE_LENGTH || Math.max(Math.abs(v[i + 6]), Math.abs(v[i + 14])) > 0.963) continue
        for (const X of [x - 0.0035, x, x + 0.0035]) { const f = (X - v[i]) / (v[i + 8] - v[i]); if (f >= 0 && f <= 1) { const gap = v[i + 2] + (v[i + 10] - v[i + 2]) * f - z - 0.0028; assert(gap > 0.001, `the staple at ${y.toFixed(2)} looks through the page over it at ${t.toFixed(2)} screens (${gap.toFixed(4)})`) } }
      }
    }
    for (let t = 10.62; t < SCREENS; t += 0.02) {
      const { sheets, staples } = at(t / SCREENS, view, { wind: 0 }), up = Math.max(...sheets.map(({ box }) => box[5]))
      assert(staples.length <= 4, `${staples.length} staples at ${t.toFixed(2)} screens`); if ((t > 11 && t < 11.84) || t > 12.7) assert(staples.length === 4 && staples.every(({ z }) => up - z < 0.02), `the four staples lie on the closed brochure at ${t.toFixed(2)} screens`)
    }
    console.log("PASS paper: no sheet passes through another, wide and upright, still and scrolled hard both ways, also with the book left open; no staple through a page")
  },

  /* ---------- ten windows ---------- */
  async sizes() {
    const windows = [[1440, 900], [1920, 1080], [2560, 1300], [1194, 834], [1024, 700], [834, 1194], [1080, 1920], [390, 844], [393, 659], [320, 568]]
    const one = async ([W, H]) => {
      const { page, live, go, until, close } = await open(W, H); await live()
      const found = await page.evaluate(async () => {
        const { lowest, SCREENS } = await import("/src/print-fold-play.js")
        const h = document.querySelector("[data-print-fold]"), t = h.printFold.test, { view } = t.state(), run = t.run(), row = document.querySelector(".pf-row"), words = [...document.querySelectorAll(".case-print-lead > [data-print-mockup] .pm-caption, .case-print-lead > [data-print-mockup]")][0]
        const f = h.getBoundingClientRect(), lead = document.querySelector(".pm-stage, .print-lead-stage").getBoundingClientRect(), comes = lead.bottom - f.top - run // the words under the book, once it lies there
        let close = Infinity, at = 0, out = 0, outAt = 0, high = Infinity, highAt = 0
        for (let n = 0; n <= 650; n++) {
          const p = n / 650, frame = t.frame(p), low = lowest(frame, view.H), rises = comes + (1 - p) * run
          if (rises < view.H && rises - low < close) { close = rises - low; at = p }
          if (p * SCREENS > 2.9) for (const s of frame.sheets) for (let i = 0; i < s.v.length; i += 8 * 13) { const [x, y] = frame.camera.project([s.v[i], s.v[i + 1], s.v[i + 2]]), off = Math.max(-x, x - view.W, -y); if (off > out) { out = off; outAt = p } }
          // (every point: the tip of a page that stands up is one of them alone)
          if (p * SCREENS > 2.9) { const m = frame.camera.vp; let most = -Infinity; for (const { v } of frame.sheets) for (let i = 0; i < v.length; i += 8) most = Math.max(most, (m[1] * v[i] + m[5] * v[i + 1] + m[9] * v[i + 2] + m[13]) / (m[3] * v[i] + m[7] * v[i + 1] + m[11] * v[i + 2] + m[15])); const y = (1 - most) / 2 * view.H - (view.top || 0); if (y < high) { high = y; highAt = p } }
        }
        // the row of steps, as it is painted, under the paper (or gone)
        let row_ = Infinity, rowAt = 0; const steps = document.querySelector(".pf-steps"), stageTop = document.querySelector(".pf-stage").getBoundingClientRect().top
        for (let n = 0; n <= 240; n++) { const p = n / 240; t.pose(p); const s = getComputedStyle(steps); if (s.visibility === "hidden" || Number(s.opacity) < 0.05) continue; const gap = steps.getBoundingClientRect().top - stageTop - lowest(t.frame(p), view.H); if (gap < row_) { row_ = gap; rowAt = p } }
        t.pose(null)
        return { close, at, out, outAt, high, highAt, row: row_, rowAt, words: row.scrollWidth - row.clientWidth, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, stage: view.height }
      })
      // and the live book itself, once it is there, against the last picture
      await go(1); await until((s) => s.over === "true", `${W}×${H}: the live book is there`, 15000)
      // (the closed cover's four corners, at the spine and at its outer edge)
      const apart = await page.evaluate(async () => { const { STRIP } = await import("/src/print-fold-model.js"), t = document.querySelector("[data-print-fold]").printFold.test, { view } = t.state(), end = t.frame(1), v = end.sheets[0].v, book = document.querySelector("[data-print-mockup]").printMockup.test, b = document.querySelector(".pm-stage").getBoundingClientRect(), s = document.querySelector(".pf-stage").getBoundingClientRect(); return Math.max(...[[0, 0], [24, 0], [0, 28], [24, 28]].map(([r, c]) => { const i = (r * 57 + c) * 8, mine = end.camera.project([v[i], v[i + 1], v[i + 2]]), theirs = book.project([v[i] + STRIP, v[i + 1], v[i + 2]]); return Math.hypot(mine[0] + s.left - theirs[0] - b.left, mine[1] + s.top - theirs[1] - b.top) })) })
      await close()
      assert(apart < 0.6, `${W}×${H}: the live book lies ${apart.toFixed(2)} px beside the last picture`)
      assert(found.row > 4, `${W}×${H}: the paper comes to within ${found.row.toFixed(1)} px of the row of steps at p ${found.rowAt.toFixed(3)}`)
      assert(found.close > 4, `${W}×${H}: the words that come up touch the paper (${found.close.toFixed(1)} px at p ${found.at.toFixed(3)})`)
      assert(found.out < 1, `${W}×${H}: the paper leaves the window by ${found.out.toFixed(1)} px at p ${found.outAt.toFixed(3)}`)
      assert(found.high > 8, `${W}×${H}: the paper comes to within ${found.high.toFixed(1)} px of the bar over it at p ${found.highAt.toFixed(3)}`)
      assert(found.words <= 0 && found.wide <= 0, `${W}×${H}: words past the edge`)
      return `${W}×${H} ${Number.isFinite(found.close) ? `${Math.round(found.close)} px` : "never near"}`
    }
    const done = []; for (let i = 0; i < windows.length; i += 5) done.push(...await Promise.all(windows.slice(i, i + 5).map(one)))
    console.log(`PASS sizes: the paper keeps clear of the bar over it and of the words that come up (${done.join(", ")})`)
  },

  /* ---------- the live book takes over ---------- */
  async land() {
    const { page, go, live, until, state, close } = await open(1440, 900, { dpr: 2 }); await live()
    const drawn = () => page.evaluate(async () => { const r = document.querySelector("[data-print-fold]").printFold.test.renderer(), was = r.render; let n = 0; r.render = function (...a) { n++; return was.apply(this, a) }; await new Promise((done) => setTimeout(done, 700)); r.render = was; return n })
    await go(0.45); await until((s) => s.p === s.goal && s.p > 0.4, "it comes to rest"); await wait(200)
    assert.equal(await drawn(), 0, "at rest nothing is drawn")
    await go(1); await until((s) => s.over === "true", "the live book takes over at the end", 12000); await wait(900)
    const shot = async () => (await page.screenshot({ clip: { x: 340, y: 176, width: 760, height: 690 } })).toString("base64"), keep = (on) => page.evaluate((on) => document.querySelector("[data-print-fold]").printFold.test.keep(on), on)
    // how far the two pictures are apart: levels a point, the share of points far apart, the tone
    const compare = async () => {
      const book = await shot(); await keep(true); await wait(300); const mine = await shot(); await keep(false); await until((s) => s.over === "true", "it takes over again")
      return page.evaluate(async (pair) => { const [a, b] = await Promise.all(pair.map(async (data) => { const i = new Image(); i.src = `data:image/png;base64,${data}`; await i.decode(); const c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }), pen = c.getContext("2d"); pen.drawImage(i, 0, 0); return pen.getImageData(0, 0, c.width, c.height).data })); let sum = 0, far = 0, tone = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); sum += d; tone += a[i] - b[i]; if (d > 24) far++ } const n = a.length / 4
        // how steep the steepest edges are, against the live book's: type as crisp as there
        const steep = (d) => { const list = []; for (let i = 0; i < d.length - 4; i += 4) list.push(Math.abs(d[i + 1] - d[i + 5])); return list.sort((x, y) => x - y)[Math.floor(list.length * 0.9975)] }
        // the gutter by itself, 30 px wide: a line or a staple there is few points, but it is seen
        const [w, h] = [1520, 1380], x0 = w / 2 - 30; let odd = 0; for (let y = 60; y < h - 100; y++) for (let x = x0; x < x0 + 60; x++) { const i = (y * w + x) * 4; if (Math.min(...[-1, 0, 1].map((d) => Math.abs(a[i + d * 4 + 1] - b[i + 1]))) > 56) odd++ }
        return { mean: sum / n, far: far / n, tone: Math.abs(tone / n), crisp: steep(b) / steep(a), gutter: odd / (60 * (h - 160)) } }, [book, mine])
    }
    // (Where the page comes to rest the two may lie half a pixel apart: the one rides with it, the other stands.)
    const apart = await compare(); assert(apart.mean < 2.4 && apart.far < 0.02 && apart.tone < 0.4 && apart.crisp > 0.85 && apart.crisp < 1.15, `the last picture is the live book's: ${JSON.stringify(apart)}`)
    // left open on its second leaf: the same again, and the reader keeps it
    const spread = () => page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.getState().spread), opened = (n) => page.waitForFunction((n) => { const s = document.querySelector("[data-print-mockup]").printMockup.getState(); return s.spread === n && !s.turning && !s.gliding }, n, { timeout: 12000 })
    for (const n of [1, 2]) { await page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.next()); await opened(n) } await wait(500)
    const wide = await compare(); assert(wide.mean < 7.5 && wide.far < 0.1 && wide.tone < 0.4 && wide.crisp > 0.85 && wide.crisp < 1.15, `and open: ${JSON.stringify(wide)}`); assert(wide.gutter < 0.0015, `nothing in its gutter that is not there: ${JSON.stringify(wide)}`); assert.equal(await spread(), 2, "lent back, it stays open")
    // turned to its last page, and closed on its back: the same picture too
    for (const n of [3, 4, 5, 6]) { await page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.next()); await opened(n) } await wait(500)
    const under = await compare(); assert(under.mean < 3 && under.far < 0.03 && under.tone < 0.6 && under.crisp > 0.85 && under.crisp < 1.15, `and on its back: ${JSON.stringify(under)}`); assert.equal(await spread(), 6, "lent back, it stays on its back")
    // Scrolled up a little and down again they have it back as they left it, and the words under it say so
    // all the while (30 px are so few that the page is at the end again at once). Turned round again and
    // again no page hangs in the air. Once the scroll has turned all the pages over to theirs it is the
    // play's own, and closed for the next time.
    const kept = async (n, up) => {
      await go(1, up); await until((s) => s.over === "false" && s.p === s.goal, "taken back"); await wait(500); const { open } = await state()
      assert(open.n === n && open.a === 1, `${-up} px up it is as they left it: ${JSON.stringify(open)}`); assert.equal(await spread(), n, "and so say the words under it"); assert.equal(await drawn(), 0, "at rest nothing is drawn")
      await go(1, 40); await until((s) => s.over === "true", `${-up} px up and down again it is there`, 9000); assert.equal(await spread(), n, "as it was")
    }
    const next = async (...list) => { for (const n of list) { await page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.next()); await opened(n) } await wait(500) }
    await kept(6, -30); await kept(6, -300)
    await go(1, -60); for (const by of [20, -30, 25, -40, 30]) { await page.evaluate((by) => scrollBy({ top: by, behavior: "instant" }), by); await wait(70) } await wait(600); { const { open } = await state(); assert(open.a === 0 || open.a === 1, `turned round again and again it lies: ${JSON.stringify(open)}`) }
    await go(0.9); await until((s) => s.p === s.goal && s.open.a === 0, "further up it is the play's own"); assert.equal(await spread(), 0, "and closed for the next time")
    await go(1); await until((s) => s.over === "true", "and there again", 9000); assert.equal(await spread(), 0); await next(1, 2); await kept(2, -60); await kept(2, -420)
    // Scrolling up, the picture is taken back before the page would carry the live book past its place.
    // Up to where all its pages are over it is theirs, and then the live book is closed.
    await go(1, 200); await wait(400)
    const late = await page.evaluate(async () => { const h = document.querySelector("[data-print-fold]"); let late = 0; for (let n = 0; n < 18; n++) { scrollBy({ top: -18, behavior: "instant" }); if (h.printFold.test.state().goal < 1 && h.dataset.over === "true") late++; await new Promise(requestAnimationFrame) } return late })
    assert.equal(late, 0, "in time"); await go(0.96); await until((s) => s.over === "false" && s.p === s.goal, "taken back"); assert.deepEqual([(await state()).open.n, await spread()], [2, 2], "still theirs"); await go(0.91); await until((s) => s.open.a === 0, "all its pages over"); assert.equal(await spread(), 0, "and closed for the next time")
    // Its buttons are up before it is there: asked for a page, the piece goes to its end first.
    // (Pressed from here: Playwright's own click would scroll the button into view before, far past
    // the end, and coming back up from there counts as a change of mind.)
    await go(1, -60); await until((s) => s.p === s.goal, "just before the end"); await page.locator('[data-print-mockup] [data-step="1"]').evaluate((button) => button.click()); assert.equal(await spread(), 0, "not yet"); await opened(1); assert.equal((await state()).over, "true", "there it is, and turns the page")
    // On paper, or as single sheets, it is something else: it fades, and is film and book again.
    await page.locator('[data-print-mockup] [data-version="paper"]').click(); await wait(900); await go(0.9); await until((s) => s.over === "false" && Math.abs(s.p - 0.9) < 1e-3, "taken back from paper"); await go(1); await until((s) => s.over === "true", "and there again", 9000)
    assert.deepEqual(await page.evaluate(() => { const s = document.querySelector("[data-print-mockup]").printMockup.getState(); return [s.variant, s.spread, s.whole] }), ["film", 0, true], "on film, closed, with all its pages")
    await go(0.5); await until((s) => Math.abs(s.p - 0.5) < 1e-3 && s.p === s.goal, "and back it goes"); assert.equal((await state()).over, "false")
    await close(); console.log(`PASS land: nothing drawn at rest; the last picture against the live book ${apart.mean.toFixed(2)} levels, its type ${(apart.crisp * 100).toFixed(0)} % as crisp, left open ${wide.mean.toFixed(2)}, on its back ${under.mean.toFixed(2)}; it takes over, gives back in time, keeps a book left open as long as it has pages to turn, and answers its buttons`)
  },

  /* ---------- the poster in a hand ---------- */
  async near() {
    const book = (page) => page.evaluate(() => { const s = document.querySelector("[data-print-mockup]").printMockup?.getState(); return s && { spread: s.spread, zoom: s.zoom.s, busy: s.turning || s.gliding } }), focus = (page) => page.evaluate(() => document.activeElement?.className ?? "")
    const opened = (page, n) => page.waitForFunction((n) => { const s = document.querySelector("[data-print-mockup]").printMockup?.getState(); return s?.spread === n && !s.turning && !s.gliding }, n, { timeout: 15000 })
    const mouse = async () => {
      const { page, go, live, until, state, close } = await open(1440, 900); await live()
      await go(1, -50); await until((s) => s.p === s.goal && s.p > 0.98, "just before the end"); assert.equal((await state()).over, "false", "just before the end")
      const [x, y] = await page.evaluate(() => { const r = document.querySelector(".pf-stage").getBoundingClientRect(); return [r.left + r.width / 2 + 60, r.top + r.height * 0.4] })
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 140, y + 4, { steps: 6 }); await page.mouse.up(); await opened(page, 1)
      assert.equal((await state()).over, "true", "pulled at, the closing brochure goes to its place and turns the page"); assert.equal(await page.evaluate(() => String(getSelection())), "", "and no words are marked")
      await page.mouse.click(x + 60, y); await opened(page, 2); await go(1, 26); await wait(400); await page.mouse.wheel(0, -10); await wait(700)
      assert.match(await focus(page), /pm-hit/, "lent back for a small scroll, the live book keeps the keys"); await page.keyboard.press("ArrowRight"); await opened(page, 3)
      // Left open and a little further up it still answers as there: the page on the left goes back, the one on the right goes over.
      for (const [dx, pull, n] of [[-220, 0, 2], [-220, 120, 1], [60, 0, 2], [60, -120, 3]]) {
        await go(1, -60); await until((s) => s.over === "false" && s.p === s.goal && s.open.stays, "taken back open"); await page.mouse.move(x + dx, y); await page.mouse.down(); if (pull) await page.mouse.move(x + dx + pull, y + 3, { steps: 6 }); await page.mouse.up(); await opened(page, n); assert.equal((await state()).over, "true", `a ${pull ? "pull" : "press"} ${dx < 0 ? "left" : "right"} of the binding turns to ${n}`)
      }
      // It has the keys then, and has them again after it was out of sight.
      for (const n of [4, 3]) { assert.match(await focus(page), /pm-hit/, "it has the keys"); await page.keyboard.press(n > 3 ? "ArrowRight" : "ArrowLeft"); await opened(page, n); await go(1, -90); await until((s) => s.over === "false" && s.p === s.goal, "out of sight"); await go(1, 2); await until((s) => s.over === "true", "and there again", 9000) }
      // The page goes up while a leaf is in the air: it counts as over, and is there when they come back.
      await go(1, 2); await wait(300); await page.locator('[data-print-mockup] [data-step="1"]').evaluate((button) => button.click()); await wait(160); await go(1, -60); { const { open } = await until((s) => s.over === "false" && s.p === s.goal, "taken back in the middle of a turn"); assert(open.n === 4 && open.a === 1, `a page in the air counts as over: ${JSON.stringify(open)}`) }
      await go(1, 2); await until((s) => s.over === "true", "and there again", 9000); assert.equal((await book(page)).spread, 4, "with that page over"); await page.mouse.click(x - 220, y); await opened(page, 3)
      // Enlarged: the pull to the head of the page, with its run-out, ends at the end of the stretch.
      await go(1, 10); await wait(400); await page.evaluate(([x, y]) => document.querySelector("[data-print-mockup]").printMockup.test.zoomAt(2, x, y), [x, y]); await wait(500); await page.mouse.move(x, y)
      // (with the times a trackpad would give them, however busy this machine is)
      const cdp = await page.context().newCDPSession(page), t0 = Date.now() / 1000
      await Promise.all([-40, -90, -120, -120, -100, -80, -60, -44, -30, -20, -12, -8, -5, -3, -2].map((deltaY, n) => cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY, timestamp: t0 + n * 0.016 }))); await wait(900)
      const kept = await book(page); assert((await state()).over === "true" && kept.spread === 3 && kept.zoom > 1.8, `enlarged, it is not taken away by the pull that shows its head: ${JSON.stringify(kept)}`)
      await wait(300); for (let n = 0; n < 6; n++) { await page.mouse.wheel(0, -60); await wait(20) } await until((s) => s.over === "false", "a new one goes back into the play")
      // Far away and back onto the end in one jump: it is there without another scroll.
      for (const [p, px] of [[0.1, 0], [1, 5000], [1, 2]]) { await go(p, px); await wait(700) } await until((s) => s.over === "true", "come from far away, the live book is there by itself", 9000); await close()
    }
    const phone = async () => {
      const { page, go, live, until, state, close } = await open(390, 844, { hasTouch: true, isMobile: true }); await live()
      await go(1, -40); await until((s) => s.p === s.goal && s.p > 0.98, "just before the end"); await page.touchscreen.tap(230, 400); await opened(page, 1); assert.equal((await state()).over, "true", "a tap on the closing brochure")
      await page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.next()); await opened(page, 2)
      // Turned on, it is folded back on itself. A finger that slips changes nothing; further up it lies open on
      // the same page, no larger than two pages fit, and they have it back on that page.
      await go(1, -20); await wait(600); assert.deepEqual([(await state()).over, (await book(page)).spread], ["true", 2], "a finger slips: it goes along with the page")
      await go(1, -110); const up = await until((s) => s.over === "false" && s.p === s.goal, "taken back"); assert(up.open.n === 2 && up.open.a === 1 && up.view.land.fold, `it lies open on their page: ${JSON.stringify(up.open)}`)
      const [left, right] = await page.evaluate(() => { const T = document.querySelector("[data-print-fold]").printFold.test, s = T.state(), f = T.frame(s.p, { open: s.open }); let l = 1e9, r = -1e9; for (const { v } of f.sheets) for (let i = 0; i < v.length; i += 8) { const [x] = f.camera.project([v[i], v[i + 1], v[i + 2]]); l = Math.min(l, x); r = Math.max(r, x) } return [l, s.view.W - r] })
      assert(left > 14 && right > 14, `both pages fit: ${left.toFixed(0)} and ${right.toFixed(0)} px beside them`); assert.equal((await book(page)).spread, 2, "and the words say so")
      await go(1, 4); await until((s) => s.over === "true", "and there again", 9000); assert.equal((await book(page)).spread, 2, "on their page")
      for (const [width, height, px] of [[844, 390, -60], [390, 844, 0]]) { await page.setViewportSize({ width, height }); await wait(1100); if (px) await page.evaluate((px) => scrollBy({ top: px, behavior: "instant" }), px); await wait(400) }
      await go(1, 4); await until((s) => s.over === "true", "turned and turned back, the live book is there", 9000); const { spread } = await book(page); await page.locator('[data-print-mockup] [data-step="1"]').click(); await opened(page, spread + 1); await close()
    }
    const tablet = async () => {
      for (const width of [768, 834, 980]) {
        const { page, go, live, until, close } = await open(width, 1194); await live(); await go(1, 20); await until((s) => s.over === "true", `${width} wide: the live book is there`, 12000)
        const arrow = () => page.evaluate(() => document.querySelector('[data-print-mockup] [data-step="1"]').getBoundingClientRect().top), before = await arrow()
        for (const n of [1, 2]) { await page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.next()); await opened(page, n); assert(Math.abs(await arrow() - before) < 1, `${width} wide, spread ${n}: the arrow stays under the finger`) } await close()
      }
    }
    // The live book's own pages come long after the play has come to rest at its end.
    const late = async () => {
      const { page, go, live, until, close } = await open(1200, 800, {}, () => { const old = window.fetch; window.fetch = async (...a) => { if (/booklets\/offscreen/.test(String(a[0]?.url || a[0]))) await new Promise((r) => setTimeout(r, 2500)); return old(...a) }; const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src"); Object.defineProperty(HTMLImageElement.prototype, "src", { ...src, set(v) { if (/booklets\/offscreen/.test(v)) setTimeout(() => src.set.call(this, v), 2500); else src.set.call(this, v) } }) })
      await live(); await go(1); await until((s) => s.over === "true", "the live book comes when its pages have", 15000); await close()
    }
    await Promise.all([mouse(), phone(), tablet(), late()]); console.log("PASS near: a press before the end is answered, keys, enlarged page and open page stay with the reader, the arrows stay in place, late pages are waited for")
  },

  async hand() {
    const mouse = async () => {
      const { page, go, live, until, state, close } = await open(1440, 900); await live()
      const hint = () => page.evaluate(() => { const h = document.querySelector(".pf-hint"), r = h.getBoundingClientRect(), s = getComputedStyle(h); return s.visibility === "visible" && Number(s.opacity || 1) > 0.95 && r.top > 0 && r.bottom <= innerHeight })
      assert(await hint(), "as the project opens, the hint is in sight")
      // As long as it says "drag to turn", it can be dragged; and the other way round.
      for (const [share, there] of [[0.9, true], [2.8, false]]) { await go(HANDS * share / SCREENS); await until((s) => s.p === s.goal, "it comes to rest"); await page.mouse.move(860, 420); await page.mouse.down(); await page.mouse.move(700, 430, { steps: 6 }); await wait(120); assert.deepEqual([await hint(), (await state()).hand.mode === "held"], [there, there], `at ${share} of the way: the hint, and the hand`); await page.mouse.up(); await until((s) => s.hand.mode === null, "it lies still") }
      await go(0); await until((s) => s.p < 2e-4 && s.p === s.goal && !s.hand.back, "at the start")
      const box = await page.locator(".pf-hit").boundingBox(), to = (x, y) => [box.x + box.width * (0.5 + x / 4), box.y + box.height * (0.5 - y / 6)]
      const drag = async (from, over, steps = 14) => { await page.mouse.move(...to(...from)); await page.mouse.down(); await page.mouse.move(...to(...over), { steps }); await wait(200) }
      await page.mouse.move(...to(1.95, 0.4)); await until((s) => s.hand.mode === "hover" && s.hand.theta > 0.02, "an edge lifts under the mouse")
      await drag([1.8, 0.4], [1.2, 0.4]); await page.mouse.up(); await until((s) => s.hand.mode === null, "a little way: it falls back"); assert.equal((await state()).hand.back, false, "a little way: it falls back")
      // the point that is held stays under the mouse
      await drag([1.8, 0.4], [0.3, 0.1]); await wait(500)
      const off = await page.evaluate(([px, py]) => { const t = document.querySelector("[data-print-fold]").printFold.test, f = t.frame(0, { hand: t.hand.pose() }), v = f.sheets[3].v, s = document.querySelector(".pf-stage").getBoundingClientRect(), { view } = t.state(); let near = null; for (let i = 0; i < v.length; i += 8) { const d = Math.hypot(v[i + 6] - 0.8, (v[i + 7] * 2 - 1 - 0.4)); if (!near || d < near[0]) near = [d, i] } const i = near[1], [x, y] = f.camera.project([v[i], v[i + 1], v[i + 2]]); return Math.hypot(x + s.left - px, y - view.top + s.top - py) }, to(0.3, 0.1))
      assert(off < 26, `the held point stays under the mouse (${off.toFixed(0)} px off)`); await page.mouse.move(...to(1.8, 0.4), { steps: 10 }); await wait(500); await page.mouse.up(); await until((s) => s.hand.mode === null, "taken back, it lies as it did"); assert.equal((await state()).hand.back, false, "taken back, it lies as it did")
      // pressed just inside its edge and let go outside, it does not hang on the mouse
      await page.mouse.move(...to(1.94, 0.4)); await page.mouse.down(); await page.mouse.move(...to(2.7, 0.4)); await page.mouse.up(); await page.mouse.move(...to(1, 0.4), { steps: 4 }); await wait(250); assert.notEqual((await state()).hand.mode, "held", "no button is down"); assert.equal((await state()).hand.back, false)
      // four quick drags, one after another: none is lost
      for (let n = 1; n <= 4; n++) { await drag([1.7, 0.3], [-1.3, 0.4], 8); assert.equal((await state()).hand.mode, "held", `quick drag ${n} takes it`); await page.mouse.up(); await wait(900) } await until((s) => s.hand.mode === null, "it lies still"); assert.equal((await state()).hand.back, false, "turned four times it lies face up")
      await drag([1.8, 0.4], [-1.2, 0.5]); await page.mouse.up(); await until((s) => s.hand.mode === null && s.hand.back, "past the middle it turns over")
      await page.mouse.click(...to(1, 0)); await until((s) => s.hand.mode === null && !s.hand.back, "a click turns it back")
      await drag([0.2, -2.8], [0.2, 1.5]); await page.mouse.up(); await until((s) => s.hand.mode === null, "up and down it only lifts"); assert.equal((await state()).hand.back, false, "up and down it only lifts")
      await page.locator(".pf-hit").focus(); await page.keyboard.press("ArrowRight"); await until((s) => s.hand.mode === null && s.hand.back, "a key turns it over")
      await go(0.06); await until((s) => s.p === s.goal && s.p > 0.05 && !s.hand.back && s.hand.mode === null, "the scroll turns it face up"); await close()
    }
    const finger = async () => {
      const { page, go, live, until, state, close } = await open(390, 844, { hasTouch: true, isMobile: true }); await live(); await go(0); await until((s) => s.p < 2e-4 && s.p === s.goal, "at the start")
      const box = await page.locator(".pf-hit").boundingBox(), cdp = await page.context().newCDPSession(page), y0 = await page.evaluate(() => scrollY)
      const swipe = async (from, over, n = 12) => { const at = (k) => ({ x: from[0] + (over[0] - from[0]) * k / n, y: from[1] + (over[1] - from[1]) * k / n }); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] }); for (let k = 1; k <= n; k++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(k)] }); await wait(16) } await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }) }
      const mid = box.y + box.height / 2
      await swipe([box.x + box.width * 0.92, mid], [box.x + box.width * 0.12, mid + 6]); await until((s) => s.hand.mode === null && s.hand.back, "a finger across turns it over")
      assert.equal(await page.evaluate(() => scrollY), y0, "and the page stands")
      await swipe([box.x + box.width * 0.5, mid + 120], [box.x + box.width * 0.5, mid - 160]); await wait(500); assert(await page.evaluate(() => scrollY) > y0 + 100, "a finger up scrolls"); await until((s) => !s.hand.back, "and that turns it face up"); void state; await close()
    }
    await Promise.all([mouse(), finger()]); console.log("PASS hand: it follows, falls back, turns over by hand, click and key, and lies face up once the scroll begins; a finger up or down scrolls")
  },

  /* ---------- the page around it moves ---------- */
  async life() {
    const closing = async () => {
      const { page, go, live, until, close } = await open(1440, 900); await live(); await go(0.45); await until((s) => s.p === s.goal && s.p > 0.4, "at rest")
      const log = await page.evaluate(async () => { const log = [], f = () => { const s = document.querySelector(".pf-stage"), i = document.querySelector(".project-detail-drawer-inner"); if (!s) return; log.push([document.querySelector(".project-detail-drawer").dataset.drawerState, s.getBoundingClientRect().top, s.getBoundingClientRect().top - i.getBoundingClientRect().top]); requestAnimationFrame(f) }; f(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); await new Promise((done) => setTimeout(done, 1800)); return log })
      const goes = log.filter(([state]) => state === "closing"), off = goes.map((l) => l[2]); assert(goes.length > 8, "the sheet goes back"); assert(Math.abs(goes[0][1] - log[0][1]) < 2, "from where it was"); assert(Math.max(...off) - Math.min(...off) < 0.6, `the stage goes with its sheet (${Math.min(...off)} to ${Math.max(...off)})`)
      assert.equal(await page.evaluate(() => document.querySelectorAll(".pf-canvas, .pm-lift").length), 0, "nothing is left behind"); await close()
    }
    const other = async () => {
      const { page, go, live, until, close } = await open(1440, 900); await live(); await go(0.45); const { p } = await until((s) => s.p === s.goal && s.p > 0.4, "at rest")
      for (const [width, height] of [[1200, 720], [820, 1100], [390, 844], [1440, 900]]) { await page.setViewportSize({ width, height }); await wait(1000); await until((s) => Math.abs(s.p - p) < 2e-3, `${width}×${height}: the same moment`) }
      await page.evaluate(() => [...document.querySelectorAll(".site-header a")].find((a) => a.textContent.trim() === "Game").click()); await wait(1800); assert.equal(await page.evaluate(() => document.querySelectorAll(".pf-canvas, .pm-lift").length), 0, "another category: nothing is left behind"); await close()
    }
    // Too low a window for it in the middle of the play: the book, under the bar; and back again.
    const low = async () => {
      const { page, go, live, until, state, close } = await open(1440, 900); await live(); await go(0.6); await until((s) => s.p === s.goal && s.p > 0.55, "at rest"); const { p } = await state()
      for (let height = 876; height >= 420; height -= 24) { await page.setViewportSize({ width: 1440, height }); await wait(30) } // its edge is dragged
      await wait(900); const top = await page.evaluate(() => document.querySelector(".pm-stage, .print-lead-stage").getBoundingClientRect().top); assert(top > 100 && top < 260, `in a low window the book lies under the bar (${top})`); assert.equal((await state()).over, "true")
      await page.setViewportSize({ width: 1440, height: 900 }); await wait(900); await until((s) => s.over === "false" && Math.abs(s.p - p) < 2e-3, "high again, it is the same moment")
      // Left open near the end, the live book alone meanwhile and turned on: the play has it as they have it.
      const turned = (n) => page.waitForFunction((n) => { const s = document.querySelector("[data-print-mockup]").printMockup?.getState(); return s?.spread === n && !s.turning && !s.gliding }, n, { timeout: 15000 }), next = () => page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.next())
      await go(1, 2); await until((s) => s.over === "true", "at the end", 9000); await next(); await turned(1); await go(1, -120); await until((s) => s.over === "false" && s.p === s.goal && s.open.n === 1, "taken back open")
      await page.setViewportSize({ width: 1440, height: 430 }); await until((s) => s.over === "true", "too low: the live book alone"); await wait(400); await next(); await turned(2); await page.setViewportSize({ width: 1440, height: 900 }); await until((s) => s.over === "false" && s.p > 0.97, "high again"); const { open: left } = await state(); assert(left.n === 2 && left.a === 1, `it lies as they have turned it: ${JSON.stringify(left)}`); await turned(2); await close()
    }
    // The reader has the live book open on a spread, and the window becomes narrow and wide again.
    const kept = async () => {
      const { page, go, live, until, state, close } = await open(760, 930); await live(); await go(1, 20); await until((s) => s.over === "true", "the live book is there", 12000)
      await page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.next()); const spread = () => page.evaluate(() => document.querySelector("[data-print-mockup]").printMockup.getState().spread); await page.waitForFunction(() => { const s = document.querySelector("[data-print-mockup]").printMockup.getState(); return s.spread === 1 && !s.turning }, null, { timeout: 9000 })
      for (const width of [620, 760]) { await page.setViewportSize({ width, height: 930 }); for (let n = 0; n < 24; n++) { await wait(100); assert.equal((await state()).over, "true", `${width} wide: the book stays with the reader`) } assert.equal(await spread(), 1, `${width} wide: and open where it was`) }
      await close()
    }
    const lost = async (back) => {
      const { page, go, live, until, state, close } = await open(1200, 800); await live(); await go(0.45); await until((s) => s.p === s.goal && s.p > 0.4, "at rest")
      await page.evaluate(() => { window.lose = document.querySelector(".pf-canvas").getContext("webgl2").getExtension("WEBGL_lose_context"); window.lose.loseContext() }); await wait(300)
      if (back) { await page.evaluate(() => window.lose.restoreContext()); await until((s) => s.ready && s.shown === "live", "the card is back, and so is the picture", 9000); assert(Math.abs((await state()).p - 0.45) < 2e-3, "at the same moment, at once") }
      else { await until((s) => s.shown === "off" && s.over === "true", "gone for good: the book alone", 6000); await wait(300); const top = await page.evaluate(() => document.querySelector(".pm-stage, .print-lead-stage").getBoundingClientRect().top); assert(top > 100 && top < 260, `under the bar (${top})`) }
      await close()
    }
    await Promise.all([closing(), other(), low(), kept(), lost(true), lost(false)]); console.log("PASS life: the project closed half way, another size, also with the book left open, too low a window and back, another category, a graphics card lost and found, and lost for good")
  },

  /* ---------- where it cannot run ---------- */
  async calm() {
    const look = async (what, width, height, options, before, spread) => {
      const { page, close } = await open(width, height, options, before); await page.waitForFunction(() => document.querySelector("[data-print-mockup]")?.printMockup, null, { timeout: 15000 }); await wait(900)
      const found = await page.evaluate(() => { const m = document.querySelector(".pm-stage"), f = document.querySelector(".pf"); return { fold: f ? f.getBoundingClientRect().height : 0, seen: getComputedStyle(m).visibility, veiled: [...document.querySelectorAll(".pm-canvas")].some((c) => c.style.visibility === "hidden"), spread: document.querySelector("[data-print-mockup]").printMockup.getState().spread, under: m.getBoundingClientRect().top - document.querySelector(".project-article").getBoundingClientRect().top } })
      assert.deepEqual([found.fold, found.seen, found.veiled, found.spread], [0, "visible", false, spread], `${what}: ${JSON.stringify(found)}`); assert(found.under < 140, `${what}: the book is the first thing`); await close()
    }
    await Promise.all([look("no motion", 1200, 800, { reducedMotion: "reduce" }, null, 1), look("no WebGL2", 1200, 800, {}, () => { delete window.WebGL2RenderingContext }, 1), look("a low window", 844, 390, {}, null, 1), look("its script never comes", 1200, 800, { without: /src\/print-fold\.js/ }, null, 0)])
    console.log("PASS calm: without motion, without WebGL2, without its script and in a low window the page opens on the book")
  },
}

const names = Object.keys(parts).filter((name) => !only || only.includes(name)), failures = (only || []).filter((name) => !parts[name]).map((name) => `FAIL there is no part called ${name}`)
await Promise.all(names.map((name) => parts[name]().catch((error) => failures.push(`FAIL ${name}: ${error.message.split("\n")[0]}`))))
if (browser) await (await browser).close()
failures.forEach((line) => console.log(line))
process.exit(failures.length ? 1 : 0)

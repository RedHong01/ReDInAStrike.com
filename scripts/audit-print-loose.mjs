// Book and Sheet under the live booklet: it is taken apart into its sheets and put together
// again (src/print-loose-model.js; "from book to sheets" in src/print-mockup.js).
//
//   npm run audit:print-loose                                  both engines, about four minutes
//   npm run audit:print-loose -- --parts=paper,light           no page of the site is needed for the first
//   npm run audit:print-loose -- --parts=clicks --engines=webkit      (or firefox)
//   npm run audit:print-loose -- --parts=paper --share=1/6  every sixth way only: six of them at once are done in a sixth of the time
//   npm run audit:print-loose -- --parts=paper --size=1    every page in another window (0, 1 or 2): whenever a time has been changed
//   BASE=http://127.0.0.1:5173     the one that is always running
//
// paper   every booklet, open and folded, from every page: it begins as
//         the book lies and ends as the page alone; back is the same way backwards, to the last
//         digit; no sheet jumps (at no switch, either), is stretched, goes through another or is still in the window at the
//         end. And it has two scenes: between them the sheets lie there, a strip of each to be seen
//         as far as the window goes (in a narrow one the lowest on the right lie past its edge); but
//         it only slows down there, and with all pictures there it never stands still for longer than
//         a tenth of a second (asked thirty times a second, of what is in the window). Something is
//         seen to move soon after either button is pressed. The eye stays where it is, and the page
//         that is read does not grow by being held up
// light   the shadows of the sheets against a ray tracer (scripts/shadow-reference/rays.mjs)
// ends    as it is drawn: the first and the last frame are the book and the page at rest; and
//         wherever something is switched on the way, the picture just before is the picture just after
// late    the same while the pictures of the sheets underneath have not come yet
// clicks  a real click there and one back, as long as each other; turned round half way; nine
//         clicks in a second
// hand    keys, a pull and an enlarged page on the way
// window  another size on the way, and one that folds the book; scrolled away; a hidden tab; the
//         project closed
// film    OFF SCREEN: asked for while its film still has the picture; its staples; another
//         version on the way; scrolled back up into the film
// calm    less motion, and no WebGL: at once
// map     the strip under the book goes the same way, without turning a page of its own
// speed   what a frame costs, beside one of a turning page
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import { bookLayout, createGrid, fillFold, fillLeaf, softBox, stackPose, stageReach, studioLight, wrapperFaces } from "../src/print-paper-model.js"
import { ALONE, lookAt, looseAt, planLoose, smallPage, staplesAt, switches } from "../src/print-loose-model.js"
import { paperStocks, printPublications } from "../src/print-mockup-data.js"
import { LOOSE_SHEETS } from "../src/print-paper-shaders.js"
import { STAPLES, STAPLE_X } from "../src/print-staples.js"
import { graphicsCard } from "./graphics-card.mjs"
import { trace } from "./shadow-reference/rays.mjs"

const require = createRequire(import.meta.url), root = new URL("..", import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const flag = (name, fallback) => (process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] || fallback).split(",")
const ALL = "paper,light,ends,late,clicks,hand,window,film,calm,map,speed", parts = flag("parts", ALL), engines = flag("engines", "chromium,webkit")
const [SHORTEST, LONGEST] = [1.6, 2.4] // seconds, there or back
const [SHARE, OF] = flag("share", "1/1")[0].split("/").map(Number), [SIZE] = flag("size", "0").map(Number)
const base = process.env.BASE || "http://127.0.0.1:5173", sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ---------------- the paper, without a browser ---------------- */

const layoutOf = (id, fold) => { const book = printPublications[id], stock = paperStocks[book.versions?.find((v) => v.id === book.defaultVersion)?.stock || book.stock], w = book.wrapper, pages = wrapperFaces(book.pages, w, w && paperStocks[w.stock]); return { pages, layout: bookLayout({ ...book, pages }, stock, stock, { fold }) } }
const fanOf = (layout, spread) => { const left = layout.scene(spread).stacks.find((s) => s.fold > 0); return left ? layout.fan(left.leaves).map((s) => ({ ...s, fold: 1, z0: left.foldTop - s.drop, over: left.foldTop })) : null }
// How much of the table is seen (looseAt's room: roomAround in print-mockup.js; and how far up and down), in the windows of a
// phone, a wide screen and an iPad: the stage as the site lays it out there, and where its middle is.
const WINDOWS = { true: [{ width: 390, height: 844, stage: [354, 442.5], middle: 351 }, { width: 565, height: 866, stage: [529, 661.25], middle: 480 }, { width: 320, height: 568, stage: [284, 355], middle: 327 }], false: [{ width: 1440, height: 900, stage: [1265, 700], middle: 500 }, { width: 820, height: 1180, stage: [760, 434], middle: 417 }] }
function roomFor({ width, height, stage: [stageWidth, stageHeight], middle }, aspect, fold) {
  const size = { stageWidth, stageHeight, aspect }, px = stageHeight / 2 / stageReach({ ...size, single: true }), side = width / 2 / px, more = 0.35 * height
  return { left: side, right: side, up: (middle + more) / px, down: (height - middle + more) / px, px, stage: stageWidth, rest: stageHeight / 2 / stageReach({ ...size, fold }), wide: width, tall: stageHeight, corner: Math.hypot(width, height) }
}
// Where one looks at the bound book from, as print-mockup.js does (centerOf: a wrapper's open flap is kept on the stage).
const centerOf = (layout, spread, flaps, { stage, rest }) => { const c = layout.centerFor(spread), most = stage / 2 / rest - 1.02; return flaps && spread === 1 ? Math.min(c, most) : flaps && spread === layout.maxSpread - 1 ? Math.max(c, -most) : c }
// The highest point of a net over every place of a grid laid over the table (nothing: NaN). (None
// of its columns runs along the spine, where the two halves of a book have one edge.)
const NEAR = { CELL: 0.06, X0: -3.63, Y0: -3.6, NX: 120, NY: 120 }
function heights({ vertices: v, indices }, { CELL, X0, Y0, NX, NY } = NEAR) {
  const z = new Float32Array(NX * NY).fill(NaN)
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => indices[i + k] * 8), ax = v[a], ay = v[a + 1], bx = v[b] - ax, by = v[b + 1] - ay, cx = v[c] - ax, cy = v[c + 1] - ay, det = bx * cy - by * cx; if (Math.abs(det) < 1e-10) continue
    const xs = [v[a], v[b], v[c]], ys = [v[a + 1], v[b + 1], v[c + 1]]
    for (let j = Math.max(0, Math.ceil((Math.min(...ys) - Y0) / CELL)); j <= Math.min(NY - 1, (Math.max(...ys) - Y0) / CELL); j++) for (let q = Math.max(0, Math.ceil((Math.min(...xs) - X0) / CELL)); q <= Math.min(NX - 1, (Math.max(...xs) - X0) / CELL); q++) {
      const px = X0 + q * CELL - ax, py = Y0 + j * CELL - ay, u = (px * cy - py * cx) / det, w = (bx * py - by * px) / det; if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue
      const h = v[a + 2] + u * (v[b + 2] - v[a + 2]) + w * (v[c + 2] - v[a + 2]), k = j * NX + q; if (!(z[k] >= h)) z[k] = h
    }
  }
  return z
}
// How long the sheet's columns and rows are, beside what they are on the flat sheet: the least and the most. (A column of one
// that is rolled up runs along the lines of its cone, aslant over the paper; and its first lies under the page, by a hair.)
// (turns: one that turns about the foot of the spine is held back there, under the others: no part of it may go beyond.)
function lengths({ vertices: v, columns, rows }, aspect, turns = false) {
  const at = (r, c) => (r * (columns + 1) + c) * 8, away = (p, q) => Math.hypot(v[p] - v[q], v[p + 1] - v[q + 1], v[p + 2] - v[q + 2]), flat = (p, q) => Math.hypot(v[p + 6] - v[q + 6], (v[p + 7] - v[q + 7]) * aspect); let least = 9, most = 0
  const along = (list) => { let l = 0, own = 0; for (let i = 1; i < list.length; i++) { if (v[list[i - 1] + 6] < 0 || (turns && (v[list[i]] === 0 || v[list[i - 1]] === 0))) continue; l += away(list[i], list[i - 1]); own += flat(list[i], list[i - 1]) } if (own > 0) { least = Math.min(least, l / own); most = Math.max(most, l / own) } }
  for (let r = 0; r <= rows; r += rows / 2) along(Array.from({ length: columns + 1 }, (_, c) => at(r, c)))
  for (let c = 0; c <= columns; c += columns / 2) along(Array.from({ length: rows + 1 }, (_, r) => at(r, c)))
  return [least, most]
}
// How high a net lies at so many places close to the spine (its left or its right one), row by row.
const CLOSE = [0.0005, 0.002, 0.005, 0.01, 0.018, 0.03, 0.045], LINES = [0.02, 0.2, 0.35, 0.5, 0.65, 0.8, 0.98]
function closeBy({ vertices: v, columns, rows }, side) {
  return LINES.flatMap((line) => { const r = line * rows, r0 = Math.min(rows - 1, Math.floor(r)), g = r - r0, at = (c, k) => { const i = (r0 * (columns + 1) + c) * 8 + k; return v[i] * (1 - g) + v[i + (columns + 1) * 8] * g }
    return CLOSE.map((x) => { let c = 0; while (c < columns && side * at(c + 1, 0) < x) c++; if (c >= columns) return NaN; const a = side * at(c, 0), b = side * at(c + 1, 0), t = (x - a) / (b - a); return t < 0 ? NaN : at(c, 2) * (1 - t) + at(c + 1, 2) * t }) })
}
// A sheet cut across at one height of the page, from the spine to its edge: how far out, and how high. And how far one that is inside
// another goes through that: out of its upper half, out of its lower one (if it is bent back so far), or out of its bend.
const rowOf = ({ columns, rows, vertices: v }, y) => {
  const out = []
  for (let c = 1; c <= columns; c++) for (let r = 0; r < rows; r++) {
    const i = (r * (columns + 1) + c) * 8, j = i + (columns + 1) * 8, [a, b] = [v[i + 1], v[j + 1]]; if ((a - y) * (b - y) > 0 || a === b) continue
    const f = (y - a) / (b - a); out.push([v[i] + (v[j] - v[i]) * f, v[i + 2] + (v[j + 2] - v[i + 2]) * f]); break
  }
  return out
}
function through(inner, outer) {
  const far = outer.reduce((best, [x], i) => (x < outer[best][0] ? i : best), 0), bent = outer.at(-1)[0] > outer[far][0] + 0.002, halves = [outer.slice(0, far + 1), outer.slice(far)], out = outer[far][0]
  const at = (half, x) => { for (let i = 1; i < half.length; i++) { const [a, za] = half[i - 1], [b, zb] = half[i]; if (a !== b && (a - x) * (b - x) <= 0) return za + (zb - za) * (x - a) / (b - a) } return null }
  let most = 0
  for (const [x, z] of inner) { const [over, under] = [at(halves[0], x), bent ? at(halves[1], x) : null]; if (over !== null) most = Math.max(most, z - over); if (under !== null) most = Math.max(most, under - z); if (bent && x < out) most = Math.max(most, out - x) }
  return most
}
const off = (a, b) => { let most = 0; for (let i = 0; i < a.length; i += 8) for (let k = 0; k < 3; k++) most = Math.max(most, Math.abs(a[i + k] - b[i + k])); return most }
function paper() {
  // The sheets that lie under others are shown with small pictures: every page has one.
  let small = 0
  for (const book of Object.values(printPublications)) for (const face of [...book.pages, ...(book.wrapper ? [book.wrapper.front, book.wrapper.back] : []), ...(book.versions || []).flatMap((version) => version.pages || [])]) { const { src } = smallPage(face); assert.ok(existsSync(new URL(`public/${src}`, root)), `${src} is missing: run node scripts/make-card-pages.mjs`); small++ }
  let ways = 0, nests = 0, seconds = [9, 0], fast = 0, jolt = 0, long = [9, 0], least = 9, near = 9, wires = 0, ms = 0, frames = 0, gone = 9, strip = 1, quick = 0, unseen = 0, grows = 1, pokes = 0, looks = 0, slowest = "", dead = 0, waits = 0, switched = 0, nth = 0, looked = 0
  const faults = []
  const across = (sheet) => { const v = sheet.net.grid.vertices, box = [9, -9, 9, -9]; for (let i = 0; i < v.length; i += 8) { box[0] = Math.min(box[0], v[i]); box[1] = Math.max(box[1], v[i]); box[2] = Math.min(box[2], v[i + 1]); box[3] = Math.max(box[3], v[i + 1]) } return box }
  const one = (id, fold, layout, page) => {
    const aspect = layout.aspect, stuff = { aspect, mech: layout.inner }, spread = Math.floor((page + 1) / 2), fan = fold ? fanOf(layout, spread) : null, all = WINDOWS[fold], room = roomFor(all[((ways >> 2) + SIZE) % all.length], aspect, fold), given = { layout, spread, page, fan, room, staples: Boolean(printPublications[id].staples), bifolia: Boolean(printPublications[id].bifolia) }, plan = () => planLoose(given), way = plan(), { pairs } = way, what = `${id}, ${fold ? "folded" : "open"}, page ${page}`; ways++
    seconds = [Math.min(seconds[0], way.seconds), Math.max(seconds[1], way.seconds)]
    // It begins as the book lies: every pile whole, the page on its own, the sheets behind rolled up as they are.
    const first = looseAt(way, 1e-7, room), stacks = layout.scene(spread).stacks.filter((s) => !(s.fold > 0)), read = first.sheets.at(-1)
    const goneRound = way.folds && way.side < 0; assert.equal(first.sheets.length, goneRound ? 0 : 1, `${what}: at first only the page that is read is loose`)
    for (const stack of stacks) {
      const pile = first.piles[stack.side], own = !goneRound && way.side === stack.side
      assert.equal(own ? read.leaf : pile.leaf, stack.side > 0 ? spread : spread - 1, `${what}: the uppermost page`)
      const lies = own ? read.net.grid : fillLeaf(createGrid(64, 26), stackPose({ ...pile, side: stack.side, ...stuff }))
      assert.ok(off(lies.vertices, fillLeaf(createGrid(64, 26), stackPose({ ...stack, ...stuff })).vertices) < 1e-4, `${what}: it does not begin as the book lies`)
    }
    for (const sheet of first.behind) if (sheet.net) assert.ok(off(sheet.net.grid.vertices, fillFold(createGrid(44, 12), { ...sheet, z0: sheet.z0, fold: 1 }).vertices) < 2e-3, `${what}: the sheets behind do not begin as they are rolled up`)
    // And ends as the page lies alone, flat, with nothing else in the window, not even a shadow.
    const last = looseAt(way, 1 - 1e-9, room), alone = last.sheets.at(-1), cx = way.side / 2, rest = (is) => [...is.sheets.slice(0, -1), ...is.behind.filter((s) => s.net)]
    { const v = alone.net.grid.vertices; for (let i = 0; i < v.length; i += 8) assert.ok(Math.abs(v[i + 2] - ALONE) < 1e-5 && Math.abs(v[i] - way.side * v[i + 6]) < 1e-5, `${what}: it does not end as the page lies alone`) }
    // (The other half of a sheet that lies open is right behind that page then.)
    if (pairs?.hinge) { const [x0, x1] = across(last.sheets.find((s) => s.leaf === pairs.hinge.leaf)); assert.ok(way.side > 0 ? x0 > -1e-3 : x1 < 1e-3, `${what}: the other half of the page that is read has not gone behind it`) }
    for (const sheet of rest(last)) {
      if (sheet.leaf === pairs?.hinge?.leaf) continue
      const [x0, x1, y0, y1] = across(sheet), left = Math.max(x0 - cx - room.right, cx - room.left - x1, y0 - room.up, -room.down - y1); gone = Math.min(gone, left); assert.ok(left > 0.2, `${what}: leaf ${sheet.leaf ?? sheet.leafIndex} is still in the window at the end (${left.toFixed(2)})`) }
    // The two scenes. Between them nothing has left. (Of a book that is folded back the left-hand pages lie partly out of the
    // window, as the page on the left does.)
    const at = (s) => s / way.length, still = looseAt(way, at(way.t.leave - 0.02), room), nets = still.sheets, outside = (sheet) => way.folds && sheet.side < 0
    // (Of folded sheets every leaf, but for the one that is shut under the page that is read.)
    assert.equal(nets.length + still.behind.filter((s) => s.net).length, 1 + (pairs ? way.lowest.filter((thing) => !thing.keeps || thing.hinge).length : way.before.length + way.after.length), `${what}: all the sheets lie there`)
    const from = centerOf(layout, spread, printPublications[id].wrapper && !fold, room), ends = [{ center: from, rise: layout.riseFor(from), reach: room.tall / 2 / room.rest }, { center: cx, rise: 0, reach: room.tall / 2 / room.px }], eyeAt = (x) => { const eye = lookAt(way, x, ...ends); return { ...eye, size: room.tall / 2 / eye.reach } }
    // The eye stays where it is (Red, 31 Dec 2026: 「用「不动」」): it lies on the book until the others leave, and then the page that is
    // read goes straight to where it lies alone. (Its size, and where its middle is on the screen.)
    {
      const seen = ({ center, rise, reach }) => [room.tall / 2 / reach, (cx - center) * room.tall / 2 / reach, rise * room.tall / 2 / reach], [at0, at1] = ends.map(seen); let was = at0
      for (let i = 0; i <= 90; i++) { const is = seen(eyeAt(i / 90)); is.forEach((v, k) => { const far = at1[k] - at0[k], still = i / 90 <= at(way.t.leave + way.plan.moves); assert.ok((v - was[k]) * Math.sign(far) > -1e-6 && (Math.abs(far) > 1e-6 && !still || Math.abs(v - at0[k]) < 1e-6), `${what}: the eye does not stay where it is, or does not go straight, at ${(i / 90).toFixed(2)}`) }); was = is }
    }
    // (In a narrow window the book stands a little to the right of its middle, with its roll beside it: so the lowest on the
    // right lie past the window's edge there, by no more than a finger's breadth.)
    const { center, rise, size } = eyeAt(at(way.t.leave - 0.1)), past = way.folds ? 30 : 0, edge = room.wide / 2 / size
    for (const s of nets) { const [x0, x1, y0, y1] = across(s); assert.ok((Math.max(x1 - center, outside(s) ? 0 : center - x0) * size) <= room.wide / 2 + past && Math.max(y1 - rise, rise - y0) * size <= room.tall / 2 + (way.folds ? rise * size : 0) + 1, `${what}: leaf ${s.leaf} does not lie in the window`) }
    {
      // (Looked at along the middle, five hundred places to a page, as far as the window goes.)
      const line = (s) => { const { vertices: v, columns, rows } = s.net.grid, r = rows >> 1, out = []; for (let c = 0; c <= columns; c++) { const i = (r * (columns + 1) + c) * 8; out.push([v[i], v[i + 2]]) } return { x0: Math.min(...out.map(([x]) => x)), x1: Math.max(...out.map(([x]) => x)), z: Math.max(...out.map(([, z]) => z)) } }
      const maps = nets.map(line), own = maps.map(({ x0, x1 }) => Math.round((x1 - x0) / 0.002)), seen = maps.map(() => 0)
      for (let x = center - edge; x < center + edge; x += 0.002) { let top = -1, z = -9; maps.forEach((m, i) => { if (x > m.x0 && x < m.x1 && m.z > z) { z = m.z; top = i } }); if (top >= 0) seen[top]++ }
      // (Of a sheet of four pages it is enough to see the half that says where it goes.)
      const hidden = new Set(pairs ? way.lowest.filter((thing) => thing.lead).map((thing) => thing.leaf) : []); let out = 0, last = false
      nets.forEach((sheet, i) => {
        if (hidden.has(sheet.leaf) || outside(sheet)) return
        const much = seen[i] / own[i], beyond = way.folds && sheet.side > 0 && !sheet.read && (maps[i].x1 - center) * size > room.wide / 2
        if (beyond && much <= 0.005) { assert.ok(!last, `${what}: leaf ${sheet.leaf} is not seen, though one under it is`); out++; return }
        if (sheet.side > 0 && sheet.leaf !== pairs?.hinge?.leaf) last = true; strip = Math.min(strip, much); assert.ok(much > 0.005, `${what}: of leaf ${sheet.leaf} only ${(much * 100).toFixed(1)} % is seen`)
      })
      unseen = Math.max(unseen, out)
    }
    // (And on their way there they stay in it.)
    for (let s = Math.min(...Object.values(way.t.parts)) - 0.2; s < way.t.leave; s += 0.05) {
      const is = looseAt(way, at(s), room), eye = eyeAt(at(s))
      for (const sheet of [...is.sheets, ...is.behind.filter((b) => b.net)]) { const [x0, x1] = across(sheet), out = Math.max(x1 - eye.center, outside(sheet) ? 0 : eye.center - x0) * eye.size - room.wide / 2; assert.ok(out < past + 1, `${what}: leaf ${sheet.leaf ?? sheet.leafIndex} hangs ${out.toFixed(0)} px out of the window as they come apart`) }
    }
    // The page that is read lies over all the others wherever it is, from the moment they are bound until they have come
    // apart; and none lies under the table. (Every frame: a sheet that came through it for two of them was found that way.)
    // The same on a slow line, when only the pictures that the book waits for are there.
    for (const one of [way, planLoose({ ...given, there: (index) => [page, spread * 2, spread * 2 - 1].includes(index) })]) for (let s = Math.min(...Object.values(one.t.parts)) - 0.1; s < one.t.apart + 0.5; s += 1 / 60) {
      const is = looseAt(one, s / one.length, room), own = is.sheets.at(-1); assert.ok(is.lights.length <= LOOSE_SHEETS, `${what}: ${is.lights.length} sheets for the light`); if (!own?.read) continue
      const top = heights(own.net.grid), others = [...is.sheets.slice(0, -1), ...is.behind.filter((b) => b.net)]
      for (const other of others) {
        // (Of folded sheets one that is shut on the other side lies higher, and may lap over its edge at the spine.)
        if (other.level > own.level && other.side !== own.side) continue
        // (One whose picture has not come yet is not drawn before it has gone round.)
        if (other.known === false && !(other.fold > 0.5)) continue
        const z = heights(other.net.grid); looks++
        for (let k = 0; k < z.length; k++) if (z[k] > top[k]) assert.fail(`${what}: leaf ${other.leaf ?? other.leafIndex} lies ${(z[k] - top[k]).toFixed(4)} over the page that is read, ${(one.plan.length - s).toFixed(2)} s after they lie together`)
        if (s > one.t.apart) { const v = other.net.grid.vertices; for (let i = 2; i < v.length; i += 8) if (v[i] < is.ground - 1e-6) assert.fail(`${what}: leaf ${other.leaf ?? other.leafIndex} lies ${(is.ground - v[i]).toFixed(4)} under the table`) }
      }
    }
    // While it is folded no paper goes through other paper at the spine, either; and a staple lies on the cover from the
    // moment it is in. At the end there are four of them, if the book lies closed, and none if it does not.
    if (!fold) for (let q = way.plan.meets[1] + 0.001; q < way.plan.length; q += 1 / 45) {
      const is = looseAt(way, at(way.plan.length - q), room)
      for (const on of [-1, 1]) {
        const own = [...(is.piles[on] ? [fillLeaf(createGrid(32, 8), stackPose({ ...is.piles[on], side: on, ...stuff }))] : []), ...is.sheets.filter((sheet) => sheet.side === on).map((sheet) => sheet.net.grid)].map((net) => closeBy(net, on))
        for (let i = 1; i < own.length; i++) own[i].forEach((z, k) => { const d = z - own[i - 1][k]; if (d < near) near = d; assert.ok(!(d < 0), `${what}: ${(CLOSE[k % CLOSE.length]).toFixed(4)} from the spine a sheet goes through the one over it by ${(-d).toFixed(4)}, ${q.toFixed(2)} s after they lie together`) })
      }
      if (way.plan.stapled) for (const { at: [, y, z], air } of staplesAt(way, at(way.plan.length - q), room, is)) {
        if (air > 0) continue
        const { vertices: v, columns, rows } = is.sheets.at(-1).net.grid, r = Math.round((y / aspect + 0.5) * rows); let c = 0; while (v[(r * (columns + 1) + c + 1) * 8 + 6] < STAPLE_X) c++
        const over = z - v[(r * (columns + 1) + c) * 8 + 2]; wires++; assert.ok(over > -0.0005 && over < 0.006, `${what}: a staple that is in lies ${over.toFixed(4)} over the cover, ${q.toFixed(2)} s after the sheets lie together`)
      }
    }
    // Folded back on itself the left-hand pages go round one after the other, and none goes through the one round it: it
    // lies between what that has over it and what it has under it, and within its bend.
    if (way.fan) for (let q = way.plan.meets[0] + 0.001; q < way.plan.length; q += 1 / 45) {
      const rolls = looseAt(way, at(way.plan.length - q), room).behind.filter((sheet) => sheet.net)
      for (let i = 1; i < rolls.length; i++) for (const line of [0.05, 0.5, 0.95]) {
        const [inner, outer] = [rolls[i - 1], rolls[i]].map((sheet) => rowOf(sheet.net.grid, (line - 0.5) * aspect)), d = outer.length > 1 ? through(inner, outer) : 0; nests++; pokes = Math.max(pokes, d)
        assert.ok(d < 1e-3, `${what}: at ${line} of its height sheet ${rolls[i - 1].leafIndex} goes through ${rolls[i].leafIndex}, which is round it, by ${d.toFixed(4)}, ${q.toFixed(2)} s after they lie together`)
      }
    }
    { const wires = staplesAt(way, 1e-7, room, first).length, shut = Boolean(printPublications[id].staples) && !way.fan && (spread === 0 || spread === layout.maxSpread); assert.equal(wires, shut ? STAPLES.length : 0, `${what}: ${wires} staples as it is bound`) }
    // Wherever something in the reckoning is switched, the paper just after it is the paper just before it; and once all of it is
    // loose, so is what the light knows of it. (As it is drawn that is asked of a few pages: ends.)
    {
      const shot = (x) => {
        const is = looseAt(way, x, room), out = new Map(), loose = x * way.length > way.t.apart + 1e-4
        for (const sheet of [...is.behind.filter((s) => s.net), ...is.sheets]) {
          const { vertices: v, columns, rows } = sheet.net.grid, put = (what, value) => out.set(`leaf ${sheet.leaf ?? sheet.leafIndex}: ${what}`, value)
          for (const r of [0, rows >> 1, rows]) for (const s of [0.02, 0.25, 0.5, 0.75, 0.98]) { let i = r * (columns + 1) * 8; const end = i + (columns - 1) * 8; while (i < end && v[i + 14] < s) i += 8; const f = (s - v[i + 6]) / (v[i + 14] - v[i + 6]); for (let k = 0; k < 6; k++) put(`${k < 3 ? "where it is" : "how it faces"} at ${s}, ${(r / rows).toFixed(1)} (${k % 3})`, v[i + k] + (v[i + 8 + k] - v[i + k]) * f) }
          for (const k of ["spine", "crease", "shows", "free"]) put(k, sheet[k]); if (loose) for (const k of ["place", "lies", "size", "rest"]) sheet.light[k].forEach((value, i) => put(`its light, ${k} ${i}`, value))
        }
        return out
      }
      for (const x of switches(way)) if (x > 0.001 && x < 0.999) { const was = shot(x - 2e-7), is = shot(x + 2e-7); for (const [key, value] of is) if (was.has(key)) assert.ok(Math.abs(value - was.get(key)) < 1e-3, `${what}: ${key} jumps by ${Math.abs(value - was.get(key)).toFixed(4)} at ${x.toFixed(4)}`); switched++ }
    }
    // The same moment is the same picture, wherever one comes from.
    const other = plan(), some = [0.83, 0.12, 0.45].map((x) => looseAt(other, x, room))[2], here = looseAt(way, 0.45, room)
    assert.equal(some.sheets.length, here.sheets.length); some.sheets.forEach((sheet, i) => assert.equal(off(sheet.net.grid.vertices, here.sheets[i].net.grid.vertices), 0, `${what}: another way there is another picture`))
    // It never stops on the way: something always goes on, on the screen, and nothing waits for the next thing to begin (Red,
    // 30 Dec 2026: 「我认为这种顿挫感是最不自然的地方」). The quickest place in the window, thirty times a second. And something is
    // soon seen to move once Sheet is pressed, or to come, beside the page, once Book is.
    {
      const n = Math.round(way.seconds * 30)
      const places = (x) => {
        const is = looseAt(way, x, room), eye = eyeAt(x), at = new Map(), put = (key, a, b) => at.set(key, [(a - eye.center) * eye.size, (b - eye.rise) * eye.size])
        for (const sheet of [...is.sheets, ...is.behind.filter((s) => s.net)]) { const { vertices: v, columns, rows } = sheet.net.grid; for (let r = 0; r <= 3; r++) for (let c = 0; c <= 4; c++) { const i = (Math.round(r / 3 * rows) * (columns + 1) + Math.round(c / 4 * columns)) * 8; put(`${columns} ${sheet.leaf ?? sheet.leafIndex} ${r} ${c}`, v[i], v[i + 1]) } }
        if (way.plan.stapled) staplesAt(way, x, room, is).forEach(({ at: [a, b] }, j) => { for (let k = 0; k < 20; k++) put(`staple ${j} ${k}`, a, b) })
        return { at, page: [-0.5, 0.5].map((side) => (cx + side - eye.center) * eye.size) }
      }
      let was = null, still = 0, comes = null, goes = n
      for (let k = 0; k <= n; k++) {
        const here = places(Math.min(1 - 1e-7, Math.max(1e-7, 1 - k / n)))
        if (was) {
          let far = 0, beside = 0; for (const [key, [a, b]] of here.at) { const old = was.at.get(key); if (!old || Math.max(Math.abs(a), Math.abs(old[0])) >= room.wide / 2) continue; const d = Math.hypot(a - old[0], b - old[1]); far = Math.max(far, d); if (a < here.page[0] || a > here.page[1]) beside = Math.max(beside, d) }
          if (beside >= 1) comes ??= k; if (far >= 1) goes = n - k + 1
          if (k > 4 && k < n - 6) { still = far < 1 ? still + 1 : 0; if (still > dead) { dead = still; slowest = `${what}, frame ${k} of ${n}` } }
        }
        was = here
      }
      assert.ok(comes !== null && comes <= 8, `${what}: Book is pressed, and for ${((comes ?? n) / 30).toFixed(2)} s nothing is seen to come`); waits = Math.max(waits, comes / 30)
      assert.ok(goes <= 8, `${what}: Sheet is pressed, and for ${(goes / 30).toFixed(2)} s nothing is seen to move`); waits = Math.max(waits, goes / 30)
    }
    // Sixty frames a second: how far a place of a sheet goes in one of them, on the paper and as one sees
    // it (as a share of the window from corner to corner), and how much that changes, as long as any of it
    // is in the window.
    const was = new Map(), steps = Math.ceil(way.seconds * 60)
    for (let i = 1; i < steps; i++) {
      const t = process.cpuUsage(), is = looseAt(way, i / steps, room), { user, system } = process.cpuUsage(t); ms += (user + system) / 1000; frames++ // (its own time, whatever else the machine does)
      assert.ok(is.lights.length <= LOOSE_SHEETS, `${what}: ${is.lights.length} sheets for the light`)
      // (The columns of the half that is rolled in gather where it bends: only its corners are the same places all the time.)
      const eye = eyeAt(i / steps), { size } = eye, high = eye.reach / Math.tan(Math.PI * 16 / 180), onScreen = ([x, y]) => [(x - eye.center) * size, (y - eye.rise) * size]
      for (const sheet of [...is.sheets, ...is.behind.filter((s) => s.net)]) {
        if (sheet.out < 0.06) { was.delete(sheet.net); continue } // (it has gone behind the page that is read: nobody sees it)
        const v = sheet.net.grid.vertices, { columns, rows } = sheet.net.grid, key = sheet.net, places = [0, columns, (columns + 1) * rows, (columns + 1) * (rows + 1) - 1, ...(sheet.leaf === pairs?.hinge?.leaf ? [] : [(columns + 1) * Math.floor(rows / 2) + (columns >> 1)])].map((p) => [v[p * 8], v[p * 8 + 1], v[p * 8 + 2]])
        if (sheet.read && !way.shut) grows = Math.max(grows, high / (high - Math.max(places[1][2], places[3][2]))) // (its outer edge, as bookCamera sees it)
        const spots = places.map(onScreen), inside = spots.map(([a, b]) => Math.abs(a) < room.wide / 2 && b < room.up * room.px && b > -room.down * room.px), seen = inside.includes(true)
        const before = seen && was.get(key), went = before && places.map((p, k) => p.map((a, d) => a - before.places[k][d])); if (went) { for (const w of went) fast = Math.max(fast, Math.hypot(...w)); spots.forEach((p, k) => { if (inside[k]) quick = Math.max(quick, Math.hypot(p[0] - before.spots[k][0], p[1] - before.spots[k][1]) / room.corner) }) } if (before?.went) went.forEach((w, k) => { const d = Math.hypot(...w.map((a, n) => a - before.went[k][n])); if (d > jolt) jolt = d })
        if (seen) was.set(key, { places, spots, went }); else was.delete(key)
        if (i % 5 === 0) { const [a, b] = lengths(sheet.net.grid, aspect, sheet.swing > 0); long = [Math.min(long[0], a), Math.max(long[1], b)] }
      }
      // What is drawn later lies higher, wherever in the window two of them lie over the same place. (Of
      // those that are still rolled up into each other only the outermost is looked at from above.)
      if (i % 8) continue
      // (The left-hand pages of one that is folded back lie on that side at first, the uppermost last.)
      const nets = [...(way.folds ? [...is.behind] : [...is.behind].reverse()).filter((s) => s.net && s.fold === 0).map((s) => s.net.grid), ...[-1, 1].filter((on) => is.piles[on]).map((on) => fillLeaf(createGrid(32, 8), stackPose({ ...is.piles[on], side: on, ...stuff }))), ...(pairs && is.sheets.every((s) => s.level !== undefined) ? [...is.sheets].sort((a, b) => a.level - b.level) : is.sheets).map((s) => s.net.grid)].map((net) => heights(net))
      for (let a = 0; a < nets.length; a++) for (let b = a + 1; b < nets.length; b++) for (let k = 0; k < NEAR.NX * NEAR.NY; k++) { const d = nets[b][k] - nets[a][k]; if ((d < least || d < 0) && Math.abs(NEAR.X0 + (k % NEAR.NX) * NEAR.CELL - eye.center) * size < room.wide / 2) { least = Math.min(least, d); if (d < 0) assert.fail(`${what}: a sheet goes through another by ${(-d).toFixed(4)} page widths at ${(i / steps).toFixed(2)}`) } }
    }
  }
  for (const id of Object.keys(printPublications)) for (const fold of [false, true]) {
    const { layout, pages } = layoutOf(id, fold)
    pages.forEach((face, page) => { if (face.blank) return; if (nth++ % OF === SHARE - 1) { looked++; ways = nth - 1; try { one(id, fold, layout, page) } catch (error) { if (!process.env.EVERY_FAULT) throw error; faults.push(error.message.split("\n")[0]) } } })
  }
  if (faults.length) assert.fail(`${faults.length} of ${looked} ways:\n${faults.join("\n")}`)
  assert.ok(seconds[0] > SHORTEST && seconds[1] < LONGEST, `between ${seconds.map((s) => s.toFixed(2)).join(" and ")} s`)
  assert.ok(quick < 0.07, `a sheet goes ${(quick * 100).toFixed(1)} % of the window in one frame: nobody can follow that`); assert.ok(fast < 0.36, `a sheet goes ${fast.toFixed(3)} page widths in one frame`); assert.ok(jolt < 0.06, `and changes its pace by ${jolt.toFixed(3)} from one to the next`)
  assert.ok(long[0] > 0.98 && long[1] < 1.02, `paper is not stretched (${long.map((l) => l.toFixed(3)).join(" to ")} of its size)`)
  assert.ok(least < 0.1, "nothing was looked at from above")
  // (A tenth of a second: as when what comes in has come to rest, and the half is just being lifted.)
  assert.ok(grows < 1.035, `the page that is read looks ${((grows - 1) * 100).toFixed(1)} % larger, held up`)
  assert.ok(dead <= 3, `it stands still on the way for ${dead} of 30 frames a second: ${slowest}`)
  assert.ok(ms / frames < 5, `${(ms / frames).toFixed(1)} ms to reckon a frame`)
  return `${looked}${OF > 1 ? ` of ${nth}` : ""} ways of ${seconds.map((s) => s.toFixed(2)).join(" to ")} s: the book at one end, the page alone at the other (${gone.toFixed(2)} page widths clear of the window); on the way it never stands still for more than ${dead} of 30 frames a second, something is seen to move ${waits.toFixed(2)} s after a button is pressed at the latest, and between the two scenes at least ${(strip * 100).toFixed(1)} % of each sheet is seen${unseen ? ` (in a narrow window not of the lowest on the right, ${unseen} at most)` : ""}; the page that is read looks ${((grows - 1) * 100).toFixed(1)} % larger at most; at most ${fast.toFixed(2)} page widths a frame, ${(quick * 100).toFixed(1)} % of the window; ${long.map((l) => l.toFixed(2)).join(" to ")} of its size, ${least.toFixed(4)} between two sheets (${near.toFixed(4)} at the spine as it is folded; ${wires} looks at a staple that is in), ${nests} looks at a page inside another on their way round (through it by ${pokes.toFixed(4)} at most), ${looks} looks at whether one lies over the page that is read, ${switched} at what is switched on the way, ${(ms / frames).toFixed(2)} ms a frame; ${small} pages have their small picture`
}

/* ---------------- the site ---------------- */

const helpers = () => {
  window.__book = () => document.querySelector("[data-print-mockup]")?.printMockup
  window.__now = () => { const { view, spread, page, loose, apart, refitting, mode, zoom, fold } = window.__book().getState(); return { t: performance.now(), view, spread, page, loose, apart, busy: refitting, mode, zoom: zoom.s, fold, label: document.querySelector(".pm-counter").textContent } }
  // Every frame from now on until it is called, each right after it has been drawn.
  window.__film = () => {
    const film = [], after = new MessageChannel(); let on = true
    const look = () => { after.port2.postMessage(0); if (on) requestAnimationFrame(look) }
    after.port1.onmessage = () => { if (on) film.push(window.__now()) }
    requestAnimationFrame(look)
    return () => { on = false; return film }
  }
  // Does something as soon as the book is so far on its way (a busy machine is late when it is asked from outside).
  window.__when = (far, act) => new Promise((done, fail) => { let n = 0; const look = () => { const { loose } = window.__now(); if (loose > 0 && loose < 1 && far(loose)) { act?.(); done(window.__now()) } else if (++n > 3000) fail(new Error(`never so far: ${loose}`)); else requestAnimationFrame(look) }; look() })
  window.__press = (view) => document.querySelector(`.pm-caption [data-view="${view}"]`).click()
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  window.__quiet = async () => { const book = window.__book(); for (let i = 0; i < 300; i++) { book.test.renderNow(); const d = book.getDiagnostics(); if (d && !d.pendingTextures && !d.detailPending) return; await wait(20) } }
  window.__go = async (spread) => { const book = window.__book(); for (let i = 0; i < 40 && book.getState().spread !== spread; i++) { await window.__quiet(); book.getState().spread < spread ? book.next() : book.previous(); book.test.advance(6) } await window.__quiet() }
  // The pictures of the sheets that lie under others.
  window.__under = async () => { window.__book().test.under(); await window.__quiet(); await wait(60); await window.__quiet() }
  // What is drawn, on the page's own white.
  window.__draw = () => {
    const { test } = window.__book(), canvas = document.querySelector("canvas.pm-canvas"), stage = test.stage(), W = Math.round(stage.width + 60), H = Math.round(stage.height + 140)
    const flat = Object.assign(document.createElement("canvas"), { width: W, height: H }), pen = flat.getContext("2d", { willReadFrequently: true })
    test.renderNow(); const { width, height, overscan } = test.canvas()
    pen.fillStyle = "#f7f6f4"; pen.fillRect(0, 0, W, H); pen.drawImage(canvas, 30 - overscan.left * stage.width, 60 - overscan.top * stage.height, width, height)
    return pen.getImageData(0, 0, W, H).data
  }
  // How far two of those are apart: on the whole, how many places by more than six levels, and the furthest.
  window.__apart = (a, b) => { let sum = 0, far = 0, most = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); sum += d; if (d > 6) far++; most = Math.max(most, d) } return { mean: sum / (a.length / 4), far, most } }
}
async function open(browser, book, { width = 1440, height = 900, below = book === "off-screen" ? 80 : 150, swap = null, before = null, late = false, ...context } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...context })).newPage()
  page.errors = []
  page.on("pageerror", (error) => page.errors.push(error.message))
  await page.addInitScript(helpers); if (before) await page.addInitScript(before)
  if (swap) for (const [name, body] of Object.entries(swap)) await page.route(new RegExp(`/src/${name.replace(".", "\\.")}(\\?|$)`), (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body }))
  if (late) await page.route(/assets\/booklets\/card\//, (route) => route.abort())
  await page.goto(`${base}/${book}/`, { waitUntil: "load" })
  await page.waitForFunction(() => window.__book()?.getState().ready && document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 60000 })
  await sleep(500)
  if (below !== null) await page.evaluate((below) => { const { top } = document.querySelector(".pm-stage").getBoundingClientRect(); scrollTo({ top: scrollY + top - below, behavior: "instant" }) }, below)
  await sleep(500)
  return page
}
const now = (page) => page.evaluate(() => window.__now())
// (Beside other work a browser may draw four frames a second; the book's clock goes by frames.)
const until = async (page, wanted, what, ms = 30000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(15)) { const state = await now(page); if (wanted(state)) return state } assert.fail(`${what}: ${JSON.stringify(await now(page))}`) }
const rests = (page, view, what) => until(page, (s) => s.view === view && s.loose === (view === "sheet" ? 1 : 0) && !s.busy && !s.mode, what)
const onWay = (page, x) => page.evaluate((x) => window.__when((at) => at > x), x)
const press = (page, view) => page.evaluate((view) => window.__press(view), view)
const film = (page) => page.evaluate(() => { window.__stop = window.__film() }), stop = (page) => page.evaluate(() => window.__stop())
const close = async (page) => { assert.deepEqual(page.errors, []); await page.context().close() }
// The book's clock: a frame counts for no more than a twentieth of a second.
const tick = (a, b) => Math.min(0.05, (b.t - a.t) / 1000)
// Along its way it never goes faster than it should, and never jumps. (Beside other work a frame or
// two may be missed: each is a sixtieth of the way at most.)
function even(frames, what) {
  for (let i = 1; i < frames.length; i++) { const by = Math.abs(frames[i].loose - frames[i - 1].loose); assert.ok(by < 0.06, `${what}: it jumps from ${frames[i - 1].loose.toFixed(2)} to ${frames[i].loose.toFixed(2)}`) }
}
const lasts = (frames) => { let time = 0; for (let i = 1; i < frames.length; i++) if (frames[i].loose > 0 && frames[i].loose < 1) time += tick(frames[i - 1], frames[i]); return time }

const audits = {
  async light(browser) {
    // The same programs, made to say what they reckon: red, how much of the soft box is seen, green, of
    // the room, blue, on what; without the site's own rules for loose paper (floorFragment, PILE).
    let shaders = await readFile(new URL("src/print-paper-shaders.js", root), "utf8")
    const put = (from, to) => { assert.equal(shaders.split(from).length, 2, `the audit no longer finds its place: ${from.slice(0, 80)}`); shaders = shaders.replace(from, () => to) }
    put("  // Premultiplied, drawn with ONE, ONE_MINUS_SRC_ALPHA over the table.\n  outColor = vec4(toSRGB(c) * coverage, coverage);", "  outColor = vec4(1.0 - kept.x, 1.0 - kept.y / 0.6, 0.5, 1.0);")
    put("    lost = mix(lost, (kept.x - kept.z * uThrough) * uKeyShare + kept.y * (1.0 - uKeyShare), uLooseShare);", "    outColor = vec4(1.0 - kept.x, 1.0 - kept.y / 0.6, 0.0, 1.0); return;")
    put("  outColor = mix(vec4(toSRGB(shoulder(c * uExposure)), 1.0), vec4(0.0, 0.0, 0.0, 0.55), hollow);", "  outColor = vec4(0.0, 0.0, 1.0, 1.0);")
    put("mix(smoothstep(${CAST_START.toFixed(4)}, ${CAST_FULL.toFixed(4)}, plane ? over : high), mix(0.42, 1.0, off), table), takes = lies.z < -150.0 ? 0.0 : counts * mix(smoothstep(0.0, ${CAST_FULL.toFixed(4)}, over), 1.0, table);", "smoothstep(0.0, 0.0008, plane ? over : high), takes = lies.z < -150.0 ? 0.0 : counts * smoothstep(0.0, 0.0008, over);")
    put("float least = mix(0.0012, mix(0.03, 0.004, off), table),", "float least = 0.0012,")
    const COLUMNS = 32, ROWS = 14, light = studioLight({ light: -0.52, lightElevation: 55 }, [1, 1, 1]).direction, out = []
    // As they come apart, as they lie there, and as they leave. The levels of 255 they may be apart, as a
    // root mean square: the table's soft box and its room, the sheets'.
    // (And while a half is folded over: bent round, pressed, and as it falls open. What the two halves keep of the
    // room from each other is not reckoned: the tracer's sheets are black, and white ones, lit by the lamp, give it back.)
    // (These moments are asked of the way's own timetable: at, so long after the sheets lie together; after, so long after the
    // first of them has left.)
    const momentsOf = (fold) => {
      const { layout } = layoutOf("pitchfork", fold), { plan, t, length } = planLoose({ layout, spread: 5, page: 10, fan: fold ? fanOf(layout, 5) : null, room: roomFor(WINDOWS[fold][0], layout.aspect, fold) }), at = (q) => (plan.length - q) / length, after = (s) => (t.leave + s) / length
      const loose = [[after(-0.05), 5, 4, 3, 3], [after(0.4), 9, 6, 5, 6]]
      return fold ? loose : [...[0.2, 0.42, 0.56, 0.72].map((q) => [at(q), 9, 9, 9, 40]), [at(-0.35), 5, 4, 3, 3], ...loose, [after(0.6), 9, 6, 5, 6]]
    }
    await Promise.all([[1440, 900, momentsOf(false)], [390, 844, momentsOf(true)]].map(async ([width, height, moments]) => {
      const page = await open(browser, "pitchfork", { width, height, swap: { "print-paper-shaders.js": shaders } }), book = printPublications.pitchfork, { layout } = layoutOf("pitchfork", width < 640)
      await page.evaluate(async () => { await window.__go(5); await window.__under() })
      for (const [x, ...most] of moments) {
        const got = await page.evaluate(({ x, COLUMNS, ROWS }) => {
          const { test } = window.__book(); test.loose(0); test.loose(x); const air = test.air(), camera = test.camera(), { width: w, height: h } = document.querySelector("canvas.pm-canvas"), px = test.probe(0, 0, w, h)
          let s = ""; for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode(...px.subarray(i, i + 32768))
          // every net on one grid
          const again = ({ vertices: v, columns, rows }) => { const out = []; for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLUMNS; c++) { const y = r / ROWS * rows, u = c / COLUMNS * columns, i = Math.min(Math.floor(y), rows - 1), j = Math.min(Math.floor(u), columns - 1), f = y - i, g = u - j; for (let k = 0; k < 8; k++) { const q = (a, b) => v[((i + a) * (columns + 1) + j + b) * 8 + k]; out.push(+((q(0, 0) * (1 - g) + q(0, 1) * g) * (1 - f) + (q(1, 0) * (1 - g) + q(1, 1) * g) * f).toFixed(6)) } } return out }
          return { nets: [...air.loose.sheets, ...(air.fan || []).filter((sheet) => sheet.net)].map((sheet) => again(sheet.net.grid)), piles: air.stacks.map(({ side, rise, base }) => ({ side, rise, base })), vp: [...camera.viewProjection], eye: camera.eye, seen: air.loose.seen, ground: air.loose.ground, w, h, px: btoa(s) }
        }, { x, COLUMNS, ROWS })
        const sheets = [...got.piles.map((pile) => [...fillLeaf(createGrid(COLUMNS, ROWS), stackPose({ ...pile, aspect: book.aspect, mech: layout.inner })).vertices]), ...got.nets], step = width > 640 ? 12 : 9
        const places = await trace({ sheets, columns: COLUMNS, rows: ROWS, vp: got.vp, eye: got.eye, floor: got.ground, light, radius: softBox(0.6), width: got.w, height: got.h, step }), on = new Map(places.map(([a, b, k]) => [`${a},${b}`, k])), px = Buffer.from(got.px, "base64"), apart = [[], [], [], []]
        for (const [a, b, sheet, key, room, falls] of places) {
          // (Where the table is not drawn no shadow lies; out of the window nothing is.)
          if (b < got.seen[0] * got.h + 2 || b > got.seen[1] * got.h - 2) continue
          const i = ((got.h - 1 - b) * got.w + a) * 4, paper = px[i + 2] > 60 && px[i + 2] < 200; if (!px[i + 3]) px[i] = px[i + 1] = 255
          // not where an edge runs between two of them
          if (paper !== sheet >= 0 || [[step, 0], [-step, 0], [0, step], [0, -step]].some(([c, d]) => (on.get(`${a + c},${b + d}`) ?? sheet) !== sheet)) continue
          if (paper) apart[2].push((px[i] - key * 255) * Math.max(0, falls) / light[2]), apart[3].push(px[i + 1] - room * 255); else apart[0].push(px[i] - key * 255), apart[1].push(px[i + 1] - room * 255)
        }
        const rms = apart.map((a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / Math.max(1, a.length))), names = ["the soft box on the table", "the room on the table", "the soft box on the sheets", "the room on the sheets"]
        rms.forEach((v, i) => assert.ok(v < most[i], `${width} px, ${x.toFixed(2)}: ${names[i]} is off by ${v.toFixed(1)} levels (${most[i]} may be)`)); out.push(`${width} px ${x.toFixed(2)} ${rms.map((v) => v.toFixed(1)).join("/")}`)
      }
      await close(page)
    }))
    return `levels off the traced rays (table's soft box / room, sheets'): ${out.join(", ")}`
  },

  async ends(browser, late = false) {
    const out = [], left = late ? [["pitchfork", 390, 844, 6], ["hohhot", 390, 844, 6], ["pitchfork", 1440, 900, 5]]
      : [["pitchfork", 1440, 900, 5], ["enlargements", 390, 844, 5], ["off-screen", 1440, 900, 0], ["off-screen", 1440, 900, 5], ["hohhot", 820, 1180, 4, 7], ["hohhot", 390, 844, 6], ["narrative-design-document", 390, 844, 8], ["enlargements", 1440, 900, 0], ["off-screen", 390, 844, 3], ["pitchfork", 390, 844, 4, 7], ["enlargements", 390, 844, 1], ["enlargements", 390, 844, 9], ["enlargements", 1440, 900, 9], ["enlargements", 390, 844, 9, 17]]
    const work = async () => {
      for (let job = left.shift(); job; job = left.shift()) {
        const [book, width, height, spread, face] = job, page = await open(browser, book, { width, height, late }), what = `${book} at ${width} px, ${face === undefined ? `spread ${spread}` : `page ${face}`}`
        const seen = await page.evaluate(async ({ spread, face, staples }) => {
          const book = window.__book(), { test } = book
          await window.__go(spread); await window.__under()
          if (face !== undefined) { book.setView("sheet"); while (book.getState().page - 1 !== face) book.getState().page - 1 < face ? book.next() : book.previous(); await window.__quiet(); test.loose(0); await window.__under(); test.loose(1); await window.__under() }
          const at = (x) => { test.loose(x); return window.__draw() }, bound = at(0), first = at(0.0002), alone = at(1), last = at(0.9998), again = at(0)
          const eye = (x) => { test.loose(x); const { eye, stageViewProjection } = test.camera(); return [...eye, ...stageViewProjection] }, lies = eye(0), until = (() => { test.loose(0.5); const { t, plan, length } = test.way(); return (t.leave + plan.moves) / length })()
          const stays = Math.max(...Array.from({ length: 12 }, (_, i) => Math.max(...eye(until * (i + 1) / 12 - 1e-6).map((v, k) => Math.abs(v - lies[k])))))
          const seen = { stays, first: window.__apart(bound, first), last: window.__apart(alone, last), again: window.__apart(bound, again), way: window.__apart(bound, at(0.5)), jumps: [], switches: 0 }
          const { switches } = await import("/src/print-loose-model.js"), way = test.way(), all = [...new Set([...switches(way), 0.5, 0.55])].filter((x) => x > 0.001 && x < 0.999)
          for (const x of all) { const before = at(x - 4e-7), { far, most } = window.__apart(before, at(x + 4e-7)); seen.switches++; if (far > (staples ? 90 : 30) && (far > 250 || most > 12)) seen.jumps.push(`${x.toFixed(3)}: ${far} places, up to ${most} levels`) }
          return seen
        // (A wire has no soft edge: a few of its pixels come and go wherever it moves. And an upright edge that stands exactly
        // between two pixels is drawn in the one or in the other by the last digit: a faint line, nobody sees it.)
        }, { spread, face, staples: book === "off-screen" })
        // (Where the legs of a staple go down into the fold a handful of places are a little more or less of steel.)
        for (const [name, { mean, far, most }] of [["the first frame is the book", seen.first], ["the last is the page alone", seen.last], ["and it is the same book again", seen.again]]) assert.ok(mean < 0.35 && far < 160 && most < (far < 20 ? 60 : 40), `${what}: ${name}: ${mean.toFixed(2)} levels off, ${far} places, one by ${most}`)
        assert.ok(seen.stays < 1e-6, `${what}: the camera moves before the others leave`); assert.ok(seen.way.mean > 1, `${what}: nothing is seen half way`); assert.deepEqual(seen.jumps, [], `${what}: it changes in one frame`); out.push(`${book} ${width} ${Math.max(seen.first.mean, seen.last.mean).toFixed(2)} (${seen.switches})`)
        await close(page)
      }
    }
    await Promise.all([work(), work()])
    return `levels off at the two ends at most (and switches on the way without a jump): ${out.join(", ")}`
  },
  late: (browser) => audits.ends(browser, true),

  async clicks(browser) {
    const out = []
    await Promise.all([["pitchfork", 1440, 900, 4], ["hohhot", 390, 844, 5]].map(async ([book, width, height, spread]) => {
      const page = await open(browser, book, { width, height }), what = `${book} at ${width} px`
      await page.evaluate(async (spread) => { await window.__go(spread); await window.__under(); window.__was = window.__draw() }, spread)
      const was = await now(page)
      await film(page); await press(page, "sheet"); const at = await now(page)
      assert.equal(at.view, "sheet", "the button answers at once"); const alone = await rests(page, "sheet", `${what}: taken apart`), there = await stop(page)
      assert.equal(alone.page, was.page, `${what}: the page that is read stays`)
      await film(page); await press(page, "book"); const bound = await rests(page, "book", `${what}: put together`), back = await stop(page)
      assert.equal(bound.spread, was.spread); assert.equal(bound.label, was.label)
      even(there, `${what}, there`); even(back, `${what}, back`)
      for (let i = 1; i < there.length; i++) assert.ok(there[i].loose >= there[i - 1].loose, `${what}: it goes back on its way`)
      for (let i = 1; i < back.length; i++) assert.ok(back[i].loose <= back[i - 1].loose, `${what}: it goes back on its way back`)
      const [a, b] = [lasts(there), lasts(back)]; assert.ok(a > SHORTEST && a < 3.4 && Math.abs(a - b) < 0.2, `${what}: ${a.toFixed(2)} s there and ${b.toFixed(2)} s back`)
      // Turned round half way.
      await film(page); await page.evaluate(() => { window.__press("sheet"); return window.__when((x) => x > 0.45, () => window.__press("book")) })
      await rests(page, "book", `${what}: turned round`); const round = await stop(page); even(round, `${what}, turned round`); assert.ok(Math.max(...round.map((f) => f.loose)) < 1, `${what}: it goes to the end first`)
      // Nine clicks in a second.
      await film(page); await page.evaluate(async () => { for (let i = 0; i < 9; i++) { window.__press(i % 2 ? "book" : "sheet"); await new Promise((r) => setTimeout(r, 40 + (i * 37) % 110)) } })
      await rests(page, "sheet", `${what}: nine clicks`); even(await stop(page), `${what}, nine clicks`); await press(page, "book"); await rests(page, "book", `${what}: and back`)
      const same = await page.evaluate(async () => { await window.__quiet(); return window.__apart(window.__was, window.__draw()) }); assert.ok(same.mean < 0.05 && same.far < 20, `${what}: after all that another picture (${same.mean.toFixed(2)} levels, ${same.far} places)`)
      out.push(`${width} px ${a.toFixed(2)} s there, ${b.toFixed(2)} s back`); await close(page)
      // Before the sheets underneath have their pictures.
      const early = await open(browser, book, { width, height, below: null }); await press(early, "sheet"); await rests(early, "sheet", `${what}: at once`); await press(early, "book"); await rests(early, "book", `${what}: and at once back`); await close(early)
    }))
    return `${out.join("; ")}; turned round, and nine clicks in a second`
  },

  async hand(browser) {
    const page = await open(browser, "pitchfork"), half = (x, view) => page.evaluate(([x, view]) => window.__when((at) => (view === "sheet" ? at > x : at < 1 - x)), [x, view])
    await page.evaluate(async () => { await window.__go(3); await window.__under(); document.querySelector(".pm-hit").focus({ preventScroll: true }) })
    // An arrow on the way is meant for the page after: it comes when this is done.
    await press(page, "sheet"); await half(0.2, "sheet"); await page.keyboard.press("ArrowRight"); assert.equal((await now(page)).page, 7)
    assert.equal((await until(page, (s) => s.loose === 1 && s.page === 8, "the next page, as a sheet")).view, "sheet")
    await press(page, "book"); await half(0.2, "book"); await page.keyboard.press("ArrowLeft"); await until(page, (s) => s.loose === 0 && !s.mode && s.spread === 3, "the page before, in the book")
    // The last page and the first, by their keys.
    await press(page, "sheet"); await half(0.2, "sheet"); await page.keyboard.press("End"); await until(page, (s) => s.loose === 1 && s.page === 20, "the last page"); await press(page, "book"); const end = await rests(page, "book", "at its end"); assert.equal(end.spread, 10)
    await press(page, "sheet"); await half(0.2, "sheet"); await page.keyboard.press("Home"); await until(page, (s) => s.loose === 1 && s.page === 1, "the first page"); await press(page, "book"); await rests(page, "book", "closed"); await page.evaluate(() => window.__go(3))
    // A pull on the way takes hold of nothing. It is a pull at the sheet it is on its way to: the next one comes after it.
    const spot = await page.evaluate(() => { const { test } = window.__book(), r = document.querySelector(".pm-stage").getBoundingClientRect(), p = test.project([0.9, -0.2, 0]); return [r.left + p[0], r.top + p[1]] })
    await film(page); await press(page, "sheet"); await half(0.15, "sheet"); await page.mouse.move(...spot); await page.mouse.down(); await page.mouse.move(spot[0] - 200, spot[1], { steps: 6 }); await page.mouse.up()
    await until(page, (s) => s.loose === 1 && s.page === 8, "pulled at on the way"); assert.ok((await stop(page)).every((f) => !f.mode), "no page turns meanwhile")
    await press(page, "book"); await rests(page, "book", "bound"); await page.mouse.move(...spot); await page.mouse.down(); await page.mouse.move(spot[0] - 260, spot[1], { steps: 8 }); await until(page, (s) => s.mode === "held", "and then the page is in the hand again"); await page.mouse.up(); await until(page, (s) => !s.mode, "let go")
    // With a page in the hand: it comes down first.
    await page.evaluate(() => window.__go(3)); await page.evaluate(() => window.__book().next()); await press(page, "sheet"); assert.equal((await now(page)).loose, 0); await rests(page, "sheet", "after a page that turned"); assert.equal((await now(page)).page, 9); await press(page, "book"); await rests(page, "book", "again bound")
    // A page still in the hand, and Sheet from the keyboard: it is given back, and the book goes on.
    await page.evaluate(() => window.__go(3)); const again = await page.evaluate(() => { const { test } = window.__book(), r = document.querySelector(".pm-stage").getBoundingClientRect(), p = test.project([0.9, -0.2, 0]); return [r.left + p[0], r.top + p[1]] })
    await page.mouse.move(...again); await page.mouse.down(); await page.mouse.move(again[0] - 160, again[1], { steps: 6 }); await until(page, (s) => s.mode === "held", "a page in the hand"); await press(page, "sheet"); await sleep(150); await page.mouse.up()
    assert.equal((await rests(page, "sheet", "Sheet while a page is held")).page, 7); await press(page, "book"); await rests(page, "book", "bound"); await page.evaluate(() => { window.__book().next() }); await until(page, (s) => s.spread === 4 && !s.mode, "and it turns as ever")
    // Pressed while a page turns, it goes to that page, and says so.
    for (const spread of [0, 4]) {
      await page.evaluate((spread) => window.__go(spread), spread); await page.evaluate(() => { window.__book().next(); window.__press("sheet") }); const there = await rests(page, "sheet", "Sheet while a page turns")
      assert.equal(there.page, spread * 2 + 3); const said = await page.evaluate(() => { const book = window.__book(); book.previous(); book.next(); return document.querySelector(".pm-counter").textContent }); assert.equal(there.label, said, "the words under it name the page that lies there"); await press(page, "book"); await rests(page, "book", "bound")
    }
    // The last thing asked for counts: an arrow and then Home is the first page; End, and the other button, is nothing.
    await page.evaluate(async () => { await window.__go(3); document.querySelector(".pm-hit").focus({ preventScroll: true }) }); await press(page, "sheet"); await half(0.2, "sheet"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Home"); await until(page, (s) => s.loose === 1 && s.page === 1, "Home after an arrow"); await sleep(250); assert.equal((await now(page)).page, 1); await press(page, "book"); await rests(page, "book", "bound")
    // The mouse was on the paper a moment ago, and its corner had come up: that is no reason to wait.
    await page.evaluate(() => window.__go(3)); await page.mouse.move(again[0] + 20, again[1] + 60); await page.mouse.move(again[0] + 24, again[1] + 64, { steps: 4 }); await sleep(500)
    const waits = await page.evaluate(async () => { window.__press("sheet"); const from = performance.now(); let frames = 0; while (window.__now().loose === 0 && frames < 600) { await new Promise((r) => requestAnimationFrame(r)); frames++ } return { ms: performance.now() - from, frames } }); assert.ok(waits.ms < 700 || waits.frames < 40, `it waits ${waits.ms.toFixed(0)} ms for a corner to come down`)
    await rests(page, "sheet", "after a corner that was up"); await press(page, "book"); await rests(page, "book", "bound"); await page.mouse.move(10, 10)
    // Enlarged it comes back to its size.
    await page.evaluate(() => window.__book().test.zoom({ s: 2, x: 0.2, y: 0.1 })); await sleep(200); await press(page, "sheet"); const small = await rests(page, "sheet", "enlarged before"); assert.ok(Math.abs(small.zoom - 1) < 1e-6)
    await close(page)
    return `arrows, Home and End come after it, so does a pull; a page in the air comes down first, one in the hand is given back, a corner that is up takes ${Math.round(waits.ms)} ms; an enlarged one gets small`
  },

  async window(browser) {
    const size = (page) => page.evaluate(() => { const { test } = window.__book(), s = test.stage(); return [test.project([1, 0, 0])[0] - test.project([0, 0, 0])[0], s.height] }), near = (a, b, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.8, `${what}: ${a.map((v) => v.toFixed(1))} and ${b.map((v) => v.toFixed(1))}`))
    const across = async () => {
      const page = await open(browser, "hohhot", { width: 1440, height: 1000 }), fresh = await open(browser, "hohhot", { width: 1000, height: 1000 })
      await page.evaluate(async () => { await window.__go(4); await window.__under() }); await fresh.evaluate(async () => { await window.__go(4); window.__book().setView("sheet") })
      await film(page); await press(page, "sheet"); await onWay(page, 0.3); await page.setViewportSize({ width: 1000, height: 1000 })
      await rests(page, "sheet", "another size on the way"); even(await stop(page), "another size"); await sleep(400); near(await size(page), await size(fresh), "as in a window that opened so"); await close(page); await close(fresh)
    }
    const folds = async () => {
      const page = await open(browser, "pitchfork", { width: 690, height: 1000 }), fresh = await open(browser, "pitchfork", { width: 600, height: 1000 })
      await page.evaluate(async () => { await window.__go(4); await window.__under() }); await fresh.evaluate(async () => { await window.__go(4) })
      await press(page, "sheet"); await onWay(page, 0.25); await page.setViewportSize({ width: 600, height: 1000 }); await until(page, (s) => s.loose === 1 && !s.busy && s.fold, "a phone's width on the way")
      await press(page, "book"); const bound = await until(page, (s) => s.loose === 0 && !s.busy && s.fold, "bound again, folded"); assert.equal(bound.spread, 4); await sleep(300); near(await size(page), await size(fresh), "as in a window that opened so")
      await press(page, "sheet"); await onWay(page, 0.4); await page.setViewportSize({ width: 690, height: 1000 }); await press(page, "book"); const open_ = await until(page, (s) => s.loose === 0 && !s.busy && !s.fold, "bound, and open"); assert.equal(open_.spread, 4)
      await close(page); await close(fresh)
    }
    const away = async () => {
      const page = await open(browser, "enlargements", { width: 820, height: 1180 }); await page.evaluate(async () => { await window.__go(3); await window.__under() })
      await press(page, "sheet"); await onWay(page, 0.2); await page.evaluate(() => { window.__from = scrollY; scrollBy({ top: 3200, behavior: "instant" }) }); await until(page, (s) => s.loose === 1 && !s.busy, "out of sight it is there at once", 4000)
      await page.evaluate(() => scrollTo({ top: window.__from, behavior: "instant" })); await sleep(500)
      // A hidden tab: nobody sees it move.
      await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); window.__press("book") }); assert.equal((await now(page)).loose, 0, "in a hidden tab at once")
      await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event("visibilitychange")) }); await sleep(200)
      // The project closed on the way: the sheet goes back with what is seen of it.
      await press(page, "sheet"); await onWay(page, 0.25); await page.keyboard.press("Escape")
      await page.waitForFunction(() => !document.querySelector(".project-card.is-project-preview") && !document.querySelector("[data-print-mockup]"), null, { timeout: 30000 }); await close(page)
    }
    const run = [across, folds, away], work = async () => { for (let one = run.shift(); one; one = run.shift()) await one() }
    await Promise.all([work(), work()])
    return "another size and a phone's width on the way, scrolled away, a hidden tab, the project closed"
  },

  async film(browser) {
    const page = await open(browser, "off-screen", { below: null }), fold = () => page.evaluate(() => { const { p, over, lent } = document.querySelector("[data-print-fold]").printFold.test.state(); return { p, over, lent } })
    await page.waitForFunction(() => document.querySelector("[data-print-fold]")?.dataset.state === "live", null, { timeout: 60000 })
    // A little above its place the film still shows it, closed; the buttons are there already.
    const end = await page.evaluate(() => { const host = document.querySelector("[data-print-fold]"), stage = host.querySelector(".pf-stage"); return scrollY + host.getBoundingClientRect().bottom - stage.offsetHeight - (parseFloat(getComputedStyle(stage).top) || 0) })
    await page.evaluate((y) => scrollTo({ top: y - 60, behavior: "instant" }), end); await sleep(1200); assert.equal((await fold()).over, false, "the film has the picture"); await film(page); await press(page, "sheet")
    const alone = await rests(page, "sheet", "asked for while the film has the picture"); assert.equal(alone.page, 1); assert.equal((await fold()).over, true); assert.ok((await stop(page)).some((f) => f.loose > 0.2 && f.loose < 0.8), "and it is seen being taken apart")
    await page.evaluate(() => window.__under())
    // Its four staples: on their way at first, gone at the end.
    const staples = await page.evaluate(() => { const { test } = window.__book(), out = [0.001, ...Array.from({ length: 40 }, (_, i) => 0.01 * (i + 1)), 0.9].map((x) => { test.loose(x); return test.air().loose.staples.map(({ air }) => air) }); test.loose(1); test.loose(); return out })
    const still = staples.map((airs) => airs.filter((air) => air === 0).length); assert.deepEqual([staples[0].length, staples.at(-1).length], [4, 0]); assert.ok([4, 3, 2, 1, 0].every((n) => still.includes(n)) && still.every((n, i) => !i || n <= still[i - 1]), `the staples come out one after the other: ${still.join(" ")} are still in`)
    // Another version asked for on the way back: bound first, then printed on paper.
    await press(page, "book"); await page.evaluate(() => window.__when((at) => at < 0.7)); await page.evaluate(() => [...document.querySelectorAll(".pm-caption button")].find((b) => b.textContent.trim() === "Paper").click())
    await rests(page, "book", "bound"); await page.waitForFunction(() => window.__book().getState().variant === "paper", null, { timeout: 20000 }); await page.evaluate(() => window.__book().rest()); await page.waitForFunction(() => window.__book().getState().variant === "film" && !window.__book().getState().refitting, null, { timeout: 20000 }); await sleep(600)
    // Scrolled back up into the film on the way.
    await press(page, "sheet"); await onWay(page, 0.2); await page.evaluate((y) => scrollTo({ top: y - 900, behavior: "instant" }), end)
    await page.waitForFunction(() => { const { over } = document.querySelector("[data-print-fold]").printFold.test.state(), { view, loose, spread } = window.__book().getState(); return !over && view === "book" && loose === 0 && spread === 0 }, null, { timeout: 20000 })
    await page.evaluate((y) => scrollTo({ top: y + 4, behavior: "instant" }), end); await page.waitForFunction(() => document.querySelector("[data-print-fold]").printFold.test.state().over, null, { timeout: 20000 }); await press(page, "sheet"); await rests(page, "sheet", "and once more"); await close(page)
    return "asked for from the film, its staples drawn out one by one, paper instead of film on the way, and back up into the film"
  },

  async calm(browser) {
    const page = await open(browser, "pitchfork", { reducedMotion: "reduce" }); await page.evaluate(() => window.__go(4)); await film(page); await press(page, "sheet"); const at = await now(page); assert.equal(at.loose, 1, "at once"); await sleep(200); await press(page, "book"); assert.equal((await now(page)).loose, 0, "and at once back"); await sleep(200)
    const frames = await stop(page); assert.ok(frames.every((f) => f.loose === 0 || f.loose === 1), "no way between with less motion"); assert.equal(frames.at(-1).spread, 4); await close(page)
    // Without WebGL there are flat pages.
    const flat = await open(browser, "pitchfork", { below: null, before: () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...more) { return /webgl/.test(type) ? null : get.call(this, type, ...more) } } })
    await press(flat, "sheet"); await sleep(150); assert.deepEqual(await flat.evaluate(() => { const s = window.__now(); return [s.view, s.loose, s.busy] }), ["sheet", 1, false]); await press(flat, "book"); assert.equal((await now(flat)).view, "book"); await flat.context().close()
    return "at once with less motion, and on flat pages"
  },

  async map(browser) {
    const out = []
    await Promise.all([[1440, 900], [390, 844]].map(async ([width, height]) => {
      const page = await open(browser, "pitchfork", { width, height }); await page.evaluate(async () => { await window.__go(4); await window.__under() }); await page.waitForFunction(() => !document.querySelectorAll("page-strip .page-map-leaf").length, null, { timeout: 30000 }); await sleep(300)
      const seen = await page.evaluate(async () => {
        const strip = document.querySelector("page-strip"), out = [], frame = () => new Promise((r) => requestAnimationFrame(r)), leaves = () => strip.querySelectorAll(".page-map-leaf").length
        for (const view of ["sheet", "book"]) { window.__press(view); for (let i = 0; i < 900; i++) { await frame(); const s = window.__now(); out.push([view, s.loose, s.apart?.gone ?? s.loose, leaves()]); if (i > 5 && !s.busy) break } }
        return out
      })
      const turns = seen.filter(([, loose, , leaf]) => loose > 0 && loose < 1 && leaf).length; assert.equal(turns, 0, `${width} px: a page turns in the strip while the book is taken apart (${turns} frames)`)
      // (Folded, no page lies beside the one that is read, there and here.)
      const gone = width < 640 ? [] : seen.filter(([view]) => view === "sheet").map(([, , g]) => g); gone.forEach((g, i) => assert.ok(!i || (g >= gone[i - 1] - 1e-6 && g - gone[i - 1] < 0.3), `${width} px: the page beside goes from ${gone[i - 1]} to ${g}`));
      // Sheet while a page turns: its leaf in the strip turns to the end, too.
      const turned = await page.evaluate(async () => {
        const strip = document.querySelector("page-strip"), book = window.__book(), out = []; await window.__go(4); await new Promise((r) => setTimeout(r, 700)); book.next(); window.__press("sheet")
        for (let i = 0; i < 900; i++) { await new Promise((r) => requestAnimationFrame(r)); const { theta, mode } = book.getState(); if (!mode) break; out.push([theta, strip.querySelectorAll(".page-map-leaf").length]) } return out
      })
      const lost = turned.filter(([theta, leaf]) => theta > 0.5 && theta < 2.4 && !leaf).length; assert.ok(turned.length > 3 && !lost, `${width} px: the strip loses its leaf while the page still turns (${lost} of ${turned.length} frames)`); await rests(page, "sheet", "and then it is taken apart")
      out.push(`${width} px ${seen.length} frames`); await close(page)
    }))
    return `the page beside goes with the sheets (${out.join(", ")})`
  },

  async speed(browser) {
    const out = []
    await Promise.all([["pitchfork", 1440, 900, 5], ["pitchfork", 390, 844, 5]].map(async ([book, width, height, spread]) => {
      const page = await open(browser, book, { width, height, deviceScaleFactor: 2 }); await page.evaluate(async (spread) => { await window.__go(spread); await window.__under() }, spread)
      // The least of many at each moment: what else the machine is doing is not the book's cost.
      const cost = await page.evaluate(async () => {
        const book = window.__book(), { test } = book, least = (run) => { let best = 1e9; for (let i = 0; i < 9; i++) { const t = performance.now(); run(); test.probe(0, 0, 1, 1); best = Math.min(best, performance.now() - t) } return best / 2 } // (a probe draws once more)
        const turn = [0.6, 1.2, 1.8, 2.4].map((theta) => least(() => test.pose({ direction: 1, theta }))); test.clear()
        const apart = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map((x) => least(() => test.loose(x))), d = book.getDiagnostics(); test.loose(0); test.loose()
        return { turn: Math.max(...turn), apart: Math.max(...apart), mb: d.textureBytes / 1048576 }
      })
      assert.ok(cost.apart < 3 * cost.turn + 3, `${width} px: ${cost.apart.toFixed(1)} ms a frame, ${cost.turn.toFixed(1)} while a page turns`); assert.ok(cost.mb < 170, `${cost.mb.toFixed(0)} MB of pictures`); out.push(`${width} px ${cost.apart.toFixed(1)} ms (a turning page ${cost.turn.toFixed(1)}), ${cost.mb.toFixed(0)} MB`); await close(page)
    }))
    return `the dearest frame, drawn and read back: ${out.join("; ")}`
  },
}

let failed = 0
const said = async (name, run) => { const started = Date.now(); try { console.log(`PASS ${name}: ${await run()} (${Math.round((Date.now() - started) / 1000)} s)`) } catch (error) { failed++; console.log(`FAIL ${name}: ${String(error.stack || error.message).slice(0, 9000)}`) } }
if (parts.includes("paper")) await said("paper", paper)
// The ray tracer and the clock need one engine only.
for (const engine of engines) {
  const left = parts.filter((part) => audits[part] && (engine === "chromium" || !["light", "speed"].includes(part))); if (!left.length) continue
  const browser = await playwright[engine].launch(engine === "chromium" ? { args: ["--force-color-profile=srgb", ...graphicsCard] } : {})
  const work = async () => { for (let part = left.shift(); part; part = left.shift()) await said(`${engine} ${part}`, () => audits[part](browser)) }
  await Promise.all([work(), work()]); await browser.close()
}
process.exitCode = failed ? 1 : 0

// How the OFF SCREEN poster becomes its brochure. at(p) says where every sheet, line and
// staple is at p: 0 the whole poster, 1 the closed brochure in the place of the project's
// mockup. Nothing here keeps a memory or knows the time, so the way back is the way there,
// seen backwards.
//
// The poster's plan is the floor (its cuts, folds and page numbers). The whole poster lies
// on it; the view goes in to the figure, the knife goes through it, the view draws back and
// leans over, and the sheets rise one by one from their places and hang over one another.
// The pack comes down on its own cell, is stapled, and opens on the two cells it came from,
// 6 and 7, while the plan shows where each open page was. Then the plan is gone, the
// brochure closes and comes to lie where every project has its mockup (view.land): there
// the site's own book takes over (print-fold.js).
import { STAPLES, STAPLE_LENGTH, STAPLE_X } from "./print-staples.js"
import {
  COLUMNS, LEAF, PI, STRIP,
  airSheet, boundLeaf, camera, clamp, flyingLeaf, heldPoster, home, mix, newSheet, pileHeight, quat, smooth, smoother, span,
} from "./print-fold-model.js"

// When things happen. One unit is a screen of the play (print-fold.js: how much scroll that is).
export const SCREENS = 11.6
const K = {
  near: [0.1, 0.8], //    in to the figure
  tip: [0.9, 1.86], //    the first cut comes down through it
  pull: [1.26, 2.2], //   the view draws back behind the knife
  ribs: [2.1, 2.54], //   the two cuts across
  calm: [2.48, 2.74], //  the six lie still, a hair apart
  lean: [2.55, 3.45], //  the view leans over
  first: 2.75, every: 0.33, long: 1, // the sheets set off one after another; how long each is on its way
  notes: [5.5, 0.09], //  the page numbers, one by one
  close: [6.38, 6.86], // the pack closes
  row: [6.46, 7.02], //   in to the row of the plan it lies on
  staple: [7.08, 7.9],
  back: [7.82, 8.42], //  upright again
  turn: [[8.3, 0.4], [8.76, 0.4], [9.22, 0.4]],
  last: [9.66, 10.12], // in to the open brochure
  clear: [10.24, 10.54], // the plan rolls in under it, the row of steps goes
  shut: [10.44, 0.74], // the left-hand pages go back over, all together
  land: [10.5, 11.42], //  into the place of the mockup
}
// The last sheet goes first: the cover has to end on top.
const START = [5, 4, 3, 2, 1, 0].map((n) => K.first + n * K.every)
// Way round the stack that already hangs there. It stands over sheet 4's own place, so that
// one goes round it to get on top; sheet 2, from the far row, comes round on the open side.
const AROUND = [[-0.45, 0.35], [1.5, -0.1, 0.6], [-0.75, 0], [1.75, -0.55, 0.55], [-0.3, -0.2], [0.35, -0.1]]
// No two sheets move quite alike.
const RAND = [[0.6, -0.4, 0.7], [-0.5, 0.7, -0.8], [0.3, 0.5, 0.5], [-0.7, -0.3, -0.4], [0.5, 0.2, 0.9], [-0.2, -0.6, -0.6]]
// From here on the brochure lies still in its place.
export const LANDED = (K.land[1] + 0.02) / SCREENS
// How far the dashes of the staples' tracks go in one screen of the play: about a third of
// the scroll itself (Red, 29 Dec: with the scroll and only with it, never falling by themselves).
export const RUN = 2.4

const INK = "0 17 34", RED = "176 20 31"
const FIGURE = -0.235 // where the figure's middle is on the poster
const hang = (k) => 1.05 + (5 - k) * 0.48 // how high leaf k hangs over the plan
const leafX = 0.5 - STRIP // the line the pages bend along lies at x = 0, the spine edge just left of it
const nets = Array.from({ length: 6 }, newSheet)

/* ---------- 0 · the whole poster, then closer ---------- */

// Scrolling goes in to the figure; only then the knife comes, out from under the bar, and
// the view draws back again behind it.
function opening(t, full) {
  const focus = span(t, ...K.near) * (1 - span(t, ...K.pull))
  const height = Math.exp(mix(Math.log(full), Math.log(1.42), focus)), y = FIGURE * focus
  // until the view is there, the cut waits out of sight, just above it
  const blade = t < K.tip[0] ? Math.max(0.55, y + height / 2 + 0.1) : mix(0.55, -3.5, clamp((t - K.tip[0]) / (K.tip[1] - K.tip[0])))
  return { focus, blade, drawn: span(t, ...K.pull) }
}

// A view that shows all of `points` in the middle of the stage, at any shape of screen:
// it finds the height of the frame and the point to look at. side, above, below: free pixels.
function fitted(points, view, { tilt, yaw, side = 24, above = 22, below = 18 }) {
  const { W, top = 0, stage } = view, right = [Math.cos(yaw), Math.sin(yaw), 0], up = [-Math.sin(yaw) * Math.cos(tilt), Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt)]
  let height = 7, target = [0, 0, 0]
  for (let n = 0; n < 6; n++) {
    const cam = camera({ target, height, tilt, yaw }, view), b = [1e9, 1e9, -1e9, -1e9]
    for (const q of points) {
      const [x, y] = cam.project(q)
      b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y)
    }
    const dx = ((b[0] + b[2]) / 2 - W / 2) / cam.px, dy = ((b[1] + b[3]) / 2 - (top + above + (stage - above - below) / 2)) / cam.px
    target = target.map((v, i) => v + right[i] * dx - up[i] * dy)
    height *= Math.max((b[2] - b[0]) / (W - 2 * side), (b[3] - b[1]) / (stage - above - below))
  }
  return { target, height }
}

/* ---------- 1 · the cuts ---------- */

// tip: how far down the blade has come. ribs: 0 to 1, the two cuts that run out from that
// line to both sides. calm: 0 while cut, 1 once the paper lies still again.
function cuts({ tip, ribs, calm }) {
  const out = ribs * 2.5, live = 1 - calm
  const behind = (u) => (u <= 0 ? 0 : smooth(u / 0.3) * Math.exp(-u / 1.15)) // the edge lifts just behind the blade
  const open = (u) => (u <= 0 ? 0 : 0.009 * smooth(u / 0.4) + 0.024 * smooth(u / 3))
  return (k) => {
    const { x, y } = home(k)
    return {
      loose: smooth(ribs),
      wake: live > 0.001 ? (s, yy) => {
        const X = x + s, Y = y + yy, near = (e) => 0.045 * Math.exp(-Math.abs(e) / 0.17), h = behind(out - Math.abs(X))
        return live * (near(X) * behind(Y - tip) + (y > -1 ? near(Y - 1) * h : 0) + (y < 1 ? near(Y + 1) * h : 0))
      } : null,
      // loose, the six lie evenly apart
      gap: (X, Y) => [Math.sign(x) * mix(open(Y - tip), 0.026, calm), y ? Math.sign(y) * mix(open(out - Math.abs(X)), 0.026, calm) : 0],
    }
  }
}
function lying(sheet, k, cut) {
  const { x, y } = home(k), c = cut(k)
  sheet.centre = [x * c.loose, y * c.loose, 0]
  airSheet(sheet, { at: [x, y, 0], wake: c.wake, shift: (v, i) => { const [a, b] = c.gap(v[i], v[i + 1]); v[i] += a; v[i + 1] += b } })
}

/* ---------- 2 · from its place in the poster to its place in the stack ---------- */

// l: 0 lying in the poster, 1 a folded leaf at `goal`. The edge that leads comes off first;
// the sheet arches, folds and glides in. It gains height before it goes across, passes over
// what already hangs there (above) and comes down on its place. wind: how hard the page is
// being scrolled just now; the paper trails a little.
const FOLD = [0.14, 0.68], BANK = 0.26
function flow(sheet, k, l, goal, { cut, wind, above, side }) {
  sheet.centre = null
  const c = home(k), over = above * (1 - smooth((l - 0.7) / 0.3))
  const xy = smoother((l - 0.1) / 0.9), rise = smoother(l / 0.74), round = Math.sin(PI * xy ** (side[2] || 1)), n = 1 - xy
  const at = [mix(c.x, goal[0], xy) + side[0] * round, mix(c.y, goal[1], xy) + side[1] * round, mix(0, goal[2] + over, rise)]
  let dx = goal[0] - c.x, dy = goal[1] - c.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d
  const air = Math.sin(PI * clamp(l)), [, rb, rc] = RAND[k], gust = wind * (1 - smooth((l - 0.72) / 0.28)) * smooth(l / 0.15)
  // it leans into its way, then levels out
  const lean = quat.axis(-dy, dx, 0, -BANK * air * (1 - 1.5 * smooth((l - 0.35) / 0.5)) - 0.06 * gust)
  const q = quat.mul(quat.mul(lean, quat.axis(0, 0, 1, 0.09 * rc * air)), quat.slerp(quat.id, hanging(k), smoother((l - 0.08) / 0.84)))
  const off = clamp(l / 0.34), front = mix(1.25, -1.7, smooth(off)), curl = 0.55 * smooth(off / 0.4) * (1 - smooth((l - 0.12) / 0.3))
  const mine = cut(k), g = mine.gap(c.x, c.y), calm = 1 - smooth(l / 0.2)
  airSheet(sheet, {
    fold: clamp((l - FOLD[0]) / (FOLD[1] - FOLD[0])), at: [at[0] + g[0] * n, at[1] + g[1] * n, at[2]], q, dir: [dx, dy], peel: curl > 0.002 ? [front, curl] : null,
    bow: 0.24 * Math.sin(PI * clamp(l / 0.55)) - 0.12 * Math.sin(PI * clamp((l - 0.5) / 0.5)) + 0.16 * gust, sweep: 0.1 * air + 0.05 * gust, twist: 0.05 * rb * air,
    wake: mine.wake && calm > 0 ? (s, yy) => calm * mine.wake(s, yy) : null,
  })
  const lift = (m) => { for (let i = 2; i < sheet.v.length; i += 8) sheet.v[i] += m; sheet.box[2] += m; sheet.box[5] += m }
  // while it comes off, the rest of it still lies there
  const hold = 1 - smooth(l / 0.32)
  if (hold > 0) lift((at[2] * smooth(l / 0.5) - sheet.box[2]) * hold)
  // and never through the table
  if (sheet.box[2] < 0.003) lift((0.003 - sheet.box[2]) * (1 - smooth((l - 0.6) / 0.3)))
}

// How a leaf hangs there: a hair out of true, each in its own way.
const nod = (k) => { const [ra, rb, rc] = RAND[k]; return [0.016 * rb, 0.016 * ra, 0.005 * rc] }
const hanging = (k) => { const [x, y, z] = nod(k); return quat.mul(quat.axis(0, 0, 1, z), quat.mul(quat.axis(0, 1, 0, y), quat.axis(1, 0, 0, x))) }
// since: how long it has hung there (0 to 1), c: how far the pack has closed.
function hangingLeaf(sheet, k, z, { since, c, wind, x }) {
  sheet.centre = null
  const loose = 1 - c, soft = smooth(since) * loose
  flyingLeaf(sheet, { at: [leafX - 0.5 + x, 0, z], turn: nod(k).map((v) => v * loose), cup: -0.05 * soft - 0.05 * wind * smooth(since), dip: 0.03 * RAND[k][2] * soft })
}

/* ---------- 3 · the pack closes ---------- */

// The top leaf comes down; a leaf waits until the one above reaches it.
const softMin = (a, b, w = 0.03) => { const h = clamp(0.5 + 0.5 * (b - a) / w); return mix(b, a, h) - w * h * (1 - h) }
function pack(c) {
  const z = [mix(hang(0), pileHeight(0), smoother(c))]
  for (let k = 1; k < 6; k++) z[k] = Math.max(pileHeight(k), softMin(hang(k), z[k - 1] - LEAF))
  return z
}
// When it reaches each leaf, as a share of the closing.
const PRESSED = (() => {
  const out = Array(6).fill(1)
  for (let i = 400; i >= 0; i--) pack(i / 400).forEach((z, k) => { if (z < hang(k) - 0.004) out[k] = i / 400 })
  return out
})()

/* ---------- the page numbers beside the leaves ---------- */

// They come when everything hangs still, one after another from the top, and each is gone
// again just before its own leaf is pressed down. out and gone count labels (0 to 6);
// print-fold.js lets them follow the scroll no faster than one can see.
export function notesAt(p) {
  const t = p * SCREENS, [from, each] = K.notes
  return { out: clamp((t - from) / each, 0, 6), gone: PRESSED.reduce((n, c) => n + clamp((t - mix(...K.close, c) + 0.07) / 0.06), 0) }
}
// Where the page rests, they rest whole: no half-written number.
export const settled = ({ out, gone }) => ({ out: Math.round(out), gone: Math.ceil(gone - 1e-6) })
// a leaf's lower outer corner: the fold, at the foot
const corner = ({ v }) => { const i = (COLUMNS / 2) * 8; return [v[i], v[i + 1], v[i + 2]] }
// ends: for each leaf where its line starts, stop: where the lines end and the numbers stand.
function labels(ends, stop, { out, gone }) {
  let s = ""
  ends.forEach(([x, y], k) => {
    const on = clamp(out - k) * (1 - clamp(gone - k)); if (on <= 0) return
    const line = smooth(on / 0.6), number = smooth((on - 0.4) / 0.6), n = (v) => v.toFixed(1)
    s += `<path d="M${n(x + 6)} ${n(y)}H${n(mix(x + 6, stop, line))}" stroke="rgb(${INK} / .55)" fill="none"/>`
    if (number > 0) s += `<clipPath id="pf-note${k}"><rect x="${n(stop + 4)}" y="${n(y - 15)}" width="${n(58 * number)}" height="26"/></clipPath><text clip-path="url(#pf-note${k})" x="${n(stop + 10)}" y="${n(y + 5)}" fill="rgb(${INK})" font-size="16">${k * 2 + 1}<tspan dx="12" fill="rgb(${INK} / .55)">${k * 2 + 2}</tspan></text>`
  })
  return s
}
// The lowest point of the paper and the plan on the canvas: the row of steps stays under it.
export function lowest({ sheets, camera: cam, floor }, H) {
  const m = cam.vp; let low = 1e9
  for (const s of sheets) for (let i = 0; i < s.v.length; i += 32) {
    const x = s.v[i], y = s.v[i + 1], z = s.v[i + 2]
    low = Math.min(low, (m[1] * x + m[5] * y + m[9] * z + m[13]) / (m[3] * x + m[7] * y + m[11] * z + m[15]))
  }
  return floor.reduce((px, q) => Math.max(px, cam.project(q)[1]), (1 - low) / 2 * H)
}

/* ---------- 4 and 5 · staples and book ---------- */

// staples: 0 to 1 for the four of them. A leaf is held first where a staple has gone in.
// back: the turned leaves come back over. live, rest: print-fold-model.js, boundLeaf.
function bookLeaf(sheet, k, { staples, turn, sink, back, live, rest }) {
  sheet.centre = null
  const held = (yy) => {
    let h = 0
    STAPLES.forEach((sy, j) => { h = Math.max(h, smooth((staples * 4 - j - 0.8) / 0.2) * Math.exp(-(((yy - sy) / 0.3) ** 2))) })
    return Math.max(h, smooth((staples - 0.7) / 0.3))
  }
  boundLeaf(sheet, k, smoother(turn), {
    x: 0, press: smooth(clamp((staples - 0.15) / 0.85)), sink, bound: staples >= 1 ? 1 : held,
    grip: [0.96, -0.55 + 0.25 * k], tilt: -0.34 * Math.sin(PI * turn) * (1 - 0.5 * (back ? 1 - turn : turn)), back, live, rest,
  })
}
// Staple j comes down from `HIGH` over the spine in its own quarter of the time.
const HIGH = 2.2
function falling(j, progress, sunk) {
  const press = smooth(clamp((progress - 0.15) / 0.85)), q = clamp((progress * 4 - j) / 0.8), h = HIGH * (1 - q ** 1.35)
  const rest = mix(0.0272, 0.0165, press) + 0.027 * (1 - smooth((progress * 4 - j - 0.8) / 0.2)) - 0.013 * sunk
  return { q, h, z: rest + h }
}
// live, lies: as they lie in the closed mockup ({ x, z, lean }).
function stapleSet(progress, sunk, live, lies) {
  const out = []
  STAPLES.forEach((y, j) => {
    const { q, h, z } = falling(j, progress, sunk)
    // against the light ground it is dark steel, on the red film bright (air)
    if (q > 0) out.push({ x: mix(STAPLE_X - STRIP, lies.x, live), y, z: mix(z, lies.z, live), lean: lies.lean * live, air: smooth(h / 0.35) })
  })
  return out
}
// Red, 29 Dec: a dashed line that is going down, at the place of every staple and as wide
// as one: two hairlines each, the tracks of its two legs. hi: where they begin; come: 0 to 1,
// how far they have come down; run: how far the dashes have gone (from the play's own time,
// so they stand when the page stands and go back up when it goes back); wide: 1 as wide as
// the real staple, more where it is too far off to be read. A staple takes its track with it.
function tracks({ hi, come, staples, x, run, wide }) {
  const out = [], X = STAPLE_X - STRIP + x, half = STAPLE_LENGTH / 2 * wide
  STAPLES.forEach((y, j) => {
    const drawn = smooth(come * 1.3 - j * 0.1), down = falling(j, staples, 0); if (drawn <= 0 || down.q >= 1) return
    const top = staples > 0 && down.q > 0 ? Math.min(hi, down.z) : hi, foot = mix(hi, 0, drawn); if (top - foot < 0.004) return
    out.push({ quad: [X, y + half, foot, X, y - half, foot, X, y + half, top, X, y - half, top], ends: [foot, top], dash: { period: 0.15, on: 0.09, shift: run + j * 0.05 } })
  })
  return out
}

/* ---------- the poster's plan: cuts, folds, page numbers ---------- */

// Which pages lie open while the leaves go over, and so are lit in the plan. A turning leaf
// sweeps the spread from right to left; what its edge has passed belongs to the next pair.
// For each page: which part of its cell is lit, from its left edge to its right.
// cover: how much of page 1 is lit.
function spread(turned, cover) {
  const lit = Array(12).fill(null), right = [0, 2, 4, 6], left = [null, 1, 3, 5]
  let i = turned.findIndex((q) => q < 1)
  if (i < 0) i = 3
  if (i === 3) { lit[right[3]] = [0, 1]; lit[left[3]] = [0, 1]; return lit }
  const edge = Math.cos(PI * smoother(turned[i]))
  lit[right[i]] = [0, Math.min(i === 0 ? cover : 1, Math.max(edge, 0))]
  if (i || turned[0] > 0) lit[right[i + 1]] = [Math.max(edge, 0), 1]
  lit[left[i + 1]] = [1 + Math.min(edge, 0), 1]
  if (i) lit[left[i]] = [0, 1 + Math.min(edge, 0)]
  return lit
}
// Lines on the table, seen by the same camera as the paper. reach and half: how much of the
// plan is there, up and down and to the sides (it rolls in to the row the brochure lies on).
// folds: how much of the middle row's fold lines is left; under the open brochure they
// would run along its edges. pale: the numbers step back while pages are lit.
function plan(cam, { reach, half, folds, lit, pale }) {
  const p = (x, y) => cam.project([x, y, -0.018]), n = (v) => v.toFixed(1), pt = (x, y) => p(x, y).map(n).join(" ")
  const line = (x1, y1, x2, y2, a, dash) => (a > 0.01 ? `<path d="M${pt(x1, y1)}L${pt(x2, y2)}" stroke="rgb(${INK} / ${a.toFixed(2)})" fill="none"${dash ? ' stroke-dasharray="5 5"' : ""}/>` : "")
  const e = 0.012, r = reach - e, w = half - e, rolled = reach < 2.99 || half < 1.99, inner = 0.8 * clamp((r - 1.15) / 0.15)
  const place = (i) => [-1.5 + (i % 4), 2 - 2 * Math.floor(i / 4)]
  let out = "", clips = ""
  lit?.forEach((f, i) => {
    if (!f || f[1] - f[0] < 0.004) return
    const [x, y] = place(i), l = Math.max(-w, x - 0.5 + f[0]), q = Math.min(w, x - 0.5 + f[1]), t = Math.min(r, y + 1), d = Math.max(-r, y - 1)
    if (q <= l || t <= d) return
    const shape = `M${pt(l, t)}L${pt(q, t)}L${pt(q, d)}L${pt(l, d)}Z`
    out += `<path d="${shape}" fill="rgb(${RED})"/>`; clips += `<clipPath id="pf-lit${i}"><path d="${shape}"/></clipPath>`
  })
  out += clips + line(-w, r, w, r, 0.8) + line(-w, -r, w, -r, 0.8) + line(-w, r, -w, -r, 0.8) + line(w, r, w, -r, 0.8)
  out += line(-w, 1, w, 1, inner) + line(-w, -1, w, -1, inner) + line(0, r, 0, -r, 0.8)
  if (w > 1.05) for (const x of [-1, 1]) {
    if (r > 1.01) out += line(x, r, x, 1, 0.5, true) + line(x, -1, x, -r, 0.5, true)
    if (folds > 0.01) { const m = Math.min(1, r) * folds; out += line(x, m, x, -m, 0.5, true) }
  }
  if (rolled) out += `<clipPath id="pf-row"><path d="M${pt(-w, r)}L${pt(w, r)}L${pt(w, -r)}L${pt(-w, -r)}Z"/></clipPath><g clip-path="url(#pf-row)">`
  for (let i = 0; i < 12; i++) {
    const [x, y] = place(i); if (Math.abs(y) - 0.2 > r || Math.abs(x) - 0.2 > w) continue
    const o = p(x, y), a = p(x + 0.1, y), b = p(x, y - 0.1), f = (v) => (v * 0.1).toFixed(4)
    const text = (fill) => `<text transform="matrix(${f(a[0] - o[0])} ${f(a[1] - o[1])} ${f(b[0] - o[0])} ${f(b[1] - o[1])} ${n(o[0])} ${n(o[1])})" text-anchor="middle" dy=".34em" font-size="20" fill="${fill}">${i + 1}</text>`
    out += text(`rgb(${INK} / ${mix(1, 0.45, pale).toFixed(2)})`)
    if (lit?.[i] && lit[i][1] - lit[i][0] > 0.004) out += `<g clip-path="url(#pf-lit${i})">${text("rgb(236 236 236)")}</g>`
  }
  return rolled ? `${out}</g>` : out
}

/* ---------- the play ---------- */

// The eye stands this far off while the poster is whole: turned over in a hand
// (print-fold-hand.js) it stays inside the frame. Lying flat it looks the same from anywhere.
export const FAR = 36

// view: { W, H, top, stage } (print-fold-model.js, camera) and land: the mockup's place,
// { px: pixels a page is wide there, axis: the height on the canvas its lens looks at, dist,
// rise, rest: how each closed leaf lies there, staple: how the staples do }.
// wind: -1 to 1. tags: how many page numbers are out and gone. lines: "before" (the staples'
// tracks come down when the stack closes) or "always" (they are there from the first leaf
// on). hand: how the poster lies in a hand (print-fold-hand.js, pose), or null. open: { n, a },
// the reader had the closed brochure open on its n-th leaf; a: how far that still is so.
export function at(p, view, { wind = 0, tags = notesAt(p), lines = "before", hand = null, open = null } = {}) {
  const t = p * SCREENS, { W, stage, top = 0, land } = view, aspect = W / stage, slim = aspect < 1.1, phone = W < 700
  const o = opening(t, Math.max(6.9, 4.7 / aspect)), cut = cuts({ tip: o.blade, ribs: span(t, ...K.ribs, smooth), calm: span(t, ...K.calm) })
  const c = clamp((t - K.close[0]) / (K.close[1] - K.close[0])), zs = pack(c), staples = clamp((t - K.staple[0]) / (K.staple[1] - K.staple[0]))
  const l = START.map((s) => clamp((t - s) / K.long)), x = STRIP * (1 - smooth(c)) // hanging, the leaves stand exactly over cell 7
  // The pages go over one by one, and at the end come back as one, a hair apart.
  const back = t > K.shut[0], left = back && open?.a > 0 ? open : null
  const turned = nets.map((_, k) => {
    const [a, b] = K.turn[k] || [Infinity, 1], is = back && k < 3 ? 1 - clamp((t - K.shut[0] - 0.014 * (2 - k)) / K.shut[1]) : clamp((t - a) / b)
    return left && k < left.n ? Math.max(is, clamp(left.a + 0.02 * (left.n - 1 - k) * left.a * (1 - left.a) * 4)) : is
  })
  const sink = smooth(turned[0] / 0.4), live = back ? smooth((0.3 - turned[0]) / 0.3) : 0
  if (hand && t < K.tip[0]) heldPoster(nets, hand)
  else nets.forEach((net, k) => {
    if (l[k] <= 0) lying(net, k, cut)
    else if (l[k] < 1) flow(net, k, l[k], [leafX + x, 0, hang(k)], { cut, wind, above: k < 2 ? 0.4 : 0.6, side: slim && k === 3 ? [0.3, -2.7, 0.5] : AROUND[k] })
    else if (staples <= 0) hangingLeaf(net, k, zs[k], { since: (t - START[k] - K.long) / 0.3, c, wind, x })
    else bookLeaf(net, k, { staples, turn: turned[k], sink, back, live, rest: land.rest[k] })
  })

  // For the staples the plan rolls in to the row the brochure lies on. Then it is all there
  // again: page after page is turned, and in the plan one sees where each of them was. Last it
  // rolls in once more, on an upright screen all the way, and the brochure has the picture;
  // and before that closes, what is left of the plan rolls in under it.
  const last = span(t, ...K.last), roll = Math.max(span(t, 6.5, 7.05) * (1 - span(t, 7.86, 8.4)), last), reach = mix(3, 1, roll), half = slim ? mix(2, 1, last) : 2, clear = span(t, ...K.clear)
  // At every lean the view holds the whole plan and as much of the stack as there is to be,
  // so nothing runs off the stage; the opening only goes in from there and comes back.
  const lean = span(t, ...K.lean), near = span(t, ...K.row), drift = clamp((t - 3.4) / 2.95), up = span(t, ...K.back), upright = (1 - up) * lean
  const tilt = 0.98 * upright, yaw = ((slim ? -0.3 : -0.5) + 0.12 * drift) * upright
  const grown = span(t, 3.0, 4.9, smooth), head = lean * (mix(mix(0.1, 1.9, lean), hang(0) + 0.62, span(t, 3.3, 4.7, smooth)) - 0.24 * span(t, 5.1, 5.55, smooth))
  const high = fitted([[-2, 3, 0], [2, 3, 0], [2, -3, 0], [-2, -3, 0], [0, 1, head], [1, 1, head], [1, -1, head]], view, { tilt, yaw, side: slim ? 20 : 87, above: mix(44, 22, lean), below: mix(44, 18, lean) })
  // free room above and below: little for the whole plan, more for the row, whose pages stand up
  const air = (whole, row) => mix(row, whole, (reach - 1) / 2)
  const row = fitted([[-half, reach, 0], [half, reach, 0], [half, -reach, 0], [-half, -reach, 0]], view, {
    tilt, yaw, side: slim ? mix(20, phone ? 22 : 87, last) : mix(180, 40, up),
    above: air(26, mix(slim ? 90 : 70, 0.13 * stage, up)), below: air(24, mix(60, 0.13 * stage, up)),
  })
  const zoom = o.focus, down = span(t, ...K.land), px = stage / Math.exp(mix(mix(Math.log(high.height), Math.log(row.height), near), Math.log(1.42), zoom))
  const target = zoom > 0 ? [high.target[0] * (1 - zoom), mix(high.target[1], FIGURE, zoom), high.target[2] * (1 - zoom)] : high.target.map((v, i) => mix(v, row.target[i], near))
  const lens = { target, height: stage / px, tilt, yaw }, cam = camera(down > 0 ? {
    ...lens, target: [mix(target[0], leafX - 0.5 * smooth(left?.a || 0), down), mix(target[1], land.rise, down), mix(target[2], 0, down)],
    height: stage / Math.exp(mix(Math.log(px), Math.log(land.px), down)), axis: mix(top + stage / 2, land.axis, down), dist: 1 / mix(1 / camera(lens, view).dist, 1 / land.dist, down),
  } : t < K.tip[0] ? { ...lens, dist: 1 / mix(1 / FAR, 1 / camera(lens, view).dist, smooth((t - 0.1) / 0.5)) } : lens, view)

  const cover = span(t, 7.95, 8.28), turning = K.turn[0][0]
  // the brochure itself lies on cells 6 and 7
  const under = o.drawn > 0.5 && clear < 1 ? plan(cam, {
    reach: mix(reach, Math.min(reach, 0.95), clear), half: mix(half, 0.92, clear), folds: 1 - span(t, turning - 0.1, turning + 0.35),
    lit: cover > 0 ? spread(turned.slice(0, 3), cover).map((v, i) => (i === 5 || i === 6 ? null : v)) : null, pale: cover,
  }) : ""
  // The page numbers are tied to the corners of the leaves themselves; they stand on bare
  // ground, clear of the plan's own edge.
  let ink = ""
  if (tags.out > 0) {
    const right = Math.max(...[0, 5].map((k) => cam.project([1, -1, hang(k)])[0])), low = cam.project([1, -1, hang(5)])[1] + 14, u = cam.project([2, 3, 0]), v = cam.project([2, -3, 0])
    const rim = low > u[1] && low < v[1] ? mix(u[0], v[0], (low - u[1]) / (v[1] - u[1])) : 0
    ink = labels(nets.map((s) => cam.project(corner(s))), Math.min(W - 58, Math.max(right + (slim ? 34 : 88), rim + 2)), tags)
  }
  const come = lines === "always" ? (t - 3.3) / 0.6 : (t - K.close[0]) / 0.32
  return {
    sheets: nets, camera: cam, ink: under + ink, shade: mix(1, 0.72, lean * (1 - near)),
    // the light is seen from where the lens would stand, not from where the eye is
    eye: t < K.tip[0] ? camera(lens, view).eye : cam.eye,
    // uncut, the six sheets throw one shadow; closed, the brochure has the mockup's own look
    whole: t < K.tip[0], live: back ? smooth((t - K.land[0]) / (K.land[1] - K.land[0] - 0.1)) * (1 - smooth((left?.a || 0) / 0.35)) : 0,
    floor: under && clear <= 0 ? [[-half, -reach, 0], [half, -reach, 0]] : [],
    staples: stapleSet(staples, smooth((turned[0] - 0.5) / 0.2), live, land.staple),
    tracks: come > 0 && staples < 1 ? tracks({ hi: mix(mix(1.6, hang(0) + 0.34, grown), 2.24, smooth(c)), come: clamp(come), staples, x, run: t * RUN, wide: mix(1.6, 1, near) }) : [],
    // cut, fold, stack, staple, open
    step: t < K.tip[0] ? -1 : t < START[5] ? 0 : t < START[0] + 0.8 ? 1 : t < K.staple[0] ? 2 : t < turning ? 3 : 4,
    // the row of steps has done its work
    leave: smooth((t - K.clear[0]) / (K.clear[1] - K.clear[0])),
  }
}

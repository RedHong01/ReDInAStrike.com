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
import { bookletFolios } from "./booklet-folios.js"
import { STAPLES, STAPLE_LENGTH, STAPLE_LIES, STAPLE_X } from "./print-staples.js"
import {
  COLUMNS, LEAF, PI, STRIP,
  airSheet, boundLeaf, camera, clamp, flyingLeaf, heightAt, heldPoster, home, mix, newSheet, pileHeight, quat, smooth, smoother, span,
} from "./print-fold-model.js"

// When things happen. One unit is a screen of the play (print-fold.js: how much scroll that is).
export const SCREENS = 11.46
const K = {
  near: [0.18, 0.86], //  in to the figure
  tip: [0.9, 1.86], //    the first cut comes down through it
  pull: [1.26, 2.2], //   the view draws back behind the knife
  ribs: [[2.04, 2.36], [2.24, 2.56]], // the two cuts across, one after the other
  calm: [2.5, 2.76], //   the six lie still, a finger apart
  lean: [2.55, 3.45], //  the view leans over
  first: 2.75, every: 0.33, long: 1, // the sheets set off one after another; how long each is on its way
  notes: [5.5, 0.09], //  the page numbers, one by one
  close: [6.38, 6.86], // the pack closes
  row: [6.46, 7.02], //   in to the row of the plan it lies on
  staple: [7.08, 7.9],
  back: [7.82, 8.42], //  upright again
  turn: [[8.3, 0.4], [8.76, 0.4], [9.22, 0.4]],
  last: [9.46, 10.12], // in to the open brochure, while its last page still comes down
  clear: [10.24, 10.54], // the plan rolls in under it, the row of steps goes
  shut: [10.44, 0.74], // the left-hand pages go back over, all together
  land: [10.5, 11.44], //  into the place of the mockup, and there it is at once
  // and as large as that. Half way the pages stand up to the bar: if it has to grow it grows after that,
  // if it has to shrink (a narrow window, a very wide one) it does so before.
  grow: [10.76, 11.44], shrink: [10.44, 11.2],
}
// The last sheet goes first: the cover has to end on top.
const START = [5, 4, 3, 2, 1, 0].map((n) => K.first + n * K.every)
// Way round the stack that already hangs there. It stands over sheet 4's own place, so that
// one goes round it to get on top; sheet 2, from the far row, comes round on the open side.
const AROUND = [[-0.45, 0.35], [1.66, -0.1, 0.6, 0.6], [-0.75, 0], [1.8, -0.62, 0.5], [-0.3, -0.2], [0.35, -0.1]]
// No two sheets move quite alike.
const RAND = [[0.6, -0.4, 0.7], [-0.5, 0.7, -0.8], [0.3, 0.5, 0.5], [-0.7, -0.3, -0.4], [0.5, 0.2, 0.9], [-0.2, -0.6, -0.6]]
// When each of the five steps begins (project-pages.js names them).
const STEPS = [K.tip[0], START[5], START[0] + 0.8, 6.98, K.turn[0][0]]
// From here on the brochure lies as good as still in its place (a pixel to go).
export const LANDED = (K.land[1] - 0.06) / SCREENS
// Until here nothing has moved yet: the poster answers a hand, and says so.
export const HANDS = K.near[0]
// From here on the brochure closes: it already looks like the site's own book.
export const CLOSING = K.shut[0]
// How far the dashes of the staples' tracks go in one screen of the play: about a third of
// the scroll itself (Red, 29 Dec: with the scroll and only with it, never falling by themselves).
export const RUN = 2.4

const RED = "176 20 31" // the lines and numbers take the colour of the page's ink (currentColor)
const FOLIO = bookletFolios.offscreen // what a reader calls each page, as it is printed on it
const FIGURE = -0.235 // where the figure's middle is on the poster
const CLOSE = [1.42, 1.6] // how much of the poster's height the stage shows then, and all there is of the canvas, at most
export const FOOT = 56 // px at the foot of the stage for the row of steps
const hang = (k) => 1.05 + (5 - k) * 0.48 // how high leaf k hangs over the plan
const leafX = 0.5 - STRIP // the line the pages bend along lies at x = 0, the spine edge just left of it
const nets = Array.from({ length: 6 }, newSheet)

/* ---------- 0 · the whole poster, then closer ---------- */

// Scrolling goes in to the figure; only then the knife comes, out from under the bar, and
// the view draws back again behind it.
// Close, the picture is the silver field alone, down to the foot of the canvas: the red one under
// it begins at -1. (The steps have left by then, and the window may go on under the stage.)
function opening(t, full, { H, top = 0, stage }) {
  const foot = (H - top) / stage, close = Math.min(CLOSE[0], CLOSE[1] / foot), focus = span(t, ...K.near) * (1 - span(t, ...K.pull)), aim = Math.max(FIGURE, -0.985 + close * (foot - 0.5))
  const height = Math.exp(mix(Math.log(full), Math.log(close), focus)), y = aim * focus
  // until the view is there, the cut waits out of sight, just above it
  const above = close / 2 + 0.08, blade = t < K.tip[0] ? Math.max(aim + above, y + height / 2 + 0.08) : mix(aim + above, -3.5, clamp((t - K.tip[0]) / (K.tip[1] - K.tip[0])))
  return { focus, blade, aim, close }
}

// Evenly from 0 to 1, but without a jerk at either end.
function even(q, e = 0.15) {
  q = clamp(q)
  return (q < e ? q * q / (2 * e) : q > 1 - e ? 1 - e - (1 - q) ** 2 / (2 * e) : q - e / 2) / (1 - e)
}

// The largest of some numbers, without a jerk where another one becomes it; w: how softly.
const most = (list, w) => { const m = Math.max(...list); return m + w * Math.log(list.reduce((sum, v) => sum + Math.exp((v - m) / w), 0)) }

// A view that shows all of `points` in the middle of the stage, at any shape of screen:
// it finds the height of the frame and the point to look at. side, above, below: free pixels.
// soft, either: 0 to 1; seen aslant, first one point is the outermost and then another; now the
// width counts and then the height. (Lying straight, two always are, and nothing changes.)
function fitted(points, view, { tilt, yaw, side = 24, above = 22, below = 18, soft = 1, either = soft }) {
  const { W, top = 0, stage } = view, right = [Math.cos(yaw), Math.sin(yaw), 0], up = [-Math.sin(yaw) * Math.cos(tilt), Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt)]
  let height = 7, target = [0, 0, 0]; const px = 20 * soft + 0.01
  for (let n = 0; n < 6; n++) {
    const cam = camera({ target, height, tilt, yaw }, view), seen = points.map((q) => cam.project(q))
    const b = [-most(seen.map(([x]) => -x), px), -most(seen.map(([, y]) => -y), px), most(seen.map(([x]) => x), px), most(seen.map(([, y]) => y), px)]
    const dx = ((b[0] + b[2]) / 2 - W / 2) / cam.px, dy = ((b[1] + b[3]) / 2 - (top + above + (stage - above - below) / 2)) / cam.px
    target = target.map((v, i) => v + right[i] * dx - up[i] * dy)
    height *= most([(b[2] - b[0]) / (W - 2 * side), (b[3] - b[1]) / (stage - above - below)], 0.1 * either + 1e-4)
  }
  return { target, height }
}

/* ---------- 1 · the cuts ---------- */

// tip: how far down the blade has come. ribs: 0 to 1, how far the upper and the lower of the two
// cuts have run out from that line to both sides. calm: 0 while cut, 1 once the paper lies still again.
const APART = 0.042
function cuts({ tip, ribs, calm }) {
  const out = ribs.map((r) => r * 2.5), live = 1 - calm
  const behind = (u) => (u <= 0 ? 0 : smooth(u / 0.3) * Math.exp(-u / 1.15)) // the edge lifts just behind the blade
  const open = (u) => (u <= 0 ? 0 : 0.009 * smooth(u / 0.4) + 0.024 * smooth(u / 3))
  // The two across are seen from further off, along the border of red and silver: they open at once.
  const part = (u) => (u <= 0 ? 0 : 0.028 * smooth(u / 0.3) + 0.012 * smooth(u / 2))
  return (k) => {
    const { x, y } = home(k), mine = y > 0 ? 0 : 1
    return {
      loose: smooth(ribs[mine]),
      wake: live > 0.001 ? (s, yy) => {
        const X = x + s, Y = y + yy, near = (e) => 0.045 * Math.exp(-Math.abs(e) / 0.17), h = (i) => behind(out[i] - Math.abs(X))
        return live * (near(X) * behind(Y - tip) + (y > -1 ? near(Y - 1) * h(0) : 0) + (y < 1 ? near(Y + 1) * h(1) : 0))
      } : null,
      // loose, the six lie evenly apart
      gap: (X, Y) => [Math.sign(x) * mix(open(Y - tip), APART, calm), y ? Math.sign(y) * mix(part(out[mine] - Math.abs(X)), APART, calm) : 0],
    }
  }
}
// air: 0 to 1, how much a sheet is in the air: there a light goes over it as a narrow band.
function lying(sheet, k, cut) {
  const { x, y } = home(k), c = cut(k)
  sheet.air = 0; sheet.centre = [x * c.loose, y * c.loose, 0]
  airSheet(sheet, { at: [x, y, 0], wake: c.wake, shift: (v, i) => { const [a, b] = c.gap(v[i], v[i + 1]); v[i] += a; v[i + 1] += b } })
}

/* ---------- 2 · from its place in the poster to its place in the stack ---------- */

// l: 0 lying in the poster, 1 a folded leaf at `goal`. The edge that leads comes off first;
// the sheet arches, folds and glides in. It gains height before it goes across, passes over
// what already hangs there (above) and comes down on its place. wind: how hard the page is
// being scrolled just now; the paper trails a little.
const FOLD = [0.14, 0.68], BANK = 0.26
// x ** e: how early a sheet swings out (e below 1), but not with a jerk.
const early = (x, e) => ((x + 0.005) ** e - 0.005 ** e) / (1.005 ** e - 0.005 ** e)
function flow(sheet, k, l, goal, { cut, wind, above, side }) {
  sheet.centre = null; sheet.air = smooth(l / 0.12)
  const c = home(k), over = above * (1 - smooth((l - 0.7) / 0.3))
  const xy = smoother((l - 0.1) / 0.9), rise = smoother(l / 0.74), round = Math.sin(PI * early(xy, side[2] || 1)), n = 1 - xy
  const at = [mix(c.x, goal[0], xy) + side[0] * round, mix(c.y, goal[1], xy) + side[1] * round, mix(0, goal[2] + over, rise)]
  let dx = goal[0] - c.x, dy = goal[1] - c.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d
  const air = Math.sin(PI * clamp(l)), [, rb, rc] = RAND[k], gust = wind * (1 - smooth((l - 0.72) / 0.28)) * smooth(l / 0.15)
  // it leans into its way, then levels out
  const lean = quat.axis(-dy, dx, 0, -BANK * air * (1 - 1.5 * smooth((l - 0.35) / 0.5)) - 0.06 * gust)
  // and one that comes out from behind the stack shows its face, not its edge, to whoever looks
  const face = quat.axis(0.9, -0.43, 0, (side[3] || 0) * smooth((l - 0.02) / 0.34) * (1 - smooth((l - 0.4) / 0.26)))
  const q = quat.mul(face, quat.mul(quat.mul(lean, quat.axis(0, 0, 1, 0.09 * rc * air)), quat.slerp(quat.id, hanging(k), smoother((l - 0.08) / 0.84))))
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
  // and never through the table; it comes off it without a jerk
  const soft = 0.07 * smooth((l - 0.06) / 0.2) + 1e-6, under = 0.003 - sheet.box[2]
  lift((Math.max(under, 0) + soft * Math.log1p(Math.exp(-Math.abs(under) / soft))) * (1 - smooth((l - 0.6) / 0.3)))
}

// How a leaf hangs there: a hair out of true, each in its own way.
const nod = (k) => { const [ra, rb, rc] = RAND[k]; return [0.016 * rb, 0.016 * ra, 0.005 * rc] }
const hanging = (k) => { const [x, y, z] = nod(k); return quat.mul(quat.axis(0, 0, 1, z), quat.mul(quat.axis(0, 1, 0, y), quat.axis(1, 0, 0, x))) }
// since: how long it has hung there (0 to 1), c: how far the pack has closed, own: how much
// of its own shape it still has.
function hangingLeaf(sheet, k, z, { since, c, own, wind, x }) {
  const loose = 1 - smooth(c), soft = smooth(since) * own
  sheet.centre = null; sheet.air = loose
  flyingLeaf(sheet, { at: [leafX - 0.5 + x, 0, z], turn: nod(k).map((v) => v * own), cup: -0.05 * soft - 0.05 * wind * smooth(since) * loose, dip: 0.03 * RAND[k][2] * soft, meet: smooth(since) })
}

/* ---------- 3 · the pack closes ---------- */

// The top leaf comes down; a leaf waits until the one above reaches it.
const softMin = (a, b, w = 0.03) => { const h = clamp(0.5 + 0.5 * (b - a) / w); return mix(b, a, h) - w * h * (1 - h) }
function pack(c) {
  const z = [mix(hang(0), pileHeight(0), smoother(c))]
  for (let k = 1; k < 6; k++) z[k] = Math.max(pileHeight(k), softMin(hang(k), z[k - 1] - LEAF))
  return z
}
// Leaves that touch lie flat on each other: the nearer the next one comes, above or below,
// the less a leaf keeps of the way it hung there.
const ownShape = (z, k) => smooth(Math.min(k ? z[k - 1] - z[k] - LEAF : 1, z[k] - (k < 5 ? z[k + 1] + LEAF : pileHeight(5))) / 0.42)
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
    s += `<path d="M${n(x + 6)} ${n(y)}H${n(mix(x + 6, stop, line))}" stroke="currentColor" stroke-opacity=".55" fill="none"/>`
    if (number > 0) s += `<clipPath id="pf-note${k}"><rect x="${n(stop + 4)}" y="${n(y - 15)}" width="${n(58 * number)}" height="26"/></clipPath><text clip-path="url(#pf-note${k})" x="${n(stop + 10)}" y="${n(y + 5)}" fill="currentColor" font-size="16">${FOLIO[k * 2]}<tspan dx="12" fill-opacity=".55">${FOLIO[k * 2 + 1]}</tspan></text>`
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

// How far staple j has been driven in, once it has come down to the paper (0 to 1), and how much
// the pile has been pressed by all of them.
const driven = (j, staples) => smooth((staples * 4 - j - 0.8) / 0.2)
const pressed = (staples) => STAPLES.reduce((sum, _, j) => sum + driven(j, staples), 0) / 4
const CURL = 0.5
// staples: 0 to 1 for the four of them. A leaf is held first where a staple has gone in.
// back: the turned leaves come back over. live, rest: print-fold-model.js, boundLeaf.
function bookLeaf(sheet, k, { staples, turn, under, sink, back, live, rest }) {
  sheet.centre = null; sheet.air = 0
  // Its lower corner is what the hand has: it goes first, and the upper one lies down last.
  // (Near the pile it only ever stands further off it than the rest, on either side.)
  const u = back ? 1 - turn : turn, far = smooth((u - 0.15) / 0.7), much = (back ? -CURL : CURL) * Math.sin(PI * u)
  const curl = Math.abs(much) > 1e-4 ? (yy) => much * (mix(((1 - yy) / 2) ** 1.8, 1 - ((1 + yy) / 2) ** 1.8, far) - far) : null
  const held = (yy) => STAPLES.reduce((h, sy, j) => Math.max(h, driven(j, staples) * Math.exp(-(((yy - sy) / 0.3) ** 2))), driven(3, staples))
  boundLeaf(sheet, k, smoother(turn), {
    press: pressed(staples), sink, bound: staples >= 1 ? 1 : held,
    grip: [0.96, -0.55 + 0.25 * k], tilt: -0.34 * Math.sin(PI * turn) * (1 - 0.5 * (back ? 1 - turn : turn)), back, live, rest, lead: 0.4, under: under * pressed(staples), curl,
  })
}
// Staples and their tracks come from out of sight, whatever the shape of the screen: how high over
// the spine that is, for each of the four, over the upper edge of the frame (canvas H high).
function outOfSight({ vp: m }, H, least) {
  const x = STAPLE_X - STRIP, k = 1 + 4 / H
  return STAPLES.map((y) => {
    const n = y - STAPLE_LENGTH / 2 // the leg that is nearer to the eye goes last
    return Math.max(least, (k * (m[3] * x + m[7] * n + m[15]) - m[1] * x - m[5] * n - m[13]) / (m[9] - k * m[11]) + 0.06)
  })
}
// Staple j comes down from high[j] over the spine in its own quarter of the time. sunk: a page has
// gone over it, and lies lower than the wire did: it goes right under it, or it would look through.
function falling(j, progress, sunk, high) {
  const q = clamp((progress * 4 - j) / 0.8), h = high[j] * (1 - q ** 1.35)
  const rest = mix(0.0272, 0.0165, pressed(progress)) + 0.027 * (1 - driven(j, progress)) - 0.0205 * sunk
  return { q, h, z: rest + h }
}
// live, lies: as they lie in the closed mockup ({ x, z, lean }). cover: the leaf they are driven
// into, while it lies still: it gives way under them, and they lie on it.
function stapleSet(progress, sunk, high, live, lies, cover) {
  const out = []
  STAPLES.forEach((y, j) => {
    const { q, h, z: comes } = falling(j, progress, sunk, high), z = cover && q > 0 ? Math.max(comes, heightAt(cover, STAPLE_X - 1, y) + STAPLE_LIES) : comes
    // against the light ground it is dark steel, on the red film bright (air); it turns on its way down
    if (q > 0) out.push({ x: mix(STAPLE_X - STRIP, lies.x, live), y, z: mix(z, lies.z, live), lean: lies.lean * live, air: smooth(h / 1.3) })
  })
  return out
}
// Red, 29 Dec: a dashed line that is going down, at the place of every staple and as wide
// as one: two hairlines each, the tracks of its two legs. high: where they begin; come: 0 to 1,
// how far they have come down; run: how far the dashes have gone (from the play's own time,
// so they stand when the page stands and go back up when it goes back); wide: 1 as wide as
// the real staple, more where it is too far off to be read. A staple takes its track with it.
function tracks({ high, come, staples, x, run, wide }) {
  const out = [], X = STAPLE_X - STRIP + x, half = STAPLE_LENGTH / 2 * wide
  STAPLES.forEach((y, j) => {
    const drawn = smooth(come * 1.3 - j * 0.1), down = falling(j, staples, 0, high), hi = high[j]; if (drawn <= 0 || down.q >= 1) return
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
// Lines on the table, seen by the same camera as the paper. reach, left, right: how much of the
// plan is there, up and down and to either side (it rolls in to the row the brochure lies on).
// bare: for each sheet, how far it has come off its cells: what is under a sheet that still lies
// there is not drawn, nor does it look out through the cuts beside it. told: how much of the
// i-th number is to be seen. folds: how much is left of
// the fold line in the middle row, on the left and on the right of the brochure (under its edges
// they would look like a seam). pale: the numbers step back while pages are lit.
const MARGIN = 0.05 // a lit cell keeps clear of the lines round it, and of the brochure beside it
function plan(cam, { reach, left, right, bare, told, folds, lit, pale }) {
  const p = (x, y) => cam.project([x, y, -0.018]), n = (v) => v.toFixed(1), pt = (x, y) => p(x, y).map(n).join(" ")
  const line = (x1, y1, x2, y2, a, dash) => (a > 0.01 ? `<path d="M${pt(x1, y1)}L${pt(x2, y2)}" stroke="currentColor" stroke-opacity="${a.toFixed(2)}" fill="none"${dash ? ' stroke-dasharray="5 5"' : ""}/>` : "")
  const e = 0.012, r = reach - e, wl = left - e, wr = right - e, closer = smooth((r - 1.08) / 0.6), inner = 0.8 * closer, place = (i) => [-1.5 + (i % 4), 2 - 2 * Math.floor(i / 4)]
  let out = "", clips = ""
  lit?.forEach((f, i) => {
    if (!f || f[1] - f[0] < 0.004) return
    const [x, y] = place(i), from = x - 0.5 + MARGIN, wide = 1 - 2 * MARGIN, l = Math.max(-wl + MARGIN, from + wide * f[0]), q = Math.min(wr - MARGIN, from + wide * f[1]), t = Math.min(r, y + 1) - MARGIN, d = Math.max(-r, y - 1) + MARGIN
    if (q <= l || t <= d) return
    const shape = `M${pt(l, t)}L${pt(q, t)}L${pt(q, d)}L${pt(l, d)}Z`
    out += `<path d="${shape}" fill="rgb(${RED})"/>`; clips += `<clipPath id="pf-lit${i}"><path d="${shape}"/></clipPath>`
  })
  out += clips
  // One line right through, unless what lies beside its parts is not off yet.
  const run = (parts, draw) => { for (let i = 0; i < parts.length;) { let j = i; while (j + 1 < parts.length && parts[j + 1][2] === parts[i][2]) j++; out += draw(parts[i][0], parts[j][1], parts[i][2]); i = j + 1 } }
  const rows = [[r, 1, 0], [Math.min(1, r), -Math.min(1, r), 1], [-1, -r, 2]].filter(([a, b]) => a > b), cell = (row, side) => bare[row * 2 + side], both = Math.max
  const down = (x, of) => run(rows.map(([a, b, row]) => [a, b, of(row)]), (a, b, v) => line(x, a, x, b, 0.8 * v)), across = (y, a, of) => run([[-wl, 0, of(0)], [0, wr, of(1)]], (x1, x2, v) => line(x1, y, x2, y, a * v))
  across(r, 0.8, (side) => cell(rows[0][2], side)); across(-r, 0.8, (side) => cell(rows.at(-1)[2], side))
  down(-wl, (row) => cell(row, 0)); down(wr, (row) => cell(row, 1)); down(0, (row) => both(cell(row, 0), cell(row, 1)))
  across(1, inner, (side) => both(cell(0, side), cell(1, side))); across(-1, inner, (side) => both(cell(1, side), cell(2, side)))
  for (const [x, w, side] of [[-1, wl, 0], [1, wr, 1]]) if (w > 1.02) for (const [a, b, row] of rows) if (a - b > 0.01) out += line(x, a, x, b, 0.5 * smooth((w - 1.02) / 0.3) * cell(row, side) * (row === 1 ? folds[side] : closer), true)
  for (let i = 0; i < 12; i++) {
    // it is gone before the plan's edge comes to it, and takes its time
    const [x, y] = place(i), room = Math.min(smooth((r - Math.abs(y) - 0.12) / 0.7), smooth(((x < 0 ? wl : wr) - Math.abs(x) - 0.12) / 0.3)) * told(i)
    if (room <= 0) continue
    const o = p(x, y), a = p(x + 0.1, y), b = p(x, y - 0.1), f = (v) => (v * 0.1).toFixed(4)
    const text = (fill, opacity) => `<text transform="matrix(${f(a[0] - o[0])} ${f(a[1] - o[1])} ${f(b[0] - o[0])} ${f(b[1] - o[1])} ${n(o[0])} ${n(o[1])})" text-anchor="middle" dy=".34em" font-size="20" fill="${fill}" fill-opacity="${(opacity * room).toFixed(2)}">${FOLIO[i]}</text>`
    out += text("currentColor", mix(1, 0.45, pale))
    if (lit?.[i] && lit[i][1] - lit[i][0] > 0.004) out += `<g clip-path="url(#pf-lit${i})">${text("rgb(236 236 236)", 1)}</g>`
  }
  return out
}

/* ---------- the play ---------- */

// The eye stands this far off while the poster is whole: turned over in a hand
// (print-fold-hand.js) it stays inside the frame. Lying flat it looks the same from anywhere.
export const FAR = 36

// view: { W, H, top, stage } (print-fold-model.js, camera) and land: the mockup's place,
// { px: pixels a page is wide there, axis: the height on the canvas its lens looks at, dist,
// rise, rest: how each closed leaf lies there, left: and turned, staple: how the staples do }.
// wind: -1 to 1. tags: how many page numbers are out and gone. lines: "before" (the staples'
// tracks come down when the stack closes) or "always" (they are there from the first leaf
// on). hand: how the poster lies in a hand (print-fold-hand.js, pose), or null. open: { n, a },
// the reader had the closed brochure open on its n-th leaf; a: how far that still is so.
export function at(p, view, { wind = 0, tags = notesAt(p), lines = "before", hand = null, open = null } = {}) {
  const t = p * SCREENS, { W, stage, top = 0, land } = view, aspect = W / stage, slim = aspect < 1.1, phone = W < 700
  const o = opening(t, Math.max(6.9, 4.7 / aspect), view), cut = cuts({ tip: o.blade, ribs: K.ribs.map((r) => span(t, ...r, smooth)), calm: span(t, ...K.calm) })
  const c = clamp((t - K.close[0]) / (K.close[1] - K.close[0])), zs = pack(c), staples = clamp((t - K.staple[0]) / (K.staple[1] - K.staple[0]))
  const l = START.map((s) => clamp((t - s) / K.long)), x = STRIP * (1 - smooth(c)) // hanging, the leaves stand exactly over cell 7
  // The pages go over one by one, and at the end come back as one, a hair apart.
  const back = t > K.shut[0], left = back && open?.a > 0 ? open : null
  const turned = nets.map((_, k) => {
    const [a, b] = K.turn[k] || [Infinity, 1], is = back && k < 3 ? 1 - clamp((t - K.shut[0] - 0.014 * (2 - k)) / K.shut[1]) : clamp((t - a) / b)
    return left && k < left.n ? Math.max(is, clamp(left.a + 0.02 * (left.n - 1 - k) * left.a * (1 - left.a) * 4)) : is
  })
  // Closed, and as long as it is left open, it lies as the live book does.
  const sink = smooth(turned[0] / 0.4), flat = left ? smooth((left.a - 0.55) / 0.45) : 0, shut = back ? smooth((0.3 - turned[0]) / 0.3) : 0, live = Math.max(flat, shut)
  if (hand && t < K.tip[0]) heldPoster(nets, hand)
  else nets.forEach((net, k) => {
    if (l[k] <= 0) lying(net, k, cut)
    else if (l[k] < 1) flow(net, k, l[k], [leafX + x, 0, hang(k)], { cut, wind, above: k < 2 ? 0.4 : 0.6, side: slim && k === 3 ? [-0.35, -2.85, 0.46] : AROUND[k] })
    else if (staples <= 0) hangingLeaf(net, k, zs[k], { since: (t - START[k] - K.long) / 0.3, c, own: ownShape(zs, k), wind, x })
    else bookLeaf(net, k, { staples, turn: turned[k], under: turned.reduce((n, v, j) => n + (j < k ? (1 - v) * (1 - turned[k]) : j > k ? v * turned[k] : 0), 0), sink, back, live, rest: flat > 0 && k < left.n ? land.left[k] : land.rest[k] })
  })

  // For the staples the plan rolls in to the row the brochure lies on, on an upright screen to
  // the one cell beside it, so that the view can go in to them. Then it is all there again: page
  // after page is turned, and in the plan one sees where each of them was. Last it rolls in once
  // more, on an upright screen right under the brochure, and the brochure has the picture; before
  // that closes, what is left of the plan rolls in under it.
  const last = span(t, ...K.last), bind = span(t, 6.5, 7.05) * (1 - span(t, 7.86, 8.4)), roll = Math.max(bind, last), clear = span(t, ...K.clear), tuck = (v, most) => mix(v, Math.min(v, most), clear)
  const reach = tuck(slim ? mix(mix(3, 1, bind), 0.95, last) : mix(3, 1, roll), 0.95), toLeft = tuck(slim ? mix(mix(2, 1, bind), 0.92, last) : 2, 0.92), toRight = tuck(slim ? mix(mix(2, 0.93, bind), 0.92, last) : 2, 0.92)
  // Of a leaf in the pack one sees, at its foot, only a hair from under the one above it (tight).
  nets.forEach((net, k) => { net.tight = k && l[k] >= 1 ? (1 - smooth((zs[k - 1] - zs[k] - LEAF) / 0.06)) * (1 - span(t, ...K.back)) : 0 })
  // At every lean the view holds the whole plan and as much of the stack as there is to be,
  // so nothing runs off the stage; the opening only goes in from there and comes back.
  const lean = span(t, ...K.lean), near = span(t, ...K.row), drift = even((t - 3.4) / 3.5), up = span(t, ...K.back), upright = (1 - up) * lean, soft = smooth(upright / 0.35)
  const tilt = (slim ? mix(0.84, 0.98, near) : 0.98) * upright, yaw = ((slim ? mix(-0.3, -0.5, near) : -0.5) + 0.12 * drift) * upright
  const head = lean * (mix(mix(0.1, 1.9, lean), hang(0) + 0.62, span(t, 3.3, 4.7, smooth)) - 0.24 * span(t, 5.1, 5.55, smooth))
  const high = fitted([[-2, 3, 0], [2, 3, 0], [2, -3, 0], [-2, -3, 0], [0, 1, head], [1, 1, head], [1, -1, head]], view, { tilt, yaw, side: slim ? 20 : 87, above: mix(44, 22, lean), below: mix(44, 18, lean), soft })
  // free room above and below: little for the whole plan, more for the row, whose pages stand up
  const tall = mix(3, 1, roll), half = slim ? mix(2, 1, roll) : 2, air = (whole, row) => mix(row, whole, (tall - 1) / 2)
  const row = fitted([[-half, tall, 0], [half, tall, 0], [half, -tall, 0], [-half, -tall, 0]], view, {
    tilt, yaw, side: slim ? mix(20, phone ? 22 : 87, last) : mix(180, 40, up),
    above: air(26, mix(slim ? 90 : 70, 0.13 * stage, up)), below: air(24, mix(60, 0.13 * stage, up)), soft, either: Math.max(soft, 4 * last * (1 - last)),
  })
  const zoom = o.focus, down = span(t, ...K.land), px = stage / Math.exp(mix(mix(Math.log(high.height), Math.log(row.height), near), Math.log(o.close), zoom))
  const target = zoom > 0 ? [high.target[0] * (1 - zoom), mix(high.target[1], o.aim, zoom), high.target[2] * (1 - zoom)] : high.target.map((v, i) => mix(v, row.target[i], near))
  const lens = { target, height: stage / px, tilt, yaw }, cam = camera(down > 0 ? {
    ...lens, target: [mix(target[0], leafX - 0.5 * smooth(left?.a || 0), down), mix(target[1], land.rise, down), mix(target[2], 0, down)],
    height: stage / Math.exp(mix(Math.log(px), Math.log(land.px), span(t, ...(land.px > px ? K.grow : K.shrink)))), axis: mix(top + stage / 2, land.axis, down), dist: 1 / mix(1 / camera(lens, view).dist, 1 / land.dist, down),
  } : t < K.tip[0] ? { ...lens, dist: 1 / mix(1 / FAR, 1 / camera(lens, view).dist, smooth((t - HANDS) / 0.5)) } : lens, view)

  const cover = span(t, 7.95, 8.28), turning = K.turn[0][0]
  // It comes to be seen little by little, under each sheet as it leaves. The brochure itself lies
  // on two of its cells.
  const bare = l.map((v) => smooth(v / 0.16)), seen = Math.max(...bare), under = seen > 0 && clear < 1 ? plan(cam, {
    // (The stack stands in front of 01 and 02: half a number would look out beside it. On an upright
    // screen its foot comes down on 05, and the line to the last page numbers goes over 06.)
    reach, left: toLeft, right: toRight, bare, told: (i) => bare[i >> 1] * (t > 7 ? 1 : i === 2 || i === 3 ? 0 : slim && (i === 6 || i === 7) ? 1 - smooth((t - 5.2) / 0.25) : 1), folds: [1 - span(t, turning - 0.1, turning + 0.35), 1 - span(t, 6.95, 7.1)],
    lit: cover > 0 ? spread(back ? [1, 1, 1] : turned.slice(0, 3), cover).map((v, i) => (i === 5 || i === 6 ? null : v)) : null, pale: cover,
  }) : ""
  // The page numbers are tied to the corners of the leaves themselves; they stand on bare
  // ground, clear of the plan's own edge.
  let ink = ""
  if (tags.out > 0) {
    const right = Math.max(...[0, 5].map((k) => cam.project([1, -1, hang(k)])[0])), low = cam.project([1, -1, hang(5)])[1] + 14, u = cam.project([2, 3, 0]), v = cam.project([2, -3, 0])
    const rim = low > u[1] && low < v[1] ? mix(u[0], v[0], (low - u[1]) / (v[1] - u[1])) : 0
    ink = labels(nets.map((s) => cam.project(corner(s))), Math.min(W - 58, Math.max(right + (slim ? 34 : 88), rim + 2)), tags)
  }
  const come = lines === "always" ? (t - 3.3) / 0.6 : (t - K.close[0]) / 0.32, from = come > 0 && staples < 1 ? outOfSight(cam, view.H, 2.2) : STAPLES
  return {
    sheets: nets, camera: cam, ink: under + ink, shade: mix(1, 0.72, lean * (1 - near)),
    // the light is seen from where the lens would stand, not from where the eye is
    eye: t < K.tip[0] ? camera(lens, view).eye : cam.eye,
    // uncut, the six sheets throw one shadow (held: as they lie in the hand); closed, the brochure has the mockup's own look
    whole: t < K.tip[0], held: t < K.tip[0] ? hand : null, live: back ? smooth((t - K.land[0]) / (K.land[1] - K.land[0] - 0.1)) * (left ? Math.max(flat, 1 - smooth(left.a / 0.35)) : 1) : 0,
    // what throws the shadow there: a pile on the right, one on the left too, the higher one's profile
    pile: { left: flat > 0 ? 1 : 0, ...(flat > 0 && land.left[left.n - 1].base > (land.rest[left.n]?.base ?? 0) ? land.left[left.n - 1] : land.rest[flat > 0 ? left.n : 0]) },
    floor: under && clear <= 0 ? [[-toLeft, -reach, 0], [toRight, -reach, 0]] : [],
    staples: stapleSet(staples, smooth((turned[0] - 0.5) / 0.2), from, shut, land.staple, turned[0] ? null : nets[0]),
    tracks: come > 0 && staples < 1 ? tracks({ high: from, come: clamp(come), staples, x, run: t * RUN, wide: mix(slim ? 3 : 1.6, 1, near) }) : [],
    // how much of the plan there is, for the audit
    plan: [seen, reach, toRight, toLeft, Math.min(...bare)],
    // cut, fold, stack, staple, open: which it is, and how much of the ink each has (one passes it on
    // to the next with the scroll)
    step: STEPS.findLastIndex((from) => t >= from), steps: STEPS.map((from, i) => smooth((t - from) / 0.12 + 0.5) * (i < 4 ? 1 - smooth((t - STEPS[i + 1]) / 0.12 + 0.5) : 1)),
    // the row of steps has done its work
    leave: smooth((t - K.clear[0]) / (K.clear[1] - K.clear[0])),
  }
}

// A book that is taken apart into its sheets, and put together again: what happens between
// Book and Sheet under the live mockup (print-mockup.js, "from book to sheets"). Pure
// geometry, no drawing. looseAt(way, x) says where every sheet is at x: 0 the book as it
// lies, 1 the page that is read, alone. Nothing here keeps a memory or knows the time, so
// putting it together is taking it apart seen backwards, and it may turn round at any moment.
//
// It has two scenes (Red, 30 Dec 2026: 「装订的好的书拆开……和已经被拆开的书页飞走其实应该是两段式的」; before that everything went
// on at once, and was over before one had seen it):
//   1 the binding lets go, and the sheets come apart: they lie on the table one beside the other, a strip of each to be
//     seen beside the page that is read;
//   2 then the others leave, one after the other, and that page is left alone.
// Back, the sheets come in one by one and lie there; they are pushed together; and that is bound.
//
// None of it waits for what is before it to come to rest: as a hand goes on, each thing sets off while the last one is
// still slowing down. (Red, 30 Dec 2026: 「我认为这种顿挫感是最不自然的地方，需要修复」. Every step had come to a dead stop, and
// the next one set off from there.) The two scenes are told apart by how slow it gets between them, not by a stop.
//
// And the eye stays where it is: only the paper moves. The page that is read keeps its size and its place until the others
// leave; only then does it go to where it lies alone (lookAt). The others come to lie under it, each with as much to be seen as
// there is room beside it; of a book that is folded back on itself (a phone) the left-hand pages lie partly out of the window,
// as the page on the left does. (Red, 31 Dec 2026: 「太多运镜会导致用户比较晕」, and of the three ways that could be compared then:
// 「用「不动」」. Before, one stepped back until all of them were in the window, and the page got half as large and as large as
// before again.)
//
// They lie in a row, as cards are spread, and leave to its two ends: what comes before the page that is read to the left,
// what comes after it to the right (of four directions that were on trial: 「用左右」, Red, 30 Dec 2026). That page is always
// the uppermost.
import { clamp, createGrid, fillLeaf, GUTTER, mix, rollFrame, saddleLies, sheetRoll, smoothstep, stackPose, TABLE } from "./print-paper-model.js"
import { legsAt, STAPLES, STAPLE_LENGTH, STAPLE_X, STITCHES, WIRE } from "./print-staples.js"

// (Never a hair more than 1, as the sum may come to just before its end.)
const smoother = (t) => { t = clamp(t); return Math.min(1, t * t * t * (t * (6 * t - 15) + 10)) }
const span = (t, [a, b], ease = smoother) => ease(clamp((t - a) / (b - a)))

const CREASED = 0.4 // how much of the gutter's shade a sheet has along its own fold as long as it is loose
const RAISED = 0.036 // how much higher the page that is read is held for the other half of its sheet to be rolled in under it
// When things happen: in the order in which a book is put together, in seconds (before PACE) from the moment the sheets lie
// together, loose. (looseAt's own time runs the other way.) In no real binding are a left and a right page put together at the
// spine: something has to press, and the paper to answer. So the sheets are knocked square; the half beside the page that is
// read is brought over by its edge, as a hand folds a booklet, and pressed along the spine, from the head to the foot; let go
// it falls back, and the gutter is there because of the fold. The page that is read lies still. (Both halves lifted together
// was the first draft: it looked like something that beats its wings.) Of a closed book the upper half of the sheets is
// brought back over the lower (SHUTS). A book that is to be folded back on itself goes the other way round: FOLDS_BACK.
//   meets    when the half beside the page that is read lies together, for that one goes on first, and when the others do: the
//            one is being lifted already while the others still come in
//   whole    the same of sheets of four pages, which lie on both sides: all of them come together at once, and then it goes on
//   square   so long before that they are knocked square, and come down on each other
//   gap      how far from the spine the half beside the page that is read lies on the table; it closes then
//   lasts    how long they take to come in from their places there: quite slowly at first, so that all of them are seen, but
//            they never stand still (spreads)
//   leaves   (seen the other way) after so much of that the first of them leaves
//   flight   how long each of them is on its way
//   every    from one sheet's leaving to the next one's at most, and from the first one's to the last one's
//   moves    from when on the page that is read goes from its place in the book to where it lies alone, from their leaving on
//   lift, high   until when that half is brought up (from the moment it lies together: meets), and how far (radians)
//   crease, runs, fall   when the crease is pressed, at the head, and how long that takes to reach the foot; when it falls back
//   fresh, rest   so much further it springs back from the fresh fold at first, and when it has come to rest
const OPENS = {
  length: 1.04, meets: [-0.2, 0.05], whole: [0, 0], square: 0.12, gap: 0.054, lasts: 0.55, leaves: 0.52, flight: 0.82, every: [0.1, 0.38], moves: -0.2,
  lift: 0.3, high: 1.2, crease: [0.12, 0.24], runs: 0.12, fall: [0.36, 0.96], fresh: 1.7, rest: [0.74, 1.04],
}
// (Closed, all of them lie on one side.)
const SHUTS = { ...OPENS, length: 1.06, meets: [-0.02, -0.02], lasts: 0.42, leaves: 0.6, lift: 0.38, crease: [0.18, 0.3], fall: [0.42, 0.98], rest: [0.76, 1.06] }
const SHUT = 0.6 // so many times as steeply as the half of an open book the upper half of a closed one is lifted
const GIVES = 0.1 // how much less far a half comes over as long as it is not pressed
// In a narrow window a book lies folded back on itself (a phone). Its sheets are gathered as those of an open book, on either
// side of the spine, and it is bound; and its left-hand pages go round behind the page: one after the other, the front cover
// first, for it lies lowest there and innermost behind, and each next one goes round those before it. (Red, 30 Dec 2026, of
// how it was: 「每一个页面回来的这个这个部分还需要你修复一下，更有结构感一些，目前看起来还是很机械僵硬」. The pages behind came out from behind it all at
// once, like slats: the edge of every sheet that is bound ran out, round the roll and back to the spine. It is the one edge
// that never moves.) One hardly sees the left-hand pages as they are gathered, for they lie out of the window: so they set
// off soon, while the others are still being pushed together.
//   slides         how long those on the right take to be pushed together, from their narrow strips
//   edges          how far the pages under the one on the left look out from under it, each further than the one on it, and all
//                  together at most: so one sees how many they are
//   turns          so long after they lie together the first of them goes; how long each takes; and how long the last one,
//                  which is seen all the way
//   follow         from one page's setting off to the next one's at most, and all of that together
//   swings         how far (radians) each but the last first turns out from under it, about the foot of the spine: so its head is
//                  seen over the page on the left, goes round, and comes up over the page that is read
//   wide           how wide its bend is at first, at the foot and at the head
//   steps          how long the open sheets take to reach out under the page
//   rests          so long after the last of them is round all is still
const FOLDS_BACK = {
  meets: [-0.34, 0.15], square: 0.12, gap: 0.042, lasts: 0.35, slides: 0.7, leaves: 0.1, flight: 0.62, every: [0.13, 0.42], moves: -0.1,
  high: 0, crease: [-0.19, -0.09], runs: 0.05, fresh: 1, steps: 0.15, edges: [0.045, 0.16], turns: [0, 0.78, 1.05], follow: [0.08, 0.2], wide: [0.5, 0.62], swings: 0.085, rests: 0.1,
}
// A book held by staples through its closed pile (OFF SCREEN) gets them on its cover, once it is square, the lowest first:
// each comes in over the table from the side of the spine, low, to its own place, stands up over that and is driven in;
// with them it is bound. (Where it is open one never sees them.)
const STAPLED = { first: 0.2, every: 0.09, drive: 0.05, flight: 0.26, over: 0.085 }
const stapledAt = (j) => STAPLED.first + (3 - j) * STAPLED.every
const DRIVEN = stapledAt(0) + 0.08 // all four are in, and the pile is pressed together
// A booklet stapled through the fold gets its two staples from outside, from under it. One sees them where its middle
// spread is up: their points come through the fold and are bent down along it.
const STITCHED = { first: -0.06, every: 0.06, through: 0.03, bent: 0.06, later: 0.01 }
// All of it goes so many times as long as the seconds here say. (Red, 30 Dec 2026, of three that were on trial: 「速度我希望是快和
// 中的中间」, that was 0.85; and on 31 Dec: 「我希望你稍微加速一些整个进程」.)
const PACE = 0.82
export const ALONE = 0.0015 // how high one sheet lies on the table by itself, as the viewer shows it
const GLIDES = 2.4 // how softly they come to rest on the table as they come in (2: slowed down evenly, and one sees them brake)
// (All of that is low: what is held up is nearer to the eye, and looks larger.)
const HELD = 0.018 // how much higher than the others the page that is read lies meanwhile, in page widths
const LIES = 0.75 //  by so much less while they all lie there
const LAYER = 0.0036 // how far above each other two sheets glide
const EDGED = 0.007 // as if so far above each other the left-hand pages of a folded book lie: or no edge of them were seen, white on white
export const UNSEEN = [0.05, 0.55] // so long after the others have begun to leave nothing shines through the page any more
const JOG = 0.03 //    how far out of square a loose pile is
const HIGH = 0.15 //  how high they come up as they leave
const BEYOND = 0.231 // how far past the edge they go: their shadows leave with them
const LANDS = [0.15, 0.22] // the page that is read comes down in the last of the time, as the last of the others comes out from under it; of sheets of four pages a little sooner
const BACK = [0.06, 0.9] // of a sheet that lies open the other half is rolled up behind that page, from the others' leaving on
const MOST = 10 //    so many of them fly at most, of a thicker book the uppermost: the light knows no
//                    more than LOOSE_SHEETS (print-paper-shaders.js), with the page and what still lies
// No two sheets lie quite alike: a little to the side, and a little askew.
const RAND = [[0.6, -0.4], [-0.5, 0.7], [0.3, 0.5], [-0.7, -0.3], [0.5, 0.9], [-0.2, -0.6], [0.8, 0.1], [-0.4, -0.7], [0.1, 0.9], [-0.9, 0.3]]

/* ---------- how they lie on the table ---------- */

// As cards are spread: a hand carries all of them along, and each stays where its place is; back it
// takes them up one after the other. far: how far the hand is, of a sheet's own way.
const spread = (far) => (far <= 0.7 ? far : far >= 1.3 ? 1 : far - (far - 0.7) ** 2 / 1.2)
const turned = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]

// Whether it lies beside the page that is read, on the table or on the other half of that sheet.
const isBeside = ({ side, pairs }, thing) => thing.home !== side / 2 && !(pairs?.hinge && thing.level < pairs.level)
// The places of all sheets on the table, for a window like that (room, see looseAt). For each { to, turn }: how far it goes
// from where it lies in its pile, and how far it is turned; { dir, far, out }: which way it leaves and how far, and after what
// share of its flight nothing of it is seen any more. (On either side they
// lie as close as the window asks for, a book being as large there as it is at rest. The left-hand pages of one that is folded
// back look out from under each other as they will in the book.)
function onTable(way, room) {
  const key = [room.wide, room.rest, room.left, room.right].map((v) => v.toFixed(3)).join("/")
  if (way.table?.key === key) return way.table.places
  const { aspect, side, before, after, pairs, plan, folds } = way, hinge = pairs?.hinge, cx = side / 2, middle = folds ? 0.5 : way.shut ? cx : 0, half = 0.47 * room.wide / room.rest, places = new Map()
  // (beside: they lie on nothing that stays, or on the other half of the page that is read. home: the middle of what they lie under.)
  for (const [list, on] of [[before, -1], [after, 1]]) {
    if (!list.length) continue
    const beside = isBeside(way, list[0]), home = beside ? list[0].home : hinge && list[0].home === hinge.home ? hinge.home : cx, first = beside ? plan.gap : 0, many = list.length - (beside ? 1 : 0), free = on * (middle - home) + half - 0.5 - first
    const step = !many ? 0 : folds && on < 0 ? Math.min(plan.edges[0], plan.edges[1] / many) : clamp(free / many, 0.012, 0.12)
    list.forEach((thing, q) => {
      const to = (beside ? thing.home : hinge && thing.home === hinge.home ? hinge.home : cx) + on * (beside ? first + q * step : (q + 1) * step) - thing.home
      // (How far out of the window is: of a sheet that lies open, for its further half.)
      const leaves = Math.max(0, ...(thing.opens ? [0, -Math.sign(thing.home)] : [0]).map((other) => { const at = thing.home + other + to - cx, r = 0.5 + 0.05 * aspect + BEYOND; return on > 0 ? room.right + r - at : room.left + r + at })), far = Math.max(1, leaves)
      places.set(thing, { to: [to, 0], turn: folds ? 0 : 0.012 * RAND[thing.leaf % RAND.length][1], dir: [on, 0], far, out: folds ? (leaves / far) ** (1 / GLIDES) : 1 })
    })
  }
  way.table = { key, places }
  return places
}
// Where a sheet is, from its place in the pile: jog, 0 to 1, how far out of square that is (null: it comes in straight, and all
// of them at once, as a row that closes: or one would see the lower ones through the gap); apart, how far they have come apart;
// v, how far it has left. come: how far it has come out. (Backwards it glides to rest, GLIDES.)
function placeAt(thing, place, jog, apart, v, most) {
  const gone = v ** GLIDES, [ra, rb] = RAND[thing.leaf % RAND.length], askew = (come) => { const k = 1 - come; return jog ? [JOG * ra * k * jog[0], 0.8 * JOG * rb * k * jog[1], 0.02 * (ra - rb) * k * jog[2]] : [0, 0, 0] }
  const far = Math.hypot(...place.to), come = !jog ? apart : far ? spread(1.3 * most * apart / far) : 1, drift = 0.05 * ra * gone, [dx, dy, da] = askew(come)
  return { at: [place.to[0] * come + place.dir[0] * place.far * gone - place.dir[1] * drift + dx, place.to[1] * come + place.dir[1] * place.far * gone + place.dir[0] * drift + dy], turn: place.turn * come + 0.06 * rb * gone + da, come }
}

// How one looks at it at x. book, page: at the bound book and at the page alone, { center, rise, reach }: the middle of what is
// looked at, and half the height of the stage in page widths. There is only the way from where the page lies in the book to
// where it lies alone, while the others leave: it goes straight there. Until then nothing but the paper moves.
export function lookAt(way, x, book, page) {
  const { t, plan } = way, now = x * way.length, there = span(now, [t.leave + plan.moves, way.length - 0.03]), cx = way.side / 2, on = (of) => mix(of(book), of(page), there), reach = Math.exp(on((v) => Math.log(v.reach)))
  return { center: cx - reach * on((v) => (cx - v.center) / v.reach), rise: reach * on((v) => v.rise / v.reach), reach }
}

/* ---------- the slope they leave over ---------- */

// Sheets that leave the same way glide off over the same soft slope, up to `high`. How a sheet is
// bent depends on where it is and not on how long it has been on its way, so none ever goes
// through another, and each is only bent, like a piece of a pipe, never stretched. dir: which
// way it rises; from: how far from the middle of the pile it begins. (dir is one page width
// long, or the paper would shrink.)
// (Every place of every sheet asks it in every frame: so it is reckoned beforehand, for
// STEPS places along it: out, up, and the sine and cosine of how steep it is there.)
const STEPS = 96, LONG = 1.5
function slopeOf(dir, from, high) {
  const over = LONG, peak = 2 * high / over, step = over / STEPS, at = new Float64Array((STEPS + 1) * 4), angle = (i) => peak * Math.sin(Math.PI * i / STEPS) ** 2
  at[3] = 1
  for (let i = 1; i <= STEPS; i++) {
    const a = angle(i - 0.5), o = i * 4
    at[o] = at[o - 4] + Math.cos(a) * step; at[o + 1] = at[o - 3] + Math.sin(a) * step; at[o + 2] = Math.sin(angle(i)); at[o + 3] = Math.cos(angle(i))
  }
  return { dir, from, over, step, at, high }
}
const LEVEL = { dir: [1, 0], from: Infinity, over: 1, step: 1, at: new Float64Array(8), high: 0 }

/* ---------- one sheet ---------- */

// How a pile lies (a stack of bookLayout's scene, whatever that says of it) once its binding has
// let go of it: bound 1 as in the book, 0 flat, as high as it is.
const letGo = (stack, bound) => ({
  ...stack, rise: stack.rise * bound, base: mix(stack.top, stack.base, bound),
  // (Of a booklet stapled through the fold the crease stops lifting the pages.)
  ...(stack.lies ? { lies: saddleLies({ bendLength: stack.lies.l }, stack.lies.angle * bound, stack.top) } : null),
})
// The net of a sheet, and how it lies on its pile, column by column (the same all the way up
// the page). high: its highest place there.
const newSheet = (columns, rows) => ({ grid: createGrid(columns, rows), line: createGrid(columns, 1), lies: "", high: 0 })
function lieDown(sheet, stack, { aspect, mech }) {
  const key = [stack.side, stack.rise, stack.base, stack.top, stack.lies?.of].join("/")
  if (sheet.lies !== key) {
    fillLeaf(sheet.line, stackPose({ ...stack, aspect, mech })); sheet.lies = key; sheet.high = -1
    for (let i = 2; i < sheet.line.vertices.length / 2; i += 8) sheet.high = Math.max(sheet.high, sheet.line.vertices[i])
  }
  return sheet.line.vertices
}
// Where the places of a flat sheet are once it has gone `at` (x, y) and turned by `turn`
// about its middle, and lies on its slope. ask(px, y): that place, seen from the middle;
// the answer is in Q: x, y, height, and the way the paper faces there.
const Q = new Float64Array(6)
function onSlope({ at: [ax, ay], turn, slope: { dir: [dx, dy], from, over, step, at } }) {
  const c = Math.cos(turn), s = Math.sin(turn), l0 = ax * dx + ay * dy, lx = c * dx + s * dy, ly = c * dy - s * dx, w0 = ay * dx - ax * dy, wx = s * dx - c * dy, wy = c * dx + s * dy, end = STEPS * 4
  return (px, y) => {
    const l = l0 + px * lx + y * ly, w = w0 + px * wx + y * wy; let out = l, up = 0, sn = 0, cs = 1
    if (l > from + over) { out = from + at[end] + l - from - over; up = at[end + 1] } else if (l > from) {
      const f = (l - from) / step, i = Math.min(Math.floor(f), STEPS - 1), t = f - i, o = i * 4
      out = from + at[o] + (at[o + 4] - at[o]) * t; up = at[o + 1] + (at[o + 5] - at[o + 1]) * t; sn = at[o + 2] + (at[o + 6] - at[o + 2]) * t; cs = at[o + 3] + (at[o + 7] - at[o + 3]) * t
    }
    Q[0] = out * dx - w * dy; Q[1] = out * dy + w * dx; Q[2] = up; Q[3] = -sn * dx; Q[4] = -sn * dy; Q[5] = cs
  }
}
// free: 0 it lies as in its pile, 1 as it glides, z over the table. off: so far beside its place there it lies.
function fillLoose(sheet, lies, { side, aspect, air, z, free, off = 0 }) {
  const { columns, rows, vertices: v } = sheet.grid, ask = free > 0 ? onSlope(air) : null, still = 1 - free
  for (let r = 0, i = 0; r <= rows; r++) {
    const y = (r / rows - 0.5) * aspect
    for (let q = 0, o = 0; q <= columns; q++, i += 8, o += 8) {
      const s = lies[o + 6]
      if (ask) {
        ask(side * (s - 0.5), y)
        v[i] = (lies[o] + off) * still + (side * 0.5 + Q[0]) * free; v[i + 1] = y * still + Q[1] * free; v[i + 2] = lies[o + 2] * still + (z + Q[2]) * free
        const n0 = lies[o + 3] * still + Q[3] * free, n1 = Q[4] * free, n2 = lies[o + 5] * still + Q[5] * free, l = 1 / Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2)
        v[i + 3] = n0 * l; v[i + 4] = n1 * l; v[i + 5] = n2 * l
      } else { v[i] = lies[o] + off; v[i + 1] = y; v[i + 2] = lies[o + 2]; v[i + 3] = lies[o + 3]; v[i + 4] = 0; v[i + 5] = lies[o + 5] }
      v[i + 6] = s; v[i + 7] = r / rows
    }
  }
}

// A left-hand sheet on its way round behind the page: fold 0 it lies flat on the left, 1 it is all the way round. Its bend is
// as wide as the roll is just then: wider than the page at first, so that all of it is curved, then ever closer to the
// spine. (The mesh runs along the lines of its cone, and a row ends where the sheet does.)
const FOLD_COLUMNS = 44, FOLD_BENDS = 38, FOLD_ROWS = 12
function fillRound(sheet, { roll, fold, z0, hair, dip, off = 0, swing = 0 }) {
  const cs = Math.cos(swing), sn = Math.sin(swing), foot = roll.aspect / 2 // (about the foot of the spine, its left side up; no part of it goes beyond the spine by that)
  const { columns, rows, vertices: v } = sheet.grid, { tip, taken, aspect } = roll, [l1, l2, l3] = roll.bends.map(([, l]) => l), k = 0.16, lines = []
  for (let c = 0; c <= FOLD_BENDS; c++) {
    const u = Math.max(0, c - 1) / (FOLD_BENDS - 1), angle = c ? (u < k ? l1 * u / k : u > 1 - k ? taken - l3 * (1 - u) / k : l1 + l2 * (u - k) / (1 - 2 * k)) : -hair
    const [g, , b] = rollFrame(roll, fold, Math.max(0, angle)); lines.push([angle, g, b])
  }
  const [g, t, b] = rollFrame(roll, fold, taken), ca = Math.cos(taken), sa = Math.sin(taken)
  for (let r = 0, i = 0; r <= rows; r++) {
    const y = (r / rows - 0.5) * aspect, up = y + tip, end = Math.atan2(1, up), last = end < taken ? rollFrame(roll, fold, end) : null, from = up * Math.tan(taken)
    for (let c = 0; c <= columns; c++, i += 8) {
      const line = lines[c]; let s, p, n
      if (line && line[0] <= end) { const far = up / Math.cos(line[0]); s = up * Math.tan(line[0]); p = line[1].map((a) => far * a); n = line[2]; p[0] -= Math.min(0, s); if (!c) p[2] -= dip }
      else if (last) { s = 1; const far = Math.hypot(1, up); p = last[0].map((a) => far * a); n = last[2] }
      else { s = mix(from, 1, (c - FOLD_BENDS) / (columns - FOLD_BENDS)); const e = s * sa + up * ca, w = s * ca - up * sa; p = [0, 1, 2].map((j) => e * g[j] + w * t[j]); n = b }
      const px = p[0] - off, py = p[1] - tip + foot, turnedX = px * cs + py * sn
      v[i] = swing && px <= 0 ? Math.min(turnedX, 0) : turnedX; v[i + 1] = py * cs - px * sn - foot; v[i + 2] = z0 + p[2]; v[i + 3] = n[0] * cs + n[1] * sn; v[i + 4] = n[1] * cs - n[0] * sn; v[i + 5] = n[2]; v[i + 6] = s; v[i + 7] = r / rows
    }
  }
}

// The other half of the sheet that is read, on its way behind it: rolled in under it from its edge. p: 0 it lies open
// beside that page, 1 it lies behind it. So much of it still lies flat; then it turns round (r: how round) and lies
// under itself and under the page, over whatever else is there. The foot goes a little before the head, as by a hand.
// z: how high its fold lies. The answer: how far out one sees it.
const BENT = 20 // columns round the bend; the rest is shared out by length
function fillBack(sheet, { side, aspect }, p, z, r, off = 0) {
  // (So many columns lie flat, in every row alike: or the sheet would be twisted between two of them.)
  const { columns, rows, vertices: v } = sheet.grid, flat = (row) => clamp(1 - p + 0.28 * p * (1 - p) * row / rows - 0.0001, 0, 1), half = flat(rows / 2), first = clamp(Math.round((columns - BENT) * half / Math.max(1e-6, 1 - Math.min(Math.PI * r, 1 - half))), 1, columns - BENT - 1), last = columns - BENT - first
  let out = 0
  for (let row = 0, i = 0; row <= rows; row++) {
    const y = (row / rows - 0.5) * aspect, a = flat(row), round = Math.min(Math.PI * r, 1 - a), rest = 1 - a - round
    for (let c = 0; c <= columns; c++, i += 8) {
      const s = c <= first ? a * c / first : c <= first + BENT ? a + round * (c - first) / BENT : a + round + rest * (c - first - BENT) / last, turn = Math.min(Math.max(0, s - a) / r, Math.PI), under = Math.max(0, s - a - Math.PI * r)
      const x = Math.min(s, a) + r * Math.sin(turn) - under
      v[i] = off ? side * x + off : side * x; v[i + 1] = y; v[i + 2] = z - r * (1 - Math.cos(turn)); v[i + 3] = side * Math.sin(turn); v[i + 4] = 0; v[i + 5] = Math.cos(turn); v[i + 6] = s; v[i + 7] = row / rows
    }
    if (row === rows >> 1) out = Math.min(1, a + (round > Math.PI / 2 * r ? r : r * Math.sin(round / r)))
  }
  sheet.lies = ""
  return out
}

/* ---------- how the light sees them ---------- */

// A sheet as print-paper-shaders.js (looseKept) takes it: a rectangle, as it is seen from above,
// that goes up along the slope.
//   place  its middle, and how it is turned (cosine, sine)
//   lies   how high it lies; how that grows evenly; how far along the slope its middle is, in
//          shares of it; and at what height it is as good as lying in its pile
//   size   which way it goes up, in its own frame; half its width and half its height
//   rest   how deep it dips into a binding; on which side that is, times how much the sheet
//          counts; how many slopes make a page width; how high they go
const lying = ({ side, base, rise = 0 }, aspect) => ({ place: [side * 0.5, 0, 1, 0], lies: [base, 0, 0, base + rise], size: [1, 0, 0.5, aspect / 2], rest: [rise, side, 1, 0] })
// (open: it is the whole of a sheet that lies across the spine, seen from the middle of its one half.)
function gliding({ side, base, rise }, { aspect, air, z, free, open = false, off: beside = 0 }) {
  const { turn, slope: { dir: [dx, dy], from, at, high } } = air, h = aspect / 2, c = Math.cos(turn), s = Math.sin(turn), ask = onSlope(air), long = at[STEPS * 4], off = open ? -side * 0.5 : 0, w = open ? 1 : 0.5
  // Its two ends along the slope, and its middle.
  const [a, b] = [1, -1].map((to) => { ask(off + to * w, 0); return [Q[0], Q[1]] }), half = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2
  return {
    place: [side * 0.5 + mix(off + beside, x, free), y * free, Math.cos(turn * free), Math.sin(turn * free)],
    lies: [mix(base, z, free), 0, long ? (x * dx + y * dy - from) / long : 0, base + rise],
    size: [c * dx + s * dy, c * dy - s * dx, mix(w, half, free), h], rest: [rise * (1 - free), side, long ? 1 / long : 1, long ? high * free : 0],
  }
}
/* ---------- the binding ---------- */

// How far the binding has come at `now`: q, the seconds since the sheets lie together. jog: how far they are out
// of square, sideways, lengthways and turned. (A knock goes faster and faster and stops where the edges meet; seen
// backwards it is a push that friction stops.) lay: how much they still lie on air, and so how much of an edge the pages have
// at the spine: none once the two halves have met there. release: 0 bound.
function bindingAt({ plan, t }, now) {
  const q = plan.length - now, a = -plan.square, one = (on) => {
    const s = t.parts[on] - now, knock = (from, to) => 1 - clamp((s - from) / (to - from)) ** 2, lay = 1 - smoothstep(a - 0.04, 0, s)
    return { jog: plan.turns ? null : [knock(a, -0.03), knock(a + 0.03, 0), knock(a, 0)], lay }
  }
  return { q, on: { [-1]: one(-1), [1]: one(1) }, release: 1 - (plan.stapled ? smoothstep(stapledAt(3), DRIVEN - 0.04, q) : smoothstep(plan.crease[0], plan.crease[1] + plan.runs, q)) }
}
// How far the sheets have come apart on the table; or, seen backwards, been pushed together: slowly at first, and at the end
// with a light knock, for they are pushed against each other. (evenly: from a narrow strip, for which there is not the time to begin so slowly.)
const spreads = (p, evenly = false) => { p = clamp(p); return evenly ? 1 - (1 - p) ** 2 * (1 + 1.4 * p) : 1 - (1 - p) ** 3 * (1 + 2.4 * p) }
// Taken by a hand it sets off more briskly than it comes to rest: so much of the way it has gone, eager from 1.
const taken = (p, eager) => smoothstep(0, 1, 1 - (1 - clamp(p)) ** eager)
const RAISES = 0.2 // so far a hand has it off the table as it folds it back: its shadow leaves it and comes back
// How much of that there is.
const takenUp = ({ plan }, q) => Math.sin(Math.PI * clamp((q - plan.turns[0]) / (plan.length - plan.turns[0]))) ** 2
// A left-hand page on its way round behind the page (FOLDS_BACK): how far it is, and the bend it has just then, which ends as
// its roll. inside: how many of them go round it.
const setsOff = ({ plan: { turns: [first], follow: [every, most] }, fan }, inside) => { const others = fan.length - 1; return first + (others - inside) * (others ? Math.min(every, most / others) : 0) }
function turnAt(way, q, { roll, leafIndex }, inside) {
  // (A hand takes it up briskly and lays it down softly.)
  const { turns: [, each, last], wide: [f, h], swings } = way.plan, p = 1 - (1 - clamp((q - setsOff(way, inside)) / (inside ? each : last))) ** 1.5, left = 1 - smoother(p)
  // (off: how far it still looks out from under the others. swing: how far it has turned out from under them.)
  return { fold: smoothstep(0, 1, p), off: (way.looks.get(leafIndex) || 0) * (1 - smoothstep(0.3, 0.7, p)), swing: inside ? swings * Math.min(1, 1.3 / way.aspect) * smoothstep(0, 0.28, p) * (1 - smoothstep(0.34, 0.68, p)) : 0, shape: left > 1e-6 ? sheetRoll({ foot: roll.foot + f * left, head: roll.head + h * left, depth: mix(0.95, 0.8, left), aspect: way.aspect }) : roll }
}
// What of the table lies under it meanwhile (floorFragment, uLeft). ends: how far it reaches to the left, and how high its far
// edge is (but no lower than it can be there), at the foot and at the head; much: 0 once it is round, and the booklet has its
// own shadow.
function sweepOf({ vertices: v, columns, rows }, fold) {
  const ends = [0, rows].map((r) => { const at = (c, k) => v[(r * (columns + 1) + c) * 8 + k]; let x = 0; for (let c = 1; c <= columns; c++) x = Math.min(x, at(c, 0)); return [-x, Math.max(at(columns, 2), at(1, 2) + x)] })
  return { ends, much: 1 - smoothstep(0.8, 1, fold) }
}
// The halves of the book, lifted by their fore-edges and folded along the spine. up: how steeply, on the left and on the
// right; crease(y): how much of that is at the spine already, 0 bent round, 1 a fold; dips: how far the pages come up out
// of that fold by themselves, 1 as they do at rest; open: how much of its open sheets one sees under it; down: they lie
// again, as the book does. even: how much of the crease there is, all the way up.
function foldAt({ plan, aspect, side, shut }, q) {
  const { lift: [a, b], fall: [c, d], crease: [e, f], high, runs, fresh } = plan, dips = mix(fresh, 1, smoothstep(...plan.rest, q))
  const all = (crease) => [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].reduce((sum, k) => sum + crease(k * aspect / 2) / 9, 0)
  // (Closed, each staple draws the paper round it down to the others.)
  if (plan.stapled) {
    const near = (y, j) => Math.exp(-(((y - STAPLES[j] * aspect / 2) / (0.17 * aspect)) ** 2)), crease = (y) => 1 - STAPLES.reduce((left, _, j) => left * (1 - smoothstep(stapledAt(j) - 0.012, stapledAt(j) + 0.03, q) * near(y, j)), 1 - smoothstep(DRIVEN - 0.08, DRIVEN, q))
    return { up: { [-1]: 0, [1]: 0 }, crease, even: all(crease), dips, open: smoothstep(plan.length - 0.08, plan.length, q), down: q >= DRIVEN }
  }
  // (Pressed, it comes over by so much more: what presses is felt at the edge at once.)
  const crease = (y) => smoothstep(e, f, q - (0.5 - y / aspect) * runs), even = all(crease), up = high * (b > a ? taken((q - a) / (b - a), 1.5) : 0) * (d > c ? 1 - taken((q - c) / (d - c), 1.25) : 0) * (1 - GIVES * (1 - even) ** 2)
  const lie = Math.max(d, f + runs)
  return { up: { [side]: shut ? SHUT * up : 0, [-side]: up }, crease, even, dips, open: smoothstep(...(plan.steps || [lie, plan.length]), q), down: q >= lie }
}
// A pile as it lies in that fold: dips and open are foldAt's, and into: how much of it is pressed in.
const pressed = (stack, { dips, open }, into = 1) => ({
  ...stack, rise: stack.rise * dips * into, base: mix(stack.top, stack.base, into), ...(stack.lies ? { lies: saddleLies({ bendLength: stack.lies.l }, stack.lies.angle * dips * into, stack.top) } : null), ...(stack.stair ? { stair: { ...stack.stair, out: stack.stair.out * open * into } } : null),
})
const steep = ({ of: [a, b, c, d], reach }, x) => (x < reach ? a + x * (2 * b + x * (3 * c + x * 4 * d)) : 0)
// Lifted by its edge a page bends round: flat at the spine, the steepest at the edge, which stands as high as when it
// goes up straight (so the hand that holds it there stays where it is, as the fold is pressed). The further it is
// brought over the closer to the spine it bends, and never does it hang over.
const roundAt = (up) => { const wide = mix(0.75, 0.3, clamp(up / 1.2)), all = 1 - wide + (wide + 0.05) / 2; return (s) => smoothstep(-0.05, wide, s) / all }
const BENDS = 48 // (as leafPose takes them: so a page is the same to the last digit when it lies again)
// pile: the pile whose uppermost the first sheet of this half is, as it lies bound. deep: how far this one lies under
// that. A row that is not pressed in yet lies as high as the pile is, and flat. A half that lies is drawn in by the
// press as one, all the way up: or the lines of its type would swim. (And the further one is brought over the
// straighter it is pressed: the pages bend up out of the fold as they open again.) The answer: how high it still lies
// on what is under it, its highest place; the sheets of a raised half lie on each other wherever they are.
function fillFolded(sheet, { side, aspect }, { up: ups, crease, dips, even }, pile, deep) {
  const up = ups[side], round = roundAt(up), lies = Math.max(0, 1 - up / 1.3), { columns, rows, vertices: v } = sheet.grid, own = pile.lies ? saddleLies({ bendLength: pile.lies.l }, Math.max(1e-4, pile.lies.angle * dips), 0) : null
  const slope = own ? (s) => Math.atan(steep(own, s)) : (s) => (s < GUTTER ? 3 * pile.rise * dips / GUTTER * (1 - s / GUTTER) ** 2 : 0)
  const X = new Float64Array(BENDS + 1), Z = new Float64Array(BENDS + 1), P = new Float64Array(BENDS + 1)
  let was = -1, highest = -1
  for (let r = 0, i = 0; r <= rows; r++) {
    const y = (r / rows - 0.5) * aspect, own = crease(y), c = up ? own : even, angle = (s) => up * mix(round(s), 1, c) + slope(s) * c * lies
    if (Math.abs(c - was) > 1e-5) {
      P[0] = angle(0)
      for (let k = 1; k <= BENDS; k++) { const [i, j, l] = [P[k - 1], angle((k - 0.5) / BENDS), angle(k / BENDS)]; X[k] = X[k - 1] + (Math.cos(i) + 4 * Math.cos(j) + Math.cos(l)) / 6 / BENDS; Z[k] = Z[k - 1] + (Math.sin(i) + 4 * Math.sin(j) + Math.sin(l)) / 6 / BENDS; P[k] = l }
      was = c
    }
    const z = mix(pile.top, pile.base, own), by = up ? 1 : c > 1e-6 ? own / c : 0
    for (let q = 0; q <= columns; q++, i += 8) {
      const along = q / columns, s = along - 0.06 * Math.sin(2 * Math.PI * along), f = s * BENDS, k = Math.min(Math.floor(f), BENDS - 1), g = f - k, a = mix(P[k], P[k + 1], g) * by, sn = Math.sin(a), cs = Math.cos(a)
      v[i] = side * (mix(X[k], X[k + 1], g) + deep * sn); v[i + 1] = y; v[i + 2] = z + mix(Z[k], Z[k + 1], g) * by - deep * cs; v[i + 3] = -side * sn; v[i + 4] = 0; v[i + 5] = cs; v[i + 6] = s; v[i + 7] = r / rows
      if (v[i + 2] > highest) highest = v[i + 2]
    }
  }
  sheet.lies = "" // (as no pile lies)
  return up ? 10 : highest
}
// A half that stands so, as the light sees it: pieces of planes, one after the other from the spine to its edge
// (print-paper-shaders.js, looseKept: PLANE says so), each as steep as it is there. The first of them holds the dip into
// the binding. A half that lies is one piece, as any pile that lies. (y: how far up the page; it is not pressed everywhere
// at once.)
const PIECES = [0, 0.1, 0.22, 0.42, 1], STEP = 1 / 50, PLANE = -100, LID = -200
function standing(side, { up: ups, crease, dips }, { top, base, rise }, aspect, y = 0) {
  const up = ups[side], c = crease(y), low = mix(top, base, c), comes = rise * dips * c; if (!up) return [lying({ side, base: low, rise: comes }, aspect)]
  const round = roundAt(up), at = [[0, 0]]; let x = 0, z = 0
  for (let i = 0, k = 1; k < PIECES.length; i++) { const a = up * mix(round((i + 0.5) * STEP), 1, c); x += Math.cos(a) * STEP; z += Math.sin(a) * STEP; if ((i + 1) * STEP > PIECES[k] - STEP / 2) { at.push([x, z]); k++ } }
  return at.slice(1).map(([x1, z1], k) => { const [x0, z0] = at[k]; return { place: [side * (x0 + x1) / 2, 0, 1, 0], lies: [low + (z0 + z1) / 2 + (k ? comes : 0), (z1 - z0) / (x1 - x0), PLANE, low + comes], size: [side, 0, (x1 - x0) / 2, aspect / 2], rest: [k ? 0 : comes, side, 1, 0] } })
}
// A pile that lies, in pieces as long as those.
const cut = ({ side, base, rise }, aspect) => PIECES.slice(1).map((to, i) => ({ place: [side * (PIECES[i] + to) / 2, 0, 1, 0], lies: [base + (i ? rise : 0), 0, 0, base + rise], size: [1, 0, (to - PIECES[i]) / 2, aspect / 2], rest: [i ? 0 : rise, side, 1, 0] }))
// From its own inside a ray gets out only over its edge. So for the lamp's light it is as if all beyond that edge were
// closed, as high up as that is (LID; pieces: standing's); and a little further at the head, for a ray that sets out there
// meets the half before it is so high up. (Asked of its own pieces the paper would lie now over them and now under them.)
function lidOf(side, pieces, aspect) {
  const { place: [x], lies: [z, slope, , rests], size: [, , half] } = pieces.at(-1), high = slope * half
  return { place: [x + side * (half + 1), 0, 1, 0], lies: [z + high, 0, LID, rests], size: [1, 0, 1, aspect / 2 + 0.2 * (z + high)], rest: [0, side, 1, 0] }
}

/* ---------- the whole book ---------- */

// Bifolia: a booklet stapled through the fold is made of sheets folded once, laid one inside the other. Leaf l and leaf
// leafCount - 1 - l are one sheet (twin), and whatever the one does the other does with it. Where the book is open,
// the outer sheets lie open across the spine, a half on either side; the inner ones are shut, all on one side, a sheet
// inside the other. In its middle all of them are open.
//   lead    of each sheet the leaf that is seen: it says where the sheet goes. The shut ones are drawn out to the side
//           on which they lie, the nearest first; the open ones out from under the page that is read, to the other
//           side first, and then to wherever there are fewer.
//   level   how high a leaf lies: its halves lie as high as each other
//   keeps   the other half of the page that is read. hinge: it lies open beside that, and is folded back behind it
//           as the others leave (BACK)
function pairUp({ things, spread, leafCount, read, side }) {
  const half = leafCount / 2, twin = (leaf) => leafCount - 1 - leaf, isOpen = (sheet) => (sheet < spread) !== (twin(sheet) < spread), shut = Math.sign(half - spread), lists = { [-1]: [], [1]: [] }, own = Math.min(read, twin(read))
  // (A half whose other half has no picture yet goes by itself.)
  const goes = (sheet, on, lead) => { const first = things.get(lead) || things.get(twin(lead)); if (!first) return; const other = things.get(twin(first.leaf)); lists[on].push(first); first.opens = Boolean(other) && isOpen(sheet); if (other) other.lead = first }
  for (let sheet = 0; sheet < half; sheet++) if (!isOpen(sheet) && sheet !== own) goes(sheet, shut, shut > 0 ? sheet : twin(sheet))
  // (There have to be some on either side.)
  for (let sheet = half - 1; sheet >= 0; sheet--) if (isOpen(sheet) && sheet !== own) { const more = lists[1].length - lists[-1].length, on = more ? -Math.sign(more) : -shut || side; goes(sheet, on, on > 0 ? twin(sheet) : sheet) }
  const other = things.get(twin(read)); if (other) Object.assign(other, { keeps: true, hinge: isOpen(own) })
  for (const thing of things.values()) thing.level = thing.side > 0 ? twin(thing.leaf) : thing.leaf
  return { before: lists[-1], after: lists[1], hinge: other?.hinge ? other : null, level: side > 0 ? twin(read) : read }
}

// A way from the one state to the other.
//   layout, spread  the book's (bookLayout), and where it is open
//   page            the one that is read, by its number
//   there(number)   whether the picture of a page is at hand. A sheet without one is left
//                   out: it lies under others, and nobody has seen it yet. (Of those behind a folded
//                   book's page one sees the heads: they come round with the others, and are left out
//                   once they are half way.)
//   fan             folded: the sheets behind that page as they lie (print-mockup.js, fanNow)
//   staples         whether staples through the pile hold it
//   bifolia         whether its leaves hang together two by two (pairUp)
//   room            the window as it is just then (looseAt)
// before, after: the sheets on either side of the page that is read, the nearest first. length: how
// long it takes before PACE; seconds: how long it really takes.
export function planLoose({ layout, spread, page, there = () => true, fan = null, staples = false, bifolia = false, room }) {
  const { leafCount, aspect } = layout, side = page % 2 ? -1 : 1, read = Math.floor(page / 2), folds = Boolean(fan?.length)
  // The pile of which this leaf is the uppermost, lying as the whole one does: its pages lie in each
  // other (but a wrapper's flap by itself has its own way), and what reaches out under it stays as it is.
  const whole = Object.fromEntries(layout.scene(spread).stacks.map((stack) => [stack.side, stack]))
  const pile = (leaf, on) => {
    const stack = layout.scene(on > 0 ? leaf : leaf + 1).stacks.find((one) => one.side === on), as = whole[on]
    return stack?.lies && as?.lies ? { ...stack, stair: as.stair, ...(stack.lies.l === as.lies.l ? { lies: saddleLies({ bendLength: as.lies.l }, as.lies.angle, stack.top) } : null) } : stack
  }
  // (Of a sheet that lies open both halves are seen, or none; but the two pages one looks at are always there.)
  const paired = bifolia && leafCount % 2 === 0, other = (leaf) => leafCount - 1 - leaf, face = (leaf) => there(leaf < spread ? leaf * 2 + 1 : leaf * 2), complete = (leaf) => face(leaf) && (!paired || leaf === spread - 1 || leaf === spread || other(leaf) === read || (leaf < spread) === (other(leaf) < spread) || face(other(leaf)))
  const left = Array.from({ length: spread }, (_, i) => spread - 1 - i).filter((leaf) => (leaf !== read || side > 0) && complete(leaf))
  const right = Array.from({ length: leafCount - spread }, (_, i) => spread + i).filter((leaf) => (leaf !== read || side < 0) && complete(leaf))
  left.length = Math.min(left.length, Math.max(MOST / 2, MOST - right.length)); right.length = Math.min(right.length, MOST - left.length)
  const lists = [[left, -1], [right, 1]].map(([leaves, on]) => leaves.map((leaf, order) => ({ leaf, side: on, order, of: leaves.length, home: on / 2, pile: pile(leaf, on) })))
  const pairs = paired ? pairUp({ things: new Map(lists.flat().map((thing) => [thing.leaf, thing])), spread, leafCount, read, side }) : null
  const [before, after] = pairs ? [pairs.before, pairs.after] : lists
  // From the lowest to the uppermost, as they lie in the pile and as they are drawn.
  const lowest = lists.flatMap((list) => [...list].reverse())
  lowest.forEach((thing, rank) => { thing.rank = rank })
  // (Whether it is closed the spread says, not how many sheets there are to be seen.)
  const closed = spread === 0 || (spread === layout.maxSpread && layout.pages.length % 2 === 0), middle = paired && !folds && spread * 2 === leafCount, stapled = closed && staples
  const own = folds ? FOLDS_BACK : closed ? SHUTS : OPENS, meets = (pairs && !closed && own.whole) || own.meets, together = meets[1]
  // (Of sheets of four pages none can be lifted before all of them are there: so all of that is so much later.)
  const wait = (middle ? STITCHED.later : 0) + (pairs && !closed ? 0.08 : 0), later = ([a, b]) => [a + wait, b + wait]
  const plan = folds
    ? { ...own, meets, turns: [meets[0] + own.turns[0], ...own.turns.slice(1)], lift: [together, together], fall: [together, together], rest: [together - 0.05, together], crease: own.crease.map((at) => together + at), steps: [together, together + own.steps] }
    : { ...own, meets, stapled, middle, length: stapled ? DRIVEN + 0.16 : own.length + wait, lift: [meets[0] + (middle ? STITCHED.later : 0), own.lift + wait], crease: later(own.crease), fall: later(own.fall), rest: stapled ? [DRIVEN - 0.04, DRIVEN + 0.16] : later(own.rest) }
  if (folds) plan.length = setsOff({ plan, fan }, 0) + plan.turns[2] + plan.rests
  // (looks: how far each left-hand page looks out from under those on it, FOLDS_BACK.edges.)
  const looks = new Map(folds ? lists[0].map(({ leaf, order }, _, { length }) => { const under = order + (side < 0 ? 1 : 0), most = length - (side < 0 ? 0 : 1); return [leaf, under * Math.min(plan.edges[0], plan.edges[1] / Math.max(1, most))] }) : [])
  // (parts: when the sheets of either side begin to come apart; takes: how long they do. The page that is read and what lies under
  // it first, the half beside it last; of a book that is folded back on itself the right-hand half first and the left-hand pages
  // last, whichever page is read. apart: when all of them are loose. loosened: when nothing is left of the binding, in their
  // light and shade either.)
  const first = folds ? 1 : side, [beside, rest] = meets.map((at) => plan.length - at), t = { parts: { [first]: rest, [-first]: beside }, takes: { [first]: plan.slides ?? plan.lasts, [-first]: plan.lasts }, apart: Math.max(rest, beside), loosened: plan.length - Math.min(meets[0], plan.crease[0]) + 0.05, land: LANDS[pairs ? 1 : 0] }
  t.leave = t.apart + plan.leaves * plan.lasts
  // Those that lie on others leave first; and one by one, now to the one side and now to the other: so each is seen.
  const uppermost = [before, after].map((list) => [...list].sort((a, b) => (b.level ?? b.rank) - (a.level ?? a.rank))), [more, less] = uppermost[0].length > uppermost[1].length ? uppermost : [...uppermost].reverse(), one = more.flatMap((thing, i) => [thing, less[i]]).filter(Boolean)
  one.forEach((thing, i) => { thing.from = t.leave + i * Math.min(plan.every[0], plan.every[1] / Math.max(1, one.length - 1)) })
  if (pairs?.hinge) t.back = BACK.map((at) => t.leave + at)
  const way = {
    layout, side, read, aspect, plan, shut: closed, pairs, before, after, lowest, t, nets: new Map(), table: null, folds, looks, fan: folds ? fan : null, lays: folds ? fan.map(({ leafIndex }) => pile(leafIndex, -1).top) : null, pile: pile(read, side), below: folds && side > 0 && read + 1 < leafCount ? { leaf: read + 1, pile: pile(read + 1, 1) } : null, top: { [-1]: lists[0][0], [1]: lists[1][0] },
  }
  // It is over when nothing is seen of the last of them any more, nor of its shadow. (In a narrow window there is little room beside
  // the page: some look out only by a hair there, and are gone long before their flight is over. Put together again it was for up
  // to 0.4 s as if nobody had pressed Book.)
  const places = onTable(way, room), length = Math.max(t.leave + 0.2, (t.back?.[1] ?? 0) + 0.04, ...one.map((thing) => thing.from + plan.flight * places.get(thing).out))
  return Object.assign(way, { length, seconds: length * PACE })
}
const netOf = (way, leaf, ...size) => { if (!way.nets.has(leaf)) way.nets.set(leaf, newSheet(...size)); return way.nets.get(leaf) }
// Every x at which something in the reckoning is switched: the picture just before it has to be the
// picture just after it (scripts/audit-print-loose.mjs).
export const switches = (way) => {
  const { plan, t, fan, length } = way, { meets, square, crease, runs, turns } = plan, bound = [
    ...meets.flatMap((at) => [at, at - 0.03, at - square, at - square + 0.03, at - square - 0.04]), ...plan.lift, crease[0], crease[0] + runs, crease[1], crease[1] + runs, ...plan.fall, ...plan.rest,
    ...(plan.stapled ? [DRIVEN, ...STAPLES.flatMap((_, j) => [stapledAt(j) - STAPLED.drive, stapledAt(j)])] : []),
    ...(fan ? [...fan.flatMap((_, i) => { const off = setsOff(way, i); return [off, off + turns[i ? 1 : 2]] }), meets[0] + 0.2, ...plan.steps] : []),
    ...(plan.middle ? [0, 1].flatMap((j) => [0, STITCHED.through, STITCHED.through + STITCHED.bent].map((at) => STITCHED.first + j * STITCHED.every + at)) : []),
  ].map((q) => plan.length - q).filter((now) => now > 0)
  return [...bound, ...(t.back ? [...t.back, t.leave - 0.04, t.back[0] + 0.16] : []), ...[-1, 1].flatMap((on) => [t.parts[on], t.parts[on] + t.takes[on]]), t.leave, t.leave + plan.moves, t.loosened, ...UNSEEN.map((at) => t.leave + at), length - 0.03, length - t.land, ...way.lowest.map(({ from }) => from).filter((from) => from !== undefined)].map((now) => now / length)
}

// What there is to draw at x. room: how far it is from the middle of the page that is read
// to where nobody sees a sheet any more, { left, right }, in page widths, once it lies alone; how
// large it is then (px, a page's width) and how large in the book (rest); and how wide the window
// is, or the studio's stage (wide, in px).
//   sheets  those off their piles, in the order they are drawn, the page that is read last
//   piles   for each side what still lies there: its stack (bookLayout) as it is pressed in, { leaf } the
//           uppermost of it, { over } the last that lay on it; or null
//   behind  folded: the sheets behind the page, from the inside out, on their way
//   lights  all of them as the light sees them, in the order they lie one beside the other
//   ground  how high the table is
//   gone    how much of the page beside the one that is read is gone (page-map.js)
// Each of them knows what lies over it, for its shadows (above).
export function looseAt(way, x, room) {
  const { layout, aspect, side, read, t, pairs } = way, stuff = { aspect, mech: layout.inner }, h = aspect / 2, cx = side / 2, now = x * way.length, { release, q, on: holds } = bindingAt(way, now), bound = 1 - release, places = onTable(way, room), { plan } = way
  // On either side: whether the binding has it, or it is loose; and how far it has come apart.
  const bookOn = (on) => now <= t.parts[on], looseOn = (on) => now > t.parts[on], apart = Object.fromEntries([-1, 1].map((on) => [on, spreads((now - t.parts[on]) / t.takes[on], t.takes[on] === plan.slides)]))
  // How high they come up as they leave; and how high each of them glides.
  const high = HIGH * span(now, [t.leave - 0.05, t.leave + 0.5]), folding = bookOn(-1) || bookOn(1), loose = !folding
  const landing = span(now, [way.length - t.land, way.length]), layer = (rank) => 0.002 + LAYER * rank
  // How far the hand goes that spreads them, on either side: as far as the furthest of them.
  const most = new Map([way.before, way.after].flatMap((list) => { const far = Math.max(0, ...list.map((thing) => { const place = places.get(thing); return Math.hypot(...place.to) })); return list.map((thing) => [thing, far]) }))
  const slopes = new Map(), slopeOn = (dir, from) => { const key = [...dir, from].map((v) => v.toFixed(5)).join("/"); if (!slopes.has(key)) slopes.set(key, slopeOf(dir, from, high)); return slopes.get(key) }
  // Those that lie under the page that is read come out from under it before they rise; those beside it, and those that
  // lie on nothing, at once.
  const slopeFor = (thing, { dir }) => (high < 1e-6 ? LEVEL : slopeOn(dir, isBeside(way, thing) ? 0.5 - 0.34 : 0.54))
  // (Once off, a sheet goes on as long as anything moves: the eye is not at that page yet then, and may still see a little
  // further.)
  const pose = new Map([[way.before, -1], [way.after, 1]].flatMap(([list, on]) => list.map((thing) => { const place = places.get(thing), v = Math.max(0, now - thing.from) / plan.flight; return [thing, { slope: slopeFor(thing, place), ...placeAt(thing, place, holds[on].jog, apart[on], v, most.get(thing)) }] })))
  // The other half of a sheet goes where the first one goes, as one piece with it; that of the page that is read stays.
  if (pairs) for (const thing of way.lowest) {
    if (pose.has(thing)) continue
    if (!thing.lead) { pose.set(thing, { slope: LEVEL, at: [0, 0], turn: 0, come: apart[thing.side] }); continue }
    const { slope, at, turn, come } = pose.get(thing.lead), far = thing.home - thing.lead.home, [x, y] = turned([far, 0], turn)
    pose.set(thing, { slope: far && slope !== LEVEL ? slopeOn(slope.dir, slope.from - far * slope.dir[0]) : slope, at: [at[0] + x - far, at[1] + y], turn, come })
  }
  // (Gathered, those on the left look out from under each other as they will in the book: FOLDS_BACK.edges.)
  const looksOut = (thing) => (thing.side < 0 ? -(way.looks.get(thing.leaf) || 0) : 0)
  if (way.folds) for (const [thing, one] of pose) one.at = [one.at[0] + looksOut(thing) * (1 - one.come), one.at[1]]
  // Two that lie on each other have their edges at the same place: the lower one's keeps inside, until
  // they part. (upper: null is the page that is read.)
  const parted = (thing, upper) => { const a = pose.get(thing), b = upper ? pose.get(upper) : { at: [0, 0], turn: 0 }; return smoothstep(0, 0.03, Math.hypot(a.at[0] - b.at[0] + thing.home - (upper ? upper.home : cx), a.at[1] - b.at[1]) + 0.6 * Math.abs(a.turn - b.turn)) }
  // (under: how far under them the table is. They lie on it, as a booklet stapled through the fold does; one that is held up
  // by its own way to lie comes down on it as it is taken apart.)
  const under = way.lowest.some((thing) => thing.pile.lies) || way.pile.lies ? 0 : TABLE * (1 - span(now, [Math.min(...Object.values(t.parts)), plan.length + 0.4]))
  // (plain: as the right-hand ones see it, which lie edge to edge with it.)
  const edged = (lies, glide, left) => { const plain = gliding(lies, glide); if (!way.folds || !left) return plain; const light = { ...gliding({ ...lies, base: lies.base + EDGED }, glide), plain }; light.lies[3] = plain.lies[3]; return light }
  const lights = [], piles = { [-1]: null, [1]: null }, sheets = [], behind = [], ground = -under
  // (The page that is read is held over the others as they come in under it and as they leave. They are pushed together under it
  // as it lies on them, or its shadow came and went, and a sheet of four pages had a step along its fold.)
  const lifted = HELD * smoothstep(t.parts[side], t.parts[side] + 0.35, now) * (1 - LIES * (1 - span(now, [t.leave, t.leave + 0.25]))) * (1 - landing)
  // Of sheets that hang together two by two (pairUp): how high a half glides; how much of its fold one sees as long as it
  // is loose; whether it goes on beyond the spine (then it has no edge there); how far the other half of the page that
  // is read has gone behind it.
  const glides = (level) => layer(level) + (pairs && level >= pairs.level ? lifted + held : 0), creased = pairs ? CREASED * (1 - landing) : 0, goesOn = (thing) => Boolean(thing.hinge || thing.opens || (thing.lead?.opens)), gone = t.back ? span(now, t.back, (p) => p * p * (3 - 2 * p)) : 0, held = t.back ? RAISED * smoothstep(t.leave - 0.04, t.back[0] + 0.16, now) * (1 - landing) : 0
  // Pressed into its binding: how its halves stand; of a closed book it is the upper half of its sheets that is
  // lifted, as one opens it in its middle to staple it there. (stands: as long as they do not lie again.)
  const bent = folding ? foldAt(way, q) : null, stands = Boolean(!way.folds && bent && !bent.down), middle = way.lowest.length / 2
  for (const on of [-1, 1]) {
    if (on < 0 && way.folds && bookOn(on)) continue // (it is on its way round, below)
    const fold = bookOn(on) ? bent : null, { lay } = holds[on]
    // (below: what lies under the page in the book, though none of it has a picture yet: its edges are seen.)
    const list = way.lowest.filter((thing) => thing.side === on), under = on === side, top = way.top[on] || (under && fold?.down ? way.below : null)
    if (!list.length && !top) continue
    if (fold?.down) { const lies = pressed(top.pile, fold); piles[on] = { ...lies, side: on, leaf: top.leaf, over: under ? read : null, inset: under ? 1 : 0, light: lying(lies, aspect) }; continue }
    if (fold) {
      // (Of a closed book the lower half stays; one that is stapled is pressed together, all of it.)
      const lifts = way.shut && !plan.stapled ? list.filter((_, i) => i >= middle) : list, below = list.filter((thing) => !lifts.includes(thing)).at(-1), half = under ? way.pile : top.pile
      if (below) { const lies = pressed(below.pile, fold, Math.min(...[-1, 0, 1].map((k) => fold.crease(k * h)))); piles[on] = { ...lies, side: on, leaf: below.leaf, over: under ? read : null, inset: 1, light: lying(lies, aspect) } }
      lifts.forEach((thing) => {
        const deep = half.top - thing.pile.top, net = netOf(way, thing.leaf, 64, 26)
        const rest = fillFolded(net, { side: on, aspect }, fold, half, deep)
        sheets.push({ leaf: thing.leaf, side: on, net, inset: deep ? 1 : 0, spine: bound, crease: creased, shows: 1, free: goesOn(thing) ? 0 : lay, rest, under: thing.order < thing.of - 1 ? 1 : 0, top: !thing.order })
      })
      continue
    }
    for (const thing of list) {
      if (thing.keeps && !thing.hinge) continue // (it lies right under the page that is read)
      const upper = list[list.indexOf(thing) + 1] || null, lies = letGo(thing.pile, bound), net = netOf(way, thing.leaf, 64, 26), line = lieDown(net, lies, stuff), { slope, at, turn } = pose.get(thing), glide = { aspect, air: { slope, at, turn }, z: thing.level === undefined ? layer(thing.rank) : thing.hinge ? mix(glides(thing.level), ALONE, landing) : glides(thing.level), free: lay, open: Boolean(thing.opens), off: looksOut(thing) }
      // (Rolled in it begins where it lies just then: in a narrow window the left-hand sheets are still coming up from their
      // pile, and at its full height at once it lay over those that lie on it.)
      const own = mix(net.high, glide.z, lay), beside = mix(glide.off, at[0], lay) * (1 - smoothstep(0, 0.3, gone)), edge = thing.hinge && gone > 0 ? fillBack(net, { side: on, aspect }, gone, own, Math.max(0.0004, 0.45 * (own - ALONE)), beside) : null
      if (edge === null) fillLoose(net, line, { ...glide, side: on })
      sheets.push({
        leaf: thing.leaf, side: on, level: thing.level, net, inset: thing.lead && !thing.lead.opens && !way.folds ? 1 : upper || under ? 1 - parted(thing, upper) : 0, spine: bound * (1 - lay), crease: creased, shows: 1, free: goesOn(thing) ? 0 : lay, rest: net.high, under: thing.order < thing.of - 1 ? 1 - parted(list[list.indexOf(thing) - 1] || thing, thing) : 0,
        light: edged(lies, way.folds || folding ? { ...glide, open: false } : glide, on < 0), ...(thing.hinge ? { out: edge ?? 1, beside } : null),
      })
    }
  }
  // The page that is read. Its type stands still and level all the way, but for the fold, which it goes along with.
  // (It comes down as those under it do: so it never lies lower than one of them. Of a book that is folded back a left one goes
  // round with the others, below.)
  let page = null
  if (!way.folds || side > 0 || looseOn(side)) {
    const fold = bookOn(side) ? bent : null, { lay } = holds[side], lies = fold?.down ? pressed(way.pile, fold) : letGo(way.pile, bound), net = netOf(way, read, 64, 26), line = lieDown(net, lies, stuff), up = layer(pairs?.level ?? way.lowest.length), z = mix(up + (lifted + held) / Math.max(lay, 1e-6), ALONE, landing), glide = { aspect, air: { slope: LEVEL, turn: 0, at: [0, 0] }, z, free: lay }, next = way.lowest.filter((thing) => thing.side === side).at(-1)
    const rest = stands && fold ? fillFolded(net, { side, aspect }, fold, way.pile, 0) : (fillLoose(net, line, { ...glide, side }), net.high)
    // (What shines through it from its back goes as the others leave, while all of it moves, and not on a page that lies still.)
    page = { leaf: read, side, net, read: true, level: pairs?.level, spine: bound, crease: creased, shows: 1 - span(now, UNSEEN.map((at) => t.leave + at)), free: pairs?.hinge ? release * smoothstep(0.9, 1, gone) : lay, rest, under: next ? (looseOn(side) ? 1 - parted(next, null) : 1) : 0, light: edged(lies, glide, side < 0) }
    page.light.lies[3] = mix(net.high, ALONE, landing)
  }
  // Folded: the sheets behind it.
  let sweep = null
  if (way.folds && bookOn(-1)) {
    const deep = way.fan.length - 1, level = smoothstep(plan.meets[0], plan.meets[0] + 0.2, q), rounds = way.fan.map((sheet, i) => turnAt(way, q, sheet, deep - i))
    way.fan.forEach((sheet, i) => {
      const { fold, shape, off, swing } = rounds[i], net = netOf(way, `behind ${sheet.leafIndex}`, FOLD_COLUMNS, FOLD_ROWS), z0 = mix(way.lays[i], sheet.z0, level)
      fillRound(net, { roll: shape, fold, z0, hair: 0.0015 * level, dip: 0.01 * level, off, swing })
      if (i === deep) sweep = sweepOf(net.grid, fold)
      // (tucked: how much its left-hand side lies under the next one's, edge on edge; its other side comes out as it goes round.)
      const tucked = i < deep ? 1 - smoothstep(0, 0.03, Math.abs(off - rounds[i + 1].off)) : 0
      // (known: it has a picture, and lay on the table with the others. One that has none is not seen until it has gone round.)
      const known = sheet.leafIndex === read || way.lowest.some((thing) => thing.leaf === sheet.leafIndex)
      behind.push({ ...sheet, side: -1, level: pairs ? sheet.leafIndex : undefined, shape, fold, z0, net, swing, known, tucked, inset: tucked * (1 - smoothstep(0, 0.4, fold)), spine: bound, crease: creased, shows: 1, free: 0, outlined: smoothstep(0.3, 0.6, fold),
        light: { place: [(-0.5 - off) * Math.cos(swing) + h * Math.sin(swing), h * Math.cos(swing) + (0.5 + off) * Math.sin(swing) - h, Math.cos(swing), -Math.sin(swing)], lies: [z0 + EDGED, 0, 0, z0], size: [1, 0, 0.5, h], rest: [0, known ? smoothstep(0, 0.3, fold) - 1 : 0, 1, 0] } })
      behind.at(-1).light.plain = { ...behind.at(-1).light, lies: [z0, 0, 0, z0] }
    })
    // (As long as they lie there the last of them is the uppermost, and the page that is read lies as high; of folded sheets
    // the inner ones lie over the outer ones, on whichever side.)
    const over = (sheet) => (pairs ? sheet.leafIndex > pairs.level : false)
    behind.forEach((sheet, i) => { sheet.tops = [...behind.slice(i + 1), ...(page && !over(sheet) ? [page] : [])].map(({ light }) => light) })
    if (page && !looseOn(1)) page.tops = behind.filter((sheet) => over(sheet) && sheet.known).map(({ light }) => light.plain)
  }
  // One beside the other as they lie, in the order of the book: the light asks of each what it shares
  // with the two before it. (Of those behind a folded book's page the innermost comes last, next to it.)
  const add = (thing) => { if (thing) lights.push(thing) }, lit = (thing) => sheets.find((one) => one.leaf === thing.leaf)
  // (Of a sheet of four pages the half that says where it goes speaks for both; and the page that is read for what is
  // still seen of its other half.)
  // (To be folded back each half is told by itself, as in the book: there they lie one a little beside the other.)
  if (way.folds && loose && pairs?.hinge) { const { light, out, beside, side: on } = sheets.find((one) => one.leaf === pairs.hinge.leaf); if (out < 1) for (const one of [light, light.plain]) if (one) { one.place[0] = on * out / 2 + beside; one.size[2] = out / 2 } }
  else if (loose && pairs?.hinge) { const { out } = sheets.find((one) => one.leaf === pairs.hinge.leaf); page.light.place[0] = side * (1 - out) / 2; page.light.size[2] = (1 + out) / 2 }
  // (While the halves stand each is as good as its uppermost page, in pieces: from the left to the right.)
  if (stands) {
    const half = (on) => {
      const own = on === side
      // (What is still coming in on the other side: sheet by sheet.)
      if (looseOn(on)) { const all = sheets.filter((one) => one.side === on && !one.read); return on > 0 ? [own ? page : null, ...all.reverse()] : [...all, own ? page : null] }
      const top = own ? page : sheets.find((one) => one.top && one.side === on); if (!top) return [piles[on]]
      // (The table is seen beyond the foot, and that is where the shadow falls: so it is asked about the half as it is there.)
      const [pieces, foot] = [0, -0.35 * aspect].map((y) => standing(on, bent, own ? way.pile : way.top[on].pile, aspect, y)); if (bent.up[on]) top.own = lidOf(on, pieces, aspect)
      const made = pieces.map((light, i) => ({ light, foot: foot[i], side: on, read: own, get rank() { return top.rank } }))
      // (What still lies under it is cut at the same places, each part told right before the piece over it: each is asked
      // what it shares with the two before it. They lie over nothing.)
      const parts = made.length > 1 && piles[on] ? cut(piles[on], aspect).map((light, i) => [{ light, side: on, rank: -1 }, made[i]]) : [[piles[on]], ...made.map((piece) => [piece])]
      return (on < 0 ? parts.reverse() : parts).flat()
    }
    ;[...half(-1), ...half(1)].forEach(add)
  }
  else if (way.folds) { const half = (on) => (looseOn(on) ? sheets.filter((one) => one.side === on && !one.read) : on < 0 ? [...behind] : [piles[1]]).reverse(); if (side < 0) add(page); half(-1).forEach(add); if (side > 0) add(page); half(1).forEach(add) }
  else if (loose) { [...way.before].reverse().forEach((thing) => add(lit(thing))); add(page); way.after.forEach((thing) => add(lit(thing))) } else { add(piles[-1]); add(page); add(piles[1]) }
  // In the order they are drawn, from the lowest up; what is drawn later may lie over what is
  // drawn before. First the one side and then the other, as at rest: at the spine they meet.
  if (page) sheets.push(page)
  const order = [...[...behind].reverse(), piles[-1], ...sheets.filter((one) => one.side < 0 && !one.read), piles[1], ...sheets.filter((one) => one.side > 0 && !one.read), page].filter(Boolean)
  order.forEach((thing, i) => { thing.rank = i })
  // (Lying, neither half throws a shadow on the other, as at rest: it comes as the one is brought over.)
  const over = ({ light, side: on }) => ({ ...light, rest: [light.rest[0], light.rest[1] * smoothstep(0, 0.25, bent.up[on]), light.rest[2], light.rest[3]] })
  for (const thing of order) {
    if (thing.tops) { thing.above = thing.tops; continue }
    const [px, py] = thing.light?.place || [thing.side / 2, 0]
    // (Those that go off to the other side are too far away to throw a shadow here.)
    // (Sheets of four pages lie across the spine: there it counts how high they are, not when they are drawn.)
    const higher = looseOn(thing.side) && pairs && thing.level !== undefined ? (other) => (other.level === undefined ? other.rank > thing.rank : other.level > thing.level) : (other) => other.rank > thing.rank
    if (stands) {
      // While one half is brought over: what lies over it on its own side, and the page that is read, which may lie higher
      // on the other; what the raised half keeps from that; and what it keeps from its own inside.
      const own = lights.filter((other) => higher(other) && (other.read || other.side === thing.side)).map((other) => other.light), raised = bent.up[-thing.side] && !bent.up[thing.side] ? lights.filter((other) => other.side === -thing.side && other !== piles[-thing.side]).map(over) : []
      thing.above = [...own, ...raised, ...(thing.own ? [thing.own] : [])]
      continue
    }
    thing.above = lights.filter((other) => higher(other) && (pairs || other.read || other.side !== -thing.side) && Math.abs(other.light.place[0] - px) < (pairs ? 2 : 1.4) && Math.abs(other.light.place[1] - py) < aspect + 0.4).map((other) => (thing.side > 0 && other.light.plain) || other.light)
  }
  // (raised: how far a hand has the book off the table. as: how much it is lit as the sheets it is made of; before that as the book
  // it is, and the pages behind it as far round as they are just then: book.)
  return {
    now, sweep, raised: way.folds ? RAISES * takenUp(way, q) : 0, as: way.folds ? smoothstep(t.parts[1] - 0.14, t.parts[1], now) : smoothstep(0, 0.14, now),
    book: !way.folds ? [] : bookOn(-1) ? behind : way.fan.map((sheet, i) => ({ ...sheet, fold: 0, z0: way.lays[i] })), release, sheets, piles, behind, lights: lights.map((thing) => thing.foot || thing.light), ground, gone: pairs?.hinge && !pairs.hinge.order ? gone : span(now, [t.leave, t.leave + 0.5]),
  }
}

// The staples of a book that is held by them (OFF SCREEN: publication.staples), at x. frame: what looseAt says there. As it is
// bound each comes in over the table from the side of the spine, low, to its own place on the cover, stands up over that and is
// driven in, the lowest first; taken apart they go the same way backwards. (In an open book the pages on both sides hide them:
// there are none.) Answers for each { at, face, air, fat }: where it is, in page widths, which way the paper faces that it lies
// on, how much it is in the air, and how much thicker its wire is drawn there.
export function staplesAt(way, x, room, frame) {
  const { aspect, side, plan } = way, h = aspect / 2, page = frame.sheets.at(-1), further = Math.max(1, room.px / room.rest)
  if (!plan.stapled) return []
  return STAPLES.flatMap((y, j) => {
    // Its place on the cover: where that is now, and as it is bent there. (Each at its own height on the page: that is pressed
    // down by one after the other.)
    const { vertices: v, columns, rows } = page.net.grid, down_ = clamp((y + 1) / 2) * rows, r = Math.min(rows - 1, Math.floor(down_)); let i = 0
    while (v[i + 14] < STAPLE_X) i += 8
    const f = (STAPLE_X - v[i + 6]) / (v[i + 14] - v[i + 6]), g = down_ - r, line = (columns + 1) * 8, at = (k) => mix(mix(v[r * line + i + k], v[r * line + i + 8 + k], f), mix(v[(r + 1) * line + i + k], v[(r + 1) * line + i + 8 + k], f), g)
    // How far it has come to that (come), and is driven in (down).
    const q = plan.length - x * way.length - stapledAt(j) + STAPLED.drive, come = clamp((q + STAPLED.flight) / STAPLED.flight), down = clamp(q / STAPLED.drive) ** 2, left = 1 - come
    if (come <= 0) return []
    const lean = 1.15 * smoothstep(0.12, 0.7, left), s = Math.sin(lean) * side, c = Math.cos(lean), air = 1 - down, n = [at(3) * down, at(4) * down, mix(at(5), 1, air)]
    return [{ at: [at(0) - side * ((side > 0 ? room.left : room.right) - 0.3) * further * left ** 2, y * h, at(2) + STAPLED.over * air + 0.15 * left ** 2], face: [n[0] * c + n[2] * s, n[1], n[2] * c - n[0] * s], air, fat: clamp(1.4 / room.px - 0.0035, 0, 0.0042) * air }]
  })
}

// As the light sees such a staple (staplesAt) that comes down on the cover: its shadow says how far up it still is, and
// is gone with it as it is driven in.
export const wireLight = ({ at: [x, y, z], air }) => ({ place: [x, y, 1, 0], lies: [z, 0, 0, z], size: [1, 0, WIRE * 1.25, STAPLE_LENGTH / 2], rest: [0, air, 1, 0] })

// The legs of the staples of a booklet stapled through the fold, at x, on its middle spread (legsAt).
export function stitchesAt(way, x, pageWidthMm) {
  if (!way.plan.middle) return []
  const q = way.plan.length - x * way.length, z = Math.max(way.pile.top, way.top[-way.side]?.pile.top || 0) // (over the higher half)
  return STITCHES.flatMap((y, j) => { const at = q - STITCHED.first - j * STITCHED.every; return legsAt({ y: y * way.aspect / 2, z, up: smoothstep(0, STITCHED.through, at), flat: smoothstep(STITCHED.through, STITCHED.through + STITCHED.bent, at), pageWidthMm }) })
}

// The small picture of a page, as a card of the catalogue shows it (scripts/make-card-pages.mjs);
// null for a page that has none.
export const smallPage = (page) => (/^assets\/booklets\/[^/]+\.jpg$/.test(page?.src || "") ? { ...page, src: page.src.replace("booklets/", "booklets/card/"), hd: null, spare: true } : null)

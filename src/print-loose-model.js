// A book that is taken apart into its sheets, and put together again: what happens between
// Book and Sheet under the live mockup (print-mockup.js, "from book to sheets"). Pure
// geometry, no drawing. looseAt(way, x) says where every sheet is at x: 0 the book as it
// lies, 1 the page that is read, alone. Nothing here keeps a memory or knows the time, so
// putting it together is taking it apart seen backwards, and it may turn round at any moment.
//
// It has two scenes, with a beat between them (Red, 30 Dec 2026: 「装订的好的书拆开……和已经被拆开的
// 书页飞走其实应该是两段式的」; before that everything went on at once, and was over before one had
// seen it):
//   1 the binding lets go: the sheets no longer lie square on each other; and they come apart:
//     they come to lie on the table one beside the other, all of them in the window, for which
//     one steps back a little;
//   2 then the others leave, one after the other, and one comes up to the page that is read.
// Back, the sheets come in and lie there; they are gathered into a pile, and squared up; and that
// is bound.
//
// How they lie on the table, and which way they leave, is the way's manner (MANNERS). The page
// that is read keeps its place on the table all the time, and is always the uppermost.
import { clamp, createGrid, fillLeaf, GUTTER, mix, rollFrame, saddleLies, sheetLies, smoothstep, stackPose, TABLE } from "./print-paper-model.js"
import { legsAt, STAPLES, STAPLE_LENGTH, STAPLE_X, STITCHES, WIRE } from "./print-staples.js"

// (Never a hair more than 1, as the sum may come to just before its end.)
const smoother = (t) => { t = clamp(t); return Math.min(1, t * t * t * (t * (6 * t - 15) + 10)) }
const span = (t, [a, b], ease = smoother) => ease(clamp((t - a) / (b - a)))

// When things happen, in seconds from the click, before PACE.
const K = {
  // 1. Taken apart.
  release: [0, 0.4], //   the pages come up out of the binding, and its shade goes
  drawn: { first: 0.04, folded: 0.18, apart: 0.06, flight: 0.62 }, // the staples come out, the uppermost
  //                      first; of a folded book when the sheets have come round out of its spine
  pull: [0, 0.42], //     folded: the sheets behind come round out of their roll
  outline: [0.01, 0.14], // (meanwhile the clear edge that is drawn round the roll at rest goes: it is no
  //                     longer where the paper turns away from the eye)
  settle: [0.12, 0.5], // and lie flat, as the table comes up under the book
  round: [0, 0.5], //     a left page comes out from behind the page after it
  apart: { open: 0.4, folded: 0.5 }, // now it is a pile of loose sheets: they no longer lie square on
  jog: 0.3, //            each other (bound again, they are squared up first)
  spread: { after: 0.2, lasts: 0.9 }, // and they come apart
  beat: 0.3, //           so they lie, and nothing moves
  // 2. Away.
  flight: 0.82, //        how long each is on its way
  every: 0.06, most: 0.3, // from one page's setting off to the next one's, and all of that together
  land: 0.5, //           the page that is read comes down in the last of the time
  back: [0.06, 0.9], //   of a sheet that lies open the other half is rolled up behind that page meanwhile
}
const CREASED = 0.4 // how much of the gutter's shade a sheet has along its own fold as long as it is loose
const ROLL = 0.05, RAISED = 0.09 // how round it is rolled, and how much higher that page is held for it to come in under it
// How it is bound, on trial (Red, 30 Dec 2026: 「装订在一起的那种动作设计不够真实自然」). "now", which is no plan, is what K
// says: two piles meet, and the shade in the gutter comes. But in no real binding are a left and a right page put
// together at the spine; something has to press, and the paper to answer. This is in the order in which it is done, in
// seconds from the moment the sheets lie together, loose. (looseAt's own time runs the other way.) They are knocked
// square; the half beside the page that is read is brought over by its edge, as a hand folds a booklet, and pressed
// along the spine, from the head to the foot; held for a moment; let go it falls back, and the gutter is there because
// of the fold. The page that is read lies still. (Both halves lifted together was the first draft: it looked like
// something that beats its wings.) Of a closed book the upper half of the sheets is brought back over the lower.
// Folded back on itself (a phone) nothing is lifted: the sheets behind go round the spine, and it is pressed.
export const BINDS = {
  fold: {
    length: 1.06, square: [0, 0.1], lift: [0.1, 0.4], high: 1.2, crease: [0.31, 0.43], runs: 0.14,
    fall: [0.64, 0.99], fresh: 1.7, rest: [0.82, 1.06], // (so much further it springs back from the fresh fold at first)
  },
}
const SHUT = 0.6 // how much less steeply the upper half of a closed book is lifted
const GIVES = 0.12 // how much less far a half comes over as long as it is not pressed
const ROUND_SPINE = { length: 0.72, square: [0, 0.1], early: 0.12, lift: [0.1, 0.1], high: 0, crease: [0.5, 0.62], runs: 0.05, fall: [0.6, 0.6], fresh: 1.4, rest: [0.6, 0.72] }
// A book held by staples through its closed pile (OFF SCREEN) gets them on its cover, once it is square, the lowest first:
// each comes in over the table from the side of the spine, low, to its own place, stands up over that and is driven in;
// with them it is bound. (Where it is open one never sees them.)
const STAPLED = { first: 0.38, every: 0.09, drive: 0.05, flight: 0.26, over: 0.085 }
export const stapledAt = (j) => STAPLED.first + (3 - j) * STAPLED.every
const DRIVEN = stapledAt(0) + 0.08 // all four are in, and the pile is pressed together
// A booklet stapled through the fold gets its two staples from outside, from under it. One sees them where its middle
// spread is up: their points come through the fold and are bent down along it.
const STITCHED = { first: 0.1, every: 0.09, through: 0.03, bent: 0.06, later: 0.18 }
// All of it goes so many times as long as the seconds here say: half way between the quick and the middle one of the
// three that were on trial (Red, 30 Dec 2026: 「速度我希望是快和中的中间」).
export const PACE = 0.85
export const ALONE = 0.0015 // how high one sheet lies on the table by itself, as the viewer shows it
const HELD = 0.045 // how much higher than the others the page that is read lies meanwhile, in page widths
const LAYER = 0.009 // how far above each other two sheets glide
const JOG = 0.03 //    how far out of square a loose pile is
const HIGH = 0.3 //   how high they come up as they leave
const BEYOND = 0.42 // how far past the edge they go: their shadows leave with them
const MOST = 10 //    so many of them fly at most, of a thicker book the uppermost: the light knows no
//                    more than LOOSE_SHEETS (print-paper-shaders.js), with the page and what still lies
// So long (seconds) the sheets behind a folded book's page keep the picture of their heads, the
// only part of them that is seen until then (print-mockup.js, inTheAir).
export const HEADS = 0.05
// No two sheets lie quite alike: a little to the side, and a little askew.
const RAND = [[0.6, -0.4], [-0.5, 0.7], [0.3, 0.5], [-0.7, -0.3], [0.5, 0.9], [-0.2, -0.6], [0.8, 0.1], [-0.4, -0.7], [0.1, 0.9], [-0.9, 0.3]]

/* ---------- how they lie on the table ---------- */

// side    in a row, as cards are spread: what comes before the page that is read to the left, what
//         comes after to the right, each of them seen by a strip. They leave the same way.
// fan     round a point under the page (open: at the foot of the spine), as cards in a hand. They
//         swing on round it, and out.
// laid    all of them side by side, none on another, as in a flatplan. They leave to all sides.
// column  one above the other: what comes before upwards, what comes after downwards.
export const MANNERS = ["side", "fan", "laid", "column"]

// As cards are spread: a hand carries all of them along, and each stays where its place is; back it
// takes them up one after the other. far: how far the hand is, of a sheet's own way.
const spread = (far) => (far <= 0.7 ? far : far >= 1.3 ? 1 : far - (far - 0.7) ** 2 / 1.2)
const turned = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]

// Whether a sheet lies open across the spine, a half on either side (thing: its lead).
const isOpenSheet = (thing) => Boolean(thing.opens)
// How far it reaches to either side of the middle of that half.
const reaches = (thing) => (isOpenSheet(thing) ? [-1 - thing.home, 1 - thing.home] : [-0.5, 0.5])
// Whether it lies beside the page that is read, on the table or on the other half of that sheet.
const isBeside = ({ side, pairs }, thing) => thing.home !== side / 2 && !thing.under && !(pairs?.hinge && thing.level < pairs.level)
// All of them side by side, sheets that lie open too: these take two places.
function layOut(way, places, { sides, cx, W, H, most }) {
  const { aspect, side, before, after, pairs: { hinge } } = way, GAP = 0.1, wide = (thing) => (thing === null ? (hinge ? 2 : 1) : isOpenSheet(thing) ? 2 : 1), line = [...[...before].reverse(), null, ...after]
  // Row by row, so many places in each; every row in the middle.
  const rows = (c) => { const out = [[]]; let used = 0; for (const thing of line) { const w = wide(thing); if (used + w > c) { out.push([]); used = 0 } out.at(-1).push(thing); used += w } return out }
  const all = Array.from({ length: line.reduce((sum, thing) => sum + wide(thing), 0) }, (_, i) => i + 1).filter((c) => c >= Math.max(...line.map(wide))), fits = (c) => Math.min(most, W / (c + (c - 1) * GAP), H / (rows(c).length * (aspect + GAP) - GAP))
  const columns = (way.columns ||= all.reduce((a, b) => (fits(b) > fits(a) + 1e-6 ? b : a))), spots = new Map()
  rows(columns).forEach((row, r) => { const across = row.reduce((sum, thing) => sum + wide(thing), 0) + (row.length - 1) * GAP; let x = -across / 2; for (const thing of row) { const w = wide(thing); spots.set(thing, [x + w / 2, -r * (aspect + GAP)]); x += w + GAP } })
  // (From the middle of the page that is read, or of the fold of that sheet.)
  const [ox, oy] = spots.get(null), mid = hinge ? 0 : cx
  for (const [list] of sides) for (const thing of list) { const [x, y] = spots.get(thing), at = [x - ox, y - oy], l = Math.hypot(...at), own = isOpenSheet(thing) ? 0 : thing.home; places.set(thing, { to: [mid + at[0] - own, at[1]], turn: 0, dir: [at[0] / l, at[1] / l], l }) }
}

// The places of all sheets on the table, for a window like that (room, see looseAt), and how one
// looks at them: { center, rise, reach } as bookCamera takes them. For each sheet { to, turn }: how far
// it goes from where it lies in its pile, and how far it is turned; { dir, far }: which way it leaves
// and how far; { pivot, arm, angle, end, out }: round what, if it goes round, and how far.
function onTable(way, room) {
  const key = [room.wide, room.tall, room.book, room.px, room.left, room.right, room.up, room.down].map((v) => v.toFixed(3)).join("/")
  if (way.table?.key === key) return way.table
  const { aspect, side, manner, before, after, pairs } = way, hinge = pairs?.hinge, h = aspect / 2, cx = side / 2, most = Math.min(room.book, room.px), W = 0.94 * room.wide, H = 0.95 * room.tall, places = new Map(), nb = before.length, na = after.length
  // (beside: it lies on nothing that stays, or on the other half of the page that is read. ref: the middle of what it lies under.)
  const sides = [[before, -1], [after, 1]], beside = (thing) => isBeside(way, thing), ref = (thing) => (hinge && thing.home === hinge.home ? hinge.home : cx), wider = ([list, on]) => (list.length && beside(list[0])) || hinge?.side === on
  let px = most
  if (manner === "side" || manner === "column") {
    // How many steps there are to see, and what there is without them.
    const wide = manner === "side", GAP = 0.09, steps = sides.reduce((sum, [list]) => sum + (list.length ? list.length - (wide && beside(list[0]) ? 1 : 0) : 0), 0)
    const bare = wide ? sides.reduce((sum, one) => sum + (wider(one) ? 1 : 0) + (one[0].length && beside(one[0][0]) ? GAP : 0), 1) : aspect, across = wide ? 0 : sides.some(wider) ? 2 + GAP : 1
    // A good step, if the window is large enough; else one steps back, and then they lie closer.
    const [size, good, least] = wide ? [W, 0.27, 0.07] : [H, 0.3, 0.12]
    px = Math.min(most, Math.max(size / (bare + steps * good), Math.min(0.6 * most, size / (bare + steps * least)))); if (across) px = Math.min(px, W / across)
    const step = steps ? Math.min(good, (size / px - bare) / steps) : 0
    for (const [list, on] of sides) list.forEach((thing, q) => {
      const own = beside(thing), [, rb] = RAND[thing.leaf % RAND.length], out = wide ? (own ? GAP + q * step : (q + 1) * step) : (q + 1) * step
      const to = wide ? [(own ? thing.home : ref(thing)) + on * out, 0] : [own ? thing.home + on * GAP : ref(thing), -on * out]
      places.set(thing, { to: [to[0] - thing.home, to[1]], turn: 0.012 * rb, dir: wide ? [on, 0] : [0, -on] })
    })
  } else if (manner === "fan") {
    const own = sides.some(wider), pivot = own ? [0, -h - 0.05] : [cx, -h - 0.45], all = Math.max(nb, na), each = Math.min(own ? 0.2 : 0.15, (own ? 0.8 : 0.6) / Math.max(1, all))
    for (const [list, on] of sides) list.forEach((thing, q) => { const from = beside(thing) ? thing.home : ref(thing), angle = -on * (q + 1) * each, arm = [from - pivot[0], -pivot[1]], [x, y] = turned(arm, angle); places.set(thing, { to: [pivot[0] + x - thing.home, pivot[1] + y], turn: angle, pivot, arm, angle, slip: from - thing.home, on }) })
  } else {
    // As few and as large as possible; full rows, if they do not get much smaller for it. (So many
    // columns it stays, should the window change on the way.)
    if (pairs) layOut(way, places, { sides, cx, W, H, most }); else {
    const n = nb + 1 + na, GAP = 0.1, fits = (c) => Math.min(most, W / (c + (c - 1) * GAP), H / (Math.ceil(n / c) * (aspect + GAP) - GAP)), all = Array.from({ length: n }, (_, i) => i + 1), best = Math.max(...all.map(fits)), full = all.filter((c) => n % c === 0 && fits(c) > 0.7 * best)
    const columns = (way.columns ||= (full.length ? full : all).reduce((a, b) => (fits(b) > fits(a) ? b : a))), cell = (i) => [i % columns, Math.floor(i / columns)], [cc, cr] = cell(nb)
    for (const [list, on] of sides) list.forEach((thing, q) => { const [c, r] = cell(nb + on * (q + 1)), to = [(c - cc) * (1 + GAP), -(r - cr) * (aspect + GAP)], l = Math.hypot(...to); places.set(thing, { to: [cx + to[0] - thing.home, to[1]], turn: 0, dir: [to[0] / l, to[1] / l], l }) })
    }
    // None lies on another here: the outermost leave first, and no other comes in their way.
    for (const [list] of sides) { const when = list.map(({ from }) => from).sort((a, b) => a - b); [...list].sort((a, b) => places.get(b).l - places.get(a).l).forEach((thing, i) => { thing.from = when[i] }) }
  }
  // What all of that takes up, with the page that is read.
  const box = [Math.min(cx, hinge?.home ?? cx) - 0.5, Math.max(cx, hinge?.home ?? cx) + 0.5, -h, h]
  for (const [thing, { to, turn }] of places) for (const x of reaches(thing)) for (const y of [-h, h]) { const [a, b] = turned([x, y], turn), px_ = thing.home + to[0] + a, py = to[1] + b; box[0] = Math.min(box[0], px_); box[1] = Math.max(box[1], px_); box[2] = Math.min(box[2], py); box[3] = Math.max(box[3], py) }
  px = Math.min(px, W / (box[1] - box[0]), H / (box[3] - box[2]))
  // How far out of the window is, once one is back at the page that is read.
  for (const [thing, place] of places) {
    const { to, on } = place, r = Math.hypot(0.5, h) + BEYOND, open = isOpenSheet(thing) ? 1 : 0
    if (place.pivot) {
      // (To the side and a little down, whichever way its arm points at first.)
      const dir = turned([0, 1], -on * 1.9), [px_, py] = place.pivot, out = open + Math.min((on > 0 ? cx + room.right + r - px_ : px_ - cx + room.left + r) / Math.abs(dir[0]), (room.down + r + py) / Math.abs(dir[1]))
      Object.assign(place, { dir, end: Math.atan2(...place.arm) - on * 1.9, out: Math.max(0, out - Math.hypot(...place.arm)) })
    } else {
      const [dx, dy] = place.dir, ways = (at) => [dx > 0.02 && (room.right + r - at[0]) / dx, dx < -0.02 && (room.left + r + at[0]) / -dx, dy > 0.02 && (room.up + r - at[1]) / dy, dy < -0.02 && (room.down + r + at[1]) / -dy].filter(Boolean)
      place.far = Math.max(1, ...(open ? [0, -Math.sign(thing.home)] : [0]).map((half) => Math.min(...ways([thing.home + half + to[0] - cx, to[1]]))))
    }
  }
  // (Where they leave to all sides they all go alike, or one would catch up with another.)
  if (manner === "laid") { const far = Math.max(...[...places.values()].map((place) => place.far)); for (const place of places.values()) place.far = far }
  return (way.table = { key, places, reach: room.tall / 2 / px, center: (box[0] + box[1]) / 2, rise: (box[2] + box[3]) / 2 })
}
// Where a sheet is, from its place in the pile: jog, 0 to 1, how far out of square that is; u, how
// far they have come apart; v, how far it has left. (Paper that slides is slowed down evenly, so on
// its way back it comes to rest as the square of the time says.)
function placeAt(way, thing, place, jog, u, v, most) {
  const gone = v * v, [ra, rb] = RAND[thing.leaf % RAND.length], askew = (come) => { const k = 1 - come; return [JOG * ra * k * jog[0], 0.8 * JOG * rb * k * jog[1], 0.02 * (ra - rb) * k * jog[2]] }
  if (place.pivot) {
    // (It swings round until it is on its way out, and goes straight on from there.)
    const w = Math.min(1, gone), angle = mix(place.angle * spread(1.3 * most * smoother(u) / Math.abs(place.angle)), place.end, w * (2 - w)), [x, y] = turned(place.arm.map((a) => a * (1 + place.out / Math.hypot(...place.arm) * gone)), angle), slips = place.slip * smoother(u), [dx, dy, da] = askew(Math.max(w, smoother(1.6 * u)))
    return { at: [place.pivot[0] + x - thing.home + slips - place.slip + dx, place.pivot[1] + y + dy], turn: angle + da }
  }
  const far = Math.hypot(...place.to), come = way.manner === "laid" ? smoother(clamp(u * 1.3 - 0.3 * thing.later)) : far ? spread(1.3 * most * smoother(u) / far) : 1, drift = 0.05 * ra * gone, [dx, dy, da] = askew(come)
  return { at: [place.to[0] * come + place.dir[0] * place.far * gone - place.dir[1] * drift + dx, place.to[1] * come + place.dir[1] * place.far * gone + place.dir[0] * drift + dy], turn: place.turn * come + 0.06 * rb * gone + da }
}

// How one looks at it at x. book, page: at the bound book and at the page alone, { center, rise,
// reach }: the middle of what is looked at, and half the height of the stage in page widths.
// The page that is read goes straight to its place on the screen meanwhile, and is never out of it.
// (One steps back faster than it goes there: so none of the others is out of the window, either.)
export function lookAt(way, x, room, book, page) {
  const table = onTable(way, room), now = x * way.length, from = way.t.spread - 0.2, back = span(now, [from, way.t.spread + 0.63 * K.spread.lasts]), over = span(now, [from, way.t.spread + 0.95 * K.spread.lasts]), near = span(now, [way.t.leave + 0.06, way.length - 0.03]), on = (of, there) => mix(mix(of(book), of(table), there), of(page), near)
  const cx = way.side / 2, reach = Math.exp(on((v) => Math.log(v.reach), back))
  return { center: cx - reach * on((v) => (cx - v.center) / v.reach, over), rise: reach * on((v) => v.rise / v.reach, over), reach }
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
export const letGo = (stack, bound) => ({
  ...stack, rise: stack.rise * bound, base: mix(stack.top, stack.base, bound),
  // (Of a booklet stapled through the fold the crease stops lifting the pages, and its open sheets no
  // longer reach out under them.)
  ...(stack.lies ? { lies: saddleLies({ bendLength: stack.lies.l }, stack.lies.angle * bound, stack.top) } : null), ...(stack.stair ? { stair: { ...stack.stair, out: stack.stair.out * bound } } : null),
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
// free: 0 it lies as in its pile, 1 as it glides, z over the table.
function fillLoose(sheet, lies, { side, aspect, air, z, free }) {
  const { columns, rows, vertices: v } = sheet.grid, ask = free > 0 ? onSlope(air) : null, still = 1 - free
  for (let r = 0, i = 0; r <= rows; r++) {
    const y = (r / rows - 0.5) * aspect
    for (let q = 0, o = 0; q <= columns; q++, i += 8, o += 8) {
      const s = lies[o + 6]
      if (ask) {
        ask(side * (s - 0.5), y)
        v[i] = lies[o] * still + (side * 0.5 + Q[0]) * free; v[i + 1] = y * still + Q[1] * free; v[i + 2] = lies[o + 2] * still + (z + Q[2]) * free
        const n0 = lies[o + 3] * still + Q[3] * free, n1 = Q[4] * free, n2 = lies[o + 5] * still + Q[5] * free, l = 1 / Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2)
        v[i + 3] = n0 * l; v[i + 4] = n1 * l; v[i + 5] = n2 * l
      } else { v[i] = lies[o]; v[i + 1] = y; v[i + 2] = lies[o + 2]; v[i + 3] = lies[o + 3]; v[i + 4] = 0; v[i + 5] = lies[o + 5] }
      v[i + 6] = s; v[i + 7] = r / rows
    }
  }
}

// A sheet that is rolled back behind a folded book's page (print-paper-model.js, "Folded
// book"), on its way out: `pull` radians of it have come round the roll already. A cone is
// the same all the way round, so the paper slides along itself; once all of it has come
// round it lies square behind the page. settle: 0 it lies aslant, as the roll holds it, 1
// flat, at height `flat`. free: how much of it is gliding by then (air, z).
const FOLD_COLUMNS = 44, FOLD_BENDS = 38, FOLD_ROWS = 12
function fillPulled(sheet, { roll, z0, pull, settle, flat, hair, dip, air, z, free }) {
  const { columns, rows, vertices: v } = sheet.grid, { tip, taken, aspect } = roll, left = Math.max(taken - pull, 0), [l1, l2, l3] = roll.bends.map(([, l]) => l), q = 0.16, lines = []
  for (let c = 0; c <= FOLD_BENDS; c++) {
    const u = Math.max(0, c - 1) / (FOLD_BENDS - 1), on = u < q ? l1 * u / q : u > 1 - q ? taken - l3 * (1 - u) / q : l1 + l2 * (u - q) / (1 - 2 * q), angle = c ? on / taken * left : -hair
    const [g, , b] = rollFrame(roll, 1, Math.max(0, angle + pull)); lines.push(1 / Math.cos(angle), Math.tan(angle), ...g, ...b)
  }
  const last = Math.max(taken, pull), [g, t, b] = rollFrame(roll, 1, last), a = last - pull, ca = Math.cos(a), sa = Math.sin(a), ta = Math.tan(a), ask = free > 0 ? onSlope(air) : null, still = 1 - free
  for (let r = 0, i = 0; r <= rows; r++) {
    const y = (r / rows - 0.5) * aspect, up = y + tip
    for (let c = 0; c <= columns; c++, i += 8) {
      let s, x, yy, zz, n0, n1, n2
      if (c <= FOLD_BENDS) {
        const o = c * 8, far = up * lines[o]; s = up * lines[o + 1]
        x = far * lines[o + 2] - Math.min(0, s); yy = far * lines[o + 3] - tip; zz = z0 + far * lines[o + 4] - (c ? 0 : dip); n0 = lines[o + 5]; n1 = lines[o + 6]; n2 = lines[o + 7]
      } else {
        s = mix(up * ta, 1, (c - FOLD_BENDS) / (columns - FOLD_BENDS)); const p = s * sa + up * ca, w = s * ca - up * sa
        x = p * g[0] + w * t[0]; yy = p * g[1] + w * t[1] - tip; zz = z0 + p * g[2] + w * t[2]; n0 = b[0]; n1 = b[1]; n2 = b[2]
      }
      if (settle > 0) { zz = mix(zz, flat, settle); n0 *= 1 - settle; n1 *= 1 - settle }
      if (ask) {
        // (The face that looks up is its other one: it was turned over with the book.)
        ask(s - 0.5, y); x = x * still + (0.5 + Q[0]) * free; yy = yy * still + Q[1] * free; zz = zz * still + (z + Q[2]) * free
        n0 = n0 * still - Q[3] * free; n1 = n1 * still - Q[4] * free; n2 = n2 * still - Q[5] * free
      }
      const l = 1 / (Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2) || 1)
      v[i] = x; v[i + 1] = yy; v[i + 2] = zz; v[i + 3] = n0 * l; v[i + 4] = n1 * l; v[i + 5] = n2 * l; v[i + 6] = s; v[i + 7] = r / rows
    }
  }
}

// The other half of the sheet that is read, on its way behind it: rolled in under it from its edge. p: 0 it lies open
// beside that page, 1 it lies behind it. So much of it still lies flat; then it turns round (r: how round) and lies
// under itself and under the page, over whatever else is there. The foot goes a little before the head, as by a hand.
// z: how high its fold lies. The answer: how far out one sees it.
const BENT = 20 // columns round the bend; the rest is shared out by length
function fillBack(sheet, { side, aspect }, p, z, r) {
  // (So many columns lie flat, in every row alike: or the sheet would be twisted between two of them.)
  const { columns, rows, vertices: v } = sheet.grid, flat = (row) => clamp(1 - p + 0.28 * p * (1 - p) * row / rows - 0.0001, 0, 1), half = flat(rows / 2), first = clamp(Math.round((columns - BENT) * half / Math.max(1e-6, 1 - Math.min(Math.PI * r, 1 - half))), 1, columns - BENT - 1), last = columns - BENT - first
  let out = 0
  for (let row = 0, i = 0; row <= rows; row++) {
    const y = (row / rows - 0.5) * aspect, a = flat(row), round = Math.min(Math.PI * r, 1 - a), rest = 1 - a - round
    for (let c = 0; c <= columns; c++, i += 8) {
      const s = c <= first ? a * c / first : c <= first + BENT ? a + round * (c - first) / BENT : a + round + rest * (c - first - BENT) / last, turn = Math.min(Math.max(0, s - a) / r, Math.PI), under = Math.max(0, s - a - Math.PI * r)
      const x = Math.min(s, a) + r * Math.sin(turn) - under
      v[i] = side * x; v[i + 1] = y; v[i + 2] = z - r * (1 - Math.cos(turn)); v[i + 3] = side * Math.sin(turn); v[i + 4] = 0; v[i + 5] = Math.cos(turn); v[i + 6] = s; v[i + 7] = row / rows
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
function gliding({ side, base, rise }, { aspect, air, z, free, open = false }) {
  const { turn, slope: { dir: [dx, dy], from, at, high } } = air, h = aspect / 2, c = Math.cos(turn), s = Math.sin(turn), across = Math.abs(dx) > Math.abs(dy), ask = onSlope(air), long = at[STEPS * 4], off = open ? -side * 0.5 : 0, w = open ? 1 : 0.5
  // Its two ends along the slope, and its middle.
  const [a, b] = [1, -1].map((to) => { if (across) ask(off + to * w, 0); else ask(off, to * h); return [Q[0], Q[1]] }), half = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2
  return {
    place: [side * 0.5 + mix(off, x, free), y * free, Math.cos(turn * free), Math.sin(turn * free)],
    lies: [mix(base, z, free), 0, long ? (x * dx + y * dy - from) / long : 0, base + rise],
    size: [c * dx + s * dy, c * dy - s * dx, mix(w, across ? half : w, free), mix(h, across ? h : half, free)], rest: [rise * (1 - free), side, long ? 1 / long : 1, long ? high * free : 0],
  }
}
// One that is rolled back behind the page, pulled out of its roll by so much: it is turned
// about the tip of that roll by what is left, and lies aslant. What is still on the roll is
// no part of it.
function rolling({ roll, z0, pull, settle, flat, air, z, free, aspect }) {
  const turn = Math.max(roll.taken - pull, 0), cut = 0.22 * turn / roll.taken, c = Math.cos(turn), s = Math.sin(turn), u = (1 + cut) / 2, x = u * c - roll.tip * s, y = u * s + roll.tip * c - roll.tip
  const [low, slope] = sheetLies({ roll, fold: 1, z0 }), height = mix(low + slope * y, flat, settle), lean = slope * (1 - settle), on = gliding({ side: 1, base: 0, rise: 0 }, { aspect, air, z, free: 1 })
  const both = (a, b) => a.map((v, i) => mix(v, b[i], free))
  return { place: both([x, y, c, s], on.place), lies: both([height, lean, on.lies[2], height], on.lies), size: both([s, c, (1 - cut) / 2, aspect / 2], on.size), rest: on.rest }
}

/* ---------- the binding ---------- */

// How far the binding has come at `now`: q, the seconds since the sheets lie together. jog: how far they are out
// of square, sideways, lengthways and turned. (A knock goes faster and faster and stops where the edges meet; seen
// backwards it is a push that friction stops.) lay: how much they still lie on air. release: 0 bound. joint: how much of an
// edge the pages have at the spine; none once the two halves have met there.
function bindingAt({ plan, t }, now) {
  if (!plan) { const jog = span(now, [t.apart, t.apart + K.jog]), release = span(now, K.release); return { q: 0, jog: [jog, jog, jog], lay: smoothstep(t.apart, t.apart + 0.2, now), release, joint: release } }
  const q = plan.length - now, [a, b] = plan.square, knock = (from, to) => 1 - clamp((q - from) / (to - from)) ** 2, lay = 1 - smoothstep(a - 0.04, b, q)
  return { q, jog: [knock(a, b - 0.03), knock(a + 0.03, b), knock(a, b)], lay, joint: lay, release: 1 - (plan.closed ? smoothstep(stapledAt(3), DRIVEN - 0.04, q) : smoothstep(plan.crease[0], plan.crease[1] + plan.runs, q)) }
}
// Let go, a thing sets off from rest, is soon at its quickest, and takes its time to come to rest: it does not bounce.
const letsGo = (p) => { p = clamp(p); return 1 - (1 - p) ** 3 * (1 + 3 * p) }
// The halves of the book, lifted by their fore-edges and folded along the spine. up: how steeply, on the left and on the
// right; crease(y): how much of that is at the spine already, 0 bent round, 1 a fold; dips: how far the pages come up out
// of that fold by themselves, 1 as they do at rest; open: how much of its open sheets one sees under it; down: they lie
// again, as the book does. even: how much of the crease there is, all the way up.
function foldAt({ plan, aspect, side, shut }, q) {
  const { lift: [a, b], fall: [c, d], crease: [e, f], high, runs, fresh } = plan, dips = mix(fresh, 1, smoothstep(...plan.rest, q))
  const all = (crease) => [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].reduce((sum, k) => sum + crease(k * aspect / 2) / 9, 0)
  // (Closed, each staple draws the paper round it down to the others.)
  if (plan.closed) {
    const near = (y, j) => Math.exp(-(((y - STAPLES[j] * aspect / 2) / (0.17 * aspect)) ** 2)), crease = (y) => 1 - STAPLES.reduce((left, _, j) => left * (1 - smoothstep(stapledAt(j) - 0.012, stapledAt(j) + 0.03, q) * near(y, j)), 1 - smoothstep(DRIVEN - 0.08, DRIVEN, q))
    return { up: { [-1]: 0, [1]: 0 }, crease, even: all(crease), dips, open: smoothstep(plan.length - 0.08, plan.length, q), down: q >= DRIVEN }
  }
  // (Pressed, it comes over by so much more: what presses is felt at the edge at once.)
  const crease = (y) => smoothstep(e, f, q - (0.5 - y / aspect) * runs), even = all(crease), up = high * (b > a ? smoother((q - a) / (b - a)) : 0) * (d > c ? 1 - letsGo((q - c) / (d - c)) : 0) * (1 - GIVES * (1 - even))
  const lie = Math.max(d, f + runs)
  return { up: { [side]: shut ? SHUT * up : 0, [-side]: up }, crease, even, dips, open: smoothstep(lie, plan.length, q), down: q >= lie }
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
// inside the other. In its middle all of them are open. Folded back on itself (a phone) an open one is folded round the
// spine, one half under the other.
//   lead    of each sheet the leaf that is seen: it says where the sheet goes. The shut ones are drawn out to the side
//           on which they lie, the nearest first; the open ones to the other, out from under the page that is read. If
//           all are open they go one to this side and one to that.
//   level   how high a leaf lies: its halves lie as high as each other
//   keeps   the other half of the page that is read. hinge: it lies open beside that, and is folded back behind it
//           when no other sheet lies there any more
function pairUp({ things, spread, leafCount, read, side, rolled }) {
  const half = leafCount / 2, twin = (leaf) => leafCount - 1 - leaf, isOpen = (sheet) => (sheet < spread) !== (twin(sheet) < spread), shut = Math.sign(half - spread), lists = { [-1]: [], [1]: [] }, own = Math.min(read, twin(read))
  // (A half whose other half has no picture yet goes by itself.)
  const goes = (sheet, on, lead) => { const first = things.get(lead) || things.get(twin(lead)); if (!first) return; const other = things.get(twin(first.leaf)); lists[on].push(first); first.opens = Boolean(other) && !rolled && isOpen(sheet); if (other) other.lead = first }
  for (let sheet = 0; sheet < half; sheet++) if (!isOpen(sheet) && sheet !== own) goes(sheet, shut, shut > 0 || rolled ? sheet : twin(sheet))
  let on = shut ? -shut : side
  for (let sheet = half - 1; sheet >= 0; sheet--) if (isOpen(sheet) && sheet !== own) { goes(sheet, on, rolled || on > 0 ? twin(sheet) : sheet); if (!shut) on = -on }
  const other = things.get(twin(read)); if (other) Object.assign(other, { keeps: true, hinge: !rolled && isOpen(own) })
  if (!rolled) for (const thing of things.values()) thing.level = thing.side > 0 ? twin(thing.leaf) : thing.leaf
  return { before: lists[-1], after: lists[1], hinge: other?.hinge ? other : null, level: rolled ? undefined : side > 0 ? twin(read) : read }
}

// A way from the one state to the other.
//   layout, spread  the book's (bookLayout), and where it is open
//   page            the one that is read, by its number
//   there(number)   whether the picture of a page is at hand. A sheet without one is left
//                   out: it lies under others, and nobody has seen it yet. (Of those behind a folded
//                   book's page one sees the heads: they come round with the others, and stay there.)
//   fan             folded: the sheets behind that page as they lie (print-mockup.js, fanNow)
//   manner, pace    how the sheets lie on the table (MANNERS), and how many times as long it takes
//   bind, staples   how it is bound (BINDS), and whether staples through the pile hold it
//   bifolia         whether its leaves hang together two by two (pairUp)
// before, after: the sheets on either side of the page that is read, the nearest first. length: how
// long it takes before PACE; seconds: how long it really takes.
export function planLoose({ layout, spread, page, there = () => true, fan = null, manner = MANNERS[0], pace = PACE, bind = "now", staples = false, bifolia = false }) {
  if (!MANNERS.includes(manner)) manner = MANNERS[0]
  const { leafCount, aspect } = layout, side = page % 2 ? -1 : 1, read = Math.floor(page / 2), rolled = Boolean(fan?.length), cx = side / 2
  // The pile of which this leaf is the uppermost, lying as the whole one does: its pages lie in each
  // other (but a wrapper's flap by itself has its own way), and what reaches out under it stays as it is.
  const whole = Object.fromEntries(layout.scene(spread).stacks.map((stack) => [stack.side, stack]))
  const pile = (leaf, on) => {
    const stack = layout.scene(on > 0 ? leaf : leaf + 1).stacks.find((one) => one.side === on), as = whole[on]
    return stack?.lies && as?.lies ? { ...stack, stair: as.stair, ...(stack.lies.l === as.lies.l ? { lies: saddleLies({ bendLength: as.lies.l }, as.lies.angle, stack.top) } : null) } : stack
  }
  // (Of a sheet that lies open both halves are seen, or none; but the two pages one looks at are always there.)
  const paired = bifolia && Boolean(BINDS[bind]) && leafCount % 2 === 0 && !(rolled && side < 0), other = (leaf) => leafCount - 1 - leaf, face = (leaf) => there(leaf < spread && !rolled ? leaf * 2 + 1 : leaf * 2), complete = (leaf) => face(leaf) && (!paired || rolled || leaf === spread - 1 || leaf === spread || other(leaf) === read || (leaf < spread) === (other(leaf) < spread) || face(other(leaf)))
  const left = rolled ? [] : Array.from({ length: spread }, (_, i) => spread - 1 - i).filter((leaf) => (leaf !== read || side > 0) && complete(leaf))
  const right = Array.from({ length: leafCount - spread }, (_, i) => spread + i).filter((leaf) => (leaf !== read || side < 0) && complete(leaf))
  left.length = Math.min(left.length, Math.max(MOST / 2, MOST - right.length)); right.length = Math.min(right.length, MOST - left.length)
  const lists = [[left, -1], [right, 1]].map(([leaves, on]) => leaves.map((leaf, order) => ({ leaf, side: on, order, of: leaves.length, home: on / 2, pile: pile(leaf, on) })))
  // (A left page is not to be seen in a folded book: it goes round behind the one after it.)
  const wraps = rolled && side < 0, behind = (rolled ? fan : []).filter((sheet) => !(wraps && sheet.leafIndex === read)).map((sheet, deep) => ({ sheet, leaf: sheet.leafIndex, deep, home: 0.5, under: true, stays: !there(sheet.leafIndex * 2) || (paired && other(sheet.leafIndex) === read) })), fly = behind.filter((thing) => !thing.stays)
  fly.forEach((thing, order) => Object.assign(thing, { order, of: fly.length }))
  // (Behind a folded book they lie the other way round, the front cover uppermost. Where they lie on
  // each other the uppermost is the nearest, or it would hide all the others.)
  const pairs = paired ? pairUp({ things: new Map([...lists[0], ...lists[1], ...fly].map((thing) => [thing.leaf, thing])), spread, leafCount, read, side, rolled }) : null
  const before = pairs ? pairs.before : rolled ? (manner === "laid" ? [...fly].sort((a, b) => b.leaf - a.leaf) : fly) : lists[0], after = pairs ? pairs.after : lists[1]
  // From the lowest to the uppermost, as they lie in the pile and as they are drawn.
  const lowest = [...[...fly].reverse(), ...[...lists[0]].reverse(), ...[...lists[1]].reverse()]
  lowest.forEach((thing, rank) => { thing.rank = rank })
  // Those that lie on others leave first, on either side by itself.
  // (Whether it is closed the spread says, not how many sheets there are to be seen.)
  const closed = !rolled && (spread === 0 || (spread === layout.maxSpread && layout.pages.length % 2 === 0)), middle = paired && !rolled && spread * 2 === leafCount, wait = middle ? STITCHED.later : 0, later = (span) => span.map((at) => at + wait)
  const own = BINDS[bind] ? (rolled ? ROUND_SPINE : BINDS[bind]) : null, held = closed && staples
  const plan = own && { ...own, which: bind, staples: held, closed: held, middle, length: held ? DRIVEN + 0.2 : own.length + wait, lift: later(own.lift), crease: later(own.crease), fall: later(own.fall), rest: held ? [DRIVEN - 0.04, DRIVEN + 0.2] : later(own.rest) }
  const t = { apart: plan ? plan.length - plan.square[1] : rolled ? K.apart.folded : K.apart.open }, all = Math.max(1, before.length + after.length - 1); t.spread = plan ? plan.length : t.apart + K.spread.after; t.leave = t.spread + K.spread.lasts + K.beat
  for (const list of [before, after]) { const every = Math.min(K.every, K.most / Math.max(1, list.length - 1)), first = [...list].sort((a, b) => (b.level ?? b.rank) - (a.level ?? a.rank)); first.forEach((thing, i) => { thing.from = t.leave + i * every }) }
  // (later: of those that say where they go, the lowest first.)
  if (pairs) [...before, ...after].sort((a, b) => a.rank - b.rank).forEach((thing, i) => { thing.later = (all - i) / all })
  else lowest.forEach((thing) => { thing.later = (all - thing.rank) / all })
  if (pairs?.hinge) t.back = K.back.map((at) => t.leave + at)
  const length = Math.max(t.leave + 0.2, (t.back?.[1] ?? 0) + 0.04, ...[...before, ...after].map(({ from }) => from + K.flight))
  return {
    layout, spread, page, side, read, aspect, manner, pace, plan, early: (rolled && plan?.early) || 0, shut: closed, pairs, before, after, lowest, behind, t, length, seconds: length * pace, nets: new Map(), table: null, fan: rolled ? fan : null, round: wraps ? fan.find((sheet) => sheet.leafIndex === read) : null, pile: wraps ? null : pile(read, side), top: { [-1]: lists[0][0], [1]: lists[1][0] },
  }
}
// (Bent and pressed from the head to the foot, one over the other, they have to have their places at the same places, or a
// lower one looks out through the upper.)
const finely = ({ plan }, { order }) => (plan || !order ? [64, 26] : [32, 14])
const netOf = (way, leaf, ...size) => { if (!way.nets.has(leaf)) way.nets.set(leaf, newSheet(...size)); return way.nets.get(leaf) }
// Every x at which something in the reckoning is switched: the picture just before it has to be the
// picture just after it (scripts/audit-print-loose.mjs).
const bindSwitches = ({ plan }) => (plan ? [...plan.square, plan.square[1] - 0.03, plan.square[0] + 0.03, ...plan.lift, plan.crease[0], plan.crease[0] + plan.runs, plan.crease[1], plan.crease[1] + plan.runs, ...plan.fall, ...plan.rest, ...(plan.staples ? STAPLES.flatMap((_, j) => [stapledAt(j) - STAPLED.drive, stapledAt(j)]) : []), ...(plan.closed ? [DRIVEN] : []), ...(plan.middle ? [0, 1].flatMap((j) => [0, STITCHED.through, STITCHED.through + STITCHED.bent].map((at) => STITCHED.first + j * STITCHED.every + at)) : [])].map((q) => plan.length - q).filter((now) => now > 0) : [])
export const switches = (way) => [...bindSwitches(way), ...(way.t.back || []), ...(way.t.back ? [way.t.leave - 0.04, way.t.back[0] + 0.16] : []), ...K.release, ...[HEADS, ...K.pull, ...K.outline, ...K.settle, K.settle[1] + 0.15, ...K.round].map((at) => at + way.early), way.t.apart, way.t.apart + 0.2, way.t.apart + K.jog, way.t.spread - 0.2, way.t.spread, ...[0.63, 0.95, 1].map((part) => way.t.spread + part * K.spread.lasts), way.t.leave, way.t.leave + 0.06, way.length - 0.03, way.length - K.land, ...way.lowest.map(({ from }) => from)].map((s) => s / way.length)

// What there is to draw at x. room: how far it is from the middle of the page that is read
// to where nobody sees a sheet any more, { left, right, up, down }, in page widths, once one is
// back at that page; how large it is then (px, a page's width) and how large in the book (book); and
// how much room there is for the sheets on the table, { wide, tall }, in px.
//   sheets  those off their piles, in the order they are drawn, the page that is read last
//   piles   for each side what still lies there: its stack (bookLayout) as its binding has let go of
//           it, { leaf } the uppermost of it, { over } the last that lay on it; or null
//   behind  folded: the sheets behind the page, from the inside out, on their way
//   lights  all of them as the light sees them, in the order they lie one beside the other
//   ground  how high the table is, and how much higher for every page width up
//   gone    how much of the page beside the one that is read is gone (page-map.js)
// Each of them knows what lies over it, for its shadows (above).
export function looseAt(way, x, room) {
  const { layout, aspect, side, read, t, pairs, early } = way, stuff = { aspect, mech: layout.inner }, h = aspect / 2, cx = side / 2, now = x * way.length, since = now - early, { release, q, jog, lay, joint } = bindingAt(way, now), bound = 1 - release, { places } = onTable(way, room), { plan } = way
  // How far they have come apart; how far they are off each other, as they glide; and how high they
  // come up as they leave.
  const u = clamp((now - t.spread) / K.spread.lasts), high = HIGH * span(now, [t.leave - 0.05, t.leave + 0.5]), folding = Boolean(plan) && now <= t.apart, loose = now > t.apart, shows = 1 - span(now, [t.apart, t.apart + 0.45])
  const landing = span(now, [way.length - K.land, way.length]), floor = way.behind.length ? -0.0018 * (way.behind.length + 1) : 0.002, layer = (rank) => floor + LAYER * rank
  // How far the hand goes that spreads them, on either side: as far as the furthest of them.
  const most = new Map([way.before, way.after].flatMap((list) => { const far = Math.max(0, ...list.map((thing) => { const place = places.get(thing); return place.pivot ? Math.abs(place.angle) : Math.hypot(...place.to) })); return list.map((thing) => [thing, far]) }))
  const slopes = new Map(), slopeOn = (dir, from) => { const key = [...dir, from].map((v) => v.toFixed(5)).join("/"); if (!slopes.has(key)) slopes.set(key, slopeOf(dir, from, high)); return slopes.get(key) }
  const slopeFor = (thing, { dir, to, pivot }) => {
    if (high < 1e-6) return LEVEL
    const [dx, dy] = dir, across = Math.abs(dx) > Math.abs(dy)
    // Those that lie under the page that is read come out from under it before they rise; those beside
    // it, and those that lie on nothing, at once.
    const from = pivot ? Math.max(0.16, (cx - thing.home) * dx + 0.5 * Math.abs(dx) + h * Math.abs(dy) + 0.16) : way.manner === "laid" ? (to[0] * dx + to[1] * dy) - 0.25 : isBeside(way, thing) ? (across ? 0.5 : h) - 0.34 : (across ? 0.54 : h + 0.04) + (thing.level === undefined ? Math.abs(thing.home - cx) * (across ? 1 : 0) : 0)
    return slopeOn(dir, from)
  }
  // (Once off, a sheet goes on as long as anything moves: one still stands further back then, and sees
  // further.)
  const pose = new Map([...way.before, ...way.after].map((thing) => { const place = places.get(thing), v = Math.max(0, now - thing.from) / K.flight; return [thing, { v, slope: slopeFor(thing, place), ...placeAt(way, thing, place, jog, u, v, most.get(thing)) }] }))
  // The other half of a sheet goes where the first one goes, as one piece with it; that of the page that is read stays.
  if (pairs) for (const thing of way.lowest) {
    if (pose.has(thing)) continue
    if (!thing.lead) { pose.set(thing, { v: 0, slope: LEVEL, at: [0, 0], turn: 0 }); continue }
    const { v, slope, at, turn } = pose.get(thing.lead), far = thing.home - thing.lead.home, [x, y] = turned([far, 0], turn)
    pose.set(thing, { v, slope: far && slope !== LEVEL ? slopeOn(slope.dir, slope.from - far * slope.dir[0]) : slope, at: [at[0] + x - far, at[1] + y], turn })
  }
  // Two that lie on each other have their edges at the same place: the lower one's keeps inside, until
  // they part. (upper: null is the page that is read.)
  const parted = (thing, upper) => { const a = pose.get(thing), b = upper ? pose.get(upper) : { at: [0, 0], turn: 0 }; return smoothstep(0, 0.03, Math.hypot(a.at[0] - b.at[0] + thing.home - (upper ? upper.home : cx), a.at[1] - b.at[1]) + 0.6 * Math.abs(a.turn - b.turn)) }
  const lights = [], piles = { [-1]: null, [1]: null }, sheets = [], behind = [], ground = [-TABLE, 0]
  const lifted = HELD * (plan ? smoothstep(plan.length - plan.square[1], plan.length + 0.25, now) : smoothstep(t.apart, t.apart + 0.35, now)) * (1 - landing)
  // Pressed into its binding: how its halves stand; of a closed book it is the upper half of its sheets that is
  // lifted, as one opens it in its middle to staple it there.
  // (stands: as long as they do not lie again.)
  // Of sheets that hang together two by two (pairUp): how high a half glides; how much of its fold one sees as long as it
  // is loose; whether it goes on beyond the spine (then it has no edge there); how far the other half of the page that
  // is read has gone behind it.
  const glides = (level) => layer(level) + (pairs && level >= pairs.level ? lifted + held : 0), creased = pairs ? CREASED * (1 - landing) : 0, goesOn = (thing) => Boolean(thing.hinge || thing.opens || (thing.lead?.opens)), gone = t.back ? span(now, t.back, (p) => p * p * (3 - 2 * p)) : 0, held = t.back ? RAISED * smoothstep(t.leave - 0.04, t.back[0] + 0.16, now) * (1 - landing) : 0
  const fold = folding ? foldAt(way, q) : null, stands = Boolean(fold && !fold.down), middle = way.lowest.length / 2
  for (const on of [-1, 1]) {
    const list = way.lowest.filter((thing) => thing.pile && thing.side === on), top = way.top[on], under = on === side && !way.round
    if (!list.length) continue
    if (fold?.down) { const lies = pressed(top.pile, fold); piles[on] = { ...lies, side: on, leaf: top.leaf, over: under ? read : null, inset: under ? 1 : 0, light: lying(lies, aspect) }; continue }
    if (fold) {
      // (Of a closed book the lower half stays; one that is stapled is pressed together, all of it.)
      const lifts = way.shut && !plan.closed ? list.filter((thing, i) => i >= middle) : list, below = list.filter((thing) => !lifts.includes(thing)).at(-1), half = under ? way.pile : top.pile
      if (below) { const lies = pressed(below.pile, fold, Math.min(...[-1, 0, 1].map((k) => fold.crease(k * h)))); piles[on] = { ...lies, side: on, leaf: below.leaf, over: under ? read : null, inset: 1, light: lying(lies, aspect) } }
      lifts.forEach((thing) => {
        const deep = half.top - thing.pile.top, net = netOf(way, thing.leaf, ...finely(way, thing))
        const rest = fillFolded(net, { side: on, aspect }, fold, half, deep)
        sheets.push({ leaf: thing.leaf, side: on, rank: thing.rank, net, inset: deep ? 1 : 0, spine: bound, crease: creased, shows, free: goesOn(thing) ? 0 : joint, rest, under: thing.order < thing.of - 1 ? 1 : 0, top: !thing.order })
      })
      continue
    }
    // Until then it is a pile of which one sees the uppermost.
    if (!loose) { const lies = letGo(top.pile, bound); piles[on] = { ...lies, side: on, leaf: top.leaf, over: under ? read : null, inset: under ? 1 : 0, light: lying(lies, aspect) }; continue }
    for (const thing of list) {
      if (thing.keeps && !thing.hinge) continue // (it lies right under the page that is read)
      const upper = list[list.indexOf(thing) + 1] || null, lies = letGo(thing.pile, bound), net = netOf(way, thing.leaf, ...finely(way, thing)), line = lieDown(net, lies, stuff), { v, slope, at, turn } = pose.get(thing), glide = { aspect, air: { slope, at, turn }, z: thing.level === undefined ? layer(thing.rank) : thing.hinge ? mix(glides(thing.level), ALONE, landing) : glides(thing.level), free: lay, open: Boolean(thing.opens) }
      const edge = thing.hinge && gone > 0 ? fillBack(net, { side: on, aspect }, gone, glide.z, Math.max(0.0004, Math.min(ROLL, 0.45 * (glide.z - ALONE)))) : null
      if (edge === null) fillLoose(net, line, { ...glide, side: on })
      sheets.push({
        leaf: thing.leaf, side: on, rank: thing.rank, level: thing.level, net, inset: thing.lead && !thing.lead.opens ? 1 : upper || under ? 1 - parted(thing, upper) : 0, spine: bound * (1 - lay), crease: creased, shows, free: goesOn(thing) ? 0 : Math.max(lay, joint), rest: net.high, under: thing.order < thing.of - 1 ? 1 - parted(list[list.indexOf(thing) - 1] || thing, thing) : 0,
        light: gliding(lies, glide), ...(thing.hinge ? { out: edge ?? 1 } : null),
      })
    }
  }
  // The page that is read. Its type stands still and level all the way, but for the fold, which it goes along with.
  // (A left one that has come round from behind a folded book lies there as any other.)
  let page = null, round = null
  if (!way.round || loose) {
    const lies = way.round ? { side, rise: 0, base: way.round.z0, top: way.round.z0 } : fold?.down ? pressed(way.pile, fold) : letGo(way.pile, bound), net = netOf(way, read, 64, 26), line = lieDown(net, lies, stuff), z = mix(mix(net.high, layer(pairs?.level ?? way.lowest.length), lay) + lifted + held, ALONE, landing), glide = { aspect, air: { slope: LEVEL, turn: 0, at: [0, 0] }, z, free: release }, next = way.lowest.filter((thing) => thing.pile && thing.side === side).at(-1)
    const rest = stands && way.pile ? fillFolded(net, { side, aspect }, fold, way.pile, 0) : (fillLoose(net, line, { ...glide, side }), net.high)
    page = { leaf: read, side, net, read: true, level: pairs?.level, spine: bound, crease: creased, shows, free: pairs?.hinge ? release * smoothstep(0.9, 1, gone) : joint, rest, under: next ? (loose ? 1 - parted(next, null) : 1) : 0, light: gliding(lies, glide) }
    page.light.lies[3] = mix(net.high, ALONE, landing)
  }
  // Folded: the sheets behind it.
  if (way.fan) {
    // (tucked: as long as they are still round the spine they reach in under the page there, or one would see a slit.)
    const settle = span(since, K.settle), pulled = span(since, K.pull), tucked = 1 - span(since, K.release), [low, slant] = sheetLies({ ...way.fan.at(-1), fold: 1 })
    ground[0] = mix(low, -TABLE, settle); ground[1] = slant * (1 - settle)
    for (const thing of way.behind) {
      // (One that stays is gone as soon as the page hides it, and its shadow goes little by little.)
      const { sheet, leaf, deep, stays } = thing, counts = stays ? 1 - span(since, [K.settle[1], K.settle[1] + 0.15]) : 1; if (counts === 0) continue
      const { slope, at, turn } = pose.get(thing) || { slope: LEVEL, at: [0, 0], turn: 0 }, free = stays ? 0 : lay, flat = -0.0018 * (deep + 1), pull = sheet.roll.taken * pulled, net = netOf(way, `behind ${leaf}`, FOLD_COLUMNS, FOLD_ROWS), air = { slope, at, turn }
      // (Over the innermost of them lies the lowest sheet of the pile on that side.)
      const upper = way.behind.slice(0, deep).reverse().find((one) => !one.stays) || way.after.at(-1) || null, going = { roll: sheet.roll, z0: sheet.z0, pull, settle, flat, air, z: layer(thing.rank ?? 0), free }
      fillPulled(net, { ...going, hair: 0.0015 * tucked, dip: 0.01 * tucked })
      behind.push({ ...sheet, over: sheet.over + lifted, net, inset: settle * (stays || !loose ? 1 : 1 - parted(thing, upper)), back: 1 - Math.max(free, settle), spine: bound, shows, free: Math.max(free, pulled), outlined: 1 - span(since, K.outline), both: Boolean(plan), light: rolling({ ...going, aspect }) })
      behind.at(-1).light.rest[1] *= counts; behind.at(-1).at = thing
    }
    if (way.round && !loose) {
      const goes = 1 - span(since, K.round), z = way.round.z0
      round = { ...way.round, fold: goes, strip: false, from: undefined, hair: 0.0015 * tucked, outlined: 1, back: goes, spine: bound, shows, free: joint, light: { ...lying({ side: -1, base: z }, aspect), rest: [0, smoothstep(0, 0.15, goes) - 1, 1, 0] } }
    }
  }
  // One beside the other as they lie, in the order of the book: the light asks of each what it shares
  // with the two before it. (Of those behind a folded book's page the innermost comes last, next to it.)
  const add = (thing) => { if (thing) lights.push(thing) }, lit = (thing) => (thing.sheet ? behind.find((one) => one.at === thing) : sheets.find((one) => one.leaf === thing.leaf))
  behind.filter((one) => one.at.stays).forEach(add)
  // (Of a sheet of four pages the half that says where it goes speaks for both; and the page that is read for what is
  // still seen of its other half.)
  if (loose && pairs?.hinge) { const { out } = sheets.find((one) => one.leaf === pairs.hinge.leaf); page.light.place[0] = side * (1 - out) / 2; page.light.size[2] = (1 + out) / 2 }
  // (While the halves stand each is as good as its uppermost page, in pieces: from the left to the right.)
  if (stands) {
    const half = (on) => {
      const own = on === side && !way.round, top = own ? page : sheets.find((one) => one.top && one.side === on); if (!top) return [piles[on]]
      // (The table is seen beyond the foot, and that is where the shadow falls: so it is asked about the half as it is there.)
      const [pieces, foot] = [0, -0.35 * aspect].map((y) => standing(on, fold, own ? way.pile : way.top[on].pile, aspect, y)); if (fold.up[on]) top.own = lidOf(on, pieces, aspect)
      const made = pieces.map((light, i) => ({ light, foot: foot[i], side: on, read: own, get rank() { return top.rank } }))
      // (What still lies under it is cut at the same places, each part told right before the piece over it: each is asked
      // what it shares with the two before it. They lie over nothing.)
      const parts = made.length > 1 && piles[on] ? cut(piles[on], aspect).map((light, i) => [{ light, side: on, rank: -1 }, made[i]]) : [[piles[on]], ...made.map((piece) => [piece])]
      return (on < 0 ? parts.reverse() : parts).flat()
    }
    ;[...half(-1), round, ...behind.filter((one) => !one.at.stays).reverse(), ...half(1)].forEach(add)
  }
  else if (loose) { (way.fan && !pairs ? way.behind.filter((thing) => !thing.stays) : [...way.before]).reverse().forEach((thing) => add(lit(thing))); add(page); way.after.forEach((thing) => add(lit(thing))) } else { if (round) add(round); behind.filter((one) => !one.at.stays).reverse().forEach(add); add(piles[-1]); add(page); add(piles[1]) }
  // In the order they are drawn, from the lowest up; what is drawn later may lie over what is
  // drawn before. First the one side and then the other, as at rest: at the spine they meet.
  if (page) sheets.push(page)
  const order = [...[...behind].reverse(), piles[-1], ...sheets.filter((one) => one.side < 0 && !one.read), piles[1], ...sheets.filter((one) => one.side > 0 && !one.read), page].filter(Boolean), cross = way.manner === "laid" || way.manner === "fan" || Boolean(pairs)
  if (round) order.unshift(round)
  order.forEach((thing, i) => { thing.rank = i })
  // (Lying, neither half throws a shadow on the other, as at rest: it comes as the one is brought over.)
  const over = ({ light, side: on }) => ({ ...light, rest: [light.rest[0], light.rest[1] * smoothstep(0, 0.25, fold.up[on]), light.rest[2], light.rest[3]] })
  for (const thing of order) {
    const [px, py] = thing.light?.place || [thing.side / 2, 0]
    // (Those that go off to the other side are too far away to throw a shadow here.)
    // (Sheets of four pages lie across the spine: there it counts how high they are, not when they are drawn.)
    const higher = loose && pairs && thing.level !== undefined ? (other) => other.level > thing.level : (other) => other.rank > thing.rank
    if (stands && !way.fan) {
      // While one half is brought over: what lies over it on its own side, and the page that is read, which may lie higher
      // on the other; what the raised half keeps from that; and what it keeps from its own inside.
      const own = lights.filter((other) => higher(other) && (other.read || other.side === thing.side)).map((other) => other.light), raised = fold.up[-thing.side] && !fold.up[thing.side] ? lights.filter((other) => other.side === -thing.side && other !== piles[-thing.side]).map(over) : []
      thing.above = [...own, ...raised, ...(thing.own ? [thing.own] : [])]
      continue
    }
    thing.above = lights.filter((other) => higher(other) && (cross || other.read || other.side !== -thing.side) && Math.abs(other.light.place[0] - px) < (pairs ? 2 : 1.4) && Math.abs(other.light.place[1] - py) < aspect + 0.4).map((other) => other.light)
  }
  return { x, now, since, release, sheets, piles, behind: round ? [...behind, round] : behind, lights: lights.map((thing) => thing.foot || thing.light), ground, gone: pairs?.hinge && !pairs.hinge.order ? gone : span(now, [t.leave, t.leave + 0.5]) }
}

// The staples of a book that is held by them (OFF SCREEN: publication.staples), at x. frame: what
// looseAt says there. Taken apart, they are drawn out of the pile first, straight up until their
// legs are free; then they turn on their side, so that one sees what they are, and go up along the
// spine, out of the window. To bind it they come down from there, stand up, go in, and the pile is
// pressed together. (With the binding on trial they come from the side, and go there: STAPLED.) On a
// cover that is read one sees them lie; in an open book the pages on both sides hide them, until those
// part. Answers for each { at, face, air, fat }: where it is, in page widths, which way the paper faces
// that it lies on, how much it is in the air, and how much thicker its wire is drawn there.
export function staplesAt(way, x, room, frame) {
  const { aspect, spread, side, layout, fan } = way, now = x * way.length, h = aspect / 2, { apart, flight } = K.drawn, first = fan ? K.drawn.folded : K.drawn.first, page = frame.sheets.at(-1), further = Math.max(1, onTable(way, room).reach * 2 * room.px / room.tall)
  // On the cover: where that is now, and as it is bent there. (Folded, inside the roll at the spine.)
  // (Each at its own height on the page: that is pressed down by one after the other.)
  const spots = STAPLES.map((y) => {
    if (!page?.read || !(spread === 0 || spread === layout.maxSpread)) return { place: fan ? [-0.02, 0, -0.04] : [-side * 0.03, 0, 0.001], face: [0, 0, 1] }
    const { vertices: v, columns, rows } = page.net.grid, down = clamp((y + 1) / 2) * rows, r = Math.min(rows - 1, Math.floor(down)); let i = 0
    while (v[i + 14] < STAPLE_X) i += 8
    const f = (STAPLE_X - v[i + 6]) / (v[i + 14] - v[i + 6]), g = down - r, line = (columns + 1) * 8, at = (k) => mix(mix(v[r * line + i + k], v[r * line + i + 8 + k], f), mix(v[(r + 1) * line + i + k], v[(r + 1) * line + i + 8 + k], f), g)
    return { place: [at(0), 0, at(2)], face: [at(3), at(4), at(5)] }
  })
  if (way.plan) return !way.plan.staples ? [] : STAPLES.flatMap((y, j) => {
    const { place, face } = spots[j]
    // Binding: how far this one has come to its place (come), and is driven in (down).
    const q = way.plan.length - now, at = stapledAt(j), come = clamp((q - at + STAPLED.drive + STAPLED.flight) / STAPLED.flight), down = clamp((q - at + STAPLED.drive) / STAPLED.drive) ** 2, left = 1 - come
    if (come <= 0) return []
    const lean = 1.15 * smoothstep(0.12, 0.7, left), s = Math.sin(lean) * side, c = Math.cos(lean), air = 1 - down, high = STAPLED.over * (1 - down) + 0.15 * left ** 2, up = 1 - down, n = [face[0] * (1 - up), face[1] * (1 - up), mix(face[2], 1, up)]
    return [{ at: [place[0] - side * ((side > 0 ? room.left : room.right) - 0.3) * further * left ** 2, y * h, place[2] + high], face: [n[0] * c + n[2] * s, n[1], n[2] * c - n[0] * s], air, fat: clamp(1.4 / room.px - 0.0035, 0, 0.0042) * air }]
  })
  return STAPLES.flatMap((y, j) => {
    const { place, face } = spots[j]
    // (One steps back meanwhile, and sees further up.)
    const t = clamp((now - first - j * apart) / flight), up = smoothstep(0, 0.22, t), lean = 1.2 * smoothstep(0.14, 0.62, t), s = Math.sin(lean) * side, c = Math.cos(lean)
    const air = smoothstep(0, 0.12, t), n = [face[0] * (1 - up), face[1] * (1 - up), mix(face[2], 1, up)]
    return t < 1 ? [{ at: [place[0] - (fan ? 0.035 * up : 0), y * h + (room.up + h + 0.2) * further * t * t, place[2] + 0.09 * up + 0.35 * t * t], face: [n[0] * c + n[2] * s, n[1], n[2] * c - n[0] * s], air, fat: clamp(1.4 / room.px - 0.0035, 0, 0.0042) * air }] : []
  })
}

// As the light sees such a staple (staplesAt) that comes down on the cover: its shadow says how far up it still is, and
// is gone with it as it is driven in.
export const wireLight = ({ at: [x, y, z], air }) => ({ place: [x, y, 1, 0], lies: [z, 0, 0, z], size: [1, 0, WIRE * 1.25, STAPLE_LENGTH / 2], rest: [0, air, 1, 0] })

// The legs of the staples of a booklet stapled through the fold, at x, on its middle spread (legsAt).
export function stitchesAt(way, x, pageWidthMm) {
  if (!way.plan?.middle) return []
  const q = way.plan.length - x * way.length, z = Math.max(way.pile?.top || 0, way.top[-way.side]?.pile.top || 0) // (over the higher half)
  return STITCHES.flatMap((y, j) => { const at = q - STITCHED.first - j * STITCHED.every; return legsAt({ y: y * way.aspect / 2, z, up: smoothstep(0, STITCHED.through, at), flat: smoothstep(STITCHED.through, STITCHED.through + STITCHED.bent, at), pageWidthMm }) })
}

// The small picture of a page, as a card of the catalogue shows it (scripts/make-card-pages.mjs);
// null for a page that has none.
export const smallPage = (page) => (/^assets\/booklets\/[^/]+\.jpg$/.test(page?.src || "") ? { ...page, src: page.src.replace("booklets/", "booklets/card/"), hd: null, spare: true } : null)

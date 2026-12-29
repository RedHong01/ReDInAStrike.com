// Paper model for the print mockup engine. Pure math, no DOM or WebGL, so the
// renderer, the pointer controller and the node audits share one geometry.
//
// Units are page widths. World axes: x across the spread (spine at x = 0),
// y up the page, z towards the viewer. A leaf is described in its own
// material coordinates: s is the distance from the spine (0..1) and y is the
// height on the page (-aspect/2..aspect/2).
//
// The turning leaf is a developable surface: a rigid hinge at the spine, a
// cylindrical bend about a fold line whose angle follows the grip, and a
// shallow gutter curve where the paper enters the binding. Every part is a
// rotation or a bend of a flat sheet, so printed artwork is never stretched.
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const PI = Math.PI
const GUTTER = 0.11          // width of the gutter curve, page widths
const SPINE_GUARD = 0.035    // the fold may never come closer than this to the spine
const LUT = 72               // base-curve samples per pose

/* ------------------------------------------------------------------ */
/* Material                                                            */
/* ------------------------------------------------------------------ */

// Real paper mechanics reduced to the quantities the motion needs.
// Bending stiffness D = E·t³/12 (per unit width) and weight w = g·grammage
// give the elastogravity length ℓ = (D/w)^(1/3): the length of sheet that can
// hold itself up against gravity. It is the single number that separates a
// floppy newsprint page from a stiff card cover. "curl" (0..1) is a handling
// trim for grain direction and coatings that the catalogue numbers miss.
// "drape" (0..1) is a sheet that hangs like cloth (rice paper): air and its
// loosely bonded fibres take the spring out of its bend, so the curl keeps
// up with the hand and settles without bouncing back (critically damped,
// quick: a curl that lagged would leave the sheet swinging from the spine
// as a board), and the sheet floats down a little slower. 0 leaves every
// other stock as it was.
export function paperMechanics({ caliper = 120, gsm = 120, modulus = 4.5, curl = 0.5, drape = 0, pageWidthMm = 215.9, cover = false } = {}) {
  const thicknessM = caliper * 1e-6 * (cover ? 1.7 : 1)
  const areal = gsm / 1000 * (cover ? 1.7 : 1)
  const stiffness = modulus * 1e9 * thicknessM ** 3 / 12
  const weight = areal * 9.81
  const handling = 2 ** ((0.5 - clamp(curl)) * 1.6)
  const lengthM = Math.cbrt(stiffness / weight) * handling
  const bendLength = lengthM * 1000 / pageWidthMm
  const softness = 1 / (1 + (bendLength / 0.42) ** 1.6)
  const width = pageWidthMm / 1000
  // First bending mode of a cantilevered sheet, used only to tune how fast
  // the bend answers. Heavier stock answers slower at the same stiffness.
  const modal = 3.516 * Math.sqrt(stiffness / (areal * width ** 4)) / Math.sqrt(handling)
  const limp = clamp(drape)
  return {
    bendLength, bendLengthMm: lengthM * 1000, softness, stiffness, weight, areal, drape: limp,
    thickness: thicknessM * 1000 / pageWidthMm,
    omegaFlex: mix(clamp(modal * 1.7, 7, 26), 13, limp),
    zetaFlex: mix(0.4 + 0.42 * (1 - softness), 1, limp),
    omegaFollow: clamp(34 / Math.sqrt(Math.max(0.45, areal / 0.12)), 20, 40),
    omegaRelease: clamp((9.5 + 4 * (1 - softness)) * (areal / 0.12) ** 0.08, 8, 15) * (1 - 0.35 * limp),
  }
}

// How much of the grip's rotation is carried by the bend rather than the
// hinge. Soft paper peels from where it is held while the rest still lies on
// the stack; card swings from the spine as a plate with a shallow bow.
// (Holding a draping sheet in its bend for longer than this was tried: it
// then leaves the cover all at once, and its shadow hands over in a jump.)
export function restingBend(theta, mech) {
  const q = theta / PI
  return Math.min(theta, 1.55 * mech.softness * theta * (1 - q * q))
}

// Fold-line angle. The fold runs across the sheet perpendicular to where the
// paper is pulled (the flat-fold bisector), and a corner grip adds a diagonal
// because the unsupported side sags under its own weight. Both relax as the
// leaf lands.
export function foldTilt(grip, aspect, mech, theta, drag = null) {
  const q = clamp(theta / PI)
  const corner = clamp(grip[1] / (aspect / 2), -1, 1)
  const sag = 0.46 * corner * Math.abs(corner) ** 0.25 * (0.3 + 0.7 * mech.softness) * (1 + 0.7 * (mech.drape || 0)) * (1 - q) ** 0.7
  let pull = 0
  if (drag) {
    const dx = grip[0] - drag[0], dy = grip[1] - drag[1]
    const reach = Math.hypot(dx, dy)
    if (reach > 1e-4) pull = Math.atan2(dy, Math.max(dx, 0.04)) * smoothstep(0.03, 0.22, reach) * 0.8 * (1 - q)
  }
  // Near the spine there is no room for a diagonal; the leaf just swings.
  return clamp(sag + pull, -0.74, 0.74) * smoothstep(0.1, 0.55, grip[0])
}

/* ------------------------------------------------------------------ */
/* Leaf geometry                                                       */
/* ------------------------------------------------------------------ */

// A pose fixes every term that does not depend on the sample point.
// side: +1 for a leaf that starts on the right, -1 for one starting left.
// rise/base: gutter rise and spine height at the start (0) and landing (1).
export function leafPose({ theta = 0, bend = 0, tilt = 0, grip = [1, 0], aspect, mech, side = 1, rise0 = 0.006, rise1 = 0.006, base0 = 0.003, base1 = 0.003 }) {
  const cphi = Math.cos(tilt), sphi = Math.sin(tilt)
  // The fold may not enter the gutter band: the binding is stiff there, and
  // bending on top of the gutter curve would stretch the print.
  const guard = GUTTER * cphi + Math.abs(sphi) * aspect / 2 + SPINE_GUARD * 0.3
  const gripN = grip[0] * cphi + grip[1] * sphi
  // A sheet that drapes (rice paper) does not rise from the spine as a board
  // when the hand pulls it over: it rolls over in a loose loop where it is
  // held, so its bend takes a longer stretch of the sheet.
  const want = clamp(0.62 * mech.bendLength + 0.07 + 0.5 * (mech.drape || 0), 0.14, 1.1)
  const available = Math.max(0, gripN - guard)
  const arc = Math.min(want, available)
  // A grip close to the spine has no lever to bend the sheet with, so the
  // same pull becomes rotation about the hinge instead of curl.
  const lever = want > 0 ? Math.min(Math.sqrt(clamp(available / want)), 0.15 + 0.85 * smoothstep(0.12, 0.8, gripN)) : 0
  let beta = bend * lever
  const alpha = clamp(theta - beta, 0, PI)
  beta = clamp(beta, -alpha, PI - alpha)
  const k = arc > 1e-5 ? beta / arc : 0
  // A hand inside the protected band bends nothing: the leaf hinges and
  // only the overhang beyond the band sags.
  const fold = Math.max(gripN - arc, guard)
  // Paper beyond the hand is unsupported and sags towards the table, most
  // when it points sideways, not at all when it hangs straight up. Corner
  // grips have no overhang; a grip inside the page has plenty.
  const reach = Math.max(...[[0, -1], [0, 1], [1, -1], [1, 1]].map(([s, v]) => s * cphi + v * aspect / 2 * sphi)) - fold
  const overhang = Math.max(0, reach - arc)
  let k2 = -1.6 * mech.softness * smoothstep(0.02, 0.25, overhang) * Math.cos(alpha + beta)
  if (overhang > 1e-4) {
    const end = beta + k2 * overhang
    if (end < -alpha) k2 = (-alpha - beta) / overhang
    if (end > PI - alpha) k2 = (PI - alpha - beta) / overhang
  }
  const open = alpha / PI
  const rise = mix(rise0, rise1, open)
  const gamma = 3 * rise / GUTTER
  const spineZ = mix(base0, base1, open)
  const gutterSign = Math.cos(alpha)
  // Integrate the hinge-plus-gutter centreline once per pose.
  const step = 1.5 / LUT
  const bx = new Float64Array(LUT + 1), bz = new Float64Array(LUT + 1), bp = new Float64Array(LUT + 1)
  const angle = (x) => { const g = x < GUTTER ? gamma * (1 - x / GUTTER) ** 2 : 0; return alpha + g * gutterSign }
  bz[0] = spineZ; bp[0] = angle(0)
  for (let i = 1; i <= LUT; i++) {
    const a0 = bp[i - 1], a1 = angle(i * step), am = angle((i - 0.5) * step)
    bx[i] = bx[i - 1] + step * (Math.cos(a0) + 4 * Math.cos(am) + Math.cos(a1)) / 6
    bz[i] = bz[i - 1] + step * (Math.sin(a0) + 4 * Math.sin(am) + Math.sin(a1)) / 6
    bp[i] = a1
  }
  return { theta, alpha, beta, k, k2, arc, fold, cphi, sphi, side, aspect, grip, tilt, step, bx, bz, bp, lever, overhang }
}

// Writes the world position (and unit normal of the face that started up)
// for material point (s, y) of the leaf.
export function leafPoint(pose, s, y, out, normal) {
  const { cphi, sphi, fold, arc, k, k2 } = pose
  const along = s * cphi + y * sphi, across = -s * sphi + y * cphi
  const d = along - fold
  let a = along, lift = 0, turn = 0
  if (d > 0) {
    // Bend from the fold to the hand, then the sag of any overhang.
    const inArc = Math.min(d, arc)
    let ax = inArc, az = 0
    if (Math.abs(k) > 1e-7) { turn = k * inArc; ax = Math.sin(turn) / k; az = (1 - Math.cos(turn)) / k }
    const rest = d - inArc
    if (rest > 0) {
      if (Math.abs(k2) > 1e-7) { const end = turn + k2 * rest; ax += (Math.sin(end) - Math.sin(turn)) / k2; az += (Math.cos(turn) - Math.cos(end)) / k2; turn = end }
      else { ax += rest * Math.cos(turn); az += rest * Math.sin(turn) }
    }
    a = fold + ax; lift = az
  }
  const x = a * cphi - across * sphi, yy = a * sphi + across * cphi
  // Base centreline at x (linear interpolation; extrapolated along the last
  // tangent). A curl that rolls back over the gutter (a point beyond a fold
  // that lies on the flat part, carried back to x < GUTTER) hangs from the
  // fold: it stays on the flat part's plane rather than being wrapped round
  // the gutter's curve, which would stretch it. Nothing else changes.
  const hang = d > 0 && x < GUTTER && fold * cphi - across * sphi >= GUTTER
  const f = x / pose.step
  let px, pz, psi
  if (hang || f >= LUT) { psi = pose.bp[LUT]; const r = x - LUT * pose.step; px = pose.bx[LUT] + r * Math.cos(psi); pz = pose.bz[LUT] + r * Math.sin(psi) }
  else if (f <= 0) { psi = pose.bp[0]; px = x * Math.cos(psi); pz = pose.bz[0] + x * Math.sin(psi) }
  else { const i = Math.floor(f), t = f - i; px = mix(pose.bx[i], pose.bx[i + 1], t); pz = mix(pose.bz[i], pose.bz[i + 1], t); psi = mix(pose.bp[i], pose.bp[i + 1], t) }
  const c = Math.cos(psi), sn = Math.sin(psi)
  out[0] = pose.side * (px - lift * sn); out[1] = yy; out[2] = pz + lift * c
  if (normal) {
    const st = Math.sin(turn), ct = Math.cos(turn)
    const lx = -st * cphi, ly = -st * sphi, lz = ct
    normal[0] = pose.side * (lx * c - lz * sn); normal[1] = ly; normal[2] = lx * sn + lz * c
  }
  return out
}

// The top of a resting stack is the same leaf with no turn applied.
export function stackPose({ side, aspect, mech, rise, base }) {
  return leafPose({ theta: 0, bend: 0, tilt: 0, grip: [1, 0], aspect, mech, side, rise0: rise, rise1: rise, base0: base, base1: base })
}

/* ------------------------------------------------------------------ */
/* Publication layout                                                  */
/* ------------------------------------------------------------------ */

// A wrapper (publication.wrapper: a loose sheet of another stock folded round
// the booklet and printed outside only, Enlargements' rice paper cover) is a
// leaf of its own at each end: its printed outside, its blank inside, the
// booklet, then the back flap's blank inside and printed outside. Its faces
// carry the stock (page.paper), which bookLayout and the renderer read.
export function wrapperFaces(pages, wrapper, paper) {
  if (!wrapper || !paper) return pages
  const inside = { paper, wrapper: true, blank: true, alt: wrapper.insideAlt || "Inside of the wrapper, unprinted" }
  return [{ ...wrapper.front, paper, wrapper: true }, inside, ...pages, { ...inside }, { ...wrapper.back, paper, wrapper: true }]
}

// Leaves, not images: leaf k carries page 2k on its recto and 2k+1 on its
// verso. Spread n shows page 2n-1 on the left and 2n on the right.
// options.fold: the booklet folded back on itself, one page facing the
// viewer (a phone, as Paper Mono does it): the right-hand page lies flat and
// the left-hand pages are folded round the spine behind it (stacks carry a
// fold, see foldPoint), the binding is flat, and the camera stays on that
// page. A turn lands its leaf beside the page, then wraps it round behind
// (scene.wrap); a turn back first brings the leaf round (scene.unwrap). Only a
// book closed on its back cover lies open, on the left: the turn onto it
// unfolds the pages behind as it goes, the turn from it folds them back.
export function bookLayout(publication, settings, stock, options = {}) {
  const pages = publication.pages, aspect = publication.aspect
  const leafCount = Math.ceil(pages.length / 2), maxSpread = Math.floor(pages.length / 2)
  const fold = Boolean(options.fold) && leafCount > 1
  const pageWidthMm = publication.pageWidthMm || 215.9
  // A French-folded leaf (publication.plies 2) is one sheet folded at the
  // fore-edge and printed outside only: twice as thick and as heavy. Its
  // plies are locked together only at the fold and the binding, so it bends
  // between two loose sheets (twice one ply's stiffness) and one bonded
  // sheet twice as thick (eight times): taken as plies² (the modulus over plies).
  const plies = Math.max(1, Math.round(publication.plies || 1))
  const common = { caliper: settings.caliper * plies, gsm: settings.gsm * plies, modulus: (stock.modulus ?? 4.5) / plies, curl: settings.curl, drape: stock.drape ?? 0, pageWidthMm }
  const inner = paperMechanics(common), cover = paperMechanics({ ...common, cover: true })
  // A leaf may be of another stock than the book (page.paper on its faces:
  // Enlargements' rice paper wrapper, folded round the booklet). It bends and
  // stacks as that stock, and a book with such a leaf has no heavier cover:
  // the covers it wraps are of the text paper.
  const paperOf = (leaf) => pages[leaf * 2]?.paper || pages[leaf * 2 + 1]?.paper || null
  const wrapped = pages.some((page) => page?.paper)
  const own = new Map()
  const ownMechanics = (paper) => {
    if (!own.has(paper)) own.set(paper, paperMechanics({ caliper: paper.caliper, gsm: paper.gsm, modulus: paper.modulus ?? 4.5, curl: paper.curl ?? 0.5, drape: paper.drape ?? 0, pageWidthMm }))
    return own.get(paper)
  }
  const isCover = (leaf) => !wrapped && leafCount > 1 && (leaf === 0 || leaf === leafCount - 1)
  const mechanicsFor = (leafIndex) => { const paper = paperOf(leafIndex); return paper ? ownMechanics(paper) : isCover(leafIndex) ? cover : inner }
  // Rendered stack thickness is exaggerated so a 20-page magazine still reads
  // as an object with depth at screen resolution.
  const leafDepth = (leaf) => Math.max(0.0007, mechanicsFor(leaf).thickness * 1.5)
  const depth = (from, to) => { let h = 0; for (let leaf = from; leaf < to; leaf++) h += leafDepth(leaf); return h }
  const top = (from, to) => 0.0015 + depth(from, to)
  // Pages dip into the binding: a few millimetres over the first tenth of
  // the page, deeper as the stack on that side grows.
  const profile = (h) => (fold ? { rise: 0, base: h } : { rise: 0.011 + h * 0.6, base: h * 0.35 })
  // Height of the flat part of a page lying on a stack of that profile (beyond
  // the gutter curve). A turning leaf is "lifted" by how far it is above it.
  const surface = (h) => { const { rise, base } = profile(h); return leafPoint(leafPose({ aspect, mech: inner, rise0: rise, rise1: rise, base0: base, base1: base }), 0.6, 0, [0, 0, 0])[2] }
  // The camera centres a closed book on its cover and an open one on the
  // spine. A wrapper leaf lifts off its cover without moving the book: the
  // camera stays on the cover under it, so the sheet is seen leaving the
  // page it lay on, and re-centres only when that cover turns.
  const wrapFront = wrapped && paperOf(0) ? 1 : 0, wrapBack = wrapped && leafCount > 1 && paperOf(leafCount - 1) ? 1 : 0
  const closedBack = (spread) => spread === maxSpread && pages.length % 2 === 0
  const centerFor = fold
    ? (spread) => (closedBack(spread) ? -0.5 : 0.5)
    : (spread) => (spread <= wrapFront && leafCount > 0 ? 0.5 : spread >= maxSpread - wrapBack && pages.length % 2 === 0 ? -0.5 : 0)
  const stack = (side, page, from, to) => {
    if (!pages[page] || to <= from) return null
    const h = top(from, to)
    return { side, page: pages[page], pageIndex: page, leaves: to - from, top: h, ...profile(h) }
  }
  // Folded, the left-hand stack curls round the spine from the right-hand
  // page's height (foldTop) behind it, its curl the radius of the pages in it
  // (foldRadius); see foldPoint. It lies open only on a closed back cover: a
  // turn onto that unfolds it as it goes (fold 1 to foldTo 0) and a turn from
  // it folds it (stackFoldAt).
  const folded = (spread) => fold && !closedBack(spread)
  const leftStack = (spread, from, to, foldTop) => {
    const s = stack(-1, spread * 2 - 1, 0, spread)
    if (!s || !fold) return s
    return { ...s, fold: from, foldTo: to, foldTop, radius: foldRadius(depth(0, spread)) }
  }
  // turn: { direction, to }. to: the spread it lands on, the next one unless
  // said otherwise. Several leaves turned together (a book opened in the
  // middle, or closed) go over as one: the page that was up on this side is
  // its face, the page that comes up on the other side its back.
  function scene(spread, turn = null) {
    if (!turn) {
      const f = folded(spread) ? 1 : 0
      return { center: centerFor(spread), stacks: [leftStack(spread, f, f, top(spread, leafCount)), stack(1, spread * 2, spread, leafCount)].filter(Boolean), leaf: null }
    }
    const direction = turn.direction
    const next = turn.to ?? spread + direction
    const foldOf = (spread) => (folded(spread) ? 1 : 0)
    let stacks, leaf, folding = {}
    if (direction > 0) {
      const index = spread
      // Folded, the leaf lands level with the page it leaves, beside it, and
      // then wraps round behind it (wrap).
      const start = top(index, leafCount), end = folded(next) ? top(next, leafCount) : top(0, next)
      stacks = [leftStack(spread, foldOf(spread), foldOf(next), top(next, leafCount)), stack(1, next * 2, next, leafCount)]
      leaf = { side: 1, leafIndex: index, up: pages[index * 2], down: pages[next * 2 - 1], upIndex: index * 2, downIndex: next * 2 - 1, cover: isCover(index),
        rise0: profile(start).rise, base0: profile(start).base, rise1: profile(end).rise, base1: profile(end).base, startTop: start, endTop: end, startZ: surface(start), endZ: surface(end) }
      if (folded(next)) folding = { wrap: true, foldRadius: foldRadius(depth(0, next)), foldTop: end }
    } else {
      const index = next
      // Folded, the leaf first comes round from behind (unwrap) to lie beside
      // the page, level with it, then turns back onto it.
      const start = folded(spread) ? top(spread, leafCount) : top(0, spread), end = top(index, leafCount)
      stacks = [leftStack(next, foldOf(spread), foldOf(next), folded(spread) ? start : end), stack(1, spread * 2, spread, leafCount)]
      leaf = { side: -1, leafIndex: index, up: pages[spread * 2 - 1], down: pages[index * 2], upIndex: spread * 2 - 1, downIndex: index * 2, cover: isCover(index),
        rise0: profile(start).rise, base0: profile(start).base, rise1: profile(end).rise, base1: profile(end).base, startTop: start, endTop: end, startZ: surface(start), endZ: surface(end) }
      if (folded(spread)) folding = { unwrap: true, foldRadius: foldRadius(depth(0, spread)), foldTop: start }
    }
    // A wrapper leaf's turn moves the book (where the stage needs it to, see
    // the mockup's centerOf) only while the sheet is clear of its cover: late
    // in a turn that lifts it off the cover, early in one that lays it down.
    const coverSide = leaf.leafIndex === 0 ? 1 : -1
    const span = wrapped && paperOf(leaf.leafIndex) ? { centerSpan: leaf.side === coverSide ? [0.55, 0.95] : [0.05, 0.45] } : {}
    return { center: centerFor(spread), centerTo: centerFor(next), stacks: stacks.filter(Boolean), leaf, ...span, ...folding }
  }
  return { aspect, pages, leafCount, maxSpread, centerFor, scene, mechanicsFor, inner, cover, isCover, fold }
}

/* ------------------------------------------------------------------ */
/* Folded book                                                         */
/* ------------------------------------------------------------------ */

// A sheet folded back round the spine (a folded book, bookLayout's fold):
// from the spine, at height z0, it runs out to the left and curls down round
// a cylinder of radius r through fold·π, then runs on straight. At fold 0 it
// lies flat on the left; at fold 1 it lies face down under the right-hand
// page, 2r below, and the curl stands out r to the left of the spine. s is the
// distance from the spine, y the height on the page. The normal is that of
// the face that is up while the sheet lies flat on the left.
export function foldPoint(fold, radius, z0, s, y, out, normal) {
  const a = clamp(fold) * PI, r = Math.max(1e-4, radius), arc = a * r
  let x, z, psi
  if (s <= arc) { const t = s / r; x = -r * Math.sin(t); z = z0 - r * (1 - Math.cos(t)); psi = t }
  else { const rest = s - arc; x = -r * Math.sin(a) - rest * Math.cos(a); z = z0 - r * (1 - Math.cos(a)) - rest * Math.sin(a); psi = a }
  out[0] = x; out[1] = y; out[2] = z
  if (normal) { normal[0] = -Math.sin(psi); normal[1] = 0; normal[2] = Math.cos(psi) }
  return out
}
// The curl of the pages folded behind: a loose fold, about 15 mm across on a
// letter page, growing with the pages in it (so a leaf wrapped round the
// others lies outside them).
const FOLD_R0 = 0.075
export const foldRadius = (depth) => FOLD_R0 + depth
// How far a folded sheet reaches to the left of the spine (page widths).
export function foldReach(fold, radius) {
  const a = clamp(fold) * PI
  return a <= PI / 2 ? radius * Math.sin(a) + Math.max(0, 1 - a * radius) * Math.cos(a) : radius
}
// A stack's fold at this point of a turn (stack.fold to stack.foldTo): pages
// unfold early in a turn onto them, while the leaf rises; they fold back late
// in a turn from them, once the leaf has left them.
export function stackFoldAt(stack, theta) {
  const from = stack.fold ?? 0, to = stack.foldTo ?? from
  if (from === to) return from
  const u = clamp(theta / PI)
  return from > to ? 1 - smoothstep(0.05, 0.55, u) : smoothstep(0.45, 0.95, u)
}
// The pose fillFold takes for a stack at fold f: a stack lies at its own
// height open and curls from the right-hand page's height folded.
export const stackFoldPose = (stack, f, aspect) => ({ fold: f, radius: stack.radius, z0: mix(stack.top, stack.foldTop ?? stack.top, f), aspect })
// flip: write the normal of the other face (a leaf whose recto faces down
// while it lies on the left, so that its faces cull as on a turning leaf).
export function fillFold(grid, pose, flip = false) {
  const { columns, rows, vertices } = grid
  const p = [0, 0, 0], n = [0, 0, 0], k = flip ? -1 : 1
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    const s = columnAt(c, columns), v = r / rows, i = (r * (columns + 1) + c) * 8
    foldPoint(pose.fold, pose.radius, pose.z0, s, (v - 0.5) * pose.aspect, p, n)
    vertices[i] = p[0]; vertices[i + 1] = p[1]; vertices[i + 2] = p[2]
    vertices[i + 3] = n[0] * k; vertices[i + 4] = n[1] * k; vertices[i + 5] = n[2] * k
    vertices[i + 6] = s; vertices[i + 7] = v
  }
  return grid
}

/* ------------------------------------------------------------------ */
/* Hand-over between a turning leaf and the resting book               */
/* ------------------------------------------------------------------ */

// A leaf lying on its stack is part of the book: the book's static shadow
// covers it. Only where it is lifted does it cast a shadow of its own. Both
// sides of that hand-over use this weight, so neither shadow can switch on or
// off in one frame when a turn starts or ends.
export const LIFT_START = 0.002, LIFT_FULL = 0.03
export const liftWeight = (lift) => smoothstep(LIFT_START, LIFT_FULL, lift)
// Height of the surface the leaf would lie on at this point of the turn.
export const leafRest = (leaf, theta) => mix(leaf.startZ, leaf.endZ, clamp(theta / PI))
// The share of a turning leaf that still lies flat on the side it is leaving
// (from) and that already lies flat on the side it lands on (to): exactly 1
// and 0 at the start of a turn, 0 and 1 when it has landed.
const LANDING_SAMPLES = [[0.3, 0.08], [0.3, 0.92], [0.55, 0.5], [0.8, 0.08], [0.8, 0.92], [1, 0], [1, 0.5], [1, 1]]
export function leafLanding(pose, leaf) {
  const p = [0, 0, 0]
  let from = 0, to = 0
  for (const [s, v] of LANDING_SAMPLES) {
    leafPoint(pose, s, (v - 0.5) * pose.aspect, p)
    if (leaf.side * p[0] > 0) from += 1 - liftWeight(p[2] - leaf.startZ)
    else to += 1 - liftWeight(p[2] - leaf.endZ)
  }
  return { from: from / LANDING_SAMPLES.length, to: to / LANDING_SAMPLES.length }
}

// A book has to move over when its cover opens or closes: a closed one lies in
// the middle by its cover, an open one by its spine. This is where it is bound
// for at this point of a turn; glide() is how it gets there.
// bound: 0, a page in the hand: as far over as that page is turned. 1, a page
// on its way over (a click, or let go past the spine): all the way, from the
// start, so that the book has the whole turn to move in; a wrapper's sheet has
// to be clear of its cover first (centerSpan). -1, a page falling back.
export function turnCenter(scene, theta, bound = 0) {
  if (scene.centerTo === undefined || scene.centerTo === scene.center) return scene.center
  if (bound < 0) return scene.center
  const q = theta / PI
  if (bound > 0) return q >= (scene.centerSpan?.[0] ?? 0) ? scene.centerTo : scene.center
  const [from, to] = scene.centerSpan || [0.12, 0.88]
  return mix(scene.center, scene.centerTo, smoothstep(from, to, q))
}

// How the book moves over (Red, 2026-12-28: it answered the turning page 「太
// immediate 了」). Its place used to be a function of the leaf's angle, so half a
// page width went by in a third of a second, and every twitch of the hand moved
// the whole book. It has a motion of its own now, the one a hand makes to move a
// thing across a table: from rest to rest with the least jerk, a fifth-order
// curve. While its goal still moves (a page in the hand) it follows, always
// `seconds` away from it; once the goal stands, it is there `seconds` later,
// and lies still. Sent back half way, it slows down and turns round.
// g: { x, v, a, goal, left }, from glideAt(x). True as long as it moves.
export const glideAt = (x) => ({ x, v: 0, a: 0, goal: x, left: 0 })
export function glide(g, goal, dt, seconds) {
  if (Math.abs(goal - g.goal) > 1e-5) { g.goal = goal; g.left = seconds }
  if (!(g.left > 0)) return false
  if (g.left <= dt) { Object.assign(g, glideAt(g.goal)); return false }
  const T = g.left, d = g.goal - g.x, { v, a } = g
  const c3 = (20 * d - 12 * v * T - 3 * a * T * T) / (2 * T ** 3)
  const c4 = (-30 * d + 16 * v * T + 3 * a * T * T) / (2 * T ** 4)
  const c5 = (12 * d - 6 * v * T - a * T * T) / (2 * T ** 5)
  g.x += dt * (v + dt * (a / 2 + dt * (c3 + dt * (c4 + dt * c5))))
  g.v += dt * (a + dt * (3 * c3 + dt * (4 * c4 + dt * 5 * c5)))
  g.a += dt * (6 * c3 + dt * (12 * c4 + dt * 20 * c5))
  g.left -= dt
  return true
}

/* ------------------------------------------------------------------ */
/* Grip pinning                                                        */
/* ------------------------------------------------------------------ */

// Fills a pose description for a held leaf at angle theta.
export function heldPose(leaf, layout, grip, tilt, theta, extraBend = 0) {
  const mech = layout.mechanicsFor(leaf.leafIndex)
  return leafPose({ theta, bend: restingBend(theta, mech) + extraBend, tilt, grip, aspect: layout.aspect, mech, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1 })
}

// Inverse of the grip path: which leaf angle puts the held point under the
// pointer? The pointer is read on the table plane, in the book's own place
// (pointerX, page widths from the spine), so the page stays in hand while the
// book moves over under it.
// The lookup is made monotonic so a pointer can never select a jump.
export function solveGrip(leaf, layout, grip, tilt, pointerX, samples = 48) {
  const out = [0, 0, 0]
  const target = leaf.side * pointerX
  let previous = Infinity
  for (let i = 0; i <= samples; i++) {
    const theta = PI * i / samples
    leafPoint(heldPose(leaf, layout, grip, tilt, theta), grip[0], grip[1], out)
    const value = Math.min(previous, leaf.side * out[0])
    if (i === 0 && target >= value) return 0
    if (value <= target) {
      const t = previous - value > 1e-9 ? (previous - target) / (previous - value) : 1
      return PI * (i - 1 + clamp(t)) / samples
    }
    previous = value
  }
  return PI
}

/* ------------------------------------------------------------------ */
/* Motion                                                              */
/* ------------------------------------------------------------------ */

// Damped spring step, sub-stepped so the result does not depend on the
// display's refresh rate.
export function springStep(x, v, goal, omega, zeta, dt) {
  const steps = Math.max(1, Math.ceil(dt * 240))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    v += (-omega * omega * (x - goal) - 2 * zeta * omega * v) * h
    x += v * h
  }
  return [x, v]
}

// One step of a turning leaf t ({ theta, bend, tilt } and their speeds, grip):
// its angle goes to `goal` on a spring of `omega`; its bend and its fold line
// follow the way paper does. held: a hand has it (drag: where that hand is);
// free, it finishes at t.target. still: it has come to the hand and rests
// there. settled: what is left of its motion is less than one frame of it, so
// the resting book can take it over without a step.
export function stepLeaf(t, { goal, omega, held, drag = null }, mech, aspect, dt) {
  ;[t.theta, t.thetaVel] = springStep(t.theta, t.thetaVel, goal, omega, 1, dt)
  if (t.theta <= 0) { t.theta = 0; if (t.thetaVel < 0) t.thetaVel = 0 }
  if (t.theta >= PI) { t.theta = PI; if (t.thetaVel > 0) t.thetaVel = 0 }
  // Bend: held paper leads with the hand (more curl the faster it is
  // pulled); free paper trails its own motion through the air, then
  // relaxes flat as it lands. Stiffness and weight set the response; a
  // sheet that drapes (rice paper) is caught by the air three times as much.
  const base = restingBend(t.theta, mech)
  const air = 1 + 2 * (mech.drape || 0)
  let bendGoal = held ? base + 0.03 * (1 + mech.softness) * (1 + 0.5 * (air - 1)) * t.thetaVel : base * 0.45 - 0.035 * (0.5 + mech.softness) * air * t.thetaVel
  if (!held) bendGoal *= smoothstep(0, 0.22, Math.abs(t.theta - t.target))
  ;[t.bend, t.bendVel] = springStep(t.bend, t.bendVel, clamp(bendGoal, -0.9, 1.7), mech.omegaFlex, mech.zetaFlex, dt)
  const tiltGoal = held ? foldTilt(t.grip, aspect, mech, t.theta, drag) : foldTilt(t.grip, aspect, mech, t.theta, null) * 0.5
  ;[t.tilt, t.tiltVel] = springStep(t.tilt, t.tiltVel, tiltGoal, 14, 1, dt)
  return {
    still: Math.abs(t.thetaVel) < 0.02 && Math.abs(t.bendVel) < 0.02 && Math.abs(t.tiltVel) < 0.02 && Math.abs(t.theta - goal) < 0.0015,
    settled: Math.abs(t.theta - goal) < 2e-4 && Math.abs(t.bend) < 1.5e-4 && Math.abs(t.thetaVel) < 0.01 && Math.abs(t.bendVel) < 0.01 && Math.abs(t.tiltVel) < 0.02,
  }
}
// A click, or a book that turns its own pages: a hand lifts the page this far
// in this time and lets go. Where its hand is, `clock` seconds in.
export const LIFT_SECONDS = 0.36
export const liftGoal = (clock) => PI * 0.62 * smoothstep(0, LIFT_SECONDS, clock)

/* ------------------------------------------------------------------ */
/* Light                                                               */
/* ------------------------------------------------------------------ */

// The studio's key light from its two settings (azimuth -1..1, elevation in
// degrees), normalised so that a flat page at rest shows the artwork's own
// values. tint: the paper's, as sRGB.
export function studioLight({ light, lightElevation }, tint) {
  const elevation = lightElevation * PI / 180, azimuth = light * 1.35
  const direction = [Math.sin(azimuth) * Math.cos(elevation), Math.cos(azimuth) * Math.cos(elevation), Math.sin(elevation)]
  const linear = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
  return { direction, ambient: 0.45, key: 0.55 / direction[2], specular: 2.5, tint: tint.map(linear) }
}

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

const mat = {
  perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far)
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]
  },
  lookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2]
    let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx
    l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]), -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1]
  },
  multiply(a, b) {
    const o = new Array(16)
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
    return o
  },
  invert(m) {
    const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11
    const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30
    const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32
    const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06)
    return [
      (a11 * b11 - a12 * b10 + a13 * b09) * det, (a02 * b10 - a01 * b11 - a03 * b09) * det, (a31 * b05 - a32 * b04 + a33 * b03) * det, (a22 * b04 - a21 * b05 - a23 * b03) * det,
      (a12 * b08 - a10 * b11 - a13 * b07) * det, (a00 * b11 - a02 * b08 + a03 * b07) * det, (a32 * b02 - a30 * b05 - a33 * b01) * det, (a20 * b05 - a22 * b02 + a23 * b01) * det,
      (a10 * b10 - a11 * b08 + a13 * b06) * det, (a01 * b08 - a00 * b10 - a03 * b06) * det, (a30 * b04 - a31 * b02 + a33 * b00) * det, (a21 * b02 - a20 * b04 - a23 * b00) * det,
      (a11 * b07 - a10 * b09 - a12 * b06) * det, (a00 * b09 - a01 * b07 + a02 * b06) * det, (a31 * b01 - a30 * b03 - a32 * b00) * det, (a20 * b03 - a21 * b01 + a22 * b00) * det,
    ]
  },
}

// A long-lens perspective camera above the book, after Paper Mono: at rest the
// spread reads as a flat, undistorted print; a lifted page grows towards the
// viewer. "tilt" orbits the camera down for a product-shot angle.
// The book is framed to the stage. The canvas may extend beyond the stage by a
// different amount on each side (overscan, as fractions of the stage width and
// height), so a lifted page and its whole shadow are never clipped by the
// frame: the canvas projection is the stage frustum widened off-centre, which
// keeps every stage pixel exactly where it was.
// zoom ({ s, x, y }) magnifies the stage view by s about the stage centre,
// then shifts it by (x, y) in stage device coordinates: a loupe over the
// photograph, not a camera move, so light, sheen and shadows stay put. Rays,
// hits and projections all go through stageViewProjection, so they follow.
// reach: half the height the stage shows on the table, in page widths, for a
// book that has to lie on an exact place (a catalogue card); else it is framed.
export function bookCamera({ stageWidth, stageHeight, aspect, center = 0, tilt = 0, fov = 32, overscan = null, overscanX = 0, overscanY = 0, single = false, fold = false, zoom = null, reach = 0 }) {
  const o = overscan || { left: overscanX, right: overscanX, top: overscanY, bottom: overscanY }
  const ratio = stageWidth / Math.max(1, stageHeight)
  // Folded (bookLayout's fold), one page and the curl beside it.
  const halfBookW = single ? 0.68 : fold ? 0.6 : 1.12
  const halfBookH = aspect / 2 * 1.1 + 0.02
  const halfH = reach || Math.max(halfBookH, halfBookW / ratio)
  const fovy = fov * PI / 180
  const distance = halfH / Math.tan(fovy / 2)
  const angle = tilt * PI / 180
  const target = [single ? 0.5 : center, 0, 0]
  const eye = [target[0], -distance * Math.sin(angle), distance * Math.cos(angle)]
  const projection = mat.perspective(fovy, ratio, distance * 0.25, distance * 4)
  const view = mat.lookAt(eye, target, [0, 1, 0])
  let stageViewProjection = mat.multiply(projection, view)
  if (zoom && (zoom.s !== 1 || zoom.x || zoom.y)) stageViewProjection = mat.multiply([zoom.s, 0, 0, 0, 0, zoom.s, 0, 0, 0, 0, 1, 0, zoom.x, zoom.y, 0, 1], stageViewProjection)
  // The canvas window in the stage's normalised device coordinates.
  const l = -1 - 2 * o.left, r = 1 + 2 * o.right, b = -1 - 2 * o.bottom, t = 1 + 2 * o.top
  const window = [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, 1, 0, -(r + l) / (r - l), -(t + b) / (t - b), 0, 1]
  const viewProjection = mat.multiply(window, stageViewProjection)
  return { eye, target, distance, center: target[0], viewProjection, stageViewProjection, inverse: mat.invert(stageViewProjection), angle, halfH, overscan: { ...o } }
}

// World point to stage px (top-left origin), for hit areas and audits.
export function projectToStage(camera, point, stageWidth, stageHeight) {
  const m = camera.stageViewProjection, [x, y, z] = point
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], w = m[3] * x + m[7] * y + m[11] * z + m[15]
  return [(cx / w + 1) / 2 * stageWidth, (1 - cy / w) / 2 * stageHeight]
}

// Pointer (client px relative to the stage) to a world ray. The stage frustum
// does not depend on how far the canvas overscans it.
export function cameraRay(camera, stageX, stageY, stageWidth, stageHeight) {
  const nx = stageX / stageWidth * 2 - 1
  const ny = 1 - stageY / stageHeight * 2
  const unproject = (z) => {
    const m = camera.inverse
    const x = m[0] * nx + m[4] * ny + m[8] * z + m[12], y = m[1] * nx + m[5] * ny + m[9] * z + m[13]
    const zz = m[2] * nx + m[6] * ny + m[10] * z + m[14], w = m[3] * nx + m[7] * ny + m[11] * z + m[15]
    return [x / w, y / w, zz / w]
  }
  const a = unproject(-1), b = unproject(1)
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d)
  return { origin: a, direction: d.map((v) => v / l) }
}

export function rayAtHeight(ray, z) {
  if (Math.abs(ray.direction[2]) < 1e-6) return null
  const t = (z - ray.origin[2]) / ray.direction[2]
  return [ray.origin[0] + ray.direction[0] * t, ray.origin[1] + ray.direction[1] * t, z]
}

// Pointer hit on a resting stack, refined against the gutter curve.
export function hitStack(ray, stacks, aspect, mech) {
  let best = null
  for (const stack of stacks) {
    const pose = stackPose({ side: stack.side, aspect, mech, rise: stack.rise, base: stack.base })
    let z = stack.top, point = rayAtHeight(ray, z)
    const p = [0, 0, 0]
    for (let i = 0; i < 3 && point; i++) {
      const s = clamp(stack.side * point[0], 0, 1.2)
      leafPoint(pose, s, point[1], p)
      point = rayAtHeight(ray, p[2])
    }
    if (!point) continue
    const x = stack.side * point[0]
    if (x < -0.01 || x > 1.02 || Math.abs(point[1]) > aspect / 2 + 0.02) continue
    // x is a projection; the gutter curve makes the material distance from
    // the spine slightly longer. Invert it so the grip is the true point.
    let lo = 0, hi = 1.05
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (stack.side * leafPoint(pose, mid, point[1], p)[0] < x) lo = mid; else hi = mid }
    if (!best || point[2] > best.z) best = { side: stack.side, s: clamp((lo + hi) / 2), y: clamp(point[1], -aspect / 2, aspect / 2), z: point[2], stack }
  }
  return best
}

/* ------------------------------------------------------------------ */
/* Meshes                                                              */
/* ------------------------------------------------------------------ */

// Interleaved: position xyz, normal xyz, material s, v. Triangles wind
// counter-clockwise seen from the face that starts up, before mirroring.
export function createGrid(columns, rows) {
  const count = (columns + 1) * (rows + 1)
  const vertices = new Float32Array(count * 8)
  const indices = new Uint16Array(columns * rows * 6)
  let k = 0
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    const a = r * (columns + 1) + c, b = a + columns + 1
    indices[k++] = a; indices[k++] = a + 1; indices[k++] = b
    indices[k++] = a + 1; indices[k++] = b + 1; indices[k++] = b
  }
  return { columns, rows, vertices, indices }
}

// Column spacing is denser towards the spine and the fore-edge, where the
// gutter and the bend live.
const columnAt = (c, columns) => { const t = c / columns; return t - 0.06 * Math.sin(2 * PI * t) }

export function fillLeaf(grid, pose) {
  const { columns, rows, vertices } = grid
  const p = [0, 0, 0], n = [0, 0, 0], aspect = pose.aspect
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    const s = columnAt(c, columns), v = r / rows, i = (r * (columns + 1) + c) * 8
    leafPoint(pose, s, (v - 0.5) * aspect, p, n)
    vertices[i] = p[0]; vertices[i + 1] = p[1]; vertices[i + 2] = p[2]
    vertices[i + 3] = n[0]; vertices[i + 4] = n[1]; vertices[i + 5] = n[2]
    vertices[i + 6] = s; vertices[i + 7] = v
  }
  return grid
}

// The three outward faces of a stack block: fore-edge, foot and head. Their
// material coordinates hold (position along the edge, height in leaves).
export function stackEdges(pose, top, leaves, columns = 40) {
  const verts = [], idx = []
  const p = [0, 0, 0], aspect = pose.aspect, side = pose.side
  // Winding is generated for a right-hand stack; the renderer flips the
  // front-face rule for the mirrored left-hand one.
  const quadStrip = (points, normal) => {
    const start = verts.length / 8
    points.forEach(([x, y, z, along], i) => {
      verts.push(x, y, z, ...normal, along, 1)
      verts.push(x, y, 0, ...normal, along, 0)
      if (i > 0) { const a = start + (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    })
  }
  for (const [edgeY, ny] of [[-aspect / 2, -1], [aspect / 2, 1]]) {
    const points = []
    for (let c = 0; c <= columns; c++) { const s = c / columns; leafPoint(pose, s, edgeY, p); points.push([p[0], p[1], p[2], s]) }
    if (ny > 0) points.reverse()
    quadStrip(points, [0, ny, 0])
  }
  const fore = []
  for (let r = 0; r <= 4; r++) { const v = r / 4; leafPoint(pose, 1, (v - 0.5) * aspect, p); fore.push([p[0], p[1], p[2], v]) }
  quadStrip(fore, [side, 0, 0])
  return { vertices: new Float32Array(verts), indices: new Uint16Array(idx), leaves }
}

// Backing-store size. Native device pixels, so the browser never resamples the
// canvas (a fractional resample was softening type and shimmering in motion).
// Without MSAA a pixel costs about a third of what it did, so the budgets
// cover a full-width canvas with room above and below the book.
// Zoomed in a drawer (loupe), the canvas covers the whole window so the
// enlarged book runs out over the page: a 2560 × 1440 window at 2× is 14.7 MP,
// so the loupe has its own, larger budget while it lasts.
export function framebufferBudget(quality = "auto", loupe = false) {
  if (loupe) return quality === "economy" ? { cap: 1, pixels: 4e6 } : quality === "high" ? { cap: 3, pixels: 24e6 } : { cap: 3, pixels: 18e6 }
  return quality === "economy" ? { cap: 1, pixels: 2e6 } : quality === "high" ? { cap: 3, pixels: 14e6 } : { cap: 3, pixels: 10e6 }
}
export function framebufferSize(width, height, dpr, quality = "auto", loupe = false) {
  const { cap, pixels } = framebufferBudget(quality, loupe)
  const device = Math.min(dpr || 1, cap)
  let scale = device
  // Over budget, drop to a whole fraction of the device scale (every canvas
  // pixel covers k×k device pixels) rather than a fractional resample.
  // The tolerance covers the canvas being rounded to whole device pixels
  // after fitOverscan fitted it to the budget: a few pixels over must not
  // halve the resolution (a 2048 px window used to render at 1×).
  if (width * height * scale * scale > pixels * 1.01) scale = Math.max(Math.min(1, device), device / Math.ceil(device / Math.sqrt(pixels / (width * height))))
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), scale]
}

// How far the canvas may overscan the stage (px on each side) and still fit
// the budget at exact device pixels. The stage itself is never shrunk; all
// four margins give way in proportion. The caller rounds the canvas to whole
// device pixels.
export function fitOverscan(stageWidth, stageHeight, want, dpr, quality = "auto") {
  const { cap, pixels } = framebufferBudget(quality)
  const scale = Math.min(dpr || 1, cap)
  const budget = pixels * 0.995 / (scale * scale)
  const across = want.left + want.right, down = want.top + want.bottom
  let k = 1
  if ((stageWidth + across) * (stageHeight + down) > budget) {
    const a = across * down, b = stageWidth * down + stageHeight * across, c = stageWidth * stageHeight - budget
    k = c >= 0 ? 0 : a > 1e-9 ? (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a) : b > 0 ? -c / b : 1
    k = clamp(k)
  }
  return { left: want.left * k, right: want.right * k, top: want.top * k, bottom: want.bottom * k, scale, fitted: k }
}

// The loupe's canvas (px beyond the stage on each side; negative where the
// window cuts into the stage or lies away from it): `need` covers the
// visible window and is always kept; `extra` (top and bottom) is room for the
// page to scroll before the canvas must be laid out again, and gives way to
// the loupe budget. A window too large even for `need` renders at a lower
// scale (framebufferSize) rather than show an edge.
export function fitLoupe(stageWidth, stageHeight, need, extra, dpr, quality = "auto") {
  const { cap, pixels } = framebufferBudget(quality, true)
  const scale = Math.min(dpr || 1, cap)
  const width = stageWidth + need.left + need.right, height = stageHeight + need.top + need.bottom
  const room = pixels * 0.995 / (scale * scale) / width - height, wanted = extra.top + extra.bottom
  const k = wanted > 1e-9 ? clamp(room / wanted) : 1
  return { left: need.left, right: need.right, top: need.top + extra.top * k, bottom: need.bottom + extra.bottom * k, scale, fitted: k }
}

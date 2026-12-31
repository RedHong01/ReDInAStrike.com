// Paper model for the print mockup engine. Pure math, no DOM or WebGL, so the
// renderer, the pointer controller and the node audits share one geometry.
//
// Units are page widths. World axes: x across the spread (spine at x = 0),
// y up the page, z towards the viewer. A leaf is described in its own
// material coordinates: s is the distance from the spine (0..1) and y is the
// height on the page (-aspect/2..aspect/2).
//
// The turning leaf is a developable surface: a rigid hinge at the spine, a
// cylindrical bend about a fold line whose angle follows the grip (a page that
// turns by itself on a card: a conical one, coneOf), and a shallow gutter curve
// where the paper enters the binding. Every part is a rotation or a bend of a
// flat sheet, so printed artwork is never stretched.
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const PI = Math.PI
export const GUTTER = 0.11   // width of the gutter curve, page widths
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
    omegaRelease: clamp((11 + 4.6 * (1 - softness)) * (areal / 0.12) ** 0.08, 9.2, 17.2) * (1 - 0.35 * limp),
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
export function leafPose({ theta = 0, bend = 0, tilt = 0, grip = [1, 0], aspect, mech, side = 1, rise0 = 0.006, rise1 = 0.006, base0 = 0.003, base1 = 0.003, lies0 = null, lies1 = lies0, curl = null, taut = null }) {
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
  let beta = taut === null ? bend * lever : bend
  const alpha = clamp(theta - beta, 0, PI)
  beta = clamp(beta, -alpha, PI - alpha)
  const cone = taut === null ? null : coneOf(beta, tilt, grip, aspect, taut)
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
  // Of a booklet stapled through the fold (saddleLies) a page has its arch as long as it lies.
  const settled = lies0 ? 1 - smoothstep(0.02, 0.7, Math.min(alpha, PI - alpha)) : 0
  // Integrate the hinge-plus-gutter centreline once per pose.
  const step = 1.5 / LUT
  const bx = new Float64Array(LUT + 1), bz = new Float64Array(LUT + 1), bp = new Float64Array(LUT + 1)
  const angle = lies0 ? (x) => alpha + Math.atan(mix(slopeOf(lies0, x), slopeOf(lies1, x), open)) * gutterSign * settled
    : (x) => { const g = x < GUTTER ? gamma * (1 - x / GUTTER) ** 2 : 0; return alpha + g * gutterSign }
  bz[0] = spineZ; bp[0] = angle(0)
  for (let i = 1; i <= LUT; i++) {
    const a0 = bp[i - 1], a1 = angle(i * step), am = angle((i - 0.5) * step)
    bx[i] = bx[i - 1] + step * (Math.cos(a0) + 4 * Math.cos(am) + Math.cos(a1)) / 6
    bz[i] = bz[i - 1] + step * (Math.sin(a0) + 4 * Math.sin(am) + Math.sin(a1)) / 6
    bp[i] = a1
  }
  return { theta, alpha, beta, k, k2, arc, fold, cphi, sphi, side, aspect, grip, tilt, step, bx, bz, bp, lever, overhang, cone, curl: curl?.much ? { ...curl, alpha } : null }
}

// Writes the world position (and unit normal of the face that started up)
// for material point (s, y) of the leaf.
export function leafPoint(pose, s, y, out, normal) {
  const { cphi, sphi, fold, arc, k, k2, cone } = pose
  const along = s * cphi + y * sphi, across = -s * sphi + y * cphi
  const d = cone ? s - cone.from : along - fold
  let a = along, lift = 0, turn = 0
  if (cone) conePoint(cone, s, y)
  else if (d > 0) {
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
  const x = cone ? onCone[0] : a * cphi - across * sphi, yy = cone ? onCone[1] : a * sphi + across * cphi
  if (cone) lift = onCone[2]
  // Base centreline at x (linear interpolation; extrapolated along the last
  // tangent). A curl that rolls back over the gutter (a point beyond a fold
  // that lies on the flat part, carried back to x < GUTTER) hangs from the
  // fold: it stays on the flat part's plane rather than being wrapped round
  // the gutter's curve, which would stretch it. Nothing else changes.
  const hang = d > 0 && x < GUTTER && (cone || fold * cphi - across * sphi >= GUTTER)
  const f = x / pose.step
  let px, pz, psi
  if (hang || f >= LUT) { psi = pose.bp[LUT]; const r = x - LUT * pose.step; px = pose.bx[LUT] + r * Math.cos(psi); pz = pose.bz[LUT] + r * Math.sin(psi) }
  else if (f <= 0) { psi = pose.bp[0]; px = x * Math.cos(psi); pz = pose.bz[0] + x * Math.sin(psi) }
  else { const i = Math.floor(f), t = f - i; px = mix(pose.bx[i], pose.bx[i + 1], t); pz = mix(pose.bz[i], pose.bz[i + 1], t); psi = mix(pose.bp[i], pose.bp[i + 1], t) }
  const c = Math.cos(psi), sn = Math.sin(psi)
  out[0] = pose.side * (px - lift * sn); out[1] = yy; out[2] = pz + lift * c
  if (normal) {
    const st = Math.sin(turn), ct = Math.cos(turn)
    const lx = cone ? onCone[3] : -st * cphi, ly = cone ? onCone[4] : -st * sphi, lz = cone ? onCone[5] : ct
    normal[0] = pose.side * (lx * c - lz * sn); normal[1] = ly; normal[2] = lx * sn + lz * c
  }
  if (pose.curl) curled(pose, s, y, out, normal)
  return out
}

// A page that a finger carries over by its edge. Paper bends and does not stretch, so its bend runs along straight
// lines. Held nearer one end, these all meet at a point beyond that end, in line with the spine: a cone. There the
// page is bent tighter and is ahead; the other end is opener and comes after it. taut: 0, bent evenly from the spine
// to the finger; 1, most at the spine and no more at the finger, as a stiff strip is that is fixed at one end and
// pulled at the other. Beyond the finger it is straight. tilt: the slant of the line through the middle of the edge.
const CONE = 48
function coneOf(bend, tilt, grip, aspect, taut) {
  const from = GUTTER + SPINE_GUARD * 0.3, end = tilt > 0 ? 1 : -1, far = Math.max((1 - from) / Math.tan(Math.max(1e-3, Math.abs(tilt))), aspect / 2 + 0.3)
  const angle = (s, y) => Math.atan2(s - from, far - end * y), step = angle(1, end * aspect / 2) / CONE, held = Math.max(1e-3, angle(...grip))
  const turned = (i) => { const u = Math.min(1, i * step / held); return u * (1 + taut * (1 - u)) }
  // Its lines from that point (c), and the way the paper faces along each of them (n), one after the other: along
  // the spine, away from it, up. Between two of them it is bent evenly, which is a turn about one axis.
  const lines = new Float64Array((CONE + 1) * 6), c = [1, 0, 0], t = [0, 1, 0], n = [0, 0, 1]
  for (let i = 0; ; i++) {
    lines.set(c, i * 6); lines.set(n, i * 6 + 3)
    if (i === CONE) return { from, end, far, step, lines }
    const k = bend * (turned(i + 1) - turned(i)) / step, w = Math.hypot(1, k), cs = Math.cos(w * step), sn = Math.sin(w * step) / w, ax = (1 - cs) / (w * w)
    for (let j = 0; j < 3; j++) {
      const C = c[j], T = t[j], N = n[j], axis = (N + k * C) * ax
      c[j] = C * cs + T * sn + axis * k; t[j] = T * cs + (k * N - C) * sn; n[j] = N * cs - k * T * sn + axis
    }
  }
}
// The point (s, y) of such a page beside its flat root, as leafPoint has it: across, up the page, off it; and its normal.
const onCone = new Float64Array(6)
function conePoint({ from, end, far, step, lines }, s, y) {
  if (s <= from) { onCone[0] = s; onCone[1] = y; onCone[2] = onCone[3] = onCone[4] = 0; onCone[5] = 1; return }
  const u = s - from, v = far - end * y, r = Math.hypot(u, v), f = Math.atan2(u, v) / step, i = Math.min(CONE - 1, Math.floor(f)) * 6, t = f - i / 6
  const at = (j) => mix(lines[i + j], lines[i + j + 6], t)
  onCone[0] = from + r * at(1); onCone[1] = end * (far - r * at(0)); onCone[2] = r * at(2); onCone[3] = at(4); onCone[4] = -end * at(3); onCone[5] = at(5)
}

// Where the finger is, there is the furthest point of the page's edge: to either side of it the edge falls back a
// little, in one even arc. curl: { much, how far it does at a third of the page's height from the finger (radians,
// at the outer edge); at, where the finger is (-1 the foot, 1 the head) }. Only a little: this does stretch the page,
// by three or four hundredths where it is most. With ten times as much it was a piece of cloth.
export function curlAt({ much, at, alpha = PI }, y) {
  const arc = (d) => Math.hypot(d, 0.3) - 0.3, a = -much * arc(y - at) / arc(0.67)
  return a < 0 && alpha > 1e-4 ? alpha * (Math.exp(a / alpha) - 1) : 0 // (no further back than it has been lifted, or it would go into the pile)
}
function curled({ curl, side, aspect, bz }, s, y, out, normal) {
  if (curl.y !== y) { curl.y = y; curl.lead = curlAt(curl, y / (aspect / 2)) } // (the same for a whole row of the mesh)
  const a = curl.lead * s, k = 1 - a * a / 6, x = side * out[0] * k, z = (out[2] - bz[0]) * k, c = Math.cos(a), sn = Math.sin(a)
  out[0] = side * (x * c - z * sn); out[2] = bz[0] + x * sn + z * c
  if (normal) { const c2 = Math.cos(2 * a), s2 = Math.sin(2 * a), nx = side * normal[0]; normal[0] = side * (nx * c2 - normal[2] * s2); normal[2] = nx * s2 + normal[2] * c2 }
}

// How a finger carries a page over, q of its way (0 to 1), the hand going from rest to rest. at: where it has the
// page (as above). Red, 30 Dec 2026, of the booklets on the cards: an elegant curve, by what the paper is, with a
// point of tension where the finger is. And of the first try: 「有点像是一块布了，看起来有点太柔韧了」, a piece of cloth,
// too supple: every line of the page had an angle of its own. So the page is a cone (coneOf), and the stiffer its
// paper, the less it is bent and the nearer to the spine.
export function carried(q, at, mech) {
  const s = mech.softness, theta = PI * q * q * q * (q * (6 * q - 15) + 10), up = Math.sin(PI * q)
  // Bent by what the paper lets it be, and never so far that the root stays behind: it comes along from the start.
  const most = (0.3 + 1.15 * s) * Math.sin(theta) ** 0.8, along = 0.78 * theta
  return {
    theta, taut: 0.7 - 0.5 * s,
    bend: theta > 1e-6 ? most * along / Math.hypot(most ** 2, along ** 2) ** 0.5 : 0,
    tilt: Math.sign(at) * Math.abs(at) ** 0.5 * 0.7 * up * (1 - 0.3 * q),
    curl: (0.01 + 0.06 * s) * up,
  }
}

// The top of a resting stack is the same leaf with no turn applied.
export function stackPose({ side, aspect, mech, rise, base, lies = null }) {
  return leafPose({ theta: 0, bend: 0, tilt: 0, grip: [1, 0], aspect, mech, side, rise0: rise, rise1: rise, base0: base, base1: base, lies0: lies })
}

// A booklet of sheets folded once, one inside the other, and stapled through the fold (publication.binding
// "saddle"). Its pages do not lie flat: a crease springs back. So a page comes up out of the fold at an
// angle, carries its own weight and comes down on the pile again, the arch of a heavy strip:
// z = c·x·(L − x)³ with c = 1 / 24ℓ³ (ℓ, the bending length) and L = ∛(24·angle)·ℓ; a page too stiff for that
// in its width rests on its edge. top: how high the pile is there, all of it paper. As a polynomial
// (of), so that the shaders reckon it as well; it ends at reach. wide: a page that goes up and down again
// does not reach as far as one that lies flat (as leafPose draws it).
export function saddleLies({ bendLength: l }, angle, top) {
  const c = 1 / (24 * l ** 3), L = Math.cbrt(24 * angle) * l
  const of = L < 1 ? [angle, -3 * c * L * L, 3 * c * L, -c] : [angle, -1.5 * (angle + c), angle / 2 + 2.5 * c, -c]
  const lies = { top, of, reach: Math.min(L, 1), l, angle, wide: 1 }
  for (let i = 0; i < 16; i++) lies.wide -= (1 - 1 / Math.hypot(1, slopeOf(lies, (i + 0.5) / 16 * lies.reach))) * lies.reach / 16
  return lies
}
// Between two such ways to lie.
export const mixLies = (a, b, k) => saddleLies({ bendLength: mix(a.l, b.l, k) }, mix(a.angle, b.angle, k), mix(a.top, b.top, k))
export const heightOf = ({ top, of: [a, b, c, d], reach }, x) => top + (x > 0 && x < reach ? x * (a + x * (b + x * (c + x * d))) : 0)
const slopeOf = ({ of: [a, b, c, d], reach }, x) => (x < reach ? a + x * (2 * b + x * (3 * c + x * 4 * d)) : 0)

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

// How a page lies on pages that are h high. Open, it dips into the binding: a few
// millimetres over the first tenth of the page, deeper as the pages on that side
// grow. In a folded book the binding is flat. dips: 1 open, 0 folded, and between
// the two while a book goes from the one to the other.
// A booklet stapled through the fold: how far (radians) its creases lift the pages, and how much thicker than
// its paper it is, lying loose: the sheets are a little wavy.
export const SADDLE = { lift: 0.25, air: 1.6, open: 0.55, shut: 1 }
export const pageLies = (h, dips = 1) => ({ rise: (0.011 + h * 0.6) * dips, base: h * (1 - 0.65 * dips) })

// Leaves, not images: leaf k carries page 2k on its recto and 2k+1 on its
// verso. Spread n shows page 2n-1 on the left and 2n on the right.
// options.fold: the booklet folded back on itself, one page facing the
// viewer (a phone, as Paper Mono does it): the right-hand page lies flat, the
// left-hand pages are rolled back round the spine behind it, a fan of sheets
// whose heads stand out above it (fan(), see "Folded book" below), and the
// binding is flat. A turn lands its leaf beside the page, then wraps it round
// behind (scene.wrap); a turn back first brings the leaf round (scene.unwrap).
// Only a book closed on its back cover lies open, on the left: the turn onto it
// unfolds the pages behind as it goes, the turn from it folds them back.
// options.dips: how far its pages still dip into the binding, as an open book's
// do, on the way from the one layout to the other (pageLies).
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
  // (selfCover: its cover is of the same paper as its pages.)
  const inner = paperMechanics(common), cover = paperMechanics({ ...common, cover: !publication.selfCover })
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
  // (A booklet stapled through the fold is as thick as its paper, with a little air between the sheets.)
  const saddle = publication.binding === "saddle", leafDepth = saddle ? (leaf) => mechanicsFor(leaf).thickness * SADDLE.air : (leaf) => Math.max(0.0007, mechanicsFor(leaf).thickness * 1.5)
  const depth = (from, to) => { let h = 0; for (let leaf = from; leaf < to; leaf++) h += leafDepth(leaf); return h }
  const top = (from, to) => (saddle ? 0 : 0.0015) + depth(from, to)
  // (Folded, too, it lies closed before its first page and after its last: a booklet stapled through the fold then
  // lies as it does anywhere.)
  const closed = (spread) => spread === 0 || (spread === maxSpread && pages.length % 2 === 0), dipsAt = (spread) => (!fold || (saddle && closed(spread)) ? 1 : options.dips ?? 0)
  // (One arch for all of its pages: they lie in each other, or one would come through the one on it. Only a
  // wrapper's flap that lies on the table by itself has its own, and rice paper is down again after a thumb's breadth.)
  const profile = (h, from, to, dips) => {
    if (!saddle) return pageLies(h, dips)
    const own = paperOf(from), alone = own && Array.from({ length: to - from }, (_, i) => paperOf(from + i)).every((paper) => paper === own)
    return { rise: 0, base: h, lies: saddleLies(alone ? ownMechanics(own) : inner, Math.max(1e-4, dips * SADDLE.lift), h) }
  }
  // Height of the flat part of a page lying on a stack of that profile (beyond
  // the gutter curve). A turning leaf is "lifted" by how far it is above it.
  const surface = ({ rise, base, lies }) => leafPoint(leafPose({ aspect, mech: inner, rise0: rise, rise1: rise, base0: base, base1: base, lies0: lies }), 0.6, 0, [0, 0, 0])[2]
  // A turning leaf, from how it lay to how it is to lie.
  // (stair0, stair1: that of its pile, with it on top.)
  const lying = (from, to, before, after) => ({ rise0: from.rise, base0: from.base, rise1: to.rise, base1: to.base, startZ: surface(from), endZ: surface(to), ...(saddle ? { lies0: from.lies, lies1: to.lies, stair0: stair(...before), stair1: stair(...after) } : null) })
  // The camera centres a closed book on its cover and an open one on the
  // spine. A wrapper leaf lifts off its cover without moving the book: the
  // camera stays on the cover under it, so the sheet is seen leaving the
  // page it lay on, and re-centres only when that cover turns.
  // Trimmed closed, a booklet's sheets are the longer the further out they are: each goes round those
  // inside it. Opened, those that are open lie flat and reach out under the pages on them, one after the
  // other; folded back on itself, twice as far. How far, and how many steps that is.
  // (ply: how thick one of them is. low: how much of the pile lies under the hollow its pages leave as they come
  // up out of the fold: none of it where every sheet is open, half of those that are still closed.)
  const stair = (from, to) => {
    const n = to - from, half = leafCount / 2, open = Math.min(n, leafCount - n), ply = leafDepth(Math.floor(half)), low = n > half ? ply * (n + open) / 2 : 0
    const round = (sheet) => { let r = 0; for (let j = Math.floor(half) - 1; j > sheet; j--) r += leafDepth(j); return r + leafDepth(sheet) / 2 }
    const inner = n > half ? round(open) : round(open - 1) * PI / 2, steps = n > half ? open : open - 1
    return { ply, low, ...(open && steps ? { out: (round(0) * PI / 2 - inner) * (fold ? 2 - (options.dips ?? 0) : 1), steps } : { out: 0, steps: 0 }) }
  }
  const wrapFront = wrapped && paperOf(0) ? 1 : 0, wrapBack = wrapped && leafCount > 1 && paperOf(leafCount - 1) ? 1 : 0
  const closedBack = (spread) => spread > 0 && closed(spread)
  // Folded, it centres the page and the roll beside it.
  const rolled = foldRoll(inner, aspect), foldCenter = 0.5 - rolled.head / 2
  // It looks a little above the middle of the page then, so that the fan above
  // its head and the page are framed as one. A function of where the book lies,
  // so it goes with the book when that moves.
  const crest = foldPoint(shareRoll(rolled, 1, aspect), 1, 0, 1, aspect / 2, [0, 0, 0]), rise = (crest[1] * (1 + crest[2] / 2.8) - aspect / 2) / 2
  const riseFor = fold ? (x) => FOLD_LOWER + rise * (x > foldCenter ? clamp((0.5 - x) / (0.5 - foldCenter)) : clamp((x + 0.5) / (foldCenter + 0.5))) : () => 0
  const centerFor = fold
    ? (spread) => (closedBack(spread) ? -0.5 : spread === 0 ? 0.5 : foldCenter)
    : (spread) => (spread <= wrapFront && leafCount > 0 ? 0.5 : spread >= maxSpread - wrapBack && pages.length % 2 === 0 ? -0.5 : 0)
  // (dips: how its pages dip or rise at the spine, before a turn and after it.)
  const stack = (side, page, from, to, dips, then = dips) => {
    if (!pages[page] || to <= from) return null
    const h = top(from, to)
    return { side, page: pages[page], pageIndex: page, leaves: to - from, top: h, ...profile(h, from, to, dips), ...(saddle ? { stair: stair(from, to) } : null), ...(saddle && then !== dips ? { liesTo: profile(h, from, to, then).lies } : null) }
  }
  // Folded, the left-hand pages are rolled round the spine from the right-hand
  // page's height (foldTop) behind it (fan). They lie open only on a closed back
  // cover: a turn onto that unfolds them as it goes (fold 1 to foldTo 0) and a
  // turn from it folds them (stackFoldAt).
  const folded = (spread) => fold && !closedBack(spread)
  // (foldTops: that height before a turn and after it, one leaf more or less.)
  const leftStack = (spread, from, to, before, after = before) => {
    const s = stack(-1, spread * 2 - 1, 0, spread, saddle && (from === 0 || to === 0) ? 1 : dipsAt(spread))
    if (!s || !fold) return s
    return { ...s, fold: from, foldTo: to, foldTop: before, foldTops: [before, after] }
  }
  // The `count` sheets behind the page, the front cover first, which lies
  // inside, right behind the page: their two faces (up: the one that is up
  // while the sheet lies open on the left), their rolls, and how much lower than
  // the outermost each begins at the spine (drop: a hair, pressed as they are in
  // the binding; more, and they would cross at the foot, where the rolls are
  // narrow). more: how far one more sheet has come round outside them (0..1):
  // they close up.
  // publication.lone: a sheet that lies there alone is turned that much of it.
  const lone = publication.lone ?? 1
  function fan(count, more = 0) {
    const shares = (n) => (n === 1 ? [lone] : fanShares(n)), now = shares(count), then = more > 0 ? shares(count + 1) : now
    return now.map((share, leaf) => {
      const turned = mix(share, then[leaf], more)
      return { leafIndex: leaf, up: pages[leaf * 2 + 1], down: pages[leaf * 2], upIndex: leaf * 2 + 1, downIndex: leaf * 2, cover: isCover(leaf), share: turned, roll: shareRoll(rolled, turned, aspect), drop: (count - 1 - leaf + more) * 0.0004 }
    })
  }
  // turn: { direction, to }. to: the spread it lands on, the next one unless
  // said otherwise. Several leaves turned together (a book opened in the
  // middle, or closed) go over as one: the page that was up on this side is
  // its face, the page that comes up on the other side its back.
  function scene(spread, turn = null) {
    if (!turn) {
      const f = folded(spread) ? 1 : 0
      return { center: centerFor(spread), stacks: [leftStack(spread, f, f, top(spread, leafCount)), stack(1, spread * 2, spread, leafCount, dipsAt(spread))].filter(Boolean), leaf: null, shut: closed(spread) ? 1 : 0 }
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
      stacks = [leftStack(spread, foldOf(spread), foldOf(next), start, top(next, leafCount)), stack(1, next * 2, next, leafCount, dipsAt(spread), dipsAt(next))]
      leaf = { side: 1, leafIndex: index, up: pages[index * 2], down: pages[next * 2 - 1], upIndex: index * 2, downIndex: next * 2 - 1, cover: isCover(index),
        ...lying(profile(start, index, leafCount, dipsAt(spread)), profile(end, 0, next, dipsAt(next)), [index, leafCount], [0, next]), startTop: start, endTop: end }
      if (folded(next)) folding = { wrap: true, foldTop: end }
    } else {
      const index = next
      // Folded, the leaf first comes round from behind (unwrap) to lie beside
      // the page, level with it, then turns back onto it.
      const start = folded(spread) ? top(spread, leafCount) : top(0, spread), end = top(index, leafCount)
      stacks = [leftStack(next, foldOf(spread), foldOf(next), top(spread, leafCount), end), stack(1, spread * 2, spread, leafCount, dipsAt(spread), dipsAt(next))]
      leaf = { side: -1, leafIndex: index, up: pages[spread * 2 - 1], down: pages[index * 2], upIndex: spread * 2 - 1, downIndex: index * 2, cover: isCover(index),
        ...lying(profile(start, 0, spread, dipsAt(spread)), profile(end, index, leafCount, dipsAt(next)), [0, spread], [index, leafCount]), startTop: start, endTop: end }
      if (folded(spread)) folding = { unwrap: true, foldTop: start }
    }
    // A wrapper leaf's turn moves the book (where the stage needs it to, see
    // the mockup's centerOf) only while the sheet is clear of its cover: late
    // in a turn that lifts it off the cover, early in one that lays it down.
    const coverSide = leaf.leafIndex === 0 ? 1 : -1
    // Folded, one page is all a phone shows: there the book goes once its sheet is
    // up (a soft one later), or it would carry it off the screen.
    const soft = wrapped && paperOf(leaf.leafIndex)
    const span = fold ? { centerSpan: soft ? [0.3, 0.9] : [0.12, 0.88] } : soft ? { centerSpan: leaf.side === coverSide ? [0.55, 0.95] : [0.05, 0.45] } : {}
    return { center: centerFor(spread), centerTo: centerFor(next), stacks: stacks.filter(Boolean), leaf, shut: closed(spread) ? 1 : 0, shutTo: closed(next) ? 1 : 0, ...span, ...folding }
  }
  return { aspect, pages, leafCount, maxSpread, centerFor, scene, mechanicsFor, inner, cover, isCover, fold, dips: fold ? options.dips ?? 0 : 1, profile, fan, lone, rolled, riseFor }
}

/* ------------------------------------------------------------------ */
/* Folded book                                                         */
/* ------------------------------------------------------------------ */

// A folded book (bookLayout's fold) shows one page; the pages before it are
// folded back round the spine behind it, as a hand folds a booklet over to read
// it and as Paper Mono's lies on a phone: loosely, never square. Each sheet is
// rolled round a cone whose tip lies on the line of the spine below the foot, so
// its roll is wide at the head and narrow at the foot, and what comes out of it
// behind the page is turned about that tip by as much of the sheet as the roll
// takes: its head stands out above the page's. The sheets lie one round the
// other, so each is turned a little further than the one inside it, and they
// fan. A sheet is only bent, never stretched (a cone is flat paper rolled up).
//
// Everything about a cone is the same at every distance from its tip, so a
// roll is a curve on the unit sphere round that tip: g (where a line of the
// paper from the tip points), t (the way the sheet goes on), b (its face). It is
// made of three bends of even curvature: over the top of the roll, round its
// left edge, back under. curvature: 0..1, how far it is closed (fold).
const along = ([g, t, b], k, length) => {
  const sa = 1 / Math.hypot(1, k), ca = k * sa, w = length / sa, c = Math.cos(w), d = Math.sin(w), out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < 3; i++) {
    const axis = ca * g[i] - sa * b[i], u = sa * g[i] + ca * b[i], v = c * u + d * t[i]
    out[0][i] = ca * axis + sa * v; out[1][i] = c * t[i] - d * u; out[2][i] = ca * v - sa * axis
  }
  return out
}
// Where a sheet starts from the spine: out to the left, lying flat, or standing
// off by `lift` (radians).
const spineFrame = (lift = 0) => [[0, 1, 0], [-Math.cos(lift), 0, Math.sin(lift)], [Math.sin(lift), 0, Math.cos(lift)]]
// How far the paper has turned where the tight bend at the left edge begins.
const ROLL_SHOULDER = 25 * PI / 180
// A roll that stands out `foot` and `head` page widths to the left of the spine
// at the foot and at the head of the page, and is `depth` times as deep as it is
// wide (2 a round one, less one that is pressed flatter).
export function sheetRoll({ foot, head, depth = 0.95, aspect }) {
  const reach = (head - foot) / aspect, tip = foot / reach + aspect / 2
  const c = Math.cos(ROLL_SHOULDER), d = Math.sin(ROLL_SHOULDER), det = d * c - (1 - d) * (1 - c)
  const over = (c - (1 - d) * depth / 2) / det, round = (d * depth / 2 - (1 - c)) / det
  let size = reach, bends = null
  // On the sphere the three bends come out a hair narrower than on the flat.
  for (let i = 0; i < 3; i++) {
    const k1 = 1 / (over * size), k2 = 1 / (round * size), l1 = ROLL_SHOULDER / k1
    const f = along(spineFrame(), k1, l1)
    // The left edge, where the sheet points straight down: half way.
    const sa = 1 / Math.hypot(1, k2), ca = k2 * sa, l2 = 2 * sa * Math.atan2(f[1][0], sa * f[0][0] + ca * f[2][0])
    const span = l2 < 0 ? l2 + 2 * sa * PI : l2
    bends = [[k1, l1], [k2, span], [k1, l1]]
    size *= reach / -along(f, k2, span / 2)[0][0]
  }
  return { foot, head, aspect, tip, bends, taken: bends.reduce((sum, [, l]) => sum + l, 0) }
}
// The sheet's frame at `angle` from the spine, seen from the tip.
export function rollFrame(roll, fold, angle, lift = 0) {
  let frame = spineFrame(lift), left = Math.max(0, angle)
  for (const [k, length] of roll.bends) {
    if (left <= length) return along(frame, k * fold, left)
    frame = along(frame, k * fold, length); left -= length
  }
  return along(frame, 0, left)
}
// The point (s, y) of a sheet rolled back by `fold` (0 lying flat on the left at
// height z0, 1 behind the page), and the normal of the face that is up while it
// lies flat on the left. lift: a leaf on its way down there still stands off that
// far, and one on its way back already does, while it goes round.
export function foldPoint(roll, fold, z0, s, y, out, normal, lift = 0) {
  const up = y + roll.tip, far = Math.hypot(s, up), [g, , b] = rollFrame(roll, clamp(fold), Math.atan2(s, up), lift)
  out[0] = far * g[0]; out[1] = far * g[1] - roll.tip; out[2] = z0 + far * g[2]
  if (normal) { normal[0] = b[0]; normal[1] = b[1]; normal[2] = b[2] }
  return out
}
// How far a roll stands out to the left of the spine at height y of the page.
export const rollReach = (roll, y) => mix(roll.foot, roll.head, clamp(y / roll.aspect + 0.5))

// How much lower than the middle of its stage a folded book lies (page widths): its
// caption leaves it more room below than the project's bar does above.
export const FOLD_LOWER = 0.03
// The outermost sheet's roll, in page widths, at the foot and at the head: as wide
// as Paper Mono's on a letter page, wider on a taller one, or its fan would hardly
// show. A stiffer sheet (a longer bending length) rolls a little wider. (Two or
// three pixels wider, and what is printed further out on the page the booklets
// open on begins to show at its left edge: a dark speck on Hohhot, a nick in the
// blue of the type specimen. Look at those two after changing it.)
export const foldRoll = (mech, aspect) => ({ foot: 0.042, head: 0.192 * mix(1, aspect / 1.3, 0.5) * (0.9 + 0.15 * smoothstep(0.2, 0.8, mech.bendLength)) })
// How far each of the n sheets behind is turned, as a share of the outermost
// one's turn, from the inside (the front cover) out. However many there are,
// they share the same fan: each new sheet takes the outside, and those inside
// close up towards the page. Not evenly: a folded booklet's pages never are.
const unevenness = (i) => { const h = Math.sin((i + 1) * 12.9898) * 43758.5453; return (h - Math.floor(h) - 0.5) * 0.9 }
export function fanShares(n) {
  if (n < 2) return n ? [1] : []
  const inside = clamp(0.5 - 0.045 * (n - 2), 0.14, 0.5), step = (1 - inside) / (n - 1)
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 : inside + step * (i + unevenness(i) * (i ? 1 : 0.5))))
}
// Only the head of a sheet behind the page is ever seen, and never more than
// about 0.16 page widths of it. So those sheets are printed from one picture of
// all the pages' heads (publication.fan, scripts/make-card-pages.mjs) rather than
// from a full picture each: two pages to a row in reading order, `page` px wide,
// this much of each, with `pad` px round it of the same colours, so that none
// runs into the next as the picture is drawn smaller.
export const FAN_STRIP = { page: 680, head: 0.2, pad: 8 }
export function fanStrip(pageIndex, pageCount) {
  const { page, head, pad } = FAN_STRIP, high = Math.round(page * head), row = high + pad * 2, column = page + pad * 2
  return { x: (pageIndex % 2) * column + pad, y: Math.floor(pageIndex / 2) * row + pad, width: page, height: high, pad, sheet: [column * 2, Math.ceil(pageCount / 2) * row] }
}
// The most sheets behind a page whose shadows are worked out one by one.
export const FAN_SHEETS = 12
// The roll of a sheet with that share.
export const shareRoll = (outer, share, aspect) => sheetRoll({ foot: outer.foot * mix(0.4, 1, share), head: outer.foot * mix(0.4, 1, share) + (outer.head - outer.foot) * share, aspect })
// The sheets' fold at this point of a turn onto the closed back cover or from
// it (stack.fold to stack.foldTo): they unfold early in a turn onto it, while
// the leaf rises; they fold back late in a turn from it, once the leaf has
// left them.
export function stackFoldAt(stack, theta) {
  const from = stack.fold ?? 0, to = stack.foldTo ?? from
  if (from === to) return from
  const u = clamp(theta / PI)
  return from > to ? 1 - smoothstep(0.05, 0.55, u) : smoothstep(0.45, 0.95, u)
}

// A sheet's mesh runs along the lines of its cone: those are straight, so a few
// rows are enough and the bends get the columns. turn: columns over the bends.
export const FOLD_GRID = [44, 3], FOLD_BENDS = 38
// from: how far down from the head the mesh goes, in page widths (all of it, else).
// hair: how far round it goes on beyond the spine (radians), dip: and how far down.
// lies: { pose, share, drop }, how the sheet lies in the open book (stackPose), how
// much of that it still has, and how far under the outermost one it lies there.
export function fillFold(grid, { roll, fold, z0, lift = 0, from = roll.aspect, hair = 0.0015, dip = 0.01, lies = null }) {
  const { columns, rows, vertices } = grid, { tip, bends, taken, aspect } = roll, f = clamp(fold), at = [0, 0, 0], facing = [0, 0, 0]
  const lines = []
  for (let c = 0; c <= FOLD_BENDS; c++) {
    // More of them round the tight bend, where the paper turns fastest. The second
    // is the spine; the first lies a hair beyond it, under the page: two edges that
    // only met there would let the table shine through.
    const u = Math.max(0, c - 1) / (FOLD_BENDS - 1), [a, m, z] = bends.map(([, l]) => l), q = 0.16
    const angle = c === 0 ? -hair : u < q ? a * u / q : u > 1 - q ? taken - z * (1 - u) / q : a + m * (u - q) / (1 - 2 * q)
    lines.push([angle, c === 0 ? along(spineFrame(lift), bends[0][0] * f, angle) : rollFrame(roll, f, angle, lift)])
  }
  const [g, t, b] = lines[FOLD_BENDS][1], ct = Math.cos(taken), st = Math.sin(taken)
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    const v = 1 - (1 - r / rows) * from / aspect, up = (v - 0.5) * aspect + tip, i = (r * (columns + 1) + c) * 8
    let s, n = b
    if (c <= FOLD_BENDS) {
      const [angle, [e, , face]] = lines[c], far = up / Math.cos(angle)
      s = up * Math.tan(angle); n = face
      vertices[i] = far * e[0]; vertices[i + 1] = far * e[1] - tip; vertices[i + 2] = z0 + far * e[2] - (c || !hair ? 0 : dip)
    } else {
      s = mix(up * Math.tan(taken), 1, (c - FOLD_BENDS) / (columns - FOLD_BENDS))
      const p = s * st + up * ct, q = s * ct - up * st
      vertices[i] = p * g[0] + q * t[0]; vertices[i + 1] = p * g[1] + q * t[1] - tip; vertices[i + 2] = z0 + p * g[2] + q * t[2]
    }
    vertices[i + 3] = n[0]; vertices[i + 4] = n[1]; vertices[i + 5] = n[2]
    vertices[i + 6] = s; vertices[i + 7] = v
    if (!lies) continue
    leafPoint(lies.pose, Math.max(0, s), (v - 0.5) * aspect, at, facing)
    at[0] -= Math.min(0, s); at[2] -= lies.drop + (c || !hair ? 0 : dip)
    for (let j = 0; j < 3; j++) { vertices[i + j] = mix(vertices[i + j], at[j], lies.share); facing[j] = mix(n[j], facing[j], lies.share) }
    const size = Math.hypot(...facing)
    for (let j = 0; j < 3; j++) vertices[i + 3 + j] = facing[j] / size
  }
  return grid
}

// A leaf that stops turning and goes round, or has come round and starts to turn,
// is both for a moment: the sheet of fillFold, laid over by `free` (0..1) to the
// leaf as it is bent in the air (leafPose). By then the two lie close together.
export function freeFold(grid, pose, free) {
  const v = grid.vertices, p = [0, 0, 0], n = [0, 0, 0]
  for (let i = 0; i < v.length; i += 8) {
    const lip = v[i + 6] < 0 // the hair beyond the spine: fillLeaf's
    leafPoint(pose, lip ? -LEAF_LIP : v[i + 6], (v[i + 7] - 0.5) * pose.aspect, p, n)
    if (lip) p[2] -= 4 * LEAF_LIP
    let l = 0
    for (let k = 0; k < 3; k++) { v[i + k] = mix(v[i + k], p[k], free); v[i + 3 + k] = mix(v[i + 3 + k], -pose.side * n[k], free); l += v[i + 3 + k] ** 2 }
    for (let k = 3; k < 6; k++) v[i + k] /= Math.sqrt(l)
  }
  return grid
}

// A roll has no edge at the left, only a place where the paper turns away from
// the eye. All of a cone's normals along one of its lines are the same, so that
// place is one of these lines, straight on any picture of it: its two ends at the
// foot and at the head. null: no such place, the sheet is seen as far as it goes.
export function rollOutline({ roll, fold, z0, lift = 0 }, eye) {
  const from = [eye[0], eye[1] + roll.tip, eye[2] - z0], facing = (angle) => { const b = rollFrame(roll, fold, angle, lift)[2]; return b[0] * from[0] + b[1] * from[1] + b[2] * from[2] }
  if (facing(roll.taken) >= 0) return null
  let lo = 0, hi = roll.taken
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (facing(mid) > 0) lo = mid; else hi = mid }
  const [g] = rollFrame(roll, fold, lo, lift)
  return [-roll.aspect / 2, roll.aspect / 2].map((y) => { const far = (y + roll.tip) / Math.cos(lo); return [far * g[0], far * g[1] - roll.tip, z0 + far * g[2]] })
}
// How a sheet lies behind the page: its height at the middle of the page, and
// how much that changes per page width up.
export function sheetLies({ roll, fold, z0 }) {
  const [g] = rollFrame(roll, clamp(fold), roll.taken), slope = g[2] / g[1]
  return [z0 + slope * roll.tip, slope]
}
// The outline of what lies behind the page (a fan as the renderer takes it), as
// far as it shows: down along the roll, and over the heads of the sheets.
export function fanOutline(fan) {
  const { roll } = fan.at(-1), h = roll.aspect / 2
  return [...fan.map((sheet) => foldPoint(sheet.roll, sheet.fold, sheet.z0, 1, h, [0, 0, 0])), [-roll.head * 0.5, h, fan.at(-1).z0], [-roll.head, h, fan.at(-1).z0], [-roll.foot, -h, fan.at(-1).z0]]
}
// Whether a ray meets one of those sheets, on its roll or where its head stands
// out: the point it meets, else null.
export function hitFan(ray, fan) {
  const outer = fan.at(-1), h = outer.roll.aspect / 2, by = rayAtHeight(ray, outer.z0 - outer.roll.head * 0.5)
  if (by && Math.abs(by[1]) < h + 0.02 && by[0] < 0.01 && by[0] > -rollReach(outer.roll, by[1]) - 0.03) return by
  for (const { roll, fold, z0 } of fan) {
    const [g, t, b] = rollFrame(roll, fold, roll.taken), tip = [0, -roll.tip, z0], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2]
    const k = dot(tip.map((v, i) => v - ray.origin[i]), b) / dot(ray.direction, b), point = ray.origin.map((v, i) => v + ray.direction[i] * k), q = point.map((v, i) => v - tip[i])
    const p = dot(q, g), r = dot(q, t), s = p * Math.sin(roll.taken) + r * Math.cos(roll.taken), y = p * Math.cos(roll.taken) - r * Math.sin(roll.taken) - roll.tip
    // (r: how far from where it comes out of its roll. Before that it is no plane.)
    if (r > -0.02 && s < 1.02 && Math.abs(y) < h + 0.02) return point
  }
  return null
}

/* ------------------------------------------------------------------ */
/* Hand-over between a turning leaf and the resting book               */
/* ------------------------------------------------------------------ */

// A leaf lying on its stack is part of the book: the book's static shadow
// covers it. Only where it is lifted does it cast a shadow of its own. Both
// sides of that hand-over use this weight, so neither shadow can switch on or
// off in one frame when a turn starts or ends.
export const LIFT_START = 0.002, LIFT_FULL = 0.03
// How far a leaf is lifted off its bed when its own shadow begins, and when the
// whole of the light it stops is counted (maskVertex): 0.3 to 2 mm on a letter
// page, where that shadow is still less than a line wide.
export const CAST_START = 0.0015, CAST_FULL = 0.009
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
    if (leaf.side * p[0] > 0) from += 1 - liftWeight(p[2] - (leaf.lies0 ? heightOf(leaf.lies0, s) : leaf.startZ))
    else to += 1 - liftWeight(p[2] - (leaf.lies1 ? heightOf(leaf.lies1, s) : leaf.endZ))
  }
  return { from: from / LANDING_SAMPLES.length, to: to / LANDING_SAMPLES.length }
}
// How far a turning leaf is out of its pile, 0 to 1: a corner that has only come
// up a little still belongs to it, and so does its shadow on the table.
export function leafLoose(pose, leaf) {
  const p = [0, 0, 0]
  let most = 0
  for (const [s, v] of LANDING_SAMPLES) {
    leafPoint(pose, s, (v - 0.5) * pose.aspect, p)
    most = Math.max(most, p[2] - (leaf.lies0 ? heightOf(leaf.side * p[0] > 0 ? leaf.lies0 : leaf.lies1, s) : leaf.side * p[0] > 0 ? leaf.startZ : leaf.endZ))
  }
  return smoothstep(0.08, 0.45, most)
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
// In this time (s). On a click it is there with the page: both come to rest as one.
// With a page in the hand it stays a little behind that hand; let go, it goes the
// rest of the way. On a phone the back cover takes it over by a whole page, most of
// what the screen shows: there it stays closer to its page. (Red, 2026-12-29: 「目前
// 这个平滑可能有点慢，我希望你把它调的更利索一些（同时也要保证自然）」. On a click it was
// 1.1 s, and still on its way when the page had long landed.)
export const GLIDE_SECONDS = { auto: 0.76, held: 0.52, free: 0.68 }
export const FOLDED_GLIDE_SECONDS = { auto: 0.6, held: 0.28, free: 0.52 }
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
  return leafPose({ theta, bend: restingBend(theta, mech) + extraBend, tilt, grip, aspect: layout.aspect, mech, side: leaf.side, lies0: leaf.lies0, lies1: leaf.lies1, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1 })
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
// A free leaf comes down softly, but it does not dawdle: from LANDS_FROM on
// (radians) the air under it is out, it goes down a little quicker, and what it lies
// on stops its trembling.
const LANDS_FROM = 0.4
export function stepLeaf(t, { goal, omega, held, finger = false, drag = null }, mech, aspect, dt) {
  const lands = held ? 0 : 1 - smoothstep(0, LANDS_FROM, Math.abs(t.theta - t.target))
  ;[t.theta, t.thetaVel] = springStep(t.theta, t.thetaVel, goal, omega * (1 + 0.65 * lands), 1, dt)
  if (t.theta <= 0) { t.theta = 0; if (t.thetaVel < 0) t.thetaVel = 0 }
  if (t.theta >= PI) { t.theta = PI; if (t.thetaVel > 0) t.thetaVel = 0 }
  // Bend: held paper leads with the hand (more curl the faster it is
  // pulled); free paper trails its own motion through the air, then
  // relaxes flat as it lands. Stiffness and weight set the response; a
  // sheet that drapes (rice paper) is caught by the air three times as much.
  // (springs: a page let go of in the middle of its bend, which its paper
  // straightens by itself, the stiffer the quicker.)
  const base = restingBend(t.theta, mech)
  const air = 1 + 2 * (mech.drape || 0)
  // (Under a finger the bend keeps step with the angle: that is reckoned for a page bent as
  // it rests there. Three to five times slower and swinging, the page stood up as a board
  // for the first tenth of a second, shot past the finger and came back.)
  let bendGoal = finger ? base : held ? base + 0.03 * (1 + mech.softness) * (1 + 0.5 * (air - 1)) * t.thetaVel : (t.springs ? 0 : base * 0.45) - 0.035 * (0.5 + mech.softness) * air * t.thetaVel
  if (!held) bendGoal *= smoothstep(0, 0.22, Math.abs(t.theta - t.target))
  ;[t.bend, t.bendVel] = springStep(t.bend, t.bendVel, clamp(bendGoal, -0.9, 1.7), finger ? omega : mech.omegaFlex * (1 + lands), finger ? 1 : mix(mech.zetaFlex, 1, lands), dt)
  const tiltGoal = held ? foldTilt(t.grip, aspect, mech, t.theta, drag) : foldTilt(t.grip, aspect, mech, t.theta, null) * 0.5
  ;[t.tilt, t.tiltVel] = springStep(t.tilt, t.tiltVel, tiltGoal, 14, 1, dt)
  return {
    still: Math.abs(t.thetaVel) < 0.02 && Math.abs(t.bendVel) < 0.02 && Math.abs(t.tiltVel) < 0.02 && Math.abs(t.theta - goal) < 0.0015,
    settled: Math.abs(t.theta - goal) < 2e-4 && Math.abs(t.bend) < 1.5e-4 && Math.abs(t.thetaVel) < 0.01 && Math.abs(t.bendVel) < 0.01 && Math.abs(t.tiltVel) < 0.02,
  }
}
// A click, or a book that turns its own pages: a hand lifts the page this far
// in this time and lets go. Where its hand is, `clock` seconds in.
export const LIFT_SECONDS = 0.3
export const liftGoal = (clock) => PI * 0.62 * smoothstep(0, LIFT_SECONDS, clock)

// A page that comes down beside a book which is still moving over needs the
// room that book lies in. In a wide window there is enough for both; in a
// narrow one the page would come down past the window's edge. So it comes down
// only as far as its outer edge is inside, and the rest of the way as the book
// clears it. Answers that angle: PI (or 0, falling back) once there is room.
// place: where the book is, lies: where it will lie. (A page that reaches past
// the edge even then may do so on its way as well.)
// room: { left, right, distance }, from the middle of the window to its edges
// in page widths, and how far away the eye is.
// It has lost its speed by the time it is there (landingBrake, for its spring),
// or it would swing past that angle and come up again.
export const landingBrake = (omega, speed, left) => (speed > 0 ? clamp(speed / Math.max(1e-3, left), omega, 40) : omega)
const LANDING_STEPS = 12
export function landingAngle(leaf, layout, grip, on, place, lies, room) {
  const down = on ? -leaf.side : leaf.side, flat = on ? PI : 0, p = [0, 0, 0], mech = layout.mechanicsFor(leaf.leafIndex)
  // How far towards that edge it reaches, in the shape it has in the air (stepLeaf).
  const reach = (theta, center) => {
    const pose = heldPose(leaf, layout, grip, 0, theta, -0.55 * restingBend(theta, mech))
    let far = -Infinity
    for (const y of [layout.aspect / 2, -layout.aspect / 2]) {
      leafPoint(pose, 1, y, p)
      far = Math.max(far, down * (p[0] - center) / (1 - p[2] / room.distance))
    }
    return far
  }
  const angle = (i) => mix(PI / 2, flat, i / LANDING_STEPS), edge = (down < 0 ? room.left : room.right) + 0.02
  // What there is left at an angle; less than nothing: too far.
  const left = (i) => Math.max(edge, reach(angle(i), lies) + 0.08) - reach(angle(i), place)
  let before = left(0)
  for (let i = 1; i <= LANDING_STEPS; i++) {
    const now = left(i)
    if (now < 0) return angle(i - 1 + clamp(before / (before - now)))
    before = now
  }
  return flat
}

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
/* Shadows                                                             */
/* ------------------------------------------------------------------ */

// The light a turning leaf keeps from the paper and the table under it comes
// from two places: the key light, a soft box of a certain size, and the room,
// from all round. Each is taken as a number of rays spread evenly over it, and
// a point is as dark as the share of them the leaf stops. So a shadow has the
// leaf's own shape, clear where the paper touches and softer the higher it is
// lifted, as a ray tracer draws it (scripts/shadow-reference).
// The numbers divide 255, so that every ray adds a whole level to the mask. The
// key's rays are followed twice, down to the pages and down to the table.
export const KEY_RAYS = 51, ROOM_RAYS = 51
// Half the soft box as seen from the table, in radians: the setting "Shadow
// softness" from a window's sun to an overcast one.
export const softBox = (softness) => 0.02 + 0.2 * softness
// Rays as [x, y] pairs: how far each carries a point sideways for every unit
// that point stands above the ground, the key's first.
export function lightRays(direction, radius) {
  const rays = new Float32Array((KEY_RAYS + ROOM_RAYS) * 2), [x, y, z] = direction
  // Two directions across the key's, to lay its disc out in.
  const l = Math.hypot(x, y), a = l > 1e-4 ? [-y / l, x / l, 0] : [1, 0, 0]
  const b = [y * a[2] - z * a[1], z * a[0] - x * a[2], x * a[1] - y * a[0]]
  const spiral = (i, n) => { const r = Math.sqrt((i + 0.5) / n), t = i * 2.399963229728653; return [r * Math.cos(t), r * Math.sin(t)] }
  for (let i = 0; i < KEY_RAYS; i++) {
    const [u, v] = spiral(i, KEY_RAYS).map((c) => c * radius)
    const dz = Math.max(0.12, z + u * a[2] + v * b[2])
    rays[i * 2] = -(x + u * a[0] + v * b[0]) / dz; rays[i * 2 + 1] = -(y + u * a[1] + v * b[1]) / dz
  }
  // The room is as bright everywhere: a ray counts for the cosine it falls at.
  for (let i = 0; i < ROOM_RAYS; i++) {
    const [u, v] = spiral(i, ROOM_RAYS), up = Math.sqrt(1 - u * u - v * v), k = (KEY_RAYS + i) * 2
    rays[k] = u / up; rays[k + 1] = v / up
  }
  return rays
}
// The part of the ground a leaf's shadow can fall on, spine at x = 0: a leaf
// is one page width long, so it reaches as far as its longest ray throws a
// point of it (and a little further, where the room's shadow ends).
const FIELD_MARGIN = 0.3
export function shadowField(rays, aspect) {
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0
  for (let i = 0; i < KEY_RAYS; i++) { const x = rays[i * 2], y = rays[i * 2 + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const far = (v) => Math.min(1.7, v)
  const left = Math.hypot(1, far(-x0)) + FIELD_MARGIN, right = Math.hypot(1, far(x1)) + FIELD_MARGIN
  const below = aspect / 2 + far(-y0) + FIELD_MARGIN, above = aspect / 2 + far(y1) + FIELD_MARGIN
  return { min: [-left, -below], size: [left + right, below + above] }
}
// The table lies this far under the last leaf (page widths), so that even one
// sheet of white paper stands out from a white page.
export const TABLE = 0.02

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
// rise: how far above the middle of the page it looks (bookLayout's riseFor),
// but never so far that the page's foot would leave the stage.
// Half the height the stage shows on the table, in page widths, where the book is
// framed: the whole of it, with a margin round it.
export function stageReach({ stageWidth, stageHeight, aspect, single = false, fold = false }) {
  // Folded (bookLayout's fold), one page and the roll beside it.
  const halfBookW = single ? 0.68 : fold ? 0.6 : 1.12, halfBookH = aspect / 2 * 1.1 + 0.02
  return Math.max(halfBookH, halfBookW / (stageWidth / Math.max(1, stageHeight)))
}
export function bookCamera({ stageWidth, stageHeight, aspect, center = 0, rise = 0, tilt = 0, fov = 32, overscan = null, overscanX = 0, overscanY = 0, single = false, fold = false, zoom = null, reach = 0 }) {
  const o = overscan || { left: overscanX, right: overscanX, top: overscanY, bottom: overscanY }
  const ratio = stageWidth / Math.max(1, stageHeight)
  const halfH = reach || stageReach({ stageWidth, stageHeight, aspect, single, fold })
  const fovy = fov * PI / 180
  const distance = halfH / Math.tan(fovy / 2)
  const angle = tilt * PI / 180
  const up = Math.min(rise, Math.max(0, halfH - aspect / 2))
  const target = [single ? 0.5 : center, up, 0]
  const eye = [target[0], up - distance * Math.sin(angle), distance * Math.cos(angle)]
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
    const pose = stackPose({ side: stack.side, aspect, mech, rise: stack.rise, base: stack.base, lies: stack.lies })
    let z = stack.top, point = rayAtHeight(ray, z)
    const p = [0, 0, 0]
    for (let i = 0; i < (stack.lies ? 8 : 3) && point; i++) {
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

// lip: how far the leaf goes on beyond the spine, down under the page beside it
// (up to LEAF_LIP). A folded book is seen from its right, and there two edges that
// only meet leave a hair open, in which the sheets behind show as a dark line.
export const LEAF_LIP = 0.0025
export function fillLeaf(grid, pose, lip = 0) {
  const { columns, rows, vertices } = grid
  const p = [0, 0, 0], n = [0, 0, 0], aspect = pose.aspect
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    const s = lip ? columnAt(Math.max(0, c - 1), columns - 1) : columnAt(c, columns), v = r / rows, i = (r * (columns + 1) + c) * 8
    leafPoint(pose, lip && !c ? -lip : s, (v - 0.5) * aspect, p, n)
    if (lip && !c) p[2] -= 4 * lip
    vertices[i] = p[0]; vertices[i + 1] = p[1]; vertices[i + 2] = p[2]
    vertices[i + 3] = n[0]; vertices[i + 4] = n[1]; vertices[i + 5] = n[2]
    vertices[i + 6] = s; vertices[i + 7] = v
  }
  return grid
}

// A French-folded leaf (publication.plies 2) is two plies, joined at the fold and in the
// binding. Lying, they lie on each other. On its way over the leaf is bent, and the
// inner ply, which has the shorter way, comes away from the outer one: by PLY_GAP page
// widths at most, 3 mm on OFF SCREEN, a function of the leaf's own pose. Where a hand
// holds it (grip) they are pressed together. The same shape as in the piece that shows
// how that brochure is made (print-fold-model.js, bulges).
export const PLY_GAP = 0.024
export const plyGap = ({ theta, grip }) => ({ most: PLY_GAP * Math.sin(theta), grip })
const gapAt = ({ most, grip }, s, y) => most * (1 - (1 - clamp((1 - s) / 0.2)) ** 2) * smoothstep(0, 0.35, s) * (1 - Math.exp(-((s - grip[0]) ** 2 + (y - grip[1]) ** 2) / 0.05))
// One ply of the leaf in `base` (fillLeaf): side 1 the one whose face started up, -1 the
// other. At the fold the two are one line.
export function fillPly(grid, base, pose, side) {
  const { columns, rows } = base, v = grid.vertices, b = base.vertices, w = columns + 1, gap = plyGap(pose), aspect = pose.aspect
  const g = (r, c) => gapAt(gap, b[(r * w + c) * 8 + 6], (r / rows - 0.5) * aspect) * side / 2
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    const i = (r * w + c) * 8, off = g(r, c); let x = b[i + 3], y = b[i + 4], z = b[i + 5]
    v[i] = b[i] + x * off; v[i + 1] = b[i + 1] + y * off; v[i + 2] = b[i + 2] + z * off
    // it leans as far as that grows, across the page and up it
    for (const [p, q, d] of [[Math.max(c - 1, 0), Math.min(c + 1, columns), 0], [Math.max(r - 1, 0), Math.min(r + 1, rows), 1]]) {
      const j = (d ? p * w + c : r * w + p) * 8, k = (d ? q * w + c : r * w + q) * 8, tx = b[k] - b[j], ty = b[k + 1] - b[j + 1], tz = b[k + 2] - b[j + 2], grows = (d ? g(q, c) - g(p, c) : g(r, q) - g(r, p)) / (tx * tx + ty * ty + tz * tz || 1)
      x -= tx * grows; y -= ty * grows; z -= tz * grows
    }
    const l = Math.hypot(x, y, z) || 1
    v[i + 3] = x / l; v[i + 4] = y / l; v[i + 5] = z / l; v[i + 6] = b[i + 6]; v[i + 7] = b[i + 7]
  }
  return grid
}

// The three outward faces of a stack block: fore-edge, foot and head. Their
// material coordinates hold (position along the edge, height in leaves).
// lap: so far they begin under the top page (page widths), whose own edge
// fades within its last pixel: else what lies behind shows there as a line.
// (Two more along the edge: edgeFragment leaves it out where the face behind
// it is not to be seen. And up it goes on above 1: surfaceVertex.)
export function stackEdges(pose, top, leaves, { columns = 40, lap = 0 } = {}) {
  const verts = [], idx = []
  const p = [0, 0, 0], aspect = pose.aspect, side = pose.side
  // Winding is generated for a right-hand stack; the renderer flips the
  // front-face rule for the mirrored left-hand one.
  const quadStrip = (points, normal, under = null) => {
    const start = verts.length / 8
    points.forEach(([x, y, z, along], i) => {
      const low = z - lap * 0.1 // (a hair under the page, so that never the two are at one height)
      if (under) verts.push(under[i][0], under[i][1], under[i][2] - lap * 0.1, ...normal, along + 2, 1 + lap, x, y, low, ...normal, along + 2, 1)
      else verts.push(x, y, low, ...normal, along, 1, x, y, 0, ...normal, along, 0)
      if (i > 0) { const a = start + (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    })
  }
  for (const [edgeY, ny] of [[-aspect / 2, -1], [aspect / 2, 1]]) {
    const points = []
    for (let c = 0; c <= columns; c++) { const s = c / columns; leafPoint(pose, s, edgeY, p); points.push([p[0], p[1], p[2], s]) }
    if (ny > 0) points.reverse()
    if (lap) quadStrip(points, [0, ny, 0], points.map(([x, y, z]) => [x, y - ny * lap, z]))
    quadStrip(points, [0, ny, 0])
  }
  const fore = []
  for (let r = 0; r <= 4; r++) { const v = r / 4; leafPoint(pose, 1, (v - 0.5) * aspect, p); fore.push([p[0], p[1], p[2], v]) }
  if (lap) quadStrip(fore, [side, 0, 0], fore.map(([, , , v]) => { leafPoint(pose, 1 - lap, (v - 0.5) * aspect, p); return [p[0], p[1], p[2]] }))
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

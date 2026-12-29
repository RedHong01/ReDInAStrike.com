// The hanging print scenes: name badges hung on cords through eyelets, or on
// a lanyard and a metal clip (after the reference photographs Red gave on 13
// December 2026), and the two pole banners on a street pole. Each scene
// builds its meshes once, owns its physics, and hands the renderer a list of
// draws every frame. Millimetres throughout; the page is the wall at z = 0
// and the drawer's ink rule above a stage is the line everything hangs from.
import {
  MeshBuilder, slabMesh, latheMesh, ringProfile, roundedBoxMesh, cylinderMesh, sphereMesh, appendTransformed,
  tubeMesh, fillTube, ribbonMesh, fillRibbon, gridMesh, spanPoints, bezierPoints,
  HangWorld, RigidBody, Membrane, quatAxisAngle, quatIdentity, quatRotate, quatConjugate, quatMultiply, mat4FromPose, mat4Multiply, wrapAngle,
  add, sub, scale, dot, cross, length, normalize, lerp3, clamp, mix,
} from "./print-hang-model.js"

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
const IDENTITY3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1])
const linear = (srgb) => srgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
const normalMatrix = (q) => {
  const m = mat4FromPose(q, [0, 0, 0])
  return new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]])
}

// A studio key from the upper left, just off the axis, as in the references:
// the shadows of the badges fall a little down and right, softly.
// Its centre is near the camera's axis, so the badges' soft shadows sit
// close behind them even though they hang well clear of the wall.
export const STUDIO = {
  direction: normalize([-0.13, 0.21, 1]),
  key: 0.58,
  ambient: 0.53,
  exposure: 1,
}

/* ---------------- materials ---------------- */
// Card stock for the badge (print-mockup-data.js "card", a heavy uncoated
// sheet); eyelets in dark nickel; the clip in satin nickel; black braided
// polyester cord and woven polyester webbing; black powder-coated steel for
// the pole; knitted polyester for the banners.
const MATERIALS = {
  cardPrint: { type: 0, base: [0.995, 0.99, 0.975], rough: 0.72, sheen: 0.5, grain: 0.4, inkBlack: 0.008 },
  cardEdge: { type: 1, base: linear([0.93, 0.925, 0.91]), rough: 0.8, sheen: 0.4 },
  eyelet: { type: 2, base: [0.1, 0.1, 0.105], rough: 0.32, metal: 1 },
  clip: { type: 2, base: [0.56, 0.555, 0.545], rough: 0.27, metal: 1 },
  cord: { type: 4, base: [0.008, 0.008, 0.009], rough: 0.5, sheen: 0.05, size: [2 * Math.PI * 1.4, 1] },
  strap: { type: 5, base: [0.009, 0.009, 0.01], rough: 0.62, sheen: 0.025 },
  powder: { type: 3, base: [0.011, 0.011, 0.012], rough: 0.42 },
  bolt: { type: 3, base: [0.01, 0.01, 0.011], rough: 0.36 },
  fabric: { type: 6, base: [0.975, 0.973, 0.968], rough: 0.78, sheen: 0.4, inkBlack: 0.006 },
}

/* ---------------- the badge ---------------- */
// 6 × 9 in (Red's final, 13 Dec 2026), a 1 mm card with 4 mm corners.
export const BADGE = { width: 152.4, height: 228.6, thickness: 1, radius: 4 }
const EYELET = { x: BADGE.width / 2 - 17, y: BADGE.height / 2 - 10.5, inner: 2.5, barrel: 2.6, flange: 5.4, washer: 5, rise: 0.9 }
const CORD = { radius: 1.4 }
const STRAP = { width: 15, thickness: 1.1 }
// The clip: a satin-nickel badge clip (a jaw over the card's top edge, a dome
// rivet, side lugs and a crimp that holds the strap's ends).
const CLIP = { width: 14, jaw: 10, plate: 26, crimp: [15.6, 6, 3.4], top: BADGE.height / 2 + 22.8 }

// A rolled grommet in section: the barrel's inside up to the lip, then the
// flange domed over from the hole to its outer edge, down onto the card.
function grommetProfile(inner, outer, base, rise, depth, side) {
  const z0 = base + side * rise * 0.42, b = rise * 0.58, a = (outer - inner) / 2, cr = inner + a
  const points = [[inner, depth, -1, 0], [inner, z0, -1, 0]]
  for (let k = 0; k <= 16; k++) {
    const phi = Math.PI - k / 16 * Math.PI
    const nr = Math.cos(phi) / a, nz = side * Math.sin(phi) / b, l = Math.hypot(nr, nz)
    points.push([cr + a * Math.cos(phi), z0 + side * b * Math.sin(phi), nr / l, nz / l])
  }
  points.push([outer, base, 1, 0])
  return side > 0 ? points : points.reverse()
}

function eyeletMesh() {
  const m = new MeshBuilder(), t = BADGE.thickness / 2, e = EYELET
  for (const x of [-e.x, e.x]) {
    const parts = [
      grommetProfile(e.inner, e.flange, t, e.rise, -t, 1),
      grommetProfile(e.inner, e.washer, -t, e.rise * 0.7, t, -1),
    ]
    for (const profile of parts) appendTransformed(m, latheMesh(profile, 36, new MeshBuilder(), "ring").build(), "metal", { basis: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], offset: [x, e.y, 0] })
  }
  return m.build()
}

// The knot that keeps a cord in its eyelet, behind the card.
function knotMesh(side) {
  const m = new MeshBuilder(), e = EYELET
  for (const x of [-e.x, e.x]) sphereMesh({ radius: 2.1, centre: [x, e.y + 1.1, -side * (BADGE.thickness / 2 + 2.6)], stretch: [1.35, 1.1, 0.95], builder: m, name: "knot", segments: 20 })
  return m.build()
}

function clipMesh() {
  const m = new MeshBuilder(), t = BADGE.thickness / 2, H = BADGE.height / 2, c = CLIP
  const place = (mesh, offset) => appendTransformed(m, mesh, "metal", { basis: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], offset })
  const bottom = H - c.jaw, top = bottom + c.plate
  // One plate down each face, gripping the card's top edge; the spring
  // between them above the edge; a turned lip at the foot of each plate.
  for (const side of [1, -1]) {
    place(roundedBoxMesh([c.width, c.plate, 0.8], 0.38, 3, new MeshBuilder(), "b").build(), [0, (bottom + top) / 2, side * (t + 0.42)])
    place(roundedBoxMesh([c.width, 2.4, 1.5], 0.6, 3, new MeshBuilder(), "b").build(), [0, bottom + 1.2, side * (t + 0.75)])
  }
  place(roundedBoxMesh([c.width - 0.6, top - H - 1.4, BADGE.thickness + 1.5], 0.6, 3, new MeshBuilder(), "b").build(), [0, (H + 1.4 + top) / 2, 0])
  const dome = []
  // A flattened dome: an ellipse 3.3 mm across and 1.35 mm high.
  for (let k = 0; k <= 8; k++) {
    const a = k / 8 * Math.PI / 2, nr = Math.cos(a) * 1.35, nz = Math.sin(a) * 3.3, l = Math.hypot(nr, nz)
    dome.push([3.3 * Math.cos(a), 1.35 * Math.sin(a), nr / l, nz / l])
  }
  dome.unshift([3.45, -0.05, 1, 0])
  for (const side of [1, -1]) {
    const mesh = latheMesh(dome, 32, new MeshBuilder(), "dome").build()
    appendTransformed(m, mesh, "metal", { basis: [[1, 0, 0], [0, side, 0], [0, 0, side]], offset: [0, H + 8.4, side * (t + 0.82)] })
  }
  // Side lugs at the top of the plates, and the crimp over the strap's ends.
  for (const side of [-1, 1]) cylinderMesh({ radius: 1.5, from: side * 6.8, to: side * 8.7, axis: "x", centre: [0, top - 2.2, 0], fillet: 0.5, segments: 20, builder: m, name: "metal" })
  place(roundedBoxMesh(c.crimp, 1, 4, new MeshBuilder(), "b").build(), [0, c.top - c.crimp[1] / 2, 0])
  return m.build()
}

// What casts the shadows of the thin parts: a flat strip along a cord or a strap,
// as wide as it is, and a plain box for the clip. Seen from the light they are the
// same, and they are drawn once for every one of its rays. (The eyelets lie on
// the card and throw nothing past it.)
function stripMesh(rings) {
  const indices = []
  for (let i = 0; i < rings - 1; i++) indices.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2)
  return { vertices: new Float32Array(rings * 2 * 8), indices: new Uint32Array(indices), rings }
}
// half: half the strip's width; sides: which way it lies at each point (none: flat
// to the wall, as a round cord looks from anywhere).
function fillStrip(mesh, points, half, sides = null) {
  const last = Math.min(mesh.rings, points.length) - 1
  for (let i = 0; i < mesh.rings; i++) {
    const at = Math.min(i, last), p = points[at], t = sub(points[Math.min(last, at + 1)], points[Math.max(0, at - 1)])
    const l = Math.hypot(t[0], t[1]) || 1, side = sides ? sides[at] : [t[1] / l, -t[0] / l, 0]
    for (const [k, s] of [[0, -half], [1, half]]) mesh.vertices.set([p[0] + side[0] * s, p[1] + side[1] * s, p[2] + side[2] * s], (i * 2 + k) * 8)
  }
  return mesh
}
function boxMesh(x, y0, y1, z) {
  const corners = [-1, 1].flatMap((sz) => [[-x, y0], [x, y0], [x, y1], [-x, y1]].map(([px, py]) => [px, py, sz * z]))
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
  return { vertices: new Float32Array(corners.flatMap((c) => [...c, 0, 0, 1, 0, 0])), indices: new Uint32Array(faces.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])) }
}

function badgeArt(art, renderer) {
  return { front: renderer.texture(art.front), back: renderer.texture(art.back) }
}

// Two badges, the front and the back of one design, hung side by side from
// the rule: on two cords each (eyelets at both top corners) or on a lanyard
// strap and a clip at the top centre.
export function badgeScene({ hardware = "cord", art, renderer }) {
  const W = BADGE.width, H = BADGE.height, T = BADGE.thickness
  // The badges hang 110 mm in front of the wall: clear enough to turn all
  // the way round without touching it.
  const zB = 110, ruleY = 0, anchorY = 9, top = -112
  const gap = 42
  const cord = hardware === "cord"
  const world = new HangWorld({ wall: 0, substeps: 16, restitution: 0.2 })
  const textures = badgeArt(art, renderer)
  // The entrance (Red, 13 Dec: 「我希望这个section在用户刚画滑到这里的时候，这些名牌可以都甩下来，也就是在刚滑倒这里的时候最开始是不出现的」):
  // the badges wait above the rule, out of sight, their cords and straps
  // slack and running up past the rule to anchors HIGH above it; dropped,
  // they fall out from under the rule, are caught by their hangers with a
  // small bounce, and swing and twirl to rest. At rest each hanger is handed
  // back to its anchor at the rule, straight above, so the picture does not
  // change and a turn by hand swings as before.
  const HIGH = anchorY + 600, RISE = 420
  const fling = cord
    ? [{ delay: 0, dx: -18, vx: 150, yaw: 0.22, spin: -1.1 }, { delay: 0.16, dx: 22, vx: -130, yaw: -0.2, spin: 0.9 }]
    : [{ delay: 0.06, dx: -12, vx: 170, yaw: 0.55, spin: 2.2 }, { delay: 0.22, dx: 14, vx: -150, yaw: -0.5, spin: -2 }]
  const meshes = {
    card: renderer.mesh(slabMesh({ width: W, height: H, thickness: T, radius: BADGE.radius })),
    hardware: renderer.mesh(cord ? eyeletMesh() : clipMesh()),
    clipShade: cord ? null : renderer.mesh(boxMesh(CLIP.width / 2, H / 2 - CLIP.jaw, CLIP.top, T / 2 + 1.2)),
  }
  const mass = 30
  const inertia = [mass * (H * H + T * T) / 12, mass * (W * W + T * T) / 12, mass * (W * W + H * H) / 12]
  const badges = [1, -1].map((side, index) => {
    const centre = [(index ? 1 : -1) * (W / 2 + gap / 2), top - H / 2, zB]
    // A badge showing its back is the same badge turned about the vertical.
    const q = side > 0 ? quatIdentity() : quatAxisAngle([0, 1, 0], Math.PI)
    const body = world.add(new RigidBody({ mass, inertia, position: centre, orientation: q }))
    body.drag = { edge: 0.8, face: 4.5, tilt: 4.5, turn: 2.2, roll: 1.2 }
    const badge = { side, body, hangers: [], ropes: [], knots: cord ? renderer.mesh(knotMesh(side)) : null, fling: fling[index], state: "rest" }
    if (cord) {
      for (const x of [-EYELET.x, EYELET.x]) {
        const local = [x, EYELET.y + EYELET.inner - CORD.radius, 0]
        const rest = body.toWorld(local)
        // The rope hangs plumb at rest: its anchor is straight above the
        // point the cord bears on. It is drawn from just in front of the card.
        const anchor = [rest[0], anchorY, rest[2]]
        const span = length(sub(anchor, rest))
        const rope = { body, local, anchor, length: span, rule: { anchor, length: span }, high: { anchor: [rest[0], HIGH, rest[2]], length: HIGH - rest[1] } }
        world.ropes.push(rope)
        const mesh = tubeMesh(47, 12)
        const drawn = [rest[0], anchorY, zB + T / 2 + EYELET.rise + CORD.radius]
        badge.ropes.push(rope)
        const strip = stripMesh(47)
        badge.hangers.push({ x, local, anchor: drawn, length: span, mesh, handle: renderer.mesh(mesh, true), strip, shade: renderer.mesh(strip, true), rule: { anchor: drawn, length: span }, high: { anchor: [drawn[0], HIGH, drawn[2]], length: HIGH - rest[1] } })
      }
    } else {
      const local = [0, CLIP.top, 0]
      const rest = body.toWorld(local)
      const anchor = [rest[0], anchorY, zB]
      const span = length(sub(anchor, rest))
      const rope = { body, local, anchor, length: span, rule: { anchor, length: span }, high: { anchor: [rest[0], HIGH, zB], length: HIGH - rest[1] } }
      world.ropes.push(rope)
      badge.ropes.push(rope)
      // A lanyard twists easily: turned, the badge comes back slowly.
      world.twists.push({ body, stiffness: 4.7e5, damping: 4e4 })
      const mesh = ribbonMesh(35), strip = stripMesh(35)
      badge.hangers.push({ local, anchor, length: span, mesh, handle: renderer.mesh(mesh, true), strip, shade: renderer.mesh(strip, true), rule: { anchor, length: span }, high: { anchor: [rest[0], HIGH, zB], length: HIGH - rest[1] } })
    }
    const corners = []
    for (const x of [-W / 2, W / 2]) for (const y of [-H / 2, H / 2]) for (const z of [-T / 2, T / 2]) corners.push([x, y, z])
    world.contacts.push({ body, points: corners })
    return badge
  })
  world.spacing.push({ a: badges[0].body, b: badges[1].body, gap: W + 6 })

  // Composition: the rule at the top, both badges and room for their shadow.
  const bounds = { left: -(W + gap / 2) - 30, right: W + gap / 2 + 30, top: ruleY, bottom: top - H - 46 }

  // The light's offset on the card, in each card's own millimetres, for the
  // contact shading of the parts lying on it.
  const shadowOffset = (side) => {
    const l = STUDIO.direction
    const away = [-l[0] / l[2] * 0.9, -l[1] / l[2] * 0.9]
    return side > 0 ? away : [-away[0], away[1]]
  }

  const points = []
  function cordPoints(badge, hanger) {
    const b = badge.body, e = EYELET, s = badge.side
    // In the card's frame: the cord comes down in front of the visible face,
    // turns over the eyelet's top rim into the hole and runs through it.
    const front = s * (T / 2 + e.rise + CORD.radius)
    const bend = 1.45
    const local = (p) => b.toWorld(p)
    const yTop = e.y + e.inner - CORD.radius
    const entry = local([hanger.x, yTop + bend, front])
    const down = quatRotate(b.q, [0, -1, 0])
    const anchor = hanger.anchor
    const free = Math.max(0, hanger.length - bend * 2)
    const chord = length(sub(entry, anchor))
    // The cord runs on straight up past the rule, out of any view.
    points.length = 0
    points.push([anchor[0], anchor[1] + 4000, anchor[2]])
    if (chord >= free - 0.01) {
      // Taut: straight from the rule, easing into the card's own down.
      bezierPoints(anchor, scale(normalize(sub(entry, anchor)), chord * 0.45), entry, scale(down, Math.min(14, chord * 0.3)), 30, points)
    } else {
      // Slack (the badge lifted): it sags, then eases into the eyelet.
      const sag = spanPoints(anchor, entry, free, 30)
      const k = 24, from = sag[k]
      const tangent = normalize(sub(sag[k], sag[k - 1]))
      points.push(...sag.slice(0, k))
      // (bezierPoints appends the rest.)
      bezierPoints(from, scale(tangent, length(sub(entry, from)) * 0.4), entry, scale(down, Math.min(12, length(sub(entry, from)) * 0.5)), 30 - k, points)
    }
    // Over the rim and through.
    for (let k = 1; k <= 8; k++) {
      const a = k / 8 * Math.PI / 2
      points.push(local([hanger.x, yTop + bend * (1 - Math.sin(a)), s * (T / 2 + e.rise + CORD.radius - bend * (1 - Math.cos(a)))]))
    }
    const through = s * (T / 2 + e.rise + CORD.radius - bend)
    for (let k = 1; k <= 7; k++) points.push(local([hanger.x, yTop, mix(through, -s * (T / 2 + 2.4), k / 7)]))
    return points
  }

  const sides = []
  function strapPoints(badge, hanger) {
    const b = badge.body
    const end = b.toWorld([0, CLIP.top - 3, 0])
    const up = quatRotate(b.q, [0, 1, 0])
    const anchor = hanger.anchor
    const free = hanger.length
    const chord = length(sub(end, anchor))
    points.length = 0
    points.push([anchor[0], anchor[1] + 4000, anchor[2]])
    if (chord >= free - 0.01) {
      bezierPoints(anchor, scale(normalize(sub(end, anchor)), chord * 0.4), end, scale(up, -Math.min(18, chord * 0.3)), 34, points)
    } else {
      const sag = spanPoints(anchor, end, free, 34)
      const k = 26, from = sag[k]
      points.push(...sag.slice(0, k))
      bezierPoints(from, scale(normalize(sub(sag[k], sag[k - 1])), length(sub(end, from)) * 0.4), end, scale(up, -Math.min(14, length(sub(end, from)) * 0.5)), 34 - k, points)
    }
    // The strap's width turns from the rule's direction to the clip's,
    // through every turn the badge has been given (b.twist), most of it low
    // down where the strap is free to twist.
    const twist = b.twist || 0
    sides.length = 0
    for (let k = 0; k < points.length; k++) {
      const a = twist * (k / (points.length - 1)) ** 2
      sides.push([Math.cos(a), 0, -Math.sin(a)])
    }
    return points
  }

  function draws() {
    const list = []
    for (const badge of badges) {
      const b = badge.body
      const model = mat4FromPose(b.q, b.x), normal = normalMatrix(b.q)
      const s = badge.side
      const holes = cord ? [-EYELET.x, EYELET.y, EYELET.x, EYELET.y] : null
      const [ox, oy] = shadowOffset(s)
      const ring = cord ? [EYELET.flange + 0.15, 0.22, ox, oy] : null
      const jaw = cord ? null : [-CLIP.width / 2 + ox, CLIP.width / 2 + ox, BADGE.height / 2 - CLIP.jaw + oy, BADGE.height / 2 + oy]
      const print = (art, flipU, part) => ({
        handle: meshes.card, part, model, normal, cast: part === "front", clip: "rule",
        material: { ...MATERIALS.cardPrint, art, flipU, size: [W, H], holes, holeRadius: cord ? EYELET.barrel : 0, ringShade: ring, contact: jaw, contactShade: jaw ? 0.3 : 0 },
      })
      // The front art on the front face, the back art on the back face; seen
      // from behind, the back face's u runs the other way.
      list.push(print(textures.front, false, "front"))
      list.push(print(textures.back, true, "back"))
      list.push({ handle: meshes.card, part: "edge", model, normal, clip: "rule", material: { ...MATERIALS.cardEdge, holes, holeRadius: cord ? EYELET.barrel : 0 } })
      list.push({ handle: meshes.hardware, model, normal, clip: "rule", material: cord ? { ...MATERIALS.eyelet, holes, holeRadius: EYELET.inner } : MATERIALS.clip })
      if (meshes.clipShade) list.push({ handle: meshes.clipShade, model, normal, cast: true, visible: false })
      if (badge.knots) list.push({ handle: badge.knots, model, normal, clip: "rule", material: MATERIALS.cord })
      for (const hanger of badge.hangers) {
        if (cord) {
          fillTube(hanger.mesh, cordPoints(badge, hanger), CORD.radius, [0, 0, 1])
          renderer.update(hanger.handle, hanger.mesh)
          renderer.update(hanger.shade, fillStrip(hanger.strip, points, CORD.radius))
          list.push({ handle: hanger.handle, model: IDENTITY, normal: IDENTITY3, clip: "rule", material: MATERIALS.cord })
        } else {
          strapPoints(badge, hanger)
          fillRibbon(hanger.mesh, points, sides, STRAP.width, STRAP.thickness)
          renderer.update(hanger.handle, hanger.mesh)
          renderer.update(hanger.shade, fillStrip(hanger.strip, points, STRAP.width / 2, sides))
          list.push({ handle: hanger.handle, model: IDENTITY, normal: IDENTITY3, clip: "rule", material: MATERIALS.strap })
        }
        list.push({ handle: hanger.shade, model: IDENTITY, normal: IDENTITY3, cast: true, visible: false })
      }
    }
    return list
  }

  // The ray against each card's two faces, in the card's own frame.
  function pick(ray) {
    let best = null
    for (const badge of badges) {
      const b = badge.body, inv = quatConjugate(b.q)
      const o = quatRotate(inv, sub(ray.origin, b.x)), d = quatRotate(inv, ray.direction)
      for (const z of [T / 2, -T / 2]) {
        if (Math.abs(d[2]) < 1e-6) continue
        const t = (z - o[2]) / d[2]
        if (t <= 0 || (best && t >= best.t)) continue
        const p = add(o, scale(d, t))
        // A little slack around the card, and the hardware above it counts.
        const inX = Math.abs(p[0]) <= W / 2 + 4, inY = p[1] >= -H / 2 - 4 && p[1] <= H / 2 + (cord ? 4 : 22)
        if (inX && inY) best = { t, badge, local: [p[0], Math.min(p[1], H / 2), 0], world: add(ray.origin, scale(ray.direction, t)) }
      }
    }
    return best
  }

  let held = null
  const turnLimit = cord ? 1.2 : Infinity
  // Hangers on their anchors at the rule or HIGH above it.
  const hangFrom = (badge, which) => {
    for (const rope of badge.ropes) Object.assign(rope, rope[which], { taut: which === "rule" })
    for (const hanger of badge.hangers) Object.assign(hanger, hanger[which])
  }
  let clock = 0
  const entrance = {
    // Up above the rule, out of sight, still.
    hold() {
      for (const badge of badges) {
        const b = badge.body, f = badge.fling
        b.snapToRest()
        hangFrom(badge, "high")
        b.x = add(b.rest.x, [f.dx, RISE, 0])
        b.q = quatMultiply(quatAxisAngle([0, 1, 0], f.yaw), b.rest.q)
        b.twist = f.yaw
        b.asleep = true
        badge.state = "held"
      }
    },
    // Let go: each falls after its own short delay, flung a little sideways
    // and turning.
    drop() {
      clock = 0
      for (const badge of badges) if (badge.state === "held") badge.state = "waiting"
    },
    get state() {
      if (badges.some((b) => b.state === "held")) return "held"
      if (badges.some((b) => b.state === "waiting" || b.state === "falling")) return "falling"
      return "rest"
    },
  }
  const stepEntrance = (dt) => {
    clock += dt
    for (const badge of badges) {
      const b = badge.body, f = badge.fling
      if (badge.state === "waiting" && clock >= f.delay) {
        b.asleep = false
        b.v = [f.vx, -650, 0]
        b.w = [0, f.spin, 0]
        badge.state = "falling"
      }
      // Come to rest (put back exactly by the world): back on the rule.
      if (badge.state === "falling" && b.asleep) { hangFrom(badge, "rule"); badge.state = "rest" }
    }
  }
  return {
    kind: "badges",
    hardware,
    bounds,
    anchorTop: true,
    zRef: zB,
    distance: 1500,
    light: STUDIO,
    // softBox: half the studio's soft box as seen from the wall (radians). dark: how
    // much of its shadow the page takes on. maskZ: the highest that anything hangs.
    wall: { z: 0, softBox: 0.12, dark: 0.85, maskZ: 220 },
    textures: [textures.front, textures.back],
    world,
    badges,
    get awake() { return world.awake || badges.some((b) => b.state === "waiting") },
    step(dt) {
      const pending = badges.some((b) => b.state === "waiting" || b.state === "falling")
      if (pending) stepEntrance(0)
      const moving = world.step(dt)
      if (pending) stepEntrance(dt)
      return moving || pending
    },
    entrance,
    draws,
    pick,
    // A drag turns the badge it took hold of about the cord or strap it
    // hangs from: across the badge's own width is half a turn. On two cords
    // it turns only so far before the cords would cross; on a lanyard it
    // spins freely and the strap's twist brings it back.
    grab(hit, pointer) {
      const body = hit.badge.body
      for (const badge of badges) world.wake(badge.body)
      held = { badge: hit.badge, x: pointer.x, start: body.twist || 0, perPx: Math.PI / (W * pointer.pxPerMm) }
      world.turn = { body, yaw: held.start, compliance: 4e-10 }
    },
    drag(ray, pointer) {
      if (!held || !world.turn) return
      const yaw = held.start + (pointer.x - held.x) * held.perPx
      world.turn.yaw = Math.max(-turnLimit, Math.min(turnLimit, yaw))
    },
    release() { held = null; world.turn = null },
    // Keyboard: a turn as a flick of the hand would give.
    nudge(direction) {
      for (const badge of badges) { world.wake(badge.body); badge.body.w = add(badge.body.w, [0, direction * (cord ? 2.2 : 5), 0]) }
    },
    rest() { world.turn = null; world.grab = null; held = null; for (const badge of badges) { badge.body.snapToRest(); hangFrom(badge, "rule"); badge.state = "rest" } },
    state() {
      return badges.map((badge) => ({ side: badge.side, x: [...badge.body.x], q: [...badge.body.q], twist: badge.body.twist || 0, asleep: badge.body.asleep, entrance: badge.state }))
    },
    // Where the scene's objects are on the stage (for input over a zoomed
    // view that has run out past the stage): each card's outline.
    outlines(project) {
      return badges.map((badge) => [[-W / 2 - 4, -H / 2 - 4], [W / 2 + 4, -H / 2 - 4], [W / 2 + 4, H / 2 + 24], [-W / 2 - 4, H / 2 + 24]].map(([x, y]) => project(badge.body.toWorld([x, y, 0]))))
    },
  }
}

/* ---------------- the street pole and two banners ---------------- */
// Banners 36 × 72 in (Red's posters, final of 13 Dec 2026), on arms from a
// street pole: clamp collars with two hex bolts each, socket stubs, arms
// ending in ball finials, the fabric's pole pockets wrapped round the arms.
export const BANNER = { width: 914.4, height: 1828.8, inner: 168, sleeve: 17.5, arm: 12.5, pocket: 24 }
// top: where the pole ends, mm above the upper arm: the pole into a collar
// (from, to) and a ball finial on it (radius, sunk into the collar).
const POLE = { radius: 57, collar: [66, 78], socket: [21, 60, 112], finial: 20, top: { neck: 66, collar: [52, 74], ball: 62, sink: 8 } }

function sleeveMesh(x0, x1, yArm, upward, columns = 24) {
  // The fabric leaves the banner at its seam (z 0), eases out to the front
  // of the arm, wraps round it and comes back down behind.
  const m = new MeshBuilder()
  const r = BANNER.sleeve, seam = yArm - upward * BANNER.pocket
  const profile = []
  for (let k = 0; k <= 8; k++) { const t = k / 8, e = t * t * (3 - 2 * t); profile.push([mix(seam, yArm, t), r * e]) }
  for (let k = 1; k <= 24; k++) { const a = k / 24 * Math.PI; profile.push([yArm + upward * r * Math.sin(a), r * Math.cos(a)]) }
  for (let k = 1; k <= 8; k++) { const t = k / 8, e = t * t * (3 - 2 * t); profile.push([mix(yArm, seam, t), -r * (1 - e)]) }
  let along = 0
  const rows = profile.map(([y, z], j) => {
    if (j > 0) along += Math.hypot(y - profile[j - 1][0], z - profile[j - 1][1])
    const prev = profile[Math.max(0, j - 1)], next = profile[Math.min(profile.length - 1, j + 1)]
    const ty = next[0] - prev[0], tz = next[1] - prev[1], l = Math.hypot(ty, tz) || 1
    // Outward, away from the arm: the profile turns round it one way on the
    // top pocket and the other way on the bottom one.
    const n = scale([0, -tz / l, ty / l], upward)
    return Array.from({ length: columns + 1 }, (_, i) => m.vertex([mix(x0, x1, i / columns), y, z], n, [i / columns, along]))
  })
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < columns; i++) m.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i])
  return m.build()
}

function poleMesh() {
  const m = new MeshBuilder(), P = POLE, B = BANNER
  const yArm = B.height / 2 + B.pocket
  // Down under the bottom rule it runs on; at the top it ends in a collar and
  // a ball finial like its arms', 50 mm above the top rule where the
  // composition fills the stage's height (Red, 13 Dec: the top bleeds out
  // too, and the pole ends in a ball there).
  cylinderMesh({ radius: P.radius, from: -9000, to: yArm + P.top.neck, axis: "y", caps: [false, false], segments: 64, builder: m, name: "pole" })
  cylinderMesh({ radius: P.collar[0], from: yArm + P.top.collar[0], to: yArm + P.top.collar[1], axis: "y", fillet: 3, segments: 64, builder: m, name: "hardware" })
  sphereMesh({ radius: P.top.ball, centre: [0, yArm + P.top.collar[1] + P.top.ball - P.top.sink, 0], segments: 48, builder: m, name: "hardware" })
  for (const y of [-yArm, yArm]) {
    cylinderMesh({ radius: P.collar[0], from: y - P.collar[1] / 2, to: y + P.collar[1] / 2, axis: "y", fillet: 3, segments: 64, builder: m, name: "hardware" })
    for (const side of [-1, 1]) {
      cylinderMesh({ radius: P.socket[0], from: side * P.socket[1], to: side * P.socket[2], axis: "x", centre: [0, y, 0], fillet: 2.4, segments: 40, builder: m, name: "hardware" })
      const end = side * (B.inner + B.width + 46)
      cylinderMesh({ radius: B.arm, from: side * (P.socket[2] - 4), to: end, axis: "x", centre: [0, y, 0], caps: [false, false], segments: 32, builder: m, name: "hardware" })
      sphereMesh({ radius: P.finial, centre: [end + side * (P.finial * 0.7), y, 0], stretch: [1.12, 1, 1], segments: 40, builder: m, name: "hardware" })
    }
  }
  return m.build()
}

function boltMesh() {
  const m = new MeshBuilder()
  cylinderMesh({ radius: 6.2, from: 0, to: 5.2, axis: "z", fillet: 1.1, segments: 32, builder: m, name: "bolt" })
  return m.build()
}

export function bannerScene({ art, renderer }) {
  const B = BANNER, P = POLE
  const yArm = B.height / 2 + B.pocket
  const textures = { left: renderer.texture(art.left), right: renderer.texture(art.right) }
  const pole = renderer.mesh(poleMesh())
  const bolt = renderer.mesh(boltMesh())
  const boltModels = [-yArm, yArm].flatMap((y) => [y - 16, y + 16].map((by) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, by, P.collar[0] - 1.2, 1])))
  const banners = [-1, 1].map((side) => {
    const x0 = side < 0 ? -(B.inner + B.width) : B.inner, x1 = x0 + B.width
    const membrane = new Membrane({ columns: 36, rows: 72, width: B.width, height: B.height })
    const mesh = gridMesh(membrane.columns, membrane.rows)
    const dark = side < 0
    const pocket = { ...MATERIALS.fabric, type: 6, base: dark ? [0.006, 0.006, 0.0065] : MATERIALS.fabric.base, size: [B.width, 1], art: null }
    return {
      side, x0, x1, membrane, mesh, handle: renderer.mesh(mesh, true), art: side < 0 ? textures.left : textures.right,
      sleeves: [renderer.mesh(sleeveMesh(x0, x1, yArm, 1)), renderer.mesh(sleeveMesh(x0, x1, -yArm, -1))],
      pocket,
    }
  })
  const fill = (banner) => {
    const { membrane: mb, mesh } = banner, C = mb.columns, R = mb.rows, v = mesh.vertices
    for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) {
      const k = j * (C + 1) + i, o = k * 8
      const w = mb.w[k]
      const wl = mb.w[j * (C + 1) + Math.max(0, i - 1)], wr = mb.w[j * (C + 1) + Math.min(C, i + 1)]
      const wd = mb.w[Math.max(0, j - 1) * (C + 1) + i], wu = mb.w[Math.min(R, j + 1) * (C + 1) + i]
      const dx = (wr - wl) / ((Math.min(C, i + 1) - Math.max(0, i - 1)) * mb.dx), dy = (wu - wd) / ((Math.min(R, j + 1) - Math.max(0, j - 1)) * mb.dy)
      const n = normalize([-dx, -dy, 1])
      v[o] = mix(banner.x0, banner.x1, i / C); v[o + 1] = -B.height / 2 + B.height * j / R; v[o + 2] = w
      v[o + 3] = n[0]; v[o + 4] = n[1]; v[o + 5] = n[2]
      v[o + 6] = i / C; v[o + 7] = j / R
    }
    renderer.update(banner.handle, mesh)
  }
  banners.forEach(fill)

  // Air on a turning banner pushes against its motion, harder further out
  // along the arm: each column's distance from the pole, in the banner's
  // own frame (the pole at x = 0).
  for (const banner of banners) banner.membrane.radius = Float32Array.from({ length: banner.membrane.columns + 1 }, (_, i) => mix(banner.x0, banner.x1, i / banner.membrane.columns))

  const bounds = { left: -(B.inner + B.width + 46 + P.finial * 2 + 40), right: B.inner + B.width + 46 + P.finial * 2 + 40, top: yArm + 140, bottom: -yArm - 140 }
  // The pole and its banners turn together about the pole's axis: a drag
  // turns them (a drag across the stage's half width is about a radian), a
  // flick keeps them turning until friction stops them. The cloth bows
  // against the air as they turn and ripples when they stop.
  // Left alone they turn slowly on their own, a turn in AUTO_TURN seconds,
  // easing in; while the pointer is over the stage (spin.engaged) they slow
  // to a stop under the same friction as a flick, and only a hand turns
  // them (Red, 13 Dec: 「同时我希望这个能够缓慢的旋转，在用户的cursor移动到这个区域内的时候就停止旋转（只allow用户自己拖拽的旋转）」).
  const AUTO_TURN = 48
  const spin = { angle: 0, velocity: 0, target: 0, held: false, x: 0, start: 0, perPx: 0, home: false, engaged: false, auto: true }
  let model = IDENTITY, normal = IDENTITY3
  const pose = () => {
    const q = quatAxisAngle([0, 1, 0], spin.angle)
    model = mat4FromPose(q, [0, 0, 0]); normal = normalMatrix(q)
  }
  const bolts = () => boltModels.map((m) => mat4Multiply(model, m))
  const reach = B.inner + B.width + 46 + P.finial * 2
  return {
    kind: "banners",
    bounds,
    anchorTop: false,
    zRef: 0,
    distance: 8200,
    light: STUDIO,
    wall: null,
    textures: [textures.left, textures.right],
    banners,
    get awake() { return spin.held || spin.home || Math.abs(spin.velocity) > 0 || (spin.auto && !spin.engaged) || banners.some((b) => !b.membrane.asleep) },
    step(dt) {
      let moving = false
      if (spin.held || spin.home) {
        // A critically damped follow of the hand (or of the way home).
        const goal = spin.home ? 0 : spin.target, w = 26
        const a = -2 * w * spin.velocity - w * w * (spin.angle - goal)
        spin.velocity += a * dt; spin.angle += spin.velocity * dt
        if (spin.home && Math.abs(spin.angle) < 1e-4 && Math.abs(spin.velocity) < 1e-3) { spin.angle = 0; spin.velocity = 0; spin.home = false }
        moving = true
      } else if (spin.auto && !spin.engaged) {
        // The slow turn, eased into from whatever it was doing.
        spin.velocity += (2 * Math.PI / AUTO_TURN - spin.velocity) * (1 - Math.exp(-dt / 1.6))
        spin.angle = wrapAngle(spin.angle + spin.velocity * dt)
        moving = true
      } else if (spin.velocity) {
        spin.velocity *= Math.exp(-1.7 * dt)
        spin.angle = wrapAngle(spin.angle + spin.velocity * dt)
        if (Math.abs(spin.velocity) < 0.004) spin.velocity = 0
        moving = true
      }
      for (const banner of banners) {
        banner.membrane.wind = spin.velocity ? 0.25 * spin.velocity : 0
        if (banner.membrane.step(dt)) { moving = true; fill(banner) }
      }
      pose()
      return moving
    },
    draws() {
      // The pole runs up from under the bottom rule to its finial, a little
      // past the top rule (the finial is hardware); what it carries turns
      // out past the rules.
      const list = [{ handle: pole, part: "pole", model, normal, clip: "stage", material: MATERIALS.powder }]
      list.push({ handle: pole, part: "hardware", model, normal, material: MATERIALS.powder })
      for (const m of bolts()) list.push({ handle: bolt, model: m, normal, material: { ...MATERIALS.bolt, hex: 2.3 } })
      for (const banner of banners) {
        // Both faces: the back shows the print through the knit, mirrored.
        list.push({ handle: banner.handle, model, normal, cull: false, material: { ...MATERIALS.fabric, art: banner.art, size: [B.width, B.height], stitch: true, seams: [0, 0, 14, 14], lod: -0.25 } })
        for (const sleeve of banner.sleeves) list.push({ handle: sleeve, model, normal, cull: false, material: banner.pocket })
      }
      return list
    },
    // Anywhere on the turned pole and banners, as drawn.
    pick(ray, project, point) {
      const box = this.outlines(project)[0]
      const xs = box.map((p) => p[0]), ys = box.map((p) => p[1])
      if (point.x < Math.min(...xs) || point.x > Math.max(...xs) || point.y < Math.min(...ys) || point.y > Math.max(...ys)) return null
      return { spin: true }
    },
    grab(hit, pointer) {
      spin.held = true; spin.home = false
      spin.x = pointer.x; spin.start = spin.angle; spin.target = spin.angle
      spin.perPx = 2 / (reach * 2 * pointer.pxPerMm)
    },
    drag(ray, pointer) { if (spin.held) spin.target = spin.start + (pointer.x - spin.x) * spin.perPx },
    release() { spin.held = false },
    nudge(direction) { spin.home = false; spin.velocity += direction * 1.4 },
    // Back to the view it was hung for (a double click when not zoomed),
    // the short way round.
    home() { if (spin.angle || spin.velocity) { spin.angle = wrapAngle(spin.angle); spin.held = false; spin.home = true } return spin.home },
    // The pointer is over the stage (or the stage has focus, or is zoomed):
    // no turning but by hand.
    engage(on) { spin.engaged = on },
    // Without the slow turn at all (reduced motion).
    setAuto(on) { spin.auto = on },
    rest() {
      spin.angle = 0; spin.velocity = 0; spin.held = false; spin.home = false; pose()
      for (const banner of banners) { banner.membrane.press = null; banner.membrane.wind = 0; banner.membrane.w.fill(0); banner.membrane.v.fill(0); banner.membrane.asleep = true; fill(banner) }
    },
    state() { return { angle: spin.angle, velocity: spin.velocity, engaged: spin.engaged, auto: spin.auto, banners: banners.map((b) => ({ side: b.side, asleep: b.membrane.asleep, peak: Math.max(...b.membrane.w.map(Math.abs)) })) } },
    outlines(project) {
      // The turned assembly's box, as one outline.
      const c = Math.cos(spin.angle), sn = Math.sin(spin.angle), y = yArm + 40
      const corners = []
      for (const x of [-reach, reach]) for (const z of [-40, 40]) for (const yy of [-y, y]) corners.push(project([x * c + z * sn, yy, -x * sn + z * c]))
      const xs = corners.map((p) => p[0]), ys = corners.map((p) => p[1])
      return [[[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)], [Math.min(...xs), Math.max(...ys)]]]
    },
  }
}

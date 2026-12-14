// Geometry, camera and physics for the hanging print scenes (src/print-hang.js):
// name badges on cords or a lanyard, banners on a street pole. Pure math, no
// DOM or WebGL, so the audits can run it in Node.
//
// World units are millimetres. x runs right, y up and z towards the viewer;
// the page is the wall at z = 0. Meshes interleave position, normal and uv
// (8 floats a vertex) with 32-bit indices, wound counter-clockwise seen from
// the side their normals face.

export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const TAU = Math.PI * 2

/* ---------------- vectors, quaternions, matrices ---------------- */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const length = (a) => Math.hypot(a[0], a[1], a[2])
export const normalize = (a) => { const l = length(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

// Quaternions are [x, y, z, w].
export const quatIdentity = () => [0, 0, 0, 1]
export const quatAxisAngle = (axis, angle) => { const s = Math.sin(angle / 2), n = normalize(axis); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(angle / 2)] }
export const quatMultiply = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]
export const quatConjugate = (q) => [-q[0], -q[1], -q[2], q[3]]
export const quatNormalize = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l] }
export function quatRotate(q, v) {
  // v + 2w(u × v) + 2u × (u × v)
  const u = [q[0], q[1], q[2]], w = q[3]
  const t = scale(cross(u, v), 2)
  return add(add(v, scale(t, w)), cross(u, t))
}
// Rotation taking unit vector a onto unit vector b (shortest arc).
export function quatBetween(a, b) {
  const d = dot(a, b)
  if (d < -0.999999) {
    const axis = Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0])
    return quatAxisAngle(axis, Math.PI)
  }
  const c = cross(a, b)
  return quatNormalize([c[0], c[1], c[2], 1 + d])
}

// 4×4 matrices are column-major Float32Arrays, as WebGL wants them.
export function mat4Multiply(a, b, out = new Float32Array(16)) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  }
  return out
}
// A rigid transform: rotation q, then translation t.
export function mat4FromPose(q, t, out = new Float32Array(16)) {
  const [x, y, z, w] = q
  out[0] = 1 - 2 * (y * y + z * z); out[1] = 2 * (x * y + z * w); out[2] = 2 * (x * z - y * w); out[3] = 0
  out[4] = 2 * (x * y - z * w); out[5] = 1 - 2 * (x * x + z * z); out[6] = 2 * (y * z + x * w); out[7] = 0
  out[8] = 2 * (x * z + y * w); out[9] = 2 * (y * z - x * w); out[10] = 1 - 2 * (x * x + y * y); out[11] = 0
  out[12] = t[0]; out[13] = t[1]; out[14] = t[2]; out[15] = 1
  return out
}
export function transformPoint(m, p) {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]
  return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w]
}

/* ---------------- camera ---------------- */
// A straight-on perspective camera whose frame is a rectangle of the scene at
// depth zRef (world, in mm) shown exactly on the stage (css, in px). The canvas
// may be larger than the stage (canvas, px relative to the stage's top left):
// the frustum is then off-centre, so the stage keeps its place and size.
// zoom { s, tx, ty } is a loupe after projection, so light and perspective
// stay put: a stage point p is shown at s · p + t (stage px).
export function hangCamera({ stage, canvas = null, world, zRef = 0, distance = 2400, near = 40, far = 60000, zoom = null }) {
  const view = canvas || { left: 0, top: 0, width: stage.width, height: stage.height }
  const mm = (world.right - world.left) / stage.width
  const cx = (world.left + world.right) / 2, cy = (world.top + world.bottom) / 2
  const eye = [cx, cy, zRef + distance]
  const edge = (px, origin, sign) => origin + sign * px * mm
  const l = (edge(view.left, world.left, 1) - cx) * near / distance
  const r = (edge(view.left + view.width, world.left, 1) - cx) * near / distance
  const t = (edge(view.top, world.top, -1) - cy) * near / distance
  const b = (edge(view.top + view.height, world.top, -1) - cy) * near / distance
  const projection = new Float32Array(16)
  projection[0] = 2 * near / (r - l); projection[5] = 2 * near / (t - b)
  projection[8] = (r + l) / (r - l); projection[9] = (t + b) / (t - b); projection[10] = -(far + near) / (far - near); projection[11] = -1
  projection[14] = -2 * far * near / (far - near)
  const viewMatrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1])
  let viewProjection = mat4Multiply(projection, viewMatrix)
  // The loupe, in the canvas's clip space.
  const loupe = zoom && (zoom.s > 1.0001 || Math.abs(zoom.tx) > 1e-4 || Math.abs(zoom.ty) > 1e-4) ? zoom : null
  if (loupe) {
    const s = loupe.s
    const cx = (s - 1) + 2 * ((s - 1) * view.left + loupe.tx) / view.width
    const cy = (1 - s) - 2 * ((s - 1) * view.top + loupe.ty) / view.height
    const L = new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, cx, cy, 0, 1])
    viewProjection = mat4Multiply(L, viewProjection)
  }
  // Stage px of a world point (for the audits and the hit test).
  const project = (p) => {
    const q = transformPoint(viewProjection, p)
    return [view.left + (q[0] + 1) / 2 * view.width, view.top + (1 - q[1]) / 2 * view.height]
  }
  // The world ray through stage point (px, py), the loupe undone.
  const ray = (px, py) => {
    let x = px, y = py
    if (loupe) { x = (px - loupe.tx) / loupe.s; y = (py - loupe.ty) / loupe.s }
    const target = [world.left + x * mm, world.top - y * mm, zRef]
    return { origin: eye, direction: normalize(sub(target, eye)) }
  }
  return { viewProjection, eye, mm, project, ray, zRef, world, view }
}

/* ---------------- meshes ---------------- */
export class MeshBuilder {
  constructor() { this.v = []; this.i = []; this.parts = {} }
  get count() { return this.v.length / 8 }
  vertex(p, n, uv = [0, 0]) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1]); return this.count - 1 }
  position(i) { return [this.v[i * 8], this.v[i * 8 + 1], this.v[i * 8 + 2]] }
  normal(i) { return [this.v[i * 8 + 3], this.v[i * 8 + 4], this.v[i * 8 + 5]] }
  // A triangle turned to face the way its vertex normals point, so builders
  // never have to reason about winding.
  tri(a, b, c) {
    const pa = this.position(a), face = cross(sub(this.position(b), pa), sub(this.position(c), pa))
    const n = add(add(this.normal(a), this.normal(b)), this.normal(c))
    if (dot(face, n) < 0) this.i.push(a, c, b); else this.i.push(a, b, c)
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d) }
  begin(name) { this.parts[name] = { start: this.i.length, count: 0 }; this.current = name }
  end() { const part = this.parts[this.current]; part.count = this.i.length - part.start; this.current = null }
  build() { return { vertices: new Float32Array(this.v), indices: new Uint32Array(this.i), parts: this.parts } }
}

// A rounded rectangle, counter-clockwise from the right-hand edge's foot:
// points and their outward normals.
export function roundedRect(width, height, radius, segments = 10) {
  const r = Math.min(radius, width / 2, height / 2), hw = width / 2 - r, hh = height / 2 - r
  const corners = [[hw, -hh, -Math.PI / 2], [hw, hh, 0], [-hw, hh, Math.PI / 2], [-hw, -hh, Math.PI]]
  const points = [], normals = []
  for (const [cx, cy, start] of corners) {
    for (let k = 0; k <= segments; k++) {
      const a = start + k / segments * Math.PI / 2
      points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
      normals.push([Math.cos(a), Math.sin(a)])
    }
  }
  return { points, normals }
}

// A card: a rounded rectangle slab with a fully rounded edge (a laminated or
// die-cut card), front at z = +t/2. uv on both faces is the card's own
// coordinates (0..1 across, 0..1 up), so artwork lines up on either side.
export function slabMesh({ width, height, thickness, radius, segments = 10, edgeRings = 6 }) {
  const m = new MeshBuilder(), b = thickness / 2
  const outline = roundedRect(width, height, radius, segments)
  const n = outline.points.length
  const uv = (x, y) => [x / width + 0.5, y / height + 0.5]
  for (const side of [1, -1]) {
    m.begin(side > 0 ? "front" : "back")
    const z = side * b
    const centre = m.vertex([0, 0, z], [0, 0, side], uv(0, 0))
    const ring = outline.points.map(([x, y], i) => {
      const [nx, ny] = outline.normals[i]
      const px = x - nx * b, py = y - ny * b
      return m.vertex([px, py, z], [0, 0, side], uv(px, py))
    })
    for (let i = 0; i < n; i++) m.tri(centre, ring[i], ring[(i + 1) % n])
    m.end()
  }
  m.begin("edge")
  const rings = []
  for (let k = 0; k <= edgeRings; k++) {
    const phi = -Math.PI / 2 + k / edgeRings * Math.PI
    const out = b * (Math.cos(phi) - 1), z = b * Math.sin(phi)
    rings.push(outline.points.map(([x, y], i) => {
      const [nx, ny] = outline.normals[i]
      const px = x + nx * out, py = y + ny * out
      return m.vertex([px, py, z], [nx * Math.cos(phi), ny * Math.cos(phi), Math.sin(phi)], uv(px, py))
    }))
  }
  for (let k = 0; k < edgeRings; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    m.quad(rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i])
  }
  m.end()
  return m.build()
}

// A solid of revolution about the z axis from a profile of [r, z] points.
// Normals come from the profile, so a profile with rounded corners shades
// smoothly; sharp corners are given twice.
export function latheMesh(profile, segments = 40, builder = new MeshBuilder(), name = "lathe") {
  const m = builder
  m.begin(name)
  const normals = profile.map((p, i) => {
    const a = profile[Math.max(0, i - 1)], c = profile[Math.min(profile.length - 1, i + 1)]
    const dr = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dr, dz) || 1
    return p[2] !== undefined ? [p[2], p[3]] : [dz / l, -dr / l]
  })
  const rows = profile.map(([r, z], j) => {
    const row = []
    for (let s = 0; s <= segments; s++) {
      const a = s / segments * TAU, c = Math.cos(a), si = Math.sin(a)
      row.push(m.vertex([r * c, r * si, z], [normals[j][0] * c, normals[j][0] * si, normals[j][1]], [s / segments, j / (profile.length - 1)]))
    }
    return row
  })
  for (let j = 0; j < rows.length - 1; j++) for (let s = 0; s < segments; s++) {
    if (Math.abs(profile[j][0]) < 1e-6 && Math.abs(profile[j + 1][0]) < 1e-6) continue
    m.quad(rows[j][s], rows[j][s + 1], rows[j + 1][s + 1], rows[j + 1][s])
  }
  m.end()
  return m
}

// The cross-section of a ring with rounded corners (r from inner to outer, z
// from z0 to z1), as a closed lathe profile with explicit normals.
export function ringProfile(inner, outer, z0, z1, fillet, steps = 5) {
  const f = Math.min(fillet, (outer - inner) / 2, (z1 - z0) / 2)
  const corners = [
    [outer - f, z1 - f, 0], // top outer: normal from +r round to +z
    [inner + f, z1 - f, Math.PI / 2],
    [inner + f, z0 + f, Math.PI],
    [outer - f, z0 + f, Math.PI * 1.5],
  ]
  const profile = []
  for (const [cr, cz, start] of corners) for (let k = 0; k <= steps; k++) {
    const a = start + k / steps * Math.PI / 2
    profile.push([cr + f * Math.cos(a), cz + f * Math.sin(a), Math.cos(a), Math.sin(a)])
  }
  profile.push(profile[0])
  return profile
}

// A box with rounded edges and corners: a subdivided cube whose points are
// pulled onto a sphere of radius r around the inner box, so every normal is
// smooth. Centred on the origin.
export function roundedBoxMesh([w, h, d], radius, steps = 6, builder = new MeshBuilder(), name = "box", uvScale = 1) {
  const m = builder, r = Math.min(radius, w / 2, h / 2, d / 2)
  const inner = [w / 2 - r, h / 2 - r, d / 2 - r]
  m.begin(name)
  const axes = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]]
  // Each face: rows through the rounded band at either end and the flat
  // middle; points of neighbouring faces meet exactly on the shared edges.
  const ticks = (half, inr) => {
    const t = []
    for (let k = 0; k <= steps; k++) t.push(-half + (half - inr) * k / steps)
    for (let k = 1; k <= steps; k++) t.push(-inr + 2 * inr * k / steps)
    for (let k = 1; k <= steps; k++) t.push(inr + (half - inr) * k / steps)
    return t.filter((v, i, all) => i === 0 || Math.abs(v - all[i - 1]) > 1e-9)
  }
  const size = [w / 2, h / 2, d / 2]
  for (const [ua, va, na, sign] of axes) {
    const us = ticks(size[ua], inner[ua]), vs = ticks(size[va], inner[va])
    const grid = vs.map((v) => us.map((u) => {
      const p = [0, 0, 0]; p[ua] = u; p[va] = v; p[na] = sign * size[na]
      const c = p.map((x, i) => clamp(x, -inner[i], inner[i]))
      const dir = normalize(sub(p, c))
      const q = add(c, scale(dir, r))
      const uv = [(q[ua] + size[ua]) * uvScale, (q[va] + size[va]) * uvScale]
      return m.vertex(q, dir, uv)
    }))
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) m.quad(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
  }
  m.end()
  return m
}

// A cylinder along an axis ("x", "y" or "z"), from a to b along it, with
// rounded (filleted) ends that are capped flat inside the fillet.
export function cylinderMesh({ radius, from, to, axis = "y", centre = [0, 0, 0], segments = 48, fillet = 0, caps = [true, true], builder = new MeshBuilder(), name = "cylinder", steps = 4 }) {
  const lo = Math.min(from, to), hi = Math.max(from, to)
  const f = Math.min(fillet, radius * 0.5, (hi - lo) / 2)
  const profile = []
  const end = (z, sign, capped) => {
    // From the axis out to the side (bottom) or from the side in (top).
    const arc = []
    if (capped && f > 0) for (let k = 0; k <= steps; k++) {
      const a = sign * (Math.PI / 2) * (1 - k / steps)
      arc.push([radius - f + f * Math.cos(a), z - sign * f + f * Math.sin(a), Math.cos(a), Math.sin(a)])
    } else if (capped) arc.push([radius, z, 0, sign], [radius, z, 1, 0])
    else arc.push([radius, z, 1, 0])
    return capped ? [[0, z, 0, sign], ...arc] : arc
  }
  profile.push(...end(lo, -1, caps[0]), ...end(hi, 1, caps[1]).reverse())
  const local = latheMesh(profile, segments, new MeshBuilder(), name).build()
  return appendTransformed(builder, local, name, { ...axisFrame(axis), offset: centre })
}

export function sphereMesh({ radius, centre = [0, 0, 0], segments = 32, stretch = [1, 1, 1], builder = new MeshBuilder(), name = "sphere" }) {
  const profile = []
  const rows = Math.max(8, segments / 2)
  for (let k = 0; k <= rows; k++) { const a = -Math.PI / 2 + k / rows * Math.PI; profile.push([radius * Math.cos(a), radius * Math.sin(a), Math.cos(a), Math.sin(a)]) }
  const local = latheMesh(profile, segments, new MeshBuilder(), name).build()
  return appendTransformed(builder, local, name, { basis: [[stretch[0], 0, 0], [0, stretch[1], 0], [0, 0, stretch[2]]], offset: centre })
}

function axisFrame(axis) {
  // Maps the lathe's z axis onto the requested axis.
  if (axis === "x") return { basis: [[0, 0, 1], [0, 1, 0], [1, 0, 0]] }
  if (axis === "y") return { basis: [[1, 0, 0], [0, 0, 1], [0, 1, 0]] }
  return { basis: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }
}

// Copies a mesh into a builder through a linear map M (basis: its columns)
// and an offset. Normals go through M's inverse transpose (its cofactors over
// the determinant), which also keeps them outward through a reflection.
export function appendTransformed(builder, mesh, name, { basis, offset = [0, 0, 0] }) {
  const map = (p) => add(offset, add(add(scale(basis[0], p[0]), scale(basis[1], p[1])), scale(basis[2], p[2])))
  const det = dot(basis[0], cross(basis[1], basis[2]))
  const cof = [cross(basis[1], basis[2]), cross(basis[2], basis[0]), cross(basis[0], basis[1])]
  const mapN = (n) => normalize(scale(add(add(scale(cof[0], n[0]), scale(cof[1], n[1])), scale(cof[2], n[2])), 1 / det))
  const base = builder.count
  const v = mesh.vertices
  for (let i = 0; i < v.length; i += 8) builder.vertex(map([v[i], v[i + 1], v[i + 2]]), mapN([v[i + 3], v[i + 4], v[i + 5]]), [v[i + 6], v[i + 7]])
  // A reflection (negative determinant) reverses winding; keep it outward.
  if (!builder.parts[name]) builder.parts[name] = { start: builder.i.length, count: 0, ranges: [] }
  const start = builder.i.length
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = base + mesh.indices[i], b = base + mesh.indices[i + 1], c = base + mesh.indices[i + 2]
    if (det < 0) builder.i.push(a, c, b); else builder.i.push(a, b, c)
  }
  const part = builder.parts[name]
  part.ranges = [...(part.ranges || []), [start, builder.i.length - start]]
  part.start = part.ranges[0][0]; part.count = part.ranges.reduce((s, [, c]) => s + c, 0)
  return builder
}

/* ---------------- swept meshes (rebuilt every frame) ---------------- */
// A tube of `sides` around a polyline of `rings` points. The index buffer is
// fixed; fillTube writes positions, normals and uv (u: millimetres along, v:
// turns around) for a new centreline, framed by parallel transport so the
// surface never twists on its own.
export function tubeMesh(rings, sides) {
  const vertices = new Float32Array(rings * (sides + 1) * 8)
  const indices = []
  for (let i = 0; i < rings - 1; i++) for (let s = 0; s < sides; s++) {
    const a = i * (sides + 1) + s, b = a + 1, c = a + sides + 2, d = a + sides + 1
    indices.push(a, b, c, a, c, d)
  }
  return { vertices, indices: new Uint32Array(indices), rings, sides }
}

export function fillTube(mesh, points, radius, startNormal = null) {
  const { rings, sides, vertices } = mesh
  const n = points.length
  let normal = null
  let along = 0
  for (let i = 0; i < rings; i++) {
    const k = Math.min(n - 1, i)
    const p = points[k]
    const prev = points[Math.max(0, k - 1)], next = points[Math.min(n - 1, k + 1)]
    const t = normalize(sub(next, prev))
    if (!normal) {
      const seed = startNormal || (Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])
      normal = normalize(sub(seed, scale(t, dot(seed, t))))
    } else {
      normal = normalize(sub(normal, scale(t, dot(normal, t))))
    }
    const binormal = cross(t, normal)
    if (i > 0) along += length(sub(p, points[Math.max(0, k - 1)])) * (k === i ? 1 : 0)
    for (let s = 0; s <= sides; s++) {
      const a = s / sides * TAU, c = Math.cos(a), si = Math.sin(a)
      const nx = normal[0] * c + binormal[0] * si, ny = normal[1] * c + binormal[1] * si, nz = normal[2] * c + binormal[2] * si
      const o = (i * (sides + 1) + s) * 8
      vertices[o] = p[0] + nx * radius; vertices[o + 1] = p[1] + ny * radius; vertices[o + 2] = p[2] + nz * radius
      vertices[o + 3] = nx; vertices[o + 4] = ny; vertices[o + 5] = nz
      vertices[o + 6] = along; vertices[o + 7] = s / sides
    }
  }
  return mesh
}

// A flat strap: a thin band of `rings` cross-sections, each a rectangle
// `width` across (along its side vector) and `thickness` deep. uv: u
// millimetres along, v millimetres across from the band's centre.
export function ribbonMesh(rings) {
  // Four faces per ring: front, right edge, back, left edge (8 vertices so
  // each face keeps its own flat normal).
  const vertices = new Float32Array(rings * 8 * 8)
  const indices = []
  for (let i = 0; i < rings - 1; i++) for (let f = 0; f < 4; f++) {
    const a = i * 8 + f * 2, b = a + 1, c = a + 9, d = a + 8
    indices.push(a, b, c, a, c, d)
  }
  return { vertices, indices: new Uint32Array(indices), rings }
}

export function fillRibbon(mesh, points, sides, width, thickness, faceSign = 1) {
  const { rings, vertices } = mesh
  let along = 0
  for (let i = 0; i < rings; i++) {
    const p = points[i]
    const prev = points[Math.max(0, i - 1)], next = points[Math.min(rings - 1, i + 1)]
    const t = normalize(sub(next, prev))
    let side = sides[i]
    side = normalize(sub(side, scale(t, dot(side, t))))
    const face = scale(normalize(cross(side, t)), faceSign) // the strap's front normal
    if (i > 0) along += length(sub(p, points[i - 1]))
    const hw = width / 2, ht = thickness / 2
    const corner = (sx, sz) => add(p, add(scale(side, sx * hw), scale(face, sz * ht)))
    // front (+face): left→right; right edge (+side): front→back; back: right→left; left edge: back→front
    const faces = [
      [corner(-1, 1), corner(1, 1), face, [-hw, hw]],
      [corner(1, 1), corner(1, -1), side, [hw, hw]],
      [corner(1, -1), corner(-1, -1), scale(face, -1), [hw, -hw]],
      [corner(-1, -1), corner(-1, 1), scale(side, -1), [-hw, -hw]],
    ]
    faces.forEach(([a, b, n, v], f) => {
      for (const [k, q, vv] of [[0, a, v[0]], [1, b, v[1]]]) {
        const o = (i * 8 + f * 2 + k) * 8
        vertices[o] = q[0]; vertices[o + 1] = q[1]; vertices[o + 2] = q[2]
        vertices[o + 3] = n[0]; vertices[o + 4] = n[1]; vertices[o + 5] = n[2]
        vertices[o + 6] = along; vertices[o + 7] = vv
      }
    })
  }
  return mesh
}

// Orientation of the ribbon's fixed index buffer: a quad (a, b, c, d) per face
// as above is counter-clockwise seen from outside when points run downwards
// and `side` is +x with the face towards +z. fillRibbon keeps that frame.

// A sagging span between two points: straight when taut, otherwise a
// parabola whose length is the span's length, in the vertical plane through
// both ends. Returns `count` points from a to b.
export function spanPoints(a, b, slackLength, count, out = []) {
  const d = sub(b, a), chord = length(d)
  const extra = Math.max(0, slackLength - chord)
  // A parabola of sag s has length about chord + 8s²/(3 chord).
  const sag = extra > 0 ? Math.sqrt(3 * chord * extra / 8) : 0
  for (let k = 0; k < count; k++) {
    const t = k / (count - 1)
    const p = lerp3(a, b, t)
    p[1] -= sag * 4 * t * (1 - t)
    out[k] = p
  }
  out.length = count
  return out
}

// Cubic Bézier points (a, its outgoing tangent, the incoming tangent at d, d).
export function bezierPoints(a, ta, d, td, count, out = []) {
  const b = add(a, ta), c = sub(d, td)
  for (let k = 0; k < count; k++) {
    const t = k / (count - 1), u = 1 - t
    out.push([0, 1, 2].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]))
  }
  return out
}

// A rectangular grid for a banner: (columns + 1) × (rows + 1) vertices.
export function gridMesh(columns, rows) {
  const vertices = new Float32Array((columns + 1) * (rows + 1) * 8)
  const indices = []
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const a = j * (columns + 1) + i, b = a + 1, c = a + columns + 2, d = a + columns + 1
    indices.push(a, b, c, a, c, d)
  }
  return { vertices, indices: new Uint32Array(indices), columns, rows }
}

/* ---------------- physics: rigid bodies (XPBD) ---------------- */
// Extended position-based dynamics after Müller et al. 2020, "Detailed Rigid
// Body Simulation with Extended Position Based Dynamics": substeps with one
// constraint pass each, velocities from the positions. Ropes and straps are
// inextensible and one-sided; the wall is a plane; the pointer holds a point
// through a soft constraint.
export class RigidBody {
  constructor({ mass, inertia, position, orientation = quatIdentity() }) {
    this.mass = mass
    this.inertia = inertia // body frame, diagonal
    this.x = [...position]; this.q = [...orientation]
    this.v = [0, 0, 0]; this.w = [0, 0, 0]
    this.rest = { x: [...position], q: [...orientation] }
    this.asleep = true
  }
  toWorld(local) { return add(this.x, quatRotate(this.q, local)) }
  // World inverse inertia times v: R diag(1/I) Rᵀ v.
  invInertia(v) {
    const local = quatRotate(quatConjugate(this.q), v)
    return quatRotate(this.q, [local[0] / this.inertia[0], local[1] / this.inertia[1], local[2] / this.inertia[2]])
  }
  generalisedInverseMass(r, n) {
    const rn = cross(r, n)
    return 1 / this.mass + dot(rn, this.invInertia(rn))
  }
  applyCorrection(p, r) {
    this.x = add(this.x, scale(p, 1 / this.mass))
    const dw = this.invInertia(cross(r, p))
    this.q = quatNormalize(add4(this.q, scale4(quatMultiply([dw[0], dw[1], dw[2], 0], this.q), 0.5)))
  }
  snapToRest() {
    this.x = [...this.rest.x]; this.q = [...this.rest.q]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.twist = 0; this.asleep = true
  }
}
const add4 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3]]
const scale4 = (a, s) => [a[0] * s, a[1] * s, a[2] * s, a[3] * s]

// One positional correction of a point on a body towards C = 0 along n.
function correct(body, local, n, c, compliance, h) {
  const r = quatRotate(body.q, local)
  const w = body.generalisedInverseMass(r, n)
  const alpha = compliance / (h * h)
  const lambda = -c / (w + alpha)
  body.applyCorrection(scale(n, lambda), r)
}

export class HangWorld {
  constructor({ gravity = [0, -9810, 0], substeps = 16, wall = 0, restitution = 0 } = {}) {
    Object.assign(this, { gravity, substeps, wall, restitution })
    this.bodies = []
    this.ropes = []     // { body, local, anchor, length }
    this.contacts = []  // { body, points: [local] } kept off the wall
    this.twists = []    // { body, stiffness, damping }: a strap's resistance to twisting
    this.grab = null    // { body, local, target, compliance }
    this.turn = null    // { body, yaw, compliance }: a hand turning a body about the vertical
    this.spacing = []   // { a, b, gap }: neighbours keep apart
  }
  add(body) { this.bodies.push(body); return body }
  get awake() { return this.bodies.some((b) => !b.asleep) || !!this.grab || !!this.turn }
  wake(body) { body.asleep = false }
  step(dt) {
    if (!this.awake) return false
    dt = Math.min(dt, 1 / 30)
    const h = dt / this.substeps
    for (let s = 0; s < this.substeps; s++) this.substep(h)
    this.settle()
    return true
  }
  substep(h) {
    const live = this.bodies.filter((b) => !b.asleep)
    const previous = new Map()
    for (const b of live) {
      previous.set(b, { x: b.x, q: b.q })
      b.v = add(b.v, scale(this.gravity, h))
      b.x = add(b.x, scale(b.v, h))
      // A strap twisted about the vertical turns the badge back, however
      // many turns it was given (b.twist counts them).
      for (const t of this.twists) if (t.body === b) {
        b.w = add(b.w, b.invInertia([0, -t.stiffness * (b.twist || 0) - t.damping * b.w[1], 0]).map((x) => x * h))
      }
      const dq = quatMultiply([b.w[0], b.w[1], b.w[2], 0], b.q)
      b.q = quatNormalize(add4(b.q, scale4(dq, 0.5 * h)))
    }
    // A rope that goes taut catches its body: the solve stops it along the
    // rope, and `restitution` of how fast it was going (along the rope) is
    // given back towards the anchor, once per body, so a dropped badge
    // bounces a little on its cords instead of stopping dead. Only a real
    // catch counts (faster than 200 mm/s), not a swing pulling a rope taut.
    const caught = new Map()
    for (const rope of this.ropes) {
      if (rope.body.asleep) continue
      const p = rope.body.toWorld(rope.local)
      const d = sub(p, rope.anchor), len = length(d)
      if (len > rope.length) {
        if (!rope.taut && this.restitution > 0) {
          const n = scale(d, 1 / len), away = dot(rope.body.v, n)
          if (away > 200 && away > (caught.get(rope.body)?.away ?? 0)) caught.set(rope.body, { n, away })
        }
        rope.taut = true
      } else if (len < rope.length - 0.5) rope.taut = false
    }
    // Two passes over the constraints: the two ropes of a badge are solved
    // one after the other, and a second pass lets them agree.
    for (let pass = 0; pass < 2; pass++) {
      for (const rope of this.ropes) {
        if (rope.body.asleep) continue
        const p = rope.body.toWorld(rope.local)
        const d = sub(p, rope.anchor), len = length(d)
        if (len > rope.length) correct(rope.body, rope.local, scale(d, 1 / len), len - rope.length, 0, h)
      }
      for (const contact of this.contacts) {
        if (contact.body.asleep) continue
        for (const local of contact.points) {
          const p = contact.body.toWorld(local)
          const gap = p[2] - this.wall
          if (gap < 0) correct(contact.body, local, [0, 0, 1], gap, 0, h)
        }
      }
      for (const { a, b, gap } of this.spacing) {
        if (a.asleep && b.asleep) continue
        const dx = b.x[0] - a.x[0]
        if (dx < gap) {
          const c = (dx - gap) / 2
          if (!a.asleep) a.x = add(a.x, [c, 0, 0])
          if (!b.asleep) b.x = add(b.x, [-c, 0, 0])
        }
      }
      if (this.grab && !this.grab.body.asleep) {
        const g = this.grab, p = g.body.toWorld(g.local)
        const d = sub(p, g.target), len = length(d)
        if (len > 1e-6) correct(g.body, g.local, scale(d, 1 / len), len, g.compliance, h)
      }
      // The hand's turn: an angular constraint about the vertical, soft, so
      // the badge follows the hand a moment behind and the ropes still hold.
      if (this.turn && !this.turn.body.asleep) {
        const t = this.turn, b = t.body
        let c = (b.twist || 0) - t.yaw
        const n = [0, 1, 0], w = dot(n, b.invInertia(n)), alpha = t.compliance / (h * h)
        const lambda = -c / (w + alpha)
        const dw = b.invInertia(scale(n, lambda))
        b.q = quatNormalize(add4(b.q, scale4(quatMultiply([dw[0], dw[1], dw[2], 0], b.q), 0.5)))
        b.twist = (b.twist || 0) + wrapAngle(yawOf(b.q, b.rest.q) - (b.twist || 0))
      }
    }
    for (const b of live) {
      const prev = previous.get(b)
      // The turn about the vertical, counted across whole turns.
      b.twist = (b.twist || 0) + wrapAngle(yawOf(b.q, b.rest.q) - (b.twist || 0))
      b.v = scale(sub(b.x, prev.x), 1 / h)
      let dq = quatMultiply(b.q, quatConjugate(prev.q))
      if (dq[3] < 0) dq = scale4(dq, -1)
      b.w = [dq[0] * 2 / h, dq[1] * 2 / h, dq[2] * 2 / h]
      // Air. A card is held back hard moving face-on and turning its face
      // through the air, hardly at all sliding edge-on or turning in its own
      // plane (b.drag: per second, along and about its own axes; b.damping:
      // the same for every direction).
      if (b.drag) {
        const inv = quatConjugate(b.q), d = b.drag
        const v = quatRotate(inv, b.v), w = quatRotate(inv, b.w)
        b.v = quatRotate(b.q, [v[0] * Math.exp(-d.edge * h), v[1] * Math.exp(-d.edge * h), v[2] * Math.exp(-d.face * h)])
        b.w = quatRotate(b.q, [w[0] * Math.exp(-d.tilt * h), w[1] * Math.exp(-d.turn * h), w[2] * Math.exp(-d.roll * h)])
      } else {
        const linear = Math.exp(-(b.damping?.[0] ?? 0.9) * h), angular = Math.exp(-(b.damping?.[1] ?? 1.6) * h)
        b.v = scale(b.v, linear); b.w = scale(b.w, angular)
      }
      // Contact friction against the wall.
      for (const contact of this.contacts) if (contact.body === b && contact.points.some((l) => b.toWorld(l)[2] < this.wall + 0.05)) {
        b.v = [b.v[0] * 0.92, b.v[1] * 0.92, b.v[2]]
      }
      const catchOf = caught.get(b)
      if (catchOf) b.v = sub(b.v, scale(catchOf.n, this.restitution * catchOf.away))
    }
  }
  // A body that has nearly stopped where it started is put back exactly, so
  // its resting picture repeats the first one to the pixel.
  settle() {
    for (const b of this.bodies) {
      if (b.asleep || (this.grab && this.grab.body === b)) continue
      const off = length(sub(b.x, b.rest.x))
      const turn = 2 * Math.acos(clamp(Math.abs(dot4(b.q, b.rest.q)), 0, 1))
      if (length(b.v) < 0.25 && length(b.w) < 0.004 && off < 0.02 && turn < 0.00015 && Math.abs(b.twist || 0) < 0.00015) b.snapToRest()
    }
  }
}
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
export const wrapAngle = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2
// Rotation about the vertical of q relative to rest.
export function yawOf(q, rest) {
  const rel = quatMultiply(q, quatConjugate(rest))
  const f = quatRotate(rel, [0, 0, 1])
  return Math.atan2(f[0], f[2])
}

/* ---------------- physics: a banner held at both ends ---------------- */
// The fabric between the two pole pockets as a membrane: displacement w along
// its normal, under strong tension down the banner (the arms hold it taut)
// and little across it, free at the sides, clamped at the pockets:
// ρ w_tt = Tx w_xx + Ty w_yy - b w_t + p. A hand pressing it is p.
export class Membrane {
  constructor({ columns = 36, rows = 72, width, height, tensionX = 0.12, tensionY = 1, speed = 2600, damping = 2.4 }) {
    Object.assign(this, { columns, rows, width, height, damping })
    const n = (columns + 1) * (rows + 1)
    this.w = new Float32Array(n); this.v = new Float32Array(n); this.p = new Float32Array(n)
    this.dx = width / columns; this.dy = height / rows
    // Wave speeds (mm/s) across and down.
    this.cx2 = speed * speed * tensionX; this.cy2 = speed * speed * tensionY
    const cfl = 0.45 / Math.sqrt(this.cx2 / this.dx ** 2 + this.cy2 / this.dy ** 2)
    this.maxStep = cfl
    this.asleep = true
    this.press = null
    // Air on a banner that is being turned: a pressure across it that grows
    // with the distance from the pole (set by the scene, mm/s² per mm).
    this.wind = 0
    this.radius = null
  }
  at(i, j) { return j * (this.columns + 1) + i }
  step(dt) {
    if (this.asleep && !this.press && !this.wind) return false
    this.asleep = false
    const steps = Math.ceil(Math.min(dt, 1 / 30) / this.maxStep)
    const h = Math.min(dt, 1 / 30) / steps
    for (let s = 0; s < steps; s++) this.substep(h)
    // Rest: nothing moving, nothing displaced to a hundredth of a millimetre.
    let peak = 0, speed = 0
    for (let k = 0; k < this.w.length; k++) { peak = Math.max(peak, Math.abs(this.w[k])); speed = Math.max(speed, Math.abs(this.v[k])) }
    if (!this.press && !this.wind && peak < 0.01 && speed < 0.5) { this.w.fill(0); this.v.fill(0); this.asleep = true }
    return true
  }
  substep(h) {
    const { columns: C, rows: R, w, v, p } = this
    p.fill(0)
    if (this.press) {
      const { u, y, depth, radius } = this.press
      for (let j = 1; j < R; j++) for (let i = 0; i <= C; i++) {
        const dx = (i / C - u) * this.width, dy = (j / R - y) * this.height
        const f = Math.exp(-(dx * dx + dy * dy) / (2 * radius * radius))
        // A soft spring pulling the fabric under the hand to the pressed depth.
        p[this.at(i, j)] = (depth * f - w[this.at(i, j)] * f) * 900
      }
    }
    if (this.wind && this.radius) for (let j = 1; j < R; j++) for (let i = 0; i <= C; i++) p[this.at(i, j)] += this.wind * this.radius[i]
    const ix = this.cx2 / (this.dx * this.dx), iy = this.cy2 / (this.dy * this.dy)
    for (let j = 1; j < R; j++) for (let i = 0; i <= C; i++) {
      const k = this.at(i, j)
      const left = i > 0 ? w[k - 1] : w[k + 1], right = i < C ? w[k + 1] : w[k - 1]
      const lap = ix * (left - 2 * w[k] + right) + iy * (w[k - C - 1] - 2 * w[k] + w[k + C + 1])
      v[k] += h * (lap - this.damping * v[k] + p[k])
    }
    for (let j = 1; j < R; j++) for (let i = 0; i <= C; i++) { const k = this.at(i, j); w[k] += h * v[k] }
  }
  // Displacement at (u across 0..1, y up 0..1), bilinear.
  sample(u, y) {
    const x = clamp(u) * this.columns, z = clamp(y) * this.rows
    const i = Math.min(this.columns - 1, Math.floor(x)), j = Math.min(this.rows - 1, Math.floor(z))
    const fx = x - i, fy = z - j, w = this.w
    return mix(mix(w[this.at(i, j)], w[this.at(i + 1, j)], fx), mix(w[this.at(i, j + 1)], w[this.at(i + 1, j + 1)], fx), fy)
  }
}

/* ---------------- device pixels ---------------- */
// Device scale for a canvas of width × height css px: the window's own scale
// unless that would pass the budget (multisampled pixels cost four times
// their colour and depth), then the largest whole-number-friendly scale
// under it. Never below 1.
export function hangPixelScale(width, height, dpr, budget = 4.6e6) {
  const want = Math.max(1, dpr || 1)
  const fit = Math.sqrt(budget / Math.max(1, width * height))
  return Math.max(1, Math.min(want, fit))
}

// A leaf of the page map as it goes over (Red, 29 December 2026: 「这边折过去的
// 效果我需要你确保它足够真实」).
//
// It is the live book's own leaf, small: the same paper, bent by the same hand
// (print-paper-model.js), seen from the same place and in the same light. On the
// sheet that is left it carries the page that goes, and leaves a drawing; on the
// sheet that comes it is the drawing that goes over, and the page lies under it
// and on its back. Everything that does not move is the map's own, under this;
// so a leaf that lies flat looks as if nothing were there.
//
// Loaded when the map is near. Until then page-map.js cuts both sheets at the
// leaf's edge, flat.
import { bookCamera, foldTilt, leafPoint, leafPose, paperMechanics, restingBend, studioLight } from "./print-paper-model.js"
import { paperStocks, printPublications } from "./print-mockup-data.js"

const COLUMNS = 28
const HEIGHTS = [0.5, 0, -0.5]
// What a lifted leaf needs beside its sheet and over it, as shares of a page's
// width: it comes nearer to the eye.
const BESIDE = 0.1
const OVER = 0.42
// Drawn by the processor, from pictures of its own size and without a clip.
// Measured in Safari's engine: a graphics card's canvas with the pages scaled as
// it goes took 72 ms a frame, this keeps up with the screen.
const PLAIN = { willReadFrequently: true }
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value))
// The veil of black that leaves this much light: light adds up evenly, a screen
// shows it by its own curve.
const veil = (light) => `rgb(0 0 0 / ${(1 - clamp(light) ** (1 / 2.2)).toFixed(3)})`

/**
 * The leaf's shape as it is seen from above, in page widths from the spine and
 * from the middle of the page. `state` is what the live book says of its leaf
 * (getState in print-mockup.js); a leaf without a live one says how far it is
 * (`theta`) and which way it goes, and is held as the book's own buttons hold
 * it. `cover`: the leaf is the booklet's cover.
 */
export function leafShape(book, state, { config, cover = false } = {}) {
  const publication = printPublications[book], { aspect } = publication
  const settings = { light: -0.52, lightElevation: 55, stock: publication.stock, ...config }
  const stock = { ...paperStocks[settings.stock], ...config }, plies = publication.plies || 1
  const mech = paperMechanics({ caliper: stock.caliper * plies, gsm: stock.gsm * plies, modulus: (stock.modulus ?? 4.5) / plies, curl: stock.curl, drape: stock.drape ?? 0, pageWidthMm: publication.pageWidthMm, cover: cover && !publication.selfCover })
  const { theta, direction: side } = state, grip = state.grip ? [state.grip.s, state.grip.y] : [0.97, -aspect * 0.32]
  // Without the live book's hollow along the spine: here a leaf lies on a flat
  // sheet, and is exactly as large as its page when it does.
  const pose = leafPose({ theta, bend: state.bend ?? restingBend(theta, mech), tilt: state.tilt ?? foldTilt(grip, aspect, mech, theta), grip, aspect, mech, side, rise0: 0, rise1: 0, base0: 0, base1: 0 })
  // From where the book is looked at: over its middle, and over the one page it
  // shows when it is folded, as on a phone.
  const { center = 0, fold = false } = state, { distance } = bookCamera({ stageWidth: fold ? 0.8 : 1.75, stageHeight: 1, aspect, fold })
  const { direction: light, ambient, key } = studioLight(settings, [1, 1, 1])
  const columns = [], point = [0, 0, 0], normal = [0, 0, 0]
  for (let i = 0; i <= COLUMNS; i++) {
    const rows = HEIGHTS.map((height) => {
      leafPoint(pose, i / COLUMNS, height * aspect, point, normal)
      const [x, y, z] = point, near = distance / (distance - z), up = normal[2] < 0 ? -1 : 1
      const lit = Math.max(0, up * (normal[0] * light[0] + normal[1] * light[1] + normal[2] * light[2]))
      return { x: center + (x - center) * near, y: y * near, flat: x, z, light: ambient * (0.62 + 0.38 * up * normal[2]) + key * lit }
    })
    columns.push({ s: i / COLUMNS, head: rows[0], middle: rows[1], foot: rows[2], light: Math.min(1, (rows[0].light + rows[1].light + rows[2].light) / 3) })
  }
  return { columns, aspect, edge: columns.at(-1).middle.x, shadow: shadowUnder(columns, light, { ambient, key }) }
}

/**
 * How much light is left on what lies under the leaf, along the middle of the
 * open sheet, from -1 to 1: a few rays to the lamp, which is a soft box, and a
 * few to the room, stopped or not by the leaf. The live book does the same with
 * a hundred.
 */
const KEY_RAYS = [-0.2, -0.13, -0.07, 0, 0.07, 0.13, 0.2]
const ROOM_RAYS = [-2.4, -1.1, -0.5, -0.15, 0.15, 0.5, 1.1, 2.4]
const PLACES = 32
function shadowUnder(columns, light, { ambient }) {
  const path = columns.map(({ middle }) => [middle.flat, Math.max(0, middle.z)])
  const lean = light[0] / light[2]
  // Is a ray that leaves the table at x, going sideways by `slope` for every
  // step up, stopped by the leaf?
  const stopped = (x, slope) => {
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i], a = ax - x - slope * az, b = bx - x - slope * bz
      if (a * b < 0 && az + ((bz - az) * a) / (a - b) > 0.012) return true
    }
    return false
  }
  const share = (x, rays, middle) => rays.reduce((sum, ray) => sum + stopped(x, middle + ray), 0) / rays.length
  return Array.from({ length: PLACES + 1 }, (_, i) => {
    const x = (2 * i) / PLACES - 1
    return { x, light: 1 - (1 - ambient) * share(x, KEY_RAYS, lean) - ambient * 0.62 * share(x, ROOM_RAYS, 0) }
  })
}

/**
 * Where a sheet is on the screen, in whole pixels, as a browser sets its
 * pictures: `left`, `fold` and `right`, `top` and `foot`. `home`: where the
 * stage is, `box`: the sheet in it, both in CSS pixels.
 */
export function onPixels(home, { x, y, w, h }) {
  const ratio = window.devicePixelRatio || 1, at = (value) => Math.round(value * ratio)
  return { ratio, left: at(home.x + x), fold: at(home.x + x + w / 2), right: at(home.x + x + w), top: at(home.y + y), foot: at(home.y + y + h) }
}

/**
 * The leaves over the sheets of one map: two canvases, one for the sheet that is
 * left and one for the sheet that comes. They lie on the sheets, and under a
 * page that comes out of the map.
 */
export function createLeaves(stage) {
  const sheetsOf = stage.querySelector(".page-map-sheets")
  const layers = [0, 1].map(() => {
    const canvas = document.createElement("canvas")
    canvas.className = "page-map-leaf"
    canvas.setAttribute("aria-hidden", "true")
    return { canvas, pen: canvas.getContext("2d", PLAIN) }
  })
  let shown = false

  /** `sheets`: for each its place on the screen (onPixels) and its leaf's two
      faces, `right` as it lies on the right of the fold and `left` as it lies
      on the left: { picture, width, height, line }, a page and the colour of
      its edge. */
  function draw(sheets, shape, home) {
    layers.forEach(({ canvas, pen }, i) => {
      // Both pages may be on one sheet: the two covers.
      if (!sheets[i]) { canvas.remove(); return }
      const { at, right, left } = sheets[i], { ratio } = at, page = (at.right - at.left) / 2, beside = Math.ceil(page * BESIDE), over = Math.ceil(page * OVER)
      const wide = at.right - at.left + 2 * beside, high = at.foot - at.top + 2 * over
      if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high })
      Object.assign(canvas.style, { left: `${(at.left - beside) / ratio - home.x}px`, top: `${(at.top - over) / ratio - home.y}px`, width: `${wide / ratio}px`, height: `${high / ratio}px` })
      if (!canvas.isConnected) sheetsOf.after(canvas)
      pen.clearRect(0, 0, wide, high)
      pen.imageSmoothingQuality = "low"
      // From page widths, the fold and the middle of the page to pixels.
      const fold = at.fold - at.left + beside, middle = high / 2, tall = (at.foot - at.top) / shape.aspect
      const onto = ({ x, y }) => [fold + x * (x > 0 ? at.right - at.fold : at.fold - at.left), middle - y * tall]
      layShadow(pen, shape, { fold, left: beside, right: wide - beside, top: over, foot: high - over })
      drawLeaf(pen, shape.columns.map(({ s, head, middle, foot, light }) => ({ s, light, head: onto(head), middle: onto(middle), foot: onto(foot) })), { right, left }, ratio)
    })
    shown = true
  }
  return {
    draw,
    clear() {
      if (!shown) return
      shown = false
      layers.forEach(({ canvas }) => canvas.remove())
    },
  }
}

function layShadow(pen, { shadow }, { fold, left, right, top, foot }) {
  const over = pen.createLinearGradient(left, 0, right, 0)
  shadow.forEach(({ x, light }) => over.addColorStop(clamp((fold + x * (x > 0 ? right - fold : fold - left) - left) / (right - left)), veil(light)))
  pen.fillStyle = over
  pen.fillRect(left, top, right - left, foot - top)
}

function drawLeaf(pen, columns, faces, ratio) {
  // Runs that turn the same face up; the outer one lies over the inner one.
  const runs = []
  for (let i = 1; i < columns.length; i++) {
    const face = columns[i].middle[0] >= columns[i - 1].middle[0] ? "right" : "left"
    if (runs.at(-1)?.face === face) runs.at(-1).to = i
    else runs.push({ face, from: i - 1, to: i })
  }
  for (const { face, from, to } of runs) {
    const { picture, width, height, line } = faces[face], part = columns.slice(from, to + 1)
    const [first, last] = [part[0].middle[0], part.at(-1).middle[0]]
    if (Math.abs(last - first) < 0.5) continue
    // The page in upright strips, an upper and a lower half each. A strip has
    // straight sides and the leaf is twisted: so each has the mean slant of its
    // two ends, and reaches as far over the next one, and each half over the
    // other, as they part, and a pixel more.
    for (let i = 1; i < part.length; i++) {
      const [a, b] = face === "right" ? [part[i - 1], part[i]] : [part[i], part[i - 1]]
      const [ua, ub] = face === "right" ? [a.s, b.s] : [1 - a.s, 1 - b.s], half = height / 2
      for (const end of ["head", "foot"]) {
        const [p, q, m, n] = [a[end], b[end], a.middle, b.middle], down = end === "head" ? 1 : -1, tall = Math.abs(m[1] - p[1])
        const wide = (q[0] - p[0] + n[0] - m[0]) / 2, slant = (q[1] - p[1] + n[1] - m[1]) / 2
        if (wide < 0.1) continue
        const share = Math.min(1 - ua, ((ub - ua) * (Math.max(q[0] - p[0], n[0] - m[0]) + 1)) / Math.max(0.5, wide)), grow = share / (ub - ua)
        const more = Math.min(half, ((Math.abs(q[1] - p[1] - (n[1] - m[1])) + 1) * half) / tall)
        // From the end of the strip towards its middle.
        pen.setTransform(wide * grow, slant * grow, (m[0] - p[0]) / half, (m[1] - p[1]) / half, p[0], p[1])
        pen.scale(1, down)
        pen.drawImage(picture, ua * width, down > 0 ? 0 : half - more, share * width, half + more, 0, down > 0 ? 0 : -half - more, 1, half + more)
      }
    }
    pen.setTransform(1, 0, 0, 1, 0, 0)
    // Its shade, in one go over the whole run.
    const shade = pen.createLinearGradient(first, 0, last, 0)
    let was = 0
    for (const { middle, light } of part) shade.addColorStop(was = Math.max(was, clamp((middle[0] - first) / (last - first))), veil(light))
    // Its outline, `by` pixels inside it.
    const outline = (by) => {
      const [out, up] = [Math.sign(last - first) * by, by]
      pen.beginPath()
      part.forEach(({ head: [x, y] }, i) => pen.lineTo(i === part.length - 1 ? x - out : x, y + up))
      for (let i = part.length - 1; i >= 0; i--) pen.lineTo(i === part.length - 1 ? part[i].foot[0] - out : part[i].foot[0], part[i].foot[1] - up)
    }
    pen.fillStyle = shade
    outline(0)
    pen.fill()
    // Its edge: head, foot and the side that is not the one it turns on.
    pen.strokeStyle = line
    pen.lineWidth = ratio
    outline(ratio / 2)
    pen.stroke()
  }
}

/* ---------- The two faces ---------- */

/**
 * A page of the map as a picture for a leaf, `width` × `height` pixels of the
 * screen, `side` 0 left of the fold and 1 right of it: its real page (`from`:
 * the loaded picture) or its drawing (`from`: the half of the sheet that is
 * drawn), copied as it stands there, so that a leaf that lies flat cannot be
 * told from the map under it. Null while it is not there yet.
 */
export function pageFace(from, { width, height, ground, ratio, side }) {
  if (!from) return null
  const picture = document.createElement("canvas")
  Object.assign(picture, { width, height })
  const pen = picture.getContext("2d", PLAIN)
  if (from.tagName === "IMG") {
    // The left page runs a hair under the right one (.page-map-page).
    const under = side ? 0 : 0.6 * ratio
    if (!(from.complete && from.naturalWidth)) return null
    pen.imageSmoothingQuality = "medium"
    pen.drawImage(from, 0, 0, width + under, height)
    return { picture, width, height, line: "rgb(0 17 34 / 0.1)" }
  }
  const { backgroundColor, color } = getComputedStyle(from)
  pen.fillStyle = clear(backgroundColor) ? ground : backgroundColor
  pen.fillRect(0, 0, width, height)
  for (const image of from.querySelectorAll("img")) {
    if (!(image.complete && image.naturalWidth)) return null
    pen.imageSmoothingEnabled = getComputedStyle(image).imageRendering !== "pixelated"
    pen.drawImage(image, 0, 0, width, height)
  }
  const tall = Number(from.querySelector("svg")?.getAttribute("viewBox").split(" ")[3]) || 1
  const place = new DOMMatrix([width / 1000, 0, 0, height / tall, 0, 0])
  for (const path of from.querySelectorAll("path")) {
    const { display, fill, stroke } = getComputedStyle(path), shape = new Path2D()
    if (display === "none") continue
    shape.addPath(new Path2D(path.getAttribute("d")), place)
    if (fill !== "none") {
      pen.fillStyle = fill.startsWith("url") ? hatch(pen, ratio) : fill
      pen.fill(shape)
    }
    if (stroke !== "none") {
      pen.strokeStyle = stroke
      pen.lineWidth = ratio
      pen.stroke(shape)
    }
  }
  for (const word of from.querySelectorAll("span")) {
    const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(word), size = word.getBoundingClientRect().width / Math.max(1, word.offsetWidth)
    pen.font = `${fontStyle} ${fontWeight} ${Number.parseFloat(fontSize) * size * ratio}px ${fontFamily}`
    pen.textAlign = "center"
    pen.fillStyle = color
    // Browsers set a line on whole pixels above and below its base.
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText(word.textContent), whole = (value) => Math.round(value / ratio) * ratio
    pen.fillText(word.textContent, width / 2, height / 2 + (whole(up) - whole(down)) / 2)
  }
  // The half of the fold line that is on this page.
  const fold = getComputedStyle(from.parentElement, "::after"), dashed = fold.backgroundImage !== "none"
  pen.globalAlpha = Number(fold.opacity)
  pen.fillStyle = dashed ? color : fold.backgroundColor
  for (let y = 0; y < height; y += 10 * ratio) pen.fillRect(side ? 0 : width - ratio / 2, y, ratio / 2, dashed ? 5 * ratio : 10 * ratio)
  return { picture, width, height, line: "rgb(0 17 34)" }
}
const clear = (colour) => colour === "transparent" || /[,/] ?0\)$/.test(colour)
/** What lies under an element: the first ground above it that is not clear. */
export function groundUnder(element) {
  for (let at = element; at; at = at.parentElement) {
    const { backgroundColor } = getComputedStyle(at)
    if (!clear(backgroundColor)) return backgroundColor
  }
  return "#fff"
}
function hatch(pen, ratio) {
  const tile = document.createElement("canvas"), side = Math.round(4 * Math.SQRT2 * ratio)
  Object.assign(tile, { width: side, height: side })
  const line = tile.getContext("2d")
  line.strokeStyle = "rgb(0 17 34)"
  line.lineWidth = ratio
  for (const by of [-side, 0, side]) line.moveTo(by, side), line.lineTo(by + side, 0)
  line.stroke()
  return pen.createPattern(tile, "repeat")
}

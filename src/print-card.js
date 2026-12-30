// The booklet on a catalogue card. Red, 2026-12-28: 「在我 hover 在上面的时候，可以翻开
// 几页，给人一种预览感」「每一个有 booklet 的都这么做」.
//
// At rest a card shows its cover, a plain picture on the page's own paper. When
// a pointer comes to rest on it, the same booklet the project opens on lies in
// that picture's place, opens, turns a few of its pages and stays open. When the
// pointer leaves, it closes in one go and is a picture again.
//
// It is the print mockup's paper (print-paper-model.js, -renderer.js) with a
// small controller of its own: no input on the pages, one leaf at a time, and
// the book moving over as softly as it does in the project (glide).
//
// Who owns the picture: the <img> until the booklet has covered it exactly, the
// canvas until the booklet has closed again, never both and never neither. The
// canvas comes and goes over the picture it repeats; what is seen to come is
// only the paper: its tone, its shadow, the shade along the spine.
//
// Used through print-mockup-entry.js, which loads it when it is wanted.
import { printPublications, paperStocks } from "./print-mockup-data.js"
import { PaperRenderer, primeFibre } from "./print-paper-renderer.js"
import { bookLayout, bookCamera, leafPose, leafPoint, stackPose, foldTilt, turnCenter, glide, glideAt, stepLeaf, liftGoal, LIFT_SECONDS, GLIDE_SECONDS, studioLight, wrapperFaces, clamp } from "./print-paper-model.js"

const PI = Math.PI
// The picture and the booklet change places in this time (s), at rest.
const SWAP_SECONDS = 0.14
// How long an open spread is looked at before the next page goes, from landing.
const LOOK_SECONDS = 0.6
// How long the book takes to move over (glide): opening, as in the project, and going home.
const OVER_SECONDS = GLIDE_SECONDS.auto, HOME_SECONDS = 0.5
// Going home everything is a little quicker than a page turned to be read; and
// quicker still when the whole catalogue waits for it.
const HURRY = 1.45, RUSH = 2.2
// A long lens: a card is small, and a page lifted towards the viewer has to
// stay between the rules of its row. Where they leave less room for it (a large
// window: the cards grow, the rules do not move away) the lens is longer still.
const FOV = 21
// The mockup's light, a little higher: shadows fall short, inside the row. How
// high depends on the room a card has under it (seat).
const LIGHT = { light: -0.52, lightElevation: 64, softness: 0.6, exposure: 1, tilt: 0, quality: "auto" }
// The closed booklet has to look like the picture whose place it takes, so its
// ink is the artwork's own: black is black and the paper is white, with next to
// no sheen. What the paper does to the ink is for the project's own page. Not
// where the paper is the point (a wrapper): there the picture is a picture of
// the booklet itself (publication.preview.cover, scripts/make-card-pages.mjs).
const PLAIN = { tint: [1, 1, 1], inkBlack: 0, inkSaturation: 1, spread: 0 }
const SHEEN = 0.12
// A picture that is a picture of the booklet already, as a face of a leaf.
const PRINTED = { ...PLAIN, grain: 0, roughness: 0.9, inkGloss: 0, showThrough: 0, caliper: 98, gsm: 52 }
const STOCK_KEYS = ["grain", "curl", "roughness", "inkGloss", "showThrough", "caliper", "gsm"]
// One is open while the one before it closes. More are not kept.
const STAGES = 2
// A stage nobody has used for this long gives its memory back (ms).
const STAGE_IDLE_MS = 30000
const reduced = matchMedia("(prefers-reduced-motion: reduce)")

/* ---------- the books ---------- */

const resolveUrl = (src) => new URL(src, new URL(document.body.dataset.base || "/", location.href)).href
// Pages for a card: the same pages at the size a card shows them
// (scripts/make-card-pages.mjs). A page drawn larger than that, on a very large
// window, is swapped for the full one by the renderer (hd). JPEG, not WebP:
// both engines decode a WebP again as it goes to the graphics card, 10 to 19 ms
// a page in the middle of a turn; a JPEG goes up in 1 or 2.
const cardPage = (page) => (page?.src ? { ...page, src: page.src.replace(/^assets\/booklets\/(.+)$/, "assets/booklets/card/$1"), hd: page.src } : page)

const books = new Map()
export function cardBook(id) {
  if (!books.has(id)) {
    const publication = printPublications[id]
    if (!publication?.preview) return null
    const version = publication.versions?.find((entry) => entry.id === publication.preview.version)
    const stock = { ...paperStocks[version?.stock || publication.stock], ...(publication.wrapper ? {} : PLAIN) }
    const wrapper = publication.wrapper || null
    const pages = wrapperFaces((version?.pages || publication.pages).map(cardPage), wrapper && { ...wrapper, front: cardPage(wrapper.front), back: cardPage(wrapper.back) }, wrapper && paperStocks[wrapper.stock])
    const settings = { ...LIGHT, ...Object.fromEntries(STOCK_KEYS.map((key) => [key, stock[key]])) }
    const layout = bookLayout({ ...publication, pages }, settings, stock)
    // A French-folded leaf is printed outside only: next to nothing shows through.
    if ((publication.plies || 1) > 1) settings.showThrough *= 0.06
    // The closed booklet's cover as it lies: how high, and how much narrower
    // than flat, since it dips into the binding along the spine.
    const closed = layout.scene(0).stacks.at(-1), pose = stackPose({ side: 1, aspect: layout.aspect, mech: layout.inner, rise: closed.rise, base: closed.base })
    const spine = leafPoint(pose, 0, 0, [0, 0, 0]), far = leafPoint(pose, 1, 0, [0, 0, 0])
    books.set(id, { id, pages, stock, settings, layout, aspect: layout.aspect, height: far[2], low: spine[2], lost: 1 - far[0], spreads: publication.preview.spreads, wrapped: Boolean(wrapper), cover: publication.preview.cover ? { ...cardPage({ src: publication.preview.cover }), src: publication.preview.cover, paper: PRINTED } : null })
  }
  return books.get(id)
}
const withReverse = (book, stack) => {
  const back = stack.pageIndex + (stack.side > 0 ? 1 : -1)
  const see = (book.pages[stack.pageIndex]?.paper || book.stock).seeThrough && stack.leaves > 1
  return { ...stack, reverse: book.pages[back] || null, under: see ? book.pages[stack.pageIndex + (stack.side > 0 ? 2 : -2)] || null : null, cover: book.layout.isCover(Math.floor(stack.pageIndex / 2)) }
}
const sceneOf = (book, spread, to = spread) => {
  const scene = book.layout.scene(spread, to === spread ? null : { direction: Math.sign(to - spread), to })
  // A booklet in a wrapper, closed from inside: the wrapper goes over with the
  // rest, round the outside, and what comes up is both sheets as they lie.
  if (to < spread && to === 0 && spread > 1 && book.cover) scene.leaf = { ...scene.leaf, down: book.cover }
  return { ...scene, stacks: scene.stacks.map((stack) => withReverse(book, stack)) }
}
// Several leaves turned as one do not curl like one of them: they swing over
// as a block and lie down without a tremble.
const blocks = new Map()
function blockOf(mech) {
  if (!blocks.has(mech)) blocks.set(mech, { ...mech, softness: mech.softness * 0.5, bendLength: mech.bendLength * 1.8, drape: 0, omegaFlex: 20, zetaFlex: 1, omegaRelease: Math.max(mech.omegaRelease, 11.5) })
  return blocks.get(mech)
}
const mechOf = (book, spread, to, leaf) => {
  const mech = book.layout.mechanicsFor(leaf.leafIndex)
  return Math.abs(to - spread) > 1 ? blockOf(book.wrapped ? book.layout.inner : mech) : mech
}
const pagesOf = (scene) => [...scene.stacks.flatMap((stack) => [stack.page, stack.reverse, stack.under]), scene.leaf?.up, scene.leaf?.down].filter(Boolean)
// Every page a preview shows, in the order it shows them (the script that
// makes the small pages asks too).
export function previewPages(id) {
  const book = cardBook(id), seen = new Set()
  let at = 0
  const go = (to) => { for (const page of pagesOf(sceneOf(book, at, to))) seen.add(page); at = to }
  book.spreads.forEach(go)
  go(0)
  return [...seen].filter((page) => page.src)
}

/* ---------- the stages ---------- */

// A canvas with its renderer. It goes from card to card; what it has loaded and
// compiled stays with it.
const stages = new Set()
let unavailable = false
function createStage() {
  const canvas = document.createElement("canvas")
  canvas.className = "card-book"
  canvas.setAttribute("aria-hidden", "true")
  canvas.setAttribute("role", "presentation")
  const stage = { canvas, book: null, live: null, idle: 0 }
  // The clicked row is copied, canvases and all (main.js), long after a frame.
  stage.renderer = new PaperRenderer(canvas, { resolveUrl, invalidate: () => wake(), onError() {}, preserve: true })
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); dropStage(stage) })
  stages.add(stage)
  return stage
}
function dropStage(stage) {
  if (stage.live) end(stage.live)
  clearTimeout(stage.idle)
  stages.delete(stage)
  stage.renderer.destroy()
  stage.canvas.remove()
}
function restStage(stage) {
  stage.live = null
  stage.canvas.remove()
  clearTimeout(stage.idle)
  // One stays as it is, programs built, until an article needs the memory.
  stage.idle = setTimeout(() => { if (!stage.live && stages.size > 1) dropStage(stage) }, STAGE_IDLE_MS)
}
function takeStage(book) {
  if (unavailable) return null
  const free = [...stages].filter((stage) => !stage.live)
  let stage = free.find((entry) => entry.book === book) || free[0]
  // Both are taken: nobody is cut short, but whoever is on the way home hurries,
  // and the card is asked again in a moment.
  if (!stage && stages.size >= STAGES) {
    for (const it of live.values()) if (it.leaving) it.quick = true
    return null
  }
  try { stage ||= createStage() } catch { unavailable = true; return null }
  clearTimeout(stage.idle)
  stage.book = book
  return stage
}

/* ---------- a live card ---------- */

const live = new Map()
let frame = 0, last = 0, timer = 0, held = false

// Where the canvas lies: over the picture, and as far above and below it as the
// card's row leaves room for a lifted page and its shadow. Its corner stands on
// the grid of device pixels, so the compositor never resamples it.
function seat(it) {
  const { card, media, stage } = it
  const box = media.getBoundingClientRect(), own = card.getBoundingClientRect(), dpr = globalThis.devicePixelRatio || 1
  if (box.width < 40 || box.height < 40) return false
  // The rules round the card: its row's, or, where cards stand one below the
  // other, the ones between them (each is the first line of the lower card).
  const row = card.closest(".project-row")?.getClientRects()[0]
  const stacked = (other) => { const next = other?.matches?.(".project-card") && other.getClientRects()[0]; return next && Math.abs(next.left - own.left) < 2 ? next : null }
  const before = stacked(card.previousElementSibling), after = stacked(card.nextElementSibling)
  const top = before ? own.top : row?.top ?? own.top - 24, bottom = after ? after.top : row?.bottom ?? own.bottom + 24
  const above = clamp(box.top - top - 1, 0, box.height * 0.4), below = clamp(bottom - box.bottom - 1, 0, box.height * 0.5)
  const down = (v) => Math.floor(v * dpr + 1e-3) / dpr, up = (v) => Math.ceil(v * dpr - 1e-3) / dpr
  const x0 = down(box.left), y0 = up(box.top - above), x1 = up(box.right), y1 = down(box.bottom + below)
  it.size = { width: box.width, height: box.height, dpr }
  it.overscan = { left: (box.left - x0) / box.width, right: (x1 - box.right) / box.width, top: (box.top - y0) / box.height, bottom: (y1 - box.bottom) / box.height }
  Object.assign(stage.canvas.style, { left: `${x0 - own.left}px`, top: `${y0 - own.top}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` })
  stage.renderer.setSize(x1 - x0, y1 - y0)
  // The cover lies exactly where the picture lies: as tall as the picture's
  // share of its box (styles.css, --image-scale), seen from the closed book's
  // own height. (Its place across: centerOf.)
  const share = Number.parseFloat(getComputedStyle(media.querySelector("img")).getPropertyValue("--image-scale")) || 1
  // At its highest a page's edge stands one page width above the table (in
  // every preview, within 2 %), and a tenth is left over between it and the rule.
  it.share = share
  const sheet = box.height * share, grow = 1 + ((box.height - sheet) / 2 + above) / (sheet / 2)
  const bare = it.book.aspect / 2 / share
  it.fov = Math.min(FOV, Math.atan(bare * (grow - 1) / grow / 1.1) * 360 / PI)
  it.reach = bare + it.book.height * Math.tan(it.fov * PI / 360)
  // By how much its spine lies inside the picture's edge, in page widths: it is
  // lower there, and so farther from the eye (trimPicture).
  const eye = it.reach / Math.tan(it.fov * PI / 360)
  it.hair = 0.5 - (0.5 - it.book.lost) * (eye - it.book.height) / (eye - it.book.low)
  it.pageWidth = sheet / it.book.aspect
  // The shadow of a page standing up falls this far below the sheet.
  const { settings, stock } = it.book, room = (box.height - sheet) / 2 + below
  const low = Math.atan(it.pageWidth * Math.cos(settings.light * 1.35) / (0.8 * room)) * 180 / PI
  it.light = { ...studioLight({ ...settings, lightElevation: clamp(low, settings.lightElevation, 80) }, stock.tint), specular: SHEEN }
  return true
}
// A wrapper's flap lies beside its cover (layout.centerFor), and a card is
// narrow: the book moves over as far as the flap needs.
function centerOf(it, spread) {
  // Closed, what is printed on the cover lies on what is printed on the picture.
  if (spread === 0) return 0.5 - it.book.lost
  const center = it.book.layout.centerFor(spread), room = Math.max(0, it.size.width / 2 / it.pageWidth - 1.1)
  const beside = it.book.wrapped && (spread === 1 || spread === it.book.layout.maxSpread - 1)
  return beside ? Math.sign(center) * Math.min(Math.abs(center), room) : center
}
// Where the book is bound for. It goes with its page (turnCenter), but for the
// wrapper between its closed cover and its flap: that flap takes all the room
// there is, so the book is out of its way before it comes down, and stays there
// until the flap stands upright again.
function placeGoal(it) {
  const t = it.turn
  if (!t) return centerOf(it, it.spread)
  const on = t.mode === "auto" || t.target === PI
  if (it.book.wrapped && it.spread + t.to === 1) {
    const right = t.leaf.side > 0
    return centerOf(it, right === on || (right ? t.theta : PI - t.theta) > PI / 2 ? 1 : 0)
  }
  return turnCenter(t.scene, t.theta, on ? 1 : -1)
}
function cameraFor(it) {
  return bookCamera({ stageWidth: it.size.width, stageHeight: it.size.height, aspect: it.book.aspect, center: it.place.x, fov: it.fov, overscan: it.overscan, reach: it.reach })
}

// The <img> under the canvas. Its own rules say `visible !important` in several
// states of the catalogue, so this is said on the element.
function hidePicture(it, hidden) {
  if (it.hidden === hidden) return
  it.hidden = hidden
  if (hidden) it.picture.style.setProperty("visibility", "hidden", "important")
  else it.picture.style.removeProperty("visibility")
}

// The booklet is a hair smaller than its picture: its cover dips into the binding
// along the spine, and its edges are soft within the last pixel. The picture
// gives way by as much while the two change places; else that hair would go, and
// come back, in one frame.
function trimPicture(it, share) {
  const { style, naturalWidth: w, naturalHeight: h } = it.picture
  if (!share) { style.removeProperty("clip-path"); return }
  const shown = w * Math.min(it.size.width / w, it.size.height / h), pixel = 1 / it.size.dpr / it.share
  style.setProperty("clip-path", `inset(${(1.3 * pixel * share).toFixed(3)}px 0 0 ${((it.size.width - shown) / 2 + (shown * it.hair + pixel / 2) * share).toFixed(3)}px)`, "important")
}

function turnTo(it, to) {
  const { book } = it, scene = sceneOf(book, it.spread, to), mech = mechOf(book, it.spread, to, scene.leaf), grip = [0.97, -book.aspect * 0.32]
  scene.center = centerOf(it, it.spread); scene.centerTo = centerOf(it, to)
  it.turn = { to, scene, leaf: scene.leaf, mech, grip, mode: "auto", clock: 0, target: PI, landed: 0, theta: 0, thetaVel: 0, bend: 0, bendVel: 0, tilt: foldTilt(grip, book.aspect, mech, 0, null), tiltVel: 0 }
}
// Sends the page in the air on or back.
function sendTurn(it, on) {
  if (!it.turn) return
  it.turn.mode = "free"
  it.turn.target = on ? PI : 0
}
const nextSpread = (it) => it.book.spreads.find((spread) => spread > it.spread) ?? null

// What comes next, once no page is in the air: home if the pointer has gone,
// else the next page of the preview, when it has been looked at and is loaded.
// Answers how long there is nothing to do (s), or null.
function decide(it) {
  if (it.turn || it.alpha < 1) return null
  if (it.held) return null
  if (it.leaving) {
    if (it.spread > 0) { turnTo(it, 0); return null }
    if (!(it.place.left > 0)) it.home = true
    return null
  }
  const to = nextSpread(it)
  if (to === null) return null
  if (it.looked < LOOK_SECONDS && it.spread > 0) return LOOK_SECONDS - it.looked
  const pages = pagesOf(sceneOf(it.book, it.spread, to))
  // (One that could not be loaded would be an empty sheet: it stays as it lies.)
  if (!it.stage.renderer.areReady(pages) || pages.some((page) => it.stage.renderer.entry(page)?.state === "failed")) return null
  turnTo(it, to)
  return null
}

function step(it, dt) {
  // The first frame lies under the picture until the booklet is complete.
  if (!it.ready) return
  const want = it.home ? 0 : 1
  if (it.alpha !== want) {
    it.alpha = clamp(it.alpha + Math.sign(want - it.alpha) * dt / SWAP_SECONDS)
    trimPicture(it, it.alpha)
    if (it.alpha === 1) hidePicture(it, true)
  }
  const pace = it.leaving ? it.quick ? RUSH : HURRY : 1
  glide(it.place, placeGoal(it), dt, it.leaving ? HOME_SECONDS * HURRY / pace : OVER_SECONDS)
  const t = it.turn
  if (!t) { it.looked += dt; return }
  let angle = t.target, omega = t.mech.omegaRelease * pace
  if (t.mode === "auto") {
    t.clock += dt * pace
    angle = liftGoal(t.clock); omega = 26
    if (t.clock >= LIFT_SECONDS) { t.mode = "free"; t.target = PI }
  }
  // Rice paper lets through what it touches: there the last hundredth of a page
  // is to be seen as well, and is gone through a little faster.
  const sheer = it.leaving && t.mode === "free" && (t.leaf.up?.paper || t.leaf.down?.paper)?.seeThrough > 0, seen = sheer ? 0.1 : 1
  if (sheer && Math.abs(t.theta - t.target) < 0.03) omega *= 1.9
  const { settled } = stepLeaf(t, { goal: angle, omega, held: t.mode === "auto" }, t.mech, it.book.aspect, dt)
  if (t.mode === "free" && Math.abs(t.theta - t.target) < 0.05) t.landed += dt
  // Going home the next move begins as soon as nothing of this one is to be seen.
  const near = it.leaving && t.mode === "free" && Math.abs(t.theta - t.target) < 0.01 * seen && Math.abs(t.bend) < 0.02 * seen && Math.abs(t.thetaVel) < 0.25 * seen
  if (t.mode === "free" && (settled || near)) {
    if (t.target === PI) it.spread = t.to
    it.looked = t.landed
    it.turn = null
  }
}

function draw(it) {
  const { book, stage, turn } = it
  const scene = turn ? turn.scene : (it.rest?.spread === it.spread ? it.rest : (it.rest = { spread: it.spread, ...sceneOf(book, it.spread) }))
  const pose = turn && leafPose({ theta: turn.theta, bend: turn.bend, tilt: turn.tilt, grip: turn.grip, aspect: book.aspect, mech: turn.mech, side: turn.leaf.side, rise0: turn.leaf.rise0, rise1: turn.leaf.rise1, base0: turn.leaf.base0, base1: turn.leaf.base1 })
  const ahead = nextSpread(it), next = ahead === null ? [] : pagesOf(sceneOf(book, it.spread, ahead))
  const ready = stage.renderer.render({
    camera: cameraFor(it), aspect: book.aspect, stacks: scene.stacks, leaf: turn?.leaf || null, leafPose: pose, leafFold: null, fold: false, single: false, loupe: false,
    leafKey: turn ? [book.id, it.spread, turn.to, turn.theta, turn.bend, turn.tilt].join("/") : "",
    mech: book.layout.inner, settings: book.settings, stock: book.stock, light: it.light, lighting: it.light,
    detail: { zoomed: false, pagePixels: it.pageWidth * it.size.dpr },
    // On its way home it asks for nothing more, but keeps what it has: the
    // cover it closes with was the first page it showed.
    preload: it.leaving ? it.pages.filter((page) => stage.renderer.areReady([page])) : [...next, ...(book.cover ? [book.cover] : []), ...it.pages],
  })
  // It begins once its cover and the pages behind it are there.
  if (!it.ready && ready && stage.renderer.areReady(next)) it.ready = true
  const seen = it.ready ? String(it.alpha) : "0"
  if (seen !== it.seen) stage.canvas.style.opacity = it.seen = seen
  // Passed on to a copy of its card (passCard): it is drawn there.
  if (it.paint) { it.paint.clearRect(0, 0, it.card.width, it.card.height); it.paint.drawImage(stage.canvas, 0, 0) }
}

/* ---------- one clock for all of them ---------- */

function wake() {
  clearTimeout(timer); timer = 0
  if (!frame && !held && live.size && !document.hidden) frame = requestAnimationFrame(tick)
}
function tick(time) {
  frame = 0
  const dt = last ? clamp((time - last) / 1000, 0, 0.05) : 1 / 60
  last = time
  let again = false, pause = Infinity
  for (const it of [...live.values()]) {
    step(it, dt)
    if ((it.home && it.alpha === 0) || (it.paint && !it.card.isConnected)) { end(it); continue }
    const wait = it.ready ? decide(it) : null
    // The picture is back before the booklet begins to go.
    if (it.home) { trimPicture(it, it.alpha); hidePicture(it, false); it.beforeSwap?.(); it.beforeSwap = null }
    try { draw(it) } catch { giveUp(); return }
    if (it.paint && !it.turn && !(it.place.left > 0)) { end(it); continue }
    if (it.turn || it.place.left > 0 || it.alpha !== (it.home ? 0 : 1)) again = true
    else if (wait !== null) pause = Math.min(pause, wait)
  }
  // One frame ahead and never two: the renderer may have asked for it already.
  if (again) { wake(); return }
  if (frame) return
  // Nothing moves and nothing is drawn. The clock goes on with the next page,
  // or when a picture has loaded (the renderer's invalidate).
  last = 0
  if (pause < Infinity) timer = setTimeout(() => { for (const it of live.values()) if (!it.turn) it.looked = Math.max(it.looked, LOOK_SECONDS); wake() }, pause * 1000)
}
document.addEventListener("visibilitychange", () => { last = 0; if (document.hidden) { cancelAnimationFrame(frame); frame = 0; clearTimeout(timer) } else wake() })
// Less motion wanted, from now on.
reduced.addEventListener("change", () => { if (reduced.matches) dropAllCards() })
// A window that gets another size lays its cards out anew: the booklet is not
// carried through that.
addEventListener("resize", () => { for (const it of [...live.values()]) end(it) })
// But near the top of the page a card grows while the page is scrolled (the
// column follows the header's logo). The picture says so, before the frame is
// painted; its box would say so late (performance-prelude.js).
const grown = new ResizeObserver((entries) => {
  // In steps of a fifth of a pixel, which offsetWidth would not tell.
  for (const { target, contentRect } of entries) for (const it of live.values()) if (it.picture === target && !it.paint && Math.max(Math.abs(contentRect.width - it.size.width), Math.abs(contentRect.height - it.size.height)) > 0.02) { if (seat(it)) draw(it) }
})

// This machine cannot draw paper after all: the cards stay pictures.
function giveUp() {
  unavailable = true
  dropAllCards({ free: true })
}
// The booklet is gone and the picture is back, now.
function end(it) {
  if (live.get(it.card) !== it) return
  live.delete(it.card)
  grown.unobserve(it.picture)
  // (In a copied row it is done with its picture, which is the bar's by now.)
  if (!it.paint) { hidePicture(it, false); trimPicture(it, 0) }
  delete it.card.dataset.bookletLive
  restStage(it.stage)
  it.done.forEach((resolve) => resolve())
}

/* ---------- what the catalogue says ---------- */

/**
 * The pointer rests on this card. false: not at this moment, ask again; null:
 * not on this machine, or not with this picture.
 */
export function openCard(card) {
  const now = live.get(card)
  if (now) {
    // Back before it was home: from here on it opens again.
    if (!now.leaving) return true
    now.leaving = now.home = now.held = now.quick = false
    now.beforeSwap = null
    if (now.turn && now.turn.to < now.spread) sendTurn(now, now.turn.theta > PI * 0.6)
    wake()
    return true
  }
  const book = cardBook(card.dataset.booklet), media = card.querySelector(".project-media"), picture = media?.querySelector(":scope > img")
  if (reduced.matches || unavailable || !book || !picture || (picture.complete && !picture.naturalWidth)) return null
  const stage = picture.complete && takeStage(book)
  if (!stage) return unavailable ? null : false
  const it = { card, media, picture, book, stage, place: glideAt(0.5), spread: 0, turn: null, looked: 0, alpha: 0, ready: false, leaving: false, home: false, hidden: false, pages: previewPagesOf(book), done: [] }
  stage.live = it
  live.set(card, it)
  if (!seat(it)) { end(it); return null }
  it.place = glideAt(centerOf(it, 0))
  stage.canvas.style.opacity = "0"
  card.dataset.bookletLive = "true"
  card.append(stage.canvas)
  grown.observe(picture)
  wake()
  return true
}
const previewed = new Map()
function previewPagesOf(book) {
  if (!previewed.has(book)) previewed.set(book, previewPages(book.id))
  return previewed.get(book)
}

/**
 * The pointer has left. Resolves once the card is a picture again. beforeSwap is
 * called when the closed booklet still covers that picture, exactly.
 */
export function closeCard(card, { quick = false, beforeSwap = null } = {}) {
  const it = live.get(card)
  if (!it) return Promise.resolve()
  it.quick ||= quick
  it.beforeSwap = beforeSwap || it.beforeSwap
  if (!it.ready || it.alpha === 0) { end(it); return Promise.resolve() }
  it.held = false
  if (!it.leaving) {
    it.leaving = true
    // Not open yet: back to the picture. A page in the air falls back, or
    // lands if it is well over; then the book closes.
    if (it.turn && it.turn.to > it.spread) sendTurn(it, it.turn.theta > PI * 0.56)
  }
  // Also if it was leaving already: held on its way, its clock stands still.
  wake()
  return new Promise((resolve) => it.done.push(resolve))
}

/** Turn no further page: what is in the air comes down, then it lies still. */
export function holdCard(card) { const it = live.get(card); if (it) it.held = true }

/**
 * The card is needed now, but its row has been copied and goes out, its canvas
 * with it (`copy`). A page still in the air comes down in that copy on its way,
 * and a booklet still moving over gets there.
 */
export function passCard(card, copy) {
  const it = live.get(card)
  if (!it) return
  const paint = (it.turn || it.place.left > 0) && copy?.getContext("2d")
  if (!paint) { end(it); return }
  live.delete(card)
  grown.unobserve(it.picture)
  hidePicture(it, false); trimPicture(it, 0)
  delete card.dataset.bookletLive
  it.stage.canvas.remove()
  it.done.splice(0).forEach((resolve) => resolve())
  Object.assign(it, { card: copy, paint, held: true, leaving: false })
  live.set(copy, it)
  wake()
}

/** The card is needed for something else: a picture again, in this very call. */
export function dropCard(card) { const it = live.get(card); if (it) end(it) }
export const cardIsLive = (card) => live.has(card)
export const liveCards = () => [...live.values()].filter((it) => !it.paint).map((it) => it.card)
export function dropAllCards({ free = false } = {}) {
  for (const it of [...live.values()]) end(it)
  if (free) for (const stage of [...stages]) dropStage(stage)
}

/** Ahead of the first pointer: a stage with its programs built, the papers. */
export function warmCards(ids) {
  for (const id of ids) {
    const book = cardBook(id)
    if (book) for (const stock of [book.stock, ...book.pages.map((page) => page.paper).filter(Boolean)]) primeFibre(stock.fibre)
  }
  // What the first turn of each shows, into the browser's cache.
  for (const id of ids) {
    const book = cardBook(id)
    if (book) for (const page of pagesOf(sceneOf(book, 0, book.spreads[0]))) if (page.src) fetch(resolveUrl(page.src), { priority: "low" }).catch(() => {})
  }
  const book = ids.map(cardBook).find(Boolean)
  if (!book || reduced.matches || unavailable || stages.size) return
  let stage
  try { stage = createStage() } catch { unavailable = true; return }
  stage.book = book
  stage.renderer.setSize(8, 8)
  // Closed, far too small to see: enough to load its cover and build the programs.
  const scene = sceneOf(book, 0), camera = bookCamera({ stageWidth: 8, stageHeight: 8, aspect: book.aspect, center: 0.5, fov: FOV }), light = studioLight(book.settings, book.stock.tint)
  let tries = 0
  const go = () => {
    if (stage.live || !stages.has(stage) || document.hidden || tries++ > 600) return
    let ready
    try { ready = stage.renderer.render({ camera, aspect: book.aspect, stacks: scene.stacks, leaf: null, leafPose: null, leafFold: null, fold: false, single: false, loupe: false, leafKey: "", mech: book.layout.inner, settings: book.settings, stock: book.stock, light, lighting: light, detail: null, preload: [] }) } catch { giveUp(); return }
    if (!ready) setTimeout(go, 30)
  }
  go()
}

/**
 * For scripts/make-card-pages.mjs: the closed booklet by itself, seen straight
 * from above and filling the picture, `width` pixels wide.
 */
export async function coverPicture(id, width) {
  const book = cardBook(id), scene = sceneOf(book, 0), aspect = book.aspect, height = Math.round(width * aspect)
  const canvas = document.createElement("canvas"), dpr = globalThis.devicePixelRatio || 1
  const renderer = new PaperRenderer(canvas, { resolveUrl, invalidate() {}, onError() {}, preserve: true })
  renderer.setSize(width / dpr, height / dpr)
  const light = { ...studioLight(book.settings, book.stock.tint), specular: SHEEN }
  const fov = 6, full = (page) => (page?.hd ? { ...page, src: page.hd, hd: undefined } : page)
  const stacks = scene.stacks.map((stack) => ({ ...stack, page: full(stack.page), reverse: full(stack.reverse), under: full(stack.under) }))
  // Print on print, as a card shows it (seat, centerOf).
  const camera = bookCamera({ stageWidth: width, stageHeight: height, aspect, center: 0.5 - book.lost, fov, reach: aspect / 2 + book.height * Math.tan(fov * PI / 360) })
  for (let i = 0; i < 400; i++) {
    const ready = renderer.render({ camera, aspect, stacks, leaf: null, leafPose: null, leafFold: null, fold: false, single: false, loupe: false, leafKey: "", mech: book.layout.inner, settings: { ...book.settings, quality: "high" }, stock: book.stock, light, lighting: light, detail: null, preload: [] })
    if (ready && !renderer.getStats().pendingTextures) break
    await new Promise((resolve) => setTimeout(resolve, 30))
  }
  const out = document.createElement("canvas")
  out.width = width; out.height = height
  // The sheet ends a hair inside the picture (the dip along the spine, the soft
  // edge): a slightly larger one under it, so that the picture is paper to its edges.
  const context = out.getContext("2d"), over = 0.008
  context.drawImage(canvas, -width * over, -height * over, width * (1 + over * 2), height * (1 + over * 2))
  context.drawImage(canvas, 0, 0, width, height)
  const size = [canvas.width, canvas.height]
  renderer.destroy()
  return { canvas: out, size }
}

/** For the audits: what a card is doing, and a clock of their own. */
export const cardTest = {
  state(card) {
    const it = live.get(card)
    return it ? { ready: it.ready, alpha: it.alpha, spread: it.spread, turning: Boolean(it.turn), theta: it.turn?.theta ?? 0, center: it.place.x, gliding: it.place.left > 0, leaving: it.leaving, picture: !it.hidden } : null
  },
  // hold(true): the clock stands still but for advance().
  hold(on) { held = on; cancelAnimationFrame(frame); frame = 0; clearTimeout(timer); last = 0; if (!on) wake() },
  advance(seconds, dt = 1 / 60) {
    let time = 1
    last = time
    for (let i = 0, n = Math.round(seconds / dt); i < n; i++) { time += dt * 1000; tick(time); cancelAnimationFrame(frame); frame = 0; clearTimeout(timer) }
    last = 0
    wake()
  },
  stages: () => [...stages].map((stage) => ({ book: stage.book?.id, live: Boolean(stage.live), ...stage.renderer.getStats() })),
}

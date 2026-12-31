// The booklet on a catalogue card. Red, 2026-12-28: 「在我 hover 在上面的时候，可以翻开
// 几页，给人一种预览感」「每一个有 booklet 的都这么做」.
//
// At rest a card shows its cover, a plain picture lying on its shadow on the page's
// own paper, as high as the card's frame (Red, 2026-12-29). When
// a pointer comes to rest on it, the same booklet the project opens on lies in
// that picture's place, opens, and turns page after page for as long as the
// pointer stays, until it lies closed on its back cover (Red, 2026-12-29:
// 「如果用户一直在 hover，能够翻页到最后一页」). When the pointer leaves, wherever that
// is, a hand closes it, calmly and in one movement, and it is a picture again.
//
// It is the print mockup's paper (print-paper-model.js, -renderer.js) with a
// small controller of its own: no input on the pages, one leaf at a time, and
// the book moving over as softly as it does in the project (glide).
//
// Who owns the picture: the <img> until the booklet has covered it exactly, the
// canvas until the booklet has closed again, never both and never neither. The
// canvas comes and goes over the picture it repeats, and its shadow over the
// picture's; what is seen to come is only the paper's tone. The shade along the spine
// lies on the resting picture as well (styles.css, .card-spine).
//
// Used through print-mockup-entry.js, which loads it when it is wanted.
import { printPublications, paperStocks } from "./print-mockup-data.js"
import { PaperRenderer, fibresElsewhere, primeFibre } from "./print-paper-renderer.js"
import { bookLayout, bookCamera, leafPose, leafPoint, stackPose, foldTilt, turnCenter, glide, glideAt, stepLeaf, springStep, carried, GLIDE_SECONDS, studioLight, wrapperFaces, clamp } from "./print-paper-model.js"

const PI = Math.PI
// The booklet comes over its picture in this time (s), at rest, and goes again; and the
// picture from under the booklet, and back.
const SWAP_SECONDS = 0.14, UNDER_SECONDS = 0.1
// How long an open spread is looked at before the next page goes, from landing.
const LOOK_SECONDS = 0.6
// How long the book takes to move over (glide) as it opens, as in the project.
const OVER_SECONDS = GLIDE_SECONDS.auto
// Going home, a hand closes the book: its pages go over in one movement, from rest
// to rest, and the book moves back to its place in the same time (Red, 2026-12-29:
// 「翻页翻回去能够更佳优雅一些，目前有点太快太急躁了」; they were thrown over, in a third
// of a second). Only when the whole catalogue waits for it, it is this much quicker.
const CLOSE_SECONDS = 1.05, RUSH = 5
// A page further in that is still in the air comes down first, a little quicker than
// one turned to be read. The hand that takes back a cover it is just opening needs
// this long to turn round (s).
const LAND = 1.2, TURN_ROUND = 0.22
// The hand goes across from the one side to the other as the book itself does (glide):
// from rest to rest with the least jerk. Seen from above that is what is seen of a
// page, how far across its edge is. This is the angle that goes with it. (Kept in
// bounds: just before the end the sum is a hair above 1, and there is no such angle.)
const closing = (share) => { const x = clamp(share); return Math.acos(clamp(1 - 2 * x * x * x * (10 + x * (6 * x - 15)), -1, 1)) }
// Where a page is held, from the middle of its edge down (in heights): by its lower
// part. Rice paper hangs from a hand: brought home like that it goes aslant, past the
// rule above it, so then it is taken further up.
const HOLD = 0.32, HOLD_UP = 0.06
// One turned to be read is carried over by a finger, all the way (carried): low on its outer edge, never
// twice in the same place. How long that takes (s): the softer the paper, the longer.
const HOLDS = [0.33, 0.2, 0.4, 0.13, 0.28, 0.37], OVER = (mech) => 0.95 + 0.5 * mech.softness
// So far of its way the finger has it; then it lets go, and the page falls and springs straight by itself.
const LETS_GO = 0.7
// How closely the pages keep to that hand, and so how long they are behind it (s).
// The book goes with its page, not with the hand: it sets off when the page has left
// the table, and both lie still at the same moment. (It was ahead of its page by a
// tenth of its width; a pointer that came back half way saw the page cut off by the
// side of the card.)
const CLOSE_GRIP = 20, BEHIND = 2 / CLOSE_GRIP, LIFTED = 0.1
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
// A picture of the closed booklet, front or back (scripts/make-card-pages.mjs).
const closedPicture = (src) => (src ? { src, hd: src, paper: PRINTED } : null)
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
    const closed = layout.scene(0).stacks.at(-1), pose = stackPose({ side: 1, aspect: layout.aspect, mech: layout.inner, rise: closed.rise, base: closed.base, lies: closed.lies })
    const spine = leafPoint(pose, 0, 0, [0, 0, 0]), far = leafPoint(pose, 1, 0, [0, 0, 0])
    const { first, cover, back } = publication.preview
    books.set(id, { id, pages, stock, settings, layout, aspect: layout.aspect, height: far[2], low: spine[2], lost: 1 - far[0], first, last: layout.maxSpread, wrapped: Boolean(wrapper), cover: closedPicture(cover), back: closedPicture(back), coming: [], home: [], lying: [] })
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
  // rest, round the outside, and what comes up is both sheets as they lie. From
  // its back cover so is what goes down.
  if (to < spread && to === 0 && spread > 1 && book.cover) scene.leaf = { ...scene.leaf, down: book.cover, up: (spread === book.last && book.back) || scene.leaf.up }
  return { ...scene, stacks: scene.stacks.map((stack) => withReverse(book, stack)) }
}
// Several leaves turned as one do not curl like one of them: they swing over
// as a block and lie down without a tremble.
const blocks = new Map()
function blockOf(mech) {
  if (!blocks.has(mech)) blocks.set(mech, { ...mech, softness: mech.softness * 0.5, bendLength: mech.bendLength * 1.8, drape: 0, omegaFlex: 20, zetaFlex: 1, omegaRelease: Math.max(mech.omegaRelease, 11.5) })
  return blocks.get(mech)
}
// (So does a cover by itself as the booklet is closed: the hand lies flat on it.)
const mechOf = (book, spread, to, leaf) => {
  const mech = book.layout.mechanicsFor(leaf.leafIndex)
  return Math.abs(to - spread) > 1 || (to < spread && !book.wrapped) ? blockOf(book.wrapped ? book.layout.inner : mech) : mech
}
const pagesOf = (scene) => [...scene.stacks.flatMap((stack) => [stack.page, stack.reverse, stack.under]), scene.leaf?.up, scene.leaf?.down].filter(Boolean)
// The spread after this one: the one it is opened at, then one turn each, to the
// back cover. null: it lies on that.
const nextSpread = (book, spread) => (spread >= book.last ? null : Math.max(spread + 1, book.first))
// The pages it takes to go home from a spread: what goes over then, and the
// closed booklet as it lies. And those of the next turn: it goes on only to where
// it could go home from.
const homePages = (book, spread) => (book.home[spread] ||= [...new Set([...(spread > 0 ? pagesOf(sceneOf(book, spread, 0)) : []), ...pagesOf(sceneOf(book, 0))])])
const comingPages = (book, spread) => {
  const to = nextSpread(book, spread)
  return (book.coming[spread] ||= to === null ? [] : [...new Set([...pagesOf(sceneOf(book, spread, to)), ...homePages(book, to)])])
}
// What is seen while it lies at a spread. A closing booklet may be called back there.
const lyingPages = (book, spread) => (book.lying[spread] ||= pagesOf(sceneOf(book, spread)))
// Every page a card shows, in the order it shows them (for the script that makes
// the small pages).
export function previewPages(id) {
  const book = cardBook(id), seen = new Set()
  for (let at = 0; at !== null; at = nextSpread(book, at)) for (const page of comingPages(book, at)) seen.add(page)
  return [...seen].filter((page) => page.src)
}

/* ---------- the stages ---------- */

// The lens over a card: a page standing up, its edge one page width above the table (in
// every preview, within 2 %), stays a tenth below the rule. `half`: the cover's half
// height, `grow`: that and the room over it, in shares of it.
const lensOver = (half, grow) => clamp(Math.atan(half * (grow - 1) / grow / 1.3) * 360 / PI, 1.2, FOV)
// The lamp over a card: so high that the shadow of a page standing up ends in the room there is under the
// sheet (in page widths).
const lampOver = ({ settings }, room) => ({ ...settings, lightElevation: clamp(Math.atan(Math.cos(settings.light * 1.35) / (0.8 * room)) * 180 / PI, settings.lightElevation, 82) })
// By how much the closed booklet's spine lies inside the edge of its picture, in page
// widths: it is lower there, and so farther from the eye.
const hairOf = (book, fov, reach) => { const eye = reach / Math.tan(fov * PI / 360); return 0.5 - (0.5 - book.lost) * (eye - book.height) / (eye - book.low) }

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
  // Another booklet begins on it as on a new one: nothing is drawn before all of it is there, one upload a frame and
  // its paper from the worker. Taken as drawn already, it waited in one frame for the rice paper: 0.16 s (Safari 0.32).
  if (stage.book !== book) stage.renderer.drawn = false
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
  // (Of the card itself, not getBoundingClientRect: for the second card of a row that answers from a store,
  // performance-prelude.js, and after a new size of the window with its place from before. The booklet was drawn thousands
  // of pixels beside its card, which stood empty.)
  const box = media.getBoundingClientRect(), own = card.getClientRects()[0] || box, dpr = globalThis.devicePixelRatio || 1
  if (box.width < 40 || box.height < 40) return false
  // The rules round the card: its row's, or, where cards stand one below the
  // other, the ones between them (each is the first line of the lower card).
  const row = card.closest(".project-row")?.getClientRects()[0]
  const stacked = (other) => { const next = other?.matches?.(".project-card") && other.getClientRects()[0]; return next && Math.abs(next.left - own.left) < 2 ? next : null }
  const before = stacked(card.previousElementSibling), after = stacked(card.nextElementSibling)
  // (Under an open bar the row has no box of its own, and that bar ends where the card begins.)
  const top = before || (!row && card.previousElementSibling?.matches(".project-card")) ? own.top : row?.top ?? own.top - 24, bottom = after ? after.top : row?.bottom ?? own.bottom + 24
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
  it.share = share
  const sheet = box.height * share, grow = 1 + ((box.height - sheet) / 2 + above) / (sheet / 2)
  const bare = it.book.aspect / 2 / share
  it.fov = lensOver(bare, grow)
  it.reach = bare + it.book.height * Math.tan(it.fov * PI / 360)
  it.pageWidth = sheet / it.book.aspect
  // The shade round it has gone where the rule over it is.
  it.beyond = clamp(((box.height - sheet) / 2 + above) / it.pageWidth, 0.02, 0.13)
  // The shadow of a page standing up falls this far below the sheet.
  it.light = { ...studioLight(lampOver(it.book, ((box.height - sheet) / 2 + below) / it.pageWidth), it.book.stock.tint), specular: SHEEN }
  return true
}
// A wrapper's flap lies beside its cover (layout.centerFor), and a card is
// narrow: the book moves over as far as the flap needs.
function centerOf(it, spread) {
  // Closed, what is printed on the cover lies on what is printed on the picture;
  // and its back cover, on the other side of the spine, lies there too.
  if (spread === 0) return 0.5 - it.book.lost
  if (spread === it.book.last) return it.book.lost - 0.5
  const center = it.book.layout.centerFor(spread), room = Math.max(0, it.size.width / 2 / it.pageWidth - 1.1)
  const beside = it.book.wrapped && (spread === 1 || spread === it.book.layout.maxSpread - 1)
  return beside ? Math.sign(center) * Math.min(Math.abs(center), room) : center
}
// Where the book is bound for. It goes with its page (turnCenter), but for the
// wrapper between a closed cover and its flap, at either end: that flap takes all
// the room there is, so the book is out of its way before it comes down, and
// stays there until the flap stands upright again.
function placeGoal(it) {
  const t = it.turn, { book } = it
  if (!t) return centerOf(it, it.spread)
  const on = t.target === PI
  const flap = !book.wrapped ? null : it.spread + t.to === 1 ? 1 : it.spread + t.to === book.last * 2 - 1 ? book.last - 1 : null
  if (flap !== null) {
    const opens = t.to === flap, open = opens ? t.theta > PI / 2 : t.theta < PI / 2
    return centerOf(it, opens === on || open ? flap : flap === 1 ? 0 : book.last)
  }
  // (By its root: the edge of a soft page is up long before that is off the side it lay on.)
  return turnCenter(t.scene, t.theta, on && (t.mode !== "close" || t.theta - Math.max(0, t.bend) > LIFTED) ? 1 : -1)
}
function cameraFor(it) {
  return bookCamera({ stageWidth: it.size.width, stageHeight: it.size.height, aspect: it.book.aspect, center: it.place.x, fov: it.fov, overscan: it.overscan, reach: it.reach })
}

// What lies under the canvas: the <img>, the shade on it, the shadow round it. alpha: how
// much of the booklet is over them; under: how much of the picture is still there. One of
// the two is always there whole: the booklet comes over the picture, then that goes from
// under it, and on the way home it is back before the booklet begins to go. Changed for
// each other in one frame they would show: they are the same but for a pixel all round,
// where the booklet's sheet is soft and lies as paper does. The shadow goes as the
// booklet's own comes, two would be darker than either (and dots, if they are under the
// booklet by now, throw none). The picture's own rules say `visible !important` in several
// states of the catalogue, so this is said on the elements.
function layUnder(it, alpha = it.alpha, under = it.under) {
  // (In a copied row they are the bar's by now, passCard.)
  if (it.paint) return
  const say = (node, values) => { for (const [name, value] of Object.entries(values)) if (value === null) node?.style.removeProperty(name); else node?.style.setProperty(name, value, "important") }
  for (const node of [it.picture, it.spine]) say(node, { visibility: under ? null : "hidden", opacity: under < 1 ? under.toFixed(3) : null, transition: under < 1 ? "none" : null })
  say(it.shadow, { opacity: alpha ? (it.dots ? "0" : (1 - alpha).toFixed(3)) : null, transition: alpha ? "none" : null })
}

function turnTo(it, to) {
  const { book } = it, scene = sceneOf(book, it.spread, to), mech = mechOf(book, it.spread, to, scene.leaf)
  const grip = [0.97, -book.aspect * (!it.leaving ? HOLDS[it.spread % HOLDS.length] : mech.drape ? HOLD_UP : HOLD)]
  scene.center = centerOf(it, it.spread); scene.centerTo = centerOf(it, to)
  // The last page a finger brings over takes the book along, but only once all of it is up: its upper corner comes
  // last, and would be cut off by the side of the card.
  if (!it.leaving && to === book.last) scene.centerSpan = [0.36, 1]
  it.turn = { to, scene, leaf: scene.leaf, mech, grip, mode: it.leaving ? "close" : "auto", clock: 0, since: TURN_ROUND, target: PI, landed: 0, theta: 0, thetaVel: 0, bend: 0, bendVel: 0, tilt: it.leaving ? foldTilt(grip, book.aspect, mech, 0, null) : 0, tiltVel: 0, curl: 0, curlVel: 0, taut: null }
}
// The hand turns round with the page it has: a cover only just being opened is taken
// back, and what was on its way home goes back too when the pointer is there again
// (`on`: the other way about). From where the page is, as far on its way as it already
// lies, and the book with it: thrown back by itself, the page was there long before
// the book, and was cut off by the side of its card.
function takeBack(it, on = false) {
  const t = it.turn
  let low = 0, high = 1
  for (let i = 0; i < 20; i++) { const middle = (low + high) / 2; if (closing(middle) < (on ? t.theta : PI - t.theta)) low = middle; else high = middle }
  // The hand needs the time it takes to turn round, the longer the less the page is
  // going its way already: one that lies still at its start is simply taken up.
  const speed = (closing(low + 0.01) - closing(low - 0.01)) / (0.02 * CLOSE_SECONDS), other = Math.abs((on ? speed : -speed) - t.thetaVel) / 3.6
  // (On rice paper the hand slides to where it holds it now: step.)
  Object.assign(t, { mode: "close", target: on ? PI : 0, clock: low * CLOSE_SECONDS, since: TURN_ROUND * (1 - clamp(other)), slides: t.mech.drape ? -it.book.aspect * (it.leaving ? HOLD_UP : HOLD) : null })
}

// What comes next, once no page is in the air: home if the pointer has gone,
// else the next page, when this one has been looked at and that one is loaded.
// Answers how long there is nothing to do (s), or null.
function decide(it) {
  if (it.turn || it.alpha < 1) return null
  if (it.held) return null
  if (it.leaving) {
    if (it.spread > 0) { turnTo(it, 0); return null }
    if (!(it.place.left > 0)) it.home = true
    return null
  }
  const to = nextSpread(it.book, it.spread)
  if (to === null) return null
  if (it.looked < LOOK_SECONDS && it.spread > 0) return LOOK_SECONDS - it.looked
  const pages = comingPages(it.book, it.spread)
  // (One that could not be loaded would be an empty sheet: it stays as it lies.)
  if (!it.stage.renderer.areReady(pages) || pages.some((page) => it.stage.renderer.entry(page)?.state === "failed")) return null
  turnTo(it, to)
  return null
}

// The booklet is there and its picture gone, or the other way about.
const changed = (it) => (it.home ? it.under === 1 && it.alpha === 0 : it.alpha === 1 && (it.under === 0 || Boolean(it.paint)))
function step(it, dt) {
  // The first frame lies under the picture until the booklet is complete.
  if (!it.ready) return
  if (!changed(it)) {
    // (Not when the whole catalogue waits: snow comes over it in a moment. A booklet that only hurries for the next
    // one has nothing laid over it: there the four edges jumped.)
    if (it.home && it.snow) it.under = 1
    if (it.home && it.under < 1) it.under = clamp(it.under + dt / UNDER_SECONDS)
    else if (it.home || it.alpha < 1) it.alpha = clamp(it.alpha + (it.home ? -1 : 1) * dt / SWAP_SECONDS)
    else it.under = clamp(it.under - dt / UNDER_SECONDS)
    layUnder(it)
  }
  const t = it.turn
  // Another pace is taken up within a few frames, never in one.
  it.pace += ((!it.leaving ? 1 : it.quick ? RUSH : t?.mode === "close" ? 1 : LAND) - it.pace) * (1 - Math.exp(-dt / 0.045))
  const { pace } = it
  // Going home it is there with its pages, whenever it sets off (a wrapper's flap lets it go late), and
  // it hurries with them, also from the middle of its way.
  glide(it.place, placeGoal(it), it.leaving && it.quick ? dt * pace : dt, it.leaving || t?.mode === "close" ? Math.max(0.4, CLOSE_SECONDS + BEHIND - (t?.mode === "close" ? t.clock : 0)) : OVER_SECONDS)
  if (!t) { it.looked += dt; return }
  let angle = t.target, omega = t.mech.omegaRelease * pace
  if (t.mode === "close") {
    t.since += dt * pace
    t.clock += dt * pace * clamp(t.since / TURN_ROUND)
    angle = closing(t.clock / CLOSE_SECONDS); omega = CLOSE_GRIP * pace
    if (!t.target) angle = PI - angle
    if (t.slides) t.grip[1] += (t.slides - t.grip[1]) * (1 - Math.exp(-dt / 0.12))
    if (t.clock >= CLOSE_SECONDS) t.mode = "free"
  } else if (t.mode === "auto") {
    t.clock += dt * pace
    const hand = carried(clamp(t.clock / OVER(t.mech)), t.grip[1] / (it.book.aspect / 2), t.mech), { mech } = t
    // The page follows the hand as closely as its paper does.
    ;[t.theta, t.thetaVel] = springStep(t.theta, t.thetaVel, hand.theta, 34, 1, dt)
    ;[t.bend, t.bendVel] = springStep(t.bend, t.bendVel, hand.bend, mech.omegaFlex * 1.6, 1, dt)
    ;[t.tilt, t.tiltVel] = springStep(t.tilt, t.tiltVel, hand.tilt, 24, 1, dt)
    ;[t.curl, t.curlVel] = springStep(t.curl, t.curlVel, hand.curl, 24, 1, dt); t.taut = hand.taut
    if (t.clock >= OVER(mech) * LETS_GO) { t.mode = "free"; t.target = PI; t.springs = true }
    return
  }
  // (So does the hand that closes the book, with all it has in it. A page let go of, or taken back, loses its curve.)
  const share = clamp(t.clock / CLOSE_SECONDS), home = t.mode === "close" && t.target === PI ? carried(share, t.grip[1] / (it.book.aspect / 2), t.mech) : null
  if (home) t.taut = home.taut
  if (home || t.curl || t.curlVel) { [t.curl, t.curlVel] = springStep(t.curl, t.curlVel, home ? home.curl * 0.45 : 0, 16 * pace, 1, dt); if (!home && Math.abs(t.curl) < 1e-4 && Math.abs(t.curlVel) < 1e-3) t.curl = t.curlVel = 0 }
  // The last hundredth of a page is to be seen as well: it is gone through a little faster, and only a hurry leaves it
  // out (not on rice paper, which lets through what it touches). A page that came down further in was taken for down half
  // a degree early, and dropped into place in one frame. Never faster than this: a spring that is quicker than its steps
  // swings for ever.
  const last = it.leaving && t.mode === "free"
  const all = last && (!it.quick || (t.leaf.up?.paper || t.leaf.down?.paper)?.seeThrough > 0), seen = all ? 0.1 : 1, down = all && Math.abs(t.theta - t.target) < 0.03
  if (down) omega = Math.max(omega, Math.min(omega * 1.9, 90))
  const { settled } = stepLeaf(t, { goal: angle, omega, held: t.mode !== "free" }, t.mech, it.book.aspect, dt)
  if (down) { const k = Math.exp(-dt / 0.03); t.bend *= k; t.bendVel *= k }
  if (t.mode === "free" && Math.abs(t.theta - t.target) < 0.05) t.landed += dt
  // Going home the next move begins as soon as nothing of this one is to be seen.
  const near = last && Math.abs(t.theta - t.target) < 0.01 * seen && Math.abs(t.bend) < 0.02 * seen && Math.abs(t.thetaVel) < 0.25 * seen
  if (t.mode === "free" && (settled || near) && Math.abs(t.curl) < 2e-3) {
    if (t.target === PI) it.spread = t.to
    it.looked = t.landed
    it.turn = null
  }
}

function draw(it) {
  const { book, stage, turn } = it
  const scene = turn ? turn.scene : (it.rest?.spread === it.spread ? it.rest : (it.rest = { spread: it.spread, ...sceneOf(book, it.spread) }))
  const pose = turn && leafPose({ theta: turn.theta, bend: turn.bend, tilt: turn.tilt, grip: turn.grip, aspect: book.aspect, mech: turn.mech, side: turn.leaf.side, rise0: turn.leaf.rise0, rise1: turn.leaf.rise1, base0: turn.leaf.base0, base1: turn.leaf.base1, lies0: turn.leaf.lies0, lies1: turn.leaf.lies1, taut: turn.taut, curl: { much: turn.curl, at: turn.grip[1] / (book.aspect / 2) } })
  // Where it lies once what is in the air has come down: from there it goes on, or home.
  const lies = turn?.target ? turn.to : it.spread, home = homePages(book, lies), next = comingPages(book, lies)
  const ready = stage.renderer.render({
    camera: cameraFor(it), aspect: book.aspect, stacks: scene.stacks, leaf: turn?.leaf || null, leafPose: pose, leafFold: null, fold: false, single: false, loupe: false,
    leafKey: turn ? [book.id, it.spread, turn.to, turn.theta, turn.bend, turn.tilt, turn.curl, turn.taut].join("/") : "",
    mech: book.layout.inner, settings: book.settings, stock: book.stock, light: it.light, lighting: it.light, reach: it.beyond,
    detail: { zoomed: false, pagePixels: it.pageWidth * it.size.dpr },
    // The renderer keeps ten pictures, whatever the booklet has: what is seen, the
    // next page, what it takes to go home. (With a wrapper that can be one too many:
    // the last of them then waits until the page in the air has come down.) On its
    // way home it asks for what it will lie as (rice paper came home over an empty
    // cover, which was there a moment later) and keeps what it lay as: called back at
    // its back cover, Enlargements lay down as a blank sheet.
    preload: it.leaving || turn?.to < it.spread ? [...home, ...lyingPages(book, it.spread), ...(it.leaving ? [] : next)] : [...next, ...home],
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
    // Drawn first: a page that has just come goes to the graphics card there, and
    // nobody would ask for it again.
    try { draw(it) } catch { giveUp(); return }
    if (it.paint && !it.turn && !(it.place.left > 0)) { end(it); continue }
    const wait = it.ready ? decide(it) : null
    // The booklet still covers its picture, all of it.
    if (it.home && it.alpha === 1 && it.beforeSwap) { if (it.beforeSwap()) it.dots = true; it.beforeSwap = null }
    if (it.turn || it.place.left > 0 || !changed(it)) again = true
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
// A window that gets another size lays its cards out anew, and the booklet goes on where its card is now, before the
// frame is painted. (It was gone in one frame, and stayed shut under the hand: with every Cmd +, and with a bookmarks
// bar that came or went. One that is on its way out in a copied row has no place to go to.)
addEventListener("resize", () => { for (const it of [...live.values()]) if (!it.paint && seat(it)) { try { draw(it) } catch { giveUp(); return } } else end(it) })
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
  // (In a copied row it is done with its picture, which is the bar's by now. The shadow is as its own rules have it at
  // once: as the window changed its size it came a quarter of a second after its cover.)
  if (!it.paint && it.shadow) { it.shadow.style.removeProperty("opacity"); it.shadow.style.setProperty("transition", "none", "important"); void getComputedStyle(it.shadow).opacity }
  layUnder(it, 0, 1)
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
    now.leaving = now.home = now.held = now.quick = now.snow = now.dots = false
    now.beforeSwap = null
    // What is as good as closed gets there first, as calmly as it was going.
    const t = now.turn, back = t && t.to < now.spread
    if (back ? t.target && t.theta < PI * 0.6 : t?.mode === "close") takeBack(now, !back)
    wake()
    return true
  }
  const book = cardBook(card.dataset.booklet), media = card.querySelector(".project-media"), picture = media?.querySelector(":scope > img")
  if (reduced.matches || unavailable || !book || !picture || (picture.complete && !picture.naturalWidth)) return null
  const stage = picture.complete && takeStage(book)
  if (!stage) return unavailable ? null : false
  const it = { card, media, picture, shadow: card.querySelector(":scope > .card-shadow"), spine: media.querySelector(":scope > .card-spine"), book, stage, place: glideAt(0.5), spread: 0, turn: null, looked: 0, pace: 1, alpha: 0, under: 1, ready: false, leaving: false, home: false, done: [] }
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

/**
 * The pointer has left. Resolves once the card is a picture again. beforeSwap is
 * called when the closed booklet still covers that picture, exactly; it answers
 * whether it has put the dots there.
 */
export function closeCard(card, { quick = false, beforeSwap = null } = {}) {
  const it = live.get(card)
  if (!it) return Promise.resolve()
  it.quick ||= quick
  it.snow ||= Boolean(beforeSwap)
  it.beforeSwap = beforeSwap || it.beforeSwap
  if (!it.ready || it.alpha === 0) { end(it); return Promise.resolve() }
  it.held = false
  // Going already, it covers its picture once more, for the dots to come under it. (Also with the picture only just on
  // its way back: in that same frame the booklet would begin to go, and the dots never come.)
  if (beforeSwap) it.home = false
  if (!it.leaving) {
    it.leaving = true
    // Not open yet: back to the picture. A page further in is brought back by the hand (takeBack), or, well over, goes
    // on as it was going; then the book closes. Let go of there it was thrown, three times as fast as it had been
    // carried. What was on its way home before the pointer came back goes there again.
    const t = it.turn, back = t && t.to < it.spread, over = t && it.spread > 0 && t.theta > PI * 0.56
    if (back) { if (!t.target) takeBack(it, true) }
    else if (t && !over) takeBack(it)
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
  layUnder(it, 0, 1)
  // (In the copy its picture is as it was when the row was copied: half gone from under the booklet it would be seen
  // there as the book moves over.)
  for (const node of copy.parentElement.querySelectorAll(":scope > .project-media > :is(img, .card-spine)")) node.style.setProperty("visibility", "hidden", "important")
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
  const papers = (list) => [...new Set(list.map(cardBook).filter(Boolean).flatMap((book) => [book.stock, ...book.pages.map((page) => page.paper).filter(Boolean)].map((stock) => stock.fibre)))]
  // Those of the booklets in sight, and then of all the others, one of which may be scrolled to: but these only where
  // the worker makes them. Without it each is 0.03 to 0.07 s of the page's own time.
  Promise.all(papers(ids).map(primeFibre)).then(() => { if (fibresElsewhere()) papers(Object.keys(printPublications)).forEach(primeFibre) })
  // What the first turn of each shows, into the browser's cache.
  for (const id of ids) {
    const book = cardBook(id)
    if (book) for (const src of new Set(comingPages(book, 0).map((page) => page.src))) if (src) fetch(resolveUrl(src), { priority: "low" }).catch(() => {})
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

/* ---------- pictures for the resting cards ---------- */

// The light and the lens of a card in the window of a laptop (seat): there the room over the
// cover is a fifteenth of its height, and under it a fifth (a letter page is lit at 74 degrees).
const RESTING = { above: 0.065, below: 0.21 }
const restingLens = (book) => { const fov = lensOver(book.aspect / 2, 1 + RESTING.above * 2); return { fov, reach: book.aspect / 2 + book.height * Math.tan(fov * PI / 360) } }

// The closed booklet by itself, on its front or its back cover, seen straight from above
// as a card shows it: the cover `width` by `height`, with `room` round it. bare: with
// nothing printed on it. shadowOnly: only what it throws on the table. Drawn, and answered,
// `fine` times as large.
async function closedBook(book, { width, height, room = 0, fine = 1, back = false, bare = false, shadowOnly = false }) {
  const canvas = document.createElement("canvas"), dpr = globalThis.devicePixelRatio || 1, W = (width + room * 2) * fine, H = (height + room * 2) * fine
  const renderer = new PaperRenderer(canvas, { resolveUrl, invalidate() {}, onError() {}, preserve: true })
  renderer.setSize(W / dpr, H / dpr)
  const light = { ...studioLight(lampOver(book, RESTING.below * book.aspect), book.stock.tint), specular: bare ? 0 : SHEEN }
  const face = (page) => (!page ? page : bare ? { paper: PRINTED } : page.hd ? { ...page, src: page.hd, hd: undefined } : page)
  const stacks = sceneOf(book, back ? book.last : 0).stacks.map((stack) => ({ ...stack, page: face(stack.page), reverse: face(stack.reverse), under: bare ? null : face(stack.under) }))
  // Print on print, as a card shows it (centerOf).
  const camera = bookCamera({ stageWidth: width, stageHeight: height, aspect: book.aspect, center: (0.5 - book.lost) * (back ? -1 : 1), ...restingLens(book), overscan: { left: room / width, right: room / width, top: room / height, bottom: room / height } })
  let drawn = false
  for (let i = 0; i < 1000; i++) { // (half a minute: Direct3D takes long over the programs)
    const ready = renderer.render({ camera, aspect: book.aspect, stacks, leaf: null, leafPose: null, leafFold: null, fold: false, single: false, loupe: false, leafKey: "", mech: book.layout.inner, settings: { ...book.settings, quality: "high" }, stock: book.stock, light, lighting: light, detail: null, preload: [], shadowOnly, reach: RESTING.above * book.aspect })
    if (ready && !renderer.getStats().pendingTextures) { drawn = true; break }
    await new Promise((resolve) => setTimeout(resolve, 30))
  }
  if (!drawn) throw new Error("the closed booklet was not drawn") // never an empty picture without a word
  const context = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d", { willReadFrequently: true })
  context.drawImage(canvas, 0, 0, W, H)
  renderer.destroy()
  return context
}
// How light a closed cover is from its one side to the other, against the paper where it
// lies flat: along the spine it goes down into the binding. It is the same all the way
// down, so this is the mean of the middle rows. Beside the sheet it goes on as at its edge.
async function lightAcross(book, width, back = false) {
  const height = Math.round(width * book.aspect), rows = Math.round(height / 2), { data } = (await closedBook(book, { width, height, back, bare: true })).getImageData(0, Math.round(height / 4), width, rows)
  let tone = new Float32Array(width)
  for (let x = 0; x < width; x++) for (let y = 0; y < rows; y++) { const i = (y * width + x) * 4; if (data[i + 3] < 255) { tone[x] = 0; break } tone[x] += (data[i] + data[i + 1] + data[i + 2]) / 3 / rows }
  const first = tone.findIndex((v) => v > 0), last = tone.findLastIndex((v) => v > 0), at = (x) => clamp(x, first, last)
  // Whole levels of 255, column by column: smoothed out.
  for (let pass = 0, r = Math.round(width / 400); pass < 2; pass++) { const from = tone; tone = from.map((_, x) => { const near = Math.min(r, at(x) - first, last - at(x)); let sum = 0; for (let q = -near; q <= near; q++) sum += from[at(x) + q]; return sum / (near * 2 + 1) }) }
  const flat = tone[Math.round(width / 2)]
  return tone.map((v) => Math.min(1, v / flat))
}

/**
 * For scripts/make-card-pages.mjs: the closed booklet by itself, on its front or
 * its back cover, seen straight from above and filling the picture, `width`
 * pixels wide. In even light: the shade along its spine lies on a resting cover
 * (coverSpine), and the live booklet's paper makes its own.
 */
export async function coverPicture(id, width, { back = false } = {}) {
  // (Drawn at three times the size: the engine reads its print softly, against moiré.)
  const book = cardBook(id), height = Math.round(width * book.aspect), fine = 3, sheet = await closedBook(book, { width, height, fine, back }), light = await lightAcross(book, width * fine, back)
  const { width: W, height: H } = sheet.canvas, image = sheet.getImageData(0, 0, W, H), { data } = image
  // The sheet alone: the table beside it is in shadow, a dark line along the spine.
  for (let i = 0; i < data.length; i += 4) { const k = light[(i / 4) % W]; data[i] /= k; data[i + 1] /= k; data[i + 2] /= k; if (data[i + 3] < 255) data[i + 3] = 0 }
  sheet.putImageData(image, 0, 0)
  // It ends a hair inside the picture (the dip along the spine, the soft edge): a
  // slightly larger one under it, so that the picture is paper to its edges.
  const context = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d"), over = 0.008
  context.imageSmoothingQuality = "high"
  context.drawImage(sheet.canvas, -width * over, -height * over, width * (1 + over * 2), height * (1 + over * 2))
  context.drawImage(sheet.canvas, 0, 0, width, height)
  return { canvas: context.canvas, size: [W, H] }
}

/**
 * For scripts/make-card-shadows.mjs: the shadow of the closed booklet by itself, as
 * it falls round it on a card. A resting cover lies on it (styles.css, .card-shadow),
 * so nothing changes where the booklet takes the cover's place. `height`: the
 * cover's, in pixels; `reach`: how far the picture goes on round it, in heights.
 */
export async function coverShadow(id, height, reach) {
  const book = cardBook(id), room = Math.round(height * reach), width = Math.round(height / book.aspect), fine = 2, drawn = await closedBook(book, { width, height, room, fine, shadowOnly: true })
  const W = width + room * 2, H = height + room * 2, context = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d", { willReadFrequently: true })
  context.imageSmoothingQuality = "high"
  context.drawImage(drawn.canvas, 0, 0, W, H)
  // On the canvas half a level to and fro hides the steps of a soft edge, and makes a picture of it five times
  // the size. What is even but for that is evened out; the line where the paper touches the table is not.
  const image = context.getImageData(0, 0, W, H), { data } = image, dark = Float32Array.from({ length: W * H }, (_, i) => data[i * 4 + 3]), N = 3
  const evened = (from, along, across, step, jump) => {
    const to = new Float32Array(from.length)
    for (let b = 0; b < across; b++) for (let a = 0; a < along; a++) { let sum = 0, n = 0; for (let k = Math.max(0, a - N); k <= Math.min(along - 1, a + N); k++, n++) sum += from[b * jump + k * step]; to[b * jump + a * step] = sum / n }
    return to
  }
  const even = evened(evened(dark, W, H, 1, W), H, W, W, 1)
  for (let i = 0; i < dark.length; i++) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0; data[i * 4 + 3] = Math.round(Math.abs(dark[i] - even[i]) < 2.2 ? even[i] : dark[i]) }
  context.putImageData(image, 0, 0)
  return { canvas: context.canvas, size: [W, H], shape: width / height }
}

/**
 * For the same script: how the closed booklet's cover lies in its binding. hair: how far
 * inside its picture the sheet begins; wide: how far in the shade goes, both in widths of
 * the cover. shade: how dark it is along that strip, as the stops of a gradient. A resting
 * cover has it lying on it (styles.css, .card-spine).
 */
export async function coverSpine(id, width = 1600) {
  const book = cardBook(id), lens = restingLens(book), hair = hairOf(book, lens.fov, lens.reach), light = await lightAcross(book, width)
  const first = Math.round(hair * width), end = light.findIndex((v, x) => x > first && v > 0.9985), stops = [first, end]
  // As few stops as keep within half a level of 255 of it.
  const off = (a, b) => { let worst = [0, 0]; for (let x = a + 1; x < b; x++) { const d = Math.abs(light[x] - (light[a] + (light[b] - light[a]) * (x - a) / (b - a))); if (d > worst[0]) worst = [d, x] } return worst }
  for (let i = 0; i < stops.length - 1;) { const [d, x] = off(stops[i], stops[i + 1]); if (d > 0.0019) stops.splice(i + 1, 0, x); else i++ }
  return { hair: Number(hair.toFixed(5)), wide: Number((end / width).toFixed(4)), shade: stops.map((x) => `rgb(0 0 0 / ${x === end ? 0 : Number((1 - light[x]).toFixed(3))}) ${Number((x / end * 100).toFixed(1))}%`).join(", ") }
}

/** For the audits: what a card is doing, and a clock of their own. */
export const cardTest = {
  state(card) {
    const it = live.get(card)
    return it ? { ready: it.ready, alpha: it.alpha, spread: it.spread, turning: Boolean(it.turn), theta: it.turn?.theta ?? 0, center: it.place.x, gliding: it.place.left > 0, leaving: it.leaving, picture: it.under > 0 } : null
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
  closing,
  stages: () => [...stages].map((stage) => ({ book: stage.book?.id, live: Boolean(stage.live), ...stage.renderer.getStats() })),
}

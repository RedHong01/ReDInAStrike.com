// OFF SCREEN: the scroll cuts the poster, folds the six sheets, stacks and staples them,
// opens the brochure page by page and closes it, and the closed brochure is the project's
// mockup, in the place where every project has it (Red, 29 Dec 2026: 「继续往下滑动就是册子合上，
// 它就是每一个卡片式项目 mock up 应该在的位置」). What happens when is in print-fold-play.js.
//
// The page. The figure is a long, empty stretch (the scroll) with a stage that stays under
// the project's bar while it is gone through. It overlaps the live book that follows it by
// just that stage: at the end of the stretch the book has come up to exactly where the last
// picture shows it. Until then it is veiled (print-mockup.js, veil); then it takes over, and
// gives the picture back as soon as the reader scrolls up again.
//
// Motion. The page is the clock: p is a function of the scroll, followed on one spring that
// is home in about a sixth of a second. At rest nothing moves and nothing is drawn. Only the
// poster answers a hand, while the scroll has not begun (print-fold-hand.js).
//
// Frame rate, as in print-scene.js: frames are timed while it moves; where they stay long
// the canvas renders fewer pixels, and what a device needs again and again is kept. At rest
// it is drawn once more with all of them.
import { FAR, LANDED, SCREENS, RUN, at, lowest, notesAt, settled } from "./print-fold-play.js"
import { FoldRenderer } from "./print-fold-renderer.js"
import { createHand } from "./print-fold-hand.js"
import { STAPLE_LIES, STAPLE_X } from "./print-staples.js"
import { STRIP } from "./print-fold-model.js"
import { bookCamera, bookLayout, leafPoint, stackPose } from "./print-paper-model.js"
import { paperStocks, printPublications } from "./print-mockup-data.js"

export { prepareFold } from "./print-fold-renderer.js"

// lines: the staples' tracks, "before" (they come when the stack closes, just ahead of the
// staples) or "always" (they are there from the first leaf on). Red saw both on 29 Dec.
export const printFolds = {
  offscreen: { publication: "offscreen", version: "film", lines: "before", page: (n) => `assets/print-fold/offscreen-silver-${String(n).padStart(2, "0")}.webp` },
}

const ROW = 56 //         px at the foot of the stage for the row of steps
const ROOM = 80 //        px more above it for a poster that is turned aslant in the hand
const NARROW = 700 //     as in project-article.css
const BUDGET = 4.6e6, MIN_SCALE = 0.45, SLOW_FRAME = 18.5
const FADE_MS = 110 //    the live book goes in this time, where it lies otherwise than the last picture
const CLOSES = 9 //       a book left open closes at this rate (a spring's, 1/s)
const OMEGA = 17 //       the spring that follows the scroll
const PACE = 9 //         page numbers a second at most, so that one always comes after the other
const HOLD_MS = 260 //    after a new size: the site puts the reader back in their place first (main.js, holdReadingPlace)
let settledScale = 1, cuts = 0

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
const resolveUrl = (src) => new URL(src, document.body.dataset.base || new URL("../", location.href).href).href

// The pages, fetched and decoded once for whoever asks first. Safari decodes an <img> faster
// than it makes a bitmap (print-paper-renderer.js, loadPicture).
const APPLE = /^Apple/.test(navigator.vendor || "") || typeof createImageBitmap !== "function"
const pictures = new Map()
async function picture(url) {
  if (APPLE) { const image = new Image(); image.src = url; await image.decode(); return image }
  const response = await fetch(url); if (!response.ok) throw new Error(`${response.status} ${url}`)
  return createImageBitmap(await response.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" })
}
export function preloadFold(id) {
  const config = printFolds[id]; if (!config) return Promise.reject(new Error(`No fold called ${id}`))
  if (!pictures.has(id)) {
    const all = Promise.all(Array.from({ length: 12 }, (_, i) => picture(resolveUrl(config.page(i + 1)))))
    all.catch(() => pictures.delete(id)); pictures.set(id, all)
  }
  return pictures.get(id)
}
// One upload a frame, so that none of them holds the scroll up. A hidden tab has no frames.
const nextFrame = () => new Promise((resolve) => { const late = setTimeout(resolve, 80); requestAnimationFrame(() => { clearTimeout(late); resolve() }) })

// Where the closed brochure lies in the live book's stage, from that book's own layout and
// lens. width, height: that stage; above: how far below the canvas's top edge it begins.
export function landing({ width, height, above }, config) {
  const publication = printPublications[config.publication], version = publication.versions.find(({ id }) => id === config.version), stock = paperStocks[version.stock]
  const book = { ...publication, pages: version.pages }, fold = height >= width * 0.9, layout = bookLayout(book, stock, stock, { fold }) // foldWanted, print-mockup.js
  const lens = bookCamera({ stageWidth: width, stageHeight: height, aspect: book.aspect, center: layout.centerFor(0), rise: layout.riseFor(layout.centerFor(0)), fold })
  const rest = Array.from({ length: layout.leafCount }, (_, k) => { const { rise, base } = layout.scene(k).stacks.find(({ side }) => side > 0); return { rise, base } })
  // the staples stand on the cover as it dips into the binding (print-paper-renderer.js, drawStaples)
  const at = [0, 0, 0], up = [0, 0, 0]; leafPoint(stackPose({ side: 1, aspect: book.aspect, mech: layout.inner, ...rest[0] }), STAPLE_X, 0, at, up)
  const staple = { x: at[0] + up[0] * STAPLE_LIES - STRIP, z: at[2] + up[2] * STAPLE_LIES, lean: Math.atan2(up[0], up[2]) }
  return { px: height / 2 / lens.halfH, axis: above + height / 2, dist: lens.distance, rise: lens.target[1], rest, staple, spine: fold ? 0 : 1, fold }
}

export function mountPrintFold(host, config) {
  const stage = host.querySelector(".pf-stage"), still = host.querySelector(".pf-still"), row = host.querySelector(".pf-steps"), hint = host.querySelector(".pf-hint")
  const drawer = host.closest(".project-detail-drawer"), bar = drawer?.previousElementSibling?.closest(".project-card") || drawer?.closest(".project-row")?.querySelector(".project-card.is-project-preview")
  const place = host.parentElement.querySelector(":scope > [data-print-mockup]") // the live book's host
  const canvas = document.createElement("canvas"), hit = document.createElement("div"), plan = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  canvas.className = "pf-canvas"; hit.className = "pf-hit"; plan.setAttribute("class", "pf-plan")
  canvas.setAttribute("aria-hidden", "true"); plan.setAttribute("aria-hidden", "true")
  hit.tabIndex = 0; hit.setAttribute("role", "img"); hit.setAttribute("aria-label", still.alt)
  stage.prepend(plan, canvas); stage.append(hit)
  const events = new AbortController(), on = (target, name, run, options = {}) => target.addEventListener(name, run, { ...options, signal: events.signal })
  const calm = matchMedia("(prefers-reduced-motion: reduce)")

  let renderer = null, printed = false, ready = false, dead = false, near = false, frozen = false, raf = 0, last = 0, heldUntil = 0
  let view = null, run = 1, top = 0, run0 = NaN, lastPlan = "", drawnP = 0, scale = settledScale, slow = 0, long = 0, moved = 0
  let p = 0, speed = 0, wind = 0, tags = { out: 0, gone: 0 }, key = ""
  let over = false, kept = false // the live book has the picture (kept: not for now, for the audits)
  // A book that the reader has opened, taken back: its n leaves go over again. a: how far
  // open it still is.
  let open = { n: 0, a: 0, v: 0 }
  const hand = createHand(), frames = []
  const live = () => place?.printMockup ?? null
  const veil = (on, fade = 0) => { over = !on; host.dataset.over = String(over); live()?.veil?.(on, fade) }

  /* ---------- sizes ---------- */

  // The lower edge of the site's header and the folded bar, which the stage stands under.
  // Both say how high they are when folded (main.js: --header-compact-height,
  // --project-detail-header-min-height); the numbers in project-article.css are the same.
  function edge() {
    const read = (element, name) => Number.parseFloat(element?.style.getPropertyValue(name))
    const header = read(document.documentElement, "--header-compact-height"), folded = read(bar, "--project-detail-header-min-height")
    return header > 0 && folded > 0 ? header + folded : null
  }
  function measure() {
    const lower = edge(); if (lower !== null && lower !== Number.parseFloat(host.style.getPropertyValue("--pf-top"))) host.style.setProperty("--pf-top", `${lower}px`)
    const W = stage.clientWidth, height = stage.clientHeight
    if (!W || height < 200) { view = null; return false } // not shown (project-article.css): the book alone
    canvas.style.top = canvas.style.height = ""
    top = Number.parseFloat(getComputedStyle(stage).top) || 0; run = Math.max(1, host.offsetHeight - height)
    const book = place?.querySelector(".pm-stage") || place?.querySelector(".print-lead-stage"), s = book?.getBoundingClientRect(), f = host.getBoundingClientRect()
    // the book's stage as it will lie at the end of the stretch, seen from the canvas
    const land = landing(s?.width ? { width: s.width, height: s.height, above: s.top - f.top - run } : { width: W, height: Math.min(W / 1.75, height), above: 0 }, config)
    const dpr = Math.min(devicePixelRatio || 1, 2), H = canvas.clientHeight || height, full = dpr * Math.min(1, Math.sqrt(BUDGET / (W * H * dpr * dpr)))
    view = { W, H, top: 0, stage: height - ROW, land, height, full, share: 0, low: H }
    sharpen(1)
    // The whole poster as it lies at the start: its middle and one page's width, in px.
    const page = view.poster = { px: at(0, view).camera.px, x: W / 2, y: view.stage / 2 }
    Object.assign(hit.style, { left: `${page.x - 2 * page.px}px`, top: `${page.y - 3 * page.px}px`, width: `${4 * page.px}px`, height: `${6 * page.px}px` })
    return true
  }

  // share: how many pixels it gets now, of those it can have.
  function sharpen(share) {
    if (!renderer || !view || view.share === share) return
    const ratio = view.full * share; view.share = share; key = ""
    renderer.resize(Math.round(view.W * ratio), Math.round(view.H * ratio), ratio)
  }

  // Its canvas reaches up over the stage while the poster is in the hand.
  function reach(room) {
    if (view.top === room) return
    Object.assign(view, { top: room, H: view.low + room, share: 0 })
    Object.assign(canvas.style, room ? { top: `${-room}px`, height: `${view.H}px` } : { top: "", height: "" })
  }

  /* ---------- the scroll, followed ---------- */

  // Within a pixel of the end it is there: a page comes to rest on whole pixels.
  const goal = () => { const r = host.getClientRects()[0]; run0 = r ? r.top : NaN; return r ? clamp((top - r.top) / (run - 1)) : p }
  const toward = (a, b, most) => a + clamp(b - a, -most, most)
  // One step in time; true while anything still moves.
  function step(dt, snap = false) {
    const g = goal(), w = OMEGA
    if (snap) { p = g; speed = 0; wind = 0 } else if (performance.now() >= heldUntil) {
      for (let i = 0; i < 4; i++) { const h = dt / 4; speed += ((g - p) * w * w - 2 * w * speed) * h; p += speed * h }
      if ((Math.abs(g - p) < 1e-6 && Math.abs(speed) < 1e-5) || (g === 1 && p > LANDED)) { p = g; speed = 0 }
    }
    // how fast it is going is the wind the paper feels
    const want = clamp(speed * SCREENS * 0.55, -1, 1); wind += (want - wind) * Math.min(1, dt * 8)
    if (Math.abs(wind) < 0.002 && !want) wind = 0
    // The page numbers: one after another, however fast the page goes. Going, they keep up with
    // the paper; coming, they take their time. Jumped right past them, they are not played at all.
    const now = notesAt(p), ask = settled(now), most = snap ? 99 : dt * PACE
    tags = { out: tags.gone >= 6 ? ask.out : toward(tags.out, ask.gone >= 6 ? tags.out : ask.out, most), gone: tags.out <= 0 ? ask.gone : Math.max(now.gone, toward(tags.gone, ask.gone, tags.gone < ask.gone ? most * 2 : most)) }
    // The poster in the hand: the scroll takes it back.
    const t = p * SCREENS, begun = g * SCREENS > 0.02
    if (begun) { if (pressed) release(true); hand.home() }
    if (t > 0.32) hand.reset()
    const turning = hand.step(dt, FAR)
    if (open.waits > 0) open.waits -= dt
    else if (open.a) { open.v += (-CLOSES * CLOSES * open.a - 2 * CLOSES * open.v) * dt; open.a += open.v * dt; if (snap || open.a < 0.0015) open = { n: 0, a: 0, v: 0 } }
    return p !== g || speed !== 0 || wind !== 0 || turning || open.a > 0 || tags.out !== ask.out || tags.gone !== ask.gone
  }
  const left = () => 1 - smooth((p * SCREENS - 0.02) / 0.3) // how much of the hand's doing is left
  function draw() {
    if (!renderer || !printed || !view || dead) return
    const pose = p * SCREENS < 0.32 ? hand.pose(left()) : null, seen = [p, wind.toFixed(4), tags.out.toFixed(3), tags.gone.toFixed(3), pose ? [pose.side[0], ...pose.to, pose.theta, pose.bend].join() : "", open.a, view.W, view.H].join("/")
    if (seen === key) return
    key = seen
    const frame = at(p, view, { wind, tags, lines: config.lines, hand: pose, open })
    renderer.render(frame, { rush: Math.abs(p - drawnP) * SCREENS * RUN, land: view.land }); drawnP = p
    if (frame.ink !== lastPlan) plan.innerHTML = lastPlan = frame.ink
    ;[...row.children].forEach((word, i) => word.toggleAttribute("data-on", i === frame.step))
    // The paper pushes the steps down, off the page if it must; it never lies on them. Once the
    // brochure closes they have done their work and go the same way.
    const push = Math.max(0, lowest(frame, view.H) - view.top + 8 - (view.height - 50)), away = Math.max(Math.min(push, 90), frame.leave * 90)
    row.style.transform = away > 0.05 ? `translateY(${away.toFixed(1)}px)` : ""; row.style.visibility = away >= 89 ? "hidden" : ""
    if (hint) { const gone = smooth((p * SCREENS - 0.03) / 0.3); hint.style.transform = gone > 0 ? `translateY(${(gone * 90).toFixed(1)}px)` : ""; hint.style.visibility = gone >= 1 ? "hidden" : "" }
    hit.style.visibility = p * SCREENS < 0.05 ? "" : "hidden"
    if (!ready) { ready = true; host.dataset.state = "live" }
  }

  /* ---------- the live book takes over, and gives back ---------- */

  const settledAtEnd = () => p === 1 && speed === 0 && !open.a
  function handOver() {
    const book = live(); if (!book || over || kept || !settledAtEnd()) return
    const { ready: there } = book.getState(); if (!there) return // the last picture stays until the book is there
    veil(false)
  }
  // Taken back it may lie open, or otherwise than it came (on paper, as sheets, enlarged,
  // folded on a phone): what this can draw it closes itself, the rest fades.
  function takeBack() {
    if (!over) return
    const is = live()?.getState(), same = !is || (is.view === "book" && is.variant === config.version && is.zoom.s === 1 && !is.turning)
    const n = same && is && !is.fold ? is.spread : 0
    open = n > 0 && n < 6 ? { n, a: 1, v: 0, waits: 0.06 } : { n: 0, a: 0, v: 0 }
    key = ""; veil(true, same && !is?.spread ? 0 : FADE_MS)
  }

  /* ---------- frames ---------- */

  function tick(now) {
    raf = 0; if (dead || frozen || !near || !view) return
    const ms = last ? now - last : 0, dt = last ? Math.min(0.05, ms / 1000) : 1 / 60
    if (ms) { frames.push(ms); if (frames.length > 240) frames.shift() }
    // The first frames after a rest are late for reasons of their own.
    if (ms && ++moved > 4 && !over) {
      slow = ms > SLOW_FRAME ? slow + 1 : Math.max(0, slow - 1); long = ms > 40 ? long + 1 : 0
      const less = long >= 5 ? clamp(Math.sqrt(16.7 / ms), 0.6, 0.9) : slow > 24 ? 0.85 : 1
      if (less < 1) { slow = long = 0; if (scale > MIN_SCALE) { scale = Math.max(MIN_SCALE, scale * less); cuts++; if (cuts > 2) settledScale = scale } }
    }
    last = now
    const moves = step(dt)
    if (over && goal() < 1) takeBack()
    if (!over) { reach(p * SCREENS < 0.32 && hand.pose(left()) ? ROOM : 0); sharpen(moves ? scale : 1); draw() }
    handOver()
    if (moves || performance.now() < heldUntil) raf = requestAnimationFrame(tick); else { last = moved = slow = long = 0; scale = settledScale }
  }
  const wake = () => { if (!raf && near && !dead && !frozen && view && printed) raf = requestAnimationFrame(tick) }

  /* ---------- the hand ---------- */

  // As in the book (print-mockup.js): a mouse takes hold after 5 px, a finger after 10, if it
  // goes across (up and down it scrolls); a click turns the poster over.
  let pressed = null
  const spot = (event) => { const r = stage.getBoundingClientRect(), { px, x, y } = view.poster; return [(event.clientX - r.left - x) / px, (y - event.clientY + r.top) / px] }
  const still0 = () => near && ready && !frozen && p * SCREENS < 0.05 && !calm.matches
  function release(cancel = false) {
    const held = pressed; pressed = null; delete hit.dataset.held
    if (!held) return
    if (hit.hasPointerCapture?.(held.id)) hit.releasePointerCapture(held.id)
    if (held.dragging) hand.letGo(cancel); else if (!cancel) hand.key(held.at[0] >= 0 ? 1 : -1)
    wake()
  }
  on(hit, "pointerdown", (event) => { if (event.button !== 0 || pressed || !still0()) return; pressed = { id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY, at: spot(event), dragging: false } })
  on(hit, "pointermove", (event) => {
    if (!pressed) { if (event.pointerType === "mouse" && still0()) { hand.over(...spot(event)); wake() } return }
    if (pressed.id !== event.pointerId) return
    const dx = event.clientX - pressed.x, dy = event.clientY - pressed.y
    if (!pressed.dragging) {
      if (pressed.type === "touch") { if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dy) > Math.abs(dx)) { pressed = null; return } } else if (Math.hypot(dx, dy) < 5) return
      if (!still0() || !hand.take(...pressed.at)) { pressed = null; return }
      pressed.dragging = true; hit.dataset.held = ""
      try { hit.setPointerCapture(event.pointerId) } catch { /* already released */ }
    }
    hand.move(...spot(event)); wake()
  })
  on(hit, "pointerup", (event) => { if (pressed?.id === event.pointerId) release() })
  on(hit, "pointercancel", (event) => { if (pressed?.id === event.pointerId) release(true) })
  on(hit, "lostpointercapture", (event) => { if (pressed?.id === event.pointerId && pressed.dragging) release() })
  on(hit, "pointerleave", () => { if (!pressed) { hand.leave(); wake() } })
  on(hit, "keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey || !still0()) return
    event.preventDefault(); event.stopPropagation(); hand.key(event.key === "ArrowLeft" ? 1 : -1); wake()
  })

  /* ---------- what it follows ---------- */

  on(window, "scroll", wake, { passive: true })
  const sight = new IntersectionObserver((entries) => {
    const seen = entries.at(-1).isIntersecting; if (seen === near) return
    near = seen
    if (!near) { cancelAnimationFrame(raf); raf = 0; return }
    // Out of sight it did not follow: it is where the page is, at once.
    last = 0; if (view && printed) { step(0, true); if (over && p < 1) takeBack(); if (!over) draw(); handOver() }
  }, { rootMargin: "60% 0px" })
  sight.observe(host)
  // Another size, the same moment.
  const size = new ResizeObserver(() => {
    if (dead || frozen) return
    const was = view, shown = measure()
    if (!shown) { if (was || !over) veil(false); return }
    if (!was || was.W !== view.W || was.height !== view.height) { heldUntil = was ? performance.now() + HOLD_MS : 0; if (!was) { step(0, true); if (p < 1) veil(true) } }
    key = ""; if (!over) draw(); wake()
  })
  size.observe(stage); if (place) size.observe(place)
  // The drawer goes back with what is seen of it, and the page is put elsewhere for that: the
  // stage stays where it was in the figure.
  const state = drawer && new MutationObserver(() => {
    if (drawer.dataset.drawerState !== "closing" || frozen) return
    frozen = true; cancelAnimationFrame(raf); raf = 0
    Object.assign(stage.style, { position: "relative", top: `${clamp(top - run0, 0, run)}px` })
  })
  state?.observe(drawer, { attributes: true, attributeFilter: ["data-drawer-state"] })
  // The live book is mounted later, when the reader comes near it: veiled from its first moment.
  let known = null
  const book = place && new MutationObserver(() => { if (live() && live() !== known) { known = live(); if (!over && view) known.veil?.(true); prime() } wake() })
  book?.observe(place, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-ready"] })
  on(calm, "change", () => { if (calm.matches) { hand.reset(); measure(); if (!view) veil(false) } })

  // The live book gets ready while the poster lies still, not when it is due.
  const prime = () => { if (printed) setTimeout(() => { if (!dead) live()?.prime?.() }, 600) }

  /* ---------- start ---------- */

  // Without WebGL2, or its files, the page is as every other project's: the book, at the top.
  function giveUp() {
    if (dead) return
    const before = place?.getBoundingClientRect().top
    host.dataset.state = "off"; view = null; veil(false)
    if (before < innerHeight) scrollBy({ top: place.getBoundingClientRect().top - before, behavior: "instant" })
  }
  async function start() {
    renderer = new FoldRenderer(canvas, { tint: paperStocks[printPublications[config.publication].versions.find(({ id }) => id === config.version).stock].tint })
    const pages = await preloadFold(host.dataset.printFold)
    for (let k = 0; k < pages.length; k++) { if (dead || !renderer) return; renderer.page(k, pages[k]); if (k % 2) await nextFrame() }
    if (dead || !renderer) return
    printed = true; key = ""
    if (!measure()) { veil(false); return }
    step(0, true); veil(true); draw(); handOver(); wake(); prime()
  }
  on(canvas, "webglcontextlost", (event) => { event.preventDefault(); if (dead) return; renderer = null; printed = false; host.dataset.state = "still"; if (!over && p === 1) veil(false) })
  on(canvas, "webglcontextrestored", () => { if (!dead) { key = ""; ready = false; start().catch(giveUp) } })
  host.dataset.over = "false"
  measure()
  start().catch(giveUp)

  const api = {
    destroy() {
      if (dead) return
      dead = true; cancelAnimationFrame(raf); events.abort(); sight.disconnect(); size.disconnect(); state?.disconnect(); book?.disconnect()
      renderer?.destroy(); renderer = null; canvas.remove(); hit.remove(); plan.remove(); delete host.printFold
    },
  }
  // For the audits: what it shows, and the play at any moment, without waiting for frames.
  host.printFold = { test: {
    state: () => ({ p, goal: goal(), speed, wind, over, ready, near, frozen, tags: { ...tags }, scale, view, open: { ...open }, drawn: key, hand: { back: hand.back, theta: hand.theta, mode: hand.mode } }),
    show: (q, options = {}) => { if (!view) return null; const f = at(q, view, { lines: config.lines, ...options }); renderer.render(f, { land: view.land }); plan.innerHTML = lastPlan = f.ink; key = ""; return { step: f.step, leave: f.leave } },
    frame: (q, options = {}) => at(q, view, { lines: config.lines, ...options }),
    step, draw, hand, frames: () => [...frames], clearFrames: () => { frames.length = 0 }, renderer: () => renderer, keep: (on) => { kept = on; if (on) takeBack(); wake() }, run: () => run,
  } }
  return api
}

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
import { CLOSING, FAR, FOLLOWS, FOOT, HANDS, LANDED, SCREENS, STAPLED, RUN, at, lowest, notesAt, settled } from "./print-fold-play.js"
import { FoldRenderer, prepareFold } from "./print-fold-renderer.js"
import { createHand } from "./print-fold-hand.js"
import { STAPLE_LIES, STAPLE_X } from "./print-staples.js"
import { STRIP } from "./print-fold-model.js"
import { besidePage } from "./side-room.js"
import { bookCamera, bookLayout, leafPoint, stackPose } from "./print-paper-model.js"
import { paperStocks, printPublications } from "./print-mockup-data.js"

export { prepareFold } from "./print-fold-renderer.js"

// lines: the staples' tracks, "before" (they come when the stack closes, just ahead of the
// staples) or "always" (they are there from the first leaf on). Red saw both on 29 Dec.
export const printFolds = {
  offscreen: { publication: "offscreen", version: "film", lines: "before", page: (n) => `assets/print-fold/offscreen-silver-${String(n).padStart(2, "0")}.webp` },
}

const ROOM = 80 //        px more above it for a poster that is turned aslant in the hand
const BUDGET = 4.6e6, CLOSE_BUDGET = 6.4e6, MIN_SCALE = 0.45, SLOW_FRAME = 18.5
const MOVING = 0.84 //    on a phone's screen (three pixels to one) it moves with a few less than it rests with
const CRISP = CLOSING + 0.61 // but not on its last way: small type that turns sharp as it stops is seen.
//                        From there on the canvas is only as wide as the brochure and its shadow need:
//                        a large window at two pixels to one has not enough of them for all of it
const STAYS_MS = 140 //   and handed over again once the page has stood still that long
const FADE_MS = 110 //    the live book goes, or comes, in this time where it looks otherwise than this one
const SLIPS = 48 //       px up: so far it just goes along with the page then, as anything else does
const CLOSES = 9 //       pages it cannot give back open go back at this rate (a spring's, 1/s), one close after the other
const OMEGA = 17 //       the spring that follows the scroll; to the end it follows closer, up to
const CLOSER = 2.2 //     so much, or on a hard flick the pages would still be up when the words under them come
//                        (for 640 px of scroll to a screen of the play; on a phone, with 400, so much more)
const PACE = 9 //         page numbers a second at most, so that one always comes after the other
const HOLD_MS = 260 //    after a new size: the site puts the reader back in their place first (main.js, holdReadingPlace)
const CATCH_UP = 6 //     come late (a slow line), it goes to where the reader is at this rate, not in one frame
const LOST_MS = 2500 //   a graphics card that is gone longer than this is not waited for
let settledScale = globalThis.devicePixelRatio > 2.5 ? MOVING : 1, cuts = 0

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
const closed = () => ({ n: 0, a: 0, v: 0, stays: false })
const resolveUrl = (src) => new URL(src, document.body.dataset.base || new URL("../", location.href).href).href

// The pages, fetched ahead as the files they are (1.4 MB). They are decoded two at a time, on
// their way to the graphics card: all twelve together would take 80 MB. Safari decodes an
// <img> faster than it makes a bitmap (print-paper-renderer.js, loadPicture).
const APPLE = /^Apple/.test(navigator.vendor || "") || typeof createImageBitmap !== "function"
const files = new Map()
export function preloadFold(id) {
  const config = printFolds[id]; if (!config) return Promise.reject(new Error(`No fold called ${id}`))
  if (!files.has(id)) {
    const all = Promise.all(Array.from({ length: 12 }, async (_, i) => { const answer = await fetch(resolveUrl(config.page(i + 1))); if (!answer.ok) throw new Error(`${answer.status}: page ${i + 1}`); return answer.blob() }))
    all.catch(() => files.delete(id)); files.set(id, all)
  }
  return files.get(id)
}
async function decoded(file) {
  if (!APPLE) return createImageBitmap(file, { premultiplyAlpha: "none", colorSpaceConversion: "none" })
  const image = new Image(); image.src = URL.createObjectURL(file); image.close = () => URL.revokeObjectURL(image.src)
  await image.decode(); return image
}
// A frame later, so that no upload holds the scroll up. A hidden tab has no frames.
const nextFrame = () => new Promise((resolve) => { const late = setTimeout(resolve, 80); requestAnimationFrame(() => { clearTimeout(late); resolve() }) })

// Where the closed brochure lies in the live book's stage, from that book's own layout and
// lens. width, height: that stage; above: how far below the canvas's top edge it begins.
export function landing({ width, height, above }, config) {
  const publication = printPublications[config.publication], version = publication.versions.find(({ id }) => id === config.version), stock = paperStocks[version.stock]
  const book = { ...publication, pages: version.pages }, fold = height >= width * 0.9, layout = bookLayout(book, stock, stock, { fold }) // foldWanted, print-mockup.js
  const lens = bookCamera({ stageWidth: width, stageHeight: height, aspect: book.aspect, center: layout.centerFor(0), rise: layout.riseFor(layout.centerFor(0)), fold })
  // how the pile lies whose top leaf is k: on the right (closed, or not turned yet), on the left
  const leaves = Array.from({ length: layout.leafCount }, (_, k) => k), piles = (layout) => {
    const pile = (spread, of) => { const { side, rise, base } = layout.scene(spread).stacks.find(({ side }) => side === of) || { side: of, rise: 0, base: 0 }; return { side, rise, base } }
    return { rest: leaves.map((k) => pile(k, 1)), left: leaves.map((k) => pile(k + 1, -1)) }
  }
  const { rest, left } = piles(layout)
  // the staples stand on the cover as it dips into the binding (print-paper-renderer.js, drawStaples)
  const at = [0, 0, 0], up = [0, 0, 0]; leafPoint(stackPose({ side: 1, aspect: book.aspect, mech: layout.inner, ...rest[0] }), STAPLE_X, 0, at, up)
  const staple = { x: at[0] + up[0] * STAPLE_LIES - STRIP, z: at[2] + up[2] * STAPLE_LIES, lean: Math.atan2(up[0], up[2]) }
  // clear: how far under the top of its stage the book lies
  const px = height / 2 / lens.halfH, clear = height / 2 - px * (book.aspect / 2 - lens.target[1]) * 1.006
  return { px, clear, axis: above + height / 2, dist: lens.distance, rise: lens.target[1], rest, left, staple, spine: fold ? 0 : 1, fold, open: fold ? { ...piles(bookLayout(book, stock, stock, { fold: false })), spine: 1 } : null }
}

export function mountPrintFold(host, config) {
  const stage = host.querySelector(".pf-stage"), still = host.querySelector(".pf-still"), row = host.querySelector(".pf-steps"), hint = host.querySelector(".pf-hint")
  const drawer = host.closest(".project-detail-drawer"), bar = drawer?.previousElementSibling?.closest(".project-card") || drawer?.closest(".project-row")?.querySelector(".project-card.is-project-preview")
  const place = host.parentElement.querySelector(":scope > [data-print-mockup]") // the live book's host
  const canvas = document.createElement("canvas"), hit = document.createElement("div"), plan = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  canvas.className = "pf-canvas"; hit.className = "pf-hit"; plan.setAttribute("class", "pf-plan")
  canvas.setAttribute("aria-hidden", "true"); plan.setAttribute("aria-hidden", "true")
  hit.tabIndex = 0; hit.setAttribute("role", "img"); hit.setAttribute("aria-label", still.alt); hit.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight")
  if (hint) { hint.id ||= `pf-hint-${host.dataset.printFold}`; hit.setAttribute("aria-describedby", hint.id) }
  stage.prepend(plan, canvas); stage.append(hit)
  const events = new AbortController(), on = (target, name, run, options = {}) => target.addEventListener(name, run, { ...options, signal: events.signal })
  const calm = matchMedia("(prefers-reduced-motion: reduce)")

  let renderer = null, printed = false, ready = false, dead = false, near = false, frozen = false, raf = 0, last = 0, heldUntil = 0
  let view = null, run = 1, top = 0, run0 = NaN, runY = 0, lastY = 0, lastPlan = "", drawnP = 0, scale = settledScale, slow = 0, long = 0, moved = 0
  let p = 0, speed = 0, wind = 0, tags = { out: 0, gone: 0 }, key = ""
  let over = false, lent = false // the live book has the picture; it is only lent back (takeBack)
  let late = false // it is on its way to where the reader already is
  let kept = false, posed = false // for the audits: no hand-over; the play stands where it was put
  // The live book as the reader has left it, open on its n-th leaf. stays: those leaves lie as they left
  // them and the scroll only turns the others, until all are over; so long it is given back so. a: how
  // far open it still is, should they have to go back after all.
  let open = closed(), upAt = 0, goneOn = 0, seenAt = NaN, asked = null
  const hand = createHand(), frames = []
  const live = () => place?.printMockup ?? null
  const held = () => performance.now() < heldUntil
  // data-over: "true" the live book is seen; "lent" it is there and keeps the keys, only its
  // picture is not; "false" it is out of reach.
  const veil = (on, fade = 0) => { over = !on; host.dataset.over = on && lent ? "lent" : String(over); live()?.veil?.(on, fade) }

  /* ---------- sizes ---------- */

  // The lower edge of the site's header and the folded bar, which the stage stands under, or null.
  // Both say how high they are when folded (main.js: --header-compact-height,
  // --project-detail-header-min-height); the numbers in project-article.css are the same.
  function edge() {
    const read = (element, name) => Number.parseFloat(element?.style.getPropertyValue(name))
    const header = read(document.querySelector(".site-header"), "--header-compact-height") || read(document.documentElement, "--header-compact-height"), folded = read(bar, "--project-detail-header-min-height")
    return header > 0 && folded > 0 ? header + folded : null
  }
  const edgeMoved = () => { const lower = edge(); return lower !== null && lower !== Number.parseFloat(host.style.getPropertyValue("--pf-top")) }
  function measure() {
    if (edgeMoved()) host.style.setProperty("--pf-top", `${edge()}px`)
    const W = stage.clientWidth, height = stage.clientHeight
    if (!W || height < 200) { view = null; return false } // not shown (project-article.css): the book alone
    Object.assign(canvas.style, { top: "", height: "", left: "", width: "" })
    top = Number.parseFloat(getComputedStyle(stage).top) || 0; run = Math.max(1, host.offsetHeight - height)
    const book = place?.querySelector(".pm-stage") || place?.querySelector(".print-lead-stage"), s = book?.getBoundingClientRect(), f = host.getBoundingClientRect()
    // the book's stage as it will lie at the end of the stretch, seen from the canvas
    const land = landing(s?.width ? { width: s.width, height: s.height, above: s.top - f.top - run } : { width: W, height: Math.min(W / 1.75, height), above: 0 }, config)
    const dpr = Math.min(devicePixelRatio || 1, 3), H = canvas.clientHeight || height, fits = (w, most) => dpr * Math.min(1, Math.sqrt(most / (w * H * dpr * dpr)))
    // wide: it reaches as far as the page is seen past its right edge; the picture stays where it is.
    const wide = W + besidePage(), full = fits(wide, BUDGET), w = Math.min(W, Math.ceil(2.9 * land.px)), close = w < W ? { w, x: Math.round((W - w) / 2 * dpr) / dpr, full: Math.max(full, fits(w, CLOSE_BUDGET)) } : { w: wide, x: 0, full }
    // below: how much of the window there is under the stage (a tall one, or a phone's once its
    // own bars have gone: the canvas is as high as the window can get)
    view = { W, wide, H, top: 0, stage: height - FOOT, land, height, full, close, share: 0, narrow: false, low: H, below: Math.max(0, H - height, innerHeight - top - height) }
    sharpen(1)
    // The whole poster as it lies at the start: its middle and one page's width, in px.
    const page = view.poster = { px: at(0, view).camera.px, x: W / 2, y: view.stage / 2 }
    Object.assign(hit.style, { left: `${page.x - 2 * page.px}px`, top: `${page.y - 3 * page.px}px`, width: `${4 * page.px}px`, height: `${6 * page.px}px` })
    return true
  }

  // share: how many pixels it gets now, of those it can have. t: when that is (CRISP).
  function sharpen(share, t = 0) {
    const narrow = t > CRISP; if (!renderer || !view || (view.share === share && view.narrow === narrow)) return
    const { w, x, full } = narrow ? view.close : { w: view.wide, x: 0, full: view.full }, ratio = full * share
    Object.assign(view, { share, narrow }); key = ""; Object.assign(canvas.style, w !== view.W ? { left: `${x}px`, width: `${w}px` } : { left: "", width: "" })
    renderer.resize(Math.round(w * ratio), Math.round(view.H * ratio), ratio, Math.round(x * ratio), Math.round(view.W * ratio))
  }

  // Its canvas reaches up over the stage while the poster is in the hand.
  function reach(room) {
    if (view.top === room) return
    Object.assign(view, { top: room, H: view.low + room, share: 0 })
    Object.assign(canvas.style, room ? { top: `${-room}px`, height: `${view.H}px` } : { top: "", height: "" })
  }

  /* ---------- the scroll, followed ---------- */

  // Within a pixel of the end it is there: a page comes to rest on whole pixels.
  const goal = () => { const r = host.getClientRects()[0]; if (!r) return p; run0 = r.top; runY = scrollY; return clamp((top - r.top + 0.01) / (run - 1)) }
  const toward = (a, b, most) => a + clamp(b - a, -most, most)
  // One step in time; true while anything still moves.
  function step(dt, snap = false) {
    const g = goal(), w = late ? CATCH_UP : OMEGA * (1 + (CLOSER * 640 * SCREENS / run - 1) * smooth((g * SCREENS - CLOSING) / (SCREENS - CLOSING)))
    if (snap) { p = g; speed = 0; wind = 0; late = false } else if (!held()) {
      for (let i = 0; i < 8; i++) { const h = dt / 8; speed += ((g - p) * w * w - 2 * w * speed) * h; p += speed * h }
      if ((Math.abs(g - p) < 1e-6 && Math.abs(speed) < 1e-5) || (g === 1 && p > LANDED)) { p = g; speed = 0 }
      if (Math.abs(g - p) < 0.004) late = false
    }
    // how fast it is going is the wind the paper feels
    const want = clamp(speed * SCREENS * 0.55, -1, 1); wind += (want - wind) * Math.min(1, dt * 8)
    if (Math.abs(wind) < 0.002 && !want) wind = 0
    // The page numbers: one after another, however fast the page goes. Going, they keep up with
    // the paper; coming, they take their time. Jumped right past them, they are not played at all.
    const now = notesAt(p), ask = settled(now), most = snap ? 99 : dt * PACE
    tags = { out: tags.gone >= 6 ? ask.out : toward(tags.out, ask.gone >= 6 ? tags.out : ask.out, most), gone: tags.out <= 0 ? ask.gone : Math.max(now.gone, toward(tags.gone, ask.gone, tags.gone < ask.gone ? most * 2 : most)) }
    // The poster in the hand: the scroll takes it back.
    const t = p * SCREENS, begun = g * SCREENS > HANDS
    if (begun) { if (pressed) release(true); hand.home() }
    if (t > HANDS + 0.3) hand.reset()
    const turning = hand.step(dt, FAR)
    // Once the scroll has turned all the others over to them it is the play's own book, and the live one
    // is closed for the next time.
    if (open.stays && t < CLOSING) { open = closed(); putAway(0) }
    if (open.a && !open.stays) { const rate = CLOSES / (1 + (open.n - 1) * FOLLOWS); open.v += (-rate * rate * open.a - 2 * rate * open.v) * dt; open.a += open.v * dt; if (snap || open.a < 0.0015) open = closed() }
    return p !== g || speed !== 0 || wind !== 0 || turning || (open.a > 0 && !open.stays) || tags.out !== ask.out || tags.gone !== ask.gone
  }
  const left = () => 1 - smooth((p * SCREENS - HANDS) / 0.3) // how much of the hand's doing is left
  function draw() {
    if (!renderer || !printed || !view || dead) return
    const pose = p * SCREENS < HANDS + 0.3 ? hand.pose(left()) : null, seen = [p, p * SCREENS < STAPLED ? wind.toFixed(4) : "", tags.out.toFixed(3), tags.gone.toFixed(3), pose ? [pose.side[0], ...pose.to, pose.theta, pose.bend, pose.spin].join() : "", open.a, view.W, view.H].join("/")
    if (seen === key) return
    key = seen
    const frame = at(p, view, { wind, tags, lines: config.lines, hand: pose, open })
    renderer.render(frame, { rush: Math.abs(p - drawnP) * SCREENS * RUN, land: frame.land, rim: view.top }); drawnP = p
    if (frame.ink !== lastPlan) plan.innerHTML = lastPlan = frame.ink
    ;[...row.children].forEach((word, i) => { word.toggleAttribute("data-on", i === frame.step); word.style.setProperty("--on", frame.steps[i].toFixed(2)) })
    // The paper pushes the steps down, off the page if it must; it never lies on them. Once the
    // brochure closes they have done their work and go the same way.
    const push = Math.max(0, lowest(frame, view.H) - view.top + 8 - (view.height - 50)), begun = smooth((p * SCREENS - HANDS) / 0.3)
    leave(row, push, frame.leave); if (hint) leave(hint, push, begun)
    hit.style.visibility = p * SCREENS < HANDS ? "" : "hidden"; shown = frame
    if (!ready) { ready = true; host.dataset.state = "live"; canvas.style.visibility = "" }
  }

  // Words that go: down, off the window; on a window that goes on under the stage they fade on
  // their way, before anything can come to lie on them. push: how far the paper pushes them down
  // (px), share: how far they have gone by themselves.
  function leave(element, push, share) {
    const fades = view.below > 8, way = fades ? Math.max(Math.min(push, 36), share * 24) : Math.max(Math.min(push, 90), share * 90), gone = fades ? Math.max(push / 36, share) : way / 89
    element.style.transform = way > 0.05 ? `translateY(${way.toFixed(1)}px)` : ""; element.style.opacity = fades && gone > 0 ? Math.max(0, 1 - gone).toFixed(3) : ""; element.style.visibility = gone >= 1 ? "hidden" : ""
  }

  /* ---------- the live book takes over, and gives back ---------- */

  // What lies at the end is the live book as soon as the page has come to it. Both show the
  // same picture then, closed, open or closed on its back; only on paper, as single sheets or
  // enlarged is the live book something this cannot draw. (Folded back on itself, on a phone, it shows
  // one page where this one lies open: the same leaf, but not the same picture.)
  const drawn = (is) => is.view === "book" && is.variant === config.version && is.zoom.s === 1 && !is.zooming && !is.turning && !is.refitting
  const folded = (is) => is.fold && is.spread > 0 && is.spread < 6, alike = (is) => drawn(is) && !folded(is)
  function handOver() {
    const book = live(); if (!book || over || kept || p !== 1 || speed !== 0) return
    // The page may have a part of a pixel to go yet, and the live book with it: while it goes on,
    // the book takes over just as it comes to its place, not a hair under it.
    if (run0 + run - top > 0.02 && performance.now() - goneOn < STAYS_MS && !asked) return
    const is = book.getState()
    if (lent) { if (performance.now() - upAt < STAYS_MS) return }
    // the last picture stays until the book is there, with all its pages
    else {
      // (and a page they sent off on their way up has come down)
      if ((open.a && !open.stays) || !is.ready || (open.stays && is.turning)) return
      // It begins closed, on red film, or as the reader left it a moment ago, whatever has happened to it
      // meanwhile (a phone turned round).
      if (is.spread !== open.n || !drawn(is)) { open.stays = false; if (!is.turning && !is.refitting) book.rest?.(); return }
      if (is.renderer === "webgl" && !is.whole) return
    }
    lent = false; open = closed(); veil(false, alike(is) ? 0 : FADE_MS)
    if (!alike(is)) stage.animate([{ visibility: "visible", opacity: 1 }, { visibility: "visible", opacity: 0 }], FADE_MS)
    if (keys && document.activeElement === document.body) keys.focus({ preventScroll: true, focusVisible: false })
    keys = null
    if (asked) { const act = asked; asked = null; act() }
  }
  // early: the reader scrolls up and has nearly reached the end from below: the book has just come
  // out whole from under the bar (over which the live one lies). Now both still ride with the
  // page; at the end this one stands still, and the live book would go on down with the page
  // for a frame. It is only lent: should they stop here, they get their book again as it
  // was, and also from further up, as long as it still has pages to turn (stays). After that it is as
  // the article has it when they come again.
  function takeBack(early) {
    const is = live()?.getState(), same = !is || alike(is)
    if (early && !same) return
    keys = place?.contains(document.activeElement) ? document.activeElement : null
    open = theirs(is); lent = early; key = ""; veil(true, same ? 0 : FADE_MS)
    if (!same) stage.animate([{ opacity: 0 }, { opacity: 1 }], FADE_MS)
    if (!early && !open.stays) putAway(same ? 0 : FADE_MS + 30)
  }
  // Their book as they have it now, if the play can show it. (A page that is going over by itself counts as
  // over: it comes down while the two change places.)
  function theirs(is = live()?.getState()) {
    const n = is?.to ?? 0
    return n && drawn({ ...is, turning: false }) ? { ...closed(), n, a: 1, stays: true } : closed()
  }
  // Out of sight the live book cannot keep the keys; given back it has them again.
  let keys = null
  on(window, "pointerdown", () => { keys = null }, { capture: true, passive: true })
  const putAway = (ms) => { const away = () => { if (!over && !lent && !dead) live()?.rest?.() }; if (ms) setTimeout(away, ms); else away() }
  // Its buttons come up before it is there, and the closing brochure looks as if it were there.
  // Asked for something, the page goes to it first.
  function ask(act) { asked = act; scrollTo({ top: scrollY + host.getBoundingClientRect().top - top + run, behavior: "smooth" }); wake() }
  if (place) on(place, "click", (event) => {
    const button = event.target.closest?.("button"); if (!button || over || !view || button.hasAttribute("data-studio")) return
    event.stopPropagation(); event.preventDefault(); ask(() => button.click())
  }, { capture: true })
  for (const name of ["wheel", "touchmove"]) on(window, name, () => { if (!drawing) asked = null }, { passive: true }) // they have other plans
  // Enlarged, it hands the rest of a pull to the page. Its upper edge is the end of the stretch
  // here: the pull that brings the head of a page into sight ends there, and only one that begins
  // there goes back into the play.
  if (place) on(place, "pm-goes-on", (event) => {
    const { top: by, panned } = event.detail; if (!over || !view || !panned || by >= 0) return
    const room = top - host.getBoundingClientRect().top - run; if (room > 2000) return
    event.preventDefault(); if (room > 0.5) scrollBy({ top: Math.max(by, -room), behavior: "instant" })
  })
  // On the paper itself: a click or a pull turns the page, as it does there: the one on the right goes over,
  // and one they have left open, on the left, goes back. (The live book's own frame has come up over the
  // stage by then: the press is heard above both.)
  const lead = host.parentElement
  let drawing = null, shown = null
  function onPaper(event) {
    if (over || !shown || !view || p * SCREENS < CLOSING) return false
    const r = stage.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top + view.top, b = [1e9, 1e9, -1e9, -1e9]
    for (const s of shown.sheets) for (let i = 0; i < s.v.length; i += 8 * 13) { const [u, v] = shown.camera.project([s.v[i], s.v[i + 1], s.v[i + 2]]); b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v) }
    return x > b[0] && y > b[1] && x < b[2] && y < b[3]
  }
  const turnPage = (by) => { keys = place?.querySelector(".pm-hit"); if (keys) keys.dataset.pointerFocus = ""; ask(() => (by > 0 ? live()?.next?.() : live()?.previous?.())) }
  const sideOf = (event) => (open.n === 6 || event.clientX - stage.getBoundingClientRect().left < shown.camera.project([-STRIP, 0, 0])[0] ? -1 : 1)
  on(lead, "pointerdown", (event) => { if (event.button === 0 && !drawing && onPaper(event)) drawing = { id: event.pointerId, x: event.clientX, y: event.clientY, far: event.pointerType === "touch" ? 10 : 5, side: sideOf(event), asked: false } })
  on(lead, "pointermove", (event) => {
    if (!drawing && event.pointerType === "mouse") lead.toggleAttribute("data-paper", onPaper(event))
    if (!drawing || drawing.id !== event.pointerId || drawing.asked) return
    const dx = event.clientX - drawing.x, dy = event.clientY - drawing.y; if (Math.hypot(dx, dy) < drawing.far) return
    if (Math.abs(dy) > Math.abs(dx)) { drawing = null; return }
    drawing.asked = true; turnPage(dx < 0 ? 1 : -1)
  })
  for (const name of ["pointerup", "pointercancel"]) on(window, name, (event) => { if (drawing?.id !== event.pointerId) return; const was = drawing; drawing = null; if (name === "pointerup" && !was.asked && !over) turnPage(was.side) })
  on(lead, "mousedown", (event) => { if (onPaper(event)) event.preventDefault() }) // and marks no words

  /* ---------- frames ---------- */

  function tick(now) {
    raf = 0; if (dead || frozen || posed || !near || !view) return
    const ms = last ? now - last : 0, dt = last ? Math.min(0.05, ms / 1000) : 1 / 60
    if (ms) { frames.push(ms); if (frames.length > 240) frames.shift() }
    // The first frames after a rest are late for reasons of their own.
    if (ms && ++moved > 4 && !over) {
      slow = ms > SLOW_FRAME ? slow + 1 : Math.max(0, slow - 1); long = ms > 40 ? long + 1 : 0
      const less = long >= 5 ? clamp(Math.sqrt(16.7 / ms), 0.6, 0.9) : slow > 24 ? 0.85 : 1
      if (less < 1) { slow = long = 0; if (scale > MIN_SCALE) { scale = Math.max(MIN_SCALE, scale * less); cuts++; if (cuts > 2) settledScale = scale } }
    }
    last = now
    if (edgeMoved() && !measure()) return
    const moves = step(dt)
    const g = goal(), past = top - run0 - run, rose = run0 - seenAt; seenAt = run0; if (rose) goneOn = now
    if (rose > 0.5) { upAt = now; asked = null } else if (rose < -0.5) upAt = 0
    // (At a new size the page stands elsewhere for a moment: that is nobody scrolling back.)
    if (over && !held()) { if (g < 1) { if ((1 - g) * (run - 1) > SLIPS || !folded(live()?.getState() ?? {})) takeBack(false) } else if (rose > 0.5 && past < Math.max(6, view.land.clear - 4, 1.5 * rose) && !kept) takeBack(true) }
    else if (lent && g < 1) { lent = false; host.dataset.over = "false"; if (!open.stays) putAway(0) }
    if (!over) { reach(p * SCREENS < HANDS + 0.3 && hand.pose(left()) ? ROOM : 0); sharpen(moves && !(p * SCREENS > CRISP && scale >= MOVING) ? scale : 1, p * SCREENS); draw() }
    handOver()
    if (pressed?.wants && !pressed.dragging) grab()
    if (moves || held() || lent || (pressed?.wants && !pressed.dragging)) raf ||= requestAnimationFrame(tick); else { last = moved = slow = long = 0; scale = settledScale }
    // Its pages may come after everything has come to rest (a slow line).
    if (!raf && p === 1 && !over && live()) { clearTimeout(waiting); waiting = setTimeout(wake, 120) }
  }
  let waiting = 0
  const wake = () => { if (!raf && near && !dead && !frozen && view && printed) raf = requestAnimationFrame(tick) }

  /* ---------- the hand ---------- */

  // As in the book (print-mockup.js): a mouse takes hold after 5 px, a finger after 10, if it
  // goes across (up and down it scrolls); a click turns the poster over.
  let pressed = null
  const spot = (event) => { const r = stage.getBoundingClientRect(), { px, x, y } = view.poster; return [(event.clientX - r.left - x) / px, (y - event.clientY + r.top) / px] }
  const waits = () => near && ready && !frozen && p * SCREENS < HANDS && !calm.matches // the scroll has not begun
  // Wanted while it is still coming down, the poster is taken as soon as it is there.
  function grab() {
    if (!waits()) { pressed = null; return }
    if (!hand.take(...pressed.at)) return
    pressed.dragging = true; hit.dataset.held = ""; hand.move(...pressed.now)
    try { hit.setPointerCapture(pressed.id) } catch { /* already released */ }
  }
  function release(cancel = false) {
    const was = pressed; pressed = null; delete hit.dataset.held
    if (!was) return
    if (hit.hasPointerCapture?.(was.id)) hit.releasePointerCapture(was.id)
    if (was.dragging) hand.letGo(cancel); else if (!cancel && !was.wants) hand.key(was.at[0] >= 0 ? 1 : -1)
    wake()
  }
  on(hit, "pointerdown", (event) => {
    if (pressed && event.pointerType === "touch") { release(true); return } // two fingers enlarge the page
    if (event.button !== 0 || pressed || !waits()) return
    pressed = { id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY, at: spot(event), dragging: false, wants: false }
  })
  // It marks no words on its way over the page, and takes the focus without a ring (print-mockup.js).
  on(hit, "mousedown", (event) => { event.preventDefault(); hit.dataset.pointerFocus = ""; hit.focus({ preventScroll: true, focusVisible: false }) })
  for (const name of ["blur", "keydown"]) on(hit, name, () => { delete hit.dataset.pointerFocus })
  on(hit, "pointermove", (event) => {
    if (pressed && pressed.type !== "touch" && !event.buttons) release(true) // it ended where nobody saw it
    if (!pressed) { if (event.pointerType === "mouse" && waits()) { hand.over(...spot(event)); wake() } return }
    if (pressed.id !== event.pointerId) return
    const dx = event.clientX - pressed.x, dy = event.clientY - pressed.y; pressed.now = spot(event)
    if (!pressed.dragging) {
      if (!pressed.wants) { if (pressed.type === "touch") { if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dy) > Math.abs(dx)) { pressed = null; return } } else if (Math.hypot(dx, dy) < 5) return }
      pressed.wants = true; grab()
    } else hand.move(...pressed.now)
    wake()
  })
  // Let go beside the poster before it was a pull, it was nothing.
  on(window, "pointerup", (event) => { if (pressed?.id === event.pointerId) release(!pressed.dragging && event.target !== hit) }, { capture: true })
  on(window, "pointercancel", (event) => { if (pressed?.id === event.pointerId) release(true) }, { capture: true })
  on(hit, "lostpointercapture", (event) => { if (pressed?.id === event.pointerId && pressed.dragging) release() })
  on(hit, "pointerleave", () => { if (!pressed) { hand.leave(); wake() } })
  on(hit, "keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey || !waits()) return
    event.preventDefault(); event.stopPropagation(); hand.key(event.key === "ArrowRight" ? 1 : -1); wake()
  })

  /* ---------- what it follows ---------- */

  // As long as it is not there (a slow line), whoever has come to where the words under the book
  // come up finds the live book, or its own first picture, as in every other project.
  const nearEnd = () => { goal(); return run0 + run - top < Math.max(2, view.height - (place?.querySelector(".pm-stage, .print-lead-stage")?.offsetHeight || view.height)) }
  on(window, "scroll", () => { lastY = scrollY; if (low) low.at = standing(); if (printed) wake(); else if (view && !dead && host.dataset.state !== "off") { const past = nearEnd(); if (past !== over) veil(!past) } }, { passive: true })
  const sight = new IntersectionObserver((entries) => {
    const seen = entries.at(-1).isIntersecting; if (seen === near) return
    near = seen
    if (!near) { cancelAnimationFrame(raf); raf = 0; return }
    // Out of sight it did not follow: it is where the page is, at once.
    last = 0; if (held()) { wake(); return }
    if (view && printed) { step(0, true); seenAt = run0; if (over && p < 1) takeBack(false); if (!over) draw(); handOver() }
    wake()
  }, { rootMargin: "60% 0px" })
  sight.observe(host)
  // In a window too low for it, or once no motion is wanted, the stretch is not there. Whoever was
  // in it finds the book under the bar, whoever was past it stays where they were; and when it is
  // there again they are at the moment they left. (Where the width has changed as well, as on a
  // phone that is turned, the site puts the reader back in their place itself.)
  let low = null // { p, W, at: how high the book has stood in the window since }
  const standing = () => place.getBoundingClientRect().top
  function leaveStretch(was) {
    if (!place || document.documentElement.clientWidth !== was.W) { low = null; return }
    const from = run0 + runY - lastY // where it began; out of sight that is not followed
    if (from < top) scrollBy({ top: standing() - Math.min(from + run, top), behavior: "instant" })
    low = { p, W: was.W, at: standing() }
  }
  function comeBack() {
    const was = low; low = null; if (!was || was.W !== view.W || was.at > top + 60) return
    const by = was.at < top - 60 || was.p === 1 ? standing() - was.at : was.p > 0 ? host.getBoundingClientRect().top - top + was.p * (run - 1) : 0
    if (Math.abs(by) > 0.5) scrollBy({ top: by, behavior: "instant" })
  }
  // Another size, the same moment. The next frame would still count with the old one: it waits.
  // (A phone's window that only grows or shrinks with its own bars is no other size.)
  on(window, "resize", () => { if (view && document.documentElement.clientWidth !== view.W) heldUntil = performance.now() + HOLD_MS })
  const size = new ResizeObserver(resized)
  function resized() {
    if (dead || frozen) return
    const was = view, shown = measure()
    if (!shown) { if (was) { leaveStretch(was); veil(false) } else if (!over) veil(false); return }
    if (!was) comeBack()
    if (!was || was.W !== view.W || was.height !== view.height) { heldUntil = was ? performance.now() + HOLD_MS : 0; if (!was && printed) { step(0, true); if (p < 1) { open = theirs(); veil(true); if (!open.stays) putAway(0) } } }
    key = ""; if (!over) draw(); wake()
  }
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
  const book = place && new MutationObserver(() => { if (live() && live() !== known) { known = live(); if (!over && view) { known.veil?.(true); known.rest?.() } prime() } wake() })
  book?.observe(place, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-ready"] })
  on(calm, "change", () => { hand.reset(); resized() })

  // The live book gets ready while the poster lies still, not when it is due.
  const prime = () => { if (printed) setTimeout(() => { if (!dead) live()?.prime?.() }, 600) }

  /* ---------- start ---------- */

  // Without WebGL2, or its files, the page is as every other project's: the book, at the top.
  // The stretch is gone then; whoever was in it finds the book under the bar, whoever was past
  // it stays where they were.
  let lost = 0
  function giveUp() {
    if (dead) return
    const from = host.getBoundingClientRect().top, was = place && standing()
    renderer = null; printed = false; view = null
    host.dataset.state = "off"; veil(false)
    if (place && from < top) scrollBy({ top: standing() - Math.min(was, top), behavior: "instant" })
  }
  // The programs it needs further on are built while it stands still (print-fold-renderer.js, prime).
  async function build(mine) { for (let more = true; more && !dead && renderer === mine;) { await new Promise((done) => setTimeout(done, APPLE ? 160 : 40)); if (!raf && !frozen && !dead && renderer === mine) more = mine.prime(!APPLE) } }
  async function start() {
    // While the compiler is at work (a few seconds, where Direct3D does it for the first time) its pages are laid in.
    const prepared = prepareFold().catch(() => {}), mine = renderer = new FoldRenderer(canvas, { tint: paperStocks[printPublications[config.publication].versions.find(({ id }) => id === config.version).stock].tint })
    const pages = await preloadFold(host.dataset.printFold)
    for (let k = 0; k < pages.length; k += 2) {
      const pair = await Promise.all(pages.slice(k, k + 2).map(decoded)), here = !dead && renderer === mine
      pair.forEach((picture, i) => { if (here) mine.page(k + i, picture); picture.close() })
      if (!here) return
      await nextFrame()
    }
    await prepared; if (dead || renderer !== mine) return
    mine.begin(); while (!dead && renderer === mine && !mine.compiled()) await nextFrame()
    if (dead || renderer !== mine) return
    printed = true; key = ""
    build(mine); prime() // (also while the window is too low: it may grow again)
    if (!measure()) { veil(false); return }
    // Come late, it begins with the poster that was there before it, and catches up. After a
    // graphics card was lost it is again where it was, and before the end where the book was seen.
    const g = goal()
    if (over && g === 1) { step(0, true); prime(); return }
    if (host.dataset.state === "live" || over) step(0, true); else { p = 0; late = g > 0 }
    open = theirs(); veil(true); if (!open.stays) putAway(0); draw(); handOver(); wake(); prime()
  }
  on(canvas, "webglcontextlost", (event) => { event.preventDefault(); if (dead) return; renderer = null; printed = ready = false; canvas.style.visibility = "hidden"; lost = setTimeout(giveUp, LOST_MS) }) // (browsers paint it white)
  on(canvas, "webglcontextrestored", () => { clearTimeout(lost); if (!dead && host.dataset.state !== "off") start().catch(giveUp) })
  over = host.dataset.over === "true"; host.dataset.over = String(over) // (print-mockup-entry.js, mindStretch)
  lastY = scrollY
  if (measure()) goal()
  start().catch(giveUp)

  const api = {
    destroy() {
      if (dead) return
      dead = true; clearTimeout(lost); clearTimeout(waiting); cancelAnimationFrame(raf); events.abort(); sight.disconnect(); size.disconnect(); state?.disconnect(); book?.disconnect()
      renderer?.destroy(); renderer = null; canvas.remove(); hit.remove(); plan.remove(); lead.removeAttribute("data-paper"); delete host.printFold
    },
  }
  // For the audits: what it shows, and the play at any moment, without waiting for frames.
  host.printFold = { test: {
    state: () => ({ p, goal: goal(), speed, wind, over, lent, ready, near, frozen, tags: { ...tags }, scale, view, open: { ...open }, drawn: key, hand: { back: hand.back, theta: hand.theta, mode: hand.mode } }),
    show: (q, options = {}) => { if (!view) return null; sharpen(view.share, q * SCREENS); const f = at(q, view, { lines: config.lines, ...options }); renderer.render(f, { land: f.land, rim: view.top }); plan.innerHTML = lastPlan = f.ink; key = ""; return { step: f.step, leave: f.leave } },
    pose: (q) => { posed = q !== null; if (posed) { p = q; speed = wind = 0; tags = settled(notesAt(p)); sharpen(view.share, p * SCREENS); key = ""; draw() } else wake() },
    frame: (q, options = {}) => at(q, view, { lines: config.lines, ...options }),
    step, draw, hand, frames: () => [...frames], clearFrames: () => { frames.length = 0 }, renderer: () => renderer, keep: (on) => { kept = on; if (on && over) takeBack(true); wake() }, run: () => run,
  } }
  return api
}

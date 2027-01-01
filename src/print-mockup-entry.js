// Only this small loader is part of the catalog. WebGL and the controls arrive
// when a publication is near the viewport, or the workbench is requested.
const mounted = new Map()
let runtimePromise, runtimeNow = null
let cssPromise
let hangPromise
let hangCssPromise
let scenePromise
let sceneCssPromise
let foldPromise

function loadRuntime() {
  cssPromise ||= new Promise((resolve, reject) => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = new URL("./print-mockup.css", import.meta.url).href
    link.onload = resolve
    link.onerror = () => { cssPromise = null; link.remove(); reject(new Error("Mockup styles could not load")) }
    document.head.append(link)
  })
  runtimePromise ||= import("./print-mockup.js").catch((error) => { runtimePromise = null; throw error })
  return Promise.all([runtimePromise, cssPromise]).then(([runtime]) => (runtimeNow = runtime))
}

// The lead of a print project's article, before its drawer is asked for: the
// engine's files, and its first frame decoded (print-stills.js).
export function preloadPrintMockup(root) {
  const host = root.querySelector("[data-print-mockup]")
  if (!host) return
  loadRuntime().then((runtime) => runtime.preloadPrintPublication(host.dataset.printMockup)).catch(() => {})
  host.querySelector("img")?.decode().catch(() => {})
  const fold = root.querySelector("[data-print-fold]")
  if (!fold) return
  loadFoldRuntime().then((runtime) => { runtime.prepareFold(); return runtime.preloadFold(fold.dataset.printFold) }).catch(() => {})
  fold.querySelector("img")?.decode().catch(() => {})
}

// A book that is shown being made before it lies there (src/print-fold.js: OFF
// SCREEN's poster becomes its brochure by the scroll).
function loadFoldRuntime() {
  foldPromise ||= import("./print-fold.js").catch((error) => { foldPromise = null; throw error })
  return foldPromise
}

// The hanging scenes (src/print-hang.js: Hohhot's badges and pole banners)
// have their own small runtime, loaded the same way.
function loadHangRuntime() {
  hangCssPromise ||= new Promise((resolve, reject) => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = new URL("./print-hang.css", import.meta.url).href
    link.onload = resolve
    link.onerror = () => { hangCssPromise = null; link.remove(); reject(new Error("Hang styles could not load")) }
    document.head.append(link)
  })
  hangPromise ||= import("./print-hang.js").catch((error) => { hangPromise = null; throw error })
  return Promise.all([hangPromise, hangCssPromise]).then(([runtime]) => runtime)
}

// The baked scenes (src/print-scene.js: OFF SCREEN's silver poster in a bus
// shelter at night) also have their own runtime, loaded the same way.
function loadSceneRuntime() {
  sceneCssPromise ||= new Promise((resolve, reject) => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = new URL("./print-scene.css", import.meta.url).href
    link.onload = resolve
    link.onerror = () => { sceneCssPromise = null; link.remove(); reject(new Error("Scene styles could not load")) }
    document.head.append(link)
  })
  scenePromise ||= import("./print-scene.js").catch((error) => { scenePromise = null; throw error })
  return Promise.all([scenePromise, sceneCssPromise]).then(([runtime]) => runtime)
}

function mountBook(host, { mountPrintMockup, printPublications }, hold = false) {
  // In a case study the object is embedded, frameless; its paper and
  // light controls live in the studio, opened on the same page. Its
  // canvas may run to the full width of the drawer's lead, padding
  // included, so a lifted page's shadow is never cut at the sides.
  // It is drawn over the site header and the drawer's title bar at all
  // times (lift), leaving the drawer only once the drawer has settled.
  const id = host.dataset.printMockup
  return mountPrintMockup(host, printPublications[id], {
    mode: "embed",
    bleed: host.closest(".case-print-lead"),
    frame: host.closest(".case-print-lead"),
    lift: { container: host.closest(".project-detail-drawer") },
    start: Number(host.dataset.printStart || 0),
    still: host.querySelector(".print-lead-still"),
    hold,
    onOpenStudio: (config) => openWorkbench(id, config).catch(() => {}),
  })
}

// Put the object on the sheet before the sheet is pulled out: its first frame
// as a picture, its caption and its buttons. The renderer takes the main
// thread and the GPU, so it starts only with enhancePrintMockups, once the
// drawer lies still. Without the runtime yet, the picture alone is there.
export function stagePrintMockups(root) {
  if (!runtimeNow) return
  root.querySelectorAll("[data-print-mockup]").forEach((host) => {
    if (mounted.has(host)) return
    try { mounted.set(host, { observer: null, engine: mountBook(host, runtimeNow, true), cancelled: false }) } catch { /* enhancePrintMockups tries again */ }
  })
}

// Until the script of a book that is shown being made (print-fold.js) is here, on a slow line,
// its long stretch is looked after from here: the live book keeps out of its picture, is there for
// whoever has come to the end, and a project that closes takes the stage up from where it stands.
function mindStretch(host) {
  const stage = host.querySelector(".pf-stage"), place = host.nextElementSibling, drawer = host.closest(".project-detail-drawer"), events = new AbortController()
  let stands = 0, veiled = null
  const look = () => {
    const f = host.getBoundingClientRect(), s = stage.getBoundingClientRect(); if (!s.height || drawer?.dataset.drawerState === "closing") return
    stands = s.top - f.top
    // from where the words under the book come up: they would lie on the poster
    const past = f.bottom - s.bottom < Math.max(2, s.height - (place?.querySelector(".pm-stage, .print-lead-stage")?.offsetHeight || s.height)), book = place?.printMockup; host.dataset.over = String(past)
    if (book && veiled !== !past) { veiled = !past; book.veil?.(veiled) }
  }
  addEventListener("scroll", look, { passive: true, signal: events.signal })
  const watch = [new MutationObserver(look), new MutationObserver(() => { if (drawer.dataset.drawerState === "closing") Object.assign(stage.style, { position: "relative", top: `${stands}px` }) })]
  if (place) watch[0].observe(place, { childList: true, subtree: true })
  if (drawer) watch[1].observe(drawer, { attributes: true, attributeFilter: ["data-drawer-state"] })
  look()
  return () => { events.abort(); watch.forEach((w) => w.disconnect()) }
}

// It could not be loaded: the stretch goes, the book is there. Whoever was in the stretch finds
// the book under the bar, whoever was past it stays where they were (as in print-fold.js, giveUp).
function withoutStretch(host) {
  const place = host.nextElementSibling, standing = () => place?.getBoundingClientRect().top ?? 0
  const top = Number.parseFloat(getComputedStyle(host.querySelector(".pf-stage")).top) || 0, from = host.getBoundingClientRect().top, was = standing()
  host.dataset.state = "off"; place?.printMockup?.veil?.(false)
  if (place && from < top) scrollBy({ top: standing() - Math.min(was, top), behavior: "instant" })
}

// The scenes further down an article start as the reader comes near them. Their
// shaders are compiled from now on (print-gl-prepare.js), so that the start
// does not hold up the scroll that brings them in.
export function enhancePrintMockups(root = document) {
  root.querySelectorAll("[data-print-fold]").forEach((host) => {
    if (mounted.has(host)) return
    const record = { observer: null, engine: null, cancelled: false }
    mounted.set(host, record)
    loadFoldRuntime().then((runtime) => { runtime.preloadFold(host.dataset.printFold).catch(() => {}); return runtime.prepareFold() }).catch(() => {})
    const alone = record.alone = mindStretch(host)
    const start = async () => {
      record.observer?.disconnect()
      try {
        const { mountPrintFold, printFolds } = await loadFoldRuntime()
        alone(); if (record.cancelled || !host.isConnected) return
        record.engine = mountPrintFold(host, printFolds[host.dataset.printFold])
      } catch {
        alone()
        // The page opens on the book, as every other project's does.
        if (!record.cancelled) withoutStretch(host)
      }
    }
    if (typeof IntersectionObserver === "function") {
      record.observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) start()
      }, { rootMargin: "600px" })
      record.observer.observe(host)
    } else start()
  })
  root.querySelectorAll("[data-print-scene]").forEach((host) => {
    if (mounted.has(host)) return
    const record = { observer: null, engine: null, cancelled: false }
    mounted.set(host, record)
    const prepared = loadSceneRuntime().then((runtime) => runtime.prepareScene())
    prepared.catch(() => {})
    const start = async () => {
      record.observer?.disconnect()
      try {
        await prepared
        const { mountPrintScene, printScenes } = await loadSceneRuntime()
        if (record.cancelled || !host.isConnected) return
        const config = printScenes[host.dataset.printScene]
        if (config) record.engine = mountPrintScene(host, config)
      } catch {
        // the rendered still stays in place
      }
    }
    if (typeof IntersectionObserver === "function") {
      record.observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) start()
      }, { rootMargin: "300px" })
      record.observer.observe(host)
    } else start()
  })
  root.querySelectorAll("[data-print-hang]").forEach((host) => {
    if (mounted.has(host)) return
    const record = { observer: null, engine: null, cancelled: false }
    mounted.set(host, record)
    const prepared = loadHangRuntime().then((runtime) => runtime.prepareHang())
    prepared.catch(() => {})
    const start = async () => {
      record.observer?.disconnect()
      try {
        await prepared
        const { mountHangMockup, hangScenes } = await loadHangRuntime()
        if (record.cancelled || !host.isConnected) return
        const config = hangScenes[host.dataset.printHang]
        if (config) record.engine = mountHangMockup(host, config)
      } catch {
        if (!record.cancelled) host.innerHTML = '<p class="ph-fallback">The interactive model could not load. The flat artwork follows below.</p>'
      }
    }
    if (typeof IntersectionObserver === "function") {
      record.observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) start()
      }, { rootMargin: "300px" })
      record.observer.observe(host)
    } else start()
  })
  // The article needs the graphics memory the cards had.
  books?.dropAllCards({ free: true })
  on.warm = false
  root.querySelectorAll("[data-print-mockup]").forEach((host) => {
    if (mounted.has(host)) { mounted.get(host).engine?.start(); return }
    const record = { observer: null, engine: null, cancelled: false }
    mounted.set(host, record)
    const start = async () => {
      record.observer?.disconnect()
      try {
        const runtime = await loadRuntime()
        if (record.cancelled || record.engine || !host.isConnected) return
        record.engine = mountBook(host, runtime)
      } catch {
        // The picture stays, with a word under it.
        if (!record.cancelled) host.insertAdjacentHTML("beforeend", '<p class="pa-caption">The book could not load. Its pages are below.</p>')
      }
    }
    if (typeof IntersectionObserver === "function") {
      record.observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) start()
      }, { rootMargin: "300px" })
      record.observer.observe(host)
      // A book that is shown being made first is wanted at the end of that, in a moment that
      // must not stutter: it gets ready while the reader is still at the beginning.
      if (host.previousElementSibling?.matches("[data-print-fold]")) setTimeout(() => { if (!record.engine && !record.cancelled) start() }, 1200)
    } else start()
  })
}

export function destroyPrintMockups(root) {
  for (const [host, record] of mounted) {
    if (!root.contains(host)) continue
    record.cancelled = true
    record.observer?.disconnect()
    record.alone?.()
    record.engine?.destroy()
    mounted.delete(host)
  }
}

/* ---------- the booklets on the catalogue's cards ---------- */
// A card whose project has a booklet carries its name (data-booklet, main.js).
// While a mouse rests on such a card, print-card.js opens the booklet in the
// place of its picture; when the mouse leaves, it closes. Here is only when:
// what the paper does is over there.
//
// Resting means: the pointer has been on the card for a moment, slowly, and the
// page lies still, so nothing opens on the way across a row or under a scroll. And
// the picture has to be the card's own, in colour: a card shown as dots first
// comes back (active-color-snow.js), and goes back to dots only once the
// booklet has closed: its own handlers leave a card with data-booklet-live
// alone, and letGo() sends it on its way afterwards.
const REST_MS = 90, STILL_MS = 140, QUICK = 0.7 // px a millisecond
// As the window gets another size the page moves about under the hand for a while (the masthead takes 0.62 s to its new
// height, and the reader's place is held: main.js).
const SETTLED_MS = 700
const stillness = matchMedia("(prefers-reduced-motion: reduce)")
let books = null, booksPromise = null, copiedRow = null
const on = { card: null, since: 0, timer: 0, clicked: null, still: false, fromX: -1, fromY: -1, here: false, x: -1, y: -1, sure: false, told: undefined, at: -1e4, scrolled: -1e4, scroll: 0, sized: 0, changes: false, warm: false, asked: false, waits: 0 }
const bookletCard = (target) => (target instanceof Element ? target.closest(".project-card[data-booklet]:not(.project-preview-exit-ghost)") : null)
// Which card lies under a hand that has not moved, when the page has: by the hand's place, as the page was last told it.
// (`sure`: another size of the window can make that place wrong, below. Then nobody knows, and all stays as it is until
// the browser says something, or the hand's next step does.)
const cardUnderHand = () => (on.sure ? bookletCard(document.elementFromPoint(on.x, on.y)) : on.card)
// A cover lies on its shadow from the moment it is there (styles.css, .card-shadow):
// on a slow line there would be the shadow of nothing. It is there once it is decoded.
document.addEventListener("load", ({ target }) => {
  if (!(target instanceof HTMLImageElement && target.matches(".project-card[data-booklet] > .project-media > img"))) return
  const shown = () => { const card = target.closest(".project-card"); if (card) card.dataset.coverShown = "true" }
  target.decode().then(shown, shown)
}, true)

function loadCardBooks() {
  booksPromise ||= import("./print-card.js").then((module) => (books = module), (error) => { booksPromise = null; throw error })
  return booksPromise
}
// It is a bar, or in a change of category: no card any more.
const cardIsGone = (card) => !card.isConnected || card.matches(".is-project-preview, .project-preview-exit-ghost, .is-project-preview-exit-source-card") || Boolean(card.closest(".catalog")?.dataset.filterPhase)
// Its picture is dots, or on its way from or to them.
const cardIsDots = (card) => card.hasAttribute("data-active-color-motion") || card.hasAttribute("data-active-color-return") || card.hasAttribute("data-binary-handoff") ||
  (card.classList.contains("is-filter-muted") && !(card.classList.contains("is-muted-restore-intent") && card.getAttribute("data-active-color-restore-ready") === "true"))
// A project opens or closes. (The page glides to a clicked card first.)
const projectMoves = () => { const { projectPreviewTransition, projectPreviewScrollMotion } = document.documentElement.dataset; return Boolean(projectPreviewTransition || projectPreviewScrollMotion) }
// Or a category does (from the click on it: main.js, startCatalogFilterTransition).
const listMoves = () => projectMoves() || Boolean(document.querySelector(".catalog[data-filter-waits], .catalog[data-filter-phase]"))
const cardIsFree = (card) => !cardIsGone(card) && !cardIsDots(card) && !listMoves() && !document.querySelector(".project-detail-drawer")
function consider() {
  clearTimeout(on.timer); on.timer = 0
  const { card } = on
  // (While the page settles into another size, settled() asks again.)
  if (!card || card === on.clicked || on.still || stillness.matches || settles()) return
  // One after the other: while the front page is still being set (opening.js) nothing opens in it, and the hand rests from
  // then on. (That takes a second. For twenty nobody waits: then it has broken off.)
  if (window.__RED_OPENING__?.state === "setting" && performance.now() - (on.waits ||= performance.now()) < 2e4) { on.since = performance.now(); on.timer = setTimeout(consider, 50); return }
  const wait = Math.max(on.since + REST_MS, on.scrolled + STILL_MS) - performance.now()
  if (wait > 0) { on.timer = setTimeout(consider, wait); return }
  // Not yet: the observer below asks again when that changes.
  if (!cardIsFree(card)) return
  // Things may have moved under a hand that has not.
  if (cardUnderHand() !== card) { leaveCard(); return }
  if (!books) loadCardBooks().then(consider, () => {})
  // Two others are still closing, or its picture has not come yet: in a moment.
  else if (books.openCard(card) === false) on.timer = setTimeout(consider, 60)
}
function enterCard(card) {
  Object.assign(on, { card, since: performance.now(), clicked: null })
  consider()
}
function leaveCard() {
  const { card, clicked } = on
  clearTimeout(on.timer)
  Object.assign(on, { card: null, timer: 0, clicked: null })
  // Clicked, it is carried away to become the bar: it goes as it lies. (Should
  // the opening be called off, the observer below sends it home.)
  if (card && !(card === clicked && projectMoves())) sendHome(card)
}
function sendHome(card, how) {
  if (books?.cardIsLive(card)) books.closeCard(card, how).then(() => letGo(card))
}
// The way back to dots, now that the card is a picture again.
function letGo(card) {
  if (on.card === card || cardIsGone(card) || !card.classList.contains("is-muted-restore-intent")) return
  window.__RED_ACTIVE_COLOR_SNOW__?.returnHover?.(card)
}
// Where the pointer is. A hand that has lain still while the page changed under
// it (`still`, below) counts from its first movement on: after a project, and
// from the click on in a change of category, when it comes down from the menu.
// Answers whether it counts. While the page settles into another size, what the browser says of the hand may be the
// page's doing, and only a step of the hand itself does. (A booklet set off for home, and was called back.)
function follow(event) {
  const settling = settles(), step = event.type === "pointermove", way = Math.hypot(event.clientX - on.x, event.clientY - on.y)
  on.here = true
  if (step) on.sure = true
  if (settling && !(step && way > 2)) return false
  // While it is quick it is on its way: it rests from when it slows down.
  if (way > QUICK * (event.timeStamp - on.at)) on.since = performance.now()
  Object.assign(on, { x: event.clientX, y: event.clientY, sure: true, at: event.timeStamp })
  // While the project moves, only a way: more than the 4 px a hand trembles in the click that gave the order.
  if (!way || !on.still || (projectMoves() && Math.hypot(on.x - on.fromX, on.y - on.fromY) <= 4)) return true
  on.still = false
  if (on.card) { on.since = performance.now(); consider() }
  return true
}

const capture = { capture: true, passive: true }
// (With every step of the hand, not only from one thing to the next: a card that was taken for left while the hand lay on
// it would stay shut under a hand that moves about on it.)
function arrive(event) {
  // (What presses does not rest, whatever it is called: a pencil on the glass, or a finger on a Mac with a touch screen,
  // which Safari calls a mouse. Where a mouse is while it drags is noted, no more, or its first word afterwards would count
  // as a step. And the mouse that a finger leaves behind is not there: invert-cursor.js.)
  if (event.pointerType === "mouse" && event.buttons) {
    if (event.type === "pointermove") { settles(); Object.assign(on, { x: event.clientX, y: event.clientY, sure: true, at: event.timeStamp }) }
    return
  }
  if (event.buttons || event.pointerType === "touch" || window.__RED_MOUSE__?.isLeftBehind?.(event)) { on.here = false; return }
  const counts = follow(event), card = bookletCard(event.target)
  // `told`: what the browser said meanwhile, for settled().
  on.told = counts ? undefined : card
  if (card === on.card || !counts) return
  if (on.card) leaveCard()
  if (card) enterCard(card)
}
document.addEventListener("pointerover", arrive, capture)
document.addEventListener("pointermove", (event) => {
  arrive(event)
  if (on.here) warmCardBooks()
}, capture)
document.addEventListener("pointerleave", (event) => {
  if (!event.isTrusted) return
  const out = event.target === document || event.target === document.documentElement
  if (out) Object.assign(on, { here: false, told: undefined })
  if (!on.card || !(out || event.target === on.card)) return
  // (While the page settles this is only noted, as in arrive(): settled() judges.)
  if (!out && settles()) on.told = null
  else leaveCard()
}, capture)
// Nor does a hand that scrolls lie still: it has fetched what comes to lie under it.
// (With Ctrl it zooms, and Chrome tells the hand's place by the new numbers before it says that there are any: they are
// noticed first, or resized() would reckon the zoom into that place once more.)
addEventListener("wheel", (event) => {
  settles()
  Object.assign(on, { here: true, x: event.clientX, y: event.clientY, sure: true })
  if (!on.still || projectMoves()) return
  on.still = false
  // The cover under it may be the same as before, and nothing else would ask for it again.
  if (on.card) { on.since = performance.now(); consider() }
}, capture)
// A click opens the project. The booklet turns no further page: it stays as it
// lies, and is pushed out with its row (main.js, setProjectPreview). It does not
// open again until the pointer has been away.
document.addEventListener("click", (event) => {
  const card = bookletCard(event.target)
  if (!card || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return
  if (card === on.card) on.clicked = card
  clearTimeout(on.timer)
  books?.holdCard(card)
}, { capture: true })
// A scroll carries cards away from under a pointer that does not move; not
// every browser says so.
addEventListener("scroll", () => {
  on.scrolled = performance.now()
  // Asked only while a booklet is open; before that, consider() looks.
  if (on.scroll || !on.card || !books?.cardIsLive(on.card) || settles()) return
  on.scroll = requestAnimationFrame(() => {
    on.scroll = 0
    if (on.card && books.cardIsLive(on.card) && !settles() && cardUnderHand() !== on.card) leaveCard()
  })
}, { passive: true })
// So does a window that gets another size, and the page beside a pane begins somewhere else then: where the hand is on it
// is not known. But a zoom (Cmd +) leaves the hand where it is on the glass and only counts the page's pixels anew, those
// of the hand's place like those of both sides of the window. Then the window itself is as large as before, or there are
// other dots to a pixel. (Not so a pinch, for Safari a smaller window as well: there nothing has another place.)
const windowNow = () => ({ wide: innerWidth, high: innerHeight, frame: `${outerWidth} ${outerHeight}`, dots: devicePixelRatio, pinch: visualViewport?.scale ?? 1 })
let windowWas = windowNow()
function resized() {
  const was = windowWas, now = windowWas = windowNow(), zoom = now.wide / was.wide
  if (now.pinch === was.pinch && Math.abs(now.high - was.high * zoom) < 2 && (now.frame === was.frame || now.dots !== was.dots)) { on.x *= zoom; on.y *= zoom }
  else on.sure = false
  clearTimeout(on.sized)
  on.sized = setTimeout(settled, SETTLED_MS)
}
addEventListener("resize", resized)
// Whether it is settling. (Chrome sets the page out anew and looks under the mouse before it says that there is a new size.)
function settles() {
  if (innerWidth !== windowWas.wide || innerHeight !== windowWas.high) resized()
  return Boolean(on.sized)
}
// The page lies still again. The booklet has gone on so far, and goes on if its card is still under the hand; and one that
// was on its way home as the hand came back to it is called back.
function settled() {
  on.sized = 0
  // (There is another size again, and nobody has said so yet.)
  if (settles()) return
  const card = on.sure || on.told === undefined ? cardUnderHand() : on.told
  on.told = undefined
  if (!on.here) return
  if (card === on.card) { if (card) consider(); return }
  if (on.card) leaveCard()
  if (card) enterCard(card)
}
// The catalogue changes round the cards. One that is no card any more has lost
// its booklet by now; one that turns to dots because another project opens
// closes first (binary-pixel-handoff.js waits for it). And a picture may have
// just become free. After a project has opened or closed, or a category has
// changed, whatever has come to lie under a hand waits until that hand has moved.
new MutationObserver(() => {
  const moves = projectMoves(), changes = listMoves()
  if (changes && !on.changes) Object.assign(on, { still: true, fromX: on.x, fromY: on.y })
  on.changes = changes
  for (const card of books?.liveCards() || []) {
    if (cardIsGone(card)) books.dropCard(card)
    // Beside a card that has become a bar there is no place for it: it goes out
    // in the copied row too, on which it was still closing.
    else if (!card.getClientRects().length) books.passCard(card, copyOf(card))
    else if (cardIsDots(card)) sendHome(card, { quick: true })
    else if (card !== on.card && !moves) sendHome(card)
  }
  if (!moves) copiedRow = null
  if (on.card && !books?.cardIsLive(on.card)) consider()
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["data-filter-waits", "data-filter-phase", "data-project-preview-transition", "data-project-preview-scroll-motion", "data-active-color-restore-ready", "data-active-color-motion", "data-active-color-return", "data-binary-handoff"] })

const whenIdle = (run) => ("requestIdleCallback" in window ? requestIdleCallback(run, { timeout: 1500 }) : setTimeout(run, 200))
// Once a mouse has moved near a booklet, and again after an article: the engine,
// its programs, and the first pages of the booklets in sight, so that a card
// answers when it is asked. Looked for twice a second at most.
function warmCardBooks() {
  // (Whatever the machine says of itself: this is called by a mouse that moves, and a tablet may have one.)
  if (on.warm || on.asked || stillness.matches || navigator.connection?.saveData) return
  on.asked = true
  whenIdle(() => {
    setTimeout(() => { on.asked = false }, 500)
    if (on.warm || document.querySelector(".project-detail-drawer")) return
    const seen = [...document.querySelectorAll(".project-card[data-booklet]")].filter((card) => {
      const box = card.getBoundingClientRect()
      return box.bottom > -200 && box.top < innerHeight + 200 && box.width > 0
    })
    if (!seen.length) return
    on.warm = true
    loadCardBooks().then((module) => module.warmCards([...new Set(seen.map((card) => card.dataset.booklet))])).catch(() => { on.warm = false })
  })
}

// The catalogue is about to be arranged anew. A promise for when the booklets
// that are open have closed, or null if none is.
export function closeCardBooklets() {
  const open = books?.liveCards() || []
  if (!open.length) return null
  // A page that does not come down (a hidden tab draws nothing) is not waited for.
  const late = setTimeout(() => open.forEach((card) => books.dropCard(card)), 2000)
  return Promise.all(open.map((card) => books.closeCard(card, { quick: true, beforeSwap: () => backToDots(card) }))).then(() => clearTimeout(late))
}
// A dotted card that is in colour under its booklet: the way back through the
// snow would only begin when its category leaves, and that leaves from the dots.
// They are there again when the closed booklet fades.
function backToDots(card) {
  if (!card.classList.contains("is-filter-muted")) return false
  card.removeAttribute("data-active-color-restore-ready")
  card.classList.remove("is-muted-restore-intent", "is-muted-restore-return")
  return true
}

// The card becomes the project's bar now: its picture is its own again. Its row
// has been copied and goes out (main.js, `layer`); a page still in the air
// comes down over there. (The other card of the row: the observer above.)
export function passCardBooklet(card, layer) {
  copiedRow = layer || null
  books?.passCard(card, copyOf(card))
}
const copyOf = (card) => copiedRow?.querySelector(`[data-booklet="${card.dataset.booklet}"] > .card-book`) || null
// The cards are taken apart.
export function dropCardBooklets() { books?.dropAllCards() }

let workbench
let previousFocus
async function openWorkbench(publicationId = "pitchfork", config = null) {
  if (workbench) return
  const runtime = await loadRuntime()
  if (workbench) return
  if (!Object.hasOwn(runtime.printPublications, publicationId)) publicationId = "pitchfork"
  previousFocus = document.activeElement
  workbench = document.createElement("dialog")
  workbench.className = "pm-workbench"
  // Keep the catalog's outside-click and Escape handlers from acting on the
  // project behind a modal. The native dialog still handles Escape itself.
  workbench.addEventListener("click", (event) => event.stopPropagation())
  workbench.addEventListener("keydown", (event) => { if (event.key === "Escape") event.stopPropagation() })
  workbench.innerHTML = `<div class="pm-workbench-head"><span>Print mockup studio</span><button type="button" data-close aria-label="Close print mockup studio">Close ×</button></div><div class="pm-workbench-source"><label>Publication <select data-publication><option value="pitchfork">Pitchfork</option><option value="specimen">Untitled Sans</option></select></label><label class="pm-upload">Try your own pages <input type="file" accept="image/png,image/jpeg,image/webp" multiple aria-label="Choose page images in reading order" /></label><span>Images stay in your browser. File-name order.</span></div><div data-studio-preview></div>`
  document.body.append(workbench)
  const host = workbench.querySelector("[data-studio-preview]")
  workbench.querySelector("[data-publication]").value = publicationId
  let engine = runtime.mountPrintMockup(host, runtime.printPublications[publicationId], config ? { config, start: config.spread, sheet: config.sheet } : {})
  let objectUrls = []
  let uploadGeneration = 0
  const release = () => { objectUrls.forEach((url) => URL.revokeObjectURL(url)); objectUrls = [] }
  workbench.querySelector("[data-publication]").addEventListener("change", (event) => {
    uploadGeneration++
    engine.destroy()
    release()
    engine = runtime.mountPrintMockup(host, runtime.printPublications[event.target.value])
  })
  workbench.querySelector("input").addEventListener("change", async (event) => {
    const files = [...event.target.files].filter((file) => /^image\/(png|jpeg|webp)$/.test(file.type)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    if (!files.length) return
    const generation = ++uploadGeneration
    const urls = files.map((file) => URL.createObjectURL(file))
    const first = new Image()
    first.src = urls[0]
    try { await first.decode() } catch { urls.forEach((url) => URL.revokeObjectURL(url)); return }
    if (generation !== uploadGeneration || !workbench?.open) { urls.forEach((url) => URL.revokeObjectURL(url)); return }
    engine.destroy()
    release()
    objectUrls = urls
    engine = runtime.mountPrintMockup(host, {
      title: "Your print study", subtitle: `${files.length} pages · local preview`,
      aspect: first.naturalHeight / first.naturalWidth, stock: "uncoated",
      pages: files.map((file, i) => ({ src: urls[i], alt: file.name })),
    })
  })
  workbench.querySelector("[data-close]").addEventListener("click", () => workbench.close())
  workbench.addEventListener("close", () => {
    uploadGeneration++
    engine.destroy()
    release()
    workbench.remove()
    workbench = null
    previousFocus?.focus({ preventScroll: true })
  }, { once: true })
  workbench.showModal()
  workbench.querySelector("[data-close]").focus()
}

window.addEventListener("keydown", (event) => {
  if (!event.shiftKey || event.key.toLowerCase() !== "m" || event.metaKey || event.ctrlKey || event.altKey) return
  if (event.target.closest?.("input, textarea, select, [contenteditable=true]")) return
  event.preventDefault()
  openWorkbench().catch(() => {})
})
if (new URLSearchParams(location.search).get("printMockup") === "1") openWorkbench().catch(() => {})

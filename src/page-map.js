// The page map: a whole booklet at once, in reading order (Red, 28 December
// 2026: 「不要这些散落的 pages，放一个 page map visualizer」).
//
// The markup below is the map at rest, complete without a script: every sheet
// of the booklet in whole rows, the cover laid open first. The element that
// wraps it (<page-map>) wakes when an article puts it on the page and sleeps
// when the article goes, so nothing else has to know about it.
//
// There are three ways to try, asked for in the address (?map=room|plan|line);
// until Red has chosen, `room` is the one that is shown:
//   room  the pages themselves; one that is pressed comes out large, and the
//         others make room beside it or above it and step back into a drawing
//         of themselves. So the page that is read is the only real one in the
//         map;
//   plan  the same, but drawn from the start, with a page always open;
//   line  the booklet in one line, and under it the same line at reading size.
// And four ways to draw a page (?wire=…, see `drawings`). With ?try all of them
// can be changed under the map itself (page-map-try.js).
//
// The page the reader has turned the live booklet to is marked in the map, and
// in one row of drawings right under that booklet (<page-strip>, ?strip=off).
// While a page turns there, a small one goes over here, with the same bend and
// in the same frame (page-map-leaf.js). The two rules that mark a page stand
// only while it lies still.
//
// The numbers are the reader's, as the booklet prints them: the covers have
// names, page 1 is the first right-hand page inside (booklet-folios.js).
//
// What the maps found in use have in common, with their numbers:
// reference/page-map-visualizer.md. State and open questions:
// reference/projects/page-map-HANDOFF.md.
import { sayPages } from "./booklet-folios.js"
import { mapBook, MAP_WIDTHS } from "./page-map-data.js"
import { besidePage } from "./side-room.js"

/**
 * `plate`: a picture that belongs to the booklet and stands before it, as tall
 * as the map (OFF SCREEN: the poster it is cut from). `words`: the caption's
 * markup.
 */
export function pageMapMarkup({ book, plate, words = "" }, { asset, escapeHtml, imageSourceAttrs }) {
  const { ratio, sheets, title } = mapBook(book)
  const across = sheets.length / 2
  // How wide one page is drawn: two to a sheet, `across` sheets to a row, two
  // on a phone.
  const sizes = `(max-width: 700px) 23vw, ${(44 / across).toFixed(1)}vw`
  const picture = (page) => `<img class="page-map-page" src="${asset(page.small(MAP_WIDTHS[1]))}" srcset="${MAP_WIDTHS.map((width) => `${asset(page.small(width))} ${width}w`).join(", ")}" sizes="${sizes}" alt="${escapeHtml(page.alt)}" loading="lazy" decoding="async" draggable="false" />`
  // Not <li>: the site's cursor takes that for copy and cuts a hole for its label
  // into it (invert-cursor.js).
  const sheet = (pages, i) => `<div class="page-map-sheet" role="listitem"><button type="button" class="page-map-key" aria-expanded="false" aria-label="${sayPages(pages.map(({ folio }) => folio))}"${i ? ' tabindex="-1"' : ""}></button><div class="page-map-real">${pages.map(picture).join("")}</div></div>`
  return `<page-map class="page-map" data-book="${escapeHtml(book)}" style="--map-sheet:${ratio.toFixed(5)};--map-across:${across}${plate ? `;--map-plate:${plate.ratio}` : ""}">
    <figure>
      <div class="page-map-stage">${plate ? `<img class="page-map-plate" ${imageSourceAttrs(plate.image)} alt="${escapeHtml(plate.alt)}" loading="lazy" decoding="async" />` : ""}<div class="page-map-sheets" role="list" aria-label="Every page of ${escapeHtml(title)}">${sheets.map(sheet).join("")}</div></div>
      ${words}
    </figure>
  </page-map>`
}

/**
 * The same booklet as one row of drawings, to stand right under the live book.
 * It says again what the book and the map say, so it is left out of what is
 * read aloud.
 */
export function pageStripMarkup(book, { asset, escapeHtml }) {
  const { ratio, sheets } = mapBook(book)
  const picture = (page) => `<img class="page-map-page" src="${asset(page.small(MAP_WIDTHS[0]))}" alt="" loading="lazy" decoding="async" draggable="false" data-lightbox-disabled="true" />`
  return `<page-strip class="page-map" data-book="${escapeHtml(book)}" style="--map-sheet:${ratio.toFixed(5)};--map-across:${sheets.length}" aria-hidden="true"><div class="page-map-stage"><div class="page-map-sheets">${sheets.map((pages) => `<div class="page-map-sheet"><div class="page-map-real">${pages.map(picture).join("")}</div></div>`).join("")}</div></div></page-strip>`
}

/* ---------- Small tools ---------- */

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const mix = (a, b, k) => a + (b - a) * k
const mixBox = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: mix(a.w, b.w, k) })
// Soft at both ends, no overshoot: the curve of the project bars.
const soft = (k) => { const v = clamp(k); return v * v * (3 - 2 * v) }
// A stretch of the way, soft in itself.
const stretch = (k, from, to) => soft((k - from) / (to - from))
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true
const px = (value) => `${value.toFixed(2)}px`

/**
 * Numbers that go from one value to another on one clock. It counts painted
 * frames: a slow one counts for 50 ms at most, so a busy page delays a motion
 * and never makes it skip.
 */
function createClock(paint) {
  const LONGEST_STEP_MS = 50
  const running = new Map()
  let frame = 0
  let last = 0
  const step = (now) => {
    frame = 0
    const dt = last ? Math.min(LONGEST_STEP_MS, now - last) : 1000 / 60
    last = now
    const landed = []
    for (const [key, run] of running) {
      run.value = run.to > run.value ? Math.min(run.to, run.value + dt / run.ms) : Math.max(run.to, run.value - dt / run.ms)
      run.write(run.value)
      if (run.value === run.to) { running.delete(key); landed.push(run) }
    }
    paint()
    landed.forEach((run) => run.landed?.())
    if (running.size) frame ||= requestAnimationFrame(step)
    else last = 0
  }
  return {
    /** `key` names the number, so that a new order replaces the old one. */
    run(key, { from, to, ms, write, landed }) {
      if (still() || from === to) {
        running.delete(key)
        write(to)
        paint()
        landed?.()
        return
      }
      running.set(key, { value: from, to, ms, write, landed })
      frame ||= requestAnimationFrame(step)
    },
    stop(key) { running.delete(key) },
    has: (key) => running.has(key),
    stopAll() { running.clear(); if (frame) cancelAnimationFrame(frame); frame = last = 0 },
    /** Everything at its end, now. */
    finish() {
      const all = [...running.values()]
      this.stopAll()
      all.forEach((run) => run.write(run.to))
      if (all.length) paint()
      all.forEach((run) => run.landed?.())
    },
    get busy() { return running.size > 0 },
  }
}

// Between the map and what stands over or under it on the window.
const AIR = 16
/**
 * What the site's header and the project's bar leave of the window once both
 * are small, as they are wherever an article is read. Taken as numbers: a map
 * is laid out before the page is there.
 */
function freeWindow() {
  const top = window.innerWidth <= 700 ? 164 : 170
  return { top, height: Math.max(200, window.innerHeight - top - 2 * AIR) }
}

/* ---------- Parts of the map ---------- */

// What is read is a list of parts, each a share `from`..`to` of a sheet's width:
// a whole sheet, one page of it, or some of two sheets on the way between them.
const partOf = ({ sheet, side }) => (side === undefined ? { sheet, from: 0, to: 1 } : { sheet, from: side / 2, to: (side + 1) / 2 })
const same = (a, b) => a.sheet === b.sheet && a.from === b.from && a.to === b.to
const share = (part, start, end) => ({ sheet: part.sheet, from: mix(part.from, part.to, start), to: mix(part.from, part.to, end) })
const between = (a, b, k) => ({ sheet: a.sheet, from: mix(a.from, b.from, k), to: mix(a.to, b.to, k) })
const wide = (parts) => parts.filter(({ from, to }) => to - from > 0.001)
/**
 * What is read while a leaf goes over from one place in the book, `low`, to a
 * later one, `high`. Red: 「用这种横扫的方式填充page map对应的page」, as in the
 * film of OFF SCREEN being bound. The leaf sweeps the open sheet from right to
 * left, and back: `edge` is where its edge stands, 1 right and 0 left. What it
 * has passed belongs to the later one, the rest still to the earlier one, and
 * both are cut at the same place, as they are in the book.
 */
function swept(low, high, edge) {
  if (same(low, high)) return [low]
  // Two pages of one sheet, or a sheet and one of its pages: the part moves over.
  if (low.sheet === high.sheet) return [between(high, low, edge)]
  return wide([{ ...low, to: Math.min(low.to, edge) }, { ...high, from: Math.max(high.from, edge) }])
}

/* ---------- The live booklet ---------- */

/** A window that becomes narrow folds the book: its left page goes round the
    spine behind the right one (`folded`, 0 to 1). From where on the sheet is
    seen meanwhile: the page's edge, as from above, until it is upright. */
const seenFrom = (folded) => (1 - Math.max(0, Math.cos(Math.PI * folded))) / 2
/** Where a state of the live book (print-mockup.js) lies in the map. `apart`: it is taken
    apart into its sheets, or put together: which page stays, and how much of the one beside
    it is gone. No page is turned then, so none is here: the one beside it goes as it does there. */
function placeOfBook({ view, spread, page, fold, folded = fold ? 1 : 0, apart = null }, map) {
  const { sheets, leaves } = map, count = sheets.length
  if (apart) return between(placeOfBook({ view: "book", spread, folded }, map), placeOfBook({ view: "sheet", page: apart.page }, map), apart.gone)
  if (view === "sheet") {
    const number = clamp(page - 2 * leaves, 1, 2 * count)
    return partOf({ sheet: Math.floor(number / 2) % count, side: number % 2 })
  }
  const sheet = spread - leaves
  // Closed it shows one half of the cover. Folded, as on a phone, right pages.
  return sheet <= 0 ? partOf({ sheet: 0, side: 1 }) : sheet >= count ? partOf({ sheet: 0, side: 0 }) : { sheet, from: seenFrom(folded), to: 1 }
}

/** A leaf without a live one, `k` of the way over: as the book's buttons turn it. */
const ownLeaf = (on, k) => ({ direction: on ? 1 : -1, theta: Math.PI * soft(k) })
/** Where the edge of a leaf stands on the open sheet, 1 right and 0 left. */
const edgeOf = ({ edge, direction, theta }) => clamp((1 + (edge ?? direction * Math.cos(theta))) / 2)
const OWN_LEAF_MS = 420

/**
 * At the top of the article the same booklet lies as a live book. The map
 * listens to it and never moves it:
 *   lies   the last place it showed whole;
 *   leaf   while a leaf is in the air, { low, high, state, config }: between
 *          which two places, and what the book says of it. A leaf that lands is
 *          the same leaf, so the map's one goes with it in the same frame;
 *   still  nothing is on its way. A page that is only looked under is still.
 * `changed()`: any of these; `landed(part)`: it shows another place, and
 * nothing more of the one before.
 */
function listenToBook(host, { changed, landed }) {
  const stage = host.closest(".project-article")?.querySelector(`[data-print-mockup="${host.dataset.book}"]`)
  const book = { lies: null, leaf: null, still: true, stop() {} }
  if (!stage) return book
  const map = mapBook(host.dataset.book)
  // Before the live book is there its picture is, open at the same place.
  const state = () => stage.printMockup?.getState() ?? { view: "book", spread: Number(stage.dataset.printStart) || 0, fold: Boolean(stage.querySelector("[data-folded]")) }
  // Where along the book a part is. The back cover comes last.
  const along = ({ sheet, from }) => (sheet || from ? sheet + from : map.sheets.length)
  const clock = createClock(changed)
  let was = state()
  book.lies = placeOfBook(was, map)
  // Where it lies or is on its way to by itself; null while a live leaf has it.
  let goal = book.lies
  let quiet = 0
  let left = false
  const tell = (part) => { if (!same(book.lies, part)) { book.lies = part; landed(part) } }
  const rest = (part) => {
    goal = part
    book.leaf = null
    book.still = true
    tell(part)
    changed()
  }
  /* It has come to lie there. Without a leaf (another view, Home and End, a
     page whose picture was not there) the map turns one by itself. */
  const lie = (part) => {
    const { leaf } = book, mine = clock.has("leaf")
    if (leaf && !mine ? same(leaf.low, part) || same(leaf.high, part) : !leaf && same(book.lies, part)) { rest(part); return }
    const from = !leaf ? book.lies : mine ? goal : edgeOf(leaf.state) > 0.5 ? leaf.low : leaf.high, on = along(part) > along(from)
    goal = part
    book.still = false
    const [low, high] = on ? [from, part] : [part, from]
    clock.run("leaf", { from: 0, to: 1, ms: OWN_LEAF_MS, write: (k) => { book.leaf = { low, high, state: ownLeaf(on, k) } }, landed: () => rest(part) })
  }
  const look = () => {
    clearTimeout(quiet)
    const now = state(), here = placeOfBook(now, map), moved = now.view !== was.view || now.spread !== was.spread
    was = now
    if (!now.direction) {
      left = false
      if (!goal || (moved && !same(goal, here))) lie(here)
      else if (!same(goal, here)) {
        // The same place, more of it or less: the book folds or opens. No page
        // is turned there, the left one just goes or comes, and so it does here.
        clock.stop("leaf")
        Object.assign(book, { lies: here, leaf: null, still: true })
        goal = here
        changed()
      }
      return
    }
    // The map's own leaf may finish while the book's next one is only lifted.
    if (left || (clock.has("leaf") && now.progress < 0.1)) return
    clock.stop("leaf")
    goal = null
    const next = placeOfBook({ ...now, spread: now.spread + now.direction }, map), [low, high] = now.direction > 0 ? [here, next] : [next, here]
    // A wrapper opens over a cover that stays the cover.
    book.leaf = same(low, high) ? null : { low, high, state: now, config: stage.printMockup.getConfig() }
    // Red: 「完全翻到这一页之后再出现」,「只要用户正在翻页，之前已经显示的就应该消失」.
    // A leaf let go lies flat well before the book calls it down; folded, as on
    // a phone, it still has to go round behind the page.
    book.still = !now.turning || (now.mode === "free" && !now.fold && (now.progress > 0.99 || now.progress < 0.01))
    changed()
    const seen = swept(low, high, edgeOf(now))
    if (seen.length === 1) tell(seen[0])
    // Out of the window the book stands still with its leaf in the air. The map
    // does not wait for it there.
    quiet = setTimeout(() => {
      const { top, bottom } = stage.getBoundingClientRect()
      if (bottom > 0 && top < window.innerHeight) return
      left = true
      rest(edgeOf(now) > 0.5 ? low : high)
    }, 500)
  }
  const watch = new MutationObserver(look)
  watch.observe(stage, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-page", "data-view", "data-frames"] })
  book.stop = () => { watch.disconnect(); clearTimeout(quiet); clock.stopAll() }
  return book
}

/* ---------- Large pictures ---------- */

const base = () => document.body.dataset.base || "/"
// What is asked for in the address the visit began with (?map=line): a
// project's own address is traded for the home page's before its article opens.
const asked = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search)
const loaded = new Map()
/** A picture, asked for once and ready to be drawn. */
function fetchPicture(path) {
  if (!loaded.has(path)) {
    const picture = new Image()
    picture.src = base() + path
    loaded.set(path, picture.decode().then(() => picture, (error) => { loaded.delete(path); throw error }))
  }
  return loaded.get(path)
}

/**
 * The small pictures of a map, a good window ahead of the reader. They have to
 * be asked for: a page under its drawing is cut away whole, and a browser never
 * fetches a lazy picture that cannot be seen.
 */
function fetchAhead(host) {
  const fetchAll = () => host.querySelectorAll(".page-map-page").forEach((picture) => { picture.loading = "eager" })
  if (typeof IntersectionObserver !== "function") { fetchAll(); return null }
  const ahead = new IntersectionObserver((entries) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return
    ahead.disconnect()
    fetchAll()
  }, { rootMargin: "120% 0px" })
  ahead.observe(host)
  return ahead
}

/**
 * The pictures of one sheet, or of one page of it (`side` 0 or 1), laid out in
 * shares of the width they are shown at. Two halves of one spread file are one
 * picture.
 */
function largeParts(pages, side, width) {
  const shown = side === undefined ? pages : [pages[side]]
  const wide = (width / shown.length) * (window.devicePixelRatio || 1)
  const file = (page) => (page.hd && wide > 1240 ? page.hd : page.src)
  if (shown.length === 2 && shown[0].src === shown[1].src) return [{ path: file(shown[0]), left: 0, width: 1 }]
  return shown.map((page, i) => {
    const [from, share] = page.crop || [0, 1]
    return { path: file(page), left: (i - from / share) / shown.length, width: 1 / share / shown.length }
  })
}

/** A sheet large: it stands on its small pictures until the large ones are there. */
function largeSheet(item, pages, side, width) {
  const element = document.createElement("div")
  element.className = "page-map-large"
  element.setAttribute("aria-hidden", "true")
  const lay = (picture, left, share, last) => {
    // A press on it is the map's business, and no word at the cursor.
    Object.assign(picture, { alt: "", draggable: false, decoding: "sync" })
    picture.dataset.lightboxDisabled = "true"
    // The left page runs a hair under the right one, so no seam shows.
    picture.style.left = `${left * 100}%`
    picture.style.width = `calc(${share * 100}% + ${last ? 0 : 0.6}px)`
    element.append(picture)
  }
  const small = [...item.querySelectorAll(".page-map-page")]
  const shown = side === undefined ? small : [small[side]]
  shown.forEach((picture, i) => {
    const copy = new Image()
    copy.src = picture.currentSrc || picture.src
    lay(copy, i / shown.length, 1 / shown.length, i + 1 === shown.length)
  })
  const parts = largeParts(pages, side, width)
  Promise.all(parts.map((part) => fetchPicture(part.path))).then((pictures) => {
    pictures.forEach((picture, i) => lay(picture.cloneNode(), parts[i].left, parts[i].width, i + 1 === parts.length))
  }, () => {})
  return element
}

/* ---------- The film ---------- */

/**
 * The booklet as one strip at reading size, from edge to edge of the window,
 * moved by the browser's own sideways scroll: a finger, a trackpad, keys. Its
 * units are sheets, or single pages on a phone. `moved()` is called as it
 * moves, `settled(unit)` when it has come to rest. `lead`: a picture that stands
 * before the first one, and its proportions.
 */
function createFilm({ stage, sheets, items, one, clock, moved, settled, lead }) {
  const film = document.createElement("div")
  film.className = "page-map-film"
  film.tabIndex = -1
  if (lead) film.append(lead.element)
  const units = one ? sheets.flatMap((_, sheet) => [{ sheet, side: 0 }, { sheet, side: 1 }]) : sheets.map((_, sheet) => ({ sheet }))
  const elements = units.map(() => {
    const unit = document.createElement("div")
    unit.className = "page-map-unit"
    film.append(unit)
    return unit
  })
  let size = { w: 0, h: 0, gap: 0 }
  let start = 0
  let quiet = 0
  const step = () => size.w + size.gap
  const placeOf = (unit) => start + unit * step()
  const at = () => (size.w ? clamp((film.scrollLeft - start) / step(), 0, units.length - 1) : 0)
  const fill = (index) => {
    const unit = elements[index]
    if (!unit || unit.firstChild) return
    const { sheet, side } = units[index]
    unit.append(largeSheet(items[sheet], sheets[sheet], side, size.w))
  }
  const near = () => { const middle = Math.round(at()); for (const index of [middle, middle + 1, middle - 1, middle + 2, middle - 2]) fill(index) }
  const free = () => film.classList.remove("is-carried")
  film.addEventListener("scroll", () => {
    near()
    moved()
    clearTimeout(quiet)
    quiet = setTimeout(() => { if (!clock.has(film)) settled?.(Math.round(at())) }, 140)
  }, { passive: true })
  return {
    element: film,
    units,
    at,
    /** Where the strip's first sheet begins, from the strip's own start. */
    get start() { return start },
    layout({ w, h, y, gap, pad }) {
      size = { w, h, gap }
      if (lead) lead.element.style.width = px(h * lead.ratio)
      start = lead ? h * lead.ratio + gap : 0
      // From edge to edge, and on where the page is seen past its right one (side-room.js). A
      // sheet comes to rest in the middle of the page, as everywhere.
      const across = stage.clientWidth + 2 * pad, more = besidePage()
      Object.assign(film.style, { top: px(y), left: px(-pad), width: px(across + more), height: px(h) })
      film.style.setProperty("--film-gap", px(gap))
      film.style.setProperty("--film-side", px((across - w) / 2))
      film.style.setProperty("--film-more", px(more))
      elements.forEach((unit) => { unit.style.width = px(w); unit.replaceChildren() })
    },
    /** Be at a unit, now. */
    jump(index) {
      clock.stop(film)
      film.classList.add("is-carried")
      film.scrollLeft = placeOf(index)
      free()
      near()
    },
    /** Follow a hand to a place between units. */
    carry(place) {
      clock.stop(film)
      film.classList.add("is-carried")
      film.scrollLeft = placeOf(clamp(place, 0, units.length - 1))
    },
    glide(index, ms, then) {
      const from = at(), to = clamp(index, 0, units.length - 1)
      if (Math.abs(from - to) < 0.002) { free(); then?.(); return }
      film.classList.add("is-carried")
      clock.run(film, {
        from: 0, to: 1, ms,
        write: (value) => { film.scrollLeft = placeOf(mix(from, to, soft(value))) },
        landed: () => { free(); settled?.(to); then?.() },
      })
    },
    fill,
    /** Hand a large sheet over, or take it back, as it is. */
    put(index, element) { element.removeAttribute("style"); elements[index].replaceChildren(element) },
    give(index) { fill(index); return elements[index].firstChild },
    remove() { clearTimeout(quiet); clock.stop(film); film.remove() },
  }
}

/* ---------- Where you are ---------- */

/**
 * What is read lies between two rules, as an open project does; without a `top`
 * it has the lower one alone. `place(sheet)`: its box in the map.
 */
function createRules(stage, place) {
  const rules = []
  return {
    draw(parts) {
      const lines = parts.flatMap(({ sheet, from, to }) => {
        const { x, w, top, foot, off } = place(sheet)
        return [top === undefined ? null : top - off, foot + off].filter((y) => y !== null).map((y) => ({ x, w, y, from, to }))
      })
      while (rules.length < lines.length) {
        const rule = document.createElement("i")
        rule.className = "page-map-here"
        rule.setAttribute("aria-hidden", "true")
        rules.push(rule)
      }
      rules.forEach((rule, i) => {
        const line = lines[i]
        if (!line || line.to - line.from < 0.001) { rule.remove(); return }
        // Placed, not transformed: so it is drawn on whole pixels.
        rule.style.left = px(line.x + line.w * line.from)
        rule.style.width = px(line.w * (line.to - line.from))
        rule.style.top = px(line.y)
        if (!rule.isConnected) stage.prepend(rule)
      })
    },
    remove() { rules.forEach((rule) => rule.remove()) },
  }
}

const RULES_GO_MS = 130
const RULES_COME_MS = 280
/**
 * The two rules stand only round a page that lies still. As soon as a leaf is
 * turned they run in to its middle and are gone; once the new page lies there
 * they are drawn out of its middle again. `round(part)`: what lies still, or
 * null. More or less of the same page (the book folds) takes them along.
 */
function createStand(stage, place) {
  const rules = createRules(stage, place)
  let at, to = null, out = 0
  const paint = () => { const k = soft(out); rules.draw(at && k > 0.001 ? [share(at, (1 - k) / 2, (1 + k) / 2)] : []) }
  const clock = createClock(paint)
  const go = () => {
    const away = Boolean(at) && out > 0 && !(to && same(at, to))
    if (!away) at = to
    // (Called off before they had begun to come: then nothing is there.)
    if (!away && !to) { clock.stop("out"); out = 0 }
    if (away || to) clock.run("out", { from: out, to: away ? 0 : 1, ms: away ? RULES_GO_MS : RULES_COME_MS, write: (value) => { out = value }, landed: () => { if (away) go() } })
  }
  return {
    round(part) {
      // At first they are simply there.
      if (at === undefined) { at = to = part; out = part ? 1 : 0 }
      if (part && to && part.sheet === to.sheet && part.to === to.to) {
        if (at === to) at = part
        to = part
        paint()
        return
      }
      if (part === to) { paint(); return }
      to = part
      go()
    },
    remove() { clock.stopAll(); rules.remove() },
  }
}

// Such a page goes under its drawing from the left and is gone at the right.
const NOT_READ = { from: 1, to: 1 }
const ARRIVE_MS = 460
const ARRIVE_STEP_MS = 70

/**
 * The flatplan. Every page has its drawing, and three things decide which of
 * the two is seen, always along one hard edge:
 * - it arrives: the map is a plan until a page's picture is loaded and the
 *   reader is there, then the page comes over its drawing, sheet by sheet in
 *   reading order, once (`arrives`);
 * - it is not the one that is read: while a sheet is open, all others step back
 *   into their drawing, the way the cards of the catalogue turn to dots when
 *   one of them is opened. `draw(read, muted)`: what is read, and how far the
 *   drawings have come out, 0 to 1;
 * - a pointer is on it: that uncovers the page for as long as it stays.
 */
function createPlan(host, items, sheets, clock, { arrives }) {
  const reals = items.map((item) => item.querySelector(".page-map-real"))
  const parts = items.map(() => ({ ...NOT_READ, hover: 0, there: arrives ? 0 : 1 }))
  const { wire } = choice
  let muted = 0
  let drawn = false
  const show = (i) => {
    const { from, to, hover, there } = parts[i]
    let left = mix(0, from, muted), right = mix(1, to, muted)
    if (muted === 1 && hover > to - from) [left, right] = [0, hover]
    right = Math.min(right, soft(there))
    // Only where it is cut: at the sheet's own edge the drawing's would shine
    // through. A page that is away is cut to nothing, and beside its sheet: cut
    // to nothing at its edge, a hair of it could still be seen.
    const cut = (share) => `${share > 0.001 ? (share * 100).toFixed(3) : -1}%`
    reals[i].style.clipPath = !drawn || (left < 0.001 && right > 0.999) ? "" : right - left < 0.001 ? "inset(-1% 103% -1% -3%)" : `inset(-1% ${cut(1 - right)} -1% ${cut(left)})`
    items[i].classList.toggle("is-there", there === 1)
  }

  // Loaded, and on the screen.
  const waiting = new Map(items.map((item, i) => [item, { i, near: false, ready: false }]))
  let next = 0
  const look = () => {
    if (!drawn) return
    let turn = 0
    for (const [item, { i, near, ready }] of waiting) {
      if (!near || !ready) continue
      waiting.delete(item)
      sight?.unobserve(item)
      // One after the other, also after those that are on their way.
      const wait = Math.max(turn++ * ARRIVE_STEP_MS, next - performance.now())
      next = performance.now() + wait + ARRIVE_STEP_MS
      clock.run(`there ${i}`, { from: -wait / ARRIVE_MS, to: 1, ms: ARRIVE_MS, write: (value) => { parts[i].there = Math.max(0, value); show(i) } })
    }
  }
  const sight = arrives && typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (waiting.has(target)) waiting.get(target).near = isIntersecting
    look()
  }, { threshold: 0.3 }) : null
  if (sight) for (const [item, one] of waiting) {
    sight.observe(item)
    Promise.all([...item.querySelectorAll(".page-map-page")].map((picture) => (picture.complete ? null : new Promise((done) => { picture.addEventListener("load", done, { once: true }); picture.addEventListener("error", done, { once: true }) }))))
      .then(() => { one.ready = true; look() })
  }
  /** All of them, now: somebody has begun to read. */
  const arrive = () => {
    sight?.disconnect()
    waiting.clear()
    parts.forEach((part, i) => { if (part.there < 1) clock.run(`there ${i}`, { from: Math.max(0, part.there), to: 1, ms: 200, write: (value) => { part.there = value; show(i) } }) })
  }

  // `fit()` keeps the drawings clear at the size they are read at: the hatching
  // (in thousandths of a page's width, like everything in them) a hairline, and
  // of lines that would run together only every other or every fourth.
  let hatching = null
  if (wire === "black") {
    host.insertAdjacentHTML("beforeend", '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><pattern id="page-map-hatch" patternUnits="userSpaceOnUse" width="4" height="4"><path d="M0 0h1v4h-1z" fill="rgb(0 17 34)"/></pattern></svg>')
    hatching = host.lastElementChild
  }
  drawings[wire](host.dataset.book, sheets).then((markup) => {
    items.forEach((_, i) => reals[i].insertAdjacentHTML("beforebegin", markup[i]))
    drawn = true
    parts.forEach((_, i) => show(i))
    look()
  }, () => {})
  // A leaf that goes over is drawn as one, once the paper is there to draw with.
  const stage = host.querySelector(".page-map-stage")
  const faces = new Map()
  let paper = null
  let leaves = null
  let home = null
  import("./page-map-leaf.js").then((file) => { paper = file; leaves = file.createLeaves(stage) }, () => {})
  /* The page `side` of sheet `i` as a picture: the real one or its drawing. */
  const faceOf = (i, side, real, size) => {
    const key = [i, side, real, size.width, size.height].join()
    if (!faces.get(key)) faces.set(key, paper.pageFace(items[i].querySelectorAll(real ? ".page-map-page" : ".page-map-half")[side], size))
    return faces.get(key)
  }
  const flat = (read, share) => {
    const all = muted !== share
    muted = share
    parts.forEach((part, i) => {
      const now = read.find(({ sheet }) => sheet === i) || NOT_READ
      if (!all && part.from === now.from && part.to === now.to) return
      part.from = now.from
      part.to = now.to
      show(i)
    })
  }
  return {
    arrive,
    /**
     * A leaf goes over from `low` to `high`. Each of the two sheets has one: on
     * the first the page goes with it and leaves a drawing, on the second it
     * lifts the drawing off the page. `place(sheet)`: its box. False as long as
     * something is missing to draw it with.
     */
    turn({ low, high, state, config }, place) {
      if (!leaves || !drawn) return false
      const ground = (faces.ground ||= paper.groundUnder(stage))
      // Read once, before the leaf is there.
      if (!this.shape) { const { left, top } = stage.getBoundingClientRect(); home = { x: left + window.scrollX, y: top + window.scrollY } }
      const covers = (part, side) => part && part.from <= side / 2 && part.to >= (side + 1) / 2
      const lying = [], going = []
      for (const sheet of new Set([low.sheet, high.sheet])) {
        const before = sheet === low.sheet && low, after = sheet === high.sheet && high, { x, w, top, foot } = place(sheet)
        const at = paper.onPixels(home, { x, y: top, w, h: foot - top }), size = (side) => ({ width: side ? at.right - at.fold : at.fold - at.left, height: at.foot - at.top, ground, ratio: at.ratio, side })
        // Under the leaf: left what is still there, right what has come, and
        // between them the fold, on a whole pixel.
        const fold = (at.fold / at.ratio - home.x - x) / w
        lying.push({ sheet, from: covers(before, 0) ? 0 : fold, to: covers(after, 1) ? 1 : fold })
        going.push({ at, right: faceOf(sheet, 1, covers(before, 1), size(1)), left: faceOf(sheet, 0, covers(after, 0), size(0)) })
      }
      if (going.some(({ right, left }) => !right || !left)) return false
      flat(lying, 1)
      this.shape = paper.leafShape(host.dataset.book, state, { config, cover: !low.sheet || !high.sheet })
      leaves.draw(going, this.shape, home)
      return true
    },
    fit(pageWidth) {
      faces.clear()
      faces.ground = null
      hatching?.firstElementChild.setAttribute("patternTransform", `rotate(45) scale(${(1000 / pageWidth).toFixed(3)})`)
      if (wire !== "lines") import("./page-map-wires.js").then(({ linePitch }) => { const step = (linePitch[host.dataset.book] * pageWidth) / 1000; host.dataset.mapLines = step >= 2 ? "all" : step >= 1 ? "half" : "quarter" })
    },
    draw(read, share) {
      leaves?.clear()
      this.shape = null
      flat(read, share)
    },
    hover(i, on) {
      clock.run(`hover ${i}`, { from: parts[i].hover, to: on ? 1 : 0, ms: 280, write: (value) => { parts[i].hover = value; show(i) } })
    },
    /** How much of a sheet is uncovered. */
    seen: (i) => (!drawn ? 1 : muted < 1 ? soft(parts[i].there) : Math.max(parts[i].to - parts[i].from, parts[i].hover)),
    rest() { leaves?.clear(); muted = 0; parts.forEach((part, i) => { Object.assign(part, NOT_READ); show(i) }) },
    remove() {
      sight?.disconnect()
      waiting.clear()
      leaves?.clear()
      leaves = null
      hatching?.remove()
      items.forEach((item, i) => { item.querySelector(".page-map-wire")?.remove(); item.classList.remove("is-there"); reals[i].style.clipPath = "" })
      delete host.dataset.mapLines
    },
  }
}

/* ---------- How a page is drawn ---------- */

// Four ways to try (?wire=lines|black|cut|dots). In all of them the edge of a
// sheet is a hairline, and so is a line of text; a line of display type is a
// bar. They differ in what else is there:
//   lines  nothing: the edges, the fold and the page's number, straight on the
//          ground, as if the sheet had been taken away;
//   black  a picture is a black field, or a hatched one if it is light;
//   cut    a picture is cut down to its black and its white shapes;
//   dots   a picture is set in dots, as the cards of the catalogue are.
const half = (dark, inside) => `<div class="page-map-half${dark ? " is-dark" : ""}">${inside}</div>`
const sheetOf = (name, halves) => `<div class="page-map-wire is-${name}" aria-hidden="true">${halves.join("")}</div>`
const drawnLayout = async (book, sheets, name, image) => {
  const { pageWires } = await import("./page-map-wires.js")
  const path = (kind, d) => (d ? `<path class="page-map-${kind}"${kind === "x" ? ' fill="url(#page-map-hatch)"' : ""} d="${d}"/>` : "")
  return sheets.map((pages) => sheetOf(name, pages.map(({ number }) => {
    const { h, g, p = [], t, l } = pageWires[book][number - 1]
    // Type that lies on a picture is in the picture already, where that is one.
    const type = ["on-white", "on-black", "on-white", "on-black"].slice(0, image ? 2 : 4).map((ground, i) => path(`bar ${ground}`, t[i]) + l[i].map((lines, part) => path(`text ${ground} is-part-${part}`, lines)).join("")).join("")
    return half(g === 1, `${image ? image(number) : ""}<svg viewBox="0 0 1000 ${h}" preserveAspectRatio="none">${image ? "" : p.map(([kind, d]) => path(kind, d)).join("")}${type}</svg>`)
  })))
}
const inkImage = (book, kind) => (number) => `<img src="${base()}assets/booklets/map/${book}-${String(number).padStart(2, "0")}-${kind}.png" alt="" decoding="async" draggable="false" data-lightbox-disabled="true" />`
const drawings = {
  lines: async (book, sheets) => sheets.map((pages) => sheetOf("lines", pages.map(({ folio }) => half(false, `<span>${folio}</span>`)))),
  black: (book, sheets) => drawnLayout(book, sheets, "black"),
  cut: (book, sheets) => drawnLayout(book, sheets, "cut", inkImage(book, "cut")),
  dots: (book, sheets) => drawnLayout(book, sheets, "dots", inkImage(book, "dots")),
}

/* ---------- The map that makes room ---------- */

// A spread that is pressed comes out of the map to the size it is read at. The
// others make room and stay: at the side, two to a row, on a wide window; as
// they are, or smaller, above it on a tall one. So the whole booklet is seen in
// both states, in one order, and both are whole blocks without a loose edge.
const OUT_MS = 640
const BACK_MS = 520
const NEXT_MS = 460

/** `drawn`: a flatplan from the start, which always has a page open beside it. */
function mountRoom(host, book, { drawn = false } = {}) {
  const stage = host.querySelector(".page-map-stage")
  const list = stage.querySelector(".page-map-sheets")
  const plate = stage.querySelector(".page-map-plate")
  const items = [...list.children]
  const { ratio, sheets } = mapBook(host.dataset.book)
  const count = items.length

  let plan = null
  // How far the map has made room, 0 to 1, evenly in time.
  let room = 0
  // The spreads that are out, the newest last. `grown` is how far each is on
  // its way from its place in the map.
  let out = []
  // The sheet that is being read, or -1.
  let current = -1
  // Where the large ones stand under the map: the booklet as one strip.
  let film = null
  let scroll = null

  /* Where everything is, at rest and with a spread out. */
  function measure() {
    const style = getComputedStyle(list)
    const pad = (host.clientWidth - stage.clientWidth) / 2
    const gap = Number.parseFloat(style.columnGap) || 0
    const across = style.gridTemplateColumns.split(" ").length
    const block = (columns, sheetWidth, x = 0, y = 0, space = gap) => {
      const down = space / ratio, tall = sheetWidth / ratio
      return {
        columns,
        y,
        down,
        at: (i) => ({ x: x + (i % columns) * (sheetWidth + space), y: y + Math.floor(i / columns) * (tall + down), w: sheetWidth }),
        height: Math.ceil(count / columns) * (tall + down) - down,
      }
    }
    // The map's own place at rest: beside its plate, or under it. A map that is
    // always open leaves the plate where it is.
    const left = list.offsetLeft, top = list.offsetTop
    const stays = drawn && left > 0 ? left : 0
    const width = stage.clientWidth - stays
    const rest = block(across, (list.offsetWidth - (across - 1) * gap) / across, left, top)
    const free = Math.max(340, freeWindow().height)

    // Beside: two to a row, and the large one as tall as all their rows.
    const rows = Math.ceil(count / 2)
    const unit = (width - (rows + 1) * gap) / (rows + 2)
    const besideWidth = Math.min(rows * unit + (rows - 1) * gap, free * ratio)
    // Below: one page on a phone, else the spread.
    const one = width < 520
    const half = count / 2
    const small = one ? block(half, (width - (half - 1) * gap * 0.6) / half, stays, top, gap * 0.6) : rest
    const under = top + small.height + (one ? gap : gap / ratio)
    const shape = one ? ratio / 2 : ratio
    const over = free - small.height - gap
    const belowWidth = one ? width : Math.min(width, Math.max(0.6 * width, over * ratio))

    const beside = !one && besideWidth > Math.min(belowWidth, over * ratio)
    const map = beside ? block(2, (besideWidth - (rows - 1) * gap) / rows, stays) : small
    const large = beside
      ? { x: stays + width - besideWidth, y: 0, w: besideWidth, h: besideWidth / ratio }
      : { x: stays + (width - belowWidth) / 2, y: under, w: belowWidth, h: belowWidth / shape }
    plan = {
      width, pad, gap, rest, map, large, beside, one,
      rested: Math.max(rest.y + rest.height, plate ? plate.offsetTop + plate.offsetHeight : 0),
      height: Math.max(map.y + map.height, large.y + large.h, stays ? plate.offsetHeight : 0),
      // A plate at the side leaves by the window's edge before the map takes
      // its place.
      plate: plate && beside && !stays ? -(pad + plate.offsetWidth + 4) : 0,
    }
    plans.fit(map.at(0).w / 2)
  }

  // A sheet's place while the map makes room. Rows that get shorter: each sheet
  // first goes to its new row, then along it. Rows that get longer: the same
  // backwards. So no two cross. With an odd number to a long row, its last
  // sheet would have to change places with the first of the next row: it goes
  // round, out by the one edge of the window and in by the other, and pushes
  // that one along.
  function goesRound(i) {
    const long = Math.max(plan.rest.columns, plan.map.columns)
    return plan.rest.columns !== plan.map.columns && long % 2 === 1 && i === long - 1
  }
  function placeAt(i, k) {
    const { rest, map, width, pad } = plan
    const a = rest.at(i), b = map.at(i)
    if (rest.columns === map.columns) return mixBox(a, b, soft(k))
    const shorter = map.columns < rest.columns
    if (goesRound(i)) {
      const right = width + pad + 4, left = (box) => -pad - box.w - 4
      return k < 0.5
        ? { ...a, x: mix(a.x, shorter ? right : left(a), stretch(k, 0, 0.5)) }
        : { ...b, x: mix(shorter ? left(b) : right, b.x, stretch(k, 0.5, 1)) }
    }
    const early = stretch(k, 0, 0.62), late = stretch(k, 0.34, 1)
    return { x: mix(a.x, b.x, shorter ? late : early), y: mix(a.y, b.y, shorter ? early : late), w: mix(a.w, b.w, early) }
  }
  // Where a large one comes from and goes back to. It never goes round itself.
  const homeOf = ({ sheet, side }, k) => {
    const box = goesRound(sheet) ? mixBox(plan.rest.at(sheet), plan.map.at(sheet), soft(k)) : placeAt(sheet, k)
    return side === undefined ? box : { x: box.x + (side * box.w) / 2, y: box.y, w: box.w / 2 }
  }

  function paint() {
    if (room === 0 && !out.length) {
      stage.style.removeProperty("height")
      for (const element of [...items, plate]) element && ["transform", "--map-k"].forEach((name) => element.style.removeProperty(name))
      if (host.dataset.mapState) plans.rest()
      delete host.dataset.mapState
      if (plan) rules.round(lying())
      return
    }
    host.dataset.mapState = clock.has("room") || out.some((one) => clock.has(one)) ? "moving" : "open"
    const shorter = plan.map.columns < plan.rest.columns
    const edge = shorter ? stretch(room, 0, 0.62) : soft(room)
    stage.style.height = px(mix(plan.rested, plan.height, edge))
    items.forEach((item, i) => {
      const from = plan.rest.at(i), to = placeAt(i, room)
      item.style.transform = `translate(${(to.x - from.x).toFixed(3)}px, ${(to.y - from.y).toFixed(3)}px) scale(${(to.w / from.w).toFixed(5)})`
      item.style.setProperty("--map-k", (to.w / from.w).toFixed(4))
    })
    if (plate) plate.style.transform = `translateX(${(plan.plate * stretch(room, 0, 0.5)).toFixed(3)}px)`
    for (const one of out) {
      const box = mixBox(homeOf(one, room), plan.large, soft(one.grown))
      const k = box.w / plan.large.w
      one.element.style.transform = `translate(${box.x.toFixed(3)}px, ${box.y.toFixed(3)}px) scale(${k.toFixed(5)})`
      one.element.style.setProperty("--map-k", k.toFixed(4))
      // Out of a drawing, the real page comes over it from its side first.
      const bare = one.bare < 1 ? mix(one.bare, 1, stretch(one.grown, 0, 0.4)) : 1
      one.element.style.clipPath = bare < 1 ? `inset(0 ${((1 - bare) * 100).toFixed(2)}% 0 0)` : ""
    }
    paintRead(stretch(room, 0.08, 0.6))
    if (scroll) {
      const next = scroll.by * soft(room), before = window.scrollY
      // A reader who scrolls meanwhile has the page: the motion only adds to it.
      if (Math.abs(next - scroll.done) > 0.01) window.scrollTo({ top: before + next - scroll.done, behavior: "instant" })
      scroll.done = next
      scroll.at = window.scrollY
    }
  }
  const clock = createClock(paint)

  const placeOf = (sheet) => { const { x, y, w } = placeAt(sheet, room); return { x, w, top: y, foot: y + w / ratio, off: Math.min(5, plan.map.down / 2) } }
  function paintRead(muted) {
    const { parts, leaf } = read()
    if (!(leaf && muted === 1 && plans.turn(leaf, placeOf))) plans.draw(parts, muted)
    rules.round(lying())
  }
  // What lies still, and so between the rules: what is read here or, with
  // nothing open, what the live book shows.
  function lying() {
    if (current < 0) return room === 0 && !out.length && book.still ? book.lies : null
    if (film && !out.length) { const at = film.at(), unit = Math.round(at); return Math.abs(at - unit) < 0.01 ? partOf(film.units[unit]) : null }
    return clock.has("room") || out.length !== 1 || out[0].grown < 1 ? null : partOf(out[0])
  }

  // The large ones that are read: those that stay or, as it closes, that go.
  const shown = () => (current < 0 ? out : out.filter((one) => !one.leaving))
  // What is being read here, as parts of the map; `leaf`: from one page to
  // another a leaf goes over, as in the live book.
  function read() {
    if (film && !out.length) {
      // The strip slides through the window: of the left one its right share is
      // seen, of the right one its left.
      const at = film.at(), k = at - Math.floor(at), a = partOf(film.units[Math.floor(at)]), b = partOf(film.units[Math.ceil(at)])
      return { parts: a.sheet === b.sheet ? [between(a, b, k)] : wide([share(a, k, 1), share(b, 0, k)]) }
    }
    const newest = shown().at(-1)
    if (!newest) return { parts: [] }
    const before = film ? film.units[Math.round(film.at())] : shown().at(-2)
    if (!before || current < 0 || unitOf(before) === unitOf(newest)) return { parts: [partOf(newest)] }
    const on = unitOf(newest) > unitOf(before), [low, high] = (on ? [before, newest] : [newest, before]).map(partOf)
    const leaf = { low, high, state: ownLeaf(on, Math.min(newest.grown, room)) }
    return { parts: swept(low, high, edgeOf(leaf.state)), leaf }
  }
  const plans = createPlan(host, items, sheets, clock, { arrives: !drawn })
  const rules = createStand(stage, placeOf)

  // How far the page has to move so that the opened block is on screen.
  function roomToScroll() {
    const above = freeWindow().top + AIR, free = window.innerHeight - above - AIR
    // With a plate over it, the map and the large one are what counts.
    const from = plan.beside ? 0 : plan.map.y
    const at = stage.getBoundingClientRect().top + from, tall = plan.height - from
    return at - (tall >= free ? above : clamp(at, above, window.innerHeight - AIR - tall))
  }

  function lay(one) {
    one.element.style.width = px(plan.large.w)
    one.element.style.height = px(plan.large.h)
    stage.append(one.element)
  }
  function take(sheet, side) {
    const one = { sheet, side: plan.one ? side : undefined, grown: 0, bare: plans.seen(sheet) }
    one.element = largeSheet(items[sheet], sheets[sheet], one.side, plan.large.w)
    lay(one)
    out.push(one)
    return one
  }
  const drop = (one) => { clock.stop(one); one.element.remove(); out = out.filter((other) => other !== one) }
  const grow = (one, to, ms, landed) => clock.run(one, { from: one.grown, to, ms, write: (value) => { one.grown = value }, landed })
  // What the newest covers has gone without being seen.
  function landed(one) {
    for (const other of [...out]) { if (other === one) break; if (!other.leaving) drop(other) }
    if (!plan.beside) toFilm(one)
    paint()
    look()
  }
  // The page has changed under a pointer that rests: the site's cursor looks
  // again at what it is on, as it does after a scroll.
  const look = () => host.dispatchEvent(new Event("scroll"))

  /* On a tall window the large one is a place in the strip. */
  const unitOf = ({ sheet, side = 0 }) => (plan.one ? sheet * 2 + side : sheet)
  function toFilm(one) {
    if (!film) {
      const quiet = () => film && !out.length
      film = createFilm({ stage, sheets, items, one: plan.one, clock, moved: () => { if (quiet()) paintRead(1) }, settled: (unit) => { if (quiet()) mark(film.units[unit].sheet) } })
      stage.append(film.element)
      // The next one stands just outside what is seen.
      film.layout({ ...plan.large, gap: plan.pad + (stage.clientWidth - plan.large.w) / 2 + besidePage(), pad: plan.pad })
    }
    out = out.filter((other) => other !== one)
    film.put(unitOf(one), one.element)
    film.jump(unitOf(one))
  }
  function fromFilm() {
    const unit = Math.round(film.at())
    const one = { ...film.units[unit], grown: 1, bare: 1, element: film.give(unit) }
    lay(one)
    out.unshift(one)
    film.remove()
    film = null
    return one
  }

  function mark(sheet) {
    current = sheet
    items.forEach((item, i) => {
      const key = item.querySelector(".page-map-key")
      key.setAttribute("aria-expanded", String(i === sheet))
      if (sheet >= 0) key.tabIndex = i === sheet ? 0 : -1
    })
    if (sheet >= 0) for (const near of [sheet, sheet + 1, sheet - 1]) prepare(near)
  }
  function prepare(sheet) {
    if (!sheets[sheet]) return
    if (!plan) measure()
    largeParts(sheets[sheet], undefined, plan.large.w * (plan.one ? 2 : 1)).forEach(({ path }) => fetchPicture(path).catch(() => {}))
  }

  /** Which one stands open: a sheet, on a phone a page. */
  function standing() {
    const now = out.findLast((one) => !one.leaving) || film?.units[Math.round(film.at())]
    return now ? unitOf(now) : -1
  }
  function open(sheet, side = 0) {
    plans.arrive()
    if (current < 0) {
      if (room === 0) {
        measure()
        scroll = { by: roomToScroll(), done: 0, at: window.scrollY }
      }
      mark(sheet)
      clock.run("room", { from: room, to: 1, ms: OUT_MS, write: (value) => { room = value } })
      // Pressed while it was on its way back, it turns round.
      const one = out.find((one) => one.sheet === sheet && (!plan.one || one.side === side)) || take(sheet, side)
      one.leaving = false
      grow(one, 1, OUT_MS, () => landed(one))
      return
    }
    if (unitOf({ sheet, side }) === standing()) { close(); return }
    mark(sheet)
    const one = take(sheet, side)
    grow(one, 1, NEXT_MS, () => landed(one))
  }

  function close() {
    if (current < 0 || drawn) return
    if (film) {
      const place = Math.round(film.at())
      if (Math.abs(film.at() - place) > 0.01) { film.glide(place, 180, close); return }
      fromFilm()
    }
    mark(-1)
    if (scroll && Math.abs(window.scrollY - scroll.at) > 2) scroll = null
    for (const one of [...out]) { one.leaving = true; grow(one, 0, BACK_MS, () => { drop(one); paint() }) }
    clock.run("room", { from: room, to: 0, ms: BACK_MS, write: (value) => { room = value }, landed: () => { scroll = null; look() } })
  }

  /* A finger drawn across the large one brings the next sheet out of the map,
     as far as it goes, and lets it land or go back. */
  let finger = null
  const swipe = new AbortController()
  const feel = (type, run) => stage.addEventListener(type, run, { signal: swipe.signal })
  feel("pointerdown", (event) => {
    if (event.pointerType === "mouse" || film || !event.target.closest(".page-map-large") || clock.has("room")) return
    finger = { id: event.pointerId, x: event.clientX, one: null }
  })
  feel("pointermove", (event) => {
    if (event.pointerId !== finger?.id) return
    const far = event.clientX - finger.x, by = far < 0 ? 1 : -1
    if (!finger.one) {
      if (Math.abs(far) < 10 || !sheets[current + by]) return
      Object.assign(finger, { by, x: event.clientX, from: current, one: take(current + by) })
      stage.setPointerCapture?.(finger.id)
    }
    finger.one.grown = clamp((finger.by * -(event.clientX - finger.x)) / (plan.large.w * 0.55))
    paint()
  })
  const lift = (event) => {
    if (event.pointerId !== finger?.id) return
    const { one, from } = finger
    finger = null
    if (!one) return
    swiped = true
    setTimeout(() => { swiped = false }, 0)
    if (event.type === "pointerup" && one.grown > 0.18) {
      mark(one.sheet)
      grow(one, 1, NEXT_MS, () => landed(one))
    } else grow(one, 0, NEXT_MS, () => { drop(one); mark(from); paint() })
  }
  feel("pointerup", lift)
  feel("pointercancel", lift)
  let swiped = false

  /** Opened without a motion. */
  function stand(sheet, side) {
    [...out].forEach(drop)
    film?.remove()
    film = null
    scroll = null
    room = 0
    paint()
    measure()
    room = 1
    const one = take(sheet, plan.one ? side ?? 1 : undefined)
    one.grown = one.bare = 1
    mark(sheet)
    paint()
    landed(one)
  }
  // Always open, it is open where the live book is.
  const first = book.lies
  if (drawn) stand(first?.sheet ?? 0, first && !first.from ? 0 : 1)
  else { measure(); paint() }

  return {
    press: open,
    pressLarge() { if (!swiped) close() },
    step(by) {
      if (current < 0) return false
      if (film && !out.length) {
        const to = Math.round(film.at()) + by
        if (film.units[to]) film.glide(to, NEXT_MS)
        return true
      }
      const last = out.at(-1), to = unitOf(last) + by
      if (plan.one) { if (to >= 0 && to < count * 2) open(Math.floor(to / 2), to % 2) } else if (sheets[to]) open(to)
      return true
    },
    jump(sheet) { if (current >= 0 && sheet !== current) open(sheet) },
    /** The live book is on its way to another place. */
    marked() { if (current < 0) paint() },
    /** It has come there: what is open here goes along, without a motion if
        nobody sees it. */
    follow({ sheet, from }) {
      const side = from ? 1 : 0
      if (current < 0 || unitOf({ sheet, side }) === standing()) return
      const { top, bottom } = stage.getBoundingClientRect()
      if (bottom < 0 || top > window.innerHeight) { clock.finish(); stand(sheet, side) }
      else if (film && !out.length) film.glide(unitOf({ sheet, side }), NEXT_MS)
      else open(sheet, side)
    },
    close,
    closes: !drawn,
    prepare,
    hover(i, on) { if (current >= 0) plans.hover(i, on) },
    get current() { return current },
    resize() {
      clock.finish()
      if (current < 0) { measure(); paint(); return }
      const now = film ? film.units[Math.round(film.at())] : out.at(-1)
      stand(now.sheet, now.side)
    },
    // For the audits: hold the motion at any moment.
    test: {
      at(value) { clock.stopAll(); room = value; for (const one of out) one.grown = value; paint() },
      get plan() { return plan },
      get room() { return room },
      get film() { return film },
      read,
      placeAt: (i, k) => placeAt(i, k),
      get busy() { return clock.busy },
    },
    destroy() {
      swipe.abort()
      clock.stopAll()
      film?.remove()
      ;[...out].forEach(drop)
      room = 0
      paint()
      plans.remove()
      rules.remove()
    },
  }
}

/* ---------- The line ---------- */

// The whole booklet in one line from edge to edge, and under it the same line
// at reading size, running through the window. The rule under the small one is
// as long as what the window shows of the large one: both are one scroll, so
// neither can be ahead of the other. Pressed or run along with a finger, the
// small line is the way to any place in the book.
function mountLine(host, book) {
  const stage = host.querySelector(".page-map-stage")
  const list = stage.querySelector(".page-map-sheets")
  const items = [...list.children]
  const { ratio, sheets } = mapBook(host.dataset.book)
  // A plate goes on the strip, before the cover.
  const plate = stage.querySelector(".page-map-plate")
  const lead = plate && { element: plate, ratio: Number(host.style.getPropertyValue("--map-plate")) }
  let plan = null
  let film = null
  let current = 0

  const rules = createRules(stage, (i) => {
    const { across, small, gap } = plan, down = gap / ratio
    return { x: (i % across) * (small + gap), w: small, foot: Math.floor(i / across) * (small / ratio + down) + small / ratio, off: across < sheets.length ? Math.min(4, down / 2) : 4 }
  })
  function draw() {
    if (!film) return
    const { one, large } = plan
    // What the window shows of the large line, in sheets.
    const span = one ? 2 * large.w + large.gap : large.w, step = span + large.gap
    const from = film.element.scrollLeft - film.start - (host.clientWidth - large.w) / 2, to = from + host.clientWidth + besidePage()
    rules.draw(sheets.map((_, sheet) => ({ sheet, from: clamp((from - sheet * step) / span), to: clamp((to - sheet * step) / span) })).filter((part) => part.to - part.from > 0.001))
  }
  const clock = createClock(draw)

  function layout() {
    const style = getComputedStyle(list)
    const gap = Number.parseFloat(style.columnGap) || 0
    const across = style.gridTemplateColumns.split(" ").length
    const width = stage.clientWidth, pad = (host.clientWidth - width) / 2
    const small = (width - (across - 1) * gap) / across
    const height = Math.ceil(sheets.length / across) * (small / ratio + gap / ratio) - gap / ratio
    const one = width < 520, shape = one ? ratio / 2 : ratio
    const w = one ? width : Math.min(width, Math.max(width * 0.36, (freeWindow().height - height - gap) * shape))
    const first = book.lies
    const place = film ? film.at() * (plan.one ? 0.5 : 1) : first ? first.sheet + (one ? first.from : 0) : 0
    plan = { across, small, gap, one, large: { w, h: w / shape, gap: one ? pad : gap } }
    film?.remove()
    film = createFilm({ stage, sheets, items, one, clock, lead, moved: draw, settled: (unit) => tell(film.units[unit].sheet) })
    stage.append(film.element)
    const y = height + gap + 6
    film.layout({ ...plan.large, y, pad })
    stage.style.height = px(y + plan.large.h)
    film.jump(Math.round(place * (one ? 2 : 1)) || (one ? 1 : 0))
    draw()
  }
  function tell(sheet) {
    current = sheet
    items.forEach((item, i) => { const key = item.querySelector(".page-map-key"); key.tabIndex = i === sheet ? 0 : -1; key.toggleAttribute("aria-current", i === sheet) })
  }
  const unitOf = (sheet, side = 0) => (plan.one ? sheet * 2 + side : sheet)
  // Far places take a little longer, never in proportion.
  const go = (unit) => film.glide(unit, 380 + 90 * Math.min(4, Math.abs(unit - film.at())))

  host.dataset.mapState = "open"
  layout()

  // Run along the small line and the large one follows, one to one.
  let hand = null
  let ran = false
  const placeOf = (event) => {
    // Between the sheets' middles, along the row the hand is on.
    const box = list.getBoundingClientRect(), { across, small, gap } = plan
    const row = clamp(Math.floor((event.clientY - box.top) / (small / ratio + gap / ratio)), 0, Math.ceil(sheets.length / across) - 1)
    const along = clamp((event.clientX - box.left) / (small + gap), 0, across - 0.0001)
    const place = row * across + along - (plan.one ? 0.25 : 0.5) * (small / (small + gap))
    return plan.one ? place * 2 : place
  }
  list.addEventListener("pointerdown", (event) => {
    ran = false
    if (!event.button && event.target.closest(".page-map-sheet")) hand = { id: event.pointerId, x: event.clientX }
  })
  list.addEventListener("pointermove", (event) => {
    if (event.pointerId !== hand?.id) return
    if (!ran && Math.abs(event.clientX - hand.x) > 6) { ran = true; list.setPointerCapture?.(hand.id) }
    if (ran) film.carry(placeOf(event))
  })
  const up = (event) => {
    if (event.pointerId !== hand?.id) return
    hand = null
    if (ran) go(Math.round(film.at()))
  }
  list.addEventListener("pointerup", up)
  list.addEventListener("pointercancel", up)

  return {
    press(sheet, side) { if (ran) ran = false; else go(unitOf(sheet, side)) },
    pressLarge(target) {
      const unit = [...film.element.querySelectorAll(".page-map-unit")].indexOf(target.closest(".page-map-unit"))
      if (unit >= 0) go(unit)
    },
    step(by) { go(Math.round(film.at()) + by); return true },
    jump(sheet) { go(unitOf(sheet)) },
    follow({ sheet, from }) {
      const unit = unitOf(sheet, from ? 1 : 0), { top, bottom } = stage.getBoundingClientRect()
      if (bottom < 0 || top > window.innerHeight) { film.jump(unit); tell(sheet) } else go(unit)
    },
    close() {},
    closes: false,
    prepare(sheet) { film.fill(unitOf(sheet)); if (plan.one) film.fill(unitOf(sheet, 1)) },
    get current() { return current },
    resize: layout,
    test: { get plan() { return plan }, get room() { return film.at() }, get film() { return film }, get busy() { return clock.busy } },
    destroy() {
      clock.stopAll()
      if (plate) list.before(plate), plate.style.removeProperty("width")
      film?.remove()
      rules.remove()
      stage.style.removeProperty("height")
      delete host.dataset.mapState
    },
  }
}

/* ---------- Which map ---------- */

const ways = { room: mountRoom, plan: (host, book) => mountRoom(host, book, { drawn: true }), line: mountLine }
const pick = (list, name, usual) => (Object.hasOwn(list, asked.get(name) || "") ? asked.get(name) : usual)
/** What is shown, until Red has chosen (page-map-try.js changes it in place). */
export const choice = { map: pick(ways, "map", "room"), wire: pick(drawings, "wire", "lines"), strip: pick({ on: 1, off: 1 }, "strip", "on") }

/* ---------- The element ---------- */

class PageMap extends (globalThis.HTMLElement || class {}) {
  connectedCallback() {
    if (this.map) return
    this.dataset.mapWay = choice.map
    this.book = listenToBook(this, { changed: () => this.map?.marked?.(), landed: (part) => this.map?.follow(part) })
    const map = (this.map = ways[this.dataset.mapWay](this, this.book))
    const items = [...this.querySelectorAll(".page-map-sheet")]
    const keys = items.map((item) => item.querySelector(".page-map-key"))
    const stop = (this.stop = new AbortController())
    const on = (target, type, run, options) => target.addEventListener(type, run, { signal: stop.signal, ...options })
    const sheetOf = (event) => items.indexOf(event.target.closest?.(".page-map-sheet"))
    const hold = (sheet, quietly) => {
      if (!items[sheet]) return false
      keys.forEach((key, i) => { key.tabIndex = i === sheet ? 0 : -1 })
      keys[sheet].focus({ preventScroll: quietly })
      return true
    }

    on(this, "click", (event) => {
      const sheet = sheetOf(event)
      if (sheet >= 0) {
        // Which of its two pages; a key's click has no place of its own.
        const box = items[sheet].getBoundingClientRect()
        map.press(sheet, event.detail ? Number(event.clientX > box.left + box.width / 2) : sheet ? 0 : 1)
        keys[sheet].focus({ preventScroll: true, focusVisible: event.detail === 0 })
      } else if (event.target.closest?.(".page-map-large")) map.pressLarge(event.target)
    })
    // The large pages are fetched as soon as a hand comes near.
    for (const type of ["pointerover", "focusin"]) on(this, type, (event) => { const sheet = sheetOf(event); if (sheet >= 0) map.prepare(sheet) })
    if (map.hover) items.forEach((item, i) => {
      on(item, "pointerenter", function enter(event) {
        if (event.pointerType !== "mouse") return
        // (A mouse that a tap has left behind is none, invert-cursor.js. A real one is known by its next step.)
        if (window.__RED_MOUSE__?.isLeftBehind?.(event)) { item.addEventListener("pointermove", enter, { passive: true, once: true }); return }
        map.hover(i, true)
      })
      on(item, "pointerleave", () => map.hover(i, false))
    })
    on(this, "keydown", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      const held = Math.max(0, sheetOf(event)), by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
      if (by) hold(map.step(by) ? map.current : held + by, map.current >= 0)
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const across = getComputedStyle(this.querySelector(".page-map-sheets")).gridTemplateColumns.split(" ").length
        if (map.current >= 0 || !hold(held + (event.key === "ArrowDown" ? across : -across))) return
      } else if (event.key === "Home" || event.key === "End") {
        const end = event.key === "Home" ? 0 : items.length - 1
        map.jump(end)
        hold(end, map.current >= 0)
      } else return
      event.preventDefault()
      event.stopPropagation()
    })
    // Capture, because Escape also closes the article: what lies on top answers
    // first (as in project-lightbox.js).
    on(document, "keydown", (event) => {
      if (event.key !== "Escape" || !map.closes || !(map.current >= 0)) return
      event.preventDefault()
      event.stopPropagation()
      map.close()
    }, { capture: true })

    // A finger's browser takes its own bars in and out as the page scrolls: that
    // is no new window.
    let was = [this.clientWidth, window.innerHeight]
    const resize = () => {
      const now = [this.clientWidth, window.innerHeight], bars = window.matchMedia("(pointer: coarse)").matches ? 160 : 0
      if (now[0] === was[0] && Math.abs(now[1] - was[1]) <= bars) return
      was = now
      map.resize()
    }
    this.sizes = new ResizeObserver(resize)
    this.sizes.observe(this)
    on(window, "resize", resize)
    this.ahead = fetchAhead(this)
    if (asked.has("try")) import("./page-map-try.js").then(({ offerChoice }) => offerChoice(this))
  }

  /** Again, with what is chosen now. */
  rebuild() {
    this.disconnectedCallback()
    this.connectedCallback()
  }

  disconnectedCallback() {
    this.stop?.abort()
    this.sizes?.disconnect()
    this.ahead?.disconnect()
    this.book?.stop()
    this.map?.destroy()
    this.map = null
  }
}

/* ---------- The strip under the live book ---------- */

/**
 * In a window the live book and the map are seldom seen together. So the
 * booklet stands once more right under the book, in one small row as wide as
 * the book lies open: all of it drawn, and only what the book is turned to is
 * real. While a leaf goes over, the next page comes over its drawing.
 */
class PageStrip extends (globalThis.HTMLElement || class {}) {
  connectedCallback() {
    if (this.book) return
    this.hidden = choice.strip === "off"
    if (this.hidden) return
    this.dataset.mapState = "open"
    const stage = this.firstElementChild
    const items = [...stage.querySelectorAll(".page-map-sheet")]
    let boxes = []
    const plans = (this.plans = createPlan(this, items, mapBook(this.dataset.book).sheets, createClock(() => {}), { arrives: false }))
    const rules = (this.rules = createStand(stage, (i) => boxes[i]))
    const paint = () => {
      const { leaf, lies, still } = this.book
      if (!(leaf && plans.turn(leaf, (i) => boxes[i]))) plans.draw(leaf ? swept(leaf.low, leaf.high, edgeOf(leaf.state)) : [lies], 1)
      rules.round(still ? lies : null)
    }
    this.book = listenToBook(this, { changed: paint, landed() {} })
    this.sizes = new ResizeObserver(() => {
      const home = stage.getBoundingClientRect()
      boxes = items.map((item) => { const { left, top, bottom, width } = item.getBoundingClientRect(); return { x: left - home.left, w: width, top: top - home.top, foot: bottom - home.top, off: 4 } })
      plans.fit(boxes[0].w / 2)
      paint()
    })
    this.sizes.observe(stage)
    this.ahead = fetchAhead(this)
  }

  rebuild() {
    this.disconnectedCallback()
    this.connectedCallback()
  }

  disconnectedCallback() {
    for (const part of ["sizes", "ahead"]) this[part]?.disconnect()
    this.book?.stop()
    this.plans?.remove()
    this.rules?.remove()
    this.book = null
    delete this.dataset.mapState
  }
}

if (typeof customElements !== "undefined" && !customElements.get("page-map")) {
  customElements.define("page-map", PageMap)
  customElements.define("page-strip", PageStrip)
}

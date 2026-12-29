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
//         others make room beside it or above it and step back into their
//         drawing: grey for a picture, a bar for a title, a hairline for a line
//         of text. So the page that is read is the only real one in the map;
//   plan  the same, but drawn from the start, with a page always open;
//   line  the booklet in one line, and under it the same line at reading size.
//
// What the maps found in use have in common, with their numbers:
// reference/page-map-visualizer.md. State and open questions:
// reference/projects/page-map-HANDOFF.md.
import { mapBook, MAP_WIDTHS } from "./page-map-data.js"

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
  const sheet = (pages, i) => `<div class="page-map-sheet" role="listitem"><button type="button" class="page-map-key" aria-expanded="false" aria-label="${i ? `Pages ${pages[0].number} and ${pages[1].number}` : "Cover, back and front"}"${i ? ' tabindex="-1"' : ""}></button><div class="page-map-real">${pages.map(picture).join("")}</div></div>`
  return `<page-map class="page-map" data-book="${escapeHtml(book)}" style="--map-sheet:${ratio.toFixed(5)};--map-across:${across}${plate ? `;--map-plate:${plate.ratio}` : ""}">
    <figure>
      <div class="page-map-stage">${plate ? `<img class="page-map-plate" ${imageSourceAttrs(plate.image)} alt="${escapeHtml(plate.alt)}" loading="lazy" decoding="async" />` : ""}<div class="page-map-sheets" role="list" aria-label="Every page of ${escapeHtml(title)}">${sheets.map(sheet).join("")}</div></div>
      ${words}
    </figure>
  </page-map>`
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

/* ---------- Large pictures ---------- */

const base = () => document.body.dataset.base || "/"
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
 * moves, `settled(unit)` when it has come to rest.
 */
function createFilm({ stage, sheets, items, one, clock, moved, settled }) {
  const film = document.createElement("div")
  film.className = "page-map-film"
  const units = one ? sheets.flatMap((_, sheet) => [{ sheet, side: 0 }, { sheet, side: 1 }]) : sheets.map((_, sheet) => ({ sheet }))
  const elements = units.map(() => {
    const unit = document.createElement("div")
    unit.className = "page-map-unit"
    film.append(unit)
    return unit
  })
  let size = { w: 0, h: 0, gap: 0 }
  let quiet = 0
  const step = () => size.w + size.gap
  const at = () => (size.w ? clamp(film.scrollLeft / step(), 0, units.length - 1) : 0)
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
    layout({ w, h, y, gap, pad }) {
      size = { w, h, gap }
      const across = stage.clientWidth + 2 * pad
      Object.assign(film.style, { top: px(y), left: px(-pad), width: px(across), height: px(h) })
      film.style.setProperty("--film-gap", px(gap))
      film.style.setProperty("--film-side", px((across - w) / 2))
      elements.forEach((unit) => { unit.style.width = px(w); unit.replaceChildren() })
    },
    /** Be at a unit, now. */
    jump(index) {
      clock.stop(film)
      film.classList.add("is-carried")
      film.scrollLeft = index * step()
      free()
      near()
    },
    /** Follow a hand to a place between units. */
    carry(place) {
      clock.stop(film)
      film.classList.add("is-carried")
      film.scrollLeft = clamp(place, 0, units.length - 1) * step()
    },
    glide(index, ms, then) {
      const from = at(), to = clamp(index, 0, units.length - 1)
      if (Math.abs(from - to) < 0.002) { free(); then?.(); return }
      film.classList.add("is-carried")
      clock.run(film, {
        from: 0, to: 1, ms,
        write: (value) => { film.scrollLeft = mix(from, to, soft(value)) * step() },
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

// Both ways of marking take the same thing: for every sheet that is read, in
// whole or in part, the share of its width `from`..`to`. What comes into the
// window comes from its side and what goes, goes the way it came, so there is
// one mark that moves, and at the end of a row nothing crosses the pages.

/** A rule under what is read. `place(sheet)`: its box in the map. */
function createRules(stage, place) {
  const rules = []
  return {
    draw(parts) {
      while (rules.length < parts.length) {
        const rule = document.createElement("i")
        rule.className = "page-map-here"
        rule.setAttribute("aria-hidden", "true")
        rules.push(rule)
      }
      rules.forEach((rule, i) => {
        const part = parts[i]
        if (!part || part.to - part.from < 0.001) { rule.remove(); return }
        const { x, w, foot, under } = place(part.sheet)
        rule.style.width = px(w)
        rule.style.transform = `translate(${px(x + w * part.from)}, ${px(foot + under)}) scaleX(${(part.to - part.from).toFixed(4)})`
        if (!rule.isConnected) stage.prepend(rule)
      })
    },
    remove() { rules.forEach((rule) => rule.remove()) },
  }
}

/**
 * The flatplan: a page that is not read steps back into its drawing, the way
 * the cards of the catalogue turn to dots when one of them is opened, and what
 * is read is the only real page. `draw(read, muted)`: `muted` is how far the
 * drawings have come out over the pages, 0 to 1. A pointer that comes onto a
 * drawing uncovers its page for as long as it is there.
 */
function createPlan(host, items, sheets, clock) {
  const reals = items.map((item) => item.querySelector(".page-map-real"))
  const parts = items.map(() => ({ from: 0, to: 0, hover: 0 }))
  let muted = 0
  let drawn = false
  const show = (i) => {
    const { from, to, hover } = parts[i]
    // A page is seen from where its drawing ends, and where it is read.
    let left = muted, right = 1
    if (muted === 1) [left, right] = to - from >= hover ? [from, to] : [0, hover]
    else if (from <= 0 && to >= muted) left = 0
    reals[i].style.clipPath = !drawn || (left < 0.001 && right > 0.999) ? "" : `inset(0 ${((1 - right) * 100).toFixed(2)}% 0 ${(left * 100).toFixed(2)}%)`
  }
  import("./page-map-wires.js").then(({ pageWires }) => {
    items.forEach((_, i) => reals[i].insertAdjacentHTML("beforebegin", sheets[i].map((page) => wireMarkup(pageWires[host.dataset.book][page.number - 1])).join("")))
    drawn = true
    parts.forEach((_, i) => show(i))
  }, () => {})
  return {
    draw(read, share) {
      const all = muted !== share
      muted = share
      parts.forEach((part, i) => {
        const now = read.find(({ sheet }) => sheet === i) || { from: 0, to: 0 }
        if (!all && part.from === now.from && part.to === now.to) return
        part.from = now.from
        part.to = now.to
        show(i)
      })
    },
    hover(i, on) {
      clock.run(`hover ${i}`, { from: parts[i].hover, to: on ? 1 : 0, ms: 280, write: (value) => { parts[i].hover = value; show(i) } })
    },
    /** How much of a sheet is uncovered. */
    seen: (i) => (muted < 1 || !drawn ? 1 : Math.max(parts[i].to - parts[i].from, parts[i].hover)),
    remove() { muted = 0; parts.forEach((part, i) => { part.from = part.to = 0; show(i) }) },
  }
}
function wireMarkup({ h, g, p = {}, t = "", l = "" }) {
  const greys = Object.entries(p).map(([tone, d]) => `<path class="page-map-tone-${tone}" d="${d}"/>`).join("")
  return `<svg class="page-map-wire${g === 1 ? " is-dark" : ""}" viewBox="0 0 1000 ${h}" preserveAspectRatio="none" aria-hidden="true">${greys}${t && `<path class="page-map-bar" d="${t}"/>`}${l && `<path class="page-map-text" d="${l}"/>`}</svg>`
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
function mountRoom(host, { drawn = false } = {}) {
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
  }

  // A sheet's place while the map makes room. Rows that get shorter: each sheet
  // first goes to its new row, then along it. Rows that get longer: the same
  // backwards. So no two cross. With an odd number to a long row, its last
  // sheet would have to change places with the first of the next row: it goes
  // out by the one edge of the window and comes in by the other, and pushes
  // that one along.
  function placeAt(i, k) {
    const { rest, map, width, pad } = plan
    const a = rest.at(i), b = map.at(i)
    if (rest.columns === map.columns) return mixBox(a, b, soft(k))
    const shorter = map.columns < rest.columns
    const long = Math.max(rest.columns, map.columns)
    if (long % 2 && i === long - 1) {
      const right = width + pad + 4, left = (box) => -pad - box.w - 4
      return k < 0.5
        ? { ...a, x: mix(a.x, shorter ? right : left(a), stretch(k, 0, 0.5)) }
        : { ...b, x: mix(shorter ? left(b) : right, b.x, stretch(k, 0.5, 1)) }
    }
    const early = stretch(k, 0, 0.62), late = stretch(k, 0.34, 1)
    return { x: mix(a.x, b.x, shorter ? late : early), y: mix(a.y, b.y, shorter ? early : late), w: mix(a.w, b.w, early) }
  }
  const homeOf = ({ sheet, side }, k) => {
    const box = placeAt(sheet, k)
    return side === undefined ? box : { x: box.x + (side * box.w) / 2, y: box.y, w: box.w / 2 }
  }

  function paint() {
    if (room === 0 && !out.length) {
      delete host.dataset.mapState
      stage.style.removeProperty("height")
      for (const element of [...items, plate]) element && ["transform", "--map-k"].forEach((name) => element.style.removeProperty(name))
      plans.remove()
      return
    }
    host.dataset.mapState = clock.has("room") ? "moving" : "open"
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
    plans.draw(read(), stretch(room, 0.08, 0.6))
    if (scroll) {
      const next = scroll.by * soft(room), before = window.scrollY
      // A reader who scrolls meanwhile has the page: the motion only adds to it.
      if (Math.abs(next - scroll.done) > 0.01) window.scrollTo({ top: before + next - scroll.done, behavior: "instant" })
      scroll.done = next
      scroll.at = window.scrollY
    }
  }
  const clock = createClock(paint)

  // What is being read, as shares of the sheets in the map.
  function read() {
    const share = ({ sheet, side }, from, to) => (side === undefined ? { sheet, from, to } : { sheet, from: (side + from) / 2, to: (side + to) / 2 })
    // The two pages of one sheet that meet are one part.
    const join = (parts) => (parts.length === 2 && parts[0].sheet === parts[1].sheet ? [{ sheet: parts[0].sheet, from: Math.min(parts[0].from, parts[1].from), to: Math.max(parts[0].to, parts[1].to) }] : parts)
    if (film && !out.length) {
      const at = film.at(), first = Math.floor(at), on = at - first
      return join(on > 0.001 ? [share(film.units[first], on, 1), share(film.units[first + 1], 0, on)] : [share(film.units[first], 0, 1)])
    }
    const shown = current < 0 ? out : out.filter((one) => !one.leaving)
    const newest = shown.at(-1)
    if (!newest) return []
    const k = stretch(Math.min(newest.grown, room), 0, 0.4)
    const before = film ? film.units[Math.round(film.at())] : shown.at(-2)
    if (!before || current < 0 || (before.sheet === newest.sheet && before.side === newest.side)) return [share(newest, 0, k)]
    const on = newest.sheet * 2 + (newest.side || 0) > before.sheet * 2 + (before.side || 0)
    return join(on ? [share(before, k, 1), share(newest, 0, k)] : [share(newest, 1 - k, 1), share(before, 0, 1 - k)])
  }
  const plans = createPlan(host, items, sheets, clock)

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
      film = createFilm({ stage, sheets, items, one: plan.one, clock, moved: () => { if (quiet()) plans.draw(read(), 1) }, settled: (unit) => { if (quiet()) mark(film.units[unit].sheet) } })
      stage.append(film.element)
      // The next one stands just outside the window.
      film.layout({ ...plan.large, gap: Math.max(plan.gap, plan.pad), pad: plan.pad })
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

  function open(sheet, side = 0) {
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
    const now = out.findLast((one) => !one.leaving) || film?.units[Math.round(film.at())]
    if (now && sheet === now.sheet && (!plan.one || side === now.side)) { close(); return }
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
  if (drawn) stand(0)

  return {
    press: open,
    pressLarge: close,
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
    close,
    closes: !drawn,
    prepare,
    hover(i, on) { if (current >= 0) plans.hover(i, on) },
    get current() { return current },
    resize() {
      if (!plan) return
      clock.finish()
      if (current < 0) { plan = null; return }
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
    destroy() { clock.stopAll(); film?.remove(); plans.remove(); out.forEach(({ element }) => element.remove()) },
  }
}

/* ---------- The line ---------- */

// The whole booklet in one line from edge to edge, and under it the same line
// at reading size, running through the window. The rule under the small one is
// as long as what the window shows of the large one: both are one scroll, so
// neither can be ahead of the other. Pressed or run along with a finger, the
// small line is the way to any place in the book.
function mountLine(host) {
  const stage = host.querySelector(".page-map-stage")
  const list = stage.querySelector(".page-map-sheets")
  const items = [...list.children]
  const { ratio, sheets } = mapBook(host.dataset.book)
  let plan = null
  let film = null
  let current = 0

  const rules = createRules(stage, (i) => {
    const { across, small, gap } = plan, down = gap / ratio
    return { x: (i % across) * (small + gap), w: small, foot: Math.floor(i / across) * (small / ratio + down) + small / ratio, under: across < sheets.length ? Math.min(4, down / 2 - 0.5) : 4 }
  })
  function draw() {
    if (!film) return
    const { one, large } = plan
    // What the window shows of the large line, in sheets.
    const span = one ? 2 * large.w + large.gap : large.w, step = span + large.gap
    const from = film.element.scrollLeft - (host.clientWidth - large.w) / 2, to = from + host.clientWidth
    rules.draw(sheets.map((_, sheet) => ({ sheet, from: clamp((from - sheet * step) / span), to: clamp((to - sheet * step) / span) })).filter((part) => part.to - part.from > 0.001))
  }
  const clock = createClock(draw)

  function layout() {
    const style = getComputedStyle(list)
    const gap = Number.parseFloat(style.columnGap) || 0
    const across = style.gridTemplateColumns.split(" ").length
    const width = stage.clientWidth, pad = (host.clientWidth - width) / 2, top = list.offsetTop
    const small = (width - (across - 1) * gap) / across
    const height = Math.ceil(sheets.length / across) * (small / ratio + gap / ratio) - gap / ratio
    const one = width < 520, shape = one ? ratio / 2 : ratio
    const w = one ? width : Math.min(width, Math.max(width * 0.56, (freeWindow().height - height - gap) * shape))
    const place = film ? film.at() * (plan.one ? 0.5 : 1) : 0
    plan = { across, small, gap, one, large: { w, h: w / shape, gap: one ? pad : gap } }
    film?.remove()
    film = createFilm({ stage, sheets, items, one, clock, moved: draw, settled: (unit) => tell(film.units[unit].sheet) })
    stage.append(film.element)
    const y = top + height + gap + 6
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
      const unit = [...film.element.children].indexOf(target.closest(".page-map-unit"))
      if (unit >= 0) go(unit)
    },
    step(by) { go(Math.round(film.at()) + by); return true },
    jump(sheet) { go(unitOf(sheet)) },
    close() {},
    closes: false,
    prepare(sheet) { film.fill(unitOf(sheet)); if (plan.one) film.fill(unitOf(sheet, 1)) },
    get current() { return current },
    resize: layout,
    test: { get plan() { return plan }, get room() { return film.at() }, get film() { return film }, get busy() { return clock.busy } },
    destroy() { clock.stopAll(); film?.remove(); rules.remove() },
  }
}

/* ---------- Which map ---------- */

const ways = { room: mountRoom, plan: (host) => mountRoom(host, { drawn: true }), line: mountLine }
// Asked for in the address the visit began with (?map=line): a project's own
// address is traded for the home page's before its article opens.
const asked = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("map")
const wayName = () => (Object.hasOwn(ways, asked || "") ? asked : "room")

/* ---------- The element ---------- */

class PageMap extends (globalThis.HTMLElement || class {}) {
  connectedCallback() {
    if (this.map) return
    this.dataset.mapWay = wayName()
    const map = (this.map = ways[this.dataset.mapWay](this))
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
      on(item, "pointerenter", (event) => { if (event.pointerType === "mouse") map.hover(i, true) })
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

    const size = () => `${this.clientWidth} ${window.innerHeight}`
    let was = size()
    const resize = () => { if (size() !== was) { was = size(); map.resize() } }
    this.sizes = new ResizeObserver(resize)
    this.sizes.observe(this)
    on(window, "resize", resize)
  }

  disconnectedCallback() {
    this.stop?.abort()
    this.sizes?.disconnect()
    this.map?.destroy()
    this.map = null
  }
}

if (typeof customElements !== "undefined" && !customElements.get("page-map")) customElements.define("page-map", PageMap)

// The site menu between its column (large header) and its row (small header).
//
// Both are ordinary layouts (styles.css, by data-nav-density and
// data-header-compact), with their own hover and their own detail lines. Each
// word has one path from its place in the column to its place in the row, and is
// painted on it as far along as the page is scrolled: wherever the scroll stops,
// the words stand at that point, and scrolling back takes them back the same
// way. Which of the two layouts lies underneath changes on the way, and nobody
// can see it, because each word is moved from wherever that layout has it.
//
// On 28 December 2026 the menu was given a turn on a clock instead, like an open
// project's bar (scroll-fold.js): past 60% of the fold it ran on to the row by
// itself. Red had asked for that in the bar only, and wanted the menu's own way
// back (29 December: 「scroll到哪里，定点到哪里」). It keeps it.
//
// Nobody touches anybody. Going straight, the words ran into each other in the
// middle, so they first go apart sideways while they are still well above one
// another, and then close in on the line: the column leans over into the row.
// The numbers below keep any two of them apart at every width, also with a
// chosen word's detail line between them (`audit:scroll-fold`, 390 to 2560px).
const SIDEWAYS_UNTIL = 0.75
const sideways = (fold) => (fold >= SIDEWAYS_UNTIL ? 1 : 1 - (1 - fold / SIDEWAYS_UNTIL) ** 1.5)
const together = (fold) => fold * fold
const lerp = (from, to, t) => from + (to - from) * t
const clamp = (value) => Math.min(1, Math.max(0, value))
// The room above the highest word and under the lowest line, and beside the
// logo.
const CLEAR_OF_EDGES = 4
const CLEAR_OF_LOGO = 8
// On a phone the logo leaves the longest detail line no room beside its word,
// and in the row it hangs under the words after it. In the column it stands
// above them. So that none of them has to pass through it, it is taken back
// letter by letter while the column opens, and typed again under them. So is any
// line that lies, in the row, where the large logo was.
const LINE_TAKEN_BACK = 0.3
const LINE_TYPED_FROM = 0.65
// A line typed or a word chosen on the way gives the words another path. They
// go over to it from where they are, in about four of these (ms).
const GOING_OVER = 60
// The menu has come to rest this long after the last change in it (ms).
const AT_REST = 700

const list = () => document.querySelector(".nav-list")
const items = (nav) => [...nav.querySelectorAll(".nav-item")]
const lineOf = (item) => {
  const detail = item.querySelector(".nav-detail")
  return detail?.classList.contains("is-typewriter-visible") && detail.textContent ? detail : null
}

// Where everything of the menu is, from the header's right edge and its middle.
function read(nav) {
  const inner = nav.closest(".header-inner")?.getClientRects()[0]
  if (!inner) return null
  const range = document.createRange()
  const matrix = new DOMMatrixReadOnly(getComputedStyle(nav).transform)
  const scale = matrix.a || 1
  const middle = inner.top + inner.height / 2
  const guard = window.__RED_NAV_SPACING__
  return items(nav).map((item) => {
    const title = item.querySelector(".nav-title")
    const detail = lineOf(item)
    range.selectNodeContents(title)
    const text = range.getBoundingClientRect()
    const box = item.getClientRects()[0]
    const line = detail?.getBoundingClientRect()
    return {
      right: text.right - inner.right,
      // In the row the words make room for the detail line of a chosen one
      // (nav-spacing-guard.js). That is part of where they go, and not of
      // where the layout has them.
      lies: text.right - inner.right - (guard?.shift(item) || 0) * scale,
      left: text.left - inner.right,
      top: text.top - middle,
      letters: text.height,
      size: parseFloat(getComputedStyle(title).fontSize) * scale,
      scale,
      // Shrunk about the text's own upper right corner.
      origin: `calc(100% - ${((box.right - text.right) / scale).toFixed(2)}px) ${((text.top - box.top) / scale).toFixed(2)}px`,
      // The line under it, from the same corner.
      line: line && {
        right: line.right - text.right,
        lies: line.right - text.right - (guard?.lineShift(detail) || 0) * scale,
        top: line.top - text.top,
        width: line.width,
        height: line.height,
        size: parseFloat(getComputedStyle(detail).fontSize) * scale,
      },
    }
  })
}

// The logo beside the menu, and how large it is when this layout is at rest
// (styles.css sets the menu for that size, whatever the logo has just now).
function readMark(nav) {
  const inner = nav.closest(".header-inner")?.getClientRects()[0]
  const logo = nav.closest(".site-header")?.querySelector(".brand-logo")?.getClientRects()[0]
  if (!inner || !logo?.height) return null
  const size = parseFloat(getComputedStyle(nav).getPropertyValue("--logo-size"))
  return { left: logo.left - inner.right, shape: logo.width / logo.height, size }
}

// How much of a line its first n letters take, for one that is typed on the way.
function lettersOf(detail) {
  const text = detail.firstChild
  const range = document.createRange()
  range.selectNodeContents(detail)
  const whole = range.getBoundingClientRect()
  if (!text?.length || !whole.width) return [0, 1]
  return Array.from({ length: text.length + 1 }, (_, count) => {
    range.setStart(text, 0)
    range.setEnd(text, count)
    return count ? clamp((range.getBoundingClientRect().right - whole.left) / whole.width) : 0
  })
}

// The words and lines at `fold` (0 column, 1 row) in a header `height` high,
// beside a logo that is `logo` high.
function places({ large, small, mark }, fold, height, logo) {
  const aside = sideways(fold)
  const beside = mark.left + logo * mark.shape
  // The row beside the logo as it is now: until the header is small, what
  // stands next to it there has to stand further right.
  let taken = beside
  let takenAtRest = mark.left + mark.size * mark.shape
  const row = small.map((word) => {
    const room = Math.min(CLEAR_OF_LOGO, word.left - takenAtRest)
    const right = Math.max(word.right, taken + room + word.right - word.left)
    taken = right
    takenAtRest = word.right
    return right
  })
  const words = large.map((from, index) => {
    const to = small[index]
    const line = from.line && to.line && {
      right: lerp(from.line.right, to.line.right, aside),
      top: lerp(from.line.top, to.line.top, aside),
      size: lerp(from.line.size, to.line.size, aside),
      width: lerp(from.line.width, to.line.width, aside),
      shown: 1,
    }
    return {
      right: lerp(from.right, row[index], aside),
      top: lerp(from.top, to.top, together(fold)),
      size: lerp(from.size, to.size, aside),
      letters: lerp(from.letters, to.letters, aside),
      line,
      // As far down as it reaches with its line.
      tall: line
        ? lerp(from.line.top + from.line.height, to.line.top + to.line.height, aside)
        : lerp(from.letters, to.letters, aside),
    }
  })

  // With a line in it the column is taller, and the edge comes up faster than
  // it closes: it is then as tall as there is room, letters and all.
  const highest = Math.min(...words.map((word) => word.top))
  const lowest = Math.max(...words.map((word) => word.top + word.tall))
  const pressed = Math.min(1, Math.max(1, height - CLEAR_OF_EDGES * 2) / (lowest - highest))
  const over = -height / 2 + CLEAR_OF_EDGES - highest
  const under = highest + (lowest - highest) * pressed - (height / 2 - CLEAR_OF_EDGES)
  const moved = over > 0 ? over : under > 0 ? -under : 0
  for (const word of words) {
    word.top = highest + (word.top - highest) * pressed + moved
    word.size *= pressed
    word.letters *= pressed
    if (word.line) {
      word.line.top *= pressed
      word.line.size *= pressed
    }
  }

  words.forEach(({ line, ...word }, index) => {
    const rest = small[index].line
    if (!line || !rest.typed) return
    // Nor does it run over the logo, which is still getting smaller.
    const rising = fold > 0.5
    line.right = Math.max(line.right, beside + (rising ? Math.min(rest.fromLogo, CLEAR_OF_LOGO) : CLEAR_OF_LOGO) + line.width - word.right)
    line.shown = rising
      ? clamp((fold - LINE_TYPED_FROM) / (1 - LINE_TYPED_FROM))
      : clamp(1 - fold / LINE_TAKEN_BACK)
    if (!rising) return
    for (const other of rest.hangsUnder) {
      const gap = small[index].top + rest.top - small[other].top - small[other].letters
      line.top = Math.max(line.top, words[other].top + words[other].letters + gap - word.top)
    }
  })
  return words
}

// What a word and its line are away from their path.
const parts = (word) => [word.right, word.top, word.size, ...(word.line ? [word.line.right, word.line.top, word.line.size] : [])]
const between = (here, there) => here.map((word, index) => {
  const to = there[index]
  if (!to) return []
  const goal = parts(to)
  // A line that was not there comes at its own place.
  return parts(word).slice(0, goal.length).map((value, part) => value - goal[part])
})

/**
 * `setLayout(small)` puts the menu's column or row into effect, for the
 * measuring as for the page. `touch()`: the fold on a touch screen
 * (header-touch-fold.js), which has the words while it is on.
 */
export function createHeaderNavFold(setLayout, touch = () => null) {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)")
  let plan = null
  // The last painting while the menu is on its way, else null.
  let last = null
  let lay = null
  let away = null
  let paintedAt = 0
  let frame = 0
  let changedAt = 0
  let timer = 0
  let watched = null
  let observer = null

  const key = (nav) => [
    window.innerWidth,
    // A detail line has its room in the column before its first letter is
    // there, and takes more of it in the row with each one.
    ...items(nav).map((item) => {
      const detail = item.querySelector(".nav-detail")
      const line = detail?.classList.contains("is-typewriter-visible") ? detail.textContent.length : "none"
      return `${item.className}:${item.querySelector(".nav-title")?.textContent}:${line}`
    }),
  ].join("|")

  const release = (nav) => {
    if (!nav.hasAttribute("data-nav-folding")) return
    nav.removeAttribute("data-nav-folding")
    for (const item of items(nav)) {
      for (const name of ["translate", "scale", "transform-origin", "--nav-detail-fold"]) item.style.removeProperty(name)
      const detail = item.querySelector(".nav-detail")
      for (const name of ["translate", "clip-path"]) detail?.style.removeProperty(name)
    }
  }

  // Run `task` with the menu's own transitions off. What it sets is in effect
  // when they are on again, so none of it glides.
  const atOnce = (nav, task) => {
    nav.setAttribute("data-nav-measuring", "")
    const result = task()
    void nav.offsetWidth
    nav.removeAttribute("data-nav-measuring")
    return result
  }

  // Both layouts are read in one task, without the moves of a fold under way;
  // nothing of it is painted.
  const measure = (nav, small) => {
    const folding = nav.hasAttribute("data-nav-folding")
    const onTheWay = nav.isFolding
    nav.isFolding = false
    release(nav)
    const bare = touch()?.on ? touch().bare : (task) => task()
    const next = atOnce(nav, () => bare(() => {
      let large = null
      let row = null
      let mark = null
      let whole = null
      for (const layout of [!small, small]) {
        setLayout(layout)
        window.__RED_NAV_SPACING__?.settle()
        if (layout) [row, mark] = [read(nav), readMark(nav)]
        else [large, whole] = [read(nav), readMark(nav)]
      }
      if (!large || !row || !mark) return null
      row.forEach(({ line, right }, index) => {
        if (!line) return
        const end = right + line.right
        const start = end - line.width
        line.fromLogo = start - (mark.left + mark.size * mark.shape)
        // Beside the large logo it is pushed further right, under more of them.
        const pushed = Math.max(0, whole.left + whole.size * whole.shape + CLEAR_OF_LOGO - start)
        line.hangsUnder = row.flatMap((word, other) => (other > index && word.left < end + pushed && word.right > start ? [other] : []))
        if (line.hangsUnder.length || pushed) line.typed = lettersOf(lineOf(items(nav)[index]))
      })
      return { key: key(nav), width: window.innerWidth, large, small: row, mark }
    }))
    if (folding) nav.setAttribute("data-nav-folding", "")
    nav.isFolding = onTheWay
    return next
  }

  // Ahead of the next scroll, while nothing in the menu moves.
  const prepare = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      const run = () => {
        const nav = list()
        if (!nav || last || performance.now() - changedAt < AT_REST - 50) return
        if (plan?.key === key(nav)) return
        plan = measure(nav, document.body.dataset.headerCompact === "true")
        touch()?.again()
      }
      if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 2000 })
      else run()
    }, AT_REST)
  }

  const changed = () => {
    changedAt = performance.now()
    if (last) paint(...last)
    else prepare()
    if (touch()?.on && list()?.isFolding) touch().again()
  }

  // Typed letters, a word chosen or pointed at. This runs before the frame is
  // painted, so a page resting part-way through the fold never shows the words
  // where the layout has put them.
  const watch = (nav) => {
    if (watched === nav) return
    watched = nav
    observer?.disconnect()
    observer = new MutationObserver(changed)
    observer.observe(nav, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] })
    prepare()
  }

  /**
   * The words at `fold` (0 column, 1 row) in a header that has `height` for
   * them, beside a logo of the size `logo`; `small`: which layout is in effect.
   */
  function paint(fold, small, height, logo) {
    const nav = list()
    if (!nav) return
    watch(nav)
    window.cancelAnimationFrame(frame)
    frame = 0
    // Whether the layout is still the one the words were last painted in.
    const same = lay === small
    lay = small
    const home = fold <= 0 || fold >= 1
    if (home && !last) return

    const now = performance.now()
    if (away) {
      const left = still?.matches ? 0 : Math.exp((paintedAt - now) / GOING_OVER)
      away = away.map((word) => word.map((value) => value * left))
      if (away.every((word) => word.every((value) => Math.abs(value) < 0.2))) away = null
    }
    paintedAt = now

    if (home && !away) {
      // The room for a chosen word's line belongs to the layout again.
      release(nav)
      atOnce(nav, () => window.__RED_NAV_SPACING__?.settle())
      last = null
      return
    }

    if (plan?.key !== key(nav)) {
      // Seen from the path they were on, or from where they are if they were
      // still gliding when the scroll began.
      const before = last
        ? plan && places(plan, fold, height, logo)
        : same && now - changedAt < AT_REST && read(nav)
      const next = measure(nav, small)
      if (!next) return
      if (before && !still?.matches) {
        const off = between(before, last ? places(next, fold, height, logo) : small ? next.small : next.large)
        away = off.map((word, index) => word.map((value, part) => value + (away?.[index]?.[part] || 0)))
      }
      plan = next
    }

    last = [fold, small, height, logo]
    nav.setAttribute("data-nav-folding", "")
    const base = small ? plan.small : plan.large
    const words = places(plan, fold, height, logo)
    items(nav).forEach((item, index) => {
      const word = words[index]
      const lies = base[index]
      if (!word || !lies) return
      const [x, y, size, lineX, lineY, lineSize] = parts(word).map((value, part) => value + (away?.[index]?.[part] || 0))
      const grown = size / lies.size
      item.style.transformOrigin = lies.origin
      item.style.translate = `${((x - lies.lies) / lies.scale).toFixed(2)}px ${((y - lies.top) / lies.scale).toFixed(2)}px`
      item.style.scale = grown.toFixed(4)
      const detail = item.querySelector(".nav-detail")
      if (!word.line || !lies.line) {
        for (const name of ["translate", "clip-path"]) detail?.style.removeProperty(name)
        return
      }
      // The line goes with its word, and has its own way of shrinking.
      item.style.setProperty("--nav-detail-fold", (lineSize / lies.line.size / grown).toFixed(4))
      detail.style.translate = `${((lineX / grown - lies.line.lies) / lies.scale).toFixed(2)}px ${((lineY / grown - lies.line.top) / lies.scale).toFixed(2)}px`
      const typed = plan.small[index].line.typed
      if (typed) {
        const shown = typed[Math.round(word.line.shown * (typed.length - 1))]
        detail.style.setProperty("clip-path", `inset(-4px ${((1 - shown) * 100).toFixed(2)}% -4px ${shown ? "-4px" : "0"})`, "important")
      } else {
        detail.style.removeProperty("clip-path")
      }
    })
    if (away) frame = window.requestAnimationFrame(() => { if (last) paint(...last) })
  }

  window.addEventListener("resize", prepare, { passive: true })
  // The same words at the same width may have been read at another size.
  const remeasure = () => {
    if (plan) plan.key = ""
    changed()
  }
  document.fonts?.addEventListener?.("loadingdone", remeasure)

  /**
   * The whole way at once, for a browser that goes it by itself: every word's moves at
   * `pieces` + 1 even places from the column (0) to the row (1), from where the layout in
   * effect (`small`) has it. `inside(fold)`: the header's `height` and `logo` there. A word
   * that had another way until now is `off` its new one by so much where the scroll stands
   * (`now`). If it lay still until then (`rested`), it goes that way from where it lay.
   */
  function way(small, pieces, inside, now, rested) {
    const nav = list()
    if (!nav) return null
    watch(nav)
    const at = (fold) => {
      const { height, logo } = inside(fold)
      return places(plan, fold, height, logo)
    }
    const another = plan?.key !== key(nav)
    const from = rested && plan && at(rested.fold)
    const were = another && plan?.width === window.innerWidth && !still?.matches
      ? at(now).map((word, index) => (from && rested.words[index]
        ? {
          right: rested.words[index].right + word.right - from[index].right,
          top: rested.words[index].top + word.top - from[index].top,
          size: rested.words[index].size * word.size / from[index].size,
        }
        : word))
      : null
    if (another) plan = measure(nav, small) || plan
    if (!plan) return null
    const are = were && at(now)
    // The room a chosen word's line takes, for the layout that is in effect now.
    const folding = nav.isFolding
    nav.isFolding = false
    touch().bare(() => atOnce(nav, () => window.__RED_NAV_SPACING__?.settle()))
    nav.isFolding = folding
    const base = small ? plan.small : plan.large
    const stops = Array.from({ length: pieces + 1 }, (_, index) => at(index / pieces))
    return items(nav).flatMap((item, index) => {
      const lies = base[index]
      if (!lies || !stops[0][index]) return []
      const frames = stops.map((words) => {
        const [x, y, size] = parts(words[index])
        // From where it is painted at rest: what room it makes for a line is the guard's.
        return { x: (x - lies.right) / lies.scale, y: (y - lies.top) / lies.scale, scale: size / lies.size }
      })
      const typed = plan.small[index].line?.typed
      const line = lies.line && stops[0][index].line && stops.map((words, stop) => {
        const [, , , lineX, lineY, lineSize] = parts(words[index])
        const grown = frames[stop].scale
        const shown = typed ? typed[Math.round(words[index].line.shown * (typed.length - 1))] : 1
        return {
          x: (lineX / grown - lies.line.lies) / lies.scale,
          y: (lineY / grown - lies.line.top) / lies.scale,
          scale: lineSize / lies.line.size / grown,
          cut: `inset(-4px ${((1 - shown) * 100).toFixed(2)}% -4px ${shown ? "-4px" : "0px"})`,
        }
      })
      const [was, is] = [were?.[index], are?.[index]]
      const off = was && is && { x: (was.right - is.right) / lies.scale, y: (was.top - is.top) / lies.scale, scale: was.size / is.size, grown: is.size / lies.size }
      return [{ item, detail: item.querySelector(".nav-detail"), origin: lies.origin, frames, line, off }]
    })
  }

  /** Where the words lie at the large end or the `small` one, gliding there or at rest. */
  function rested(small) {
    const nav = list()
    const words = nav && touch().bare(() => read(nav))
    return words && { words, fold: small ? 1 : 0 }
  }

  /** The words back to their layout: somebody else has them from here on. */
  function letGo() {
    const nav = list()
    window.cancelAnimationFrame(frame)
    frame = 0
    away = null
    last = null
    if (nav) release(nav)
  }

  /** Whether the menu is another one by now than the last way was made for. */
  const stale = () => {
    const nav = list()
    return Boolean(nav) && plan?.key !== key(nav)
  }

  return { paint, remeasure, rested, way, stale, release: letGo }
}

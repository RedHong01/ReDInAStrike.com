// The opening. Every time the front page is loaded it is set like type, line by line (Red, 2026-12-29: 「用排版吧」).
//
// The rule under the header runs from left to right. The name is set where it starts, stroke by stroke; the menu where it
// arrives. The next line follows a beat later: one edge crosses it, and grounds, captions and the rule below come out from
// behind that edge. Where a ground is complete its picture is printed on it, from the top down.
//
// Nothing of the page is touched. It lies there finished, under slips of its own paper, and the slips are drawn away: so
// the last frame is the page, nothing shifts, and what the browser counts as painted is painted. The slips move by
// transform only and are handed over beforehand; a busy page cannot hold them up. Every step waits for what it shows:
// the name for its drawing, the words for their typeface, a picture for its file. On a slow line that is the progress.
(() => {
  // In whole frames of a 60 Hz screen, so that the beat is even: one line's run, and how far the next stays behind it;
  // the strokes and the words of the first line; a picture's print, and the frame its ground lies there before it.
  const RUN = 433, STEP = 133, BEAT = 67, STROKE = 100, WORD = 133, WORD_STEP = 33, PRINT = 300, DRY = 17
  // Whoever starts to use the page has it within this time; and no wait is longer than this. A line does not wait long for
  // the colour of a ground: it goes, and the ground then comes with its picture.
  const HURRY = 150, PATIENCE = 8000, GROUND_PATIENCE = 250, TYPE_PATIENCE = 900
  // The site's own curves (styles.css): a surface that travels, a thing that settles, print.
  const SURFACE = [0.42, 0, 0.58, 1], SETTLE = [0.22, 1, 0.36, 1], LIGHT = [0.16, 1, 0.3, 1]

  const query = new URLSearchParams(location.search), asked = query.has("opening")
  const site = new URL(document.body.dataset.base || "./", location.href).pathname
  const home = location.pathname === site || location.pathname === `${site}index.html`
  // With every refresh (Red, 2026-12-29: 「每一次刷新，就能够被唤起一次」) and every fresh visit. Not on the way back; not for one
  // who has seen it and is led here by another page of the site; not for a link to a category or a project; not for those
  // who ask for stillness. A page that is driven by a test opens at once, unless the test asks for the opening
  // (audit-opening.mjs).
  let seen = false
  try { seen = sessionStorage.getItem("red-opening") === "1" } catch {}
  const kind = performance.getEntriesByType("navigation")[0]?.type, refreshed = kind === "reload"
  const led = !refreshed && seen && document.referrer.startsWith(location.origin + site)
  if (!home || location.hash || matchMedia("(prefers-reduced-motion: reduce)").matches) return
  if (!asked && (led || kind === "back_forward" || navigator.webdriver)) return
  try { sessionStorage.setItem("red-opening", "1") } catch {}
  // A refresh starts the page anew, from its top, where the opening begins. Left to itself the browser takes the reader
  // back to where they were, in the middle of it. It has that task again once the page has loaded and is set, or is left
  // before that (refreshed once more, a link): the history keeps the setting together with the page.
  const restoring = (way) => { try { history.scrollRestoration = way } catch {} }
  // (Firefox has made up its mind by now and goes there all the same, unless the page is scrolled before.)
  if (refreshed) { restoring("manual"); scrollTo(0, 0); addEventListener("pagehide", () => restoring("auto"), { once: true }) }
  const giveBack = () => {
    if (!refreshed) return
    const done = () => setTimeout(() => restoring("auto"))
    if (document.readyState === "complete") done()
    else addEventListener("load", done, { once: true })
  }

  const wide = innerWidth, app = document.getElementById("app"), css = (curve) => `cubic-bezier(${curve})`
  // When, on a curve, has this share of the way been covered?
  const timeAt = ([a, b, c, d], share) => {
    if (share <= 0) return 0
    if (share >= 1) return 1
    const at = (m, n, t) => 3 * m * t * (1 - t) ** 2 + 3 * n * t * t * (1 - t) + t ** 3
    let low = 0, high = 1
    for (let i = 0; i < 24; i += 1) { const mid = (low + high) / 2; if (at(b, d, mid) < share) low = mid; else high = mid }
    return at(a, c, low)
  }

  // Two layers: one lies on the header and stays with it, one lies on the page, passes under the header and scrolls.
  const layer = (css) => {
    const box = document.createElement("div")
    box.setAttribute("aria-hidden", "true")
    box.dataset.opening = ""
    box.style.cssText = `pointer-events:none;left:0;top:0;width:100%;height:0;${css}`
    document.body.append(box)
    return box
  }
  const onPage = layer("position:absolute;z-index:19"), onHead = layer("position:fixed;z-index:21")
  // On the iPhone Duo's outer screen the page is seen past its right edge, by so much (side-strip.js, which is not here yet),
  // and the header's rule runs on to the edge of the screen. What is fixed is not seen there: that end has a layer of its own.
  const beside = wide < 500 && typeof GestureEvent !== "undefined" && matchMedia("(hover: none) and (pointer: coarse)").matches ? [outerWidth, screen.width].map((all) => all - wide).find((more) => more > 60 && more < 120) || 0 : 0
  const onSide = beside ? layer(`position:absolute;z-index:22;left:${wide}px;width:${beside}px;height:0`) : null
  const slip = (box, [x, y, w, h], colour, from) => {
    const piece = document.createElement("div")
    piece.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${colour};transform-origin:${from};will-change:transform`
    box.append(piece)
    return piece
  }
  const PAPER = "var(--paper)"

  const moves = new Set(), waiting = new Set()
  let hurried = false, over = false, built = false
  const note = (window.__RED_OPENING__ = { version: 1, state: "setting", lines: 0, length: 0 })
  const settled = () => {
    if (over || moves.size || waiting.size || !built) return
    end()
  }
  function end() {
    if (over) return
    over = true
    onPage.remove()
    onHead.remove()
    onSide?.remove()
    for (const [type, act] of exits) removeEventListener(type, act, true)
    giveBack()
    note.state = "set"
    note.end = performance.now()
  }
  // Draws a slip away. `at` is the moment on the opening's own clock, which starts with the first line.
  const draw = (piece, frames, at, duration, curve) => {
    const wait = Math.max(0, at - clock())
    const move = piece.animate(frames, { delay: hurried ? 0 : wait, duration: hurried ? HURRY : duration, easing: css(curve), fill: "both" })
    moves.add(move)
    move.finished.then(() => { moves.delete(move); piece.remove(); settled() }, () => {})
    return move
  }
  const across = [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], down = [{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }]
  let lead = null
  const clock = () => (lead?.startTime == null ? 0 : document.timeline.currentTime - lead.startTime)

  // ---- The way out -------------------------------------------------------------------------------------------------------
  // What still lies there is drawn away at once, on the way it was going; a picture that has not come yet is left to the page.
  const hurry = () => {
    if (hurried || over) return
    hurried = true
    note.hurried = performance.now()
    for (const move of moves) { const { endTime } = move.effect.getComputedTiming(); move.updatePlaybackRate(Math.max(1, (endTime - (move.currentTime || 0)) / HURRY)) }
    if (built) setTimeout(end, HURRY + 40)
  }
  const exits = [["wheel", hurry], ["touchmove", hurry], ["pointerdown", hurry], ["keydown", hurry], ["resize", () => { if (innerWidth !== wide) end() }]]
  for (const [type, act] of exits) addEventListener(type, act, { passive: true, capture: true })
  // ---- The first line: rule, name, menu -------------------------------------------------------------------------------
  // Until the page's own header is there, a copy of its rule and its name stands in the same place: measured on a header
  // laid out by the site's own styles, which is gone again before anything is painted.
  const model = document.createElement("div")
  // Its height is set by the script, which is not here yet: three heights, as in readHeaderMetrics (main.js).
  model.style.setProperty("--header-height", `${wide >= 1120 ? 200 : wide >= 760 ? 210 : 186}px`)
  model.innerHTML = '<header class="site-header"><div class="header-inner"><a class="brand"><span class="brand-square"><img class="brand-logo" alt=""></span></a></div><div class="header-rule"></div></header>'
  app.append(model)
  const box = (node) => { const r = node.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }
  const name = box(model.querySelector(".brand-logo")), rule = box(model.querySelector(".header-rule"))
  model.remove()
  const copies = []
  const copy = (node, [x, y, w, h], more) => { node.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${more}`; onHead.append(node); copies.push(node); return node }
  copy(document.createElement("div"), rule, "background:rgba(var(--rich-black-rgb),var(--header-rule-alpha))")
  const drawing = copy(new Image(), name, "object-fit:contain")
  drawing.alt = ""
  drawing.src = new URL("assets/logo-vector.svg", document.body.dataset.base || location.href).href

  const run = [0, rule[1] - 1, wide + beside, rule[3] + 2]
  lead = draw(slip(onHead, run, PAPER, "100% 50%"), across, 0, RUN, SURFACE)
  if (onSide) {
    // One edge crosses both. (Here from the page's edge on.) The rule lies on its own paper: that of the column
    // (side-strip.js) comes under it meanwhile, and through each other the two were darker than the one on the page.
    Object.assign(onSide.style, { height: `${rule[1] + rule[3] + 2}px`, overflow: "clip" })
    const end = document.createElement("div"), ink = "rgba(var(--rich-black-rgb),var(--header-rule-alpha,0.82))"
    end.style.cssText = `position:absolute;left:0;top:${rule[1]}px;width:${beside}px;height:${rule[3]}px;background:linear-gradient(${ink},${ink}),${PAPER}`
    onSide.append(end)
    draw(slip(onSide, [-wide, ...run.slice(1)], PAPER, "100% 50%"), across, 0, RUN, SURFACE)
  }
  // The four characters stand in two rows on a field of 80 by 103, and under them ReDInAStrikE: four words, as its capitals
  // say. Each character is set together with its word, by the same edge: 刹 ReD, 那 In, 繁 A, 紅 StrikE.
  const unit = name[3] / 103, left = name[0] + (name[2] - 80 * unit) / 2, part = (x, y, r, b) => slip(onHead, [left + x * unit, name[1] + y * unit, (r - x) * unit, (b - y) * unit], PAPER, "100% 50%")
  const strokes = [[part(-2, -2, 39.6, 43.5), part(-2, 91.4, 24.75, 105)], [part(39.6, -2, 82, 43.5), part(24.75, 91.4, 36.5, 105)], [part(-2, 43.5, 38.8, 91.4), part(36.5, 91.4, 45.85, 105)], [part(38.8, 43.5, 82, 91.4), part(45.85, 91.4, 82, 105)]]
  // However late its drawing comes, the name keeps its beat.
  const setName = () => { const from = Math.max(33, clock()); strokes.forEach((pieces, i) => pieces.forEach((piece) => draw(piece, across, from + i * BEAT, STROKE, SETTLE))) }
  const held = (promise, limit) => {
    const key = {}
    waiting.add(key)
    const free = () => waiting.delete(key)
    return Promise.race([promise.catch(() => {}), new Promise((done) => setTimeout(done, limit))]).then(() => { free(); return !over })
  }
  // There, and drawn under its slip. Not decode(): the browser would then keep the picture at another size, and scale it differently.
  const arrived = (picture) => new Promise((done) => {
    const there = () => requestAnimationFrame(() => requestAnimationFrame(done))
    if (picture.complete && picture.naturalWidth) return there()
    picture.addEventListener("load", there, { once: true })
    picture.addEventListener("error", done, { once: true })
  })
  if (drawing.complete && drawing.naturalWidth) setName()
  else held(arrived(drawing), PATIENCE).then((go) => { if (go) setName(); settled() })

  // ---- The lines below, as soon as the page has laid them out ------------------------------------------------------------
  const face = (node) => { const s = getComputedStyle(node); return `${s.fontWeight} ${s.fontSize} ${s.fontFamily.split(",")[0]}` }
  const withType = (node, act) => {
    const font = node && face(node)
    if (!font || document.fonts.check(font)) return act()
    held(document.fonts.load(font), TYPE_PATIENCE).then((go) => { if (go) act(); settled() })
  }
  function build() {
    built = true
    if (scrollY > 2) return end()
    const real = app.querySelector(".brand-logo"), bare = () => copies.splice(0).forEach((node) => node.remove())
    // How far the copy stood from the real name: nothing, or the layout has changed under it (audit-opening.mjs).
    if (real) { const [x, y, w, h] = box(real); note.shift = Math.max(Math.abs(x - name[0]), Math.abs(y - name[1]), Math.abs(w - name[2]), Math.abs(h - name[3])) }
    if (real?.complete && real.naturalWidth) bare()
    else if (real) held(arrived(real), PATIENCE).then((go) => { if (go) bare(); settled() })

    // The menu: one slip for each word, edge to edge, so nothing shows between them. It is set when the rule gets there.
    const words = [...app.querySelectorAll(".nav-item .nav-title")], places = words.map(box)
    const slips = places.map(([x, y, w, h], i) => {
      const above = i ? (places[i - 1][1] + places[i - 1][3] + y) / 2 : y - 6, below = i < places.length - 1 ? (y + h + places[i + 1][1]) / 2 : y + h + 8
      return slip(onHead, [x - 5, above, w + 10, below - above], PAPER, "100% 50%")
    })
    const arrives = RUN * timeAt(SURFACE, Math.min(...places.map(([x]) => x)) / wide)
    withType(words[0], () => { const from = Math.max(arrives, clock()); slips.forEach((piece, i) => draw(piece, across, from + i * WORD_STEP, WORD, SETTLE)) })

    // A line is a row of cards or, where the cards stand under each other, a card; the rule below belongs to it.
    const lines = []
    for (const row of app.querySelectorAll(".project-row")) {
      const [x, y, w, h] = box(row), cards = [...row.querySelectorAll(".project-card")], tops = cards.map((card) => box(card)[1])
      if (y >= innerHeight) break
      const stacked = cards.length > 1 && tops[1] - tops[0] > 40
      if (!stacked) lines.push({ x, w, top: y, bottom: y + h + 1, cards })
      else { lines.push({ x, w, top: y, bottom: tops[1] + 1.5, cards: [cards[0]] }); lines.push({ x, w, top: tops[1] + 1.5, bottom: y + h + 1, cards: [cards[1]] }) }
    }
    const set = lines.filter((line) => line.top < innerHeight)
    note.lines = set.length
    note.length = set.length * STEP + RUN + DRY + PRINT
    // Over the page's own paper lies paper; over a card's ground a slip of that ground, which hides its picture.
    for (const line of set) {
      line.prints = line.cards.flatMap((card) => {
        const media = card.querySelector(".project-media"), picture = media?.querySelector("img")
        if (!picture) return []
        // A booklet's cover lies on its shadow, which goes a little beyond the frame (styles.css, .card-shadow): printed
        // as one. Over it there is room up to the rule, under it down to the words of the caption.
        const [x, y, w, h] = box(media), beyond = card.dataset.booklet ? h * 0.12 : 0, meta = card.querySelector(".project-meta")
        const over = Math.max(0, Math.min(beyond, y - line.top - 1)), under = Math.min(beyond, (meta && parseFloat(getComputedStyle(meta).paddingTop)) || 0)
        return [{ card, media, picture, piece: slip(onPage, [x, y - over, w, h + over + under], PAPER, "50% 100%") }]
      })
    }
    for (const line of set) line.cover = slip(onPage, [line.x - 2, line.top, line.w + 4, line.bottom - line.top], PAPER, "100% 50%")

    // A ground is given with the project, or taken from the picture once that is there (applyDominantMediaBackground in
    // main.js). A line sets off when it knows the grounds it will lay, or has waited its while.
    const known = ({ card, media, picture }) => {
      const is = () => card.dataset.mediaBgMode === "fixed" || card.dataset.booklet || media.classList.contains("has-media-background")
      if (is()) return []
      return [new Promise((done) => {
        const watch = new MutationObserver(() => { if (is()) { watch.disconnect(); done() } })
        watch.observe(media, { attributes: true, attributeFilter: ["class"] })
        arrived(picture).then(() => setTimeout(done, 240))
      })]
    }
    const run = async () => {
      let start = 0
      for (const line of set) {
        const unknown = line.prints.flatMap(known)
        if (unknown.length && !(await held(Promise.all(unknown), Math.max(0, start + STEP - clock()) + GROUND_PATIENCE))) return
        start = Math.max(start + STEP, clock())
        for (const { media, picture, piece } of line.prints) {
          const ground = getComputedStyle(media).backgroundColor, bare = !ground || ground === "transparent" || /^rgba\(.*, 0\)$/.test(ground)
          if (!bare) piece.style.background = ground
          if (bare || ground === getComputedStyle(document.body).backgroundColor) piece.style.boxShadow = "0 0 0 1px var(--paper)"
          const [x, , w] = box(media), full = start + RUN * timeAt(SURFACE, (x + w - line.x) / line.w) + DRY, print = () => draw(piece, down, full, PRINT, LIGHT)
          if (picture.complete && picture.naturalWidth) print()
          else held(arrived(picture), PATIENCE).then((go) => { if (go) print(); settled() })
        }
        draw(line.cover, across, start, RUN, SURFACE)
      }
      settled()
    }
    withType(app.querySelector(".project-meta *") || app.querySelector(".project-meta"), run)
    // Somebody was using the page before there was one: now that it is there, it is theirs.
    if (hurried) setTimeout(end, HURRY + 40)
  }
  if (app.querySelector(".project-row")) build()
  else {
    const watch = new MutationObserver(() => { if (!app.querySelector(".project-row")) return; watch.disconnect(); if (!over) build() })
    watch.observe(app, { childList: true, subtree: true })
  }
  setTimeout(() => { if (!built) end() }, PATIENCE)

})()

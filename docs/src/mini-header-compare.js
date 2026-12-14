/*
 * Mini-header compare mode (2026-12-13).
 *
 * Red asked for the header to "narrow into the mini version" on scroll at
 * every breakpoint, the way a drawer's lead does, and to see two readings of
 * that side by side:
 *
 *   A  The site masthead collapses 1:1 with the scroll: one pixel of scroll
 *      removes one pixel of header, so its painted bottom stays welded to the
 *      content beneath (the drawer lead's mapping). Lives in main.js
 *      (readHeaderMetrics); this file only sets the flag.
 *   B  An open card preview pins under the masthead at every breakpoint and
 *      narrows 1:1 into the drawer's mini bar (title + date). Once at its
 *      minimum it stays pinned while the catalogue scrolls beneath it, and is
 *      released where the catalogue ends, like the desktop preview today.
 *
 * Off unless the URL carries ?mini=a | b | ab | off (kept for the tab in
 * sessionStorage so in-site navigation keeps it); ?mini=none clears it.
 * Visitors without the parameter get the site exactly as before.
 */
(() => {
  const STORAGE_KEY = "red-mini-header-compare"
  const CHANGE_EVENT = "red:mini-header-change"
  const root = document.documentElement

  function parseMode(value) {
    const text = String(value ?? "").trim().toLowerCase()
    if (text === "none") return null
    const a = /a/.test(text)
    const b = /b/.test(text)
    return a && b ? "ab" : a ? "a" : b ? "b" : "off"
  }

  function readStoredMode() {
    try {
      return sessionStorage.getItem(STORAGE_KEY)
    } catch {
      return null
    }
  }

  function storeMode(mode) {
    try {
      if (mode) sessionStorage.setItem(STORAGE_KEY, mode)
      else sessionStorage.removeItem(STORAGE_KEY)
    } catch {}
  }

  const urlValue = new URLSearchParams(location.search).get("mini")
  let mode = urlValue !== null ? parseMode(urlValue) : parseMode(readStoredMode() ?? "none")
  storeMode(mode)

  function applyModeFlag() {
    if (!mode) {
      delete root.dataset.miniHeader
      return
    }
    // Space-separated tokens: CSS reads [data-mini-header~="b"], main.js reads "a".
    root.dataset.miniHeader = mode === "ab" ? "a b" : mode
  }
  applyModeFlag()
  if (!mode) return

  const bEnabled = () => /(^|\s)b(\s|$)/.test(root.dataset.miniHeader || "")

  /* ---------------------------------------------------------------------- */
  /* Variant B: the open preview pins and narrows into the drawer's mini bar */
  /* ---------------------------------------------------------------------- */

  const CARD_ATTR = "data-preview-mini"
  const COLLAPSING_ATTR = "data-preview-mini-collapsing"
  const ROW_ATTR = "data-preview-mini-row"
  // Longest interior transition on the compact states (styles.css: summary
  // max-height 220ms, picture fade 260ms) plus a frame.
  const INTERIOR_SETTLE_MS = 300
  const COMPRESSED_ATTR = "data-project-detail-header-compressed"
  const MINIMIZED_ATTR = "data-project-detail-header-minimized"
  const LIVE_PREVIEW_SELECTOR = [
    ".catalog .project-card.is-project-preview[data-project-preview-ready=\"true\"]",
    ":not([data-project-detail-open])",
    ":not(.project-preview-exit-ghost)",
    ":not(.project-preview-expand-ghost)",
  ].join("")

  const state = {
    card: null,
    row: null,
    open: 0,
    t: 0,
    rowGap: 0,
    runway: -1,
    tracks: "",
    paddingTop: 0,
    paddingBottom: 0,
    cardMarginBottom: 0,
    holdUntil: 0,
  }

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
  const px = (value) => Number.parseFloat(value) || 0

  function liveCard() {
    if (!bEnabled()) return null
    const card = document.querySelector(LIVE_PREVIEW_SELECTOR)
    if (!card) return null
    if (card.closest(".catalog")?.hasAttribute("data-filter-phase")) return null
    return card
  }

  function visibleChildren(row) {
    return [...row.children].filter((child) => getComputedStyle(child).display !== "none")
  }

  function attach(card) {
    const row = card.closest(".project-row")
    if (!row) return
    const rowStyle = getComputedStyle(row)
    state.card = card
    state.row = row
    state.open = 0
    state.t = 0
    state.runway = -1
    state.tracks = ""
    state.holdUntil = 0
    state.rowGap = px(rowStyle.rowGap)
    state.cardMarginBottom = px(getComputedStyle(card).marginBottom)
    row.style.setProperty("--preview-mini-base-mb", rowStyle.marginBottom)
    card.style.setProperty("--preview-mini-base-mb", `${state.cardMarginBottom}px`)
    row.setAttribute(ROW_ATTR, "true")
    card.setAttribute(CARD_ATTR, "true")
  }

  function release() {
    const { card, row } = state
    if (card) {
      for (const name of [CARD_ATTR, COLLAPSING_ATTR]) card.removeAttribute(name)
      // The compact/minimum flags are shared with the drawer lead. Only clear
      // them while the drawer does not own this card.
      if (card.getAttribute("data-project-detail-open") !== "true") {
        card.removeAttribute(COMPRESSED_ATTR)
        card.removeAttribute(MINIMIZED_ATTR)
      }
      for (const name of [
        "--preview-mini-open", "--preview-mini-t", "--preview-mini-p",
        "--preview-mini-pt", "--preview-mini-pb", "--preview-mini-base-mb",
        "--preview-mini-rows", "--preview-mini-copy-row",
      ]) card.style.removeProperty(name)
    }
    if (row) {
      row.removeAttribute(ROW_ATTR)
      row.style.removeProperty("grid-template-rows")
      row.style.removeProperty("--preview-mini-runway")
      row.style.removeProperty("--preview-mini-base-mb")
    }
    state.card = null
    state.row = null
    state.t = 0
  }

  // The card's unpinned (flow) top. A sticky card reports where it is pinned,
  // so read the edge it would sit on from what is not sticky: the visible
  // sibling before it, or the row's own content edge.
  function cardFlowTop(card, row) {
    let previous = card.previousElementSibling
    while (previous && getComputedStyle(previous).display === "none") previous = previous.previousElementSibling
    if (previous) return previous.getBoundingClientRect().bottom + state.rowGap
    const rowStyle = getComputedStyle(row)
    return row.getBoundingClientRect().top + px(rowStyle.borderTopWidth) + px(rowStyle.paddingTop)
  }

  // A sticky box can only travel inside its parent's content box. Give the
  // row one empty trailing track that reaches the catalogue's end, and take
  // the same height back as negative margin, so the card can stay pinned
  // without moving a single following row.
  function syncRunway(card, row) {
    const catalog = card.closest(".catalog")
    if (!catalog) return
    const extent = state.runway > 0 ? state.runway + state.rowGap : 0
    const naturalBottom = row.getBoundingClientRect().bottom - extent
    const catalogRect = catalog.getBoundingClientRect()
    const catalogBottom = catalogRect.bottom - px(getComputedStyle(catalog).paddingBottom)
    const runway = Math.max(0, Math.round(catalogBottom - naturalBottom))
    const tracks = `repeat(${visibleChildren(row).length}, auto)`
    if (Math.abs(runway - state.runway) < 1 && tracks === state.tracks) return
    state.runway = runway
    state.tracks = tracks
    if (runway > 0) {
      row.style.setProperty("grid-template-rows", `${tracks} ${runway}px`)
      row.style.setProperty("--preview-mini-runway", `${runway + state.rowGap}px`)
    } else {
      row.style.removeProperty("grid-template-rows")
      row.style.setProperty("--preview-mini-runway", "0px")
    }
  }

  function setFlag(card, name, on) {
    if (on === card.hasAttribute(name)) return
    if (on) card.setAttribute(name, "true")
    else card.removeAttribute(name)
  }

  function measureAndApply() {
    const { card, row } = state
    if (!card?.isConnected || !row?.isConnected) {
      release()
      return
    }
    syncRunway(card, row)

    const header = document.querySelector("[data-site-header]")
    const headerBottom = header ? header.getBoundingClientRect().bottom : 0
    const now = performance.now()
    if (!card.hasAttribute(COLLAPSING_ATTR)) {
      // Natural layout with its interior settled: this is the footprint the
      // card hands back as margin while it narrows.
      state.open = card.getBoundingClientRect().height
      const copyStyle = getComputedStyle(card.querySelector(".project-preview-copy") || card)
      state.paddingTop = px(copyStyle.paddingTop)
      state.paddingBottom = px(copyStyle.paddingBottom)
      // Keep the layout's own tracks (one row beside the picture, or a 0px
      // picture row above the copy) and only let the last one shrink.
      const tracks = getComputedStyle(card).gridTemplateRows.split(/\s+/).filter((track) => /px$/.test(track))
      state.rows = tracks.length > 1 ? `${tracks.slice(0, -1).join(" ")} minmax(0, 1fr)` : "minmax(0, 1fr)"
      state.copyRow = /^\d+$/.test(copyStyle.gridRowStart) ? copyStyle.gridRowStart : "auto"
    }
    const width = window.innerWidth
    // The drawer lead's minimum (requestProjectDetailHeaderUpdate in main.js).
    const mini = Math.min(state.open, width < 560 ? 76 : width < 980 ? 84 : 92)
    const travel = Math.max(1, state.open - mini)
    // One pixel of scroll past the header seam removes one pixel of height.
    const t = clamp(headerBottom - cardFlowTop(card, row), 0, travel)
    const progress = t / travel
    state.t = t > 0.25 ? t : 0

    // The slab keeps its explicit footprint until its interior has settled:
    // the summary and title re-expand over ~220ms after the compact states
    // clear, and an auto height would grow under the reader meanwhile (and
    // scroll anchoring would chase it). Same contract as the drawer lead.
    const interiorCompact = card.hasAttribute(COMPRESSED_ATTR) || card.hasAttribute(MINIMIZED_ATTR)
    if (state.t > 0 || interiorCompact) state.holdUntil = now + INTERIOR_SETTLE_MS
    const holding = state.t > 0 || now < (state.holdUntil || 0)
    if (holding) {
      card.style.setProperty("--preview-mini-open", `${state.open.toFixed(2)}px`)
      card.style.setProperty("--preview-mini-t", `${state.t.toFixed(2)}px`)
      card.style.setProperty("--preview-mini-p", (state.t / travel).toFixed(4))
      card.style.setProperty("--preview-mini-pt", `${state.paddingTop.toFixed(2)}px`)
      card.style.setProperty("--preview-mini-pb", `${state.paddingBottom.toFixed(2)}px`)
      card.style.setProperty("--preview-mini-rows", state.rows || "minmax(0, 1fr)")
      card.style.setProperty("--preview-mini-copy-row", state.copyRow || "auto")
      if (state.t <= 0) scheduleSettle()
    }
    setFlag(card, COLLAPSING_ATTR, holding)
    // Same thresholds and dead bands as the drawer lead
    // (applyProjectDetailHeaderProgress in main.js).
    const compressed = card.hasAttribute(COMPRESSED_ATTR)
    setFlag(card, COMPRESSED_ATTR, progress > (compressed ? 0.18 : 0.24))
    const minimized = card.hasAttribute(MINIMIZED_ATTR)
    setFlag(card, MINIMIZED_ATTR, progress > (minimized ? 0.64 : 0.7))
  }

  function update() {
    const card = liveCard()
    if (card !== state.card) {
      if (state.card) release()
      if (card) attach(card)
    }
    if (!state.card) return
    // Preview motions own the card (and snapshot it) while they run.
    if (root.hasAttribute("data-project-preview-transition")) return
    measureAndApply()
  }

  let frame = 0
  function requestUpdate() {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      update()
    })
  }

  // Release the held footprint once the interior has settled, even if the
  // reader has stopped scrolling by then.
  let settleTimer = 0
  function scheduleSettle() {
    if (settleTimer) return
    settleTimer = window.setTimeout(() => {
      settleTimer = 0
      requestUpdate()
    }, INTERIOR_SETTLE_MS + 20)
  }

  function startB() {
    // After the header (priority 10) has written this frame's height.
    if (window.__RED_SCROLL_FRAME__?.subscribe) {
      window.__RED_SCROLL_FRAME__.subscribe((snapshot) => {
        if (snapshot && !snapshot.windowScroll) return
        update()
      }, { priority: 12 })
    } else {
      window.addEventListener("scroll", requestUpdate, { passive: true })
    }

    window.addEventListener("resize", () => {
      // Breakpoints change the natural height; measure again from scratch.
      if (state.card) release()
      requestUpdate()
    }, { passive: true })

    // Opening the drawer measures the card's natural geometry synchronously in
    // the click handler. Hand the card back first, so the drawer's own lead
    // takes over the same pinned, 1:1 collapse from the right footprint.
    window.addEventListener("click", (event) => {
      if (!state.card) return
      if (!state.card.contains(event.target)) return
      release()
    }, { capture: true })

    // A preview becomes live when it is marked ready and stops being live when
    // a retract, a drawer or a category change takes it over. Re-evaluate in
    // the same task (a microtask, before paint), only when the answer changes
    // or a preview motion hands the card back.
    new MutationObserver(() => {
      const card = liveCard()
      if (card !== state.card) update()
      else if (state.card && !root.hasAttribute("data-project-preview-transition")) requestUpdate()
    }).observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-project-preview-ready", "data-project-detail-open", "data-project-preview-transition", "data-filter-phase"],
    })

    window.addEventListener(CHANGE_EVENT, () => {
      if (!bEnabled() && state.card) release()
      requestUpdate()
    })

    document.fonts?.ready?.then(() => {
      if (state.card && state.t <= 0) requestUpdate()
    })
    requestUpdate()
  }

  /* ---------------------------------------------------------------------- */
  /* Compare switch                                                          */
  /* ---------------------------------------------------------------------- */

  const OPTIONS = [
    { mode: "off", label: "现状" },
    { mode: "a", label: "A 顶栏" },
    { mode: "b", label: "B 预览" },
    { mode: "ab", label: "A+B" },
  ]

  function setMode(next) {
    if (next === mode) return
    mode = next
    storeMode(mode)
    applyModeFlag()
    try {
      const url = new URL(location.href)
      url.searchParams.set("mini", mode)
      history.replaceState(history.state, "", url)
    } catch {}
    window.dispatchEvent(new Event(CHANGE_EVENT))
    syncSwitch()
  }

  let switchElement = null
  function syncSwitch() {
    switchElement?.querySelectorAll("button").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.mode === mode ? "true" : "false")
    })
  }

  function mountSwitch() {
    if (switchElement?.isConnected) return
    switchElement = document.createElement("div")
    switchElement.className = "mini-compare"
    switchElement.setAttribute("role", "group")
    switchElement.setAttribute("aria-label", "Mini header compare")
    switchElement.innerHTML = `<span class="mini-compare-label">mini header</span>${OPTIONS
      .map((option) => `<button type="button" data-mode="${option.mode}">${option.label}</button>`)
      .join("")}`
    switchElement.addEventListener("click", (event) => {
      const button = event.target.closest?.("button[data-mode]")
      if (button) setMode(button.dataset.mode)
    })
    document.body.appendChild(switchElement)
    syncSwitch()
  }

  window.__RED_MINI_HEADER_COMPARE__ = Object.freeze({
    get mode() { return mode },
    setMode,
    get state() {
      return {
        card: state.card?.getAttribute("aria-label") || null,
        open: state.open,
        t: state.t,
        runway: state.runway,
      }
    },
    update,
  })

  function start() {
    mountSwitch()
    startB()
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true })
  } else {
    start()
  }
})()

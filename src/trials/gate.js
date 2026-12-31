// Versions of the site under trial, side by side with the present one (Red,
// 2026-12-28: no branches; the trials live in main and are looked at in a
// developer's panel). Shift+T opens the panel, 1 to 4 choose, G shows the grid.
//
// This script stands first in the page's head, on the local server only: the
// build takes its block out of index.html (scripts/build.mjs). It
// says what is on trial before anything is painted, so a reload shows no other
// layout first. As long as nothing is on trial it sets nothing and loads nothing.
//
// What is on trial is kept for this tab alone (sessionStorage): the same address
// in any other tab, in other conversations too, shows the site as it is.
// `?trial=grid` on the address opens a version directly.
//
// Apart from these: how a booklet is closed again between Sheet and Book (sheets.js). There the new way
// is what one sees at first; its strip comes with the first press of one of the two buttons.
// `?closes=now` (or fold) opens it with that, and `?eye=still` (less, far) with that way of looking at it.
(() => {
  const KEY = "red-trials"
  const here = new URL("./", document.currentScript.src)
  const VERSIONS = ["now", "grid", "sheet", "late"]
  const DEFAULTS = { version: "now", span: 6, gutter: 20, margin: 20, guide: false, open: false, closes: navigator.webdriver ? "now" : "fold", eye: "still" } // (a check looks at the site as it is)

  const state = { ...DEFAULTS }
  try { Object.assign(state, JSON.parse(sessionStorage.getItem(KEY)) || {}) } catch {}
  const asked = new URLSearchParams(location.search).get("trial")
  if (asked !== null) state.version = asked
  if (!VERSIONS.includes(state.version)) state.version = "now"
  const closes = new URLSearchParams(location.search).get("closes") // (sheets.js)
  if (closes !== null) state.closes = closes
  const eye = new URLSearchParams(location.search).get("eye")
  if (eye !== null) state.eye = eye
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)) } catch {} }

  const root = document.documentElement
  const hasGrid = (version = state.version) => version === "grid" || version === "sheet"

  let sheet = null
  function apply() {
    const wanted = hasGrid() || state.guide || state.open
    if (wanted && !sheet) {
      sheet = document.createElement("link")
      sheet.rel = "stylesheet"
      sheet.href = new URL("trials.css", here).href
      document.head.append(sheet)
    }
    root.toggleAttribute("data-trial-grid", hasGrid())
    root.toggleAttribute("data-trial-sheet", state.version === "sheet")
    if (state.version === "grid" && Number(state.span) === 8) root.setAttribute("data-trial-span", "8")
    else root.removeAttribute("data-trial-span")
    // The guide has its lines whatever is on trial.
    for (const name of ["margin", "gutter"]) {
      if (wanted) root.style.setProperty(`--grid-${name}`, `${state[name]}px`)
      else root.style.removeProperty(`--grid-${name}`)
    }
  }

  // Another layout is, to the page, another width of the window: all that was
  // measured is measured again, the reader keeps the place, and the columns
  // glide to where they now stand (main.js, on "resize"). It compares widths to
  // know that, so for two frames the window says it is a quarter pixel wider.
  const native = Object.getOwnPropertyDescriptor(window, "innerWidth") || Object.getOwnPropertyDescriptor(Window.prototype, "innerWidth")
  let settling = 0
  function measureAgain() {
    cancelAnimationFrame(settling)
    Object.defineProperty(window, "innerWidth", { configurable: true, get: () => native.get.call(window) + 0.25 })
    window.dispatchEvent(new Event("resize"))
    settling = requestAnimationFrame(() => {
      settling = requestAnimationFrame(() => {
        Object.defineProperty(window, "innerWidth", native)
        window.dispatchEvent(new Event("resize"))
      })
    })
  }

  // The scripts are chosen as the page loads. Those that dither-lab.js would load
  // are answered with an empty one (an import map, in force for this page only),
  // and late-dots.js loads the real ones when it is time.
  function loadDotsLate() {
    const lab = new URL("../dither-lab.js", here)
    const late = new URL("late-dots.js", here).href
    const request = new XMLHttpRequest()
    request.open("GET", lab.href, false)
    try { request.send() } catch { return }
    if (request.status !== 200) return
    const urls = [...request.responseText.matchAll(/^import (?:\{[^}]*\} from )?"(\.\/[^"]+)"/gm)]
      .map(([, name]) => name)
      .filter((name) => !/dither-default|native-halftone-bypass/.test(name))
      .map((name) => new URL(name, lab).href)
    const map = document.createElement("script")
    map.type = "importmap"
    map.textContent = JSON.stringify({
      imports: Object.fromEntries(urls.map((url) => [url, new URL("no-dots.js", here).href])),
      scopes: { [late]: Object.fromEntries(urls.map((url) => [url, url])) },
    })
    document.head.append(map)
    window.__RED_LATE_DOTS__ = urls
    document.addEventListener("DOMContentLoaded", () => { import(late) }, { once: true })
  }

  const listeners = new Set()
  window.__RED_TRIALS__ = {
    versions: VERSIONS,
    defaults: DEFAULTS,
    get state() { return { ...state } },
    subscribe(listener) { listeners.add(listener) },
    /** `reload`: also where nothing about the scripts has changed. */
    set(change, { reload = false } = {}) {
      const was = { ...state }
      Object.assign(state, change)
      if (!VERSIONS.includes(state.version)) state.version = "now"
      save()
      if (reload || (was.version === "late") !== (state.version === "late")) {
        location.reload()
        return
      }
      const other = (hasGrid() || hasGrid(was.version)) && ["version", "span", "margin", "gutter"].some((name) => was[name] !== state[name])
      const styled = Boolean(sheet)
      apply()
      if (other && styled) measureAgain()
      else if (other) sheet.addEventListener("load", measureAgain, { once: true })
      listeners.forEach((listener) => listener())
    },
  }
  save()
  // Once is enough: left on the address, it would outrank the panel on a reload.
  if (asked !== null || closes !== null || eye !== null) {
    const address = new URL(location.href)
    for (const name of ["trial", "closes", "eye"]) address.searchParams.delete(name)
    history.replaceState(history.state, "", address)
  }
  apply()
  if (state.version === "late") loadDotsLate()

  // (Not while a script drives the browser: a check looks at the site, unless it asks for the strip.)
  if (!navigator.webdriver || closes !== null) window.addEventListener("click", (event) => {
    if (event.target.closest?.(".pm-caption [data-view]")) import(new URL("sheets.js", here).href).then((strip) => strip.come())
  }, { capture: true })

  let panel = null
  const openPanel = () => { panel ||= import(new URL("panel.js", here).href) }
  if (state.open || state.guide) document.addEventListener("DOMContentLoaded", openPanel, { once: true })
  window.addEventListener("keydown", (event) => {
    // By the key, not by the letter: a Chinese input method gives it another name.
    if (event.code !== "KeyT" || !event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return
    if (event.target.closest?.("input:not([type=range]), textarea, select, [contenteditable]")) return
    event.preventDefault()
    window.__RED_TRIALS__.set({ open: !state.open })
    openPanel()
  })
})()

// The scripts that turn pictures into dots, once the first screen stands.
//
// They have nothing to do on an untouched home page. The first trial of this
// (September 2026) waited for a category. Since then every project that opens
// turns the other cards into dots too, so a card counts as well: whatever is
// pointed at, pressed or focused, a card or a category, loads them, and so does
// the first idle moment after the page has loaded. A click that is faster than
// they are waits for them and is then given on, so nothing starts halfway.
const START = "[data-project-card], .nav-item[data-nav-category]"
const urls = window.__RED_LATE_DOTS__ || []

let loading = null
let ready = false
function load() {
  loading ||= (async () => {
    for (const url of urls) document.head.append(Object.assign(document.createElement("link"), { rel: "modulepreload", href: url }))
    // In their own order: the preset has to be there before what listens to it.
    for (const url of urls) await import(url)
    ready = true
    performance.mark("red-late-dots")
  })()
  return loading
}

const meant = (event) => { if (event.target.closest?.(START)) load() }
for (const type of ["pointerover", "pointerdown", "focusin"]) window.addEventListener(type, meant, { capture: true, passive: true })

window.addEventListener("click", (event) => {
  if (ready || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const target = event.target.closest?.(START) && event.target
  if (!target) return
  event.preventDefault()
  event.stopImmediatePropagation()
  load().finally(() => {
    ready = true
    if (target.isConnected) target.dispatchEvent(new MouseEvent("click", event))
  })
}, { capture: true })

// An address that opens a project, or a category chosen already.
const atHome = new URL(document.body.dataset.base || "/", location.href).pathname === location.pathname
if (!atHome || document.querySelector(".catalog[data-active-filter]")) load()
else {
  const idle = () => window.requestIdleCallback ? requestIdleCallback(load, { timeout: 2400 }) : setTimeout(load, 1200)
  if (document.readyState === "complete") idle()
  else window.addEventListener("load", idle, { once: true })
}

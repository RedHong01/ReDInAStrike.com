// Only this small loader is part of the catalog. WebGL and the controls arrive
// when a publication is near the viewport, or the workbench is requested.
const mounted = new Map()
let runtimePromise
let cssPromise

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
  return Promise.all([runtimePromise, cssPromise]).then(([runtime]) => runtime)
}

export function enhancePrintMockups(root = document) {
  root.querySelectorAll("[data-print-mockup]").forEach((host) => {
    if (mounted.has(host)) return
    const record = { observer: null, engine: null, cancelled: false }
    mounted.set(host, record)
    const start = async () => {
      record.observer?.disconnect()
      try {
        const { mountPrintMockup, printPublications } = await loadRuntime()
        if (record.cancelled || !host.isConnected) return
        // In a case study the object is embedded, frameless; its paper and
        // light controls live in the studio, opened on the same page. Its
        // canvas may run to the full width of the drawer's lead, padding
        // included, so a lifted page's shadow is never cut at the sides.
        // It is drawn over the site header and the drawer's title bar at all
        // times (lift), leaving the drawer only once the drawer has settled.
        const id = host.dataset.printMockup
        record.engine = mountPrintMockup(host, printPublications[id], {
          mode: "embed",
          bleed: host.closest(".case-print-lead"),
          lift: { container: host.closest(".project-detail-drawer") },
          start: Number(host.dataset.printStart || 0),
          onOpenStudio: (config) => openWorkbench(id, config).catch(() => {}),
        })
      } catch {
        if (!record.cancelled) host.textContent = "The interactive preview could not load. The full print sheets are below."
      }
    }
    if (typeof IntersectionObserver === "function") {
      record.observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) start()
      }, { rootMargin: "300px" })
      record.observer.observe(host)
    } else start()
  })
}

export function destroyPrintMockups(root) {
  for (const [host, record] of mounted) {
    if (!root.contains(host)) continue
    record.cancelled = true
    record.observer?.disconnect()
    record.engine?.destroy()
    mounted.delete(host)
  }
}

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

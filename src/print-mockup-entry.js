// Only this small loader is part of the catalog. WebGL and the controls arrive
// when a publication is near the viewport, or the workbench is requested.
const mounted = new Map()
let runtimePromise, runtimeNow = null
let cssPromise
let hangPromise
let hangCssPromise
let scenePromise
let sceneCssPromise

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

// A drawer section of hanging scenes: stages under the drawer's ink rule,
// each a [data-print-hang] host the runtime mounts into, then the flat
// artwork as plates (the same markup as main.js gddPlates, so the plates
// lift, open in the lightbox and take the dither like every other plate).
export const printSectionRenderers = {
  // A baked scene, full bleed across the window (Red, 13 Dec: 「这个横向两边应该是full bleed」):
  // the stage takes back the plate field's side padding (the same clamp as
  // .gdd-plates in styles.css); its caption keeps the inset. The camera keeps
  // its vertical angle, so a wider stage shows more of the scene's sides.
  // The width is definite: with width auto, aspect-ratio turns max-height
  // into a max-width and the stage would stop short of the right edge.
  // The rendered still holds its place (and stays, if WebGL2 is missing); the
  // stage's box is set here so nothing moves when the runtime and its sheet
  // arrive.
  scene(section, { escapeHtml, gddPair, imageSourceAttrs }) {
    const stages = section.scenes.map((scene) => `
        <figure class="case-scene" style="grid-column:1 / -1;margin:0">
          <div class="case-scene-stage" data-print-scene="${escapeHtml(scene.id)}" style="position:relative;width:calc(100% + 2 * clamp(20px, 4vw, 78px));margin:0 calc(-1 * clamp(20px, 4vw, 78px));aspect-ratio:3 / 2;max-height:calc(100vh - 180px);min-height:240px;background:#000;overflow:hidden">
            <img class="ps-still" ${imageSourceAttrs(scene.still)} alt="${escapeHtml(scene.alt || section.title)}" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block" />
          </div>
          ${scene.help ? `<figcaption class="gdd-note" style="margin-top:10px">${gddPair(scene.help)}</figcaption>` : ""}
        </figure>`).join("")
    return `
    <section class="framer-case-section gdd-section gdd-plates-section case-scene-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      ${section.intro ? `<p class="gdd-intro">${gddPair(section.intro)}</p>` : ""}
      <div class="gdd-plates">${stages}</div>
      ${section.note ? `<p class="gdd-note">${gddPair(section.note)}</p>` : ""}
    </section>`
  },
  hang(section, { escapeHtml, gddPair, imageSourceAttrs }) {
    const stages = section.scenes.map((scene) => `
        <figure class="case-hang">
          <div class="case-hang-stage" data-print-hang="${escapeHtml(scene.id)}"></div>
          <figcaption class="case-hang-caption"><span class="case-hang-title">${escapeHtml(scene.title)}</span>${scene.help ? `<span class="case-hang-help">${escapeHtml(scene.help)}</span>` : ""}</figcaption>
        </figure>`).join("")
    const plates = (section.plates || []).map((plate) => {
      const style = [
        plate.span ? `--plate-span:${plate.span}` : "",
        plate.offset ? `--plate-offset:${plate.offset}` : "",
        plate.rotate ? `--plate-rotate:${plate.rotate}deg` : "",
      ].filter(Boolean).join(";")
      return `
        <figure class="gdd-plate" style="${style}">
          <div class="project-media">
            <img ${imageSourceAttrs(plate.image)} alt="${escapeHtml(plate.alt || section.title)}" loading="lazy" decoding="async" />
          </div>
          ${plate.label ? `<figcaption>${escapeHtml(plate.label)}</figcaption>` : ""}
        </figure>`
    }).join("")
    return `
    <section class="framer-case-section gdd-section gdd-plates-section case-hang-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      ${section.intro ? `<p class="gdd-intro">${gddPair(section.intro)}</p>` : ""}
      <div class="case-hang-row case-hang-row--${escapeHtml(section.scene)}">${stages}</div>
      ${plates ? `<div class="gdd-plates">${plates}</div>` : ""}
      ${section.note ? `<p class="gdd-note">${gddPair(section.note)}</p>` : ""}
    </section>`
  },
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

// The scenes further down an article start as the reader comes near them. Their
// shaders are compiled from now on (print-gl-prepare.js), so that the start
// does not hold up the scroll that brings them in.
export function enhancePrintMockups(root = document) {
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
  root.querySelectorAll("[data-print-mockup]").forEach((host) => {
    if (mounted.has(host)) { mounted.get(host).engine?.start(); return }
    const record = { observer: null, engine: null, cancelled: false }
    mounted.set(host, record)
    const start = async () => {
      record.observer?.disconnect()
      try {
        const runtime = await loadRuntime()
        if (record.cancelled || !host.isConnected) return
        record.engine = mountBook(host, runtime)
      } catch {
        // The picture stays, with a word under it.
        if (!record.cancelled) host.insertAdjacentHTML("beforeend", '<p class="gdd-note">The interactive preview could not load. The full print sheets are below.</p>')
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

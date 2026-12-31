import { printPublications, paperStocks } from "./print-mockup-data.js"
import { sayPages } from "./booklet-folios.js"
import { PaperRenderer, pageTextureFit, primeFibre } from "./print-paper-renderer.js"
import {
  bookLayout, bookCamera, cameraRay, projectToStage, rayAtHeight, hitStack, leafPose, leafPoint, restingBend, foldTilt, solveGrip,
  heldPose, turnCenter, glide, glideAt, stageReach, stackPose, mixLies, stepLeaf, landingAngle, landingBrake, liftGoal, LIFT_SECONDS, GLIDE_SECONDS, FOLDED_GLIDE_SECONDS, studioLight, paperMechanics, fitOverscan, fitLoupe, clamp, mix, smoothstep, wrapperFaces, saddleLies, stackFoldAt, foldPoint, fanOutline, hitFan, shareRoll, FAN_STRIP, FOLD_LOWER,
} from "./print-paper-model.js"
import { ALONE, HEADS, lookAt, looseAt, planLoose, smallPage, staplesAt, stitchesAt, wireLight, LOOSENED, UNSEEN } from "./print-loose-model.js"
import { legsAt, STITCHES } from "./print-staples.js"
import { besidePage } from "./side-room.js"
export { printPublications }

const PI = Math.PI
// How far the canvas runs past the stage, as fractions of the stage. Embedded,
// the sides come from the bleed element instead (see layoutCanvas); the room
// above holds a page lifted towards the viewer, the room below its shadow,
// which falls away from a light above the book.
const EMBED_OVERSCAN = { top: 0.3, bottom: 0.7 }
const STUDIO_OVERSCAN = { left: 0.08, right: 0.08, top: 0.2, bottom: 0.2 }
// The loupe (see zoom): up to 3×, which the detail textures still resolve.
const ZOOM_MAX = 3
// Lifted and zoomed, the canvas covers the window and this much more above and
// below it (of the window's height), so the page can scroll a little before
// the canvas is laid out again (see loupeLayout).
const LOUPE_SCROLL_ROOM = 0.35
// Taken apart, a book is drawn where the window is, and so many px further up and down.
const SPARE = 240
// Folded (a narrow stage, foldWanted): a leaf that comes down beside the page
// goes on round behind it in the same swing, from this far above it (radians),
// in this time. A turn back brings it round first; it lifts before it has come
// to lie flat, this far into that.
const ROUND_FROM = 0.5, WRAP_SECONDS = 0.5, UNWRAP_SECONDS = 0.42, UNWRAP_LIFTS = 0.6
// The turn onto a closed back cover swings all the pages behind out from there,
// and the turn from it folds them back: a whole booklet, so it takes its time,
// whatever the leaf does (a hand that has the leaf takes it along).
const PACK_SECONDS = { auto: 0.55, held: 0.35, free: 0.5 }
// How fast a page sinks while it waits for the book to clear its place (rad/s).
const SINK = 0.3
// A window that becomes narrow folds the book, one that becomes wide opens it
// (see "from wide to narrow"): how long that takes, and the share of it that the
// pages take to go round, the innermost and the outermost, and the book to come to
// its new size. The pages lead, and the book grows into the room they leave. The
// inside ones have to stay ahead of the outermost: only their heads are printed
// (FAN_STRIP), and behind it the blank rest of them would come into sight.
// Meanwhile a hand has it off the table, by so much of a page width.
const REFIT_SECONDS = 0.85, REFIT_ROUND = [0.62, 0.74], REFIT_FIT = [0.14, 1], REFIT_RAISED = 0.2
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])
const backgrounds = { stone: "#e8e7df", white: "#f9f9f6", dark: "#292b29" }
const stockKeys = ["grain", "curl", "roughness", "inkGloss", "showThrough", "caliper", "gsm"]
const ranges = [["grain", 0, 1], ["curl", 0, 1], ["light", -1, 1], ["tilt", 0, 35], ["gsm", 40, 350], ["caliper", 50, 400], ["roughness", 0.18, 1], ["inkGloss", 0, 1], ["showThrough", 0, 0.2], ["lightElevation", 25, 85], ["softness", 0, 1], ["exposure", 0.7, 1.3]]
let instanceId = 0

// Ahead of a mounting: the fibre tiles of the papers a publication opens on.
export function preloadPrintPublication(id) {
  const publication = printPublications[id]
  const version = publication?.versions?.find((entry) => entry.id === publication.defaultVersion) || publication?.versions?.[0]
  for (const stock of [version?.stock || publication?.stock, publication?.wrapper?.stock]) if (Object.hasOwn(paperStocks, stock)) primeFibre(paperStocks[stock].fibre)
}

// options.mode:
//   "studio" (default) – the full tool: title, navigation and Paper & light.
//   "embed" – a frameless object for a case study, after Paper Mono, Pentagram
//             and Made Thought: no box, no title (the drawer header already
//             names the project), one caption line; Paper & light opens the
//             studio through options.onOpenStudio.
// options.start: spread to open on. options.config: initial settings.
// options.still (embed): the engine's own first frame as a picture, already
// on the page (print-stills.js). It holds the stage in place of the flat pages
// until the first complete frame, as long as the book lies as it opened.
// options.hold: leave the renderer, which takes the main thread and the GPU,
// until start() is called; the object is on the page before that.
// options.frame (embed): the element whose custom properties give the stage its
// height (.case-print-lead in styles.css): --pm-lead-open for a book lying open,
// --pm-lead-tall for a folded one, --pm-upright (1: this window calls for the tall
// one) and --pm-fit, which of the two the stage has, 0 to 1. That last one is the
// controller's: the frame takes its new height as the book folds or opens.
// options.bleed (embed): an element the canvas may run to the full width of,
// ignoring its padding, so the shadow is never cut at the stage's sides. It
// clips sideways, so the page never scrolls; it is restored on destroy.
export function mountPrintMockup(host, publication, options = {}) {
  if (!publication?.pages?.length) throw new Error("A print mockup needs at least one page")
  host.printMockup?.destroy()
  const embed = options.mode === "embed"
  const uid = `print-mockup-${++instanceId}`
  // publication.versions: the same sheets printed another way (OFF SCREEN on
  // red film). Each brings its own pages and stock; the caption switches
  // between them (setVersion). The page count is the same in every version.
  const versions = Array.isArray(publication.versions) && publication.versions.length > 1 ? publication.versions : null
  const versionOf = (id) => versions?.find((entry) => entry.id === id) || null
  const versionPages = (id) => (versionOf(id)?.pages?.length === publication.pages.length ? versionOf(id).pages : publication.pages)
  // publication.wrapper: a loose sheet of another stock folded round the
  // booklet and printed outside only (Enlargements' rice paper cover). It is a
  // leaf of its own at each end, its faces carrying that stock (page.paper),
  // its insides blank. Folios still count the booklet's own pages.
  const wrapper = publication.wrapper && Object.hasOwn(paperStocks, publication.wrapper.stock) ? publication.wrapper : null
  const wrapped = (list) => wrapperFaces(list, wrapper, wrapper && paperStocks[wrapper.stock])
  const lead = wrapper ? 2 : 0
  // publication.defaultVersion: the version it opens on (else the first).
  let variant = versions ? (versionOf(publication.defaultVersion) || versions[0]).id : null, pendingVariant = null
  let pages = wrapped(versionPages(variant))
  const aspect = clamp(Number(publication.aspect) || 1.294, 0.4, 3)
  const book = { ...publication, aspect, pages }
  // A French-folded publication (plies 2): see bookLayout.
  const plies = Math.max(1, Math.round(publication.plies || 1))
  const stockId = Object.hasOwn(paperStocks, publication.stock) ? publication.stock : "uncoated"
  const versionStock = (id) => (Object.hasOwn(paperStocks, versionOf(id)?.stock) ? versionOf(id).stock : stockId)
  const stockSettings = (id) => Object.fromEntries(stockKeys.map((key) => [key, paperStocks[id][key]]))
  const defaults = { stock: stockId, ...stockSettings(stockId), light: -0.52, lightElevation: 55, softness: 0.6, exposure: 1, tilt: 0, background: "stone", quality: "auto" }
  // It opens on its version's stock.
  let settings = { ...defaults, stock: versionStock(variant), ...stockSettings(versionStock(variant)) }
  let layout = bookLayout(book, settings, paperStocks[settings.stock]), openLayout = layout
  let view = "book", spread = 0, sheet = 0, turn = null, pointer = null
  // Where the book lies: the place the camera looks at, in page widths from the
  // spine. It moves on its own (stepPlace), during a turn and for a moment after
  // it, so what is drawn and what lies under the pointer both ask here.
  const place = glideAt(0)
  // Which layout it has: 0 it lies open in a wide stage, 1 it is folded in a tall
  // one, between them on its way (see "from wide to narrow").
  const refit = { x: 0, v: 0, goal: 0, from: 0, high: 0, page: 0, most: 0, odd: 0, ends: null, waited: 0, near: false, faced: false, still: false }
  // Whether it is bound: 0 the book, 1 taken apart, the page that is read alone, between
  // them on its way (see "from book to sheets"). way: what that is planned to be, while it
  // lasts; pictures: the page that each sheet shows on it; then: what was asked for meanwhile.
  const loose = { x: 0, v: 0, goal: 0, way: null, pictures: null, backs: null, room: null, waited: 0, near: false, still: false, gone: 0, then: null }
  let zoom = { s: 1, x: 0, y: 0 }, zoomGoal = null, pinch = null, gesture = null, zoomSettle = 0, lastClip = ""
  const touches = new Map()
  let frame = 0, lastTime = 0, visible = true, destroyed = false, renderer = null, renderCount = 0, stage = { width: 0, height: 0 }
  const events = new AbortController()
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const resolveUrl = (src) => (/^(data:|blob:)/.test(src) ? src : new URL(src, document.body.dataset.base || new URL("../", location.href).href).href)
  const range = (name, label, min, max, step = 1) => `<label class="pm-setting"><span>${label}<output data-value="${name}"></output></span><input type="range" data-setting="${name}" min="${min}" max="${max}" step="${step}" aria-label="${label}" /></label>`
  const versionMarkup = versions ? `<span class="pm-versions" role="group" aria-label="Printed on">${versions.map((entry) => `<button type="button" data-version="${escape(entry.id)}" aria-pressed="${entry.id === variant}">${escape(entry.label)}</button>`).join("")}</span>` : ""
  const stageMarkup = `<div class="pm-stage"><canvas class="pm-canvas" aria-hidden="true"></canvas><div class="pm-hit" tabindex="0" role="img" aria-describedby="${uid}-help"></div><div class="pm-fallback" hidden></div><div class="pm-error" role="status" hidden></div></div>`
  // Not ready from the start: the canvas stays out of sight until it has a
  // complete frame.
  host.innerHTML = embed ? `<div class="print-mockup print-mockup--embed" id="${uid}" data-ready="false">
    ${stageMarkup}
    <div class="pm-caption"><span class="pm-counter" role="status" aria-live="polite" aria-atomic="true"></span><span class="pm-meta" id="${uid}-help">Drag a page to turn it. Pinch to zoom.</span><span class="pm-caption-actions"><button type="button" data-step="-1" aria-label="Previous page">←</button><button type="button" data-step="1" aria-label="Next page">→</button><span class="pm-views" role="group" aria-label="Print view"><button type="button" data-view="book" aria-pressed="true">Book</button><button type="button" data-view="sheet" aria-pressed="false">Sheet</button></span>${versionMarkup}${options.onOpenStudio ? `<button type="button" data-studio>Paper &amp; light ↗</button>` : ""}</span></div>
  </div>` : `<div class="print-mockup" id="${uid}">
    <div class="pm-head"><div><span class="pm-eyebrow">An interactive print study</span><h3 class="pm-title">${escape(publication.title)}</h3></div><div class="pm-views" role="group" aria-label="Print view"><button type="button" data-view="book" aria-pressed="true">Book</button><button type="button" data-view="sheet" aria-pressed="false">Sheet</button>${versionMarkup}</div></div>
    ${stageMarkup}
    <div class="pm-footer"><span class="pm-meta" id="${uid}-help">Drag a page to turn it. Pinch to zoom.</span><div class="pm-navigation"><button type="button" data-step="-1" aria-label="Previous page">←</button><span class="pm-counter" role="status" aria-live="polite" aria-atomic="true"></span><button type="button" data-step="1" aria-label="Next page">→</button></div></div>
    <details class="pm-controls"><summary>Paper &amp; light</summary><div class="pm-settings">
      <h4 class="pm-setting-group">01 / Paper</h4>
      <label class="pm-setting"><span>Paper stock</span><select data-setting="stock" aria-label="Paper stock">${Object.entries(paperStocks).map(([key, value]) => `<option value="${key}">${value.label}</option>`).join("")}</select></label>
      ${range("caliper", "Thickness", 50, 400, 5)}${range("gsm", "Weight", 40, 350, 5)}${range("curl", "Handling (grain direction)", 0, 1, 0.01)}
      <p class="pm-readout" data-readout aria-live="polite"></p>
      ${range("grain", "Paper grain", 0, 1, 0.01)}${range("roughness", "Surface roughness", 0.18, 1, 0.01)}${range("inkGloss", "Ink gloss", 0, 1, 0.01)}${range("showThrough", "Reverse show-through", 0, 0.2, 0.005)}
      <h4 class="pm-setting-group">02 / Studio light</h4>
      ${range("light", "Light direction", -1, 1, 0.01)}${range("lightElevation", "Light elevation", 25, 85)}${range("softness", "Shadow softness", 0, 1, 0.01)}${range("exposure", "Exposure", 0.7, 1.3, 0.01)}${range("tilt", "Viewing angle", 0, 35)}
      <label class="pm-setting"><span>Backdrop</span><select data-setting="background" aria-label="Backdrop"><option value="stone">Warm gray</option><option value="white">Gallery white</option><option value="dark">Charcoal</option></select></label>
      <h4 class="pm-setting-group">03 / Preview</h4>
      <label class="pm-setting"><span>Rendering quality</span><select data-setting="quality" aria-label="Rendering quality"><option value="auto">Balanced</option><option value="high">High detail</option><option value="economy">Economy</option></select></label>
      <div class="pm-actions"><button type="button" data-reset>Reset</button><button type="button" data-save>Save preset</button></div><label class="pm-setting"><span>Load preset</span><input type="file" accept="application/json,.json" data-preset aria-label="Load print mockup preset" /></label></div></details>
    <p class="pm-source"><a data-original target="_blank" rel="noopener">Open original artwork ↗</a><span> · ${escape(publication.subtitle || `${pages.length} pages`)}</span></p>
  </div>`
  const root = host.firstElementChild, canvas = root.querySelector("canvas"), stageEl = root.querySelector(".pm-stage"), hitEl = root.querySelector(".pm-hit")
  const bleed = embed && options.bleed instanceof Element && options.bleed.contains(host) ? options.bleed : null
  const bleedClip = bleed?.style.overflowX
  const frameEl = embed && options.frame instanceof Element && options.frame.contains(host) && getComputedStyle(options.frame).getPropertyValue("--pm-upright").trim() ? options.frame : null
  // The two heights of its stage, laid out with it and never seen.
  const ends = frameEl ? ["--pm-lead-open", "--pm-lead-tall"].map((height) => { const end = document.createElement("i"); end.style.cssText = `position:absolute;left:0;top:0;width:0;height:var(${height});visibility:hidden;pointer-events:none`; stageEl.append(end); return end }) : null
  if (bleed) { bleed.style.overflowX = "clip"; root.style.overflowX = "visible" }
  let overscan = { left: 0, right: 0, top: 0, bottom: 0 }, canvasSize = { width: 0, height: 0 }, layoutRatio = 0
  // options.lift (embedded): the magazine is drawn above the page's sticky
  // chrome at all times, not only while a page turns (see liftCanvas).
  // lift.container, if given, is the drawer the mockup sits in: its
  // data-drawer-state ("open" while it opens, "settled", "closing") decides
  // when the canvas may leave it.
  const liftContainer = embed && options.lift && options.lift.container instanceof Element ? options.lift.container : null
  const liftEnabled = embed && Boolean(options.lift)
  const lift = { layer: null, active: false, left: 0, top: 0, frame: 0, inset: 0, wipe: null }
  let canvasOffset = { left: 0, top: 0 }
  // In a drawer nothing of the book ends at the page's right edge where the page is seen past it.
  const beside = () => (liftEnabled ? besidePage() : 0)
  // A book that waited for its drawer (options.hold) shows its spread first
  // and fetches the next ones a moment later, or as soon as a hand is on it.
  let calm = !options.hold, calmTimer = 0
  const unhurry = () => { calmTimer = setTimeout(hurry, 260) }
  const hurry = () => { if (calm || destroyed || root.dataset.ready !== "true") return; clearTimeout(calmTimer); calm = true; invalidate(); reachUnder(900) }
  // The small pictures of the sheets that lie under others come last of all, or as soon as a
  // hand comes near the button that takes the book apart.
  let underTimer = 0
  const reachUnder = (ms = 0) => { if (loose.near || destroyed) return; clearTimeout(underTimer); underTimer = setTimeout(() => { if (!destroyed && root.dataset.ready === "true") { loose.near = true; invalidate() } }, ms) }
  // The loupe's canvas window (see loupeLayout); hit: the enlarged book's
  // own input surface where it has run out past the stage (see liftHit).
  const loupe = { on: false, room: 0, outline: "" }
  const liftHit = liftEnabled ? document.createElement("div") : null
  if (liftHit) liftHit.className = "pm-lift-hit"
  const fallback = root.querySelector(".pm-fallback"), error = root.querySelector(".pm-error")
  let still = embed && options.still instanceof Element ? options.still : null
  if (still) { still.alt = ""; stageEl.prepend(still) }
  const dropStill = () => { still?.remove(); still = null }
  // How the book lies: the still shows it as it opened.
  const lying = () => [view, spread, variant, Boolean(layout.fold)].join()
  let opened = ""
  const counter = root.querySelector(".pm-counter"), original = root.querySelector("[data-original]")
  const on = (target, name, callback, options = {}) => target.addEventListener(name, callback, { ...options, signal: events.signal })

  /* ---------------- state helpers ---------------- */
  const stock = () => paperStocks[settings.stock]
  // A French-folded leaf is printed outside only, two plies thick: next to
  // nothing shows through from its reverse, and little light passes.
  const frameSettings = () => (plies > 1 ? { ...settings, showThrough: settings.showThrough * 0.06 } : settings)
  const currentPage = () => (view === "sheet" ? sheet : Math.min(spread * 2, pages.length - 1))
  const bounds = () => (view === "sheet" ? [sheet, pages.length - 1] : [spread, layout.maxSpread])
  const withReverse = (stack) => {
    if (!stack) return stack
    const reverseIndex = stack.pageIndex + (stack.side > 0 ? 1 : -1)
    // A see-through top sheet (rice paper) shows the next page of its stack.
    const see = (pages[stack.pageIndex]?.paper || stock()).seeThrough && stack.leaves > 1
    const under = see ? pages[stack.pageIndex + (stack.side > 0 ? 2 : -2)] || null : null
    return { ...stack, reverse: pages[reverseIndex] || null, under, cover: layout.isCover(Math.floor(stack.pageIndex / 2)) }
  }
  const sceneFor = (index, direction = 0) => {
    const scene = layout.scene(index, direction ? { direction } : null)
    return { ...scene, center: centerOf(index), ...(direction ? { centerTo: centerOf(index + direction) } : {}), stacks: scene.stacks.map(withReverse) }
  }
  // A wrapper's open flap lies beside its cover, which stays where it was
  // (layout.centerFor). Where the stage is too narrow for the flap beside the
  // still cover, the book moves over just enough to keep the flap on it.
  const fittedCenters = new Map()
  function centerOf(index, of = layout) {
    const c = of.centerFor(index)
    const side = wrapper && !alone() && !of.fold ? (index === 1 ? -1 : index === of.maxSpread - 1 ? 1 : 0) : 0
    if (!side || !stage.width || !stage.height) return c
    const key = [index, c, stage.width, stage.height, settings.tilt].join("/")
    if (!fittedCenters.has(key)) {
      const inside = (center) => {
        const camera = bookCamera({ stageWidth: stage.width, stageHeight: stage.height, aspect, center, tilt: settings.tilt })
        return [-1, 1].every((v) => { const x = projectToStage(camera, [side * 1.02, v * aspect / 2, 0], stage.width, stage.height)[0]; return side < 0 ? x >= 0 : x <= stage.width })
      }
      let fit = c
      if (!inside(c)) { let lo = 0, hi = c; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inside(mid)) lo = mid; else hi = mid } fit = lo }
      fittedCenters.set(key, fit)
    }
    return fittedCenters.get(key)
  }
  // The turn onto a closed back cover, or from it, lets the front cover be seen
  // whole for a moment, behind the last page. (Its inside only shines through a
  // little: no turn waits for that, or a quick reader would see none.)
  const closing = (scene) => layout.fold && scene.stacks.some((s) => s.fold !== s.foldTo)
  const pagesOf = (scene) => [...scene.stacks.flatMap((s) => [s.page, s.reverse, s.under]), ...(scene.leaf ? [scene.leaf.up, scene.leaf.down] : []), ...(closing(scene) ? [pages[0]] : [])].filter(Boolean)
  // The picture of all the pages' heads that the sheets behind are printed from
  // (publication.fan, a version's own; FAN_STRIP).
  const fanArt = (id = variant) => { const src = versionOf(id)?.fan ?? publication.fan; return src ? { page: { src, spare: true }, count: pages.length } : null }
  // Folded: the sheets behind the page now, from the inside out (layout.fan).
  // While a leaf goes round to them or comes from them it is the outermost one,
  // and the others close up or open out again as it goes.
  function fanNow(stacks) {
    if (!layout.fold) return null
    const rounding = turn && turn.phase !== "turn", left = stacks.find((s) => s.fold > 0)
    // Of all but the outermost only the head is seen. A sheet that becomes the
    // outermost one, or is it no longer, changes pictures half way, while it moves
    // and the leaf's roll lies over its own.
    const strip = (sheet, only) => (only && fanArt() ? { ...sheet, strip: true, from: FAN_STRIP.head } : sheet)
    if (rounding) {
      const { leaf, foldTop } = turn.scene, on = leaf.side > 0, inside = on ? spread : spread - 1
      const sheets = layout.fan(inside, turn.fold).map((sheet, i) => strip({ ...sheet, fold: 1, z0: foldTop - sheet.drop, over: foldTop }, i < inside - 1 || turn.fold >= 0.5))
      return [...sheets, { leafIndex: leaf.leafIndex, up: on ? leaf.down : leaf.up, down: on ? leaf.up : leaf.down, cover: leaf.cover, share: inside ? 1 : layout.lone, roll: shareRoll(layout.rolled, inside ? 1 : layout.lone, aspect), fold: turn.fold, lift: turn.lift, free: turn.free, z0: foldTop, over: foldTop }]
    }
    if (!left) return null
    if (between()) {
      // At the spine they are one: there the inside ones, a little further round,
      // must not come up through the outermost.
      const held = roundAt(1), z0 = mix(left.top, left.foldTop, held), share = 1 - smoothstep(0, 0.3, held)
      // (pile: they as a pile that lies open, for its edges and its shadow.)
      const pile = share > 0 ? { ...left, ...layout.profile(left.top, 0, left.leaves, 1) } : null, pose = pile && stackPose({ aspect, mech: layout.inner, ...pile })
      return layout.fan(left.leaves).map((sheet, i, { length }) => strip({
        ...sheet, fold: roundAt(length > 1 ? i / (length - 1) : 1), z0: z0 - sheet.drop, over: left.foldTop,
        // (Each bends at other places: a hair apart, one would cut through the other.)
        lies: pose && { pose, pile, share, drop: sheet.drop + (i < length - 1 ? 0.0015 : 0), key: left.top },
      }, i < length - 1))
    }
    const whole = left.fold !== left.foldTo || left.fold < 1
    // (A booklet stapled through the fold does not lie flat once they are back: they come to lie as it does.)
    const share = left.lies ? 1 - smoothstep(0, 0.3, left.fold) : 0, pile = share > 0 ? { ...left, ...layout.profile(left.top, 0, left.leaves, 1) } : null, pose = pile && stackPose({ aspect, mech: layout.inner, ...pile })
    return layout.fan(left.leaves).map((sheet, i) => strip({ ...sheet, fold: left.fold, z0: mix(left.top, left.foldTop, left.fold) - sheet.drop, over: left.foldTop, lies: pose && { pose, pile, share, drop: sheet.drop, key: left.top } }, i < left.leaves - 1 && !(whole && i === 0)))
  }
  // The booklet's own page number of a face, as it prints them (publication.folios,
  // booklet-folios.js), or its place in the pile; null on the wrapper.
  const folio = (index) => (pages[index] && !pages[index].wrapper ? publication.folios?.[index - lead] ?? String(index - lead + 1) : null)
  const canTurn = (direction) => view === "book" && spread + direction >= 0 && spread + direction <= layout.maxSpread
  // (A turn that can wait for its pages waits for the heads of those behind, too.)
  const turnReady = (direction) => !renderer || renderer.areReady([...pagesOf(sceneFor(spread, direction)), options.hold && layout.fold ? fanArt()?.page : null])

  function announce() {
    refit.faced = roundAt(1) >= 0.5
    const [index, max] = bounds()
    root.querySelectorAll("[data-step]").forEach((button) => { button.disabled = Number(button.dataset.step) < 0 ? index === 0 : index === max })
    // Folded, only the right-hand page faces the viewer.
    const faces = view === "sheet" ? [sheet] : refit.faced && pages[spread * 2] ? [spread * 2] : [spread * 2 - 1, spread * 2]
    const shown = faces.map(folio).filter(Boolean)
    const label = view === "book" && spread === 0 ? "Front cover" : shown.length ? sayPages(shown) : faces.some((index) => pages[index]) && (view === "sheet" || spread < layout.maxSpread) ? "Wrapper" : "Back cover"
    counter.textContent = label
    hitEl.setAttribute("aria-label", `${publication.title}. ${label}. ${pages[currentPage()].alt || "Print preview"}`)
    root.dataset.page = String(currentPage() + 1)
    root.dataset.view = view
    // A blank face (the inside of a wrapper) links the printed page before it.
    if (original) original.href = resolveUrl((pages[currentPage()].src ? pages[currentPage()] : pages[currentPage() - 1] || pages[0]).src)
    if (!renderer || root.dataset.ready !== "true") showFallback()
  }
  function showFallback() {
    if (still && (!opened || lying() === opened)) { fallback.hidden = true; return }
    dropStill()
    fallback.hidden = false
    fallback.replaceChildren()
    // page.fallback: what a flat picture of the face shows (a wrapper's face:
    // the two sheets as they lie together); a blank face shows nothing.
    const shown = (view === "sheet" ? [pages[sheet]] : layout.fold ? [pages[spread * 2] || pages[spread * 2 - 1]] : [pages[spread * 2 - 1], pages[spread * 2]]).filter((page) => page?.fallback || page?.src)
    shown.forEach((page) => {
      const image = new Image()
      image.src = resolveUrl(page.fallback || page.src)
      image.alt = page.alt || publication.title
      image.dataset.lightboxDisabled = "true"
      if (page.crop) {
        // A cropped spread needs a viewport rather than stretching the full
        // spread into a portrait. The original file remains linked below.
        const panel = document.createElement("div")
        panel.style.cssText = `width:${shown.length === 1 ? "70%" : "50%"};max-height:100%;position:relative;overflow:hidden;background:#fff;aspect-ratio:${1 / aspect};flex:0 1 auto;`
        image.style.cssText = `position:absolute;height:100%;width:${100 / page.crop[1]}%;max-width:none;object-fit:fill;left:${-page.crop[0] / page.crop[1] * 100}%;top:0;`
        image.onload = () => {
          const [x, y] = pageTextureFit(image.naturalWidth, image.naturalHeight, page.crop, aspect)
          image.style.width = `${x * 100 / page.crop[1]}%`
          image.style.height = `${y * 100}%`
          image.style.left = `${(1 - x) * 50 - page.crop[0] / page.crop[1] * x * 100}%`
          image.style.top = `${(1 - y) * 50}%`
          // Where it is narrower than the paper only this page's part of it, or a strip of
          // the page beside it stands in the margin (a hair less: the last column is of both).
          const [from, share] = page.crop
          if (x < 1) image.style.clipPath = `inset(0 ${(1 - from - share) * 100 + 0.1}% 0 ${from * 100 + 0.1}%)`
        }
        panel.append(image)
        fallback.append(panel)
      } else fallback.append(image)
    })
  }
  function showError(message, retry = false) {
    error.hidden = false
    error.textContent = message
    if (retry) {
      const button = document.createElement("button")
      button.type = "button"
      button.textContent = "Retry"
      on(button, "click", () => { error.hidden = true; renderer?.retry() })
      error.append(" ", button)
    }
  }
  // The canvas overscans the stage so a lifted page and its whole shadow are
  // never cut by the frame. It is sized here in px, at whole device pixels so
  // the backing store maps 1:1 onto the screen, and within the framebuffer
  // budget (the margins give way before the resolution does).
  function layoutCanvas() {
    if (!(stage.width > 0 && stage.height > 0)) return
    layoutRatio = globalThis.devicePixelRatio || 1
    let fit
    if (loupe.on) fit = loupeLayout()
    else {
      // While the stage takes another height the canvas has room for the taller of
      // the two, and keeps its size: a new one for every frame would cost too much.
      const high = frameEl && refitting() ? Math.max(refit.most, refit.ends[refit.goal]) : stage.height
      const want = embed ? { left: 0, right: 0, top: high * EMBED_OVERSCAN.top, bottom: high * EMBED_OVERSCAN.bottom }
        : { left: stage.width * STUDIO_OVERSCAN.left, right: stage.width * STUDIO_OVERSCAN.right, top: stage.height * STUDIO_OVERSCAN.top, bottom: stage.height * STUDIO_OVERSCAN.bottom }
      if (bleed) {
        // Client rects carry transforms (a drawer opening); the stage's layout
        // size does not, so measure the bleed in stage units.
        const s = stageEl.getBoundingClientRect(), b = bleed.getBoundingClientRect(), k = s.width / stage.width || 1
        want.left = Math.max(0, (s.left - b.left) / k)
        want.right = Math.max(0, (b.right + beside() - s.right) / k)
      }
      fit = fitOverscan(stage.width, high, want, layoutRatio, settings.quality)
      fit.bottom += high - stage.height
    }
    // Lifted, the canvas's top-left corner sits on the device pixel grid (the
    // stage itself may sit between pixels): the compositor never resamples
    // it, and the resting and loupe windows sample the book at the same phase,
    // so the switch between them at 1× is not even a sub-pixel shift. The
    // studio has no such switch and keeps its plain fit.
    const r = stageEl.getBoundingClientRect(), k = r.width / stage.width || 1
    if (liftEnabled && Math.abs(k - 1) < 1e-3) {
      const off = (v) => v * layoutRatio - Math.floor(v * layoutRatio + 1e-4)
      fit = { ...fit, left: fit.left + off(r.left - fit.left) / layoutRatio, top: fit.top + off(r.top - fit.top) / layoutRatio }
    }
    const width = Math.round((stage.width + fit.left + fit.right) * fit.scale) / fit.scale
    const height = Math.round((stage.height + fit.top + fit.bottom) * fit.scale) / fit.scale
    // The band still hidden under the chrome is measured from the canvas's
    // top edge: keep it on the same line of the page when that edge moves.
    const moved = fit.top - canvasOffset.top
    if (lift.inset > 0.01) lift.inset = Math.max(0, lift.inset + moved)
    if (typeof lift.wipe?.from === "number" && lift.wipe.from > 0.01) lift.wipe.from = Math.max(0, lift.wipe.from + moved)
    overscan = { left: fit.left / stage.width, right: (width - stage.width - fit.left) / stage.width, top: fit.top / stage.height, bottom: (height - stage.height - fit.top) / stage.height }
    canvasSize = { width, height }
    canvasOffset = { left: fit.left, top: fit.top }
    Object.assign(canvas.style, { left: lift.active ? "0px" : `${-fit.left}px`, top: lift.active ? "0px" : `${-fit.top}px`, width: `${width}px`, height: `${height}px` })
    if (liftHit) Object.assign(liftHit.style, { width: `${width}px`, height: `${height}px` })
    placeLift()
    renderer?.setSize(width, height)
  }
  /* ---------------- the loupe runs out over the page ---------------- */
  // Zoomed in a drawer, the enlarged book is not held inside the stage: like
  // a page lifted in a turn, it runs out over the drawer's copy, its title
  // bar and the site header, as far as the window. For that the lifted
  // canvas covers the window while the loupe is on (it scrolls with the page,
  // with LOUPE_SCROLL_ROOM to spare above and below), and returns to its own
  // overscan at 1×. Either change happens while the whole book is inside both
  // windows, at the first and last frames of a zoom, so no pixel changes then:
  // the book grows out from the stage and shrinks back into it.
  function loupeWanted() {
    // A book that is taken apart goes off to all sides of the window: the same canvas has the room
    // for that.
    const flies = Boolean(loose.way) && loosing()
    if (!liftEnabled || (!flies && zoom.s <= 1 && !zoom.x && !zoom.y && !zoomGoal)) return false
    // It starts only on a settled, lifted book; once on it lasts until 1×,
    // through a drawer that closes meanwhile (the zoom eases out then).
    return loupe.on || (lift.active && !lift.wipe)
  }
  // The page around the stage, in client px. Across: the window. Down: the
  // window, as far as the book can reach (zoomed to ZOOM_MAX and panned to
  // an edge, with the room its shadow has at 1×), never past the end of the
  // page (the canvas would lengthen it). The stage itself need not be inside:
  // scrolled far from the book, the canvas stays the window's size.
  function loupeEdges() {
    const s = stageEl.getBoundingClientRect()
    const width = (document.documentElement.clientWidth || innerWidth) + beside(), height = innerHeight
    const end = Math.max(height, document.body.getBoundingClientRect().bottom)
    const reachTop = s.top - ((1 + EMBED_OVERSCAN.top) * ZOOM_MAX - 1) * s.height
    const reachBottom = Math.min(end, s.bottom + ((1 + EMBED_OVERSCAN.bottom) * ZOOM_MAX - 1) * s.height)
    return { s, width, height, reachTop, reachBottom, room: height * LOUPE_SCROLL_ROOM }
  }
  // [top, bottom] of the window with `room` px more above and below, within
  // reach; out of reach, a sliver at the reach's edge (there is nothing to draw).
  function loupeSpan(e, room) {
    let top = Math.max(e.reachTop, -room), bottom = Math.min(e.reachBottom, e.height + room)
    if (bottom - top < 1) { top = clamp(top, e.reachTop, e.reachBottom - 1); bottom = top + 1 }
    return [top, bottom]
  }
  function loupeLayout() {
    const e = loupeEdges(), k = e.s.width / stage.width || 1, px = (v) => v / k
    const [needTop, needBottom] = loupeSpan(e, 0), [top, bottom] = loupeSpan(e, e.room)
    const need = { left: px(e.s.left), right: px(e.width - e.s.right), top: px(e.s.top - needTop), bottom: px(needBottom - e.s.bottom) }
    const fit = fitLoupe(stage.width, stage.height, need, { top: px(Math.max(0, needTop - top)), bottom: px(Math.max(0, bottom - needBottom)) }, layoutRatio, settings.quality)
    loupe.room = e.room * fit.fitted
    return fit
  }
  // Whether the loupe canvas still covers what it must with some scroll room
  // left; when it runs low, the next frame lays it out again.
  function loupeShort() {
    if (!loupe.on) return false
    const e = loupeEdges(), k = e.s.width / stage.width || 1
    const [wantTop, wantBottom] = loupeSpan(e, loupe.room * 0.4)
    if (wantBottom - wantTop <= 1) return false
    const top = e.s.top - canvasOffset.top * k, bottom = top + canvasSize.height * k, left = e.s.left - canvasOffset.left * k, right = left + canvasSize.width * k
    return top > wantTop + 0.5 || bottom < wantBottom - 0.5 || left > 0.5 || right < e.width - 0.5
  }
  // Over the bled-out book, input goes to the book: a surface in the lift
  // layer, clipped to the outline of the book as drawn, takes the same
  // pointer, wheel and gesture input as the stage while zoomed. Elsewhere
  // (the page beside an edge of the book) input passes through to the page.
  function outlineLiftHit(camera, stacks, fan) {
    if (!liftHit) return
    let x0 = Infinity, x1 = -Infinity, z = 0
    for (const stack of stacks) { x0 = Math.min(x0, stack.side < 0 ? -1.02 : 0); x1 = Math.max(x1, stack.side < 0 ? 0 : 1.02); z = Math.max(z, stack.top || 0) }
    // While a page turns: all the room it turns in. A cover that turns leaves no page
    // on its side, and the very tap that asked for it would go through to the page
    // under the enlarged book, and to a link there.
    const turning = turn && turn.mode !== "hover"
    if (turning) { x0 = -1.02; x1 = 1.02 }
    let outline = ""
    if (loupe.on && x1 > x0) {
      const h = aspect / 2 + 0.02
      // Folded, the pages behind take part: their roll beside the page, their
      // heads above it.
      const around = turning ? [[x1, h + 0.16, z], [x0, h + 0.16, z]] : fan ? fanOutline(fan) : [[x0, h, z]]
      outline = `polygon(${[[x0, -h, z], [x1, -h, z], [x1, h, z], ...around].map((point) => {
        const [x, y] = projectToStage(camera, point, stage.width, stage.height)
        return `${(x + canvasOffset.left).toFixed(1)}px ${(y + canvasOffset.top).toFixed(1)}px`
      }).join(", ")})`
    }
    if (outline !== loupe.outline) { liftHit.style.clipPath = outline || "inset(50%)"; loupe.outline = outline }
  }
  /* ---------------- above the page chrome ---------------- */
  // The magazine is an object on the page, so it is drawn over the page's own
  // sticky chrome (the site header, the drawer's title bar) all the time, at
  // rest as well as while a page turns. A layer can only rise above that
  // chrome from the top of the document: the WebGL canvas itself moves into
  // body > .pm-lift (z-index --pm-lift-z, just above the site header and under
  // the lightbox, page-transition overlays and cursor). The layer is placed
  // in document coordinates, so it scrolls with the page on the compositor;
  // placeLift() only corrects layout shifts. The frame and its pixels do not
  // change when the canvas moves, only what may cover it.
  // In a drawer it lifts once the drawer has settled, and returns before the
  // drawer closes, so the drawer opens and closes over it as it always did.
  // Whatever the chrome hid at that moment is never switched in one frame: it
  // rises out from under the chrome's edge (LIFT_RISE_MS), or sinks back under
  // it before the canvas returns (LIFT_SINK_MS), while the closing drawer's
  // edge cuts the canvas as it cuts its own content.
  const LIFT_RISE_MS = 360, LIFT_SINK_MS = 260
  function liftWanted() {
    // Only a complete frame leaves the stage: until the pages are ready the
    // canvas is hidden there behind the flat fallback.
    if (!liftEnabled || destroyed || !renderer || root.dataset.renderer !== "webgl" || root.dataset.ready !== "true") return false
    return !liftContainer || liftContainer.dataset.drawerState === "settled"
  }
  function updateLift() {
    const want = liftWanted()
    if (want && !lift.active) liftCanvas()
    else if (want && lift.wipe?.sink) wipeTo(false, LIFT_RISE_MS)
    else if (!want && lift.active && !lift.wipe?.sink) {
      if (!liftEnabled || destroyed || !renderer) dropCanvas()
      else {
        // The enlarged book shrinks back into the stage as it sinks.
        if (zoomed()) setZoom(identityZoom, false)
        // A book that stands clear of the chrome has nothing to sink: it goes
        // back into its sheet at once, and rides under the bar with it.
        else if (coveredBy(closingBars()) <= paperTop()) { dropCanvas(); return }
        wipeTo(true, LIFT_SINK_MS)
      }
    }
  }
  function liftCanvas() {
    if (!lift.layer) {
      lift.layer = document.createElement("div")
      lift.layer.className = "pm-lift"
      lift.layer.setAttribute("aria-hidden", "true")
    }
    // Measured in the stage: what the chrome covers now stays covered on the
    // first lifted frame, then rises.
    const bars = findChrome(), covered = coveredBy(bars)
    Object.assign(lift.layer.style, { left: "0px", top: "0px" }); lift.left = lift.top = 0
    document.body.append(lift.layer)
    lift.layer.append(canvas)
    if (liftHit) lift.layer.append(liftHit)
    lift.active = true
    lift.inset = covered
    root.dataset.lifted = "true"
    Object.assign(canvas.style, { left: "0px", top: "0px" })
    placeLift()
    // The drawer has settled: put the canvas back on the device pixel grid
    // if the stage came to rest between pixels after it was last laid out.
    if (offGrid()) layoutCanvas()
    clipLift()
    render()
    if (covered > 0.5) {
      // A rise starts from the live chrome edge (from: null), not a number.
      lift.wipe = { from: null, bars, start: performance.now(), duration: LIFT_RISE_MS, sink: false }
      if (!lift.frame) lift.frame = requestAnimationFrame(stepLift)
    }
  }
  function dropCanvas() {
    lift.active = false
    lift.wipe = null
    lift.inset = 0
    if (lift.frame) { cancelAnimationFrame(lift.frame); lift.frame = 0 }
    canvas.style.clipPath = ""; lastClip = ""
    Object.assign(canvas.style, { left: `${-canvasOffset.left}px`, top: `${-canvasOffset.top}px` })
    stageEl.insertBefore(canvas, stageEl.firstChild)
    lift.layer?.remove()
    delete root.dataset.lifted
    if (renderer && !destroyed) render()
  }
  // Whether the canvas's corner has come off the device pixel grid (see
  // layoutCanvas), measured where the stage is not being transformed.
  function offGrid() {
    const r = stageEl.getBoundingClientRect(), k = r.width / stage.width || 1
    if (!liftEnabled || !(stage.width > 0) || Math.abs(k - 1) >= 1e-3) return false
    const off = (v) => { const d = v * layoutRatio; return Math.abs(d - Math.round(d)) > 0.02 }
    return off(r.left - canvasOffset.left) || off(r.top - canvasOffset.top)
  }
  // Put the lifted canvas exactly where it sits in the stage. The layer's
  // containing block may not start at the document origin, so move it by the
  // measured difference.
  function placeLift() {
    if (!lift.active || lift.pinned) return
    const s = stageEl.getBoundingClientRect(), c = lift.layer.getBoundingClientRect()
    const dx = s.left - canvasOffset.left - c.left, dy = s.top - canvasOffset.top - c.top
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return
    lift.left += dx; lift.top += dy
    lift.layer.style.left = `${lift.left}px`; lift.layer.style.top = `${lift.top}px`
  }
  // The fixed or sticky page chrome over the canvas, found by hit-testing
  // down the middle of the stage, so it needs no knowledge of the site's
  // markup. The canvas never takes pointer events, so it is never the hit.
  function findChrome() {
    if (!(stage.width > 0)) return []
    const s = stageEl.getBoundingClientRect()
    const canvasTop = s.top - canvasOffset.top
    const x = clamp(s.left + s.width / 2, 0, innerWidth - 1)
    const chromeOf = new Map(), bars = new Set()
    const chrome = (el) => {
      if (!el || root.contains(el) || el.contains(root)) return null
      if (!chromeOf.has(el)) {
        let found = null
        for (let a = el; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
          const position = getComputedStyle(a).position
          if (position === "fixed" || position === "sticky") { found = a; break }
        }
        chromeOf.set(el, found)
      }
      return chromeOf.get(el)
    }
    let bottom = -Infinity
    for (let y = Math.max(0, canvasTop) + 0.5; y < Math.min(innerHeight, s.top + s.height * 0.6); y += 6) {
      const bar = chrome(document.elementsFromPoint(x, y).find((el) => !lift.layer?.contains(el)))
      if (!bar) continue
      bars.add(bar)
      bottom = Math.max(bottom, bar.getBoundingClientRect().bottom)
      y = Math.max(y, bottom - 6.5)
    }
    return [...bars]
  }
  // How far below the canvas's top edge the paper starts: above it the canvas
  // is only room for a lifted page.
  function paperTop() {
    if (turn || refitting() || loosing() || !(stage.height > 0)) return 0
    const page = Math.min(stage.height / (1.1 * aspect + 0.04), stage.width / (view === "sheet" ? 1.36 : layout.fold ? 1.2 : 2.24))
    // Folded, the heads of the pages behind stand out above the page, and the whole
    // lies a little lower (bookLayout's riseFor: half their height and FOLD_LOWER).
    // (A hair more: never say that the paper starts lower than it does.)
    const above = layout.fold && view === "book" ? layout.riseFor(place.x) - 2 * FOLD_LOWER + 0.012 : 0
    return canvasOffset.top + Math.max(0, stage.height / 2 - page * (aspect / 2 + above) - 6)
  }
  // While its drawer closes, the book also meets the bar the sheet goes back
  // under, wherever that stands now.
  function closingBars() {
    const bar = liftContainer?.previousElementSibling
    return [...new Set([...findChrome(), ...(bar ? [bar] : [])])]
  }
  // How far down from the canvas's top edge that chrome covers it (CSS px),
  // read live: the page may scroll while the book rises or sinks.
  function coveredBy(bars) {
    if (!bars.length) return 0
    const canvasTop = stageEl.getBoundingClientRect().top - canvasOffset.top
    let bottom = -Infinity
    for (const bar of bars) if (bar.isConnected) bottom = Math.max(bottom, bar.getBoundingClientRect().bottom)
    return bottom > -Infinity ? Math.max(0, bottom - canvasTop) : 0
  }
  // Animate the hidden band at the canvas's top edge: a rise from what the
  // chrome covers to nothing, a sink from where it is to what the chrome
  // covers, after which the canvas returns to the stage. The chrome's end is
  // measured every frame, so a page that scrolls meanwhile cannot leave a
  // step at the hand-over.
  function wipeTo(sink, duration) {
    const bars = sink ? closingBars() : findChrome()
    // over: how much of the paper stands over the chrome now.
    lift.wipe = { from: lift.inset, bars, over: Math.max(0, coveredBy(bars) - Math.max(lift.inset, paperTop())), start: performance.now(), duration, sink }
    if (!lift.frame) lift.frame = requestAnimationFrame(stepLift)
  }
  function stepLift(time) {
    lift.frame = 0
    if (!lift.active || destroyed) return
    placeLift()
    const w = lift.wipe
    if (w) {
      const t = clamp((time - w.start) / w.duration), k = smoothstep(0, 1, t), covered = coveredBy(w.bars)
      // Sinking, only the paper that stood over the chrome at the start goes
      // under it slowly. What the closing sheet carries under the bar after
      // that is hidden as it gets there.
      lift.inset = w.sink ? Math.max(0, covered - w.over * (1 - k)) : (w.from === null ? covered : w.from) * (1 - k)
      if (t >= 1) {
        lift.wipe = null
        if (w.sink) { dropCanvas(); return }
      }
    }
    clipLift()
    if (lift.wipe || liftContainer?.dataset.drawerState === "closing") lift.frame = requestAnimationFrame(stepLift)
  }
  // The band still under the chrome at the top, and while the drawer closes,
  // everything below its retreating bottom edge.
  // Without a lift (the studio), a zoomed canvas closes in on the stage,
  // continuously from 1× to 1.12×: there the stage is a visible backdrop with
  // the controls around it, and the loupe is a window onto the book. Lifted,
  // the enlarged book runs out over the page instead (see loupeWanted).
  // (So it does for a book that is taken apart, as soon as sheets come away from it: its halves, lifted to be folded,
  // may stand out over the stage as a page does that turns.)
  const clipsFrom = () => (loose.way.plan ? loose.way.t.spread / loose.way.length : 0)
  function clipLift() {
    let bottom = 0, top = 0, left = 0, right = 0
    if (lift.active) {
      if (liftContainer?.dataset.drawerState === "closing") {
        // The sheet's painted edge: the drawer's box keeps its height while
        // the sheet goes back (project-drawer-motion.js).
        const edge = liftContainer.querySelector(":scope > .project-detail-drawer-edge")
        const end = edge ? edge.getBoundingClientRect().top : liftContainer.getBoundingClientRect().bottom
        bottom = Math.max(0, canvas.getBoundingClientRect().bottom - end)
      }
      top = lift.inset > 0.01 ? lift.inset : 0
    }
    const t = liftEnabled ? 0 : Math.max(smoothstep(1, 1.12, zoom.s), loose.way ? smoothstep(clipsFrom(), clipsFrom() + 0.08, loose.x) * (1 - smoothstep(0.92, 1, loose.x)) : 0)
    if (t > 0) {
      top = Math.max(top, canvasOffset.top * t)
      bottom = Math.max(bottom, Math.max(0, canvasSize.height - stage.height - canvasOffset.top) * t)
      left = canvasOffset.left * t
      right = Math.max(0, canvasSize.width - stage.width - canvasOffset.left) * t
    }
    const clip = top > 0.01 || bottom > 0.01 || left > 0.01 || right > 0.01 ? `inset(${top.toFixed(2)}px ${right.toFixed(2)}px ${bottom.toFixed(2)}px ${left.toFixed(2)}px)` : ""
    if (clip !== lastClip || canvas.style.clipPath === "" !== (clip === "")) { canvas.style.clipPath = clip; lastClip = clip }
  }
  function createRenderer() {
    try {
      renderer = new PaperRenderer(canvas, { resolveUrl, invalidate, onError: () => showError("A page image could not load. You can retry or open the original artwork.", true) })
      layoutCanvas()
      root.dataset.ready = "false"
      root.dataset.renderer = "webgl"
      error.hidden = true
      showFallback()
      updateLift()
    } catch { flatten() }
  }
  function flatten() {
    renderer?.destroy()
    renderer = null
    root.dataset.renderer = "flat"
    root.dataset.ready = "true"
    showFallback()
    showError("Flat preview · 3D rendering is unavailable in this browser.")
  }
  function mechanicsReadout() {
    const m = paperMechanics({ caliper: settings.caliper * plies, gsm: settings.gsm * plies, modulus: stock().modulus / plies, curl: settings.curl, pageWidthMm: publication.pageWidthMm || 215.9 })
    const feel = m.softness > 0.58 ? "drapes from the hand" : m.softness > 0.42 ? "peels, then swings" : m.softness > 0.3 ? "swings with a soft bow" : "swings as a plate"
    return `Bending length ${Math.round(m.bendLengthMm)} mm · ${feel}`
  }
  function syncSettings() {
    root.querySelectorAll("[data-setting]").forEach((input) => { input.value = settings[input.dataset.setting] })
    root.querySelectorAll("[data-value]").forEach((output) => {
      const key = output.dataset.value
      output.textContent = ["tilt", "lightElevation"].includes(key) ? `${settings[key]}°` : key === "caliper" ? `${settings[key]} µm` : key === "gsm" ? `${settings[key]} gsm` : `${Math.round(settings[key] * 100)}%`
    })
    const readout = root.querySelector("[data-readout]")
    if (readout) readout.textContent = mechanicsReadout()
    // An embedded object sits on the page itself; only the studio has a backdrop.
    if (!embed) stageEl.style.background = backgrounds[settings.background]
    root.dataset.stock = settings.stock
    // A film stock reads its pages as silver coverage: it is offered only with
    // a film version's pages, and paper stocks only with paper pages.
    const film = Boolean(paperStocks[settings.stock]?.film)
    root.querySelectorAll('[data-setting="stock"] option').forEach((option) => { option.hidden = option.disabled = Boolean(paperStocks[option.value]?.film) !== film })
    root.querySelectorAll("[data-version]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.version === (pendingVariant ?? variant))))
    if (variant) root.dataset.variant = variant
  }
  // Folded on a narrow stage (bookLayout's fold, as Paper Mono does it on a
  // phone): embedded where the stage is about as tall as it is wide or more
  // (a phone's drawer gives it a portrait stage), one page faces the viewer at
  // about twice the size it would have in an open spread; wider, it lies open.
  function foldWanted() {
    if (!embed) return false
    const width = frameEl ? Number.parseFloat(getComputedStyle(stageEl).width) : stage.width
    if (!(width > 0)) return false
    return frameEl ? getComputedStyle(frameEl).getPropertyValue("--pm-upright").trim() === "1" && endHeights()[1] >= width * 0.9 : stage.height >= width * 0.9
  }
  function rebuildLayout() {
    openLayout = bookLayout(book, settings, stock())
    layout = refit.x > 0 ? bookLayout(book, settings, stock(), { fold: true, dips: 1 - smoothstep(0, 0.45, roundAt(1)) }) : openLayout
    if (turn) turn = null
    spread = Math.min(spread, layout.maxSpread)
  }

  /* ---------------- from wide to narrow ---------------- */
  // A window that becomes narrow gives the book a tall stage, and the book folds;
  // one that becomes wide opens it (foldWanted). It does so as a booklet does in
  // the hand: its left-hand pages go round the spine behind the page, and in the
  // room they leave the page comes nearer, until it fits its new frame. That frame
  // takes its height in the same motion and carries along what follows it on the
  // page. Back, all of it the other way round. One clock has it (refit.x, at an
  // even pace; roundAt, fitAt), so it may turn round at any moment.
  const between = () => refit.x > 0 && refit.x < 1
  const refitting = () => refit.x !== refit.goal || between()
  // It stands still for a drawer that closes: that takes it along as it is.
  const drawerCloses = () => liftContainer?.dataset.drawerState === "closing"
  // How far the pages are round, the outermost (order 1) a little behind those
  // inside it, and how far the frame, the book's size and its place are.
  const roundAt = (order) => smoothstep(0, mix(...REFIT_ROUND, order), refit.x)
  const fitAt = (x = refit.x) => smoothstep(...REFIT_FIT, x)
  const endHeights = () => ends.map((end) => Number.parseFloat(getComputedStyle(end).height))
  // A window may take another width at one stroke. The book sets out from what was
  // seen before it: refit.high, by how much its stage was taller than this window's
  // would be there, and refit.page, how many times larger its page (a logarithm).
  // Both go as the new size comes, so that it goes straight from the one to the other;
  // (turned round before that had begun to come, on a pace of their own).
  function leftOver() {
    const { x, from, goal } = refit, way = fitAt(goal) - fitAt(from)
    if (goal === from) return 0
    return Math.abs(way) > 0.25 ? clamp((fitAt(goal) - fitAt()) / way) : 1 - smoothstep(0, 1, (x - from) / (goal - from))
  }
  // One page of the book on the stage (px), in either layout and between them.
  function pageSize(stageWidth = stage.width) {
    const [open, tall] = refit.ends.map((height, i) => height / 2 / reachOf({ stageWidth, stageHeight: height, aspect, fold: i > 0 }))
    return open * (tall / open) ** fitAt() * Math.exp(refit.page * leftOver())
  }
  function noteFrame() {
    if (!frameEl || destroyed) return
    const was = stage
    const goal = foldWanted() ? 1 : 0
    if (goal === refit.goal) return
    const r = stageEl.getBoundingClientRect(), seen = r.bottom > 0 && r.top < innerHeight && !document.hidden && [stageEl, canvas].every((el) => getComputedStyle(el).visibility !== "hidden")
    const page = refitting() ? pageSize() : was.height / 2 / reachOf({ stageWidth: was.width, stageHeight: was.height, aspect, fold: layout.fold })
    Object.assign(refit, { goal, from: refit.x, waited: 0, high: 0, page: 0, most: was.height })
    if (!seen || reduced.matches || !renderer || root.dataset.ready !== "true" || (liftEnabled && (!lift.active || lift.wipe?.sink))) { seatRefit(); return }
    refit.ends = endHeights()
    refit.high = was.height - mix(...refit.ends, fitAt())
    refit.page = Math.log(page / pageSize(Number.parseFloat(getComputedStyle(stageEl).width)))
    if (zoomed()) setZoom(identityZoom, false)
    applyRefit()
    invalidate()
  }
  // At once, where nobody sees it or less motion is asked for.
  function seatRefit() {
    Object.assign(refit, { x: refit.goal, v: 0, from: refit.goal, high: 0, page: 0 })
    turn = null; pointer = null
    applyRefit()
    announce()
    invalidate()
  }
  function stepRefit(dt) {
    if (refit.still || drawerCloses()) return
    if (!between()) {
      // It starts from a book that lies still: a page in the air comes down first,
      // the loupe closes, and the picture of the pages behind is there.
      if (turn?.mode === "hover") { turn.goal = 0; turn.resting = false }
      if (turn || gliding() || loupe.on || zoomGoal || loose.way) return
      refit.waited += dt
      if (refit.goal > refit.x && refit.waited < 1.5 && !renderer.areReady([fanArt()?.page])) return
      // A press that has not become a drag was meant for the book as it lay.
      pointer = null
    }
    const way = refit.goal > refit.x ? 1 : -1
    refit.v += (way / REFIT_SECONDS - refit.v) * (1 - Math.exp(-dt / 0.05))
    refit.x = clamp(refit.x + refit.v * dt)
    if ((refit.x - refit.goal) * way >= 0) refit.x = refit.goal
    if (!between()) refit.v = 0
    if (refit.x === refit.goal) refit.from = refit.goal
    applyRefit()
    if (roundAt(1) >= 0.5 !== refit.faced) announce()
  }
  // The stage's height, for where the book is on the way: by whole pixels, or lines
  // that the page keeps in place would tremble. The book itself is not to be moved
  // by that (refit.odd, cameraFor).
  function layFrame() {
    if (!frameEl) return
    refit.ends = endHeights()
    let rest = refit.high * leftOver()
    const high = mix(...refit.ends, fitAt()) + rest
    refit.odd = refitting() ? Math.round(high) - high : 0
    rest += refit.odd
    frameEl.style.setProperty("--pm-fit", fitAt().toFixed(5))
    if (Math.abs(rest) > 0.01) frameEl.style.setProperty("--pm-rest", `${rest.toFixed(2)}px`)
    else frameEl.style.removeProperty("--pm-rest")
    const box = getComputedStyle(stageEl), was = stage.height
    stage = { width: Number.parseFloat(box.width), height: Number.parseFloat(box.height) }
    // By so much has moved what follows the book. The page may keep it in its place
    // (main.js), before this is painted.
    host.dispatchEvent(new CustomEvent("print-mockup:refit", { bubbles: true, detail: { by: stage.height - was } }))
  }
  function applyRefit() {
    root.toggleAttribute("data-refit", refitting())
    layFrame()
    if (turn) Object.assign(turn.scene, { center: centerOf(spread), centerTo: centerOf(spread + turn.direction) })
    else { rebuildLayout(); seatPlace() }
    layoutCanvas()
  }

  /* ---------------- from book to sheets ---------------- */
  // Book and Sheet are one thing: bound, and taken apart. Red, 29 Dec 2026: 「在切换booklet和sheet
  // 的时候，都做它解除装订/从新装订在一起的这种motion transition……把页面都聚合在一起或者解散」, at every
  // width. What the sheets do is in print-loose-model.js; here is when. One clock has it
  // (loose.x, at an even pace), so it may turn round at any moment, and back is the same way
  // backwards. The page that is read is the same sheet all the way, and stays the one that is
  // looked at. The buttons and the page's name change at once, the paper follows.
  const loosing = () => loose.x !== loose.goal || (loose.x > 0 && loose.x < 1)
  // What is drawn is the page alone, not the book.
  const alone = () => loose.x === 1
  // That page, as it lies there. (A left one still lies on the left of the spine: cameraFor.)
  // (It lies on the table, as the booklets do. On the public site it still floats 4 mm over it, until Red has seen this.)
  const theSheet = () => ({ side: sheet % 2 ? -1 : 1, page: pages[sheet], pageIndex: sheet, reverse: null, leaves: 1, top: ALONE, rise: 0, base: ALONE, cover: false, ...(foldsOnTrial() ? { lies: saddleLies(layout.inner, 1e-4, ALONE), stair: { out: 0, steps: 0, ply: ALONE, low: 0 } } : null) })
  // The page that is read at a spread: the right-hand one, or the last. (A blank face, the
  // inside of a wrapper, gives way to the page before it.)
  const pageAt = (index) => { const page = Math.min(index * 2, pages.length - 1); return pages[page]?.blank ? page - 1 : page }
  // Where the book will lie open once the leaf in the air is down.
  const landsOn = () => spread + (turn && (turn.mode === "auto" || (turn.mode === "free" && turn.target === PI)) ? turn.direction : 0)
  // It is seen, and somebody is there to see it move.
  const canMove = () => Boolean(renderer) && root.dataset.ready === "true" && root.dataset.renderer === "webgl" && !reduced.matches && visible && !document.hidden && canvas.style.visibility !== "hidden" && !drawerCloses() && (!liftEnabled || (lift.active && !lift.wipe?.sink))
  // At once: less motion, out of sight, or while something else stands in for the book.
  function seatLoose() {
    if (!loose.way && loose.x !== loose.goal && loose.goal === 1) sheet = pageAt(spread)
    Object.assign(loose, { x: loose.goal, v: 0, way: null, pictures: null, gone: loose.goal })
    turn = null; pointer = null
    seatPlace()
    announce()
    settleLoose()
  }
  function settleLoose() {
    const { then } = loose
    loose.then = null
    then?.()
    invalidate()
  }
  // The faces that are seen when the book is taken apart: of the sheets on the left their
  // backs, of all others their fronts. (Folded, those behind the page show their fronts.)
  const facesOf = (index) => Array.from({ length: layout.leafCount }, (_, leaf) => (leaf < index && !(layout.fold && index < layout.maxSpread && !foldsBack()) ? leaf * 2 + 1 : leaf * 2))
  // (On trial: a folded book is laid open first, and its left half goes round behind the page.)
  const foldsBack = () => (loose.way ? loose.closes : onTrial()) !== "now"
  // Those that lie under others are not among the pages the renderer keeps (preloadList), and
  // go by quickly: a small picture is enough for them, the one the catalogue's card uses.
  // And beside a page alone the ones the book needs as soon as it is bound again (bookWants).
  const underneath = () => {
    if (!loose.near || !renderer) return []
    const index = alone() ? Math.floor((sheet + 1) / 2) : spread
    // (On trial either way may be asked for next: so of the sheets on the left both faces.)
    const faces = new Set([...facesOf(index), ...(globalThis.__RED_TRIALS__ && layout.fold ? Array.from({ length: index * 2 }, (_, face) => face) : [])])
    return [...[...faces].map((face) => pages[face]).filter((page) => page?.src && !renderer.has(page)).map(smallPage), ...(alone() ? bookWants(index) : [])].filter(Boolean)
  }
  const bookWants = (index) => [...pagesOf(sceneFor(index)), ...(layout.fold ? [fanArt()?.page, ...(index ? [pages[index * 2 - 1], pages[index * 2 - 2]] : [])] : [])].filter(Boolean)
  // On the way: the pages that are seen, and those the book will need as soon as it is bound.
  const looseWants = () => [...loose.pictures.values(), ...bookWants(spread)]
  function setOut() {
    // (Beside a page alone nobody sees the book: it lies at once where it will be bound.)
    if (loose.goal === 1) { if (sheet !== pageAt(spread)) { sheet = pageAt(spread); announce() } } else seatPlace()
    // (How it is closed is still on trial, on the local server only: src/trials/sheets.js.)
    const { pictures } = Object.assign(loose, { pictures: new Map(), v: 0, closes: onTrial() }), faces = new Set(facesOf(spread).concat(sheet))
    for (const index of faces) {
      const page = pages[index], picture = !page?.src || renderer.has(page) ? page : [smallPage(page)].find((small) => small && renderer.has(small))
      if (picture) pictures.set(index, picture)
    }
    // What shines through from their other sides, where that is at hand.
    loose.backs = new Set()
    knowBacks()
    plan()
  }
  const knowBacks = () => pages.forEach((page, index) => { if (renderer.has(page)) loose.backs.add(index) })
  function plan() {
    loose.way = planLoose({ layout, spread, page: sheet, there: (index) => loose.pictures.has(index), fan: layout.fold ? fanNow(sceneFor(spread).stacks) : null, staples: Boolean(publication.staples), bifolia: Boolean(publication.bifolia), bind: loose.closes })
  }
  // How far it is from the middle of the page alone to where no sheet is seen any more, in
  // page widths. Sideways that is the edge of the canvas, which is the window's. Up and down it is
  // some way beyond the window as it stands now, for the page may scroll. And how large a page is
  // seen (px), alone and in the book, and how much room there is on the table: as wide as the window,
  // as high as the stage, for the words stand under that.
  function roomAround() {
    const size = { stageWidth: stage.width, stageHeight: stage.height, aspect }, reach = stageReach({ ...size, single: true }), px = stage.height / 2 / reach, across = reach * stage.width / Math.max(1, stage.height)
    const left = across * (1 + 2 * overscan.left), right = across * (1 + 2 * overscan.right), r = stageEl.getBoundingClientRect(), middle = r.top + r.height / 2, more = innerHeight * LOUPE_SCROLL_ROOM
    return { left, right, up: (Math.max(0, middle) + more) / px, down: (Math.max(0, innerHeight - middle) + more) / px, px, book: stage.height / 2 / stageReach({ ...size, fold: layout.fold && !loose.way?.folds }), wide: (left + right) * px - beside(), tall: stage.height }
  }
  function stepLoose(dt) {
    if (loose.still || drawerCloses()) return
    if (!loose.way) {
      // It sets out from a book that lies still: a page in the air comes down first, and a book
      // that folds or opens has done so.
      if (turn?.mode === "hover") { turn.goal = 0; turn.resting = false; if (turn.theta < 0.0015 && Math.abs(turn.bend) < 0.01) turn = null }
      if (turn || gliding() || refitting() || lift.wipe) return
      // On a slow line a page of the book may not be there yet. Then it waits, as a turn does, or
      // that page would be there all at once when the book is bound.
      if (!loose.goal && (loose.waited += dt) < 3 && !renderer.areReady(bookWants(spread))) return
      setOut()
    }
    const way = loose.goal > loose.x ? 1 : -1
    loose.v += (way / loose.way.seconds - loose.v) * (1 - Math.exp(-dt / 0.05))
    loose.x = clamp(loose.x + loose.v * dt)
    if ((loose.x - loose.goal) * way < 0) return
    Object.assign(loose, { x: loose.goal, v: 0, way: null, pictures: null, gone: loose.goal })
    settleLoose()
  }
  // The book in the air, as the renderer takes it (frame.loose), and what is left of its piles.
  function inTheAir(camera) {
    if (loose.way.layout !== layout) plan()
    // (A better picture that has come meanwhile takes the small one's place while it flies.)
    for (const [index, picture] of loose.pictures) if (picture.spare && renderer.has(pages[index])) loose.pictures.set(index, pages[index])
    if (loose.x > (loose.way.plan ? (loose.way.t.leave + UNSEEN[1]) / loose.way.length : 0.55)) knowBacks()
    const { x, way, pictures } = loose, room = roomAround(), is = looseAt(way, x, room), bound = way.plan ? is.now < way.t.spread + LOOSENED : x < 0.5
    loose.gone = is.gone
    const face = (index) => pictures.get(index) || null, back = (index) => (loose.backs.has(index) ? pages[index] : null)
    const stacks = [-1, 1].filter((on) => is.piles[on]).map((on) => {
      const { over, inset, ...pile } = is.piles[on], stack = withReverse(pile)
      // (Under rice paper that has just been lifted its edge is as it was with the paper on it.)
      const through = over !== null && (pages[on > 0 ? over * 2 : over * 2 + 1]?.paper || stock()).seeThrough
      return { ...stack, page: face(stack.pageIndex), under: stack.under && face(stack.pageIndex + on * 2), reverse: loose.backs.has(stack.pageIndex + on) ? stack.reverse : null, inset: through && !layout.fold ? 0 : inset, fold: 0 }
    })
    const sheets = is.sheets.map((sheet) => { const front = sheet.leaf * 2, [up, down] = sheet.side > 0 ? [front, front + 1] : [front + 1, front]; return { ...sheet, page: face(up), reverse: back(down) || (way.folds ? face(down) : null), cover: layout.isCover(sheet.leaf) } })
    // (The heads that look out over the page keep their own picture until they begin to move, or for
    // good, if there is no other. That has their backs, too, which may not be at hand else: what
    // shines through goes meanwhile.)
    const heads = (sheet) => Boolean(way.folds && sheet.strip && fanArt() && (sheet.fold > 0.5 || !face(sheet.upIndex)))
    const fan = is.behind.filter((sheet) => sheet.known !== false || sheet.fold > 0.5).map((sheet) => ({ ...sheet, strip: way.folds ? heads(sheet) : Boolean(sheet.strip && fanArt() && (is.heads || !face(sheet.downIndex))), shows: sheet.shows * (back(sheet.upIndex) || way.folds ? 1 : 1 - smoothstep(0, HEADS, is.now)), ...(heads(sheet) ? null : way.folds ? { down: face(sheet.downIndex) || back(sheet.downIndex), up: back(sheet.upIndex) || face(sheet.upIndex) } : { down: face(sheet.downIndex), up: back(sheet.upIndex) }) }))
    // How it lies, bound or alone, at the nearer end of the way.
    const rests = layout.scene(spread), still = bound ? rests.stacks.filter((s) => !(s.fold > 0)) : [theSheet()]
    const { center, halfH } = camera, halfW = halfH * stage.width / Math.max(1, stage.height), wide = settings.tilt ? 1.6 : 1
    // Its staples: those that come down to bind it throw their shadows on the cover.
    const wires = publication.staples ? staplesAt(way, x, room, is) : null
    if (wires && way.plan && sheets.length) sheets.at(-1).above = [...sheets.at(-1).above, ...wires.filter(({ air }) => air > 0).map(wireLight)]
    // How much of the table their shadows can lie on; and what of the canvas is in the window, with a
    // little to spare for a page that is scrolled meanwhile.
    const reach = (i) => is.lights.map(({ place, size }) => [place[i], Math.hypot(size[2], size[3]) + 1.4]), across = reach(0), along = reach(1)
    const r = stageEl.getBoundingClientRect(), top = r.top - overscan.top * r.height, high = Math.max(1, (1 + overscan.top + overscan.bottom) * r.height), seen = [-SPARE - top, innerHeight + SPARE - top].map((y) => clamp(y / high))
    return {
      stacks, shut: bound ? rests.shut ?? 0 : foldsOnTrial() ? 1 : 0, fan: fan.length ? fan : null,
      loose: {
        ...is, sheets, fades: foldsOnTrial(), staples: wires, legs: publication.bifolia ? stitchesAt(way, x, publication.pageWidthMm) : null, bound: { stacks: still, fan: bound ? is.book : [], single: !bound }, share: is.as * (1 - smoothstep(way.length - 0.12, way.length, is.now)), casts: is.as, seen,
        table: [
          Math.max(center - halfW * (1 + 2 * overscan.left) * wide, Math.min(...across.map(([at, by]) => at - by))), Math.min(center + halfW * (1 + 2 * overscan.right) * wide, Math.max(...across.map(([at, by]) => at + by))),
          Math.max(-halfH * (1 + 2 * overscan.bottom) * wide, Math.min(...along.map(([at, by]) => at - by))), Math.min(halfH * (1.1 + 2 * overscan.top) * wide, Math.max(...along.map(([at, by]) => at + by))),
        ],
      },
    }
  }

  /* ---------------- camera & lighting ---------------- */
  // Half the height the stage shows, in page widths: framed on the book, or on the page alone.
  const reachOf = (of) => stageReach(alone() ? { ...of, single: true } : of)
  function cameraFor() {
    // A page alone lies where it lay in the book, a left one on the left of the spine. On the way from
    // the one to the other one steps back, to see all the sheets (print-loose-model.js, lookAt).
    const size = { stageWidth: stage.width, stageHeight: stage.height, aspect }, book = { center: place.x, rise: layout.riseFor(place.x), reach: stageReach({ ...size, fold: layout.fold }) }, page = { center: sheet % 2 ? -0.5 : 0.5, rise: 0, reach: stageReach({ ...size, single: true }) }
    const { center, rise, reach } = alone() ? page : loose.way ? lookAt(loose.way, loose.x, roomAround(), book, page) : book
    return bookCamera({ stageWidth: stage.width, stageHeight: stage.height, aspect, center, ...(frameEl && refitting() ? { rise: rise * (between() ? fitAt() : 1) - refit.odd / 2 / pageSize(), reach: stage.height / 2 / pageSize() } : { rise, reach }), tilt: settings.tilt, overscan, zoom })
  }
  const lighting = () => studioLight(settings, stock().tint)
  /* ---------------- zoom ---------------- */
  // A loupe over the book: pinch on a trackpad or a touch screen, or hold
  // Ctrl/⌘ and scroll, about the point under the pointer; + − 0 on the keys.
  // zoom.s magnifies the stage view, (zoom.x, zoom.y) shifts it, in stage
  // device coordinates (bookCamera). Zoomed, the pages turn as at 1× (hold
  // and drag, click, ← →) and keep the magnification; a scroll, ↑ ↓, a drag
  // beside the book or (on touch) a finger drawn up or down moves the view.
  // 0, − or Escape zooms back out. The view never leaves the book.
  const identityZoom = { s: 1, x: 0, y: 0 }
  const zoomed = () => zoom.s > 1.001 || (zoomGoal?.s ?? 1) > 1.001
  function clampZoom(z) {
    const s = clamp(z.s, 1, ZOOM_MAX), room = s - 1
    return { s, x: clamp(z.x, -room, room), y: clamp(z.y, -room, room) }
  }
  function setZoom(next, immediate) {
    if (immediate || reduced.matches) { zoom = next; zoomGoal = null } else zoomGoal = next
    // The loupe and the hover lift do not mix: the corner settles back.
    if (next.s > 1.001 && turn?.mode === "hover") { turn.goal = 0; turn.resting = false }
    syncZoom()
    invalidate()
  }
  // In a drawer the loupe starts only on a lifted, settled book (loupeWanted);
  // zooming back out is always allowed.
  const canZoom = () => !refitting() && !loosing() && (!liftEnabled || loupe.on || (lift.active && !lift.wipe))
  // factor about a client point (the stage centre without one).
  function zoomAround(factor, clientX, clientY, immediate) {
    if (factor > 1 && !zoomed() && !canZoom()) return
    const from = zoomGoal || zoom, r = stageEl.getBoundingClientRect()
    const px = clientX === undefined ? 0 : (clientX - r.left) / r.width * 2 - 1
    const py = clientY === undefined ? 0 : 1 - (clientY - r.top) / r.height * 2
    const s = clamp(from.s * factor, 1, ZOOM_MAX), k = s / from.s
    setZoom(clampZoom({ s, x: px - (px - from.x) * k, y: py - (py - from.y) * k }), immediate)
  }
  // Moves the enlarged book by (dx, dy) CSS px; false when it is already at
  // its edge that way, so the page may scroll on instead. panRest: the
  // vertical px its edge held back.
  let panRest = 0
  // The page is about to scroll on by `top` px, at the enlarged book's edge. Whoever has it may
  // say no (print-fold.js). panned: the same pull or scroll has moved the book before.
  const wheeled = { at: 0, panned: false }
  const goesOn = (top, panned = false) => root.dispatchEvent(new CustomEvent("pm-goes-on", { bubbles: true, cancelable: true, detail: { top, panned } }))
  function panBy(dx, dy) {
    const from = zoomGoal || zoom
    const next = clampZoom({ s: from.s, x: from.x + dx * 2 / stage.width, y: from.y - dy * 2 / stage.height })
    panRest = dy + (next.y - from.y) * stage.height / 2
    if (Math.abs(next.x - from.x) + Math.abs(next.y - from.y) < 1e-6) return false
    setZoom(next, true)
    return true
  }
  // Just above 1× after a gesture means "back to the whole book".
  function settleZoom() {
    const z = zoomGoal || zoom
    if (z.s < 1.06 && (z.s !== 1 || z.x || z.y)) setZoom(identityZoom, false)
  }
  function stepZoom(dt) {
    if (!zoomGoal) return
    const k = 1 - Math.exp(-dt / 0.085)
    zoom = { s: Math.exp(Math.log(zoom.s) + Math.log(zoomGoal.s / zoom.s) * k), x: zoom.x + (zoomGoal.x - zoom.x) * k, y: zoom.y + (zoomGoal.y - zoom.y) * k }
    if (Math.abs(Math.log(zoom.s / zoomGoal.s)) < 2e-4 && Math.abs(zoom.x - zoomGoal.x) < 2e-4 && Math.abs(zoom.y - zoomGoal.y) < 2e-4) { zoom = zoomGoal; zoomGoal = null }
    syncZoom()
  }
  function syncZoom() {
    const active = zoomed()
    if (active === ("zoomed" in hitEl.dataset)) return
    for (const el of [hitEl, liftHit]) if (el) { if (active) el.dataset.zoomed = ""; else delete el.dataset.zoomed }
  }
  function pinchPoints() {
    const [a, b] = [...touches.values()]
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }
  }
  const stagePoint = (event) => { const r = stageEl.getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top] }
  const rayAt = (x, y) => cameraRay(cameraFor(), x, y, stage.width, stage.height)

  /* ---------------- the book moving over ---------------- */
  // See turnCenter and glide. A click or a page let go sends the book off to
  // where it will lie (or, falling back, to where it lay); a page in the hand
  // takes it along.
  function placeGoal() {
    if (!turn) return between() ? mix(centerOf(spread, openLayout), centerOf(spread), fitAt()) : centerOf(spread)
    const bound = turn.mode === "auto" ? 1 : turn.mode === "free" ? (turn.target === PI ? 1 : -1) : 0
    return turnCenter(turn.scene, turn.theta, bound)
  }
  function stepPlace(dt) {
    const times = layout.fold ? FOLDED_GLIDE_SECONDS : GLIDE_SECONDS, goal = placeGoal()
    let seconds = times[turn?.mode] ?? times.free
    // A page let go that will have to wait for it (landing) makes the book a
    // little quicker.
    if (!layout.fold && turn?.mode === "free" && Math.abs(goal - place.goal) > 1e-5 && landing(turn, turn.target === PI) !== turn.target) seconds *= 0.75
    return glide(place, goal, dt, seconds)
  }
  const gliding = () => place.left > 0
  // A window that got another size during a turn has given the book another
  // place by the time the page is down.
  const astray = () => Math.abs(placeGoal() - place.goal) > 1e-5
  // At once, where nothing is to be seen moving: another view, another layout,
  // a new size, Home and End, reduced motion.
  const seatPlace = () => { Object.assign(place, glideAt(placeGoal())) }

  /* ---------------- turn physics ---------------- */
  // A turn owns one leaf from lift to landing. Modes:
  //   hover – the pointer rests near an edge; the paper lifts at that point
  //   held  – the grip follows the pointer; the leaf angle is solved so the
  //           held point stays under the hand
  //   auto  – a click or key: a virtual hand lifts at the given point, lets go
  //   free  – released; the leaf finishes or returns under its own dynamics
  function beginTurn(direction, grip, mode) {
    const scene = sceneFor(spread, direction)
    turn = { direction, scene, leaf: scene.leaf, grip, mode, theta: 0, thetaVel: 0, bend: 0, bendVel: 0, tilt: 0, tiltVel: 0, goal: 0, target: 0, clock: 0, drag: null, screen: null, resting: false,
      // Folded: a turn back starts behind the page (stepRound).
      phase: scene.unwrap ? "unwrap" : "turn", fold: scene.unwrap ? 1 : 0, foldClock: 0, lift: scene.unwrap ? 0 : PI, settle: null, free: scene.unwrap ? 0 : 1,
      // How far the pages behind are folded, where the turn folds or unfolds them.
      pack: closing(scene) ? glideAt(scene.stacks.find((s) => s.fold !== s.foldTo).fold) : null }
    const mech = layout.mechanicsFor(turn.leaf.leafIndex)
    turn.tilt = foldTilt(grip, aspect, mech, 0, null)
    lastTime = 0
    return turn
  }
  function heldGoal() {
    const t = turn, mech = layout.mechanicsFor(t.leaf.leafIndex)
    if (!t.screen) return t.goal
    // Read the pointer on the table plane through the camera of this exact
    // frame, then invert the grip path. The leaf comes to the hand a moment
    // later (omegaFollow), so it aims for where the book will have moved to by
    // then: the page stays in hand while the book moves over under it.
    const ray = rayAt(t.screen[0], t.screen[1])
    const point = rayAtHeight(ray, t.leaf.startTop)
    if (!point) return t.goal
    t.drag = [t.leaf.side * point[0], point[1]]
    const tilt = foldTilt(t.grip, aspect, mech, t.theta, t.drag)
    return solveGrip(t.leaf, layout, t.grip, tilt, point[0] + place.v * 2 / mech.omegaFollow)
  }
  function stepTurn(dt) {
    const t = turn, mech = layout.mechanicsFor(t.leaf.leafIndex)
    if (t.pack) stepPack(t, dt)
    if (t.phase !== "turn" && stepRound(t, dt)) return
    let goal, omega
    if (t.mode === "held") { t.goal = heldGoal(); goal = t.goal; omega = mech.omegaFollow }
    else if (t.mode === "hover") { goal = t.goal; omega = loosing() ? 34 : 15 } // (it is waited for: stepLoose)
    else if (t.mode === "auto") {
      t.clock += dt
      goal = Math.min(liftGoal(t.clock), landing(t, true)); omega = 26
      if (t.clock >= LIFT_SECONDS) { t.mode = "free"; t.target = PI }
    } else {
      const on = t.target === PI
      // Paper that has come down does not rise again; where it waits it does not
      // stand still either, but sinks a little.
      t.laid = on ? Math.max((t.laid ?? 0) + SINK * dt, t.theta) : Math.min((t.laid ?? PI) - SINK * dt, t.theta)
      goal = landing(t, on)
      omega = goal === t.target ? mech.omegaRelease : landingBrake(mech.omegaRelease, on ? t.thetaVel : -t.thetaVel, Math.abs(goal - t.theta))
    }
    const held = t.mode !== "free"
    const { still, settled } = stepLeaf(t, { goal, omega, held, finger: t.mode === "held" && t.finger, drag: t.mode === "held" ? t.drag : null }, mech, aspect, dt)
    t.resting = held && still && t.mode !== "auto" && !(t.pack?.left > 0)
    // Folded, a leaf on its way down beside the page (turned on, or a turn back
    // let go) goes round behind it (stepRound).
    const { alpha, lever } = poseOf(t), lift = t.leaf.side > 0 ? PI - alpha : alpha, speed = (lift - t.lift) / dt
    t.lift = lift
    if (t.mode === "free" && lift < ROUND_FROM && speed <= 0 && (t.scene.wrap ? t.target === PI : t.scene.unwrap && t.target === 0)) {
      goRound(t, lift, speed, lever)
    } else if (t.mode === "free" && (settled || (t.next && lies(t))) && goal === t.target && !(t.pack?.left > 0)) finishTurn()
    else if (t.mode === "hover" && t.goal === 0 && t.theta < 2e-4 && Math.abs(t.bend) < 1.5e-4 && Math.abs(t.bendVel) < 0.01) { turn = null }
  }
  // A page let go comes down as there is room for it beside the book
  // (landingAngle). A wrapper's book starts only when its sheet is clear of it:
  // that sheet does not wait before then.
  function landing(t, on) {
    const { center, centerTo, centerSpan } = t.scene
    // Folded, only the back cover takes the book over by a whole page; for the few
    // millimetres the roll needs beside the page nothing has to wait.
    if (centerTo === undefined || Math.abs(centerTo - center) < (layout.fold ? 0.3 : 1e-9)) return on ? PI : 0
    const { halfH, distance } = cameraFor(), half = halfH * stage.width / Math.max(1, stage.height)
    const angle = landingAngle(t.leaf, layout, t.grip, on, place.x, on ? centerTo : center, { left: half * (1 + 2 * overscan.left), right: half * (1 + 2 * (overscan.right - beside() / stage.width)), distance })
    // Where it lies lower than that already, it waits there.
    return on ? Math.min(PI, Math.max(angle, t.laid ?? 0, PI * ((centerSpan?.[0] ?? 0) + 0.05))) : Math.max(0, Math.min(angle, t.laid ?? PI))
  }
  // Sends a leaf round behind the page. What is left of its fall it goes on with,
  // down to nothing, without a jolt; and one let go while it was still coming
  // round (a hand on the enlarged book) turns back from where it is.
  function goRound(t, lift, speed, lever) {
    const u = clamp(t.foldClock / UNWRAP_SECONDS)
    t.round = t.phase === "unwrap" && t.fold > 0 ? { x: t.fold, v: -6 * u * (1 - u) / UNWRAP_SECONDS, a: 0, goal: 1, left: WRAP_SECONDS * (1 - t.fold / 2) }
      : { x: 0, v: clamp(-speed / PI, 0, 0.8 / WRAP_SECONDS), a: 0, goal: 1, left: WRAP_SECONDS }
    t.settle = { x: lift, v: speed, a: 0, goal: 0, left: clamp(2.2 * lift / Math.max(0.01, -speed), 0.12, 0.4) }
    Object.assign(t, { phase: "wrap", foldClock: 0, lever, freed: t.free })
  }
  // Folded (layout.fold), a leaf goes round behind the page at the end of its
  // turn, and comes round from there at the start of a turn back (t.fold 0 flat
  // beside the page, 1 behind it; t.lift, how far it stands off the left side;
  // t.free, how much of a leaf in the air it is, bent as such: freeFold).
  // True while that is all it does.
  function stepRound(t, dt) {
    t.foldClock += dt
    if (t.phase === "wrap") {
      const u = clamp(t.foldClock / WRAP_SECONDS), side = t.leaf.side, going = t.round ? glide(t.round, 1, dt) : u < 1
      glide(t.settle, 0, dt)
      t.fold = t.round ? clamp(t.round.x) : smoothstep(0, 1, u); t.lift = t.settle.x
      t.bend *= Math.exp(-dt * 14); t.tilt *= Math.exp(-dt * 14); t.free = t.freed * (1 - smoothstep(0, 0.4, u))
      t.theta = side > 0 ? PI - t.lift + t.bend * t.lever : t.lift + t.bend * t.lever
      if (!going) finishTurn()
      return true
    }
    const u = clamp(t.foldClock / UNWRAP_SECONDS)
    t.fold = 1 - smoothstep(0, 1, u); t.free = smoothstep(UNWRAP_LIFTS, 1, u)
    if (u === 1) t.phase = "turn"
    else if (u < UNWRAP_LIFTS && t.mode === "free" && t.target === 0) goRound(t, 0, 0, poseOf(t).lever)
    return u < UNWRAP_LIFTS
  }
  function stepPack(t, dt) {
    const pages = t.scene.stacks.find((s) => s.fold !== s.foldTo), { fold, foldTo } = pages
    // Let go, they go all the way: out at once, back once the leaf is off them.
    const bound = t.mode === "free" && t.target === 0 ? fold : t.mode !== "auto" && t.mode !== "free" ? stackFoldAt(pages, t.theta) : foldTo < fold || t.theta > PI * 0.25 ? foldTo : fold
    glide(t.pack, bound, dt, PACK_SECONDS[t.mode] ?? PACK_SECONDS.free)
  }
  function finishTurn() {
    const { next } = turn
    if (turn.target === PI) spread += turn.direction
    turn = null
    announce()
    if (next) step(...next)
  }
  // Who asks for the next page while this one is coming down means the one after it: that is
  // remembered (turn.next), and goes as soon as this one lies, to a third of a pixel at its
  // edge. Every click used to be lost until the last tremble was over, half a second after the
  // page was seen to lie. (While it still goes up a click is the second half of a double one.)
  const comesDown = () => turn?.mode === "free" && (turn.phase === "wrap" || (turn.phase === "turn" && Math.abs(turn.theta - turn.target) < PI / 2))
  const lies = (t) => Math.abs(t.theta - t.target) < 0.0015 && Math.abs(t.bend) < 0.01
  // Finish or return, from where the held point is and how fast it was
  // moving: past the spine it lands unless flicked back; short of the spine
  // only a quick flick carries it over.
  function release(t, cancel = false) {
    const across = (pose) => t.leaf.side * leafPoint(pose, t.grip[0], t.grip[1], [0, 0, 0])[0]
    let held = across(poseOf(t)), speed = t.thetaVel, upright = t.theta > PI / 2, givenBack = false
    // Where the book moves over with its page, both are still behind the hand
    // when a quick drag ends: a cover is heavy, and the book follows it. What
    // counts is what the hand did: where it wanted the page, and where that page
    // is once the book has caught up. So a cover turns as easily as any page.
    if (t.scene.centerTo !== t.scene.center) {
      const asked = Math.max(t.theta, t.goal), at = (theta) => across(heldPose(t.leaf, layout, t.grip, t.tilt, theta))
      held = at(asked) - t.leaf.side * (place.x - turnCenter(t.scene, asked))
      speed = Math.max(speed, (t.goal - t.theta) * layout.mechanicsFor(t.leaf.leafIndex).omegaFollow / 2)
      upright ||= held < at(PI / 2)
      // How far the hand itself has gone, on the screen. Back where it took the
      // page it gives it back, wherever the book has got to meanwhile.
      const gone = t.drag ? t.grip[0] - t.drag[0] + t.leaf.side * (place.x - t.scene.center) : 1
      givenBack = gone < 0.1 && speed < 2.6
    }
    const travel = clamp((t.grip[0] - held) / (2 * t.grip[0]))
    // A flick is judged as the hand made it, on the screen: zoomed, the same
    // flick moves the page less, so its speed counts that many times more.
    const v = speed * Math.max(1, zoom.s)
    // Folded, the page fills a phone's width and the hand has little room
    // past the spine: a leaf let go past upright goes over.
    const over = travel > 0.5 || (layout.fold && upright)
    const commit = !cancel && !givenBack && (over ? v > -3 : v > 2.6 && travel > (t.finger ? 0.02 : 0.03))
    t.mode = "free"
    t.target = commit ? PI : 0
    t.laid = undefined
    t.screen = null
    invalidate()
  }
  function poseOf(t) {
    const mech = layout.mechanicsFor(t.leaf.leafIndex)
    return leafPose({ theta: t.theta, bend: t.bend, tilt: t.tilt, grip: t.grip, aspect, mech, side: t.leaf.side, rise0: t.leaf.rise0, rise1: t.leaf.rise1, base0: t.leaf.base0, base1: t.leaf.base1, lies0: t.leaf.lies0, lies1: t.leaf.lies1 })
  }
  // Where the free edge of the page in the air is seen, in page widths from the
  // spine: 1 lying on the right, -1 on the left. The page is bent, so its angle
  // alone would be off by up to 0.7 of a page. (For the page map, page-map.js.)
  function leafEdge() {
    const camera = cameraFor(), across = (point) => projectToStage(camera, point, stage.width, stage.height)[0], spine = across([0, 0, 0])
    return (across(leafPoint(poseOf(turn), 1, 0, [0, 0, 0])) - spine) / (across([1, 0, 0]) - spine || 1)
  }

  /* ---------------- frame loop ---------------- */
  // A loupe may cover the window while its stage has scrolled away: it
  // keeps drawing then.
  function invalidate() {
    if (destroyed || frame || (!visible && !loupe.on && !(priming && renderer)) || document.hidden) return
    frame = requestAnimationFrame(tick)
  }
  function tick(time) {
    frame = 0
    if (destroyed || (!visible && !loupe.on && !(priming && renderer)) || document.hidden) return
    const dt = lastTime ? Math.min(0.05, Math.max(0, (time - lastTime) / 1000)) : 1 / 60
    lastTime = time
    advance(dt)
    render()
    // Out of the window nobody sees it go on: it is there at once.
    if (frameEl && refitting() && !visible && !loupe.on && !drawerCloses()) seatRefit()
    if (loosing() && !visible && !loupe.on && !drawerCloses()) seatLoose()
    if ((turn && !turn.resting) || gliding() || astray() || zoomGoal || refitting() || loosing()) invalidate()
    else lastTime = 0
  }
  function advance(dt) { if (refitting()) stepRefit(dt); if (loosing()) stepLoose(dt); stepPlace(dt); if (turn) stepTurn(dt); stepZoom(dt) }
  function preloadList() {
    if (!calm) return variantWanted()
    const base = view === "sheet" ? sheet : spread * 2
    // Folded: the heads of the pages behind (for the way back from Sheet, too; for a
    // window that may become narrow see render's aside), and for the turn onto the back cover the
    // front cover, which shows as they swing back (closing). One spread earlier there
    // is room for its outside only: with both, a turn back from there would miss a page.
    const last = layout.fold && view === "book" ? layout.maxSpread - spread : 9, cover = last < 2 ? [pages[0], pages[1]] : last === 2 ? [pages[0]] : []
    const behind = layout.fold ? [fanArt()?.page, ...cover] : []
    return [...variantWanted(), ...behind, ...[1, 2, 3, -2, -3, -4, 4, 5, -1, -5, -6, 6, 7].map((offset) => pages[base + offset])].filter(Boolean)
  }
  /* ---------------- printed on (versions) ---------------- */
  // A version swaps the pages and the stock together. It waits for the pages
  // of the spread on screen to be uploaded, so the book never shows a blank
  // page; then it changes in one frame.
  function variantWanted() {
    if (!pendingVariant) return []
    const next = wrapped(versionPages(pendingVariant)), base = view === "sheet" ? sheet : spread * 2
    return [layout.fold ? fanArt(pendingVariant)?.page : null, ...[base - 2, base - 1, base, base + 1].map((index) => next[index])].filter(Boolean)
  }
  function setVariant(id, immediate = false) {
    if (!versionOf(id) || (id === variant && !pendingVariant)) return
    pendingVariant = id === variant ? null : id
    syncSettings()
    if (pendingVariant && (immediate || !renderer || root.dataset.ready !== "true")) applyVariant()
    invalidate()
  }
  function applyVariant() {
    variant = pendingVariant
    pendingVariant = null
    pages = book.pages = wrapped(versionPages(variant))
    // A turn in progress belongs to the pages it started with.
    turn = null
    pointer = null
    settings.stock = versionStock(variant)
    Object.assign(settings, stockSettings(settings.stock))
    rebuildLayout()
    syncSettings()
    announce()
  }
  function render() {
    if (!renderer || destroyed) return
    if (pendingVariant && !loose.way && renderer.areReady(variantWanted())) applyVariant()
    const wantLoupe = loupeWanted()
    if (wantLoupe !== loupe.on) { loupe.on = wantLoupe; layoutCanvas() }
    else if ((globalThis.devicePixelRatio || 1) !== layoutRatio || loupeShort()) layoutCanvas()
    const light = lighting(), camera = cameraFor(), air = loose.way && loose.x > 0 && loose.x < 1 ? inTheAir(camera) : null
    let stacks, leaf = null, pose = null, key = "", shut = 0
    if (air) ({ stacks, shut } = air)
    else if (alone()) stacks = [theSheet()]
    else if (turn) {
      // A turn onto or from a closed back cover unfolds or folds the pages
      // behind (stepPack); a leaf going round behind the page or
      // coming back round is one of them (fanNow).
      const way = smoothstep(0.1, 0.9, turn.theta / PI)
      shut = mix(turn.scene.shut, turn.scene.shutTo, way)
      stacks = turn.scene.stacks.map((s) => (s.liesTo ? { ...s, lies: mixLies(s.lies, s.liesTo, way) } : s)).map((s) => (s.foldTops ? { ...s, foldTop: mix(...s.foldTops, clamp(turn.theta / PI)), ...(s.fold !== s.foldTo ? { fold: turn.pack.x, foldTo: null } : {}) } : s))
      leaf = turn.leaf; pose = poseOf(turn)
      key = [turn.direction, spread, turn.theta, turn.bend, turn.tilt, ...turn.grip, settings.caliper, settings.gsm, settings.curl, turn.phase, turn.fold, turn.lift].join("/")
    } else ({ stacks, shut } = sceneFor(spread))
    const fan = air ? air.fan : alone() ? null : fanNow(stacks)
    if (fan) stacks = stacks.filter((s) => !(s.fold > 0))
    // How many device px one page spans as drawn: past its base image (a
    // large window), or zoomed in, the renderer swaps in the page's detail.
    const [p0, p1] = [[0, 0, 0], [1, 0, 0]].map((point) => projectToStage(camera, point, stage.width, stage.height))
    const detail = calm && !refitting() && !loosing() ? { zoomed: zoom.s > 1.02, pagePixels: Math.abs(p1[0] - p0[0]) * (globalThis.devicePixelRatio || 1) } : null
    let ready
    try {
      ready = renderer.render({
        camera, aspect, stacks, leaf, leafPose: pose, leafKey: key, plies, fan, fanArt: fan && fanArt(), rounding: Boolean(turn) && turn.phase !== "turn", fold: !alone() && layout.fold, loose: air?.loose || null, near: loose.near, aside: [...(loose.pictures ? looseWants() : underneath()), ...(refit.near && !layout.fold ? [fanArt()?.page] : [])], dips: layout.dips, shut, raised: between() ? REFIT_RAISED * Math.sin(PI * clamp(refit.x / 0.92)) ** 2 : air?.loose.raised ?? 0, reach: foldsOnTrial() && (alone() || air?.loose.bound.single) ? 0.05 : undefined, mech: layout.inner, detail, loupe: loupe.on,
        settings: frameSettings(), stock: stock(), light, lighting: light, preload: preloadList(), single: alone(),
        staples: Boolean(publication.staples) && !alone(), lastPage: pages.length - 1, legs: air || alone() ? [] : stitches(stacks, leaf),
      })
    } catch (reason) {
      // A shader says that it did not compile once it is first asked for.
      if (root.dataset.ready === "true") throw reason
      flatten()
      return
    }
    // The last page a waiting version needs may have gone up in this very
    // frame, after the check above: swap on the next one.
    if (pendingVariant && renderer.areReady(variantWanted())) invalidate()
    placeLift()
    clipLift()
    outlineLiftHit(camera, stacks, fan)
    whole = Boolean(ready)
    if (ready && root.dataset.ready !== "true") {
      root.dataset.ready = "true"
      priming = false
      fallback.hidden = true
      updateLift()
      if (queued) hurry()
      else unhurry()
      if (calm) reachUnder(900)
      // The still goes one frame after the book has come, never before it. Until
      // then only its paper is left, under the same paper: two shadows on each
      // other would darken for a moment.
      if (still) {
        still.dataset.yielding = "true"
        requestAnimationFrame(() => requestAnimationFrame(dropStill))
      }
    }
    if (queued && root.dataset.ready === "true" && !refitting() && !loosing() && (view === "sheet" || turnReady(queued))) {
      const direction = queued
      queued = 0
      requestAnimationFrame(() => { if (!destroyed) step(direction) })
    }
    root.dataset.frames = String(++renderCount)
  }

  // On its middle spread a booklet stapled through the fold shows the legs of its staples (print-staples.js, legsAt). A page
  // that turns over from there or to there lies on them: they go down into the fold as it lifts at the spine. (Red has not
  // seen them yet: they are there only with the binding that is on trial, on the local server.)
  const onTrial = () => globalThis.__RED_TRIALS__?.state.closes ?? "now", foldsOnTrial = () => (loose.closes ?? onTrial()) !== "now" // (as it was closed last)
  function stitches(stacks, leaf) {
    // (They go down as well as the book begins to fold for a narrow window.)
    const folds = smoothstep(0, 0.12, refit.x); if (!publication.bifolia || !foldsOnTrial() || folds >= 1) return []
    const middle = layout.leafCount / 2, right = stacks.find((s) => s.side > 0), left = stacks.find((s) => s.side < 0), index = leaf ? (leaf.side > 0 ? leaf.leafIndex : leaf.leafIndex + 1) : spread, to = leaf ? (leaf.side > 0 ? index + 1 : index - 1) : index
    const gone = Math.max(folds, index === middle && to === middle ? 0 : index === middle ? smoothstep(0.02, 0.2, turn.theta / PI) : to === middle ? 1 - smoothstep(0.8, 0.98, turn.theta / PI) : 1)
    if (gone >= 1) return []
    const z = Math.max(right?.top || 0, left?.top || 0) - 0.012 * gone
    return STITCHES.flatMap((y) => legsAt({ y: y * aspect / 2, z, pageWidthMm: publication.pageWidthMm }))
  }

  /* ---------------- navigation ---------------- */
  // In a drawer the book's picture is there before the book, and its buttons
  // work. A step asked for before the book, or the pages it leads to, have
  // arrived is made when they have.
  let queued = 0, veilTimer = 0, priming = false, whole = false
  function notYet(direction) {
    if (!options.hold || root.dataset.renderer === "flat" || (root.dataset.ready === "true" && turnReady(direction))) return false
    queued = direction
    hurry()
    return true
  }
  function step(direction, grip = null) {
    if (turn && turn.mode !== "hover") { if (comesDown()) turn.next = [direction, grip]; return }
    // A turn keeps the loupe: the next spread lands under the same magnification.
    const [index, max] = bounds()
    if (index + direction < 0 || index + direction > max) return
    if (view !== "sheet" && notYet(direction)) return
    // A book that is folding or opening turns its page when it has; one that is taken apart or
    // put together goes on to the next page once that is done.
    if ((view !== "sheet" && refitting()) || loosing()) { queued = direction; return }
    // The sheet view passes over blank faces (a wrapper's insides).
    if (view === "sheet") { sheet += direction; while (pages[sheet]?.blank) sheet += direction; announce(); invalidate(); return }
    if (reduced.matches || !renderer || !turnReady(direction)) { turn = null; spread += direction; seatPlace(); announce(); invalidate(); return }
    const hovering = turn?.mode === "hover" && turn.direction === direction ? turn : null
    const t = hovering || beginTurn(direction, grip || [0.97, -aspect * 0.32], "auto")
    t.mode = "auto"
    t.clock = LIFT_SECONDS * clamp(Math.sqrt(t.theta / (PI * 0.62)))
    t.resting = false
    invalidate()
  }
  // now: without the motion.
  function setView(next, now = false) {
    if (!["book", "sheet"].includes(next) || next === view) return
    // A page in the hand is given back; whatever else was to come after it is called off.
    if (turn?.mode === "held") release(turn, true)
    pointer = null
    loose.then = null
    // From the book to the page that is read there, from a page to where it lies in the book. (Turned
    // round on the way, or before it has set out, it goes back to where it came from.)
    if (next === "sheet" ? loose.x === 0 : loose.x === 1) { if (next === "sheet") sheet = pageAt(landsOn()); else spread = Math.floor((sheet + 1) / 2) }
    view = next
    loose.goal = next === "sheet" ? 1 : 0
    now ||= !canMove()
    if (now) { zoom = { ...identityZoom }; zoomGoal = null; syncZoom() } else if (zoomed()) setZoom(identityZoom, false)
    root.querySelectorAll("[data-view]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === view)))
    if (now) { seatLoose(); return }
    Object.assign(loose, { near: true, waited: 0 })
    announce()
    invalidate()
  }

  /* ---------------- input ---------------- */
  function hitAt(x, y) {
    if (!renderer || root.dataset.ready !== "true" || view !== "book" || between() || loosing()) return null
    const ray = rayAt(x, y), stacks = sceneFor(spread).stacks
    // Folded, the pages behind the page are out of reach: where they show, their
    // roll beside it or their heads above it, a press is a turn back (hit.curl);
    // on the page it is a turn on.
    // (The page answers for a hair more than its paper. Beyond its own edge they come
    // first, or the lowest strip of their heads would turn the page on.)
    const hit = hitStack(ray, stacks.filter((s) => !(s.fold > 0)), aspect, layout.inner)
    const right = layout.fold && stacks.find((s) => s.side > 0), at = right && rayAtHeight(ray, right.top), beyond = at && (at[0] < 0 || at[1] > aspect / 2)
    const behind = (!hit || beyond) && layout.fold && stacks.find((s) => s.fold > 0), point = behind && hitFan(ray, layout.fan(behind.leaves).map((sheet) => ({ ...sheet, fold: 1, z0: behind.foldTop - sheet.drop })))
    if (!point) return hit
    return { side: -1, s: 0.95, y: clamp(point[1], -aspect / 2, aspect / 2), z: point[2], stack: behind, curl: true }
  }
  on(root, "click", (event) => {
    const button = event.target.closest("button")
    if (button?.dataset.step) step(Number(button.dataset.step))
    if (button?.dataset.view) setView(button.dataset.view)
    if (button?.dataset.version) setVariant(button.dataset.version)
    if (button?.hasAttribute("data-reset")) { settings = { ...defaults, stock: versionStock(variant), ...stockSettings(versionStock(variant)) }; rebuildLayout(); syncSettings(); announce(); invalidate() }
    if (button?.hasAttribute("data-studio")) options.onOpenStudio?.({ ...api.getConfig(), spread, sheet })
    if (button?.hasAttribute("data-save")) {
      const blob = new Blob([JSON.stringify(api.getConfig(), null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob), link = document.createElement("a")
      link.href = url
      link.download = "print-mockup-preset.json"
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  })
  on(root, "input", (event) => {
    const key = event.target.dataset.setting
    if (!(key in settings)) return
    settings[key] = event.target.type === "range" ? Number(event.target.value) : event.target.value
    if (key === "stock") Object.assign(settings, stockSettings(settings.stock))
    if (["stock", "caliper", "gsm", "curl"].includes(key)) rebuildLayout()
    if (key === "quality") layoutCanvas()
    syncSettings()
    invalidate()
  })
  if (!embed) on(root.querySelector("[data-preset]"), "change", async (event) => {
    const file = event.target.files[0]
    if (!file) return
    try {
      const preset = JSON.parse(await file.text())
      if (destroyed) return
      if (!preset || ![1, 2].includes(preset.version)) throw new Error("Unknown preset version")
      api.configure(preset)
      error.hidden = true
    } catch { if (!destroyed) showError("This preset could not be read. Choose a print mockup preset JSON file.") }
    event.target.value = ""
  })
  on(root, "pointerover", hurry)
  on(root, "focusin", hurry)
  for (const name of ["pointerover", "focusin", "pointerdown"]) on(root, name, (event) => { if (event.target.closest?.("[data-view]")) reachUnder() })
  on(hitEl, "blur", () => { delete hitEl.dataset.pointerFocus })
  on(hitEl, "keydown", (event) => {
    // The keyboard is in use: the focus ring comes back.
    delete hitEl.dataset.pointerFocus
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === "+" || event.key === "=") { event.preventDefault(); zoomAround(1.5, undefined, undefined, false); return }
    if (event.key === "-" || event.key === "_") { event.preventDefault(); zoomAround(1 / 1.5, undefined, undefined, false); settleZoom(); return }
    // Escape while zoomed only zooms out: it must not also close the drawer or studio.
    if (event.key === "0" || (event.key === "Escape" && zoomed())) { event.preventDefault(); event.stopPropagation(); setZoom(identityZoom, false); return }
    // Zoomed, ← → still turn; ↑ ↓ move the view.
    if (zoomed() && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault(); event.stopPropagation()
      panBy(0, (event.key === "ArrowUp" ? 1 : -1) * stage.height * 0.12)
      return
    }
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); event.stopPropagation(); step(event.key === "ArrowRight" ? 1 : -1) }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault()
      const go = () => {
        turn = null
        pointer = null
        if (view === "sheet") sheet = event.key === "Home" ? 0 : pages.length - 1
        else spread = event.key === "Home" ? 0 : layout.maxSpread
        seatPlace()
        announce()
        invalidate()
      }
      queued = 0
      if (loosing()) loose.then = go
      else go()
    }
  })
  // Pointer, wheel and gesture input, on the stage and on the lift layer's
  // hit surface over the bled-out book (see outlineLiftHit).
  const onHit = (name, callback, options) => { on(hitEl, name, callback, options); if (liftHit) on(liftHit, name, callback, options) }
  // A press on the bled-out book is not a click on the page outside the drawer
  // (which would close it).
  if (liftHit) on(liftHit, "click", (event) => event.stopPropagation())
  // The enlarged book has two surfaces that take the pointer, and they move with
  // it. A press on the one and a release on the other is a click on neither: the
  // browser gives it to what holds both, the page, and that would be a click
  // beside the project, which closes it. So it is with a press beside the book that
  // is let go over it.
  if (liftHit) {
    let touched = false
    const own = (event) => event.target === liftHit || event.target === hitEl
    on(window, "pointerdown", (event) => { touched = own(event) }, { capture: true })
    on(window, "pointerup", (event) => { touched ||= own(event) }, { capture: true })
    on(window, "click", (event) => { if (touched && event.detail && !own(event)) event.stopPropagation(); touched = false }, { capture: true })
  }
  // Nor does it take the focus from the stage (a press on a surface that
  // cannot take focus would hand it to the page), so the keys still reach it.
  if (liftHit) on(liftHit, "mousedown", (event) => event.preventDefault())
  // While the loupe covers the window, Escape anywhere zooms back out first:
  // it must not close the drawer under the enlarged book.
  if (liftHit) on(window, "keydown", (event) => {
    if (event.key !== "Escape" || !loupe.on || !zoomed() || event.defaultPrevented) return
    event.preventDefault(); event.stopPropagation()
    setZoom(identityZoom, false)
  }, { capture: true })
  onHit("pointerdown", (event) => {
    // A second finger makes a pinch, unless the first is already turning.
    if (event.pointerType === "touch") {
      touches.set(event.pointerId, [event.clientX, event.clientY])
      if (touches.size === 2 && (!pointer?.dragging || pointer.pan)) {
        if (pointer?.pan && pointer.el.hasPointerCapture?.(pointer.id)) pointer.el.releasePointerCapture(pointer.id)
        pointer = null
        if (turn?.mode === "hover") turn = null
        pinch = pinchPoints()
        return
      }
    }
    if (event.button !== 0 || pointer || pinch) return
    const [x, y] = stagePoint(event)
    const hit = hitAt(x, y)
    // Zoomed, the paper still turns as it does at 1× (hold it and drag, or
    // click it); a press beside the book, or on a single sheet, moves the view.
    if (zoomed() && (!hit || view !== "book")) {
      pointer = { id: event.pointerId, el: event.currentTarget, type: event.pointerType, pan: true, x: event.clientX, y: event.clientY, dragging: true }
      try { pointer.el.setPointerCapture(event.pointerId) } catch { /* synthetic or already released pointer */ }
      hitEl.dataset.pointerFocus = ""
      hitEl.focus({ preventScroll: true, focusVisible: false })
      return
    }
    const fallbackSide = x > stage.width / 2 ? 1 : -1
    if (renderer && root.dataset.ready === "true" && view === "book" && !hit) return
    if (turn && turn.mode !== "hover" && !comesDown()) return
    const direction = hit ? hit.side : fallbackSide
    pointer = { id: event.pointerId, el: event.currentTarget, type: event.pointerType, x0: event.clientX, y0: event.clientY, time: performance.now(), dragging: false, direction, hit }
    // Focus for the arrow keys, without a focus ring: a ring is for keyboard
    // users, and after a drag it drew a blue line along the stage. Browsers
    // without focusVisible get the same from data-pointer-focus in the CSS.
    hitEl.dataset.pointerFocus = ""
    hitEl.focus({ preventScroll: true, focusVisible: false })
  })
  onHit("pointermove", (event) => {
    if (touches.has(event.pointerId)) touches.set(event.pointerId, [event.clientX, event.clientY])
    if (pinch) {
      if (touches.size < 2) return
      const next = pinchPoints()
      zoomAround(next.d / pinch.d, next.m[0], next.m[1], true)
      panBy(next.m[0] - pinch.m[0], next.m[1] - pinch.m[1])
      pinch = next
      return
    }
    if (pointer?.pan) {
      if (pointer.id !== event.pointerId) return
      if (panBy(event.clientX - pointer.x, event.clientY - pointer.y)) pointer.panned = true
      // A finger that drags the book on past its edge carries the page with
      // it, so a book that fills a phone's screen never traps the scroll.
      if (pointer.type === "touch" && Math.abs(panRest) > 0.5 && goesOn(-panRest, pointer.panned)) scrollBy({ top: -panRest, behavior: "instant" })
      pointer.x = event.clientX; pointer.y = event.clientY
      return
    }
    const [x, y] = stagePoint(event)
    if (!pointer) {
      // Hover: the corner of the paper rises where the pointer rests near
      // the edge, as an invitation to take hold of it. The hand only shows
      // over paper; the stage around the book is just the page.
      const over = view === "sheet" || !renderer || root.dataset.ready !== "true" ? "paper" : hitAt(x, y) ? "paper" : ""
      if (hitEl.dataset.over !== over) hitEl.dataset.over = over
      if (!renderer || reduced.matches || view !== "book" || event.pointerType !== "mouse" || refitting() || loosing()) return
      if (turn && turn.mode !== "hover") return
      const hit = hitAt(x, y)
      const band = hit ? smoothstep(0.7, 0.97, hit.s) : 0
      if (hit && band > 0 && !hit.curl && canTurn(hit.side) && turnReady(hit.side)) {
        const mech = layout.mechanicsFor(hit.side > 0 ? spread : spread - 1)
        if (!turn || turn.direction !== hit.side) beginTurn(hit.side, [hit.s, hit.y], "hover")
        turn.grip = [Math.max(0.55, hit.s), hit.y]
        turn.goal = (0.05 + 0.07 * mech.softness) * band
        turn.resting = false
        invalidate()
      } else if (turn?.mode === "hover") { turn.goal = 0; turn.resting = false; invalidate() }
      return
    }
    if (pointer.id !== event.pointerId) return
    const dx = event.clientX - pointer.x0, dy = event.clientY - pointer.y0
    if (!pointer.dragging) {
      // Zoomed, a drag that will not turn a page moves the view instead: a
      // finger drawn up or down (at 1× it scrolls the page), or a page that
      // cannot turn that way.
      const panInstead = () => {
        Object.assign(pointer, { pan: true, dragging: true, x: event.clientX, y: event.clientY })
        try { pointer.el.setPointerCapture(event.pointerId) } catch { /* synthetic or already released pointer */ }
      }
      // A finger decides its direction first (10 px): down or up scrolls at
      // 1× (the browser takes it) and moves the view zoomed; across turns.
      if (pointer.type === "touch") {
        if (Math.hypot(dx, dy) < 10) return
        if (Math.abs(dy) > Math.abs(dx)) { if (zoomed()) panInstead(); else pointer = null; return }
      } else if (Math.hypot(dx, dy) < 5) return
      // Folded, the leaf a turn back takes is behind the page, out of the
      // hand's reach: a drag from the curl, or back across the page, turns it
      // back on its own, as a click on the curl or ← does.
      if (layout.fold && view === "book" && !zoomed() && (pointer.hit?.curl || (pointer.direction > 0 && dx > Math.abs(dy)))) { pointer = null; step(-1); return }
      // The page before is still coming down: the hand has the next as soon as that lies.
      if (turn && turn.mode !== "hover") return
      if (!canTurn(pointer.direction) || view !== "book" || reduced.matches || !renderer || !turnReady(pointer.direction)) { if (zoomed()) panInstead(); return }
      pointer.dragging = true
      try { pointer.el.setPointerCapture(event.pointerId) } catch { /* synthetic or already released pointer */ }
      const hit = pointer.hit
      const grip = [Math.max(0.18, hit?.s ?? 0.95), hit?.y ?? -aspect * 0.3]
      // A hovering corner is already in hand: keep its lift and take hold.
      if (turn?.mode === "hover" && turn.direction === pointer.direction) { turn.mode = "held"; turn.grip = grip }
      else beginTurn(pointer.direction, grip, "held")
      if (turn) turn.finger = pointer.type === "touch" || pointer.type === "pen"
    }
    if (turn?.mode === "held") { turn.screen = [x, y]; turn.resting = false; invalidate() }
  })
  function releasePointer(event, cancel = false) {
    if (!pointer || pointer.id !== event.pointerId) return
    const held = pointer
    pointer = null
    if (held.el.hasPointerCapture?.(event.pointerId)) held.el.releasePointerCapture(event.pointerId)
    if (held.pan) return
    if (held.dragging && turn?.mode === "held") { release(turn, cancel); return }
    if (cancel) return
    // A click turns from the point that was clicked.
    const hit = held.hit
    step(held.direction, hit ? [Math.max(0.6, hit.s), hit.y] : null)
  }
  function endTouch(event) {
    if (!touches.delete(event.pointerId) || !pinch || touches.size >= 2) return
    pinch = null
    settleZoom()
  }
  onHit("pointerup", (event) => { endTouch(event); releasePointer(event) })
  onHit("pointercancel", (event) => { endTouch(event); releasePointer(event, true) })
  // Ctrl/⌘ + wheel is a pinch on a trackpad (Chrome, Firefox, Edge) or a
  // stepped zoom on a mouse wheel; Safari pinches with gesture events. A
  // plain scroll pans a zoomed book and scrolls the page otherwise, or once
  // the book is at its edge.
  onHit("wheel", (event) => {
    if (!renderer || root.dataset.ready !== "true") return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.height : 1
    const dx = event.deltaX * unit, dy = event.deltaY * unit
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      if (gesture) return
      const stepped = event.deltaMode !== 0 || Math.abs(dy) >= 40
      if (stepped) zoomAround(Math.exp(-Math.sign(dy) * 0.42), event.clientX, event.clientY, false)
      else zoomAround(Math.exp(-dy * 0.011), event.clientX, event.clientY, true)
      clearTimeout(zoomSettle)
      zoomSettle = setTimeout(settleZoom, 220)
      return
    }
    if (!zoomed() || pointer) return
    if (event.timeStamp - wheeled.at > 160) wheeled.panned = false // a new one, not the last one's run-out
    wheeled.at = event.timeStamp
    if (panBy(-dx, -dy)) { wheeled.panned = true; event.preventDefault() } else if (!goesOn(dy, wheeled.panned)) event.preventDefault()
  }, { passive: false })
  onHit("gesturestart", (event) => { event.preventDefault(); gesture = { scale: 1 } })
  onHit("gesturechange", (event) => {
    if (!gesture || !renderer || root.dataset.ready !== "true") return
    event.preventDefault()
    zoomAround(event.scale / gesture.scale, event.clientX, event.clientY, true)
    gesture.scale = event.scale
  })
  onHit("gestureend", (event) => { event.preventDefault(); gesture = null; settleZoom() })
  onHit("lostpointercapture", (event) => { if (pointer?.dragging) releasePointer(event) })
  on(hitEl, "pointerleave", () => { if (!pointer && turn?.mode === "hover") { turn.goal = 0; turn.resting = false; invalidate() } })
  on(canvas, "webglcontextlost", (event) => {
    event.preventDefault()
    // Given up on already (flatten): its own notice stands.
    if (!renderer) return
    renderer.destroy()
    renderer = null
    root.dataset.renderer = "flat"
    if (lift.active) dropCanvas()
    turn = null
    pointer = null
    if (refitting()) seatRefit()
    if (loosing()) seatLoose()
    announce()
    showError("3D preview paused. The flat pages remain available.")
  })
  on(canvas, "webglcontextrestored", () => { if (!destroyed) { createRenderer(); invalidate() } })
  on(reduced, "change", () => {
    if (!reduced.matches) return
    if (turn && turn.mode !== "hover" && turn.theta > PI / 2) spread += turn.direction
    turn = null
    pointer = null
    if (refitting()) seatRefit()
    if (loosing()) seatLoose()
    seatPlace()
    announce()
    invalidate()
  })
  on(document, "visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0 } else { lastTime = 0; invalidate() }
  })
  let bleedWidth = 0
  const resize = new ResizeObserver((entries) => {
    let same = canvasSize.width > 0
    for (const { target, contentRect: { width, height } } of entries) {
      if (target === stageEl) { same &&= Math.abs(width - stage.width) < 0.02 && Math.abs(height - stage.height) < 0.02; stage = { width, height } }
      else { same &&= width === bleedWidth; bleedWidth = width }
    }
    // The controller has given the stage this height itself (applyRefit).
    if (same) return
    // A stage turning narrow or wide folds the book or opens it, on its spread.
    if (frameEl) { if ((foldWanted() ? 1 : 0) !== refit.goal) requestAnimationFrame(noteFrame) }
    else if (foldWanted() !== layout.fold) { refit.goal = foldWanted() ? 1 : 0; seatRefit() }
    // (On its way the stage gets its height from the clock, never from here: a size
    // that is changed while sizes are observed is an error in every browser.)
    if (turn) Object.assign(turn.scene, { center: centerOf(spread), centerTo: centerOf(spread + turn.direction) })
    else if (!gliding()) seatPlace()
    layoutCanvas()
    // Drawn now, before this layout is painted: a frame later the old picture would
    // have been seen stretched to the new size.
    if (renderer && root.dataset.ready === "true" && visible && !document.hidden) render()
    invalidate()
  })
  resize.observe(stageEl)
  if (bleed) resize.observe(bleed)
  // Before the new layout is seen, or its frame would jump to the other height. The
  // pages behind are printed from a picture of their own, which is fetched as soon
  // as the window is moved at all.
  if (frameEl) on(window, "resize", () => { if (!refit.near) { refit.near = true; invalidate() } noteFrame(); if (refitting()) applyRefit() })
  // Lifted: follow the drawer's state, and keep the canvas on its stage when
  // the layout around it shifts (a header that changes height on scroll, late
  // images above). Scrolling itself moves the layer with the page.
  const liftWatch = liftContainer ? new MutationObserver(() => updateLift()) : null
  liftWatch?.observe(liftContainer, { attributes: true, attributeFilter: ["data-drawer-state"] })
  const shift = liftEnabled ? new ResizeObserver(() => placeLift()) : null
  shift?.observe(document.body)
  if (liftEnabled) {
    on(window, "scroll", () => { placeLift(); requestAnimationFrame(placeLift); if (loupeShort()) invalidate() }, { passive: true })
    on(window, "resize", () => { placeLift(); if (loupe.on) invalidate() })
  }
  const intersection = new IntersectionObserver((entries) => {
    // Gone and back again while the page was busy, both arrive at once: the last counts.
    visible = entries.at(-1).isIntersecting
    if (!visible && !loupe.on) { cancelAnimationFrame(frame); frame = 0; if (frameEl && refitting() && !drawerCloses()) seatRefit(); if (loosing() && !drawerCloses()) seatLoose() } else { lastTime = 0; invalidate() }
  }, { rootMargin: "120px" })
  intersection.observe(stageEl)

  const api = {
    // setView(view, moving): moving, as the buttons do it; else at once.
    next: () => step(1), previous: () => step(-1), setView: (next, moving = false) => setView(next, !moving),
    configure(preset) {
      if (preset.stock && Object.hasOwn(paperStocks, preset.stock)) {
        settings.stock = preset.stock
        Object.assign(settings, stockSettings(settings.stock))
      }
      for (const [key, min, max] of ranges) {
        if (typeof preset[key] === "number" && Number.isFinite(preset[key])) settings[key] = clamp(preset[key], min, max)
      }
      if (Object.hasOwn(backgrounds, preset.background)) settings.background = preset.background
      if (["auto", "high", "economy"].includes(preset.quality)) settings.quality = preset.quality
      rebuildLayout()
      seatPlace()
      layoutCanvas()
      if (preset.view) setView(preset.view, true)
      if (versions && versionOf(preset.variant) && preset.variant !== variant) setVariant(preset.variant, true)
      // A film stock reads silver-coverage pages; a paper stock, printed ones.
      if (Boolean(paperStocks[settings.stock]?.film) !== Boolean(paperStocks[versionStock(variant)]?.film)) {
        settings.stock = versionStock(variant)
        Object.assign(settings, stockSettings(settings.stock))
        rebuildLayout()
        syncSettings()
      }
      syncSettings()
      invalidate()
    },
    start() { if (!destroyed && !renderer && root.dataset.renderer === "held") { createRenderer(); invalidate() } },
    // Out of sight while something else shows this book in its place (print-fold.js). Its frames
    // go on, so that it is there when it is asked for. fade: how long it takes to go (ms); it
    // goes from where it is seen now, whatever the page does meanwhile.
    veil(on, fade = 0) {
      clearTimeout(veilTimer)
      const slowly = Boolean(on && fade && lift.active)
      if (slowly && !lift.pinned) {
        const { left, top } = lift.layer.getBoundingClientRect()
        Object.assign(lift.layer.style, { position: "fixed", left: `${left}px`, top: `${top}px` })
      } else if (!slowly && lift.pinned) {
        Object.assign(lift.layer.style, { position: "", left: "0px", top: "0px" }); lift.left = lift.top = 0
      }
      lift.pinned = slowly
      placeLift()
      Object.assign(canvas.style, { transition: slowly ? `opacity ${fade}ms linear` : "", opacity: slowly ? "0" : "", visibility: on && !slowly ? "hidden" : "" })
      if (liftHit) liftHit.style.visibility = on ? "hidden" : ""
      if (slowly) { veilTimer = setTimeout(() => { if (!destroyed) api.veil(true) }, fade); return }
      if (!on && fade) canvas.animate([{ opacity: 0 }, { opacity: 1 }], fade) // what was in its place looked otherwise
      // What was seen in its place stood under the page's chrome: it rises over that as after a lift.
      if (!on && lift.active && !lift.wipe?.sink) {
        const bars = findChrome(), covered = coveredBy(bars)
        if (covered > paperTop()) {
          lift.inset = covered; lift.wipe = { from: null, bars, start: performance.now(), duration: LIFT_RISE_MS, sink: false }
          clipLift(); if (!lift.frame) lift.frame = requestAnimationFrame(stepLift)
        }
      }
      invalidate()
    },
    // As the article has it: on the spread it opened on, printed on what it opened with.
    rest() {
      turn = null; pointer = null; zoom = { ...identityZoom }; zoomGoal = null; whole = false; syncZoom()
      if (view !== "book") setView("book", true)
      else if (loosing()) seatLoose()
      spread = clamp(Math.round(Number(options.start) || 0), 0, layout.maxSpread); seatPlace(); announce()
      if (versions) setVariant((versionOf(publication.defaultVersion) || versions[0]).id)
      invalidate()
    },
    // Gets everything ready for its first frame long before it is seen, a little in each frame.
    prime() { if (root.dataset.ready !== "true") { priming = true; invalidate() } },
    getConfig: () => ({ version: 2, ...settings, view, ...(variant ? { variant } : {}) }),
    getState: () => ({
      to: landsOn(),
      view, variant, page: currentPage() + 1, spread, turning: !!turn && turn.mode !== "hover", hovering: turn?.mode === "hover", ready: root.dataset.ready === "true", renderer: root.dataset.renderer, frames: renderCount,
      whole: whole && !pendingVariant, // its last frame had all its pages
      mode: turn?.mode ?? null, direction: turn?.direction ?? 0, edge: turn ? leafEdge() : null, theta: turn?.theta ?? 0, progress: (turn?.theta ?? 0) / PI, bend: turn?.bend ?? 0, tilt: turn?.tilt ?? 0, grip: turn ? { s: turn.grip[0], y: turn.grip[1] } : null,
      center: place.x, gliding: gliding(),
      zoom: { ...zoom }, zooming: !!zoomGoal,
      // folded: how far the left-hand pages are round behind the page; fitted: how far
      // the book is on the way from the wide frame to the tall one.
      fold: layout.fold, phase: turn?.phase ?? null, folding: turn?.fold ?? 0, folded: roundAt(1), fitted: fitAt(), refitting: refitting() || loosing(),
      // apart: on its way from the book to the page alone, or back: how far, which page that is, and
      // how much of the page beside it is gone.
      loose: loose.x, apart: loosing() ? { at: loose.x, page: sheet + 1, gone: loose.way ? loose.gone : loose.x } : null,
    }),
    getDiagnostics: () => renderer?.getStats() || null,
    // Deterministic hooks for audits and for driving the engine when the
    // page is in a background tab, where animation frames are throttled.
    test: {
      advance(seconds, stepSize = 1 / 120) { for (let t = 0; t < seconds && (turn || gliding() || astray() || refitting() || loosing()); t += stepSize) advance(stepSize); render(); return api.getState() },
      // From the book (0) to the page alone (1): as far as said, and it stays there; without a
      // number it goes on by itself.
      loose(x) {
        loose.still = x !== undefined
        if (loose.still) {
          if (x > 0 && x < 1) { if (!loose.way) { if (view === "sheet") spread = Math.floor((sheet + 1) / 2); loose.goal = view === "sheet" ? 0 : 1; setOut() } Object.assign(loose, { x, v: 0 }) } else Object.assign(loose, { x: clamp(x), v: 0, goal: clamp(x), way: null, pictures: null, gone: clamp(x) })
          render()
        } else invalidate()
        return api.getState()
      },
      under: () => { loose.near = true; render(); return underneath().length },
      // What is in the air there, as it is drawn (inTheAir).
      air: () => (loose.way && loose.x > 0 && loose.x < 1 ? inTheAir(cameraFor()) : null),
      way: () => loose.way,
      // From wide (0) to narrow (1): as far as said, and it stays there; without a
      // number it goes on by itself.
      refit(x) {
        refit.still = x !== undefined
        if (refit.still) { Object.assign(refit, { x: clamp(x), v: 0, high: 0, page: 0 }); turn = null; applyRefit(); announce(); render() } else invalidate()
        return api.getState()
      },
      renderNow() { render(); return renderer?.getStats() || null },
      snapshot(type = "image/png") { render(); return canvas.toDataURL(type) },
      probe(x, y, width, height) { render(); return renderer?.readPixels(x, y, width, height) || null },
      pose(state) {
        if (!canTurn(state.direction)) return null
        const t = beginTurn(state.direction, state.grip || [0.97, -aspect * 0.32], state.mode || "held")
        Object.assign(t, { theta: state.theta ?? 0, bend: state.bend ?? restingBend(state.theta ?? 0, layout.mechanicsFor(t.leaf.leafIndex)), tilt: state.tilt ?? t.tilt, resting: true })
        if (t.pack) Object.assign(t.pack, glideAt(stackFoldAt(t.scene.stacks.find((s) => s.fold !== s.foldTo), t.theta)))
        // Folded: { phase: "wrap" | "unwrap", fold, lift } poses a leaf going round.
        if (state.phase) Object.assign(t, { phase: state.phase, fold: state.fold ?? (state.phase === "unwrap" ? 1 : 0), lift: state.lift ?? 0, free: state.free ?? 0 })
        seatPlace()
        render()
        return api.getState()
      },
      drag(points, dt = 1 / 60, finger = false) {
        // points: stage-relative [x, y]; the first is the press.
        const [x0, y0] = points[0]
        const hit = hitAt(x0, y0)
        if (!hit || !canTurn(hit.side)) return null
        beginTurn(hit.side, [Math.max(0.18, hit.s), hit.y], "held")
        turn.finger = finger
        const trace = []
        for (const [x, y] of points.slice(1)) { turn.screen = [x, y]; advance(dt); trace.push({ theta: turn.theta, bend: turn.bend, tilt: turn.tilt }) }
        return trace
      },
      release(cancel = false) { if (turn) release(turn, cancel); return api.getState() },
      // Loupe: zoom({ s, x, y }) sets it at once; zoomAt(factor, clientX, clientY) as a pinch would.
      zoom(state) { if (state) setZoom(clampZoom({ ...identityZoom, ...state }), true); render(); return { ...zoom } },
      zoomAt(factor, clientX, clientY) { zoomAround(factor, clientX, clientY, true); render(); return { ...zoom } },
      clear() { turn = null; seatPlace(); render() },
      camera: () => cameraFor(),
      stage: () => ({ ...stage }),
      // World point [x, y, z] (page widths) to stage-relative px.
      project: (point) => projectToStage(cameraFor(), point, stage.width, stage.height),
      // Folded: the sheets that show behind the page, and a place (client px) on the
      // outermost one's head, where it stands out above the page's.
      fan: () => {
        const fan = view === "book" && !turn && !loosing() ? fanNow(sceneFor(spread).stacks) : null
        if (!fan) return null
        const { roll, z0 } = fan.at(-1), r = stageEl.getBoundingClientRect(), camera = cameraFor(), at = (point) => projectToStage(camera, point, stage.width, stage.height)
        const [x, y] = at(foldPoint(roll, 1, z0, 0.96, aspect / 2 - 0.03, [0, 0, 0])), h = aspect / 2
        const point = (sheet, s, v) => at(foldPoint(sheet.roll, 1, sheet.z0, s, v, [0, 0, 0]))
        // From the page's upper corner to the outermost sheet's: down each one's
        // fore-edge to the head of the one inside it (at first the page's), and out.
        const heads = [[at([1, h, 0]), at([0.4, h, 0])], ...fan.map((sheet) => [point(sheet, 1, h), point(sheet, 0.85, h), point(sheet, 1, h - 0.3)])]
        const meet = ([a, b], [c, d], [e, f], [g, i]) => { const p = c - a, q = d - b, r = g - e, s = i - f, t = ((e - a) * s - (f - b) * r) / (p * s - q * r); return [a + p * t, b + q * t] }
        const steps = heads.slice(1).flatMap(([corner, , down], i) => [meet(corner, down, heads[i][0], heads[i][1]), corner])
        // Round the roll: out along its head to where it turns away from the eye, and
        // back along its foot.
        const curl = (v) => { const out = [point(fan.at(-1), 0, v)]; for (let s = 0.02; s < 0.8; s += 0.02) { const next = point(fan.at(-1), s, v); if (next[0] > out.at(-1)[0]) break; out.push(next) } return out }
        const outline = [at([0, -h, 0]), at([1, -h, 0]), heads[0][0], ...steps, meet(heads.at(-1)[0], heads.at(-1)[1], heads[0][0], heads[0][1]), ...curl(h).slice(1), ...curl(-h).slice(1).reverse()]
        // outline: the paper as it is seen, stage px (page, heads, roll); rise: how
        // much lower than the stage's middle the page would lie, given the room.
        return { rise: layout.riseFor(place.x), sheets: fan.length, strips: fan.filter((sheet) => sheet.strip).length, shares: fan.map((sheet) => sheet.share), crest: [r.left + x, r.top + y], outline }
      },
      canvas: () => ({ ...canvasSize, overscan: { ...overscan } }),
      lifted: () => lift.active,
      // The loupe's canvas window: on, the scroll room it kept, its hit outline.
      loupe: () => ({ on: loupe.on, room: loupe.room, outline: loupe.outline, canvasOffset: { ...canvasOffset } }),
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      clearTimeout(zoomSettle)
      clearTimeout(calmTimer)
      clearTimeout(underTimer)
      clearTimeout(veilTimer)
      events.abort()
      resize.disconnect()
      intersection.disconnect()
      cancelAnimationFrame(frame)
      renderer?.destroy()
      renderer = null
      turn = null
      pointer = null
      if (bleed) bleed.style.overflowX = bleedClip
      liftWatch?.disconnect()
      shift?.disconnect()
      if (lift.frame) cancelAnimationFrame(lift.frame)
      lift.active = false
      lift.layer?.remove()
      if (host.printMockup === api) { delete host.printMockup; host.replaceChildren() }
    },
  }
  host.printMockup = api
  const rect = stageEl.getBoundingClientRect()
  stage = { width: rect.width, height: rect.height }
  refit.x = refit.goal = refit.from = foldWanted() ? 1 : 0
  layFrame()
  if (refit.x) rebuildLayout()
  if (options.config) api.configure(options.config)
  const start = Math.round(Number(options.start) || 0)
  if (view === "sheet") { sheet = clamp(Number(options.sheet ?? start * 2), 0, pages.length - 1); spread = clamp(Math.floor((sheet + 1) / 2), 0, layout.maxSpread) }
  else spread = clamp(start, 0, layout.maxSpread)
  seatPlace()
  opened = lying()
  if (still && still.hasAttribute("data-folded") !== Boolean(layout.fold)) dropStill()
  if (options.hold) root.dataset.renderer = "held"
  else createRenderer()
  syncSettings()
  announce()
  invalidate()
  return api
}

// Hanging print scenes in a case study (Hohhot's badge and pole banners):
// a frameless stage under the drawer's ink rule, the page as the wall, and
// objects a hand can turn. Loaded on demand by print-mockup-entry.js when a
// [data-print-hang] host nears the viewport.
//
// Input, as in the book (print-mockup.js):
// - a drag turns what it takes hold of: a badge about its cord or lanyard,
//   the pole with both banners about its axis; let go, a badge turns back
//   under its hanger's twist and a flicked pole slows to a stop;
// - pinch (trackpad or touch), Ctrl/⌘ + wheel, or + − 0 on the keys zoom, up
//   to 3× about the pointer; while zoomed a plain scroll, a two-finger drag
//   or a drag off the objects moves the view, and Escape, 0 or a double
//   click zoom back out;
// - zoomed, the scene is not held inside the stage: the canvas moves into a
//   layer over the page, the window's size, so the enlarged objects run out
//   over the drawer's copy, its title bar and the site header (as the book
//   does since 13 December). The change happens on the first and last frames
//   of a zoom, when the whole stage is still on both canvases, so nothing
//   jumps.
//
// At rest the pole scene is drawn over the page's sticky chrome too, as the
// book is (Red, 13 Dec: 「我希望上面也可以bleed out，之前做的限制规则可以取消」):
// its resting canvas moves into a layer over the page once its drawer has
// settled (see "over the page chrome at rest"), and nothing of it is held
// below the top rule when zoomed.
//
// Motion: the pole and its banners turn slowly on their own while the
// pointer is elsewhere (Red's ask, 13 Dec), and stop under the pointer, so
// that only a hand turns them; the badges move only when a hand moves them.
// A body that has come to rest is put back exactly where it started, so its
// resting picture is the first one again to the pixel. Off screen nothing
// is drawn and nothing turns.
import { HangRenderer } from "./print-hang-renderer.js"
import { badgeScene, bannerScene } from "./print-hang-scenes.js"
import { hangCamera, hangPixelScale, clamp } from "./print-hang-model.js"
import { hangScenes } from "./print-hang-data.js"
import { besidePage } from "./side-room.js"

export { hangScenes }
export { prepareHang } from "./print-hang-renderer.js"

const ZOOM_MAX = 3
// Zoomed, the canvas covers the window and this much of its height more
// above and below, so a scroll moves it with the page on the compositor.
const LIFT_ROOM = 0.3
// Device pixels: at rest the stage; zoomed, the window's layer, at the same
// device scale (its room above and below shrinks to fit the budget before
// the scale would). Both multisampled 2×, both on the device pixel grid, so
// the lifted canvas's first frame is the stage's last one exactly.
const BUDGET = { rest: 5.6e6, zoom: 10.5e6 }
const SAMPLES = 2
// At rest the canvas runs past the stage, so what turns can leave it (Red,
// 13 Dec: 「这边的这个旋转是可以出画的」): a share of the stage's height above
// and below, some px beside it, never past the window's sides. What belongs
// to the rules (the pole, the cords and straps, the wall's shadows) is still
// drawn only inside the stage; what turns (the banners and their arms, the
// badges) is not held by it.
const OVERSCAN = { y: 0.14, x: 56 }

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
// The window, and where the page is seen past its right edge as much more.
const seenWidth = () => (document.documentElement.clientWidth || innerWidth) + besidePage()
const resolveUrl = (src) => (/^(data:|blob:)/.test(src) ? src : new URL(src, document.body.dataset.base || new URL("../", location.href).href).href)

// The part of the scene the stage shows (mm at the scene's depth): all of
// the composition, at the largest size that fits. A scene that hangs from
// the rule keeps its top on the stage's top edge; the rest is centred.
export function fitWindow(bounds, width, height, anchorTop) {
  const mm = Math.max((bounds.right - bounds.left) / width, (bounds.top - bounds.bottom) / height)
  const cx = (bounds.left + bounds.right) / 2, w = width * mm, h = height * mm
  const top = anchorTop ? bounds.top : (bounds.top + bounds.bottom) / 2 + h / 2
  return { left: cx - w / 2, right: cx + w / 2, top, bottom: top - h }
}

export function mountHangMockup(host, config, options = {}) {
  const reduced = options.reducedMotion ?? prefersReducedMotion()
  const stage = document.createElement("div")
  stage.className = "ph-stage"
  stage.dataset.ready = "false"
  stage.innerHTML = `<canvas class="ph-canvas" aria-hidden="true"></canvas><div class="ph-hit" tabindex="0" role="img"></div>`
  const canvas = stage.querySelector("canvas"), hit = stage.querySelector(".ph-hit")
  hit.setAttribute("aria-label", config.label)
  if (reduced) hit.dataset.still = "true"
  host.replaceChildren(stage)

  let width = 0, height = 0, camera = null, view = null
  let raf = 0, last = 0, suspended = false, ready = false, onscreen = true
  // Who is engaged with the scene: the pointer over it, a finger on it (and
  // a moment after), its focus, a zoom. Engaged, nothing turns on its own.
  let inside = false, touching = false, focused = false, touchTimer = 0
  let zoom = { s: 1, tx: 0, ty: 0 }, zoomGoal = null, settleTimer = 0, gesture = null
  const identity = { s: 1, tx: 0, ty: 0 }
  // The lifted canvas: a layer in document coordinates over the window.
  const lift = { layer: null, hit: null, on: false, rect: null, scrollY: 0, outline: "", coverY: -Infinity, room: 0 }
  // At rest, the pole scene's canvas over the page's chrome (see "over the
  // page chrome at rest"); badges stay in their stages.
  const OVER = config.kind === "banners"
  const OVER_RISE_MS = 360, OVER_SINK_MS = 260
  const over = { layer: null, on: false, left: 0, top: 0, inset: 0, wipe: null, frame: 0 }
  let scale = 1, restRect = null
  let renderer = null, scene = null
  let destroyed = false
  const fail = () => {
    if (destroyed) return
    destroyed = true
    try { renderer?.destroy() } catch {}
    dropLift()
    host.innerHTML = `<p class="ph-fallback">The interactive model could not load. The flat artwork follows below.</p>`
  }
  try {
    renderer = new HangRenderer(canvas, { resolveUrl, invalidate: () => invalidate(), onError: fail, onCompiled: () => { reframe(); render() } })
    scene = config.kind === "banners"
      ? bannerScene({ art: config.art, renderer })
      : badgeScene({ hardware: config.hardware, art: config.art, renderer })
  } catch {
    fail()
    return { destroy() {} }
  }


  /* ---------------- layout ---------------- */
  function canvasRect() { return lift.on ? lift.rect : restRect }
  function layout() {
    if (destroyed) return
    const r = stage.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return
    width = r.width; height = r.height
    view = fitWindow(scene.bounds, width, height, scene.anchorTop)
    // The room past the stage: within the budget at the window's own scale
    // it is shrunk first (height, then width), and only then the scale.
    const dpr = window.devicePixelRatio || 1, vw = seenWidth()
    let padL = Math.min(OVERSCAN.x, Math.max(0, Math.floor(r.left))), padR = Math.min(OVERSCAN.x, Math.max(0, Math.floor(vw - r.right)))
    let padY = Math.round(height * OVERSCAN.y)
    const fit = BUDGET.rest / (dpr * dpr)
    if ((width + padL + padR) * (height + 2 * padY) > fit) padY = Math.max(0, Math.floor((fit / (width + padL + padR) - height) / 2))
    if ((width + padL + padR) * (height + 2 * padY) > fit) padL = padR = 0
    scale = hangPixelScale(width + padL + padR, height + 2 * padY, dpr, BUDGET.rest)
    // The canvas's corner sits on a device pixel: it may start a fraction of
    // a pixel before the room and end a fraction after it.
    const frac = (v) => ((v * scale) % 1 + 1) % 1
    const left = -padL - frac(r.left - padL) / scale, top = -padY - frac(r.top - padY) / scale
    restRect = { left, top, width: Math.ceil((width + padR - left) * scale) / scale, height: Math.ceil((height + padY - top) * scale) / scale }
    if (lift.on) placeLift(r)
    const rect = canvasRect()
    Object.assign(canvas.style, { left: lift.on || over.on ? "0px" : `${rect.left}px`, top: lift.on || over.on ? "0px" : `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` })
    if (over.on) placeOver()
    // A window too large for the budget even without room: the lifted
    // canvas alone drops its scale (and its first frame is then not exact).
    const k = lift.on ? Math.min(scale, Math.sqrt(BUDGET.zoom / (rect.width * rect.height))) : scale
    if (!suspended) {
      try { renderer.resize(Math.round(rect.width * k), Math.round(rect.height * k), SAMPLES) } catch { fail(); return }
    }
    camera = hangCamera({ stage: { width, height }, canvas: rect, world: view, zRef: scene.zRef, distance: scene.distance, zoom })
    if (!suspended) render()
  }
  // The camera alone (zoom or pan changed; the canvas did not).
  function reframe() {
    if (!view) return
    camera = hangCamera({ stage: { width, height }, canvas: canvasRect(), world: view, zRef: scene.zRef, distance: scene.distance, zoom })
  }

  // The wall's shadow mask covers a fixed part of the wall (the scene's
  // composition with room around it, and well above the rule for the cords),
  // whatever the canvas: so a shadow is the same on the stage and lifted.
  function wallFor() {
    if (!scene.wall) return null
    const b = scene.bounds, left = b.left - 80, right = b.right + 80, top = b.top + 520, bottom = b.bottom - 80
    return { ...scene.wall, maskMin: [left, bottom], maskSize: [right - left, top - bottom] }
  }

  // On the lifted canvas the scene is drawn inside the enlarged stage at
  // first, then, by 1.15×, out to the canvas's edges: at 1× the lifted
  // picture is the stage's picture exactly (the cords and the pole stop at
  // the rules as they do at rest), and what lies past the rules comes out
  // as the zoom grows instead of appearing in one frame.
  // How far down the window the page's sticky or fixed chrome (the site
  // header, the drawer's title bar) covers the stage, in client px: found
  // by hit-testing down the stage, since a sticky bar's own box need not be
  // where it paints. The lowest covered point counts; -Infinity: nothing.
  function coveredTo() {
    const s = stage.getBoundingClientRect()
    const mine = (el) => !el || stage.contains(el) || lift.layer?.contains(el)
    const covered = (x, y) => !mine(document.elementsFromPoint(x, y).find((el) => !lift.layer?.contains(el)))
    let edge = -Infinity
    for (const fx of [0.2, 0.5, 0.8]) {
      const x = clamp(s.left + s.width * fx, 0, innerWidth - 1)
      let last = null
      for (let y = Math.max(0, s.top) + 0.5; y < Math.min(innerHeight, s.top + s.height * 0.6); y += 3) if (covered(x, y)) last = y
      if (last === null) continue
      // The chrome's edge lies between the last covered sample and the next:
      // find it to a twentieth of a pixel, so the band hidden under it is
      // exactly what the chrome hides.
      let lo = last, hi = last + 3
      for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2; if (covered(x, mid)) lo = mid; else hi = mid }
      edge = Math.max(edge, hi)
    }
    return edge
  }
  // Two regions of the canvas (device px from its top left): `free`, where
  // what turns may be drawn, and `stage`, for what stops at the rules. At
  // rest: the whole canvas, and the stage. Lifted for a zoom: at 1× the same
  // two, enlarged with the view and cut below the chrome, opening to the
  // lifted canvas's edges by 1.15×.
  function clipFor() {
    const rect = canvasRect(), px = renderer.size.width / rect.width
    const toCanvas = (box) => ({ left: (box.left - rect.left) * px, right: (box.right - rect.left) * px, top: (box.top - rect.top) * px, bottom: (box.bottom - rect.top) * px })
    if (!lift.on) return { free: null, stage: toCanvas({ left: 0, top: 0, right: width, bottom: height }), rule: toCanvas({ left: restRect.left, top: 0, right: restRect.left + restRect.width, bottom: restRect.top + restRect.height }) }
    const k = clamp((zoom.s - 1) / 0.15), e = k * k * (3 - 2 * k)
    const canvasBox = { left: rect.left, top: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height }
    // The pole scene is over the chrome at rest as well: nothing is hidden
    // under it at 1×.
    const under = !OVER && lift.coverY > -Infinity ? lift.coverY - stage.getBoundingClientRect().top : -Infinity
    const open = (box) => {
      const b = { left: zoom.tx + zoom.s * box.left, top: zoom.ty + zoom.s * box.top, right: zoom.tx + zoom.s * box.right, bottom: zoom.ty + zoom.s * box.bottom }
      // What the chrome hides stays hidden at 1× and rises out from under
      // its edge as the zoom grows.
      if (e < 1) b.top = Math.max(b.top, under)
      const lerp = (key) => b[key] + (canvasBox[key] - b[key]) * e
      return toCanvas({ left: lerp("left"), top: lerp("top"), right: lerp("right"), bottom: lerp("bottom") })
    }
    // The pole scene opens on every side with the zoom: Red lifted the top
    // rule's hold on it (13 Dec, 「我希望上面也可以bleed out，之前做的限制规则可以取消」).
    if (OVER) {
      return {
        free: open({ left: restRect.left, top: restRect.top, right: restRect.left + restRect.width, bottom: restRect.top + restRect.height }),
        stage: open({ left: 0, top: 0, right: width, bottom: height }),
        rule: open({ left: restRect.left, top: 0, right: restRect.left + restRect.width, bottom: restRect.top + restRect.height }),
      }
    }
    // The badges: zoomed, nothing runs out above the top rule where it is on
    // screen (Red, 13 Dec, of the pole then: 「然后在放大的时候上面的这个部分不要bleed
    // out，其他的可以」); the other sides open with the zoom. What may pass the
    // rule at 1× is drawn back under it as the zoom grows.
    const rule = Math.max(e < 1 ? under : -Infinity, 0)
    const belowRule = (box, from) => {
      const c = open(box)
      const t = from === undefined ? rule : from + (rule - from) * e
      c.top = (t - rect.top) * px
      return c
    }
    const restTop = Math.max(zoom.ty + zoom.s * restRect.top, under)
    return {
      free: belowRule({ left: restRect.left, top: restRect.top, right: restRect.left + restRect.width, bottom: restRect.top + restRect.height }, restTop),
      stage: belowRule({ left: 0, top: 0, right: width, bottom: height }),
      rule: belowRule({ left: restRect.left, top: 0, right: restRect.left + restRect.width, bottom: restRect.top + restRect.height }),
    }
  }

  function render() {
    if (destroyed || suspended || !camera) return
    const clip = clipFor()
    renderer.render({ camera, light: scene.light, wall: wallFor(), draws: scene.draws(), clip: clip.free, stageClip: clip.stage, ruleClip: clip.rule })
    if (lift.on) outlineLiftHit()
    if (!ready && renderer.texturesReady) { ready = true; stage.dataset.ready = "true" }
    if (ready) maybeDrop()
    if (OVER) { if (over.on) placeOver(); else if (ready) syncOver() }
  }

  /* ---------------- frames ---------------- */
  function invalidate() {
    if (!raf && !destroyed && (!suspended || lift.on) && (onscreen || lift.on || held)) raf = requestAnimationFrame(tick)
  }
  function syncEngaged() {
    scene.engage?.(inside || touching || focused || zoomed() || !!held)
    last = 0
    invalidate()
  }
  function tick(now) {
    raf = 0
    if (destroyed) return
    const dt = last ? Math.min(1 / 30, (now - last) / 1000) : 1 / 60
    stepZoom(dt)
    const moving = !reduced && scene.step(dt)
    if (lift.on && liftShort()) layout(); else { reframe(); render() }
    // Back at 1× with nothing left to move: the canvas returns to the stage.
    if (lift.on && !zoomed() && !zoomGoal) dropLift()
    if (moving || zoomGoal || (!reduced && scene.awake)) { last = now; invalidate() } else last = 0
  }

  /* ---------------- zoom ---------------- */
  const zoomed = () => zoom.s > 1.0005 || (zoomGoal?.s ?? 1) > 1.0005
  function clampZoom(z) {
    const s = clamp(z.s, 1, ZOOM_MAX)
    return { s, tx: clamp(z.tx, width - s * width, 0), ty: clamp(z.ty, height - s * height, 0) }
  }
  function setZoom(next, immediate) {
    if (immediate || reduced) { zoom = next; zoomGoal = null } else zoomGoal = next
    if (zoomed() && !lift.on) liftCanvas()
    syncZoomed()
    syncEngaged()
  }
  function zoomAround(factor, clientX, clientY, immediate) {
    if (!ready) return
    const from = zoomGoal || zoom, r = stage.getBoundingClientRect()
    const qx = clientX === undefined ? width / 2 : clientX - r.left, qy = clientY === undefined ? height / 2 : clientY - r.top
    const s = clamp(from.s * factor, 1, ZOOM_MAX), k = s / from.s
    setZoom(clampZoom({ s, tx: qx - k * (qx - from.tx), ty: qy - k * (qy - from.ty) }), immediate)
  }
  // Moves the enlarged view by (dx, dy) px; false at its edge that way, so
  // the page may scroll on instead.
  function panBy(dx, dy) {
    const from = zoomGoal || zoom
    const next = clampZoom({ s: from.s, tx: from.tx + dx, ty: from.ty + dy })
    if (Math.abs(next.tx - from.tx) + Math.abs(next.ty - from.ty) < 0.01) return false
    setZoom(next, true)
    return true
  }
  // Just above 1× after a gesture means "back to the whole scene".
  function settleZoom() {
    const z = zoomGoal || zoom
    if (z.s < 1.06 && (z.s !== 1 || z.tx || z.ty)) setZoom(identity, false)
  }
  function stepZoom(dt) {
    if (!zoomGoal) return
    const k = 1 - Math.exp(-dt / 0.085)
    zoom = { s: Math.exp(Math.log(zoom.s) + Math.log(zoomGoal.s / zoom.s) * k), tx: zoom.tx + (zoomGoal.tx - zoom.tx) * k, ty: zoom.ty + (zoomGoal.ty - zoom.ty) * k }
    if (Math.abs(Math.log(zoom.s / zoomGoal.s)) < 2e-4 && Math.abs(zoom.tx - zoomGoal.tx) < 0.05 && Math.abs(zoom.ty - zoomGoal.ty) < 0.05) { zoom = zoomGoal; zoomGoal = null }
    syncZoomed()
  }
  function syncZoomed() {
    const on = zoomed()
    for (const el of [hit, lift.hit]) if (el) { if (on) el.dataset.zoomed = ""; else delete el.dataset.zoomed }
  }

  /* ---------------- the lifted canvas ---------------- */
  function placeLift(r = stage.getBoundingClientRect()) {
    const vw = seenWidth(), vh = innerHeight
    // As much room as the budget allows at the stage's own device scale.
    const fit = BUDGET.zoom / (vw * scale * scale)
    const room = Math.max(0, Math.round(Math.min(vh * LIFT_ROOM, (fit - vh) / 2)))
    lift.room = room
    lift.rect = { left: -r.left, top: -room - r.top, width: vw, height: vh + 2 * room }
    const style = lift.layer.style
    style.width = `${vw}px`; style.height = `${vh + 2 * room}px`
    style.left = `${scrollX}px`; style.top = `${scrollY - room}px`
    // Whatever offsets the document adds: measure, then correct.
    const placed = lift.layer.getBoundingClientRect()
    const dx = 0 - placed.left, dy = -room - placed.top
    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) { style.left = `${scrollX + dx}px`; style.top = `${scrollY - room + dy}px` }
    lift.scrollY = scrollY
    if (lift.hit) { lift.hit.style.width = style.width; lift.hit.style.height = style.height }
  }
  function liftShort() {
    return Math.abs(scrollY - lift.scrollY) > Math.max(8, lift.room * 0.6)
  }
  function liftCanvas() {
    if (lift.on || destroyed) return
    if (!lift.layer) {
      lift.layer = document.createElement("div")
      lift.layer.className = "ph-lift"
      lift.layer.setAttribute("aria-hidden", "true")
      lift.hit = document.createElement("div")
      lift.hit.className = "ph-lift-hit"
      bindInput(lift.hit)
      // A press on the bled-out scene is not a click outside the drawer, and
      // it does not take the focus from the stage.
      lift.hit.addEventListener("click", (event) => event.stopPropagation())
      lift.hit.addEventListener("mousedown", (event) => event.preventDefault())
    }
    lift.coverY = coveredTo()
    // From the resting layer over the chrome the zoom takes the canvas as it
    // is: its first frame at 1× is the same picture.
    if (over.on) leaveOver()
    document.body.append(lift.layer)
    lift.layer.append(canvas, lift.hit)
    lift.on = true
    layout()
  }
  function dropLift() {
    if (!lift.on) return
    lift.on = false
    stage.prepend(canvas)
    lift.layer?.remove()
    lift.outline = ""
    if (!destroyed) layout()
    // The pole scene goes straight back over the chrome, as it was drawn at 1×.
    if (OVER && !destroyed) syncOver(true)
  }

  /* ---------------- over the page chrome at rest ---------------- */
  // The pole scene is drawn over the page's sticky chrome (the site header,
  // the drawer's title bar) at rest too, as the book is: once it is ready,
  // near the viewport and its drawer has settled, the resting canvas moves
  // into a layer of its own over the page (.ph-over), at the same place and
  // size, and scrolls with the page there. What the chrome hid at that moment
  // rises out from under its edge (OVER_RISE_MS); before the drawer closes it
  // sinks back under it (OVER_SINK_MS) while the closing drawer's edge cuts
  // the canvas, and the canvas returns to the stage. Nothing appears or goes
  // in one frame.
  function overWanted() {
    return OVER && ready && !destroyed && !suspended && !lift.on && (!drawer || drawer.dataset.drawerState === "settled")
  }
  function syncOver(immediate = false) {
    const want = overWanted()
    if (want && !over.on) raiseOver(immediate)
    else if (want && over.wipe?.sink) wipeOver(false, OVER_RISE_MS)
    else if (!want && over.on && !over.wipe?.sink) {
      // Clear of the chrome, it has nothing to sink: it goes back into its
      // sheet at once, and rides under the bar with it.
      if (destroyed || suspended || immediate || chromeCover(closingBars()) <= -restRect.top) lowerOver()
      else wipeOver(true, OVER_SINK_MS)
    }
  }
  // The fixed or sticky chrome over the canvas, found by hit-testing down the
  // middle of the stage; a bar that holds the stage itself is not over it.
  function chromeBars() {
    const s = stage.getBoundingClientRect()
    const x = clamp(s.left + s.width / 2, 0, innerWidth - 1), top = s.top + restRect.top
    const bars = new Set(), seen = new Map()
    const barOf = (el) => {
      if (!el || stage.contains(el)) return null
      if (!seen.has(el)) {
        let found = null
        for (let a = el; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
          if (a.contains(stage)) break
          const position = getComputedStyle(a).position
          // (Or lies where it is pinned, while a phone is being turned: header-touch-fold.js.)
          if (position === "fixed" || position === "sticky" || a.hasAttribute("data-lies")) { found = a; break }
        }
        seen.set(el, found)
      }
      return seen.get(el)
    }
    for (let y = Math.max(0, top) + 0.5; y < Math.min(innerHeight, s.top + s.height * 0.6); y += 6) {
      const bar = barOf(document.elementsFromPoint(x, y).find((el) => !over.layer?.contains(el) && !lift.layer?.contains(el)))
      if (bar) bars.add(bar)
    }
    return [...bars]
  }
  // While its drawer closes, the scene also meets the bar the sheet goes back
  // under, wherever that stands now.
  function closingBars() {
    const bar = drawer?.previousElementSibling
    return [...new Set([...chromeBars(), ...(bar ? [bar] : [])])]
  }
  // How far down from the canvas's top edge that chrome covers it now (CSS
  // px), read live: the page may scroll while the scene rises or sinks.
  function chromeCover(bars) {
    let bottom = -Infinity
    for (const bar of bars) if (bar.isConnected) bottom = Math.max(bottom, bar.getBoundingClientRect().bottom)
    return bottom > -Infinity ? Math.max(0, bottom - (stage.getBoundingClientRect().top + restRect.top)) : 0
  }
  function raiseOver(immediate) {
    if (!over.layer) {
      over.layer = document.createElement("div")
      over.layer.className = "ph-over"
      over.layer.setAttribute("aria-hidden", "true")
    }
    const bars = immediate ? [] : chromeBars(), covered = chromeCover(bars)
    Object.assign(over.layer.style, { left: "0px", top: "0px" }); over.left = over.top = 0
    document.body.append(over.layer)
    over.layer.append(canvas)
    over.on = true
    Object.assign(canvas.style, { left: "0px", top: "0px" })
    placeOver()
    over.inset = covered
    clipOver()
    if (covered > 0.5) {
      // A rise starts from the live chrome edge (from: null), not a number.
      over.wipe = { from: null, bars, start: performance.now(), duration: OVER_RISE_MS, sink: false }
      if (!over.frame) over.frame = requestAnimationFrame(stepOver)
    }
  }
  // The layer's state goes; the canvas stays where it is (a zoom takes it).
  function leaveOver() {
    over.on = false; over.wipe = null; over.inset = 0
    if (over.frame) { cancelAnimationFrame(over.frame); over.frame = 0 }
    canvas.style.clipPath = ""
    over.layer?.remove()
  }
  function lowerOver() {
    if (!over.on) return
    const home = canvas.parentNode === over.layer
    leaveOver()
    if (home) { stage.prepend(canvas); Object.assign(canvas.style, { left: `${restRect.left}px`, top: `${restRect.top}px` }) }
    invalidate()
  }
  function wipeOver(sink, duration) {
    const bars = sink ? closingBars() : chromeBars()
    // over: how much of the scene stands over the chrome now (above the stage
    // the canvas is only room for what turns).
    over.wipe = { from: over.inset, bars, over: Math.max(0, chromeCover(bars) - Math.max(over.inset, -restRect.top)), start: performance.now(), duration, sink }
    if (!over.frame) over.frame = requestAnimationFrame(stepOver)
  }
  function stepOver(time) {
    over.frame = 0
    if (!over.on || destroyed) return
    placeOver()
    const w = over.wipe
    if (w) {
      const t = clamp((time - w.start) / w.duration), k = t * t * (3 - 2 * t), covered = chromeCover(w.bars)
      // Sinking, only what stood over the chrome at the start goes under it
      // slowly; the rest is hidden as the sheet carries it under the bar.
      over.inset = w.sink ? Math.max(0, covered - w.over * (1 - k)) : (w.from === null ? covered : w.from) * (1 - k)
      if (t >= 1) { over.wipe = null; if (w.sink) { lowerOver(); return } }
    }
    clipOver()
    if (over.wipe || drawer?.dataset.drawerState === "closing") over.frame = requestAnimationFrame(stepOver)
  }
  // The band still under the chrome at the canvas's top, and while the
  // drawer closes, everything below its retreating bottom edge.
  function clipOver() {
    const top = over.inset > 0.01 ? over.inset : 0
    // The sheet's painted edge: the drawer's box keeps its height while the
    // sheet goes back (project-drawer-motion.js).
    const closing = drawer?.dataset.drawerState === "closing"
    const edge = closing ? drawer.querySelector(":scope > .project-detail-drawer-edge") : null
    const end = edge ? edge.getBoundingClientRect().top : closing ? drawer.getBoundingClientRect().bottom : Infinity
    const bottom = closing ? Math.max(0, canvas.getBoundingClientRect().bottom - end) : 0
    canvas.style.clipPath = top || bottom ? `inset(${top.toFixed(2)}px 0px ${bottom.toFixed(2)}px 0px)` : ""
  }
  // Put the canvas exactly where it sits in the stage: the layer's containing
  // block may not start at the document's origin, so move it by the
  // measured difference (layout shifts as well).
  function placeOver() {
    if (!over.on) return
    const s = stage.getBoundingClientRect(), c = over.layer.getBoundingClientRect()
    const dx = s.left + restRect.left - c.left, dy = s.top + restRect.top - c.top
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return
    over.left += dx; over.top += dy
    over.layer.style.left = `${over.left}px`; over.layer.style.top = `${over.top}px`
  }
  // Input over the bled-out objects goes to the scene: the lifted hit
  // surface is clipped to their outlines; elsewhere the page is the page.
  function outlineLiftHit() {
    if (!lift.hit || !scene.outlines) return
    const rect = lift.rect
    const path = scene.outlines(camera.project).map((poly) => `M ${poly.map(([x, y]) => `${(x - rect.left).toFixed(1)} ${(y - rect.top).toFixed(1)}`).join(" L ")} Z`).join(" ")
    const outline = zoomed() ? `path("${path}")` : "inset(50%)"
    if (outline !== lift.outline) { lift.hit.style.clipPath = outline; lift.outline = outline }
  }

  /* ---------------- input ---------------- */
  const touches = new Map()
  let held = null // { id, kind: "turn" | "pan", x, y, el }
  let pinch = null
  const stagePoint = (event) => { const r = stage.getBoundingClientRect(); return { x: event.clientX - r.left, y: event.clientY - r.top } }
  const pointerInfo = (p) => ({ x: p.x, y: p.y, pxPerMm: zoom.s / camera.mm })
  const pickAt = (p) => scene.pick(camera.ray(p.x, p.y), camera.project, p)
  const pinchState = () => {
    const [a, b] = [...touches.values()]
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }
  }

  function onDown(event) {
    // Whatever focus a press gives the stage is pointer focus, not keyboard
    // focus (see onFocus), on an object or beside one: a press on empty
    // stage used to take keyboard focus, and the pole then stayed still
    // after the pointer left until something else took the focus.
    hit.dataset.pointerFocus = ""
    if (!camera || !ready) return
    const el = event.currentTarget
    if (event.pointerType === "touch") {
      clearTimeout(touchTimer)
      if (!touching) { touching = true; syncEngaged() }
      touches.set(event.pointerId, [event.clientX, event.clientY])
      if (touches.size === 2) {
        // Two fingers: a pinch (and its move pans); the turn lets go.
        if (held) { scene.release(); held = null; delete hit.dataset.held }
        pinch = pinchState()
        event.preventDefault()
        return
      }
    }
    if (held || (event.pointerType === "mouse" && event.button !== 0)) return
    const p = stagePoint(event)
    const found = reduced ? null : pickAt(p)
    if (!found && !zoomed()) return
    event.preventDefault()
    held = { id: event.pointerId, kind: found ? "turn" : "pan", x: event.clientX, y: event.clientY, el }
    try { el.setPointerCapture(event.pointerId) } catch {}
    // Focus taken by a press is not keyboard focus (see onFocus).
    hit.dataset.pointerFocus = ""
    try { hit.focus({ preventScroll: true, focusVisible: false }) } catch { hit.focus({ preventScroll: true }) }
    hit.dataset.held = "true"
    if (found) scene.grab(found, pointerInfo(p))
    last = 0
    invalidate()
  }
  function onMove(event) {
    if (!camera) return
    if (event.pointerType === "touch" && touches.has(event.pointerId)) {
      touches.set(event.pointerId, [event.clientX, event.clientY])
      if (pinch && touches.size === 2) {
        const now = pinchState()
        panBy(now.m[0] - pinch.m[0], now.m[1] - pinch.m[1])
        zoomAround(now.d / pinch.d, now.m[0], now.m[1], true)
        pinch = now
        event.preventDefault()
        return
      }
    }
    if (held && held.id === event.pointerId) {
      if (held.kind === "pan") { panBy(event.clientX - held.x, event.clientY - held.y); held.x = event.clientX; held.y = event.clientY }
      else { const p = stagePoint(event); scene.drag(camera.ray(p.x, p.y), pointerInfo(p)) }
      invalidate()
      return
    }
    if (!reduced && event.pointerType === "mouse") {
      const over = pickAt(stagePoint(event))
      for (const el of [hit, lift.hit]) if (el) { if (over) el.dataset.over = "object"; else delete el.dataset.over }
    }
  }
  function onUp(event) {
    // A finger lifted: the slow turn may start again a little later.
    if (event.pointerType === "touch" && touches.size <= 1) {
      clearTimeout(touchTimer)
      touchTimer = setTimeout(() => { touching = false; syncEngaged() }, 2500)
    }
    if (event.pointerType === "touch" && touches.delete(event.pointerId) && pinch) {
      if (touches.size < 2) { pinch = null; settleZoom() }
      return
    }
    if (!held || held.id !== event.pointerId) return
    if (held.kind === "turn") scene.release()
    held = null
    delete hit.dataset.held
    syncEngaged()
  }
  function onWheel(event) {
    if (!ready) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1
    const dx = event.deltaX * unit, dy = event.deltaY * unit
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      if (gesture) return
      const stepped = event.deltaMode !== 0 || Math.abs(dy) >= 40
      if (stepped) zoomAround(Math.exp(-Math.sign(dy) * 0.42), event.clientX, event.clientY, false)
      else zoomAround(Math.exp(-dy * 0.011), event.clientX, event.clientY, true)
      clearTimeout(settleTimer)
      settleTimer = setTimeout(settleZoom, 220)
      return
    }
    if (zoomed() && !held && panBy(-dx, -dy)) event.preventDefault()
  }
  function onKey(event) {
    delete hit.dataset.pointerFocus
    if (!focused) { focused = true; syncEngaged() }
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const key = event.key
    if (key === "+" || key === "=") { event.preventDefault(); zoomAround(1.35, undefined, undefined, false); return }
    if (key === "-" || key === "_") { event.preventDefault(); zoomAround(1 / 1.35, undefined, undefined, false); return }
    if (key === "0" || (key === "Escape" && zoomed())) { event.preventDefault(); event.stopPropagation(); setZoom(identity, false); scene.home?.(); invalidate(); return }
    if (reduced || (key !== "ArrowLeft" && key !== "ArrowRight")) return
    event.preventDefault()
    scene.nudge(key === "ArrowLeft" ? -1 : 1)
    last = 0
    invalidate()
  }
  function onDoubleClick(event) {
    if (zoomed()) { event.preventDefault(); setZoom(identity, false); return }
    if (scene.home?.()) { event.preventDefault(); last = 0; invalidate(); return }
    event.preventDefault()
    zoomAround(2, event.clientX, event.clientY, false)
  }
  function bindInput(el) {
    el.addEventListener("pointerdown", onDown)
    el.addEventListener("pointermove", onMove)
    el.addEventListener("pointerup", onUp)
    el.addEventListener("pointercancel", onUp)
    el.addEventListener("lostpointercapture", (event) => { if (held && held.id === event.pointerId) onUp(event) })
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("gesturestart", (event) => { event.preventDefault(); gesture = { scale: 1 } })
    el.addEventListener("gesturechange", (event) => { if (!gesture) return; event.preventDefault(); zoomAround(event.scale / gesture.scale, event.clientX, event.clientY, true); gesture.scale = event.scale })
    el.addEventListener("gestureend", (event) => { event.preventDefault(); gesture = null; settleZoom() })
    el.addEventListener("dblclick", onDoubleClick)
  }
  bindInput(hit)
  hit.addEventListener("keydown", onKey)
  hit.addEventListener("pointerenter", function enter(event) {
    if (event.pointerType === "touch") return
    // (A mouse that a tap has left behind is none, invert-cursor.js. A real one is known by its next step.)
    if (window.__RED_MOUSE__?.isLeftBehind?.(event)) { hit.addEventListener("pointermove", enter, { passive: true, once: true }); return }
    inside = true; syncEngaged()
  })
  hit.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") { inside = false; syncEngaged() } })
  // Keyboard focus engages the scene (it stops turning on its own); focus a
  // press gave it does not, or the pole would stay still after the pointer
  // left. A key pressed with that focus makes it keyboard focus (onKey).
  hit.addEventListener("focus", () => { if (!("pointerFocus" in hit.dataset)) { focused = true; syncEngaged() } })
  // The badges' entrance: they wait above the rule until the stage is first
  // well in view (and its artwork is ready), then drop a moment later. With
  // reduced motion they simply hang there from the start.
  const entrance = scene.entrance && !reduced ? scene.entrance : null
  let seen = false, dropTimer = 0
  entrance?.hold()
  function maybeDrop() {
    if (!entrance || !seen || dropTimer || entrance.state !== "held") return
    dropTimer = setTimeout(() => { entrance.drop(); last = 0; invalidate() }, options.dropDelay ?? 240)
  }
  const sightline = entrance && typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.intersectionRatio >= 0.35)) { seen = true; sightline.disconnect(); if (ready) maybeDrop() }
  }, { threshold: [0, 0.35, 0.6] }) : null
  if (entrance && !sightline) seen = true
  sightline?.observe(stage)
  // The mark describes the current focus only: a later Tab in is keyboard focus.
  hit.addEventListener("blur", () => { delete hit.dataset.pointerFocus; focused = false; syncEngaged() })
  if (reduced) scene.setAuto?.(false)
  // While the zoomed scene covers the window, Escape anywhere zooms back out
  // first: it must not close the drawer under it.
  const onWindowKey = (event) => {
    if (event.key !== "Escape" || !lift.on || !zoomed() || event.defaultPrevented) return
    event.preventDefault(); event.stopPropagation()
    setZoom(identity, false)
  }
  window.addEventListener("keydown", onWindowKey, { capture: true })

  /* ---------------- size, scroll, visibility ---------------- */
  const resize = new ResizeObserver(() => layout())
  resize.observe(stage)
  // What stands above it takes another height (another width of the window, a page of the
  // page map): the canvas over the page goes along, also while nothing is drawn.
  const shift = OVER ? new ResizeObserver(() => placeOver()) : null
  shift?.observe(document.body)
  // Far from the viewport the multisampled buffer is released; it comes back
  // half a screen before the stage does. A zoomed scene keeps drawing.
  const visibility = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
    const near = entries.some((entry) => entry.isIntersecting)
    if (near && suspended) { suspended = false; last = 0; layout() }
    else if (!near && !suspended && !lift.on) {
      lowerOver()
      suspended = true
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      renderer.release()
    }
  }, { rootMargin: "60% 0px" }) : null
  visibility?.observe(stage)
  // On screen at all: the slow turn runs only where it can be seen.
  const sight = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
    onscreen = entries.some((entry) => entry.isIntersecting)
    if (onscreen) { last = 0; invalidate() }
  }) : null
  sight?.observe(stage)
  const onScroll = () => { if (lift.on && liftShort()) invalidate() }
  window.addEventListener("scroll", onScroll, { passive: true })
  const onResize = () => layout()
  window.addEventListener("resize", onResize)
  // A drawer that starts to close takes a zoomed scene straight back to 1×.
  const drawer = host.closest(".project-detail-drawer")
  // The pole scene over the chrome sinks back under it before the drawer
  // closes (see syncOver).
  const drawerWatch = drawer ? new MutationObserver(() => { if (drawer.dataset.drawerState !== "settled" && (zoomed() || lift.on)) { zoomGoal = null; zoom = identity; syncZoomed(); dropLift() } syncOver() }) : null
  drawerWatch?.observe(drawer, { attributes: true, attributeFilter: ["data-drawer-state"] })
  layout()

  function destroy() {
    if (destroyed) return
    destroyed = true
    if (raf) cancelAnimationFrame(raf)
    clearTimeout(settleTimer)
    clearTimeout(touchTimer)
    clearTimeout(dropTimer)
    sightline?.disconnect()
    resize.disconnect()
    shift?.disconnect()
    visibility?.disconnect()
    sight?.disconnect()
    drawerWatch?.disconnect()
    window.removeEventListener("scroll", onScroll)
    window.removeEventListener("resize", onResize)
    window.removeEventListener("keydown", onWindowKey, { capture: true })
    if (over.frame) cancelAnimationFrame(over.frame)
    over.layer?.remove()
    lift.layer?.remove()
    renderer.destroy()
    stage.remove()
    delete host.printHang
  }

  // For the audits: state, picking, a held turn, fixed-step time, pixels.
  host.printHang = {
    get scene() { return scene },
    get renderer() { return renderer },
    get camera() { return camera },
    // Wherever it is: in the stage, over the chrome (.ph-over) or zoomed.
    get canvas() { return canvas },
    test: {
      state: () => ({ ready, suspended, reduced, awake: scene.awake, width, height, zoom: { ...zoom }, lifted: lift.on, over: over.on, overInset: over.inset, clip: clipFor(), rect: canvasRect(), coverY: lift.coverY, scene: scene.state(), stats: { ...renderer.stats }, view }),
      pick: (x, y) => !!pickAt({ x, y }),
      project: (p) => camera.project(p),
      press(x, y) { const found = pickAt({ x, y }); if (found) { scene.grab(found, pointerInfo({ x, y })); held = { id: "test", kind: "turn" }; syncEngaged() } return !!found },
      move(x, y) { if (held?.id === "test") scene.drag(camera.ray(x, y), pointerInfo({ x, y })) },
      release() { if (held?.id === "test") { held = null; scene.release(); syncEngaged() } },
      // The pointer over the stage (true) or elsewhere (false).
      hover(on) { inside = on; syncEngaged() },
      // The badges' entrance: drop now (whatever the stage's visibility).
      drop() { clearTimeout(dropTimer); entrance?.drop(); last = 0; invalidate() },
      entrance: () => entrance?.state ?? "none",
      advance(seconds, fps = 60) {
        const steps = Math.round(seconds * fps)
        for (let k = 0; k < steps; k++) { stepZoom(1 / fps); scene.step(1 / fps) }
        if (lift.on && !zoomed() && !zoomGoal) dropLift()
        reframe(); render()
        return scene.awake || !!zoomGoal
      },
      zoom(s, x, y) { if (s <= 1) setZoom(identity, true); else zoomAround(s / zoom.s, stage.getBoundingClientRect().left + x, stage.getBoundingClientRect().top + y, true); reframe(); render() },
      rest() { scene.rest(); render() },
      // The lifted canvas at 1× (the first frame of a zoom), held for a look.
      lift() { liftCanvas(); return lift.on },
      render() { reframe(); render() },
      snapshot() { reframe(); render(); return canvas.toDataURL("image/png") },
    },
  }
  return { destroy, get scene() { return scene } }
}

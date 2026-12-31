// A baked print scene in a case study (OFF SCREEN's silver poster in a bus
// shelter at night): the rendered still holds the place, then the live scene
// takes over from it once its first frame is drawn. Loaded on demand by
// print-mockup-entry.js when a [data-print-scene] host nears the viewport.
//
// Input:
// - a drag looks around the panel (left and right, a little up and down);
//   let go and it glides to a stop;
// - pinch (trackpad or touch), Ctrl/⌘ + scroll, or + − on the keys come
//   closer or step back; a plain scroll still scrolls the page;
// - a double click, or 0, returns to the view of the still.
//
// Frame rate: nothing is drawn while nothing moves. While it moves, every
// frame is timed. Frames that run long make the canvas render fewer pixels:
// at once, in proportion, when three frames in a row are far too slow (one
// is a hitch: a GC, a tab switch, another app on the GPU); a step at a time
// when frames are only a little slow. Below 40 % of its size the wet
// paving stops being mirrored (the costliest pass). What a device settles
// at is kept, so a slow device never pays twice. At rest the canvas holds
// at most BUDGET device pixels. Off screen nothing is drawn.
import { SceneRenderer } from "./print-scene-renderer.js"
import { printScenes } from "./print-scene-data.js"
import { besidePage } from "./side-room.js"

export { printScenes }
export { prepareScene } from "./print-scene-renderer.js"

const BUDGET = 4.6e6
const MIN_SCALE = 0.4
const SLOW_FRAME = 18.5 // ms: slower than this, on average, and the canvas renders fewer pixels
const DRAG = 0.0042 // rad per css px
const EXPOSURE = Math.pow(2, -1.55)

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
const resolveUrl = (src) => (/^(data:|blob:)/.test(src) ? src : new URL(src, document.body.dataset.base || new URL("../", location.href).href).href)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const rad = (d) => (d * Math.PI) / 180
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

function lookAt(eye, target) {
  const f = norm(sub(target, eye))
  const s = norm(cross(f, [0, 1, 0]))
  const u = cross(s, f)
  return new Float32Array([
    s[0], u[0], -f[0], 0,
    s[1], u[1], -f[1], 0,
    s[2], u[2], -f[2], 0,
    -(s[0] * eye[0] + s[1] * eye[1] + s[2] * eye[2]), -(u[0] * eye[0] + u[1] * eye[1] + u[2] * eye[2]), f[0] * eye[0] + f[1] * eye[1] + f[2] * eye[2], 1,
  ])
}

// share: how much of the canvas the picture itself takes, from its left (1: all of it). The rest
// shows what lies to the right of it.
function perspective(vfov, aspect, near, far, share = 1) {
  const f = 1 / Math.tan(vfov / 2), nf = 1 / (near - far)
  return new Float32Array([f / aspect * share, 0, 0, 0, 0, f, 0, 0, 1 - share, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0])
}

function multiply(a, b) {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
    o[c * 4 + r] = s
  }
  return o
}

// The two soft sources the still's silver was lit by, as rectangles in the shader.
function printLights(scene) {
  const rect = (l) => {
    const d = norm(l.d)
    const U = norm(cross(d, [0, 1, 0]))
    const V = norm(cross(U, d))
    return { C: [...l.p, l.power / (Math.PI * l.size[0] * l.size[1])], U, V, half: [l.size[0] / 2, l.size[1] / 2] }
  }
  const byName = Object.fromEntries((scene.printLights || []).map((l) => [l.name, l]))
  const soft = rect(byName.silversoft), band = rect(byName.silverband)
  // seen from far off the mirror direction the silver still reads: it never falls below a third of the soft source
  return { soft, band, floor: soft.C[3] * 0.32 }
}

export function mountPrintScene(host, config) {
  const reduced = prefersReducedMotion()
  const still = host.querySelector(".ps-still")
  const canvas = document.createElement("canvas")
  canvas.className = "ps-canvas"
  canvas.tabIndex = 0
  canvas.setAttribute("role", "img")
  canvas.setAttribute("aria-label", config.label)
  host.append(canvas)

  let renderer
  try {
    renderer = new SceneRenderer(canvas)
  } catch {
    canvas.remove()
    host.dataset.state = "still"
    return { destroy() {} }
  }

  let scene = null
  let destroyed = false
  let visible = true
  let raf = 0
  let scale = 1
  let share = 1
  let slowFrames = 0
  let longFrames = 0
  let lastT = 0
  const frameLog = []
  const view = { yaw: 0, pitch: 0, dist: 1 }
  const goal = { yaw: 0, pitch: 0, dist: 1 }
  const vel = { yaw: 0, pitch: 0 }
  const home = { yaw: 0, pitch: 0, dist: 1 }
  const limits = { yaw: [0, 0], pitch: [0, 0], dist: [1, 1] }
  let target = config.orbit.target
  let vfov = rad(35)

  const cam = () => {
    const cp = Math.cos(view.pitch)
    const eye = [target[0] + view.dist * cp * Math.sin(view.yaw), target[1] + view.dist * Math.sin(view.pitch), target[2] + view.dist * cp * Math.cos(view.yaw)]
    const [w, h] = renderer.size
    const proj = perspective(vfov, w * share / h, 0.05, 200, share)
    const viewProj = multiply(proj, lookAt(eye, target))
    return { eye, viewProj, mirrorViewProj: viewProj, mirrorEye: [eye[0], -eye[1], eye[2]], exposure: EXPOSURE }
  }

  const size = () => {
    const rect = host.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    // Where the page is seen past its right edge the picture goes on there.
    const wide = rect.width + besidePage()
    share = rect.width / wide || 1
    canvas.style.width = share < 1 ? `${wide}px` : ""
    let w = wide * dpr, h = rect.height * dpr
    const cap = Math.sqrt(Math.min(1, BUDGET / Math.max(1, w * h)))
    w = Math.max(2, Math.round(w * cap * scale))
    h = Math.max(2, Math.round(h * cap * scale))
    renderer.resize(w, h)
  }

  const draw = () => {
    if (!scene || destroyed) return
    renderer.render(cam())
    if (!canvas.dataset.ready) {
      canvas.dataset.ready = ""
      host.dataset.state = "live"
    }
  }

  const settled = () =>
    Math.abs(goal.yaw - view.yaw) < 1e-4 && Math.abs(goal.pitch - view.pitch) < 1e-4 && Math.abs(goal.dist - view.dist) < 1e-4 &&
    Math.abs(vel.yaw) < 1e-5 && Math.abs(vel.pitch) < 1e-5

  const keepIn = () => {
    goal.yaw = clamp(goal.yaw, limits.yaw[0], limits.yaw[1])
    goal.pitch = clamp(goal.pitch, limits.pitch[0], limits.pitch[1])
    goal.dist = clamp(goal.dist, limits.dist[0], limits.dist[1])
  }

  const tick = (t) => {
    raf = 0
    if (destroyed || !visible) return
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 1 / 60
    if (lastT) {
      const ms = t - lastT
      frameLog.push(ms)
      if (frameLog.length > 240) frameLog.shift()
      // a slow device renders fewer pixels; one long frame (a tab switch, a GC) is not enough to decide
      slowFrames = ms > SLOW_FRAME ? slowFrames + 1 : Math.max(0, slowFrames - 1)
      longFrames = ms > 40 ? longFrames + 1 : 0
      if (longFrames >= 3 && frameLog.length > 3 && scale > MIN_SCALE) {
        scale = Math.max(MIN_SCALE, scale * clamp(Math.sqrt(16.7 / ms), 0.5, 0.9))
        slowFrames = 0
        longFrames = 0
        size()
      } else if (slowFrames > 12) {
        if (scale > MIN_SCALE) { scale = Math.max(MIN_SCALE, scale * 0.85); size() }
        else renderer.reflections = false
        slowFrames = 0
      }
    }
    lastT = t
    // a flick glides to a stop
    goal.yaw += vel.yaw * dt * 60
    goal.pitch += vel.pitch * dt * 60
    const fr = Math.pow(0.9, dt * 60)
    vel.yaw *= fr
    vel.pitch *= fr
    keepIn()
    const k = 1 - Math.pow(reduced ? 0 : 0.78, dt * 60)
    view.yaw += (goal.yaw - view.yaw) * k
    view.pitch += (goal.pitch - view.pitch) * k
    view.dist += (goal.dist - view.dist) * k
    draw()
    if (!settled()) raf = requestAnimationFrame(tick)
    else lastT = 0
  }

  const wake = () => { if (!raf && visible && scene) raf = requestAnimationFrame(tick) }

  // ------------------------------------------------------------ input
  const pointers = new Map()
  let pinch = null
  let last = null
  const onDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    canvas.setPointerCapture?.(e.pointerId)
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: goal.dist }
    }
    last = { x: e.clientX, y: e.clientY, t: performance.now() }
    vel.yaw = vel.pitch = 0
    canvas.dataset.held = ""
  }
  const onMove = (e) => {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a[0] - b[0], a[1] - b[1])
      goal.dist = pinch.dist * (pinch.d / Math.max(1, d))
      keepIn()
      wake()
      return
    }
    if (!last) return
    const dx = e.clientX - last.x, dy = e.clientY - last.y
    const now = performance.now()
    goal.yaw -= dx * DRAG
    goal.pitch += dy * DRAG * (e.pointerType === "touch" ? 0 : 0.6)
    const span = Math.max(8, now - last.t)
    vel.yaw = reduced ? 0 : (-dx * DRAG) * (16 / span) * 0.5
    vel.pitch = reduced || e.pointerType === "touch" ? 0 : (dy * DRAG * 0.6) * (16 / span) * 0.5
    last = { x: e.clientX, y: e.clientY, t: now }
    keepIn()
    wake()
  }
  const onUp = (e) => {
    pointers.delete(e.pointerId)
    if (pointers.size < 2) pinch = null
    if (!pointers.size) {
      // held still before letting go: no glide
      if (!last || performance.now() - last.t > 80) { vel.yaw = vel.pitch = 0 }
      last = null
      delete canvas.dataset.held
      wake()
    }
  }
  const home0 = () => { goal.yaw = home.yaw; goal.pitch = home.pitch; goal.dist = home.dist; vel.yaw = vel.pitch = 0; wake() }
  const onWheel = (e) => {
    if (!(e.ctrlKey || e.metaKey)) return
    e.preventDefault()
    // A pinch on a trackpad comes in small steps, a mouse wheel in notches of 100 and more (as in print-mockup.js).
    const stepped = e.deltaMode !== 0 || Math.abs(e.deltaY) >= 40
    goal.dist *= Math.exp(stepped ? Math.sign(e.deltaY) * 0.42 : e.deltaY * 0.01)
    keepIn()
    wake()
  }
  let gesture = null
  const onGestureStart = (e) => { e.preventDefault(); gesture = { dist: goal.dist } }
  const onGestureChange = (e) => { if (!gesture) return; e.preventDefault(); goal.dist = gesture.dist / Math.max(0.2, e.scale); keepIn(); wake() }
  const onGestureEnd = () => { gesture = null }
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const step = rad(4)
    if (e.key === "ArrowLeft") goal.yaw += step
    else if (e.key === "ArrowRight") goal.yaw -= step
    else if (e.key === "ArrowUp") goal.pitch += step / 2
    else if (e.key === "ArrowDown") goal.pitch -= step / 2
    else if (e.key === "+" || e.key === "=") goal.dist *= 0.85
    else if (e.key === "-" || e.key === "_") goal.dist /= 0.85
    else if (e.key === "0") return home0()
    else return
    e.preventDefault()
    keepIn()
    wake()
  }
  canvas.addEventListener("pointerdown", onDown)
  canvas.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerup", onUp)
  canvas.addEventListener("pointercancel", onUp)
  canvas.addEventListener("wheel", onWheel, { passive: false })
  canvas.addEventListener("gesturestart", onGestureStart)
  canvas.addEventListener("gesturechange", onGestureChange)
  canvas.addEventListener("gestureend", onGestureEnd)
  canvas.addEventListener("dblclick", home0)
  canvas.addEventListener("keydown", onKey)

  // ------------------------------------------------------------ visibility and size
  const io = typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => {
      visible = entries.some((en) => en.isIntersecting)
      if (visible) { lastT = 0; draw(); wake() }
    }, { rootMargin: "120px" })
    : null
  io?.observe(host)
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { if (!scene) return; size(); draw() }) : null
  ro?.observe(host)
  const onLost = (e) => { e.preventDefault(); host.dataset.state = "still"; canvas.remove() }
  canvas.addEventListener("webglcontextlost", onLost)

  // ------------------------------------------------------------ load
  const base = config.base
  fetch(resolveUrl(base + "scene.json"))
    .then((r) => { if (!r.ok) throw new Error(`scene ${r.status}`); return r.json() })
    .then(async (data) => {
      data.base = base
      await renderer.load(data, resolveUrl)
      if (destroyed) return
      renderer.setPrintLights(printLights(data))
      renderer.paving = config.paving | 0
      const c = data.camera
      vfov = 2 * Math.atan((c.sensor / 2) / c.lens / 1.5)
      target = config.orbit.target
      const off = sub(c.p, target)
      home.dist = Math.hypot(off[0], off[1], off[2])
      home.yaw = Math.atan2(off[0], off[2])
      home.pitch = Math.asin(off[1] / home.dist)
      Object.assign(view, home)
      Object.assign(goal, home)
      const o = config.orbit
      limits.yaw = [home.yaw + rad(o.yaw[0]), home.yaw + rad(o.yaw[1])]
      limits.pitch = [home.pitch + rad(o.pitch[0]), home.pitch + rad(o.pitch[1])]
      limits.dist = [o.distance[0], o.distance[1]]
      scene = data
      size()
      draw()
    })
    .catch(() => {
      if (destroyed) return
      canvas.remove()
      host.dataset.state = "still"
    })

  const api = {
    destroy() {
      destroyed = true
      if (raf) cancelAnimationFrame(raf)
      io?.disconnect()
      ro?.disconnect()
      canvas.removeEventListener("webglcontextlost", onLost)
      renderer.destroy()
      canvas.remove()
      delete host.printScene
    },
  }
  // Test hooks for the audits: read the view, set it, and time frames.
  host.printScene = {
    test: {
      ready: () => Boolean(scene) && canvas.isConnected && "ready" in canvas.dataset,
      state: () => ({ yaw: view.yaw - home.yaw, pitch: view.pitch - home.pitch, dist: view.dist, scale, reflections: renderer.reflections, size: [...renderer.size], frames: frameLog.length }),
      look: (dyawDeg, dpitchDeg, dist) => {
        goal.yaw = home.yaw + rad(dyawDeg); goal.pitch = home.pitch + rad(dpitchDeg)
        if (dist) goal.dist = dist
        keepIn(); wake()
      },
      frames: () => [...frameLog],
      renderer: () => renderer,
      paving: (n) => { renderer.paving = n | 0; draw() },
      clearFrames: () => { frameLog.length = 0 },
      draw,
    },
  }
  return api
}

(() => {
  const params = new URLSearchParams(window.location.search)
  if (params.get("perf") === "0") return

  const ROOT_CLASS = "red-perf-pass-1"
  const PROJECT_MEDIA_SETTLE_MS = 120
  const LAYOUT_LOGO_BUCKET_PX = 0.25
  const LAYOUT_HEADER_BUCKET_PX = 1
  const HEADER_HEIGHT_VISUAL_STEP_PX = 0.5
  const LOGO_VISUAL_STEP_PX = 0.25
  const RULE_NATIVE_MARGIN_PX = 460
  const FOOTER_WAKE_MARGIN_PX = 1200
  const GEOMETRY_RESIZE_SETTLE_MS = 140

  document.documentElement.classList.add(ROOT_CLASS)
  document.documentElement.dataset.performancePass = "2"

  const perfState = {
    footerActive: false,
    geometryGeneration: 0,
    nativeRuleRectReads: 0,
    syntheticRuleRectReads: 0,
    nativeFooterRectReads: 0,
    syntheticFooterRectReads: 0,
    suppressedFooterFrames: 0,
  }

  window.__RED_PERF__ = Object.freeze({
    version: 2,
    projectMediaSettleMs: PROJECT_MEDIA_SETTLE_MS,
    layoutLogoBucketPx: LAYOUT_LOGO_BUCKET_PX,
    layoutHeaderBucketPx: LAYOUT_HEADER_BUCKET_PX,
    headerHeightVisualStepPx: HEADER_HEIGHT_VISUAL_STEP_PX,
    logoVisualStepPx: LOGO_VISUAL_STEP_PX,
    ruleNativeMarginPx: RULE_NATIVE_MARGIN_PX,
    footerWakeMarginPx: FOOTER_WAKE_MARGIN_PX,
  })
  window.__RED_PERF_STATE__ = perfState

  const nativeSetProperty = CSSStyleDeclaration.prototype.setProperty
  const nativeGetBoundingClientRect = Element.prototype.getBoundingClientRect
  const nativeAddEventListener = EventTarget.prototype.addEventListener
  const nativeRemoveEventListener = EventTarget.prototype.removeEventListener
  const renderNow = () => window.performance?.now?.() ?? Date.now()
  // A few embedded preview shells expose the DOM but omit RAF. Keep the
  // renderer alive there with a timer clock; real browsers always take the
  // native path.
  const nativeRequestAnimationFrame = (
    window.requestAnimationFrame ||
    ((callback) => window.setTimeout(() => callback(renderNow()), 16))
  ).bind(window)
  const nativeCancelAnimationFrame = (
    window.cancelAnimationFrame || window.clearTimeout
  )?.bind(window)
  const rootStyle = document.documentElement.style
  const pendingHeaderProperties = new Map()
  const headerStyleCache = new Map()
  const pagePropertyCache = new Map()
  const geometryCache = new WeakMap()
  const footerPointerWrappers = new WeakMap()
  let header = null
  let currentLayoutHeaderHeight = 200
  let geometryGeneration = 0
  let geometryResizeTimer = 0
  let geometrySweepFrame = 0
  let appMutationObserver = null
  let footerWakeObserver = null
  let footerWakeTarget = null

  // One shared render clock for every custom effect.  The site has several
  // independent pixel and layout systems; letting each one own a native RAF
  // makes them wake and paint out of phase.  This queue preserves the normal
  // RAF contract while guaranteeing one browser callback per frame.
  let renderFrame = 0
  let renderId = 0
  let renderQueue = new Map()
  // Keep task records alive for the duration of a flush. A callback can
  // cancel a sibling after the queue snapshot has been taken; the sibling
  // must still be skipped later in this same frame.
  const renderTasks = new Map()
  const renderStats = {
    frames: 0,
    callbacks: 0,
    lastCostMs: 0,
    averageCostMs: 0,
    quality: 1,
  }
  // Scripts read it from the kernel (quality, below). It is never written to
  // the document: on the root element one changed property restyles the whole
  // page, an open article included, and this one changes nearly every frame.
  function publishRenderQuality(next) {
    const quality = Math.max(0.55, Math.min(1, next))
    if (Math.abs(quality - renderStats.quality) < 0.02) return
    renderStats.quality = quality
  }

  function flushRenderFrame(now) {
    renderFrame = 0
    if (document.hidden) return
    const queue = renderQueue
    renderQueue = new Map()
    const started = renderNow()
    frameStartedAt = started
    for (const [id, task] of queue) {
      if (!task?.active || typeof task.callback !== "function") {
        renderTasks.delete(id)
        continue
      }
      renderStats.callbacks += 1
      try { task.callback(now) } catch (error) { window.setTimeout(() => { throw error }, 0) }
      renderTasks.delete(id)
    }
    const cost = renderNow() - started
    renderStats.frames += 1
    renderStats.lastCostMs = Math.round(cost * 100) / 100
    renderStats.averageCostMs = renderStats.averageCostMs
      ? renderStats.averageCostMs * 0.9 + cost * 0.1
      : cost
    if (cost > 12) publishRenderQuality(renderStats.quality - 0.08)
    else if (cost < 7) publishRenderQuality(renderStats.quality + 0.025)
    if (renderQueue.size && !renderFrame) renderFrame = nativeRequestAnimationFrame(flushRenderFrame)
    askAfterFrame()
  }

  function requestRenderFrame(callback) {
    const callbackName = typeof callback === "function" ? callback.name : ""
    if (!perfState.footerActive && FOOTER_FRAME_CALLBACKS.has(callbackName)) {
      perfState.suppressedFooterFrames += 1
      return 0
    }
    if (typeof callback !== "function") return 0
    const id = ++renderId
    const task = { active: true, callback }
    renderTasks.set(id, task)
    renderQueue.set(id, task)
    if (!renderFrame && !document.hidden) renderFrame = nativeRequestAnimationFrame(flushRenderFrame)
    return id
  }

  function cancelRenderFrame(id) {
    const task = renderTasks.get(id)
    if (!task) return false
    task.active = false
    renderQueue.delete(id)
    // A cancelled queued task will never reach flushRenderFrame's cleanup.
    // Release its closure now; the snapshot still sees task.active === false.
    renderTasks.delete(id)
    return true
  }

  // Idle time, for a browser that does not know it: Safari has no
  // requestIdleCallback. Whoever asks for it (dots of cards out of sight,
  // palettes, the draft of an article) had a bare timer there, and what was
  // meant for a quiet moment ran in the middle of the motion it kept clear of,
  // up to 20 ms in every second or third frame of a new category. The kernel
  // knows when there is room. While something moves it is after a frame has been
  // drawn, if enough of its time is left; while nothing does, at any time, with
  // a pause after each piece. A `timeout` holds as it does elsewhere.
  const IDLE_FRAME_MS = 1000 / 60
  const IDLE_ROOM_MS = 12 // one card's dots or palette take about as long
  const IDLE_REST_MS = 50 // the longest stretch the standard promises
  const IDLE_STILL_MS = 60 // so long after the last frame nothing is moving
  const IDLE_PAUSE_MS = 12
  const idleTasks = new Map()
  let idleId = 0
  let idleTimer = 0
  let frameStartedAt = -Infinity
  let afterFrameAsked = false
  let afterFrame = null

  function askAfterFrame() {
    if (!idleTasks.size || afterFrameAsked) return
    afterFrameAsked = true
    // A message comes when the frame has been laid out and painted.
    if (!afterFrame) {
      afterFrame = new MessageChannel()
      afterFrame.port1.onmessage = () => {
        afterFrameAsked = false
        workIdle(true)
      }
    }
    afterFrame.port2.postMessage(0)
  }

  function lookForIdle(delay = IDLE_PAUSE_MS) {
    if (idleTimer || !idleTasks.size) return
    idleTimer = window.setTimeout(() => {
      idleTimer = 0
      workIdle(false)
    }, delay)
  }

  function workIdle(frameDrawn) {
    const [first] = idleTasks
    if (!first) return
    const now = renderNow()
    const still = !renderFrame && now - frameStartedAt > IDLE_STILL_MS
    const room = still ? IDLE_REST_MS : frameDrawn ? IDLE_FRAME_MS - (now - frameStartedAt) : 0
    const enough = room >= IDLE_ROOM_MS
    // Not the first in the row only: one that has waited too long goes before it.
    const next = enough ? first : [...idleTasks].find(([, task]) => now >= task.due)
    if (next) {
      const [id, { callback }] = next
      idleTasks.delete(id)
      const until = now + Math.max(0, room)
      const deadline = { didTimeout: !enough, timeRemaining: () => Math.max(0, until - renderNow()) }
      try { callback(deadline) } catch (error) { window.setTimeout(() => { throw error }, 0) }
    }
    lookForIdle()
  }

  if (!("requestIdleCallback" in window)) {
    window.requestIdleCallback = (callback, { timeout = 0 } = {}) => {
      const id = ++idleId
      idleTasks.set(id, { callback, due: timeout > 0 ? renderNow() + timeout : Infinity })
      lookForIdle()
      return id
    }
    window.cancelIdleCallback = (id) => { idleTasks.delete(id) }
  }

  // A hidden tab keeps what it was asked for and goes on with it when it is
  // seen again, as a browser does by itself. Thrown away, every loop that knows
  // by its own handle that a frame is on its way stood still for good.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      if (renderQueue.size && !renderFrame) renderFrame = nativeRequestAnimationFrame(flushRenderFrame)
      return
    }
    if (renderFrame) nativeCancelAnimationFrame?.(renderFrame)
    renderFrame = 0
  }, { passive: true })

  window.__RED_RENDER_KERNEL__ = Object.freeze({
    version: 1,
    request: requestRenderFrame,
    cancel: cancelRenderFrame,
    stats: renderStats,
    get quality() { return renderStats.quality },
  })

  const HEADER_ONLY_PROPERTIES = new Set([
    "--detail-opacity",
    "--glass-alpha",
    "--glass-blur",
    "--header-glass-shadow-alpha",
    "--header-rule-alpha",
    "--header-flow-gap",
    "--header-full-height",
    "--header-compact-height",
    "--header-interior-logo-size",
    "--header-interior-height",
  ])
  const FOOTER_FRAME_CALLBACKS = new Set([
    "animateFooterGallery",
    "animateFooterGalleryLoop",
  ])
  const RUNTIME_CANVAS_CLASSES = new Set([
    "dither-preview-canvas",
    "dither-reveal-canvas",
    "active-color-snow-canvas",
    "dither-resize-snow-canvas",
    "card-book",
  ])

  function resolveHeader() {
    if (header?.isConnected) return header
    header = document.querySelector(".site-header")
    if (header) {
      for (const [name, value] of headerStyleCache) {
        writeNative(header.style, name, value)
      }
      flushPendingHeaderProperties()
    }
    return header
  }

  function writeNative(style, name, value, priority = "") {
    nativeSetProperty.call(style, name, String(value), priority || "")
  }

  function quantizedPx(value, step) {
    const numeric = Number.parseFloat(value)
    if (!Number.isFinite(numeric) || !String(value).trim().endsWith("px")) return String(value)
    const quantized = Math.round(numeric / step) * step
    const rounded = Math.round(quantized * 100) / 100
    return `${rounded}px`
  }

  function setHeaderProperty(name, value, priority = "") {
    const next = String(value)
    const target = resolveHeader()
    if (!target) {
      pendingHeaderProperties.set(name, [next, priority])
      return
    }
    if (headerStyleCache.get(name) === next && target.style.getPropertyValue(name) === next) return
    headerStyleCache.set(name, next)
    writeNative(target.style, name, next, priority)
  }

  function flushPendingHeaderProperties() {
    if (!header?.isConnected || !pendingHeaderProperties.size) return
    for (const [name, [value, priority]] of pendingHeaderProperties) {
      headerStyleCache.set(name, value)
      writeNative(header.style, name, value, priority)
    }
    pendingHeaderProperties.clear()
  }

  // What the fold changes for the page is written on the body. A property that
  // changes on the root is handed on to every element there is, past those that
  // say something else: Chromium keeps one set of the root's properties for the
  // whole document. Below the root it stops where it is set anew
  // (performance.css), at the closed cards, the article and About's cards.
  function setPageProperty(name, value, priority = "") {
    const next = String(value)
    if (pagePropertyCache.get(name) === next) return
    pagePropertyCache.set(name, next)
    if (name === "--perf-layout-header-height") {
      const numeric = Number.parseFloat(next)
      if (Number.isFinite(numeric)) currentLayoutHeaderHeight = numeric
    }
    writeNative(document.body?.style || rootStyle, name, next, priority)
  }

  function setLayoutLogo(value, priority) {
    if (pagePropertyCache.get("--perf-layout-logo-size") === value) return
    setPageProperty("--perf-layout-logo-size", value, priority)
    // Every row has moved: nothing that was measured before still holds.
    window.dispatchEvent(new Event("red:layout-geometry-invalidated"))
  }

  CSSStyleDeclaration.prototype.setProperty = function performanceScopedSetProperty(name, value, priority) {
    if (this !== rootStyle || typeof name !== "string") {
      return nativeSetProperty.call(this, name, value, priority)
    }

    if (name === "--logo-size") {
      const visualValue = quantizedPx(value, LOGO_VISUAL_STEP_PX)
      setHeaderProperty("--logo-size", visualValue, priority)
      // The catalogue stands beside the logo and widens as the logo shrinks, so
      // every row's place on the page depends on this. It belongs to the edge
      // (scroll-fold.js): in the scroll's own frame, before anything is measured
      // in it. Until 22 December 2026 it was eased on a clock of its own, and
      // the page went on sliding after the scroll had stopped.
      setLayoutLogo(quantizedPx(value, LAYOUT_LOGO_BUCKET_PX), priority)
      return
    }

    if (name === "--header-height") {
      const visualValue = quantizedPx(value, HEADER_HEIGHT_VISUAL_STEP_PX)
      setHeaderProperty("--header-height", visualValue, priority)
      setPageProperty("--perf-layout-header-height", visualValue, priority)
      return
    }

    if (HEADER_ONLY_PROPERTIES.has(name)) {
      setHeaderProperty(name, value, priority)
      return
    }

    // Where an open project's bar pins: it goes with the header's edge.
    if (name === "--project-preview-sticky-top") {
      setPageProperty(name, value, priority)
      return
    }

    return nativeSetProperty.call(this, name, value, priority)
  }

  window.requestAnimationFrame = requestRenderFrame
  window.cancelAnimationFrame = cancelRenderFrame

  // A sticky preview row and the drawer lead card move with the scroll, so a
  // document-space record cannot be projected for them: once one scroll step
  // carried the projection past the margin, the stale record was served for
  // good (2026-12-19: the lead reported top 3811 / height 92 while painted at
  // 78 / 432, which grew the lead's push and once opened a drawer with a 92px
  // lead). They are always measured.
  function isScrollMovingProjectGeometry(element) {
    const list = element.classList
    if (list.contains("is-project-preview") || list.contains("has-project-preview")) return true
    if (element.parentElement?.classList?.contains("has-project-preview")) return true
    // The row's class lands a step after its card's; cover that step while a
    // preview is open.
    return list.contains("project-row") &&
      Boolean(element.parentElement?.hasAttribute?.("data-project-preview")) &&
      Boolean(element.querySelector(":scope > .is-project-preview"))
  }

  function isProjectRuleTarget(element) {
    if (!element?.classList) return false
    if (isScrollMovingProjectGeometry(element)) return false
    if (element.classList.contains("project-row")) return true
    return Boolean(
      element.classList.contains("project-card") &&
      element.previousElementSibling?.classList?.contains("project-card")
    )
  }

  function isFooterGeometryTarget(element) {
    return Boolean(element?.classList?.contains("about-section"))
  }

  function syntheticRect(record) {
    const scrollX = window.scrollX || window.pageXOffset || 0
    const scrollY = window.scrollY || window.pageYOffset || 0
    const headerDelta = currentLayoutHeaderHeight - record.headerHeight
    const left = record.documentLeft - scrollX
    const top = record.documentTop + headerDelta - scrollY
    if (typeof DOMRect === "function") {
      return new DOMRect(left, top, record.width, record.height)
    }
    return {
      x: left,
      y: top,
      top,
      left,
      width: record.width,
      height: record.height,
      right: left + record.width,
      bottom: top + record.height,
      toJSON() { return this },
    }
  }

  function cacheNativeRect(element, rect) {
    geometryCache.set(element, {
      generation: geometryGeneration,
      documentLeft: rect.left + (window.scrollX || window.pageXOffset || 0),
      documentTop: rect.top + (window.scrollY || window.pageYOffset || 0),
      width: rect.width,
      height: rect.height,
      headerHeight: currentLayoutHeaderHeight,
    })
    return rect
  }

  function isSyntheticRectNearViewport(rect, margin = RULE_NATIVE_MARGIN_PX) {
    const viewportHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0)
    return rect.bottom >= -margin && rect.top <= viewportHeight + margin
  }

  Element.prototype.getBoundingClientRect = function performanceScopedBoundingRect() {
    const isRuleTarget = isProjectRuleTarget(this)
    const isFooterTarget = isFooterGeometryTarget(this)
    if (!isRuleTarget && !isFooterTarget) {
      return nativeGetBoundingClientRect.call(this)
    }

    const cached = geometryCache.get(this)
    if (cached && cached.generation === geometryGeneration) {
      const projected = syntheticRect(cached)
      if (isRuleTarget && !isSyntheticRectNearViewport(projected)) {
        perfState.syntheticRuleRectReads += 1
        return projected
      }
      if (isFooterTarget && !perfState.footerActive) {
        perfState.syntheticFooterRectReads += 1
        return projected
      }
    }

    const rect = nativeGetBoundingClientRect.call(this)
    if (isRuleTarget) perfState.nativeRuleRectReads += 1
    if (isFooterTarget) perfState.nativeFooterRectReads += 1
    return cacheNativeRect(this, rect)
  }

  function setFooterActive(active) {
    const next = Boolean(active)
    if (perfState.footerActive === next) return
    perfState.footerActive = next
    document.documentElement.dataset.footerPerfActive = next ? "true" : "false"

    if (next) {
      nativeRequestAnimationFrame(() => {
        window.dispatchEvent(new Event("scroll"))
      })
    }
  }

  function footerPointerWrapper(listener) {
    if (footerPointerWrappers.has(listener)) return footerPointerWrappers.get(listener)
    const wrapped = function performanceFooterPointerMove(event) {
      if (!perfState.footerActive) return
      return listener.call(this, event)
    }
    footerPointerWrappers.set(listener, wrapped)
    return wrapped
  }

  EventTarget.prototype.addEventListener = function performanceScopedAddEventListener(type, listener, options) {
    if (
      this === window &&
      type === "pointermove" &&
      typeof listener === "function" &&
      listener.name === "updateFooterGalleryPointer"
    ) {
      return nativeAddEventListener.call(this, type, footerPointerWrapper(listener), options)
    }
    return nativeAddEventListener.call(this, type, listener, options)
  }

  EventTarget.prototype.removeEventListener = function performanceScopedRemoveEventListener(type, listener, options) {
    if (
      this === window &&
      type === "pointermove" &&
      typeof listener === "function" &&
      footerPointerWrappers.has(listener)
    ) {
      return nativeRemoveEventListener.call(this, type, footerPointerWrappers.get(listener), options)
    }
    return nativeRemoveEventListener.call(this, type, listener, options)
  }

  function invalidateGeometry() {
    geometryGeneration += 1
    perfState.geometryGeneration = geometryGeneration
  }

  function scheduleGeometryResizeInvalidation() {
    clearTimeout(geometryResizeTimer)
    geometryResizeTimer = window.setTimeout(() => {
      geometryResizeTimer = 0
      invalidateGeometry()
      setupFooterWakeObserver(true)
    }, GEOMETRY_RESIZE_SETTLE_MS)
  }

  // A drawing that is redrawn (print-fold.js: the plan under OFF SCREEN's paper, in
  // every frame of its scroll) holds no row, no card and nothing that is observed.
  const isDrawing = (mutation) => mutation.target instanceof SVGElement

  function mutationTouchesProjectStructure(mutation) {
    if (mutation.type !== "childList" || isDrawing(mutation)) return false
    const nodes = [...mutation.addedNodes, ...mutation.removedNodes]
    return nodes.some((node) => {
      if (!(node instanceof Element)) return false
      return Boolean(
        node.matches?.(".project-row, .project-card, .catalog, .about-section") ||
        node.querySelector?.(".project-row, .project-card, .catalog, .about-section")
      )
    })
  }

  function mutationNeedsObserverSweep(mutation) {
    if (mutation.type !== "childList" || isDrawing(mutation)) return false
    const isRuntimeCanvas = (node) => {
      if (!(node instanceof Element)) return false
      for (const name of RUNTIME_CANVAS_CLASSES) {
        if (node.classList.contains(name)) return true
      }
      return false
    }
    if ([...mutation.removedNodes].some((node) => node instanceof Element && !isRuntimeCanvas(node))) return true
    return [...mutation.addedNodes].some((node) =>
      node instanceof Element &&
      (node.matches?.(".about-section") || node.querySelector?.(".about-section")),
    )
  }

  function setupFooterWakeObserver(force = false) {
    const nextTarget = document.querySelector(".about-section")
    if (!force && nextTarget === footerWakeTarget) return

    footerWakeObserver?.disconnect()
    footerWakeObserver = null
    footerWakeTarget = nextTarget || null

    if (!footerWakeTarget) {
      setFooterActive(false)
      return
    }

    if (!("IntersectionObserver" in window)) {
      setFooterActive(true)
      return
    }

    const viewportHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0)
    const wakeMargin = Math.max(FOOTER_WAKE_MARGIN_PX, Math.round(viewportHeight * 1.2))
    footerWakeObserver = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]
      if (entry) setFooterActive(entry.isIntersecting)
    }, {
      root: null,
      rootMargin: `${wakeMargin}px 0px`,
      threshold: 0,
    })
    footerWakeObserver.observe(footerWakeTarget)
  }

  function scheduleObserverSweep() {
    if (geometrySweepFrame) return
    geometrySweepFrame = nativeRequestAnimationFrame(() => {
      geometrySweepFrame = 0
      sweepDetachedResizeTargets()
      setupFooterWakeObserver()
    })
  }

  try {
    const rootComputed = getComputedStyle(document.documentElement)
    setPageProperty(
      "--perf-layout-logo-size",
      quantizedPx(rootComputed.getPropertyValue("--logo-size") || "150px", LAYOUT_LOGO_BUCKET_PX),
    )
    setPageProperty(
      "--perf-layout-header-height",
      quantizedPx(rootComputed.getPropertyValue("--header-height") || "200px", LAYOUT_HEADER_BUCKET_PX),
    )
  } catch {}

  const settledObservers = new Set()
  const NativeResizeObserver = window.ResizeObserver
  if (typeof NativeResizeObserver === "function") {
    class SettledResizeObserver {
      constructor(callback) {
        if (typeof callback !== "function") throw new TypeError("ResizeObserver callback must be a function")
        this.callback = callback
        this.pending = new Map()
        this.seen = new WeakMap()
        this.targets = new Set()
        this.timer = 0
        this.native = new NativeResizeObserver((entries) => this.handle(entries))
        settledObservers.add(this)
      }

      handle(entries) {
        const immediate = []
        let hasDeferred = false

        for (const entry of entries) {
          const target = entry.target
          const isProjectMedia = target?.classList?.contains("project-media")
          if (!isProjectMedia) {
            immediate.push(entry)
            continue
          }

          const width = Math.round((entry.contentRect?.width || 0) * 2) / 2
          const height = Math.round((entry.contentRect?.height || 0) * 2) / 2
          const previous = this.seen.get(target)
          this.seen.set(target, { width, height })

          if (!previous) {
            immediate.push(entry)
            continue
          }

          if (previous.width === width && previous.height === height) continue
          this.pending.set(target, entry)
          hasDeferred = true
        }

        if (immediate.length) this.callback(immediate, this)
        if (!hasDeferred) return

        clearTimeout(this.timer)
        this.timer = window.setTimeout(() => this.flush(), PROJECT_MEDIA_SETTLE_MS)
      }

      flush() {
        clearTimeout(this.timer)
        this.timer = 0
        if (!this.pending.size) return
        const entries = [...this.pending.values()]
        this.pending.clear()
        this.callback(entries, this)
      }

      observe(target, options) {
        settledObservers.add(this)
        this.targets.add(target)
        this.native.observe(target, options)
      }

      unobserve(target) {
        this.pending.delete(target)
        this.targets.delete(target)
        this.native.unobserve(target)
      }

      disconnect() {
        clearTimeout(this.timer)
        this.timer = 0
        this.pending.clear()
        this.targets.clear()
        this.native.disconnect()
        settledObservers.delete(this)
      }

      sweepDetached() {
        for (const target of [...this.targets]) {
          if (target?.isConnected) continue
          this.pending.delete(target)
          this.targets.delete(target)
          this.native.unobserve(target)
        }
        if (!this.targets.size) {
          this.native.disconnect()
          settledObservers.delete(this)
        }
      }

      takeRecords() {
        return typeof this.native.takeRecords === "function" ? this.native.takeRecords() : []
      }
    }

    try {
      Object.defineProperty(window, "ResizeObserver", {
        configurable: true,
        writable: true,
        value: SettledResizeObserver,
      })
    } catch {
      window.ResizeObserver = SettledResizeObserver
    }
  }

  function sweepDetachedResizeTargets() {
    for (const observer of [...settledObservers]) observer.sweepDetached?.()
  }

  function setupAppMutationObserver() {
    const app = document.querySelector("#app")
    if (!app || !("MutationObserver" in window)) return

    appMutationObserver?.disconnect()
    appMutationObserver = new MutationObserver((mutations) => {
      if (mutations.some(mutationTouchesProjectStructure)) invalidateGeometry()
      if (mutations.some(mutationNeedsObserverSweep)) scheduleObserverSweep()
    })
    appMutationObserver.observe(app, { childList: true, subtree: true })
    scheduleObserverSweep()
  }

  window.addEventListener("resize", scheduleGeometryResizeInvalidation, { passive: true })
  window.addEventListener("red:layout-geometry-invalidated", invalidateGeometry, { passive: true })

  if (document.body) {
    const headerMountObserver = new MutationObserver(() => {
      if (!resolveHeader()) return
      headerMountObserver.disconnect()
    })
    headerMountObserver.observe(document.body, { childList: true, subtree: true })
    setupAppMutationObserver()
    setupFooterWakeObserver()
  } else {
    document.addEventListener("DOMContentLoaded", () => {
      setupAppMutationObserver()
      setupFooterWakeObserver()
    }, { once: true })
  }
})()

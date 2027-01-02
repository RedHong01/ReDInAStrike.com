import {
  PUBLISHED_MOTION_CONFIG,
  sanitizeMotionConfig,
} from "./motion-default.js?v=20260905-perf1"
import "./motion-hub.js?v=20260905-perf1"

let motion = sanitizeMotionConfig(window.__RED_MOTION_CONFIG__ || PUBLISHED_MOTION_CONFIG)
let bodyObserver = null
let appObserver = null
let catalogObserver = null
let bodyAttributeObserver = null
let hoveredNavCategory = null
let focusedNavCategory = null
let scanFrame = 0
let bodyStartSequence = 0
let currentNav = null
let navPushMeasureFrame = 0
let navPushFrame = 0
let navPushLastTime = 0
let navResizeObserver = null

// Under a finger a page goes by faster than it can be typed: headings stood over a caret without a letter, or over
// nothing (Red's films of 30 December 2026). There the words of a page that flies by are written before they come into
// sight, and a page that is read is typed as ever. With a mouse everything stays as it was.
const FINGER = window.matchMedia("(hover: none) and (pointer: coarse)")
const FAST = 1200 // px a second: nobody reads on the way from here on (a calm pull has 1000 to 1150 in its middle, Red's flicks 2200 to 3700)
const SPEED_OVER_MS = 50
const HURRY_MS = 150 // as in the opening (opening.js): who is in a hurry has it within this time
// A sheet on its way (project-drawer-motion.js). "landing" is one with less than a line to go: that is printed on.
const MOVING_SHEET = '[data-drawer-motion="true"]'
const typing = new Set() // what is being typed, the first begun first
const coming = new Set() // blocks not begun, up to a window beyond the edges
const steps = []
let comingObserver = null
let way = 0
let speed = 0
let speedAt = 0
let dragged = false // the page moves by a finger, not by itself (a tap on About)

const bodyStates = new WeakMap()
const navStates = new WeakMap()
const navPushStates = new Map()

const BODY_SELECTOR = [
  "#app main p",
  "#app main li",
  "#app main figcaption",
  "#app .resume-project-body",
  "#app .resume-sidebar-body",
  "#app .resume-education-program",
  "#app .resume-project-head p",
  "#app .resume-project-head time",
  "#app .body-copy-en",
  "#app .body-copy-zh",
].join(",")

const BODY_EXCLUDE_SELECTOR = [
  ".nav-detail",
  ".site-header",
  ".dither-lab",
  ".project-lightbox",
  ".project-meta",
  ".footer-gallery-meta",
  // Buttons and links with a rule under them: they ride in with the article.
  ".case-study-prototype-toolbar",
  "[data-typewriter-skip]",
].join(",")

const STATIC_META_TYPED_SELECTOR = [
  "#app .project-meta[data-typewriter-body]",
  "#app .footer-gallery-meta[data-typewriter-body]",
].join(",")
const RUNTIME_CANVAS_CLASSES = [
  "active-color-snow-canvas",
  "active-color-placeholder-canvas",
  "dither-preview-canvas",
  "dither-reveal-canvas",
  "dither-resize-snow-canvas",
  "card-book",
  "binary-pixel-handoff-canvas",
]

function prefersReducedMotion() {
  const captureMode = new URLSearchParams(window.location.search).has("figma-state")
  return captureMode || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
}

function ensureStyles() {
  if (document.querySelector("#typewriter-runtime-styles")) return
  const style = document.createElement("style")
  style.id = "typewriter-runtime-styles"
  style.textContent = `
    @keyframes typewriter-caret-blink {
      0%, 46% { opacity: 1; }
      47%, 100% { opacity: 0; }
    }

    .nav-detail[data-typewriter-nav="true"] {
      max-height: 24px !important;
      max-width: min(360px, calc(100vw - 32px)) !important;
      overflow: visible !important;
      visibility: hidden !important;
      opacity: 1 !important;
      transform: none !important;
      transition: none !important;
      will-change: auto !important;
    }

    /* On a touch screen the fold cuts the line with an animation (header-touch-fold.js),
       and an animation gives way to !important. */
    html:not([data-header-fold="touch"]) .nav-detail[data-typewriter-nav="true"] {
      clip-path: none !important;
    }

    html[data-header-fold="touch"] .nav-list .nav-item .nav-detail[data-typewriter-nav="true"] {
      clip-path: none;
    }

    .nav-detail[data-typewriter-nav="true"].is-typewriter-visible {
      visibility: visible !important;
    }

    /* In the large header the line stands in the column. Its room opens and
       closes, instead of the whole column being half a line higher with the
       first letter and lower with the last. */
    body:not([data-header-compact="true"]) .nav-detail[data-typewriter-nav="true"] {
      height: 0;
    }

    body:not([data-header-compact="true"]) .nav-detail[data-typewriter-nav="true"].is-typewriter-visible {
      height: 1lh;
    }

    body:not([data-header-compact="true"]) .nav-list:not([data-nav-folding], [data-nav-measuring]) .nav-detail[data-typewriter-nav="true"] {
      transition: height 240ms var(--nav-ease) !important;
    }

    body[data-nav-density="full"] .nav-detail[data-typewriter-nav="true"] {
      max-width: min(260px, calc(100vw - var(--header-pad) * 2 - var(--logo-width) - 80px)) !important;
      max-height: 18px !important;
      margin-top: 1px;
      transform: none !important;
    }

    body[data-header-compact="true"] .nav-detail[data-typewriter-nav="true"] {
      max-width: min(260px, calc(100vw - 32px)) !important;
      max-height: 18px !important;
      margin-top: 0;
    }

    .nav-detail[data-typewriter-nav="true"].is-typewriter-editing::after,
    [data-typewriter-body="typing"]::after {
      content: "";
      display: inline-block;
      width: var(--tw-caret-width, 1px);
      height: 0.92em;
      /* It takes no room: neither a new line at the end of a full one, nor a
         higher one where type is set solid. */
      margin: -0.92em calc(-0.08em - var(--tw-caret-width, 1px)) 0 0.08em;
      vertical-align: -0.08em;
      background: currentColor;
      animation: typewriter-caret-blink var(--tw-caret-blink, 520ms) steps(1, end) infinite;
      pointer-events: none;
    }

    /* Where a block is made of parts, the caret would be one more of them. */
    [data-typewriter-body="typing"][data-typewriter-caret="none"]::after {
      content: none;
    }

    /* Under a finger one caret at a time, at the line begun first, once it has a letter; it stands still while it writes. */
    @media (hover: none) and (pointer: coarse) {
      [data-typewriter-body="typing"]::after { animation: none; }
      [data-typewriter-body="typing"]:not([data-typewriter-here])::after { content: none; }
    }

    .nav-item {
      --nav-typewriter-push-x: 0px;
      translate: var(--nav-typewriter-push-x) 0;
      will-change: transform, translate;
    }

    [data-typewriter-body] {
      position: relative;
    }

    [data-typewriter-body="observing"] {
      visibility: hidden;
    }

    [data-typewriter-body="typing"],
    [data-typewriter-body="done"] {
      visibility: visible;
    }

    @media (prefers-reduced-motion: reduce) {
      .nav-detail[data-typewriter-nav="true"].is-typewriter-editing::after,
      [data-typewriter-body="typing"]::after {
        animation: none;
        opacity: 0;
      }
    }
  `
  document.head.append(style)
}

function applyMotionCssVariables() {
  document.documentElement.style.setProperty("--tw-caret-blink", `${motion.caretBlinkMs}ms`)
  document.documentElement.style.setProperty("--tw-caret-width", `${motion.caretWidthPx}px`)
}

function getCatalogFilter() {
  // Only a real nav category outranks hover/focus. An open preview or drawer
  // sets the non-category value "project-preview", which must not hide the
  // hovered item's detail line now that hover no longer filters.
  const filter = document.querySelector(".catalog")?.dataset.activeFilter
  if (!filter) return null
  return document.querySelector(`.nav-item[data-nav-category="${CSS.escape(filter)}"]`) ? filter : null
}

function getEffectiveNavCategory() {
  return getCatalogFilter() || hoveredNavCategory || focusedNavCategory
}

function createNavState(detail) {
  const fullText = detail.dataset.typewriterText || detail.textContent || ""
  detail.dataset.typewriterText = fullText
  detail.dataset.typewriterNav = "true"
  detail.textContent = ""
  const state = {
    detail,
    text: fullText,
    count: 0,
    target: 0,
    accumulator: 0,
    lastTime: 0,
    frame: 0,
  }
  navStates.set(detail, state)
  return state
}

function renderNavState(state) {
  const nextText = state.text.slice(0, state.count)
  if (state.detail.textContent !== nextText) state.detail.textContent = nextText

  const editing = state.count !== state.target
  const visible = state.count > 0 || editing || state.target > 0
  state.detail.classList.toggle("is-typewriter-visible", visible)
  state.detail.classList.toggle("is-typewriter-editing", editing)
  scheduleNavPushMeasure()
}

function animateNavState(state, time) {
  state.frame = 0
  if (!state.lastTime) state.lastTime = time
  const elapsed = Math.min(80, time - state.lastTime)
  state.lastTime = time
  state.accumulator += elapsed

  const growing = state.target > state.count
  const interval = Math.max(1, growing ? motion.navTypeMs : motion.navDeleteMs)
  let changed = false

  while (state.count !== state.target && state.accumulator >= interval) {
    state.accumulator -= interval
    state.count += growing ? 1 : -1
    changed = true
  }

  if (changed) renderNavState(state)

  if (state.count !== state.target) {
    state.frame = requestAnimationFrame((nextTime) => animateNavState(state, nextTime))
    return
  }

  state.accumulator = 0
  state.lastTime = 0
  renderNavState(state)
}

function setNavTarget(detail, visible) {
  const state = navStates.get(detail) || createNavState(detail)
  const nextTarget = visible ? state.text.length : 0
  if (state.target === nextTarget) return
  state.target = nextTarget
  state.accumulator = 0
  state.lastTime = 0
  renderNavState(state)
  if (!state.frame) {
    state.frame = requestAnimationFrame((time) => animateNavState(state, time))
  }
}

function refreshNavTargets() {
  const nav = document.querySelector(".nav-list")
  if (!nav) return

  const activeCategory = getEffectiveNavCategory()
  nav.querySelectorAll(".nav-item[data-nav-category]").forEach((item) => {
    const detail = item.querySelector(".nav-detail")
    if (!detail) return
    if (!navStates.has(detail)) createNavState(detail)
    setNavTarget(detail, item.dataset.navCategory === activeCategory)
  })
  scheduleNavPushMeasure()
}

function clearDetachedPushStates() {
  for (const [item] of navPushStates) {
    if (!item.isConnected) navPushStates.delete(item)
  }
}

function getPushState(item) {
  let state = navPushStates.get(item)
  if (!state) {
    state = { item, x: 0, velocity: 0, target: 0 }
    navPushStates.set(item, state)
  }
  return state
}

function requestNavPushFrame() {
  if (navPushFrame) return
  navPushFrame = requestAnimationFrame(animateNavPush)
}

function navUsesHorizontalPush(nav) {
  if (!nav?.isConnected) return false
  const density = document.body.dataset.navDensity || ""
  const compact = document.body.dataset.headerCompact === "true"
  if (density === "full") return false
  if (compact && (density === "mobile" || density === "tiny" || density === "titles")) return false
  if ((density === "mobile" || density === "tiny") && !compact) return false

  const direction = getComputedStyle(nav).flexDirection
  return direction !== "column" && direction !== "column-reverse"
}

function clearAllPushOffsets(items = []) {
  if (navPushFrame) cancelAnimationFrame(navPushFrame)
  navPushFrame = 0
  navPushLastTime = 0
  items.forEach((item) => {
    const state = getPushState(item)
    state.x = 0
    state.velocity = 0
    state.target = 0
    item.style.setProperty("--nav-typewriter-push-x", "0px")
  })
}

function setAllPushTargetsToZero(items = []) {
  items.forEach((item) => {
    getPushState(item).target = 0
  })
  requestNavPushFrame()
}

function measureNavPushTargets() {
  navPushMeasureFrame = 0
  const nav = document.querySelector(".nav-list")
  if (!nav) return

  const items = [...nav.querySelectorAll(".nav-item[data-nav-category]")]
  clearDetachedPushStates()
  items.forEach((item) => { getPushState(item).target = 0 })

  if (
    prefersReducedMotion() ||
    !navUsesHorizontalPush(nav) ||
    items.length < 2
  ) {
    clearAllPushOffsets(items)
    return
  }

  const category = getEffectiveNavCategory()
  const activeIndex = items.findIndex((item) => item.dataset.navCategory === category)
  if (activeIndex <= 0) {
    requestNavPushFrame()
    return
  }

  const activeItem = items[activeIndex]
  const detail = activeItem.querySelector(".nav-detail")
  const detailState = detail ? navStates.get(detail) : null
  if (!detail || !detailState || detailState.count <= 0) {
    requestNavPushFrame()
    return
  }

  const detailRect = detail.getBoundingClientRect()
  const navRect = nav.getBoundingClientRect()
  if (detailRect.width <= 1 || navRect.width <= 1) {
    requestNavPushFrame()
    return
  }

  let rightBoundary = detailRect.left - motion.navPushGapPx

  for (let index = activeIndex - 1; index >= 0; index -= 1) {
    const item = items[index]
    const push = getPushState(item)
    const rect = item.getBoundingClientRect()
    const baseLeft = rect.left - push.x
    const baseRight = rect.right - push.x
    let target = Math.min(0, rightBoundary - baseRight)

    const minimumTarget = navRect.left - baseLeft
    target = Math.max(target, minimumTarget)
    push.target = target
    rightBoundary = baseLeft + target - motion.navPushGapPx
  }

  requestNavPushFrame()
}

function scheduleNavPushMeasure() {
  if (navPushMeasureFrame) return
  navPushMeasureFrame = requestAnimationFrame(measureNavPushTargets)
}

function animateNavPush(time) {
  navPushFrame = 0
  const elapsed = navPushLastTime ? Math.min(0.034, (time - navPushLastTime) / 1000) : 1 / 60
  navPushLastTime = time
  let moving = false

  const stiffness = Math.max(1, motion.navSpringStiffness)
  const damping = Math.max(0, motion.navSpringDamping)
  const mass = Math.max(0.1, motion.navSpringMass)

  for (const state of navPushStates.values()) {
    if (!state.item.isConnected) continue

    if (prefersReducedMotion()) {
      state.x = state.target
      state.velocity = 0
    } else {
      const displacement = state.x - state.target
      const acceleration = (-stiffness * displacement - damping * state.velocity) / mass
      state.velocity += acceleration * elapsed
      state.x += state.velocity * elapsed

      if (Math.abs(state.x - state.target) < 0.08 && Math.abs(state.velocity) < 1.2) {
        state.x = state.target
        state.velocity = 0
      } else {
        moving = true
      }
    }

    state.item.style.setProperty("--nav-typewriter-push-x", `${state.x.toFixed(2)}px`)
  }

  if (moving) navPushFrame = requestAnimationFrame(animateNavPush)
  else navPushLastTime = 0
}

function bindNav() {
  const nav = document.querySelector(".nav-list")
  if (!nav) return

  if (currentNav !== nav) {
    navResizeObserver?.disconnect()
    navResizeObserver = null
    currentNav = nav
    hoveredNavCategory = null
    focusedNavCategory = null
    navPushStates.clear()
  }

  if (nav.dataset.typewriterBound === "true" && navResizeObserver) {
    refreshNavTargets()
    return
  }

  nav.dataset.typewriterBound = "true"
  nav.querySelectorAll(".nav-item[data-nav-category]").forEach((item) => {
    const detail = item.querySelector(".nav-detail")
    if (detail && !navStates.has(detail)) createNavState(detail)

    item.addEventListener("pointerenter", () => {
      hoveredNavCategory = item.dataset.navCategory || null
      refreshNavTargets()
    })

    item.addEventListener("pointerleave", () => {
      if (hoveredNavCategory === item.dataset.navCategory) hoveredNavCategory = null
      refreshNavTargets()
    })

    item.addEventListener("focusin", () => {
      focusedNavCategory = item.dataset.navCategory || null
      refreshNavTargets()
    })

    item.addEventListener("focusout", () => {
      if (focusedNavCategory === item.dataset.navCategory) focusedNavCategory = null
      refreshNavTargets()
    })
  })

  if ("ResizeObserver" in window) {
    navResizeObserver = new ResizeObserver(scheduleNavPushMeasure)
    navResizeObserver.observe(nav)
  }

  refreshNavTargets()
}

function bindCatalogObserver() {
  catalogObserver?.disconnect()
  catalogObserver = null
  const catalog = document.querySelector(".catalog")
  if (!catalog || !("MutationObserver" in window)) return

  catalogObserver = new MutationObserver((mutations) => {
    if (mutations.some((mutation) => mutation.attributeName === "data-active-filter")) {
      refreshNavTargets()
    }
  })

  catalogObserver.observe(catalog, {
    attributes: true,
    attributeFilter: ["data-active-filter"],
  })
}

function bindBodyAttributeObserver() {
  bodyAttributeObserver?.disconnect()
  if (!("MutationObserver" in window)) return
  bodyAttributeObserver = new MutationObserver((mutations) => {
    if (mutations.some((mutation) =>
      mutation.attributeName === "data-nav-density" || mutation.attributeName === "data-header-compact",
    )) {
      scheduleNavPushMeasure()
    }
  })
  bodyAttributeObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["data-nav-density", "data-header-compact"],
  })
}

function collectTypingTextNodes(block) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  const records = []
  const blanks = [] // between the elements of the markup: nothing to type
  let offset = 0
  while (walker.nextNode()) {
    const node = walker.currentNode
    const value = node.nodeValue || ""
    if (!value) continue
    if (/^\s+$/.test(value) && value.includes("\n")) {
      blanks.push(node)
      continue
    }
    records.push({
      node,
      text: value,
      start: offset,
      end: offset + value.length,
    })
    offset += value.length
  }
  return { records, blanks, total: offset }
}

// Where the finished text breaks: for every text node the places a new line begins at. While a
// block is typed it keeps just these breaks (typedText); worked out anew with every letter, a word
// would stand at the end of one line first and hop into the next with a later letter.
function measureBreaks(records) {
  const range = document.createRange()
  let last = null
  let before = null
  const blockOf = (node) => {
    let element = node.parentElement
    while (element?.parentElement && /^(inline|contents)$/.test(getComputedStyle(element).display)) element = element.parentElement
    return element
  }
  // A new line that is there anyway, by a <br> or by another block, needs no break of its own.
  const parted = (a, b) => {
    range.setStartAfter(a)
    range.setEndBefore(b)
    return Boolean(range.cloneContents().querySelector("br")) || blockOf(a) !== blockOf(b)
  }
  for (const record of records) {
    record.breaks = []
    if (before && parted(before, record.node)) last = null
    before = record.node
    const at = (from, to) => {
      range.setStart(record.node, from)
      range.setEnd(record.node, to)
      return [...range.getClientRects()].filter(({ height }) => height > 0)
    }
    // Two typefaces on one line do not begin at the same height: a new line is half a letter lower.
    const lower = (a, b) => b.top - a.top > Math.max(a.height, b.height) * 0.5
    const step = (index, rect) => {
      if (last && lower(last, rect)) record.breaks.push(index)
      last = rect
    }
    for (const { 0: word, index } of record.text.matchAll(/\S+/g)) {
      const rects = at(index, index + word.length)
      if (!rects.length) continue
      if (!lower(rects[0], rects.at(-1))) { step(index, rects[0]); continue }
      // Chinese goes on over several lines without a space.
      let offset = index
      for (const character of word) {
        const [rect] = at(offset, offset + character.length)
        if (rect) step(offset, rect)
        offset += character.length
      }
    }
  }
  range.detach?.()
}

function typedText(record, length) {
  const text = record.text.replace(/[\n\r\t]/g, " ")
  let typed = ""
  let from = 0
  for (const place of record.breaks || []) {
    if (place >= length) break
    // (without the space the line ended with: in Safari that would be a line of its own)
    typed += text.slice(from, place).replace(/ +$/, "") + "\n"
    from = place
  }
  return typed + text.slice(from, length)
}

function charDuration(character) {
  if (/[.!?。！？;；:：]/.test(character)) return motion.bodyPunctuationPauseMs
  if (/[,，、]/.test(character)) return motion.bodyCommaPauseMs
  if (/\s/.test(character)) return motion.bodyCharMs * motion.bodySpaceFactor
  return motion.bodyCharMs
}

function buildTimeline(records, lineStarts, total) {
  const chars = new Array(total)
  for (const record of records) {
    for (let index = 0; index < record.text.length; index += 1) {
      chars[record.start + index] = record.text[index]
    }
  }

  const timeline = new Float32Array(total + 1)
  let elapsed = 0
  for (let index = 0; index < total; index += 1) {
    if (lineStarts.has(index)) elapsed += motion.bodyLinePauseMs
    elapsed += charDuration(chars[index] || "")
    timeline[index + 1] = elapsed
  }

  if (!elapsed) return timeline
  const targetDuration = Math.min(
    motion.bodyMaxDurationMs,
    Math.max(motion.bodyMinDurationMs, elapsed),
  )
  const scale = targetDuration / elapsed
  if (Math.abs(scale - 1) > 0.001) {
    for (let index = 1; index < timeline.length; index += 1) {
      timeline[index] *= scale
    }
  }
  return timeline
}

function setVisibleCharacterCount(state, count) {
  if (state.visibleCount === count) return
  state.visibleCount = count

  for (const record of state.records) {
    let next = ""
    if (count >= state.total) next = record.text
    else if (count > record.start) next = typedText(record, Math.min(count, record.end) - record.start)
    if (record.node.nodeValue !== next) record.node.nodeValue = next
  }
}

function findTimelineCount(timeline, elapsed) {
  let low = 0
  let high = timeline.length - 1
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (timeline[mid] <= elapsed) low = mid
    else high = mid - 1
  }
  return low
}

// What a block takes with all of its text. Where it is made of parts, they share
// the room by what stands in them, so each of them counts for itself.
function measureTypedSize(block) {
  const { display, whiteSpace } = getComputedStyle(block)
  const inParts = /grid|flex/.test(display) ||
    [...block.children].some((part) => !/^(inline|contents|none)/.test(getComputedStyle(part).display))
  return {
    rect: block.getBoundingClientRect(),
    inline: display === "inline",
    runsOn: whiteSpace === "normal",
    parts: inParts ? [...block.children].map((part) => [part, part.getClientRects()[0]]) : null,
  }
}

// It keeps that size, in both directions, and the ends of its lines while it is being
// typed: what stands beside it and under it stays where it is.
function holdTypedSize(state, { rect, inline, runsOn, parts }) {
  const { block, records } = state
  const widths = inline ? [] : [[block, rect.width]]
  Object.assign(state, { widths, width: rect.width, windowWidth: window.innerWidth })
  // The breaks are typed as line ends. Text that is set in some other way than running on keeps its own.
  if (runsOn) {
    block.style.whiteSpace = "pre-line"
    block.style.setProperty("text-wrap", "wrap") // or Safari weighs every line anew (pretty)
  } else records.forEach((record) => { record.breaks = [] })
  block.style.minHeight = `${rect.height}px` // not rounded: what is under it would move by that
  // (A caret after the last of its parts would be a line of its own.)
  if (parts) block.dataset.typewriterCaret = "none"
  for (const [part, box] of parts || []) {
    if (!box) continue
    part.style.minHeight = `${box.height.toFixed(2)}px`
    widths.push([part, box.width])
  }
  holdTypedWidths(state)
}

function holdTypedWidths({ widths }) {
  for (const [element, width] of widths) element.style.minWidth = `${width.toFixed(2)}px`
}

function releaseTypedSize(block) {
  const held = block.dataset.typewriterCaret === "none" ? [block, ...block.children] : [block]
  for (const part of held) {
    part.style.removeProperty("min-height")
    part.style.removeProperty("min-width")
  }
  block.style.removeProperty("white-space")
  block.style.removeProperty("text-wrap")
  delete block.dataset.typewriterCaret
}

// The window takes another width while blocks are being typed. They had the size and the line ends of the
// old one: in a narrower window they stood out of their column, and what lies under them jumped once they
// were done. So they are measured anew, with all of their text, and go on from the letter they have got to.
// (main.js asks for it in every frame until all lies still, before it puts the reader back in their place.)
function refitTypedBlocks() {
  // (A browser that translates the page puts other text in the place of what is being typed: nothing to measure.)
  const blocks = [...typing].filter(({ block, records }) => block.isConnected && records.every(({ node }) => node.isConnected))
  // Measured at this width of the window already, a block may have another room all the same: About and Resume
  // glide to their new width. That is asked without the hold: a grid is never narrower than what stands in it.
  const asked = blocks.filter(({ windowWidth }) => windowWidth === window.innerWidth)
  for (const { widths } of asked) for (const [element] of widths) element.style.removeProperty("min-width")
  const still = new Set(asked.filter(({ block, width }) => Math.abs(block.getBoundingClientRect().width - width) < 0.1))
  still.forEach(holdTypedWidths)
  const moved = blocks.filter((state) => !still.has(state))
  if (!moved.length) return
  // All of them written, then all of them read, then all written again: the page is laid out once for it.
  const counts = moved.map(({ visibleCount }) => visibleCount)
  for (const state of moved) {
    setVisibleCharacterCount(state, state.total)
    releaseTypedSize(state.block)
    state.block.dataset.typewriterCaret = "none"
  }
  const sizes = moved.map(({ block, records }) => {
    const size = measureTypedSize(block)
    if (size.runsOn) measureBreaks(records)
    return size
  })
  moved.forEach((state, index) => {
    delete state.block.dataset.typewriterCaret
    holdTypedSize(state, sizes[index])
    setVisibleCharacterCount(state, counts[index])
  })
}

function finishBodyState(state) {
  typing.delete(state)
  state.block.removeAttribute("data-typewriter-here")
  setVisibleCharacterCount(state, state.total)
  state.block.dataset.typewriterBody = "done"
  releaseTypedSize(state.block)
  state.block.removeAttribute("aria-busy")
  state.frame = 0
  bodyObserver?.unobserve(state.block)
}

const isFast = () => FINGER.matches && dragged && speed >= FAST && performance.now() - speedAt < 100

function placeCaret() {
  const here = isFast() ? null : [...typing].find((state) => state.visibleCount > 0 && !state.hurried)
  for (const state of typing) state.block.toggleAttribute("data-typewriter-here", state === here)
}

/** Whole at once, where nobody sees it come: beyond the edges of the window. */
function writeWhole(block) {
  coming.delete(block)
  comingObserver?.unobserve(block)
  const state = bodyStates.get(block)
  if (state?.started) {
    if (state.frame) cancelAnimationFrame(state.frame)
    finishBodyState(state)
    return
  }
  block.dataset.typewriterBody = "done"
  bodyObserver?.unobserve(block)
}

/** The rest of it within HURRY_MS, from the letter it has got to. */
function hurry(state) {
  state.hurried ||= { at: 0, from: Math.max(0, state.visibleCount) }
}

// First in the frame, before anything is written in it (scroll-frame-runtime.js).
function followSpeed({ now, deltaY }) {
  if (!FINGER.matches) return
  way += deltaY
  // Safari's first report after a rest has several frames of the way in it. That is where the
  // measuring begins: taken for one frame's, a calm pull passed for a flick.
  if (!steps.length || now - steps.at(-1)[0] > 100) {
    steps.splice(0, steps.length, [now, way])
    speed = 0
    return
  }
  steps.push([now, way])
  while (steps.length > 2 && now - steps[1][0] >= SPEED_OVER_MS) steps.shift()
  const [at, from] = steps[0]
  speed = (Math.abs(way - from) / Math.max(1, now - at)) * 1000
  speedAt = performance.now()
  if (!isFast()) return
  // Let go, a page of this speed is still fast for so long a way (a phone halves it every 0.35 s).
  const height = window.innerHeight
  const ahead = Math.min(height, (speed - FAST) / 2 + 50)
  const beyond = [...coming].filter((block) => {
    const rect = block.getClientRects()[0]
    const off = !rect ? -1 : rect.top >= height ? rect.top - height : rect.bottom <= 0 ? -rect.bottom : -1
    return off >= 0 && off <= ahead && !block.closest(MOVING_SHEET)
  })
  beyond.forEach(writeWhole)
  typing.forEach(hurry)
}

function animateBodyState(state, time) {
  // Text whose page is gone has nobody to type for.
  if (!state.block.isConnected) { state.frame = 0; typing.delete(state); return }
  // (Under a finger the first frame has its letters.)
  if (!state.startedAt) state.startedAt = FINGER.matches ? time - 1000 / 60 : time
  // Nor is anything typed on a sheet that is going back under its bar: what is
  // there stays as it is, and the clock waits.
  if (state.block.closest(MOVING_SHEET)) {
    state.startedAt += Math.max(0, time - (state.seenAt || time))
    state.seenAt = time
    state.frame = requestAnimationFrame((nextTime) => animateBodyState(state, nextTime))
    return
  }
  state.seenAt = time
  const elapsed = time - state.startedAt
  let count = findTimelineCount(state.timeline, elapsed)
  if (state.hurried) {
    state.hurried.at ||= time - 1000 / 60
    const share = Math.min(1, (time - state.hurried.at) / HURRY_MS)
    count = Math.max(count, Math.round(state.hurried.from + (state.total - state.hurried.from) * share))
  }
  setVisibleCharacterCount(state, count)
  if (FINGER.matches) placeCaret()

  if (count >= state.total) {
    finishBodyState(state)
    if (FINGER.matches) placeCaret()
    return
  }

  state.frame = requestAnimationFrame((nextTime) => animateBodyState(state, nextTime))
}

function startBodyState(block) {
  if (prefersReducedMotion()) return
  const existing = bodyStates.get(block)
  if (existing?.started || block.dataset.typewriterBody === "done") return

  const size = measureTypedSize(block)
  if (size.rect.width <= 1 || size.rect.height <= 1) return

  const { records, blanks, total } = collectTypingTextNodes(block)
  if (!records.length || total < 2) {
    block.dataset.typewriterBody = "done"
    bodyObserver?.unobserve(block)
    return
  }

  measureBreaks(records)
  const lineStarts = new Set(records.flatMap(({ start, breaks }) => breaks.map((place) => start + place)))
  if (size.runsOn) blanks.forEach((node) => { node.nodeValue = " " }) // a line end in the markup is only a space
  const timeline = buildTimeline(records, lineStarts, total)
  const state = existing || {
    block,
    records,
    total,
    timeline,
    visibleCount: -1,
    started: false,
    startedAt: 0,
    frame: 0,
  }
  state.records = records
  state.total = total
  state.timeline = timeline
  state.started = true
  bodyStates.set(block, state)

  block.dataset.typewriterBody = "typing"
  block.setAttribute("aria-busy", "true")
  if (!block.hasAttribute("aria-label")) {
    const readable = (block.textContent || "").trim()
    if (readable) block.setAttribute("aria-label", readable)
  }
  holdTypedSize(state, size)
  setVisibleCharacterCount(state, 0)

  coming.delete(block)
  comingObserver?.unobserve(block)
  if (isFast()) hurry(state)
  // The first of a page waits for nobody.
  if (FINGER.matches && !typing.size) bodyStartSequence = 0
  typing.add(state)

  const sequenceDelay = state.hurried ? 0 : Math.min(motion.blockStaggerMs * 3, bodyStartSequence * motion.blockStaggerMs)
  bodyStartSequence = (bodyStartSequence + 1) % 4
  window.setTimeout(() => {
    if (block.dataset.typewriterBody !== "typing") return
    state.frame = requestAnimationFrame((time) => animateBodyState(state, time))
  }, sequenceDelay)
}

// Explicit entry for text that arrives as part of a motion rather than by
// scrolling into view, e.g. an opened catalogue preview. The block is
// restored to its full text, reset, and typed again from the first
// character, with the same caret and timeline as every other body block.
// Returns false (and leaves the text visible) under reduced motion.
function retypeBlock(block) {
  if (!(block instanceof Element) || !block.isConnected) return false
  const existing = bodyStates.get(block)
  if (existing) {
    if (existing.frame) cancelAnimationFrame(existing.frame)
    if (existing.records) setVisibleCharacterCount(existing, existing.total)
    typing.delete(existing)
    bodyStates.delete(block)
  }
  bodyObserver?.unobserve(block)
  block.removeAttribute("data-typewriter-body")
  block.removeAttribute("aria-busy")
  releaseTypedSize(block)
  if (prefersReducedMotion()) return false
  startBodyState(block)
  return block.dataset.typewriterBody === "typing"
}

// An article that is coming out of its bar is one sheet in motion: nothing is
// typed on it until it lies still. Its blocks are asked about again then
// (release, called from main.js as the drawer lands).
const heldBlocks = new Set()

function releaseHeldBlocks() {
  const blocks = [...heldBlocks].filter((block) => block.isConnected)
  heldBlocks.clear()
  blocks.forEach((block) => bodyObserver?.observe(block))
  if (!FINGER.matches) return
  // They were seen in the window: begun now, in the order they are read, not a frame or two later.
  blocks
    .map((block) => [block, block.getClientRects()[0]])
    .filter(([, rect]) => rect && rect.top < window.innerHeight && rect.bottom > 0)
    .sort(([, a], [, b]) => a.top - b.top)
    .forEach(([block]) => startBodyState(block))
}

window.__redTypewriter = Object.freeze({ retype: retypeBlock, release: releaseHeldBlocks, refit: refitTypedBlocks })

function handleBodyIntersections(entries) {
  const entering = entries
    .filter((entry) => entry.isIntersecting)
    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)

  entering.forEach(({ target }) => {
    if (target.closest(MOVING_SHEET)) {
      bodyObserver?.unobserve(target)
      heldBlocks.add(target)
    } else startBodyState(target)
  })
  // Gone out at the top it is written to its end: found whole on the way back, and no caret blinks behind the header.
  if (FINGER.matches) entries.forEach(({ target, isIntersecting, boundingClientRect }) => {
    if (!isIntersecting && boundingClientRect.top < 0 && !target.closest(MOVING_SHEET)) writeWhole(target)
  })
}

function configureBodyObserver() {
  const observing = [...document.querySelectorAll('[data-typewriter-body="observing"]')]
  bodyObserver?.disconnect()
  bodyObserver = null
  comingObserver?.disconnect()
  comingObserver = null
  coming.clear()

  if (!("IntersectionObserver" in window) || prefersReducedMotion()) {
    observing.forEach((block) => {
      block.dataset.typewriterBody = "done"
      releaseTypedSize(block)
    })
    return
  }

  bodyObserver = new IntersectionObserver(handleBodyIntersections, {
    root: null,
    // Under a finger as soon as its first line is in the window: with an inset a page that came to rest had a heading
    // over nothing in its lowest eighth for as long as it lay there.
    rootMargin: `0px 0px -${FINGER.matches ? 0 : motion.triggerBottomPct}% 0px`,
    threshold: motion.triggerThreshold,
  })
  if (FINGER.matches) comingObserver = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) coming.add(target)
    else coming.delete(target)
  }), { rootMargin: "100% 0px" })
  observing.forEach(watchBlock)
}

function watchBlock(block) {
  bodyObserver.observe(block)
  comingObserver?.observe(block)
}

function shouldTypeBodyBlock(block) {
  if (!block.isConnected) return false
  if (block.matches(BODY_EXCLUDE_SELECTOR) || block.closest(BODY_EXCLUDE_SELECTOR)) return false
  if (block.dataset.typewriterBody) return false

  // The selector engine can find a nested candidate directly. This preserves
  // the innermost-block rule without comparing every paragraph to every other
  // paragraph, and already-bound blocks still return before doing any work.
  if (block.querySelector(BODY_SELECTOR)) return false

  const text = (block.textContent || "").trim()
  return text.length >= 2
}

function releaseStaticMetaBlocks() {
  document.querySelectorAll(STATIC_META_TYPED_SELECTOR).forEach((block) => {
    const state = bodyStates.get(block)
    if (state) {
      if (state.frame) cancelAnimationFrame(state.frame)
      setVisibleCharacterCount(state, state.total)
      typing.delete(state)
      bodyStates.delete(block)
    }
    block.removeAttribute("data-typewriter-body")
    block.removeAttribute("aria-busy")
    releaseTypedSize(block)
    bodyObserver?.unobserve(block)
  })
}

function scanBodyBlocks() {
  releaseStaticMetaBlocks()
  if (prefersReducedMotion()) return
  if (!bodyObserver) configureBodyObserver()
  if (!bodyObserver) return

  const raw = [...document.querySelectorAll(BODY_SELECTOR)]
  raw.forEach((block) => {
    if (!shouldTypeBodyBlock(block)) return
    block.dataset.typewriterBody = "observing"
    watchBlock(block)
  })
}

function scheduleScan() {
  if (scanFrame) return
  scanFrame = requestAnimationFrame(() => {
    scanFrame = 0
    bindNav()
    bindCatalogObserver()
    scanBodyBlocks()
  })
}

function runtimeCanvasMutationOnly(mutation) {
  if (mutation.type !== "childList") return false
  // Nor is there anything to type in a drawing that is redrawn (print-fold.js, the plan).
  if (mutation.target instanceof SVGElement) return true
  const nodes = [...mutation.addedNodes, ...mutation.removedNodes]
  if (!nodes.length) return false
  return nodes.every((node) =>
    node instanceof Element &&
      RUNTIME_CANVAS_CLASSES.some((className) => node.classList.contains(className)),
  )
}

function bindAppObserver() {
  appObserver?.disconnect()
  const app = document.querySelector("#app")
  if (!app || !("MutationObserver" in window)) return
  appObserver = new MutationObserver((mutations) => {
    if (mutations.some((mutation) => (
      mutation.type === "childList" && !runtimeCanvasMutationOnly(mutation)
    ))) scheduleScan()
  })
  appObserver.observe(app, { childList: true, subtree: true })
}

function applyMotionConfig(nextConfig) {
  const previousTriggerThreshold = motion.triggerThreshold
  const previousTriggerBottomPct = motion.triggerBottomPct
  motion = sanitizeMotionConfig(nextConfig || PUBLISHED_MOTION_CONFIG)
  applyMotionCssVariables()

  if (
    previousTriggerThreshold !== motion.triggerThreshold ||
    previousTriggerBottomPct !== motion.triggerBottomPct
  ) {
    configureBodyObserver()
  }

  scheduleNavPushMeasure()
}

function boot() {
  ensureStyles()
  applyMotionCssVariables()
  configureBodyObserver()
  bindNav()
  bindCatalogObserver()
  bindBodyAttributeObserver()
  scanBodyBlocks()
  bindAppObserver()

  window.addEventListener("hashchange", () => {
    refreshNavTargets()
    scheduleNavPushMeasure()
  })
  window.addEventListener("resize", scheduleNavPushMeasure, { passive: true })
  window.__RED_SCROLL_FRAME__?.subscribe(followSpeed, { priority: 5 })
  // (A finger that only taps trembles: the site's own glide after a tap on About is no flick.)
  let from = 0
  window.addEventListener("touchstart", ({ touches }) => { dragged = false; from = touches[0].clientY }, { passive: true, capture: true })
  window.addEventListener("touchmove", ({ touches }) => { dragged ||= Math.abs(touches[0].clientY - from) > 8 }, { passive: true, capture: true })
  FINGER.addEventListener("change", configureBodyObserver)
  window.addEventListener("red:motion-config", (event) => applyMotionConfig(event.detail))
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true })
} else {
  boot()
}

(() => {
  const STYLE_ID = "red-invert-cursor-style"
  const CURSOR_CLASS = "red-invert-cursor"
  const ACTIVE_CLASS = "has-red-invert-cursor"
  const LABEL_CLASS = "is-preview-label"
  const PARAGRAPH_CLASS = "is-paragraph-target"
  const CURSOR_SIZE = 14
  const LABEL_TEXT = "Click again to view"
  const POINTER_MEDIA = "(any-hover: hover) and (any-pointer: fine)"
  // An iPhone Duo and phones with a pen say so as well, whether there is a mouse
  // or not. Where it is not what the device is used with first, the cursor waits
  // for one to move: whatever lies in the top layer has a backdrop as large as
  // the window, and Safari then cuts the page off above its own bar.
  const OWN_POINTER_MEDIA = "(hover: hover) and (pointer: fine)"
  const AFTER_TOUCH_MS = 1200
  // Match --nav-ease used across the paper UI.
  const MOTION_EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
  const EXPAND_MS = 420
  const LABEL_FADE_MS = 260
  // While the chip carries type, the body copy under it is masked out so the
  // difference blend only inverts colour fields and images. Otherwise the
  // inverted copy and the label's own letters land on the same plane.
  const TYPE_MASK_CLASS = "red-cursor-type-masked"
  const TYPE_BLOCK_SELECTOR =
    "p, h1, h2, h3, h4, h5, h6, figcaption, li, dt, dd, blockquote, label"

  let host = null
  let chip = null
  let label = null
  let frame = 0
  let pointerX = 0
  let pointerY = 0
  let pointerVisible = false
  let labelActive = false
  let labelWidth = 0
  let mounted = false
  let maskedBlocks = new Set()
  let maskFrame = 0
  let maskTrackUntil = 0
  let recheckFrame = 0
  let recheckTimer = 0
  // Modal dialogs and fullscreen elements live in the browser's top layer,
  // above any z-index. The cursor is a manual popover so it can live there
  // too; without popover support it stays a fixed layer and the native
  // cursor comes back inside those surfaces instead (see ensureStyle).
  const TOP_LAYER = typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype
  const NO_TOP_LAYER_CLASS = "red-cursor-no-top-layer"

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return

    const style = document.createElement("style")
    style.id = STYLE_ID
    style.textContent = `
      .${CURSOR_CLASS} {
        position: fixed;
        inset: 0 auto auto 0;
        z-index: 2147483647;
        display: none;
        margin: 0;
        padding: 0;
        border: 0;
        overflow: visible;
        background: transparent;
        opacity: 0;
        pointer-events: none;
        mix-blend-mode: difference;
        transform: translate3d(-100px, -100px, 0);
        will-change: transform, opacity;
        cursor: none !important;
      }

      .${CURSOR_CLASS}.is-visible {
        opacity: 1;
      }

      /* Paragraphs use the line-aware caret from main.js as their sole
         pointer surface. Keep this chip hidden while the pointer is over
         selectable copy so the square and vertical states never overlap. */
      .${CURSOR_CLASS}.${PARAGRAPH_CLASS} {
        opacity: 0 !important;
      }

      /* During the paragraph caret's reverse squeeze, keep the square cursor
         hidden until that owner has completed its return. This prevents a
         one-frame A/B overlap when the pointer leaves selectable copy. */
      html[data-paragraph-caret-transition="true"] .${CURSOR_CLASS} {
        opacity: 0 !important;
      }

      .${CURSOR_CLASS}__chip {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: ${CURSOR_SIZE}px;
        height: ${CURSOR_SIZE}px;
        padding: 0;
        overflow: hidden;
        background: #fff;
        color: #000;
        white-space: nowrap;
        image-rendering: pixelated;
        transform: translate(-50%, -50%);
        transform-origin: center center;
        transition:
          width ${EXPAND_MS}ms ${MOTION_EASE},
          height ${EXPAND_MS}ms ${MOTION_EASE},
          padding ${EXPAND_MS}ms ${MOTION_EASE};
      }

      .${CURSOR_CLASS}.${LABEL_CLASS} .${CURSOR_CLASS}__chip {
        height: 22px;
        padding: 0 12px;
      }

      .${CURSOR_CLASS}__label {
        display: block;
        max-width: 0;
        opacity: 0;
        overflow: hidden;
        font-family: var(--type-subtitle-font, var(--mono, "Courier New", monospace));
        font-size: var(--project-caption-size, var(--type-subtitle-size, 13px));
        line-height: 1;
        letter-spacing: 0.01em;
        text-transform: none;
        transform: translate3d(-6px, 0, 0);
        transition:
          opacity ${LABEL_FADE_MS}ms ease,
          max-width ${EXPAND_MS}ms ${MOTION_EASE},
          transform ${EXPAND_MS}ms ${MOTION_EASE};
      }

      .${CURSOR_CLASS}.${LABEL_CLASS} .${CURSOR_CLASS}__label {
        max-width: 18rem;
        opacity: 1;
        transform: translate3d(0, 0, 0);
        transition-delay: 48ms, 0ms, 0ms;
      }

      /* A hole the size of the live chip: the copy inside it is hidden, the
         surface behind it (colour field or image) stays for the chip to
         invert. The edge cuts the type like an opaque plate would. */
      .${TYPE_MASK_CLASS} {
        -webkit-mask:
          linear-gradient(#000 0 0),
          linear-gradient(#000 0 0) var(--red-cursor-hole-x) var(--red-cursor-hole-y) /
            var(--red-cursor-hole-w) var(--red-cursor-hole-h) no-repeat;
        -webkit-mask-composite: xor;
        mask:
          linear-gradient(#000 0 0) exclude,
          linear-gradient(#000 0 0) var(--red-cursor-hole-x) var(--red-cursor-hole-y) /
            var(--red-cursor-hole-w) var(--red-cursor-hole-h) no-repeat;
      }

      @media (prefers-reduced-motion: reduce) {
        .${CURSOR_CLASS}__chip,
        .${CURSOR_CLASS}__label {
          transition-duration: 1ms !important;
          transition-delay: 0ms !important;
        }
      }

      @media ${POINTER_MEDIA} {
        html.${ACTIVE_CLASS},
        html.${ACTIVE_CLASS} * {
          cursor: none !important;
        }

        .${CURSOR_CLASS} {
          display: block;
        }

        /* No top layer for the drawn cursor: show the native one over
           modal dialogs and fullscreen elements rather than nothing. */
        html.${NO_TOP_LAYER_CLASS} dialog:modal,
        html.${NO_TOP_LAYER_CLASS} dialog:modal *,
        html.${NO_TOP_LAYER_CLASS} :fullscreen,
        html.${NO_TOP_LAYER_CLASS} :fullscreen * {
          cursor: auto !important;
        }
      }

      /* A contrast theme (Windows) gives the drawn cursor and the caret the
         colour of the page, black on black. There the system's own is shown. */
      @media (forced-colors: active) {
        html:root,
        html:root * {
          cursor: revert !important;
        }

        .${CURSOR_CLASS},
        [data-paragraph-hover-caret] {
          display: none !important;
        }
      }
    `
    document.head.appendChild(style)
  }

  function setNativeCursorHidden(hidden) {
    document.documentElement.classList.toggle(ACTIVE_CLASS, hidden)
  }

  function isForeignSurface(node) {
    let current = node
    while (current && current !== document.documentElement) {
      if (current.nodeType === 1) {
        const tag = current.nodeName
        if (tag === "IFRAME" || tag === "EMBED" || tag === "OBJECT") return true
      }
      current = current.parentNode
      if (current && current.nodeType === 11) current = current.host
    }
    return false
  }

  function isPreviewLabelTarget(node) {
    if (!node || typeof node.closest !== "function") return false
    // The same expanding chip used by catalog previews also describes the
    // existing project lightbox. Keep its eligibility rules aligned.
    const image = node.closest('img:not([data-lightbox-disabled="true"])')
    if (image?.closest(".project-detail-drawer") &&
        !image.closest('a[href], button, [role="button"], .project-lightbox')) {
      return "Click to view detail"
    }
    const card = node.closest(".project-card.is-project-preview")
    if (!card) return false
    if (card.classList.contains("project-preview-exit-ghost")) return false
    if (card.hasAttribute("data-project-bar-push")) return false
    // Once the article drawer is open, the second click has already happened.
    // A preview folded by the scroll borrows the drawer's attribute
    // (data-project-preview-lead marks it); its click still opens the article.
    if (card.hasAttribute("data-project-detail-open") && !card.hasAttribute("data-project-preview-lead")) return false
    return LABEL_TEXT
  }

  function isParagraphCaretTarget(node) {
    if (!node || typeof node.closest !== "function") return false
    const paragraph = node.closest("p")
    if (!paragraph) return false
    if (window.getComputedStyle(paragraph).userSelect === "none") return false
    return !paragraph.closest(".project-preview-copy, .project-meta, [aria-hidden='true']")
  }

  function measureLabelWidth() {
    if (!label) return CURSOR_SIZE
    const prevMax = label.style.maxWidth
    const prevOpacity = label.style.opacity
    label.style.maxWidth = "none"
    label.style.opacity = "0"
    const textWidth = Math.ceil(label.scrollWidth)
    label.style.maxWidth = prevMax
    label.style.opacity = prevOpacity
    // Match expanded horizontal padding (12px * 2).
    return Math.max(CURSOR_SIZE, textWidth + 24)
  }

  function clearTypeMask() {
    if (maskFrame) cancelAnimationFrame(maskFrame)
    maskFrame = 0
    maskTrackUntil = 0
    for (const block of maskedBlocks) {
      block.classList.remove(TYPE_MASK_CLASS)
      for (const name of ["x", "y", "w", "h"]) block.style.removeProperty(`--red-cursor-hole-${name}`)
    }
    maskedBlocks = new Set()
  }

  function syncTypeMask() {
    if (!labelActive || !pointerVisible || !chip) {
      clearTypeMask()
      return
    }
    const rect = chip.getBoundingClientRect()
    if (!(rect.width > 0 && rect.height > 0)) return
    // Sample the chip's area and collect every text block under it.
    const next = new Set()
    for (const fx of [0.02, 0.25, 0.5, 0.75, 0.98]) {
      for (const fy of [0.08, 0.5, 0.92]) {
        const hit = document.elementFromPoint(rect.left + rect.width * fx, rect.top + rect.height * fy)
        const block = hit?.closest?.(TYPE_BLOCK_SELECTOR)
        if (block && !host?.contains(block)) next.add(block)
      }
    }
    for (const block of maskedBlocks) {
      if (next.has(block)) continue
      block.classList.remove(TYPE_MASK_CLASS)
      for (const name of ["x", "y", "w", "h"]) block.style.removeProperty(`--red-cursor-hole-${name}`)
    }
    for (const block of next) {
      const box = block.getBoundingClientRect()
      block.style.setProperty("--red-cursor-hole-x", `${(rect.left - box.left).toFixed(2)}px`)
      block.style.setProperty("--red-cursor-hole-y", `${(rect.top - box.top).toFixed(2)}px`)
      block.style.setProperty("--red-cursor-hole-w", `${rect.width.toFixed(2)}px`)
      block.style.setProperty("--red-cursor-hole-h", `${rect.height.toFixed(2)}px`)
      block.classList.add(TYPE_MASK_CLASS)
    }
    maskedBlocks = next
  }

  // The chip eases open over EXPAND_MS; keep the hole on its live rectangle
  // for that window even when the pointer is still.
  function trackTypeMask() {
    maskTrackUntil = performance.now() + EXPAND_MS + 80
    if (maskFrame) return
    const step = () => {
      maskFrame = 0
      syncTypeMask()
      if (labelActive && performance.now() < maskTrackUntil) maskFrame = requestAnimationFrame(step)
    }
    maskFrame = requestAnimationFrame(step)
  }

  function setLabelActive(next) {
    if (!host || !chip || !label) return
    if (labelActive === next) {
      if (next && labelWidth > 0) chip.style.width = `${labelWidth}px`
      return
    }
    labelActive = next
    host.classList.toggle(LABEL_CLASS, Boolean(next))
    if (next) {
      label.textContent = next
      labelWidth = measureLabelWidth()
      chip.style.width = `${labelWidth}px`
      trackTypeMask()
    } else {
      chip.style.width = `${CURSOR_SIZE}px`
      clearTypeMask()
    }
  }

  function render() {
    frame = 0
    if (!host) return
    // Chip self-centers via translate(-50%, -50%), so the host tracks the tip.
    host.style.transform = `translate3d(${Math.round(pointerX)}px, ${Math.round(pointerY)}px, 0)`
    host.classList.toggle("is-visible", pointerVisible)
    if (labelActive) syncTypeMask()
    else if (maskedBlocks.size) clearTypeMask()
  }

  function scheduleRender() {
    if (frame) return
    frame = requestAnimationFrame(render)
  }

  function hideCursor() {
    pointerVisible = false
    host?.classList.remove(PARAGRAPH_CLASS)
    setLabelActive(false)
    scheduleRender()
  }

  function showCursorAt(x, y, target) {
    pointerX = x
    pointerY = y
    pointerVisible = true
    const paragraphTarget = isParagraphCaretTarget(target)
    host?.classList.toggle(PARAGRAPH_CLASS, paragraphTarget)
    setLabelActive(paragraphTarget ? false : isPreviewLabelTarget(target))
    scheduleRender()
  }

  // The page moved under a still pointer (a scroll, a drawer opening): look
  // again at what is under it, so the paragraph hand-over and the preview
  // label follow the page. Before, the square stayed hidden over copy that
  // had scrolled away until the mouse moved.
  function recheckUnderPointer() {
    if (!pointerVisible) return
    // And once more when the scroll has stopped: an open bar takes its height
    // for the last step in the same frame, after this look.
    window.clearTimeout(recheckTimer)
    recheckTimer = window.setTimeout(lookUnderPointer, 140)
    lookUnderPointer()
  }

  function lookUnderPointer() {
    if (!pointerVisible || recheckFrame) return
    recheckFrame = requestAnimationFrame(() => {
      recheckFrame = 0
      if (!pointerVisible) return
      const target = document.elementFromPoint(pointerX, pointerY)
      if (!target || isForeignSurface(target)) {
        hideCursor()
        return
      }
      showCursorAt(pointerX, pointerY, target)
    })
  }

  // Put the paragraph caret, then the square, at the top of the top layer:
  // a modal dialog or a fullscreen element opened since is drawn over them
  // otherwise, and the pointer vanished over the whole of it.
  function raiseCursor() {
    if (!TOP_LAYER) return
    for (const element of [document.querySelector("[data-paragraph-hover-caret][popover]"), host]) {
      if (!element?.isConnected) continue
      try {
        if (element.matches(":popover-open")) element.hidePopover()
        element.showPopover()
      } catch {
        // An element the browser will not show as a popover stays a fixed layer.
      }
    }
  }

  function handlePointerMove(event) {
    if (event.pointerType === "touch" || event.isPrimary === false || isLeftBehind(event)) {
      hideCursor()
      return
    }

    if (isForeignSurface(event.target)) {
      hideCursor()
      return
    }

    showCursorAt(event.clientX, event.clientY, event.target)
  }

  function handlePointerDown(event) {
    if (event.pointerType === "touch" || event.isPrimary === false) return
    if (isForeignSurface(event.target)) {
      hideCursor()
      return
    }

    // Re-assert native hide on press; some engines briefly restore the OS cursor
    // when hit-testing clickable controls with leftover cursor:* declarations.
    setNativeCursorHidden(true)
    showCursorAt(event.clientX, event.clientY, event.target)
  }

  function handlePointerOut(event) {
    const related = event.relatedTarget
    if (!related || isForeignSurface(related)) hideCursor()
  }

  function handleDocumentLeave(event) {
    if (event.target === document.documentElement || event.target === document.body) {
      hideCursor()
    }
  }

  function handleVisibilityChange() {
    if (document.hidden) hideCursor()
  }

  // A tap leaves a mouse behind that is not there: an iPhone Duo says that it "moves" at the place
  // of the tap, and Safari may speak of it again when the page has been scrolled or laid out anew
  // under it (WebKit bug 304955). It lies still, though: on the screen, or on the page, with which it
  // is scrolled away. So after a finger the first place that a mouse names is only noted, and there
  // is one as soon as it has moved on both. A real one has with its second step. (By Safari's source
  // the other one only enters and leaves things: elsewhere, it has not moved but is another one.)
  const MOUSE_MOVES_PX = 2
  let noted = null // since the last finger; empty until a mouse has spoken
  let touchedAt = -Infinity
  window.addEventListener("touchstart", () => { noted = []; touchedAt = performance.now() }, { passive: true, capture: true })
  window.addEventListener("touchend", () => { touchedAt = performance.now() }, { passive: true, capture: true })
  // Only a mouse or a trackpad turns a wheel.
  window.addEventListener("wheel", () => { noted = null }, { passive: true, capture: true })
  // (Not on a computer with a touch screen: its mouse is always there.)
  const ownPointer = window.matchMedia?.(OWN_POINTER_MEDIA)
  const isLeftBehind = ({ type, pointerType, clientX, clientY, pageX, pageY }) => {
    if (pointerType !== "mouse" || !noted || ownPointer?.matches) return false
    const [x, y, onPageX, onPageY] = noted
    if (x === undefined || performance.now() - touchedAt < AFTER_TOUCH_MS) noted = [clientX, clientY, pageX, pageY]
    else if (type === "pointermove" && Math.min(Math.hypot(clientX - x, clientY - y), Math.hypot(pageX - onPageX, pageY - onPageY)) > MOUSE_MOVES_PX) noted = null
    return Boolean(noted)
  }

  // Calls `ready` once there is a mouse or a trackpad: at once where the device
  // is used with one first, else with its first move.
  function whenMouse(ready) {
    if (!window.matchMedia || window.matchMedia(OWN_POINTER_MEDIA).matches) {
      ready()
      return
    }
    window.addEventListener("pointermove", function first(event) {
      // (Or a pen that is held over the screen. One that writes is a finger.)
      if (event.pointerType !== "mouse" && !(event.pointerType === "pen" && event.buttons === 0)) return
      if (isLeftBehind(event)) return
      window.removeEventListener("pointermove", first)
      ready(event)
    }, { passive: true })
  }
  // The caret of the running text waits for it as well (main.js), and no card is lit by one
  // that is not there (active-color-snow.js).
  window.__RED_MOUSE__ = { when: whenMouse, isLeftBehind }

  function start() {
    if (mounted || !window.matchMedia?.(POINTER_MEDIA).matches) return
    whenMouse((event) => {
      if (mounted) return
      mount()
      if (event) handlePointerMove(event)
    })
  }

  function mount() {
    mounted = true
    ensureStyle()
    setNativeCursorHidden(true)

    host = document.createElement("div")
    host.className = CURSOR_CLASS
    host.setAttribute("aria-hidden", "true")

    chip = document.createElement("div")
    chip.className = `${CURSOR_CLASS}__chip`

    label = document.createElement("span")
    label.className = `${CURSOR_CLASS}__label`
    label.textContent = LABEL_TEXT

    chip.appendChild(label)
    host.appendChild(chip)
    if (TOP_LAYER) host.popover = "manual"
    else document.documentElement.classList.add(NO_TOP_LAYER_CLASS)
    document.body.appendChild(host)
    raiseCursor()
    // showModal() and requestFullscreen() put their element above the
    // cursor: raise it again right after either.
    new MutationObserver((records) => {
      if (records.some((record) => record.target.nodeName === "DIALOG" && record.target.open)) raiseCursor()
    }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] })
    document.addEventListener("fullscreenchange", raiseCursor, { passive: true })
    document.addEventListener("webkitfullscreenchange", raiseCursor, { passive: true })

    window.addEventListener("pointermove", handlePointerMove, { passive: true })
    window.addEventListener("pointerdown", handlePointerDown, { passive: true })
    window.addEventListener("pointerup", handlePointerDown, { passive: true })
    window.addEventListener("pointerout", handlePointerOut, { passive: true })
    window.addEventListener("blur", hideCursor, { passive: true })
    window.addEventListener("resize", scheduleRender, { passive: true })
    // A scroll under a still pointer changes what is under it (and moves the
    // type hole, which lives in each text block's own coordinates).
    window.addEventListener("scroll", recheckUnderPointer, { passive: true, capture: true })
    document.addEventListener("mouseleave", handleDocumentLeave, { passive: true })
    document.documentElement.addEventListener("mouseleave", hideCursor, { passive: true })
    document.addEventListener("visibilitychange", handleVisibilityChange, { passive: true })
  }

  function stopNativeOverride() {
    setNativeCursorHidden(false)
    hideCursor()
  }

  const pointerMedia = window.matchMedia?.(POINTER_MEDIA)
  const handlePointerCapabilityChange = (event) => {
    if (event.matches) start()
    else stopNativeOverride()
  }
  pointerMedia?.addEventListener?.("change", handlePointerCapabilityChange)
  if (!pointerMedia?.addEventListener) pointerMedia?.addListener?.(handlePointerCapabilityChange)

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true })
  } else {
    start()
  }
})()

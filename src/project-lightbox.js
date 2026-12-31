import { holdPlateField, releasePlateField } from "./plate-field-halftone.js?v=20261228-place1"
import { besidePage, downTheScreen } from "./side-room.js"

// A project's inside page is the drawer under its card on the home grid.
const PROJECT_BODY_SCOPES = [".project-detail-drawer"]
const PROJECT_BODY_SELECTOR = PROJECT_BODY_SCOPES.join(", ")
// A booklet field is already a page of pixels. Opening one plate out of it hands
// every other plate to the colour halftone the catalog uses for a card the
// active category does not match, so the field reads as filtered rather than
// covered, and the page stays where it was.
const PLATE_FIELD_SELECTOR = ".gdd-plates"

const LIGHTBOX_STYLE_ID = "project-lightbox-style"
const LIGHTBOX_CLASS = "project-lightbox"
const LIGHTBOX_OPEN_CLASS = "is-open"
const FIELD_MODIFIER = "field"
const LIGHTBOX_OPEN_MS = 440
const LIGHTBOX_CLOSE_MS = 360
// A finger often taps twice where a mouse clicks once: the second one within this distance is not meant.
const FINGER = window.matchMedia("(hover: none) and (pointer: coarse)")
const TAP_TWICE_PX = 40
const PRESS_TWICE_MS = 500 // as long as a double click may take
const LIGHTBOX_EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

let overlay = null
let backdrop = null
let previewImage = null
let activeSourceImage = null
let activeTargetRect = null
let previousFocus = null
let previousHtmlOverflow = ""
let previousBodyOverflow = ""
let previousSourceOpacity = ""
let closeTimer = 0
let openedBy = null // the tap that opened it: where and when
let pressedAt = null // where the press was that closed it, and when
let fittedWidth = 0
let animationFrame = 0
let isClosing = false
let usesPlateField = false

function scopedSelector(suffix) {
  return PROJECT_BODY_SCOPES.map((scope) => `${scope} ${suffix}`).join(",\n      ")
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true
}

function ensureStyles() {
  if (document.getElementById(LIGHTBOX_STYLE_ID)) return

  const style = document.createElement("style")
  style.id = LIGHTBOX_STYLE_ID
  style.textContent = `
    @media not ((any-hover: hover) and (any-pointer: fine)) {
      ${scopedSelector('img:not([data-lightbox-disabled="true"])')} {
        cursor: zoom-in;
      }

      ${scopedSelector("a img")},
      ${scopedSelector("button img")},
      ${scopedSelector('[role="button"] img')} {
        cursor: pointer;
      }

      .${LIGHTBOX_CLASS} {
        cursor: zoom-out;
      }

      .${LIGHTBOX_CLASS}__image {
        cursor: default;
      }
    }

    .${LIGHTBOX_CLASS} {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: block;
      overflow: hidden;
      pointer-events: none;
      overscroll-behavior: contain;
      touch-action: none;
      /* It covers the window: its ring lies outside that, but for the edge beside
         the page on an enlarged one. */
      outline: none;
    }

    /* Where the page is seen past its right edge (side-strip.js). What is fixed
       ends at that edge, so there it lies on the page (placeOverlay). */
    .${LIGHTBOX_CLASS}[data-on-page] {
      position: absolute;
      inset: auto auto auto 0;
      width: calc(100% + var(--side-past, 0px));
    }

    .${LIGHTBOX_CLASS}[hidden] {
      display: none !important;
    }

    .${LIGHTBOX_CLASS}.${LIGHTBOX_OPEN_CLASS} {
      pointer-events: auto;
    }

    .${LIGHTBOX_CLASS}__backdrop {
      position: absolute;
      inset: 0;
      background: rgba(var(--paper-rgb, 248, 247, 245), 0.965);
      opacity: 0;
      transition: opacity ${LIGHTBOX_OPEN_MS}ms ease;
      will-change: opacity;
    }

    .${LIGHTBOX_CLASS}.${LIGHTBOX_OPEN_CLASS} .${LIGHTBOX_CLASS}__backdrop {
      opacity: 1;
    }

    /* A filtered field is the backdrop: the page stays visible behind the
       plate, halftoned, instead of being covered by paper. */
    .${LIGHTBOX_CLASS}--${FIELD_MODIFIER} .${LIGHTBOX_CLASS}__backdrop {
      background: rgba(var(--paper-rgb, 248, 247, 245), 0.34);
    }

    .${LIGHTBOX_CLASS}__image {
      position: absolute;
      display: block;
      max-width: none;
      max-height: none;
      margin: 0;
      background: transparent;
      object-fit: contain;
      user-select: none;
      -webkit-user-drag: none;
      transform-origin: center center;
      will-change: transform;
      backface-visibility: hidden;
      box-shadow: 0 1px 0 rgba(0, 0, 0, 0.035);
    }

    @media (prefers-reduced-motion: reduce) {
      .${LIGHTBOX_CLASS}__backdrop,
      .${LIGHTBOX_CLASS}__image {
        transition: none !important;
      }
    }
  `
  document.head.appendChild(style)
}

function ensureOverlay() {
  if (overlay?.isConnected) return overlay

  ensureStyles()

  overlay = document.createElement("div")
  overlay.className = LIGHTBOX_CLASS
  overlay.hidden = true
  overlay.tabIndex = -1
  overlay.setAttribute("role", "dialog")
  overlay.setAttribute("aria-modal", "true")
  overlay.setAttribute("aria-label", "Image preview. Click outside the image or press Escape to close.")

  backdrop = document.createElement("div")
  backdrop.className = `${LIGHTBOX_CLASS}__backdrop`
  backdrop.setAttribute("aria-hidden", "true")
  overlay.appendChild(backdrop)

  previewImage = document.createElement("img")
  previewImage.className = `${LIGHTBOX_CLASS}__image`
  previewImage.alt = ""
  previewImage.decoding = "async"
  previewImage.draggable = false
  overlay.appendChild(previewImage)

  overlay.addEventListener("click", (event) => {
    // The overlay is a child of <body>, so a click that reaches the document
    // reads as a click outside the open drawer and dismisses it. Closing the
    // preview is this overlay's own business and stops here.
    event.stopPropagation()
    if (event.target === previewImage) return
    // The second tap of two meets the paper beside the picture, which is on its way to the middle by then.
    if (FINGER.matches && openedBy && performance.now() - openedBy[2] < LIGHTBOX_OPEN_MS && Math.hypot(event.clientX - openedBy[0], event.clientY - openedBy[1]) <= TAP_TWICE_PX) return
    closeLightbox()
    pressedAt = [event.clientX, event.clientY, performance.now()]
  })

  previewImage.addEventListener("click", (event) => {
    event.stopPropagation()
  })

  document.body.appendChild(overlay)
  return overlay
}

// On the page it is as high as the screen, down behind Safari's address bar, but
// never past the page's end, which it would move. The page does not scroll meanwhile.
function placeOverlay() {
  const onPage = besidePage() > 0 && !window.__RED_ENLARGED__?.now
  const top = window.scrollY, end = document.body.getBoundingClientRect().bottom
  overlay.toggleAttribute("data-on-page", onPage)
  overlay.style.top = onPage ? `${top}px` : ""
  overlay.style.height = onPage ? `${Math.max(window.innerHeight, Math.min(downTheScreen(), end))}px` : ""
}

function getPreviewTargetRect(naturalWidth, naturalHeight) {
  const marginX = Math.max(18, Math.min(window.innerWidth * 0.03, 48))
  const marginY = Math.max(18, Math.min(window.innerHeight * 0.04, 48))
  const availableWidth = Math.max(1, window.innerWidth - marginX * 2)
  const availableHeight = Math.max(1, window.innerHeight - marginY * 2)
  const scale = Math.min(
    availableWidth / Math.max(1, naturalWidth),
    availableHeight / Math.max(1, naturalHeight),
  )

  const width = Math.max(1, naturalWidth * scale)
  const height = Math.max(1, naturalHeight * scale)
  return {
    left: (window.innerWidth - width) / 2,
    top: (window.innerHeight - height) / 2,
    width,
    height,
  }
}

function setPreviewRect(rect) {
  if (!previewImage) return
  previewImage.style.left = `${rect.left}px`
  previewImage.style.top = `${rect.top}px`
  previewImage.style.width = `${rect.width}px`
  previewImage.style.height = `${rect.height}px`
}

function transformBetweenRects(fromRect, toRect) {
  const fromCenterX = fromRect.left + fromRect.width / 2
  const fromCenterY = fromRect.top + fromRect.height / 2
  const toCenterX = toRect.left + toRect.width / 2
  const toCenterY = toRect.top + toRect.height / 2
  const scaleX = Math.max(0.0001, fromRect.width / Math.max(1, toRect.width))
  const scaleY = Math.max(0.0001, fromRect.height / Math.max(1, toRect.height))
  return `translate3d(${fromCenterX - toCenterX}px, ${fromCenterY - toCenterY}px, 0) scale(${scaleX}, ${scaleY})`
}

function lockArticleScroll() {
  previousHtmlOverflow = document.documentElement.style.overflow
  previousBodyOverflow = document.body.style.overflow
  document.documentElement.style.overflow = "hidden"
  // Not hidden as well: both of them, and the body is a scroller of its own, in which nothing is
  // pinned any more. The header and the open bar were gone in one frame, on every device.
  document.body.style.overflow = "visible"
}

function restoreArticleScroll() {
  document.documentElement.style.overflow = previousHtmlOverflow
  document.body.style.overflow = previousBodyOverflow
}

function hideSourceImage(sourceImage) {
  previousSourceOpacity = sourceImage.style.opacity
  sourceImage.style.opacity = "0"
}

function restoreSourceImage(sourceImage = activeSourceImage) {
  if (!(sourceImage instanceof HTMLImageElement)) return
  sourceImage.style.opacity = previousSourceOpacity
  previousSourceOpacity = ""
}

function openLightbox(sourceImage) {
  const root = ensureOverlay()
  const source = sourceImage.currentSrc || sourceImage.src
  if (!source || !previewImage) return
  // The second press of two, before the first has laid the picture over the page. (Opened twice, the
  // page was held for good, and the picture gone from the article.)
  if (!root.hidden && !isClosing) return

  // The last one is still on its way back: that ends here. Otherwise the page's being held, for
  // that picture, was taken for how it had been, and it was held for good.
  // (Not hidden for that: the paper turns round from where it is.)
  if (isClosing) { finishClose(null, activeSourceImage); root.hidden = false }
  pressedAt = null
  clearTimeout(closeTimer)
  cancelAnimationFrame(animationFrame)

  activeSourceImage = sourceImage
  usesPlateField = Boolean(sourceImage.closest(PLATE_FIELD_SELECTOR)) && holdPlateField(sourceImage)
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

  const sourceRect = sourceImage.getBoundingClientRect()
  const naturalWidth = sourceImage.naturalWidth || Math.max(1, sourceRect.width)
  const naturalHeight = sourceImage.naturalHeight || Math.max(1, sourceRect.height)
  activeTargetRect = getPreviewTargetRect(naturalWidth, naturalHeight)

  previewImage.alt = sourceImage.alt || "Project image preview"
  previewImage.src = source
  previewImage.style.transition = "none"
  setPreviewRect(activeTargetRect)
  previewImage.style.transform = prefersReducedMotion()
    ? "none"
    : transformBetweenRects(sourceRect, activeTargetRect)
  fittedWidth = document.documentElement.clientWidth

  root.classList.remove(LIGHTBOX_OPEN_CLASS)
  root.classList.toggle(`${LIGHTBOX_CLASS}--${FIELD_MODIFIER}`, usesPlateField)
  placeOverlay()
  root.hidden = false
  lockArticleScroll()
  hideSourceImage(sourceImage)

  if (prefersReducedMotion()) {
    root.classList.add(LIGHTBOX_OPEN_CLASS)
    previewImage.style.transform = "none"
    root.focus({ preventScroll: true })
    return
  }

  animationFrame = requestAnimationFrame(() => {
    animationFrame = requestAnimationFrame(() => {
      if (!overlay || overlay.hidden || isClosing) return
      previewImage.style.transition = `transform ${LIGHTBOX_OPEN_MS}ms ${LIGHTBOX_EASE}`
      root.classList.add(LIGHTBOX_OPEN_CLASS)
      previewImage.style.transform = "none"
      root.focus({ preventScroll: true })
    })
  })
}

function finishClose(focusTarget, sourceImage) {
  if (!overlay || !previewImage) return
  overlay.hidden = true
  overlay.classList.remove(LIGHTBOX_OPEN_CLASS)
  overlay.classList.remove(`${LIGHTBOX_CLASS}--${FIELD_MODIFIER}`)
  usesPlateField = false
  previewImage.removeAttribute("src")
  previewImage.style.removeProperty("left")
  previewImage.style.removeProperty("top")
  previewImage.style.removeProperty("width")
  previewImage.style.removeProperty("height")
  previewImage.style.removeProperty("transform")
  previewImage.style.removeProperty("transition")
  restoreSourceImage(sourceImage)
  restoreArticleScroll()

  activeSourceImage = null
  activeTargetRect = null
  previousFocus = null
  isClosing = false

  if (focusTarget instanceof HTMLElement && focusTarget.isConnected) {
    focusTarget.focus({ preventScroll: true })
  }
}

function closeLightbox() {
  if (!overlay || overlay.hidden || !previewImage || isClosing) return
  isClosing = true
  cancelAnimationFrame(animationFrame)

  const sourceImage = activeSourceImage
  const focusTarget = sourceImage || previousFocus
  const reducedMotion = prefersReducedMotion()

  clearTimeout(closeTimer)

  if (reducedMotion) {
    finishClose(focusTarget, sourceImage)
    return
  }

  const targetRect = activeTargetRect || previewImage.getBoundingClientRect()
  const sourceRect = sourceImage instanceof HTMLImageElement && sourceImage.isConnected
    ? sourceImage.getBoundingClientRect()
    : null

  if (usesPlateField) releasePlateField()

  previewImage.style.transition = `transform ${LIGHTBOX_CLOSE_MS}ms ${LIGHTBOX_EASE}`
  overlay.classList.remove(LIGHTBOX_OPEN_CLASS)
  previewImage.style.transform = sourceRect
    ? transformBetweenRects(sourceRect, targetRect)
    : "scale(0.97)"

  closeTimer = window.setTimeout(() => {
    finishClose(focusTarget, sourceImage)
  }, LIGHTBOX_CLOSE_MS)
}

function isEligibleProjectImage(image) {
  if (!(image instanceof HTMLImageElement)) return false
  if (!image.closest(PROJECT_BODY_SELECTOR)) return false
  if (image.closest(`.${LIGHTBOX_CLASS}`)) return false
  if (image.dataset.lightboxDisabled === "true") return false
  // A page map opens its own pages (page-map.js).
  if (image.closest(".page-map-sheet, .page-map-large")) return false
  if (image.closest("a[href], button, [role=\"button\"]")) return false
  return true
}

document.addEventListener("click", (event) => {
  if (event.button !== 0) return
  const target = event.target
  if (!(target instanceof Element)) return
  const image = target.closest("img")
  if (!isEligibleProjectImage(image)) return

  event.preventDefault()
  openedBy = [event.clientX, event.clientY, performance.now()]
  openLightbox(image)
})

// On its way back a picture lets a press through, so that the next one can be opened. But the second
// press of two beside it is not meant for what lies there: on the bar, that closed the whole project,
// with a mouse as well. (With that a picture that lies there opens, as it always did.)
// (On the window, before the site's own links hear of it: main.js, handleRouteLinkClick.)
// The picture may be gone by then, without motion at once: the second press comes all the same.
//
// And of two on a picture the second may go down before there is paper over the page, and be let go on
// that (within 30ms, in Safari). The browser gives such a click to the page, and one beside the project
// closes it.
window.addEventListener("click", (event) => {
  const { target, clientX, clientY } = event
  const again = pressedAt && (isClosing || performance.now() - pressedAt[2] < PRESS_TWICE_MS) &&
    Math.hypot(clientX - pressedAt[0], clientY - pressedAt[1]) <= TAP_TWICE_PX &&
    (FINGER.matches || !(target instanceof Element && isEligibleProjectImage(target.closest("img"))))
  const astray = event.detail > 0 && overlay && !overlay.hidden && !isClosing && !overlay.contains(target)
  if (!again && !astray) return
  event.preventDefault()
  event.stopPropagation()
}, { capture: true })

// Capture, because Escape also closes the drawer this preview was opened from,
// and the drawer's listener is registered first. The topmost surface answers.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && overlay && !overlay.hidden) {
    event.preventDefault()
    event.stopPropagation()
    closeLightbox()
  }
}, { capture: true })

function refit() {
  if (!overlay || overlay.hidden || !previewImage || !activeSourceImage || isClosing) return

  const naturalWidth = activeSourceImage.naturalWidth || previewImage.naturalWidth
  const naturalHeight = activeSourceImage.naturalHeight || previewImage.naturalHeight
  if (!naturalWidth || !naturalHeight) return

  fittedWidth = document.documentElement.clientWidth
  placeOverlay()
  activeTargetRect = getPreviewTargetRect(naturalWidth, naturalHeight)
  previewImage.style.transition = "none"
  previewImage.style.transform = "none"
  setPreviewRect(activeTargetRect)
}

window.addEventListener("resize", refit, { passive: true })
// A phone that is folded gives the page its new width first and says so 0.7 s later. And for a
// moment after that the page is moved, to keep the reader's place (main.js, holdReadingPlace): an
// overlay that lies on the page goes with it, in the same frame.
new ResizeObserver(() => { if (document.documentElement.clientWidth !== fittedWidth) refit() }).observe(document.documentElement)
for (const moved of ["scroll", "red:page-moved"]) window.addEventListener(moved, () => { if (overlay && !overlay.hidden && overlay.hasAttribute("data-on-page")) placeOverlay() }, { passive: true })

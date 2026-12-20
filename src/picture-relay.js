// A project's own logo motion, played on its picture when its card opens.
//
// FRONTROOMSSS (Red, 2026-12-19): the game's title relay, ported from
// FrontRooms3DGame.UpdateLogoMotion ("historical 11:53 title motion") with the
// game's own constants. The complete wordmark arrives with the bar showing a
// single final S; once the bar has landed, the two afterimage S forms relay
// out from under that S: the near one first, the far one leaving the near
// one's moving position while it is still on its final approach, so the two
// overlap in motion instead of handing off. Painter order is the game's: the
// far S, then the near S, then the solid wordmark, so the grey forms never
// wash over the final S where their paths overlap. Each S keeps its own SVG
// gradient (userSpaceOnUse, so it travels with its path).
//
// The picture stays the site's <img> throughout, so every other system that
// reads it (the push snapshots, the fold, the dither surfaces) sees an
// ordinary picture. Only its source changes: the wordmark-only lockup from the
// open until the relay starts, the complete lockup again on the frame the
// relay lands. The relay itself is an SVG drawn under the <img>, on the same
// viewBox and the same contain fit, so its last frame is the complete lockup.

const SVG_NS = "http://www.w3.org/2000/svg"
// FrontRoomsRoomStream.DoorOpenSeconds: the game runs the relay on the first
// door's opening, 0.9 s.
const RELAY_MS = 900
// LogoS1SettleAt / LogoS2StartAt, and the far S's fade-in span.
const NEAR_SETTLE = 0.58
const FAR_START = 0.5
const FAR_FADE = 0.12
// Lockup units (the 965 x 192 viewBox). Both S forms start under the final
// solid S (x 798, the game's VectorLogoImage left) and settle on the lockup's
// own positions, so the last frame is the static lockup exactly.
const ORIGIN_X = 798
const NEAR_X = 841.734
const FAR_X = 879.734

const relays = new WeakMap()
const sources = new Map()

const clamp01 = (value) => Math.min(1, Math.max(0, value))
const smooth = (t) => t * t * (3 - 2 * t)

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
}

// Decode both lockups once and keep the complete lockup's paths: the relay
// draws its two S forms from the very file the static picture shows.
function loadSource(card) {
  const lockup = card?.dataset.pictureRelayLockup
  const wordmark = card?.dataset.pictureRelayWordmark
  if (!lockup || !wordmark) return null
  const key = `${lockup}|${wordmark}`
  if (sources.has(key)) return sources.get(key)
  const entry = { ready: false, lockup, wordmark, far: null, near: null, defs: null }
  sources.set(key, entry)
  const decode = (url) => {
    const image = new Image()
    image.decoding = "async"
    image.src = url
    entry.keep = [...(entry.keep || []), image]
    return image.decode()
  }
  Promise.all([
    fetch(lockup).then((response) => response.text()),
    decode(lockup),
    decode(wordmark),
  ]).then(([text]) => {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml")
    const paths = [...doc.querySelectorAll("path")]
    // The lockup paints the far S, the near S, then the solid wordmark.
    const gradientPaths = paths.filter((path) => /^url\(/.test(path.getAttribute("fill") || ""))
    if (gradientPaths.length < 2) return
    entry.far = gradientPaths[0]
    entry.near = gradientPaths[1]
    entry.defs = doc.querySelector("defs")
    // The picture may widen the lockup's viewBox to set its size in the box;
    // the relay draws on the very same viewBox (path units are unchanged).
    entry.viewBox = doc.documentElement.getAttribute("viewBox") || "0 0 965 192"
    entry.ready = true
  }).catch(() => {})
  return entry
}

export function preloadPictureRelays(root = document) {
  root.querySelectorAll?.("[data-picture-relay]").forEach((card) => loadSource(card))
}

function pictureOf(card) {
  return card?.querySelector(".project-media > img") || null
}

/**
 * Before the opening push copies the bar: show the wordmark with its single
 * final S, the state the relay starts from. Called after the clicked row has
 * been copied (the row being pushed out keeps the complete lockup).
 */
export function pictureRelayPrepare(card) {
  if (!card?.dataset.pictureRelay || prefersReducedMotion()) return
  const source = loadSource(card)
  const image = pictureOf(card)
  if (!source?.ready || !image) return
  pictureRelayReset(card)
  image.src = source.wordmark
  relays.set(card, { state: "waiting", source, image, frame: 0, overlay: null })
}

/** The bar has landed: relay the two S forms out from under the final S. */
export function pictureRelayPlay(card) {
  const relay = relays.get(card)
  if (!relay || relay.state !== "waiting") return
  const { source, image } = relay
  const media = image.parentElement
  if (!media?.isConnected) {
    pictureRelayReset(card)
    return
  }
  const svg = document.createElementNS(SVG_NS, "svg")
  svg.setAttribute("class", "picture-relay")
  svg.setAttribute("viewBox", source.viewBox)
  svg.setAttribute("aria-hidden", "true")
  svg.setAttribute("focusable", "false")
  if (source.defs) svg.appendChild(document.importNode(source.defs, true))
  const far = document.importNode(source.far, true)
  const near = document.importNode(source.near, true)
  svg.append(far, near)
  // Under the picture: the <img> carries the solid wordmark and is painted
  // after its earlier sibling.
  media.insertBefore(svg, image)
  relay.overlay = svg
  relay.far = far
  relay.near = near
  relay.state = "playing"
  relay.start = 0

  const place = () => {
    // The relay shares the picture's box and fit, so the bitmap and the SVG
    // land on the same pixels however the bar is folded or resized.
    const style = getComputedStyle(image)
    const [x = "50%", y = "50%"] = style.objectPosition.split(" ")
    const align = (value, axis) => {
      const ratio = value.endsWith("%") ? Number.parseFloat(value) / 100 : 0.5
      return `${axis}${ratio <= 0.25 ? "Min" : ratio >= 0.75 ? "Max" : "Mid"}`
    }
    svg.setAttribute("preserveAspectRatio", `${align(x, "x")}${align(y, "Y")} meet`)
    svg.style.left = `${image.offsetLeft}px`
    svg.style.top = `${image.offsetTop}px`
    svg.style.width = `${image.offsetWidth}px`
    svg.style.height = `${image.offsetHeight}px`
  }

  const draw = (clock) => {
    // Near S: smoothstep over the first 58 % of the clock.
    const nearT = smooth(clamp01(clock / NEAR_SETTLE))
    const nearX = ORIGIN_X + (NEAR_X - ORIGIN_X) * nearT
    // Far S: rides with the near S until 50 %, then pushes on from the near
    // S's position at that moment, fading in over 12 % of the clock.
    const farFromX = ORIGIN_X + (NEAR_X - ORIGIN_X) * smooth(clamp01(FAR_START / NEAR_SETTLE))
    const farT = smooth(clamp01((clock - FAR_START) / (1 - FAR_START)))
    const farX = clock < FAR_START ? nearX : farFromX + (FAR_X - farFromX) * farT
    near.setAttribute("transform", `translate(${(nearX - NEAR_X).toFixed(3)} 0)`)
    far.setAttribute("transform", `translate(${(farX - FAR_X).toFixed(3)} 0)`)
    near.setAttribute("opacity", clock > 0 ? "1" : "0")
    far.setAttribute("opacity", clamp01((clock - FAR_START) / FAR_FADE).toFixed(3))
  }

  const tick = (time) => {
    if (relays.get(card) !== relay || relay.state !== "playing") return
    if (!relay.start) relay.start = time
    const clock = clamp01((time - relay.start) / RELAY_MS)
    place()
    draw(clock)
    if (clock >= 1) {
      finish(card)
      return
    }
    relay.frame = requestAnimationFrame(tick)
  }
  place()
  draw(0)
  relay.frame = requestAnimationFrame(tick)
  // A folding bar resizes the picture after this frame's tick has read it.
  // Observed sizes are delivered after layout and before paint, so the overlay
  // never shows the previous frame's box.
  if (typeof ResizeObserver === "function") {
    relay.follow = new ResizeObserver(place)
    relay.follow.observe(image)
  }
}

// The relay's last frame is the complete lockup: hand the picture back to it
// in the same frame the SVG leaves (both decoded, so the swap is immediate).
function finish(card) {
  const relay = relays.get(card)
  if (!relay) return
  if (relay.frame) cancelAnimationFrame(relay.frame)
  relay.frame = 0
  relay.follow?.disconnect()
  relay.image.src = relay.source.lockup
  relay.overlay?.remove()
  relays.delete(card)
}

/**
 * Leave the relay at once (the bar closes, switches or is torn down): the
 * picture is the complete lockup again before anything copies it.
 */
export function pictureRelayReset(card) {
  if (!relays.has(card)) return
  finish(card)
}

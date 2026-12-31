// What is printed on a project's bar, and how it comes up once the bar's ground
// is there (project-bar-motion.js). Everything comes up where it belongs: the
// picture in the picture's place, each line of type in its own line.
//
// OPTIONS FOR RED TO CHOOSE FROM (2026-12-22): ?reveal=cut | fade | rise | wipe
// | stay | typed on the address. One of them stays, the others go.

const clamp = (value) => Math.min(1, Math.max(0, value))
const lerp = (from, to, t) => from + (to - from) * t
const outCubic = (t) => 1 - (1 - clamp(t)) ** 3
const outExpo = (t) => t >= 1 ? 1 : 1 - 2 ** (-10 * clamp(t))
const inOut = (t) => { const x = clamp(t); return x * x * (3 - 2 * x) }

// Times in ms. `turn`: share of the ground's way after which the print begins.
// There are none for the way out: what goes takes as long as it took to come
// (Red, 2026-12-29: 「速度上应该是一致的」; it took 130ms until then).
const WAYS = {
  // The ground's own hard edge again, but only across each thing itself.
  wipe: { turn: 0.84, picture: 300, title: 40, lines: 60, step: 28, line: 210 },
  // Each line comes up from behind its own foot, the picture from its lower edge.
  rise: { turn: 0.84, picture: 360, title: 40, lines: 70, step: 36, line: 320 },
  // The picture that was clicked stays where it is; the ground passes under it.
  stay: { turn: 0.8, picture: 0, title: 0, lines: 30, step: 28, line: 210 },
  // No motion of its own: one thing after the other is there. Eight frames
  // from the picture to the last of the small type.
  cut: { turn: 0.92, picture: 0, title: 50, lines: 100, step: 17, line: 0 },
  // In its place, from nothing to full strength.
  fade: { turn: 0.84, picture: 260, title: 30, lines: 60, step: 0, line: 260 },
  // The picture as in `wipe`, the small type from the site's typewriter.
  typed: { turn: 0.84, picture: 300, title: 40, lines: 60, step: 0, line: 0 },
}

// Read once: opening an article changes the address.
const asked = new URLSearchParams(window.location.search).get("reveal")

export function projectBarWay() {
  return WAYS[asked] ? asked : "wipe"
}

// The picture as it is painted: the whole bitmap, and the window it is seen
// through (a cover fit crops it), both on screen.
export function paintedPicture(image) {
  const box = image?.getClientRects()[0]
  if (!box || !(box.width > 1) || !(box.height > 1)) return null
  const style = getComputedStyle(image)
  const { naturalWidth, naturalHeight } = image
  const window = { x: box.left, y: box.top, w: box.width, h: box.height }
  if (!naturalWidth || !naturalHeight || !/^(contain|cover)$/.test(style.objectFit)) return { bitmap: window, window }
  const cover = style.objectFit === "cover"
  const scale = (cover ? Math.max : Math.min)(box.width / naturalWidth, box.height / naturalHeight)
  const w = naturalWidth * scale
  const h = naturalHeight * scale
  const [px = "50%", py = "50%"] = style.objectPosition.split(" ")
  const offset = (value, room) => value.endsWith("%") ? room * Number.parseFloat(value) / 100 : Number.parseFloat(value) || 0
  const bitmap = { x: box.left + offset(px, box.width - w), y: box.top + offset(py, box.height - h), w, h }
  return { bitmap, window: cover ? window : bitmap }
}

// Every line of the bar's type as a piece of its own, set exactly where it
// stands. `restore()` puts the plain text back.
function splitLines(bar, only) {
  const blocks = [
    ["title", bar.querySelector(".project-preview-head > h2:not(.has-project-logo)")],
    ["small", bar.querySelector(".project-preview-meta-subtitle")],
    ["small", bar.querySelector(".project-preview-meta-date")],
    ["small", bar.querySelector(".project-preview-summary")],
  ]
  const lines = []
  const restores = []
  for (const [kind, block] of blocks) {
    if (only && kind !== only) continue
    const text = block?.textContent
    if (!text?.trim() || !block.getClientRects()[0]?.height) continue
    // (Not what has been wiped off already: sayTapHint, main.js.)
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, (node) => node.parentElement.closest("[data-away]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    const range = document.createRange()
    const rows = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (let at = 0; at < node.length; at += 1) {
        range.setStart(node, at)
        range.setEnd(node, at + 1)
        const rect = range.getClientRects()[0]
        const row = rows.at(-1)
        if (row && (!rect || !rect.width || Math.abs(rect.top - row.top) < rect.height / 2)) row.text += node.data[at]
        else rows.push({ top: rect?.top ?? 0, text: node.data[at] })
      }
    }
    const before = [...block.childNodes]
    const pieces = rows.map(({ text: words }) => {
      const line = document.createElement("span")
      const inner = document.createElement("span")
      line.className = "project-bar-line"
      inner.textContent = words.trim()
      line.append(inner)
      lines.push({ kind, line, inner })
      return line
    })
    block.replaceChildren(...pieces)
    restores.push(() => block.replaceChildren(...before))
  }
  return { lines, restore: () => restores.splice(0).forEach((put) => put()) }
}

const setClip = (element, value) => element.style.setProperty("clip-path", value, "important")
// How much of an element its own clip already covers from the right: the logo of a
// bar that leaves while it is being uncovered (wipePart, project-bar-parts.js).
const coveredShare = (element) => {
  const clip = getComputedStyle(element).clipPath
  if (clip === "inset(50%)") return 1
  return clamp((Number.parseFloat(/^inset\(\S+ ([\d.]+)%/.exec(clip)?.[1]) || 0) / 100)
}
// Nothing of it: a clip that ends on the picture's edge leaves a hair of it.
const ALL = "inset(50%)"

/**
 * `come(at)`: ms since its turn began, below 0 nothing is there yet; answers
 * whether all of it has arrived.
 * `leave(at)`: ms since the bar began to go. `from(groundMs)`: when its turn
 * comes; `away(groundMs)`: when the ground follows on the way out. The two are
 * under way together for as long as they were when the bar came.
 */
export function projectBarPrint(bar, side, { way = projectBarWay(), picture, type } = {}) {
  const time = WAYS[way]
  const leaving = Math.max(time.picture, time.line)
  const image = bar.querySelector(".project-media > img")
  // The mini bar's logo (a bar may come in folded, and leave folded).
  const logo = bar.querySelector(".project-preview-logo")
  let set = null
  let begun = false
  let shownPicture = false
  let covered = 0

  // Uncovered by a hard edge that comes `from` one side: `share` still covered.
  // `edge` and `width`: what is drawn begins there and is so wide, as shares of
  // the element, seen from that side.
  const wipe = (element, share, { from = "left", edge = 0, width = 1 } = {}) => {
    if (share >= 1) {
      setClip(element, ALL)
      return
    }
    const covered = `${(100 * (1 - edge - width * (1 - share))).toFixed(3)}%`
    setClip(element, from === "right" ? `inset(-20% -2% -20% ${covered})` : `inset(-20% ${covered} -20% -2%)`)
  }
  const drawPicture = (share) => {
    if (!image) return
    if (way === "rise") {
      setClip(image, share >= 1 ? ALL : `inset(${(100 * share).toFixed(3)}% 0 0 0)`)
      image.style.setProperty("translate", `0 ${(24 * share).toFixed(2)}px`)
    } else if (way === "cut") image.style.setProperty("visibility", share > 0 ? "hidden" : "visible", "important")
    else if (way === "fade") image.style.setProperty("opacity", (1 - share).toFixed(4), "important")
    else {
      // Across what is drawn, not across an empty margin.
      const box = image.getClientRects()[0]
      const drawn = paintedPicture(image)?.window
      if (!box?.width || !drawn) return
      // From the side the ground came from.
      wipe(image, share, {
        from: side,
        edge: (side === "right" ? box.right - drawn.x - drawn.w : drawn.x - box.left) / box.width,
        width: drawn.w / box.width,
      })
    }
  }
  const drawLine = ({ line, inner }, share) => {
    if (way === "rise") inner.style.setProperty("translate", `0 ${(115 * share).toFixed(2)}%`)
    else if (way === "cut") line.style.setProperty("visibility", share > 0 ? "hidden" : "visible", "important")
    else if (way === "fade") line.style.setProperty("opacity", (1 - share).toFixed(4))
    // In reading direction, whichever side the card is on.
    else wipe(line, share)
  }
  const ease = way === "rise" ? outExpo : outCubic
  const small = () => set.lines.filter((line) => line.kind === "small")
  const title = () => set.lines.filter((line) => line.kind === "title")
  const clear = () => {
    set?.restore()
    set = null
    logo?.style.removeProperty("visibility")
    if (!image) return
    for (const name of ["clip-path", "translate"]) image.style.removeProperty(name)
    if (way === "cut") image.style.removeProperty("visibility")
    if (way === "fade") image.style.removeProperty("opacity")
  }
  return {
    way,
    away: (groundMs) => Math.max(0, leaving - groundMs * (1 - time.turn)),
    from: (groundMs) => groundMs * time.turn,
    come(at) {
      if (at < 0) return false
      if (!begun) {
        begun = true
        bar.setAttribute("data-project-bar-push", "print")
        set = splitLines(bar, way === "typed" ? "title" : null)
        if (way === "typed") type?.()
      }
      logo?.style.setProperty("visibility", at < time.title ? "hidden" : "visible", "important")
      if (way !== "stay") drawPicture(time.picture ? 1 - ease(at / time.picture) : 0)
      if (at >= time.picture && !shownPicture) {
        shownPicture = true
        if (way !== "stay") picture?.()
      }
      title().forEach((line) => drawLine(line, way === "cut" ? Number(at < time.title) : 1 - ease((at - time.title) / Math.max(time.line, time.picture))))
      const lines = small()
      lines.forEach((line, i) => drawLine(line, time.line ? 1 - ease((at - time.lines - i * time.step) / time.line) : Number(at < time.lines + i * time.step)))
      return at >= Math.max(time.picture, title().length ? time.title + Math.max(time.line, time.picture) : 0, lines.length ? time.lines + (lines.length - 1) * time.step + time.line : 0)
    },
    leave(at) {
      if (!begun) {
        begun = true
        set = splitLines(bar)
        if (logo) covered = coveredShare(logo)
      }
      const share = leaving ? inOut(at / leaving) : Number(at > 0)
      if (way !== "stay") drawPicture(share)
      if (logo) wipe(logo, 1 - (1 - share) * (1 - covered))
      set.lines.forEach((line) => drawLine(line, share))
    },
    clear,
  }
}

/**
 * The picture by itself, above everything that moves (for the way in which it
 * stays): it goes straight from where one state paints it to where the other
 * does, which is the same place or close by. `from`: as `paintedPicture`.
 */
export function projectPictureLayer(image, from) {
  const frame = document.createElement("div")
  const copy = image.cloneNode()
  for (const name of ["id", "class", "style", "loading", "sizes"]) copy.removeAttribute(name)
  copy.src = image.currentSrc || image.src
  copy.removeAttribute("srcset")
  frame.className = "project-bar-picture"
  frame.setAttribute("aria-hidden", "true")
  frame.append(copy)
  document.body.append(frame)
  const start = { page: window.scrollY, ...from }
  return {
    // `to`: where it goes, on screen now; `share` of the way done.
    paint(to, share) {
      const lift = start.page - window.scrollY
      const mix = (a, b) => ({ x: lerp(a.x, b.x, share), y: lerp(a.y + lift, b.y, share), w: lerp(a.w, b.w, share), h: lerp(a.h, b.h, share) })
      const view = mix(start.window, to.window)
      const whole = mix(start.bitmap, to.bitmap)
      frame.style.cssText = `left:${(view.x + window.scrollX).toFixed(2)}px;top:${(view.y + window.scrollY).toFixed(2)}px;width:${view.w.toFixed(2)}px;height:${view.h.toFixed(2)}px`
      copy.style.cssText = `left:${(whole.x - view.x).toFixed(2)}px;top:${(whole.y - view.y).toFixed(2)}px;width:${whole.w.toFixed(2)}px;height:${whole.h.toFixed(2)}px`
    },
    remove() { frame.remove() },
  }
}

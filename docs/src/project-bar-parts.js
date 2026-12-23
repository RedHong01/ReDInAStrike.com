// What an open project's bar is made of, for both of its layouts
// (paired-project-bar.js, stacked-project-bar.js): how its parts are found,
// measured at rest, and painted somewhere else.

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
export const lerp = (from, to, t) => from + (to - from) * t
/** How far `t` is on its way through a stretch, 0 to 1. */
export const span = (t, from, to) => clamp((t - from) / (to - from), 0, 1)
/** The same, setting off and arriving softly. */
export const glide = (t, from, to) => {
  const x = span(t, from, to)
  return x * x * (3 - 2 * x)
}

const MOVED = ["media", "title", "logo", "subtitle", "date", "summary"]

export function projectBarParts(card) {
  const find = (selector) => card.querySelector(selector)
  const title = find(".project-preview-head > h2")
  return {
    media: find(".project-media"),
    image: find(".project-media > img"),
    copy: find(".project-preview-copy"),
    title: title?.classList.contains("has-project-logo") ? null : title,
    logo: find(".project-preview-logo"),
    subtitle: find(".project-preview-meta-subtitle"),
    date: find(".project-preview-meta-date"),
    summary: find(".project-preview-summary"),
  }
}

// The bitmap inside its box: a contained picture's letterbox is not part of it.
export function paintedBox(image, box) {
  if (!image?.naturalWidth || !image.naturalHeight) return box
  const scale = Math.min(box.w / image.naturalWidth, box.h / image.naturalHeight)
  const w = image.naturalWidth * scale
  const h = image.naturalHeight * scale
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

// The width of the text as set: a name that had to break is as wide as its
// longest line, not as its box. Asked of the letters alone: while a bar's type
// comes up, every line lies in a box of its own, as wide as the column
// (project-bar-print.js).
export function textWidth(element) {
  if (!element) return 0
  const range = document.createRange()
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let left = Infinity
  let right = -Infinity
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    range.selectNodeContents(node)
    for (const line of range.getClientRects()) {
      if (!(line.width > 0)) continue
      left = Math.min(left, line.left)
      right = Math.max(right, line.right)
    }
  }
  return right > left ? right - left : 0
}

// "x y w h": where the picture itself draws the project's logo, as shares of
// its width and height (`pictureLogo`, where it draws nothing else, and
// `pictureName`, in the project data).
export function pictureRegion(text) {
  const values = (text || "").split(" ").map(Number)
  if (values.length !== 4 || values.some((value) => !Number.isFinite(value))) return null
  const [x, y, w, h] = values
  return w > 0 && h > 0 ? { x, y, w, h } : null
}

/** The name's share of the title logo's height (`titleLogoName`). */
export function logoNameShare(card) {
  return Number.parseFloat(card.style.getPropertyValue("--project-title-logo-name")) || 1
}

/**
 * The width of the catalogue's column, which a bar's picture box, and so its
 * height, follows. On desktop and on wide portrait pages it is narrower while
 * the site header is unfolded, so it can change without the window changing.
 */
export function projectBarColumn(card) {
  return card.closest(".catalog")?.offsetWidth || 0
}

// Read the bar as it rests: a fold in progress is lifted and put back inside
// this one task, so nothing of it is painted. `open`: the bar's height is what
// its contents ask for, and is asked of them too.
export function readAtRest(card, part, read, { open = false } = {}) {
  const held = open ? [[card, "height"]] : []
  for (const name of MOVED) {
    if (part[name]) held.push([part[name], "transform"])
  }
  const saved = held.map(([element, name]) => [element, name, element.style.getPropertyValue(name), element.style.getPropertyPriority(name)])
  if (open) card.style.setProperty("height", "auto", "important")
  held.slice(open ? 1 : 0).forEach(([element, name]) => element.style.setProperty(name, "none", "important"))

  const cardBox = card.getClientRects()[0]
  const local = (element) => {
    const box = element?.getClientRects()[0]
    return box ? { x: box.left - cardBox.left, y: box.top - cardBox.top, w: box.width, h: box.height } : null
  }
  const result = cardBox ? read(cardBox, local) : null
  for (const [element, name, value, priority] of saved) {
    if (value) element.style.setProperty(name, value, priority)
    else element.style.removeProperty(name)
  }
  return result
}

/**
 * Paint a part with its upper left corner at `x`, `y` of the bar, `scale` times
 * its size at rest (`from`: its box there). Inline, origin included: a closing
 * snapshot copies the bar into <body>, out of reach of the catalogue's rules,
 * and must carry the parts where they are.
 */
export function placePart(element, from, x, y, scale) {
  if (!element || !from) return
  element.style.setProperty("transform-origin", "0 0")
  element.style.setProperty(
    "transform",
    `translate(${(x - from.x).toFixed(2)}px, ${(y - from.y).toFixed(2)}px) scale(${scale.toFixed(5)})`,
  )
}

/**
 * The title logo, `scale` times its size in the mini bar (`name`). It grows on
 * its line and is whole at every size: half of one, cut by an edge that cannot
 * be seen, looked like a mistake wherever the scroll stopped.
 */
export function placeLogo(logo, copy, name, x, y, scale) {
  if (!logo) return
  if (!(scale > 0)) {
    logo.style.removeProperty("display")
    return
  }
  logo.style.setProperty("display", "block")
  logo.style.setProperty("width", `${name.w.toFixed(2)}px`)
  logo.style.setProperty("height", `${name.h.toFixed(2)}px`)
  // It lies in the copy's corner, which holds whether or not the copy is itself
  // being carried off by a closing edge.
  placePart(logo, copy, x, y, scale)
}

/** Show only a band of the picture's box: the ground closes in on the rest. */
export function coverPicture(media, box, y, scale, top, bottom) {
  const above = Math.max(0, (top - y) / scale)
  const below = Math.max(0, box.h - (bottom - y) / scale)
  media.style.setProperty("clip-path", `inset(${above.toFixed(2)}px 0px ${below.toFixed(2)}px 0px)`)
}

/** Back to the bar at rest: nothing is left on its parts. */
export function clearProjectBarParts(card) {
  const part = projectBarParts(card)
  for (const name of MOVED) {
    part[name]?.style.removeProperty("transform")
    part[name]?.style.removeProperty("transform-origin")
  }
  part.media?.style.removeProperty("clip-path")
  part.summary?.style.removeProperty("clip-path")
  if (part.logo) {
    for (const name of ["display", "width", "height"]) part.logo.style.removeProperty(name)
  }
}

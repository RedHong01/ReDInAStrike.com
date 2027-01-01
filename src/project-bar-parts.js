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
 * (In whole pixels the last step of that was lost where Chrome scrolls by half ones:
 * the bar stayed a pixel short.)
 */
export function projectBarColumn(card) {
  return Math.round((card.closest(".catalog")?.getClientRects()[0]?.width || 0) * 8) / 8
}

/**
 * Where a bar begins on the page, whose middle its name takes. Not in the window: turned upright, the iPhone Duo has the
 * page 84 px to the right for a moment, and a bar that was measured just then kept its name so far to the left for good.
 */
export const leftOnPage = (cardBox) => cardBox.left - document.documentElement.getClientRects()[0].left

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

/** The title logo, `w` by `h`, `hidden` of it still to come. */
export function placeLogo(logo, copy, { x, y, w, h }, hidden) {
  if (!logo) return
  if (hidden >= 1) {
    logo.style.removeProperty("display")
    return
  }
  // At its real size, not scaled: its edges stay sharp.
  logo.style.setProperty("display", "block")
  logo.style.setProperty("width", `${w.toFixed(2)}px`)
  logo.style.setProperty("height", `${h.toFixed(2)}px`)
  // It lies in the copy's corner, which holds whether or not the copy is itself
  // being carried off by a closing edge.
  placePart(logo, copy, x, y, 1)
  wipePart(logo, hidden)
}

/**
 * The arrangement a bar ends in: the project's name in the middle, subtitle and
 * date in one line under it, all of it about one axis and level with the bar's
 * middle. At `compact` it is the mini bar. In a bar that is higher it is the
 * same, larger: the name leads for as long as there is room for it.
 *
 * `mini`: `compact`, `from` (the bar's height where it is largest), `centre`,
 * `name` (`w`, `h`; `line`: how much of `h` its letters fill) and `gap` and
 * `metaScale` in the mini bar; `lead`, `gapLead`, `metaLead` where it is largest;
 * `meta` (`subtitle` and `date` wide and `h` high as set; `line`), `dateGap`.
 */
export function miniBarAt(mini, bar) {
  const open = clamp((bar - mini.compact) / Math.max(1, mini.from - mini.compact), 0, 1)
  const size = lerp(1, mini.lead, open)
  const name = mini.name ? { w: mini.name.w * size, h: mini.name.h * size } : { w: 0, h: 0 }
  const metaScale = lerp(mini.metaScale, mini.metaLead, open)
  const metaHeight = mini.meta.h * metaScale
  const nameLine = name.h * (mini.name?.line ?? 1)
  const metaLine = metaHeight * mini.meta.line
  const gap = mini.name ? lerp(mini.gap, mini.gapLead, open) : 0
  const top = (bar - nameLine - gap - metaLine) / 2
  // The mini bar itself stands on whole pixels.
  const y = open > 0 ? top : Math.round(top)
  const row = (mini.meta.subtitle + mini.meta.date) * metaScale + (mini.meta.date ? mini.dateGap : 0)
  const x = mini.centre - row / 2
  return {
    size,
    name: { ...name, x: mini.centre - name.w / 2, y: y - (name.h - nameLine) / 2 },
    meta: { x, y: y + nameLine + gap - (metaHeight - metaLine) / 2, scale: metaScale },
  }
}

/**
 * Between two places of a part: `x`, `y` and, where it has one, `scale`. Its size
 * goes with its height on the bar (`along`): that is where parts stand close.
 */
export const between = (from, to, across, along = across) => ({
  x: lerp(from.x, to.x, across),
  y: lerp(from.y, to.y, along),
  scale: lerp(from.scale ?? 1, to.scale ?? 1, along),
})

/**
 * How far the edge itself takes a turn along, when it is so fast that the bar is
 * already lower than where it turns (`at`): the parts have to be where there is
 * room for them.
 */
export const edgeAhead = (at, bar, compact) => span(at - bar, 0, Math.max(1, at - compact))

/**
 * What the clock and the edge have each done of one way, together. The larger of
 * the two would not do: a part the edge has taken half way stood still there until
 * the clock had caught up.
 */
export const either = (clock, edge) => 1 - (1 - clock) * (1 - edge)

/**
 * Wipe a part away in its place, by the hard edge it came with
 * (project-bar-print.js): `share` of it is gone. `from`: the side at which the
 * last of it stands. `edge`, `width`: what is drawn begins there and is so wide,
 * as shares of the element, seen from that side.
 */
export function wipePart(element, share, { from = "left", edge = 0, width = 1 } = {}) {
  if (!element) return
  if (!(share > 0)) {
    element.style.removeProperty("clip-path")
    return
  }
  // Nothing of it: a clip that ends on an edge leaves a hair of it.
  if (share >= 1) {
    element.style.setProperty("clip-path", "inset(50%)")
    return
  }
  const covered = `${(100 * (1 - edge - width * (1 - share))).toFixed(3)}%`
  element.style.setProperty("clip-path", from === "right" ? `inset(-20% -2% -20% ${covered})` : `inset(-20% ${covered} -20% -2%)`)
}

/** The picture goes towards the side its card stands on, as it came. */
export function wipePicture(media, box, picture, side, share) {
  wipePart(media, share, {
    from: side,
    edge: (side === "right" ? box.x + box.w - picture.x - picture.w : picture.x - box.x) / box.w,
    width: picture.w / box.w,
  })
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
    for (const name of ["display", "width", "height", "clip-path"]) part.logo.style.removeProperty(name)
  }
}

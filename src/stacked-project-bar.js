// The open project's bar where cards stack in one column (<= 980px, or
// portrait): the enlarged picture on top, the name, the subtitle and date and
// the summary under it (stacked-project-bar.css), and how that bar folds into
// the mini bar (Red, 2026-12-19: it must pin and shrink here too, and the
// picture must never just vanish).
//
// One layout, moved, never re-laid-out. The stack stays laid out as it rests
// for the bar's whole life, as a first-click preview and as an open article's
// lead alike. Folding only shortens the card, and paints each part somewhere
// on the straight way between its place at rest and its place in the mini bar.
// Every position is a function of the bar's height, and the height is a
// function of the scroll, so there is no threshold, no timed step and nothing
// that keeps moving once the scroll has stopped; scrolling back retraces it.
//
// The fold has two stretches. First the bar's lower edge rises over the
// summary. Then the edge carries the subtitle and the name up with it and the
// picture gives way between them and the header: a picture that is the
// project's logo lands as the mini bar's logo; any other picture is squeezed
// out, and where the project has a title logo, that logo is uncovered under
// the picture's retreating lower edge.

const STACKED_QUERY = "(max-width: 980px), (orientation: portrait)"
const stackedMedia = window.matchMedia?.(STACKED_QUERY) || null

/** Cards stack in one column, so the open bar is a stack and pins by itself. */
export function isStackedProjectBar() {
  return Boolean(stackedMedia?.matches)
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const lerp = (from, to, t) => from + (to - from) * t
const span = (t, from, to) => clamp((t - from) / (to - from), 0, 1)

// From here on (share of the second stretch) a squeezed picture yields its
// place to the title logo.
const LOGO_REVEAL_FROM = 0.7
// A date that sits on its own line at rest first slides past the end of the
// subtitle, then up beside it, so the two lines never cross.
const DATE_SLIDE_UNTIL = 0.6

function parts(card) {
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
function paintedBox(image, box) {
  if (!image?.naturalWidth || !image.naturalHeight) return box
  const scale = Math.min(box.w / image.naturalWidth, box.h / image.naturalHeight)
  const w = image.naturalWidth * scale
  const h = image.naturalHeight * scale
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

// "x y w h": where the picture itself draws the project's logo, as shares of
// its width and height (`pictureLogo` in the project data).
function pictureLogoRegion(card) {
  const values = (card.dataset.pictureLogo || "").split(" ").map(Number)
  if (values.length !== 4 || values.some((value) => !Number.isFinite(value))) return null
  const [x, y, w, h] = values
  return w > 0 && h > 0 ? { x, y, w, h } : null
}

// Logos carry the same visual weight, not the same height: a two-line mark
// set to the height of a one-line wordmark reads half its size.
function miniLogoSize(aspect, phone, available) {
  const area = phone ? 3000 : 3600
  let h = clamp(Math.sqrt(area / aspect), phone ? 16 : 18, phone ? 36 : 42)
  let w = h * aspect
  if (w > available) { w = available; h = w / aspect }
  return { w, h }
}

const MOVED = ["media", "title", "logo", "subtitle", "date"]

/**
 * Measure the bar at rest and lay out the mini bar it folds into. Reads only:
 * a fold in progress is lifted and put back inside this one task. Returns null
 * while the bar cannot be measured (hidden, no picture).
 */
export function planStackedProjectBar(card, compactHeightFor) {
  const part = parts(card)
  if (!part.media || !part.image || !part.copy || !part.subtitle) return null

  const held = [[card, "height"]]
  for (const name of MOVED) {
    if (part[name]) held.push([part[name], "transform"])
  }
  const saved = held.map(([element, name]) => [element, name, element.style.getPropertyValue(name), element.style.getPropertyPriority(name)])
  card.style.setProperty("height", "auto", "important")
  held.slice(1).forEach(([element, name]) => element.style.setProperty(name, "none", "important"))

  const cardBox = card.getClientRects()[0]
  const local = (element) => {
    const box = element?.getClientRects()[0]
    return box ? { x: box.left - cardBox.left, y: box.top - cardBox.top, w: box.width, h: box.height } : null
  }
  const rest = cardBox && {
    height: cardBox.height,
    media: local(part.media),
    image: local(part.image),
    copy: local(part.copy),
    title: local(part.title),
    subtitle: local(part.subtitle),
    date: local(part.date),
    summary: local(part.summary),
    metaSize: parseFloat(getComputedStyle(part.subtitle).fontSize) || 13,
    titleSize: part.title ? parseFloat(getComputedStyle(part.title).fontSize) || 34 : 0,
  }
  for (const [element, name, value, priority] of saved) {
    if (value) element.style.setProperty(name, value, priority)
    else element.style.removeProperty(name)
  }
  if (!rest || !(rest.height > 1) || !(rest.image?.h > 1) || !rest.subtitle) return null

  const viewport = document.documentElement.clientWidth
  const centre = viewport / 2 - cardBox.left
  const phone = window.innerWidth < 560
  const compact = compactHeightFor(rest.height)
  const picture = paintedBox(part.image, rest.image)
  const date = rest.date?.w > 0 ? rest.date : null
  const metaBottom = Math.max(rest.subtitle.y + rest.subtitle.h, date ? date.y + date.h : 0)
  // The edge stops over the summary's first line, and from there on carries
  // the type.
  const foldFrom = rest.summary?.h > 0 && rest.summary.y > metaBottom
    ? Math.min(rest.height, rest.summary.y)
    : rest.height

  // The mini bar: the name or logo over one line of subtitle and date.
  const available = viewport - 2 * clamp(viewport * 0.03, 12, 24)
  const metaGap = phone ? 8 : 12
  const metaWidth = rest.subtitle.w + (date ? date.w : 0)
  const metaScale = Math.min(
    (phone ? 10.5 : 11.5) / rest.metaSize,
    (available - (date ? metaGap : 0)) / Math.max(1, metaWidth),
    1,
  )
  const metaHeight = rest.subtitle.h * metaScale
  const region = pictureLogoRegion(card)
  let name = null
  if (region) {
    const aspect = (picture.w * region.w) / (picture.h * region.h)
    name = miniLogoSize(aspect, phone, available)
  } else if (part.logo) {
    const aspect = part.logo.naturalWidth > 0 && part.logo.naturalHeight > 0
      ? part.logo.naturalWidth / part.logo.naturalHeight
      : 3
    name = miniLogoSize(aspect, phone, available)
  } else if (rest.title) {
    const scale = Math.min((phone ? 26 : 30) / rest.titleSize, available / Math.max(1, rest.title.w), 1)
    name = { w: rest.title.w * scale, h: rest.title.h * scale, scale }
  }
  const nameGap = name ? (phone ? 4 : 5) : 0
  const blockHeight = (name ? name.h : 0) + nameGap + metaHeight
  const blockTop = (compact - blockHeight) / 2
  const metaTop = blockTop + (name ? name.h : 0) + nameGap
  const rowWidth = metaWidth * metaScale + (date ? metaGap : 0)
  const rowLeft = centre - rowWidth / 2
  return {
    width: window.innerWidth,
    height: rest.height,
    compact,
    foldFrom,
    centre,
    media: rest.media,
    copy: rest.copy,
    picture,
    region,
    name,
    nameTop: blockTop,
    nameGap,
    title: rest.title,
    subtitle: rest.subtitle,
    subtitleTo: { x: rowLeft, y: metaTop, scale: metaScale },
    date,
    dateTo: date && { x: rowLeft + rest.subtitle.w * metaScale + metaGap, y: metaTop, scale: metaScale },
    dateWrapped: Boolean(date && date.y > rest.subtitle.y + rest.subtitle.h * 0.5),
  }
}

// Inline, origin included: a closing snapshot copies the bar into <body>, out
// of reach of the catalogue's rules, and must carry the parts where they are.
const place = (element, from, x, y, scale) => {
  if (!element) return
  element.style.setProperty("transform-origin", "0 0")
  element.style.setProperty(
    "transform",
    `translate(${(x - from.x).toFixed(2)}px, ${(y - from.y).toFixed(2)}px) scale(${scale.toFixed(5)})`,
  )
}

/** Paint the bar's parts for the height its edge has reached. */
export function paintStackedProjectBar(card, plan, height) {
  const part = parts(card)
  const travel = Math.max(1, plan.foldFrom - plan.compact)
  const t = clamp((plan.foldFrom - height) / travel, 0, 1)
  if (t <= 0) {
    clearStackedProjectBar(card)
    return
  }

  const metaY = lerp(plan.subtitle.y, plan.subtitleTo.y, t)
  const metaScale = lerp(1, plan.subtitleTo.scale, t)
  place(part.subtitle, plan.subtitle, lerp(plan.subtitle.x, plan.subtitleTo.x, t), metaY, metaScale)
  if (plan.date) {
    const across = plan.dateWrapped ? span(t, 0, DATE_SLIDE_UNTIL) : t
    const up = plan.dateWrapped ? span(t, DATE_SLIDE_UNTIL, 1) : t
    place(
      part.date,
      plan.date,
      lerp(plan.date.x, plan.dateTo.x, across),
      metaY + lerp(plan.date.y - plan.subtitle.y, 0, up) * metaScale,
      metaScale,
    )
  }

  const pictureBottom = plan.picture.y + plan.picture.h
  const squeezeTo = Math.max(0, plan.nameTop - (plan.region ? 0 : 6))
  let picture
  let logoShown = 0
  if (plan.region) {
    // The picture is the logo: its drawn logo lands on the mini bar's.
    const scale = plan.name.w / (plan.picture.w * plan.region.w)
    const to = {
      x: plan.centre - plan.name.w / 2 - plan.picture.w * plan.region.x * scale,
      y: plan.nameTop - plan.picture.h * plan.region.y * scale,
    }
    picture = { x: lerp(plan.picture.x, to.x, t), y: lerp(plan.picture.y, to.y, t), scale: lerp(1, scale, t) }
  } else {
    let lower
    if (plan.title && plan.name) {
      const titleY = lerp(plan.title.y, plan.nameTop, t)
      place(part.title, plan.title, lerp(plan.title.x, plan.centre - plan.name.w / 2, t), titleY, lerp(1, plan.name.scale, t))
      lower = titleY - lerp(plan.title.y - pictureBottom, 6, t)
    } else {
      const gap = lerp(plan.subtitle.y - pictureBottom, plan.nameGap, span(t, 0, LOGO_REVEAL_FROM))
      // The logo lies under the picture and shows below its lower edge.
      const uncovered = plan.name ? span(t, LOGO_REVEAL_FROM, 1) * (plan.name.h + 6) : 0
      logoShown = plan.name ? clamp(uncovered / plan.name.h, 0, 1) : 0
      lower = metaY - gap - uncovered
    }
    const upper = lerp(plan.picture.y, squeezeTo, t)
    const scale = clamp((lower - upper) / plan.picture.h, 0, 1)
    picture = { x: plan.centre - (plan.picture.w * scale) / 2, y: upper, scale }
  }
  // The whole media box moves, so whatever else is drawn on the picture (its
  // own opening motion, a canvas) stays on it.
  place(
    part.media,
    plan.media,
    picture.x - (plan.picture.x - plan.media.x) * picture.scale,
    picture.y - (plan.picture.y - plan.media.y) * picture.scale,
    picture.scale,
  )

  if (part.logo) {
    const shown = !plan.region && plan.name && logoShown > 0
    if (shown) part.logo.style.setProperty("display", "block")
    else part.logo.style.removeProperty("display")
    if (shown) {
      part.logo.style.setProperty("transform-origin", "0 0")
      part.logo.style.setProperty("width", `${plan.name.w.toFixed(2)}px`)
      part.logo.style.setProperty("height", `${plan.name.h.toFixed(2)}px`)
      part.logo.style.setProperty("clip-path", `inset(${((1 - logoShown) * 100).toFixed(2)}% 0 0 0)`)
      // Placed from the copy's corner, which holds whether or not the copy is
      // itself being carried off by a closing edge.
      const x = plan.centre - plan.name.w / 2 - plan.copy.x
      const y = metaY - plan.nameGap - plan.name.h - plan.copy.y
      part.logo.style.setProperty("transform", `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`)
    }
  }
}

/** Back to the bar at rest: nothing is left on its parts. */
export function clearStackedProjectBar(card) {
  const part = parts(card)
  for (const name of MOVED) {
    part[name]?.style.removeProperty("transform")
    part[name]?.style.removeProperty("transform-origin")
  }
  if (part.logo) {
    for (const name of ["display", "width", "height", "clip-path"]) part.logo.style.removeProperty(name)
  }
}

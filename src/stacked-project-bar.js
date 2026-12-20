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
// out. Where the picture draws the project's name on plain ground, that name
// goes to its place in the mini bar, and the rising type covers the rest of
// the picture from below. Any other project with a title logo: the picture is
// squeezed only until it is as wide as that logo. From there on it is pushed up
// under the site header as it is, and the logo comes out from under its lower
// edge.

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
// From here on the ground over a name drawn in the picture closes in on it.
const NAME_CLEAR_FROM = 0.55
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

// The width of the text as set: a name that had to break is as wide as its
// longest line, not as its box.
function textWidth(element) {
  if (!element) return 0
  const range = document.createRange()
  range.selectNodeContents(element)
  const lines = [...range.getClientRects()].filter((line) => line.width > 0)
  return lines.length ? Math.max(...lines.map((line) => line.right)) - Math.min(...lines.map((line) => line.left)) : 0
}

// "x y w h": where the picture itself draws the project's logo, as shares of
// its width and height (`pictureLogo`, where it draws nothing else, and
// `pictureName`, in the project data).
function pictureRegion(text) {
  const values = (text || "").split(" ").map(Number)
  if (values.length !== 4 || values.some((value) => !Number.isFinite(value))) return null
  const [x, y, w, h] = values
  return w > 0 && h > 0 ? { x, y, w, h } : null
}

// Logos carry the same visual weight, not the same height: a two-line mark
// set to the height of a one-line wordmark reads half its size. `share` is how
// much of the logo's height its name takes, where small lines belong to the
// logo too: the name is what carries the weight.
function miniLogoSize(aspect, phone, available, share = 1) {
  const area = (phone ? 3000 : 3600) / share
  let h = clamp(Math.sqrt(area / aspect), phone ? 16 : 18, (phone ? 36 : 42) / share)
  let w = h * aspect
  if (w > available) { w = available; h = w / aspect }
  return { w, h }
}

const MOVED = ["media", "title", "logo", "subtitle", "date"]

/**
 * The width of the catalogue's column, which a bar's picture box, and so its
 * height, follows. On desktop and on wide portrait pages it is narrower while
 * the site header is unfolded, so it can change without the window changing.
 */
export function projectBarColumn(card) {
  return card.closest(".catalog")?.offsetWidth || 0
}

// Read the bar as it rests: a fold in progress is lifted and put back inside
// this one task, so nothing of it is painted.
function readAtRest(card, part, read) {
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
  const result = cardBox ? read(cardBox, local) : null
  for (const [element, name, value, priority] of saved) {
    if (value) element.style.setProperty(name, value, priority)
    else element.style.removeProperty(name)
  }
  return result
}

/**
 * Measure the bar at rest and lay out the mini bar it folds into. Returns null
 * while the bar cannot be measured (hidden, no picture).
 */
export function planStackedProjectBar(card, compactHeightFor) {
  const part = parts(card)
  if (!part.media || !part.image || !part.copy || !part.subtitle) return null

  const rest = readAtRest(card, part, (cardBox, local) => ({
    left: cardBox.left,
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
    titleWidth: textWidth(part.title),
  }))
  if (!rest || !(rest.height > 1) || !(rest.image?.h > 1) || !rest.subtitle) return null

  const viewport = document.documentElement.clientWidth
  const centre = viewport / 2 - rest.left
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
  const drawn = pictureRegion(card.dataset.pictureLogo)
  const region = drawn || pictureRegion(card.dataset.pictureName)
  // The name's share of the logo's height (`titleLogoName`).
  const share = (part.logo && Number.parseFloat(card.style.getPropertyValue("--project-title-logo-name"))) || 1
  let name = null
  if (region) {
    const aspect = (picture.w * region.w) / (picture.h * region.h)
    name = miniLogoSize(aspect, phone, available)
    // Folding makes nothing larger.
    const w = picture.w * region.w
    if (w < name.w) name = { w, h: w / aspect }
  } else if (part.logo) {
    const aspect = part.logo.naturalWidth > 0 && part.logo.naturalHeight > 0
      ? part.logo.naturalWidth / part.logo.naturalHeight
      : 3
    name = miniLogoSize(aspect, phone, available, share)
  } else if (rest.title) {
    const width = Math.min(rest.title.w, rest.titleWidth || rest.title.w)
    const scale = Math.min(
      (phone ? 26 : 30) / rest.titleSize,
      available / Math.max(1, width),
      // Should a name ever need two lines, both stay inside the mini bar.
      (compact - metaHeight - 16) / Math.max(1, rest.title.h),
      1,
    )
    name = { w: width * scale, h: rest.title.h * scale, scale }
  }
  // Small lines under a logo's name need more room to the subtitle.
  const nameGap = name ? (phone ? 4 : 5) + (1 - share) * 8 : 0
  const blockHeight = (name ? name.h : 0) + nameGap + metaHeight
  const blockTop = (compact - blockHeight) / 2
  const metaTop = blockTop + (name ? name.h : 0) + nameGap
  const rowWidth = metaWidth * metaScale + (date ? metaGap : 0)
  const rowLeft = centre - rowWidth / 2
  return {
    width: window.innerWidth,
    column: projectBarColumn(card),
    height: rest.height,
    compact,
    foldFrom,
    centre,
    media: rest.media,
    copy: rest.copy,
    picture,
    region,
    covers: Boolean(region && !drawn),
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

/**
 * The same bar in a column of another width, while its type is still typing in
 * and its lines cannot be measured: the picture is measured again, and the
 * type, whose lines stay as they are, moves with it.
 */
export function refitStackedProjectBar(card, plan) {
  const part = parts(card)
  if (!part.media || !part.image || !part.copy) return plan
  const now = readAtRest(card, part, (_, local) => ({ media: local(part.media), image: local(part.image), copy: local(part.copy) }))
  if (!(now?.image?.h > 1) || !now.copy) return plan
  const x = now.copy.x - plan.copy.x
  const y = now.copy.y - plan.copy.y
  const moved = (box) => box && { ...box, x: box.x + x, y: box.y + y }
  return {
    ...plan,
    column: projectBarColumn(card),
    height: plan.height + y,
    foldFrom: plan.foldFrom + y,
    media: now.media,
    copy: now.copy,
    picture: paintedBox(part.image, now.image),
    title: moved(plan.title),
    subtitle: moved(plan.subtitle),
    date: moved(plan.date),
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

  // A date that has to climb up beside the subtitle does so once both have
  // their last size and place across: before that there is no room for it.
  const across = plan.dateWrapped ? span(t, 0, DATE_SLIDE_UNTIL) : t
  const metaY = lerp(plan.subtitle.y, plan.subtitleTo.y, t)
  const metaScale = lerp(1, plan.subtitleTo.scale, across)
  place(part.subtitle, plan.subtitle, lerp(plan.subtitle.x, plan.subtitleTo.x, across), metaY, metaScale)
  if (plan.date) {
    const up = plan.dateWrapped ? span(t, DATE_SLIDE_UNTIL, 1) : t
    const right = plan.dateTo.x + plan.date.w * plan.dateTo.scale
    place(
      part.date,
      plan.date,
      Math.min(lerp(plan.date.x, plan.dateTo.x, across), Math.max(plan.date.x, right - plan.date.w * metaScale)),
      metaY + lerp(plan.date.y - plan.subtitle.y, 0, up) * metaScale,
      metaScale,
    )
  }

  const pictureBottom = plan.picture.y + plan.picture.h
  const squeezeTo = Math.max(0, plan.nameTop - (plan.region ? 0 : 6))
  let picture
  let cover = null
  let logoShown = 0
  if (plan.region) {
    // The picture is the logo: its drawn logo lands on the mini bar's.
    const scale = plan.name.w / (plan.picture.w * plan.region.w)
    const to = {
      x: plan.centre - plan.name.w / 2 - plan.picture.w * plan.region.x * scale,
      y: plan.nameTop - plan.picture.h * plan.region.y * scale,
    }
    picture = { x: lerp(plan.picture.x, to.x, t), y: lerp(plan.picture.y, to.y, t), scale: lerp(1, scale, t) }
    // What else the picture shows goes under the type that comes up, and under
    // the header: at the end only the name is left between the two.
    if (plan.covers) {
      cover = {
        top: plan.nameTop * span(t, NAME_CLEAR_FROM, 1) - 1,
        bottom: metaY - lerp(plan.subtitle.y - pictureBottom, plan.nameGap, t) + 1,
      }
    }
  } else {
    let lower
    let least = 0
    if (plan.title && plan.name) {
      const titleY = lerp(plan.title.y, plan.nameTop, t)
      place(part.title, plan.title, lerp(plan.title.x, plan.centre - plan.name.w / 2, t), titleY, lerp(1, plan.name.scale, t))
      lower = titleY - lerp(plan.title.y - pictureBottom, 6, t)
    } else {
      const gap = lerp(plan.subtitle.y - pictureBottom, plan.nameGap, span(t, 0, LOGO_REVEAL_FROM))
      // The logo lies under the picture and shows below its lower edge, which
      // goes on until it is past the bar's upper edge: well past, or the last
      // row of a scaled picture is still painted there as a hairline.
      const uncovered = plan.name ? span(t, LOGO_REVEAL_FROM, 1) * (plan.name.h + plan.nameTop + 2) : 0
      logoShown = plan.name ? clamp(uncovered / plan.name.h, 0, 1) : 0
      lower = metaY - gap - uncovered
      // Never narrower than the logo it uncovers.
      if (plan.name) least = Math.min(1, (plan.name.w * 1.08) / plan.picture.w)
    }
    const upper = lerp(plan.picture.y, squeezeTo, t)
    const scale = clamp((lower - upper) / plan.picture.h, least, 1)
    picture = { x: plan.centre - (plan.picture.w * scale) / 2, y: Math.min(upper, lower - plan.picture.h * scale), scale }
  }
  // The whole media box moves, so whatever else is drawn on the picture (its
  // own opening motion, a canvas) stays on it.
  const mediaY = picture.y - (plan.picture.y - plan.media.y) * picture.scale
  place(part.media, plan.media, picture.x - (plan.picture.x - plan.media.x) * picture.scale, mediaY, picture.scale)
  if (cover) {
    const above = Math.max(0, (cover.top - mediaY) / picture.scale)
    const below = Math.max(0, plan.media.h - (cover.bottom - mediaY) / picture.scale)
    part.media.style.setProperty("clip-path", `inset(${above.toFixed(2)}px 0px ${below.toFixed(2)}px 0px)`)
  }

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
  part.media?.style.removeProperty("clip-path")
  if (part.logo) {
    for (const name of ["display", "width", "height", "clip-path"]) part.logo.style.removeProperty(name)
  }
}

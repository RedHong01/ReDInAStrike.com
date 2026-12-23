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
// Heights follow the bar's lower edge, and that is the scroll; what goes
// sideways and the size of the type follow the inside, a beat behind
// (scroll-fold.js). So there is no threshold and no timed step; scrolling back
// retraces it.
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

import {
  clamp, clearProjectBarParts, coverPicture, glide, lerp, logoNameShare, paintedBox, pictureRegion, placeLogo,
  placePart, projectBarColumn, projectBarParts, readAtRest, span, textWidth,
} from "./project-bar-parts.js"

const STACKED_QUERY = "(max-width: 980px), (orientation: portrait)"
const stackedMedia = window.matchMedia?.(STACKED_QUERY) || null

/** Cards stack in one column, so the open bar is a stack and pins by itself. */
export function isStackedProjectBar() {
  return Boolean(stackedMedia?.matches)
}

// From here on (share of the second stretch) a squeezed picture yields its
// place to the title logo.
const LOGO_REVEAL_FROM = 0.7
// From here on the ground over a name drawn in the picture closes in on it.
const NAME_CLEAR_FROM = 0.55
// A date that sits on its own line at rest first slides past the end of the
// subtitle, then up beside it, so the two lines never cross.
const DATE_SLIDE_UNTIL = 0.6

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

/**
 * Measure the bar at rest and lay out the mini bar it folds into. Returns null
 * while the bar cannot be measured (hidden, no picture).
 */
export function planStackedProjectBar(card, compactHeightFor) {
  const part = projectBarParts(card)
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
  }), { open: true })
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
  const share = part.logo ? logoNameShare(card) : 1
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
  const part = projectBarParts(card)
  if (!part.media || !part.image || !part.copy) return plan
  const now = readAtRest(card, part, (_, local) => ({ media: local(part.media), image: local(part.image), copy: local(part.copy) }), { open: true })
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

/** Paint the bar's parts: its edge at `height`, its inside at `inside`. */
export function paintStackedProjectBar(card, plan, height, inside) {
  const part = projectBarParts(card)
  const travel = Math.max(1, plan.foldFrom - plan.compact)
  const through = (at) => clamp((plan.foldFrom - at) / travel, 0, 1)
  // `at`: the inside's share of the second stretch. `t`: the edge's, which only
  // ever holds the inside in; when the bar opens, the inside follows it.
  const at = through(lerp(plan.height, plan.compact, clamp(inside, 0, 1)))
  const t = Math.max(through(height), at)
  if (t <= 0) {
    clearProjectBarParts(card)
    return
  }

  // A date that has to climb up beside the subtitle does so once both have
  // their last size and place across: before that there is no room for it.
  const across = plan.dateWrapped ? glide(at, 0, DATE_SLIDE_UNTIL) : at
  const metaY = lerp(plan.subtitle.y, plan.subtitleTo.y, t)
  const metaScale = lerp(1, plan.subtitleTo.scale, across)
  placePart(part.subtitle, plan.subtitle, lerp(plan.subtitle.x, plan.subtitleTo.x, across), metaY, metaScale)
  if (plan.date) {
    const up = plan.dateWrapped ? glide(at, DATE_SLIDE_UNTIL, 1) : at
    const right = plan.dateTo.x + plan.date.w * plan.dateTo.scale
    placePart(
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
    const to = plan.name.w / (plan.picture.w * plan.region.w)
    const scale = lerp(1, to, t)
    const middle = plan.region.x + plan.region.w / 2
    picture = {
      x: lerp(plan.picture.x + plan.picture.w * middle, plan.centre, at) - plan.picture.w * middle * scale,
      y: lerp(plan.picture.y, plan.nameTop - plan.picture.h * plan.region.y * to, t),
      scale,
    }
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
      placePart(part.title, plan.title, lerp(plan.title.x, plan.centre - plan.name.w / 2, at), titleY, lerp(1, plan.name.scale, at))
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
  placePart(part.media, plan.media, picture.x - (plan.picture.x - plan.media.x) * picture.scale, mediaY, picture.scale)
  if (cover) coverPicture(part.media, plan.media, mediaY, picture.scale, cover.top, cover.bottom)
  if (plan.name && !plan.region) {
    placeLogo(part.logo, plan.copy, plan.name, plan.centre - plan.name.w / 2, metaY - plan.nameGap - plan.name.h, logoShown)
  }
}

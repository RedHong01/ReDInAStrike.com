// The open project's bar where a row holds two cards side by side (> 980px,
// landscape): the picture on the card's own side, the type beside it, and how
// that bar folds into the mini bar.
//
// One layout, moved, never re-laid-out, like the stacked bar
// (stacked-project-bar.js): the bar stays laid out as it rests, and folding
// only shortens it and paints each part on its way from its place and size at
// rest to those in the mini bar (Red, 2026-12-22: 「上下放大和缩小…增加平滑过渡，包括
// 组件内部的内容的size变化也是」). There is no second arrangement to switch to,
// so nothing jumps, and nothing fades.
//
// What has to do with height follows the bar's lower edge: the picture always
// fits the room there is, and the type keeps to its middle. What goes sideways
// and the size of the type follow the inside (scroll-fold.js), a beat behind.
//
// The fold has two stretches. First the edge rises over the summary, the
// picture shrinks towards the page's margin it stands on, and the type comes
// level with the picture's middle and stays there. Then the type travels to the
// middle of the bar while the picture goes up under the site header. Its lines
// keep to one left edge all the way; only at the end do they centre, and the
// date goes up beside the subtitle.
//
// The project's name stands over the subtitle: set in type from the start, or
// as its logo, which grows on that line while the picture that showed it
// leaves. A picture that is nothing but the logo is that logo itself: it leaves
// the margin and lands on the line.
import {
  clamp, clearProjectBarParts, glide, lerp, logoNameShare, paintedBox, pictureRegion, placePart, projectBarColumn,
  projectBarParts, readAtRest, span, textWidth,
} from "./project-bar-parts.js"

// Shares of the fold.
const PICTURE_EVEN_BY = 0.5
const TYPE_LEVEL_BY = 0.35
const SUMMARY_COVERED_BY = 0.52
const TRAVEL_FROM = 0.42
const PICTURE_LEAVES = [0.5, 0.97]
const LOGO_GROWS = [0.48, 0.96]
// A drawn logo has its line cleared before it gets there.
const LINE_CLEARS = [0.36, 0.64]
const LOGO_LANDS = [0.42, 0.9]
const LINES_CENTRE = [0.74, 1]
// Out past the end of the subtitle, then up beside it: they never cross.
const DATE_OUT = [0.68, 0.92]
const DATE_UP = [0.9, 1]
// The picture's room to both edges once they are even.
const PICTURE_MARGIN = 14

/**
 * Measure the bar at rest and lay out the mini bar it folds into. `lines`: a
 * former plan, whose lines stand while the type is still being typed.
 */
export function planPairedProjectBar(card, compactHeightFor, lines = null) {
  const part = projectBarParts(card)
  if (!part.media || !part.image || !part.copy || !part.subtitle) return null
  const size = (element) => element ? Number.parseFloat(getComputedStyle(element).fontSize) || 14 : 0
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
    titleSize: size(part.title),
    metaSize: size(part.subtitle),
  }))
  if (!rest || !(rest.image?.h > 1) || !rest.subtitle) return null
  const compact = compactHeightFor(rest.height)
  if (!(rest.height - compact > 1)) return null

  const title = lines ? lines.title && { ...lines.title, x: rest.title.x, y: rest.title.y } : rest.title && { ...rest.title, w: textWidth(part.title) || rest.title.w }
  const subtitle = lines ? { ...lines.subtitle, x: rest.subtitle.x, y: rest.subtitle.y } : { ...rest.subtitle, w: textWidth(part.subtitle) || rest.subtitle.w }
  const dateWidth = lines ? lines.date?.w || 0 : textWidth(part.date)
  const date = rest.date && dateWidth > 0 ? { ...rest.date, w: dateWidth, h: lines ? lines.date.h : rest.date.h } : null
  const picture = paintedBox(part.image, rest.image)

  // The mini bar: the name or logo over one line of subtitle and date.
  const viewport = document.documentElement.clientWidth
  const vw = window.innerWidth / 100
  const centre = viewport / 2 - rest.left
  const available = viewport - 2 * clamp(3 * vw, 14, 42)
  const nameSize = clamp(4 * vw, 28, 40)
  const metaLine = clamp(1.8 * vw, 12, 14)
  const dateGap = date ? clamp(vw, 8, 14) : 0
  const metaScale = Math.min(1, metaLine / rest.metaSize, (available - dateGap) / Math.max(1, subtitle.w + (date?.w || 0)))
  const rowWidth = (subtitle.w + (date?.w || 0)) * metaScale + dateGap

  const region = pictureRegion(card.dataset.pictureLogo)
  const share = part.logo ? logoNameShare(card) : 1
  let name
  let gap
  if (region) {
    // Folding makes nothing larger.
    const height = Math.min(nameSize * 0.8, picture.h * region.h, (available * picture.h * region.h) / (picture.w * region.w))
    const scale = height / (picture.h * region.h)
    name = { w: picture.w * region.w * scale, h: height, scale }
  } else if (part.logo) {
    const aspect = part.logo.naturalWidth > 0 && part.logo.naturalHeight > 0 ? part.logo.naturalWidth / part.logo.naturalHeight : 3
    const height = Math.min((nameSize * 0.8) / share, Math.min(available, 420) / aspect)
    name = { w: height * aspect, h: height }
  } else if (title) {
    const scale = Math.min(1, nameSize / rest.titleSize, available / Math.max(1, title.w))
    name = { w: title.w * scale, h: title.h * scale, scale }
  } else return null
  // The site's own title face reaches a quarter of its size below the line; a
  // logo with small lines of its own keeps the subtitle a little further off.
  if (region || part.logo) gap = clamp(vw / 2, 4, 6) + (1 - share) * 8
  else gap = card.dataset.typeSystem ? 4 : 10

  // Both lines are set solid here; their boxes at rest are a little taller.
  const nameLine = title ? rest.titleSize * name.scale : name.h
  const metaBox = subtitle.h * metaScale
  const block = nameLine + gap + metaLine * 1.1
  const top = Math.round((compact - block) / 2)
  const nameTop = top - (name.h - nameLine) / 2
  const metaTop = top + nameLine + gap - (metaBox - metaLine * 1.1) / 2
  const blockWidth = Math.max(name.w, rowWidth)
  return {
    width: window.innerWidth,
    column: projectBarColumn(card),
    height: rest.height,
    compact,
    side: card.dataset.cardSide === "right" ? "right" : "left",
    media: rest.media,
    image: rest.image,
    copy: rest.copy,
    picture,
    // Where the picture draws the logo, at rest.
    drawn: region && { x: picture.x + picture.w * region.x, y: picture.y + picture.h * region.y, w: picture.w * region.w, h: picture.h * region.h },
    title,
    subtitle,
    date,
    summary: rest.summary?.h > 0 ? rest.summary : null,
    name,
    nameTop,
    metaTop,
    metaScale,
    gap: metaTop - nameTop - name.h,
    // How far the block's middle ends from the bar's.
    shift: (nameTop + metaTop + metaBox) / 2 - compact / 2,
    centre,
    left: subtitle.x,
    leftTo: centre - blockWidth / 2,
    blockWidth,
    rowInset: (blockWidth - rowWidth) / 2,
    dateGap,
    dateWrapped: Boolean(date && date.y > subtitle.y + subtitle.h * 0.5),
  }
}

/** Paint the bar's parts: its edge at `height`, its inside at `inside`. */
export function paintPairedProjectBar(card, plan, height, inside) {
  const edge = clamp((plan.height - height) / (plan.height - plan.compact), 0, 1)
  const at = clamp(inside, 0, 1)
  // The edge only ever holds the inside in: folding, it goes ahead and the
  // picture and the type keep clear of it; unfolding, they follow it.
  const fold = Math.max(edge, at)
  if (!(fold > 0)) {
    clearProjectBarParts(card)
    return
  }
  const part = projectBarParts(card)
  const barAt = (share) => lerp(plan.height, plan.compact, share)
  const bar = barAt(fold)

  // The room for the picture, and its middle, which the type keeps to.
  const even = glide(fold, 0, PICTURE_EVEN_BY)
  const above = lerp(plan.image.y, PICTURE_MARGIN, even)
  const below = lerp(plan.height - plan.image.y - plan.image.h, PICTURE_MARGIN, even)
  const room = bar - above - below

  const middle = above + room / 2
  const scale = room / plan.image.h

  // Sideways: the type's left edge, and each line's way to the middle at last.
  const travel = (span(at, TRAVEL_FROM, 1) + glide(at, TRAVEL_FROM, 1)) / 2
  const left = lerp(plan.left, plan.leftTo, travel)
  const centred = glide(at, ...LINES_CENTRE)
  const metaScale = lerp(1, plan.metaScale, at)
  const dateDrop = plan.date ? (plan.date.y - plan.subtitle.y) * metaScale * (plan.dateWrapped ? 1 - glide(at, ...DATE_UP) : 1 - at) : 0

  // The name's line: `opened` of it is there.
  let opened = 1
  let nameScale
  let nameHeight
  let gap = plan.gap
  if (plan.title) {
    nameScale = lerp(1, plan.name.scale, at)
    nameHeight = plan.title.h * nameScale
    gap = lerp(plan.subtitle.y - plan.title.y - plan.title.h, plan.gap, fold)
  } else if (plan.drawn) {
    opened = glide(fold, ...LINE_CLEARS)
    nameScale = lerp(scale, lerp(1, plan.name.scale, fold), opened)
    nameHeight = plan.drawn.h * nameScale
  } else {
    opened = 1
    nameScale = glide(at, ...LOGO_GROWS)
    nameHeight = plan.name.h * nameScale
    gap = plan.gap * nameScale
  }
  const block = (nameHeight + gap) * opened + plan.subtitle.h * metaScale + dateDrop
  const top = lerp((plan.title || plan.subtitle).y, middle + plan.shift * fold - block / 2, glide(fold, 0, TYPE_LEVEL_BY))
  const metaY = top + (nameHeight + gap) * opened
  const nameWidth = (plan.drawn || plan.title || plan.name).w * nameScale
  const nameX = left + ((plan.blockWidth - nameWidth) / 2) * centred

  // The picture stays on the page's margin and goes up under the site header.
  const pictureX = (x) => plan.side === "right" ? x + (plan.image.x + plan.image.w - x) * (1 - scale) : x - (x - plan.image.x) * (1 - scale)
  if (plan.drawn) {
    const x = lerp(pictureX(plan.drawn.x), nameX, glide(at, ...LOGO_LANDS))
    const y = lerp(above + (plan.drawn.y - plan.image.y) * scale, metaY - gap - nameHeight, opened)
    placePicture(part.media, plan, plan.drawn, x, y, nameScale)
  } else {
    const gone = span(fold, ...PICTURE_LEAVES) ** 2
    placePicture(part.media, plan, plan.image, pictureX(plan.image.x), above - (above + room + 2) * gone, scale)
    if (plan.title) placePart(part.title, plan.title, nameX, top, nameScale)
    else growLogo(part.logo, plan, nameX, top, nameScale)
  }

  const subtitleX = left + plan.rowInset * centred
  placePart(part.subtitle, plan.subtitle, subtitleX, metaY, metaScale)
  if (plan.date) {
    const beside = subtitleX + plan.subtitle.w * metaScale + plan.dateGap
    const under = subtitleX + plan.date.x - plan.left
    placePart(part.date, plan.date, lerp(under, beside, plan.dateWrapped ? glide(at, ...DATE_OUT) : at), metaY + dateDrop, metaScale)
  }
  if (plan.summary) {
    // It keeps its distance to the type over it and sinks under the edge.
    const y = Math.max(
      metaY + plan.summary.y - plan.subtitle.y,
      lerp(plan.summary.y, barAt(SUMMARY_COVERED_BY), glide(fold, 0, SUMMARY_COVERED_BY)),
    )
    placePart(part.summary, plan.summary, left + plan.summary.x - plan.left, y, 1)
    const covered = clamp((y + plan.summary.h - bar) / plan.summary.h, 0, 1)
    part.summary.style.setProperty("clip-path", `inset(0 -1em ${(covered * 100).toFixed(2)}% -1em)`)
  }
}

// The title logo at its size in the mini bar, `scale` times.
function growLogo(logo, plan, x, y, scale) {
  if (!logo) return
  if (!(scale > 0)) {
    logo.style.removeProperty("display")
    return
  }
  logo.style.setProperty("display", "block")
  logo.style.setProperty("width", `${plan.name.w.toFixed(2)}px`)
  logo.style.setProperty("height", `${plan.name.h.toFixed(2)}px`)
  // It lies in the copy's corner, wherever that is.
  placePart(logo, plan.copy, x, y, scale)
}

// The whole media box moves, so whatever else is drawn on the picture (its own
// opening motion, a canvas) stays on it. `from`: the box within it that is to
// have its corner at `x`, `y`.
function placePicture(media, plan, from, x, y, scale) {
  placePart(media, plan.media, x - (from.x - plan.media.x) * scale, y - (from.y - plan.media.y) * scale, scale)
}

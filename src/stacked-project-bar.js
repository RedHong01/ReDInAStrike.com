// The open project's bar where cards stack in one column (which windows those
// are: "An unfolded phone" in styles.css): the enlarged picture on top, the name, the subtitle and date and
// the summary under it (stacked-project-bar.css), and how that bar folds into
// the mini bar (Red, 2026-12-19: it must pin and shrink here too, and the
// picture must never just vanish).
//
// One layout, moved, never re-laid-out. The stack stays laid out as it rests
// for the bar's whole life, as a first-click preview and as an open article's
// lead alike. Folding only shortens the card, and paints each part somewhere
// else.
//
// It has three arrangements, and is in order at every height in each of them
// (Red, 2026-12-28; scroll-fold.js):
//
//   open      as it rests. The edge carries the type up with it, summary and
//             all, and the picture gives way by as much. Only for a hand's breadth.
//   gathered  the summary has gone, and what is left stands about one axis:
//             picture, name, subtitle with date. The picture gets smaller.
//   mini      the picture has gone too: the name with subtitle and date under it,
//             about the middle of the bar (`miniBarAt()`), as large as there is
//             room for, and never smaller than in the mini bar.
//
// A picture that is the project's logo is the name itself, so that bar goes from
// open to mini at once. Where the picture draws the project's name on plain
// ground, that very name goes to the name's place, and the ground closes in on it
// from above and below. Any other picture is wiped away in its place.
//
// Neither edge of the bar ever cuts through a part or comes close to one.

import {
  between, clamp, clearProjectBarParts, edgeAhead, either, glide, leftOnPage, lerp, logoNameShare, miniBarAt, paintedBox, pictureRegion, placeLogo,
  placePart, projectBarColumn, projectBarParts, readAtRest, span, textWidth, wipePart, wipePicture,
} from "./project-bar-parts.js"

const STACKED_QUERY = [
  "(max-width: 639.98px)",
  "(min-width: 980.02px) and (orientation: portrait)",
  "(min-width: 640px) and (max-width: 980px) and (hover: hover)",
  "(min-width: 640px) and (max-width: 980px) and (pointer: fine)",
  "(min-width: 640px) and (max-width: 980px) and (pointer: none)",
  "(min-width: 640px) and (max-width: 980px) and (max-height: 519.98px)",
  "(min-width: 640px) and (max-width: 743.98px) and (max-aspect-ratio: 69999/100000)",
  "(min-width: 744px) and (max-width: 980px) and (max-aspect-ratio: 84999/100000)",
].join(", ")

/** Cards stack in one column, so the open bar is a stack and pins by itself. */
export function isStackedProjectBar() {
  // Asked anew each time: Safari answers for a list that is kept with the window before a
  // resize until its listeners have been told.
  return Boolean(window.matchMedia?.(STACKED_QUERY).matches)
}

// The first turn comes after this share of the bar's height, within limits.
const OPEN_FOR = 0.07
const OPEN_LEAST = 24
const OPEN_MOST = 40
// Smaller than this the picture is of no use to anybody.
const PICTURE_LEAST = 0.42
// The name where it is largest: so much of the bar's height, of its width, and
// no more than so many times its size in the mini bar.
const LEAD_HEIGHT = 0.26
const LEAD_WIDTH = 0.6
const LEAD_MOST = 1.8
// What the lines keep to the edges of a bar that is ahead of its turn.
const LEAST_ROOM = 8

// Shares of the first turn.
const SUMMARY_GOES = [0, 0.26]
const PARTS_GATHER = [0.04, 0.96]
// A date that sits on its own line at rest goes out past the end of the subtitle,
// then up beside it: they never cross.
const DATE_OUT = [0.06, 0.66]
const DATE_UP = [0.6, 0.94]
// And of the second. The picture clears the way, then the lines come up.
const PICTURE_GOES = [0, 0.34]
const LINES_RISE = [0.24, 0.96]
const LOGO_COMES = [0.5, 1]

// On a phone the small bar's line was 10.5 px, and only just readable on orange. Under a
// finger it is as large as in a bar that has its picture beside it (paired-project-bar.js),
// and the logo over it gives up a pixel for that.
const underFinger = () => window.matchMedia?.("(hover: none) and (pointer: coarse)").matches === true

// Logos carry the same visual weight, not the same height: a two-line mark
// set to the height of a one-line wordmark reads half its size. `share` is how
// much of the logo's height its name takes, where small lines belong to the
// logo too: the name is what carries the weight.
function miniLogoSize(aspect, phone, available, share = 1) {
  const area = (phone ? 3000 : 3600) / share
  let h = clamp(Math.sqrt(area / aspect), phone ? 16 : 18, ((phone ? 36 : 42) - (underFinger() ? 1 : 0)) / share)
  let w = h * aspect
  if (w > available) { w = available; h = w / aspect }
  return { w, h }
}

/**
 * Measure the bar at rest and lay out its arrangements. Returns null while the
 * bar cannot be measured (hidden, no picture).
 */
export function planStackedProjectBar(card, compactHeightFor) {
  const part = projectBarParts(card)
  if (!part.media || !part.image || !part.copy || !part.subtitle) return null
  const rest = readAtRest(card, part, (cardBox, local) => ({
    left: leftOnPage(cardBox),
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
  return layOut(card, part, rest, compactHeightFor(rest.height))
}

function layOut(card, part, rest, compact) {
  const viewport = document.documentElement.clientWidth
  const phone = window.innerWidth < 560
  const centre = viewport / 2 - rest.left
  const picture = paintedBox(part.image, rest.image)
  const { title, subtitle } = rest
  const date = rest.date?.w > 0 ? rest.date : null
  const summary = rest.summary?.h > 0 ? rest.summary : null
  const metaBottom = Math.max(subtitle.y + subtitle.h, date ? date.y + date.h : 0)

  // The mini bar: the name or logo over one line of subtitle and date.
  const available = viewport - 2 * clamp(viewport * 0.03, 12, 24)
  const dateGap = date ? (phone ? (underFinger() ? 10 : 8) : 12) : 0
  const metaWidth = subtitle.w + (date ? date.w : 0)
  const fits = (available - dateGap) / Math.max(1, metaWidth)
  const metaLine = underFinger() ? clamp(viewport * 0.018, 12, 14) : phone ? 10.5 : 11.5
  const metaScale = Math.min(metaLine / rest.metaSize, fits, 1)
  const metaLead = Math.min(fits, 1)
  const drawn = pictureRegion(card.dataset.pictureLogo)
  const region = drawn || pictureRegion(card.dataset.pictureName)
  // The name's share of the logo's height (`titleLogoName`).
  const share = part.logo ? logoNameShare(card) : 1
  let name = null
  if (region) {
    const w = picture.w * region.w
    const aspect = w / (picture.h * region.h)
    name = miniLogoSize(aspect, phone, available)
    // Folding makes nothing larger.
    if (w < name.w) name = { w, h: w / aspect }
  } else if (part.logo) {
    const aspect = part.logo.naturalWidth > 0 && part.logo.naturalHeight > 0
      ? part.logo.naturalWidth / part.logo.naturalHeight
      : 3
    name = miniLogoSize(aspect, phone, available, share)
  } else if (title) {
    const width = Math.min(title.w, rest.titleWidth || title.w)
    const scale = Math.min(
      (phone ? 26 : 30) / rest.titleSize,
      available / Math.max(1, width),
      // Should a name ever need two lines, both stay inside the mini bar.
      (compact - subtitle.h * metaScale - 16) / Math.max(1, title.h),
      1,
    )
    name = { w: width * scale, h: title.h * scale, scale }
  }
  // Small lines under a logo's name need more room to the subtitle.
  const gap = name ? (phone ? 4 : 5) + (1 - share) * 8 : 0

  // Gathered: between these two heights the picture goes from the one size to the
  // other, and the room over and under it all from what the summary has left to
  // what the picture has over it at rest.
  const setTitle = title && name && !region ? title : null
  const head = setTitle || subtitle
  const lines = subtitle.y - head.y + subtitle.h * metaLead
  const underPicture = head.y - picture.y - picture.h
  const openFor = Math.min(clamp(rest.height * OPEN_FOR, OPEN_LEAST, OPEN_MOST), (rest.height - compact) / 3)
  const gatherAt = rest.height - openFor
  const most = picture.h - openFor
  let least = picture.h * PICTURE_LEAST
  const pictureLeavesAt = clamp(least + underPicture + lines + 2 * picture.y, compact + 12, gatherAt - 16)
  least = Math.min(least, pictureLeavesAt - underPicture - lines - 2 * picture.y)

  // How large the name is where the mini bar begins: out of the picture as it was
  // in it, set type as it rests, both as far as there is room. A name that the
  // picture draws small grows to its size in the mini bar in the turn and keeps it.
  const from = drawn ? gatherAt : pictureLeavesAt
  const gapLead = Math.max(gap, drawn ? Math.min(24, picture.h * region.h * 0.3) : phone ? 10 : 14)
  let lead = 1
  if (name) {
    if (region) lead = ((picture.w * region.w) / name.w) * ((drawn ? most : least) / picture.h)
    else if (part.logo) lead = Math.min(LEAD_MOST, (from * LEAD_HEIGHT) / name.h, (available * LEAD_WIDTH) / name.w)
    else lead = 1 / name.scale
    lead = Math.max(1, Math.min(lead, (from - 2 * picture.y - gapLead - subtitle.h * metaLead) / name.h))
  }

  return {
    width: window.innerWidth,
    column: projectBarColumn(card),
    rest,
    height: rest.height,
    compact,
    turnsAt: drawn ? [gatherAt] : [gatherAt, pictureLeavesAt],
    side: card.dataset.cardSide === "right" ? "right" : "left",
    centre,
    media: rest.media,
    copy: rest.copy,
    picture,
    region,
    drawn: Boolean(drawn),
    title: setTitle,
    head,
    subtitle,
    date,
    dateWrapped: Boolean(date && date.y > subtitle.y + subtitle.h * 0.5),
    lines,
    openLines: metaBottom - head.y,
    summary,
    openFor,
    gathered: { from: gatherAt, to: pictureLeavesAt, most, least, underPicture },
    name,
    mini: {
      compact,
      from,
      centre,
      name: name && { ...name, line: 1 },
      gap,
      metaScale,
      lead,
      gapLead,
      metaLead,
      meta: { subtitle: subtitle.w, date: date ? date.w : 0, h: subtitle.h, line: 1 },
      dateGap,
    },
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
  const { rest } = plan
  const x = now.copy.x - rest.copy.x
  const y = now.copy.y - rest.copy.y
  const moved = (box) => box && { ...box, x: box.x + x, y: box.y + y }
  return layOut(card, part, {
    ...rest,
    ...now,
    height: rest.height + y,
    title: moved(rest.title),
    subtitle: moved(rest.subtitle),
    date: moved(rest.date),
    summary: moved(rest.summary),
  }, plan.compact)
}

// Each arrangement also has a place for everything in a bar that is lower than it
// was made for: a flick has the edge there before the turn has begun. All of it
// gets closer together then, and the picture has what room the lines leave it,
// if that is more than a speck.
const seen = (high) => high < 12 ? 0 : high

// As it rests, but for what the edge has taken: the type goes up with it and the
// picture gives way.
function openAt(plan, bar) {
  const { picture, head } = plan
  const lift = Math.min(plan.height - bar, plan.openFor)
  const press = Math.min(1, bar / plan.gathered.from)
  let y = head.y - lift
  if (press < 1) y = Math.max(LEAST_ROOM, Math.min(y * press, bar - plan.openLines - LEAST_ROOM))
  const high = Math.min((picture.h - lift) * press, y - picture.y * press - plan.gathered.underPicture * press)
  const scale = seen(high) / picture.h
  return {
    picture: { x: picture.x + (picture.w * (1 - scale)) / 2, y: picture.y * press, scale },
    title: { x: head.x, y, scale: 1 },
    meta: { x: plan.subtitle.x, y: y + plan.subtitle.y - head.y, scale: 1 },
  }
}

// About one axis, and as far from the header as from the lower edge.
function gatheredAt(plan, bar) {
  const { from, to, most, least, underPicture } = plan.gathered
  const press = Math.min(1, bar / to)
  const under = underPicture * press
  const high = seen(Math.min(lerp(least, most, clamp((bar - to) / (from - to), 0, 1)) * press, bar - plan.lines - under - 2 * LEAST_ROOM))
  const scale = high / plan.picture.h
  const y = (bar - high - under - plan.lines) / 2
  const lines = y + high + under
  const { meta, dateGap, metaLead } = plan.mini
  return {
    picture: { x: plan.centre - (plan.picture.w * scale) / 2, y, scale },
    title: plan.title && { x: plan.centre - (plan.name.w / plan.name.scale) / 2, y: lines, scale: 1 },
    meta: {
      x: plan.centre - ((meta.subtitle + meta.date) * metaLead + dateGap) / 2,
      y: lines + plan.subtitle.y - plan.head.y,
      scale: metaLead,
    },
  }
}

/**
 * Paint the bar's parts: its edge at `height`, its inside at `inside`, its turns
 * at `turns` (left out: where they come to rest at this height).
 */
export function paintStackedProjectBar(card, plan, height, inside, turns = plan.turnsAt.map((at) => Number(height < at))) {
  const [first, second = 0] = turns
  const edge = clamp((plan.height - height) / Math.max(1, plan.height - plan.compact), 0, 1)
  // The edge only ever holds the inside in; when the bar opens, it follows.
  const fold = Math.max(edge, clamp(inside, 0, 1))
  if (!(fold > 0) && !(first > 0) && !(second > 0)) {
    clearProjectBarParts(card)
    return
  }
  const part = projectBarParts(card)
  const bar = lerp(plan.height, plan.compact, fold)
  const open = openAt(plan, bar)
  const mini = miniBarAt(plan.mini, bar)
  const gathered = plan.drawn ? null : gatheredAt(plan, bar)
  // From the open bar to the gathered one, and on to the mini bar.
  const [gatherAt] = plan.turnsAt
  const ahead = edgeAhead(gatherAt, bar, plan.compact)
  const across = glide(first, ...PARTS_GATHER)
  const rise = glide(second, ...LINES_RISE)
  const gone = glide(second, ...PICTURE_GOES)
  const way = (of, last) => gathered ? between(between(open[of], gathered[of], across), last, rise) : between(open[of], last, across)

  if (plan.region) {
    // What the picture draws there is the name.
    const scale = mini.name.w / (plan.picture.w * plan.region.w)
    const { x, y } = mini.name
    placePicture(part.media, plan, way("picture", {
      x: x - plan.picture.w * plan.region.x * scale,
      y: y - plan.picture.h * plan.region.y * scale,
      scale,
    }))
    if (!plan.drawn) closeInOnName(part.media, plan, gone)
  } else {
    placePicture(part.media, plan, between(open.picture, gathered.picture, across))
    wipePicture(part.media, plan.media, plan.picture, plan.side, gone)
    if (plan.title) {
      const at = way("title", { ...mini.name, scale: mini.size * plan.name.scale })
      placePart(part.title, plan.title, at.x, at.y, at.scale)
    } else if (plan.name) placeLogo(part.logo, plan.copy, mini.name, 1 - glide(second, ...LOGO_COMES))
  }

  const meta = way("meta", mini.meta)
  const out = plan.dateWrapped ? either(glide(first, ...DATE_OUT), glide(ahead, 0, 0.6)) : across
  const up = plan.dateWrapped ? either(glide(first, ...DATE_UP), glide(ahead, 0.55, 1)) : across
  // By the time the date stands beside the subtitle, both are as small as one line
  // of them has to be: on a phone it went out through the side of the window.
  if (plan.dateWrapped) meta.scale = Math.min(meta.scale, lerp(1, plan.mini.metaLead, out))
  placePart(part.subtitle, plan.subtitle, meta.x, meta.y, meta.scale)
  if (plan.date) {
    // From its place at rest to that beside the subtitle.
    const beside = plan.subtitle.w * meta.scale + plan.mini.dateGap
    placePart(
      part.date,
      plan.date,
      meta.x + lerp((plan.date.x - plan.subtitle.x) * meta.scale, beside, out),
      meta.y + (plan.date.y - plan.subtitle.y) * (1 - up) * meta.scale,
      meta.scale,
    )
  }
  if (plan.summary) {
    placePart(part.summary, plan.summary, plan.summary.x, open.meta.y + plan.summary.y - plan.subtitle.y, 1)
    // Gone before an edge that is faster than the turn gets to it.
    const below = plan.height - plan.summary.y - plan.summary.h
    wipePart(part.summary, either(glide(first, ...SUMMARY_GOES), span(gatherAt - bar, 0, below)))
  }
}

// The whole media box moves, so whatever else is drawn on the picture (its own
// opening motion, a canvas) stays on it. `x`, `y`: the painted picture's corner.
function placePicture(media, plan, { x, y, scale }) {
  placePart(media, plan.media, x - (plan.picture.x - plan.media.x) * scale, y - (plan.picture.y - plan.media.y) * scale, scale)
}

// The ground closes in on the name the picture draws: `share` of the way.
function closeInOnName(media, plan, share) {
  if (!(share > 0)) {
    media.style.removeProperty("clip-path")
    return
  }
  const { media: box, picture, region } = plan
  const top = picture.y - box.y + picture.h * region.y
  const bottom = box.y + box.h - picture.y - picture.h * (region.y + region.h)
  media.style.setProperty("clip-path", `inset(${(top * share).toFixed(2)}px 0px ${(bottom * share).toFixed(2)}px 0px)`)
}

// The open project's bar where a row holds two cards side by side (which windows
// those are: "An unfolded phone" in styles.css), and how it folds into the mini bar.
//
// One layout, moved, never re-laid-out, like the stacked bar
// (stacked-project-bar.js): the bar stays laid out as it rests, and folding only
// shortens it and paints each part somewhere else (Red, 2026-12-22: 「上下放大和缩
// 小…增加平滑过渡，包括组件内部的内容的size变化也是」).
//
// It has two arrangements, and is in order at every height in both of them
// (Red, 2026-12-28; scroll-fold.js):
//
//   open  the picture on the card's own side, the type beside it. As the edge
//         rises, the picture shrinks towards the page's margin it stands on, and
//         the type comes level with its middle and closes up.
//   mini  the name with subtitle and date under it, about the middle of the bar
//         (`miniBarAt()`), large at first, then smaller with the bar.
//
// It turns from the one to the other when the picture is down to `PICTURE_LEAST`
// of its size, or the type has closed up as far as it can. Picture and summary
// are wiped away in their places, subtitle and date go to the middle, and the
// name comes up over them: in type it goes there with them, as a logo it is
// uncovered in its place. A picture that is nothing but the logo is that logo
// itself, and goes there too.
//
// Nothing comes close to the bar's edges (「完全不应该在scroll的时候贴到边缘，带来不必要
// 的tension」): from what it has at rest, the picture's room above and below goes to
// `ROOM` by the time it leaves, the type has at least that, and neither edge ever
// cuts through one.
import {
  between, clamp, clearProjectBarParts, edgeAhead, either, glide, leftOnPage, lerp, logoNameShare, miniBarAt, paintedBox, pictureRegion, placeLogo,
  placePart, projectBarColumn, projectBarParts, readAtRest, span, textWidth, wipePart, wipePicture,
} from "./project-bar-parts.js"

// What picture and type have to both edges when the bar turns, and what the name
// and its lines have in the mini bar.
const ROOM = 32
const MINI_ROOM = 12
// Logos carry the same visual weight, not the same height, as in the stacked bar
// (stacked-project-bar.js): a narrow mark, or one of two lines, set as high as a
// long word was lighter than the subtitle under it.
const LOGO_AREA = 4200
// Smaller than this a picture is of no use to anybody. A logo is not lost by the
// turn, and is the bar's name sooner.
const PICTURE_LEAST = 0.5
const LOGO_LEAST = 0.68
// The summary comes up this close to the lines over it, in their size.
const SUMMARY_CLOSE = 1.5
// The name where it is largest: so much of the bar's height, of its width, and
// no more than so many times its size in the mini bar.
const LEAD_HEIGHT = 0.3
const LEAD_WIDTH = 0.45
const LEAD_MOST = 2

// Shares of the turn. In order: the summary clears the way, the lines go down to
// where they leave room for the name, and all goes to the middle.
const PICTURE_GOES = [0, 0.42]
const SUMMARY_GOES = [0, 0.26]
const TYPE_ACROSS = [0.06, 0.94]
const TYPE_DOWN = [0.14, 0.52]
const LOGO_COMES = [0.5, 1]
// A logo out of the picture has to pass the lines: they go under it first.
const DRAWN_ACROSS = [0.36, 1]
const DRAWN_DOWN = [0, 0.5]
// The date goes out past the end of the subtitle, then up beside it: they never
// cross.
const DATE_OUT = [0.06, 0.66]
const DATE_UP = [0.6, 0.94]

/**
 * Measure the bar at rest and lay out both of its arrangements. `lines`: a former
 * plan, whose lines stand while the type is still being typed.
 */
export function planPairedProjectBar(card, compactHeightFor, lines = null) {
  const part = projectBarParts(card)
  if (!part.media || !part.image || !part.copy || !part.subtitle) return null
  const size = (element) => element ? Number.parseFloat(getComputedStyle(element).fontSize) || 14 : 0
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
    titleSize: size(part.title),
    metaSize: size(part.subtitle),
    // In here: a folded bar's type is painted smaller than it is set.
    titleWidth: textWidth(part.title),
    subtitleWidth: textWidth(part.subtitle),
    dateWidth: textWidth(part.date),
  }))
  if (!rest || !(rest.image?.h > 1) || !rest.subtitle) return null
  const compact = compactHeightFor(rest.height)
  if (!(rest.height - compact > 1)) return null

  const title = lines ? lines.title && { ...lines.title, x: rest.title.x, y: rest.title.y } : rest.title && { ...rest.title, w: rest.titleWidth || rest.title.w }
  const subtitle = lines ? { ...lines.subtitle, x: rest.subtitle.x, y: rest.subtitle.y } : { ...rest.subtitle, w: rest.subtitleWidth || rest.subtitle.w }
  const dateWidth = lines ? lines.date?.w || 0 : rest.dateWidth
  const date = rest.date && dateWidth > 0 ? { ...rest.date, w: dateWidth, h: lines ? lines.date.h : rest.date.h } : null
  const summary = rest.summary?.h > 0 ? rest.summary : null
  const picture = paintedBox(part.image, rest.image)

  // The mini bar: the name or logo over one line of subtitle and date.
  const viewport = document.documentElement.clientWidth
  const vw = window.innerWidth / 100
  const available = viewport - 2 * clamp(3 * vw, 14, 42)
  const nameSize = clamp(4 * vw, 28, 40)
  const dateGap = date ? clamp(vw, 8, 14) : 0
  const fits = (available - dateGap) / Math.max(1, subtitle.w + (date?.w || 0))
  const region = pictureRegion(card.dataset.pictureLogo)
  const share = part.logo ? logoNameShare(card) : 1
  // The site's own title face reaches a quarter of its size below the line; a
  // logo with small lines of its own keeps the subtitle a little further off.
  const gap = region || part.logo ? clamp(vw / 2, 4, 6) + (1 - share) * 8 : card.dataset.typeSystem ? 4 : 10
  const metaLine = clamp(1.8 * vw, 12, 14)
  // Clear of the mini bar's edges, whatever its shape.
  const highest = compact - 2 * MINI_ROOM - gap - metaLine * 1.1
  const logoHeight = (aspect) => Math.min(Math.max(nameSize * 0.8, Math.sqrt(LOGO_AREA / aspect)) / share, highest)
  let name
  if (region) {
    // Folding makes nothing larger.
    const aspect = (picture.w * region.w) / (picture.h * region.h)
    const height = Math.min(logoHeight(aspect), picture.h * region.h, available / aspect)
    const scale = height / (picture.h * region.h)
    name = { w: picture.w * region.w * scale, h: height, scale, line: 1 }
  } else if (part.logo) {
    const aspect = part.logo.naturalWidth > 0 && part.logo.naturalHeight > 0 ? part.logo.naturalWidth / part.logo.naturalHeight : 3
    const height = Math.min(logoHeight(aspect), Math.min(available, 420) / aspect)
    name = { w: height * aspect, h: height, scale: 1, line: 1 }
  } else if (title) {
    const scale = Math.min(1, nameSize / rest.titleSize, available / Math.max(1, title.w))
    // Both lines are set solid here; their boxes at rest are a little taller.
    name = { w: title.w * scale, h: title.h * scale, scale, line: rest.titleSize / title.h }
  } else return null
  // Where it turns.
  const metaBottom = Math.max(subtitle.y + subtitle.h, date ? date.y + date.h : 0)
  const summaryGap = summary ? summary.y - metaBottom : 0
  const leastGap = Math.min(summaryGap, rest.metaSize * SUMMARY_CLOSE)
  const typeHeight = metaBottom - (title || subtitle).y + (summary ? leastGap + summary.h : 0)
  const turnAt = clamp(
    Math.max(rest.image.h * (region ? LOGO_LEAST : PICTURE_LEAST), typeHeight) + 2 * ROOM,
    compact + 16,
    rest.height - 16,
  )

  // And how large the name is there: a logo out of the picture as it was in it,
  // set type as it rests.
  const metaLead = Math.min(1, fits)
  const gapLead = Math.max(gap, region || part.logo ? 16 : 12)
  let lead
  if (region) {
    lead = Math.min(((turnAt - 2 * ROOM) / rest.image.h) / name.scale, (turnAt - 2 * ROOM - gapLead - subtitle.h * metaLead) / name.h)
  } else if (part.logo) lead = Math.min(LEAD_MOST, (turnAt * LEAD_HEIGHT) / name.h, (available * LEAD_WIDTH) / name.w)
  else lead = 1 / name.scale

  return {
    width: window.innerWidth,
    column: projectBarColumn(card),
    height: rest.height,
    compact,
    turnsAt: [turnAt],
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
    dateWrapped: Boolean(date && date.y > subtitle.y + subtitle.h * 0.5),
    metaBottom,
    summary,
    summaryGap,
    leastGap,
    name,
    mini: {
      compact,
      from: turnAt,
      centre: viewport / 2 - rest.left,
      name,
      gap,
      metaScale: Math.min(1, metaLine / rest.metaSize, fits),
      lead: Math.max(1, lead),
      gapLead,
      metaLead,
      meta: { subtitle: subtitle.w, date: date?.w || 0, h: subtitle.h, line: (rest.metaSize * 1.1) / subtitle.h },
      dateGap,
    },
  }
}

/**
 * Paint the bar's parts: its edge at `height`, its inside at `inside`, its turn
 * at `turns[0]` (left out: where it comes to rest at this height).
 */
export function paintPairedProjectBar(card, plan, height, inside, turns = plan.turnsAt.map((at) => Number(height < at))) {
  const [turn] = turns
  const edge = clamp((plan.height - height) / (plan.height - plan.compact), 0, 1)
  // The edge only ever holds the inside in: folding, it goes ahead and the
  // picture and the type keep clear of it; unfolding, they follow it.
  const fold = Math.max(edge, clamp(inside, 0, 1))
  if (!(fold > 0) && !(turn > 0)) {
    clearProjectBarParts(card)
    return
  }
  const part = projectBarParts(card)
  const bar = lerp(plan.height, plan.compact, fold)
  const [turnAt] = plan.turnsAt

  // Open: the room for the picture, and its middle, which the type comes level
  // with.
  const even = glide(fold, 0, (plan.height - turnAt) / (plan.height - plan.compact))
  // Less than ROOM only where a flick has the edge ahead of the turn.
  const margin = Math.min(ROOM, (bar * ROOM) / turnAt)
  const above = lerp(plan.image.y, margin, even)
  const below = lerp(plan.height - plan.image.y - plan.image.h, margin, even)
  const room = bar - above - below
  const scale = room / plan.image.h
  // Towards the page's margin.
  const pictureX = (x) => plan.side === "right" ? x + (plan.image.x + plan.image.w - x) * (1 - scale) : x - (x - plan.image.x) * (1 - scale)
  // The summary is gone before an edge that is faster than the turn gets to it.
  const summaryGone = either(glide(turn, ...SUMMARY_GOES), span(turnAt - bar, 0, ROOM))
  const summaryGap = lerp(plan.summaryGap, plan.leastGap, even)
  const head = plan.title || plan.subtitle
  const type = plan.metaBottom - head.y + (plan.summary ? (summaryGap + plan.summary.h) * (1 - span(turnAt - bar, 0, ROOM)) : 0)
  const headY = lerp(head.y, above + room / 2 - type / 2, even)
  const metaY = headY + plan.subtitle.y - head.y

  // And in the middle, with its name.
  const mini = miniBarAt(plan.mini, bar)
  const across = glide(turn, ...(plan.drawn ? DRAWN_ACROSS : TYPE_ACROSS))
  const ahead = edgeAhead(turnAt, bar, plan.compact)
  const along = either(plan.title ? across : glide(turn, ...TYPE_DOWN), span(ahead, 0, 0.75))
  const meta = between({ x: plan.subtitle.x, y: metaY }, mini.meta, across, along)

  if (plan.drawn) {
    const from = { x: pictureX(plan.drawn.x), y: above + (plan.drawn.y - plan.image.y) * scale, scale }
    const to = { ...mini.name, scale: mini.size * plan.name.scale }
    const at = between(from, to, across, either(glide(turn, ...DRAWN_DOWN), span(ahead, 0, 0.75)))
    placePicture(part.media, plan, plan.drawn, at)
  } else {
    placePicture(part.media, plan, plan.image, { x: pictureX(plan.image.x), y: above, scale })
    wipePicture(part.media, plan.media, plan.picture, plan.side, glide(turn, ...PICTURE_GOES))
    if (plan.title) {
      const at = between({ x: plan.title.x, y: headY }, { ...mini.name, scale: mini.size * plan.name.scale }, across, along)
      placePart(part.title, plan.title, at.x, at.y, at.scale)
    } else placeLogo(part.logo, plan.copy, mini.name, 1 - glide(turn, ...LOGO_COMES))
  }

  placePart(part.subtitle, plan.subtitle, meta.x, meta.y, meta.scale)
  if (plan.date) {
    const under = meta.x + (plan.date.x - plan.subtitle.x) * meta.scale
    const beside = meta.x + plan.subtitle.w * meta.scale + plan.mini.dateGap
    placePart(
      part.date,
      plan.date,
      lerp(under, beside, plan.dateWrapped ? either(glide(turn, ...DATE_OUT), glide(ahead, 0, 0.6)) : across),
      meta.y + (plan.date.y - plan.subtitle.y) * meta.scale * (1 - either(glide(turn, ...DATE_UP), glide(ahead, 0.55, 1))),
      meta.scale,
    )
  }
  if (plan.summary) {
    placePart(part.summary, plan.summary, plan.summary.x, headY + plan.metaBottom - head.y + summaryGap, 1)
    wipePart(part.summary, summaryGone)
  }
}

// The whole media box moves, so whatever else is drawn on the picture (its own
// opening motion, a canvas) stays on it. `from`: the box within it that is to
// have its corner at `x`, `y`.
function placePicture(media, plan, from, { x, y, scale }) {
  placePart(media, plan.media, x - (from.x - plan.media.x) * scale, y - (from.y - plan.media.y) * scale, scale)
}

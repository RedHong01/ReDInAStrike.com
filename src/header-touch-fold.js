// The site header's fold on a touch screen (Red, 30 December 2026: 「给触摸屏端的放大和缩小
// 做一下单独的优化，包括通用的安卓机型等」).
//
// On a quick pull the header's upper half stood off the screen, its words lay on the logo,
// and for up to half a second both were gone (recorded on an iPhone Duo). The script was
// late, and the inside, pinned in a box that is pinned itself, was left behind by Safari.
//
// So here the script draws nothing while the page moves. It works out the whole way of
// every part beforehand and hands it to the browser (scroll-clock.js): the logo's size,
// the middle everything stands about, each word's way from the column to the row
// (header-nav-fold.js, the same way as with a mouse). It goes with the finger 1:1: the
// beat behind (scroll-fold.js) is for the steps of a mouse wheel.
//
// Nothing is laid out on the way, only moved and scaled. Two layouts lie under it as
// ever, the large header's and the small one's, each sharp at its own end, where
// nothing moves it. Both have the whole way, so it does not matter when the one takes the
// other's place, and it is not seen. That is done while the page lies still: in the middle
// of a pull Chrome showed the parts for a frame where the script had last heard of them.
// Only Safari paints a small layer once and then enlarges the painting, so there the
// large layout is in place from the first frame of the way back.
//
// In a browser without such a clock the page draws the whole header by itself (`late`),
// lower edge and all. It comes a moment after the finger then, but as one piece: with
// only its edge moved by the browser, the logo stood cut off at the top until the script
// had caught up. So it does on a page that has been enlarged with two fingers: Safari's
// clock goes by the part of the window that is seen then, and the header is pinned in the
// window (enlarged-view.js).
import { hasScrollClock, scrollWay } from "./scroll-clock.js"

const FINGER = "(hover: none) and (pointer: coarse)"
// So many straight pieces make a word's curved way.
const PIECES = 24
// No scroll for so long: the page lies still.
const AT_REST_MS = 120
// So long a word takes to another way, and most of it in the first quarter (as with a
// mouse: GOING_OVER in header-nav-fold.js).
const GOES_OVER = { duration: 416, easing: "cubic-bezier(0.16, 1, 0.3, 1)", composite: "accumulate" }
const ENLARGES_PAINTINGS = typeof GestureEvent !== "undefined"

const clamp = (value, least, most) => Math.min(most, Math.max(least, value))
const linear = (from, to) => (at) => from + (to - from) * at
const px = (value) => `${value.toFixed(3)}px`

/**
 * `readMetrics()`: the header's two heights and logo sizes. `nav`: the menu's fold
 * (header-nav-fold.js). `setLayout(small)` puts the menu's column or row into effect,
 * `setStyle()` writes a property the header reads. `resync()` asks the page to say
 * again where the scroll stands (`sync()`), when a finger or a mouse has taken over.
 */
export function createHeaderTouchFold({ readMetrics, nav, setLayout, setStyle, resync }) {
  const root = document.documentElement
  // element -> its ways: moves, and what is cut off a line, which not every browser can
  // do beside the script, on its own.
  const ways = new Map()
  // The detail lines' ways. At rest a line is the spacing guard's (nav-spacing-guard.js).
  let lines = []
  // The words that go over from one way to another.
  const going = new Map()
  let distance = 0
  // Where the way ends: at `distance`, unless it is held.
  let reach = 0
  let held = false
  // The width of the window its parts were laid for.
  let wide = 0
  let finger = matchMedia(FINGER).matches
  let closer = false
  let on = false
  let small = false
  let progress = 0
  // Whether the words were on their way when they were last seen.
  let between = false
  let resting = 0

  const inner = () => document.querySelector(".header-inner")
  const brand = () => inner()?.querySelector(".brand")
  const list = () => inner()?.querySelector(".nav-list")

  // `looks`: how it looks at even places of the way, the first large, the last small.
  function send(element, looks, part = "move") {
    if (!element) return
    const stops = looks.map((look, index) => [index / (looks.length - 1) * reach, look])
    const own = ways.get(element) || {}
    if (own[part]) own[part].set(stops)
    else own[part] = scrollWay(element, stops)
    ways.set(element, own)
  }

  function drop(element) {
    for (const way of Object.values(ways.get(element) || {})) way.drop()
    ways.delete(element)
  }

  const clear = () => {
    for (const element of [...ways.keys()]) drop(element)
  }

  // On the way the words belong to it alone; at rest at the end their layout is for,
  // to that layout, with its hover, its detail line and the room that takes. That is
  // said beside the styles: an attribute that restyled the words in the middle of a
  // pull made Safari show them for two frames where they had been before.
  const onTheWay = () => (small ? progress < 1 : progress > 0)
  function mark() {
    const folding = between = onTheWay()
    if (list()) Object.assign(list(), { isFolding: folding, glide })
    for (const [detail, moves, cuts] of lines) {
      if (!folding) drop(detail)
      else if (!ways.has(detail)) {
        send(detail, moves)
        send(detail, cuts, "cut")
      }
    }
  }

  // A word chosen or a line typed part-way gives the words other ways. They go over to them
  // from where they are seen, and not in one frame. `off`: so far a word is from its new one.
  // That is added up with its way, move with move and size with size, and not said as a
  // `translate`: at both ends the words glide by that themselves (nav-spacing-guard.js), and
  // no browser begins to while a script has it. A word chosen right after such a pull went
  // 54 px in one frame.
  function goOver(item, off) {
    const before = going.get(item)
    const left = before ? 1 - (before.move.effect.getComputedTiming().progress ?? 1) : 0
    const x = off.x + left * (before?.x || 0)
    const y = off.y + left * (before?.y || 0)
    const scale = off.scale * (1 + left * ((before?.scale || 1) - 1))
    before?.move.cancel()
    going.delete(item)
    if (Math.hypot(x, y) < 0.3 && Math.abs(scale - 1) < 0.002) return
    const grown = off.grown * (scale - 1)
    going.set(item, { x, y, scale, grown, move: item.animate([
      { transform: `translate(${px(x)}, ${px(y)}) scale(${(1 + grown).toFixed(5)})` },
      { transform: "translate(0px, 0px) scale(1)" },
    ], GOES_OVER) })
  }

  function stand() {
    for (const { move } of going.values()) move.cancel()
    going.clear()
  }

  // How far to the right one of them still is of its place, and how many times as large. The
  // room for a line is worked out from where the words are painted (nav-spacing-guard.js).
  const glide = (item) => {
    const { x = 0, grown = 0, move } = going.get(item) || {}
    const left = move?.effect ? 1 - (move.effect.getComputedTiming().progress ?? 1) : 0
    return [x * left, 1 + grown * left]
  }

  // Where words that are to have other ways set out from, if they have lain still until now:
  // from where the layout has them. They have made room for a new line there, or are about to.
  // From the beginning of their old ways a pull right after a choice threw them back.
  const look = () => (between || !nav.stale() ? null : nav.rested(small))

  // The ways, seen from the layout in effect.
  function draw(rested = look()) {
    const metrics = readMetrics()
    distance = metrics.distance
    reach = held ? clamp(window.scrollY, 1, distance) : distance
    if (!ways.has(inner())) clear()
    const height = linear(metrics.fullHeight, metrics.compactHeight)
    const logo = linear(metrics.fullLogo, metrics.compactLogo)
    const lies = small
      ? { height: metrics.compactHeight, logo: metrics.compactLogo }
      : { height: metrics.fullHeight, logo: metrics.fullLogo }
    // The inside stands on the header's lower edge, which goes up with the page until the
    // header is small (styles.css). About the middle of what is still seen of the header
    // it stands half as far down as that has come up.
    send(inner(), [0, 1].map((at) => ({ transform: `translateY(${px((lies.height - height(at)) / 2)})` })))
    send(brand(), [0, 1].map((at) => ({ transform: `scale(${(logo(at) / lies.logo).toFixed(5)})` })))

    const words = nav.way(small, PIECES, (at) => ({ height: height(at), logo: logo(at) }), progress, rested) || []
    const kept = new Set([inner(), brand(), ...words.flatMap(({ item, detail, line }) => (line ? [item, detail] : [item]))])
    for (const element of [...ways.keys()]) if (!kept.has(element)) drop(element)
    lines = []
    for (const { item, detail, origin, frames, line, off } of words) {
      item.style.transformOrigin = origin
      send(item, frames.map(({ x, y, scale }) => ({ transform: `translate(${px(x)}, ${px(y)}) scale(${scale.toFixed(5)})` })))
      if (off) goOver(item, off)
      if (line) lines.push([detail, line.map(({ x, y, scale }) => ({ translate: `${px(x)} ${px(y)}`, scale: scale.toFixed(5) })), line.map(({ cut }) => ({ clipPath: cut }))])
    }
    // One that is on its way has the new one at once.
    for (const [detail, moves, cuts] of lines) if (ways.has(detail)) {
      send(detail, moves)
      send(detail, cuts, "cut")
    }
    mark()
  }

  function lay(next) {
    const rested = look()
    small = next
    const metrics = readMetrics()
    setStyle("--header-interior-logo-size", `${small ? metrics.compactLogo : metrics.fullLogo}px`)
    setStyle("--header-interior-height", `${small ? metrics.compactHeight : metrics.fullHeight}px`)
    setLayout(small)
    draw(rested)
  }

  // The window has another width, and for half a second the parts glide to their new places
  // (styles.css, data-layout-transition). Put into the other end's layout meanwhile they glided
  // there from the sizes they had, with their ways on top: as a phone was turned with the first
  // project open, the logo stood for a frame three times as large, above the header, and came
  // down again, the words with it. So they keep the one they are in until that is over. It
  // has the whole way as well.
  // And a small header stays small (`held`): the page is brought to its place at that width only
  // in the frames that follow (holdReadingPlace, main.js), and where it stood until then the logo
  // was half as large again. The way ends where the page is, and not further on.
  // (A scroll may be told before the change of width is: then it is seen by the width itself.)
  const glides = () => document.body.dataset.layoutTransition === "true"
  const settles = () => glides() || window.innerWidth !== wide

  // The layout for the end the header has come to, or is nearer to being large at. On the
  // way the boxes of the column's words, each as wide as the column, lie over the words
  // beside them: there only the words themselves answer a tap (styles.css).
  function rest() {
    resting = 0
    if (!on) return
    if (glides()) { resting = setTimeout(rest, AT_REST_MS); return }
    wide = window.innerWidth
    // (The page has not come so far: it goes by the scroll again.)
    if (held) { resync(); return }
    if (small !== progress >= 1) lay(progress >= 1)
    list()?.toggleAttribute("data-nav-between", progress > 0 && progress < 1)
  }

  function leave() {
    on = between = held = false
    clearTimeout(resting)
    resting = 0
    clear()
    stand()
    lines = []
    for (const item of list()?.querySelectorAll(".nav-item") || []) item.style.removeProperty("transform-origin")
    if (list()) list().isFolding = false
    list()?.removeAttribute("data-nav-between")
    delete root.dataset.headerFold
  }

  const took = (next) => {
    if (finger === next) return
    finger = next
    resync()
  }
  addEventListener("touchstart", () => took(true), { passive: true, capture: true })
  addEventListener("wheel", () => took(false), { passive: true, capture: true })
  // (A computer with a touch screen: whoever clicks with the mouse then has a mouse.)
  addEventListener("pointerdown", ({ pointerType }) => { if (pointerType === "mouse") took(false) }, { passive: true, capture: true })
  if (window.__RED_ENLARGED__) visualViewport.addEventListener("resize", () => {
    if (closer === window.__RED_ENLARGED__.now) return
    closer = !closer
    if (finger) resync()
  }, { passive: true })
  // Taken out of the browser's memory of pages, older Safaris leave the clock standing.
  addEventListener("pageshow", ({ persisted }) => {
    if (!persisted || !on) return
    clear()
    draw()
  })

  return {
    /**
     * The scroll stands at `next` (0 large, 1 small). `byScroll`: the header is where the
     * scroll has it, and not held anywhere by the page.
     */
    sync(next, byScroll) {
      // (Small, and not only in the small layout: on its way back to large it has that until the page lies still.)
      const waits = on && small && progress >= 1 && next < 1 && settles(), turned = waits !== held
      held = waits
      progress = held ? 1 : next
      if (!(hasScrollClock && finger && !closer && byScroll && inner() && list())) {
        if (on) leave()
        return
      }
      if (!on) {
        on = true
        // While a mouse had the header the page laid it out by itself (main.js, setHeaderNavLayout).
        // Taken for the other end's, the places of the words were theirs in the other layout, and
        // all five jumped there for a frame as the finger came down.
        small = document.body.dataset.headerCompact === "true"
        nav.release()
        root.dataset.headerFold = "touch"
        wide = window.innerWidth
        lay(progress >= 1)
      } else if (turned || distance !== readMetrics().distance || !ways.has(inner())) lay(settles() ? small : progress >= 1)
      else if (small && progress < 1 && ENLARGES_PAINTINGS && !settles()) lay(false)
      // A word chosen or a line typed just before the pull. (While the header stays at one
      // end the words are their layout's, and glide by that.)
      else if ((between || onTheWay()) && nav.stale()) draw()
      else mark()
      clearTimeout(resting)
      resting = setTimeout(rest, AT_REST_MS)
    },
    /**
     * Something in the menu is not what the ways were made for. They are made anew at
     * once: a line of which the first letter has been typed was seen for a frame in the
     * size its layout gives it. (The header may have other heights by now, too: a phone
     * that has been turned.)
     */
    again() {
      if (on) lay(small)
    },
    /** Run `task` with the words where their layout has them. */
    bare(task) {
      const held = [...ways]
        .filter(([element]) => element !== inner() && element !== brand())
        .flatMap(([, own]) => Object.values(own).flatMap((way) => way.animations))
        .concat([...going.values()].map(({ move }) => move))
        .map((animation) => [animation, animation.effect])
      for (const [animation] of held) animation.effect = null
      try {
        return task()
      } finally {
        for (const [animation, effect] of held) animation.effect = effect
      }
    },
    /** Whether the browser draws the header's inside. */
    get on() { return on },
    /** It is a finger that moves the page. */
    get finger() { return finger },
    /** A finger moves it, and the browser cannot take the inside along with it. */
    get late() { return finger && (closer || !hasScrollClock) },
  }
}

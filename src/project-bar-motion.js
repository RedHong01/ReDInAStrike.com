// How a project's bar comes and goes (Red, 2026-12-22).
//
// In order: the bar's ground runs full bleed first, then what is printed on it
// comes up where it belongs. Going back is the same way round the other end.
//
// What comes in is the bar itself, not a picture of it. It stands in its place
// from the first frame on, pinned under the site header and folded as far as
// the page position asks, and only its clip moves: a strip on the card's side
// of the screen that grows to the full width, with the row that was clicked
// pushed out ahead of it. One pixel of scroll takes one pixel off a pinned bar
// as the header takes one pixel more of the row beside it, so their lower
// edges stay on one line by themselves, no matter how far the page is scrolled
// or whether it is still moving. Nothing is handed over on landing.
//
// One clock paints it all, and everything in main.js that rides the bar's edge
// (the row, the cards below, the rules) is written in the same frame.

import { sideGround } from "./side-strip.js"

// The clock counts painted frames. The first one shows things as they were
// clicked; a slow frame after it may take this long, no more, so a busy page
// delays the motion and never makes it skip.
const LONGEST_STEP_MS = 50
const FIRST_STEP_MS = 17

/**
 * `paint(at)` draws the state at `at` ms, in every frame, 0 first, and answers
 * whether everything has arrived; `land()` follows in that same frame.
 */
export function runProjectBarClock({ paint, land }) {
  let at = 0
  let last = 0
  let frame = 0
  let over = false
  const end = () => {
    over = true
    cancelAnimationFrame(frame)
  }
  const next = (time) => {
    if (over) return
    if (last) at += Math.min(time - last, at ? LONGEST_STEP_MS : FIRST_STEP_MS)
    last = time
    const arrived = paint(at)
    if (over) return
    if (!arrived) {
      frame = requestAnimationFrame(next)
      return
    }
    end()
    land?.()
  }
  paint(0)
  frame = requestAnimationFrame(next)
  return {
    /** Stop where it is; false if it was over already. */
    cancel() {
      if (over) return false
      end()
      return true
    },
    /** Land now (a hidden tab has lost its frames). */
    settle() {
      if (over) return
      end()
      paint(Infinity)
      land?.()
    },
  }
}

/** An easing as a function of the time passed (0 to 1), asked of the browser. */
export function projectBarCurve(easing) {
  // It has no target and is never played, only asked where it is at a time.
  const curve = new Animation(new KeyframeEffect(null, null, { duration: 1000, easing, fill: "both" }))
  return (time) => {
    if (time <= 0) return 0
    if (time >= 1) return 1
    curve.currentTime = time * 1000
    return curve.effect.getComputedTiming().progress ?? time
  }
}

/**
 * The bar's ground, as far as its edge has got. `share` is the part of the way
 * the edge still has to go (1 out of sight, 0 full bleed); `lower` is how much
 * of the bar's lower end is not there yet, in px. Where cards stack, the bar is
 * taller than the card it takes the place of; on a phone held sideways it is
 * lower than the card, and below 0 its ground reaches that much further down,
 * to the cards below, which still have to come up.
 */
export function projectBarGround(bar, side, flowTop = Number.NaN) {
  const color = getComputedStyle(bar).backgroundColor
  // One pixel row more at the top: a pinned bar's ground reaches up under the
  // header (styles.css, data-project-preview-header-seam).
  const upper = bar.hasAttribute("data-project-preview-header-seam") || bar.hasAttribute("data-project-bar-push") ? "-1px" : "0px"
  // On the iPhone Duo's outer screen it goes on past the page (side-strip.js).
  // `flowTop`: where the bar would lie, on screen, if nothing held it at the header.
  const beside = sideGround(bar, flowTop)
  return {
    paint(share, lower = 0) {
      // As far as the bar is wide, which is the window unless a layout says otherwise;
      // what of that is not the bar's own is left on its far side.
      const travel = `calc(${(share * 100).toFixed(4)} * var(--project-bar-hundredth, 1vw)${side === "right" ? "" : " - var(--project-bar-beyond, 0px)"})`
      beside?.paint(share, Math.max(0, lower), side)
      const end = `${lower.toFixed(2)}px`
      bar.style.setProperty("clip-path", side === "right" ? `inset(${upper} 0px ${end} ${travel})` : `inset(${upper} ${travel} ${end} 0px)`, "important")
      if (lower < 0) bar.style.setProperty("box-shadow", `0 ${(-lower).toFixed(2)}px 0 0 ${color}, 0 -1px 0 0 ${color}`, "important")
      else bar.style.removeProperty("box-shadow")
    },
    /** A script has moved the page by a step (main.js, seatBar). */
    follow() { beside?.follow() },
    clear() {
      beside?.remove()
      bar.style.removeProperty("clip-path")
      bar.style.removeProperty("box-shadow")
    },
  }
}

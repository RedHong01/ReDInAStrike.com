// The page enlarged with two fingers on an iPhone or iPad (Red, 30 December 2026:
// 「给触摸屏端的放大和缩小做一下单独的优化」).
//
// Safari calls the part of the page that is seen then "the window". innerWidth and
// innerHeight shrink with the pinch, and every step of it sends a `resize`. The site took
// that for a window made narrower: it set itself out anew some forty times in one pinch,
// and to keep the reader's place it scrolled the page away under the fingers. But nothing
// has another place on an enlarged page. Every other browser goes on giving the size of the
// window the page is laid out in, and here so does Safari.
//
// It stands before every other script that listens for a `resize`.
(() => {
  const view = window.visualViewport
  if (!view || typeof GestureEvent === "undefined" || !navigator.maxTouchPoints) return

  const enlarged = () => Math.abs(view.scale - 1) > 0.002
  // The window as it was when the page was last told of it. Reckoned back from the part
  // that is seen it is out by a pixel now and then.
  const last = { innerWidth, innerHeight }
  const near = (name, size) => Math.abs(size - last[name]) < 3
  for (const [name, side] of [["innerWidth", "width"], ["innerHeight", "height"]]) {
    const own = Object.getOwnPropertyDescriptor(window, name)
    if (!own?.get || !own.configurable) return
    Object.defineProperty(window, name, {
      ...own,
      get() {
        if (!enlarged()) return own.get.call(window)
        const size = Math.round(view[side] * view.scale)
        return near(name, size) ? last[name] : size
      },
    })
  }

  // (For the styles.)
  const mark = () => document.documentElement.toggleAttribute("data-enlarged", view.scale > 1.002)
  view.addEventListener("resize", mark)

  let was = false
  addEventListener("resize", (event) => {
    const now = enlarged()
    if (event.isTrusted && (now || was) && near("innerWidth", innerWidth) && near("innerHeight", innerHeight)) {
      event.stopImmediatePropagation()
    } else Object.assign(last, { innerWidth, innerHeight })
    was = now
  })

  window.__RED_ENLARGED__ = {
    /** Whether the page is enlarged now. */
    get now() { return enlarged() },
    /**
     * How much of the window lies above the part that is seen. scrollY and every element's
     * place are told from that part; what is pinned is pinned in the window.
     */
    get past() { return enlarged() ? view.offsetTop : 0 },
  }
})()

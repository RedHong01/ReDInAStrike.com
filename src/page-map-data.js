// What the page map (page-map.js) knows about a booklet: its pages in reading
// order, taken from the same list the live book is made of
// (print-mockup-data.js), and the light pictures that stand for them
// (scripts/make-page-map-pictures.mjs).
import { bookletFolios } from "./booklet-folios.js"
import { printPublications } from "./print-mockup-data.js"

export const MAP_WIDTHS = [320, 640]

/**
 * Every page of a booklet, first cover to last: its place among them (which
 * names its small pictures), the page number a reader knows it by, its picture
 * (`crop` says which part of it, where one file holds a spread), the large one,
 * the small ones, and what it shows.
 */
export function mapPages(id) {
  const book = printPublications[id]
  return book.pages.map((page, i) => {
    // A cover of two sheets (Enlargements) is shown as they lie together.
    const over = i === 0 ? book.wrapper?.front : i === book.pages.length - 1 ? book.wrapper?.back : null
    return {
      number: i + 1,
      folio: bookletFolios[id][i],
      src: over?.fallback || page.src,
      hd: over ? over.fallback.replace("booklets/", "booklets/hd/") : page.hd,
      crop: over ? undefined : page.crop,
      alt: over?.alt || page.alt,
      small: (width) => `assets/booklets/map/${id}-${String(i + 1).padStart(2, "0")}-${width}.webp`,
    }
  })
}

/**
 * The booklet as its open sheets, two pages each: first the cover laid open,
 * back on the left and front on the right, as it was printed; then every
 * spread. `ratio` is a sheet's width over its height; `leaves`, how many lie
 * over the booklet's own cover in the live book (a wrapper is one).
 */
export function mapBook(id) {
  const pages = mapPages(id)
  const last = pages.length
  const sheets = [[pages[last - 1], pages[0]]]
  for (let i = 1; i < last - 1; i += 2) sheets.push([pages[i], pages[i + 1]])
  return { title: printPublications[id].title, ratio: 2 / printPublications[id].aspect, leaves: printPublications[id].wrapper ? 1 : 0, sheets }
}

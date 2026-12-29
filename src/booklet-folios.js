// The page numbers of the booklets, one for each page, first cover to last.
//
// A booklet is counted twice. The printer counts every page, covers and all:
// the front cover is the first of sixteen. The reader counts from the first
// right-hand page inside. That one is page 1, so the page facing it is page 0,
// odd numbers stand on the right, and the covers have names in place of
// numbers (C1 to C4: front, inside front, inside back, back).
//
// The site says the reader's number, the way each booklet prints it. A page
// that prints none is still counted. (reference/booklet-page-numbers.md)
const run = (from, to, digits = 1) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i).padStart(digits, "0"))

export const bookletFolios = {
  // Prints I to IV for the pages before the first story, then starts at 1.
  pitchfork: ["C1", "I", "II", "III", "IV", ...run(0, 13), "C4"],
  // Prints none.
  specimen: ["C1", ...run(0, 13), "C4"],
  enlargements: ["C1", ...run(0, 13, 2), "C4"],
  // Prints C2 and C3 inside its covers.
  offscreen: ["C1", "C2", ...run(1, 8, 2), "C3", "C4"],
  hohhot: ["C1", ...run(0, 13, 2), "C4"],
}

const covers = { C1: "front cover", C2: "inside front cover", C3: "inside back cover", C4: "back cover" }

/** A page in words, inside a sentence: "page 06", "front cover". */
export const sayPage = (folio) => covers[folio] || `page ${folio}`

/** One page, or two that face each other: "Pages 06–07". */
export function sayPages(folios) {
  const words = folios.length > 1 && !folios.some((folio) => covers[folio]) ? `pages ${folios.join("–")}` : folios.map(sayPage).join(", ")
  return words[0].toUpperCase() + words.slice(1)
}

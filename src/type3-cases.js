// The three Type 3 projects (ArtCenter, Fall 2026): Enlargements, OFF SCREEN and
// Hohhot, as cards of the catalogue. Their inside pages are in project-pages.js.
// Page images are rendered from the final print PDFs in the course folder:
// reference/projects/type3-HANDOFF.md lists each source.

export const type3Projects = [
  {
    pageTitle: "Enlargements",
    displayTitle: "Biographical Brochure",
    date: "10/12/2026",
    path: "/enlargements",
    typeSystem: "enlargements",
    navHash: "graphic",
    // The booklet itself, rice paper over newsprint as it lies closed, drawn by
    // the print engine: it opens on the card (scripts/make-card-pages.mjs).
    image: "assets/booklets/card/enlargements-cover.webp",
    // The bar's, as it was: on its own paper's tone the cover lost its edges.
    mediaBackground: "#ffffff",
    titleLogo: "assets/case-study/title-logos/enlargements.svg",
    imagePosition: "center bottom",
    // Print pieces sit whole on the card's ground instead of being cropped to
    // its edges with their type against them (Red, 2026-12-19; main.js).
    imageFit: "contain",
    imageScale: 0.86,
  },
  {
    pageTitle: "OFF SCREEN",
    displayTitle: "Film Series Poster and Brochure",
    date: "12/12/2026",
    path: "/off-screen",
    navHash: "graphic",
    // The brochure, not the poster: it opens on the card (Red, 2026-12-28). The
    // poster is the first thing under the booklet in the article.
    image: "assets/booklets/offscreen-01.jpg",
    titleLogo: "assets/case-study/title-logos/off-screen.svg",
    imagePosition: "center top",
    // Red's picks (13 Dec): the bar, and the drawer's lead, wear the red PET
    // film of the print mockup: the bare film red of the film pages
    // (offscreen-film-*.jpg), not the paper's brighter red. The drawer under it
    // is the poster's own light grey. The card has no ground (projectBooklet).
    mediaBackground: "#b0141f",
    drawerSurface: "#dadada",
    imageFit: "contain",
    imageScale: 0.86,
  },
  {
    pageTitle: "Hohhot",
    displayTitle: "Typeface and Conference Identity",
    date: "12/13/2026",
    path: "/hohhot",
    typeSystem: "hohhot",
    navHash: "graphic",
    image: "assets/booklets/hohhot-01.jpg",
    mediaBackground: "#000000",
    imagePosition: "center top",
    imageFit: "contain",
    imageScale: 0.86,
  },
]

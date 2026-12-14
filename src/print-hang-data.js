// Hanging print scenes on the site (src/print-hang.js), by the id a drawer
// section names in data-print-hang. Artwork is rendered from Red's print
// files: the builder and the source list are outside the repository
// (reference/projects/print-hang-HANDOFF.md says where).
const art = (name) => `assets/print-hang/${name}`

export const hangScenes = {
  // Hohhot (Type 3, final of 13 December 2026): the 6 × 9 in badge, front
  // and back, on two cords through eyelets, and on a lanyard and a clip.
  "hohhot-badge-cord": {
    kind: "badges",
    hardware: "cord",
    title: "On a cord",
    label: "The Hohhot conference badge, front and back, hanging from two black cords through metal eyelets",
    art: { front: art("hohhot-badge-front.jpg"), back: art("hohhot-badge-back.jpg") },
  },
  "hohhot-badge-lanyard": {
    kind: "badges",
    hardware: "lanyard",
    title: "On a lanyard",
    label: "The Hohhot conference badge, front and back, hanging from a black lanyard and a metal clip",
    art: { front: art("hohhot-badge-front.jpg"), back: art("hohhot-badge-back.jpg") },
  },
  // The 36 × 72 in poster in its two colourways as street banners, white on
  // black to the left of the pole and black on white to the right.
  "hohhot-banners": {
    kind: "banners",
    title: "On a street pole",
    label: "The two Hohhot posters as banners on a black street pole, white on black on the left and black on white on the right",
    art: { left: art("hohhot-poster-white-on-black.png"), right: art("hohhot-poster-black-on-white.png") },
  },
}

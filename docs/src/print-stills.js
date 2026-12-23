// Written by scripts/capture-print-stills.mjs. Do not edit by hand.
// The print engine's own first frame of the spread each case study opens on,
// with its shadow (WebP with alpha). It lies in the drawer until the live book
// is ready, so it has to be captured again when an artwork, a stock, the light
// or the camera changes.
export const printStills = {
  pitchfork: {
    start: 2,
    aspect: 1.29474,
    alt: "Pitchfork. Pages 4–5 / 20. Pitchfork page 5",
    open: "assets/print-stills/pitchfork-open.webp",
    folded: "assets/print-stills/pitchfork-folded.webp"
  },
  specimen: {
    start: 1,
    aspect: 1.31119,
    alt: "Untitled Sans. Pages 2–3 / 16. Untitled Sans specimen page 3",
    open: "assets/print-stills/specimen-open.webp",
    folded: "assets/print-stills/specimen-folded.webp"
  },
  enlargements: {
    start: 2,
    aspect: 1.29448,
    alt: "Enlargements. Pages 2–3 / 16. Enlargements page 1",
    open: "assets/print-stills/enlargements-open.webp",
    folded: "assets/print-stills/enlargements-folded.webp"
  },
  offscreen: {
    start: 1,
    aspect: 2,
    alt: "OFF SCREEN. Pages 2–3 / 12. OFF SCREEN brochure page 1, silver on red film",
    open: "assets/print-stills/offscreen-open.webp",
    folded: "assets/print-stills/offscreen-folded.webp"
  },
  hohhot: {
    start: 4,
    aspect: 1.5453,
    alt: "Hohhot. Pages 8–9 / 16. Hohhot specimen page 9",
    open: "assets/print-stills/hohhot-open.webp",
    folded: "assets/print-stills/hohhot-folded.webp"
  }
}

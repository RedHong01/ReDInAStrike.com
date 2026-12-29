// Written by scripts/capture-print-stills.mjs. Do not edit by hand.
// The print engine's own first frame of the spread each case study opens on,
// with its shadow (WebP with alpha). It lies in the drawer until the live book
// is ready, so it has to be captured again when an artwork, a stock, the light
// or the camera changes. paper: the outline of the folded book in its picture.
export const printStills = {
  pitchfork: {
    start: 2,
    aspect: 1.29474,
    alt: "Pitchfork. Pages 4–5 / 20. Pitchfork page 5",
    open: "assets/print-stills/pitchfork-open.webp",
    folded: "assets/print-stills/pitchfork-folded.webp",
    paper: "polygon(21.8% 89.1%,91.3% 89.1%,91.3% 12.7%,69.5% 6.7%,57.0% 4.5%,15.2% 12.6%,8.6% 12.6%,18.4% 89.2%)"
  },
  specimen: {
    start: 1,
    aspect: 1.31119,
    alt: "Untitled Sans. Pages 2–3 / 16. Untitled Sans specimen page 3",
    open: "assets/print-stills/specimen-open.webp",
    folded: "assets/print-stills/specimen-folded.webp",
    paper: "polygon(21.8% 89.1%,91.2% 89.1%,91.2% 12.5%,57.3% 4.6%,15.2% 12.4%,8.6% 12.4%,18.4% 89.2%)"
  },
  enlargements: {
    start: 2,
    aspect: 1.29448,
    alt: "Enlargements. Pages 2–3 / 16. Enlargements page 1",
    open: "assets/print-stills/enlargements-open.webp",
    folded: "assets/print-stills/enlargements-folded.webp",
    paper: "polygon(21.6% 89.0%,91.1% 89.0%,91.1% 12.6%,70.0% 6.9%,58.0% 4.6%,15.2% 12.5%,8.8% 12.5%,18.2% 89.1%)"
  },
  offscreen: {
    start: 1,
    aspect: 2,
    alt: "OFF SCREEN. Pages 2–3 / 12. OFF SCREEN brochure page 1, silver on red film",
    open: "assets/print-stills/offscreen-open.webp",
    folded: "assets/print-stills/offscreen-folded.webp",
    paper: "polygon(24.2% 90.6%,93.6% 90.6%,93.6% 7.3%,49.0% 3.4%,15.2% 7.2%,6.2% 7.2%,20.7% 90.8%)"
  },
  hohhot: {
    start: 4,
    aspect: 1.5453,
    alt: "Hohhot. Pages 8–9 / 16. Hohhot specimen page 9",
    open: "assets/print-stills/hohhot-open.webp",
    folded: "assets/print-stills/hohhot-folded.webp",
    paper: "polygon(23.2% 89.9%,92.7% 89.9%,92.7% 10.4%,72.5% 6.3%,69.5% 5.8%,58.8% 4.4%,51.9% 4.0%,15.2% 10.3%,7.2% 10.3%,19.8% 90.0%)"
  }
}

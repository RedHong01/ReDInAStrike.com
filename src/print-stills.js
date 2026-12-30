// Written by scripts/capture-print-stills.mjs. Do not edit by hand.
// The print engine's own first frame of the spread each case study opens on,
// with its shadow (WebP with alpha). It lies in the drawer until the live book
// is ready, so it has to be captured again when an artwork, a stock, the light
// or the camera changes. paper: the outline of the folded book in its picture;
// rise: how much lower than the middle of its stage it lies, in page widths.
export const printStills = {
  pitchfork: {
    start: 2,
    aspect: 1.29474,
    alt: "Pitchfork. Pages III–IV. Pitchfork page IV",
    open: "assets/print-stills/pitchfork-open.webp",
    folded: "assets/print-stills/pitchfork-folded.webp",
    paper: "polygon(21.6% 89.4%,91.0% 89.4%,91.0% 13.0%,71.4% 13.0%,70.2% 7.0%,59.3% 8.4%,58.0% 4.7%,20.0% 13.0%,20.1% 12.9%,18.7% 12.9%,17.4% 13.0%,16.1% 13.0%,14.8% 13.1%,13.6% 13.1%,12.4% 13.2%,11.3% 13.3%,10.5% 13.5%,10.0% 13.7%,19.0% 89.3%,20.1% 89.5%)",
    rise: 0.0963
  },
  specimen: {
    start: 1,
    aspect: 1.31119,
    alt: "Untitled Sans. Pages 0–1. Untitled Sans specimen page 1",
    open: "assets/print-stills/specimen-open.webp",
    folded: "assets/print-stills/specimen-folded.webp",
    paper: "polygon(21.5% 89.5%,91.0% 89.5%,91.0% 12.9%,60.8% 12.9%,58.2% 4.8%,20.4% 12.9%,20.1% 12.8%,18.7% 12.8%,17.4% 12.9%,16.1% 12.9%,14.8% 13.0%,13.6% 13.0%,12.4% 13.1%,11.3% 13.2%,10.5% 13.4%,10.1% 13.6%,18.9% 89.4%,20.1% 89.6%)",
    rise: 0.0948
  },
  enlargements: {
    start: 2,
    aspect: 1.29448,
    alt: "Enlargements. Pages 00–01. Enlargements page 01",
    open: "assets/print-stills/enlargements-open.webp",
    folded: "assets/print-stills/enlargements-folded.webp",
    paper: "polygon(21.4% 89.4%,90.8% 89.4%,90.8% 13.0%,71.7% 13.0%,70.6% 7.2%,60.1% 8.5%,58.9% 4.9%,20.3% 13.0%,19.9% 12.9%,18.5% 12.9%,17.2% 13.0%,15.9% 13.0%,14.6% 13.1%,13.4% 13.2%,12.2% 13.3%,11.2% 13.4%,10.5% 13.5%,10.2% 13.7%,18.8% 89.3%,19.9% 89.4%)",
    rise: 0.0947
  },
  offscreen: {
    start: 1,
    aspect: 2,
    alt: "OFF SCREEN. Inside front cover, page 01. OFF SCREEN brochure page 01, silver on red film",
    open: "assets/print-stills/offscreen-open.webp",
    folded: "assets/print-stills/offscreen-folded.webp",
    paper: "polygon(23.8% 92.5%,93.3% 92.5%,93.3% 9.2%,52.0% 9.2%,50.3% 5.2%,23.0% 9.2%,22.3% 9.0%,20.9% 9.0%,19.6% 9.1%,18.2% 9.1%,16.9% 9.1%,15.6% 9.2%,14.3% 9.2%,13.0% 9.3%,11.8% 9.4%,10.6% 9.4%,9.5% 9.5%,8.6% 9.6%,8.0% 9.8%,7.7% 9.9%,21.1% 92.5%,22.4% 92.6%)",
    rise: 0.0575
  },
  hohhot: {
    start: 4,
    aspect: 1.5453,
    alt: "Hohhot. Pages 06–07. Hohhot specimen page 07",
    open: "assets/print-stills/hohhot-open.webp",
    folded: "assets/print-stills/hohhot-folded.webp",
    paper: "polygon(22.9% 90.8%,92.4% 90.8%,92.4% 11.3%,73.8% 11.3%,73.1% 7.2%,70.3% 7.5%,70.2% 6.7%,60.6% 7.7%,59.8% 5.3%,53.8% 6.3%,53.1% 4.7%,20.8% 11.3%,21.4% 11.2%,20.1% 11.3%,18.7% 11.3%,17.4% 11.3%,16.1% 11.4%,14.8% 11.4%,13.5% 11.5%,12.3% 11.6%,11.2% 11.7%,10.1% 11.8%,9.3% 11.9%,8.9% 12.1%,8.8% 12.2%,20.3% 90.7%,21.5% 90.8%)",
    rise: 0.0844
  }
}

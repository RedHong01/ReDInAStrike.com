// Pages are in reading order, not printer's imposition order. UV crops reuse
// the original spread files without recompressing the artwork.
const image = (book, index) => `assets/booklets/${book}-${String(index).padStart(2, "0")}.jpg`
// hd: the same image at up to 3072 px on its long edge (Pitchfork: the
// original spread exports), loaded only for pages on screen while zoomed in
// or when a page is drawn larger than its base image (see the renderer's
// detail textures).
const detail = (book, index) => `assets/booklets/hd/${book}-${String(index).padStart(2, "0")}.jpg`

export const printPublications = {
  pitchfork: {
    title: "Pitchfork",
    subtitle: "Magazine · 20 pages",
    aspect: 1700 / 1313,
    pageWidthMm: 215.9,
    // Red printed it on a regular colour laser on bond, every black as rich black.
    stock: "laserBond",
    pages: [
      { src: image("pitchfork", 1), alt: "Pitchfork front cover" },
      ...Array.from({ length: 9 }, (_, i) => [
        { src: image("pitchfork", i + 2), hd: detail("pitchfork", i + 2), crop: [0, 0.5], alt: `Pitchfork page ${i * 2 + 2}` },
        { src: image("pitchfork", i + 2), hd: detail("pitchfork", i + 2), crop: [0.5, 0.5], alt: `Pitchfork page ${i * 2 + 3}` },
      ]).flat(),
      { src: image("pitchfork", 11), alt: "Pitchfork back cover" },
    ],
  },
  specimen: {
    title: "Untitled Sans",
    subtitle: "Type specimen · 16 pages",
    aspect: 1500 / 1156,
    pageWidthMm: 215.9,
    // Printed like Pitchfork: colour laser on bond, every black as rich black.
    stock: "laserBond",
    pages: Array.from({ length: 16 }, (_, i) => ({
      src: image("specimen", i + 1), hd: detail("specimen", i + 1), alt: `Untitled Sans specimen page ${i + 1}`,
    })),
  },
  // The three Type 3 booklets (src/type3-cases.js). One image per page,
  // rendered from the final print PDFs at the per-texture budget, so none is
  // resampled on upload. Labels follow each book's own folios.
  enlargements: {
    title: "Enlargements",
    subtitle: "Brochure · 16 pages",
    aspect: 1688 / 1304,
    pageWidthMm: 215.9,
    // Shown on rough newsprint, Red's pick (12 Dec): the paper of a drawing pad.
    stock: "newsprintRough",
    pages: ["front cover", "C2", ...Array.from({ length: 12 }, (_, i) => `page ${i + 1}`), "C3", "back cover"].map((label, i) => ({
      src: image("enlargements", i + 1), hd: detail("enlargements", i + 1), alt: `Enlargements ${label}`,
    })),
  },
  offscreen: {
    title: "OFF SCREEN",
    subtitle: "Brochure · 12 pages",
    aspect: 2096 / 1048,
    pageWidthMm: 139.7,
    // Regular matte inkjet paper, Red's pick (12 Dec). Each leaf is one 11 × 11 in
    // sheet printed on one side and French-folded at the fore-edge: two plies.
    stock: "inkjetMatte",
    plies: 2,
    pages: ["front cover", "C2", ...Array.from({ length: 8 }, (_, i) => `page ${i + 1}`), "C3", "back cover"].map((label, i) => ({
      src: image("offscreen", i + 1), hd: detail("offscreen", i + 1), alt: `OFF SCREEN brochure ${label}`,
    })),
    // The silver version (Red's idea of 26 Oct): the same sheets on red PET
    // film printed with one UV metallic silver. Its pages come from the
    // two-ink candidate whose grey ink is the light silver itself ("light
    // grey + red pictures", 12 Dec), the only one a real silver can print:
    // silver = grey x (1 − red), so the red is the bare film and red over
    // silver knocks the silver out. Each image is a flat preview, film red to
    // silver grey; the film shader reads the silver back from its green.
    versions: [
      { id: "paper", label: "Paper" },
      {
        id: "film", label: "Red film", stock: "redPetSilver",
        pages: ["front cover", "C2", ...Array.from({ length: 8 }, (_, i) => `page ${i + 1}`), "C3", "back cover"].map((label, i) => ({
          src: image("offscreen-film", i + 1), hd: detail("offscreen-film", i + 1), alt: `OFF SCREEN brochure ${label}, silver on red film`,
        })),
      },
    ],
  },
  hohhot: {
    title: "Hohhot",
    subtitle: "Type specimen and city guide · 16 pages",
    aspect: 1842 / 1192,
    pageWidthMm: 139.7,
    stock: "uncoated",
    pages: Array.from({ length: 16 }, (_, i) => ({
      src: image("hohhot", i + 1), hd: detail("hohhot", i + 1), alt: `Hohhot specimen page ${i + 1}`,
    })),
  },
}

// Stocks are art direction, except where a publication says how it was
// printed. caliper µm, gsm g/m², modulus GPa (in-plane elastic modulus, typical for the
// class of paper). Together they set the bending length that drives the turn.
// inkBlack is the deepest reflectance ink reaches on the stock; inkSaturation
// is how much colour survives absorption into it.
// Optional, for stocks whose fibre shows (all default to the wood-pulp sheet):
// fibre names the fibre tile (print-paper-renderer.js FIBRES); formation
// (0..1) is how much its cloudy density shows in light passing through the
// sheet and in the reverse print showing through; back multiplies grain and
// roughness on versos, for a sheet with a smooth side and a rougher side;
// flecks and pits (0..1) scale the specks and pits of a fibre tile that has
// them; spread (0..1) is how far ink spreads into an absorbent sheet.
// A publication's plies (2) makes each leaf a French-folded sheet.
// toner (0..1) says the print is fused toner lying on the sheet, so its gloss
// follows how much toner is laid down, not how dark the print looks.
export const paperStocks = {
  uncoated: { label: "Uncoated 120 gsm", tint: [1, 0.993, 0.972], grain: 0.5, roughness: 0.8, inkGloss: 0.1, showThrough: 0.03, caliper: 150, gsm: 120, modulus: 4.2, curl: 0.5, inkBlack: 0.03, inkSaturation: 0.93 },
  coated: { label: "Silk coated 150 gsm", tint: [1, 0.998, 0.992], grain: 0.18, roughness: 0.42, inkGloss: 0.55, showThrough: 0.012, caliper: 130, gsm: 150, modulus: 5.6, curl: 0.5, inkBlack: 0.012, inkSaturation: 1 },
  newsprint: { label: "Newsprint 52 gsm", tint: [0.95, 0.925, 0.86], grain: 0.72, roughness: 0.9, inkGloss: 0.03, showThrough: 0.1, caliper: 80, gsm: 52, modulus: 3, curl: 0.5, inkBlack: 0.075, inkSaturation: 0.8 },
  card: { label: "Card 300 gsm", tint: [0.995, 0.99, 0.975], grain: 0.4, roughness: 0.7, inkGloss: 0.16, showThrough: 0, caliper: 350, gsm: 300, modulus: 5, curl: 0.5, inkBlack: 0.025, inkSaturation: 0.96 },
  // After Strathmore 300 Series Newsprint, Rough (32 lb / 52 gsm, natural;
  // Jerry's 47724), a drawing pad for charcoal and practice sketches.
  // Groundwood: short, stiff fibre fragments, shives and fines, left
  // uncalendered for the rough grade, so a crinkle of short fibres over a
  // hammered tooth (fibre "groundwood"), with specks of bark and dirt
  // (flecks) and pits that ink and toner do not reach (pits). Unbleached
  // mechanical pulp is a warm light grey (newsprint runs at 57–60 % ISO
  // brightness, about L* 88, b* +7). Opaque for its weight but thin; it
  // drinks ink, which spreads (spread): tints darken, edges soften, and black
  // prints soft and greyish. Caliper assumes an uncalendered bulk of about
  // 1.65 cm³/g; modulus a groundwood sheet's, so it drapes like newsprint.
  newsprintRough: { label: "Newsprint rough 52 gsm", tint: [0.898, 0.875, 0.824], grain: 0.8, roughness: 0.93, inkGloss: 0.02, showThrough: 0.07, caliper: 86, gsm: 52, modulus: 2.8, curl: 0.55, inkBlack: 0.07, inkSaturation: 0.78, fibre: "groundwood", formation: 0.35, flecks: 0.7, pits: 0.15, spread: 0.5 },
  // After Epson Presentation Paper Matte (27 lb / 102 gsm, 4.9 mil, ISO
  // brightness 90, opacity 90 %), the regular matte-coated inkjet sheet. A
  // microporous silica coating hides the fibre and takes the ink into its
  // pores: an even, flat surface, white with a faint cool cast, no gloss and
  // no differential gloss; ink stays where it lands, crisp and saturated,
  // its black deep for a matte sheet (Dmax about 1.6). Coated paper is limp
  // for its weight.
  inkjetMatte: { label: "Inkjet matte 102 gsm", tint: [0.96, 0.964, 0.985], grain: 0.1, roughness: 0.84, inkGloss: 0.03, showThrough: 0.05, caliper: 124, gsm: 102, modulus: 4.6, curl: 0.5, inkBlack: 0.024, inkSaturation: 0.97 },
  // After Yasutomo's Japanese Sketch Paper pad (9 × 12 in, 47 lb / 70 gsm,
  // white; Blick 12236-1023): machine-made, unsized, bleached, of paper
  // mulberry (kozo) with wood pulp. Its users find it thin but very strong,
  // soft enough to dent under a pencil and to keep a fold, very absorbent
  // (ink feathers, colour sinks in), translucent enough for a brown card to
  // show through, with a smooth side and a rougher side. The listing's white
  // photographs neutral. Long kozo fibres give the cloudy look-through.
  // Caliper assumes the bulk of a lightly pressed washi (about 1.6 cm³/g);
  // modulus that of an unsized sheet as dense as newsprint, so it drapes
  // between newsprint and silk coated.
  washi: { label: "Washi sketch 70 gsm", tint: [0.985, 0.982, 0.976], grain: 0.42, roughness: 0.86, inkGloss: 0.02, showThrough: 0.11, caliper: 115, gsm: 70, modulus: 2.8, curl: 0.55, inkBlack: 0.042, inkSaturation: 0.86, fibre: "kozo", formation: 0.85, back: { grain: 1.6, roughness: 1.05 } },
  // A regular colour laser on smooth colour-copy bond, every black built as
  // rich black (CMYK). The sheet follows the usual premium grade for colour
  // laser, 28 lb / 105 gsm (Hammermill Premium Color Copy: 100 bright, 94
  // opacity, 4.7 mil caliper, a very smooth finish), so an optically
  // brightened, slightly cool white with a quiet grain and a faint sheen.
  // Dry toner is fused on top of the sheet rather than absorbed: colour keeps
  // its saturation, and printed areas are glossier than the bare paper, the
  // more toner the glossier (differential gloss), so a four-toner rich black
  // is both the deepest and the shiniest thing on the page.
  laserBond: { label: "Color laser bond 105 gsm", tint: [0.975, 0.983, 1], grain: 0.16, roughness: 0.56, inkGloss: 0.85, showThrough: 0.035, caliper: 119, gsm: 105, modulus: 5.4, curl: 0.5, inkBlack: 0.01, inkSaturation: 1, toner: 1 },
  // Red transparent PET, 100 µm, printed with one UV metallic silver (OFF
  // SCREEN's film version; its pages are silver-coverage previews, read by
  // the shader's film path, so the studio offers it only with that version).
  // tint is the film's transmission for one pass, as sRGB: twice through it
  // over white is about Exit Red, like the red gels and window films it is
  // made like (red PET transmits 12–25 % of visible light, nearly all of it
  // red). PET is about 1.39 g/cm³ and stiffer than paper: it springs rather
  // than drapes. No fibre and no grain; the silver sits on the film.
  redPetSilver: { label: "Red PET film + UV silver 100 µm", film: true, tint: [0.95, 0.38, 0.42], grain: 0, roughness: 0.18, inkGloss: 0, showThrough: 0.2, caliper: 100, gsm: 139, modulus: 4.6, curl: 0.5, inkBlack: 0, inkSaturation: 1 },
}

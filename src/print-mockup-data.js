import { bookletFolios, sayPage } from "./booklet-folios.js"

// Pages are in reading order, not printer's imposition order. UV crops reuse
// the original spread files without recompressing the artwork.
const image = (book, index) => `assets/booklets/${book}-${String(index).padStart(2, "0")}.jpg`
// hd: the same image at up to 3072 px on its long edge (Pitchfork: the
// original spread exports), loaded only for pages on screen while zoomed in
// or when a page is drawn larger than its base image (see the renderer's
// detail textures).
const detail = (book, index) => `assets/booklets/hd/${book}-${String(index).padStart(2, "0")}.jpg`

// preview: the booklet on its catalogue card, while a pointer rests there
// (print-card.js). first: the spread it is opened at; from there it turns page
// after page, to its back cover. version: which one, if there are several.
// cover, back: pictures of it closed, where its paper is the point (a wrapper).
// fan: one picture of the heads of all its pages, for the pages that show behind
// the one facing the viewer when it is folded, on a phone (fanStrip); a version
// with pages of its own has its own.
// folios: the page numbers as the booklet prints them, first cover to last
// (booklet-folios.js): what the caption under the live book says.
// After changing a page or a preview, run scripts/make-card-pages.mjs, which
// makes the small pages and the heads again.
const heads = (book) => `assets/booklets/fan/${book}.jpg`
export const printPublications = {
  pitchfork: {
    // At the contents.
    preview: { first: 2 },
    fan: heads("pitchfork"),
    // Folded on a phone, the cover lies alone behind pages 2 and 3: turned a little
    // less, or the tip of the masthead's k stands on it like a speck.
    lone: 0.82,
    title: "Pitchfork",
    folios: bookletFolios.pitchfork,
    subtitle: "Magazine · 20 pages",
    aspect: 1700 / 1313,
    pageWidthMm: 215.9,
    // Red printed it on a regular colour laser on bond, every black as rich black.
    stock: "laserBond",
    binding: "saddle", selfCover: true,
    pages: [
      { src: image("pitchfork", 1), alt: "Pitchfork front cover" },
      ...Array.from({ length: 9 }, (_, i) => [
        { src: image("pitchfork", i + 2), hd: detail("pitchfork", i + 2), crop: [0, 0.5], alt: `Pitchfork ${sayPage(bookletFolios.pitchfork[i * 2 + 1])}` },
        { src: image("pitchfork", i + 2), hd: detail("pitchfork", i + 2), crop: [0.5, 0.5], alt: `Pitchfork ${sayPage(bookletFolios.pitchfork[i * 2 + 2])}` },
      ]).flat(),
      { src: image("pitchfork", 11), alt: "Pitchfork back cover" },
    ],
  },
  specimen: {
    preview: { first: 1 },
    fan: heads("specimen"),
    title: "Untitled Sans",
    folios: bookletFolios.specimen,
    subtitle: "Type specimen · 16 pages",
    // The pages at their trim size, 666 × 873 pt, exported from the design file
    // without marks (Red, 2026-12-22). The images before them were whole press
    // sheets, crop marks and all.
    aspect: 1500 / 1144,
    pageWidthMm: 234.95,
    // Printed like Pitchfork: colour laser on bond, every black as rich black.
    stock: "laserBond",
    // Imposed 16|1, 2|15 …, for saddle stitching (Red's own export script).
    binding: "saddle", selfCover: true, bifolia: true,
    pages: Array.from({ length: 16 }, (_, i) => ({
      src: image("specimen", i + 1), hd: detail("specimen", i + 1), alt: `Untitled Sans specimen ${sayPage(bookletFolios.specimen[i])}`,
    })),
  },
  // The three Type 3 booklets (src/type3-cases.js). One image per page,
  // rendered from the final print PDFs at the per-texture budget, so none is
  // resampled on upload. Labels follow each book's own folios.
  enlargements: {
    // The rice paper lifts off its cover first, and lies down on the other one last.
    // cover, back: rice paper and newsprint as they lie together, drawn by the engine.
    preview: { first: 1, cover: "assets/booklets/card/enlargements-cover.webp", back: "assets/booklets/card/enlargements-back.jpg" },
    fan: heads("enlargements"),
    title: "Enlargements",
    folios: bookletFolios.enlargements,
    subtitle: "Brochure · 16 pages",
    aspect: 1688 / 1304,
    pageWidthMm: 215.9,
    // Shown on rough newsprint, Red's pick (12 Dec): the paper of a drawing pad.
    stock: "newsprintRough",
    binding: "saddle", selfCover: true,
    // The cover is two sheets (Red, 13 Dec): a rice paper wrapper printed with
    // the title and the phrases lifted out of the text, over the newsprint
    // cover printed with the rest of the text, those phrases left out as
    // dotted gaps. Through the rice paper the two read as one cover. The
    // wrapper's faces are rendered from the final PDF's first spread, the
    // newsprint covers from its second. fallback: both sheets as they lie
    // together, for a flat preview.
    wrapper: {
      stock: "ricePaper",
      front: { src: "assets/booklets/enlargements-wrap-front.jpg", hd: "assets/booklets/hd/enlargements-wrap-front.jpg", fallback: image("enlargements", 1), alt: "Enlargements front cover: the title and the lifted phrases on a rice paper wrapper, the text on the newsprint cover showing through it" },
      back: { src: "assets/booklets/enlargements-wrap-back.jpg", hd: "assets/booklets/hd/enlargements-wrap-back.jpg", fallback: image("enlargements", 16), alt: "Enlargements back cover: lifted phrases on the rice paper wrapper over the newsprint back cover" },
      insideAlt: "Inside of the rice paper wrapper, unprinted",
    },
    pages: bookletFolios.enlargements.map(sayPage).map((label, i) => {
      // The covers under the wrapper: the newsprint sheet on its own.
      const cover = i === 0 ? "enlargements-c1" : i === 15 ? "enlargements-c4" : null
      return cover
        ? { src: `assets/booklets/${cover}.jpg`, hd: `assets/booklets/hd/${cover}.jpg`, alt: `Enlargements ${label}: the text with the lifted phrases left out, on newsprint` }
        : { src: image("enlargements", i + 1), hd: detail("enlargements", i + 1), alt: `Enlargements ${label}` }
    }),
  },
  offscreen: {
    // On paper: the card has no ground, and in the bar the film's cover would
    // sink into a ground of its own red.
    preview: { first: 1, version: "paper" },
    fan: heads("offscreen"),
    title: "OFF SCREEN",
    folios: bookletFolios.offscreen,
    subtitle: "Brochure · 12 pages",
    aspect: 2096 / 1048,
    pageWidthMm: 139.7,
    // Regular matte inkjet paper, Red's pick (12 Dec). Each leaf is one 11 × 11 in
    // sheet printed on one side and French-folded at the fore-edge: two plies.
    stock: "inkjetMatte",
    plies: 2,
    // Held by four staples through the pile, seen on its covers (print-staples.js).
    staples: true,
    pages: bookletFolios.offscreen.map(sayPage).map((label, i) => ({
      src: image("offscreen", i + 1), hd: detail("offscreen", i + 1), alt: `OFF SCREEN brochure ${label}`,
    })),
    // The silver version (Red's idea of 26 Oct): the same sheets on red PET
    // film printed with one UV metallic silver. Its pages come from the
    // two-ink candidate whose grey ink is the light silver itself ("light
    // grey + red pictures", 12 Dec), the only one a real silver can print:
    // silver = grey x (1 − red), so the red is the bare film and red over
    // silver knocks the silver out. Each image is a flat preview, film red to
    // silver grey; the film shader reads the silver back from its green.
    // Red's pick (13 Dec): the drawer opens on the film; Paper is one click away.
    defaultVersion: "film",
    versions: [
      { id: "paper", label: "Paper" },
      {
        id: "film", label: "Red film", stock: "redPetSilver", fan: heads("offscreen-film"),
        pages: bookletFolios.offscreen.map(sayPage).map((label, i) => ({
          src: image("offscreen-film", i + 1), hd: detail("offscreen-film", i + 1), alt: `OFF SCREEN brochure ${label}, silver on red film`,
        })),
      },
    ],
  },
  hohhot: {
    preview: { first: 1 },
    fan: heads("hohhot"),
    title: "Hohhot",
    folios: bookletFolios.hohhot,
    subtitle: "Type specimen and city guide · 16 pages",
    aspect: 1842 / 1192,
    pageWidthMm: 139.7,
    stock: "uncoated",
    // Four sheets, folded, the first outside, stapled twice on the fold (Red's print notes, 13 Dec 2026).
    binding: "saddle", selfCover: true, bifolia: true,
    pages: Array.from({ length: 16 }, (_, i) => ({
      src: image("hohhot", i + 1), hd: detail("hohhot", i + 1), alt: `Hohhot specimen ${sayPage(bookletFolios.hohhot[i])}`,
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
// cockle (0..1) is how much a thin sheet waves (off a fuser, or wetted).
// seeThrough (0..1), on a sheet thin enough to see through (rice paper): how
// much of the page it lies on comes back through it, twice through the
// sheet; its tint is then its own colour over black, and transmit is the
// light through it lit from behind. A publication's wrapper (Enlargements)
// is a sheet of such a stock folded round the booklet.
// toner (0..1) says the print is fused toner lying on the sheet, so its gloss
// follows how much toner is laid down, not how dark the print looks.
export const paperStocks = {
  uncoated: { label: "Uncoated 120 gsm", tint: [1, 0.993, 0.972], grain: 0.5, roughness: 0.8, inkGloss: 0.1, showThrough: 0.03, caliper: 150, gsm: 120, modulus: 4.2, curl: 0.5, inkBlack: 0.03, inkSaturation: 0.93 },
  coated: { label: "Silk coated 150 gsm", tint: [1, 0.998, 0.992], grain: 0.18, roughness: 0.42, inkGloss: 0.55, showThrough: 0.012, caliper: 130, gsm: 150, modulus: 5.6, curl: 0.5, inkBlack: 0.012, inkSaturation: 1 },
  newsprint: { label: "Newsprint 52 gsm", tint: [0.95, 0.925, 0.86], grain: 0.72, roughness: 0.9, inkGloss: 0.03, showThrough: 0.1, caliper: 80, gsm: 52, modulus: 3, curl: 0.5, inkBlack: 0.075, inkSaturation: 0.8 },
  card: { label: "Card 300 gsm", tint: [0.995, 0.99, 0.975], grain: 0.4, roughness: 0.7, inkGloss: 0.16, showThrough: 0, caliper: 350, gsm: 300, modulus: 5, curl: 0.5, inkBlack: 0.025, inkSaturation: 0.96 },
  // After Strathmore 300 Series Newsprint, Rough (32 lb / 52 gsm, natural;
  // Jerry's 47724), a drawing pad for charcoal, here run through a laser
  // printer (Enlargements, as Red printed it). No drawing pad publishes
  // a colour: retailers call it natural, neutral, light grey (Canson's rough,
  // off-grey), and newsprint's printing standard (ISO 12647-3:2013) puts its
  // white at L* 85, a* 1, b* 5, a warm light grey rather than cream; this
  // takes L* 86, a* 0.6, b* 5.5. Groundwood left uncalendered for the rough
  // grade: a felt of short fibre with a fine tooth (fibre "groundwood"), a few
  // specks of bark and shives (flecks), floc clouds of about 3 mm that show in
  // the light through it (formation), bulky (about 100 µm) and limp. Opaque
  // for its weight (newsprint runs 92 to 97 %), yet the reverse shows through
  // as a mirror image, about 8 % darker behind a solid. Toner lies on it with
  // a faint sheen against the matte sheet (toner, inkGloss), a little tone
  // gain (spread) and the odd hollow it does not reach (pits); the fuser
  // leaves the thin sheet gently wavy (cockle). The felt side is rougher
  // (back).
  newsprintRough: { label: "Newsprint rough 52 gsm", tint: [0.861, 0.841, 0.803], grain: 0.5, roughness: 0.95, inkGloss: 0.35, showThrough: 0.09, caliper: 98, gsm: 52, modulus: 2.4, curl: 0.55, inkBlack: 0.075, inkSaturation: 0.8, fibre: "groundwood", formation: 0.5, flecks: 0.8, pits: 0.04, spread: 0.6, toner: 1, cockle: 0.35, back: { grain: 1.15, roughness: 1.02 } },
  // After Epson Presentation Paper Matte (27 lb / 102 gsm, 4.9 mil, ISO
  // brightness 90, opacity 90 %), the regular matte-coated inkjet sheet. A
  // microporous silica coating hides the fibre and takes the ink into its
  // pores: an even, flat surface, white with a faint cool cast, no gloss and
  // no differential gloss; ink stays where it lands, crisp and saturated,
  // its black deep for a matte sheet (Dmax about 1.6). Coated paper is limp
  // for its weight.
  // Rice paper, as an art store sells it for a 12 × 18 in sheet (Richeson's
  // and Yasutomo's rice paper pads, 44 to 45 gsm, natural, "translucent,
  // lightweight"): kozo, sometimes with wood pulp, never rice. Thin paper of
  // its weight is about 50 % opaque (Kubelka–Munk from measured kozo and
  // gampi tissues), so it lets through about half the light. Laid on a
  // printed page it keeps about 40 % of that page's contrast, under a milky
  // veil of its own (seeThrough, the light that crosses it twice, with its
  // own colour over black as tint); lifted, that page blurs away within a
  // few millimetres. In the light through it, cloudy formation and long kozo
  // strands (fibre "rice"); a smooth front and a brushed back; it drapes like
  // cloth. Printed with the newsprint, by laser (toner); its print shows
  // through to its back as a mirror image.
  // In hand it is far limper than its caliper says: long kozo fibres, loosely
  // bonded and unsized, slide past each other when it bends, so its effective
  // modulus is a fraction of a pressed sheet's. Red found the first value
  // (1.2, a 52 mm bending length beside the newsprint's 68) 「太硬了，太有韧性了」,
  // then 0.37 (35 mm) 「还要再软一些」, then 0.18 (28 mm) 「比目前的还需要两倍软即可」:
  // 0.09, half that stiffness, gives about 22 mm, as limp as a thin cotton.
  // drape (0..1) takes the spring out of its bend and lets it roll over and
  // droop like cloth (see paperMechanics).
  ricePaper: { label: "Rice paper 45 gsm", tint: [0.68, 0.672, 0.645], grain: 0.3, roughness: 0.9, inkGloss: 0.25, showThrough: 0.42, seeThrough: 0.27, transmit: 0.6, caliper: 95, gsm: 45, modulus: 0.09, curl: 0.6, drape: 1, inkBlack: 0.06, inkSaturation: 0.85, fibre: "rice", formation: 0.8, toner: 1, back: { grain: 1.3, roughness: 1.02 } },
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

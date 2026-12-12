// Pages are in reading order, not printer's imposition order. UV crops reuse
// the original spread files without recompressing the artwork.
const image = (book, index) => `assets/booklets/${book}-${String(index).padStart(2, "0")}.jpg`

export const printPublications = {
  pitchfork: {
    title: "Pitchfork",
    subtitle: "Magazine · 20 pages",
    aspect: 1700 / 1313,
    pageWidthMm: 215.9,
    stock: "coated",
    pages: [
      { src: image("pitchfork", 1), alt: "Pitchfork front cover" },
      ...Array.from({ length: 9 }, (_, i) => [
        { src: image("pitchfork", i + 2), crop: [0, 0.5], alt: `Pitchfork page ${i * 2 + 2}` },
        { src: image("pitchfork", i + 2), crop: [0.5, 0.5], alt: `Pitchfork page ${i * 2 + 3}` },
      ]).flat(),
      { src: image("pitchfork", 11), alt: "Pitchfork back cover" },
    ],
  },
  specimen: {
    title: "Untitled Sans",
    subtitle: "Type specimen · 16 pages",
    aspect: 1500 / 1156,
    pageWidthMm: 215.9,
    stock: "uncoated",
    pages: Array.from({ length: 16 }, (_, i) => ({
      src: image("specimen", i + 1), alt: `Untitled Sans specimen page ${i + 1}`,
    })),
  },
}

// Stocks are art direction, not a claim about how either piece was printed.
// caliper µm, gsm g/m², modulus GPa (in-plane elastic modulus, typical for the
// class of paper). Together they set the bending length that drives the turn.
// inkBlack is the deepest reflectance ink reaches on the stock; inkSaturation
// is how much colour survives absorption into it.
export const paperStocks = {
  uncoated: { label: "Uncoated 120 gsm", tint: [1, 0.993, 0.972], grain: 0.5, roughness: 0.8, inkGloss: 0.1, showThrough: 0.03, caliper: 150, gsm: 120, modulus: 4.2, curl: 0.5, inkBlack: 0.03, inkSaturation: 0.93 },
  coated: { label: "Silk coated 150 gsm", tint: [1, 0.998, 0.992], grain: 0.18, roughness: 0.42, inkGloss: 0.55, showThrough: 0.012, caliper: 130, gsm: 150, modulus: 5.6, curl: 0.5, inkBlack: 0.012, inkSaturation: 1 },
  newsprint: { label: "Newsprint 52 gsm", tint: [0.95, 0.925, 0.86], grain: 0.72, roughness: 0.9, inkGloss: 0.03, showThrough: 0.1, caliper: 80, gsm: 52, modulus: 3, curl: 0.5, inkBlack: 0.075, inkSaturation: 0.8 },
  card: { label: "Card 300 gsm", tint: [0.995, 0.99, 0.975], grain: 0.4, roughness: 0.7, inkGloss: 0.16, showThrough: 0, caliper: 350, gsm: 300, modulus: 5, curl: 0.5, inkBlack: 0.025, inkSaturation: 0.96 },
}

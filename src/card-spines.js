// Written by scripts/make-card-shadows.mjs, from the engine that opens the booklets.
// How each closed booklet's cover lies in its binding (styles.css, .card-spine). hair: how
// far inside its picture the sheet begins; wide: how far in the shade along the spine goes,
// both in widths of the cover. shade: how dark it is along that strip, a gradient.
export const cardSpines = {
  pitchfork: { hair: 0.00198, wide: 0.11, shade: "rgb(0 0 0 / 0.079) 1.7%, rgb(0 0 0 / 0.061) 10.2%, rgb(0 0 0 / 0.048) 18.2%, rgb(0 0 0 / 0.025) 39.2%, rgb(0 0 0 / 0.008) 66.5%, rgb(0 0 0 / 0) 100%" },
  specimen: { hair: 0.00182, wide: 0.1113, shade: "rgb(0 0 0 / 0.079) 1.7%, rgb(0 0 0 / 0.064) 8.4%, rgb(0 0 0 / 0.049) 17.4%, rgb(0 0 0 / 0.025) 38.2%, rgb(0 0 0 / 0.008) 65.7%, rgb(0 0 0 / 0) 100%" },
  enlargements: { hair: 0.00149, wide: 0.1181, shade: "rgb(0 0 0 / 0.079) 1.1%, rgb(0 0 0 / 0.064) 7.9%, rgb(0 0 0 / 0.044) 19.6%, rgb(0 0 0 / 0.022) 40.7%, rgb(0 0 0 / 0.008) 63%, rgb(0 0 0 / 0) 100%" },
  offscreen: { hair: 0.00571, wide: 0.1256, shade: "rgb(0 0 0 / 0.099) 4.5%, rgb(0 0 0 / 0.071) 10.9%, rgb(0 0 0 / 0.048) 17.9%, rgb(0 0 0 / 0.033) 25.4%, rgb(0 0 0 / 0.021) 33.8%, rgb(0 0 0 / 0.008) 53.7%, rgb(0 0 0 / 0) 100%" },
  hohhot: { hair: 0.00388, wide: 0.1019, shade: "rgb(0 0 0 / 0.075) 3.7%, rgb(0 0 0 / 0.045) 23.3%, rgb(0 0 0 / 0.022) 47.2%, rgb(0 0 0 / 0.008) 70.6%, rgb(0 0 0 / 0) 100%" },
}

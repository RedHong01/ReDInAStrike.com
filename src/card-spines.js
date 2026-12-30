// Written by scripts/make-card-shadows.mjs, from the engine that opens the booklets.
// How each closed booklet's cover lies in its binding (styles.css, .card-spine). hair: how
// far inside its picture the sheet begins; wide: how far in the shade along the spine goes,
// both in widths of the cover. shade: how dark it is along that strip, a gradient.
export const cardSpines = {
  pitchfork: { hair: 0.00339, wide: 0.1256, shade: "rgb(0 0 0 / 0.095) 2.5%, rgb(0 0 0 / 0.069) 10%, rgb(0 0 0 / 0.051) 16.9%, rgb(0 0 0 / 0.036) 25.4%, rgb(0 0 0 / 0.025) 34.3%, rgb(0 0 0 / 0.017) 43.8%, rgb(0 0 0 / 0.008) 60.7%, rgb(0 0 0 / 0) 100%" },
  specimen: { hair: 0.00295, wide: 0.1256, shade: "rgb(0 0 0 / 0.091) 2.5%, rgb(0 0 0 / 0.069) 9%, rgb(0 0 0 / 0.052) 15.9%, rgb(0 0 0 / 0.036) 25.4%, rgb(0 0 0 / 0.025) 34.3%, rgb(0 0 0 / 0.017) 44.3%, rgb(0 0 0 / 0.008) 61.2%, rgb(0 0 0 / 0) 100%" },
  enlargements: { hair: 0.00293, wide: 0.1256, shade: "rgb(0 0 0 / 0.087) 2.5%, rgb(0 0 0 / 0.061) 11.9%, rgb(0 0 0 / 0.045) 19.4%, rgb(0 0 0 / 0.029) 30.8%, rgb(0 0 0 / 0.022) 38.3%, rgb(0 0 0 / 0.008) 61.2%, rgb(0 0 0 / 0) 100%" },
  offscreen: { hair: 0.00571, wide: 0.1256, shade: "rgb(0 0 0 / 0.115) 4.5%, rgb(0 0 0 / 0.078) 12.4%, rgb(0 0 0 / 0.06) 17.9%, rgb(0 0 0 / 0.041) 25.9%, rgb(0 0 0 / 0.025) 35.8%, rgb(0 0 0 / 0.013) 49.3%, rgb(0 0 0 / 0.008) 59.7%, rgb(0 0 0 / 0) 100%" },
  hohhot: { hair: 0.00461, wide: 0.1256, shade: "rgb(0 0 0 / 0.103) 3.5%, rgb(0 0 0 / 0.101) 4.5%, rgb(0 0 0 / 0.069) 12.9%, rgb(0 0 0 / 0.053) 18.4%, rgb(0 0 0 / 0.037) 26.4%, rgb(0 0 0 / 0.025) 35.3%, rgb(0 0 0 / 0.017) 44.3%, rgb(0 0 0 / 0.008) 60.2%, rgb(0 0 0 / 0) 100%" },
}

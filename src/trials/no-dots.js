// What dither-lab.js gets instead of a script of the dots that comes later
// (gate.js, late-dots.js).
export const destroyPublicDitherRuntime = () => window.__RED_DITHER_PUBLIC_RUNTIME__?.destroy?.()

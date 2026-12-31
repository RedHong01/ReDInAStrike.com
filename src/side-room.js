// How far the page is seen past its own right edge, and how high the screen is there, behind
// Safari's address bar as well (px). 0 but on the iPhone Duo's outer screen (side-strip.js, which
// says so on <html>). What a mockup draws reaches as far, or it would end at the page's edge.
const said = (name) => Number.parseFloat(document.documentElement.style.getPropertyValue(name)) || 0

export const besidePage = () => said("--side-column")
export const downTheScreen = () => said("--side-high")

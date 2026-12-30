// Entry frames verified against the source file's existing click connections.
// Instrument's title variants all lead to Home Page_Begining (368:4270).
// Use the finished title artwork; keep the same entry when restarting.
export const projectPrototypes = {
  "/service-game-ui": { file: "x2UXQnAzOO3RTxN8K6UFI7", page: "29:2", start: "1832:1605" },
  "/service-game-ui-2": { file: "x2UXQnAzOO3RTxN8K6UFI7", page: "2551:1242", start: "2562:1243" },
  "/assethub": { file: "HEpE6DzXmVK9AkYB8LDVuP", page: "57:142", start: "704:1008" },
  // Held back: the file is not shared, so a visitor would get Figma's log-in
  // page here. Once anyone with the link can view it, delete `closed`.
  "/myfridge": { file: "WyaclaRqcYxl3dr3DbnhJ3", page: "327:902", start: "372:969", portrait: true, closed: true },
}

// Drawn arrows: no served face has the characters, and looking for them in the
// system's fonts held up the click that opens the article.
const fullscreenLabel = (expanded) => `${expanded ? "Exit full screen" : "Full screen"} <svg class="case-study-prototype-arrow" viewBox="0 0 10 10" aria-hidden="true"><path d="${expanded ? "M9 1 5.5 4.5M5.5 1.5v3h3M1 9l3.5-3.5M4.5 8.5v-3h-3" : "M5.5 4.5 9 1M6 1h3v3M4.5 5.5 1 9M4 9H1V6"}" /></svg>`

export function prototypeHeroMarkup(project, { escapeHtml }) {
  const prototype = projectPrototypes[project.path]
  if (!prototype || prototype.closed) return ""
  const url = new URL(`https://www.figma.com/proto/${prototype.file}`)
  url.search = new URLSearchParams({
    "page-id": prototype.page,
    "node-id": prototype.start,
    "starting-point-node-id": prototype.start,
    scaling: "contain",
    "content-scaling": "fixed",
  }).toString()
  const externalUrl = url.href
  url.hostname = "embed.figma.com"
  url.searchParams.set("embed-host", "redinastrike")
  url.searchParams.set("footer", "false")
  url.searchParams.set("show-proto-sidebar", "false")
  // Its loading page is white otherwise, a flash on the black stage.
  url.searchParams.set("theme", "dark")
  const title = `${project.pageTitle || project.title} interactive Figma prototype`
  return `<figure class="case-study-prototype${prototype.portrait ? ' case-study-prototype--portrait' : ''}">
    <div class="case-study-prototype-stage">
      <iframe src="${escapeHtml(url.href)}" title="${escapeHtml(title)}" loading="lazy" allow="fullscreen" allowfullscreen></iframe>
    </div>
    <figcaption class="case-study-prototype-toolbar">
      <span>Interactive prototype</span>
      <div class="case-study-prototype-actions">
        ${document.fullscreenEnabled ? '<button type="button" data-prototype-fullscreen aria-label="Expand prototype to full screen">' + fullscreenLabel(false) + "</button>" : ""}
        <a href="${escapeHtml(externalUrl)}" target="_blank" rel="noopener noreferrer">Open in Figma ↗</a>
      </div>
    </figcaption>
    <p class="case-study-prototype-status" role="status"></p>
  </figure>`
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-prototype-fullscreen]")
  if (!button) return
  const figure = button.closest(".case-study-prototype")
  const status = figure.querySelector(".case-study-prototype-status")
  status.textContent = ""
  try {
    if (document.fullscreenElement === figure) await document.exitFullscreen()
    else await figure.requestFullscreen()
  } catch {
    status.textContent = "Full screen is unavailable. Use Open in Figma to explore the prototype."
  }
})

document.addEventListener("fullscreenchange", () => {
  document.querySelectorAll("[data-prototype-fullscreen]").forEach((button) => {
    const expanded = document.fullscreenElement === button.closest(".case-study-prototype")
    button.innerHTML = fullscreenLabel(expanded)
    button.setAttribute("aria-label", expanded ? "Exit prototype full screen" : "Expand prototype to full screen")
  })
})

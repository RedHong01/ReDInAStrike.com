// The inside page of a project: the article in its drawer.
//
// Every project is set the same way, and shortly: an opening in two languages,
// one row of facts, the work itself, then a few sections of a heading, two or
// three plain sentences and pictures. English stands on the left half of the
// page and Chinese on the right half, line for line. What a page says is in
// project-pages.js; how it is set is in project-article.css.

import { pageMapMarkup, pageStripMarkup } from "./page-map.js"

// With a finger there is no cursor that says what a click does.
const finger = () => matchMedia("(hover: none) and (pointer: coarse)").matches

// Whether a book can be shown being made: that asks for motion, WebGL2 and some height
// (print-fold.js looks again when it starts; the styles know the same height).
const foldRuns = () => !matchMedia("(prefers-reduced-motion: reduce)").matches && typeof WebGL2RenderingContext === "function" && window.innerHeight >= 440

export function projectArticleMarkup(project, page, tools) {
  const { escapeHtml, chinese, imageSourceAttrs, asset, prototypeMarkup, printLeadMarkup } = tools
  const name = escapeHtml(project.pageTitle)
  const touch = finger()

  // No paragraph ends on a line of one word: the last two English words stay
  // together, and the last six Chinese characters (never cut inside a word in
  // Latin letters).
  const latin = /[\w ’'.-]/
  // The name of a film stands in italics: *Under the Skin*.
  const enWords = (text) => escapeHtml(text).replace(/ (\S+)$/, "&nbsp;$1").replace(/\*(.+?)\*/g, "<i>$1</i>")
  const zhWords = (text) => {
    let at = text.length - 6
    while (at > 0 && latin.test(text[at]) && latin.test(text[at - 1])) at--
    return at < 8 ? chinese(text) : `${chinese(text.slice(0, at))}<span class="pa-tail">${chinese(text.slice(at))}</span>`
  }

  // [English, 中文], as two elements of one kind.
  const both = ([en, zh], tag, className = "") => {
    const cls = className ? ` class="${className}"` : "", text = tag === "p"
    return `<${tag}${cls} lang="en">${text ? enWords(en) : escapeHtml(en)}</${tag}><${tag}${cls} lang="zh-Hans">${text ? zhWords(zh) : chinese(zh)}</${tag}>`
  }
  const caption = (pair, link = "") => (pair || link ? `<figcaption class="pa-caption">${pair ? both(pair, "span") : ""}${link}</figcaption>` : "")
  // `phone`: the part of a very wide picture that a phone shows.
  const image = (item) => {
    const style = [item.ratio && `aspect-ratio:${item.ratio}`, item.phone && `--phone-ratio:${item.phone.ratio};--phone-at:${item.phone.at}`].filter(Boolean).join(";")
    return `<img${item.phone ? ' class="is-cut-on-phones"' : ""} ${imageSourceAttrs(item.image)} alt="${escapeHtml(item.alt)}" loading="lazy" decoding="async"${style ? ` style="${style}"` : ""} />`
  }
  // On a touch screen a film's cover says that it is one, in the captions' type on the page's own
  // ground. (Not "Play": that is the game.) It is one large button (playProjectDetailFilm, main.js), and the browser's controls
  // come with the film.
  const watch = touch ? `<button type="button" class="pa-watch"><span>${both(["Watch", "看录像"], "span")}</span></button>` : ""
  const film = (item) => {
    const video = `<video ${touch ? "" : "controls "}preload="metadata" playsinline poster="${asset(item.poster)}"><source src="${asset(item.video)}" type="video/mp4" /></video>`
    return touch ? `<div class="pa-film">${video}${watch}</div>` : video
  }
  const figure = (span, body, words, className = "") => `<figure class="pa-figure${className}" style="--span:${span}">${body}${words || ""}</figure>`
  const note = (pair) => (pair ? `<p class="pa-caption pa-note">${both(pair, "span")}</p>` : "")
  const row = (figures, className = "") => `<div class="pa-media${className ? ` ${className}` : ""}">${figures}</div>`

  const media = {
    pictures: ({ items, ratio, video, rows, note: words }) =>
      row(items.map((item) => figure(item.span || 4, image({ ratio, ...item }), caption(item.caption), item.screen ? " pa-figure--screen" : "")).join("") + (video ? figure(video.span, film(video)) : "") + note(words), rows ? "pa-media--rows" : ""),
    video: (block) => row(figure(12, film(block), caption(block.caption))),
    youtube: (block) =>
      row(figure(12, `<div class="pa-frame">${block.still ? `<img src="${asset(`assets/video-stills/${block.id}.webp`)}" width="1280" height="720" alt="" decoding="async" data-lightbox-disabled="true" />${watch}` : ""}<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(block.id)}" title="${escapeHtml(block.title)}" allow="${touch ? "autoplay; " : ""}accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>`)),
    drawings: ({ items }) => row(items.map((item) => figure(4, item.svg, caption(item.caption))).join("")),
    symbols: ({ items }) => `<ul class="pa-symbols">${items.map((item) => `<li>${item.mark}${both(item.name, "span")}</li>`).join("")}</ul>`,
    // Two versions of one line, set as large as the opening.
    lines: ({ items }) => items.map((item) => `<div class="pa-text pa-line-row">${["en", "zh-Hans"].map((lang, i) => {
      return `<div class="pa-column" lang="${lang}"><p class="pa-label">${(i ? chinese : escapeHtml)(item.label[i])}</p><p class="pa-lead">${(i ? zhWords : enWords)(item.line[i])}</p></div>`
    }).join("")}</div>`).join(""),
    // Borrowed faces are shown through the site's own dots (paintHalftonePlates
    // in main.js): the markup is that of a card outside the chosen category.
    cast: ({ people, note: words }) => `<div class="pa-media pa-cast catalog gdd-halftone-field" data-active-filter="halftone">${people.map((person) => `<div class="pa-figure" style="--span:2"><figure class="project-card is-filter-muted gdd-halftone-plate"><div class="project-media"><img ${imageSourceAttrs(person.image)} alt="${escapeHtml(person.name)}" loading="lazy" decoding="async" data-lightbox-disabled="true" /></div></figure><div class="pa-caption"><strong>${escapeHtml(person.name)}</strong>${both(person.line, "span")}</div></div>`).join("")}</div>${words ? row(note(words)) : ""}`,
    plates: ({ plates }) => `<div class="gdd-plates">${plates.map((plate) => `<figure class="gdd-plate" style="--plate-span:${plate.span};--plate-offset:${plate.offset};--plate-rotate:${plate.rotate}deg${plate.phone ? `;--plate-phone:${plate.phone}` : ""}${plate.order ? `;--plate-order:${plate.order}` : ""}"><div class="project-media"><img ${imageSourceAttrs(plate.image)} alt="${escapeHtml(plate.alt)}" loading="lazy" decoding="async" /></div></figure>`).join("")}</div>`,
    // A whole booklet, every page in order (page-map.js).
    pagemap: (block) => pageMapMarkup({ ...block, words: caption(block.caption) }, tools),
    // Live scenes (print-scene.js, print-hang.js): the stage keeps its place
    // here, the runtime moves in when the reader comes near.
    scene: (block) => `<figure class="pa-scene"><div class="pa-scene-stage" data-print-scene="${escapeHtml(block.id)}"><img class="ps-still" ${imageSourceAttrs(block.still)} alt="${escapeHtml(block.alt)}" decoding="async" /></div>${caption(block.caption)}</figure>`,
    hang: ({ scene, scenes }) => `<div class="case-hang-row case-hang-row--${scene}">${scenes.map((item) => `<figure class="case-hang"><div class="case-hang-stage" data-print-hang="${escapeHtml(item.id)}"></div>${caption(item.caption)}</figure>`).join("")}</div>`,
  }
  const blocks = (list = []) => list.map((block) => media[block.kind](block)).join("")

  const words = ({ title, text }) => `<div class="pa-text">${["en", "zh-Hans"].map((lang, i) => {
    return `<div class="pa-column" lang="${lang}"><h2>${(i ? chinese : escapeHtml)(title[i])}</h2>${text ? `<p>${(i ? zhWords : enWords)(text[i])}</p>` : ""}</div>`
  }).join("")}</div>`

  const newTab = (href, label) => `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${escapeHtml(label)} ↗</a>`
  // The columns of the facts are narrow. A fact is broken after a comma, never
  // inside a name (`names`: those of more than one word), and its last word does not stand alone,
  // unless a name would have to be broken for that: each part is a box of its own, which still
  // breaks inside where it is wider than the line.
  const names = /That’s Not My Neighbor|Dumb Ways to Die|Supermarket Simulator|Job Simulator|Vampire Survivors|Papers, Please|Until Dawn|The Quarry|Destiny 2|Monster Hunter|passing by/g
  const factWords = (text) => {
    const held = escapeHtml(text).replace(names, (name) => name.replaceAll(" ", "\u00a0"))
    const part = (words) => `<span class="pa-part">${words.replaceAll("\u00a0", " ")}</span>`
    const parts = held.split(", ")
    if (parts.length === 1) return held.replace(/^(.+ .+) (\S+)$/, "$1\u00a0$2").replace(/[^ ]*\u00a0[^ ]*/g, part)
    if (parts.length > 2 && !parts.at(-1).includes(" ")) parts.push(parts.splice(-2).join(", "))
    return parts.map((words, i) => part(i < parts.length - 1 ? `${words},` : words)).join(" ")
  }
  const facts = page.facts.map(([label, value, href]) => `<div><dt>${escapeHtml(label)}</dt><dd>${href ? newTab(href, value) : factWords(value)}</dd></div>`).join("")

  const game = project.webglEmbed ? asset(project.webglEmbed) : ""
  const play = game
    ? `<section class="pa-section pa-play" aria-label="Play ${name}">${row(figure(12, `<div class="detail-playable"><iframe src="${escapeHtml(game)}" title="Play ${name}" allow="autoplay; fullscreen; gamepad" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`, caption(page.play || ["Click to play", "点一下就能玩"], newTab(game, "New tab"))))}</section>`
    : ""
  const prototype = prototypeMarkup(project)
  // The live book, and right under it in the same section all of its pages in
  // one row (page-map.js). Before it, where a book is shown being made, the stage
  // of that (print-fold.js): it ends on the closed book. (Its words are no paragraphs and no
  // list: those are typed out as they come into view, typewriter.js, and these stand still.
  // The two empty figures are as long as the scroll through it and as high as the stage after
  // it: at another width the site puts the reader back at the same share of what they were
  // reading, main.js, findReadingPlace, and what stands in the stage does not move with the page.)
  const fold = page.book?.fold && foldRuns() ? page.book.fold : null
  const foldMarkup = ({ still, alt, label, steps, hint }) => `<div class="pf" data-print-fold="${escapeHtml(page.book.publication)}" role="figure" aria-label="${escapeHtml(label)}"><figure class="pf-run" aria-hidden="true"></figure><figure class="pf-end" aria-hidden="true"></figure><div class="pf-stage"><img class="pf-still" ${imageSourceAttrs(still)} alt="${escapeHtml(alt)}" decoding="async" data-lightbox-disabled="true" /><div class="pf-row"><div class="pf-steps" role="list">${steps.map((step) => `<span role="listitem">${both(step, "span")}</span>`).join("")}</div><div class="pf-hint">${both(hint, "span")}</div></div></div></div>`
  const lead = (book) => printLeadMarkup(fold ? { ...book, start: 0 } : book).replace(/(?=<\/section>\s*$)/, () => pageStripMarkup(book.publication, tools)).replace(/<section class="case-print-lead"[^>]*>/, (tag) => (fold ? tag + foldMarkup(fold) : tag))

  return `
    <article class="project-article" aria-label="${name}">
      ${page.book ? lead(page.book) : ""}
      <header class="pa-section pa-intro">
        ${both(page.intro, "p", "pa-lead")}
        <dl class="pa-facts">${facts}</dl>
      </header>
      ${play}
      ${prototype ? `<section class="pa-section pa-prototype" aria-label="Interactive prototype">${row(prototype)}</section>` : ""}
      ${page.lead ? `<section class="pa-section" aria-label="${name}, ${page.lead.label || (page.lead.kind === "pictures" ? "posters" : "video")}">${blocks([page.lead])}</section>` : ""}
      ${page.sections.map((section) => `<section class="pa-section">${words(section)}${blocks(section.media)}</section>`).join("")}
    </article>`
}

// The three Type 3 projects (ArtCenter, Fall 2026): Enlargements, OFF SCREEN and
// Hohhot. Each drawer opens on its booklet in the print mockup engine
// (print-mockup-data.js), then shows the pages and the posters as plates.
// Page images are rendered from the final print PDFs in the course folder:
// reference/projects/type3-HANDOFF.md lists each source.
// Chinese is written in Simplified: flow and system-grid print it unconverted.

const pair = (en, zh) => ({ en, zh })

const pagePlates = (book, labels, spans, offsets, rotates, altTitle) =>
  labels.map((label, i) => ({
    image: `assets/booklets/${book}-${String(i + 1).padStart(2, "0")}.jpg`,
    span: spans[i],
    offset: `${offsets[i]}px`,
    rotate: rotates[i],
    alt: `${altTitle}, ${label.toLowerCase()}`,
    label,
  }))

// Sixteen portrait pages in four full rows (3+4+3+2, 4+2+3+3, 2+4+3+3, 3+3+2+4).
const SIXTEEN = {
  spans: [3, 4, 3, 2, 4, 2, 3, 3, 2, 4, 3, 3, 3, 3, 2, 4],
  offsets: [0, 54, 18, 88, 62, 10, 34, 80, 22, 46, 12, 72, 50, 16, 28, 64],
  rotates: [-0.6, 0, 0.5, 0, -0.4, 0, 0.6, 0, -0.5, 0, 0.4, 0, -0.6, 0, 0.5, 0],
}

const folio = (n) => String(n).padStart(2, "0")

export const type3Projects = [
  {
    pageTitle: "Enlargements",
    displayTitle: "Biographical Brochure",
    date: "10/12/2026",
    path: "/enlargements",
    navHash: "graphic",
    image: "assets/booklets/enlargements-01.jpg",
    imagePosition: "center bottom",
  },
  {
    pageTitle: "OFF SCREEN",
    displayTitle: "Film Series Poster and Brochure",
    date: "12/12/2026",
    path: "/off-screen",
    navHash: "graphic",
    image: "assets/case-study/type3/offscreen-poster.jpg",
    imagePosition: "center top",
    // Red's picks (13 Dec): the card, and the drawer's lead, wear the red PET
    // film of the print mockup, not the paper poster's brighter red: not as a
    // flat swatch but as the film itself, its bare red (offscreen-film-*.jpg)
    // lit like the mockup, with a softbox reflection, a glint, a darker
    // fall-off and the sheet's slight waves (scripts/bake-film-surface.mjs).
    // The film (mediaSurface) moves with the card; what it mirrors
    // (mediaSheen) holds still on screen, so the reflections slide over the
    // film as it scrolls (Red: 「试一下」). The flat red stays the theme
    // colour. The drawer under it is the poster's own light grey.
    mediaBackground: "#b0141f",
    mediaSurface: "assets/case-study/type3/offscreen-film-surface.jpg",
    mediaSheen: "assets/case-study/type3/offscreen-film-sheen.jpg",
    drawerSurface: "#dadada",
  },
  {
    pageTitle: "Hohhot",
    displayTitle: "Typeface and Conference Identity",
    date: "12/13/2026",
    path: "/hohhot",
    navHash: "graphic",
    image: "assets/booklets/hohhot-01.jpg",
    imagePosition: "center top",
  },
]

const enlargementsLabels = ["C1", "C2", ...Array.from({ length: 12 }, (_, i) => folio(i + 1)), "C3", "C4"]
const offscreenLabels = ["C1", "C2", ...Array.from({ length: 8 }, (_, i) => folio(i + 1)), "C3", "C4"]
const hohhotLabels = Array.from({ length: 16 }, (_, i) => `PAGE ${folio(i + 1)}`)

export const type3CaseStudies = {
  "/enlargements": {
    year: "2026 Fall",
    title: "Enlargements",
    category: "Editorial Design / Typography",
    summary: pair(
      "A sixteen-page biography of the illustrator Dean Cornwell and the murals he painted for the Los Angeles Central Library. The title is a critic’s insult — he called the murals “enlargements of coated paper magazine illustrations” — and the book follows Cornwell from the page to the wall.",
      "一本十六页的传记小册子，写插画家 Dean Cornwell 和他为洛杉矶中央图书馆画的壁画。书名来自一位评论家的讥讽：他说这些壁画不过是“放大了的铜版纸杂志插图”。整本书沿着 Cornwell 从书页走到墙面的路线展开。",
    ),
    heroImage: null,
    heroAlt: "Enlargements brochure",
    // Opens on the first inside spread (Pages 2–3), past the rice paper wrapper.
    printMockup: { publication: "enlargements", start: 2 },
    points: [
      { label: "Idea", ...pair("One device carries the book: each section’s text is a single block whose shape stages the story — sunk to the floor, lifted to the head, carved by a picture, stepped.", "整本书只用一个手法：每一章的正文是一整块，它的形状在讲故事，沉到地面、悬在顶部、被图片切开、或一级级下降。") },
      { label: "Unfinished", ...pair("Every section ends unfinished: its last words step down the grey scale to 25 % and stop, the way Cornwell left his last mural for an assistant to complete.", "每一章都停在未完成处：最后几个词沿灰度一级级变浅，到 25% 就消失，就像 Cornwell 把最后一幅壁画留给助手完成。") },
      { label: "Iteration", ...pair("Three versions, The Scene, The Figure and The Scaffold, each on one device. The first builds used every tool on every spread and looked busy, so I subtracted until only The Figure’s block, its pictures and the fade were left.", "做了三个版本：The Scene、The Figure、The Scaffold，各自只靠一个手法。最初的版本每个跨页都用上了所有工具，显得拥挤，于是我不断做减法，直到只剩 The Figure 的文字块、图片和渐隐。") },
      { label: "Cover", ...pair("Two sheets, rice paper over newsprint. The rice paper carries the title and the phrases lifted out of the body copy at their own lines; the newsprint beneath keeps the text with the gaps they left.", "封面是两张纸：宣纸叠在新闻纸上。宣纸上只印书名和从正文里抽出来的句子，位置就在原来那一行；下面的新闻纸保留正文，以及句子被抽走后留下的空白。") },
    ],
    sections: [
      {
        kind: "copy-grid",
        left: {
          title: "Type With an Idea of Its Own",
          en: "My first spreads were correct and static: the pictures carried the concept and the type only reported it. I rebuilt the book so the setting itself tells the story. The body copy stays one locked style, LTC Caslon 9/11 on a Villard-canon grid, and only the block’s shape and position change from section to section.",
          zh: "我最初的跨页没有错，但很呆板：概念都由图片承担，文字只是在陈述。于是我重做了整本书，让排版本身讲故事。正文始终是一个锁定的样式，LTC Caslon 9/11，放在 Villard 比例网格上；每一章变化的只有文字块的形状和位置。",
        },
        right: {
          title: "The Page to the Wall",
          en: "The climax is the wall: the four mural panels run across one spread at 1:120, with the text set as a single strip of the same width beneath them, cut at their seams. The reader looks along it the way a visitor turns under the rotunda.",
          zh: "高潮在那面墙：四块壁画以 1:120 的比例横跨一个跨页，正文排成同样宽的一条，在壁画接缝处断开。读者沿着它看下去，就像参观者在圆形大厅里转身仰望。",
        },
      },
      {
        kind: "plates",
        title: "The Booklet",
        intro: pair(
          "Sixteen pages, C1 to C4, black only. Hover a page to lift it; click to read it.",
          "十六页，从 C1 到 C4，只用黑色。移入可抬起页面，点击可阅读。",
        ),
        plates: pagePlates("enlargements", enlargementsLabels, SIXTEEN.spans, SIXTEEN.offsets, SIXTEEN.rotates, "Enlargements"),
        note: pair(
          "The covers here show the two sheets as one, the rice paper’s phrases over the text they were lifted from. Printed as Tabloid spreads of US Letter pages.",
          "这里的封面把两张纸合成一张显示：宣纸上的句子压在它们被抽走的那段正文上。按 Tabloid 跨页印刷，单页为 US Letter。",
        ),
      },
    ],
    access: "Rendered from the final print PDF. Pictures are credited on their pages.",
  },
  "/off-screen": {
    year: "2026 Fall",
    title: "OFF SCREEN",
    category: "Poster / Brochure / Two-Colour Print",
    summary: pair(
      "A film series of twelve A24 horror films, built on what the frame withholds. One 22 × 33 in poster is cut into six sheets and bound as the brochure, printed in two inks: a charcoal grey, and the red of a cinema’s exit sign.",
      "一个由十二部 A24 恐怖片组成的放映系列，主题是画面之外藏着的东西。一张 22 × 33 英寸的海报裁成六张纸，装订成小册子，只用两种油墨：炭灰，和影院出口指示灯的红。",
    ),
    heroImage: null,
    heroAlt: "OFF SCREEN brochure",
    printMockup: { publication: "offscreen", start: 1 },
    points: [
      { label: "Idea", ...pair("Horror works through what it keeps out of frame, so each film is introduced by its sound — [BUZZING], [CHANTING], [FOGHORN] — set in red micro-type that climbs the page like a level meter, while the stills stay grey.", "恐怖片靠画面之外的东西起作用，所以每部片子先由它的声音出场：[BUZZING]、[CHANTING]、[FOGHORN]。这些声音用红色微型字排成像音量表一样往上爬的柱子，而剧照保持灰色。") },
      { label: "Format", ...pair("Twelve 5.5 × 11 in panels on one sheet. Cut and French-folded, the poster becomes a screenplay-bound brochure, and the lines that cross a cut rejoin across its spreads.", "一张纸上排十二个 5.5 × 11 英寸的版面。裁开、对折后，海报变成一本按剧本方式装订的小册子；跨过裁切线的线条会在跨页上重新接上。") },
      { label: "Iteration", ...pair("Twenty-eight rounds. Critique found my first bleed device too literal, so the off-screen idea moved into the sound type and the stills. The last change took black out entirely, so the sheet is truly two inks.", "一共改了二十八轮。评图时我的第一个出血手法被认为太直白，于是“画面之外”的想法转移到了声音文字和剧照里。最后一次修改把黑色完全拿掉，让整张纸真正只有两种油墨。") },
      { label: "Type", ...pair("Willow, a condensed wood-type Clarendon, for the titles; Alternate Gothic for dates; News Gothic for reading; Courier Prime for the screenplay voice.", "片名用 Willow（一款窄体木活字 Clarendon），日期用 Alternate Gothic，正文用 News Gothic，剧本式的说明用 Courier Prime。") },
    ],
    sections: [
      {
        kind: "copy-grid",
        left: {
          title: "What the Frame Withholds",
          en: "Each film’s off-screen moment is its sound: a swarm of strings in the black, barking past the tree line, a foghorn again. I made the sound the type, in red, the one light left in a dark cinema, and kept the picture in grey, so the page shows what you hear before what you see.",
          zh: "每部电影在画面之外的那一刻，就是它的声音：黑暗里成群的弦乐、树林边的狗叫、又一次响起的雾号。我把声音做成文字，用红色印刷，那是黑暗影院里唯一剩下的光；画面则留在灰色里，所以页面先让你听到，再让你看到。",
        },
        right: {
          title: "Two Inks, No Black",
          en: "The sheet had to read as a two-ink job. When black from the stills and the hairlines crept back in, I rebuilt the grey ink itself: a charcoal whose 15 % tint is the light grey, with red only in the shadows. Every tone on the sheet is paper, red, charcoal, or the two overprinted.",
          zh: "这张纸必须读起来像双色印刷。剧照和细线里的黑色悄悄混了回来，我就重新定义灰色油墨本身：用一种炭灰，它的 15% 网点就是浅灰；红色只出现在暗部。纸上的每一个色调，都只是纸、红、炭灰，或两者叠印。",
        },
      },
      {
        kind: "plates",
        title: "The Sheet and the Brochure",
        intro: pair(
          "The full 22 × 33 in poster, then the brochure it is cut into: the covers, and the ten pages inside. Hover a plate to lift it; click to open it full size.",
          "先是完整的 22 × 33 英寸海报，然后是它裁成的小册子：封面、封底，以及里面的十页。移入可抬起，点击可放大。",
        ),
        plates: [
          { image: "assets/case-study/type3/offscreen-poster.jpg", span: 6, offset: "0px", rotate: 0, alt: "OFF SCREEN poster, 22 by 33 inches", label: "POSTER" },
          { image: "assets/booklets/offscreen-01.jpg", span: 3, offset: "48px", rotate: -0.5, alt: "OFF SCREEN brochure, front cover", label: "C1" },
          { image: "assets/booklets/offscreen-12.jpg", span: 3, offset: "96px", rotate: 0.5, alt: "OFF SCREEN brochure, back cover", label: "C4" },
          ...pagePlates("offscreen", offscreenLabels, [0, 2, 3, 2, 3, 2, 3, 2, 3, 2, 2, 0], [0, 0, 40, 12, 64, 20, 30, 76, 8, 52, 24, 0], [0, -0.4, 0, 0.5, 0, -0.5, 0, 0.4, 0, -0.4, 0.5, 0], "OFF SCREEN brochure").slice(1, 11),
        ],
        note: pair(
          "Printed at final size on Tabloid, one 11 × 11 in sheet per page pair; the fold is the fore-edge and the cut edges meet at the spine.",
          "按最终尺寸印在 Tabloid 纸上，每张 11 × 11 英寸的纸是一对页面；折线是书口，两条裁边在书脊处相合。",
        ),
      },
      {
        kind: "scene",
        title: "The Silver Version",
        intro: pair(
          "The sheet was also made for one metallic silver on red transparent PET: the bare film is the red, and the silver carries every light tone. Here it stands as a backlit 1200 × 1800 mm panel in a bus shelter at night, where the film lets the light through and the silver catches the street.",
          "这张海报还做了一个银色版本，用于在红色透明 PET 片上只印一种金属银：没有印墨的片材就是红色，所有浅色调都由银色承担。这里把它放进夜里候车亭中 1200 × 1800 毫米的背光灯箱：片材透出灯光，银墨映出街道。",
        ),
        // A live scene (src/print-scene.js), baked in Blender on 13 Dec 2026; the still holds its place until
        // the first frame is drawn, and stays where WebGL2 is missing.
        scenes: [
          {
            id: "offscreen-shelter",
            still: "assets/case-study/type3/offscreen-silver-shelter.jpg",
            alt: "The silver OFF SCREEN poster, silver ink on red film, in a backlit bus-shelter panel at night",
            help: pair("Drag to look around the panel; pinch, or hold ⌘ / Ctrl and scroll, to come closer. Double-click to step back.", "拖拽可以绕着灯箱看；双指捏合，或按住 ⌘ / Ctrl 滚动，可以走近；双击回到原位。"),
          },
        ],
        note: pair(
          "A scene rendered from a 3D model at the panel’s real size, not a photograph. The artwork is the silver sheet of 2 November.",
          "这是按灯箱真实尺寸建模渲染的场景，不是实拍。画面用的是 11 月 2 日的银色版本。",
        ),
      },
    ],
    access: "Rendered from the final two-ink print PDFs; the silver mock-up is a Blender render of the silver print file.",
  },
  "/hohhot": {
    year: "2026 Fall",
    title: "Hohhot",
    category: "Type Design / Conference Identity",
    summary: pair(
      "A typeface drawn from Mongolian script, and the identity it carries for TYPE 2026, a typography conference placed in Hohhot. In Mongolian a word hangs from one vertical spine; Hohhot gives Latin letters a shared shoulder instead, and is always set a quarter turn, reading down the page.",
      "一款从蒙古文字发展出来的字体，以及它为 TYPE 2026 撑起的视觉识别；这场字体设计大会设在呼和浩特。蒙古文的一个词挂在一条竖直的脊线上；Hohhot 让拉丁字母共用一条“肩线”，并且永远转 90° 排版，从上往下读。",
    ),
    heroImage: null,
    heroAlt: "Hohhot type specimen and city guide",
    // Spread 4 (pp. 8–9): the word on its shoulder, and from the spine to the shoulder.
    printMockup: { publication: "hohhot", start: 4 },
    points: [
      { label: "City", ...pair("Hohhot writes in two directions: Mongolian runs down the page in columns that move left to right, Chinese runs across, and the two stand side by side on its signs.", "呼和浩特用两个方向书写：蒙古文从上往下，列从左往右推进；中文横着写。两种文字在城市的招牌上并排站着。") },
      { label: "Typeface", ...pair("Seven modules on a 5 pt pixel grid build every glyph: the stem, the taper, the cap, the bar, the turn, the turn from a stem and the diagonal. They touch and never overlap.", "每个字形都由 5 pt 像素网格上的七个模块组成：竖、收尾、帽、横、转角、从竖笔转出的转角、斜线。它们彼此相接，从不重叠。") },
      { label: "Iteration", ...pair("The first alphabets stood upright, with the shoulder lying across like a rule. After critique I turned the face a quarter turn for good, so the shoulder stands like the spine it came from, and let the type alone become the image on every piece.", "最初的字母表是直立的，肩线横躺着，像一条分隔线。评图之后，我把字体永久转了 90°，让肩线像它的来源那条脊线一样立起来，并且只让文字本身成为每件作品的图像。") },
      { label: "Pieces", ...pair("Two 3 × 6 ft posters in black on white and white on black, a T-shirt, a name badge, and a sixteen-page specimen and city guide.", "两张 3 × 6 英尺的海报（白底黑字与黑底白字）、一件 T 恤、一个胸牌，以及一本十六页的字体样本兼城市指南。") },
    ],
    sections: [
      {
        kind: "copy-grid",
        left: {
          title: "From the Spine to the Shoulder",
          en: "In Mongolian script a word is one stroke: every letter is a short stroke on a single vertical stem that runs the length of the word. Latin letters stand apart. Hohhot gives them a line that every letter shares, a shoulder, and lets every stroke grow from it, hang below it or close around it.",
          zh: "在蒙古文里，一个词就是一笔：每个字母都是一条贯穿全词的竖直主干上的短笔画。拉丁字母则彼此分开。Hohhot 给它们一条共用的线，也就是“肩线”，让每一笔从这条线上长出来、挂在它下面，或围绕它闭合。",
        },
        right: {
          title: "Always Turned",
          en: "Set upright, the shoulder lies across like a rule. Turned a quarter turn clockwise, it stands again, and the face reads down the page with its columns moving from left to right, as Mongolian does. Posters, badge and booklet all keep that one direction.",
          zh: "直立排版时，肩线横躺着，像一条分隔线。顺时针转 90° 后，它重新站立，字体从上往下读，列从左往右推进，和蒙古文一样。海报、胸牌和小册子都保持这一个方向。",
        },
      },
      {
        kind: "plates",
        title: "The Specimen",
        intro: pair(
          "Sixteen pages, 5.5 × 8.5 in, staple-bound, black and white: the face, its modules and alphabet, the city and the conference. Hover a page to lift it; click to read it.",
          "十六页，5.5 × 8.5 英寸，骑马钉装订，黑白印刷：字体、它的模块和字母表、城市与大会。移入可抬起页面，点击可阅读。",
        ),
        plates: pagePlates("hohhot", hohhotLabels, SIXTEEN.spans, SIXTEEN.offsets, SIXTEEN.rotates, "Hohhot specimen"),
        note: pair(
          "The final print file of 13 December 2026. Photographs are credited on their pages.",
          "2026 年 12 月 13 日的最终印刷文件。照片出处标注在各自页面上。",
        ),
      },
      // The poster and the badge as they hang (src/print-hang.js), then the
      // print files flat.
      {
        kind: "hang",
        scene: "banners",
        title: "The Posters",
        intro: pair(
          "One design at 3 × 6 ft, in white on black and in black on white, hung as street banners on either side of a pole. The words run off the sheet: TYPE26 and HOHHOT continue past the trim.",
          "一款 3 × 6 英尺的海报，黑底白字与白底黑字两个版本，做成街道横幅挂在灯杆两侧。文字跑出画面：TYPE26 和 HOHHOT 越过裁切线继续延伸。",
        ),
        scenes: [{ id: "hohhot-banners", title: "On a street pole", help: "Drag to turn the pole. Pinch or Ctrl/⌘-scroll to zoom" }],
      },
      {
        kind: "hang",
        scene: "badges",
        title: "The Badge",
        intro: pair(
          "A 6 × 9 in name badge: the attendee’s name, role and portrait on the front, the conference, its dates and venue on the back, and on both sides the face running down the edge. Shown as badges are worn, on two cords through eyelets and on a lanyard and clip.",
          "一张 6 × 9 英寸的胸牌：正面是参会者的名字、身份和照片，背面是大会、日期和场地，两面的边缘都有这款字体从上往下跑过。按胸牌实际佩戴的方式展示：两根圆绳穿过金属扣眼，或一条挂带加金属夹。",
        ),
        scenes: [
          { id: "hohhot-badge-cord", title: "On a cord", help: "Drag a badge to turn it. Pinch or Ctrl/⌘-scroll to zoom" },
          { id: "hohhot-badge-lanyard", title: "On a lanyard", help: "Drag a badge to turn it. Pinch or Ctrl/⌘-scroll to zoom" },
        ],
      },
      {
        kind: "plates",
        title: "The Print Files",
        intro: pair(
          "The posters and the badge flat, as they were sent to print.",
          "海报和胸牌的平面印刷文件。",
        ),
        plates: [
          { image: "assets/case-study/type3/hohhot-poster-white-on-black.jpg", span: 3, offset: "0px", rotate: -0.4, alt: "Hohhot conference poster, white on black, 36 by 72 inches", label: "POSTER · WHITE ON BLACK" },
          { image: "assets/case-study/type3/hohhot-poster-black-on-white.jpg", span: 3, offset: "56px", rotate: 0, alt: "Hohhot conference poster, black on white, 36 by 72 inches", label: "POSTER · BLACK ON WHITE" },
          { image: "assets/case-study/type3/hohhot-badge-front.jpg", span: 3, offset: "18px", rotate: 0.4, alt: "Hohhot conference badge, front, 6 by 9 inches", label: "BADGE · FRONT" },
          { image: "assets/case-study/type3/hohhot-badge-back.jpg", span: 3, offset: "74px", rotate: 0, alt: "Hohhot conference badge, back, 6 by 9 inches", label: "BADGE · BACK" },
        ],
      },
    ],
    access: "Rendered from the final print files of 13 December 2026.",
  },
}

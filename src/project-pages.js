// What every project's inside page says. How it is set: project-article.js/.css.
//
// The rules for the words (Red, 23 December 2026: 言简意赅，说人话):
// - say what you do in the game, or what the thing is, then what I changed;
// - about a hundred English words a page, and the Chinese says the same thing
//   the way a person would say it, not as a translation;
// - no tables, no process record, no notes about sources; one idea a section;
// - numbers only from the playtest sheets and the design documents.
//
// Every pair is [English, 中文]. Chinese is written in Simplified.

const pair = (en, zh) => [en, zh]

/* ---------- A booklet, every page of it in order (page-map.js). Its pages are
   listed in print-mockup-data.js, under the name given here. ---------- */

const pageMap = (book, more) => ({ kind: "pagemap", book, caption: pair("Click a page to open it, click it again to put it back", "点一页看大图，再点一下放回去"), ...more })

/* ---------- Build and Shoot: three drawings on one kind of board. ---------- */

const board = (label, marks, over = "") => {
  const n = 9
  const cells = []
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) cells.push(`<rect x="${x * 40}" y="${y * 40}" width="40" height="40"${marks.has(`${x},${y}`) ? ` class="${marks.get(`${x},${y}`)}"` : ""}/>`)
  return `<svg viewBox="-1 -1 362 362" role="img" aria-label="${label}"><g class="pa-board">${cells.join("")}</g>${over}</svg>`
}
const marksOf = (list, name) => list.map((at) => [at, name])
const walk = ["1,7", "2,7", "3,7", "4,7", "4,6", "4,5"]
const drawings = {
  walk: board("A path of six marked squares across the board", new Map(marksOf(walk, "is-mine")), `<circle class="pa-ink" cx="180" cy="180" r="11"/>`),
  build: board("Blocks one, two and three levels high on marked squares", new Map([...marksOf(walk, "is-mine"), ["5,4", "is-block"], ["5,3", "is-block"], ["5,2", "is-block"]]), `<circle class="pa-ink" cx="180" cy="180" r="11"/><g class="pa-count"><text x="220" y="186">1</text><text x="220" y="146">2</text><text x="220" y="106">3</text></g>`),
  shoot: board("A shot of range four that crosses three of its own marks and reaches seven", new Map(marksOf(["3,4", "4,4", "5,4"], "is-mine")), `<circle class="pa-ink" cx="60" cy="180" r="11"/><path class="pa-line" d="M76 180 H338 M326 170 L338 180 L326 190"/>`),
}

const icon = (body) => `<svg viewBox="0 0 34 34" aria-hidden="true">${body}</svg>`
const cardIcon = (letter) => icon(`<rect x="7" y="3" width="20" height="28" rx="2.5"/><text x="17" y="21" text-anchor="middle">${letter}</text>`)
const symbols = [
  { mark: cardIcon("A"), name: pair("Action card", "行动卡") },
  { mark: cardIcon("R"), name: pair("Resource card", "资源卡") },
  { mark: cardIcon("M"), name: pair("Ammo card", "弹药卡") },
  { mark: cardIcon("H"), name: pair("Health card", "生命卡") },
  { mark: icon('<path class="is-soft" d="M17 5 29 12V24L17 31 5 24V12Z"/><path d="M5 12 17 19 29 12M17 19V31"/>'), name: pair("Block", "方块") },
  { mark: icon('<rect x="6" y="6" width="22" height="22"/><path d="M6 6 28 28M28 6 6 28"/>'), name: pair("Land marker", "领地标记") },
  { mark: icon('<circle cx="17" cy="12" r="5.5"/><path class="is-soft" d="M7 30C7 22 27 22 27 30Z"/>'), name: pair("Player", "玩家") },
  { mark: icon(`<rect x="5" y="5" width="24" height="24" rx="3"/>${[[11, 11], [23, 11], [11, 17], [23, 17], [11, 23], [23, 23]].map(([x, y]) => `<circle class="is-ink" cx="${x}" cy="${y}" r="1.7"/>`).join("")}`), name: pair("Die", "骰子") },
  { mark: icon('<path d="M17 4 28 11V23L17 30 6 23V11Z"/><circle class="is-soft" cx="17" cy="17" r="4.5"/>'), name: pair("Guard", "守卫") },
]

/* ---------- Screens. ---------- */

const shot = (folder, ext) => (name, alt, caption = null, span = 4) => ({ image: `assets/${folder}/${name}.${ext}`, alt, caption, span })
const deminer = shot("serial-deminer", "png")
const deminerClose = shot("serial-deminer", "jpg")
const hunter = shot("sbh/screens", "jpg")
const instrument = shot("instrument/screens", "png")
const fridge = (name, alt, caption) => ({ image: `assets/myfridge/app/${name}.jpg`, alt, caption, span: 2, screen: true })
const hub = shot("case-study/assets-hub", "png")
const hubClose = shot("case-study/assets-hub", "jpg")
const dropline = shot("case-study/dropline", "png")
const importer = shot("case-study/figma-importer", "png")

export const projectPages = {
  "/serialdeminer": {
    summary: "A puzzle game about clearing a minefield.",
    intro: pair(
      "A convoy is coming and the road is full of mines. Find them, place your explosives, then set off just one. If you planned it well, the rest go off one after another.",
      "车队要来了，路上全是地雷。先找出地雷，摆好炸药，然后只引爆一个。摆对了，其余的会一个接一个炸开。",
    ),
    facts: [["Award", "First place, ArtCenter Game Jam 2024"], ["Role", "Game and level design, in a team"], ["Time", "48 hours"], ["Play", "itch.io", "https://drcharless-scp.itch.io/serial-deminer"]],
    lead: { kind: "youtube", id: "yZgmrNLV1Pg", title: "Serial Deminer video", still: true },
    sections: [
      {
        title: pair("One chance", "只有一次机会"),
        text: pair(
          "The theme of the game jam was chain reaction, so you can’t set off the charges one by one.",
          "比赛的主题是连锁反应，所以炸药不能一个一个引爆。",
        ),
        media: [{ kind: "pictures", ratio: "16 / 9", items: [
          deminer("01-iPBd_9mAN", "Explosives placed on the desert floor", null, 6),
          deminer("02-we8S3oXEt", "The title screen", null, 6),
        ] }],
      },
      {
        title: pair("From grid to level", "从方格到关卡"),
        text: pair(
          "My teammate Bedi and I designed the levels. We started with simple grids, built them in 3D, played them and changed them. The first levels are easy, the later ones harder.",
          "关卡是队友 Bedi 和我一起做的。先画方格，再搭成 3D，自己玩，再改。前几关很简单，越往后越要动脑。",
        ),
        media: [{ kind: "pictures", rows: true, ratio: "11 / 9", items: [
          deminer("10-Rg6ZVaB8p", "A level drawn as a grid"),
          deminer("11-UU2kbPdbH", "A second grid with a wall"),
          deminer("12-VG2jA9Il6", "A third grid"),
          deminer("14-ouluH8FSt", "The first blocks of a level in 3D"),
          deminerClose("15-level-close", "A level with a bridge over water"),
          deminerClose("16-level-close", "A finished level in the editor"),
        ] }],
      },
    ],
  },

  "/pitchfork": {
    summary: "A music magazine, designed from cover to cover.",
    book: { publication: "pitchfork", start: 2 },
    intro: pair(
      "Pitchfork is a music website. I turned it into a printed magazine: one issue, twenty pages.",
      "Pitchfork 是一个音乐网站。我把它做成了一本纸质杂志：一期，二十页。",
    ),
    facts: [["Role", "Design and layout"], ["Format", "20 pages, US Letter"], ["Type", "Publico, IvyPresto, Garamond Premier"], ["Issue", "Fall 2024"]],
    sections: [
      {
        title: pair("Colour from the albums", "颜色来自专辑"),
        text: pair(
          "The cover and the contents are black and white. Inside, the colours come from the albums: lime for Brat, pale blue for Short n’ Sweet.",
          "封面和目录是黑白的。翻开以后，颜色跟着专辑走：《Brat》是荧光绿，《Short n’ Sweet》是浅蓝。",
        ),
        media: [pageMap("pitchfork")],
      },
    ],
  },

  "/analog-game": {
    summary: "A board game about fighting for ground.",
    intro: pair(
      "Two to four mages fight on a floating island. Every square you walk over becomes yours, and your land pays for the walls you hide behind and the shots you fire.",
      "两到四个法师在一座浮岛上对打。走过的每一格都归你，再用这些地换掩体和子弹。",
    ),
    facts: [["Role", "Design, rules, playtests"], ["Players", "Two to four"], ["Length", "About 30 minutes"], ["Versions", "Four"]],
    sections: [
      {
        title: pair("Walk, build, shoot", "走，造，打"),
        text: pair(
          "Roll the die and walk. Spend the squares you took on blocks to climb or hide behind. A shot flies further when it crosses your own land.",
          "掷骰子，往前走。用走过的格子换方块，可以爬上去，也可以躲在后面。子弹经过自己的地，会飞得更远。",
        ),
        media: [{ kind: "drawings", items: [
          { svg: drawings.walk, caption: pair("Roll a six, walk six", "掷到六，走六格") },
          { svg: drawings.build, caption: pair("Blocks stack up to three", "方块最高叠三层") },
          { svg: drawings.shoot, caption: pair("Roll a four, reach seven", "掷到四，打到七格") },
        ] }],
      },
      {
        title: pair("Too much to learn", "要学的太多"),
        text: pair(
          "Version two felt about right. Then I added guards that no player controls, and by version four there was so much to learn at the start that some players lost patience.",
          "第二版的难度刚好。后来我加了不归任何玩家管的守卫。到了第四版，一开始要学的太多，有人就没耐心了。",
        ),
      },
    ],
  },

  "/bns_gdd": {
    summary: "The rulebook for the board game Build and Shoot.",
    intro: pair(
      "I wanted a new group to be able to play without me there to explain. So I wrote it all down.",
      "我想让新玩家不用我在旁边讲，也能玩起来。所以我把规则都写了下来。",
    ),
    facts: [["Role", "Rules, writing, layout"], ["Format", "28 pages"], ["Version", "Fourth"], ["Players", "Two to four"]],
    sections: [
      {
        title: pair("What is on the table", "桌上有什么"),
        text: pair(
          "The art wasn’t ready, so I used symbols for now.",
          "美术还没做好，先用符号代替。",
        ),
        media: [{ kind: "symbols", items: symbols }],
      },
      {
        title: pair("One turn", "一个回合"),
        text: pair(
          "Play cards to move, shoot or build. Pick up what is lying around you. Let the guards move. Then spend your land on new items.",
          "用牌来走路、开枪或造方块，捡起身边的东西，让守卫行动，最后用领地买新道具。",
        ),
      },
      {
        title: pair("Guards", "守卫"),
        text: pair(
          "They patrol, chase, shoot, and run away when they are hurt. I put every case into a table, but in the playtest people still had to ask how to move them.",
          "它们会巡逻、追人、开枪，受伤了会逃。每种情况我都写进了表里，可试玩的人还是要反复问它们怎么走。",
        ),
      },
    ],
  },

  "/myfridge": {
    summary: "An app for wasting less food.",
    intro: pair(
      "Food goes bad because we forget it’s there. MyFridge reads your receipt, tells you what to eat first, and shows how much money you threw away.",
      "食物会坏，是因为我们忘了它还在冰箱里。MyFridge 扫一下小票就知道你买了什么，提醒你先吃哪样，再告诉你扔掉了多少钱。",
    ),
    facts: [["Role", "Research, wireframes"], ["Team", "Kaiyi, Mika, Allen, Red"], ["For", "People living alone for the first time"], ["Research", "Seven interviews"]],
    sections: [
      {
        title: pair("No shopping list", "没有购物清单"),
        text: pair(
          "Most people we interviewed don’t keep a shopping list. One said it stresses them out. So the app never asks for one.",
          "我们采访的人大多不写购物清单，有人说一写就有压力。所以这个应用从来不要你写。",
        ),
        media: [{ kind: "pictures", rows: true, items: [
          fridge("1-start", "The start screen: Track food purchases and freshness status", pair("Start", "开始")),
          fridge("2-scan", "The camera on a shop receipt", pair("Scan a receipt", "扫小票")),
          fridge("3-list", "What the receipt says you bought, sorted into fridge and freezer", pair("Check the list", "核对买了什么")),
          fridge("4-week", "What expires this week, soonest first", pair("Eat these first", "先吃这些")),
          fridge("5-report", "A chart of the food thrown away in a week, 157 dollars", pair("Thrown away", "扔掉的")),
          fridge("6-strawberry", "Three pounds of wasted strawberries, 17 dollars", pair("What it cost", "花了多少钱")),
        ], note: pair("The food photos are AI-generated.", "食物照片是 AI 生成的。") }],
      },
      {
        title: pair("My sketches", "我画的草图"),
        text: pair("Red means it’s gone bad, yellow means soon, green means it’s fine.", "红色是坏了，黄色是快坏了，绿色是没事。"),
        media: [{ kind: "pictures", items: [{ image: "assets/myfridge/wireframes-red.png", alt: "Hand-drawn wireframes of the app", span: 12, phone: { ratio: "1 / 1", at: "100% 50%" } }] }],
      },
    ],
  },

  "/assethub": {
    summary: "A Mac app for finding your own files.",
    intro: pair(
      "Some of my files are on my computer, some are in the cloud, and I never remember which. Assets Hub is one search bar for all of them.",
      "我的文件有的在电脑里，有的在云盘，我老是记不住哪个在哪。Assets Hub 用一个搜索框找所有文件。",
    ),
    facts: [["Role", "Solo"], ["Platform", "macOS"], ["Made in", "Figma"], ["Status", "Clickable prototype"]],
    sections: [
      {
        title: pair("Look before you open", "先看，再打开"),
        text: pair(
          "Type a word or a tag. You see where a file is, how big it is and when you last used it, without opening it.",
          "输入一个词或标签，不用打开，就知道文件在哪、多大、上次什么时候用的。",
        ),
        media: [{ kind: "pictures", ratio: "20 / 13", items: [
          hubClose("search-close", "The empty search bar on the desktop", pair("Before you type", "还没输入时"), 6),
          hubClose("gallery-close", "Picture results in the search window", pair("Pictures", "找图片"), 6),
          hubClose("inspector-close", "A file with its details", pair("One file", "看一个文件"), 6),
          hub("settings", "The settings window", pair("Settings", "设置"), 6),
        ] }],
      },
    ],
  },

  "/curtain": {
    summary: "A horror game about building your own house.",
    intro: pair(
      "You build a house, room by room. At night something outside asks: “I’m so cold, may I come in?” It sees you through your windows and comes in through your doors.",
      "你一间一间地盖自己的房子。到了晚上，外面有东西问你：“我好冷，可以让我进来吗？”它从窗户看见你，再从门进来。",
    ),
    facts: [["Role", "Design, code"], ["Team", "Two people"], ["For", "That’s Not My Neighbor players"], ["Status", "In development"]],
    play: pair("Click to play. Nobody knocks yet.", "点一下就能玩，还没有人来敲门。"),
    sections: [
      {
        title: pair("Rooms that join", "会连在一起的房间"),
        text: pair(
          "Push two rooms together and they open into one. If they touch along exactly three squares, you get a door instead.",
          "把两个房间推到一起，中间就打通了。相接的地方刚好三格长，就会变成一扇门。",
        ),
        media: [{ kind: "pictures", items: [{ image: "assets/case-study/curtain-diagram.png", alt: "A floor plan of joined rooms with yellow doors and footprints outside", span: 12 }] }],
      },
    ],
  },

  "/frontrooms-3d": {
    summary: "A first-person horror game about staying quiet.",
    intro: pair(
      "Something called the Relay is hunting you by sound. Creep and it can’t hear you. Walk or run and it can. A closed door slows it down, but it hears you close it.",
      "有个叫 Relay 的东西在追你，全靠听。蹑手蹑脚，它听不见；走路或者跑，它就听得见。关上门能拖住它，可关门声它也听得见。",
    ),
    facts: [["Role", "Solo"], ["Platforms", "iPhone, iPad, Mac"], ["Made in", "Unity"], ["Status", "In development"]],
    sections: [
      {
        title: pair("Two thumbs", "两根拇指"),
        text: pair(
          "The left thumb walks and the right thumb looks. The use button only appears when you look at something you can use, like a door.",
          "左拇指走路，右拇指看四周。使用按钮平时不出现，看向门这类能用的东西时才有。",
        ),
      },
    ],
  },

  "/service-game-ui": {
    summary: "A music game about collecting and playing instruments.",
    intro: pair(
      "Your father leaves you an old mechanical instrument and asks you to learn it. Play songs to win more instruments. Upgrade one far enough and you unlock a memory of him.",
      "父亲留给你一台老旧的机械乐器，想让你学会。弹曲子能赢来更多乐器。一件乐器升到够高的等级，就会解锁一段和他有关的回忆。",
    ),
    facts: [["Role", "Interface, instrument drawings"], ["Team", "Jinqi, Duo, Red"], ["For", "Deemo and Cytus players"], ["Platform", "Phone"]],
    sections: [
      {
        title: pair("One song", "一首歌"),
        text: pair(
          "Pick a level, choose your instruments, tap in time, see your score. I wanted you to always know what you won and what to do next.",
          "选一关，挑乐器，跟着节拍点，看分数。我想让你随时都清楚：得到了什么，接下来做什么。",
        ),
        media: [{ kind: "pictures", items: [
          instrument("level-selection", "The level map", pair("Pick a level", "选关"), 6),
          instrument("instrument-set", "Choosing instruments", pair("Choose instruments", "挑乐器"), 6),
          instrument("tap-tutorial-cut", "The tapping tutorial", pair("Tap in time", "跟着节拍点"), 6),
          instrument("score-result", "The score", pair("See your score", "看分数"), 6),
        ] }],
      },
      {
        title: pair("The second guitar", "第二把吉他"),
        text: pair(
          "Sometimes you win a guitar you already have. In my first draft, you took it apart for coins. Now you get parts to upgrade the one you keep, so a repeat still helps.",
          "有时赢来的吉他，你已经有了。最早的设计是拆了换金币。现在拆了给零件，可以升级留下的那把，重复的也有用。",
        ),
        media: [{ kind: "pictures", items: [
          instrument("decompose-confirm", "Asking before breaking a guitar", pair("Take it apart?", "要拆吗")),
          instrument("decompose-result", "Five parts received", pair("Five parts", "五个零件")),
          instrument("upgrade-preview", "Before and after the upgrade", pair("Upgrade", "升级")),
        ] }],
      },
      {
        title: pair("Reasons to come back", "让人想回来"),
        text: pair("A weekly challenge, an orchestra with friends, and a Lunar New Year event.", "每周挑战、和朋友组的乐团，还有春节活动。"),
        media: [
          { kind: "pictures", items: [
            instrument("weekly-challenge", "The weekly challenge"),
            instrument("orchestra-goals", "The orchestra's shared goals"),
            instrument("event-hub", "The Lunar New Year event"),
          ] },
          { kind: "video", video: "assets/videos/mystery-of-instrument.mp4", poster: "assets/instrument/screens/recording-poster.jpg", caption: pair("The whole prototype, 14 minutes", "完整原型，14 分钟") },
        ],
      },
    ],
  },

  "/alt-controller-2025-a": {
    summary: "A supermarket game you play with a barcode scanner.",
    intro: pair(
      "You are the cashier. A customer wants one brand, one size, sugar-free. Find it on the shelf and scan it before they lose patience.",
      "你是收银员。顾客点名要一个牌子、一种大小，还得无糖。赶在人家不耐烦之前，从货架上找到它，扫码。",
    ),
    facts: [["Role", "Solo"], ["Controller", "Barcode scanner"], ["For", "Supermarket Simulator players"], ["Made in", "Unity"]],
    sections: [
      {
        title: pair("Reading labels", "看懂标签"),
        text: pair(
          "Size, brand, discount, gluten-free. Pick the wrong one and the customer leaves unhappy.",
          "大小、牌子、折扣、无麸质。拿错了，顾客就不高兴地走了。",
        ),
        media: [{ kind: "pictures", items: [{ image: "assets/case-study/super99-hiring.jpg", alt: "A poster: Join our store crew, we are hiring", caption: pair("Lose the job and you can apply again", "丢了工作，可以重新应聘"), span: 12 }] }],
      },
    ],
  },

  "/shroom-pot-showdown": {
    summary: "A two-player game about a mushroom that doesn’t want to be eaten.",
    intro: pair(
      "One player sits on a yoga ball and is the mushroom. The other holds giant chopsticks and tries to catch it. The clock is running.",
      "一个人坐在瑜伽球上，当蘑菇。另一个人拿着一双巨大的筷子，要把它夹住。倒计时一直在走。",
    ),
    facts: [["Role", "Yoga ball base, gyro, calibration"], ["Team", "Group project"], ["For", "Friends at a party"], ["Tested", "Two rounds, 39 surveys"]],
    lead: { kind: "video", video: "assets/videos/shroom-pot-result.mp4", poster: "assets/case-study/shroom-pot-poster.jpg" },
    sections: [
      {
        title: pair("Lean to move", "往前倾，就往前走"),
        text: pair(
          "In March, leaning only tipped the camera. Now it moves the mushroom. In April, 10 of the 19 who answered liked the ball more than the chopsticks, up from 7 of 18.",
          "三月那一版，往前倾只会让镜头歪一下。现在一倾，蘑菇就往前走。更喜欢瑜伽球的人也多了：三月 18 个里有 7 个，四月回答的 19 个里有 10 个。",
        ),
        media: [{ kind: "pictures", items: [{ image: "assets/case-study/shroom-playtest-setup.jpg", alt: "A player on the yoga ball in front of the game", span: 4, ratio: "13 / 15" }], video: { video: "assets/videos/shroom-pot-two-player.mp4", poster: "assets/case-study/shroom-bench-poster.jpg", span: 8 } }],
      },
      {
        title: pair("Still hard to steer", "还是不好控制"),
        text: pair(
          "Walking and turning use the same ball, and players can’t always tell which one they are doing. In April, 12 of 21 said controlling the mushroom was the hardest part. I’d fix that next.",
          "走路和转弯都靠同一个球，玩家有时分不清自己是在走还是在转。四月，21 个人里有 12 个说控制蘑菇最难。下一步先改这个。",
        ),
      },
    ],
  },

  "/service-game-ui-2": {
    summary: "A sci-fi hunting game, made as a clickable prototype.",
    intro: pair(
      "Take a bounty, fly to a planet, kill what lives there, and build better gear from what it drops. Then go again with friends.",
      "接一张悬赏，飞到一颗星球，打倒那里的怪物，用掉落的材料做更好的装备，再叫上朋友接下一张。",
    ),
    facts: [["Role", "Core loop, UI and UX"], ["Team", "Kaine, Weiting, Red"], ["For", "Destiny 2 and Monster Hunter players"], ["Platforms", "Console and PC"]],
    sections: [
      {
        title: pair("Show the fun first", "先让人看到好玩的"),
        text: pair(
          "Five people tried the prototype. The tutorial taught them to walk and shoot, but didn’t show what makes this game different. Now the first fight does: shoot the horn off a beast and it’s yours.",
          "五个人试玩了原型。教程教了走路和开枪，却没让人看出这个游戏特别在哪。现在第一场战斗就能看到：把怪物的角打下来，角就归你。",
        ),
        media: [{ kind: "pictures", items: [
          hunter("tutorial-horn", "Aiming at the horn of a red beast", pair("Shoot the horn", "打下这只角")),
          hunter("tutorial-grenade", "The path of a grenade, drawn across the fight", pair("Grenades", "手雷")),
          hunter("tutorial-cat", "The pet, a robot cat, and what it can do", pair("Your pet", "你的宠物")),
        ] }],
      },
      {
        title: pair("What you need is blue", "缺什么，什么就是青色"),
        text: pair(
          "Pick the gun you want. The parts it still needs are blue everywhere: on the map, on the beast, in the workshop. Break a part off and you keep it, even if you lose.",
          "先选一把想造的枪。它还缺的材料到处都是青色：星图上、怪物身上、工坊里。打下哪个部位，哪个部位就归你，输了也算。",
        ),
        media: [{ kind: "pictures", items: [
          hunter("star-map", "The star map, with a blue line from the pinned gun to one planet", pair("Find the planet", "找到星球")),
          hunter("hunt-aim", "The horn and the core of the beast, marked in blue", pair("Shoot the part", "打下部位")),
          hunter("gun-built", "The finished gun, with two blue horns and a blue eye", pair("Build the gun", "造出这把枪")),
        ] }],
      },
      {
        title: pair("Too many numbers", "数字太多"),
        text: pair(
          "Making a character used to start with twelve stats at once. Now you choose a background first, and each card names only two or three.",
          "以前做角色，一上来就是十二项数值。现在先选出身，每张卡只写两三项。",
        ),
        media: [{ kind: "pictures", items: [
          hunter("cc-background", "Choosing a background", pair("Background", "出身")),
          hunter("cc-species", "Choosing a species", pair("Species", "种族")),
          hunter("cc-appearance", "Choosing how you look", pair("Appearance", "外貌")),
        ] }],
      },
      {
        title: pair("More screens", "其他画面"),
        media: [
          { kind: "pictures", items: [
            hunter("crafting", "The crafting screen", pair("Crafting", "做装备")),
            hunter("weapon-upgrade", "The weapon upgrade screen", pair("Upgrade a gun", "升级武器")),
            hunter("guild-hall", "The guild hall", pair("Meet your guild", "公会大厅")),
            hunter("pvp", "The player against player event", pair("Fight other players", "和玩家对战")),
            hunter("headless-hunts", "The Halloween event", pair("A Halloween event", "万圣节活动")),
            hunter("store", "The store", pair("The store", "商店")),
          ] },
          { kind: "video", video: "assets/videos/space-bounty-hunters.mp4", poster: "assets/sbh/recording-poster.jpg", caption: pair("The main path in two minutes", "主线走一遍，两分钟") },
        ],
      },
    ],
  },

  "/alt-controller-2025-b": {
    summary: "A sushi game for Apple Vision Pro.",
    intro: pair(
      "Pick up the knife, slice the salmon, lay it on rice and send out the plate. There is no controller, just your hands.",
      "拿起刀，切三文鱼，放在饭上，装盘送出去。没有手柄，全靠你的手。",
    ),
    facts: [["Role", "Gestures, interface"], ["Team", "First version with Susan and Conred"], ["Platforms", "Leap Motion, then Vision Pro"], ["For", "Job Simulator players"]],
    sections: [
      {
        title: pair("Grab or pinch", "抓和捏"),
        text: pair(
          "You grab food with your whole hand. You press a button by looking at it and pinching. That way you won’t open a menu while reaching for the knife.",
          "食物用整只手抓，按钮是看着它、两指一捏。这样伸手拿刀时，就不会误开菜单。",
        ),
      },
      {
        title: pair("A clean cut pays", "切得好，赚得多"),
        text: pair(
          "The game measures every slice. The closer it is to the perfect size, the more the dish earns.",
          "游戏会量你切的每一片。大小越接近标准，这份寿司赚得越多。",
        ),
      },
    ],
  },

  "/game-prototype": {
    summary: "A puzzle game about slowing down an accident.",
    intro: pair(
      "An old woman is about to walk onto the tracks, and a train is coming. You can’t move her and you can’t stop the train. You can slow down time, but only in small spots.",
      "一位老太太正要走上铁轨，火车来了。你动不了她，也拦不住火车，只能让几小块地方的时间变慢。",
    ),
    facts: [["Role", "Solo"], ["Controls", "Space, then click"], ["For", "Dumb Ways to Die players"], ["Tested", "Three sessions"]],
    sections: [
      {
        title: pair("Choose what to slow", "让哪里变慢"),
        text: pair(
          "At first the whole scene slowed down. Then I cut it to three small spots at most, and you decide where they go.",
          "一开始是整个画面一起变慢。后来我改成最多三小块，放在哪里由你决定。",
        ),
        media: [{ kind: "pictures", ratio: "16 / 9", items: [
          { image: "assets/case-study/slow-em-down/round-1.jpg", alt: "The first test, with a flat zone on the road", caption: pair("February: a flat circle", "二月：平的一圈"), span: 6 },
          { image: "assets/case-study/slow-em-down/round-2.jpg", alt: "The second test, with a dome you can see into", caption: pair("March: a dome", "三月：一个罩子"), span: 6 },
        ] }],
      },
      {
        title: pair("I drew it first", "先画出来"),
        text: pair(
          "Middle row: what happens if you do nothing. Bottom row: how you save her.",
          "中间一排：什么都不做会怎样。最下面一排：怎么救她。",
        ),
        media: [{ kind: "pictures", rows: true, items: Array.from({ length: 9 }, (_, i) => ({ image: `assets/case-study/slow-em-down/storyboard-0${i + 1}.jpg`, alt: `Storyboard, frame ${i + 1}`, span: 4 })) }],
      },
      {
        title: pair("Only the train worked", "只有火车管用"),
        text: pair(
          "The train worked. But players didn’t know what to do about the bird or the falling piano. So I drew a second level where four things go wrong at once. It isn’t built yet.",
          "火车这一处管用。可是飞起来的鸟和掉下来的钢琴，玩家不知道能拿它们怎么办。所以我画了第二关，四件事同时出错，还没做出来。",
        ),
      },
    ],
  },

  "/butter-beatdown": {
    summary: "A rhythm game you play on a butter churn.",
    intro: pair(
      "Churn to the beat to fill the meter. Go too fast and it jams, and you have to bang the stick against the barrel to free it.",
      "跟着节拍搅黄油，把进度条搅满。太快就会卡住，得用棍子敲桶边，才能接着搅。",
    ),
    facts: [["Role", "Controller design, build, wiring"], ["Team", "Andrew (game), Red (controller)"], ["Made with", "Table saw, laser cutter, soldering iron"], ["For", "Anyone passing by at a showcase"]],
    sections: [
      {
        title: pair("From laundry basket to barrel", "从洗衣篮到木桶"),
        text: pair(
          "Andrew built the first churn from a laundry basket. It worked, but it didn’t feel like a churn. I built a wooden one, waist high, so you have to bend a little and push.",
          "Andrew 用洗衣篮做了第一个搅拌桶。能玩，但手感不像搅黄油。我用木头重做了一个，齐腰高，你得稍微弯下身子，用力搅。",
        ),
        media: [{ kind: "pictures", items: [
          { image: "assets/case-study/butter-controller-blue.jpg", alt: "The blue churn", span: 6 },
          { image: "assets/case-study/butter-controller-red.jpg", alt: "The red churn", span: 6 },
          { image: "assets/case-study/butter-laser-sheet.jpg", alt: "Logos, name plates and arrows cut from one sheet", caption: pair("Every sign on the churns, cut from one sheet", "桶上的标志，都是从这一张板上切下来的"), span: 12 },
        ] }],
      },
      {
        title: pair("What broke", "哪里出了问题"),
        text: pair(
          "My churn was far too loud, the wires came loose, and players didn’t know how to clear a jam. I padded the stick, redid the wiring and made the pads you hit bigger. I haven’t tested those changes yet.",
          "我做的这个桶声音太大，线会松，玩家也不知道卡住了怎么办。我给棍子包了垫子，重新接线，把两边敲的感应片加大。改完还没再测。",
        ),
      },
    ],
  },

  "/alt-controller-2025-c": {
    summary: "A two-player duel fought with your feet.",
    intro: pair(
      "Two squirrel samurai face each other. Step on a pedal to attack or block on that side.",
      "两只松鼠武士面对面。踩哪边的踏板，就往哪边攻击或防守。",
    ),
    facts: [["Role", "Pedal layout, feedback"], ["Controller", "Floor pedals and buttons"], ["For", "Nidhogg players"], ["Status", "Prototype"]],
    sections: [
      {
        title: pair("Blocking was unclear", "防守看不明白"),
        text: pair(
          "Players understood attacking at once, but hesitated to block, because it was hard to see that a block had worked. Next I’ll make a block as clear as a hit.",
          "怎么攻击，大家一上手就会。到了防守就犹豫，因为看不出有没有挡住。下一版，我会让挡住和砍中一样清楚。",
        ),
      },
    ],
  },

  "/to-be-chosen": {
    summary: "The story and script of a survival horror game.",
    intro: pair(
      "A cheer squad’s bus breaks down near a mountain village, and the driver is gone. You play five of them in turn. Each one knows a part of what happened. Only you see all of it.",
      "啦啦队的大巴在山村附近抛锚，司机不见了。你轮流扮演其中五个人。她们各知道一部分，只有你看得到全部。",
    ),
    facts: [["Role", "Narrative director"], ["Team", "Jinqi Chang, Kris Kuerten, Bedi Ruan, Red"], ["For", "Until Dawn and The Quarry players"], ["Format", "Story, script, scene chart"]],
    sections: [
      {
        title: pair("From one hero to five", "从一个主角到五个"),
        text: pair(
          "My first version had one hero, Mia. She saw everything and solved the mystery for you. So I split the story between five people and charted who sees what, scene by scene.",
          "第一版只有一个主角 Mia。她什么都看到了，也替你把谜解了。于是我把故事拆给五个人，再画一张表，一场一场标出谁看到什么。",
        ),
        media: [{ kind: "pictures", items: [{ image: "assets/tbc/pov-switch-chart-act-1.jpg", alt: "A chart of the first act: which character you play in each scene, and who else is there", span: 12, phone: { ratio: "4 / 3", at: "0% 50%" } }] }],
      },
      {
        title: pair("Who they are", "他们是谁"),
        text: pair("Faces I had in mind while writing.", "写的时候，我想的是这些脸。"),
        media: [{ kind: "cast", people: [
          { name: "Mia", line: pair("Leads the squad, doubts herself", "带队的人，总怀疑自己"), image: "assets/tbc/cast/mia-a.jpg" },
          { name: "Alexis", line: pair("The other captain, too proud", "另一个队长，不肯服软"), image: "assets/tbc/cast/alexis-b.jpg" },
          { name: "Brianna", line: pair("Alexis’s best friend, always scared", "Alexis 的闺蜜，胆子最小"), image: "assets/tbc/cast/brianna-a.jpg" },
          { name: "Jodie", line: pair("Mia’s best friend, says little", "Mia 的好友，话不多"), image: "assets/tbc/cast/jodie-a.jpg" },
          { name: "Coach Sarah", line: pair("The coach, next to go missing", "教练，下一个失踪的人"), image: "assets/tbc/cast/sarah-a.jpg" },
          { name: "Malachi", line: pair("Village elder, leads a ritual", "村里的长老，主持一场仪式"), image: "assets/tbc/cast/malachi-a.jpg" },
        ], note: pair("Mia: Catherine Blades. Malachi: Judge Turpin, Sweeney Todd.", "Mia：Catherine Blades。Malachi：《理发师陶德》里的 Turpin 法官。") }],
      },
      {
        title: pair("One line, rewritten", "改一句台词"),
        text: pair(
          "We read our scenes to each other and fixed what sounded wrong. Brianna is scared, so she can’t sound this sure.",
          "我们把写好的戏念给对方听，哪里不对就改。Brianna 胆子小，说话不该这么肯定。",
        ),
        media: [{ kind: "lines", items: [
          { label: pair("Before", "改之前"), line: pair("“Hey, the match is already over. We don’t need to keep fighting about it.”", "“喂，比赛都结束了，没必要再吵了。”") },
          { label: pair("After", "改之后"), line: pair("“Um… c-can we not start fighting again? The match is… it’s already over, right?”", "“嗯……能、能不能别再吵了？比赛……已经结束了，对吧？”") },
        ] }],
      },
    ],
  },

  "/ongoing-game-project": {
    summary: "A survival game about owing your father money.",
    intro: pair(
      "Bills chase you, and money is your only ammo. When you run out, Dad helps. Every time he does, it goes on a tab, and at the end of the year you pay for it.",
      "账单追着你跑，钱就是你的子弹。打光了，爸爸会帮你。他每帮一次，就记一笔账。到了年底，你得还。",
    ),
    facts: [["Role", "Solo"], ["Length", "One year in six minutes"], ["For", "Vampire Survivors and Papers, Please players"], ["Status", "In development"]],
    lead: { kind: "video", video: "assets/videos/dad-wave-teaser.mp4", poster: "assets/case-study/dad-gameplay.png", caption: pair("The opening", "开场") },
    sections: [
      {
        title: pair("Dad becomes the final boss", "爸爸变成最后的敌人"),
        text: pair(
          "In November the help stops. What you still owe becomes his health bar.",
          "到了十一月，他不再帮你。你还欠着的钱，全变成他的血条。",
        ),
      },
      {
        title: pair("What players missed", "玩家没看出来"),
        text: pair(
          "Testers didn’t notice when Dad turned from helper to enemy. I’m fixing that now.",
          "试玩的人没看出爸爸什么时候变成了敌人。我现在就在改这个。",
        ),
      },
    ],
  },

  "/narrative-design-document": {
    summary: "A booklet about the typeface Untitled Sans.",
    book: { publication: "specimen", start: 1 },
    intro: pair(
      "Untitled Sans was made to look ordinary. I paired it with *Under the Skin*, Jonathan Glazer’s film about an alien who looks ordinary too.",
      "Untitled Sans 是一款故意做得很普通的字体。我把它和 Jonathan Glazer 的电影《皮囊之下》放在一起，片中的外星人看上去也很普通。",
    ),
    facts: [["Role", "Design and layout"], ["Format", "16 pages, 9¼ × 12⅛ in"], ["Typeface", "Untitled Sans"], ["Foundry", "Klim"]],
    sections: [
      {
        title: pair("One letter at a time", "一次看一个字母"),
        text: pair(
          "One page shows how the z is cut, another the round part of the a. The sample sentences describe scenes from the film.",
          "一页看 z 的斜切，一页看 a 圆的那部分。用来试字的句子，写的都是电影里的画面。",
        ),
        media: [pageMap("specimen")],
      },
    ],
  },

  "/enlargements": {
    summary: "A biography of the illustrator Dean Cornwell.",
    book: { publication: "enlargements", start: 2 },
    intro: pair(
      "Dean Cornwell painted the murals in the Los Angeles Central Library. A critic called them enlarged magazine illustrations. I used the insult as the title.",
      "Dean Cornwell 画了洛杉矶中央图书馆的壁画。有评论家说，那不过是放大的杂志插图。我把这句挖苦当成了书名。",
    ),
    facts: [["Format", "16 pages, US Letter"], ["Paper", "Newsprint, rice paper cover"], ["Type", "LTC Caslon, Castoro Titling"], ["Role", "Design and layout"]],
    sections: [
      {
        title: pair("Pulled out and enlarged", "抽出来，放大"),
        text: pair(
          "Some lines are pulled out of the text and enlarged, and a row of dots keeps their place. The cover does the same on two sheets: the lines are on rice paper, the text they came from on the newsprint below.",
          "有些句子从正文里抽出来放大，原来的位置留一行小点。封面也这样做，用了两张纸：抽出来的句子印在上面的宣纸上，原文印在下面的新闻纸上。",
        ),
        media: [pageMap("enlargements")],
      },
    ],
  },

  "/off-screen": {
    summary: "A poster and brochure for a horror film series.",
    // The page opens on the poster. The scroll cuts it, folds it, stacks, staples, opens and
    // closes it, and then it is the book itself (print-fold.js). Where that cannot run, the
    // page opens on the book, on this spread, as every other does.
    book: {
      publication: "offscreen", start: 1,
      fold: {
        still: "assets/print-fold/offscreen-poster.webp",
        alt: "The OFF SCREEN poster, silver on red film",
        label: "The poster is cut into six sheets, folded, stacked and stapled into the brochure",
        steps: [pair("Cut", "裁"), pair("Fold", "折"), pair("Stack", "叠"), pair("Staple", "订"), pair("Open", "翻")],
        hint: pair("Drag to turn", "拖动可以转"),
      },
    },
    intro: pair(
      "One big poster shows twelve A24 horror films. Cut it into six sheets, fold them, and you have the brochure.",
      "一张大海报，放进十二部 A24 恐怖片。裁成六张，对折，就是节目册。",
    ),
    facts: [["Role", "Design and layout"], ["Poster", "22 × 33 in"], ["Brochure", "12 pages, 5½ × 11 in"], ["Inks", "Red and charcoal"]],
    sections: [
      {
        title: pair("You hear it first", "先听见"),
        text: pair(
          "Horror is mostly what you can’t see. So each film gets its sound, [BUZZING] or [FOGHORN], in tiny red type that climbs the page like a volume meter.",
          "恐怖片最吓人的，往往是看不见的东西。所以每部片子都配上声音：[BUZZING]、[FOGHORN]，很小的红字，像音量表一样往上爬。",
        ),
        // The poster first, then the brochure it is cut into.
        media: [pageMap("offscreen", { plate: { image: "assets/case-study/type3/offscreen-poster.jpg", ratio: 2 / 3, alt: "OFF SCREEN poster, 22 by 33 inches" } })],
      },
      {
        title: pair("In silver", "银色版本"),
        text: pair(
          "The same poster in silver ink on red film, lit from behind in a bus shelter at night.",
          "同一张海报，用银墨印在红色胶片上，装进夜里公交站的灯箱。",
        ),
        media: [{ kind: "scene", id: "offscreen-shelter", still: "assets/case-study/type3/offscreen-silver-shelter.jpg", alt: "The silver OFF SCREEN poster, silver ink on red film, in a backlit bus-shelter panel at night", caption: pair("A 3D scene, not a photo. Drag to look around.", "这是三维场景，不是照片。拖动可以换个角度看。") }],
      },
    ],
  },

  "/hohhot": {
    summary: "A typeface for an imagined type conference in Hohhot, Inner Mongolia.",
    book: { publication: "hohhot", start: 4 },
    intro: pair(
      "In Mongolian, a word hangs from one vertical line. I drew Latin letters that share a line too, then turned them on their side to read from top to bottom.",
      "蒙古文的一个词挂在一条竖线上。我画了一套拉丁字母，让它们也共用一条线，再转过来，从上往下读。",
    ),
    facts: [["Role", "Typeface and layout"], ["For", "TYPE 2026, an imagined conference"], ["Pieces", "Posters, badge, booklet"], ["Booklet", "16 pages, 5½ × 8½ in"]],
    sections: [
      {
        title: pair("Seven shapes", "七个形状"),
        text: pair(
          "Every letter is built from the same seven shapes on a pixel grid. The shapes touch but never overlap.",
          "所有字母都由同样的七个形状拼成，排在像素格子上，彼此挨着，从不重叠。",
        ),
        media: [pageMap("hohhot")],
      },
      {
        title: pair("In the street", "挂在街上"),
        text: pair(
          "Two posters, one on each side of a pole. The words run off the edge.",
          "两张海报挂在灯杆两边，字一直跑到纸外面去。",
        ),
        media: [{ kind: "hang", scene: "banners", scenes: [{ id: "hohhot-banners", caption: pair("Drag to turn", "拖动可以转") }] }],
      },
      {
        title: pair("Around your neck", "挂在脖子上"),
        text: pair(
          "Your name and photo on the front, the date and the place on the back.",
          "正面是名字和照片，背面是时间和地点。",
        ),
        media: [
          { kind: "hang", scene: "badges", scenes: [{ id: "hohhot-badge-cord", caption: pair("On a cord", "绳子") }, { id: "hohhot-badge-lanyard", caption: pair("On a lanyard", "挂带") }] },
        ],
      },
      {
        title: pair("The same pieces, flat", "平铺着看"),
        media: [
          { kind: "plates", plates: [
            { image: "assets/case-study/type3/hohhot-poster-white-on-black.jpg", span: 3, offset: "0px", rotate: -0.4, alt: "Poster, white on black, 36 by 72 inches" },
            { image: "assets/case-study/type3/hohhot-poster-black-on-white.jpg", span: 3, offset: "56px", rotate: 0, alt: "Poster, black on white, 36 by 72 inches" },
            { image: "assets/case-study/type3/hohhot-badge-front.jpg", span: 3, offset: "18px", rotate: 0.4, alt: "Badge, front, 6 by 9 inches" },
            { image: "assets/case-study/type3/hohhot-badge-back.jpg", span: 3, offset: "74px", rotate: 0, alt: "Badge, back, 6 by 9 inches" },
          ] },
        ],
      },
    ],
  },
  "/dropline": {
    summary: "A tray app for an Apple Studio Display XDR.",
    intro: pair(
      "Dropline is a tray app for Windows\u00a011. It makes an external Apple Studio Display\u00a0XDR work well with a laptop.",
      "悬线是 Windows 11 上的托盘小工具，让外接的 Apple Studio Display XDR 和笔记本好好配合。",
    ),
    facts: [["For", "Apple Studio Display XDR"], ["System", "Windows 11 24H2 or later, so far tested on one computer"], ["Price", "Free and open source, MIT License"], ["Download", "GitHub", "https://github.com/RedHong01/StudioDisplayXdrWinController/releases/latest"]],
    lead: { kind: "pictures", items: [
      dropline("poster-zh", "The poster in Chinese", null, 6),
      dropline("poster-en", "The poster in English", null, 6),
    ] },
    sections: [
      {
        title: pair("The break shows what to fix", "断在哪里，就修哪里"),
        text: pair(
          "One line hangs from the computer, passes the cable, the picture, HDR and the keys, and turns into the brightness slider of the external display.",
          "一根线从电脑挂下来，经过连接线、画面、HDR 和按键，拐个弯，就是外屏的亮度滑块。",
        ),
        media: [{ kind: "pictures", items: [
          dropline("panel-ok", "The panel when all is well, in Chinese and in English", null, 6),
          dropline("panel-lost", "The panel when HDR is gone: the line is broken at that row", null, 6),
        ] }],
      },
      {
        title: pair("It starts the repair itself", "自己开始修"),
        text: pair(
          "Plug in the display or wake the computer. If 5K60 or HDR is missing, a repair starts by itself, and the screen is black for a while. It does not always work. Then the panel says what to do next.",
          "插上显示器，或者电脑醒来以后，没有 5K60 或者 HDR，就自动开始修，屏幕会黑一会儿。不是每次都修得好。没修好，面板会写明下一步做什么。",
        ),
        media: [{ kind: "pictures", rows: true, items: [
          dropline("repair-1", "The external display: the row HDR has slipped", pair("No HDR", "没有 HDR")),
          dropline("repair-2", "The external display is black", pair("Black for a while", "黑一会儿")),
          dropline("repair-3", "The external display: 5K60 and HDR stand in line", pair("Back again", "回来了")),
        ] }],
      },
      {
        title: pair("Each screen has its own level", "两块屏，各管各的"),
        text: pair(
          "With only the external display on, the brightness keys set it, 5% a press. The laptop screen keeps its own brightness.",
          "只亮外屏时，亮度键直接调外屏，每按一下 5%。内屏有自己的亮度，互不影响。",
        ),
        media: [{ kind: "pictures", items: [
          dropline("levels", "Four presses: the external display goes from 52% to 72%, the laptop screen stays at 70%", pair("Left, the external display; right, the laptop screen, off", "左边是外屏，右边是没亮着的内屏"), 12),
        ] }],
      },
      {
        title: pair("Screenshots look like the screen", "截图和屏幕上一样"),
        text: pair(
          "With HDR on, screenshots that you copy keep the right brightness and color.",
          "HDR 开着，复制下来的截图，亮度和颜色也是对的。",
        ),
        media: [{ kind: "pictures", items: [
          dropline("screenshot", "A piece taken out of the external display has the colors it has there", null, 12),
        ], note: pair("Studio Display XDR is an Apple product. This tool is not affiliated with Apple.", "Studio Display XDR 是 Apple 的产品，本工具与 Apple 无关。") }],
      },
    ],
  },
  "/figma-importer": {
    summary: "A Unity plugin that turns Figma frames into UI you can edit.",
    intro: pair(
      "Figma Importer is a plugin for Unity. It turns a Figma frame into UI you can go on editing. But first it shows you what will look different.",
      "Figma Importer 是 Unity 插件，把 Figma 画框变成可以接着编辑的界面。动手之前，先让你看清哪里会变样。",
    ),
    facts: [["For", "Unity 6"], ["Price", "Free and open source, MIT License"], ["Based on", "FigmaToUnityImporter by ManakhovN", "https://github.com/ManakhovN/FigmaToUnityImporter"], ["Download", "New window coming soon on GitHub"]],
    lead: { kind: "pictures", label: "the import window", items: [
      importer("window", "The import window beside a large number 1. Eight places in a game’s shop will look different in Unity, and each has its number", null, 12),
    ] },
    sections: [
      {
        title: pair("Figma on top, Unity below", "上面是设计稿，下面是场景"),
        text: pair(
          "The whole frame stands in between. Where the window expects a difference, it puts a number. You choose what each layer becomes: an object, a picture, or nothing. Layers that are alike share one line.",
          "中间是整个画面。窗口估计哪里会变样，就在哪里编号。每一层变成什么由你选：物体、图片，或者不要。一样的图层合成一行。",
        ),
        media: [{ kind: "pictures", items: [
          importer("sides", "The window with its three parts marked: Figma at the top, the frame in the middle, Unity at the bottom", null, 6),
          importer("groups", "A frame of 1,869 layers, listed in 26 lines", null, 6),
        ] }],
      },
      {
        title: pair("Import once, then update", "导入一次，以后更新"),
        text: pair(
          "You can stop an import, go on, and undo it. When the design changes, you don’t start over: the window lists what changed, and you tick what you want.",
          "导入可以停下、接着导，也能撤销。设计稿改了，不用从头再来：窗口列出改了什么，你勾上要的就行。",
        ),
        media: [{ kind: "pictures", items: [
          importer("import", "The window while it imports: the finished part of the frame is clear, the rest is still dark", null, 6),
          importer("updates", "The window lists what changed in Figma, such as a price that went from 320 to 560", null, 6),
        ] }],
      },
      {
        title: pair("Next to your scene", "放在场景旁边"),
        text: pair(
          "Wide or narrow, it can stay open while you work. It follows Unity’s dark or light theme, in English or Chinese.",
          "放宽放窄都行，做事的时候一直开着。深色、浅色跟着 Unity，文字有中文和英文。",
        ),
        media: [{ kind: "pictures", items: [
          importer("widths", "The window in three widths", null, 6),
          importer("skins", "The window half dark and in Chinese, half light and in English", null, 6),
        ], note: pair("The game in the pictures is an example. This plugin is not affiliated with Figma or Unity.", "图里的游戏是示例。本插件与 Figma、Unity 两家公司无关。") }],
      },
      {
        title: pair("Posters", "海报"),
        media: [{ kind: "plates", plates: [
          { image: "assets/case-study/figma-importer/poster-window.png", span: 3, offset: "0px", rotate: 0, alt: "Poster: First, see what changes. The import window under a large number 1" },
          { image: "assets/case-study/figma-importer/poster-meter.png", span: 3, offset: "56px", rotate: 0, alt: "Poster: One pixel, one meter. A pause menu as high as a tower, and a small red figure in front of it" },
          { image: "assets/case-study/figma-importer/poster-names.png", span: 3, offset: "18px", rotate: 0, alt: "Poster: Same box, two names. What Figma calls it in red, what Unity calls it in blue on top" },
          { image: "assets/case-study/figma-importer/poster-text.png", span: 3, offset: "74px", rotate: 0, alt: "Poster: Text stays text. Blue lines run round the letters, wider and wider" },
        ] }],
      },
    ],
  },
}
projectPages["/uiux-prototype"] = projectPages["/assethub"]

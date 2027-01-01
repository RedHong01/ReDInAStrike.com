# 交接：抽屉式内页的版式和文字

> 2026-12-23（Claude）。Red 的原话：「抽屉式内页展开之后的 information hierarchy 和 typography 还是不够简洁大方，而且很多地方有不说人话的情况……找那种专业的 graphic design 的 portfolio 网站作为参考……极大程度上的把很多东西弄得更加言简意赅一些」。

**状态**：内页重做已经在 Red 的提交 `101a015` 里（12-23 13:06，已推送）。`docs/` 当天按 Red 说的「生成 docs」重新生成了；它进了 `main` 并推送以后，线上才会从 12-13 的旧版换成新版。提交和分支的现状写在 `preview-bar-HANDOFF.md` 的「当前状态」里。

## 现在的样子

24 个内页（12-31 加了 Dropline 和 Figma Importer）共用一套版式，一个地方改，全部跟着变。

- **文字和图**：`src/project-pages.js`。每页：条上的一句话（`summary`，只有英文）、开头（英文 + 中文）、四条事实、作品本身、最多四个小节。
- **怎么排**：`src/project-article.js`（结构）和 `src/project-article.css`（版式）。
- **参考和依据**：`reference/portfolio-inner-pages.md`（约四十个专业作品集页面的实测数字）。

版式规则：

- 三种字号：开头、正文、小字。小标题和正文一样大，只靠深浅区分。没有标签、方框、分隔线、大写小标题。
- 两条线：英文从左边线开始，中文从页面中线开始，行距相同，一行对一行。左边线和项目条上那几行字对齐，所有宽度都是。700px 以下上下排。
- 图用同一个十二栏网格，每一行都排满。有册子的五个项目用页面地图，整本按顺序排（12-28 起，见 `page-map-HANDOFF.md`）。很宽的图在手机上只露最要紧的一段，点开是整张（`phone: { ratio, at }`）。
- 项目自己的字体照旧（`project-type-systems.css`）。中文标题的粗细跟着英文走（`--zh-heading-weight`），中英文第一行站在同一条线上（`--zh-rise`、`--zh-heading-rise`）。
- 段落最后一行不会只剩一两个字（`project-article.js` 里的 `zhWords`、`enWords`）。

文字规则：

- 先说玩家做什么，或者这东西是什么；再说我改了什么。每页英文最多 180 词（不算事实行；多数在一百词左右），中文说同一件事，按中文的说法写，不逐字翻译。
- 不写表格、过程记录、资料来源说明、「学到了什么」。不用破折号，不用「不是……而是……」。
- 数字只用问卷和设计文档里真有的。没做成的、没测过的，照实说。
- 两条注明不能删：MyFridge 的食物照片是 AI 生成的；To Be Chosen 的参考照片写明是谁（Red 早先的要求）。

## 中文字体

衬线中文用的是思源宋体的子集（`public/fonts/NotoSerifSC-*-Subset.woff2`），只有网站用到的字。原来的子集缺了一半左右，缺的字会掉到系统字体，一行里混两种字形，iPhone 上会变成黑体。12-23 重做过，现在齐全。**写了新的中文以后**，审计会报缺哪些字，按 `scripts/subset-chinese-font.py` 开头写的命令再做一次。引号和破折号故意没收进去：About 的英文句子里有中文引号，收了会变成全角。

## 换过的图

都是新文件，原图没有动：

- `case-study/assets-hub/*-close.jpg`：同一张桌面截图裁近一点，窗口里的字看得清了。
- `serial-deminer/15-level-close.jpg`、`16-level-close.jpg`：去掉 Unity 编辑器的工具栏和窗口阴影。
- `instrument/screens/tap-tutorial-cut.png`：手机外面四个灰角改成透明。
- `tbc/pov-switch-chart-act-1.jpg`：只留第一幕，不带图例，字大了一半多。
- `myfridge/app/1-start.jpg` 到 `6-strawberry.jpg`：从 Figma 文件 High Fidelity 页导出的六屏，讲完一遍怎么用。原来是十二张 226px 宽的小图。
- `case-study/shroom-pot-poster.jpg`、`shroom-bench-poster.jpg`：两段录像各自的一帧。原来两段用同一张封面，第一段的封面还不是它自己的画面。

Dropline（12-31）：`case-study/dropline/*.png` 从 Studio Display 仓库的 `design/portfolio/` 导出，要改图去那里改了再导，再跑 `scripts/optimize-lossless-images.mjs`。事实行里的 Download 连到 GitHub 的最新发布页（`releases/latest`），出新版不用改。

Figma Importer（12-31）：`case-study/figma-importer/*.png` 来自插件自己的物料文件夹 `portfolio-assets/`（窗口的图在 `kit/web/`，封面是 `kit/site-cover`，海报用 `posters/` 里 1600×2400 那一份）。要改图去那里改了再导，再跑 `scripts/optimize-lossless-images.mjs`。窗口的图是在 Unity 里真实运行时拍的，里面的游戏是示例。事实行里的 Download 现在写「New window coming soon on GitHub」：新窗口发布以后换成链接（`src/project-pages.js`）。

## 原来的长文案

没有删，整套移到 `reference/inner-pages-long-2026-12/`，网站不再加载。要找规则表、问卷数字、POV 表，去那里拿事实。其中四处说法是错的，那个文件夹的 README 里有写。

原来的「Who It Is For」定位图和 Iteration / My role 大标题也撤了。对应的信息现在在事实行（Role、Team、For、Tested）和小节里。

## 怎么验证

- `npm run audit:inner-pages`：先查文字（长度、破折号、繁体字、半角标点、两种语言都有）和字体有没有缺字，再把 22 页在 390、834、1440 宽各打开一遍（字号数、左边线、中线、基线、尾行、图排满、图都在、每个画面有高度、没有横向溢出），最后用 Safari 的内核在手机宽度点一张图。三种宽度可以分开同时跑（`--widths=390` 等）。加 `--words` 只查文字，加 `--only=curtain` 只查一页。
- `audit:responsive --details-only`：内页的边距和项目条对齐。
- `audit:playable` 现在用真显卡跑。游戏画面和页面一样宽，软件渲染太慢，会误报超时。
- 换了图片后跑 `node scripts/measure-article-media.mjs`，图片加载前才会先占好位置。

12-23 的结果，最后的代码：以上全部通过；`audit:preview-handoff` 的十二组通过；`audit:responsive --details-only` 在 320 到 1728 共九种宽度通过，`--rules-only` 通过；`scroll-fold --only=page`、`print-mockup`、`print-assets` 通过。首页、About、简历和打开的项目条在 1440、834、390 宽与改之前逐像素一致。`print-hang` 没有跑完（软件渲染，机器太忙），它查的代码这次没有动，画面用真显卡看过。没测：真 iPhone / iPad。

顺手修的一个老毛病：iPhone 和 iPad 上点内页的图没有反应。Safari 只把自己带点击监听的元素当成可点的，而看图的监听挂在整个页面上（`main.js` 的 `buildProjectDetailDrawer` 里有说明）。

## Red 定了的

- **SushiGo、Squirrel Samurai、FRONTROOMSSS 三页先不放画面**（12-23，问要不要从录像里挑不露脸的截图，Red：「先不放」）。三页只有文字，版式是完整的。Red 自己提起之前，不要再问，也不要从录像里截图：前两个的录像里有玩家和队友出镜，第三个是还没发布的游戏。

## 等 Red 决定

- **MyFridge 的 Figma 原型先收起来了。** 文件没有公开，访客看到的是「登录 Figma」。把文件设成「知道链接的人可看」，再删掉 `src/prototype-embeds.js` 里那一行的 `closed: true`，原型就回到页面上。
- **印刷成品里的错字**（网站照原图展示，没有改图）：Pitchfork 目录页「Music Revivews」「Sabrina Carpeter」、内页「Billie Eillish」、封底「Muisc Reviews and News」，封面「Beyonce」没有重音符号；Enlargements 有几条图注还写着「Source to confirm」。
- Shroom Pot 的队友名字没有确认过，现在写「Group project」。
- Curtain 的另一位成员没有写名字，现在写「Two people」。

# 交接：项目条、迷你 header、文章抽屉、标题 logo、项目字体

> 最后更新：2026-12-20（Claude，会话"迷你版本滑动行为"的续接会话）。接手的 AI：先读「当前状态」「还没做」「Red 待决定」，再动手。每做完一步更新本文件。
> 精确的本地路径（字体和 logo 源文件、测试脚本、工作流日志）不进公开仓库，写在仓库外：`~/Downloads/preview-bar-handoff/README.md`。
> 规则依据：`MOTION_SYSTEM_SPEC.md` 第 7、9 节。

## 当前状态

Red 的提交 `047ba53`（12-20 01:41，已推送）包含：窄屏项目条的钉住和收缩、12 套项目字体、To Be Chosen 的 logo。**之后的改动全部未提交**，`docs/` 也没有重新生成，线上还是旧版。

### 1. 任何宽度都会缩成小 header（Red：「任何断点我都希望它能够变成小的header」）

- 桌面（>980px 横屏）：`updateProjectPreviewLead()`（`src/main.js`）。窄屏（≤980px 或竖屏）：`src/stacked-project-bar.js/.css`。高度：92 / 84 / 76px。
- 窄屏的条只排版一次，收缩时每个部分按"收缩量"画在静止位置和迷你条位置之间，没有阈值、没有计时。
- 图片怎么让位，分三种：图片本身就是 logo（`pictureLogo`）→ 图片缩成迷你条的 logo；图里的名字画在和条同色的底上（`pictureName`：Pitchfork、The Mystery of Instrument、To Be Chosen）→ 图里的名字自己走到迷你条，升上来的文字像一块板从下面把图盖住；其他 → 图缩到和标题 logo 一样宽后不再缩，被推到 header 下面，logo 从它的下边缘露出来。
- 从页面顶部快速甩下来后，桌面条会比它的行矮 44px（栏宽还在变宽，条高没有重测）。已修：`watchProjectPreviewColumn()`。

### 2. 第一个项目贴住 header（「任何断点下，第一个项目和上方的header不应该有任何gap」）

- 打开的条从线到线，上面不再留边。页面顶部、滚动中、窄屏和桌面都贴着。
- 合上的第一行上方仍保留和其他行一样的 22px 留白。

### 3. 展开和收起同高（「frontrooms卡片……被点击展开和未展开的高度不一致」）

- 桌面：行和条共用 `--project-slot-height`（16:9 图片 + 6 个 caption step）。图片在条里保持卡片的位置和大小，所以打开、关闭、切换都不会推动下面的内容。
- 例：1632px 宽时，条从 432px 变成 504px。图片上方约 24px、下方约 73px。

### 4. 所有抽屉同一速度（「让每一个抽屉式内页，不管它的长或者是短，经常打开的速度要一样，并且是丝滑的」）

原因有四个，都已改掉：

1. 动画的是高度，640ms 内从 0 拉到全长，所以长文章的边缘 2–3 帧就飞过屏幕，短文章慢慢走。
2. 页面滚动和抽屉各有一个时钟；点击那一帧排版就变了（24px 下跳，顶部还有 header 瞬间收起）。
3. 打印样机、Unity、Figma 在滑动途中启动，页面停 0.3–2.7 秒，然后跳一大步。
4. `performance-prelude.js` 几乎每帧往 `<html>` 写一个没人读的变量，整页（含文章）每帧重算样式。

现在的做法（`src/project-drawer-motion.js`，规格见第 9 节）：

- 最终版面一次排好，屏幕上看得见的部分用 transform 从原位移到新位置。移动距离是窗口的高度，和文章长短无关。打开 640ms，关闭 520ms。
- 时钟在第一帧画出来之后才开始，所有部分共用一个开始时间。
- 点击时只放进文章的前三段，落定后空闲时补其余的，始终比读者多一屏半。游戏等读者停在那里才加载；视频和 Figma 原型落定后马上加载，安静下来才露出（Figma 原来会闪两次白，现在加载页是深色的）。Serial Deminer 的视频一开始就有自己的首帧（`public/assets/video-stills/`，由 `scripts/capture-video-stills.mjs` 生成；只给自己的视频做，别人视频的封面不存）。打字机等抽屉停稳才开始。
- 打印项目：书的第一帧是一张静态图（`public/assets/print-stills/`，由 `scripts/capture-print-stills.mjs` 生成），跟着抽屉滑出来；引擎落定后启动，原位接手。着色器异步编译，纤维纹理在 worker 里生成。
- 离开的顺序固定：文章先收回，条再收回，然后才是分类、About 或另一个项目（`leaveOpenProject()`）。
- 从深处关闭：文章直接从当前位置收到条下面，不再滚回开头。
- 打开或关闭途中随时可以滚动、再点、按 Escape、换项目、切分类、切走标签页；以最后一次选择为准。
- 从迷你条打开时，被条盖住一截的下一行先露出来，抽屉紧跟在它后面。落定那一帧什么都不跳。
- 文章里的图片和视频先占位再加载（`src/media-sizes.js`，由 `scripts/measure-article-media.mjs` 生成）。之前 Pitchfork 的文章会在加载时变长 1424px，Hohhot 2686px。

实测（22 个项目，长 404–24,177px）：打开 651–678ms（Chromium，真实显卡，120Hz）、688–764ms（WebKit，60Hz，机器负载 170 以上时测的）；点击本身 5–27ms（原来最多 472ms）。页面顶部打开第一个项目在 WebKit 里约每秒 30 帧，因为栏宽随 header 一起变，每帧都要排版。

### 5. 标题 logo（14 个）

文件在 `public/assets/case-study/title-logos/`，项目数据 `titleLogo`。规则（Red）：矢量从 Figma 或项目自己的字体导出，不从图里抠；没有矢量才用原图（Super99、SushiGo 的游戏原 logo）。logo 要完整，小字、线条、条码都算在内；名字占整个 logo 高度的比例写在 `titleLogoName`。

### 6. 项目自己的字体

`src/project-type-systems.css`，项目数据 `typeSystem`。仓库里只放开源字体（`public/fonts/projects/`，`OFL.txt`）；系统字体只写名字；商业字体等授权。

## 复核时踩过的坑（接手必读）

- 钉住的条有一条 `clip-path … !important`（底色多伸一行像素到 header 下面）。它一度也作用在关闭用的快照上，条就不滑走，停 280ms 后消失，而当时的审计全部通过。现在快照被排除，审计多了 `--only=close` 和 `--only=drawer` 两组。改这条规则前先跑它们。
- 卡片自己有 `transition: transform`。用 transform 搬过的卡片收尾时，要先让浏览器看到"没有 transform"的样子，再把过渡还给它，否则会多播 0.3 秒（`play()` 里的 `clear()`）。
- 打开和关闭用的快照挂在 `<body>` 下，目录里的规则管不到它，只有被复制的计算样式还在。漏一个属性就会看见：`text-transform` 没复制，Curtain 的名字在整个推入和推出过程中断成 "CURTAI / N"；宽度只精确到千分之一像素，原本刚好放得下的日期掉到第二行。现在都修了（`PROJECT_PREVIEW_SNAPSHOT_TYPE_PROPERTIES`、`keepProjectTypeOnItsLines()`），`--only=snapshot` 会把 22 个项目两个方向的每一行字都比一遍。
- 换分类和点 About 会重建目录的行。要在取出第一张卡之前读滚动位置并关掉 scroll anchoring（`reconcileCatalogRows()`），否则窄屏上页面会先跳回顶部。
- 往回滚时，页面比脚本早一帧动，条还没变高，条和文章之间会露出一条纸色（每个滚轮刻度闪一次）。文章的底色现在往条下面多垫 76px（`.project-detail-drawer::before`）。
- 新版 Chrome 的 `scrollBy` / `scrollTo` 会返回一个"滚动结束"的 Promise；在 Playwright 的 `evaluate` 里直接返回它，滚动被打断就永远等不到。用花括号包住。
- `performance-prelude.js` 以前会丢掉隐藏标签页里等待的帧，凡是用自己的句柄判断"已经排了一帧"的循环都会从此停住。现在和浏览器原生一致，保留并继续。

## 12 月 20 日下午（Red 看过之后的修改，未提交）

- Space Bounty Hunter 的 logo 原来只有中间那行字，现在是完整的：YEAR 4039、下面的线、名字、条码。矢量来自 Figma「Game as Sevice」的 `1443:2782`（年份 `1443:2787`、名字 `1443:2784`、条码 `1477:7051`）。`titleLogoName: 110 / 174` 让名字保持原来的大小，年份和条码加在外面。
- MyFridge 现在用自己的 logo（`title-logos/my-fridge.svg`），颜色是站点的黑（#001122，Red 要求）。文字的矢量来自 Figma「Interaction G4」的 `1466:1661`。原来的冰箱图标是苹果 SF Symbols 的符号，许可不允许用在 logo 里，Red 同意按网站的风格重画：两块实心方角的门，上门对齐「My」，下门底边压在「Fridge」的基线上，两只脚的底边对齐「g」的最低点（含 overshot，Red 选定的 A3），把手是镂空的。卡片封面图里画着的还是旧图标。
- 其他 12 个项目的 logo 和各自的图逐个对比过，没有缺的部分。
- OFF SCREEN「The Silver Version」上方的红色粗线去掉了（`.case-scene-section .gdd-plates`）。海报和册子图组上方同样的线保留。
- 窄屏小 header 的顶边原来会留下图片的一条细线（DAD、Slow'em Down 等），图片现在多推出去 2px。

## 还没做

1. Red 看过录像后的修改。
2. 提交（等 Red 说）。提交前 `git status --porcelain`，多个会话共用这个仓库。`docs/` 只在 Red 要求时用 `node scripts/build.mjs` 生成。
3. 桌面条改成和窄屏一样的连续收缩（现在有两个阈值，图片和简介用 260ms 淡出）。可选。
4. 手机上受众图的标签重叠（原有问题）。
   其他原有的小处，都没动：换项目时旧卡片瞬间失色；关闭的第一帧其他行的线一起出现，鼠标下那张彩色卡先变点再回彩色；站点菜单从竖列一帧变成一行；窄屏关闭时条的底线下面多一条分隔线（共 2px）；1024×1366 页面顶部的条会先长高 81px 再收缩；Super99、DAD、Space Bounty Hunter、Slow'em Down、SushiGo、Enlargements、OFF SCREEN 在收缩到八九成时，图里的名字和露出来的 logo 会同时看见一会儿；在抽屉收回的 0.5 秒里按浏览器后退，画面会跳一下。
5. MyFridge 的 Figma 原型链接 404：文件还在，需要 Red 把分享设成知道链接的人可看。

## Red 待决定

- 桌面条变高后，图片留在卡片的位置（上 24px、下 73px），还是在条里居中？
- 能否下载两个开源字体：Baloo 2（Shroom Pot 正文）、Plus Jakarta Sans（MyFridge）。
- 需要授权才能上线的字体：Pitchfork（Desire Pro、IvyPresto、Garamond Premier Pro、Publico Headline）、Enlargements 正文（LTC Caslon、Trade Gothic LT）、OFF SCREEN（Willow、Alternate Gothic ATF、News Gothic）、Untitled Sans（Klim）、Super99（Eras ITC）、Butter Beatdown（Hansel Rough、Texas Tango、Rodin）。
- 没有自己界面字体的项目：Serial Deminer、Squirrel Samurai、Slow'em Down，继续用网站字体。
- `public/fonts/MinionPro-Regular` 是自托管的 Adobe 字体；Curtain 的 WebGL 包里带有 Hiragino Sans GB 的字形数据。两处都有授权风险。
- Curtain 卡片的图是别人短片的缩略图；Curtain 的副标题和标题重复。
- Narrative Design Document 卡片用的是 Untitled Sans 海报，不是文档本身。
- 图里有课程信息（"Assignment 1"、"GD4" 等）。
- 名字写法不统一：Build and Shoot / Build n Shoot，Assets Hub / Asset Hub。
- Space Bounty Hunter 标题图的署名；MyFridge 小组 logo 的归属，以及封面图和内页截图里的旧冰箱图标（SF Symbols）要不要也换；Assets Hub 整张海报缩小后是否可以接受。

## 怎么验证

- 开发服务器端口 5173（`.claude/launch.json`）。
- 审计脚本：`audit:preview-handoff`（九组，可用 `--only=`：seams, category, hover, push, switch, stack, close, drawer, snapshot；两三组可以同时跑）、`audit:responsive`（`--widths=`、`--details-only`、`--rules-only`、`--resize-only`，可并行）、`audit:playable`、`audit:print-*`。
- 用无头 Playwright 测，不要依赖隐藏的浏览器窗格。测打印项目要开真实显卡（`--enable-gpu --ignore-gpu-blocklist --use-angle=metal`），软件渲染会假性卡 2 秒。
- 钉住的元素用 `getClientRects()[0]` 读位置，不要用被缓存的 `getBoundingClientRect`。
- 改了作品图、纸张、灯光、相机或起始页后，重新运行 `scripts/capture-print-stills.mjs`。
- 给文章增加或替换图片、视频后，重新运行 `scripts/measure-article-media.mjs`。
- 给 `youtubeEmbed(…, { still: true })` 的视频换了封面后，重新运行 `scripts/capture-video-stills.mjs`。
- 这几个旧审计在 `047ba53` 上就已经失败，描述的是更早的动效或页面结构，不代表新问题：`audit-cursor-compat`（光标尺寸）、`audit-drawer-switch`（旧的抽屉切换）、`audit-event-performance`（把 /uiux-prototype/ 当成没有目录的页面）、`audit-scroll-hover` 的 WebKit 部分。
- `audit-route-content <旧版地址> <新版地址>` 逐页比较内容。和 `047ba53` 比，只多了视频首帧和书的静态首帧，少了书的两张平面页（只在没有 WebGL 时才放）。
- 12-20 复核了三轮：六人（约 40 条）、三人（14 条）、两人（12 条）；新引入的全部修正，并用他们的脚本复测。最后一轮修正之后没有再请人复核，只跑了全部审计、22 个抽屉和随机操作。

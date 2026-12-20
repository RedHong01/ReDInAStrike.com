# 交接：项目条（预览）滑动收缩、标题 logo、项目字体、印刷品卡片、窄屏重做

> 最后更新：2026-12-19 21:41 PST（Claude 会话"迷你版本滑动行为"）。下一个接手的 AI：先读「当前状态」「后台进行中」「下一步」，再动手。每做完一步更新本文件。
> 精确的本地路径（课程文件夹里的 logo/字体源文件、测试脚本、后台任务日志）不进公开仓库，写在仓库外：`~/Downloads/preview-bar-handoff/README.md`。
> 规则依据：`MOTION_SYSTEM_SPEC.md` 第 9 节（本次已补充多条），以及 Red 的运动规则（不透明板推动、不能一帧跳变、滚动状态只由位置决定、同一时刻只有一个动画主人）。

## 当前状态

### 已完成并已提交（Red 的提交 `d5ce4bf`，20:43）

- **桌面端（>980px 横屏）预览条滑动收缩成迷你条**：第一次点开后，条钉在页眉下，每滚 1px 矮 1px，收到 92px 的迷你条。实现：`updateProjectPreviewLead()`（`src/main.js`），卡片借用内页 lead 的属性（`data-project-detail-open` + `data-project-preview-lead`）。
- **文字对齐画出来的图**：照片项目滑动时标题块平移到图片中线（`styles.css` 里注释 "lines up with what is drawn"）；logo 项目（`data-title-logo`）的文字块用上下内边距差对准 logo 实际墨迹中线（`review-emphasis.css`，数据 `pictureInk`/`pictureAspect`）。实测 ±1px。
- **logo 代替标题**：`titleLogo` 字段。已做：Serial Deminer、Pitchfork（从封面切出的刊头 `pitchfork-wordmark.png`）、FRONTROOMSSS、Butter Beatdown 2。条上不显示网站衬线标题；迷你条里标题位打开，显示 logo。
- **FRONTROOMSSS**：
  - 图片换成游戏自带的矢量 logo，并加宽 viewBox，使 logo 只占图框的 66%（`public/assets/case-study/frontroomsss/logo-picture.svg`）。迷你条标题用紧凑版 `logo.svg`。
  - 点开卡片时播放游戏标题画面的 SSS 推出动效（`src/picture-relay.js`，常数取自游戏脚本：0.9 秒、近 S 在 0.58 落定、远 S 在 0.5 出发并在 0.12 内淡入）。落定那一帧与静态 logo 逐像素一致。
  - 条和内页改用游戏自己的字体：Bayon 和 Source Serif 4（`data-type-system="frontroomsss"`，字体在 `public/frontroomsss/fonts/`）。内页目前没有文字内容，只有一张 logo 图。
- **滚回项目的问题（WebKit）**：打开内页时页面要滚回项目，过去约四分之一的概率停在文章底部。根因：`html` 设了 `scroll-behavior: smooth`，逐帧 `scrollTo({behavior:"auto"})` 变成会被滚动锚定打断的平滑滚动。修复：`setPageScrollTop()`（`behavior:"instant"`），用于 `startProjectPreviewAnchor`、`smoothScrollProjectDetailCardToTop`、`scrollToPageSection` 的即时分支、`navigateRouteWithoutTransition`。滚回期间关闭滚动锚定；减少动态模式下在内页高度定下后写一次。实测 0/18 失败（修复前约 1/4）。
- **`performance-prelude.js` 的矩形缓存**不再为预览行、预览卡、lead 卡返回缓存值（这些元素随滚动移动，缓存会过期，曾让内页以 92px 的 lead 打开）。
- **钉住时关闭**：快照改为视口坐标（`projectPreviewRowIsPinned()`），关闭第一帧不再上跳 32px（这是原有 bug）。**从顶部关内页**后把页面放在预览自己的钉住位置（`settleProjectPreviewAfterDrawer()`），避免下一次滚动时一次缩 25px。

### 已完成、未提交

- **印刷品卡片不再贴边**：Pitchfork、Enlargements、OFF SCREEN、Hohhot、Narrative Design Document（Untitled Sans 海报）、Assets Hub、MyFridge 改成 `imageFit: "contain"` + `imageScale: 0.86`，整张放在卡片里。延伸的底色取自图片边缘（白封面延伸白、Hohhot 延伸黑、MyFridge 延伸绿、OFF SCREEN 保留 Red 选的红胶片底）。改动在 `src/main.js` 和 `src/type3-cases.js` 的项目数据里。Assets Hub 整张海报缩小后海报小字看不清，等 Red 判断。
- `MOTION_SYSTEM_SPEC.md` 第 9 节新增的多条规则。
- logo 项目空标题位留下的间距（head 的 row-gap、subtitle 的 margin-top）改成在所有宽度都去掉（原来只在桌面）。窄屏里简介被 `auto 1fr auto` 推到底部的大间距要等窄屏重做一起改。（`src/review-emphasis.css`，21:03）

### 已完成、未提交：8 个项目改成 logo 代替标题（Red 21:10「都改」，21:20「用 figma 直接抓 typeface/svg，避免锯齿和低分辨率抠图」）

logo 文件在 `public/assets/case-study/title-logos/`，项目数据加了 `titleLogo`（`src/main.js` 6 个，`src/type3-cases.js` 2 个）。21:36 在 WebKit 和 Chromium（1440×900）实测：8 个都能收成 92px 迷你条，logo 加载成功、高 32px，底色是各自图片的底色；静止状态不再显示网站标题。截图在临时目录 `logo-bars/`（路径见仓库外 README）。

| 项目 | 来源 | 格式 |
|---|---|---|
| The Mystery of Instrument | 课程文件夹里的矢量 SVG（金色）；Figma 里只有位图 | SVG |
| Super99 | 不在 Figma（pitch deck 里也是图片）；pitch PDF 里嵌的原图，缩半并裁到墨迹 1329×417 | PNG（原图，非抠图） |
| Space Bounty Hunter | Figma「Game as Sevice」文件 Project 2 页，标题文字 Mohave Bold，导出轮廓 | SVG |
| SushiGo | 游戏里的原 logo（633×174 PNG，和卡片图 noren 上同款字形）。Figma 里的 "SushiGo" 是 Bowlby One，和游戏 logo 不是同一字体，不用 | PNG（Red 21:39 决定「用游戏原 logo」） |
| Slow'em Down | Unity 项目里的矢量 SVG，删掉课程那两行；"w" 和 "Down" 交叠处的黑色块是原设计（Illustrator 省略了黑色填充） | SVG |
| DAD | Figma「Undergoing Game Projects」DAD UI Recreation 页 Welcome 标题（Jersey 20），导出轮廓，改白色 | SVG |
| OFF SCREEN | 海报用的 Willow Std（本机 Adobe 字体），macOS CoreText 转轮廓，"off screen" 一行，浅灰 | SVG |
| Enlargements | 封面字体 Castoro Titling，CoreText 转轮廓（字距 0，宽高比与封面一致） | SVG |
| To Be Chosen | **没做**：标题不在任何 Figma 文件里，两份 PDF 都是整页图片，读不到字体 | 保留网站标题，**等 Red 给 deck 链接或字体名** |

工具：`outline` / `outline2`（Swift + CoreText，把本机字体排成 SVG 轮廓，支持分段颜色和外描边），在临时目录 `logos/`。

## 后台进行中（都在原会话里运行；换账号后这些任务会随原会话停止）

1. **窄屏（≤980px 或竖屏）整段过渡的设计**：三个调查（窄屏布局实测、钉住方案对比、lead 与预览统一）加一个裁判，产出逐条修改方案。没有改仓库。
2. **每个项目自己的字体**：按项目找字体文件和网页授权，复核授权，列出需要 Red 决定的商业字体。没有改仓库。
3. **复查本次所有改动**：5 个检查员（滚回、关内页、滑动与快照、FRONTROOMSSS、代码审查）加反驳一轮。注意：它们拿 `HEAD` 当"改动前"对比，但 `HEAD` 已经包含改动；真正的改动前版本是 `529a214`。
4. **FRONTROOMSSS 字体清单复核**（第二遍）。

如果原会话已停：这几项的结果在原会话的工作流日志里（路径见仓库外 README）。读不到就照下面的「下一步」重做调查。

## 下一步（按顺序）

1. **窄屏重做**（Red 已经要求，优先）：
   - 问题已定位：窄屏第一次点开后条在正常文档流里，不钉住；第二次点开内页时，`≤700px` 的规则把 lead 的 `.project-media` 设成 `display:none`（styles.css 约 5855 行 "The phone preview already handed its media to the text"），`≤980px`/竖屏的规则（约 5172 行）把图换成 150px 缩略图，所以图片在开内页时突然消失或变小；logo 项目因为去掉了标题，只剩一行副标题。
   - 目标：窄屏也要钉在页眉下、随滚动收成迷你条（<980px 为 84px，<560px 为 76px）；从预览到内页图片一直保留到迷你条；同一行里的另一张卡片保持可见、顺序不变；开、关、切换、切分类都不能跳。
   - 难点：窄屏一行两张卡上下排，不能像桌面那样钉住整行。候选方案：打开预览时把同行另一张卡移到一个新的行里（拆行），关闭时合回；或对预览行用 `display: contents`。按设计工作流的实测选择。
   - logo 项目在窄屏改成"大图在上、副标题和简介在下"，间距收紧（Red：「这里的spacing不需要这么dramatic」）。顺带修：logo 项目空标题位留下的 head 间距（`.project-preview-head` 的 gap 和 meta 的 margin-top，目前只在桌面去掉）。
   - 改完：在 390×844、676×1069、768×1024、900×700，Chromium 和 WebKit 上逐帧录制，发给 Red 核对。
2. **logo**：只剩 To Be Chosen，等 Red 给标题字体名或 deck 的 Figma 链接，然后用 `outline` 工具转成矢量并加 `titleLogo`。8 个迷你条的截图已发给 Red（21:38）。两行堆叠的 logo（Mystery、Slow'em Down）在 32px 偏小，是否放大待定。
3. **各项目自己的字体**：按字体调查结果，开源授权（OFL 等）的直接自托管，用 `typeSystem` 机制；商业字体列给 Red。
4. 提交前：`git status --porcelain` 并检查本次改动的标记（多会话共享这个仓库，可能互相覆盖）。

## Red 待决定的问题（原话）

- （Red 已答「都改」）原问题：「建议的 9 个项目要不要都改成去掉标题、迷你条显示 logo？」——The Mystery of Instrument、Super99、Space Bounty Hunter、SushiGo、Slow'em Down、To Be Chosen、DAD、OFF SCREEN、Enlargements（最后一个把握中等）。保留标题：Build and Shoot、Build n Shoot GDD、MyFridge、Assets Hub、Curtain、Shroom Pot Showdown、Squirrel Samurai、Narrative Design Document、Hohhot。
- 评估里需要 Red 拍板的问题：
  - Curtain 卡片的图是别人短片《99% Gratuity》的视频缩略图，建议换成 Curtain 自己的画面。
  - Narrative Design Document 卡片用的是 Untitled Sans 字体海报，不是这份文档本身。
  - 图里有课程信息（"Assignment 1"、"GD4"、"GAME DESIGN CHALLENGE"）。
  - 名字写法不统一（Build and Shoot / Build n Shoot；Assets Hub / Asset Hub）。
  - 两行堆叠的 logo 在 32px 迷你条里偏小，是否按墨迹高度放大。
  - Space Bounty Hunter 标题图的署名、MyFridge 小组 logo 的归属。
  - Assets Hub 整张海报缩小后是否可以接受。
- Red 本轮的原话要求：
  - 「所有这些项目如果有自己的type face可以直接都用自己的。」
  - 「这里板式可以稍微变化一下，吧这个图片放大，然后把subtitle和caption放在放大之后的图片的下方。」（Butter Beatdown 窄屏）
  - 「这里的spacing不需要这么dramatic」
  - 「这里我展开了它应该是可以sticky on top并且随着我scroll应该缩小，但是它在这个断点下没有」
  - 「然后在我展开之后上拉和下拉，右边的图片直接消失了。」
  - 「比如说在这里的，时候，我需要你定位这个问题并且revise整个transition」
  - 「还有很多这种卡片，我也需要你适当的把内容缩小然后延伸背后的paper white，因为封面的type和edge离得太近了有不必要的tension」（已做）

## 验证方法

- 开发服务器：`node server.mjs`（端口 5173；本机 `node` 不在 PATH 上，用 ChatGPT 应用自带的 node，见 `.claude/launch.json`）。
- 用无头 Playwright 测，不要依赖 Claude 应用里隐藏的浏览器窗格（它每秒只跑 1 帧）。读钉住元素的位置用 `getClientRects()[0]`，不要用被缓存的 `getBoundingClientRect`。
- 对比"改动前"用提交 `529a214` 的文件（`git show 529a214:src/main.js` 等），通过 `page.route` 注入，不要改工作区。

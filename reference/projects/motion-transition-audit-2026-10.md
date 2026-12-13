# Motion / Transition 审计（2026-10-21）

范围：首页分类菜单、项目卡预览（第一次点击）、详情抽屉（第二次点击）、抽屉吸顶标题、顶栏收缩、目录分隔线。对照参考：ECAL 项目页 *Typeable Images*。

状态：P0 的三项修复已实现（见第 10 节）；P1、P2 尚未开始。第 8 节的问题 1 已按推荐方案定案（hover 不筛选）、问题 3 已定案（接缝那条线归进入的那一行），问题 2 和 4 仍待决定。

---

## 0. 方法和局限

- **原始录屏读不到。** 那个 `Screen Recording … .mov` 在 `screencaptureui` 的私有临时目录里，macOS 隐私保护（TCC）连关闭沙箱的 `cp` 和 Finder 复制都拦下了（`Operation not permitted` / `-8067`）。如果要逐帧对照原视频，需要先把它存到桌面。
- **改为现场复现。** 用无头 Chromium（1280×800，25fps 录像）在本地 dev server 上把同样的操作走了一遍：分类菜单 hover/点击、打开 FrontRooms 3D 预览、再点开抽屉、滚过抽屉末尾、Esc 关闭、预览打开时切分类、顶栏收缩。每一帧同时记录几何数据（`getBoundingClientRect`、`scrollY`、计算后的 `opacity`/`z-index`），以及 `data-filter-phase` 等状态切换的时间戳。
- 你截图里的问题（吸顶的 "FrontRooms 3D" 被一条横线穿过）已经稳定复现，见 C2。
- **不是性能问题。** 每个交互期间都用 `PerformanceObserver('longtask')` 测过，长任务数为 0。下面的问题都出在编排上：状态顺序、时钟、图层，而不是掉帧。
- 下文的时间点指复现录像里从触发操作开始的毫秒数，不是你原视频的时间码。

---

## 1. 设计意图与版式系统（我从代码和页面里读出来的，请确认）

### 1.1 设计意图

1. **纸与墨。** 纸 `#f8f7f5`、墨 `rgb(69,69,69)`、规则线 `#111`，再加一组红/蓝"信号色"（文字选中态 `#ff514d` / `#001eff`）。这是一个像印刷品的编辑型目录，不是一个应用界面。
2. **图像是信号。** 所有图像共用一块二值（Floyd 抖动）表面（`MOTION_SYSTEM_SPEC.md` §1–4）。没被关注的内容停在低信息量的黑白点阵，被关注时（筛选、hover）才"解析"成彩色。动效的唯一材料就是这层纸/墨噪点（Fine Signal Snow）。
3. **在原地阅读。** 分类就像调频；项目不跳新页面，而是在卡片下方原地展开成抽屉，读者永远不丢失位置（§9 "the card remains the document anchor"）。
4. **文字是排版，不是装饰。** 衬线（EB Garamond）负责标题和正文，等宽（Courier Prime）负责元信息，中英双语并排；文案遵循"意图 → 迭代 → 结果"。
5. **结构用 1px 规则线表达。** 行与行、顶栏与内容、预览的上下边，都用一条 1px 线分隔。

### 1.2 版式规范（现状）

| 层级 | 规范 | 来源 |
|---|---|---|
| 颜色 | `--paper #f8f7f5`、`--ink rgb(69,69,69)`、`--rule #111`、展开卡用 `--preview-rule`（白或 `#111`，按对比度选） | `styles.css` `:root`、§9 |
| 字体 | 衬线 `--serif`（EB Garamond / Minion）、等宽 `--mono`（Courier Prime）、中文 `--zh-serif`（Noto Serif SC） | `:root` |
| 字号角色 | 预览标题 48/42/34（行距 1.03）；详情标题 `clamp(42px,7vw,98px)`；章节标题 `clamp(34–44px)`；项目标题 `clamp(28–35px)`；正文 `clamp(14–16px)`、行距 = 字号 + 3；说明文字 `clamp(12–15px)`、行距 = 字号 + 2；副标题用等宽、比说明文字大 1px | `:root`、§10 |
| 网格 | 980px 以上的横屏为两栏目录；980px 及以下或竖屏为单栏；700px 及以下预览内容堆叠；内容宽度 = 100% − 2×(顶栏边距 + logo 宽) | §6、§9 |
| 间距 | 说明文字步长 = 副标题行距；规则线与卡片间距 = 1.5 步长；栏距 `clamp(25–48px)` | `:root` |
| 抽屉内页 | 12 栏图版网格，每行跨度之和是 12 的倍数，`grid-auto-flow: dense`；正文不重复标题、年份、类别 | 记忆规则 / `HANDOFF.md` |

### 1.3 动效语言（现状盘点）

同时在跑的系统：Fine Signal Snow（分类进出场、hover 回彩）、二值 viewport reveal、边界呼吸场（boundary breath）、二值 resize 交接、预览的水平擦入（FLIP 快照）、抽屉高度动画、预览锚定滚动、顶栏指数跟随（`followSpeed 9`）、规则线 `scaleX`、正文打字机、方块光标和光标提示。

时间参数：`styles.css` 里有约 30 种不同的时长（42ms 到 920ms，最常用的是 180ms×22、420ms×19、260ms×13）、6 条 `cubic-bezier`，另外还有 JS 的 `smoothstep`、指数跟随和 CSS `ease`；`main.js` 里有 31 个 `*_MS` 常量。**一套动效系统，却没有一张统一的时长/曲线表**，这是"不专业感"的底层来源：每个部件用自己的时钟，叠在一起就不同步。

---

## 2. 问题清单（复现录像）

| ID | 场景 | 时间点 | 现象 | 为什么不自然 |
|---|---|---|---|---|
| **A1** | 分类菜单 hover → 点击 | 停在 Ongoing 1.1s，再移到 Game 点击：0→1.0s 第一轮出场+进场，1.34s 被打断，又一轮出场+进场，直到 3.7s | 列表完整刷新两次；指针划过几个菜单项，就会开始几轮 | hover 本身在改文档。点击只是"锁定"，用户却看到列表在点击前后各变一次；第二轮还把第一轮的进场腰斩 |
| **A2** | 分类切换的交接帧 | 出场结束约 900ms 处，持续约 80ms（2 帧） | 出场淡到接近纸色之后，所有卡片突然铺满约 40% 浓度的灰黑噪点，然后进场又从稀疏开始 | 交接帧和前后两态都不连续，看起来就是"第二波雪花"。见图 01 |
| **A3** | 分类进场 | 进场期间 | 被选中的卡片跑彩色 snow，被静音的卡片同时跑各自的 `dither-reveal` / `binary-pixel-handoff` | 三种纹理、三个时钟同屏，主次不清 |
| **A4** | 预览打开时点分类 | 点击后 0–1.0s | 其余卡片先恢复成**全彩**约 1 秒，然后溶解成纸，再进场成黑白点阵 | 两个筛选态之间多出一个"未筛选"的中间态，等于闪了一下。见图 05 |
| **B1** | 第一次点击卡片 | 滑动结束（258ms）后的第一帧 | 卡片 top 从 265 跳到 243（−22px），高度从 347 跳到 365 | 滑动的终点不是最终几何，换布局时补了一跳 |
| **B2** | 同一时刻 | 约 80ms | 整个视口（连同被点的卡片）变成一片空白纸，然后才开始水平擦入 | 出现了没有任何内容的帧。见图 04 |
| **B3** | 预览完成 | 擦入结束后约 600ms | 标题、元信息、上下规则线在一帧里同时出现 | §9 写的是"copy enters after the surface has started expanding"，实际却是最后硬切出现 |
| **B4** | Esc 关闭预览 | 收回中途的一帧 | 被裁切的标题 "Fron…" 闪现一帧又消失 | 退场时文字不该再出现 |
| **B5** | 第二次点击 | 抽屉展开期间 | 光标提示 "Click again to view" 还压在大标题上 | 提示已经过期 |
| **C1** | 抽屉打开 | 0–647ms 抽屉高度 0→1045，标题不动；705–922ms 标题才从 y=263 冲到 78，峰值约 29px/帧 | 先展开、停顿、再猛地一跳 | 同一个动作被拆成两段，第二段还在快结束时加速。见图 03 |
| **C2** | 滚过抽屉末尾 | 下一行顶边从 y=211 到 48 的 133px 滚动区间 | 吸顶标题原地不动（只上移 10px），整体透明度 1→0.79→0.45→0.12→0；下一行的规则线和点阵从它下面穿过，横线穿过 "FrontRooms 3D / Individual Game Project" | 吸顶块像一张溶解的薄膜，而不是有体积的实体。**这就是你截图里的问题。** 见图 02 |
| **C3** | 标题退场后 | 静止时也在持续 | 顶栏下的目录卡是高密度、不停呼吸闪烁的黑白噪点；标题淡出时，下面的卡片从空白一帧跳到满密度 | 阅读语境里的持续噪声，加上一次突跳 |
| **C4** | 抽屉里的 Unity 游戏 | 指针在游戏框上时 | 滚轮被 iframe 吃掉，页面滚不动 | 滚动陷阱（交互问题，不是动效问题） |
| **D1** | 顶栏收缩 | 滚动 0→480px | 顶栏高度 200→78，同时所有卡片的 left 161→82、宽度 458→537；滚动停下后还继续变约 400ms | 整个网格随滚动"呼吸"，没有一个静止的参照物 |
| **D2** | 目录规则线 | 靠近顶栏或视口边缘时 | 规则线向中心收缩、渐隐 | 结构线本身在动，失去"参照物"的作用（更正：滚动期间 `data-rule-scroll` 会把 190ms 过渡关成 0ms，所以规则线本身不滞后；之前测到的滞后来自第 11 节的额外帧） |
| **D3** | 全局 | — | 30 种时长、6 条以上曲线 | 部件之间没法同步 |

---

## 3. 根因（定位到代码）

### A1 分类菜单的 hover 本身就在筛选

- `setupNavHoverInteraction()`（`src/main.js:7717`）里，每个菜单项的 `pointerenter`（`:7814`）和 `focusin` 都调用 `setActive(item, { preview: true })`，进而调用 `setCatalogFilter(category)`（`:7600`）。**也就是说 hover 就会跑一整轮出场+进场。**
- `setCatalogFilter` 只在 `catalogFilterPhase === "exiting"` 时把新目标合并进当前这一轮；如果正处于 `"entering"`，它会立刻调用 `startCatalogFilterTransition()`（`:7535`），把刚进场一半的列表再次推出场。`commitCatalogFilterTransition()`（`:7460`）的 enter 计时器结束时，如果目标变了，也会再开一轮。
- 菜单的 `pointerleave` 在 130ms 后执行 `clearActive`（`:7806`）。如果没锁定，它会 `setCatalogFilter(null)`，回到"全部"，又是一轮。
- 点击处理只是设置 `catalogFilterLocked` 并调用 `setActive(..., { forceFilter: true })`，因为 hover 已经启动了同一个目标，这里通常是空操作。**所以"点击后刷新两次"，其实是点击之前的 hover 已经刷新了一次（或多次）。**

### A2 交接帧的灰噪点来自 placeholder

- `active-color-snow.js` 的 `handleCatalogPhase()`（`:2838`）在 `"entering"` 时先 `stopCatalogStates()`，移除所有出场画布，再 `playCatalog(…, "in")`。
- 进场带着 `deferReady`（`catalogPlaybackOptions`），`playCard()`（`:2282`）会先 `startPlaceholder()`，由 `drawPlaceholderState()`（`:1352`）画出墨点密度在 0.2–0.62 之间的噪点；等待时长是 `colorSnowEnterDeferMs`（`main.js` 的 `planCatalogEnterSnowTiming`：54ms + 提交耗时×2，上限再加 120ms）加上逐卡错开。
- 出场的最后一帧接近纯纸色，placeholder 却一上来就是约 40% 墨点。**两个画布之间没有共同的起点**，违反了 §5 "no uncovered structural frame" 的精神：这一帧虽然被盖住了，盖上去的却是另一种画面。

### A3 进场时三套系统并行

探针日志：进场 10ms 内，被选中的卡片挂上 `active-color-snow-canvas`，被静音的卡片挂上 `dither-preview-canvas` 和 `dither-reveal-canvas`（public dither runtime 的 viewport reveal）；第二次切换时还出现了 `binary-pixel-handoff-canvas`。§3 只规定了"同一张卡只有一个 owner"，没有规定"同一次交互只有一种主动效"。

### A4 从预览切到分类时多出全彩中间态

`startCatalogFilterTransition()`（`:7535`）先 `commitProjectPreviewState(preview, false)`，把 `"project-preview"` 的静音状态撤掉，所有卡片因此恢复全彩；之后出场 snow 才开始，约 1 秒后才进入新分类的静音状态。

### B1、B2 预览展开时的跳动和空白帧

- `requestProjectPreviewExpansion()`（`:9678`）先把目录滑到阅读带（滑动终点 top=265），之后才切到全宽吸顶布局（`.catalog .project-row.has-project-preview…` 把 padding 归零、`grid-template-columns` 改成单栏）。**滑动目标用的是旧布局的几何**，所以切换时补了一跳 −22px。
- 同一帧里，目录的 `data-active-filter` 变成 `project-preview`，其它卡片改用新的二值画布，从空白开始；`createProjectPreviewExpandGhost()`（`:8667`）的快照还没画出来。结果就是一个约 80ms 的空帧。

### B3、B4、B5 文字和提示没有编排

预览的文字和上下规则线没有自己的进场时序（完成后才出现）；Esc 收回时文字没有在第一帧就隐藏；光标提示的状态没有跟着第二次点击更新。

### C1 抽屉打开分成两段

- `animateProjectDetailDrawer()` 用 640ms 把高度从 0 拉到 `scrollHeight`；`openProjectDetailDrawer()` 同时调用 `startProjectPreviewAnchor()`（`:9691`），720ms、`smoothstep`。
- 锚定每一帧的目标是 `projectDetailHeaderStartY(card)` → `syncProjectDetailHeaderAnchor()`（`:10040`）。抽屉没有 `settled` 之前走的是 `drawer.offsetParent` 分支（`:10053`），算出来的目标约等于当前位置，所以前 650ms 标题不动。`settled` 之后目标突然变对，可 smoothstep 的进度已经到了约 0.97，剩下的 185px 只能在几帧里补完，形成速度尖峰。
- 雪上加霜的是 `html { scroll-behavior: smooth }`（`styles.css:292`）：JS 每一帧调用的 `scrollTo({ behavior: "auto" })`（`:9709`）都会被浏览器再平滑一次。JS 补间在 732ms 结束后，页面还在继续滑到 922ms，相当于双重缓动，而且滞后。**所有 JS 驱动的滚动补间都受这条影响**，包括目录滑动和关闭时回到卡片。

### C2 吸顶标题"渐隐穿透"（你截图里的问题）

实测数据（1280×800，sticky top 是 78px，紧凑标题高 92px，底边在 y=170）：

| 下一行顶边 y | `--project-detail-header-exit` | 标题 opacity | 标题 top | 行 z-index |
|---:|---:|---:|---:|---:|
| 228 | 0 | 1 | 78 | 18 |
| 183 | 0.21 | 0.79 | 76 | 18 |
| 138 | 0.55 | 0.45 | 73 | 18 |
| 93 | 0.88 | 0.12 | 69 | 18 |
| 48 | 1 | 0 | 68 | auto |

- **CSS**：`.catalog .project-card.is-project-preview[data-project-detail-open="true"]` 的 `opacity: calc(1 - var(--project-detail-header-exit, 0))` 加上 `translate3d(0, exit × -10px, 0)`（`styles.css:4950–4957`）。整张卡，**包括它不透明的背景**，一起变透明。
- **JS**：`requestProjectDetailHeaderUpdate()`（`main.js:5069`）中，`exitTravel = max(96, 紧凑高度 × 1.45) = 133px`（常量在 `main.js:286–287`），`exitFadeStart = 顶栏高度 + exitTravel = 211px`。下一行顶边到达 211px 时才开始淡出，而这时它已经钻进标题底边（170）下面 41px 了。
- 淡出期间行的 `z-index` 保持 18（`styles.css:2110–2127`、`:5022`），所以下一行确实在标题**下面**。但标题本身半透明，下一行的 1px 规则线和点阵就透了出来，横线正好穿过衬线标题和等宽副标题。
- 标题只向上偏移 10px，**并没有被推走**。代码注释写的是"keep sticky geometry and ease only paint"，也就是刻意用"淡"代替"推"。

### C3 边界场

抽屉打开时，整个目录处于 `project-preview` 静音态，顶栏下方的卡片由边界呼吸场渲染。滚动停下后，场也不会静止。标题淡出那一帧，下面的卡片从空白直接跳到满密度。

### D1 顶栏驱动整个网格重排

`animateHeader()`（`main.js:7866`）用指数跟随把顶栏进度写成 `--header-height` 和 `--logo-size`；`--content-edge-pad` 由 logo 宽度推出（`:root`），于是整个目录宽度跟着滚动连续变化。这是 §6 的明文规定（"The header is allowed to drive content bounding continuously"），所以它不是 bug，**而是一个需要重新决定的设计选择**。

### D2 规则线

`.project-row::after` 的 `transform: scaleX(var(--project-rule-weight))`，权重由 `ruleRevealFromY()` 按离视口边界的距离计算。**更正：** 规则线虽然带 `transition: transform 190ms`（`styles.css:991`、`:4008`、`:4079`），但滚动期间 `markCatalogRuleScrollActivity()` 会给 `.catalog` 加上 `data-rule-scroll`，把过渡改成 0ms，所以规则线本身不滞后。它们之前确实慢两帧，原因是第 11 节说的额外 rAF，现在已修复。剩下的问题只是设计层面的：结构线在滚动中缩放。

---

## 4. 对照 ECAL：他们的规则线、吸顶和字体规范

以下是 2026-10-21 在 1280×800 下实测（读取计算样式、可读的 CSS 规则和逐步滚动的几何）的结果，不是凭印象描述。

| 项 | ECAL 的做法 | 对动效的影响 |
|---|---|---|
| 吸顶导航 | `.site-nav { position: sticky; top: -1px; z-index: 3; background: #fff; transition: none }`，高度恒定 50px | 不透明的实体：内容滚到它下面就被干净地切掉，绝不会透出来。`top: -1px` 让吸住时自己的顶边线藏起来，接缝处只有一条线 |
| Logo | 大字标随页面 1:1 滚走（y=80 时 top 17 → −63），吸顶导航左侧换上一个小 "é"，导航项右移让位 | 状态切换是**替换**，不是缩放变形；滚动时网格从不重排 |
| 吸顶图片栏 | `.panel-block > .block { position: sticky; top: calc(var(--nav-height) + .5rem); bottom: 0 }` | 用原生 sticky，由自己的容器**推出**；两栏之间一条 1px 竖线，图文互不重叠 |
| 规则线 | 1px 黑线，都是块的 `border-top`（标题行 `h3.border-top`、`dl.lined-list` / `dt`、页脚各 section） | 线属于它下面的内容块，随内容 1:1 移动；**从不做动画**，滚到导航下就被遮住 |
| 字体 | 单一无衬线；字号 11/14/18/24/32/64/120；行距约为字号的 0.95（64/60.8）、1.0（24/24）、1.15（18/20.7）、1.2（14/16.8）；字距随字号收紧（64px 约 −0.03em，导航 −0.02em，正文 −0.01em）；标题和导航全大写；11px 元信息放在标题上方 | 字号阶梯少，每一级都有固定行距和字距，所以任何时刻的版面都"对得上" |
| 网格 | 左右 16px 边距，2 × 616px 两栏，16px 栏距 | 网格固定 |
| 动效（全部可读规则） | 按钮 hover 80ms linear 反色；手风琴 0.4s，展开和收起各用一条曲线；筛选面板滑入 0.24s；大号椭圆字 hover 旋转 0.5s；加载转圈 | 没有任何跟滚动挂钩的透明度，也没有滚动中的布局变化。动效短、功能化，只出现在"状态真的改变"的地方 |

**可以从 ECAL 借过来的是纪律，不是外观**（不用改成无衬线大写）：

1. **结构静止，内容运动。** 网格、栏宽、规则线是参照系，滚动时不变；只有内容以 1:1 的速度经过它们。你的网站现在顶栏、栏宽、规则线、图像四样东西同时在动，每样一个时钟，眼睛找不到参照物，这就是"不专业"的感觉。
2. **图层不透明。** 吸顶的东西是有体积的实体，用遮挡代替透明。
3. **推而不淡。** 吸顶块离场，是被下一块的边缘推走，接缝处只有一条线。
4. **线属于块。** 规则线是块的边（`border-top`），不是独立的装饰物，所以永远不会"飘"到文字上。
5. **hover 只是提示。** 80ms 反色就够了；改变文档的只有点击。
6. **状态是替换。** Logo 从大变小是换一个，而不是连续缩放、带着网格一起变。

---

## 5. 统一交互和动效规范（提案）

建议写进 `MOTION_SYSTEM_SPEC.md`，作为新的 §13。

1. **结构不动。** 规则线、栏宽、网格不随滚动渐隐、缩放或重排。跟滚动挂钩的只有位置，而且是 1:1。
2. **吸顶即实体。** 任何吸顶层（顶栏、抽屉标题）都必须有不透明背景、透明度恒为 1；离场靠位移，不靠透明度。
3. **推出规则。** 吸顶层的底边碰到下一个结构块的顶边后，两者一起移动：`推出量 = max(0, 吸顶层底边 − 下一块顶边)`，直到完全推进顶栏下面。反向滚动完全对称。
4. **一条接缝，一条线。** 两条边重合时只画一条 1px 线，由**进入的那一块**负责（对应 ECAL 的 `border-top` / `top: -1px`，也和 §9 里顶栏负责接缝的规则一致）。
5. **hover 是提示，点击才提交。** hover 只能改变被 hover 的元素本身（不超过 120ms 的颜色或反色、显示说明行），不能改变文档；筛选、展开、打开只由点击或 Enter 触发。
6. **一次交互，一个主动效。** 分类就是 Fine Signal Snow；预览就是水平擦入；抽屉就是高度展开 + 锚定。其它系统在这期间要么已经处于目标状态，要么等待。
7. **连续性。** 每个过渡都从上一状态最后画出的那一帧开始；不允许空白帧、placeholder 帧或中间态（例如两个筛选态之间闪回全彩）。
8. **一个手势，一个时钟。** 属于同一个手势的空间运动（抽屉展开和标题锚定）用同一个起点、同一时长、同一曲线。
9. **跟滚动挂钩的值即时生效。** 不叠 CSS transition；JS 驱动的滚动补间一律用 `behavior: "instant"`；CSS `scroll-behavior: smooth` 只留给页内锚点链接。
10. **文字不穿过文字。** 文字在容器稳定后入场；退场第一帧就隐藏；紧凑标题与完整标题之间是两种状态的**替换**（像 ECAL 的 logo），不是跨帧重排。
11. **时长与曲线表（只用这些）：**

    | Token | 时长 | 用途 |
    |---|---:|---|
    | `--motion-instant` | 0 | 跟滚动挂钩的值、状态替换 |
    | `--motion-micro` | 100ms | hover、按下、反色 |
    | `--motion-short` | 200ms | 文字、标签、规则线的出现或隐藏 |
    | `--motion-medium` | 420ms | 表面退场、Snow 出场 |
    | `--motion-long` | 640ms | 抽屉、擦入、Snow 进场 |

    | 曲线 | 值 | 用途 |
    |---|---|---|
    | `--ease-enter` | `cubic-bezier(0.22, 1, 0.36, 1)` | 进入、展开 |
    | `--ease-travel` | `cubic-bezier(0.42, 0, 0.58, 1)` | 空间位移（滚动锚定、擦入） |
    | `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | 退出、收回 |

12. **减少动效（reduced motion）。** 所有过渡退化为状态替换，结构规则不变（这一点 §10 已经要求）。

---

## 6. 修复方案（按优先级）

每一项都写了改哪里、怎么验证。全部改完后要在本地预览复测，并重新 build `docs/`。

### P0：你点名的问题，以及最显眼的问题

**P0-1 吸顶标题改成物理推出（C2）**

- JS（`requestProjectDetailHeaderUpdate`）：把 `exitProgress` 换成 `push = clamp(标题底边 − 下一块顶边, 0, 标题高度)`，写到 `--project-detail-header-push`；`push ≥ 标题高度` 时才设置 `data-project-detail-header-exited`。
- CSS（`styles.css:4950–4957`）：去掉 `opacity: calc(1 − exit)`，改为 `transform: translate3d(0, calc(-1 * var(--project-detail-header-push, 0px)), 0)`，透明度恒为 1。行 `z-index: 18` 保持到 exited。
- 接缝：`push > 0` 时，标题底部的 `--preview-rule` 隐藏，由下一行的顶线负责（第 5 节规则 4）。
- 验证：逐帧采样，推出期间 `|标题底边 − 下一行顶边| ≤ 0.5px`；标题中心点的 `elementFromPoint` 始终命中标题；截图里横线不再穿过文字；反向滚动对称。
- 同时更新 §9 里 "fade the lead" 的那条描述。

**P0-2 分类菜单：hover 只做提示，点击才筛选（A1）**

- 在 `setupNavHoverInteraction()` 里，`pointerenter` 和 `focusin` 只调用 `setVisualActive(item)`（高亮 + 说明行），不再调用 `setCatalogFilter`；`click` 和 Enter 负责提交；`clearActive` 不再清除筛选。
- 如果你想保留"hover 预览"（见第 8 节问题 1），备选方案是：停留 ≥ 280ms 才开始；进场中途换目标时，从当前帧原地转向新目标，不再先出场再进场；离开菜单 600ms 内不清除筛选。
- 验证：复跑 B1/B2 两种路径，`data-filter-phase` 的 `exiting` 每次点击只出现一次。

**P0-3 分类交接连续（A2）**

- 在出场开始时，对**目标分类**的卡片调用 `schedulePrewarm`，给 palette 预热（出场有 430–900ms，足够了）。
- category-enter 的 placeholder 起始密度改成出场终点的密度（约等于纸），再升到进场的起始值；或者在 palette 已经缓存时跳过 placeholder。另一种做法是让出场画布保留最后一帧，等进场第一帧画好再移除（和 hover-return 的 ownership guard 是同一个模式）。
- 验证：逐帧计算交接前后卡片区域的平均墨点密度，相邻帧之差小于 0.08。

### P1

- **P1-1 抽屉打开用一个时钟（C1）。** 插入抽屉后，按最终布局算出锚定目标（标题的文档 top − sticky top），锚定和高度动画同时开始，640ms、`--ease-travel`。JS 滚动补间全部改成 `behavior: "instant"`；`html { scroll-behavior: smooth }` 收窄到只作用于锚点链接，或者直接删掉。验证：标题 top 随时间单调变化，不出现超过 2 倍平均速度的帧。
- **P1-2 预览展开无跳、无空帧（B1、B2、B3）。** 滑动目标用切换后的最终几何（先离屏量一次，或用 FLIP 反推）；快照和换 class 在同一帧挂上；其余卡片的二值表面直接取缓存，同步画出。文字和规则线在表面擦过约 60% 后，用 `--motion-short` 入场。
- **P1-3 收回不闪字、提示及时更新（B4、B5）。** 收回第一帧就隐藏 `.project-preview-copy`；第二次点击后，光标提示切换成"关闭"状态，或者直接隐藏。
- **P1-4 从预览切分类不闪全彩（A4）。** 静音状态从 `project-preview` 直接过渡到新分类，只有被展开的那张卡溶解。
- **P1-5 进场只有一个主动效（A3）。** 被静音的卡片在进场开始时直接处于最终的二值状态，或者和 snow 共用同一个时钟，不再单独跑 reveal。

### P2

- **P2-1 规则线静止（D2）。** 去掉跟滚动挂钩的 `scaleX`，至少先去掉那 190ms 的 transition。
- **P2-2 抽屉语境下的边界场（C3）。** 滚动停止时把场冻结；不允许从空白直接跳到满密度。
- **P2-3 动效 token（D3）。** 按第 5 节的表把时长和曲线收敛到 token；`main.js` 的 `*_MS` 常量改为从 CSS 读取。
- **P2-4 顶栏与内容宽度（D1）。** 需要你决定，见第 8 节问题 2。
- **P2-5 游戏 iframe 的滚动陷阱（C4）。** 点击才激活：激活前用一层覆盖把滚轮还给页面。

---

## 7. 全站各部分的优化方向（按同一套规范）

| 部分 | 建议 |
|---|---|
| 顶栏 / 导航 | 不透明实体，`top` 接缝只有一条线；hover = 反色或显示说明行（100ms）；点击才筛选；logo 大小两态替换（如果 P2-4 采用 ECAL 方式） |
| 目录卡片 | 网格和规则线静止；分类只有 Snow 一个动效，从上一帧连续过渡；静音卡片不单独跑 reveal |
| 预览（第一次点击） | 水平擦入是唯一主动效；规则线和文字跟着表面入场；没有空帧、没有补跳 |
| 抽屉标题（吸顶） | 不透明、推出、接缝只有一条线；紧凑态和完整态之间是替换，不是重排 |
| 抽屉正文 | 打字机效果只用在一处（建议只用于第一段，或者不用）；12 栏图版规则不变；内嵌游戏点击后才接管滚动 |
| About / Resume | 这次**没有录制验证**。按 §9 的描述它们是跟滚动挂钩的显现，应该同样遵守"值即时生效、不叠 transition" |
| 移动端 / 平板 | 这次只测了 1280×800。修复后需要按 `npm run audit:responsive` 的断点各复测一遍 |

---

## 8. 需要你决定

1. **分类菜单的 hover 筛选是删掉（推荐，P0-2），还是保留并加 280ms 停留阈值？** 删掉就是 ECAL 的做法：hover 只是提示。
2. **顶栏收缩时内容宽度要不要继续跟着变？** 现在是 §6 的明文规定。改成固定宽度（logo 两态替换），滚动时的不稳定感会明显减轻，但这会改动 §6 和二值网格的相关假设，工作量最大。
3. **吸顶标题被推出时，接缝那条线归谁？** 推荐归进入的那一行（下一行的顶线），和顶栏的接缝规则一致。
4. **抽屉打开时，目录的边界呼吸场和正文打字机是保留、减弱，还是去掉？**

---

## 9. 证据图

全部来自本地复现录像（1280×800），裁切后保存在 `motion-transition-audit-2026-10/`：

- `01-category-handoff-placeholder.jpg`：A2，出场末帧 → 灰噪点 placeholder → 稀疏进场
- `02-sticky-lead-fade-through.jpg`：C2，四帧连续，规则线穿过半透明的标题
- `03-drawer-open-late-anchor.jpg`：C1，抽屉已经展开完，标题才一跳到顶，接缝处短暂出现两条线
- `04-preview-expand-blank-frame.jpg`：B2，空白帧 → 擦入 → 文字最后硬切出现
- `05-category-from-preview-colour-flash.jpg`：A4，预览 → 全彩中间态 → 溶解 → 静音

复现用的 Playwright 脚本是临时文件，没有放进仓库。思路是：`recordVideo` 录 25fps 视频；`addInitScript` 注入探针，监听 `.catalog` 的 `data-filter-phase` 和画布的增删，用 rAF 逐帧记录 `getBoundingClientRect`、`opacity`、`z-index`；`/usr/local/bin/ffmpeg` 抽帧拼图。

---

## 10. P0 修复记录（2026-10-21）

| 修复 | 改了什么 | 位置 |
|---|---|---|
| **P0-1 吸顶标题：推出，不淡出**（C2） | 标题透明度恒为 1。新函数 `syncProjectDetailHeaderPush()` 计算"抽屉收尾规则线顶边"与"标题布局底边"的重叠量，写入 `--project-detail-header-push`，CSS 用 `translate3d(0, -push, 0)` 把标题 1:1 推上去。接触的那一帧，阅读期间画标题底线的 `.project-detail-invert-rule` 和卡片自己的 `::after` 同时让位，由进入那一行的规则线（`.project-detail-drawer::after`）负责接缝，且落在同一像素行上，所以没有双线、也没有跳动。规则线到达顶栏接缝时视为 exited，行的 `z-index` 从 18 回到 auto。删除了 `PROJECT_DETAIL_HEADER_EXIT_*` 常量和 `--project-detail-header-exit` | `src/main.js` `syncProjectDetailHeaderPush` / `syncProjectDetailRule` / `closeProjectDetailDrawer`；`src/styles.css` 中 drawer-open lead 的规则，以及新增的 `[data-project-detail-header-pushed]::after` |
| **P0-2 菜单：hover 只做提示，点击才筛选**（A1） | `setActive()` 只有在 `{ commit: true }`（点击、Enter）时才调用 `setCatalogFilter`；hover 和 focus 只调用 `setVisualActive`；`clearActive()` 不再清除筛选 | `src/main.js` `setupNavHoverInteraction` |
| **P0-3 分类交接连续**（A2） | `category-enter` 的 placeholder 先保持纸色 360ms（覆盖 ready 等待的最长时间），之后如果图片仍在加载，再用 280ms 把加载噪点渐入；不再一上来就铺满约 40% 的墨点 | `src/active-color-snow.js` `drawPlaceholderState`，常量 `CATEGORY_ENTER_PAPER_HOLD_MS` / `CATEGORY_ENTER_NOISE_RAMP_MS` |

规范同步更新：`MOTION_SYSTEM_SPEC.md` §5（只有提交才触发分类过渡；进场从出场的最后一帧继续）和 §9（吸顶标题是不透明实体，推出而不是淡出；接缝归进入的那条线）。

标题被推进顶栏区域以后，会像其它内容一样从磨砂玻璃顶栏下方经过。如果你希望它在接缝处被硬切掉（像 ECAL 那样的不透明导航），可以再加一条按接缝裁切的规则。

---

## 11. 上下滚动的交互问题（2026-10-21 晚，第二轮）

你发来的两段录屏（10:04、10:06）同样被 macOS 隐私保护拦住，没能读到。下面的根因来自现场复现和逐帧测量；把录屏存到桌面后，我会逐帧核对一遍。

### 11.1 现象与根因

| # | 现象（实测） | 根因 |
|---|---|---|
| S1 | 在页面中段往上滚 300px：顶栏从 78px 变回 200px（大 logo 回来了），所有卡片从 537px 变窄到 458px，正在看的卡片在文档里反向漂移 **−178px**；松手后还继续动约 600ms。往下滚 300px 又全部反过来（+178px）。哪怕往上轻轻抖 32px，顶栏也会长 19px、内容漂移 28px | 顶栏进度是**累加滚动方向**算出来的：`updateHeaderFromScroll()` 做 `targetProgress + delta / distance`，再经过指数跟随 `animateHeader()`（followSpeed 9）。wheel 监听器还用 `deltaY`（滚动意图）直接驱动顶栏，页面滚不动时（页面末尾、游戏 iframe 上）也会触发。内容宽度又由 logo 宽度推出（§6），于是"往上滚"＝"整个网格重排" |
| S2 | 滚动时，吸顶标题的推出、顶栏收缩都比内容**晚一帧**，规则线和 footer 晚两帧。往下滚时文章收尾的规则线会切进标题，切进去的深度等于一帧的滚动距离（实测 13–23px）；往上滚时则拉开同样宽的缝 | 帧延迟链：scroll 事件 → `__RED_SCROLL_FRAME__` 在 rAF 里 flush → `requestScrollEffectsUpdate()` **再**排一个 rAF → `requestLayoutEffectsUpdate()` 又排一个 rAF |
| S3 | About / Resume 的信息展开会在滚动方向反转时翻转裁切边缘，18px 的位移也随之变号（最多跳 36px） | `applyFooterComposition()` 根据 `scrollDirection` 设置 `data-drawer-direction`，CSS 的 `.about-section[data-drawer-direction="up"]` 再换一种裁切方式。（当前首页没有启用 footer gallery，所以这条暂时看不到，但代码路径确实存在） |
| S4 | footer 构图（About 上拉、卡片偏移、信息展开）的目标值来自滚动位置，但实际应用时要追一个指数跟随（7.5，时间常数约 133ms） | `animateFooterGallery()` 的 follow |

### 11.2 ECAL events 页的做法（2026-10-21 实测）

- 原生文档滚动，没有平滑滚动库（没有 Lenis、GSAP、ScrollTrigger），没有 scroll-snap；JS 只挂了一个 passive 的 scroll 监听器，用来给导航加 `stuck` class。
- 导航条全部是 CSS sticky、不透明白底：`site-nav` 的 `top: -1px`，`filter-nav` 的 `top: 48px`（和上一条导航共用 1px 线），`page-nav` 的 `top: -1px`，层级 z 2–5。
- 往下滚与往上滚完全对称：大 logo 1:1 滚走，回到页面顶部才回来；导航在两个方向都一直吸在顶部，不会因为往上滚而重新出现、展开或变大；网格不重排；没有任何东西在松手后继续动。

**结论：状态只是滚动位置的函数，和方向、速度、时间都无关。**

### 11.3 修订（已实现）

| 改动 | 位置 |
|---|---|
| 顶栏进度 = `clamp(scrollY / distance, 0, 1)`，在滚动当帧立即生效（`trackHeaderProgress()`）；往上滚只有回到顶部附近的 `distance`（205px）以内才会展开；wheel 意图不再驱动顶栏。删除了 `shouldSuppressHeaderScrollDelta`、`markHeaderDirectScrollInput`、未被使用的 `isScrollMagnetMotionActive` 和相关常量 | `src/main.js` `updateHeaderFromScroll` / `trackHeaderProgress` / wheel 监听器 |
| 滚动效果在 scroll-frame 的同一帧执行（`requestScrollEffectsUpdate(delta, { inFrame })` → `flushScrollEffects()`；`requestLayoutEffectsUpdate({ inFrame })` → `flushLayoutEffects()`） | `src/main.js` |
| footer 构图在滚动时立即应用（`footerImmediate`）；其它触发（筛选、resize）仍保留缓动 | `src/main.js` `nudgeFooterGallery` / `flushLayoutEffects` |
| About / Resume 的展开只从上边缘开始，位移恒为正，不再随方向翻转 | `src/main.js` `applyFooterComposition`；`src/styles.css` `.about-section` |
| "moving / settled" 状态用一个可延长截止时间的计时器（遵守 §11） | `src/main.js` `scheduleHeaderTrackSettle` |

### 11.4 修订后实测

- 页面中段往上 300、往下 300、轻抖 32px：顶栏始终是 78px，卡片宽度始终 537.4px，阅读中的卡片在文档里的漂移为 **0**，移动量与滚动 1:1；松手后没有任何残余运动。
- 抽屉末尾，逐帧测量（443 帧）：标题底边与文章收尾规则线错位 0 帧，规则线切进标题 0 帧，双线 0 帧，标题透明度始终为 1。
- 顶部 205px 内：同一个 scrollY 对应同一个顶栏高度，往下和往上的数值对称（例如 y=170 → 99px）；仅在 wheel 手势的第一帧，有 6/191 个采样点出现 ≤11px 的差，那是合成器线程滚动领先于主线程读数，不是我们的帧延迟。
- 仍保留的设计行为：顶部 205px 内，内容宽度仍会跟着 logo 变化（§6、第 8 节问题 2），但现在是确定的、可逆的，只发生在页面顶部。

---

## 12. 第三轮：光标反色与"展开卡片 + 切换分类"（2026-10-22）

7:08 的录屏同样被 macOS 隐私保护拦住了；以下根因来自你的截图和本地复现（1280×800，先展开 Mystery of Instrument，再点 Interaction）。

### 12.1 光标标签与正文打架

- **现象：** "Click again to view" 标签压在预览正文上，正文的字形和标签的字一起出现在同一块白色标签里。
- **根因：** `src/invert-cursor.js` 整个光标宿主用 `mix-blend-mode: difference`，白底、黑字。白底会把下方的**一切**反色，正文也不例外，于是正文变成深色字形；标签的黑字在 `difference` 下等于"不改变"，透出的是下方原样。结果两套字落在同一个平面上。
- **方案（原型已验证）：** 标签展开期间，找出 chip 下方的文字块（`p`、`h1–h6`、`figcaption`、`li`、`.project-preview-meta` 等），在每个文字块上开一个与 chip 实时尺寸一致的遮罩洞（CSS `mask` + `mask-composite: exclude` / `-webkit-mask-composite: xor`）。
  - 洞里的正文被遮住，chip 只反色下方的色块和图片，标签文字落在干净的反色面上。
  - 正文在标签边缘被干净切断，就像被一块不透明的板挡住，这与吸顶标题"实体遮挡"的原则一致。
  - chip 展开的 420ms 内，洞用 rAF 跟着 chip 的实时 rect；标签收起或指针离开时，立即移除遮罩。
  - 只在标签（有字）状态下生效。14px 的方块光标和段落中的竖线光标保持不变。

### 12.2 展开卡片时点分类：卡片"直接消失"、雪花也没了

实测时间线（点击 = 0）：

| 时间 | 发生了什么 |
|---|---|
| 0–200ms | 展开的卡片**淡出**，没有收回；同时其它所有静音卡片一起跳回全彩，没有任何雪花 |
| 0–900ms | 只有刚收起的那张卡片在做出场雪花；其它卡片被 binary handoff 的 'out' 覆盖层盖住，出场雪花不可见 |
| ≈1.0s | 整个目录空白一帧，然后新的一列直接出现 |

根因：

1. **淡出而不是收回。** `startCatalogFilterTransition()` 调用 `runProjectPreviewExitGhost(..., { fade: true })`，这是 `MOTION_SYSTEM_SPEC.md` §9 写明的设计："分类筛选时，展开卡片交给淡出的快照"。水平收回到卡片边缘（展开的反向）只用于"预览切换到另一张预览"。同一时刻还立即启动了目录的出场，两段动效之间没有先后。
2. **其它卡片全部跳回彩色。** 同一次调用里，`commitProjectPreviewState(preview, false)` → `clearProjectPreviewFilterState()` → `restoreCardBaseMutedState()` 一次性解除所有卡片的静音。这在每张卡上触发 `binary-pixel-handoff.js` 的"黑白板 → 彩色"交接（它会隐藏出场雪花画布），所以看起来"雪花全没了"。

方案（与视觉语言一致：实体先收回，信号再重排）：

| 阶段 | 时长 | 内容 |
|---|---|---|
| ① 收回 | 约 280ms（`--project-preview-surface-retract-duration`，收回曲线） | 点击后导航立即高亮、URL 立即更新；预览文字第一帧隐藏；整块展开面沿**展开时的同一条水平边缘轨道反向**收回到原卡片位置，规则线随表面边缘走。期间目录**保持原样**：其它卡片仍是黑白静音面，不解除静音、不闪彩色 |
| ② 重排 | 出场 + 进场 | 收回落定的那一帧（`onCleaned`）才开始分类过渡：Fine Signal 出场从各卡片**当前的表面**溶解（静音卡从黑白面溶解，刚收回的卡从彩色溶解）→ 提交重排 → 进场雪花 |

实现要点：

- 分类过渡调用 `runProjectPreviewExitGhost(..., { fade: false, onCleaned })`；`commitProjectPreviewState` 增加一个保留静音的选项，`project-preview` 的静音一直保持到出场开始，并在 `commitCatalogFilterTransition` 里统一清除（现有逻辑已经会清）。
- 收回期间增加一个 `retracting` 阶段：连续点分类只更新目标（不再重跑）；收回中点卡片走现有的 intent 队列。
- 减少动效：收回瞬间完成，然后直接切换分类。
- 进场前那一帧整片空白，是新进入视口的静音卡在 dither 尚未就绪时显示的纸色。附带方案：提交时同步渲染视口内静音卡的 dither，让进场从第一帧就有画面。
- 规范同步：把 §9 的"分类筛选时淡出快照"改成"先沿原边缘收回，再开始分类雪花"。

### 12.3 实现与验证（2026-10-22）

**光标遮罩**（`src/invert-cursor.js`）：标签展开时，对 chip 下方的文字块（`p`、`h1–h6`、`figcaption`、`li`、`dt`、`dd`、`blockquote`、`label`）施加 `red-cursor-type-masked`，在 chip 的实时矩形处开洞。chip 展开期间用 rAF 跟随，滚动时重新同步，标签收起时立即清除。实测：在预览的 meta 和正文上，洞与 chip 一致（157→175px 随展开增长），离开后遮罩数为 0。

**先收回、再重排**（`src/main.js` `retractProjectPreviewBeforeFilter`）：时间线如下。

| 时间 | 发生了什么 |
|---|---|
| 0ms | 点击分类 |
| 10–300ms | 预览沿原边缘收回；其它卡片保持黑白，没有彩色闪现 |
| 300ms | 收回落定的那一帧开始分类出场 |
| 约 1.3s | 重排（提交） |
| 约 2.8s | 结束 |

**收回残影**的根因与修复：

| 根因 | 修复 |
|---|---|
| 收回关键帧先收远端边、最后才收近端边距，近端留下一条 full-bleed 面板慢慢爬回 | 按"展开倒放"的顺序：近端边距和垂直方向先收（0–44%），远端边最后扫回 |
| 整个源行在收回期间被隐藏，邻卡最后才弹出 | 邻卡保持可见，由后退的边缘原地显露 |
| 快照落定后还多挂约 110ms（`+80ms` 的 settle buffer） | 落定当帧就交还给真实卡片 |

**静音卡片的出场与进场**（`src/active-color-snow.js`、`src/dither-resize-snow.js`）：

- 出场画布改为不透明纸底，溶解真正可见，最后停在自身墨点约 3–4% 的残留上，与彩色卡片出场的静止雪花一致。
- 提交时，仍然静音的卡片保留残留，直到它的分类进场 reveal 开始；reveal 也从同样密度的残留起步，而不是从空白纸开始。
- 提交时把仍在视口内、仍静音的卡片的 dither 画布设为非激活，让它们走与"新被静音的卡片"相同的进场。

**交接帧的长任务**：151ms 降到约 55ms。

- 纸底填充改为一次 32 位 `fill`。
- 收回期间，在空闲时段逐张预热回来的卡片和视口内卡片的 palette。
- 剩余部分是分类出场本身的首帧开销（采样各卡的二值表面）。它落在卡片已经停稳的那一刻，读起来是收回与重排之间的一个短拍，而不是运动中的卡顿。

---

## 13. 第二轮验证结论与修复（2026-10-22）

验证分五个方向（吸顶标题、滚动、导航与分类交接、仓库审计、代码对抗审查），每个问题都由独立代理复现确认。

**已确认通过：**

- 吸顶标题：透明度恒为 1；主线程上 2806 个推出帧中错位 0 帧。
- 菜单：hover 0 次触发筛选；每次点击正好一次出场 + 一次进场。
- 分类交接：13 次切换中暗色闪帧为 0（HEAD 每次 3–23 帧）。
- 页面中段上下滚动：文档漂移为 0。

**新发现并已修复：**

| 问题 | 修复 |
|---|---|
| **高：滚动锚定吃掉顶栏变化。** `trackHeaderProgress` 先写顶栏、后发布 `moving`，中间被强制排版，锚定把 scrollY 拉回：Home 停在 44，`scrollTo(1500)` 落到 1378 | 先发布、后写入；`syncScrollDrivenVisuals` 和 `setHeaderTarget(…, true)` 同样处理。复测：三次 100px 滚轮正好到 300，跳转精确，Home 回到 0 且顶栏为 200px |
| **高：合成器帧里吸顶标题落后一个滚轮步长**（JS transform 追不上线程化滚动） | 改为**原生 sticky 推出**：tail 设为 `give-back − 1px`，浏览器在规则线到达时释放标题，在合成器上 1:1 推出。复测：1280（frontrooms、curtain）、900 curtain、390（两者）的 JS push 恒为 0 且位置精确；900 frontrooms 因为尾部后面跟着更高的邻卡，仍由 JS 补足 |
| **中：在顶部用分类关闭抽屉后，顶栏锁在紧凑态** | `unlockProjectDetailStickyHeader` 解锁时按位置重新同步 |
| **中（原有，但在新模型下无法自愈）：抽屉打开时点 Resume，顶栏锁和孤立的规则线泄漏** | `replaceCatalogFilterImmediately` 先关闭抽屉 |
| **中：抽屉推出状态下按 Esc，关闭期间标题悬停在上方约 520ms 后跳回** | 关闭开始时清掉 JS push |

**已知、未改：**

- 交接区 1.5px 内有 1px 抽屉底色（只占一个滚动像素）。
- 规则线经过顶栏线时有一个位置是 2px（原有问题）。
- `hoverClick` 和 "dark preview keeps white rule" 两项审计断言在 HEAD 上同样失败。
- 1280 宽下审计用的 `placePreviewTop` 从顶部跳转时，内容宽度跟着 logo 变化导致落点偏移（第 8 节问题 2：是否冻结内容宽度，仍待决定）。

---

## 14. 第四轮：卡片预览的交接帧与 rich black（2026-12-12，Claude）

起因：录屏里预览展开到最后一帧时，图片"弹一下"，上下两根规则线和卡片里的文字都是一瞬间出现。这和全站"规则线从一侧延伸到满幅、正文用打字机打出"的动效语言不一致。

### 14.1 根因（逐帧探针，850×1100 与 1440×900）

| 现象 | 根因 |
|---|---|
| 最后一帧图片跳一下：宽约 33px、高约 43px、位置约 20px | 快照挂在 `<body>` 下，目录作用域的预览内边距规则不生效，所以它自己的图片盒比真卡大。动画终点用的是快照自己的盒子，最后一帧还把 transform 归零。另外 JS 时钟比 CSS 过渡晚一帧多，快照撤掉时图片还差几个像素。 |
| 上下规则线一帧出现 | 快照的伪元素规则线在 body 下解析成目录外的几何，被快照自己的裁切截掉；真卡的规则线在交接帧才出现。 |
| 标题、元信息、简介一帧出现 | 复制样式时真卡已经隐藏，快照所有后代都带内联 `visibility: hidden`，淡入的是看不见的文字。预览文案又带 `data-typewriter-skip`，从不打字。 |
| 点击帧：同一行另一张卡、日期行、行规则线直接消失（新发现） | 展开布局与快照在同一个任务里提交。快照从被点图片的盒子开始长，其余东西已经被布局拿走。 |
| 关闭第一帧：底部规则线被裁掉，紧凑规则线直接出现（新发现） | 规则线在快照底边，收回的竖向裁切第一帧就把它切掉了。 |

### 14.2 修复（`src/main.js`、`src/styles.css`、`src/typewriter.js`）

- **图片**：终点改为真卡自己的图片盒和绘制位图，每帧重读；`object-fit` 和 position 也从真卡读取。到达终点后保持不动，直到快照移除。
- **同一个时钟**：图片、规则线和裁切都读快照裁切过渡的实际进度（从 computed `clip-path` 反算），不再另起 JS 时钟。关闭时图片跟随收回动画自己的 `getComputedTiming()`，在 86% 处落位并保持。
- **规则线**：`createProjectPreviewRuleOverlay()` 在真卡规则线的位置画两条 1px 线。打开时从卡片所在一侧延伸到满幅，关闭时收回到同一侧。顶栏接管的接缝保持不画。
- **文字**：标题随表面淡入。元信息和简介在交接时由站点打字机打出（`window.__redTypewriter.retype`）；减少动效时直接完整显示。
- **点击帧**：`createProjectPreviewSourceLayer()` 在提交前复制被点的这一行，放在 z 19（顶栏和快照之下），让展开的表面去覆盖它。超出展开卡片的部分随表面进度离场：主体被移动的边缘推走，规则线收回到卡片一侧。单栏时仍显示的兄弟卡不复制，保留它自己的静音溶解。

### 14.3 验证

- **逐帧探针**（850 Pitchfork、1440 Pitchfork、1440 Serial Deminer）：快照最后一帧与真卡的图片绘制矩形、两根规则线、标题矩形完全一致。关闭时图片比快照移除早约 35ms 落位并保持。
- **逐合成帧录像**（CDP screencast；1440 顶行、1440 下面一行 MyFridge、850）：交接帧没有跳变。打开的起始帧，兄弟卡、日期行和行规则线都保持原位，被表面覆盖。
- **长任务**：打开期间 `longtask` 为 0。
- **仓库审计**：
  - `audit-preview-handoff` 的失败项与改动前相同；原先失败的两项 430 检查本次通过。
  - `audit-drawer-switch` 和 `audit-scroll-hover` 停在与改动前相同的已知断言。
  - `audit-responsive --rules-only` 停在三条过时断言上：卡片数写死为 17（现在是 19）、正文行距按 +2px 检查（现为 +3px）、430 宽 card2 的 full bleed bounds。这三条在改动前的副本上同样失败。

### 14.4 Rich black

- 新增 `--rich-black: rgb(0, 17, 34)`。它就是 Framer 原稿里、案例页一直在用的深墨色。
- 以下全部改为它：`--rule`、`--type-strong-color`、`--muted`（62%）、顶栏规则线、卡片文字、导航焦点、案例强调描边的后备色、预览的深色规则线（`previewRuleForRgb`）、原型舞台，以及印刷 mockup 的 UI 墨色。
- 不改：
  - 视频和游戏嵌入背后的纯黑底，要和媒体自身的黑色无缝衔接；
  - 光标反色标签，它是混合模式里的功能色；
  - 开发面板；
  - 各项目从图片取样的媒体底色。

### 14.5 还没做

- 1440 宽下打开或关闭时，下面几行在第一帧因为行高变化先跳 16–29px 再溶解。这是目录重排，属于抖动系统。
- `audit-responsive` 里的三条过时断言需要更新。

## 15. 卡片 → 预览：改为整行推入（2026-12-12）

### 15.1 为什么换

原来的过渡里，封面一边平移一边缩放（FLIP）。Pitchfork 这种卡片是从裁切大图变成完整小图，条在变大，图却在变小，读起来像镜头拉远。

录了六种方案并排对比：现状、边缘揭示、整行推入、视差揭示、抖动信号重印、逐行打印。视频在 `~/Downloads/preview-transition-demos/`。选定的是整行推入。

### 15.2 现在的做法

- **打开**：展开后的条是一整块板。它从被点卡片那一侧的视口边缘进来，起始是满高、零宽的一条。条的前沿把被点的这一行从另一侧推出去，两边始终贴着。
- **不缩放**：图片从第一帧起就画在真卡自己的图片几何上，只平移；它离最终位置的距离，就是前沿还要走的距离。标题同样印在条上，跟着条进来，不淡入。
- **规则线**：就是条的上下边，每帧正好跨条当前的宽度。
- **关闭**：同一个推入倒放。条退回卡片那一侧；收拢后的真实行从第一帧起就在条下面，被从另一侧拉回来。这是 `.project-row` 上的临时 transform，清理时还原。
- **同一个时钟**：每帧读条实际画出的 clip（打开读 CSS transition，关闭读 CSS animation），所有部件都跟着它。
- 删掉了 FLIP 时代的代码：起始描述、插值裁切窗、`PROJECT_PREVIEW_EXIT_IMAGE_SPAN`、关闭时的图片 FLIP，以及两段式收回 keyframes。

### 15.3 验证

- 逐合成帧录像：1440、940、390 三个宽度，各录 Pitchfork 和 Serial Deminer。
- 打开第一帧就是点击时的那一行；交接没有跳变。
- 390 宽第一次关闭的第一帧有约 170ms 的卡顿，旧 FLIP 同样有，是已有问题。
- `audit-preview-handoff`：
  - 删掉了“第一帧图片停在缩略图上”的 FLIP 检查，换成推入的不变量：起始是零宽满高的一条，行未动，图片已是最终尺寸并在一整条宽之外。
  - 新增 `checkPushContinuity`：打开和关闭的每一帧，行与图片都锁在条的前沿上，图片尺寸不变，关闭后行上不留 transform。

## 16. 预览打开时再点另一张卡：先收回，再推入（2026-12-12）

### 16.1 问题

- **旧预览没有收回动作。** `setProjectPreview` 的切换分支里一直写着 `const outgoing = null`。旧的条在一帧内消失，它那一行改由抖动重新打印，看上去像“突然变白”。
- **推出去的卡片和横线错位。** 切换时，旧预览收成卡片，上方行高随之变化。代码会滚动页面来保住新卡片的位置（实测 25px），但推出去的行快照用的是页面坐标，没有跟着补偿。结果图片顶边比条的上沿横线还高，就是录屏 00:01 那一帧。
- **点击那一帧，卡片上方的横线消失。** 这条线由上一行的 `::after` 画，打开时被隐藏，由条自己的上沿线接替。快照只复制被点这一行，没有带上它。
- **窄屏关闭时兄弟卡片被甩出去。** 关闭时拉回的是整行。单栏布局里，同一行的另一张卡片会在一帧内跳到视口外，再跟着滑回来。而打开时这张卡片根本没被推动。

### 16.2 现在的做法

- **切换先收回，再推入。** 函数是 `retractProjectPreviewBeforeSwitch`，在 `requestProjectPreviewExpansion` 入口处接管。
  - 旧预览走和关闭完全相同的反向推入：条退回它那一侧，它的行从另一侧拉回。
  - 与此同时，页面把被点的卡片滑到阅读区。
  - 两件事都结束后，被点的卡片才开始自己的推入。新卡片走的是排队意图，期间再点别的卡片，以最后一次为准。
- **切换期间目录保持静音（`keepMuted`）。** 否则所有卡片会先恢复彩色、再变回抖动，整片闪一下。
- **被点的卡片不动。** 收回时行高变化引起的位移，由 `holdProjectPreviewScreenTop` 补偿成滚动。旧条的快照在页面坐标里，同步平移同样的距离。
- **横线跟着行走。**
  - 打开：快照额外带上上一行的 `::after`，随被推出的行一起离开；提交后仍然可见的线不复制。
  - 关闭：`carryProjectPreviewRules` 把提交后才重新显示的线复制到 body 层，跟着回来的卡片一起滑入。真实的线先用 `data-project-preview-rule-carried` 藏住，落位时再交还。
  - 线的位置改由 `projectPreviewRuleLine` 解析：`top` 或 `width` 为 `auto` 时，从包含块推算。旧写法把 `auto` 当 0，会把行底线放到行顶。
- **窄屏关闭只拉回卡片本身。**
  - 收回前先判断：打开期间兄弟卡片仍然显示（单栏），就只拉回这张卡片；被条盖住而隐藏的（两栏），照旧拉回整行。
  - 只拉卡片时，暂时把行的 `contain` 降为 `layout`，否则卡片移出行框时会被裁掉。同时去掉卡片自己的 transform 过渡，否则它每一帧都落后于条的前沿。

### 16.3 验证

- **逐合成帧录像。** 窄屏 996 宽：1→2、2→3、3→2 三种切换，第 2、3 张卡的开和关。宽屏 1280 宽：4→6、7→4 两种切换，第 4 张卡的开和关。“减弱动态效果”下的三种切换。全部无报错，不留快照层。
- **改前 / 改后并排视频。** 在 `~/Downloads/preview-transition-demos/切换收回-改前改后.mp4`。
- **`audit-preview-handoff` 新增三项检查：**
  - `checkSwitchRetractsFirst`：940 宽三种，1280 宽两种。旧预览以反向推入收回；收回落地前不开始推入；被点卡片不跳；快照从卡片原位置推出。
  - `checkCloseKeepsSibling`：940 宽关闭时，兄弟卡片横向不动。
  - `checkRuleAboveTravels`：1280 宽打开时上方横线随行推出，关闭时随行拉回，落位后真实的线接管。
  - 这三项在改动前的代码上全部失败，失败原因与上面三个问题一一对应。
- **整份 `audit-preview-handoff` 逐项对比改前改后，结果相同。** 都是 6 项原有失败：
  - 三个宽度的 header seam（暗色预览的白线）；
  - category handoff；
  - 1280 宽 hover finished 超时；
  - moving header 的图片 contain。
  - 注意：这个脚本遇到第一项失败就停，header seam 又排在最前面，所以整份直接跑时，新加的检查暂时跑不到。
- **`audit-drawer-switch` 改前改后输出逐行相同。** 都停在原有的“chromium-1280-10-to-12: wheel removed reverse motion”。

### 16.4 还没解决

- **条和卡片原来占的那一段高度不一样。**
  - 单栏首卡：条的上沿比原来的行线低一个卡片间距（22.5px），推出的图片正好顶着条的上沿线。宽屏和单栏第二张卡没有这个差。
  - 所有宽度：条的下沿和原来的下边线都对不上。条下面的内容在第一帧跳 25px 左右，1920 宽约 150px。这和第 14 节记下的“下面几行先跳 16–29px”是同一件事。
  - 彻底的做法：让条正好占据它替换的那一段，上下两条线都和原来重合，下面什么都不动。代价是展开后的条高度随宽度改变，例如 996 宽从 520 变成 568，1920 宽从 432 变成 585。需要你来定。
- **切换后回来的卡片会再“白”一次。**
  - 旧卡片以彩色落位，紧接着新卡片打开，它和其他卡片一样被静音，抖动从稀疏打印到密。所以它在一帧内从彩图变成稀疏点。
  - 更好的做法是走鼠标移出时那条“彩色→抖动”的雪花退回（`restore-reverse`）。但抖动调度器会跳过处于恢复意图的卡片，回来的卡片又从没生成过抖动底图，两套系统的约定要一起改。这次试过，已撤回。
- **打开文章抽屉时的切换**仍走旧路径（立即关闭）。`audit-drawer-switch` 的原有失败也在这一段。

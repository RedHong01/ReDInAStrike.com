# 交接：项目条、迷你 header、文章抽屉、标题 logo、项目字体、滚动缩放、点阵

> 最后更新：2026-12-30（Claude）。接手的 AI：先读「当前状态」「还没做」「Red 待决定」，再动手。每做完一步更新本文件。
> 精确的本地路径（字体和 logo 源文件、测试脚本、工作流日志）不进公开仓库，写在仓库外：`~/Downloads/preview-bar-handoff/README.md`。
> 规则依据：`MOTION_SYSTEM_SPEC.md` 第 7、9 节。
>
> **12-30 起，推送到 `main` 就会自动上线**（Red：「改成每次推送都自动生成并发布；没做完的改动也会马上公开」）。GitHub 自己生成并发布，几分钟后更新（`.github/workflows/publish.yml`，说明见 `README.md` 的 GitHub Pages）。`docs/` 已经删掉（Red 同意，同一天），别再生成；下面各处写的「`docs/` 没有重做」都是那之前的事。只提交、不推送，线上不会变。提交和推送照旧等 Red 说。

## 当前状态

**12-30 夜：录屏报告里剩下的 18 条都改了**（Red：「全部开始修」）。只管触摸屏，鼠标下的样子和动作不变。规则写在规格第 3、10、15 节，检查是新的 `npm run audit:phone`（九组，`--self-test` 会故意弄坏二十多处）。

- **先查了 Red 说过什么**，有四条不能照字面改：列表变黑点是 Red 9 月 2 日要的，所以只让手指当指针；「再点一次」那行字 Red 9 月 10 日让拿掉过，所以并进介绍那句话的末尾，开过一次文章就不再出现；头部的毛玻璃是 Red 8 月 16 日要的，留着，只统一了线的墨色；说明和日期的比例来自 Red 的 Figma，电脑上不动。
- **操作和提示**：灰块没了，手指停住时字底下出一条线；菜单、册子的按钮、小字链接对手指都有 44 像素高，画面不变；打开的条说「Tap to view.」；手指停在点阵卡片上，或点了它，它恢复颜色。
- **动作**：文章末尾换项目，点的那张卡片只往上走；关上的项目直接以黑点回来；手机上每个项目都贴着小头部打开（原来停在屏幕中间，Duo 外屏上列表只剩 0 到 127 像素，现在 82 到 229；最高的两条原来还伸到屏幕外面），平板和电脑不变；手指翻册子不再冲过头又荡回来（`print-paper-model.js` 的 `stepLeaf` 多一个 `finger`）。
- **文章**：第一行字在纸快到位时就开始打；甩得快时，路过的字先写全；一次只有一个光标；图片按阅读顺序提前取，来晚了就从上往下显出来；录像封面写着「Watch 看录像」，两侧黑线切掉；小图手机上两张一排；末尾空白减半；资料不在名字中间断行。
- **排版**：列表说明放得下就一行，和日期同一条基线；小条的说明字 12 像素；头部的线和别的线一个颜色。
- **顺带**：正文字体 EB Garamond 后面也垫了「Red Arrows」，字体文件没下载下来时箭头也不会变成 emoji（`audit:inner-pages` 会挡掉字体再问一遍）。
- **一台设备上又有手指又有鼠标**（「提速」和「册子卡片翻页」读代码时发现的）：鼠标刚选过菜单、手指又碰屏幕，五个词会在一帧里跳 250 多像素，现在最多 2.6（`header-touch-fold.js` 的 `small`）；点过屏幕后留下的假鼠标，要在屏幕上和页面上都真的动过才算数（`invert-cursor.js` 的 `isLeftBehind()`）。检查在 `audit:touch` 的 mouse 一组。
- **和 Duo 的改动合在一起以后，又请三个没参与的读了一遍**，找到的都量过再改：条推进来时下面那张卡片的点会散掉一半再补回来；手指同时拉页面，条底下的线和右边的颜色会跟着跑；旧一些的 iPhone 上条底下的线有的只有一两行；展开着打开一个项目再折起来，条有 136 像素掉在屏幕外面，页首第二个项目掉 139 到 272；刚点完就展开手机，条停歪；竖着打开第一个项目再横过来，头部不收小；手指按住卡片被 Safari 拎起来又放下后，卡片自己亮、册子自己翻；连点两下图片，图飞上来又飞回去，连点两下旁边，关了图又点到底下的东西；上一张图还在回去时点下一张，底下那层纸一帧没了再淡入。
- **用鼠标时**：请人把全部改动对着线上版本逐段看过，只有点开文章里的图不一样，而且是修好了：头部和条不再在点下去那一帧消失；双击图片不再把网页锁住。
- **给写代码的人**：iPhone Duo（iOS 27.1）上点一下，不会有类型是 mouse 的 `pointermove`，但 `click` 自己的 `pointerType` 写着 `mouse`，不能拿它判断有没有鼠标。`audit:drawer-switch` 在这些改动之前就过不了（1280 宽，第 10 到第 12 个），是那条检查旧了。
- **他们还找到、没有动的老问题**（都少见）：网慢时，没有写死颜色的 12 个项目，条先开在白纸上，图片到了颜色一帧换上；文章推出来的半秒里 Safari 正好收起底栏，纸的下沿短 50 到 80 像素，落定时才补上；从别的网站按返回键回来，旧一些的 Safari 里打开着的条，线可能停在原处（没看到过，按 WebKit 的说明只有 26.4 会）。改法核对过，写在对话之间的笔记里（触摸屏-还没动的三处.md）。
- **真 Safari 才看得出的一条**：iPhone SE 模拟器（iOS 18.3）上，`text-wrap: balance` 加 `inline-block` 会把放得下的「Design, code」断成两行，还多留一行空白；测试用的浏览器里都没有。所以资料那里不用 `balance`。
- **鼠标下同样有、没有动的**：换项目时卡片上下折返、关上的项目带颜色回来、册子荡回来、文章末尾的大空白、资料的断行、图片来得晚。要改的话，多半是把「只在触摸屏」这个条件去掉。
- **顺手看到、没有动的**：点标志没有反应；放大看的图在手机上不比文章里大，也不能双指放大；三处说明对手指说「Click」；Hohhot 挂着的画面快速滑到时是空的。

**12-30 晚上：Duo 右边那条贴紧了；放大的册子和各种样机铺到屏幕最右边；展开再合上不再丢。** Red 依次提出：「在录屏中你可以bleed out的区域的rules和色块滑动的时候，没有紧密跟随内里的」；「我在放大booklet和一众mock up的时候，我也希望能够bleed out」；「目前这种bleed的效果在我展开内屏再回到外屏之后就又回退了」。规则在规格第 15 节。

- **为什么错开**：头部和项目条在页面上由 Safari 自己钉住，它们在右边的那一截却是按滚动走的动画。Safari 的地址栏一收一放，网页的长度跟着变，动画算好的位置就不对。量过 Red 18:17 的录屏（线上 16:32 那版）：能比的 732 帧里对齐的 489 帧，最多错 23 行物理像素。傍晚那版「每一帧重新交一次」是在后面追，好很多，但还是在追。
- **现在**：右边那一截也由 Safari 自己钉住，用的是和页面同一组数字（`side-strip.js` 的 `.side-strip--head > b`、`.side-strip--bar > b`）。直接钉在页面上的东西，Safari 会在页面右边缘剪掉；放进一个自己成一层的盒子（`.side-strip`，`will-change: transform`）里再钉，就不剪。`fixed` 怎样都会被剪。还由滚动时钟走的只剩条里那几道线，页面上和右边用同一条路。
- **展开再合上就丢，有两个原因。**
  - 第一个：合上以后，网页第一帧就有了外屏的宽度，`resize` 却晚 0.7 秒才来；这段时间打开的项目条和页面一样宽，正好在屏幕半腰贴着右边缘。Safari 一碰到就把整条涂成它的颜色，而且只要那个元素还在，就一直这样（`Page::updateFixedContainerEdges`）。改了两处。① 页面上一直盖着一层看不见的东西（`.side-guard`）：它自己没有钉住，里面有一个零大小的、钉住的；Safari 碰到它，就当那里什么都没有钉。只有能展开的手机才有，展开以后也留着。它正好压在头部下面、别的东西上面（`z-index: 19`，排在 `.side-strip` 之后），因为展开时 Safari 要在页面上沿正中找到头部，好给自己的工具栏配色。试过两种不行的：连头部一起盖住，工具栏会透出项目的颜色；中间留一道缝，折回以后屏幕底部会被项目的颜色占住。② 右边那条在合上后的第一帧就铺好，不等 `resize`（盯着页面宽度的 `ResizeObserver`）。
  - 第二个：两指放大过一次网页以后（捏回原样也算），Safari 每逢窗口变宽变窄，都按「看得见的部分占整页多宽」来定倍数。右边那条让网页比屏幕宽了固定的 100px，它就算错：展开后 1.14 倍，菜单右边两个词被切掉；合上后 1.04 倍，头部和条对不上。线上一直是这样。现在加宽的是页面宽度的一个固定比例（`--side-past: calc(100vw / 3.82)`，外屏上仍是 100px），倍数就一直是 1。**以后不要改回写死的像素。** 放大着去展开、合上，再捏回来，也对。
  - 顺带好了的：横着拿外屏时，左边那条和屏幕底下也不再被项目的颜色占住。
- **放大的东西铺到屏幕最右边**（`side-room.js`：`besidePage()` 说右边还能看到多远，别的屏幕上都是 0）。册子和散页：画布往右多出这一段，摆在哪里、能放多大、能拖多远都照页面算，所以没有任何东西挪了位置。OFF SCREEN 的海报：往右，也往下到地址栏背后。公交站：镜头不动，右边接着画。布幅和吊牌、页面地图里放大的一页（下一页在屏幕外面等，停下来仍在页面正中）、文章里点开的图片（底色连屏幕底部一起盖住）。首页打开时那条线也一直画到右边（右边那截垫着自己的纸色：两层半透明的线叠在一起，会比页面上的深）。
- **顺手修的三处老毛病，所有设备都有**：① 在文章里点开图片，头部和项目条在一帧里消失。原因是 `html` 和 `body` 同时设了 `overflow: hidden`，`body` 自己成了滚动容器，里面就没有东西钉得住；现在只锁 `html`（`project-lightbox.js`）。② 打开文章，条被抬向头部的 0.25 秒里没有自己的上边线（页面那时已经按终点排好了）；现在到了才收（`project-bar-ground.js` 的 `carryProjectBarGround()`）。③ 一张图片还没收完就点开另一张，网页从此滚不动，那两张图也不见了，要刷新才好；现在先收完上一张再开。
- **合进来以后请人从头读了一遍，查出五处，都改了**：抬条时条自己的上边线和底色块的上边线叠成双线（底色块现在从条的上沿开始，`trimGround()`）；开着图片折回外屏，图片错位 29px（盖在页面上的那一层现在跟着页面滚）；离底边很近的条还没钉住时，右边那一截已经钉住，差 1px（`data-loose`）；上面的 ③；首页开场把 iPad 上比屏幕窄 60 到 120px 的窗口当成了 Duo。
- **又分四个角度请人读了一遍，每个角度再配一个人专门反驳，成立的都改了**：
  - 先用手指、再用触控板或滚轮、再开文章，脚本出错，文章卡在半路关不掉（`trimGround()` 先问条还有没有底色块）。所有带触摸屏又接了触控板的设备都会碰上。
  - 文章出来的半秒里往下滑，之后滑回去，条在右边的那一截低了滑过的那么多（`--loose-by` 落定后归零）。
  - 条落定的那一帧，头部的线下面又多一条（`LANDED_MS`：落定后 120ms 内不听滚动位置的）。
  - 在点开的图片旁边连点两下，第二下落在条上，把整个项目关了（图片回去的时候，离第一下 40px 以内的点按不算数；这一句要挂在 `window` 上，`document` 上 `main.js` 先听到）。
  - 网页正忙时在图片上连点两下，网页锁住不能滑（这处是老毛病）。
  - 两指放大网页以后点开图片，右边还露着头部、条和文章的颜色（那里另铺一层纸色，`.side-strip::after`）。
  - 开着图片折回外屏，网页自己挪位置的那四分之一秒里图片晚一帧，抖 1 到 4px（`red:page-moved`：网页自己滚动时当帧就告诉它）。
  - 在模拟器上看这几处时又看到一处：两指放大网页以后，条和右边那一截之间有一条很细的浅色竖线（两截的边落在屏幕的两行像素之间）。右边那截现在往条上多盖 2px（`--side-lap`）。
  - 十八条合进来以后再录一次，看到：换到远处的项目时，旧条的下边线滑进头部，页面里在头部下面过去，右边那条里却压在头部的那一截上面，露出两三帧（条在动的时候边线画在 `.project-bar-seams`，和右边那条同级又在它后面）。头部的那一截现在单独一层，和头部同级（`.side-strip--over`），从页面右边缘开始，不能再往左：Safari 就在边缘里 4px 的地方找钉住的东西。
- **做不到的**：时钟和 Wi-Fi 背后那块发虚的玻璃、右边的按钮，是系统画的。两指把整个网页捏得比屏幕还小，松手弹回的那 0.4 秒里最多差 3 行。两指放大以后，头部下面那条线在右边高 1 行（头部是 `fixed`，右边只能用 `sticky`，Safari 取整不一样）。横着拿外屏时那一条在左边，网页画不过去，只有一种颜色。
- **量过的（iPhone Duo 模拟器，iOS 27.1）**：慢滑、甩动、半路掉头、地址栏收放、文章末尾顶走小条、条进来、文章出来，一共 1633 帧，1631 帧一行不差，另两帧差 1 行。两指放大册子、拖着走、捏回来，画面一直到屏幕最右边。展开、半开、折回、横过来，还有放大着去折，都看过：右边那条、屏幕底部、内屏顶上的工具栏都对。
- **检查**：`audit:touch` 十二组全过；`column` 一组重写（按 Safari 的办法去找那三个点，展开和折回也看，第一帧就要在），`carried` 多看条自己的上边线，只许一条；`--self-test` 多了十处。新的 `npm run audit:side-bleed`：册子、布幅和吊牌、公交站、海报、页面地图、点开的图片、首页开场的那条线，都到屏幕最右边，页面上的部分一点没动，开着图片折回去每一帧都盖住（窗口晚 0.7 秒才报，和真机一样），连点不会锁住网页也不会关掉项目，别的屏幕上什么都不多；册子拆开看两遍，「原来」和正在试的「新的」。另外跑过并通过：`rules`、`inner-pages`、`preview-handoff`、`cursor`、`scroll-fold`、`responsive`、`page-map`、`opening`（WebKit）、`print-refit`、`print-loose`、`print-mockup`、`print-hang`（390）、`print-fold`（land、near、sizes、life）。新旧两版逐像素比过手机、安卓、平板、展开的内屏和电脑：列表、条、文章、About、册子、海报、公交站，除了自己在动的（点阵、打字、晃着的布幅），都一样。
- **没有测的**：真的 iPhone Duo（要等 Red 上线后再录一段）；120 Hz（模拟器录下来是 60 帧）；内屏上两个窗口并排。
- **接手必读（Safari 在右边那条的规矩，iOS 27.1，对着 WebKit 源码核过）**：
  - 它只看页面右边缘、屏幕半腰处的一个点（离边 4 px），底部和顶部各看正中的一个点。拿最上面的那个，`pointer-events: none` 的也算；里外都没有东西钉住的层，它直接跳过。所以空的透明层挡不住，里面要有一个钉住的。
  - 给 `body` 或 `html` 之外的东西加 `position: fixed` 又贴着右边缘，就会把整条占走。新的弹层离右边留 8px，或者像点开的图片那样，铺在页面上（`position: absolute`）。
  - 模拟器里 `screen.width` 一直是外屏的 466，`outerWidth` 才跟着变；`resize` 在页面和里面的框架还在载入时不来。判断有没有这一条，用 `clientWidth` 和 `outerWidth`。

**12-30 傍晚：两位外人复查之后的修正；Duo 右边那条在地址栏收放时也不错开；箭头不再变成 emoji。** 下午那两批在 16:32 已经随「1」（`c73ea72`）上线，下面这些是之后改的。

- **箭头**（Red：「确保在任何断点下这个不应该出现这个 emoji 箭头，需要使用 typography 箭头」）。「Paper & light ↗」「New tab ↗」「Open in Figma ↗」里的 ↗，多数项目自己的字体没有，iPhone 就拿 emoji 顶上（Hohhot、Specimen、Curtain、DAD、乐器之谜、Space Bounty Hunter、Shroom Pot）。现在有一个小字体「Red Arrows」，是 Source Serif 4 自己的 ← ↑ → ↓ ↗，1 KB，直接写在 `project-type-systems.css` 里，排在每套字体的主字体后面；DAD 游戏自己的页面（`public/dad/TemplateData/style.css`）也放了一份。EB Garamond、Source Serif、SF Pro 自带箭头，照用。**不要排在最前面：Safari 拿第一个字体定行高。** 以后加新字体，没有 ↗ 的要接上它，`audit:inner-pages` 会查。要重做就跑 `scripts/cut-fonts.py`。
- **Safari 的滚动动画，滚动的每一帧都重新交一次**（`scroll-clock.js`）。给 Red 录 Duo 上的交互时逐帧核对，发现 715 帧里有 250 帧，右边那条和页面错开：多半 1 到 7 个物理像素，偶尔一帧错 30（10 点）。原因：Safari 把像素换算成「整页的百分之几」，地址栏一收一放，网页可见的高度变 18 点，算好的位置就不对了，越往下的项目偏得越多；另外它偶尔会慢一帧。拿一个小测试页比了十几种写法，只有「每一帧都重新交」是全对的：1086 帧里 0 帧错，脚本每帧卡 70 毫秒也一样；只在长度变了时交，错 27 帧；在 `resize` 里交（原来的做法），错 230 帧。改好后在第 3 和第 19 个项目上各拍一段，663 帧和 685 帧，最多差 1 个物理像素。只有 Safari 这样做，Chrome 滑动中重新交反而会闪。
- **外人查出来的，项目条**：① 一页里第一次打开文章，中文字体正好在路上，底色被拆掉重铺，留在终点，头部和条之间出现一大块条的颜色（Chrome，90 帧里 70 帧，下午那批带出来的）。现在只重新上色，不拆；半路才铺的也会跟上（`bring()`）。② 文章出来时再往下拉、又叫回来，文章的颜色盖住条的下半截（26 帧，也是下午带出来的）：条抬高多少，条里那道边就要放低多少（`raiseProjectBarGround()`）。③ 拿着折到一半的条转屏，两条线闪 5 到 6 帧：转屏时条里那道边先不显示。④ 最后一行（OFF SCREEN、Hohhot）底下是 About 的深色线，条里那道边却用了自己的白线。⑤ 最后一篇文章末尾顶走迷你条时，中间露一行浅色。⑥ 从文章末尾往回滚，迷你条有一帧没有线。⑦ 第一个项目的文章出来时，条和线之间有一行浅色。后三处是老毛病，一起修了。
- **外人查出来的，头部**：选了词 0.4 秒内再滑动，所有的词先跳回选之前的位置（最多 54 像素，下午带出来的）。现在从它们躺着的地方出发（`header-nav-fold.js` 的 `rested()`）。半路换词时，原来选中的那个词大小也不再一帧变 8%。第二次复查又查出一处：小头部里选词后马上往下滑，左边几个词会停偏 1 像素左右；「让位」的计算（`nav-spacing-guard.js`）把还在滑动的那一段也当成了位置，现在减掉。同一个文件里还有一处老毛病：让位只算一遍，和接着算的结果有时差 13 到 15 像素，往上拉到顶时词会偏着站一下再弹回去；现在算到不变为止。
- **用网址直接打开 Hohhot 或 Curtain**（条很高），地址栏一带又留着条的颜色：文章开始出来的那一帧，条先按终点被钉住，可它看上去还碰着屏幕底。现在按它「看上去在哪」来定（`keepProjectBarOffTheFoot()` 的 `from`）。
- **叫回文章的那一瞬间**，Chrome 有一帧整个画面错开 120 像素（老毛病，鼠标下也有）：转向改用 `updatePlaybackRate()`（`project-drawer-motion.js`）。Safari 照旧。
- **检查**：`audit:touch` 多了 `carried` 一组；`words` 会在选词之后马上拉页面；`pull` 也看菜单在不在；`header` 也比半路上的说明字；`foot` 多了一个高的条；`column` 看滚动时是不是每一帧都重新交。`--self-test` 现在有 23 处，说出对的毛病才算查到。机器很忙时，`pull` 偶尔会报两三帧没有线：那是 Chrome 自己慢了一帧，单独再跑一次。
- **没有动的旧毛病**：头部折到一半、屏幕又很窄时选词，说明字打到一半会整行消失，或者往下跳一下（`header-nav-fold.js`：放不放得下，是按已经打出来的字一个一个重新算的）。屏幕密度 2.625（很多安卓手机）下，很深的条和底下的线之间，静止时有一行浅色（Hohhot 最明显；Chrome 把几层各自对到像素上，差了一行）。折到一半、文章开着时合上折叠屏，头 150 毫秒条底下没有线。没有滚动时钟的浏览器往下滑时，线仍会晚一两帧。
- **还没有的**：真 iPhone、真安卓一次都没试过；横放的 iPad 没有在真 Safari 里看过。

**12-30 下午：早上那批的收尾（换了账号，由新对话接着做）。** 早上留在草稿里的修正和审查员最后查出的几处，都合进了 `src/`。规则写在规格第 15 节。

- **条和下面之间，每一帧都正好一条线。** 审查查出：安卓上往下滚、条缩短时，条底下那条线会消失（手机 87 帧里 33 帧没有，竖着的平板 87 帧里 44 帧没有）；两列布局往回滚时，线下面还多露 4 到 9 像素条的颜色。原因：条的高矮由脚本算，往下滚时它晚一两帧才变矮，这时它还盖着已经滚上来的那条线。改法：条里面多放一层「下面那张纸的上沿」（线加底色，`.project-bar-over`，写在 `main.js` 的卡片模板里），由浏览器按滚动往上走。条的长短正确时它在条外面，被条自己裁掉，看不见；条还太长时，线仍在对的位置。现在 800 多帧里没有一帧少线，机器满载、慢四倍时也是。两列和一列用同一套，原来的 `plain` / `ruled` 之分删掉了。
  - 试过不行的：把这一层单独盖在页面上，用滚动动画让它跟着条走。Chrome 忙的时候，滚动动画会比页面慢一帧，它就和条错开，露出一截条的颜色。放在条里面，最坏也只是边线晚一帧，仍是干净的一条线。
- **顺带修的两处线**：条刚好缩到最小的那一两个像素里，条自己的线和下面那条线会同时出现，成了双线；迷你条的线在有些屏幕上只画出一半粗。现在条自己的线跟着下面那条一起滑进来，贴着底边，和鼠标下一样。
- **地址栏那一带不再留着条的颜色**（只有真 iPhone 的 Safari 会这样）。钉住的东西只要碰到过屏幕底边，Safari 就拿它的颜色填满地址栏周围，直到它不再是「钉住的」为止。所以打开一个项目再往回滚，页面就一直在地址栏上方被切断。早上跟 Red 说过这一条修好了，那时只修了光标那一层，没有查到这里。现在条的下沿还在屏幕外时先不钉（`main.js` 的 `loosenProjectBar()`，卡片上的 `data-project-bar-loose`），整条进了屏幕再钉。松开以后要让页面再排一次版，Safari 才会重新看。最快的甩动里（一帧 61 点）也没有冲过头部。
- **打开文章时，Duo 右边那条跟着条走**：原来条和文章由浏览器自己滑上去，右边那条由脚本一帧一帧搬，开头两帧先闪到终点，之后一直慢一帧，最多错开 13 点。现在它们在同一只钟上（`project-drawer-motion.js` 的 `along`）。接手注意：同一个元素上既有按滚动走的动画又有按时间走的动画，Safari 会慢一帧，所以那条拆成了里外两层。
- **半路换分类，字滑过去**：头部折到一半时选另一个词，其余的词从原地滑到新位置（原来一帧跳 45 到 94 像素）。刚拉完马上再选一个，也不再跳（原来 54 像素）。接手注意：这段滑动不能写成 `translate`。小头部里的词自己用 `translate` 做过渡，脚本占着这个属性时，浏览器不会开始那段过渡。
- **页面不再变得比窗口宽**：Safari 里一下子滚回顶部后，页面从 390 变成 567 宽，能被推到一边。裁在 `.header-inner` 上；写在 `.site-header` 上的话，头部的线会高 1 点。
- **竖着拿的展开手机**：条开始收缩时图片不再跳一下；小条的标题和副标题都是一行；700.5px 宽时 About 不再差一截。
- **行高少了 17px**：07:43 起，随头部收放的量改写在 `body` 上（`performance-prelude.js`），「An unfolded phone」里只写给 `html:root` 的 `--project-slot-height` 就失效了，各行变成 262 到 278 高，本来都是 279。这一处已经上过线（14:19 的 `5fb7bb6`）。**以后给 `html` 或 `:root` 设 `--logo-width`、`--content-edge-pad`、`--content-width`、`--project-slot-*` 时，要连 `body` 一起写。**
- **Firefox**：它的滚动时钟要手动打开，而且不能指定从哪里到哪里，头部半路上的位置全错。现在当作没有时钟，由脚本画。
- **检查**：`audit:touch` 从七组变成十组（多了 `words`、`seam` 和 `foot`），补上了审查员指出的五个漏洞；`--self-test` 逐条故意弄坏网站，十三处都必须被查出来。`audit:responsive` 里 Hohhot 的标题大小跟上了 12-29 定的 48 / 72px。
- **在 iPhone Duo 模拟器（iOS 27.1）上看过**：外屏拖动 839 帧、看文章 109 帧、换别的项目 334 帧，页面上和右边那条都正好一条线；头部 48 个过渡帧全对；展开后两列、文章、往回滚也对。录展开后的内屏要用 `--display=3`。
- **还没有的**：真 iPhone、真安卓一次都没试过；横放的 iPad 没有在真 Safari 里看过。
- **没有动的旧毛病**：文章末尾把迷你条顶走时，条和文章最后那条线之间有一行物理像素的浅色，鼠标下也有，触摸改动之前就有。

**12-30 早上：手指下的头部、项目条和双指放大；iPhone Duo 的右侧条；展开后的两列。** Red 依次提出：「给触摸屏端的放大和缩小做一下单独的优化，包括通用的安卓机型等」；（圈出 Duo 外屏右边那条）「我是希望这个橘色的部分包括rules也都能铺过去」；「同时在展开的情况下，应该是显示两列的类似于iPad的断点，给他单独优化一下」。规则写在规格第 15 节。鼠标下的样子和动作都没有变。

- **为什么原来会错**：手指一动，手机自己先把页面画到新位置，脚本晚几帧才知道。头部里面原来还是「钉住的东西里再钉一层」，Safari 会把里面算错位置，标志和菜单整块消失（在 Duo 模拟器上旧版 197 帧里 97 帧不对，新版 644 帧里 0 帧）。
- **头部**：每个零件的整条路事先算好，交给浏览器按滚动位置自己走（`scroll-clock.js`、`header-touch-fold.js`）；只移动和缩放，不排版。和手指一比一，没有慢半拍。没有这种能力的浏览器（Safari 26.4 以前）由脚本整块画，会晚一点，但不会断开。
- **项目条**：条的高矮还是脚本算，所以条的位置上先铺一块条自己的颜色（`project-bar-ground.js`）。脚本晚到的时候，露出来的是条的颜色，不是白纸（旧版手机上最多露 142px，平板 190px；新版 0）。往下滚的那一半见上面「下午」那条。
- **Duo 外屏右边那条**（`side-strip.js`）：Safari 会把网页画到自己右边缘以外的东西显示在那里，条件是文档真的有那么宽，而且屏幕半腰处没有任何钉住的或盖满窗口的东西贴着右边。打开的项目、两条线、文章的底色都照这个办法铺过去；钉住的条离右边留 8px。苹果没有承诺过这个办法，哪天 Safari 改了，那条就退回一种颜色。横着拿外屏时没有铺。
- **两列**：「一列还是两列」在 20 处用同一组媒体查询问（`styles.css`、`stacked-project-bar.js`、`project-article.css` 等，`audit:touch --only=columns` 盯着）。展开的折叠屏横竖都是两列，竖着的平板还是一列。新写这类规则请照抄 `styles.css` 里「An unfolded phone」附近的那两组。
- **双指放大**（`enlarged-view.js`，要排在别的脚本前面）：iPhone 上一放大，Safari 就把「看到的那一块」当成窗口，捏一次报三四十次「窗口变窄」。网站因此重新排版，还为了守住阅读位置把页面滚回去，项目条也缩掉。现在放大时窗口大小不变，头部和条按页面本身的滚动走。安卓的 Chrome 一直是对的。`minimum-scale=1` 让页面不能缩得比屏幕小，也顺带治好安卓第一次排版时把 390px 量成 560px 的毛病。
- **没有鼠标就没有光标**：网站的方块光标和正文里的插入符要等真的有鼠标动过才出现（`invert-cursor.js`、`main.js`）。原来它们盖满窗口的那一层会让 Safari 把页面从地址栏上方切断。
- **检查**：新的 `npm run audit:touch`（现在十组）。另外跑过并通过：`rules`、`opening`、`scroll-fold` 全部、`responsive`、`preview-handoff`、`inner-pages`、`page-map`、`dots`（两种内核）、`cursor`、`events`。`responsive` 和 `cursor-compat` 里各有一处旧的期望值改成了现在的样子。
- **没有测的**：真 iPhone 和真安卓。Safari 只在 iPhone Duo 模拟器（iOS 27.1）上看过，安卓只用 Chrome 按手机尺寸、慢四倍来测。
- **接手必读（Safari 的几个脾气）**：
  - 滚动动画的像素范围在交给 Safari 的那一刻换算成「整页的百分之几」，页面变长或双指捏过之后要重新交一次，而且要等停稳了再交，捏过头的弹性状态里交会差 9px。
  - 走完的滚动动画，Chrome 不再替你算；所以每条路都延长到 100000px。
  - 滑动途中改样式，Safari 会有两帧显示旧位置；所以换排版只在停下来时做。
  - `touch-action` 改了之后，Safari 要等那个元素重画一次才认（`side-strip.js` 的 `setFree()`）。
  - 模拟器里慢慢拖会被当成长按，弹出链接预览；不是网站的问题。
  - 条的底色块是按上面那些行的高度摆的。上面的行晚一帧才变高（减弱动态效果时换项目），它就停在差 67px 的地方；现在目录的高度一变就重新摆（`main.js` 的 `watchProjectPreviewColumn()`）。

**12-30 凌晨：窄窗口里指针一碰就跳的卡片；Resume 的 e 不再被切。** Red 看着 Curtain 的点阵卡片提出「这个卡片在hover之后跳变的问题」，接着是「小断点下这个e被切割的问题」。

- **跳变的原因**：从点阵算出来的格子按「图片＋格子数」缓存，没有记图片在卡里怎么摆。700px 以下图片整张显示，以上铺满卡片；542px 和 1440px 的卡片恰好都是 220×124 格。窗口从宽变窄之后，指针一碰，先闪回宽窗口那份铺满的点（一帧变掉 29%），移开后的最后一帧再跳回来。两种内核都一样。只有 Curtain 看得出来：它的图是 4:3，别的图本来就接近卡片的形状。
- **改法**：图片在卡里怎么摆只有一个名字，`binary-surface-core.js` 的 `picturePlacement()`。点阵带着它（`data-dither-placement`），跨过 700px 就重做，新点印在旧点上；从点阵算出来的东西按点阵的整个签名存（`reveal-motion.js` 的 `gridCacheKey()`）。窗口换了宽度，等 header 站定再给全部卡片重做，滚到远处也不会看到点还在变；正亮着彩色的卡，在图片底下悄悄重做。
- **跟着修的**：卡片排着队等新点，轮到它之前项目刚好被打开，它就一直被当作「在排队」，关上项目后再也拿不到点，停在原图上。原来就有，几乎碰不到；这次的改动让它变得容易碰到，是 `audit:dots` 的 `hand` 在满负载时抓出来的。现在轮到谁，谁就不再算排队（`dither-public-scheduler.js` 的 `renderOne()`），新检查 `turn`。**`f76e2c1` 里是中间版本，要和工作区里的这个文件一起用。**
- **e**：揭示用的 `clip-path` 正好停在盒子边上，斜体加负字距让 e 伸出盒子 6px 多。现在静止时裁切框在盒子外面（`styles.css` 的 `--drawer-clip-start`）。About 正文末行逗号的尾巴也被同一个框切掉 1px，一起好了。
- **检查**：`audit:dots` 多了 `widths`（先在一个宽度做好点，窗口跨过 700px，再用指针碰）和 `turn`，`--self-test` 里有三条对应的破坏。它的「眼睛」原来假设所有图片都铺满卡片，正好看不见这类问题，现在按浏览器真实的摆法画。`audit:responsive -- --letters-only` 把 About 有裁切和没有裁切的画面逐像素比较。
- 跑过并通过：`audit:dots` 16 项全部（两种内核，四种尺寸；`hand` 另跑 27 次）；`audit:preview-handoff --only=place`；`audit:dither-legibility`（390，两种内核）；`audit:boundary-raster`；`audit:responsive -- --letters-only`。没有在真 Safari 和真手机上试过。`docs/` 没有重做。
- **接手必读**：直接用某个宽度打开页面，看不到这类问题；要在同一个页面里改窗口宽度再看。

**12-29 深夜：顶部菜单重新跟着滚动走；收起和展开一样快。** Red 提出：① 顶部菜单「我还是喜欢旧版的……scroll到哪里，定点到哪里」；② 点另一个项目时「上一个回退的速度似乎比它出现的速度更快，我希望速度上应该是一致的」。（录屏在系统的临时文件夹里，没有权限打开，是照文字和 git 历史确认的。）

- **菜单**：恢复 12-23 的路线（`4a7ea55`，也是线上现在那版）。每 4px 停一次和那版逐字比对，六种窗口（Safari 内核三种），偏差 0。12-28 改成「到六成自动换排版」是当时顺手加的，Red 圈的三处都是项目条；**项目条的自动换排版没有动**。后来的修正都留着（手机收工具栏、说明文字躲开大 logo）。删掉了 `main.js` 的 `headerTurn`、`glide`、`scrolled`，和 `--nav-column-scale`。
- **速度**：展开和收起共用一个时长，不再有单独的收起时长：条的底色 560ms（窄屏 480ms，`--project-preview-surface-duration`），文章 640ms（`--project-detail-duration`）；图和字收走从 130ms 改成 300ms。逐帧量过：条收起 0.35 → 0.78 秒；点另一个项目从点击到新的展开完 1.18 → 1.62 秒，开着文章时 1.73 → 2.28 秒。Red 要是觉得太久，先缩短两边共用的时长，不要只缩一边。
- 页面滑向新卡片的那一段，现在和条的收起同时停下（`smoothScrollProjectPreviewCardToCenter()` 的 `atLeast`）；原来先停的话，叠放的版式里卡片还会被条的下沿带着走。
- **收回变慢以后跟着修的**：项目刚关、条还在收回时点分类，原来整条色块一帧消失（还铺着 95% 以上）；现在先收完再换分类，也不会误开别的项目（`main.js` 的 `startCatalogFilterTransition()`）。
- **12-30 独立复查后补的**（条收回从 0.35 秒变成 0.8 秒，中途再点别的机会多了；七条都有实测，由另一个人逐条反驳后成立）：About 也等条收完；点了 About 又选别的，以最后一次为准（`projectChoiceToken`）；换卡途中自己滚动，页面不再被拉回去；途中点第三张卡，页面立刻掉头；Escape 能取消还在等的那张；分类在等的时候点卡片不算；手机收工具栏那一下，菜单的字不再跳（31px → 和平时一样的 15px）。另外：刚关掉一个项目就点下一张，页面从点击那一刻就滑过去，不再干等。
- **同一轮顺手修的三处旧毛病**：去 About 的路上又点分类，页面停下，不再滑到 About；手机上 Game → About → Game，「Game」会重新亮起（`setupNavHoverSpacing()` 忘掉旧的亮灯状态）；从链接打开项目、途中自己滚动，条在读者停下的地方展开。还留着一处没动：有分类时先点 About、0.8 秒内又点卡片，列表仍是那个分类，菜单却没有字亮着，地址是 `#resume`。
- **顺手修的**：手机横排菜单里换选中的词时，正在删掉的旧说明会压在新说明上（14 种切换里有 7 种）。现在旧的只留到新的起点之前（`nav-spacing-guard.js` 的 `cutLine()`）。
- **检查**：`audit:preview-handoff` 多了 `pace` 一组（条和文章，来回时长必须相等，页面的时钟由脚本推，机器忙也不会误报），和 `choices` 一组（上面这九种情形，两种窗口；旧代码 18 次里错 16 次）；`audit:scroll-fold` 的 `header` 一组按新规则重写：停在哪都不相碰、去和回是同一条路、滚动停下后不会自己接着走。
- 已提交：主体在 `f76e2c1`，12-30 补的那几条在它后面的一次。`docs/` 没有重做。真 iPhone 和触控板没有试过。

**12-29 凌晨：点阵卡片只剩两条规则，整套逻辑重新理过。** Red 看录屏后提出：①「只有在我的鼠标 hover 在 dither 效果的卡片之上的时候，dither 的效果才会被解除」，只滚动、不动鼠标时，靠上的卡片也会变回彩色；② 卡片恢复成点阵时「直接恢复的就是部分的它，depends on its location and rules」，不要先变成完整点阵、再消散。并要求「系统层面的……go through 整套逻辑，优化性能表现和规则化表现」。规格第 3 节是新写的，以它为准。代码已在 `11be35d` 里（`main`，已推送；之后只有 `scripts/audit-dots.mjs` 和本文件又改了几行，还没提交）；`docs/` 里的网站代码没有重新生成，线上还是旧的。

- **谁能变彩色，只有一处说了算**：`active-color-snow.js` 的 `settleColours()`。鼠标、焦点、滚动、小册子合上、点做好了、项目开合完了，都只是请它再判断一次。`main.js` 只决定哪些卡是点阵，不再碰彩色的标记。原来滚动停下后会把最靠近 header 的那张也还原（`restoreMutedCardAtScrollEdge`，9 月 5 日加的）；`main.js` 开关项目时又会剥掉标记，鼠标下的彩色卡一帧变回点阵。
- **页面自己变的时候谁也不动**：项目开合、换分类、页面滑向被点的卡，亮着的保持原样，变完再判断。点击、Enter、Escape、后退之后，手没有动，刚好来到鼠标下面的卡就不亮；手移动超过 4px（点击时会抖）、或者转滚轮，就恢复（和小册子的规则一样）。用 Tab 键走的时候，焦点就是鼠标，只亮焦点那一张。
- **一次只有一个动作**：还在让位、还在印进来的卡片，等点完整了才能变彩色。不再是点阵的卡（项目关了、自己变成了条）从当前的颜色接着走到原图（`keepColour()`），不再先铺一层点。
- **没有点阵的点阵卡是纸，不是彩图**。例外只有一个：打开项目时，让位的卡片留着图，直到点盖住它，等多久都留着。《To Be Chosen》里借来的人脸永远是点阵。
- **消散只看位置**（`reveal-motion.js`、`viewport-boundary-core.js`）：没有计时，不记得之前在哪。header 和窗口下沿的消散区一直都在；项目条的下沿按「下一行滑进去多少」再加一段；同一高度取要求最多的那个。所以条钉住、折叠、被文章末尾顶走，都没有跳变（原来文章末尾一帧少 34–59px 的点）。
- **变成点阵的每一帧都问「此刻此地该是什么点」**（`dotsAtPlace()`）。滚动的一帧里先后固定：10 header 和条就位，15 重新读边缘，20 谁亮，25 变进变出，30 消散；各模块自己的循环在这一帧让开。
- 删掉了 `hover-binary-return.js`、`boundary-breath-runtime.js`，还有没人加载的旧副本 `dither-public-runtime.js`。
- **性能**（Safari 内核，2000×1037 双倍像素，选着分类滚动，新旧轮流各测两次）：消散加变色每帧从 9–12ms 降到 3.5–4.6ms，晚于 25ms 的帧从 7–20% 降到 0–5%，画布读回从 67 次降到 20 次。
- **检查**：新的 `npm run audit:dots`，14 项，两个内核、手机到大屏；页面的时钟由脚本一帧一帧地推，机器忙只会慢，不会误报；`--self-test` 故意逐条弄坏规则，每一条都必须被查出来。旧版在同一套检查里有 10 项不合格。原来一直失败的两条旧审计也通过了：`audit:responsive --motion-only`、`audit:event-performance`。`audit:scroll-hover` 三个内核都通过（Firefox 也算）。三个只查旧机制的脚本（`audit-hover-return-ownership.mjs`、`hover-return-browser-audit.*`）一起删了。
- 没有测的：Red 自己的 Safari 和触控板；录屏文件本身没有权限打开，是照描述在网站上重现的。

**12-28：停在哪里都是完整的排版。** Red 看了四处截图后提出（按顺序）：收缩时内容不该贴到边缘；缩略图小到一定程度就直接消失，文字自动走到中间并带上项目自己的标题字；阶段与阶段之间有很多半成品（日期斜挂、logo 没长大、字和图对不齐），要保证每个尺度下都对齐、主次分明；logo 应该十字居中，副标题在它正下方居中。

- 规则（规格第 6、9 节）：**滚动只能改变一种排版的大小，不能把一种排版拖成另一种。** 换排版是一个 480ms 的自动动作（`scroll-fold.js` 的 `createScrollTurn()`），到了临界点自己走完，往回滚就从当前位置倒着走。这取代了 12-22「没有阈值、没有计时」那条；同一种排版里面仍然没有阈值。
- 桌面条两种排版：图文并排 → 标题居中（图缩到一半时换；图本身就是 logo 的在 0.68 时换）。窄屏三种：打开 → 图文同轴居中（收缩 24–40px 后，简介先退场）→ 标题居中（图缩到 0.42 时换；图就是 logo 的跳过中间一种）。
- 标题居中之后，名字先大后小，随条一起缩到迷你条（`miniBarAt()`）。桌面迷你条的 logo 改成按视觉分量定大小：OFF SCREEN、MyFridge、DAD、Slow'em Down 比原来大三四成；Space Bounty Hunter 小了一点（名字 32 → 28px），上下从 9px 变成 12px。
- 顶部菜单同样的问题一起修了：竖列跟着 logo 整体缩小，缩到六成时自动换成横排，不再停在楼梯上。（**12-29 已撤回**，见最上面：Red 要菜单停在滚动到的位置。）
- 改的文件：`src/scroll-fold.js`、`project-bar-fold.js`、`project-bar-parts.js`、`paired-project-bar.js`、`stacked-project-bar.js`、`header-nav-fold.js`、`main.js`（`headerTurn`、`paintHeaderInterior()`、`setHeaderTurn()`、`isProjectBarAway()`）、`styles.css`（`--nav-column-scale`；收缩中的条里图框的底色）。
- 检查：`audit:scroll-fold` 重写了 `bars` 和 `header` 两组，现在直接问「停在这里是不是一个完整的排版」。`audit:preview-handoff` 的 `stack` 组跟着新规则改（换排版的那一步不再要求和滚动一比一）。
- 跑过并通过：`audit:scroll-fold` 四组；`audit:preview-handoff` 十三组（`snapshot` 在负载 230 时误报过一次：项目字体来晚了，标题先用备用字体排成两行；单独重跑通过）；`audit:responsive` 的 `--details-only` 和 `--rules-only`（390、834、1440）。另外用同样的问题查了 12 种窗口尺寸（375×667 到 2560×1300，含手机横放，每种 22 个项目），Safari 内核查了 8 个项目、3 种宽度。
- **12-29 独立复查后补的修正**（四个复查各读一块，每条再由另一个人反驳，成立的才改）：
  - 手机第一次往下滚，浏览器收起自己的工具栏时，页头的 logo 和菜单会慢半拍，字涨到两倍大、压到 logo 上约半秒。现在只有窗口*宽度*变了才开过渡（`main.js` 的 `layoutWidth`、`setHeaderNavLayout()`）。
  - 手机上副标题很长的项目（Super99 等），日期会从屏幕右边冲出去再回来。现在字号先缩到一行放得下（`stacked-project-bar.js`）。
  - 迷你条开着时转动平板、或窗口拖过 980px，logo 会消失再重新出来一遍。现在换版式时直接就位，不重播（`project-bar-fold.js` 的 `crossed`）。
  - 换排版到一半时关闭，只露出一半的 logo 会突然变完整一帧（`project-bar-print.js` 的 `coveredShare()`）。
  - 网页自己滚动（点卡片、点 About）时，一帧走得太远，菜单会一下子跳成横排；440px 宽的手机选着 Game 往回滚时，那行说明会和 Ongoing 叠一下；从 Game 点到 About 时，那行说明会在 logo 上闪一帧（`nav-spacing-guard.js`）。
  - 1440px 以下的窗口，图片离场前离边只有 24–31px，现在都是 32px。
  - 检查补了漏洞：迷你条自身的高度、过渡途中有没有从左右出界、换版式时有没有自己动、收工具栏、网页自己滚动、展开后有没有留下隐藏的痕迹。`resize` 拆成 `resize`（条）和 `widths`（页头）。上面修的几处，除了关闭时的 logo 是用单独的脚本看的，都先在旧代码上确认这些检查查得出来。修完后 `audit:scroll-fold` 五组和 `audit:preview-handoff` 十三组全部通过。
- 没有在真 iPhone 和真触控板上试过。
- 已经提交并推送：`31fef21`（Red，12-28 23:33，和另外几个会话的改动在同一次提交里）。`docs/` 没有重做，所以线上还是旧的，等 Red 说。

**12-22 22 点后，新账号已接手**，做完了「还没做」第 0 项里的窗口宽度问题；其余都等 Red 决定。

**12-23 内页重做了**（版式和文字）。和条、抽屉动作无关，单独写在 `inner-pages-HANDOFF.md`。它的文件也在 `101a015` 里：`src/project-article.js`、`src/project-article.css`、`src/project-pages.js`、`scripts/audit-inner-pages.mjs`、`reference/inner-pages-long-2026-12/`、`reference/portfolio-inner-pages.md`、`public/assets/case-study/super99-hiring.jpg`、`scripts/subset-chinese-font.py`、重做的 `public/fonts/NotoSerifSC-*-Subset.woff2`、几张新裁的图（清单在 `inner-pages-HANDOFF.md`），以及 `main.js`、`styles.css` 等里删掉的旧版式。

**12-22 21:10 换账号交接（Red：「开始让所有对话准备交接下一个账号」）。** Red 的两个最新要求都已做完、网站能正常运行；剩下的是「还没做」里的收尾。从那里接。

- **12-23 下午（在分支 `docs-rebuild-2026-12-23` 上，没有进 `main`）**：给 Red 生成 `docs/` 后检查，修了两个本机上不容易碰到的问题。一，网速慢时（直接打开项目链接，或者图片还没到就点了卡片），窄屏的条在图片和字体到之前就量好了高度，之后不再量。手机宽度下有 6 页矮 53–66px，最后几行字被切掉：MyFridge、Assets Hub、Untitled Sans、OFF SCREEN、Hohhot、Enlargements；另外几页差 2–17px。新版 Safari 不再发「字体到了」的事件（`loadingdone`，WebKit bug 304091），所以条和页头菜单现在同时等 `document.fonts.ready`；以前字体晚到时，菜单的字会偏最多 4.6px。二，Safari 开着「减弱动态效果」、直接打开项目链接时，页头和条之间空出一截，条还折了一半（线上旧版也有）。改在 `main.js` 的 `pictureRoomAttr()`、`handleProjectFontsLoaded()`、`flushProjectPreviewTransitionIntent()`；`media-sizes.js` 多了 18 张卡片图；`audit:preview-handoff` 多了 `late` 一组，在旧代码上会失败。规则在 `MOTION_SYSTEM_SPEC.md` 第 9 节。检查过：`audit:preview-handoff` 十三组（`seams` 在机器负载 360 时又误报一次，单独重跑通过）、`audit:scroll-fold` 四组、`audit:responsive` 六种宽度的 `--details-only` 和 `--rules-only`、`audit:inner-pages` 三种宽度；生成的站按 GitHub Pages 的条件（子目录、区分大小写、只有 git 收的文件）在两种内核里打开过 24 个地址，没有报错和缺图，三个 Unity 游戏能开能关。没有在真 iPhone 上试过。停在这里：代码、文档和 `docs/` 都是最终版，之后只把 `late` 的容差从 1.5px 放宽到 3px（`scripts/audit-preview-handoff.mjs`）。下一步等 Red 说「发布」：把整个分支并入 `main` 并推送，线上才会更新。
- `main` 停在 `101a015`（Red，12-23 13:06，信息是 "1"）。分支 `docs-rebuild-2026-12-23` 接在它后面：`2370571` 是第一次生成的 `docs/`，还带着上面两个问题；再后面的提交是修正和第二次生成的 `docs/`。发布时整个分支一起进 `main`，不要只取 `2370571`。`main` 上再前一次是 `4ba3113`（12-22 19:44），含 Pitchfork 封面、Untitled Sans 换页、滚动缩放和点阵的第一版。
- **`4ba3113` 之后的修正也都在 `101a015` 里**（独立复查出来的问题，逐条修过）：`src/` 的 `dither-engine.js`、`header-nav-fold.js`、`nav-spacing-guard.js`、`main.js`、`styles.css`、`scroll-fold.js`、`paired-project-bar.js`、`stacked-project-bar.js`、`project-bar-fold.js`、`project-bar-parts.js`、`project-bar-print.js`；删掉的 `src/layout-surface-sync.js`（没有人再引用，它的工作由 `performance-prelude.js` 做）；`scripts/audit-scroll-fold.mjs`、`scripts/audit-dither-legibility.mjs`、`scripts/audit-preview-handoff.mjs`（窄屏条那一组等里面到位再量，否则机器忙时会误报）；`MOTION_SYSTEM_SPEC.md` 和本文件。同一次提交里还有 SushiGo 的新标志和新封面（见第 5 节）。
- `docs/` 12-23 按 Red 说的「生成 docs」生成过两次，第二次含上面的修正。线上只从 `main` 的 `docs/` 发布，推送别的分支不会更新；在它进 `main` 并推送之前，线上还是 12-13 的旧版。提交和推送由 Red 来，或者等 Red 说。
- 另一个对话（Curtain 项目的「重建并发布 WebGL，去掉网站上的 Hiragino」）也在为这个网站准备新的 Curtain 游戏包。它的进度写在 Curtain 项目文件夹的 `HANDOFF-WebGL.md`。提交前先看 `git status`，分清哪些是它的、哪些是这里的。

### 0. 展开和收起的过渡重做（12-22）

Red 的要求，按时间顺序：
1. 「内外 vertically 不等高」：点开被滚动过一点的卡片时，条和原来那一行的上下边缘必须始终对齐。
2. 「颜色的 bar 先 full bleed 之后，上面的内容再以同样的方式显现」，但不能让演出时间翻倍。
3. 「type 还有图片应该是在他们原本应该在的位置的附近显示出来的」，并要求调研近两年的专业作品集，给出几套常见做法。
4. 「不要有这种地方，显得不够专业」（圈出收起时条的底线和分隔线叠成 2px、还有台阶）。
5. 「不用非得在手机上去 run……你也得测试其他的大小的断点啊，比如说是 iPad 和 Mac」：直接在桌面浏览器里看，各种屏幕尺寸都要测。
6. 「在我的鼠标 hover 要对应卡片的时候，有些项目它会从原本的位置降下来，会上下移动错位一些……解决任何出现的这种错位」。
7. 「上下scroll的时候，给比如说header这种上下放大和缩小等组建增加平滑过渡。包括组件内部的内容的size变化也是」「整个网站的过渡逻辑应该是一致的」。
8. 「有些项目在dither之后直接消失了，我需要你保证他们在dither之后也是能够辨认的」。

现在的做法（规格见 `MOTION_SYSTEM_SPEC.md` 第 9 节）：

- **推进来的是条本身，不再是快照**（`src/project-bar-motion.js`，一个时钟）。条从第一帧起就在自己的位置上，钉住、按页面位置收缩，只有裁切在动，所以和被推走的行天然同高。原来的快照不会收缩，滚动时最多差 161px，落定后还会缩一下。
- **先底色，后内容**（`src/project-bar-print.js`）。底色 560ms（窄屏 480ms），走完约 94% 时内容起步，总共 0.75–0.85 秒。以前条 740ms，小字的打字机再打 0.9–1.9 秒。
- **收起时快照跟着它那一行走**（`seatProjectPreviewExit()`），不再固定在屏幕上。原来切换项目时最多差 190px（桌面）/ 364px（窄屏）。迷你条例外：它已经和行脱开，从钉住的地方离开。
- **一条缝只有一条线**（`createProjectBarSeams()`）：条的线和列表的线同一高度、同一粗细地画。
- **其他卡片一粒一粒变成点阵**，和关闭时对称（`dither-public-scheduler.js` 的 `givesWay`、`binary-pixel-handoff.js`）。原来是彩图一帧消失，再从白纸印出来。
- **scroll anchoring 永久关闭**（`styles.css`）。开着的时候，Safari 里点开项目的瞬间动一下滚轮，页面会自己滚走几千像素。
- 滚轮累计 24px 以上才接管「滑到卡片」的动作；1px 的余震不再让条停在半路。
- 打开的条高度钉死为行高；Hohhot 在约 1000px 宽的窗口里曾高出 4.7px。
- 其他行的分隔线 240ms 缩回、伸出，不再一帧消失或出现。
- 手机上的受众图：游戏名从图里移到下面的图例（带色块），不再压住编号。
- Curtain 的卡片图四边各裁 3px：原图右边有一条亮线、上边有一条黑线，在深色条上看得见。
- **鼠标移上去图片往下掉，已修。** 只发生在点阵状态（开着一个项目或选了分类时）的五张卡：Pitchfork、Narrative Design Document、OFF SCREEN、Hohhot 掉 24px，Enlargements 往上走。它们的封面缩小到 86%、贴着图框的上边或下边：浏览器先摆位置再缩小，点阵却是先缩小再摆。三处算法一起改（`dither-engine.js`、`active-color-snow.js`、`main.js` 的 `getHalftoneImageRect()`），新审计 `--only=place` 逐张比较点阵和图片。22 张卡都比过改前改后的点阵位置，其中 16 张逐帧拍过「移上去、停住、移开」，图、说明文字、图框在每一帧都不动；打开的条（完整的和迷你的）也不动。
- **收起时条从 header 下面走**（z-index 18）。原来收到一半时，条被折进去的那一截盖在 header 上，logo 消失 0.3 秒，所有宽度都有。那一截现在画成纸色：header 是半透明的，深色条会让它一帧变灰。
- **手机横着拿时**，条比卡片矮，条和下面的卡片之间露出过最多 147px 的空隙；现在底色一直垫到下面的卡片。

- **所有跟着滚动放大、缩小的东西，全站同一套逻辑**（`src/scroll-fold.js`，规格第 6 节）。分两层：*边*（header 和条的高度、列表的栏宽）就是滚动本身，一像素对一像素；*里面*（logo、菜单、图片、标题、小字）走同一条路，晚一拍跟上（弹簧、不回弹，停下约 0.15 秒到位）。没有阈值，没有计时，没有淡出，往回滚就是同一条路倒着走。
  - 顶部 header：菜单从竖列变横排，原来一帧跳最多 340px（选着分类时 411px），现在每个字和它下面那行说明都有自己的路线（`header-nav-fold.js`）。旧脚本 `header-nav-containment.js` 已删。路线在途中变了（打字、指到某个词、选了分类、换了窗口宽度），字词从画着的地方滑到新路线上，不跳。横排按「小 header 的 logo」留位置，途中 logo 还大时，挨着它的字词跟着往右让。手机上选着 Game 时，那行说明在横排里压在后面几个词下面：缩小途中一个字母一个字母收回，到了词的下面再打出来，不从别的词上穿过去。（12-28 起竖列变横排是一个自动走完的动作，见「当前状态」。）
  - 桌面条：原来有两个阈值，标题一帧跳 136–361px，图片 260ms 淡出。现在只排版一次（`paired-project-bar.js`）：先是边压过简介、图片往页边缩小、标题和图片中线对齐；然后文字走到条的中间，图片从 header 下面出去。字行一直左对齐，最后四分之一才居中。22 个项目同一种走法。（这一条的走法 12-28 已被「停在哪里都是完整的排版」取代。）
  - 窄屏条：同一套分层，里面也晚一拍（原来一格滚轮整个瞬间到位）。
  - 列表的栏宽原来有自己的计时，从页面顶部甩下来，停住之后各行还会继续滑（第二行 45px、第三行 90px）。现在在滚动的那一帧就到位（`performance-prelude.js` 的 `setLayoutLogo()`），`layout-surface-sync.js` 已删。
  - 竖着的大屏（iPad 13 寸竖放）：栏宽不再跟着 logo 变，第一条不会先长高 89px 再缩小。
  - 菜单：鼠标移上去、移开，字词滑开、滑回，不再一帧跳 40–66px；大 header 里竖列不再上下跳 7.5px。
  - About、简历、文章里打出来的字先占好最终的位置，下面的内容不再被顶上顶下（原来最多 48px）。
- **改窗口宽度、手机横过来时，页面留在原处**（`main.js` 的 `noteReadingPlace()` / `holdReadingPlace()`）。以前跨过 980px 时，打开的条会跑到几千像素外。
- **变成点之后每个项目都认得出来**（`dither-engine.js`，规格第 2 节）。原来太浅的图几乎没有点（Enlargements、Assets Hub），太暗的图糊成一片（Shroom Pot）。现在每张图按自己的明暗定曲线，小字和脸的边缘会加强，白色的封面有一圈点边。格子大小、点的画法都没变。Safari 缩小图片时只挑几个像素、不取平均，Hohhot 和 Enlargements 在它那里仍认不出；现在要求它取平均，两个浏览器一致。

**测过的屏幕（12-22，滚动缩放改动之前）。** 每种尺寸走完整一遍：合上、展开、边滚边缩、迷你条、收到一半时关闭、切换到另一个项目；逐帧量条和行的上下边、接缝的线、header、有没有横向溢出。Safari 内核走了三个项目（Build and Shoot、Curtain、页面第一个 Serial Deminer），Chrome 内核走了 Curtain 和 Serial Deminer，全部通过：
iPhone 390×844、430×932、375×667，横着拿 844×390、667×375；iPad mini 744×1133 / 1133×744，11 寸 834×1194 / 1194×834，13 寸 1032×1376 / 1376×1032，分屏 678×1032；MacBook 1470×835、1512×860、1728×990；1920×970；2560×1300。
真 iPhone 的 Safari 没有测（模拟器在机器高负载时一直黑屏，Red 也说不用）。

**等 Red 选内容的出现方式。** 对比页的链接（只有 Red 能看）在仓库外的 README 里。 地址加 `?reveal=cut|fade|rise|wipe|stay|typed` 可以在本地直接看，不加就是 `wipe`。选定之后：在 `project-bar-print.js` 里只留那一种，删掉 `projectBarWay()` 和其余的 `WAYS`；没选 `stay` 的话，一并删掉 `projectPictureLayer()`、`main.js` 里的 `kept` / `sourceLayer.picture` 和 `.project-bar-picture`；没选 `typed` 的话，删掉 `typeProjectPreviewCopy()`。选了 `stay` 还要补：条一打开就已经收得很小时，飞过来的图落定那一帧会消失（那种排版里没有图），要让它跟着条里的图一起擦掉；开着一个项目、用手指点另一张（点阵状态的）卡片时，图不能一下子变彩色。

### 1. 任何宽度都会缩成小 header（Red：「任何断点我都希望它能够变成小的header」）

- 收缩归条自己管（`src/project-bar-fold.js`，预览和文章共用一个），`main.js` 只算边在哪里。桌面（>980px 横屏）的走法在 `src/paired-project-bar.js`，窄屏（≤980px 或竖屏）在 `src/stacked-project-bar.js/.css`，共用的量法和画法在 `src/project-bar-parts.js`。高度：92 / 84 / 76px。
- 条只排版一次，收缩时每个部分画在当前那种排版给它的位置上。有几种排版、什么时候换，见「当前状态」12-28 那段。
- 窄屏上图片怎么让位，分三种：图片本身就是 logo（`pictureLogo`）→ 那个 logo 自己走到中间当标题；图里的名字画在和条同色的底上（`pictureName`：Pitchfork、The Mystery of Instrument、To Be Chosen）→ 图里的名字自己走到标题的位置，底色从上下两边合拢，只留下名字；其他 → 图在原地擦掉，标题 logo 再在标题的位置上露出来。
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

文件在 `public/assets/case-study/title-logos/`，项目数据 `titleLogo`。规则（Red）：矢量从 Figma 或项目自己的字体导出，不从图里抠；没有矢量才用原图（Super99）。logo 要完整，小字、线条、条码都算在内；名字占整个 logo 高度的比例写在 `titleLogoName`。

**SushiGo 换了新标志（12-22 晚，Red：「只是让 ReDInAStrike 作品集网站用这个logo……替换掉当前的的logo」「一起换」）。** 标题 logo 现在是矢量 `title-logos/sushigo.svg`：横排，SushiGō 在前、「寿司」在后，深底、小尺寸版（Red 看过对比图后选了横排；上下叠在迷你条里太小）。旧的 `sushigo.png` 已删；封面图 `alt-controller-2025-b.png/.webp` 的暖帘换成了上下叠的新标志，尺寸不变。**12-29 起暖帘上改用横排的白色版（白字红鱼）**，Red：「应该是白色版本的logo，并且是横版的」；宽度和最早的字标一样，上下放在布的正中（现成的横排蒙版下移 14 像素），白字留一点布的明暗。`scripts/download-live-assets.mjs` 不再下载这张封面，否则旧图会从旧站盖回来。**12-30 起，单独的标志和暖帘上的都有深色描边**（Red：「logo应该加上outline，both在海报里和单独的logo里」）：`#0e0f12`，围着字往外加 100 个单位（字高 1600），字的大小和位置不变（`titleLogoName`）；S、G、o 里漏出底色的小缝也填上。暖帘上的描边和字一样留着布的明暗。不要把 Go 单独标红：旧标志是黑描边加红色的 Go，像别家的注册商标，才被换掉；最早的定稿说明因此写过「不加描边」，描边是 Red 后来自己要的。重做的脚本在仓库外的 README 里。各种画法见仓库外的 README。

### 6. 项目自己的字体

`src/project-type-systems.css`，项目数据 `typeSystem`。仓库里只放开源字体（`public/fonts/projects/`，`OFL.txt`）；系统字体只写名字；商业字体等授权。唯一的例外是 Red 自己的 Hohhot（12-29）：条上的标题用它排，文件是 `public/fonts/Hohhot-Title.woff2`，只含标题用到的字母，不放进 `projects/`；见 `type3-HANDOFF.md`。

**Untitled Sans 这个项目从条到内页都用 Untitled Sans 排（12-30，Red：「对应的字体就给我用untitled sans，包括里面的整套都用untitled sans来构建，weight也都用对应的」）。** 字重照册子自己的用法：名字和标题 Bold，正文、图注、日期 Regular，电影名 Regular Italic（`project-pages.js` 里写成 `*Under the Skin*`）；册子里没有用 Medium。中文配苹方。系统名 `untitled-sans`（`project-type-systems.css`）。
**没有放字体文件，也不要放**：手上这几份（课程文件夹里的）版本记录写着 `wf-rip`，是从网页上扒下来的，没有授权，而仓库是公开的。现在只调用读者电脑里装好的那份：Red 的电脑在 Chrome 和应用的浏览器里能看到；Safari 不让网页用用户自己装的字体，其他访客也没有，都看到同样字重、同样大小的 Helvetica Neue 或 Arial。买到 Klim 的网页授权后，把 `url()` 加在每条 `@font-face` 的最前面就行。

## 复核时踩过的坑（接手必读）

- 钉住的条有一条 `clip-path … !important`（底色多伸一行像素到 header 下面）。它一度也作用在关闭用的快照上，条就不滑走，停 280ms 后消失，而当时的审计全部通过。现在快照被排除，审计多了 `--only=close` 和 `--only=drawer` 两组。改这条规则前先跑它们。
- 卡片自己有 `transition: transform`。用 transform 搬过的卡片收尾时，要先让浏览器看到"没有 transform"的样子，再把过渡还给它，否则会多播 0.3 秒（`play()` 里的 `clear()`）。
- 打开和关闭用的快照挂在 `<body>` 下，目录里的规则管不到它，只有被复制的计算样式还在。漏一个属性就会看见：`text-transform` 没复制，Curtain 的名字在整个推入和推出过程中断成 "CURTAI / N"；宽度只精确到千分之一像素，原本刚好放得下的日期掉到第二行。现在都修了（`PROJECT_PREVIEW_SNAPSHOT_TYPE_PROPERTIES`、`keepProjectTypeOnItsLines()`），`--only=snapshot` 会把 22 个项目两个方向的每一行字都比一遍。
- 换分类和点 About 会重建目录的行。要在取出第一张卡之前读滚动位置并关掉 scroll anchoring（`reconcileCatalogRows()`），否则窄屏上页面会先跳回顶部。
- 往回滚时，页面比脚本早一帧动，条还没变高，条和文章之间会露出一条纸色（每个滚轮刻度闪一次）。文章的底色现在往条下面多垫 76px（`.project-detail-drawer::before`）。
- 新版 Chrome 的 `scrollBy` / `scrollTo` 会返回一个"滚动结束"的 Promise；在 Playwright 的 `evaluate` 里直接返回它，滚动被打断就永远等不到。用花括号包住。
- `performance-prelude.js` 以前会丢掉隐藏标签页里等待的帧，凡是用自己的句柄判断"已经排了一帧"的循环都会从此停住。现在和浏览器原生一致，保留并继续。

- 要量「画出来的那一帧」，不能在 `requestAnimationFrame` 里直接读：读到的是上一帧脚本改动之前的样子。每帧新建一个 `ResizeObserver` 再读（在所有帧回调和页面自己的观察器之后、绘制之前），见 `installEdgeLog()`。
- 拆成一行一行的文字不能参与排版：用负边距加内边距给字母留余地，相邻的负边距会合并，行距每行多 1.9px，落定时跳一下。现在用 `clip-path: inset(-0.14em …)`。
- 快照的 `min-height` 也是被复制的计算值，行变矮时快照缩不下去。

## 12 月 20 日下午（Red 看过之后的修改）

- Space Bounty Hunter 的 logo 原来只有中间那行字，现在是完整的：YEAR 4039、下面的线、名字、条码。矢量来自 Figma「Game as Sevice」的 `1443:2782`（年份 `1443:2787`、名字 `1443:2784`、条码 `1477:7051`）。`titleLogoName: 110 / 174` 让名字保持原来的大小，年份和条码加在外面。
- MyFridge 现在用自己的 logo（`title-logos/my-fridge.svg`），颜色是站点的黑（#001122，Red 要求）。文字的矢量来自 Figma「Interaction G4」的 `1466:1661`。原来的冰箱图标是苹果 SF Symbols 的符号，许可不允许用在 logo 里，Red 同意按网站的风格重画：两块实心方角的门，上门对齐「My」，下门底边压在「Fridge」的基线上，两只脚的底边对齐「g」的最低点（含 overshot，Red 选定的 A3），把手是镂空的。**卡片封面图（`framer-live/my-fridge.png/.webp`）左上角 12-29 起也是这个标志**，白色，Red：「这个logo也给我应用到外面的卡片logo的位置」；和旧标志同一个框（左上角 52, 44，140.5 × 69 px，冰箱 34 px 宽，门边和脚都落在整像素上），图的其余部分一个像素没动。`scripts/download-live-assets.mjs` 不再下载这张封面，旧站上还是旧图标。
- 其他 12 个项目的 logo 和各自的图逐个对比过，没有缺的部分。
- OFF SCREEN「The Silver Version」上方的红色粗线去掉了（`.case-scene-section .gdd-plates`）。海报和册子图组上方同样的线保留。
- 窄屏小 header 的顶边原来会留下图片的一条细线（DAD、Slow'em Down 等），图片现在多推出去 2px。

## 还没做

0. **换账号后先做这几件**（顺序就是建议的顺序）：
   - 检查都在最终代码上跑过并通过（12-22 21:20）：`audit:scroll-fold` 全部、`audit:preview-handoff` 十二组、`audit:dither-legibility`（Chrome 手机尺寸，Safari 手机和桌面尺寸）、菜单选着每个词的来回缩放（Chrome 七种宽度，Safari 手机宽度，减少动态效果）。结果文件的位置在 `~/Downloads/preview-bar-handoff/README.md` 开头。没有测的：真 iPhone / iPad 的 Safari、真触控板。
   - ~~改窗口宽度时 header 的下边会跳、停在缩小途中时高度算错、字词间距偏大~~：12-22 22 点后由新账号修好（`main.js` 的 resize、`followPaintedHeader()`、`paintedHeaderBottom()`；`styles.css` 的 `body[data-layout-transition]`；`header-nav-fold.js` 的 `remeasure()`）。原来最多跳 60px、停下后差 21px，条和 header 之间最多有 36px 的缝或重叠；现在 header 平滑走到新高度，和直接在新宽度打开时一样，收起的条逐帧贴着它（两个内核都量过，展开的条在 Safari 内核最多差 1.7px）。`audit:scroll-fold --only=resize` 加了这两项检查。
   - 12-22 晚在最终代码上重跑：`audit:scroll-fold` 四组、`audit:preview-handoff` 十二组通过（`seams` 在机器很忙时误报过一次，单独重跑通过）；`audit:responsive` 除下面一项都通过。
   - 打印审计 12-23 凌晨重跑：`audit:print-mockup`、`print-assets`、`print-physics`、`print-render-budget` 通过。`print-hang` 没有一次从头到尾跑完：一次等场景就绪超过 30 秒，一次停在最后一段（没有 WebGL 时的提示）；第二次停住前的 17 项都通过，最后一段单独跑也通过。当时机器负载 750 以上，多半是太忙；机器闲下来可以再完整跑一次。
   - ~~`audit:responsive` 的 `--motion-only` 在 430 和 1280 宽报「continuous boundary/grid ownership」~~：12-29 修好。在窗口中间、没有点要消散的卡，边界层本来就该是隐藏的；检查改成只看该消散的地方。
   - 两个老的小问题，先问 Red 要不要：在页面深处点 logo 没有任何反应（`main.js` 里点当前地址的链接会被取消）；直接打开带 About 的地址停在页面顶部。
1. Red 选定内容的出现方式后收尾（见第 0 节）。
2. ~~提交~~：Red 12-23 已提交并推送（`101a015`）。以后的改动照旧等 Red 说，提交前 `git status --porcelain`，多个会话共用这个仓库。`docs/` 不再生成（12-30 起推送即发布，见文件开头）。
3. 其他原有的小处，都没动：~~关闭时鼠标下那张彩色卡先变点再回彩色~~（12-29 修好）；收缩途中图里的名字和标题 logo 会同时看见一会儿；在抽屉收回的 0.5 秒里按浏览器后退，画面会跳一下；点 About 之后 0.1 秒内又点一个分类，页面去了 About，菜单却亮着那个分类（12-30 发现，12-29 以前就有）。
4. MyFridge 的 Figma 原型链接 404：文件还在，需要 Red 把分享设成知道链接的人可看。

## Red 待决定

- **页头透出后面的点阵，只有开了「减弱动态效果」的访客看得到**（12-23 发现，12 月以前就有：9-08 的 `db42ed8`）。`styles.css` 在这种设置下关掉了页头的毛玻璃，底色却还是 84% 不透明，后面卡片的点阵就清楚地透出来。改法：同一段规则里给 `.site-header::before` 加 `background: var(--paper)`。还没改，等 Red 说。
- `public/assets/case-study/sushigo-gesture.png` 没有页面在用，但会跟着发布，里面是带旧标志和旧草稿的 Figma 工作板截图。删不删由 Red 定。
- 内容怎么出现（第 0 节，建议「原位擦出」）。
- 条的底色是从图片里取的，Safari 和 Chrome 缩图的算法不同，取出来的颜色也不同：Build and Shoot 和它的 GDD 在 Chrome 是 `rgb(204 213 182)`（偏绿），在 Safari 是 `rgb(218 216 181)`（偏黄）；Super99 是 `rgb(194 205 214)` / `rgb(181 189 195)`；其余相差很小。要统一就给项目写死 `mediaBackground`，颜色由 Red 定。
- 桌面条变高后，图片留在卡片的位置（上 24px、下 73px），还是在条里居中？
- 能否下载两个开源字体：Baloo 2（Shroom Pot 正文）、Plus Jakarta Sans（MyFridge）。
- 需要授权才能上线的字体：Pitchfork（Desire Pro、IvyPresto、Garamond Premier Pro、Publico Headline）、Enlargements 正文（LTC Caslon、Trade Gothic LT）、OFF SCREEN（Willow、Alternate Gothic ATF、News Gothic）、Untitled Sans（Klim）、Super99（Eras ITC）、Butter Beatdown（Hansel Rough、Texas Tango、Rodin）。
- 没有自己界面字体的项目：Serial Deminer、Squirrel Samurai、Slow'em Down，继续用网站字体。
- `public/fonts/MinionPro-Regular` 是自托管的 Adobe 字体；Curtain 的 WebGL 包里带有 Hiragino Sans GB 的字形数据。两处都有授权风险。
- Curtain 卡片的图是别人短片的缩略图；Curtain 的副标题和标题重复。
- Narrative Design Document 卡片用的是 Untitled Sans 海报，不是文档本身。
- 图里有课程信息（"Assignment 1"、"GD4" 等）。
- 名字写法不统一：Build and Shoot / Build n Shoot，Assets Hub / Asset Hub。
- Space Bounty Hunter 标题图的署名；MyFridge 小组 logo 的归属（封面图的标志 12-29 已换；内页截图底栏里那个小冰箱是 App 的功能图标，没有动）；Assets Hub 整张海报缩小后是否可以接受。

## 怎么验证

- **所有对话只用一个地址看网站：`http://127.0.0.1:5173/`**，它直接读源码，改完刷新就是最新。先跑 `./scripts/serve-local.sh --ensure`（没开才开，不动别人的服务），再用 `preview_start` 的 `redinastrike-dev` 接上去。Red 12-29 要求它是**唯一**的本地网站服务：测试也用它（同时开 8 个页面不丢文件，`scripts/dev-server.py` 的等待队列已从 5 改到 128），不要另开端口。要和旧代码比较，在 Playwright 里用 `context.route()` 拦 `/src/` 下的文件，用 `git show <提交>:<路径>` 回应。5174（旧的 `dist/` 自启服务）12-28 已停用；4178 是 `docs/`，构建出来的内容，不一定最新。
- `audit:touch`（手指下的页面：`--only=columns,width,header,words,pull,seam,foot,column,mouse,pinch`、`--windows=412x780` 只看某个窗口、`--self-test`）：改了头部、项目条、媒体查询、光标，或者动了 `index.html` 里脚本的顺序之后跑。增减了问「一列还是两列」的地方，要同时改脚本里的 `PLACES`。Duo 右边那条只有在模拟器或真机上才看得见，脚本只能检查条件齐不齐。
- `audit:scroll-fold`（滚动缩放：`--only=bars,header,page,resize,widths`、`--sizes=`、`--projects=`）：每个项目的条在每一个可能停下的高度（每 2px）看是不是一个完整的排版：同一条左边线或同一条中轴、名字在副标题上面而且更大、没有只露一半的、没有被切的、离上下边至少 12px；再把每一次换排版从头到尾走一遍，包括一下子滑过头和往回滚。header 来回滚一遍，菜单只能是竖列或横排；页面跳一大步之后还有没有东西在动；改窗口宽度后条还在不在原处。用真实显卡跑，两种尺寸全部项目约 25 秒。
- `audit:dither-legibility`（点阵：`--sizes=`、`--engines=chromium,webkit`）：22 个项目变成点之后还剩多少墨、深浅分不分得开、点和图像不像。两个浏览器内核都要跑：Safari 缩小图片的办法不同。
- 菜单在缩放途中的检查脚本不在仓库里，在 `~/Downloads/preview-bar-handoff/tools-2026-12-22/`：`navfold2.mjs`（选着每个词来回滚一遍，找碰在一起的和跳的）、`navrest.mjs`（停在缩小途中指、选、再滚 1px）、`headshots.mjs`（拍照）。用法写在每个文件的第一行，加 `FIXED=1` 让每一帧都算六十分之一秒，机器忙的时候结果才可比。
- `audit:dots`（点阵卡片的规则：`--only=scroll,return,moving,leave,bar,article,switch,close,hand,focus,booklet,category,faces,plates`、`--sizes=`、`--engines=`、`--trace=卡片名` 看它经过什么、`--self-test`）。改了卡片、header、项目条或小册子之后跑。
- 其他审计脚本：`audit:preview-handoff`（十三组，可用 `--only=`：lines, edges, seams, category, place, hover, push, switch, stack, close, drawer, snapshot, late；两三组可以同时跑）、`audit:responsive`（`--widths=`、`--details-only`、`--rules-only`、`--resize-only`，可并行）、`audit:playable`、`audit:print-*`。
- 用无头 Playwright 测，不要依赖隐藏的浏览器窗格。测打印项目要开真实显卡（`--enable-gpu --ignore-gpu-blocklist --use-angle=metal`），软件渲染会假性卡 2 秒。
- 钉住的元素用 `getClientRects()[0]` 读位置，不要用被缓存的 `getBoundingClientRect`。
- 改了作品图、纸张、灯光、相机或起始页后，重新运行 `scripts/capture-print-stills.mjs`。
- 给文章增加或替换图片、视频，或者换了卡片自己的图后，重新运行 `scripts/measure-article-media.mjs`。卡片图的比例也从这里来（12-23 起），没有它，慢网速下条会先量矮。
- 给 `youtubeEmbed(…, { still: true })` 的视频换了封面后，重新运行 `scripts/capture-video-stills.mjs`。
- 这几个旧审计在 `047ba53` 上就已经失败，描述的是更早的动效或页面结构，不代表新问题：`audit-drawer-switch`（旧的抽屉切换）。（`audit-event-performance` 12-29 起通过；`audit-cursor-compat` 12-30 起通过，期望的位置改成了现在的 100,100。）
- `audit-route-content <旧版地址> <新版地址>` 逐页比较内容。和 `047ba53` 比，只多了视频首帧和书的静态首帧，少了书的两张平面页（只在没有 WebGL 时才放）。
- 12-20 复核了三轮：六人（约 40 条）、三人（14 条）、两人（12 条）；新引入的全部修正，并用他们的脚本复测。最后一轮修正之后没有再请人复核，只跑了全部审计、22 个抽屉和随机操作。

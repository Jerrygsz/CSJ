# CSJ / 凡人·长生劫

## 发版
- 基准 `D:\GitHub\CSJ`（main↔GitHub↔Pages），`D:\Games\CSJ` 只读素材。流程：改码 → 同步 bump `index.html` 全部 `?v=` + `#ver` + `sw.js BUILD`（当前 `20261129J`，36×`?v=` + 1×`#ver` = 37 处）→ `CSJ_QA_PORT=8124 node qa/verify-all.mjs`（35 闸，6~11 分钟；8123 被常驻服务占用报 `EADDRINUSE`）→ commit → SSH push `git@github.com:Jerrygsz/CSJ.git main:main`（HTTPS schannel 必败；22 不通走 443）→ 等两段 Actions → 线上核验加 `?t=<ts>`。Bash cwd 不跨命令。本机无 `gh`。
- Pages Source=gh-pages/root：push 后 `Publish whitelist site to gh-pages` → `pages build and deployment` 两段 success 才生效，刚 push 完查会读到旧结果。只改 `qa/**`/文档不发布；Pages 未触发就用 `commit-tree` 造空提交推。
- 回滚锚点（`pre-X` = X 版之前那一版的提交）：`pre-20261129j=0884090`(I)、`i=99bad12`(H)、`h=058f7d7`(G)、`g=a0714b4`(F)、`f=6faa7ad`(E)、`e=a16e207`(D)；更早见 git log（`pre-storystage=3ed51ed`、`b=c860211`、`c=365a036`）。
- **LF 铁律**：源码只用 Edit；Python/sed/Write 回写会写 CRLF，造成假 M 与 `\n` 正则失效。发版前用 node 逐字节统计 `\r` 必须为 0（别用 `grep -c $'\r'`，`$(...)` 里会误报）。`fxpix.js` 尤其别 Edit。bump 用 node 读→`split/join`→`writeFileSync(utf8)`。Bash 内嵌 node 的 `\s` 会被 shell 吃掉，改临时 txt 或写 `\\s`。
- `scenery3` 版本自洽：所有 `?v=` 相等、总数 = `?v=` 条数 + `#ver` 1 条。`codex/mapCodex.json` 真源但不发布，改后重生 `js/mapCodex.js` → `node codex/build-journal.mjs`；动态加载文件须在 `build-site.mjs runtimeRefs()` 里字面量可见。

## 战斗核心
- 自动开火不许动（每帧 `fireWeapons()` + 大衍挂机 AI 是单手底线），只改过选靶 `pickTargetIn`。缺口刷怪 `spawnDirector`；`G.boss` 单槽、数值真源 `js/balance.js BOSS`；多 Boss 走带 `kit` 的精英进 `G.enemies`，只认 `e===G.boss` 触发主流程；逃亡图 `chaseBoss`+`G.chaseBossDone`。
- 唯一受击口 `hitPlayer(dmg,sk,src)`。try/catch 只在 `loop()`；800ms 看门狗、`_loopGen` 代际；禁 `|0`，用 `Math.floor(+x||0)`。
- 替代胜利 `mode:{kind,sec,tip,win,radius?}` → `G.modeRun` 秒推进；`hold/escape/survive/stealth/seal/forge/merge` 各图见 `qa`；`G.modeRun` 时 `updateTrial` 直接 return，`onBossDead` 只收战利品不结算。

## 掉宝 / 破境 / UI
- `lootReqBand(tier)` 唯一真源：人界小怪/精英 `0~startLevel+20`、首领 `startLevel-30~+20`；灵界 `lootMinReq()~startLevel+40`、仙界 `420~startLevel+40`，别再收窄。跨境界重要道具 `unique/noDrop`+地图 reward。第 32 闸。
- 破境题款 `#breakOmen` 独占 2.6 秒：`.bo-veil`+`body.break-omen-on` 同帧隐 `#game`/`#dialog`/HUD/横幅/飞鸽/版本号，人物取 `Sprites.hanli` 整数倍放大；洞府直冲纪年卡走第 4 参 `onFinish`。第 33 闸。
- 舞台 480×864；`--tap: calc(44px / var(--view-scale))` 保 44 物理 px；UI 只信 `getBoundingClientRect`。顶栏三条水墨横条全宽无边框、生命 11/煞气 8/修为 6px、无数字；`#stats` 四段靠左；`.top-tools{top:calc(-14px/var(--view-scale))}` 禁居中；coarse 命中补偿征用 `#pauseBtn::after,#autoBtn::before`，签身只能画在 `#pauseBtn::before/#autoBtn::after`。右竖排只留 `丹`+`护体`，右缘 4px，`q.offsetWidth` 已是逻辑 px 别再除 scale；鬼谷皮肤 `#parryBtn` 单独写 `background`。
- 境界只写大字：`curHudRealm()` 炼气→「炼气」，筑基起带初/中/后/大圆满；「灵石祭炼」在暂停面板。标记隐约：锁敌 .085；同伴/灵宠名字全隐、allyRing×.028、护体罩 .035、受击圈 .02（主角 .20 不动）。

## 存档 / 系统
- `writeSave` 不许空 catch；`SAVE_BAK`+`_savedRaw`（未变跳过、失败重试）+`noteSaveFail` 一次；清档连备份清且 `_savedRaw=null`；字段三处对称。旁路 `fanren_*` 只读别进 save。浮层 `.overlay`=30 / `#pause`=60 / `#saveIO`=62。
- 弹反数值 `js/parry.js`，逻辑 `game.js parry*`；guard 默认 `g_xt_ftd`；反震 = max(来袭×counter×倍率, maxhp×.075)/dmgMul()×连反 `{noVuln:true}`；`pr` 是副本必须写回 `G.parry`。护体 11 件 guard unique+noDrop 挂首通 reward。
- 节奏：教学战<30s、三选一 4 字、`INSIGHT_COOL=25` pending≤1、`DASH_EDGE_SEC=1.4`。剧情图补战斗 `m.trial:{...}`；教学三句只在 `m.id==='qixuan'` 播。
- 两本账：岁月纪现推不落档（207/507/1007/4007）；历练 `save.erosDays` 行为累加、本世清零。单炉 1 时辰、备丹半年（`beidanDone`）、冲关 `BREAK_CLOSE_DAYS={36:365,56:730,82:1095,112:2190}`；`erosReset()` 清本世账。境界压制 `PRESSURE={spd:.12,spdFloor:.70,cast:.20,castCap:1.60}` 单向，resetRun 清 `_press*`。
- 联机：`damageEnemy(...,opts.src)` 唯一判据（`coop.js onHit` 传 `src:'partner'`）；夹击/合击/同行纪/本命绝学 CD 见 game.js；`save.pets={id,lv,xp}[]`。掌天瓶 `QIAN_SEC=20`；`askStake` 用于五衰/竞拍/挡雷/易物；沙箱 `__CSJ_QA__:true`。

## StoryStage（主画布剧情层）
- `js/storyStage.js` 零依赖：`dialog` 冻结世界、`render()` 照常跑，透明画布叠 `#game`，写 `G.cam` 做 render-time override。命令 `weather/actor/say/walk/act/cam/wait/fade/zone/tone`；`zones[].block` 真挡（圆 vs AABB + 轴向滑行），`speed` 与 `weather.speed` 连乘。`draw()` 顺序必须 `drawZones → drawTone → drawProps → drawActors`。
- **通道与接线**：`scene:` 通道图（无 `intro` 字段）`CUTSCENE_SEEN` 里**不写**，`storySeen` 回落 `'scene:'+id`（guchuan/kuixing/haian）；`intro:` 通道图（带 `intro:'xxx'` 的 boss/combat 图）**要写** `CUTSCENE_SEEN[id]='intro:'+id`（zhuji/yanjia/jingu/guxiu/xutian）。新段只补三处：`CUTSCENE_SEEN`（仅 intro）+ `STORY_REPLAY_NAME` + `CUTSCENES`；剧目 id ≠ 地图 id 时才加 `STORY_REPLAY_MAP`。`stageIntro` 已通用。
- **竖向口径**：`sy = 378 + 局部 y`；dialog 框顶 `sy≈575`，人的脚必须落 `sy≈505`（614 会被框切掉）。
- **cam 换算（最易出画）**：`屏幕位 ≈ 世界x + 240 − dx`（`baseCam = origin − 240`）。新 zone 先代 dx 算，落 0~480 才进画。`side:true` 单屏开演 `cam.x = -240`。`dx ≥ 800` 红线在闸门里。收场直接 `fade` 黑场，别摇回空路。
- `walk` 只走 `speed×dur`（`speed:40,dur:1.5`=原地踏步；跨 200px 要 `speed:150`），起步按目标 x 定 `dir`。`act` 禁写 `p.atkAnim`，由 `drawAct()` 贴身画；`act hold:true` 只摆姿势 + `actor act:''` 清姿势。跌倒只播 `act fall` 不够，必须补 `actor rot`。
- 构图：对话框压扁贴下半部中间（15px 正文/min-height 40/padding-bottom 26%，480 宽≈125px；has-choices 32%）+ `FRAME_LIFT=72` 镜头上抬（只动 applyCam 的 cam.y）；广场类 zone h≥900 防露底。`body.story-stage-on` 隐战斗 HUD 只留跳过。
- 剧情图接战：段定义加 `battleScenery:true`，`StoryStage.drawBattleScene(ctx,mapId)` 画进主画布世界层（`battleOrigin` 在 start 记原点），game.js 在 `G.trial` 时于 terrainPat 后调用。
- 洞府回顾：`replayStoryLive()` 分流（真实玩家 `StoryStage.replay()`，QA/webdriver 走旧 `Cutscene.replay`）；`replayStoryFromCave()` 临时切 `G.map`+`resetRun()`，不写 `seen`、不加岁月、不领奖。跳过按钮 `#storyStageSkipBtn` 挂 body、`fixed;z-index:9999`、`placeSkip()` 按 stage rect 换算 `right:14/top:96`。`StoryStage.stop()` 才无副作用收层；`storyStageSkip()` 首进写 `seen`，`clearProgress()` 不清 `seen`。
- `next()` 用一次性 `nextQueued`；`skip` 跳整段。`zone` 步开关：`lit/show/a/b/broken/glow`（**`glow` 要手写进 handler**，漏了霞光全程失踪）。
- **实拍机位（shot-storykit）**：label 必须逐字等于 `steps[].label`，缩写一律 MISS；**别写目标那一拍**——`skipStory` 会连带跑掉后面几步，写目标反而拍到它的下一拍（fade/cam 过渡、半黑）。提前一两拍，或在目标处插 `{t:'wait',dur:1.2}` 当停留点（零时长 `zone` 步一闪就过）。按 `st.step-1>=tIdx` 判定。`ONLY=xt-` 只拍某几张。

## 地形 / 精灵坑（实拍验证过）
- 通用：道具/家具 `y` 是**顶边**（`y=-330` 读成悬空高窗）；`pillar` 是填色椭圆，廊柱必须 `post`；浅盘+深壶缩到十几像素读成「眼镜」，深木盘+浅青瓷壶才数得出；巷子要横向才夹得出；`shed` h 压到 70~80 才是「檐」；摊桌用 `table` 别用 `stall`；`stoneblock` 是张铁练功石。
- 光：一律 `lighter` 叠加（alpha 才是加多少光），**每层都乘 `lit`**，光柱高度跟 `pow(lit,1.6)`。椭圆+圆形径向渐变出**同心灰环** → `translate + scale(1, ry/rx)` 再画正圆。户外只铺地面不铺天，上半屏是宣纸底 → 补 `sea`（horizon 抬够高只取天）。
- `sea`：海靠**透视**认出来，浪线越靠下越长越粗间距越大（等长等距=斑马线）。`cliffedge`：崖顶就是地面、远沿参差+亮暗双边，**崖壁不画**。`boat`：**绝不画桅杆帆**（原著「无桅无帆」），船尾平尾封板。`boulder` 不描整圈边，靠落地影+下缘天光回边。`sunhole` 洞缘别摆成等距一圈（读成齿轮）。
- `tribulation`：摆太高（y=-760）乌云顶出画（sy 只到 -454），云底落 sy≈-120~90；五色霞光别用 `lighter`（糊成白团），source-over+饱和色+扇形排开。`wardome`：极淡填充+上缘实下缘虚亮边+`P.clock` 扫描弧+**罩底落脚亮斑**；五色别从罩心铺扇形，只画近罩缘环形带。`rampart.gate` 门洞暖光要铺到拱顶。
- `cavern`/`cavefloor`/`stalactite`/`array`/`skylight`+`tone:'cave'`：洞腔顶别给每段轮廓压朝内黑三角（26 段连成齿轮），用微起伏轮廓+厚暗边+大岩檐。
- `sealpillar`：**按 lit 绕柱底旋转放倒**（`translate(spX,spBot); rotate(-lit*PI*0.47)`），柱宽别过 60。`pitfall`：椭圆黑洞径向渐变+洞沿翻土亮环+5 级石阶，`lit` 卡 0/1。
- `skeleton`：必须读成**人形骨架**——头 `w*0.105`、肋骨成笼（4 根向右弯弧）、骨盆收腰、两腿带膝弯、六关节球；头比躯干大+脊椎成珠链+单腿 → 读成「蜗牛」。w≈110/h≈68。`qixialian`：三层花瓣（外 4 青张/中 3 黄半开/内 3 红直立），各层出发点抬高防「同点放射=烟花」；三片各朝一方读成「彩色饺子」，w≈70/h≈76，底下铺白乳石池。`silverball`：噬金虫银球 lit 0 聚团→1 炸银点。
- `house` 支持 `fill`/`roof`/门洞/小窗（半透明暗块排一排糊成灰墙）；`mist` 支持 `tint`+`a`；`banner` 支持 `dark`/`broken`（只降旗读成「降旗」，杆中段斜折才读得出败）；`order` 支持 `tint`。**数组顺序就是绘制顺序**（`mist` 必须排在 `house` 前）。
- `opaque:'#色'` 时 `draw()` 先铺底色把底下战斗地图（含灵草标签、掉落飘字）整片盖掉，`start()` 里 `g.texts.length=0`；默认透明。
- **虚天殿五件**：`skyhall` 殿高按 `z.h` 百分比推会飞出画 → `shPH=z.h*0.86` 逐层切、殿身砌到最上层檐下（`shWallTop=shPalTop+shEaveH*0.18`），只砌到第一层檐下=「三个白碟叠着飘」；银字要配深色匾额+金线框；壁柱只画 `shBodyTop` 以下。`jadecorr` 洞口 `topFrac:0.10`/`botFrac:0.54`（0.22 人站在洞口悬空）。`jadehall` 拆三条线（柱脚 `baseFrac`/远壁 `floorFrac`/`jhBot=y+z.h`），地面铺到 `z.h` 底否则断在半空。`jadedoor` 门洞用渐变（`jdHole`）+门槛，纯黑一块读成「贴了张黑纸」。`canyon` 加 `horizon:0.42` 压低谷口（0.30 读成一片泥地），谷底单压一条更亮的路+左右山脊受光亮边（左霜白/右赤红）。`paved` 的 `jade` 横缝按透视递增（`jAcc*=1.22`），等距方格读成棋盘。

- **外星海八件**（480 宽画幅上翻车，两轮修完）：`reef` 磷火取点用岸线 `rfTop` 不用 `rfB`（否则落到石滩上）；必须给横向浪线（只有渐变=塑料板）；石滩纯黑读成「没画完」、块面又读成水渍 → 只留碎石+湿痕+岸脚带受光顶面的石头；深色椭圆+亮弧=水洼。`pearlcorr` 洞口中轴必须落在 cam 的画面中心（band 收到一屏 480、`x=560`、`mouth 0.24`），否则读成「右边一面墙」；珍珠按壁面坐标（深度 f×宽 u×高 v）取点，直接加世界偏移会弹到壁外连成两道弧；壁必须比洞口暗（浅灰墙=贴了珍珠的灰板）；**右壁近/远边写反**会翻面漏黑三角；黑壁的纯黑石缝等于没画。`coralhall` 珊瑚要成丛（6 丛×4~7 枝、基部粗顶端分叉），等距长满=红芦苇；鼎要三足+双耳+口沿；玉桌要 7px 厚+桌牙+四腿+落影（3px 白线=长凳）；上半屏补石穹。`forge` 石台必须有顶面+前壁（只画前壁=竖灰板）；台占满整幅会挡住拱门；门宽高比 2:1；火舌别等距、别无脑拔高。`bones` 指骨全部从腕点张开成扇面（垂直挂下来=伞骨），尺寸按「丈许≈人高两倍」~100px，断翅补毛刺。密室别借 `wall`/`rockfloor`/`bed`（=柴房）：`jadecell` 麻点必须散列（线性取模连成斜线=一串珠子）、`jadefloor` 只给横缝、`jadetai` 是台不是床。`wardome five` 两层同一拍落。**演员 y 就是脚底基线**（`sy=378+y`），给 0~8 就是飘半空（已加 `y≥90` 断言）。**机位尾段**：最后几拍 skip 会冲到收场黑场，收口机位提前到倒数第 6 拍之前。

## 闸门
- 35 闸 `qa/verify-all.mjs`（6~7 分钟），尾部看汇总；`verify-breakscene.mjs` 不在清单且基线 15 红，别当回归。偶发红先单独复跑定罪（batch5/save-durability/guard-atlas 有过并行竞争）。
- `verify-storystage.mjs`（现 522 项）：canon 必须含 `/原著|第一卷|第二卷/`；**每段必须同时有 `block:true` 区与 `speed` 区**；新段断言写 `else if (id === 'xxx')` 分支。
- `verify-cutscene-qixuan.mjs`（64 断言，现 26 段）守回顾列表——**加段要同改 `ids.length`、`rows.length`、`rows[N].id/nm/meta`、`/N 段/`、`reviewEnd.rows`、`reviewInk.rows`、断言 50 的地图清单**，漏一处红一条。`verify-ren-roster.mjs`（30 项）守 `REN_NAMES`+分批 `slice`+`probe.count===84`（67 具名+17 路人）+84 张非空白。
- 回顾序号 `CN` 必须写到「贰拾陆」（现 26 段）：过十后只写「拾」，第 11 段起会突然变阿拉伯数字。

## 角色库（剧情动画素材）
- `js/sprites.js` `REN`(67)+`CROWD`(17)=84，挂 `window.REN_ROSTER/CROWD_ROSTER/REN_SPRITES/CROWD_SPRITES`；新增只 `DEFS.push`，`map` 在文件后面才定义（TDZ）。具名进 REN，路人进 CROWD，妖兽（`xueyuzhizhu`）放 DEFS 顶层不计数。
- 考据真源 `D:\Games\CSJ\raw\凡人修仙传.txt` + `D:\GitHub\CSJ\codex\novel-index.json`。口径：厉飞雨非飞羽、墨大夫=墨居仁鬼手、曲魂=张铁尸身、孙二狗在嘉元城、王侠/乌龙/马亮无此人、刘靖是黄枫谷(ch313)勿混入、马容/马荣同一人、张仙师=金光上人。
- 路人靠头肩剪影分（头巾/草帽/斗笠/方巾/光头/面甲/扁担/赤膊/矮个），不能只换袍色。宽肩壮汉（宋蒙/黑熊/欧阳飞天）靠胡须或领型分开；沈重山袍色提亮一档；欧阳飞天＝虬髯盖满下半脸。
- 批次：七玄门后期 12（ch29–99）、嘉元城 4（ch100–118）、潇湘院/独霸山庄 6+2（ch119–126）、黄枫谷 2（ch149–152）、叶师叔（ch144–145）、陈胖子（ch272）、燕铃（ch247）、王长青/顾东主（ch365）、金青（ch416）、虚天殿 3 位 jiyin/qingyi/xinggong（ch431–436）、外星海 3 位 fengxi/wujiao/guiyao（ch542–547）。

## 剧情段清单（共 26 段）
- 顺序即回顾列表：qixuan、houshan、mishi、chuisui、wagang、tainan、jiayuan、mofu、xiaoxiang、duba、yaoyuan、yaopu、huangfeng、zhangtie、heixiang、yelang、xuesestory、zhuji、yanjia、jingu、guchuan、kuixing、haian、guxiu、xutian、waihai。
- 链式：`jiayuan → mofu → xiaoxiang`（进图一次演完）；`duba → wagang → tainan`（duba 是 ch126 回述，canon 注明「回述，不是实时」）。
- 易错点：`yaopu` 用 `opaque:true` 铺底；`haian` 结丹成功的是**曲魂**（血凝五行丹结煞丹），韩立承认结丹无望；`guxiu` intro **只演到绿影窜出**，夺舍曲魂与锦帕残图留 outro；`xutian` intro **收在「踏进熔岩路」**，玄骨散/乾蓝冰焰裹鼎/四家争鼎/遇元瑶全留 `xutian_out`（闸门硬断言 `!/玄骨散|乾蓝冰焰|元瑶/`）。
- 待补（intro 仍纯文字，下一段 **bianjie**）：bianjie、yinluo、kunwu、zhenmo、liudao、linghuang、zhandacheng、baiguang、yuyang_dou、lingyan、tiangui。

# 第121轮：Boss 战法档案与个体细化（AE 版 · v20261219E）

## 为什么做

81 只主线 Boss 的招式表（`js/bosskit.js` / `js/arts.js`）已经把「出手」分开了，但打法与奖励仍是一个模子：
躲预警 → 破罩 → 集火，打完只掉灵石与随机材料。这一轮给每只主线 Boss 补上**不一样的攻法、攻略提示、彩头条件与个体参数**，全部数据驱动，并在引擎里真消费。

## 数据层（新增两文件）

- `js/bossplan.js`
  - `window.BOSS_PLAN_RULES`：8 种攻法规则（见下表）
  - `window.BOSS_PLAN`：81 条主线 Boss，每条 `{ r, g, b, loot }`
    - `r` 规则键；`g` 一句话攻略（血条下常驻）
    - `b` 彩头：`c` 达成条件（`noHit` 全程未掉血 / `fast sec` 秒内击破 / `interrupt n` 断招 / `parry n` 弹反 / `break n` 破罩 / `clear` 击破时无存活爪牙 / `clean pct` 击破时气血 ≥ pct%）、`l` 彩头名、`st` 灵石、`mat: [素材id, 数量]`
    - `loot` 保底战利品池（Boss 倒时必掉 3 份，只许本图 `mats`）
- `js/bossdetail.js`
  - `window.BOSS_DETAIL`：81 条 `{ k, d, s, t }`
    - `k` 个体参数覆盖（与规则默认至少差两项，闸门守范围与键合法）
    - `d` 攻法细节（必须点出它自己的招式名）
    - `s` 恰三步攻略
    - `t` 彩头条件人话（含秒数 / 次数 / 百分比）

### 八种规则

| 规则 | 名 | 实际效果（引擎消费） |
| --- | --- | --- |
| standard | 看招 | 无附加规则；弹反成功能开 `openSec` 秒小破绽（`open` 加成） |
| armor | 铁壁 | 未露破绽只吃 `keep` 伤；破罩 / 弹反 / 断招 / 孤立 / 现形窗口吃满并乘 `open` |
| interrupt | 蓄势 | 领招（光柱/横扫/爆发/落雨/困阵/地刺/贯刺）前摇 +`teleAdd` 并标「可断」；前摇内被打够 `needPct` 血或被打出硬直 → 断招：招废 + 硬直 `stun` 秒 + 开破绽 |
| bond | 羁绊 | 它召的爪牙（`e.summonedBy === b._id`）还在时本体乘 `keep` 且按 `regenPct` 回气；爪牙首次被清光 → 孤立破绽 `openSec` 秒 |
| wardregen | 回光 | 护罩每 `every` 秒回充 `maxhp * regenPct`；破罩后 `lockSec` 秒不回充（六秒满伤窗仍在） |
| rage | 狂性 | 开战 `at` 秒后每 `step` 秒叠一档：伤害 +`dmg`、移速 +`spd`，至多 `max` 档（二阶段周期乘 `p2`） |
| thorns | 反噬 | 每 `every` 秒起 `dur` 秒护体反噬（身周泛橙）；此间打它按落地伤害 `pct` 反震玩家（`noVuln` 弹反反震不触发） |
| swift | 遁影 | 每 `every` 秒遁到玩家附近 `dist` 并留影，落地现形 `vuln` 秒（开破绽 `open` 加成） |

规则分布：standard 2 / armor 13 / interrupt 17 / bond 12 / wardregen 10 / rage 8 / thorns 11 / swift 8。
彩头条件分布：noHit 14 / fast 16 / clean 18 / parry 13 / break 11 / interrupt 5 / clear 4。

## 引擎消费（`js/game.js`，AE 版新增）

- `spawnBossFrom`：只给主线 Boss 挂 `b.plan`、`b.planRule`（规则默认合并 `BOSS_DETAIL.k`）、`b.planTicks`、`b.pstat`；`isExtra` 续战 / coBoss / 追兵不挂。
- `damageEnemy`：罩结算之后乘破绽 `openMul` / 铁壁与羁绊 `keep`；蓄势累计前摇伤害并在够血或硬直时 `bossPlanBreakCast`；反噬窗口把落地伤害按 `pct` 经 `hitPlayer` 反震玩家；破罩时记 `pstat.break`，铁壁开破绽，回光写 `wardLock`。
- `hitPlayer`：弹反 tap 命中 Boss 时记 `pstat.parry` 并开破绽（若是「可断」领招则直接断招）；玩家实际掉血时置 `pstat.hit`。
- `updateBossKit`：蓄势领招 `tele += teleAdd`，`pending.inter = true`，飘字标「可断」。
- `updateBoss`：开头 `bossPlanTick(b, dt)` 计时狂性 / 反噬 / 遁影 / 回光 / 羁绊，速度出口乘 `bossPlanSpdMul`。
- `bShot` / `bossDmgOf`：伤害出口乘 `bossPlanDmgMul`（狂性），不改 `b.dmg` / `b.maxhp` / `b.spd` 本体。
- `summonAt`：召出的爪牙打 `summonedBy`；羁绊规则的召唤上限只数自己的爪牙（否则图上同型小怪会把它卡成空条款）。
- `onBossDead`：主将倒下先 `bossPlanOnDead` 结算彩头条件并必掉 3 份 `plan.loot`。
- `finishMap` / `renderVictoryLoot`：首通达成彩头 → 记 `save.bossBadges[图id]`（每图只领一次），灵石与素材真入账，结算面板写「破法 · 彩头名」；重打再达成只标已领过、不重复发。
- `defaultSave` / `loadSave`：新增 `bossBadges` 并逐条清洗（存档对称闸门通过）。
- HUD：`index.html` `#bosswrap` 内新增 `#bosstip`，CSS 加样式与鬼谷墨皮适配；每帧显示 `【规则名】攻略 g + 三步攻略 s`。
- 脚本顺序：`index.html` 在 `bosskit.js` 后、`game.js` 前加载 `bossplan.js` 与 `bossdetail.js`。

## 闸门

- 新增 `qa/verify-boss-plan.mjs`：静态接线 + 浏览器内 81 图数据全量校验（规则/攻略/彩头/素材本图/个体参数范围与差异/细节含招式/三步/数值/字符集）+ 实机八规则逐条验证（铁壁比值、狂性叠档封顶、回光锁期、反噬反伤与 noVuln、羁绊孤立、蓄势断招、遁影现形、HUD 攻略条、首通彩头入账/重打不重复/读档回读）。
- 已登记 `qa/verify-all.mjs`（38 → 39 脚本）。

## 版本

- `20261219D` → `20261219E`：`index.html` 39 处 `?v=` + `sw.js` `BUILD`。

---

## AF 版（v20261219F，全 Boss 覆盖）—— 非主线 49 位强敌入档 + 多实体消费 + 多彩头分账

AE 版只覆盖 81 只主线 Boss；extraBoss / coBoss / outroBoss / chaseBoss 四类非主线强敌此前仍无攻法规则与彩头。AF 版把它们全部补齐，并让引擎对每一只挂 `plan` 的实体都真实消费规则。

### 盘点口径（全量 133 位 / 130 个名字，另 3 重名复用）

| 角色 | 数量 | 说明 | 彩头 key |
| --- | --- | --- | --- |
| main | 81 | 主线 `m.boss` 且有 combat/boss 战 | `save.bossBadges[图id]` |
| extra | 21 | `extraBoss` 续战（18 图），另有重名复用 | `save.bossBadges[图id#名]` |
| extra(outro) | 1 | `outroBoss` 收场追袭（yanjia 王蝉·血云追袭） | `save.bossBadges[图id#名]` |
| co | 26 | `coBoss` 同场强敌（12 图，`G.enemies` 精英位） | `save.bossBadges[图id#名]` |
| chase | 4 | `chaseBoss` 追兵强敌（2 图，`G.enemies` 精英位） | `save.bossBadges[图id#名]` |

- 新增 49 个名字条目（extra 20 + co 24 + outro 1 + chase 4；万天明 / 陇家老祖 / 天外魔君·化身 3 个名字复用主线档案，按各自图与角色沿用规则与彩头）。
- 数据同上分层：`js/bossplan.js` 追加 49 条 `BOSS_PLAN`（130 条）、`js/bossdetail.js` 追加 49 条 `BOSS_DETAIL`（130 条）；每实体仍须 `k` 差≥2 项、`d` 含自己招式名、`s` 恰三步、`t` 含条件数值。
- 预校验 0 问题：interrupt 必须领招、bond/clear 必须召群、co/chase 不吃 bond/clear（无召唤/清场语义）。

### 新 49 条规则分布

rage 7 / armor 8 / interrupt 10 / swift 11 / thorns 6 / wardregen 5 / standard 2。

### 引擎消费（`js/game.js`）

- **统一挂载 `attachBossPlan(e, name, role)`**：合并 `BOSS_PLAN_RULES[r]` + `BOSS_DETAIL[name].k` → `e.plan/planRule/planRole/planTicks/pstat`。`spawnBossFrom`（主线 / extra 续战 / outro 追袭，`G.boss` 槽）与 `spawnCoList`（co 同场 / chase 追兵，`G.enemies` 精英位）共用；co/chase 挂载成功飘「【tag】名分」。
- **每实体消费**：`damageEnemy` 去 `e === G.boss` 特判，改判 `e.plan && e.planRule`（破绽 `openMul` / 铁壁与羁绊 `keep` / 蓄势累计前摇伤害→断招 / 反噬反震 / 破罩记 `break`、开破绽、写 `wardLock`）；`hitPlayer` 弹反改判 `pr.src.plan && pr.src.planRule`；`bossPlanMarkHit` 同时记主线与出手者；`updateEnemies` 精英路径调 `bossPlanTick(e, dt)`（召唤/追兵也吃狂性/反噬/遁影/回光等）；`killEnemy` 对 `e !== G.boss && e.plan` 调 `bossPlanOnDead(e)`。
- **多彩头账本 `G.badgeList`**：`bossPlanOnDead` 生成 badge 带 `role` 与 `key`（主线=`图id`，其余=`图id#名`），保底掉落主线/extra/outro 3 份、co/chase 2 份，`push` 到 `G.badgeList` 并设 `G.badgePending`。`finishMap` 遍历 `G.badgeList` 按 key 首通入账 `save.bossBadges[key]={l,st,mat,n,at}`（`first && ok`）；`renderVictoryLoot` 逐条显示「破法 · 彩头名（Boss名）」/已领过/未成可再试。`resetRun` 与主线 `spawnBossFrom` 清空 `badgeList`；`showVictory` 只清 `badgePending`（保留供重打读）。
- **HUD 攻略条**：主线 `tip` 末尾追加「同场：名【tag】 · …」（最多 3 只带 `plan` 的 `coBoss`）。
- **`__FR` 新探针**：`badgeList()`、`coPlans()`、`hitCo(name,dmg,opts)`、`killCo(name)`、`spawnPlanBoss(cfg, role)`。

### 闸门

- `qa/verify-boss-plan.mjs` 34 → **54 项**：数据段全名单 `roster 133 / uniq 130 / detailN 133 / totalPlan,totalDetail 130`、`roleCount 81/21/26/1/4`、每实体规则可行性、同名跨角色素材取并集 `matsByName`；实机新增 extraBoss（houshan 狼妖→山贼头目狂性叠档、主/副彩头双入账）、coBoss（xutian 蛮胡子 armor 比值、万天明 interrupt、HUD 同场、死亡掉 2 份、`xutian#蛮胡子` 入账）、outroBoss（yanjia 血云追袭 rage）、chaseBoss（huanglong 仲神师·化身甲 swift 遁影现形）。
- `verify-all.mjs` `boss-plan` 描述改 AF 全量口径，仍 **39 闸**。
- 全量回归 39 闸 **39 绿 / 0 红**；`verify-ver` 5/0（`#ver=v20261219F`、`src.v=20261219F`）。

### 版本

- `20261219E` → `20261219F`：`index.html` 39 处 `?v=` + `sw.js` `BUILD`。

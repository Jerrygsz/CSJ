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

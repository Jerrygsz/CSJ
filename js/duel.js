/* =========================================================================
 * js/duel.js — 对决节奏「四色语法」数据层（P1 + P2 小怪红招 / 连段 / 名额 / 换牌 + P3 自动侧身 + P4 三轮导演 / 逐图调平 + 第134轮 大衍自动应对 + 第135轮 红闪蓝弹黑躲 / 慢动作反应窗 / 连按惩罚与武技硬挡 + 第137轮 敌人战斗逻辑与积极性）
 * -------------------------------------------------------------------------
 * 口径（2026-12-29 方案定稿）：
 *   敌人四色：白 = 普攻 / 蓝 = 重招（弹反）/ 红 = 必杀（只能闪·看破）/
 *             黑 = 全力一击（Boss 专属，格挡清煞气）
 *   主角三键：点「护」= 弹蓝 / 闪身 = 看破红 / 长按「护」= 应急架势；
 *             白招由自动侧身处理；普攻、连段、绝技、服丹全自动。
 *   第135轮 135-B：红 / 蓝 / 黑「将要命中」前 lead 0.28s 触发慢动作（k=0.40 · 真实 ≤0.75s · 冷却 1.5s）。
 *   第135轮 135-C：连按惩罚（0.40s 内再按「护」→ 点按窗口缩成 1/3）；黑光「特定武技可硬挡」（护体类功法在身 → 硬防不再清零煞气、破防 0.6 / 1.0s）。
 *   第136轮 转正：正式页面默认开启（game.js DUEL_FLAG，不需要 ?duel=1）；?duel=0 回退旧节奏；?test=1 闸门旧基线仍走旧节奏。
 *   第137轮 敌人战斗逻辑与积极性（参考影之刃零）：主攻小怪主动白招突刺、Boss/精英「压力值」(-100~100)
 *         调节出招节奏、被成功应对后概率「变招复读」。
 *   第138轮 小怪不再轮换名额：近战一起压上（碰撞 + 白招突刺），远程在外围环带游弋放远程招。
 *
 * 本文件只做数据 + 纯函数：
 *   · 只读 window.BOSS_KITS / BOSS_KIT_MORE / BOSS_KIT_KIND /
 *     ELITE_KITS / ELITE_NAMED / ELITE_FAMILY_RULES / TRASH_ARTS
 *   · 不改这些表、不碰 runtime 状态、不引 DOM、不注册事件
 *   · 结果按 kit 缓存（同一张招式表只算一次）
 *
 * 接入（P1 起由 game.js 消费）：
 *   DUEL.marksFor(bossName, kind)  → 该 Boss 的招式着色 + 连段模板 + 黑光 + 二阶段换牌（_p2）
 *   DUEL.eliteMarks(eliteName)     → 精英（先按名，再按族，兜底护卫族）
 *   DUEL.trashColor(trashType)     → 小怪颜色（白 / 红）
 *   DUEL.TRASH                     → 小怪红招参数（P2：读条 / 伤害 / 突进 / 全局间隔）
 *   DUEL.NUM / DUEL.TOKENS / DUEL.SEQ → 数值与调度（连段 / 名额 / 换牌 / 削罩）
 *   DUEL.AUTO                      → 主角自动化：P3 白招自动侧身（只认白，红蓝黑永不自动闪）
 *   DUEL.NUM.auto                  → 第134轮：大衍挂机自动应对红 / 蓝 / 黑光，收益按 rewardMul = 1/5 折算
 *   DUEL.ROUND                     → P4 三轮导演：R1 试手 → R2 加压 → 静场 → R3 首领（倍率 / 间隔 / 补怪 / 奖励）
 *   DUEL.AI                        → 第137/138轮：敌人战斗逻辑与积极性（远程游弋环带 / 主攻白招突刺 / 压力值 / 变招复读）
 *   DUEL.audit()                   → 自检（每只有红、模板合法、黑只从多余的红里出、导演数值合法）
 * ========================================================================= */
window.DUEL = (function () {
  'use strict';

  const VERSION = 'duel-20261229L';

  // —— 0. 四色语义（第135轮校正：红闪 · 蓝弹 · 黑躲）——
  // act: auto 自动处理 / tap 点按「护」 / dash 闪身
  const COLORS = {
    white: { key: 'white', label: '白', name: '普攻', act: 'auto', hint: '自动侧身；长按护也能挡' },
    blue:  { key: 'blue',  label: '蓝', name: '重招', act: 'tap',  hint: '点按「护」弹反：鬼步反击 + 削罩 / 破绽', slowHint: '蓝 · 弹反' },
    red:   { key: 'red',   label: '红', name: '必杀', act: 'dash', hint: '只能闪身看破：鬼步绕后 + 反击', slowHint: '红 · 只能闪' },
    black: { key: 'black', label: '黑', name: '全力', act: 'dash', hint: '只能闪：硬防会清空煞气并破防', slowHint: '黑 · 全力 · 闪' }
  };

  // —— 1. 招生规则（阈值优先，再保底）——
  const RULES = {
    redK: 0.85,           // k ≥ 此值 → 红
    heavyK: 0.65,         // 重型 fx 且 k ≥ 此值 → 红
    blueK: 0.55,          // k ≥ 此值 → 蓝
    kDefault: 0.5,        // 招式没写 k 时引擎按 0.5（updateBossKit 同口径）
    teleDefault: 0.5,
    heavyFx: { beam: 1, pillar: 1, sweep: 1, spike: 1, nova: 1, palm: 1, trap: 1, rain: 1 },
    hardAux: { heal: 1, summon: 1, blink: 1 },   // 永不着色、永不进连段末段
    ctrlFx:  { chill: 1, pull: 1 },              // 控制招：可蓝，不红
    tele: {
      redMin: 0.80,       // 红招前摇底线（不够由引擎补齐）
      blueMin: 0.55       // 蓝招前摇底线
    }
  };

  // —— 2. 手工覆盖（按招名；同招跨表一起改）——
  // 只收「自动规则分错、或该招天生该降一档」的：
  //   这几条是控制类（蛛丝 / 梦魇 / 封域 / 漩涡），按伤害阈值会被判红，
  //   它们在玩家体感上是「蓝」（可以弹、弹了有收益），不是「必闪」。
  const OVERRIDE = {
    '蛛丝缠身': 'blue',
    '梦魇缠身': 'blue',
    '魇域封锁': 'blue',
    '吞天漩涡': 'blue'
  };

  // —— 3. 黑光手工表（按 Boss 名 / 招名）——
  // 默认规则：一只 Boss 有 ≥2 条红时，k 最大的那条红升为「黑」（其余红保留）。
  // 表里写 = 强制该招为黑（需该 kit 还有别的红，否则会没红，audit 会拦）。
  const BLACK = {
    // '墨大夫': '神识夺舍',
  };

  // —— 4. 小怪红名单（10/50 = 20%，带前摇的冲撞 / 突进 / 远射）——
  const TRASH_RED = {
    boar: 1,        // 蛮兽冲撞（charge）
    assassin: 1,    // 淬毒匕首（dash）
    guiling: 1,     // 阴煞掌（dash）
    shixiao: 1,     // 尸爪噬血（dash）
    kui2: 1,        // 灵光炮（cast）
    dujiao: 1,      // 蛟毒喷吐（cast）
    yuyao: 1,       // 婴鲤吐珠（cast）
    xj_tianwei: 1,  // 仙阶·天威（cast）
    lh_tiangui: 1,  // 灵寰·天鬼（cast）
    jy_xiushi: 1    // 九幽·修士（cast）
  };

  // —— 5. 连段模板参数 ——
  // 每张模板 = lead（白招，可空）+ coda（末段：红 / 蓝）。
  // lead 为空时引擎用「贴身普攻」补位（不进招式表、不发光）。
  const SEQ = {
    boss:  { max: 4, leadMax: 2, cdRed: 2.0, cdBlue: 2.4 },
    elite: { max: 2, leadMax: 1, cdRed: 2.6, cdBlue: 3.0 },
    stepGap: { min: 0.32, max: 0.50 },   // 连段两段之间的停顿（前一段落地 → 下一段起手）
    firstCd: { min: 0.9, max: 1.8 },     // 进场后第一套的等待
    blackCd: { min: 9.0, max: 14.0 }     // 黑光独立起手间隔（不排队，插在两套之间；二阶段 ×0.72）
  };

  // —— 6. 令牌与名额（调度）——
  const TOKENS = {
    redMax: 1,                    // 全场同时最多 1 个红招读条
    redInterval: { boss: { min: 12, max: 15 }, boss2: { min: 9, max: 11 } },
    redFrontR: 150,               // 红招者先被拉到镜头内 150px 再读条
    hoverR: 180                   // 外围参考圈（远程小怪游弋环带以它为准）
  };

  // —— 6b. 第137/138轮：敌人战斗逻辑与积极性（参考影之刃零）——
  // 第137轮：普通杂兵主动出手（白招 · 可侧身 / 可格挡），Boss / 精英受「压力值」调节积极性 ——
  // 玩家挨打 / 被破防 → 压力升 → 出招更密更快；玩家连续完美应对 → 压力降 → 稍稍收敛；
  // 玩家成功应对后敌人还可能「复读」一次变招（提前接上下一套）。
  // 第138轮：小怪不轮换（不设进攻名额）—— 近战一起压上碰撞玩家，远程在玩家外围环带游弋放远程招。
  const AI = {
    ranged: {
      ring: 195,                      // 远程小怪游弋的目标半径（px，围绕玩家）
      band: 45,                       // 环带半宽：ring ± band（150–240）
      orbit: 0.30,                    // 绕行角速度（rad/s）
      kite: 1.15,                     // 被贴身时后撤的移速倍率
      minSpd: 48                      // 游弋保底移速（原 spd 太慢的远程也转得起来）
    },
    strike: {
      cd: { min: 1.8, max: 3.0 },     // 同一只两次主动普攻之间
      wind: 0.30,                     // 前摇（白 · 可读）
      lunge: 0.16,                    // 突进时长
      speed: 520,                     // 突进速度（px/s）
      reach: 92,                      // 起手距离（px）
      backoff: 0.55                   // 收招后的停顿
    },
    heat: {
      min: -100, max: 100,            // 压力值区间（影之刃零解包口径 -100~100）
      decay: 3,                       // 每秒向 0 回落
      ev: { kanpo: -8, parry: -12, dodge: -5, guard: 2, hurt: 30, break: 40 },
      k: 0.25,                        // 积极性系数 k = 1 + k × heat/100 → 0.75 ~ 1.25
      repeat: { chance: 0.35, cdMul: 0.55 }   // 被成功应对后「变招复读」的概率与下一套冷却倍率
    }
  };

  // —— 7. 数值（方案 §4，首版）——
  const NUM = {
    hp:  { trash: 3.5, elite: 2.2, boss: 1.7 },
    dmg: { trash: 0.45, elite: 0.45, boss: 0.45 },   // 白招 / 普攻
    red: {
      pctMin: 0.22, pctMax: 0.38, pctCap: 0.40,      // 未应对按玩家最大气血
      teleMin: 0.80,
      guardDmgPct: 0.60, guardShaPct: 0.30           // 长按护硬接：吃六成 + 掉三成煞气
    },
    blue: { teleMin: 0.55, wardCost: 0.04 },   // 蓝招前摇底线；出蓝自扣罩 4%（越凶越虚）
    parry: {
      wardCut: 0.18,        // 弹反蓝招：额外削罩 18%（占当时罩的比例）
      shaBack: 18,          // 沿用 parry JUICE.shaBack
      vulnSec: 2.4          // 沿用 JUICE.vulnSec
    },
    dodge: {
      strictSec: 0.30,      // 闪身无敌 0.30s 内吃住攻击 = 完美闪身（现有 DASH_IV）
      shaBack: 12,
      wardCut: 0.22,        // 看破削罩
      vulnSec: 3.5,
      backOff: 45,          // 绕后落点：敌人背后 45px
      resetCdOnRed: 1       // 红招读条开始清零闪身 CD（每张红招一次）
    },
    black: {
      dmgPct: 0.50,         // 硬接黑光：吃五成气血
      guardShaPct: 0.60,    // 长按护硬接：煞气掉六成
      guardDmgPct: 0.50,
      wardCost: 0.10        // 出黑自扣罩 10%
    },
    break: { stun: 1.2, vulnSec: 6, vulnMul: 1.35 },  // 破罩：沿用 WARD_SEC 6s / WARD_VULN 1.35
    phase2: { at: 0.50, cdMul: 0.72 },
    // 大衍挂机自动应对（第134轮）：红 / 黑 → 自动闪身看破；蓝 → 自动点按弹反。
    // 收益 = 手动 × rewardMul（1/5）：破绽时长 / 削罩 / 回煞 / 反震 / 引气 / 锋芒 全部按 0.2 折算；
    // 闪身仍吃 2.5s 冷却、弹反仍吃载体 tap 与状态机（冷却没好就照常吃招）。手动（未开挂机）恒为 1。
    auto: { rewardMul: 0.2 },
    // 第135轮（按影之刃零校正 · 高风险高收益）：成功 / 失败的收益表
    // 红 = 只能闪（看破 → 鬼步绕后 + 反击）；蓝 = 弹反（鬼步 + 反击）；蓝闪 / 黑闪 = 纯免伤 0 收益
    counter: {
      red: {
        dodge: {
          vulnSec: 5.0,        // 破绽窗口
          wardCut: 0.36,       // 削罩（占当前罩）
          shaBack: 26,         // 回煞
          healPct: 0.025,      // 引气（最大气血）
          edgeSec: 2.4,        // 锋芒窗口
          backOff: 50,         // 鬼步绕后落点（敌人背后 50px）
          riposteAtkMul: 3.0,  // 反击一刀：攻击 ×3.0
          riposteHpPct: 0.05,  // 反击一刀：敌最大生命 ×5%（Boss ×1.5）
          riposteBossMul: 1.5,
          resetDashCd: 1       // 看破成功 → 闪身冷却清零（可连闪）
        }
      },
      blue: {
        parry: {
          counterMul: 1.5,     // 反震倍率
          vulnSec: 3.8,        // 破绽窗口
          wardCut: 0.28,       // 削罩
          shaBack: 30,         // 回煞
          healPct: 0.035,      // 引气
          edgeSec: 2.0,        // 锋芒窗口
          backOff: 50,         // 鬼步绕后
          riposteAtkMul: 2.5,  // 鬼步反击一刀：攻击 ×2.5
          riposteHpPct: 0.04,  // 敌最大生命 ×4%（Boss ×1.5）
          riposteBossMul: 1.5
        }
      }
    },
    // 失手 / 错键（高风险）：按错时机、按错颜色、闪早了都要重伤
    mistime: {
      earlyDashSec: 0.80,      // 闪身无敌帧结束后 0.50s 内被命中 → 空闪
      dmgMul: 2.0,             // 失手吃招：伤害 ×2.0
      capPct: 0.75,            // 封顶 75% 最大气血
      shaPct: 0.30,            // 失手再扣煞气 30%
      stun: 0.70,              // 失手硬直（不能弹反 / 闪身）
      holdShaPct: 0.35,        // 蓝光架势硬挡：煞气 -35%
      holdStun: 0.30,          // 蓝光架势硬挡：硬直 0.30s
      blackBreakSec: 1.5,      // 黑光完美格挡（硬防）后的破防时长
      blackHoldBreakSec: 2.5,  // 黑光长按护后的破防时长
      breakDmgMul: 1.8,        // 破防期间受击伤害倍率
      breakRecoverSha: 0.10    // 破防结束煞气回到 10%
    },
    breakState: { label: '破防', minSha: 0.10 },
    // 第135轮 135-B：命中前慢动作反应窗（红 / 蓝 / 黑三色统一）
    // 招式「将要命中主角」前 lead 秒（游戏内）把全局流速压到 k；
    // 真实时间最多 maxReal 秒、冷却 cd 秒；同一发攻击实例只触发一次；
    // 只挂 rAF 主循环（tickFrame），__FR.tickFrames 不走它（测试口径零影响）。
    slow: { lead: 0.28, k: 0.40, maxReal: 0.75, cd: 1.5 },
    // 第135轮 135-C：连按惩罚（影之刃零口径）——上一次按「护」后 gap 秒内再按，本次点按窗口缩成 windowMul（1/3）。
    // 只作用于手动点按窗口（duelOn()）；按早了照样会掉进架势硬挡 / 失手，逼玩家看准了再按。
    mash: { gap: 0.40, windowMul: 1 / 3 },
    // 第135轮 135-C：黑光「特定武技可硬挡」——身上装着护体类功法（护体剑盾 / 不朽金云，取装备栏 p.skills 键名）时，
    // 硬防黑光不再把煞气清零（只扣 shaPct），破防时长也大幅缩短（点按 0.6s / 长按 1.0s）。
    // 没装武技就维持 135-A 的原判（清零 + 1.5 / 2.5s）；即便带武技，闪开仍是 0 代价的正解。
    // （不把入门期的金光罩算进来：它几乎人人常驻，算进来「硬防代价极大」就成了摆设）
    blackArts: { ids: ['hutijian', 'buxiu'], shaPct: 0.50, breakSec: 0.60, holdBreakSec: 1.00 }
  };

  // —— 7b. 小怪红招（P2；只作用于 TRASH_RED 名单里、带前摇的 10 个兵种）——
  // 白牌小怪保持原样（贴身 / 白弹 / 白突进）；红牌小怪每 8–12 秒一次「必杀读条」：
  // 原地蓄势 0.86s（≥0.80 底线）→ 按形体落地：cast 红弹 / dash 红突进 / charge 红冲撞。
  // 伤害按玩家最大气血计（26%–30%，不吃弹反；长按护硬接六成、闪身无敌帧=看破）。
  // 调度：与 Boss / 精英共用红令牌（全场同一时间最多 1 个红 / 黑读条），
  // 并按 DUEL.TRASH.gap 在两次小怪红招之间留 3.2–5.0 秒全局间隔。
  const TRASH = {
    first: { min: 4.5, max: 8.5 },        // 进场 / 出生后第一发红招延迟（秒）
    interval: { min: 8.0, max: 12.0 },    // 同一只小怪两次红招之间
    gap: { min: 3.2, max: 5.0 },          // 两次小怪红招之间的全局间隔（从上一发落地起算）
    tele: 0.86, teleMin: 0.80,            // 读条（守住红招前摇底线）
    range: { cast: 460, melee: 240 },     // 玩家超出这个距离不读条（读出来也够不着）
    pct: { cast: 0.26, dash: 0.28, charge: 0.30 },  // 未应对时按玩家最大气血
    cast:   { spd: 230, r: 11, life: 3.4 },
    dash:   { dur: 0.34, speedMul: 9.5, minSpeed: 560 },
    charge: { dur: 0.56, speedMul: 8.5, minSpeed: 420 },
    tellR: { cast: 112, melee: 92 }       // 读条红圈半径
  };

  // —— 7c. 主角自动化（P3）：白招自动侧身 ——
  // 只在玩家没有任何输入、且不处于弹反 / 闪身无敌 / 定身时接管一小步：
  //   · 只认白招（无 dcol 或 dcol=white 的弹幕 + 白色贴身 / 白冲撞）；红 / 蓝 / 黑 永不自动侧身
  //   · 纯移动，不调用 dashPlayer（不吃无敌帧、不占闪身 CD、不触发看破）
  //   · 一步 46–60px，CD 1.4s；玩家一给输入立刻让位
  const AUTO = {
    dodge: {
      cd: 1.4,              // 两次自动侧身之间
      dist: 52,             // 目标位移（px）
      speedMul: 1.35,       // 侧身那一步的移速倍率（纯走路，不是闪身）
      evalEvery: 0.05,      // 威胁评估节流（秒）
      holdMax: 0.45         // 单步最长持续时间（秒）
    }
  };

  // —— 7d. 三轮导演（P4）——
  // 只对「有主 Boss 的 combat 图」生效（duelOn()、单机、非试炼 / 非替代胜利）：
  //   R1「试手」：3 小怪（最多 2 种，取自 m.enemies）+ 1 精英（m.elites[0]）→ 清场缓冲 1.2s
  //   R2「加压」：4 小怪 + 1 精英（m.elites[1]；无第 2 个则同精英 ×1.15）→ 清场缓冲 1.2s
  //   静场 2s「妖气逼近」+ 警示音 → R3「首领」：主 Boss（HP ×1.7、普通招 ×0.45；红 / 黑按玩家气血另算）
  //   Boss 战期间每 8–10s 补 1–2 只小怪（同屏存活上限 4）；extraBoss 续战照旧（轮次签标「续战」）。
  //   每轮清场补发经验（折算等量小怪）+ 灵石，保住升级 / 顿悟节奏。
  const ROUND = {
    first:  { label: '试手', mobs: 3, elite: 0, buffer: 1.2, stones: 6 },
    second: { label: '加压', mobs: 4, elite: 1, buffer: 1.2, r2EliteMul: 1.15, stones: 10 },
    warn:   { label: '首领', sec: 2.0 },
    boss:   { label: '首领', addEvery: { min: 8.0, max: 10.0 }, addCount: { min: 1, max: 2 }, addCap: 4, addFirst: 6.0 },
    spawnR: { mob: [120, 190], elite: [150, 210], add: [180, 260] },   // 以玩家为心的环距（px）
    // 逐图三轮血量调平（第133轮）：键 = 图 id，值 = { r1, r2, boss } 三个倍率。
    //   r1   → R1 试手（小怪 + 精英）全部血量 ×k
    //   r2   → R2 加压（小怪 + 精英）与 Boss 战补怪 血量 ×k
    //   boss → R3 主 Boss（及同场强敌派生的）血量 ×k（在原 ×1.7 之上再乘）
    // 校准口径：_scratch/duel_pace.mjs（同 pacing.mjs 走位 / 冻经验 / god 保不死）测 22 图，
    // 目标带 R1 18–25s / R2 22–30s / Boss 35–55s；缺省或空 = 全 1。
    tune: {
      houshan: { r1: 1.35, r2: 1.45, boss: 2 },
      mkuang: { r1: 1.45, r2: 1.72, boss: 1 },
      yanwu: { r1: 1.59, r2: 1.49, boss: 1.2 },
      yaopu: { r1: 1.57, r2: 1.58, boss: 1.58 },
      luxiong: { r1: 2.09, r2: 2.08, boss: 1.52 },
      yaoyuan: { r1: 1.45, r2: 1.6, boss: 1 },
      xuechi: { r1: 1.93, r2: 2.25, boss: 1.38 },
      xuese: { r1: 2.07, r2: 2.44, boss: 2.72 },
      yanjia: { r1: 1.23, r2: 1.41, boss: 2.2 },
      heisha: { r1: 1.3, r2: 1.3, boss: 2.36 },
      shiku: { r1: 1.39, r2: 1.48, boss: 1.97 },
      liulian: { r1: 1.96, r2: 1.59, boss: 1.46 },
      ningcui: { r1: 1.58, r2: 1.4, boss: 1.93 },
      yinming: { r1: 1.17, r2: 0.98, boss: 0.95 },
      shixiao: { r1: 1.12, r2: 0.99, boss: 1.18 },
      sanjian: { r1: 1.26, r2: 1.04, boss: 1.08 },
      fujia: { r1: 1, r2: 0.9, boss: 1.34 },
      cangkun: { r1: 1.02, r2: 0.87, boss: 0.97 },
      yanyue: { r1: 1.17, r2: 1.15, boss: 1.32 },
      zhuimo: { r1: 0.99, r2: 0.84, boss: 1.18 },
      xiaoji: { r1: 1.27, r2: 1.09, boss: 1.27 },
      xisha: { r1: 1.13, r2: 1.12, boss: 1.33 }
    },
    mobKindsMax: 2
  };

  // —— 8. 纯函数 ——
  function idxs(n) { const a = []; for (let i = 0; i < n; i++) a.push(i); return a; }

  function fxOf(sk) { return (sk && sk.fx) || 'fan'; }
  function kOf(sk) { return sk && sk.k != null ? sk.k : RULES.kDefault; }
  function teleOf(sk) { return sk && sk.tele != null ? sk.tele : RULES.teleDefault; }

  // 威胁分：只用来排序（谁最重谁当红 / 谁当蓝）
  function threat(sk) {
    const f = fxOf(sk), k = kOf(sk), t = teleOf(sk);
    if (RULES.hardAux[f]) return -1;
    if (RULES.ctrlFx[f]) return 0.2;
    return k * (RULES.heavyFx[f] ? 1.2 : 1) + (t <= 0.4 ? 0.05 : 0);
  }

  // 自动判色（不含覆盖）
  function autoColor(sk) {
    const f = fxOf(sk), k = kOf(sk);
    if (RULES.hardAux[f]) return 'white';
    if (k >= RULES.redK || (RULES.heavyFx[f] && k >= RULES.heavyK)) return 'red';
    if (k >= RULES.blueK || RULES.heavyFx[f] || RULES.ctrlFx[f]) return 'blue';
    return 'white';
  }

  // 一张 kit 的着色：阈值 → 覆盖 → 保底（缺红补红、缺蓝补蓝）
  function classify(skills) {
    const n = skills.length;
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const nm = skills[i].n;
      out[i] = OVERRIDE[nm] || autoColor(skills[i]);
    }
    const t = skills.map(threat);
    const cand = idxs(n).filter(i => t[i] > 0).sort((a, b) => t[b] - t[a]);
    if (!out.some(c => c === 'red') && cand.length) {
      out[cand.find(i => out[i] !== 'white') || cand[0]] = 'red';
    }
    if (!out.some(c => c === 'blue')) {
      const nx = cand.find(i => out[i] === 'white');
      if (nx != null) out[nx] = 'blue';
    }
    return out;
  }

  // 黑光：有 ≥2 条红时，k 最大（并列取前摇短）的那条升黑；黑与红不能是同一招
  // 手工表优先；手工指定若会把红清空则退回自动
  function pickBlack(skills, colors, name) {
    const reds = idxs(skills.length).filter(i => colors[i] === 'red');
    const want = name && BLACK[name];
    if (want) {
      const wi = skills.findIndex(s => s.n === want);
      if (wi >= 0 && reds.length >= 2 && colors[wi] === 'red') return wi;
    }
    if (reds.length < 2) return -1;
    reds.sort((a, b) => (kOf(skills[b]) - kOf(skills[a])) || (teleOf(skills[a]) - teleOf(skills[b])));
    return reds[0];
  }

  // 连段模板：每张模板 = lead（白招 0~2 条）+ coda（红 / 蓝末段）
  function buildTemplates(skills, colors, level) {
    const cfg = level === 'elite' ? SEQ.elite : SEQ.boss;
    const whites = [], reds = [], blues = [];
    for (let i = 0; i < skills.length; i++) {
      const f = fxOf(skills[i]);
      if (colors[i] === 'red') reds.push(i);
      else if (colors[i] === 'blue') blues.push(i);
      else if (colors[i] === 'white' && !RULES.hardAux[f] && !RULES.ctrlFx[f]) whites.push(i);
    }
    const codas = reds.concat(blues);
    if (!codas.length) return [];
    const tpls = [];
    const n = Math.min(codas.length, cfg.max);
    for (let k = 0; k < n; k++) {
      const coda = codas[k];
      const lead = [];
      if (whites.length) {
        lead.push(whites[k % whites.length]);
        if (whites.length > 1 && cfg.leadMax > 1) lead.push(whites[(k + 1) % whites.length]);
      }
      tpls.push({
        id: 'ABCD'.charAt(k),
        lead: lead,
        coda: coda,
        color: colors[coda],
        cd: colors[coda] === 'red' ? cfg.cdRed : cfg.cdBlue
      });
    }
    return tpls;
  }

  // 二阶段换牌（血量 50%）：第一条白 → 蓝，第一条蓝 → 红，黑入池
  function phase2Plan(skills, colors, blackIdx) {
    let w = -1, b = -1;
    for (let i = 0; i < skills.length; i++) {
      const f = fxOf(skills[i]);
      if (w < 0 && colors[i] === 'white' && !RULES.hardAux[f] && !RULES.ctrlFx[f]) w = i;
      if (b < 0 && colors[i] === 'blue') b = i;
    }
    return { at: NUM.phase2.at, whiteToBlue: w >= 0 ? [w] : [], blueToRed: b >= 0 ? [b] : [], black: blackIdx };
  }

  // 二阶段换牌后的着色与连段模板（血量过线 / phase2 为真时生效）：
  //   第一条白 → 蓝，第一条蓝 → 红；黑保持黑（不进连段，独立起手）。
  //   模板按新颜色重建，所以「原来的蓝」会带上红圈 + 闪圈，读条底线也按红招走。
  function phase2Marks(marks, skills) {
    if (!marks || !marks.p2) return null;
    const p2 = marks.p2, colors = marks.colors.slice();
    for (let k = 0; k < p2.whiteToBlue.length; k++) { const i = p2.whiteToBlue[k]; if (colors[i] === 'white') colors[i] = 'blue'; }
    for (let k = 0; k < p2.blueToRed.length; k++) { const i = p2.blueToRed[k]; if (colors[i] === 'blue') colors[i] = 'red'; }
    return {
      colors: colors,
      templates: buildTemplates(skills, colors, marks.level),
      red: idxs(skills.length).filter(i => colors[i] === 'red'),
      blue: idxs(skills.length).filter(i => colors[i] === 'blue'),
      white: idxs(skills.length).filter(i => colors[i] === 'white')
    };
  }

  // —— 9. 表查找（与 game.js 的 namedKitOf / eliteKitOf 同口径）——
  function namedKitOf(name) {
    if (!name) return null;
    const a = window.BOSS_KITS || {}, b = window.BOSS_KIT_MORE || {};
    if (a[name]) return { kit: a[name], source: 'named', key: name };
    if (b[name]) return { kit: b[name], source: 'more', key: name };
    for (const k in b) {
      if (name.indexOf(k) === 0 || k.indexOf(name) === 0) return { kit: b[k], source: 'more', key: k };
    }
    for (const k in a) {
      if (name.indexOf(k) === 0 || k.indexOf(name) === 0) return { kit: a[k], source: 'named', key: k };
    }
    return null;
  }

  function eliteKitOf(name) {
    const named = (window.ELITE_NAMED || {})[name];
    if (named && named.skills) return { kit: named, source: 'eliteNamed', key: name };
    const fams = window.ELITE_KITS || {};
    const rules = window.ELITE_FAMILY_RULES || [];
    for (let i = 0; i < rules.length; i++) {
      if (rules[i][0].test(name || '') && fams[rules[i][1]]) return { kit: fams[rules[i][1]], source: 'eliteFam', key: rules[i][1] };
    }
    return fams.guard ? { kit: fams.guard, source: 'eliteFam', key: 'guard' } : null;
  }

  function analyze(kit, level, name) {
    const skills = (kit && kit.skills) || [];
    if (!skills.length) return null;
    const colors = classify(skills);
    const blackIdx = pickBlack(skills, colors, name);
    if (blackIdx >= 0) colors[blackIdx] = 'black';
    const templates = buildTemplates(skills, colors, level);
    const out = {
      level: level,
      colors: colors,
      black: blackIdx,
      templates: templates,
      p2: phase2Plan(skills, colors.slice(), blackIdx),
      red: idxs(skills.length).filter(i => colors[i] === 'red'),
      blue: idxs(skills.length).filter(i => colors[i] === 'blue'),
      white: idxs(skills.length).filter(i => colors[i] === 'white')
    };
    out._p2 = phase2Marks(out, skills);   // 二阶段换牌后的颜色 / 模板（懒算一次，挂在 marks 上）
    return out;
  }

  const cache = {};
  function marksFor(name, kind) {
    const ck = 'b:' + name + '|' + (kind || '');
    if (cache[ck]) return cache[ck];
    let r = namedKitOf(name);
    if (!r || !r.kit || !r.kit.skills) {
      const kk = (window.BOSS_KIT_KIND || {})[kind || 'mo'] || null;
      r = kk ? { kit: kk, source: 'kind', key: kind || 'mo' } : null;
    }
    if (!r) { cache[ck] = null; return null; }
    const a = analyze(r.kit, 'boss', name);
    const out = a ? Object.assign({ source: r.source, key: r.key, kit: r.kit }, a) : null;
    cache[ck] = out;
    return out;
  }

  function eliteMarks(name) {
    const ck = 'e:' + (name || '');
    if (cache[ck]) return cache[ck];
    const r = eliteKitOf(name);
    if (!r) { cache[ck] = null; return null; }
    const a = analyze(r.kit, 'elite', name);
    const out = a ? Object.assign({ source: r.source, key: r.key, kit: r.kit }, a) : null;
    cache[ck] = out;
    return out;
  }

  function trashColor(type) {
    return TRASH_RED[type] ? 'red' : 'white';
  }

  // —— 10. 自检 ——
  // 白名单：只有 1 条伤害招 + 1 条辅助招的小 Boss（精英）天生凑不出蓝，按设计放行
  // 头狼 / 金光上人的护法 / 化形妖 / 灵猿 / 魔道执事 / 陆夫人：各 1 条伤害招 + 1 条 summon/heal/blink
  const NO_BLUE_OK = { '灵猿': 1, '陆夫人': 1, '魔道执事': 1, '头狼': 1, '金光上人的护法': 1, '化形妖': 1 };

  function audit() {
    const out = { kits: 0, colors: { white: 0, blue: 0, red: 0, black: 0 }, noRed: [], noBlue: [], blacks: [], tmplBad: [], violations: [] };
    const bags = [
      ['boss', window.BOSS_KITS || {}],
      ['boss', window.BOSS_KIT_MORE || {}],
      ['boss', window.BOSS_KIT_KIND || {}],
      ['elite', window.ELITE_KITS || {}],
      ['elite', window.ELITE_NAMED || {}]
    ];
    for (const [level, bag] of bags) {
      for (const key in bag) {
        const skills = bag[key].skills || [];
        if (!skills.length) continue;
        out.kits++;
        const a = analyze(bag[key], level, key);
        a.colors.forEach(c => out.colors[c]++);
        if (!a.red.length) out.noRed.push(key);
        if (!a.blue.length) out.noBlue.push(key);
        if (a.black >= 0) out.blacks.push(key + ':' + skills[a.black].n);
        if (!a.templates.length) out.tmplBad.push(key + ':no-template');
        for (const t of a.templates) {
          const codaColor = t.color;
          if (codaColor !== 'red' && codaColor !== 'blue') out.tmplBad.push(key + ':' + t.id + ':coda=' + codaColor);
          for (const li of t.lead) if (a.colors[li] !== 'white') out.tmplBad.push(key + ':' + t.id + ':lead=' + a.colors[li]);
        }
        // 二阶段换牌：新模板同样得合法（白段仍是白、末段仍是红 / 蓝）
        if (a._p2) for (const t of a._p2.templates) {
          if (t.color !== 'red' && t.color !== 'blue') out.tmplBad.push(key + ':p2:' + t.id + ':coda=' + t.color);
          for (const li of t.lead) if (a._p2.colors[li] !== 'white') out.tmplBad.push(key + ':p2:' + t.id + ':lead=' + a._p2.colors[li]);
        }
      }
    }
    for (const k of out.noRed) out.violations.push('no-red:' + k);
    for (const k of out.noBlue) if (!NO_BLUE_OK[k]) out.violations.push('no-blue:' + k);
    for (const k of out.tmplBad) out.violations.push('tmpl:' + k);
    // P4：三轮导演数值合法（每轮有怪、间隔正数、补怪上限与数量自洽）
    if (!(ROUND.first.mobs >= 1 && ROUND.second.mobs >= ROUND.first.mobs && ROUND.warn.sec > 0 &&
          ROUND.boss.addEvery.min > 0 && ROUND.boss.addCap >= ROUND.boss.addCount.max && ROUND.first.buffer > 0)) {
      out.violations.push('round:bad');
    }
    // 大衍自动应对收益系数：必须落在 (0, 1]（1/5 = 0.2；写成 0 会让反震 / 削罩直接归零，写成 >1 就比手动还高）
    const _ak = NUM.auto && NUM.auto.rewardMul;
    if (!(typeof _ak === 'number' && isFinite(_ak) && _ak > 0 && _ak <= 1)) out.violations.push('auto:rewardMul');
    // 第135轮：成功收益表 / 失手表范围校验（写反会让「按错比按对还赚」）
    const _cr = NUM.counter && NUM.counter.red && NUM.counter.red.dodge;
    const _cb = NUM.counter && NUM.counter.blue && NUM.counter.blue.parry;
    const _mt = NUM.mistime;
    if (!(_cr && _cr.vulnSec > 0 && _cr.wardCut > 0 && _cr.wardCut < 1 && _cr.shaBack > 0 && _cr.healPct >= 0 && _cr.edgeSec > 0 &&
          _cr.backOff > 0 && _cr.riposteAtkMul > 0 && _cr.riposteHpPct > 0)) out.violations.push('counter:red');
    if (!(_cb && _cb.counterMul > 0 && _cb.vulnSec > 0 && _cb.wardCut > 0 && _cb.wardCut < 1 && _cb.shaBack > 0 && _cb.healPct >= 0 &&
          _cb.edgeSec > 0 && _cb.backOff > 0 && _cb.riposteAtkMul > 0 && _cb.riposteHpPct > 0)) out.violations.push('counter:blue');
    if (!(_mt && _mt.dmgMul >= 1 && _mt.dmgMul <= 2.2 && _mt.capPct > 0 && _mt.capPct <= 0.8 && _mt.shaPct > 0 && _mt.shaPct < 1 &&
          _mt.stun > 0 && _mt.earlyDashSec > 0 && _mt.holdShaPct > 0 && _mt.blackBreakSec > 0 && _mt.blackHoldBreakSec > 0 && _mt.breakDmgMul >= 1)) {
      out.violations.push('mistime');
    }
    // 慢动作反应窗：k 必须 (0,1)，lead 不超过 0.6s，maxReal / cd 自洽（冷却不能比慢动作本身还短）
    const _sl = NUM.slow;
    if (!(_sl && _sl.lead > 0.05 && _sl.lead <= 0.6 && _sl.k > 0 && _sl.k < 1 &&
          _sl.maxReal > 0.1 && _sl.maxReal <= 1.5 && _sl.cd >= _sl.maxReal * 0.5 && _sl.cd <= 4)) {
      out.violations.push('slow');
    }
    // 135-C：连按惩罚（0<windowMul<1、gap 合理）与黑光武技硬挡（武技表非空、破防必须比原判更短、扣煞 <100%）
    const _ms2 = NUM.mash, _ba = NUM.blackArts;
    if (!(_ms2 && _ms2.gap > 0.1 && _ms2.gap <= 1.0 && _ms2.windowMul > 0 && _ms2.windowMul < 1)) out.violations.push('mash');
    if (!(_ba && Array.isArray(_ba.ids) && _ba.ids.length > 0 && _ba.shaPct >= 0 && _ba.shaPct < 1 &&
          _ba.breakSec > 0 && _ba.breakSec < _mt.blackBreakSec &&
          _ba.holdBreakSec > 0 && _ba.holdBreakSec < _mt.blackHoldBreakSec)) out.violations.push('blackArts');
    // 第137/138轮：敌人积极性参数（远程游弋环带 / 主动普攻 / 压力值）自洽
    const _ai = AI;
    if (!(_ai && _ai.ranged && _ai.ranged.ring >= TOKENS.hoverR && _ai.ranged.ring <= 320 &&
          _ai.ranged.band > 10 && _ai.ranged.band <= 100 && _ai.ranged.ring - _ai.ranged.band >= TOKENS.hoverR * 0.6 &&
          _ai.ranged.orbit > 0 && _ai.ranged.orbit <= 1.2 && _ai.ranged.kite >= 1 && _ai.ranged.kite <= 2 && _ai.ranged.minSpd >= 20 &&
          _ai.strike && _ai.strike.wind > 0.15 && _ai.strike.wind <= 0.6 && _ai.strike.lunge > 0.05 && _ai.strike.lunge <= 0.5 &&
          _ai.strike.speed > 100 && _ai.strike.reach > 30 && _ai.strike.backoff >= 0 &&
          _ai.heat && _ai.heat.min < 0 && _ai.heat.max > 0 && _ai.heat.decay > 0 && _ai.heat.k > 0 && _ai.heat.k < 1 &&
          _ai.heat.ev && _ai.heat.ev.parry < 0 && _ai.heat.ev.kanpo < 0 && _ai.heat.ev.dodge < 0 && _ai.heat.ev.hurt > 0 && _ai.heat.ev.break > 0 &&
          _ai.heat.repeat && _ai.heat.repeat.chance > 0 && _ai.heat.repeat.chance <= 1 && _ai.heat.repeat.cdMul > 0 && _ai.heat.repeat.cdMul < 1)) {
      out.violations.push('ai');
    }
    // 逐图调平倍率：三个键都必须落在 0.15–4（防手滑写出 0 / 负数 / NaN 让某轮永远打不死）
    for (const id in ROUND.tune) {
      const t = ROUND.tune[id] || {};
      for (const k of ['r1', 'r2', 'boss']) {
        if (!(typeof t[k] === 'number' && isFinite(t[k]) && t[k] >= 0.15 && t[k] <= 4)) out.violations.push('tune:' + id + ':' + k);
      }
    }
    return Object.assign(out, { ok: out.violations.length === 0 });
  }

  return {
    VERSION: VERSION,
    COLORS: COLORS,
    RULES: RULES,
    OVERRIDE: OVERRIDE,
    BLACK: BLACK,
    TRASH_RED: TRASH_RED,
    SEQ: SEQ,
    TOKENS: TOKENS,
    NUM: NUM,
    TRASH: TRASH,
    AUTO: AUTO,
    ROUND: ROUND,
    AI: AI,
    // 纯函数
    threat: threat,
    autoColor: autoColor,
    classify: classify,
    buildTemplates: buildTemplates,
    phase2Marks: phase2Marks,
    // 对外
    marksFor: marksFor,
    eliteMarks: eliteMarks,
    trashColor: trashColor,
    audit: audit
  };
})();

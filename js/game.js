// ---------------------------------------------------------------------------
// 兜底：半径绝不能是负数。
// 收缩/外扩类特效的时间参数一旦算过界（-0.5、-16、-19 都出现过），
// ctx.arc 会直接抛 DOMException，整帧渲染中断 —— 画面就卡住。
// 与其在每个特效里各钳一次（已经漏过三回），不如在 canvas 层统一钳。
// ---------------------------------------------------------------------------
(function () {
  if (typeof CanvasRenderingContext2D === 'undefined') return;
  const proto = CanvasRenderingContext2D.prototype;
  const arc0 = proto.arc;
  proto.arc = function (x, y, r, a0, a1, ccw) {
    return arc0.call(this, x, y, (r > 0 ? r : 0), a0, a1, ccw);
  };
  const ellipse0 = proto.ellipse;
  if (ellipse0) proto.ellipse = function (x, y, rx, ry, rot, a0, a1, ccw) {
    return ellipse0.call(this, x, y, (rx > 0 ? rx : 0), (ry > 0 ? ry : 0), rot, a0, a1, ccw);
  };
})();

// 《凡人·长生劫》—— 主逻辑（多地图 / 炼气期十三层 / 太南小会坊市）
(function () {
  'use strict';

  const BASE_W = 480, BASE_H = 864;
  let W = BASE_W, H = BASE_H;   // 逻辑视口：高度随设备比例伸展，手机长屏可铺满
  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // 渲染分辨率倍率。逻辑坐标永远是 480×H，像素密度由 PR 决定：
  //   1 = 历史行为（画布 480 宽，靠 CSS 放大上屏）；2/3 = 提高采样密度换清晰度。
  // 手机上 480 宽会被拉伸到 DPR 倍，墨线与像素特效都会糊，所以给一个可实测的开关。
  let PR = 1;
  // 画质试点：前三张图（qixuan / houshan / mishi）默认 2 倍像素密度，先把「清晰度」
  // 提上来，其余图维持历史 1 倍，等真机数据回来再逐批放开。?pr= 仍可强制覆盖。
  const MAP_PR = { qixuan: 2, houshan: 2, mishi: 2 };
  // 剧情接战同一张底图：这三张图演完剧情直接进战斗，战斗底图直接用 StoryStage 的布景烘焙，
  // 不再切回另一套地图底图。其余图仍走原生 parallax。
  const STORY_BG_MAPS = { qixuan: 1, houshan: 1, mishi: 1 };
  // ?nobd=1：临时关掉剧情接战底图，回落到原生地图 + 场调（对比 / 排障用）。
  const NO_STORY_BG = /[?&]nobd=1/.test(location.search);
  // 对决节奏 P1（影之刃零式四色语法）：?duel=1 灰度开启；默认关闭，旧节奏与在册 43 闸零影响。
  const DUEL_FLAG = /[?&]duel=1/.test(location.search);
  // 剧情接战同一套色：没有烘焙底图的图压一层场调，避免「剧情暗、战斗亮」的风格断差。
  const BATTLE_GRADE = {
    qixuan: '26,21,16,.18',
    houshan: '42,55,36,.34',
    mishi: '40,29,20,.30'
  };
  const PR_CAP_KEY = 'csj_pr_cap';   // 真机自降档：只降不升，避免来回抖
  let _curMapId = null;              // renderPR() 在 resize 里被调，不能直接读 G（G 尚未初始化）
  function prCap() {
    try {
      const v = parseFloat(localStorage.getItem(PR_CAP_KEY));
      return v >= 1 ? Math.min(3, v) : 3;
    } catch (e) { return 3; }
  }
  // 滚动平均帧时间（ms）：弹反那一帧按它决定美术档位（见 parryJuice 的 heavy 开关）。
  // 放在最前面而不是主循环旁边 —— parryJuice 定义得比 loop 早，别踩 TDZ。
  let _frameAvg = 16.7;
  // 未 clamp 的真实帧间隔（ms）：手机上一次弹反真花了 180ms，_frameAvg 因为 dt 被 clamp 到 50
  // 永远显示「还行」，档位就慢半拍。判断「要不要降档」必须看这个（见 parryJuice 的 heavy/fatal）。
  let _frameReal = 16.7;
  function renderPR() {
    try {
      const q = new URLSearchParams(location.search).get('pr');
      if (q === 'auto') return Math.min(3, Math.max(1, devicePixelRatio || 1));
      const n = parseFloat(q);
      if (n > 0) return Math.min(3, Math.max(1, n));
    } catch (e) {}
    const want = MAP_PR[_curMapId];
    if (!want) return 1;
    return Math.min(want, prCap());
  }

  // ---------- 鬼谷水墨 · 特效调色（墨痕剑气 / 枯笔闪电） ----------
  // 只拦主画布这一个 ctx 实例的 strokeStyle / fillStyle：
  // 鬼谷皮开启时，把战斗特效的暖色画笔（火/金/伤红）映射为墨色系（朱砂/赭石/枯墨金），
  // 冷色（青/紫/绿）映射为黛青/墨紫/竹青；低饱和中性色（白闪、灰）原样放行。
  // 离屏精灵烘焙画布不受影响（金皮零开销，切皮即时生效）。
  const FX_INK = { on: false };
  function inkify(c) {
    if (typeof c !== 'string') return c;   // CanvasGradient 等对象原样放行
    let m;
    if ((m = c.match(/^#([0-9a-f]{6})$/i))) {
      const n = parseInt(m[1], 16);
      return inkRgba((n >> 16) & 255, (n >> 8) & 255, n & 255, 1, c);
    }
    if ((m = c.match(/^rgba?\(([^)]+)\)$/i))) {
      const p = m[1].split(',').map(s => parseFloat(s));
      return inkRgba(p[0], p[1], p[2], p.length > 3 ? p[3] : 1, c);
    }
    return c;   // 命名色等其它写法原样放行
  }
  function inkRgba(r, g, b, a, orig) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (s < 0.22) return orig;   // 白闪/灰等低饱和色：原样放行
    let h = 0;
    if (d !== 0) {
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
      if (h < 0) h += 360;
    }
    let ink;
    // 砍色纪律：全场只留「赭石（攻击）+ 花青（法术）」两个主色，朱砂留给点睛（伤红/濒死），其余归墨阶
    if (h < 18)       ink = [186, 55, 40];   // 朱砂·点睛
    else if (h < 42)  ink = [172, 100, 46];  // 赭石·攻击
    else if (h < 72)  ink = [104, 98, 80];   // 金 → 枯墨（归墨阶，不抢色）
    else if (h < 252) ink = [66, 100, 118];  // 绿/青 → 花青·法术
    else if (h < 330) ink = [58, 84, 100];   // 紫 → 花青深
    else              ink = [186, 55, 40];
    // 亮芯只轻轻压一档，保留「一点惊艳」的高光
    if (l > 0.72) ink = ink.map(v => Math.round(v * 0.9 + 46 * 0.1));
    return 'rgba(' + ink[0] + ',' + ink[1] + ',' + ink[2] + ',' + a + ')';
  }
  // pixelfx 那层走的是逐像素写缓冲，绕过了 ctx 的 strokeStyle/fillStyle 拦截，
  // 所以把同一套砍色规则开一个 hex 出口给它，保证水墨皮里特效也是墨色系。
  window.INK_HEX = function (hex) {
    if (typeof hex !== 'string' || hex[0] !== '#' || hex.length !== 7) return hex;
    const out = inkify(hex);
    if (out === hex) return hex;
    const p = out.match(/\d+/g);
    if (!p || p.length < 3) return hex;
    return '#' + [p[0], p[1], p[2]].map(v => (+v).toString(16).padStart(2, '0')).join('');
  };
  // ---------- HTML 里的稀有度字色 ----------
  // RARITY 的颜色是给深色皮设计的亮色：#ffd24a 在宣纸底上只有 1.22:1，
  // 凡品 #cfd6e2 只有 1.20:1 —— 水墨皮里等于看不见。
  // 所以 HTML 不再直接写色值，统一换成 var(--rar-N)，由皮肤决定具体颜色。
  // 只认这 6 个已知色值，其它 color: 原样放行，不会误伤。
  const RAR_BY_HEX = {};
  for (let _i = 0; _i < (window.RARITY || []).length; _i++) {
    RAR_BY_HEX[String(window.RARITY[_i].color).toLowerCase()] = _i;
  }
  function rarize(html) {
    return String(html == null ? '' : html).replace(
      /(^|[;"'\s])color:\s*(#[0-9a-f]{6})/gi,
      (m, pre, hex) => {
        const i = RAR_BY_HEX[hex.toLowerCase()];
        return i == null ? m : pre + 'color:var(--rar-' + i + ')';
      });
  }
  (function () {
    if (typeof CanvasRenderingContext2D === 'undefined') return;   // smoke 的 DOM 垫片没有真实画布
    const proto = CanvasRenderingContext2D.prototype;
    ['strokeStyle', 'fillStyle'].forEach(prop => {
      const desc = Object.getOwnPropertyDescriptor(proto, prop);
      if (!desc || !desc.set) return;
      Object.defineProperty(ctx, prop, {
        get() { return desc.get.call(this); },
        set(v) { desc.set.call(this, FX_INK.on ? inkify(v) : v); },
        configurable: true, enumerable: true
      });
    });
  })();

  // 角落版本水印：取实际加载的 game.js 的 ?v= 缓存串写入 #ver，确保显示「当前这份构建」的版本
  try {
    const _gm = document.querySelector('script[src*="js/game.js"]');
    const _vv = _gm && (_gm.getAttribute('src').match(/[?&]v=([^&]+)/) || [])[1];
    const _verEl = document.getElementById('ver');
    if (_verEl && _vv) _verEl.textContent = 'v' + _vv;
  } catch (e) {}

  // ---------- 存档 ----------
  const SAVE_KEY = 'fanren_save_v1';
  // 上一版落盘内容的副本：主档解析失败（半截写入 / 被别的程序写坏）时回滚用。
  // 这是长线养成游戏，几百小时的账只在本地一个槽里 —— 没有回滚等于一次坏写全丢。
  const SAVE_BAK = 'fanren_save_v1_bak';
  // 上次真正落盘的墙钟时间。**不写进 save 本身** —— 写进去会导致每次 writeSave
  // 序列化结果都不一样，`json === _savedRaw` 的跳过判断永远失效，备份会被无意义地往前推。
  const SAVE_AT_KEY = 'fanren_save_at';
  // 转世重修：独立于主存档的「轮回余荫」池，删档也保留，代代叠加。
  // 只炼「人物属性值」——本世超出凡胎初始的属性（生命/伤害/攻速/移速等）各取 1/81，
  // 叠加进新生角色的属性面板；功法、法器、灵石、洞府等一律清零、从头再来。
  const REBIRTH_KEY = 'fanren_rebirth_v1';
  const REBIRTH_DIV = 81;   // 九九归一轮回：每世只取超出凡胎属性的 1/81
  const REBIRTH_KEYS = ['maxhp', 'dmg', 'atkSpd', 'spd', 'regen', 'crit', 'armor', 'pickup', 'xpMul'];
  function rebirthPool() {
    try {
      const raw = localStorage.getItem(REBIRTH_KEY);
      if (raw) { const p = JSON.parse(raw) || {}; return { cycles: p.cycles | 0, stats: (p.stats && typeof p.stats === 'object') ? p.stats : {} }; }
    } catch (e) {}
    return { cycles: 0, stats: {} };
  }
  function writeRebirthPool(p) { try { localStorage.setItem(REBIRTH_KEY, JSON.stringify(p)); } catch (e) {} }
  let REBIRTH = rebirthPool();           // 常驻内存的轮回余荫，删档不清
  function rb(k) { return (REBIRTH.stats && REBIRTH.stats[k]) || 0; }
  // 永久加成上限：留出后期成长空间，避免一次刷满
  // 上限只卡「永久丹药/剧情」给的加成（装备走 passiveSum，另一套）。
  // maxhp 原来封在 300：可灵界之后那几味丹（蚀仙丹 380、广灵道果 400、真魂丹 420）
  // 单项就超了，吃下去也拿不满 —— 故抬到 500，让每一味丹上写的数真能到手。
  const BONUS_CAP = { dmg: 1.2, atkSpd: 0.6, spd: 0.4, pickup: 1.5, regen: 3, armor: 0.35, xpMul: 0.5, crit: 0.25, maxhp: 500 };
  const BONUS_KEYS = ['dmg', 'atkSpd', 'spd', 'pickup', 'regen', 'armor', 'xpMul', 'crit'];

  function defaultSave() {
    return {
      version: 5,
      settings: { autoSave: true, manualSave: true, shake: true, shakeSet: false },
      best: { time: 0, kills: 0, level: 1 },
      wins: 0, seen: [],
      // 历练岁月：本世累计，转世清零（与「入道年数」那本境界现推的账分开）
      erosDays: 0,
      // 时辰细账：单炉开火记 1 时辰，攒够 12 进位成一日（原著「单炉一个时辰」）
      erosShichen: 0,
      // 备丹半年里程碑是否已记（本世账，转世随 erosDays 一起清零；不与跨世的 seen 混）
      beidanDone: false,
      // 剧情只演一次：intro / scene / outro 三类节点键也记在 seen 里（见 storySeen）。
      // 古传送阵跌境界是「一次性剧情代价」——重修把修为补回来时 save.wounded 会被清空，
      // 只靠 !save.wounded 判断，第二次进这张图就会再跌一回，故单独立一个不回退的标志。
      woundedDone: false,
      // 生涯累计（跨局、跨图、跨轮回都不清零）：首页报的是这些，不是单局最高
      totalKills: 0, playTime: 0,
      // 弹反载体（护体槽）：新档自带三件，旧档走 backfillGuardCarriers 一次性补发
      inventory: { g_xt_ftd: 1, g_bl_dun: 1, g_jg_fu: 1 }, bonuses: {}, totalItems: 3,
      stones: 0, cleared: [], unlocked: ['qixuan'], mapId: 'qixuan',
      // 道陨代价：stoneBurned = 历次被天地收走的灵石总数（只增不减，永不退还）；
      // deathLost = {地图id: {items:{道具id:件数}}} —— 掉的道具挂在这里，把那张图再打穿一次就原物取回
      stoneBurned: 0, deathLost: {},
      // 跨地图永久修为：等级与功法只增不减，回刷低级图也不会退回去
      // granted：已发过「境界得授功法」的层（r.lv → 1）。重进图重放境界数值时不得再发一遍（AD 版修）
      cultivate: { level: 1, xp: 0, skills: { sword: 1 }, granted: {} },
      // 在洞府「研习」/ 化开法诀而习得的功法（手写册子、掉落所得都走 learnSkill）：
      // 一旦研习便永久在册，过图剪枝不清。与「地图临图功法（buildPlayerSkills 直写）」区分开。
      learnedManuals: {},
      // 已装备的槽位（id 需仍在储物袋中）护体槽装弹反载体（见 js/parry.js）
      // guard 默认装玄铁飞天盾：弹反是战斗里唯一有深度的主动操作，
      // 若不默认佩上，新玩家第一场仗按下去毫无反应（parryPress 静默 return），
      // 六个版本打磨的系统等于对新档关闭。护体法宝仍可在洞府卸下换更强的。
      equip: { weapon: null, armor: null, trinket: null, talisman: null, guard: 'g_xt_ftd' },
      caves: [], diffClear: {}, lastDiff: 'easy',
      // 三关试炼（20261219I）：{ 图id: { m: 位掩码(1通关/2历练/4破法), bestT, at } } —— 只记最好，不重复发奖
      trials: {},
      // 功法觉醒（20261219J）：{ 功法id: 1 } 练到本境界封顶即质变，永久在册
      awakens: {},
      // 本命法相（20261219J）：{ 图id: { n: 首领名, at } } 首通带首领的战斗图铸一尊
      phases: {},
      // 药圃：按地块各记一份（{地块id: 已长成次数}），在战斗图里待 1 秒每块各长 1 次，满 99 停；
      // gardenTick 是所有地块共用的、不足 1 秒的零头
      gardenCharge: {}, gardenTick: 0,
      // 移栽品种：{地块id: [材料id]} —— 原著里韩立拿绿液把灵药移进药园、此后定期采收；
      // 基础品种仍写在 CAVES[].gardens[].pool，这里只记「玩家自己移栽进来的」那几味
      gardenSeed: {},
      // 掌天瓶催熟：{地块id: 1} 记「这一畦滴过绿液、正催千年」；{地块id: 秒} 记已催多久。
      // 普通地长一百年就到头（gardenCharge 走「次」），只有滴过液的那一畦能上千 ——
      // 原著里园里的草「味味都要数百年的火候」，长不到的，只能靠瓶里的绿液催。
      gardenYear: {}, gardenQianT: {},
      // 已遇过的际遇（一世只遇一次）；可重复的小事不入此列
      met: [],
      // 赌局台账（P1-4）：{抉择id: 时间戳} 记「做过」，与 seen（记「看过」）分开。
      // 挡雷那种一辈子只该有一次的抉择靠它；竞拍 / 以物易物是每进一次可来一次，不写这里。
      stakeLog: {},
      // 灵宠：拥有的（养在灵兽袋里）与出战的
      pets: [], pet: null,
      // 灵兽袋挂机喂养：{ on, t }
      petFeed: { on: false, t: 0 },
      // 同伴：按剧情出现的，跟着一起打
      mates: [], mate: null,
      // 第118轮：随行者殒落台账 { 实体id: Date.now() }。必须落 save 才能跨地图保留 ——
      // 进图时 G.pet / G.mate 会整个重建，放 G 里一切图就丢了。灵石不够就一直挂着，
      // 回洞府交钱复活时才清掉。
      allyDead: {},
      // 第118轮：欠费台账 { 实体id: true }。十息到点灵石不够就记一笔，此后哪怕打怪攒够了钱
      // 也不再自动起身 —— 必须打完图出去、回洞府点「交钱复活」。落 save 才能跨地图 / 跨会话保留。
      allyOwe: {},
      // 同行纪（批次 8）：{ 实体id: { n 同行场数, down 殒落次数, map 最后一仗, year 那一年 } }。
      // 只给「带出门的那一个」记，灵兽袋里躺着的不算同行。
      together: {},
      // 故交册（批次 9）：放生时把上面那本账结转过来 —— 交情清零，但念想留着。
      // 分两本的意义：现役的才给 CD / 回生那一条，放走的只进这里，重逢从头相识。
      togetherGone: {},
      // 战斗右侧快捷栏：三格，每格 { kind:'pet'|'item', id }
      quick: [null, null, null],
      // 修为被封印（五鬼锁魂这类）：{ name, dmg, hp, note }
      sealed: null,
      // 厉飞雨·双身份化名系统（P0-1）：韩立干脏活让「厉飞雨」背锅（黑），好事以「韩天尊」留名（白）
      repBlack: 0, repWhite: 0, identity: 'han', liUnlocked: false,
      ach: {}, greenLiquid: 0,
      // 弹反载体补发标记：新档自带故直接置 true；旧档由 ensureGuardCarriers 补发后改写
      gift_guard: true,
      // 按「已通关的图」补发护体法宝（只补一次，见文件顶部的 setTimeout 段）
      gift_guardAll: false,
      // 弹反键自定义位置：{ x, y } 按舞台宽高的比例（0..1，指按钮中心）；null = 用 CSS 默认位
      parryPos: null,
      // 炼丹炉数：原著「炼丹次数越多，成丹几率越大」——每开一炉 +0.4%，至多 +12%
      alchemy: { n: 0 },
      // 天人有五衰（后传 X2C327，24 次）：n = 还压在身上的衰有几层；
      // log[境界] = { early: 衰提前降临过几次, taken: 累计扛过几道 }
      wushuai: { n: 0, log: {} },
      // 共斗默契（P2-3）：tie = 与队友合击的总次数（决定默契三档，见 js/coop.js 的 TIERS）、
      // win = 共斗通关场数（只作纪念，不参与数值）。必须落存档：默契是「一起打了多少仗」这件事，
      // 断线、换图、关掉再开都不该清零 —— 它不是单局的临时状态。
      coop: { tie: 0, win: 0 },
      // Boss 战法档案（AE 版）：每图已领彩头 { l, st, mat, n, at }，一图只领一次
      bossBadges: {}
    };
  }
  // 厉飞雨·双身份化名系统（P0-1）辅助函数
  function lifCfg() { return window.LIFEIYU || { achievement: {}, fadeRealm: 112, unlockTip: '' }; }
  function setIdentity(id) {
    if (id !== 'li' && id !== 'han') return;
    if (id === 'li' && G.player && G.player.level >= (lifCfg().fadeRealm || 112)) {
      notify('化神之后，厉飞雨这马甲早没人信了。'); return;
    }
    save.identity = id;
    notify(id === 'li' ? '切换身份 · 厉飞雨（马甲）' : '切换身份 · 韩天尊（本尊）');
    writeSave();
  }
  function checkLiUnlock() {
    if (save.liUnlocked) return;
    if ((save.cleared || []).indexOf(lifCfg().unlockArc || 'qixuan') >= 0) {
      save.liUnlocked = true;
      notify(lifCfg().unlockTip || '从此世间多了一个叫厉飞雨的恶人。');
      Sfx.levelup();
    }
  }
  // 云翅鸟·追风 放飞节点（P2-11）：到达该篇章即不告而别，解锁纪念成就
  function checkPetRelease(m) {
    if (!m || !m.id) return;
    let released = false;
    for (const p of (save.pets || []).slice()) {
      const def = petDefOf(p.id || p);
      if (def && def.release === m.id) {
        if (save.pet === (p.id || p)) save.pet = null;
        save.pets = (save.pets || []).filter(x => (x.id || x) !== (p.id || p));
        released = true;
      }
    }
    if (released) {
      save.ach = save.ach || {}; save.ach['zhuifeng'] = true;
      notifyBig('云翅鸟·追风 不告而别。解锁成就「追风的背影」。');
      Sfx.levelup();
    }
  }
  // 同伴离队：原著里有些人是会走的 —— 曲魂被玄骨夺身、南宫婉回掩月宗。
  // leaveAt 指「通掉哪张图之后不再跟随」，人还在册上，只是不出战。
  function checkMateLeave(m) {
    if (!m || !m.id) return;
    let left = null;
    for (const id of (save.mates || []).slice()) {
      const d = (window.MATES || []).find(x => x.id === id);
      if (d && d.leaveAt === m.id) {
        save.mates = (save.mates || []).filter(x => x !== id);
        if (save.mate === id) { save.mate = null; G.mate = null; }
        left = d;
      }
    }
    if (left) {
      if (G.player) { G.gear = gearBonus(); recalcMaxhp(true); }
      notifyBig(left.name + ' · 离队' + (left.leaveNote ? '（' + left.leaveNote + '）' : ''));
      Sfx.warn();
    }
  }
  function checkHeibaiAch() {
    const c = lifCfg().achievement; if (!c || !c.id) return;
    if (save.ach && save.ach[c.id]) return;
    if ((save.repBlack || 0) >= 15 && (save.repWhite || 0) >= 15) {
      save.ach = save.ach || {}; save.ach[c.id] = true;
      notifyBig('成就解锁 · ' + (c.name || '黑白通吃'));
      Sfx.levelup();
    }
  }
  let save = defaultSave();
  function loadSave() {
    try {
      let raw = null;
      try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
      let s = null, fromBak = false;
      if (raw) { try { s = JSON.parse(raw); } catch (e) { s = null; } }
      // 主档坏了（写到一半被打断、或别的程序改坏）：先试上一版，总比直接开新档强。
      // 只有备份也读不出来才退回全新存档 —— 这一步是「丢全部」与「丢最近几分钟」的区别。
      if (!s || typeof s !== 'object' || Array.isArray(s)) {
        try {
          const bak = localStorage.getItem(SAVE_BAK);
          if (bak) {
            const b = JSON.parse(bak);
            if (b && typeof b === 'object' && !Array.isArray(b)) { s = b; fromBak = true; }
          }
        } catch (e) {}
      }
      if (!s || typeof s !== 'object' || Array.isArray(s)) return;
      const d = defaultSave();
      const unlocked = Array.isArray(s.unlocked) && s.unlocked.length
        ? s.unlocked.filter(id => MAPS.some(m => m.id === id))
        : ['qixuan'];
      const cult = s.cultivate || {};
      const cultSkills = {};
      if (cult.skills && typeof cult.skills === 'object') for (const k in cult.skills) cultSkills[k] = cult.skills[k] | 0;
      if (!Object.keys(cultSkills).length) cultSkills.sword = 1;
      // 境界得授功法的已发层（AD 版）：只认 1..10000 的层号，旧档没有就当空账（下次进图补发一次后锁住）
      const cultGranted = {};
      if (cult.granted && typeof cult.granted === 'object') for (const k in cult.granted) { const n = +k | 0; if (n >= 1 && n <= 10000 && cult.granted[k]) cultGranted[n] = 1; }
      const eq = Object.assign({ weapon: null, armor: null, trinket: null, talisman: null, guard: null }, s.equip || {});
      for (const k in eq) { const it = eq[k] && Items.get(eq[k]); if (!it || !it.slot || it.slot !== k) eq[k] = null; }
      save = {
        version: 5,
        settings: Object.assign({}, d.settings, s.settings || {}),
        best: Object.assign({}, d.best, s.best || {}),
        wins: s.wins || 0,
        totalKills: Math.max(0, s.totalKills | 0),
        playTime: Math.max(0, +s.playTime || 0),
        seen: Array.isArray(s.seen) ? s.seen : [],
        inventory: s.inventory || {},
        bonuses: Object.assign({}, s.bonuses || {}),
        totalItems: s.totalItems || 0,
        stones: Math.round(s.stones || 0),
        cleared: Array.isArray(s.cleared) ? s.cleared.filter(id => typeof id === 'string') : [],
        unlocked: unlocked.length ? unlocked : ['qixuan'],
        mapId: (typeof s.mapId === 'string' && MAPS.some(m => m.id === s.mapId)) ? s.mapId : 'qixuan',
        // P0 读档对称：以下五个字段在 defaultSave 里有，但旧版 loadSave 重建对象时漏了 ——
        // 各处虽有 `|| {}` 兜底不会崩，可读档即被当成空账：道陨掉的道具再也赎不回、炼丹熟手加成清零、
        // 药圃百年进度归零。这里逐字段清洗后读回；键名与 defaultSave 一一对齐（见 verify-save-symmetry 闸门）。
        // stoneBurned 是累计灵石（可达十余位），禁用 |0，走 Math.floor(+x||0)。
        stoneBurned: Math.max(0, Math.floor(+s.stoneBurned || 0)),
        // 历练岁月同属大事账，也禁 |0（扫荡几千趟就可能越过 2^31 的日子虽远，别留隐患）
        erosDays: Math.max(0, Math.floor(+s.erosDays || 0)),
        // 时辰细账：0~11 的余数，回读夹到区间里（单炉一个时辰，12 时辰进位成日）
        erosShichen: Math.min(11, Math.max(0, Math.floor(+s.erosShichen || 0))),
        // 备丹半年是本世账，转世随历练岁月归零；这里按布尔回读
        beidanDone: !!s.beidanDone,
        // deathLost = { 地图id: { items: { 道具id: 件数 } } }；件数是小整数才用 |0。
        deathLost: (function () {
          const o = {};
          const src = (s.deathLost && typeof s.deathLost === 'object') ? s.deathLost : {};
          for (const id in src) {
            const rec = src[id]; if (!rec || typeof rec !== 'object') continue;
            const items = {};
            const its = (rec.items && typeof rec.items === 'object') ? rec.items : {};
            for (const iid in its) { const c = its[iid] | 0; if (c > 0) items[iid] = c; }
            o[id] = { items: items };
          }
          return o;
        })(),
        // alchemy.n 是开炉次数（小整数），存档被写坏时回 0，不白送熟手加成。
        alchemy: { n: Math.max(0, ((s.alchemy && s.alchemy.n) || 0) | 0) },
        // gardenCharge 逐畦 clamp 到 99（与 GARDEN_CAP 同口径，此处避开 TDZ 不引用那个 const）。
        gardenCharge: (function () {
          const o = {};
          const src = (s.gardenCharge && typeof s.gardenCharge === 'object') ? s.gardenCharge : {};
          for (const id in src) { const c = src[id] | 0; if (c > 0) o[id] = Math.min(99, c); }
          return o;
        })(),
        // gardenTick 是不足 1 秒的零头，夹在 [0,1)；脏数据（NaN/负数/超大）一律回 0。
        gardenTick: (function () { const t = +s.gardenTick; return (isFinite(t) && t > 0 && t < 1) ? t : 0; })(),
        cultivate: {
          level: Math.max(1, cult.level || (s.best && s.best.level) || 1),
          xp: Math.max(0, cult.xp || 0),
          skills: cultSkills,
          granted: cultGranted
        },
        // 读档即带「手册研习标记」：旧档若没有这个字段，下面会按 cultivate.skills 回填
        learnedManuals: (s.learnedManuals && typeof s.learnedManuals === 'object') ? s.learnedManuals : {},
        equip: eq,
        caves: Array.isArray(s.caves) ? s.caves.filter(id => CAVES[id]) : [],
        diffClear: (s.diffClear && typeof s.diffClear === 'object') ? s.diffClear : {},
        trials: (s.trials && typeof s.trials === 'object' && !Array.isArray(s.trials)) ? s.trials : {},
        awakens: (s.awakens && typeof s.awakens === 'object' && !Array.isArray(s.awakens)) ? s.awakens : {},
        phases: (s.phases && typeof s.phases === 'object' && !Array.isArray(s.phases)) ? s.phases : {},
        lastDiff: s.lastDiff || 'easy',
        met: Array.isArray(s.met) ? s.met.filter(x => typeof x === 'string') : [],
        // 灵宠 / 同伴 / 快捷栏 / 封印：以前这里漏了，读档就丢，一并补回来
        pets: Array.isArray(s.pets) ? s.pets.filter(x => x && (typeof x === 'string' || typeof x === 'object')) : [],
        pet: (typeof s.pet === 'string') ? s.pet : null,
        petFeed: (s.petFeed && typeof s.petFeed === 'object') ? { on: !!s.petFeed.on, t: 0 } : { on: false, t: 0 },
        mates: Array.isArray(s.mates) ? s.mates.filter(x => typeof x === 'string') : [],
        mate: (typeof s.mate === 'string') ? s.mate : null,
        // 第118轮：旧档没有殒落台账，补成空账（活着的随行者不受影响）
        allyDead: (s.allyDead && typeof s.allyDead === 'object') ? s.allyDead : {},
        // 第118轮：旧档没有欠费台账，补成空账（活着的随行者不受影响）
        allyOwe: (s.allyOwe && typeof s.allyOwe === 'object') ? s.allyOwe : {},
        quick: Array.isArray(s.quick) ? s.quick.slice(0, 3) : [null, null, null],
        sealed: (s.sealed && typeof s.sealed === 'object') ? s.sealed : null,
        repBlack: s.repBlack || 0,
        repWhite: s.repWhite || 0,
        identity: (s.identity === 'li' || s.identity === 'han') ? s.identity : 'han',
        liUnlocked: !!s.liUnlocked,
        ach: (s.ach && typeof s.ach === 'object') ? s.ach : {},
        greenLiquid: s.greenLiquid || 0,
        gift_zhuji: !!s.gift_zhuji,
        gift_tenglong: !!s.gift_tenglong,
        gift_zhilongguo: !!s.gift_zhilongguo,
        gift_heti: !!s.gift_heti,
        gift_guard: !!s.gift_guard,
        // 护体法宝按「已通关的图」补发过一次没有（20261118H 起护体从 3 件扩到 10 件，
        // 出处挂各图首通奖励；老档那些图早打穿了，首通奖励不会再发第二回，只能按通关记录补）
        gift_guardAll: !!s.gift_guardAll,
        // 弹反键位置：只认合法的 0..1 比例，脏数据一律回默认位
        parryPos: (s.parryPos && isFinite(s.parryPos.x) && isFinite(s.parryPos.y)
          && s.parryPos.x >= 0 && s.parryPos.x <= 1 && s.parryPos.y >= 0 && s.parryPos.y <= 1)
          ? { x: +s.parryPos.x, y: +s.parryPos.y } : null,
        // 外观皮肤：'jin' 鎏金古卷（默认）| 'guigu' 鬼谷水墨
        skin: (s.skin === 'guigu') ? 'guigu' : 'jin',
        // 移栽品种老存档：没有这个字段就补成空账
        gardenSeed: (s.gardenSeed && typeof s.gardenSeed === 'object') ? s.gardenSeed : {},
        // 掌天瓶催千年老存档：同样补空账（旧档没催过，各畦都是百年）
        gardenYear: (s.gardenYear && typeof s.gardenYear === 'object') ? s.gardenYear : {},
        gardenQianT: (s.gardenQianT && typeof s.gardenQianT === 'object') ? s.gardenQianT : {},
        // 赌局台账老存档：补空账（旧档没做过任何一桩赌局）
        stakeLog: (s.stakeLog && typeof s.stakeLog === 'object') ? s.stakeLog : {},
        wounded: (s.wounded && typeof s.wounded === 'object') ? s.wounded : null,
        // 古传送阵只跌一次：旧档按「已通关 guchuan」认账，免得老玩家再跌一遍
        woundedDone: !!s.woundedDone || (Array.isArray(s.cleared) && s.cleared.indexOf('guchuan') >= 0),
        // 天人有五衰：老存档没有这个字段，读进来补成空账（压在身上的衰为 0）
        wushuai: (s.wushuai && typeof s.wushuai === 'object')
          ? { n: Math.max(0, (s.wushuai.n || 0) | 0), log: (s.wushuai.log && typeof s.wushuai.log === 'object') ? s.wushuai.log : {} }
          : { n: 0, log: {} },
        // 共斗默契：老存档（打过独狼的）从来没有这个字段，补成零账 —— 零账就是「初会」档，
        // 与没联过机的人一样，不因为老档就白送档位。
        coop: {
          tie: Math.max(0, ((s.coop && s.coop.tie) || 0) | 0),
          win: Math.max(0, ((s.coop && s.coop.win) || 0) | 0)
        },
        // Boss 战法彩头（AE 版）：老档补空账；逐条洗成 { l, st, mat, n, at }
        bossBadges: (function () {
          const o = {};
          const src = (s.bossBadges && typeof s.bossBadges === 'object') ? s.bossBadges : {};
          for (const id in src) {
            const r = src[id];
            if (!r || typeof r !== 'object' || typeof r.l !== 'string') continue;
            const mat = Array.isArray(r.mat) && typeof r.mat[0] === 'string' ? r.mat[0] : '';
            o[id] = {
              l: r.l.slice(0, 24), st: Math.max(0, Math.floor(+r.st || 0)),
              mat: mat, n: Math.max(0, Math.floor(+r.n || 0)), at: Math.max(0, Math.floor(+r.at || 0))
            };
          }
          return o;
        })(),
        // 同行纪：老存档没这本账，补成空账 —— 空账就是「初识」，不因为老档白送档位。
        // 逐行洗一遍脏数据（脏字段会让 bondCdMul 读到字符串再比大小，静默出错）。
        together: (function () {
          const o = {};
          const src = (s.together && typeof s.together === 'object') ? s.together : {};
          for (const id in src) {
            const r = src[id];
            if (!r || typeof r !== 'object') continue;
            o[id] = {
              n: Math.max(0, r.n | 0), down: Math.max(0, r.down | 0),
              map: typeof r.map === 'string' ? r.map : '', year: Math.max(0, r.year | 0)
            };
          }
          return o;
        })(),
        // 故交册（批次 9）：老存档没有这本，补空账。同样逐行洗脏字段，
        // 多两个时间字段：goneAt 是放生那一年的入道年数，goneTs 是墙钟（排序用）。
        togetherGone: (function () {
          const o = {};
          const src = (s.togetherGone && typeof s.togetherGone === 'object') ? s.togetherGone : {};
          for (const id in src) {
            const r = src[id];
            if (!r || typeof r !== 'object') continue;
            o[id] = {
              n: Math.max(0, r.n | 0), down: Math.max(0, r.down | 0),
              map: typeof r.map === 'string' ? r.map : '', year: Math.max(0, r.year | 0),
              goneAt: Math.max(0, r.goneAt | 0), goneTs: Math.max(0, Math.floor(+r.goneTs || 0))
            };
          }
          return o;
        })()
      };
      // 老存档：已通关的剧情图自动补成洞府
      for (const id of save.cleared) { const m = MAPS.find(x => x.id === id); if (m && m.cave && save.caves.indexOf(m.cave) < 0) save.caves.push(m.cave); }
      normalizePets();
      // 旧档迁移：修复前学到的「手册功法」只写进 cultivate.skills、没有 learnedManuals 标记，
      // 与新剪枝逻辑不兼容（读档就会被当成临图功法清掉）。这里把「已拥有的手册功法」一次性补进 learnedManuals，
      // 旧存档立即生效：学习了就永久在册，不再切图被清。
      const _taughtSet = {};
      for (const it of (window.ALL_ITEMS || [])) if (it && it.teach) _taughtSet[it.teach] = true;
      for (const id in (save.cultivate.skills || {})) {
        if ((save.cultivate.skills[id] || 0) > 0 && _taughtSet[id]) save.learnedManuals[id] = true;
      }
      // 养过的灵宠 / 同伴，若名字已不在表里就清掉（改过数据的老存档）
      if (save.pet && !petDefOf(save.pet)) save.pet = null;
      if (save.mate && !(window.MATES || []).some(m => m.id === save.mate)) save.mate = null;
      save.mates = (save.mates || []).filter(id => (window.MATES || []).some(m => m.id === id));
      // 记下「盘上现在是什么」：下次写新内容前先把它留成备份。
      // 走备份回滚时置空 —— 主档已经坏了，新内容直接覆盖它，别再拿坏档去挤备份。
      _savedRaw = fromBak ? null : raw;
      if (fromBak) setTimeout(() => { try { notifyBig('主存档读取失败 · 已回滚到上一版进度'); } catch (_) {} }, 1200);
    } catch (e) {}
  }
  // 上一次真正落盘的 JSON：用于 (a) 内容没变就不重复写，(b) 写新内容前把旧值留成备份。
  // 读档时会用读到的原文填充，这样「读进来之后的第一次写入」也能备份到老档。
  let _savedRaw = null;
  let _saveFail = 0, _saveWarned = false;
  // 写不进去必须让人知道：localStorage 满了 / 被隐私模式挡住时，旧代码是 catch 里空转，
  // 玩家连打几小时以为在存，其实一条都没落地。只在第一次失败时喊一声，之后安静重试。
  function noteSaveFail() {
    _saveFail++;
    if (_saveWarned) return;
    _saveWarned = true;
    try { notifyBig('存档未能写入 · 浏览器存储已满或被限制，请清理后再战'); } catch (_) {}
  }
  function writeSave() {
    save.stones = Math.round(save.stones || 0);
    let json;
    try { json = JSON.stringify(save); }
    catch (e) { noteSaveFail(); return false; }
    // 内容没变就别再写一遍：既省掉一次序列化后的同步写，也避免无意义地把备份往前推。
    // 注意这里不能因为「上次失败过」就跳过 —— 失败时 _savedRaw 没更新，json 必然不等，会重试。
    if (json === _savedRaw) return true;
    try {
      if (_savedRaw) { try { localStorage.setItem(SAVE_BAK, _savedRaw); } catch (_) {} }
      localStorage.setItem(SAVE_KEY, json);
      // 时间戳写失败不影响存档本身，所以单独 try，别让它把成功当失败
      try { localStorage.setItem(SAVE_AT_KEY, String(Date.now())); } catch (_) {}
      _savedRaw = json;
      if (_saveFail) { _saveFail = 0; _saveWarned = false; }
      return true;
    } catch (e) { noteSaveFail(); return false; }
  }
  loadSave();
  // 旧档迁移：原来那张「黑凤族领地」已经并进「木族领地」——
  // 原著里芝龙果、腾龙丹方都出在木族之行（黑凤族筱虹只是同行者）。
  // 打通过旧图的老存档按「木族已了」对待，不让人在白丢一张图之后又卡在门外。
  (function migrateArc1() {
    const cl = save.cleared || [], un = save.unlocked || [];
    let changed = false;
    if (cl.indexOf('heifeng') >= 0) {
      if (cl.indexOf('muzu') < 0) { cl.push('muzu'); changed = true; }
      if (un.indexOf('muzu') < 0) { un.push('muzu'); changed = true; }
    }
    // 已经破了炼虚的存档：这一段是按原著后补的（青罗沙漠 / 落日之墓 / 山腹 / 灵地 /
    // 木族 / 碧眼真蟾 / 天鹏圣地 / 冥河），人早就走过去了。整段记为已了，
    // 免得行迹图上留下「后面的图开了、中间这张还锁着」的窟窿；想重看重打随时能进。
    if (cl.indexOf('lianxu') >= 0) {
      for (const id of ['qinluo', 'anyuan', 'luori', 'shanku', 'tianyuan', 'lingdi', 'muzu', 'zhenchan', 'tianpeng', 'minghe']) {
        if (cl.indexOf(id) < 0) { cl.push(id); changed = true; }
        if (un.indexOf(id) < 0) { un.push(id); changed = true; }
      }
    }
    if (changed) writeSave();
  })();
  // 旧档迁移：灵界「合体 → 大乘」这一段（arc K）按原著重排成 19 图，
  // 原来只有 9 图且顺序不对（倚天城写成守住了、车骑恭写成敌人、小灵天错放在魔劫里）。
  // 已经进阶大乘的存档，人早就把这一段走完了 —— 整段记为已了，免得行迹图上留下
  // 「后面的图开了、中间九张还锁着」的窟窿；想重看重打随时能进。
  // 旧档迁移：人界四段按原著补了七张图 —— 野狼帮之围 / 嘉元城墨府（第一卷末到第二卷初）、
  // 妙音门天雷竹 / 青竹小轩入世二十年 / 古修遗址玄骨 / 雾中岛外星海 / 元瑶还魂术（结丹期）。
  // 旧档里这些图压根不存在，链一补就会卡在中间；按「他已经走到哪儿」逐段判定，
  // 走过哪一段就把那一段的新图整段记为已了，绝不留一串锁着的窟窿。
  (function migrateHumanArc() {
    const cl = save.cleared || [], un = save.unlocked || [];
    // 已经过了太南小会 → 野狼帮与嘉元城必已走过；已经结丹 → 妙音门必已走过；
    // 已过虚天殿 → 青竹小轩与古修遗址必已走过；已过外星海 / 阴冥之地 → 雾中岛 / 元瑶护法必已走过
    const gates = [
      ['tainan', ['yelang', 'jiayuan']],
      ['jiedan', ['miaoyin']],
      ['xutian', ['qingzhu', 'guxiu']],
      ['waihai', ['wuzhong']],
      ['yinming', ['yuanyao']]
    ];
    let changed = false;
    for (const [gate, ids] of gates) {
      if (cl.indexOf(gate) < 0) continue;
      for (const id of ids) {
        if (cl.indexOf(id) < 0) { cl.push(id); changed = true; }
        if (un.indexOf(id) < 0) { un.push(id); changed = true; }
      }
    }
    if (changed) writeSave();
  })();
  (function migrateArcK() {
    const cl = save.cleared || [], un = save.unlocked || [];
    if (cl.indexOf('sanjie') < 0) return;
    let changed = false;
    // 旧图改名（黄泉地火→镇魔锁、魔界大劫→苦灵岛）与新增图一并补上
    const arcK = ['liangzu', 'jiuxian', 'heiyu', 'longjia', 'shengdao', 'zhenling', 'mojie', 'diyuan2',
      'moban', 'huangquan', 'yitian', 'tianzhan', 'xueya', 'huanxiao', 'moyuan', 'modajie', 'lanpu', 'muzu2'];
    for (const id of arcK) {
      if (cl.indexOf(id) < 0) { cl.push(id); changed = true; }
      if (un.indexOf(id) < 0) { un.push(id); changed = true; }
    }
    if (changed) writeSave();
  })();
  // 旧档迁移：灵界「大乘」（arc L）这一段按原著补齐 10 张（大乘圣典 / 始印之地 / 灵族 / 小修罗界 /
  // 青元宫 / 冥河青元子 / 赫连商盟 / 天鼎宫 / 血天大陆 / 强者之战），并把终局段重新排了序。
  // 已经走到终局（围杀马良之后）的存档，人早把这一段走完了 —— 整段记为已了，免得中间留一串锁着的窟窿。
  (function migrateArcL() {
    const cl = save.cleared || [], un = save.unlocked || [];
    const L_ALL = ['sanjie', 'dashengdian', 'shiyin', 'lingzu', 'xiaoxiuluo', 'qingyuangong', 'minghe2', 'helian',
      'tiandinggong', 'xuetian', 'qiangzhe', 'xiaoling', 'zhenxian', 'jiujie', 'qunqiang', 'xianshi', 'zhangtianping', 'zhanxian',
      'diyi', 'huimoyuan', 'daoguo', 'renzu', 'fsjie', 'xianjie'];
    const DEEP = ['zhenxian', 'jiujie', 'qunqiang', 'xianshi', 'zhangtianping', 'zhanxian', 'huimoyuan', 'daoguo', 'renzu', 'fsjie', 'xianjie'];
    const hasDeep = DEEP.some(id => cl.indexOf(id) >= 0);
    if (!hasDeep) return;
    let changed = false;
    for (const id of L_ALL) {
      if (cl.indexOf(id) < 0) { cl.push(id); changed = true; }
      if (un.indexOf(id) < 0) { un.push(id); changed = true; }
    }
    if (changed) writeSave();
  })();
  // 老存档不必重开：读档即补，只补一次，且只在还卡在筑基门前（Lv36 之前）时才补。
  let pendingZhujiGift = false;
  (function backfillZhujiGift() {
    if (save.gift_zhuji) return;
    if ((save.cleared || []).indexOf('xuese') < 0) return;
    save.gift_zhuji = true;
    if (((save.cultivate && save.cultivate.level) || 1) < 36) {
      save.inventory.zhuji = (save.inventory.zhuji || 0) + 1;
      save.totalItems = (save.totalItems || 0) + 1;
      pendingZhujiGift = true;
    }
    writeSave();
  })();

  // 老存档补发：木族（旧版叫黑凤族领地）已通关，但旧版没在 boss 奖励里给《腾龙丹方》，
  // 导致化神→炼虚缺方、冲关无门、也找不到丹方去哪领。读档即补，只补一次：
  // 只要木族已清、且身上没有丹方，就发还一枚（丹方不毁、可反复开炉，多给无害）。
  // 新存档走正常 boss 奖励拿方，不会重复触发；已领过（gift_tenglong）或已持有也不重复补。
  let pendingTenglongGift = false;
  (function backfillTenglongRecipe() {
    if (save.gift_tenglong) return;
    save.gift_tenglong = true;
    if ((save.cleared || []).indexOf('muzu') < 0) { writeSave(); return; }
    if ((save.inventory.f_tenglong || 0) > 0) { writeSave(); return; }
    save.inventory.f_tenglong = 1;
    save.totalItems = (save.totalItems || 0) + 1;
    pendingTenglongGift = true;
    writeSave();
  })();

  // 老存档兜底：木族已清、天渊城洞府已在，但药圃里始终没芝龙果、袋里也一枚不剩
  // （旧版 boss 直接给成品丹、或后来两炉都炼废了）。那就直接往药圃补种一株 ——
  // 芝龙果全游戏只有木族之行那一枚，不补这一下，腾龙丹这条线就永远断在这里。
  // 只补一次；手里还有存果的走正常移栽（见 autoTransplant），不重复给。
  let pendingZhilongPlant = false;
  (function backfillZhilongSeed() {
    if (save.gift_zhilongguo) return;
    save.gift_zhilongguo = true;
    if ((save.cleared || []).indexOf('muzu') < 0) { writeSave(); return; }
    if (save.caves.indexOf('tycave') < 0) { writeSave(); return; }
    save.gardenSeed = save.gardenSeed || {};
    const seeded = save.gardenSeed.tygarden || [];
    if (seeded.indexOf('m_zhilongguo') >= 0) { writeSave(); return; }
    if ((save.inventory.m_zhilongguo || 0) > 0) { writeSave(); return; }
    save.gardenSeed.tygarden = seeded.concat(['m_zhilongguo']);
    pendingZhilongPlant = true;
    writeSave();
  })();

  // 老存档补发：万妙丹（heti）。
  // 旧版的修为引擎把升级循环写死在「lv < 150」，一到炼虚初期就再涨不上去；
  // 而合体关要修为 ≥ Lv199，于是永远判「修为未达」。偏偏这一关的万妙丹全篇只有广寒界授一枚
  // 且 noDrop、不可再得，旧版又是三成四的概率冲关、失败即被吞 —— 那一枚一旦赌输了，
  // 这个存档就再也拿不到第二枚，永久堵在天渊城。引擎的那两处已修（见 addCultivateXp 与 lingjie 的合体关），
  // 但已经被吞掉的丹补不回来，故读档兜底补发一枚。
  // 只补一次（gift_heti）：仅当「已到炼虚、未过合体、广寒界已通（丹的来路已走过）、身上一枚都没有」时才补。
  // 新档 / 正常档不受影响 —— 去广寒界正常领，或早已服丹破境（lv ≥ 200），都不重复给。
  let pendingHetiGift = false;
  (function backfillHetiPill() {
    if (save.gift_heti) return;
    const cl = save.cleared || [];
    const lv = (save.cultivate && save.cultivate.level) || 1;
    // 已过合体那一步：当年是正常领丹冲关的，本就不缺，只落标记不再补
    if (lv >= 200 || cl.indexOf('heti_guan') >= 0) { save.gift_heti = true; writeSave(); return; }
    // 还没到炼虚（未打到广寒界）：让他自己正常取丹，先不判定、也不落标记，日后读到再说
    if (lv < 150) return;
    // 广寒界还没通：丹还搁在玉台上，正常去取即可
    if (cl.indexOf('guanghan') < 0) return;
    save.inventory = save.inventory || {};
    // 身上还有万妙丹：不缺这一枚（合体关现已必成，留着就能过）
    if ((save.inventory.heti || 0) > 0) { save.gift_heti = true; writeSave(); return; }
    save.inventory.heti = (save.inventory.heti || 0) + 1;
    save.totalItems = (save.totalItems || 0) + 1;
    save.gift_heti = true;
    pendingHetiGift = true;
    writeSave();
  })();

  // 老存档：灵界「炼虚→合体」这一段按原著补了火瑚群岛、魔金山脉两张图，
  // 并把广寒界之后那一关挪到了元合岛。已经打到后头的存档不该被新图卡在门口：
  // 只要后继图已经开着或已经通关，就先把本图解出来（对正常存档是空操作）。
  (function backfillLingjieChain() {
    const cl = save.cleared || [], un = save.unlocked || [];
    let changed = false;
    for (const m of (window.MAPS || [])) {
      if (!m.next || un.indexOf(m.id) >= 0) continue;
      if (cl.indexOf(m.next) >= 0 || un.indexOf(m.next) >= 0) { un.push(m.id); changed = true; }
    }
    if (changed) writeSave();
  })();

  // 护体载体（slot:'guard'）自愈：每次读档核一遍，三件事。
  // 为什么要自愈：护体法宝是弹反的唯一载体，且全是 unique（不可卖、不可拆），
  // 一旦没了，战斗里那颗弹反键按下去就是死的 —— 这不是「代价」，是坏档。
  //   ① 旧版本的道陨会连护体一起抽进 deathLost：先原物捞回背包（护体法宝不离身）；
  //   ② 整个储物袋一件护体都没有 → 补发玄铁飞天盾（新档 / 转世 / 极端旧档都兜住）；
  //   ③ 护体槽空着 → 从「能戴的」里挑最强的一件替玩家佩上（不然键在、按不动）。
  (function ensureGuardCarriers() {
    const GUARD = (window.ITEMS || []).filter(it => it && it.slot === 'guard');
    if (!GUARD.length) return;
    save.inventory = save.inventory || {};
    let changed = false, back = 0, given = null;
    if (save.deathLost) {
      for (const mid in save.deathLost) {
        const rec = save.deathLost[mid];
        if (!rec || !rec.items) continue;
        for (const it of GUARD) {
          const n = Math.floor(+rec.items[it.id] || 0);
          if (n <= 0) continue;
          save.inventory[it.id] = (save.inventory[it.id] || 0) + n;
          save.totalItems = (save.totalItems || 0) + n;
          back += n; changed = true; delete rec.items[it.id];
        }
        if (!Object.keys(rec.items || {}).length) delete save.deathLost[mid];
      }
    }
    if (!GUARD.some(it => (save.inventory[it.id] || 0) > 0)) {
      save.inventory.g_xt_ftd = (save.inventory.g_xt_ftd || 0) + 1;
      save.totalItems = (save.totalItems || 0) + 1;
      given = Items.get('g_xt_ftd') || { name: '玄铁飞天盾' };
      changed = true;
    }
    save.equip = save.equip || {};
    if (!save.equip.guard) {
      const lv0 = save.cultivate.level || 1;
      const best = GUARD.filter(it => (save.inventory[it.id] || 0) > 0 && (it.req || 1) <= lv0)
        .sort((a, b) => (b.req || 1) - (a.req || 1))[0];
      if (best) { save.equip.guard = best.id; changed = true; }
    }
    save.gift_guard = true;
    if (changed) writeSave();
    if (back || given) setTimeout(function () {
      try {
        if (back) notify('道陨丢下的护体法宝 · 已归位（' + back + ' 件）');
        else notify('护体法宝归位 · ' + given.name + '　已佩上');
      } catch (e) {}
    }, 0);
  })();

  // 护体法宝「按通关记录」补发一次（20261118H）。
  // 事由：护体此前只有自带的三件，后来按原著补齐到十件，出处一律挂在各图的首通奖励上。
  // 老档早就把那些图打穿了 —— 首通奖励不会发第二回，于是「典籍上写着从这儿得的」永远拿不到。
  // 这一步只做一次（gift_guardAll），按 save.cleared 现查 reward.items 里 slot==='guard' 的东西。
  // 用 setTimeout(0)：本文件先于 js/sources.js 执行，而图奖励是 sources.js 在启动时补的 ——
  // 同步查会查到「还没挂上出处」的空表。
  setTimeout(function () {
    try {
      if (save.gift_guardAll) return;
      const items = window.ITEMS || [], maps = window.MAPS || [];
      const got = [];
      for (const m of maps) {
        if ((save.cleared || []).indexOf(m.id) < 0) continue;
        for (const id of ((m.reward && m.reward.items) || [])) {
          const it = items.find(x => x && x.id === id);
          if (!it || it.slot !== 'guard' || (save.inventory[id] || 0) > 0) continue;
          save.inventory[id] = (save.inventory[id] || 0) + 1;
          save.totalItems = (save.totalItems || 0) + 1;
          got.push(it);
        }
      }
      save.gift_guardAll = true;
      // 趁这次把槽里那件换成「现在能戴的最强」—— 新到手的法宝不该躺在包里吃灰
      const lv0 = save.cultivate.level || 1;
      const pool = items.filter(it => it && it.slot === 'guard' && (save.inventory[it.id] || 0) > 0 && (it.req || 1) <= lv0);
      const best = pool.sort((a, b) => (b.req || 1) - (a.req || 1))[0];
      const cur = (save.equip && save.equip.guard) ? items.find(x => x.id === save.equip.guard) : null;
      if (best && (!cur || (best.req || 1) > (cur.req || 1))) { save.equip = save.equip || {}; save.equip.guard = best.id; }
      writeSave();
      if (got.length) notify('护体法宝入库 · ' + got.map(x => x.name).join('、'));
    } catch (e) {}
  }, 0);

  // 老存档：在两张既有的图之间插了新图（青罗沙漠 / 落日之墓 / 山腹 / 灵地 / 木族 / 碧眼真蟾 / 天鹏圣地 / 冥河），
  // 新图的 unlock 是「上一张图」，而上一张老档早已通关 —— 但 unlocked 里没有它，就会白锁着。
  // 这里按同一口径补开：上一张已通关，这张就该开着（对正常存档是空操作）。
  (function backfillUnlockByPrev() {
    const cl = save.cleared || [], un = save.unlocked || [];
    let changed = false;
    for (const m of (window.MAPS || [])) {
      if (!m.unlock || un.indexOf(m.id) >= 0) continue;
      if (cl.indexOf(m.unlock) >= 0) { un.push(m.id); changed = true; }
    }
    if (changed) writeSave();
  })();

  // ---------- 游戏状态 ----------
  const G = {
    state: 'title',
    time: 0, kills: 0,
    player: null,
    partner: null,            // 双人联机：远程队友实体（P2 互相同步移动）
    coopRole: null,           // 联机角色：'host'（房主权威）/ 'client' / null（单人）—— 每帧按数据通路重算
    coopShared: false,        // 是否真的在共斗：同图 + 双方都在战斗/倒地。不同图就各打各的
    _coopDmgs: [],            // 房主侧：本周期对敌伤害飘字，随敌人快照发给客机
    _claimedDrops: null,      // 双人联机·客机：已领取的掉落 id（防重复拾取）
    _hostVacuum: false,       // 双人联机·客机：房主正自动收取战利品（Boss 战后）——暂停拾取瓜分
    _endSent: false,          // 双人联机：胜负广播是否已发（防重复）
    downT: 0, rescueT: 0,     // P6 倒地观战：倒了多久 / 队友救援进度（秒）
    mapId: null, map: null, diff: null,
    enemies: [], bullets: [], ebullets: [], fxBullets: [], gems: [], herbs: [], parts: [], texts: [], loot: [],
    tells: [],                // Boss 出招预警圈（画在地上，随前摇淡出）
    zones: [],                // 地面持续区：困阵 / 冰面 / 漩涡（招式落下后留在地上的那片「地方」）
    hazards: [],              // 持续型招式：光柱 / 横扫光刃 / 地刺。与 zones 不同，它们**真吃伤害**（按 tick 结算）
    spawnT: 0, nextEliteT: 100, eliteIdx: 0,
    boss: null, bossActive: false, bossSpawned: false, bossWarned: false,
    frostR: 0, shake: 0, flash: 0, god: false, ts: 1,
    // 20261111I：主循环的「自保」状态。safeMode = 连错 8 次，把特效全关先保住能玩；
    // lastErr 存最后一条异常栈 —— 手机上没有控制台，靠它才能事后定位（__FR.lastError()）。
    safeMode: false, lastErr: '',
    bonus: {}, realm: { dmg: 0, atk: 0, spd: 0 }, realmIdx: 0, realmHp: 0, gear: {},
    combo: 0, comboT: 0, hitStop: 0, lastCombo: -1, comboTier: 0,
    dashCd: 0,                 // 闪身冷却（秒）
    dashAt: -99,               // 上一次闪身时刻（对决 · 看破判定用）
    vacuumT: 0, pendingEnding: false, runLoot: [], lastAutoSave: 0, pickLeft: 0,
    outroPhase: 0,             // 收场 Boss（m.outroBoss）阶段：0 未起 / 1 追袭战中 / 2 已打退、演第二段收场
    shopTab: 'buy', shopCat: 'dan',
    caveId: null, caveTab: 'stat', diffPick: null,
    npcs: [], encT: 8,
    cam: { x: -W / 2, y: -H / 2 },
    decor: [], chunkMap: {},
    orbPos: [],
    activeDialog: null, dialogIdx: 0, dialogLines: null, dialogEnd: null, dialogId: null,
    dialogSynced: false, coopFrozen: false,   // 联机：镜像对话标记 / 等房主时的冻结
    settle: null,                             // 结算小舞台：两人在这儿自由走动、头顶飘表情
  };

  // ---------- 装备加成 ----------
  function gearBonus() {
    const out = {};
    for (const slot in save.equip) {
      const id = save.equip[slot];
      if (!id) continue;
      const it = Items.get(id);
      if (!it || !it.slot || !it.effect) continue;
      for (const k in it.effect) out[k] = (out[k] || 0) + it.effect[k];
    }
    // 同伴同行时的独有特性：人走了就没有，换人不叠加
    const mate = (window.MATES || []).find(m => m.id === save.mate);
    if (mate && mate.perk && mate.perk.stat) {
      out[mate.perk.stat] = (out[mate.perk.stat] || 0) + mate.perk.amount;
    }
    return out;
  }
  function equippedCount() { let n = 0; for (const k in save.equip) if (save.equip[k]) n++; return n; }

  // ---------- 玩家 ----------
  function newPlayer() {
    return {
      x: 0, y: 0, hp: 100, maxhp: 100, r: 9, spd: 96, level: 1, xp: 0, next: 6,
      iv: 0, dir: 1, skills: {}, t_sword: 0, t_fire: 0, t_nova: 0, orbAng: 0, hurtFlash: 0,
      moving: false, gait: 0, atkAnim: 0, atkCd: 0
    };
  }
  function skillLv(id) { return (G.player && G.player.skills[id]) || 0; }

  // ---------- 功法装配：学过不等于身上在用 ----------
  // c.skills  = 已习得（门 : 层数）
  // c.equipped = 已装配的「进攻型」功法（真正在身上出手的，上限随境界）
  // 被动功法（type: 'passive'）学会即常驻、不占装配槽：永远不进 c.equipped，也不受槽位限制。
  function cultObj() {
    if (!save.cultivate) save.cultivate = { level: 1, xp: 0, skills: {} };
    const c = save.cultivate;
    if (!c.skills) c.skills = {};
    if (!c.granted) c.granted = {};
    if (!c.equipped) c.equipped = [];
    return c;
  }
  function isPassiveOf(id) { return !!(window.isPassiveSkill && window.isPassiveSkill(id)); }
  function slotCapOf(lv) { return window.skillSlots ? window.skillSlots(lv) : 3; }
  function equippedOf() {
    const c = cultObj();
    return (c.equipped || []).filter(id => (c.skills[id] || 0) > 0 && !isPassiveOf(id));
  }
  function equipSkill(id) {
    const c = cultObj();
    if (!(c.skills[id] > 0)) { notify('这门尚未习得'); Sfx.warn(); return 'none'; }
    if ((c.equipped || []).some(isPassiveOf)) c.equipped = c.equipped.filter(x => !isPassiveOf(x));   // 老档：被动曾占过槽，顺手清掉
    if (isPassiveOf(id)) { notify('被动功法学会即常驻，不占装配槽'); return 'passive'; }
    const eq = c.equipped || (c.equipped = []);
    if (eq.indexOf(id) >= 0) { notify('这门已在身上'); return 'on'; }
    const cap = slotCapOf(Math.max(c.level || 1, save.best.level || 1));
    if (eq.length >= cap) { notify('身上只能同时运 ' + cap + ' 门'); Sfx.warn(); return 'full'; }
    eq.push(id); writeSave(); Sfx.buff();
    const d = window.skillById ? window.skillById(id) : null;
    notify('运起 · ' + (d ? d.name : id));
    return 'ok';
  }
  function unequipSkill(id) {
    const c = cultObj();
    if (isPassiveOf(id)) { notify('被动功法常驻在身，卸不掉'); return 'passive'; }
    const eq = c.equipped || [];
    const i = eq.indexOf(id);
    if (i < 0) { notify('这门不在身上'); return 'off'; }
    eq.splice(i, 1); writeSave(); Sfx.gem();
    const d = window.skillById ? window.skillById(id) : null;
    notify('卸下 · ' + (d ? d.name : id));
    return 'ok';
  }
  // 主力：优先保住攻击类的，其次看层数（被动常驻不占槽，不参与主力之争）
  function mainSkillOf() {
    const c = cultObj();
    let best = null, bs = -1;
    for (const k in c.skills) {
      if (isPassiveOf(k)) continue;
      const d = window.skillById ? window.skillById(k) : null;
      const v = (c.skills[k] || 0) + ((d && d.main) ? 100 : 0);
      if (v > bs) { bs = v; best = k; }
    }
    return best;
  }
  // 境界一破：旧功法全卸下，只留一门主力。要不要重新戴上，自己说了算
  function trimSkillsToMain() {
    const c = cultObj();
    const best = mainSkillOf();
    c.equipped = best ? [best] : [];
    writeSave();
    return c.equipped.slice();
  }
  // 剧情一次性所授的传世功法（unique 法诀）：失而不可复得，永不入「清掉」之列
  let _uniqueTaught = null;
  function isUniqueTaught(id) {
    if (!_uniqueTaught) {
      _uniqueTaught = {};
      for (const it of (window.ALL_ITEMS || [])) if (it && it.teach && it.unique) _uniqueTaught[it.teach] = true;
    }
    return !!_uniqueTaught[id];
  }
  // 玩家「手动研习」过的法诀（洞府研习 / 化开掉落手册，皆走 learnSkill）：一旦研习便永久在册，
  // 过图剪枝不清。与 unique-taught 同级豁免 —— 这正是「学习了就永久习得、随时可运起」的落点。
  // 注意：只豁免「手动研习」的，地图临图功法（buildPlayerSkills 直写，从不经 learnSkill）仍照旧可被剪。
  function isManualLearned(id) {
    const m = (save && save.learnedManuals) || {};
    return !!m[id];
  }
  // 地图打完：进攻型只留三门练得最精的（等级原样带去下张图），余者散去；
  // 被动功法学会即常驻，不占槽、不入剪枝（与传世 / 手动研习同级豁免）。
  // 同层随机留 —— 「随机保留三个升级最高的」；剧情传世功法不在此列。
  // 进图前运哪几门，照旧走「战前运功」自选，等级沿用。
  function pruneSkillsTop3() {
    const c = cultObj();
    const ids = Object.keys(c.skills).filter(id => (c.skills[id] || 0) > 0);
    const keep = [];
    const rest = [];
    for (const id of ids) ((isPassiveOf(id) || isUniqueTaught(id) || isManualLearned(id)) ? keep : rest).push(id);
    if (rest.length <= 3) {
      // 进攻型不过三门（被动与豁免项本来就不清），无需收敛
      return { kept: ids.length, cut: 0 };
    }
    rest.sort((a, b) => (c.skills[b] || 0) - (c.skills[a] || 0) || (Math.random() - 0.5));
    for (const id of rest.slice(0, 3)) keep.push(id);
    const cut = ids.length - keep.length;
    const next = {};
    for (const id of keep) next[id] = c.skills[id];
    c.skills = next;
    c.equipped = (c.equipped || []).filter(id => next[id] && !isPassiveOf(id));
    return { kept: keep.length, cut };
  }
  function buildPlayerSkills(lv, m) {
    const c = cultObj();
    // 地图给的起手功法只记进「已习得」，装不装由自己决定
    if (m && m.startSkills) for (const k in m.startSkills) c.skills[k] = Math.max(c.skills[k] || 0, m.startSkills[k]);
    const capB = (id) => window.skillCapById ? window.skillCapById(id, lv) : 99;
    const out = {};
    // 被动功法：学会即常驻，不占装配槽 —— 全部直接上身（只受境界层数上限封顶）
    for (const k in c.skills) {
      if ((c.skills[k] || 0) > 0 && isPassiveOf(k)) out[k] = Math.min(c.skills[k], capB(k));
    }
    // 进攻型：按装配槽位
    let eq = (c.equipped || []).filter(id => (c.skills[id] || 0) > 0 && !isPassiveOf(id));
    const cap = slotCapOf(lv);
    if (eq.length > cap) eq = eq.slice(0, cap);
    if (!eq.length) {
      const best = mainSkillOf();
      if (best) eq = [best];
    }
    c.equipped = eq.slice();
    for (const id of eq) out[id] = Math.min(c.skills[id], capB(id));
    return out;
  }
  function gb(k) { return (G.gear && G.gear[k]) || 0; }
  // 本局顿悟被动（C 卡）：只在当前这一局有效，不落盘。
  // 必须与永久加成 G.bonus 分开：共用会互相截断——
  // 永久加成封顶后，本局再叠的卡会被 Math.min 削平；本局叠高后吃一颗永久丹药也会被砍回上限。
  function rp(k) { return (G.runP && G.runP[k]) || 0; }
  // 一屏要多大半径才算「全屏拾取」：视口半对角线再放一点余量。
  // W/H 是逻辑视口且随设备伸展（480×864 起，长屏可到 480×1120），故实时算，不写死。
  function viewPickR() { return Math.sqrt(W * W + H * H) / 2 + 24; }
  // 视野判定：以镜头实际可视矩形为准（硬跟随下就是玩家身边这一屏）。
  // Boss 战后的自动收取只认这一屏之内的掉落；视野外的留在原地，不再全图扫荡。
  const VIEW_EDGE = 6;   // 四边余量：正好卡在屏幕边缘的那件，玩家看得见就该捡得到
  function inView(o) {
    if (!o) return false;
    const p = G.player || { x: 0, y: 0 };
    const cx = (G.cam && G.cam.x != null) ? G.cam.x : p.x - W / 2;
    const cy = (G.cam && G.cam.y != null) ? G.cam.y : p.y - H / 2;
    return o.x >= cx - VIEW_EDGE && o.x <= cx + W + VIEW_EDGE &&
           o.y >= cy - VIEW_EDGE && o.y <= cy + H + VIEW_EDGE;
  }
  // ---------- 驱物术的第二个功用：神念拾取 ----------
  // 顿悟池里「拾取范围 +30%」那张卡在上一轮被删了（它和「变强打怪」无关，属于噪音），
  // 但拾取本身不能没着落 —— 宝石飞不进来，玩家就得靠脚一个个去踩，走位压力反而变形。
  // 所以把它挂到驱物术上：御剑的同一条神念，顺手把四周的灵物摄过来。
  //
  // 曲线按「面积等分」而不是半径等分：每升一重多覆盖同样一片地，
  // 否则 1→2 重半径直接翻倍（体感突兀），5→6 重几乎没有变化（升级没回报）。
  //   1 重 20.4%  2 重 28.9%  3 重 35.4%  4 重 40.8%  5 重 45.6%  6 重 50.0%
  // 满级 50% 是相对「全屏拾取半径」（视口半对角线 +24）而言：
  // 480×864 上即 259px，比半屏宽（240）还多一点，左右两侧的掉落基本都能吸到。
  const SWORD_PICK_FULL = 0.50;   // 满级占全屏拾取半径的比例
  function swordPickupR() {
    // 局内读本局运转的驱物术（buildPlayerSkills 保证它一定在），局外（洞府面板）读修炼层数
    const p = G.player;
    const lv = (p && p.skills && p.skills.sword)
      || ((save.cultivate && save.cultivate.skills && save.cultivate.skills.sword) || 0);
    if (lv <= 0) return 0;
    const s = SKILLS.find(x => x.id === 'sword');
    const cap = (s && s.max) || 6;
    return viewPickR() * SWORD_PICK_FULL * Math.sqrt(Math.min(lv, cap) / cap);
  }
  // 驱物术升了一重：把神念圈再露一下，告诉玩家「御剑」确实让拾取范围变大了。
  // talk 为真才补一句 banner —— 境界授功那条有统一 banner，这里只闪圈不抢话。
  function bumpSwordPick(talk) {
    G.pickPulseAt = G.time;
    if (talk) banner('神念更广 · 拾取 ' + Math.round(pickupR()) + 'px');
  }
  // 被动加成全部走「功法属性」聚合：新旧被动功法一起算，练到几层就给几层的力
  function hasteMul() { return Math.pow(0.92, (passiveSum('atkSpd') + buffSum('atkSpd')) / 0.08); }
  function spdMul() { return 1 + rb('spd') + passiveSum('spd') + buffSum('spd') + G.realm.spd + gb('spd') + rp('spd'); }
  function atkMul() { return (1 / (1 + rb('atkSpd') + (G.bonus.atkSpd || 0) + gb('atkSpd') + G.realm.atk)) * (1 - charmBonus('atkSpd')); }
  function dmgMul() { return (1 + rb('dmg') + (G.bonus.dmg || 0) + gb('dmg')) * (1 + G.realm.dmg) * (1 + passiveSum('dmg') + buffSum('dmg')) * (1 + charmBonus('dmg')); }
  // 拾取半径原始值（不封顶）：装备/丹药/顿悟卡的加成可以一直往上叠
  // 基础值不再写死 46：驱物术练过就用它的神念半径当底子（见 swordPickupR），
  // 没练驱物术的走位才全靠脚。装备的 pickup 加成仍在这个底子上乘，不与技能冲突。
  function pickupBase() { return Math.max(46, swordPickupR()); }
  function pickupRaw() {
    return pickupBase() * (1 + passiveSum('pickup') + buffSum('pickup')) * (1 + rb('pickup') + (G.bonus.pickup || 0) + gb('pickup') + rp('pickup'));
  }
  // 实际拾取半径：叠到覆盖整屏就锁在「全屏」不再涨（再大也只是白算距离）
  function pickupR() { const r = pickupRaw(), full = viewPickR(); return r >= full ? full : r; }
  // 是否已能拾取整屏（含四角）
  function pickupFull() { return pickupRaw() >= viewPickR(); }
  function critChance() { return 0.05 + rb('crit') + (G.bonus.crit || 0) + gb('crit') + passiveSum('crit') + buffSum('crit') + charmBonus('crit'); }
  // 第118轮：随行者的护体罩罩到韩立时，也给他加一层减伤（仍受 0.62 硬顶）
  function armorRate() { return Math.min(0.62, rb('armor') + (G.bonus.armor || 0) + gb('armor') + passiveSum('armor') + buffSum('armor') + rp('armor') + allyGuardBonus() + charmBonus('armor')); }
  // 生命上限 = 基础 + 永久道具 + 境界累计 + 装备 + 葫芦功法
  // 形象跟着人走：袍色看境界，甲色看身上穿的护甲，封印了人就灰下去
  function heroTierOf(lv) {
    if (lv >= 112) return 4;
    if (lv >= 82) return 3;
    if (lv >= 56) return 2;
    if (lv >= 36) return 1;
    return 0;
  }
  function heroLook() {
    const lv = G.player ? G.player.level : ((save.cultivate && save.cultivate.level) || 1);
    const tier = heroTierOf(lv);
    const base = (window.HERO_ROBE || [])[tier] || { robe: '#3e8e4f', shade: '#27613a', belt: '#8a6a2a' };
    const armorId = save.equip ? save.equip.armor : null;
    const look = (window.ARMOR_LOOK && armorId && window.ARMOR_LOOK[armorId]) || base;
    // 修为被封印的这些年，人是灰的
    if (save.sealed) return { robe: '#4a4a4a', shade: '#343434', belt: '#6a5a3a' };
    return look;
  }
  function applyHeroSprite() {
    if (!window.buildHeroSprite) return;
    const look = heroLook();
    Sprites.hanli = window.buildHeroSprite(look);
    // 四类手绘帧一起换色：只换立绘不换帧，人一跑起来袍子就闪一下回炼气期的绿
    for (const action of ['run', 'idle', 'strike', 'hurt']) {
      const fr = window.buildHeroFrames ? window.buildHeroFrames(look, action) : null;
      if (fr) for (let i = 0; i < fr.length; i++) Sprites['hanli_' + action + i] = fr[i];
    }
  }

  function recalcMaxhp(keepPct) {
    const p = G.player; if (!p) return;
    const old = p.maxhp || 1;
    const ratio = keepPct ? U.clamp(p.hp / old, 0, 1) : -1;
    p.maxhp = Math.round((100 + rb('maxhp') + (G.bonus.maxhp || 0) + (G.realmHp || 0) + gb('maxhp') + passiveSum('maxhp') + rp('maxhp')) * (1 + charmBonus('maxhp')));
    // 五鬼锁魂这类封印：人被压着，气血也翻不上去
    if (save.sealed) p.maxhp = Math.round(p.maxhp * (save.sealed.hp || 0.5));
    // 天人有五衰：扛过来的衰还压在身上，气血先削一截
    const wu = wuPenalty();
    if (wu) p.maxhp = Math.round(p.maxhp * wu.hp);
    if (ratio >= 0) p.hp = p.maxhp * ratio;
    else p.hp = Math.min(p.hp, p.maxhp);
  }

  function xpNeed(level) { return Math.floor(5 + level * 2.6 + level * level * 0.14); }
  function realmName(lv) {
    let n = REALM_LAYERS[0].name;
    for (const r of REALM_LAYERS) { if (lv >= r.lv) n = r.name; else break; }
    return n;
  }

  // 永久加成：首局带入 save.bonuses，本局所得同时写回 save（跨地图不清零）
  function resetRunBonus() {
    G.bonus = {};
    G.runP = {};   // 本局顿悟被动，每局清零（不落盘、无上限）
    G._pickFullTold = 0;
    for (const k of BONUS_KEYS) G.bonus[k] = Math.min(BONUS_CAP[k], save.bonuses[k] || 0);
    G.bonus.maxhp = Math.min(BONUS_CAP.maxhp, save.bonuses.maxhp || 0);
  }
  function addBonus(k, v) {
    G.bonus[k] = Math.min(BONUS_CAP[k] || 99, (G.bonus[k] || 0) + v);
    save.bonuses[k] = Math.min(BONUS_CAP[k] || 99, (save.bonuses[k] || 0) + v);
  }
  function addRunBonus(k, v) { G.bonus[k] = Math.min(BONUS_CAP[k] || 99, (G.bonus[k] || 0) + v); }
  // 修为受创（CH361 救南宫屏被吸干真元）之后有一段重修期：经验翻倍，修回原层即止
  function clearWoundedIfDone() {
    if (save.wounded && (save.cultivate.level || 1) >= (save.wounded.to || 0)) {
      save.wounded = null;
      writeSave();
      try { banner('重修已毕 · ' + realmName(save.cultivate.level)); } catch (e) {}
    }
  }
  function gainXp(v) {
    if (!G.player) return;
    let mult = 1;
    if (save.wounded) {
      if ((save.cultivate.level || 1) >= (save.wounded.to || 0)) save.wounded = null;
      else mult = save.wounded.mult || 2;
    }
    G.player.xp += v * mult * (1 + rb('xpMul') + (G.bonus.xpMul || 0) + gb('xpMul') + passiveSum('xpMul') + buffSum('xpMul'));
  }

  // ---------- 限时增益：符箓 / 丹药服下，一段时间内属性见长，到点自行散去 ----------
  function buffSum(k) {
    let v = 0;
    for (const b of (G.buffs || [])) if (b.stat === k && b.t > 0) v += b.amount;
    return v;
  }
  function addBuff(stat, amount, dur, name, icon) {
    if (!G.buffs) G.buffs = [];
    // 同名增益只续时间、不叠数值，免得连吃几颗就失控
    const same = G.buffs.find(b => b.stat === stat && b.name === name);
    if (same) { same.t = Math.max(same.t, dur || 15); same.amount = Math.max(same.amount, amount); }
    else G.buffs.push({ stat: stat, amount: amount, t: dur || 15, dur: dur || 15, name: name || '', icon: icon || '✨' });
    renderBuffs();
  }
  function tickBuffs(dt) {
    if (!G.buffs || !G.buffs.length) return;
    for (let i = G.buffs.length - 1; i >= 0; i--) {
      G.buffs[i].t -= dt;
      if (G.buffs[i].t <= 0) G.buffs.splice(i, 1);
    }
    // 秒数变了才重绘，别每帧都动 DOM
    // 第115轮：签面不再显秒数，不必每秒重建 DOM；但仍要认「到期」这个变化，
    // 否则 buff 归零后签会残留在屏上。用 t>0 的布尔代替秒数参与签名。
    const sig = G.buffs.map(b => b.name + b.stat + (b.t > 0 ? '1' : '0')).join('|');
    if (sig !== G._buffSig) { G._buffSig = sig; renderBuffs(); }
  }
  function renderBuffs() {
    if (!elBuffrow) return;
    const bs = (G.buffs || []).filter(b => b.t > 0);
    if (!bs.length) { elBuffrow.innerHTML = ''; elBuffrow.style.display = 'none'; return; }
    elBuffrow.style.display = 'flex';
    elBuffrow.innerHTML = bs.map(b => {
      const nm = { dmg: '伤', spd: '速', crit: '暴', armor: '御', regen: '回', pickup: '拾', xpMul: '修', atkSpd: '急', drop: '落' }[b.stat] || '益';
      const amt = b.stat === 'drop' ? ('+' + b.amount) : ('+' + Math.round(b.amount * 100) + '%');
      // 签面只留一个单字：不显图标、不显数字。完整名 / 加成 / 剩余秒数都放进 title（桌面可查）
      return '<div class="bpip" title="' + b.name + '　' + nm + amt + '　剩余 ' + Math.ceil(b.t) + ' 秒"><b>' + nm + '</b></div>';
    }).join('');
  }
  function curDiff() { return G.diff || DIFFICULTIES[0]; }
  // ---------- 难度词缀（P1-5） ----------
  // 三档难度原来只是「同样的玩法、不同的倍率」。词缀把它变成规则：同样是死境，
  // 进去之前就得知道妖物染了煞、人人都带罩 —— 该换雷系还是该带血灵钻，是进图前想的事。
  // 汇总成 G.affix 一份，各处只读它，不再各自去翻 DIFFICULTIES 数组。
  function applyAffixes(d) {
    const list = ((d && d.affixes) || []).map(a => window.affixById ? window.affixById(a) : null).filter(Boolean);
    const A = { list: list, ids: (d && d.affixes) || [] };
    for (const a of list) {
      if (a.packMul) A.packMul = (A.packMul || 1) * a.packMul;
      if (a.shaGain) A.shaGain = (A.shaGain || 1) * a.shaGain;
      if (a.eliteAt) A.eliteAt = Math.min(A.eliteAt == null ? 1e9 : A.eliteAt, a.eliteAt);
      if (a.elitePair) A.elitePair = true;
      if (a.wardFrac) A.wardFrac = Math.max(A.wardFrac || 0, a.wardFrac);
      if (a.wardAll) A.wardAll = true;
      if (a.attrBias) A.attrBias = a.attrBias;
    }
    G.affix = A;
    return A;
  }
  function affixTag() { return (G.affix && G.affix.list.length) ? G.affix.list : []; }
  // 词缀的一句话说明（给战前择功法那一屏用）。
  // 为什么不做成进图 banner：banner 是单通道的，进门那一瞬已经有「境界 · 筑基中期」在讲，
  // 两条挤在一起必有一条被顶掉；而战前面板本来就是「这一趟带什么功法」的决策点，
  // 词缀放在那儿，跟属性提示挨着看，正好是一句话。
  function affixIntroText(diffId) {
    // 战前面板出现在 G.diff 落定之前（beginMap → openPreFight → startMap），
    // 所以不能读 G.affix：那是上一张图的。按「玩家刚选的那一档」现算。
    const d = diffById(diffId || save.lastDiff || 'easy');
    const l = ((d && d.affixes) || []).map(a => window.affixById ? window.affixById(a) : null).filter(Boolean);
    return l.length ? ('此境 · ' + l.map(a => a.name).join(' · ')) : '';
  }
  // ---------- 天时异变 · 三关试炼（20261219I） ----------
  // 天时：每张战斗图一局一条时令规则（雷雨 / 血月 / 雾瘴 / 煞潮 / 妖王巡山），数据在 js/trials.js。
  // 三关试炼：通关 / 历练 / 破法 三枚星印，只记最好成绩，不卡主线、不重复发奖。
  function isBattleRunMap(m) {
    return !!m && (m.type === 'combat' || m.type === 'boss' || m.type === 'chase');
  }
  function weatherMod(k) { return (G.weather && G.weather[k]) || 1; }
  function weatherAttrBoost(attr) {
    const w = G.weather;
    if (!w || !w.attrBoost || !attr) return 1;
    return w.attrBoost[attr] || 1;
  }
  function renderWeather() {
    if (!elWeatherTag) return;
    const w = G.weather;
    if (!w) { elWeatherTag.classList.remove('on'); elWeatherTag.innerHTML = ''; elWeatherTag.style.color = ''; elWeatherTag.title = ''; return; }
    elWeatherTag.classList.add('on');
    elWeatherTag.style.color = w.color || '';
    elWeatherTag.innerHTML = '<b>天时</b><i>' + w.name + '</i>';
    elWeatherTag.title = w.desc || '';
  }
  function trialGoalsFor(m) {
    const fam = window.trialFamilyOf ? window.trialFamilyOf(m) : 'combat';
    const g = window.trialGoalOf ? window.trialGoalOf(m) : { key: 'combat', name: '破法', desc: '弹反格开两次' };
    const famGoal = fam === 'boss' ? '格开一次，或打断蓄势' : (fam === 'combat' ? '弹反格开两次' : '全程未倒地');
    const par = window.trialParTimeOf ? window.trialParTimeOf(m) : 70;
    return {
      fam: fam, par: par, goal: g,
      rows: [
        { k: 'clear', name: '通关', desc: '了结此局' },
        { k: 'train', name: '历练', desc: '无伤或 ' + par + ' 息内' },
        { k: 'goal', name: g.name, desc: famGoal }
      ]
    };
  }
  function evalTrials(m, blocked) {
    const tg = trialGoalsFor(m);
    if (blocked) {
      return { fam: tg.fam, par: tg.par, goal: tg.goal, rows: tg.rows.map(r => Object.assign({ ok: false }, r)), mask: 0, stars: 0, justMask: 0, newStars: 0, bestMask: 0, firstAll: false };
    }
    const st = G.stats || {};
    const mask = window.trialMaskOf ? window.trialMaskOf(m, st, G.time) : 1;
    const rows = [
      Object.assign({}, tg.rows[0], { ok: !!(mask & 1) }),
      Object.assign({}, tg.rows[1], { ok: !!(mask & 2) }),
      Object.assign({}, tg.rows[2], { ok: !!(mask & 4) })
    ];
    save.trials = save.trials || {};
    const prev = (save.trials[m.id] && typeof save.trials[m.id] === 'object') ? save.trials[m.id] : null;
    const prevMask = (prev && typeof prev.m === 'number') ? (prev.m & 7) : 0;
    const newMask = prevMask | mask;
    const justMask = mask & ~prevMask;
    const prevBestT = (prev && +prev.bestT) || 0;
    const tNow = +G.time.toFixed(1);
    const bestT = prevBestT > 0 ? Math.min(prevBestT, tNow) : tNow;
    save.trials[m.id] = { m: newMask, bestT: bestT, at: Date.now() };
    return {
      fam: tg.fam, par: tg.par, goal: tg.goal, rows: rows, mask: mask,
      stars: ((mask & 1) ? 1 : 0) + ((mask & 2) ? 1 : 0) + ((mask & 4) ? 1 : 0),
      justMask: justMask,
      newStars: ((justMask & 1) ? 1 : 0) + ((justMask & 2) ? 1 : 0) + ((justMask & 4) ? 1 : 0),
      bestMask: newMask, firstAll: newMask === 7 && prevMask !== 7
    };
  }
  function trialStarsHtml(m) {
    if (!isBattleRunMap(m) || !save.trials) return '';
    const tr = save.trials[m.id];
    if (!tr || typeof tr.m !== 'number') return '';
    const mk = tr.m & 7;
    const one = k => (mk & k) ? '<b>★</b>' : '<b class="off">☆</b>';
    return '<div class="mc-trials">试炼 ' + one(1) + one(2) + one(4) + '</div>';
  }
  function renderVictoryTrials() {
    if (!elVictoryTrial) return;
    const tr = G.trialResult;
    if (!tr) { elVictoryTrial.style.display = 'none'; elVictoryTrial.innerHTML = ''; return; }
    elVictoryTrial.style.display = 'block';
    const nh = tr.newStars > 0 ? '　·　新得 ' + tr.newStars + ' 星' : '';
    elVictoryTrial.innerHTML =
      '<div class="vt-head">三关试炼　<b>' + tr.stars + ' / 3</b>' + nh + (tr.firstAll ? '　·　三关全过' : '') + '</div>' +
      '<div class="vt-row">' + tr.rows.map((r, i) => {
        const just = !!(tr.justMask & (1 << i));
        return '<div class="vt-star' + (r.ok ? ' got' : '') + (just ? ' just' : '') + '" title="' + r.desc + '"><i>' + (r.ok ? '◆' : '◇') + '</i><b>' + r.name + '</b><em>' + r.desc + '</em></div>';
      }).join('') + '</div>';
  }
  // ---------- 功法觉醒 · 流派共鸣 · 本命法相（20261219J） ----------
  // 觉醒：一门功法在本境界练到封顶（skillCapById）即质变，记进 save.awakens 永不回退；
  //  进攻型在 fireWeapons / updateAuras 出手前由 awakenAtk 改一份配置副本（不动原表），
  //  被动型在 passiveSumRaw 里按 1.5 倍累加。
  function isAwakened(id) { return !!(save.awakens && save.awakens[id]); }
  function checkAwaken(id) {
    if (!id || !save.awakens || save.awakens[id]) return false;
    const s = window.skillById ? window.skillById(id) : null;
    if (!s || !G.player || !G.player.skills) return false;
    const lv = G.player.skills[id] || 0;
    if (lv <= 0) return false;
    const cap = window.skillCapById ? window.skillCapById(id, G.player.level || 1) : (s.max || 99);
    if (lv < cap) return false;
    save.awakens[id] = 1;
    const info = window.awakenInfoOf ? window.awakenInfoOf(s) : { name: '觉醒', desc: '' };
    bsubNote('功法觉醒 · ' + s.name + ' · ' + info.name + '（' + info.desc + '）', 3600);
    Sfx.levelup();
    return true;
  }
  function checkAwakens() {
    if (!G.player || !G.player.skills || !save.awakens) return 0;
    let n = 0;
    for (const id in G.player.skills) if (checkAwaken(id)) n++;
    return n;
  }
  function awakenAtk(id, a) {
    if (!a || !isAwakened(id) || !window.awakenPatch) return a;
    const s = window.skillById ? window.skillById(id) : null;
    if (!s || !s.atk) return a;
    return window.awakenPatch(s, a);
  }
  // 流派共鸣：身上运转的功法（被动常驻 + 已装配进攻型）里，同系满 3 门成一派，各给一条全局面板加成。
  function activeResonances() {
    return (window.resonancesOf && G.player && G.player.skills) ? window.resonancesOf(G.player.skills) : [];
  }
  function phaseCount() { return (save.phases && typeof save.phases === 'object') ? Object.keys(save.phases).length : 0; }
  // 共鸣 + 法相合起来的全局面板加成（dmg / atkSpd / crit / armor / maxhp / shaGain）
  function charmBonus(k) {
    if (!k) return 0;
    let v = 0;
    for (const r of activeResonances()) if (r.bonus && r.bonus[k]) v += r.bonus[k];
    if (k === 'dmg' || k === 'maxhp') v += Math.min(window.PHASE_CAP || 0.3, phaseCount() * (window.PHASE_PER || 0.015));
    return v;
  }
  function renderCharms() {
    if (!elSchoolTag) return;
    const rs = activeResonances();
    const pc = phaseCount();
    if (!rs.length && !pc) { elSchoolTag.classList.remove('on'); elSchoolTag.innerHTML = ''; elSchoolTag.removeAttribute('title'); return; }
    let html = '';
    for (const r of rs) {
      html += '<span class="st-item" title="' + r.desc + '（同系 ' + r.count + ' 门）"><b>共鸣</b><i style="color:' + (r.color || '') + '">' + r.res + '</i></span>';
    }
    if (pc) {
      html += '<span class="st-item" title="本命法相 ' + pc + ' 尊：每尊全伤害与气血 +1.5%（上限 +30%），战斗中每 ' + (window.PHASE_CD || 12) + ' 息现身一击"><b>法相</b><i>×' + pc + '</i></span>';
    }
    elSchoolTag.innerHTML = html;
    elSchoolTag.classList.add('on');
  }
  // 本命法相：首通带首领的战斗图铸一尊（finishMap 记账），之后每张战斗图定时现身一击。
  function renderVictoryPhase() {
    if (!elVictoryPhase) return;
    const pn = G.phaseNew;
    if (!pn) { elVictoryPhase.style.display = 'none'; elVictoryPhase.innerHTML = ''; return; }
    elVictoryPhase.style.display = 'block';
    const pct = Math.min(30, pn.n * 1.5).toFixed(1).replace(/\.0$/, '');
    elVictoryPhase.innerHTML =
      '<div class="vp-head">本命法相　<b>斩「' + pn.name + '」· 铸成法相</b></div>' +
      '<div class="vp-sub">第 ' + pn.n + ' 尊 · 全伤害与气血各 +' + pct + '% · 战斗中每 ' + (window.PHASE_CD || 12) + ' 息现身一击</div>';
  }
  function phaseCardHtml(m) {
    if (!m || !save.phases || !save.phases[m.id]) return '';
    return '<div class="mc-phase">法相 · ' + ((save.phases[m.id] && save.phases[m.id].n) || m.name || '') + '</div>';
  }
  function doPhaseStrike() {
    const p = G.player; if (!p) return false;
    const n = phaseCount(); if (!n) return false;
    const t = nearestEnemyFrom(p.x, p.y, 9999);
    if (!t) return false;
    const R = window.PHASE_R || 96;
    const dmg = (G.realm.dmg * 70 + 10) * 5 * (1 + 0.06 * Math.min(10, n));
    G.parts.push({ ring: true, x: t.x, y: t.y, r: 12, maxr: R, life: 0.36, maxlife: 0.36, color: '#ffe6a8' });
    G.parts.push({ ray: true, x: p.x, y: p.y, ang: Math.atan2(t.y - p.y, t.x - p.x), len: Math.hypot(t.x - p.x, t.y - p.y), life: 0.22, maxlife: 0.22, color: '#ffe6a8' });
    spawnText(t.x, t.y - (t.r || 12) - 24, '法相', '#ffe6a8', 18, { punch: true, stroke: true });
    for (const e of allEnemies()) if (U.dist(t.x, t.y, e.x, e.y) < R + (e.r || 0)) damageEnemy(e, dmg, { attr: 'wu' });
    G.phaseStrikes = (G.phaseStrikes || 0) + 1;
    return true;
  }
  function tickPhase(dt) {
    if (G.state !== 'play' || !phaseCount()) return;
    if (!(G.phaseCd > 0)) G.phaseCd = (window.PHASE_CD || 12) * 0.5;   // 开场 6 息先亮一次，别等满 12 息
    G.phaseCd -= dt;
    if (G.phaseCd > 0) return;
    if (doPhaseStrike()) G.phaseCd = window.PHASE_CD || 12;
    else G.phaseCd = 1.2;   // 屏内没敌，隔一秒再找
  }
  // ---------- 伏诛演出（20261219I） ----------
  // 主 Boss 倒下的一刻：斜墨斩 + 朱印「伏诛」+ 该图原著伏诛句，约 1.6 秒自散；
  // 不新增等待、不动结算流程 —— 只是把现有的 vacuumT 1.7 秒窗口填成一记收刀定格。
  function killQuoteOf(mapId) {
    const arr = (window.BATTLE_SUBS && window.BATTLE_SUBS[mapId]) || [];
    for (let i = 0; i < arr.length; i++) if (arr[i] && arr[i].at === 'kill') return arr[i].text || '';
    return '';
  }
  function killScenePlay(name, quote) {
    if (!elKillScene) return;
    if (elKillName) elKillName.textContent = name || '';
    if (elKillQuote) elKillQuote.textContent = quote || '';
    elKillScene.classList.remove('on');
    // 重启动画：读一次 offsetWidth 强制回流（只在伏诛这一瞬发生）
    void elKillScene.offsetWidth;
    elKillScene.classList.add('on');
    clearTimeout(killScenePlay._t);
    killScenePlay._t = setTimeout(function () { if (elKillScene) elKillScene.classList.remove('on'); }, 1620);
  }
  function killSceneHide() {
    clearTimeout(killScenePlay._t);
    if (elKillScene) elKillScene.classList.remove('on');
  }
  // 当前修为（战斗中取角色等级，否则取存档长期修为）
  function curLevel() { return G.player ? G.player.level : (save.cultivate.level || 1); }
  // 御空：原著里筑基才可御器飞行，结丹后不必踩剑、灵气自托。
  // 炼气期（前三图）不开放；筑基起可按「御」起飞，出剧情安全地界也会自动起飞。
  const FLY_LV = 36, FLY_AURA_LV = 56;
  function flightUnlocked() { return curLevel() >= FLY_LV; }
  function flightKind() { return curLevel() >= FLY_AURA_LV ? 'aura' : 'sword'; }
  // req 存的是等级值，对外显示成境界。判定也按「那一层的起始等级」算，
  // 否则会出现「需炼气期二层」而人已在炼气期二层却按不动的情况。
  function reqLv(n) {
    if (!n) return 1;
    let lv = 1;
    for (const r of REALM_LAYERS) { if (r.lv <= n) lv = r.lv; else break; }
    return lv;
  }
  function canUse(item) { return !item || !item.req || curLevel() >= reqLv(item.req); }

  function addToBag(item, opts) {
    // 世上只此一件的东西（大衍诀、青元剑诀、虚天残图、血玉蜘蛛卵、噬金虫袋…）：
    // 有了就不再有第二件。掉落的池子里本来就没有，这里再拦一道 —— 捡、买、换、炼都得过这道门。
    if (item.unique && (save.inventory[item.id] || 0) > 0) {
      if (!opts || !opts.silent) {
        bsubNote('此物只此一件 · 身上已有');
        Sfx.warn();
      }
      return false;
    }
    save.inventory[item.id] = (save.inventory[item.id] || 0) + 1;
    save.totalItems = (save.totalItems || 0) + 1;
    if (!opts || !opts.silent) {
      itemToast(item);
      if (item.rarity >= 2) Sfx.buff(); else Sfx.gem();
    }
    return true;
  }

  // 道具入袋 / 生效。装备类只入袋（需到洞府佩上），境界不足则看得见用不上
  function applyItem(item, opts) {
    if (!item) return;
    // 虫卵 / 兽卵：孵出来进灵兽袋（装不下就先收着，不白丢）
    if (item.hatch) {
      const d = petDefOf(item.hatch);
      const r = addPet(item.hatch);
      if (r === 'ok') { bsubNote('孵出一只 · ' + (d ? d.name : item.hatch) + '　已入灵兽袋'); Sfx.buff(); return; }
      if (r === 'full') {
        save.inventory[item.id] = (save.inventory[item.id] || 0) + 1;
        save.totalItems = (save.totalItems || 0) + 1;
        bsubNote('灵兽袋装不下 · 卵先收着'); Sfx.warn(); return;
      }
      return;   // 已有一只，或表里没这只宠
    }
    const silent = opts && opts.silent;
    const noRun = opts && opts.noRun;
    const p = G.player, e = item.effect || {};
    // 法诀 / 功法类：化开就学会一门功法，不入储物袋（章节奖励、怪物掉落都走这里）
    if (item.teach) {
      const d = window.skillById ? window.skillById(item.teach) : null;
      if (!d) return;
      if (cultObj().skills[item.teach]) { if (!silent) { bsubNote('这门已学过'); Sfx.warn(); } return; }
      learnSkill(item.teach);
      return;
    }
    // 同伴类（炼尸术残卷 → 曲魂）：用掉就入册，不入储物袋，和法诀一个规矩
    if (item.grantsMate) {
      const r = addMate(item.grantsMate);
      const md = (window.MATES || []).find(x => x.id === item.grantsMate);
      if (r === 'ok') {
        if (!silent) { bsubNote('入册 · ' + (md ? md.name : item.grantsMate)); Sfx.buff(); }
      } else {
        // 已在册：从储物袋里拿出来的那份还回去，别白瞎一张残卷
        if (opts && opts.fromBag) {
          save.inventory[item.id] = (save.inventory[item.id] || 0) + 1;
          save.totalItems = (save.totalItems || 0) + 1;
        }
        if (!silent) { bsubNote('此人已在册'); Sfx.warn(); }
      }
      return;
    }
    if (item.mat) { if (p) G.matGain = (G.matGain || 0) + 1; }
    else if (!noRun && p) G.runLoot.push(item.id);

    if (item.slot) {
      addToBag(item, opts);
      if (!silent) spawnText(p ? p.x : 0, p ? p.y - 30 : 0, '需至洞府佩戴', '#c9b27a', 12);
      return;
    }
    if (!canUse(item)) {
      addToBag(item, { silent: true });
      if (!silent) {
        itemToast(item);
        Sfx.warn();
      }
      return;
    }

    if (e.maxhp) {
      const room = Math.max(0, BONUS_CAP.maxhp - (save.bonuses.maxhp || 0));
      const add = Math.min(e.maxhp, room);
      save.bonuses.maxhp = (save.bonuses.maxhp || 0) + add;
      if (p) { recalcMaxhp(); p.hp += add; }
    }
    for (const k of BONUS_KEYS) if (e[k]) addBonus(k, e[k]);
    // 限时增益：符箓催动、丹药服下，一段时间属性见长，时辰一过自行散去
    if (item.buffs) for (const bf of item.buffs) addBuff(bf.stat, bf.amount, bf.dur, item.name, item.icon);
    if (p) {
      if (e.healPct) p.hp = Math.min(p.maxhp, p.hp + p.maxhp * e.healPct);
      if (e.xp) gainXp(e.xp);
    }
    // fromBag：从储物袋里拿出来用的（快捷栏、洞府服用），不再往回加一件
    const fromBag = opts && opts.fromBag;
    if (!fromBag) {
      save.inventory[item.id] = (save.inventory[item.id] || 0) + 1;
      save.totalItems = (save.totalItems || 0) + 1;
    }
    if (!silent) {
      itemToast(item);
      if (item.rarity >= 2) Sfx.buff(); else Sfx.gem();
    }
  }
  // 灵界（V8 之后的四篇）：战利品池要与灵界的「修为段」对齐。
  // 不这么分的话，炼虚修士在魔界砍死一头魔兽，地上能躺一把精铁短剑 —— 这是硬伤。
  const LINGJIE_ARCS = ['I', 'J', 'K', 'L'];
  const XIANJIE_ARCS = ['M'];
  function inLingjie() { return !!(G.map && LINGJIE_ARCS.indexOf(G.map.arc) >= 0); }
  // 仙界篇（arc M）：卷一在灵寰界，韩立带伤藏拙，成品只出真仙级往上的东西。
  function inXianjie() { return !!(G.map && XIANJIE_ARCS.indexOf(G.map.arc) >= 0); }
  // 灵界成品池最低门槛：跟着地图修为段走 —— 初入灵界（木族/黑凤旧账）72（化神旧宝），越往魔界/魔源海越往上抬，
  // 到小灵天之后封顶 160。这样渡劫前后掉的是飞升带下来的旧宝，魔界深处掉的才是灵界本地器物。
  function lootMinReq() {
    if (inXianjie()) return 420;          // 仙界档：真仙级往上，灵寰界的破烂一件不出
    if (!inLingjie()) return 0;
    const base = (G.map && G.map.startLevel) || 132;
    // 420 段（真仙关）封顶抬到 360：此前封在 160，终局首领只能掉化神旧宝。
    // 前提是先补足 360+ 的可掉成品（元合五极山/净灵莲/两仪微尘阵/万年金桑液），
    // 否则这一档的池子会空、只剩材料掉。
    return Math.min(360, Math.max(72, base - 60));
  }
  // 掉落的「境界带」：req 必须落在怪物自身境界上下，不许低阶怪爆高阶成品。
  // 以前人界完全不设带（lootMinReq=0、maxReq=0），炼气图 Boss 也能摸到 req112 的极品灵石 ——
  // 原著没有「小怪爆神装」，妖兽按阶出材料/妖丹，法宝只从首领、古修遗骸与机缘来。
  // 分档：
  //   人界小怪/精英 —— 上限 startLevel+20，下限仍 0（低阶符箓照常掉，只是高阶图不会倒捡炼气货）
  //   人界首领     —— startLevel-30 ~ startLevel+20；30 级向下借是「古修遗物」，20 级向上是极限
  //   灵界/仙界   —— 沿用 lootMinReq / startLevel+40：这两段的池子本就稀薄，收太紧会只剩材料。
  //                  小怪/精英一律只掉灵物（下一节），成品只由首领出。
  // 跨境界的重要道具不靠随机：一律 unique/noDrop + 地图 reward（剧情机缘），见 canon/loot_tier.md。
  function lootReqBand(tier) {
    const base = (G.map && G.map.startLevel) || 1;
    if (inXianjie()) return { minReq: 420, hardMinReq: 420, maxReq: base + 40 };
    if (inLingjie()) {
      const floor = lootMinReq();
      return { minReq: floor, hardMinReq: floor, maxReq: base + 40 };
    }
    if (tier >= 2) {
      const floor = Math.max(0, base - 30);
      return { minReq: floor, hardMinReq: floor, maxReq: base + 20 };
    }
    return { minReq: 0, hardMinReq: 0, maxReq: base + 20 };
  }

  function dropLoot(x, y, tier) {
    const d = curDiff();
    if (inLingjie() || inXianjie()) {
      // 灵界的小怪身上没有法器，只有灵物 —— 这不是数值妥协，是原著逻辑：
      // 灵界讲族、讲灵物、讲灵石，修士之间靠换与抢，不靠杀怪爆装备。
      if (tier < 2) { dropMat(x, y, 1); return; }
      // 首领才带得动法宝级的旧物；且绝不降到元婴以下的破烂
      const item = Items.roll(2, d.rarity || 0, lootReqBand(tier));
      if (item) G.loot.push({ x, y, r: 9, bob: Math.random() * 6.28, item });
      else dropMat(x, y, 1);
      return;
    }
    const item = Items.roll(tier, d.rarity || 0, lootReqBand(tier));
    if (item) G.loot.push({ x, y, r: 9, bob: Math.random() * 6.28, item });
  }
  // 材料掉落：优先按「这只怪身上该有什么」，没有才退回地图物产
  function dropMat(x, y, cnt, src) {
    const pool = (src && src.length) ? src : ((G.map && G.map.mats) || []);
    if (!pool.length) return 0;
    // 霓裳草撒下去，妖气顺着水走：时辰内每只妖多落一份材料
    const bait = buffSum('drop') > 0 ? 1 : 0;
    let n = 0;
    for (let i = 0; i < (cnt || 1) + bait; i++) {
      const m = Items.get(U.pick(pool));
      if (!m) continue;
      const a = Math.random() * 6.28, dd = U.rand(6, 26);
      G.loot.push({ x: x + Math.cos(a) * dd, y: y + Math.sin(a) * dd, r: 8, bob: Math.random() * 6.28, mat: true, item: m });
      n++;
    }
    return n;
  }
  // ---------- 破境药材保底 ----------
  // 破境丹成算低（原著口径：宗师炼拿手的那味也只有一半，筑基丹这里定到一成），
  // 若还靠零散掉率一粒粒凑料，一炉的料要刷好几遍图，玩着只剩耗时间。
  // 所以按 sources.js 里的 ALCH_ZONES 发配额：一趟图按难度匀出 3/5/8 套丹料，
  // 边打边落，Boss 倒时把剩下的补齐 —— 走一趟就够开几炉。
  function dropOneMat(x, y, id) {
    const m = Items.get(id);
    if (!m) return false;
    const a = Math.random() * 6.28, dd = U.rand(8, 30);
    G.loot.push({ x: x + Math.cos(a) * dd, y: y + Math.sin(a) * dd, r: 8, bob: Math.random() * 6.28, mat: true, item: m });
    return true;
  }
  function alchLeft() {
    const a = G.alch; if (!a) return 0;
    return a.plan.reduce((s, c) => s + c[1], 0);
  }
  // 破境药材的「基础配额」：按「本图 → 丹方」表算这一趟该有多少味料。
  // 这个数就是保底 —— 随机增幅只往上走，从不往下扣。
  function buildAlchPlan(mapId, diff, wet) {
    const zones = (window.ALCH_ZONES || []).filter(z => z.map === mapId);
    if (!zones.length || !window.Recipes) return null;
    const di = Math.max(0, DIFFICULTIES.indexOf(diff || DIFFICULTIES[0]));
    const plan = [];
    for (const z of zones) {
      const sn = ((z.sets && z.sets[Math.min(di, z.sets.length - 1)]) || 0) + (wet || 0);
      if (sn <= 0) continue;
      const r = Recipes.get(z.rec);
      if (!r || !r.mats) continue;
      for (const mm of r.mats) {
        if (z.only && z.only.indexOf(mm[0]) < 0) continue;
        plan.push([mm[0], Math.max(1, Math.round(mm[1] * sn))]);
      }
    }
    return plan.length ? plan : null;
  }
  // 随机增幅：1.0 ~ 3.0 倍（下界就是「基础配额」本身，永远不会低于保底），
  // 再按进入难度叠一层：凡境 ×1.00、险境 ×1.25、死境 ×1.50。
  // 也就是最差手气：凡 1.0× / 险 1.25× / 死 1.5×；最好手气：3.0 / 3.75 / 4.5。
  const ALCH_DIFF_BONUS = [1.0, 1.25, 1.5];
  function alchBonus(d) {
    const di = Math.max(0, DIFFICULTIES.indexOf(d || DIFFICULTIES[0]));
    const dm = ALCH_DIFF_BONUS[Math.min(di, ALCH_DIFF_BONUS.length - 1)];
    return (1 + Math.random() * 2) * dm;
  }
  function setupAlchQuota() {
    G.alch = null;
    G.alchWet = false;
    // 绿液区（百药园西北角）：进门先滴一滴绿液，这一畦进「灵润」，高年份药多催一套。
    // 原著里绿液就是这么用的 —— 滴一次，草木一夜变样。
    let wet = 0;
    if (G.mapId === 'yaopu' && (save.greenLiquid || 0) > 0) { save.greenLiquid--; wet = 1; G.alchWet = true; }
    const base = buildAlchPlan(G.mapId, curDiff(), wet);
    if (!base) return;
    const bonus = alchBonus(curDiff());
    const plan = base.map(c => [c[0], Math.max(1, Math.round(c[1] * bonus))]);
    const total = plan.reduce((a, x) => a + x[1], 0);
    // 匀在一局的时长里（Boss 出来之前大致落完），Boss 一倒再补尾数
    const span = Math.max(40, (G.map && G.map.bossAt) || 120);
    G.alch = { plan: plan, idx: 0, every: span / total, t: 0, given: 0, total: total, bonus: bonus, base: base.reduce((a, x) => a + x[1], 0) };
  }
  // 从配额里轮转着取 n 份：几味药交替落，不会一局下来全是一种
  function alchGrant(n) {
    const a = G.alch;
    if (!a || !n) return 0;
    let got = 0;
    for (let k = 0; k < n; k++) {
      let picked = false;
      for (let g = 0; g < a.plan.length; g++) {
        if (a.idx >= a.plan.length) a.idx = 0;
        const cell = a.plan[a.idx];
        a.idx++;
        if (cell[1] > 0) {
          cell[1]--; a.given++; got++;
          if (G.player) dropOneMat(G.player.x, G.player.y, cell[0]);
          picked = true;
          break;
        }
      }
      if (!picked) break;
    }
    return got;
  }
  function tickAlchQuota(dt) {
    const a = G.alch;
    if (!a || alchLeft() <= 0) return;
    a.t += dt;
    // every 万一算成 0，a.t -= 0 永不减少 → 死循环。护栏 + 强行收尾
    let guard = 0;
    while (a.every > 0 && a.t >= a.every && alchLeft() > 0 && guard++ < 200) { a.t -= a.every; alchGrant(1); }
    if (!(a.every > 0)) a.t = 0;
  }
  function dropStone(x, y, n) {
    const d = curDiff();
    const cnt = Math.max(1, Math.round((n || 1) * (d.stone || 1) * weatherMod('stoneMul')));
    for (let i = 0; i < cnt; i++) {
      const a = Math.random() * 6.28, dd = U.rand(0, 16);
      G.gems.push({ x: x + Math.cos(a) * dd, y: y + Math.sin(a) * dd, r: 5, val: 1, kind: 'stone' });
    }
  }

  let enemySeq = 0;
  function allEnemies() { return G.boss ? G.enemies.concat([G.boss]) : G.enemies; }
  function nearestEnemy(maxd) {
    let best = null, bd = maxd * maxd;
    for (const e of allEnemies()) {
      const d = U.dist2(G.player.x, G.player.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // 椭圆内最近之敌：射程是一条内切屏幕的椭圆（见 skills.js 的 rangeModel），不是圆。
  // 判定归一化距离 ≤1，但挑目标仍按真实欧氏距离 —— 否则纵向的怪会因为「归一化上更近」被优先选中。
  function nearestEnemyIn(ax, ay) {
    const p = G.player;
    if (!p || !ax || !ay) return null;
    let best = null, bd = Infinity;
    for (const e of allEnemies()) {
      const dx = e.x - p.x, dy = e.y - p.y;
      const nx = dx / ax, ny = dy / ay;
      if (nx * nx + ny * ny > 1) continue;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // ---------- 自动开火的选靶（20261118H） ----------
  // 全自动照旧：在册功法到点自己出手，玩家一只手也能走位。变的只是「打谁」——
  // 原来是「椭圆内最近的一只」，现在是打分。四类目标值得为它多跑几步：
  //   ① Boss / 精英：能打死你的就那几只，清杂兵清不出胜负；
  //   ② 正在蓄力的：打断它一次，比自己多打两下值；
  //   ③ 罩还没破的：罩子在时本体吃不满，先破罩才有的打；
  //   ④ 刚破罩 / 正硬直的往后放：这段本来就打不动，打了也白打。
  // 分数 = 权重 − 距离(px)。权重最大 260，也就是「为了 Boss 可以放掉贴脸 260px 内的杂兵」——
  // 不会出现「为了摸 Boss 而放着脸上那只不打」。目标滞回 +30：两只分数接近时不来回抖。
  function targetScore(e, d, cur) {
    let s = -d;
    if (e === G.boss) s += 260; else if (e.elite) s += 150;
    if (e.castT != null && e.castT > 0 && e.castT < 0.9) s += 110;
    if (e.wardMax > 0 && e.ward > 0) s += 60;
    if (e.wardMax > 0 && e.ward <= 0 && G.time < (e.wardT || 0)) s -= 90;
    if (e.stunT > 0) s -= 70;
    if (e === cur) s += 30;
    return s;
  }
  function pickTargetIn(ax, ay) {
    const p = G.player;
    if (!p || !ax || !ay) return null;
    let best = null, bs = -Infinity;
    const cur = G.aimE;
    for (const e of allEnemies()) {
      if (!e || e._dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const nx = dx / ax, ny = dy / ay;
      if (nx * nx + ny * ny > 1) continue;
      const s = targetScore(e, Math.hypot(dx, dy), cur);
      if (s > bs) { bs = s; best = e; }
    }
    return best;
  }
  // 椭圆在某个方向上的半径：弹道活多久，就看它能飞到这个方向的边缘为止
  function ellipseR(ang, ax, ay) {
    if (!ax || !ay) return 0;
    const c = Math.cos(ang), s = Math.sin(ang);
    return 1 / Math.sqrt((c * c) / (ax * ax) + (s * s) / (ay * ay));
  }
  // 弹道寿命 = 飞到椭圆边界为止，超出的部分截掉。
  // 这是「不超出屏幕」真正落地的地方：旧 life 写死 1.4 秒 × 360 速度 = 504px，
  // 比屏幕半高 432 还远，子弹出了画面还在判定。
  function bulletLife(ang, a, spd, fallback) {
    const rEnd = ellipseR(ang, a._ax, a._ay);
    if (!rEnd) return fallback;
    return Math.min(fallback, rEnd / spd + 0.04);
  }
  // 追踪弹的初始方向是随机的，不能按一开始那个角度算半径（可能正好朝着短轴）。
  // 按长轴给，再乘 1.5 抵掉转弯多走的路 —— 追踪弹的路径是弯的，不是直线。
  function homingLife(a, spd, fallback) {
    const ax = a._ax, ay = a._ay;
    if (!ax || !ay) return fallback;
    return Math.min(fallback, Math.max(ax, ay) / spd * 1.5);
  }
  function offscreen(o, m) {
    return o.x < G.cam.x - m || o.x > G.cam.x + W + m || o.y < G.cam.y - m || o.y > G.cam.y + H + m;
  }

  // ---------- 功法发射：全按功法自身属性走，近战 / 远程 / 领域各归其位 ----------
  // 身上装配了谁，谁才出手 —— 学过不等于在用
  function equippedEntries() {
    const p = G.player; if (!p || !p.skills) return [];
    const out = [];
    for (const k in p.skills) {
      const lv = p.skills[k] || 0; if (lv <= 0) continue;
      const s = window.skillById(k); if (!s) continue;
      out.push({ id: k, s: s, lv: lv });
    }
    return out;
  }
  // 真正参与战斗的是「进攻型」功法：ranged / ranged_aoe / aura
  function equippedActives() { return equippedEntries().filter(e => e.s.type !== 'passive' && e.s.atk); }
  // 被动加成：从身上的全部被动功法里按层数累加
  // 被动「学会即常驻、不占装配槽」之后，四十来门被动会全部叠在一处（每门还随境界层数上限涨到十几重）：
  // 元婴期移速就能叠到 +292%、减伤直接顶到 0.62 的硬上限（之后的护体被动全成摆设）、伤害叠到 +631%。
  // 所以每项给一条软封顶（双曲）：eff = v / (1 + v / cap) —— 边际收益一直有、永远不归零，
  // 但不会再无限膨胀；前中期（v ≪ cap）几乎不动，元婴之后才慢慢压住。
  // 数值口径：折中到「元婴期约为表值六成、道祖期不再翻倍以上」，见 qa/verify-skill-stage.mjs。
  const PASSIVE_SOFT_CAP = {
    dmg: 1.6, crit: 0.6, armor: 0.6, maxhp: 6000, spd: 1.0, atkSpd: 0.5,
    regen: 8, xpMul: 1.0, pickup: 1.0, herb: 0.2, drop: 0.1, leech: 0.2
  };
  window.PASSIVE_SOFT_CAP = PASSIVE_SOFT_CAP;
  function passiveSumRaw(field) {
    let v = 0;
    for (const e of equippedEntries()) if (e.s.effect && e.s.effect[field]) v += e.s.effect[field] * e.lv * (isAwakened(e.id) ? 1.5 : 1);
    return v;
  }
  function passiveSum(field) {
    const v = passiveSumRaw(field);
    const cp = PASSIVE_SOFT_CAP[field];
    return (cp && v > 0) ? v / (1 + v / cp) : v;
  }

  // ---------- 闪身（罗烟步）：战斗里唯一的主动操作 ----------
  // 为什么要加它：这个游戏里玩家能按的只有方向键，被十几只怪围住时唯一的选择是「继续挨打」。
  // 一个 200px 的瞬移 + 0.3 秒无敌，把「我只能跑」变成「我能脱身」—— 成本极低，体感差别极大。
  // 位移距离约七个身位，几乎能直接跳出密集怪群；冷却 2.5 秒，逼玩家挑时机而不是无脑连闪。
  const DASH_CD = 2.5;      // 冷却（秒）
  const DASH_DIST = 200;    // 位移距离
  const DASH_IV = 0.30;     // 无敌帧：够穿过一圈怪，但不够硬吃 Boss 连招
  // 锋芒：闪身 / 格开之后这一小段里出手更重。
  // 为什么要有它：实测「手动 213 次输入 30 杀 vs 挂机 0 输入 33 杀且零掉血」——
  // 自动开火是无条件触发的，手动多按的每一键都不换任何输出。而自动开火本身必须留着
  // （单手拿手机时它是唯一的打怪方式），所以收益不能从「不开火」里找，只能从
  // 「主动闪身 / 格开」这两个动作里找：以往挂机 AI 走 allyDodgeDir 平滑侧身，从不调
  // dashPlayer、也从不弹反，窗口天然只有手动吃得到；第134轮起大衍挂机在对决里也能
  // 自动闪身 / 自动弹反，但收益按 DUEL.NUM.auto.rewardMul 折成手动的 1/5（见 duelAutoK）。
  // 数值口径：窗口 1.4s / 冷却 2.5s = 56% 覆盖，×1.45 → 持续输出 +25%（就是报告里的验收线）。
  // 不要为了「更爽」把窗口拉到贴着冷却跑 —— 一直亮着的加成不叫奖励。
  // 反面实测（_scratch/aiplay/probe-edge-ab.mjs）：每冷却就闪反而少打三成 ——
  // 200px 的落点离怪太远，身位成本比 1.45 倍贵。闪身是「被贴身时脱身 + 顺势一击」，不是输出循环。
  const DASH_EDGE_SEC = 1.4;   // 窗口时长（秒）：够打完一轮出手，不够覆盖整场
  const DASH_EDGE_MUL = 1.45;  // 窗口内伤害倍率
  // dir 可选：双击屏幕时传入（已归一化的方向），优先用；否则走方向键/摇杆/背对敌人
  function dashPlayer(dir) {
    const p = G.player;
    if (!p || G.state !== 'play') return false;
    if ((G.dashCd || 0) > 0) {
      spawnText(p.x, p.y - 34, '回气中 · ' + Math.ceil(G.dashCd), '#9aa7b8', 12);
      return false;
    }
    let dx = 0, dy = 0;
    if (dir && (Math.abs(dir.dx) > 0.01 || Math.abs(dir.dy) > 0.01)) {
      dx = dir.dx; dy = dir.dy;
    } else {
      // 方向：当前输入方向；没有输入就朝「背对最近之敌」的方向（被围时的本能反应）
      if (keys.left) dx--; if (keys.right) dx++; if (keys.up) dy--; if (keys.down) dy++;
      if (jx !== 0 || jy !== 0) { dx = jx; dy = jy; }
      if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
        const near = nearestEnemy(460);
        if (near) { dx = p.x - near.x; dy = p.y - near.y; }
        else { dx = p.dir || 1; dy = 0; }
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    let nx = p.x + dx * DASH_DIST, ny = p.y + dy * DASH_DIST;
    // 不许闪进 Boss 身体里（闪过去等于送脸）；撞上就原地闪，无敌帧照样给
    if (G.boss && U.dist(nx, ny, G.boss.x, G.boss.y) < (G.boss.r || 24) + 22) { nx = p.x; ny = p.y; }
    // 记下「从哪出发」：镜头是硬跟随（每帧把玩家钉在屏幕中心），只改坐标的话角色在屏幕上
    // 纹丝不动，玩家根本感觉不到自己闪了。得在起点留一条光带 + 残影，把「位移」画出来。
    const sx = p.x, sy = p.y, ang = Math.atan2(dy, dx);
    p.x = nx; p.y = ny;
    p.iv = DASH_IV;              // 复用受击无敌帧：hitPlayer 里 iv>0 直接免伤
    p.dashFx = 0.22;
    G.dashCd = DASH_CD;
    G.dashAt = G.time || 0;      // 对决 · 看破判定：闪身起手时刻（红招在无敌帧内吃住 = 看破）
    // 镜头滞后：硬跟随每帧把玩家钉在中心，只改坐标画面纹丝不动。这里给镜头记一个「反方向偏移」，
    // 让它在闪身瞬间先停在原地（玩家相对中心滑出 90px，位移一眼可见），再平滑追上去恢复硬跟随。
    // 偏移量 = 旧位置 - 新位置：原地闪（撞 Boss）时自动为 0，不产生镜头晃动。
    G.camLag = { x: sx - p.x, y: sy - p.y, hold: 0.05 };
    // 起点扩散环 + 一条从起点射向终点的光带：光带是「闪」最直观的视觉语言
    G.parts.push({ ring: true, x: sx, y: sy, r: 6, maxr: 40, life: 0.24, maxlife: 0.24, color: '#bfe9ff' });
    G.parts.push({ ray: true, x: sx, y: sy, ang: ang, len: DASH_DIST, life: 0.22, maxlife: 0.22, color: '#bfe9ff' });
    // 路径上两个残影，接住「从 A 到 B」的连贯感
    for (let k = 1; k <= 2; k++) {
      G.parts.push({ ring: true, x: sx + dx * DASH_DIST * k / 3, y: sy + dy * DASH_DIST * k / 3, r: 5, maxr: 16, life: 0.18, maxlife: 0.18, color: '#9ad8ff' });
    }
    // 终点落地环：比起点更亮更大，收束在落脚点
    G.parts.push({ ring: true, x: p.x, y: p.y, r: 8, maxr: 56, life: 0.32, maxlife: 0.32, color: '#bfe9ff' });
    // 身法：pixelfx 的 poof 在起点「散形」、终点「现形」。位移感靠这一对，不靠光带
    if (window.FX3) {
      FX3.spawn('poof', sx, sy, { pal: 'qi' });
      FX3.spawn('poof', p.x, p.y, { pal: 'qi', seed: (Math.random() * 997) | 0 });
    }
    spawnText(p.x, p.y - 30, '闪', '#cfefff', 16);
    // 锋芒窗口在这里开：闪成（撞 Boss 原地闪也算闪了）就有，不用再按第二个键 ——
    // 单手玩的时候「闪」已经在右半屏，多一个键就又变成两只手。
    // 字挂高一点（-58）：FX3 的 poof 正好压在 -30~-48 那一带，挂低了看不见。
    // 第134轮：大衍挂机自动应对（红 / 黑）也会走到这里 —— 锋芒窗口按 duelAutoK() 折算（手动 = 1，自动 = 1/5），
    // 且自动不享「顺势出手」（不替它清零功法间隔，免得 1/5 收益被一次白送的首轮出手冲掉）。
    const _ak = duelAutoK();
    G.edgeT = DASH_EDGE_SEC * _ak;
    p.edgeOn = true;
    // 顺势出手：闪完这一刻，各门功法的出手间隔直接清零 —— 落脚就是一轮。
    // 只加时间窗口的话，实测「每冷却就闪」反而比不闪少打三成：闪的落点离怪 200px，
    // 身位成本比 1.45 倍贵（见 _scratch/aiplay/probe-edge-ab.mjs）。
    // 补上这一句，「闪身」才真的是一次「抢位 + 顺势一击」，而不是白挪一段路。
    if (_ak >= 1) {
      for (const e of equippedActives()) p['t_' + e.id] = 0;
      spawnText(p.x, p.y - 58, '锋芒', save.skin === 'guigu' ? '#a8281e' : '#ffd24a', 14);
    }
    Sfx.dodge();
    return true;
  }

  function fireWeapons(dt) {
    const p = G.player;
    const RM = window.rangeModel;
    if (!RM) return;   // 数据层没加载就干脆不出手：宁可不打，也别用旧的死值打屏幕外
    const ri = RM.realmIdx(p.level || 1);
    const hw = W / 2, hh = H / 2;
    for (const e of equippedActives()) {
      const a = e.s.atk;
      if (a.kind === 'orbit' || a.kind === 'field') continue;  // 近身领域交给 updateAuras
      const key = 't_' + e.id;
      p[key] = (p[key] || 0) - dt;
      if (p[key] > 0) continue;
      // 本局顿悟/祭炼对本门功法的加成，只改这一次出手用的配置
      const a2 = awakenAtk(e.id, insightAtk(e.id, a));
      a2.attr = e.s.attr || 'wu';   // 属性跟着功法走：insightAtk 复制出来的那份也要带
      // 射程按「玩家境界 + 本门功法层数」现算，满进度正好内切屏幕四边
      const ax2 = RM.axes(e.lv, e.s.max, ri, hw, hh, a2.rangeK || 1);
      a2._ax = ax2.ax; a2._ay = ax2.ay;
      // 自动开火照旧，只换「打谁」：打分选靶（见 pickTargetIn），并把它记成当前锁定目标
      const tgt = pickTargetIn(ax2.ax, ax2.ay);
      if (tgt) G.aimE = tgt;
      if (!tgt && a2.kind !== 'burst') { p[key] = 0.2; continue; }
      fireActive(e.s, a2, e.lv, tgt);
      p[key] = window.skillAtk.cd(a2, e.lv) * hasteMul() * atkMul();
      if (tgt) p.dir = tgt.x >= p.x ? 1 : -1;
    }
  }
  // 玩家攻击入口：入本地弹幕的同时，把「我在出手」广播给队友（只走 DataChannel，纯视觉）
  function pushBullet(o) {
    // 属性由 fireActive 在出手那一刻挂上，这里统一带给弹体：
    // 弹道有 beam / homing / spread 七八个分支，每个分支各写一遍 attr 迟早漏一处。
    if (o.attr == null) o.attr = G._atkAttr || 'wu';
    if (o.wardK == null) o.wardK = G._atkWardK || 1;
    G.bullets.push(o);
    if (window.Coop && typeof window.Coop.queueFx === 'function') window.Coop.queueFx(o);
  }
  // 出手这件事本身也要看得见：手臂动不了（只有一张网格），但身体可以先缩再甩、身前拉一道剑光。
  // 节流 0.42 秒一次 —— 功法会自动连发，不节流的话主角会一直抽搐，像触电。
  // 返回 true 表示「这一次真的动了」，剑光/符文也跟着这一次出，不许身体没动而刃在挥。
  function playerStrike() {
    const p = G.player;
    if (!p || p.atkCd > 0) return false;
    p.atkAnim = ATK_TOTAL; p.atkCd = 0.42;
    return true;
  }
  function fireActive(s, a, lv, tgt) {
    const p = G.player;
    // 本次出手的属性：pushBullet 取它写进每一发弹体（见 pushBullet 的注释）
    G._atkAttr = a.attr || (s && s.attr) || 'wu';
    G._atkWardK = a.wardK || 1;
    const dmg = window.skillAtk.dmg(a, lv);
    const cnt = window.skillAtk.count(a, lv);
    const pierce = window.skillAtk.pierce(a, lv);
    const struck = playerStrike();
    if (a.kind === 'beam') {
      // 远程定向：飞剑 / 青元剑芒 / 血煞剑气，朝最近之敌齐发
      const base = Math.atan2(tgt.y - p.y, tgt.x - p.x);
      for (let i = 0; i < cnt; i++) {
        const ang = base + (i - (cnt - 1) / 2) * (a.spread || 0.18);
        pushBullet({ x: p.x, y: p.y, vx: Math.cos(ang) * 360, vy: Math.sin(ang) * 360, r: 6, dmg, life: bulletLife(ang, a, 360, a.life || 1.4), pierce, hit: new Set(), home: false, fx: a.vfx || 'sword', vfx: a.vfx || 'sword', ang: ang, stun: a.stun || 0, leech: a.leech || 0 });
      }
      // 剑系出手：身前一道弯月。法术系不出刃，改成脚下起一圈符文（读作「在运气」）
      const vfx = a.vfx || 'sword';
      if (vfx === 'sword' || vfx === 'qingmang' || vfx === 'blood' || vfx === 'gold') {
        if (struck) spawnSlash(p.x + Math.cos(base) * 13, p.y - 5 + Math.sin(base) * 13,
          base, VFX_HIT_COLOR[vfx] || '#eafcff', 22, 1.9);
      } else if (struck) spawnRune(p.x, p.y, 24, VFX_HIT_COLOR[vfx] || '#ffe98a');
      Sfx.shoot();
    } else if (a.kind === 'homing') {
      // 远程追踪：神识 / 符禁一类（失神刺、离魂术、梦引术、禁神术），放出去自己找目标
      for (let i = 0; i < cnt; i++) {
        const ang = Math.random() * Math.PI * 2;
        pushBullet({ x: p.x, y: p.y, vx: Math.cos(ang) * 160, vy: Math.sin(ang) * 160, r: 7, dmg, life: homingLife(a, 160, a.life || 3), pierce: 1, hit: new Set(), home: true, fx: a.vfx || 'soul', vfx: a.vfx || 'soul', ang: ang, phase: Math.random() * 6.28, stun: a.stun || 0 });
      }
      if (struck) spawnRune(p.x, p.y, 22, VFX_HIT_COLOR[a.vfx || 'soul']);
      Sfx.fire();
    } else if (a.kind === 'spread') {
      // 远程扇形：三焰扇（V6C991）：扇面金银红三色，一扇出三只同色火凤，正面一片都过不去
      const ang0 = Math.atan2(tgt.y - p.y, tgt.x - p.x);
      for (let i = 0; i < cnt; i++) {
        const ang = ang0 + (i - (cnt - 1) / 2) * (a.spread || 0.5);
        pushBullet({ x: p.x, y: p.y, vx: Math.cos(ang) * 300, vy: Math.sin(ang) * 300, r: 7, dmg, life: bulletLife(ang, a, 300, a.life || 1.2), pierce: 1, hit: new Set(), home: false, fx: a.vfx || 'fan', vfx: a.vfx || 'fan', ang: ang, hue: i % 3, phase: i * 1.7 });
      }
      if (struck) spawnRune(p.x, p.y, 26, VFX_HIT_COLOR[a.vfx || 'fan']);
      Sfx.fire();
    } else if (a.kind === 'burst') {
      // 中心爆发：定神符的金光一炸 / 其它以己身为心的爆发
      if (struck) spawnRune(p.x, p.y, 30, VFX_HIT_COLOR[a.vfx || 'gold']);
      novaBlast(p.x, p.y, window.skillAtk.rad(a, lv), dmg, a.vfx || 'gold', a.attr || 'wu', a.stun || 0);
    } else if (a.kind === 'thunder') {
      // 辟邪神雷：青竹蜂云剑以万年金雷竹炼成，剑身自蕴淡金色雷弧（V4C426/444）——
      // 雷弧离剑而出、劈向射程椭圆内的当面数敌，不是凭空自天劈落
      const pool = allEnemies().filter(x => {
        const nx = (x.x - p.x) / (a._ax || 560), ny = (x.y - p.y) / (a._ay || 560);
        return nx * nx + ny * ny <= 1;
      });
      for (let i = 0; i < Math.min(cnt, pool.length); i++) {
        thunderStrike(pool[i].x, pool[i].y, dmg, pool[i], p.x, p.y - 16);
      }
      if (struck) spawnRune(p.x, p.y, 28, '#ffe08a');
      Sfx.nova();
    }
  }
  // 辟邪神雷：一道雷弧从剑身（或自天）划到目标，落点炸开一圈雷光与雷网
  // 魔道 / 血道之敌：辟邪神雷见之先矮三分（韩立专修克制魔功的神雷，以金雷竹为引）
  function isEvil(e) { return !!(e && (e.kind === 'mo' || e.kind === 'blood' || e.spr === 'mo' || e.evil === true)); }
  // 雷网：落点处一圈交错的金白电网，魔道身上网更密
  function spawnWeb(x, y, rad, color, evil, ally) {
    const n = evil ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const a0 = U.rand(0, 6.28), a1 = a0 + U.rand(0.7, 1.9);
      G.parts.push({ web: true, ally: ally || 0, x, y, a0, a1, rad: rad * U.rand(0.6, 1), seed: U.rand(0, 6.28), life: 0.3, maxlife: 0.3, color });
    }
  }
  function thunderStrike(x, y, dmg, target, fromX, fromY) {
    const evil = isEvil(target);
    const glow = '#ffe08a', core = '#fff6d8';
    // 给了来源坐标 = 剑身雷弧离剑劈出（V4C426/444）；没给 = 自天而降（其它雷法沿用旧观感）
    const from = (fromX != null && fromY != null) ? { x: fromX, y: fromY } : null;
    G.parts.push({ bolt: true, x: x, x0: from ? from.x : x, y0: from ? from.y : y - 240, y: y, sky: !from, life: 0.42, maxlife: 0.42, color: glow, seed: Math.random() * 100 });
    G.parts.push({ ring: true, x: x, y, r: 6, maxr: 40, life: 0.38, maxlife: 0.38, color: glow });
    G.parts.push({ ring: true, x: x, y, r: 2, maxr: 22, life: 0.22, maxlife: 0.22, color: core });
    for (let i = 0; i < 10; i++) G.parts.push({ x: x + U.rand(-8, 8), y: y + U.rand(-8, 8), vx: U.rand(-170, 170), vy: U.rand(-180, 50), life: 0.34, maxlife: 0.34, size: 3, color: i % 2 ? core : glow });
    spawnHit(x, y - 10, '#ffe98a');
    spawnWeb(x, y, evil ? 40 : 26, '#ffe9a8', evil);
    // 克制不再在这里另乘一道 1.6：雷对魔/煞/阴/血 的 1.5 倍统一由 COUNTER 表结算。
    // 两处各乘一次是 2.4 倍 —— 那会让「带辟邪神雷」变成唯一解，其它功法都成了摆设。
    if (target) damageEnemy(target, dmg, { attr: 'lei' });
  }
  function novaBlast(x, y, rad, dmg, vfx, attr, stun) {
    G.parts.push({ ring: true, x, y, r: 10, maxr: rad, life: 0.4, maxlife: 0.4,
      color: vfx === 'qingmang' ? '#9df0d0' : vfx === 'corpsefire' ? '#4a3b5c'
        : vfx === 'soul' ? '#c9a6ff' : vfx === 'shasha' ? '#4a3252' : vfx === 'fist' ? '#ffd24a' : '#ffe98a' });
    // 金光爆发：环之外再放一圈放射光条，像光从身上炸开
    if (vfx === 'gold') {
      for (let i = 0; i < 12; i++) {
        const ang = i * Math.PI / 6;
        G.parts.push({ ray: true, x, y, ang, len: rad * 0.92, life: 0.3, maxlife: 0.3, color: i % 2 ? '#fff6c8' : '#ffd76a' });
      }
    }
    // 黑煞修罗功：黑煞教小王子的魔功，一身煞气（V3C299/330）——
    // 黑气环外放放射状煞条，黑红相间：黑是主调，血色只作陪衬。
    // 第一版 0.34s 太短，280ms 后实拍已经散尽 —— 玩家根本来不及看清，拉到 0.5s。
    if (vfx === 'shasha') {
      for (let i = 0; i < 12; i++) {
        const ang = i * Math.PI / 6;
        G.parts.push({ ray: true, x, y, ang, len: rad * 0.88, life: 0.45, maxlife: 0.45, color: i % 2 ? '#2e2038' : '#7a1626' });
      }
    }
    // 天都尸火：极阴祖师的魔道尸火，漆黑如墨的火球（V4C406/482）—— 墨黑为焰、暗紫为边，不是寻常红火
    if (vfx === 'corpsefire') {
      for (let i = 0; i < 12; i++) {
        const ang = i * Math.PI / 6;
        G.parts.push({ ray: true, x, y, ang, len: rad * 0.9, life: 0.44, maxlife: 0.44, color: i % 2 ? '#15121c' : '#5e3a6e' });
      }
    }
    // 惊神刺：神念凝成尖刺直扎识海（V6C947/V7C1233）—— 淡紫细刺自爆心向外迸出
    if (vfx === 'soul') {
      for (let i = 0; i < 10; i++) {
        const ang = i * Math.PI / 5 + 0.3;
        G.parts.push({ ray: true, x, y, ang, len: rad * 0.78, life: 0.3, maxlife: 0.3, color: i % 2 ? '#e6d4ff' : '#b48cff' });
      }
    }
    // 大五行灭绝拳（X5C1331）：金木水火土五色归一，凝成一只金色巨拳砸下 ——
    // 爆心外放五色放射光条（五行各色相间），主调仍是金色拳劲。
    if (vfx === 'fist') {
      const five = ['#ffd24a', '#7fe0a0', '#7fc8ff', '#ff7a4a', '#d8a05a'];
      for (let i = 0; i < 15; i++) {
        const ang = i * Math.PI * 2 / 15 + 0.15;
        G.parts.push({ ray: true, x, y, ang, len: rad * (i % 3 === 0 ? 0.96 : 0.8), life: 0.44, maxlife: 0.44, color: five[i % 5] });
      }
      G.parts.push({ ring: true, x, y, r: 14, maxr: rad * 0.62, life: 0.3, maxlife: 0.3, color: '#fff3b8' });
    }
    for (const e of allEnemies()) if (U.dist(x, y, e.x, e.y) < rad + e.r) {
      damageEnemy(e, dmg, { attr: attr || 'wu' });
      // 定神符 / 惊神刺这类「符光罩身、神念受创」的爆发带定身（V1C57 / V6C947）：
      // 原先 stun 只在弹体命中里结算，burst 传不进来，等于白写。Boss 按 0.75 折（与反震硬直同口径）。
      if (stun && !e._dead) e.stunT = Math.max(e.stunT || 0, e === G.boss ? stun * 0.75 : stun);
    }
    Sfx.nova();
  }
  // 近身领域 / 环绕护体：贴身才生效 —— 这才是真近战
  function updateAuras(dt) {
    const p = G.player;
    G.orbPos = []; G.fieldSlow = [];
    let fieldRune = null;   // 本帧是否有领域类功法在开（决定脚下要不要常驻法阵）
    for (const e of equippedActives()) {
      const a = awakenAtk(e.id, insightAtk(e.id, e.s.atk));
      a.attr = e.s.attr || 'wu';    // 近身环绕 / 领域也吃克制（煞妖诀、冰冻术各有各的属性）
      if (a.kind === 'orbit') {
        p.orbAng = (p.orbAng || 0) + dt * 2.4;
        const rad = window.skillAtk.rad(a, e.lv);
        const dmg = window.skillAtk.dmg(a, e.lv);
        const cnt = Math.max(1, Math.floor((a.countBase || 0) + (a.countPerLv || 1) * e.lv));
        for (let i = 0; i < cnt; i++) {
          const ang = p.orbAng + i * (Math.PI * 2 / cnt);
          const ox = p.x + Math.cos(ang) * rad, oy = p.y + Math.sin(ang) * rad;
          // 带上是哪门功法的环绕（金光罩的贴身金芒 / 剑阵的青碧飞剑 / 煞妖诀的黑煞，长得不一样）
          G.orbPos.push({ x: ox, y: oy, vfx: a.vfx || 'gang', ang: ang, i: i });
          for (const en of allEnemies()) {
            if (!en._orbCd) en._orbCd = {};
            if ((en._orbCd[e.id] || 0) > 0) continue;
            if (U.dist(ox, oy, en.x, en.y) < 8 + en.r) { damageEnemy(en, dmg, { attr: a.attr, wardK: a.wardK || 1 }); en._orbCd[e.id] = a.cdHit || 0.4; spawnHit(en.x, en.y, VFX_HIT_COLOR[a.vfx] || '#bfe'); }
          }
        }
      } else if (a.kind === 'field') {
        // 领域：踏入即被拖慢，还得持续挨打（冰冻术 / 元磁神光）
        const rad = window.skillAtk.rad(a, e.lv);
        const dmg = window.skillAtk.dmg(a, e.lv);
        G.fieldSlow.push({ rad: rad, slow: a.slow || 0.4, vfx: a.vfx || 'ice' });
        // 领域是靠脚下那圈东西「说」出来的：没有阵纹，玩家只看到一个无形的减速区。
        // 法阵要跟着人走，所以用 hold（常驻 + 每帧跟位），而不是 spawn。
        fieldRune = { pal: (a.vfx === 'gravity') ? 'mo' : 'qi' };
        for (const en of allEnemies()) {
          if (U.dist(p.x, p.y, en.x, en.y) < rad + en.r) {
            if (!en._fieldCd) en._fieldCd = {};
            if ((en._fieldCd[e.id] || 0) <= 0) { damageEnemy(en, dmg, { attr: a.attr }); en._fieldCd[e.id] = a.cdHit || 0.5; spawnHit(en.x, en.y, VFX_HIT_COLOR[a.vfx] || '#9ad8ff'); }
          }
        }
      }
    }
    // 命中间隔计时
    for (const en of allEnemies()) {
      if (en._orbCd) for (const k in en._orbCd) if (en._orbCd[k] > 0) en._orbCd[k] = Math.max(0, en._orbCd[k] - dt);
      if (en._fieldCd) for (const k in en._fieldCd) if (en._fieldCd[k] > 0) en._fieldCd[k] = Math.max(0, en._fieldCd[k] - dt);
    }
    // 领域法阵：开着就一直亮、跟着人走；功法卸下立刻收
    if (window.FX3) {
      if (fieldRune) FX3.hold('field', 'rune', () => (G.player ? { x: G.player.x, y: G.player.y + 6 } : null), fieldRune);
      else FX3.release('field');
    }
  }

  // ---------- 属性 · 克制 · 护体灵光（P1-2） ----------
  // 原来 185 条 Boss 招、48 条小怪招名在屏幕上分不出来，是因为「打什么都一样」：
  // 伤害只有一个数字，功法只有 DPS 高低的差别。这一层给功法与敌人各挂一个属性，
  // 对上了就吃倍率 —— 于是「带哪几门功法进这一趟」才成为一件要想的事。
  //
  // 只给**原著有明说**的功法挂属性；其余一律 'wu'。无属性既不吃加成也不吃亏，
  // 将来新加功法忘了标也不会打歪，只是没有那 1.5 倍。
  const ATTR_CN = {
    lei: '雷', huo: '火', bing: '冰', jian: '剑', sha: '煞', xue: '血', shen: '神识', guang: '金光', fu: '符',
    wu: '无', mo: '魔', yin: '阴', shou: '兽', ling: '灵', ren: '人'
  };
  // 出手属性 → { 挨打的属性: 倍率 }
  const COUNTER = {
    // 辟邪神雷：原著里韩立立身的那一手，专克魔道鬼道。四类全吃 1.5 —— 这一条要够狠，
    // 「为了打这一关换功法」才值得。
    lei:   { mo: 1.5, sha: 1.5, yin: 1.5, xue: 1.5 },
    huo:   { shou: 1.3, yin: 1.2 },     // 阳火克毛兽、克阴煞尸傀
    bing:  { shou: 1.15 },              // 寒气压妖物血行
    jian:  { ren: 1.2 },                // 飞剑对修士（人）
    shen:  { ling: 1.3 },               // 神识克灵体（虫群 / 虫母一类）
    guang: { yin: 1.25 },               // 金光罩是护体神通，压阴物
    xue:   { ren: 1.25 }                // 血炼神光夺精血，对人最利
  };
  // 小怪属性：十种基础（js/enemies.js）+ 中后期各族。
  // 以前只登记了前十种，灵界/仙界的小怪全落成「无属性」——辟邪神雷克制魔道这一条
  // 到了后期等于白练。这里按原著各族的路数补齐（魔修=魔、鬼物=阴、傀儡/虫=灵、妖兽=兽、修士=人）。
  const ENEMY_ATTR = {
    wolf: 'shou', snake: 'shou', bat: 'shou', boar: 'shou',
    bandit: 'ren', assassin: 'ren', disciple: 'ren',
    ghoul: 'yin', shigui: 'wu', wolfking: 'shou', blacklord: 'mo',
    // 人界中后期
    guiling: 'ren', moxiu: 'mo', haishou: 'shou', yuyao: 'shou',
    guixiu: 'yin', kui: 'ling', dujiao: 'shou',
    guiwu: 'yin', shixiao: 'yin', moxiu2: 'mo', fashi: 'ren', dajinxiu: 'ren',
    yaoshou2: 'shou', yaoxiu: 'shou', gui2: 'mo', kui2: 'ling',
    zhengdao: 'ren', jianxiu: 'ren',
    // 仙界篇
    xj_lunhui: 'mo', xj_tianwei: 'ling', xj_daozhu: 'ren', xj_shimei: 'yin', xj_xuechi: 'ling',
    xj_linv: 'shou', xj_yizhou: 'ling', lh_xiongshou: 'shou', lh_hanbing: 'ren', lh_lingzhu: 'ling',
    lh_baishi: 'ren', lh_tiangui: 'yin', x4_yingwei: 'ren', x4_tianyin: 'ren', x4_huosui: 'ling',
    x4_daobing: 'ling', x5_guiwu: 'yin', x5_guibing: 'yin', x5_huanghun: 'yin',
    yj_guhai: 'yin', jy_younu: 'mo', jy_xiushi: 'ren'
  };
  function bossAttr(kind) {
    if (kind === 'beast') return 'shou';
    if (kind === 'blood') return 'xue';
    if (kind === 'swarm' || kind === 'puppet') return 'ling';   // 虫群与傀儡都算灵体/灵物
    if (kind === 'ghost') return 'yin';                         // 鬼道归阴
    return 'mo';
  }
  function attrOf(e) {
    if (!e) return 'wu';
    return e.attr || ENEMY_ATTR[e.type] || (e.kind ? bossAttr(e.kind) : 'wu');
  }
  function counterMul(atkAttr, e) {
    const row = COUNTER[atkAttr];
    return (row && row[attrOf(e)]) || 1;
  }
  // 反过来问：要打这种属性，带哪一门最划算？—— 战前面板那句话就是它算出来的。
  // 不写「建议带 X」这种没有依据的提示，只报事实：此间之敌是什么属，哪一属克得最狠。
  function bestCounterAgainst(defAttr) {
    let best = null, bm = 1;
    for (const k in COUNTER) { const v = COUNTER[k][defAttr] || 1; if (v > bm) { bm = v; best = k; } }
    return best ? { attr: best, mul: bm } : null;
  }
  // 一张图里最有代表性的属性：小怪按数目算，Boss 算三重（它才是这一趟真正要过的关）
  function mapAttrMix(m) {
    const c = {};
    for (const t of ((m && m.enemies) || [])) { const a = ENEMY_ATTR[t] || 'wu'; if (a !== 'wu') c[a] = (c[a] || 0) + 1; }
    if (m && m.boss) { const a = m.boss.attr || bossAttr(m.boss.kind); c[a] = (c[a] || 0) + 3; }
    let top = null, n = 0;
    for (const k in c) if (c[k] > n) { n = c[k]; top = k; }
    return top;
  }
  function mapAttrHint(m) {
    const a = mapAttrMix(m);
    if (!a) return '';
    const bc = bestCounterAgainst(a);
    const self = ATTR_CN[a] || a;
    // 短一点：这一行已经挤了「地点 · 择功法 · 词缀 · 敌属」四段，再长就折成两行。
    return '此间多「' + self + '」' + (bc ? ' · ' + (ATTR_CN[bc.attr] || bc.attr) + '系克之 ×' + (bc.mul === 1.5 ? '1.5' : bc.mul.toFixed(2).replace(/0$/, '')) : '');
  }
  // 护体灵光：罩在时落在本体的只一半，罩自己照吃全额；罩一破给六秒「破罩」窗口。
  // 反震（opts.noVuln）不吃这套 —— 那是打在破绽上的，罩挡不住，否则弹反对带罩 Boss 直接作废。
  const WARD_KEEP = 0.6;     // 罩在时本体只吃六成
  const WARD_VULN = 1.35;    // 破罩后六秒的易伤
  const WARD_SEC = 6;
  // 破境丹一类的硬伤害不吃克制（那是丹，不是法术）；弹反反震也不吃，见上。

  // ---------- 共斗默契（P2-3）：与队友合击一次就记一次 ----------
  // 记在 save.coop.tie，跨图 / 跨会话累积 —— 默契是「一起打了多少仗」，不是单局状态。
  // 档位表在 js/coop.js（那是联机规则），这里只管计数与升档那一声。
  // 合击次数跨档那一刻喊一句：玩家得知道自己刚才攒的东西是有用的。
  const COOP_TIE_TIERS = [0, 6, 20];   // 初会 / 默契 / 同心，与 coop.js 的 TIERS 一一对应
  const COOP_TIE_NAMES = ['初会', '默契', '同心'];
  function coopTieIdx(n) {
    let k = 0;
    for (let i = 0; i < COOP_TIE_TIERS.length; i++) if ((n | 0) >= COOP_TIE_TIERS[i]) k = i;
    return k;
  }
  function addCoopTie() {
    save.coop = save.coop || { tie: 0, win: 0 };
    const before = coopTieIdx(save.coop.tie);
    save.coop.tie = (save.coop.tie | 0) + 1;
    const after = coopTieIdx(save.coop.tie);
    if (after > before) {
      // 升档只报这一次，别每局都喊
      bsubNote('共斗默契 · ' + COOP_TIE_NAMES[after] + '　（合击 ' + save.coop.tie + ' 次）');
      Sfx.levelup();
    }
    writeSave();
  }
  function addCoopWin() {
    save.coop = save.coop || { tie: 0, win: 0 };
    save.coop.win = (save.coop.win | 0) + 1;
    writeSave();
  }

  // ---------- 伤害 / 死亡 ----------
  function damageEnemy(e, dmg, opts) {
    if (e._dead) return 0;
    let d = dmg * dmgMul();
    // 大道归一（daoyi）：归一未成时古或今在瓶外，隔着一层瓶壁，出手只落一成。
    // 这不是加难度，是把原著的顺序摆出来 —— 先把三千大道收拢，再谈夺瓶伏诛。
    if (e === G.boss && G.modeRun && G.modeRun.kind === 'merge' && !G.modeRun.done) d *= 0.1;
    // 克制：属性对上了吃倍率。飘字旁边另给一个「克」字（见下），
    // 否则玩家只会觉得「这一下怎么跳了个大数字」，不知道是自己换对了功法。
    const atkAttr = (opts && opts.attr) || 'wu';
    // 天时「雷雨」：雷法增威（按招式属性加乘；与克制 / 破绽 / 护罩各自独立叠乘）
    d *= weatherAttrBoost(atkAttr);
    const cm = counterMul(atkAttr, e);
    const countered = cm > 1;
    if (countered) d *= cm;
    // 弹反打出的「破绽」：这段时间里它挨打更疼。只对这一只生效，换目标不串。
    // opts.noVuln：反震这一下本身不吃破绽 —— 否则「连反 ×N」和「破绽 ×1.7」叠在一起，
    // 满链一记能打掉 Boss 三成血，几记就把 Boss 抹了。破绽留给随后的平A，才是奖励。
    const _pj = window.PARRY && window.PARRY.JUICE;
    if (!(opts && opts.noVuln) && _pj && G.parry && G.parry.vulnT > 0 && G.parry.vulnE === e) d *= (_pj.vulnMul || 1.35);
    // 锋芒（闪身后的窗口）：主动闪身换输出。跟破绽一样，反震那一下本身不吃 ——
    // 弹反的数值链是重新算过平衡的（见「反震伤害」那段注释），往里再塞一个倍率会失控。
    const edge = !(opts && opts.noVuln) && (G.edgeT || 0) > 0;
    if (edge) d *= DASH_EDGE_MUL;
    const crit = Math.random() < critChance();
    if (crit) d *= 1.8;
    // 联机·夹击（P2-3）：两人在同一窗口内都对这只出过手 → 护体灵光撑不住、本体也更好打。
    // 单人永远走不到成立分支（G.coopRole 为空直接跳过），对单机零影响、也零开销。
    // 反震（noVuln）不吃这一层，理由同破绽与锋芒：弹反那条数值链不再叠倍率。
    const xm = (G.coopRole && !(opts && opts.noVuln) && window.Coop && window.Coop.crossMul) ? window.Coop.crossMul(e) : null;
    if (xm) d *= xm.dmg;
    // 护体灵光：先扣罩。罩还在，落在本体上的只有六成；罩一破，六秒内吃满伤还多三成五。
    // 「破罩」是个事件，不是渐变：它要有一声、一圈、两个字 —— 玩家才知道自己刚才那几下没白打。
    let wardBroke = false;
    if (!(opts && opts.noVuln) && e.wardMax > 0) {
      if (e.ward > 0) {
        // 夹击时罩扣得更快：两面受敌，护得住一边护不住另一边
        e.ward = Math.max(0, e.ward - d * ((opts && opts.wardK) || 1) * (xm ? xm.ward : 1));
        d *= WARD_KEEP;
        if (e.ward <= 0) {
          wardBroke = true;
          e.wardT = G.time + WARD_SEC;
          if (e.plan && e.planRule) {
            if (e.pstat) e.pstat.break = (e.pstat.break || 0) + 1;
            if (e.planTicks) {
              if (e.plan.r === 'armor') bossPlanOpen(e, e.planRule.openSec, e.planRule.open);
              if (e.plan.r === 'wardregen') { e.planTicks.wardLock = G.time + (e.planRule.lockSec || 7); e.planTicks.wardAcc = 0; }
            }
          }
          const _ink = save.skin === 'guigu';
          // 「罩破」只给精英和首领：死境里人人带罩，小怪也每个喊一嗓子的话，
          // 一屏二十六只同时破罩就是满屏飘字 —— 那个反馈等于没有反馈。
          if (e.elite || e === G.boss) {
            spawnText(e.x, e.y - e.r - 26, '罩破', '#e0573a', 16, { stroke: true });
            G.shake = Math.max(G.shake, 4);
            if (window.FX3) FX3.spawn('crit', e.x, e.y - e.r * 0.3, { pal: _ink ? 'xue' : 'jin' });
            if (e === G.boss) { if (G.stats) G.stats.bossBreak++; bsubNote('护体已破 · ' + WARD_SEC + ' 秒满伤'); Sfx.buff(); }
            else Sfx.burst();
          }
        }
      } else if (G.time < (e.wardT || 0)) {
        d *= WARD_VULN;
      }
    }
    // Boss 战法（AF）：破绽窗口 / 铁壁 / 羁绊减伤；蓄势累计前摇伤害；反噬窗口反震玩家。
    // 全在「罩结算之后」乘，不改 e.dmg / e.maxhp 本体（BALANCE 口径不动）；弹反反震 noVuln 不吃这些。
    // 只认实体自己身上的档案（主线 Boss / 续战 / 收场追袭 / 同场强敌 / 追兵都各自吃自己那条规则）。
    if (e.plan && e.planRule) {
      const _r = e.planRule, _rk = e.plan.r, _noV = !!(opts && opts.noVuln);
      if (bossPlanOpenNow(e)) {
        d *= (e.planTicks && e.planTicks.openMul) || _r.open || 1.15;
      } else if (_rk === 'armor' || (_rk === 'bond' && bossPlanBondMinions(e) > 0)) {
        d *= (_r.keep != null ? _r.keep : 1);
      }
      if (_rk === 'thorns' && !_noV && G.time < ((e.planTicks && e.planTicks.thornTill) || 0) && G.player && G.player.hp > 0) {
        const _ref = Math.max(1, Math.round(d * (_r.pct || 0.16)));
        hitPlayer(_ref, { n: '反噬', reflect: true }, e);
      }
      if (_rk === 'interrupt' && !_noV && e.pending && e.pending.inter) {
        e.pending.dmg = (e.pending.dmg || 0) + d;
        if (e.pending.dmg >= e.maxhp * (_r.needPct || 0.05) || (e.stunT || 0) > 0) bossPlanBreakCast(e);
      }
    }
    e.hp -= d; e.hitFlash = 0.12;
    // 记一笔「这一下是谁打的」：夹击与合击的判定全靠它。
    // 只有联机时（G.coopRole 非空）才记 —— 单人连这个对象都不创建，主循环里不多一次分配。
    if (G.coopRole && window.Coop && window.Coop.markHit) window.Coop.markHit(e, (opts && opts.src) === 'partner');
    // 单挑型剧情战：煞气靠「打掉的血」给，不靠小怪
    if (e === G.boss && G.map && G.map.type === 'boss' && e.maxhp > 0) {
      gainSha(d / e.maxhp * SHA_BOSS_DUEL);
    }
    // 吸血（顿悟被动）：打出去多少，按比例回一点气血。
    // 血炼神光的吸血只走血光弹体自带的 b.leech（三成五，命中处结算），不在这里再叠一份。
    const lc = (G.bonus.leech || 0) + rp('leech');
    if (lc > 0 && G.player && G.player.hp > 0) {
      G.player.hp = Math.min(G.player.maxhp, G.player.hp + d * Math.min(0.2, lc));
    }
    // 飘字配色要分皮：白字在宣纸上等于隐形（纸底亮度 220+），墨皮下必须换成深墨。
    // 暴击走朱砂 —— 画布画笔那边还会把暖红统一映射成印泥朱（FX_INK），落笔就是真朱砂。
    const ink = save.skin === 'guigu';
    if (!(opts && opts.silentText)) {
      spawnText(e.x, e.y - e.r - 4, Math.round(d),
        crit ? (ink ? '#cf3a22' : '#ffd24a') : edge ? (ink ? '#c0352a' : '#ffb066') : (ink ? '#3a332a' : '#fff'),
        crit ? (ink ? 21 : 18) : edge ? 16 : 13);
      // 「克」字：打对了属性才有。节流 0.4 秒一个 —— 连发五六道雷时不节流会糊成一片，
      // 糊成一片就等于没有反馈。位置偏左上、带暗描边：地图底色深浅不一（浅宣纸到墨底都有），
      // 淡金在浅纸上等于隐形（弹反那一版踩过一次），所以一律朱砂 + 描边。
      if (countered && G.time >= (G._keT || 0)) {
        G._keT = G.time + 0.4;
        spawnText(e.x - 24, e.y - e.r - 18, '克', '#e0573a', 14, { stroke: true });
      }
    }
    if (G.coopRole === 'host' && window.Coop) window.Coop.queueDmg(e.x, e.y - e.r - 4, Math.round(d), crit);
    if (crit) {
      // 暴击：pixelfx 的 crit-hit 顶替原来的两圈印泥环 —— 一次性把「这一下很重」说清楚
      if (window.FX3) FX3.spawn('crit', e.x, e.y - e.r * 0.3, { pal: save.skin === 'guigu' ? 'xue' : 'jin' });
      G.hitStop = Math.max(G.hitStop, 0.018);
      flashCritInk();
      // 水墨皮：朱砂爆点落在怪身上（不是只有全屏泛红 —— 那看着像自己挨打）。
      // 两圈印泥 + 几粒碎朱，颜色会被 FX_INK 统一映射成真朱砂。
      if (ink && !G.safeMode) {
        G.parts.push({ ring: true, x: e.x, y: e.y, r: 3, maxr: e.r * 3.4, life: 0.30, maxlife: 0.30, color: '#c0352a' });
        G.parts.push({ ring: true, x: e.x, y: e.y, r: 1.5, maxr: e.r * 1.7, life: 0.20, maxlife: 0.20, color: '#e0573a' });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 6.283 + Math.random() * 0.5;
          G.parts.push({
            x: e.x, y: e.y, vx: Math.cos(a) * U.rand(80, 150), vy: Math.sin(a) * U.rand(80, 150) - 40,
            life: 0.32, maxlife: 0.32, size: 3, color: i % 2 ? '#e0573a' : '#a8281e'
          });
        }
      }
    }
    // Boss 二阶段触发
    if (e === G.boss && !e.phase2 && e.hp <= e.maxhp * 0.6 && e.hp > 0) startPhase2();
    if (e.hp <= 0) killEnemy(e);
    return d;   // 实际落地伤害（已含全局倍率 / 破绽 / 暴击），弹反印蜕要用它显示真数字
  }
  function killEnemy(e) {
    if (e._dead) return; e._dead = true;
    G.kills++;
    save.totalKills = (save.totalKills || 0) + 1;   // 生涯累计（首页用），与单局 G.kills 各记各的
    // 煞气：小怪 3~5、精英 50、Boss 100 —— 3 分钟一局的燃料
    gainSha(e === G.boss ? 100 : (e.elite ? 50 : U.rand(3, 5)));
    // 厉飞雨·双身份化名系统（P0-1）：干脏活让「厉飞雨」背锅，好事以「韩天尊」留名
    if (save.liUnlocked && !e.isBossAlly) {
      if (save.identity === 'li') {
        save.repBlack++;
      } else {
        save.repWhite++;
      }
      checkHeibaiAch();
    }
    // 跟着的灵宠分一点修为：打得多，长得快
    if (save.pet) petGainXp(save.pet, Math.max(1, (e.xpVal || 1) * 0.3));
    addCombo();
    dropGems(e.x, e.y, Math.max(1, Math.round((e.xpVal || 1) * (curDiff().xp || 1))));
    const dr = (curDiff().drop || 1) * weatherMod('dropMul');
    if (Math.random() < (0.02 + passiveSum('herb'))) dropHerb(e.x, e.y);
    if (Math.random() < 0.16 * dr) dropStone(e.x, e.y, 1);
    const edef = ENEMY_TYPES[e.type];
    const emats = (edef && edef.mats) || null;
    // 打怪杀人也能得法诀：有些人身上就揣着自家功法，掉了走过去捡
    if (edef && edef.skillDrop) {
      const sd = edef.skillDrop;
      const chSkill = (sd.chance || 0.012) * (dr || 1) * (e.elite ? 4 : 1) * (e === G.boss ? 8 : 1);
      if (Math.random() < chSkill) {
        const it = Items.get(sd.id);
        if (it) G.loot.push({ x: e.x, y: e.y, r: 9, bob: Math.random() * 6.28, item: it });
      }
    }
    // 兽卵：有些东西巢里就揣着卵，杀了捡回去，搁灵兽袋里孵
    if (edef && edef.eggDrop) {
      const ed = edef.eggDrop;
      const chEgg = (ed.chance || 0.02) * (dr || 1) * (e === G.boss ? 3 : 1);
      if (Math.random() < chEgg) {
        const it = Items.get(ed.id);
        if (it) G.loot.push({ x: e.x, y: e.y, r: 9, bob: Math.random() * 6.28, item: it });
      }
    }
    // 同场强敌 / 追兵（G.enemies 精英位）倒下：同样结算它的彩头条件与保底掉落，但走精英的普通死亡分支
    if (e !== G.boss && e.plan) bossPlanOnDead(e);
    if (e.elite && G.stats) G.stats.eliteKills++;
    if (e === G.boss) { onBossDead(); }
    else if (e.elite) {
      if (Math.random() < Math.min(1, 0.55 * dr)) dropLoot(e.x, e.y, 1);
      dropMat(e.x, e.y, 3 + (G.diff && G.diff.rarity ? 1 : 0), emats);
      dropStone(e.x, e.y, 3);
      G.hitStop = Math.max(G.hitStop, 0.04); G.shake = Math.max(G.shake, 7);
      bsubNote('斩 ' + (e.name || '精英'));
    } else {
      const ch = (((edef && edef.drop) || 0.03) + passiveSum('drop')) * dr;
      if (Math.random() < ch) dropLoot(e.x, e.y, 0);
      if (Math.random() < 0.18 * dr) dropMat(e.x, e.y, 1, emats);
    }
    spawnShatter(e);   // 先把它自己劈碎（复用它的精灵切 3×3，不用另画碎尸）
    spawnDeath(e.x, e.y);
    Sfx.enemyDie();
  }
  function dropGems(x, y, val) {
    if (val >= 20) { for (let i = 0; i < val; i++) { const a = Math.random() * 6.28, dd = U.rand(0, 42); G.gems.push({ x: x + Math.cos(a) * dd, y: y + Math.sin(a) * dd, r: 5, val: 1 }); } }
    else G.gems.push({ x, y, r: 5, val });
  }
  function dropHerb(x, y) { G.herbs.push({ x, y, r: 6 }); }

  // ---------- 连斩 ----------
  const COMBO_TIERS = [
    { n: 5, name: '初显锋芒' }, { n: 15, name: '势如破竹' },
    { n: 30, name: '杀伐果断' }, { n: 60, name: '剑气如潮' }, { n: 100, name: '一夫当关' }
  ];
  function comboRank(c) { let r = ''; for (const t of COMBO_TIERS) if (c >= t.n) r = t.name; return r; }
  function addCombo() {
    G.combo++; G.comboT = 2.6;
    if (G.combo % 25 === 0) {
      dropStone(G.player.x + U.rand(-30, 30), G.player.y + U.rand(-30, 30), 3);
      spawnText(G.player.x, G.player.y - 26, '连斩 ' + G.combo + ' · 灵石入袋', '#ffd24a', 14);
      Sfx.buff();
    }
    showCombo();
  }
  // 连斩面板（20261111H）：清场一次杀 8~16 只时，addCombo 会被连着调十几次，
  // 每次都 innerHTML 重建 + （跨档位时）强制同步重排 —— 一帧里做十几次，主线程直接堵住。
  // 玩家一帧只可能看见一次，合并到下一帧统一画，视觉完全等价。
  let _comboRaf = 0;
  function showCombo() {
    if (!elCombo) return;
    if (_comboRaf) return;
    _comboRaf = requestAnimationFrame(() => { _comboRaf = 0; paintCombo(); });
  }
  function paintCombo() {
    if (!elCombo) return;
    const c = G.combo;
    if (c === G.lastCombo) return;
    G.lastCombo = c;
    if (c < 3) { hudStyle(elCombo, 'display', 'none'); return; }
    const rank = comboRank(c);
    let tier = 0;
    for (const t of COMBO_TIERS) if (c >= t.n) tier++;
    elCombo.innerHTML = '<b>×' + c + '</b><span>连斩' + (rank ? '　' + rank : '') + '</span>';
    // 只在跨过档位时重放动画，避免每杀一只都强制重排
    if (tier !== G.comboTier) {
      G.comboTier = tier;
      restartAnim(elCombo, 'pop');   // 不再同步强制重排：隔一帧戴类，动画照样从头播
    }
    hudStyle(elCombo, 'display', 'block');
  }
  function resetCombo() {
    G.combo = 0; G.comboT = 0; G.lastCombo = -1; G.comboTier = 0;
    if (_comboRaf) { cancelAnimationFrame(_comboRaf); _comboRaf = 0; }
    if (elCombo) elCombo.style.display = 'none';
  }

  // ==========================================================================
  // 第118轮 · 随行者会受伤、会殒落、要花灵石才回得来
  // --------------------------------------------------------------------------
  // 一条硬规矩：受伤走 hurtAlly()，绝不能复用 hitPlayer() —— 后者会改主角的
  // iv / hurtFlash / hp，还会写 G.shake、G.flash、断连斩，甚至 coopDown() 判负。
  // 随行者只改自己那几个字段，飘字与火花用纯视觉原语，屏震闪白一概不碰。
  // ==========================================================================
  const ALLY_HP_K = 0.5;          // 血量 = 韩立满血的 50%
  const ALLY_R = 9;               // 碰撞半径（与联机队友 pt.r||9 同口径）
  const ALLY_REVIVE_T = 10;       // 殒落后十息
  const ALLY_REVIVE_COST = 10000; // 复生要的灵石
  const ALLY_GUARD_DUR = 3.0;     // 护罩持续
  const ALLY_GUARD_CUT = 0.45;    // 护罩内自己只吃 45% 伤害
  const ALLY_GUARD_ARMOR = 0.18;  // 罩子罩到韩立时给他加的减伤

  function allyEntById(id) {
    return (G.pet && G.pet.id === id) ? G.pet : (G.mate && G.mate.id === id) ? G.mate : null;
  }
  function aliveAllies() {
    const out = [];
    if (G.pet && !G.pet.dead) out.push(G.pet);
    if (G.mate && !G.mate.dead) out.push(G.mate);
    return out;
  }
  // 护体罩罩到主角时并入 armorRate()（仍受它 0.62 的硬顶）
  function allyGuardBonus() {
    const p = G.player; if (!p) return 0;
    for (const a of aliveAllies()) {
      if (a.guardT > 0 && U.dist(p.x, p.y, a.x, a.y) < 96) return ALLY_GUARD_ARMOR;
    }
    return 0;
  }
  function firstAllyHit(x, y, r) {
    for (const a of aliveAllies()) if (U.dist(a.x, a.y, x, y) < r + a.r) return a;
    return null;
  }
  function hurtAllyAt(x, y, r, dmg) {
    for (const a of aliveAllies()) if (U.dist(a.x, a.y, x, y) < r + a.r) hurtAlly(a, dmg);
  }
  function hurtAlliesAll(dmg) { for (const a of aliveAllies()) hurtAlly(a, dmg); }
  function hurtAlly(a, dmg) {
    if (!a || a.dead || a.iv > 0 || G.god) return;
    const taken = Math.max(1, Math.round(dmg * (a.guardT > 0 ? ALLY_GUARD_CUT : 1)));
    a.hp -= taken; a.iv = 0.55; a.hurtFlash = 0.2;
    spawnText(a.x, a.y - 18, '-' + taken, save.skin === 'guigu' ? '#8f2f24' : '#ff7676', 12);
    spawnHit(a.x, a.y, '#c0352a');
    if (a.hp <= 0) { a.hp = 0; killAlly(a); }
  }
  function killAlly(a) {
    a.dead = true; a.deadT = 0; a.guardT = 0; a.skCast = 0; a.starveNoted = 0;
    allyRing(a.x, a.y, 42, '#8f2f24', 0.5);
    allySpark(a.x, a.y, '#8f2f24', 8);
    spawnText(a.x, a.y - 30, '殒', save.skin === 'guigu' ? '#6b2a20' : '#ff7676', 13, { seal: true });
    if (!save.allyDead) save.allyDead = {};
    save.allyDead[a.id] = Date.now();
    // 同行纪：殒落也记一笔。这是「有过往」的那一半 —— 只记一起走过多少场，
    // 记不出「他替你死过几回」。（转世清档时随 along 一起清，人都不一样了）
    togetherOf(a.id).down = ((togetherOf(a.id).down | 0) + 1);
    if (save.allyOwe) delete save.allyOwe[a.id];   // 新一次殒落重新计时，不继承旧欠费
    writeSave();
    Sfx.hurt();
    const d = (window.PETS || []).find(p => p.id === a.id) || (window.MATES || []).find(m => m.id === a.id);
    const nm = d ? d.name : a.id;
    // 钱不够时不能说「十息后复生」—— 第118轮口径是欠费不复生，得回洞府交钱
    notifyBig(nm + ' 殒了 · ' + ((save.stones || 0) >= ALLY_REVIVE_COST
      ? '十息后扣 ' + ALLY_REVIVE_COST + ' 灵石复生'
      : '灵石不够，出去攒够 ' + ALLY_REVIVE_COST + ' 回洞府交钱复生'));
  }
  function reviveAlly(a, fromCave) {
    a.dead = false; a.deadT = 0; a.starveNoted = 0;
    a.hp = a.maxhp; a.iv = 1.6; a.hurtFlash = 0.2; a.guardT = 0;
    if (!fromCave && G.player) {
      a.x = G.player.x + (a === G.mate ? 26 : -26);
      a.y = G.player.y + 12;
    }
    allyRing(a.x, a.y, 52, '#c0352a', 0.55);
    if (window.FX3) FX3.spawn('pickup', a.x, a.y, { pal: 'xue', dim: ALLY_FX_DIM });
    spawnText(a.x, a.y - 34, '复生', save.skin === 'guigu' ? '#6b2a20' : '#7fe0a0', 13, { seal: true });
    Sfx.levelup();
    if (!save.allyDead) save.allyDead = {};
    delete save.allyDead[a.id];
    if (save.allyOwe) delete save.allyOwe[a.id];
    writeSave();
  }
  // 每帧一次：满十息、灵石够，才自动扣钱复生。十息到点钱不够就记入「欠费」台账，
  // 此后哪怕在别处打怪攒够了钱也不自动起身 —— 得打完图出去、回洞府点「交钱复活」。
  // 欠费状态落在 save 里，切图 / 重开浏览器都在；只记一笔，不会反复弹提示。
  function tickAllyRevive(dt) {
    const dead = save.allyDead || {};
    if (!save.allyOwe) save.allyOwe = {};
    for (const id in dead) {
      if (save.allyOwe[id]) continue;         // 欠费：只认洞府交钱，不认自动复生
      const a = (G.pet && G.pet.id === id) ? G.pet : (G.mate && G.mate.id === id) ? G.mate : null;
      if (!a) continue;                       // 没带出门的：台账留着，等洞府交钱
      if (!a.dead) { delete dead[id]; writeSave(); continue; }
      a.deadT = (a.deadT || 0) + dt;
      if (a.deadT < ALLY_REVIVE_T) continue;
      if ((save.stones || 0) < ALLY_REVIVE_COST) {
        save.allyOwe[id] = true;
        a.starveNoted = 1;
        writeSave();
        bsubNote('灵石不足 · 打完这图出去攒够 ' + ALLY_REVIVE_COST + '，回洞府交钱才能复生');
        continue;
      }
      save.stones -= ALLY_REVIVE_COST;
      reviveAlly(a, false);
      bsubNote('复生 · 耗 ' + ALLY_REVIVE_COST + ' 灵石');
      refreshTitle();
    }
  }
  // 洞府「交钱复活」：不设 disabled 按钮（点击事件会上不来），钱不够在点击里提示。
  function payReviveAlly(id) {
    const dead = save.allyDead || {};
    if (!dead[id]) return false;
    if ((save.stones || 0) < ALLY_REVIVE_COST) {
      notify('灵石不足 · 需 ' + ALLY_REVIVE_COST); Sfx.warn(); return false;
    }
    save.stones -= ALLY_REVIVE_COST;
    if (save.allyOwe) delete save.allyOwe[id];
    const a = (G.pet && G.pet.id === id) ? G.pet : (G.mate && G.mate.id === id) ? G.mate : null;
    if (a) reviveAlly(a, true);
    else { delete dead[id]; writeSave(); }
    const d = (window.PETS || []).find(p => p.id === id) || (window.MATES || []).find(m => m.id === id);
    notify((d ? d.name : id) + ' 复生 · 耗 ' + ALLY_REVIVE_COST + ' 灵石'); Sfx.buff();
    if (G.state === 'cave') renderCave();
    refreshTitle();
    return true;
  }
  // 进图 / 洞府换人，三处创建点统一走这里，免得 hp / r / dead 口径各处漂。
  function makeAlly(id, x, y) {
    const p = G.player;
    const maxhp = Math.max(1, Math.round((p ? p.maxhp : 100) * ALLY_HP_K));
    const dead = !!(save.allyDead && save.allyDead[id]);
    return {
      id: id, x: x, y: y, cd: 0.6, bob: 0, r: ALLY_R,
      maxhp: maxhp, hp: dead ? 0 : maxhp, dead: dead, deadT: 0,
      iv: 0, hurtFlash: 0, guardT: 0, starveNoted: 0,
      dir: 1, moving: false, gait: 0, roam: Math.random() * 6.28,
      dodgeT: 0, dodgeFx: 0, dodgePrev: null, dodgeFrom: null, dodgeThreats: 0, dodging: false, kiting: false,
      skCd: null, skCast: 0, artCd: { guard: 0.5, melee: 0.9, ranged: 1.3 }
    };
  }

  // ---------- 弹反系统（凡人味防御 · 20261111D） ----------
  // 入口：hitPlayer(dmg, sk, src)。sk = 招式类对象（含 n/fx/boss）或弹体/地面区（含 skN/skFx/bossName）；
  //      src = 攻击来源实体（Boss/敌人），用于反伤；无实体可传 null。
  // 状态机：idle → arming（按住未超 tap.window）→ hold（超过窗口长按，衰减减伤 + 耗煞气）
  //      → 松开/超时收招 → cd（HOLD.cdSec）。仅单人/房主结算（coopRole!=='client'）。
  function parryCarrier() {
    if (!window.PARRY) return null;
    const id = save.equip && save.equip.guard;
    if (!id) return null;
    const it = Items.get(id);
    if (!it || it.slot !== 'guard') return null;
    for (const k in PARRY.CARRIERS) {
      const c = PARRY.CARRIERS[k];
      if (c.itemId === id && c.enabled) return c;
    }
    return null;
  }
  // ---------- 弹反命中的「爽感」（20261111E）----------
  // 数值全在 js/parry.js 的 JUICE；这里只负责把它落成顿帧 / 震动 / 音效 / 粒子 / 击退 / 破绽。
  function parryJ() {
    return (window.PARRY && window.PARRY.JUICE) || {
      hitStop: 0.18, hitStopChain: 0.03, shakeTap: 26, shakeCounter: 9, knock: 52, stun: 0.62,
      vulnSec: 2.4, vulnMul: 1.70, chainWin: 2.4, chainMax: 7, chainDamage: 0.25,
      counterHpPct: 0.05, bossCounterMul: 1.5, clearR: 172, clearElitePct: 0.35, invSec: 0.5, invSecMax: 2,
      shaBack: 18, healPct: 0.02, sparkN: 26, hapticTap: [26, 34, 46], hapticBoss: [34, 42, 78]
    };
  }
  // 触屏震动：桌面浏览器没有 navigator.vibrate → 静默跳过（不报错、不提示）
  function haptic(pat) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pat);
    } catch (e) {}
  }
  // 重播一段 CSS 动画的常规写法是「摘类 → 读一次 offsetWidth 强制重排 → 加类」。
  // 那次同步重排要等浏览器把整棵文档重新算完；弹反一次会连续触发三处（贴边金环 / 按钮 /
  // 连斩面板），在低端机上就是「一次弹反卡掉十几帧」的主因之一（6x 节流实测同步段 55~70ms）。
  // 换成「摘类 → 下一帧加类」：中间那 16ms 正好是两段动画之间的空档，视觉上完全等价。
  function restartAnim(el, cls) {
    if (!el || !el.classList) return;
    if (!el.classList.contains(cls)) { el.classList.add(cls); return; }   // 没在播：戴上类就会起播
    // 已经在播：把动画时间拨回 0 —— 和「摘类 → 强制重排 → 加类」同一个效果，但一次布局都不用算。
    const anims = (typeof el.getAnimations === 'function') ? el.getAnimations() : null;
    if (anims && anims.length) {
      for (const a of anims) { try { a.currentTime = 0; a.play(); } catch (e) {} }
      return;
    }
    // 老浏览器兜底：隔一帧戴类（16ms 的空档在视觉上等于两段动画之间的间隔）
    el.classList.remove(cls);
    const add = () => { if (el.isConnected === false) return; el.classList.add(cls); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(add); else add();
  }
  // 贴边金环一闪（DOM 层，不随镜头抖）。节流 90ms：连反也不会卡成常亮。
  let _parryHitAt = 0;
  function parryHitFlash() {
    if (!elParryHit) return;
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (now - _parryHitAt < 90) return;
    _parryHitAt = now;
    try { restartAnim(elParryHit, 'go'); } catch (e) {}
  }
  // 大爆炸清场（20261111G）：那圈冲击波不只是好看，它真的「炸」——
  // 半径内的小怪、飞来的弹幕、地上的持续区与真判定光柱一起被扫掉。
  // 三条边界：① 不碰 Boss（Boss 只吃反震 / 硬直 / 破绽，不然弹反就成了一次按键秒 Boss）；
  //          ② 精英不秒杀，按最大生命重创（否则「一键清精英」会把精英的设计抹平）；
  //          ③ 预警圈（G.tells）**不清** —— 它和实际出招是分开计时的，删掉圈只是把警告藏了，
  //             招式照样落下来，等于用一次弹反换来一次看不见的偷袭。
  // 返回 { kills, wiped, R }：kills = 清掉的杂兵数，wiped = 被震碎的弹幕/区域等，QA 与飘字用。
  function parryBlast() {
    const J = parryJ(), p = G.player;
    if (!p) return { kills: 0, wiped: 0, R: 0 };
    const R = J.clearR || 172;
    const gm = Math.max(0.0001, dmgMul());
    let kills = 0, wiped = 0;
    const burst = (x, y, rr, col) => {
      if (G.safeMode) return;        // 安全模式：清场照清，碎屑不画
      // 细环 + 短命：一开始用 5px 粗环，一堆小怪同时炸出来像撒了一地红圈按钮；
      // 收细到 2.6px、22ms 内散尽，读起来才是「被打灭了」而不是「地上多了个标记」。
      G.parts.push({ ring: true, hard: true, lw: 2.6, x: x, y: y, r: 2, maxr: Math.max(18, rr), life: 0.22, maxlife: 0.22, color: col || '#ffb060' });
    };
    // ① 小怪：杂兵直接抹掉 —— 但走正规伤害链路，掉落 / 连斩 / 煞气 / 精英判定一个不少。
    //    血量给到「刚好够死」而不是天文数字：一屏飘满夸张伤害反而看不出清场，只看出一堆数字。
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (!e || e._dead) continue;
      if (U.dist(p.x, p.y, e.x, e.y) > R + (e.r || 10)) continue;
      if (e.elite) {
        damageEnemy(e, (e.maxhp || 1) * (J.clearElitePct || 0.35) / gm, { silentText: true, noVuln: true });
        wiped++;
      } else {
        damageEnemy(e, ((e.hp || 1) + 1) / gm, { silentText: true });
        kills++;
      }
      // 每一只都原地炸一小圈：要让「一片全清」看得见，而不是几只怪自己默默消失
      burst(e.x, e.y, (e.r || 12) * 3);
    }
    // ② 弹幕：飞在半路的敌人攻击一并震碎（撒一簇火星，别让它凭空蒸发）
    // 帧率已经吃紧时每颗只撒 1 粒（见 parryJuice 的 heavy）：八十颗弹幕 × 3 粒就是 240 个粒子，
    // 那点碎火星在卡成 20fps 的屏幕上根本看不清，却实打实压在每帧的绘制里。
    const emberN = G.safeMode ? 0 : (_frameReal > 34 ? 1 : 3);
    for (let i = G.ebullets.length - 1; i >= 0; i--) {
      const b = G.ebullets[i];
      if (U.dist(p.x, p.y, b.x, b.y) > R + (b.r || 6)) continue;
      for (let k = 0; k < emberN; k++) {
        const a2 = Math.random() * 6.2832;
        G.parts.push({ x: b.x, y: b.y, vx: Math.cos(a2) * U.rand(60, 150), vy: Math.sin(a2) * U.rand(60, 150), life: 0.24, maxlife: 0.24, size: 3, color: '#ffd88a' });
      }
      G.ebullets.splice(i, 1); wiped++;
    }
    // ③ 地面持续区（减速 / 漩涡）：只做视觉与拉扯、不结算伤害，扫掉不改难度，但「炸干净」的手感得有
    for (let i = G.zones.length - 1; i >= 0; i--) {
      const z = G.zones[i];
      if (U.dist(p.x, p.y, z.x, z.y) > R) continue;
      burst(z.x, z.y, (z.r || 30) * 0.8, '#ffb060');
      G.zones.splice(i, 1); wiped++;
    }
    // ④ 真判定持续招（光柱 / 横扫 / 地刺）：这才是「敌对攻击」里最该被炸掉的那一层
    for (let i = G.hazards.length - 1; i >= 0; i--) {
      const h = G.hazards[i];
      let near = U.dist(p.x, p.y, h.x || 0, h.y || 0) <= R;
      if (!near && h.pts) for (const q of h.pts) { if (U.dist(p.x, p.y, q.x, q.y) <= R) { near = true; break; } }
      if (!near) continue;
      burst(h.x != null ? h.x : p.x, h.y != null ? h.y : p.y, 60, '#ffd88a');
      G.hazards.splice(i, 1); wiped++;
    }
    return { kills: kills, wiped: wiped, R: R };
  }


  // 一整套命中反馈：顿帧 → 震动 → 音效 → 金环 → 刀光冲击波 → 击退硬直破绽 → 大爆炸清场 → 连反
  // 返回本次连反层数（1 = 断连后的第一下）
  function parryJuice(src, ang, auto) {
    const J = parryJ(), p = G.player, pr = G.parry;
    // 美术档位（20261111H 建 / 20261111I 改看真实帧间隔）
    // heavy：已经掉到 ~30fps 以下 —— 再来 16 道光芒 + 26 颗火星 + 逐像素爆点，只会把「卡一下」变成「卡死」
    // fatal：掉到 ~14fps 以下 —— 只留骨架（冲击波 / 弯月 / 清场边界环 / 清场本身），其余全砍
    // q=0：主循环连错 8 次（G.safeMode）—— 特效整个关掉，先保住「还能继续打」
    const heavy = _frameReal > 34;
    const fatal = _frameReal > 70;
    const q = G.safeMode ? 0 : 1;
    // 连反链：上一次成功仍在窗口内 → 累加；否则重新从 1 起
    pr.chain = (pr.chain > 0 && pr.chainT > 0) ? Math.min(J.chainMax, pr.chain + 1) : 1;
    pr.chainT = J.chainWin;

    // 1) 世界停一拍 + 镜头震动。这一下必须"实"
    G.hitStop = Math.max(G.hitStop, J.hitStop + Math.min(0.12, (Math.max(1, pr.chain || 1) - 1) * (J.hitStopChain || 0.03)));
    G.shake = Math.max(G.shake, J.shakeTap + (Math.max(1, pr.chain || 1) - 1) * 2);

    // 2) 手心里震一下（Boss 被打退时节奏更长）
    const isBoss = !!(src && (src.boss || src === G.boss));
    haptic(isBoss ? J.hapticBoss : J.hapticTap);

    // 3) 金铁交击（专属音效，不是普通受击）
    if (Sfx && Sfx.parry) Sfx.parry(pr.chain);

    // 4) 贴边金环一闪 + 按钮自己亮一下（按下去的手也得到回音）
    if (!fatal) parryHitFlash();          // 全屏贴边环：最吃力时先省它，按钮自身的小亮仍保留
    if (elParryBtn) restartAnim(elParryBtn, 'ok');

    // 5) 主角身上炸开一整套「格开」：三层同心冲击波 + 正反两道弯月刀光 + 一圈放射光芒 + 像素爆点。
    //    水墨皮：刀光/冲击波改朱砂，并给一次性命中反馈打 hard 标记 ——
    //    浅宣纸的降彩规则(softRingFx)会把它压成灰线，弹反在纸皮上就毫无存在感。
    const ink = !!(save && save.skin === 'guigu');
    const a0 = (typeof ang === 'number' && isFinite(ang)) ? ang : -Math.PI / 2;
    const C_HOT = '#c0352a';     // 朱砂：浅宣纸和暗底都读得出来，也和水墨皮的印蜕同一套色
    const C_CORE = '#ffb43c';    // 暖金芯
    if (p && q) {
      // 尺寸一律用绝对值（而不是乘主角半径）：主角 r 只有 9px，按 r 缩放出来的「大爆炸」实际只有 50px，
      // 在 Boss 面前根本不算事。这里直接按屏幕尺度给：主环 ~150px、光芒最远 ~170px。
      // 像素爆点：金皮放大到 2.4 倍；水墨皮收一点（纸底上大团深红会糊成一块墨渍）
      // 像素爆点是每帧重建整块缓冲的（pixelfx 逐像素合成），掉帧时先省它 —— 它只是加法装饰，
      // 冲击波和弯月才是这记弹反的骨架
      if (window.FX3 && !heavy && q) FX3.spawn('nova', p.x, p.y, { pal: ink ? 'xue' : 'jin', scale: ink ? 1.6 : 2.4 });
      G.parts.push({ slash: true, hard: true, x: p.x, y: p.y, ang: a0, arc: 2.5, rad: 82, life: 0.34, maxlife: 0.34, color: C_HOT });
      G.parts.push({ slash: true, hard: true, x: p.x, y: p.y, ang: a0 + Math.PI, arc: 1.7, rad: 58, life: 0.28, maxlife: 0.28, color: C_CORE });
      G.parts.push({ ring: true, hard: true, lw: 13, x: p.x, y: p.y, r: 8, maxr: 156, life: 0.46, maxlife: 0.46, color: C_HOT });
      G.parts.push({ ring: true, hard: true, lw: 8, x: p.x, y: p.y, r: 6, maxr: 96, life: 0.34, maxlife: 0.34, color: C_CORE });
      G.parts.push({ ring: true, hard: true, lw: 5, x: p.x, y: p.y, r: 4, maxr: 52, life: 0.22, maxlife: 0.22, color: '#ffffff' });
      // 清场边界环（20261111G）：最外圈这条细金环就是「炸得到哪」的分界线 ——
      // 玩家得看得见这一圈，才会知道「站远了没用、站近了一键盘全清」。
      G.parts.push({ ring: true, hard: true, lw: 3, x: p.x, y: p.y, r: 14, maxr: J.clearR || 172, life: 0.52, maxlife: 0.52, color: C_CORE });
      // 放射光芒：16 道长短不一的直线「炸」出去（掉帧时对半砍，密度减半但观感仍是「炸出去」）
      const rayN = fatal ? 6 : (heavy ? 8 : 16);
      for (let i = 0; i < rayN; i++) {
        const a3 = a0 + (i / rayN) * 6.2832 + U.rand(-0.06, 0.06);
        G.parts.push({
          ray: true, hard: true, x: p.x, y: p.y, ang: a3, len: U.rand(78, 168),
          life: 0.26, maxlife: 0.26, color: i % 3 ? C_HOT : '#ffffff'
        });
      }
    }

    // 6) 反震真落到对方身上：击退 + 硬直 + 破绽 + 火星
    if (src && src.hp != null && !src._dead) {
      const k = isBoss ? J.knock * 0.55 : J.knock;
      src.x += Math.cos(a0) * k; src.y += Math.sin(a0) * k;
      src.hitFlash = Math.max(src.hitFlash || 0, 0.32);
      if (src.stunT != null || src.boss || src === G.boss) {
        // 用 ||0 兜底：Boss 对象本身没有 stunT 字段，原来的 !=null 判断会让「反震 Boss 硬直」直接失效
        src.stunT = Math.max(src.stunT || 0, isBoss ? J.stun * 0.75 : J.stun);
      }
      if (window.FX3 && !heavy && q) FX3.spawn('crit', src.x, src.y - (src.r || 18) * 0.3, { pal: ink ? 'xue' : 'jin', scale: 2.6 });
      G.parts.push({ ring: true, hard: true, lw: 10, x: src.x, y: src.y, r: 10, maxr: Math.max(124, (src.r || 20) * 5), life: 0.34, maxlife: 0.34, color: '#c0352a' });
      // 火星：数量翻倍、飞得更远（原来 10 颗 110–250，现在 26 颗 150–380）；掉帧时减到 12
      const sparkN = fatal ? 6 : (heavy ? 12 : J.sparkN);
      for (let i = 0; i < sparkN; i++) {
        const a2 = a0 + U.rand(-1.25, 1.25);
        G.parts.push({
          x: src.x, y: src.y, vx: Math.cos(a2) * U.rand(150, 380), vy: Math.sin(a2) * U.rand(150, 380) - 40,
          life: 0.42, maxlife: 0.42, size: ink ? 5 : 4, color: ink ? (i % 2 ? '#c0352a' : '#8c1f16') : (i % 2 ? '#ffe9a8' : '#ff9d5c')
        });
      }
      G.shake = Math.max(G.shake, J.shakeTap + J.shakeCounter);
      // 「破绽」改用大号带描边飘字：它是「接下来这段时间打它更疼」的提示，小字容易被忽略
      spawnText(src.x, src.y - (src.r || 12) - 26, '破绽', '#ffb060', 20, { punch: true, stroke: true });
    }

    // 7) 大爆炸清场（20261111G）：冲击波扫过的地方，杂兵 / 弹幕 / 持续区 / 光柱一起没了。
    //    放在反震之后：先让「反震」那一记数字落到来源身上，再由爆炸收尾 —— 顺序反了，
    //    来源会先被爆炸抹掉，反震的印蜕和破绽就都没了。
    // 第134轮：大衍自动弹反（auto）不清场 —— 荡清一整片是「一次性大收益」，1/5 折不了，只留给手动；其余反馈照旧
    const blast = auto ? { kills: 0, wiped: 0, R: 0 } : parryBlast();
    pr.lastBlast = blast;    // QA 探针读它（parryState().lastBlast.kills / .wiped）
    // 8) 无敌帧：格开之后的这半秒刀枪不入；连反往上叠，封顶 2 秒。
    //    时长 = 0.5s × 连反层数（×1 半秒 / ×2 一秒 / ×4 两秒封顶），而不是「剩余时间 +0.5」——
    //    弹反收招有 1s CD，剩余时间口径下永远叠不起来，这个功能就成了摆设。
    //    用 max 保底：已经给出的无敌不会被一次断连反过来缩短。
    const ivSec = J.invSec || 0.5, ivMax = J.invSecMax || 2;
    pr.ivGrant = Math.max(pr.ivGrant || 0, Math.min(ivMax, ivSec * Math.max(1, pr.chain || 1)));
    if (p) p.iv = Math.max(p.iv || 0, pr.ivGrant);
    if (blast.kills + blast.wiped >= 2) {
      // 只报一个总数：这一下真正「扫空一片」的时候才值得占一行字。
      // 位置压到主角脚下 46px —— 原来在 +30，正好压在爆炸核心和「格开」中间，三个字糊成一团。
      spawnText(p.x, p.y + p.r + 46, '荡清 ' + (blast.kills + blast.wiped), '#ffd88a', 17, { punch: true, stroke: true, life: 0.9 });
    }

    // 9) 连反：把「接连格了几次」说清楚（伤害加成在 hitPlayer 里算）
    //    越往上越大 —— ×2 到 ×7 是看得见的爬升，才有"再格一次"的冲动。
    if (p && pr.chain >= 2) {
      spawnText(p.x, p.y - p.r - 40, '连反 ×' + pr.chain, '#ffe6a8', 22 + Math.min(16, pr.chain * 2), { punch: true, stroke: true, life: 1.1 });
    }
    return pr.chain;
  }

  function parryAttr(skLike, srcLike) {
    const P = window.PARRY; if (!P) return 'phys';
    // 弹体渲染类 k → 招式 fx：fan/beam/ring/nova/rain/mist 与 FX_ATTR 同口径（shard=扇/blade=剑光等）
    const KIND_FX = { shard: 'fan', orb: 'ring', blade: 'beam', drop: 'rain', heavy: 'nova', mist: 'mist' };
    const name = (skLike && (skLike.n || skLike.skN || skLike.name)) || (srcLike && (srcLike.name || srcLike.n)) || '';
    const fx = (skLike && (skLike.fx || skLike.skFx || KIND_FX[skLike.k])) || '';
    if (P.SKILL_ATTR[name]) return P.SKILL_ATTR[name];
    for (const attr in P.KEYWORDS) {
      const kws = P.KEYWORDS[attr];
      for (const kw of kws) if (name.indexOf(kw) >= 0) return attr;
    }
    if (fx && P.FX_ATTR[fx] != null) return P.FX_ATTR[fx];
    const boss = (skLike && (skLike.boss || skLike.bossName)) || (srcLike && (srcLike.name || srcLike.bossName)) || '';
    if (boss && P.SPIRIT_BOSSES.has(boss)) return 'spirit';
    return 'phys';
  }
  function parryResolve(dmg, skLike, src) {
    const c = parryCarrier();
    if (!c || !c.enabled) return null;
    const pr = G.parry; if (!pr) return null;
    // 对决：红 / 黑招不可弹（影之刃零：红只闪）—— 直接走未格开分支
    if (duelOn() && duelDanger(duelHitColor(skLike, src))) return null;
    if (pr.state === 'idle' || pr.state === 'cd') return null;
    const P = window.PARRY;
    const attr = parryAttr(skLike, src);
    const mat = P.MATRIX[attr] || P.MATRIX.phys;
    if (pr.state === 'arming') {
      const tap = c.tap; if (!tap) return null;   // 不支持单击的载体（金刚符）不应进入 arming
      const auto = !!pr.autoTap; pr.autoTap = 0;   // 第134轮：大衍挂机自动弹反标记（手动按下恒为 false）
      // 载体可以直接钉死减伤（狼首玉如意 tap.reduce=1.0：一挡即免伤），也可以只缩放（reduceMul）
      const baseReduce = (tap.reduce != null) ? tap.reduce : mat.tap.reduce;
      const reduce = baseReduce * (tap.reduceMul != null ? tap.reduceMul : 1);
      const counter = mat.tap.counter * (tap.counterMul != null ? tap.counterMul : 1);
      // 载体自带的特殊效果优先（白磷盾的蚀 / 青凝镜的定器 / 遮天钟的钟鸣 / 弥天镯的月华），
      // 没有才回落到招式属性自带的那一条（毒系清侵蚀 / 困禁解控）。
      // 这里原先只读 mat.tap.special —— 于是载体上写的 special 全是死数据。
      const sp = c.special || mat.tap.special || null;
      return { handled: true, type: 'tap', reduce: reduce, counter: counter, special: sp, attr: attr, src: src, carrier: c, auto: auto };
    }
    if (pr.state === 'hold') {
      const defAttr = (c.hold && c.hold.attr) ? c.hold.attr : attr;
      const baseRow = P.MATRIX[defAttr] || mat;
      const base = baseRow.hold.base;
      let mul = 1;
      for (const d of P.HOLD_DECAY) { if (pr.holdT < d.sec) { mul = d.mul; break; } }
      // 载体自己的罩面大小：黄罗伞 1.12 / 金刚符 1.05 / 精钢环 0.80 —— 小盾撑不住，大伞撑得住。
      // 硬顶 0.95：留 5% 的漏，长按不能变成完全无敌（凡人味：没有白拿的防御）。
      const cmul = (c.hold && c.hold.mul) || 1;
      let reduce = Math.min(0.95, base * mul * cmul);
      const lowSha = !!pr.shaLow;
      if (lowSha) reduce = P.HOLD.lowShaFallback;
      return { handled: true, type: 'hold', reduce: reduce, counter: 0, special: null, attr: attr, src: src, carrier: c, lowSha: lowSha };
    }
    return null;
  }
  function parryPress() {
    if (G.state !== 'play') return;
    const c = parryCarrier();
    if (!c) {
      // 无载体不能静默 return：玩家按的是战斗里最重要的那颗键，
      // 什么都不发生等于在告诉他「这系统不存在」。给提示 + 按钮抖一下，三秒不重复刷屏。
      const now = G.time || 0;
      if (now - (G._parryNoCarrier || -99) > 3) {
        G._parryNoCarrier = now;
        bsubNote('未佩护体法宝 · 洞府装备页可装配');
        if (Sfx && Sfx.warn) Sfx.warn();
      }
      const btn = elQuickBtns && elQuickBtns[2];
      if (btn) restartAnim(btn, 'nudge');
      return;
    }
    const pr = G.parry; if (!pr) return;
    if (pr.state !== 'idle' || pr.cd > 0) return;
    if (c.tap == null) { pr.state = 'hold'; pr.holdT = 0; pr.shaLow = false; }
    else { pr.state = 'arming'; pr.pressT = G.time; }
  }
  function parryRelease() {
    const pr = G.parry; if (!pr) return;
    if (pr.state === 'arming') { pr.state = 'idle'; }   // 单击窗口内松手未触发弹反 = 收招（无惩罚）
    else if (pr.state === 'hold') { endParry(true); }
  }
  function endParry(cd) {
    const pr = G.parry; if (!pr) return;
    pr.state = cd ? 'cd' : 'idle';
    pr.cd = cd ? (window.PARRY.HOLD.cdSec) : 0;
    pr.holdT = 0; pr.shaLow = false;
  }
  function updateParry(dt) {
    const pr = G.parry; if (!pr) return;
    const c = parryCarrier();
    // 连反窗口 / 破绽计时：与状态机无关，收招之后照样走
    if (pr.chainT > 0) { pr.chainT -= dt; if (pr.chainT <= 0) { pr.chainT = 0; pr.chain = 0; } }
    if (pr.vulnT > 0) { pr.vulnT -= dt; if (pr.vulnT <= 0) { pr.vulnT = 0; pr.vulnE = null; } }
    // 爆炸无敌帧的授权额度也跟着时间走：它只负责「这一下给到多久」，真正免伤看 p.iv
    if (pr.ivGrant > 0) { pr.ivGrant -= dt; if (pr.ivGrant < 0) pr.ivGrant = 0; }
    if (pr.state === 'arming') {
      if (c && c.tap && (G.time - pr.pressT) >= c.tap.window) { pr.state = 'hold'; pr.holdT = 0; pr.shaLow = false; }
    } else if (pr.state === 'hold') {
      pr.holdT += dt;
      const P = window.PARRY;
      const defAttr = (c && c.hold && c.hold.attr) ? c.hold.attr : 'phys';
      const m = P.MATRIX[defAttr] || P.MATRIX.phys;
      let shaMul = 1, extra = 0;
      if (m && m.hold) { if (m.hold.shaMul) shaMul *= m.hold.shaMul; if (m.hold.extraSha) extra += m.hold.extraSha; }
      const need = (P.HOLD.costPerSec + extra) * (G.sha ? G.sha.need : 120) * dt * shaMul;
      if (G.sha && G.sha.v >= need) { G.sha.v -= need; pr.shaLow = false; }
      else { pr.shaLow = true; if (G.sha) G.sha.v = 0; }
      if (pr.holdT >= P.HOLD.maxSec) endParry(true);
    } else if (pr.state === 'cd') {
      pr.cd -= dt; if (pr.cd <= 0) { pr.cd = 0; pr.state = 'idle'; }
    }
    // 蚀 DoT 结算（白磷盾弹反成功的持续伤害）
    if (G.etch && G.etch.length) {
      for (let i = G.etch.length - 1; i >= 0; i--) {
        const e2 = G.etch[i]; e2.t -= dt; e2.acc += dt;
        if (e2.e && !e2.e._dead && e2.e.hp != null) {
          let g2 = 0;
          while (e2.acc >= 0.5 && g2++ < 40) { damageEnemy(e2.e, e2.dmg); e2.acc -= 0.5; }
        }
        if (e2.t <= 0) G.etch.splice(i, 1);
      }
    }
  }
  function applyParrySpecial(kind, e) {
    if (kind === 'etch' && e) {
      const dmg = Math.max(2, Math.round((e.maxhp || 100) * 0.01));
      let ex = null; for (const x of (G.etch || [])) if (x.e === e) { ex = x; break; }
      if (ex) { ex.t = 3; ex.dmg = Math.max(ex.dmg, dmg); }
      else { G.etch = G.etch || []; G.etch.push({ e: e, t: 3, acc: 0, dmg: dmg }); }
      spawnText(e.x, e.y - (e.r || 10) - 6, '蚀', '#9ad88a', 12);
    } else if (kind === 'clearErosion1') {
      // poison 行自带：清除自身煞气侵蚀（当前无独立侵蚀层数，留接口）
    } else if (kind === 'free') {
      if (G.player) { G.player.rootT = 0; G.player.slowT = 0; }
    } else if (kind === 'knock' && e) {
      // 遮天钟：钟鸣一声，把来敌连人带势推出去 —— 不是伤害，是「站不住」。
      // Boss 推得少（55%）：推飞了就没法打，和 JUICE.knock 一个口径。
      const p0 = G.player;
      if (p0 && e.x != null && !e._dead) {
        const boss0 = !!(e.boss || e === G.boss);
        const ang = Math.atan2(e.y - p0.y, e.x - p0.x);
        const R = boss0 ? 34 : 76;
        e.x += Math.cos(ang) * R; e.y += Math.sin(ang) * R;
        e.stunT = Math.max(e.stunT || 0, boss0 ? 0.30 : 0.55);
        spawnText(e.x, e.y - (e.r || 12) - 8, '钟鸣', '#ffd88a', 14, { punch: true });
      }
    } else if (kind === 'seal1s' && e) {
      // 青凝镜：定器 —— 打断对方正在起手的那一手（castT 重新蓄），并僵住一瞬。
      // 只认「手」不认「身」：不减速、不扣血，所以对 Boss 也不会变成一记白送的重击。
      const boss1 = !!(e.boss || e === G.boss);
      e.stunT = Math.max(e.stunT || 0, boss1 ? 0.35 : 0.70);
      if (e.castT != null) e.castT = Math.max(e.castT, 1.6);
      spawnText(e.x, e.y - (e.r || 12) - 8, '定器', '#9ad8ff', 14, { punch: true });
    } else if (kind === 'moonSlow') {
      // 弥天镯：月华洒下，近处群妖一时凝滞；Boss 只凝一半 —— 否则一次格开就是一次群体定身。
      const p1 = G.player; if (!p1) return;
      const R = 170;
      let n = 0;
      for (const en of allEnemies()) {
        if (!en || en._dead) continue;
        if (U.dist(p1.x, p1.y, en.x, en.y) > R) continue;
        const boss2 = !!(en.boss || en === G.boss);
        en.stunT = Math.max(en.stunT || 0, boss2 ? 0.30 : 0.80);
        n++;
      }
      if (!G.safeMode) G.parts.push({ ring: true, x: p1.x, y: p1.y, r: 10, maxr: R, life: 0.5, maxlife: 0.5, color: '#cfd8ff' });
      if (n) spawnText(p1.x, p1.y - p1.r - 44, '月华', '#cfd8ff', 15);
    }
  }

  // ---------- 对决节奏 P1（影之刃零式四色）：招生 / 红招表现 / 闪身看破 ----------
  // 全部只在 ?duel=1 下生效（duelOn()），默认关闭；数值与口径见 js/duel.js 顶部与 docs/第129轮。
  function duelOn() { return !!(DUEL_FLAG && window.DUEL); }
  function duelDanger(col) { return col === 'red' || col === 'black'; }
  // 大衍挂机自动应对（第134轮）：挂机时自动闪身 / 自动弹反的数值收益系数 = DUEL.NUM.auto.rewardMul（1/5）；手动恒为 1
  function duelAutoK() {
    const A = window.DUEL && window.DUEL.NUM && window.DUEL.NUM.auto;
    return (duelOn() && G.autoOn && A && typeof A.rewardMul === 'number' && A.rewardMul > 0 && A.rewardMul < 1) ? A.rewardMul : 1;
  }
  // 实体（Boss / 精英 / 同场强敌）的招式颜色：按 b.duel.colors 与 kit.skills 下标对齐
  // 二阶段换牌后（b.phase2）改读 b.duel._p2.colors（第一条白升蓝 / 第一条蓝升红）
  function duelColorsOf(b) {
    if (!b || !b.duel) return null;
    return (b.phase2 && b.duel._p2) ? b.duel._p2.colors : b.duel.colors;
  }
  function duelTemplatesOf(b) {
    if (!b || !b.duel) return null;
    return (b.phase2 && b.duel._p2) ? b.duel._p2.templates : b.duel.templates;
  }
  function duelSkillColor(b, sk) {
    if (!b || !sk || !b.duel || !b.kit || !b.kit.skills) return '';
    const i = b.kit.skills.indexOf(sk);
    const cols = duelColorsOf(b);
    return (i >= 0 && cols) ? (cols[i] || '') : '';
  }
  // 一次来袭的命中颜色：弹幕/地面招式带 dcol 标签；直接 hitPlayer(dmg, sk, b) 走 src.kit 下标
  function duelHitColor(skLike, srcLike) {
    if (!duelOn()) return '';
    if (skLike && skLike.dcol) return skLike.dcol;
    if (srcLike && srcLike.duel && srcLike.kit && skLike && srcLike.kit.skills) {
      const i = srcLike.kit.skills.indexOf(skLike);
      if (i >= 0) return srcLike.duel.colors[i] || '';
    }
    return '';
  }
  // 削罩（看破 / 弹反蓝招）：到 0 即破罩 —— 晕 1.2 秒 + 6 秒满伤（与 damageEnemy 破罩同口径）
  function duelWardCut(e, frac, stun) {
    if (!e || !(e.wardMax > 0) || !(e.ward > 0)) return false;
    e.ward = Math.max(0, e.ward - e.ward * frac);
    if (e.ward > 0.001) return false;
    e.ward = 0; e.wardT = G.time + WARD_SEC;
    if (stun > 0) e.stunT = Math.max(e.stunT || 0, stun);
    spawnText(e.x, e.y - (e.r || 20) - 26, '罩破', '#e0573a', 16, { stroke: true });
    G.shake = Math.max(G.shake, 4);
    if (window.FX3) FX3.spawn('crit', e.x, e.y - (e.r || 20) * 0.3, { pal: save.skin === 'guigu' ? 'xue' : 'jin' });
    if (e === G.boss) { if (G.stats) G.stats.bossBreak++; bsubNote('护体已破 · ' + WARD_SEC + ' 秒满伤'); Sfx.buff(); }
    else Sfx.burst();
    return true;
  }
  // 看破：红 / 黑招落在闪身无敌帧内 —— 免伤 + 破绽 3.5s + 削罩 22% + 回煞 12 + 锋芒
  // 第134轮：大衍挂机自动闪身也会走到这里，但收益按 duelAutoK() 折成 1/5（破绽 0.7s / 削罩 4.4% / 回煞 2.4 / 锋芒 0.28s）
  function duelKanpo(src) {
    const p = G.player; if (!p) return;
    const N = window.DUEL.NUM;
    const _ak = duelAutoK();
    const _auto = _ak < 1;
    G.hitStop = Math.max(G.hitStop || 0, 0.07);
    G.shake = Math.max(G.shake, 7);
    if (Sfx && Sfx.parry) Sfx.parry(1);
    spawnText(p.x, p.y - p.r - 54, _auto ? '自动 · 看破' : '看破', _auto ? '#9fe0ff' : '#ffd24a', _auto ? 22 : 28, { punch: true, stroke: true, life: 1.1 });
    if (!G.safeMode) G.parts.push({ ring: true, hard: true, x: p.x, y: p.y, r: 8, maxr: 132, life: 0.38, maxlife: 0.38, color: _auto ? '#9fe0ff' : '#ffd24a' });
    if (src && src.hp != null && !src._dead) {
      if (G.parry) { G.parry.vulnE = src; G.parry.vulnT = N.dodge.vulnSec * _ak; }
      duelWardCut(src, N.dodge.wardCut * _ak, N.break.stun);
      spawnText(src.x, src.y - (src.r || 20) - 28, '破绽 ' + (N.dodge.vulnSec * _ak).toFixed(1) + ' 秒', '#ffd88a', 15, { punch: true, stroke: true });
    }
    if (G.sha && G.sha.need > 0) G.sha.v = Math.min(G.sha.need, G.sha.v + N.dodge.shaBack * _ak);
    if ((G.edgeT || 0) < DASH_EDGE_SEC * _ak) G.edgeT = DASH_EDGE_SEC * _ak;
  }
  // 红招读条时浮出的 88px「闪」圈：点击 = 闪身（清掉 CD 一次后走 dashPlayer 原链）
  function duelDodgeTap() {
    if (G.state !== 'play' || !G.player) return false;
    G.dashCd = 0;
    return dashPlayer();
  }
  // —— 对决 P2：小怪红招（?duel=1 且兵种在 js/duel.js TRASH_RED 名单里）——
  // 读条：原地蓄势 ≥0.8s（红圈 + 屏边泛红 + 右侧「闪」圈，与 Boss 红招同一套表现），
  // 到点按形体落三种形态：cast 红弹 / dash 红突进 / charge 红冲撞；伤害按玩家最大气血 26%–30%。
  // 红令牌：全场同一时间只允许一个红 / 黑读条；小怪红招落地后再留一段全局间隔（不与 Boss 红招紧贴叠杀）。
  function duelRedBlocked() { return !!duelRedTell() || (G._duelTrashGapAt || 0) > G.time; }
  function duelTrashRedDmg(e, pct) {
    const p = G.player;
    return Math.max(Math.round(e.dmg || 1), Math.round((p ? p.maxhp : 0) * pct));
  }
  function duelTrashRedStart(e) {
    const p = G.player;
    if (!p || !e || e._dead || e.redPhase || G.state !== 'play') return false;
    if (duelRedBlocked()) return false;                          // 红令牌被占（Boss / 精英 / 别的小怪在读条）或全局间隔未过
    const art = e.art || {}, TC = window.DUEL.TRASH;
    const kind = art.t;
    if (kind !== 'cast' && kind !== 'dash' && kind !== 'charge') return false;
    if (U.dist(p.x, p.y, e.x, e.y) > (kind === 'cast' ? TC.range.cast : TC.range.melee)) return false;
    const tele = Math.max(TC.teleMin, TC.tele || TC.teleMin);
    e.redPhase = 'wind'; e.redKind = kind; e.redWind = tele; e.redDur = 0;
    e.redAng = Math.atan2(p.y - e.y, p.x - e.x);
    tellAt(e.x, e.y, kind === 'cast' ? TC.tellR.cast : TC.tellR.melee, tele, '#ff3524', { col: 'red', duelName: art.n || '', own: e._id });
    spawnText(e.x, e.y - (e.r || 10) - 26, (art.n || '必杀') + ' · 必杀', '#ff5a48', 14, { punch: true, stroke: true });
    G.dashCd = 0;                       // 与 Boss 红招同口径：读条开始清零闪身 CD 一次
    G.flash = Math.max(G.flash || 0, 0.14);
    Sfx.warn();
    return true;
  }
  function duelTrashRedFire(e) {
    const p = G.player; const TC = window.DUEL.TRASH;
    if (!e) return;
    if (!p || e._dead) { e.redPhase = ''; e.redKind = ''; e._dashCol = ''; e._dashDmg = 0; e.redT = U.rand(TC.interval.min, TC.interval.max); return; }
    const art = e.art || {};
    const kind = (e.redKind === 'cast' || e.redKind === 'dash' || e.redKind === 'charge') ? e.redKind : 'dash';
    const dmg = duelTrashRedDmg(e, TC.pct[kind] || TC.pct.dash);
    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    G._duelTrashGapAt = G.time + U.rand(TC.gap.min, TC.gap.max);
    if (kind === 'cast') {
      const C = TC.cast;
      G.ebullets.push({
        x: e.x + Math.cos(ang) * ((e.r || 10) + 4), y: e.y + Math.sin(ang) * ((e.r || 10) + 4),
        vx: Math.cos(ang) * C.spd, vy: Math.sin(ang) * C.spd, r: C.r, dmg: dmg, life: C.life,
        k: 'heavy', c: '#ff5a48', color: '#ff5a48', dcol: 'red'
      });
      artBurst(e.x, e.y, art, ang);
      G.parts.push({ ring: true, x: e.x, y: e.y, r: (e.r || 10), maxr: (e.r || 10) * 4.2, life: 0.26, maxlife: 0.26, color: '#ff3a26' });
      Sfx.shoot();
      e.redPhase = ''; e.redKind = '';
      e.redT = U.rand(TC.interval.min, TC.interval.max);
    } else {
      // dash / charge：向玩家当前位置锁定方向冲出去；冲刺段由 updateEnemies 结算（单次命中）
      e.redPhase = 'dash'; e.redAng = ang;
      e.redDur = (kind === 'charge' ? TC.charge : TC.dash).dur;
      e._redHit = false;
      e._dashCol = 'red';
      e._dashDmg = dmg;
      G.parts.push({ ring: true, x: e.x, y: e.y, r: (e.r || 10), maxr: (e.r || 10) * 3.4, life: 0.24, maxlife: 0.24, color: '#ff3a26' });
      artBurst(e.x, e.y, art, ang);
      Sfx.warn();
    }
  }
  function duelRedTell() {
    if (!G.tells || !G.tells.length) return null;
    let best = null;
    for (const t of G.tells) if (t && duelDanger(t.col)) { if (!best || t.t > best.t) best = t; }
    return best;
  }
  // —— 对决 P3：白招自动侧身（只认白，红 / 蓝 / 黑 永不自动侧身）——
  // 威胁口径与灵宠 / 大衍同一套（allyDodgeDir 评分），但按颜色过滤：只有白弹 / 白色贴身 / 白冲撞进列表。
  function duelWhiteThreats(p) {
    let out = p._duelThr;
    if (!out) { out = []; p._duelThr = out; }
    out.length = 0;
    const R2 = ALLY_DODGE_R * ALLY_DODGE_R;
    for (const b of (G.ebullets || [])) {
      if (b.dcol && b.dcol !== 'white') continue;      // 蓝 / 红 / 黑 永不自动侧身
      const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy;
      if (d2 > R2) continue;
      out.push({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: (b.r || 6) + p.r + 10, w: 1, d2 });
    }
    for (const en of (G.enemies || [])) {
      if (!en || en._dead) continue;
      if (en.duelRed && en.redPhase) continue;         // 红牌读条 / 红突进：交给闪身，不自动侧身
      if (en._dashCol && en.dashing > 0) continue;
      const dx = en.x - p.x, dy = en.y - p.y, d2 = dx * dx + dy * dy;
      if (d2 > DODGE_NEAR * DODGE_NEAR) continue;
      const dd = Math.sqrt(d2) || 1;
      out.push({ x: en.x, y: en.y, vx: -dx / dd * (en.spd || 0), vy: -dy / dd * (en.spd || 0), r: en.r + p.r + 4, w: 0.32, d2 });
    }
    const bs = G.boss;
    if (bs && G.bossActive) {
      let danger = (bs.dashing > 0) && !!bs._dashCol;
      if (bs.pending) {
        const c = duelSkillColor(bs, bs.pending.sk);
        if (c && c !== 'white') danger = true;         // 正在读蓝 / 红 / 黑：不当白威胁
      }
      if (!danger) out.push({ x: bs.x, y: bs.y, vx: 0, vy: 0, r: bs.r + p.r + 12, w: 0.8, d2: U.dist2(p.x, p.y, bs.x, bs.y) });
    }
    if (out.length > DODGE_NEAREST) { out.sort((a, b) => a.d2 - b.d2); out.length = DODGE_NEAREST; }
    return out;
  }
  // 白招自动侧身：无输入时接管一小步（纯走路，不调用 dashPlayer → 不给无敌帧、不占闪身 CD、不触发看破）
  function duelSideStep(p, dt, idleInput) {
    const A = window.DUEL.AUTO && window.DUEL.AUTO.dodge;
    if (!A) return null;
    // 玩家一有输入 / 正在弹反 / 无敌帧中（刚闪身或刚挨打）/ 被定身 → 立刻让位并清掉进行中的侧身
    if (!idleInput || !G.parry || G.parry.state !== 'idle' || p.iv > 0 || (p.rootT || 0) > 0) {
      p._sideDir = null; p._sideT = 0; return null;
    }
    if (p._sideT > 0 && p._sideDir) {
      p._sideT -= dt;
      if (p._sideT > 0) return p._sideDir;
      p._sideDir = null;
    }
    if (G.time < (p._sideReadyAt || 0) || G.time < (p._sideEvalAt || 0)) return null;
    p._sideEvalAt = G.time + (A.evalEvery || 0.05);
    const th = duelWhiteThreats(p);
    if (!th.length) return null;
    const dv = allyDodgeDir(p, th);
    if (!dv) return null;
    // 一步 46–60px：按当前脚力折算持续时间（提速 A.speedMul，纯走路）
    const sp = Math.max(40, (p.spd || 120) * spdMul() * (1 + (G.bonus.spd || 0)));
    const hold = U.clamp((A.dist || 52) / (sp * (A.speedMul || 1.35)), 0.06, (A.holdMax || 0.45));
    p._sideDir = { x: dv.x, y: dv.y, mul: A.speedMul || 1.35 };
    p._sideT = hold;
    p._sideReadyAt = G.time + (A.cd || 1.4);
    if (window.FX3) FX3.spawn('poof', p.x, p.y, { pal: 'qi' });
    return p._sideDir;
  }
  // ===== 对决 P4 · 三轮导演（?duel=1 + combat 图 + 单机）=====
  // R1 试手（3 小怪 + 1 精英）→ 1.2s → R2 加压（4 小怪 + 1 精英）→ 1.2s → 静场 2s → R3 首领（主 Boss）。
  // 导演接管刷怪（spawnDirector 见 G.duel 直接 return）、关掉旧的 bossAt 出场块；
  // extraBoss 续战照旧走 onBossDead（轮次签标「续战」）。数值倍率取 js/duel.js 的 DUEL.NUM / DUEL.ROUND。
  function duelDirectorOn(m) {
    m = m || G.map;
    if (!duelOn() || !m || !window.DUEL || !window.DUEL.ROUND) return false;
    if (G.coopRole) return false;                         // 共斗首版回退旧节奏
    if (m.type !== 'combat' || !m.boss) return false;      // 只给有主 Boss 的战斗图（boss 图开门即 Boss，不加前两轮）
    if (m.trial || m.mode || G.trial || G.modeRun) return false;
    return true;
  }
  window.duelDirectorOn = duelDirectorOn;   // trials.js 的限时线 ×1.1 与导演同口径（是否三轮导演图）
  function duelMobKinds() {
    const list = (G.map && G.map.enemies) || [];
    const out = [];
    for (let i = 0; i < list.length; i++) if (ENEMY_TYPES[list[i]]) out.push(list[i]);
    return out.length ? out : ['wolf'];
  }
  function duelRingPos(r0, r1) {
    const p = G.player, a = Math.random() * Math.PI * 2, d = U.rand(r0, r1);
    return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
  }
  // 逐图三轮血量调平（第133轮）：DUEL.ROUND.tune[图] = { r1, r2, boss }；round = 1 / 2 / 3（3 只认 boss）
  function duelTuneHp(round) {
    const T = window.DUEL.ROUND.tune, id = G.map && G.map.id;
    const t = T && T[id];
    if (!t) return 1;
    const k = round === 1 ? t.r1 : (round === 3 ? t.boss : t.r2);
    return (typeof k === 'number' && k > 0) ? k : 1;
  }
  // 导演放的小怪：血 ×3.5（× 该轮调平倍率）、普攻 / 碰撞 ×0.45；贴玩家 120–190px 放，不用满图找怪
  function duelSpawnMob(type, isAdd, round) {
    const p = G.player; if (!p) return null;
    const N = window.DUEL.NUM, R = window.DUEL.ROUND;
    const rg = isAdd ? R.spawnR.add : R.spawnR.mob;
    const pos = duelRingPos(rg[0], rg[1]);
    const tk = duelTuneHp(round || (isAdd ? 2 : 1));
    const e = makeEnemy(type, pos.x, pos.y, hpMulBase() * N.hp.trash * tk, dmgMulBase() * N.dmg.trash);
    e.duelMob = 1;
    if (isAdd) e._duelAdd = 1;
    G.enemies.push(e);
    return e;
  }
  // 每轮清场补发：经验折算「等量小怪」（xpVal × 数量 × 难度经验倍率）+ 灵石
  function duelRoundReward(n) {
    const p = G.player, R = window.DUEL.ROUND;
    if (!p) return 0;
    const kinds = duelMobKinds();
    const kn = Math.max(1, Math.min(R.mobKindsMax || 2, kinds.length));
    const cnt = n === 1 ? R.first.mobs : R.second.mobs;
    let xp = 0;
    for (let i = 0; i < cnt; i++) {
      const d = ENEMY_TYPES[kinds[i % kn]];
      xp += Math.max(1, Math.round(((d && d.xp) || 6) * (curDiff().xp || 1)));
    }
    const stones = Math.round((n === 1 ? R.first.stones : R.second.stones) || 0);
    if (xp > 0) gainXp(xp);
    if (stones > 0) save.stones = (save.stones || 0) + stones;
    spawnText(p.x, p.y - 26, '轮次清算 · 修为 +' + xp + ' · 灵石 +' + stones, '#ffd98a', 13);
    return xp;
  }
  function duelDirSpawnRound(n) {
    const R = window.DUEL.ROUND, N = window.DUEL.NUM, m = G.map;
    const kinds = duelMobKinds();
    const kn = Math.max(1, Math.min(R.mobKindsMax || 2, kinds.length));
    let cnt = (n === 1 ? R.first.mobs : R.second.mobs);
    if (G.affix && G.affix.packMul && G.affix.packMul > 1) cnt += 1;   // 妖潮：每轮多 1 小怪
    for (let i = 0; i < cnt; i++) duelSpawnMob(kinds[i % kn], false, n);
    // 精英：R1 = elites[0]；R2 = elites[1]（无第 2 个则同精英 ×1.15）；4 精英的图（heisha）也只取前 2 位
    const eList = (m.elites && m.elites.length) ? m.elites : [];
    if (eList.length) {
      let idx = 0, em = 1;
      if (n === 2) { if (eList.length > 1) idx = 1; else em = R.second.r2EliteMul || 1.15; }
      const pos = duelRingPos(R.spawnR.elite[0], R.spawnR.elite[1]);
      spawnElite(idx, N.hp.elite * duelTuneHp(n) * em, N.dmg.elite * em, pos);
    }
  }
  function duelDirStart(n) {
    const D = G.duel, R = window.DUEL.ROUND;
    D.phase = n === 1 ? 'r1' : 'r2';
    D.tag = n === 1 ? 'r1' : 'r2';
    D.round = n; D.t = 0; D.emptyT = 0;
    D.buffer = (n === 1 ? R.first.buffer : R.second.buffer) || 1.2;
    duelDirSpawnRound(n);
    renderDuelRound();
  }
  function renderDuelRound() {
    if (!elDuelRound) return;
    const D = G.duel;
    if (!D || !D.on || D.phase === 'done') { elDuelRound.classList.remove('on'); elDuelRound.innerHTML = ''; elDuelRound.title = ''; return; }
    const R = window.DUEL.ROUND;
    let main = '第3轮/3', sub = R.warn.label, tip = '对决三轮 · 首领（Boss 将至）';
    if (D.tag === 'extra') { main = '续战'; sub = (G.boss && G.boss.name) || '强敌'; tip = '续战 · ' + sub; }
    else if (D.tag === 'r1') { main = '第1轮/3'; sub = R.first.label; tip = '对决三轮 · 试手（小怪 + 精英）'; }
    else if (D.tag === 'r2') { main = '第2轮/3'; sub = R.second.label; tip = '对决三轮 · 加压（小怪 + 精英）'; }
    elDuelRound.classList.add('on');
    elDuelRound.innerHTML = '<b>' + main + '</b><i>' + sub + '</i>';
    elDuelRound.title = tip;
  }
  function duelDirBoss() {
    const D = G.duel, R = window.DUEL.ROUND;
    D.phase = 'boss'; D.tag = 'boss'; D.round = 3; D.t = 0;
    D.addT = R.boss.addFirst || 6;
    D.addGap = { min: R.boss.addEvery.min, max: R.boss.addEvery.max };
    D.addCount = { min: R.boss.addCount.min, max: R.boss.addCount.max };
    D.addCap = R.boss.addCap || 4;
    if (!G.bossSpawned) spawnBoss();     // 主 Boss 单槽（coBoss / extraBoss 的旧流程不动）
    renderDuelRound();
  }
  function duelTick(dt) {
    if (!duelDirectorOn()) {
      if (G.duel && G.duel.on) { G.duel = null; renderDuelRound(); }
      return;
    }
    if (!G.duel) {
      const R = window.DUEL.ROUND;
      G.duel = {
        on: true, phase: 'r1', tag: 'r1', round: 1, t: 0, emptyT: 0,
        buffer: R.first.buffer || 1.2, warnSec: R.warn.sec || 2,
        addT: 0, addGap: { min: R.boss.addEvery.min, max: R.boss.addEvery.max },
        addCount: { min: R.boss.addCount.min, max: R.boss.addCount.max }, addCap: R.boss.addCap || 4,
        rewardXp: 0, lastText: ''
      };
      duelDirStart(1);
      return;
    }
    const D = G.duel;
    D.t += dt;
    if (D.phase === 'r1' || D.phase === 'r2') {
      if (G.enemies.length === 0) {
        D.emptyT += dt;
        if (D.emptyT >= D.buffer) {
          D.rewardXp += duelRoundReward(D.round);
          if (D.phase === 'r1') {
            D.phase = 'gap1'; D.t = 0; D.emptyT = 0;
            D.lastText = '第1轮清场';
          } else {
            D.phase = 'gap2'; D.t = 0; D.emptyT = 0;
            D.lastText = '第2轮清场';
          }
        }
      } else D.emptyT = 0;
      return;
    }
    if (D.phase === 'gap1') {
      if (D.t >= D.buffer) { duelDirStart(2); D.lastText = '第2轮开始'; bsubNote('对决 · 第2轮 加压'); }
      return;
    }
    if (D.phase === 'gap2') {
      if (D.t >= D.buffer) {
        const nm = (G.map.boss && G.map.boss.name) || '强敌';
        D.phase = 'warn'; D.tag = 'warn'; D.round = 3; D.t = 0;
        D.warnSec = window.DUEL.ROUND.warn.sec || 2;
        D.lastText = '妖气逼近 · ' + nm + ' 将至';
        bsubNote(D.lastText); Sfx.warn();
        renderDuelRound();
      }
      return;
    }
    if (D.phase === 'warn') {
      if (D.t >= D.warnSec) duelDirBoss();
      return;
    }
    if (D.phase === 'boss') {
      if (!G.bossActive && G.bossSpawned) { D.phase = 'done'; D.t = 0; renderDuelRound(); return; }
      if (G.boss && G.boss.planRole === 'extra' && D.tag !== 'extra') { D.tag = 'extra'; renderDuelRound(); }
      if (G.bossActive) {
        D.addT -= dt;
        if (D.addT <= 0) {
          const alive = G.enemies.filter(e => e && !e._dead).length;
          if (alive < D.addCap) {
            const kinds = duelMobKinds();
            const kn = Math.max(1, Math.min(window.DUEL.ROUND.mobKindsMax || 2, kinds.length));
            const cnt = Math.floor(U.rand(D.addCount.min, D.addCount.max + 0.999));
            for (let i = 0; i < cnt; i++) duelSpawnMob(kinds[i % kn], true, 2);
          }
          D.addT = U.rand(D.addGap.min, D.addGap.max);
        }
      }
      return;
    }
  }
  let _duelHudOn = false;
  function updateDuelHud() {
    const rt = (duelOn() && G.state === 'play') ? duelRedTell() : null;
    const on = !!rt;
    if (on !== _duelHudOn) {
      _duelHudOn = on;
      if (elDuelDodge) elDuelDodge.classList.toggle('on', on);
      if (elDuelRedEdge) elDuelRedEdge.classList.toggle('on', on);
    }
    if (on) hudClass(elDuelDodge, 'cooling', (G.dashCd || 0) > 0.05);
  }

  function hitPlayer(dmg, sk, src) {
    const p = G.player; if (!p || G.god) return;
    if (G.state === 'down') return;          // P6：已经躺着了，别再挨打（免得重复触发倒地）
    const _dcol = duelOn() ? duelHitColor(sk, src) : '';
    // 天时「血月 / 煞潮」：妖物出手更重（所有来袭伤害同口径，护体减伤照旧按招式算）
    if (G.weather && G.weather.enemyDmg) dmg *= G.weather.enemyDmg;
    // 无敌帧（含弹反后的 0.5~2s）：默认一律免伤。
    // 但「正握着弹反」是唯一例外 —— 弹反成功会送自己无敌，如果无敌把后面所有来招都吞掉，
    // 那连反链就永远涨不起来（奖励反过来堵死了奖励）。所以护着的时候仍然让弹反判一次：
    // 判中了照常进连反 / 反震 / 续无敌，只是这一次不掉血（见下面的 taken = 0）。
    let wasIv = p.iv > 0;
    const guarding = !!(G.parry && (G.parry.state === 'arming' || G.parry.state === 'hold'));
    // 对决 · 大衍自动应对（第134轮 · 仅 ?duel=1 且开着挂机）：红 / 黑 → 自动闪身（走看破）；蓝 → 自动点按弹反。
    // 只在「这一下本来就要挨上」时出手；收益一律按 DUEL.NUM.auto.rewardMul = 1/5 折算（见 duelKanpo 与弹反奖励段）。
    // 闪身仍吃 2.5s 冷却、弹反仍吃载体 tap 与状态机 —— 冷却没好就照常吃招，手动（未开挂机）完全不触发这里。
    if (duelOn() && G.autoOn && !wasIv && !guarding && G.coopRole !== 'client') {
      if (duelDanger(_dcol)) {
        if ((G.dashCd || 0) <= 0 && dashPlayer()) wasIv = p.iv > 0;      // 方向不传：dashPlayer 自己背对最近之敌闪
      } else if (_dcol === 'blue') {
        const _pc = parryCarrier();
        if (G.parry && G.parry.state === 'idle' && (G.parry.cd || 0) <= 0 && _pc && _pc.enabled && _pc.tap) {
          G.parry.state = 'arming'; G.parry.pressT = G.time; G.parry.autoTap = 1;
        }
      }
    }
    // 对决 · 看破：红 / 黑招落在闪身无敌帧内 → 免伤 + 看破（格挡 / 弹反都不算，必须先闪）
    if (duelOn() && wasIv && !guarding && duelDanger(_dcol) && (G.time - (G.dashAt == null ? -99 : G.dashAt)) <= DASH_IV + 0.02) {
      duelKanpo(src);
      return;
    }
    if (wasIv && !(guarding && G.coopRole !== 'client')) return;
    // 元罡盾：傀儡替身 —— 带着它时，18 秒一次的重手由傀儡替着挨（轻伤不惊动它）。
    // 放在弹反判定之前，也放在无敌帧之后：不涨连反、不返煞气、不破罩，只保命。
    // 判「重」的线：这一下要掉掉两成五以上的血，或直接要命 —— 不然一只杂兵的飞弹就把替身骗走了。
    if (G.coopRole !== 'client' && !wasIv && G.parry && G.time >= (G.parry.proxyAt || 0)) {
      const pc = parryCarrier();
      if (pc && pc.special === 'proxy') {
        const would = dmg * (1 - armorRate());
        if (would >= p.maxhp * 0.25 || would >= p.hp) {
          G.parry.proxyAt = G.time + 18;
          p.iv = Math.max(p.iv, 0.5);
          spawnText(p.x, p.y - p.r - 34, '傀儡替身', '#c9d6ff', 18, { punch: true, stroke: true });
          if (!G.safeMode) G.parts.push({ ring: true, hard: true, x: p.x, y: p.y, r: 8, maxr: 64, life: 0.3, maxlife: 0.3, color: '#c9d6ff' });
          Sfx.buff();
          return;
        }
      }
    }
    // 弹反拦截：仅单人/房主本地结算；客机不结算敌人伤害（口径 5）
    if (G.coopRole !== 'client') {
      const pr = parryResolve(dmg, sk, src);
      if (pr && pr.handled) {
        let taken = dmg * (1 - pr.reduce);
        taken *= (1 - armorRate());           // 护甲仍叠加（两者独立减免）
        if (wasIv) taken = 0;                 // 无敌帧里判到的这一下：算格开，但不掉血
        p.hp -= taken; p.iv = 0.4;
        if (taken > 0) { bossPlanMarkHit(src); if (G.stats) G.stats.dmgTaken += taken; }
        if (pr.type === 'tap' && G.stats) G.stats.parry++;   // 三关试炼 · 破法：记一次成功格开
        if (pr.type === 'tap') {
          // 格开成功：不给红色受伤闪 + 不给受伤音（那是在告诉玩家「你挨打了」，
          // 和「我挡下来了」是相反的情绪）。反馈全部交给 parryJuice 的金环 / 顿帧 / 金铁声。
          p.hurtFlash = 0.06;
        } else {
          p.hurtFlash = 0.18; G.shake = Math.max(G.shake, 6);
          G.flash = Math.max(G.flash, pr.lowSha ? 0.26 : 0.18);   // 护体 / 格挡仍是「硬接下来」的闷响
          Sfx.hurt();
        }
        const _auto = !!(pr.type === 'tap' && pr.auto);   // 第134轮：大衍挂机自动弹反
        const col = pr.lowSha ? '#ffb060' : (pr.type === 'tap' ? (_auto ? '#9fe0ff' : '#7fe0a0') : '#9ad8ff');
        const label = pr.lowSha ? '格挡'
          : (pr.type === 'tap'
            ? (_auto ? '自动 · 格开' : PARRY.UI.tapSuccess[(Math.random() * PARRY.UI.tapSuccess.length) | 0])
            : '护体');
        // 「格开」是整套弹反最该被看见的两个字：大号 + 弹出 + 描边，且抬到冲击波之上，不被光芒盖住
        if (pr.type === 'tap') spawnText(p.x, p.y - p.r - 52, label, col, 28, { punch: true, stroke: true, life: 1.05 });
        else spawnText(p.x, p.y - p.r - 6, label, col, 16);
        if (!G.safeMode) G.parts.push({ ring: true, x: p.x, y: p.y, r: 6, maxr: p.r * 2.2, life: 0.28, maxlife: 0.28, color: col });
        if (pr.type === 'tap') {
          const J = parryJ();
          const isBoss = !!(pr.src && (pr.src.boss || pr.src === G.boss));
          const ang = (pr.src && pr.src.x != null) ? Math.atan2(pr.src.y - p.y, pr.src.x - p.x) : -Math.PI / 2;
          // 命中反馈整包：顿帧 / 震动 / 音效 / 金环 / 刀光冲击波 / 击退硬直 / 连反链
          // 第134轮：大衍自动弹反的收益系数（手动 = 1，自动 = 1/5）—— 下面每一处数值收益都乘它
          const _ak = _auto ? duelAutoK() : 1;
          const chain = parryJuice(pr.src, ang, _auto);
          // 对决 P2：弹反蓝招额外削罩 18%（红 / 黑招在 parryResolve 就被挡了，走不到这里；自动 ×1/5 → 3.6%）
          if (duelOn() && _dcol === 'blue' && pr.src && pr.src.ward > 0) {
            const _N = window.DUEL.NUM;
            const _wc = _N.parry.wardCut * _ak;
            const _broke = duelWardCut(pr.src, _wc, _N.break.stun);
            if (!_broke) spawnText(pr.src.x, pr.src.y - (pr.src.r || 12) - 44, '削罩 -' + Math.round(_wc * 100) + '%', '#8fd6ff', 13);
          }
          // Boss 战法（AF）：弹反成功记一次「格开」，并按它的规则开破绽（蓄势领招则直接断招）。
          // 主线 / 续战 / 收场追袭与同场强敌、追兵一视同仁：谁打过来就按谁的档案记。
          // 第134轮：断招 / 破绽是一次性大收益（折不了 1/5），只留给手动；自动弹反不触发这条。
          if (!_auto && pr.src && pr.src.plan && pr.src.planRule) {
            const _pb = pr.src, _pr = _pb.planRule || {};
            if (_pb.pstat) _pb.pstat.parry = (_pb.pstat.parry || 0) + 1;
            if (_pb.pending && _pb.pending.inter) bossPlanBreakCast(_pb);
            else {
              const _dur = bossPlanOpen(_pb, _pr.openSec || 2, _pr.open || 1.15);
              spawnText(_pb.x, _pb.y - _pb.r - 30, '破绽 ' + _dur.toFixed(1) + ' 秒', '#ffd88a', 15, { punch: true, stroke: true });
            }
          }
          // 破招：格开的是 Boss 的具名招式，就把招名喊出来 —— 「我用你的招名记住我挡下了什么」
          // 第134轮：自动弹反不喊「破招」（那是手动挡下具名招的喝彩，自动只报「自动 · 格开」）
          const skName = (sk && (sk.n || sk.skN)) || '';
          if (!_auto && isBoss && skName) {
            spawnText(p.x, p.y + p.r + 44, '破 · ' + skName, '#ffd88a', 18, { punch: true, stroke: true, life: 1.2 });
          }
          if (pr.counter > 0 && pr.src && pr.src.hp != null && !pr.src._dead) {
            // 反震 = max(来袭伤害×反伤比例, 目标最大生命×比例) × 连反倍率
            // 后半截是保底：Boss 血厚，只按「来袭伤害」算的话反震永远是零头，弹反就没资格当主打。
            const mul = 1 + (chain - 1) * (J.chainDamage || 0.25);
            const byDmg = dmg * pr.counter;
            // 反震保底按「目标最大生命 × 比例」算。这里必须除以 dmgMul：
            // damageEnemy 内部还会再乘一次全局倍率，不除的话等级越高越离谱
            // （实测 lv45 一记满链能打掉 Boss 260% 血，一记秒 Boss）。
            // 除完之后弹反伤害恒等于 Boss 最大生命的固定百分比 —— 无论多少级都「一记 ≈ 一刀多一点」。
            const gm = Math.max(0.0001, dmgMul());
            const byHp = (pr.src.maxhp || 0) * (J.counterHpPct || 0.05) * (isBoss ? (J.bossCounterMul || 1.5) : 1) / gm;
            const cdmg = Math.max(1, Math.round(Math.max(byDmg, byHp) * mul * _ak));   // 自动反震 ×1/5
            // silentText：伤害数字交给下面那枚大印蜕显示，避免同一处叠两个数字
            // noVuln：反震本身不吃自己刚开出的「破绽」，免得连反 × 破绽双重叠乘
            const dealt = damageEnemy(pr.src, cdmg, { silentText: true, noVuln: true });
            // 反震数字走朱砂印蜕：大、有底、带「反震」二字，一眼能认出这是弹反打出来的
            spawnText(pr.src.x, pr.src.y - (pr.src.r || 12) - 22, '反震 ' + fmtNum(dealt || cdmg), '#ffd88a',
                      chain >= 3 ? 26 : (chain >= 2 ? 22 : 19), { seal: true, punch: true, life: 1.1 });
            // 破绽：反震之后这一小段里它挨打更疼（只认这一只，换目标不串）
            // 注意写回 G.parry —— 这里的 pr 是 parryResolve 的返回值，不是状态对象
            if (G.parry) { G.parry.vulnE = pr.src; G.parry.vulnT = J.vulnSec * _ak; }
          }
          // 法宝特效（蚀 / 定器 / 钟鸣 / 月华）是一次性大收益：自动弹反不触发
          if (!_auto && pr.special) applyParrySpecial(pr.special, pr.src);
          // 奖励 3：格开之后顺势出手更重（锋芒）。
          // 第134轮：大衍挂机也能自动弹反，但锋芒窗口按 _ak 折算（手动 1.4s，自动 0.28s）
          if ((G.edgeT || 0) < DASH_EDGE_SEC * _ak) G.edgeT = DASH_EDGE_SEC * _ak;
          // 奖励 1：返还煞气（连反越多回得越多），长按护体才接得上
          if (G.sha) {
            const back = Math.round((J.shaBack || 18) * (1 + (chain - 1) * 0.5) * _ak);
            const before = G.sha.v;
            G.sha.v = Math.min(G.sha.need, G.sha.v + back);
            const got = Math.round(G.sha.v - before);
            if (got >= 3) spawnText(p.x + 34, p.y + p.r + 10, '煞气 +' + got, '#8fd6ff', 15, { punch: true, stroke: true });
          }
          // 奖励 2：卸力导引 —— 格开的一瞬把劲卸回自己身上，回一点气血
          const healPct = J.healPct || 0;
          if (healPct > 0 && p.hp > 0 && p.hp < p.maxhp) {
            const heal = Math.max(1, Math.round(p.maxhp * healPct * (1 + (chain - 1) * 0.4) * _ak));
            p.hp = Math.min(p.maxhp, p.hp + heal);
            spawnText(p.x - 34, p.y + p.r + 10, '引气 +' + heal, '#a8e8b0', 14, { punch: true, stroke: true });
          }
          // 单击成功：转为长按态继续护体（若仍按住），否则收招（无 CD，鼓励连反）。
          // 写的是 G.parry（状态对象），不是 pr（parryResolve 的返回副本）—— 写到 pr 上是死写。
          // 载体若声明了 tap.cd（精钢环 0.35s / 狼首玉如意 3.5s），成功之后强制进入 CD：
          //   「一挡之后要缓」是这两件的代价，不然 CD 字段只是写在数据里好看。
          const c2 = parryCarrier();
          const wt = (c2 && c2.tap && c2.tap.window) || window.PARRY.TAP.window;
          const gpr = G.parry;
          if (gpr) {
            if (_auto) { gpr.state = 'idle'; gpr.holdT = 0; gpr.cd = 0; gpr.shaLow = false; }   // 自动弹反：直接收招回 idle，不挂着 hold 继续烧煞气
            else if (c2 && c2.tap && c2.tap.cd) { gpr.state = 'cd'; gpr.cd = c2.tap.cd; gpr.holdT = 0; gpr.shaLow = false; }
            else { gpr.state = 'hold'; gpr.holdT = wt; gpr.shaLow = false; }
          }
        }
        if (p.hp <= 0) { p.hp = 0; coopDown(); }
        return;
      }
    }
    // 无敌帧：没判到弹反（没护着 / 招架不了）就直接免伤 —— 这才是「无敌」的本意
    if (wasIv) return;
    let taken = dmg * (1 - armorRate());
    // 对决 · 红 / 黑招硬接：长按「护」只吃六成（黑五成）但清煞气三成（黑六成）；点按 / 空手吃满
    if (duelOn() && duelDanger(_dcol) && G.parry && G.parry.state === 'hold' && G.coopRole !== 'client') {
      const N = window.DUEL.NUM;
      taken *= (_dcol === 'black' ? N.black.guardDmgPct : N.red.guardDmgPct);
      const sc = (_dcol === 'black' ? N.black.guardShaPct : N.red.guardShaPct);
      if (G.sha && G.sha.need > 0) G.sha.v = Math.max(0, G.sha.v - G.sha.need * sc);
      spawnText(p.x, p.y - p.r - 32, (_dcol === 'black' ? '硬接 · 全力' : '硬接 · 必杀') + ' · 煞气 -' + Math.round(sc * 100) + '%', '#ff9a7a', 15, { punch: true, stroke: true });
    }
    p.hp -= taken; p.iv = 0.55; p.hurtFlash = 0.2; G.shake = 8; G.flash = Math.max(G.flash, 0.45); Sfx.hurt();
    if (taken > 0) { bossPlanMarkHit(src); if (G.stats) G.stats.dmgTaken += taken; }
    spawnText(p.x, p.y - p.r - 6, '-' + Math.round(taken), '#ff7676', 16);
    if (G.combo >= 5) resetCombo();
    if (p.hp <= 0) { p.hp = 0; coopDown(); }
  }

  // ---------- P6 倒地观战 / 救援复活 ----------
  const DOWN_AUTO = 30;      // 没人来救，自己缓过来要多久（秒）
  const RESCUE_NEED = 1.2;   // 队友贴身站着多久算救起来
  const RESCUE_R = 46;       // 救援判定半径

  // 血空了：单人照旧判负；联机则先躺下观战，等队友来拉
  function coopDown() {
    if (G.state === 'down' || G.state === 'gameover') return;
    if (G.stats) G.stats.downs++;   // 三关试炼 · 脱身 / 守约：倒地即失星
    const linked = !!(window.Net && window.Net.self());
    // 两个人都在地上 → 没人救得动，判负收场
    if (!linked || (G.partner && G.partner.down)) { gameOver(); return; }
    G.state = 'down'; G.downT = 0; G.rescueT = 0;
    if (window.Coop) window.Coop.sendDown();
    bsubNote('你倒下了 · 等队友靠近救援'); Sfx.lose();
  }

  // 被队友拉起来（pct：起来后剩多少血）
  function revivePlayer(pct) {
    const p = G.player; if (!p) return;
    p.hp = Math.max(1, Math.round(p.maxhp * (pct || 0.5)));
    p.iv = 1.6; p.hurtFlash = 0.2;
    G.flyOn = false; G.flyArmed = false;   // 倒地起身先落地
    G.state = 'play'; G.downT = 0; G.rescueT = 0; last = performance.now();
    spawnText(p.x, p.y - 30, '重新站起', '#7fe0a0', 16);
    Sfx.levelup();
    if (window.Coop) window.Coop.sendRevived();
  }

  // 倒地期间的轻量更新：世界照转，但自己不能动、不能打
  function updateDown(dt) {
    G.time += dt;
    // 房主倒了也得继续算怪，否则队友那边的怪会集体卡住
    if (G.coopRole !== 'client') { updateEBullets(dt); updateEnemies(dt); }
    updateParts(dt);
    // 镜头跟着活着的队友，好歹能看戏
    const pt = G.partner;
    if (pt && pt.shown) { G.cam.x = pt.x - W / 2; G.cam.y = pt.y - H / 2; }
    ensureDecor();
    // 倒地也要继续发心跳与状态（带 down 标记），不然队友会当成掉线
    if (window.Coop) { window.Coop.tickSend(dt); window.Coop.update(dt); }
    G.downT += dt;
    if (G.downT >= DOWN_AUTO) { revivePlayer(0.3); bsubNote('缓过这口气 · 自行起身'); }
  }

  // 队友倒了：凑过去站着就能把他拉起来（res 为 true 表示这一帧在救援范围内）
  function tickRescue(dt, near) {
    if (near) {
      G.rescueT += dt;
      if (G.rescueT >= RESCUE_NEED) {
        G.rescueT = 0;
        if (window.Coop) window.Coop.sendRevive();
      }
    } else if (G.rescueT > 0) G.rescueT = 0;
  }

  // ---------- 子弹 ----------
  // 队友的攻击特效：只走动画，不参与命中判定。
  // 伤害归房主权威（客机命中走 hit 上报），这边纯粹是「让你看得见队友在打」。
  function updateFxBullets(dt) {
    const arr = G.fxBullets;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0) arr.splice(i, 1);
    }
    if (arr.length > 160) arr.splice(0, arr.length - 160);
  }
  function updateBullets(dt) {
    const arr = G.bullets;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i];
      if (b.home) {
        const t = nearestEnemy(420);
        if (t) {
          const a = Math.atan2(t.y - b.y, t.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let na = cur + U.clamp(((a - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -2.5 * dt, 2.5 * dt);
          const sp = Math.hypot(b.vx, b.vy); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let hit = false;
      for (const e of allEnemies()) {
        if (b.hit.has(e)) continue;
        if (U.dist(b.x, b.y, e.x, e.y) < b.r + e.r) {
          if (e._remote && G.coopRole === 'client') {
            // 客机子弹命中房主权威怪：只上报命中，不本地扣血；一发一报后立即消失
            if (window.Coop) window.Coop.reportHit(e._id, b.dmg);
            b.hit.add(e); spawnHit(b.x, b.y); b.life = 0; continue;
          }
          damageEnemy(e, b.dmg, { attr: b.attr, wardK: b.wardK }); b.hit.add(e);
          if (b.stun) e.stunT = Math.max(e.stunT || 0, b.stun);   // 失神刺：硬直
          // 血炼神光：血光吞了对方的精血，按伤害的定比回补己身（原著「伤人亦自补」）
          if (b.leech && G.player && G.player.hp > 0) G.player.hp = Math.min(G.player.maxhp, G.player.hp + b.dmg * b.leech);
          // 命中处溅出的火花沿着子弹来向的反面飞：一眼看得出是从哪边打过来的
          spawnHit(b.x, b.y, VFX_HIT_COLOR[b.vfx || b.fx] || '#fff', Math.atan2(b.vy, b.vx));
          if (b.pierce <= 0) { hit = true; break; }
          b.pierce--;
        }
      }
      if (b.life <= 0 || hit || offscreen(b, 80)) arr.splice(i, 1);
    }
  }
  function updateEBullets(dt) {
    const p = G.player;
    // P6：队友躺着就别再追他、别再撞他（倒地的人不再吃伤）
    const pt = (G.coopRole === 'host' && G.partner && G.partner.shown && !G.partner.down) ? G.partner : null;
    for (let i = G.ebullets.length - 1; i >= 0; i--) {
      const b = G.ebullets[i];
      if (!b) continue;                 // 弹反清场会把本数组同步截短：越界下标直接跳过
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (U.dist(p.x, p.y, b.x, b.y) < b.r + p.r) {
        // 这一发命中会进 hitPlayer：若正好格开，parryBlast 已把半径内的弹幕（含这一发）清掉。
        // 不能照旧下标 splice（会误删别的弹，甚至越界后读到 undefined）；按引用找，已被清掉就不动。
        hitPlayer(b.dmg, b, null);
        const j = G.ebullets.indexOf(b);
        if (j >= 0) G.ebullets.splice(j, 1);
        if (i > G.ebullets.length) i = G.ebullets.length;   // 对齐长度，下一轮 i-1 就是当前最后一发
        continue;
      }
      // 第118轮：弹道擦到随行者，谁挨着谁吃；一发弹只打一个目标，等于替韩立挡了一下
      const ah = firstAllyHit(b.x, b.y, b.r);
      if (ah) { hurtAlly(ah, b.dmg); G.ebullets.splice(i, 1); continue; }
      if (pt && U.dist(pt.x, pt.y, b.x, b.y) < b.r + (pt.r || 9)) { if (window.Coop) window.Coop.addPartnerHurt(b.dmg); G.ebullets.splice(i, 1); continue; }
      // 天降物砸到地面：炸开再消失。没有这一下，它会径直穿过地面继续往下飞，
      // 玩家看到的是"东西掉进了地底"，而不是"砸在地上"。
      if (b.landY !== undefined && b.y >= b.landY) {
        G.parts.push({ ring: true, x: b.x, y: b.landY, r: 3, maxr: b.r * 2.4, life: 0.26, maxlife: 0.26, color: '#ffb060' });
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * 6.28;
          G.parts.push({ x: b.x, y: b.landY, vx: Math.cos(a) * 70, vy: Math.sin(a) * 40 - 30, life: 0.22, maxlife: 0.22, size: 3, color: '#ffb060' });
        }
        G.ebullets.splice(i, 1); continue;
      }
      if (b.life <= 0 || offscreen(b, 60)) G.ebullets.splice(i, 1);
    }
    if (G.ebullets.length > 420) G.ebullets.splice(0, G.ebullets.length - 420);
    // 预警圈只做视觉，不吃伤害；前摇走完自己消失
    for (let i = G.tells.length - 1; i >= 0; i--) {
      G.tells[i].t -= dt;
      if (G.tells[i].t <= 0) G.tells.splice(i, 1);
    }
    // 地面持续区：只承载「看得见的范围 + 减速」，伤害仍在落招那一瞬一次性结算，
    // 所以加视觉不会改变任何一张图的难度（这一点是刻意守住的）。
    for (let i = G.zones.length - 1; i >= 0; i--) {
      const z = G.zones[i];
      z.t -= dt; z.age = (z.age || 0) + dt;
      if (z.t <= 0) { G.zones.splice(i, 1); continue; }
      if (!G.player) continue;
      if (U.dist(G.player.x, G.player.y, z.x, z.y) < z.r + G.player.r * 0.5) {
        if (z.slow) {
          G.player.slowT = Math.max(G.player.slowT || 0, 0.18);
          G.player.slowK = Math.min(G.player.slowK || 1, z.slow);
        }
        if (z.pull) {
          // 漩涡：每帧往中心拽一点，力度很小，只是让「被缠住」有手感
          const dx = z.x - G.player.x, dy = z.y - G.player.y, dd = Math.hypot(dx, dy) || 1;
          G.player.x += dx / dd * z.pull * dt; G.player.y += dy / dd * z.pull * dt;
        }
      }
    }
    updateHazards(dt);
  }

  // ---------- 敌人 ----------
  function mapDiff() { return (G.map && G.map.diff) || 1; }
  // 回刷低级图时：境界超出该图推荐值越多，怪物加成越高，避免一路平推
  function levelPad() {
    const d = curDiff();
    if (!d.levelScale || !G.player) return 1;
    const rec = (G.map && G.map.startLevel) || 1;
    const over = Math.max(0, G.player.level - rec);
    return 1 + over * d.levelScale;
  }
  // 小怪强度的「等级锚」：按本图推荐等级取，不看玩家当前等级。
  // 原先只有 mapDiff（每图手写的 1.0~7.0），它跟等级正相关，却远跟不上玩家输出——
  // 结果 640 级的小怪还是 lv80 的硬度。现在由 js/balance.js 的 ANCHOR 表统一给。
  function mapLv() { return (G.map && G.map.startLevel) || (G.player && G.player.level) || 1; }

  // ---------- 境界压制（P2-1）：把「境界」从数字变成规则 ----------
  // 原样：境界高 = 血更厚、打更痛，纯数值。可原著里境界压人的方式是**快慢**——
  // 高阶修士遁光一纵，低阶的还没看清，掐诀也慢半拍。所以这条规则只动「遁速」与
  // 「施法间隔」，不动伤害：伤害已经由 levelScale / BALANCE 锚过，再叠一层，
  // 越级就不是难，是不可玩。
  //
  // 只做「我高你低」这一个方向：「我低你高」这半边游戏早就用另一套办法处理了 ——
  // startMap 会把玩家战斗等级夹到地图下限之上（G.runClampGap），进图本身就是"被抬上来的"。
  // 再补一条反向压制等于对同一件事双重惩罚。这里刻意留白，并在 prefight 说清缘由。
  //
  // 触发点有两处，都是自然发生的：回刷旧图；或在图内破境（跨过 BANDS 那道线）之后。
  const PRESSURE = { spd: 0.12, spdFloor: 0.70, cast: 0.20, castCap: 1.60 };
  // 大境界阶梯从 REALM_LAYERS 现推，不另写一张表 —— 境界的真源只能有一处，
  // 迟些再加「灵界/仙界」的层也不用回来改这里。
  // 命名不齐（炼气期一层 / 筑基初期 / 大乘期 / 道祖），所以统一剥掉尾部的小境界再比。
  function realmMajorName(n) {
    return String(n || '')
      .replace(/(初期|中期|后期|圆满|大圆满)$/, '')
      .replace(/([一二三四五六七八九十]+)层$/, '')
      .replace(/期$/, '');
  }
  function realmLadder() {
    const L = window.REALM_LAYERS || [];
    if (window.__realmLadder && window.__realmLadderN === L.length) return window.__realmLadder;
    const out = [];
    for (const r of L) { const mj = realmMajorName(r.name); if (out.indexOf(mj) < 0) out.push(mj); }
    window.__realmLadder = out; window.__realmLadderN = L.length;
    return out;
  }
  function realmMajorIdx(lv) {
    const i = realmLadder().indexOf(realmMajorName(realmName(lv || 1)));
    return i < 0 ? 0 : i;
  }
  function pressureOf(pLv, mLv) {
    const gap = realmMajorIdx(pLv) - realmMajorIdx(mLv);
    const out = { gap: gap, on: false, spd: 1, cast: 1, tag: '', hint: '', pMajor: realmMajorName(realmName(pLv || 1)), mMajor: realmMajorName(realmName(mLv || 1)) };
    if (gap < 1) return out;
    out.on = true;
    out.spd = Math.max(PRESSURE.spdFloor, 1 - PRESSURE.spd * gap);
    out.cast = Math.min(PRESSURE.castCap, 1 + PRESSURE.cast * gap);
    out.tag = '境界压制';
    out.hint = '此间之敌低你 ' + gap + ' 个大境界 —— 遁光自生威压。';
    return out;
  }
  // 图内现算（升级会改 gap，不能缓存到进图那一刻）；同一等级重复取走缓存，别每只怪算一遍。
  function pressureInfo() {
    const pLv = (G.player && G.player.level) || mapLv();
    const mLv = mapLv();
    const key = pLv + ':' + mLv;
    if (G._pressKey === key && G._press) return G._press;
    G._pressKey = key;
    G._press = pressureOf(pLv, mLv);
    return G._press;
  }
  // ---------- 岁月纪（P2-2）：把「闭关二百余年」变成看得见的年数 ----------
  // 年数**不落存档**，由境界现推。这是刻意的：若把它当计数器累加（打一次坐加几年、
  // 打一张图加几年），玩家刷上几百场就是几万年，而原著一辈子才两千余年。
  // 境界是「他修到哪儿」的唯一真源，年数挂在境界上，永远自洽 ——
  // 顺带老存档一读进来就有年数可看，不必写迁移。
  //
  // 数值按原著锚点校准（见 canon/progression.md）：
  //   炼气 15 年（十岁入道、二十五筑基）→ 筑基 75 年 → 结丹 117 年
  //   三档相加 = 207 年，正是「二百一十七岁结婴」（十岁入道，故入道 207 年）
  //   化神 500 / 炼虚 800 → 飞升灵界落在入道一千余年，与原著量级一致
  // 灵界之后寿元数以万计，年数给得再大也不违和，但不必真给到几万 —— 道祖一万三千年足够。
  const MAJOR_YEARS = {
    炼气: 15, 筑基: 75, 结丹: 117, 元婴: 300, 化神: 500,
    炼虚: 800, 合体: 1000, 大乘: 1200, 渡劫: 600,
    真仙: 800, 金仙: 1200, 太乙: 1600, 大罗: 2000, 道祖: 3000
  };
  // 寿元（canon/progression.md 第二节）。0 = 近乎无量，只作一句闲话，不当死亡线用 ——
  // 「闭关坐过了寿元就老死」是硬核惩罚，与这套单手挂机的节奏不合。
  const LIFESPAN = {
    炼气: 100, 筑基: 200, 结丹: 550, 元婴: 1000, 化神: 2000,
    炼虚: 0, 合体: 0, 大乘: 0, 渡劫: 0, 真仙: 0
  };
  // 大境界在 REALM_LAYERS 里占哪一段 lv。层数不齐（炼气十三层、筑基三层、渡劫一层），
  // 所以不能按「每境界几层」硬算，只能去真源里量实际跨度。
  function majorLvRange(mj) {
    const L = window.REALM_LAYERS || [];
    let a = null, b = null;
    for (let i = 0; i < L.length; i++) {
      const m = realmMajorName(L[i].name);
      if (a == null) { if (m === mj) a = L[i].lv; continue; }
      if (m !== mj) { b = L[i].lv; break; }
    }
    if (a == null) return { a: 1, b: 2 };
    // 末段（道祖）后面没有下一境界可量，按 40 级兜底，别让一级摊到几千年
    return { a: a, b: a + Math.max(4, (b == null ? 40 : (b - a))) };
  }
  function yearsPerLevel(lv) {
    const mj = realmMajorName(realmName(lv || 1));
    const y = MAJOR_YEARS[mj];
    const r = majorLvRange(mj);
    return (y == null ? 60 : y) / Math.max(1, r.b - r.a);
  }
  let _yearArr = null, _yearArrN = 0;
  function yearArr() {
    const L = window.REALM_LAYERS || [];
    if (_yearArr && _yearArrN === L.length) return _yearArr;
    const arr = new Array(641);
    arr[1] = 0;
    for (let i = 1; i < 640; i++) arr[i + 1] = arr[i] + yearsPerLevel(i);
    _yearArr = arr; _yearArrN = L.length;
    return arr;
  }
  function yearAt(lv) {
    const a = yearArr();
    return a[Math.max(1, Math.min(640, Math.floor(lv || 1)))] || 0;
  }
  // 入道年数 = 该境界的整年 + 本年修为的零头。零头也要算 —— 否则「闭关 5 次」看不出时间在走。
  function curYear() {
    const c = save.cultivate || {};
    const lv = Math.max(1, c.level || 1);
    const need = xpNeed(lv) || 1;
    const part = Math.min(1, Math.max(0, (c.xp || 0) / need));
    return yearAt(lv) + part * yearsPerLevel(lv);
  }
  function curMajor() { return realmMajorName(realmName((save.cultivate && save.cultivate.level) || 1)); }
  // 岁月纪：一部只有「关」的年表。不逐条记闭关，只记**改变了什么**的那几件 ——
  // 破境、走过的大战。全是已发生的事实，不编造任何历史上的事。
  // 每卷开头那张图排进来没有意义，只取卷内 type 为 boss 的（一场真硬仗）。
  function chronicleEntries() {
    const lv = (save.cultivate && save.cultivate.level) || 1;
    const out = [{ k: 'start', y: 0, t: '入七玄门', s: '十岁。第一次听见「灵根」二字。' }];
    for (const b of (window.BREAKTHROUGH || [])) {
      if (!b || (b.lv || 0) > lv) continue;
      out.push({ k: 'break', y: yearAt(b.lv), t: '破入 ' + (b.realm || ''), s: (b.from || '') + ' → ' + (b.realm || '') });
    }
    const bosses = [];
    for (const m of (window.MAPS || [])) {
      if (!m || m.side) continue;
      if (m.type !== 'boss') continue;
      if ((save.cleared || []).indexOf(m.id) < 0) continue;
      bosses.push({ k: 'fight', y: yearAt(m.startLevel || lv), t: m.name, s: m.clearTitle || '一场硬仗' });
    }
    bosses.sort((a, b) => a.y - b.y);
    for (const b of bosses.slice(-8)) out.push(b);
    out.sort((a, b) => (a.y - b.y) || (a.k === 'start' ? -1 : 1));
    return out;
  }
  // 「百年一瞬」：跨过一个整百年就报一声。年数由境界推，所以这声报得再多也有上限，
  // 报的时候顺带把瓶底那一滴夜凝的绿液收进来（有瓶才给）。
  function centuryLine(y0, y1) {
    const a = Math.floor(y0 / 100), b = Math.floor(y1 / 100);
    if (b <= a) return null;
    const hasBottle = (save.inventory['gupu'] || 0) > 0 || (save.inventory['zhangtian'] || 0) > 0;
    if (hasBottle) save.greenLiquid = (save.greenLiquid || 0) + 1;
    return '百年一瞬 · 入道 ' + (b * 100) + ' 年' + (hasBottle ? '　瓶底夜凝一滴绿液' : '');
  }

  // ==========================================================================
  // 历练岁月（批次22）—— 与上面那本「岁月纪」并立的另一本账
  // --------------------------------------------------------------------------
  // 岁月纪记「道行」：年数由境界现推，结婴 207 年、道祖万余年，是原著称谓的那条线。
  // 这一本记「历练」：做一件完整的事就过一天，本世累计、转世清零，落进存档。
  // 两本账量级不同、语义不同 —— 分开摆，谁也不替换谁（见 renderCaveRest 的两栏）。
  // 天数取原著锚点：寻常日子（进出洞府/坊市、踏进战图、闭关静养）各记一日；
  // 「炼丹」按时辰细账另记 —— 原著单炉一个时辰（韩立投十枚药丸，过一个时辰丹成），
  // 不能再把「十年一鼎 / 六十年苦修」那种整段备药周期摊到每一炉上（那是里程碑，见备丹/冲关）。
  const EROS_DAYS = {
    enterMap: 1,    // 踏进一张战斗图
    sweep: 1,       // 扫荡每一趟（一次扫荡走 SWEEP_N 趟）
    rest: 1,        // 闭关 / 静养每一次
    cave: 1,        // 进一次洞府
    shop: 1,        // 进一次坊市
    finish: 1,      // 打穿一张图
    encounter: 1,   // 了却一件际遇
    // 备药 / 冲关是「整段岁月」的里程碑，一次记入，不按天逐日跑（原著口径见下）。
    //   备丹半年：韩立在黄枫谷地火屋断续炼半年，前二十几次全废，末了炼出二十几颗筑基丹。
    //   服丹冲关：吞近十颗筑基丹后闭关约一年才出关（筑基）；结丹/元婴等大关各有年数。
    beidanHalf: 183,   // 首次炼成筑基丹：半年≈183 日（一次性）
    breakBase: 365     // 服丹冲关兜底一年≈365 日；每道门用 BREAK_CLOSE_DAYS 覆盖
  };
  // 每道破境门的「闭关岁月」（原著锚点，日）。筑基吞丹后闭关约一年；
  // 结丹原著 58→126 岁闭死关，元婴碎丹、化神开芥子空间又是二百余年 —— 逐级放大，
  // 但仍是「里程碑一次记入」，不与闭关静养那种按日累加的寻常日子混。
  const BREAK_CLOSE_DAYS = { 36: 365, 56: 730, 82: 1095, 112: 2190 };
  function breakCloseDays(b) {
    return (b && BREAK_CLOSE_DAYS[b.lv]) || EROS_DAYS.breakBase;
  }
  function erosDays() { return Math.max(0, Math.floor(+save.erosDays || 0)); }
  // 时辰细账：12 时辰 = 1 日。单炉开火记 1 时辰，攒够 12 进位成一日 ——
  // 这样「一个时辰」不再被当成一整日糊弄过去，也不用把历练岁月改成小数。
  function erosShichen() {
    const n = Math.floor(+(save.erosShichen || 0));
    return n >= 0 ? n : 0;
  }
  function addErosShichen(n) {
    const add = Math.floor(+n || 0);
    if (add <= 0) return;
    const total = erosShichen() + add;
    const days = Math.floor(total / 12);
    save.erosShichen = total % 12;
    if (days) save.erosDays = erosDays() + days;
    writeSave();
  }
  function addErosDays(n) {
    const d = Math.max(0, Math.floor(+n || 0));
    if (!d) return;
    save.erosDays = erosDays() + d;
    writeSave();   // 本世账必须耐久：进洞府 / 坊市这类入口原本不写档，这里兜住
  }
  function erosText() {
    const n = erosDays(), s = erosShichen();
    let txt = n + ' 日' + (s ? ' ' + s + ' 时辰' : '') + (n >= 365 ? '（约 ' + Math.floor(n / 365) + ' 年）' : '');
    return txt;
  }

  // ==========================================================================
  // 同行纪（批次 8）—— 随行者的往来账
  // --------------------------------------------------------------------------
  // 岁月纪记「关」（破境、硬仗），这一本记「人」：谁跟你走过多少整图、殒过几回、
  // 最后一仗落在哪张图。场数只增不减，且只给「带出门的那一个」记 —— 灵兽袋里躺着的
  // 不算同行，所以换宠有隐性成本（新宠从「初识」重走），但没有硬惩罚。
  //
  // 这一条是有意这么定的：容量 2/4/6 一直只有「数值可比」这个理由，加一笔换宠手续费
  // 只会让单手挂机的玩家烦；改成一个「越带越熟」的账，容量才有意义（每只都养得出交情）。
  // ==========================================================================
  const BOND_TIERS = [
    { n: 0,  label: '初识', cd: 1.00, back: false },
    { n: 8,  label: '相熟', cd: 0.88, back: false },
    { n: 25, label: '生死之交', cd: 0.78, back: true }
  ];
  // 取账本行（没有就当场补一行空账）。只在 UI / 结算这种低频处调用，别放进每帧循环。
  function togetherOf(id) {
    if (!save.together || typeof save.together !== 'object') save.together = {};
    let r = save.together[id];
    if (!r || typeof r !== 'object') { r = { n: 0, down: 0, map: '', year: 0 }; save.together[id] = r; }
    return r;
  }
  // 每帧会调的那个口子：不分配对象、只读整数，别改成返回新对象
  function bondCdMul(id) {
    if (!id || !save.together) return 1;
    const r = save.together[id];
    if (!r || typeof r !== 'object') return 1;
    const n = r.n | 0;
    if (n >= BOND_TIERS[2].n) return BOND_TIERS[2].cd;
    if (n >= BOND_TIERS[1].n) return BOND_TIERS[1].cd;
    return BOND_TIERS[0].cd;
  }
  function bondOf(id) {
    const r = togetherOf(id);
    const n = Math.max(0, r.n | 0);
    let i = 0;
    for (let k = 0; k < BOND_TIERS.length; k++) if (n >= BOND_TIERS[k].n) i = k;
    const t = BOND_TIERS[i], nx = BOND_TIERS[i + 1] || null;
    return {
      n: n, down: Math.max(0, r.down | 0), map: r.map || '', year: Math.max(0, r.year | 0),
      tier: i, label: t.label, cd: t.cd, back: !!t.back,
      next: nx ? { label: nx.label, need: nx.n, left: Math.max(0, nx.n - n) } : null
    };
  }
  function allyNameOf(id) {
    const d = (window.PETS || []).find(p => p.id === id) || (window.MATES || []).find(m => m.id === id);
    return d ? d.name : id;
  }
  // 打完一张图：把带出门的那两个各记一场。破境图「关没闭成」不算 —— 那时候人还在图里耗着，
  // 谈不上走过一遭（与 save.wins 的口径分开：胜场照记，同行不记）。
  function bumpTogether(m) {
    const ids = [];
    if (save.pet) ids.push(save.pet);
    if (save.mate && save.mate !== save.pet) ids.push(save.mate);
    if (!ids.length) return;
    const y = Math.floor(curYear());
    for (const id of ids) {
      const r = togetherOf(id);
      r.n = (r.n | 0) + 1;
      r.map = m.id;
      r.year = y;
    }
    bondBackOnClear(ids);
  }
  // 生死之交：他替你死过，你把这一图带着他的名分走完了 —— 他就自个儿回来了。
  // 只对「真走到了那一档」的人生效；欠费台账一并清（人回来了，就没有欠的那一笔）。
  function bondBackOnClear(ids) {
    if (!save.allyDead) return;
    const back = [];
    for (const id of ids) {
      if (!save.allyDead[id]) continue;
      if (!bondOf(id).back) continue;
      delete save.allyDead[id];
      if (save.allyOwe) delete save.allyOwe[id];
      const a = (G.pet && G.pet.id === id) ? G.pet : (G.mate && G.mate.id === id) ? G.mate : null;
      if (a) { a.dead = false; a.deadT = 0; a.starveNoted = 0; a.hp = a.maxhp; a.guardT = 0; }
      back.push(allyNameOf(id));
    }
    if (back.length) {
      notifyBig(back.join('、') + ' 自个儿回来了 · 这一趟带着他走完了');
      Sfx.buff();
    }
  }
  // 洞府「同行」一节：只列真走过图的，按场数降序 —— 空格不占地方
  function togetherRows() {
    if (!save.together || typeof save.together !== 'object') return [];
    const out = [];
    for (const id in save.together) {
      const b = bondOf(id);
      if (b.n <= 0) continue;
      out.push({ id: id, name: allyNameOf(id), b: b });
    }
    out.sort((a, b) => (b.b.n - a.b.n) || (a.name < b.name ? -1 : 1));
    return out;
  }
  // 放生那一下的告别词要报档位：按当时的场数现推，和故交册同一套口径
  function goneTierLabel(n) {
    let label = BOND_TIERS[0].label;
    for (let k = 0; k < BOND_TIERS.length; k++) if (n >= BOND_TIERS[k].n) label = BOND_TIERS[k].label;
    return label;
  }
  // 故交册（批次 9）：按放生的墙钟倒序 —— 最近放的排最前。
  function goneRows() {
    if (!save.togetherGone || typeof save.togetherGone !== 'object') return [];
    const out = [];
    for (const id in save.togetherGone) {
      const r = save.togetherGone[id];
      if (!r || typeof r !== 'object') continue;
      const n = Math.max(0, r.n | 0);
      if (n <= 0) continue;
      // 放生时的档位：按当时的场数现推，别存死（档位门槛万一调了，账是对的就行）
      let tier = BOND_TIERS[0], ti = 0;
      for (let k = 0; k < BOND_TIERS.length; k++) if (n >= BOND_TIERS[k].n) { tier = BOND_TIERS[k]; ti = k; }
      out.push({
        id: id, name: allyNameOf(id), n: n, down: Math.max(0, r.down | 0),
        map: r.map || '', year: Math.max(0, r.year | 0),
        goneAt: Math.max(0, r.goneAt | 0), goneTs: Math.max(0, Math.floor(+r.goneTs || 0)),
        label: tier.label, tier: ti
      });
    }
    out.sort((a, b) => (b.goneTs - a.goneTs) || (b.n - a.n));
    return out;
  }
  function hpMulBase() {
    const d = curDiff();
    const B = window.BALANCE;
    const k = B ? B.trashHpK(mapLv()) : mapDiff();
    return (1 + G.time / 70 * 0.4) * k * (d.hp || 1) * levelPad();
  }
  function dmgMulBase() {
    const d = curDiff();
    const B = window.BALANCE;
    const k = B ? B.trashDmgK(mapLv()) : (1 + (mapDiff() - 1) * 0.55);
    const mapK = (G.map && G.map.trashDmgMul) || 1;   // 教学关可单独压低小怪伤害（map.trashDmgMul）
    return (1 + G.time / 120 * 0.15) * k * (d.dmg || 1) * mapK;
  }
  function spawnPos() {
    const a = Math.random() * Math.PI * 2;
    const d = Math.max(W, H) / 2 + 50;
    return { x: G.player.x + Math.cos(a) * d, y: G.player.y + Math.sin(a) * d };
  }
  // 本图怪物的「硬度基准」：敌人表里的 def.hp 从狼 12 一路写到幽奴 28 万，
  // 本身就是一条跨图成长曲线；hpMulBase 又按等级标了一条。两条曲线相乘 = 双重复利，
  // 结果 lv36 的小怪血量是设计意图的 11 倍（实测鬼灵门弟子 765 血 / 玩家秒伤 70 = 一只打 11 秒），
  // lv460 更是 1000 倍以上 —— 中后期全线「打不动」。这里把 def.hp 压成「相对本图平均的硬度」：
  // 同一张图里该厚的仍然厚，但不再跨图复利。
  const ENEMY_BASE_HP = 12;   // lv1 基准怪（狼）的设计血量
  // 同理，敌人表里的 def.dmg 也是一条跨图曲线（狼 6 → 幽奴 322），而 trashDmgK 又按等级
  // 标了一条。两条相乘的下场是：lv1 小怪单击 3.1% 气血，lv36 变 17%，lv80 直接 36% —— 
  // 后期不是「有危机感」，是一碰就死，中间没有任何过渡。
  // 这里把 def.dmg 压成「同图内的相对凶悍度」（开方压缩），绝对量统一由 ENEMY_BASE_DMG 定，
  // 于是全游戏小怪单击都落在同一档：约占该级气血 trashDmgK 所标的比例。
  const ENEMY_BASE_DMG = 6;   // lv1 基准怪（恶狼 dmg 6）的单击
  function refHpOfMap() {
    if (G._refHp != null) return G._refHp;
    const list = (G.map && G.map.enemies) || [];
    let sum = 0, n = 0;
    for (const t of list) { const d = ENEMY_TYPES[t]; if (d && d.hp > 0) { sum += d.hp; n++; } }
    G._refHp = n ? sum / n : ENEMY_BASE_HP;
    return G._refHp;
  }
  // 本图怪物的「凶悍基准」：与 refHpOfMap 同一套思路，只用于把伤害归一化到同图平均
  function refDmgOfMap() {
    if (G._refDmg != null) return G._refDmg;
    const list = (G.map && G.map.enemies) || [];
    let sum = 0, n = 0;
    for (const t of list) { const d = ENEMY_TYPES[t]; if (d && d.dmg > 0) { sum += d.dmg; n++; } }
    G._refDmg = n ? sum / n : ENEMY_BASE_DMG;
    return G._refDmg;
  }
  // ---------- 追击档：越往后，没有远程手段的怪越追得上人 ----------
  // 改之前全场最快的小怪 90，玩家 96 —— 没有一只追得上你，「越往后越危险」只是纸面数字。
  //
  // 每张图指定一只「猎手」：本图里本来就会追人的怪（base≥55 或带冲刺）中最快的那个。
  // 它的目标速度随境界从自身原值爬到 98（玩家 96 × 1.02）—— 跑不掉，只能靠打。
  // 其余怪按档位小幅靠拢且封顶 92：绝不越过玩家，留出「主动走位能拉开」的空间。
  // 远程怪完全不动：它们靠弹幕施压，再给速度就是双重惩罚。
  //
  // 为什么猎手不能用「本图最快」来选：虚天殿 / 昆吾山这类图最快只有 26，
  // 一选就把 26 速的尸傀拉到 80（+208%），肉盾定位直接垮掉。猎手必须本来就快。
  const HUNTER_MAX = 98, NON_HUNTER_CAP = 92, HUNTER_MIN_BASE = 55;
  function isRangedTrash(type) {
    const art = (window.TRASH_ARTS || {})[type];
    return !!(art && art.t === 'cast');
  }
  function hunterOfMap() {
    if (G._hunterType !== undefined) return G._hunterType;
    const list = (G.map && G.map.enemies) || [];
    let best = null, bs = 0;
    for (const ty of list) {
      if (isRangedTrash(ty)) continue;
      const d = ENEMY_TYPES[ty]; if (!d) continue;
      const sp = d.spd || 0;
      if (d.dash) { best = ty; break; }              // 带冲刺的优先当猎手
      if (sp >= HUNTER_MIN_BASE && sp > bs) { bs = sp; best = ty; }
    }
    G._hunterType = best;
    return best;
  }
  function chaseSpd(type, def) {
    const base = def.spd || 0;
    if (isRangedTrash(type)) return base;
    const ri = window.rangeModel ? window.rangeModel.realmIdx(mapLv()) : 0;
    if (ri <= 0) return base;   // 炼气期原样，不改早期手感
    const t = Math.pow(ri / 7, 0.5);   // 开方：前期先把差距拉掉大半，别等到金仙才摸得到人
    if (hunterOfMap() === type) return Math.max(base, base + (HUNTER_MAX - base) * t);
    const tgt = base >= 70 ? 83 : (base >= 45 ? 71 : 0);
    if (!tgt) return base * (1 + 0.22 * t);          // 肉盾只微涨：拉它等于把肉盾定位抹掉
    return Math.max(base, Math.min(NON_HUNTER_CAP, base + (tgt - base) * t));
  }
  function makeEnemy(type, x, y, hpMul, dmgMul) {
    const def = ENEMY_TYPES[type];
    // 同图内相对硬度。默认沿用 def.hp 开方（旧口径）；若本图写了 hulMap，则按「角色硬度」重标，
    // 并按本图平均归一 —— 既恢复肉盾/快攻的硬度性格，又不改变整图平均强度。
    // （后期图 def.hp 都挤在 25~42 万的窄带里，开方后几乎全 1.0，性格被压平；hulMap 专治这个。）
    let rel;
    const hm = G.map && G.map.hulMap;
    if (hm && hm[type] != null) {
      if (G._hulAvg == null) { const v = Object.keys(hm).map(k => hm[k]); G._hulAvg = v.reduce((a, c) => a + c, 0) / v.length || 1; }
      rel = hm[type] / G._hulAvg;
    } else {
      rel = Math.pow(def.hp / refHpOfMap(), 0.5);
    }
    // 同图内的相对凶悍度：幽灵比妖兽脆、幽奴比修士狠，这个性格保留；
    // 但不再跨图复利（绝对量由 ENEMY_BASE_DMG × dmgMul 统一）。
    const relDmg = Math.pow((def.dmg || ENEMY_BASE_DMG) / refDmgOfMap(), 0.5);
    const e = {
      _id: ++enemySeq,
      type, x, y, hp: ENEMY_BASE_HP * hpMul * rel, maxhp: ENEMY_BASE_HP * hpMul * rel,
      spd: chaseSpd(type, def) * (curDiff().spd || 1) * pressureInfo().spd * weatherMod('enemySpd'), dmg: ENEMY_BASE_DMG * dmgMul * relDmg,
      r: def.r, xpVal: def.xp, spr: def.spr, wob: def.wob, charge: def.charge, dash: def.dash,
      hitFlash: 0, t: 0, dashT: U.rand(1, 3), _orbCd: {},
      // 属性（P1-2）：小怪按种类定（见 ENEMY_ATTR），词缀「魔气侵体」会让一部分染煞
      attr: ENEMY_ATTR[type] || 'wu',
      // 功法（js/arts.js）：每种小怪一门手法，贴身命中时按形体显形
      art: (window.TRASH_ARTS || {})[type] || null, _artCd: 0
    };
    // 词缀：一部分小怪染煞（只改属性，血不涨 —— 这才是「换功法」而不是「更难打」）
    const AF = G.affix;
    if (AF && AF.attrBias && Math.random() < AF.attrBias[1]) e.attr = AF.attrBias[0];
    // 词缀「铁壁」：人人一层薄罩（首领另有一层更厚的，见 spawnBossFrom）
    if (AF && AF.wardAll) { e.wardMax = e.maxhp * (AF.wardFrac || 0.14); e.ward = e.wardMax; }
    // 对决 P2：小怪红招（只有 TRASH_RED 名单里、带前摇的兵种才拿红令牌；其余保持纯白）
    if (duelOn() && window.DUEL && window.DUEL.trashColor(type) === 'red') {
      const _at = e.art && e.art.t;
      if (_at === 'cast' || _at === 'dash' || _at === 'charge') {
        const _TC = window.DUEL.TRASH;
        e.duelRed = true; e.redPhase = ''; e.redKind = _at;
        e.redT = U.rand(_TC.first.min, _TC.first.max);
        e.redWind = 0; e.redDur = 0; e.redAng = 0; e._dashCol = ''; e._dashDmg = 0; e._redHit = false;
      }
    }
    return e;
  }
  function spawnEnemy(type) {
    const pos = spawnPos();
    G.enemies.push(makeEnemy(type, pos.x, pos.y, hpMulBase(), dmgMulBase()));
  }
  function spawnEliteWolf(x, y) {
    G.enemies.push(makeEnemy('wolf', x, y, hpMulBase(), dmgMulBase()));
  }
  // hpMul / dmgMul / at：对决 P4 三轮导演可选参数（倍率与落点）；旧调用不传 = 与原先完全一致
  function spawnElite(idx, hpMul, dmgMul, at) {
    const pos = at || spawnPos();
    const names = (G.map && G.map.elites) || ['精英·狼王', '精英·厉无极'];
    const k = 1 + idx * 0.22;
    const hpK = k * (hpMul == null ? 1 : hpMul);
    const dmgK = k * (dmgMul == null ? 1 : dmgMul);
    const dm = curDiff();
    // 精英血量按「该级玩家 6 秒输出」定，不吃 mapDiff：
    // 原先 300 + 时间×2.4 是绝对数，到元婴期就只是一只稍胖的狼。
    const B = window.BALANCE;
    const baseHp = B ? B.eliteHp(mapLv()) : (300 + G.time * 2.4);
    const baseDmg = B ? B.eliteDmg(mapLv()) : (11 + G.time * 0.06);
    const dHp = (dm.hp || 1) * levelPad() * (1 + G.time / 150 * 0.3);
    const dDmg = dm.dmg || 1;
    if (idx % 2 === 0) {
      const hp = baseHp * hpK * dHp;
      const e = {
        type: 'wolfking', x: pos.x, y: pos.y, hp, maxhp: hp,
        spd: 66 * (dm.spd || 1), dmg: baseDmg * dmgK * dDmg, r: 15, xpVal: 30, spr: 'wolf', scale: 2,
        wob: false, charge: true, dash: false, hitFlash: 0, t: 0, howlT: 7, _orbCd: {}, elite: true, name: names[idx] || names[0] || '头狼'
      };
      applyEliteKit(e, e.name); G.enemies.push(e); bsubNote('⚠ 精英 · ' + e.name); Sfx.warn();
    } else {
      const hp = baseHp * hpK * 1.12 * dHp;
      const e = {
        type: 'blacklord', x: pos.x, y: pos.y, hp, maxhp: hp, spd: 44 * (dm.spd || 1), dmg: baseDmg * dmgK * 0.9 * dDmg, r: 14,
        xpVal: 45, spr: 'blacklord', scale: 1.4, wob: false, charge: false, dash: false, hitFlash: 0,
        t: 0, shootT: 1.5, _orbCd: {}, elite: true, name: names[idx] || names[1] || '厉无极', ranged: true
      };
      applyEliteKit(e, e.name); G.enemies.push(e); bsubNote('⚠ 精英 · ' + e.name); Sfx.warn();
    }
  }
  // ---------- 灵宠 ----------
  // ---------- 战斗右侧快捷栏（三格） ----------
  const QUICK_CD = { pet: 12, item: 10 };
  function quickSlot(i) { const q = save.quick || (save.quick = [null, null, null]); return q[i] || null; }
  function setQuick(i, kind, id) {
    const q = save.quick || (save.quick = [null, null, null]);
    q[i] = (kind && id) ? { kind: kind, id: id } : null;
    writeSave();
    renderQuickBar();
  }
  function quickLabel(slot) {
    if (!slot) return { icon: '·', name: '空', kind: null };
    if (slot.kind === 'pet') {
      const p = (window.PETS || []).find(x => x.id === slot.id);
      return { icon: (p && p.icon) || '🐾', name: (p && p.name) || slot.id, kind: 'pet', has: !!p };
    }
    const it = Items.get(slot.id);
    return { icon: (it && it.icon) || '🍶', name: (it && it.name) || slot.id, kind: 'item', has: !!it, count: (save.inventory[slot.id] || 0) };
  }
  // ---------- HUD 脏值缓存（20261111H · 性能） ----------
  // updateHUD 是每帧都跑的（主循环里 render() 之后立刻一句 updateHUD()），但它每帧都在
  // 重建功法图标栏（innerHTML='' + 逐个 createElement）、全量写文本与条宽、Boss 在场时还要读
  // elTopbar.offsetHeight —— 一读一写就是一次强制同步布局。
  // 6x CPU 节流（≈低端手机）实测：单次 updateHUD 10.4ms，已经吃掉大半帧预算；
  // 弹反的清场再叠上来（连斩面板重建 + 上百个飘字）就渡过了「掉帧」进入「卡死」。
  // 口径：视觉零变化 —— 值没变就一个字节都不碰 DOM；变了照旧立刻写，不做延迟刷新。
  // 比较用「真实值」（el.style.x / classList.contains / textContent）而不是自己记一份：
  // 这几处元素在别的地方（hideAllOverlays / 截图脚本 / 拖动）也会被直接改，记一份必然对不上。
  // 读内联 style 与 classList 都不会触发布局，比写便宜两个数量级。
  function hudText(el, v) {
    if (!el) return;
    const s = String(v);
    if (el.textContent === s) return;
    el.textContent = s;
  }
  function hudStyle(el, prop, v) {     // 写内联样式前先比一次（style 写入会标脏整棵子树）
    if (!el) return;
    if (el.style[prop] === v) return;
    el.style[prop] = v;
  }
  function hudPct(el, ratio) {         // 条宽按 0.5% 取整：浮点尾巴每帧都变，等于每帧都在刷样式
    if (!el) return;
    const q = Math.round(U.clamp(ratio || 0, 0, 1) * 200) / 2;
    hudStyle(el, 'width', q + '%');
  }
  function hudClass(el, cls, on) {
    if (!el) return;
    if (el.classList.contains(cls) === !!on) return;
    el.classList.toggle(cls, !!on);
  }
  let _hudSkillSig = null;             // 功法栏签名：等级没变就不重建
  let _hudSec = -1;                    // 计时只按整秒刷
  let _hudQbTick = 0;                  // 补血键余量：每 12 帧同步一次
  let _bossTop = -1, _bossOn = false;  // Boss 血条的顶位（只有窗口/Boss 变化时重测）
  let _bossTopAt = 0;                  // 上次量顶栏高度的时刻（节流用）
  // 顶栏不是定高的：图名后面会挂难度与「境界压制」，限时增益又可能多占一行。
  // 原来只在 Boss 登场那一刻量一次，而那一刻 #topbar 常还是 0 高（#hud 尚未显示），
  // 于是落回写死的 96 —— 比真实顶栏（99）还矮，正好压住「境界压制」这行（320 宽实测压 2px）。
  // 现在：量不到就下一帧再量（不缓存 0），量到之后每 0.6 秒复核一次（增益胶囊会加行），
  // 且结果永远不低于顶栏底边。
  function bossBarTop() {
    const now = Date.now();
    if (_bossTop < 0 || now - _bossTopAt > 600) {
      const h = elTopbar ? elTopbar.offsetHeight : 0;
      if (h > 40) { _bossTop = Math.max(h + 8, 96); _bossTopAt = now; }
      else if (_bossTop < 0) return 96;      // 还量不到：先用兜底值，但不落缓存
    }
    return _bossTop;
  }
  function renderQuickBar() {
    if (!elQuick) return;
    const fight = G.map && (G.map.type === 'combat' || G.map.type === 'boss' || G.map.type === 'chase' || !!G.trial);
    const show = !!fight && (G.state === 'play' || G.state === 'dialog');
    elQuick.classList.toggle('on', !!show);
    // 弹反键是独立元素，跟着同一套显隐规则走（拖动调整位置时强制显示）
    if (elParryBtn) elParryBtn.classList.toggle('on', !!(show || parryDragActive()));
    // 两颗键一露面就把补血键贴回护体键的右上角（护体藏在 display:none 时量不到盒）
    if (show) applyQuickPos();
    // 补血键：图标固定一个字，余量挂角标；袋里一味回血丹都没有时压暗
    const b = elQuickBtns[0];
    if (b) {
      const it = pickHealItem();
      const n = it ? (save.inventory[it.id] || 0) : 0;
      if (!b._qbN || b._qbN.parentNode !== b) b._qbN = b.querySelector('.qb-n');
      if (!b._qbIc || b._qbIc.parentNode !== b) b._qbIc = b.querySelector('.qb-icon');
      const badge = b._qbN, ic = b._qbIc;
      if (badge) hudText(badge, n > 0 ? String(n) : '');
      hudClass(b, 'empty', !it);
      if (ic) hudText(ic, '丹');
      const tip = it ? (it.name + '（余 ' + n + '）· 点一下服下　按 1')
        : '袋中无回血丹药 · 坊市可买，丹炉可炼';
      if (b._tip !== tip) { b._tip = tip; b.title = tip; }   // 每帧写 title 也是 DOM 变更，先比
    }
    paintQuickCd(0);
  }
  // 第 3 格 = 弹反：每帧同步图标 / 状态（arming=蓄势、hold=护体、cd=回气）/ 边缘泛红
  // 20261111H：这个函数每帧都跑，原来每帧 querySelector + 写 textContent + 写 title。
  // 三个都是「值没变也照样标脏 DOM」的写法，攒起来就是每帧一次样式重算。改成先比后写。
  function parryIconEl(btn) {
    let ic = btn._ic;
    if (!ic || ic.parentNode !== btn) { ic = btn._ic = btn.querySelector('.qb-icon'); }
    return ic;
  }
  function paintParryHud() {
    const pr = G.parry; const btn = elQuickBtns && elQuickBtns[2];
    if (elParryEdge) hudClass(elParryEdge, 'on', !!(pr && pr.state === 'hold'));
    if (!btn) return;
    // 自己是独立元素，显隐不靠 #quickbar 的 .on —— 每帧按当前局面自己判（拖动时强制显示）
    // G.trial：开局教学战挂在一张 story 图上，但那一刻确实是战斗 —— 键得露面，
    // 否则「第一场仗」里护体键是隐藏的，等于又把它对新玩家关了一次。
    const fight = G.map && (G.map.type === 'combat' || G.map.type === 'boss' || G.map.type === 'chase' || !!G.trial);
    const vis = !!(parryDragActive() || (fight && (G.state === 'play' || G.state === 'dialog')));
    hudClass(btn, 'on', vis);
    // 露面那一刻才重算补血键的落点：每帧读 offsetLeft 会逼同步布局，翻转时算一次就够
    if (btn._vis !== vis) { btn._vis = vis; if (vis) applyQuickPos(); }
    const c = parryCarrier();
    const ic = parryIconEl(btn);
    // 护体键显示当前护体槽里那件法宝的图标：戴上玄铁盾就是盾、换遮天钟就是钟。
    // 没装时才退回「护」字，让人一眼看出这颗键现在没有载体。
    const eqId = save.equip && save.equip.guard;
    const eqItem = eqId ? Items.get(eqId) : null;
    const glyph = (eqItem && eqItem.icon) ? eqItem.icon : '护';
    if (ic) hudText(ic, glyph);
    hudClass(btn, 'empty', !c);
    hudClass(btn, 'parrying', !!(pr && (pr.state === 'arming' || pr.state === 'hold')));
    hudClass(btn, 'cooling', !!(pr && pr.state === 'cd'));
    // 连反层数挂在按钮上（CSS 用 ::before 读 attr 显示「连 ×N」）：手在按钮上，眼睛也在按钮上
    const ch = (pr && pr.chain >= 2) ? String(pr.chain) : '';
    if (ch) { if (btn.getAttribute('data-chain') !== ch) btn.setAttribute('data-chain', ch); }
    else if (btn.getAttribute('data-chain') != null) btn.removeAttribute('data-chain');
    const tip = c && eqItem ? (eqItem.name + ' · 护体 · 单击格开反震，按住护体　按 3')
      : '未佩护体法宝 · 洞府 · 装备页 · 护体槽佩上一件（玄铁飞天盾已在袋中）';
    if (btn._tip !== tip) { btn._tip = tip; btn.title = tip; }   // 每帧写 title 也是 DOM 变更，先比
  }
  // ---------- 御空键：与丹药同尺寸，贴在护体键右下角 ----------
  function flyIconEl(btn) {
    let ic = btn._ic;
    if (!ic || ic.parentNode !== btn) { ic = btn._ic = btn.querySelector('.qb-icon'); }
    return ic;
  }
  function paintFlyHud() {
    const btn = elFlyBtn; if (!btn) return;
    const fight = G.map && (G.map.type === 'combat' || G.map.type === 'boss' || G.map.type === 'chase' || !!G.trial);
    const vis = !!(flightUnlocked() && fight && (G.state === 'play' || G.state === 'dialog'));
    hudClass(btn, 'on', vis);
    if (!vis) { btn._vis = false; return; }
    const ic = flyIconEl(btn);
    if (ic) hudText(ic, G.flyOn ? '落' : '御');
    hudClass(btn, 'flying', !!G.flyOn);
    const kind = flightKind() === 'aura' ? '灵气御空' : '御剑飞行';
    const tip = kind + ' · ' + (G.flyOn ? '点一下落地' : '点一下起飞') + ' · 出安全地界自动起飞';
    if (btn._tip !== tip) { btn._tip = tip; btn.title = tip; }
    // 落点只在「刚露面 / 护体键挪过」时算，别每帧读 offset 逼同步布局
    if (!btn._vis) { btn._vis = true; applyFlyPos(); }
  }
  function applyFlyPos() {
    if (!elFlyBtn || !elParryBtn) return;
    if (!elParryBtn.offsetWidth) return;     // 护体键没露面：御空键也一起藏着
    const st = parryStage();
    const sh = st.clientHeight || 800;
    const gap = 8 / stageScaleNum();
    const bw = elFlyBtn.offsetWidth || 44, bh = elFlyBtn.offsetHeight || 44;
    const left = elParryBtn.offsetLeft + elParryBtn.offsetWidth - bw;
    let top = elParryBtn.offsetTop + elParryBtn.offsetHeight + gap;
    top = Math.max(0, Math.min(sh - bh - gap, top));
    elFlyBtn.style.left = Math.round(left) + 'px';
    elFlyBtn.style.top = Math.round(top) + 'px';
    elFlyBtn.style.right = 'auto';
  }
  function toggleFly(force) {
    if (!flightUnlocked()) return false;
    const want = (force == null) ? !G.flyOn : !!force;
    if (want === !!G.flyOn) return true;
    G.flyOn = want;
    // 手动起落之后，先不自动弹起；等重新回到安全地界、再出界时才自动
    G.flyArmed = false;
    if (G.player) {
      spawnText(G.player.x, G.player.y - 46,
        want ? (flightKind() === 'aura' ? '灵气御空' : '御剑飞行') : '落地',
        want ? '#9fe8ff' : '#ecd7a8', want ? 13 : 12);
    }
    haptic(8);
    applyFlyPos();
    return true;
  }
  // ---------- 弹反键位置（save.parryPos：舞台比例 0..1，指按钮中心） ----------
  // 存比例不存像素：换手机、转横屏、窗口缩放都不会跑到屏幕外。
  function parryStage() { return document.getElementById('stage') || document.body; }
  function applyParryBtnPos() {
    if (!elParryBtn) return;
    const st = parryStage();
    const sw = st.clientWidth || 480, sh = st.clientHeight || 800;
    const bw = elParryBtn.offsetWidth || 72, bh = elParryBtn.offsetHeight || 72;
    const pos = save && save.parryPos;
    // 靠右吸附：只要按钮右缘已经落在屏宽右侧那一段（旧档里拖过半截的也算），
    // 就交回 CSS 的 right 定位 —— 与丹同一条右边线，两颗都在边上。
    // 只有明确拖到左边（左手操作）才按存的坐标走。
    const snapRight = pos && isFinite(pos.x) && (sw - (pos.x * sw + bw / 2)) <= sw * 0.26;
    if (pos && isFinite(pos.x) && isFinite(pos.y) && !snapRight) {
      const cx = Math.max(bw / 2, Math.min(sw - bw / 2, pos.x * sw));
      const cy = Math.max(bh / 2, Math.min(sh - bh / 2, pos.y * sh));
      elParryBtn.style.left = Math.round(cx - bw / 2) + 'px';
      elParryBtn.style.top = Math.round(cy - bh / 2) + 'px';
      elParryBtn.style.right = 'auto';
      elParryBtn.style.transform = 'none';
    } else if (snapRight) {
      // 横向交给 CSS 贴边，纵向留用户拖的高度
      const cy = Math.max(bh / 2, Math.min(sh - bh / 2, pos.y * sh));
      elParryBtn.style.left = '';
      elParryBtn.style.right = '';
      elParryBtn.style.top = Math.round(cy - bh / 2) + 'px';
      elParryBtn.style.transform = 'none';
    } else {
      elParryBtn.style.left = '';
      elParryBtn.style.top = '';
      elParryBtn.style.right = '';
      elParryBtn.style.transform = '';
    }
    applyQuickPos();      // 护体挪了位，补血键跟着贴上去
  }
  function parryDragActive() { return !!(document.body && document.body.classList.contains('parry-drag')); }
  // ---------- 补血键跟随护体键（挂在它的右上角，两枚同一条右边线） ----------
  // 护体键可拖动，补血键原来写死在 CSS 的 64% 上：一旦护体被挪走，两颗就叠在一起。
  // 现在丹的右缘与护体同贴屏幕右边（EDGE），底边距护体上沿只留一道 GAP 细缝 ——
  // 丹的右下角正对护体的右上角，两个角咬在一处，颗颗都在边上、谁也不挡画面。
  // 间距都按屏幕 px 反算回逻辑 px，换机型手感一致。
  const QUICK_GAP_CORNER = 2, QUICK_GAP_EDGE = 4, QUICK_SIDE = 44;   // 屏幕 px
  function stageScaleNum() {
    const st = parryStage();
    const w = st.getBoundingClientRect ? st.getBoundingClientRect().width : 0;
    const lw = st.clientWidth || w;
    const s = lw ? w / lw : 1;
    return (isFinite(s) && s > 0.2 && s < 4) ? s : 1;
  }
  function applyQuickPos() {
    const q = document.getElementById('quickbar');
    if (!q || !elParryBtn) return;
    if (!elParryBtn.offsetWidth) return;      // 护体键没露面：退回 CSS 兜底位
    const st = parryStage();
    const sw = st.clientWidth || 480;
    const sc = stageScaleNum();
    // 用实际盒子尺寸（offsetWidth 已是逻辑 px，别再除缩放比），常量只在没露脸时兜底
    const hw = q.offsetWidth || QUICK_SIDE / sc, hh = q.offsetHeight || QUICK_SIDE / sc;
    const gapC = QUICK_GAP_CORNER / sc, gapE = QUICK_GAP_EDGE / sc;
    // 顶栏高度：护体被拖到很靠上时，丹别爬进横条里
    const bar = document.getElementById('topbar');
    const minTop = (bar ? bar.offsetHeight : 0) + gapC;
    // 横向固定贴右（与护体同一条右边线），纵向挂在护体上沿之上
    const left = Math.max(0, sw - hw - gapE);
    const bottom = elParryBtn.offsetTop - gapC;
    const top = Math.max(minTop, bottom - hh);
    q.style.left = Math.round(left) + 'px';
    q.style.top = Math.round(top) + 'px';
    q.style.right = 'auto';
    applyFlyPos();     // 丹与护体都落位后，御空跟着护体右下角
  }
  function openParryPosEdit() {
    if (!elParryBtn) return;
    // 面板收起、画面留给拖动；G.state 仍是 pause，主循环不动，背景就是一帧战场
    if (elPause) elPause.style.display = 'none';
    document.body.classList.add('parry-drag');
    elParryBtn.classList.add('on');
    applyParryBtnPos();
    haptic(10);
  }
  function closeParryPosEdit() {
    document.body.classList.remove('parry-drag');
    if (elPause) elPause.style.display = 'flex';
    if (elQuick) elQuick.classList.remove('on');
    renderQuickBar();
  }
  let _pdrag = null;
  function bindParryDrag() {
    if (!elParryBtn) return;
    elParryBtn.addEventListener('pointerdown', ev => {
      if (!parryDragActive()) return;
      ev.preventDefault(); ev.stopPropagation();
      const st = parryStage(), rect = st.getBoundingClientRect();
      const scale = (rect.width > 0 && st.clientWidth > 0) ? (rect.width / st.clientWidth) : 1;
      _pdrag = {
        id: ev.pointerId, sx: ev.clientX, sy: ev.clientY,
        ox: elParryBtn.offsetLeft, oy: elParryBtn.offsetTop,
        scale: scale || 1
      };
      try { elParryBtn.setPointerCapture(ev.pointerId); } catch (e) {}
      elParryBtn.style.cursor = 'grabbing';
    });
    elParryBtn.addEventListener('pointermove', ev => {
      if (!_pdrag || _pdrag.id !== ev.pointerId) return;
      ev.preventDefault();
      const st = parryStage();
      const sw = st.clientWidth || 480, sh = st.clientHeight || 800;
      const bw = elParryBtn.offsetWidth || 72, bh = elParryBtn.offsetHeight || 72;
      const x = Math.max(0, Math.min(sw - bw, _pdrag.ox + (ev.clientX - _pdrag.sx) / _pdrag.scale));
      const y = Math.max(0, Math.min(sh - bh, _pdrag.oy + (ev.clientY - _pdrag.sy) / _pdrag.scale));
      elParryBtn.style.left = Math.round(x) + 'px';
      elParryBtn.style.top = Math.round(y) + 'px';
      elParryBtn.style.right = 'auto';
      elParryBtn.style.transform = 'none';
      applyQuickPos();      // 拖到哪儿，丹就跟到哪儿（右上角一格）
    });
    const fin = ev => {
      if (!_pdrag) return;
      if (ev && ev.pointerId != null && _pdrag.id !== ev.pointerId) return;
      const st = parryStage();
      const sw = st.clientWidth || 480, sh = st.clientHeight || 800;
      const bw = elParryBtn.offsetWidth || 72, bh = elParryBtn.offsetHeight || 72;
      const cx = elParryBtn.offsetLeft + bw / 2, cy = elParryBtn.offsetTop + bh / 2;
      save.parryPos = { x: +(cx / sw).toFixed(4), y: +(cy / sh).toFixed(4) };
      writeSave();
      _pdrag = null;
      elParryBtn.style.cursor = '';
      applyParryBtnPos();   // 松手后再走一遍：落在靠右区间就吸附贴边，丹跟着贴同一条边
      haptic(12);
    };
    elParryBtn.addEventListener('pointerup', fin);
    elParryBtn.addEventListener('pointercancel', fin);
    if (elFlyBtn) {
      elFlyBtn.addEventListener('pointerdown', ev => {
        if (!flightUnlocked()) return;
        ev.preventDefault(); ev.stopPropagation();
        toggleFly();
      });
    }
  }

  function paintQuickCd(i) {
    const b = elQuickBtns[i]; if (!b) return;
    const t = G.quickCd ? (G.quickCd[i] || 0) : 0;
    if (t > 0) { b.classList.add('cooling'); const cd = b.querySelector('.qb-cd'); if (cd) cd.textContent = Math.ceil(t); }
    else b.classList.remove('cooling');
  }
  // ---------- 补血：一颗丹，袋里有什么吃什么 ----------
  // 两格装配位撤掉之后，战斗里只剩这一颗键。它不绑死某味药：
  // 先挑「够补上当前缺口的最小一味」—— 掉一成血就吞养精丹太亏；缺口太大才动大药。
  const HEAL_ORDER = { huiqi: 0, lingzhi: 1, peiyuan: 2 };
  function healCandidates() {
    return (window.ITEMS || []).filter(it => it && it.effect && it.effect.healPct > 0
      && !it.slot && !it.mat && !it.unique && !isGateNeed(it.id)
      && (save.inventory[it.id] || 0) > 0 && canUse(it));
  }
  function pickHealItem() {
    const cs = healCandidates();
    if (!cs.length) return null;
    cs.sort((a, b) => (a.effect.healPct - b.effect.healPct)
      || ((HEAL_ORDER[a.id] === undefined ? 9 : HEAL_ORDER[a.id]) - (HEAL_ORDER[b.id] === undefined ? 9 : HEAL_ORDER[b.id])));
    // 进图那一瞬 G.player 还没建好：缺口按 0 算（先选最小一味），
    // 不能按 1 算 —— 那会让角标显示成「最大那味药的余量」，与实际不符。
    const lack = (G.player && G.player.maxhp > 0)
      ? Math.max(0, 1 - G.player.hp / G.player.maxhp) : 0;
    // 找第一味够补上的；都补不满就用最大的那味
    return cs.find(it => it.effect.healPct >= lack - 0.02) || cs[cs.length - 1];
  }
  // 逆丹诀（X1C32）：把丹药逆向炼制、分解的偏门秘术 —— 服丹时按层数有概率
  // 把这一枚原样倒炼回来（不扣丹、药效照常入手）。每层半成把握，满层三成。
  function niandanKeep(it) {
    if (!it || it.craftOnly !== 'alchemy') return false;
    const lv = cultObj().skills.niandan || 0;
    if (lv <= 0 || Math.random() >= lv * 0.05) return false;
    if (G.player) spawnText(G.player.x, G.player.y - 40, '逆丹诀 · 丹药倒炼回来', '#b89cff', 12);
    return true;
  }
  function useQuickHeal() {
    if (!(G.state === 'play' || G.state === 'dialog')) return false;
    const pl = G.player;
    if ((G.quickCd[0] || 0) > 0) {
      const t = Math.ceil(G.quickCd[0]);
      if (pl) spawnText(pl.x, pl.y - 34, '回气中 · ' + t, '#9aa7b8', 12);
      Sfx.warn(); return false;
    }
    // 满血不空吞一颗：误触一次就少一粒丹，比「少一个回音」更疼
    if (pl && pl.maxhp > 0 && pl.hp >= pl.maxhp - 0.5) {
      spawnText(pl.x, pl.y - 34, '气血已满', '#9aa7b8', 12);
      Sfx.warn(); return false;
    }
    const it = pickHealItem();
    if (!it) {
      if (pl) spawnText(pl.x, pl.y - 34, '袋中无丹', '#c9b27a', 12);
      bsubNote('袋中无回血丹药 · 坊市可买，丹炉可炼'); Sfx.warn(); return false;
    }
    if (!niandanKeep(it)) {
      save.inventory[it.id]--;
      if (save.inventory[it.id] <= 0) delete save.inventory[it.id];
      save.totalItems = Math.max(0, (save.totalItems || 1) - 1);
    }
    // noRun：这是"用掉"，不是"本局捡到"，别混进结算的收获清单
    applyItem(it, { fromBag: true, noRun: true });
    G.quickCd[0] = QUICK_CD.item;
    writeSave();
    refreshTitle();
    renderQuickBar();
    return true;
  }
  // 点/按一下就放。战斗中（含战斗里弹出的际遇对话）都能用，其余局面没有这栏
  function useQuick(i) {
    if (!(G.state === 'play' || G.state === 'dialog')) return false;
    const pl = G.player;
    const slot = quickSlot(i);
    if (!slot) {
      if (pl) spawnText(pl.x, pl.y - 34, '此格空着 · 洞府装配', '#c9b27a', 12);
      bsubNote('此格空着 · 去洞府装'); Sfx.warn(); return false;
    }
    if ((G.quickCd[i] || 0) > 0) {
      // 间隔中给个明确回音，否则玩家以为又坏了
      const t = Math.ceil(G.quickCd[i]);
      if (pl) spawnText(pl.x, pl.y - 34, '回气中 · ' + t, '#9aa7b8', 12);
      Sfx.warn(); return false;
    }
    if (slot.kind === 'pet') {
      const p = (window.PETS || []).find(x => x.id === slot.id);
      if (!p) { bsubNote('这只灵宠不在身边'); Sfx.warn(); return false; }
      const rad = 270;
      const dmg = (((G.realm && G.realm.dmg) || 1) * 90 + 30) * (p.dmg || 0.6) * 3.2;
      let hitN = 0;
      for (const e of allEnemies()) {
        if (U.dist(pl.x, pl.y, e.x, e.y) > rad) continue;
        damageEnemy(e, dmg);
        const a = Math.atan2(e.y - pl.y, e.x - pl.x);
        e.x += Math.cos(a) * 26; e.y += Math.sin(a) * 26;
        hitN++;
      }
      G.parts.push({ ring: true, x: pl.x, y: pl.y, r: 10, maxr: rad, life: 0.5, maxlife: 0.5, color: '#9ad8ff' });
      bsubNote(p.name + ' · 扑击' + (hitN ? '（' + hitN + ' 敌）' : ''));
      Sfx.nova();
      G.quickCd[i] = QUICK_CD.pet;
    } else {
      const it = Items.get(slot.id);
      if (!it) { bsubNote('此物已不存在 · 去洞府重装'); Sfx.warn(); return false; }
      // 装备不能凭空"用掉"，它得在洞府穿在身上
      if (it.slot) { bsubNote(it.name + ' 得在洞府佩戴'); Sfx.warn(); return false; }
      // 破境要带在身上的至宝（补天丹之类），别当补药吃了
      if (isGateNeed(it.id)) { bsubNote(it.name + ' 另有他用 · 破境时要带在身上'); Sfx.warn(); return false; }
      if ((save.inventory[slot.id] || 0) <= 0) {
        if (pl) spawnText(pl.x, pl.y - 34, '袋中没有了', '#c9b27a', 12);
        bsubNote('袋中没有了'); Sfx.warn(); return false;
      }
      if (!niandanKeep(it)) {
        save.inventory[slot.id]--;
        if (save.inventory[slot.id] <= 0) delete save.inventory[slot.id];
        save.totalItems = Math.max(0, (save.totalItems || 1) - 1);
      }
      // noRun：这是"用掉"，不是"本局捡到"，别混进结算的收获清单
      applyItem(it, { fromBag: true, noRun: true });
      G.quickCd[i] = QUICK_CD.item;
    }
    writeSave();
    refreshTitle();
    renderQuickBar();
    return true;
  }
  // 洞府「储物袋其他」里消耗品的「用」：服用丹药 / 催动符箓 / 捏碎灵石 —— 与 useQuick 的物品分支同口径，
  // 只是不进快捷栏、不限回气，在洞府直接吃（破境要带在身上的至宝不让当补药吞）。
  function useItemFromBag(id) {
    const it = Items.get(id);
    if (!it) return;
    if (it.slot) { notify(it.name + ' 得在洞府佩戴'); Sfx.warn(); return; }
    if (isGateNeed(it.id)) { notify(it.name + ' 另有他用 · 破境时要带在身上'); Sfx.warn(); return; }
    if ((save.inventory[id] || 0) <= 0) { notify('袋中没有了'); Sfx.warn(); return; }
    if (!canUse(it)) { notify('境界不足 · 需' + realmName(it.req)); Sfx.warn(); return; }
    const kept = niandanKeep(it);
    if (!kept) {
      save.inventory[id]--;
      if (save.inventory[id] <= 0) delete save.inventory[id];
      save.totalItems = Math.max(0, (save.totalItems || 1) - 1);
    }
    applyItem(it, { fromBag: true, noRun: true });
    if (kept) notify('逆丹诀 · 倒炼回来，这一枚没耗');
    writeSave();
    renderCave(); refreshTitle();
  }
  function tickQuickCd(dt) {
    if (!G.quickCd) return;
    let dirty = false;
    for (let i = 0; i < 3; i++) {
      if (G.quickCd[i] > 0) { G.quickCd[i] = Math.max(0, G.quickCd[i] - dt); dirty = true; }
    }
    if (dirty) for (let i = 0; i < 3; i++) paintQuickCd(i);
  }

  function petDef() {
    if (!save.pet || !window.PETS) return null;
    return window.PETS.find(p => p.id === save.pet) || null;
  }
  function nearestEnemyFrom(x, y, maxd) {
    let best = null, bd = maxd * maxd;
    for (const e of allEnemies()) {
      const d = U.dist2(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // ==========================================================================
  // 第116轮 · 同伴 / 灵宠技能：按原著本事自动出手，只作辅助攻击
  // --------------------------------------------------------------------------
  // 伤害一律从 damageEnemy() 走：暴击 / 飘字 / 吸血 / Boss 二阶段 / 死亡结算
  // 全复用主角那条统一出口。境界的成长由它内部的 dmgMul() 承担 —— 主角境界、
  // 装备、功法、增益涨多少，随行之人的这一招就跟着涨多少，这里绝不再乘一次
  // G.realm.dmg，否则就是双重放大。额外只叠 ALLY_SKILL_TIERS：按长期修为
  // （save.cultivate.level）分四档，让「修为越高，同行之人出手越有分量」在洞府里看得见。
  // ==========================================================================
  const ALLY_KINDS = ['bolt', 'fan', 'nova', 'chain', 'chill', 'drain', 'guard', 'melee', 'ranged'];
  // 第118轮：三类常规功法的 CD 下限。道祖境主角 sword 间隔 0.044s，
  // 两个随行者照抄会一秒刷 90 发 —— 糊屏又拖帧。下限只在极高境界生效，
  // 低境界三类 CD 与主角完全相等（闸门按境界逐档比过）。
  const ALLY_CD_FLOOR = 0.18;
  const ALLY_VIEW_EDGE = 22;   // 可视矩形四边留白，别贴着屏幕边跑
  // 第119轮：遇险侧身。与主角「大衍挂机」共用 DODGE_DIRS / DODGE_STEP / DODGE_T /
  // DODGE_NEAR / DODGE_NEAREST 这一整套口径，只把探测中心换成随行者自己。
  // 第122轮起主角大衍挂机也复用同一套（playerAutoDir），所以主角同样不站桩、不回锚点。
  const ALLY_DODGE_R = 300;       // 与主角大衍挂机威胁半径同口径（弹幕 300px 内才算威胁）
  const ALLY_DODGE_HOLD = 0.28;   // 让开后顺着同一方向再走一小段，免得两帧一换原地抖
  // 第120轮：对 Boss / 精英怪的风筝间距。远到「还能用基础弹道打到」就好（灵宠弹道约 360px、
  // 同伴约 429px），所以取 250：留足余量不贴脸，又不至于够不着。普通怪不走这条。
  const ALLY_KITE_WANT = 250;
  const ALLY_EVAL_EVERY = 2;     // 第121轮·C档：威胁评估节流帧数（2 = ~30Hz；1 = 每帧不节流）。调试钩子 allyMoveTick 会临时置为阈值强制评估。
  // 第117轮：水墨像素特效（FX3）只认 fxpix.js PAL 里的四条六档色阶。
  // 不是新配色 —— 水墨皮下 fxpix 会再用 INK_HEX 把每一档砍回本作墨阶。
  const ALLY_PALS = ['xue', 'jin', 'qi', 'mo'];
  // 起手动作时长 = 主角 ATK_WIND + ATK_STRIKE + ATK_RECOV（0.28s）。
  // 这里不直接引用 ATK_TOTAL：那个 const 定义在渲染段，IIFE 顶层走到本行时还没初始化（TDZ）。
  // 闸门拿 __FR.atkTotal() 与这里比对，防止两处漂开。
  const ALLY_CAST_T = 0.28;
  // 沿用第280轮的弹体画法，只把数据表里的色值映射到已有的 vfx 键；
  // 环 / 粒子 / 飘字直接用色值，不改 drawBulletVfx。
  const ALLY_BOLT_VFX = {
    '#c0352a': 'blood', '#c9a6ff': 'soul', '#e8eef5': 'sword', '#4a3252': 'shasha',
    '#ffe98a': 'gold', '#bfe9ff': 'ice', '#9df0d0': 'qingmang', '#e8d9c0': 'seal'
  };
  function allySkillOf(id) { return (window.ALLY_SKILLS || {})[id] || null; }
  function allyTierAt(lv) {
    const tiers = window.ALLY_SKILL_TIERS || [];
    let t = tiers[0] || { at: 0, label: '初悟', mul: 1 };
    for (const x of tiers) { if (lv >= x.at) t = x; else break; }
    return t;
  }
  function allyTier() { return allyTierAt((save.cultivate && save.cultivate.level) || 1); }
  function allyPower(sk, lv) {
    const L = (lv == null) ? ((save.cultivate && save.cultivate.level) || 1) : lv;
    return (sk.pow || 10) * (allyTierAt(L).mul || 1);
  }
  function allyRing(x, y, rad, color, life, from) {
    // from>0 时是「往身上收」的收缩环（还魂术收魂用）；不传则照旧从内往外晕开。
    // ally:1 —— 这几圈是「自己人放招的范围」，不是选中标记，画法见 drawPart 的 ring 分支。
    G.parts.push({ ring: true, ally: 1, x, y, r: from || 8, maxr: rad, life: life || 0.36, maxlife: life || 0.36, color });
  }
  // 第122轮：套在己方身上的技能特效整体再淡一半。Jerry 连着几轮都在说「出戏」——
  // 标记、圈、法阵都淡完了，剩下飞白 / 放射 / 弯月这些特效本体还盖在同伴身上。
  // 这里用 fxDim 统一压，只作用于随行之人，主角自己的特效不吃。
  const ALLY_FX_DIM = 0.5;
  // 第117轮：飞白。原来是几粒 3px 小方块，在浅宣纸上像撒了一把纸屑；
  // 改成细长笔触（复用 drawPart 的 spark 分支，尾巴朝速度反面拖），才像墨被甩出去。
  function allySpark(x, y, color, n) {
    const k = n || 6;
    for (let i = 0; i < k; i++) {
      const a = i / k * 6.283 + Math.random() * 0.4;
      const sp = U.rand(70, 160);
      G.parts.push({
        spark: true, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        len: U.rand(8, 17), w: U.rand(1.2, 2.3),
        life: 0.34, maxlife: 0.34, color, fxDim: ALLY_FX_DIM
      });
    }
  }
  // 放射光条：主角 novaBlast 的金光爆发同款。水墨皮下 ray 会被 SC3_SOFT_RING
  // 压到 0.26 并归墨色 —— 正好是「飞白」，不是被削弱，反而是这套画风要的浓淡。
  function allyRays(x, y, rad, color, n) {
    const k = n || 12;
    for (let i = 0; i < k; i++) {
      const ang = i * 6.283 / k + U.rand(-0.07, 0.07);
      G.parts.push({ ray: true, x, y, ang, len: rad * U.rand(0.66, 0.98), life: 0.36, maxlife: 0.36, color, fxDim: ALLY_FX_DIM });
    }
  }
  // 天落雷折线：与主角 thunderStrike 同一个 drawBolt，字段一致即可，不改渲染层。
  function allyBolt(x, y, color) {
    G.parts.push({ bolt: true, x, y0: y - 200, y, life: 0.40, maxlife: 0.40, color, seed: Math.random() * 100 });
  }
  // 起手仪式：韩立每门功法都有「脚下符文 / 出手动作 / 一声清音」，随行之人此前全没有，
  // 技能像凭空冒出来的一圈环。这里补齐同一套，且只用不受 SC3_SOFT_RING 柔化的原语：
  //   spawnRune（贴地法阵，画在角色之前）、FX3 一次性像素符文、飞白笔触、tfStrike 身体曲线。
  // 不用 FX3.hold —— hold 是常驻领域法阵，浅纸下会被 draw() 压到 0.42，起手要看得见。
  function allyCastFx(ent, sk, col) {
    // 第118轮：三类常规功法出手极密，起手降级 —— 只留贴地小阵 + 三笔飞白，
    // 不叠像素符文、不响清音、不做身体起手（否则 0.18s 一重置会一直抽）。
    // 本命绝学仍走全套：脚下大阵 + 像素符文 + tfStrike 起手 + 一声清音。
    if (!sk.light) ent.skCast = ALLY_CAST_T;
    spawnRune(ent.x, ent.y, sk.light ? 14 : 22, col, 1);
    if (window.FX3 && !sk.light) {
      FX3.spawn('rune', ent.x, ent.y + 6, {
        pal: ALLY_PALS.indexOf(sk.pal) >= 0 ? sk.pal : 'qi', scale: 1.15, dim: 0.20
      });
    }
    allySpark(ent.x, ent.y - 4, col, sk.light ? 3 : 6);
    if (!sk.light) Sfx.gem();
  }
  function allyVictims(x, y, rad) {
    return allEnemies().filter(e => !e._dead && U.dist(x, y, e.x, e.y) <= rad + (e.r || 0));
  }
  function allyNearest(x, y, maxd, maxn) {
    return allEnemies().filter(e => !e._dead)
      .map(e => ({ e, d: U.dist2(x, y, e.x, e.y) }))
      .filter(o => o.d <= maxd * maxd).sort((a, b) => a.d - b.d)
      .slice(0, maxn || 3).map(o => o.e);
  }
  // 联机客机：直接伤害类要跟弹幕一样上报房主，不能本地扣权威怪的血
  function allyDamage(e, dmg) {
    if (e._remote && G.coopRole === 'client') {
      if (window.Coop) window.Coop.reportHit(e._id, dmg);
      return;
    }
    damageEnemy(e, dmg);
  }
  function castAllySkill(ent, ownerId, sk, lv) {
    if (!ent || !sk || !G.player) return null;
    const x = ent.x, y = ent.y;
    const dmg = allyPower(sk, lv);
    const col = sk.vfx || '#ffe98a';
    const pal = ALLY_PALS.indexOf(sk.pal) >= 0 ? sk.pal : 'qi';
    const kind = ALLY_KINDS.indexOf(sk.kind) >= 0 ? sk.kind : 'bolt';
    let hit = 0, shots = 0;

    // 第117轮：六招共用的起手仪式 —— 脚下法阵 + 水墨像素符文 + 出手动作 + 飞白，
    // 全是主角功法用过的、且不受 SC3_SOFT_RING 柔化的原语。伤害口径一个字没动。
    allyCastFx(ent, sk, col);

    if (kind === 'bolt') {
      const t = nearestEnemyFrom(x, y, 520);
      const a = t ? Math.atan2(t.y - y, t.x - x) : ((G.player.dir || 1) >= 0 ? 0 : Math.PI);
      // 身前一道弯月：fireActive 剑系同款。以前只有弹飞出去，看不出「谁挥的」。
      spawnSlash(x + Math.cos(a) * 14, y - 5 + Math.sin(a) * 14, a, col, 28, 2.0, ALLY_FX_DIM);
      if (window.FX3) FX3.spawn('crit', x, y - 4, { pal, scale: 0.9, dim: ALLY_FX_DIM });
      G.bullets.push({
        x, y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, r: 8,
        dmg, life: 1.5, pierce: sk.pierce || 3, hit: new Set(), home: true,
        ally: true, owner: ownerId, vfx: ALLY_BOLT_VFX[col] || 'sword'
      });
      shots = 1; allySpark(x, y, col, 5); Sfx.shoot();
    } else if (kind === 'fan') {
      const t = nearestEnemyFrom(x, y, 520);
      const base = t ? Math.atan2(t.y - y, t.x - x) : 0;
      const n = sk.count || 3, spread = 0.72;
      // 三层错开的半月弧，先把「扇」这个形画出来，弹才有出处
      for (let j = 0; j < 3; j++) spawnSlash(x, y - 4, base, col, 26 + j * 10, 1.7 - j * 0.24, ALLY_FX_DIM);
      if (window.FX3) FX3.spawn('poof', x, y, { pal, dim: ALLY_FX_DIM });
      for (let i = 0; i < n; i++) {
        const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
        G.bullets.push({
          x, y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, r: 6,
          dmg: dmg / Math.max(1, n * 0.55), life: 1.3, pierce: 1, hit: new Set(),
          home: true, ally: true, owner: ownerId, vfx: ALLY_BOLT_VFX[col] || 'sword'
        });
      }
      shots = n; Sfx.shoot();
    } else if (kind === 'nova') {
      const rad = sk.rad || 96;
      allyRing(x, y, rad, col, 0.42);
      allyRing(x, y, rad * 0.62, col, 0.32);       // 双环：外晕 + 内核，和 novaBlast 一个层次
      allyRays(x, y, rad, col, 12);                 // 12 道飞白放射
      allySpark(x, y, col, 12);
      if (window.FX3) FX3.spawn('nova', x, y, { pal, dim: ALLY_FX_DIM });
      G.shake = Math.max(G.shake, 3);              // 只给一点落笔的顿感，比主角 Boss 技（10+）轻得多
      for (const e of allyVictims(x, y, rad)) { allyDamage(e, dmg); hit++; }
      Sfx.nova();
    } else if (kind === 'chain') {
      const list = allyNearest(x, y, 520, sk.count || 3);
      let k = 1;
      for (const e of list) {
        allyBolt(e.x, e.y, col);                   // 自天而降的折线，thunderStrike 同款画法
        spawnWeb(e.x, e.y, 26 + k * 6, col, false, 1);      // 落点雷网 / 神念网
        allyRing(e.x, e.y, 30 + k * 6, col, 0.3);
        spawnHit(e.x, e.y, col);
        allyDamage(e, dmg * Math.pow(0.82, k - 1));
        hit++; k++;
      }
      if (list.length) {
        if (window.FX3) FX3.spawn('rune', list[0].x, list[0].y + 6, { pal, dim: 0.20 });
        Sfx.nova();
      }
    } else if (kind === 'chill') {
      const rad = sk.rad || 96;
      allyRing(x, y, rad, col, 0.45);
      allyRing(x, y, rad * 0.7, col, 0.34);
      // 蛛网 / 冰纹：三道交错细线网，正好是「白液出口成网」「寒气封住」的字面画法
      for (let i = 0; i < 3; i++) spawnWeb(x, y, rad * (0.5 + i * 0.22), col, i === 0, 1);
      allySpark(x, y, col, 10);
      if (window.FX3) FX3.spawn('rune', x, y + 6, { pal, dim: 0.20 });
      for (const e of allyVictims(x, y, rad)) {
        allyDamage(e, dmg);
        if (sk.stun) e.stunT = Math.max(e.stunT || 0, sk.stun);
        hit++;
      }
      Sfx.nova();
    } else if (kind === 'drain') {
      const rad = sk.rad || 92;
      allyRing(x, y, rad, col, 0.42);
      allyRing(x, y, 8, col, 0.46, rad * 0.9);    // 收缩环：墨往身上收，读作「把生气收回来」
      spawnRune(x, y, rad * 0.42, col, 1);            // 第二层贴地阵，与起手那圈套成双环
      if (window.FX3) FX3.spawn('pickup', x, y, { pal, dim: ALLY_FX_DIM });
      let total = 0;
      for (const e of allyVictims(x, y, rad)) { allyDamage(e, dmg); total += dmg; hit++; }
      if (total > 0 && G.player.hp > 0 && sk.leech) {
        G.player.hp = Math.min(G.player.maxhp, G.player.hp + total * dmgMul() * sk.leech);
      }
      Sfx.buff();
    // ---- 第118轮：三类常规功法。复用上面同一套水墨原语，但不播大音效、不飘印蜕，
    //      免得密集出手把屏幕糊满；本命绝学仍是节奏上的重音。 ----
    } else if (kind === 'guard') {
      ent.guardT = ALLY_GUARD_DUR;
      allyRing(x, y, 46, col, 0.5);
      allyRing(x, y, 30, col, 0.42, 46);        // 往身上收：罩子合拢
      spawnRune(x, y, 34, col, 1);                 // 第二层贴地阵，与起手那圈套成双环
      allySpark(x, y, col, 6);
      if (window.FX3) FX3.spawn('rune', x, y + 6, { pal: pal, scale: 0.8, dim: 0.20 });
    } else if (kind === 'melee') {
      const rad = sk.rad || 54;
      const t = nearestEnemyFrom(x, y, 260);
      const a = t ? Math.atan2(t.y - y, t.x - x) : 0;
      spawnSlash(x + Math.cos(a) * 10, y - 4, a, col, 22, 1.7, ALLY_FX_DIM);
      spawnSlash(x + Math.cos(a) * 16, y - 6, a, col, 30, 1.3, ALLY_FX_DIM);
      allyRing(x, y, rad * 0.72, col, 0.28);
      allySpark(x, y, col, 5);
      for (const e of allyVictims(x, y, rad)) { allyDamage(e, dmg); hit++; }
    } else if (kind === 'ranged') {
      const t = nearestEnemyFrom(x, y, 520);
      const base = t ? Math.atan2(t.y - y, t.x - x) : 0;
      const n = sk.count || 2, spread = 0.32;
      spawnSlash(x + Math.cos(base) * 14, y - 4, base, col, 24, 1.7, ALLY_FX_DIM);
      for (let i = 0; i < n; i++) {
        const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
        G.bullets.push({
          x: x, y: y, vx: Math.cos(a) * 350, vy: Math.sin(a) * 350, r: 5,
          dmg: dmg / Math.max(1, n * 0.72), life: 1.3, pierce: 1, hit: new Set(),
          home: true, ally: true, owner: ownerId, vfx: ALLY_BOLT_VFX[col] || 'sword'
        });
      }
      shots = n;
    }
    // 技能名改成朱砂印蜕：淡朱砂方底 + 纸白字 + 细印边，与第115轮增益小方印同一语汇。
    // 只这一处传 seal，其余飘字（伤害 / 拾取 / 提示）逐字节保持原样。
    // 抬到 y-50：实拍里 y-26 正好和伤害飘字同一片，朱砂印被压得读不清。
    if (!sk.light) spawnText(x, y - 50, sk.name, save.skin === 'guigu' ? '#6b2a20' : col, 14, { seal: true });
    return { name: sk.name, kind, dmg: +dmg.toFixed(2), shots, hit, cd: sk.cd, light: !!sk.light };
  }
  // 独立于普攻的冷却。普攻那两处 early return 不能挡住技能计时。
  function tickAllySkill(ent, ownerId, dt) {
    const sk = allySkillOf(ownerId);
    if (!sk) return;
    if (ent.skCd == null) ent.skCd = (sk.cd || 8) * 0.5 * bondCdMul(ownerId);   // 进图先蓄半程，别一开打就齐放
    ent.skCd -= dt;
    if (ent.skCd > 0) return;
    if (!nearestEnemyFrom(ent.x, ent.y, 520)) { ent.skCd = 0.3; return; }
    castAllySkill(ent, ownerId, sk);
    ent.skCd = (sk.cd || 8) * bondCdMul(ownerId);
  }

  // ==========================================================================
  // 第118轮 · 三类功法 + 视野内自由行动
  // --------------------------------------------------------------------------
  // CD 口径：game.js:1339 主角那行是 skillAtk.cd(a2, lv) * hasteMul() * atkMul()。
  // 这里读 skills.js 里「对应那一类功法」的真实 atk 配置，乘同两个乘数 ——
  // 韩立境界涨 → G.realm.atk 涨 → atkMul() 降 → 随行者出手跟着变快。
  // 不另造等级曲线，也不碰本命绝学的 CD（它仍是隔一阵才来的重音）。
  // ==========================================================================
  function allyArtCd(kind) {
    const art = (window.ALLY_ARTS || {})[kind];
    const id = art ? art.cdKey : 'sword';
    const s = window.skillById ? window.skillById(id) : null;
    const a = (s && s.atk) ? s.atk : { cd: 0.85 };
    const lv = (G.player && G.player.skills && G.player.skills[id]) || 1;
    // 近身领域没有 cd，它的节奏是 cdHit（对同一敌人的命中间隔）
    const base = kind === 'melee' ? (a.cdHit || 0.5)
      : (window.skillAtk ? window.skillAtk.cd(a, lv) : 1);
    return Math.max(ALLY_CD_FLOOR, base * hasteMul() * atkMul());
  }
  // 第119轮：眼前这几秒真会撞上来的东西。灵宠/同伴与主角大衍挂机共用同一套威胁口径
  // （来源、权重、最近条数截断一致），只是探测中心换成各自自己（r 更小），并额外跳过已死的怪。
  // 一处刻意的不同：贴身怪的预警圈比主角收得紧、权重减半。主角大衍挂机自由 AI 也不怕被推开，
  // 近身型随行者却要贴到 30px 才能出手；照抄主角那圈会把自己的目标一直推远。
  function allyThreats(e) {
    // 第121轮·C档：每灵宠私有威胁数组 e._threats（首次 new 一次后复用，零每帧分配），
    // 隔离多灵宠的同时避免共享 _thr 被互相覆盖。
    let out = e._threats;
    if (!out) { out = []; e._threats = out; }
    out.length = 0;
    const R2 = ALLY_DODGE_R * ALLY_DODGE_R;
    for (const b of (G.ebullets || [])) {
      const dx = b.x - e.x, dy = b.y - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > R2) continue;
      out.push({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: (b.r || 6) + e.r + 10, w: 1, d2, dcol: b.dcol || '' });
    }
    for (const en of (G.enemies || [])) {
      if (en._dead) continue;
      const dx = en.x - e.x, dy = en.y - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > DODGE_NEAR * DODGE_NEAR) continue;
      const dd = Math.sqrt(d2) || 1;
      out.push({
        x: en.x, y: en.y,
        vx: -dx / dd * (en.spd || 0), vy: -dy / dd * (en.spd || 0),
        r: en.r + e.r + 4, w: 0.32, d2
      });
    }
    if (out.length > DODGE_NEAREST) {
      out.sort((a, b) => a.d2 - b.d2);
      out.length = DODGE_NEAREST;
    }
    const bs = G.boss;
    if (bs && G.bossActive) {
      const dash = (bs.dashing || 0) > 0;
      out.push({
        x: bs.x, y: bs.y,
        vx: dash ? Math.cos(bs.dashAng || 0) * bs.spd * 4.4 : 0,
        vy: dash ? Math.sin(bs.dashAng || 0) * bs.spd * 4.4 : 0,
        r: bs.r + e.r + 16, w: 1.2
      });
    }
    return out;
  }
  // 这一帧该往哪让（单位向量）；null = 不必让。
  // 评分与主角大衍挂机 playerAutoDir() 同口径：三个时间点 DODGE_T、试 DODGE_DIRS 个方向、
  // 上一帧方向的 0.08 惯性、改善不足 0.02 就站住。主角那套 autoAnchor 归位拉力已删。
  function allyDodgeDir(e, th) {
    if (!th || !th.length) return null;
    const sp = (G.player && G.player.spd ? G.player.spd : 130) * 0.92;  // 与 allyMove 同速
    const step = sp * DODGE_STEP;
    const score = (qx, qy) => {
      let s = 0;
      for (let k = 0; k < DODGE_T.length; k++) {
        const t = DODGE_T[k];
        for (let i = 0; i < th.length; i++) {
          const z = th[i];
          const ddx = z.x + z.vx * t - qx, ddy = z.y + z.vy * t - qy;
          const d = Math.hypot(ddx, ddy);
          if (d >= z.r) continue;
          const k2 = 1 - d / z.r;
          s += k2 * k2 * z.w;
        }
      }
      return s;   // 没有 anchor 项 —— 这就是「不站桩」
    };
    const stay = score(e.x, e.y);
    const prev = e.dodgePrev;
    let best = stay, bx = 0, by = 0;
    for (let i = 0; i < DODGE_DIRS; i++) {
      const a = i / DODGE_DIRS * Math.PI * 2;
      const ux = Math.cos(a), uy = Math.sin(a);
      let s = score(e.x + ux * step, e.y + uy * step);
      if (prev) s += (1 - (ux * prev.x + uy * prev.y)) * 0.08;
      if (s < best - 0.02) { best = s; bx = ux; by = uy; }
    }
    if (!bx && !by) return null;   // 被围住了：无处可让，按原来的打法继续
    return { x: bx, y: by };
  }
  // 起步那一瞬留一缕淡墨，不每帧刷。poof 是 fxpix 原语，水墨皮下不会被 SC3_SOFT_RING 压成灰环。
  function allyDodgeFx(e) {
    if (e.dodgeFx > 0) return;
    e.dodgeFx = 0.32;
    e.dodgeFrom = { x: e.x, y: e.y };
    if (window.FX3) FX3.spawn('poof', e.x, e.y, { pal: 'qi' });
  }

  // 可视范围 = G.cam 起的 W×H 矩形（照 inView() 口径，兼容镜头滞后与倒地镜头）。
  // 随行者只在这个矩形里跑，不会贴着韩立，也绝不跑到屏幕外面去。
  function allyClampView(e) {
    e.x = U.clamp(e.x, G.cam.x + ALLY_VIEW_EDGE, G.cam.x + W - ALLY_VIEW_EDGE);
    e.y = U.clamp(e.y, G.cam.y + ALLY_VIEW_EDGE, G.cam.y + H - ALLY_VIEW_EDGE);
  }
  function allyTarget(e, maxd) {
    let best = null, bd = maxd * maxd;
    const x0 = G.cam.x - 6, x1 = G.cam.x + W + 6, y0 = G.cam.y - 6, y1 = G.cam.y + H + 6;
    for (const en of allEnemies()) {
      if (en._dead) continue;
      if (en.x < x0 || en.x > x1 || en.y < y0 || en.y > y1) continue;  // 只打看得见的
      const d = U.dist2(e.x, e.y, en.x, en.y);
      if (d < bd) { bd = d; best = en; }
    }
    return best;
  }
  // 性子（P2-5）：困 / 补 这两类要「护着韩立」而不是「自己打自己的」，
  // 所以挑目标的尺子不一样 —— 量的是**离韩立多近**，不是离自己多近。
  // 攻 照旧用 allyTarget（最近的那只）；找不到就退回同一把尺子，别让它站着不动。
  function allyRoleOf(id) { return (window.allyRoleOf ? window.allyRoleOf(id).role : '攻'); }
  function allyTargetForPlayer(e, maxd) {
    if (!G.player) return allyTarget(e, maxd);
    const px = G.player.x, py = G.player.y;
    let best = null, bd = 1e9;
    for (const en of allEnemies()) {
      if (en._dead) continue;
      if (U.dist(e.x, e.y, en.x, en.y) > maxd) continue;
      const d = U.dist2(px, py, en.x, en.y);
      if (d < bd) { bd = d; best = en; }
    }
    return best || allyTarget(e, maxd);
  }
  // 守：韩立血不满一半、且有东西贴到他三百步内 —— 插到两者中间。
  // 只有「守」走这条，且是有条件触发，所以常态走位一点没变（闸门逐帧比过）。
  function allyGuardSpot(e) {
    if (!G.player || G.player.hp > G.player.maxhp * 0.55) return null;
    const t = nearestEnemyFrom(G.player.x, G.player.y, 300);
    if (!t) return null;
    const a = Math.atan2(t.y - G.player.y, t.x - G.player.x);
    if (U.dist(e.x, e.y, G.player.x, G.player.y) > 240) return null;   // 离太远就先赶路，别瞬移
    return { x: G.player.x + Math.cos(a) * 46, y: G.player.y + Math.sin(a) * 46, t: t };
  }
  // 自主移动：近身型追到贴脸，拉开型保持一段距离；没敌人时在视野里绕着游走。
  // 第119轮：遇攻击 / 碰撞先侧身让半步 —— 用韩立开大衍挂机那套「预测三个时间点、
  // 试十二个方向、挑最不疼的一条」，但没有 autoAnchor：让开之后立刻回到下面的自由 AI，
  // 所以依旧不站桩、不绕着韩立、不出可视范围，三类功法也照常各自走 CD。
  function allyMove(e, dt, mode, ownerId) {
    const role = allyRoleOf(ownerId);
    if (e.dodgeFx > 0) e.dodgeFx = Math.max(0, e.dodgeFx - dt);

    // 第121轮·C档性能：威胁评估（扫描弹幕+评分）节流到 ~30Hz（每 ALLY_EVAL_EVERY 帧算一次），
    // 移动/插值仍每帧 60Hz。dodging 锁定期间方向由 dodgePrev 维持，跳过整段评估扫描更省。
    if (e._thrEvery == null) e._thrEvery = 0;
    e._thrEvery++;
    if (!e.dodging && e._thrEvery >= ALLY_EVAL_EVERY) {
      e._thrEvery = 0;
      e._threats = allyThreats(e);
      e.dodgeThreats = e._threats.length;
      const dv = allyDodgeDir(e, e._threats);
      if (dv) {
        if (!e.dodging) allyDodgeFx(e);
        e.dodgePrev = dv; e.dodgeT = ALLY_DODGE_HOLD; e.dodging = true;
      }
    } else if (!e.dodging) {
      e.dodgeThreats = e._threats ? e._threats.length : 0;
    }

    // dodging 状态每帧推进（沿用 dodgePrev 方向），移动插值每帧做
    if (e.dodging) {
      e.dodgeT = Math.max(0, e.dodgeT - dt);
      e.dodging = e.dodgeT > 0 && !!e.dodgePrev;
    } else {
      e.dodgePrev = null;
    }

    const spd = (G.player && G.player.spd ? G.player.spd : 130) * 0.92;
    let ux = 0, uy = 0, mv = 0;
    if (e.dodging) {
      // 第121轮·C档：dodging 锁定期间方向由 dodgePrev 维持（节流下 dodging 时不重算 dv），直接用 dodgePrev。
      const d = e.dodgePrev || { x: 0, y: 1 };
      ux = d.x; uy = d.y;
      mv = spd * dt;
      e.dir = ux >= 0 ? 1 : -1;
    } else {
      // 守：主人血薄且有人贴上来 —— 先插过去，这一帧不按「打最近那只」走。
      const gs = (role === '守') ? allyGuardSpot(e) : null;
      // 困 / 补：挑**离韩立最近**的那只（解围），不是离自己最近的。
      const t = gs ? gs.t : ((role === '困' || role === '补') ? allyTargetForPlayer(e, 460) : allyTarget(e, 460));
      let tx, ty;
      if (gs) {
        e.kiting = false;
        tx = gs.x; ty = gs.y;
        e.dir = (gs.t.x >= e.x) ? 1 : -1;
      } else if (t) {
        const d = U.dist(e.x, e.y, t.x, t.y) || 1;
        const ang = Math.atan2(t.y - e.y, t.x - e.x);
        // 第120轮：目标是 Boss 或精英怪时，绝不贴脸 —— 拉到「能打到的最远间距」慢慢磨，
        // 普通怪才走原来的近身 / 拉开口径。这样遇 Boss/精英就风筝、遇杂兵照旧，
        // 遇险侧身那一套（allyDodgeDir）完全不动，被攻击时优先躲、躲完继续风筝。
        const big = (t === G.boss) || (!!t.elite);
        e.kiting = big;
        let want, k;
        if (big) {
          want = ALLY_KITE_WANT;
          // 落点带卡在 want 附近：比 ap 远才靠近，比 bf 近就后撤，落到 ap 处停住。
          const ap = ALLY_KITE_WANT * 1.12, bf = ALLY_KITE_WANT * 0.8;
          k = d > ap ? 1 : (d < bf ? -0.85 : 0);
        } else {
          want = mode === 'melee' ? 30 : 132;
          k = mode === 'melee'
            ? (d > want ? 1 : (d < want * 0.7 ? -0.6 : 0))
            : (d > want * 1.25 ? 1 : (d < want * 0.75 ? -0.8 : 0));
        }
        tx = e.x + Math.cos(ang) * 120 * k;
        ty = e.y + Math.sin(ang) * 120 * k;
        e.dir = Math.cos(ang) >= 0 ? 1 : -1;
      } else {
        e.kiting = false;
        e.roam = (e.roam || 0) + dt * 0.6;
        // 补 / 守 本来就该贴着人走：没怪时绕的圈小一半，一有动静够得着。
        // 攻 仍是原来那一圈（130 × 100），一点没动。
        const near = (role === '补' || role === '守');
        tx = G.player.x + Math.cos(e.roam) * (near ? 62 : 130);
        ty = G.player.y + Math.sin(e.roam * 0.8) * (near ? 48 : 100);
      }
      const dx = tx - e.x, dy = ty - e.y, dd = Math.hypot(dx, dy) || 1;
      ux = dx / dd; uy = dy / dd;
      mv = Math.min(dd, spd * dt);
    }
    e.moving = mv > 0.6;
    if (e.moving) {
      e.x += ux * mv; e.y += uy * mv;
      e.gait = (e.gait || 0) + dt * 9.5;
    }
    allyClampView(e);
  }
  function castAllyArt(ent, ownerId, art) {
    const sk = {
      name: art.tag, kind: art.skKind, pow: art.pow, rad: art.rad, count: art.count,
      vfx: art.vfx, pal: art.pal, light: true
    };
    return castAllySkill(ent, ownerId, sk);
  }
  function tickAllyArts(ent, ownerId, dt) {
    if (ent.dead || !G.player) return;
    if (!ent.artCd) ent.artCd = { guard: 0.5, melee: 0.9, ranged: 1.3 };
    for (const kind of (window.ALLY_ART_KINDS || ['guard', 'melee', 'ranged'])) {
      ent.artCd[kind] -= dt;
      if (ent.artCd[kind] > 0) continue;
      const art = window.allyArtOf(ownerId, kind);
      if (!art) { ent.artCd[kind] = 1; continue; }
      const t = allyTarget(ent, 520);
      if (!t) { ent.artCd[kind] = 0.25; continue; }
      // 近身功法要真的贴到怪才放，否则原地挥空不好看
      if (kind === 'melee' && U.dist(ent.x, ent.y, t.x, t.y) > (art.rad || 54) + 26) {
        ent.artCd[kind] = 0.18; continue;
      }
      // 弹幕已经很密时先缓一手，别把 G.bullets 撑爆（主角后期也在连发）
      if (G.bullets.length > 260) { ent.artCd[kind] = 0.2; continue; }
      castAllyArt(ent, ownerId, art);
      ent.artCd[kind] = allyArtCd(kind);
    }
  }

  function updatePet(dt) {
    if (!G.pet || !G.player) return;
    const def = petDef(); if (!def) return;
    const pt = G.pet;
    pt.bob = (pt.bob || 0) + dt;
    if (pt.dead) return;                        // 第118轮：殒了就不动、不出手，等复活
    // 第118轮：可视范围内自己找怪，不再围着韩立。本命是范围类的偏贴身，弹道类的偏拉开。
    const mode = (window.allyArtOf(def.id, 'melee') || {}).mode || 'ranged';
    allyMove(pt, dt, mode, def.id);
    if (G.state !== 'play') return;
    tickAllySkill(pt, def.id, dt);   // 第116轮：本命绝学独立冷却
    tickAllyArts(pt, def.id, dt);    // 第118轮：护体 / 近身 / 远击三条独立冷却
    pt.cd -= dt;
    if (pt.cd > 0) return;
    const t = allyTarget(pt, 430);
    if (!t) { pt.cd = 0.25; return; }
    const a = Math.atan2(t.y - pt.y, t.x - pt.x);
    // 灵宠出手比主人轻，胜在不停
    const dmg = (G.realm.dmg * 70 + 10) * (def.dmg || 0.55);
    G.bullets.push({
      x: pt.x, y: pt.y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
      r: 5, dmg: dmg, life: 1.2, pierce: 1, hit: new Set(), home: true, pet: true
    });
    pt.cd = (def.rate || 1.1) * petRateMul(def.id);
  }

  // ==========================================================================
  // 灵兽袋 · 灵宠喂养（第四部）
  // 灵宠不再只是一个 id：路上捡的卵孵出来，先养进灵兽袋的禁制空间，喂食长阶。
  // ==========================================================================
  const PET_BAGS = ['bag_ling', 'bag_ling2', 'ring_ling'];
  const FEED_SEC = 20, FEED_XP = 12, FEED_STONE = 4;

  // 老存档的 pets 是 id 字符串数组，统一成 { id, lv, xp }
  function normalizePets() {
    if (!Array.isArray(save.pets)) save.pets = [];
    save.pets = save.pets.filter(Boolean).map(x => (typeof x === 'string') ? { id: x, lv: 1, xp: 0 } : x);
    for (const e of save.pets) { if (typeof e !== 'object') continue; if (!e.lv) e.lv = 1; if (!e.xp) e.xp = 0; }
  }
  function petEntry(id) { if (!Array.isArray(save.pets)) return null; return save.pets.find(x => x && x.id === id) || null; }
  function petDefOf(id) { return (window.PETS || []).find(x => x.id === id) || null; }
  function petCap() {
    let cap = 1;                                   // 没袋子的时候，怀里只揣得下一只
    for (const bid of PET_BAGS) {
      if ((save.inventory[bid] || 0) <= 0) continue;
      const it = Items.get(bid);
      if (it && it.petCap) cap = Math.max(cap, it.petCap);
    }
    return cap;
  }
  function petBagName() {
    for (let i = PET_BAGS.length - 1; i >= 0; i--) {
      if ((save.inventory[PET_BAGS[i]] || 0) > 0) { const it = Items.get(PET_BAGS[i]); if (it) return it.name; }
    }
    return null;
  }
  function petLv(id) { const e = petEntry(id); return e ? (e.lv || 1) : 1; }
  function petXpNeed(lv) { return Math.floor(24 + (lv - 1) * 16); }
  function petDmgMul(id) { return 1 + 0.07 * (petLv(id) - 1); }
  function petRateMul(id) { return 1 / (1 + 0.03 * (petLv(id) - 1)); }
  function petRoom() { normalizePets(); return Math.max(0, petCap() - (save.pets || []).length); }

  // 储物袋里待孵的卵（灵兽袋满时不白丢，先收着，腾出地方再孵）
  function eggRows() {
    const out = [];
    for (const id of Object.keys(save.inventory || {})) {
      if ((save.inventory[id] || 0) <= 0) continue;
      const it = Items.get(id);
      if (!it || !it.hatch) continue;
      out.push({ id: id, name: it.name, icon: it.icon, n: save.inventory[id], to: it.hatch });
    }
    return out;
  }
  // 孵一枚卵：成则入袋，装不下 applyItem 会自己把卵还回来
  function hatchEgg(itemId) {
    const it = Items.get(itemId);
    if (!it || !it.hatch) return 'nope';
    if ((save.inventory[itemId] || 0) <= 0) return 'none';
    save.inventory[itemId]--;
    if (save.inventory[itemId] <= 0) delete save.inventory[itemId];
    if (save.totalItems > 0) save.totalItems--;
    applyItem(it);
    writeSave();
    if (G.state === 'cave') renderCave(); else if (G.state === 'shop') renderShop();
    return (save.inventory[itemId] || 0) > 0 ? 'kept' : 'hatched';
  }

  // 收一只灵宠：装不下就收不了（得先放生一只）
  function addPet(id) {
    normalizePets();
    if (!petDefOf(id)) return 'nope';
    if (petEntry(id)) return 'dup';
    if (save.pets.length >= petCap()) return 'full';
    save.pets.push({ id: id, lv: 1, xp: 0 });
    writeSave();
    return 'ok';
  }
  // 放生（批次 9）：账本要结转，不能凭空消失。养熟的这段时间是有成本的 ——
  // 放走之后重获一只新的，从「初识」重新养起，CD / 回生那些好处都归零。
  // 但也不做生硬抹除：把那本账搬进「故交册」，静修页看得见，算个念想。
  // 返回结转出去的账（供 UI 念告别词）；没有账则返回 null。
  function releasePet(id) {
    normalizePets();
    const i = save.pets.findIndex(x => x && x.id === id);
    if (i < 0) return null;
    const b = bondOf(id);
    let gone = null;
    if (b.n > 0) {   // 真同行过才进故交册 —— 从没带出门的，走了就走了，不占地方
      if (!save.togetherGone || typeof save.togetherGone !== 'object') save.togetherGone = {};
      gone = {
        id: id, n: b.n, down: b.down, map: b.map, year: b.year,
        goneAt: Math.floor(curYear()), goneTs: Date.now()
      };
      save.togetherGone[id] = gone;
    }
    if (save.together) delete save.together[id];
    // 人都不在了，殒落 / 欠费那两笔旧账也一并清掉，免得重获一只新的还挂着「已殒」
    if (save.allyDead) delete save.allyDead[id];
    if (save.allyOwe) delete save.allyOwe[id];
    if (G._releaseArm && G._releaseArm.id === id) G._releaseArm = null;
    save.pets.splice(i, 1);
    if (save.pet === id) { save.pet = null; G.pet = null; }
    for (let k = 0; k < 3; k++) { const s = quickSlot(k); if (s && s.kind === 'pet' && s.id === id) setQuick(k, null, null); }
    writeSave();
    return gone;
  }
  // 两段式放生（批次 9）：有交情的，第一次按只上膛、第二次按才真放 —— 防手滑抹掉养熟的账。
  // 没交情（从没带出门）的一按就放，不为难人。状态挂在 G 上，不入存档，换页/重进自然失效。
  const RELEASE_ARM_MS = 3000;
  function requestRelease(id) {
    const b = bondOf(id);
    const now = Date.now();
    if (b.n > 0 && !(G._releaseArm && G._releaseArm.id === id && now - G._releaseArm.t < RELEASE_ARM_MS)) {
      G._releaseArm = { id: id, t: now };
      return { armed: true, bond: b };
    }
    G._releaseArm = null;
    const gone = releasePet(id);
    return { armed: false, gone: gone, bond: b };
  }
  function petGainXp(id, v) {
    const e = petEntry(id); if (!e) return;
    e.xp = (e.xp || 0) + v;
    let need = petXpNeed(e.lv), up = false;
    let guard = 0;
    while (e.xp >= need && guard++ < 50) { e.xp -= need; e.lv = (e.lv || 1) + 1; need = petXpNeed(e.lv); up = true; }
    if (up) { writeSave(); const d = petDefOf(id); bsubNote((d ? d.name : '灵宠') + ' 长进 · 第 ' + e.lv + ' 阶'); }
  }

  // 挂机喂养：一段时辰喂一颗饲灵丸（没有就折成灵石）。开着就不用守着。
  function tickPetFeed(dt) {
    if (!save.petFeed || !save.petFeed.on) return;
    if (G.state !== 'play' && G.state !== 'down') return;
    save.petFeed.t = (save.petFeed.t || 0) + dt;
    if (save.petFeed.t < FEED_SEC) return;
    save.petFeed.t = 0;
    normalizePets();
    let fed = 0, starved = 0;
    for (const e of save.pets) {
      if ((save.inventory['m_siling'] || 0) > 0) {
        save.inventory['m_siling']--;
        if (save.inventory['m_siling'] <= 0) delete save.inventory['m_siling'];
        petGainXp(e.id, FEED_XP); fed++;
      } else if ((save.stones || 0) >= FEED_STONE) {
        save.stones -= FEED_STONE;
        petGainXp(e.id, Math.floor(FEED_XP * 0.6)); fed++;
      } else starved++;
    }
    if (fed && G.state === 'play' && G.player) spawnText(G.player.x, G.player.y - 44, '灵兽进食 ×' + fed, '#9ad8ff', 12);
    if (starved && G.state === 'play') bsubNote('饲灵丸没了 · 灵兽饿着');
    if (fed) { writeSave(); refreshTitle(); }
  }

  // ==========================================================================
  // 同伴：按剧情出现的人，跟在身边一起打（第四部）
  // ==========================================================================
  function mateDef() { return (window.MATES || []).find(m => m.id === save.mate) || null; }
  function hasMate(id) { return (save.mates || []).indexOf(id) >= 0; }
  function addMate(id) {
    if (!save.mates) save.mates = [];
    if (save.mates.indexOf(id) < 0) { save.mates.push(id); writeSave(); return 'ok'; }
    return 'dup';
  }
  function setMate(id) {
    if (id && !hasMate(id)) return;
    save.mate = (save.mate === id) ? null : id;
    G.mate = save.mate ? makeAlly(save.mate, G.player ? G.player.x - 34 : 0, G.player ? G.player.y + 12 : 0) : null;
    // 同伴特性走装备加成那一路：换人就要重算，否则上限和减伤还挂在上一个人身上
    if (G.player) { G.gear = gearBonus(); recalcMaxhp(true); }
    const d = mateDef();
    if (save.mate) { notify('同伴同行 · ' + (d ? d.name : id)); Sfx.buff(); }
    else { notify('同伴暂别'); Sfx.warn(); }
    writeSave();
    renderCave();
  }
  function updateMate(dt) {
    if (!G.mate || !G.player) return;
    const def = mateDef(); if (!def || def.id !== G.mate.id) return;
    const mt = G.mate;
    mt.bob = (mt.bob || 0) + dt;
    if (mt.dead) return;                        // 第118轮：与灵宠同一套殒落 / 复活
    const mode = (window.allyArtOf(def.id, 'melee') || {}).mode || 'ranged';
    allyMove(mt, dt, mode, def.id);
    if (G.state !== 'play') return;
    tickAllySkill(mt, def.id, dt);   // 第116轮：同伴与灵宠同一套技能冷却
    tickAllyArts(mt, def.id, dt);    // 第118轮：三类功法
    mt.cd -= dt;
    if (mt.cd > 0) return;
    const t = allyTarget(mt, 470);
    if (!t) { mt.cd = 0.3; return; }
    const a = Math.atan2(t.y - mt.y, t.x - mt.x);
    // 同伴比灵宠重得多，出手慢一拍
    const dmg = (G.realm.dmg * 90 + 16) * (def.dmg || 0.6);
    G.bullets.push({
      x: mt.x, y: mt.y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330,
      r: 6, dmg: dmg, life: 1.3, pierce: 1, hit: new Set(), home: true, mate: true
    });
    mt.cd = def.rate || 1.1;
  }

  // ==========================================================================
  // 境界突破：不是刷满经验就能过（第四部）
  // 大境界卡一道门：丹药 + 材料 + 灵石 + 剧情节点，四样齐备才破得开。
  // ==========================================================================
  function breakReqFor(nextLv) {
    for (const b of (window.BREAKTHROUGH || [])) if (b.lv === nextLv) return b;
    return null;
  }
  // 当前境界之上、最近的一道「大境界门」：用于瓶颈时按原著提示进阶之法
  function nextBreakGate(lv) {
    let best = null;
    for (const b of (window.BREAKTHROUGH || [])) {
      if (b.lv > lv && (!best || b.lv < best.lv)) best = b;
    }
    return best;
  }
  // 去掉原著引文页码，让进阶提示干净一点（仍保留方法要点）
  function stripCite(s) {
    return (s || '').replace(/（V[^）]*）/g, '').replace(/\(V[^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim();
  }
  // 修为是否已达「下一道门的前一层」（当前境界巅峰）：筑基需炼气期十三层(35)、结丹需筑基后期(55)…
  function breakLevelOk(b) { return !b || (save.cultivate.level || 1) >= ((b.lv || 0) - 1); }
  function breakMissing(b) {
    if (!b) return [];
    const miss = [];
    // 修为门槛：须达当前境界巅峰（即下一道门的前一层），否则即便破境之物齐了也冲不动
    const needLv = (b.lv || 0) - 1;
    if ((save.cultivate.level || 1) < needLv) miss.push({ kind: 'level', name: b.from, need: needLv, have: save.cultivate.level || 1 });
    for (const it of (b.items || [])) {
      const have = save.inventory[it[0]] || 0;
      if (have < it[1]) miss.push({ kind: 'item', id: it[0], need: it[1], have: have });
    }
    // needs：一次性的硬门槛（虚天殿独有之类的至宝），不参与「押丹」算把握
    for (const it of (b.needs || [])) {
      const have = save.inventory[it[0]] || 0;
      if (have < it[1]) miss.push({ kind: 'need', id: it[0], need: it[1], have: have });
    }
    for (const mt of (b.mats || [])) {
      const have = save.inventory[mt[0]] || 0;
      if (have < mt[1]) miss.push({ kind: 'mat', id: mt[0], need: mt[1], have: have });
    }
    const st = b.stones || 0;
    if ((save.stones || 0) < st) miss.push({ kind: 'stone', need: st, have: save.stones || 0 });
    for (const s of (b.story || [])) {
      // 破境剧情图自身不算「前置」：这道门就落在它里面，没打通它当然没 cleared。
      // 只要这张图已经解锁（人进得去），就不该被算成「还差一样」把人拦在洞府门口
      // （地火之屋、云梦山结婴、芥子空间这几道门都是这种形状）。
      if ((save.unlocked || []).indexOf(s.id) >= 0) continue;
      if ((save.cleared || []).indexOf(s.id) < 0) miss.push({ kind: 'story', id: s.id, name: s.name });
    }
    // 功法：五行合一须兼修一门多属性功法（如百脉炼宝诀），未习得则差这一样
    if (b.skill) {
      const have = (cultObj().skills || {})[b.skill] ? 1 : 0;
      if (have < 1) miss.push({ kind: 'skill', id: b.skill, need: 1, have: have });
    }
    return miss;
  }
  // 把「还差什么」翻译成人话（入口横幅 / 调试口共用），避免一句「差1样」让人摸不着头脑
  function missLabels(b) {
    return breakMissing(b).map(m => {
      if (m.kind === 'level') return '修为未达' + (b.from || '') + '·巅峰(Lv' + m.need + ')';
      if (m.kind === 'stone') return '灵石×' + m.need;
      if (m.kind === 'skill') { const sk = window.skillById ? window.skillById(m.id) : null; return (sk ? sk.name : m.id); }
      if (m.kind === 'story') return '先通关·' + (m.name || m.id);
      const it = Items.get(m.id);
      return (it ? it.name : m.id) + '×' + m.need;
    });
  }
  // 对话分流用：当前这张破境图「正在通关」，剧情节点天然算通过；
  // 看「修为是否已达当前境界巅峰」且「丹 / 材 / 石」是否齐，用来判断玩家此刻是否已具备筑基条件（决定地火之屋结局台词）。
  function breakReadyNow(b) {
    if (!b) return true;
    if (!breakLevelOk(b)) return false;   // 修为未到门槛（如尚未炼气期十三层），即便物事齐了也不能算「备齐」
    for (const it of (b.items || [])) if ((save.inventory[it[0]] || 0) < it[1]) return false;
    for (const it of (b.needs || [])) if ((save.inventory[it[0]] || 0) < it[1]) return false;
    for (const mt of (b.mats || [])) if ((save.inventory[mt[0]] || 0) < mt[1]) return false;
    if ((save.stones || 0) < (b.stones || 0)) return false;
    if (b.skill && !((cultObj().skills || {})[b.skill])) return false;
    return true;
  }
  function canBreak(b) { return !b || breakMissing(b).length === 0; }
  // 冲关「结算前料还在不在」：只查会被 payBreak 焚毁的实物（丹/材/石），
  // 不查 story（破境图正被你此刻打通，自然还没进 save.cleared）。
  // 用于 breakSceneThen 片尾兜底；完整门槛（含 story）仍由 enterBreakMap 等前置把关。
  function breakMissingGoods(b) {
    if (!b) return [];
    const miss = [];
    for (const it of (b.items || [])) {
      const have = save.inventory[it[0]] || 0;
      if (have < it[1]) miss.push({ kind: 'item', id: it[0], need: it[1], have: have });
    }
    for (const mt of (b.mats || [])) {
      const have = save.inventory[mt[0]] || 0;
      if (have < mt[1]) miss.push({ kind: 'mat', id: mt[0], need: mt[1], have: have });
    }
    const st = b.stones || 0;
    if ((save.stones || 0) < st) miss.push({ kind: 'stone', need: st, have: save.stones || 0 });
    return miss;
  }
  // 破境丹药（筑基丹 / 天火液 …）：是「冲关的钥匙」，不是路上的补药。
  // 奖励到手只入储物袋，绝不立地服下 —— 否则还没冲关先把丹药的增益吃了。
  function isGatePill(id) {
    for (const b of (window.BREAKTHROUGH || [])) {
      for (const it of (b.items || [])) if (it[0] === id) return true;
    }
    return false;
  }
  // 冲关必须「带在身上」的一次性至宝（如虚天殿的补天丹）：不能被当成普通丹药吃掉
  function isGateNeed(id) {
    for (const b of (window.BREAKTHROUGH || [])) {
      for (const it of (b.needs || [])) if (it[0] === id) return true;
    }
    return false;
  }
  // 「押丹冲关」：破境不是凑够一样就必成 —— 原著里韩立四属性伪灵根，
  // 一粒筑基丹不足十分之一把握；他是炼了二十余颗、一颗颗嗑下去才筑基的。
  // 这里每枚破境丹 +8%（十三枚必成），只带一枚也只是赌一把。
  const BREAK_RATE_PER_PILL = 0.08;
  function breakGatePills(b) {
    if (!b || !b.items || !b.items.length) return 0;
    let n = Infinity;
    for (const it of b.items) {
      const need = Math.max(1, it[1] || 1);
      n = Math.min(n, Math.floor((save.inventory[it[0]] || 0) / need));
    }
    return n === Infinity ? 0 : n;
  }
  // ---- 煞丹术：正路走不通时的备用结丹法 ----
  // 原著里这是玄阴经的旁门：拿一身煞气硬压出一颗丹。丹能成，根基却不纯 ——
  // 所以这里给它三重代价：耗一大笔灵石、记一笔「煞丹」，此后每次破境都更险。
  function shaDanCost(b) { return Math.round(1200 + (b && b.lv ? b.lv : 50) * 30); }
  function shaDanReady(b) {
    if (!b) return false;
    if (!((save.cultivate && save.cultivate.skills && save.cultivate.skills.shadan) > 0)) return false;
    return (save.stones || 0) >= shaDanCost(b);
  }
  function applyShaDan(b) {
    if (!shaDanReady(b)) return false;
    save.stones -= shaDanCost(b);
    save.shaDan = (save.shaDan || 0) + 1;
    const newLv = Math.max(save.cultivate.level || 1, b.lv);
    save.cultivate.level = newLv;
    save.cultivate.xp = 0;
    syncBestLevel();
    if (G.player) {
      G.player.level = Math.max(G.player.level || 1, newLv);
      G.player.next = xpNeed(newLv);
      checkRealm(true); recalcMaxhp();
      G.player.hp = G.player.maxhp;
    }
    G.breakPending = null;
    writeSave();
    bsubNote('煞丹术 · 以煞凝丹，丹成但根基不纯');
    Sfx.levelup();
    return true;
  }
  // 吃过几颗煞丹，破境就多险几分（最多扣三成）
  function shaDanPenalty() { return Math.min(0.3, (save.shaDan || 0) * 0.15); }

  // ==========================================================================
  // 天人有五衰（后传 X2C327《天人有五衰》，24 次）——仙界四道大境界关独有
  //
  // 原著口径：每逢大境界，天人都要历一次五衰；且「前面两衰的降临与修行时间有关」
  // （X2C328）——**躲不掉，只能扛**。
  //
  // 所以这条不是概率题，是一道取舍题。破境前先问「押多少」：
  //   押得越多 → 仙窍稳得住（把握越高），但 **能避开的衰越少**（力气都用在稳住上了）。
  // 失败不写「运气不好」，写「五衰提前降临」；扛过来的衰压在身上，通关一张图消一层。
  // ==========================================================================
  function wuState() {
    if (!save.wushuai || typeof save.wushuai !== 'object') save.wushuai = { n: 0, log: {} };
    if (typeof save.wushuai.n !== 'number') save.wushuai.n = 0;
    if (!save.wushuai.log || typeof save.wushuai.log !== 'object') save.wushuai.log = {};
    return save.wushuai;
  }
  function wuLayers() { return Math.max(0, wuState().n || 0); }
  function wuRec(lv) {
    const st = wuState();
    if (!st.log[lv]) st.log[lv] = { early: 0, taken: 0 };
    return st.log[lv];
  }
  function wuEarly(lv) { return (wuRec(lv).early || 0); }
  // 可避开的衰：五道里前两道与修行时间有关，天生躲不掉，只剩三道谈得上「避」。
  // 每提前降临过一次，可避的就再少一道——衰只会来得更早，不会更晚。
  function wuCanAvoid(b) {
    if (!b || !b.wushuai) return 0;
    const cap = (b.wushuai.canAvoid != null) ? b.wushuai.canAvoid : 3;
    return Math.max(0, cap - wuEarly(b.lv));
  }
  function wuMaxStake(b) { return wuCanAvoid(b); }          // 最多押到「一道也避不开」
  function wuRate(b, k) {
    const w = (b && b.wushuai) || {};
    const base = (w.base != null) ? w.base : 0.55;
    const step = (w.step != null) ? w.step : 0.15;
    return Math.max(0, Math.min(1, base + (k || 0) * step));
  }
  function wuTake(b, k) { return 5 - Math.max(0, wuCanAvoid(b) - (k || 0)); }   // 这一炉要扛几道
  function wuPayId(b) { return ((b && b.wushuai) && b.wushuai.pay) || 'm_xianyuanshi'; }
  function wuStakeCost(b, k) { return (k || 0) * (((b && b.wushuai) && b.wushuai.per) || 4); }
  function wuHave(b) { return save.inventory[wuPayId(b)] || 0; }
  function wuName(b) { return (Items.get(wuPayId(b)) || {}).name || wuPayId(b); }
  function payWuStake(b, k) {
    const id = wuPayId(b), n = Math.min(wuHave(b), wuStakeCost(b, k));
    if (n <= 0) return 0;
    save.inventory[id] -= n;
    save.totalItems = Math.max(0, (save.totalItems || 1) - n);
    if (save.inventory[id] <= 0) delete save.inventory[id];
    return n;
  }
  // 压在身上的衰：每道削一截气血、出手与遁速（不降等级——修为只增不减是硬线）
  function wuPenalty() {
    const n = wuLayers();
    if (n <= 0) return null;
    return { hp: Math.max(0.65, 1 - n * 0.05), dmg: Math.max(0.70, 1 - n * 0.05), spd: Math.max(0.82, 1 - n * 0.02) };
  }
  // 破境成败之后各有一段：败 → 衰提前降临；成 → 该扛的一道都少不了
  function settleWushuai(b, ok, k) {
    if (!b || !b.wushuai) return 0;
    const rec = wuRec(b.lv);
    if (!ok) { rec.early = (rec.early || 0) + 1; return 0; }
    const take = wuTake(b, k);
    rec.taken = (rec.taken || 0) + take;
    const id = wuPayId(b), per = (b.wushuai.cost != null) ? b.wushuai.cost : 3;
    const burn = Math.min(save.inventory[id] || 0, take * per);
    if (burn > 0) {
      save.inventory[id] -= burn;
      save.totalItems = Math.max(0, (save.totalItems || 1) - burn);
      if (save.inventory[id] <= 0) delete save.inventory[id];
    }
    const st = wuState();
    st.n = Math.min(5, (st.n || 0) + take);
    return take;
  }

  function breakSuccessRate(b) {
    // 天人有五衰的关：把握由「押了几档」决定，不走丹药那套（押注取舍见 wuRate）
    if (b && b.wushuai) return wuRate(b, G.wuStake || 0);
    const raw = breakSuccessRate0(b);
    if (raw <= 0) return 0;                        // 没丹就是没丹，不给保底
    let r = Math.max(0.05, raw * (1 - shaDanPenalty()));
    // 原著洞府加成：在小说点名的那座洞府突破（如筑基→内门洞府），成功率额外 +30%；
    // 在其它地方（别的洞府 / 地火之屋当场冲关等）按正常标准计算。
    if (b && G.breakCaveId && b.canonCave && G.breakCaveId === b.canonCave) {
      r = Math.min(1, r + 0.3);
    }
    return r;
  }
  function breakSuccessRate0(b) {
    if (!b || !b.items || !b.items.length) return 1;
    const c = b.chance || {};
    // 助丹型（结丹：雪灵水+天火液打底，降尘丹每枚加一点 —— 原著「有一定几率」）
    if (c.booster) {
      const base = (c.min != null) ? c.min : 0.4;
      const n = save.inventory[c.booster] || 0;
      return Math.min(1, base + n * (c.step || 0.1));
    }
    // 主丹型（筑基：原著就是靠嗑丹数往上堆）
    if (c.step != null) return Math.min(1, breakGatePills(b) * c.step);
    return Math.min(1, (c.min != null) ? c.min : 1);
  }
  function breakStepOf(b) { return (b && b.chance && b.chance.step) || BREAK_RATE_PER_PILL; }
  // 小境界（中期 / 后期 / 大圆满）的门槛：原著点名的就摆上，没点名的不臆造
  // 碧焰酒：原著「韩立借此突破了结丹中期瓶颈」—— 卡在中期、破的是进后期这一道，
  // 所以门摆在 72（结丹后期），不是 64（进中期）。
  window.MINOR_BREAKS = window.MINOR_BREAKS || [
    { lv: 72, realm: '结丹后期', item: 'biyanjiu', tip: '原著里韩立卡在结丹中期瓶颈，是借裂风兽一族酿的碧焰酒冲过去的。' },
    // 化神三道小门槛，皆按原著点名处设关；道具只取可重复获取者，避开「元磁神山核心」这种一次性剧情物，免得卡死进度。
    // 化神初期(lv112)是大破境，走「进阶」冲关；这里只管中期/后期/圆满三道小关。
    { lv: 122, realm: '化神中期', item: 'm_hanhuo', tip: '原著里韩立化神中期一关，靠自己修出的五色寒焰压住极寒煞气，才再往前推一截。' },
    { lv: 132, realm: '化神后期', item: 'moyuan', tip: '原著里韩立以万年玄玉换得魔元丹，化神后期这一关多得它一分底气。' },
    { lv: 149, realm: '化神圆满', item: 'm_hanhuo', tip: '化神圆满是化神一境的顶，仍须五色寒焰收束周身极寒，才压得住这道巅峰。' }
  ];
  // 修为受创后的重修：原著里韩立在小寰岛闭关、大量服食丹药——
  // 一年回到炼气期九层，再一年重回筑基，又六年修成大衍诀第二层与身外化身，51 岁筑基后期。
  window.REBUILD_STAGES = window.REBUILD_STAGES || [
    { lv: 19, label: '闭关一年', to: '炼气期九层', stones: 600, canon: '一年，丹药不断，气感一层层接回来。' },
    { lv: 36, label: '再闭关一年', to: '筑基初期', stones: 1600, canon: '又一年。灵液重新凝作真元，筑基那道坎第二次跨过去。' },
    { lv: 48, label: '闭关六年', to: '筑基后期', stones: 3600, canon: '六年。大衍诀第二层成了，身外化身也立住了。' }
  ];
  function rebuildStageNext() {
    if (!save.wounded) return null;
    const lv = save.cultivate.level || 1;
    for (const s of (window.REBUILD_STAGES || [])) if (s.lv > lv) return s;
    return null;
  }
  function rebuildTo(lv) {
    if (!save.wounded) { notify('修为未损 · 不必重修'); return false; }
    const st = (window.REBUILD_STAGES || []).find(x => x.lv === lv);
    if (!st) return false;
    if ((save.cultivate.level || 1) >= st.lv) { notify('这一层已经修回来了'); return false; }
    if ((save.stones || 0) < st.stones) { notify('灵石不足 · 需 ' + st.stones); Sfx.warn(); return false; }
    save.stones -= st.stones;
    save.cultivate.level = st.lv;
    save.cultivate.xp = 0;
    syncBestLevel();
    if (G.player) {
      G.player.level = st.lv; G.player.next = xpNeed(st.lv);
      checkRealm(true); recalcMaxhp(); G.player.hp = G.player.maxhp;
    }
    clearWoundedIfDone();
    writeSave();
    banner(st.canon);
    Sfx.levelup();
    if (G.state === 'cave') renderCave();
    return true;
  }
  function minorReqFor(nextLv) {
    for (const m of (window.MINOR_BREAKS || [])) if (m.lv === nextLv) return m;
    return null;
  }
  function minorHave(m) { return m ? (save.inventory[m.item] || 0) : 1; }
  function payMinor(m) {
    if (!m) return;
    save.inventory[m.item] = (save.inventory[m.item] || 0) - 1;
    if (save.inventory[m.item] <= 0) delete save.inventory[m.item];
    save.totalItems = Math.max(0, (save.totalItems || 1) - 1);
  }
  // 下一级是否撞上瓶颈：撞上就返回那条突破要求，没撞上返回 null
  function breakBlock(nextLv) {
    const b = breakReqFor(nextLv);
    if (!b) return null;
    return canBreak(b) ? null : b;
  }
  function breakNameOf(id) {
    const it = Items.get(id);
    return it ? it.name : id;
  }
  // 真正突破：吃掉该吃的东西，然后放行升级。
  // 「押丹」：身上这门破境丹有几枚，这一炉就押几枚 —— 多一枚多一分把握（见 breakSuccessRate）。
  function payBreak(b) {
    for (const it of (b.items || [])) {
      const have = save.inventory[it[0]] || 0;
      if (have > 0) {
        save.totalItems = Math.max(0, (save.totalItems || 1) - have);
        delete save.inventory[it[0]];
      }
    }
    // 助丹（降尘丹）：手上有几枚就押几枚，全数入炉
    if (b.chance && b.chance.booster) {
      const bid = b.chance.booster;
      const have = save.inventory[bid] || 0;
      if (have > 0) {
        save.totalItems = Math.max(0, (save.totalItems || 1) - have);
        delete save.inventory[bid];
      }
    }
    // needs（虚天殿独有之类的一次性至宝）只「出示」，不焚毁 —— 带上就行，破了还在
    for (const mt of (b.mats || [])) {
      save.inventory[mt[0]] = (save.inventory[mt[0]] || 0) - mt[1];
      if (save.inventory[mt[0]] <= 0) delete save.inventory[mt[0]];
      save.totalItems = Math.max(0, (save.totalItems || 1) - mt[1]);
    }
    save.stones = Math.max(0, (save.stones || 0) - (b.stones || 0));
    writeSave();
  }

  // ---------- 敌人功法（数据在 js/arts.js） ----------
  // Boss 招式表：先查 js/bosskit.js 的专属表，再查 arts.js 的补表，
  // 最后按前缀兜一层 —— 「墨大夫」那张表要对得上「墨大夫·墨居仁」，否则白写。
  function namedKitOf(name) {
    if (!name) return null;
    const a = window.BOSS_KITS || {}, b = window.BOSS_KIT_MORE || {};
    if (a[name]) return a[name];
    if (b[name]) return b[name];
    for (const k in b) { if (name.indexOf(k) === 0 || k.indexOf(name) === 0) return b[k]; }
    for (const k in a) { if (name.indexOf(k) === 0 || k.indexOf(name) === 0) return a[k]; }
    return null;
  }
  // 精英按名找专属表，找不到按「族」兜底（尸道 / 剑修 / 傀儡 / 鬼道…），
  // 再找不到才落到护卫族 —— 保证任何一只精英都有招式，不会有哑巴。
  function eliteKitOf(name) {
    const named = (window.ELITE_NAMED || {})[name];
    if (named && named.skills) return { kit: named, named: true };
    const fams = window.ELITE_KITS || {};
    const rules = window.ELITE_FAMILY_RULES || [];
    for (let i = 0; i < rules.length; i++) {
      if (rules[i][0].test(name) && fams[rules[i][1]]) return { kit: fams[rules[i][1]], named: false };
    }
    return { kit: fams.guard || null, named: false };
  }
  function applyEliteKit(e, name) {
    const r = eliteKitOf(name);
    if (!r.kit || !r.kit.skills || !r.kit.skills.length) return;
    e.kit = r.kit; e.kitNamed = r.named; e.cds = {};
    e.threatKind = 'elite';   // 招式伤害吃精英档，不是 Boss 档
    // 对决 P1：精英四色标记（先按名，再按族，兜底护卫族；同一张表才挂）
    if (duelOn() && window.DUEL) {
      const _dm = window.DUEL.eliteMarks(name);
      if (_dm && _dm.kit === r.kit) e.duel = _dm;
    }
    // 起手错开：不然一现身就把两三招同时亮出来
    r.kit.skills.forEach((sk, i) => { e.cds[i] = (sk.cd || 8) * (0.7 + i * 0.34); });
  }
  // 功法显形：不同形体的笔触不一样，一眼能分出「这是爪子 / 剑 / 毒 / 尸气」。
  // 不用图片资源，全部用现有粒子件（爪痕用弯月、剑光用射线、毒用散点…）。
  function artBurst(x, y, art, ang) {
    if (!art) return;
    const c = art.c || '#e8e0d0';
    const a = (ang == null ? Math.random() * 6.28 : ang);
    const P = G.parts;
    switch (art.f) {
      case 'claw':   // 三道平行弯爪
        for (let k = -1; k <= 1; k++) P.push({ slash: true, x, y, ang: a + k * 0.42, arc: 1.05, rad: 20, color: c, life: 0.22, maxlife: 0.22 });
        break;
      case 'blade':  // 一道剑光 + 收势弯月
        P.push({ ray: true, x, y, ang: a, len: 46, color: c, life: 0.15, maxlife: 0.15 });
        P.push({ slash: true, x, y, ang: a, arc: 0.9, rad: 25, color: c, life: 0.2, maxlife: 0.2 });
        break;
      case 'fang':   // 两颗毒牙 + 溅毒
        for (let k = -1; k <= 1; k += 2) P.push({ ray: true, x, y, ang: a + k * 0.3, len: 26, color: c, life: 0.14, maxlife: 0.14 });
        for (let k = 0; k < 4; k++) P.push({ x, y, vx: Math.cos(a + U.rand(-0.5, 0.5)) * U.rand(40, 110), vy: Math.sin(a + U.rand(-0.5, 0.5)) * U.rand(40, 110), life: 0.4, maxlife: 0.4, size: 2, color: c });
        break;
      case 'mist':   // 慢慢铺开的雾
        for (let k = 0; k < 7; k++) { const aa = Math.random() * 6.28; P.push({ x, y, vx: Math.cos(aa) * U.rand(8, 34), vy: Math.sin(aa) * U.rand(8, 34), life: 0.7, maxlife: 0.7, size: 4, color: c }); }
        break;
      case 'ghost':  // 一圈阴气环 + 往上飘
        P.push({ ring: true, x, y, r: 6, maxr: 30, life: 0.3, maxlife: 0.3, color: c });
        for (let k = 0; k < 5; k++) P.push({ x, y, vx: U.rand(-50, 50), vy: U.rand(-70, -20), life: 0.5, maxlife: 0.5, size: 2, color: c });
        break;
      case 'stone':  // 碎石四溅 + 地上一圈
        for (let k = 0; k < 5; k++) P.push({ x, y, vx: Math.cos(a + U.rand(-0.9, 0.9)) * U.rand(50, 120), vy: Math.sin(a + U.rand(-0.9, 0.9)) * U.rand(50, 120), life: 0.34, maxlife: 0.34, size: 3, color: c });
        P.push({ ring: true, x, y, r: 5, maxr: 26, life: 0.24, maxlife: 0.24, color: c });
        break;
      case 'puppet': // 机关：环 + 两道硬直射线
        P.push({ ring: true, x, y, r: 4, maxr: 24, life: 0.26, maxlife: 0.26, color: c });
        for (let k = -1; k <= 1; k += 2) P.push({ ray: true, x, y, ang: a + k * 0.5, len: 30, color: c, life: 0.18, maxlife: 0.18 });
        break;
      case 'blood':  // 血点喷溅
        for (let k = 0; k < 6; k++) P.push({ x, y, vx: Math.cos(a + U.rand(-0.7, 0.7)) * U.rand(60, 150), vy: Math.sin(a + U.rand(-0.7, 0.7)) * U.rand(60, 150), life: 0.3, maxlife: 0.3, size: 3, color: c });
        break;
      case 'frost':  // 寒环 + 冰屑
        P.push({ ring: true, x, y, r: 6, maxr: 28, life: 0.3, maxlife: 0.3, color: c });
        for (let k = 0; k < 4; k++) P.push({ x, y, vx: U.rand(-40, 40), vy: U.rand(-40, 40), life: 0.45, maxlife: 0.45, size: 2, color: c });
        break;
      case 'wind':   // 妖风：两道反向弧
        for (let k = 0; k < 2; k++) P.push({ slash: true, x, y, ang: a + k * 1.6, arc: 1.5, rad: 26, color: c, life: 0.26, maxlife: 0.26 });
        break;
      case 'bone':   // 三根骨刺
        for (let k = -1; k <= 1; k++) P.push({ ray: true, x, y, ang: a + k * 0.26, len: 34, color: c, life: 0.16, maxlife: 0.16 });
        break;
      default:
        P.push({ ray: true, x, y, ang: a, len: 40, color: c, life: 0.16, maxlife: 0.16 });
    }
  }

  // 对决 P2 · 群体纪律：全场同时只有 N 只小怪处于「进攻态」（有精英 / Boss 时 2，纯小怪 3）；
  // 红牌小怪优先拿名额（保证红招读得出来），其余在玩家 180px 外圈游走：不贴身、不出招、不读红。
  function duelAssignSlots() {
    if (!duelOn() || !window.DUEL || G.coopRole === 'client' || !G.player) return false;
    const T = window.DUEL.TOKENS, p = G.player;
    let hasBig = !!(G.boss && G.bossActive);
    for (const e of G.enemies) if (e && !e._dead && (e.kit || e.elite || e.coBoss)) { hasBig = true; break; }
    const cap = hasBig ? T.attackSlots.withElite : T.attackSlots.squad;
    const cand = [];
    for (const e of G.enemies) {
      if (!e || e._dead || e.kit || e.coBoss || e.elite) continue;
      const d2 = U.dist2(p.x, p.y, e.x, e.y);
      const pri = (e.duelRed && e.redPhase) ? 0 : (e.duelRed ? 1 : 2);
      cand.push({ e, pri, d2 });
    }
    cand.sort((a, b) => (a.pri - b.pri) || (a.d2 - b.d2));
    for (let i = 0; i < cand.length; i++) cand[i].e._slot = i < cap;
    return true;
  }
  function updateEnemies(dt) {
    const p = G.player;
    // 境界压制：被你压着的低阶之敌，掐诀也慢半拍（只拉长「出手间隔」，不动伤害与移速之外的数值）
    const PR = pressureInfo();
    // 图内破境（跨过大境界那条线）会让威压当场亮起来 —— 那一瞬得说一句，
    // 否则只是怪忽然变慢，玩家不知道发生了什么。进图那一刻也一样报一次：
    // 图名尾巴上只有一个「境界压制」四个字，不说清它是「妖物遁速与施法都慢半拍」，
    // 那四个字就只是一个漂亮的标签。
    if (PR.on && G._pressShown !== G._pressKey) {
      G._pressShown = G._pressKey;
      bsubNote('境界压制 · 此间妖物遁速与施法皆慢半拍', 3200);
    }
    // P6：队友躺着就别再追他、别再撞他（倒地的人不再吃伤）
    const pt = (G.coopRole === 'host' && G.partner && G.partner.shown && !G.partner.down) ? G.partner : null;
    const _duelSlots = duelAssignSlots();   // 对决 P2：进攻名额（非对决模式恒 false）
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (e._dead) {
        // 对决 P2：红招读条中被击杀 —— 连同它名下的红色预警圈一起收掉（闪圈 / 屏边泛红随之熄灭）
        for (let k = G.tells.length - 1; k >= 0; k--) if (G.tells[k] && G.tells[k].own === e._id) G.tells.splice(k, 1);
        G.enemies.splice(i, 1); continue;
      }
      e.t += dt; if (e.hitFlash > 0) e.hitFlash -= dt;
      // —— 对决 P2：小怪红招状态机（读条蓄势 → 落地；突进类再走一段冲刺）——
      if (e.duelRed && e.redPhase) {
        const _TC = window.DUEL.TRASH;
        if (e.redPhase === 'wind') {
          e.redWind -= dt;
          if (e.redWind <= 0) duelTrashRedFire(e);
          continue;                     // 蓄势期间站定：不出白招、不贴身碰撞，给玩家「该闪了」的一拍
        }
        // 'dash'：红突进 / 红冲撞 —— 单次命中（撞上就记 _redHit，不按帧连击 / 连看破）
        const _D = (e.redKind === 'charge' ? _TC.charge : _TC.dash);
        const _rs = Math.max((e.spd || 0) * _D.speedMul, _D.minSpeed);
        e.x += Math.cos(e.redAng) * _rs * dt; e.y += Math.sin(e.redAng) * _rs * dt;
        if (!e._redHit) {
          if (p && U.dist(p.x, p.y, e.x, e.y) < e.r + p.r) {
            e._redHit = true;
            hitPlayer(e._dashDmg || e.dmg, { n: (e.art && e.art.n) || '', dcol: 'red' }, e);
          } else if (pt && U.dist(pt.x, pt.y, e.x, e.y) < e.r + (pt.r || 9)) {
            e._redHit = true;
            if (window.Coop) window.Coop.addPartnerHurt(e._dashDmg || e.dmg);
          }
        }
        e.redDur -= dt;
        if (e.redDur <= 0) {
          e.redPhase = ''; e.redKind = ''; e._dashCol = ''; e._dashDmg = 0; e._redHit = false;
          e.redT = U.rand(_TC.interval.min, _TC.interval.max);
        }
        continue;
      }
      // 失神刺：识海被扎，这一小会儿不动也不出手
      if (e.stunT > 0) { e.stunT -= dt; continue; }
      // 对决 P2 · 进攻名额：没名额的小怪只在玩家外圈游走（不贴身、不出招、不读红）
      if (_duelSlots && !e._slot) {
        if (e._hoverA == null) e._hoverA = Math.atan2(e.y - p.y, e.x - p.x);
        if (e._hoverDir == null) e._hoverDir = (e._id & 1) ? 1 : -1;
        e._hoverA += dt * 0.28 * e._hoverDir;
        const hx = p.x + Math.cos(e._hoverA) * window.DUEL.TOKENS.hoverR;
        const hy = p.y + Math.sin(e._hoverA) * window.DUEL.TOKENS.hoverR;
        const hdx = hx - e.x, hdy = hy - e.y, hd = Math.hypot(hdx, hdy);
        if (hd > 6) {
          const hs = (e.spd || 40) * (e.charge ? 1.2 : 1);
          const mvs = Math.min(hd, hs * dt);
          e.x += (hdx / hd) * mvs; e.y += (hdy / hd) * mvs;
        }
        e._flip = hx < e.x;
        continue;
      }
      // 对决 P2：红牌小怪的红招冷却 → 到点且令牌空闲就起手（起手当帧站定）
      if (e.duelRed && !e.kit) {
        if (e.redT > 0) e.redT -= dt;
        if (e.redT <= 0 && duelTrashRedStart(e)) continue;
      }
      let spd = e.spd;
      // 房主模式：怪追「本地玩家与队友中较近者」
      let tx = p.x, ty = p.y;
      if (pt) {
        const dP = U.dist2(p.x, p.y, e.x, e.y), dT = U.dist2(pt.x, pt.y, e.x, e.y);
        if (dT < dP) { tx = pt.x; ty = pt.y; }
      }
      const ang = Math.atan2(ty - e.y, tx - e.x);
      let px = Math.cos(ang), py = Math.sin(ang);
      // 五子以上的同场阵容：各守一个环位，不挤到主角脚下叠成一坨。
      // 只改走位，不改招式/伤害/结算；两人同场没有 coAngle，走原来的贴身逻辑。
      if (e.coBoss && e.coAngle != null && e.coRadius > 0) {
        const wx = tx + Math.cos(e.coAngle) * e.coRadius;
        const wy = ty + Math.sin(e.coAngle) * e.coRadius;
        if (U.dist(wx, wy, e.x, e.y) > 14) {
          const wa = Math.atan2(wy - e.y, wx - e.x);
          px = Math.cos(wa); py = Math.sin(wa);
        } else { px = 0; py = 0; }
      }
      if (e.charge && U.dist(p.x, p.y, e.x, e.y) < 260) spd *= 1.7;
      if (e.dash) { e.dashT -= dt; if (e.dashT <= 0) { e.dashing = 0.25; e.dashT = U.rand(2, 4); } if (e.dashing > 0) { spd *= 2.4; e.dashing -= dt; } }
      if (e.wob) { const perp = ang + Math.PI / 2; const w = Math.sin(e.t * 6) * 0.5; px += Math.cos(perp) * w; py += Math.sin(perp) * w; }
      let sm = 1;
      // 近身领域（冰冻术 / 元磁神光）：踏进场中就被拖住
      for (const f of (G.fieldSlow || [])) {
        if (U.dist(p.x, p.y, e.x, e.y) < f.rad + (e.r || 0)) sm *= (1 - f.slow);
      }
      if (sm < 0.2) sm = 0.2;
      e.x += px * spd * sm * dt; e.y += py * spd * sm * dt;

      // 有招式表的精英：走 Boss 同一套引擎（前摇 + 预警圈 + 头顶报招名）
      if (e.kit) updateBossKit(e, e.kit, dt);
      // 同场强敌 / 追兵的战法计时（狂性 / 反噬 / 遁影 / 回光 / 羁绊），与主线 Boss 同一套
      if (e.plan) bossPlanTick(e, dt);
      if (e.type === 'wolfking' && !e.kit) {
        e.howlT -= dt;
        if (e.howlT <= 0) { e.howlT = 7; for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28; spawnEliteWolf(e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30); } }
      }
      if (e.ranged && !e.kit) {
        const d = U.dist(p.x, p.y, e.x, e.y);
        if (d < 140) { e.x -= px * spd * sm * dt; e.y -= py * spd * sm * dt; }
        else if (d > 200) { e.x += px * spd * 0.6 * sm * dt; e.y += py * spd * 0.6 * sm * dt; }
        e.shootT -= dt;
        if (e.shootT <= 0) {
          e.shootT = 2.1 * PR.cast;
          const base = Math.atan2(p.y - e.y, p.x - e.x);
          for (let k = -1; k <= 1; k++) { const a = base + k * 0.25; G.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, r: 6, dmg: e.dmg, life: 4 }); }
        }
      }
      // ---- 功法 ----
      // 贴身命中时按形体显形（爪痕 / 剑光 / 毒雾 / 阴气…）；本来就该远程的另带一招。
      // 招式不改原来那套接触伤害，只换一副"出手的样子"，所以整体难度不被重新洗一遍。
      if (e._artCd > 0) e._artCd -= dt;
      const art = e.art;
      if (art && art.t === 'cast' && !e.duelRed) {
        if (e.castT == null) e.castT = U.rand(1.6, 4.2) * PR.cast;
        if (!duelRedTell()) e.castT -= dt;   // 对决 P2：红招读条期间其余小怪暂停白招远程（不与红招叠杀）
        if (e.castT <= 0) {
          e.castT = (art.cd || 6) * U.rand(0.85, 1.25) * PR.cast;
          const base = Math.atan2(p.y - e.y, p.x - e.x);
          G.ebullets.push({
            x: e.x, y: e.y, vx: Math.cos(base) * 210, vy: Math.sin(base) * 210, r: 6,
            dmg: Math.max(1, Math.round(e.dmg * (art.k || 0.34))), life: 4, color: art.c
          });
          artBurst(e.x, e.y, art, base); Sfx.shoot();
        }
      }
      hurtAllyAt(e.x, e.y, e.r, e.dmg);   // 第118轮：小怪贴到谁，谁掉血
      if (U.dist(p.x, p.y, e.x, e.y) < e.r + p.r) {
        if (duelOn() && e._dashCol && e.dashing > 0) hitPlayer(Math.max(e.dmg, e._dashDmg || 0), { n: '', dcol: e._dashCol }, e);
        else hitPlayer(e.dmg, e, e);
        if (art && e._artCd <= 0) {
          artBurst(e.x, e.y, art, Math.atan2(p.y - e.y, p.x - e.x));
          e._artCd = 0.55;
          // 一类怪第一次打到你时，报一次它的功法名 —— 全程只报一次，不刷屏
          if (G.artSeen && !G.artSeen[e.type]) {
            G.artSeen[e.type] = 1;
            const nm = (window.ENEMY_TYPES[e.type] || {}).name || '';
            spawnText(e.x, e.y - e.r - 14, (nm ? nm + ' · ' : '') + art.n, art.c || '#ffe9a8', 11);
          }
        }
      }
      if (pt && U.dist(pt.x, pt.y, e.x, e.y) < e.r + (pt.r || 9)) { if (window.Coop) window.Coop.addPartnerHurt(e.dmg); }
      e._flip = tx < e.x;
    }
  }

  // ---------- Boss（按地图配置，四种打法） ----------
  // 战法档案挂载（AF 版）：主线 / 续战 / 收场追袭（G.boss 槽）与同场强敌 / 追兵（G.enemies 精英位）
  // 共用同一个入口。规则参数 = 规则默认值（BOSS_PLAN_RULES[r]）+ 个体覆盖（BOSS_DETAIL[name].k）。
  function attachBossPlan(e, name, role) {
    if (!e || !name) return false;
    const bp = window.BOSS_PLAN && window.BOSS_PLAN[name];
    if (!bp) return false;
    const base = (window.BOSS_PLAN_RULES && window.BOSS_PLAN_RULES[bp.r]) || {};
    const det = (window.BOSS_DETAIL && window.BOSS_DETAIL[name]) || null;
    const rule = Object.assign({}, base, (det && det.k) || {});
    e.plan = bp; e.planRule = rule; e.planRole = role || 'main';
    const now = G.time || 0;
    e.planTicks = {
      start: now,
      rageAt: now + (rule.at || 40), rageN: 0,
      thornAt: now + (rule.first || 4), thornTill: 0, thornFx: 0,
      swiftAt: now + (rule.first || 4),
      bondWas: -1, openT: 0, openMul: 1, wardLock: 0, wardAcc: 0
    };
    e.pstat = { interrupt: 0, parry: 0, break: 0, hit: false };
    return true;
  }
  function spawnBossFrom(cfg, isExtra, role, noSub) {
    const p = G.player;
    const dm = curDiff();
    // Boss 单独吃一档倍率：凡境不变，险境 ×1.5，死境 ×2（Jerry 定：中高难度 Boss 要更硬）
    // 基准血量与单击伤害来自 js/balance.js 的 BOSS 表（按该图推荐等级的玩家战力推导）；
    // 表里没有的图（新图还没标定）退回地图上写的绝对值。
    const bal = (window.BALANCE && window.BALANCE.BOSS[G.mapId]) || null;
    const hpk = bal ? (isExtra ? window.BALANCE.extraHp : 1) : 1;
    const dpk = bal ? (isExtra ? window.BALANCE.extraDmg : 1) : 1;
    const baseHp = bal ? bal[0] * hpk : cfg.hp;
    const baseDmg = bal ? bal[1] * dpk : cfg.dmg;
    // 对决 P4 三轮导演的 R3 首领：HP ×1.7、普通招 ×0.45（红 / 黑按玩家气血另算，不走 b.dmg）
    const _duelDir = duelDirectorOn();
    const _dN = _duelDir ? window.DUEL.NUM : null;
    const bhp = Math.round(baseHp * (dm.hp || 1) * (dm.bossHp || 1) * levelPad() * (_dN ? _dN.hp.boss * duelTuneHp(3) : 1));
    const bdmg = baseDmg * (dm.dmg || 1) * (dm.bossDmg || 1) * (_dN ? _dN.dmg.boss : 1);
    G.boss = {
      _id: ++enemySeq,
      type: cfg.kind, kind: cfg.kind, name: cfg.name,
      x: p.x, y: p.y - H / 2 + 262,
      hp: bhp, maxhp: bhp, spd: cfg.spd * (dm.spd || 1) * weatherMod('enemySpd'), dmg: bdmg, r: cfg.r,
      spr: cfg.spr, scale: cfg.scale || 1.8,
      hitFlash: 0, t: 0, ang: 0, shootT: 1.4, teleT: 5.5, sumT: 8, burstT: 2.4,
      dashT: 2.2, dashAng: 0, dashing: 0, _orbCd: {},
      // 妖兽系 boss 召哪种小怪：图里没写就还是狼；写空串表示这一只不召群
      summon: cfg.summon === undefined ? 'wolf' : cfg.summon,
      noSummon: !!cfg.noSummon,   // 显式关掉召群（仅教学关用；不影响其它 Boss 的既有召群）
      phase2: false, phaseT: 0,
      // 属性 + 护体灵光（P1-2）：魔道 / 血道之敌都有护身的那一层，
      // 罩在时打上去只落六成，破了才吃满伤 —— 于是「带什么」比「练到几层」更要紧。
      attr: cfg.attr || bossAttr(cfg.kind)
    };
    {
      const base = { mo: 0.10, blood: 0.12, beast: 0.06, swarm: 0.08, puppet: 0.08, ghost: 0.07 }[G.boss.kind] || 0.08;
      const add = (G.affix && G.affix.wardAll) ? (G.affix.wardFrac || 0.14) * 0.5 : 0;
      G.boss.wardMax = bhp * (base + add);
      G.boss.ward = G.boss.wardMax;
    }
    // 招式表：先按 Boss 名找原著专属招式（js/bosskit.js），找不到就按同族通用招式。
    // 都没有（理论上不会）则退回下面 updateBoss 里的旧四系打法，保证任何配置不空转。
    const kindKits = window.BOSS_KIT_KIND || null;
    const namedKit = namedKitOf(cfg.name);
    const kit = namedKit || (kindKits && kindKits[cfg.kind]) || null;
    if (kit && kit.skills && kit.skills.length) {
      G.boss.kit = kit;
      G.boss.kitNamed = !!namedKit;   // 专属招式表 vs 同族通用表（召群时口径不同）
      G.boss.cds = {};
      // 对决 P1：四色标记（必须在 kit 定下之后挂，且要求命中的正是同一张招式表）
      if (duelOn() && window.DUEL) {
        const _dm = window.DUEL.marksFor(cfg.name, cfg.kind);
        if (_dm && _dm.kit === kit) G.boss.duel = _dm;
      }
      G.boss.pending = null;
      // 起手错开：不然一现身七八招同时亮，第一秒就把玩家埋了
      kit.skills.forEach((sk, i) => { G.boss.cds[i] = (sk.cd || 6) * (0.5 + i * 0.16); });
    }
    // Boss 战法档案（AF 版）：主线 / 续战 / 收场追袭（都走 G.boss 槽）全挂；同场强敌与追兵在 spawnCoList 里挂。
    // 彩头待结算账本 G.badgeList 只在新开一局（主线出场）时清空，续战接场不能把主线的彩头抹掉。
    const _planRole = role || (isExtra ? 'extra' : 'main');
    if (!isExtra) { G.badgePending = null; G.badgeList = []; }
    G.boss.planRole = _planRole;
    attachBossPlan(G.boss, cfg.name, _planRole);
    G.bossActive = true; G.bossSpawned = true;
    G.enemies = G.enemies.filter(e => !e.elite);
    G.flash = Math.max(G.flash, 0.5); G.shake = 12;
    if (!noSub) battleSub((_planRole === 'extra') ? 'extra' : 'boss', { boss: cfg.name });
    Sfx.boss();
  }
  function spawnBoss() {
    const cfg = (G.map && G.map.boss) || { kind: 'mo', name: '墨大夫', hp: 1800, spd: 40, dmg: 18, r: 20, spr: 'mo2', scale: 1.8 };
    spawnBossFrom(cfg);
    spawnCoBosses();
  }

  // ---------- 同场强敌（按原著「几大老怪同时现身」） ----------
  // 主 Boss 用 G.boss 单槽（84 处判定不动它）；同场的另外几位做成「带 kit 的精英」放进
  // G.enemies —— updateEnemies 里 `if (e.kit) updateBossKit(e, e.kit, dt)` 已经让精英跑 Boss
  // 同一套招式引擎。于是它们能打、有前摇预警、有护罩、有专属招式，却不会碰 onBossDead /
  // startPhase2 这些只认 `e === G.boss` 的结算分支。死一只就是普通精英之死，主 Boss 倒下
  // 才是这一局的胜负——和原著「群魔围着韩立，但真正要过的是那一位」对得上。
  // 数值不写死：按该图主 Boss 的生效值（BALANCE.BOSS）乘系数派生，闸门仍只量主 Boss，
  // 同场强敌再强也不改变「单只单击占血」的守门口径；总压靠数量而非单只超模。
  const CO_MAX = 5;   // 同场强敌硬上限：再多就是弹幕海，不是斗法
  // list=配置数组；baseHp/baseDmg=该图基准（主 Boss 图取主 Boss 生效值，chase 图取精英基准）
  function spawnCoList(list, baseHp, baseDmg, role) {
    if (!list || !list.length || !(baseHp > 0)) return 0;
    const _coRole = role || 'co';
    let made = 0;
    for (let i = 0; i < list.length && made < CO_MAX; i++) {
      const c = list[i];
      if (!c || !c.name) continue;
      // 基准乘该强敌的份额；没写系数就按 0.85/0.9 走（略弱于主将）
      const hpMul = c.hpMul != null ? c.hpMul : 0.85;
      const dmgMul = c.dmgMul != null ? c.dmgMul : 0.9;
      const hp = Math.max(1, Math.round(baseHp * hpMul));
      const dmg = Math.max(1, baseDmg * dmgMul);
      const kind = c.kind || 'mo';
      const pos = spawnPos();
      // 错开出生位置：几位一起现身时别叠在一个点上（叠了看着像一只，招式也全糊一起）。
      // 位移按体型放大：scale 8 的大罗要错开 60+px，不然三只叠成一坨看不出是"群雄"。
      const spread = 26 + (c.scale || 3) * 5;
      const a = (i / Math.max(1, list.length)) * 6.28 + 0.6;
      const e = {
        _id: ++enemySeq,
        type: kind, kind: kind, name: c.name,
        x: pos.x + Math.cos(a) * spread, y: pos.y + Math.sin(a) * (spread * 0.7),
        hp: hp, maxhp: hp, spd: (c.spd || 62) * (curDiff().spd || 1) * weatherMod('enemySpd'), dmg: dmg,
        r: c.r || 22, spr: c.spr || 'mo2', scale: c.scale || 3.2,
        hitFlash: 0, t: 0, ang: 0, shootT: 1 + i * 0.5, teleT: 6 + i, sumT: 9 + i,
        dashT: 3, dashAng: 0, dashing: 0, _orbCd: {},
        elite: true, coBoss: true, xpVal: 120,
        // 四人以上同场时留一个环形站位：否则所有人都追到玩家脚底叠成一坨，
        // 五子同场看着像一只怪。两人同场不设，保持老行为不动。
        coAngle: list.length >= 4 ? a : null,
        coRadius: list.length >= 4 ? (92 + (c.scale || 3) * 4) : 0,
        summon: c.summon === undefined ? '' : c.summon,
        noSummon: c.noSummon !== false,
        attr: c.attr || bossAttr(kind)
      };
      // 护罩：按族给，和真 Boss 一个口径（同场强敌也该有「先破罩」这一层）
      const base = { mo: 0.10, blood: 0.12, beast: 0.06, swarm: 0.08, puppet: 0.08, ghost: 0.07 }[kind] || 0.08;
      e.wardMax = hp * base; e.ward = e.wardMax;
      // 招式：按名找专属表，没有就按族走通用表（两者都在 bosskit.js 里）
      const named = namedKitOf(c.name);
      const kit = named || ((window.BOSS_KIT_KIND || {})[kind]) || null;
      if (kit && kit.skills && kit.skills.length) {
        e.kit = kit; e.kitNamed = !!named; e.cds = {}; e.pending = null;
        kit.skills.forEach((sk, k) => { e.cds[k] = (sk.cd || 6) * (0.6 + k * 0.2); });
        if (duelOn() && window.DUEL) {
          const _dm = window.DUEL.marksFor(c.name, kind);
          if (_dm && _dm.kit === kit) e.duel = _dm;
        }
      }
      // 战法档案（AF 版）：同场强敌 / 追兵也吃自己那条规则（减伤 / 破绽 / 断招 / 回罩 / 反噬 / 遁形）
      if (attachBossPlan(e, c.name, _coRole)) {
        const _tag = (e.planRule && e.planRule.tag) || '看招';
        spawnText(e.x, e.y - e.r - 30, '【' + _tag + '】' + e.name, '#ffd88a', 14, { stroke: true });
      }
      G.enemies.push(e);
      made++;
    }
    if (made) { G.flash = Math.max(G.flash, 0.35); G.shake = Math.max(G.shake, 8); }
    return made;
  }
  function spawnCoBosses() {
    if (!G.boss) return 0;
    let list = (G.map && G.map.coBoss) || null;
    // 对决三轮（第133轮）：同场强敌最多 1 只 —— zhuimo / xisha 原本各 2 只，主 Boss 已是 ×1.7，
    // 再叠两只同场强敌就是三 Boss 群殴（红令牌还被分走，红招读条更乱）；旧节奏不传 ?duel=1 不受影响。
    if (list && list.length > 1 && duelDirectorOn()) list = list.slice(0, 1);
    return spawnCoList(list, G.boss.maxhp, G.boss.dmg);
  }

  // 逃亡图的追兵强敌：按配置的 at 秒数定时现身，不设主 Boss、不触发胜负结算。
  // 基准用该等级的精英血/伤（BALANCE.eliteHp/eliteDmg），追兵比普通精英厚一点但远不及守关 Boss。
  function tickChaseBosses() {
    const list = (G.map && G.map.chaseBoss) || null;
    if (!list || !list.length) return;
    const B = window.BALANCE;
    const baseHp = B ? B.eliteHp(mapLv()) * 4.5 : (600 + G.time * 4);
    const baseDmg = B ? B.eliteDmg(mapLv()) * 1.6 : (30 + G.time * 0.2);
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const key = (G.mapId || '?') + ':' + i;
      if (!c || (G.chaseBossDone || (G.chaseBossDone = {}))[key] || G.time < (c.at || 0)) continue;
      G.chaseBossDone[key] = true;   // 一次性：同一局不重复刷（重开由 resetRun 清）
      const made = spawnCoList([c], baseHp, baseDmg, 'chase');
      if (made) battleSub('chase', { boss: c.name });
    }
  }

  // 二阶段演出：定身 + 冲击波 + 屏幕血光
  function startPhase2() {
    const b = G.boss;
    b.phase2 = true; b.phaseT = 1.5;
    b.shootT = 1.2; b.teleT = 4.5; b.sumT = 6; b.burstT = 1.6;
    G.flash = 1; G.shake = 14; G.hitStop = 0.08;
    Sfx.bossPhase();
    battleSub('phase2', { boss: b.name, note: '二阶段 · ' + (b.kind === 'mo' ? '夺舍狂暴' : b.kind === 'beast' ? '妖血沸腾' : b.kind === 'swarm' ? '虫群暴走' : '血煞缠身') });
    for (const e of G.enemies.slice()) {
      if (U.dist(b.x, b.y, e.x, e.y) < 220) { damageEnemy(e, e.maxhp * 0.5); knock(e, b.x, b.y, 220); }
    }
  }
  function knock(e, fx, fy, force) {
    const a = Math.atan2(e.y - fy, e.x - fx);
    e.x += Math.cos(a) * (force * 0.2); e.y += Math.sin(a) * (force * 0.2);
  }
  // 弹幕伤害 = Boss 单击伤害 × 系数。
  // 别再写死 12/14：这两个数从第一版留到现在，lv520 的 Boss 单击已经 4.6 万，
  // 弹幕还在打 14 点 —— 后期法师系 Boss 等于不会伤人，危机感直接归零。
  // 散射单发低一些（一轮打出去十几发），环形再低一档（贴身会被套好几圈）。
  // Boss 一切伤害的共同出口：招式弹幕、旧四系弹幕、贴身碰撞都从这里取倍率。
  // THREAT.boss 在 js/balance.js（第 80 轮统一抬高，一处调全场生效）。
  // Boss 这一档按地图等级渐进：前 6 级的 Boss 完全不吃倍率（教学关万一因为全局抬伤变难，
  // 劝退成本最高），之后线性爬到满额 —— lv46 起才是完整的 1.35。
  function threatK(kind) {
    const T = window.BALANCE && window.BALANCE.THREAT;
    if (!T) return 1;
    if (kind === 'boss') {
      const t = Math.min(1, Math.max(0, (mapLv() - 6) / 40));
      return 1 + (T.boss - 1) * t;
    }
    return T[kind] || 1;
  }
  function bShot(b, k) { return Math.max(1, Math.round((b && b.dmg || 0) * k * threatK('boss') * bossPlanDmgMul(b))); }
  // k = 弹体形体（见 drawEBullet）。招式不同、形体必须不同：
  // 之前所有招式共用一张 5×5 紫红圆点，185 条 Boss 招式里 109 条在画面上长得一模一样。
  function ringBurst(x, y, n, spd, dmg, kind, col) {
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.28;
      G.ebullets.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 7, dmg: dmg || 12, life: 4, k: kind || 'orb', a: a, c: col || undefined });
    }
  }
  function aimFan(x, y, base, n, spread, spd, dmg, kind, col) {
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * spread;
      G.ebullets.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 7, dmg, life: 5, k: kind || 'shard', a: a, c: col || undefined });
    }
  }
  // 召群：Boss 召来的必须是「这个境界该有的东西」。
  // 以前通用妖兽表固定召 wolf（恶狼 9 血），于是一头大乘级的噬金仙/修罗蛛族母
  // 也会从地底唤出人界后山的恶狼 —— 原著里妖兽召的是同族爪牙，不是跨境界的低阶野兽。
  // 口径：召唤物血量低于本图小怪最低档的 1/4 时，换成这张图自己的爪牙（同族同档）。
  function summonPick(type) {
    const raw = window.ENEMY_TYPES && window.ENEMY_TYPES[type];
    const pool = (G.map && G.map.enemies) || [];
    if (!raw || !pool.length) return type;
    let ref = Infinity;
    for (const k of pool) {
      const t = window.ENEMY_TYPES[k];
      if (t && t.hp < ref) ref = t.hp;
    }
    if (!isFinite(ref) || raw.hp >= ref * 0.25) return type;
    return U.pick(pool) || type;
  }
  function summonAt(b, type, cnt, cap) {
    type = summonPick(type);
    // 羁绊规则的首领：上限只数「它自己召的爪牙」—— 否则图上已有同型小怪时永远召不出来，羁绊成了空条款
    let live = 0;
    if (b && b.plan && b.plan.r === 'bond') {
      for (let i = 0; i < G.enemies.length; i++) {
        const e = G.enemies[i];
        if (e && !e._dead && e.summonedBy === b._id && e.type === type) live++;
      }
    } else {
      live = G.enemies.filter(e => e.type === type).length;
    }
    if (live >= cap) return false;
    for (let k = 0; k < cnt; k++) {
      const a = Math.random() * 6.28;
      const e = makeEnemy(type, b.x + Math.cos(a) * 46, b.y + Math.sin(a) * 46, hpMulBase(), dmgMulBase());
      e.summonedBy = b._id;   // 羁绊规则用它数「这一只召的爪牙还剩几只」
      G.enemies.push(e);
    }
    return true;
  }

  // ---------- 招式表驱动（js/bosskit.js） ----------
  // 预警圈：画在地上的一圈，随前摇收缩/淡出。Boss 出手前必须先看得见 —— 这是"能躲"的前提。
  // tag（可选）：{ col: 'red' | 'black', duelName, own } —— 对决模式下红 / 黑招的预警圈画红圈并点亮闪圈；
  // own = 读条者的 _id（小怪红招读条被打死时，连同它的预警圈一起收掉）
  function tellAt(x, y, r, dur, color, tag) {
    const t = { x, y, r: r || 120, t: dur || 0.5, dur: dur || 0.5, color: color || '#ff7a52' };
    if (tag) { t.col = tag.col || ''; t.duelName = tag.duelName || ''; if (tag.own != null) t.own = tag.own; }
    G.tells.push(t);
  }
  // 地面持续区：招式「落在地上」的那一片。三型各有专属画法（见 drawZone），
  // 只做视觉 + 减速，不追加伤害 —— 加视觉不该顺手改难度。
  function addZone(x, y, r, dur, kind, opt) {
    const z = Object.assign({ x, y, r, t: dur, dur: dur, kind: kind, age: 0 }, opt || {});
    G.zones.push(z);
    if (G.zones.length > 12) G.zones.shift();   // 同屏最多 12 片，多了就是糊
    return z;
  }
  function bossDmgOf(b, sk) { return Math.max(1, Math.round((b.dmg || 1) * (sk.k || 0.5) * threatK(b.threatKind || 'boss') * bossPlanDmgMul(b))); }

  // ---------- Boss 战法档案（AE 版）：消费 js/bossplan.js + js/bossdetail.js ----------
  const BOSS_PLAN_LEAD_FX = { pillar: 1, sweep: 1, nova: 1, rain: 1, trap: 1, spike: 1, beam: 1 };
  function bossPlanRuleOf(b) { return (b && b.plan && b.planRule) || null; }
  function bossPlanBondMinions(b) {
    if (!b || !b.plan || !G.enemies) return 0;
    let n = 0;
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (e && !e._dead && e.summonedBy === b._id) n++;
    }
    return n;
  }
  function bossPlanOpenNow(b) { return !!(b && b.planTicks && G.time < (b.planTicks.openT || 0)); }
  function bossPlanOpen(b, sec, mul) {
    if (!b || !b.planTicks) return 0;
    const tt = b.planTicks, r = b.planRule || {};
    const dur = Math.max(0.2, sec || r.openSec || 2);
    const m = Math.max(1, mul || r.open || 1.15);
    if (G.time < (tt.openT || 0)) { tt.openT = Math.max(tt.openT, G.time + dur); tt.openMul = Math.max(tt.openMul || 1, m); }
    else { tt.openT = G.time + dur; tt.openMul = m; }
    return dur;
  }
  function bossPlanDmgMul(b) {
    const r = bossPlanRuleOf(b);
    if (!r || !b.plan || b.plan.r !== 'rage' || !b.planTicks) return 1;
    return 1 + (b.planTicks.rageN || 0) * (r.dmg || 0);
  }
  function bossPlanSpdMul(b) {
    const r = bossPlanRuleOf(b);
    if (!r || !b.plan || b.plan.r !== 'rage' || !b.planTicks) return 1;
    return 1 + (b.planTicks.rageN || 0) * (r.spd || 0);
  }
  // 「挨打了」只记在出手的那只身上；主线 Boss 的彩头「全程不掉血」仍按全场口径记（被谁打掉都算）。
  function bossPlanMarkHit(src) {
    if (G.boss && G.boss.plan && G.boss.pstat) G.boss.pstat.hit = true;
    if (src && src.plan && src.pstat && src !== G.boss) src.pstat.hit = true;
  }
  // 断招：蓄势规则下，可断的领招在前摇里被打够血或被硬直 -> 招废、硬直、开破绽。
  function bossPlanBreakCast(b) {
    if (!b || !b.pending || !b.pending.inter) return false;
    if (G.stats) G.stats.bossBreak++;   // 三关试炼 · 破法：断招即算破法
    const sk = b.pending.sk || {};
    b.pending = null;
    const r = b.planRule || {};
    b.stunT = Math.max(b.stunT || 0, r.stun || 1.1);
    const dur = bossPlanOpen(b, r.openSec || 2.6, r.open || 1.2);
    if (b.pstat) b.pstat.interrupt = (b.pstat.interrupt || 0) + 1;
    spawnText(b.x, b.y - b.r - 30, '断招 · ' + (sk.n || '大招'), '#ffd88a', 18, { punch: true, stroke: true });
    battleSub('break', { boss: b.name, note: '断招 · ' + (sk.n || '大招') + ' · 破绽 ' + dur.toFixed(1) + ' 秒' });
    G.shake = Math.max(G.shake, 8); Sfx.burst();
    if (window.FX3) FX3.spawn('crit', b.x, b.y - b.r * 0.3, { pal: 'jin' });
    return true;
  }
  // 每帧战法计时：狂性叠档 / 反噬窗口 / 遁影 / 回光回罩 / 羁绊回气与孤立。挂在 updateBoss 开头。
  function bossPlanTick(b, dt) {
    if (!b || !b.plan || !b.planTicks) return;
    const r = b.planRule || {}, tt = b.planTicks, kind = b.plan.r;
    if (tt.openT && G.time >= tt.openT) { tt.openT = 0; tt.openMul = 1; }
    if (kind === 'rage') {
      const step = (r.step || 14) * (b.phase2 ? (r.p2 || 1) : 1);
      const maxN = r.max == null ? 4 : r.max;
      if ((tt.rageN || 0) < maxN && G.time >= tt.rageAt) {
        tt.rageN = (tt.rageN || 0) + 1;
        tt.rageAt = G.time + step;
        spawnText(b.x, b.y - b.r - 26, '狂性 x' + tt.rageN, '#ff8a5a', 16, { punch: true, stroke: true });
        if (tt.rageN === 1) bsubNote(b.name + ' · 狂性大发（伤害 +' + Math.round((r.dmg || 0) * 100) + '% · 移速 +' + Math.round((r.spd || 0) * 100) + '%）');
        G.shake = Math.max(G.shake, 5);
      }
    }
    if (kind === 'thorns') {
      const every = (r.every || 10) * (b.phase2 ? (r.p2 || 1) : 1);
      const dur = r.dur || 2.6;
      if (G.time >= tt.thornAt) {
        tt.thornTill = G.time + dur;
        tt.thornAt = G.time + every;
        spawnText(b.x, b.y - b.r - 26, '反噬护体', '#ff9a4a', 16, { punch: true, stroke: true });
        bsubNote(b.name + ' · 反噬护体（停手 ' + dur.toFixed(1) + ' 秒）');
        G.shake = Math.max(G.shake, 5);
      }
      if (G.time < (tt.thornTill || 0)) {
        tt.thornFx = (tt.thornFx || 0) - dt;
        if (tt.thornFx <= 0) {
          tt.thornFx = 0.16;
          G.parts.push({ ring: true, x: b.x, y: b.y, r: b.r * 1.15, maxr: b.r * 1.75, life: 0.34, maxlife: 0.34, color: '#ff8a3a' });
        }
      }
    }
    if (kind === 'swift' && G.time >= tt.swiftAt && !(b.stunT > 0) && !(b.phaseT > 0) && !(b.dashing > 0) && G.player) {
      const every = (r.every || 8.5) * (b.phase2 ? (r.p2 || 1) : 1);
      tt.swiftAt = G.time + every;
      const p = G.player;
      const a = Math.random() * 6.28, dd = r.dist || 190;
      const ox = b.x, oy = b.y;
      b.x = p.x + Math.cos(a) * dd; b.y = p.y + Math.sin(a) * dd;
      G.parts.push({ ring: true, x: ox, y: oy, r: b.r * 1.9, maxr: 5, life: 0.36, maxlife: 0.36, color: '#b98aff' });
      G.parts.push({ ring: true, x: ox, y: oy, r: b.r * 1.2, maxr: 3, life: 0.30, maxlife: 0.30, color: '#f2dcff' });
      G.parts.push({ ring: true, x: b.x, y: b.y, r: 4, maxr: b.r * 2.1, life: 0.36, maxlife: 0.36, color: '#b98aff' });
      G.parts.push({ ring: true, x: b.x, y: b.y, r: 3, maxr: b.r * 1.1, life: 0.30, maxlife: 0.30, color: '#f2dcff' });
      const dur = bossPlanOpen(b, r.vuln || 1.9, r.open || 1.28);
      spawnText(b.x, b.y - b.r - 26, '现形 · 破绽 ' + dur.toFixed(1) + ' 秒', '#b98aff', 15, { punch: true, stroke: true });
      G.shake = Math.max(G.shake, 6); Sfx.burst();
    }
    if (kind === 'wardregen' && (b.wardMax || 0) > 0 && b.ward < b.wardMax) {
      if (G.time >= (tt.wardLock || 0)) {
        tt.wardAcc = (tt.wardAcc || 0) + dt;
        const every = r.every || 1;
        let guard = 0;
        while (tt.wardAcc >= every && guard++ < 8) {
          tt.wardAcc -= every;
          const add = (b.maxhp || 0) * (r.regenPct || 0.045);
          if (add > 0) {
            b.ward = Math.min(b.wardMax, b.ward + add);
            spawnText(b.x + b.r * 0.6, b.y - b.r - 18, '回光 +' + Math.round(add), '#ffe6a0', 12, { stroke: true });
          }
        }
      } else tt.wardAcc = 0;
    }
    if (kind === 'bond') {
      const mn = bossPlanBondMinions(b);
      if (mn > 0) {
        if (b.hp > 0 && b.hp < b.maxhp) b.hp = Math.min(b.maxhp, b.hp + b.maxhp * (r.regenPct || 0.0022) * dt);
      } else if (tt.bondWas > 0) {
        const dur = bossPlanOpen(b, r.openSec || 4.5, r.open || 1.22);
        spawnText(b.x, b.y - b.r - 30, '孤立无援 · 破绽 ' + dur.toFixed(1) + ' 秒', '#8fd6ff', 16, { punch: true, stroke: true });
        bsubNote(b.name + ' · 孤立无援（破绽 ' + dur.toFixed(1) + ' 秒）');
        G.shake = Math.max(G.shake, 6);
      }
      tt.bondWas = mn;
    }
    if (kind === 'interrupt' && b.pending && b.pending.inter && (b.stunT || 0) > 0) bossPlanBreakCast(b);
  }

  // 主将倒下瞬间：结算彩头条件与保底战利品（在 onBossDead 清场之前调用，孤立条件才数得到爪牙）。
  function bossPlanOnDead(b) {
    if (!b || !b.plan) return null;
    const c = b.plan.b || {};
    const st = b.pstat || { interrupt: 0, parry: 0, break: 0, hit: false };
    const tt = b.planTicks || {};
    let ok = false;
    if (c.c === 'noHit') ok = !st.hit;
    else if (c.c === 'fast') ok = (G.time - (tt.start || 0)) <= (c.sec || 0);
    else if (c.c === 'interrupt') ok = (st.interrupt || 0) >= (c.n || 1);
    else if (c.c === 'parry') ok = (st.parry || 0) >= (c.n || 1);
    else if (c.c === 'break') ok = (st.break || 0) >= (c.n || 1);
    else if (c.c === 'clear') ok = bossPlanBondMinions(b) === 0;
    else if (c.c === 'clean') ok = !!(G.player && G.player.maxhp > 0 && G.player.hp / G.player.maxhp >= (c.pct || 0.5));
    const _role = b.planRole || (b === G.boss ? 'main' : 'co');
    const _mapId = (G.map && G.map.id) || G.mapId || '';
    // 彩头入账键：主线仍用图 id（老存档原样认）；续战 / 收场追袭 / 同场强敌 / 追兵用「图id#名」，各领各的
    const _key = _role === 'main' ? _mapId : (_mapId + '#' + b.name);
    const badge = { mapId: _mapId, key: _key, role: _role, name: b.name, ok: ok, l: c.l || '破法', st: c.st || 0, mat: c.mat || null, c: c.c, at: Date.now(), loot: [], claimed: false };
    // 保底战利品：倒时从它自己的 loot 池必掉（池子只许本图 mats）；同场强敌 / 追兵各掉 2 份，不去抢主线那 3 份
    const pool = (b.plan.loot && b.plan.loot.length) ? b.plan.loot : ((G.map && G.map.mats) || []);
    const _lootN = (_role === 'co' || _role === 'chase') ? 2 : 3;
    const p = G.player || { x: 0, y: 0 };
    for (let i = 0; i < _lootN && pool.length; i++) {
      const id = pool[(Math.random() * pool.length) | 0];
      if (dropOneMat(p.x, p.y, id)) badge.loot.push(id);
    }
    (G.badgeList || (G.badgeList = [])).push(badge);
    G.badgePending = badge;
    if (ok) spawnText(b.x, b.y - b.r - 34, '彩头 · ' + badge.l, '#ffd88a', 20, { punch: true, stroke: true });
    else spawnText(b.x, b.y - b.r - 34, '彩头未成 · ' + badge.l, '#9aa4b2', 14, { stroke: true });
    return badge;
  }

  // ---------- 持续型招式（光柱 / 横扫光刃 / 地刺）----------
  // 与 G.zones 的分工：zones 只做「看得见的范围 + 减速」，一伤害也不结算；
  // hazards 是**真判定**——站里面每隔 tick 秒扣一次。这是本轮唯一会动难度的东西，
  // 所以三条纪律必须守住：
  //   ① 起手先有预警圈（updateBossKit 提前 tele 秒画好），有兆头才谈得上「躲」；
  //   ② tick ≥ 0.4s，且玩家自带 0.55s 无敌帧，所以「站在里面」最多 1.8 下/秒，不会瞬秒；
  //   ③ 单跳 k 只给 0.28~0.34，整段吃完约等于一次普攻的 1 倍上下。
  function addHazard(o) {
    const h = Object.assign({ t: 1, dur: 1, age: 0, tick: 0.4, tickT: 0, hit: false }, o);
    G.hazards.push(h);
    if (G.hazards.length > 8) G.hazards.shift();   // 同屏上限：再多就是糊，也打不动人
    return h;
  }
  // 点到线段距离：横扫光刃的判定不是圆，是「这条光带本身」，用圆去比会漏判贴边的玩家
  function distToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const L = dx * dx + dy * dy;
    let t = L > 0 ? ((px - x1) * dx + (py - y1) * dy) / L : 0;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const qx = x1 + dx * t, qy = y1 + dy * t;
    return Math.hypot(px - qx, py - qy);
  }
  function updateHazards(dt) {
    const p = G.player;
    // 联机：队友站进光柱也得掉血，否则两人里总有一个可以站着不动白嫖
    const pt = (G.coopRole === 'host' && G.partner && G.partner.shown && !G.partner.down) ? G.partner : null;
    for (let i = G.hazards.length - 1; i >= 0; i--) {
      const h = G.hazards[i];
      if (!h) continue;                 // 弹反清场会在 hitPlayer 里同步截短本数组：越界下标直接跳过
      h.age += dt; h.t -= dt;
      if (h.kind === 'sweep') h.ang += (h.rate || 0) * dt;
      if (h.t <= 0) { G.hazards.splice(i, 1); continue; }
      if (!p || G.state !== 'play') continue;

      if (h.kind === 'spike') {
        // 地刺是一串点位，各自错开 delay 依次破土 —— 形成一道「追着你冒」的土浪。
        // 每个点位只结算一次（hit 标记），不像光柱那样反复扣。
        for (let j = 0; j < h.pts.length; j++) {
          const q = h.pts[j];
          if (q.hit) continue;
          q.age += dt;
          if (q.age < q.d) continue;
          const near = U.dist(p.x, p.y, q.x, q.y) < q.r + p.r * 0.4;
          const nearPt = pt && U.dist(pt.x, pt.y, q.x, q.y) < q.r + (pt.r || 9) * 0.4;
          if (near) { q.hit = true; hitPlayer(h.dmg, h, h.src); }
          hurtAllyAt(q.x, q.y, q.r * 0.7, h.dmg);   // 第118轮：地刺也扎随行者（各自的 iv 去重）
          if (nearPt && window.Coop) window.Coop.addPartnerHurt(h.dmg);
          if (q.hit || (q.age > q.d + 0.28 && !nearPt)) q.hit = true;   // 破土瞬间没踩上就作废
        }
        continue;
      }

      let inside;
      if (h.kind === 'sweep') {
        inside = distToSeg(p.x, p.y, h.x, h.y, h.x + Math.cos(h.ang) * h.len, h.y + Math.sin(h.ang) * h.len) < h.r + p.r * 0.4;
      } else {
        inside = U.dist(p.x, p.y, h.x, h.y) < h.r + p.r * 0.4;
      }
      const insidePt = pt && (h.kind === 'sweep'
        ? distToSeg(pt.x, pt.y, h.x, h.y, h.x + Math.cos(h.ang) * h.len, h.y + Math.sin(h.ang) * h.len) < h.r + (pt.r || 9) * 0.4
        : U.dist(pt.x, pt.y, h.x, h.y) < h.r + (pt.r || 9) * 0.4);
      if (!inside) { h.tickT = 0; continue; }   // 走出去就重置：再进来立刻挨一下，符合直觉
      h.tickT -= dt;
      if (h.tickT <= 0) {
        h.tickT = h.tick; hitPlayer(h.dmg, h, h.src);
        hurtAllyAt(h.x, h.y, h.r, h.dmg);   // 第118轮：光柱 / 横扫里的随行者一样掉血
        if (insidePt && window.Coop) window.Coop.addPartnerHurt(h.dmg);
      }
    }
  }

  // ---------- 敌方弹体与地面区的「形」 ----------
  // 评审结论：185 条 Boss 招式里 109 条共用同一张 5×5 紫红圆点，只改缩放。
  // 于是扇形齐射、环射、贯刺、天降、毒雾在画面上是一个东西 —— 玩家读不出"这一招是什么"。
  // 纪律：**形由招式语义决定（这是剑还是毒），色才由来源决定（谁放的）**。
  // 所有笔触沿用现有粒子语言：多层 alpha 叠加、lineCap round、1px 起线，不引新图。
  const BULLET_COLOR = {
    orb: '#ff6a4a',    // 环射 · 饱满珠
    shard: '#ffd08a',  // 扇形齐射 · 碎刃
    blade: '#cfe8ff',  // 贯刺 · 剑光
    drop: '#ffb060',   // 天降 · 坠物
    mist: '#d9f58a',   // 毒雾 · 必须比草地亮一档，绿色雾压在绿草上是隐形的
    heavy: '#ff8a3a',  // 爆发 · 重珠
    shadow: '#cfd4e6'  // 魔影 · 六极真魔功 / 五子魔（灰白虚影，Z 版）
  };
  function drawEBullet(bb) {
    const k = bb.k || 'orb';
    const r = bb.r || 7;
    const col = bb.c || BULLET_COLOR[k] || BULLET_COLOR.orb;
    // 对决：必杀 / 全力弹 —— 外圈呼吸晕（红 / 紫），一眼与白、蓝弹分开
    if (bb.dcol === 'red' || bb.dcol === 'black') {
      const _dc = bb.dcol === 'black' ? '#b878ff' : '#ff3524';
      const _pl = 1 + Math.sin((G.time || 0) * 16) * 0.10;
      ctx.save();
      ctx.globalAlpha = 0.20; ctx.fillStyle = _dc;
      ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 2.0 * _pl, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.80; ctx.strokeStyle = _dc; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 1.45 * _pl, 0, 6.28); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    if (k === 'shadow') {
      // 魔影：暗核 + 灰白亮边 + 两道拖尾，前端两点幽光 —— 和珠/刃/碎刃都分得开。
      // 招式出处：六极真魔功的六圣虚影（V4C573）、乾老魔五子魔的白影灰气（V6C1000/1016）。
      const ang = Math.atan2(bb.vy, bb.vx);
      ctx.save(); ctx.translate(bb.x, bb.y); ctx.rotate(ang);
      ctx.globalAlpha = 0.22; ctx.strokeStyle = col; ctx.lineWidth = r * 0.85; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.3, 0); ctx.quadraticCurveTo(-r * 1.6, -r * 0.7, -r * 2.6, -r * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.3, 0); ctx.quadraticCurveTo(-r * 1.4, r * 0.8, -r * 2.3, r * 0.5); ctx.stroke();
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#1c1626';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.95, 0, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.92; ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(r * 1.5, 0); ctx.quadraticCurveTo(r * 0.3, r * 1.05, -r * 0.9, r * 0.35);
      ctx.quadraticCurveTo(-r * 0.45, 0, -r * 0.9, -r * 0.35);
      ctx.quadraticCurveTo(r * 0.3, -r * 1.05, r * 1.5, 0);
      ctx.fill();
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(r * 0.42, -r * 0.26, r * 0.16, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.42, r * 0.26, r * 0.16, 0, 6.28); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }

    if (k === 'blade') {
      // 贯刺：沿速度方向拉成细长光带，前端尖、尾部收细，三节首尾相衔就是一道剑气
      const len = r * 7.5, wid = r * 0.6;
      const ang = Math.atan2(bb.vy, bb.vx);
      ctx.save(); ctx.translate(bb.x, bb.y); ctx.rotate(ang);
      ctx.globalAlpha = 0.30; ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, 0, len * 0.58, wid * 1.9, 0, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(len * 0.52, 0); ctx.lineTo(-len * 0.34, wid);
      ctx.lineTo(-len * 0.52, 0); ctx.lineTo(-len * 0.34, -wid);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(len * 0.32, 0, len * 0.10, wid * 0.40, 0, 0, 6.28); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }

    if (k === 'shard') {
      // 碎刃：菱形锐片 + 身后一道短尾 —— 和珠子的区别是「有方向」
      const len = r * 2.5, wid = r * 0.95;
      const ang = Math.atan2(bb.vy, bb.vx);
      ctx.save(); ctx.translate(bb.x, bb.y); ctx.rotate(ang);
      ctx.globalAlpha = 0.26; ctx.strokeStyle = col; ctx.lineWidth = wid * 1.0; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-len * 0.4, 0); ctx.lineTo(-len * 2.0, 0); ctx.stroke();
      ctx.globalAlpha = 0.95; ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(len * 0.78, 0); ctx.lineTo(0, wid);
      ctx.lineTo(-len * 0.42, 0); ctx.lineTo(0, -wid);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(len * 0.18, 0, len * 0.20, wid * 0.32, 0, 0, 6.28); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }

    if (k === 'drop') {
      // 天降：尖端朝下、拖尾在上 —— 尖朝上就成了「往上飞的箭」，方向感全反
      const len = r * 2.2;
      ctx.save(); ctx.translate(bb.x, bb.y);
      ctx.globalAlpha = 0.24; ctx.strokeStyle = col; ctx.lineWidth = r * 0.7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -len * 0.4); ctx.lineTo(0, -len * 2.8); ctx.stroke();
      ctx.globalAlpha = 0.95; ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, len);                                        // 尖端在下
      ctx.quadraticCurveTo(r * 0.92, -len * 0.10, 0, -len * 0.55); // 右侧收上顶
      ctx.quadraticCurveTo(-r * 0.92, -len * 0.10, 0, len);        // 左侧回尖
      ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(0, -len * 0.10, r * 0.22, r * 0.34, 0, 0, 6.28); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }

    if (k === 'mist') {
      // 毒雾：判定半径 16~18 是「碰到就中毒」的范围，不能直接拿来画 ——
      // 10 团实心叠上去就是一堵绿墙，Boss 和玩家全被埋。视觉压到 0.72，
      // 且整体做稀，让下面的东西透得出来：雾要「薄」，才读得出范围。
      const s = bb.seed || 0;
      // 视觉半径刻意大于判定半径（0.78→1.12）：10 团分布在半径 30 的环上、间距只有 19px，
      // 半径 19 的团才叠得成「一片云」；小一档就是一串珠子，雾就没了。
      const vr = r * 1.12;
      // 四层、由外到内递浓：外圈 0.05 几乎透明，边界才软得下来。
      // 三层等浓时会看得出一个个圆瓣（"花椰菜"），那是 alpha 断层的痕迹。
      for (let i = 0; i < 4; i++) {
        const a = s + i * 1.65;
        const ox = Math.cos(a) * vr * 0.34, oy = Math.sin(a) * vr * 0.34;
        ctx.globalAlpha = 0.050 + i * 0.024;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(bb.x + ox, bb.y + oy, vr * (1.00 - i * 0.16), 0, 6.28); ctx.fill();
      }
      // 极淡的边缘线：交代「雾到哪儿为止」，不指望它形成硬边
      ctx.globalAlpha = 0.13; ctx.strokeStyle = col; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(bb.x, bb.y, vr * 0.99, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }

    if (k === 'heavy') {
      // 重珠：珠体外多一圈呼吸环，撞上来之前就有「这一下很沉」的预感
      const pul = 1 + Math.sin((G.time || 0) * 13) * 0.07;
      ctx.globalAlpha = 0.16; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 1.85 * pul, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.72; ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 1.28 * pul, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 0.88, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 0.36, 0, 6.28); ctx.fill();
      return;
    }

    // orb：三层同心 —— 外光晕 / 珠体 / 白芯
    ctx.globalAlpha = 0.16; ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 1.70, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 0.85, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(bb.x, bb.y, r * 0.34, 0, 6.28); ctx.fill();
  }

  // 地面持续区：贴在纸面上的一层，按 0.42 压扁才是「画在地上」（与 rune 同一口径）
  function drawZone(z) {
    const fade = Math.min(1, (z.age || 0) / 0.14) * Math.min(1, z.t / 0.45);
    if (fade <= 0.01) return;
    const R = z.r * (z.kind === 'bind' ? 0.35 + 0.65 * Math.min(1, (z.age || 0) / 0.4) : 1);
    ctx.save();
    ctx.translate(z.x, z.y); ctx.scale(1, 0.42);

    if (z.kind === 'ice') {
      // 冰面：压扁的冷色面 + 六角冰晶
      ctx.globalAlpha = fade * 0.16; ctx.fillStyle = '#8fd8ff';
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.28); ctx.fill();
      ctx.globalAlpha = fade * 0.85; ctx.strokeStyle = '#8fd8ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = fade * 0.55; ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        const a = i * 1.0472;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R * 0.24, Math.sin(a) * R * 0.24);
        ctx.lineTo(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92);
        ctx.stroke();
        // 每根主枝上挑两根支晶，像结出来的冰刺
        const mx = Math.cos(a) * R * 0.58, my = Math.sin(a) * R * 0.58;
        for (const s of [-0.7, 0.7]) {
          ctx.beginPath(); ctx.moveTo(mx, my);
          ctx.lineTo(mx + Math.cos(a + s) * R * 0.20, my + Math.sin(a + s) * R * 0.20);
          ctx.stroke();
        }
      }
    } else if (z.kind === 'vortex') {
      // 漩涡：三道螺旋，随时间转 —— 有旋转才像「在吸」
      const rot = (z.age || 0) * 4.2;
      ctx.globalAlpha = fade * 0.14; ctx.fillStyle = '#c98aff';
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.28); ctx.fill();
      ctx.globalAlpha = fade * 0.8; ctx.strokeStyle = '#c98aff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (let s2 = 0; s2 < 3; s2++) {
        ctx.beginPath();
        const a0 = rot + s2 * 2.094;
        for (let i = 0; i <= 16; i++) {
          const a = a0 + i * 0.22;
          const rr = R * (0.18 + i / 16 * 0.78);
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = fade * 0.9; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, 6.28); ctx.stroke();
    } else {
      // 困阵：阵纹环 + 四向锁链，链条由外朝内收紧
      ctx.globalAlpha = fade * 0.15; ctx.fillStyle = '#ff7ab0';
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.28); ctx.fill();
      ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = '#ff7ab0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = fade * 0.6; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.74, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = fade * 0.85; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.5708 + 0.785;
        const tip = R * (0.62 + 0.30 * Math.min(1, (z.age || 0) / 0.35));
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02);
        ctx.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
        ctx.stroke();
        // 链条末端的钩
        ctx.beginPath(); ctx.arc(Math.cos(a) * tip, Math.sin(a) * tip, R * 0.07, 0, 6.28); ctx.stroke();
      }
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // ---------- 持续型招式的绘制 ----------
  // 分两层画：
  //   drawHazardGround  贴地那层（光环 / 焦痕 / 破土圈）—— 和 zones 一起先铺，压在角色脚下
  //   drawHazardBody    立起来那层（柱身 / 光刃 / 刺尖）—— 在角色之后画，才有"我从光里穿过去"的层次
  // 一个必须守住的原则：**柱身半透明**。不透明的话玩家被自己的躲避特效糊住，看不见脚下站位。
  // 颜色加 alpha：渐变色里要逐 stop 控制透明度（光柱顶部必须真的淡到 0），
  // 只靠 globalAlpha 压整块是不行的。返回 rgba 字符串，仍然会走 inkify 的砍色规则。
  function withAlpha(c, a) {
    if (typeof c !== 'string') return c;
    let m = c.match(/^#([0-9a-f]{6})$/i);
    if (m) {
      const n = parseInt(m[1], 16);
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    }
    m = c.match(/^rgba?\(([^)]+)\)$/i);
    if (m) {
      const q = m[1].split(',').map(v => parseFloat(v));
      return 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',' + a + ')';
    }
    return c;
  }
  function drawHazardGround(h) {
    const fade = Math.min(1, h.age / 0.12) * Math.min(1, h.t / 0.35);
    if (fade <= 0.01) return;
    const col = h.color || '#ffe6a0';
    ctx.save();
    if (h.kind === 'pillar') {
      ctx.translate(h.x, h.y); ctx.scale(1, 0.42);
      const R = h.r, rot = (G.time || 0) * 0.9;
      ctx.globalAlpha = fade * 0.20; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.35, 0, 6.28); ctx.fill();
      ctx.globalAlpha = fade * 0.85; ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = fade * 0.50; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, 6.28); ctx.stroke();
      // 八根短刻痕绕着转：一眼看出「这是布在地上的一座阵」，不是随手一圈
      ctx.globalAlpha = fade * 0.75; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = rot + i * 0.7854;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72);
        ctx.lineTo(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95);
        ctx.stroke();
      }
    } else if (h.kind === 'sweep') {
      // 地面焦痕：跟着光刃走的一道压扁的亮带，让人看出"光是从地面削过去的"
      ctx.translate(h.x, h.y); ctx.scale(1, 0.42);
      const x2 = Math.cos(h.ang) * h.len, y2 = Math.sin(h.ang) * h.len;
      ctx.globalAlpha = fade * 0.16; ctx.strokeStyle = col; ctx.lineWidth = h.r * 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.globalAlpha = fade * 0.52; ctx.lineWidth = h.r * 0.7;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x2, y2); ctx.stroke();
    } else if (h.kind === 'palm') {
      // 巨掌落点：脚下一圈收拢的掌印外环，落地后炸开八道裂纹（墨大夫魔银手 / 蛮胡子托天魔掌）
      ctx.translate(h.x, h.y); ctx.scale(1, 0.42);
      const R = h.r || 60;
      ctx.globalAlpha = fade * 0.30; ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.08, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = fade * 0.55; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.72, 0, 6.28); ctx.stroke();
      if (h.age > 0.2) {
        const q = Math.min(1, (h.age - 0.2) / 0.16);
        const ca = Math.min(1, h.t / 0.25) * (1 - q * 0.35);
        ctx.globalAlpha = 0.62 * ca; ctx.strokeStyle = col; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const a = i * 0.7854 + 0.22;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * R * (0.86 + 0.06 * q), Math.sin(a) * R * (0.86 + 0.06 * q));
          ctx.lineTo(Math.cos(a) * R * (1.22 + 0.30 * q), Math.sin(a) * R * (1.22 + 0.30 * q));
          ctx.stroke();
        }
      }
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // 巨掌手形（Z 版）：掌丘 + 四指 + 拇指 + 手腕，圆头笔触叠出「掌肉」；
  // k=缩放，dark=true 先铺一层暗边作轮廓，false 再叠本色与受光白边；flat=true 是压扁在地上的掌印。
  function drawPalmHand(cx, cy, R, k, alpha, dark, flat, col) {
    if (alpha <= 0.01) return;
    ctx.save(); ctx.translate(cx, cy);
    if (flat) ctx.scale(1, 0.42);
    const u = R * k;
    const base = dark ? '#141824' : (col || '#dfe8f2');
    const wm = dark ? 1.14 : 1;
    const seg = (x0, y0, x1, y1, w, c, al) => {
      ctx.globalAlpha = al * alpha; ctx.strokeStyle = c; ctx.lineWidth = w * u * wm; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0 * u, y0 * u); ctx.lineTo(x1 * u, y1 * u); ctx.stroke();
    };
    // 手腕
    seg(0, 0.40, 0, 0.96, 0.60, base, 0.94);
    // 掌丘
    ctx.globalAlpha = alpha * 0.95; ctx.fillStyle = base;
    ctx.beginPath(); ctx.ellipse(0, 0.02 * u, (dark ? 0.62 : 0.56) * u, (dark ? 0.56 : 0.50) * u, 0, 0, 6.28); ctx.fill();
    // 拇指（自掌侧斜出）
    seg(-0.42, 0.16, -1.02, -0.14, 0.26, base, 0.96);
    // 四指
    const fing = [[-0.40, -0.42, -0.16, -1.18, 0.215], [-0.13, -0.50, -0.05, -1.58, 0.225],
                  [0.14, -0.50, 0.06, -1.52, 0.225], [0.40, -0.42, 0.17, -1.18, 0.20]];
    for (const f of fing) seg(f[0], f[1], f[0] + f[2], f[3], f[4] * 1.9, base, 0.96);
    if (!dark) {
      // 受光：掌丘一道冷白高光 + 每根手指背光侧的细亮线，才有「银」/「金」的厚
      seg(-0.04, 0.22, 0.02, -0.24, 0.26, '#ffffff', 0.26);
      for (const f of fing) seg(f[0] * 0.9 + 0.03, f[1] * 0.6, f[0] + f[2] + 0.03, f[3] + 0.16, f[4] * 0.42, '#ffffff', 0.32);
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawHazardBody(h) {
    const fade = Math.min(1, h.age / 0.10) * Math.min(1, h.t / 0.30);
    if (fade <= 0.01) return;
    const col = h.color || '#ffe6a0';
    const now = G.time || 0;

    if (h.kind === 'palm') {
      // 巨掌：从上方压下来（hitT 内完成），落地后在原地留一枚压扁的掌印慢慢淡掉。
      // 读法三层：上层暗影拖尾 → 本色掌 → 受光白边；落地后掌印压在地面（scaleY 0.42）。
      const R = h.r || 60, hitT = 0.20, dur = Math.max(0.3, h.dur || 0.8);
      const land = Math.min(1, h.age / hitT);
      const ease = 1 - Math.pow(1 - land, 3);
      const outA = Math.min(1, h.t / 0.25);
      if (h.age < hitT + 0.05) {
        const hy = h.y - (1 - ease) * 200;
        const kk = 1.0 + (1 - ease) * 0.16;
        // 拖影：越靠后越淡，读作「从上面压下来」而不是凭空出现
        for (let q = 2; q >= 1; q--) {
          drawPalmHand(h.x, hy - q * (18 + 24 * (1 - ease)), R, kk + q * 0.05, ease * 0.12 * (3 - q), true, false, col);
        }
        drawPalmHand(h.x, hy, R, kk, Math.min(1, ease * 0.62), true, false, col);
        drawPalmHand(h.x, hy, R, kk, ease * 0.82, false, false, col);
      }
      const after = h.age - hitT;
      if (after >= 0) {
        const fa = Math.min(1, 1 - after / Math.max(0.25, dur - hitT)) * outA;
        drawPalmHand(h.x, h.y + 2, R, 1.0, fa * 0.30, true, true, col);
        drawPalmHand(h.x, h.y + 2, R, 1.0, fa * 0.56, false, true, col);
        // 落地一瞬的白闪：落掌那一下最重
        if (after < 0.10) {
          ctx.globalAlpha = (1 - after / 0.10) * 0.34; ctx.fillStyle = '#ffffff';
          ctx.save(); ctx.translate(h.x, h.y); ctx.scale(1, 0.42);
          ctx.beginPath(); ctx.arc(0, 0, R * 1.15, 0, 6.28); ctx.fill(); ctx.restore();
          ctx.globalAlpha = 1;
        }
      }
      return;
    }

    if (h.kind === 'pillar') {
      // 柱身：上宽下窄的锥形光带（光从高处压下来，越往上越散）。
      // 关键做法：**用带 alpha 的渐变色一次铺满**，而不是"整块实色 + globalAlpha"。
      // 后者无论怎么调，顶部都是一条硬横边 —— 那是梯形路径的边缘，不是光该有的收束。
      const H = h.h || 200, R = h.r;
      const wB = R * 0.95, wT = R * 1.52;
      const flick = 0.88 + 0.12 * Math.sin(now * 19 + h.x * 0.1);
      // 注意：砍色规则拦的是 ctx.fillStyle 这个 setter，而 createLinearGradient 里的颜色
      // 在 addColorStop 那一刻就定死了，绕过了拦截。所以渐变的每个 stop 必须显式过一遍
      // inkify —— 否则水墨皮里光柱还是橙的（第一版就踩了这个坑）。
      const A = (a) => inkify(withAlpha(col, a * fade * flick));
      const trap = (wb, wt) => {
        ctx.beginPath();
        ctx.moveTo(h.x - wt, h.y - H); ctx.lineTo(h.x + wt, h.y - H);
        ctx.lineTo(h.x + wb, h.y); ctx.lineTo(h.x - wb, h.y);
        ctx.closePath();
      };
      ctx.save();
      // 外晕：一路淡到 0
      // 【提亮一档】柱身是玩家读「这根柱有多高」的主要依据，但深色地图上外晕
      // 只有 0.35→0.13，混色后和底色明度差太小，柱身整段读不出来。三档各抬约 32%。
      // 内核只抬 6~17%：内核与外晕是叠乘的（0.46 与 0.55 叠后 ≈ 0.76），
      // 两个都提一档会直接糊成实心亮块，把脚下的站位盖掉。
      const g = ctx.createLinearGradient(0, h.y, 0, h.y - H);
      g.addColorStop(0, A(0.46)); g.addColorStop(0.28, A(0.37));
      g.addColorStop(0.62, A(0.18)); g.addColorStop(1, A(0));
      ctx.fillStyle = g; trap(wB, wT); ctx.fill();
      // 内核：窄一半、亮一档，柱子才有"能量的中心"
      const g2 = ctx.createLinearGradient(0, h.y, 0, h.y - H);
      g2.addColorStop(0, A(0.55)); g2.addColorStop(0.34, A(0.40));
      g2.addColorStop(0.70, A(0.14)); g2.addColorStop(1, A(0));
      ctx.fillStyle = g2; trap(wB * 0.42, wT * 0.40); ctx.fill();
      // 三色芯（修罗圣火）：后两色各偏一侧、各占一道窄芯，柱顶同样淡出 ——
      // 不给整根柱换色：三色搅一块会混成灰，要的是「同一柱里并着三道不同色的火」
      for (const st of [[h.c2, -0.36], [h.c3, 0.36]]) {
        if (!st[0]) continue;
        const ox = st[1] * wB, w1 = wB * 0.34, w2 = wT * 0.30;
        const gs2 = ctx.createLinearGradient(0, h.y, 0, h.y - H);
        gs2.addColorStop(0, inkify(withAlpha(st[0], 0.86 * fade * flick)));
        gs2.addColorStop(0.42, inkify(withAlpha(st[0], 0.52 * fade * flick)));
        gs2.addColorStop(1, inkify(withAlpha(st[0], 0)));
        ctx.fillStyle = gs2;
        ctx.beginPath();
        ctx.moveTo(h.x + ox * 1.25 - w2, h.y - H);
        ctx.lineTo(h.x + ox * 1.25 + w2, h.y - H);
        ctx.lineTo(h.x + ox + w1, h.y);
        ctx.lineTo(h.x + ox - w1, h.y);
        ctx.closePath(); ctx.fill();
      }
      // 两侧界线：同样走渐变描边，顶部跟着淡 —— 否则就是两根竖到底的"轨道"
      // 界线是「柱子的边」，抬得最痕（×1.31~1.5）：高度差异最先从这两条斜边读出来。
      const gs = ctx.createLinearGradient(0, h.y, 0, h.y - H);
      gs.addColorStop(0, A(0.72)); gs.addColorStop(0.45, A(0.45));
      gs.addColorStop(0.85, A(0.09)); gs.addColorStop(1, A(0));
      ctx.strokeStyle = gs; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(h.x - wT * 0.995, h.y - H); ctx.lineTo(h.x - wB * 0.995, h.y);
      ctx.moveTo(h.x + wT * 0.995, h.y - H); ctx.lineTo(h.x + wB * 0.995, h.y);
      ctx.stroke();
      // 落点亮斑：光压到地上，脚下那一块必须最亮
      // 这一块几乎不提（×1.06）：它已经是最亮的一层，再抬会把玩家小人烫掉。
      const gb = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, wB * 1.5);
      gb.addColorStop(0, A(0.58)); gb.addColorStop(0.55, A(0.20)); gb.addColorStop(1, A(0));
      ctx.fillStyle = gb;
      ctx.save(); ctx.translate(h.x, h.y); ctx.scale(1, 0.42);
      ctx.beginPath(); ctx.arc(0, 0, wB * 1.5, 0, 6.28); ctx.fill();
      ctx.restore();
      // 上升的碎光：静止的柱子会像贴图
      for (let i = 0; i < 7; i++) {
        const t = ((now * (0.55 + i * 0.07) + i * 0.19) % 1);
        const yy = h.y - t * H * 0.95;
        const spread = (wB * 0.55) * (1 - t * 0.35) + wT * 0.22 * t;
        const xx = h.x + Math.sin(i * 2.4 + now * 1.6) * spread;
        ctx.globalAlpha = 0.70 * fade * Math.sin(t * 3.14);
        ctx.fillStyle = col;
        ctx.fillRect(xx - 1.2, yy - 1.2, 2.4, 2.4);
      }
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }

    if (h.kind === 'sweep') {
      // 光刃：从 Boss 身上扫出去的一道扁刃。
      // 动感不能靠"再画一条错开的刀"——两条细杆并排落在画面上就是两根杆，不是残影。
      // 正确做法是同一把刃按极小角度差连画六层、一层比一层淡，叠成一条被拉长的拖影。
      const x2 = h.x + Math.cos(h.ang) * h.len, y2 = h.y + Math.sin(h.ang) * h.len;
      const drawBand = (ang, alpha, wmul) => {
        const ex = h.x + Math.cos(ang) * h.len, ey = h.y + Math.sin(ang) * h.len;
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        const gc = inkify(col);            // 同上：渐变 stop 不过 setter，必须显式砍色
        const g = ctx.createLinearGradient(h.x, h.y, ex, ey);
        g.addColorStop(0, gc); g.addColorStop(0.22, gc);
        g.addColorStop(0.78, gc); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = alpha; ctx.fillStyle = g;
        // 宽 → 更宽 → 收尖：像刀削出去的一道刃，中段最厚
        const w0 = h.r * 0.60 * wmul, w1 = h.r * 1.65 * wmul;
        const mx = h.x + Math.cos(ang) * h.len * 0.38, my = h.y + Math.sin(ang) * h.len * 0.38;
        ctx.beginPath();
        ctx.moveTo(h.x + nx * w0 * 0.18, h.y + ny * w0 * 0.18);
        ctx.quadraticCurveTo(mx + nx * w1, my + ny * w1, ex, ey);
        ctx.quadraticCurveTo(mx - nx * w1, my - ny * w1, h.x - nx * w0 * 0.18, h.y - ny * w0 * 0.18);
        ctx.closePath(); ctx.fill();
      };
      ctx.save(); ctx.lineCap = 'round';
      const N = 6;
      for (let i = 0; i < N; i++) {
        const q = i / (N - 1);                       // 0 = 最早的一层
        const off = -0.058 * (1 - q);
        // alpha 用「保底 + 上浮」而不是纯幂次：幂次会让中间几层几乎为 0，
        // 层与层之间就露出缝，看着仍像两根分开的杆。
        const al = 0.40 * (0.12 + 0.88 * Math.pow(q, 1.6)) * fade;
        drawBand(h.ang + off, i === N - 1 ? 0.42 * fade : al, i === N - 1 ? 1 : 0.86);
      }
      // 刃线：中心一条细亮线，方向感全靠它
      ctx.globalAlpha = 0.85 * fade; ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(x2, y2); ctx.stroke();
      // 刃头：圆形亮斑，让"扫到哪儿了"一清二楚
      ctx.globalAlpha = 0.75 * fade;
      ctx.beginPath(); ctx.arc(x2, y2, h.r * 0.85, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x2, y2, h.r * 0.38, 0, 6.28); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }

    if (h.kind === 'spike') {
      for (let j = 0; j < h.pts.length; j++) {
        const q = h.pts[j];
        if (q.age <= 0) continue;                     // 还没破土
        const local = q.age - q.d;
        if (local < -0.16) continue;
        // 破土 0.10s 起 → 停 0.26s → 收回去
        const rise = Math.min(1, Math.max(0, (local + 0.16) / 0.10));
        const out = Math.min(1, Math.max(0, (h.t - 0.20) / 0.16));   // 整体快结束时缩回
        const k = rise * (0.35 + 0.65 * out);
        if (k <= 0.02) continue;
        const R = q.r, H = R * (1.55 + 0.35 * ((j % 3) - 1) * 0.4) * k;
        ctx.save();
        // 破土时的地裂圈
        if (rise < 1 || local < 0.05) {
          ctx.globalAlpha = 0.5 * (1 - Math.min(1, rise)) * fade;
          ctx.strokeStyle = col; ctx.lineWidth = 2;
          ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, 0.42);
          ctx.beginPath(); ctx.arc(0, 0, R * (1.5 + rise * 0.9), 0, 6.28); ctx.stroke();
          ctx.restore();
        }
        // 落地阴影：没有它，刺是"浮在地上"的
        ctx.globalAlpha = 0.30 * fade; ctx.fillStyle = '#000000';
        ctx.save(); ctx.translate(q.x, q.y + 2); ctx.scale(1, 0.34);
        ctx.beginPath(); ctx.arc(0, 0, R * 1.15, 0, 6.28); ctx.fill();
        ctx.restore();
        // 三根错开高度的尖刺，中间那根最高 —— 一根会像钉子，三根才像"地从底下裂开"。
        // 用**实心**填充（不再往顶部渐隐）：渐隐会把刺尖化成一缕白烟，
        // 看着是光点不是石头。立体感靠"受光面 + 暗面"两块拼，不靠透明度。
        for (let s = 0; s < 3; s++) {
          const off = (s - 1) * R * 0.54;
          const hh = H * (s === 1 ? 1 : 0.62);
          const wd = R * (s === 1 ? 0.50 : 0.38);
          const tx = q.x + off, ty = q.y - hh;
          ctx.globalAlpha = 0.95 * fade; ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(tx - wd, q.y + 2);
          ctx.lineTo(tx + wd * 0.16, ty);
          ctx.lineTo(tx + wd, q.y + 2);
          ctx.closePath(); ctx.fill();
          // 受光面（左半边）：亮一档，刺才有厚度
          ctx.globalAlpha = 0.34 * fade; ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(tx - wd, q.y + 2);
          ctx.lineTo(tx + wd * 0.16, ty);
          ctx.lineTo(tx - wd * 0.22, q.y + 2);
          ctx.closePath(); ctx.fill();
          // 棱线：一条从尖到底的亮线，尖刺的"尖"全靠它
          ctx.globalAlpha = 0.80 * fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(tx + wd * 0.16, ty); ctx.lineTo(tx - wd * 0.05, q.y + 2); ctx.stroke();
        }
        ctx.restore(); ctx.globalAlpha = 1;
      }
      return;
    }
  }

  // 柱高兜底：Boss 体型越大，光柱越高 —— 但**不做等比放大**。
  // 逻辑屏 480×864、相机把玩家放在画面中部，从玩家脚底往上的可用高度只有 400 上下；
  // 真按体型等比推到 500+，柱顶直接出画 —— 玩家看不到顶端那道收束，
  // 柱子就退化成"从屏幕外插进来的光条"，丢掉"这一片地被一座光柱占了"的形体。
  // 所以区间夹在 185~300：底座拿 r（体型）+ scale（视觉体量）双算，
  // 两者都算是因为有反例 —— 磁光兽 r=26 但 scale 只有 5.6，是本作唯一「碰撞大、看着小」的 Boss。
  function pillarHOf(b) {
    const r = (b && b.r) || 22, sc = (b && b.scale) || 6;
    const h = 200 + (r - 21) * 3.6 + (sc - 5.4) * 2.4;
    return Math.round(Math.max(185, Math.min(300, h)) / 5) * 5;
  }

  function castBossSkill(b, sk, tgt) {
    const p = G.player; if (!p || !b) return;
    const ang = Math.atan2(p.y - b.y, p.x - b.x);
    const _col = duelOn() ? duelSkillColor(b, sk) : '';
    let dmg = bossDmgOf(b, sk);
    // 对决 · 红招 / 黑招伤害按玩家最大气血计（22%–38% / 50%），至少不低于原伤害
    if (duelOn() && duelDanger(_col)) {
      const N = window.DUEL.NUM;
      if (_col === 'black') dmg = Math.max(dmg, p.maxhp * N.black.dmgPct);
      else {
        const kk = sk.k == null ? 0.85 : sk.k;
        let pct = U.clamp(N.red.pctMin + (kk - 0.85) * 0.8, N.red.pctMin, N.red.pctMax);
        // 多段 / 持续型红招按段折算：一次读条里会反复结算的（光柱 / 横扫 / 地刺）与多发落雨 / 冲击波
        // 不按单发 22–38% 叠乘，否则站进去 0.4 秒一 tick 就是满血蒸发。
        const fxk = sk.fx;
        if (fxk === 'pillar' || fxk === 'sweep' || fxk === 'spike') pct *= 0.45;
        else if (fxk === 'rain' || fxk === 'nova') pct *= 0.65;
        dmg = Math.max(dmg, p.maxhp * pct);
      }
    }
    const _e0 = G.ebullets.length, _h0 = G.hazards.length, _z0 = G.zones.length;
    // 起手法阵：Boss 一出手，脚下先亮一圈阵纹 —— 比只有一圈预警环更像"在结印"
    if (window.FX3) FX3.spawn('rune', b.x, b.y + b.r * 0.55, { pal: 'mo', scale: 1 });
    switch (sk.fx) {
      case 'fan':
        // 扇形齐射 = 碎刃：小而快的菱形，沿速度方向拉出短尾，和环射一眼分得开
        aimFan(b.x, b.y, ang, sk.num || 5, sk.spread || 0.2, sk.spd || 220, dmg, sk.kind || 'shard', sk.c);
        Sfx.shoot(); break;
      case 'ring':
        // 环射 = 完整珠：四面八方都有一颗，形状要「饱满」才对得上「一圈打出来」
        ringBurst(b.x, b.y, sk.num || 14, sk.spd || 175, dmg, 'orb', sk.c);
        G.shake = Math.max(G.shake, 5); Sfx.burst(); break;
      case 'beam': {
        const sd = sk.spd || 760, r = sk.r || 11;
        // 贯刺不做成一发子弹：沿射线铺三节，射速够快时看上去就是一道剑光。
        // k:'blade' 让每一节都画成沿速度方向拉长的光带，三节首尾相衔成一道贯刺。
        for (let k = 0; k < 3; k++) {
          G.ebullets.push({ x: b.x + Math.cos(ang) * k * 26, y: b.y + Math.sin(ang) * k * 26, vx: Math.cos(ang) * sd, vy: Math.sin(ang) * sd, r: r - k * 2, dmg: dmg, life: 1.5, k: 'blade', a: ang, c: sk.c });
        }
        G.shake = Math.max(G.shake, 5); Sfx.shoot(); break;
      }
      case 'rain': {
        const n = sk.num || 6, rad = sk.rad || 160;
        for (let k = 0; k < n; k++) {
          const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * rad;
          const tx = p.x + Math.cos(a) * rr, ty = p.y + Math.sin(a) * rr;
          G.ebullets.push({ x: tx, y: ty - 300, vx: 0, vy: 430 + Math.random() * 130, r: sk.r || 10, dmg: dmg, life: 2.2, k: 'drop', a: 1.5708, landY: ty, c: sk.c });
          tellAt(tx, ty, (sk.r || 10) + 18, 0.55, duelDanger(_col) ? (_col === 'black' ? '#b878ff' : '#ff3524') : '#ffb060', duelDanger(_col) ? { col: _col, duelName: sk.n || '' } : null);
        }
        Sfx.burst(); break;
      }
      case 'mist': {
        const n = sk.num || 10;
        for (let k = 0; k < n; k++) {
          const a = k / n * 6.28 + Math.random() * 0.4;
          G.ebullets.push({
            x: b.x + Math.cos(a) * 30, y: b.y + Math.sin(a) * 30,
            vx: Math.cos(a) * (sk.spd || 46), vy: Math.sin(a) * (sk.spd || 46),
            r: sk.r || 17, dmg: dmg, life: sk.dur || 2.6, k: 'mist', a: a, seed: Math.random() * 6.28, c: sk.c
          });
        }
        Sfx.shoot(); break;
      }
      case 'palm': {
        // 巨掌拍落（Z 版）：魔银手（V1C47 墨大夫成名绝技）、托天魔掌（V4C457/475 蛮胡子）。
        // 落点是前摇开始那一刻玩家站的地方；掌从上方压下，落地压出掌印，脚下这一片才结算。
        const tx = (tgt && tgt.x !== undefined) ? tgt.x : p.x;
        const ty = (tgt && tgt.y !== undefined) ? tgt.y : p.y;
        const rad = sk.rad || 60, dur = sk.dur || 0.8;
        addHazard({
          kind: 'palm', x: tx, y: ty, r: rad, t: dur, dur: dur, dmg: dmg,
          tick: sk.tick || 0.9, color: sk.c || '#dfe8f2',
          skN: sk.n, skFx: sk.fx, bossName: b.name, src: b
        });
        G.parts.push({ ring: true, x: tx, y: ty, r: rad * 0.4, maxr: rad * 2.1, life: 0.36, maxlife: 0.36, color: sk.c || '#dfe8f2' });
        G.shake = Math.max(G.shake, 7); Sfx.burst(); break;
      }
      case 'pillar': {
        // 光柱：定桩持续招。柱子落在「前摇开始时玩家站的地方」，所以看见预警圈就得走开。
        // 这是本轮唯一真正持续扣血的招式——不是打一发就走，是"这一片地被占了"。
        // 柱高 sk.h 已按 Boss 体型分档填好（道祖 280 / 大乘 220 / 元婴 200 / 磁光兽 185）；
        // 没填的新 Boss 走 pillarHOf 兜底，不许再回到"所有 Boss 一样高"。
        const tx = (tgt && tgt.x !== undefined) ? tgt.x : p.x;
        const ty = (tgt && tgt.y !== undefined) ? tgt.y : p.y;
        const rad = sk.rad || 46, dur = sk.dur || 1.7;
        // 阶段加高：**同一个 Boss，打到最后柱子更高** —— 不用盯血条也知道它变强了。
        // 二阶段（血量 60%，startPhase2 那条线）+10%；狂暴（血量 30%，和 updateBossKit 的
        // enrage 同一条线）在二阶段基础上再抬，累计 ×1.18。
        // 上限压到 320：道祖原本 280，×1.18=330 会顶进血条。柱高再高也不能压 UI。
        const hBase = sk.h || pillarHOf(b);
        const hMul = (b.hp < b.maxhp * 0.3) ? 1.18 : (b.phase2 ? 1.10 : 1);
        const hFinal = Math.round(Math.min(320, hBase * hMul) / 5) * 5;
        addHazard({
          kind: 'pillar', x: tx, y: ty, r: rad, t: dur, dur: dur, dmg: dmg,
          tick: sk.tick || 0.40, color: sk.c || '#ffe6a0', h: hFinal,
          // 修罗圣火（V4C491–492：乾蓝冰焰 + 玄魂阴火 + 辟邪神雷三色合一）——
          // 后两色做成夹在柱身里的两道窄芯，不给整根柱换色（那是三种颜色搅成灰）
          c2: sk.c2, c3: sk.c3,
          skN: sk.n, skFx: sk.fx, bossName: b.name, src: b
        });
        G.parts.push({ ring: true, x: tx, y: ty, r: rad * 0.35, maxr: rad * 2.3, life: 0.40, maxlife: 0.40, color: '#ffe6a0' });
        G.parts.push({ ring: true, x: tx, y: ty, r: rad * 1.5, maxr: rad * 0.7, life: 0.30, maxlife: 0.30, color: '#fff4d0' });
        G.shake = Math.max(G.shake, 6); Sfx.burst(); break;
      }
      case 'sweep': {
        // 横扫光刃：一道长光带从 Boss 身上扫过去，判定是「线段」不是圆。
        // 玩家能做的只有两件事——绕到背后，或者趁它扫过来之前跑到射程外。
        const len = sk.len || 440, dur = sk.dur || 2.2;
        const half = (sk.arc || 2.0) / 2;
        const a0 = ang - half, a1 = ang + half;
        addHazard({
          kind: 'sweep', x: b.x, y: b.y, r: sk.r || 15, len: len,
          ang: a0, rate: (a1 - a0) / dur, t: dur, dur: dur, dmg: dmg,
          tick: sk.tick || 0.45, color: sk.c || '#ffb060',
          skN: sk.n, skFx: sk.fx, bossName: b.name, src: b
        });
        Sfx.warn(); G.shake = Math.max(G.shake, 5); break;
      }
      case 'spike': {
        // 地刺：从 Boss 脚下朝玩家方向连成一排，按 delay 依次破土 —— 是「追着你冒」的土浪。
        // 每个点位只结算一次，不是持续区：踩中就一下，躲开就没事。
        const dd = U.dist(b.x, b.y, p.x, p.y);
        const total = Math.min(sk.len || 430, dd + 70);
        const n = sk.num || 5, gap = total / n;
        const pts = [];
        for (let k = 0; k < n; k++) {
          const d = gap * (k + 1);
          pts.push({
            x: b.x + Math.cos(ang) * d, y: b.y + Math.sin(ang) * d,
            r: sk.r || 26, d: k * (sk.step || 0.10), age: 0, hit: false
          });
        }
        addHazard({ kind: 'spike', x: b.x, y: b.y, r: 0, t: (sk.dur || 1.3), dur: (sk.dur || 1.3), dmg: dmg, pts: pts, color: sk.c || '#e8c88a', skN: sk.n, skFx: sk.fx, bossName: b.name, src: b });
        Sfx.warn(); break;
      }
      case 'dash':
        // 起势先炸一圈尘：冲撞是「Boss 动了」最强的信号，之前只有一点点零星粒子，压根看不出要冲
        G.parts.push({ ring: true, x: b.x, y: b.y + b.r * 0.45, r: 5, maxr: b.r * 2.2, life: 0.30, maxlife: 0.30, color: '#d8b078' });
        G.parts.push({ ring: true, x: b.x, y: b.y + b.r * 0.45, r: b.r * 1.6, maxr: b.r * 0.8, life: 0.24, maxlife: 0.24, color: '#ffb060' });
        b.dashing = 0.44; b.dashAng = ang; b.dashDist = sk.dist || 4.6; b._dashGap = 0;
        b._dashCol = _col || ''; b._dashDmg = dmg;   // 对决：红 / 黑冲撞撞上玩家按红黑结算
        Sfx.warn(); break;
      case 'blink': {
        const a = Math.random() * 6.28, dd = sk.dist || 190;
        const ox = b.x, oy = b.y;
        b.x = p.x + Math.cos(a) * dd; b.y = p.y + Math.sin(a) * dd;
        // 原地炸开 + 落点收拢：让「消失—出现」被看见。只抖屏的话，Boss 只是忽然换了位置。
        // 这里不用 pixelfx 的 poof：它是像素风放射爆炸，放大到 Boss 尺寸就是一颗发光球，
        // 和 Boss 自己的笔触不是一套。改用同心环，同源、也看得懂。
        G.parts.push({ ring: true, x: ox, y: oy, r: b.r * 1.9, maxr: 5, life: 0.36, maxlife: 0.36, color: '#b98aff' });
        G.parts.push({ ring: true, x: ox, y: oy, r: b.r * 1.2, maxr: 3, life: 0.30, maxlife: 0.30, color: '#f2dcff' });
        G.parts.push({ ring: true, x: b.x, y: b.y, r: 4, maxr: b.r * 2.1, life: 0.36, maxlife: 0.36, color: '#b98aff' });
        G.parts.push({ ring: true, x: b.x, y: b.y, r: 3, maxr: b.r * 1.1, life: 0.30, maxlife: 0.30, color: '#f2dcff' });
        G.shake = Math.max(G.shake, 6); Sfx.burst(); break;
      }
      case 'summon': {
        // 地图上写了 summon:'' 或 noSummon 的 Boss 一律不召群（教学关靠这个关掉添兵）。
        // 招式表不能绕过这条：否则「山贼头目不召群」会被通用魔修招式重新打开。
        if (b.noSummon || b.summon === '') break;
        // 专属招式表：召什么由招式定（虫母召虫、蛛母召子）；
        // 通用同族表：沿用地图上配的召唤物，别把"海兽"改成"狼"。
        const st = b.kitNamed ? (sk.type || 'ghoul') : ((b.summon && b.summon !== '') ? b.summon : (sk.type || 'ghoul'));
        if (summonAt(b, st, sk.num || 2, sk.cap || 4)) bsubNote(b.name + ' · ' + sk.n);
        break;
      }
      case 'trap':
        // 困阵：地上升起一圈阵纹，人站里面挪不动 —— 之前只扣血弹一行字，玩家完全看不出被打
        if (sk.dur) p.rootT = Math.max(p.rootT || 0, sk.dur);
        hitPlayer(dmg, sk, b);
        hurtAlliesAll(dmg);   // 第118轮：困阵是全场招，随行者也吃
        addZone(p.x, p.y, sk.rad || 58, Math.max(1.2, (sk.dur || 1.2) + 0.5), 'bind', { slow: 0.34 });
        spawnText(p.x, p.y - 34, sk.n, '#ff7ab0', 13); Sfx.warn(); break;
      case 'chill':
        if (sk.dur) { p.slowT = Math.max(p.slowT || 0, sk.dur); p.slowK = sk.slow || 0.45; }
        hitPlayer(dmg, sk, b);
        hurtAlliesAll(dmg);   // 第118轮：寒气罩全场
        addZone(p.x, p.y, sk.rad || 88, 2.4, 'ice', { slow: sk.slow || 0.45 });
        spawnText(p.x, p.y - 34, sk.n, '#8fd8ff', 13); Sfx.warn(); break;
      case 'pull': {
        const dd = U.dist(p.x, p.y, b.x, b.y) || 1;
        const mv = Math.min(sk.dist || 80, Math.max(0, dd - 70));
        p.x += (b.x - p.x) / dd * mv; p.y += (b.y - p.y) / dd * mv;
        // 漩涡：画在「被拽向的地方」，看得见"有东西在吸我"
        addZone(b.x, b.y, sk.rad || 108, 1.15, 'vortex', { pull: 62 });
        hitPlayer(dmg, sk, b); hurtAlliesAll(dmg); G.shake = Math.max(G.shake, 5); Sfx.warn(); break;
      }
      case 'nova':
        // 爆发 = 重珠：珠子更大、带一圈脉动外环，撞上来有「这一下很重」的预感
        // c（Z 版补）：招式自带色 —— 天罗真雷（V4C487–488）的紫色雷云与紫色雷珠
        ringBurst(b.x, b.y, sk.num || 18, sk.spd || 190, dmg, 'heavy', sk.c);
        G.parts.push({ ring: true, x: b.x, y: b.y, r: 10, maxr: (sk.rad || 150) * 0.9, life: 0.42, maxlife: 0.42, color: sk.c || '#ff9a4a' });
        if (U.dist(p.x, p.y, b.x, b.y) < (sk.rad || 150)) hitPlayer(Math.round(dmg * 1.4), sk, b);
        hurtAllyAt(b.x, b.y, sk.rad || 150, Math.round(dmg * 1.4));   // 第118轮：爆发波及随行者
        G.shake = Math.max(G.shake, 10); Sfx.burst(); break;
      case 'heal': {
        const add = Math.round(b.maxhp * (sk.pct || 0.04));
        b.hp = Math.min(b.maxhp, b.hp + add);
        spawnText(b.x, b.y - b.r - 26, sk.n + ' · 回气 ' + add, '#ffdd66', 12);
        Sfx.buff(); break;
      }
    }
    // 对决：给这次出招新生的弹幕 / 地面招式 / 持续区打上颜色标签（红黑招受击时走专属判定）
    if (duelOn() && _col) {
      for (let i = _e0; i < G.ebullets.length; i++) { const b2 = G.ebullets[i]; if (b2 && b2.dcol == null) b2.dcol = _col; }
      for (let i = _h0; i < G.hazards.length; i++) { const h2 = G.hazards[i]; if (h2 && h2.dcol == null) h2.dcol = _col; }
      for (let i = _z0; i < G.zones.length; i++) { const z2 = G.zones[i]; if (z2 && z2.dcol == null) z2.dcol = _col; }
    }
    // 对决 P2：敌人出蓝 / 黑招消耗自身杀气（护体灵光）—— 蓝扣 4% / 黑扣 10%，越凶越虚
    if (duelOn() && b && b.ward > 0 && (_col === 'blue' || _col === 'black')) {
      const _N = window.DUEL.NUM;
      duelWardCut(b, _col === 'black' ? _N.black.wardCost : _N.blue.wardCost, _N.break.stun);
    }
  }
  // 招式轮转：每招各算各的冷却，同一时刻只出一招（pending 是前摇）。
  // 前摇期间头顶报招式名 + 地上亮预警圈 —— 原著里高手出招也有兆头，玩家该有那半秒反应。
  // —— 对决 P2：挂了 b.duel 的 Boss / 精英改走「连段模板」状态机（见下），原随机冷却路径保留给非对决模式。
  function duelSeqOf(b) {
    if (!b._seq) b._seq = {
      id: '', steps: [], i: 0, t: 0, wind: false, lastId: '',
      cd: U.rand(window.DUEL.SEQ.firstCd.min, window.DUEL.SEQ.firstCd.max),
      blackCd: U.rand(window.DUEL.SEQ.blackCd.min, window.DUEL.SEQ.blackCd.max),
      level: (b.duel && b.duel.level) || 'boss', p2: false, cdAfter: 2.0, stepGap: 0.4
    };
    return b._seq;
  }
  function duelSeqFinish(b) {
    const st = b._seq; if (!st) return;
    st.steps = []; st.i = 0; st.id = ''; st.wind = false;
    st.cd = st.cdAfter || 2.0;
  }
  function duelSeqAdvance(b) {
    const st = b._seq; if (!st || !st.steps || !st.steps.length) return;
    st.wind = false;
    st.i++;
    if (st.i >= st.steps.length) { duelSeqFinish(b); return; }
    st.t = st.stepGap || 0.4;
  }
  // 起一段：前摇 + 预警圈 + 招名飘字（与旧 updateBossKit 同一套表现；红 / 黑走红圈闪圈，蓝走蓝圈）
  // 返回 true = 已进入前摇或已瞬发；false = 红令牌被占，先压着等
  function duelSeqBegin(b, st, idx) {
    const list = b.kit.skills, sk = list[idx];
    if (!sk) { duelSeqAdvance(b); return true; }
    const pl = G.player;
    const _dcol = duelOn() ? duelSkillColor(b, sk) : '';
    const _dred = duelDanger(_dcol);
    const _dblue = (_dcol === 'blue');
    if (_dred && duelRedBlocked()) { st.t = 0.2; return false; }   // 红令牌被占（别的红 / 黑读条或全局间隔）
    const N = window.DUEL.NUM;
    let tele = sk.tele === undefined ? 0.5 : sk.tele;
    if (_dred) tele = Math.max(tele, N.red.teleMin);
    else if (_dblue) tele = Math.max(tele, N.blue.teleMin);
    // 蓄势规则：可断的领招前摇加长 teleAdd，并把「可断」挂在 pending 上（前摇里打够血/打出硬直就断）
    let _inter = false;
    if (b.plan && b.plan.r === 'interrupt' && b.planRule && tele > 0.02 && BOSS_PLAN_LEAD_FX[sk.fx]) {
      tele += (b.planRule.teleAdd || 0.22);
      _inter = true;
    }
    if (tele > 0.02) {
      // 定桩类（光柱/地刺/巨掌）的落点是"前摇开始那一刻玩家站的地方"，预警圈就必须画在落点上
      const needTgt = (sk.fx === 'pillar' || sk.fx === 'spike' || sk.fx === 'palm');
      const _tcol = _dred ? (_dcol === 'black' ? '#b878ff' : '#ff3524') : (_dblue ? '#5ea8ff' : '#ff7a52');
      const _ttag = _dred ? { col: _dcol, duelName: sk.n || '' } : (_dblue ? { col: 'blue', duelName: sk.n || '' } : null);
      if (needTgt && pl) {
        const tg = { x: pl.x, y: pl.y };
        b.pending = { sk: sk, t: tele, tgt: tg, inter: _inter, dmg: 0 };
        tellAt(tg.x, tg.y, sk.fx === 'spike' ? (sk.r || 26) * 1.6 : (sk.rad || 46) + 12, tele, _tcol, _ttag);
      } else {
        b.pending = { sk: sk, t: tele, inter: _inter, dmg: 0 };
        tellAt(b.x, b.y, sk.fx === 'rain' ? 0 : (sk.rad || 130), tele, _tcol, _ttag);
      }
      const _slab = _dred ? ((sk.n || '') + ' · ' + (_dcol === 'black' ? '全力' : '必杀'))
        : _dblue ? ((sk.n || '') + ' · 重招')
          : ((sk.n || '') + (_inter ? ' · 可断' : ''));
      spawnText(b.x, b.y - b.r * 1.6 - 16, _slab,
        _dred ? (_dcol === 'black' ? '#c79bff' : '#ff5a48') : (_dblue ? '#8fc8ff' : (_inter ? '#7fe0a0' : '#ffc46a')),
        _dred ? 15 : 12, _dred ? { punch: true, stroke: true } : undefined);
      if (_dred) {
        // 红 / 黑读条：清零闪身 CD（每张红招一次，玩家不会因为刚躲完普攻而闪不掉）
        G.dashCd = 0;
        G.flash = Math.max(G.flash || 0, 0.16);
        Sfx.warn();
      }
      st.wind = true;
      return true;
    }
    castBossSkill(b, sk);
    duelSeqAdvance(b);
    return true;
  }
  function duelBossKitUpdate(b, kit, dt) {
    const list = kit.skills, pl = G.player;
    const DM = window.DUEL, SQ = DM.SEQ;
    const st = duelSeqOf(b);
    // 换牌：二阶段生效 / 失效时按新牌重选下一套（进行中的连段截断，避免拿旧颜色起手）
    const _p2 = !!(b.phase2 && b.duel._p2);
    if (st.p2 !== _p2) {
      st.p2 = _p2;
      if (st.steps.length) { st.steps = []; st.i = 0; st.wind = false; st.id = ''; }
      st.cd = Math.min(st.cd || 0.5, 0.6); st.t = 0;
    }
    // 蓄势中的一段被「断招」打断（pending 没了，又没轮到下一段）→ 这套作废，短冷却后重新起手
    if (st.wind && !b.pending) { st.steps = []; st.i = 0; st.wind = false; st.id = ''; st.cd = 0.8; }
    if (b.pending) return;
    if (b.dashing > 0) return;
    if (st.steps.length && st.i < st.steps.length) {
      st.t -= dt;
      if (st.t > 0) return;
      duelSeqBegin(b, st, st.steps[st.i]);
      return;
    }
    st.cd -= dt; st.blackCd -= dt;
    if (st.cd > 0) return;
    const tpls = duelTemplatesOf(b) || [];
    const blk = b.duel ? b.duel.black : -1;
    // 黑光：不排队，独立起手（插在两套之间）；令牌被占就等
    if (blk >= 0 && blk < list.length && st.blackCd <= 0 && !duelRedBlocked()) {
      const cfgB = SQ[st.level === 'elite' ? 'elite' : 'boss'];
      st.id = 'K'; st.steps = [blk]; st.i = 0; st.t = 0.12; st.wind = false;
      st.cdAfter = Math.max(1.8, cfgB.cdBlue);
      st.blackCd = U.rand(SQ.blackCd.min, SQ.blackCd.max) * (b.phase2 ? DM.NUM.phase2.cdMul : 1);
      st.stepGap = U.rand(SQ.stepGap.min, SQ.stepGap.max);
      return;
    }
    // 可行模板：红尾要求红令牌空闲（被占就先不起红尾套，改起蓝尾套或等着）
    const okT = [];
    for (let k = 0; k < tpls.length; k++) {
      const t = tpls[k];
      if (!t || t.coda == null) continue;
      if (t.color === 'red' && duelRedBlocked()) continue;
      okT.push(t);
    }
    if (!okT.length) return;
    // 选套：避开上一套；远处偏无 lead 的（远程 / 突进单发），近处偏带 lead 的近战连段
    const dist = pl ? U.dist(pl.x, pl.y, b.x, b.y) : 200;
    let pool = okT.filter(t => t.id !== st.lastId);
    if (!pool.length) pool = okT;
    const near = pool.filter(t => t.lead && t.lead.length);
    const far = pool.filter(t => !t.lead || !t.lead.length);
    if (dist > 260 && far.length) pool = far;
    else if (dist < 200 && near.length) pool = near;
    const pick = pool[(Math.random() * pool.length) | 0];
    if (!pick) return;
    st.id = pick.id; st.lastId = pick.id;
    st.steps = (pick.lead || []).concat([pick.coda]);
    st.i = 0; st.t = 0; st.wind = false;
    st.cdAfter = (pick.cd || 2.2) * (b.phase2 ? DM.NUM.phase2.cdMul : 1) + U.rand(0, 0.5);
    st.stepGap = U.rand(SQ.stepGap.min, SQ.stepGap.max);
  }
  function updateBossKit(b, kit, dt) {
    const list = kit.skills;
    const pl = G.player;          // updateBossKit 是独立函数，本作用域里没有 p
    const _duelSeq = duelOn() && b.duel && b.duel.colors && b.duel.colors.length === list.length;
    if (b.pending) {
      b.pending.t -= dt;
      if (b.pending.t <= 0) {
        const s = b.pending.sk, tg = b.pending.tgt;
        b.pending = null;
        castBossSkill(b, s, tg);
        if (_duelSeq) duelSeqAdvance(b);   // 对决连段：这一段落地 → 轮到下一段（或收尾进冷却）
      }
    }
    if (b.dashing > 0) {
      b.dashing -= dt;
      b.x += Math.cos(b.dashAng) * b.spd * (b.dashDist || 4.6) * dt;
      b.y += Math.sin(b.dashAng) * b.spd * (b.dashDist || 4.6) * dt;
      if (Math.random() < 0.6) G.parts.push({ x: b.x + U.rand(-10, 10), y: b.y + U.rand(-10, 10), vx: 0, vy: 0, life: 0.3, maxlife: 0.3, size: 5, color: '#9a8360' });
      // 沿途留残影环：单靠零星灰尘，一帧就看不出「它刚扫过去一条线」
      b._dashGap = (b._dashGap || 0) - dt;
      if (b._dashGap <= 0) {
        b._dashGap = 0.055;
        G.parts.push({ ring: true, x: b.x, y: b.y + b.r * 0.35, r: b.r * 0.95, maxr: b.r * 1.3, life: 0.26, maxlife: 0.26, color: '#a89060' });
      }
      if (b.dashing <= 0) { b._dashCol = ''; b._dashDmg = 0; }   // 冲撞结束：红黑结算也随之收掉
    }
    if (_duelSeq) { duelBossKitUpdate(b, kit, dt); return; }
    for (let i = 0; i < list.length; i++) {
      const sk = list[i];
      b.cds[i] = (b.cds[i] || 0) - dt;
      if (b.cds[i] > 0 || b.pending) continue;
      b.cds[i] = (sk.cd || 6) * (b.phase2 ? 0.72 : 1);   // 二阶段整体加快，跟旧版节奏一致
      let tele = sk.tele === undefined ? 0.5 : sk.tele;
      // 蓄势规则：可断的领招前摇加长 teleAdd，并把「可断」挂在 pending 上（前摇里打够血/打出硬直就断）
      let _inter = false;
      if (b.plan && b.plan.r === 'interrupt' && b.planRule && tele > 0.02 && BOSS_PLAN_LEAD_FX[sk.fx]) {
        tele += (b.planRule.teleAdd || 0.22);
        _inter = true;
      }
      if (tele > 0.02) {
        // 定桩类（光柱/地刺/巨掌）的落点是"前摇开始那一刻玩家站的地方"，预警圈就必须画在落点上，
        // 而不是画在 Boss 脚下 —— 画错了玩家根本不知道该躲哪儿。
        const needTgt = (sk.fx === 'pillar' || sk.fx === 'spike' || sk.fx === 'palm');
        if (needTgt && pl) {
          const tg = { x: pl.x, y: pl.y };
          b.pending = { sk: sk, t: tele, tgt: tg, inter: _inter, dmg: 0 };
          tellAt(tg.x, tg.y, sk.fx === 'spike' ? (sk.r || 26) * 1.6 : (sk.rad || 46) + 12, tele, '#ff7a52');
        } else {
          b.pending = { sk: sk, t: tele, inter: _inter, dmg: 0 };
          tellAt(b.x, b.y, sk.fx === 'rain' ? 0 : (sk.rad || 130), tele, '#ff7a52');
        }
        spawnText(b.x, b.y - b.r * 1.6 - 16, (sk.n || '') + (_inter ? ' · 可断' : ''), _inter ? '#7fe0a0' : '#ffc46a', 12);
      } else {
        castBossSkill(b, sk);
      }
      break;   // 一帧只起一招，别让两招前摇叠在一起
    }
  }
  function updateBoss(dt) {
    const b = G.boss, p = G.player;
    // 兜底：active 为真却没有 Boss 实体时（联机进度同步的边界情况）直接收摊，别崩
    if (!b) { G.bossActive = false; return; }
    b.t += dt; if (b.hitFlash > 0) b.hitFlash -= dt;
    bossPlanTick(b, dt);   // 战法计时（狂性 / 反噬 / 遁影 / 回光 / 羁绊）

    // 二阶段演出期间：定身、不攻击、不吃碰撞
    if (b.phaseT > 0) { b.phaseT -= dt; return; }

    // 弹反反震打出的硬直：Boss 也会被打断。
    // 原来 stunT 只在小怪循环里结算，Boss 根本没有这一路 —— 于是「反震让 Boss 硬直」是句空话，
    // 玩家格开 Boss 大招后它照样抬手就还手。这里补上，并给一点抖动表示「被打懵了」。
    if (b.stunT > 0) {
      b.stunT -= dt;
      b.hitFlash = Math.max(b.hitFlash || 0, 0.12);
      if (Math.random() < 0.5) {
        G.parts.push({ x: b.x + U.rand(-b.r, b.r), y: b.y - b.r * 0.4 + U.rand(-8, 8), vx: U.rand(-40, 40), vy: U.rand(-70, -20), life: 0.3, maxlife: 0.3, size: 3, color: '#ffd88a' });
      }
      if (b.stunT > 0) return;
      b.stunT = 0;
    }

    const phase2 = b.phase2;
    const enrage = b.hp < b.maxhp * 0.3;
    const mul = phase2 ? (enrage ? 1.75 : 1.5) : (enrage ? 1.4 : 1);
    const spd = b.spd * mul * bossPlanSpdMul(b);
    const ang = Math.atan2(p.y - b.y, p.x - b.x);
    const d = U.dist(p.x, p.y, b.x, b.y);
    let mv = 0; if (d > 180) mv = 1; else if (d < 120) mv = -0.6;
    b.x += Math.cos(ang) * spd * mv * dt; b.y += Math.sin(ang) * spd * mv * dt;

    if (b.kit) {
      // 有招式表就走招式表（原著招式 + 前摇 + 伤害系数），下面四系只作没有表的兜底
      updateBossKit(b, b.kit, dt);
    } else if (b.kind === 'beast') {
      // 冲撞突进
      b.dashT -= dt;
      if (b.dashT <= 0) { b.dashing = 0.42; b.dashT = phase2 ? 2.3 : 3.6; b.dashAng = ang; Sfx.warn(); }
      if (b.dashing > 0) {
        b.dashing -= dt;
        b.x += Math.cos(b.dashAng) * spd * 4.4 * dt;
        b.y += Math.sin(b.dashAng) * spd * 4.4 * dt;
        if (Math.random() < 0.6) G.parts.push({ x: b.x + U.rand(-10, 10), y: b.y + U.rand(-10, 10), vx: 0, vy: 0, life: 0.3, maxlife: 0.3, size: 5, color: '#9a8360' });
      }
      // 嚎叫召群：召什么由地图的 boss.summon 决定，横幅用 boss 自己的名字
      // （原先是写死的「狼妖」，于是石人、墨蛟、灵猿全都在「嚎叫召狼」）
      b.sumT -= dt;
      if (b.sumT <= 0) {
        b.sumT = phase2 ? 7.5 : 10.5;
        if (b.summon && summonAt(b, b.summon, phase2 ? 3 : 2, phase2 ? 9 : 6)) bsubNote(b.name + ' · 嚎叫召群');
      }
      if (phase2) {
        b.burstT -= dt;
        if (b.burstT <= 0) { b.burstT = 3.4; ringBurst(b.x, b.y, 14, 185, bShot(b, 0.28)); G.shake = 6; Sfx.burst(); }
      }
    } else if (b.kind === 'mo') {
      // 散射
      const shootInt = phase2 ? (enrage ? 0.9 : 1.1) : (enrage ? 1.3 : 1.8);
      const n = phase2 ? (enrage ? 11 : 9) : (enrage ? 7 : 5);
      b.shootT -= dt;
      if (b.shootT <= 0) {
        b.shootT = shootInt;
        aimFan(b.x, b.y, Math.atan2(p.y - b.y, p.x - b.x), n, phase2 ? 0.26 : 0.18, 190, bShot(b, 0.42));
        Sfx.shoot();
      }
      // 瞬移 + 环形弹幕
      b.teleT -= dt;
      if (b.teleT <= 0) {
        b.teleT = phase2 ? 4 : 6;
        const a = Math.random() * 6.28;
        b.x = p.x + Math.cos(a) * 180; b.y = p.y + Math.sin(a) * 180;
        ringBurst(b.x, b.y, phase2 ? 14 : 10, 150, bShot(b, 0.28));
        G.shake = 6; Sfx.burst();
      }
      // 召唤尸傀（boss.summon 为空串表示「这一只不召群」，与 beast 分支口径一致；教学关靠这个关掉召群）
      b.sumT -= dt;
      if (b.sumT <= 0) {
        b.sumT = phase2 ? 7 : 9;
        if (!b.noSummon) summonAt(b, 'ghoul', phase2 ? 3 : 2, phase2 ? 5 : 4);
      }
      if (phase2) {
        b.burstT -= dt;
        if (b.burstT <= 0) { b.burstT = 3.2; ringBurst(b.x, b.y, 16, 170, bShot(b, 0.28)); G.shake = 5; Sfx.burst(); }
      }
    } else if (b.kind === 'swarm') {
      // 螺旋弹幕
      b.ang += dt * (phase2 ? 2.7 : 1.9);
      b.shootT -= dt;
      if (b.shootT <= 0) {
        b.shootT = phase2 ? 0.22 : 0.32;
        const arms = phase2 ? 4 : 3;
        for (let k = 0; k < arms; k++) {
          const a = b.ang + k * Math.PI * 2 / arms;
          G.ebullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * 155, vy: Math.sin(a) * 155, r: 6, dmg: bShot(b, 0.8), life: 4.5 });
        }
      }
      // 躲远、召虫
      if (d < 150) { b.x -= Math.cos(ang) * spd * 0.9 * dt; b.y -= Math.sin(ang) * spd * 0.9 * dt; }
      b.sumT -= dt;
      if (b.sumT <= 0) { b.sumT = phase2 ? 6.5 : 9.5; summonAt(b, 'bat', phase2 ? 4 : 3, phase2 ? 12 : 9); }
      if (phase2) {
        b.burstT -= dt;
        if (b.burstT <= 0) { b.burstT = 3.8; ringBurst(b.x, b.y, 18, 165, bShot(b, 0.26)); G.shake = 5; Sfx.burst(); }
      }
    } else {
      // blood：瞬移 + 交错弹幕 + 血环
      b.shootT -= dt;
      if (b.shootT <= 0) {
        b.shootT = phase2 ? 0.85 : 1.25;
        const base = Math.atan2(p.y - b.y, p.x - b.x);
        if (Math.random() < 0.5) aimFan(b.x, b.y, base, phase2 ? 9 : 7, 0.2, 210, bShot(b, 0.42));
        else ringBurst(b.x, b.y, phase2 ? 16 : 12, 165, bShot(b, 0.28));
        Sfx.shoot();
      }
      b.teleT -= dt;
      if (b.teleT <= 0) {
        b.teleT = phase2 ? 3.6 : 5.4;
        const a = Math.random() * 6.28;
        b.x = p.x + Math.cos(a) * 190; b.y = p.y + Math.sin(a) * 190;
        G.shake = 7; Sfx.burst();
      }
      b.sumT -= dt;
      if (b.sumT <= 0) { b.sumT = phase2 ? 8 : 11; summonAt(b, 'assassin', phase2 ? 3 : 2, phase2 ? 6 : 4); }
      if (phase2) {
        b.burstT -= dt;
        if (b.burstT <= 0) { b.burstT = 2.8; ringBurst(b.x, b.y, 18, 190, bShot(b, 0.28)); G.shake = 6; Sfx.burst(); }
      }
    }

    // 贴身碰撞与招式同档：突进扑到人身上也必须真疼，否则「躲突进」没有意义
    if (U.dist(p.x, p.y, b.x, b.y) < b.r + p.r) {
      if (duelOn() && b._dashCol && b.dashing > 0) hitPlayer(Math.max(bShot(b, 1), b._dashDmg || 0), { n: '', dcol: b._dashCol }, b);
      else hitPlayer(bShot(b, 1), b, b);
    }
    hurtAllyAt(b.x, b.y, b.r, bShot(b, 1));   // 第118轮：Boss 撞到随行者也算
    b._flip = p.x < b.x;
  }
  function onBossDead() {
    const _deadBoss = G.boss;
    const name = _deadBoss ? _deadBoss.name : '妖首';
    // 主线 Boss 倒下：先结算彩头条件与保底战利品（孤立 / 清场要在 G.enemies 清空前数）
    if (_deadBoss && _deadBoss.plan) bossPlanOnDead(_deadBoss);
    G.bossActive = false; G.boss = null;
    // 多 Boss：本图还有 extraBoss 未出场，先洒一小波灵石，再续战下一只（不结算）
    const eb = (G.map && G.map.extraBoss) || null;
    if (eb && (G.extraIdx || 0) < eb.length) {
      const cfg = eb[G.extraIdx++];
      G.shake = 16; G.flash = 0.7; G.hitStop = 0.1;
      for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, dd = U.rand(20, 140); G.gems.push({ x: G.player.x + Math.cos(a) * dd, y: G.player.y + Math.sin(a) * dd, r: 5, val: 4 }); }
      // 战斗字幕：先放旧 Boss 伏诛句，再切续战 Boss 的现身句（别让后一条立刻把前一条冲掉）
      battleSub('kill', { boss: name, note: name + ' 已伏诛 · ' + cfg.name + ' 现身', ms: 2000 });
      spawnBossFrom(cfg, true, 'extra', true);
      clearTimeout(battleSub._extraT);
      battleSub._extraT = setTimeout(function () {
        if (G.state === 'play' && G.boss && G.boss.name === cfg.name) battleSub('extra', { boss: cfg.name });
      }, 2100);
      return;
    }
    G.shake = 18; G.flash = 0.85; G.hitStop = 0.14;
    // 灵石与道具洒落，稍后随结局对话自动收取
    for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, dd = U.rand(20, 150); G.gems.push({ x: G.player.x + Math.cos(a) * dd, y: G.player.y + Math.sin(a) * dd, r: 5, val: 5 }); }
    for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, dd = U.rand(30, 180); dropStone(G.player.x + Math.cos(a) * dd, G.player.y + Math.sin(a) * dd, 4); }
    // 灵界抢的是灵物，不是法器：成品洒落减半，材料相应补上
    const ling = inLingjie();
    const lootN = Math.round((8 + (G.diff && G.diff.rarity ? G.diff.rarity * 2 : 0)) * (ling ? 0.5 : 1));
    for (let i = 0; i < lootN; i++) { const a = Math.random() * 6.28, dd = U.rand(30, 190); dropLoot(G.player.x + Math.cos(a) * dd, G.player.y + Math.sin(a) * dd, 2); }
    dropMat(G.player.x, G.player.y, Math.round((6 + (G.diff && G.diff.rarity ? 2 : 0)) * (ling ? 1.8 : 1)));
    // 破境药材：这一趟没落完的，Boss 一倒全补齐 —— 打完就够开炉
    if (alchLeft() > 0) alchGrant(alchLeft());
    G.enemies.length = 0;
    // 替代胜利条件（守阵 / 潜入）：Boss 倒下不等于这一关结束。原著里守阁人退了，
    // 警钟和魔族大军还在，韩立仍得等到手/守满才走。所以这里只收战利品，不接收尾。
    if (G.modeRun) {
      G.vacuumT = 1.2;
      battleSub('kill', { boss: name, note: name + ' 已伏诛 · ' + (G.modeRun.tip || '这一关还没完') });
      Sfx.levelup();
      return;
    }
    G.vacuumT = 1.7; G.pendingEnding = true;
    // 伏诛演出（20261219I）：主 Boss 倒下这一瞬的收刀定格（斜墨斩 + 朱印 + 该图原著伏诛句）
    killScenePlay(name, killQuoteOf(G.mapId || (G.map && G.map.id) || ''));
    battleSub('kill', { boss: name, note: name + ' 已伏诛 · 收取战利品' }); Sfx.levelup();
  }

  // ---------- 生成调度 ----------
  // 旧逻辑是「按时间硬刷」：1 只/秒起步，110 秒时 3 只/秒，跟玩家打得快慢无关。
  // 实测（qa/pacing.mjs）：玩家每秒只能清 0.4~1.3 只，刷怪 1~3 只/秒，缺口只增不减，
  // 几十秒后场上堆到 77~126 只（开无敌测的上限）—— 那不是「怪多」，是「被淹」。
  // 现在改成缺口驱动：场上少于目标就补，补到目标就停。怪的数量跟着玩家清场能力走，
  // 玩家变强 → 场上自动变挤 → 压力回到「打得爽」而不是「被围死」。
  const PACK_MIN = 8;      // 开局让玩家看到的量（够打，又不至于一进来就被围）
  const PACK_MAX = 26;     // 单屏同时压多少只：再多就只剩躲，没有打
  const PACK_GROW = 0.16;  // 每秒抬高多少目标（110 秒的图正好爬到上限）
  const PACK_HARD = 44;    // 硬顶：难度系数叠上去也不许超过这个数（性能与可读性）
  function budget() {
    const t = G.time;
    const interval = Math.max(0.30, 0.9 - t * 0.0032);
    const cnt = curDiff().cnt || 1;
    // 教学关可单独压低同屏上限（map.packMax）：首关不靠数量堆压力，先让新手站得住
    const cap = (G.map && G.map.packMax) || PACK_MAX;
    const want = Math.min(PACK_HARD, Math.min(cap, PACK_MIN + t * PACK_GROW) * cnt);
    // 词缀「妖潮」把同屏目标抬一档（×1.12，四舍五入以后基本感觉不到，但一直存在）
    const w = (G.affix && G.affix.packMul) ? Math.min(PACK_HARD, Math.round(want * G.affix.packMul)) : want;
    const gap = w - G.enemies.length;
    // 只补缺口的一半、单拍最多 6 只：一次灌满会把画面瞬间糊住
    const batch = Math.max(0, Math.min(6, Math.round(gap * 0.5)));
    return { interval, batch };
  }
  function pickType() {
    const pool = (G.map && G.map.enemies && G.map.enemies.length) ? G.map.enemies : ['wolf', 'snake', 'bat'];
    let n = 2 + Math.floor(G.time / 55);
    n = Math.min(pool.length, Math.max(2, n));
    return U.pick(pool.slice(0, n));
  }
  function spawnDirector(dt) {
    if (G.spawnOff) return;   // 回归专用：冻结刷怪，便于隔离测量单只敌人的索敌 / 风筝
    // 脚本战（m.trial）：只放脚本点名的那几只，刷怪调度整段不许插手 ——
    if (G.trial) return;
    // 对决 P4：三轮导演接管刷怪（R1/R2 按名单一次放完不补怪；R3 由导演按 8–10s 补 1–2 只）
    if (G.duel && G.duel.on) return;
    G.spawnT -= dt;
    if (G.spawnT <= 0) {
      if (G.enemies.length < 140) { const b = budget(); for (let i = 0; i < b.batch; i++) spawnEnemy(pickType()); }
      G.spawnT = budget().interval;
    }
    // 妖潮：第一只精英成对出 —— 「一对头狼同时到场」是真的要跑位的，不是数值厚一点。
    if (G.time >= G.nextEliteT) {
      spawnElite(G.eliteIdx); G.eliteIdx++;
      if (G.affix && G.affix.elitePair) { spawnElite(G.eliteIdx); G.eliteIdx++; }
      G.nextEliteT = G.time + 105;
    }
  }

  // ---------- 拾取 ----------
  // 双人联机：掉落由房主权威拥有。客机镜像是 _remote 掉落，靠近即本地入袋（奖励落到自己存档），
  // 同时上报 {t:'taken'} 让房主移除，避免双方重复拾取。房主收本地掉落时也会上报，避免客机重复捡。
  function coopClaimed(id) {
    if (id == null) return true;
    if (!G._claimedDrops) return false;
    return G._claimedDrops.has(id);
  }
  function coopClaim(id) {
    if (id == null) return;
    if (!G._claimedDrops) G._claimedDrops = new Set();
    G._claimedDrops.add(id);
    if (window.Coop) window.Coop.reportTaken(id);
  }
  function updatePickups(dt) {
    const p = G.player, pr = pickupR();
    const vac = G._hostVacuum;   // 房主 Boss 战后自动收取战利品期间，客机暂停拾取，不瓜分房主掉落
    for (let i = G.gems.length - 1; i >= 0; i--) {
      const g = G.gems[i]; const d = U.dist(p.x, p.y, g.x, g.y);
      if (d < pr) { const a = Math.atan2(p.y - g.y, p.x - g.x); const pull = U.lerp(120, 360, 1 - d / pr); g.x += Math.cos(a) * pull * dt; g.y += Math.sin(a) * pull * dt; }
      if (g._remote) {
        if (vac || coopClaimed(g._id)) continue;
        if (d < 14) {
          if (g.kind === 'stone') { save.stones = (save.stones || 0) + (g.val || 1); spawnText(g.x, g.y - 12, '+' + (g.val || 1) + ' 灵石', '#ffd24a', 12); }
          else gainXp(g.val);
          Sfx.gem(); coopClaim(g._id);
        }
        continue;
      }
      if (d < 14) {
        if (g.kind === 'stone') { save.stones = (save.stones || 0) + (g.val || 1); spawnText(g.x, g.y - 12, '+' + (g.val || 1) + ' 灵石', '#ffd24a', 12); }
        else gainXp(g.val);
        Sfx.gem(); G.gems.splice(i, 1);
        if (g._id != null && G.coopRole === 'host' && window.Coop) window.Coop.reportTaken(g._id);
      }
    }
    if (G.gems.length > 260) G.gems.splice(0, G.gems.length - 260);
    for (let i = G.herbs.length - 1; i >= 0; i--) {
      const h = G.herbs[i]; const d = U.dist(p.x, p.y, h.x, h.y);
      if (d < pr) { const a = Math.atan2(p.y - h.y, p.x - h.x); h.x += Math.cos(a) * 240 * dt; h.y += Math.sin(a) * 240 * dt; }
      if (h._remote) {
        if (vac || coopClaimed(h._id)) continue;
        if (d < 16) { p.hp = Math.min(p.maxhp, p.hp + 14); spawnText(p.x, p.y - 20, '+14', '#7dff7d', 14); Sfx.heal(); coopClaim(h._id); }
        continue;
      }
      if (d < 16) {
        p.hp = Math.min(p.maxhp, p.hp + 14); spawnText(p.x, p.y - 20, '+14', '#7dff7d', 14); Sfx.heal(); G.herbs.splice(i, 1);
        if (h._id != null && G.coopRole === 'host' && window.Coop) window.Coop.reportTaken(h._id);
      }
    }
    // 道具：靠近吸附，接触后入袋
    for (let i = G.loot.length - 1; i >= 0; i--) {
      const l = G.loot[i]; const d = U.dist(p.x, p.y, l.x, l.y);
      if (d < pr) { const a = Math.atan2(p.y - l.y, p.x - l.x); const pull = U.lerp(160, 460, 1 - d / pr); l.x += Math.cos(a) * pull * dt; l.y += Math.sin(a) * pull * dt; }
      if (l._remote) {
        if (vac || coopClaimed(l._id) || !l.item) continue;
        if (d < 18) { applyItem(l.item); spawnText(l.x, l.y - 14, l.item.name, (RARITY[l.item.rarity] || {}).color || '#fff', 13); coopClaim(l._id); }
        continue;
      }
      if (d < 18) {
        applyItem(l.item);
        spawnText(l.x, l.y - 14, l.item.name, RARITY[l.item.rarity].color, 13);
        G.loot.splice(i, 1);
        if (l._id != null && G.coopRole === 'host' && window.Coop) window.Coop.reportTaken(l._id);
      }
    }
  }
  function takeGem(o) {
    if (o.kind === 'stone') save.stones = (save.stones || 0) + (o.val || 1);
    else gainXp(o.val);
    Sfx.gem();
  }
  // Boss 战后：一屏之内的掉落自动飞向角色（配合结局对话）
  // 视野外的不施加吸力 —— 隔着半张图的材料不会自己长腿跑过来。
  function vacuumPickups(dt, speed) {
    const p = G.player, sp = speed || 900;
    const pull = (arr) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        const o = arr[i];
        if (!inView(o)) continue;
        const d = U.dist(p.x, p.y, o.x, o.y);
        const a = Math.atan2(p.y - o.y, p.x - o.x);
        o.x += Math.cos(a) * sp * dt; o.y += Math.sin(a) * sp * dt;
        if (d < 20) {
          if (arr === G.gems) takeGem(o);
          else if (arr === G.herbs) { G.player.hp = Math.min(G.player.maxhp, G.player.hp + 14); }
          else if (arr === G.loot) { applyItem(o.item); }
          arr.splice(i, 1);
        }
      }
    };
    pull(G.gems); pull(G.herbs); pull(G.loot);
  }
  // inViewOnly：只收当前一屏之内的掉落（Boss 战后的自动收取走这条）。
  // 视野外的留在原地 —— 该走过去捡的东西，得玩家自己走过去。
  function collectAllPickups(inViewOnly) {
    let n = 0, left = 0;
    // P6：房主把 Boss 战利品全数收走时，给队友留一份——修为 / 灵石 / 回血各半，
    // 掉落道具也给同款一份（只此一件的东西 addToBag 自己会拦，不会一式两份）。
    const share = (G.coopRole === 'host' && window.Coop) ? { xp: 0, stones: 0, hp: 0, items: [] } : null;
    const drain = (arr, onTake) => {
      const rest = [];
      for (const o of arr) {
        if (inViewOnly && !inView(o)) { rest.push(o); left++; continue; }
        onTake(o); n++;
      }
      arr.length = 0;
      for (const o of rest) arr.push(o);
    };
    drain(G.gems, g => {
      if (share) { if (g.kind === 'stone') share.stones += (g.val || 1); else share.xp += (g.val || 0); }
      takeGem(g);
    });
    drain(G.herbs, () => {
      G.player.hp = Math.min(G.player.maxhp, G.player.hp + 14);
      if (share) share.hp += 14;
    });
    drain(G.loot, l => {
      if (share && l.item) share.items.push(l.item.id);
      applyItem(l.item, { silent: true });
    });
    G.pickLeft = left;   // 结算面板要报「视野外没捡到几件」
    if (n > 0) spawnText(G.player.x, G.player.y - 30, '收获 ' + n + ' 件', '#ffd24a', 16);
    if (left > 0) spawnText(G.player.x, G.player.y - 52, '视野外 ' + left + ' 件未及拾取', '#8b96a6', 12);
    if (share) {
      share.xp *= 0.5; share.stones *= 0.5; share.hp *= 0.5;
      if (share.stones) share.stones = Math.max(1, Math.round(share.stones));
      window.Coop.sendReward(share);
    }
    return n;
  }

  // ---------- 粒子 / 文字 ----------
  // ---------- 施法表现：按功法分发 ----------
  // 原著里各门手段本来就不是一个样子：青元剑诀是青碧剑芒、血魔剑是通红剑芒带血雾、
  // 火弹术是真的窜出一条蛇、三焰扇是三色火、辟邪神雷是从天上劈下来的雷。
  // 所以这里不再"一律画剑、一律画火"，而是各自一套。
  const vfxGradCache = new Map();
  function vfxTrail(x, y, ang, len, color, alpha) {
    // 一段由粗到细的拖尾。不建渐变（每帧每个弹都建一次太浪费），
    // 用两段纯色三角叠出“越往后越淡”的意思，视觉几乎一样。
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.globalAlpha = (alpha == null ? 0.55 : alpha) * 0.55;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-len, 5); ctx.lineTo(-len * 0.95, -5); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = (alpha == null ? 0.55 : alpha) * 0.35;
    ctx.beginPath(); ctx.moveTo(-len * 0.35, 0); ctx.lineTo(-len * 1.35, 3.6); ctx.lineTo(-len * 1.3, -3.6); ctx.closePath(); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawBulletVfx(b, alpha) {
    const vfx = b.vfx || b.spr || 'sword';
    const ang = b.ang != null ? b.ang : Math.atan2(b.vy || 0, b.vx || 0);
    const a0 = alpha == null ? 1 : alpha;
    ctx.globalAlpha = a0;
    if (vfx === 'sword') {
      drawSpr('sword', b.x, b.y, 1.3, false);
      ctx.globalAlpha = 1; return;
    }
    if (vfx === 'qingmang') {
      // 青元剑芒：青碧色细长光刃，中间一道白芯
      vfxTrail(b.x, b.y, ang, 26, 'rgba(90,230,180,0.75)', a0 * 0.6);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(120,240,196,0.9)';
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, 4.2); ctx.lineTo(-11, 0); ctx.lineTo(-8, -4.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(235,255,247,0.95)';
      ctx.fillRect(-7, -1.1, 20, 2.2);
      ctx.restore();
    } else if (vfx === 'blood') {
      // 血魔剑：通红的剑芒，外面裹一层暗红血雾
      const pl = 0.5 + 0.5 * Math.sin((G.time || 0) * 14 + (b.phase || 0));
      ctx.globalAlpha = a0 * (0.18 + pl * 0.14);
      ctx.fillStyle = '#7a0f1e';
      ctx.beginPath(); ctx.arc(b.x, b.y, 13 + pl * 3, 0, 6.28); ctx.fill();
      ctx.globalAlpha = a0;
      vfxTrail(b.x, b.y, ang, 30, 'rgba(255,60,80,0.7)', a0 * 0.6);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(235,52,72,0.95)';
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-9, 5); ctx.lineTo(-12, 0); ctx.lineTo(-9, -5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,190,190,0.9)';
      ctx.fillRect(-8, -1.2, 22, 2.4);
      ctx.restore();
    } else if (vfx === 'fan') {
      // 三焰扇（V6C991）：扇面金银红三色，一扇出三只同色火凤 —— 不是一颗三色火球。
      // 凤身前引、双翼后掠、尾羽拖长，翅尖随相位微微扑动，靠尾迹读出飞行方向。
      const cols = [['#ffd76a', '#fff6cc'], ['#e6ecf2', '#ffffff'], ['#ff5a3c', '#ffc2a0']];
      const c = cols[(b.hue || 0) % 3];
      const flap = 0.55 + 0.25 * Math.sin((G.time || 0) * 18 + (b.phase || 0) + (b.hue || 0));
      ctx.globalAlpha = a0;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      vfxTrail(-5, 0, 0, 24, c[0], a0 * 0.6);                          // 尾羽
      ctx.fillStyle = c[0];
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.quadraticCurveTo(2, -3.4, -7, 0); ctx.quadraticCurveTo(2, 3.4, 9, 0); ctx.closePath(); ctx.fill();
      const wy = 3 + flap * 5;
      ctx.beginPath(); ctx.moveTo(2, -1.5); ctx.lineTo(-6, -wy); ctx.lineTo(-1, -1.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2, 1.5); ctx.lineTo(-6, wy); ctx.lineTo(-1, 1.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c[1];
      ctx.beginPath(); ctx.arc(5.2, 0, 2.1, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(13, -2); ctx.lineTo(10, 0); ctx.lineTo(13, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (vfx === 'gold') {
      // 念剑诀（V10C1755）：不掐诀、不抬手，一念起处金色剑光已在人前 —— 是一道金剑光，不是金珠
      const gp = 0.5 + 0.5 * Math.sin((G.time || 0) * 12 + (b.phase || 0));
      ctx.globalAlpha = a0 * (0.22 + gp * 0.12);
      ctx.fillStyle = '#ffe98a';
      ctx.beginPath(); ctx.arc(b.x, b.y, 10 + gp * 2, 0, 6.28); ctx.fill();
      ctx.globalAlpha = a0;
      vfxTrail(b.x, b.y, ang, 26, 'rgba(255,225,120,0.75)', a0 * 0.6);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(255,214,110,0.95)';
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, 4); ctx.lineTo(-11, 0); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,250,220,0.96)';
      ctx.fillRect(-7, -1.1, 19, 2.2);
      ctx.restore();
    } else if (vfx === 'fire') {
      // 火弹术：一团直射的火球（外焰暗红、内芯亮黄），拖一道火星
      ctx.fillStyle = 'rgba(255,96,32,0.55)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,110,1)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, 6.28); ctx.fill();
      for (let i = 0; i < 2; i++) {
        const t = i / 2;
        G.parts.push({ x: b.x - b.vx * 0.012 * (1 + t), y: b.y - b.vy * 0.012 * (1 + t),
          vx: -b.vx * 0.05, vy: -b.vy * 0.05, life: 0.22, maxlife: 0.22, r: 2.4 - t, color: '#ff8a3c' });
      }
    } else if (vfx === 'corpsefire') {
      // 天都尸火：原著「一团漆黑如墨的火球」（V4C406）—— 墨黑为焰、暗紫为边，不是绿焰也不是寻常红火
      ctx.fillStyle = 'rgba(22,16,30,0.82)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(94,58,110,0.85)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(216,190,255,0.95)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2.2, 0, 6.28); ctx.fill();
      for (let i = 0; i < 2; i++) {
        const t = i / 2;
        G.parts.push({ x: b.x - b.vx * 0.012 * (1 + t), y: b.y - b.vy * 0.012 * (1 + t),
          vx: -b.vx * 0.05, vy: -b.vy * 0.05, life: 0.24, maxlife: 0.24, r: 2.6 - t, color: '#8b6bb0' });
      }
    } else if (vfx === 'drill') {
      // 血灵钻：原著「将体内的真元慢慢凝练压缩数十倍，暗藏体内出其不意杀人用」——
      // 一次性暗器，不是剑芒。第一版小锥体+旋纹+血雾，实拍读成「红色飞溅」——
      // 三种红色元素叠在 10px 里互相打架。钻的读法是「螺纹」：一个宽根尖头的锥体，
      // 身上两道同向螺纹斜线（不是交叉线），随飞行微微前移出旋转感。别的全砍。
      const spin = (G.time || 0) * 14 + (b.phase || 0);
      ctx.globalAlpha = a0;
      vfxTrail(b.x, b.y, ang, 12, 'rgba(255,60,80,0.45)', a0 * 0.35);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(146,20,36,0.96)';                        // 锥体（暗血）
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-7, 5.5); ctx.lineTo(-7, -5.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,140,0.85)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, 0);         // 中芯亮线：密度感
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,150,160,0.95)'; ctx.lineWidth = 1.4;
      const th = (spin % 4) - 2;                                     // 螺纹沿轴前移，转起来（收在锥体内部，不出缘）
      ctx.beginPath();
      ctx.moveTo(-1 + th, 3.4); ctx.lineTo(3 + th, 0.8);             // 螺纹一
      ctx.moveTo(-5 + th, 2.8); ctx.lineTo(-1 + th, 0.5);            // 螺纹二
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,225,225,0.95)';                      // 钻尖一点亮，指明杀伤方向
      ctx.beginPath(); ctx.arc(14.5, 0, 1.6, 0, 6.28); ctx.fill();
      ctx.restore();
    } else if (vfx === 'seal') {
      // 禁神术：原著「施下禁神术」「禁制扣住神识」—— 是一道符禁，不是一颗金珠。
      // 弹体画成竖置金符：符身 + 三道横纹（箓纹）+ 四角短须。锁的是神，
      // 所以符外再罩一圈很淡的青白灵光（神识的冷色），金在里、冷在外，别画反。
      vfxTrail(b.x, b.y, ang, 20, 'rgba(255,225,120,0.55)', a0 * 0.5);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.globalAlpha = a0 * 0.3; ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = a0;
      ctx.fillStyle = '#e8c44a';
      ctx.fillRect(-4.6, -6.2, 9.2, 12.4);                           // 符身
      ctx.strokeStyle = '#7a5a12'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-2.8, -3); ctx.lineTo(2.8, -3);
      ctx.moveTo(-2.8, 0); ctx.lineTo(2.8, 0);
      ctx.moveTo(-2.8, 3); ctx.lineTo(2.8, 3);                       // 三道箓纹
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,180,0.9)';
      ctx.fillRect(-1, -8.4, 2, 2.2); ctx.fillRect(-1, 6.2, 2, 2.2); // 上下符头
      ctx.restore();
    } else if (vfx === 'dream') {
      // 梦引术：原著施法时「脸上青气一闪」—— 引梦之气是青的，
      // 不是惊神刺那一门的紫。青魂光 + 更缓的波动（梦是缠上去的，不是扎进去的）
      const pl = 0.5 + 0.5 * Math.sin((G.time || 0) * 5 + (b.phase || 0));
      ctx.fillStyle = `rgba(120,230,200,${0.28 + pl * 0.12})`;
      ctx.beginPath(); ctx.arc(b.x, b.y, 7.5 + pl * 1.5, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(225,255,245,0.9)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2.4, 0, 6.28); ctx.fill();
      vfxTrail(b.x, b.y, ang, 24, 'rgba(120,230,200,0.5)', a0 * 0.5);
    } else if (vfx === 'soul') {
      // 神识类（惊神刺/失神刺/离魂术）：原著里全是无形神念，
      // 没有实体弹道 —— 半透明的紫魂光，核小影淡，像一眼看过去就“进了脑子”
      ctx.fillStyle = 'rgba(190,150,255,0.4)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(232,220,255,0.9)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2.6, 0, 6.28); ctx.fill();
      vfxTrail(b.x, b.y, ang, 26, 'rgba(190,150,255,0.55)', a0 * 0.55);
    } else if (vfx === 'nether') {
      // 阴魔斩（V4C573 / V5C743）：体内精元凝成的一片黑红血光 —— 黑气漆黑如墨，表面浮着一层刺目血光。
      // 是一片「斩」出去的光片（细长月牙），不是剑芒也不是圆球：黑作主体，血光只镶刃口。
      vfxTrail(b.x, b.y, ang, 30, 'rgba(120,10,28,0.6)', a0 * 0.5);
      ctx.globalAlpha = a0 * 0.45; ctx.fillStyle = '#1a0c14';
      ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, 6.28); ctx.fill();
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.globalAlpha = a0;
      ctx.fillStyle = 'rgba(38,10,20,0.95)';
      ctx.beginPath(); ctx.moveTo(19, 0); ctx.quadraticCurveTo(2, -9, -14, -2); ctx.quadraticCurveTo(-4, 3, 19, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,58,74,0.92)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(19, 0); ctx.quadraticCurveTo(2, -9, -14, -2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,150,150,0.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(14, -1); ctx.quadraticCurveTo(2, -5.5, -9, -2); ctx.stroke();
      ctx.restore();
    } else if (vfx === 'time') {
      // 灭时神光（X4C1151）：时间法则凝成的攻杀神光 —— 不烈，是灰白金一线，
      // 沿途浮着一圈圈被「削去一截」的残时环，读作光阴被划开。
      const pl = 0.5 + 0.5 * Math.sin((G.time || 0) * 9 + (b.phase || 0));
      ctx.globalAlpha = a0 * (0.16 + pl * 0.1); ctx.fillStyle = '#e6e0ff';
      ctx.beginPath(); ctx.arc(b.x, b.y, 12 + pl * 2, 0, 6.28); ctx.fill();
      ctx.globalAlpha = a0;
      vfxTrail(b.x, b.y, ang, 34, 'rgba(220,212,255,0.65)', a0 * 0.6);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.strokeStyle = 'rgba(210,200,255,0.7)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const ox = -10 + i * 9;
        ctx.beginPath(); ctx.ellipse(ox, 0, 2.2, 7 - i * 1.4, 0, 0, 6.28); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(245,240,255,0.95)';
      ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-6, 3.2); ctx.lineTo(-10, 0); ctx.lineTo(-6, -3.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.98)';
      ctx.fillRect(-8, -0.9, 24, 1.8);
      ctx.restore();
    } else {
      drawSpr('sword', b.x, b.y, 1.25, false);
    }
    ctx.globalAlpha = 1;
  }
  // 地上领域：玄冰是一片寒域 + 冰晶，元磁是一圈圈压下去的重力波纹
  function drawField(fd) {
    const p = G.player; if (!p) return;
    const t = (G.time || 0);
    if (fd.vfx === 'magnet') {
      // 元磁神光（V7C1210/1263）：凌玉灵以口诀换元磁山而修，大成后神光转为灰色，
      // 专克五行之宝、五行之术 —— 灰白磁波一圈圈往内收拢，像把四周五行之物硬摄向中心。
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.55 + i / 3) % 1;
        const r = fd.rad * (1 - ph * 0.65);
        ctx.globalAlpha = (1 - ph) * 0.34;
        ctx.strokeStyle = ph < 0.5 ? '#d6dae0' : '#b8bec6'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.28); ctx.stroke();
      }
      ctx.globalAlpha = 0.10; ctx.fillStyle = '#7c8088';
      ctx.beginPath(); ctx.arc(p.x, p.y, fd.rad, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.5; ctx.fillStyle = '#eef1f4';
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (fd.vfx === 'gravity') {
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.6 + i / 3) % 1;
        const r = fd.rad * (0.35 + ph * 0.65);
        ctx.globalAlpha = (1 - ph) * 0.34;
        ctx.strokeStyle = '#b49cff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.28); ctx.stroke();
      }
      ctx.globalAlpha = 0.1; ctx.fillStyle = '#6a4fd0';
      ctx.beginPath(); ctx.arc(p.x, p.y, fd.rad, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (fd.vfx === 'gold') {
      // 洞漩金光：原著“掌心一团金色涋涡，四周空气一紧”——
      // 一圈圈向内收的金弧 + 中心一颗亮金涡心，读作“在往里吸”
      ctx.save(); ctx.translate(p.x, p.y);
      ctx.globalAlpha = 0.10; ctx.fillStyle = '#ffe98a';
      ctx.beginPath(); ctx.arc(0, 0, fd.rad, 0, 6.28); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.85 + i / 4) % 1;
        const r = fd.rad * (1 - ph * 0.85);
        const a0 = t * 1.6 + i * 1.9;
        ctx.globalAlpha = 0.55 * ph + 0.12;
        ctx.strokeStyle = i % 2 ? '#fff3c0' : '#ffd76a'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, r, a0, a0 + 1.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r, a0 + 3.14, a0 + 4.34); ctx.stroke();
      }
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#fff6d0';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.35; ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, fd.rad * 0.98, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = 1; ctx.restore();
    } else {
      // 冰霜：冷色地盘 + 内圈冷雾，边缘一圈慢慢转的冰晶（不要白边，不然像个气泡）
      // 第102轮 UI 柔化：浅宣纸上这枚 r≈92 的青蓝盘是「圆形法阵」里最实的一块，
      //   退成淡墨软边晕（去彩、alpha 减半、断续细环），常驻范围仍读得出；深底 / 鎏金皮保持冷色。
      // 渐变按半径缓存、并且画在「以玩家为原点」的坐标系里 —— 否则每帧都要新建一个渐变对象
      const soft = SC3_SOFT_RING;
      const key = Math.round(fd.rad) + (soft ? '|soft' : '');
      let grad = vfxGradCache.get(key);
      ctx.save(); ctx.translate(p.x, p.y);
      if (!grad) {
        grad = ctx.createRadialGradient(0, 0, fd.rad * 0.15, 0, 0, fd.rad);
        if (soft) {
          grad.addColorStop(0, 'rgba(74,70,60,0.10)');
          grad.addColorStop(0.72, 'rgba(74,70,60,0.05)');
          grad.addColorStop(1, 'rgba(74,70,60,0)');
        } else {
          grad.addColorStop(0, 'rgba(140,215,255,0.20)');
          grad.addColorStop(0.72, 'rgba(120,200,255,0.10)');
          grad.addColorStop(1, 'rgba(120,200,255,0)');
        }
        vfxGradCache.set(key, grad);
      }
      ctx.globalAlpha = 1; ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, fd.rad, 0, 6.28); ctx.fill();
      if (soft) ctx.setLineDash([6, 8]);
      ctx.globalAlpha = soft ? 0.12 : 0.28;
      ctx.strokeStyle = soft ? 'rgba(74,70,60,0.7)' : '#a8e2ff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, fd.rad * 0.97, 0, 6.28); ctx.stroke();
      if (soft) ctx.setLineDash([]);
      for (let i = 0; i < 10; i++) {
        const ang = t * 0.3 + i * (6.28 / 10);
        const rr = fd.rad * (0.55 + ((i * 37) % 40) / 100);
        const rx = Math.cos(ang) * rr;
        const ry = Math.sin(ang) * rr;
        const s = 2.6 + Math.sin(t * 2.2 + i) * 1.2;
        ctx.globalAlpha = (0.55 + Math.sin(t * 2 + i) * 0.25) * (soft ? 0.45 : 1);
        ctx.fillStyle = soft ? 'rgba(74,70,60,0.85)' : '#e2f8ff';
        ctx.beginPath(); ctx.moveTo(rx, ry - s * 1.5); ctx.lineTo(rx + s * 0.62, ry + s * 0.5); ctx.lineTo(rx - s * 0.62, ry + s * 0.5); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }
  // 环绕物：玄罡是金色罡气团，大庚剑阵是一柄柄青碧短剑
  function drawOrb(o) {
    if (o.vfx === 'swordarray') {
      const ang = (o.ang || 0) + Math.PI / 2;
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(120,240,200,0.95)';
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, 3.4); ctx.lineTo(-8, 0); ctx.lineTo(-6, -3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(240,255,250,0.9)'; ctx.fillRect(-5, -0.9, 13, 1.8);
      ctx.restore();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = '#8ef0cc'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(o.x, o.y, 9, 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (o.vfx === 'gold') {
      // 金光罩（V1C88）：黄符拍身，浮出寸许金芒、厚如盔甲 —— 不是一颗透明气泡，
      // 是一圈贴身金芒：内圈护体亮金，外沿 8 道寸许短芒随绕转明灭，读作“金芒裹身”。
      const gt = G.time || 0, gk = o.i || 0;
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#ffe98a';
      ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.95; ctx.fillStyle = '#fff3c0';
      ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.78; ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        const ra = gt * 2.2 + gk * 0.8 + i * Math.PI / 4;
        const len = 8.5 + 1.8 * Math.sin(gt * 9 + i * 1.3);
        ctx.beginPath(); ctx.moveTo(Math.cos(ra) * 5, Math.sin(ra) * 5);
        ctx.lineTo(Math.cos(ra) * len, Math.sin(ra) * len); ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (o.vfx === 'shasha') {
      // 煞妖诀：原著是「炼煞气为攻杀」「煞气绕身」—— 黑煞，不是血红。
      // 深黑紫气团 + 暗红细环：黑为主体（煞），红只留一线（妖），比例别画反。
      const pl = 0.5 + 0.5 * Math.sin((G.time || 0) * 7 + (o.i || 0) * 1.7);
      ctx.globalAlpha = 0.5 + pl * 0.2;
      ctx.fillStyle = '#241a2e';
      ctx.beginPath(); ctx.arc(o.x, o.y, 7 + pl * 1.6, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#4a3252';
      ctx.beginPath(); ctx.arc(o.x, o.y, 4, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = '#8a2438'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(o.x, o.y, 9 + pl, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (o.vfx === 'swordshield') {
      // 护体剑盾（V3C216–217 / V4C438）：青元剑诀中三层神通 —— 飞剑不放出，
      // 剑气在身周凝成一面面小剑盾；盾心一道剑形剑胚，外沿青白剑芒。近身者碰盾即吃剑芒反击。
      const t = G.time || 0, k = o.i || 0;
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.globalAlpha = 0.3 + 0.1 * Math.sin(t * 8 + k); ctx.fillStyle = '#7fe8c4';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.95; ctx.strokeStyle = '#d8fff2'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6.4, -3.4); ctx.lineTo(4.8, 5.8); ctx.lineTo(0, 9.6); ctx.lineTo(-4.8, 5.8); ctx.lineTo(-6.4, -3.4); ctx.closePath(); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#8ff0d0';
      ctx.beginPath(); ctx.moveTo(0, -6.4); ctx.lineTo(1.5, 2); ctx.lineTo(0, 5.6); ctx.lineTo(-1.5, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (o.vfx === 'goldcloud') {
      // 不朽金云（X4C1148）：真言门第一防护神通 —— 一朵金色云悬在身周，云不散、身不伤。
      // 三团云絮叠成一朵，随风轻晃；不是金芒、不是气泡。
      const t = G.time || 0, k = o.i || 0;
      const pl = 0.5 + 0.5 * Math.sin(t * 4 + k * 1.3);
      ctx.save(); ctx.translate(o.x + Math.sin(t * 2 + k) * 1.5, o.y + Math.cos(t * 1.7 + k) * 1.2);
      ctx.globalAlpha = 0.35 + pl * 0.12; ctx.fillStyle = '#ffd95e';
      for (const [px, py, pr] of [[-6, 1, 7], [5, -2, 7.5], [1, 4, 6]]) {
        ctx.beginPath(); ctx.arc(px, py, pr, 0, 6.28); ctx.fill();
      }
      ctx.globalAlpha = 0.8; ctx.fillStyle = '#fff3b8';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.45; ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 1, 11, 0, 6.28); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    } else {
      // 庚金玄罡：金青色的气团，外面一圈细光
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#dfefc0';
      ctx.beginPath(); ctx.arc(o.x, o.y, 6, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.45; ctx.strokeStyle = '#eaf6d0'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(o.x, o.y, 9.5, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // 雷弧折线：金辉 / 冷白 / 亮芯三层描边。给了 x0 就是离剑横劈（V4C426/444），
  // 没给则是自天而降，落点另加一道短光柱炸开。
  // Y 版按 GitHub 上几套 canvas 闪电生成器的做法重写（Zeus lightning-experiment 的中点位移递归 +
  // js-lightning-effect 的分叉生长 + LightningParticlesJS 的多遍 glow/blend）：
  // 主干做 4 层分形细分、两侧斜出递归子叉，每道线叠三层光晕（宽辉 → 中层 → 白芯）。
  function drawBolt(pt) {
    const a = Math.max(0, pt.life / pt.maxlife);
    const x0 = pt.x0 != null ? pt.x0 : pt.x, y0 = pt.y0;
    const dx = pt.x - x0, dy = pt.y - y0;
    const len = Math.hypot(dx, dy) || 1;
    const seed = pt.seed || 0;
    // 中点位移细分：每层把每段从中点沿法线抖开，段越短抖幅越小（分形自相似）
    const subdiv = (pts, jit, depth, sd) => {
      let arr = pts;
      for (let d = 0; d < depth; d++) {
        const nx2 = [];
        for (let i = 0; i < arr.length - 1; i++) {
          const p0 = arr[i], p1 = arr[i + 1];
          const sl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
          const off = Math.sin(sd + i * 12.9898 + d * 4.1414) * jit * sl;
          nx2.push(p0, [(p0[0] + p1[0]) / 2 - (p1[1] - p0[1]) / sl * off, (p0[1] + p1[1]) / 2 + (p1[0] - p0[0]) / sl * off]);
        }
        nx2.push(arr[arr.length - 1]);
        arr = nx2;
      }
      return arr;
    };
    const strokePts = (pts, w, col, al) => {
      ctx.globalAlpha = a * al; ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    };
    const main = subdiv([[x0, y0], [pt.x, pt.y]], 0.15, 4, seed);
    strokePts(main, 13, 'rgba(255,190,70,0.26)', 0.55);   // 外层宽辉，让雷“亮”出来
    strokePts(main, 8, 'rgba(255,205,95,0.48)', 0.72);
    strokePts(main, 4.2, '#fff0bf', 0.95);
    strokePts(main, 1.7, '#ffffff', 1);
    // 分叉：从主干节点斜出，越往外越细越淡
    const baseAng = Math.atan2(dy, dx);
    for (let i = 2; i < main.length - 2; i += 3) {
      if (Math.sin(seed * 3.3 + i * 7.7) < 0.1) continue;
      const p = main[i];
      const side = Math.sin(seed * 1.9 + i * 5.1) > 0 ? 1 : -1;
      const blen = len * (0.14 + 0.16 * Math.abs(Math.sin(seed + i * 2.3)));
      const ba = baseAng + side * (0.4 + 0.55 * Math.abs(Math.sin(seed * 2.1 + i)));
      const br = subdiv([p, [p[0] + Math.cos(ba) * blen, p[1] + Math.sin(ba) * blen]], 0.18, 3, seed + i * 9.1);
      strokePts(br, 3.4, 'rgba(255,205,95,0.4)', 0.62);
      strokePts(br, 1.5, '#fff3c8', 0.82);
      strokePts(br, 0.8, '#ffffff', 0.8);
    }
    // 天落雷才画落点光柱；离剑的雷弧到点即炸，不拖一道天光
    if (pt.sky) {
      ctx.globalAlpha = a * 0.16; ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(pt.x - 9, pt.y - 46, 18, 52);
      ctx.globalAlpha = a * 0.10;
      ctx.fillRect(pt.x - 15, pt.y - 30, 30, 36);
    }
    ctx.globalAlpha = 1;
  }
  // ---------- 打击特效（零素材，全靠画） ----------
  // 每一门功法的命中颜色不一样：剑气青碧、血魔红、火弹橙、法术金。
  // 以前所有命中都是白方块，打谁都一样；颜色一分开，不用看飘字也知道是哪门功法打中的。
  const VFX_HIT_COLOR = {
    sword: '#ffffff', qingmang: '#9df0d0', blood: '#ff6a7a',
    fire: '#ff8a3c', fan: '#ffd05a', gold: '#ffe98a', ice: '#9ad8ff',
    gravity: '#b49cff', gang: '#dfefc0', thunder: '#ffe08a',
    corpsefire: '#b89cff', soul: '#c9a6ff', magnet: '#c6cad0',
    swordarray: '#9df0d0',
    shasha: '#6a4a78', drill: '#ff8090', seal: '#ffd76a', dream: '#8ae8cc',
    nether: '#ff4a5a', time: '#e6e0ff', fist: '#ffd24a', goldcloud: '#ffe58a', swordshield: '#8ff0d0'
  };

  // 火花：沿来向拖一道细线。比方块贵一点（多一次 stroke），
  // 但 3~4px 的方块放大后像撒了一把纸屑，细长火花才像被打出来的火星。
  function spawnSpark(x, y, ang, color, n, spd, spread) {
    const k = n == null ? 3 : n, sd = spread == null ? 1.4 : spread;
    for (let i = 0; i < k; i++) {
      const a = ang + U.rand(-sd / 2, sd / 2);
      const sp = (spd || 170) * U.rand(0.5, 1.3);
      G.parts.push({
        spark: true, x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        len: U.rand(6, 13), w: U.rand(1.1, 2.0),
        life: 0.22, maxlife: 0.22, color: color || '#fff'
      });
    }
  }
  // ang 不传 = 四面炸开；传了 = 沿来向反面溅（打哪儿、从哪边打来，一眼看出来）
  function spawnHit(x, y, c, ang) {
    const col = c || '#fff';
    if (ang == null) spawnSpark(x, y, Math.random() * 6.28, col, 3, 170, 6.28);
    else {
      spawnSpark(x, y, ang + Math.PI, col, 4, 210, 1.5);
      spawnSpark(x, y, ang, col, 2, 110, 1.0);
    }
    // 留两个方块：火花是线，缩小时会先消失，方块补一点碎屑感
    for (let i = 0; i < 2; i++) G.parts.push({ x, y, vx: U.rand(-60, 60), vy: U.rand(-60, 60), life: 0.25, maxlife: 0.25, size: 3, color: col });
  }
  function spawnDeath(x, y) { for (let i = 0; i < 8; i++) G.parts.push({ x, y, vx: U.rand(-90, 90), vy: U.rand(-90, 90), life: 0.4, maxlife: 0.4, size: 4, color: '#c9b27a' }); }

  // 剑光弧：出手那一下在身前拉出一道弯月。
  // 这是画面里唯一"看得见刀刃"的东西 —— 角色只有一张网格，不出这道弧，
  // 玩家根本分不清他刚才是挥了一剑还是站着没动。
  function spawnSlash(x, y, ang, color, rad, arc, fxDim) {
    G.parts.push({
      slash: true, x, y, ang,
      rad: rad || 21, arc: arc == null ? 1.9 : arc,
      life: 0.2, maxlife: 0.2, color: color || '#eafcff', fxDim: fxDim || 1
    });
  }
  // 起手符文：脚下一圈刻痕，铺在地上（所以要按 0.42 压扁，才像贴地而不是立着的环）
  function spawnRune(x, y, r, color, ally) {
    G.parts.push({ rune: true, ally: ally || 0, x, y, r: r || 24, life: 0.34, maxlife: 0.34, color: color || '#ffe98a' });
  }
  // 击杀碎裂：把精灵切成 3×3 炸开。比撒一把金粉更像"这东西被劈了"，
  // 而且用的就是它自己的样子 —— 不用多画一帧碎尸。
  function spawnShatter(e) {
    if (!e) return;
    // 抓死亡这一帧真正显示的那张图：跑/浮/受击有手绘帧时 tf.frame 指到 spr_run0 之类，
    // 否则回退到 e.spr（程序化切片的怪整图就是 idle 姿态）。不抓当前帧的话，
    // 敌人跑动中死会碎出 idle 站姿，差一两像素一眼假。
    const tf = enemyTf(e);
    const name = (tf && tf.frame && Sprites[tf.frame]) ? tf.frame : e.spr;
    if (!Sprites[name]) return;
    const n = 3, tiles = [];
    for (let i = 0; i < n * n; i++) {
      tiles.push({
        cx: i % n, cy: (i / n) | 0,
        vx: U.rand(-52, 52), vy: U.rand(-92, -16), rot: U.rand(-1.6, 1.6)
      });
    }
    G.parts.push({
      shatter: true, spr: name, x: e.x, y: e.y,
      sc: e.scale || 1, flip: !!e._flip, n, tiles,
      life: 0.4, maxlife: 0.4
    });
  }
  // 第117轮新增可选 opts.seal：技能名飘字改画成朱砂印蜕。不传则逐字节保持原样
  //（伤害数字、拾取提示、联机分成等 29 处都在用，不能一起改）。
  // 大数字压成「万 / 亿」：弹反伤害抬上来之后，Boss 战里会出现五位六位数，
  // 印蜕上排不下就会盖住整个屏幕。
  function fmtNum(n) {
    n = Math.round(n);
    const a = Math.abs(n);
    if (a >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, '') + '亿';
    if (a >= 1e4) return (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万';
    return String(n);
  }
  // 飘字上限（20261111H · 性能）：一次弹反自己就要 6~7 行字（格开 / 反震 / 破绽 / 连反 / 荡清 /
  // 煞气 / 引气），清场再带一串，连反几轮能堆到 50 多个。每个飘字每帧都要 strokeText + fillText，
  // 低端机上「字」比「粒子」贵得多（6x 节流实测 fillText 一项就占 1/4 帧）。
  // 满了先淘汰最老的普通字；seal（印蜕）/ punch（弹出）这类「必须被看见」的留到最后。
  const MAX_TEXTS = 36;
  function spawnText(x, y, text, color, size, opts) {
    const o = opts || {};
    const life = o.life || 0.8;
    if (G.texts.length >= MAX_TEXTS) {
      let idx = -1;
      for (let i = 0; i < G.texts.length; i++) { const t = G.texts[i]; if (!t.seal && !t.punch) { idx = i; break; } }
      G.texts.splice(idx >= 0 ? idx : 0, 1);
    }
    G.texts.push({
      x, y, vy: o.vy == null ? -30 : o.vy, life, maxlife: life,
      text: String(text), color, size,
      seal: !!o.seal,
      punch: !!o.punch,     // 弹出：先放大再回落（大伤害 / 连反 / 破绽这类要抢眼的）
      stroke: !!o.stroke,   // 描边：浅宣纸上大字不吃底，暗皮上也不糊
    });
  }
  // 重击的「惊艳一刻」：纸面透一层朱砂晕，0.32 秒散尽。
  // 节流 300ms —— 攻速拉起来后几乎每刀都暴击，不节流就成了"一直泛红"，反而不惊艳。
  const elCritFlash = document.getElementById('critFlash');
  let _critFlashAt = 0;
  function flashCritInk() {
    if (!elCritFlash || !save || save.skin !== 'guigu') return;
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (now - _critFlashAt < 300) return;
    _critFlashAt = now;
    // 强制重排换成隔帧重播：清场一次打爆十几只怪时会连续暴击，同步重排叠起来同样堵主线程
    try { restartAnim(elCritFlash, 'go'); } catch (e) {}
  }
  // 进图仪式：宣纸从上往下展开，铺满即化开（0.66s）。原来是硬切，没有"翻开一页"的感觉。
  const elScrollOpen = document.getElementById('scrollOpen');
  let _scrollAt = 0;
  function openScroll() {
    if (!elScrollOpen || !save) return;
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (now - _scrollAt < 400) return;   // 连点两个图时不要叠成两层纸
    _scrollAt = now;
    try {
      elScrollOpen.classList.remove('play');
      void elScrollOpen.offsetWidth;
      elScrollOpen.classList.add('play');
    } catch (e) {}
  }
  function updateParts(dt) {
    if (window.FX3) FX3.update(dt);
    // 粒子上限（20261111H 建 / 20261111I 补硬上限）
    // 第一遍只淘汰「普通碎屑」（带速度的方块粒子），保住环形/光芒/弯月这些构图；
    // 但光有这一遍等于没有上限 —— 弹反每下都要撒 5 个环 + 8~16 道光芒 + 2 道弯月，
    // 而它们全在豁免名单里，连反几次就能堆到上千，MAX_PARTS 一个都拦不住。
    // 所以补第二遍：还不够就从**最老的**开始丢，不挑类型（最老的早已淡到看不见）。
    const MAX_PARTS = 900;
    if (G.parts.length > MAX_PARTS) {
      let over = G.parts.length - MAX_PARTS;
      for (let i = 0; i < G.parts.length && over > 0; i++) {
        const q = G.parts[i];
        if (q.ring || q.ray || q.slash || q.rune || q.bolt || q.web || q.shatter || q.spark) continue;
        G.parts.splice(i, 1); i--; over--;
      }
      if (over > 0) G.parts.splice(0, over);   // 硬上限：最老的先走，不挑类型
    }   // pixelfx 特效推进（顿帧里也跟着冻，手感才一致）
    // 第117轮：随行之人 / 灵宠的起手动作计时，和特效同一条时间轴（顿帧一起冻）。
    if (G.pet && G.pet.skCast > 0) G.pet.skCast = Math.max(0, G.pet.skCast - dt);
    if (G.mate && G.mate.skCast > 0) G.mate.skCast = Math.max(0, G.mate.skCast - dt);
    // 第118轮：护罩 / 无敌帧 / 受击红边与特效同一条时间轴（顿帧里一起冻）
    for (const a of [G.pet, G.mate]) {
      if (!a) continue;
      if (a.guardT > 0) a.guardT = Math.max(0, a.guardT - dt);
      if (a.iv > 0) a.iv = Math.max(0, a.iv - dt);
      if (a.hurtFlash > 0) a.hurtFlash = Math.max(0, a.hurtFlash - dt);
    }
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i]; p.life -= dt;
      if (p.life <= 0) { G.parts.splice(i, 1); continue; }
      // ring / bolt / ray / slash / rune / shatter 是纯视觉特效：不走物理位移
      //（否则 bolt 会被当成粒子加速，y 变 NaN；碎裂自带弹道，也不能再吃一次重力）
      if (!p.ring && !p.bolt && !p.ray && !p.slash && !p.rune && !p.shatter && !p.web) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; }
    }
    for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.life -= dt; t.y += t.vy * dt; if (t.life <= 0) G.texts.splice(i, 1); }
  }

  // ---------- 装饰（按地图换底色与景物构成） ----------
  const CH = 240;
  const DEFAULT_DECOR = [['tree', 0.18], ['rock', 0.16], ['tuft', 0.26]];
  function genChunk(cx, cy) {
    let seed = ((cx * 73856093) ^ (cy * 19349663)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967295; };
    const sc3 = ensureScenery3();
    const co = (sc3.on && sc3.composition) ? sc3.composition : null;
    if (co) {
      // ---- 构图化：连通聚落 + 大片留白（不是逐格独立随机撒点）----
      // 低频连续相位判「聚落成片」：同族装饰按连通区域一致化，跟 Wang 集里
      // 「不逐格随机选变体」是同一条纪律。clusters 调频率，breath 调阈值与组内数量。
      const f = 0.55 + co.clusters * 0.18;
      const ph = sc3.phase;
      const v = Math.sin(cx * f + ph * 6.2832) * Math.cos(cy * f * 0.74 + ph * 3.1416)
              + 0.35 * Math.sin((cx + cy) * f * 0.45 + ph * 9.4248);
      const thr = [-0.10, 0.20, 0.45][co.breath - 1];
      if (v <= thr) return;                       // 留白 chunk：一个装饰都不放
      const n = [5, 4, 3][co.breath - 1];
      const pal = co.palette;
      const kind = pal[(seed >>> 5) % pal.length];  // 组内同种成丛，不混搭 6 种笔法
      const ox = cx * CH + CH * (0.28 + rnd() * 0.44);
      const oy = cy * CH + CH * (0.28 + rnd() * 0.44);
      for (let i = 0; i < n; i++) {
        const ang = rnd() * 6.2832, r = rnd() * CH * 0.20;
        // 同组内大小、浓淡错落（水墨的「浓淡干湿」）；a 为 alpha 系数，未收录图无此字段故逐字节不变
        G.decor.push({ type: kind, x: ox + Math.cos(ang) * r, y: oy + Math.sin(ang) * r,
                       s: 0.6 + rnd() * 0.8, a: 0.5 + rnd() * 0.5 });
      }
      return;
    }
    // ---- 原逻辑：未收录图（当前 102 张，全属灵界篇；随台账逐批追加递减）/ 构图缺失降级，逐字节保持批次3 口径 ----
    const scheme = (sc3.on && sc3.decor) ? sc3.decor : ((G.map && G.map.decorScheme) || DEFAULT_DECOR);
    for (let i = 0; i < 6; i++) {
      const x = cx * CH + rnd() * CH, y = cy * CH + rnd() * CH, t = rnd();
      let acc = 0, type = null;
      for (let k = 0; k < scheme.length; k++) { acc += scheme[k][1]; if (t < acc) { type = scheme[k][0]; break; } }
      if (!type) continue;
      G.decor.push({ type, x, y, s: type === 'tuft' ? 1 : 0.8 + rnd() * 0.6 });
    }
  }
  function ensureDecor() {
    const cx0 = Math.floor(G.cam.x / CH) - 1, cx1 = Math.floor((G.cam.x + W) / CH) + 1;
    const cy0 = Math.floor(G.cam.y / CH) - 1, cy1 = Math.floor((G.cam.y + H) / CH) + 1;
    for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
      const k = cx + '_' + cy;
      if (!G.chunkMap[k]) { G.chunkMap[k] = true; genChunk(cx, cy); }
    }
    if (G.decor.length > 900) {
      G.decor = G.decor.filter(d => d.x > G.cam.x - 200 && d.x < G.cam.x + W + 200 && d.y > G.cam.y - 200 && d.y < G.cam.y + H + 200);
      for (const k in G.chunkMap) { const a = k.split('_'); if (+a[0] < cx0 - 2 || +a[0] > cx1 + 2 || +a[1] < cy0 - 2 || +a[1] > cy1 + 2) delete G.chunkMap[k]; }
    }
  }

  // ==========================================================================
  // 结算小舞台：结算界面左下角那块空白，两人的角色可以在里头自由走动，
  // 聊天里丢出去的表情会飘到自己 / 队友的头顶。位置走数据通道同步。
  // ==========================================================================
  const STAGE = { x0: 26, x1: 188, y0: 604, y1: 836 };   // 画布坐标（480×864），聊天栏在右下角，这块正好空着
  const STAGE_SPD = 118;
  function settleInit() {
    G.settle = {
      x: (STAGE.x0 + STAGE.x1) / 2 - 26, y: (STAGE.y0 + STAGE.y1) / 2, d: 1,
      mx: (STAGE.x0 + STAGE.x1) / 2 + 26, my: (STAGE.y0 + STAGE.y1) / 2, md: -1, mShown: false,
      myBub: [], mateBub: [], acc: 0
    };
  }
  function updateSettle(dt) {
    const s = G.settle; if (!s) return;
    // 用和战斗同一套输入（WASD / 摇杆），结算态也认
    let dx = 0, dy = 0;
    if (keys.left) dx--; if (keys.right) dx++; if (keys.up) dy--; if (keys.down) dy++;
    if (jx !== 0 || jy !== 0) { dx = jx; dy = jy; }
    const len = Math.hypot(dx, dy);
    if (len > 0.001) {
      s.x += (dx / len) * STAGE_SPD * dt;
      s.y += (dy / len) * STAGE_SPD * dt;
      if (dx !== 0) s.d = dx > 0 ? 1 : -1;
      s.x = U.clamp(s.x, STAGE.x0, STAGE.x1);
      s.y = U.clamp(s.y, STAGE.y0, STAGE.y1);
    }
    // 头顶表情倒计时
    for (const arr of [s.myBub, s.mateBub]) {
      for (let i = arr.length - 1; i >= 0; i--) { arr[i].t -= dt; if (arr[i].t <= 0) arr.splice(i, 1); }
    }
    // 位置同步（低频即可，反正是走动不是战斗）
    s.acc += dt * 1000;
    if (s.acc >= 90) {
      s.acc = 0;
      if (window.Coop && window.Coop.sendStage) window.Coop.sendStage(Math.round(s.x), Math.round(s.y), s.d);
    }
  }
  // 表情飘到头顶：side = 'me' 自己 / 'mate' 队友
  function settleBubble(side, emo) {
    const s = G.settle; if (!s || !emo) return false;
    const arr = side === 'me' ? s.myBub : s.mateBub;
    arr.push({ emo: String(emo), t: 2.8, max: 2.8 });
    if (arr.length > 4) arr.shift();
    return true;
  }
  // 队友走动的镜像位置
  function settleMate(x, y, d) {
    const s = G.settle; if (!s) return false;
    s.mx = x; s.my = y; if (d) s.md = d < 0 ? -1 : 1; s.mShown = true;
    return true;
  }
  function drawSettleStage() {
    const s = G.settle; if (!s) return;
    ctx.save();
    ctx.setTransform(PR, 0, 0, PR, 0, 0);
    // 台面：一圈淡光，暗示「这块可以走动」
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse((STAGE.x0 + STAGE.x1) / 2, (STAGE.y0 + STAGE.y1) / 2,
      (STAGE.x1 - STAGE.x0) / 2 + 6, (STAGE.y1 - STAGE.y0) / 2 - 8, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,74,0.22)'; ctx.lineWidth = 1;
    ctx.stroke();
    // 队友（先画，自己的压在上层）
    if (s.mShown) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(s.mx, s.my + 8, 9, 4, 0, 0, 6.28); ctx.fill();
      drawSpr('hanli', s.mx, s.my, 1.7, s.md < 0);
      ctx.fillStyle = 'rgba(150,220,255,0.85)'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('道友', s.mx, s.my + 22);
      drawBubbles(s.mateBub, s.mx, s.my);
    }
    // 自己
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 8, 9, 4, 0, 0, 6.28); ctx.fill();
    drawSpr('hanli', s.x, s.y, 1.7, s.d < 0);
    ctx.fillStyle = 'rgba(255,233,168,0.9)'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('我', s.x, s.y + 22);
    drawBubbles(s.myBub, s.x, s.y);
    ctx.restore();
  }
  function drawBubbles(arr, x, y) {
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      const k = b.t / b.max;                       // 快消失时淡出
      const rise = (1 - k) * 16;                   // 缓缓上飘
      ctx.globalAlpha = Math.min(1, k * 2.2);
      ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(b.emo, x + (i - (arr.length - 1) / 2) * 15, y - 26 - rise);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- 通用对话 ----------
  function showLines(lines, onEnd, id) {
    if (!lines || !lines.length) { if (onEnd) onEnd(); return; }
    G.state = 'dialog';
    G.dialogLines = lines; G.dialogIdx = 0; G.dialogEnd = onEnd || null; G.dialogId = id || null;
    G.dialogSynced = false;
    showDialog(lines[0]);
    // 联机：房主起了对话就广播出去，客机镜像同一段对话（含后续逐句推进）
    // 带上 id —— 客机要靠它把触发源（定时剧情 / 际遇）标记为已消费，
    // 否则客机本地的 checkStory 会凭「时间已到 + done 仍为 false」把同一段对话再弹一遍。
    if (window.Coop && window.Coop.sendDlg) window.Coop.sendDlg({ on: 1, lines: lines, i: 0, id: id || null });
  }
  function showDialog(line) {
    elDialogSpeaker.textContent = line[0];
    elDialogText.textContent = line[1];
    // 说话人有登记就出小像（旁白/路人不出）。drawFace 的元素引用在文件后段声明，
    // 这里用 try 兜住「初始化早期就被调用」的极端情况。
    try { drawFace(line[0]); } catch (e) { }
    elDialog.style.display = 'flex';
    Sfx.dialog(line[0]);
  }
  function advanceDialog() {
    const lines = G.dialogLines; if (!lines) return;
    // 过场层正在演：被 skipStory / 点跳过时先收层，再把这句对话直接推到末尾，
    // 让原有 dialogEnd 去记账与结算（stop 不触发 onDone，避免两条路重复执行）。
    if (G.cutscene) {
      G.cutscene = false;
      if (window.Cutscene) window.Cutscene.stop();
      G.dialogIdx = lines.length - 1;
    }
    if (G.dialogIsChoice) return;   // 抉择未选前，点击不推进剧情
    G.dialogIdx++;
    if (G.dialogIdx >= lines.length) {
      elDialog.style.display = 'none';
      const f = G.dialogEnd, meta = G.dialogMeta;
      // 客机先点掉的是「房主镜像过来的对话」→ 场上静止，等房主点完再恢复
      const waitedHost = !!G.dialogSynced;
      G.dialogEnd = null; G.dialogLines = null; G.dialogMeta = null; G.dialogSynced = false;
      // 联机（房主）：对话走完 → 通知客机收摊恢复战斗
      if (window.Coop && window.Coop.sendDlg && !waitedHost) window.Coop.sendDlg({ off: 1 });
      if (f) f(meta); else { G.state = 'play'; last = performance.now(); }
      if (waitedHost) G.coopFrozen = true;   // 怪物 / 功法特效 / 掉落一律静止
    } else {
      showDialog(lines[G.dialogIdx]);
      // 联机（房主）：推进到第几句 → 客机同步跳到同一句
      if (window.Coop && window.Coop.sendDlg) window.Coop.sendDlg({ i: G.dialogIdx });
    }
  }
  // 抉择：在对话界面弹两个按钮，让玩家自己选（不替玩家做主）。
  // 仅在单人/房主出现；共斗客机的收尾对白会被 startOutro 提前拦截、直接走 finishMap。
  function showChoice(prompt, options, onPick) {
    if (!elDialog || !elDialogText) { if (onPick) onPick(options[0] ? options[0].v : null); return; }
    G.state = 'dialog';
    G.dialogIsChoice = true;
    G.dialogChoiceCb = onPick;
    G.dialogChoiceOpts = options;
    elDialogSpeaker.textContent = '抉择';
    elDialogText.textContent = prompt;
    try { drawFace(null); } catch (e) { }   // 抉择不是人，撤掉小像
    let row = document.getElementById('dialogChoices');
    if (!row) {
      row = document.createElement('div');
      row.id = 'dialogChoices';
      elDialog.appendChild(row);
    }
    row.style.cssText = 'margin-top:14px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap';
    // 三档以上的抉择（押注 / 竞拍 / 以物易物都是 0~3 档）一律排成两列等宽：
    // 原来按内容宽度自由折行，长标签会一人一行，把下面几张拖到快捷栏上。
    row.className = 'dlg-choices' + (options.length >= 3 ? ' many' : '');
    // 按钮挂在 #dialog 上、纸框**外面**：水墨皮的对话框是竖排（writing-mode: vertical-rl），
    // 塞进纸框里会让按钮跟着竖过来（实拍见过一次，四块窄条挤在左边）。
    // 所以它自己就是一张纸卡（见 css 的 .dlg-choices），靠 #dialog.has-choices 把整摞往上抬。
    const host = elDialog;
    if (row.parentNode !== host) host.appendChild(row);
    if (elDialog) elDialog.classList.add('has-choices');
    row.innerHTML = '';
    for (const o of options) {
      const b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = o.t;
      b.addEventListener('click', (e) => { e.stopPropagation(); pickChoice(o.v); });
      row.appendChild(b);
    }
    elDialog.style.display = 'flex';
    Sfx.dialog('抉择');
  }
  function pickChoice(v) {
    if (!G.dialogIsChoice || !G.dialogChoiceCb) return false;
    const cb = G.dialogChoiceCb;
    G.dialogIsChoice = false; G.dialogChoiceCb = null; G.dialogChoiceOpts = null;
    const row = document.getElementById('dialogChoices');
    if (row && row.parentNode) row.parentNode.removeChild(row);
    if (elDialog) elDialog.classList.remove('has-choices');
    if (elDialog) elDialog.style.display = 'none';
    cb(v);
    return true;
  }

  // 客机镜像了房主的对话 → 把它的触发源一并消费掉。
  // 不这么做的话：房主点完发 off，客机解冻回到战斗，本地 checkStory 一看
  // 「时间早过了、s.done 还是 false」→ 立刻又把刚才那整段对话重新弹一遍，
  // 逼客机再点一次才恢复战斗 —— 这正是之前那个「对话重复弹出」的根因。
  function consumeDialogSource(id) {
    if (!id) return;
    if (window.STORY) {
      const s = window.STORY.find(x => x.id === id);
      if (s) {
        s.done = true;
        if ((save.seen || []).indexOf(id) < 0) { Array.isArray(save.seen) ? save.seen.push(id) : (save.seen = [id]); }
      }
    }
    // 际遇对白：同样按「已遇过」记账，免得客机走过去又触发一次
    if (id.indexOf('enc:') === 0) {
      const eid = id.slice(4);
      if (eid && (save.met || []).indexOf(eid) < 0) { Array.isArray(save.met) ? save.met.push(eid) : (save.met = [eid]); }
      if (window.ENCOUNTERS) { const d = window.ENCOUNTERS.find(x => x.id === eid); if (d) d._consumed = true; }
    }
    writeSave();
  }

  // 队友接了际遇，随机分过来的那一份：本地入袋（道具 / 材料），支线图同步解锁
  function grantEncShare(p) {
    if (!p) return;
    if (p.mats) for (const mm of p.mats) {
      const it = Items.get(mm[0]);
      if (it) for (let k = 0; k < mm[1]; k++) addToBag(it, { silent: true });
    }
    if (p.items) for (const id of p.items) {
      const it = Items.get(id);
      if (it) applyItem(it, { noRun: true });
    }
    if (p.unlock) {
      const sm = MAPS.find(m => m.id === p.unlock);
      if (sm && (save.unlocked || []).indexOf(sm.id) < 0) {
        save.unlocked.push(sm.id);
        bsubNote('队友开了支线 · ' + sm.name);
      }
    }
    writeSave();
  }

  // 联机（客机）：房主那边的对话走到第 i 句 / 收摊
  function coopApplyDlg(data) {
    if (!data) return;
    if (data.off) {
      if (G.dialogLines) { elDialog.style.display = 'none'; G.dialogEnd = null; G.dialogLines = null; }
      G.coopFrozen = false;                 // 解冻：立刻恢复刚才的战斗状态
      if (G.state !== 'play' && G.state !== 'down') G.state = 'play';
      last = performance.now();
      return;
    }
    if (data.on && Array.isArray(data.lines) && data.lines.length) {
      G.state = 'dialog';
      G.dialogLines = data.lines; G.dialogIdx = 0; G.dialogEnd = null; G.dialogSynced = true;
      consumeDialogSource(data.id);      // 关键：把触发源标记为已消费，防本地再把同一段弹出来
      showDialog(data.lines[0]);
      return;
    }
    if (data.i != null && G.dialogLines) {
      G.dialogIdx = data.i;
      if (G.dialogIdx >= G.dialogLines.length) {
        // 房主点完了，客机这边也收摊（但仍等 off 才解冻，避免抢跑）
        elDialog.style.display = 'none'; G.dialogEnd = null; G.dialogLines = null;
        G.state = 'play'; G.coopFrozen = true;      // 场上静止，等房主
        last = performance.now();
      } else showDialog(G.dialogLines[G.dialogIdx]);
    }
  }

  // ---------- 剧情只演一次 ----------
  // 剧情是「经历」，不是地图附件：同一张图刷第二遍时，开场过场、剧情图整场、
  // 收场台词都不该再念一遍；古传送阵那种必跌境界的更是只能发生一次。
  // 记法统一落在 save.seen（跨局、跨读档都在）：
  //   战斗内定时剧情 → 原始节点 id（历史存档已经在用这个字段，保持兼容）
  //   地图开场过场   → 'intro:<图id>'
  //   剧情图整场     → 'scene:<剧情键>'（破境图的 _lock 变体单独记账）
  //   收场台词       → 'outro:<收场键>'
  // 只在「真的演完」时记账：看到一半退出、关页面都不算 —— 剧情不能因为意外而丢。
  function storySeen(key) {
    return !!key && Array.isArray(save.seen) && save.seen.indexOf(key) >= 0;
  }
  function storyMarkSeen(key) {
    if (!key) return;
    if (!Array.isArray(save.seen)) save.seen = [];
    if (save.seen.indexOf(key) < 0) { save.seen.push(key); writeSave(); }
  }
  // 高光纪年卡（js/chronicle.js）：结丹 / 结婴 / 飞升灵界 / 道天大劫。
  // 它与剧情段落的区别在记账时机：纪年卡是「事后题款」，一开演就算看过（跳过≠白看）；
  // 剧情段落是经历，只在真演完时记账（跳过 = 还没发生）。
  // 一开始就记账还有个实际用处：破境图会先走 settleBreakScene、再走 showVictory，
  // 两处都想演同一张卡，先记上账第二处自然就不演了。
  function chroniclePlay(id, after) {
    if (!id || !window.Chronicle) { if (after) after(); return false; }
    if (storySeen('chron:' + id)) { if (after) after(); return false; }
    const started = window.Chronicle.play(id, function () { if (after) after(); });
    if (started) storyMarkSeen('chron:' + id);
    return started;
  }
  // 哪些破境门对应哪张卡（洞府直冲、没有对应剧情图时走这条）
  const CHRONICLE_LV = { 56: 'jiedan', 82: 'jieying' };

  // ---------- 备丹半年：首次炼成筑基丹的里程碑 ----------
  // 原著（黄枫谷地火屋）：韩立断续炼了半年，前二十几次全废，最后炼出二十几颗筑基丹 ——
  // 「这些丹药，就是韩立这半年来倾注了无数心血的所有收获」。这是「整段备药」的重量，
  // 不能摊到每一炉上（单炉只有一个时辰）。故在开炉这条线上单独记一次半年，
  // 用本世字段 beidanDone 守门（与跨世的 seen、纪年卡的 chron:beidan 都不混），
  // QA 下不演卡也照记账；转世随 erosDays 一起清零，下一世重新计。
  function beidanProgress(justMade) {
    if (save.beidanDone) return;
    save.beidanDone = true;
    addErosDays(EROS_DAYS.beidanHalf);   // 半年≈183 日，一次入账（内部 writeSave 会带 beidanDone 落盘）
    if (justMade) {
      // 纪年卡只演一次；available() 在 QA/webdriver 下为 false，账已记、卡跳过，不影响流程。
      chroniclePlay('beidan');
    }
    notify('历练岁月 · 半年备丹，一朝丹成（+183 日）');
  }

  // ---------- 战斗内定时剧情 ----------
  function checkStory() {
    if (!G.map || G.storyMute) return;   // 调试/体检时可静音剧情对白
    for (const s of STORY) {
      if (s.map !== G.mapId) continue;
      if (s.done) continue;
      if (storySeen(s.id)) continue;   // 这一世已经演过：重刷同图不再重播，奖励也不再重复给
      if (s.t != null && G.time >= s.t) {
        s.done = true;
        showLines(s.lines, () => {
          storyMarkSeen(s.id);
          applyStoryReward(s);
          G.state = 'play'; last = performance.now();
          G.coopRole = (window.Net && window.Net.self() && window.Net.isHost()) ? 'host' : (window.Net && window.Net.self() ? 'client' : null);
        }, s.id);
        return;
      }
    }
  }
  function applyStoryReward(s) {
    const p = G.player;
    if (!p) return;
    if (s.reward === 'sword') {
      const sw = SKILLS.find(x => x.id === 'sword');
      p.skills.sword = Math.min(sw.max, (p.skills.sword || 0) + 1);
      banner('习得 眨眼剑法 +1'); Sfx.buff();
    } else if (s.reward === 'herbs') {
      for (let i = 0; i < 3; i++) dropHerb(p.x + U.rand(-30, 30), p.y + U.rand(-30, 30));
      for (let i = 0; i < 6; i++) G.gems.push({ x: p.x + U.rand(-40, 40), y: p.y + U.rand(-40, 40), r: 5, val: 2 });
    } else if (s.reward === 'stones') {
      dropStone(p.x + U.rand(-40, 40), p.y + U.rand(-40, 40), 6);
    } else if (s.reward === 'heal') {
      p.hp = Math.min(p.maxhp, p.hp + p.maxhp * 0.4);
      dropStone(p.x + U.rand(-30, 30), p.y + U.rand(-30, 30), 4);
      spawnText(p.x, p.y - 24, '气血回流', '#7dff7d', 14);
    }
  }

  // ---------- 际遇：随机遇到人与事，走近触碰即开口 ----------
  // 触发条件之外，只有「正确的人或事」才会把支线地图推到修行图上。
  const ENC_GAP = 15;
  function encListOnMap() { return encountersOf(G.mapId); }
  function encCondOk(e) {
    const c = e.cond || {};
    if (c.level && curLevel() < c.level) return false;
    if (c.cleared) for (const id of c.cleared) if (save.cleared.indexOf(id) < 0) return false;
    if (c.notCleared) for (const id of c.notCleared) if (save.cleared.indexOf(id) >= 0) return false;
    if (!e.repeat && (save.met || []).indexOf(e.id) >= 0) return false;
    if (G.npcs.some(x => x.def.id === e.id)) return false;
    return true;
  }
  // 坊市 / 洞府这类「走不动」的地方：把本图的际遇做成菜单按钮，
  // 有就显示、点进去就演，没有就整个隐藏（见 renderShop / renderCaveRest）
  // 这里不查「场上是否已有 NPC」——坊市刷出的人走不近，按钮得照样给
  function encCondOkNoNpc(e) {
    const c = e.cond || {};
    if (c.level && curLevel() < c.level) return false;
    if (c.cleared) for (const id of c.cleared) if (save.cleared.indexOf(id) < 0) return false;
    if (c.notCleared) for (const id of c.notCleared) if (save.cleared.indexOf(id) >= 0) return false;
    // 可反复的小事（repeat:true）按设计故意不写 save.met，所以菜单「待办」必须主动排除，
    // 否则洞府静修页演完一次立刻又生成同一个按钮，永远消不掉（对照 meetThenShop 的过滤）。
    if (e.repeat) return false;
    if (!e.repeat && (save.met || []).indexOf(e.id) >= 0) return false;
    return true;
  }
  function pendingEncOf(mapId) {
    if (!mapId) return null;
    const list = (window.encountersOf ? window.encountersOf(mapId) : []).filter(encCondOkNoNpc);
    return list[0] || null;
  }
  function menuEncounter(def) {
    if (!def) return false;
    if (!encCondOk(def)) { notify('此事已了'); return false; }
    const back = (G.state === 'shop') ? 'shop' : (G.state === 'cave' ? 'cave' : 'play');
    G.state = 'dialog';
    showLines(def.lines, () => {
      meetEncounter(def);
      G.state = back;
      if (back === 'shop') renderShop();
      else if (back === 'cave') renderCave();
      last = performance.now();
    }, 'enc:' + def.id);
    Sfx.dialog(def.name);
    return true;
  }
  function pickEncounter() {    const pool = encListOnMap().filter(encCondOk);
    if (!pool.length) return null;
    const opens = pool.filter(e => e.unlock && save.unlocked.indexOf(e.unlock) < 0);
    if (opens.length) return U.pick(opens);
    return U.pick(pool);
  }
  function spawnEncounter(def) {
    const p = G.player;
    if (!p || !def) return null;
    const a = Math.random() * 6.283;
    const d = U.rand(230, 360);
    const npc = {
      def: def, x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d,
      r: 13, t: 0, bob: Math.random() * 6.28, done: false
    };
    G.npcs.push(npc);
    if (!G.storyMute) { bsubNote('际遇 · ' + def.name); Sfx.warn(); }
    return npc;
  }
  function updateEncounters(dt) {
    const p = G.player;
    if (!p) return;
    for (const npc of G.npcs) {
      npc.t += dt; npc.bob += dt * 2.2;
      if (npc.retryT > 0) npc.retryT -= dt;   // 客机被支线挡下后的间隔，别一直弹提示
    }
    if (G.vacuumT > 0 || G.pendingEnding) return;
    // 触碰即开口
    for (let i = 0; i < G.npcs.length; i++) {
      const npc = G.npcs[i];
      if (npc.retryT > 0) continue;
      if (U.dist(p.x, p.y, npc.x, npc.y) < npc.r + p.r + 9) { talkEncounter(npc); return; }
    }
    if (G.storyMute) return;
    if (G.npcs.length >= 2) return;
    G.encT -= dt;
    if (G.encT > 0) return;
    const def = pickEncounter();
    if (def) { spawnEncounter(def); G.encT = ENC_GAP + Math.random() * 7; }
    else G.encT = 9;
  }
  function talkEncounter(npc) {
    if (!npc || npc.done) return;
    const def = npc.def;
    G._encGuard = { id: def && def.id, unlock: def && def.unlock, role: G.coopRole, shared: !!G.coopShared, sig: window.Net && window.Net.isHost ? !!window.Net.isHost() : null };
    // 联机：开支线的际遇只有房主接得下（支线归属以房主为准），客机走近只给个提示，
    // 际遇原样留着给房主，不消耗。
    if (def && def.unlock && G.coopRole === 'client' && G.coopShared) {
      npc.retryT = 2.5;
      bsubNote('此支线须由房主接取'); Sfx.warn();
      return;
    }
    npc.done = true;
    const i = G.npcs.indexOf(npc);
    if (i >= 0) G.npcs.splice(i, 1);
    G.state = 'dialog';
    showLines(def.lines, () => {
      meetEncounter(def);
      G.state = 'play'; last = performance.now();
    G.coopRole = (window.Net && window.Net.self() && window.Net.isHost()) ? 'host' : (window.Net && window.Net.self() ? 'client' : null);
    }, 'enc:' + def.id);
    Sfx.dialog(def.name);
  }
  function meetEncounter(def) {
    if (!def) return;
    addErosDays(EROS_DAYS.encounter);   // 了却一件际遇，算过一日
    if (!def.repeat) {
      save.met = save.met || [];
      if (save.met.indexOf(def.id) < 0) save.met.push(def.id);
    }
    const rw = def.reward || {};
    const p = G.player;
    if (rw.stones) {
      save.stones = (save.stones || 0) + rw.stones;
      if (p) spawnText(p.x, p.y - 32, '+' + rw.stones + ' 灵石', '#ffd24a', 13);
    }
    if (rw.heal && p) {
      p.hp = Math.min(p.maxhp, p.hp + p.maxhp * rw.heal);
      spawnText(p.x, p.y - 26, '气血回流', '#7dff7d', 13);
    }
    // 联机：际遇所得道具随机分给两个人（谁接的都一样，一人一半随机，
    // 分给队友的那份发过去由他入袋），避免"谁碰到谁全拿"
    const sharing = !!(window.Coop && window.Coop.sendEncShare && !!(G.coopRole === 'host' || G.coopRole === 'client') && G.coopShared);
    const split = list => {
      if (!sharing) return { mine: list, theirs: [] };
      const mine = [], theirs = [];
      for (const one of list) (Math.random() < 0.5 ? theirs : mine).push(one);
      return { mine: mine, theirs: theirs };
    };
    // 材料要按「数量」拆，不能按条目整份给一个人 ——
    // 否则 reward 写成 [['某某', 20]] 时 20 份全归一方，看着跟没分一样。
    const splitMats = list => {
      if (!sharing) return { mine: list, theirs: [] };
      const mine = [], theirs = [];
      for (const mm of list) {
        const n = mm[1] | 0;
        if (n >= 2) {
          const a = Math.max(1, Math.min(n - 1, Math.round(n * (0.35 + Math.random() * 0.3))));
          mine.push([mm[0], a]); theirs.push([mm[0], n - a]);
        } else {
          (Math.random() < 0.5 ? theirs : mine).push([mm[0], n || 1]);
        }
      }
      return { mine: mine, theirs: theirs };
    };
    if (rw.mats) {
      const s = splitMats(rw.mats);
      for (const mm of s.mine) {
        const it = Items.get(mm[0]);
        if (it) for (let k = 0; k < mm[1]; k++) addToBag(it, { silent: true });
      }
      if (s.theirs.length) window.Coop.sendEncShare({ mats: s.theirs });
    }
    if (rw.items) {
      const s = split(rw.items);
      for (const id of s.mine) {
        const it = Items.get(id);
        if (!it) continue;
        if (isGatePill(it.id)) addToBag(it, { silent: true });   // 破境丹药只收着，不当场吃
        else applyItem(it, { noRun: true });
      }
      if (s.theirs.length) window.Coop.sendEncShare({ items: s.theirs });
    }
    // 开图
    let opened = null;
    if (def.unlock) {
      const sm = MAPS.find(m => m.id === def.unlock);
      if (sm && save.unlocked.indexOf(sm.id) < 0) { save.unlocked.push(sm.id); opened = sm; }
      // 支线只由房主接，但开了的图要同步给队友，否则两个人没法一起去打
      if (opened && sharing && window.Coop.sendEncShare) window.Coop.sendEncShare({ unlock: sm.id });
    }
    writeSave();
    if (opened) {
      Sfx.buff();
      bsubNote('支线已开 · ' + opened.name);
      // 横幅与右上的拾取提示会撞在同一个高度，错开一拍再弹
      setTimeout(() => {
        itemToast({ id: 'sideopen_' + opened.id, name: '支线 · ' + opened.name, rarity: 3 });
      }, 2400);
    } else if (rw.stones || rw.mats) Sfx.gem();
    renderWorldMap();
  }

  // ---------- 境界（炼气一至十三层，每层都有实感提升） ----------
  // replay=true：进图时按已有等级「重放」境界数值（本局加成为每局重算）——
  // 不得再发一次境界得授功法（见 granted），也不得把玩家装配好的功法再剪成只剩主力（AD 版修）
  function checkRealm(silent, replay) {
    const p = G.player; if (!p) return null;
    let fired = null;
    for (let i = G.realmIdx; i < REALM_LAYERS.length; i++) {
      const r = REALM_LAYERS[i];
      if (p.level < r.lv) break;
      G.realmIdx = i + 1;
      applyRealm(r, silent, replay);
      fired = r;
    }
    if (fired) syncCultivate();
    return fired;
  }
  function applyRealm(r, silent, replay) {
    const p = G.player;
    // 跨大境界（筑基 / 结丹 / 元婴 / 化神）：旧功法自动卸下，只留一门主力。
    // 想戴回来的，去洞府自己动手 —— 身上同时运得了几门，看境界。
    // 只在「真破境」时剪；进图重放境界数值不剪（否则每次进图都把多门装配洗掉）。
    if (!replay && /筑基|结丹|元婴|化神/.test(r.name || '')) {
      const kept = trimSkillsToMain();
      const d = kept.length && window.skillById ? window.skillById(kept[0]) : null;
      if (!silent && d) setTimeout(function () { bsubNote('旧功法已卸 · 只留 ' + d.name); }, 1200);
    }
    G.realmHp = (G.realmHp || 0) + r.hp;
    G.realm.dmg += r.dmg; G.realm.atk += r.atk; G.realm.spd += r.spd;
    recalcMaxhp();
    p.hp = Math.min(p.maxhp, p.hp + r.hp + p.maxhp * 0.16);

    if (!silent) {
      // 突破冲击波：清身周小怪 + 震退
      const rad = 220 + r.lv * 4;
      G.parts.push({ ring: true, x: p.x, y: p.y, r: 8, maxr: rad, life: 0.6, maxlife: 0.6, color: '#ffe98a' });
      G.parts.push({ ring: true, x: p.x, y: p.y, r: 8, maxr: rad * 0.66, life: 0.44, maxlife: 0.44, color: '#fff6c8' });
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * 6.28;
        G.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, life: 0.5, maxlife: 0.5, size: 4, color: '#ffe98a' });
      }
      for (const e of allEnemies()) {
        if (U.dist(p.x, p.y, e.x, e.y) < rad) {
          damageEnemy(e, (10 + r.lv * 6) * dmgMul());
          if (!e._dead && e !== G.boss) knock(e, p.x, p.y, 280);
        }
      }
      G.flash = Math.max(G.flash, 0.55); G.shake = 11; G.hitStop = Math.max(G.hitStop, 0.05);
      Sfx.levelup();
    }

    let text = '境界进阶 · ' + r.name;
    if (r.skill) {
      const s = SKILLS.find(x => x.id === r.skill);
      const c = cultObj();
      // 境界得授功法每层只发一次：重进图重放境界、反复刷旧图都不再白送层数
      if (s && !c.granted[r.lv]) {
        c.granted[r.lv] = 1;
        p.skills[s.id] = Math.min(s.max, (p.skills[s.id] || 0) + 1);
        text += '　得授 ' + s.name;
        if (s.id === 'sword' && !silent) bumpSwordPick(false);
        if (!silent) Sfx.buff();
      } else if (!s) text += '';
    } else if (r.note) text += '　' + r.note;
    if (!silent) bsubNote(text, 3600);
  }
  // 收尾阶段静默升级（避免打断 Boss 战后的收取演出）
  function autoLevelUp() {
    const p = G.player;
    // 同上：next 一旦算成 0/NaN 就是死循环。xpNeed 现在恒 ≥5，但这行护栏很便宜
    let guard = 0;
    while (p.xp >= p.next && p.next > 0 && guard++ < 200) {
      p.xp -= p.next; p.level++;
      p.next = xpNeed(p.level);
      checkRealm();
    }
  }

  // ---------- 升级三选一 ----------
  // ==================== 煞气 · 顿悟 · 祭炼（3 分钟单局循环） ====================
  // 单局里的成长不再只靠升级：煞气攒满就弹一次三选一，选完立刻变强；
  // 灵石可以当场祭炼，把某门功法再推一档。出图/重开即清空，下一局重新滚雪球。
  const SHA_NEED = 120;
  const REFINE_COST = [3, 5, 8, 12, 18];
  const INSIGHT_SAY = [
    '灵力由散入凝，始有脉络可循。', '丹田如潭，静水流深。', '气行一周天，骨缝里都是凉的。',
    '神识外放数十丈，虫蚁动静皆知。', '法力覆体，凡铁难伤。', '心念一动，法与身合。',
    '周天运转，浊气自去。', '闭目即见山河，睁眼仍是洞府。', '灵气如潮，一浪比一浪高。',
    '经脉里跑的不是血，是光。', '念头起处，符已成。', '手中无剑，心里有剑。',
    '天地有隙，法力可乘。', '打坐三年，不如一场生死。', '杀意收得住，才算入了门。',
    '越往上走，路越窄，也越静。', '一身修为，抵不过一句「再来」。', '境界是墙，悟性是门。',
    '灵气入体，化作星屑。', '不争一时，只争那一线。', '这道坎，早晚要自己迈。',
    '若无今日之苦，何来他年之远。', '心静则气顺，气顺则法成。', '一息尚存，便未到头。'
  ];
  // 段位：炼气期照旧「炼气X层」；筑基以上显示「境界·第N/M层」。
  // 原著以「初期 / 中期 / 后期 / 大圆满」为大境界，更细的梯度统称「层」（炼气期本就一层层数上来），
  // 故每一大境界内部用「第几层 / 共几层」标进度：既贴合原著说法，也不会像 小成/大成/圆满 那样
  // 在每一整级之间来回跳——一个炼虚初期跨 15 整级，旧写法会循环 15 次，看着就是乱跳。
  // 这样无论战斗内还是修行图 / 世界地图 / 结算页，看到的都是同一个稳定、只增不减的「层」。
  function realmSpan(lv) {
    lv = Math.max(1, lv || 1);
    let start = REALM_LAYERS[0].lv, end = REALM_LAYERS[0].lv;
    for (let i = 0; i < REALM_LAYERS.length; i++) {
      if (REALM_LAYERS[i].lv <= lv) { start = REALM_LAYERS[i].lv; end = (REALM_LAYERS[i + 1] ? REALM_LAYERS[i + 1].lv - 1 : lv); }
      else break;
    }
    return { start: start, end: end };
  }
  function stageLabel(p) {
    if (!p) return '';
    const lv = p.level || 1;
    if (lv < 36) return realmName(lv);              // 炼气期：层数即境界，照旧「炼气期X层」
    const span = realmSpan(lv);
    const layer = lv - span.start + 1;
    const total = span.end - span.start + 1;
    return realmName(lv) + '·第' + layer + '/' + total + '层';
  }

  // ============ 境界唯一真源 ============
  // 全游戏所有「当前境界」的显示与文案一律走这三个函数，不再各读 G.player.level / save.best.level。
  // 根因：进高级图时 startMap 会用地图下限 startLevel 把战斗等级 p.level 夹逼抬高
  //（真实修为 Lv240 在图里被抬到 Lv252），那截只是战斗平衡、不是韩立真修到的层数。
  // 若 HUD 读 p.level、修行图读存档，就会出现「合体后期·第13/20层 vs 第1/20层」这类分叉。
  // 故进图时记下夹逼偏移 G.runClampGap，取境界时扣掉它；局外一律只读永久修为存档。
  const OUT_OF_RUN = { title: 1, map: 1, wanling: 1, journal: 1, diff: 1, cave: 1, sweep: 1, prefight: 1 };
  function curRealmLevel() {
    const c = (save.cultivate && save.cultivate.level) || 1;
    const p = G.player;
    // 局外（选图 / 洞府 / 坊市 / 标题 / 战前运功）：只认存档永久修为，不受上一局残留对象影响
    if (!p || OUT_OF_RUN[G.state]) return c;
    // 局内：扣掉进图时被地图下限抬高的那截，剩下的才是真修为；已落盘的存档取较高者
    return Math.max(c, (p.level || 1) - (G.runClampGap || 0));
  }
  function curRealmName() { return realmName(curRealmLevel()); }
  function curRealmLabel() { return stageLabel({ level: curRealmLevel() }); }
  // 战斗顶栏的境界写法：炼气只报「炼气」；筑基起报大境界 + 初期 / 中期 / 后期 / 大圆满。
  // 层数与「第 N/M 层」留给洞府与结算。大乘 / 渡劫 / 真仙往上原著本就不分初/中/后，
  // 数据层也没写，就照原样显示，不臆造。
  function curHudRealm() {
    const lv = curRealmLevel();
    const n = curRealmName() || '';
    if (lv < 36) return '炼气';
    if (!/初期|中期|后期/.test(n)) return n;
    const span = realmSpan(lv);
    if (span.end > lv) return n;
    return realmMajorName(n) + '大圆满';
  }

  function shaSt() {
    if (!G.sha) G.sha = { v: 0, need: SHA_NEED, dmgT: 0, x2T: 0, sayT: 26, cool: 0, pending: 0, done: 0 };
    return G.sha;
  }
  function insSt() {
    if (!G.insight) G.insight = { skills: {}, n: 0, refine: 0 };
    return G.insight;
  }
  // 每局开始时把上一局的顿悟与祭炼清干净
  function resetRunBuffs() {
    G.sha = { v: 0, need: SHA_NEED, dmgT: 0, x2T: 0, sayT: 24 + Math.random() * 12, cool: 0, pending: 0, done: 0 };
    G.insight = { skills: {}, n: 0, refine: 0 };
    G.summon = null;
    G.dashCd = 0;
    G.dashAt = -99;
    G.edgeT = 0;      // 闪身后的「锋芒」窗口，每图清零（见 dashPlayer）
    G._duelTrashGapAt = 0;   // 对决 P2：小怪红招全局间隔（每图清零）
    // 对决 P3：白招自动侧身状态（每图清零，避免上一局的 CD 时间戳压住新一局）
    if (G.player) { G.player._sideT = 0; G.player._sideDir = null; G.player._sideReadyAt = 0; G.player._sideEvalAt = 0; }
    G.trial = null;   // 脚本战（只有挂 m.trial 的图会挂，见 startTrial）
  }
  // 每顿悟一次，下一次门槛抬 6%：抬太多的话清怪慢的图一局撑不到 9 次
  // （120 → 127 → 135 → 143 → 151…，第 9 次约需 1380 点，一局正好在 9~13 次之间）
  const SHA_GROW = 1.06;
  // 两次顿悟之间的硬间隔（秒）。顿悟面板会 G.state='levelup'、整局冻结，
  // 之前 Boss 战 24 秒弹 5 次、最长一段连续战斗只有 5.04 秒 —— 战斗被切成了回合制。
  // 25 秒 ≈ 一局普通图 3~4 次、Boss 单挑 1~2 次；煞气不会浪费，pending 满了就攒着。
  const INSIGHT_COOL = 25;
  // 灵气自然汇聚：站着也在攒（每秒 5 点）。这一条是「每张战图至少 9 次顿悟」的保底 ——
  // 只靠击杀的话，清怪慢的图会卡在 5~6 次
  const SHA_DRIP = 5;
  // boss 型剧情战（单挑）没有小怪可刷，一局只有 40~60 秒：
  // 改用「打掉的气血」换煞气，一场打完约 1200 点，照样够 9 次
  const SHA_BOSS_DUEL = 250;
  const SHA_DRIP_BOSS = 2;
  function ownSkills() { return SKILLS.filter(s => (G.player.skills[s.id] || 0) > 0); }
  function newSkills() { return SKILLS.filter(s => !(G.player.skills[s.id] || 0) && (!s.minLv || G.player.level >= s.minLv)); }

  // 顿悟抽卡：A 技能升级 45% / B 新神通 20% / C 被动 20% / D 灵石 8% / E 特殊 7%
  // 旧配比是 40/25/20/10/5，但实测截到的卡里近一半是「灵石 +30」「移速 +10%」这类
  // 与「打得更狠」无关的东西 —— 玩家停下来选一张，选完屏幕上什么都没变。
  // 现在把 A 提到 45%、灵石压到 8%，并且 A 内部按「看得见程度」加权（见 w）。
  // 牌名走原著语汇、数值退到副行：同一套 UI 里一半在讲「移速 +10%」、一半在讲「御风诀」，
  // 前一半会把后一半的高级感一次性拉平。名字压到 4 字（卡片只有 118px 宽，超了就折三行）。
  const SKILL_MODS = [
    { k: 'count', v: 1, name: '一击化二', short: '再添一道', w: 3 },
    { k: 'dmg', v: 0.30, name: '法力更凝', short: '伤害 +30%', w: 3 },
    { k: 'cd', v: 0.25, name: '出手更疾', short: '施法间隔 −25%', w: 2 },
    { k: 'range', v: 0.30, name: '神识更远', short: '范围 +30%', w: 1 },
    { k: 'dur', v: 0.50, name: '余韵更久', short: '持续 +50%', w: 0.5 }
  ];
  const PASSIVE_MODS = [
    { k: 'spd', v: 0.10, cap: 0.6, name: '身法更轻', short: '移速 +10%' },
    { k: 'leech', v: 0.04, cap: 0.2, name: '血气反哺', short: '吸血 +4%' },
    { k: 'armor', v: 0.08, cap: 0.35, name: '护体更坚', short: '减伤 +8%' },
    { k: 'maxhp', v: 15, cap: 300, name: '根基更厚', short: '元气 +15' },
    { k: 'shaGain', v: 0.15, cap: 1.2, name: '心念更定', short: '煞气 +15%' }
  ];
  // 加权抽：w 越大概率越高。拾取范围那张卡已经删了 —— 它归装备管，占一次顿悟纯属浪费
  function pickWeighted(arr) {
    let tot = 0;
    for (const m of arr) tot += (m.w || 1);
    let r = Math.random() * tot;
    for (const m of arr) { r -= (m.w || 1); if (r <= 0) return m; }
    return arr[arr.length - 1];
  }
  // 只抽「这门功法真吃得下」的加成：被动没有 atk，抽伤害是空转；
  // burst/field 没有弹数与弹寿命，抽「多打一发 / 持续」也是空转。
  function skillModsFor(s) {
    const a = (s && s.atk) || null;
    if (!a) return [];   // 被动没有施展参数：一张都不给，避免“伤害 +25%”空转
    return SKILL_MODS.filter(m => {
      if (m.k === 'count') return !!a && (a.kind === 'beam' || a.kind === 'homing' || a.kind === 'spread' || a.kind === 'thunder' || a.kind === 'orbit');
      if (m.k === 'dur') return !!a && !!a.life;
      return true;
    });
  }
  function optSkillUp() {
    // 被动功法没有施展参数，不该出现在「技能升级」牌里（否则“伤害 +25%”空转）
    const own = ownSkills().filter(s => s.atk); if (!own.length) return optNewSkill();
    const s = U.pick(own), m = pickWeighted(skillModsFor(s));
    return { key: 'A' + s.id + m.k, kind: 'A', id: s.id, icon: s.icon || '⚔', mod: m,
      name: m.name, desc: s.name + ' · ' + (m.short || '') + ' · 本局' };
  }
  function optNewSkill() {
    // 顿悟能「悟」出的新神通，只能是：① 原著明言可不凭典籍自行参悟的功法；
    // ② 在已习功法基础上、原著描述可顿悟进阶的功法（见 skills.js 的 enlighten / prereq 标注）。
    // 没学过、又无原著铺垫的功法，绝不会莫名其妙顿悟出来。
    // 前置按「已习得」判，不能按「已装配」判：G.player.skills 只装本局戴上的那几门，
    // 学过青元剑诀却没戴在槽里的人，一样该悟得到剑影分光术。
    const pool = newSkills().filter(s => s.enlighten && (!s.prereq || (cultObj().skills[s.prereq] || 0) > 0));
    if (!pool.length) return optPassive();
    const s = U.pick(pool);
    const passive = s.type === 'passive';
    return { key: 'B' + s.id, kind: 'B', id: s.id, icon: s.icon || '📜',
      name: '悟得「' + s.name + '」', desc: passive ? '新功法 · 学了就运在身上' : '新神通 · 立刻就跟着打' };
  }
  function optPassive() {
    // 拾取已覆盖全屏后再抽到它是空卡（半径已到顶、再大也没用），从卡池里让掉，不白占一次顿悟
    const pool = PASSIVE_MODS.filter(p => !(p.k === 'pickup' && pickupFull()));
    const p = U.pick(pool.length ? pool : PASSIVE_MODS);
    return { key: 'C' + p.k, kind: 'C', icon: '🌀', mod: p, name: p.name,
      desc: (p.short || '') + (p.cap == null ? ' · 可叠不封顶' : ' · 可叠') };
  }
  function optStone() {
    const pick = U.pick([
      { v: 30, name: '得灵石三十', desc: '揣进袋里，够祭炼一回' },
      { v: 60, name: '得灵石六十', desc: '一大把，够祭炼两回' },
      { v: 0.2, name: '门槛降两成', desc: '此后每次顿悟都来得更快' }
    ]);
    return { key: 'D' + pick.name, kind: 'D', icon: '💎', pick: pick, name: pick.name, desc: pick.desc };
  }
  function optSpecial() {
    const pick = U.pick([
      { k: 'x2sha', name: '煞气如潮', desc: '十息之内，煞气翻倍' },
      { k: 'x2dmg', name: '法力暴涨', desc: '十五息之内，伤害翻倍' },
      { k: 'heal', name: '元气尽复', desc: '伤势一夕全消' },
      { k: 'summon', name: '灵宠助战', desc: '三十息内，替你打半阵' },
      { k: 'clear', name: '一念清场', desc: '屏内小妖尽灭（不计煞气）' }
    ]);
    return { key: 'E' + pick.k, kind: 'E', icon: '⚡', pick: pick, name: pick.name, desc: pick.desc };
  }
  function rollInsight() {
    const out = [], seen = {}, seenSkill = {};
    const push = c => {
      if (!c || seen[c.key]) return;
      // 同一门功法只占一张牌：「火弹术 · 多打一发」与「火弹术 · 出手更疾」并排时，
      // 玩家看到的是两张一样的卡，而不是两个选择 —— 实玩勾到的「重复项」就是这一处。
      if (c.id && (c.kind === 'A' || c.kind === 'B')) {
        if (seenSkill[c.id]) return;
        seenSkill[c.id] = 1;
      }
      seen[c.key] = 1; out.push(c);
    };
    let guard = 0;
    while (out.length < 3 && guard++ < 80) {
      const r = Math.random() * 100;
      if (r < 45) push(optSkillUp());
      else if (r < 65) push(optNewSkill());
      else if (r < 85) push(optPassive());
      else if (r < 93) push(optStone());
      else push(optSpecial());
    }
    // 兜底：抽不满三张时补灵石卡，不许重复；连灵石卡都被去重掉时给一张保底
    let fg = 0;
    while (out.length < 3 && fg++ < 24) push(optStone());
    while (out.length < 3) {
      out.push({ key: 'Z' + out.length, kind: 'D', icon: '💎', pick: { v: 30 },
        name: '得灵石三十', desc: '揣进袋里，够祭炼一回' });
    }
    return out;
  }
  // 通用的三选一面板（顿悟 / 祭炼共用，也是升级选卡那套 UI）
  function showCards(title, cards) {
    G.state = 'levelup';
    G.cardsNow = cards;
    const t = document.querySelector('#levelup .lu-title'); if (t) t.textContent = title;
    elCards.innerHTML = '';
    for (const c of cards) {
      const el = document.createElement('div'); el.className = 'card';
      el.innerHTML = '<div class="cicon">' + (c.icon || '◆') + '</div><div class="cname">' + c.name +
        '</div><div class="cdesc">' + (c.desc || '') + '</div>';
      el.addEventListener('click', () => { elLevelup.style.display = 'none'; onPick(c); });
      elCards.appendChild(el);
    }
    elLevelup.style.display = 'flex';
  }
  function resumePlay() { G.state = 'play'; last = performance.now(); }
  function onPick(c) {
    const ins = insSt();
    if (c.kind === 'A') {
      const cur = ins.skills[c.id] || (ins.skills[c.id] = {});
      cur[c.mod.k] = (cur[c.mod.k] || 0) + c.mod.v;
      bsubNote(c.name + ' · 本局生效'); Sfx.buff();
    } else if (c.kind === 'B') {
      G.player.skills[c.id] = Math.max(1, G.player.skills[c.id] || 0);
      syncCultivate(); recalcMaxhp();
      bsubNote(c.name + ' · 已运起'); Sfx.levelup();
    } else if (c.kind === 'C') {
      const p = c.mod;
      // 本局被动写 runP（不与永久加成共用），cap 为 null 表示不封顶
      G.runP[p.k] = (G.runP[p.k] || 0) + p.v;
      if (p.cap != null && G.runP[p.k] > p.cap) G.runP[p.k] = p.cap;
      if (p.k === 'maxhp') recalcMaxhp(true);
      bsubNote(p.name + ' · 本局生效'); Sfx.buff();
      // 拾取范围刚跨过整屏时给一次明确反馈，否则玩家看不见“已经满了”
      if (p.k === 'pickup' && pickupFull() && !G._pickFullTold) { G._pickFullTold = 1; bsubNote('拾取范围已覆盖全屏'); }
    } else if (c.kind === 'D') {
      const st = shaSt();
      if (c.pick.v <= 1) { save.stones = (save.stones || 0) + c.pick.v; bsubNote('灵石 +' + c.pick.v); }
      // 下限锁在首档 120：否则被反复 -20% 削平，一局能顿悟二十次
      else { st.need = Math.max(SHA_NEED, Math.round(st.need * (1 - c.pick.v))); bsubNote('煞气门槛 → ' + st.need); }
      Sfx.nova();
    } else if (c.kind === 'E') {
      const st = shaSt(), k = c.pick.k;
      if (k === 'x2sha') { st.x2T = 10; bsubNote('煞气翻倍 · 10 秒'); }
      else if (k === 'x2dmg') { st.dmgT = 15; bsubNote('伤害翻倍 · 15 秒'); }
      else if (k === 'heal') { G.player.hp = G.player.maxhp; bsubNote('气血全满'); Sfx.heal(); }
      else if (k === 'summon') { spawnSummon(); }
      else {
        // 清场：屏内小怪尽灭。这一下不再回煞气 —— 否则「清场→回煞气→更快顿悟→再清场」自我滚雪球
        let n = 0;
        G.noSha = true;
        for (const en of allEnemies()) {
          if (en === G.boss || en.isBossAlly) continue;
          if (U.dist(G.player.x, G.player.y, en.x, en.y) < 420) { killEnemy(en); n++; }
        }
        G.noSha = false;
        bsubNote('清场 · ' + n + ' 只'); Sfx.nova();
      }
    } else if (c.kind === 'R') {
      const cost = REFINE_COST[ins.refine];
      if ((save.stones || 0) < cost) { bsubNote('灵石不足 · 需 ' + cost); Sfx.warn(); resumePlay(); return; }
      save.stones -= cost; ins.refine++;
      writeSave();
      const cur = ins.skills[c.id] || (ins.skills[c.id] = {});
      const m = U.pick(skillModsFor(window.skillById(c.id)));
      cur[m.k] = (cur[m.k] || 0) + m.v;
      bsubNote('祭炼 ' + c.name + ' · ' + m.name); Sfx.forge ? Sfx.forge() : Sfx.buff();
    }
    if (checkAwakens()) recalcMaxhp(true);
    renderCharms();
    insSt().n++;
    resumePlay();
  }

  // ==================== 自动战斗（自由索敌挂机） ====================
  // 点「自动」之后人就交给大衍神识自主行动，剩下全交给它：
  //   怪进范围就开火（fireWeapons 本来就是自动索敌，不必另写一套），
  //   自己找最近的怪贴上去打、遇 Boss/精英拉距离风筝、眼前有弹幕就侧身让半步，
  //   对白一句句自己点过去，煞气满 / 升级的三选一自己选第一张，
  //   进了结算画面就收工 —— 一张图一趟，不跨图。
  // 两件它不做的事：不替玩家花灵石（祭炼面板直接收掉），不替客机点房主的对白。
  const AUTO_LINE_MIN = 1.0;   // 一句对白至少停这么久，让人看得见
  const AUTO_LINE_MAX = 2.6;
  const AUTO_PICK = 0.75;      // 选卡 / 抉择落手前停一下，别像抢的
  // 这些状态一出现就说明这一趟结束了（或人不在战场上），自动收工
  const AUTO_OFF_STATES = {
    victory: 1, gameover: 1, title: 1, map: 1, cave: 1, shop: 1,
    wanling: 1, journal: 1, diff: 1, sweep: 1, prefight: 1
  };

  // 按钮该不该露面：只在能打的图上，且人还在这一趟里（对话 / 选卡 / 暂停时也得留着）
  function autoBtnAllowed() {
    const fightMap = G.map && (G.map.type === 'combat' || G.map.type === 'boss' || G.map.type === 'chase');
    const onStage = G.state === 'play' || G.state === 'dialog' || G.state === 'levelup' || G.state === 'pause' || G.state === 'down';
    return !!(fightMap && onStage);
  }
  // 一句对白停多久：字数越多停越久，但两头都夹住 —— 太短看不清，太长像卡住
  function autoLineDelay(line) {
    const n = (line && line[1] ? line[1] : '').length;
    return U.clamp(AUTO_LINE_MIN + n * 0.028, AUTO_LINE_MIN, AUTO_LINE_MAX);
  }
  // 自动选卡：点面板上的第一张。走的是玩家自己点卡那条 click handler ——
  // 煞气顿悟（onPick）、升级/突破三选一（chooseCard）、灵石祭炼（onPick）共用同一块面板，
  // 以前只认 G.cardsNow，于是「升级/突破」那种把卡放在 elCards 上的面板选不动，
  // 一升级就卡在那儿等人点。改成直接点 DOM，三条路一次全管上，以后再加卡也自动跟上。
  function autoPickCard() {
    if (G.state !== 'levelup') return false;
    // 祭炼卡要花灵石：挂机不替人花钱，把面板收掉就回战场
    if (G.cardsNow && G.cardsNow.length && G.cardsNow.every(c => c.kind === 'R')) {
      G.cardsNow = null;
      if (elLevelup) elLevelup.style.display = 'none';
      resumePlay();
      bsubNote('自动 · 祭炼面板已收起（不替你花灵石）');
      return true;
    }
    const el = elCards && elCards.querySelector('.card');
    G.cardsNow = null;
    if (el) { el.click(); return true; }   // click 里自己会藏面板、onPick/chooseCard 自己会回 play
    if (elLevelup) elLevelup.style.display = 'none';
    if (G.state === 'levelup') resumePlay();
    return false;
  }
  function setAuto(on, silent) {
    on = !!on;
    if (!!G.autoOn === on) return G.autoOn;
    G.autoOn = on;
    G.autoT = on ? 0.6 : 0;   // 开起来先停半拍，别一开就把第一句对白点掉
    // 第122轮：不再设锚点 —— 大衍挂机现在是灵宠同款自由 AI，躲完接着自己找怪，不回桩。
    G.autoAnchor = null;
    G.autoDodge = null; G.autoDodgePrev = null;
    // 重置主角的侧身/风筝状态，免得上一趟残留的 dodging 在新一趟开头乱走
    if (G.player) { G.player.dodging = false; G.player.dodgePrev = null; G.player.dodgeT = 0; G.player.dodgeFx = 0; G.player.dodgeFrom = null; G.player.kiting = false; G.player.autoThrEvery = 0; }
    if (elAutoBtn) elAutoBtn.classList.toggle('on', on);
    if (elAutoFightChk) elAutoFightChk.checked = on;   // 暂停面板里的勾要跟得上
    if (!silent) {
      if (on) { bsubNote('自动战斗 · 开启（自由索敌，遇险侧身）'); Sfx.buff(); }
      else bsubNote('自动战斗 · 关闭');
    }
    return G.autoOn;
  }
  // ---------- 自动战斗的「躲」+ 自由索敌 ----------
  // 第122轮：韩立大衍挂机彻底改成灵宠同款自由 AI —— 主动索敌、遇 Boss/精英风筝、
  // 遇险侧身，不再站桩、不再回锚点。直接复用 allyThreats / allyDodgeDir / allyTarget，
  // 唯独去掉 allyClampView（相机跟着主角，夹视野会把人钉在屏幕中心走不动）和
  // 「绕主角游走」（无怪时原地待命）。主角不是 makeAlly 创建、没有 dodge 字段，
  // 这里防御式初始化，避免读到 undefined。
  const DODGE_DIRS = 12;      // 顺时针试这么多方向（含原地不动）
  const DODGE_STEP = 0.18;    // 一步探多远（秒），只探半步，不是逃
  const DODGE_T = [0.1, 0.24, 0.4];   // 按这几个时间点预测威胁位置
  const DODGE_NEAR = 140;     // 小怪只在这个半径内才算威胁
  const DODGE_NEAREST = 22;   // 最多只看最近这么多条威胁（虫群图一屏几百发，看不过来也不必看）

  // 主角侧身/风筝状态防御式初始化（灵宠由 makeAlly 建好这些字段，主角没有）
  function playerAutoInit(p) {
    if (p.dodgeFx == null) p.dodgeFx = 0;
    if (p.dodgeFrom == null) p.dodgeFrom = null;
    if (p.dodgePrev == null) p.dodgePrev = null;
    if (p.dodgeT == null) p.dodgeT = 0;
    if (p.dodging == null) p.dodging = false;
    if (p.kiting == null) p.kiting = false;
    if (p.autoThrEvery == null) p.autoThrEvery = 0;
  }
  // 大衍挂机 + 对决（第134轮）：红 / 黑弹幕在闪身可用时不再绕路 —— 留给「自动闪身看破」；
  // 蓝弹幕在自动弹反就绪时也不再绕路 —— 留给「自动弹反」。这样挂机才会真去「应对」而不是绕没 1/5 收益；
  // 闪身冷却中 / 弹反不可用（无载体或状态不对）时照旧绕路躲开。白弹与怪物本体不动。
  function autoDuelThreats(p) {
    const th = allyThreats(p);
    if (!duelOn() || !window.DUEL || !th.length) return th;
    const pr = G.parry, c = parryCarrier();
    const flee = (G.dashCd || 0) <= 0;
    const canParry = !!(pr && pr.state === 'idle' && (pr.cd || 0) <= 0 && c && c.enabled && c.tap);
    if (!flee && !canParry) return th;
    let n = 0;
    for (let i = 0; i < th.length; i++) {
      const z = th[i], col = z.dcol;
      if (col === 'red' || col === 'black') { if (flee) continue; }
      else if (col === 'blue' && canParry) continue;
      th[n++] = z;
    }
    th.length = n;
    return th;
  }
  // 大衍挂机每帧的方向：复用灵宠三件套（allyThreats / allyDodgeDir / allyTarget）。
  // 返回 {dx, dy} 给 update() 当移动方向；遇威胁侧身、有怪主动索敌、Boss/精英风筝，
  // 无怪原地待命。C档同款节流：威胁评估每 ALLY_EVAL_EVERY 帧算一次（~30Hz）。
  function playerAutoDir(p, dt) {
    playerAutoInit(p);
    p.autoThrEvery++;
    const doEval = !p.dodging && p.autoThrEvery >= ALLY_EVAL_EVERY;
    if (doEval) {
      p.autoThrEvery = 0;
      const th = autoDuelThreats(p);   // 第134轮：对决里红 / 蓝 / 黑弹幕留给自动应对（见上），其余照旧绕路
      p.dodgeThreats = th.length;
      const dv = allyDodgeDir(p, th);
      if (dv) {
        if (!p.dodging && p.dodgeFx <= 0) { p.dodgeFx = 0.32; p.dodgeFrom = { x: p.x, y: p.y }; if (window.FX3) FX3.spawn('poof', p.x, p.y, { pal: 'qi' }); }
        p.dodgePrev = dv; p.dodgeT = ALLY_DODGE_HOLD; p.dodging = true;
      }
    } else if (!p.dodging) {
      p.dodgeThreats = p._threats ? p._threats.length : 0;
    }
    // dodging 锁定期间方向由 dodgePrev 维持，每帧推进
    if (p.dodging) {
      p.dodgeT = Math.max(0, p.dodgeT - dt);
      p.dodging = p.dodgeT > 0 && !!p.dodgePrev;
    } else {
      p.dodgePrev = null;
    }

    let dx = 0, dy = 0;
    if (p.dodging) {
      const d = p.dodgePrev || { x: 0, y: 1 };
      dx = d.x; dy = d.y;
      p.dir = dx >= 0 ? 1 : -1;
    } else {
      const t = allyTarget(p, 460);
      if (t) {
        const d = U.dist(p.x, p.y, t.x, t.y) || 1;
        const ang = Math.atan2(t.y - p.y, t.x - p.x);
        // 遇 Boss / 精英：拉到能打到的距离慢慢磨（风筝）；普通怪走灵宠远击口径
        const big = (t === G.boss) || (!!t.elite);
        p.kiting = big;
        let want, k;
        if (big) {
          want = ALLY_KITE_WANT;
          const ap = ALLY_KITE_WANT * 1.12, bf = ALLY_KITE_WANT * 0.8;
          k = d > ap ? 1 : (d < bf ? -0.85 : 0);
        } else {
          want = 132;
          k = d > want * 1.25 ? 1 : (d < want * 0.75 ? -0.8 : 0);
        }
        const tx = p.x + Math.cos(ang) * 120 * k;
        const ty = p.y + Math.sin(ang) * 120 * k;
        const ddx = tx - p.x, ddy = ty - p.y, dd = Math.hypot(ddx, ddy) || 1;
        dx = ddx / dd; dy = ddy / dd;
        p.dir = Math.cos(ang) >= 0 ? 1 : -1;
      } else {
        p.kiting = false;   // 无怪：原地待命（不绕主角、不追边、不出画面）
      }
    }
    G.autoDodge = (dx || dy) ? { x: dx, y: dy } : null;
    G.autoDodgePrev = p.dodging ? { x: dx, y: dy } : null;
    return { dx, dy };
  }

  // 每帧一次：只处理「停在 play 之外、本来等人点一下」的地方；打仗本身仍归 update
  function tickAuto(dt) {
    if (!G.autoOn) return;
    if (AUTO_OFF_STATES[G.state]) { setAuto(false, true); return; }
    if (G.state === 'dialog') {
      // 客机不替房主点对白：联机节奏以房主为准，否则两边各点各的，镜像会乱
      if (G.coopRole === 'client' && G.coopShared) return;
      G.autoT -= dt;
      if (G.autoT > 0) return;
      if (G.dialogIsChoice) {
        if (G.dialogChoiceOpts && G.dialogChoiceOpts.length) {
          pickChoice(G.dialogChoiceOpts[0].v);   // 抉择一律取第一项
          G.autoT = AUTO_PICK;
        } else G.autoT = 0.3;
        return;
      }
      if (!G.dialogLines) { G.autoT = 0.2; return; }
      const line = G.dialogLines[G.dialogIdx];
      advanceDialog();
      G.autoT = autoLineDelay(line);
      return;
    }
    if (G.state === 'levelup') {
      G.autoT -= dt;
      if (G.autoT > 0) return;
      G.autoT = autoPickCard() ? AUTO_PICK : 0.3;
    }
  }

  function openInsight() {
    const st = shaSt();
    // 这一次顿悟用掉的门槛，用掉之后抬一档
    st.need = Math.max(SHA_NEED, Math.round(st.need * SHA_GROW));
    st.done = (st.done || 0) + 1;
    // 硬间隔：顿悟面板会冻结主循环，之前 Boss 战被它切成 24 秒 5 段、最长一段只 5 秒。
    // 单挑没有小怪，SHA_BOSS_DUEL 让煞气涨得极快，所以 Boss 战再拉长一档。
    st.cool = (G.map && G.map.type === 'boss') ? INSIGHT_COOL * 1.4 : INSIGHT_COOL;
    showCards('煞气顿悟 · 择一', rollInsight());
    Sfx.levelup();
  }
  // 灵石祭炼：花的是全局灵石，次数越多越贵
  function openRefine() {
    if (!G.player) return;
    const ins = insSt(), cost = REFINE_COST[ins.refine];
    const own = ownSkills().filter(s => s.atk);
    if (!own.length) { bsubNote('还没有可祭炼的进攻功法'); Sfx.warn(); return; }
    if (cost == null) { bsubNote('本局祭炼已到顶'); Sfx.warn(); return; }
    if ((save.stones || 0) < cost) { bsubNote('灵石不足 · 需 ' + cost); Sfx.warn(); return; }
    const cards = own.slice(0, 6).map(s => ({
      key: 'R' + s.id, kind: 'R', id: s.id, icon: s.icon || '⚔', name: s.name,
      desc: '祭炼 ' + cost + ' 灵石 · 伤害/范围/攻速/多发/持续，随机一条'
    }));
    showCards('灵石祭炼 · 择一功法', cards);
  }
  // 召灵宠：借身上那只的皮相；没有就召一只灵体（啼魂兽的形）
  function spawnSummon() {
    const pd = petDef();
    const spr = (pd && pd.spr && Sprites[pd.spr]) ? pd.spr : 'tihun';
    const p = G.player;
    G.summon = {
      t: 0, max: 30, x: p.x - 26, y: p.y - 6, cd: 0.3, bob: 0,
      dmg: (G.realm.dmg * 70 + 10) * 0.9, rate: 0.7,
      spr: spr, scale: (pd && pd.scale) || 1.15, name: (pd && pd.name) || '灵体'
    };
    bsubNote((pd ? pd.name : '灵体') + ' 助战 · 30 秒'); Sfx.levelup();
  }
  // 身外化身：玄阴经分神之法。学到就常驻，不占「召灵宠」那一个位置
  function spawnAvatar() {
    const p = G.player; if (!p) return;
    G.avatar = {
      x: p.x + 30, y: p.y + 4, cd: 0.6, bob: 0, spr: 'tihun', scale: 1.1,
      dmg: (G.realm.dmg * 70 + 10) * 1.15, rate: 0.9
    };
    bsubNote('身外化身 · 现');
  }
  function updateAvatar(dt) {
    const a = G.avatar;
    if (!a || !G.player) return;
    const p = G.player, tx = p.x + 30 * (p.dir || 1), ty = p.y + 4;
    a.x += (tx - a.x) * Math.min(1, dt * 5);
    a.y += (ty - a.y) * Math.min(1, dt * 5);
    a.bob = (a.bob || 0) + dt;
    if (G.state !== 'play') return;
    a.cd -= dt;
    if (a.cd > 0) return;
    const t = nearestEnemyFrom(a.x, a.y, 440);
    if (!t) { a.cd = 0.25; return; }
    const ang = Math.atan2(t.y - a.y, t.x - a.x);
    G.bullets.push({
      x: a.x, y: a.y, vx: Math.cos(ang) * 330, vy: Math.sin(ang) * 330,
      r: 6, dmg: a.dmg, life: 1.2, pierce: 1, hit: new Set(), home: true, pet: true, summon: true
    });
    a.cd = a.rate;
  }

  function updateSummon(dt) {
    const s = G.summon;
    if (!s || !G.player) return;
    s.t += dt;
    if (s.t >= s.max) { G.summon = null; bsubNote('灵宠散去'); return; }
    // 站主人另一侧，和真灵宠对称
    const p = G.player, tx = p.x - 26 * -(p.dir || 1), ty = p.y - 6;
    s.x += (tx - s.x) * Math.min(1, dt * 6);
    s.y += (ty - s.y) * Math.min(1, dt * 6);
    s.bob = (s.bob || 0) + dt;
    if (G.state !== 'play') return;
    s.cd -= dt;
    if (s.cd > 0) return;
    const t = nearestEnemyFrom(s.x, s.y, 420);
    if (!t) { s.cd = 0.25; return; }
    const a = Math.atan2(t.y - s.y, t.x - s.x);
    G.bullets.push({
      x: s.x, y: s.y, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340,
      r: 6, dmg: s.dmg, life: 1.2, pierce: 1, hit: new Set(), home: true, pet: true, summon: true
    });
    s.cd = s.rate;
  }

  // 每帧：特殊效果的倒计时 + 修炼感悟 + 把攒满的顿悟排上
  function tickInsight(dt) {
    const st = shaSt();
    // 自然汇聚只认「真正在打」的图，别让坊市/洞府里也飘煞气
    if (G.state === 'play' && G.map && (G.map.type === 'combat' || G.map.type === 'boss' || G.map.type === 'chase') && !G.paused) {
      // 保底：过了 100 秒还没吃满 9 次，汇聚加速追一下 —— 清怪慢的图也不会只给七八次
      const base = G.map.type === 'boss' ? SHA_DRIP_BOSS : SHA_DRIP;
      const catchUp = ((st.done || 0) < 9 && G.time > 100) ? 2.5 : 1;
      gainSha(base * catchUp * dt);
    }
    if (st.x2T > 0) st.x2T = Math.max(0, st.x2T - dt);
    if (st.dmgT > 0) st.dmgT = Math.max(0, st.dmgT - dt);
    // 攒满的顿悟等回到 play 再弹（击杀/清场途中不打断结算），且离上一次至少 INSIGHT_COOL 秒
    if (st.cool > 0) st.cool = Math.max(0, st.cool - dt);
    if (st.pending > 0 && st.cool <= 0 && G.state === 'play' && !G.pendingEnding && G.vacuumT <= 0) { st.pending--; openInsight(); return; }
    st.sayT -= dt;
    if (st.sayT <= 0) {
      st.sayT = 30 + Math.random() * 10;
      if (G.state === 'play') bsubNote(U.pick(INSIGHT_SAY), 3600);
    }
  }
  function gainSha(n) {
    if (G.noSha) return;   // 清场这类「一次性收走」不算击杀产出
    const st = shaSt();
    // 已经吃过 11 / 14 次之后，煞气来得慢一点：高密度图不至于变成十几次连弹
    const damp = (st.done || 0) >= 14 ? 0.35 : ((st.done || 0) >= 11 ? 0.65 : 1);
    const k = (1 + (G.bonus.shaGain || 0) + rp('shaGain') + charmBonus('shaGain')) * (st.x2T > 0 ? 2 : 1) * damp
      * ((G.affix && G.affix.shaGain) || 1)   // 词缀「魔气侵体」：煞气聚得慢
      * weatherMod('shaGain');                // 天时「雾瘴 / 煞潮」：煞气来得快
    st.v += n * k;
    // need <= 0 时 while 会永远成立 → 整个主线程焊死。加一道护栏，宁可这一次不给顿悟
    let guard = 0;
    while (st.need > 0 && st.v >= st.need && guard++ < 64) {
      // 一次只挂一张待弹的顿悟：挂三四张会在硬间隔结束后连着弹四次，把 Boss 战切成一串面板
      if ((st.pending || 0) >= 1) { st.v = st.need; break; }
      st.v -= st.need; st.pending = 1;
    }
    if (st.need > 0 && st.v >= st.need) st.v = st.need;   // 护栏兜底：攒着，下一帧继续
  }
  // 顿悟/祭炼对某门功法的加成（改的是这次出手用的那份配置，不动全局表）
  // 必须按「施法形态」分派字段，否则会抽到空转的卡：
  //   远程/追踪/扇形/天雷 → range 锁敌距、cd 出手间隔、count 弹数、life 持续
  //   爆发 burst           → 范围是 radBase/rad，间隔是 cdBase
  //   环绕 orbit           → 范围是 rad，命中间隔是 cdHit，count 是绕身器数
  //   领域 field           → 范围是 rad，命中间隔是 cdHit，没有弹数/持续
  function insightAtk(id, a) {
    const ins = G.insight, st = G.sha;
    const m = (ins && ins.skills[id]) || null;
    const dmgT = st && st.dmgT > 0 ? 2 : 1;
    if (!m && dmgT === 1) return a;
    const o = Object.assign({}, a);
    const dm = (1 + ((m && m.dmg) || 0)) * dmgT;
    if (dm !== 1) { o.base = (a.base || 0) * dm; o.perLv = (a.perLv || 0) * dm; }
    // 范围：锁敌距离 / 爆发与领域的半径，各自归位
    if (m && m.range) {
      if (a.rad != null) o.rad = a.rad * (1 + m.range);
      if (a.radBase != null) o.radBase = a.radBase * (1 + m.range);
      // 射程不再是像素值，改成往「进度」上乘（见 rangeModel.axes 的 k 参数）。
      // 乘像素没有意义：射程已经硬顶在内切屏幕的椭圆上，乘多少都会被 clamp 回 240/432。
      if (a.range != null) o.rangeK = (a.rangeK || 1) * (1 + m.range);
    }
    // 攻速：出手间隔 / 爆发间隔 / 领域命中间隔
    if (m && m.cd) {
      if (a.cd != null) o.cd = a.cd * (1 - m.cd);
      if (a.cdBase != null) o.cdBase = a.cdBase * (1 - m.cd);
      if (a.cdHit != null) o.cdHit = a.cdHit * (1 - m.cd);
    }
    if (m && m.count) o.countBase = (a.countBase == null ? 1 : a.countBase) + m.count;
    if (m && m.dur && a.life) o.life = a.life * (1 + m.dur);
    return o;
  }

  function queueLevelUp() { G.state = 'levelup'; buildChoicesAndShow(); }
  // 升级三选一的功法池：只收「境界已到（minLv ≤ 当前等级）且还没练到该境界封顶」的功法。
  // 单列出来给 qa/verify-skill-stage.mjs 直接断言「这一阶段只能抽到这些」——不靠随机碰运气。
  function levelPoolOf(lv, skills) {
    const pool = [];
    const capOf = (s) => window.skillCapById ? window.skillCapById(s.id, lv) : s.max;
    for (const s of SKILLS) {
      const cur = (skills && skills[s.id]) || 0;
      if (s.minLv && lv < s.minLv) continue;  // 境界不到，这门功法连门都入不了
      if (cur < capOf(s)) pool.push({ kind: 'skill', id: s.id, name: s.name, icon: s.icon, desc: s.desc + (cur > 0 ? ('（' + cur + '→' + (cur + 1) + ' 重）') : '（新功法）') });
    }
    return pool;
  }
  function buildChoices() {
    const pool = levelPoolOf(G.player.level, G.player.skills);
    pool.sort(() => Math.random() - 0.5);
    const picks = pool.slice(0, 3);
    const fillers = [
      { kind: 'heal', name: '止血丹', icon: '❤', desc: '立即回复50%生命' },
      { kind: 'rain', name: '灵石雨', icon: '💎', desc: '散落一把灵石与修为' },
      { kind: 'fortune', name: '福缘', icon: '🍀', desc: '随机功法+1级' }
    ];
    // 兜底卡不许重复：原来 U.pick 可能连抽两张「福缘」，实玩里被当成重复项记了一笔
    const usedKind = new Set(picks.map(c => c.kind));
    for (const f of fillers) {
      if (picks.length >= 3) break;
      if (usedKind.has(f.kind)) continue;
      usedKind.add(f.kind); picks.push(f);
    }
    return picks;
  }
  function buildChoicesAndShow() {
    const t = document.querySelector('#levelup .lu-title'); if (t) t.textContent = '进阶 · 三次机缘，择其一';
    const choices = buildChoices();
    elCards.innerHTML = '';
    for (const c of choices) {
      const el = document.createElement('div'); el.className = 'card';
      el.innerHTML = '<div class="cicon">' + c.icon + '</div><div class="cname">' + c.name + '</div><div class="cdesc">' + c.desc + '</div>';
      el.addEventListener('click', () => chooseCard(c));
      elCards.appendChild(el);
    }
    elLevelup.style.display = 'flex';
  }
  function chooseCard(c) {
    if (c.kind === 'skill') {
      G.player.skills[c.id] = (G.player.skills[c.id] || 0) + 1;
      if (c.id === 'sword') bumpSwordPick(true);
      syncCultivate();
    } else if (c.kind === 'heal') G.player.hp = Math.min(G.player.maxhp, G.player.hp + G.player.maxhp * 0.5);
    else if (c.kind === 'rain') {
      for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, dd = U.rand(20, 120); G.gems.push({ x: G.player.x + Math.cos(a) * dd, y: G.player.y + Math.sin(a) * dd, r: 5, val: 2 }); }
      dropStone(G.player.x, G.player.y, 4);
    } else if (c.kind === 'fortune') {
      const capNow = (s) => window.skillCapById ? window.skillCapById(s.id, G.player.level) : s.max;
      const own = SKILLS.filter(s => (!s.minLv || G.player.level >= s.minLv) && (G.player.skills[s.id] || 0) > 0 && (G.player.skills[s.id] || 0) < capNow(s));
      if (own.length) { const s = U.pick(own); G.player.skills[s.id]++; if (s.id === 'sword') bumpSwordPick(true); }
      else {
        // 只看境界够得着的：原来没筛 minLv，可能给一本这个境界根本练不了的功法
        const ns = SKILLS.find(s => !(G.player.skills[s.id]) && (!s.minLv || G.player.level >= s.minLv));
        if (ns) { G.player.skills[ns.id] = 1; if (ns.id === 'sword') bumpSwordPick(true); }
        else { dropStone(G.player.x, G.player.y, 6); bsubNote('功法已在册 · 化灵石一捧'); }
      }
      recalcMaxhp(); syncCultivate();
    }
    // 功法觉醒（20261219J）：刚升的这一重若到本境界封顶，立刻质变并落档
    const _awk = checkAwakens();
    if (_awk) recalcMaxhp(true);
    renderCharms();
    elLevelup.style.display = 'none';
    Sfx.levelup();
    if (c.kind === 'skill') Sfx.buff();
    else if (c.kind === 'heal') Sfx.heal();
    else if (c.kind === 'rain') Sfx.nova();
    if (G.player.xp >= G.player.next) {
      G.player.xp -= G.player.next; G.player.level++; G.player.next = xpNeed(G.player.level);
      checkRealm();
      buildChoicesAndShow();
    } else { G.state = 'play'; last = performance.now(); }
  }

  // ---------- 主更新 ----------
  function update(dt) {
    G.time += dt;
    bsubTick(dt);   // 战斗字幕：按战斗进程推进（开场 / 中段 / 各事件由战斗节点触发）
    tickPhase(dt);  // 本命法相（20261219J）：有法相时定时现身一击
    save.playTime = (save.playTime || 0) + dt;   // 生涯累计时长（游戏内时间，与 G.time 同源）
    tickGarden(dt);
    tickBuffs(dt);
    tickInsight(dt);

    // 联机：等房主把对话点完（客机已先点掉 / 房主还在对话）
    // 场上怪物、功法特效、掉落一律静止；仍保留联机收发与队友插值，聊天与暂停不受影响
    if (G.coopFrozen) {
      if (window.Coop) { window.Coop.tickSend(dt); window.Coop.update(dt); }
      if (G.shake > 0) G.shake -= dt * 40;
      if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.1);
      return;
    }

    // 打击停顿（顿帧）：极短冻结，只为手感
    if (G.hitStop > 0) {
      G.hitStop -= dt;
      updateParts(dt);
      if (window.Coop) window.Coop.update(dt);   // 顿帧里也让队友位置平滑
      if (G.shake > 0) G.shake -= dt * 40;
      if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.1);
      return;
    }

    const p = G.player;
    if (!p) return;   // 进图过渡帧：state 已切到 play，人还没立起来
    if (p.dodgeFx > 0) p.dodgeFx = Math.max(0, p.dodgeFx - dt);   // 侧身淡墨尾迹计时（每帧淡出）
    let dx = 0, dy = 0, _sideMul = 0;
    // 自动战斗：大衍挂机 = 灵宠同款自由 AI —— 键与摇杆一律不认，剩下的交给自动索敌；
    // 主动找怪打、遇 Boss/精英风筝、遇险侧身让半步（躲的是弹幕和冲刺，不是躲怪）
    if (!G.autoOn) {
      if (keys.left) dx--; if (keys.right) dx++; if (keys.up) dy--; if (keys.down) dy++;
      if (jx !== 0 || jy !== 0) { dx = jx; dy = jy; }
      // 对决 P3：白招自动侧身 —— 只在没有任何输入时接管一小步（红 / 蓝 / 黑 永不自动侧身）
      if (duelOn()) {
        const _sd = duelSideStep(p, dt, dx === 0 && dy === 0);
        if (_sd) { dx = _sd.x; dy = _sd.y; _sideMul = _sd.mul || 1.35; }
      }
    } else {
      const ad = playerAutoDir(p, dt);
      dx = ad.dx; dy = ad.dy;
    }
    const len = Math.hypot(dx, dy) || 1;
    // 定身（夺舍 / 禁制 / 蛛丝）与冻缓（极寒之气）：Boss 招式里"控"的那一半
    const ctrlK = (p.rootT > 0) ? 0 : (p.slowT > 0 ? (p.slowK || 0.5) : 1);
    let sp = p.spd * spdMul() * (1 + (G.bonus.spd || 0)) * ctrlK;
    if (G.flyOn) sp *= 1.3;   // 御剑 / 御空：比步行快一线
    // 弹反长按护体：移速衰减（金刚符自带更轻的 moveSlow，其余载体走 HOLD.moveSlow）
    if (G.parry && G.parry.state === 'hold') {
      const pc = parryCarrier();
      const ms = (pc && pc.hold && pc.hold.moveSlow != null) ? pc.hold.moveSlow : (window.PARRY ? PARRY.HOLD.moveSlow : 0.6);
      sp *= (1 - ms);
    }
    p.x += (dx / len) * sp * dt * (_sideMul > 0 ? _sideMul : 1); p.y += (dy / len) * sp * dt * (_sideMul > 0 ? _sideMul : 1);
    if (dx !== 0) p.dir = dx > 0 ? 1 : -1;
    // 迈步相位只在真的走的时候推进：站着的时候腿不该还在摆
    p.moving = (dx !== 0 || dy !== 0);
    if (p.moving) p.gait = (p.gait || 0) + dt * 9.5;
    const rg = rb('regen') + passiveSum('regen') + buffSum('regen') + (G.bonus.regen || 0) + gb('regen');
    if (rg > 0 && p.hp < p.maxhp) p.hp = Math.min(p.maxhp, p.hp + rg * dt);
    if (p.iv > 0) p.iv -= dt;
    if (p.rootT > 0) p.rootT -= dt;
    if (p.slowT > 0) p.slowT -= dt;
    if (p.dashFx > 0) p.dashFx -= dt;
    if (G.dashCd > 0) G.dashCd -= dt;
    // 锋芒窗口：闪身之后这一小段里出手更重（见 dashPlayer / damageEnemy）
    if (G.edgeT > 0) {
      G.edgeT = Math.max(0, G.edgeT - dt);
      if (G.edgeT <= 0 && p) p.edgeOn = false;
    }
    if (p.hurtFlash > 0) p.hurtFlash -= dt;
    if (p.atkAnim > 0) p.atkAnim -= dt;
    if (p.atkCd > 0) p.atkCd -= dt;
    G.fieldSlow = G.fieldSlow || [];

    // 连斩衰减
    if (G.comboT > 0) {
      G.comboT -= dt;
      if (G.comboT <= 0) resetCombo();
    }

    fireWeapons(dt);
    updateAuras(dt);
    tickAlchQuota(dt);

    // 硬跟随 + 闪身镜头滞后：先停一拍（hold），再按指数平滑追上，帧率无关、不掉帧
    if (G.camLag) {
      if (G.camLag.hold > 0) {
        G.camLag.hold -= dt;
      } else {
        const ease = 1 - Math.exp(-dt * 18);
        G.camLag.x -= G.camLag.x * ease;
        G.camLag.y -= G.camLag.y * ease;
        if (Math.abs(G.camLag.x) < 0.5 && Math.abs(G.camLag.y) < 0.5) G.camLag = null;
      }
      G.cam.x = p.x - W / 2 + (G.camLag ? G.camLag.x : 0);
      G.cam.y = p.y - H / 2 + (G.camLag ? G.camLag.y : 0);
    } else {
      G.cam.x = p.x - W / 2; G.cam.y = p.y - H / 2;
    }
    ensureDecor();

    // 双人联机 P2：发本地位置 + 插值队友
    if (window.Coop) { window.Coop.tickSend(dt); window.Coop.update(dt); }
    // P6：队友倒了就凑过去站着救人（站满 RESCUE_NEED 秒才算救起）
    if (G.partner && G.partner.down && G.partner.shown) {
      tickRescue(dt, U.dist(p.x, p.y, G.partner.x, G.partner.y) < RESCUE_R);
    } else if (G.rescueT > 0) G.rescueT = 0;

    updateBullets(dt);
    updateFxBullets(dt);   // 队友攻击特效（纯视觉，不判伤害）
    // 共斗中（同图 + 双方都在战斗/倒地）才由房主权威；不在同一张图时各打各的，本地照常遇敌
    if (G.coopRole === 'client' && G.coopShared) {
      // 客机：怪 / 弹幕由房主权威驱动，本地不跑 AI 与碰撞（伤害判定全在房主侧）
    } else {
      updateEBullets(dt);
      updateEnemies(dt);
    }
    updatePet(dt);
    updateSummon(dt);
    updateAvatar(dt);
    updateMate(dt);
    tickAllyRevive(dt);   // 第118轮：十息自动复活 / 灵石不够就一直躺着
    tickQuickCd(dt);
    updateParry(dt);   // 弹反状态机 + 蚀 DoT（凡人味防御 · 20261111D）
    tickPetFeed(dt);
    // 共斗时客机只渲染 Boss（走房主快照镜像），不替房主跑 Boss 的 AI 与出招
    if (G.bossActive && !(G.coopRole === 'client' && G.coopShared)) updateBoss(dt);

    // Boss 登场调度（共斗时客机不自己刷：进度已对齐房主，Boss 走房主快照的镜像，避免两个 Boss）
    // 对决 P4：导演接管时（G.duel.on）不走 bossAt 时钟 —— R2 清场 → 静场 2s → 导演自己 spawnBoss()
    if (G.map && G.map.boss && !G.bossSpawned && !(G.coopRole === 'client' && G.coopShared) && !(G.duel && G.duel.on)) {
      // 战斗图写了 Boss 却漏写 bossAt，在这里会静默变成「永远不刷」——at 恒为 0，条件是 at > 0。
      // 掩月宗就是这么卡了一个版本：小怪滚滚来，Boss 到不了，玩家一直打空场。
      // 所以给一个兜底时点：战斗图漏填一律 120s 登场，「有 Boss 就一定会来」。
      // type:'boss' 不吃这条 —— 它是开场回调里直接 spawnBoss()，不靠时钟。
      const at = (G.map.bossAt > 0) ? G.map.bossAt
        : (G.map.type !== 'boss' ? 120 : 0);
      if (at > 0 && G.time >= at - 3 && !G.bossWarned) { G.bossWarned = true; bsubNote('妖气逼近 · ' + ((G.map.boss && G.map.boss.name) || '强敌') + '将至'); Sfx.warn(); }
      if (at > 0 && G.time >= at) spawnBoss();
    }

    // 逃亡图的追兵强敌：到点现身，但不改「撑到时辰脱身」的规则
    if (G.map && G.map.type === 'chase' && !G.chaseDone
        && !(G.coopRole === 'client' && G.coopShared)) tickChaseBosses();

    // 追逃图：打不过就跑。撑到时辰，自然脱身
    if (G.map && G.map.type === 'chase' && G.map.escapeAt && !G.chaseDone && G.time >= G.map.escapeAt
        && !(G.coopRole === 'client' && G.coopShared)) {   // 共斗时脱身由房主广播 end，客机不自行结算
      G.chaseDone = true; G.bossSpawned = true;
      G.enemies.length = 0; G.ebullets.length = 0;
      battleSub('escape', { note: '追兵已远 · 脱身' }); Sfx.win();
      G.vacuumT = 0.9; G.pendingEnding = true;
    }

    if (!G.bossActive && G.vacuumT <= 0 && !G.bossSpawned && !(G.coopRole === 'client' && G.coopShared)) spawnDirector(dt);
    // 替代胜利条件（撑过 / 守阵 / 逃遁）：原著里「打不过只能熬过去」的图，目标不是杀光。
    // 与逃亡图 escapeAt 同一条收尾链路；到点清场、走 outro → finishMap。共斗由房主广播 end。
    // 大道归一（daoyi）：这一图不靠时钟，光团收满即「归一」。归一之后古或今的混沌护体自散，
    // 可人还站着 —— 所以这里只清 modeRun，不进 finishMap，仍按 Boss 图打下去。
    if (G.modeRun && G.modeRun.kind === 'merge' && G.modeRun.orbs && !G.chaseDone
        && G.vacuumT <= 0 && !(G.coopRole === 'client' && G.coopShared)) {
      const mr = G.modeRun;
      for (let i = 0; i < mr.orbs.length; i++) {
        const o = mr.orbs[i];
        if (o.got) continue;
        if (U.dist(p.x, p.y, o.x, o.y) <= 52) {
          o.got = 1; mr.got++;
          bsubNote('法则归位 · ' + o.name + '　（' + mr.got + ' / ' + mr.need + '）'); Sfx.buff();
        }
      }
      if (mr.got >= mr.need && !mr.done) {
        mr.done = 1;
        // X5C1385：三千大道融进混沌法则之后，古或今那层混沌护体才散得开
        if (G.boss) { G.boss.ward = 0; G.boss.wardT = G.time + WARD_SEC; battleSub('break', { boss: G.boss.name, note: mr.win }); }
        else {
          // 归一之前就把人打倒了（隔瓶只吃一成，但硬打也打得死）：瓶壁随归一一起散，
          // 没有 Boss 可打了，这一关就地收尾 —— 否则会停在「九团收满、无人可杀」的空场里。
          battleSub('clear', { note: mr.win }); G.vacuumT = 0.9; G.pendingEnding = true;
        }
        Sfx.win();
        G.victoryNote = mr.win;
        G.modeRun = null;
      }
    }
    if (G.modeRun && !G.chaseDone && G.vacuumT <= 0
        && !(G.coopRole === 'client' && G.coopShared)) {
      const mr = G.modeRun;
      let holdOk = true;
      // forge 也有 radius（炉盖），但那是「炼化范围」，与守阵的停表逻辑不是一回事
      if (mr.kind !== 'forge' && mr.radius > 0) {
        holdOk = U.dist(p.x, p.y, mr.cx, mr.cy) <= mr.radius;
        if (!holdOk && !mr.out) { mr.out = 1; bsubNote('离阵太远 · 阵纹停转，回到阵心'); }
        if (holdOk && mr.out) { mr.out = 0; bsubNote('回到阵心 · 阵纹续转'); }
      }
      // 潜入：贴到守卫眼皮底下就攒侦测，退开就回落。满百不是判负，是「惊动了人」——
      // 原著里韩立被撞破也是接着拿走东西再脱身，所以只把脱身段提前。
      if (mr.kind === 'stealth' && mr.seenR > 0 && !mr.caught) {
        let near = 0;
        for (let i = 0; i < G.enemies.length; i++) {
          const e = G.enemies[i];
          if (e && !e._dead && U.dist(e.x, e.y, p.x, p.y) <= mr.seenR) near++;
        }
        if (G.boss && G.boss.hp > 0 && U.dist(G.boss.x, G.boss.y, p.x, p.y) <= mr.seenR * 1.3) near += 2;
        mr.seen = Math.max(0, Math.min(100,
          mr.seen + (near > 0 ? mr.seenRate * Math.min(near, 3) : -mr.seenDecay) * dt));
        const sh = mr.seen >= 80 ? 4 : mr.seen >= 50 ? 3 : mr.seen >= 25 ? 2 : mr.seen > 0 ? 1 : 0;
        if (sh > mr.seenHint) {
          mr.seenHint = sh;
          if (sh > 0) bsubNote('行迹 · 已被察觉 ' + Math.round(mr.seen) + '%');
        }
        if (mr.seen >= 100) {
          mr.caught = 1;
          mr.sec = Math.min(mr.sec, mr.t + mr.escapeSec);   // 只剩硬闯这一段
          bsubNote(mr.winCaught); Sfx.win();
        }
      }
      // 斩尸（seal）：三处符位一处处钉。站进当前那处圈里，锁链才往里收；走开只是停住，
      // 钉上的不会自己松 —— 三处钉满，恶尸便脱了壳。
      if (mr.kind === 'seal' && mr.pts) {
        const pt = mr.pts[mr.cur];
        holdOk = false;
        if (pt) {
          const inR = U.dist(p.x, p.y, pt.x, pt.y) <= mr.nodeR;
          if (inR) {
            mr.touched = 1;
            mr.k += dt;
            if (mr.k >= mr.nodeSec) {
              pt.done = 1; mr.cur++; mr.k = 0;
              bsubNote(pt.name + ' 已钉 · 虚光锁链收束'); Sfx.buff();
            }
          }
          if (!inR && mr.touched && !mr.out) { mr.out = 1; bsubNote('离了符位 · 锁链停在半途'); }
          if (inR && mr.out) { mr.out = 0; bsubNote('归位 · 锁链续收'); }
          holdOk = inR;
        }
        if (mr.cur >= mr.pts.length) mr.t = mr.sec;   // 三处钉满，直接算斩尸成
      }
      // 雷海炼剑（forge）：坐在炉盖上炼化，进度才走；雷影撞炉掉炉体，炉体一破只剩强撑。
      // 雷影是被玩家引过来的（怪追人，人站炉边），所以这一场真正要守的是自己的站位。
      if (mr.kind === 'forge') {
        const inR = U.dist(p.x, p.y, mr.cx, mr.cy) <= mr.radius;
        holdOk = mr.broke ? true : inR;
        if (!inR && !mr.broke && !mr.out) { mr.out = 1; bsubNote('离了炉盖 · 炼化停住，回炉上去'); }
        if (inR && mr.out) { mr.out = 0; bsubNote('回到炉盖 · 剑气续炼'); }
        if (!mr.broke) {
          let hit = 0;
          for (let i = 0; i < G.enemies.length; i++) {
            const e = G.enemies[i];
            if (e && !e._dead && U.dist(e.x, e.y, mr.cx, mr.cy) <= mr.objR + e.r) hit++;
          }
          if (G.boss && G.boss.hp > 0 && U.dist(G.boss.x, G.boss.y, mr.cx, mr.cy) <= mr.objR + G.boss.r) hit += 2;
          if (hit > 0) {
            mr.objHp = Math.max(0, mr.objHp - mr.objRate * hit * dt);
            const w = mr.objHp <= 30 ? 3 : mr.objHp <= 60 ? 2 : mr.objHp <= 85 ? 1 : 0;
            if (w > mr.warned) {
              mr.warned = w;
              bsubNote('雷影撞炉 · 炉体 ' + Math.round(mr.objHp) + '%'); Sfx.warn();
            }
            if (mr.objHp <= 0) {
              mr.broke = 1;
              mr.sec = Math.min(mr.sec, mr.t + mr.brokeSec);   // 炉裂之后只剩强撑这一段
              bsubNote(mr.winBroke); Sfx.warn();
            }
          }
        }
      }
      if (holdOk) mr.t += dt;
      // seal 的进度不看时钟（钉满三处即止），报「还剩几息」只会误导
      if (mr.kind !== 'seal') {
        const left = Math.max(0, mr.sec - mr.t);
        const h = left <= 10 ? 3 : left <= mr.sec * 0.5 ? 2 : left <= mr.sec * 0.8 ? 1 : 0;
        if (h > mr.hinted) {
          mr.hinted = h;
          if (left > 0) bsubNote((mr.tip ? mr.tip + ' · ' : '') + '还剩 ' + Math.ceil(left) + ' 息');
        }
      }
      if (mr.t >= mr.sec) {
        G.chaseDone = true; G.bossSpawned = true;
        G.boss = null; G.bossActive = false;
        const winTxt = mr.caught ? mr.winCaught : mr.win;
        G.victoryNote = winTxt;
        G.enemies.length = 0; G.ebullets.length = 0;
        G.modeRun = null; G.trial = null;
        battleSub('clear', { note: winTxt }); Sfx.win();
        G.vacuumT = 0.9; G.pendingEnding = true;
      }
    }
    if (G.trial) updateTrial(dt);   // 开局教学战：场上清空即结算
    if (duelOn()) duelTick(dt);     // 对决 P4：三轮导演（R1 → R2 → 静场 → R3 首领；非 combat 图 / 非 ?duel=1 直接空转）
    // Boss 战后收取战利品（演出 + 自动入袋）
    if (G.vacuumT > 0) {
      G.vacuumT -= dt;
      vacuumPickups(dt, 900);
      if (G.vacuumT <= 0) {
        collectAllPickups(true);   // 只收一屏之内：视野外的留在原地
        autoSave();
        if (G.pendingEnding) {
          G.pendingEnding = false;
          // 共斗中的客机不自己走收尾：结尾由房主驱动（收尾对话同步 + end 广播）。
          // 否则客机会在镜像完房主的收尾对话后，又凭本地 pendingEnding 再播一遍整段对话，
          // 逼人点第二次才进结算 —— 这就是「打完 Boss 客机还要再点一遍」的根因。
          if (G.coopRole === 'client' && G.coopShared) return;
          startOutro(); return;
        }
      }
    }
    updatePickups(dt);
    updateParts(dt);
    if (G.shake > 0) G.shake -= dt * 40;
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.1);

    if (G.state === 'play') checkStory();
    if (G.state === 'play') updateEncounters(dt);

    if (G.state === 'play' && p.xp >= p.next) {
      // 大境界卡一道门：材料齐了也不再自动破关 —— 得回洞府「进阶」走那段剧情才破
      const req = breakReqFor(p.level + 1);
      if (req) { p.xp = Math.min(p.xp, p.next - 0.5); markBlocked(req); }
      else {
        // 小境界（原著点名的那几处，如结丹中期的碧焰酒）：没备物事就过不去
        const mn = minorReqFor(p.level + 1);
        if (mn && minorHave(mn) <= 0) {
          p.xp = Math.min(p.xp, p.next - 0.5);
          if (G.minorHint !== p.level + 1) {
            G.minorHint = p.level + 1;
            const mi = Items.get(mn.item);
            bsubNote('修为已至 ' + mn.realm + ' 关口 · 须服「' + (mi ? mi.name : mn.item) + '」', 3600);
          }
        } else if (G.vacuumT > 0 || G.pendingEnding) { autoLevelUp(); }
        else {
          if (mn) payMinor(mn);
          p.xp -= p.next; p.level++; p.next = xpNeed(p.level);
          checkRealm();
          queueLevelUp();
        }
      }
    }
  }

  // ---------- 渲染 ----------
  let grassPat = null;
  // 皮肤 · 场景底色：鬼谷水墨皮把各地图的绿底/彩底统一晕染成宣纸淡墨调（JS 端与 CSS 滤镜配合）
  function skinBg(bg) {
    if (!save || save.skin !== 'guigu') return bg;
    // 按原底色亮度分两档：亮地图（野外/雪原）用宣纸暖白晕染，暗地图（魔域/深渊）用淡墨灰晕染
    let lum = 0.3;
    try {
      const hex = (bg && bg.base) || '#36532f';
      const n = parseInt(hex.slice(1), 16);
      lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    } catch (e) {}
    return lum > 0.42
      ? { base: '#dbd5c3', a: '#e3ddcb', b: '#cdc7b5' }   // 宣纸暖白（a 为晕染亮部）
      : { base: '#cbc5b3', a: '#d5cfbd', b: '#bcb6a4' };  // 旧纸（暗地图也留纸感，只是略沉一档）
    // 之前的暗地图走 #8f8a79，整屏成了土黄褐 —— 国画要的是"纸"，纸本来是亮的。
    // 暗地图的区别只该是"纸旧一点"，不是"纸脏了"。
    // 纸底刻意比精灵的纸白（239,233,219）压一档：白衣/白骨在纸上才浮得出来，否则白对白一片糊。
  }
  // 一角构图晕墨层（鬼谷水墨皮专用）：四角淡墨 + 底部平远远山，中央留白。
  // 离屏画布一次性烘焙，随皮肤/视口尺寸重建；每帧只多一次 drawImage。
  // ---------- 视差背景：远山/寒林/近景 分层随相机横移；屏幕固定框景保留 ----------
  // 原 wash 是一张整屏合成、钉死在屏幕上（D3：相机一动，纸纹和远山浮在原地）。
  // 现拆成：框景(屏幕固定) + 远(0.18)/中(0.45)/近(0.8) 三层随相机横移 + 世界肌理(1:1)。
  // 约束：仍「四角淡墨/暗角 + 中央留白」，横移幅度小（系数<1），不产生眩晕。两皮各一套。
  let pxCache = null;
  function parallaxLayers() {
    const skin = (save && save.skin === 'guigu') ? 'guigu' : 'jin';
    if (pxCache && pxCache.w === W && pxCache.h === H && pxCache.skin === skin) return pxCache;
    const jin = (skin !== 'guigu');
    // 调色：水墨用墨/纸；鎏金用暗金+暗角（暗部皮不纸化，保留深色噪点底 + 高对比特效）
    const C = jin
      ? { corner: 'rgba(16,10,4,', fog: 'rgba(22,16,8,', mtn: 'rgba(44,32,16,', ridge: 'rgba(82,60,28,',
          tree: 'rgba(26,20,12,', stone: 'rgba(34,26,14,', bank: 'rgba(64,48,24,', cun: 'rgba(92,68,32,' }
      : { corner: 'rgba(60,56,48,', fog: 'rgba(62,58,48,', mtn: 'rgba(60,56,48,', ridge: 'rgba(52,48,40,',
          tree: 'rgba(46,42,34,', stone: 'rgba(58,54,46,', bank: 'rgba(52,48,40,', cun: 'rgba(46,42,34,' };
    const mk = (fn) => { const c = document.createElement('canvas'); c.width = W; c.height = H; fn(c.getContext('2d')); return c; };

    // 笔形/石/坡岸/树/皴：与原有 wash 同一套笔法，仅多收一个 g（每层独立离屏画布）
    const brush = (g, x0, y0, cx, cy, x1, y1, w0, w1, a) => {
      const N = 14, at = (t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]; };
      const L = [], Rr = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, p0 = at(t), pa = at(Math.max(0, t - 0.02)), pb = at(Math.min(1, t + 0.02));
        const dx = pb[0] - pa[0], dy = pb[1] - pa[1], len = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
        L.push([p0[0] - dy / len * w, p0[1] + dx / len * w]); Rr.push([p0[0] + dy / len * w, p0[1] - dx / len * w]);
      }
      g.beginPath(); g.moveTo(L[0][0], L[0][1]);
      for (let i = 1; i < L.length; i++) g.lineTo(L[i][0], L[i][1]);
      for (let i = Rr.length - 1; i >= 0; i--) g.lineTo(Rr[i][0], Rr[i][1]);
      g.closePath(); g.fillStyle = C.tree + a.toFixed(3) + ')'; g.fill();
    };
    const cun = (g, cx, cy, w, n, seed) => {
      let sd = seed; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < n; i++) {
        const x = cx + (rnd() - 0.5) * w, y = cy + (rnd() - 0.5) * w * 0.26, len = w * (0.06 + rnd() * 0.05);
        brush(g, x, y, x + len * 0.42, y - len * 0.32, x + len * 0.95, y - len * 0.72, 2.0, 0.5, 0.16);
      }
    };
    const bank = (g, x0, x1, yb, amp, a) => {
      g.beginPath();
      for (let px = x0; px <= x1; px += 8) {
        const t = (px - x0) / (x1 - x0), y = yb - amp * Math.sin(t * Math.PI) * (0.7 + 0.3 * Math.sin(t * 7.5));
        if (px === x0) g.moveTo(px, y); else g.lineTo(px, y);
      }
      g.strokeStyle = C.bank + a + ')'; g.lineWidth = 1.15; g.lineCap = 'round'; g.stroke();
    };
    const tree = (g, bx, by, h, lean, a, seed) => {
      let sd = seed; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
      const topX = bx + lean, topY = by - h;
      brush(g, bx, by, bx + lean * 0.30 - lean * 0.16, by - h * 0.55, topX, topY, Math.max(2.8, h * 0.029), Math.max(0.5, h * 0.0038), a);
      brush(g, bx, by - h * 0.022, bx - h * 0.048, by - h * 0.004, bx - h * 0.086, by - h * 0.014, Math.max(1.2, h * 0.0075), 0.35, a * 0.72);
      brush(g, bx, by - h * 0.022, bx + h * 0.052, by - h * 0.002, bx + h * 0.092, by - h * 0.012, Math.max(1.2, h * 0.0075), 0.35, a * 0.72);
      for (let k = 0; k < 3; k++) {
        const t = 0.09 + k * 0.17 + rnd() * 0.05, tx = bx + (topX - bx) * t, ty = by - h * t, w = Math.max(1.8, h * 0.020 * (1 - t));
        g.beginPath(); g.ellipse(tx + (rnd() - 0.5) * w * 0.6, ty, w * 0.60, w * 0.22, (rnd() - 0.5) * 0.6, 0, 6.29);
        g.fillStyle = C.tree + Math.min(1, a * 1.2).toFixed(3) + ')'; g.fill();
      }
      const tips = [];
      for (let k = 0; k < 5; k++) {
        const t = 0.34 + k * 0.132 + rnd() * 0.028, sx = bx + (topX - bx) * t - lean * 0.10 * Math.sin(t * 3), sy = by - h * t;
        const dir = (k % 2) ? 1 : -1, len = h * (0.34 - k * 0.046) * (0.85 + rnd() * 0.3), ex = sx + dir * len, ey = sy - len * (0.34 + rnd() * 0.26);
        brush(g, sx, sy, sx + dir * len * 0.62, sy - len * 0.06, ex, ey, Math.max(1.6, h * 0.013), Math.max(0.45, h * 0.0028), a * 0.96);
        tips.push([ex, ey]);
        if (k < 4) {
          const mx = sx + (ex - sx) * 0.58, my = sy + (ey - sy) * 0.58, l2 = len * (0.44 + rnd() * 0.2), t2x = mx + dir * l2 * 0.42, t2y = my - l2 * 0.92;
          brush(g, mx, my, mx + dir * l2 * 0.34, my - l2 * 0.30, t2x, t2y, Math.max(0.9, h * 0.0075), Math.max(0.35, h * 0.0016), a * 0.82);
          tips.push([t2x, t2y]);
          if (k % 2 === 0) { brush(g, t2x, t2y, t2x + dir * l2 * 0.20, t2y - l2 * 0.22, t2x + dir * l2 * 0.30, t2y - l2 * 0.50, Math.max(0.6, h * 0.004), 0.3, a * 0.7); tips.push([t2x + dir * l2 * 0.30, t2y - l2 * 0.50]); }
        }
      }
      for (let k = 0; k < tips.length; k++) {
        if (rnd() > 0.55) continue;
        const tx = tips[k][0], ty = tips[k][1];
        for (let m = 0, n = 2 + ((rnd() * 3) | 0); m < n; m++) {
          const px = tx + (rnd() - 0.5) * h * 0.085, py = ty + (rnd() - 0.5) * h * 0.06;
          g.beginPath(); g.ellipse(px, py, h * (0.009 + rnd() * 0.006), h * (0.005 + rnd() * 0.004), (rnd() - 0.5) * 1.4, 0, 6.29);
          g.fillStyle = C.tree + (a * 0.62).toFixed(3) + ')'; g.fill();
        }
      }
    };
    const stone = (g, cx, cy, sw, sh, alpha) => {
      g.beginPath();
      g.moveTo(cx - sw / 2, cy + sh);
      g.quadraticCurveTo(cx - sw * 0.44, cy - sh * 0.2, cx - sw * 0.16, cy - sh * 0.52);
      g.quadraticCurveTo(cx + sw * 0.04, cy - sh * 0.78, cx + sw * 0.24, cy - sh * 0.36);
      g.quadraticCurveTo(cx + sw * 0.44, cy - sh * 0.08, cx + sw / 2, cy + sh);
      g.closePath(); g.fillStyle = C.stone + alpha + ')'; g.fill();
    };

    // 屏幕固定框景：四角 + 整屏竖向明暗（锁住「四角淡墨/暗角 + 中央留白」）
    const frame = mk((g) => {
      const corner = (cx, cy, r, a) => { const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, C.corner + a + ')'); rg.addColorStop(1, C.corner + '0)'); g.fillStyle = rg; g.fillRect(cx - r, cy - r, r * 2, r * 2); };
      const R = Math.max(W, H) * 0.46;
      const vg = g.createLinearGradient(0, 0, 0, H);
      vg.addColorStop(0, C.fog + '0.055)'); vg.addColorStop(0.55, C.fog + '0.015)'); vg.addColorStop(1, C.fog + '0.085)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
      corner(0, 0, R, jin ? 0.22 : 0.14); corner(W, 0, R * 0.85, jin ? 0.18 : 0.11);
      corner(0, H, R, jin ? 0.24 : 0.15); corner(W, H, R, jin ? 0.20 : 0.12);
    });
    // 远山：底部两叠剪影，周期整除 W → 横向无缝平铺；横移系数最小（0.18）
    const far = mk((g) => {
      const mountain = (baseY, amp, alpha, k, phase) => {
        const fillPath = () => { g.beginPath(); g.moveTo(-4, H + 4); for (let px = 0; px <= W + 8; px += 8) { const t = px / W, y = baseY - amp * (0.55 + 0.45 * Math.sin(t * Math.PI * 2 * k + phase)) * Math.sin(t * Math.PI); g.lineTo(px, y); } g.lineTo(W + 4, H + 4); g.closePath(); };
        fillPath(); g.fillStyle = C.mtn + alpha + ')'; g.fill();
        g.beginPath(); for (let px = 0; px <= W + 8; px += 8) { const t = px / W, y = baseY - amp * (0.55 + 0.45 * Math.sin(t * Math.PI * 2 * k + phase)) * Math.sin(t * Math.PI); if (px === 0) g.moveTo(px, y); else g.lineTo(px, y); }
        g.strokeStyle = C.ridge + (alpha * 1.4).toFixed(3) + ')'; g.lineWidth = 1.25; g.lineJoin = 'round'; g.stroke();
      };
      mountain(H * 0.94, H * 0.10, jin ? 0.16 : 0.12, 3, 0.8);
      mountain(H * 0.97, H * 0.06, jin ? 0.10 : 0.07, 5, 2.3);
    });
    // 中景：坡岸 + 皴 + 两株远树（横移 0.45）
    const mid = mk((g) => {
      bank(g, 0, W * 0.32, H * 0.900, H * 0.022, jin ? 0.22 : 0.165);
      bank(g, W * 0.70, W, H * 0.912, H * 0.017, jin ? 0.18 : 0.135);
      cun(g, W * 0.10, H * 0.955, W * 0.30, 10, 11);
      cun(g, W * 0.90, H * 0.970, W * 0.22, 8, 23);
      tree(g, W * 0.285, H * 0.920, H * 0.140, W * 0.030, jin ? 0.30 : 0.21, 31);
      tree(g, W * 0.752, H * 0.934, H * 0.120, -W * 0.024, jin ? 0.24 : 0.17, 43);
    });
    // 近景：左右两株近树 + 两角坡石（横移 0.8，近世界速）
    const near = mk((g) => {
      stone(g, W * 0.06, H * 0.975, W * 0.46, H * 0.070, jin ? 0.16 : 0.10);
      stone(g, W * 0.94, H * 0.988, W * 0.40, H * 0.055, jin ? 0.12 : 0.075);
      tree(g, W * 0.150, H * 0.958, H * 0.240, W * 0.056, jin ? 0.62 : 0.46, 7);
      tree(g, W * 0.868, H * 0.985, H * 0.180, -W * 0.046, jin ? 0.50 : 0.36, 19);
    });
    // 世界坐标极淡肌理（随相机 1:1 移动，治「地面浮在原地」）
    const grainTile = (() => { const s = 256, c = document.createElement('canvas'); c.width = s; c.height = s; const g = c.getContext('2d'); for (let i = 0; i < 150; i++) { const x = Math.random() * s, y = Math.random() * s, r = 1 + Math.random() * 2.4; g.fillStyle = (Math.random() < 0.5 ? C.fog : C.mtn) + (jin ? 0.06 : 0.045) + ')'; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); } return c; })();
    const grain = ctx.createPattern(grainTile, 'repeat');

    pxCache = { w: W, h: H, skin, frame, far, mid, near, grain };
    return pxCache;
  }

  // ==========================================================================
  // 批次3（P1-2 地标 / P1-3 biome 装饰包 / P1-4 贴地明度块）
  //
  // 路线判断（先于动手）：本游戏是 480×H 无限滚动割草场地，没有瓦片、没有世界边界、
  // 没有地形数据。所以「贴图式地形」不做 PNG 贴图、不做逐格瓦片、不做 16 掩码 Wang 集 ——
  // 那些要么硬边方块（一地马赛克），要么每屏几千次 drawImage（掉帧）。正解是：
  //   ① 全部程序化离屏烘焙一次，按 skin/W/H/mapId/tone 缓存（换皮 / resize / 进图自动重建）；
  //   ② 贴地层 = 一张可无缝平铺的软边明度块 tile，createPattern 后每帧 1 次 fillRect；
  //   ③ 装饰 / 地标 = 小尺寸离屏 canvas，靠 blitSprOn 复用同一出口，视锥裁剪沿用 drawDecor；
  //   ④ 软边用 radialGradient 模拟宣纸洇染，绝不用硬边矩形；笔法与 parallaxLayers 同源；
  //   ⑤ 不引入彩色：墨皮用墨/纸灰阶，金皮用暗金暗部，全部低饱和；不碰 any 判定。
  //
  // 批次4：逐图原著考据驱动。Jerry 明确「不能全量铺开、不能按 arc/biome 机械分组」。
  //   · 唯一真源：mapCodex.json → codex/build-mapcodex.mjs → js/mapCodex.js（window.MAP_CODEX）；
  //   · 收录一张启用一张：白名单直接取台账 key，后续补台账无需再改本文件；
  //   · 装饰权重 / 地标（数量·类型·名称）/ 贴地类型 / 墨色浓淡，一律按 map.id 查台账；
  //   · 未收录的 153 张图 ensureScenery3() 返回 {on:false}，装饰与绘制走原逻辑，逐字节不变；
  //   · 台账未加载时白名单为空（全部短路），并在 __FR.scenery3().codexLoaded 暴露，绝不静默出图。
  // ==========================================================================
  const SC3_CODEX = (typeof window !== 'undefined' && window.MAP_CODEX && typeof window.MAP_CODEX === 'object') ? window.MAP_CODEX : null;
  // 第101轮 风格基线（Jerry 定调，标杆 shot-codex-qixuan.png）：纸色三元组与量化口径来自台账，
  // 缺 style 时 SC3_PAPER = null，sc3BakePaper 直接降级不铺纸 —— 缺字段不猜，绝不静默出图。
  const SC3_STYLE = (typeof window !== 'undefined' && window.MAP_CODEX_STYLE && typeof window.MAP_CODEX_STYLE === 'object') ? window.MAP_CODEX_STYLE : null;
  const SC3_PAPER = (SC3_STYLE && SC3_STYLE.paper && SC3_STYLE.paper.base) ? SC3_STYLE.paper : null;
  const SC3_SAMPLE = new Set(SC3_CODEX ? Object.keys(SC3_CODEX) : []);
  let SC3_ENABLED = true;   // 验收 A/B 探针：同一张图开/关三层，量每帧绘制增量（不影响正式运行）
  let SC3_UI_FLAG = null;   // 第102轮 UI 柔化：body.sc3-paper 挂/摘标记，只在状态翻转时动一次 DOM
  let SC3_SOFT_RING = false; // 第102轮：浅纸图上「圆形法阵」柔化总开关，每帧由 render 统一刷新
  let SC3_MOOD_DRAWS = 0;   // 第102轮验收探针：积墨罩累计绘制次数，证明每帧只贴 1 次
  let SC3_SIG = null;       // 第103轮验收探针：最后一次积墨罩实际画出的 mood.signature（只在烘焙路径赋值）
  const SC3_ON = (m) => !!(SC3_ENABLED && m && SC3_SAMPLE.has(m.id));
  const sc3CodexOf = (m) => (SC3_CODEX && m && SC3_CODEX[m.id]) || null;
  // 全量装饰类型：原 3 种 + 新增 9 种 = 12（P1-3 目标 ≥12）
  const SC3_TYPES = ['tree', 'rock', 'tuft', 'bamboo', 'pine', 'moss', 'puddle', 'mist', 'ruin', 'lantern', 'banner', 'bone'];
  function sc3Hash(str) { let h = 2166136261; str = String(str || ''); for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; } return h >>> 0; }
  // 双皮调色：全部低饱和，墨皮墨/纸灰阶，金皮暗金暗部（金皮不纸化）
  // 批次4：tone 来自逐图台账（0.7~1.2），只缩放「新层墨色」的 RGB 通道 ——
  //   不改 alpha 结构、不改纸底 buildGrass / inkBg、不引入彩色、不碰判定。
  //   tone 小（矿洞 / 血池 / 黑煞）→ 墨更浓更幽；tone 大（太南雾山 / 药园）→ 墨更淡更亮。
  //   tone = 1 时输出与批次3 完全一致，保证已有观感零回归。
  // 第99轮「深底把淡墨层抬到浅灰」的临时方案已废止：那种白墨只适合黑底，
  //   在浅宣纸上会几乎看不见，且让 18 张图分成两套笔法。
  // 第101轮：纸底统一到浅宣纸后，dark 只表示「原深底图 → 需补铺宣纸 + 积墨」，
  //   墨色回归淡墨，仅略压深一档（×0.88）表达幽暗；色相不变、仍是低饱和灰阶。
  //   中国水墨画夜景 / 幽谷靠积墨，不靠把纸涂黑。
  function sc3Colors(jin, tone, dark) {
    const t = (typeof tone === 'number' && isFinite(tone)) ? Math.max(0.7, Math.min(1.2, tone)) : 1;
    const k = 1 + (t - 1) * 1.5;   // 适度放大逐图差异，仍锁在淡墨灰阶内
    const pal = jin
      ? { ink:[78,68,52], deep:[64,56,42], lite:[140,128,106], line:[96,84,64], water:[108,100,84], fog:[88,80,64] }
      : { ink:[84,80,70], deep:[66,62,54], lite:[140,134,120], line:[96,92,80], water:[112,110,100], fog:[92,88,76] };
    const C = {};
    for (const key in pal) {
      const rgb = pal[key].map(v => {
        const q = Math.max(24, Math.min(220, Math.round(v * k)));
        return dark ? Math.max(20, Math.round(q * 0.88)) : q;
      });
      C[key] = 'rgba(' + rgb.join(',') + ',';
    }
    return C;
  }
  // 与 buildGrass 完全同款取底：m.inkBg || m.bg，再看 base 亮度。
  // 亮度 < 110 判为「原生深墨底」（实测 9 张无 inkBg 的增补图 base 全在 #26~#4a 区间）。
  // 第101轮起该返回值驱动「是否补铺宣纸」，不再驱动墨色反相；判据不变，便于 QA 逐图核对。
  function sc3DarkBase(m) {
    const src = (m && (m.inkBg || m.bg)) || null;
    const hex = src && src.base;
    if (typeof hex !== 'string') return false;
    let h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    if (h.length !== 6) return false;
    const n = parseInt(h, 16);
    if (!isFinite(n)) return false;
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299*r + 0.587*g + 0.114*b) < 110;
  }
  // 离屏画一笔的程序化精灵：所有新装饰 / 地标共用这一处，风格统一、无外部资源
  function sc3Bake(kind, C, big, strong) {
    let c;
    try { c = document.createElement('canvas'); } catch (e) { return null; }
    if (!c || !c.getContext) return null;
    const S = big ? 88 : 40, Hh = big ? 92 : 48;
    c.width = S; c.height = Hh;
    const g = c.getContext('2d');
    if (!g || !g.beginPath) return null;              // smoke 垫片无真实绘图 API：降级
    // 整体 alpha 再压一档：装饰/地标是「退到纸后面的远景」，不能跟主角同亮度（第83轮 L1/L2 口径）
    // strong = 逐图主景：它现在是画面主角，不再「退到纸后」，用实笔与全 alpha；
    // 配景仍压 0.72，保持不与角色/法阵抢视线的旧纪律。
    const P = (col, a) => col + (a * (strong ? 1.0 : 0.72)).toFixed(3) + ')';
    const rect = (x,y,w,h,col,a) => { g.fillStyle = P(col,a); g.fillRect(x,y,w,h); };
    const line = (x0,y0,x1,y1,col,a,w) => { g.strokeStyle = P(col,a); g.lineWidth = w||1.4; g.lineCap='round'; g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.stroke(); };
    const ell = (x,y,rx,ry,col,a) => { g.fillStyle = P(col,a); g.beginPath(); g.ellipse(x,y,rx,ry,0,0,6.2832); g.fill(); };
    const cx = S/2;
    // 水墨笔法原语：断续笔线（带提按、段间留白）与没骨墨团（错位椭圆叠出不规则块）。
    // 用来替掉实心 rect() 直角块——那东西在画面上读起来像散落的方形图标，不是笔触。
    const brush = (x0,y0,x1,y1,col,a,w) => {
      for (let i=0;i<3;i++) {
        const t0=i/3, t1=strong ? (i+1)/3 : (i+0.72)/3;   // 主景连续实笔，配景断续虚笔
        line(x0+(x1-x0)*t0, y0+(y1-y0)*t0, x0+(x1-x0)*t1, y0+(y1-y0)*t1,
             col, a*(strong ? 1 : 1-i*0.18), w);
      }
    };
    const blob = (x,y,rx,ry,col,a) => {
      ell(x,y,rx,ry,col,a);
      ell(x-rx*0.35,y-ry*0.25,rx*0.62,ry*0.70,col,a*0.60);
      ell(x+rx*0.38,y+ry*0.22,rx*0.55,ry*0.62,col,a*0.50);
    };
    try {
      switch (kind) {
        // 第101轮 风格基线：收录图的原 3 种 tree / rock / tuft 也改用灰阶新层，
        // 不再走带绿色的 window.Sprites —— 标杆 qixuan 的纯灰阶必须覆盖全部 12 种装饰。
        case 'tree': // 杂树：斜干 + 疏枝 + 三两没骨叶团（与 pine 的横层点叶区分）
          brush(cx+2,Hh-3, cx-4,14, C.ink,0.58,2.4);
          brush(cx-1,32, cx-12,20, C.ink,0.42,1.5);
          brush(cx,26, cx+10,16, C.ink,0.40,1.5);
          brush(cx-2,20, cx-8,10, C.line,0.30,1.1);
          blob(cx-11,18,6,4,C.ink,0.26); blob(cx+9,15,6,4,C.ink,0.24); blob(cx-4,11,5,3,C.deep,0.20);
          break;
        case 'rock': // 孤石：三笔石棱 + 淡墨块面，无苔点（与 moss 区分）
          blob(cx,Hh-14,11,8,C.ink,0.22);
          brush(cx-11,Hh-10, cx-6,Hh-26, C.ink,0.46,1.8);
          brush(cx-6,Hh-26, cx+4,Hh-28, C.ink,0.40,1.5);
          brush(cx+4,Hh-28, cx+11,Hh-16, C.ink,0.34,1.4);
          brush(cx-9,Hh-7, cx+9,Hh-7, C.deep,0.24,1.2);
          break;
        case 'tuft': // 草簇：五笔斜出短草 + 根部一点淡墨
          ell(cx,Hh-4,9,2.5,C.deep,0.16);
          for(let i=0;i<5;i++){
            const bx=cx+(i-2)*3.4, h=14+((i*7)%6), lean=(i-2)*2.2;
            brush(bx,Hh-5, bx+lean,Hh-5-h, C.ink,0.34,1.3);
          }
          break;
        case 'bamboo': // 竹：两三根略带弧度的竿 + 点叶簇（不画横节/对称斜叶，避免笔直交叉成井字栅栏）
          for (let k=0;k<3;k++){
            const bx=cx-9+k*9, top=8+k*4, lean=(k-1)*3;
            g.strokeStyle=P(C.ink,0.6); g.lineWidth=2.0; g.lineCap='round';
            g.beginPath(); g.moveTo(bx,Hh-3); g.quadraticCurveTo(bx+lean*0.4,Hh*0.5,bx+lean,top); g.stroke();
            for(let l=0;l<4;l++){ const yy=top+3+l*6, d=(l%2?1:-1); ell(bx+lean+d*(3+l*1.2),yy-2,3.4,1.5,C.ink,0.42); }
          }
          break;
        case 'pine': // 松：斜干 + 三层点叶墨团（不画横展针线，避免横竖交叉成网格）
          line(cx+6,Hh-3,cx-5,12,C.ink,0.66,2.8);
          for(let l=0;l<3;l++){ const yy=16+l*11, w=15-l*2; for(let n=0;n<6;n++){ const px=cx-3-w/2+n*(w/5); ell(px,yy+Math.sin(n*1.7)*2,3.2,1.9,C.ink,0.38); } }
          break;
        case 'moss': // 苔石：皴笔勾石棱 + 淡墨块面 + 顶部苔点（成丛时不再是「一坨圆灰球」）
          blob(cx,Hh-15,13,9,C.ink,0.30);
          line(cx-13,Hh-12, cx-7,Hh-27, C.ink,0.48,1.6);
          line(cx-7,Hh-27, cx+5,Hh-30, C.ink,0.42,1.4);
          line(cx+5,Hh-30, cx+13,Hh-18, C.ink,0.38,1.4);
          line(cx-11,Hh-8, cx+11,Hh-8, C.deep,0.28,1.2);
          for(let i=0;i<5;i++) ell(cx-8+i*4,Hh-27+((i*5)%4),1.5,1.1,C.deep,0.40);
          break;
        case 'puddle': // 水洼：浅椭圆 + 波纹
          ell(cx,Hh-12,17,6,C.water,0.30); ell(cx,Hh-12,17,6,C.lite,0.08);
          line(cx-9,Hh-13,cx+6,Hh-13,C.line,0.4,1); line(cx-6,Hh-10,cx+9,Hh-10,C.line,0.3,0.9);
          break;
        case 'mist': // 云气：三道横向柔带
          for(let l=0;l<3;l++){ g.strokeStyle=P(C.fog,0.22-l*0.04); g.lineWidth=3.4-l*0.6; g.beginPath(); const yy=Hh-14-l*8; g.moveTo(3,yy); g.quadraticCurveTo(cx,yy-5,S-3,yy); g.stroke(); }
          break;
        case 'ruin': // 残垣：两段断墙笔 + 一道横断缝（不画实心方块）
          brush(cx-11,Hh-3, cx-11,Hh-28, C.ink,0.52,2.8);
          brush(cx+9,Hh-3, cx+9,Hh-21, C.ink,0.44,2.4);
          brush(cx-13,Hh-30, cx+2,Hh-27, C.deep,0.40,1.8);
          brush(cx+2,Hh-23, cx+12,Hh-21, C.line,0.30,1.2);
          blob(cx-11,Hh-29,5,3,C.deep,0.28);
          break;
        case 'lantern': // 石灯：笔柱 + 没骨灯室 + 一笔顶盖
          brush(cx,Hh-4, cx,Hh-21, C.ink,0.60,2.6);
          brush(cx-8,Hh-4, cx+8,Hh-4, C.deep,0.55,2.4);
          blob(cx,Hh-26,7,5,C.ink,0.50);
          ell(cx,Hh-26,3.4,2.4,C.lite,0.30);
          brush(cx-10,Hh-32, cx+10,Hh-32, C.deep,0.60,2.2);
          brush(cx,Hh-32, cx,Hh-36, C.deep,0.45,1.4);
          break;
        case 'banner': // 经幡：竖杆 + 没骨下垂旗
          brush(cx-6,Hh-3, cx-6,6, C.ink,0.65,2.0);
          blob(cx+2,18,6,10,C.ink,0.38);
          brush(cx-6,7, cx+9,7, C.deep,0.52,1.6);
          brush(cx+1,12, cx+1,26, C.line,0.26,1.0);
          break;
        case 'bone': // 骨殖：两根长骨 + 一个颅骨
          line(cx-11,Hh-6,cx+7,Hh-22,C.lite,0.5,3); line(cx+8,Hh-8,cx-9,Hh-24,C.lite,0.45,2.6);
          ell(cx-8,Hh-24,3,3,C.lite,0.5); ell(cx+8,Hh-22,3,3,C.lite,0.45); ell(cx+2,Hh-12,5,4,C.lite,0.45);
          ell(cx+0.5,Hh-13,1,1.1,C.deep,0.5); ell(cx+3.5,Hh-13,1,1.1,C.deep,0.5);
          break;
        // ---- 地标（big）----
        case 'gate': // 山门：双柱笔 + 断续横梁 + 压低檐角
          brush(cx-22,86, cx-22,26, C.ink,0.52,3.0);
          brush(cx+22,86, cx+22,26, C.ink,0.52,3.0);
          brush(cx-30,22, cx+30,22, C.deep,0.60,2.8);
          brush(cx-34,14, cx+34,14, C.ink,0.48,2.2);
          brush(cx-30,40, cx+30,40, C.line,0.30,1.4);
          brush(cx-34,14, cx-24,7, C.deep,0.38,1.8);
          brush(cx+34,14, cx+24,7, C.deep,0.38,1.8);
          break;
        case 'stele': // 断碑：没骨碑身 + 断续刻痕（不画实心矩形）
          blob(cx,52,13,30,C.ink,0.46);
          brush(cx-13,24, cx-5,16, C.deep,0.44,2.0);
          brush(cx-3,20, cx+5,15, C.deep,0.44,2.0);
          brush(cx+7,18, cx+13,13, C.deep,0.44,2.0);
          for(let i=0;i<4;i++) brush(cx-7,38+i*11, cx+6,38+i*11, C.deep,0.34,1.1);
          brush(cx-20,84, cx+20,84, C.deep,0.50,2.4);
          break;
        case 'well': // 枯井：双环 + 笔线辘轳架
          ell(cx,60,24,10,C.ink,0.46); ell(cx,60,17,6.5,C.deep,0.56);
          brush(cx-22,60, cx-22,28, C.deep,0.52,2.0);
          brush(cx+22,60, cx+22,28, C.deep,0.52,2.0);
          brush(cx-23,28, cx+23,28, C.ink,0.48,2.2);
          brush(cx+8,28, cx+8,44, C.line,0.30,1.2);
          break;
        case 'bones': // 骨堆：多根骨 + 颅骨
          for(let i=0;i<5;i++) line(cx-24+i*3,80-i*4,cx+18-i*2,68+i*2,C.lite,0.42,2.6);
          ell(cx-4,62,9,8,C.lite,0.5); ell(cx-7,61,1.8,2.2,C.deep,0.55); ell(cx-1,61,1.8,2.2,C.deep,0.55);
          break;
        case 'stair': // 石阶：几道断续横笔，斜向错开（不画笔直井字）
          for(let i=0;i<4;i++){ const y=52+i*9, w=18+i*6, ox=i*3;
            brush(cx-w+ox,y, cx+w+ox,y, C.ink,0.40-i*0.05,2.2);
          }
          break;
        case 'lanternmark': // 幡杆地标：高杆 + 没骨长幡
          brush(cx,Hh-3, cx,8, C.ink,0.60,2.6);
          blob(cx+7,29,7,17,C.ink,0.34);
          brush(cx,8, cx+18,8, C.deep,0.50,1.6);
          brush(cx+7,18, cx+7,42, C.line,0.26,1.0);
          break;
        case 'lanternbig': // 大石灯：笔柱 + 没骨灯室 + 一笔飞檐
          brush(cx-20,Hh-8, cx+20,Hh-8, C.deep,0.52,2.8);
          brush(cx-14,Hh-14, cx+14,Hh-14, C.ink,0.46,2.4);
          brush(cx,Hh-16, cx,Hh-42, C.ink,0.50,3.0);
          blob(cx,Hh-50,13,9,C.ink,0.46);
          ell(cx,Hh-50,6,4,C.lite,0.28);
          brush(cx-20,Hh-62, cx+20,Hh-62, C.deep,0.56,2.6);
          brush(cx,Hh-62, cx,Hh-69, C.deep,0.46,2.0);
          ell(cx,Hh-71,3,3,C.lite,0.36);
          break;
        // ---- 批次4 构图化：逐图原著专属主景（big 画布，只画 1 个）----
        // 全部由 mapCodex.json 的 composition.focusCase 指定，focus 文字即原著景物。
        case 'narrowgate': // 彩霞山 / 黄枫谷山门：双柱收窄、檐角压低，石阶斜向
          brush(cx-20,82, cx-20,30, C.ink,0.66,3.8);
          brush(cx+20,82, cx+20,30, C.ink,0.66,3.8);
          brush(cx-28,30, cx+28,30, C.deep,0.70,3.4);
          brush(cx-32,23, cx+32,23, C.ink,0.56,2.6);
          brush(cx-30,23, cx-22,17, C.deep,0.46,2.0);
          brush(cx+30,23, cx+22,17, C.deep,0.46,2.0);
          brush(cx-23,82, cx+23,82, C.deep,0.40,2.0);   // 门槛，把两根柱子收成一座门
          for(let i=0;i<4;i++) brush(cx-24-i*3, 60+i*6, cx-8+i*5, 62+i*6, C.line,0.30-i*0.04,1.6);
          break;
        case 'pool': // 乌龙潭 / 赤水峰石潭：不闭合岸线围出一汪水 + 水纹 + 水边短苇
          // 不再用三层实心椭圆（会读成「一个石盘」），也不再画两根长斜杆（会读成支架）。
          ell(cx,60,28,10,C.water,0.12);
          try {
            g.strokeStyle=P(C.ink,0.48); g.lineWidth=2.2; g.lineCap='round';
            g.beginPath(); g.ellipse(cx,60,28,11,0,0.30,2.85); g.stroke();   // 前岸（留缺口）
            g.beginPath(); g.ellipse(cx,60,28,11,0,3.40,6.00); g.stroke();   // 后岸（留缺口）
          } catch (e) { /* 垫片降级 */ }
          for(let i=0;i<3;i++) brush(cx-18+i*3,57+i*3, cx+10-i*4,57+i*3, C.line,0.16,1.0);
          brush(cx-30,70, cx-19,76, C.deep,0.28,1.6);
          brush(cx+18,75, cx+30,69, C.deep,0.28,1.6);
          for(let i=0;i<5;i++){                       // 岸边短苇：几笔斜出，不抢主笔
            const px=cx-26+i*13, py=44+(i%2)*5, d=(i%2?1:-1);
            brush(px,py+10, px+d*4,py, C.ink,0.32,1.3);
            brush(px+d*4,py, px+d*7,py-5, C.line,0.22,0.9);
          }
          break;
        case 'stonehut': // 墨大夫无窗石屋：草草粉刷的石墙略带欹斜，石缝皴擦，只一道石门（无窗）
          ell(cx-7,48,17,11,C.ink,0.12);                // 偏一侧的墙面阴影，不居中，避免读成「镜子」
          for(let i=0;i<3;i++) brush(cx-21,43+i*8, cx+17,42+i*8, C.line,0.16,1.0);  // 石料垒缝
          brush(cx-27,66, cx-25,33, C.deep,0.62,2.8);   // 左墙略斜
          brush(cx+26,66, cx+28,31, C.deep,0.62,2.8);   // 右墙略斜
          brush(cx-30,32, cx+30,30, C.deep,0.66,3.2);   // 平顶略斜（非三角，与太南寺区分）
          brush(cx-28,67, cx+28,66, C.ink,0.50,2.4);
          brush(cx-5,67, cx-5,50, C.deep,0.58,2.2);     // 门洞留白
          brush(cx+5,67, cx+5,50, C.deep,0.58,2.2);
          brush(cx-5,50, cx+5,50, C.deep,0.52,1.8);
          try {
            g.strokeStyle=P(C.line,0.28); g.lineWidth=1.2;
            g.beginPath(); g.ellipse(cx,76,26,8,0,0,6.2832); g.stroke();
            g.beginPath(); g.ellipse(cx,76,17,5,0,0,6.2832); g.stroke();
          } catch (e) { /* 垫片降级 */ }
          for(let i=0;i<8;i++){ const a=i/8*6.2832; ell(cx+Math.cos(a)*30,76+Math.sin(a)*9,2.2,2.2,C.lite,0.46); }
          break;
        case 'temple': // 太南山顶小寺：三角屋顶 + 塔身 + 台基（与石屋的平顶明确区分），下衬山脊云带
          brush(cx-26,40, cx,22, C.deep,0.62,3.2);
          brush(cx,22, cx+26,40, C.deep,0.62,3.2);
          brush(cx-30,41, cx+30,41, C.ink,0.56,2.8);
          brush(cx-14,43, cx-13,72, C.ink,0.52,2.8);
          brush(cx+14,43, cx+13,72, C.ink,0.52,2.8);
          brush(cx-18,73, cx+18,73, C.deep,0.50,2.6);
          brush(cx-8,56, cx+8,56, C.line,0.30,1.4);
          for(let i=0;i<3;i++) brush(cx-40+i*4,82+i*4, cx+38-i*6,82+i*4, C.fog,0.17-i*0.04,3.2);
          break;
        case 'stonering': // 中心区石墙大圆圈 + 四道铜门 + 环形迷雾山脉
          try {
            g.strokeStyle=P(C.ink,0.48); g.lineWidth=2.6; g.lineCap='round';
            for(let i=0;i<8;i++){ const a0=i/8*6.2832+0.06, a1=(i+0.82)/8*6.2832;
              g.beginPath(); g.ellipse(cx,52,34,20,0,a0,a1); g.stroke(); }
            for(let i=0;i<2;i++){ g.strokeStyle=P(C.fog,0.16-i*0.05); g.lineWidth=3.2-i;
              g.beginPath(); g.ellipse(cx,52,42+i*4,26+i*3,0,3.4,6.0); g.stroke(); }
          } catch (e) { /* 垫片降级 */ }
          for(let i=0;i<4;i++){
            const a=i/4*6.2832+0.785, px=cx+Math.cos(a)*34, py=52+Math.sin(a)*20;
            brush(px-3,py+4, px-3,py-5, C.deep,0.58,2.0);
            brush(px+3,py+4, px+3,py-5, C.deep,0.58,2.0);
            brush(px-5,py-5, px+5,py-5, C.deep,0.48,1.6);
          }
          break;
        case 'grove': // 皇城小竹林：竹竿带节 + 披针点叶；取消压顶横墨（那会把竹林读成栅栏）
          for(let k=0;k<5;k++){
            const bx=cx-30+k*15, top=18+(k%3)*8, lean=(k%2?5:-5);
            brush(bx,86, bx+lean,top, C.ink,0.52-k*0.05,2.4);
            for(let j=0;j<2;j++){ const yy=44+j*22; brush(bx-3,yy, bx+3,yy, C.deep,0.30,1.2); }  // 竹节
            for(let l=0;l<3;l++){                       // 披针叶：斜出短笔，不是小圆点
              const yy=top+6+l*9, d=(l%2?1:-1);
              brush(bx+lean,yy, bx+lean+d*9,yy-4, C.ink,0.36,1.6);
              brush(bx+lean,yy+2, bx+lean+d*7,yy+3, C.line,0.24,1.2);
            }
          }
          for(let i=0;i<2;i++) brush(cx-40,84+i*4, cx+38,84+i*4, C.fog,0.12-i*0.04,2.4);  // 地面淡雾
          break;
        case 'minehead': // 塌方斜坡 + 笔线围出的半掩洞口（不画大圆墨团）+ 阵旗 + 钟乳
          brush(cx-40,72, cx-16,32, C.ink,0.54,2.8);
          brush(cx-32,76, cx-10,40, C.deep,0.40,2.2);
          brush(cx-8,52, cx+2,44, C.deep,0.56,2.6);
          brush(cx+2,44, cx+16,48, C.deep,0.56,2.6);
          brush(cx+16,48, cx+20,74, C.ink,0.50,2.4);
          brush(cx-8,52, cx-10,74, C.ink,0.50,2.4);
          ell(cx+5,62,9,7,C.fog,0.08);                // 洞里一点微光，仍留白
          brush(cx+26,84, cx+24,34, C.ink,0.58,2.4);
          brush(cx+24,36, cx+38,36, C.deep,0.48,1.6);
          blob(cx+33,46,7,11,C.ink,0.36);
          for(let i=0;i<3;i++) brush(cx-6+i*8,32, cx-6+i*8,42+(i%2)*5, C.lite,0.28,1.6);
          break;
        case 'shed': // 歪斜棚檐：斜顶 + 檐口垂草 + 一角木案（去掉居中椭圆，避免与 pool 雷同）
          brush(cx-28,82, cx-24,44, C.ink,0.54,2.6);
          brush(cx+26,82, cx+30,42, C.ink,0.50,2.6);
          brush(cx-30,44, cx+34,36, C.deep,0.56,2.6);   // 棚顶斜势（与山门平横梁区分）
          brush(cx-34,38, cx+38,30, C.ink,0.40,2.0);    // 二重檐
          for(let i=0;i<6;i++) brush(cx-26+i*11,43+i*0.6, cx-26+i*11,49+i*0.6, C.line,0.26,1.0); // 垂草
          brush(cx-16,82, cx+14,82, C.deep,0.44,2.2);   // 木案台面
          brush(cx-12,82, cx-12,70, C.ink,0.36,1.4);
          brush(cx+10,82, cx+10,70, C.ink,0.36,1.4);
          break;
        // ---- 第103轮 · 第二批 3 个原著专属主景（big 画布）----
        case 'furnace': // 地火之屋：扁平坞石圆敦 + 八枚龙首 + 八道细火托起银丝鼎
          ell(cx,64,30,9,C.ink,0.10);
          try {
            g.strokeStyle=P(C.deep,0.58); g.lineWidth=2.4; g.lineCap='round';
            g.beginPath(); g.ellipse(cx,64,30,10,0,0.15,3.00); g.stroke();   // 前缘留缺口，不画成石盘
            g.beginPath(); g.ellipse(cx,64,30,10,0,3.30,6.05); g.stroke();
          } catch (e) { /* 垫片降级 */ }
          for(let i=0;i<8;i++){                       // 八枚龙首沿椭圆外缘斜出，口部对准圆心
            const a=i/8*6.2832, px=cx+Math.cos(a)*30, py=64+Math.sin(a)*9;
            brush(px,py, px+(cx-px)*0.22, py+(44-py)*0.22, C.deep,0.50,2.0);
            ell(px,py,3.4,2.8,C.ink,0.44);
          }
          for(let i=0;i<8;i++){                       // 八道细火：双笔成簇，只取斜势，不落紫火颜色
            const a=i/8*6.2832, px=cx+Math.cos(a)*24, py=64+Math.sin(a)*7;
            const tx=cx+(i%2?3:-3), ty=44+(i%3)*2;
            brush(px,py-1, tx,ty, C.ink,0.42,1.3);
            brush(px+2,py-2, tx-1,ty+6, C.line,0.26,0.9);
          }
          brush(cx-12,40, cx+12,40, C.deep,0.62,2.6); // 银丝鼎：鼎口 + 两耳 + 斜腹 + 三足
          brush(cx-12,40, cx-9,50, C.deep,0.50,2.0);
          brush(cx+12,40, cx+9,50, C.deep,0.50,2.0);
          brush(cx-9,50, cx+9,50, C.ink,0.44,1.8);
          brush(cx-15,38, cx-17,34, C.ink,0.40,1.5);
          brush(cx+15,38, cx+17,34, C.ink,0.40,1.5);
          brush(cx-6,50, cx-7,55, C.line,0.30,1.2);
          brush(cx+6,50, cx+7,55, C.line,0.30,1.2);
          ell(cx-38,34,4,6,C.fog,0.16); ell(cx+38,34,4,6,C.fog,0.16);  // 四壁火星砂葫芦，退到纸后
          break;
        case 'ship': // 魁星岛巨舟：翘首船身 + 桅杆淡墨帆 + 远帆退入海雾横带
          for(let i=0;i<3;i++) brush(cx-42,70+i*7, cx+40-i*5,70+i*7, C.fog,0.16-i*0.04,2.0);
          brush(cx-34,64, cx+32,64, C.deep,0.62,3.0);
          brush(cx-34,64, cx-29,55, C.deep,0.52,2.4);
          brush(cx+32,64, cx+28,55, C.deep,0.52,2.4);
          brush(cx-36,64, cx-30,68, C.ink,0.44,1.8);
          brush(cx+34,64, cx+28,68, C.ink,0.44,1.8);
          brush(cx-4,62, cx-4,14, C.deep,0.66,2.6);
          // 淡墨帆：三边笔线 + 一道鼓风弧，不用实心墨团（实拍里会读成一颗球）
          brush(cx-3,18, cx+18,24, C.deep,0.50,1.8);   // 上桁
          brush(cx-3,18, cx-3,50, C.line,0.30,1.4);    // 前缘贴桅
          brush(cx+18,24, cx+4,50, C.deep,0.46,1.8);   // 斜后缘
          brush(cx-3,50, cx+4,50, C.ink,0.38,1.6);     // 下缘
          try {
            g.strokeStyle=P(C.fog,0.26); g.lineWidth=1.2;
            g.beginPath(); g.moveTo(cx+1,26); g.quadraticCurveTo(cx+14,34,cx+3,46); g.stroke();
          } catch (e) { /* 垫片降级 */ }
          for(let i=0;i<3;i++){                       // 远帆：三点淡墨，横带层次
            const px=cx-32+i*27, py=44+(i%2)*6;
            brush(px,py, px,py-9, C.fog,0.22,1.2);
            brush(px,py-9, px+5,py-6, C.fog,0.18,1.0);
          }
          break;
        case 'reef': // 红瑚岛：不闭合环形珊瑚礁围静水 + 环心孤礁一株卷叶霓裳草
          try {
            g.strokeStyle=P(C.deep,0.52); g.lineWidth=2.4; g.lineCap='round';
            g.beginPath(); g.ellipse(cx,60,36,17,0,0.35,2.80); g.stroke();
            g.beginPath(); g.ellipse(cx,60,36,17,0,3.45,5.95); g.stroke();
            g.strokeStyle=P(C.fog,0.18); g.lineWidth=2.0;
            g.beginPath(); g.ellipse(cx,60,42,21,0,3.6,5.8); g.stroke();
          } catch (e) { /* 垫片降级 */ }
          ell(cx,60,26,11,C.water,0.10);
          for(let i=0;i<3;i++) brush(cx-20+i*5,58+i*4, cx+14-i*6,58+i*4, C.line,0.14,1.0);
          ell(cx,62,9,4,C.ink,0.16);
          brush(cx,60, cx,38, C.deep,0.58,1.8);        // 单茎
          for(let i=0;i<5;i++){                        // 卷曲圆筒叶：浓墨斜笔 + 卷口小椭圆，不画圆点
            const d=(i%2?1:-1), yy=42+i*4;
            brush(cx,yy, cx+d*13,yy-7, C.deep,0.48,1.6);
            ell(cx+d*14,yy-8,3.4,2.4,C.ink,0.34);
          }
          for(let i=0;i<5;i++){                        // 环外零星礁石：石棱皴笔，不是灰球
            const a=i/5*6.2832, px=cx+Math.cos(a)*36, py=60+Math.sin(a)*17;
            brush(px-3,py+2, px+2,py-4, C.deep,0.34,1.6);
            brush(px+2,py-4, px+5,py-2, C.line,0.20,1.0);
          }
          break;
        // ---- 第104轮 · 第三批 6 个原著专属主景（big 画布）----
        // 纪律沿用第103轮实拍复盘：不用实心圆球当帆、不用通长竖线当竹林、
        // 不用实心 rect 当石壁；全部断续笔线 / 没骨墨团 / 石棱皴擦 + 软边淡出罩。
        case 'floatingpalace': // 虚天殿：悬在千丈云海上的百丈白玉琼楼，重檐玉柱，下方大片留白
          for(let i=0;i<3;i++) brush(cx-40,70+i*6, cx+38-i*4,70+i*6, C.fog,0.18-i*0.045,2.2);
          brush(cx-34,26, cx+34,26, C.ink,0.50,2.2);          // 上重檐
          brush(cx-34,26, cx-26,19, C.deep,0.42,1.8);           // 两端翘角
          brush(cx+34,26, cx+26,19, C.deep,0.42,1.8);
          brush(cx-30,34, cx+30,34, C.deep,0.62,2.8);           // 下重檐
          for(let i=0;i<4;i++){                                  // 玉柱断续，门洞留白
            const px=cx-22+i*15;
            brush(px,36, px,58, C.ink,0.46,2.0);
          }
          brush(cx-32,58, cx+32,58, C.deep,0.54,2.4);           // 台基
          brush(cx-36,62, cx+36,62, C.line,0.30,1.4);
          ell(cx,42,26,16,C.lite,0.06);                          // 莹光只取明度，不引金色
          brush(cx-8,20, cx+8,20, C.fog,0.14,1.2);              // 檐上极淡云气
          break;
        case 'bamboostand': // 妙音门/青竹小轩：茶旗幡铺面檐角 + 三竿带弧度的金雷竹与点叶
          brush(cx-38,44, cx+6,36, C.deep,0.52,2.2);             // 铺面斜檐
          brush(cx-38,44, cx-36,58, C.ink,0.44,1.8);
          brush(cx-26,58, cx-26,14, C.ink,0.56,2.0);             // 幡杆
          blob(cx-19,24,6,9,C.ink,0.30);                          // 没骨下垂旗，不用实心矩形
          brush(cx-26,15, cx-14,15, C.deep,0.44,1.6);
          for(let i=0;i<3;i++){                                  // 竹竿两段成弧，斜叶打断竖势
            const bx=cx+6+i*11, lean=(i%2?4:-3);
            brush(bx,78, bx+lean*0.5,48, C.deep,0.52,2.0);
            brush(bx+lean*0.5,48, bx+lean,26+i*3, C.ink,0.44,1.6);
            for(let j=0;j<3;j++){
              const yy=34+j*11, ex=bx+lean*0.7+(j%2?9:-8);
              brush(bx+lean*0.7,yy, ex,yy-5, C.deep,0.34,1.3);
              ell(ex,yy-5,2.4,1.6,C.line,0.24);
            }
          }
          brush(cx-36,76, cx-14,76, C.deep,0.44,1.8);            // 案上玉盒与两寸枯竹
          brush(cx-30,76, cx-22,73, C.ink,0.34,1.2);
          break;
        case 'deadsea': // 无边海：无风无浪的死水横带 + 水下浮起的一道软边墨雾，海面大片留白
          for(let i=0;i<4;i++){
            const yy=50+i*10, w=40-i*3;
            brush(cx-w,yy, cx+w-6,yy, C.fog,0.13+i*0.025,1.6);
          }
          for(let i=0;i<4;i++){                                  // 错叠淡墨团，不涂实心黑块
            const px=cx-14+i*9, py=42+(i%2)*3;
            ell(px,py,12-i*1.5,6,C.ink,0.07+i*0.02);
          }
          ell(cx,40,20,8,C.deep,0.10);
          brush(cx+18,72, cx+34,72, C.line,0.18,1.6);            // 一角舟影
          brush(cx+24,72, cx+25,66, C.line,0.14,1.2);
          break;
        case 'stoneroom': // 青金石空石室 / 结婴静室：三面粗糙石壁 + 一座低石台 + 悬垂符线
          brush(cx-34,78, cx-32,24, C.ink,0.50,2.6);             // 左壁
          brush(cx+34,78, cx+32,22, C.ink,0.48,2.6);             // 右壁
          brush(cx-30,32, cx-24,40, C.line,0.26,1.2);            // 斧劈皴
          brush(cx-31,52, cx-26,58, C.line,0.22,1.2);
          brush(cx+30,36, cx+25,44, C.line,0.24,1.2);
          brush(cx-32,22, cx-12,20, C.deep,0.44,2.0);            // 顶壁中间留口
          brush(cx+14,20, cx+32,22, C.deep,0.42,2.0);
          brush(cx-14,70, cx+14,70, C.deep,0.56,2.4);            // 低石台
          brush(cx-14,70, cx-11,62, C.ink,0.42,1.8);
          brush(cx+14,70, cx+11,62, C.ink,0.42,1.8);
          brush(cx,20, cx,52, C.line,0.22,1.1);                   // 一道悬垂符线
          ell(cx,54,3,2,C.deep,0.34);
          for(let i=0;i<4;i++) brush(cx-28+i*18,44+(i%2)*8, cx-24+i*18,48+(i%2)*8, C.fog,0.14,1.0);
          break;
        case 'stormpeak': // 阴冥之地暴风山：半截黑石巨山插进阴云。实拍两轮后定稿：
          // 不画左右对称的两条长斜线（那会读成 A 字三角架），改「没骨墨团做体积 + 左侧一道断续陡崖 + 斜皴」。
          for(let i=0;i<3;i++) brush(cx-38,14+i*7, cx+36-i*5,14+i*7, C.fog,0.20-i*0.05,2.4);
          ell(cx-8,32,24,6,C.fog,0.10);                          // 云带把山尖吞掉，上端不收口
          blob(cx-12,54,15,24,C.deep,0.13);                      // 竖长暗部：山体是块面不是线框
          blob(cx-20,68,11,14,C.ink,0.11);                       // 向左下延展的山脚
          ell(cx-4,42,9,13,C.deep,0.09);                         // 右肩
          brush(cx-20,34, cx-23,49, C.deep,0.56,3.0);            // 左崖断续三段，近竖略斜
          brush(cx-24,52, cx-27,66, C.deep,0.48,2.6);
          brush(cx-28,69, cx-30,80, C.ink,0.40,2.0);
          brush(cx-4,36, cx+2,48, C.ink,0.40,2.0);              // 右肩只收一小段，不画对应长边
          brush(cx+3,52, cx+7,60, C.line,0.26,1.4);
          for(let i=0;i<5;i++) brush(cx-22+i*5,44+i*7, cx-17+i*5,49+i*7, C.line,0.26-i*0.025,1.2);
          brush(cx-38,80, cx-18,80, C.ink,0.44,2.2);             // 山脚高墙，中间断开
          brush(cx+16,80, cx+38,80, C.ink,0.42,2.2);
          brush(cx-34,80, cx-34,72, C.line,0.24,1.4);
          brush(cx+34,80, cx+34,72, C.line,0.24,1.4);
          break;
        case 'clanhall': // 韩家祠 / 阗天城 / 付家堡：收窄门框 + 只勾边框的匾 + 断续院墙与斜树
          brush(cx-18,80, cx-18,32, C.ink,0.60,3.0);
          brush(cx+18,80, cx+18,32, C.ink,0.58,3.0);
          brush(cx-24,32, cx+24,32, C.deep,0.62,2.8);
          brush(cx-28,24, cx+28,24, C.ink,0.48,2.0);
          brush(cx-10,36, cx+10,36, C.deep,0.46,1.6);            // 匾只勾三边，中间留白
          brush(cx-10,36, cx-10,46, C.line,0.30,1.2);
          brush(cx+10,36, cx+10,46, C.line,0.30,1.2);
          brush(cx-10,46, cx+10,46, C.line,0.26,1.2);
          brush(cx-40,58, cx-20,58, C.ink,0.38,2.0);             // 院墙断续，不成通长栅栏
          brush(cx+20,58, cx+40,58, C.ink,0.36,2.0);
          brush(cx-38,58, cx-38,72, C.line,0.22,1.2);
          brush(cx+30,80, cx+34,52, C.deep,0.46,2.0);            // 一株斜树压角
          brush(cx+34,58, cx+24,50, C.line,0.28,1.3);
          brush(cx+34,64, cx+42,58, C.line,0.24,1.3);
          blob(cx+30,48,6,4,C.fog,0.16);
          break;
        // 第105轮 第四批（人界篇收官）7 个新主景。
        // 实拍复修（第105轮第二轮）：初版全是细线线稿，jixi 读成脚手架、zhenmo 读成货架、
        // xiaoji 读成墙角、bianjie 读成路牌。标杆 qixuan 的牌坊虽也有直边，但靠石棱皴擦、
        // 云带托底与浓淡层次撑住体积。故本轮一律改为「没骨墨团块面打底 + 短断续笔线提骨」，
        // 删掉通长横杠、Γ 形直角、层间等宽的对称横线；体积靠 blob 叠，不靠线框。
        case 'battleline': // 慕兰边界：两侧淡墨阵旗成丛，中间大片无人地带留白
          blob(cx-27,52,15,13,C.fog,0.20);                    // 左阵旗影成丛（没骨块面）
          blob(cx-34,46,9,9,C.ink,0.14);
          blob(cx+28,58,12,9,C.fog,0.13);                     // 右阵更远更淡，不镜像对称
          blob(cx+35,53,7,6,C.line,0.10);
          brush(cx-32,58, cx-30,40, C.deep,0.46,2.0);         // 幡杆只露几截短斜笔，不立通长竖杆
          brush(cx-30,40, cx-26,37, C.line,0.30,1.3);
          blob(cx-23,43,6,8,C.ink,0.30);                      // 旗面用墨团而非方形
          brush(cx-27,34, cx-17,34, C.deep,0.34,1.5);
          brush(cx-18,64, cx-8,63, C.line,0.24,1.2);          // 阵前断续短笔，不成通长横杠
          brush(cx+8,67, cx+16,66, C.line,0.20,1.1);
          brush(cx+22,61, cx+30,62, C.fog,0.18,1.0);
          for(let i=0;i<3;i++) ell(cx+22+i*6,50+i*4,3.5,1.8,C.line,0.12); // 极淡人马影
          ell(cx,26,26,6,C.fog,0.06);                         // 上方极淡天光
          break;
        case 'desertruin': // 极西之地：沙丘没骨横带里半埋的几截斜断柱，不成门框
          blob(cx-26,66,20,9,C.fog,0.20);                       // 三团沙丘错落，不排成直线
          blob(cx+8,70,22,8,C.fog,0.16);
          blob(cx+32,62,12,6,C.fog,0.11);
          brush(cx-34,62, cx-28,44, C.ink,0.48,2.4);            // 左断柱：斜、只有一截
          brush(cx-28,44, cx-25,40, C.line,0.26,1.4);
          brush(cx+14,68, cx+11,55, C.deep,0.40,2.2);           // 右断柱：更短、反向倾
          blob(cx-30,65,9,4,C.fog,0.16);                        // 柱脚沙埋
          blob(cx+13,67,8,3,C.fog,0.13);
          brush(cx-6,70, cx+4,66, C.line,0.32,2.0);             // 一截横躺的断柱，不接任何竖柱
          brush(cx-2,72, cx+2,70, C.fog,0.20,1.2);
          for(let i=0;i<4;i++) brush(cx-38+i*17,78+i%2*3, cx-28+i*17,77+i%2*3, C.fog,0.14,1.0); // 沙纹短笔
          ell(cx+8,24,22,5,C.fog,0.07);                         // 上方天光留白
          break;
        case 'grasscamp': // 天澜草原：草浪墨团横带 + 两顶只画一边的帐顶
          blob(cx-24,64,18,8,C.fog,0.18);                       // 草浪靠块面，不靠四条平行横线
          blob(cx+12,68,20,7,C.fog,0.15);
          blob(cx+32,60,10,5,C.fog,0.11);
          brush(cx-30,64, cx-22,48, C.ink,0.44,2.2);            // 主帐只画一侧斜边 + 弧顶一小段
          brush(cx-22,48, cx-14,51, C.deep,0.34,1.6);
          blob(cx-22,58,9,6,C.fog,0.14);
          brush(cx+3,66, cx+9,56, C.deep,0.30,1.7);             // 次帐更偏更小
          brush(cx+9,56, cx+13,58, C.line,0.22,1.2);
          blob(cx+9,62,6,4,C.fog,0.10);
          brush(cx-36,78, cx-24,76, C.line,0.18,1.2);           // 两道车辙短斜笔
          brush(cx-33,82, cx-21,80, C.line,0.14,1.0);
          for(let i=0;i<6;i++){ const x=cx+16+i*4, y=56+(i%3)*4;
            brush(x,y, x+1,y-7-(i%2)*3, C.fog,0.16,1.0); }    // 草簇短笔，不成栅栏
          break;
        case 'pagoda': { // 镇魔塔：淡墨塔身块面 + 三层错位的短檐（不等宽、不居中对称）
          blob(cx-2,54,15,26,C.fog,0.16);                       // 塔身没骨块面，上窄下宽
          blob(cx+1,38,10,13,C.fog,0.13);
          brush(cx-24,32, cx+8,31, C.deep,0.52,2.4);            // 三层檐 x / y 都错开，不读成货架
          brush(cx-24,32, cx-21,27, C.ink,0.34,1.6);
          brush(cx-16,50, cx+14,49, C.deep,0.46,2.2);
          brush(cx+14,49, cx+17,45, C.ink,0.30,1.5);
          brush(cx-10,68, cx+12,67, C.ink,0.42,2.0);
          brush(cx-10,68, cx-13,64, C.line,0.28,1.3);
          brush(cx-8,36, cx-7,46, C.line,0.26,1.2);             // 柱线只两截短笔，不连成栅栏
          brush(cx+6,53, cx+5,63, C.line,0.22,1.1);
          brush(cx-22,77, cx-8,76, C.ink,0.34,1.8);             // 塔基断续两段，非通长横杠
          brush(cx+2,78, cx+20,77, C.ink,0.30,1.8);
          ell(cx+4,42,10,14,C.lite,0.05);
          break;
        }
        case 'icewall': // 小极宫：一整片横向冰壁 + 断续冰棱，不成三个圆轮、不勾 Γ 直角
          blob(cx-18,48,26,13,C.fog,0.15);                      // 横向拉长的整片冰壁
          blob(cx+14,52,20,11,C.fog,0.12);                      // 右侧略低略淡，叠出层次
          blob(cx-30,58,14,8,C.fog,0.10);
          brush(cx-38,34, cx-20,33, C.line,0.32,1.8);           // 上沿只三段短笔，不通长
          brush(cx-12,33, cx+6,34, C.line,0.26,1.6);
          brush(cx+16,35, cx+34,34, C.line,0.20,1.4);
          brush(cx-28,40, cx-24,60, C.line,0.22,1.2);           // 冰棱：长短不一的斜短笔
          brush(cx-6,38, cx-2,54, C.line,0.18,1.0);
          brush(cx+18,42, cx+14,58, C.line,0.16,1.0);
          brush(cx-32,46, cx-20,42, C.lite,0.20,1.2);           // 反光用短斜笔，不用圆点
          brush(cx+4,40, cx+14,38, C.lite,0.16,1.0);
          brush(cx-6,72, cx+14,82, C.ink,0.36,1.9);             // 斜下冰梯
          brush(cx+2,70, cx+20,80, C.line,0.24,1.2);
          blob(cx-16,78,16,6,C.fog,0.12);                       // 厚雪软边
          break;
        case 'thunderhead': // 天澜圣兽雷劫：横压乌云靠墨团叠出，不用三条通长横杠
          blob(cx-26,24,18,8,C.deep,0.20);
          blob(cx-6,20,20,9,C.deep,0.17);
          blob(cx+18,26,17,7,C.ink,0.14);
          blob(cx+32,20,10,6,C.fog,0.11);
          brush(cx-36,32, cx-18,31, C.fog,0.20,1.6);            // 云脚断续短笔
          brush(cx-4,33, cx+10,32, C.fog,0.17,1.4);
          brush(cx+20,34, cx+36,33, C.fog,0.14,1.2);
          brush(cx-14,36, cx-9,48, C.ink,0.44,2.0);             // 雷线折而不断
          brush(cx-9,50, cx-4,58, C.line,0.28,1.4);
          brush(cx+12,34, cx+7,44, C.deep,0.34,1.6);
          brush(cx+7,46, cx+10,54, C.line,0.22,1.2);
          try {                                                 // 法阵残环：两段断续弧，不连成一整道「笑脸」
            g.strokeStyle=P(C.ink,0.30); g.lineWidth=1.8; g.lineCap='round';
            g.beginPath(); g.ellipse(cx,66,24,9,0,0.55,1.25); g.stroke();
            g.beginPath(); g.ellipse(cx,66,24,9,0,1.90,2.55); g.stroke();
            g.strokeStyle=P(C.line,0.18); g.lineWidth=1.1;
            g.beginPath(); g.ellipse(cx,66,16,6,0,0.75,1.15); g.stroke();
            g.beginPath(); g.ellipse(cx,66,16,6,0,2.00,2.40); g.stroke();
          } catch(e) { /* 垫片降级 */ }
          break;
        case 'featherfall': // 鲲鹏之战：断续浪线之间一片斜落的羽影，不画规则锯齿梯子
          for(let i=0;i<3;i++){
            const yy=50+i*10;
            brush(cx-38,yy, cx-16,yy-3, C.fog,0.13,1.6);        // 三段错开，不成通长横条
            brush(cx-8,yy+1, cx+12,yy-1, C.fog,0.11,1.4);
            brush(cx+20,yy+2, cx+38,yy, C.fog,0.10,1.3);
          }
          blob(cx-8,30,5,10,C.fog,0.14);                        // 先有羽面块面，再落羽轴
          blob(cx-1,40,6,12,C.fog,0.13);
          blob(cx+6,50,5,10,C.fog,0.11);
          brush(cx-12,20, cx-1,42, C.deep,0.48,2.2);           // 羽轴两段不同斜率，略带弧
          brush(cx-1,42, cx+13,66, C.ink,0.40,2.0);
          brush(cx+13,66, cx+16,72, C.line,0.24,1.3);
          for(let i=0;i<5;i++){                                 // 羽枝长短错落，不成对称锯齿
            const px=cx-10+20*(i/5), py=26+36*(i/5);
            brush(px,py, px+7-i*0.8, py+3, C.ink,0.26-i*0.03,1.1);
            if(i%2===0) brush(px,py, px-5, py+5, C.line,0.20,1.0);
          }
          break;
        default: return null;
      }
      // 软边淡出罩：destination-in 径向渐变，把精灵四周 alpha 渐隐到 0，像墨洇进宣纸。
      // 这一步是「不像硬边贴片 / 不马赛克」的关键——尤其断碑、石阶、山门这类带直边的地标。
      if (g.globalCompositeOperation !== undefined && g.createRadialGradient) {
        const rg = g.createRadialGradient(cx, Hh*0.5, Math.min(S,Hh)*0.18, cx, Hh*0.5, Math.max(S,Hh)*0.60);
        rg.addColorStop(0, 'rgba(0,0,0,1)');
        rg.addColorStop(strong ? 0.76 : 0.62, strong ? 'rgba(0,0,0,0.96)' : 'rgba(0,0,0,0.82)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalCompositeOperation = 'destination-in'; g.fillStyle = rg; g.fillRect(0,0,S,Hh);
        g.globalCompositeOperation = 'source-over';
      }
    } catch (e) { return null; }
    return c;
  }
  // 贴地层 tile：软边明度块（radialGradient 洇染），3×3 偏移保证无缝平铺；四角摆块、中央留白
  function sc3BakeTerrain(C, kinds, layout) {
    let c;
    try { c = document.createElement('canvas'); } catch (e) { return null; }
    if (!c || !c.getContext) return null;
    const tw = Math.max(240, W), th = Math.max(400, H);
    c.width = tw; c.height = th;
    const g = c.getContext('2d');
    if (!g || !g.createRadialGradient) return null;   // smoke 垫片：降级
    try {
      // 软边椭圆明度块：中心浓、边缘透，跨边界按 3×3 偏移补画 → pattern 平铺无硬接缝
      const blot = (bx, by, rx, ry, col, a) => {
        for (let ox=-1; ox<=1; ox++) for (let oy=-1; oy<=1; oy++) {
          const x=bx+ox*tw, y=by+oy*th;
          if (x < -rx || x > tw+rx || y < -ry || y > th+ry) continue;
          g.save(); g.translate(x,y); g.scale(1, ry/rx);
          const rg = g.createRadialGradient(0,0,0,0,0,rx);
          rg.addColorStop(0, col + a + ')'); rg.addColorStop(0.55, col + (a*0.45).toFixed(3) + ')'); rg.addColorStop(1, col + '0)');
          g.fillStyle = rg; g.beginPath(); g.arc(0,0,rx,0,6.2832); g.fill(); g.restore();
        }
      };
      const has = (k) => kinds.indexOf(k) >= 0;
      // 四角 + 边缘构图，正中央（角色/法阵区）保持极低明度，守「中央留白」
      if (has('water')) { blot(tw*0.16, th*0.80, tw*0.30, th*0.10, C.water, 0.13); blot(tw*0.86, th*0.30, tw*0.22, th*0.08, C.water, 0.10); }
      if (has('cloud')) { blot(tw*0.10, th*0.20, tw*0.34, th*0.09, C.fog, 0.10); blot(tw*0.90, th*0.74, tw*0.30, th*0.08, C.fog, 0.09); }
      if (has('cliff')) { blot(tw*0.02, th*0.52, tw*0.18, th*0.20, C.deep, 0.12); blot(tw*0.98, th*0.12, tw*0.16, th*0.16, C.deep, 0.10); }
      if (has('stair')) {  // 石阶是几条淡横向带，不是硬矩形：用扁椭圆软边叠出来
        for (let i=0;i<3;i++) blot(tw*0.72, th*(0.62+i*0.075), tw*0.20, th*0.016, C.ink, 0.055);
      }
      // 构图章法摆块：贴地层也参与逐图构图，仍是软边淡墨块、中央保持低明度
      if (layout === 'ring') {
        for (let i=0;i<8;i++){ const a=i/8*6.2832;
          blot(tw*0.50+Math.cos(a)*tw*0.34, th*0.50+Math.sin(a)*th*0.30, tw*0.16, th*0.055, C.deep, 0.06); }
      } else if (layout === 'band') {
        blot(tw*0.50, th*0.10, tw*0.46, th*0.045, C.fog, 0.09);
        blot(tw*0.50, th*0.90, tw*0.40, th*0.030, C.deep, 0.05);
      } else if (layout === 'frame') {
        blot(tw*0.03, th*0.50, tw*0.13, th*0.28, C.deep, 0.09);
        blot(tw*0.97, th*0.50, tw*0.13, th*0.28, C.deep, 0.09);
      } else if (layout === 'diagonal') {
        for(let i=0;i<3;i++) blot(tw*(0.22+i*0.24), th*(0.24+i*0.22), tw*0.16, th*0.045, C.ink, 0.05);
      } else if (layout === 'void') {
        blot(tw*0.12, th*0.16, tw*0.20, th*0.055, C.fog, 0.05);
      } else if (layout === 'corner') {
        blot(tw*0.88, th*0.16, tw*0.18, th*0.09, C.deep, 0.08);
        blot(tw*0.08, th*0.84, tw*0.16, th*0.07, C.deep, 0.06);
      }
      // 一道极淡的坡皴，跟视差层 bank 呼应，避免纯色块发闷
      g.strokeStyle = C.line + '0.06)'; g.lineWidth = 1.2; g.beginPath();
      for (let x=0; x<=tw; x+=8) { const y = th*0.90 - 10*Math.sin(x/tw*Math.PI*2)*Math.sin(x/tw*Math.PI); if(x===0) g.moveTo(x,y); else g.lineTo(x,y); }
      g.stroke();
    } catch (e) { return null; }
    return c;
  }
  // 第101轮 纸性统一：把 9 张无 inkBg 的深底图补铺成标杆 qixuan 的同款浅宣纸。
  //   · 与 buildGrass 水墨皮完全同款：96×96 无缝纸纹，每点 3×3 偏移画一遍，平铺不见接缝；
  //   · 确定性伪随机（sc3Hash 派生），同版本逐字节可复现，不引 Math.random；
  //   · dark 图额外叠几团 radialGradient 软边墨晕 = 淡墨积染，幽暗靠积墨而非黑底；
  //   · 返回 canvas 交 createPattern，每帧仅 1 次 fillRect；风格基线缺失则 null 安全降级。
  function sc3BakePaper(dark) {
    if (!SC3_PAPER) return null;
    let c;
    try { c = document.createElement('canvas'); } catch (e) { return null; }
    if (!c || !c.getContext) return null;
    c.width = c.height = 96;
    const x = c.getContext('2d');
    if (!x || !x.fillRect || !x.beginPath || !x.arc) return null;   // smoke 垫片降级
    const S = 96;
    let sd = sc3Hash('paper');
    const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    x.fillStyle = SC3_PAPER.base; x.fillRect(0, 0, S, S);
    const blot = (cx, cy, r, col, a) => {
      x.globalAlpha = a; x.fillStyle = col;
      for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) {
        x.beginPath(); x.arc(cx + ox, cy + oy, r, 0, 6.2832); x.fill();
      }
    };
    for (let i=0;i<26;i++) blot(rnd()*S, rnd()*S, 5+rnd()*11, SC3_PAPER.b, 0.030);
    for (let i=0;i<20;i++) blot(rnd()*S, rnd()*S, 1.5+rnd()*3, SC3_PAPER.a, 0.055);
    x.globalAlpha = 1;
    if (dark && x.createRadialGradient) {
      for (let i=0;i<5;i++) {
        const px=(i*37+13)%S, py=(i*53+29)%S, r=22+(i%3)*8;
        let rg = null;
        try { rg = x.createRadialGradient(px, py, 0, px, py, r); } catch (e) { break; }
        if (!rg || !rg.addColorStop) break;
        rg.addColorStop(0, 'rgba(96,90,78,0.055)');
        rg.addColorStop(1, 'rgba(96,90,78,0)');
        x.fillStyle = rg;
        for (let ox=-S; ox<=S; ox+=S) for (let oy=-S; oy<=S; oy+=S) x.fillRect(px+ox-r, py+oy-r, r*2, r*2);
      }
    }
    return c;
  }
  // 第102轮 逐图幽暗：血池 / 黑煞教「不够阴森」，单独调。
  //   · 中国水墨画夜景靠积墨，不靠把纸涂黑：整纸一层暖灰 + 四角软边浓墨晕 + 横向雾带，
  //     全是 radialGradient 软边，中央留白不封死，主景 / 装饰 / 角色照常压在其上；
  //   · W×H 全屏离屏烘焙一次，按 mapId 缓存，每帧只多 1 次 drawImage；
  //   · 只有台账带 mood 的图才烘焙，其余 27 张 mood=null 完全短路；
  //   · 严守灰阶：仍是纸 + 暖墨，不引红色、不改 m.bg / inkBg、不碰判定。
  function sc3BakeMood(mo) {
    SC3_SIG = null;         // 每次重烘重置，切图不会把上一张的专属笔法带过来
    let c;
    try { c = document.createElement('canvas'); } catch (e) { return null; }
    if (!c || !c.getContext) return null;
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (!g || !g.fillRect || !g.createRadialGradient || !g.arc) return null;   // smoke 垫片降级
    const num = (v, lo, hi) => (typeof v === 'number' && isFinite(v)) ? Math.max(lo, Math.min(hi, v)) : 0;
    const gloom = num(mo.gloom, 0, 0.4), vig = num(mo.vignette, 0, 1), haze = num(mo.haze, 0, 1);
    const INK = '46,42,36';   // 暖墨灰阶，与纸性同源，不带色相
    try {
      // ① 整纸压一层极淡暖灰：从「晴天宣纸」变成「阴天宣纸」，仍是纸不是黑底
      if (gloom > 0) { g.fillStyle = 'rgba(' + INK + ',' + (gloom * 0.58).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
      // ①b 压顶墨云交给下面的横向软边雾带（中心 y≈0.16H），刻意避开顶部 HUD 区：
      //     最上一行文字必须读得出，幽暗不能靠把整屏连 HUD 一起压黑。
      // ② 四角积墨：中心透明、边缘浓的软边径向罩 + 四枚错位墨团，避免完美圆形的「镜头暗角」感
      if (vig > 0) {
        const R = Math.max(W, H) * 0.78;
        let rg = g.createRadialGradient(W*0.5, H*0.46, H*0.16, W*0.5, H*0.46, R);
        rg.addColorStop(0, 'rgba(' + INK + ',0)');
        rg.addColorStop(0.55, 'rgba(' + INK + ',' + (vig * 0.14).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(' + INK + ',' + (vig * 0.55).toFixed(3) + ')');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        const corners = [[-0.06,-0.04],[1.06,-0.02],[-0.04,1.04],[1.04,1.06]];
        for (let i=0;i<4;i++) {
          const cx = corners[i][0]*W, cy = corners[i][1]*H, r = W*(0.44 + (i%2)*0.10);
          let cg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
          cg.addColorStop(0, 'rgba(' + INK + ',' + (vig * 0.20).toFixed(3) + ')');
          cg.addColorStop(1, 'rgba(' + INK + ',0)');
          g.fillStyle = cg; g.fillRect(cx-r, cy-r, r*2, r*2);
        }
      }
      // ③ 横向雾带：血池的腐雾 / 黑煞的压顶血光，只取明度不落成红色
      if (haze > 0) {
        const bands = [[0.16, 0.11], [0.80, 0.045]];
        for (let i=0;i<bands.length;i++) {
          const by = H*bands[i][0], bh = H*bands[i][1], rad = W*0.62;
          g.save(); g.translate(W*0.5, by); g.scale(1, bh/rad);
          let hg = g.createRadialGradient(0,0,0,0,0,rad);
          hg.addColorStop(0, 'rgba(' + INK + ',' + (haze * (i ? 0.16 : 0.42)).toFixed(3) + ')');
          hg.addColorStop(1, 'rgba(' + INK + ',0)');
          g.fillStyle = hg; g.beginPath(); g.arc(0,0,rad,0,6.2832); g.fill(); g.restore();
        }
      }
    } catch (e) { return null; }
    // ④ 第103轮：mood.signature 原著专属笔法。只取形状与明度，全灰阶软边、不引红色、不写判定。
    //    实拍复盘后收过一轮：初版把气泡撒成「一地椭圆」、把竹林画成「通长竖线栅栏」，
    //    都往用户最在意的「杂乱」方向走。现在一图只留一处主景，配景成丛、大片留白。
    //    单独 try：垫片缺 ellipse 时只跳过这一层，不让整张积墨罩降级为 null。
    if (mo.signature && g.ellipse) {
      try {
        if (mo.signature === 'bubblingPool') {
          // 「灰黑色的腐烂地面，不停冒着气泡的浑浊水坑」：
          // 收成画面一侧的一处主坑（避开中央玩法区），坑内聚泡、坑外只留两枚远泡。
          const px = W*0.30, py = H*0.70, rx = W*0.20, ry = H*0.055;
          g.strokeStyle = 'rgba(' + INK + ',0.17)'; g.lineWidth = 1.6; g.lineCap = 'round';
          g.beginPath(); g.ellipse(px,py,rx,ry,0,0.20,2.55); g.stroke();
          g.beginPath(); g.ellipse(px,py,rx,ry,0,3.45,5.90); g.stroke();
          // 坑面浑浊：软边径向墨晕，中心略重，四周洇进纸里，不落实心块
          g.save(); g.translate(px,py); g.scale(1, ry/rx);
          const pg = g.createRadialGradient(0,0,0,0,0,rx);
          pg.addColorStop(0, 'rgba(' + INK + ',0.11)');
          pg.addColorStop(1, 'rgba(' + INK + ',0)');
          g.fillStyle = pg; g.beginPath(); g.arc(0,0,rx,0,6.2832); g.fill(); g.restore();
          // 坑内气泡：大小不一、聚在坑心，一律空泡圈 + 一道高光缺口
          for (let i=0;i<7;i++) {
            const bx = px + ((i*13)%17-8)*rx*0.085, by = py + ((i*7)%11-5)*ry*0.30;
            const r = 3 + (i%3)*2.2;
            g.strokeStyle = 'rgba(' + INK + ',' + (0.14+(i%2)*0.05).toFixed(3) + ')';
            g.lineWidth = 1.0;
            g.beginPath(); g.arc(bx,by,r,0.35,5.75); g.stroke();
            g.beginPath(); g.arc(bx-r*0.30,by-r*0.30,r*0.28,3.40,6.00); g.stroke();
          }
          for (let i=0;i<2;i++) {   // 坑外远泡：只留两点，大片留白
            const bx = W*(0.72+i*0.12), by = H*(0.42+i*0.22), r = W*0.022;
            g.strokeStyle = 'rgba(' + INK + ',0.08)'; g.lineWidth = 0.9;
            g.beginPath(); g.ellipse(bx,by,r,r*0.42,0,0.30,2.70); g.stroke();
          }
        } else if (mo.signature === 'bloodOverhead') {
          // 「血光一闪……将这竹林的上空全部笼罩」：上方软边浓墨压顶（避开顶部 HUD），
          // 下半两侧短斜笔竹影成丛；不画贯穿全屏的长竖线。
          for (let i=0;i<3;i++) {
            const by = H*(0.13+i*0.055), rad = W*0.72;
            g.save(); g.translate(W*0.5,by); g.scale(1,0.13);
            const og = g.createRadialGradient(0,0,0,0,0,rad);
            og.addColorStop(0, 'rgba(' + INK + ',' + (0.26-i*0.055).toFixed(3) + ')');
            og.addColorStop(1, 'rgba(' + INK + ',0)');
            g.fillStyle = og; g.beginPath(); g.arc(0,0,rad,0,6.2832); g.fill(); g.restore();
          }
          const xs = [0.10,0.17,0.25,0.75,0.83,0.90];
          for (let i=0;i<xs.length;i++) {
            const bx = W*xs[i], lean = (i%2?1:-1)*W*0.035, top = H*(0.62+(i%3)*0.05);
            g.strokeStyle = 'rgba(' + INK + ',' + (0.11+(i%3)*0.02).toFixed(3) + ')';
            g.lineWidth = 2.0+(i%2); g.lineCap = 'round';
            g.beginPath(); g.moveTo(bx,H*0.94); g.lineTo(bx+lean,top); g.stroke();
            for (let j=0;j<2;j++) {
              const yy = top + H*(0.06+j*0.07);
              g.lineWidth = 1.0;
              g.beginPath(); g.moveTo(bx+lean*0.6,yy);
              g.lineTo(bx+lean*0.6+((j%2)?1:-1)*W*0.045, yy-H*0.025); g.stroke();
            }
          }
        }
        SC3_SIG = mo.signature;   // 专属笔法确实画进这张积墨罩了，供 __FR.scenery3() 断言
      } catch (e) { /* 专属笔法降级，不影响积墨罩本体 */ }
    }
    return c;
  }
  // 主景构图位（世界坐标系数，相对 W/H）。G.cam 起点 (-W/2,-H/2)，故屏幕 y = 世界 y + H/2，
  // 下列位置一律落在屏幕上半：避开中央法阵/角色玩法区，也不压底部远山视差层。
  const SC3_FOCUS_POS = {
    axis:     [ 0.00, -0.20],
    diagonal: [-0.20, -0.16],
    corner:   [ 0.22, -0.14],
    ring:     [ 0.00, -0.18],
    void:     [-0.22, -0.18],
    frame:    [-0.24, -0.12],
    band:     [ 0.00, -0.22]
  };
  let sc3Cache = null;
  function ensureScenery3() {
    const m = G.map;
    if (!SC3_ON(m)) { sc3Cache = null; return { on:false }; }
    const codex = sc3CodexOf(m);
    if (!codex) { sc3Cache = null; return { on:false }; }   // 台账缺条目：宁可短路，不套用别的图外观
    const skin = (save && save.skin === 'guigu') ? 'guigu' : 'jin';
    const tone = (typeof codex.tone === 'number') ? codex.tone : 1;
    const co = codex.composition || null;
    // 第102轮：mood 是可选字段，只给「需要单独调幽暗」的图用；无字段则完全短路
    const mood = (codex.mood && typeof codex.mood === 'object') ? codex.mood : null;
    const phase = (sc3Hash(m.id) % 997) / 997;
    const dark = sc3DarkBase(m);
    const key = skin + '|' + W + '|' + H + '|' + m.id + '|' + tone + '|' + (dark ? 'd' : 'p');
    if (sc3Cache && sc3Cache.key === key) return sc3Cache;   // 热路径命中时只是一次字符串比较
    const C = sc3Colors(skin !== 'guigu', tone, dark);
    // 纸性统一：仅对无 inkBg 的增补图（当前 14 张，由真源 hasInkBg 驱动）补铺宣纸；浅纸图沿用 buildGrass 的原生纸底，零改动。
    // 铺在 grassPat 之后、parallax 之前，于是被深底吞掉的远山 / 暗角层次重新可见。
    let paperPat = null, paperTile = null;
    if (dark) {
      paperTile = sc3BakePaper(true);
      if (paperTile) { try { paperPat = ctx.createPattern(paperTile, 'repeat'); } catch (e) { paperPat = null; } }
    }
    // 逐图幽暗：全屏软边积墨罩，只烘一次；无 mood 的图（当前 67 张）为 null，render 里整行不执行
    const moodTile = mood ? sc3BakeMood(mood) : null;
    // 主景专用浓墨：纸底已统一，不再分浅底/深底两套，一律比配景更黑。
    // 仍是同一组低饱和灰阶通道，只挪明度，不引彩色、不动纸底数据。
    const CF = {};
    // mood.focusInk：幽暗图的主景再压一档浓墨（0.6~1），其余图 fi=1 逐字节不变
    const fi = mood ? Math.max(0.6, Math.min(1, (typeof mood.focusInk === 'number' ? mood.focusInk : 1))) : 1;
    for (const k in C) {
      const mm = /rgba\((\d+),(\d+),(\d+),/.exec(C[k]);
      if (!mm) { CF[k] = C[k]; continue; }
      const v = [+mm[1], +mm[2], +mm[3]].map(n => Math.max(22, Math.round(n * 0.60 * fi)));
      CF[k] = 'rgba(' + v.join(',') + ',';
    }
    // 精灵：12 种装饰全部用灰阶新层烘焙（含原 3 种 tree/rock/tuft），注入局部表；
    // 收录图从此完全不碰 window.Sprites 的带彩色老精灵，未收录图仍走原路径、逐字节不变。
    const spr = {};
    for (const k of SC3_TYPES) spr[k] = sc3Bake(k, C, false);
    // 地标名 → 大画布 case 的规范映射：避免把小装饰 case 画到大画布上（坐标系按 40×48 写死会缩成一团）
    const SC3_MARK2CASE = { gate:'gate', stele:'stele', well:'well', bones:'bones', stair:'stair', banner:'lanternmark', lantern:'lanternbig' };
    const marks = {};
    for (const k of (codex.marks || [])) marks[k] = sc3Bake(SC3_MARK2CASE[k] || k, C, true);
    // 地标：数量 / 类型 / 名称全部取自逐图台账（原著景物），坐标按 map.id 确定性散列、横向分扇区防重叠
    const sd = sc3Hash(m.id), rnd = (n) => ((sd >>> (n*3)) % 1000) / 1000;
    const list = Array.isArray(codex.landmarks) ? codex.landmarks : [];
    const n = list.length;
    const landmarks = [];
    for (let i=0;i<n;i++) {
      const lm = list[i];
      landmarks.push({
        kind: lm.kind, name: lm.name || '', spr: marks[lm.kind],
        x: -W*0.30 + ((i + 0.5) / n) * W * 0.60 + (rnd(i+1) - 0.5) * W * 0.06,
        y: -H*0.26 + rnd(i+4) * H * 0.52,
        s: 0.9 + rnd(i+7) * 0.3
      });
    }
    // 主景：全图只立 1 个原著景物，big 画布专属形状，放大提亮、按章法定构图位
    let focus = null;
    if (co) {
      const pos = SC3_FOCUS_POS[co.layout] || SC3_FOCUS_POS.axis;
      focus = { kind: co.focusCase, name: co.focus, layout: co.layout,
                spr: sc3Bake(co.focusCase, CF, true, true),  // 浓墨 + 实笔全 alpha：主景不再退到纸后
                x: pos[0]*W, y: pos[1]*H, s: co.focusScale };
    }
    // 贴地层：按台账 terrain + 章法烘焙 tile → createPattern（每帧 1 次 fillRect）
    const terrain = Array.isArray(codex.terrain) ? codex.terrain : [];
    let terrainPat = null;
    const tile = sc3BakeTerrain(C, terrain, co && co.layout);
    if (tile) { try { terrainPat = ctx.createPattern(tile, 'repeat'); } catch (e) { terrainPat = null; } }
    sc3Cache = { on:true, key, skin, mapId:m.id, tone, dark, phase, composition:co, focus,
                 paperPat, paperTile, mood, moodTile, spr, marks, landmarks, terrain,
                 terrainPat, terrainTile: tile, decor:codex.decor, C, CF };
    return sc3Cache;
  }
  // 装饰绘制出口：收录图 12 种全部用 blitSprOn 画局部表里的灰阶离屏 canvas（沿用同一变换与 alpha 纪律）
  function sc3DrawDecor(d, sc3, alpha) {
    const c = sc3.spr[d.type];
    if (c) blitSprOn(ctx, c, d.x, d.y, d.s, false, null, alpha);
  }
  function sc3DrawLandmarks(sc3) {
    const inView = (x, y, pad) => !(x < G.cam.x - pad || x > G.cam.x + W + pad || y < G.cam.y - pad || y > G.cam.y + H + pad);
    // 次景：原 landmarks 退到纸后，极淡、缩小，不与主景争视线
    for (const lm of sc3.landmarks) {
      if (!lm.spr || !inView(lm.x, lm.y, 120)) continue;
      blitSprOn(ctx, lm.spr, lm.x, lm.y, lm.s * 0.8, false, null, 0.20);
    }
    // 主景：唯一主角，放大提亮；void 章法（高山雾 / 密林）刻意更淡更远
    const f = sc3.focus;
    if (f && f.spr && inView(f.x, f.y, 200))
      blitSprOn(ctx, f.spr, f.x, f.y, f.s, false, null, f.layout === 'void' ? 0.70 : 0.92);
  }
  // 验收探针：量贴地 tile 的 alpha 分布，证明是「连续渐变的软边淡墨块」而非硬边 0/255 二值贴片。
  // 只在 QA 调试口调用（scenery3()），不在渲染热路径里。垫片无真实像素时安全返回 null。
  function sc3TerrainAlpha(tile) {
    if (!tile || !tile.getContext) return null;
    try {
      const g = tile.getContext('2d');
      if (!g || !g.getImageData) return null;
      const d = g.getImageData(0, 0, tile.width, tile.height).data;
      if (!d || d.length < 4) return null;
      let nz = 0, maxA = 0, solid = 0; const seen = new Set();
      for (let i = 3; i < d.length; i += 4) {
        const a = d[i];
        if (a > 2) nz++;
        if (a > maxA) maxA = a;
        if (a >= 250) solid++;
        seen.add(a);
      }
      return { w: tile.width, h: tile.height, nonZero: nz, maxAlpha: maxA, solidPixels: solid, distinctAlpha: seen.size };
    } catch (e) { return null; }
  }
  function buildGrass(m) {
    // 水墨皮走按推进序预算的同色系墨阶（m.inkBg，已由数据层算好）；其余皮肤走原底色。
    const isGuigu = save && save.skin === 'guigu';
    // 接受三种入参：带 inkBg 的地图 / 带 bg 的地图 / 直接 {base,a,b} 原始底色对象
    // （换皮 applySkin、resize 重铺时走 buildGrass(buildGrass._bg)，可能是地图也可能是底色，都要认）。
    let src;
    if (m && m.inkBg) src = m.inkBg;
    else if (m && m.bg) src = m.bg;
    else if (m && m.base) src = m;
    else src = { base: '#36532f' };
    buildGrass._bg = m;   // 存原始入参（地图或底色），重铺时原样复用，水墨皮墨阶不丢
    const base = src.base || '#36532f';
    const ca = src.a || base;
    const cb = src.b || base;
    const c = document.createElement('canvas'); c.width = 96; c.height = 96;
    const x = c.getContext('2d');
    if (save && save.skin === 'guigu') {
      // 无缝纸纹：整块平涂，只撒极淡的墨点，且每个点都在 3×3 偏移位画一遍 —— 平铺接缝看不见。
      // （之前这里是一张 48px 的竖向渐变，每 48px 循环一次，在地上形成等间距暗带，
      //   "斑驳/假"的根源就在这条带子上。竖向明暗改到 washLayer 里整屏做一次，见 washLayerOf。）
      x.fillStyle = base; x.fillRect(0, 0, 96, 96);
      const S = 96;
      const blot = (cx, cy, r, col, a) => {
        x.globalAlpha = a; x.fillStyle = col;
        for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) {
          x.beginPath(); x.arc(cx + ox, cy + oy, r, 0, 6.2832); x.fill();
        }
      };
      for (let i = 0; i < 26; i++) blot(Math.random() * S, Math.random() * S, 5 + Math.random() * 11, cb, 0.030);
      for (let i = 0; i < 20; i++) blot(Math.random() * S, Math.random() * S, 1.5 + Math.random() * 3, ca, 0.055);
      x.globalAlpha = 1;
    } else {
      x.fillStyle = base; x.fillRect(0, 0, 96, 96);
      for (let i = 0; i < 240; i++) { x.fillStyle = Math.random() < 0.5 ? ca : cb; x.fillRect((Math.random() * 96) | 0, (Math.random() * 96) | 0, 2, 2); }
    }
    buildGrass._tile = c;   // 暴露出来给回归脚本量 tile（有没有循环渐变就是看这里）
    grassPat = ctx.createPattern(c, 'repeat');
  }
  // ---------- 精灵变换（让一张静态网格看起来在动） ----------
  // 角色全是同一张字符网格，一个像素都不会自己变。所以「动感」只能在画的时候施加变换，
  // 四个动作：待机呼吸 / 跑（下半身按列切腿）/ 出手（后收→前冲→弹性回弹）/ 受击（后仰压扁）。
  //
  // 支点必须落在脚底（-h），不能落在中心。以中心为支点做竖向 squash 会「上下同时张开」，
  // 看起来像原地抽搐；以脚底为支点缩放才是「蹲下去」，脚不离地才站得住。
  // 且 sx=sy=1、rot=dx=dy=0 时，结果与改造前那句 drawImage(-w/2,-h/2) 逐像素一致 —— 老画面不会漂。

  // 没有腿、或者腿不是用来站的：只给悬浮式的上下浮动，别切片（切了就是抖）
  // 没有腿可切的：蛇 / 蝙蝠 / 火灵 / 冰凤 / 海兽 / 鸽子（振翅帧各自出），
  // 以及尸傀 —— 它是飘着的，底下那截是袍角不是腿，按列切只会把袍子锯成两半
  const NO_LEG = new Set(['snake', 'bat', 'huoling', 'bingfeng', 'haishou', 'dove', 'shigui',
    'grave', 'bag', 'gem', 'herb', 'tree', 'rock', 'tuft', 'sword', 'ebullet']);

  // 纯白剪影：命中白闪用。以前是 fillRect 一个白方块——那是个方块，不是被打白的形状。
  // 按画布逐张预烘一次、缓存起来，之后每帧只是多画一张图。
  // 键是画布而不是名字：手绘跑步帧每一帧形状都不一样，白闪必须是「你正看着的那一帧」的剪影。
  const whiteCache = new Map();
  function whiteSpriteOf(c) {
    if (!c) return null;
    let w = whiteCache.get(c);
    if (w !== undefined) return w;
    const cv = document.createElement('canvas');
    cv.width = c.width; cv.height = c.height;
    const g = cv.getContext('2d');
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-in';   // 只把不透明的那些像素刷白，形状留着
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    whiteCache.set(c, cv);
    return cv;
  }
  function whiteSprite(name) { return whiteSpriteOf(Sprites[name]); }

  // g 显式传：验收脚本要能把它画到一张离屏画布上量尺寸，
  // 而不是只能靠整个游戏画面的截图去猜角色有没有被挪位。
  function blitSprOn(g, c, x, y, sc, flip, tf, alpha) {
    if (!c) return;
    const w = c.width * sc, h = c.height * sc;
    const dx = (tf && tf.dx) || 0, dy = (tf && tf.dy) || 0;
    if (alpha != null) g.globalAlpha = alpha;
    g.save();
    g.translate(x + dx, y + h / 2 + dy);
    if (flip) g.scale(-1, 1);
    if (tf && tf.rot) g.rotate(tf.rot);
    g.scale((tf && tf.sx) || 1, (tf && tf.sy) || 1);
    if (tf && tf.sliceAmp > 0.01) {
      // 跑步：把下半身按列切成左右两条腿，各自沿竖直方向反向抬起。
      // 按行切片只会左右错位，看起来是「抖」；按列切才是迈步——
      // 正面朝向的角色只有这一条路能迈腿，因为网格里根本没有侧面。
      const legTop = Math.floor(c.height * 0.72);
      const half = Math.floor(c.width / 2);
      const legH = c.height - legTop;
      const swing = Math.sin(tf.sliceFreq) * tf.sliceAmp;
      // 只能往上抬，不能往下压：腿区域正好贴着精灵画布底边，
      // 往下偏移的部分会被裁掉 —— 看起来就是「一条腿凭空没了」。
      const lLift = Math.max(0, swing) * sc;
      const rLift = Math.max(0, -swing) * sc;
      g.drawImage(c, 0, 0, c.width, legTop, -w / 2, -h, w, legTop * sc);
      g.drawImage(c, 0, legTop, half, legH,
        -w / 2, -h + legTop * sc - lLift, half * sc, legH * sc);
      g.drawImage(c, half, legTop, c.width - half, legH,
        -w / 2 + half * sc, -h + legTop * sc - rLift, (c.width - half) * sc, legH * sc);
    } else {
      g.drawImage(c, -w / 2, -h, w, h);
    }
    g.restore();
    if (alpha != null) g.globalAlpha = 1;
  }
  function blitSpr(c, x, y, sc, flip, tf, alpha) { blitSprOn(ctx, c, x, y, sc, flip, tf, alpha); }
  // 这一帧该画哪张图：手绘跑步帧挂在 tf 上，没有就退回原精灵
  function pickSpr(name, tf) {
    const f = tf && tf.frame;
    return (f && Sprites[f]) || Sprites[name];
  }
  function drawSpr(name, x, y, sc, flip, tf) {
    blitSpr(pickSpr(name, tf), x, y, sc, flip, tf, null);
  }

  // ---- 四个动作的变换曲线 ----
  // 相位里掺进坐标，满屏敌人不会同频呼吸（同一个 sin 一起起伏，像一支训练过的合唱团）
  function tfIdle(x, y, t, spr) {
    // 有待机帧就不做程序化呼吸：一呼一吸是形状在变（肩胸收进 2px / 挺出 2px），
    // 再叠一层整体胀缩就是两条动画打架，退化成抖。
    const fr = frameName('idle', spr, t);
    if (fr) return { sx: 1, sy: 1, dy: 0, rot: 0, dx: 0, sliceAmp: 0, frame: fr };
    const br = Math.sin(t * 2.1 + (x * 0.013 + y * 0.021));
    return { sx: 1 - br * 0.012, sy: 1 + br * 0.022, dy: -br * 0.5, rot: 0, dx: 0, sliceAmp: 0 };
  }
  // ---- 手绘帧：相位 / 时间 → 这一帧该用哪张图 ----
  // 帧库在 sprites.js（window.FRAME_SETS），每个动作的选帧规则不一样，所以分开写。
  const frameCache = new Map();
  function framesOf(action, spr) {
    if (!spr) return null;
    const key = action + '|' + spr;
    let f = frameCache.get(key);
    if (f !== undefined) return f;
    const set = (window.FRAME_SETS || {})[action];
    const want = set && set[spr] ? set[spr].rows.length : 0;
    const arr = [];
    for (let i = 0; i < want; i++) { const nm = spr + '_' + action + i; if (Sprites[nm]) arr.push(nm); }
    f = want > 0 && arr.length === want ? arr : null;
    frameCache.set(key, f);
    return f;
  }
  // 跑：sin(2·gait) 的四个象限正好四帧：左提膝 / 并步 / 右提膝 / 蹬开。
  // gait 每走 π 就是一整轮（两条腿各抬一次），所以一帧占 π/4。
  // 除跑之外的动作按时间选帧（跑按相位）。默认快慢写在这是游戏手感，不写进精灵数据；
  // 飞行类的 hz 逐精灵给（鸟扇得快，蛇和海兽游得慢），在 sprites.js 的 FRAME_SETS 里。
  const FRAME_HZ = { idle: 2.4, flap: 6 };
  function frameName(action, spr, phase) {
    const f = framesOf(action, spr);
    if (!f) return null;
    let q;
    if (action === 'run') q = Math.floor(phase / (Math.PI / 4));
    else {
      const spec = window.FRAME_SETS[action][spr];
      q = Math.floor(phase * (spec.hz || FRAME_HZ[action] || 6));
    }
    return f[((q % f.length) + f.length) % f.length];
  }
  // 出手三帧对齐时间轴：抬手（后收）→ 挥（前冲）→ 收（回弹）
  function strikeFrameName(spr, el) {
    const f = framesOf('strike', spr);
    if (!f) return null;
    return el < ATK_WIND ? f[0] : (el < ATK_WIND + ATK_STRIKE ? f[1] : f[2]);
  }
  // 受击两帧：砸实（闪白那一下）→ 仰（缓过来）
  function hurtFrameName(spr, hp) {
    const f = framesOf('hurt', spr);
    return f ? (hp > 0.06 ? f[0] : f[1]) : null;
  }
  function tfRun(x, y, gait, amp, spr) {
    const a = amp == null ? 1 : amp;
    const framed = framesOf('run', spr);
    // 有手绘帧时把起伏峰值挪半个象限（π/8）：并步那两帧才是人离地最高的时刻，
    // 不挪的话最高点落在提膝帧上，看着像「抬腿时往上蹦」。
    const g = gait + (framed ? Math.PI / 8 : 0);
    const bob = Math.abs(Math.sin(g));
    const tf = {
      sx: 1 + bob * 0.030 * a, sy: 1 - bob * 0.045 * a,
      dy: -bob * 1.9 * a, rot: Math.sin(g) * 0.016 * a,
      // 1.6 是量出来的：主角 12×14 的网格里腿只有 4 行高，
      // 抬 1.1 像素在 1.7 倍缩放下约等于屏幕上的一个点，看不出在迈步。
      sliceAmp: 1.6 * a, sliceFreq: gait * 2, dx: 0
    };
    // 有手绘帧的精灵不再切片：帧里腿的形状已经画好了，再切就是两条动画打架
    if (framed) { tf.frame = frameName('run', spr, gait); tf.sliceAmp = 0; }
    return tf;
  }
  function tfHover(x, y, t, amp, spr) {
    const a = amp == null ? 1 : amp;
    // 有振翅帧就只留浮沉：翅膀自己会扇，再让整体一胀一缩是多余的
    const fr = frameName('flap', spr, t);
    if (fr) return { sx: 1, sy: 1, dy: -1.6 * a, rot: 0, dx: 0, sliceAmp: 0, frame: fr };
    const s = Math.sin(t * 3.4 + x * 0.02);
    return { sx: 1 + s * 0.02 * a, sy: 1 - s * 0.02 * a, dy: -1.6 * a + s * 0.9 * a, rot: 0, dx: 0, sliceAmp: 0 };
  }
  // 出手：0.28 秒拆成 后收 / 前冲 / 弹性回弹。上半身先缩再甩出去，
  // 收势用阻尼余弦做一次过冲 —— 少了过冲，动作会像被贴纸贴上去，收得毫无惯性。
  const ATK_WIND = 0.07, ATK_STRIKE = 0.05, ATK_RECOV = 0.16;
  const ATK_TOTAL = ATK_WIND + ATK_STRIKE + ATK_RECOV;
  function tfStrike(el, dir, spr) {
    const s = dir >= 0 ? 1 : -1;
    let tf;
    if (el < ATK_WIND) {
      const p = el / ATK_WIND, e = 1 - (1 - p) * (1 - p);
      tf = { sx: 1 - 0.04 * e, sy: 1 + 0.04 * e, dx: -3.0 * e * s, rot: -0.05 * e * s, dy: 0, sliceAmp: 0 };
    } else if (el < ATK_WIND + ATK_STRIKE) {
      const p = (el - ATK_WIND) / ATK_STRIKE;
      tf = {
        sx: 0.96 + 0.22 * p, sy: 1.04 - 0.16 * p,
        dx: (-3.0 + 10.0 * p) * s, rot: (-0.05 + 0.10 * p) * s, dy: 0, sliceAmp: 0
      };
    } else {
      const q = Math.min(1, (el - ATK_WIND - ATK_STRIKE) / ATK_RECOV);
      const damp = Math.exp(-4.6 * q) * Math.cos(q * 10);
      tf = {
        sx: 1 + 0.18 * damp, sy: 1 - 0.12 * damp,
        dx: 7.0 * damp * s, rot: 0.05 * damp * s, dy: 0, sliceAmp: 0
      };
    }
    // 手绘三帧管形状（含胸 / 挺胸探臂 / 收势），曲线管位移与拉伸，两者相加
    const fr = strikeFrameName(spr, el);
    if (fr) tf.frame = fr;
    return tf;
  }
  // 受击：挨了一下先扁、再往后仰，0.12 秒内恢复。dir 是「被打飞的方向」
  function tfHurt(hp, dir, spr) {
    const k = Math.min(1, hp / 0.12), e = k * k;
    const s = dir >= 0 ? 1 : -1;
    const tf = { sx: 1 + 0.10 * e, sy: 1 - 0.12 * e, dx: -4.5 * e * s, rot: -0.09 * e * s, dy: 0.6 * e, sliceAmp: 0 };
    const fr = hurtFrameName(spr, hp);
    if (fr) tf.frame = fr;
    return tf;
  }
  function drawDecor() {
    const list = G.decor;
    const sc3 = ensureScenery3();   // 命中缓存时只是一次 key 比较，非白名单图直接 {on:false}
    for (const d of list) {
      if (d.x < G.cam.x - 60 || d.x > G.cam.x + W + 60 || d.y < G.cam.y - 60 || d.y > G.cam.y + H + 60) continue;
      // 近浓远淡：屏幕纵向做大气透视——远景减透明度退后（墨皮融纸成淡、金皮融暗底成退），近景满墨。
      // 廉价、不改判定，两皮都正确。
      const dr = Math.max(0, Math.min(1, (d.y - G.cam.y) / H)); // 0 顶(远) → 1 底(近)
      const alpha = (0.55 + 0.45 * dr) * (d.a || 1);   // 聚落内浓淡错落；未收录图无 a 字段，逐字节不变
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = alpha;
      // 第101轮 风格基线：收录图 12 种装饰一律走灰阶新层，杜绝老精灵里的绿色小树。
      // 未收录 153 张 sc3.on=false，仍原样走 window.Sprites，逐字节不变。
      if (sc3.on) sc3DrawDecor(d, sc3, alpha);
      else if (d.type === 'tree') drawSpr('tree', d.x, d.y, d.s, false);
      else if (d.type === 'rock') drawSpr('rock', d.x, d.y, d.s, false);
      else drawSpr('tuft', d.x, d.y, 1.4, false);
      ctx.globalAlpha = prevA;
    }
  }
  function drawNpc(npc) {
    const def = npc.def;
    const pulse = 0.5 + 0.5 * Math.sin(npc.bob * 1.7);
    ctx.fillStyle = 'rgba(255,214,110,' + (0.08 + pulse * 0.08) + ')';
    ctx.beginPath(); ctx.arc(npc.x, npc.y, 24 + pulse * 8, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,110,' + (0.30 + pulse * 0.28) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(npc.x, npc.y, 17 + pulse * 5, 0, 6.28); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(npc.x, npc.y + 11, 11, 5, 0, 0, 6.28); ctx.fill();
    drawSpr(def.spr || 'hermit', npc.x, npc.y - 4, def.scale || 1.8, false,
      tfIdle(npc.x, npc.y, npc.bob || 0, def.spr || 'hermit'));
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    const label = def.name;
    const w = (ctx.measureText(label).width || 40) + 14;
    ctx.fillStyle = 'rgba(10,13,19,0.74)';
    ctx.fillRect(npc.x - w / 2, npc.y - 48, w, 16);
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(label, npc.x, npc.y - 36);
  }
  function drawEncArrow(npc) {
    const sx = npc.x - G.cam.x, sy = npc.y - G.cam.y;
    const m = 22, top = 128, bot = H - 130;
    if (sx > m && sx < W - m && sy > top && sy < bot) return;
    const cx = U.clamp(sx, m, W - m), cy = U.clamp(sy, top, bot);
    const a = Math.atan2(sy - H / 2, sx - W / 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(255,214,110,0.92)';
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, 6); ctx.lineTo(-6, -6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // 一个怪这一帧该是什么姿态：挨打 > 跑 > 浮
  function enemyTf(e) {
    if (e.hitFlash > 0) {
      const p = G.player;
      const away = p ? (Math.sign(e.x - p.x) || 1) : 1;
      return tfHurt(e.hitFlash, away, e.spr);
    }
    if (NO_LEG.has(e.spr)) return tfHover(e.x, e.y, e.t || 0, 1, e.spr);
    return tfRun(e.x, e.y, (e.t || 0) * 9.5, 1, e.spr);
  }
  // 主角：挨打 > 出手 > 跑 > 待机
  function playerTf(p) {
    if (p.hurtFlash > 0) return tfHurt(p.hurtFlash, -(p.dir || 1), 'hanli');
    if (p.atkAnim > 0) return tfStrike(ATK_TOTAL - p.atkAnim, p.dir || 1, 'hanli');
    if (p.moving) return tfRun(p.x, p.y, p.gait || 0, 1, 'hanli');
    return tfIdle(p.x, p.y, G.time || 0, 'hanli');
  }
  // 御空：脚下飞剑 / 灵气云环 + 地面淡影。只改绘制，不改碰撞与命中判定。
  function drawFlyFx(p) {
    const aura = flightKind() === 'aura';
    const lift = aura ? 34 : 26;
    const bob = Math.sin((G.time || 0) * 3.4) * 2;
    const fy = p.y - lift + bob;
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 11, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (aura) {
      ctx.save();
      ctx.globalAlpha = 0.55; ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 1.6;
      ctx.shadowColor = '#9fe8ff'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.ellipse(p.x, fy + 12, 16, 5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#d9f4ff';
      for (let i = 0; i < 3; i++) {
        const a = (G.time || 0) * 1.6 + i * 2.1;
        ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * 13, fy + 8 + Math.sin(a * 1.3) * 4, 1.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(p.x, fy + 12);
      ctx.rotate(-0.12);
      ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(-18, -1.4, 36, 2.8);
      ctx.fillStyle = '#fff3c4'; ctx.fillRect(-20, -1, 4, 2);
      ctx.restore();
    }
    return lift + bob;
  }

  // 锁定标记：自动开火正在打谁，得让玩家看得见 —— 否则「智能选靶」在玩家眼里就是「乱打」。
  // 但要「隐约」：初版是金色四角准星 + 呼吸收放，一眼就是射击游戏的锁定框，跟水墨打架。
  // 现在只留四笔淡墨短线 + 一圈几乎看不见的细环，**不呼吸、不加亮** ——
  // 呼吸是最要命的「游戏感」：东西不动，只是淡淡在那，才读成「气机所向」而不是 UI。
  // 第120轮再收淡 50%：Jerry 仍嫌出戏。墨线 0.17 / 纸白晕 0.085 / 细环 0.07，
  // 只有盯着看才认得出有四笔；余光里就是纸上一点脏，不是准星。
  // 墨线底下垫一层极淡的纸白：浅纸底上只看见墨，深底图上靠这层晕把墨托出来，
  // 两种场都读得出，又不会像发光框。
  function drawAimMark() {
    const e = G.aimE;
    if (!e || e._dead || G.safeMode) return;
    if (e.hp != null && e.hp <= 0) return;
    const r = (e.r || 12) + 7;
    ctx.save();
    ctx.lineCap = 'round';
    for (const pass of [0, 1]) {
      ctx.strokeStyle = pass ? 'rgba(58,52,44,0.085)' : 'rgba(252,248,240,0.043)';
      ctx.lineWidth = pass ? 1.2 : 2.8;
      for (let i = 0; i < 4; i++) {
        const a0 = i * Math.PI / 2 + Math.PI / 4;
        ctx.beginPath(); ctx.arc(e.x, e.y, r, a0 - 0.17, a0 + 0.17); ctx.stroke();
      }
      ctx.strokeStyle = pass ? 'rgba(58,52,44,0.035)' : 'rgba(252,248,240,0.018)';
      ctx.lineWidth = pass ? 1 : 2.4;
      ctx.beginPath(); ctx.arc(e.x, e.y, r + 3, 0, 6.28); ctx.stroke();
    }
    ctx.restore();
  }
  // 随行之人 / 灵宠的题名：淡墨小字 + 一层极淡亮晕。
  // 原先同伴头顶是「60% 不透明深底方块 + 亮金字 + emoji 图标」——三样都是 UI 语言，
  // 在宣纸上像贴了张标签。去掉色块与图标，只留一笔题名式的淡墨，字号压到 10，
  // 靠一圈 0.4 的亮晕保可读（不加晕，压在山上就糊成一团）。
  function drawAllyName(name, x, y, size, color) {
    if (!name) return;
    ctx.save();
    ctx.font = (size || 10) + 'px "Songti SC","STSong","SimSun",serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(252,248,240,0.40)';
    ctx.lineWidth = 2.4;
    ctx.strokeText(name, x, y);
    ctx.fillStyle = color || 'rgba(58,52,44,0.50)';
    ctx.fillText(name, x, y);
    ctx.restore();
  }
  function drawEnemy(e) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.9, e.r * 0.9, e.r * 0.4, 0, 0, 6.28); ctx.fill();
    // 对决 P2：红牌小怪读条 —— 脚下红环随蓄势收紧（与红圈 / 屏边泛红 / 闪圈叠一层可读信号）
    if (e.duelRed && e.redPhase === 'wind') {
      const _TC = window.DUEL.TRASH;
      const _k = Math.max(0, Math.min(1, (e.redWind || 0) / (_TC.tele || 0.86)));
      ctx.save();
      ctx.globalAlpha = 0.50 + 0.38 * (1 - _k);
      ctx.strokeStyle = '#ff3524'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y + e.r * 0.35, (e.r || 10) * (1.15 + 1.6 * _k), 0, 6.28); ctx.stroke();
      ctx.restore();
    }
    const tf = enemyTf(e);
    drawSpr(e.spr, e.x, e.y, e.scale || 1, e._flip, tf);
    if (e.hitFlash > 0) {
      // 白闪跟着同一个姿态走，不然闪出来的是没在动的那一帧，一眼假
      blitSpr(whiteSpriteOf(pickSpr(e.spr, tf)), e.x, e.y, e.scale || 1, e._flip, tf, Math.min(0.9, e.hitFlash * 3));
    }
    if (e.elite) {
      const bw = e.r * 2.2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw, 4);
      ctx.fillStyle = '#ffce4a'; ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw * U.clamp(e.hp / e.maxhp, 0, 1), 4);
    }
  }
  function drawLoot(l) {
    const r = RARITY[l.item.rarity];
    const bob = Math.sin(G.time * 3 + l.bob) * 2;
    ctx.save();
    ctx.globalAlpha = 0.28; ctx.fillStyle = r.glow;
    ctx.beginPath(); ctx.arc(l.x, l.y + bob, 13, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(l.x, l.y + 9, 7, 3, 0, 0, 6.28); ctx.fill();
    ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(l.item.icon, l.x, l.y + bob);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }
  function drawStone(g) {
    const bob = Math.sin(G.time * 4 + g.x * 0.1) * 1.5;
    ctx.save();
    ctx.globalAlpha = 0.3; ctx.fillStyle = 'rgba(255,210,74,1)';
    ctx.beginPath(); ctx.arc(g.x, g.y + bob, 9, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.moveTo(g.x, g.y - 5 + bob); ctx.lineTo(g.x + 4, g.y + bob);
    ctx.lineTo(g.x, g.y + 5 + bob); ctx.lineTo(g.x - 4, g.y + bob);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // 粒子/特效的唯一出口。原先分成「先画环、再画方块」两个循环，
  // 每加一种特效要同时改两处条件，漏一处就会被当成方块画出来；合成一条 else-if 链不再漏。
  function drawPart(pt) {
    const life = Math.max(0, pt.life / pt.maxlife);
    // 第102轮：浅宣纸上把「环形 / 放射」这类跟着人走的持续特效退到纸后（去彩、降 alpha），
    // 命中 / 暴击 / 拾取等一次性反馈不受影响；深底图 / 鎏金皮完全不变。
    // hard:true = 一次性命中反馈（弹反的冲击波），不进浅宣纸的降彩队列
    const softRingFx = SC3_SOFT_RING && !pt.hard && (pt.ring || pt.ray);
    const kFx = softRingFx ? 0.26 : 1;
    const inkFx = 'rgba(74,70,60,0.8)';
    // 粒子半径一律不许为负：收缩/外扩类特效算过头就会喂给 arc 一个负数，直接抛错
    if (pt.r < 0) pt.r = 0;
    if (pt.maxr < 0) pt.maxr = 0;
    if (pt.rad < 0) pt.rad = 0;
    if (pt.len < 0) pt.len = 0;

    if (pt.ring) {
      // 半径可能是负的（收缩类特效算出来 -16 这种），arc 会直接抛错，钳一下
      const t = 1 - life; const r = Math.max(0, U.lerp(pt.r, pt.maxr, t));
      // ally:随行之人的技能圈。原本是一整圈实色正圆套在自己人身上 ——
      // 跟「选中了这只单位」的 UI 圈几乎一样，最出戏。改成断续淡墨：还是那个范围，
      // 但读起来像地上化开的一道笔痕，不像给你的人加了个框。
      // 段长 18、间距 22：短划线太密会重新连成一圈，反而更像选中框。
      // 第120轮再淡 80%（0.28 → 0.056）：Jerry 仍读得出「有人被圈住了」。
      // 淡到这个程度只在盯着看时有一道笔痕，余光里随行的功法范围就该是空气。
      ctx.save();
      if (pt.ally) ctx.setLineDash([18, 22]);
      ctx.strokeStyle = softRingFx ? inkFx : pt.color;
      ctx.lineWidth = (pt.lw || 4) * life + 1;
      // 第121轮再淡一半：0.056 → 0.028，淡到只有极刻意去找才看得见笔痕。
      ctx.globalAlpha = life * kFx * (pt.ally ? 0.028 : 1);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, 6.28); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }
    if (pt.bolt) { drawBolt(pt); return; }
    if (pt.ray) {
      ctx.globalAlpha = life * 0.9 * kFx * (pt.fxDim || 1); ctx.strokeStyle = softRingFx ? inkFx : pt.color; ctx.lineWidth = 3 * life + 1;
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + Math.cos(pt.ang) * pt.len, pt.y + Math.sin(pt.ang) * pt.len);
      ctx.stroke(); ctx.globalAlpha = 1; return;
    }
    if (pt.slash) {
      // 弯月：前 31% 张开，之后一边变细一边淡。三层叠出「外焰 / 刃 / 白芯」。
      const t = 1 - life;
      const open = pt.arc * Math.min(1, t * 3.2);
      const fd = t < 0.45 ? 1 : Math.max(0, 1 - (t - 0.45) / 0.55);
      const a0 = pt.ang - open / 2, a1 = pt.ang + open / 2;
      const r = Math.max(0, pt.rad * (0.82 + t * 0.32));   // 弯月的半径也要钳，负数会让 arc 抛错
      ctx.save(); ctx.lineCap = 'round';
      const dim = pt.fxDim || 1;   // 随行之人的特效整体压淡；主角自己没有这个字段，dim=1 原样
      ctx.globalAlpha = fd * 0.30 * dim; ctx.strokeStyle = pt.color; ctx.lineWidth = 9 * fd + 2;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r, a0, a1); ctx.stroke();
      ctx.globalAlpha = fd * 0.85 * dim; ctx.lineWidth = 3.4 * fd + 0.8;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r, a0, a1); ctx.stroke();
      ctx.globalAlpha = fd * dim; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4 * fd + 0.4;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r, a0, a1); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }
    if (pt.rune) {
      // 贴地的环：按 0.42 压扁才是「画在地上」，不压就成了立着的铁圈
      const t = 1 - life;
      const rr = pt.r * Math.min(1, 0.35 + t * 1.6);
      const al = (t < 0.22 ? t / 0.22 : 1 - (t - 0.22) / 0.78) * (pt.ally ? 0.20 : 1);
      const rot = t * 1.5;
      ctx.save(); ctx.translate(pt.x, pt.y); ctx.scale(1, 0.42);
      ctx.globalAlpha = al * 0.10; ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(0, 0, rr, 0, 6.28); ctx.fill();
      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = al * 0.95; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, rr, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = al * 0.5; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, rr * 0.76, 0, 6.28); ctx.stroke();
      ctx.globalAlpha = al; ctx.lineWidth = 2.2;
      for (let i = 0; i < 12; i++) {
        const a = rot + i * (6.28 / 12);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rr * 0.80, Math.sin(a) * rr * 0.80);
        ctx.lineTo(Math.cos(a) * rr * 0.99, Math.sin(a) * rr * 0.99);
        ctx.stroke();
      }
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }
    if (pt.shatter) {
      const c = Sprites[pt.spr];
      if (!c) return;
      const t = 1 - life, sc = pt.sc * (1 + t * 0.18), n = pt.n;
      const tw = c.width / n, th = c.height / n, h = c.height * sc;
      ctx.save(); ctx.globalAlpha = Math.min(1, life * 1.7) * 0.95;
      for (const tl of pt.tiles) {
        // 往外飞 + 落回地面：竖直方向给一个下坠，碎片才不会一直往上飘
        const px = pt.x + tl.vx * t * 0.75;
        const py = pt.y - h / 2 + (tl.cy * th + th / 2) * sc + tl.vy * t * 0.75 + 110 * t * t;
        ctx.save();
        ctx.translate(px, py); ctx.rotate(tl.rot * t);
        if (pt.flip) ctx.scale(-1, 1);
        ctx.drawImage(c, tl.cx * tw, tl.cy * th, tw, th,
          -tw * sc / 2, -th * sc / 2, tw * sc, th * sc);
        ctx.restore();
      }
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }
    if (pt.spark) {
      // 细长火花：尾巴永远朝速度的反面拖，速度被重力改向时尾巴也跟着往下垂
      const m = Math.hypot(pt.vx, pt.vy) || 1;
      const len = pt.len * (0.35 + life * 0.65);
      ctx.globalAlpha = life * (pt.fxDim || 1); ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.w * (0.5 + life * 0.5); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx / m * len, pt.y - pt.vy / m * len);
      ctx.stroke(); ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
      return;
    }
    if (pt.web) {
      // 雷网：落点处一圈交错的金白电网，魔道身上网更密更亮
      const a = Math.max(0, pt.life / pt.maxlife) * (pt.ally ? 0.20 : 1);
      ctx.globalAlpha = a; ctx.strokeStyle = pt.color; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      const seg = 5;
      ctx.beginPath();
      for (let s = 0; s <= seg; s++) {
        const ang = U.lerp(pt.a0, pt.a1, s / seg);
        const rr = pt.rad * (0.7 + 0.3 * Math.sin(pt.seed + s * 1.7));
        const px = pt.x + Math.cos(ang) * rr, py = pt.y + Math.sin(ang) * rr;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke(); ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
      return;
    }
    // 兜底：普通方块粒子
    ctx.globalAlpha = life; ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.globalAlpha = 1;
  }
  // 替代胜利条件的地面目标：阵心 / 三处符位 / 丹炉 / 法则光团。
  // 以前只有 banner 在念「守住阵心」，玩家其实看不见阵心在哪。这一层只画目标，不碰任何判定。
  // 全用 arc + fill，不建 gradient —— 热路径每帧新建渐变是这一版最忌讳的开销。
  function drawModeGoal() {
    const mr = G.modeRun; if (!mr) return;
    const tm = G.time || 0;
    ctx.save();
    if (mr.kind === 'hold' && mr.radius > 0) {
      ctx.globalAlpha = 0.13; ctx.fillStyle = '#e2c678';
      ctx.beginPath(); ctx.arc(mr.cx, mr.cy, mr.radius, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(226,198,120,0.9)'; ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]); ctx.lineDashOffset = -tm * 22;
      ctx.beginPath(); ctx.arc(mr.cx, mr.cy, mr.radius, 0, 6.28); ctx.stroke();
      ctx.setLineDash([]);
    } else if (mr.kind === 'seal' && mr.pts) {
      // 三处符位是这一关唯一的操作目标，必须一眼看得见：当前那处用朱砂（纸底上最跳），
      // 已钉的转苔绿，未到的压暗 —— 只靠一圈金线在浅宣纸上几乎看不出来。
      for (let i = 0; i < mr.pts.length; i++) {
        const pt = mr.pts[i], cur = (!pt.done && i === mr.cur);
        const k = pt.done ? 1 : (cur ? Math.min(1, mr.k / mr.nodeSec) : 0);
        ctx.globalAlpha = pt.done ? 0.10 : cur ? 0.13 : 0.07;
        ctx.fillStyle = pt.done ? '#8ea882' : cur ? '#c45640' : '#9a8250';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, mr.nodeR, 0, 6.28); ctx.fill();
        ctx.globalAlpha = pt.done ? 0.8 : cur ? 0.95 : 0.7;
        ctx.strokeStyle = pt.done ? 'rgba(110,140,95,0.9)' : cur ? 'rgba(176,64,46,0.95)' : 'rgba(126,96,58,0.85)';
        ctx.lineWidth = cur ? 2.6 : 1.6;
        ctx.setLineDash(cur ? [9, 7] : []); ctx.lineDashOffset = cur ? -tm * 26 : 0;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, mr.nodeR, 0, 6.28); ctx.stroke();
        ctx.setLineDash([]);
        // 钉链进度：一道弧从圈边往里收，收满即这一处钉住
        if (k > 0 && !pt.done) {
          ctx.globalAlpha = 0.75; ctx.strokeStyle = 'rgba(176,64,46,0.9)'; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, mr.nodeR * (1 - k) + 5, -1.57, -1.57 + 6.28 * k); ctx.stroke();
        }
        // 穴位名：不给字，玩家只知道「有个圈」，不知道圈的是膻中还是百汇
        ctx.globalAlpha = pt.done ? 0.75 : cur ? 0.95 : 0.8;
        ctx.fillStyle = pt.done ? '#5c6e52' : cur ? '#a13c28' : '#7a6440';
        ctx.font = 'bold 14px "Songti SC","STSong","SimSun",serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(pt.done ? pt.name + ' · 已钉' : pt.name, pt.x, pt.y - mr.nodeR - 9);
      }
    } else if (mr.kind === 'forge') {
      const hp = Math.max(0, mr.objHp) / (mr.objMax || 100);
      ctx.globalAlpha = 0.10 + 0.10 * hp;
      ctx.fillStyle = hp > 0.5 ? '#a8e2ff' : '#ff9a72';
      ctx.beginPath(); ctx.arc(mr.cx, mr.cy, mr.objR * 1.45, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.6; ctx.strokeStyle = 'rgba(120,170,200,0.8)'; ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]); ctx.lineDashOffset = -tm * 18;
      ctx.beginPath(); ctx.arc(mr.cx, mr.cy, mr.radius, 0, 6.28); ctx.stroke();
      ctx.setLineDash([]);
      // 炉体耐久：一圈弧随血量缩短，破了就整圈发红
      ctx.globalAlpha = 0.95; ctx.strokeStyle = mr.broke ? 'rgba(200,80,60,0.95)'
        : (hp > 0.5 ? 'rgba(84,150,190,0.95)' : 'rgba(196,110,50,0.95)');
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(mr.cx, mr.cy, mr.objR, -1.57, -1.57 + 6.28 * Math.max(0.02, hp)); ctx.stroke();
      ctx.globalAlpha = 0.85; ctx.fillStyle = mr.broke ? '#a13c28' : '#3f667e';
      ctx.font = 'bold 14px "Songti SC","STSong","SimSun",serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(mr.broke ? '炉裂 · 强撑' : '炉盖 · ' + Math.round(hp * 100) + '%', mr.cx, mr.cy - mr.radius - 9);
    } else if (mr.kind === 'merge' && mr.orbs) {
      for (let i = 0; i < mr.orbs.length; i++) {
        const o = mr.orbs[i]; if (o.got) continue;
        const pu = 0.72 + 0.28 * Math.sin(tm * 2.4 + i * 1.7);
        ctx.globalAlpha = 0.22 * pu; ctx.fillStyle = '#f0c86a';
        ctx.beginPath(); ctx.arc(o.x, o.y, 34 * pu, 0, 6.28); ctx.fill();
        ctx.globalAlpha = 0.95; ctx.fillStyle = 'rgba(255,250,225,0.98)';
        ctx.beginPath(); ctx.arc(o.x, o.y, 8, 0, 6.28); ctx.fill();
        ctx.globalAlpha = 0.75; ctx.strokeStyle = 'rgba(196,140,52,0.85)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(o.x, o.y, 20 + 4 * pu, 0, 6.28); ctx.stroke();
      }
    }
    ctx.restore();
  }
  let _drawEnemies = [];   // 性能优化：敌人绘制排序复用，避免每帧 slice 分配（零视觉变化）
  function render() {
    let sx = 0, sy = 0;
    if (G.shake > 0 && shakeOn()) { sx = U.rand(-G.shake, G.shake); sy = U.rand(-G.shake, G.shake); }
    ctx.setTransform(PR, 0, 0, PR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sc3 = ensureScenery3();   // 带缓存；下方贴地层与地标绘制复用同一份，不重复烘焙
    // 第102轮：浅纸作用域一处定，CSS HUD / 神念圈 / 冰域 / 常驻法阵全部复用，避免各处口径打架
    SC3_SOFT_RING = !!(sc3.on && save && save.skin === 'guigu');
    // 只在「收录图 + 水墨皮」的浅宣纸上挂 body.sc3-paper；深底 153 张 / 鎏金皮不挂。
    // 状态翻转时才动一次 DOM，热路径不产生布局抖动。
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      if (SC3_SOFT_RING !== SC3_UI_FLAG) { SC3_UI_FLAG = SC3_SOFT_RING; document.body.classList.toggle('sc3-paper', SC3_SOFT_RING); }
    }
    if (grassPat) { ctx.fillStyle = grassPat; ctx.fillRect(0, 0, W, H); }
    else {
      const m = G.map;
      const fill = (save && save.skin === 'guigu' && m && m.inkBg) ? m.inkBg.base : (skinBg(m && m.bg).base || '#36532f');
      ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H);
    }
    // 第101轮 纸性统一：仅原生深底的收录图补铺一层浅宣纸（每帧 +1 fillRect）。
    // 铺在 parallax 之前，远山 / 暗角照常叠在纸上，与标杆 qixuan 完全同序。
    // 未收录 153 张 sc3.on=false，这一行完全不执行，逐字节不变。
    if (sc3.on && sc3.paperPat) { ctx.fillStyle = sc3.paperPat; ctx.fillRect(0, 0, W, H); }
    // 一角构图：四角淡墨/暗角 + 中央留白（框景锁屏幕边），远/中/近三层随相机横移，地面加 1:1 世界肌理
    const px = parallaxLayers();
    // 剧情接战底图：qixuan / houshan / mishi 用 StoryStage 烘焙的同一张剧情布景。
    // 命中时跳过三层视差，只留 frame（暗角/画框）—— 每帧一次 blit，比原生背景还便宜。
    const _bd = (!NO_STORY_BG && STORY_BG_MAPS[G.mapId] && window.StoryStage && window.StoryStage.battleBackdrop)
      ? window.StoryStage.battleBackdrop(G.mapId, W, H) : null;
    // 剧情安全地界：炼气期仍把小范围遭遇夹在剧情布景里；筑基后不再硬夹，
    // 从安全地界往外走会直接御空起飞，界外让原生地图从羽化边上接出去。
    let storyBg = false;
    if (_bd) {
      const pad = (_bd.pad || 24) + 20;
      const bx0 = _bd.x + pad, bx1 = _bd.x + _bd.w - pad;
      const by0 = _bd.y + pad, by1 = _bd.y + _bd.h - pad;
      const sx0 = bx0 + 56, sx1 = bx1 - 56, sy0 = by0 + 56, sy1 = by1 - 56;
      const p0 = G.player;
      const inSafe = !!(p0 && p0.x >= sx0 && p0.x <= sx1 && p0.y >= sy0 && p0.y <= sy1);
      if (inSafe) G.flyArmed = true;
      if (flightUnlocked() && G.flyArmed && !inSafe && !G.flyOn) {
        G.flyOn = true; G.flyArmed = false;
        if (p0) spawnText(p0.x, p0.y - 46, flightKind() === 'aura' ? '灵气御空' : '御剑飞行', '#9fe8ff', 13);
      }
      storyBg = !G.flyOn && (inSafe || !flightUnlocked());
      if (!flightUnlocked() || (!G.flyOn && inSafe)) {
        if (p0) {
          p0.x = Math.max(sx0, Math.min(sx1, p0.x));
          p0.y = Math.max(sy0, Math.min(sy1, p0.y));
        }
        G.cam.x = Math.max(bx0, Math.min(bx1 - W, G.cam.x));
        G.cam.y = Math.max(by0, Math.min(by1 - H, G.cam.y));
      }
    }
    if (px) {
      if (!storyBg) {
        const drawLayer = (layer, f) => { const offX = ((G.cam.x * f) % W + W) % W; for (let xx = -offX; xx < W; xx += W) ctx.drawImage(layer, xx, 0); };
        drawLayer(px.far, 0.18);
        drawLayer(px.mid, 0.45);
        drawLayer(px.near, 0.8);
      }
      ctx.drawImage(px.frame, 0, 0);
    }
    // 第102轮 逐图幽暗：仅 xuechi / heisha 带 mood。铺在视差之后、贴地/装饰/角色之前，
    // 于是远山与暗角一起被压成夜色，而主景与角色仍在罩之上保持清晰（每帧 +1 drawImage）。
    if (sc3.on && sc3.moodTile) { ctx.drawImage(sc3.moodTile, 0, 0); SC3_MOOD_DRAWS++; }
    // 剧情同色：屏幕空间压一层场调，不压角色/特效。必须放在 translate 之前 ——
    // 放进世界层会只盖住 cam 起点那一块，屏幕上出现一条齐整的竖缝。
    const _grade = BATTLE_GRADE[G.mapId];
    if (_grade && !_bd) { ctx.fillStyle = 'rgba(' + _grade + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.save();
    ctx.translate(-G.cam.x + sx, -G.cam.y + sy);
    if (!storyBg && px && px.grain) { ctx.fillStyle = px.grain; ctx.fillRect(G.cam.x, G.cam.y, W, H); }
    // 批次3 P1-4：贴地明度块，离屏烘焙一次 → 每帧仅 1 次 fillRect（世界坐标锚定，随相机 1:1 走）。
    // 与 px.grain 同款 createPattern，纯视觉，不进 G.zones / G.hazards。
    // sc3 已在纸底阶段取得并复用（ensureScenery3 带缓存，热路径只是一次字符串比较）
    if (!storyBg && sc3.on && sc3.terrainPat) { ctx.fillStyle = sc3.terrainPat; ctx.fillRect(G.cam.x, G.cam.y, W, H); }
    // 剧情图接战（battleScenery）：教学战等「剧情演完紧接着战斗」的图，
    // 战斗沿用剧情动画里的同一片布景 —— zones 画进主画布世界层，敌人与主角都压在布景之上。
    // 按原著定大小：小范围遭遇（如七玄门山道山兽）就留在剧情小地图里，不另起大战场。
    if (!_bd && G.trial && window.StoryStage && window.StoryStage.drawBattleScene) {
      window.StoryStage.drawBattleScene(ctx, G.mapId, W, H);
    }

    // 性能优化·视口裁剪：相机视野矩形（含安全边距）。屏外实体不绘制 —— 纯渲染优化，零视觉变化。
    // 注意：PR 只改画布像素密度，逻辑视口始终是 W×H。这里曾写成 W/PR，PR>1 时会把右半边
    // 屏外实体误判成屏外直接剔掉（1 倍渲染时看不出来，试点 2 倍才暴露）。
    const _vw = W, _vh = H;
    const _bx0 = G.cam.x - 72,  _bx1 = G.cam.x + _vw + 72;   // 子弹 / 灵宠弹
    const _by0 = G.cam.y - 72,  _by1 = G.cam.y + _vh + 72;
    const _ex0 = G.cam.x - 96,  _ex1 = G.cam.x + _vw + 96;   // 敌人
    const _ey0 = G.cam.y - 96,  _ey1 = G.cam.y + _vh + 96;
    const _zx0 = G.cam.x - 360, _zx1 = G.cam.x + _vw + 360;  // 预警圈 / 持续区（Boss 冲击波半径大）
    const _zy0 = G.cam.y - 360, _zy1 = G.cam.y + _vh + 360;

    if (!storyBg) drawDecor();
    // P1-2 地标：画在装饰之上、地面特效之下（满屏特效也不会盖住），明度 0.55，不参与碰撞
    if (!storyBg && sc3.on) sc3DrawLandmarks(sc3);
    // 剧情底图盖住安全区：炼气期整场都在图内；筑基后飞出去时，原生地图从羽化边外接上。
    if (_bd) {
      const bx = G.cam.x - _bd.x, by = G.cam.y - _bd.y;
      const bw = Math.min(W, _bd.w - bx), bh = Math.min(H, _bd.h - by);
      if (bw > 0 && bh > 0) {
        ctx.drawImage(_bd.cv,
          bx * _bd.scale, by * _bd.scale, bw * _bd.scale, bh * _bd.scale,
          G.cam.x, G.cam.y, bw, bh);
      }
    }
    // 地面特效先铺：符文环是画在地上的，等角色都画完再画就成呼啦圈了
    for (const pt of G.parts) if (pt.rune && !G.storyClean) drawPart(pt);
    // 剧情层播放时地上不留战斗残留：灵石、灵草、掉落物都是「这一局」的痕迹，
    // 摆在小人剧情里会像满地垃圾（houshan 那团青光最扎眼）。
    if (!G.storyClean) {
      for (const g of G.gems) { if (g.kind === 'stone') drawStone(g); else drawSpr('gem', g.x, g.y, 1.6, false); }
      for (const h of G.herbs) drawSpr('herb', h.x, h.y, 1.6, false);
      for (const l of G.loot) drawLoot(l);
    }
    // 地面持续区先铺（贴地），预警圈与弹体压在上面
    for (const z of G.zones) { if (z.x < _zx0 || z.x > _zx1 || z.y < _zy0 || z.y > _zy1) continue; drawZone(z); }
    for (const h of G.hazards) drawHazardGround(h);
    drawModeGoal();   // 阵心 / 符位 / 丹炉 / 法则光团：地面目标，贴在特效层之下
    // Boss 出招预警：地上圈随前摇收拢、颜色由暗转亮 —— 给玩家那半秒反应
    for (const t of G.tells) {
      if (t.x < _zx0 || t.x > _zx1 || t.y < _zy0 || t.y > _zy1) continue;
      const k = Math.max(0, Math.min(1, t.t / t.dur));      // 1 → 0
      const _dangerT = (t.col === 'red' || t.col === 'black');
      if (_dangerT) {
        // 对决：红 / 黑圈 —— 粗环呼吸 + 中心准星；颜色一眼与白 / 蓝预警分开
        const rc = t.col === 'black' ? '#b878ff' : '#ff3524';
        const rr = Math.max(6, t.r * (0.55 + 0.45 * (1 - k)));
        const pulse = 0.5 + 0.5 * Math.sin((G.time || 0) * 24);
        ctx.save();
        ctx.globalAlpha = 0.20 + 0.26 * (1 - k);
        ctx.fillStyle = rc;
        ctx.beginPath(); ctx.arc(t.x, t.y, rr, 0, 6.28); ctx.fill();
        ctx.globalAlpha = 0.72 + 0.26 * (1 - k);
        ctx.strokeStyle = rc; ctx.lineWidth = 4 + pulse * 2.4;
        ctx.beginPath(); ctx.arc(t.x, t.y, rr, 0, 6.28); ctx.stroke();
        ctx.globalAlpha = 0.50;
        ctx.strokeStyle = '#ffe0d8'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(4, rr * 0.34), 0, 6.28); ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.globalAlpha = 0.20 + 0.45 * (1 - k);
      ctx.strokeStyle = t.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(6, t.r * (0.35 + 0.65 * (1 - k))), 0, 6.28); ctx.stroke();
      ctx.globalAlpha = 0.10 + 0.16 * (1 - k);
      ctx.fillStyle = t.color;
      ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(6, t.r * (0.35 + 0.65 * (1 - k))), 0, 6.28); ctx.fill();
      ctx.restore();
    }
    for (const b of G.ebullets) { if (b.x < _bx0 || b.x > _bx1 || b.y < _by0 || b.y > _by1) continue; drawEBullet(b); }

    const es = _drawEnemies; es.length = 0;
    for (const e of G.enemies) es.push(e);
    es.sort((a, b) => a.y - b.y);
    for (const e of es) { if (e.x < _ex0 || e.x > _ex1 || e.y < _ey0 || e.y > _ey1) continue; drawEnemy(e); }
    drawAimMark();
    if (G.boss) {
      const b = G.boss;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + b.r * 0.9, b.r * 0.9, b.r * 0.4, 0, 0, 6.28); ctx.fill();
      const gg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 2.8);
      gg.addColorStop(0, 'rgba(255,150,110,0.20)'); gg.addColorStop(1, 'rgba(255,150,110,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.8, 0, 6.28); ctx.fill();
      const btf = enemyTf(b);
      drawSpr(b.spr, b.x, b.y, b.scale, b._flip, btf);
      if (b.hitFlash > 0) {
        blitSpr(whiteSpriteOf(pickSpr(b.spr, btf)), b.x, b.y, b.scale, b._flip, btf, Math.min(0.9, b.hitFlash * 3));
      }
      // 二阶段血气环绕
      if (b.phase2) {
        const pulse = Math.sin(b.t * 6) * 3;
        ctx.strokeStyle = 'rgba(255,50,50,0.55)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 10 + pulse, 0, 6.28); ctx.stroke();
        ctx.fillStyle = 'rgba(255,40,40,0.16)';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 6 + pulse, 0, 6.28); ctx.fill();
      }
      // 二阶段演出：三重冲击波
      if (b.phaseT > 0) {
        const prog = 1 - b.phaseT / 1.5;
        for (let k = 0; k < 3; k++) {
          const tt = U.clamp(prog + k * 0.16, 0, 1);
          const r = 20 + tt * 280;
          ctx.strokeStyle = 'rgba(255,60,60,' + ((1 - tt) * 0.9) + ')';
          ctx.lineWidth = 7 * (1 - tt) + 1;
          ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.28); ctx.stroke();
        }
      }
      // 冲撞方向预告：由粗到细、由亮到暗的一段轨道。
      // 原来是一条等宽 5px、200px 的硬直线 —— 看着像 UI 占位符，不像"要冲过来"。
      // 而且只对 kind==='beast' 画，人形 Boss 冲撞时完全没有提示。
      if (b.dashing > 0) {
        const L = 200, ca = Math.cos(b.dashAng), sa = Math.sin(b.dashAng), seg = 9;
        ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#ff5a3c';
        for (let i = 0; i < seg; i++) {
          const t0 = i / seg, t1 = (i + 1) / seg;
          ctx.globalAlpha = 0.60 * (1 - t0) * (1 - t0);
          ctx.lineWidth = 6.5 * (1 - t0 * 0.80);
          ctx.beginPath();
          ctx.moveTo(b.x + ca * L * t0, b.y + sa * L * t0);
          ctx.lineTo(b.x + ca * L * t1, b.y + sa * L * t1);
          ctx.stroke();
        }
        ctx.restore(); ctx.globalAlpha = 1;
      }
    }

    // 灵宠：第118轮起在可视范围内自己找怪打，不再贴着韩立
    if (G.pet && save.pet) {
      const pd = petDef();
      if (pd && pd.spr && Sprites[pd.spr]) {
        const pt = G.pet;
        if (pt.dead) {
          // 殒落：只留一枚淡墨「殒」印。用户明确不显血条。
          drawAllyName('殒', pt.x, pt.y - 14, 10, 'rgba(143,47,36,0.42)');
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(pt.x, pt.y + 9, 7, 3, 0, 0, 6.28); ctx.fill();
          // 第119轮：侧身让的那一瞬，从旧位置拖一缕淡墨到新位置，起点落一枚朱砂小印。
          // 直接 ctx 画、不走 G.parts，所以不会被 SC3_SOFT_RING 压成灰环；0.32 秒内淡出。
          if (pt.dodgeFx > 0 && pt.dodgeFrom) {
            const dk = pt.dodgeFx / 0.32, d = pt.dodgePrev || { x: 0, y: 1 };
            // 尾迹按闪避方向固定拖 17px：起步那一帧才 2px 位移，画「起点→当前」会看不见
            ctx.strokeStyle = 'rgba(86,82,74,' + (0.40 * dk) + ')';
            ctx.lineWidth = 3.4 * dk + 0.6; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(pt.x - d.x * 17 * dk, pt.y - d.y * 17 * dk);
            ctx.lineTo(pt.x, pt.y); ctx.stroke(); ctx.lineCap = 'butt';
            ctx.strokeStyle = 'rgba(143,47,36,' + (0.48 * dk) + ')'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(pt.dodgeFrom.x, pt.dodgeFrom.y, 8, 0, 6.28); ctx.stroke();
          }
          // 护体罩：实拍里浅纸底上单描一圈太淡，补一层极淡朱砂晕 + 外圈细印边，随 guardT 淡出
          if (pt.guardT > 0) {
            const gk = Math.min(1, pt.guardT / ALLY_GUARD_DUR);
            ctx.fillStyle = 'rgba(143,47,36,' + (0.004 + 0.006 * gk) + ')';
            ctx.beginPath(); ctx.arc(pt.x, pt.y - 2, 22, 0, 6.28); ctx.fill();
            ctx.strokeStyle = 'rgba(143,47,36,' + (0.035 + 0.035 * gk) + ')';
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(pt.x, pt.y - 2, 22, 0, 6.28); ctx.stroke();
            ctx.strokeStyle = 'rgba(143,47,36,' + (0.015 + 0.02 * gk) + ')';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(pt.x, pt.y - 2, 27, 0, 6.28); ctx.stroke();
          }
          // 跑起来走手绘帧，站着待机帧 —— 上下颠由 tf 出，不再另加 bob（会弹两次）
          // 第117轮：本命绝学出手那 0.28 秒走主角同款「含胸→探臂→收势」曲线；
          // 第118轮：翻面改看自己的 dir，不再跟着韩立一起翻。
          const ptf = pt.skCast > 0
            ? tfStrike(ALLY_CAST_T - pt.skCast, pt.dir || 1)
            : pt.moving ? tfRun(pt.x, pt.y, pt.gait || 0, 1, pd.spr)
              : tfIdle(pt.x, pt.y, pt.bob || 0, pd.spr);
          drawSpr(pd.spr, pt.x, pt.y, pd.scale || 1.3, (pt.dir || 1) < 0, ptf);
          if (pt.hurtFlash > 0) {
            // 受击只描一圈红边，不碰主角的屏震 / 闪白 / 连斩
            const k = Math.min(1, pt.hurtFlash / 0.2);
            ctx.strokeStyle = 'rgba(255,86,86,' + (0.02 + k * 0.035) + ')';
            ctx.lineWidth = 1.2 + k * 1.4;
            ctx.beginPath(); ctx.arc(pt.x, pt.y, 12 + (1 - k) * 5, 0, 6.28); ctx.stroke();
          }
          // 第120轮：名字整个隐去。Jerry 说名字一出来就像单位标签，随行的人 / 灵宠
          // 该靠动作与站位认，不靠脚下一行字。函数只留给殒落时的状态提示。
        }
      }
    }

    // 召唤灵宠（顿悟 E 类）：另一侧，半透明一点，看得出是灵体
    if (G.summon) {
      const s = G.summon;
      const alpha = s.t > s.max - 3 ? Math.max(0.15, (s.max - s.t) / 3) : 1;   // 最后三秒渐隐
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 9, 7, 3, 0, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.85 * alpha;
      if (Sprites[s.spr]) drawSpr(s.spr, s.x, s.y, s.scale, G.player && G.player.dir < 0, tfIdle(s.x, s.y, s.bob || 0, s.spr));
      ctx.globalAlpha = 1;
    }

    // 身外化身：和本体一个样，略淡，看得出是分出来的
    if (G.avatar) {
      const a = G.avatar;
      ctx.fillStyle = 'rgba(0,0,0,0.20)'; ctx.beginPath(); ctx.ellipse(a.x, a.y + 9, 7, 3, 0, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 0.8;
      if (Sprites[a.spr]) drawSpr(a.spr, a.x, a.y, a.scale, G.player && G.player.dir < 0, tfIdle(a.x, a.y, a.bob || 0, a.spr));
      ctx.globalAlpha = 1;
    }

    // 同伴：第118轮起同样自己找怪打，画个名牌好认
    if (G.mate && save.mate) {
      const md = mateDef();
      if (md && md.spr && Sprites[md.spr]) {
        const mt = G.mate;
        if (mt.dead) {
          drawAllyName('殒', mt.x, mt.y - 14, 10, 'rgba(143,47,36,0.42)');
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(mt.x, mt.y + 10, 8, 3.5, 0, 0, 6.28); ctx.fill();
          // 第119轮：同伴同款侧身拖影
          if (mt.dodgeFx > 0 && mt.dodgeFrom) {
            const dk = mt.dodgeFx / 0.32, d = mt.dodgePrev || { x: 0, y: 1 };
            ctx.strokeStyle = 'rgba(86,82,74,' + (0.40 * dk) + ')';
            ctx.lineWidth = 3.4 * dk + 0.6; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(mt.x - d.x * 17 * dk, mt.y - d.y * 17 * dk);
            ctx.lineTo(mt.x, mt.y); ctx.stroke(); ctx.lineCap = 'butt';
            ctx.strokeStyle = 'rgba(143,47,36,' + (0.48 * dk) + ')'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(mt.dodgeFrom.x, mt.dodgeFrom.y, 8, 0, 6.28); ctx.stroke();
          }
          if (mt.guardT > 0) {
            const gk = Math.min(1, mt.guardT / ALLY_GUARD_DUR);
            ctx.fillStyle = 'rgba(143,47,36,' + (0.004 + 0.006 * gk) + ')';
            ctx.beginPath(); ctx.arc(mt.x, mt.y - 2, 24, 0, 6.28); ctx.fill();
            ctx.strokeStyle = 'rgba(143,47,36,' + (0.035 + 0.035 * gk) + ')';
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(mt.x, mt.y - 2, 24, 0, 6.28); ctx.stroke();
            ctx.strokeStyle = 'rgba(143,47,36,' + (0.015 + 0.02 * gk) + ')';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(mt.x, mt.y - 2, 29, 0, 6.28); ctx.stroke();
          }
          // 第117轮：同伴和灵宠共用同一套起手动作曲线
          const mtf = mt.skCast > 0
            ? tfStrike(ALLY_CAST_T - mt.skCast, mt.dir || 1)
            : mt.moving ? tfRun(mt.x, mt.y, mt.gait || 0, 1, md.spr)
              : tfIdle(mt.x, mt.y, mt.bob || 0, md.spr);
          drawSpr(md.spr, mt.x, mt.y, md.scale || 1.5, (mt.dir || 1) < 0, mtf);
          if (mt.hurtFlash > 0) {
            const k = Math.min(1, mt.hurtFlash / 0.2);
            ctx.strokeStyle = 'rgba(255,86,86,' + (0.02 + k * 0.035) + ')';
            ctx.lineWidth = 1.2 + k * 1.4;
            ctx.beginPath(); ctx.arc(mt.x, mt.y, 13 + (1 - k) * 5, 0, 6.28); ctx.stroke();
          }
          // 第120轮：同伴名字整个隐去。名字一出现在脚下就像游戏单位标签，
          // 随行之人该靠动作与站位认，不靠一行字。
        }
      }
    }

    for (const npc of G.npcs) drawNpc(npc);

    const p = G.player;
    if (p) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 9, 4, 0, 0, 6.28); ctx.fill();
      // 第122轮：韩立侧身让的那一瞬，同款淡墨尾迹 + 朱砂小印（与灵宠/同伴一致）
      if (p.dodgeFx > 0 && p.dodgeFrom) {
        const dk = p.dodgeFx / 0.32, d = p.dodgePrev || { x: 0, y: 1 };
        ctx.strokeStyle = 'rgba(86,82,74,' + (0.40 * dk) + ')';
        ctx.lineWidth = 3.4 * dk + 0.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x - d.x * 17 * dk, p.y - d.y * 17 * dk);
        ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.strokeStyle = 'rgba(143,47,36,' + (0.48 * dk) + ')'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(p.dodgeFrom.x, p.dodgeFrom.y, 8, 0, 6.28); ctx.stroke();
      }
      // 室内剧情（StoryStage 场调）时主角改由剧情层绘制：那一层的地面是实色的，
      // 主画布画的主角会被整块盖住，只剩一个淡影。
      let heroY = p.y;
      if (G.flyOn) heroY -= drawFlyFx(p);   // 御空：先画地面淡影/飞剑，再把人物抬起来
      if (!G.hideHero) drawSpr('hanli', p.x, heroY, 1.7, p.dir < 0, playerTf(p));
      if (p.hurtFlash > 0) {
        // 受击提示只描一圈红边，不糊一层红饼：打起来最需要看清的就是自己站在哪，
        // 一层不透明红圆盖上去，人是被提示了，但位置也看不见了。
        const k = Math.min(1, p.hurtFlash / 0.2);
        ctx.strokeStyle = 'rgba(255,86,86,' + (0.20 + k * 0.34) + ')';
        ctx.lineWidth = 1.4 + k * 1.8;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.45 + (1 - k) * 7, 0, 6.28); ctx.stroke();
        ctx.globalAlpha = 0.10 * k; ctx.fillStyle = '#ff4646';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.5, 0, 6.28); ctx.fill();
        ctx.globalAlpha = 1;
      }
      // 神念拾取圈：进图头 1.2 秒露一下，让玩家看见驱物术的拾取范围到哪
      // 拾取本身每帧都在生效，圈只是提示，不常驻 —— 常驻会跟受击红边、境界光环打架
      // 第102轮 UI 柔化：浅宣纸上这枚 r≈267 的青蓝亮圈是整屏最出戏的「几何圆」，
      //   退成断续淡墨笔线（无彩、低 alpha、去实心蓝盘）；深底图 / 鎏金皮保持原提示强度，
      //   免得深色场上反而读不出范围。ctx.save/restore 保证 setLineDash 不外泄。
      const softRing = SC3_SOFT_RING;
      if (G.pickPulseAt != null && G.time - G.pickPulseAt < 1.3) {
        const k = 1 - (G.time - G.pickPulseAt) / 1.3;
        const rr = pickupR();
        ctx.save();
        if (softRing) ctx.setLineDash([9, 11]);
        ctx.strokeStyle = softRing ? 'rgba(74,70,60,' + (0.10 * k).toFixed(3) + ')' : 'rgba(140,220,255,' + (0.28 * k) + ')';
        ctx.lineWidth = softRing ? 1 : 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.28); ctx.stroke();
        ctx.fillStyle = softRing ? 'rgba(74,70,60,' + (0.016 * k).toFixed(3) + ')' : 'rgba(140,220,255,' + (0.06 * k) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.28); ctx.fill();
        ctx.restore();
      }
      // 境界光环：层数越高越亮（浅纸上同款退成淡墨细环）
      if (G.realmIdx > 1) {
        const pw = softRing ? Math.min(0.16, 0.015 * G.realmIdx) : Math.min(0.5, 0.05 * G.realmIdx);
        ctx.strokeStyle = softRing ? 'rgba(74,70,60,' + pw + ')' : 'rgba(255,220,120,' + pw + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 8, 0, 6.28); ctx.stroke();
      }
      // 弹反余威 · 无敌帧（20261111G）：格开之后的 0.5~2 秒刀枪不入，必须看得见 ——
      // 贴身的暖金护罩 + 一圈呼吸的细环，越接近结束越淡。
      // 浅宣纸上金线读不出来，换深棕（#8f4f2e，纸底对比 ~4:1，且不入「降彩」那一套）。
      const ivg = (G.parry && G.parry.ivGrant) || 0;
      if (ivg > 0) {
        const ik = Math.min(1, ivg / 0.5);            // 最后 0.5 秒开始淡出
        const breathe = 1 + 0.06 * Math.sin(G.time * 22);
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = softRing ? 'rgba(143,79,46,' + (0.50 * ik).toFixed(3) + ')' : 'rgba(255,206,112,' + (0.74 * ik).toFixed(3) + ')';
        ctx.lineWidth = softRing ? 1.6 : 2.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, (p.r + 11) * breathe, 0, 6.28); ctx.stroke();
        // 内层薄雾：只给极小的一点暖光，别糊成红/金饼盖住人物
        ctx.fillStyle = softRing ? 'rgba(143,79,46,' + (0.045 * ik).toFixed(3) + ')' : 'rgba(255,206,112,' + (0.075 * ik).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 9, 0, 6.28); ctx.fill();
        ctx.restore();
      }
    }

    // 持续型招式立起来那层：压在角色之上、粒子之下。
    // 放这个位置是为了「人从光柱里穿过去」有前后层次；再往下压会被角色挡成半截。
    for (const h of G.hazards) drawHazardBody(h);

    // 双人联机 P2：把远程队友画出来（青色光环 + 名牌区分本地金环）
    if (window.Coop) window.Coop.draw(ctx);

    // 领域先铺在地上（玄冰的寒域 / 元磁的重力场），弹道再压上去
    for (const fd of (G.fieldSlow || [])) drawField(fd);
    // 弹道：每门功法长得不一样
    for (const b of G.bullets) { if (b.x < _bx0 || b.x > _bx1 || b.y < _by0 || b.y > _by1) continue; drawBulletVfx(b, 1); }
    // 队友打出来的攻击：画出来，让你看得见他在出手（不参与命中判定）
    for (const b of G.fxBullets) { if (b.x < _bx0 || b.x > _bx1 || b.y < _by0 || b.y > _by1) continue; drawBulletVfx(b, 0.78); }
    // 环绕：玄罡的金环 / 大庚剑阵的青碧飞剑
    // 剧情层播放时整层战特效都不该出现：环绕物 / 像素特效层 / 粒子，
    // 在宣纸白底上会变成一团青色光点，把小人戏盖掉。
    if (!G.storyClean) {
      for (const o of G.orbPos) drawOrb(o);
      // pixelfx 像素特效层：角色之后、飘字之前。关掉加法光（见 fxpix.js 文件头），否则在宣纸白底上等于没画
      // 第102轮：浅纸上只把常驻领域法阵（hold）压到 0.42，一次性命中 / 暴击特效不受影响
      if (window.FX3) FX3.draw(ctx, SC3_SOFT_RING ? 0.42 : 1);
      for (const pt of G.parts) if (!pt.rune) drawPart(pt);
    }
    // 印蜕最后画：伤害数字也走 G.texts，先画它们，技能名才不会被压住读不清（第117轮实拍修正）。
    const drawOneText = (t) => {
      const kk = Math.max(0, t.life / t.maxlife);
      ctx.globalAlpha = Math.min(1, kk * (t.punch ? 1.9 : 1));
      // punch：先冲到 1.2 倍再落回 1 倍 —— 顿帧里第一个看见的就是它
      let size = t.size;
      if (t.punch) {
        const age = 1 - kk;
        size = t.size * (age < 0.16 ? 0.62 + (age / 0.16) * 0.58 : 1.20 - Math.min(0.20, (age - 0.16) * 0.7));
      }
      size = Math.max(8, Math.round(size));
      // 只在这行真的变了才重设字体：每改一次 ctx.font 都要重建字体对象，是飘字里最隐形的开销
      const f = 'bold ' + size + 'px sans-serif';
      if (ctx.font !== f) ctx.font = f;
      ctx.textAlign = 'center';
      if (t.stroke) {
        // 描边压一层暗边：大字在浅宣纸上才有「砸下去」的重量，暗皮上也不和背景糊在一起
        ctx.lineWidth = Math.max(2.5, size * 0.20); ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(24,18,12,0.62)';
        ctx.strokeText(t.text, t.x, t.y);
      }
      if (t.seal) {
        // 朱砂印蜕：方底 + 细印边 + 方角 + 纸白字，与顶栏增益小方印同一套语汇。
        // 色值照样过 inkify 拦截器，水墨皮自动归朱砂，鎏金皮也读得清。
        const w = ctx.measureText(t.text).width + 14, h = size + 10;
        ctx.fillStyle = 'rgba(143,47,36,0.90)'; ctx.fillRect(t.x - w / 2, t.y - h + 4, w, h);
        ctx.strokeStyle = 'rgba(143,47,36,0.98)'; ctx.lineWidth = 1.2;
        ctx.strokeRect(t.x - w / 2 + 0.6, t.y - h + 4.6, w - 1.2, h - 1.2);
        // 字色必须是纯灰阶：inkify 的饱和度判据 s=d/(1-|2l-1|) 会把「米白」#fff8ec
        // 算成高饱和暖色，再砍成赭石 —— 和朱砂底几乎同色，实拍里整枚印读不出字。
        // d=0 才走 s<0.22 原样放行（主角剑光的白芯也是这么写的）。
        ctx.fillStyle = '#ffffff'; ctx.fillText(t.text, t.x, t.y - 3);
      } else {
        ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    };
    for (const t of G.texts) if (!t.seal) drawOneText(t);
    for (const t of G.texts) if (t.seal) drawOneText(t);

    ctx.restore();

    // 双人联机 P2：联机状态角标（屏幕空间，永远在最上层）
    if (window.Coop) window.Coop.drawHud(ctx);
    // P6 倒地观战：自己躺着时压一层暗色，明说现在只能看
    if (G.state === 'down') drawDownVeil();

    // 屏幕外际遇：边缘小箭头指路，免得满地图乱找
    for (const npc of G.npcs) drawEncArrow(npc);

    // 屏幕血光（二阶段演出 / 受击）
    if (G.flash > 0) { ctx.fillStyle = 'rgba(255,45,45,' + Math.min(0.42, G.flash * 0.42) + ')'; ctx.fillRect(0, 0, W, H); }

    // 结算小舞台（屏幕空间，最上层）
    if (G.state === 'victory' && G.settle) drawSettleStage();
  }

  // P6 倒地观战画面：暗色压屏 + 一句话说清怎么起来
  function drawDownVeil() {
    ctx.save();
    ctx.fillStyle = 'rgba(28,8,8,0.36)'; ctx.fillRect(0, 0, W, H);
    const left = Math.max(0, Math.ceil(DOWN_AUTO - G.downT));
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#ff9a9a';
    ctx.fillText('倒 下', W / 2, H / 2 - 30);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#e8dfc8';
    ctx.fillText('队友走到身边，站一下就能把你拉起', W / 2, H / 2);
    ctx.fillStyle = '#c9b27a';
    ctx.fillText(left > 0 ? (left + ' 秒后自行起身') : '正在起身…', W / 2, H / 2 + 26);
    ctx.restore();
  }

  // ---------- HUD ----------
  function fmtTime(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  // 生涯累计时长：单局用 mm:ss，几小时的累计再那么写就成了「327:00」，读不出量级
  function fmtSpan(t) {
    t = Math.max(0, t || 0);
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
    if (h > 0) return h + ' 时 ' + m + ' 分';
    if (m > 0) return m + ' 分';
    return Math.floor(t) + ' 秒';
  }
  // 每帧都跑（主循环里 render() 之后立刻一句 updateHUD()）。所有 DOM 写入都走 hudText /
  // hudStyle / hudPct / hudClass：值没变就不碰 DOM，见文件上方「HUD 脏值缓存」那一段。
  function updateHUD() {
    const p = G.player; if (!p) return;
    updateDuelHud();   // 对决 · 红招读条时浮出「闪」圈 / 屏边泛红（非对决模式恒关）
    hudPct(elHpfill, p.hp / p.maxhp);
    // 第二条是「煞气」：攒满就顿悟。修为本身不再用 Lv 数字露脸，只显示段位
    const sst = shaSt();
    hudPct(elXpfill, sst.v / sst.need);
    // 三条旧式圆角带只报比例，不在条上写数字 —— 当前/上限留给洞府与结算。
    // 第三条：修为。p.next 是这一层的门槛（xpNeed），满了就该回洞府进阶。
    // 大境界卡门时（breakReqFor 命中）经验会被压在 next-0.5，条子就一直是满的 ——
    // 那正好，让它呼吸（.capped）就是在说「别再刷了，去进阶」。
    if (elCnfill) {
      const cap = p.next || 1;
      hudPct(elCnfill, Math.max(0, Math.min(1, (p.xp || 0) / cap)));
      const capped = (p.xp || 0) >= cap - 1;
      hudClass(elCnwrap, 'capped', capped);
      // 卡门时把「修为」二字换成还差几级到本境巅峰 —— 条子满着呼吸，却没人说为什么不能再升。
      // 只在大境界门前（等级未到 gate.lv-1）才提示；普通升层满条不说，免得每级都刷一句噪声。
      if (elCnLabel) {
        const gate = capped ? nextBreakGate(save.cultivate.level || 1) : null;
        const needLv = gate ? (gate.lv || 0) - 1 : 0;
        const left = gate && (save.cultivate.level || 1) < needLv ? needLv - (save.cultivate.level || 1) : 0;
        hudText(elCnLabel, left > 0 ? ('巅峰 ' + left + ' 级') : '修为');
      }
    }
    // 顶栏：炼气只写「炼气」；筑基起写「筑基初期 / 元婴后期 / 合体大圆满」，
    // 层数不露脸；锋芒窗口也只换色不加字。
    hudText(elLevel, curHudRealm());
    hudStyle(elLevel, 'color', (G.edgeT || 0) > 0 ? (save.skin === 'guigu' ? '#a8281e' : '#ffb066') : '');
    const sec = Math.floor(G.time);     // 显示只到秒：整秒没变就不用重新格式化
    if (sec !== _hudSec) { _hudSec = sec; hudText(elTime, fmtTime(G.time)); }
    // HUD 极简后：斩 / 袋 / 灵石 不在顶栏显示（洞府与结算里都有），元素已移除，这两行留给旧探针。
    hudText(elKills, '斩 ' + G.kills);
    if (elBag) hudText(elBag, '袋 ' + (G.runLoot ? G.runLoot.length : 0));
    if (elStones) hudText(elStones, '灵石 ' + Math.round(save.stones || 0));
    if (elMapName) {
      const d = G.diff;
      // 图名只说「这是哪儿」。难度与「境界压制」不再接文字尾巴：
      // 压制改为顶栏加 .capped（图名转暖 + 一颗朱砂点），难度只在进图前的战前提示里说。
      const pr = G.player ? pressureInfo() : null;
      hudText(elMapName, G.map ? G.map.name : '');
      hudStyle(elMapName, 'color', d && d.id !== 'easy' ? d.color : '');
      hudClass(elTopbar, 'capped', !!(pr && pr.on));
    }
    // 快捷栏只在能打的图里露面（每帧同步，不依赖进图那一刻的状态）
    if (elQuick) {
      // G.trial：开局教学战虽挂在 story 图上，但玩家正被山兽围着 —— 快捷栏要在
      const fightMap = G.map && (G.map.type === 'combat' || G.map.type === 'boss' || G.map.type === 'chase' || !!G.trial);
      hudClass(elQuick, 'on', !!fightMap && (G.state === 'play' || G.state === 'dialog'));
      paintParryHud();
      paintFlyHud();
      // 补血键的余量会随拾取 / 服用变：每 12 帧同步一次就够（内部先比后写）
      if (((_hudQbTick = (_hudQbTick || 0) + 1) % 12) === 0) renderQuickBar();
    }
    // 功法图标栏：只有等级变动才重建（原来每帧 innerHTML='' + 逐个 createElement，
    // 手机上光这一步就是几毫秒；顺带让 .pip 的出现动画能真正播完，不再被下一帧清掉）
    let sig = '';
    for (const s of SKILLS) { const lv = skillLv(s.id); if (lv > 0) sig += s.id + lv + ','; }
    if (sig !== _hudSkillSig) {
      _hudSkillSig = sig;
      elSkillrow.innerHTML = '';
      for (const s of SKILLS) { const lv = skillLv(s.id); if (lv > 0) { const d = document.createElement('div'); d.className = 'pip'; d.innerHTML = '<span>' + s.icon + '</span><b>' + lv + '</b>'; elSkillrow.appendChild(d); } }
    }
    if (G.boss) {
      // 顶栏高度只在「Boss 刚登场 / 窗口变化」时测一次：每帧读 offsetHeight 是强制同步布局，
      // 而前面刚写过一堆样式，等于每帧都逼浏览器先算一次布局再继续（低端机上非常贵）。
      if (!_bossOn) { _bossOn = true; _bossTop = -1; }
      hudStyle(elBosswrap, 'top', bossBarTop() + 'px');
      hudStyle(elBosswrap, 'display', 'block');
      hudText(elBossname, G.boss.name);
      // 战法攻略条（AE 版）：有档案才显示（tag + 攻略 g + 它自己的三步 s）；没有档案的 Boss 留空
      if (elBosstip) {
        const _bp = G.boss.plan;
        let _tip = '';
        if (_bp) {
          const _det = window.BOSS_DETAIL && window.BOSS_DETAIL[G.boss.name];
          _tip = '【' + ((G.boss.planRule && G.boss.planRule.tag) || '看招') + '】' + (_bp.g || '');
          if (_det && _det.s && _det.s.length) _tip += '　破法：' + _det.s.join('；');
          // 同场强敌也各自带规则：附在攻略条末尾（最多报三只），别让玩家只盯着主将
          const _co = [];
          for (const _ce of (G.enemies || [])) {
            if (_ce && _ce.plan && !_ce._dead && _ce.coBoss) _co.push(_ce.name + '【' + ((_ce.planRule && _ce.planRule.tag) || '看招') + '】');
            if (_co.length >= 3) break;
          }
          if (_co.length) _tip += '　同场：' + _co.join(' · ');
        }
        hudText(elBosstip, _tip);
      }
      hudPct(elBossfill, Math.max(0, G.boss.hp) / G.boss.maxhp);
      // 血条底色是每帧写内联的（阶段二还要变色），所以皮肤的配色得在这儿分叉 ——
      // 只改 CSS 会被这行内联盖掉（踩过一次：#bossfill 的墨条规则写了却从不生效）。
      // 水墨皮：一阶段浓墨一道，二阶段墨里透朱砂（红了 = 要拼命了）。
      const p2 = !!G.boss.phase2;
      hudStyle(elBossfill, 'background', (save.skin === 'guigu')
        ? (p2 ? 'linear-gradient(90deg,#241c14,#7a2f22)' : 'linear-gradient(90deg,#3a352a,#4a4438 58%,#6b6353)')
        : (p2 ? 'linear-gradient(90deg,#ff1f1f,#ff9a4a)' : 'linear-gradient(90deg,#b03a3a,#ff5a4a)'));
      if (elBossbar) hudClass(elBossbar, 'p2', !!G.boss.phase2);
      // 护体灵光：罩在就亮一道金线，罩破了金线改朱砂、按秒退完 —— 那正是「这六秒吃满伤」还剩多久。
      // 没有罩的 Boss（凡境妖兽之类）整条都不出：空条会被读成「还剩 0」。
      if (elBossward) {
        const hasW = (G.boss.wardMax || 0) > 0;
        const up = (G.boss.ward || 0) > 0;
        hudClass(elBossward, 'on', hasW);
        hudClass(elBossward, 'broke', hasW && !up);
        if (hasW) {
          hudPct(elBosswardfill, up ? G.boss.ward / G.boss.wardMax
            : Math.max(0, ((G.boss.wardT || 0) - G.time) / WARD_SEC));
        // 水墨皮整屏压了一层纸纹（叠色后金子会被洗成沙色），金线得压深两档才认得出；
        // 朱砂血条那道是深墨，洗不動，所以两边用各自的金。
        const _gw = (save.skin === 'guigu');
        hudStyle(elBosswardfill, 'background', up
          ? (_gw ? 'linear-gradient(90deg, #5d3d05, #8f6013 55%, #c99a34)'
                 : 'linear-gradient(90deg, #b07d1c, #f5c94e 55%, #ffe9a8)')
          : (_gw ? 'linear-gradient(90deg, #241c14, #5a5142)'
                 : 'linear-gradient(90deg, #3a332a, #7d7057)'));
        }
      }
    }
    else { _bossOn = false; hudStyle(elBosswrap, 'display', 'none'); if (elBosstip) hudText(elBosstip, ''); }
    // 鬼谷水墨 · 异兽卷轴插画：boss 出场时"展卷"浮起，约 2.6 秒后自己退成背景淡痕
    // （一直保持高透明度会和屏上的像素怪抢主体，两者都不是主角了）。金皮由 CSS 兜底强隐。
    if (elBossArt) {
      const artOn = !!(G.boss && save.skin === 'guigu');
      if (artOn && !elBossArt.classList.contains('on')) {
        elBossArt.classList.remove('fade');
        elBossArt.classList.add('on');
        clearTimeout(elBossArt._fadeT);
        elBossArt._fadeT = setTimeout(() => elBossArt.classList.add('fade'), 2600);
      } else if (!artOn && elBossArt.classList.contains('on')) {
        clearTimeout(elBossArt._fadeT);
        elBossArt.classList.remove('on', 'fade');
      }
    }
    if (elBossSeal) {
      const sealOn = !!(G.boss && save.skin === 'guigu');
      // 盖章动画只在「从无到有」那一次播：先摘类再下一帧戴上，避免每帧重播
      if (sealOn && !elBossSeal.classList.contains('on')) {
        elBossSeal.classList.remove('on');
        requestAnimationFrame(() => elBossSeal.classList.add('on'));
      } else if (!sealOn) elBossSeal.classList.remove('on');
    }
    const playing = G.state === 'play' || G.state === 'dialog' || G.state === 'levelup' || G.state === 'pause';
    hudStyle(elHud, 'display', playing ? 'block' : 'none');
    // 暂停键用 flex 居中两根竖条（图标是 CSS 画的，不是字体字形）
    hudStyle(elPauseBtn, 'display', G.state === 'play' ? 'flex' : 'none');
    // 自动战斗只出现在能打的图里；对话 / 选卡 / 暂停时也留着，否则一进对白按钮就没了
    if (elAutoBtn) {
      hudStyle(elAutoBtn, 'display', autoBtnAllowed() ? 'flex' : 'none');
      hudClass(elAutoBtn, 'on', !!G.autoOn);
    }
    if (elCombo && !playing) hudStyle(elCombo, 'display', 'none');
  }

  // ---------- 地图流程 ----------
  function hideAllOverlays() {
    // 舆图是唯一的「挂在别的浮层之上」的全屏件：切场景时一并收掉，免得盖着新页面
    if (window.Atlas && window.Atlas.isOpen && window.Atlas.isOpen()) window.Atlas.close();
    if (elBanner) { elBanner.style.display = 'none'; clearTimeout(banner._t); }
    if (elItemToast) elItemToast.classList.remove('below');
    elTitle.style.display = 'none';
    elGameover.style.display = 'none';
    elVictory.style.display = 'none';
    elPause.style.display = 'none';
    elLevelup.style.display = 'none';
    elDialog.style.display = 'none';
    if (elWorldmap) elWorldmap.style.display = 'none';
    if (elShop) elShop.style.display = 'none';
    if (elDifficulty) elDifficulty.style.display = 'none';
    if (elCave) elCave.style.display = 'none';
    if (elPf) elPf.style.display = 'none';
    if (elRebirth) elRebirth.style.display = 'none';
    if (elWanling) elWanling.style.display = 'none';
    if (elJournal) elJournal.style.display = 'none';
    if (elSweep) elSweep.style.display = 'none';
    hideItemTip();
  }
  function resetRun() {
    if (window.Coop) window.Coop.reset();
    G.player = newPlayer();
    // 弹反状态（凡人味防御 · 20261111D）：每图复位，得重新按一次
    // 弹反：状态机 + 连反链（chain/chainT）+ 破绽易伤（vulnE/vulnT）+ 爆炸无敌帧（ivGrant）+ 最近一次成功的记录（QA 探针用）
    G.parry = {
      state: 'idle', pressT: 0, holdT: 0, cd: 0, shaLow: false,
      chain: 0, chainT: 0, vulnE: null, vulnT: 0, ivGrant: 0, last: null, autoTap: 0
    };
    G.etch = [];   // 蚀 DoT：{ e, t, acc, dmg }
    G.enemies = []; G.bullets = []; G.ebullets = []; G.gems = []; G.herbs = []; G.parts = []; G.texts = []; G.loot = []; G.tells = []; G.zones = []; G.hazards = [];
    G.reclaimedLost = null;   // 上一张图"寻回失落"的结算提示不带到这张图
    G.time = 0; G.kills = 0; G.spawnT = 1; G.eliteIdx = 0; G.artSeen = {};
    // 妖潮：精英提前现身（词缀挂在难度上，没词缀就是原来的 100 秒）
    G.nextEliteT = (G.affix && G.affix.eliteAt) || 100;
    G.pickPulseAt = 0;   // 进图头 1.2 秒展示一次神念拾取圈
    G.fxBullets.length = 0; G.coopFrozen = false; G.dialogSynced = false;
    G.boss = null; G.bossActive = false; G.bossSpawned = false; G.bossWarned = false; G.extraIdx = 0;
    G.chaseBossDone = {};   // 逃亡图追兵强敌的一次性标记（按 图id:索引，不污染 MAPS 配置）
    // 替代胜利条件（2026-11-20）：逃遁 / 撑过 / 守阵。原著里「打不过只能跑」「熬过去就算」。
    // 不设即是老规矩（清怪或斩 Boss）；设了也不碰 fireWeapons / 挂机 / 存档字段。
    G.modeRun = null;
    G.fieldSlow = []; G.shake = 0; G.flash = 0; G.hitStop = 0;
    G.decor = []; G.chunkMap = {}; G.cam = { x: -W / 2, y: -H / 2 }; G.orbPos = []; G.camLag = null;
    G.flyOn = false; G.flyArmed = false;   // 每图落地；进过安全区后才允许「出界自动起飞」
    G.vacuumT = 0; G.pendingEnding = false; G.runLoot = []; G.matGain = 0; G.lastAutoSave = 0; G.pickLeft = 0;
    G.badgePending = null; G.badgeList = [];
    // 三关试炼与天时（20261219I）：本局统计清零、天时待 startMap 抽定；收刀定格不留到下一图
    G.stats = { parry: 0, dmgTaken: 0, downs: 0, bossBreak: 0, eliteKills: 0 };
    G.weather = null; G.trialResult = null;
    // 本命法相（20261219J）：本局计时 / 现身后计次 / 新铸结果；顶栏共鸣与法相小签随本局技能重算
    G.phaseCd = 0; G.phaseStrikes = 0; G.phaseNew = null;
    renderWeather(); killSceneHide(); renderCharms();
    G.outroPhase = 0;         // 收场追袭 Boss 每图重来（见 startOutro / beginOutroBoss）
    G.alch = null; G.alchWet = false;   // 破境药材配额，进图时按图重算
    G.breakHinted = false;   // 瓶颈弹幕每图只提一次
    G._keT = 0;              // 「克」字节流按本图时间算，换图要归零（否则上一张图的时间戳会把它一直压着）
    resetBattleSub();        // 战斗字幕：每图从头放（进图后首次 update 补放 open）
    G.duel = null; renderDuelRound();   // 对决 P4：三轮导演每图重来（combat 图进战首帧懒建）
    // 境界压制：缓存按等级对算，换图要清；「已经说过一次」的也清（每张图各报一次）
    G._press = null; G._pressKey = ''; G._pressShown = '';
    G.minorHint = 0;         // 小境界关口弹幕也每图只提一次
    G.victoryNote = '';
    G.victoryTitle = '';     // 结局标题/描述的临时覆盖（破境图分三种结局：石门未闭 / 冲关失败 / 成了）
    G.victoryDesc = '';
    G.woundedNote = '';
    G.npcs = []; G.encT = 8;
    // 自动战斗只管这一趟：进新图一律复位，得重新点一次（「到结算为止」的边界就在这儿）
    G.autoOn = false; G.autoT = 0; G.autoAnchor = null; G.autoDodge = null; G.autoDodgePrev = null;
    G.realmIdx = 0; G.realm = { dmg: 0, atk: 0, spd: 0 }; G.realmHp = 0;
    // 本局「地图下限夹逼偏移」：进图后由 startMap 重算，出图前一直有效
    G.runClampGap = 0;
    resetCombo();
    for (const s of STORY) s.done = false;
    // 带入永久进度（跨地图不清零）：道具加成 + 装备加成
    resetRunBonus();
    // 单局循环：煞气清零、上一局的顿悟与祭炼不带进来；局时与「未竟」也归零
    resetRunBuffs();
    G.gear = gearBonus();
    recalcMaxhp();
    G.player.hp = G.player.maxhp;
  }

  // 把本局的等级与功法写回永久修为（只增不减）
  function syncCultivate() {
    const p = G.player; if (!p) return;
    if (!save.cultivate) save.cultivate = { level: 1, xp: 0, skills: {} };
    const c = save.cultivate;
    if (!c.skills) c.skills = {};
    // 本局真实修为 = 战斗等级 - 进图时被地图下限夹逼抬高的偏移（G.runClampGap）。
    // 旧写法只认「p.level 恰好等于下限」这一种夹逼；一旦在夹逼图里升了一级，
    // 就会把被抬高的十几层整个写回存档，出图后境界凭空暴涨 —— 这正是「境界总是混乱」的病根。
    const gap = G.runClampGap || 0;
    const realLv = Math.max(1, (p.level || 1) - gap);
    // 出图落盘：战斗中真修来的等级与经验，一并续进永久修为，不得丢弃。
    //  - 跨了整级：整级写回，本层未跨完的零头经验也续上；
    //  - 没跨整级、但本层经验条又涨了：把这一截续进永久修为，别让人「出图又变回初期」。
    //  - 夹逼期间 p.xp 是按被抬高的等级起算的经验条，与真实层的经验条不同源，不能混写；
    //    这一局只落整级增量，零头从真实层重新起算。
    if (gap > 0) {
      if (realLv > (c.level || 1)) { c.level = realLv; c.xp = 0; }
    } else {
      if (realLv > (c.level || 1)) { c.level = realLv; c.xp = p.xp; }
      else if (realLv === (c.level || 1) && p.xp > (c.xp || 0)) { c.xp = p.xp; }
    }
    for (const k in p.skills) if ((p.skills[k] || 0) > (c.skills[k] || 0)) c.skills[k] = p.skills[k];
    if (c.level > (save.best.level || 1)) save.best.level = c.level;
    // 最高境界记录不得高于「真实永久修为」：被地图下限夹逼临时抬高的战斗等级，
    // 或道陨时按战斗等级写入的 best，都可能虚高；这里把它拉回真实修为，
    // 否则会出现「修行图/世界地图显示更高、战斗里却更低」的境界分叉。
    if ((save.best.level || 1) > (c.level || 1)) save.best.level = c.level;
  }

  // ================= 战前运功：进要动手的图之前，先把功法运起 / 卸下 =================
  // 记住上一张战斗图的运起结果；下一张战斗图仍会弹出，并默认照上一张先运起
  function pfTierGroups() {
    const c = cultObj();
    const out = [];
    for (const t of REALM_TIERS) {
      const list = SKILLS.filter(s => (c.skills[s.id] || 0) > 0 && skillTierOf(s).id === t.id);
      if (list.length) out.push({ tier: t, list: list });
    }
    return out;
  }
  function beginMap(id, diffId) {
    const m = MAPS.find(x => x.id === id);
    // 只有要动手的图才先问功法；剧情、坊市、洞府直接进
    if (!m || (m.type !== 'combat' && m.type !== 'boss')) { startMap(id, diffId); return; }
    G.pf = { id: id, diff: diffId };
    openPreFight();
  }
  function openPreFight() {
    const pend = G.pf; if (!pend) return;
    const m = MAPS.find(x => x.id === pend.id);
    const lv = Math.max(save.cultivate.level || 1, save.best.level || 1);
    // 记住的选择：照上一张战斗图运起的结果先运上
    const last = save.pfLast;
    if (last && last.length) {
      const c = cultObj();
      c.equipped = last.filter(k => (c.skills[k] || 0) > 0 && !isPassiveOf(k)).slice(0, slotCapOf(lv));
      writeSave();
    }
    const cur = realmTierOf(lv);
    G.pfExp = {}; G.pfExp[cur.id] = true;
    G.state = 'prefight';
    hideAllOverlays();
    if (elPfName && m) elPfName.textContent = m.name;
    // 天时在「挑功法」这一刻就亮出来：这一趟雷雨 / 血月 / 雾瘴… 带哪几门心里有数
    const _pw = (window.pickWeatherFor && isBattleRunMap(m)) ? window.pickWeatherFor(m) : null;
    if (pend) { pend.weatherId = _pw ? _pw.id : ''; G._pendingWeather = _pw ? { id: pend.id, w: _pw.id } : null; }
    if (elPfSub && m) elPfSub.textContent = (m.pos || '') + '　·　择定身上要运的功法，再入山。'
      + (affixIntroText(pend.diff) ? '　·　' + affixIntroText(pend.diff) : '')
      + (_pw ? '　·　天时 · ' + _pw.name : '')
      + (mapAttrHint(m) ? '　·　' + mapAttrHint(m) : '')
      // 境界压制要在「挑功法」这一刻就知道：这一趟是去打仗，还是去立威
      + (pressureOf(curRealmLevel(), m.startLevel || curRealmLevel()).on
        ? '　·　' + pressureOf(curRealmLevel(), m.startLevel || curRealmLevel()).tag : '');
    if (elPfRealm) elPfRealm.textContent = curRealmLabel();
    renderPreFight();
    if (elPf) elPf.style.display = 'flex';
  }
  function pfTierBlock(tier, items, isCur, eq) {
    const open = !!(G.pfExp && G.pfExp[tier.id]);
    let h = '<div class="pf-tier' + (open ? ' open' : '') + (isCur ? ' cur' : '') + '" data-pftier="' + tier.id + '">' +
      '<div class="pf-tier-hd"><span class="caret">▸</span><span>' + tier.name + '</span>' +
      '<span class="pf-count">' + items.length + ' 门' + (isCur ? '　·　本境' : '') + '</span></div>' +
      '<div class="pf-list">';
    if (!items.length) h += '<div class="pf-note">这一档暂时没有可运的。</div>';
    for (const it of items) {
      const s = it.s, lv2 = cultObj().skills[s.id] || 0;
      const passive = s.type === 'passive';
      const on = passive || eq.indexOf(s.id) >= 0;
      h += '<div class="recrow' + (on ? ' can' : '') + '">' +
        '<div class="rr-main"><b>' + ico(s.icon) + s.name + '　' + lv2 + ' 重' +
        // 属性签：进图前挑功法时，这一格比「几重」更要紧 —— 带错属性，练满也白练
        (s.attr ? '<span class="pf-attr">' + (ATTR_CN[s.attr] || s.attr) + '</span>' : '') +
        (it.tier.id === G.pfCurTier ? '' : '　<span class="pf-count">' + it.tier.name + '</span>') +
        '　[' + skillTypeLabel(s) + ']</b><em>' + s.desc + '</em></div>' +
        '<div class="rr-right">' + (passive
          ? '<span class="pf-count">常驻</span>'
          : '<button class="sr-btn' + (on ? ' ghost' : ' buy') + '" data-pfskill="' + s.id + '">' + (on ? '卸下' : '运起') + '</button>') +
        '</div></div>';
    }
    h += '</div></div>';
    return h;
  }
  function renderPreFight() {
    if (!elPfBody) return;
    const c = cultObj();
    const lv = Math.max(save.cultivate.level || 1, save.best.level || 1);
    const cap = slotCapOf(lv);
    const eq = equippedOf();          // 只算进攻型：被动常驻不占槽、也不在这儿运起 / 卸下
    const curTier = realmTierOf(lv);
    G.pfCurTier = curTier.id;
    const groups = pfTierGroups();
    if (elPfSlots) elPfSlots.textContent = '已运 ' + eq.length + ' / ' + cap;
    let html = '<div class="pf-note">进攻型功法身上同时运 <b>' + eq.length + ' / ' + cap + '</b> 门（被动功法学会即常驻，不占槽，列在各自档里标「常驻」）　·　本境（'
      + curTier.name + '）这一档摊开着；低境界的收在各自档里，点档名才展开。'
      + '低境界里已经运起的，会提到本境这一档并排列着 —— 要卸直接在这儿卸，不必回低境界去翻。</div>';
    // 本境这一档 = 本境功法 + 低境界里已运起的（提到一起，方便卸）
    const curGroup = groups.find(g => g.tier.id === curTier.id);
    const curList = (curGroup ? curGroup.list : []).map(s => ({ s: s, tier: curTier }));
    const promoted = [];
    for (const g of groups) {
      if (g.tier.id === curTier.id) continue;
      for (const s of g.list) if (eq.indexOf(s.id) >= 0) promoted.push({ s: s, tier: g.tier });
    }
    html += pfTierBlock(curTier, curList.concat(promoted), true, eq);
    // 其余各档：默认收起，点开才能挑
    for (const g of groups) {
      if (g.tier.id === curTier.id) continue;
      const rest = g.list.filter(s => eq.indexOf(s.id) < 0).map(s => ({ s: s, tier: g.tier }));
      if (!rest.length) continue;
      html += pfTierBlock(g.tier, rest, false, eq);
    }
    elPfBody.innerHTML = rarize(html);
  }
  // 洞府「重温此段」→ 剧场回看：只有列在这里的洞府把按钮改成「播过场」，
  // 其余洞府保持原「重进地图」行为。新增动画地图时同步登记即可。
  // 回看是纯播放：不重进地图、不弹难度面板、不写 save.seen、不吞奖励。
  const CUTSCENE_CAVE = { qixuan: 'qixuan', houshan: 'houshan', mishi: 'mishi', yelang: 'yelang', xuesestory: 'xuesestory' };
  // 剧情回顾列表的「已阅」标记：与 startMap() / storySceneOf() 写进 save.seen 的键一致。
  // qixuan 是整场剧情图（scene:qixuan），houshan 是战斗图进图序章（cut:houshan）。
  // 只用于展示，不写、不删；铺新图时同步登记。
  const CUTSCENE_SEEN = { qixuan: 'scene:qixuan', houshan: 'cut:houshan', chuisui: 'cut:chuisui', wagang: 'cut:wagang', tainan: 'intro:tainan', jiayuan: 'scene:jiayuan', mofu: 'cut:mofu', xiaoxiang: 'cut:xiaoxiang', duba: 'cut:duba', yaoyuan: 'cut:yaoyuan', yaopu: 'cut:yaopu', mishi: 'intro:mishi', yelang: 'intro:yelang', xuesestory: 'cut:xuesestory', huangfeng: 'scene:huangfeng', zhangtie: 'scene:zhangtie', heixiang: 'scene:heixiang', zhuji: 'intro:zhuji', yanjia: 'intro:yanjia', jingu: 'intro:jingu', guxiu: 'intro:guxiu', xutian: 'intro:xutian', waihai: 'intro:waihai', yanyue: 'intro:yanyue', bianjie: 'intro:bianjie' };
  // 剧目 id → 回放时铺的战斗地图 id；只有 xuesestory 与地图不同名。
  // chuisui（松林小溪）在神手谷外，铺后山那张图最贴合；
  // wagang（怪坡）是太南小会的谷外前半场，铺 tainan 那张图；
  // mofu（墨府小楼）/ xiaoxiang（潇湘院）/ duba（独霸山庄回述）都是嘉元城那条线的
  // 后几场，duba 的收尾（墨府正厅交玉）也铺 jiayuan 那张图做背景。
  const STORY_REPLAY_MAP = { xuesestory: 'xuese', chuisui: 'houshan', wagang: 'tainan', mofu: 'jiayuan', xiaoxiang: 'jiayuan', duba: 'tainan', yaoyuan: 'yaoyuan', yaopu: 'yaopu', huangfeng: 'huangfeng', zhangtie: 'zhangtie', heixiang: 'heixiang' };
  // 剧目 id → 回顾列表显示名；不在 MAPS 里的剧目必须在这里给名字。
  const STORY_REPLAY_NAME = { xuesestory: '血色禁地·中心区', chuisui: '七玄门·松林小溪', wagang: '太南山下·怪坡', tainan: '太南谷·青砖广场', jiayuan: '嘉元城·小码头与黑水巷', mofu: '嘉元城·墨府小楼', xiaoxiang: '嘉元城·潇湘院', duba: '独霸山庄·赏月夜袭（回述）', yaoyuan: '黄枫谷·百药园', yaopu: '黄枫谷·百药园绿液区', huangfeng: '黄枫谷·山门与换丹', zhangtie: '彩霞山北麓·张铁的练功石', heixiang: '太南山·小会后巷', zhuji: '岳麓殿·地火之屋', yanjia: '燕翎堡·竞武场', jingu: '金鼓原·七派营垒', guchuan: '灵石矿底·古传送阵', kuixing: '乱星海·魁星岛孤岛', haian: '乱星海·海猿岛闭关', guxiu: '乱星海·古修遗址', xutian: '乱星海·虚天殿', waihai: '外星海·磷火潭与风希洞府', yanyue: '北凉国·玲珑山掩月宗', bianjie: '天南·慕兰草原边界' };
  // ---------- 回顾剧目：真源是 StoryStage 的实际分镜 ----------
  // 旧版列表枚举的是 Cutscene 的「剧目登记表」（28 段），那只是早年独立过场层的遗留：
  // 它不覆盖后来铺的百来段主画布剧情，拍数/时长也停在那份旧分镜上。
  // 玩家点「回看」看到的东西，必须和进图时看到的是同一份数据，所以改成读 STAGES。
  // 舞台键与台词键不同名的两处（与 qa/verify-storystage.mjs 的 SK 同一口径）：
  // linxiong 的台词挂在 lin，fengyuan 的挂在 heiyin。两边都改时一并改。
  const STAGE_LINES_KEY = { linxiong: 'lin', fengyuan: 'heiyin' };
  // 只作别人收场的段：不进列表，回看时接在正剧后面
  const STORY_ONLY_TAIL = /^(houtro|moutro|yooutro|xsoutro)$/;
  // 破境另一版 / 分支版：不进列表（回顾恒播「已成」那一版）
  const STORY_SEG_VARIANT = /_(lock|ready|ask|fail|dead|lv)(_|$)/;
  function stageKeyOf(id) { return STAGE_LINES_KEY[id] || id; }
  function stageLinesOf(id) { return MAP_STORIES[stageKeyOf(id)] || []; }
  // 收场键：与 startOutro 同一口径 —— 四张图的 outro 名字对不上地图名，
  // 以前这串三元式只写在 startOutro 里，回顾要串收场就得抄一份，干脆抽出来共用。
  function outroKeyOf(m) {
    if (!m) return null;
    return m.outro || (m.id === 'houshan' ? 'houtro' : m.id === 'mishi' ? 'moutro'
      : m.id === 'yaoyuan' ? 'yooutro' : m.id === 'xuese' ? 'xsoutro' : null);
  }
  // 剧目 → 铺哪张战斗地图。剧目同名地图直接命中；挂在别人图上的几段查 STORY_REPLAY_MAP。
  function stageHomeOf(id) {
    if (STORY_REPLAY_MAP[id]) return STORY_REPLAY_MAP[id];
    if (MAPS.some(m => m.id === id)) return id;
    const byIntro = MAPS.find(m => m.intro === stageKeyOf(id));
    return byIntro ? byIntro.id : null;
  }
  // 回看要播的段序列：正剧 + 收场（`X_out` 优先，其次地图自己的 outro）。
  function replaySegsOf(id) {
    const S = window.StoryStage, segs = [id];
    if (!S || typeof S.canPlay !== 'function') return segs;
    // 收场追袭 Boss 那一张图（m.outroBoss.outro）：追袭战之后的第二段收场也是收场的一截，回看要接上
    const home = MAPS.find(x => x.id === stageHomeOf(id));
    const after = (home && home.outroBoss && home.outroBoss.outro && S.canPlay(home.outroBoss.outro)) ? home.outroBoss.outro : null;
    const tail = stageKeyOf(id) + '_out';
    if (S.canPlay(tail)) { segs.push(tail); if (after) segs.push(after); return segs; }
    const ok = outroKeyOf(home);
    if (ok && ok !== id && S.canPlay(ok)) segs.push(ok);
    if (after) segs.push(after);
    return segs;
  }
  function storyReplayItems() {
    const S = window.StoryStage;
    if (!S || typeof S.stages !== 'function') return [];
    const stages = S.stages();
    const ordOf = id => { const i = MAPS.findIndex(m => m.id === id); return i < 0 ? MAPS.length : i; };
    const out = [];
    for (const id in stages) {
      if (STORY_ONLY_TAIL.test(id) || /_out$/.test(id) || STORY_SEG_VARIANT.test(id)) continue;
      const lines = stageLinesOf(id);
      if (!lines.length) continue;                 // 没台词的不成戏（调试壳 / 未接词的舞台）
      const home = stageHomeOf(id);
      if (!home) continue;                         // 归不了属地就排不进进度序
      const hm = MAPS.find(m => m.id === home) || null;
      const lv = (hm && hm.startLevel) || 1;
      out.push({
        id: id, home: home, lv: lv, realm: bigRealmOf(lv), ord: ordOf(home),
        // 同一张图上挂了好几段时，本图那一段排前面（进图先演它）
        seq: (id === home || id === stageKeyOf(home)) ? 0 : 1,
        name: STORY_REPLAY_NAME[id] || (hm && hm.name) || stages[id].title || id,
        title: stages[id].title || '',
        steps: S.steps(id).length,
        lines: lines.length,
        chain: replaySegsOf(id),
        seen: storySeen('scene:' + id) || storySeen('scene:' + stageKeyOf(id)) || storySeen(CUTSCENE_SEEN[id] || '')
      });
    }
    out.sort((a, b) => (a.ord - b.ord) || (a.seq - b.seq) || a.id.localeCompare(b.id));
    return out;
  }

  function startMap(id, diffId) {
    const m = MAPS.find(x => x.id === id);
    if (!m) return;
    if (save.unlocked.indexOf(id) < 0) { notify('此路尚未开启'); return; }
    // 修为受创期间：比自身高出太多的战图不放行（原著里是闭完关、筑基后期才出海）
    if (save.wounded && (m.type === 'combat' || m.type === 'boss') && (m.startLevel || 1) > (save.cultivate.level || 1) + 12) {
      notify('修为未复 · 此图太凶，先回洞府闭关重修');
      Sfx.warn();
      return;
    }

    G.mapId = id; G.map = m;
    _curMapId = id;      // 画质档位按这张图定（见 MAP_PR / applyMapQuality）
    // 主画布剧情层是进图独占演出：换图 / 重进一律先收干净，绝不把上一张的镜头与人物带过来
    if (window.StoryStage) window.StoryStage.stop();
    G._refHp = null;   // 本图怪物的硬度基准要重算（见 refHpOfMap）
    if (window.FX3) FX3.clear();   // 换图：上一张图的残留特效不许跟着带过来
    G._refDmg = null;  // 本图怪物的凶悍基准要重算（见 refDmgOfMap）
    G._hulAvg = null;  // 本图 hulMap 的平均值缓存在此（见 makeEnemy）
    G._hunterType = undefined;  // 本图的猎手要重新指定（见 hunterOfMap）
    G.diff = diffById(diffId || save.lastDiff || 'easy');
    if (diffId) save.lastDiff = G.diff.id;
    // 词缀必须在 resetRun 之前定下来：resetRun 里第一只精英的时间要按它算
    applyAffixes(G.diff);
    save.mapId = id;
    addErosDays(EROS_DAYS.enterMap);   // 踏进一张图就是一日历练
    openScroll();       // 墨皮才有：宣纸展开一页，替代硬切
    resetRun();
    // 天时（20261219I）：进战前已在牌面上看过这一条就沿用，否则现抽；教学战不添乱
    if (isBattleRunMap(m) && window.pickWeatherFor) {
      let _w = null;
      if (G._pendingWeather && G._pendingWeather.id === id) _w = window.weatherById ? window.weatherById(G._pendingWeather.w) : null;
      if (!_w) _w = window.pickWeatherFor(m);
      G.weather = _w || null;
      if (G.weather && G.weather.eliteAtMul) G.nextEliteT = Math.min(G.nextEliteT, Math.round(100 * G.weather.eliteAtMul));
    }
    G._pendingWeather = null;
    renderWeather();
    applyMapQuality();   // 画质试点：换图时按 MAP_PR 决定像素密度，只在档位变化时重建
    setupAlchQuota();   // 破境药材：按本图 + 本难度定这一趟的产量

    // 境界继承：取「存档永久修为」与「本图起点」的较高者 —— 回刷低级图不会倒退
    // 但「修为受创」期间不吃图的下限：跌回炼气期四层，就是炼气期四层，得自己修回来
    const p = G.player;
    const cult = save.cultivate || { level: 1, skills: {} };
    // 记下「进来之前」的境界：有些人进图就会被图的下限抬上去（筑基 / 结丹）
    const realmBefore = realmName(Math.max(1, cult.level || 1));
    const levelFromMap = save.wounded ? 0 : (m.startLevel || 1);
    // 图的下限若高过自身修为，则被「夹逼」抬高——这部分不是自己修来的，经验从零算起；
    // 否则把永久修为里攒的经验（c.xp）一并带进本局，出图再续回，进度连续不丢。
    const clampedUp = levelFromMap > (cult.level || 1);
    p.level = Math.max(1, cult.level || 1, levelFromMap);
    p.next = xpNeed(p.level);
    p.xp = clampedUp ? 0 : (cult.xp || 0);
    // 记下被地图下限抬高的那截：战斗数值照旧用 p.level，但境界显示与出图落盘都得扣掉它，
    // 否则「在夹逼图里升一级」就会把被抬高的十几层一并写回永久修为，境界凭空暴涨。
    G.runClampGap = Math.max(0, p.level - Math.max(1, cult.level || 1));
    // 身上运转哪几门功法，由「已装配」决定；没装任何一门时自动运起主力
    p.skills = buildPlayerSkills(p.level, m);
    // 身外化身：学到就常驻（不看槽位，它是被动）
    if ((save.cultivate.skills || {}).huashen) spawnAvatar();
    if (!p.skills.sword) p.skills.sword = Math.min(cult.skills.sword || 1, window.skillCapById ? window.skillCapById('sword', p.level) : 99);
    checkAwakens();   // 功法觉醒（20261219J）：本境界已练到封顶的功法进图即质变（只提示一次，落 save.awakens）
    checkRealm(true, true);
    recalcMaxhp();
    renderCharms();   // 顶栏「共鸣 / 法相」小签（20261219J）
    // 修为被封印的那些年，出手也弱一截
    if (save.sealed) {
      const k = save.sealed.dmg || 0.45;
      G.realm.dmg *= k; G.realm.atk *= k; G.realm.spd *= 0.7;
    }
    // 天人有五衰：出手、遁速同样要打折，通关一张图消一层（见 finishMap）
    const wu = wuPenalty();
    if (wu) { G.realm.dmg *= wu.dmg; G.realm.atk *= wu.dmg; G.realm.spd *= wu.spd; }
    applyHeroSprite();
    // 第118轮：统一走 makeAlly —— 带上血量 / 碰撞半径 / 殒落台账
    G.pet = save.pet ? makeAlly(save.pet, p.x - 24, p.y + 10) : null;
    G.mate = save.mate ? makeAlly(save.mate, p.x + 34, p.y + 12) : null;
    G.chaseDone = false;
    // 替代胜利条件（撑过 / 守阵）：原著里「打不过只能熬过去」的图，目标不是杀光。
    // 只记时钟，不改自动开火、不改挂机判据、不落存档；到点照旧走 vacuumT → startOutro → finishMap。
    G.modeRun = m.mode ? {
      kind: m.mode.kind || 'survive', sec: Math.max(1, m.mode.sec || 30),
      t: 0, hinted: 0, out: 0,
      tip: m.mode.tip || '', win: m.mode.win || '撑过去了',
      radius: m.mode.radius || 0, cx: p.x, cy: p.y,
      // 潜入（stealth）：贴身即被察觉，侦测条满则行迹暴露，提前转入「硬闯脱身」。
      // 不新增渲染、不碰自动开火：只读场上敌人与玩家的距离，提示仍走 banner。
      seenR: m.mode.seenR || 0, seen: 0, seenHint: -1, caught: 0,
      seenRate: m.mode.seenRate || 22, seenDecay: m.mode.seenDecay || 12,
      escapeSec: m.mode.escapeSec || 18,
      winCaught: m.mode.winCaught || '行迹暴露 · 强闯出去',
      // 斩尸（seal）：三处大穴各钉一根虚光锁链，站进当前那处符位圈才往里收。
      // pts 在下面按 nodeDist 绕阵心排开；nodeSec 是每处要站多久。
      pts: null, cur: 0, k: 0, touched: 0, nodeR: m.mode.nodeR || 92, nodeSec: m.mode.nodeSec || 5,
      // 雷海（forge）：八卦丹炉虚影有一层炉体，雷影撞上来就掉；撞穿了只剩强撑。
      objHp: 100, objMax: 100, objR: m.mode.objR || 96, objRate: m.mode.objRate || 13,
      broke: 0, warned: 0, brokeSec: m.mode.brokeSec || 12,
      winBroke: m.mode.winBroke || '炉体已裂 · 强撑到最后',
      // 大道归一（merge）：法则光团散在小瓶世界里，收满即归一（不走时钟，也不在这里结算）。
      orbs: null, got: 0, need: 0, done: 0, spread: m.mode.spread || 460
    } : null;
    // seal：三处符位绕阵心排开（上 / 右下 / 左下），与祭坛上那三层环形符阵同构。
    if (G.modeRun && G.modeRun.kind === 'seal') {
      const names = (m.mode.nodes && m.mode.nodes.length) ? m.mode.nodes : ['膻中', '百汇', '丹田'];
      const R = m.mode.nodeDist || 205;
      G.modeRun.pts = names.map((nm, i) => {
        const a = -Math.PI / 2 + i * (Math.PI * 2 / names.length);
        return { name: nm, x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R, done: 0 };
      });
    }
    // merge：光团按黄金角散开 —— 不排成一条线，玩家才得真的在瓶里走一圈。
    if (G.modeRun && G.modeRun.kind === 'merge') {
      const names = (m.mode.orbs && m.mode.orbs.length) ? m.mode.orbs
        : ['金', '木', '水', '火', '土', '雷', '时间', '空间', '轮回'];
      const S = G.modeRun.spread;
      G.modeRun.orbs = names.map((nm, i) => {
        const a = i * 2.399963 + 0.6;
        const rr = S * Math.sqrt((i + 0.7) / names.length);
        return { name: nm, x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr, got: 0 };
      });
      G.modeRun.need = names.length;
    }
    G.quickCd = [0, 0, 0];
    renderQuickBar();
    p.hp = p.maxhp;

    hideAllOverlays();
    buildGrass(m);
    G.state = 'play'; last = performance.now();
    G.coopRole = (window.Net && window.Net.self() && window.Net.isHost()) ? 'host' : (window.Net && window.Net.self() ? 'client' : null);
    G._claimedDrops = new Set(); G._hostVacuum = false; G._endSent = false;
    // 一进门就跨了大境界（筑基 / 结丹）：这一声得给，别让人不知道自己现在在哪一层
    if (curRealmName() !== realmBefore) bsubNote('境界 · ' + curRealmName(), 3200);
    // 绿液区：进门那一滴绿液已经入土，这一畦「灵润」，草木正催
    if (G.alchWet) setTimeout(function () { if (G.state === 'play') bsubNote('灵润 · 绿液入土，这一畦可采高年份', 3200); }, 700);
    // 破境图：物事未齐时进门就提醒一句 —— 此图可打可拾，破不了境
    if (m.endLevel) {
      const g = breakReqFor(m.endLevel);
      const missGate = g ? breakMissing(g) : [];
      if (g && missGate.length) {
        const lvMiss = missGate.some(mm => mm.kind === 'level');
        let text;
        if (lvMiss) {
          const others = missGate.filter(mm => mm.kind !== 'level').map(m => {
            if (m.kind === 'stone') return '灵石×' + m.need;
            if (m.kind === 'skill') { const sk = window.skillById ? window.skillById(m.id) : null; return sk ? sk.name : m.id; }
            if (m.kind === 'story') return '先通关·' + (m.name || m.id);
            const it = Items.get(m.id);
            return (it ? it.name : m.id) + '×' + m.need;
          });
          text = '修为未达 ' + (g.from || '') + '·巅峰（须达 Lv' + ((g.lv || 0) - 1) + '）· 先厚实根基'
            + (others.length ? ('；另须备：' + others.join('、')) : '') + '，再来此图冲关';
        } else {
          text = '破境之物未齐（还差 ' + missGate.length + ' 样：' + missLabels(g).join('、') + '）· 此图可打可拾，集齐了再来冲关';
        }
        setTimeout(function () {
          if (G.state === 'play' || G.state === 'dialog') bsubNote(text, 4200);
        }, 1400);
      }
    }
    // 修为被封着：进图先提醒一句，别让人以为自己变弱了
    if (save.sealed) setTimeout(function () { if (G.state === 'play') bsubNote('修为被封 · ' + (save.sealed.name || '煞气'), 3200); }, 900);

    if (m.type === 'story') {
      // 破境剧情图（闭府结丹 / 云梦山结婴…）的开场要按「门开不开得了」分流：
      // 物事没备齐，就不能演「丹成」那一版，否则对话说成了、结算却说没成（自相矛盾）。
      const sc = storySceneOf(m, id);
      // 第一张地图「七玄门·山门」：2026-11-19 取消进图强制动画 —— 正常玩家与所有剧情图一样直接走下面的 showLines 对白。
      // 只有 Cutscene.force=true（闸门 / 洞府剧场主动点播）时才播那段过场动画；联机一律直接结算、不写 seen。
      if (id === 'qixuan' && window.Cutscene && window.Cutscene.force && !storySeen(sc.key)) {
        if (G.coopRole) { onStoryMapDone(m); return; }   // 联机跳过 ≠ 演完：不记账
        G.state = 'dialog';
        G.dialogLines = sc.lines; G.dialogIdx = 0; G.dialogSynced = false;
        G.dialogId = 'map:' + id;
        G.dialogEnd = () => { storyMarkSeen(sc.key); onStoryMapDone(m); };
        G.cutscene = true;
        window.Cutscene.play(sc.lines, () => {
          G.cutscene = false;
          const f = G.dialogEnd; G.dialogEnd = null; G.dialogLines = null;
          if (f) f();
        }, 'map:' + id);
        return;
      }
      if (G.coopRole) { onStoryMapDone(m); return; }   // 联机：后果照走，对白留给单机
      if (storySeen(sc.key)) { onStoryMapDone(m); return; }   // 演过就不再念，后果照走（奖励/破境判定不受影响）
      // StoryStage：真实玩家首进这张图时，在战斗地图上按原著走位 / 对白 / 小动作。
      // 自动化回归仍走下面的 showLines 通道；只有显式 force 才让闸门验新层。
      const stageLive = window.StoryStage && window.StoryStage.canPlay(id) && window.StoryStage.available()
        && (window.StoryStage.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
        && !G.storyMute;
      if (stageLive) {
        // 嘉元城分三场：小码头与黑水巷（收服孙二狗）→ 墨府小楼（见严氏、谈条件）→ 潇湘院（毒杀沈重山，
        // 扶孙二狗坐上四平帮帮主）。三场是「进嘉元城」这一件事的三截，接在同一个 onDone 里，
        // 中间不跳回战斗 —— 拆开播的话，孙二狗从脚夫变成帮主那一截就没人讲得通。
        if (id === 'jiayuan' && window.StoryStage.canPlay('mofu') && MAP_STORIES.mofu) {
          window.StoryStage.start('jiayuan', sc.lines, () => {
            storyMarkSeen(sc.key);
            window.StoryStage.start('mofu', MAP_STORIES.mofu, () => {
              storyMarkSeen('cut:mofu');
              if (!window.StoryStage.canPlay('xiaoxiang') || !MAP_STORIES.xiaoxiang) { onStoryMapDone(m); return; }
              window.StoryStage.start('xiaoxiang', MAP_STORIES.xiaoxiang, () => { storyMarkSeen('cut:xiaoxiang'); onStoryMapDone(m); });
            });
          });
          return;
        }
        // 百药园：接管药园（马师伯考较、扔令牌）→ 夜埋小绿瓶（绿液一滴、翌日药苗疯长）两场
        // 一气呵成，收场黑屏后雾气里「有东西在动」，正好交给本图战斗层的银色巨蟒。
        if (id === 'yaoyuan' && window.StoryStage.canPlay('yaoyuan') && MAP_STORIES.yaoyuan) {
          window.StoryStage.start('yaoyuan', MAP_STORIES.yaoyuan, () => { storyMarkSeen('cut:yaoyuan'); onStoryMapDone(m); });
          return;
        }
        // 火瑚群岛：这一图没有战斗（乌罗族那一战本来就不在战斗层里），进图七句说完
        // 「当夜海面浮起金光」，接着就是战后的收场四句 —— 两场连播，中间黑场当「一战之后」。
        // 单独留个 huohu_out 台词却没人起，等于四句白写（story 图不走 startOutro）。
        if (id === 'huohu' && window.StoryStage.canPlay('huohu_out') && MAP_STORIES.huohu_out) {
          window.StoryStage.start('huohu', sc.lines, () => {
            storyMarkSeen(sc.key);
            window.StoryStage.start('huohu_out', MAP_STORIES.huohu_out, () => {
              storyMarkSeen('cut:huohu_out'); onStoryMapDone(m);
            });
          });
          return;
        }
        window.StoryStage.start(id, sc.lines, () => { storyMarkSeen(sc.key); onStoryMapDone(m); }, { lock: !!sc.lock });
        return;
      }
      G.state = 'dialog';
      showLines(sc.lines, () => { storyMarkSeen(sc.key); onStoryMapDone(m); }, 'map:' + id);
      return;
    }
    if (m.type === 'market') {
      // 坊市里走不动路，所以「遇人」改成进门那一下：有未了的因缘，先被拉到一边说话，谈完再摆摊
      const openShop = () => {
        G.state = 'shop'; G.shopTab = 'buy';
        renderShop();
        if (elShop) elShop.style.display = 'flex';
        if (save.settings.autoSave) writeSave();
      };
      const meetThenShop = () => {
        const pending = encListOnMap().filter(encCondOk).filter(e => !e.repeat)[0];
        if (pending) {
          G.state = 'dialog';
          showLines(pending.lines, () => { meetEncounter(pending); marketStake(m, openShop); }, 'enc:' + pending.id);
          return;
        }
        marketStake(m, openShop);
      };
      // 坊市也有它自己的开场白（太南小会：万小山与青颜真人）
      // 只讲一次 —— 坊市可以反复进出；原先按「是否通关」判断，没通关时每进一次就把整段开场重念一遍。
      // 现在与其它剧情统一走「已看节点」记账，进过一次就再不念。
      const mktKey = 'intro:' + m.id;
      const mktLines = MAP_STORIES[m.id];
      if (mktLines && mktLines.length && !storySeen(mktKey)) {
        // 主画布剧情层：太南小会分成谷外（wagang·怪坡）与谷内（tainan·青砖广场）两场，
        // 都是「进谷」这一件事的前后两半，接在同一个 onDone 里，中间不跳回战斗。
        // 前头再挂一段 duba（独霸山庄·欧阳飞天，ch126 回述）：原著里这段是韩立坐在
        // 太南山脚拔毒时的补述，正好垫在「宝玉贴了半个月丹田」那句之前讲完。
        const stageMkt = window.StoryStage && window.StoryStage.canPlay(m.id) && window.StoryStage.available()
          && (window.StoryStage.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
          && !G.storyMute;
        if (stageMkt && m.id === 'tainan' && window.StoryStage.canPlay('wagang')) {
          const afterDuba = () => {
            window.StoryStage.start('wagang', MAP_STORIES.wagang, () => {
              storyMarkSeen('cut:wagang');
              window.StoryStage.start('tainan', mktLines, () => { storyMarkSeen(mktKey); meetThenShop(); });
            });
          };
          if (window.StoryStage.canPlay('duba') && MAP_STORIES.duba) {
            window.StoryStage.start('duba', MAP_STORIES.duba, () => { storyMarkSeen('cut:duba'); afterDuba(); });
          } else afterDuba();
          return;
        }
        if (stageMkt) {
          window.StoryStage.start(m.id, mktLines, () => { storyMarkSeen(mktKey); meetThenShop(); });
          return;
        }
        G.state = 'dialog';
        showLines(mktLines, () => { storyMarkSeen(mktKey); meetThenShop(); }, 'map:' + m.id);
        return;
      }
      meetThenShop();
      return;
    }
    // 战斗 / 剧情战
    if (m.intro && MAP_STORIES[m.intro]) {
      const afterIntro = () => {
        G.state = 'play'; last = performance.now();
        G.coopRole = (window.Net && window.Net.self() && window.Net.isHost()) ? 'host' : (window.Net && window.Net.self() ? 'client' : null);
        // 剧情战（type:'boss'）：开门即 Boss，无小怪阶段，过场播完直接放 Boss。
        // 战斗图（type:'combat'）：intro 只是过场，播完必须回到正常战斗循环——
        //   先刷小怪、到点（bossAt）再放 Boss；在此直接 spawnBoss() 会把整个小怪阶段跳过（peak=0）。
        if (m.type === 'boss') spawnBoss();
      };
      const introKey = 'intro:' + m.id;
      if (storySeen(introKey)) { afterIntro(); return; }   // 过场看过就直接开打，别再念一遍
      // StoryStage：野狼帮之围 / 墨府密谋首进，都在战斗地图上按原著演一遍走位对白。
      // 判定不再点名地图 —— 只要 STAGES 里给这场戏铺了布景（StoryStage.canPlay），
      // 战斗图的首进就走主画布剧情层：yelang / mishi 早已在内，zhuji（地火之屋·筑基）
      // 这等后期 boss 图补段之后也不必再来改这里。没铺段的图照旧只走 showLines。
      // QA / webdriver 仍走下面的 showLines，记账口径（intro:<id>）完全一致。
      const stageIntro = window.StoryStage && window.StoryStage.canPlay(m.id)
        && window.StoryStage.available()
        && (window.StoryStage.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
        && !G.storyMute;
      if (stageIntro) {
        window.StoryStage.start(m.id, MAP_STORIES[m.intro], () => { storyMarkSeen(introKey); afterIntro(); });
        return;
      }
      G.state = 'dialog';
      showLines(MAP_STORIES[m.intro], () => { storyMarkSeen(introKey); afterIntro(); }, 'map:' + id);
      return;
    }
    // ===== 第二张地图「七玄门·后山」：进图序章（2026-11-19 起，真实玩家改普通对白）=====
    // 台词仍取 MAP_STORIES.houshan（原著后山采药段），与战斗内 hs_open / hs_meet / hs_clue
    // 三个定时节点互不重叠：序章讲入门后的日常，那三段讲这一趟采药的具体事，不重播同一句。
    // 三态：force=true（闸门/剧场主动点播）→过场动画；自动化回归→直接开打（保住旧闸门）；
    //       真实玩家→与其他战斗图一致的 showLines 对白。联机一律直接开打、不写 seen。
    if (id === 'houshan' && !G.coopRole && !storySeen('cut:houshan')) {
      const hsLines = MAP_STORIES.houshan || [];
      if (hsLines.length && window.Cutscene && window.Cutscene.force) {
        G.state = 'dialog';
        G.dialogLines = hsLines; G.dialogIdx = 0; G.dialogSynced = false;
        G.dialogId = 'map:houshan';
        G.cutscene = true;
        G.dialogEnd = () => { storyMarkSeen('cut:houshan'); G.state = 'play'; last = performance.now(); };
        window.Cutscene.play(hsLines, () => {
          G.cutscene = false;
          const f = G.dialogEnd; G.dialogEnd = null; G.dialogLines = null;
          if (f) f();
        }, 'map:houshan');
      } else if (hsLines.length && !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver))) {
        // 真实玩家改走主画布剧情层：药庐 → 北麓石阶 → 赤水峰水汽，台词仍逐字同源。
        const stageLive = window.StoryStage && window.StoryStage.canPlay(id) && window.StoryStage.available()
          && (window.StoryStage.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
          && !G.storyMute;
        if (stageLive) {
          const hsDone = () => {
            storyMarkSeen('cut:houshan');
            // 采药这趟回来，谷外松林小溪还有半场：ch20~21 救厉飞雨。
            // 同一次外出的前后半场，接在同一个 onDone 里，中间不跳回战斗。
            if (!storySeen('cut:chuisui') && window.StoryStage.canPlay('chuisui') && !G.storyMute) {
              window.StoryStage.start('chuisui', MAP_STORIES.chuisui, () => {
                storyMarkSeen('cut:chuisui'); G.state = 'play'; last = performance.now();
              });
              return;
            }
            G.state = 'play'; last = performance.now();
          };
          window.StoryStage.start(id, hsLines, hsDone);
          return;
        }
        showLines(hsLines, () => { storyMarkSeen('cut:houshan'); G.state = 'play'; last = performance.now(); }, 'map:houshan');
        return;
      }
    }
    // 血色禁地：真实玩家首进在战斗地图上先演一段「七派混战 → 绿波洞拜师」，
    // 向之礼 / 封岳 / 钟吾 / 于坤 / 宋蒙 / 武炫按原著上场。QA / webdriver 直接开打。
    if (id === 'xuese' && !G.coopRole && !storySeen('cut:xuesestory')) {
      const xsLines = MAP_STORIES.xuesestory || [];
      if (xsLines.length && !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver))) {
        const stageLive = window.StoryStage && window.StoryStage.canPlay('xuesestory') && window.StoryStage.available()
          && (window.StoryStage.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
          && !G.storyMute;
        if (stageLive) {
          window.StoryStage.start('xuesestory', xsLines, () => { storyMarkSeen('cut:xuesestory'); G.state = 'play'; last = performance.now(); });
          return;
        }
        showLines(xsLines, () => { storyMarkSeen('cut:xuesestory'); G.state = 'play'; last = performance.now(); }, 'map:xuese');
        return;
      }
    }
    // 百药园·绿液区：从血色禁地回来，马师伯「见了鬼」瞪着上交的二十多株灵药，
    // 百药园重新交回韩立手上；他把三株主药苗栽进西北角那一畦、滴下绿液。
    // 灵猿摸进来扒土这一笔是本图 boss 的演绎（见 STAGES.yaopu.canon），演完直接接战。
    if (id === 'yaopu' && !G.coopRole && !storySeen('cut:yaopu')) {
      const ypLines = MAP_STORIES.yaopu || [];
      if (ypLines.length && !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver))) {
        const stageLive = window.StoryStage && window.StoryStage.canPlay('yaopu') && window.StoryStage.available()
          && (window.StoryStage.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
          && !G.storyMute;
        if (stageLive) {
          window.StoryStage.start('yaopu', ypLines, () => { storyMarkSeen('cut:yaopu'); G.state = 'play'; last = performance.now(); });
          return;
        }
        showLines(ypLines, () => { storyMarkSeen('cut:yaopu'); G.state = 'play'; last = performance.now(); }, 'map:yaopu');
        return;
      }
    }
    if (save.settings.autoSave) writeSave();
  }

  function onStoryMapDone(m) {
    // 天澜圣山：剧情演完不当场结算，先把「挡几道雷」这一问摆在面前（P1-4）。
    // 一辈子只此一回 —— save.stakeLog 记的是「做过」，与 seen（记「看过」）分开。
    // 自动化回归下不自动弹（与 Cutscene / Chronicle 同一条约定），走探针显式触发。
    if (m && m.id === 'tianlan' && !stakeDone('tianlan') && stakeAutoOk()) {
      stakeTianlan(function () { finishMap(m); });
      return;
    }
    // 脚本战（m.trial，见 startTrial）：挂 trial 的图剧情演完先给一场小战，不当场结算。
    // 第一张 qixuan 已改为纯剧情、不再挂 trial；此分支留给后续需要「对白后一战」的图。
    if (m && m.trial && !G.coopRole && save.cleared.indexOf(m.id) < 0 && startTrial(m)) return;
    finishMap(m);
  }
  // ---------- 开局教学战 ----------
  // 不是新系统：敌人、掉落、连斩、煞气全走常路，只是把「刷怪调度」整段关掉，
  // 换成脚本点名的几只。清完就地结算，图上的奖励与解锁照旧由 finishMap 给。
  function startTrial(m) {
    const t = m.trial || {};
    const list = (t.enemies && t.enemies.length) ? t.enemies : ['wolf'];
    const n = Math.max(1, t.need || list.length);
    G.trial = { need: n, doneT: 0, hinted: 0 };
    G.state = 'play'; last = performance.now();
    for (let i = 0; i < n; i++) spawnEnemy(list[i % list.length]);
    // 后期剧情图的「对白后一战」沿用同一套脚本战，但文案必须按图走：
    // 不能再对渡劫/斩尸的玩家喊「山道 · 山兽挡路」，那是最出戏的 UI 腔。
    const label = t.label || '山道';
    const unit = t.unit || '山兽';
    // 撑过 / 守阵图的 banner 直接说清目标：不是「清完便可下山」，而是「熬到阵成 / 劫过」。
    const _tb = t.banner || (label + ' · ' + n + ' 只' + unit + '挡路 · ' + (t.tail || '清完便可下山'));
    if (!battleSub('open', { note: _tb })) banner(_tb);
    return true;
  }
  // 教学战的收尾：场上清空后留一小口气（让最后一击的碎屑落完），再进结算
  function updateTrial(dt) {
    const tr = G.trial; if (!tr) return;
    if (G.state !== 'play') return;
    // 撑过模式：胜负由 modeRun 的时钟判，脚本战刷出来的怪只是「劫数 / 追兵」的压力，
    // 清光了也不结算（否则打手快的人反而跳过原著里必须熬过去的那一段）。
    if (G.modeRun) return;
    if (G.enemies.length > 0) return;
    tr.doneT += dt;
    if (tr.doneT > 1.0) {
      const m = G.map;
      G.trial = null;
      if (m && save.cleared.indexOf(m.id) < 0) finishMap(m);
    }
  }
  // 破境剧情图的开场台词：备齐了演正剧（jiedan），没备齐演「点检行囊、石门不落」（jiedan_lock）。
  // 判定口径与破境门完全一致（修为 + 丹药 + 主药 + 灵石），不另立一套标准。
  // 没写专属 lock 台词的破境图（灵界 / 仙界那几张）走中性兜底 —— 宁可少说一句，也绝不能
  // 让「料都没齐」的开场先替玩家把「成了」说出口。
  function storyKeyOf(m, id) {
    if (!m || !m.endLevel) return id;
    const g = breakReqFor(m.endLevel);
    if (!g) return id;
    const lockKey = id + '_lock';
    if (!MAP_STORIES[lockKey]) return id;
    return breakReadyNow(g) ? id : lockKey;
  }
  function storyLinesOf(m, id) {
    if (!m || !m.endLevel) return MAP_STORIES[id];
    const g = breakReqFor(m.endLevel);
    if (!g || breakReadyNow(g)) return MAP_STORIES[storyKeyOf(m, id)];
    const lock = MAP_STORIES[id + '_lock'];
    if (lock) return lock;
    return [
      ['旁白', '他把该备的东西在石台上又点了一遍。'],
      ['韩立', '（还差着。' + (g.from || '') + ' → ' + (g.realm || '') + '，这一步不能这么走。）'],
      ['旁白', '东西一样样收了回去，他转身退回原处。']
    ];
  }
  // 剧情图这一场「到底是哪一版」+ 该不该记账。
  // 口径必须和 storyLinesOf 完全一致，否则会出现「记了 A 版的账、播的却是 B 版」。
  // 料没齐时那段中性兜底（「还差着…」）不是正剧，不记账 —— 备齐了还要再演一次正剧。
  function storySceneOf(m, id) {
    const lines = storyLinesOf(m, id);
    if (!m || !m.endLevel) return { lines: lines, key: 'scene:' + id, lock: false };
    const g = breakReqFor(m.endLevel);
    if (!g || breakReadyNow(g)) return { lines: lines, key: 'scene:' + id, lock: false };
    const lockKey = id + '_lock';
    // lock 一并交出去：这一段不但台词是「没备齐」那一版，分镜也不该演破境异象
    // （雷落屋顶掀、灵气冲顶）。两条链共用一套 steps 会拍出「没成也天雷滚滚」，
    // 舞台另有 stepsLock 时按这个开关换。
    return MAP_STORIES[lockKey] ? { lines: lines, key: 'scene:' + lockKey, lock: true }
      : { lines: lines, key: null, lock: true };
  }
  function startOutro() {
    const m = G.map; if (!m) return;
    // 收场键与洞府回顾共用一份（outroKeyOf）：两边各写一份三元式，改一边就会串场
    let key = outroKeyOf(m);
    // 收场追袭 Boss（m.outroBoss，如燕家堡·王蝉血云追袭）：对白只演到「报上名字」，
    // 中间那一场真打落在 beginOutroBoss；打退后再回到这里（G.outroPhase===1）改播第二段收场。
    const ob = (m.outroBoss && m.outroBoss.boss) ? m.outroBoss : null;
    if (ob && G.outroPhase === 1) {
      G.outroPhase = 2;
      key = ob.outro || (key + '_b');
    }
    // 地火之屋：击败 Boss 后的台词按「是否已具备筑基条件」分流。
    // 原著里地火之屋是筑基门槛，玩家到此未必真到了筑基 —— 不能一概说「筑基已成」。
    // 已具备筑基之物（或早已筑基）→ 正常结局台词；否则 → 勉励台词，且下一章依旧锁着。
    if (m.id === 'zhuji' && MAP_STORIES['zhuji_out']) {
      const bg = m.endLevel ? breakReqFor(m.endLevel) : null;
      if ((save.cultivate.level || 1) >= 36) {
        // 提前已筑基：省略进阶剧情，直接进「被发现已筑基」的对白（原著里李化元当场点破）
        key = 'zhuji_out_ready';
      } else if (breakReadyNow(bg)) {
        // 已备齐（修为已达炼气期十三层 + 破境之物齐）：先问玩家是否就此突破（成败各凭把握）
        key = 'zhuji_out_ask';
      } else if (bg && !breakLevelOk(bg)) {
        // 修为未达当前境界巅峰（如尚未炼气期十三层）：丹药齐了也冲不动 → 勉励厚实根基 + 锁后章
        key = 'zhuji_out_lock_lv';
      } else {
        // 修为到了但破境之物不齐：勉励备齐 + 锁后章
        key = 'zhuji_out_lock';
      }
    }
    const lines = key && MAP_STORIES[key];
    // 共斗中的客机不再自己播一遍收尾对话：房主那段已经通过对话同步过来了。
    // （onEnd 收到 'win' 会走到这里；若再 showLines 一次，客机就得在房主点完之后
    //  再点第二遍才进结算 —— 这正是用户报的那个 bug。）
    // 奖励与结算照常走 finishMap，一样不少。
    if (lines && G.coopRole === 'client' && G.coopShared) { finishMap(m); return; }
    if (lines) {
      // 收场台词同样只念一次：重刷已通过的图，直接进结算。
      // 例外：zhuji_out_ask 是「要不要就此破境」的抉择，跳过去等于替玩家做了决定，故每次都问。
      const askBreak = (key === 'zhuji_out_ask');
      const outroKey = 'outro:' + key;
      if (!askBreak && storySeen(outroKey)) { finishMap(m); return; }
      // 收场同样可以走主画布剧情层：只要 STAGES 里给这个 key 铺了布景
      // （目前是 bianjie_out）。没铺段的图照旧 showLines，一遍对话进结算。
      const stageOutro = window.StoryStage && window.StoryStage.canPlay(key)
        && window.StoryStage.available()
        && (window.StoryStage.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
        && !G.storyMute;
      if (stageOutro) {
        // 抉择那一条不能直接 finishMap —— 那等于替玩家答了「要不要就此破境」。
        // 剧情层收干净之后再弹面板；askBreak 照旧不 markSeen（每次都要问）。
        const afterStage = askBreak
          ? () => zhujiAskBreak(m)
          : () => {
              storyMarkSeen(outroKey);
              // 第一段收场收干净之后再起追袭战（G.outroPhase 0→1），打退回来走第二段收场再结算
              if (ob && G.outroPhase === 0) { beginOutroBoss(m, ob); return; }
              finishMap(m);
            };
        window.StoryStage.start(key, lines, afterStage);
        return;
      }
      G.state = 'dialog';
      // 「已备齐破境之物」分支：播完询问对白后，让玩家自己选「进阶 / 暂不进阶」
      const onEnd = askBreak
        ? () => zhujiAskBreak(m)
        : () => {
            storyMarkSeen(outroKey);
            if (ob && G.outroPhase === 0) { beginOutroBoss(m, ob); return; }
            finishMap(m);
          };
      showLines(lines, onEnd, 'outro:' + m.id);
    } else finishMap(m);
  }
  // 收场追袭战（m.outroBoss）：收场对白演到一半，把原著里那一场真打交回战斗层。
  // 不另立系统：敌人、招式表、护体灵光、掉落、结算全走 spawnBossFrom + onBossDead 常路；
  // 打退后照旧 vacuumT → startOutro()，这一次 G.outroPhase===1 改播第二段收场（ob.outro）再结算。
  function beginOutroBoss(m, ob) {
    G.outroPhase = 1;
    G.enemies.length = 0; G.ebullets.length = 0;
    G.vacuumT = 0; G.pendingEnding = false;
    G.state = 'play'; last = performance.now();
    // 第二阵按 extraHp / extraDmg 打折（连战不该比首阵更厚），招式表走专属「血云追袭」
    spawnBossFrom(ob.boss, true, 'outro');
  }
  // 地火之屋·已备齐破境之物：让玩家自行决定是否突破
  function zhujiAskBreak(m) {
    const gate = m.endLevel ? breakReqFor(m.endLevel) : null;
    const rate = gate ? Math.round(breakSuccessRate(gate) * 100) : 0;
    showChoice(
      '丹药、主药、灵石皆已备齐，冲关把握约 ' + pctCheng(rate) + '。是否就此借地火之屋的火脉冲关？',
      [{ t: '就此进阶', v: 'yes' }, { t: '暂不进阶·回洞府', v: 'no' }],
      (v) => {
        if (v === 'yes') zhujiCommitBreak(m, gate);
        else gotoZhujiCave();   // 不突破 → 回洞府继续修行打怪备取破境之物
      }
    );
  }
  // 地火之屋·玩家选择突破：跑真实破境（含成败），成败分别走不同对白与去处
  function zhujiCommitBreak(m, gate) {
    if (!gate) { finishMap(m); return; }
    breakSceneThen(gate, (g, ok) => {
      // 成败两条收场都走剧情层（STAGES 里有段才走）。原先这里直接 showLines ——
      // 玩家在 _ask 里选了「就此进阶」，也就是主线唯一那条通关路，反倒看不到分镜。
      const outKey = ok ? 'zhuji_out' : 'zhuji_out_fail';
      const outLines = MAP_STORIES[outKey];
      const outNext = ok ? () => finishMap(m) : () => gotoZhujiCave();
      const canStage = outLines && window.StoryStage && window.StoryStage.canPlay(outKey)
        && window.StoryStage.available()
        && (window.StoryStage.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
        && !G.storyMute;
      if (canStage) {
        window.StoryStage.start(outKey, outLines, () => {
          storyMarkSeen('outro:' + outKey);
          outNext();
        });
      } else if (outLines) {
        showLines(outLines, outNext, ok ? 'zhuji:success' : 'zhuji:fail');
      } else outNext();
      G.breakCaveId = null;   // 破境结算后清空「出关洞府」上下文
    });
  }
  // 退回内门洞府（地火之屋的归属洞府）；若尚未开启则一并开通，保证「回到洞府界面」可达
  function gotoZhujiCave() {
    const c = 'cuiping';
    if ((save.caves || []).indexOf(c) < 0) { save.caves.push(c); writeSave(); }
    openCave(c);
  }
  function isFirstClear(m) { return save.cleared.indexOf(m.id) < 0; }
  function unlockNext(m) {
    if (!m || !m.next) return null;
    if (save.unlocked.indexOf(m.next) >= 0) return null;
    save.unlocked.push(m.next);
    const nm = MAPS.find(x => x.id === m.next);
    return nm || null;
  }
  function finishMap(m) {
    if (!m) return;
    addErosDays(EROS_DAYS.finish);   // 打穿一张图是一件完整的事，另记一日
    // 天人有五衰：每打通一张图，压在身上的衰消一层（X2C327「只能扛」——扛完才过去）
    if (wuLayers() > 0) {
      const st = wuState();
      st.n = Math.max(0, st.n - 1);
      if (st.n === 0) banner('五衰尽去 · 这一层总算熬过去了');
      writeSave();
    }
    syncCultivate();
    // 这张图是不是「大境界破境图」：endLevel 恰好是一道大境界门（地火之屋筑基 / 天星城结丹 …）
    const breakGate = m.endLevel ? breakReqFor(m.endLevel) : null;
    // 有些图通关本身就是一次境界跃迁（地火之屋炼丹筑基 / 洞府闭府结丹）。
    // 这类突破必须落在「图打通之后」，不能一进门就把人抬上去 —— 门还没进就筑基，说不过去。
    // 但若这张图正是大境界破境图，则境界不在此刻落地，改为「先演一段剧情、演完再破」，见文末。
    let realmUp = null;
    if (m.endLevel && m.endLevel > (save.cultivate.level || 1) && !breakGate) {
      const prevName = realmName(save.cultivate.level || 1);
      save.cultivate.level = m.endLevel;
      save.cultivate.xp = 0;
      if (G.player) {
        G.player.level = m.endLevel;
        G.player.next = xpNeed(m.endLevel);
        checkRealm(true);
        recalcMaxhp();
        if (G.player.hp > G.player.maxhp) G.player.hp = G.player.maxhp;
      }
      if (m.endLevel > (save.best.level || 1)) save.best.level = m.endLevel;
      if (realmName(m.endLevel) !== prevName) realmUp = realmName(m.endLevel);
    }
    const first = isFirstClear(m);
    if (first) save.cleared.push(m.id);
    // 再战把这张图打穿了：上一次道陨掉的道具原物奉还。灵石不在此列。
    const reclaimed = reclaimLost(m.id);
    G.reclaimedLost = reclaimed;
    // 黄枫谷·山门：升仙令配发的筑基丹，当场被叶师叔换走（原著因果）。
    // 对话白纸黑字写「配发筑基丹一枚」又「丹归叶师叔」，储物袋必须真的收到、又真的失去；
    // 一次结清，且记入 save.met，重进此图绝不重复给/拿（不会凭空多/少一枚）。
    if (m.id === 'huangfeng' && first && (save.met || []).indexOf('hf_zhuji') < 0) {
      const zj = Items.get('zhuji');
      if (zj) {
        addToBag(zj, { silent: true });                                          // 配发一枚
        save.inventory.zhuji = Math.max(0, (save.inventory.zhuji || 0) - 1);     // 叶师叔当场换走
        save.totalItems = Math.max(0, (save.totalItems || 0) - 1);
        (save.met = save.met || []).push('hf_zhuji');
      }
    }
    checkLiUnlock();
    checkPetRelease(m);
    checkMateLeave(m);
    // 剧情图与坊市不吃难度加成
    const isFight = m.type === 'combat' || m.type === 'boss';
    const d = isFight ? (G.diff || DIFFICULTIES[0]) : DIFFICULTIES[0];
    // 难度记录（仅战斗类）
    let newDiff = false;
    if (isFight) {
      if (!save.diffClear[m.id]) save.diffClear[m.id] = {};
      if (!save.diffClear[m.id][d.id]) { save.diffClear[m.id][d.id] = true; newDiff = true; }
    }
    const nr = m.reward || {};
    const gained = { stones: 0, items: [], mats: [], pets: [], mates: [] };
    if (first) {
      const st = Math.round((nr.stones || 0) * (d.stone || 1));
      if (st) { save.stones = (save.stones || 0) + st; gained.stones = st; }
      if (nr.items) for (const id of nr.items) {
        const it = Items.get(id);
        if (!it) continue;
        if (isGatePill(it.id)) addToBag(it, { silent: true });
        else applyItem(it, { silent: true, noRun: true });
        gained.items.push(it);
      }
      // 剧情给的灵宠
      if (nr.pets) for (const pid of nr.pets) { if (addPet(pid) === 'ok') gained.pets.push(pid); }
      // 剧情给的同伴：走到哪儿，跟到哪儿
      if (nr.mates) for (const mid of nr.mates) { if (addMate(mid) === 'ok') (gained.mates = gained.mates || []).push(mid); }
      // 剧情给的封印（被人打残、封了修为）
      if (nr.seal) save.sealed = Object.assign({}, nr.seal);
      if (nr.unseal) save.sealed = null;
      // 章节只赠药材，不赠成丹 —— 丹要自己开炉
      if (nr.mats) for (const mm of nr.mats) {
        const it = Items.get(mm[0]);
        if (!it) continue;
        save.inventory[it.id] = (save.inventory[it.id] || 0) + mm[1];
        save.totalItems = (save.totalItems || 0) + mm[1];
        gained.mats.push({ item: it, n: mm[1] });
      }
      // 批量成品（古长老袖里那五枚降尘丹之类）：只入袋，不当场服下
      if (nr.grants) for (const g of nr.grants) {
        const it = Items.get(g[0]);
        if (!it) continue;
        const n = g[1] || 1;
        save.inventory[it.id] = (save.inventory[it.id] || 0) + n;
        save.totalItems = (save.totalItems || 0) + n;
        gained.mats.push({ item: it, n: n });
      }
    } else if (newDiff && nr.stones) {
      // 重刷时首次拿下更高难度：补一份灵石
      const st = Math.round((nr.stones || 0) * 0.35 * (d.stone || 1));
      save.stones = (save.stones || 0) + st; gained.stones = st;
    }
    // Boss 战法彩头（AF 版）：一局里可能有多条（主线 + 续战 + 同场强敌 + 追兵），各记各的账。
    // 这张图首通、且该条达成条件 -> 只领一次（主线记 save.bossBadges[图id]，其余记 save.bossBadges[图id#名]）。
    {
      const _list = (G.badgeList && G.badgeList.length) ? G.badgeList : (G.badgePending ? [G.badgePending] : []);
      for (const _bb of _list) {
        if (!_bb || _bb.mapId !== m.id) continue;
        const _key = _bb.key || m.id;
        if (first && _bb.ok && !(save.bossBadges && save.bossBadges[_key])) {
          save.bossBadges = save.bossBadges || {};
          const _matId = _bb.mat && _bb.mat[0], _matN = (_bb.mat && _bb.mat[1]) || 0;
          save.bossBadges[_key] = { l: _bb.l, st: _bb.st || 0, mat: _matId || '', n: _matN, at: _bb.at || Date.now() };
          _bb.claimed = true;
          if (_bb.st) { save.stones = (save.stones || 0) + _bb.st; gained.stones += _bb.st; }
          if (_matId && _matN) {
            const _mi = Items.get(_matId);
            if (_mi) {
              save.inventory[_mi.id] = (save.inventory[_mi.id] || 0) + _matN;
              save.totalItems = (save.totalItems || 0) + _matN;
            }
          }
        } else if (_bb.ok) {
          // 重打再达成 / 此前已领过：不重复发，面板仍标「已领过」
          _bb.repeat = true;
        }
      }
    }
    // 剧情图通关 → 成为洞府（安全屋，此后不再有妖物）
    let cave = null;
    if (m.cave && CAVES[m.cave] && save.caves.indexOf(m.cave) < 0) {
      save.caves.push(m.cave);
      cave = CAVES[m.cave];
    }
    // 拿到可移栽的灵药，当场留一株作种入园（原著：绿液移药，此后定期可采）
    {
      const _tr = autoTransplant(true);
      if (_tr.length) gained.transplants = _tr;
    }
    // 古传送阵：CH361 救下的蒙面女子实为南宫屏（即改容的南宫婉），真元被吸干，修为从筑基中期跌到炼气三四层。
    // 跌境界是真事，不是「只空了法力」；游戏取 Lv7 映射炼气四层。恢复不走打怪，走「回洞府闭关 + 大量服食丹药」，见 REBUILD_STAGES。
    if (m.id === 'guchuan' && !save.wounded && !save.woundedDone) {
      const lv0 = save.cultivate.level || 1;
      if (lv0 > 7) {
        save.wounded = { to: lv0, mult: 1 };
        save.woundedDone = true;   // 一次性代价：重修补回修为后再进这张图，不会再跌第二回
        // 炼气期四层在境界表里是 Lv7（Lv4 只是「炼气期二层」），别按数字直觉写 4
        save.cultivate.level = 7;
        save.cultivate.xp = 0;
        // 「历史最高」也一并压下去：洞府与属性面板都是取 max(修为, 最高) 显示境界，
        // 不压的话跌了也看不出来，还会被当成本境去算功法位与装配。
        save.best.level = 7;
        if (G.player) { G.player.level = 7; G.player.next = xpNeed(7); checkRealm(true); recalcMaxhp(); G.player.hp = G.player.maxhp; }
        G.woundedNote = '修为受创 · 跌回炼气期四层（原著如此）。回小寰岛洞府闭关重修，方能一层层补回';
      }
    }
    // 太南小会散场后，后巷才会有人（原著那两个散修际遇挂在小会上，坊市里刷不出人）
    if (m.id === 'tainan' && save.unlocked.indexOf('heixiang') < 0) save.unlocked.push('heixiang');
    // 入落云宗（只是领了差事、分到天泉峰）后，药园那段支线才开；药园通关即成本命洞府（原著第 603-604 章）
    if (m.id === 'luoyun' && save.unlocked.indexOf('luoyunyaoyuan') < 0) save.unlocked.push('luoyunyaoyuan');
    // 结婴在洞府里进行：若玩家跳过了药园支线，这里兜底把洞府补开，免得无洞府可归
    if (m.id === 'jieying' && save.caves.indexOf('luoyun') < 0) save.caves.push('luoyun');
    // 破境图：物事齐了才谈冲关；冲关还可能失败 —— 解锁下一图要等「真的破了」才给
    // alreadyPast：早已站在这道门之后（如重打这张破境图），不再重复冲关，也不因「没带丹」被反锁
    const alreadyPast = !!(m.endLevel && (save.cultivate.level || 1) >= m.endLevel);
    const isGate = !!(breakGate && !alreadyPast);
    const missGate = isGate ? breakMissing(breakGate) : [];
    const breakReady = isGate ? missGate.length === 0 : true;
    const blocked = !!(isGate && !breakReady);
    // 三关试炼（20261219I）：未破关（石门未闭 / 丹药未齐）不发星；其余按本局统计记最好成绩
    G.trialResult = isBattleRunMap(m) ? evalTrials(m, blocked) : null;
    // 本命法相（20261219J）：首通带首领的战斗图，以其形炼一尊法相（落 save.phases，只成一次）；
    // 未破关（石门未闭 / 丹药未齐）不算斩了首领，不铸。
    G.phaseNew = null;
    if (!blocked && save.phases && !save.phases[m.id] && isBattleRunMap(m) && (m.boss || m.extraBoss || m.outroBoss)) {
      const bn = (m.boss && m.boss.name) || (m.extraBoss && m.extraBoss.name) || (m.outroBoss && m.outroBoss.name) || m.name || m.id;
      save.phases[m.id] = { n: bn, at: Date.now() };
      G.phaseNew = { id: m.id, name: bn, n: phaseCount() };
    }
    save.wins++;
    // 同行纪：这一图算不算「一起走过」。关没闭成（物事未齐）不算 —— 人还在图里耗着。
    // 放在 save.wins 之后、showVictory 之前：那时随行者台账（save.pet / save.mate）还是本图的。
    if (!blocked) bumpTogether(m);
    // 打完一张图：只留三门最精的功法带去下一张，余者散去（剧情传世功法除外）
    G.lastPrune = pruneSkillsTop3();
    if (isGate) {
      const lvMiss = missGate.some(m => m.kind === 'level');
      G.victoryNote = blocked
        ? (lvMiss
            ? ('修为未达 ' + (breakGate.from || '') + ' · 先厚实根基，再回此图冲关')
            : ('破境之物未齐（还差 ' + missGate.length + ' 样）· 集齐了再来此图冲关'))
        : ('破境之物已齐 · 就地冲关（持丹 ' + breakGatePills(breakGate) + ' 枚 · 把握 ' + pctCheng(breakSuccessRate(breakGate) * 100) + '）');
    } else {
      G.victoryNote = '';
    }
    if (blocked) {
      G.breakPending = breakGate;
      save.mapId = m.id;
      // 关没闭成：结局标题不能还写「结丹已成」。图里配了专用文案就用，没配则给中性兜底。
      G.victoryTitle = m.clearTitleLock || (m.name + ' · 未了');
      G.victoryDesc = m.clearDescLock || '这一趟没走到那一步 —— 该备的还没备齐。';
      writeSave();
      showVictory(m, gained, null, cave, newDiff, realmUp);
      return;
    }
    if (!isGate) {
      const newly = unlockNext(m);
      save.mapId = m.next || m.id;
      writeSave();
      showVictory(m, gained, newly, cave, newDiff, realmUp);
      return;
    }
    // 冲关演出 → 成则破境并解锁下一图；败则丹药散尽、原地再来
    writeSave();
    breakSceneThen(breakGate, (g, ok) => {
      // 先诚实地把这一炉的结果说完，再进结算界面。
      // 结丹：结成了播 jiedan_win，散了播 jiedan_fail（第386章两种都有）；没配结尾台的图照旧直接结算。
      const after = () => {
        let newly = null;
        if (ok) {
          newly = unlockNext(m); save.mapId = m.next || m.id;
          // 有专属结局台词的图（结丹），结局已经说清了，别再叠一句「持丹 1 枚 · 把握五成」的旁注
          if (MAP_STORIES[m.id + '_win']) G.victoryNote = '';
        } else {
          G.breakPending = g; save.mapId = m.id;
          // 冲关未成：标题同样不许留「已成」。配了专用文案就用，没配则给中性兜底。
          G.victoryTitle = m.clearTitleFail || (m.name + ' · 冲关未成');
          G.victoryDesc = m.clearDescFail || '这一炉没成。';
          // 失败时更不能留着「破境之物已齐 · 就地冲关」那句 —— 刚才那一炉已经散了
          G.victoryNote = m.clearTitleFail ? '' : '冲关失败 · 丹药散尽，另备丹药再来此图';
        }
        writeSave();
        showVictory(m, gained, newly, cave, newDiff, ok ? realmName(g.lv) : null);
      };
      const tail = MAP_STORIES[m.id + (ok ? '_win' : '_fail')];
      if (tail && tail.length) {
        G.state = 'dialog';
        showLines(tail, after, 'break:' + m.id + ':' + (ok ? 'win' : 'fail'));
      } else after();
    });
  }
  function showVictory(m, gained, newly, cave, newDiff, realmUp) {
    G.state = 'victory';
    killSceneHide();   // 伏诛定格只留在战斗那一拍，不压在结算面板上
    settleInit();   // 结算小舞台：两人可以在左下角这块自由走动
    // 双人联机：房主通关 = 共享胜利，把战果（击杀/时长）广播给客机，让双方结算界面一致
    if (G.coopRole === 'host' && window.Coop && !G._endSent) { G._endSent = true; window.Coop.sendEnd('win'); }
    // 共斗通关记一场（两边各记各的）：默契里那行「并肩 N 场」就是它，只作纪念不参与数值
    if (G.coopShared) addCoopWin();
    Sfx.win();
    // 破境图有三种结局（石门未闭 / 冲关未成 / 成了），标题与描述按实际结果走，不搞一律「已成」
    const vTitle = G.victoryTitle || m.clearTitle || (m.name + ' · 已了');
    const vDesc = G.victoryDesc || m.clearDesc || '所得已入储物袋。';
    if (elVictoryTitle) elVictoryTitle.textContent = vTitle;
    if (elVictoryDesc) {
      const base = vDesc;
      // 剧情图 / 坊市没有「打完一场收功法」这回事，别把注脚塞进结局文气里
      const pruneNote = ((m.type === 'story' || m.type === 'market') ? '' : ((G.lastPrune && G.lastPrune.cut > 0) ? '　功法已敛 · 只留三门最精' : ''));
      const bn = G.victoryNote ? ('　' + G.victoryNote) : '';
      const wn = G.woundedNote ? ('　' + G.woundedNote) : '';
      elVictoryDesc.textContent = (realmUp ? ('境界已进 · ' + realmUp + '　') : '') + base + pruneNote + bn + wn;
    }
    G.victoryTitle = ''; G.victoryDesc = '';   // 一张图一套结局，用过即清，别带到下一张
    if (elVictoryStats) elVictoryStats.style.display = (m.type === 'story' || m.type === 'market') ? 'none' : 'flex';
    elVTime.textContent = fmtTime(G.time); elVKills.textContent = G.kills; elVLevel.textContent = curRealmLabel();
    renderVictoryTrials();
    renderVictoryPhase();
    renderVictoryLoot(gained, newly, cave, newDiff);
    G.badgePending = null;   // 彩头面板用过即清；本条账本 G.badgeList 留到下一局开场再清（进图 resetRun / 主线出场都会清）
    // 高光纪年卡：结丹 / 结婴 / 飞升灵界 / 道天大劫 —— 原著里最重的四笔，
    // 落到界面上原来只有一段对白加这块结算面板。这里补一场卷轴题款，压在结算之上演，
    // 演完或收起点掉才看战果（它 pointer-events 全吞，不会误触底下的按钮）。
    // 破境图只在真成了时才演：冲关未成还铺一张「结丹」的题款，等于骗人。
    const chronOk = !m.endLevel || !!realmUp || !breakReqFor(m.endLevel);
    if (chronOk && window.Chronicle && window.Chronicle.ids().indexOf(m.id) >= 0) chroniclePlay(m.id);
    elVictory.style.display = 'flex';
    refreshTitle();
  }
  function renderVictoryLoot(gained, newly, cave, newDiff) {
    if (!elVictoryLoot) return;
    const counts = {};
    for (const id of G.runLoot) counts[id] = (counts[id] || 0) + 1;
    let rows = Object.keys(counts).map(id => {
      const it = Items.get(id); if (!it) return '';
      const r = RARITY[it.rarity];
      return '<div class="lootrow"><b style="color:' + r.color + '">[' + r.name + '] ' + it.name + '</b><span>×' + counts[id] + '</span></div>';
    }).join('');
    if (G.matGain) rows += '<div class="lootrow"><b style="color:#9fe0c0">杂材 · 草药矿石灵物</b><span>×' + G.matGain + '</span></div>';
    let extra = '';
    if (gained) {
      if (gained.stones) extra += '<div class="lootrow reward"><b>灵石入袋</b><span>+' + gained.stones + '</span></div>';
      for (const it of gained.items) {
        const r = RARITY[it.rarity];
        extra += '<div class="lootrow reward"><b style="color:' + r.color + '">' + it.name + '</b><span>章节赠予</span></div>';
      }
      const trIds = (gained.transplants || []).map(x => x.id);
      for (const mm of (gained.mats || [])) {
        const r = RARITY[mm.item.rarity];
        const planted = trIds.indexOf(mm.item.id) >= 0;
        extra += '<div class="lootrow reward"><b style="color:' + r.color + '">' + mm.item.name + '</b><span>药材 ×' + mm.n +
          (planted ? ' · 留种入药圃 ×1' : '') + '</span></div>';
      }
      for (const tm of (gained.transplants || [])) {
        // 战利品里当场留种的，已在上面那行标过，不重复列
        if ((gained.mats || []).some(x => x.item.id === tm.id)) continue;
        extra += '<div class="lootrow reward"><b style="color:#9fe0c0">移栽 · ' + tm.name + '</b><span>留种 ×1 入药圃</span></div>';
      }
    }
    // Boss 战法彩头（AF 版）：达成并首通领取 / 已领过 / 未成，三种都写人话；一局多条逐条列
    {
      const _list = (G.badgeList && G.badgeList.length) ? G.badgeList : (G.badgePending ? [G.badgePending] : []);
      for (const _bb of _list) {
        if (!_bb) continue;
        const _mi = (_bb.mat && _bb.mat[0]) ? Items.get(_bb.mat[0]) : null;
        const _matN = (_bb.mat && _bb.mat[1]) || 0;
        const _gain = (_bb.st ? '灵石 +' + _bb.st : '') + (_mi ? ((_bb.st ? ' · ' : '') + _mi.name + ' ×' + _matN) : '');
        const _who = (_bb.role && _bb.role !== 'main') ? ('（' + (_bb.name || '') + '）') : '';
        if (_bb.ok && _bb.claimed) extra += '<div class="lootrow reward"><b style="color:#ffd88a">破法 · ' + _bb.l + _who + '</b><span>彩头达成 · ' + (_gain || '已记入战绩') + '</span></div>';
        else if (_bb.ok) extra += '<div class="lootrow reward"><b style="color:#ffd88a">破法 · ' + _bb.l + _who + '</b><span>彩头已领过（每图只领一次）</span></div>';
        else extra += '<div class="lootrow"><b style="color:#8b96a6">破法 · ' + _bb.l + _who + '</b><span>彩头未成 · 重打可再试</span></div>';
      }
    }
    const dm = (G.map && (G.map.type === 'combat' || G.map.type === 'boss')) ? (G.diff || DIFFICULTIES[0]) : DIFFICULTIES[0];
    if (G.pickLeft > 0) {
      extra += '<div class="lootrow"><b style="color:#8b96a6">视野外未及拾取</b><span>' + G.pickLeft + ' 件 · 留在原地</span></div>';
    }
    if (G.reclaimedLost && G.reclaimedLost.items > 0) {
      extra += '<div class="lootrow reward"><b style="color:#ffd24a">寻回前番失落</b><span>道具 ×'
        + G.reclaimedLost.items + '（' + G.reclaimedLost.kinds + ' 味）· 原物奉还</span></div>';
    }
    if (dm.id !== 'easy') {
      extra += '<div class="lootrow reward"><b style="color:' + dm.color + '">' + dm.name + '</b><span>难度加成已并入</span></div>';
    }
    let nextLine = '';
    if (cave) nextLine += '<div class="loottotal newmap">洞府已开 · ' + cave.name + '（' + cave.pos + '）可静修、炼丹、炼器</div>';
    if (newly) nextLine += '<div class="loottotal newmap">新图解锁 · ' + newly.name + '（' + newly.pos + '）</div>';
    else if (G.map && !G.map.next && !G.map.side) nextLine += '<div class="loottotal newmap">乱星海已尽 · 回天南的那条路，留待下一部</div>';
    // 计数要把「章节赠予」也算进去，不然剧情图会显示「所得 0 件」却列着四行
    const giftN = gained
      ? ((gained.items ? gained.items.length : 0) + (gained.mats || []).reduce((a, x) => a + (x.n || 0), 0))
      : 0;
    elVictoryLoot.innerHTML =
      '<div class="loottitle">此行所得 ' + (G.runLoot.length + G.matGain + giftN) + ' 件'
        + (dm.id !== 'easy' ? '　<span class="dl-tag" style="color:' + dm.color + '">' + dm.name + '</span>' : '') + '</div>' +
      (rows || (extra ? '' : '<div class="lootrow muted">未拾得道具</div>')) +
      extra +
      '<div class="loottotal">储物袋累计 ' + (save.totalItems || 0) + ' 件 · 灵石 ' + (save.stones || 0) + '</div>';
    if (elVictoryNext) elVictoryNext.innerHTML = nextLine;
  }
  // 标题页统计：原来十一项用「·」串成两行长句，在 393 宽上要折三到四行，读起来是流水账。
  // 改成两列 key-value：字段名与数值各占一边，扫一眼就能对上，行数也固定。
  function tsRow(k, v, wide) {
    return '<div class="ts-row' + (wide ? ' wide' : '') + '"><i>' + k + '</i><b>' + v + '</b></div>';
  }
  // 首页只报「生涯累计」与「收集进度」——玩家真正关心的是这一世走到哪了，
  // 不是上一局打了多少。单局最高（best）留在结算页，不再占首页。
  function refreshTitle() {
    if (elBest) {
      const rp = rebirthPool();
      elBest.innerHTML =
        '<div class="ts-hd">生涯</div><div class="ts-grid">' +
        tsRow('累计斩敌', (save.totalKills || 0).toLocaleString('en-US')) +
        tsRow('修行时长', fmtSpan(save.playTime || 0)) +
        tsRow('通关', save.wins + ' 次') +
        tsRow('最高境界', stageLabel({ level: save.best.level || 1 })) +
        (rp.cycles ? tsRow('轮回余荫', '第 ' + rp.cycles + ' 世 · 已加成', true) : '') +
        '</div>';
    }
    if (elTitleBag) {
      const m = MAPS.find(x => x.id === (save.mapId || 'qixuan')) || MAPS[0];
      const main = MAPS.filter(x => !x.side);
      const clearedMain = main.filter(x => (save.cleared || []).indexOf(x.id) >= 0).length;
      const cs = save.cultivate.skills || {};
      const skillN = Object.keys(cs).filter(k => (cs[k] || 0) > 0).length;
      const skillAll = (window.SKILLS || []).length;
      const caveAll = Object.keys(CAVES || {}).length;
      const wanAll = (window.ALL_ITEMS || []).filter(i => i && i.rarity === 5 && i.unique);
      const inv = save.inventory || {};
      const wanN = wanAll.filter(i => inv[i.id]).length;
      elTitleBag.innerHTML =
        '<div class="ts-hd">道途</div><div class="ts-grid">' +
        tsRow('当前境界', curRealmLabel()) +
        tsRow('破关', clearedMain + '/' + main.length) +
        tsRow('功法', skillN + '/' + skillAll) +
        tsRow('洞府', (save.caves || []).length + '/' + caveAll) +
        tsRow('万灵榜', wanN + '/' + wanAll.length) +
        tsRow('法器', equippedCount() + '/4') +
        tsRow('灵石', (save.stones || 0).toLocaleString('en-US')) +
        tsRow('储物袋', (save.totalItems || 0) + ' 件') +
        tsRow('现处', m.name, true) +
        '</div>';
    }
  }
  function autoSave() {
    if (!save.settings.autoSave) return;
    if (G.time - (G.lastAutoSave || 0) < 2) return;
    G.lastAutoSave = G.time;
    writeSave();
  }
  function manualSave() {
    if (!save.settings.manualSave) { notify('手动存档已关闭'); return false; }
    writeSave();
    syncSaveHint();
    notify('已手动存档');
    return true;
  }
  // 画面震动：默认跟随系统的「减少动态效果」；玩家手动勾/取消过就固定下来，不再被系统覆盖。
  // 震屏只在 render() 里乘一次系数，不改各处 G.shake 的赋值 —— 那些数值还牵着打击感调参。
  const _reduceMQ = (typeof window.matchMedia === 'function')
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function shakeOn() {
    const st = save.settings || {};
    if (st.shakeSet) return st.shake !== false;
    return !(_reduceMQ && _reduceMQ.matches);
  }
  // 「上次存档」：只读一个墙钟键，不参与存档内容，所以不会打乱 writeSave 的跳过判断。
  // 玩家真正想知道的是「我刚玩的这几分钟到底进没进存档」，一个绝对时间比不上相对时间好读。
  function syncSaveHint() {
    if (!elSaveHint) return;
    let at = 0;
    try { at = +localStorage.getItem(SAVE_AT_KEY) || 0; } catch (e) {}
    if (!at) { elSaveHint.textContent = '存档含道具与加成，跨地图保留'; return; }
    const mins = Math.floor((Date.now() - at) / 60000);
    const when = mins < 1 ? '刚刚' : (mins < 60 ? mins + ' 分钟前' : (Math.floor(mins / 60) + ' 小时前'));
    elSaveHint.textContent = '上次存档：' + when + ' · 含道具与加成';
  }
  function syncSettingsUI() {
    if (elAutoSaveChk) elAutoSaveChk.checked = !!save.settings.autoSave;
    if (elManualSaveChk) elManualSaveChk.checked = !!save.settings.manualSave;
    if (elSaveNowBtn) { elSaveNowBtn.disabled = !save.settings.manualSave; elSaveNowBtn.style.opacity = save.settings.manualSave ? 1 : 0.45; }
    if (elShakeChk) elShakeChk.checked = shakeOn();
  }
  // 图标位：把 emoji 包进固定宽度的槽再跟文字
  // 依据：同为 17px 字号，各 emoji 墨迹宽实测 9–24px（🗡 9 / 🗺 24，差 2.67 倍）。
  // 不固定宽度时，同一列里每一行的名字左边缘会差出一个字符，整列看起来是斜的。
  function ico(x) { return '<i class="ico">' + (x || '·') + '</i>'; }
  // ---------- 战斗字幕（原著字幕条 · 20261219G） ----------
  // 战斗地图（combat / boss / chase）进行中，底部 #bsub 按战斗进程显示所在地图的原著字幕：
  // 核心事件 / 原话对白 / 原著描述 / 经典金句 / Boss 名言。数据真源 js/battlesub.js（83 图）。
  // 进程键：open 开场 / mid 中段 / boss 现身 / extra 续战 / phase2 二阶段 / break 破绽断招 /
  //         chase 追兵 / escape 脱身 / kill 伏诛 / clear 收场。
  // 分工：#banner 仍给拾取/坊市/洞府/破境/通用提示；本图战斗里旧战斗弹幕（现身/二阶段/断招/
  // 伏诛/追兵/精英/倒地/守阵进度…）全部改走这里 —— battleSub 放原著字幕，bsubNote 只在
  // 字幕条下沿补一行战况小字（不再用整条横幅喊机制）。
  // 战斗字幕（2026-12-21）：同一条字幕在一场战斗内只出现一次 —— 用过的下标记在 st.used，
  // 绝不回头轮转重播；本进程的专属句用尽后，才按这张表向相邻进程借句；整张图都用尽就宁可不显示。
  // clear / escape 留到最后再借（kill 列在 mid 之后），保证收场那两句不会被中途的击杀/断招先吃掉。
  const BSUB_FB = {
    open: ['open', 'mid'], mid: ['mid'], boss: ['boss', 'extra', 'phase2', 'mid'],
    extra: ['extra', 'boss', 'phase2', 'mid'], phase2: ['phase2', 'boss', 'mid'],
    break: ['break', 'phase2', 'mid'], chase: ['chase', 'boss', 'phase2', 'mid'],
    escape: ['escape', 'mid', 'boss'], kill: ['kill', 'boss', 'extra', 'phase2', 'mid', 'clear'],
    clear: ['clear', 'mid', 'kill', 'escape', 'boss']
  };
  const BSUB_MS = { open: 5200, mid: 5600, boss: 5600, extra: 5600, phase2: 5000, break: 4200, chase: 5000, escape: 5600, kill: 5200, clear: 5600 };
  function bsubData(id) { return (window.BATTLE_SUBS && window.BATTLE_SUBS[id]) || null; }
  function bsubIsMap(id) {
    const m = G.map; if (!m) return false;
    if (!(m.type === 'combat' || m.type === 'boss' || m.type === 'chase' || !!m.trial)) return false;
    return !!bsubData(id || G.mapId || m.id);
  }
  function bsubInit() {
    const id = G.mapId || (G.map && G.map.id) || '';
    G.bsub = { map: id, used: {}, rot: {}, cur: null, last: -99, shown: 0, open: false, midN: 1, evN: 0, pickSalt: Date.now() & 1023 };
    return G.bsub;
  }
  function resetBattleSub() {
    clearTimeout(battleSub._t); clearTimeout(battleSub._noteT); clearTimeout(battleSub._extraT);
    G.bsub = { map: null, used: {}, rot: {}, cur: null, last: -99, shown: 0, open: false, midN: 1, evN: 0, pickSalt: 0 };
    if (elBsub) elBsub.classList.remove('on', 'boss', 'note');
    if (elBsubNote) elBsubNote.textContent = '';
  }
  function bsubEnsure() {
    const id = G.mapId || (G.map && G.map.id) || '';
    if (!G.bsub || G.bsub.map !== id) bsubInit();
    return G.bsub;
  }
  function bsubPickIdx(arr, st, at, bossName) {
    // 只从「本进程尚未用过」的句子里挑；没有就返回 -1（交给 BSUB_FB 下一个进程，绝不重播）。
    const own = [];
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i];
      if (!c || c.at !== at || st.used[i]) continue;
      own.push(i);
    }
    if (!own.length) return -1;
    // 点名 Boss 的专属句优先；其余从本进程未用句里按盐值轮流取一条（跨场不总是同一句打头）。
    const hit = bossName ? own.filter(i => arr[i].boss && arr[i].boss === bossName) : [];
    const src = hit.length ? hit : own;
    // 不用 Math.random（会扰动战斗随机序列）：用进图时刻做盐 + 本进程计数轮流挑，跨场起点不同
    const k = (st.rot[at] = (st.rot[at] || 0) + 1);
    return src[((st.pickSalt || 0) + k) % src.length];
  }
  function bsubShow(ms) {
    if (!elBsub) return;
    clearTimeout(battleSub._t);
    elBsub.classList.add('on');
    battleSub._t = setTimeout(function () {
      if (elBsub) elBsub.classList.remove('on', 'boss', 'note');
      if (elBsubNote) elBsubNote.textContent = '';
      clearTimeout(battleSub._noteT);
      if (G.bsub) G.bsub.cur = null;
    }, ms || 5000);
  }
  function bsubHide() {
    clearTimeout(battleSub._t); clearTimeout(battleSub._noteT); clearTimeout(battleSub._extraT);
    if (elBsub) elBsub.classList.remove('on', 'boss', 'note');
    if (elBsubNote) elBsubNote.textContent = '';
    if (G.bsub) G.bsub.cur = null;
  }
  function bsubRender(cue, ev, opts) {
    opts = opts || {};
    const st = G.bsub || bsubEnsure();
    st.cur = { ev: ev, who: cue.who, text: cue.text, ref: cue.ref || '' };
    st.last = G.time; st.shown = (st.shown || 0) + 1; st.evN = (st.evN || 0) + 1;
    if (elBsubWho) elBsubWho.textContent = cue.who;
    if (elBsubText) elBsubText.textContent = cue.text;
    if (elBsubRef) elBsubRef.textContent = cue.ref || '';
    const boss = !!(cue.who && cue.who !== '旁白' && cue.who !== '原著');
    if (elBsub) elBsub.classList.toggle('boss', boss);
    bsubShow(opts.ms || BSUB_MS[ev] || 5000);
    if (opts.note) bsubNote(opts.note, 2600);
    return true;
  }
  function battleSub(ev, opts) {
    if (!elBsub || !G.map) return false;
    if (!bsubIsMap(G.mapId || G.map.id)) return false;
    const arr = bsubData(G.mapId || G.map.id);
    if (!arr) return false;
    const st = bsubEnsure();
    opts = opts || {};
    if (ev === 'open') { if (st.open && !opts.force) return false; st.open = true; }
    const bossName = opts.boss || (G.boss && G.boss.name) || '';
    const seq = BSUB_FB[ev] || [ev, 'mid', 'open'];
    for (let s = 0; s < seq.length; s++) {
      const idx = bsubPickIdx(arr, st, seq[s], bossName);
      if (idx >= 0) {
        st.used[idx] = 1;
        return bsubRender(arr[idx], ev, opts);
      }
    }
    return false;
  }
  function bsubNote(text, ms) {
    if (!text) return false;
    // 战斗态（play/down/levelup/pause）里挂字幕条下沿小字，不再弹旧 #banner 横幅；
    // 结算 / 对话 / 洞府 / 非战斗图 / 整顿中仍走 #banner（字幕条此时被收起，不能把这句吞了）。
    const stB = G.state === 'play' || G.state === 'down' || G.state === 'levelup' || G.state === 'pause';
    if (!elBsub || !G.map || !stB || !bsubIsMap(G.mapId || G.map.id)) { banner(text); return false; }
    const st = bsubEnsure();
    if (!st.shown) battleSub('open');   // 别让字幕条只剩战况一行、上面空着
    if (!elBsubNote) return false;
    elBsubNote.textContent = text;
    elBsub.classList.add('on', 'note');
    clearTimeout(battleSub._noteT);
    battleSub._noteT = setTimeout(function () {
      if (elBsubNote) elBsubNote.textContent = '';
      if (elBsub) elBsub.classList.remove('note');
      if (G.bsub && !G.bsub.cur && elBsub) elBsub.classList.remove('on');
    }, ms || 2400);
    return true;
  }
  // 对决三轮（第133轮）：中段字幕改事件驱动 —— 跟着导演节拍走，不再按 9/30/58/90 秒死点。
  // 返回「到此刻该放了几条 mid」：R1 开打 3s → 1 / R1 清场 → 2 / R2 开打 3s → 3 /
  // R2 清场·静场 → 4 / 首领开打 6s → 5 / 二阶段（首领现身后）→ 6。
  function bsubDuelMidWant() {
    const D = G.duel; if (!D || !D.on) return 0;
    const ph = D.phase;
    if (ph === 'r1') return D.t >= 3 ? 1 : 0;
    if (ph === 'gap1') return 2;
    if (ph === 'r2') return D.t >= 3 ? 3 : 2;
    if (ph === 'gap2' || ph === 'warn') return 4;
    if (ph === 'boss') {
      if (!G.bossActive) return 4;
      if (G.boss && G.boss.phase2) return 6;
      return D.t >= 6 ? 5 : 4;
    }
    return 6;
  }
  function bsubTick(dt) {
    if (G.state !== 'play' || !G.map) return;
    const id = G.mapId || G.map.id;
    if (!bsubIsMap(id)) return;
    const st = bsubEnsure();
    if (!st.open) {
      // 剧情战（type:boss）开场即现身：Boss 字幕已先上，不回头覆盖
      if (st.shown > 0) st.open = true;
      else {
        battleSub('open');
        // 天时（20261219I）：开场字幕下方补一行时令小字（与顶栏天时签同一口径）
        if (G.weather) bsubNote('天时 · ' + G.weather.name + ' · ' + G.weather.short, 4200);
      }
      return;
    }
    // 对决三轮（第133轮）：事件驱动中段（导演接管刷怪的 combat 图）—— 每条中段跟着
    // R1 开打 / R1 清场 / R2 开打 / R2 清场·静场 / 首领开打 / 二阶段 六个节点走；
    // 仍然「至少隔 2.5 秒不抢当前这条」，池内未用优先、绝不重播。
    if (duelDirectorOn() && G.duel && G.duel.on) {
      const want = bsubDuelMidWant();
      const nm = st.midN || 1;
      if (nm <= want && (!st.cur || G.time - st.last >= 2.5)) {
        st.midN = nm + 1;
        battleSub('mid');
      }
      return;
    }
    // 中段原著字幕（旧节奏）：按局时推进补放（9 / 30 / 58 / 90 秒；至少隔 2.5 秒不抢当前这条）。
    // 每张图 mid 池 6–10 条，本场只用一次，不会重播；整池用尽后 battleSub 返回 false，静默不重复。
    const midAt = [9, 30, 58, 90];
    const n = st.midN || 1;
    if (n <= midAt.length && G.time >= midAt[n - 1] && (!st.cur || G.time - st.last >= 2.5)) {
      st.midN = n + 1;
      battleSub('mid');
    }
  }
  function notify(text) { banner(text); }
  // 重要事件（放生 / 成就 / 殒落 / 离队）用这一条：停留更久、金边加重，
  // 且不被下一条普通提示立刻冲掉 —— 破境有独立演出，这些却没有，全挤 2.2 秒一条的横幅里等于没说。
  function notifyBig(text) { banner(text, { big: true, ms: 4200 }); }
  function banner(text, opts) {
    if (!elBanner) return;
    const big = !!(opts && opts.big);
    // 重要事件给一个 900ms 的「宽限」：这期间普通 banner 不覆盖它（排队延后显示）。
    const now = Date.now();
    if (!big && banner._bigUntil && now < banner._bigUntil) {
      banner._queued = banner._queued || [];
      banner._queued.push([text, opts]);
      if (banner._queued.length > 3) banner._queued.shift();
      if (!banner._qtimer) banner._qtimer = setTimeout(() => {
        banner._qtimer = null;
        const q = banner._queued || []; banner._queued = [];
        if (q.length) banner(q[q.length - 1][0], q[q.length - 1][1]);
      }, 1000);
      return true;
    }
    if (big) banner._bigUntil = now + 900;
    // 落点按「HUD 在不在」决定，而不是枚举状态名（规格 §2.11）：
    // 152 这个高度本来就是为了让开顶栏与 boss 气血；HUD 不在时它纯属浪费，
    // 还会砸在面板上部 —— 坊市里正好压住页签，两秒多里看不见自己在点哪。
    // 判断必须看真实可见性：#hud 的隐藏写在 CSS 里，内联 style.display 是空串，
    // 拿 '' !== 'none' 去比会恒为真，等于永远走战斗态（已实测踩过）。
    const hudOn = !!(elHud && elHud.getClientRects().length);
    elBanner.classList.toggle('at-combat', hudOn);
    elBanner.classList.toggle('big', big);
    elBanner.textContent = text; elBanner.style.display = 'block';
    clearTimeout(banner._t);
    banner._t = setTimeout(() => {
      elBanner.style.display = 'none';
      elBanner.classList.remove('big');
    }, (opts && opts.ms) || 2200);
    return true;
  }
  // 拾取提示：只报道具名（Jerry：提示道具名即可，别糊屏）——同名合并、最多三条
  const TOAST_KEEP = 3;
  const toastRows = [];
  function toastRender() {
    if (!elItemToast) return;
    const rows = toastRows.slice(-TOAST_KEEP);
    const more = toastRows.length - rows.length;
    let html = '';
    if (more > 0) html += '<div class="itoast more">另 ' + more + ' 种已入袋</div>';
    for (const r of rows) {
      const rar = RARITY[r.item.rarity] || RARITY[0];
      html += '<div class="itoast" style="border-color:' + rar.color + '">' +
        '<b style="color:' + rar.color + '">' + r.item.name + (r.n > 1 ? '<i>×' + r.n + '</i>' : '') + '</b>' +
        '</div>';
    }
    elItemToast.innerHTML = rarize(html);
  }
  function toastTick() {
    const now = Date.now();
    let changed = false;
    for (let i = toastRows.length - 1; i >= 0; i--) {
      if (now - toastRows[i].at > 1700) { toastRows.splice(i, 1); changed = true; }
    }
    if (changed) toastRender();
    toastTick._t = toastRows.length ? setTimeout(toastTick, 500) : 0;
  }
  function itemToast(item) {
    if (!elItemToast || !item) return;
    const key = item.id;
    const hit = toastRows.find(r => r.key === key);
    if (hit) { hit.n++; hit.at = Date.now(); }
    else toastRows.push({ key: key, item: item, n: 1, at: Date.now() });
    while (toastRows.length > 8) toastRows.shift();
    toastRender();
    if (!toastTick._t) toastTick._t = setTimeout(toastTick, 500);
  }
  // 主线编号：一二三……十八（篇章变长以后写死七个不够用了）
  const CN_DIGIT = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  function cnNum(n) {
    if (n <= 0) return String(n);
    if (n < 10) return CN_DIGIT[n];
    if (n === 10) return '十';
    if (n < 20) return '十' + CN_DIGIT[n - 10];
    if (n < 100) {
      const a = Math.floor(n / 10), b = n % 10;
      return CN_DIGIT[a] + '十' + (b ? CN_DIGIT[b] : '');
    }
    return String(n);
  }
  function openWorldMap() {
    if (G.player) { syncCultivate(); writeSave(); }
    G.state = 'map';
    hideAllOverlays();
    renderWorldMap();
    if (elWorldmap) elWorldmap.style.display = 'flex';
    // 打开修行图就滚到「刚离开的那张图」——从哪张图出，界面就停在哪张图那里。
    // 以前固定滚到 .next（下一处推荐），所以打完后面的图退出总落在血色禁地。
    // G.mapId 是刚进过的图，resetRun / 结算都不清它；回退到 save.mapId / qixuan 只是给标题首进兜底。
    if (elWmList) {
      const focusId = G.mapId || save.mapId || 'qixuan';
      const nx = elWmList.querySelector('.mapcard[data-map="' + focusId + '"]')
        || elWmList.querySelector('.mapcard.next');
      if (nx && nx.scrollIntoView) { try { nx.scrollIntoView({ block: 'center' }); } catch (e) { nx.scrollIntoView(); } }
    }
    refreshTitle();
  }
  // 从修行图进一张图：卡片点击与顶部「下一处」共用这一段。
  // 只做「进得去吗 → 去哪」的判定，不掺卡片的展开/收起（那是点卡片自己的事）。
  function goMapFromList(id) {
    const m = MAPS.find(x => x.id === id);
    if (!m) return false;
    if (save.unlocked.indexOf(id) < 0) { notify('前图未了，此路不通'); Sfx.warn(); return false; }
    if (m.cave && save.caves.indexOf(m.cave) >= 0) { openCave(m.cave); return true; }
    if (m.type === 'combat' || m.type === 'boss') { openDiffPick(id); return true; }
    startMap(id);
    return true;
  }

  // ---------- 混沌万灵榜（图鉴 / 收藏系统） ----------
  // 榜上诸物 = 全部 仙品 / 玄天之宝（rarity===5 && unique）。按 req 排「榜序」，
  // 已入储物袋者标「已收录」，未见者存位以待。数据直接取自 window.ALL_ITEMS，
  // 灵界/仙界两线宝物自动同榜，新增宝物无需再改这里。
  function renderWanling() {
    if (!elWanlingList) return;
    const all = (window.ALL_ITEMS || []).filter(i => i && i.rarity === 5 && i.unique);
    all.sort((a, b) => (a.req || 9999) - (b.req || 9999) || (a.name || '').localeCompare(b.name || ''));
    const inv = (save && save.inventory) || {};
    const total = all.length;
    let collected = 0;
    const rows = all.map((it, idx) => {
      const got = !!inv[it.id];
      if (got) collected++;
      const reqTxt = it.req ? ('修为·' + realmName(it.req)) : '无门槛';
      const note = got ? (it.desc || '（无备注）') : '尚未入手，榜上留位以待。';
      return '<div class="wl-row' + (got ? ' got' : '') + '">' +
        '<div class="wl-rank">' + (idx + 1) + '</div>' +
        '<div class="wl-icon">' + (it.icon || '◆') + '</div>' +
        '<div class="wl-main"><div class="wl-name">' + it.name +
          (got ? '' : '<span class="wl-lock">· 未见</span>') + '</div>' +
          '<div class="wl-note">' + note + '</div></div>' +
        '<div class="wl-meta"><span class="wl-req">' + reqTxt + '</span>' +
          '<span class="wl-status">' + (got ? '已收录' : '待收录') + '</span></div>' +
        '</div>';
    }).join('');
    elWanlingList.innerHTML = total ? rows : '<div class="wl-empty">榜上暂无名录。</div>';
    if (elWlCollected) elWlCollected.textContent = '已收录 ' + collected + ' / ' + total;
    if (elWlRealm) elWlRealm.textContent = curRealmLabel();
  }
  function openWanling() {
    G.state = 'wanling';
    hideAllOverlays();
    renderWanling();
    if (elWanling) elWanling.style.display = 'flex';
    if (Sfx && Sfx.buff) Sfx.buff();
  }

  // ---------- 行脚札记（P2-4）：把考据从「驱动背景的数据」变成「玩家能读的书」 ----------
  // 590 KB 的 mapCodex 过去只拿来生成背景：每张图的场景、原著出处、章回摘句，
  // 玩家一个字段都看不见。这里把它摊开成一本书，按行迹分三档解锁 ——
  //   未至：只有名字（修行图上本来就看得到，不必故弄玄虚）
  //   到过：补上位置与「所见之景」，但原著考据仍空着
  //   清了：才把那段考据、章回摘句、以及「游戏与原著不同处」一并抄上去
  // 数据只读 MAP_CODEX，不另建第二份真源；没有考据的图照旧列名，只是内容短一截。
  function jnState(id) {
    if ((save.unlocked || []).indexOf(id) < 0) return 'locked';
    if ((save.cleared || []).indexOf(id) >= 0) return 'full';
    return 'seen';
  }
  function jnCodex(id) {
    const D = window.JOURNAL_DATA;
    return (D && typeof D === 'object' && D[id]) || null;
  }
  // 札记正文（约 290 KB）不在主包里：玩家第一次翻开札记时才去取。
  // 版本串从页面上已有的 ?v= 现读，不再维护第二个 BUILD 常量（那种常量一定会忘）。
  let _jnWaiters = null;
  function buildVer() {
    // 先认主包：页面首个 .js?v= 可能是 utils，单独 bump 时会把札记版本带偏。
    const el = document.querySelector('script[src*="js/game.js?v="]')
      || document.querySelector('script[src*=".js?v="]')
      || document.querySelector('link[href*=".css?v="]');
    const m = el && String(el.src || el.href).match(/[?&]v=([0-9A-Za-z.]+)/);
    return m ? m[1] : '0';
  }
  function ensureJournal(cb) {
    if (window.JOURNAL_DATA) { if (cb) cb(true); return; }
    if (_jnWaiters) { if (cb) _jnWaiters.push(cb); return; }
    _jnWaiters = cb ? [cb] : [];
    const s = document.createElement('script');
    s.src = 'js/journal-data.js?v=' + buildVer();
    s.async = true;
    const done = (ok) => {
      const q = _jnWaiters || []; _jnWaiters = null;
      for (const f of q) { try { f(ok); } catch (e) { /* 一条回调炸了不该拖死其他人 */ } }
    };
    s.onload = () => done(!!window.JOURNAL_DATA);
    s.onerror = () => done(false);
    document.head.appendChild(s);
  }
  // 出处口径（与 codex 的 sourceKinds 同义，写短一点塞进一枚小签）
  const JN_SRC = { '原著原文': '原著原文', '游戏增补': '游戏增补', '混合': '半据原著' };
  function jnBodyHtml(m) {
    const c = jnCodex(m.id);
    const st = jnState(m.id);
    if (st === 'locked') return '';
    const seenOnly = '<p class="jn-blank">曾在此处落脚，未及细访。此图清过之后，书上的字才补得全。</p>';
    if (!c) {
      return '<p class="jn-blank">此地产物志未录 —— 原著无此处，是游戏另开的一段路。</p>' + (st === 'full' ? '' : '');
    }
    const scene = c.scene || {};
    const sight = ['terrain', 'sky', 'architecture', 'flora', 'atmosphere']
      .map(k => (scene[k] ? '<span class="jn-sight"><b>' + ({ terrain: '地势', sky: '天光', architecture: '建筑', flora: '草木', atmosphere: '气象' })[k] + '</b>' + scene[k] + '</span>' : ''))
      .join('');
    let h = '';
    if (st === 'seen') {
      h += '<div class="jn-sights">' + sight + '</div>' + seenOnly;
      return h;
    }
    // 清了：考据正文 + 摘句 + 异文
    h += '<div class="jn-src"><span class="jn-src-tag">' + (JN_SRC[c.source] || c.source || '原著原文') + '</span>'
      + '<span class="jn-pos2">' + (c.pos || m.pos || '') + '</span></div>';
    if (sight) h += '<div class="jn-sights">' + sight + '</div>';
    if (c.canon) h += '<p class="jn-canon">' + c.canon + '</p>';
    const qs = (c.quotes || []).filter(q => q && q.text);
    if (qs.length) {
      h += '<div class="jn-quotes">' + qs.map(q =>
        '<div class="jn-quote"><p class="jn-qtext">' + q.text + '</p>' +
        '<span class="jn-qref">' + (q.ref || '') + '</span></div>').join('') + '</div>';
    }
    const diffs = (c.diff || []).filter(Boolean);
    if (diffs.length) {
      h += '<div class="jn-diff"><b>与原著不同处</b>' + diffs.map(d => '<span>' + d + '</span>').join('') + '</div>';
    }
    return h;
  }
  function renderJournal() {
    if (!elJnList) return;
    const all = MAPS.filter(m => m && m.id);
    const seen = all.filter(m => jnState(m.id) !== 'locked').length;
    const full = all.filter(m => jnState(m.id) === 'full').length;
    if (elJnCount) elJnCount.textContent = '行迹 ' + seen + ' · 详录 ' + full + ' / ' + all.length;
    // 按篇章分组：与修行图同一枚闲章，读起来像同一本书的不同卷
    const arcs = (window.MAP_ARCS || []).map(a => a.id);
    const groups = {};
    for (const m of all) { const a = m.arc || 'X'; (groups[a] = groups[a] || []).push(m); }
    const order = arcs.filter(a => groups[a]).concat(Object.keys(groups).filter(a => arcs.indexOf(a) < 0));
    if (elJnVols) elJnVols.textContent = '共 ' + order.length + ' 卷';
    let html = '';
    for (const a of order) {
      const meta = (window.MAP_ARCS || []).find(x => x.id === a);
      const st = groups[a].map(m => jnState(m.id));
      const got = st.filter(s => s !== 'locked').length;
      html += '<div class="jn-arc"><div class="jn-arc-hd">'
        + '<span class="jn-seal">' + (ARC_SEAL[a] || '·') + '</span>'
        + '<span class="jn-arc-name">' + (meta ? meta.name : a) + '</span>'
        + '<span class="jn-arc-n">' + got + ' / ' + groups[a].length + '</span></div>';
      html += groups[a].map(m => {
        const s = jnState(m.id);
        const c = jnCodex(m.id);
        const src = (s === 'full' && c && c.source) ? (JN_SRC[c.source] || c.source) : '';
        return '<div class="jn-row' + (s === 'locked' ? ' locked' : '') + (s === 'full' ? ' full' : '') + '" data-jn="' + m.id + '">'
          + '<div class="jn-hd"><span class="jn-name">' + m.name + '</span>'
          + (src ? '<span class="jn-tag">' + src + '</span>' : '')
          + '<span class="jn-st">' + (s === 'full' ? '详录' : s === 'seen' ? '到过' : '未至') + '</span>'
          + '<span class="jn-caret">▸</span></div>'
          + '<div class="jn-body"></div></div>';
      }).join('');
      html += '</div>';
    }
    elJnList.innerHTML = html || '<div class="wl-empty">札记尚空。</div>';
  }
  function openJournal() {
    G.state = 'journal';
    hideAllOverlays();
    renderJournal();
    if (elJournal) elJournal.style.display = 'flex';
    if (Sfx && Sfx.page) Sfx.page(); else if (Sfx && Sfx.buff) Sfx.buff();
    // 先出目录（名字与行迹不必等下载），正文到齐了再补一遍
    ensureJournal((ok) => {
      if (ok) { if (G.state === 'journal') renderJournal(); }
      else if (elJnList && !elJnList.querySelector('.jn-row.full')) {
        elJnList.insertAdjacentHTML('beforeend', '<div class="jn-blank">书未带在身上 —— 正文没取到，改日再翻。</div>');
      }
    });
  }
  // 篇章印记（P0-5）：每张地图卡按所属 arc 盖一枚单字闲章，一眼分辨属于哪一卷。
  // 单色（金皮走 accent、墨皮走朱砂），不引入彩色；14 个 arc 各一字，互不重复。
  const ARC_SEAL = {
    A: '玄', B: '越', C: '魔', D: '星', E: '丹', F: '云', G: '昆', H: '神',
    I: '灵', J: '族', K: '劫', L: '乘', M: '仙', X: '缘'
  };
  function arcSealHtml(m) {
    const a = m.arc || 'X';
    const g = ARC_SEAL[a];
    if (!g) return '';
    const meta = (window.MAP_ARCS || []).find(x => x.id === a);
    return '<span class="mc-seal" title="篇章 · ' + (meta ? meta.name : a) + '">' + g + '</span>';
  }
  function mapCardHtml(m, numTxt) {
    const unlocked = save.unlocked.indexOf(m.id) >= 0;
    const done = save.cleared.indexOf(m.id) >= 0;
    const isCave = !!(m.cave && save.caves.indexOf(m.cave) >= 0);
    const cls = ['mapcard'];
    if (!unlocked) cls.push('locked');
    if (done) cls.push('done');
    if (isCave) cls.push('home');
    if (m.side) cls.push('side');
    if (m.id === save.mapId) cls.push('current');
    let state = unlocked ? (done ? '已了' : '可入') : '未至';
    if (isCave) state = '可静修 · 可炼制';
    else if (m.id === save.mapId) state = '当前所在';
    // 主线指针指到的那一张：加一圈勾边（.next），和顶部「下一处」是同一处地方，
    // 扫一眼卡片就知道该点哪个 —— 148 张卡里只许有一个 .next。
    if (G._nextHintId === m.id) { cls.push('next'); state = '下一处'; }
    // 刚离开的那张图：淡标记，配合 openWorldMap 的滚动定位，一眼看出停在何处。
    // 只加 class、不动 state 文案与 border/尺寸（墨皮/热区闸门钉死了这些）。
    if (G.mapId && m.id === G.mapId && G._nextHintId !== m.id) cls.push('recent');
    // 行脚折：默认只露两行（名/地点/状态），点「详」章才展开全文 ——
    // 一屏能看七八处地名，才有「从彩霞山一路走到五龙海」的大地图感。
    const open = !!(G.wmOpen && G.wmOpen[m.id]);
    cls.push(open ? 'open' : 'fold');
    const tagCls = isCave ? 'home' : m.side ? 'side' : m.type === 'story' ? 'story' : m.type === 'market' ? 'market' : m.type === 'boss' ? 'bossfight' : 'fight';
    const tagTxt = isCave ? '洞府' : m.tag;
    const caveDef = isCave ? CAVES[m.cave] : null;
    const mainDesc = caveDef ? caveDef.desc : m.desc;

    let extra = '';
    if (m.type === 'combat' || m.type === 'boss') {
      extra += '<div class="mc-meta">起始 ' + realmName(m.startLevel || 1) + '　·　' + (m.enemies || []).map(t => (ENEMY_TYPES[t] ? ENEMY_TYPES[t].name : t)).join(' · ') + '</div>';
      const dc = save.diffClear[m.id] || {};
      extra += '<div class="mc-diffs">' + DIFFICULTIES.map(d =>
        '<span class="dchip' + (dc[d.id] ? ' on' : '') + '" style="--dc:' + d.color + '">' + d.name + (dc[d.id] ? ' ✓' : '') + '</span>'
      ).join('') + '</div>';
    } else if (isCave) {
      extra += '<div class="mc-cave">可 ' + caveDef.crafts.map(k => RECIPE_KINDS[k].name).join(' · ') + ' · 静修（至' + realmName(caveDef.capLevel) + '）</div>';
    } else if (m.type === 'market') {
      extra += '<div class="mc-meta">以灵石买丹药 / 符箓 / 法器，也可折价卖出储物袋杂物</div>';
    } else {
      extra += '<div class="mc-meta">纯剧情，无战斗　·　起始 ' + realmName(m.startLevel || 1) + '</div>';
    }
    const _tri = trialStarsHtml(m);
    if (_tri) extra += _tri;
    const _ph = phaseCardHtml(m);
    if (_ph) extra += _ph;
    const bossLine = m.boss && !isCave ? '<div class="mc-boss">首领 · ' + m.boss.name + '</div>' : '';
    let go = '<span class="mc-go">入 →</span>';
    if (isCave) go = '<span class="mc-go home">入洞 →</span>';
    return '<div class="' + cls.join(' ') + '" data-map="' + m.id + '">' +
      '<div class="mc-top"><b class="mc-num">' + numTxt + '</b>' +
      arcSealHtml(m) +
      '<span class="mc-name">' + m.name + '</span>' +
      '<span class="mc-tag ' + tagCls + '">' + tagTxt + '</span>' +
      '<span class="mc-info" data-info="' + m.id + '">' + (open ? '收' : '详') + '</span></div>' +
      '<div class="mc-row2"><span class="mc-pos">' + m.pos + (caveDef ? '　·　' + caveDef.name : '') + '</span>' +
      '<span class="mc-mini ' + (unlocked ? 'on' : 'off') + '">' + state + '</span></div>' +
      '<div class="mc-body"><div class="mc-desc">' + mainDesc + '</div>' +
      extra + bossLine +
      '<div class="mc-foot"><span class="mc-state ' + (unlocked ? 'on' : 'off') + '">' + state + '</span>' +
      (unlocked ? go : '<span class="mc-lock">前图未了</span>') + '</div></div>' +
      '</div>';
  }
  // ================= 大境界分组：功法按境界收纳 =================
  window.REALM_TIERS = [
    { id: 'lianqi',   name: '炼气', min: 1,   max: 35 },
    { id: 'zhuji',    name: '筑基', min: 36,  max: 55 },
    { id: 'jiedan',   name: '结丹', min: 56,  max: 81 },
    { id: 'yuanying', name: '元婴', min: 82,  max: 111 },
    { id: 'huashen',  name: '化神', min: 112, max: 99999 }
  ];
  function realmTierOf(lv) {
    for (const t of REALM_TIERS) if (lv >= t.min && lv <= t.max) return t;
    return REALM_TIERS[REALM_TIERS.length - 1];
  }
  function skillTierOf(s) { return realmTierOf(s.minLv || 1); }

  // 支线图由哪张主线图的「际遇」引出：side.unlockBy → 际遇 → 际遇所在图
  function sideTriggerOf(sideMap) {
    // 显式挂靠优先：一张支线「在地理上属于哪」和「际遇在哪触发」是两回事。
    // 例：下山岔道在黄枫谷山门外，就该挂在山门那张卡下；
    // 但陆师兄这个际遇是在百药园遇上的（山门通关后成了洞府，进去就是洞府面板，际遇根本刷不出来）。
    if (sideMap && sideMap.sideOf) return sideMap.sideOf;
    const eid = sideMap && (sideMap.unlockBy || sideMap.unlock);
    if (!eid) return null;
    const enc = (window.ENCOUNTERS || []).find(x => x.id === eid);
    if (enc && enc.map) return enc.map;
    return MAPS.some(x => !x.side && x.id === eid) ? eid : null;
  }
  // 主线卡 + 挂在它后面的支线牌：默认收起，点主线展开，主线支线一起挑。
  // 支线也可以再挂支线（如城斗场挂在虞阳城那张支线卡下），展开层层嵌套。
  function deckHtml(m, numTxt, sideList, sidesBySide) {
    if (!sideList || !sideList.length) return mapCardHtml(m, numTxt);
    const open = !!(G.wmDeck && G.wmDeck[m.id]);
    return '<div class="mapdeck' + (open ? ' open' : '') + '" data-deck="' + m.id + '">' +
      mapCardHtml(m, numTxt) +
      '<div class="deck-toggle" data-decktog="' + m.id + '">' +
      '<span class="caret">' + (open ? '▾' : '▸') + '</span>' +
      '<span>' + (open ? '收起' : '展开') + '　其下 ' + sideList.length + ' 段因缘</span>' +
      '<span class="deck-peek">' + sideList.map(() => '<i></i>').join('') + '</span>' +
      '</div>' +
      '<div class="deck-side">' + sideList.map((s, i) => sideDeckHtml(s, '缘' + (i + 1), sidesBySide)).join('') + '</div>' +
      '</div>';
  }
  // 支线卡本身也可能有下一层支线（sideOf 指向支线），有就包一层可展开的牌堆
  function sideDeckHtml(s, label, sidesBySide) {
    const kids = (sidesBySide && sidesBySide[s.id]) || [];
    if (!kids.length) return mapCardHtml(s, label);
    const open = !!(G.wmDeck && G.wmDeck[s.id]);
    return '<div class="mapdeck mapdeck-nest' + (open ? ' open' : '') + '" data-deck="' + s.id + '">' +
      mapCardHtml(s, label) +
      '<div class="deck-toggle" data-decktog="' + s.id + '">' +
      '<span class="caret">' + (open ? '▾' : '▸') + '</span>' +
      '<span>' + (open ? '收起' : '展开') + '　其下 ' + kids.length + ' 段因缘</span>' +
      '<span class="deck-peek">' + kids.map(() => '<i></i>').join('') + '</span>' +
      '</div>' +
      '<div class="deck-side">' + kids.map((k, i) => mapCardHtml(k, '缘' + (i + 1))).join('') + '</div>' +
      '</div>';
  }

  // ---------- 主线指针「下一处」 ----------
  // 为什么要有：修行图 148 张卡里，新档只有 1 张是亮的，其余全是「未至」。
  // 实测新档在修行图上 `hasNextHint === false`，玩家唯一能做的判断是「哪张不是灰的」——
  // 而灰卡有 147 张。指针只解决一个问题：**下一步去哪**，且永远只指一处。
  // 口径：沿主线顺序（MAPS 的 order，非支线）找第一张「已解锁且未通关」的；
  // 全都通关了再退一步指最近一张「已通关但没打过的难度」，最后都没有就不显示。
  function nextHintMap() {
    const mains = MAPS.filter(m => !m.side && m.order).sort((a, b) => (a.order || 0) - (b.order || 0));
    const pending = mains.filter(m => {
      if (save.unlocked.indexOf(m.id) < 0) return false;
      if (save.cleared.indexOf(m.id) >= 0) return false;
      // 破境图（地火之屋 / 闭府结丹…）：层次已经过了就说明那一关已经走过 ——
      // 存档里未必记着 cleared（破境是就地结算），别让指针一辈子钉在这里。
      if (m.endLevel && (save.cultivate.level || 1) >= m.endLevel) return false;
      return true;
    });
    if (pending.length) return { m: pending[0], why: '未了' };
    // 主线走完：指最后一张已解锁的主线图（回刷 / 扫荡）
    const ul = mains.filter(m => save.unlocked.indexOf(m.id) >= 0);
    if (ul.length) return { m: ul[ul.length - 1], why: '回刷' };
    return null;
  }
  function renderNextHint() {
    G._nextHintId = null;      // 先清：卡片那边读它加 .next，别让上一次的残值指错卡
    if (!elWmNext) return;
    const h = nextHintMap();
    if (!h) { elWmNext.style.display = 'none'; elWmNext.removeAttribute('data-goto'); return; }
    const m = h.m;
    G._nextHintId = m.id;      // 必须先于卡片渲染赋值（renderWorldMap 里先调这里）
    const isCave = !!(m.cave && save.caves.indexOf(m.cave) >= 0);
    elWmNext.style.display = '';
    elWmNext.setAttribute('data-goto', m.id);
    elWmNext.className = 'wm-next' + (h.why === '回刷' ? ' sweep' : '');
    elWmNext.innerHTML = '<span class="wn-k">' + (h.why === '回刷' ? '可再走' : '下一处') + '</span>' +
      '<b class="wn-name">' + m.name + '</b>' +
      '<span class="wn-pos">' + (m.pos || '') + '</span>' +
      '<span class="wn-go">' + (isCave ? '入洞' : (h.why === '回刷' ? '再入' : '入山')) + ' →</span>';
  }

  function renderWorldMap() {
    if (!elWmList) return;
    if (elWmStones) elWmStones.textContent = '灵石 ' + (save.stones || 0);
    if (elWmRealm) elWmRealm.textContent = curRealmLabel();
    if (elWlRealm) elWlRealm.textContent = curRealmLabel();   // 万灵榜页头境界与修行图保持同一口径（避免开关面板才刷新）
    if (elWmBag) elWmBag.textContent = '储物袋 ' + (save.totalItems || 0) + ' 件';
    renderNextHint();
    const mains = MAPS.filter(m => !m.side);
    const sides = MAPS.filter(m => m.side && save.unlocked.indexOf(m.id) >= 0).sort((a, b) => (a.sorder || 0) - (b.sorder || 0));
    // 按篇章分组：越往后越靠下，一眼看得出走到哪一步了
    const arcs = window.MAP_ARCS || [];
    const groups = [];
    for (const m of mains) {
      const aid = m.arc || '_';
      let g = groups.find(x => x.id === aid);
      if (!g) { g = { id: aid, maps: [] }; groups.push(g); }
      g.maps.push(m);
    }
    const arcIdx = id => { const i = arcs.findIndex(a => a.id === id); return i < 0 ? 99 : i; };
    groups.sort((x, y) => arcIdx(x.id) - arcIdx(y.id));

    // 支线不再挤在最后：按「引出它的那张主线卡」归堆，像叠牌一样挂在主线卡后。
    // 支线挂支线（sideOf 指向另一张已解锁支线）则收进宿主支线的展开层。
    const sidesByMain = {}, sidesBySide = {}, orphans = [];
    for (const s of sides) {
      const host = sideTriggerOf(s);
      if (host && mains.some(x => x.id === host)) (sidesByMain[host] = sidesByMain[host] || []).push(s);
      else if (host && sides.some(x => x.id === host)) (sidesBySide[host] = sidesBySide[host] || []).push(s);
      else orphans.push(s);
    }
    let rows = '';
    for (const g of groups) {
      const meta = arcs.find(a => a.id === g.id);
      const doneN = g.maps.filter(m => save.cleared.indexOf(m.id) >= 0).length;
      rows += '<div class="wm-sec"><b>❖ ' + (meta ? meta.name : '其余行迹') + '</b><span>' +
        (meta ? meta.note + '　' : '') + doneN + ' / ' + g.maps.length + '</span></div>';
      // 行程线：一卷一销金线，节点就是这一路的地名
      rows += '<div class="wm-route">' + g.maps.map(m => deckHtml(m, cnNum(mains.indexOf(m) + 1), sidesByMain[m.id] || [], sidesBySide)).join('') + '</div>';
    }
    if (orphans.length) {
      rows += '<div class="wm-sec"><b>❖ 支线 · 因缘</b><span>遇人遇事而开　' + orphans.length + ' / ' + MAPS.filter(m => m.side).length + '</span></div>';
      rows += '<div class="wm-route">' + orphans.map((m, i) => mapCardHtml(m, '支' + (i + 1))).join('') + '</div>';
    } else if (!sides.length) {
      rows += '<div class="wm-sec empty">行迹之间，或遇旧人旧事。走近了，自会开口。</div>';
    }
    elWmList.innerHTML = rarize(rows);
  }

  // ---------- 难度选择 ----------
  function openDiffPick(mapId) {
    const m = MAPS.find(x => x.id === mapId); if (!m) return;
    G.diffPick = mapId; G.state = 'diff';
    hideAllOverlays();
    renderDiffPick();
    if (elDifficulty) elDifficulty.style.display = 'flex';
  }
  function renderDiffPick() {
    if (!elDiffList) return;
    const m = MAPS.find(x => x.id === G.diffPick); if (!m) return;
    if (elDiffMapName) elDiffMapName.textContent = m.name;
    if (elDiffMapSub) elDiffMapSub.textContent = m.pos + '　·　' + (m.desc || '');
    const dc = save.diffClear[m.id] || {};
    elDiffList.innerHTML = DIFFICULTIES.map(d => {
      const cleared = !!dc[d.id];
      const ws = d.words || {};
      const af = (d.affixes || []).map(a => (window.affixById ? window.affixById(a) : null)).filter(Boolean);
      // 难度卡不再列 ×1.75。那是给调参的人看的，不是给要进山的人看的。
      // 换成「敌血厚一层 / 落物厚两分」这种原文语汇 + 词缀名：一眼知道这一趟是什么光景，
      // 至于具体倍数，爱算的人自己心里有数就够了。
      const affixHtml = af.length
        ? '<div class="dc-affix">' + af.map(a =>
            '<span class="dc-afx" style="--dc:' + a.color + '"><b>' + a.name + '</b>' + a.desc + '</span>').join('') + '</div>'
        : '<div class="dc-affix"><span class="dc-afx none"><b>无词缀</b>山野如常，没什么可提防的。</span></div>';
      const wordHtml = '<div class="dc-word">' +
        '<span>敌血 <b>' + (ws.hp || '如常') + '</b></span>' +
        '<span>敌伤 <b>' + (ws.dmg || '如常') + '</b></span>' +
        '<span>来者 <b>' + (ws.cnt || '稀疏') + '</b></span>' +
        '<span>落物 <b>' + (ws.drop || '平常') + '</b></span>' +
        '<span>灵石 <b>' + (ws.stone || '平淡') + '</b></span>' +
        '<span>修为 <b>' + (ws.xp || '如常') + '</b></span>' +
        '</div>';
      return '<div class="diffcard" data-diff="' + d.id + '" style="--dc:' + d.color + '">' +
        '<div class="dc-top"><b>' + d.name + '</b><span class="dc-tag">' + d.tag + '</span>' +
        (cleared ? '<span class="dc-done">已破</span>' : '') + '</div>' +
        '<div class="dc-desc">' + d.desc + '</div>' +
        affixHtml + wordHtml +
        '<div class="dc-foot">' +
        (cleared ? '<span class="dc-sweep" data-sweep="' + d.id + '" title="连走 ' + SWEEP_N +
          ' 趟，费用按身上总灵石的 9% 抽，保底 ' + SWEEP_FLOOR + '">扫荡 ×' + SWEEP_N +
          '<b>' + sweepCost().toLocaleString('en-US') + ' 灵石</b></span>' : '') +
        '<span class="dc-go">入山 →</span></div>' +
        '</div>';
    }).join('');
  }

  // ---------- 扫荡：已破之境，一键连走 9 趟 ----------
  // 破境丹的成算压到了原著口径（筑基丹一成、九曲灵参丹不足一成），一炉一炉去刷，
  // 玩家只感到耗，不感到「修仙」。所以给已破之境开个口子：花一笔灵石，九趟收成一次算清。
  // 费用按身上总灵石的 9% 抽，但保底 9999 —— 家底薄的时候也别想白拿。
  const SWEEP_N = 9;
  const SWEEP_RATE = 0.09;
  const SWEEP_FLOOR = 9999;
  function sweepCost() {
    return Math.max(SWEEP_FLOOR, Math.round((save.stones || 0) * SWEEP_RATE));
  }
  let sweepLockT = 0;                        // 防连点：一秒多内只认一次
  function sweepMap(mapId, diffId) {
    const now = Date.now();
    if (now - sweepLockT < 1200) return null;
    const m = MAPS.find(x => x.id === mapId);
    if (!m) return null;
    const d = diffById(diffId);
    const dc = save.diffClear[m.id] || {};
    if (!dc[d.id]) { notify('此境未破 · 先亲自走一趟'); Sfx.warn(); return null; }
    const cost = sweepCost();
    if ((save.stones || 0) < cost) { notify('灵石不足 · 扫荡须 ' + cost + ' 灵石'); Sfx.warn(); return null; }
    sweepLockT = now;
    const stonesBefore = save.stones || 0;
    save.stones -= cost;

    const di = Math.max(0, DIFFICULTIES.indexOf(d));
    const nr = m.reward || {};
    // 杂材池：世上只此一件的东西不进扫荡（与野外掉落同一条规矩）
    const pool = (m.mats || []).filter(id => { const it = Items.get(id); return it && !it.unique; });
    const got = {};
    let stoneGot = 0, bMin = 99, bMax = 0;
    for (let k = 0; k < SWEEP_N; k++) {
      stoneGot += Math.round((nr.stones || 0) * (d.stone || 1));
      // 破境药材：每趟各掷一次手气（1.0~3.0 倍 × 难度），保底仍是不低于基础配额
      const base = buildAlchPlan(m.id, d, 0);
      if (base) {
        const b = alchBonus(d);
        bMin = Math.min(bMin, b); bMax = Math.max(bMax, b);
        for (const c of base) got[c[0]] = (got[c[0]] || 0) + Math.max(1, Math.round(c[1] * b));
      }
      // 杂材：小怪、精英、首领一路的零碎
      if (pool.length) {
        const n = Math.round((10 + 6 * di) * (0.8 + Math.random() * 0.8) * (d.drop || 1));
        for (let i = 0; i < n; i++) {
          const id = pool[Math.floor(Math.random() * pool.length)];
          got[id] = (got[id] || 0) + 1;      // 别用 ++ ：首次出现时 undefined++ 会变 NaN
        }
      }
    }
    save.stones += stoneGot;
    let matN = 0;
    for (const id in got) {
      save.inventory[id] = (save.inventory[id] || 0) + got[id];
      save.totalItems = (save.totalItems || 0) + got[id];
      matN += got[id];
    }
    save.wins = (save.wins || 0) + SWEEP_N;
    addErosDays(EROS_DAYS.sweep * SWEEP_N);   // 扫荡九趟就是九日，不是一次
    writeSave();
    renderSweepResult(m, d, cost, stoneGot, got, matN, bMin === 99 ? 0 : bMin, bMax, stonesBefore);
    return { cost: cost, stone: stoneGot, mats: got, matN: matN, stonesBefore: stonesBefore, stonesAfter: save.stones,
             bMin: bMin === 99 ? 0 : bMin, bMax: bMax };
  }
  // 结果面板：扣了多少、拿回多少，一次摆清
  function renderSweepResult(m, d, cost, stoneGot, got, matN, bMin, bMax, stonesBefore) {
    if (!elSweep) return;
    G.state = 'sweep';
    if (elSweepTitle) elSweepTitle.textContent = '扫荡 · ' + m.name;
    if (elSweepDesc) {
      elSweepDesc.innerHTML = d.name + ' · 连走 ' + SWEEP_N + ' 趟' +
        (bMax ? '　<span class="sw-bonus">药料手气 ×' + bMin.toFixed(1) + '~' + bMax.toFixed(1) + '</span>' : '');
    }
    const rows = Object.keys(got).map(id => {
      const it = Items.get(id); if (!it) return '';
      const r = RARITY[it.rarity] || RARITY[0];
      return '<div class="lootrow"><b style="color:' + r.color + '">' + it.name + '</b><span>×' + got[id] + '</span></div>';
    }).join('');
    if (elSweepLoot) {
      elSweepLoot.innerHTML =
        (rows || '<div class="lootrow muted">此行未得药材</div>') +
        '<div class="lootrow reward"><b>灵石入袋</b><span>+' + stoneGot + '</span></div>' +
        '<div class="lootrow cost"><b>扫荡开销</b><span>−' + cost + '</span></div>' +
        '<div class="loottotal">药材 ' + matN + ' 味　·　灵石 ' +
        (stonesBefore || 0).toLocaleString('en-US') + ' → ' + (save.stones || 0).toLocaleString('en-US') +
        '　·　储物袋累计 ' + (save.totalItems || 0) + ' 件</div>';
    }
    if (elSweep) elSweep.style.display = 'flex';
    if (Sfx && Sfx.buff) Sfx.buff();
  }

  // ---------- 洞府（安全屋） ----------
  function caveTabs(c) {
    const t = [{ id: 'stat', name: '属性' }, { id: 'equip', name: '装备' }, { id: 'skill', name: '功法' },
               { id: 'pet', name: '灵宠' }, { id: 'mate', name: '同伴' }, { id: 'break', name: '进阶' },
               { id: 'quick', name: '快捷' }];
    for (const k of c.crafts) t.push({ id: k, name: RECIPE_KINDS[k].name });
    if (c.gardens && c.gardens.length) t.push({ id: 'garden', name: '药圃' });
    t.push({ id: 'rest', name: '静修' });
    // 剧情回顾是全洞府共用的页签：没有自己洞府的图（如后山）也在这里回看。
    t.push({ id: 'story', name: '剧情回顾' });
    return t;
  }
  function openCave(caveId) {
    const c = CAVES[caveId]; if (!c) return;
    G.caveId = caveId; G.breakCaveId = caveId; G.state = 'cave';
    addErosDays(EROS_DAYS.cave);   // 进一趟洞府一日（重绘页签不计，只认真正进门）
    const tabs = caveTabs(c);
    if (!tabs.some(t => t.id === G.caveTab)) G.caveTab = 'stat';
    hideAllOverlays();
    renderCave();
    if (elCave) elCave.style.display = 'flex';
    Sfx.buff();
  }
  // 洞府「重温此段 / 剧情回顾」：前两张图改在战斗地图里演小人走位对白，不再弹旧插画层。
  // 回放只演不记账：不写 save.seen、不重进地图、不领奖励；收场原地回洞府。
  function replayStoryFromCave(id) {
    const S = window.StoryStage;
    // 剧目 id 与背景地图 id 分离：血色试炼段是禁地地图上的一段独立剧情，剧目叫 xuesestory，
    // 背景仍取 xuese 这张图；其余剧目同名。
    const mapId = stageHomeOf(id) || STORY_REPLAY_MAP[id] || id;
    const m = MAPS.find(x => x.id === mapId);
    if (!S || !m || !S.canPlay(id)) return false;
    // 回放要看到目标图自己的战斗地图背景，不能只把剧情人物叠在上一张图上。
    // 只重置本局表现层，不写 save.mapId / 不加历练岁月 / 不进结算。
    const prevMapId = G.mapId, prevMap = G.map;
    G.mapId = mapId; G.map = m;
    if (S.active && S.active()) S.stop();
    if (window.FX3) window.FX3.clear();
    resetRun();
    applyHeroSprite();
    if (!S.available()) return false;
    hideAllOverlays();
    const back = function () {
      // 链条走完时把层收干净：正常收场时 finish 已经把 active 置 false，这里是兜底
      // （某一段开不出来、或调用方直接结束链时，不能让剧情层压在洞府面板上）。
      if (S.active && S.active()) S.stop();
      G.state = 'cave';
      G.mapId = prevMapId; G.map = prevMap;
      if (elCave) { elCave.style.display = 'flex'; renderCave(); }
    };
    // 一段剧目 = 正剧 + 收场。原先只 start(id)，收场那几句就永远看不到：
    // 进图时是「演完正剧接 outro」，回顾也得照同一条链走，否则重温的是半场戏。
    // 点「跳过」一次收整条链 —— 不该让玩家为了同一场戏再点一遍。
    const segs = replaySegsOf(id);
    let k = 0;
    const step = function (kind) {
      if (kind === 'skip' || k >= segs.length) { back(); return; }
      const seg = segs[k++];
      // start 在开不出来时也会回调 onDone，链条自己会往前走，不必再判返回值
      S.start(seg, stageLinesOf(seg), step, { replay: true });
    };
    step();
    return true;
  }
  function replayStoryLive(id) {
    const S = window.StoryStage;
    return !!(S && S.canPlay(id) && S.available()
      && (S.force || !(window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver)))
      && replayStoryFromCave(id));
  }
  function realmSum(level) {
    const o = { hp: 0, dmg: 0, atk: 0, spd: 0 };
    for (const r of REALM_LAYERS) { if (level >= r.lv) { o.hp += r.hp; o.dmg += r.dmg; o.atk += r.atk; o.spd += r.spd; } else break; }
    return o;
  }
  function renderCave() {
    const c = CAVES[G.caveId]; if (!c || !elCaveBody) return;
    hideItemTip();   // 换页签/重画面板，旧的「去哪取」卡片一并收起
    // 进洞府先看一眼有没有该移栽的灵药（原著：得药先留一株作种入园，此后定期可采）
    autoTransplant();
    const lv = Math.max(save.cultivate.level || 1, save.best.level || 1);
    if (elCaveName) elCaveName.textContent = c.name;
    if (elCaveDesc) elCaveDesc.textContent = c.quote;
    if (elCavePos) elCavePos.textContent = c.pos + '　·　' + c.desc;
    if (elCaveStones) elCaveStones.textContent = '灵石 ' + Math.round(save.stones || 0);
    if (elCaveRealm) elCaveRealm.textContent = curRealmLabel();
    if (elCaveBag) elCaveBag.textContent = '储物袋 ' + (save.totalItems || 0) + ' 件';
    // tabs
    if (elCaveTabs) {
      elCaveTabs.innerHTML = caveTabs(c).map(t =>
        '<button class="tab' + (G.caveTab === t.id ? ' active' : '') + '" data-ctab="' + t.id + '">' + t.name + '</button>'
      ).join('');
    }
    const tab = G.caveTab;
    let html = '';
    if (tab === 'stat') html = renderCaveStat(lv);
    else if (tab === 'equip') html = renderCaveEquip(lv);
    else if (tab === 'skill') html = renderCaveSkill(lv);
    else if (tab === 'quick') html = renderCaveQuick(lv);
    else if (tab === 'pet') html = renderCavePet(lv);
    else if (tab === 'mate') html = renderCaveMate(lv);
    else if (tab === 'break') html = renderCaveBreak(lv);
    else if (tab === 'garden') html = renderCaveGarden(c, lv);
    else if (tab === 'rest') html = renderCaveRest(c, lv);
    else if (tab === 'story') html = renderCaveStory();
    else html = renderCaveCraft(c, tab, lv);
    elCaveBody.innerHTML = rarize(html);
  }

  // ==================== 洞府「剧情回顾」 ====================
  // 列表读 StoryStage 的实际分镜（见 storyReplayItems），不再枚举旧 Cutscene 的登记表。
  // 点「回看」一律走主画布剧情层（replayStoryLive → replayStoryFromCave），
  // 正剧演完接自己的收场 —— 与进图时同一条链。
  // 与 caveStory「重温此段」的区别：那个按洞府归属只播本图，这个跨全部地图，
  // 所以没有洞府的图（如后山）也有回看入口。
  // 纯播放：不重进地图、不弹难度面板、不写 save.seen、不吞奖励、不改修行进度。
  function renderCaveStory() {
    const items = storyReplayItems();
    if (!items.length) return '<div class="cave-sec empty"><div class="cs-empty">尚无已接入动画的剧情</div></div>';
    // 回顾段数早已过百：只写到「拾」时，第 11 段起会突然变成阿拉伯数字，
    // 一列序号前十个是汉字、后面全是 11 12 13，像两种清单拼在一起。
    const CN = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾',
                '拾壹', '拾贰', '拾叁', '拾肆', '拾伍', '拾陆', '拾柒', '拾捌', '拾玖', '贰拾',
                '贰拾壹', '贰拾贰', '贰拾叁', '贰拾肆', '贰拾伍', '贰拾陆', '贰拾柒', '贰拾捌'];
    // 一百多段平铺是一堵墙，按大境界收成手风琴 —— 与功法/炼制页签同一套交互，
    // 默认展开玩家眼下这一档，前后要找的都在邻组。
    const groups = {};
    for (const it of items) (groups[it.realm] = groups[it.realm] || []).push(it);
    const keys = Object.keys(groups).sort((a, b) => bigRealmIdx(a) - bigRealmIdx(b));
    const openKey = foldOpenOf('story', keys, bigRealmOf(Math.max(1, save.cultivate.level || 1)));
    let h = '<div class="cave-sec"><div class="cs-title">剧情回顾 · ' + items.length + ' 段</div>'
          + '<div class="cs-note">重播进图时的那一套分镜与对白，正剧演完接着演收场。只演不记账：不重进地图、不领奖励、不改修行进度。序号金底＝已阅。</div>';
    // 序号按组内重编：一百多段的全局序号会写成「壹佰贰拾叁」，那枚徽记比名字还宽。
    // 每组最多二十段，汉字够用，也不用把 CN 表一路写到一百。
    const norm = s => String(s || '').replace(/[\s·•\-—_—]/g, '');
    for (const k of keys) {
      let n = 0;
      const body = groups[k].map(it => {
        n += 1;
        // 副行只放短的：拍 / 句 / 有没有收场，最后才是章节卡。
        // 章节卡常常与主名一字不差（「彩霞山北麓·张铁的练功石」），重复时省掉；
        // 放不下的部分交给 CSS 省略 —— 拍数在前，截掉的只会是地名。
        const nt = norm(it.title), nn = norm(it.name);
        const showTitle = !!nt && nt !== nn && nn.indexOf(nt) < 0 && nt.indexOf(nn) < 0;
        return '<div class="brk-row cs-row' + (it.seen ? ' seen' : '') + '">'
          + '<i>' + (CN[n - 1] || n) + '</i>'
          + '<span><span class="cs-nm">' + (STORY_REPLAY_NAME[it.id] || it.name) + '</span>'
          + '<span class="cs-meta">' + it.steps + ' 拍 · ' + it.lines + ' 句'
          + (it.chain.length > 1 ? ' · 连收场' : '')
          + (showTitle ? ' · ' + it.title : '') + '</span></span>'
          + '<button class="btn small" data-story="' + it.id + '">回看 ▸</button>'
          + '</div>';
      }).join('');
      // 整组都没走到过的，组头挂「未至」：数据仍全列（老存档也能回看），
      // 但不给刚进药庐的玩家一个「后头谁死了」的目录。
      const reached = id => save.mapId === id
        || (Array.isArray(save.cleared) && save.cleared.indexOf(id) >= 0)
        || (Array.isArray(save.unlocked) && save.unlocked.indexOf(id) >= 0);
      const allAhead = groups[k].every(it => !reached(it.home));
      h += foldGroup('story', k, realmGroupName(k) + (allAhead ? ' · 未至' : ''), groups[k].length, body, openKey);
    }
    return h + '</div></div>';
  }

  // ==================== 洞府分组折叠（手风琴） ====================
  // 列表一长，「找那一件」就变成「往下滚」。按类收起来，一次只开一组。
  // 大境界：境界名有「炼气期一层」「筑基初期」「大乘期」三种写法，不能靠切后缀，
  // 用关键词表取第一个命中项。
  const BIG_REALM_KEYS = ['炼气', '筑基', '结丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '真仙', '金仙', '太乙', '大罗', '道祖'];
  function bigRealmOf(lv) {
    const nm = realmName(Math.max(1, lv | 0));
    for (const k of BIG_REALM_KEYS) if (nm.indexOf(k) >= 0) return k;
    return '其他';
  }
  function bigRealmIdx(name) { const i = BIG_REALM_KEYS.indexOf(name); return i < 0 ? BIG_REALM_KEYS.length : i; }
  // 组头怎么写：「炼气」要念成「炼气期」，「真仙」「大罗」本身已经是一个完整的说法
  const REALM_NO_QI = ['真仙', '金仙', '太乙', '大罗', '道祖', '其他'];
  function realmGroupName(k) { return REALM_NO_QI.indexOf(k) >= 0 ? k : k + '期'; }
  // 当前页签开着哪一组：没选过就默认「玩家当前所在的大境界」，找不到就第一组。
  // 这样点进功法/炼制，先看到的就是自己这一档，不用先翻。
  function foldOpenOf(tab, keys, prefer) {
    if (!G.caveFold) G.caveFold = {};
    let k = G.caveFold[tab];
    if (k === undefined) k = (prefer && keys.indexOf(prefer) >= 0) ? prefer : keys[0];
    if (k && keys.indexOf(k) < 0) k = (prefer && keys.indexOf(prefer) >= 0) ? prefer : keys[0];
    G.caveFold[tab] = k || '';
    return G.caveFold[tab];
  }
  function foldGroup(tab, key, title, count, bodyHtml, openKey) {
    const open = openKey === key;
    return '<div class="fold' + (open ? ' open' : '') + '">' +
      '<button class="fold-h" data-fold-tab="' + tab + '" data-fold-key="' + key + '">' +
      '<span class="fh-name">' + title + '</span>' +
      '<span class="fh-n">' + count + '</span>' +
      '<span class="fh-ar">▾</span></button>' +
      '<div class="fold-b">' + bodyHtml + '</div></div>';
  }
  // 依大境界把条目分桶（桶按境界先后排，桶内由调用方排）
  function bucketByRealm(items, lvOf) {
    const m = {};
    for (const it of items) {
      const k = bigRealmOf(lvOf(it));
      (m[k] = m[k] || []).push(it);
    }
    return Object.keys(m).sort((a, b) => bigRealmIdx(a) - bigRealmIdx(b)).map(k => ({ realm: k, list: m[k] }));
  }

  // 把 0~100 的百分数念成修仙口吻的「成」：一成=10%，五成多=五成出头，不足一成=不到一成
  const CHENG_CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  function pctCheng(p) {
    p = Math.round(p || 0);
    if (p <= 0) return '无';
    if (p >= 100) return '十成';
    const whole = Math.floor(p / 10), rem = p - whole * 10;
    if (whole === 0) return '不足一成';
    return rem === 0 ? (CHENG_CN[whole] + '成') : (CHENG_CN[whole] + '成多');
  }
  // 增量：+10% → 加一成；+8% → 加不足一成
  function pctChengDelta(d) {
    d = Math.round(d || 0);
    if (d <= 0) return '';
    if (d >= 100) return '加十成';
    const whole = Math.floor(d / 10), rem = d - whole * 10;
    if (whole === 0) return '加不足一成';
    return rem === 0 ? ('加' + CHENG_CN[whole] + '成') : ('加' + CHENG_CN[whole] + '成多');
  }
  function pct(v) { return (v >= 0 ? '+' : '') + Math.round(v * 100) + '%'; }
  function renderCaveStat(lv) {
    const g = gearBonus();
    const rs = realmSum(lv);
    const maxhp = 100 + rb('maxhp') + (save.bonuses.maxhp || 0) + rs.hp + (g.maxhp || 0);
    const dmg = (1 + rb('dmg') + (save.bonuses.dmg || 0) + (g.dmg || 0)) * (1 + rs.dmg);
    const atk = 1 / (1 + rb('atkSpd') + (save.bonuses.atkSpd || 0) + (g.atkSpd || 0) + rs.atk);
    const spd = 1 + rb('spd') + (save.bonuses.spd || 0) + (g.spd || 0) + rs.spd;
    const crit = 0.05 + rb('crit') + (save.bonuses.crit || 0) + (g.crit || 0);
    const armor = Math.min(0.62, rb('armor') + (save.bonuses.armor || 0) + (g.armor || 0));
    const rows = [
      ['境界', curRealmName()],
      ['生命上限', Math.round(maxhp)],
      ['伤害倍率', '×' + dmg.toFixed(2)],
      ['出手间隔', '×' + atk.toFixed(2)],
      ['移动速度', '×' + spd.toFixed(2)],
      ['重击', Math.round(crit * 100) + '%'],
      ['减伤', Math.round(armor * 100) + '%'],
      ['每秒回血', ((0.7 * ((save.cultivate.skills || {}).regen || 0)) + rb('regen') + (save.bonuses.regen || 0) + (g.regen || 0)).toFixed(1)],
      // 底子由驱物术的神念决定（练得越深越广），装备与丹药的加成在其上乘
      ['拾取范围', Math.round(Math.max(46, swordPickupR()) * (1 + rb('pickup') + (save.bonuses.pickup || 0) + (g.pickup || 0))) + 'px'],
      ['修为加成', pct(rb('xpMul') + (save.bonuses.xpMul || 0) + (g.xpMul || 0))],
      ['已佩法器', equippedCount() + ' / 4']
    ];
    const grid = rows.map(r => '<div class="statcell"><i>' + r[0] + '</i><b>' + r[1] + '</b></div>').join('');
    // 功法
    const sk = save.cultivate.skills || {};
    const skRow = SKILLS.map(s => {
      const n = sk[s.id] || 0;
      return '<div class="skipill' + (n ? ' on' : '') + '"><span>' + s.icon + '</span><b>' + s.name + '</b><i>' + (n ? (n + ' / ' + s.max + ' 重') : '未习') + '</i></div>';
    }).join('');
    // 进度
    const mainMaps = MAPS.filter(x => !x.side), sideMaps = MAPS.filter(x => x.side);
    const clearedN = mainMaps.filter(x => save.cleared.indexOf(x.id) >= 0).length;
    const sideOpen = sideMaps.filter(x => save.unlocked.indexOf(x.id) >= 0).length;
    const sideDone = sideMaps.filter(x => save.cleared.indexOf(x.id) >= 0).length;
    const caveN = save.caves.length;
    const diffN = Object.keys(save.diffClear).reduce((a, k) => a + Object.keys(save.diffClear[k]).length, 0);
    return '<div class="cave-sec"><div class="cs-title">修为</div><div class="statgrid">' + grid + '</div></div>' +
      '<div class="cave-sec"><div class="cs-title">功法</div><div class="skipills">' + skRow + '</div></div>' +
      '<div class="cave-sec"><div class="cs-title">行迹</div><div class="statgrid">' +
      '<div class="statcell"><i>已了地图</i><b>' + clearedN + ' / ' + mainMaps.length + '</b></div>' +
      '<div class="statcell"><i>支线</i><b>' + sideDone + ' / ' + sideOpen + ' 已开 ' + sideMaps.length + '</b></div>' +
      '<div class="statcell"><i>洞府</i><b>' + caveN + '</b></div>' +
      '<div class="statcell"><i>难度首破</i><b>' + diffN + '</b></div>' +
      '<div class="statcell"><i>累计通关</i><b>' + (save.wins || 0) + '</b></div>' +
      '</div></div>';
  }

  function renderCaveEquip(lv) {
    const slots = SLOTS.map(s => {
      const id = save.equip[s.id];
      const it = id ? Items.get(id) : null;
      const r = it ? RARITY[it.rarity] : null;
      return '<div class="eqslot' + (it ? ' filled' : '') + '" data-slot="' + s.id + '">' +
        '<span class="es-ico">' + s.icon + '</span>' +
        '<div class="es-body"><b>' + s.name + '</b>' +
        '<i style="color:' + (it ? r.color : 'var(--text-4)') + '">' + (it ? it.name : '未佩') + '</i></div>' +
        (it ? '<span class="es-off">卸</span>' : '') +
        '</div>';
    }).join('');
    // 背包里可佩的
    const ids = Object.keys(save.inventory).filter(id => (save.inventory[id] || 0) > 0 && Items.isGear(id));
    let list = '';
    if (!ids.length) list = '<div class="shopempty">储物袋里没有可佩之物。山里的妖兽与魔修身上倒常见。</div>';
    else {
      // 按槽位收进折叠组：兵器 / 护甲 / 佩饰 / 符宝。
      // 组内仍按珍稀度降序 —— 同类的物件摆在一起，「这件比身上那把强多少」才比得出来。
      const bySlot = {};
      for (const id of ids) { const it = Items.get(id); (bySlot[it.slot] = bySlot[it.slot] || []).push(id); }
      const slotKeys = SLOTS.map(s => s.id).filter(k => bySlot[k]);
      const openSlot = foldOpenOf('equip', slotKeys);
      for (const k of slotKeys) {
        const sd = SLOTS.find(x => x.id === k) || { name: k, icon: '◆' };
        const rows = bySlot[k]
          .sort((a, b) => (Items.get(b).rarity - Items.get(a).rarity) || (Items.get(a).name < Items.get(b).name ? -1 : 1))
          .map(id => {
            const it = Items.get(id), r = RARITY[it.rarity], s = SLOTS.find(x => x.id === it.slot);
            const on = save.equip[it.slot] === id;
            const ok = lv >= reqLv(it.req || 1);
            return '<div class="gearrow' + (ok ? '' : ' locked') + (on ? ' equipped' : '') + '" data-equip="' + id + '">' +
              '<div class="gr-main"><b style="color:' + r.color + '">' + it.name + '</b>' +
              '<i>' + r.name + ' · ' + (s ? s.name : '') + '　' + it.desc + '</i></div>' +
              '<div class="gr-right">' +
              (ok ? (on ? '<span class="gr-on">已佩</span>' : '<span class="sr-btn buy">佩上</span>')
                : '<span class="gr-need">需' + realmName(it.req) + '</span>') +
              '<span class="sr-own">×' + save.inventory[id] + '</span>' +
              (sellableCount(id) > 0 && !it.unique ? '<button class="sr-btn ghost" data-decomp="' + id + '">拆</button>' : '') +
              '</div></div>';
          }).join('');
        list += foldGroup('equip', k, sd.icon + ' ' + sd.name, bySlot[k].length + ' 件', rows, openSlot);
      }
    }
    // 储物袋其他：装备之外的所有物（丹药 / 符箓 / 灵物 / 丹方 / 材料）
    const bookIds = new Set((window.RECIPES || []).filter(r => r.book).map(r => r.book));
    const recipesByBook = {};
    for (const r of (window.RECIPES || [])) if (r.book) (recipesByBook[r.book] = recipesByBook[r.book] || []).push(r);
    function catOf(it) {
      if (!it) return 'misc';
      if (it.slot) return 'gear';
      if (it.craftOnly === 'alchemy') return 'pill';
      if (it.buffs && !it.mat) return 'talisman';
      if (it.mat) return bookIds.has(it.id) ? 'book' : 'mat';
      if (it.effect) return 'elixir';
      return 'misc';
    }
    const groups = { pill: [], talisman: [], elixir: [], book: [], mat: [] };
    for (const id of Object.keys(save.inventory)) {
      const n = save.inventory[id] || 0; if (n <= 0) continue;
      const it = Items.get(id); if (!it) continue;
      const c = catOf(it);
      if (c === 'gear' || c === 'misc' || !groups[c]) continue;
      groups[c].push(id);
    }
    const groupMeta = [
      ['pill', '丹药', '服下即见效，限时增益'],
      ['talisman', '符箓', '催动即生效，限时增益'],
      ['elixir', '灵物', '灵石 / 灵液等，捏碎吞吐灵气'],
      ['book', '丹方', '未用的丹方 · 持方方可开炉炼此药'],
      ['mat', '材料', '炼丹 / 炼器 / 制符之料，也可折价卖出']
    ];
    let other = '';
    for (const [key, title, note] of groupMeta) {
      const ids = groups[key]; if (!ids.length) continue;
      // 「用」按钮按类别换字眼：丹药曰服、符箓曰催、灵物曰捏
      const useLabel = key === 'pill' ? '服' : key === 'talisman' ? '催' : '捏';
      ids.sort((a, b) => (Items.get(b).rarity - Items.get(a).rarity) || (a < b ? -1 : 1));
      let rows = '';
      for (const id of ids) {
        const it = Items.get(id), r = RARITY[it.rarity], n = save.inventory[id];
        const consumable = (key === 'pill' || key === 'talisman' || key === 'elixir')
          && !isGateNeed(id) && canUse(it);
        const d = (key === 'book' && recipesByBook[id])
          ? ('可炼：' + recipesByBook[id].map(x => x.name).join('、'))
          : (it.desc.length > 42 ? it.desc.slice(0, 42) + '…' : it.desc);
        rows += '<div class="bagrow" data-item="' + id + '">' +
          '<div class="gr-main"><b style="color:' + r.color + '">' + it.icon + ' ' + it.name + '</b>' +
          '<i>' + r.name + '　' + d + '</i></div>' +
          '<div class="gr-right">' +
          (consumable ? '<button class="sr-btn buy" data-use="' + id + '">' + useLabel + '</button>' : '') +
          '<span class="sr-own">×' + n + '</span></div></div>';
      }
      other += '<div class="baggrp"><div class="cs-sub">' + title + '</div>' +
        '<div class="cs-note">' + note + '</div>' +
        '<div class="baglist">' + rows + '</div></div>';
    }
    if (!other) other = '<div class="shopempty">储物袋其他空空如也。</div>';

    return '<div class="cave-sec"><div class="cs-title">身上法器</div><div class="equipgrid">' + slots + '</div>' +
      '<div class="cs-note">佩上即生效，可随时更换；境界不足者佩不动。</div></div>' +
      '<div class="cave-sec"><div class="cs-title">储物袋 · 可佩之物</div><div class="gearlist">' + list + '</div></div>' +
      '<div class="cave-sec"><div class="cs-title">储物袋 · 其他</div>' + other + '</div>';
  }

  function renderCaveCraft(c, kind, lv) {
    const kd = RECIPE_KINDS[kind];
    if (!kd) return '<div class="cave-sec empty"><div class="cs-empty">此地并无这般工坊。</div></div>';
    const list = Recipes.of(kind);
    let html = '<div class="cave-sec"><div class="cs-title">' + kd.icon + ' ' + kd.name + '</div>' +
      '<div class="cs-note">' + kd.tip + '　材料可在战斗中获得，也可在坊市买入。</div>' +
      '<div class="cs-note brk-hint">缺哪一味，点料名就写它去哪儿取。方子按境界收着，点开哪一档看哪一档。</div>';
    // 按境界收起来：一路列下来有十几二十条，翻到后面就找不着自己在哪一档了
    const buckets = bucketByRealm(list, r => r.req || 1);
    const openRealm = foldOpenOf('craft:' + kind, buckets.map(b => b.realm), bigRealmOf(lv));
    for (const bk of buckets) {
      let rows = '';
      for (const r of bk.list) {
        const outItem = Items.get(r.out);
        const rar = outItem ? RARITY[outItem.rarity] : RARITY[0];
        const okReq = lv >= reqLv(r.req || 1);
        const okBook = hasFormula(r);
        const okStone = (save.stones || 0) >= r.cost;
        let okMat = true;
        const mats = r.mats.map(m => {
          const have = save.inventory[m[0]] || 0;
          if (have < m[1]) okMat = false;
          const it = Items.get(m[0]);
          // 料名可点：缺的、够的都点得，点一下就知道去哪儿取
          return '<span class="mat clk' + (have >= m[1] ? ' ok' : '') + '" data-mat="' + m[0] + '">' +
            (it ? it.name : m[0]) + ' ' + Math.min(have, 99) + '/' + m[1] + '</span>';
        }).join('');
        const can = okReq && okBook && okStone && okMat;
        // 火候几成，先让人看见。炼坏了材料是不退的
        const effRate = craftRateOf(r);
        const ratePct = Math.round(effRate * 100);
        const profTip = (r.kind === 'alchemy' && alchemyCount() > 0) ? '（含熟手 ' + Math.round(alchemyProf() * 100) + '%）' : '';
        const cooling = r.kind === 'alchemy' && craftOnCool();
        const craftLabel = cooling ? ('文火 ' + Math.ceil(craftCoolLeft() / 1000) + 's') : '炼制';
        rows += '<div class="recrow' + (can ? ' can' : '') + '">' +
          '<div class="rr-main"><b style="color:' + rar.color + '">' + r.name + (r.outN > 1 ? ' ×' + r.outN : '') + '</b>' +
          '<span class="rr-rate">成算 ' + ratePct + '%' + profTip + (ratePct < 100 ? ' · 败则料尽' : '') + '</span>' +
          '<div class="rr-mats">' + mats + '<span class="mat stone' + (okStone ? ' ok' : '') + '">灵石 ' + r.cost + '</span></div>' +
          '<em>' + r.desc + '</em></div>' +
          '<div class="rr-right">' +
          (!okBook ? '<span class="gr-need">缺丹方</span>'
            : okReq ? '<button class="sr-btn buy" data-craft="' + r.id + '"' + ((can && !cooling) ? '' : ' disabled') + '>' + craftLabel + '</button>'
            : '<span class="gr-need">需' + realmName(r.req) + '</span>') +
          '</div></div>';
      }
      html += foldGroup('craft:' + kind, bk.realm, realmGroupName(bk.realm), bk.list.length + ' 方', rows, openRealm);
    }
    html += '</div>';
    return html;
  }

  // 这门功法怎么用：近战 / 远程 / 领域 / 常驻，写在面板上省得猜
  function skillTypeLabel(s) {
    if (s.type === 'passive') return '常驻';
    if (s.type === 'ranged') return '远程';
    if (s.type === 'ranged_aoe') return '远程群攻';
    if (s.type === 'aura') return '近身领域';
    return '近战';
  }
  function renderCaveSkill(lv) {
    const c = cultObj();
    const cap = slotCapOf(lv);
    const eq = equippedOf();
    let html = '<div class="cave-sec"><div class="cs-title">功法</div>' +
      '<div class="cs-note">学过的不等于身上在用。进攻型功法身上同时运 <b>' + eq.length + ' / ' + cap + '</b> 门 —— 境界越高，运得越多；' +
      '被动功法学会即常驻，不占装配槽，也不用运起。境界一破，进攻型旧功法自动卸下只留一门主力；要不要戴回来，自己动手。</div>';
    let any = false;
    // 按所授境界收起来：炼气期一口气授五门，往上一路还有十几门，
    // 平铺下来找一门要滚半屏。组头就是目录，点哪档开哪档。
    const learned = SKILLS.filter(s => (c.skills[s.id] || 0) > 0);
    const buckets = bucketByRealm(learned, s => s.minLv || 1);
    const openSk = foldOpenOf('skill', buckets.map(b => b.realm), bigRealmOf(lv));
    for (const bk of buckets) {
      let rows = '';
      for (const s of bk.list) {
        any = true;
        const lv2 = c.skills[s.id] || 0;
        const passive = s.type === 'passive';
        const on = passive || eq.indexOf(s.id) >= 0;
        const top = window.skillCapById ? window.skillCapById(s.id, lv) : s.max;
        const okLv = lv >= (s.minLv || 1);
        rows += '<div class="recrow' + (on ? ' can' : '') + '">' +
          '<div class="rr-main"><b>' + ico(s.icon) + s.name + '　' + lv2 + ' 重' + (s.main ? '　· 主力' : '') + '　[' + skillTypeLabel(s) + ']' + '</b>' +
          '<em>' + s.desc + '　此境可至 ' + top + ' 重' + (okLv ? '' : '　· 境界不足') + '</em></div>' +
          '<div class="rr-right">' + (passive
            ? '<span class="pf-count">常驻</span>'
            : '<button class="sr-btn' + (on ? ' ghost' : ' buy') + '" data-skill="' + s.id + '">' + (on ? '卸下' : '运起') + '</button>') +
          '</div></div>';
      }
      html += foldGroup('skill', bk.realm, realmGroupName(bk.realm), bk.list.length + ' 门', rows, openSk);
    }
    // 未习法诀（藏经）：储物袋里的法诀，点「学习」才记入已习得；书留架上，日后被清可重学
    const manualItems = (window.ALL_ITEMS || []).filter(it => it.teach && (save.inventory[it.id] || 0) > 0);
    if (manualItems.length) {
      html += '<div class="cave-sec"><div class="cs-title">未习法诀（藏经）</div>' +
        '<div class="cs-note">袋里这些法诀还没研习。点「学习」即化开此册、永久习得这门功法，手册随之用掉；' +
        '习得后再不会因切图被清。储物袋里「化开」也是同一回事（掉落/奖励所得法诀不入袋，直接化开）。</div>';
      for (const it of manualItems) {
        const tid = it.teach;
        const d = window.skillById ? window.skillById(tid) : null;
        const learned = !!(c.skills[tid]);
        const okLv = d && lv >= (d.minLv || 1);
        html += '<div class="recrow">' +
          '<div class="rr-main"><b>' + ico(it.icon) + (d ? d.name : it.name) + (learned ? '　· 已习' : '') + '</b>' +
          '<em>' + (d ? d.desc : it.desc) + (okLv ? '' : '　· 境界不足，学了也运不起') + '</em></div>' +
          '<div class="rr-right">' + (learned
            ? '<button class="sr-btn ghost" data-discard="' + it.id + '">弃</button>'
            : '<button class="sr-btn buy" data-learn="' + it.id + '">学习</button>') + '</div></div>';
      }
      html += '</div>';
    }
    if (!any) html += '<div class="cs-empty">一门都还没学过。</div>';
    html += '</div>';
    return html;
  }
  function learnSkill(id) {
    const c = cultObj();
    const d = window.skillById ? window.skillById(id) : null;
    if (!d) return false;
    if (c.skills[id]) { notify('这门已学过'); return false; }
    c.skills[id] = 1;
    // 标记「手动研习」：过图剪枝豁免，永久在册（书留架上、日后被清也可重学）
    save.learnedManuals[id] = true;
    // 新学的进攻型功法：槽位还空着就先戴上，省一趟洞府（旧功法不会被带回来）
    if (d.type !== 'passive') {
      const eqNow = c.equipped || (c.equipped = []);
      if (eqNow.indexOf(id) < 0) {
        const lvNow = Math.max(c.level || 1, save.best.level || 1);
        if (eqNow.length < slotCapOf(lvNow)) eqNow.push(id);
      }
    }
    writeSave(); Sfx.buff();
    bsubNote('习得 · ' + d.name);
    return true;
  }

  // 能装进快捷栏的消耗品：袋里有、且是即食即用的那类
  function quickItems() {
    // 能装进快捷栏的：丹药 / 符箓 / 灵石 —— 有即时功效或有「限时增益」的都算
    return ITEMS.filter(i => !i.slot && !i.mat && !i.unique && (i.effect || i.buffs) && (save.inventory[i.id] || 0) > 0);
  }
  // 战斗里的补血键不需要预先装配：袋里有回血丹就能点。
  // 这一节只报「现在有什么、吃哪一味」—— 不再让玩家为一场仗先回洞府配两格。
  function renderCaveQuick(lv) {
    const cs = healCandidates();
    let html = '<div class="cave-sec"><div class="cs-title">战斗中补血</div>' +
      '<div class="cs-note">战斗画面右侧那一颗「丹」。点一下即服，回气 ' + QUICK_CD.item +
      ' 息；先吃够补上缺口的最小一味，缺口大才动好药 —— 不必预先装配。</div>';
    html += cs.length
      ? '<div class="cs-note">袋中现有：' + cs.map(it => it.icon + ' ' + it.name + '（' + (save.inventory[it.id] || 0) + '）').join('　') + '</div>'
      : '<div class="cs-note">袋中暂无回血丹药 · 坊市可买，丹炉可炼</div>';
    return html + '</div>';
  }

  function renderCavePet(lv) {
    normalizePets();
    const owned = save.pets || [];
    const cap = petCap(), bag = petBagName();
    let html = '<div class="cave-sec"><div class="cs-title">灵兽袋</div>' +
      '<div class="cs-note">' + (bag ? ('用的是「' + bag + '」，袋中自成禁制空间，养 ' + owned.length + ' / ' + cap + ' 只。')
                                     : ('还没有灵兽袋 —— 怀里只揣得下一只。')) + '</div>';
    // 挂机喂养
    const feedOn = !!(save.petFeed && save.petFeed.on);
    html += '<div class="recrow' + (feedOn ? ' can' : '') + '">' +
      '<div class="rr-main"><b>挂机喂养 · ' + (feedOn ? '开着' : '关着') + '</b>' +
      '<em>每段时辰自动喂一颗饲灵丸（没有就折四块灵石），灵兽自己长阶，不必守着。</em></div>' +
      '<div class="rr-right"><button class="sr-btn' + (feedOn ? ' ghost' : ' buy') + '" data-feed="1">' +
      (feedOn ? '关掉' : '开') + '</button></div></div>';
    if (feedOn) html += '<div class="cs-note">饲灵丸存量 ' + (save.inventory['m_siling'] || 0) + ' 颗　灵石 ' + (save.stones || 0) + '</div>';
    html += '</div>';

    // 掌天瓶·催熟（P0-3）：绿液催熟灵草/灵宠，噬金虫养成全靠它
    const hasBottle = (save.inventory['zhangtian'] || 0) > 0 || (save.inventory['gupu'] || 0) > 0;
    const gl = save.greenLiquid || 0;
    html += '<div class="cave-sec" style="border-top:1px dashed #2a5a4a"><div class="cs-title">掌天瓶 · 催熟</div>' +
      '<div class="cs-note">掌天瓶是韩立的金手指。绿液催熟灵草、加速灵宠成长 —— 噬金虫一脉尤其离不开它。' +
      (hasBottle ? '' : '（需先得掌天瓶）') + '　绿液存量 ' + gl + ' 滴。</div>';
    if (hasBottle) {
      const canCu = gl > 0 && !!save.pet;
      html += '<div class="rr-right" style="justify-content:flex-start">' +
        '<button class="sr-btn' + (canCu ? ' buy' : ' ghost') + '" data-cul>' + (canCu ? '催熟灵宠（耗 1 绿液）' : (gl > 0 ? '放出一只灵宠再催' : '绿液不足')) + '</button></div>';
    }
    html += '</div>';

    // 待孵的卵：灵兽袋满时卵会退回来，搁这儿等腾地方
    const eggs = eggRows();
    if (eggs.length) {
      html += '<div class="cave-sec"><div class="cs-title">待孵的卵</div>' +
        '<div class="cs-note">路上捡的、打出来的，先收在储物袋里。灵兽袋腾出地方了再孵 —— 孵出来直接进袋。</div>';
      for (const g of eggs) {
        const d = petDefOf(g.to);
        const full = petRoom() <= 0;
        html += '<div class="recrow' + (full ? '' : ' can') + '">' +
          '<div class="rr-main"><b>' + ico(g.icon || '🥚') + g.name + ' ×' + g.n + '</b>' +
          '<em>孵出「' + (d ? d.name : g.to) + '」' + (full ? '　灵兽袋已满，先放生一只再说' : '') + '</em></div>' +
          '<div class="rr-right"><button class="sr-btn' + (full ? ' ghost' : ' buy') + '" data-hatch="' + g.id + '"' +
          (full ? ' disabled' : '') + '>孵化</button></div></div>';
      }
      html += '</div>';
    }

    if (!owned.length) {
      html += '<div class="cave-sec"><div class="cs-title">灵宠</div>' +
        '<div class="cs-empty">还没有灵宠。<br>有些是路上捡的卵孵的，有些是打出来的 —— 遇到了才有的带。</div></div>';
      return html;
    }
    const ti = allyTier();
    const cdTxt = '护体 ' + allyArtCd('guard').toFixed(2) + 's　近身 ' + allyArtCd('melee').toFixed(2) +
      's　远击 ' + allyArtCd('ranged').toFixed(2) + 's';
    html += '<div class="cave-sec"><div class="cs-title">灵宠</div>' +
      '<div class="cs-note">带一只出门。它会在你眼前这一屏里自己找怪打，近的贴身、远的拉开，不再绕着你转；<br>' +
      '遇上弹幕或要撞上了，会像你开大衍挂机那样侧身让半步，让完接着自己打，不站桩；<br>' +
      '见了 Boss 或精英怪则远远拉开距离慢慢磨，不往跟前凑。<br>' +
      '各有三门本事（护体 / 近身 / 远击）轮着使，出手快慢跟着你当前境界的功法走 —— 眼下 ' + cdTxt + '；<br>' +
      '本命绝学 <b>' + ti.label + '</b>（威势 ×' + ti.mul.toFixed(2) + '）隔一阵来一下。' + ti.note + '<br>' +
      '性子各有不同，带谁出门看这一条：<b>攻</b> 自己找最近的打；<b>困</b> 先按住最靠近你的那只；<b>补</b> 贴着你走，专打近身的；<b>守</b> 你血薄时插到你和敌人之间。<br>' +
      '带出门打完一整图才算一场同行，袋子躺着的不算。<b>相熟</b>（8 场）之后本命绝学来得快些；<b>生死之交</b>（25 场）殒了也自个儿回来 —— 你带着他的名分把那一图走完，他就回来了。<br>' +
      '也会真挨打：血量是你满血的一半（不显血条）；殒了十息，灵石够就自动扣 10000 灵石复生；当时不够就欠着不复生，出去攒够钱，回洞府交钱才能起身。</div>';
    for (const e of owned) {
      const id = e.id;
      const p = petDefOf(id);
      if (!p) continue;
      const on = save.pet === id;
      const need = petXpNeed(e.lv || 1);
      const dmgUp = Math.round((petDmgMul(id) - 1) * 100);
      const catLabel = { pet: '灵宠', puppet: '傀儡', spirit: '器灵', avatar: '化身' }[p.cat] || '灵宠';
      const ask = allySkillOf(id);
      // 第118轮：三条完整说明在窄屏洞府里会把「已殒 / 交钱复活」挤成竖排，只留紧凑标签。
      // 详细描述仍在 window.ALLY_ARTS 数据表里，闸门读的是数据表，不是这段排版文字。
      // 不能用 <b>：.rr-main b 是 display:block，每个标签会各占一行（实拍里竖成六行）
      const artTxt = (window.ALLY_ART_KINDS || []).map(k => {
        const a = window.allyArtOf(id, k);
        return a ? a.name : '';
      }).filter(Boolean).join(' · ');
      const rl = (window.allyRoleOf ? window.allyRoleOf(id) : { role: '攻', note: '' });
      const dead = !!(save.allyDead && save.allyDead[id]);
      const canPay = (save.stones || 0) >= ALLY_REVIVE_COST;
      const owe = !!(save.allyOwe && save.allyOwe[id]);
      // 同行纪：这本账只记「带出门的那一个」，所以这里的数字就是这一只的往来
      const bd = bondOf(id);
      const effCd = ask ? (Math.round(ask.cd * bondCdMul(id) * 10) / 10) : 0;
      html += '<div class="recrow' + (on && !dead ? ' can' : '') + '">' +
        '<div class="rr-main"><b>' + ico(p.icon || '🐾') + p.name + '　第 ' + (e.lv || 1) + ' 阶' +
        (dead ? ' · <span style="color:#8f2f24">已殒</span>' : (on ? ' · 随行' : '')) +
        '　<span class="ally-role" data-role="' + rl.role + '">' + rl.role + '</span>' +
        '　<span class="bond" data-bond="' + bd.tier + '">' + bd.label + '</span></b>' +
        '<em>' + (catLabel !== '灵宠' ? '<span class="pet-cat">' + catLabel + '</span>　' : '') +
        p.desc + '　（' + p.from + '）　威势 +' + dmgUp + '%　修为 ' + Math.floor(e.xp || 0) + ' / ' + need + '</em>' +
        (rl.note ? '<em class="ally-note">' + rl.note + '</em>' : '') +
        '<em class="bond-line">同行 ' + bd.n + ' 场' + (bd.down ? ' · 殒过 ' + bd.down + ' 回' : '') +
        (bd.next ? '　再 ' + bd.next.left + ' 场到「' + bd.next.label + '」' : '　已是最深一档') + '</em>' +
        (ask ? '<em>【' + ask.name + ' · ' + effCd + '秒】' + ask.desc + '</em>' : '') +
        (artTxt ? '<em style="white-space:nowrap">三功：' + artTxt + '</em>' : '') +
        (dead ? '<em style="color:#8f2f24">殒落中 · 复活需 ' + ALLY_REVIVE_COST + ' 灵石，现有 ' + Math.round(save.stones || 0) + '</em>' : '') +
        (owe ? '<em style="color:#8f2f24">欠费待交 · 不会自动复生，出去攒够钱回洞府交钱</em>' : '') + '</div>' +
        '<div class="rr-right">' +
        (dead ? '<button class="sr-btn' + (canPay ? ' buy' : ' ghost') + '" data-revive="' + id + '">交钱复活</button> ' : '') +
        '<button class="sr-btn' + (on ? ' ghost' : ' buy') + '" data-pet="' + id + '">' + (on ? '收回' : '放出') + '</button> ' +
        '<button class="sr-btn ghost' + (G._releaseArm && G._releaseArm.id === id ? ' release-arm' : '') + '" data-release="' + id + '">' +
        (G._releaseArm && G._releaseArm.id === id ? '再按一次' : '放生') + '</button></div></div>';
    }
    html += '</div>';
    return html;
  }

  function renderCaveMate(lv) {
    const owned = save.mates || [];
    const ti = allyTier();
    const cdTxt = '护体 ' + allyArtCd('guard').toFixed(2) + 's　近身 ' + allyArtCd('melee').toFixed(2) +
      's　远击 ' + allyArtCd('ranged').toFixed(2) + 's';
    let html = '<div class="cave-sec"><div class="cs-title">同伴</div>' +
      '<div class="cs-note">按剧情出现的人。带一个出门，他也在你眼前这一屏里自己找怪打，出手比灵宠重，也比灵宠慢；<br>' +
      '遇上弹幕或要撞上了，会像你开大衍挂机那样侧身让半步，让完接着自己打，不站桩；<br>' +
      '见了 Boss 或精英怪则远远拉开距离慢慢磨，不往跟前凑。<br>' +
      '护体 / 近身 / 远击三门轮着使，快慢跟着你当前境界 —— 眼下 ' + cdTxt + '；<br>' +
      '本命绝学仍隔一阵来一下，眼下 <b>' + ti.label + '</b>（威势 ×' + ti.mul.toFixed(2) + '）。<br>' +
      '性子各有不同，带谁出门看这一条：<b>攻</b> 自己找最近的打；<b>困</b> 先按住最靠近你的那只；<b>补</b> 贴着你走，专打近身的；<b>守</b> 你血薄时插到你和敌人之间。<br>' +
      '带出门打完一整图才算一场同行。<b>相熟</b>（8 场）之后本命绝学来得快些；<b>生死之交</b>（25 场）殒了也自个儿回来 —— 你带着他的名分把那一图走完，他就回来了。<br>' +
      '同伴也会挨打、会殒落：血量是你满血的一半（不显血条），十息后灵石够才扣 10000 灵石复生；当时不够就欠着，出去攒够钱回洞府交钱，不会自己起身。</div>';
    // 厉飞雨·双身份化名系统（P0-1）：七玄门篇章后解锁，不进队伍、不参战
    if (save.liUnlocked) {
      const faded = G.player && G.player.level >= (lifCfg().fadeRealm || 112);
      html += '<div class="cave-sec" style="border-top:1px dashed #5a4a2a">' +
        '<div class="cs-title">化名系统 · 厉飞雨 / 韩天尊</div>' +
        '<div class="cs-note">干脏活让「厉飞雨」背锅（黑声望 ' + (save.repBlack || 0) + '），好事以「韩天尊」本尊留名（白声望 ' + (save.repWhite || 0) + '）。' +
        (faded ? '化神之后马甲无人信，已锁回本尊。' : '') + '</div>' +
        '<div class="rr-right" style="justify-content:flex-start">' +
        '<button class="sr-btn ' + (save.identity === 'li' ? 'buy' : 'ghost') + '" data-identity="li"' + (faded ? ' disabled' : '') + '>厉飞雨（马甲）</button> ' +
        '<button class="sr-btn ' + (save.identity === 'han' ? 'buy' : 'ghost') + '" data-identity="han"' + (faded ? ' disabled' : '') + '>韩天尊（本尊）</button></div></div>';
    }
    if (!owned.length) {
      html += '<div class="cs-empty">还没有同伴。<br>走剧情，人自会来 —— 该遇上的，躲不掉。</div></div>';
      return html;
    }
    for (const id of owned) {
      const m = (window.MATES || []).find(x => x.id === id);
      if (!m) continue;
      const on = save.mate === id;
      const perk = m.perkText || (m.perk && m.perk.label) || '';
      const msk = allySkillOf(id);
      // 第118轮：三条完整说明在窄屏洞府里会把「已殒 / 交钱复活」挤成竖排，只留紧凑标签。
      // 详细描述仍在 window.ALLY_ARTS 数据表里，闸门读的是数据表，不是这段排版文字。
      // 不能用 <b>：.rr-main b 是 display:block，每个标签会各占一行（实拍里竖成六行）
      const artTxt = (window.ALLY_ART_KINDS || []).map(k => {
        const a = window.allyArtOf(id, k);
        return a ? a.name : '';
      }).filter(Boolean).join(' · ');
      const rl = (window.allyRoleOf ? window.allyRoleOf(id) : { role: '攻', note: '' });
      const dead = !!(save.allyDead && save.allyDead[id]);
      const canPay = (save.stones || 0) >= ALLY_REVIVE_COST;
      const owe = !!(save.allyOwe && save.allyOwe[id]);
      const bd = bondOf(id);
      const effCd = msk ? (Math.round(msk.cd * bondCdMul(id) * 10) / 10) : 0;
      html += '<div class="recrow' + (on && !dead ? ' can' : '') + '">' +
        '<div class="rr-main"><b>' + ico(m.icon || '🙂') + m.name +
        (dead ? ' · <span style="color:#8f2f24">已殒</span>' : (on ? ' · 同行' : '')) +
        '　<span class="ally-role" data-role="' + rl.role + '">' + rl.role + '</span>' +
        '　<span class="bond" data-bond="' + bd.tier + '">' + bd.label + '</span></b>' +
        '<em>' + m.desc + (perk ? '　【' + perk + '】' : '') + '　（' + m.from + '）</em>' +
        (rl.note ? '<em class="ally-note">' + rl.note + '</em>' : '') +
        '<em class="bond-line">同行 ' + bd.n + ' 场' + (bd.down ? ' · 殒过 ' + bd.down + ' 回' : '') +
        (bd.next ? '　再 ' + bd.next.left + ' 场到「' + bd.next.label + '」' : '　已是最深一档') + '</em>' +
        (msk ? '<em>【' + msk.name + ' · ' + effCd + '秒】' + msk.desc + '</em>' : '') +
        (artTxt ? '<em style="white-space:nowrap">三功：' + artTxt + '</em>' : '') +
        (dead ? '<em style="color:#8f2f24">殒落中 · 复活需 ' + ALLY_REVIVE_COST + ' 灵石，现有 ' + Math.round(save.stones || 0) + '</em>' : '') +
        (owe ? '<em style="color:#8f2f24">欠费待交 · 不会自动复生，出去攒够钱回洞府交钱</em>' : '') + '</div>' +
        '<div class="rr-right">' +
        (dead ? '<button class="sr-btn' + (canPay ? ' buy' : ' ghost') + '" data-revive="' + id + '">交钱复活</button> ' : '') +
        '<button class="sr-btn' + (on ? ' ghost' : ' buy') + '" data-mate="' + id + '">' +
        (on ? '暂别' : '同行') + '</button></div></div>';
    }
    html += '</div>';
    return html;
  }

  function renderCaveBreak(lv) {
    // 进阶清单必须按原著境界先后从低到高走，不吃数据文件里的书写顺序。
    // 仙界四关曾在 xianjie.js 里倒着 push，导致真仙期先看到「大罗期 → 道祖」、
    // 默认展开的也是终局关，该破的「真仙期 → 金仙」被压在最底下。
    // 这里按 lv 升序再排一次做兜底；pending（默认展开的那一关）也随之指向紧邻的下一关。
    const list = (window.BREAKTHROUGH || []).slice().sort((a, b) => (a.lv || 0) - (b.lv || 0));
    let html = '';
    // 修为受创：原著里跌回炼气期四层，靠在小寰岛闭关、大量服食丹药一层层修回来
    if (save.wounded) {
      html += '<div class="cave-sec"><div class="cs-title">重修 · 修为受创</div>' +
        '<div class="cs-note">被南宫婉吸干修为，跌回 <b>炼气期四层</b>（原著如此）。' +
        '原著里他在小寰岛闭府，大量服食丹药：<b>一年</b>回到炼气期九层，<b>再一年</b>重回筑基，' +
        '<b>又六年</b>修成大衍诀第二层与身外化身，五十一岁筑基后期。眼下修到 <b>' + curRealmName() + '</b>。</div>';
      for (const st of (window.REBUILD_STAGES || [])) {
        const done = lv >= st.lv;
        const can = !done && (save.stones || 0) >= st.stones;
        html += '<div class="cs-note">' + (done ? '✔ ' : '') + st.label + ' · 归 <b>' + st.to + '</b>' +
          '（灵石 ' + st.stones + '）　' + st.canon + '</div>';
        if (!done) {
          html += '<button class="btn small' + (can ? '' : ' off') + '" data-rebuild="' + st.lv + '">' +
            st.label + ' · 归' + st.to + '</button>';
        }
      }
      html += '</div>';
    }
    html += '<div class="cave-sec"><div class="cs-title">进阶</div>' +
      '<div class="cs-note">大境界不是刷满修为就能过。丹药、材料、灵石、剧情，四样齐备才谈得上冲关；' +
      '而冲关有成败 —— 破境丹押得越多把握越大（各境每枚的加成都不同），只带一枚，也只是赌一把。缺什么这里都写着。</div>';
    let pending = null;
    // 先算一遍状态：折叠组的开/关要靠「当前该破哪一关」定，不能边渲染边定
    const steps = list.map(b => {
      const done = lv >= b.lv;
      const miss = breakMissing(b);
      if (!done && !pending) pending = b;
      return { b, done, miss };
    });
    // 一关一组，默认开「当前这一关」：进来先看到自己在哪，其余全收着
    const stepKeys = steps.map(s => String(s.b.lv));
    const openStep = foldOpenOf('break', stepKeys, pending ? String(pending.lv) : (stepKeys[stepKeys.length - 1] || ''));
    for (const { b, done, miss } of steps) {
      let body = '<div class="cs-note">' + (b.tip || '') + '</div>';
      body += gardenBreakNote(b);
      // 物事齐了：「闭门冲关」按钮顶在最上面，不用往下翻就能点
      if (!done && !miss.length) {
        const bm = MAPS.find(x => x.endLevel === b.lv);
        const c = b.chance || {};
        const pills = breakGatePills(b), rate = breakSuccessRate(b);
        let odds;
        if (b.wushuai) {
          // 五衰关：把握不是这里定的 —— 押几档、扛几道衰，进图之后才问
          odds = '天人有五衰 · 可避开 <b>' + wuCanAvoid(b) + '</b> 道（前两道躲不掉）· ' +
            wuName(b) + ' <b>' + wuHave(b) + '</b> 枚 · 每押一档 <b>' + wuStakeCost(b, 1) + '</b> 枚换 +' +
            pctCheng(((b.wushuai.step != null) ? b.wushuai.step : 0.15) * 100) + ' 把握，可避开的衰少一道';
        } else if (c.booster) {
          const bn = Items.get(c.booster) || { name: '助丹' };
          const n = save.inventory[c.booster] || 0;
          odds = '持丹 <b>' + pills + '</b> 套 · ' + bn.name + ' <b>' + n + '</b> 枚 · 冲关把握 <b>' + pctCheng(rate * 100) + '</b>'
            + (rate >= 1 ? '（十成把握）' : '（每枚 ' + pctChengDelta((c.step || 0.1) * 100) + '；败则丹药尽毁）');
        } else {
          odds = '持丹 <b>' + pills + '</b> 枚 · 冲关把握 <b>' + pctCheng(rate * 100) + '</b>'
            + (rate >= 1 ? '（十成把握）' : '（每枚 ' + pctChengDelta(breakStepOf(b) * 100) + '，' + Math.ceil(1 / breakStepOf(b)) + ' 枚必成；败则丹药尽毁）');
        }
        body += '<div class="cs-note">' + odds + '</div>';
        body += '<button class="btn small" data-breaknow="' + b.lv + '">入' + (bm ? '「' + bm.name + '」' : '洞府') + '冲关 · ' + b.realm + '</button>';
      }
      body += '<div class="brk-list">' + renderBreakList(b) + '</div>';
      // 组头只写「从哪到哪」，状态放右侧小字 —— 两处都写会变成「已过 已过」
      const cnt = done ? '已过'
        : (miss.length && miss.every(m => m.kind === 'level')) ? '差修为'
          : miss.length ? ('差 ' + miss.length + ' 样') : '齐了';
      html += foldGroup('break', String(b.lv), (done ? '✔ ' : '') + b.from + ' → ' + b.realm, cnt, body, openStep);
    }
    html += '</div>';
    return html;
  }
  // 修为门槛行：须达「本境巅峰」（下一道门的前一层）才能冲关。
  // 这道门槛原先不进清单，于是玩家常见「丹/材/石全齐、却无突破按钮、也不知差哪样」的死结 —— 这里显式列出。
  // 只对「下一道该破的门」显示：进阶页会把所有大境界门一并渲染，若每关都列，
  // 玩家远远没到的高阶关会满屏「差修为到巅峰 LvN」，反成噪声。
  function breakLevelRow(b) {
    if (!b) return '';
    const gate = nextBreakGate(save.cultivate.level || 1);
    if (!gate || gate.lv !== b.lv) return '';
    const needLv = (b.lv || 0) - 1;
    if ((save.cultivate.level || 1) >= needLv) return '';
    return breakRow(false, '修', '修为至 ' + (b.from || '') + '·巅峰(Lv' + needLv + ')　' +
      (save.cultivate.level || 1) + ' / ' + needLv + '（闭关静修或入图历练积累）', '');
  }
  function renderBreakList(b) {
    let h = breakLevelRow(b);
    for (const it of (b.items || [])) {
      const have = save.inventory[it[0]] || 0;
      h += breakRow(have >= it[1], '丹', breakNameOf(it[0]) + '　' + have + ' / ' + it[1], it[0]);
    }
    for (const it of (b.needs || [])) {
      const have = save.inventory[it[0]] || 0;
      h += breakRow(have >= it[1], '宝', breakNameOf(it[0]) + '　' + have + ' / ' + it[1] + (it[1] === 1 ? '（天下独一份）' : ''), it[0]);
    }
    for (const mt of (b.mats || [])) {
      const have = save.inventory[mt[0]] || 0;
      h += breakRow(have >= mt[1], '材', breakNameOf(mt[0]) + '　' + have + ' / ' + mt[1], mt[0]);
    }
    if (b.stones) h += breakRow((save.stones || 0) >= b.stones, '石', '灵石　' + (save.stones || 0) + ' / ' + b.stones);
    if (b.skill) {
      const learned = !!((cultObj().skills || {})[b.skill]);
      const sk = window.skillById ? window.skillById(b.skill) : null;
      h += breakRow(learned, '功', (sk ? sk.name : b.skill) + (learned ? '（已习）' : '（须先习得 · 随剧情得法诀·洞府研习）'), 'sk_' + b.skill);
    }
    for (const s of (b.story || [])) {
      const ok = (save.cleared || []).indexOf(s.id) >= 0;
      h += breakRow(ok, '剧', (s.name || s.id) + '（' + (ok ? '已通' : '须先通关') + '）');
    }
    return h;
  }
  function setPet(id) {
    if (!petEntry(id)) return;
    if (save.pet === id) { save.pet = null; G.pet = null; notify('灵宠已收回'); }
    else {
      save.pet = id;
      G.pet = G.player ? makeAlly(id, G.player.x - 24, G.player.y + 10) : G.pet;
      const p = petDefOf(id);
      notify('灵宠随行 · ' + (p ? p.name : id) + '（第 ' + petLv(id) + ' 阶）'); Sfx.buff();
    }
    writeSave();
    renderCave();
  }

  // ==========================================================================
  // 进阶面板：修为到了顶，缺什么摆出来，齐了才破
  // ==========================================================================
  // 进阶清单的一行。可点击的行不再挂「?」—— 点行上的字就出「去哪取」
  function breakRow(ok, tag, text, itemId) {
    const click = itemId ? ' data-item="' + itemId + '"' : '';
    return '<div class="brk-row' + (ok ? ' ok' : '') + (itemId ? ' click' : '') + '"' + click + '>' +
      '<i>' + tag + '</i><span>' + text + '</span><b>' + (ok ? '齐' : '缺') + '</b></div>';
  }
  // 进阶面板里那一行「药圃」：破境要的那株千年灵药只能自家催出来，
  // 所以把三件事一次摆明白 —— 已收几株、掌天瓶还剩几滴、几畦在催。
  // 只在「这一关真要千年灵药」时出现，别的关卡不添噪音。
  function gardenBreakNote(b) {
    const need = ((b && b.mats) || []).some(m => m[0] === 'm_qianlingyao');
    if (!need) return '';
    const have = save.inventory['m_qianlingyao'] || 0;
    const gl = save.greenLiquid || 0;
    let nPlots = 0, nQian = 0, nReady = 0;
    for (const x of gardenList()) {
      if ((save.caves || []).indexOf(x.cave.id) < 0) continue;   // 洞府还没到手的地不算
      nPlots++;
      if (gardenQianOf(x.g)) { nQian++; if (gardenQianReady(x.g)) nReady++; }
    }
    if (!nPlots) {
      return '<div class="cs-note">千年灵药须自药圃催出来 · 眼下还没有药圃（黄枫谷·百药园那一趟之后才有）。</div>';
    }
    return '<div class="cs-note">千年灵药 <b>' + have + '</b> 株 · 掌天瓶余 <b>' + gl + '</b> 滴 · 药圃 ' + nPlots + ' 畦' +
      '（在催 ' + nQian + ' 畦' + (nReady ? '，已长成 ' + nReady + ' 畦' : '') + '）' +
      (have > 0 ? '' : '　·　往洞府「药圃」页滴一滴绿液，一畦催成千年，再打满 ' + QIAN_SEC + ' 秒回来收') + '</div>';
  }
  function renderBreakBody(b) {
    if (!b) return '<div class="cs-empty">眼前没有要破的关。<br>修为满了，自然会来。</div>';
    let html = '<div class="cs-title">' + (b.from || '') + ' → ' + b.realm + '</div>' +
      '<div class="cs-note">' + (b.tip || '') + '</div>';
    // 天人有五衰：这一关不是凑齐就必成，先把「躲不掉的那两道」摆出来
    if (b.wushuai) {
      html += '<div class="cs-note">天人有五衰（X2C327）：此番可避开 <b>' + wuCanAvoid(b) + '</b> 道，' +
        '余下 <b>' + wuTake(b, 0) + '</b> 道只能扛 —— 押' + wuName(b) + '越多，把握越高，可避开的衰越少。</div>';
    }
    html += '<div class="cs-note brk-hint">缺哪一样，点那一行就写它去哪儿取。</div>';
    html += gardenBreakNote(b);
    html += '<div class="brk-list">' + breakLevelRow(b);
    for (const it of (b.items || [])) {
      const have = save.inventory[it[0]] || 0;
      html += breakRow(have >= it[1], '丹', breakNameOf(it[0]) + '　' + have + ' / ' + it[1], it[0]);
    }
    for (const mt of (b.mats || [])) {
      const have = save.inventory[mt[0]] || 0;
      html += breakRow(have >= mt[1], '材', breakNameOf(mt[0]) + '　' + have + ' / ' + mt[1], mt[0]);
    }
    // 硬门槛（补天丹之类一次性至宝）：原先漏渲染了，这里补上「需」行，让它也可见可点
    for (const nd of (b.needs || [])) {
      const have = save.inventory[nd[0]] || 0;
      html += breakRow(have >= nd[1], '需', breakNameOf(nd[0]) + '　' + have + ' / ' + nd[1], nd[0]);
    }
    if (b.stones) html += breakRow((save.stones || 0) >= b.stones, '石', '灵石　' + (save.stones || 0) + ' / ' + b.stones);
    if (b.skill) {
      const learned = !!((cultObj().skills || {})[b.skill]);
      const sk = window.skillById ? window.skillById(b.skill) : null;
      html += breakRow(learned, '功', (sk ? sk.name : b.skill) + (learned ? '（已习）' : '（须先习得 · 天渊坊市购法诀·洞府研习）'), 'sk_' + b.skill);
    }
    for (const s of (b.story || [])) {
      const done = (save.cleared || []).indexOf(s.id) >= 0;
      html += breakRow(done, '剧', (s.name || s.id) + '（' + (done ? '已通' : '须先通关') + '）');
    }
    html += '</div>';
    return html;
  }
  function openBreak(b) {
    if (!elBreak) return;
    G.breakCur = b || G.breakCur;
    if (!G.breakCur) return;
    if (elBreakBody) elBreakBody.innerHTML = renderBreakBody(G.breakCur);
    const miss = breakMissing(G.breakCur);
    if (elBreakGo) {
      elBreakGo.disabled = miss.length > 0;
      elBreakGo.textContent = miss.length ? ('还差 ' + miss.length + ' 样') : ('进阶 · ' + G.breakCur.realm);
    }
    hideAllOverlays();
    elBreak.style.display = 'flex';
  }
  function closeBreak() { if (elBreak) elBreak.style.display = 'none'; hideItemTip(); }
  // 道具「去哪取」提示：进阶清单与炼丹/炼器/制符的材料共用同一张卡。
  // 先认原著写好的条目（BREAK_ITEM_HINTS），没写过的按数据层现算：
  // 坊市有售 → 哪张图掉 → 药圃可种 → 自家能炼。四样都没有就直说「暂无定处」，不瞎编。
  let elItemTip = null;
  function ensureItemTip() {
    if (elItemTip) return elItemTip;
    elItemTip = document.createElement('div');
    elItemTip.id = 'itemTip';
    elItemTip.className = 'item-tip';
    elItemTip.style.display = 'none';
    document.body.appendChild(elItemTip);
    return elItemTip;
  }
  const ITEM_HINT_CACHE = {};
  function itemHintOf(id) {
    if (id in ITEM_HINT_CACHE) return ITEM_HINT_CACHE[id];
    let out = (window.BREAK_ITEM_HINTS || {})[id] || '';
    if (!out) {
      const bits = [];
      // 坊市：哪家铺子有卖、几钱
      const stock = (window.SHOP_STOCK || []).find(s => s.id === id);
      if (stock) {
        const where = [];
        for (const m of (window.MAPS || [])) {
          if (m.shop && m.shop.indexOf(stock.id) >= 0 && where.indexOf(m.name) < 0) where.push(m.name);
        }
        if (where.length) bits.push('坊市有售：' + where.slice(0, 2).join('、') + (where.length > 2 ? ' 等处' : '') + '（' + stock.price + ' 灵石）');
      }
      // 掉落：哪张图的妖兽、矿脉会出（含通关奖励里的那份）
      const drops = [];
      for (const m of (window.MAPS || [])) {
        let hit = (m.mats || []).indexOf(id) >= 0;
        if (!hit && m.reward && m.reward.mats) hit = m.reward.mats.some(x => x[0] === id);
        if (!hit && m.enemies) {
          for (const k of m.enemies) {
            const e = (window.ENEMY_TYPES || {})[k];
            if (e && e.mats && e.mats.indexOf(id) >= 0) { hit = true; break; }
          }
        }
        if (hit && drops.indexOf(m.name) < 0) drops.push(m.name);
      }
      if (drops.length) bits.push('掉落：' + drops.slice(0, 2).join('、') + (drops.length > 2 ? ' 等处' : ''));
      // 药圃：自家洞府里种的（基础品种 + 移栽进来的品种都算）
      const grows = [];
      for (const cid in (window.CAVES || {})) {
        for (const g of (((window.CAVES[cid] || {}).gardens) || [])) {
          const seeded = ((save.gardenSeed || {})[g.id]) || [];
          if (((g.pool || []).indexOf(id) >= 0 || seeded.indexOf(id) >= 0) && grows.indexOf(g.name) < 0) grows.push(g.name);
        }
      }
      if (grows.length) bits.push('药圃可种：' + grows.slice(0, 2).join('、') + (grows.length > 2 ? ' 等处' : ''));
      // 自炼：哪张方子出这件东西
      const rec = (window.RECIPES || []).find(r => r.out === id);
      if (rec) {
        const kd = (window.RECIPE_KINDS || {})[rec.kind] || { name: '炼制' };
        bits.push('可自炼：' + kd.name + '「' + rec.name + '」');
      }
      out = bits.length ? bits.join(' · ') : '暂无定处 · 寻常打不着，须另寻机缘';
    const _ti = Items.get(id);
    if (_ti && _ti.teach) out += '　·　法诀：购 / 得后至洞府「功法」页点「学习」方才习得（书留架上，日后被清可重学）';
    }
    ITEM_HINT_CACHE[id] = out;
    return out;
  }
  function showItemHint(id, anchor) {
    const t = itemHintOf(id);
    const item = Items.get(id);
    const tip = ensureItemTip();
    if (!t) { tip.style.display = 'none'; return; }
    tip.innerHTML = '<b>' + (item ? item.name : id) + '</b><span>' + t + '</span>';
    tip.style.display = 'block';
    // 就地把卡片插到点的那一行下面 —— 不遮按钮、不盖列表
    const row = (anchor && anchor.closest) ? anchor.closest('.recrow, .brk-row') : null;
    if (row && row.parentNode) {
      tip.classList.add('inline'); tip.classList.remove('float');
      row.insertAdjacentElement('afterend', tip);
    } else {
      tip.classList.add('float'); tip.classList.remove('inline');
      document.body.appendChild(tip);
    }
  }
  function hideItemTip() { if (elItemTip) elItemTip.style.display = 'none'; }
  // 撞上瓶颈：修为卡住。战斗里不弹全屏面板遮挡画面 ——
  // 每张图进门只弹幕提示一次：料不齐说缺什么；料齐了叫回洞府走「进阶」剧情。
  function markBlocked(b) {
    G.breakPending = b || null;
    if (!b) return;
    if (!G.breakHinted) {
      G.breakHinted = true;
      const lvOk = breakLevelOk(b);
      banner((lvOk && canBreak(b))
        ? ('物事已齐 · 回任一洞府选「进阶」冲关 · ' + b.realm)
        : (lvOk
            ? ('修为已至 ' + (b.from || '') + ' · 缺 ' + b.realm + ' 的物事')
            : ('修为未达 ' + (b.from || '') + ' · 先厚实根基再来')));
    }
  }
  // 进阶剧情演出：按原著演一段，演完押上这一炉丹搏一把 —— 成则破境，败则丹药散尽、可再来。
  // onDone(gate, ok)
  // ---------- 破境演出 ----------
  // 破境是全书骨架上的事（炼气→筑基→结丹→元婴→化神…），原来只和「拾到一株草药」共用
  // 同一条 banner —— 两秒后在同一处淡出，分量完全一样。这里给一块只属于破境的卷面：
  // 上下两道细线、一个境界名、一句结语，2.6 秒自己散，不拦操作。
  // 故意不做「点掉」：破境失败时玩家最不想做的就是再点一下。
  // onFinish 只在题款演完后触发（纪年卡层级在幕布之上，同帧上会直接把横幅盖掉）。
  function paintBreakActor() {
    if (!elBreakOmen) return;
    const cv = elBreakOmen.querySelector('.bo-actor');
    if (!cv || !cv.getContext) return;
    const g = cv.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, cv.width, cv.height);
    // 与开场过场的立绘同一路画法（js/cutscene.js bakeActor）：取当前主角的 12×14 精灵，
    // 整数倍放大、关插值，像素颗粒不糊；脚底压在 y=302 那条基线上。
    const spr = (window.Sprites || {})['hanli'];
    if (!spr || !spr.width || !spr.height) return;
    const k = Math.floor(Math.min(176 / spr.width, 250 / spr.height)) || 1;
    const w = spr.width * k, h = spr.height * k;
    g.imageSmoothingEnabled = false;
    g.drawImage(spr, Math.round((cv.width - w) / 2), 302 - h, w, h);
  }
  function breakOmen(ok, realm, note, onFinish) {
    if (!elBreakOmen) return;
    const nm = elBreakOmen.querySelector('.bo-name');
    const sb = elBreakOmen.querySelector('.bo-sub');
    const kk = elBreakOmen.querySelector('.bo-k');
    elBreakOmen.classList.toggle('fail', !ok);
    if (kk) kk.textContent = ok ? '进阶功成' : '破境未成';
    if (nm) nm.textContent = realm || '';
    if (sb) sb.textContent = note || '';
    paintBreakActor();
    // 整屏收幕：对白 / HUD / 拾取提示在这一刻全退，眼里只剩题款与旗下那道身影。
    document.body.classList.add('break-omen-on');
    restartAnim(elBreakOmen, 'on');
    // 幕布与题款的子层各有自己的 2.6 秒动画；连着两次破境时也要拨回 0
    for (const el of [elBreakOmen.querySelector('.bo-veil'), elBreakOmen.querySelector('.bo-stage')]) {
      if (!el || !el.getAnimations) continue;
      for (const a of el.getAnimations()) { try { a.currentTime = 0; a.play(); } catch (e) {} }
    }
    // 动画 fill 是 both，2.6 秒后停在 opacity:0；摘类让 display 回 none（不挡住别的东西）
    clearTimeout(elBreakOmen._t);
    elBreakOmen._t = setTimeout(function () {
      elBreakOmen.classList.remove('on');
      document.body.classList.remove('break-omen-on');
      if (onFinish) onFinish();
    }, 2600);
  }
  // 服丹冲关的闭关进度条：一条墨线从空滚到满，天数同步从 0 跳到这道门的闭关年数。
  // 独立定时器驱动，不进主循环（主循环一抛异常整页卡死，这里绝不能搭进去）；
  // 次数封顶、到点自停。QA / webdriver 下不演（不阻塞逻辑，只求截图干净）。
  function closeBarPlay(gate, force) {
    if (!elCloseBar || !gate) return;
    if (!force && (window.__CSJ_QA__ || (typeof navigator !== 'undefined' && navigator.webdriver))) return;
    const days = breakCloseDays(gate);
    const nm = elCloseBar.querySelector('.cb-name');
    const numEl = elCloseBar.querySelector('.cb-num');
    if (nm) nm.textContent = gate.realm || '';
    if (numEl) numEl.textContent = '0';
    restartAnim(elCloseBar, 'on');
    clearInterval(elCloseBar._t);
    let step = 0;
    const total = 26;                       // 26 步 × 100ms = 2.6 秒，与 CSS 的 2.6s/2.8s 对齐
    elCloseBar._t = setInterval(function () {
      step++;
      if (numEl) numEl.textContent = String(Math.round(days * Math.min(1, step / total)));
      if (step >= total) { clearInterval(elCloseBar._t); elCloseBar._t = 0; }
    }, 100);
    clearTimeout(elCloseBar._off);
    elCloseBar._off = setTimeout(function () { elCloseBar.classList.remove('on'); }, 2800);
  }
  function breakSceneThen(gate, onDone) {    if (!gate) { if (onDone) onDone(null, true); return; }
    G.breakCur = gate;
    const scene = (gate.story && gate.story[0] && gate.story[0].name) || '洞府';
    const lines = [['　' + scene + '　', (gate.from || '') + ' → ' + gate.realm]];
    const novel = (gate.lines && gate.lines.length) ? gate.lines : [['旁白', gate.tip || '']];
    for (const l of novel) lines.push(l);
    // 天人有五衰的关：先演原文，再问「这一炉押几档」——把握与要扛的衰都在那一刻定下来
    if (gate.wushuai) {
      G.breakScene = gate.lv;
      if (elDialog) elDialog.classList.add('break-scene');
      showLines(lines, () => {
        if (elDialog) elDialog.classList.remove('break-scene');
        askWushuai(gate, onDone);
      }, 'break:' + gate.lv);
      return;
    }
    // 幕落之前把这一炉的底牌摆明：押几枚丹、几分把握
    const pills = breakGatePills(gate);
    const rate = breakSuccessRate(gate);
    const itemNames = (gate.items || []).map(it => (Items.get(it[0]) || {}).name).filter(Boolean).join(' + ') || '破境丹';
    if (gate.chance && gate.chance.booster) {
      const bn = Items.get(gate.chance.booster) || { name: '助丹' };
      const n = save.inventory[gate.chance.booster] || 0;
      lines.push(['旁白', '（' + itemNames + ' 已入炉，' + bn.name + ' ' + n + ' 枚尽数服下 —— 冲关把握约 ' + pctCheng(rate * 100) + '。）']);
    } else {
      lines.push(['旁白', '（囊中' + itemNames + ' ' + pills + ' 枚，尽数入炉 —— 冲关把握约 ' + pctCheng(rate * 100) + '。）']);
    }
    // 手里还留着煞丹术这一手的，提前说一声（这是原著里那条旁门）
    if (shaDanReady(gate)) lines.push(['旁白', '（另外 —— 这一炉真炸了，你还有煞丹术可走，只是根基要脏一分。）']);
    G.breakScene = gate.lv;
    if (elDialog) elDialog.classList.add('break-scene');
    showLines(lines, () => {
      if (elDialog) elDialog.classList.remove('break-scene');
      settleBreakScene(gate, onDone, null);
    }, 'break:' + gate.lv);
  }
  // ==========================================================================
  // 押一档（P1-4 赌局组件）
  //
  // 五衰那处「押几档 → 把握 / 代价」是一道好题：押出去的是真东西，按下去之前两头的数
  // 都摆在眼前。可它原来焊死在破境流程里，只有天人有五衰那几关能用。
  // 抽出来以后，凡「要不要押、押多少」都走这一套 —— 替圣兽挡雷、竞拍叫价、以物易物，
  // 用的是同一个面板、同一种句式（押 N · 把握 X% · 代价 Y）。玩家第二次遇到就认得。
  //
  // cfg:
  //   id       记账用（showLines 的 key），可不给
  //   prompt   问的那句话
  //   max      最多押几档
  //   have     手上现有多少（与 costOf 同单位）；不够的档位直接不列出来
  //   unit     单位名（枚 / 灵石 / 件）
  //   costOf(k) 押 k 档要付多少
  //   labelOf(k) 第 k 档按钮上的字（整句由调用方给 —— 各处的取舍形状不一样）
  //   onPick(k) 选定之后做什么。返回「旁白行数组」由组件接着播；返回 null 就当场收场
  //   onDone(k) 全流程走完（含播完台词）
  // 付账由 onPick 自己做：组件只负责把「押多少」问清楚，钱在谁手里谁去扣。
  function askStake(cfg, onDone) {
    const max = Math.max(0, cfg.max | 0);
    const have = cfg.have == null ? 1e18 : cfg.have;
    const opts = [];
    for (let k = 0; k <= max; k++) {
      const cost = cfg.costOf ? cfg.costOf(k) : 0;
      if (k > 0 && cost > have) continue;       // 押不起的档不列：列出来只能点出一句「不够」
      opts.push({ v: String(k), t: cfg.labelOf ? cfg.labelOf(k) : (k === 0 ? '不押' : ('押 ' + cost + ' ' + (cfg.unit || ''))) });
    }
    if (opts.length < 2) {
      // 一档都押不起。多数场合这不算死路（「不押」本身就是一条路），照常问；
      // 只有调用方明确说「这一问必须押」时才提前收场 —— 否则五衰那种关会连冲关一起跳过。
      if (cfg.needPick) {
        notify(cfg.poorNote || '手上不够，押不起');
        if (onDone) onDone(0);
        return false;
      }
    }
    showChoice(cfg.prompt, opts, function (v) {
      let k = Math.max(0, Math.min(max, parseInt(v, 10) || 0));
      // 押不起的档在列表里已经被滤掉了，这里再兜一道：外头（探针 / 自动化）传进来的
      // 值不一定真在选项里，落在这个函数里就得自己保证「押的档付得起」。
      let guard = 0;
      while (k > 0 && cfg.costOf && cfg.costOf(k) > have && guard++ < 16) k--;
      const out = cfg.onPick ? cfg.onPick(k) : null;
      if (!out || (Array.isArray(out) && !out.length)) { if (onDone) onDone(k); return; }
      showLines(Array.isArray(out) ? out : [['旁白', out]], function () {
        if (onDone) onDone(k);
      }, 'stake:' + (cfg.id || 'x'));
    });
    return true;
  }
  // 赌局记账：一次性 / 有条件的抉择靠它记（与 save.seen 分开 —— seen 记的是「看过」，这里记的是「做过」）
  function stakeDone(id) { return !!(save.stakeLog && save.stakeLog[id]); }
  function stakeMark(id) {
    if (!save.stakeLog || typeof save.stakeLog !== 'object') save.stakeLog = {};
    save.stakeLog[id] = Date.now();
    writeSave();
  }

  // ---------- 三处赌局（P1-4）：都走 askStake ----------
  // 押出去的东西是真的、结果当场兑现 —— 这是「抉择」与「点一下领奖励」的分界。
  // 换来的药材按本图物产挑；坊市自己不出料，就按境界就近取一味破境用得上的。
  function stakeMatPool(m) {
    const own = ((m && m.mats) || []).filter(id => { const it = Items.get(id); return it && !it.unique; });
    if (own.length) return own.map(id => Items.get(id)).filter(Boolean);
    const lv = save.cultivate.level || 1;
    const pool = (window.MATERIALS || []).filter(it => (it.rarity || 0) >= 3 && (it.req || 1) <= lv + 30);
    return pool.length ? pool : (window.MATERIALS || []).slice(-4);
  }
  function grantItems(it, n) {
    if (!it) return 0;
    let got = 0;
    for (let i = 0; i < n; i++) if (addToBag(it, { silent: true })) got++;
    return got;
  }

  // ① 天澜圣山 · 替圣兽挡最后三波化形雷（一辈子只此一回）
  // 原著这一段的账是这么算的：雷是真的，骨头也是真的（「骨头又断了两根。值。」）。
  // 所以代价不写玄的 —— 折修为，折的是自己一步一步修来的那一截。
  function stakeTianlan(next) {
    // 一辈子只此一回：挡过的雷不会再压下来（探针也从这波门走，免得绕过去多算一次）
    if (stakeDone('tianlan')) { if (next) next(); return false; }
    const cur = save.cultivate || (save.cultivate = { level: 1, xp: 0, skills: {} });
    const xpNow = Math.max(0, cur.xp || 0);
    const per = Math.max(1, Math.round(xpNow * 0.08));       // 每挡一波折 8% 修为
    const shi = Items.get('m_xianyuanshi') || null;
    const shiName = shi ? shi.name : '仙元石';
    askStake({
      id: 'tianlan',
      prompt: '最后三波化形雷已经压到云底。'
        + '「替我挡下来，我化形之后就跟你。」它说得客气，可雷是真的。'
        + '挡得越多，它欠你越多 —— 折的是你自己的修为。眼下修为 ' + xpNow + '，这一炉挡几波？',
      max: 3, have: xpNow, unit: '道',
      costOf: k => per * k,
      labelOf: k => (k === 0 ? '不挡 · 退到一边'
        : ('挡 ' + k + ' 波 · 折修为 ' + (per * k) + ' · 得 ' + (k + (k >= 3 ? 2 : 0)) + ' 枚' + shiName)),
      onPick: function (k) {
        if (k <= 0) {
          return [['旁白', '他往后退了一步，看着雷落下来。'],
            ['旁白', '山石碎了一半。圣兽没说什么。'],
            ['韩立', '（这一份人情，我担不起。）']];
        }
        const burn = Math.min(xpNow, per * k);
        cur.xp = Math.max(0, xpNow - burn);      // 修为只减经验，不掉境界（只增不减是硬线）
        const got = k + (k >= 3 ? 2 : 0);
        const real = grantItems(shi, got);
        writeSave();
        Sfx.buff();
        const lines = [['旁白', '第一波雷落下来，山石碎了一半。']];
        if (k >= 2) lines.push(['旁白', '第二波。银盾挡了大半，余威压在骨上。']);
        if (k >= 3) lines.push(['旁白', '第三波。圣兽妖丹抵住最后一线，他站住了。']);
        lines.push(['天澜圣兽', '……化形之后，我记着你这一份。']);
        lines.push(['旁白', '（折去修为 ' + burn + '，得' + shiName + ' ' + real + ' 枚。）']);
        return lines;
      }
    }, function () { stakeMark('tianlan'); if (next) next(); });
  }

  // ② 坊市 · 竞拍叫价（每进一次坊市可叫一回：出图再进就是另一场）
  // 叫价是有风险的：叫得高，跟的人少、到手的机会大；叫得低，多半被人抬走。
  // 落空退一半 —— 不是全输，但也不白玩。
  function stakeAuction(m, next) {
    const stones = save.stones || 0;
    const per = Math.max(200, Math.round(stones * 0.08));
    const pool = stakeMatPool(m);
    const good = pool.length ? U.pick(pool) : null;
    const goodName = good ? good.name : '一炉成药';
    const odds = k => 0.30 + 0.18 * k;
    askStake({
      id: 'auction',
      prompt: '（' + ((m && m.name) || '坊市') + '的偏厅里，一只玉匣正在叫价 —— ' + goodName + '。'
        + '场中还有几个不露脸的，谁也没先开口。叫一次价 ' + per + ' 灵石起，叫得越高，跟的人越少。）',
      max: 3, have: stones, unit: '灵石',
      costOf: k => per * k,
      labelOf: k => (k === 0 ? '不叫价 · 站着看'
        : ('叫 ' + (per * k) + ' 灵石 · 把握 ' + pctCheng(odds(k) * 100) + ' · 落空退半')),
      onPick: function (k) {
        if (k <= 0) return [['旁白', '玉匣被人抬走了。他站在廊下，看了一会儿。']];
        const cost = per * k;
        save.stones = Math.max(0, stones - cost);
        if (Math.random() >= odds(k)) {
          const back = Math.round(cost / 2);
          save.stones += back;
          writeSave();
          return [['旁白', '价被抬到了天上去。他把牌子放下 —— 落空，退回 ' + back + ' 灵石。'],
            ['韩立', '（钱是小事。这一匣东西，本来也不该是我的。）']];
        }
        grantItems(good, 1);
        writeSave(); Sfx.buff();
        return [['旁白', '落槌。' + goodName + ' 归他。'],
          ['旁白', '（花去 ' + cost + ' 灵石。）']];
      }
    }, next);
  }

  // ③ 坊市 · 以物易物：拿多余的法器换破境药材
  // economy.md 里「以物易物」一直标着未实装。这里补上：押的是实打实的法器，
  // 换的是实打实的药材 —— 不是「钱货两清」的商店，是一门要掂量的交换。
  function stakeBarter(m, next) {
    const worn = Object.keys(save.equip || {}).map(k => save.equip[k]).filter(Boolean);
    const cands = (window.ITEMS || []).filter(it => it.slot && !it.unique && !it.noDrop
      && (save.inventory[it.id] || 0) > 0 && worn.indexOf(it.id) < 0)
      .sort((a, b) => (b.rarity || 0) - (a.rarity || 0)).slice(0, 3);
    if (!cands.length) { if (next) next(); return false; }     // 身上没有多余的法器：这一趟不谈
    const pool = stakeMatPool(m);
    const rep = (save.repWhite || 0) + (save.repBlack || 0);
    const bonus = rep >= 15 ? 1 : 0;                            // 名声在外，多饶一味
    askStake({
      id: 'barter',
      prompt: '（偏摊上一个老道摆开几张油纸，纸上都是药材。他不收灵石，只抬头看人身上的东西：'
        + '「器换药，一件换一味。你身上那几件，搁着也是搁着。」' + (bonus ? '　—— 他认出了你。' : '') + '）',
      max: cands.length, have: cands.length, unit: '件',
      costOf: k => k,
      labelOf: k => (k === 0 ? '不换 · 收摊'
        : ('押 ' + k + ' 件 · ' + (k + bonus) + ' 味药材（' + cands.slice(0, k).map(it => it.name).join('、') + '）')),
      onPick: function (k) {
        if (k <= 0) return [['旁白', '老道把油纸收了，没多话。']];
        const take = cands.slice(0, k);
        const got = [];
        for (const it of take) {
          save.inventory[it.id] = (save.inventory[it.id] || 0) - 1;
          if (save.inventory[it.id] <= 0) delete save.inventory[it.id];
          save.totalItems = Math.max(0, (save.totalItems || 1) - 1);
        }
        for (let i = 0; i < k + bonus; i++) {
          const g = pool.length ? U.pick(pool) : null;
          if (g && grantItems(g, 1)) got.push(g.name);
        }
        writeSave(); Sfx.buff();
        return [['旁白', '（' + take.map(it => it.name).join('、') + ' 递了过去，换回 ' + (got.join('、') || '一味药材') + '。）'],
          ['老道', '器是好器。药也是好药。']];
      }
    }, next);
  }
  // 哪张坊市谈哪一门：拍卖会走叫价，小会走以物易物。一张图只谈一门，
  // 免得一进门连弹两个抉择面板。
  const AUCTION_MAPS = { tianxing: 1, jiaoyihui: 1 };
  const BARTER_MAPS = { tainan: 1, jinglong: 1 };
  // 自动化回归 / 联机下不自动弹抉择面板：闸门脚本要能干净地进出坊市与剧情图。
  // 与 Cutscene.available()、Chronicle.available() 同一条约定；验的时候把开关打开即可。
  function stakeAutoOk() {
    if (window.__CSJ_STAKE_FORCE__) return true;
    if (window.__CSJ_QA__) return false;
    // 无 navigator = 无头桩（qa/smoke 那种纯逻辑冒烟）；webdriver = 真截图/闸门用的浏览器。
    // 两种都算「自动化」，都不许自动弹抉择面板。
    if (typeof navigator === 'undefined') return false;
    if (navigator.webdriver) return false;
    return true;
  }
  function marketStake(m, next) {
    if (!m || !stakeAutoOk()) { if (next) next(); return false; }
    if (AUCTION_MAPS[m.id]) return stakeAuction(m, next);
    if (BARTER_MAPS[m.id]) return stakeBarter(m, next);
    if (next) next();
    return false;
  }

  // 天人有五衰：破境前先问押几档。
  // 押得越多 → 仙窍越稳（把握越高），**能避开的衰却越少**——力气都用在稳住上了。
  // 五道衰里前两道与修行时间有关，天生躲不掉（X2C328），所以最多只能避三道。
  function askWushuai(gate, onDone) {
    const maxK = wuMaxStake(gate);
    const nm = wuName(gate), have = wuHave(gate);
    const avoid = wuCanAvoid(gate);
    // 押几档这件事交给通用组件（askStake）。这里的取舍形状原样保留：
    // 押得越多把握越高、能避开的衰越少，两个数都摆在按钮上。
    askStake({
      id: 'wu:' + gate.lv,
      prompt: '天人有五衰（X2C327《天人有五衰》，24 次）：五道衰里，前两道与修行时间有关，躲不掉，只能扛。'
        + '押得越多，仙窍越稳，能避开的衰就越少。此刻可避开 ' + avoid + ' 道，手上有' + nm + ' ' + have + ' 枚 —— 这一炉押几档？',
      max: maxK,
      have: have,
      unit: '枚',
      costOf: k => wuStakeCost(gate, k),
      labelOf: k => (k === 0 ? '不押' : ('押 ' + wuStakeCost(gate, k) + ' 枚'))
        + ' · 把握 ' + pctCheng(wuRate(gate, k) * 100)
        + ' / 扛 ' + wuTake(gate, k) + ' 衰',
      onPick: function (k) {
        G.wuStake = k;
        const paid = payWuStake(gate, k);          // 押注：仙元石当场烧掉，不够就烧到见底
        const rate = wuRate(gate, k), take = wuTake(gate, k);
        if (!paid && k > 0) notify(nm + '不够 · 这一炉等于没押');
        settleBreakScene(gate, onDone, [
          ['旁白', '（' + (k === 0 ? '不押 —— 仙窍由它自己稳。' : ('押' + nm + ' ' + paid + ' 枚，压住' + (k * 1) + '重仙窍。'))
            + '冲关把握 ' + pctCheng(rate * 100) + '，可避开的衰还剩 ' + Math.max(0, avoid - k) + ' 道 —— 这一趟要扛 ' + take + ' 道。）'],
          ['旁白', '（躲不掉的那两道，跟修行时间有关。修得越久，来得越早。）']
        ]);
        // settleBreakScene 自己占着对话通道（它要接着演戏），组件这边不再播第二段台词
        return null;
      }
    });
  }
  // 破境结算：押丹（押注已在前一步付过）→ 掷一次 → 成则抬境界，败则衰提前降临
  function settleBreakScene(gate, onDone, extra) {
    if (breakMissingGoods(gate).length) {              // 结算前料被别处吃掉：不硬破
      G.breakPending = gate; G.breakCur = null; G.breakScene = null;
      if (onDone) onDone(gate, false);
      return;
    }
    // 把握必须在押丹「之前」算：押丹是按「手上有几枚」算把握的，丹一入炉就没了。
    // （这行放错位置会让 rate 永远算成 0 —— 破境必定失败。）
    const isWu = !!gate.wushuai, k = isWu ? (G.wuStake || 0) : 0;
    const rate = breakSuccessRate(gate);
    payBreak(gate);                                        // 押丹：手上几枚全押
    const ok = (G.breakForce != null) ? !!G.breakForce : (Math.random() < rate);
    G.breakCur = null; G.breakScene = null;
    if (!ok) {
      if (isWu) {
        // 失败不是「运气不好」——是衰提前降临。这次没扛住，下次衰只会来得更早。
        settleWushuai(gate, false, k);
        G.breakPending = gate;
        writeSave();
        Sfx.realmFail();
        showLines([['旁白', '仙窍没稳住。'],
          ['旁白', '天空暗了一下，又亮回来——那不是天在变，是衰提前来了。'],
          ['旁白', '（五衰提前降临。下一次再来，可避开的衰又少一道。）']], function () {
          banner('五衰提前降临 · 可避开的衰少了一道');
          if (onDone) onDone(gate, false);
        }, 'break:wu:fail:' + gate.lv);
        return;
      }
      if (applyShaDan(gate)) { if (onDone) onDone(gate, true); return; }
      G.breakPending = gate;
      writeSave();
      // 失败也单独演一次：原来这一句和其它四十条提示共用同一条 banner。
      // 「丹尽，道基未稳」是原著口气里最像的一句 —— 没成不是运气差，是底子还没到。
      breakOmen(false, gate.realm || '', '丹尽，道基未稳');
      banner('冲关失败 · 丹药散尽，另备丹药再来');
      Sfx.realmFail();
      if (onDone) onDone(gate, false);
      return;
    }
    const newLv = Math.max(save.cultivate.level || 1, gate.lv);
    save.cultivate.level = newLv;
    save.cultivate.xp = 0;
    syncBestLevel();
    // 服丹冲关的闭关岁月一次入账（筑基约一年，逐级放大）——与炼丹的时辰细账彻底分开。
    addErosDays(breakCloseDays(gate));
    closeBarPlay(gate);
    const take = isWu ? settleWushuai(gate, true, k) : 0;
    if (G.player) {
      G.player.level = Math.max(G.player.level || 1, newLv);
      G.player.next = xpNeed(newLv);
      checkRealm(true); recalcMaxhp();
      G.player.hp = G.player.maxhp;
    }
    G.breakPending = null;
    writeSave();
    if (isWu) {
      const tail = [['旁白', '境界是上去了。可天上那几道还没走完。'],
        ['旁白', '（这一炉扛了 ' + take + ' 道衰，压在身上：气血、出手、遁速都削一截。每打通一张图消一层。）']];
      showLines((extra || []).concat(tail), function () {
        breakOmen(true, realmName(newLv), '丹成 · 扛衰 ' + take + ' 道');
        banner('破境 · ' + gate.realm + ' · 扛衰 ' + take + ' 道');
        Sfx.realmUp();
        if (onDone) onDone(gate, true);
      }, 'break:wu:ok:' + gate.lv);
      return;
    }
    breakOmen(true, realmName(newLv), '丹成 · 道基已固');
    if (onDone) onDone(gate, true);
  }
  // 洞府「进阶」按钮：物事齐了 → 进这张门对应的破境地图，走完剧情/打完，就地在剧情里破境
  function enterBreakMap(gate) {
    if (!gate) return;
    const miss = breakMissing(gate);
    if (miss.length) {
      const lvMiss = miss.some(m => m.kind === 'level');
      notify(lvMiss ? ('修为未达 ' + (gate.from || '') + ' · 先厚实根基再来') : '物事不齐 · 备齐了再来');
      Sfx.warn(); return;
    }
    // 破境图 = endLevel 恰好等于这道门的剧情图（地火之屋 / 天星城闭府 / 云梦山结婴 / 芥子空间…）
    const bm = MAPS.find(x => x.endLevel === gate.lv)
      || (gate.story && MAPS.find(x => x.id === gate.story[0].id))
      || null;
    if (!bm) {
      // 没有对应的剧情地图：就地演一段破境（退路）
      if (elCave) elCave.style.display = 'none';
      breakSceneThen(gate, (g, ok) => {
        G.state = 'cave'; if (elCave) elCave.style.display = 'flex'; renderCave();
        banner(ok ? ('破境 · ' + g.realm) : '冲关失败 · 另备丹药再来');
      });
      return;
    }
    if (save.unlocked.indexOf(bm.id) < 0) save.unlocked.push(bm.id);
    G.breakCur = gate;
    G.breakCaveId = G.caveId;   // 从原著洞府进来冲关：把「出关的洞府」带进破境图，便于判定 +30%
    beginMap(bm.id);
  }
  // 直接冲关（无剧情地图 / 调试口）：同样要过这一炉丹的成败
  function doBreakNow() {
    const b = G.breakCur; if (!b) return false;
    const miss = breakMissing(b);
    if (miss.length) {
      const lvMiss = miss.some(m => m.kind === 'level');
      notify(lvMiss ? ('修为未达 ' + (b.from || '') + ' · 先厚实根基再来') : '物事不齐 · 备齐了再来');
      Sfx.warn(); return false;
    }
    const rate = breakSuccessRate(b);
    const isWu = !!b.wushuai, k = isWu ? (G.wuStake || 0) : 0;
    // keepOnFail：冲关失利时把押进去的破境丹原数退回（灵石照扣，丹药不没收）
    const keep = b.keepOnFail ? (b.items || []).map(([id]) => [id, save.inventory[id] || 0]) : null;
    if (isWu) payWuStake(b, k);     // 五衰关的押注（仙元石）在此扣，与押丹分开
    payBreak(b);
    G.breakCur = null;
    closeBreak();
    const ok = (G.breakForce != null) ? !!G.breakForce : (Math.random() < rate);
    if (!ok) {
      if (isWu) {                    // 败的不是运气，是衰提前降临
        settleWushuai(b, false, k);
        G.breakPending = b;
        banner('五衰提前降临 · 可避开的衰少了一道'); Sfx.realmFail();
        writeSave(); renderCave(); refreshTitle();
        return false;
      }
      if (applyShaDan(b)) { renderCave(); refreshTitle(); return true; }
      if (keep) for (const [id, had] of keep) { const it = Items.get(id); if (it && had > 0) for (let i = 0; i < had; i++) addToBag(it, { silent: true }); }
      G.breakPending = b;
      breakOmen(false, b.realm || '', '丹尽，道基未稳');
      banner(b.keepOnFail ? '冲关失败 · 灵压反噬，丹药退回，再备料重来' : '冲关失败 · 丹药散尽，另备丹药再来'); Sfx.realmFail();
      writeSave(); renderCave(); refreshTitle();
      return false;
    }
    const take = isWu ? settleWushuai(b, true, k) : 0;
    G.breakPending = null;
    // 服丹冲关的闭关岁月一次入账（筑基约一年，逐级放大）——与炼丹的时辰细账彻底分开。
    addErosDays(breakCloseDays(b));
    closeBarPlay(b);
    // 洞府里直冲（没有对应剧情图 / 调试口）：高光照样补一张纪年卡。
    // 但纪年卡层级在破境幕布之上，同帧出会把题款直接盖掉 —— 等 2.6 秒演完再上。
    breakOmen(true, b.realm || '', isWu ? ('丹成 · 扛衰 ' + take + ' 道') : '丹成 · 道基已固', function () {
      if (CHRONICLE_LV[b.lv]) chroniclePlay(CHRONICLE_LV[b.lv]);
    });
    banner((isWu ? ('冲关 · ' + b.realm + ' · 扛衰 ' + take + ' 道') : ('冲关 · ' + b.realm))
      + '　入道 ' + Math.floor(yearAt(b.lv)) + ' 年'); Sfx.realmUp();
    if (G.player && (G.state === 'play' || G.state === 'down')) {
      const p = G.player;
      p.xp = Math.max(p.xp, p.next);
      if (G.state === 'play') { p.xp -= p.next; p.level++; p.next = xpNeed(p.level); checkRealm(); queueLevelUp(); }
    } else {
      // 洞府冲关：丹料即丹，服下便破 —— 直接把境界推到这道门后那一层（b.lv）。
      // 旧写法走 addCultivateXp，料刚吃完又会被 breakReqFor 卡住，破了个寂寞。
      const newLv = Math.max(save.cultivate.level || 1, b.lv);
      save.cultivate.level = newLv;
      save.cultivate.xp = 0;
      syncBestLevel();
      if (G.player) {
        G.player.level = newLv; G.player.next = xpNeed(newLv);
        checkRealm(true); recalcMaxhp();
        G.player.hp = G.player.maxhp;
      }
      writeSave(); refreshTitle(); renderCave();
    }
    G.breakCaveId = null;   // 破境结算后清空「出关洞府」上下文
    return true;
  }

  // ---------- 药圃：一块地一畦，各长各的 ----------
  // 旧园、绿液区、小寰岛、落云宗天泉峰、芥子空间 —— 原著里韩立确实开过药园的那几处。
  // 规则：在战斗地图里每待 1 秒，每块地各长 1 次；每块地各自封顶 99；采收按地块分开，收哪块清哪块。
  // 所以打一局能把几块地一起攒满，回来一趟全收 —— 这是「爽感」的来源。
  const GARDEN_CAP = 99;
  // 掌天瓶催熟的千年一株要多久：与 gardenCharge 同一把尺子 —— 战斗里真在打的秒数。
  // 20 秒约等于一场普通图的三分之一：打两三轮回来正好收一株，既不让人干等，也不会满仓。
  const QIAN_SEC = 20;
  function gardenQianOf(g) { return !!(g && (save.gardenYear || {})[g.id]); }
  function gardenQianT(g) { return gardenQianOf(g) ? Math.min(QIAN_SEC, ((save.gardenQianT || {})[g.id]) || 0) : 0; }
  function gardenQianReady(g) { return gardenQianOf(g) && gardenQianT(g) >= QIAN_SEC - 1e-6; }
  function gardenList() {
    const out = [];
    for (const k in CAVES) {
      const c = CAVES[k];
      if (!c || !c.gardens || !c.gardens.length) continue;
      for (const g of c.gardens) out.push({ cave: c, g: g });
    }
    return out;
  }
  function gardenCapOf(g) { return (g && g.cap) || GARDEN_CAP; }
  function gardenChargeOf(g) { return Math.min(gardenCapOf(g), Math.floor(((save.gardenCharge || {})[g.id]) || 0)); }
  // 一块地实际能长哪些药：数据里的基础品种 + 存档里移栽进来的品种（去重、顺序稳定）
  function gardenPoolOf(g) {
    if (!g) return [];
    const out = [];
    const push = (id) => {
      if (id && out.indexOf(id) < 0 && (window.MATERIALS || []).some(m => m.id === id)) out.push(id);
    };
    for (const id of (g.pool || [])) push(id);
    for (const id of (((save.gardenSeed || {})[g.id]) || [])) push(id);
    return out;
  }
  // 移栽：材料上带 transplant:'<地块id>' 的，一旦手里有 ≥1，就自动留一株作种移进那块地。
  // 原著里绿液就是这么用的——灵药到手不急着全用掉，先移进药园，此后定期采收。
  // 返回本次新移栽的材料（供提示 / 验收）。silent=true 时不弹提示（读档、后台巡检用）。
  function autoTransplant(silent) {
    const list = gardenList();
    if (!list.length) return [];
    save.gardenSeed = save.gardenSeed || {};
    const planted = [];
    for (const m of (window.MATERIALS || [])) {
      if (!m.transplant) continue;
      const owner = list.find(x => x.g.id === m.transplant);
      if (!owner) continue;                                   // 目标药圃不在数据里
      if (save.caves.indexOf(owner.cave.id) < 0) continue;    // 洞府还没到手，先不移
      const seed = save.gardenSeed[m.transplant] = save.gardenSeed[m.transplant] || [];
      if (seed.indexOf(m.id) >= 0) continue;                  // 已经移栽过
      if ((save.inventory[m.id] || 0) <= 0) continue;         // 手里还没有这味
      save.inventory[m.id]--;                                 // 留一株作种
      if (save.inventory[m.id] <= 0) delete save.inventory[m.id];
      save.totalItems = Math.max(0, (save.totalItems || 0) - 1);
      seed.push(m.id);
      // 这味的「去哪取」缓存要重算：多了一条「药圃可种」
      try { delete ITEM_HINT_CACHE[m.id]; } catch (e) {}
      planted.push(m);
    }
    if (planted.length) {
      writeSave();
      if (!silent) {
        notify('已移栽 ' + planted.map(m => m.name).join('、') + ' ×1 至药圃 · 此后定期可采');
        Sfx.gem();
      }
    }
    return planted;
  }
  function tickGarden(dt) {
    // 只有真在打的图才算：坊市、洞府、结算界面里不长
    if (!(G.map && (G.map.type === 'combat' || G.map.type === 'boss' || G.map.type === 'chase'))) return;
    // 尚未移栽的空圃不累计（否则「已长成」白涨，收出来却什么都没有）
    const list = gardenList().filter(x => gardenPoolOf(x.g).length > 0);
    if (!list.length) { save.gardenTick = 0; return; }
    // 催过千年的那一畦不按「次」算：改按秒养一株（QIAN_SEC 秒成株），满了就停，不会越攒越多。
    // 这一支必须走在「全都长满就 return」之前 —— 否则普通畦满了，千年那一畦就永远长不成。
    save.gardenQianT = save.gardenQianT || {};
    for (const x of list) {
      if (!gardenQianOf(x.g)) continue;
      const cur = save.gardenQianT[x.g.id] || 0;
      if (cur < QIAN_SEC) save.gardenQianT[x.g.id] = Math.min(QIAN_SEC, cur + dt);
    }
    const normal = list.filter(x => !gardenQianOf(x.g));
    if (!normal.length) { save.gardenTick = 0; return; }
    // 全部地块都长满了就不必再累计零头
    if (normal.every(x => gardenChargeOf(x.g) >= gardenCapOf(x.g))) { save.gardenTick = 0; return; }
    save.gardenCharge = save.gardenCharge || {};
    save.gardenTick = (save.gardenTick || 0) + dt;
    while (save.gardenTick >= 1) {
      save.gardenTick -= 1;
      for (const x of normal) {
        const id = x.g.id, cap = gardenCapOf(x.g), cur = save.gardenCharge[id] || 0;
        if (cur < cap) save.gardenCharge[id] = cur + 1;
      }
    }
    if (save.gardenTick > 1) save.gardenTick = 0;
  }
  // 滴绿液：把这一畦从百年催到千年。
  // 原著（人界·百药园）里绿液就是这个用法 —— 普通地长一百年就到头，只有滴过液的那一畦能上千；
  // 筑基丹缺的那「数百年火候」，只能这样一株一株凑。所以这一滴不是加 buff，是改这一畦的性质。
  function dropGreen(caveId, gid) {
    const c = CAVES[caveId]; if (!c || !c.gardens) return false;
    const g = c.gardens.find(x => x.id === gid); if (!g) return false;
    if (!((save.greenLiquid || 0) > 0)) {
      notify('掌天瓶里没有绿液 · 回洞府闭关一夜，瓶底自会积一滴'); Sfx.warn(); return false;
    }
    if (!gardenPoolOf(g).length) { notify('这一畦还空着 · 得先移栽灵药进来'); Sfx.warn(); return false; }
    if (gardenQianOf(g)) { notify('这一畦已在催千年了'); Sfx.warn(); return false; }
    save.greenLiquid--;
    save.gardenYear = save.gardenYear || {}; save.gardenQianT = save.gardenQianT || {};
    save.gardenYear[g.id] = 1; save.gardenQianT[g.id] = 0;
    // 催千年是重头长一株，普通按「次」攒的零头一并清掉（否则收千年时那堆次数白攒）
    save.gardenCharge = save.gardenCharge || {}; save.gardenCharge[g.id] = 0;
    writeSave();
    notify(g.name + ' 滴入绿液 · 自此按千年养，一株要 ' + QIAN_SEC + ' 秒');
    Sfx.buff();
    renderCave();
    return true;
  }
  // 按稀有度给权重：常见药多，越稀有越少 —— 99 次不至于全落在贵重货上
  function gardenWeight(m) {
    const r = (m && m.rarity) || 1;
    if (r >= 4) return 0.2;
    if (r === 3) return 1;
    return r === 2 ? 3 : 6;
  }
  function pickGarden(c, gid) {
    if (!c || !c.gardens || !c.gardens.length) return;
    const g = c.gardens.find(x => x.id === gid) || c.gardens[0];
    const ids = gardenPoolOf(g);
    if (!ids.length) { notify('这块地还空着 · 得灵药后会自动移栽进来'); Sfx.warn(); return; }
    // 催过千年的那一畦：一次只收一株千年灵药，收完复归百年 —— 不与普通「按次采收」混算
    if (gardenQianOf(g)) {
      if (!gardenQianReady(g)) {
        notify('千年还没养足 · 再打 ' + Math.ceil(QIAN_SEC - gardenQianT(g)) + ' 秒');
        Sfx.warn(); return;
      }
      save.inventory['m_qianlingyao'] = (save.inventory['m_qianlingyao'] || 0) + 1;
      save.totalItems = (save.totalItems || 0) + 1;
      try { delete ITEM_HINT_CACHE['m_qianlingyao']; } catch (e) {}
      save.gardenYear[g.id] = 0; save.gardenQianT[g.id] = 0;
      writeSave();
      notify(g.name + ' 收得千年灵药 ×1 · 这一畦复归百年');
      Sfx.gem();
      renderCave();
      return;
    }
    const n = gardenChargeOf(g);
    if (n <= 0) { notify('这块地还空着 · 先去图里打一场'); Sfx.warn(); return; }
    const pool = ids.map(id => (window.MATERIALS || []).find(x => x.id === id)).filter(Boolean);
    if (!pool.length) return;
    const totalW = pool.reduce((s, m) => s + gardenWeight(m), 0);
    const got = {};
    for (let i = 0; i < n; i++) {
      let r = Math.random() * totalW, pick = pool[pool.length - 1];
      for (const m of pool) { r -= gardenWeight(m); if (r <= 0) { pick = m; break; } }
      got[pick.id] = (got[pick.id] || 0) + 1;
      save.inventory[pick.id] = (save.inventory[pick.id] || 0) + 1;
    }
    save.totalItems = (save.totalItems || 0) + n;
    save.gardenCharge = save.gardenCharge || {};
    save.gardenCharge[g.id] = 0;   // 只清这一块，别的地照旧
    writeSave();
    const order = Object.keys(got).sort((a, b) => got[b] - got[a]);
    const brief = order.slice(0, 3).map(id => { const m = pool.find(x => x.id === id); return (m ? m.name : id) + '×' + got[id]; }).join('、');
    notify(g.name + ' 采收 ' + n + ' 株 · ' + order.length + ' 味：' + brief + (order.length > 3 ? ' 等' : ''));
    Sfx.gem();
    renderCave();
  }
  function renderCaveGarden(c) {
    const gl = save.greenLiquid || 0;
    return c.gardens.map(g => {
      const n = gardenChargeOf(g), cap = gardenCapOf(g), full = n >= cap;
      const ids = gardenPoolOf(g);
      const qian = gardenQianOf(g), qt = gardenQianT(g), qready = gardenQianReady(g);
      const names = ids.map(id => { const m = (window.MATERIALS || []).find(x => x.id === id); return m ? (m.icon || '🌿') + m.name : ''; }).filter(Boolean).join('　') || '（尚无移栽灵药）';
      const emptyNote = (g.transplant && !ids.length)
        ? '<div class="cs-note">灵界灵药到手后，会自动留一株作种移入此地，此后定期可采。</div>' : '';
      // 一畦一态，两格说清：百年按「次」攒（99 次满），催成千年那一畦改按秒养一株（QIAN_SEC 秒）。
      // 品种数并进「园里」那一行 —— 三格两行会把按钮顶出面板，药圃页本来就不长，别浪费一行。
      const cell1 = qian
        ? '<div class="statcell"><i>千年一株</i><b>' + (qready ? '已长成' : Math.floor(qt) + ' / ' + QIAN_SEC + ' 秒') + '</b></div>'
        : '<div class="statcell"><i>已长成</i><b>' + n + ' / ' + cap + (full && ids.length ? '（满）' : '') + '</b></div>';
      const cell2 = '<div class="statcell"><i>年份</i><b>' + (qian ? '千年' : '百年') + '</b></div>';
      // 只在「还没催」时提示能催；催了就说进度，别重复劝
      const yearNote = qian
        ? '<div class="cs-note">这一畦滴过绿液，按千年养 · ' + (qready ? '已长成一株，收完复归百年' : '在战斗图里再待 ' + Math.ceil(QIAN_SEC - qt) + ' 秒') + '。</div>'
        : '<div class="cs-note">园里最老的只是一百年火候 —— 滴一滴绿液可催至千年，那一口火候正是筑基缺的。掌天瓶余 <b>' + gl + '</b> 滴。</div>';
      const pickTxt = qian ? (qready ? '收千年灵药' : '千年未成') : (ids.length ? (n > 0 ? '采收 ' + n + ' 株' : '这块地空着') : '待移栽');
      const pickOff = qian ? !qready : !(n > 0 && ids.length);
      // 按钮只写动作，余量挪到上面那句注里 —— 两列按钮里塞「（余 4 滴）」会被挤成两行
      const dropTxt = qian ? '已在催千年' : '滴绿液 · 催千年';
      const dropOff = qian || !ids.length || gl <= 0;
      return '<div class="cave-sec"><div class="cs-title">' + g.name + '</div>' +
        '<div class="cs-note">' + g.tip + '</div>' +
        '<div class="restbox"><div class="statgrid">' + cell1 + cell2 + '</div>' +
        '<div class="cs-note">园里 ' + ids.length + ' 味：' + names +
          (qian ? '' : '　·　' + (ids.length ? (full ? '已长满' : '每战斗 1 秒长 1 次') : '待移栽')) + '</div>' +
        yearNote + emptyNote +
        '<div class="restbtns"><button class="btn small" data-pickg="' + c.id + '|' + g.id + '"' + (pickOff ? ' disabled' : '') + '>' +
          pickTxt + '</button>' +
        '<button class="btn small' + (dropOff ? ' off' : '') + '" data-dropg="' + c.id + '|' + g.id + '"' + (dropOff ? ' disabled' : '') + '>' +
          dropTxt + '</button></div>' +
        '</div></div>';
    }).join('');
  }

  function renderCaveRest(c, lv) {
    const capped = lv >= c.capLevel;
    const xp = Math.floor(save.cultivate.xp || 0), need = xpNeed(lv);
    // 这座洞府来历那张图上若还有没遇的人/事，给个按钮直接演（洞府里走不动）
    // 一间草庐可能由多张图并来（百药园旧园 + 绿液区），逐张查，别漏了后并进来那张
    const encSrc = (c && c.froms && c.froms.length) ? c.froms : ((c && c.from) ? [c.from] : []);
    let encBtn = '';
    for (const src of encSrc) {
      const pend = pendingEncOf(src);
      if (pend) encBtn += '<button class="btn small" data-enc="' + pend.id + '">际遇 · ' + pend.name + '</button>';
    }
    // 大境界瓶颈：已站在「下一道大境界门」之前的本境巅峰（如炼虚后期，门后是合体），
    // 闭关再坐也是空耗，且按原著此时需要特定的进阶之法（丹 / 术 / 劫）。
    // 依原著简要提示进阶之法，并列出尚须备的物事，指向「进阶」页。
    const gate = nextBreakGate(lv);
    // 只有站到「本境巅峰」（下一道大境界门的前一层，如炼虚后期 Lv199）才算卡在门口；
    // 用 breakLevelOk（lv >= gate.lv-1）而非「境界名相同」，否则整个炼虚后期（Lv180–199）
    // 都会被误判为巅峰、闭关按钮被禁用，玩家连在境界内攒到巅峰都做不到。
    const atGate = gate && breakLevelOk(gate);
    let gateBox = '';
    if (atGate) {
      const miss = breakMissing(gate);
      const needLine = miss.length
        ? ('　尚须备：' + missLabels(gate).join('、'))
        : '　物事已齐，可往任一洞府「进阶」页冲关';
      gateBox = '<div class="cave-sec"><div class="cs-title">进阶 · ' + (gate.from || '') + ' → ' + (gate.realm || '') + '</div>' +
        '<div class="resttip warn">' + (gate.tip ? stripCite(gate.tip) : '') + needLine + '。</div></div>';
    }
    // 满修为 / 灵气已尽照样能闭关：原著里租洞府静养几日本就合情理，
    // 瓶底夜里凝绿液不问修为涨不涨。只是此时不灌修为、不碰突破信号。
    const restNote = atGate
      ? '<div class="resttip warn">修为已至 ' + (gate.from || '') + ' 巅峰 · 大境界门未开。仍可闭关静养：不涨修为，瓶底照凝绿液，须往「进阶」页冲关。</div>'
      : (capped
        ? '<div class="resttip warn">此地灵气已尽。仍可闭关静养：不涨修为，瓶底照凝绿液；须往更远处去。</div>'
        : '<div class="resttip">按现下灵石，可坐 ' + Math.floor((save.stones || 0) / c.restStone) + ' 次。</div>');
    // 岁月纪（P2-2）：入道年数由境界现推，不落存档（见 MAJOR_YEARS 那段注释）。
    // 年表只记「关」：破境与硬仗 —— 全是已发生的事实，不编历史上的事。
    const yrs = Math.floor(curYear());
    const life = LIFESPAN[curMajor()];
    const lifeTxt = life ? ('约 ' + life + ' 年') : '近乎无量';
    const entries = chronicleEntries();
    const chronHtml = entries.length ? ('<div class="cave-sec"><div class="cs-title">岁月纪</div>' +
      '<div class="cs-note">只记「关」——破关那一年、以及走过的那几场硬仗。闭关的寻常年月不在册上。</div>' +
      '<div class="jz-list">' + entries.map(e => {
        const y = Math.floor(e.y);
        return '<div class="jz-row' + (e.k === 'start' ? ' start' : '') + '">' +
          '<i>' + (y === 0 ? '开元' : '入道 ' + y + ' 年') + '</i>' +
          '<b>' + e.t + '</b><em>' + (e.s || '') + '</em></div>';
      }).join('') +
        // 另一本账的落点：上面那些「入道 X 年」是道行，这一行是实实在在过掉的日子。
        '<div class="jz-row eros"><i>历练</i><b>共 ' + erosText() + '</b>' +
        '<em>进图、扫荡、静修、开炉、逛街……一件一件攒起来的岁月</em></div>' +
      '</div></div>') : '';
    // 同行纪（批次 8）：岁月纪只记「关」，这一节记「人」—— 谁跟你走过多少路。
    // 只算带出门打完的整图；换人之后新的一本从头记，所以这条账决定「带谁」而不只是「谁强」。
    const tRows = togetherRows();
    const togetherHtml = '<div class="cave-sec"><div class="cs-title">同行</div>' +
      '<div class="cs-note">只算带出门打完的整图，灵兽袋里躺着的不算。一日同路是一日，一场同路是一场。</div>' +
      (tRows.length
        ? ('<div class="jz-list">' + tRows.map(r => {
            const mm = MAPS.find(x => x.id === r.b.map);
            const when = r.b.map ? ((mm ? mm.name : r.b.map) + ' · ' + (r.b.year > 0 ? '入道 ' + r.b.year + ' 年' : '开元')) : '';
            return '<div class="jz-row' + (r.b.tier >= 2 ? ' start' : '') + '">' +
              '<i>' + r.b.n + ' 场</i>' +
              '<b>' + r.name + ' · ' + r.b.label + '</b>' +
              '<em>' + (r.b.down ? ('殒过 ' + r.b.down + ' 回　') : '') + (when ? ('最后一仗 ' + when) : '') + '</em></div>';
          }).join('') + '</div>')
        : '<div class="cs-empty">还没有人跟你走过一整图。</div>') +
      '</div>';
    // 故交册（批次 9）：放走的不是没发生过 —— 场数留着，但不给任何加成，重逢从初识起。
    const gRows = goneRows();
    const goneHtml = gRows.length ? ('<div class="cave-sec"><div class="cs-title">故交</div>' +
      '<div class="cs-note">放归山野的那些。交情到此为止，不再添本命绝学的速度；重逢时是从初识重新认起。</div>' +
      '<div class="jz-list gone-list">' + gRows.map(r => {
        const mm = MAPS.find(x => x.id === r.map);
        const when = r.map ? ((mm ? mm.name : r.map) + ' · ' + (r.year > 0 ? '入道 ' + r.year + ' 年' : '开元')) : '';
        const at = r.goneAt > 0 ? ('入道 ' + r.goneAt + ' 年放归') : '开元放归';
        return '<div class="jz-row gone">' +
          '<i>' + at + '</i>' +
          '<b>' + r.name + ' · ' + r.label + '</b>' +
          '<em>同行 ' + r.n + ' 场' + (r.down ? ' · 殒过 ' + r.down + ' 回' : '') +
          (when ? '　最后一仗 ' + when : '') + '</em></div>';
      }).join('') + '</div></div>') : '';
    return (encBtn ? '<div class="cave-sec">' + encBtn + '</div>' : '') +
      '<div class="cave-sec"><div class="cs-title">闭关静修</div>' +
      '<div class="cs-note">' + c.restTip + '</div>' +
      '<div class="restbox">' +
      '<div class="statgrid">' +
      '<div class="statcell"><i>当前境界</i><b>' + curRealmLabel() + '</b></div>' +
      '<div class="statcell"><i>入道年数</i><b>' + yrs + ' 年</b></div>' +
      '<div class="statcell"><i>历练岁月</i><b>' + erosText() + '</b></div>' +
      '<div class="statcell"><i>此境寿元</i><b>' + lifeTxt + '</b></div>' +
      '<div class="statcell"><i>此地可修至</i><b>' + realmName(c.capLevel) + '</b></div>' +
      '<div class="statcell"><i>修为积累</i><b>' + xp + ' / ' + need + '</b></div>' +
      '<div class="statcell"><i>每次所得</i><b>' + Math.round(need * c.restXp) + ' 修为</b></div>' +
      '<div class="statcell"><i>每次耗灵石</i><b>' + c.restStone + '</b></div>' +
      '<div class="statcell"><i>袋中灵石</i><b>' + (save.stones || 0) + '</b></div>' +
      '</div>' +
      restNote +
      '<div class="restbtns">' +
      '<button class="btn small" data-rest="1">闭关一次</button>' +
      '<button class="btn small" data-rest="5">闭关五次</button>' +
      '</div></div></div>' + gateBox + chronHtml + togetherHtml + goneHtml;
  }

  // ---------- 太南小会 ----------
  function openShop(tab) {
    G.state = 'shop';
    addErosDays(EROS_DAYS.shop);   // 逛一趟坊市一日（renderShop 切页签不重复计）
    G.shopTab = tab || G.shopTab || 'buy';
    renderShop();
    hideAllOverlays();
    if (elShop) elShop.style.display = 'flex';
  }
  function renderShop() {
    if (!elShopList) return;
    const lv = Math.max(save.cultivate.level || 1, save.best.level || 1);
    // 坊市门口挂谁的招牌，就看此刻在哪张图
    if (elShopTitle) elShopTitle.textContent = (G.map && G.map.name) || '坊市';
    if (elShopSub) elShopSub.textContent = (G.map && (G.map.shopSub || G.map.pos)) || '散修云集，灵石为凭。买所得，卖所余。';
    if (elShopStones) elShopStones.textContent = '灵石 ' + (save.stones || 0);
    if (elShopBag) elShopBag.textContent = '储物袋 ' + (save.totalItems || 0) + ' 件';
    if (elShopBuyTab) elShopBuyTab.classList.toggle('active', G.shopTab !== 'sell');
    if (elShopSellTab) elShopSellTab.classList.toggle('active', G.shopTab === 'sell');
    if (elShopCats) {
      if (G.shopTab === 'sell') elShopCats.innerHTML = '';
      else elShopCats.innerHTML = SHOP_CATS.map(c =>
        '<button class="tab mini' + (G.shopCat === c.id ? ' active' : '') + '" data-cat="' + c.id + '">' + c.name + '</button>'
      ).join('');
    }
    // 本图还有没遇的人/事 → 顶上给一个「际遇」按钮；没有就整个藏掉
    if (elEncBtn) {
      const pend = pendingEncOf(G.map && G.map.id);
      if (pend) {
        elEncBtn.style.display = '';
        elEncBtn.textContent = '际遇 · ' + pend.name;
        elEncBtn.setAttribute('data-enc', pend.id);
      } else {
        elEncBtn.style.display = 'none';
        elEncBtn.removeAttribute('data-enc');
      }
    }
    const rows = [];
    if (G.shopTab === 'sell') {
      const ids = Object.keys(save.inventory).filter(id => (save.inventory[id] || 0) > 0 && Items.get(id));
      if (!ids.length) rows.push('<div class="shopempty">储物袋里空空的，先去打些东西。</div>');
      else rows.push('<div class="shopempty tip">同名之物可叠加。佩在身上的那份不动，其余可卖、可拆成材料。</div>');
      // 一键卖出材料：扫一遍储物袋里所有可卖之料，一次清空换灵石
      {
        let mk = 0, mt = 0;
        for (const id of ids) {
          const it = Items.get(id); if (!it || !it.mat || it.unique) continue;
          const k = sellableCount(id); if (k <= 0) continue;
          mk++; mt += sellPriceOf(it) * k;
        }
        if (mk > 0) rows.push('<div class="shoprow sellall-mat">' +
          '<div class="sr-main"><b>一键卖出材料</b><i>共 ' + mk + ' 种 · 估 ' + mt + ' 灵石（不含佩带中与仅此一件的料）</i></div>' +
          '<div class="sr-right"><button class="sr-btn buy" data-sellmat="1">卖出</button></div></div>');
      }
      for (const id of ids) {
        const it = Items.get(id), r = RARITY[it.rarity], price = sellPriceOf(it);
        const own = save.inventory[id], free = sellableCount(id), eq = equippedCountOf(id);
        const tag = it.slot ? '<span class="sr-gear">装备</span>' : it.mat ? '<span class="sr-mat">材料</span>' : '';
        const bits = [];
        // 只此一件的东西：不卖、不拆。卖掉就再没有第二次机缘了
        if (free > 0 && !it.unique) bits.push('<button class="sr-btn" data-sell="' + id + '">卖 ' + price + '</button>');
        if (free > 1 && !it.unique) bits.push('<button class="sr-btn ghost" data-sellall="' + id + '">卖尽</button>');
        if (it.slot && free > 0 && !it.unique) bits.push('<button class="sr-btn ghost" data-decomp="' + id + '">拆</button>');
        if (it.slot && free > 1 && !it.unique) bits.push('<button class="sr-btn ghost" data-decompall="' + id + '">拆尽</button>');
        rows.push('<div class="shoprow">' +
          '<div class="sr-main"><b style="color:' + r.color + '">' + it.name + tag + '</b><i>' + r.name + ' · ' + it.desc + '</i></div>' +
          '<div class="sr-right"><span class="sr-own">×' + own + (eq ? '<i class="sr-eq">佩' + eq + '</i>' : '') + '</span>' +
          (bits.length ? '<span class="sr-btns">' + bits.join('') + '</span>' : '<span class="sr-eq">' + (it.unique ? '只此一件' : '全在佩上') + '</span>') +
          '</div></div>');
      }
    } else {
      // 每张图各卖各的：太南小会是炼气散修的摊子，天星城是乱星海的市面
      const stock = (G.map && G.map.shop) ? SHOP_STOCK.filter(s => G.map.shop.indexOf(s.id) >= 0) : SHOP_STOCK;
      // 晶龙阁拍卖（原著：阗天城交易会期间，天晶真人主持，入场赠面具掩身份）
      if (G.map && G.map.auction && G.map.auction.length) {
        rows.push('<div class="shopauc">晶龙阁 · 拍卖会<span>天晶真人主持，入场赠面具掩身份。百年一届，过了这村没这店。</span></div>');
        for (const a of G.map.auction) {
          const it = Items.get(a.id); if (!it) continue;
          const r = RARITY[it.rarity];
          const afford = (save.stones || 0) >= a.price;
          rows.push('<div class="shoprow' + (afford ? '' : ' poor') + '">' +
            '<div class="sr-main"><b style="color:' + r.color + '">' + it.name + '</b><i>' + (a.note || it.desc) + '</i></div>' +
            '<div class="sr-right"><button class="sr-btn buy" data-auc="' + it.id + '"' +
            (afford ? '' : ' data-cant="1"') + '>' + a.price + '</button></div></div>');
        }
      }
      for (const s of stock) {
        if (s.cat !== G.shopCat) continue;
        const it = Items.get(s.id); if (!it) continue;
        const r = RARITY[it.rarity], own = save.inventory[s.id] || 0;
        const okReq = lv >= reqLv(it.req || 1);
        const afford = (save.stones || 0) >= s.price && okReq;
        // 功法是一次性的：学过的门不再报价，免得让人对着已在本上的口诀反复掏钱
        const learned = !!(it.teach && (cultObj().skills || {})[it.teach]);
        const buyable = afford && !learned;
        const tag = it.slot ? '<span class="sr-gear">装备</span>' : '';
        rows.push('<div class="shoprow' + (buyable ? '' : ' poor') + '">' +
          '<div class="sr-main"><b style="color:' + r.color + '">' + it.name + tag + '</b><i>' + r.name + ' · ' + it.desc + (own ? '　已有 ' + own : '') + '</i></div>' +
          '<div class="sr-right">' + (okReq ? '' : '<span class="gr-need">需' + realmName(it.req) + '</span>') +
          // 不设 disabled：disabled 会把点击整个吞掉，连「灵石不足」都说不出口。
          // 也不用 aria-disabled：那是「控件不可操作」的语义，而这里恰恰要它可操作 —— 点一下才知道差什么。
          // 用 data-cant 只承载样式，语义交给点击后的提示。
          '<button class="sr-btn ' + (learned ? 'ghost' : 'buy') + '" data-buy="' + s.id + '"' +
          (buyable ? '' : ' data-cant="1"') + '>' + (learned ? '已学' : s.price) + '</button></div></div>');
      }
      // 丹药柜有货了（黄龙丹/金髓丸/养精丹/昊元丹 这些原著里真在坊市流通的），
      // 空柜时只留一句通用说明，不再断言「坊市不售丹」—— 原著里明明卖。
      if (!rows.length) {
        rows.push(G.shopCat === 'dan'
          ? '<div class="shopempty">此柜今日无货。<br>筑基丹这类大门派把持的东西，坊市上从来见不到一颗 —— 只能自家开炉。</div>'
          : '<div class="shopempty">此柜今日无货。</div>');
      }
    }
    elShopList.innerHTML = rarize(rows.join(''));
  }
  function isEquipped(id) { for (const k in save.equip) if (save.equip[k] === id) return true; return false; }
  function equippedCountOf(id) { let n = 0; for (const k in save.equip) if (save.equip[k] === id) n++; return n; }
  // 能卖 / 能拆的数量 = 袋中数量 − 正佩在身上的那件
  function sellableCount(id) { return Math.max(0, (save.inventory[id] || 0) - equippedCountOf(id)); }
  function buyItem(id) {
    // 拍卖品不在常备货架上，按当前坊市挂的拍卖单取价
    let s = SHOP_STOCK.find(x => x.id === id);
    if (!s && G.map && G.map.auction) s = G.map.auction.find(x => x.id === id);
    const it = Items.get(id);
    if (!it) { notify('架上已无此物'); Sfx.warn(); return; }
    if (!s) { notify('此处不卖这件'); Sfx.warn(); return; }
    const lv = Math.max(save.cultivate.level || 1, save.best.level || 1);
    // 提示按「玩家最该先知道的那条」排：已学过 → 境界 → 灵石
    // 这三句原先都有，但按钮是 disabled，浏览器根本不发点击事件，于是全成了死代码。
    if (it.teach && ((cultObj().skills || {})[it.teach] || (save.inventory[it.id] || 0) > 0)) {
      notify('这门已在册 · 去洞府「功法」页研习 / 重学');
      Sfx.warn(); return;
    }
    if (it.req && lv < reqLv(it.req)) { notify('境界不足 · 需' + realmName(it.req)); Sfx.warn(); return; }
    if ((save.stones || 0) < s.price) {
      notify('灵石不足 · 还差 ' + (s.price - (save.stones || 0)));
      Sfx.warn(); return;
    }
    // 法诀买回去是「手册」：入储物袋，去洞府「功法」页点「学习」才习得（书留架上，被清可重学）
    if (it.teach) {
      save.stones -= s.price;
      addToBag(it, { silent: true });
      writeSave(); renderShop(); refreshTitle();
      notify('买入 · ' + it.name + '（储物袋 · 至洞府「功法」研习）');
      Sfx.buff();
      return;
    }
    save.stones -= s.price;
    addToBag(it, {});
    if (it.slot) notify('买入 · ' + it.name + '（至洞府佩上）');
    else notify('买入 · ' + it.name);
    writeSave();
    Sfx.buff();
    renderShop();
    refreshTitle();
  }
  function sellItem(id, all) {
    const it = Items.get(id);
    if (!it) return;
    if (it.unique) { notify('此物有旧主 · 卖不得'); Sfx.warn(); return; }
    const free = sellableCount(id);
    const k = all ? free : Math.min(1, free);
    if (k <= 0) { notify('此物正佩在身上 · 先卸下再卖'); Sfx.warn(); return; }
    const price = sellPriceOf(it) * k;
    save.inventory[id] -= k;
    if (save.inventory[id] <= 0) delete save.inventory[id];
    save.totalItems = Math.max(0, (save.totalItems || 0) - k);
    save.stones = (save.stones || 0) + price;
    writeSave();
    Sfx.gem();
    notify('卖出 · ' + it.name + (k > 1 ? ' ×' + k : '') + '　+' + price + ' 灵石');
    if (G.state === 'shop') renderShop(); else if (G.state === 'cave') renderCave();
    refreshTitle();
  }
  // 一键卖出材料：把储物袋里所有可卖之料（非装备、非仅此一件）一次清空换灵石
  function sellAllMaterials() {
    const toSell = [];
    for (const id of Object.keys(save.inventory)) {
      const n = save.inventory[id] || 0; if (n <= 0) continue;
      const it = Items.get(id); if (!it || !it.mat || it.unique) continue;
      const k = sellableCount(id); if (k <= 0) continue;
      toSell.push({ it, k });
    }
    if (!toSell.length) { notify('没有可卖的材料'); Sfx.warn(); return; }
    let total = 0, count = 0, kinds = 0;
    for (const { it, k } of toSell) {
      total += sellPriceOf(it) * k; count += k; kinds++;
      save.inventory[it.id] -= k;
      if (save.inventory[it.id] <= 0) delete save.inventory[it.id];
      save.totalItems = Math.max(0, (save.totalItems || 0) - k);
    }
    save.stones = (save.stones || 0) + total;
    writeSave(); Sfx.gem();
    notify('卖出材料 ' + kinds + ' 种 ' + count + ' 件　+' + total + ' 灵石');
    // 哪块面板正亮着就刷哪块——不依赖 G.state（坊市进场剧情期间 state 仍是 dialog，但面板已展开）
    if (elShop && elShop.style.display === 'flex') renderShop();
    else if (elCave && elCave.style.display === 'flex') renderCave();
    refreshTitle();
  }
  // 分解：重复的、用不上的装备拆回材料
  function decomposeItem(id, all) {
    const it = Items.get(id);
    if (!it) return;
    if (!it.slot) { notify('此物拆不得'); Sfx.warn(); return; }
    if (it.unique) { notify('此物有旧主 · 拆不得'); Sfx.warn(); return; }
    const free = sellableCount(id);
    const k = all ? free : Math.min(1, free);
    if (k <= 0) { notify('正佩在身上的那件拆不得'); Sfx.warn(); return; }
    const got = {};
    for (let i = 0; i < k; i++) for (const mm of decomposeOf(it)) got[mm[0]] = (got[mm[0]] || 0) + mm[1];
    save.inventory[id] -= k;
    if (save.inventory[id] <= 0) delete save.inventory[id];
    save.totalItems = Math.max(0, (save.totalItems || 0) - k);
    const names = [];
    for (const mid in got) {
      const mi = Items.get(mid);
      save.inventory[mid] = (save.inventory[mid] || 0) + got[mid];
      save.totalItems = (save.totalItems || 0) + got[mid];
      names.push((mi ? mi.name : mid) + '×' + got[mid]);
      if (mi) itemToast(mi);
    }
    writeSave(); Sfx.buff();
    notify('拆解 · ' + it.name + (k > 1 ? ' ×' + k : '') + ' → ' + names.join(' '));
    if (G.state === 'cave') renderCave(); else if (G.state === 'shop') renderShop();
    refreshTitle();
  }

  // ---------- 洞府操作 ----------
  // 装备 / 购买门槛只认永久修为，不跟本局等级浮动；境界「显示」请一律用 curRealmLabel()
  function curCultLevel() { return Math.max(save.cultivate.level || 1, save.best.level || 1); }
  function syncBestLevel() {
    if ((save.cultivate.level || 1) > (save.best.level || 1)) save.best.level = save.cultivate.level;
  }
  function equipGear(id) {
    const it = Items.get(id); if (!it || !it.slot) return;
    const lv = curCultLevel();
    if (it.req && lv < reqLv(it.req)) { notify('境界不足 · 需' + realmName(it.req)); Sfx.warn(); return; }
    if ((save.inventory[id] || 0) <= 0) { notify('储物袋里没有此物'); return; }
    save.equip[it.slot] = id;
    writeSave(); Sfx.buff();
    notify('佩上 · ' + it.name);
    if (G.player) { G.gear = gearBonus(); recalcMaxhp(); }
    applyHeroSprite();
    renderCave();
  }
  function unequipSlot(slot) {
    if (!slot || !save.equip[slot]) return;
    const it = Items.get(save.equip[slot]);
    save.equip[slot] = null;
    writeSave(); Sfx.gem();
    notify('卸下 · ' + (it ? it.name : ''));
    if (G.player) { G.gear = gearBonus(); recalcMaxhp(); }
    applyHeroSprite();
    renderCave();
  }
  // 有没有这张丹方：没有方子，炉子不认这味药（原著里丹方是要「得到」的）
  function hasFormula(r) {
    if (!r || !r.book) return true;
    return (save.inventory[r.book] || 0) > 0;
  }
  // ---------------- 单炉冷却：原著「一个时辰」的即时感 ----------------
  // 原著单炉「过一个时辰丹药形成」——游戏化约 2 分钟实时（见用户考据里的游戏化建议）。
  // 关键：冷却只拦「界面上的炼制按钮」，不碰 craftRecipe 本身 ——
  // 闸门/挂机脚本走调试口 craft() 同步连开几十炉，若在这里设闸会全红；且原著本就是
  // 一炉接一炉地反复开，玩家等得起，脚本不该被拖。冷却是内存态，刷新页面即重置（对玩家有利）。
  const CRAFT_COOL_MS = 1500;                  // 1.5 秒：只拦 UI 连点，不再模拟「一个时辰」的等待
  let craftReadyAt = 0;                          // 下一炉可开的时间戳（Date.now()）
  function craftCoolLeft() { return Math.max(0, craftReadyAt - Date.now()); }
  function craftOnCool() { return craftCoolLeft() > 0; }
  function startCraftCool() { craftReadyAt = Date.now() + CRAFT_COOL_MS; }
  // 冷却倒计时只改按钮文字/禁用态，不重绘整个洞府面板（重绘会打断翻页/介绍卡）。
  // 单次倒计时一个 interval，到点自停；次数封顶防跑飞。
  let craftCoolTimer = 0;
  function tickCraftCool() {
    if (craftCoolTimer) clearInterval(craftCoolTimer);
    let ticks = 0;
    const paint = () => {
      const btns = document.querySelectorAll('button[data-craft]');
      const left = craftCoolLeft();
      btns.forEach(b => {
        const rr = Recipes.get(b.getAttribute('data-craft'));
        if (!rr || rr.kind !== 'alchemy') return;
        if (left > 0) { b.disabled = true; b.textContent = '文火 ' + Math.ceil(left / 1000) + 's'; }
        else { b.disabled = false; b.textContent = '炼制'; }
      });
      if (left <= 0 || ++ticks > 130) { clearInterval(craftCoolTimer); craftCoolTimer = 0; }
    };
    paint();
    craftCoolTimer = setInterval(paint, 1000);
  }

  // ---------------- 炼丹成功率（按原著设定） ----------------
  // 原著口径（第 x 卷「筑基丹」一节）：就是当世最盛名的几位炼丹宗师亲自出手，
  // 成丹的概率也不会太高，约只有一半；而且炼的还得是他们最拿手的那味丹。
  // 另：炼丹次数越多，成丹几率越大；地火比先天真火成丹率高许多（同一节）。
  // 所以：丹方基准率（data.rate，扮「丹师火候」）+ 熟练加成（炼得越多越高）+ 地火加成（洞府药炉）
  // 三者相加，但总封顶五成半——再熟的手也不该把丹炉当成聚宝盆。
  const ALCHEMY_CAP = 0.55;
  const ALCHEMY_FIRE = 0.04;      // 洞府引地火／药炉，比野修真火稳
  function alchemyCount() { return (save.alchemy && save.alchemy.n) || 0; }
  function alchemyProf() { return Math.min(0.12, alchemyCount() * 0.004); }   // 每开一炉 +0.4%，至多 +12%
  function craftRateOf(r) {
    const base = (typeof r.rate === 'number') ? r.rate : 0.85;
    if (r.kind !== 'alchemy') return base;                 // 炼器／制符另有一套火候，不并进这套
    return Math.min(ALCHEMY_CAP, base + alchemyProf() + ALCHEMY_FIRE);
  }
  function craftRecipe(rid) {
    const r = Recipes.get(rid), c = CAVES[G.caveId];
    if (!r || !c || c.crafts.indexOf(r.kind) < 0) return;
    const lv = curCultLevel();
    if (!hasFormula(r)) { notify('缺丹方 · 这味药炉子不认得'); Sfx.warn(); return; }
    if (lv < reqLv(r.req || 1)) { notify('境界不足 · 需' + realmName(r.req)); Sfx.warn(); return; }
    if ((save.stones || 0) < r.cost) { notify('灵石不足'); Sfx.warn(); return; }
    for (const m of r.mats) if ((save.inventory[m[0]] || 0) < m[1]) { notify('材料不足 · ' + ((Items.get(m[0]) || {}).name || m[0])); return; }
    save.stones -= r.cost;
    for (const m of r.mats) {
      save.inventory[m[0]] -= m[1];
      if (save.inventory[m[0]] <= 0) delete save.inventory[m[0]];
      save.totalItems = Math.max(0, (save.totalItems || 1) - m[1]);
    }
    // 单炉开火 = 一个时辰（原著「过了一个时辰丹药形成」），炸炉也一样耗 ——
    // 走时辰细账，攒够 12 时辰才进位成一日；不再把整段备药周期摊到每一炉上。
    addErosShichen(Math.max(1, Math.floor(+(r.hours || 1) || 1)));
    // 火候不会每次都听话。材料进了炉，出不出得来是另一回事 ——
    // 这才是「必须炼制」的分量：筑基丹这种，宗师也只有几成把握。
    const rate = craftRateOf(r);
    if (r.kind === 'alchemy') { save.alchemy = save.alchemy || { n: 0 }; save.alchemy.n = (save.alchemy.n || 0) + 1; }
    if (Math.random() >= rate) {
      const back = Math.round(r.cost * 0.5);
      save.stones += back;
      // 炸炉也算备丹的那半年：原著前二十几次全废，废炉的时日都倾注在里面。
      if (r.out === 'zhuji') beidanProgress();
      writeSave();
      Sfx.warn();
      notify('炸炉 · ' + r.name + '废了' + (back ? '（退回灵石 ' + back + '）' : ''));
      renderCave();
      refreshTitle();
      return;
    }
    const out = Items.get(r.out);
    let made = 0;
    if (out) for (let i = 0; i < (r.outN || 1); i++) if (addToBag(out, { silent: true })) made++;
    writeSave();
    if (!made) {
      notify('此物只此一件 · 不必再炼');
      Sfx.warn(); renderCave(); return;
    }
    Sfx.buff(); Sfx.levelup();
    notify('炼成 · ' + r.name + (made > 1 ? ' ×' + made : ''));
    if (out) itemToast(out);
    // 首次炼成筑基丹：补记「半年备丹」里程碑并演那张纪年卡（一次性）。
    if (r.out === 'zhuji') beidanProgress(true);
    renderCave();
  }
  function addCultivateXp(amount) {
    if (!save.cultivate) save.cultivate = { level: 1, xp: 0, skills: {} };
    const c = save.cultivate;
    c.xp = (c.xp || 0) + amount;
    let lv = c.level || 1;
    let guard = 0;
    // 这两道「卡在关口」信号只代表上一次灌修为的结果；本次重新算，避免残留旧值误导 UI / 调试口
    G.minorPending = null;
    G.breakPending = null;
    // 上界（灵界/仙界）的境界层全在 150 以上：炼虚150 → 合体200 → 大乘260 → 渡劫330 → 真仙420
    //   → 金仙460 → 太乙520 → 大罗580 → 道祖640。
    // 早先此处置死「lv < 150」，炼虚初期(150)之后修为便再不进一分（静修/战斗经验全白攒），
    // 而合体关要求「修为达 lv-1 = 199」，于是永远堵在 150 —— 后续整条上界主线（天渊城来客起）都推不动。
    // 故上限改到最高境界 640，各道大境界门仍由下方 breakReqFor(lv+1) 卡住，不会跳级。
    while (lv < 640 && guard++ < 1000) {
      const need = xpNeed(lv);
      if (c.xp < need) break;
      // 大境界门：丹药材料剧情齐了也得回洞府「进阶」冲关，打坐/遇敌过不去
      const blk = breakReqFor(lv + 1);
      if (blk) { c.xp = Math.min(c.xp, need - 1); G.breakPending = blk; break; }
      // 小境界门（原著点名处）：物事没备齐就顶在关口
      const mn = minorReqFor(lv + 1);
      if (mn && minorHave(mn) <= 0) { c.xp = Math.min(c.xp, need - 1); G.minorPending = mn; break; }
      if (mn) payMinor(mn);
      c.xp -= need; lv++;
    }
    c.level = lv;
    syncBestLevel();
    clearWoundedIfDone();
    return lv;
  }
  function doRest(times) {
    const c = CAVES[G.caveId]; if (!c) return;
    let n = 0, idle = 0, gated = false;
    const y0 = curYear();
    for (let i = 0; i < times; i++) {
      const lv = save.cultivate.level || 1;
      // 只有灵石不足才真停：灵气已尽 / 卡大境界门都还能「静养」——
      // 租个洞府安静住几天，不涨修为，但瓶底照凝绿液。
      if ((save.stones || 0) < c.restStone) break;
      save.stones -= c.restStone;
      const gate = nextBreakGate(lv);
      const capped = lv >= c.capLevel;
      const atGate = gate && breakLevelOk(gate);
      if (!capped && !atGate) {
        addCultivateXp(Math.max(1, Math.round(xpNeed(lv) * c.restXp)));
        // 撞上大境界门：修为顶在门口，再坐也是白烧灵石 —— 停在本次产完绿液之后
        if ((save.cultivate.level || 1) === lv && (save.cultivate.xp || 0) >= xpNeed(lv) - 1) gated = true;
      } else {
        idle++;   // 静养：不灌修为，也就不碰 G.breakPending / G.minorPending
      }
      n++;
      // 掌天瓶日产绿液 —— 只要瓶子在手上（七玄门那一趟就该拿到了）。
      // 不再卡「筑基之后」：原著里绿液是瓶底夜里自己凝的，韩立自小就攒；
      // 而筑基那一关现在要一株千年灵药（园里催出来的），绿液若锁在筑基之后，这一关永远过不去。
      const hasBottle = (save.inventory['gupu'] || 0) > 0 || (save.inventory['zhangtian'] || 0) > 0;
      if (hasBottle) save.greenLiquid = (save.greenLiquid || 0) + 1;
      if (gated) break;
    }
    if (n) addErosDays(EROS_DAYS.rest * n);   // 闭关 / 静养都算日子
    if (n) { writeSave(); }
    if (gated) {
      const nextLv = (save.cultivate.level || 1) + 1;
      const mn = minorReqFor(nextLv);
      if (mn && minorHave(mn) <= 0) {
        const mi = Items.get(mn.item);
        notify('修为已至 ' + mn.realm + ' 关口 · 须服「' + (mi ? mi.name : mn.item) + '」');
      } else {
        // 撞上大境界门：依原著简要提示进阶之法，并指向「进阶」页（方法详见于洞府右侧提示）
        const gate = G.breakPending || nextBreakGate(save.cultivate.level || 1);
        if (gate) {
          banner('修为已至 ' + (gate.from || '') + ' 巅峰 · 进阶「' + (gate.realm || '') + '」：'
            + stripCite(gate.tip) + '　回「进阶」页备料冲关');
        } else {
          notify('修为已至瓶颈 · 回「进阶」页备料冲关');
        }
      }
      Sfx.warn();
    } else if (!n) {
      notify('灵石不足');
      Sfx.warn();
    } else {
      Sfx.levelup();
      notify('闭关 ' + n + ' 次' + (idle ? '（静养 ' + idle + ' 次）' : '') +
        ' · 入道 ' + Math.floor(curYear()) + ' 年　今在 ' + realmName(save.cultivate.level));
    }
    // 跨过整百年：报一声。放在最后，且只在这一次真坐出年数时算 ——
    // 打坐给的是修为，年数由境界推，所以连坐十次也未必跨年，跨了才有这一声。
    if (n) {
      const line = centuryLine(y0, curYear());
      if (line) { banner(line); writeSave(); }
    }
    renderCave();
    refreshTitle();
  }

  // ---------- 输入 ----------
  const keys = { left: false, right: false, up: false, down: false };
  let jx = 0, jy = 0; const joy = { active: false, id: -1, ox: 0, oy: 0 };
  window.addEventListener('keydown', e => {
    // 飞鸽传书、房间名里打字时，数字该进输入框，不能顺手把丹药吃了
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    else if (k === 'arrowright' || k === 'd') keys.right = true;
    else if (k === 'arrowup' || k === 'w') keys.up = true;
    else if (k === 'arrowdown' || k === 's') keys.down = true;
    else if (k === '1') {
      // 补血（小键盘同键位）。第 2 格已撤，2 不再有动作
      if (G.state === 'play' || G.state === 'dialog') { e.preventDefault(); useQuickHeal(); }
    }
    else if (k === '3') {
      // 第 3 格 = 弹反（按住护体 / 单击格开反震）：按下开始，松开收招
      if (G.state === 'play') { e.preventDefault(); parryPress(); }
    }
    else if (k === ' ' || k === 'spacebar' || k === 'shift') {
      // 闪身：空格或 Shift，桌面端不用去点右下角那颗按钮
      if (G.state === 'play' || G.state === 'dialog') { e.preventDefault(); dashPlayer(); }
    }
    else if (k === 'escape' || k === 'p') {
      if (parryDragActive()) closeParryPosEdit();            // 正在拖弹反键：ESC = 收起拖动面板
      else if (G.state === 'play') doPause();
      else if (G.state === 'pause') doResume();
    }
  });
  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    else if (k === 'arrowright' || k === 'd') keys.right = false;
    else if (k === 'arrowup' || k === 'w') keys.up = false;
    else if (k === 'arrowdown' || k === 's') keys.down = false;
    else if (k === '3') { parryRelease(); }   // 弹反：松开收招（仅 '3'，与按下配对）
  });
  cv.addEventListener('touchstart', e => {
    if (G.state !== 'play') return;
    const t = e.changedTouches[0]; joy.id = t.identifier; joy.ox = t.clientX; joy.oy = t.clientY; joy.active = true; jx = 0; jy = 0; e.preventDefault();
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    if (!joy.active) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) { let dx = t.clientX - joy.ox, dy = t.clientY - joy.oy; const m = Math.hypot(dx, dy); const R = 60; if (m > R) { dx = dx / m * R; dy = dy / m * R; } jx = dx / R; jy = dy / R; }
    }
    e.preventDefault();
  }, { passive: false });
  function endTouch(e) { for (const t of e.changedTouches) if (t.identifier === joy.id) { joy.active = false; jx = 0; jy = 0; } }
  cv.addEventListener('touchend', endTouch);
  cv.addEventListener('touchcancel', endTouch);

  // ---------- DOM 引用 ----------
  const elTitle = document.getElementById('title');
  const elHud = document.getElementById('hud');
  const elHpfill = document.getElementById('hpfill');
  const elXpfill = document.getElementById('xpfill');
  const elCnfill = document.getElementById('cnfill');
  const elCnwrap = document.getElementById('cnwrap');
  const elCnLabel = elCnwrap && elCnwrap.querySelector ? elCnwrap.querySelector('.barlabel') : null;
  const elWmNext = document.getElementById('wmNext');
  const elBreakOmen = document.getElementById('breakOmen');
  const elCloseBar = document.getElementById('closeBar');
  const elLevel = document.getElementById('level');
  const elTime = document.getElementById('time');
  const elKills = document.getElementById('kills');
  const elStones = document.getElementById('stones');
  const elMapName = document.getElementById('mapName');
  const elTopbar = document.getElementById('topbar');
  const elCombo = document.getElementById('combo');
  const elSkillrow = document.getElementById('skillrow');
  const elBuffrow = document.getElementById('buffrow');
  const elWeatherTag = document.getElementById('weatherTag');
  const elDuelRound = document.getElementById('duelRound');     // 对决 P4：三轮轮次签（第1轮/3 · 试手 …）
  const elSchoolTag = document.getElementById('schoolTag');
  const elVictoryTrial = document.getElementById('victoryTrial');
  const elVictoryPhase = document.getElementById('victoryPhase');
  const elKillScene = document.getElementById('killScene');
  const elKillName = elKillScene ? elKillScene.querySelector('.ks-name') : null;
  const elKillQuote = elKillScene ? elKillScene.querySelector('.ks-quote') : null;
  // 顶栏会随图名尾巴（难度 / 境界压制）与增益胶囊长高，Boss 牌按它定位；
  // 用 ResizeObserver 盯尺寸而不是每帧读 offsetHeight（后者每帧都会逼一次同步布局）。
  if (elTopbar && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => { _bossTop = -1; }).observe(elTopbar);
  }
  const elQuick = document.getElementById('quickbar');
  // 弹反键独立浮动：比补血键更大、位置可拖动自定义（暂停菜单）。它仍是「第 3 格」，
  // 所以 elQuickBtns[2] 指向它，着色 / 冷却 / 状态全部沿用原来那套绘制逻辑。
  // 第 1/2 格的两颗装配位已撤：战斗里只剩一颗补血（索引 0），中间留空让 2 仍是弹反。
  const elParryBtn = document.getElementById('parryBtn');
  const elDuelDodge = document.getElementById('duelDodge');       // 对决 · 红招读条时浮出的「闪」圈
  const elDuelRedEdge = document.getElementById('duelRedEdge');   // 对决 · 红招读条的屏边泛红
  const elFlyBtn = document.getElementById('flyBtn');   // 御空：筑基后出现的第三颗独立键
  const elQuickBtns = (() => {
    const arr = (elQuick && elQuick.querySelectorAll) ? Array.prototype.slice.call(elQuick.querySelectorAll('.qb')) : [];
    const heal = arr[0] || null;
    return elParryBtn ? [heal, null, elParryBtn] : [heal];
  })();
  const elParryEdge = document.getElementById('parryEdge');   // 长按护体的边缘泛红（煞气外溢）
  const elParryHit = document.getElementById('parryHit');     // 弹反成功那一瞬的贴边金环
  const elParryDragBar = document.getElementById('parryDragBar');
  // 战斗右侧三格：按下即放。之前这三颗按钮只画了图标，一个监听都没挂，
  // 所以丹药符箓摆上去点不出任何反应 —— 这里把「点」和「按 1/2/3」都接上。
  // 第 3 格（i===2）是弹反：按下开始、松开收招，与 1/2 格的「按一下就用」不同。
  elQuickBtns.forEach((btn, i) => {
    if (!btn) return;                       // 无 DOM 桩下可能是空洞
    btn.setAttribute('data-key', i + 1);   // 角上的键位号
    if (i === 2) {
      btn.addEventListener('pointerdown', ev => {
        ev.preventDefault(); ev.stopPropagation();
        // 手机单手长按护体：手指在按钮上稍一滑就被 pointerleave 收招 = 护体白开。
        // 改成捕获指针 —— 滑出按钮后 pointerup/cancel 仍回到这里，顺手收招，不误断也不卡在 hold。
        try { if (btn.setPointerCapture) btn.setPointerCapture(ev.pointerId); } catch (_) {}
        parryPress();
      });
      const rel = ev => {
        ev.preventDefault(); ev.stopPropagation();
        try { if (btn.releasePointerCapture && btn.hasPointerCapture && btn.hasPointerCapture(ev.pointerId)) btn.releasePointerCapture(ev.pointerId); } catch (_) {}
        parryRelease();
      };
      btn.addEventListener('pointerup', rel);
      btn.addEventListener('pointercancel', rel);
      // 键盘 Enter / 读屏软件走这条；pointerdown 已经处理过的，这里不再重复触发
      btn.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); });
    } else {
      btn.addEventListener('pointerdown', ev => {
        ev.preventDefault(); ev.stopPropagation();
        useQuickHeal();
      });
      // 键盘 Enter / 读屏软件走这条；pointerdown 已经处理过的，这里不再重复触发
      btn.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); });
    }
  });
  // 对决 · 红招「闪」圈：只做一件事 —— 点下去闪身（看破）；红招读条时会清零闪身 CD 一次
  if (elDuelDodge) {
    elDuelDodge.addEventListener('pointerdown', ev => {
      ev.preventDefault(); ev.stopPropagation();
      duelDodgeTap();
    });
    elDuelDodge.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); });
  }
  const elPauseBtn = document.getElementById('pauseBtn');
  const elAutoBtn = document.getElementById('autoBtn');
  const elBosswrap = document.getElementById('bosswrap');
  const elBossname = document.getElementById('bossname');
  const elBossfill = document.getElementById('bossfill');
  const elBossward = document.getElementById('bossward');
  const elBosswardfill = document.getElementById('bosswardfill');
  const elBossbar = document.getElementById('bossbar');
  const elBosstip = document.getElementById('bosstip');
  const elBanner = document.getElementById('banner');
  const elBsub = document.getElementById('bsub');
  const elBsubWho = elBsub && elBsub.querySelector('.bsub-who');
  const elBsubRef = elBsub && elBsub.querySelector('.bsub-ref');
  const elBsubText = elBsub && elBsub.querySelector('.bsub-t');
  const elBsubNote = elBsub && elBsub.querySelector('.bsub-note');
  const elDialog = document.getElementById('dialog');
  const elDialogSpeaker = document.getElementById('dialogSpeaker');
  const elDialogFace = document.getElementById('dialogFace');
  const elFaceCv = document.getElementById('faceCv');
  const elDialogBox = document.getElementById('dialogbox');
  // 说话人 → 精灵。没登记的人（旁白、路人、无名弟子）就不出像，框照旧。
  // 名字必须和 story/encounters 里写的那个字符串一字不差 —— 差一个字像就没了。
  const NPC_FACE = {
    '韩立': 'hanli', '墨大夫': 'mo2', '厉飞雨': 'lifeiyu', '张铁': 'zhangtie',
    '三叔': 'sanshu', '岳堂主': 'yuetangzhu', '王护法': 'wanghufa',
    '李化元': 'lihuayuan', '南宫婉': 'nangongwan', '紫灵': 'ziling', '元瑶': 'yuanyao',
    '大衍神君': 'dayan', '陆师兄': 'luxiong', '林师兄': 'linmo', '青颜真人': 'qingyan',
    '热火仙尊': 'rehuo', '景阳上人': 'jingyang', '蟹道人': 'xiedaoren',
    '金童': 'jintong', '柳乐儿': 'liuleer', '银月': 'yinyuepet', '啼魂': 'tihun',
    '王蝉': 'wangchan', '金青': 'jinqing', '柳岐老祖': 'liuqi',
    '寒骊上人': 'hanlishang', '陇家老祖': 'longjia', '付家家主': 'fujia',
    '青龙上人': 'qinglong', '力尊者': 'lizunzhe', '血光圣祖': 'xueguang',
    '兽尊殿魔尊': 'shouzun', '元刹圣祖分魂': 'yuansha', '守阵古修遗骸': 'guxiuhai',
    '噬炎': 'shiyan', '噬炎残影': 'shiyan', '通灵傀儡': 'guanghan',
    // 第二档具名首领：只挂真正在对白里说话的，没台词的挂了也没有意义
    '元魇圣祖': 'yuanyan', '元魇始祖': 'yuanyan', '元魇': 'yuanyan',
    '宝花圣祖': 'baohua', '宝花': 'baohua',
    '黄元子': 'huangyuanzi', '不灭天尊': 'bumietianzun',
    '银翅夜叉': 'yinchiyecha', '敖啸': 'aoxiao', '敖啸老祖': 'aoxiao',
    '至阳上人': 'zhiyang', '柳自在': 'liuzizai', '鬼灵子': 'guilingzi',
    '陆夫人': 'lufuren', '马良': 'maliang', '妙鹤真人': 'miaohe',
    '冷焰老祖': 'lengyan', '黑天魔祖': 'heitian',
    '金光上人': 'jinguang', '凶司王': 'xiongsiwang', '吞天圣祖': 'tuntian',
    '萧晋寒': 'xiaojinhan', '鬼木': 'guimu', '东方白': 'dongfangbai',
    '奇摩子': 'qimozi', '妙法仙尊': 'miaofa', '东离虎': 'donglihu',
    '古或今': 'guhuojin', '骨皇': 'guhuang', '百目天鬼': 'baimu',
    // 第三档兽形：只补真正有台词的。魔猿全场没说话；「螟虫之将」是另一只，别错挂到虫母身上
    '修罗蛛': 'xiuluo', '修罗蛛族母': 'xiuluo', '螟虫之母': 'mingchong',
    // 第四档：全库扫说话人扫出来的「有名字、有台词、原著还写了长相，却一直没脸」的十位。
    // 判断依据在 sprites.js 各自的注释里，一句一句对过原著。
    '轮回殿主': 'lunhui', '蛟三': 'jiaosan', '甘九真': 'ganjiuzhen',
    '寒丘': 'hanqiu', '陈如烟': 'chenruyan', '文仲': 'wenzhong',
    '青元子': 'qingyuanzi', '刘靖': 'liujing', '风希': 'fengxi', '凌玉灵': 'lingyuling',
    '老丈': 'hermit', '老汉': 'hermit', '散修': 'rogue', '魔修': 'mo',
    // ---- 第五档：无名职业的类型脸 ----
    // 这一档和前四档性质不同，必须说清楚，否则以后会被当成「某某人物的官方长相」引用：
    //   前四档是**个体肖像**（原著写了这个人长什么样，我照着画）；
    //   这一档是**类型骨架**（这个人无名，或原著一句外貌都没写，所以只给「他是什么身份」）。
    //   也就是说：金长老在这张表里得到的是「一个长老」，不是「金长老的脸」——
    //   他的长相在这套美术里仍然是留白的，由读者自己想。
    //   不给脸同样不对：宫殿门口的守卫在对话框里顶着一个魔修的白发，读到那句就出戏。
    //
    // 守卫甲 —— 原著「身穿鲜亮铠甲的侍卫，手持长矛，肃穆而立」「穿着厚厚金色铠甲，只露出半张脸」
    '大修士护卫': 'guard', '白光守卫': 'guard', '广寒界守卫': 'guard',
    '凶司王亲卫': 'guard', '始祖魔卫': 'guard', '陇家死士': 'guard',
    '金源仙宫·侍卫': 'guard', '九元观·影卫': 'guard', '青冥卫队正': 'guard',
    // 道兵 —— 原著「紫纹金甲道兵」「瘦如麻杆的金甲道兵」
    '岁月殿·金甲道兵': 'daobing',
    // 鬼将 —— 原著「白面鬼将」「十殿阎罗的红袍鬼将」
    '鬼将': 'guijiang', '阴雾鬼将': 'guijiang', '鬼阵·鬼兵': 'guijiang',
    '阴灵': 'guijiang',
    // 执事 —— 原著「执事长老令」「一块赤色令牌」，身份符号就是那块令牌
    '魔道执事': 'zhishi', '掩月宗执事': 'zhishi', '鬼灵门·执事': 'zhishi',
    '天东商号管事': 'zhishi', '冷焰宗·护法': 'zhishi', '烛龙道·长老': 'zhishi',
    '魔道长老': 'zhishi', '阴罗宗四长老': 'zhishi', '火阳族长老': 'zhishi',
    '九幽族长老': 'zhishi', '谷长老': 'zhishi', '金长老': 'zhishi',
    '九元观随从': 'zhishi', '陆师兄的随从': 'zhishi', '大乘随从': 'zhishi',
    '大乘修士': 'zhishi', '第一大乘': 'zhishi', '第一大乘护法': 'zhishi',
    '厄脍城主': 'zhishi', '慕兰法士首领': 'zhishi', '海王族祭师': 'zhishi',
    '圣岛使者': 'zhishi', '谷家使者': 'zhishi', '天庭·仙使': 'zhishi',
    // 傀儡 / 木族 / 兽 —— 复用已有骨架，不新画
    '守阵傀儡': 'kui', '天鼎宫傀儡': 'kui', '土皇钉傀儡': 'kui',
    '千竹教·傀儡': 'kui', '木族守卫': 'woodling', '化木为灵·巨人': 'woodling',
    '天澜圣兽': 'beast4big', '魔金魔兽': 'beast4big', '地渊凶兽': 'beast4big',
    '守墓阴兽': 'beast4low', '地渊阴兽': 'beast4low',
    '六级妖兽·婴鲤兽': 'beast4low', '螟虫之将': 'beast4',
    '精英·狼王': 'wolf',
    // 炼尸 / 化形妖 / 夜叉
    '大墟炼尸': 'ghoul', '炼尸·铁奴': 'ghoul',
    '化形妖': 'yecha', '血侍·冰妖': 'yecha', '夜叉族战将': 'yecha',
    // 女修 / 世家 / 散修 / 老者 —— 本来就有对口的通用图，只是从来没登记过
    '樱仙子': 'nvxiu', '冰魄仙子': 'nvxiu',
    '付家修士': 'neimen', '世家子弟': 'neimen',
    '玄骨上人': 'mo', '无生道人': 'mo',
    '天南修士': 'rogue', '城中修士': 'rogue', '肖姓道友': 'rogue',
    '摊主': 'rogue', '城斗魁首': 'rogue', '黄元子门人': 'disciple',
    '谷家老者': 'hermit',
    // ---- 第六档：具名、但名字本身写明了类别的 ----
    // 这一档只收「名字里的字本身就是分类词」的（魔/尸/妖/兽/僧/凤/狼/虫/姐妹/夫人/
    //   剑修/仙师/元婴/先锋/帮众），不涉及对该角色长相或性别的任何推断。
    //   纯人名（器灵子、海大少、南陇侯、紫杉、高升…）一律不登记 ——
    //   那几个人的性别与来路我核不实，随手挂一张脸就是编造。
    //   他们说话时不出口像，这是有意的缺口，不是漏。
    '魔光': 'mo', '天外魔君': 'mo', '魔主': 'mo', '极阴祖师': 'mo',
    '魔族魔修': 'mo', '魔君化影': 'mo', '天魔': 'mo',
    '尸魈': 'ghoul', '老僧': 'hermit', '天象尊者': 'hermit',
    '头狼': 'wolf', '野狼帮好手': 'bandit', '火岁萤虫': 'beast4low',
    '万灵血龙': 'beast4big', '冰凤': 'bingfeng', '木魁': 'woodling',
    '阴天虎': 'yecha', '阴天鹿': 'yecha', '阴天熊': 'yecha', '阴天猿': 'yecha',
    '妖族先锋': 'yecha', '古剑门剑修': 'disciple', '突兀人仙师': 'zhishi',
    '叶家元婴': 'zhishi', '秦氏姐妹': 'nvxiu', '严夫人': 'nvxiu',
    '鹄骨夫人': 'nvxiu',
    // 两处是同一人的戏称：厉飞雨与韩立自己
    '杀人放火厉飞雨': 'lifeiyu', '救苦救难韩天尊': 'hanli'
  };
  let faceWho = null;   // 当前头像对应的人，切皮时要按新皮肤重画
  function drawFace(who) {
    faceWho = who || null;
    const spr = faceWho ? Sprites[NPC_FACE[faceWho]] : null;
    if (!elDialogFace || !elFaceCv || !elDialogBox) return;
    if (!spr) { elDialogBox.classList.remove('has-face'); return; }
    elDialogBox.classList.add('has-face');
    // 精灵有 12 宽也有 14 宽，canvas 尺寸跟着它走（CSS 只管放大，不管比例）
    if (elFaceCv.width !== spr.width || elFaceCv.height !== spr.height) {
      elFaceCv.width = spr.width; elFaceCv.height = spr.height;
    }
    const g = elFaceCv.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, elFaceCv.width, elFaceCv.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(spr, 0, 0);
  }
  const elDialogText = document.getElementById('dialogText');
  const elLevelup = document.getElementById('levelup');
  const elCards = document.getElementById('cards');
  const elPause = document.getElementById('pause');
  // 进阶面板
  const elBreak = document.getElementById('break');
  const elBreakBody = document.getElementById('breakBody');
  const elBreakGo = document.getElementById('breakGo');
  const elBreakLater = document.getElementById('breakLater');
  if (elBreakGo) elBreakGo.addEventListener('click', () => doBreakNow());
  if (elBreakLater) elBreakLater.addEventListener('click', () => { closeBreak(); if (G.state === 'play') last = performance.now(); });
  // 进阶道具行：点一下看「去哪取」（依原著）
  if (elBreakBody) {
    elBreakBody.addEventListener('click', (e) => {
      const row = e.target.closest && e.target.closest('.brk-row.click');
      if (row && row.getAttribute('data-item')) {
        e.stopPropagation();
        showItemHint(row.getAttribute('data-item'), row);
        return;
      }
      hideItemTip();
    });
    elBreakBody.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = e.target.closest && e.target.closest('.brk-row.click');
      if (row && row.getAttribute('data-item')) {
        e.preventDefault();
        showItemHint(row.getAttribute('data-item'), row);
      }
    });
  }
  const elPauseLeaveCoop = document.getElementById('pauseLeaveCoop');
  const elGameover = document.getElementById('gameover');
  const elGoTime = document.getElementById('goTime');
  const elGoKills = document.getElementById('goKills');
  const elGoLevel = document.getElementById('goLevel');
  const elGoToll = document.getElementById('goToll');
  const elVictory = document.getElementById('victory');
  const elVictoryTitle = document.getElementById('victoryTitle');
  const elVictoryDesc = document.getElementById('victoryDesc');
  const elVictoryStats = document.getElementById('vStats');
  const elVTime = document.getElementById('vTime');
  const elVKills = document.getElementById('vKills');
  const elVLevel = document.getElementById('vLevel');
  const elBest = document.getElementById('best');
  const elBag = document.getElementById('bag');
  const elItemToast = document.getElementById('itemToast');
  const elVictoryLoot = document.getElementById('victoryLoot');
  const elVictoryNext = document.getElementById('victoryNext');
  const elTitleBag = document.getElementById('titleBag');
  const elRebirth = document.getElementById('rebirth');
  const elRebirthText = document.getElementById('rebirthText');
  const elAutoSaveChk = document.getElementById('autoSaveChk');
  const elAutoFightChk = document.getElementById('autoFightChk');   // 大衍开关（暂停面板）
  const elAutoFightRow = document.getElementById('autoFightRow');
  const elBossArt = document.getElementById('bossArt');   // 鬼谷水墨 · 异兽卷轴插画层
  const elBossSeal = document.getElementById('bossSeal'); // 鬼谷水墨 · boss 盖印
  const elManualSaveChk = document.getElementById('manualSaveChk');
  const elSaveNowBtn = document.getElementById('saveNowBtn');
  const elRefineBtn = document.getElementById('refineBtn');
  const elSaveHint = document.getElementById('saveHint');
  const elShakeChk = document.getElementById('shakeChk');
  const elSaveIO = document.getElementById('saveIO');
  const elSaveIOText = document.getElementById('saveIOText');
  const elSaveIOHint = document.getElementById('saveIOHint');
  const elSaveIOBtn = document.getElementById('saveIOBtn');
  const elWorldmap = document.getElementById('worldmap');
  const elWmList = document.getElementById('wmList');
  const elWmCodex = document.getElementById('wmCodex');
  const elWanling = document.getElementById('wanling');
  const elWanlingList = document.getElementById('wanlingList');
  const elWlCollected = document.getElementById('wlCollected');
  const elWlRealm = document.getElementById('wlRealm');
  const elWanlingClose = document.getElementById('wanlingClose');
  const elJournal = document.getElementById('journal');
  const elJnList = document.getElementById('jnList');
  const elJnCount = document.getElementById('jnCount');
  const elJnVols = document.getElementById('jnVols');
  const elJnClose = document.getElementById('jnClose');
  const elWmJournal = document.getElementById('wmJournal');
  const elWmStones = document.getElementById('wmStones');
  const elWmRealm = document.getElementById('wmRealm');
  const elWmBag = document.getElementById('wmBag');
  const elShop = document.getElementById('shop');
  const elShopList = document.getElementById('shopList');
  const elShopTitle = document.getElementById('shopTitle');
  const elShopSub = document.getElementById('shopSub');
  const elShopStones = document.getElementById('shopStones');
  const elShopBag = document.getElementById('shopBag');
  const elShopBuyTab = document.getElementById('shopBuyTab');
  const elShopSellTab = document.getElementById('shopSellTab');
  const elShopCats = document.getElementById('shopCats');
  const elEncBtn = document.getElementById('encBtn');
  const elDifficulty = document.getElementById('difficulty');
  const elDiffList = document.getElementById('diffList');
  const elPf = document.getElementById('prefight');
  const elPfName = document.getElementById('pfName');
  const elPfSub = document.getElementById('pfSub');
  const elPfSlots = document.getElementById('pfSlots');
  const elPfRealm = document.getElementById('pfRealm');
  const elPfBody = document.getElementById('pfBody');
  const elDiffMapName = document.getElementById('diffMapName');
  const elDiffMapSub = document.getElementById('diffMapSub');
  const elSweep = document.getElementById('sweep');
  const elSweepTitle = document.getElementById('sweepTitle');
  const elSweepDesc = document.getElementById('sweepDesc');
  const elSweepLoot = document.getElementById('sweepLoot');
  const elCave = document.getElementById('cave');
  const elCaveName = document.getElementById('caveName');
  const elCaveDesc = document.getElementById('caveDesc');
  const elCavePos = document.getElementById('cavePos');
  const elCaveStones = document.getElementById('caveStones');
  const elCaveRealm = document.getElementById('caveRealm');
  const elCaveBag = document.getElementById('caveBag');
  const elCaveTabs = document.getElementById('caveTabs');
  const elCaveBody = document.getElementById('caveBody');

  // ---------- 流程 ----------
  // 道陨的代价（Jerry 定）：灵石折半 —— 烧了就烧了，永不见还；
  // 道具也折半 —— 但随机掉的这一半记在账上，把这张图再打穿一次就能原物取回。
  // 逻辑分开写在两个函数里，是因为"灵石不退"和"道具可赎"本来就是两条不同的规则。
  const DEATH_STONE_K = 0.5, DEATH_ITEM_K = 0.5;
  function deathToll() {
    const mapId = G.mapId || save.mapId || 'qixuan';
    const out = { stones: 0, items: 0, kinds: 0 };
    // ① 灵石：折半上缴，记进 stoneBurned 只用于展示，绝不回补
    const st = Math.round(save.stones || 0);
    out.stones = Math.floor(st * DEATH_STONE_K);
    if (out.stones > 0) {
      save.stones = st - out.stones;
      save.stoneBurned = (save.stoneBurned || 0) + out.stones;
    }
    // ② 道具：随机抽走储物袋总量的一半（穿在装备槽上的四件不动 —— 身上的东西夺不走）
    //    护体法宝（slot:'guard'）整类都不抽：它们是弹反的唯一载体，且 unique（卖不得、拆不得），
    //    一旦被抽进 deathLost 而这张图再没打穿，弹反就永久哑了 —— 那不是「代价」，是坏档。
    const inv = save.inventory || {};
    const equipped = {};
    for (const k in (save.equip || {})) { const v = save.equip[k]; if (v) equipped[v] = 1; }
    const isGuard = (id) => { const it = Items.get(id); return !!(it && it.slot === 'guard'); };
    const ids = Object.keys(inv).filter(id => (inv[id] || 0) > 0 && !equipped[id] && !isGuard(id));
    let total = 0;
    for (const id of ids) total += inv[id];
    let target = Math.floor(total * DEATH_ITEM_K);
    if (target > 0) {
      for (let i = ids.length - 1; i > 0; i--) {   // 洗牌：掉哪几味是随机的，不是固定扣
        const j = (Math.random() * (i + 1)) | 0;
        const t = ids[i]; ids[i] = ids[j]; ids[j] = t;
      }
      const lost = {};
      for (const id of ids) {
        if (target <= 0) break;
        const take = Math.min(inv[id], target);
        if (take <= 0) continue;
        inv[id] -= take; target -= take;
        lost[id] = (lost[id] || 0) + take;
        out.items += take; out.kinds++;
      }
      // 同一张图死过多次：失落之物累加，别互相覆盖（覆盖等于白丢前一次的）
      save.deathLost = save.deathLost || {};
      const prev = save.deathLost[mapId] || { items: {} };
      for (const id in lost) prev.items[id] = (prev.items[id] || 0) + lost[id];
      prev.t = Date.now();
      save.deathLost[mapId] = prev;
    }
    writeSave();
    return out;
  }
  // 再战通关：把这张图上一次道陨掉的道具原数还回来。灵石不在此列。
  function reclaimLost(mapId) {
    const dl = save.deathLost;
    if (!dl || !dl[mapId]) return null;
    const rec = dl[mapId];
    let n = 0, kinds = 0;
    for (const id in (rec.items || {})) {
      const c = rec.items[id] | 0;
      if (c <= 0) continue;
      save.inventory[id] = (save.inventory[id] || 0) + c;
      n += c; kinds++;
    }
    delete dl[mapId];
    return n > 0 ? { items: n, kinds: kinds } : null;
  }
  function gameOver() {
    if (G.state === 'gameover') return;
    G.state = 'gameover';
    // 双人联机：任一方倒下 = 共享败北，通知对方也结束
    if (G.coopRole && window.Coop && !G._endSent) { G._endSent = true; window.Coop.sendEnd('lose'); }
    syncCultivate();
    if (G.time > save.best.time) save.best.time = G.time;
    if (G.kills > save.best.kills) save.best.kills = G.kills;
    if ((save.cultivate.level || 1) > (save.best.level || 1)) save.best.level = (save.cultivate.level || 1);
    writeSave();
    Sfx.lose();
    elGoTime.textContent = fmtTime(G.time); elGoKills.textContent = G.kills; elGoLevel.textContent = curRealmLabel();
    // 道陨的代价：灵石折半（永退不回）＋ 道具折半（再战通关可取回）
    const toll = deathToll();
    if (elGoToll) {
      const stoneTxt = toll.stones > 0 ? ('灵石 <b>' + toll.stones + '</b> 已散于天地，追不回来') : '袋中无灵石可失';
      const itemTxt = toll.items > 0
        ? ('失落道具 <b>' + toll.items + '</b> 件（' + toll.kinds + ' 味）· 再战此图打穿，原物奉还')
        : '袋中无道具可失';
      elGoToll.innerHTML = '<span class="toll-h">道陨代价</span>' + stoneTxt + '<br>' + itemTxt;
    }
    elGameover.style.display = 'flex'; refreshTitle();
  }
  function doPause() {
    if (G.state !== 'play') return;
    G.state = 'pause'; elPause.style.display = 'flex';
    // 快捷栏压在对话层之上（战斗中要一直点得到），暂停时先收起来，别浮在菜单上
    if (elQuick) elQuick.classList.remove('on');
    if (elParryBtn) elParryBtn.classList.remove('on');   // 弹反键同理（独立元素，得单独收）
    // 联机时才给「离开房间」的出口，单人时别占位置
    if (elPauseLeaveCoop) elPauseLeaveCoop.style.display = (window.Net && window.Net.self()) ? '' : 'none';
    // 面板打开时读一次墙钟就够，不必每帧算；「再按一次」的授权不跨次复用
    syncSaveHint();
    resetRestartArm();
    syncFullBtns();
    // 大衍开关：只在能自动战斗的图上给这一行，打开时勾上当前状态
    if (elAutoFightRow) elAutoFightRow.style.display = autoBtnAllowed() ? '' : 'none';
    if (elAutoFightChk) elAutoFightChk.checked = !!G.autoOn;
    if (elRefineBtn) elRefineBtn.textContent = '灵石祭炼 · ' + Math.round(save.stones || 0);
    // 联机：我暂停 → 对方也一起停下（双方好说话）
    if (window.Coop) window.Coop.sendPause(true);
  }
  function doResume() {
    elPause.style.display = 'none'; G.state = 'play'; last = performance.now();
    renderQuickBar(); applyParryBtnPos();
    if (window.Coop) window.Coop.sendPause(false);
  }
  // 联机：对方暂停 / 恢复 → 本地跟着停 / 继续（不回环广播，避免互相触发）
  function coopApplyPause(on) {
    if (on) {
      if (G.state === 'play' || G.state === 'down') {
        G.state = 'pause'; elPause.style.display = 'flex';
        if (elPauseLeaveCoop) elPauseLeaveCoop.style.display = (window.Net && window.Net.self()) ? '' : 'none';
      }
    } else {
      if (G.state === 'pause') { elPause.style.display = 'none'; G.state = 'play'; last = performance.now(); }
    }
  }
  function syncMute() { const t = Sfx.muted ? '🔇 音效：关' : '🔊 音效：开'; document.getElementById('muteTitle').textContent = t; document.getElementById('mutePause').textContent = t; }

  // 失败重来：跳过剧情、保留本局顿悟的一半、煞气进度留一半。
  // 原来的「重试此图」= 从剧情第一句重新读，再从头攒煞气，最快也要一分钟才回到刚才那一刀，
  // 代价全是「等待」而不是「难度」—— 玩家感受不到惩罚，只感到被浪费。
  // 现在失败变成「有进度的重试」：白打的那半局不算全白，但也不是满血复活。
  function retryMap() {
    const keep = G.insight && G.insight.skills ? JSON.parse(JSON.stringify(G.insight.skills)) : null;
    const keepSha = G.sha ? { v: G.sha.v || 0, done: G.sha.done || 0 } : null;
    const id = G.mapId || save.mapId || 'qixuan';
    const d = G.diff ? G.diff.id : (save.lastDiff || 'easy');
    elGameover.style.display = 'none';
    save.deaths = (save.deaths || 0) + 1;
    startMap(id, d);
    // startMap 已经把本局顿悟清干净了，这里回填一半
    if (keep) {
      const half = {};
      for (const k in keep) {
        const m = keep[k] || {}, o = {};
        for (const kk in m) o[kk] = m[kk] * 0.5;
        half[k] = o;
      }
      G.insight = { skills: half, n: 0, refine: 0 };
    }
    if (keepSha) { G.sha.done = Math.floor(keepSha.done / 2); G.sha.v = keepSha.v * 0.5; }
    // 剧情不再重放：读过一遍的人不需要再读
    let n = 0;
    const hop = () => {
      if (G.state === 'dialog') { let g = 0; while (G.state === 'dialog' && !G.dialogIsChoice && g++ < 80) advanceDialog(); }
      if (++n < 40 && G.state !== 'play') requestAnimationFrame(hop);
    };
    requestAnimationFrame(hop);
    banner('再战 · 前番顿悟留了一半');
    Sfx.buff();
  }

  document.getElementById('startBtn').addEventListener('click', openWorldMap);
  document.getElementById('goRetry').addEventListener('click', retryMap);
  document.getElementById('goBack').addEventListener('click', openWorldMap);
  document.getElementById('vRetry').addEventListener('click', () => startMap(G.mapId || save.mapId || 'qixuan'));
  document.getElementById('vBack').addEventListener('click', openWorldMap);
  document.getElementById('resumeBtn').addEventListener('click', doResume);
  // 弹反键位置：暂停菜单里进去拖，松手即存档；「恢复默认」回到 CSS 默认位（右侧 1/2 格下方）
  const elParryPosEdit = document.getElementById('parryPosEdit');
  const elParryPosReset = document.getElementById('parryPosReset');
  const elParryDragDone = document.getElementById('parryDragDone');
  if (elParryPosEdit) elParryPosEdit.addEventListener('click', () => openParryPosEdit());
  if (elParryPosReset) elParryPosReset.addEventListener('click', () => {
    save.parryPos = null; writeSave(); applyParryBtnPos();
    banner('弹反键已回默认位置'); haptic(12);
  });
  if (elParryDragDone) elParryDragDone.addEventListener('click', () => closeParryPosEdit());
  bindParryDrag();
  applyParryBtnPos();
  window.addEventListener('resize', () => applyParryBtnPos());
  // —— 重新开始：两段式确认 ——
  // 它紧挨在「继续」下面（320 宽实测纵向只隔 3px），而内部 startMap → resetRun
  // 会清掉本局拾取 / 连斩 / 战利品，一键下去没有后悔路。与「放生灵宠」同一套窗口语义：
  // ARM 窗口内再按一次才执行，超时自动撤回。
  const RESTART_ARM_MS = 3000;
  let _restartArmAt = 0;
  const elRestartBtn = document.getElementById('restartBtn');
  const RESTART_LABEL = elRestartBtn ? elRestartBtn.textContent : '重新开始';
  function resetRestartArm() {
    if (!elRestartBtn) return;
    _restartArmAt = 0;
    elRestartBtn.textContent = RESTART_LABEL;
    elRestartBtn.classList.remove('danger');
    clearTimeout(elRestartBtn._armT);
  }
  if (elRestartBtn) elRestartBtn.addEventListener('click', () => {
    const now = Date.now();
    if (!_restartArmAt || now - _restartArmAt > RESTART_ARM_MS) {
      _restartArmAt = now;
      elRestartBtn.textContent = '再按一次 · 本局作废';
      elRestartBtn.classList.add('danger');
      Sfx.warn();
      clearTimeout(elRestartBtn._armT);
      elRestartBtn._armT = setTimeout(() => {
        if (Date.now() - _restartArmAt >= RESTART_ARM_MS - 100) resetRestartArm();
      }, RESTART_ARM_MS);
      return;
    }
    resetRestartArm();
    startMap(G.mapId || save.mapId || 'qixuan');
  });
  document.getElementById('pauseBack').addEventListener('click', () => { elPause.style.display = 'none'; openWorldMap(); });
  document.getElementById('wmClose').addEventListener('click', () => { hideAllOverlays(); G.state = 'title'; elTitle.style.display = 'flex'; refreshTitle(); });
  if (elWmCodex) elWmCodex.addEventListener('click', openWanling);
  if (elWanlingClose) elWanlingClose.addEventListener('click', openWorldMap);
  if (elWmJournal) elWmJournal.addEventListener('click', openJournal);
  // 三界舆图：纯展示层。打开的是「一张长卷」，底层修行图不消失 —— 合卷即回，不用重画一次列表。
  const elWmAtlas = document.getElementById('wmAtlas');
  if (elWmAtlas) elWmAtlas.addEventListener('click', function () {
    if (!window.Atlas || !window.Atlas.open) { notify('舆图未载入'); return; }
    window.Atlas.open({
      cleared: save.cleared || [], unlocked: save.unlocked || [],
      mapId: save.mapId || '', skin: save.skin || 'jin', level: save.cultivate.level || 1
    });
  });
  if (elJnClose) elJnClose.addEventListener('click', openWorldMap);
  // 札记：点条目展开。正文是展开那一刻才拼的 —— 171 张图的考据一次性写进 DOM 太重，
  // 而且绝大多数条目玩家不会翻。
  const fillJnBody = (row) => {
    if (!row) return;
    const body = row.querySelector('.jn-body');
    if (!body) return;
    const m = MAPS.find(x => x.id === row.getAttribute('data-jn'));
    if (!m) return;
    if (jnCodex(m.id)) { body.innerHTML = jnBodyHtml(m); return; }
    if (jnState(m.id) === 'locked') { body.innerHTML = ''; return; }
    body.innerHTML = '<p class="jn-blank">翻书中……</p>';
    ensureJournal(() => { if (body) body.innerHTML = jnBodyHtml(m); });
  };
  if (elJnList) elJnList.addEventListener('click', (ev) => {
    const hd = ev.target.closest ? ev.target.closest('.jn-hd') : null;
    if (!hd) return;
    const row = hd.parentNode;
    if (!row || row.classList.contains('locked')) { notify('未至其地，无字可记'); return; }
    const open = row.classList.toggle('open');
    if (open) fillJnBody(row);
  });
  document.getElementById('shopClose').addEventListener('click', () => {
    const m = G.map;
    hideAllOverlays();
    if (m && m.type === 'market') { finishMap(m); }
    else openWorldMap();
  });
  // 际遇按钮（坊市 #encBtn / 洞府 data-enc）统一走代理
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('#encBtn, [data-enc]');
    if (!t) return;
    const id = t.getAttribute('data-enc');
    if (!id) return;
    const def = (window.ENCOUNTERS || []).find(e => e.id === id);
    if (def) menuEncounter(def);
  });
  // 灵石祭炼：点 HUD 上的灵石就能当场花钱变强（每局次数越多越贵）
  if (elStones) {
    elStones.style.cursor = 'pointer';
    elStones.addEventListener('click', () => {
      if (G.state !== 'play') return;
      openRefine();
    });
  }
  elDialog.addEventListener('click', () => { if (G.state === 'dialog') advanceDialog(); });
  elPauseBtn.addEventListener('click', () => { if (G.state === 'play') doPause(); });
  // 灵石祭炼：顶栏的灵石数字撤掉之后，入口收进暂停面板（先回到 play，showCards 才有落脚处）
  if (elRefineBtn) elRefineBtn.addEventListener('click', () => {
    if (G.state !== 'pause') return;
    doResume();
    openRefine();
  });
  // 自动战斗：战斗画面已不再挂按钮，开关统一走暂停面板（#autoFightChk）。
  // 这段保留成可选绑定 —— 旧包裹 / 截图脚本若还插了 #autoBtn，行为照旧。
  if (elAutoBtn) {
    elAutoBtn.addEventListener('click', () => {
      if (elAutoBtn.style.display === 'none') return;
      setAuto(!G.autoOn);
    });
  }
  // 联机：暂停菜单里给个「离开联机房间」，不用回标题就能断开（没连上时自动隐藏）
  if (elPauseLeaveCoop) {
    elPauseLeaveCoop.style.display = 'none';
    elPauseLeaveCoop.addEventListener('click', () => {
      if (window.Net) window.Net.leave();
      elPauseLeaveCoop.style.display = 'none';
    });
  }
  document.getElementById('muteTitle').addEventListener('click', () => { Sfx.toggle(); syncMute(); });
  document.getElementById('mutePause').addEventListener('click', () => { Sfx.toggle(); syncMute(); });
  // ---------- 外观皮肤：鎏金古卷 / 鬼谷水墨（存档记忆） ----------
  function applySkin(skin) {
    save.skin = (skin === 'guigu') ? 'guigu' : 'jin';
    FX_INK.on = (save.skin === 'guigu');   // 特效画笔墨化，与皮同步切换
    window.SKIN_INK = (save.skin === 'guigu');   // 精灵换墨版（sprites.js 的 Proxy 认这个开关）
    pxCache = null;                          // 视差层随皮重建（两皮各自一套）
    try { if (document.body) document.body.dataset.skin = save.skin; } catch (e) {}   // smoke 的 DOM 垫片没有 dataset
    const jin = document.getElementById('skinJin'), gg = document.getElementById('skinGuigu');
    if (jin) jin.classList.toggle('on', save.skin !== 'guigu');
    if (gg) gg.classList.toggle('on', save.skin === 'guigu');
    // 战斗中换皮：场地底纹按新皮肤重铺（滤镜/覆层由 CSS data-skin 自动接管）
    if (typeof buildGrass === 'function' && grassPat) buildGrass(buildGrass._bg);
    // 头像也要重画：Sprites 的 Proxy 已切到墨版/原版，但画进 canvas 的那一份还是旧像素，
    // 不重画就会「界面翻成纸了，头像还是彩色的」
    try { if (faceWho) drawFace(faceWho); } catch (e) {}
    writeSave();
  }
  const elSkinJin = document.getElementById('skinJin'), elSkinGuigu = document.getElementById('skinGuigu');
  if (elSkinJin) elSkinJin.addEventListener('click', () => { if (save.skin !== 'jin') { applySkin('jin'); Sfx.gem(); } });
  if (elSkinGuigu) elSkinGuigu.addEventListener('click', () => { if (save.skin !== 'guigu') { applySkin('guigu'); Sfx.gem(); } });
  applySkin(save.skin);   // 读档后按存档落皮（也覆盖老存档缺字段的情况）
  // 转世重修：先算出本次能炼出的余荫给玩家看，再确认
  function fmtRebirthVal(k, v) {
    if (k === 'maxhp') return '+' + Math.round(v);
    if (k === 'crit' || k === 'armor' || k === 'xpMul') return '+' + Math.round(v * 100) + '%';
    if (k === 'regen') return '+' + v.toFixed(1);
    return '+' + v.toFixed(2);
  }
  function openRebirth() {
    const p = rebirthPreview();
    const names = { maxhp: '生命', dmg: '伤害', atkSpd: '攻速', spd: '移速', regen: '回血', crit: '重击', armor: '减伤', pickup: '拾取', xpMul: '修为' };
    const bits = [];
    for (const k of REBIRTH_KEYS) {
      const v = (p.add[k] || 0) / REBIRTH_DIV;
      if (v > 1e-9) bits.push(names[k] + ' ' + fmtRebirthVal(k, v));
    }
    const lines = [];
    lines.push('本次可炼余荫（超出凡胎属性 × 1/81）：');
    lines.push(bits.length ? bits.join('　') : '（本世尚无超出凡胎的属性）');
    if (REBIRTH.cycles > 0) lines.push('累计余荫：已转 ' + REBIRTH.cycles + ' 世，已入属性面板');
    lines.push('功法、法器、灵石、洞府等，一律清零，从头再来');
    elRebirthText.innerHTML = lines.join('<br>');
    elRebirth.style.display = 'flex';
  }
  document.getElementById('rebirthBtn').addEventListener('click', openRebirth);
  document.getElementById('rebirthYes').addEventListener('click', () => { elRebirth.style.display = 'none'; doRebirth(); });
  document.getElementById('rebirthNo').addEventListener('click', () => { elRebirth.style.display = 'none'; });
  const fswBtn1 = document.getElementById('fullTitle');
  const fswBtn2 = document.getElementById('fullPause');
  if (fswBtn1) fswBtn1.addEventListener('click', toggleFullscreen);
  if (fswBtn2) fswBtn2.addEventListener('click', toggleFullscreen);
  // 全屏是「有状态」的按钮：进去以后仍写着「全屏」，玩家会以为没生效又点一次（= 退出）。
  // 两处入口各写一遍文案，不走 innerHTML，避免把按钮里别的东西冲掉。
  function syncFullBtns() {
    const on = !!(fsElement() || document.body.classList.contains('immersive'));
    const t = on ? '⛶ 退出全屏' : '⛶ 全屏';
    if (fswBtn1) fswBtn1.textContent = t;
    if (fswBtn2) fswBtn2.textContent = t;
  }
  syncFullBtns();

  if (elWmNext) elWmNext.addEventListener('click', () => {
    const id = elWmNext.getAttribute('data-goto'); if (!id) return;
    goMapFromList(id);
  });
  if (elWmList) elWmList.addEventListener('click', e => {
    // 「详」章：展开 / 收起这张卡的详情（不改变进入逻辑 —— 点卡片其余位置照旧直接进）
    const inf = e.target.closest('[data-info]');
    if (inf) {
      e.stopPropagation();
      const iid = inf.getAttribute('data-info');
      G.wmOpen = G.wmOpen || {};
      G.wmOpen[iid] = !G.wmOpen[iid];
      renderWorldMap();
      return;
    }
    // 叠牌的展开 / 收起
    const tog = e.target.closest('[data-decktog]');
    if (tog) {
      const tid = tog.getAttribute('data-decktog');
      G.wmDeck = G.wmDeck || {};
      G.wmDeck[tid] = !G.wmDeck[tid];
      renderWorldMap();
      return;
    }
    const card = e.target.closest('.mapcard');
    if (!card) return;
    const id = card.getAttribute('data-map');
    const m = MAPS.find(x => x.id === id);
    if (!m) return;
    if (save.unlocked.indexOf(id) < 0) { notify('前图未了，此路不通'); Sfx.warn(); return; }
    // 卡片后面挂着支线牌（主线或已解锁支线下挂的都算）：先展开，展开之后点它才是进去
    {
      const deckSides = MAPS.filter(x => x.side && save.unlocked.indexOf(x.id) >= 0 && sideTriggerOf(x) === id);
      if (deckSides.length && !(G.wmDeck && G.wmDeck[id])) {
        G.wmDeck = G.wmDeck || {};
        G.wmDeck[id] = true;
        G.wmOpen = G.wmOpen || {};
        G.wmOpen[id] = true;   // 顺手把这张卡也展开，读到它自己的详情
        renderWorldMap();
        return;
      }
    }
    // 已成洞府：进去整备，而不是再走一遍剧情
    if (m.cave && save.caves.indexOf(m.cave) >= 0) { openCave(m.cave); return; }
    // 战斗图：先择难度
    if (m.type === 'combat' || m.type === 'boss') { openDiffPick(id); return; }
    startMap(id);
  });  if (elDiffList) elDiffList.addEventListener('click', e => {
    // 扫荡按钮：先接住，别让它冒到 diffcard 上变成「入山」
    const sw = e.target.closest('[data-sweep]');
    if (sw) {
      e.stopPropagation();
      const id = G.diffPick;
      if (id) sweepMap(id, sw.getAttribute('data-sweep'));
      return;
    }
    const c = e.target.closest('.diffcard');
    if (!c) return;
    const d = c.getAttribute('data-diff');
    const id = G.diffPick;
    if (!id) return;
    beginMap(id, d);
  });
  // 扫荡结果面板：收下，回到难度面板（还想再扫一趟就再点一次）
  if (elSweep) elSweep.addEventListener('click', e => {
    if (e.target.closest('#sweepBack') || e.target === elSweep) {
      elSweep.style.display = 'none';
      // 只有「从难度面板点扫荡进来」的（state=sweep）收下之后才回难度面板。
      // 首页/世界图状态下误点到，就只是关掉 —— 以前这里无条件 state='diff' + 弹难度框，
      // 首屏又漏隐藏 #sweep，于是「进首页先看到扫荡、点一下就蹦出难度选择」。
      if (G.state === 'sweep') {
        G.state = 'diff';
        renderDiffPick();
        if (elDifficulty) elDifficulty.style.display = 'flex';
      }
    }
  });
  if (elPfBody) elPfBody.addEventListener('click', e => {
    // 点档名：展开 / 收起这一档
    const hd = e.target.closest('.pf-tier-hd');
    if (hd) {
      const box = hd.closest('[data-pftier]');
      const tid = box ? box.getAttribute('data-pftier') : null;
      if (tid) { G.pfExp = G.pfExp || {}; G.pfExp[tid] = !G.pfExp[tid]; renderPreFight(); }
      return;
    }
    const b = e.target.closest('button[data-pfskill]');
    if (!b) return;
    const sid = b.getAttribute('data-pfskill');
    if (equippedOf().indexOf(sid) >= 0) unequipSkill(sid); else equipSkill(sid);
    renderPreFight();
  });
  if (document.getElementById('pfGo')) document.getElementById('pfGo').addEventListener('click', () => {
    const pend = G.pf;
    save.pfLast = equippedOf().slice();   // 记住，下一张战斗图照此先运起（只记进攻型，被动常驻不入账）
    writeSave();
    const id = pend ? pend.id : null, d = pend ? pend.diff : null;
    G.pf = null;
    if (id) startMap(id, d);
  });
  if (document.getElementById('pfClose')) document.getElementById('pfClose').addEventListener('click', openWorldMap);
  if (document.getElementById('diffClose')) document.getElementById('diffClose').addEventListener('click', openWorldMap);
  if (document.getElementById('caveClose')) document.getElementById('caveClose').addEventListener('click', openWorldMap);
  if (document.getElementById('caveStory')) document.getElementById('caveStory').addEventListener('click', () => {
    const c = CAVES[G.caveId]; if (!c) return;
    // 剧场入口：这张洞府已接入剧情动画时，「重温此段」直接重播过场。
    // 老存档也能看 —— 不依赖 save.seen，不改账本，不重进地图，不弹难度面板。
    const csId = CUTSCENE_CAVE[c.from];
    if (csId && MAP_STORIES[csId] && replayStoryLive(csId)) return;
    if (csId && window.Cutscene && window.Cutscene.available() && MAP_STORIES[csId]) {
      window.Cutscene.replay(csId);
      return;
    }
    // 重温不能替玩家定难度：一律先弹难度面板，让人自己挑（以前直接按凡境进）
    openDiffPick(c.from);
  });
  if (elCaveTabs) elCaveTabs.addEventListener('click', e => {
    const b = e.target.closest('button[data-ctab]');
    if (!b) return;
    G.caveTab = b.getAttribute('data-ctab');
    renderCave();
  });
  if (elCaveBody) elCaveBody.addEventListener('click', e => {
    // 点到可点物件外的任何地方，先收「去哪取」提示卡（点物件时下面会重新弹）
    if (!e.target.closest('.brk-row.click') && !e.target.closest('.mat.clk')) hideItemTip();
    // 分组折叠：手风琴。点开一组，同页签其它组自动收起；
    // 再点同一组则收起（全收起来，只看目录）。
    // 这里直接切 class，不走 renderCave()：
    // 重绘会让滚动位置回到顶部 —— 在长列表里点靠下的组，等于白点。
    const fh = e.target.closest('button[data-fold-key]');
    if (fh) {
      const tab = fh.getAttribute('data-fold-tab') || G.caveTab;
      const key = fh.getAttribute('data-fold-key');
      if (!G.caveFold) G.caveFold = {};
      const willClose = (G.caveFold[tab] === key);
      G.caveFold[tab] = willClose ? '' : key;
      const mine = fh.closest('.fold');
      // 锚定组头：展开/收起会改变上方内容高度，不补偿的话点下去那行会跳走。
      // 先记下它在屏幕上的位置，切完类再把它挪回原处。
      const st0 = elCaveBody.scrollTop;
      const y0 = fh.getBoundingClientRect().top;
      for (const f of elCaveBody.querySelectorAll('.fold')) {
        f.classList.toggle('open', !willClose && f === mine);
      }
      // 折叠把内容高度一下子改掉，浏览器会顺手把滚动条推到新底部（滚动锚定 /
      // 按钮归位）。先拉回点击前的位置，y0 与 y1 才是同一基准；
      // 否则补偿量里混进浏览器自己的那次滚动，组头照样从手指底下跑掉。
      elCaveBody.scrollTop = st0;
      // flex 容器展开/收起后往往要两遍布局才稳定：读一次位置补一次，最多三轮。
      // 被 scrollTop 上下限钳住时（内容比视口还短）自动停手，不空转。
      for (let i = 0; i < 3; i++) {
        const d = fh.getBoundingClientRect().top - y0;
        if (Math.abs(d) < 1) break;
        const before = elCaveBody.scrollTop;
        elCaveBody.scrollTop += d;
        if (Math.abs(elCaveBody.scrollTop - before) < 0.5) break;
      }
      return;
    }
    // 剧情回顾：点「回看」只播过场（跨全部地图，含没有洞府的图），不重进地图不记账
    const csBtn = e.target.closest('button[data-story]');
    if (csBtn) {
      const id = csBtn.getAttribute('data-story');
      if ((window.MAP_STORIES[id] || []).length && replayStoryLive(id)) return;
      if (window.Cutscene && (window.MAP_STORIES[id] || []).length) window.Cutscene.replay(id);
      else notify('这段过场尚未录入');
      return;
    }
    // 按钮必须排在整行之前判：
    // 装备行的「拆」是嵌在 data-equip 那一行里头的 <button>，
    // 若先 closest('[data-equip]')，点「拆」会被整行抢走 —— 表现为「点拆却佩上了」。
    const dc = e.target.closest('button[data-decomp]');
    if (dc) { decomposeItem(dc.getAttribute('data-decomp')); return; }
    const da = e.target.closest('button[data-decompall]');
    if (da) { decomposeItem(da.getAttribute('data-decompall'), true); return; }
    const cr = e.target.closest('button[data-craft]');
    if (cr) {
      const rid = cr.getAttribute('data-craft');
      const rr = Recipes.get(rid);
      // 炼丹单炉冷却：原著「一个时辰」，游戏化约 2 分钟。只拦界面点击，
      // 不进 craftRecipe（调试口/闸门同步连开不受影响）。炼器/制符不设炉火冷却。
      if (rr && rr.kind === 'alchemy' && craftOnCool()) {
        notify('丹炉火未歇 · 再等 ' + Math.ceil(craftCoolLeft() / 1000) + ' 秒');
        Sfx.warn(); return;
      }
      craftRecipe(rid);
      if (rr && rr.kind === 'alchemy') { startCraftCool(); tickCraftCool(); }
      return;
    }
    // 炼丹/炼器/制符：点料名看「去哪取」（不挂问号，点字就出）
    const mt = e.target.closest('.mat.clk[data-mat]');
    if (mt) { showItemHint(mt.getAttribute('data-mat'), mt); return; }
    const rs = e.target.closest('button[data-rest]');
    if (rs) { doRest(parseInt(rs.getAttribute('data-rest'), 10) || 1); return; }
    // 药圃：按地块采收（百药园两块地、小寰岛、落云宗、芥子空间各自独立）
    const pg = e.target.closest('button[data-pickg]');
    if (pg) {
      const parts = String(pg.getAttribute('data-pickg')).split('|');
      pickGarden(CAVES[parts[0]], parts[1]);
      return;
    }
    // 掌天瓶：给这一畦滴一滴绿液，把百年催成千年（经营闭环的第一环）
    const dg = e.target.closest('button[data-dropg]');
    if (dg) {
      const parts = String(dg.getAttribute('data-dropg')).split('|');
      dropGreen(parts[0], parts[1]);
      return;
    }
    // 整行类只认点在行体上的点击，行内按钮一律不穿透（第二道防线，防以后新增按钮再踩同一个坑）
    const eq = e.target.closest('[data-equip]');
    if (eq && !e.target.closest('button')) { equipGear(eq.getAttribute('data-equip')); return; }
    const sl = e.target.closest('[data-slot]');
    if (sl && !e.target.closest('button')) { unequipSlot(sl.getAttribute('data-slot')); return; }
    // 战斗快捷栏的装配按钮（renderCaveQuick 渲染于此面板内），必须在此处理
    const qs = e.target.closest('button[data-qset]');
    if (qs) {
      const p = String(qs.getAttribute('data-qset')).split('|');
      const i = +p[0];
      if (p[1] === 'none') setQuick(i, null, null); else setQuick(i, p[1], p[2]);
      renderCave();
      return;
    }
    // 功法 运起/卸下（renderCaveSkill 渲染于此面板内）
    const sb = e.target.closest('button[data-skill]');
    if (sb) {
      const id = sb.getAttribute('data-skill');
      if (equippedOf().indexOf(id) >= 0) unequipSkill(id); else equipSkill(id);
      renderCave();
      return;
    }
    // 未习法诀：洞府「功法」页点「学习」即化开此册，永久习得这门功法（手册随之用掉）
    // 注：研习只做「登记已习得」+ 消耗手册，不卡 minLv（minLv 只限运起/使用），避免「要学才能破境、要到破境后才能学」的循环死锁
    const lb = e.target.closest('button[data-learn]');
    if (lb) {
      const id = lb.getAttribute('data-learn');
      const it = Items.get(id);
      if (it && it.teach) {
        const d = window.skillById ? window.skillById(it.teach) : null;
        const had = save.inventory[id] || 0;
        const okLv = learnSkill(it.teach);
        if (okLv) {
          // 化开此册：消耗手中这本手册（用掉即永久习得，不留架上）
          if (had > 0) {
            save.inventory[id] = had - 1;
            if (save.inventory[id] <= 0) delete save.inventory[id];
            save.totalItems = Math.max(0, (save.totalItems || 1) - 1);
          }
          writeSave();
          notify('研习 · ' + (d ? d.name : it.teach) + '（化开此册 · 永久习得）');
        } else {
          notify('这门已学过');
        }
      }
      renderCave(); refreshTitle();
      return;
    }
    // 藏经：弃去已习的法诀手册（不再占用储物袋）
    const dbg = e.target.closest('button[data-discard]');
    if (dbg) {
      const id = dbg.getAttribute('data-discard');
      save.inventory[id] = (save.inventory[id] || 0) - 1;
      if (save.inventory[id] <= 0) delete save.inventory[id];
      save.totalItems = Math.max(0, (save.totalItems || 1) - 1);
      const it = Items.get(id);
      notify('弃去 · ' + (it ? it.name : id)); Sfx.warn();
      writeSave();
      renderCave(); refreshTitle();
      return;
    }
    // 灵宠：放出 / 收回
    const pb = e.target.closest('button[data-pet]');
    if (pb) { setPet(pb.getAttribute('data-pet')); return; }
    // 灵宠：放生（批次 9）：有交情的两次确认，告别词念出场数与档位
    const rl = e.target.closest('button[data-release]');
    if (rl) {
      const id = rl.getAttribute('data-release');
      const d = petDefOf(id);
      const nm = d ? d.name : '灵宠';
      const r = requestRelease(id);
      if (r.armed) {
        notify('真要放走 ' + nm + '？同行 ' + r.bond.n + ' 场 · ' + r.bond.label + ' — 再按一次，交情清零');
        Sfx.warn();
        renderCave();
        return;
      }
      if (r.gone) {
        notifyBig(nm + ' 已放归 · 同行 ' + r.gone.n + ' 场（' + goneTierLabel(r.gone.n) + '）记入故交册，重逢从初识起');
      } else {
        notifyBig(nm + ' 已放生');
      }
      Sfx.warn();
      renderCave(); refreshTitle();
      return;
    }
    // 卵：就地孵化（灵兽袋装不下会自动退回去）
    const hb = e.target.closest('button[data-hatch]');
    if (hb) {
      const id = hb.getAttribute('data-hatch');
      const r = hatchEgg(id);
      const it = Items.get(id);
      if (r === 'hatched') { notify((it ? it.name : '卵') + ' 孵出来了'); }
      else if (r === 'kept') { notify('灵兽袋装不下 · 卵先收着'); Sfx.warn(); }
      renderCave(); refreshTitle();
      return;
    }
    // 挂机喂养开关
    const fd = e.target.closest('button[data-feed]');
    if (fd) {
      if (!save.petFeed) save.petFeed = { on: false, t: 0 };
      save.petFeed.on = !save.petFeed.on;
      save.petFeed.t = 0;
      writeSave();
      notify(save.petFeed.on ? '挂机喂养已开' : '挂机喂养已关');
      renderCave();
      return;
    }
    // 同伴：同行 / 暂别
    const mb = e.target.closest('button[data-mate]');
    if (mb) { setMate(mb.getAttribute('data-mate')); return; }
    // 第118轮：随行者殒落后，洞府交钱复活（钱不够不设 disabled，在点击里提示）
    const vr = e.target.closest('button[data-revive]');
    if (vr) { payReviveAlly(vr.getAttribute('data-revive')); return; }
    // 厉飞雨·双身份化名切换
    const ib = e.target.closest('button[data-identity]');
    if (ib && !ib.disabled) { setIdentity(ib.getAttribute('data-identity')); renderCave(); return; }
    // 掌天瓶·催熟：耗 1 绿液，给随行灵宠一大截修为
    const cu = e.target.closest('button[data-cul]');
    if (cu && !cu.disabled) {
      if ((save.greenLiquid || 0) <= 0 || !save.pet) { notify('绿液不足，或先放出一只灵宠'); return; }
      save.greenLiquid--;
      petGainXp(save.pet, 120);
      notify('掌天瓶催熟 · 灵宠修为大涨'); Sfx.levelup(); renderCave();
      return;
    }
    // 重修：闭关一年/六年，把跌掉的修为补回来（原著小寰岛闭关服丹的路子）
    const rb = e.target.closest('button[data-rebuild]');
    if (rb) { rebuildTo(parseInt(rb.getAttribute('data-rebuild'), 10) || 0); return; }
    // 进阶页：物事齐了 → 进对应的剧情地图，打到关底就地在剧情里破境
    const bn = e.target.closest('button[data-breaknow]');
    if (bn) {
      const lv = parseInt(bn.getAttribute('data-breaknow'), 10) || 0;
      const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv);
      if (b) { enterBreakMap(b); }
      return;
    }
    // 储物袋其他：消耗品「用」掉（服用丹药 / 催动符箓 / 捏碎灵石）
    const ub = e.target.closest('button[data-use]');
    if (ub) { useItemFromBag(ub.getAttribute('data-use')); return; }
    // 储物袋其他：点行看物件详情
    const bt = e.target.closest('.bagrow[data-item]');
    if (bt && !e.target.closest('button')) { showItemHint(bt.getAttribute('data-item'), bt); return; }
    // 洞府进阶清单里的道具行：点一下看「去哪取」（依原著）
    const brkRow = e.target.closest('.brk-row.click');
    if (brkRow && brkRow.getAttribute('data-item')) {
      showItemHint(brkRow.getAttribute('data-item'), brkRow);
      return;
    }
  });
  if (elShopBuyTab) elShopBuyTab.addEventListener('click', () => { G.shopTab = 'buy'; renderShop(); });
  if (elShopSellTab) elShopSellTab.addEventListener('click', () => { G.shopTab = 'sell'; renderShop(); });
  if (elShopCats) elShopCats.addEventListener('click', e => {
    const b = e.target.closest('button[data-cat]');
    if (!b) return;
    G.shopCat = b.getAttribute('data-cat');
    renderShop();
  });
  if (elShopList) elShopList.addEventListener('click', e => {
    const qb = e.target.closest('.qb');
    if (qb) { useQuick(+(qb.getAttribute('data-q') || 0)); return; }
    const pb = e.target.closest('button[data-pet]');
    if (pb) { setPet(pb.getAttribute('data-pet')); return; }
    const b = e.target.closest('button[data-buy]');
    if (b) { buyItem(b.getAttribute('data-buy')); return; }
    const a = e.target.closest('button[data-auc]');
    if (a) { buyItem(a.getAttribute('data-auc')); return; }
    const s = e.target.closest('button[data-sell]');
    if (s) { sellItem(s.getAttribute('data-sell')); return; }
    const sa = e.target.closest('button[data-sellall]');
    if (sa) { sellItem(sa.getAttribute('data-sellall'), true); return; }
    const sm = e.target.closest('button[data-sellmat]');
    if (sm) { sellAllMaterials(); return; }
    const dc = e.target.closest('button[data-decomp]');
    if (dc) { decomposeItem(dc.getAttribute('data-decomp')); return; }
    const da = e.target.closest('button[data-decompall]');
    if (da) { decomposeItem(da.getAttribute('data-decompall'), true); return; }
  });

  // 存档开关
  if (elAutoSaveChk) elAutoSaveChk.addEventListener('change', () => {
    save.settings.autoSave = elAutoSaveChk.checked; writeSave();    notify(save.settings.autoSave ? '自动存档：开' : '自动存档：关');
  });
  // 大衍（自动战斗）：从战斗画面撤下来之后，这里是唯一的开关
  if (elAutoFightChk) elAutoFightChk.addEventListener('change', () => {
    setAuto(elAutoFightChk.checked);
  });
  if (elManualSaveChk) elManualSaveChk.addEventListener('change', () => {
    save.settings.manualSave = elManualSaveChk.checked; writeSave(); syncSettingsUI();
    notify(save.settings.manualSave ? '手动存档：开' : '手动存档：关');
  });
  if (elSaveNowBtn) elSaveNowBtn.addEventListener('click', manualSave);
  // 画面震动：勾过一次就固定（shakeSet），此后不再被系统的减少动态效果覆盖
  if (elShakeChk) elShakeChk.addEventListener('change', () => {
    save.settings.shake = !!elShakeChk.checked;
    save.settings.shakeSet = true;
    writeSave();
    notify(save.settings.shake ? '画面震动：开' : '画面震动：关');
  });

  // ---------- 存档迁移 ----------
  // localStorage 只活在当前浏览器 / 当前站点源下：换手机、换浏览器、清过站点数据，
  // 进度就没了。做一段可抄可粘的文字，比下载文件省事（iOS 上不必绕「文件」App）。
  // 编码用 base64(encodeURIComponent)，纯 ASCII 且能防住聊天软件吃掉换行/引号。
  function saveToCode(txt) { try { return 'CSJ1:' + btoa(unescape(encodeURIComponent(String(txt)))); } catch (e) { return ''; } }
  function codeToSave(code) { try { return decodeURIComponent(escape(atob(String(code)))); } catch (e) { return ''; } }
  function saveIOHint(msg, bad) {
    if (!elSaveIOHint) return;
    elSaveIOHint.textContent = msg || '';
    elSaveIOHint.classList.toggle('bad', !!bad);
  }
  if (elSaveIOBtn) elSaveIOBtn.addEventListener('click', () => {
    if (!elSaveIO) return;
    // 打开时先清空：上一次的导出内容留在框里，很容易被下次粘贴的东西混在一起
    if (elSaveIOText) elSaveIOText.value = '';
    saveIOHint('');
    elSaveIO.style.display = 'flex';
  });
  if (document.getElementById('saveIOClose')) document.getElementById('saveIOClose').addEventListener('click', () => {
    if (elSaveIO) elSaveIO.style.display = 'none';
  });
  if (document.getElementById('saveIOExport')) document.getElementById('saveIOExport').addEventListener('click', () => {
    let raw = '';
    try { raw = localStorage.getItem(SAVE_KEY) || ''; } catch (e) {}
    if (!raw) { try { raw = JSON.stringify(save); } catch (e) { raw = ''; } }
    if (!raw) { saveIOHint('读不到存档内容', true); return; }
    const code = saveToCode(raw);
    if (!code) { saveIOHint('导出失败', true); return; }
    if (elSaveIOText) { elSaveIOText.value = code; elSaveIOText.select && elSaveIOText.select(); }
    saveIOHint('已导出 · 把这段文字抄走即可');
  });
  if (document.getElementById('saveIOCopy')) document.getElementById('saveIOCopy').addEventListener('click', () => {
    const v = elSaveIOText ? elSaveIOText.value : '';
    if (!v) { saveIOHint('先点「导出当前」', true); return; }
    // navigator.clipboard 在非安全上下文（file://、http）不可用，退回 execCommand
    const fallback = () => {
      try {
        elSaveIOText.select();
        const ok = document.execCommand && document.execCommand('copy');
        saveIOHint(ok ? '已复制' : '复制被拦下 · 请长按选中后手动复制', !ok);
      } catch (e) { saveIOHint('复制被拦下 · 请长按选中后手动复制', true); }
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(v).then(() => saveIOHint('已复制'), fallback);
      } else fallback();
    } catch (e) { fallback(); }
  });
  if (document.getElementById('saveIOImport')) document.getElementById('saveIOImport').addEventListener('click', () => {
    const raw = elSaveIOText ? elSaveIOText.value.trim() : '';
    if (!raw) { saveIOHint('框里还没有内容', true); return; }
    let json = '';
    if (raw.indexOf('CSJ1:') === 0) json = codeToSave(raw.slice(5));
    else if (raw.charAt(0) === '{') json = raw;                 // 也接受直接粘原始 JSON
    if (!json) { saveIOHint('这段文字不是本游戏的存档', true); return; }
    let o = null;
    try { o = JSON.parse(json); } catch (e) { saveIOHint('存档已损坏，解析失败', true); return; }
    // 只认得出「本游戏存档」的形状：别的 JSON（比如任意网页数据）不该覆盖几百小时的档
    if (!o || typeof o !== 'object' || !o.cultivate || typeof o.cultivate.level !== 'number') {
      saveIOHint('不像是本游戏的存档', true); return;
    }
    try {
      // 覆盖前先把当前档推进备份槽：导错了还能从「主档坏了走备份」那条路回去
      const cur = localStorage.getItem(SAVE_KEY);
      if (cur) localStorage.setItem(SAVE_BAK, cur);
      localStorage.setItem(SAVE_KEY, json);
      try { localStorage.setItem(SAVE_AT_KEY, String(Date.now())); } catch (e) {}
    } catch (e) { saveIOHint('写入失败 · 存储可能已满', true); return; }
    saveIOHint('已导入 · 正在重载');
    setTimeout(() => { try { location.reload(); } catch (e) {} }, 420);
  });

  // ---------- 适配：安全区 + 舞台 ----------
  const elWrap = document.getElementById('wrap');
  const elFit = document.getElementById('fit');
  const elStage = document.getElementById('stage') || cv.parentNode;
  const elFsHint = document.getElementById('fsHint');
  let viewScale = 1;

  function safeInsets() {
    const cs = getComputedStyle(elWrap);
    const px = v => Math.round(parseFloat(v) || 0);
    return { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
  }

  function resize() {
    const availW = elFit.clientWidth, availH = elFit.clientHeight;
    if (!availW || !availH) return;
    // 逻辑视口：宽固定 480（设计基准），高按设备比例伸展，画面铺满不留黑边。
    // 下限 768（原 864）：矮屏机型与平板/桌面窗口也能铺满宽度，不再上下留黑；
    // 上限 1180 兜住超长屏，再长就居中留边 —— 把视野拉成一条比留边更难受。
    const ratio = availH / availW;
    const wantH = Math.round(Math.min(1180, Math.max(768, BASE_W * ratio)));
    // 渲染分辨率倍率：默认 1（=历史行为，画布永远 480 宽）。
    // 手机上这块画布会被拉伸到 DPR 倍，1px 的墨线和像素特效会糊；
    // 用 ?pr=2 / ?pr=3 提高画布像素密度换清晰度，代价是填充率按平方涨 —— 由真机实测决定用哪档。
    PR = renderPR();
    const bw = Math.round(W * PR), bh = Math.round(wantH * PR);
    _bossTop = -1;      // 顶栏高度可能随窗口宽度换行而变：Boss 血条的顶位要重测（见 bossBarTop）
    if (wantH !== H || cv.width !== bw || cv.height !== bh) {
      H = wantH;
      cv.width = bw; cv.height = bh;
      // 视口或倍率变了，场景装饰与分块缓存需要重建
      G.decor = []; G.chunkMap = {};
      if (grassPat) buildGrass(buildGrass._bg);
    }
    // 画布按「逻辑尺寸」上屏，多出来的像素只用于提高采样密度，不改变布局；舞台再整体 scale
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.imageSmoothingEnabled = false;   // 改 canvas.width 会重置上下文状态，这里补回来
    const scale = Math.min(availW / W, availH / H);
    viewScale = scale;
    // 触控尺寸按手机实际像素：把当前缩放比交给 CSS，--tap 再反算回逻辑 px。
    // 写 :root 不写 #stage —— --tap 要给 #hud 里的按钮继承，写在舞台外的祖先更稳。
    try { document.documentElement.style.setProperty('--view-scale', String(Math.round(scale * 1e5) / 1e5)); } catch (e) {}
    // 舞台按逻辑尺寸布局，整体 scale：HUD / 弹窗 / 字号跟着画布一起缩，
    // 各机型看到的是同一张设计稿，只是大小不同。
    elStage.style.width = W + 'px';
    elStage.style.height = H + 'px';
    elStage.style.transform = 'translate(-50%, -50%) scale(' + (Math.round(scale * 1e5) / 1e5) + ')';
    // 触摸设备横屏：竖版画面会被压成极窄一条，与其硬塞不如请人转回来
    try {
      const coarse = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window);
      const rot = !!coarse && availW > availH * 1.18;
      if (document.body && document.body.classList) {
        document.body.classList.toggle('rot', rot);
        // 矮屏档：16:9 老机型（360×640 / 375×667）逻辑视口只有 854，
        // 首页那份内容会顶出去 —— 交给 CSS 收紧一档排版，别让玩家在首屏学滚动。
        document.body.classList.toggle('short', !rot && H < 1000);
      }
    } catch (e) {}
    // 缩放比 / 逻辑视口变了：补血键贴护体右上角的那点间距要按新尺度重算
    applyQuickPos();
  }
  G.view = { scale: 1, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
  function refreshView() {
    resize();
    G.view = { scale: viewScale, safe: safeInsets(), vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio || 1 };
  }
  window.addEventListener('resize', refreshView);
  window.addEventListener('orientationchange', () => setTimeout(refreshView, 140));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', refreshView);
    window.visualViewport.addEventListener('scroll', refreshView);
  }
  refreshView();

  // 换图时一次性决定这一张图的像素密度：只有目标值真的变了才重建画布。
  // 换图本来就在宣纸展开的转场里，重建布景缓存不显眼；绝不在地图中间改 PR ——
  // 那一下清缓存重建的卡顿，比降档本身更明显。
  function applyMapQuality() {
    const want = renderPR();
    if (Math.abs(want - PR) >= 0.01) resize();
    // 剧情接战底图：进图就烘，藏在宣纸展开的转场里；热路径只查缓存。
    if (!NO_STORY_BG && STORY_BG_MAPS[G.mapId] && window.StoryStage && window.StoryStage.battleBackdrop) {
      window.StoryStage.battleBackdrop(G.mapId, W, H);
    }
  }

  // ---------- 全屏：双击顶部 或 按钮 ----------
  function fsElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
  }
  function fsSupported() {
    const e = document.documentElement;
    return !!(e.requestFullscreen || e.webkitRequestFullscreen || e.msRequestFullscreen);
  }
  let hintTimer = 0;
  function fsHint(text, ms) {
    if (!elFsHint) return;
    elFsHint.textContent = text;
    elFsHint.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => elFsHint.classList.remove('show'), ms || 900);
  }

  async function toggleFullscreen() {
    // 已全屏 → 退出
    if (fsElement()) {
      try {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        else if (document.msExitFullscreen) document.msExitFullscreen();
      } catch (e) { fsHint('无法退出全屏'); }
      return;
    }
    if (fsSupported()) {
      const el = document.documentElement;
      try {
        const r = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' })
          : el.webkitRequestFullscreen ? el.webkitRequestFullscreen()
            : el.msRequestFullscreen();
        if (r && typeof r.then === 'function') await r;
        refreshView();
        setTimeout(refreshView, 120);
        fsHint('全屏 · 双击顶部退出', 1500);
        return;
      } catch (err) {
        fsHint('全屏被浏览器拦下，再点一次试试', 1300);
        return;
      }
    }
    // iOS Safari / 内嵌 WebView：无 Fullscreen API，退化为沉浸模式
    const on = !document.body.classList.contains('immersive');
    document.body.classList.toggle('immersive', on);
    syncFullBtns();
    refreshView();
    setTimeout(refreshView, 120);
    if (on) {
      try { window.scrollTo(0, 1); } catch (e) { }
      fsHint('沉浸模式 · Safari 可「分享→添加到主屏幕」真全屏', 2000);
    } else {
      fsHint('已退出沉浸', 800);
    }
  }

  ['fullscreenchange', 'webkitfullscreenchange', 'msfullscreenchange'].forEach(ev => {
    document.addEventListener(ev, () => {
      const on = !!fsElement();
      document.body.classList.toggle('fs', on);
      syncFullBtns();
      refreshView();
      setTimeout(refreshView, 60);
      if (!on) fsHint('已退出全屏', 700);
    });
  });

  // 双击手势：
  // - 战斗态（play）：双击屏幕任意处 → 闪身，方向 = 双击点相对屏幕中心（硬跟随下玩家就在中心）
  // - 其他状态：双击舞台顶部（约上 9% 高度）→ 切换全屏
  let tapTime = 0, lastTapX = 0, lastTapY = 0;
  elStage.addEventListener('pointerdown', ev => {
    if (ev.isPrimary === false) return;
    if (ev.target.closest('button, input, select, label, a')) return;
    const r = elStage.getBoundingClientRect();
    const now = performance.now();
    // 战斗里双击 = 闪身：两次点击够快（380ms）且落点够近（80px）才算，避免把走位摇杆误判成双击
    if (G.state === 'play') {
      if (tapTime && now - tapTime < 380 && Math.hypot(ev.clientX - lastTapX, ev.clientY - lastTapY) < 80) {
        tapTime = 0;
        const dx = ev.clientX - (r.left + r.width / 2);
        const dy = ev.clientY - (r.top + r.height / 2);
        const len = Math.hypot(dx, dy);
        // 落在屏幕正中心附近（len 太小）没有明确方向，交给 dashPlayer 背对敌人兜底
        if (len > 14) dashPlayer({ dx: dx / len, dy: dy / len });
        else dashPlayer();
      } else {
        tapTime = now; lastTapX = ev.clientX; lastTapY = ev.clientY;
      }
      return;
    }
    // 非战斗：只认顶部区域，双击切全屏
    const bandH = Math.max(58, Math.round(r.height * 0.085));
    if (ev.clientY - r.top > bandH) { tapTime = 0; return; }
    if (joy.active) { tapTime = 0; return; }          // 正在拖拽摇杆，不算点击
    if (tapTime && now - tapTime < 380 && Math.abs(ev.clientX - lastTapX) < 80) {
      tapTime = 0; lastTapX = 0; lastTapY = 0;
      toggleFullscreen();
    } else {
      tapTime = now; lastTapX = ev.clientX; lastTapY = ev.clientY;
    }
  }, { passive: true });

  // ---------- 主循环 ----------
  // 20261111I：异常免疫 + 看门狗。
  // 原来 requestAnimationFrame(loop) 是循环体的最后一行 —— update/render/updateHUD 里只要抛出
  // 一次未捕获异常，整条循环当场断掉：画面定格在那一帧，而按钮上的 CSS 动画跑在合成器线程，
  // 照旧一下一下地动。Jerry 在 Mate 60 Pro / Edge 上看到的就是这个：游戏死了、按钮还在动。
  // 现在：这一帧跑在 try/catch 里，异常被吞掉并记账，帧末的 scheduleLoop() 在 try 之外，
  // 一定会执行 —— 最坏只丢一帧，不会整局报废。
  let last = performance.now();
  let _verShown = null;   // 版本水印：仅在标题首页显示，缓存避免每帧重复写
  let _loopGen = 0, _loopTickAt = 0, _loopErrN = 0, _loopErrAt = 0, _loopOkN = 0;
  const LOOP_ERR_TRIP = 8;        // 连错超过 8 帧进安全模式（保住「还能继续打」）
  const LOOP_SAFE_RECOVER = 180;  // 安全模式下连续 180 帧无错 → 试探恢复特效（约 3s，不永久锁死）
  // 用「代际」而不是布尔锁：每次调度都 +1，回调先比代际，被更新的一次取代就直接退出。
  // 这样看门狗可以在「rAF 已经被掐掉、上一帧的调度却还挂着」时强行重新点火，
  // 又绝不会跑出第二条循环（布尔锁在那种场景下会永远卡死，看门狗反而不起作用）。
  function scheduleLoop() {
    const g = ++_loopGen;
    requestAnimationFrame(function (t) {
      if (g !== _loopGen) return;
      loop(t);
    });
  }
  function onLoopError(e) {
    _loopErrN++;
    _loopOkN = 0;                 // 又错了：连续的「干净帧」计数清零，重新等恢复窗口
    G.lastErr = String((e && (e.stack || e.message)) || e || '');
    const now = Date.now();
    if (now - _loopErrAt > 4000) {        // 别让一个每帧都错的 bug 把屏幕刷满
      _loopErrAt = now;
      try { console.error('[loop]', e); } catch (_) {}
      try { banner('脚本出错 · 已跳过这一帧'); } catch (_) {}   // 看得见的提示，好过静悄悄定格
    }
    // 连着出错 = 这一屏某个特效有毒：进安全模式，只跑逻辑不画特效，先保住「能继续打」
    if (_loopErrN > LOOP_ERR_TRIP) G.safeMode = true;
  }
  function onLoopClean() {
    // 正常帧：错误计数归零（安全模式是「连错」而非「累计错」，见 LOOP_ERR_TRIP 注释）。
    // 旧版只增不减，9 次偶发异常就把这一局余下时间永久关掉特效、跨图也不恢复 —— 这里修掉。
    if (_loopErrN) _loopErrN = 0;
    if (G.safeMode && ++_loopOkN >= LOOP_SAFE_RECOVER) {
      G.safeMode = false; _loopOkN = 0;
      try { banner('灵光渐复'); } catch (_) {}
    }
  }
  function loop(t) {
    let frameOk = true;
    try { tickFrame(t); } catch (e) { frameOk = false; onLoopError(e); }
    if (frameOk) onLoopClean();
    _loopTickAt = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    scheduleLoop();
  }
  // 真机自降档：只统计试点图的实战帧，3 秒取一次 P95；连续两次 >22ms 才降一档，
  // 下一张图生效（不在地图中途重建画布）。只降不升 —— 一局 Boss 战偶发卡顿不该
  // 永久降档，但连续两个窗口都吃力就说明这档真的带不动。QA 可加 ?noadapt=1 关掉。
  const QA_NO_ADAPT = /[?&]noadapt=1/.test(location.search);
  const _prSamples = [];
  let _prCheckAt = 0, _prMap = null, _prBadStreak = 0;
  function sampleQuality(rawDt) {
    if (QA_NO_ADAPT) return;
    if (!MAP_PR[_curMapId] || (G.state !== 'play' && G.state !== 'down')) return;
    if (document.hidden) return;
    if (!(rawDt > 0) || rawDt > 400) return;      // 切后台 / 长卡顿不计入
    if (_prMap !== _curMapId) {                    // 换图重新取样，别把上一张的账算进来
      _prMap = _curMapId; _prSamples.length = 0; _prCheckAt = 0; _prBadStreak = 0;
    }
    _prSamples.push(rawDt);
    if (_prSamples.length > 180) _prSamples.shift();
    const now = performance.now();
    if (_prSamples.length < 120 || now - _prCheckAt < 3000) return;
    _prCheckAt = now;
    const sorted = _prSamples.slice().sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
    G.perf = { p95: +p95.toFixed(1), samples: sorted.length, pr: PR, cap: prCap(), bad: _prBadStreak };
    if (p95 > 22 && PR > 1.01) {
      _prBadStreak++;
      if (_prBadStreak >= 2) {
        const cap = PR >= 2 ? 1.5 : 1;
        try { localStorage.setItem(PR_CAP_KEY, String(cap)); } catch (e) {}
        _prBadStreak = 0;
        if (!G._prWarned) {
          G._prWarned = true;
          try { banner('帧率吃紧 · 下一张图自动降一档画质'); } catch (e) {}
        }
      }
    } else {
      _prBadStreak = 0;
    }
  }
  function tickFrame(t) {
    const rawDt = t - last;
    const dt = Math.min(0.05, rawDt / 1000); last = t;
    // 帧率守卫（20261111H/20261111I）：滚动平均帧时间。弹反那一瞬要决定「美术开到哪一档」。
    // _frameAvg 吃的是 clamp 过的 dt（>50ms 按 50 记），只适合判断「吃不吃力」；
    // _frameReal 记的是**未 clamp 的真实帧间隔** —— 手机上一次弹反真花了 180ms 时，
    // 前者永远显示 50，档位判断就慢半拍。档位现在看 _frameReal。
    _frameReal += (Math.min(400, rawDt) - _frameReal) * 0.12;
    _frameAvg += (Math.min(50, dt * 1000) - _frameAvg) * 0.1;
    sampleQuality(rawDt);
    if (G.state === 'play') update(dt * (G.ts || 1));
    else if (G.state === 'down') updateDown(dt * (G.ts || 1));   // P6 倒地观战：世界照转，自己不能动
    // 战斗字幕只在战斗态显示：进对话 / 面板 / 结算 / 过场就收起（统一在帧入口收，免得各状态入口漏改）
    if (elBsub && elBsub.classList.contains('on') && G.state !== 'play' && G.state !== 'down') bsubHide();
    // 洞府 / 坊市 / 对话 / 暂停 / 看地图这些状态下也保持联机心跳，否则队友会误报失联
    else if (window.Coop) window.Coop.tickSend(dt * (G.ts || 1));
    // 自动战斗：update 只在 play 时跑，对话与选卡这两处得单独推一把
    if (G.autoOn) tickAuto(dt);
    if (G.state !== 'title') { render(); updateHUD(); }
    // 版本水印只在首页（标题态）露脸：进图/坊市/洞府/结算等一律收起
    const _onTitle = (G.state === 'title');
    if (_onTitle !== _verShown) {
      _verShown = _onTitle;
      const _v = document.getElementById('ver');
      if (_v) _v.style.display = _onTitle ? '' : 'none';
    }
    // 结算态：小舞台自己跑（走动 / 头顶表情 / 位置同步），战斗逻辑不跑
    if (G.state === 'victory') updateSettle(dt * (G.ts || 1));
    // 飞鸽传书：战斗 / 暂停 / 选图（修行图）/ 对话时才给用，标题与结算收起来
    if (window.Chat) window.Chat.setVisible(CHAT_STATES[G.state] === 1);
  }
  // 切后台再回来：dt 被 clamp 到 50ms，游戏原地不动 —— 手机挂机的人回来会觉得「卡住了」。
  // 回前台给一句话说明现场还在，只在对战时说（面板里弹字会压住正在点的东西）。
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible'
          && (G.state === 'play' || G.state === 'dialog')) {
        try { banner('神念归位 · 此间战事未歇'); } catch (_) {}
      }
    });
  }
  // 看门狗：rAF 偶尔会被浏览器静默掐掉（切后台再回来、渲染器恢复、页面被系统降频）。
  // 那种情况下什么异常都没有，就是永远不再回调 —— 看起来和「卡死」一模一样。
  // 800ms 查一次，主循环超过 1.5s 没动过就重新点火；_loopPending 保证不会跑出第二条循环。
  if (typeof setInterval === 'function') {
    setInterval(() => {
      try {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        if (now - _loopTickAt < 1500) return;
        _loopErrN++;
        if (!G.lastErr) G.lastErr = 'watchdog: 主循环停摆 1.5s，已重新点火';
        scheduleLoop();
      } catch (_) {}
    }, 800);
  }
  // 允许聊天的场景：进图打斗、倒地、暂停、看修行图、剧情对话、洞府/坊市之外都算「在图里」
  // victory 也开着：结算菜单已上移，下方留白正好让两人在图里聊两句、丢个表情再走
  // 注意 openWorldMap() 里写的是 G.state = 'map'，不是 'worldmap' —— 键名对不上就等于没开
  const CHAT_STATES = { play: 1, down: 1, pause: 1, dialog: 1, levelup: 1, map: 1, worldmap: 1, victory: 1 };

  // ---------- 转世重修（删档重来） ----------
  // 表面清档，实则以九九归一轮回之法，把本世超出凡胎的部分（境界 + 功法）
  // 各取 1/81 炼作「余荫」，叠加到新生角色的初始属性上，代代累积。
  function resetAllProgress() {
    // 护体法宝要跟着重开回来：清档 / 转世之后若库里没有载体，弹反键又变成按下去没反应。
    // 这三件是 unique（不可卖不可拆），本就不该因重开而消失。
    save.inventory = { g_xt_ftd: 1, g_bl_dun: 1, g_jg_fu: 1 }; save.bonuses = {}; save.totalItems = 3; save.stones = 0;
    save.cleared = []; save.unlocked = ['qixuan']; save.mapId = 'qixuan';
    save.cultivate = { level: 1, skills: { sword: 1 } };
    save.equip = { weapon: null, armor: null, trinket: null, talisman: null, guard: 'g_xt_ftd' };
    save.gift_guard = true;
    save.gift_guardAll = true;   // 转世后 cleared 清空，没有「已通关的图」可补，标记置真免得每次读档空跑
    save.caves = []; save.diffClear = {}; save.lastDiff = 'easy'; save.met = [];
    save.best = { time: 0, kills: 0, level: 1 }; save.wins = 0;
    save.pets = []; save.pet = null; save.sealed = null;
    save.mates = []; save.mate = null;
    // 同行纪也清：转世之后是另一世的人，账从头记（共斗默契 save.coop 不清，那是跟队友的账）
    save.together = {};
    save.togetherGone = {};   // 故交册一并清 —— 那一世的人，这一世也不认得了
    save.quick = [null, null, null];
    save.petFeed = { on: false, t: 0 };
    save.greenLiquid = 0; save.ach = {};
    save.erosDays = 0;   // 历练岁月是「这一世」的账，换一世从零开始记
    save.erosShichen = 0;   // 时辰细账同属本世账，一并清零
    save.beidanDone = false;   // 备丹里程碑也是本世账，转世后重新计
    save.wounded = null;      // 存档重来：修为受创一并清掉
    G.breakCaveId = null; G.breakPending = null;  // 清掉过图会话态：避免重生后误吃原著洞府 +30%
    save.gift_zhuji = false;
    save.gift_tenglong = false;
    save.gift_zhilongguo = false;
    save.gardenSeed = {};     // 洞府重开：移栽的品种一并清掉（基础品种写在数据里，会随洞府重开回来）
    // 催千年的状态也要清：否则重开后某畦还挂着「在催」，绿液却已归零，那一畦永远长不成
    save.gardenYear = {}; save.gardenQianT = {}; save.gardenCharge = {}; save.gardenTick = 0;
    // P0 转世清账对称（与 defaultSave / loadSave 同一批字段）：以下都是「本世」账，换一世就得从头。
    // deathLost 是本世道陨掉的道具（新世装备全清，旧账留着只会错乱赎回）；
    // alchemy 是本世开炉次数（熟手加成跟着修为走）；wushuai 是压在这一世的衰；
    // allyDead / allyOwe 是这一世随行者的殒落与欠费（不清会让新世同 id 的伴一出生就被判死）。
    save.deathLost = {}; save.alchemy = { n: 0 };
    save.wushuai = { n: 0, log: {} };
    save.allyDead = {}; save.allyOwe = {};
    // stoneBurned 有意**不清**：与 totalKills / playTime / coop 同属生涯累计（注释见 defaultSave「只增不减永不退还」）。
    save.repBlack = 0; save.repWhite = 0; save.identity = 'han'; save.liUnlocked = false;
    // 赌局台账也清：转世之后挡过的那三波雷不算数了（人都不一样了）
    save.stakeLog = {};
    // 共斗默契（save.coop）有意**不清**：它是「跟队友一起打了多少仗」，与这一世修到哪一境无关，
    // 转世回来还是他 —— 与 totalKills / playTime 同属生涯累计。清档只清修为与掉落侧的东西。
    if (G.player) { resetRunBonus(); G.gear = {}; G.runLoot = []; }
  }

  // 本世可炼出的属性余荫：把「人物属性值」超出凡胎初始的来源（永久加成 + 境界 + 装备 + 功法回血）逐项累计
  function rebirthHarvest() {
    const lv = Math.max(1, save.cultivate.level || 1);
    const rs = realmSum(lv);
    const g = gearBonus();
    const b = save.bonuses || {};
    const sk = save.cultivate.skills || {};
    const c = {};
    c.maxhp = (b.maxhp || 0) + rs.hp + (g.maxhp || 0);
    c.dmg = (b.dmg || 0) + (g.dmg || 0) + rs.dmg;
    c.atkSpd = (b.atkSpd || 0) + (g.atkSpd || 0) + rs.atk;
    c.spd = (b.spd || 0) + (g.spd || 0) + rs.spd;
    c.regen = (b.regen || 0) + (g.regen || 0) + 0.7 * (sk.regen || 0);
    c.crit = (b.crit || 0) + (g.crit || 0);
    c.armor = (b.armor || 0) + (g.armor || 0);
    c.pickup = (b.pickup || 0) + (g.pickup || 0);
    c.xpMul = (b.xpMul || 0) + (g.xpMul || 0);
    return c;
  }

  // 预览：本次转世能炼出多少属性余荫（不落盘）
  function rebirthPreview() {
    const h = rebirthHarvest();
    const next = {};
    for (const k of REBIRTH_KEYS) next[k] = rb(k) + (h[k] || 0) / REBIRTH_DIV;
    return { cycles: REBIRTH.cycles, add: h, next };
  }

  function doRebirth() {
    const h = rebirthHarvest();
    REBIRTH.cycles = (REBIRTH.cycles || 0) + 1;
    REBIRTH.stats = REBIRTH.stats || {};
    for (const k of REBIRTH_KEYS) {
      const add = (h[k] || 0) / REBIRTH_DIV;
      if (add > 0) REBIRTH.stats[k] = (REBIRTH.stats[k] || 0) + add;
    }
    writeRebirthPool(REBIRTH);

    resetAllProgress();
    writeSave();

    hideAllOverlays();
    if (elHud) elHud.style.display = 'none';
    G.state = 'title';
    G.player = null;
    elTitle.style.display = 'flex';
    refreshTitle();

    banner('转世重修 · 第 ' + REBIRTH.cycles + ' 世 · 余荫入体');
    return { cycles: REBIRTH.cycles, stats: Object.assign({}, REBIRTH.stats) };
  }

  // ---------- 调试 API ----------
  window.__FR = {
    G: G,
    // 召群挑怪：给闸门验「后期 Boss 不会召出人界恶狼」用
    summonPick: t => summonPick(t),
    inkify: c => inkify(c),
    start: () => openWorldMap(),
    fullscreen: () => toggleFullscreen(),
    isFullscreen: () => !!fsElement(),
    view: () => ({ scale: +viewScale.toFixed(4), safe: safeInsets(), vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio || 1, stage: { w: elStage.clientWidth, h: elStage.clientHeight } }),
    safeInsets: () => safeInsets(),
    info() {
      const p = G.player;
      return {
        state: G.state, time: +G.time.toFixed(1), kills: G.kills, god: !!G.god, ts: G.ts || 1,
        mapId: G.mapId, mapName: G.map ? G.map.name : null, mapType: G.map ? G.map.type : null,
        level: p ? p.level : 0, realm: p ? realmName(p.level) : null,
        realmLevel: curRealmLevel(), realmLabel: curRealmLabel(),   // 境界唯一真源（与 HUD / 修行图同口径）
        xp: p ? Math.floor(p.xp) : 0, next: p ? p.next : 0,
        hp: p ? Math.ceil(p.hp) : 0, maxhp: p ? p.maxhp : 0,
        enemies: G.enemies.length, bullets: G.bullets.length, ebullets: G.ebullets.length,
        gems: G.gems.length, herbs: G.herbs.length, parts: G.parts.length,
        loot: G.loot.length, runLoot: G.runLoot.length, totalItems: save.totalItems || 0,
        npcs: G.npcs.length, met: (save.met || []).length,
        stones: save.stones || 0, combo: G.combo,
        totalKills: save.totalKills || 0, playTime: +(save.playTime || 0).toFixed(1),
        diff: G.diff ? G.diff.id : null, diffName: G.diff ? G.diff.name : null,
        realmBonus: { dmg: +G.realm.dmg.toFixed(2), atk: +G.realm.atk.toFixed(2), spd: +G.realm.spd.toFixed(2) },
        bonus: Object.assign({}, G.bonus), settings: Object.assign({}, save.settings),
        gear: Object.assign({}, G.gear || {}), equip: Object.assign({}, save.equip),
        cultivate: { level: save.cultivate.level, skills: Object.assign({}, save.cultivate.skills) },
        inventory: Object.assign({}, save.inventory),
        gardenSeed: JSON.parse(JSON.stringify(save.gardenSeed || {})),
        caves: save.caves.slice(), matGain: G.matGain || 0,
        diffClear: JSON.parse(JSON.stringify(save.diffClear || {})),
        boss: G.boss ? { name: G.boss.name, kind: G.boss.kind, hp: Math.ceil(G.boss.hp), maxhp: G.boss.maxhp, phase2: !!G.boss.phase2, phaseT: +(G.boss.phaseT || 0).toFixed(2) } : null,
        skills: p ? Object.assign({}, p.skills) : null,
        unlocked: save.unlocked.slice(), cleared: save.cleared.slice(),
        sideOpen: save.unlocked.filter(id => { const m = MAPS.find(x => x.id === id); return m && m.side; }).length
      };
    },
    // 第116轮 · 同伴 / 灵宠技能探针（verify-ally-skills 用）
    allySkills() {
      const ti = allyTier();
      const list = Object.keys(window.ALLY_SKILLS || {}).map(id => {
        const sk = window.ALLY_SKILLS[id];
        const d = (window.PETS || []).find(p => p.id === id) || (window.MATES || []).find(m => m.id === id);
        return {
          id, owner: d ? d.name : id, name: sk.name, kind: sk.kind, pow: sk.pow, cd: sk.cd,
          rad: sk.rad || 0, count: sk.count || 0, stun: sk.stun || 0, leech: sk.leech || 0,
          power: +allyPower(sk).toFixed(3), desc: sk.desc, canon: sk.canon, vfx: sk.vfx, pal: sk.pal || null
        };
      });
      return {
        tier: { label: ti.label, mul: ti.mul, at: ti.at },
        level: (save.cultivate && save.cultivate.level) || 1,
        realmMul: +(1 + (G.realm.dmg || 0)).toFixed(2),
        tiers: (window.ALLY_SKILL_TIERS || []).map(t => ({ at: t.at, label: t.label, mul: t.mul })),
        pals: ALLY_PALS.slice(),
        list
      };
    },
    // 第117轮 · 水墨呈现探针：把一招真正画出来的东西数清楚（verify-ally-skills 的 I / J 组用）。
    // 自包含：临时靶子保证 chain / nova / chill / drain 都有落点，统计完立刻收干净。
    atkTotal() { return { castT: ALLY_CAST_T, atkTotal: ATK_TOTAL }; },
    allySkillFx(id) {
      const sk = allySkillOf(id); if (!sk || !G.player) return null;
      const ent = (G.pet && G.pet.id === id) ? G.pet : (G.mate && G.mate.id === id) ? G.mate
        : { id, x: G.player.x, y: G.player.y };
      const dummies = [];
      for (let i = 0; i < 3; i++) {
        dummies.push({
          _id: 901000 + i, type: 'wolf', x: G.player.x + 42 + i * 24, y: G.player.y + (i - 1) * 14,
          hp: 1e9, maxhp: 1e9, r: 10, spd: 0, dmg: 0, xpVal: 0, spr: 'wolf',
          hitFlash: 0, t: 0, dashT: 0, stunT: 0, _orbCd: {}, art: null, _artCd: 0, wob: 0
        });
      }
      G.enemies.push.apply(G.enemies, dummies);
      G.parts.length = 0; G.texts.length = 0;
      if (window.FX3) FX3.clear();
      const r = castAllySkill(ent, id, sk, 1);
      const cnt = f => G.parts.filter(f).length;
      const out = {
        id, name: r && r.name, kind: r && r.kind, pal: sk.pal || null,
        rune: cnt(p => p.rune), slash: cnt(p => p.slash), web: cnt(p => p.web),
        bolt: cnt(p => p.bolt), ray: cnt(p => p.ray), ring: cnt(p => p.ring),
        spark: cnt(p => p.spark), seal: G.texts.filter(t => t.seal).length,
        fx3: window.FX3 ? FX3.count() : 0, cast: ent.skCast || 0, total: G.parts.length
      };
      for (const e of dummies) { const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); }
      G.parts.length = 0; G.texts.length = 0;
      if (window.FX3) FX3.clear();
      G.bullets = G.bullets.filter(b => !b.ally);
      return out;
    },
    allySkillPower(id, lv) { const sk = allySkillOf(id); return sk ? +allyPower(sk, lv).toFixed(4) : null; },
    allySkillCast(id, lv) {
      const sk = allySkillOf(id); if (!sk || !G.player) return null;
      const ent = (G.pet && G.pet.id === id) ? G.pet : (G.mate && G.mate.id === id) ? G.mate
        : { id, x: G.player.x, y: G.player.y };
      const r = castAllySkill(ent, id, sk, lv);
      return r ? Object.assign({}, r, { bullets: G.bullets.length, parts: G.parts.length }) : null;
    },
    allySkillCd(id) {
      const e = (G.pet && G.pet.id === id) ? G.pet : (G.mate && G.mate.id === id) ? G.mate : null;
      return e ? (e.skCd == null ? null : +e.skCd.toFixed(3)) : null;
    },
    allySkillSetCd(id, v) {
      const e = (G.pet && G.pet.id === id) ? G.pet : (G.mate && G.mate.id === id) ? G.mate : null;
      if (!e) return null; e.skCd = v; return +e.skCd.toFixed(3);
    },
    // 第118轮 · 三类功法 / 自由行动 / 血量复活探针（verify-ally-skills 的 K~N 组用）
    allyArts() {
      return {
        kinds: (window.ALLY_ART_KINDS || []).slice(),
        table: JSON.parse(JSON.stringify(window.ALLY_ARTS || {})),
        allKinds: ALLY_KINDS.slice(),
        floor: ALLY_CD_FLOOR, viewEdge: ALLY_VIEW_EDGE,
        hpK: ALLY_HP_K, r: ALLY_R, guardDur: ALLY_GUARD_DUR,
        guardCut: ALLY_GUARD_CUT, guardArmor: ALLY_GUARD_ARMOR,
        reviveT: ALLY_REVIVE_T, reviveCost: ALLY_REVIVE_COST
      };
    },
    allyArtCd(kind) { return +allyArtCd(kind).toFixed(4); },
    allyArtCds() {
      return {
        guard: +allyArtCd('guard').toFixed(4), melee: +allyArtCd('melee').toFixed(4),
        ranged: +allyArtCd('ranged').toFixed(4),
        haste: +hasteMul().toFixed(4), atkMul: +atkMul().toFixed(4),
        realmAtk: +(G.realm.atk || 0).toFixed(4), level: G.player ? G.player.level : 0,
        armor: +armorRate().toFixed(4)
      };
    },
    allyState() {
      const one = a => a ? {
        id: a.id, hp: +a.hp.toFixed(1), maxhp: a.maxhp, r: a.r,
        dead: !!a.dead, deadT: +(a.deadT || 0).toFixed(3),
        guardT: +(a.guardT || 0).toFixed(3), iv: +(a.iv || 0).toFixed(3),
        dodging: !!a.dodging, dodgeThreats: a.dodgeThreats || 0,
        dodgeHold: +(a.dodgeT || 0).toFixed(3), kiting: !!a.kiting,
        x: +a.x.toFixed(1), y: +a.y.toFixed(1), dir: a.dir, moving: !!a.moving,
        artCd: a.artCd ? Object.assign({}, a.artCd) : null,
        skCd: a.skCd == null ? null : +a.skCd.toFixed(3)
      } : null;
      return {
        pet: one(G.pet), mate: one(G.mate),
        playerMaxhp: G.player ? G.player.maxhp : 0,
        view: { x: +G.cam.x.toFixed(1), y: +G.cam.y.toFixed(1), w: W, h: H, edge: ALLY_VIEW_EDGE },
        stones: Math.round(save.stones || 0),
        deadMap: Object.assign({}, save.allyDead || {}),
        oweMap: Object.assign({}, save.allyOwe || {})
      };
    },
    allyHurt(id, dmg) {
      const a = allyEntById(id); if (!a) return null;
      hurtAlly(a, dmg == null ? 30 : dmg);
      return { hp: +a.hp.toFixed(1), dead: !!a.dead, guardT: +(a.guardT || 0).toFixed(3) };
    },
    allySetGuard(id, t) {
      const a = allyEntById(id); if (!a) return null;
      a.guardT = t == null ? ALLY_GUARD_DUR : t;
      return { guardT: a.guardT, armor: +armorRate().toFixed(4) };
    },
    allyTickRevive(dt) {
      tickAllyRevive(dt == null ? 0.05 : dt);
      const s = window.__FR.allyState();
      return { stones: s.stones, deadMap: s.deadMap, oweMap: s.oweMap, petDead: s.pet ? s.pet.dead : null, mateDead: s.mate ? s.mate.dead : null };
    },
    allyPayRevive(id) {
      const ok = payReviveAlly(id);
      return { ok: ok, stones: Math.round(save.stones || 0), deadMap: Object.assign({}, save.allyDead || {}), oweMap: Object.assign({}, save.allyOwe || {}) };
    },
    allySetDeadMap(map) {
      save.allyDead = Object.assign({}, map || {}); writeSave();
      return Object.assign({}, save.allyDead || {});
    },
    allySetOweMap(map) {
      save.allyOwe = Object.assign({}, map || {}); writeSave();
      return Object.assign({}, save.allyOwe || {});
    },
    allySetPos(id, x, y) {
      const a = allyEntById(id); if (!a) return null;
      a.x = x; a.y = y; allyClampView(a);
      return { x: +a.x.toFixed(1), y: +a.y.toFixed(1) };
    },
    allyMoveTick(dt) {
      // 第121轮·C档：调试探针强制每帧评估（绕过威胁节流），保证九闸门单次 tick 即触发闪避，行为不变。
      if (G.pet) G.pet._thrEvery = ALLY_EVAL_EVERY;
      if (G.mate) G.mate._thrEvery = ALLY_EVAL_EVERY;
      updatePet(dt == null ? 0.05 : dt); updateMate(dt == null ? 0.05 : dt);
      return window.__FR.allyState();
    },
    // 第119轮：遇险侧身的探针。anchorUsed 恒为 false —— 随行者没有 autoAnchor，不站桩。
    allyDodgeInfo() {
      const one = a => a ? {
        id: a.id, x: +a.x.toFixed(1), y: +a.y.toFixed(1), hp: +a.hp.toFixed(1),
        threats: a.dodgeThreats || 0, dodging: !!a.dodging,
        hold: +(a.dodgeT || 0).toFixed(3), kiting: !!a.kiting,
        dir: a.dodgePrev ? { x: +a.dodgePrev.x.toFixed(3), y: +a.dodgePrev.y.toFixed(3) } : null
      } : null;
      return {
        pet: one(G.pet), mate: one(G.mate),
        autoOn: !!G.autoOn, anchorUsed: false,
        dirs: DODGE_DIRS, step: DODGE_STEP, times: DODGE_T.slice(),
        near: DODGE_NEAR, nearest: DODGE_NEAREST, radius: ALLY_DODGE_R,
        hold: ALLY_DODGE_HOLD, kite: ALLY_KITE_WANT,
        view: { x: +G.cam.x.toFixed(1), y: +G.cam.y.toFixed(1), w: W, h: H, edge: ALLY_VIEW_EDGE }
      };
    },
    // 在随行者正前方 dist 处放一发朝它飞来的敌方弹幕（测试「会不会侧身让开」）
    allyThreat(id, opts) {
      const a = allyEntById(id); if (!a) return null;
      const o = opts || {};
      const vx = o.vx == null ? (o.spd == null ? 220 : o.spd) : o.vx;
      const vy = o.vy == null ? 0 : o.vy;
      const L = Math.hypot(vx, vy) || 1;
      const dist = o.dist == null ? 90 : o.dist;
      const b = {
        x: a.x - vx / L * dist, y: a.y - vy / L * dist,
        vx: vx, vy: vy, r: o.r == null ? 6 : o.r,
        dmg: o.dmg == null ? 10 : o.dmg, life: 5
      };
      G.ebullets.push(b);
      return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), vx: b.vx, vy: b.vy, r: b.r };
    },
    allyAdvanceThreats(dt) {
      const t = dt == null ? 0.05 : dt;
      for (let i = G.ebullets.length - 1; i >= 0; i--) {
        const b = G.ebullets[i];
        b.x += b.vx * t; b.y += b.vy * t;
        if (b.life != null) { b.life -= t; if (b.life <= 0) G.ebullets.splice(i, 1); }
      }
      return G.ebullets.length;
    },
    allyClearThreats() { G.ebullets.length = 0; return 0; },
    // 第120轮测试钩子：在 (x,y) 放一只精英怪（带 elite 标记 + 必备字段），返回其引用。
    // 不接真实招式表，只供「遇 Boss/精英是否拉开距离」的行为断言用。
    allySpawnElite(x, y, opts) {
      const o = opts || {};
      const e = {
        _id: o.id || 990120, type: 'elite', name: o.name || '测试精英', elite: true,
        x: x, y: y, r: o.r == null ? 16 : o.r, spd: o.spd == null ? 60 : o.spd,
        hp: o.hp == null ? 1e9 : o.hp, maxhp: o.hp == null ? 1e9 : o.hp, dmg: 0, xpVal: 0,
        spr: 'elite', hitFlash: 0, t: 0, dashT: 0, stunT: 0, _orbCd: {}, art: null,
        _artCd: 0, wob: 0, _dead: false
      };
      G.enemies.push(e);
      return { id: e._id, x: +e.x.toFixed(1), y: +e.y.toFixed(1), elite: !!e.elite };
    },
    // 第120轮测试钩子：置一个假 Boss（仅位置和半径），并打开 bossActive，供风筝断言用。
    allySetBoss(x, y, opts) {
      const o = opts || {};
      G.boss = { x: x, y: y, r: o.r == null ? 26 : o.r, spd: o.spd == null ? 70 : o.spd,
        hp: 1e9, maxhp: 1e9, dashing: 0, dashAng: 0, _dead: false, name: '测试Boss' };
      G.bossActive = true;
      return { x: +G.boss.x.toFixed(1), y: +G.boss.y.toFixed(1), active: G.bossActive };
    },
    allyCastArt(id, kind) {
      const a = allyEntById(id), art = window.allyArtOf(id, kind);
      if (!a || !art) return null;
      return castAllyArt(a, id, art);
    },
    worldmap() { openWorldMap(); return 'map'; },
    toTitle() {
      hideAllOverlays();
      if (elHud) elHud.style.display = 'none';
      G.state = 'title';
      elTitle.style.display = 'flex';
      refreshTitle();
      return 'title';
    },
    caveTabsOf(id) { const c = CAVES[id]; return c ? caveTabs(c).map(t => t.id) : []; },
    // 药圃读数：不传 id 返回全部地块 {地块id: {charge, cap, cave}}
    gardenState(gid) {
      const out = {};
      for (const x of gardenList()) out[x.g.id] = { charge: gardenChargeOf(x.g), cap: gardenCapOf(x.g), cave: x.cave.id, pool: gardenPoolOf(x.g).length, ids: gardenPoolOf(x.g) };
      return gid ? (out[gid] || null) : out;
    },
    setGarden(gid, n) { save.gardenCharge = save.gardenCharge || {}; save.gardenCharge[gid] = Math.max(0, Math.min(GARDEN_CAP, n | 0)); save.gardenTick = 0; return save.gardenCharge[gid]; },
    transplant(silent) { const p = autoTransplant(!!silent); return p.map(m => m.id); },
    harvest(gid) {
      const x = gardenList().find(y => y.g.id === gid);
      if (!x) return null;
      const before = Object.assign({}, save.inventory);
      pickGarden(x.cave, gid);
      const delta = {};
      for (const k in save.inventory) if ((save.inventory[k] || 0) !== (before[k] || 0)) delta[k] = (save.inventory[k] || 0) - (before[k] || 0);
      return delta;
    },
    skipStory() { let n = 0; while (G.state === 'dialog' && !G.dialogIsChoice && n < 80) { advanceDialog(); n++; } return n; },
    // 主画布剧情层探针：__FR 仍只做转发，状态真源留在 js/storyStage.js
    storyStage() { return window.StoryStage ? window.StoryStage.state() : null; },
    storyStageForce(on) { if (window.StoryStage) window.StoryStage.force = !!on; return !!(window.StoryStage && window.StoryStage.force); },
    storyStageStart(id) {
      const lines = (window.MAP_STORIES && window.MAP_STORIES[id]) || [];
      return !!(window.StoryStage && window.StoryStage.start(id, lines, () => { G.state = 'play'; last = performance.now(); }));
    },
    storyStageTick(dt) { return !!(window.StoryStage && window.StoryStage.tick(dt)); },
    storyStageSkip() { return !!(window.StoryStage && window.StoryStage.skip()); },
    muteStory(on) { G.storyMute = !!on; if (on) this.skipStory(); return !!G.storyMute; },
    storyMuted() { return !!G.storyMute; },
    enterMap(id, diff) { if (!save.unlocked.includes(id)) save.unlocked.push(id); startMap(id, diff); return G.mapId; },
    // 战斗字幕（原著字幕条）探针：读 #bsub 当前状态；可手动触发进程键 / 战况小字（验收切换用）
    bsub() {
      const b = G.bsub || {};
      const el = document.getElementById('bsub');
      const q = s => (el && el.querySelector(s) ? el.querySelector(s).textContent : '');
      return {
        map: b.map || null, open: !!b.open, shown: b.shown || 0,
        on: !!(el && el.classList.contains('on')), boss: !!(el && el.classList.contains('boss')),
        noteOn: !!(el && el.classList.contains('note')),
        who: q('.bsub-who'), text: q('.bsub-t'), ref: q('.bsub-ref'), note: q('.bsub-note'),
        cur: b.cur ? Object.assign({}, b.cur) : null, used: Object.assign({}, b.used || {})
      };
    },
    bsubFire(ev, bossName) { return battleSub(ev || 'open', { boss: bossName || '' }); },
    bsubNote(text) { return bsubNote(text || '测试战况'); },
    bsubHide() { bsubHide(); return true; },
    // 天时 · 三关试炼 · 伏诛演出（20261219I）探针
    weather() {
      const w = G.weather;
      return w ? { id: w.id, name: w.name, tag: w.tag, short: w.short, desc: w.desc } : null;
    },
    setWeather(id) {
      const w = window.weatherById ? window.weatherById(id) : null;
      G.weather = w || null;
      renderWeather();
      return w ? w.id : null;
    },
    trialInfo() {
      const m = G.map || null;
      const tg = m ? trialGoalsFor(m) : null;
      const tr = save.trials && m ? save.trials[m.id] : null;
      return {
        map: m ? m.id : null, family: tg ? tg.fam : null, par: tg ? tg.par : 0,
        goal: tg ? Object.assign({}, tg.goal) : null,
        stats: G.stats ? Object.assign({}, G.stats) : null,
        result: G.trialResult ? JSON.parse(JSON.stringify(G.trialResult)) : null,
        saved: tr ? { m: tr.m | 0, bestT: +tr.bestT || 0 } : null,
        starsOn: !!elVictoryTrial && elVictoryTrial.style.display !== 'none' && elVictoryTrial.innerHTML.length > 0
      };
    },
    trialStats() { return G.stats ? Object.assign({}, G.stats) : null; },
    // 直接吃一下（验收「无伤星」与天时增伤用）：走真实 hitPlayer，不吃无敌帧
    rawHit(dmg) {
      if (!G.player) return null;
      G.player.iv = 0;
      const hp0 = G.player.hp;
      hitPlayer(dmg == null ? 10 : dmg, { n: '测试' }, null);
      return { hp0: +hp0.toFixed(1), hp: +G.player.hp.toFixed(1), taken: +(hp0 - G.player.hp).toFixed(1), stats: G.stats ? Object.assign({}, G.stats) : null };
    },
    killScene() {
      const on = !!(elKillScene && elKillScene.classList.contains('on'));
      return {
        on: on, name: elKillName ? elKillName.textContent : '', quote: elKillQuote ? elKillQuote.textContent : '',
        hasDom: !!elKillScene, cls: elKillScene ? elKillScene.className : ''
      };
    },
    weatherTag() { return elWeatherTag ? { on: elWeatherTag.classList.contains('on'), text: elWeatherTag.textContent, title: elWeatherTag.title, color: elWeatherTag.style.color } : null; },
    // 玩法第二批（20261219J）探针：功法觉醒 / 流派共鸣 / 本命法相
    awakenInfo() {
      const p = G.player;
      const list = [];
      if (p && p.skills) for (const id in p.skills) {
        const s = window.skillById ? window.skillById(id) : null;
        if (!s) continue;
        const cap = window.skillCapById ? window.skillCapById(id, p.level || 1) : (s.max || 0);
        const info = window.awakenInfoOf ? window.awakenInfoOf(s) : null;
        list.push({ id: id, lv: p.skills[id] || 0, cap: cap, on: isAwakened(id), name: info ? info.name : '', desc: info ? info.desc : '' });
      }
      return { saved: Object.keys(save.awakens || {}), list: list };
    },
    checkAwakenNow() { return checkAwakens(); },
    setAwaken(id) { if (!save.awakens) save.awakens = {}; save.awakens[id] = 1; return true; },
    clearAwakens() { save.awakens = {}; return true; },
    resonances() { return activeResonances().map(r => ({ id: r.id, res: r.res, count: r.count, desc: r.desc, bonus: Object.assign({}, r.bonus) })); },
    charms() { return { dmg: charmBonus('dmg'), atkSpd: charmBonus('atkSpd'), crit: charmBonus('crit'), armor: charmBonus('armor'), maxhp: charmBonus('maxhp'), shaGain: charmBonus('shaGain'), phases: phaseCount() }; },
    charmBonus(k) { return charmBonus(k); },
    combatNums() { return { dmgMul: +dmgMul().toFixed(4), atkMul: +atkMul().toFixed(4), crit: +critChance().toFixed(4), armor: +armorRate().toFixed(4), maxhp: G.player ? G.player.maxhp : 0 }; },
    renderCharmsNow() { renderCharms(); return elSchoolTag ? elSchoolTag.textContent : ''; },
    schoolTag() { return elSchoolTag ? { on: elSchoolTag.classList.contains('on'), text: elSchoolTag.textContent, title: elSchoolTag.title } : null; },
    phaseInfo() { return { n: phaseCount(), cd: +(G.phaseCd || 0).toFixed(2), strikes: G.phaseStrikes || 0, fresh: G.phaseNew ? Object.assign({}, G.phaseNew) : null, saved: Object.keys(save.phases || {}) }; },
    phaseStrike() { return doPhaseStrike(); },
    resetPhases() { save.phases = {}; G.phaseNew = null; renderCharms(); return true; },
    victoryPhase() {
      return elVictoryPhase ? { shown: elVictoryPhase.style.display !== 'none' && elVictoryPhase.innerHTML.length > 0, text: elVictoryPhase.textContent } : null;
    },
    // 只开战前面板（不进图）：验「属性签 + 此间之敌多属…」那一屏
    prefight(id, diff) { if (!save.unlocked.includes(id)) save.unlocked.push(id); beginMap(id, diff); return G.state; },
    time() { return +(G.time || 0).toFixed(2); },
    // 直接摆局时：验「45 秒第一波精英」这类到点事件，靠 ticks 攒时间会被对话/升级打断
    setTime(t) { G.time = Math.max(0, +t || 0); return G.time; },
    teleport(x, y) { if (G.player) { G.player.x = x; G.player.y = y; return { x: G.player.x, y: G.player.y }; } return null; },
    coop() { return G.partner ? { x: Math.round(G.partner.x), y: Math.round(G.partner.y), tx: Math.round(G.partner.tx), ty: Math.round(G.partner.ty), shown: !!G.partner.shown, map: G.partner.map, myMap: (G.mapId || (G.map && G.map.id)) || null, name: G.partner.name, level: G.partner.level } : null; },
    coopSend() { if (window.Coop) window.Coop.sendState(); return true; },
    coopTick(n) { const k = n || 1; for (let i = 0; i < k; i++) if (window.Coop) window.Coop.update(0.05); return true; },
    // ---- 联机 P3 测试钩子（房主权威共怪）----
    coopRole() { return G.coopRole; },
    // 测试用：强制走一次真实开火链路（fireWeapons → fireActive → pushBullet → Coop.queueFx）
    fireOnce() { if (G.state === 'play' && G.player) { fireWeapons(1e6); return G.bullets.length; } return -1; },
    fxCount() { return (G.fxBullets || []).length; },
    coopApplyDlg: coopApplyDlg, coopApplyPause: coopApplyPause, grantEncShare: grantEncShare,
    encCount(id) { return (save.inventory || {})[id] || 0; },
    frozen() { return !!G.coopFrozen; },
    setFrozen(v) { G.coopFrozen = !!v; return G.coopFrozen; },
    // 对话同步 / 暂停同步的测试入口
    showLines(lines, onEnd, id) { showLines(lines, onEnd || null, id || null); return G.dialogIdx; },
    advanceDialog() { advanceDialog(); return G.dialogIdx; },
    pickChoice(v) { return pickChoice(v); },
    // ---- 赌局（P1-4）----
    stakeForce(on) { window.__CSJ_STAKE_FORCE__ = !!on; return !!window.__CSJ_STAKE_FORCE__; },
    // 修为经验：赌局「折修为」要能验，得有个能摆数的口子（只动经验，不动境界）
    setXp(n) { const c = save.cultivate || (save.cultivate = { level: 1, xp: 0, skills: {} }); c.xp = Math.max(0, n | 0); writeSave(); return c.xp; },
    saveXp() { return (save.cultivate && save.cultivate.xp) || 0; },
    bagCount(id) { return save.inventory[id] || 0; },
    stakeLog() { return Object.keys(save.stakeLog || {}); },
    stakeClear() { save.stakeLog = {}; writeSave(); return this.stakeLog(); },
    stakeTianlan() { return stakeTianlan(null) === false ? false : true; },
    stakeAuction(mapId) {
      const m = MAPS.find(x => x.id === mapId) || { name: '坊市', mats: [] };
      return stakeAuction(m, null) === false ? false : true;
    },
    stakeBarter(mapId) {
      const m = MAPS.find(x => x.id === mapId) || { name: '坊市', mats: [] };
      return stakeBarter(m, null) === false ? false : true;
    },
    stakeMarket(mapId) { const m = MAPS.find(x => x.id === mapId); return marketStake(m, null); },
    auctionMaps() { return Object.keys(AUCTION_MAPS); },
    barterMaps() { return Object.keys(BARTER_MAPS); },
    dialogState() { return { state: G.state, idx: G.dialogIdx, n: G.dialogLines ? G.dialogLines.length : 0, synced: !!G.dialogSynced, choice: !!G.dialogIsChoice, choiceOpts: G.dialogChoiceOpts ? G.dialogChoiceOpts.map(o => o.t) : null }; },
    settleBubble: settleBubble, settleMate: settleMate,
    settle() { return G.settle ? { x: G.settle.x, y: G.settle.y, mx: G.settle.mx, my: G.settle.my, shown: G.settle.mShown, myBub: G.settle.myBub.length, mateBub: G.settle.mateBub.length } : null; },
    pause() { doPause(); return G.state; },
    resume() { doResume(); return G.state; },
    coopShared() { return !!G.coopShared; },
    mapName(id) { const m = MAPS.find(x => x.id === id); return m ? m.name : String(id); },
    setRole(r) { G.coopRole = r; return G.coopRole; },
    remoteCount() { return G.enemies.filter(e => e._remote).length; },
    localCount() { return G.enemies.filter(e => !e._remote).length; },
    firstEnemyId() { for (const e of G.enemies) if (!e._remote) return e._id; return null; },
    bossId() { return G.boss ? G.boss._id : null; },
    enemyHp(id) { const e = G.enemies.find(x => x._id === id) || (G.boss && G.boss._id === id ? G.boss : null); return e ? Math.round(e.hp) : null; },
    setEnemyHp(id, hp) { const e = G.enemies.find(x => x._id === id) || (G.boss && G.boss._id === id ? G.boss : null); if (e) { e.hp = hp; return Math.round(e.hp); } return null; },
    enemyMeta(id) { const e = G.enemies.find(x => x._id === id) || (G.boss && G.boss._id === id ? G.boss : null); return e ? { type: e.type, hp: Math.round(e.hp), maxhp: Math.round(e.maxhp), remote: !!e._remote, x: Math.round(e.x), y: Math.round(e.y) } : null; },
    damageEnemyById(id, d, o) { const e = G.enemies.find(x => x._id === id) || (G.boss && G.boss._id === id ? G.boss : null); if (e) { damageEnemy(e, d, o || undefined); return Math.round(e.hp); } return null; },
    reportHit(id, d) { if (window.Coop) window.Coop.reportHit(id, d); return true; },
    simPartnerHurt(d) { if (window.Coop) window.Coop.addPartnerHurt(d); return true; },
    playerHp() { return G.player ? Math.round(G.player.hp) : null; },
    setGod(v) { G.god = !!v; return G.god; },
    hurtSelf(d) { hitPlayer(d); return G.player ? Math.round(G.player.hp) : null; },
    // 带来源的受击（弹反闸门用）：走唯一入口 hitPlayer，src 取场上这只怪 ——
    // 没有 src 就测不到反震 / 蚀 / 定器 / 钟鸣 / 月华这些「打在谁身上」的效果。
    hurtFrom(d, enemyId) {
      const e = allEnemies().find(x => x && x._id === enemyId);
      if (!e) return 'no-such-enemy';
      hitPlayer(d, { n: '测试招' }, e);
      return { hp: Math.round(G.player.hp), eStun: +(e.stunT || 0).toFixed(2), eHp: Math.round(e.hp), eCastT: e.castT == null ? null : +e.castT.toFixed(2), eX: Math.round(e.x), eY: Math.round(e.y) };
    },
    // 元罡盾替身：直接读/写它的 CD，验「18 秒一次」
    proxyState() { return { at: +(G.parry && G.parry.proxyAt || 0).toFixed(2), now: +(G.time || 0).toFixed(2) }; },
    etchState() { return (G.etch || []).map(x => ({ id: x.e && x.e._id, t: +x.t.toFixed(2), dmg: x.dmg })); },
    // 弹反系统探针（verify-parry 用）
    parryState() { return G.parry ? Object.assign({}, G.parry) : null; },
    parryCarrier() { const c = parryCarrier(); return c ? { id: c.itemId, name: c.name, req: c.req, enabled: c.enabled, tier: c.tier } : null; },
    parryEquip(id) { save.equip = save.equip || {}; save.equip.guard = id || null; return save.equip.guard; },
    // 护体法宝探针（verify-guard-gear 用）：包里有什么、槽里是什么、载体认不认得出
    guardState() {
      const items = (window.ITEMS || []).filter(it => it.slot === 'guard');
      return {
        bag: items.filter(it => (save.inventory[it.id] || 0) > 0).map(it => it.id),
        all: items.map(it => ({ id: it.id, name: it.name, req: it.req, rarity: it.rarity })),
        equip: save.equip ? save.equip.guard : null,
        giftGuardAll: !!save.gift_guardAll,
        carrier: (function () { const c = parryCarrier(); return c ? c.name : null; })()
      };
    },
    guardGive(id) {
      const it = Items.get(id);
      if (!it || it.slot !== 'guard') return null;
      save.inventory[id] = (save.inventory[id] || 0) + 1; save.totalItems = (save.totalItems || 0) + 1;
      writeSave(); return save.inventory[id];
    },
    // 道陨代价探针：直接跑一次 deathToll，返回被抽走的清单（不判负、不改战斗状态）
    deathTollTest() {
      const before = {};
      for (const id in save.inventory) if ((save.inventory[id] || 0) > 0) before[id] = save.inventory[id];
      const out = deathToll();
      const lost = {};
      for (const id in before) { const d = before[id] - (save.inventory[id] || 0); if (d > 0) lost[id] = d; }
      return { out: out, lost: lost };
    },
    // 自动开火选靶探针：按当前射程椭圆给一次「现在会打谁」
    aim() {
      const p = G.player; if (!p) return null;
      const e = G.aimE;
      return e ? { id: e._id, name: e.name, elite: !!e.elite, boss: e === G.boss, x: Math.round(e.x), y: Math.round(e.y) } : null;
    },
    aimPick(ax, ay) {
      const p = G.player; if (!p) return null;
      const w = ax || (W / 2 - 20), h = ay || (H / 2 - 20);
      const e = pickTargetIn(w, h);
      return e ? { id: e._id, name: e.name, elite: !!e.elite, boss: e === G.boss, score: Math.round(targetScore(e, Math.hypot(e.x - p.x, e.y - p.y), G.aimE)) } : null;
    },
    parryPress: parryPress, parryRelease: parryRelease,
    // 弹反键位置 / 手感（20261111E）：拖动定位与命中反馈的探针
    parryPos() { return save.parryPos ? Object.assign({}, save.parryPos) : null; },
    parrySetPos(x, y) { save.parryPos = { x: +x, y: +y }; applyParryBtnPos(); return save.parryPos; },
    parryBtnRect() {
      if (!elParryBtn) return null;
      const st = parryStage();
      return { left: elParryBtn.offsetLeft, top: elParryBtn.offsetTop, w: elParryBtn.offsetWidth, h: elParryBtn.offsetHeight, sw: st.clientWidth, sh: st.clientHeight };
    },
    parryVuln() { return G.parry ? { e: !!G.parry.vulnE, t: +(G.parry.vulnT || 0).toFixed(3), chain: G.parry.chain || 0 } : null; },
    // 对决 P1 探针：四色标记是否挂上 / 红招读条 / 闪圈显隐 / 闪身 CD
    duel() {
      const b = G.boss;
      const rt = duelRedTell();
      return {
        on: duelOn(), ver: (window.DUEL && window.DUEL.VERSION) || null,
        boss: b ? { name: b.name, hasDuel: !!b.duel, kitLen: b.kit ? b.kit.skills.length : 0,
          colors: b.duel ? b.duel.colors.slice() : null, red: b.duel ? b.duel.red.slice() : null,
          p2: !!b.phase2, p2Colors: (b.duel && b.duel._p2) ? b.duel._p2.colors.slice() : null,
          eff: duelColorsOf(b) ? duelColorsOf(b).slice() : null,
          seq: b._seq ? { id: b._seq.id, steps: (b._seq.steps || []).slice(), i: b._seq.i, t: +b._seq.t.toFixed(2) } : null } : null,
        redTell: rt ? { col: rt.col, name: rt.duelName || '', t: +rt.t.toFixed(3) } : null,
        dodgeBtn: elDuelDodge ? elDuelDodge.classList.contains('on') : null,
        edge: elDuelRedEdge ? elDuelRedEdge.classList.contains('on') : null,
        dashCd: +(G.dashCd || 0).toFixed(2), dashAt: +(G.dashAt == null ? -99 : G.dashAt).toFixed(2),
        auto: !!G.autoOn, autoK: duelAutoK(),   // 第134轮：大衍挂机自动应对（收益系数：手动 1 / 自动 0.2）
        trashRed: (G.enemies || []).filter(e => e && e.duelRed).length,
        trashWind: (G.enemies || []).filter(e => e && e.duelRed && e.redPhase === 'wind').length,
        slots: (G.enemies || []).filter(e => e && e._slot).length,
        redGap: +Math.max(0, (G._duelTrashGapAt || 0) - G.time).toFixed(2),
        side: G.player ? { t: +((G.player._sideT || 0)).toFixed(2), readyAt: +(G.player._sideReadyAt || 0).toFixed(2), dir: G.player._sideDir ? [G.player._sideDir.x, G.player._sideDir.y] : null } : null,
        // P4 三轮导演：当前阶段 / 轮次 / 补怪计时 / 轮次签（非导演图恒 null）
        dir: G.duel ? { on: !!G.duel.on, phase: G.duel.phase, tag: G.duel.tag, round: G.duel.round, t: +G.duel.t.toFixed(2),
          alive: (G.enemies || []).filter(e => e && !e._dead).length, addT: +(G.duel.addT || 0).toFixed(2),
          rewardXp: G.duel.rewardXp || 0, lastText: G.duel.lastText || '' } : null,
        roundTag: elDuelRound ? { on: elDuelRound.classList.contains('on'), text: elDuelRound.textContent, title: elDuelRound.title } : null
      };
    },
    // 对决 P2 探针：强制 Boss 下一套连段（steps = kit.skills 下标数组；空 = 只读当前状态）/ 读状态
    duelSeq(steps) {
      const b = G.boss; if (!b || !b.duel) return null;
      const st = duelSeqOf(b);
      if (steps && steps.length) {
        st.id = 'T'; st.steps = steps.slice(); st.i = 0; st.t = 0; st.wind = false;
        st.cd = 0; st.cdAfter = 1.5; st.stepGap = 0.3; st.p2 = !!(b.phase2 && b.duel._p2);
      }
      return st ? { id: st.id, steps: (st.steps || []).slice(), i: st.i, t: +st.t.toFixed(2), cd: +st.cd.toFixed(2), blackCd: +st.blackCd.toFixed(2) } : null;
    },
    // 对决 P1 探针：造一次带颜色的来袭，走真实 hitPlayer（mode: none/tap/hold/dodge）
    duelHitTest(dmg, col, mode) {
      const p = G.player; if (!p) return null;
      const pr = G.parry;
      if (mode === 'tap') { pr.state = 'arming'; pr.pressT = G.time; pr.cd = 0; p.iv = 0; }
      else if (mode === 'hold') { pr.state = 'hold'; pr.holdT = 0; pr.shaLow = false; pr.cd = 0; p.iv = 0; }
      else if (mode === 'dodge') { pr.state = 'idle'; p.iv = 0.30; G.dashAt = G.time; }
      else { pr.state = 'idle'; p.iv = 0; }
      const hp0 = p.hp, sha0 = G.sha ? G.sha.v : 0, parry0 = G.stats ? G.stats.parry : 0;
      const par0 = pr.chain || 0;
      hitPlayer(dmg || 300, { n: '测试红招', dcol: col || 'red' }, G.boss);
      return {
        taken: +(hp0 - p.hp).toFixed(1), hp: +p.hp.toFixed(1), sha: G.sha ? +(G.sha.v - sha0).toFixed(1) : 0,
        parried: (G.stats ? G.stats.parry : 0) - parry0, chain: pr.chain || 0, chain0: par0,
        vulnT: +(pr.vulnT || 0).toFixed(2), ward: G.boss ? +(G.boss.ward || 0).toFixed(1) : 0,
        iv: +(p.iv || 0).toFixed(2), edge: +(G.edgeT || 0).toFixed(2), dashCd: +(G.dashCd || 0).toFixed(2),
        autoK: duelAutoK(), st: pr.state, texts: (G.texts || []).map(t => t.text || '').join('|').slice(0, 300),
        err: G.lastErr || ''
      };
    },
    // 20261111I：主循环自保状态。lastError 是手机卡死后唯一能拿到的线索 ——
    // 复现时先看它：有栈 = 某处抛异常（循环已自愈，只丢了一帧）；空 = 是死循环/停摆（看 watchdog）。
    lastError() { return { err: G.lastErr || '', count: _loopErrN, okN: _loopOkN, safeMode: !!G.safeMode, frameReal: +_frameReal.toFixed(1), frameAvg: +_frameAvg.toFixed(1) }; },
    // 画质探针（真机验收 / qa 脚本用）：当前 PR、本图目标、自降 cap、P95 采样。
    quality() {
      return {
        pr: PR, mapId: _curMapId, target: MAP_PR[_curMapId] || 1, cap: prCap(),
        canvas: cv.width + '×' + cv.height, stage: W + '×' + H,
        perf: G.perf ? Object.assign({}, G.perf) : null,
        frameReal: +_frameReal.toFixed(1), frameAvg: +_frameAvg.toFixed(1)
      };
    },
    // 手动锁画质：只写 cap，不改地图目标；传 1 即强制回到历史 1 倍。QA / 用户排障用。
    setPR(n) {
      const v = Math.max(1, Math.min(3, parseFloat(n) || 1));
      try { localStorage.setItem(PR_CAP_KEY, String(v)); } catch (e) {}
      resize();
      return { pr: PR, cap: prCap() };
    },
    // 闸门精确驱动「连错进安全 / 干净帧恢复」，不靠真实 rAF 碰运气（与主循环共用 onLoopClean）。
    injectLoopErr(n) { for (let i = 0; i < Math.min(Math.max(0, n | 0), 100); i++) { _loopErrN++; _loopOkN = 0; } if (_loopErrN > LOOP_ERR_TRIP) G.safeMode = true; return { count: _loopErrN, safeMode: !!G.safeMode }; },
    cleanFrames(n) { for (let i = 0; i < Math.min(Math.max(0, n | 0), 2000); i++) onLoopClean(); return { count: _loopErrN, safeMode: !!G.safeMode, okN: _loopOkN }; },
    // P0 存档对称：键集与五个风险字段，供闸门断言读档不漏、转世清账、生涯累计不清。
    saveDefaultKeys() { return Object.keys(defaultSave()); },
    saveKeys() { return Object.keys(save); },
    saveFields() {
      return JSON.parse(JSON.stringify({ stoneBurned: save.stoneBurned, deathLost: save.deathLost,
        alchemy: save.alchemy, gardenCharge: save.gardenCharge, gardenTick: save.gardenTick,
        allyDead: save.allyDead, allyOwe: save.allyOwe, wushuai: save.wushuai }));
    },
    // 20261111G：爆炸清场 + 无敌帧探针。不按键也能单独验证清场半径内的东西是否被扫掉。
    parryClear() { return parryBlast(); },
    parryIv() { return G.player ? { iv: +(G.player.iv || 0).toFixed(3), grant: +((G.parry && G.parry.ivGrant) || 0).toFixed(3) } : null; },
    parryHitTest(dmg, srcIdx, keepIv) {
      // 造一个「刚刚格开」的场景：arming 态下给一次攻击，返回减伤 / 连反 / 手感数值
      // keepIv=true：保留现有无敌帧（验证「无敌期间仍能弹反、且不掉血」这条链路）
      const c = parryCarrier(); if (!c || !c.tap) return { ok: false, reason: 'no-carrier' };
      const pr = G.parry; pr.state = 'arming'; pr.pressT = G.time;
      if (G.player && !keepIv) G.player.iv = 0;
      const src = (typeof srcIdx === 'number') ? (srcIdx === -1 ? G.boss : G.enemies[srcIdx]) : null;
      const before = G.player ? G.player.hp : 0;
      const eb = src ? { x: src.x, y: src.y } : null;
      hitPlayer(dmg || 60, { n: 'test', fx: 'blade' }, src);
      return {
        ok: true,
        taken: +((before - (G.player ? G.player.hp : 0))).toFixed(1),
        chain: pr.chain,
        hitStop: +(G.hitStop || 0).toFixed(3),
        shake: +(G.shake || 0).toFixed(1),
        vulnT: +(pr.vulnT || 0).toFixed(2),
        stun: src ? +(src.stunT || 0).toFixed(2) : null,
        iv: G.player ? +(G.player.iv || 0).toFixed(2) : null,
        ivGrant: +((pr.ivGrant) || 0).toFixed(2),
        blast: pr.lastBlast ? { kills: pr.lastBlast.kills, wiped: pr.lastBlast.wiped, R: pr.lastBlast.R } : null,
        moved: src && eb ? { dx: +(src.x - eb.x).toFixed(1), dy: +(src.y - eb.y).toFixed(1) } : null
      };
    },
    forcePartner(x, y) { const g = G; if (!g) return false; if (!g.partner) g.partner = { r: 9, name: 't', level: 1, hp: 1, maxhp: 1, map: null, last: 0, shown: false, tx: 0, ty: 0, x: 0, y: 0 }; g.partner.x = x; g.partner.y = y; g.partner.tx = x; g.partner.ty = y; g.partner.shown = true; g.partner.map = (g.mapId || (g.map && g.map.id)); g.partner.last = performance.now(); return true; },
    stepEnemies(dt) { if (G.coopRole === 'host') { updateEnemies(dt || 0.1); return G.enemies.length; } return -1; },
    // ---- 联机 P4 测试钩子（共享战斗结算）----
    gameOver() { gameOver(); return G.state; },
    startOutro() { startOutro(); return G.state; },
    endSent() { return !!G._endSent; },
    // 逻辑视口：射程上限（内切屏幕的椭圆）要靠它算，验收脚本得拿得到
    viewSize() { return { W, H }; },
    // 该功法此刻的射程椭圆两轴：验收时和「实际命中距离」对账用
    rangeAxes(skillId, lv) {
      const RM = window.rangeModel; if (!RM || !G.player) return null;
      const s = window.skillById ? window.skillById(skillId) : null;
      const ri = RM.realmIdx(G.player.level || 1);
      return RM.axes(lv == null ? 1 : lv, s ? s.max : 6, ri, W / 2, H / 2, 1);
    },
    claimedCount() { return G._claimedDrops ? G._claimedDrops.size : 0; },
    hostDrops() {
      const a = G.gems.length + G.herbs.length + G.loot.length;
      return { gems: G.gems.length, herbs: G.herbs.length, loot: G.loot.length, total: a };
    },
    // 掉落池探针：验证「灵界不掉人界低阶成品」与「破境丹不进随机池」
    lootEra() { return inLingjie() ? 'lingjie' : 'renjie'; },
    lootFloor() { return lootMinReq(); },
    lootBand(tier) { return lootReqBand(tier == null ? 2 : tier); },
    simDrop(tier) {
      if (!G.player) return null;
      const n0 = G.loot.length;
      dropLoot(G.player.x, G.player.y, tier == null ? 0 : tier);
      const d = G.loot[G.loot.length - 1];
      return {
        grew: G.loot.length - n0,
        mat: !!(d && d.mat),
        item: (d && d.item) ? d.item.id : null,
        req: (d && d.item) ? (d.item.req || 1) : null
      };
    },
    dropPool(r, minReq, maxReq, tier) {
      const band = lootReqBand(tier == null ? 2 : tier);        // 不传就按当前地图首领那档的境界带
      const floor = (minReq == null) ? band.minReq : minReq;
      const cap = (maxReq == null) ? band.maxReq : maxReq;
      return Items.dropPool(r == null ? 4 : r, { minReq: floor, maxReq: cap })
        .map(i => ({ id: i.id, name: i.name, req: i.req || 1, rarity: i.rarity }));
    },
    dropList() {
      const out = [];
      const push = (arr, kind) => { for (const d of arr) out.push({ id: d._id != null ? d._id : null, kind, x: Math.round(d.x), y: Math.round(d.y), val: d.val, itemId: d.item ? d.item.id : null, remote: !!d._remote }); };
      push(G.gems, 'gem'); push(G.herbs, 'herb'); push(G.loot, 'loot');
      return out;
    },
    grabRemote(id) {
      const all = G.gems.concat(G.herbs, G.loot);
      const d = all.find(x => x._id === id && x._remote);
      if (!d) return 'no remote drop';
      if (d.kind === 'stone') { save.stones = (save.stones || 0) + (d.val || 1); }
      else if (G.gems.indexOf(d) >= 0) gainXp(d.val);
      else if (G.herbs.indexOf(d) >= 0) { if (G.player) G.player.hp = Math.min(G.player.maxhp, G.player.hp + 14); }
      else if (G.loot.indexOf(d) >= 0 && d.item) applyItem(d.item);
      coopClaim(id);
      return 'claimed ' + id;
    },
    // 确定性驱动拾取（绕过后台标签 rAF 节流）：客机用它在镜像掉落上跑真实 updatePickups
    tickPickups(dt) { updatePickups(dt || 0.05); return true; },
    // ---- 联机 P5 测试钩子（打磨：延迟 / 重连提示 / 战利品分成）----
    coopBanner(t) { G._lastBanner = String(t); banner(G._lastBanner); return G._lastBanner; },
    lastBanner() { return G._lastBanner || null; },
    // ---- 联机 P2-3 测试钩子（夹击 / 合击 / 共斗默契）----
    coopTieN() { return (save.coop && save.coop.tie) || 0; },
    coopWinN() { return (save.coop && save.coop.win) || 0; },
    addCoopTie() { addCoopTie(); return (save.coop && save.coop.tie) || 0; },
    addCoopWin() { addCoopWin(); return (save.coop && save.coop.win) || 0; },
    setCoopTie(n) {
      save.coop = save.coop || { tie: 0, win: 0 };
      save.coop.tie = Math.max(0, n | 0); writeSave();
      return save.coop.tie;
    },
    // 手动标一次命中：测夹击不用真连网 —— 判定本身是纯逻辑，跟谁发的包没关系
    coopMark(id, partner) {
      const e = G.enemies.find(x => x._id === id) || (G.boss && G.boss._id === id ? G.boss : null);
      if (!e) return null;
      damageEnemy(e, 1, { src: partner ? 'partner' : undefined, silentText: true });
      return { hp: Math.round(e.hp), cross: Math.round((e._cross || 0) - G.time), mark: e._hitMark || null };
    },
    crossOf(id) {
      const e = G.enemies.find(x => x._id === id) || (G.boss && G.boss._id === id ? G.boss : null);
      if (!e) return null;
      return { cross: Math.round(((e._cross || 0) - G.time) * 100) / 100, mark: e._hitMark || null, ward: Math.round(e.ward || 0), hp: Math.round(e.hp), maxhp: Math.round(e.maxhp), elite: !!e.elite, boss: !!e.boss };
    },
    // 给某只怪挂一层护体灵光（测「夹击破罩更快」需要一只带罩的靶子）
    setWard(id, frac) {
      const e = G.enemies.find(x => x._id === id) || (G.boss && G.boss._id === id ? G.boss : null);
      if (!e) return null;
      e.wardMax = Math.max(1, (e.maxhp || 1) * (frac || 0.14)); e.ward = e.wardMax; e.wardT = 0;
      return { ward: Math.round(e.ward), wardMax: Math.round(e.wardMax) };
    },
    // 直接触发一次合击（不走「交替命中 4 次」那条路，单测合击效果与冷却）
    tieFire(id) { return (window.Coop && window.Coop.fireTieById) ? window.Coop.fireTieById(id) : null; },
    tieState() { return (window.Coop && window.Coop.tieState) ? window.Coop.tieState() : null; },
    // 批次 8 · 同行纪探针：账本一行 / 档位 / 每帧那个 CD 乘数 / 本命绝学当前冷却 / 生死台账
    bond(id) { return bondOf(id); },
    bondCd(id) { return bondCdMul(id); },
    bondTiers() { return BOND_TIERS.map(t => ({ n: t.n, label: t.label, cd: t.cd, back: t.back })); },
    togetherRows() {
      return togetherRows().map(r => ({
        id: r.id, name: r.name, n: r.b.n, down: r.b.down, label: r.b.label,
        tier: r.b.tier, map: r.b.map, year: r.b.year
      }));
    },
    setTogether(id, n, down, map) {
      const r = togetherOf(id);
      r.n = Math.max(0, n | 0);
      if (down != null) r.down = Math.max(0, down | 0);
      if (map != null) { r.map = String(map); r.year = Math.floor(curYear()); }
      writeSave();
      return bondOf(id);
    },
    allySkCd() {
      return {
        pet: (G.pet && G.pet.skCd != null) ? +G.pet.skCd.toFixed(3) : null,
        mate: (G.mate && G.mate.skCd != null) ? +G.mate.skCd.toFixed(3) : null
      };
    },
    allyDeadMap() { return Object.assign({}, save.allyDead || {}); },
    setAllyDead(id) {
      if (!save.allyDead) save.allyDead = {};
      save.allyDead[id] = Date.now();
      if (save.allyOwe) delete save.allyOwe[id];
      writeSave();
      return true;
    },
    giveMate(id) {
      if (!Array.isArray(save.mates)) save.mates = [];
      if (save.mates.indexOf(id) < 0) save.mates.push(id);
      save.mate = id; writeSave(); return save.mate;
    },
    // 不带随行者：setPet 是开关式的，闸门里要明确「场上没有随行」这一步
    clearAlly() { save.pet = null; save.mate = null; G.pet = null; G.mate = null; writeSave(); return true; },
    // 让随行者真挨一下（走 hurtAlly 这条唯一入口，殒落台账与 killAlly 全都会走）
    hitAlly(dmg) {
      if (G.pet) hurtAlly(G.pet, dmg);
      if (G.mate) hurtAlly(G.mate, dmg);
      return { petDead: !!(G.pet && G.pet.dead), mateDead: !!(G.mate && G.mate.dead) };
    },
    // 联机模块（coop.js）画合击那一下要用的两件飘字入口 / 屏震。
    // 当前皮肤不在这里另开一个 skin 钩子 —— 别处已有 __FR.skin(name)，重复定义会互相盖掉。
    spawnText(x, y, t, c, s, o) { spawnText(x, y, t, c, s, o); return true; },
    shake(v) { G.shake = Math.max(G.shake, v || 4); return G.shake; },
    latency() { return window.Coop ? window.Coop.latency() : 0; },
    link() { return window.Coop ? window.Coop.link() : null; },
    partnerInfo() {
      const pt = G.partner;
      return pt ? { shown: !!pt.shown, hp: Math.round(pt.hp), maxhp: Math.round(pt.maxhp), level: pt.level || 1, name: pt.name, down: !!pt.down, st: pt.st || 'play', x: Math.round(pt.x), y: Math.round(pt.y) } : null;
    },
    agePartner(ms) { if (G.partner) { G.partner.last -= (ms || 0); return true; } return false; },
    applyShare(o) {
      if (!G.player || !o) return null;
      if (o.xp) gainXp(o.xp);
      if (o.stones) save.stones = (save.stones || 0) + o.stones;
      if (o.hp) G.player.hp = Math.min(G.player.maxhp, G.player.hp + o.hp);
      // P6：Boss 收尾的道具也分一份（走与房主一致的入口：功法学会、材料计数、其余入袋）
      let nItems = 0;
      for (const id of (o.items || [])) {
        const it = window.Items ? window.Items.get(id) : null;
        if (!it) continue;
        applyItem(it, { silent: true, noRun: true });
        nItems++;
      }
      const tip = [];
      if (o.stones) tip.push('+' + o.stones + ' 灵石');
      if (nItems) tip.push('+' + nItems + ' 件道具');
      if (tip.length) spawnText(G.player.x, G.player.y - 42, '队友分成 ' + tip.join(' '), '#ffd24a', 14);
      return { stones: save.stones || 0, xp: G.player.xp, hp: Math.round(G.player.hp), items: nItems, totalItems: save.totalItems || 0 };
    },
    collectAll() { return collectAllPickups(); },
    // ---- 联机 P6 测试钩子（死亡观战 / 救援复活 / 战利品道具分成）----
    goDown() { coopDown(); return G.state; },
    revive(pct) { revivePlayer(pct); return G.state; },
    downState() { return { state: G.state, down: G.state === 'down', downT: +G.downT.toFixed(2), rescueT: +G.rescueT.toFixed(2) }; },
    partnerDown() { return !!(G.partner && G.partner.down); },
    tickDown(dt) { if (G.state === 'down') updateDown(dt || 0.05); return G.state; },
    setDownT(v) { G.downT = v; return G.downT; },
    tickRescue(dt, near) { tickRescue(dt || 0.05, !!near); return +G.rescueT.toFixed(2); },
    addBag(id, k) {
      const it = Items.get(id); if (!it) return 0;
      for (let i = 0; i < (k || 1); i++) addToBag(it, { silent: true });
      return save.inventory[id] || 0;
    },
    forcePing() { if (window.Coop) window.Coop.tickSend(1.1); return true; },
    addDrop(kind, val) {
      const px = G.player ? G.player.x + 30 : 0, py = G.player ? G.player.y : 0;
      if (kind === 'stone') G.gems.push({ x: px, y: py, r: 5, val: val || 10, kind: 'stone', _id: null });
      else if (kind === 'herb') G.herbs.push({ x: px, y: py, r: 6, _id: null });
      else G.gems.push({ x: px, y: py, r: 5, val: val || 5, _id: null });
      return G.gems.length + G.herbs.length + G.loot.length;
    },
    stats() { return { stones: save.stones || 0, xp: G.player ? G.player.xp : 0, level: G.player ? G.player.level : 0, kills: G.kills, state: G.state, totalItems: save.totalItems || 0 }; },
    pickDiff(mapId) { openDiffPick(mapId); return G.diffPick; },
    takeDiff(id) { const m = G.diffPick; if (!m) return 'no map'; startMap(m, id); return id; },
    diffs() { return DIFFICULTIES.map(d => d.id); },
    // ---- 难度词缀（P1-5）：验「这一档挂的是哪几条、效果有没有真的落到运行时」 ----
    affix() {
      const A = G.affix || { list: [] };
      return {
        ids: A.ids || [], names: (A.list || []).map(a => a.name),
        packMul: A.packMul || 1, shaGain: A.shaGain || 1,
        eliteAt: A.eliteAt || null, elitePair: !!A.elitePair,
        wardAll: !!A.wardAll, wardFrac: A.wardFrac || 0,
        attrBias: A.attrBias || null,
        nextEliteT: G.nextEliteT
      };
    },
    // 境界压制（P2-1）：给闸门读「这一局到底有没有压起来、压了多少」
    pressure() {
      const pr = pressureInfo();
      const pLv = (G.player && G.player.level) || 1;
      return {
        on: pr.on, gap: pr.gap,
        eSpd: +pr.spd.toFixed(3), eCast: +pr.cast.toFixed(3),
        pLv: pLv, mapLv: mapLv(),
        pMajor: pr.pMajor, mMajor: pr.mMajor,
        pIdx: realmMajorIdx(pLv), mIdx: realmMajorIdx(mapLv()),
        tag: pr.tag,
        hudTag: (elMapName && elMapName.textContent) || ''
      };
    },
    pressureOf(pLv, mLv) { const p = pressureOf(pLv, mLv); return { on: p.on, gap: p.gap, eSpd: +p.spd.toFixed(3), eCast: +p.cast.toFixed(3), tag: p.tag, pMajor: p.pMajor, mMajor: p.mMajor }; },
    realmLadder() { return realmLadder().slice(); },
    // 行脚札记（P2-4）
    openJournal() { openJournal(); return G.state; },
    journal() {
      const all = MAPS.filter(m => m && m.id);
      const st = all.map(m => ({ id: m.id, name: m.name, arc: m.arc || 'X', state: jnState(m.id), hasCodex: !!jnCodex(m.id) }));
      return {
        n: all.length,
        seen: st.filter(x => x.state !== 'locked').length,
        full: st.filter(x => x.state === 'full').length,
        arcs: (window.MAP_ARCS || []).length,
        rows: st
      };
    },
    journalBody(id) { const m = MAPS.find(x => x.id === id); return m ? jnBodyHtml(m) : null; },
    journalLoaded() { return !!window.JOURNAL_DATA; },
    journalLoad() { ensureJournal(() => {}); return !!window.JOURNAL_DATA; },
    jnToggle(id) {
      const row = elJnList && elJnList.querySelector('[data-jn="' + id + '"]');
      if (!row) return null;
      row.classList.add('open');
      fillJnBody(row);
      const body = row.querySelector('.jn-body');
      return { open: row.classList.contains('open'), len: body ? body.innerHTML.length : 0, locked: row.classList.contains('locked') };
    },
    diffWords(id) { return (diffById(id) || {}).words || null; },
    // ---- 属性 / 克制 / 护体灵光（P1-2） ----
    attrCn(a) { return ATTR_CN[a] || a; },
    enemyAttr(typeOrKind) {
      if (ENEMY_ATTR[typeOrKind]) return ENEMY_ATTR[typeOrKind];
      return bossAttr(typeOrKind);
    },
    counter(atkAttr, defAttr) { return (COUNTER[atkAttr] || {})[defAttr] || 1; },
    skillAttr(id) { const s = window.skillById ? window.skillById(id) : null; return s ? (s.attr || 'wu') : null; },
    skillAttrTable() { return (window.SKILLS || []).map(s => ({ id: s.id, name: s.name, attr: s.attr || 'wu' })); },
    // 钉血木桩：造一只指定属性 / 有无罩的怪，打一下看落多少（只测倍率，不测刷怪速率）
    dummy(opts) {
      const o = opts || {};
      const hp = o.hp || 1e9;
      const e = {
        _id: ++enemySeq, type: o.type || 'wolf', x: (G.player ? G.player.x : 0) + 60, y: G.player ? G.player.y : 0,
        hp, maxhp: hp, spd: 0, dmg: 0, r: 9, xpVal: 0, spr: 'wolf', hitFlash: 0, t: 0, _orbCd: {},
        attr: o.attr || null
      };
      if (o.ward) { e.wardMax = hp * o.ward; e.ward = e.wardMax; }
      G.enemies.push(e);
      return e._id;
    },
    hitDummy(id, dmg, opts) {
      const e = G.enemies.find(x => x._id === id); if (!e) return null;
      const before = e.hp;
      damageEnemy(e, dmg, Object.assign({ silentText: true }, opts || {}));
      return { dealt: +(before - e.hp).toFixed(3), ward: e.ward == null ? null : +e.ward.toFixed(3), wardMax: e.wardMax || 0, wardT: e.wardT || 0 };
    },
    clearDummy() { G.enemies = G.enemies.filter(e => !e._dummy); return G.enemies.length; },
    // 清场：闸门要量「同一只怪在压制前后差多少」，得先把随机刷出来的那批清掉，只留自己放的那只
    clearEnemies() { G.enemies = []; return 0; },
    bossWard() {
      const b = G.boss;
      return b ? { name: b.name, kind: b.kind, attr: attrOf(b), ward: Math.round(b.ward || 0), wardMax: Math.round(b.wardMax || 0), brokeAt: b.wardT || 0 } : null;
    },
    // 洞府直冲 / 调试口：把 Boss 的罩清零（验「破罩后吃满伤」用）
    stripWard() { if (G.boss) { G.boss.ward = 0; G.boss.wardT = G.time + WARD_SEC; } return this.bossWard(); },
    // ---- 扫荡 / 掉落增幅（qa/verify-alchdrop 用来核产量与扣费） ----
    openDiff(mapId) { openDiffPick(mapId); return G.state; },
    sweepChipText() { const el = document.querySelector('.dc-sweep'); return el ? el.innerText.replace(/\n/g, ' ') : null; },
    sweepCost() { return sweepCost(); },
    sweepFloor() { return SWEEP_FLOOR; },
    sweepTimes() { return SWEEP_N; },
    sweep(mapId, diffId) { return sweepMap(mapId, diffId); },
    alchBase(mapId, diffId) {
      const p = buildAlchPlan(mapId, diffById(diffId), 0);
      return p ? p.reduce((a, x) => a + x[1], 0) : 0;
    },
    alchBonusRange(diffId) {
      const di = Math.max(0, DIFFICULTIES.indexOf(diffById(diffId)));
      const dm = ALCH_DIFF_BONUS[Math.min(di, ALCH_DIFF_BONUS.length - 1)];
      return [dm, 3 * dm];
    },
    diffClearOf(mapId) { return Object.assign({}, save.diffClear[mapId] || {}); },
    // ---- 际遇 / 支线 ----
    encounterList() { return ENCOUNTERS.map(e => ({ id: e.id, map: e.map, name: e.name, unlock: e.unlock || null, repeat: !!e.repeat, cond: e.cond || null })); },
    encountersOnMap() { return G.npcs.map(x => ({ id: x.def.id, name: x.def.name, x: Math.round(x.x), y: Math.round(x.y) })); },
    encHere() { return encListOnMap().filter(encCondOk).map(e => e.id); },
    spawnEnc(id) {
      const d = ENCOUNTERS.find(e => e.id === id);
      if (!d) return 'no enc';
      if (G.mapId !== d.map) return 'wrong map:' + d.map;
      return spawnEncounter(d) ? d.id : 'fail';
    },
    nearestEnc() { const x = G.npcs[0]; return x ? x.def.id : null; },
    walkToEnc() { const x = G.npcs[0]; if (!x || !G.player) return 'no npc'; G.player.x = x.x; G.player.y = x.y + 1; return x.def.id; },
    talkEnc() { const x = G.npcs[0]; if (!x) return 'no npc'; talkEncounter(x); return x.def.id; },
    meetEnc(id) { const d = ENCOUNTERS.find(e => e.id === id); if (!d) return 'no enc'; meetEncounter(d); return d.id; },
    met() { return (save.met || []).slice(); },
    sideMaps() { return MAPS.filter(m => m.side).map(m => ({ id: m.id, name: m.name, on: save.unlocked.indexOf(m.id) >= 0, done: save.cleared.indexOf(m.id) >= 0 })); },
    unlockSide(id) {
      const m = MAPS.find(x => x.id === id && x.side);
      if (!m) return 'no side map';
      if (save.unlocked.indexOf(id) < 0) save.unlocked.push(id);
      writeSave(); renderWorldMap();
      return id;
    },
    // ---- 背包 / 重复装备 ----
    addItem(id, k) {
      const it = Items.get(id);
      if (!it) return 'no item';
      for (let i = 0; i < (k || 1); i++) addToBag(it, { silent: true });
      writeSave();
      if (G.state === 'cave') renderCave(); else if (G.state === 'shop') renderShop();
      return save.inventory[id] || 0;
    },
    bagCount(id) { return save.inventory[id] || 0; },
    // 储物袋服用消耗品（逆丹诀回丹等断言用）：返回这次实际扣了几枚
    useBag(id) { const before = save.inventory[id] || 0; useItemFromBag(id); return { before: before, after: save.inventory[id] || 0, used: before - (save.inventory[id] || 0) }; },
    dropItem(id, k) {
      const n = save.inventory[id] || 0; if (!n) return 0;
      const take = Math.min(n, Math.max(1, k || n));
      save.inventory[id] = n - take;
      if (save.inventory[id] <= 0) delete save.inventory[id];
      if (save.totalItems > 0) save.totalItems = Math.max(0, save.totalItems - take);
      writeSave();
      if (G.state === 'cave') renderCave(); else if (G.state === 'shop') renderShop();
      return save.inventory[id] || 0;
    },
    // ---- 灵宠 / 同伴 / 突破 / 封印 / 追逃 ----
    pets() { normalizePets(); return { owned: JSON.parse(JSON.stringify(save.pets || [])), active: save.pet || null, cap: petCap(), bag: petBagName() }; },
    setPet(id) { if (id && !petEntry(id)) return 'no pet'; setPet(id); return save.pet; },
    addPet(id) { return addPet(id); },
    releasePet(id) { const gone = releasePet(id); return (save.pets || []).length; },
    // 批次 9 · 放生探针：requestRelease 走真实的两段式入口，goneRows 读故交册
    requestRelease(id) { return requestRelease(id); },
    releaseArm() { return G._releaseArm ? Object.assign({}, G._releaseArm) : null; },
    clearReleaseArm() { G._releaseArm = null; return true; },
    goneRows() { return goneRows(); },
    petLv(id) { return petLv(id); },
    petRoom() { return petRoom(); },
    eggs() { return eggRows(); },
    hatchEgg(id) { return hatchEgg(id); },
    feed(on) { if (!save.petFeed) save.petFeed = { on: false, t: 0 }; save.petFeed.on = !!on; save.petFeed.t = 0; writeSave(); return save.petFeed.on; },
    feedTick(dt) { tickPetFeed(dt || 20); return { on: !!(save.petFeed && save.petFeed.on), stones: save.stones || 0, siling: save.inventory['m_siling'] || 0 }; },
    mates() { return { owned: (save.mates || []).slice(), active: save.mate || null, defs: (window.MATES || []).map(m => m.id) }; },
    addMate(id) { return addMate(id); },
    setMate(id) { setMate(id); return save.mate; },
    // ---- 厉飞雨·双身份化名系统（P0-1）----
    identity() { return save.identity; },
    setIdentity(id) { setIdentity(id); return save.identity; },
    rep() { return { black: save.repBlack || 0, white: save.repWhite || 0 }; },
    setRep(black, white) { save.repBlack = black || 0; save.repWhite = white || 0; return void 0; },
    checkHeibaiAch() { checkHeibaiAch(); return (save.ach || {}).heibai === true; },
    liUnlocked() { return !!save.liUnlocked; },
    greenLiquid() { return save.greenLiquid || 0; },
    setGreen(v) { save.greenLiquid = v || 0; return save.greenLiquid; },
    cul() { const r = (save.greenLiquid || 0) > 0 && save.pet ? (save.greenLiquid--, petGainXp(save.pet, 120), true) : false; return r; },
    // ---- 药圃 · 掌天瓶催千年（P1-1 经营闭环）----
    gardenPlots() {
      return gardenList().map(x => ({
        cave: x.cave.id, plot: x.g.id, name: x.g.name,
        owned: (save.caves || []).indexOf(x.cave.id) >= 0,
        pool: gardenPoolOf(x.g).length,
        charge: gardenChargeOf(x.g), cap: gardenCapOf(x.g),
        qian: gardenQianOf(x.g), qianT: +gardenQianT(x.g).toFixed(2), ready: gardenQianReady(x.g)
      }));
    },
    dropGreen(caveId, gid) { return dropGreen(caveId, gid); },
    pickGarden(caveId, gid) { pickGarden(CAVES[caveId], gid); return { qian: save.inventory['m_qianlingyao'] || 0 }; },
    // 把某畦的千年计时直接推到差一点 / 到位（省掉真打 20 秒的墙钟）
    setQianT(gid, sec) { save.gardenQianT = save.gardenQianT || {}; save.gardenQianT[gid] = Math.max(0, +sec || 0); return gardenQianT({ id: gid }); },
    qianSec() { return QIAN_SEC; },
    herbQian() { return save.inventory['m_qianlingyao'] || 0; },
    setHerbQian(n) { save.inventory['m_qianlingyao'] = Math.max(0, n | 0); if (!save.inventory['m_qianlingyao']) delete save.inventory['m_qianlingyao']; return this.herbQian(); },
    // ---- 高光纪年卡（P1-3）----
    chronicleIds() { return window.Chronicle ? window.Chronicle.ids() : []; },
    chronicleSeen(id) { return storySeen('chron:' + id); },
    chronicleState() { return window.Chronicle ? { active: window.Chronicle.active(), shot: window.Chronicle.shot() } : null; },
    chronicleStep() { return window.Chronicle ? window.Chronicle.step() : false; },
    chronicleStop() { if (window.Chronicle) window.Chronicle.stop(); return !!window.Chronicle; },
    // 走真实入口（含 seen 闸门与记账）：第二次调用同一张应返回 false
    chronicleFire(id) {
      const was = window.__CSJ_CHRONICLE_FORCE__;
      window.__CSJ_CHRONICLE_FORCE__ = true;
      const r = chroniclePlay(id);
      window.__CSJ_CHRONICLE_FORCE__ = was;
      return r;
    },
    // 跳过 available() 的前置判定，直接把某张卡拉出来演（QA 用）
    chronicleOpen(id) {
      if (!window.Chronicle) return { played: false };
      window.__CSJ_CHRONICLE_FORCE__ = true;
      const played = window.Chronicle.play(id, null);
      window.__CSJ_CHRONICLE_FORCE__ = false;
      return { played: played, shot: window.Chronicle.shot() };
    },
    // ---- 境界突破 ----
    // 测试用：把一张图标成已通关（等价于打完写档），突破的剧情条件就认它
    clearMap(id) {
      if ((save.cleared || []).indexOf(id) < 0) { save.cleared = (save.cleared || []).concat(id); writeSave(); }
      checkLiUnlock();
      checkPetRelease({ id: id });   // 镜像真实通关副作用：解锁化名系统 / 放飞到期灵宠
      checkMateLeave({ id: id });    // 同伴到期离队（曲魂在古修遗址被夺身）
      return save.cleared.slice();
    },
    setStones(v) { save.stones = Math.max(0, Math.round(v || 0)); writeSave(); return save.stones; },
    bag() { return JSON.parse(JSON.stringify(save.inventory || {})); },
    // 确定性推进若干帧（后台标签 rAF 会被节流，用它代替）
    tickFrames(n, dt) {
      const k = n || 1, d = dt || 0.05;
      for (let i = 0; i < k; i++) {
        if (G.state === 'play') update(d);
        else if (G.state === 'down') updateDown(d);
      }
      return G.state;
    },
    // 同步渲染一帧（不推进世界）。真机性能验收用：直接计 render() 的耗时，
    // 不受 rAF 60Hz 封顶影响 —— 否则「60fps 就是 16.67ms」什么都测不出来。
    render() { render(); },
    // 当前同屏敌人数量（性能面板读取用）
    enemyCount() { return G.enemies ? G.enemies.length : 0; },
    // ---- 功法特效验收钩子（qa/verify-skillfx.mjs / qa/shot-skillfx.mjs 用）----
    // 暴露命中配色表，便于断言每一门功法的命中色
    VFX_HIT_COLOR: VFX_HIT_COLOR,
    // 直接拿内部函数的源码做「分支存在性」断言（跨页面边界比函数身份会比不上来）
    src(name) {
      const fns = { drawBulletVfx, drawField, drawOrb, drawBolt, thunderStrike, spawnWeb, isEvil, novaBlast, fireActive };
      const f = fns[name];
      return f ? f.toString() : null;
    },
    // 魔道判定（辟邪神雷克魔逻辑会被直接断言）
    isEvil(e) { return isEvil(e); },
    // 直接劈一道辟邪神雷，返回可断言的明细（克制倍率走 COUNTER 表：雷对魔/煞/阴/血 1.5 倍）
    thunderOnce(x, y, dmg, target, fromX, fromY) {
      const g = G;
      const evil = isEvil(target);
      const webBefore = g.parts.filter(p => p.web).length;
      const hpBefore = target && target.hp != null ? target.hp : null;
      const mult = counterMul('lei', target);
      thunderStrike(x, y, dmg, target, fromX, fromY);
      const webAfter = g.parts.filter(p => p.web).length;
      const hpAfter = target && target.hp != null ? target.hp : null;
      return {
        evil,
        webCount: webAfter - webBefore,
        hpBefore, hpAfter,
        dealt: hpBefore != null && hpAfter != null ? hpBefore - hpAfter : null,
        expectedDealt: dmgMul() * dmg * mult,
        mult
      };
    },
    // 击杀碎裂：返回死亡瞬间真正被劈碎的那张图名（当前帧优先，否则回退 e.spr）。
    // 验收据它断言「碎的是当前姿态，不是 idle 整图」——这是修掉的小瑕疵。
    shatterOnce(spr, opts) {
      const o = opts || {};
      const e = {
        spr, x: 0, y: 0, scale: o.scale || 1, _flip: !!o.flip,
        hitFlash: o.hitFlash || 0, t: o.t == null ? 0.1 : o.t
      };
      const before = G.parts.length;
      spawnShatter(e);
      const parts = G.parts.slice(before);
      const s = parts.find(p => p.shatter);
      return { count: parts.length, spr: s ? s.spr : null, usedFrame: s ? s.spr !== spr : null };
    },
    // 把某一门功法的特效直接铺到画面里（暂停态下冻住那一帧截图用）
    previewVfx(name, evil) {
      const g = G, p = g.player; if (!p) return false;
      g.enemies.length = 0; g.bullets.length = 0; g.parts.length = 0;
      g.orbPos.length = 0; g.fieldSlow.length = 0; g.fxBullets.length = 0; g.texts.length = 0;
      const x = p.x, y = p.y;
      const tgt = evil ? { x, y, kind: 'mo' } : null;
      switch (name) {
        case 'qingmang': g.bullets.push({ x, y, vx: 300, vy: 0, r: 6, dmg: 0, life: 1, pierce: 1, hit: new Set(), home: false, vfx: 'qingmang', ang: 0 }); break;
        case 'blood': g.bullets.push({ x, y, vx: 300, vy: 0, r: 6, dmg: 0, life: 1, pierce: 1, hit: new Set(), home: false, vfx: 'blood', ang: 0, phase: 1 }); break;
        case 'fan': g.bullets.push({ x, y, vx: 300, vy: 0, r: 7, dmg: 0, life: 1, pierce: 1, hit: new Set(), home: false, vfx: 'fan', ang: 0, hue: 0 }); break;
        case 'gold': novaBlast(x, y, 80, 0, 'gold'); g.bullets.push({ x, y, vx: 0, vy: 0, r: 6, dmg: 0, life: 1, pierce: 1, hit: new Set(), vfx: 'gold', ang: 0 }); break;
        case 'ice': g.fieldSlow.push({ rad: 80, slow: 0.45, vfx: 'ice' }); break;
        case 'gravity': g.fieldSlow.push({ rad: 90, slow: 0.5, vfx: 'gravity' }); break;
        case 'gang': for (let i = 0; i < 2; i++) { const a = i * Math.PI; g.orbPos.push({ x: x + Math.cos(a) * 36, y: y + Math.sin(a) * 36, vfx: 'gang', ang: a, i }); } break;
        case 'thunder': thunderStrike(x, y, 14, tgt); break;
      }
      return true;
    },
    // 动作时间轴的真实参数：验收脚本据此摆姿态，不写死数字
    anim() {
      return { atkTotal: ATK_TOTAL, wind: ATK_WIND, strike: ATK_STRIKE, recov: ATK_RECOV };
    },
    // 由真实曲线算出姿态，不用测试脚本自己抄一份公式（抄的那份会和实现越改越远）
    poseTf(kind, arg, spr) {
      if (kind === 'idle') return tfIdle(0, 0, arg == null ? 0 : arg, spr || null);
      if (kind === 'run') return tfRun(0, 0, arg == null ? Math.PI / 4 : arg, 1, spr || null);
      if (kind === 'strike') return tfStrike(arg == null ? ATK_WIND + ATK_STRIKE * 0.9 : arg, 1, spr || 'hanli');
      if (kind === 'hurt') return tfHurt(arg == null ? 0.12 : arg, 1, spr || null);
      if (kind === 'hover') return tfHover(0, 0, arg == null ? 0 : arg, 1, spr || null);
      return null;
    },
    // 某个动作配了帧的精灵 → 帧名清单（没配返回 null）
    frames(action) {
      const out = {};
      const set = (window.FRAME_SETS || {})[action] || {};
      for (const k in set) out[k] = framesOf(action, k);
      return out;
    },
    // 这个相位该用哪张帧；没有帧的精灵返回 null
    frameAt(action, spr, phase) { return frameName(action, spr, phase == null ? 0 : phase); },
    // 手绘跑步帧验收：返回每个精灵的四张跑步帧模板（与 window.RUN_SET 对应），长度恒为 4
    runFrames() { const o = {}; const s = window.RUN_SET || {}; for (const k in s) o[k] = s[k][0]; return o; },
    // 给定相位返回该精灵的跑步帧名（hanli_run0..3），与内部 frameName('run', ...) 一致
    runFrame(name, phase) { return frameName('run', name, phase == null ? 0 : phase); },
    // 出手 / 受击的帧是照时间轴选的，单独给接口
    strikeFrame(spr, el) { return strikeFrameName(spr, el == null ? ATK_WIND + ATK_STRIKE * 0.5 : el); },
    hurtFrame(spr, hp) { return hurtFrameName(spr, hp == null ? 0.12 : hp); },
    // 逐像素比两张精灵：尺寸、完全相同的行数、第一个不相同的行、不同像素总数。
    // 手绘帧的验收全靠它 —— 帧只许改腿，腿以上的行必须和原图一模一样。
    spriteCmp(a, b) {
      const A = Sprites[a], B = Sprites[b];
      if (!A || !B) return null;
      const cv = document.createElement('canvas');
      const g = cv.getContext('2d');
      const grab = c => {
        cv.width = c.width; cv.height = c.height;
        g.clearRect(0, 0, c.width, c.height); g.drawImage(c, 0, 0);
        return g.getImageData(0, 0, c.width, c.height).data;
      };
      const da = grab(A), db = grab(B);
      let diff = 0, sameRows = 0, firstDiff = -1;
      for (let y = 0; y < A.height; y++) {
        let rd = 0;
        for (let x = 0; x < A.width; x++) {
          const i = (y * A.width + x) * 4;
          if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2] || da[i + 3] !== db[i + 3]) rd++;
        }
        if (rd) { if (firstDiff < 0) firstDiff = y; diff += rd; } else sameRows++;
      }
      return { w: A.width, h: A.height, w2: B.width, h2: B.height, sameRows, diff, firstDiff };
    },
    // 一张精灵用到的所有颜色（十六进制）。用来守住占位符替换：
    // bandit 的帧里不允许出现 hanli 的袍绿，否则一整套帧都会花。
    spriteColors(name) {
      const c = Sprites[name];
      if (!c) return null;
      const cv = document.createElement('canvas');
      cv.width = c.width; cv.height = c.height;
      const g = cv.getContext('2d');
      g.drawImage(c, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const s = {};
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        s['#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')] = 1;
      }
      return Object.keys(s);
    },
    // 命中白闪用的是哪张图（必须是当前那一帧，不是原图），以及剪影尺寸对不对
    flashOf(spr, gait) {
      const tf = tfRun(0, 0, gait, 1, spr);
      const c = pickSpr(spr, tf);
      const w = whiteSpriteOf(c);
      return { frame: tf.frame, isFrame: !!tf.frame && c === Sprites[tf.frame], w: w ? [w.width, w.height] : null };
    },
    // 当前主角的袍色，以及四类帧是不是按这个袍色生成的。
    // 袍色随境界/护甲变，帧忘了跟着变，人一跑起来袍子就会闪一下回绿。
    heroLookNow() {
      const look = heroLook();
      const out = { look, actions: {} };
      for (const action of ['run', 'idle', 'strike', 'hurt']) {
        const want = window.buildHeroFrames ? window.buildHeroFrames(look, action) : null;
        out.actions[action] = {
          same: !!want && want.every((c, i) => c === Sprites['hanli_' + action + i]),
          n: want ? want.length : 0
        };
      }
      return out;
    },
    // 把一张精灵按指定变换画到离屏画布上量墨迹外框。
    // 用来守两件事：① 无变换时角色没有被挪位；② 命中白闪是剪影，不是一个白方块。
    // tf 上挂着帧名时画那一帧（和 drawSpr 走同一条 pickSpr，不然量到的是没在动的那一张）。
    spriteProbe(name, sc, tf, white) {
      const c = white ? whiteSprite(name) : (tf && tf.frame && Sprites[tf.frame] ? Sprites[tf.frame] : Sprites[name]);
      if (!c) return null;
      const SZ = 120, s = sc == null ? 1 : sc;
      const cv = document.createElement('canvas');
      cv.width = SZ; cv.height = SZ;
      const g = cv.getContext('2d');
      blitSprOn(g, c, 60, 60, s, false, tf || null, null);
      const d = g.getImageData(0, 0, SZ, SZ).data;
      let x0 = SZ, y0 = SZ, x1 = -1, y1 = -1, ink = 0, hash = 0;
      for (let y = 0; y < SZ; y++) {
        for (let x = 0; x < SZ; x++) {
          const a = d[(y * SZ + x) * 4 + 3];
          if (!(a > 8)) continue;
          ink++;
          hash = (hash + (y * SZ + x) * a) % 1000000007;
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      return {
        x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1,
        cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2,
        ink, hash, box: SZ * SZ, sw: c.width, sh: c.height
      };
    },
    breakList() { return JSON.parse(JSON.stringify(window.BREAKTHROUGH || [])); },    breakMissing(lv) { const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv); return b ? breakMissing(b).map(m => ({ kind: m.kind, id: m.id || null, name: m.name || null, need: m.need, have: m.have })) : null; },
    breakCan(lv) { const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv); return b ? canBreak(b) : true; },
    breakMiss(lv) {
      const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv);
      return b ? missLabels(b) : [];
    },
    breakNow(lv) { const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv); if (!b) return 'no req'; G.breakCur = b; const ok = doBreakNow(); return { ok: ok, pending: G.breakPending, lv: G.player ? G.player.level : null, cult: save.cultivate.level }; },
    breakLuck(v) { G.breakForce = (v == null) ? null : !!v; return G.breakForce; },   // 调试：固定冲关成败
    breakRate(lv) { const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv); return b ? { pills: breakGatePills(b), rate: breakSuccessRate(b) } : null; },
    startBreak(lv) { const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv); if (!b) return 'no req'; enterBreakMap(b); return { map: (G.state === 'prefight' && G.pf) ? G.pf.id : (G.mapId || (G.pf && G.pf.id) || null), state: G.state }; },
    breakScene(lv) { const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv); if (!b) return 'no req'; breakSceneThen(b, () => { G.state = 'cave'; if (elCave) elCave.style.display = 'flex'; renderCave(); }); return { scene: G.breakScene, dialog: G.state === 'dialog', lines: G.dialogLines ? G.dialogLines.length : 0 }; },
    finishMapNow() { if (!G.map) return 'no map'; const m = G.map; finishMap(m); return { state: G.state, level: save.cultivate.level, cleared: save.cleared.slice(), unlocked: save.unlocked.slice(), caves: save.caves.slice(), note: G.victoryNote || '', pending: !!G.breakPending }; },
    // 主线指针 / 缺口验收用：报告里的验收口径是 hasNextHint === true
    nextHint() { const h = nextHintMap(); return h ? { id: h.m.id, name: h.m.name, why: h.why } : null; },
    hasNextHint() { return !!nextHintMap(); },
    // 开局教学战 / 锋芒窗口的探针
    trialState() { return G.trial ? { need: G.trial.need, doneT: +G.trial.doneT.toFixed(2), enemies: G.enemies.length } : null; },
    // 替代胜利条件探针：撑过 / 守阵 / 逃遁的时钟与进度（QA 读它断言「清光不结算、撑到才结算」）
    modeState() {
      const r = G.modeRun;
      if (!r) return null;
      return { kind: r.kind, sec: r.sec, t: +r.t.toFixed(2), left: +Math.max(0, r.sec - r.t).toFixed(2),
        hinted: r.hinted, out: r.out, seen: +(r.seen || 0).toFixed(1), caught: r.caught || 0,
        trial: !!G.trial, enemies: G.enemies.length,
        // seal / forge / merge 的探针：闸门要能分别量「钉了几处 / 炉体剩多少 / 收了几团」
        cur: r.cur || 0, nodes: r.pts ? r.pts.length : 0, nodeK: +(r.k || 0).toFixed(2),
        objHp: r.objHp == null ? null : +r.objHp.toFixed(1), broke: r.broke || 0,
        got: r.got || 0, need: r.need || 0, done: r.done || 0 };
    },
    edgeState() { return { t: +(G.edgeT || 0).toFixed(3), mul: DASH_EDGE_MUL, sec: DASH_EDGE_SEC }; },
    // 锋芒窗口的伤害验收：同一记伤害、窗口关 / 开各打一遍，成对采样再比。
    // 必须成对：damageEnemy 里有暴击（×1.8）随机，单次比值会被暴击污染；
    // 成对求总和之后两边的暴击期望相同，比值才干净。
    dmgProbe(pairs) {
      if (!G.player) return null;
      const n = Math.max(1, pairs || 120);
      const saved = G.edgeT || 0;
      G.enemies.length = 0;
      spawnEnemy('wolf');
      const e = G.enemies[G.enemies.length - 1];
      e.hp = e.maxhp = 1e12;
      let off = 0, on = 0;
      for (let i = 0; i < n; i++) {
        G.edgeT = 0; off += damageEnemy(e, 100, { silentText: true });
        G.edgeT = 1; on += damageEnemy(e, 100, { silentText: true });
      }
      G.edgeT = saved; G.enemies.length = 0;
      return { pairs: n, off: +off.toFixed(1), on: +on.toFixed(1), ratio: +(on / off).toFixed(3) };
    },
    breakOmen(ok, realm, note) {
      breakOmen(ok !== false, realm || '', note || '');
      const el = elBreakOmen;
      return el ? { on: el.classList.contains('on'), fail: el.classList.contains('fail'), name: (el.querySelector('.bo-name') || {}).textContent, sub: (el.querySelector('.bo-sub') || {}).textContent } : null;
    },
    // 持续输出测量（锋芒窗口值不值，只能用「打了多少血」量，不能用击杀数）：
    // 击杀数在这游戏里是**刷怪速率**的函数 —— PACK 目标只 8 只、调度按缺口补，
    // lv30 在 houshan 上本来就是一发一只，伤害再加倍击杀数也不会变（实测 always 与 auto 同为 39 杀）。
    // 所以钉一根 1e12 血的木桩、关掉刷怪调度、按不同占空比推 10 秒，直接读掉血量。
    dpsProbe(sec, mode) {
      if (!G.player || G.state !== 'play') return null;
      const saveOff = G.spawnOff;
      G.spawnOff = true;
      G.enemies.length = 0;
      // 木桩必须放在主角近旁（110px）：spawnEnemy 落在屏幕外沿，若射程盒刚好够不着，
      // 结果会一直是 0 输出 —— 那不是「没加成」，是「根本没打到」。
      const e = makeEnemy('wolf', G.player.x + 110, G.player.y, hpMulBase(), dmgMulBase());
      e.hp = e.maxhp = 1e12; e.spd = 0; e.dmg = 0;   // 木桩：不动、不打人
      G.enemies.push(e);
      const hp0 = e.hp, dt = 1 / 60, N = Math.round((sec || 10) * 60);
      let edgeFrames = 0, dashN = 0;
      const saveEdge = G.edgeT || 0;
      for (let i = 0; i < N; i++) {
        if (mode === 'on') G.edgeT = 99;
        else if (mode === 'duty') G.edgeT = (G.time % (DASH_CD)) < DASH_EDGE_SEC ? 1 : 0;
        else if (mode === 'dash') { if ((G.dashCd || 0) <= 0) { dashPlayer({ dx: 1, dy: 0 }); dashN++; } }
        else G.edgeT = 0;
        if (G.edgeT > 0) edgeFrames++;
        update(dt);
      }
      const dealt = hp0 - e.hp;
      G.edgeT = saveEdge;
      G.enemies.length = 0;
      G.spawnOff = saveOff;
      return {
        mode, sec: +(N / 60).toFixed(1), dealt: Math.round(dealt),
        dps: Math.round(dealt / (N / 60)), edgePct: +(edgeFrames / N * 100).toFixed(1), dashN,
      };
    },
    breakOpen(lv) { const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv); openBreak(b); return !!(elBreak && elBreak.style.display === 'flex'); },
    breakShown() { return !!(elBreak && elBreak.style.display === 'flex'); },
    breakClose() { closeBreak(); return !!(elBreak && elBreak.style.display === 'flex'); },
    breakPending() { return G.breakPending ? G.breakPending.lv : null; },
    // 小境界门（原著点名处）调试口：查关、查可过、直接灌修为、看卡在哪一关
    minorList() { return JSON.parse(JSON.stringify(window.MINOR_BREAKS || [])); },
    minorAt(lv) { const m = minorReqFor(lv); return m ? { lv: m.lv, realm: m.realm, item: m.item } : null; },
    minorCan(lv) { const m = minorReqFor(lv); return m ? minorHave(m) > 0 : true; },
    addCultXp(amount) {
      const before = save.cultivate.level || 1;
      const lv = addCultivateXp(amount || 1);
      return { before, after: lv, xp: save.cultivate.xp || 0, minorPending: G.minorPending ? { lv: G.minorPending.lv, realm: G.minorPending.realm, item: G.minorPending.item } : null, breakPending: G.breakPending ? G.breakPending.lv : null };
    },
    minorPending() { return G.minorPending ? { lv: G.minorPending.lv, realm: G.minorPending.realm, item: G.minorPending.item } : null; },
    shaDan(lv) {
      const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv) || null;
      return { count: save.shaDan || 0, penalty: shaDanPenalty(), cost: b ? shaDanCost(b) : null, ready: shaDanReady(b) };
    },
    sealed() { return save.sealed ? Object.assign({}, save.sealed) : null; },
    // 天人有五衰（后传 X2C327）：查账 / 押注 / 直接结算，供测试用
    wu(lv) {
      const b = lv ? breakReqFor(lv) : null;
      const st = wuState();
      return {
        layers: wuLayers(), penalty: wuPenalty(),
        log: JSON.parse(JSON.stringify(st.log || {})),
        gate: b && b.wushuai ? {
          lv: b.lv, canAvoid: wuCanAvoid(b), maxStake: wuMaxStake(b),
          pay: wuPayId(b), have: wuHave(b),
          per: wuStakeCost(b, 1), cost: (b.wushuai.cost != null) ? b.wushuai.cost : 3,
          rates: [0, 1, 2, 3].map(k => ({ k: k, rate: wuRate(b, k), take: wuTake(b, k) }))
        } : null
      };
    },
    wuStake(lv, k) {
      const b = breakReqFor(lv); if (!b || !b.wushuai) return 'no wushuai gate';
      const maxK = wuMaxStake(b);
      G.wuStake = Math.max(0, Math.min(maxK, k | 0));
      return { k: G.wuStake, rate: wuRate(b, G.wuStake), take: wuTake(b, G.wuStake), paid: payWuStake(b, G.wuStake) };
    },
    wuSettle(lv, ok, k) {
      const b = breakReqFor(lv); if (!b || !b.wushuai) return 'no wushuai gate';
      const take = settleWushuai(b, !!ok, k | 0);
      return { take: take, layers: wuLayers(), early: wuEarly(lv) };
    },
    wuClear() { const st = wuState(); st.n = 0; st.log = {}; G.wuStake = 0; writeSave(); return wuLayers(); },
    warp(sec) { G.time += (sec || 0); return +G.time.toFixed(1); },
    skillState() { return { learned: Object.assign({}, cultObj().skills), learnedManuals: Object.assign({}, save.learnedManuals), equipped: equippedOf().slice(), slots: slotCapOf(Math.max(save.cultivate.level || 1, save.best.level || 1)) }; },
    // 身上正在生效的限时增益（服丹 / 催符所得），t 是剩余时间
    buffs() { return (G.buffs || []).map(b => ({ stat: b.stat, amount: b.amount, t: +b.t.toFixed(2), dur: b.dur, name: b.name })); },
    setSkill(id, on) { return on ? equipSkill(id) : unequipSkill(id); },
    learn(id) { return learnSkill(id); },
    trimSkills() { return trimSkillsToMain(); },
    quick() { return JSON.parse(JSON.stringify(save.quick || [null, null, null])); },
    setQuick(i, kind, id) { setQuick(i, kind, id); return JSON.parse(JSON.stringify(save.quick)); },
    useQuick(i) { const sl = quickSlot(i); useQuick(i); return { cd: (G.quickCd || []).slice(), slot: sl }; },
    givePet(id) { normalizePets(); if (!petEntry(id)) save.pets.push({ id: id, lv: 1, xp: 0 }); save.pet = id; writeSave(); return save.pet; },
    heroSkin() { return Object.assign({}, heroLook()); },
    equipTo(id) { equipGear(id); return Object.assign({}, save.equip); },
    grant(stones) { save.stones = Math.round((save.stones || 0) + (stones || 0)); writeSave(); return save.stones; },
    freeCount(id) { return sellableCount(id); },
    sell(id, all) { sellItem(id, !!all); return { left: save.inventory[id] || 0, stones: save.stones || 0 }; },
    sellMat() { const before = save.stones || 0; sellAllMaterials(); return { stones: save.stones || 0, gained: (save.stones || 0) - before }; },
    decomp(id, all) { decomposeItem(id, !!all); return { left: save.inventory[id] || 0 }; },
    toasts() { return toastRows.map(r => ({ id: r.item.id, name: r.item.name, n: r.n })); },
    toastCount() { return Math.min(TOAST_KEEP, toastRows.length) + (toastRows.length > TOAST_KEEP ? 1 : 0); },
    toastDemo() {
      const pool = ['m_chijing', 'm_huangjing', 'm_jingtie', 'm_fuzhi', 'm_lingmo', 'm_shedan', 'm_yusui', 'm_chitong'];
      for (const id of pool) { const it = Items.get(id); if (it) itemToast(it); }
      return { rows: toastRows.length, shown: this.toastCount() };
    },
    // 横幅压测：返回提示是否已被让位（内联 top 让到横幅实测下沿）
    banner(t) { banner(t || '测试横幅'); return !!(elBanner && elBanner.style.display === 'block'); },
    notifyBig(t) { notifyBig(t || '测试重要提示'); return !!(elBanner && elBanner.classList.contains('big')); },
    buildVer() { return buildVer(); },
    // 批次16 验收口：震动开关 / 存档时间提示 / 重开授权 / 静音偏好
    shakeOn() { return shakeOn(); },
    setShake(v) { save.settings.shake = !!v; save.settings.shakeSet = true; writeSave(); syncSettingsUI(); return shakeOn(); },
    shakeReduceMatch() { return !!(_reduceMQ && _reduceMQ.matches); },
    saveHintText() { syncSaveHint(); return elSaveHint ? elSaveHint.textContent : ''; },
    restartArmed() { return !!_restartArmAt; },
    restartLabel() { return elRestartBtn ? elRestartBtn.textContent : ''; },
    muteToggle() { Sfx.toggle(); syncMute(); return Sfx.muted; },
    fullBtnText() { return fswBtn1 ? fswBtn1.textContent : ''; },
    bannerDown() { return !!(elBanner && elBanner.style.display === 'block'); },
    skin(name) { if (name === undefined) return save.skin; applySkin(name === 'guigu' ? 'guigu' : 'jin'); return save.skin; },
    grassTile() { return buildGrass._tile || null; },
    wash() { return parallaxLayers().frame; },
    // 批次4 验收口：查逐图台账加载状态 / 当前图参数 / 地标 / 贴地层。不暴露 canvas（跨边界会丢属性）
    renderOnce() { if (G.state === 'play') { render(); return true; } return false; },
    scenery3Enable(v) { SC3_ENABLED = !!v; sc3Cache = null; return SC3_ENABLED; },
    scenery3() {
      const s = ensureScenery3();
      return {
        on: s.on, sample: Array.from(SC3_SAMPLE), types: SC3_TYPES.slice(),
        codexLoaded: !!SC3_CODEX, codexSize: SC3_CODEX ? Object.keys(SC3_CODEX).length : 0,
        mapId: s.on ? s.mapId : null, tone: s.on ? s.tone : null, skin: s.on ? s.skin : null,
        darkBase: s.on ? !!s.dark : null,
        styleLoaded: !!SC3_STYLE,
        paper: SC3_PAPER ? { base:SC3_PAPER.base, a:SC3_PAPER.a, b:SC3_PAPER.b } : null,
        paperPat: s.on ? !!s.paperPat : false,
        composition: (s.on && s.composition) ? { layout:s.composition.layout, breath:s.composition.breath, clusters:s.composition.clusters, palette:s.composition.palette.slice(), focusCase:s.composition.focusCase, focusScale:s.composition.focusScale } : null,
        focus: (s.on && s.focus) ? { kind:s.focus.kind, name:s.focus.name, layout:s.focus.layout, x:+s.focus.x.toFixed(1), y:+s.focus.y.toFixed(1), s:s.focus.s, hasSpr:!!s.focus.spr } : null,
        // 第104轮验收探针：主景精灵的 alpha 分布，证明新增 big case 不是空白 / 不是实心墨块
        focusA: s.on ? sc3TerrainAlpha(s.focus && s.focus.spr) : null,
        decorCount: G.decor.length,
        // 构图验收探针（只在 QA 调试口算，不进渲染热路径）：
        // decorKinds 证明装饰种类已按 palette 收窄；decorNN 是同种装饰最近邻距离中位数，
        // 聚落成丛时应远小于「逐格均匀撒点」的期望值。
        decorKinds: (() => { const o = {}; for (const d of G.decor) o[d.type] = (o[d.type] || 0) + 1; return o; })(),
        decorNN: (() => {
          const ds = G.decor; if (ds.length < 4 || ds.length > 200) return null;
          const by = {}; for (const d of ds) (by[d.type] || (by[d.type] = [])).push(d);
          const r = [];
          for (const k in by) { const a = by[k];
            for (let i = 0; i < a.length; i++) { let best = Infinity;
              for (let j = 0; j < a.length; j++) if (i !== j) {
                const q = Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y); if (q < best) best = q;
              }
              if (best < Infinity) r.push(best);
            }
          }
          r.sort((a, b) => a - b);
          return r.length ? +r[Math.floor(r.length / 2)].toFixed(1) : null;
        })(),
        paletteInk: s.on ? s.C.ink : null,   // 验收探针：配景淡墨（普通字符串，跨边界不丢）
        focusInk: (s.on && s.CF) ? s.CF.ink : null,   // 主景浓墨，应恒比配景更黑；不分浅底/深底两套
        decorScheme: s.on ? s.decor.map(x => x.slice()) : null,
        landmarks: s.on ? s.landmarks.map(l => ({ kind: l.kind, name: l.name, x: +l.x.toFixed(1), y: +l.y.toFixed(1), hasSpr: !!l.spr })) : [],
        terrain: s.on ? s.terrain.slice() : null,
        terrainPat: s.on ? !!s.terrainPat : false,
        terrainA: s.on ? sc3TerrainAlpha(s.terrainTile) : null,
        spriteKinds: s.on ? Object.keys(s.spr) : [],
        // 第102轮验收探针：mood 参数 / 积墨罩是否烘出 / alpha 分布（证明软边非硬块）/ UI 柔化作用域
        mood: (s.on && s.mood) ? { name:s.mood.name, gloom:s.mood.gloom, vignette:s.mood.vignette, haze:s.mood.haze, focusInk:s.mood.focusInk, signature:s.mood.signature || null } : null,
        moodSignature: (s.on && s.mood && s.moodTile) ? SC3_SIG : null,
        moodTile: s.on ? !!s.moodTile : false,
        moodA: s.on ? sc3TerrainAlpha(s.moodTile) : null,
        moodDraws: SC3_MOOD_DRAWS,
        uiSoft: (typeof document !== 'undefined' && document.body && document.body.classList) ? document.body.classList.contains('sc3-paper') : false,
        softRing: !!(s.on && save && save.skin === 'guigu'),
        zones: G.zones.length, hazards: G.hazards.length
      };
    },
    cave(id) { if (CAVES[id] && save.caves.indexOf(id) < 0) { save.caves.push(id); writeSave(); } openCave(id); return G.caveId; },    openAllCaves() { for (const k in CAVES) if (save.caves.indexOf(k) < 0) save.caves.push(k); writeSave(); renderWorldMap(); return save.caves.length; },
    caveTab(t) { G.caveTab = t; if (G.state === 'cave') renderCave(); return G.caveTab; },
    equip(id) { equipGear(id); return save.equip; },
    unequip(slot) { unequipSlot(slot); return save.equip; },
    craft(rid) { craftRecipe(rid); return 'ok'; },
    hintOf(id) { return itemHintOf(id); },
    rest(n) { doRest(n || 1); return save.cultivate.level; },
    // 岁月纪（P2-2）调试口：年数由境界现推，所以只有「查」没有「设」
    yearNow() { return +curYear().toFixed(2); },
    yearAt(lv) { return +yearAt(lv).toFixed(2); },
    yearTable() {
      return { major: MAJOR_YEARS, life: LIFESPAN, majorNow: curMajor(), perLevel: +yearsPerLevel(save.cultivate.level || 1).toFixed(3) };
    },
    chronicle() { return chronicleEntries().map(e => ({ k: e.k, y: Math.floor(e.y), t: e.t, s: e.s })); },
    // 历练岁月调试口：既有真源可查，也能直接记几天来验证显示与落盘
    erosDays() { return erosDays(); },
    erosShichen() { return erosShichen(); },
    addErosDays(n) { addErosDays(n); renderCave(); return erosDays(); },
    addErosShichen(n) { addErosShichen(n); renderCave(); return { days: erosDays(), shichen: erosShichen() }; },
    erosTable() { return JSON.parse(JSON.stringify(EROS_DAYS)); },
    erosBreakDays() { return JSON.parse(JSON.stringify(BREAK_CLOSE_DAYS)); },
    beidanDone() { return !!save.beidanDone; },
    beidanNow() { beidanProgress(true); return erosDays(); },
    erosReset() { save.erosDays = 0; save.erosShichen = 0; save.beidanDone = false; writeSave(); return 0; },
    craftCoolMs() { return CRAFT_COOL_MS; },
    craftCoolLeft() { return craftCoolLeft(); },
    craftCoolSkip() { craftReadyAt = 0; if (craftCoolTimer) { clearInterval(craftCoolTimer); craftCoolTimer = 0; } return 0; },
    closeBar(lv) { const b = (window.BREAKTHROUGH || []).find(x => x.lv === (lv || 36)); if (b) closeBarPlay(b, true); return b ? breakCloseDays(b) : 0; },
    // 性子（P2-5）调试口：查表 + 查随行者的路数与它的贴人半径是否跟角色对得上
    allyRole(id) { const r = (window.allyRoleOf ? window.allyRoleOf(id) : null); return r ? { role: r.role, note: r.note } : null; },
    allyRoles() {
      const o = {};
      for (const k in (window.ALLY_ROLES || {})) o[k] = window.ALLY_ROLES[k].role;
      return o;
    },
    allyPos() {
      const out = {};
      if (G.pet) out.pet = { id: save.pet, x: +G.pet.x.toFixed(1), y: +G.pet.y.toFixed(1), role: allyRoleOf(save.pet) };
      if (G.mate) out.mate = { id: save.mate, x: +G.mate.x.toFixed(1), y: +G.mate.y.toFixed(1), role: allyRoleOf(save.mate) };
      if (G.player) out.player = { x: +G.player.x.toFixed(1), y: +G.player.y.toFixed(1), hp: Math.round(G.player.hp), maxhp: Math.round(G.player.maxhp) };
      return out;
    },
    // 守型摆局的诊断口：直接看它这一帧会不会「插到前面」，以及为什么
    allyGuardSpot() {
      const e = G.pet || G.mate;
      if (!e || !G.player) return null;
      const role = allyRoleOf((G.pet ? save.pet : save.mate));
      const spot = (role === '守') ? allyGuardSpot(e) : null;
      const near = nearestEnemyFrom(G.player.x, G.player.y, 300);
      return {
        role: role, hpPct: +(G.player.hp / G.player.maxhp).toFixed(2),
        distToPlayer: +U.dist(e.x, e.y, G.player.x, G.player.y).toFixed(1),
        near: near ? +U.dist(near.x, near.y, G.player.x, G.player.y).toFixed(1) : null,
        spot: spot ? { x: +spot.x.toFixed(1), y: +spot.y.toFixed(1) } : null,
        dodging: !!e.dodging, dead: !!e.dead
      };
    },
    addMat(id, n) { const it = Items.get(id); if (!it) return 'no item'; save.inventory[id] = (save.inventory[id] || 0) + (n || 1); save.totalItems = (save.totalItems || 0) + (n || 1); writeSave(); if (G.state === 'cave') renderCave(); return save.inventory[id]; },
    addMats(n) { const pool = (G.map && G.map.mats) || ['m_chijing', 'm_jingtie', 'm_fuzhi', 'm_lingmo']; for (const id of pool) { save.inventory[id] = (save.inventory[id] || 0) + (n || 3); save.totalItems = (save.totalItems || 0) + (n || 3); } writeSave(); if (G.state === 'cave') renderCave(); return pool.length; },
    mats() { const o = {}; for (const k in save.inventory) if (Items.mat(k)) o[k] = save.inventory[k]; return o; },
    setLevel(n) { save.cultivate.level = Math.max(1, n || 1); save.cultivate.xp = 0; syncBestLevel(); clearWoundedIfDone(); writeSave(); if (G.state === 'cave') renderCave(); return save.cultivate.level; },
    // 调试口：给本局战斗经验直接加 v（不触发升级循环），用于验收「战斗内涨经验出图不丢」
    addXp(v) { if (G.player) { G.player.xp += (v || 0); return G.player.xp; } return null; },
    // 3 分钟单局循环的调试口
    sha(n) { if (n != null) gainSha(n); return { v: G.sha ? G.sha.v : 0, need: G.sha ? G.sha.need : 0, pending: (G.sha && G.sha.pending) || 0, dmgT: (G.sha && G.sha.dmgT) || 0 }; },
    insight() { return JSON.parse(JSON.stringify(G.insight || {})); },
    insightRoll() { return rollInsight().map(c => ({ kind: c.kind, name: c.name, id: c.id || null })); },
    insightAuto() {
      if (G.state !== 'levelup' || !G.cardsNow || !G.cardsNow.length) return false;
      const c = G.cardsNow[0];
      G.cardsNow = null;
      if (elLevelup) elLevelup.style.display = 'none';
      onPick(c);
      return true;
    },
    refineCost() { const i = G.insight || {}; return REFINE_COST[i.refine || 0] == null ? null : REFINE_COST[i.refine || 0]; },
    // ---- 自动战斗（供回归：能不能开、按钮亮不亮、对白与选卡到底推没推进）----
    autoMode(on) { if (on === undefined) return !!G.autoOn; setAuto(!!on, true); return !!G.autoOn; },
    // 手动喂若干帧给自动逻辑（不走 rAF，测试能快进）
    autoTick(n, dt) {
      for (let i = 0; i < (n || 1); i++) tickAuto(dt || 0.05);
      return { on: !!G.autoOn, state: G.state, t: +(G.autoT || 0).toFixed(2), idx: G.dialogIdx || 0 };
    },
    autoPick() { return autoPickCard(); },
    // 躲的探针：这一帧看到了几个威胁、该往哪让（回归用它验「真躲开」而不是「真跑开」）
    autoDodgeInfo() {
      const p = G.player;
      if (!p) return null;
      const th = allyThreats(p);
      const dir = (G.autoOn && p.dodging && p.dodgePrev) ? { x: +p.dodgePrev.x.toFixed(2), y: +p.dodgePrev.y.toFixed(2) } : null;
      const t = allyTarget(p, 460);
      return {
        on: !!G.autoOn, state: G.state, threats: th.length,
        dir, kiting: !!p.kiting,
        target: t ? (t === G.boss ? 'boss' : (t.elite ? 'elite' : 'mob')) : null,
        anchor: null,
        px: +p.x.toFixed(1), py: +p.y.toFixed(1), hp: Math.ceil(p.hp)
      };
    },
    // 朝玩家打一发弹幕（测试「会不会侧身让开」用）
    autoShot(dist, spd, dmg) {
      const p = G.player;
      if (!p) return null;
      const d = dist || 220, a = Math.random() * 6.28;
      const sx = p.x + Math.cos(a) * d, sy = p.y + Math.sin(a) * d;
      const ang = Math.atan2(p.y - sy, p.x - sx);
      G.ebullets.push({ x: sx, y: sy, vx: Math.cos(ang) * (spd || 170), vy: Math.sin(ang) * (spd || 170), r: 6, dmg: dmg || 10, life: 5 });
      return { x: +sx.toFixed(1), y: +sy.toFixed(1), n: G.ebullets.length };
    },
    autoInfo() {
      const p = G.player;
      return {
        on: !!G.autoOn, state: G.state, t: +(G.autoT || 0).toFixed(2),
        // 大衍按钮回到经验条右下：btn 读它的 display，lit 读「入定」状态；
        // 暂停面板那一行是兼容入口，按钮不在时才退回它。
        btn: elAutoBtn ? elAutoBtn.style.display : (elAutoFightRow ? elAutoFightRow.style.display : null),
        lit: elAutoBtn ? elAutoBtn.classList.contains('on') : (elAutoFightChk ? elAutoFightChk.checked : null),
        cards: G.cardsNow ? G.cardsNow.length : 0,
        // should = 按规则此刻该不该出现（DOM 的 display 要等下一帧渲染，断言用这个更准）
        should: autoBtnAllowed(),
        map: G.map ? G.map.id : null, mapType: G.map ? G.map.type : null,
        px: p ? +p.x.toFixed(1) : null, py: p ? +p.y.toFixed(1) : null
      };
    },
    // 直接吃一张指定的 C 卡（绕过随机），验证「卡面 → 真实落点」：应写 runP，不写永久加成 G.bonus
    insightPickC(k) {
      const p = PASSIVE_MODS.find(x => x.k === k) || PASSIVE_MODS[0];
      onPick({ key: 'C' + p.k, kind: 'C', icon: '🌀', mod: p, name: p.name, desc: '' });
      return { k: p.k, runP: rp(p.k), bonus: G.bonus[p.k] || 0, cap: p.cap == null ? null : p.cap,
        r: pickupR(), full: viewPickR(), isFull: pickupFull() };
    },
    // 顿悟加成探针：给定功法 + mod，返回这门功法「这一次出手」的真实配置
    // （用来验收「卡面描述」和「真实施法参数」是否一致）
    atkProbe(id, mods) {
      const s = window.skillById(id); if (!s || !s.atk) return null;
      const bak = G.insight;
      G.insight = { skills: {}, n: 0, refine: 0 };
      if (mods) G.insight.skills[id] = mods;
      const out = insightAtk(id, s.atk);
      G.insight = bak;
      return out;
    },
    modKeys(id) { const s = window.skillById(id); return skillModsFor(s).map(m => m.k); },
    // 顿悟的被动卡池（含数值与上限），供回归断言「卡面写的 = 实际生效的」
    passiveMods() { return PASSIVE_MODS.map(m => ({ k: m.k, v: m.v, cap: m.cap == null ? null : m.cap, name: m.name })); },
    // 当前拾取半径（px）—— 用来验证「拾取范围 +30%」确实放大了半径
    pickR() { return pickupR(); },
    // 未封顶的原始半径 / 整屏所需半径 / 是否已覆盖全屏（验证「无限叠加到全屏」）
    pickInfo() { return { raw: pickupRaw(), r: pickupR(), full: viewPickR(), isFull: pickupFull(), stacked: rp('pickup'), cap: null }; },
    // 直接叠一层本局被动（模拟抽中 C 卡，绕过随机）
    addRunPassive(k, v) { G.runP[k] = (G.runP[k] || 0) + v; if (k === 'maxhp') recalcMaxhp(true); return G.runP[k]; },
    // 真实生效的乘数快照：用来断言「卡面写的 = 实际吃到的」
    runStats() {
      return { spd: +spdMul().toFixed(3), armor: +armorRate().toFixed(3), pick: +pickupR().toFixed(2),
        maxhp: G.player ? G.player.maxhp : 0, runP: JSON.parse(JSON.stringify(G.runP || {})) };
    },
    openRefine() { openRefine(); return G.state; },
    stage() { return G.player ? curRealmLabel() : ''; },
    resetRunBuffs() { resetRunBuffs(); return true; },
    // 这一等级升级三选一能抽到的功法 id（只按境界门槛与封顶判，不受随机影响）
    levelPool(lv) { return levelPoolOf(lv || 0, {}).map(c => c.id); },
    // 被动功法合计：raw 为各门 effect×层数 的原始累加，eff 为软封顶后的实际生效值（守门用）
    passiveSums() {
      const out = {};
      for (const k of Object.keys(window.PASSIVE_SOFT_CAP || {})) {
        const raw = passiveSumRaw(k), eff = passiveSum(k);
        out[k] = { raw: +raw.toFixed(3), eff: +eff.toFixed(3), cap: window.PASSIVE_SOFT_CAP[k] };
      }
      return out;
    },
    dash() { return dashPlayer(); },
    summon() { spawnSummon(); return G.summon ? { name: G.summon.name, spr: G.summon.spr, max: G.summon.max } : null; },
    summonState() { const s = G.summon; return s ? { t: +s.t.toFixed(2), max: s.max, name: s.name, spr: s.spr } : null; },
    summonBullets() { return G.bullets.filter(b => b.summon).length; },
    hasFormula(rid) { const r = Recipes.get(rid); return r ? hasFormula(r) : null; },
    rebuild(lv) { const ok = rebuildTo(lv); return { ok: ok, lv: save.cultivate.level, wounded: save.wounded || null }; },
    unlockAll() { for (const m of MAPS) if (save.unlocked.indexOf(m.id) < 0) save.unlocked.push(m.id); writeSave(); renderWorldMap(); return save.unlocked.length; },
    shop(tab) { openShop(tab); return G.shopTab; },
    stones(n) { save.stones = Math.max(0, Math.round((save.stones || 0) + (n == null ? 100 : n))); writeSave(); renderShop(); renderWorldMap(); refreshTitle(); return save.stones; },
    levelUp(n) { for (let i = 0; i < (n || 1); i++) { const p = G.player; p.level++; p.next = xpNeed(p.level); } },
    realm(n) {
      if (!G.player) return '未开始';
      G.runClampGap = 0;   // 调试口直接定境界，先清掉上一局的夹逼偏移，免得真源被污染
      G.player.level = Math.max(1, n || 1);
      G.realmIdx = 0; G.realm = { dmg: 0, atk: 0, spd: 0 }; G.realmHp = 0;
      checkRealm(true);
      recalcMaxhp(); G.player.hp = G.player.maxhp;
      syncCultivate();
      return curRealmName();
    },
    combo(n) { G.combo = n || 0; G.comboT = 3; showCombo(); return G.combo; },
    openLevel() { if (G.state === 'play') queueLevelUp(); },
    addSkill(id, n) {
      const def = SKILLS.find(s => s.id === id); if (!def || !G.player) return;
      const lv = Math.min(def.max, (G.player.skills[id] || 0) + (n || 1));
      G.player.skills[id] = lv;
      syncCultivate();
    },
    maxAll() {
      if (!G.player) return;
      for (const s of SKILLS) G.player.skills[s.id] = s.max;
      recalcMaxhp(); G.player.hp = G.player.maxhp;
      syncCultivate();
    },
    heal() { if (G.player) G.player.hp = G.player.maxhp; },
    god(on) { G.god = !!on; },
    // 血量摆局（验「守」型护主用）：按比例设气血，顺手清掉无敌帧，否则下一帧就回满了
    setHp(pct) {
      if (!G.player) return null;
      G.player.iv = 0;
      G.player.hp = Math.max(1, G.player.maxhp * Math.max(0, Math.min(1, pct)));
      return Math.round(G.player.hp);
    },
    timeScale(v) { G.ts = v; },
    setTime(t) { G.time = t; },
    clear() { G.enemies.length = 0; G.ebullets.length = 0; G.gems.length = 0; G.herbs.length = 0; G.tells.length = 0; G.zones.length = 0; G.hazards.length = 0; },
    spawn(type, n) {
      if (!G.player || !ENEMY_TYPES[type]) return;
      for (let i = 0; i < (n || 1); i++) {
        const a = Math.random() * 6.28, dd = U.rand(120, 240);
        G.enemies.push(makeEnemy(type, G.player.x + Math.cos(a) * dd, G.player.y + Math.sin(a) * dd, hpMulBase(), dmgMulBase()));
      }
    },
    // 在主角附近的确定位置生成一只怪（避开 spawnEnemy 的随机边缘），供回归验证主动索敌 / 风筝
    spawnNear(dx, dy, type, elite, hpMul) {
      if (!G.player) return null;
      const t = (type && ENEMY_TYPES[type]) ? type : 'wolf';
      const e = makeEnemy(t, G.player.x + (dx || 0), G.player.y + (dy || 0), hpMulBase(), dmgMulBase());
      if (elite) { e.elite = true; e.r = 16; e.xpVal = 30; if (e.spr === 'wolf') e.scale = 1.8; }
      if (hpMul) { e.maxhp *= hpMul; e.hp = e.maxhp; }
      G.enemies.push(e);
      return { x: +e.x.toFixed(1), y: +e.y.toFixed(1), elite: !!elite };
    },
    // 冻结 / 恢复刷怪（回归隔离单只敌人测量用）
    setSpawn(on) { G.spawnOff = !on; return !!G.spawnOff; },
    // 最近一只敌人（含 Boss）相对主角的信息，供回归量「主动靠近 / 风筝距离」
    enemyNear() {
      const p = G.player; if (!p) return null;
      let best = null, bd = Infinity;
      for (const e of (G.enemies || [])) { if (e._dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
      if (G.boss && G.bossActive) { const d = Math.hypot(G.boss.x - p.x, G.boss.y - p.y); if (d < bd) { bd = d; best = G.boss; } }
      if (!best) return null;
      return { dx: +(best.x - p.x).toFixed(1), dy: +(best.y - p.y).toFixed(1), dist: +bd.toFixed(1), elite: !!best.elite, boss: best === G.boss };
    },
    elite(i) { if (G.player) spawnElite(i || 0); },
    // 同场强敌调试口：spawnCo() 立刻按当前图的 coBoss 配置生成；coBossInfo() 读场上状态
    spawnCo() { return spawnCoBosses(); },
    coBossInfo() {
      return (G.enemies || []).filter(e => e && e.coBoss && !e._dead).map(e => ({
        name: e.name, hp: Math.round(e.hp), maxhp: Math.round(e.maxhp), dmg: +e.dmg.toFixed(1),
        kit: !!e.kit, ward: Math.round(e.ward || 0), x: Math.round(e.x), y: Math.round(e.y),
        coAngle: e.coAngle == null ? null : +e.coAngle.toFixed(2), coRadius: Math.round(e.coRadius || 0)
      }));
    },
    boss(kind) {
      if (!G.player) return;
      if (G.boss) return '已有 Boss';
      if (kind) { G.map = Object.assign({}, G.map, { boss: Object.assign({}, (G.map && G.map.boss) || {}, { kind }) }); }
      spawnBoss(); return G.boss ? G.boss.name : 'fail';
    },
    // Boss 战法档案（AE 版）探针：规则 / 个体参数 / 运行时状态 / 彩头
    bossPlan() {
      const b = G.boss; if (!b) return null;
      const tt = b.planTicks || {};
      return {
        name: b.name, mapId: G.mapId || (G.map && G.map.id) || '',
        r: b.plan ? b.plan.r : null, g: b.plan ? b.plan.g : '', tag: b.planRule ? b.planRule.tag : '',
        rule: b.planRule ? JSON.parse(JSON.stringify(b.planRule)) : null,
        c: b.plan && b.plan.b ? JSON.parse(JSON.stringify(b.plan.b)) : null,
        loot: b.plan && b.plan.loot ? b.plan.loot.slice() : [],
        pstat: b.pstat ? Object.assign({}, b.pstat) : null,
        rageN: tt.rageN || 0, rageAt: +(tt.rageAt || 0).toFixed(2),
        dmgMul: +bossPlanDmgMul(b).toFixed(3), spdMul: +bossPlanSpdMul(b).toFixed(3),
        openT: +(tt.openT || 0).toFixed(2), openMul: tt.openMul || 1,
        thornTill: +(tt.thornTill || 0).toFixed(2),
        ward: +(b.ward || 0).toFixed(1), wardMax: +(b.wardMax || 0).toFixed(1), wardLock: +(tt.wardLock || 0).toFixed(2),
        bondMinions: bossPlanBondMinions(b),
        pending: b.pending ? { fx: b.pending.sk.fx, n: b.pending.sk.n, t: +b.pending.t.toFixed(2), inter: !!b.pending.inter, dmg: +(b.pending.dmg || 0).toFixed(1) } : null,
        hp: Math.round(b.hp), maxhp: Math.round(b.maxhp), time: +(G.time || 0).toFixed(2), stun: +(b.stunT || 0).toFixed(2)
      };
    },
    badgePending() { return G.badgePending ? JSON.parse(JSON.stringify(G.badgePending)) : null; },
    badgeList() { return JSON.parse(JSON.stringify(G.badgeList || [])); },
    // 同场强敌 / 追兵的战法探针：按名列出场上带档案的精英及其运行时状态
    coPlans() {
      const out = [];
      for (const e of (G.enemies || [])) {
        if (!e || e._dead || !e.plan) continue;
        const tt = e.planTicks || {};
        out.push({
          name: e.name, role: e.planRole || '', co: !!e.coBoss, elite: !!e.elite,
          r: e.plan.r, g: e.plan.g, tag: (e.planRule && e.planRule.tag) || '',
          c: e.plan.b ? { c: e.plan.b.c, l: e.plan.b.l, n: e.plan.b.n, sec: e.plan.b.sec, pct: e.plan.b.pct } : null,
          hp: Math.round(e.hp), maxhp: Math.round(e.maxhp), ward: +(e.ward || 0).toFixed(1), wardMax: +(e.wardMax || 0).toFixed(1),
          pstat: e.pstat ? Object.assign({}, e.pstat) : null,
          openT: +(tt.openT || 0).toFixed(2), openMul: tt.openMul || 1,
          thornTill: +(tt.thornTill || 0).toFixed(2), wardLock: +(tt.wardLock || 0).toFixed(2),
          rageN: tt.rageN || 0, bondMinions: bossPlanBondMinions(e),
          pending: e.pending ? { n: e.pending.sk && e.pending.sk.n, t: +(e.pending.t || 0).toFixed(2), inter: !!e.pending.inter } : null,
          time: +(G.time || 0).toFixed(2), stun: +(e.stunT || 0).toFixed(2)
        });
      }
      return out;
    },
    hitCo(name, dmg, opts) {
      const e = (G.enemies || []).find(x => x && !x._dead && x.plan && x.name === name);
      if (!e) return null;
      const before = e.hp, w0 = e.ward || 0;
      damageEnemy(e, dmg == null ? 500 : dmg, Object.assign({ silentText: true }, opts || {}));
      return { dealt: +(before - e.hp).toFixed(1), wardUsed: +(w0 - (e.ward || 0)).toFixed(1), wardLeft: +(e.ward || 0).toFixed(1), broke: w0 > 0 && (e.ward || 0) <= 0 };
    },
    killCo(name) {
      const e = (G.enemies || []).find(x => x && !x._dead && x.plan && x.name === name);
      if (!e) return null;
      damageEnemy(e, e.hp + 1, { silentText: true });
      return { name: name, dead: !!e._dead };
    },
    // 按配置直接放一只 Boss 上场（带角色）：验收场追袭 / 续战等非主线角色时用，走 spawnBossFrom 真路
    spawnPlanBoss(cfg, role) {
      if (!G.player || G.boss) return null;
      const c = cfg || { kind: 'mo', name: '', hp: 5000, spd: 50, dmg: 20, r: 20, spr: 'mo', scale: 3 };
      spawnBossFrom(c, role !== 'main', role || 'main');
      return G.boss ? { name: G.boss.name, role: G.boss.planRole, r: G.boss.plan ? G.boss.plan.r : null } : null;
    },
    planOpen(sec, mul) { const b = G.boss; if (!b || !b.plan) return null; const d = bossPlanOpen(b, sec, mul || ((b.planRule && b.planRule.open) || 1.15)); return { dur: d, openT: +(b.planTicks.openT || 0).toFixed(2), openMul: b.planTicks.openMul || 1, now: +(G.time || 0).toFixed(2) }; },
    badges() { return JSON.parse(JSON.stringify(save.bossBadges || {})); },
    bossDamage(pct) { if (G.boss) damageEnemy(G.boss, G.boss.maxhp * (pct || 0.25)); },
    // 验护体灵光/克制用：给 Boss 打一下，回「落在本体多少 / 扣了罩多少 / 破了没」
    // 把 Boss 的血与罩同比例放大：验「罩在 / 罩破」两态时不能几下就把它打死
    padBoss(k) {
      const b = G.boss; if (!b) return null;
      const kk = k || 1000;
      b.hp *= kk; b.maxhp *= kk;
      b.wardMax = (b.wardMax || 0) * kk; b.ward = (b.ward || 0) * kk;
      return { hp: Math.round(b.maxhp), ward: Math.round(b.ward || 0) };
    },
    hitBoss(dmg, opts) {
      const b = G.boss; if (!b) return null;
      const before = b.hp, w0 = b.ward || 0;
      damageEnemy(b, dmg, Object.assign({ silentText: true }, opts || {}));
      return {
        dealt: +(before - b.hp).toFixed(1), wardUsed: +(w0 - (b.ward || 0)).toFixed(1),
        wardLeft: +(b.ward || 0).toFixed(1), broke: w0 > 0 && (b.ward || 0) <= 0, wardT: +(b.wardT || 0).toFixed(2)
      };
    },
    // 飘字池快照：验「克」字反馈有没有真的落到画面上
    texts() { return (G.texts || []).map(t => t && t.text != null ? String(t.text) : ''); },
    // 场上敌情快照：验词缀（精英成对 / 染煞比例）与刷怪上限
    enemies() {
      const attrs = {};
      for (const e of G.enemies) { const a = attrOf(e); attrs[a] = (attrs[a] || 0) + 1; }
      // sample 给「境界压制」用：同图同种怪的 spd 应当随压制倍率一起变
      const sample = G.enemies.slice(0, 4).map(e => ({ type: e.type, spd: +(e.spd || 0).toFixed(2), castT: e.castT == null ? null : +e.castT.toFixed(2) }));
      return { n: G.enemies.length, elites: G.enemies.filter(e => e.elite).length, attrs: attrs, sample: sample };
    },
    killBoss() { let n = 0; while (G.boss && n++ < 12) damageEnemy(G.boss, G.boss.hp); },
    phase2() { if (G.boss && !G.boss.phase2) startPhase2(); },
    story(id) {
      const s = STORY.find(x => x.id === id);
      if (s) { s.done = true; showLines(s.lines, () => { applyStoryReward(s); G.state = 'play'; last = performance.now(); }, s.id); return id; }
      const l = MAP_STORIES[id];
      if (l) { showLines(l, () => { G.state = 'play'; last = performance.now(); }, id); return id; }
      return '无此剧情';
    },
    loot(rarity) {
      if (!G.player) return '未开始';
      const pool = Items.byRarity(rarity == null ? 2 : rarity);
      const it = U.pick(pool); if (!it) return '无此类道具';
      const a = Math.random() * 6.28;
      G.loot.push({ x: G.player.x + Math.cos(a) * 45, y: G.player.y + Math.sin(a) * 45, r: 9, bob: 0, item: it });
      return RARITY[it.rarity].name + '·' + it.name;
    },
    dropRandom(tier) {
      if (!G.player) return '未开始';
      dropLoot(G.player.x + U.rand(-40, 40), G.player.y + U.rand(-40, 40), tier || 0);
      return 'ok';
    },
    collect() { return G.player ? collectAllPickups() : 0; },
    bonus() { return Object.assign({}, G.bonus); },
    inventory() { return { total: save.totalItems || 0, stones: save.stones || 0, bonuses: Object.assign({}, save.bonuses), items: Object.assign({}, save.inventory) }; },
    setSetting(k, v) {
      if (k !== 'autoSave' && k !== 'manualSave') return 'unknown';
      save.settings[k] = !!v; writeSave(); syncSettingsUI(); return save.settings[k];
    },
    saveNow() { return manualSave() ? 'saved' : 'disabled'; },
    clearProgress() {
      resetAllProgress();
      writeSave();
      renderWorldMap();
      return '已清空进度（存档重来）';
    },
    // 转世重修：预览 / 执行 / 读余荫池（供守门断言）
    previewRebirth() { return rebirthPreview(); },
    rebirth() { return doRebirth(); },
    rebirthPool() {
      const p = rebirthPool();
      return { cycles: p.cycles, stats: Object.assign({}, p.stats) };
    },
    rebirthResetPool() { writeRebirthPool({ cycles: 0, stats: {} }); REBIRTH = rebirthPool(); return 'rebirth pool cleared'; },
    // 功法收敛（打图后 Top3）：供守门断言
    pruneNow() { const r = pruneSkillsTop3(); return { kept: r.kept, cut: r.cut, skills: Object.assign({}, cultObj().skills), equipped: (cultObj().equipped || []).slice() }; },
    save: {
      read: () => localStorage.getItem(SAVE_KEY),
      // 清档必须连备份一起清、并把「已落盘内容」置空：否则备份会把刚清掉的进度又救回来。
      clear: () => {
        try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
        try { localStorage.removeItem(SAVE_BAK); } catch (_) {}
        // 「上次存档」是存档的影子，档清了它也必须清，否则暂停面板会报一个不存在的存档时间。
        // 音效静音是设备级偏好（fanren_audio_muted），有意**不**清。
        try { localStorage.removeItem(SAVE_AT_KEY); } catch (_) {}
        _savedRaw = null; _saveFail = 0; _saveWarned = false;
        return '已清除存档';
      },
      backup: () => {
        let raw = null;
        try { raw = localStorage.getItem(SAVE_BAK); } catch (_) {}
        return { has: !!raw, len: raw ? raw.length : 0, fails: _saveFail, warned: _saveWarned, written: !!_savedRaw };
      },
      corrupt: () => { try { localStorage.setItem(SAVE_KEY, '{"broken":'); } catch (_) {} return '主档已写坏'; },
      wins: (v) => { save.wins = v; writeSave(); return '通关次数=' + v; },
      stones: (v) => { save.stones = Math.max(0, Math.round(v || 0)); writeSave(); return save.stones; }
    },
    // 修为（存档里的那一档，进阶门的门槛认它，不认本局 G.player.level）
    cultLevel(n) {
      if (n == null) return save.cultivate.level || 1;
      save.cultivate.level = Math.max(1, n | 0); writeSave(); return save.cultivate.level;
    },
    cultXp() { return Math.floor(save.cultivate.xp || 0); },
    xpNeed() { return G.player ? (G.player.next || 0) : 0; },
    sfx(name) { if (typeof Sfx[name] === 'function') { Sfx[name](); return 'played:' + name; } return 'no such sfx'; },
    sfxList: ['hit', 'shoot', 'fire', 'nova', 'gem', 'heal', 'buff', 'burst', 'hurt', 'enemyDie', 'boss', 'warn', 'bossPhase', 'levelup', 'win', 'lose']
  };

  // 数据层补标：items.js 在加载时给 MATERIALS 打 .mat=true，
  // 但 late.js / late2.js / late3.js / value.js 是在 items.js 之后才 push 进 MATERIALS 的，
  // 那些后补材料漏了 .mat，导致杂材柜在数据层不被认作材料（无「材料」标签、不计入炼丹材料）。
  // game.js 最后加载，此刻所有 push 都已发生，统一补一次，确保数据层一致。
  for (const m of (window.MATERIALS || [])) m.mat = true;

  buildGrass();
  refreshTitle();
  syncMute();
  syncSettingsUI();
  // 老存档：手里已握着可移栽的灵药（如芝龙果），读档即留一株作种入园
  {
    const _tr = autoTransplant(true);
    if (_tr.length) setTimeout(function () { try { banner('移栽入园 · ' + _tr.map(m => m.name).join('、') + ' ×1 · 此后定期可采'); Sfx.gem(); } catch (e) {} }, 1250);
  }
  if (pendingZhujiGift) {
    pendingZhujiGift = false;
    setTimeout(function () { try { banner('宗门旧例 · 补授筑基丹一枚'); Sfx.buff(); } catch (e) {} }, 900);
  }
  if (pendingTenglongGift) {
    pendingTenglongGift = false;
    setTimeout(function () { try { banner('木族旧账 · 补授《腾龙丹方》一枚'); Sfx.buff(); } catch (e) {} }, 1100);
  }
  if (pendingZhilongPlant) {
    pendingZhilongPlant = false;
    setTimeout(function () { try { banner('旧账 · 灵界药圃补种芝龙果一株'); Sfx.gem(); } catch (e) {} }, 1500);
  }
  if (pendingHetiGift) {
    pendingHetiGift = false;
    setTimeout(function () { try { banner('旧账 · 补发万妙丹一枚（合体关已可再试）'); Sfx.buff(); } catch (e) {} }, 1700);
  }
  scheduleLoop();   // 主循环点火（20261111I：走 scheduleLoop，和看门狗共用一套防重入）
})();

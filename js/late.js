// ============================================================================
// 第二部：筑基 · 结丹（越国篇 / 乱星海篇）
//
// 依《凡人修仙传》原著第 2-5 卷编排，接在血色禁地之后：
//   地火之屋（炼丹筑基 / 地火暴动）→ 燕家堡（夺宝大会 / 假名厉飞雨）
//   → 金鼓原（七派溃败）→ 古传送阵（齐云霄 / 独自走）
//   → 乱星海魁星岛（法力枯竭，非跌境）→ 六连殿出海（婴鲤兽 / 古长老）
//   → 海猿岛闭关（曲魂凝煞丹 / 噬金虫）→ 天星城 → 凝翠岛（杀妖取丹）
//   → 闭府结丹（六十年）→ 青竹小轩（紫灵 / 天雷竹）→ 古修遗址（玄骨夺曲魂）
//   → 虚天殿（极阴 / 玄骨 / 虚天鼎）→ 奇渊岛（风希不可敌 / 斩毒蛟夺翅）
//
// 本文件只往原有的表里追加数据，不改动炼气篇的任何一条。
// 加载顺序：encounters.js 之后、game.js 之前。
// ============================================================================
(function () {

  // ========================= 一、境界：筑基 / 结丹 =========================
  // 炼气期十三层止于 lv 35。此后每上一层，都是一道真正的大坎。
  // 原著境界写的是「结丹」，结出来的那颗丹才叫金丹 —— 名字不能倒着叫。
  window.REALM_LAYERS.push(
    { lv: 36, name: '筑基初期', hp: 70,  dmg: 0.14, atk: 0.10, spd: 0.03, skill: 'sword', note: '灵液化真元，寿元倍增' },
    { lv: 42, name: '筑基中期', hp: 90,  dmg: 0.15, atk: 0.11, spd: 0.03, skill: 'orb',   note: '法力渐厚，可御数宝' },
    { lv: 48, name: '筑基后期', hp: 120, dmg: 0.16, atk: 0.12, spd: 0.04, skill: 'nova',  note: '神识大进，御器成阵' },
    { lv: 56, name: '结丹初期', hp: 200, dmg: 0.22, atk: 0.14, spd: 0.04, skill: 'frost', note: '丹成之日，一方称尊' },
    { lv: 64, name: '结丹中期', hp: 240, dmg: 0.24, atk: 0.15, spd: 0.04, skill: 'fire',  note: '金丹运转，法力不绝' },
    { lv: 72, name: '结丹后期', hp: 300, dmg: 0.26, atk: 0.16, spd: 0.05, skill: 'mingwang', note: '金丹圆满，只待凝婴' }
  );

  // ========================= 二、材料 =========================
  window.MATERIALS.push(
    { id: 'm_yaodan',  name: '妖丹',     icon: '🦪', rarity: 3, desc: '海中妖兽的内丹，腥气里裹着灵气。乱星海的硬通货。' },
    { id: 'm_banyao',  name: '伴妖草',   icon: '🌿', rarity: 3, desc: '只长在大妖巢穴旁。妖气养它，它也引妖。' },
    { id: 'm_jinlei',  name: '金雷竹',   icon: '🎋', rarity: 4, desc: '万年天雷竹，竹节里锁着雷。炼飞剑最好的一味。' },
    { id: 'm_lingru',  name: '万年灵乳', icon: '🥛', rarity: 4, desc: '石钟乳滴了万年，在洼里凝成一小汪。' },
    { id: 'm_yanghun', name: '养魂木',   icon: '🪵', rarity: 4, desc: '木心存魂。鬼修见了要抢，器灵住了不肯走。' },
    { id: 'm_xueyu',   name: '血玉',     icon: '🩸', rarity: 2, desc: '鬼灵门以血养的玉，握久了心里发燥。' },
    { id: 'm_zhizhu',  name: '血玉蜘蛛卵', icon: '🥚', rarity: 4, desc: '卵壳上爬着血丝，摸上去是暖的。虚天殿里取鼎，就靠它。', unique: true }
  );

  // ========================= 三、成品 =========================
  window.ITEMS.push(
    // ---- 秘籍 ----
    // 剧情所得的高阶功法：化开就学会一门功法，从此按「学 / 装 / 练层」走
    { id: 'qingyuan', name: '青元剑诀', rarity: 4, icon: '📗', req: 36, teach: 'qingyuan', desc: '习得《青元剑诀》。李化元所授，残缺处自己补上了', unique: true },
    { id: 'dayan',    name: '大衍诀',   rarity: 4, icon: '📘', req: 36, teach: 'dayan', desc: '习得《大衍诀》前四层。元神培炼之法', unique: true },
    // ---- 丹药（杀人越货 / 殿中所得，不是丹方） ----
    // 降尘丹是六连殿拿命换的东西，古长老身上那几枚就是全部来历；
    // 补天丹是虚天殿二层的存货。这两味原著里都不是韩立炼出来的，所以不给丹方。
    { id: 'jiangchen', name: '降尘丹', rarity: 4, icon: '🌫', req: 40, desc: '修为 +22%，上限 +50。六连殿请一位假丹修士出手，就赠一颗——原著里此丹只「有一定几率」助结丹', effect: { xpMul: 0.22, maxhp: 50 } },
    // 雪灵水：第376章，透明清水样液体，启盖一股奇寒阴气 —— 结丹「必须服用」的灵物，六连殿白水楼重金求得
    { id: 'xueling', name: '雪灵水', rarity: 4, icon: '💧', req: 48, desc: '透明清水样液体，启盖便有一股奇寒阴气扑面。辅助结丹、增加结丹几率必须服用的灵物，世间难求', effect: { maxhp: 40, regen: 1 } },
    // 碧焰酒：裂风兽一族以化形阶妖丹酿的灵酒，原著里韩立借它冲过结丹中期这道瓶颈
    { id: 'biyanjiu', name: '碧焰酒', rarity: 4, icon: '🍶', req: 60, desc: '碧绿之极，酒香浓烈。裂风兽一族以化形妖丹所酿，结丹中期瓶颈就靠这一口冲过去', effect: { dmg: 0.15 } },
    // 原著只把它们写成「有助突破瓶颈」的辅助灵丹，没点名是哪一道关卡 —— 故只作修行辅助，不设门槛
    { id: 'haoyuan', name: '昊元丹', rarity: 3, icon: '🔵', req: 56, desc: '结丹期修士突破瓶颈、增进修为的灵丹。服下进境快上几分', effect: { xpMul: 0.12 } },
    { id: 'peiyin',  name: '培婴丹', rarity: 4, icon: '💊', req: 82, desc: '上古宗门镇宗的绿色灵丹，洗筋易髓、壮大元婴，使人更易破修炼瓶颈', effect: { xpMul: 0.18 } },
    { id: 'butian',    name: '补天丹', rarity: 4, icon: '☀', req: 52, desc: '伤害 +30%，上限 +80，回血 +1.5。从虚天鼎里取出来的那一颗——鼎没取出，丹只现世一枚', effect: { dmg: 0.30, maxhp: 80, regen: 1.5 }, unique: true },
    // ---- 兵器 / 护甲 ----
    { id: 'w_qingzhu', name: '青竹蜂云剑', rarity: 4, icon: '⚔', slot: 'weapon', req: 56, desc: '伤害 +45%，重击 +8%。本命飞剑，七十二口，化蜂成云', effect: { dmg: 0.45, crit: 0.08 }, craftOnly: 'forge' },
    { id: 'a_yunwen',  name: '云纹法衣',   rarity: 4, icon: '👘', slot: 'armor', req: 44, desc: '上限 +90，减伤 16%。云纹自生，水火不侵', effect: { maxhp: 90, armor: 0.16 }, craftOnly: 'forge' },
    // ---- 佩饰 / 符宝 ----
    { id: 't_shijin',  name: '噬金虫袋', rarity: 4, icon: '🐛', slot: 'trinket', req: 46, desc: '拾取 +50%，伤害 +12%。袋里那窝虫子，见石就啃', effect: { pickup: 0.5, dmg: 0.12 }, unique: true },
    { id: 't_hunyuan', name: '混元钵',   rarity: 4, icon: '🥣', slot: 'trinket', req: 46, desc: '减伤 10%，上限 +50。古长老的护身之宝，钵口一圈旧血洗不掉', effect: { armor: 0.10, maxhp: 50 }, unique: true },
    { id: 't_cantu',   name: '虚天残图', rarity: 4, icon: '🗺', slot: 'trinket', req: 40, desc: '修为 +12%，拾取 +20%。一角酥了的旧皮，阵纹是上古的路子', effect: { xpMul: 0.12, pickup: 0.2 }, unique: true },
    { id: 't_dayi',    name: '大挪移令', rarity: 4, icon: '🪪', slot: 'trinket', req: 44, desc: '移速 +12%，减伤 6%。古传送阵的钥匙，捏在手里像捏着一块冰', effect: { spd: 0.12, armor: 0.06 }, unique: true },
    { id: 't_xutianding', name: '虚天鼎', rarity: 4, icon: '🏺', slot: 'trinket', req: 56, desc: '伤害 +25%，上限 +60。鼎内有乾坤，装了半个虚天殿', effect: { dmg: 0.25, maxhp: 60 }, unique: true },
    { id: 't_yinyue',  name: '银月',     rarity: 4, icon: '🌙', slot: 'trinket', req: 58, desc: '回血 +2，重击 +8%。鼎里的器灵，认主是后来的事', effect: { regen: 2, crit: 0.08 }, unique: true },
    { id: 't_honghuang', name: '洪荒古宝', rarity: 4, icon: '🔱', slot: 'talisman', req: 54, desc: '伤害 +26%，重击 +8%。荒岛土山下压了三百年的东西，认主', effect: { dmg: 0.26, crit: 0.08 }, unique: true },
    // 燕家堡从王蝉手里捡的符宝 —— 原著里就这么一件，毒发时他连符宝都顾不上收
    { id: 'fb_jinkulou', name: '金骷髅符宝', rarity: 4, icon: '💀', slot: 'talisman', req: 40, desc: '伤害 +18%，重击 +6%。骷髅口里衔着一枚金珠，咬人时咯咯地响', effect: { dmg: 0.18, crit: 0.06 }, unique: true },
    { id: 'fb_fenglei', name: '风雷翅', rarity: 4, icon: '🪽', slot: 'talisman', req: 60, desc: '移速 +20%，伤害 +15%。八级妖兽炼的，展开带风雷声', effect: { spd: 0.20, dmg: 0.15 }, craftOnly: 'forge' }
  );

  // 索引重建：成品 + 材料（items.js 里那份是加载时算的，追加后要重算）
  window.ALL_ITEMS = window.ITEMS.concat(window.MATERIALS);

  // ========================= 四、配方 =========================
  // 降尘丹、补天丹没有丹方 —— 原著里它们是抢来的、殿里带出来的，不是炼出来的。
  // 剩下的三样才是韩立自己动手做的：法衣、本命飞剑、风雷翅。炼器比炼丹更看火候。
  window.RECIPES.push(
    { id: 'r_a_yunwen', kind: 'forge', name: '云纹法衣', out: 'a_yunwen', outN: 1, cost: 1600, req: 44, rate: 0.60,
      mats: [['m_hantie', 2], ['m_xueyu', 2], ['m_yusui', 3]],
      desc: '寒铁抽丝，血玉压纹。穿上它，水火都近不了身。' },
    { id: 'r_w_qingzhu', kind: 'forge', name: '青竹蜂云剑', out: 'w_qingzhu', outN: 1, cost: 3200, req: 56, rate: 0.40,
      mats: [['m_jinlei', 2], ['m_xuantie', 3], ['m_yusui', 3]],
      desc: '七十二口，一口一雷。炼成那日，竹节里的雷全空了。' },
    { id: 'r_fb_fenglei', kind: 'forge', name: '风雷翅', out: 'fb_fenglei', outN: 1, cost: 2800, req: 60, rate: 0.50,
      mats: [['m_yaodan', 2], ['m_xueyu', 2], ['m_lingmo', 5], ['m_jinlei', 1]],
      desc: '照风希那只仿的。真品飞起来带雷，这只只能带风。' }
  );

  // ========================= 五、敌人 =========================
  Object.assign(window.ENEMY_TYPES, {
    guiling: { name: '鬼灵门弟子', hp: 120, spd: 62, dmg: 20, r: 10, xp: 5, spr: 'assassin', drop: 0.055, tier: 0, dash: true, mats: ['m_xueyu', 'm_fuzhi', 'm_lingmo'] },
    // skillDrop：这些人身上揣着自家功法，杀了就有机会摸走法诀
    // 原先这里挂 skillDrop: sk_xuemo —— 但那本功法物品与技能都不存在（1.2% 概率掉出一本空书）。
    // 全书没有低阶魔道法诀可换（魔道类都是 rarity 4，给 170 HP 的越国小怪掉太重），故移除该掉落。
    moxiu:   { name: '魔道修士',   hp: 170, spd: 54, dmg: 24, r: 11, xp: 6, spr: 'mo',       drop: 0.060, tier: 0, mats: ['m_xueyu', 'm_xuesha', 'm_hantie'] },
    haishou: { name: '海妖兽',     hp: 210, spd: 58, dmg: 26, r: 11, xp: 7, spr: 'haishou',  drop: 0.075, tier: 0, mats: ['m_yaodan', 'm_banyao'] },
    yuyao:   { name: '婴鲤兽',   hp: 150, spd: 74, dmg: 22, r: 9,  xp: 6, spr: 'snake',    drop: 0.060, tier: 0, wob: true, mats: ['m_yaodan'] },
    guixiu:  { name: '鬼物',       hp: 250, spd: 70, dmg: 30, r: 10, xp: 8, spr: 'guixiu',   drop: 0.080, tier: 0, mats: ['m_yanghun', 'm_xueyu'], skillDrop: { id: 'sk_xuanyin', chance: 0.010 } },
    kui:     { name: '机关傀儡',   hp: 300, spd: 34, dmg: 28, r: 13, xp: 8, spr: 'kui',      drop: 0.080, tier: 0, mats: ['m_xuantie', 'm_hantie'], skillDrop: { id: 'sk_sanyan', chance: 0.010 } },
    dujiao:  { name: '毒蛟',       hp: 420, spd: 62, dmg: 38, r: 14, xp: 10, spr: 'dujiao',  drop: 0.100, tier: 0, wob: true, mats: ['m_yaodan', 'm_banyao'] }
  });

  // ========================= 六、洞府 =========================
  Object.assign(window.CAVES, {
    cuiping: {
      id: 'cuiping', name: '内门洞府', pos: '黄枫谷·内门 洞府', from: 'zhuji',
      desc: '内门弟子分的洞府，灵脉直通山腹。石室三间，另有一眼灵泉。',
      quote: '从药园搬到内门，走了半日。路上没人送。',
      capLevel: 58, restStone: 120, restXp: 0.28,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '内门灵脉厚，一夜静修，胜过外门半年。'
    },
    xiaohuan: {
      id: 'xiaohuan', name: '小寰岛洞府', pos: '乱星海·小寰岛', from: 'kuixing',
      desc: '一座无人小岛，礁石底下凿出闭关的石室。涨潮时浪声灌满整条甬道。',
      quote: '海外无亲无故，反倒干净。',
      capLevel: 70, restStone: 200, restXp: 0.26,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '海岛灵气带着咸味，比越国浓得多。',
      // 原著：『新洞府除了一个简易的药园和两个隐秘的密室』——岛上也开了一小片地
      gardens: [{
        id: 'xiaohuan', name: '简易药园', from: 'kuixing',
        tip: '礁石后头开出来的一小片地，风大，得拿竹篱挡着。种的是从百药园带出来的旧种。',
        pool: ['m_huangqiucao', 'm_ziyehua', 'm_wangyuecao', 'm_qixingcao', 'm_sanwucao']
      }]
    },
    // 原著：韩立 58 岁到天星城，租一间洞府闭死关，126 岁结丹。
    // 小寰岛那个洞府（灵石/灵脉都薄）撑不到结丹，青竹小轩又要等结丹之后才开张 ——
    // 中间这一段必须有一间天星城的洞府，否则结丹关永远吃不到「原著洞府 +30%」。
    xingcheng: {
      id: 'xingcheng', name: '天星城·租来的洞府', pos: '乱星海·天星城 外城 出租洞府', from: 'jiedan',
      desc: '外城一间租来的石室，三丈见方，灵脉接的是城中公用的一条。墙上还能看见上一任租客刻的记号。',
      quote: '租来的地方，只求一件事：没人敲门。',
      capLevel: 72, restStone: 260, restXp: 0.26,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '城中灵气不算厚，胜在稳。颠倒五行阵一布，外头的声音就进不来了。'
    },
    qingzhuxuan: {
      id: 'qingzhuxuan', name: '青竹小轩', pos: '乱星海·天星城 外街', from: 'qingzhu',
      desc: '一间小铺面，前头卖符箓法器，后头就是丹房。铺子开了二十余年。',
      quote: '入世也是修行。人来人往，看多了也就明白了。',
      capLevel: 80, restStone: 320, restXp: 0.24,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '城中灵气不弱，铺子后头更静。'
    }
  });

  // ========================= 七、地图 =========================
  // 境界顺序：炼气十三 →（地火之屋筑基）→ 筑基初中后 →（闭府结丹）→ 结丹初中后
  // endLevel：这一图打完才落地的境界突破，不写在 startLevel 上（门还没进就筑基说不过去）
  window.MAPS.push(
    // ---------------- 筑基 · 越国 ----------------
    {
      id: 'zhuji', name: '黄枫谷·地火之屋', pos: '越国·黄枫谷 地火之屋', arc: 'C',
      type: 'boss', tag: '剧情战',
      desc: '三味主药，一炉丹，一间引着地火的石室。丹成那天，地火先炸了。',
      startLevel: 35, endLevel: 36, startSkills: { sword: 4, fire: 3, orb: 2, nova: 2 },
      unlock: 'xuese', next: 'yanjia', cave: 'cuiping',
      diff: 1.6, bossAt: 0, intro: 'zhuji', outro: 'zhuji_out',
      enemies: ['disciple', 'assassin'], elites: ['丹房执事', '火灵'],
      // 地火之屋是炼丹房，不出灵草；炉边只有尸傀骨粉、玉髓与地火边生的火灵草
      mats: ['m_shihui', 'm_yusui', 'm_huoling', 'm_lingzhi'],
      // 地火凝成的火灵没有同族可召，summon 置空 —— 只烧不叫人
      boss: { kind: 'beast', name: '地火之灵', hp: 3600, spd: 54, dmg: 22, r: 18, spr: 'huoling', scale: 6.0, summon: '' },
      reward: { stones: 300, items: ['qingyuan'], mats: [['m_huoling', 2], ['m_lingzhi', 2]] },
      clearTitle: '筑基已成',
      clearDesc: '地火退了，丹也成了。灵液化真元，炼气到筑基那道坎，跨过去了。',
      clearTitleLock: '地火之屋 · 未成',
      clearDescLock: '炉底那枚丹没成，三味主药还差着。地火之屋是筑基的门槛，人不进筑基，后头的路走不出去。',
      clearTitleFail: '筑基未成',
      clearDescFail: '药力散尽，那道瓶颈终究没撞开。这一炉散了，还得再备一炉。'
    },
    {
      id: 'yanjia', name: '燕家堡', pos: '越国·燕家堡', arc: 'C',
      type: 'combat', tag: '战斗',
      desc: '受李化元之命，带董萱儿赴燕家堡夺宝大会。堡门挂红，来客一半佩着鬼灵门的腰牌。',
      startLevel: 36, startSkills: { sword: 4, fire: 3, orb: 2, nova: 2 },
      unlock: 'zhuji', next: 'jingu',
      diff: 1.75, bossAt: 120, intro: 'yanjia',
      enemies: ['guiling', 'moxiu', 'assassin'],
      elites: ['鬼灵门·执事', '血灵阵眼'],
      mats: ['m_xueyu', 'm_xuesha', 'm_hantie', 'm_yusui', 'm_fuzhi'],
      boss: { kind: 'mo', name: '鬼灵门少主·王蝉', hp: 4200, spd: 58, dmg: 26, r: 19, spr: 'wangchan', scale: 4.4 },
      reward: { stones: 460, items: ['fb_jinkulou'], mats: [['m_xueyu', 2], ['m_yusui', 2]] },
      outro: 'yanjia_out',
      clearTitle: '燕家堡已破',
      clearDesc: '血灵阵破了一角。王蝉手背上中了墨蛟之毒，退走前把「厉飞雨」三个字记住了。'
    },
    {
      id: 'jingu', name: '金鼓原', pos: '越国·金鼓原', arc: 'C',
      type: 'boss', tag: '剧情战',
      desc: '七派联军与魔道六宗决战之地。战线一破，身后就再没人接应。',
      startLevel: 42, startSkills: { sword: 5, fire: 3, orb: 3, nova: 2, frost: 1 },
      unlock: 'yanjia', next: 'guchuan',
      diff: 1.9, bossAt: 0, intro: 'jingu', outro: 'jingu_out',
      enemies: ['moxiu', 'guiling', 'ghoul', 'assassin'],
      elites: ['魔道长老', '傀儡兽'],
      mats: ['m_xueyu', 'm_xuesha', 'm_hantie', 'm_xuantie', 'm_shihui'],
      boss: { kind: 'blood', name: '鬼灵门·执法长老', hp: 5200, spd: 58, dmg: 30, r: 19, spr: 'mo', scale: 4.6 },
      reward: { stones: 680, items: ['a_yunwen'] },
      clearTitle: '金鼓原已破',
      clearDesc: '阵列没了，断旗还在。黄枫谷的高层早走了，留下的都是没人要的。'
    },
    {
      id: 'guchuan', name: '古传送阵', pos: '越国·荒山古阵', arc: 'C',
      type: 'story', tag: '剧情',
      desc: '辛如音验出是古传送阵、修好阵图；韩立按图在灵石矿底修复。阵纹一亮，天南就在身后了。',
      startLevel: 44, startSkills: { sword: 5, fire: 3, orb: 3, nova: 2, frost: 1 },
      unlock: 'jingu', next: 'kuixing',
      // 原著 X3C363《传送》：王蝉率魔道追兵压到矿底，韩立不是要打赢，是要在阵纹描完前站住。
      // 守阵模式：撑过 34 息阵成脱身；脚本刷的追兵只是压力，清光也不提前结算。
      trial: { label: '古传送阵', unit: '魔道追兵', tail: '阵纹描完，便可脱身',
        banner: '古传送阵 · 守住阵心，阵纹描完便可脱身', need: 5,
        enemies: ['moxiu', 'assassin', 'guiling'] },
      mode: { kind: 'hold', sec: 34, tip: '守住阵心 · 阵纹渐亮', win: '阵成 · 黄光吞没，脱身', radius: 260 },
      reward: { stones: 360, mats: [['m_xuantie', 2], ['m_hantie', 2]] },
      clearTitle: '越国已远',
      clearDesc: '黄光散尽，矿底的洞窟空了。他和曲魂一同站进阵中，魔道的攻击全落在虚空里。'
    },

    // ---------------- 乱星海 ----------------
    {
      id: 'kuixing', name: '魁星岛', pos: '乱星海·魁星岛', arc: 'D',
      type: 'story', tag: '剧情',
      desc: '落点是一座孤岛石屋。曲魂砍坏另一端的阵，又劈开巨石——外面是无边的大海。真元被吸干，修为跌回炼气，得从头重修。',
      startLevel: 44, startSkills: { sword: 5, fire: 4, orb: 3, nova: 3, frost: 1 },
      unlock: 'guchuan', next: 'liulian', cave: 'xiaohuan',
      reward: { stones: 320, mats: [['m_yaodan', 1]] },
      clearTitle: '海外落脚',
      clearDesc: '小寰岛的石室挖成了。涨潮时浪声灌满整条甬道，倒比越国清静。'
    },
    {
      id: 'liulian', name: '六连殿·出海捕妖', pos: '乱星海·外海', arc: 'D',
      type: 'combat', tag: '战斗',
      desc: '六连殿雇散修出海。这一趟要捕的是一头婴鲤兽——捕到了，才知道雇主是谁。',
      startLevel: 46, startSkills: { sword: 5, fire: 4, orb: 3, nova: 3, frost: 2 },
      unlock: 'kuixing', next: 'haian',
      diff: 2.0, bossAt: 150,
      enemies: ['haishou', 'yuyao', 'moxiu'],
      elites: ['六级妖兽·婴鲤兽', '极阴岛·乌丑'],
      mats: ['m_yaodan', 'm_banyao', 'm_yusui', 'm_xuantie'],
      boss: { kind: 'mo', name: '六连殿·古长老', hp: 5800, spd: 52, dmg: 32, r: 19, spr: 'mo', scale: 4.6 },
      reward: { stones: 760, items: ['t_hunyuan'], grants: [['jiangchen', 5]], mats: [['m_yaodan', 3], ['m_banyao', 1]] },
      outro: 'liulian_out',
      clearTitle: '古长老已毙',
      clearDesc: '结丹初期的人，死在筑基修士的阵里。混元钵与降尘丹，都进了袋。'
    },
    {
      id: 'haian', name: '海猿岛·闭关', pos: '乱星海·海猿岛', arc: 'D',
      type: 'story', tag: '剧情',
      desc: '荒岛一座，灵脉勉强够用。在此结丹四年，没成，根基却一层层夯回去了。',
      startLevel: 48, startSkills: { sword: 6, fire: 4, orb: 3, nova: 3, frost: 2 },
      unlock: 'liulian', next: 'tianxing',
      reward: { stones: 420, items: ['t_shijin'], mats: [['m_yaodan', 2], ['m_yusui', 2]] },
      clearTitle: '四年已过',
      clearDesc: '法力补齐，根基稳住。礁石缝里那窝金虫，也养成了气候。'
    },
    {
      id: 'tianxing', name: '天星城', pos: '乱星海·天星城', arc: 'D',
      type: 'market', tag: '坊市',
      desc: '乱星海第一大城。正道、魔道、星宫三方在此摆摊，谁也不问谁的来历。',
      startLevel: 50, startSkills: { sword: 6, fire: 4, orb: 3, nova: 3, frost: 2 },
      unlock: 'haian', next: 'ningcui',
      reward: { stones: 0 },
      clearTitle: '城中一游',
      clearDesc: '妖丹换灵石，灵石换法器。乱星海的规矩，就是价钱。'
    },
    {
      id: 'ningcui', name: '凝翠岛·杀妖取丹', pos: '乱星海·凝翠岛', arc: 'D',
      type: 'combat', tag: '战斗',
      desc: '礁盘上养着一株霓裳草，叶色随珊瑚变换。绿液催到百年，展叶时妖就自己浮上来。',
      startLevel: 52, startSkills: { sword: 6, fire: 4, orb: 3, nova: 3, frost: 3 },
      unlock: 'tianxing', next: 'jiedan',
      diff: 2.1, bossAt: 140,
      enemies: ['haishou', 'yuyao'],
      elites: ['七级妖兽', '妖蟒'],
      mats: ['m_yaodan', 'm_banyao', 'm_jinlei', 'm_yusui'],
      // 原著凝翠岛只写「杀妖取丹五年」，未点名是哪一种妖兽 —— 不臆造具体种名
      boss: { kind: 'beast', name: '七级妖兽', hp: 6400, spd: 60, dmg: 30, r: 22, spr: 'beast4big', scale: 4.6, summon: 'haishou' },
      reward: { stones: 900, mats: [['m_yaodan', 4], ['m_jinlei', 1]] },
      outro: 'ningcui_out',
      clearTitle: '妖丹已足',
      clearDesc: '石台上堆了三百多枚妖丹。料备够了，剩下的不是打出来的。'
    },
    {
      id: 'jiedan', name: '天星城·闭府结丹', pos: '乱星海·天星城 租来的洞府', arc: 'D',
      type: 'story', tag: '剧情',
      desc: '逃到海猿岛修了四年，结丹失败；偷回小寰岛得了噬金虫。再到天星城租一间洞府，颠倒五行阵护住洞府，闭死关。石门一落，外头就是六十年。',
      startLevel: 54, endLevel: 56, startSkills: { sword: 6, fire: 4, orb: 3, nova: 3, frost: 3 },
      unlock: 'ningcui', next: 'miaoyin', cave: 'xingcheng',
      reward: { stones: 1000, mats: [['m_yaodan', 3], ['m_lingru', 1]] },
      clearTitle: '结丹已成',
      clearDesc: '六十年闭门，一枚丹。出关那日，妙音门传来消息——他们在找一个压得住丹火的人。',
      // 这一图有三条结局，界面不能一律写「结丹已成」：
      // 物事未齐 → 石门没落（第376章：缺雪灵水/天火液，结丹率低到百分之一以下，他不会白坐）
      // 冲关失败 → 丹气散尽（第386章：海猿岛坐足四年，一无所成）
      clearTitleLock: '石门未闭',
      clearDescLock: '雪灵水与天火液，是修士结丹时必须服用的两味灵物。缺一味，闭下去也只是白坐。他把阵旗收了，石门没落。',
      clearTitleFail: '结丹未成',
      clearDescFail: '一炉丹气散尽，石室里只剩一股焦味。结丹这道关，试过才知道差在哪一线。'
    },

    // ---------------- 结丹 ----------------
    // 原著 126 岁结丹 → 受妙音门之邀追讨失物（遇极阴）→ 结识紫灵、得天雷竹、成为名义长老。
    // 这一段是紫灵第一次出场，也是青竹蜂云剑的材料出处，不能省。
    {
      id: 'miaoyin', name: '妙音门·天雷竹', pos: '乱星海·妙音门 内海',
      arc: 'E',
      type: 'story', tag: '剧情',
      desc: '结丹之后，妙音门找上门：一批货被人吞了，要一个压得住场的人去讨。带队的是紫灵。',
      startLevel: 56, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'jiedan', next: 'qingzhu',
      reward: { stones: 1500, mats: [['m_jinlei', 2], ['m_yaodan', 3]] },
      clearTitle: '天雷竹到手',
      clearDesc: '极阴老祖横插一手，去讨货的人死得只剩几个。紫灵把一截天雷竹推过来：妙音门缺个名义长老，这截竹子当见面礼。'
    },
    // 原著：得天雷竹后入世二十年，炼器制符，用绿液把天雷竹养成万年金雷竹，
    // 147 岁炼成七十二口青竹蜂云剑 —— 本命法宝，从人界一路用到仙界。
    {
      id: 'qingzhu', name: '青竹小轩·入世二十年', pos: '乱星海·天星城 外街',
      type: 'story', tag: '剧情', arc: 'E',
      desc: '天星城外街一间小铺面，前头卖符箓法器，后头是丹房。那截天雷竹埋在院里，二十年绿液浇下来。',
      startLevel: 60, startSkills: { sword: 6, fire: 5, orb: 4, nova: 3, frost: 3 },
      unlock: 'miaoyin', next: 'guxiu', cave: 'qingzhuxuan',
      reward: { stones: 1200, items: ['w_qingzhu'], mats: [['m_jinlei', 2], ['m_yaodan', 3]] },
      clearTitle: '七十二口',
      clearDesc: '天雷竹养成了万年金雷竹，锯下七十二截。半年，七十二口青竹蜂云剑，一口一雷。'
    },
    // 原著：结丹修士金青邀他探古修遗址，三人合力破阵，撞上被封印三百年的玄骨上人。
    // 曲魂被玄骨夺去身躯，玄骨为虚天殿之事匆匆走了 —— 石壁上那幅残图，指的就是虚天殿。
    {
      id: 'guxiu', name: '古修遗址·玄骨', pos: '乱星海·无名荒岛',
      type: 'boss', tag: '剧情战', arc: 'E',
      desc: '金青那张残图上标的。阵还在，阵眼里压着一样东西——压了三百年。',
      startLevel: 64, startSkills: { sword: 6, fire: 5, orb: 4, nova: 3, frost: 3 },
      unlock: 'qingzhu', next: 'xutian',
      diff: 2.25, bossAt: 120, intro: 'guxiu', outro: 'guxiu_out',
      enemies: ['kui', 'guixiu', 'ghoul'],
      elites: ['守阵傀儡', '古修尸身'],
      mats: ['m_yanghun', 'm_lingru', 'm_xueyu', 'm_yusui'],
      boss: { kind: 'mo', name: '守阵古修遗骸', hp: 8600, spd: 50, dmg: 36, r: 21, spr: 'guxiuhai', scale: 5.0 },
      reward: { stones: 1400, items: ['t_honghuang'], mats: [['m_yanghun', 1], ['m_lingru', 1]] },
      clearTitle: '遗址已开',
      clearDesc: '洪荒古宝到手，曲魂却被那缕残魂夺走了——玄骨上人。他在石壁上留了一幅残图，指的就是虚天殿。'
    },
    {
      id: 'xutian', name: '虚天殿', pos: '乱星海·虚天殿', arc: 'E',
      type: 'boss', tag: '剧情战',
      desc: '三百年一开。外殿玄晶道、宝光阁、极妙幻境，内殿冰火道；进得去的，十不存三。',
      startLevel: 68, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'guxiu', next: 'wuzhong',
      diff: 2.25, bossAt: 0, intro: 'xutian', outro: 'xutian_out',
      enemies: ['guixiu', 'kui', 'ghoul', 'moxiu', 'guiling'],
      elites: ['阴灵', '守殿傀儡'],
      mats: ['m_yanghun', 'm_lingru', 'm_jinlei', 'm_yaodan', 'm_xueyu'],
      boss: { kind: 'mo', name: '玄骨上人', hp: 8600, spd: 56, dmg: 36, r: 20, spr: 'xuangu', scale: 5.0 },
      // 原著（四卷 431–500 章）：虚天殿内殿里六位元婴老怪同时现身，蛮胡子、万天明各以元婴
      // 出窍拼命，玄骨只是其中之一。这里把同场的几位老怪一起请出来（能力按主将派生，
      // 不动 BALANCE 的单只单击口径）。
      coBoss: [
        { kind: 'mo', name: '蛮胡子', spr: 'mo2', scale: 4.4, hpMul: 0.95, dmgMul: 0.92 },
        { kind: 'mo', name: '万天明', spr: 'xuangu', scale: 4.0, hpMul: 0.85, dmgMul: 0.88 }
      ],
      reward: { stones: 1400, items: ['t_xutianding', 't_yinyue', 'butian'], mats: [['m_lingru', 2], ['m_yanghun', 2]] },
      clearTitle: '虚天殿闭',
      clearDesc: '玄骨散了，鼎口压着一缕乾蓝的焰。鼎腹里那道银白身影睁了眼，没有出声。'
    },
    // 原著：虚天殿之后星宫到处找他，贿赂执事远遁外星海，在雾中岛凿洞府闭关几十年
    // （玄阴经、补天丹改灵根、三色噬金虫），195 岁破结丹中期，亲见龟妖渡化形雷劫。
    {
      id: 'wuzhong', name: '雾中岛·外星海', pos: '乱星海·外星海 雾中岛',
      arc: 'E',
      type: 'story', tag: '剧情',
      desc: '从虚天殿出来，星宫的人到处找他。贿赂了一个执事，远遁外星海，在雾里一座岛上闭关。',
      startLevel: 72, endLevel: 74, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'xutian', next: 'waihai',
      reward: { stones: 2200, mats: [['m_jinlei', 3], ['m_yaodan', 6]] },
      clearTitle: '结丹中期',
      clearDesc: '玄阴经练到第三层，补天丹把灵根提了一档，噬金虫里出了三色的。岛外那只龟妖渡化形雷劫，他躲在礁石后头看了一整夜。'
    },
    // 原著：为寻伴妖草摸进化形妖兽的洞府 —— 主人是九级裂风兽风希。
    // 风希没有杀他，给了他一杯碧焰酒（借此破结丹后期），也给了他一件差事：炼风雷翅。
    // 韩立用掺了绿液的万年灵乳骗三妖服下，先倒毒蛟，夺翅而走，被风希与妙鹤追了半个外星海。
    {
      id: 'waihai', name: '外星海·风希', pos: '乱星海·外星海', arc: 'E',
      type: 'boss', tag: '剧情战',
      desc: '这里的海水是黑的。他为一株伴妖草而来，摸进化形妖兽的洞府——洞府主人叫风希。',
      startLevel: 76, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'wuzhong', next: 'yuanyao',
      diff: 2.45, bossAt: 0, intro: 'waihai', outro: 'waihai_out',
      enemies: ['haishou', 'guixiu', 'kui', 'dujiao', 'yuyao'],
      elites: ['化形妖', '深海巨兽'],
      mats: ['m_yaodan', 'm_banyao', 'm_jinlei', 'm_yanghun'],
      boss: { kind: 'beast', name: '八级妖兽·毒蛟', hp: 9800, spd: 64, dmg: 40, r: 23, spr: 'dujiao', scale: 6.6, summon: 'yuyao' },
      // 原著（四卷 521–525 章）：毒蛟、妙鹤、九级裂风兽风希与几名元婴老道一同围来。
      // 妙鹤仍走续战（保原有顺序），这里把风希与那名元婴老道同时请上场。
      coBoss: [
        { kind: 'beast', name: '九级裂风兽·风希', spr: 'haishou', scale: 5.4, hpMul: 0.92, dmgMul: 0.95 },
        { kind: 'mo', name: '元婴老道', spr: 'moxiu', scale: 3.8, hpMul: 0.72, dmgMul: 0.85 }
      ],
      extraBoss: [{ kind: 'mo', name: '妙鹤真人', hp: 9200, spd: 58, dmg: 44, r: 20, spr: 'miaohe', scale: 5.2, summon: '' }],
      reward: { stones: 2000, items: ['fb_fenglei'], mats: [['m_jinlei', 2], ['m_yaodan', 4], ['m_lingmo', 4], ['m_xueyu', 2]] },
      clearTitle: '风雷翅已夺',
      clearDesc: '三妖喝了掺绿液的万年灵乳，毒蛟先倒。风雷翅到手，风希与妙鹤追了半个外星海——最后是妙音门的传送阵把他送回了内星海。'
    },
    // 原著：回内星海再遇元瑶、妍丽，答应为二人施还魂术护法。
    // 法术一起，方圆千里的修士都看见了 —— 温天仁就是这时候来的，鬼雾也是这时候来的。
    {
      id: 'yuanyao', name: '元瑶·还魂术', pos: '乱星海·无名荒岛',
      arc: 'E',
      type: 'story', tag: '剧情',
      desc: '元瑶要给死去的师姐妍丽施还魂术，请他把关。这样逆天的法术，一施起来，方圆千里的修士都看得见。',
      startLevel: 78, endLevel: 80, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'waihai', next: 'yinming',
      reward: { stones: 1800, mats: [['m_yanghun', 3], ['m_xueyu', 3]] },
      clearTitle: '鬼雾来了',
      clearDesc: '温天仁先到的，斗法正酣，海上起了一线黑影——不是云，是会吃人的雾。'
    },

    // ---------------- 支线：因缘所至 ----------------
    {
      id: 'heisha', side: true, sorder: 10, name: '越国·京城皇宫', pos: '越国·京城 皇宫地宫',
      type: 'combat', tag: '支线', unlockBy: 'e_liujing',
      desc: '护秦府入京，撞见黑煞教在宫墙底下血祭。教主不是别人，是越皇。',
      startLevel: 38, startSkills: { sword: 4, fire: 3, orb: 2, nova: 2 },
      unlock: null, next: null,
      diff: 1.8, bossAt: 130,
      enemies: ['moxiu', 'ghoul', 'assassin', 'guiling'],
      elites: ['血侍·冰妖', '血侍·铁罗', '血侍·青纹', '血侍·叶蛇'],
      mats: ['m_xueyu', 'm_xuesha', 'm_shihui', 'm_hantie'],
      boss: { kind: 'blood', name: '越皇', hp: 4600, spd: 50, dmg: 28, r: 20, spr: 'yuehuang', scale: 4.6 },
      extraBoss: [{ kind: 'mo', name: '黑煞教长老', hp: 5000, spd: 58, dmg: 30, r: 20, spr: 'neimen', scale: 5.2, summon: '' }],
      reward: { stones: 520, items: ['t_cantu'], mats: [['m_xuesha', 2], ['m_hantie', 2]] },
      outro: 'heisha_out',
      clearTitle: '黑煞教已灭',
      clearDesc: '越皇伏诛。虚天残图、血凝五行丹、《玄阴经》残本，都归了正道这边。'
    },
    {
      id: 'shiku', side: true, sorder: 9, name: '灵石矿·魔道矿场', pos: '越国边境 灵矿脉',
      type: 'combat', tag: '支线', unlockBy: 'e_captain',
      desc: '魔道六宗占了七派的灵石矿。正道修士要突一次，矿里守着的可不止人。',
      startLevel: 40, startSkills: { sword: 5, fire: 3, orb: 3, nova: 2 },
      unlock: null, next: null,
      diff: 1.85, bossAt: 135,
      enemies: ['moxiu', 'kui', 'guiling'],
      elites: ['魔道执事', '矿脉傀儡'],
      mats: ['m_xuantie', 'm_hantie', 'm_yusui', 'm_jingtie', 'm_xueyu'],
      // 原著魔道六宗在各处矿脉设「执事」管事（「矿监」全书 0 次）
      boss: { kind: 'swarm', name: '魔道执事', hp: 4400, spd: 44, dmg: 26, r: 19, spr: 'kui', scale: 4.6 },
      reward: { stones: 560, items: ['t_dayi'], mats: [['m_xuantie', 3], ['m_zhizhu', 1]] },
      outro: 'shiku_out',
      clearTitle: '矿场已夺',
      clearDesc: '阵旗倒了，灵石原矿堆了半座山。矿监的箱子里翻出一枚令牌、一只血丝缠着的卵。'
    },
  );

  // 陆师兄归位：原著里他死在血色禁地之前（欲害陈巧倩、夺筑基丹），
  // 不是在地火之屋里抢丹。地火之屋那一炉，从头到尾只有韩立一个人。
  window.MAPS.push({
    id: 'luxiong', side: true, sorder: 5, name: '黄枫谷·下山岔道', pos: '黄枫谷 山门外 岔道',
    type: 'combat', tag: '支线', unlockBy: 'e_luxiong', arc: 'B',
    // 地点在山门外，故挂黄枫谷·山门那张卡下（际遇仍在百药园遇上，见 encounters.js e_luxiong）
    sideOf: 'huangfeng',
    desc: '从坊市回谷的必经之路。两边的林子密得看不见人，喊一声也没人应。',
    startLevel: 18, startSkills: { sword: 5, fire: 3, orb: 2, nova: 1 },
    unlock: null, next: null,
    diff: 1.45, bossAt: 90,
    enemies: ['disciple', 'assassin'],
    elites: ['陆师兄的随从', '丹房护卫'],
    mats: ['m_yusui', 'm_hantie', 'm_lingmo', 'm_fuzhi'],
    boss: { kind: 'mo', name: '同门 陆师兄', hp: 2800, spd: 56, dmg: 17, r: 18, spr: 'luxiong', scale: 5.6 },
    reward: { stones: 260, mats: [['m_yusui', 2], ['m_hantie', 2], ['m_lingmo', 2]] },
    outro: 'luxiong_out',
    clearTitle: '岔道已静',
    clearDesc: '人埋在岔道边的土里，剑收进储物袋。陈师姐醒来，什么都不记得。'
  });

  // 大衍诀的来路 —— 原著里就这一处，不能挪到别处去：
  // 筑基之后，韩立搬进内门洞府，同门「林师兄」（千竹教叛徒）夜里来夺舍，
  // 反被韩立灭了神魂，从储物袋里得了《大衍诀》前四层。
  // 前四层到这儿为止；后三层在极西之地大衍神君手上，那是元婴以后的事。
  window.MAPS.push({
    id: 'linxiong', side: true, sorder: 8, name: '内门·洞府夜变', pos: '黄枫谷·内门 洞府',
    type: 'boss', tag: '支线', unlockBy: 'e_lin', arc: 'C',
    desc: '筑基之后分下的洞府。夜里石门被人从外头推开——来的是同门，来的也不只是同门。',
    startLevel: 36, startSkills: { sword: 4, fire: 3, orb: 2, nova: 2 },
    unlock: null, next: null,
    diff: 1.7, bossAt: 0, intro: 'lin', outro: 'lin_out',
    enemies: ['disciple', 'assassin'],
    elites: ['千竹教·傀儡', '夺舍残魂'],
    mats: ['m_shihui', 'm_yusui', 'm_hantie', 'm_fuzhi'],
    boss: { kind: 'mo', name: '千竹教·林师兄', hp: 3200, spd: 56, dmg: 19, r: 18, spr: 'linmo', scale: 6.4 },
    reward: { stones: 340, items: ['dayan'], mats: [['m_yusui', 2], ['m_shihui', 1]] },
    clearTitle: '夺舍未成',
    clearDesc: '林师兄的身子凉在石地上。储物袋里一枚玉简，写着《大衍诀》前四层。'
  });

  // ========================= 八、场景底色 =========================
  Object.assign(window.MAP_SCENERY, {
    zhuji:    { bg: { base: '#3b2f27', a: '#46382e', b: '#302520' }, decor: [['rock', 0.34], ['tuft', 0.06]] },
    yanjia:   { bg: { base: '#3b2f2a', a: '#463830', b: '#2f2521' }, decor: [['rock', 0.26], ['tree', 0.12], ['tuft', 0.10]] },
    jingu:    { bg: { base: '#3a2a24', a: '#452f28', b: '#2e211c' }, decor: [['rock', 0.38], ['tuft', 0.08]] },
    guchuan:  { bg: { base: '#282433', a: '#302b3d', b: '#1f1c28' }, decor: [['rock', 0.40], ['tuft', 0.08]] },
    kuixing:  { bg: { base: '#1f3a3c', a: '#264648', b: '#182e30' }, decor: [['rock', 0.30], ['tuft', 0.14]] },
    liulian:  { bg: { base: '#182c3c', a: '#1e3546', b: '#12222f' }, decor: [['rock', 0.22], ['tuft', 0.06]] },
    haian:    { bg: { base: '#1d3038', a: '#243c46', b: '#16262c' }, decor: [['rock', 0.34], ['tuft', 0.10]] },
    tianxing: { bg: { base: '#3a3630', a: '#45413a', b: '#2e2b26' }, decor: [['rock', 0.24], ['tuft', 0.12]] },
    ningcui:  { bg: { base: '#1c3a30', a: '#234638', b: '#152c25' }, decor: [['tuft', 0.36], ['rock', 0.20]] },
    jiedan:   { bg: { base: '#1b2b33', a: '#22343d', b: '#152129' }, decor: [['rock', 0.30], ['tuft', 0.06]] },
    xutian:   { bg: { base: '#2a2434', a: '#342c42', b: '#201b29' }, decor: [['rock', 0.34], ['tuft', 0.06]] },
    waihai:   { bg: { base: '#141e2a', a: '#1a2735', b: '#0e1620' }, decor: [['rock', 0.28], ['tuft', 0.04]] },
    miaoyin:  { bg: { base: '#1c3330', a: '#23403c', b: '#142624' }, decor: [['rock', 0.18], ['tree', 0.10], ['tuft', 0.16]] },
    wuzhong:  { bg: { base: '#1a2732', a: '#21313e', b: '#131d25' }, decor: [['rock', 0.32], ['tuft', 0.05]] },
    yuanyao:  { bg: { base: '#20232e', a: '#282b39', b: '#171922' }, decor: [['rock', 0.36], ['tuft', 0.04]] },
    heisha:   { bg: { base: '#33201f', a: '#3e2726', b: '#281917' }, decor: [['rock', 0.36], ['tuft', 0.06]] },
    shiku:    { bg: { base: '#2d2c2a', a: '#373632', b: '#232220' }, decor: [['rock', 0.48], ['tuft', 0.04]] },
    qingzhu:  { bg: { base: '#2c3f2a', a: '#354b32', b: '#233321' }, decor: [['tuft', 0.34], ['tree', 0.14], ['rock', 0.08]] },
    guxiu:    { bg: { base: '#232a30', a: '#2b343c', b: '#1a2026' }, decor: [['rock', 0.42], ['tuft', 0.05]] },
    luxiong:  { bg: { base: '#2f3a2b', a: '#374433', b: '#263023' }, decor: [['tree', 0.34], ['tuft', 0.18], ['rock', 0.08]] },
    linxiong: { bg: { base: '#40474c', a: '#4a5257', b: '#343a3e' }, decor: [['rock', 0.34], ['tuft', 0.05]] }
  });

  // ========================= 九、剧情对白 =========================
  Object.assign(window.MAP_STORIES, {
    // 陆师兄这一段在原著里发生在血色禁地之前（从坊市回谷的岔道上），
    // 韩立为陈巧倩出手，杀了陆师兄，得他抢来的灵药。
    luxiong: [
      ['旁白', '从坊市回谷的岔道上，林子里传来一声闷响。'],
      ['旁白', '一个女修倒在草里，内门弟子正俯身去解她的储物袋。'],
      ['陆师兄', '……谁？'],
      ['韩立', '（陈巧倩。黄枫谷内门弟子。她脸上泛着不正常的红。）'],
      ['韩立', '（催情迷药。他要的不只是储物袋。）'],
      ['陆师兄', '韩立。你一个药农，也敢管我的事？'],
      ['韩立', '（我在谷里忍了很多次。这一次不能忍——她要是醒不过来，这口锅就得我背。）'],
      ['旁白', '陆师兄拔剑。剑是新的，鞘上还挂着丹房的牌子。']
    ],
    luxiong_out: [
      ['旁白', '陆师兄倒在草丛里。储物袋散开，几株灵药滚出来。'],
      ['韩立', '（紫猴花、天灵果、玉髓芝。他从别处抢来的，正好凑我的炉。）'],
      ['旁白', '陈巧倩醒来时眼神是散的。韩立把一粒丹药喂进她嘴里，让她睡过去。'],
      ['韩立', '（这一夜的事，她不必记得。记得了，对她对我都不是好事。）'],
      ['旁白', '人埋进岔道边的土里。剑收进储物袋，丹房的牌子摘下来扔了。'],
      ['韩立', '（谷里少一个内门弟子，不会有人来问一个药农。）']
    ],

    // 内门洞府：大衍诀只从这一处来
    lin: [
      ['旁白', '内门洞府。三间石室，一眼灵泉。筑基之后分下来的，头一夜。'],
      ['旁白', '子时，石门被人从外头推开。进来的穿着黄枫谷的道袍。'],
      ['林师兄', '韩师弟。我这条路走到头了，借你的身子走一程。'],
      ['韩立', '（林师兄。谷里没人知道他师承何处，只知道他从不与人同修。）'],
      ['韩立', '（他袖口露出的那卷玉简，边角刻的是千竹教的符纹。）'],
      ['林师兄', '夺舍这一步，我备了三十年。你一个筑基初期，神魂还嫩。'],
      ['韩立', '（他说得对。可夺舍拼的不是年头，是谁更不肯死。）'],
      ['旁白', '灯灭了。石室里两团神魂扑在一起，谁也看不见谁。']
    ],
    lin_out: [
      ['旁白', '林师兄倒在自己的血里。神魂散尽的时候，眼睛还睁着。'],
      ['韩立', '（备了三十年，输在一间石室。）'],
      ['旁白', '储物袋里一枚玉简，边角磨得发圆，显然被人翻过无数遍。'],
      ['韩立', '（《大衍诀》前四层。养神、分神、御傀儡。）'],
      ['韩立', '（他叛出千竹教，把这半卷带在身上，是想有朝一日补全吧。）'],
      ['韩立', '（前四层够我用了。后三层在极西之地，那是元婴之后的事。）'],
      ['旁白', '石门重新落下。这一夜之后，他的神识比同阶厚了一层。']
    ],

    // 地火之屋：这一炉从头到尾只有韩立一个人。原著里筑基没有对手，
    // 但地火之屋本就靠地火，火脉一乱就是要命的事 —— 对手从人换成火。
    // 进门前的四句交代全是原著：ch213「三味主药……最起码也要花费数年的光景」、
    // 王师叔「真的只带来了一枚筑基丹」、李师祖「改成了是做弟子的应尽孝敬」；
    // ch214 圆厅「直径四五十丈」「一共在此开辟了三十六间炼器炼丹的地火间」、
    // 十九号「屋门一经关闭后，就和外界断绝一切联系了」。丑汉也是原文的叫法。
    zhuji: [
      ['旁白', '禁地回来那年冬天，三味主药栽进西北角。整整三年，他在百药园里等它们长成。'],
      ['韩立', '（王师叔只送来一枚筑基丹。李化元拿走的那些灵药，说是做弟子的孝敬。）'],
      ['旁白', '岳麓殿的坞石通道走到底，是一间四五十丈的圆厅，三十六间地火间环着地火口。'],
      ['丑汉', '十九号屋子。屋门一关就和外头断了，除非几位结丹期合力，谁也进不来。'],
      ['韩立', '（正好。炼丹这半年，最怕有人敲门。）'],
      ['旁白', '八个龙首喷出紫色火苗，银丝鼎悬在圆敦上方，慢慢转起来。'],
      ['韩立', '（三味主药，一炉丹。火候差一分，三年就白等。）'],
      ['旁白', '废丹倒进玉盒，再炼。一百多份料，前头炼废的，就当交学费。'],
      ['旁白', '丹在炉里转了三日。第四日，石缝里的地火忽然往上翻。'],
      ['韩立', '（火脉乱了。丹要成，火却先炸。）'],
      ['旁白', '地火凝成一头赤红的火灵，撞在丹炉上。'],
      ['韩立', '（丹在炉里，炉在我身后。这一步退不得。）']
    ],
    zhuji_out: [
      ['旁白', '地火退了。炉底剩一枚丹，圆得没有一丝纹。'],
      ['韩立', '（吞下去第三天，灵液在丹田里化开，一寸一寸凝成真元。）'],
      ['韩立', '（炼气期十三层，到此为止。再往上，是另一条路。）'],
      ['旁白', '出关那日，李化元召他去了一趟。'],
      ['李化元', '筑基了？'],
      ['韩立', '托师父的福。'],
      ['李化元', '《青元剑诀》你拿去。残缺的那几处，自己补。'],
      ['韩立', '（残卷。也好——残卷没人盯着。）'],
      ['李化元', '内门那间洞府空着，你自己去收拾。'],
      ['韩立', '（往后是内门弟子的名分。谷里的规矩，也跟着变了。）'],
      ['韩立', '（越国要变天了。魔道的探子，近来在山门外头转得勤。）']
    ],
    // 地火之屋「未达筑基」分支：丹药/主药/灵石没凑齐，这一关冲不过去。
    // 此时玩家仍是炼气，后面的路（内门洞府、燕家堡一章）都还锁着 —— 得先筑基。
    zhuji_out_lock: [
      ['旁白', '地火退了。炉底那枚丹，终究没能成。'],
      ['韩立', '（三味主药、筑基丹、三百灵石——还差几样。差一样，这关就过不去。）'],
      ['韩立', '（地火之屋是筑基的门槛。人没到筑基，后头的路就走不出去。）'],
      ['旁白', '石门没有开。内门那间洞府，要等筑基之后才归你。'],
      ['韩立', '（先回去，把丹药、主药、灵石备齐，再来冲这一关——筑基之前，燕家堡那章进不去。）']
    ],
    // 地火之屋「修为未达门槛」分支：破境之物即便齐了，炼气期十三层没站满也冲不动 → 勉励厚实根基
    zhuji_out_lock_lv: [
      ['旁白', '地火退了。炉里的火，终究还差最后一把。'],
      ['韩立', '（炼气期十三层都没站满——这身子骨，托不住筑基的气象。）'],
      ['韩立', '（地火之屋是筑基的门槛。修为没到，丹药再齐也是白搭，强冲只会丹毁功亏。）'],
      ['旁白', '石门没有开。内门那间洞府，要等修为到了、筑基之后才归你。'],
      ['韩立', '（先回去厚实根基，把炼气期十三层坐稳，再来冲这一关——筑基之前，燕家堡那章进不去。）']
    ],
    // 地火之屋「已备齐破境之物」分支：先问玩家是否就此突破（成败各凭把握，不替玩家做主）
    zhuji_out_ask: [
      ['旁白', '地火已熄，炉中那枚筑基丹温润如玉。三味主药、三百灵石，件件都在身上。'],
      ['韩立', '（东西齐了。可这一炉下去，成则踏入筑基，败则丹毁功亏——这一步，现在就走？）'],
      ['旁白', '石门外，内门洞府尚未开启；身后的路，要等这一关过去，才敞得开。']
    ],
    // 地火之屋「玩家已提前筑基」分支：省略突破剧情，直接进入「被发现已筑基」的对白
    zhuji_out_ready: [
      ['旁白', '地火退了。韩立立于石台，周身灵气凝而不散——筑基的气象，早已在身上养成了。'],
      ['李化元', '（这小子……竟已自行筑基了。）'],
      ['李化元', '筑基了？'],
      ['韩立', '托师父的福。'],
      ['李化元', '倒是省了我一番口舌。《青元剑诀》你拿去，内门那间洞府，也归你了。'],
      ['韩立', '（越国要变天了。魔道的探子，近来在山门外头转得勤。）']
    ],
    // 地火之屋「突破失败」分支：勉励玩家厚实根基，为下次破境做准备，然后退回洞府
    zhuji_out_fail: [
      ['旁白', '丹炉轰然一震，火舌倒卷。那枚筑基丹在灵力冲撞中碎成齑粉。'],
      ['韩立', '（功亏一篑……丹毁了，根基却还在。）'],
      ['韩立', '（不急。回去再炼几炉，厚实根基，下次破境便多一分把握。）'],
      ['旁白', '石门未开。内门洞府，仍要等筑基之后，才归你。']
    ],
    // 燕翎堡首进（ch245~250）：受李化元之命陪董萱儿赴夺宝大会、山峰候接、
    // 验帖破禁现堡、堡角竞武场鬼灵门绿袍人连败燕家。全程原著，无补写。
    yanjia: [
      ['旁白', '李化元一句话把这差事派了下来：代表黄枫谷，赴燕家的夺宝大会。'],
      ['韩立', '（头名彩头是符宝乾坤塔。结丹修士都眼馋的东西，派一个筑基初期去。）'],
      ['旁白', '越国十三州，燕家的根基却在最不起眼的蔺州。青良城外的燕梁山里，藏着燕翎堡。'],
      ['董萱儿', '一份邀请函翻来覆去看五六遍，真是个木头。燕家大门口，还能有什么危险？'],
      ['韩立', '（李师叔临行只叮嘱了一句：近来有修士陆续失踪，连筑基的也出了意外。）'],
      ['旁白', '两只双首骛落下来。燕雨与燕铃验过请帖，带二人往西飞了几十里。'],
      ['燕雨', '两位稍候。'],
      ['旁白', '他双手握住令牌，灵力狂注进去。黄光扫过虚空，五色毫光散尽——'],
      ['旁白', '三四十丈高的城墙压在两山之间，墙内是数不清的高大古式建筑。'],
      ['董萱儿', '咦——那边！'],
      ['旁白', '堡角一方平台上，白色光罩罩着两道人影。褐衣的燕家大汉，对面是个卷须灰眼的绿袍人。'],
      ['燕铃', '他们又开始了！打伤了小十五和小十六，长老还应了他们十场。'],
      ['韩立', '（绿袍。灰眼黄发。这些不是燕家的客人。）'],
      ['旁白', '五场，燕家败了四场。苍老的长老只丢下一句——鬼灵门的玄法，果然精妙绝伦。'],
      ['韩立', '（鬼灵门。天罗国魔道六宗之一，驱鬼役妖，精于毒术暗术。比越国最强的掩月宗，还强三分。）'],
      ['鬼灵门少主', '剩下五场，等燕家生死堂的弟子到了再比。久闻燕家血修士的大名。'],
      ['韩立', '（一个魔道六宗，千里迢迢来赴这么小的会。这堡里的人，还当这是场热闹。）']
    ],
    yanjia_out: [
      ['旁白', '血灵阵破了一角。韩立拽着董萱儿，从缺口退出去。'],
      ['王蝉', '站住。报个名字。'],
      ['韩立', '（他问名字，是打算记着。）'],
      ['韩立', '在下黄枫谷，厉飞雨。'],
      ['王蝉', '厉飞雨。好。'],
      ['旁白', '王蝉踩着巨叉追上来，血云翻涌压顶。韩立甩出七十余张符箓，在血云里炸开一条缝。'],
      ['旁白', '他炼的护身毒雾里掺了血色禁地那条墨蛟的丹毒。王蝉运功，把毒一并吸回体内。'],
      ['王蝉', '……你！'],
      ['旁白', '金骷髅符宝咬住黄芒，毒性却已发作。王蝉连符宝都顾不上收，裹着血云倒飞而走。'],
      ['韩立', '（毒不致命。但足够让他记住这个名字，记上很多年。）'],
      ['韩立', '（金骷髅。白捡一件符宝。）']
    ],
    // 金鼓原（以 ch272《一年》为主，兼取 ch265 灵兽山底细、ch346 令狐老祖「争两三天」）：
    // 原文——「七派与六宗的主战场，越国与车骑国交界的金鼓原某一片乱石中」；
    // 「一年前他奉命和其他人押送一批灵石来到此地，然后就被留在了此地，成为了七派的一名高级炮灰」；
    // 「一月一大打，每日都小打」「凌晨到傍晚时间留给筑基期修士互相厮杀。到了晚上，则双方结丹高手才会出动」；
    // 「双方的筑基期修士都损伤了数百人，而结丹期修士却一个都没有少」「炼气期修士…反而保存的十分完整」；
    // 「一间间大小不一的木屋、石屋在禁制大阵中若隐若现，排列的乱七八糟…是要按门派来划分区域的」；
    // ch265「七派中的灵兽山，竟然原本是魔道御灵宗的一个分支」。
    // 两处演绎（已记入 STAGES.jingu.canon）：阵中「让开一道口子」即 ch3xx 灵兽山倒戈撕裂联军阵势，
    // 只写现象不点名倒戈；「替大队争三日」取自 ch346 令狐老祖「前方的残余修士，顶多为我们争取两三天的时间」。
    jingu: [
      ['旁白', '越国与车骑国交界，金鼓原。七派与魔道六宗的主战场，就是这片乱石荒原。'],
      ['韩立', '（一年前奉命押一批灵石来此地。灵石交割完，人就被留下了。）'],
      ['旁白', '韩立成了七派的一名高级炮灰。接连数场千人对千人的大阵仗，他都赶上了。'],
      ['旁白', '营地扎在禁制大阵里。木屋石屋按门派分片，排列得乱七八糟，没有一处讲规矩。'],
      ['韩立', '（第二波会战又打成平手。之后两边遥遥相对，成了一月一大打、每日都小打的怪仗。）'],
      ['旁白', '天亮到天黑，金鼓原中心归筑基修士。三五成群，或单人独行，见了就杀。'],
      ['韩立', '（天色一暗就收手。结丹修士入夜才出来，数里之内天翻地覆——我躲在七八里外，也差点被卷进去。）'],
      ['旁白', '一年下来，两边筑基修士各折数百人，结丹修士却一个都没少。炼气的只作预备，反倒最全。'],
      ['旁白', '这一日，六宗的旗从三面压上来。压到中途，七派阵中忽然让开一道口子。'],
      ['韩立', '（灵兽山。七派里人人都疑过它和御灵宗那点干系，只是没人肯往这一步想。）'],
      ['旁白', '阵势从里侧裂开。传令符在掌心碎成粉：令上只有一句——留下的，替大队争三日。'],
      ['韩立', '（三日。三日之后谁来接？令上没写。）'],
      ['韩立', '（要跑就往灵石矿跑。那座压在矿底的上古传送阵，阵图还在我手上。）']
    ],
    jingu_out: [
      ['旁白', '金鼓原上再无阵列，只剩尸身与断旗。'],
      ['韩立', '（黄枫谷的高层早走了。留下的都是没人要的。）'],
      ['韩立', '（七派散了，越国也就没了。）'],
      ['旁白', '韩立撕下袖口染血的谷徽，埋进土里。'],
      ['韩立', '（从今日起，我不再是黄枫谷的人。）']
    ],
    guchuan: [
      ['旁白', '灵石矿底，一座古传送阵压在半塌的石台上。辛如音验过玉简，说这是货真价实的古阵，坏的只是一小角；阵图由她修好。'],
      ['韩立', '（云霄死在付家手里。如音守着寡把阵图修完——这笔账，日后一并算。）'],
      ['旁白', '低阶灵石喂进去只闪了一下——灵气不够。换成中阶灵石，黄芒从阵心直透洞顶。'],
      ['旁白', '洞顶被掀开。鬼灵门少主王蝉与李氏兄弟一老一少，率魔道修士压下来。'],
      ['旁白', '简化的颠倒五行阵撑不住两名结丹修士齐攻，五色光幕裂开。韩立拉着曲魂站进阵心，手举大挪移令。'],
      ['旁白', '令牌泛起淡淡青光，抵住空间压力。体内那点灵力疯狂流向令牌，他闭目吐出两个字：传送。'],
      ['旁白', '黄光大涨。各色攻击落在虚空里，魔道众人只能眼睁睁看着阵纹熄灭。'],
      ['韩立', '（天南，到此为止了。）']
    ],
    // 乱星海：CH361 真元被南宫屏吸干，修为从筑基中期跌到炼气三四层；CH364 落点是孤岛石屋，不是落海。
    kuixing: [
      ['旁白', '黄光散尽。他和曲魂落在一间久无人来的石屋，屋里只有一座破损的阵。'],
      ['旁白', '韩立头一件事，就是命曲魂挥剑，把另一端的阵角砍得稀巴烂。'],
      ['韩立', '（断了这条路，鬼灵门就是再找来大挪移令，也追不过来。）'],
      ['旁白', '石门后是长长的青石阶。曲魂一剑劈开堵住出口的巨石，日光与潮气一起涌进来。'],
      ['旁白', '眼前是望不到头的大海。脚下是方圆十几里的孤岛，灵气稀薄得连灵草都养不活。'],
      ['韩立', '（真元被南宫屏吸干，修为跌回炼气。十余年苦修毁于一旦，只能从头再养。）'],
      ['旁白', '一道巨帆从海面驶来。船上尽是凡人，见他御器而立，只是躬身行礼。'],
      ['王长青', '老朽王长青，年轻时学过仙家言语。不知仙师有什么吩咐？'],
      ['韩立', '（总算有人能听懂话了。先上船，问清这是哪一片海域。）']
    ],
    liulian_out: [
      ['旁白', '古长老倒在浪里。混元钵脱手，沉了半尺又浮上来。'],
      ['韩立', '（结丹初期。若不是他先前耗了大半法力，今日死的是我。）'],
      ['韩立', '（降尘丹、混元钵，还有他袖里那几页手记。）'],
      ['韩立', '（这趟出海，本是为了一枚妖丹。）']
    ],
    haian: [
      ['旁白', '海猿岛。荒岛一座，灵脉勉强够用。韩立在此闭关四年，结丹没成。'],
      ['韩立', '（四年。法力补回来了，根基也一层层夯实了。）'],
      ['韩立', '（曲魂倒先凝了煞丹。一具傀儡，比我快。）'],
      ['旁白', '回小寰岛那一日，他在药园的花树下翻出一窝小虫，通体银亮，见石就啃。'],
      ['韩立', '（噬金虫。这东西……能养。）'],
      ['韩立', '（妖丹还差得远。凝翠岛那边，霓裳草该长成了。）']
    ],
    ningcui_out: [
      ['旁白', '妖丹堆在石台上，够炼三十炉。'],
      ['韩立', '（杀妖取丹，五年。这一趟攒下的，比在越国十年还多。）'],
      ['韩立', '（可妖丹只是料。要结丹，还得回洞府闭死关。）'],
      ['韩立', '（降尘丹洗髓，颠倒五行阵护法。该走了。）']
    ],
    // 结丹在洞府里闭出来，不是哪只妖兽掉出来的。
    // 原著：海猿岛修四年、结丹未成 → 偷回小寰岛得噬金虫 → 到天星城租洞府闭关结丹
    // 这里只演「闭府之前」，一个字都不许替玩家宣布结果 —— 成败要等破境判定（见 jiedan_win / jiedan_fail）。
    jiedan: [
      ['旁白', '天星城，租来的一间洞府。颠倒五行阵在洞府外布下 —— 这套简化阵，当年在黄枫谷的洞府里也用过。'],
      ['韩立', '（雪灵水与天火液，各一份，都备下了。海猿岛那四年，曲魂先凝了煞丹，我却一无所成。）'],
      ['韩立', '（这回换条路走。降尘丹也备了几枚。）'],
      ['旁白', '石门落下，颠倒五行阵的阵纹一齐亮了一下，随即暗下去。石室里从此没有昼夜。']
    ],
    // 料不齐：他连石门都不会落。第376章原话——不服用这两味灵物，结丹率「远低于百分之一」。
    jiedan_lock: [
      ['旁白', '天星城，租来的一间洞府。颠倒五行阵在外头布稳，只等落石门。'],
      ['韩立', '（把行囊点了一遍，又把丹田里的真元掂了掂 —— 该到的地方，还差着一截。）'],
      ['韩立', '（雪灵水与天火液，是修士结丹时必须服用的两味灵物。缺了它们，结丹率低到连百分之一都不到。）'],
      ['韩立', '（坐六十年，也不过白坐六十年。）'],
      ['旁白', '他把阵旗一面面收了下来。石门没有落。'],
      ['韩立', '（先回去，把该备的备齐。海猿岛那四年白坐的亏，吃过一次就够了。）']
    ],
    // 成：结丹的异象与出关（第386章：灵气自四面八方旋成大漩涡，丹成那日天地变色）
    jiedan_win: [
      ['旁白', '那一日，天星城上空忽然风云色变。四面八方的灵气旋成一个巨大的漩涡，往这间洞府里灌。'],
      ['韩立', '（丹田里那点微光，转了三日，终于沉下去。）'],
      ['韩立', '（结丹。从山村里那个连饭都吃不饱的娃，走到今日。）'],
      ['旁白', '石门开了。城里的市声灌进来，把六十年的灰吹了一地。']
    ],
    // 败：丹气散尽，重新布阵（第386章：海猿岛那次「怎么也要认真尝试一下，就是不能成功，也可为下次结丹多累积些经验」）
    jiedan_fail: [
      ['旁白', '丹气散尽的那一刻，石室里只剩一股焦味。'],
      ['韩立', '（凝液成丹，差在最后一线。灵力散回经脉，六十年重来。）'],
      ['韩立', '（海猿岛那次也是这么散的。结丹这道关，本就是拿年岁一炉一炉换。）'],
      ['旁白', '他把烧空的几只玉瓶收进储物袋，重新摆好阵旗。石门照旧关着。']
    ],
    tianxing: [
      ['旁白', '天星城。乱星海第一大城，城墙是从海底长上来的。'],
      ['韩立', '（星宫辖下，几不管束。正魔修士都借这城做买卖，谁也不问谁的来历。）'],
      ['旁白', '街口贴着一张悬赏：六连殿古长老，死于一名筑基修士之手。'],
      ['韩立', '（写的是「筑基修士」。那就是还没查到我头上。）'],
      ['韩立', '（租一间洞府，把这一身修为压成一颗丹。六十年够不够，只能试。）']
    ],
    jiaoyihui: [
      ['旁白', '阗天城。天南各派三年一次的交易日，元婴修士有元婴修士的场子。'],
      ['韩立', '（庚精。玄天仙藤的根茎。这两样在天南只有这里换得到。）'],
      ['旁白', '廊下站着个穿侯服的人，一直看着他。'],
      ['南陇侯', '道友面生。苍坤上人的洞府，听说过么？'],
      ['韩立', '（南陇侯。他要的是破禁的人，不是分东西的人。）']
    ],
    miaoyin: [
      ['旁白', '妙音门在内海有一处水寨。紫灵把货单推过来：三十七件，被人吞了。'],
      ['紫灵', '出手的是极阴岛的人。门里能打的，上个月都去了。'],
      ['韩立', '（结丹之后头一桩差事。她没先提报酬，先提了死人的数目。）'],
      ['旁白', '货没讨回来。极阴老祖亲自到，去的人只回来四个。'],
      ['紫灵', '这一截天雷竹，是本门压箱底的东西。'],
      ['韩立', '（三大神木之一。青竹蜂云剑的材料，原来在她手上。）'],
      ['紫灵', '妙音门缺个名义长老。你接了，这竹子归你。'],
      ['韩立', '（名义长老。她要的是我这个人能替她挡什么。）'],
      ['韩立', '竹子我收。门里的事，我不管。']
    ],
    wuzhong: [
      ['旁白', '虚天殿出来，星宫的悬赏贴遍了内海。他在天星城买通一个执事，连夜出海。'],
      ['韩立', '（外星海雾大。雾里一座岛，连妖兽都不爱来。）'],
      ['旁白', '三间石室凿在礁石底下。玄阴经、补天丹、噬金虫，都挤在这一间屋里。'],
      ['韩立', '（补天丹提灵根。灵根差这一条，从七玄门起就压着我。）'],
      ['旁白', '几十年。虫子从灰的里爬出三色的，玄阴经翻到第三层。'],
      ['韩立', '（结丹中期。这一层，是自己一层一层堆上来的。）'],
      ['旁白', '岛外那只龟妖渡化形雷劫，雷落了一整夜。'],
      ['韩立', '（化形。妖兽走的路和人不一样，尽头是一样的。）']
    ],
    yuanyao: [
      ['旁白', '无名荒岛。元瑶在礁石上布了七七四十九盏灯，灯芯是阴属的兽油。'],
      ['元瑶', '师姐死了三十年。魂魄还在，只是散。还魂术能把她叫回来一次。'],
      ['韩立', '（逆天改命。这样的法术一起，方圆千里都看得见。）'],
      ['元瑶', '护法三日。三日之后，我欠你一条命。'],
      ['韩立', '三日我守。命不必欠，往后有事招呼一声。'],
      ['旁白', '第二日夜里，海上来了人。先是散修，后来是结丹修士，再后来是温天仁。'],
      ['温天仁', '韩立。乱星海找你的人不少，我算一个。'],
      ['韩立', '（六道极圣的传人。他挑这个时候来，是要我腾不出手。）'],
      ['旁白', '斗法撞碎了半边礁盘。海上起了一线黑影——不是云。']
    ],
    guxiu: [
      ['旁白', '荒岛。土山底下压着一座阵，阵纹还亮，三百年没灭。'],
      ['金青', '三个人破，破了两回。这是第三回。'],
      ['韩立', '（阵眼在正中。三个人里，只有我带了破阵的东西。）'],
      ['旁白', '阵破。石台上是一具枯骨，指节扣着一枚玉牌。'],
      ['金青', '……这不是尸。这是有人把自己封在这里。'],
      ['韩立', '（枯骨的手指动了一下。）']
    ],
    xutian: [
      ['旁白', '虚天殿。三百年一开。凭一角残图入门，殿门开时，半个乱星海的修士都到了。'],
      ['旁白', '外殿三重：玄晶道、宝光阁、极妙幻境。内殿是冰火道。进得去的，十不存三。'],
      ['韩立', '（残图是越国皇宫那趟得的。黑煞教拿它当命根子，最后便宜了我。）'],
      ['旁白', '殿门内，一个披发老者拦住去路，目光落在他袖口。'],
      ['极阴祖师', '血玉蜘蛛。你身上有一只。'],
      ['韩立', '（极阴祖师。他一眼就看见了。这东西从我二十九岁起就压在袋底。）'],
      ['极阴祖师', '拜我为师。这鼎，你替我取。'],
      ['韩立', '（拜师是假的，取鼎是真的。不答应，今日就出不了这道门。）'],
      ['旁白', '内殿深处，一具枯骨忽然抬起手。'],
      ['玄骨上人', '小友。这口鼎，你抬得动么？']
    ],
    xutian_out: [
      ['旁白', '玄骨散了。乾蓝冰焰裹着虚天鼎，落在石台上。'],
      ['韩立', '（补天丹、《玄阴经》、九曲灵参……这一趟够了。）'],
      ['旁白', '殿外，极阴祖师、妙鹤真人、万法门与星宫的旗子同时动了。'],
      ['韩立', '（四家都要这口鼎。那就谁都别想好拿。）'],
      ['旁白', '二层偏殿里，一个女修靠着石壁喘气，怀里抱着一只木匣。'],
      ['元瑶', '……道友也是被追进来的？'],
      ['韩立', '（万年灵乳，养魂木。她抱着的东西，比她的命值钱。）']
    ],
    // 奇渊岛：风希打不死。该斩的是毒蛟，该走的是翅。
    waihai: [
      ['旁白', '奇渊岛。海水是黑的，妖兽的巢穴在海沟底下。'],
      ['旁白', '韩立是为了一株伴妖草来的。草没采到，先撞上了一个化形的。'],
      ['风希', '结丹中期。胆子不小。'],
      ['韩立', '（九级裂风兽。这东西一只手就能把我按死。）'],
      ['风希', '你身上有绿液。我看得出来。'],
      ['风希', '给我炼一对翅。炼成，我送你一场造化。'],
      ['旁白', '巢里还卧着两头：一条八级毒蛟，一只龟妖。三双眼睛都盯着他。'],
      ['韩立', '（碧焰酒。他真给了。这一口下去，结丹后期的门就开了。）'],
      ['韩立', '（炼翅是假，找机会是真。毒要下在鼎里，只够一次。）']
    ],
    waihai_out: [
      ['旁白', '毒蛟的尸身沉下去。龟妖背上裂开一道口子，血把半片海染红了。'],
      ['旁白', '半成品的风雷翅张开，带着韩立冲出水面。'],
      ['风希', '……你跑不掉。'],
      ['韩立', '（翅是残的。风是它的。这条命，是自己挣的。）'],
      ['旁白', '风希追了他一万里。追到内海边上，才收住。'],
      ['韩立', '（外星海待不下去了。先回内星海——妙音门那条传送阵，还欠我一个人情。）']
    ],
    heisha_out: [
      ['旁白', '地宫塌了半边。越皇的尸身压在阵眼上，龙袍泡在血里。'],
      ['韩立', '（颠倒五行阵，绕着洞府。他每一步都在阵里。）'],
      ['韩立', '（刘靖被黑煞教主从背后穿了心。符宝脱了手，钟卫娘捡起来，朝教主补了一击。）'],
      ['旁白', '钟卫娘捡起刘靖遗下的符宝，补上最后一击。'],
      ['韩立', '（刘靖。你这人一辈子不肯退，最后也没退。）'],
      ['旁白', '越皇的储物袋里，除了《玄阴经》残本，还有一角酥了的残图。'],
      ['韩立', '（虚天残图。这角图上的阵纹，和古传送阵是一路。）']
    ],
    shiku_out: [
      ['旁白', '矿场的阵旗倒了，灵石原矿堆了半座山。'],
      ['韩立', '（正道修士只管杀人，没人管矿。便宜我了。）'],
      ['旁白', '矿监的箱子里翻出两样东西：一枚大挪移令，一只封着血丝的卵。'],
      ['韩立', '（大挪移令，古传送阵上用得着。这卵……血玉蜘蛛。）'],
      ['韩立', '（今日还不知有什么用。收着。）']
    ],
    qingzhu: [
      ['旁白', '天星城外街，一间铺面挂上木牌：青竹小轩。'],
      ['韩立', '（名义长老的差事，就是把这间铺子开下去。紫灵要的是一双眼睛，不是掌柜。）'],
      ['紫灵', '铺子归你，货归我。妙音门不问你在后头炼什么。'],
      ['韩立', '（天雷竹。她给的三根里，有一根是万年以上的。）'],
      ['旁白', '铺子开了二十余年。韩立看着修士进进出出，也看着他们死。'],
      ['韩立', '（入世也是修行。看多了，就知道什么话该接，什么话不该接。）'],
      ['旁白', '后院丹房里，那根万年天雷竹成了金雷竹。'],
      ['韩立', '（青竹蜂云剑。七十二口，该炼了。）']
    ],
    guxiu_out: [
      ['旁白', '枯骨支起身子。颌骨开合，声音是从石头里传出来的。'],
      ['玄骨上人', '……三百年了。多谢小友。'],
      ['韩立', '（他只是一缕残魂，却比整座遗址都沉。）'],
      ['旁白', '残魂没有扑向韩立。它扑向了曲魂。'],
      ['韩立', '（曲魂！）'],
      ['玄骨上人', '这具身子，比你合用。'],
      ['旁白', '曲魂的眼窝亮了一下，随即站直，转身走进石壁。'],
      ['韩立', '（它带走了我半个底牌。石台上只剩一件——洪荒古宝。）'],
      ['韩立', '（虚天殿三百年一开。残图在袋底压着，钥匙少了一角，往后再说。）']
    ]
  });

  // ========================= 十、战斗内定时剧情 =========================
  window.STORY.push(
    {
      id: 'yj_open', map: 'yanjia', t: 2, lines: [
        ['旁白', '燕家堡。堡门挂红，来客都提着礼盒——夺宝大会，三年一次。'],
        ['董萱儿', '我跟着你，只跟到大会散场。别的事，我不问。'],
        ['韩立', '（红拂师伯命我看着她。她不肯来，我也不愿带。这趟更像押着两个人走过场。）'],
        ['旁白', '廊下过来个锦袍公子，眼睛在董萱儿脸上停了一瞬。'],
        ['田不缺', '这位师妹面善。合欢宗田不缺，见过道友。'],
        ['韩立', '（合欢宗的人。他把人从头到脚看了一遍，像在估一件货。）'],
        ['韩立', '（这堡里进的人，一半佩的是鬼灵门的腰牌。剩下那一半，也不像来赴会的。）']
      ]
    },
    {
      id: 'yj_chase', map: 'yanjia', t: 96, lines: [
        ['旁白', '后院火起。前厅的红绸烧着了，血雾从地缝里冒出来。'],
        ['韩立', '（阴火阵、血灵阵。这哪是大会，是要把七派来的人一锅祭了。）']
      ]
    },
    {
      id: 'll_open', map: 'liulian', t: 2, lines: [
        ['旁白', '六连殿的船出了外海。舱里挤着二十来个散修，谁也不看谁。'],
        ['韩立', '（雇散修捕妖，按妖丹分账。这买卖在乱星海很寻常。）'],
        ['旁白', '海面下浮起一片青影。婴鲤兽。']
      ]
    },
    {
      id: 'll_greed', map: 'liulian', t: 120, lines: [
        ['旁白', '婴鲤兽刚拖上甲板，极阴岛的乌丑就带着人上了船。'],
        ['韩立', '（乌丑。极阴岛的手，什么时候伸到六连殿的账上了。）'],
        ['旁白', '乌丑把妖丹拎走。六连殿的苗长老、古长老，一声没吭。'],
        ['韩立', '（他们是一伙的。这一船人，都是要被灭口的。）']
      ]
    },
    {
      id: 'nc_open', map: 'ningcui', t: 2, lines: [
        ['旁白', '凝翠岛。一株霓裳草养在礁盘上，叶色随四周的珊瑚变换。'],
        ['韩立', '（绿液催到百年，展开的叶子能引妖。一株就够。）'],
        ['旁白', '水下的影子，一条接一条浮了上来。']
      ]
    },
    {
      id: 'sk_open', map: 'shiku', t: 2, lines: [
        ['旁白', '矿口堆着新掘的灵石原矿。守矿的傀儡，眼睛是红的。'],
        ['韩立', '（正道修士从东口进，我从西口。谁也别等谁。）']
      ]
    },
    {
      id: 'hx_open', map: 'heisha', t: 2, lines: [
        ['旁白', '越国京城。宫墙底下挖出一条地宫，血从砖缝里往外渗。'],
        ['韩立', '（护秦府进京，本是一趟闲差。地宫里这味道，我在血色禁地闻过。）'],
        ['刘靖', '阵我已经布好了。你别管别的，只管杀。'],
        ['韩立', '（钟卫娘、宋蒙、武炫都到了。四大血侍，一人一个。）']
      ]
    },
    {
      id: 'gx_open', map: 'guxiu', t: 2, lines: [
        ['旁白', '古修遗址的阵还在转。三百年了，没人给它添过一块灵石。'],
        ['金青', '阵眼在中间。破得开，里头的东西我们一人一半。']
      ]
    }
  );

  // ========================= 十一、际遇 =========================
  window.ENCOUNTERS.push(
    {
      id: 'e_lin', map: 'yaoyuan', name: '同门 林师兄', spr: 'linmo', scale: 1.9,
      cond: { level: 36, cleared: ['zhuji'] },
      lines: [
        ['旁白', '回百药园收拾旧物。田埂上站着个人，袍子是内门的，站了很久。'],
        ['林师兄', '搬到内门了？那地方灵脉好。'],
        ['韩立', '（林师兄。谷里跟他来往的人不多，说他从不提自己的师承。）'],
        ['林师兄', '你身上有股味儿。药味底下压着别的。'],
        ['韩立', '（他看人的眼神不像在看同门，像在估一件器物的成色。）'],
        ['林师兄', '夜里别锁门。'],
        ['韩立', '（他说完就走了。我站在田埂上，手心是凉的。）']
      ],
      unlock: 'linxiong',
      reward: { stones: 0 }
    },
    {
      id: 'e_liujing', map: 'yanjia', name: '三师兄 刘靖', spr: 'disciple', scale: 1.9,
      cond: { level: 36, cleared: ['zhuji'] },
      lines: [
        ['旁白', '堡后偏院，一个黄枫谷弟子靠在柱上，袖口缝着内门的青线。'],
        ['刘靖', '韩师弟。你也来了。'],
        ['韩立', '（刘靖。门里三师兄，脾气直，剑也直。）'],
        ['刘靖', '越京出了事。黑煞教在宫墙底下血祭，一城的人都在里头。'],
        ['韩立', '门里不管？'],
        ['刘靖', '管不了。魔道六宗压在山门外头，谁腾得出手。我拉了几个人，自己去。'],
        ['刘靖', '阵我来布，你只管杀人。'],
        ['韩立', '（他这趟去，多半回不来。）'],
        ['韩立', '我去。']
      ],
      unlock: 'heisha',
      reward: { stones: 120 }
    },
    {
      id: 'e_captain', map: 'yanjia', name: '正道修士 队长', spr: 'disciple', scale: 1.85,
      cond: { level: 38, cleared: ['yanjia'] },
      lines: [
        ['旁白', '廊下站着个披甲的修士，手里捏着一卷矿图。'],
        ['队长', '黄枫谷的？会破阵么。'],
        ['韩立', '会一点。'],
        ['队长', '灵石矿被魔道占了。上头的令是夺回来，可上头的令从来没说给多少人。'],
        ['韩立', '（意思是要我自己挑人。）'],
        ['队长', '西口没人守。你要去，就从西口进。'],
        ['队长', '矿监手里有一枚大挪移令。你要是认得这东西，就自己去拿。'],
        ['韩立', '（矿脉里的玄铁与寒铁……这一趟值得。）']
      ],
      unlock: 'shiku',
      reward: { stones: 100 }
    },
    {
      id: 'e_yuyao', map: 'ningcui', name: '女修 元瑶', spr: 'yuanyao', scale: 1.8,
      cond: { level: 50, cleared: ['liulian'] },
      lines: [
        ['旁白', '礁石后头转出个女修，一身水气，腰间挂着一只旧玉瓶。'],
        ['元瑶', '道友也在采霓裳草？'],
        ['韩立', '（她身上的气息不稳，像是刚受过伤。）'],
        ['元瑶', '我不抢你的。只要一株，够配一炉药就行。'],
        ['韩立', '（一株草换一个结丹修士的人情。这买卖不亏。）'],
        ['韩立', '拿去。']
      ],
      reward: { stones: 0, heal: 0.4 }
    },
    {
      id: 'e_yufu', map: 'liulian', name: '船上的老船工', spr: 'laoyu', scale: 1.7, repeat: true,
      lines: [
        ['旁白', '船尾坐着个老船工，正把网上的海草一根根摘下来。'],
        ['老船工', '外海的妖，是越打越多的。你们修士打完了就走，我们还得在这儿打鱼。'],
        ['韩立', '（他说得对。乱星海这几十年，妖是越来越凶了。）'],
        ['旁白', '老船工从舱里拖出一小袋妖丹碎块，说是船上分的，他留着没用。']
      ],
      reward: { stones: 60, mats: [['m_yaodan', 1], ['m_banyao', 1]] }
    },
    {
      id: 'e_haishi', map: 'liulian', name: '船上的海市散修', spr: 'rogue', scale: 1.85, repeat: true,
      lines: [
        ['旁白', '船尾货舱里蹲着个散修，脚边摆着三只布袋，袋子一动一动的。'],
        ['散修', '妖丹换灵石，灵石换法器。道友身上有妖丹么？'],
        ['韩立', '（这船上的海市，不问来路，只看成色。）'],
        ['旁白', '韩立挑了两块玉髓，把一袋妖丹碎块推过去。']
      ],
      reward: { stones: 80, mats: [['m_yusui', 1], ['m_xueyu', 1]] }
    }
  );

  // ========================= 十二、坊市 =========================
  // 坊市只卖「有价的东西」。孤本、独苗、镇店之宝，摊子上不会有：
  // 青竹蜂云剑与云纹法衣只能自己炼；血玉蜘蛛卵世上只有一只；
  // 金雷竹、万年灵乳、养魂木这种万年灵物，也没人摆在摊上卖。
  window.SHOP_STOCK.push(
    { id: 'moyu',       price: 680,  cat: 'qi' },
    // 乱星海大城才有的几味灵物（原著：白水楼卖雪灵水/天火液，六连殿拿降尘丹当报酬，
    // 裂风兽风希自酿的碧焰酒）。昊元丹原著「每一颗都价值数千灵石」，按三千挂。
    { id: 'xueling',    price: 2600, cat: 'dan' },
    { id: 'tianhuo',    price: 3800, cat: 'dan' },
    { id: 'jiangchen',  price: 1200, cat: 'dan' },
    { id: 'biyanjiu',   price: 1800, cat: 'dan' },
    { id: 'haoyuan',    price: 3000, cat: 'dan' },
    { id: 'peiyin',     price: 3600, cat: 'dan' },
    { id: 'a_xuangui',  price: 1400, cat: 'qi' },
    { id: 't_tianlei',  price: 1800, cat: 'qi' },
    { id: 'fb_feng',    price: 620,  cat: 'qi' },
    { id: 'm_yaodan',   price: 180,  cat: 'cai' },
    { id: 'm_banyao',   price: 240,  cat: 'cai' },
    { id: 'm_xueyu',    price: 60,   cat: 'cai' },
    { id: 'm_xuantie',  price: 240,  cat: 'cai' },
    { id: 'm_hantie',   price: 380,  cat: 'cai' },
    { id: 'm_fuzhi',    price: 20,   cat: 'cai' },
    { id: 'm_lingmo',   price: 60,   cat: 'cai' }
  );

  const TN = window.MAPS.find(m => m.id === 'tainan');
  if (TN) TN.shopSub = '散修云集，灵石为凭。买所得，卖所余。';
  // 太南小会是炼气散修的摊子：长春功是墨大夫私下传的，掌天瓶的绿液世上独一份，
  // 两样都不该出现在摊子上。
  if (TN) TN.shop = ['xueshen', 'qiannian', 'shenxing', 'qingyan', 'jifeng', 'jingtie', 'money_sword', 'qingzhu',
    'juling', 'xuantie', 'huyu', 'lianqi',
    'm_fuzhi', 'm_lingmo', 'm_chijing', 'm_huangjing', 'm_jingtie', 'm_chitong', 'm_zihua', 'm_yusui', 'm_tianling'];

  // 太南小会只摆炼气期用得上的东西：按道具境界门槛过滤，越级的（清心符/破禁符/玄铁重剑…）撤柜
  if (TN) TN.shop = TN.shop.filter(id => {
    const it = window.Items.get(id);
    return it && (it.req || 1) <= 12;
  });

  const TX = window.MAPS.find(m => m.id === 'tianxing');
  if (TX) {
    TX.shop = ['xueshen', 'qiannian', 'shenxing', 'jifeng', 'huyu', 'fb_feng',
      'moyu', 'xuantie', 'a_xuangui', 't_tianlei',
      'm_yaodan', 'm_banyao', 'm_xueyu',
      'm_xuantie', 'm_hantie', 'm_yusui', 'm_fuzhi', 'm_lingmo',
      // 结丹那一炉要用的：雪灵水、天火液（六连殿白水楼一路的硬货）、
      // 降尘丹（六连殿给假丹修士的报酬，丹一颗）、昊元丹（结丹期增进修为的灵丹）。
      'xueling', 'tianhuo', 'jiangchen', 'biyanjiu', 'haoyuan'];
    TX.shopSub = '正、魔、星宫三方同街摆摊，谁也不问谁的来历。';
  }

  // ========================= 十三、篇章与收尾 =========================
  // 修行图按篇章分组，越往后越靠下
  window.MAP_ARCS = [
    { id: 'A', name: '七玄门', note: '彩霞山上，炼气初启' },
    { id: 'B', name: '越国·七派', note: '黄枫谷外门，血色禁地' },
    { id: 'C', name: '越国·魔劫', note: '筑基之后，魔道六宗南下' },
    { id: 'D', name: '乱星海', note: '海外重修，杀妖取丹' },
    { id: 'E', name: '结丹·虚天', note: '丹成之后，秘宝现世' }
  ];
  const ARC_OF = {
    qixuan: 'A', houshan: 'A', mishi: 'A',
    tainan: 'B', huangfeng: 'B', yaoyuan: 'B', xuese: 'B'
  };
  for (const m of window.MAPS) {
    if (!m.arc) m.arc = ARC_OF[m.id] || (m.side ? 'X' : 'B');
    const sc = window.MAP_SCENERY[m.id];
    if (sc) { m.bg = sc.bg; m.decorScheme = sc.decor; }
  }

  window.MAIN_MAP_COUNT = window.MAPS.filter(m => !m.side).length;

})();

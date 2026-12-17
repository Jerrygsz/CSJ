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
    // 结丹后期不再「得授明王诀」：明王诀是 V6 元婴期在大晋佛宗才得的法诀（minLv 82），
    // 这里授的是同段公认的结丹杀招血灵钻（V3C325）。
    { lv: 72, name: '结丹后期', hp: 300, dmg: 0.26, atk: 0.16, spd: 0.05, skill: 'xueling', note: '金丹圆满，只待凝婴' }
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
      enemies: ['disciple', 'assassin'], elites: ['火灵'],
      // 原著 ch214：地火屋门一关，除非数名结丹合力，外面谁也进不来，「绝不会有人打扰」；
      // 管地火屋的丑汉只是炼气期收费带路的，不会在这儿动手 —— 所以这张图没有「丹房执事」这类人。
      // 地火屋是炼丹房，不出灵草；炉边只有尸傀骨粉、玉髓与地火边生的火灵草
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
      // 收场追袭战（ch261–262）：第一段收场只演到「报上名字」，接一场真打 ——
      // 王蝉踩血云追来、巨叉黑气、血云压顶、骷髅黑光（招式见 bosskit「血云追袭」）；
      // 打退后再演第二段收场（yanjia_out_b：符箓炸云、墨蛟丹毒、金骷髅符宝），见 game.js beginOutroBoss。
      outroBoss: {
        boss: { kind: 'blood', name: '鬼灵门少主·王蝉·血云追袭', hp: 4200, spd: 58, dmg: 26, r: 19, spr: 'wangchan', scale: 4.4 },
        outro: 'yanjia_out_b'
      },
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
      // 傀儡兽是韩立自己的东西（ch270 他放出八只傀儡兽打宣乐），不能拿来当敌方精英。
      elites: ['魔道长老', '魔道死士'],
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
      elites: ['六级妖兽', '妖蟒'],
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
      elites: ['魔道护法', '矿脉傀儡'],
      mats: ['m_xuantie', 'm_hantie', 'm_yusui', 'm_jingtie', 'm_xueyu'],
      // 原著魔道六宗在各处矿脉设「执事」管事；矿上收租管账的那个词原著一次也没有。
      boss: { kind: 'mo', name: '魔道执事', hp: 4400, spd: 44, dmg: 26, r: 19, spr: 'kui', scale: 4.6 },
      reward: { stones: 560, items: ['t_dayi'], mats: [['m_xuantie', 3], ['m_zhizhu', 1]] },
      outro: 'shiku_out',
      clearTitle: '矿场已夺',
      // 原著 ch268–270：塌方之后韩立爬进钟乳洞，洞底原矿堆里簇着一座六角传送阵，
      // 阵边五色骸骨手捧令牌；令牌到 ch270 斩了宣乐才取到手。
      // 蜘蛛卵也是这一趟带的：ch271 从一灵兽山修士的储物袋里找到灵兽皮袋，装着两枚白卵，
      // 回去浸在灵眼之泉里才孵出那对血玉蜘蛛（ch345）。箱笼取物的旧演法已废。
      clearDesc: '阵旗倒了，灵石原矿堆了半座山。洞底塌开的钟乳洞里，一具五色骸骨手里捧着一枚蓝令牌。'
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
    intro: 'luxiong',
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

    // 内门洞府·洞府夜变：大衍诀只从这一处来。
    // 考据：第三卷 ch231《惹祸上门》——韩立回洞府先布颠倒五行阵（阵旗阵盘 + 中阶灵石，
    // 一半身家；罩住洞府附近数十亩地）、半夜石床剧震、洞府外光箭光柱与机关傀儡、
    // 黄龙喊话「把逃至这里的人交出来」、阵中一人脸朝下趴在洞门口（林师兄，满脸乌黑、
    // 七窍流血、断气多时）、摸怀时绿光团扑脸、右手白光一把攥住、元神求饶；
    // ch232《大衍诀》——大衍诀专强神识、修分神之术、是御傀儡的必修功法；教众修第一层
    // 简化版，正本只在高层的几人手里；林师兄修到第三层可控三百余具，三层以上只有教主
    // 与继承人有资格；其父被金南天暗算、全本被夺，他诈死逃来越国只带走前四层，
    // 汇订成「大衍诀上册」；教中流言：修到大衍诀高层者结丹更易（其父说三成，他说五六成）；
    // 韩立反问修炼速度、是否增功力、筑基多久，随即白光大放五指一合把元神捏散。
    // 分镜给元神补了「最后一搏」——原著是一把捏碎，游戏要接一场战斗，只能让它在神魂上
    // 挣一次；玻璃柜里的因果不变：夺舍者死、上册归韩立。
    lin: [
      ['旁白', '太岳山脉外围，一座才修了几日的洞府。三间石室，一眼灵眼之泉。'],
      ['韩立', '（筑基之后头一件正事，不是修炼，是把护府大阵布起来。）'],
      ['旁白', '颠倒五行阵。八面阵旗、一块阵盘，几块中阶灵石嵌在阵眼 —— 一半身家埋进了地里。'],
      ['韩立', '（它能把洞府附近数十亩地全罩住，从外头看不出一点异样。）'],
      ['旁白', '半夜，石床猛地一震。'],
      ['韩立', '（不是错觉。）'],
      ['旁白', '第二下震得更狠。洞府外传来轰隆隆的爆裂声。'],
      ['韩立', '（有人在外头硬砸我的禁制。）'],
      ['旁白', '他冲出卧室。洞府外密密麻麻全是光箭光柱，上空盘着成群的机关傀儡。'],
      ['韩立', '（千竹教。追人追到我洞府上来了。）'],
      ['旁白', '阵外有人喊：里面的人听好，把逃到这儿的人交出来，我等绝不再骚扰此地主人。'],
      ['韩立', '（交人。我这儿哪来的人。）'],
      ['旁白', '阵中，一个人脸朝下趴在洞府门口，一动不动。'],
      ['韩立', '（林师兄。他怎么会撞进我的阵里。）'],
      ['旁白', '韩立手执阵旗，分开阵法，把人翻了过来。'],
      ['韩立', '（满脸乌黑，七窍流血。早断气了。）'],
      ['旁白', '他叹了口气，伸手去摸对方怀里 —— 傀儡袋，他很感兴趣。'],
      ['韩立', '（以多欺少。这法子值得学。）'],
      ['旁白', '手刚掀开衣襟，一团绿光从怀里窜出，快如流星，直扑他面门。'],
      ['韩立', '（夺舍。）'],
      ['旁白', '光团将触未触的那一瞬，韩立右手白光一闪，一把攥住。'],
      ['林师兄', '师弟饶命！师兄也是被仇家所害，被逼无奈……'],
      ['韩立', '（刚才想夺舍的，是你吧。）'],
      ['林师兄', '这……的确如此。林某只是一时糊涂，一定重谢师弟。'],
      ['韩立', '（我若措手不及被你入了神，你会不会放我一马？）'],
      ['林师兄', '我可以告诉你一个秘密，给你绝世的功法！'],
      ['韩立', '（大衍诀。）'],
      ['旁白', '手里那团绿光一下乱闪，结巴起来。'],
      ['林师兄', '你怎么知道……你就是昨日偷看的那人！'],
      ['韩立', '（说吧。别想着拖。）'],
      ['林师兄', '大衍诀是本教祖师独创，专强神识、修分神之术。不修它，傀儡再多也操纵不了。'],
      ['韩立', '（教中人人可修，你们还抢什么。）'],
      ['林师兄', '教众修的是第一层简化版。正本只在高层的几个人手里。'],
      ['林师兄', '我修到第三层，能控三百余具。三层以上，只有教主和继承人有资格。'],
      ['林师兄', '当年教中叛乱，我父被金南天暗算，全本被夺。我诈死逃到越国，只带走前四层。'],
      ['韩立', '（前四层。上册。）'],
      ['林师兄', '大衍诀近来要破第三层，我心急了，才联络旧部去偷后三层……结果落成这样。'],
      ['韩立', '（你说的秘密。）'],
      ['林师兄', '教中流言：把大衍诀修到高层的人，结丹比旁人容易。'],
      ['韩立', '（结丹。）'],
      ['林师兄', '只要师弟替我寻个躯体夺舍重修，前四层口诀先与你共享……'],
      ['韩立', '（五六成。他说得太顺了。）'],
      ['旁白', '韩立低头想了一会儿。'],
      ['韩立', '（资质一塌糊涂，青元剑诀又修不得。这半部，是眼下唯一能抓的。）'],
      ['韩立', '（可它增神识、不增法力。修到顶，法力还是筑基中期。鱼与熊掌。）'],
      ['韩立', '（何况你手里没有全本，还要拉着我去跟一个教派对上。）'],
      ['林师兄', '师弟！五六成的把握不小了，这是结丹啊！'],
      ['韩立', '（我生平最恨的，就是别人对我夺舍。）'],
      ['旁白', '绿光忽然暴涨，顺着他的手臂往上蹿。'],
      ['林师兄', '你不放我，我便自己进去！'],
      ['韩立', '（那就看谁的神魂先散。）'],
      ['旁白', '白光与绿光撞在一处。石室里，谁也看不见谁。']
    ],
    // 收场：ch233《雷万鹤》——千竹教轰了一个多时辰，大阵只闪青光；一声雷鸣般的巨吼，
    // 十余丈银光分作六七道把阵外那些人绞成灰，落下一个肥肉满身、两眼只剩两条细缝的
    // 结丹修士雷万鹤（黄枫谷师伯）；韩立掐头去尾讲了一遍、庆幸没动过储物袋；
    // 雷万鹤验尸「中了极西之地蛊毒宗的蛊毒」、随即问元神；ch234——韩立一口咬定没见过，
    // 胖子似笑非笑看他一会儿，说「大概自己迷失在阵里散了」，心照不宣地放过；
    // 又嫌他洞府简陋「这样怎么招待外人」，一听有上年份的药草才动容；
    // 韩立发动颠倒五行阵的「禁断神识」变化，把储藏室与灵眼之泉掩住，才请他进大厅。
    lin_out: [
      ['旁白', '星光点点落尽。那团绿光散了，尸体还趴在原处。'],
      ['韩立', '（先摸储物袋。人死了，东西不会自己跑。）'],
      ['旁白', '怀里一本册子，封皮上没有字。翻开，蝇头小楷，一页页全是口诀与图。'],
      ['韩立', '（大衍诀·上册。他诈死逃走时，只带走这半部。）'],
      ['韩立', '（前四层：养神、分神、御傀儡。到此为止。）'],
      ['旁白', '阵外忽然静了。'],
      ['韩立', '（轰了一个多时辰。他们也该知道砸不开。）'],
      ['旁白', '远处一声巨吼，像打雷：哪来的兔崽子，胆敢在太岳山脉放肆，攻本门弟子的洞府！'],
      ['韩立', '（结丹期。隔着大阵，耳朵都嗡嗡响。）'],
      ['旁白', '天边雷鸣电闪，一道十余丈长的银光眨眼就到。'],
      ['旁白', '银光一分，化作六七道，一道追一个，往中间轻轻一绞。'],
      ['旁白', '几声轻雷。阵外那些人和傀儡，全成了灰。'],
      ['韩立', '（一道银光分作六七道，连手都没抬。）'],
      ['旁白', '银光汇拢，落下一个肥肉满身的大胖子。两眼被挤成两条细缝，腰粗如桶。'],
      ['韩立', '（这就是结丹期的修士。）'],
      ['韩立', '师侄韩立，拜见师伯。多谢师伯援手。'],
      ['雷万鹤', '我是你师伯雷万鹤，叫一声雷师伯就行。'],
      ['雷万鹤', '这些千竹教的人，为什么无缘无故攻你的洞府？你招惹他们了？'],
      ['韩立', '（一句话就问在要紧处。这位师伯不好糊弄。）'],
      ['旁白', '韩立把前因后果掐头去尾讲了一遍。坊市不提，灭元神更不提。'],
      ['雷万鹤', '原来是千竹教那小子。我就知道收他进黄枫谷要惹麻烦。'],
      ['雷万鹤', '金大教主的心胸，还真是够狭小。'],
      ['雷万鹤', '林师侄的尸体在哪？带我去看一眼。'],
      ['韩立', '师伯这边请。'],
      ['韩立', '（幸亏刚才只顾看阵外，他身上的储物袋一样没动过。）'],
      ['雷万鹤', '咦。你这大阵不一般。就是我不出手，那些混蛋也奈何不了你。'],
      ['韩立', '师侄花重金从坊市收的一套阵旗罢了，入不了师伯的法眼。'],
      ['雷万鹤', '不。这阵大有来历。我要硬闯，也得费一番手脚。'],
      ['旁白', '胖子一扬手，尸体落到他蒲扇大的手上。他毫不客气地翻检了一遍。'],
      ['雷万鹤', '中了极西之地蛊毒宗的蛊毒，毒发而亡。你倒没说谎。'],
      ['韩立', '（连中的什么毒都看得出来。）'],
      ['雷万鹤', '不过躯体坏透之前，他元神该脱体了。你见着没有？'],
      ['韩立', '（果然问到这里。）弟子没见着什么元神。'],
      ['旁白', '胖子用似笑非笑的目光，看了他一会儿。'],
      ['雷万鹤', '嗯。既然没见到，那大概是自己迷失在阵里，散了。'],
      ['韩立', '（他知道。他只是懒得问。）'],
      ['韩立', '（夺舍失败的元神，除了我这儿，还能去哪。）'],
      ['雷万鹤', '师侄这洞府，实在太简陋了。这样怎么招待外人？'],
      ['韩立', '（几日里赶出来的，能不简陋。）'],
      ['韩立', '师侄有几件事想请教师伯。另外有几株上年份的药草，想请师伯鉴定一二。'],
      ['旁白', '听到「药草」两个字，那双细眼里才挤出一点笑。'],
      ['雷万鹤', '药材？那进去说。'],
      ['韩立', '（请他进大厅，就得先断了神识。禁断神识那一变，正好使得。）'],
      ['旁白', '大阵一转，青光大盛。数十丈之外，什么都探不到了。'],
      ['韩立', '（这半部大衍诀，今夜起归我。不当主修，也够当一条后路。）'],
      ['韩立', '（结丹这两个字，头一回离得这么近。）'],
      ['旁白', '石门在身后落下。这一夜之后，他的神识比同阶厚了一层。']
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
    // 燕家堡收场·前段（ch253 血灵阵破角、王蝉问名）：演到「厉飞雨。好。」即收，
    // 后面那一场追袭战交给地图的 outroBoss 真打（击杀王蝉之后才演 yanjia_out_b）。
    yanjia_out: [
      ['旁白', '血灵阵破了一角。韩立拽着董萱儿，从缺口退出去。'],
      ['王蝉', '站住。报个名字。'],
      ['韩立', '（他问名字，是打算记着。）'],
      ['韩立', '在下黄枫谷，厉飞雨。'],
      ['王蝉', '厉飞雨。好。']
    ],
    // 燕家堡收场·后段（ch261 血灵大法 → ch262 脱身）：追袭战打退王蝉之后的收束
    yanjia_out_b: [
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
    // 古传送阵（以第363章《传送》为主，兼取第268章白蜘蛛、第271章大挪移令和古传送阵、
    // 第277~278章辛如音、第351~352章齐云霄之死与承诺）。
    // 旧版八句里三处与原著不合，一并改掉：
    //   ①「灵石矿底」原写成平铺直叙的矿场 —— 原著的阵在一处「四通八达的钟乳洞」深处，
    //     韩立是爬洞穴爬进去的（ch268），所以这场必须先是「洞」再是「阵」；
    //   ②「令牌泛起淡淡青光」—— 第271章原话是「令牌蓝灿灿的，放射着淡淡的莹光」，是蓝不是青；
    //   ③「魔道众人只能眼睁睁看着阵纹熄灭」写反了因果 —— 原著是他们以为另一端废了、
    //     「恼怒无比」，直到黄光消失才明白是韩立把另一端毁了。这里落在「攻击全落在虚空处」。
    guchuan: [
      ['旁白', '灵石矿底下的钟乳洞。石台上压着一座古传送阵，阵纹缺了一角。辛如音验过玉简，说这是货真价实的古阵，阵图她修好，韩立照着描了六七天。'],
      ['韩立', '（再补一处，这古阵就全了。）'],
      ['旁白', '曲魂盘坐在阵边，一动不动，和昨日那个姿势一模一样。'],
      ['韩立', '（云霄死在付家手里。如音自己过门，替云霄守了寡，把阵图修到最后一笔。）'],
      ['韩立', '（她给了两个玉匣，一个炼器，一个阵法。我还没敢翻。）'],
      ['旁白', '几块低阶灵石嵌进阵周。古阵嗡了一声，黄芒一闪，随即灭了。拔出来一看，灵石白花花的，一丝灵气也无。'],
      ['韩立', '（不是阵坏了。是低阶灵石喂不动这古法阵。）'],
      ['旁白', '换成中阶灵石。阵心射出一股刺目的黄芒，直透洞顶——颠倒五行阵的禁制，连一分都没拦下。'],
      ['旁白', '轰的一声，洞窟顶部被法器整个掀开，刺眼的阳光灌了下来。半空中，一大群魔道修士正低头看着这座阵。'],
      ['王蝉', '又是你？'],
      ['旁白', '银面底下是鬼灵门少主王蝉与李氏兄弟：老的满脸皱纹，少的齿白唇红，燕翎堡见过的那对。'],
      ['李氏兄弟', '古传送阵！'],
      ['旁白', '老者看清韩立手里那枚蓝灿灿的令牌，面色骤变，喝令众人齐攻：「大挪移令！这小子，真的有这法器？」'],
      ['旁白', '简化的颠倒五行阵挡得住一件法宝，挡不住两名结丹修士带着几十人齐攻。五色光幕晃了几晃，爆裂开来。'],
      ['旁白', '韩立手举大挪移令，拉着曲魂站进阵心，双目紧闭，口中念念有词。各色奇光扑到面前，他才睁眼吐出两个字：传送。'],
      ['旁白', '体内那点灵力疯狂流向令牌。黄光大涨，人影在黄芒里不见了。所有攻击都落在虚空处，洞窟上空一片死寂。'],
      ['韩立', '（天南，到此为止了。）']
    ],
    // 乱星海：CH361 真元被南宫屏吸干，修为从筑基中期跌到炼气三四层；CH364《孤岛、巨舟》
    // 落点是孤岛上的山石洞（不是落海），破阵 / 青石阶 / 巨石堵口 / 峭壁望海 / 重新堵洞口走原路；
    // CH365《王长青》：巨舟「没有一根桅杆和一条船帆」，船头十几条巨鱼拉着走，凡人二三百，
    // 顾东主请他去魁星岛，王长青用古语翻译；乱星海西南角，附近尾星岛 / 魁星岛 / 桑星岛三座大岛。
    // 旧稿「一道巨帆从海面驶来」与原著正相反（原著特地写明了无桅无帆），已改。
    kuixing: [
      ['旁白', '黄光消散，四周漆黑一片。他一抬腿要出阵，脚刚迈出去就天旋地转，双腿一软坐倒在地——长距离传送的后劲，修为太低才被震成这样。'],
      ['旁白', '他顾不得自己，先命曲魂动手。曲魂面无表情地抽出那柄银色巨剑，一剑一剑，把传送阵另一端的阵角砍得稀烂。'],
      ['韩立', '（断了这条路，鬼灵门就是再找来大挪移令，也追不过来。）'],
      ['旁白', '坐着歇了一阵，眼睛才适应这里的黑。像一间久无人来的废屋，黑得厉害，还有一股浓浓的腐烂味；手往地上一摸，厚厚一层尘土。'],
      ['旁白', '他摸出一块月光石。屋里亮了：四壁空空，身前只有一扇石门。'],
      ['旁白', '石门一推就开。门后是长长的青石阶梯，一级一级往上，不知有多长，阶上同样积着一层灰。'],
      ['旁白', '回头再看，所谓石屋，不过一个不大的山石洞罢了。'],
      ['旁白', '拐过一个弯，阶梯到了头。一块巨大的山石堵住了圆形的出口。'],
      ['韩立', '劈开它。'],
      ['旁白', '曲魂一大步上前，高举银剑，像切豆腐一样把那块巨石三下五除二劈成数瓣。耀眼的日光射了进来，跟着进来的还有微潮的新鲜空气。'],
      ['韩立', '（这空气里有股淡淡的咸味……和天南全然不同。）'],
      ['旁白', '他半眯着眼睛迎向骄阳。入目是一片碧蓝的水色，一眼望不到头。'],
      ['韩立', '（这就是书上说的大海？）'],
      ['旁白', '他站在一处颇高的峭壁上。峭壁底下不远就是海，一波接一波的巨浪拍在岸边礁石上。'],
      ['旁白', '神识扫过一盏茶的功夫，方圆之内没有一个修仙者。他放出神风舟冲天而起，四面都是深蓝的亮光；正下方，是一座方圆十几里的孤岛。'],
      ['韩立', '（岛上除了石头树木和几条小蛇，一个活物都没有。灵气稀薄得连灵草都养不活。真元被南宫屏吸干，修为跌回炼气，只能从头再养。）'],
      ['旁白', '他把洞口重新堵死，认准太阳落下的方向飞去。大半日后，海面上出现一只巨大的海船。'],
      ['旁白', '船身没有一根桅杆，也没有一条船帆。船头前头，十几条巨鱼拖着它飞驰。'],
      ['旁白', '船头涌出二三百名凡人，纷纷向他躬身施礼。为首的中年人衣着最为华贵，上前说了几句，他一句也听不懂。'],
      ['旁白', '他换了几种古语。说到其中一种时，人群里一名灰发老者神色终于动了一动，站了出来。'],
      ['王长青', '老朽王长青，年轻时的确学过这种仙家言语。不知仙师有什么吩咐？'],
      ['旁白', '老者替那中年人译了话：这位顾东主，想请仙师去魁星岛居住，愿供他修行的一切开销。'],
      ['韩立', '（初来乍到，不能贸然应下。先随船几日，把言语和习俗问清楚——这里是乱星海的西南角，还有尾星岛和桑星岛。）']
    ],
    liulian_out: [
      ['旁白', '古长老倒在浪里。混元钵脱手，沉了半尺又浮上来。'],
      ['韩立', '（结丹初期。若不是他先前耗了大半法力，今日死的是我。）'],
      ['韩立', '（降尘丹、混元钵，还有他袖里那几页手记。）'],
      ['韩立', '（这趟出海，本是为了一枚妖丹。）']
    ],
    // 乱星海·海猿岛闭关：CH385《海猿岛》/ CH386《四年结丹》/ CH387《噬金虫》。
    // 关键事实：结丹成功的是曲魂（服「血凝五行丹」炼化丹力结煞丹），不是韩立——韩立三年后承认结丹无望，
    // 「连一丝真元凝固的迹象都没有」，遂停功专心辅助曲魂。台词不得替韩立宣布结丹成功（成败由 jiedan 判定）。
    // ch385：两个月海上跋涉→海猿岛（中型岛/自由之地/海猿妖兽会水箭术灵智高）→荒山开临时洞府
    // （简易药园+两密室+隐匿阵封洞口+两只血玉蜘蛛守门，已涨到头颅大小一级上阶）。
    // ch386：韩立服天火液+不知名灵药、练青元剑诀第七层；曲魂服天火液+血凝五行丹结煞丹；
    // 天降异象（乌云/银雷/灵气漩涡/凤鸣/五色霞光）；喝退散修「擅自靠近此山者，杀」。
    // ch387：回小寰岛真洞府无恙→奇虫密室石门千疮百孔、禁制荡然无存→捡银灿灿虫壳→药园花树下银色圆球→
    // 御灵宗玉简「噬金虫，群聚凶虫，排名奇虫榜十二」→曲魂魔火试探→血玉蜘蛛吐网活捉装玉匣。
    // 台词为实时场景演绎，canon 与原著略有铺陈出入，锚点事件（曲魂先凝煞丹、噬金虫）均保留。
    haian: [
      ['旁白', '两个月，一路见了荒岛就落脚、有修士的岛就绕开，才甩脱了追兵。这一日，海图上标的那个偏僻小岛，终于到了。'],
      ['韩立', '（比魁星岛小得多，也就勉强算个中型岛。岛上没几个筑基的，更没有什么岛主——正是我要找的自由之地。）'],
      ['旁白', '此岛因附近海域产一种低阶妖兽得名。那东西模样跟普通猿猴一般，偏会一口水箭术，灵智高得能赶上七八岁幼童，最好收来当洞府杂役。'],
      ['韩立', '（海猿岛。灵脉虽不怎么样，胜在够大，哪儿都能修炼，还没人会为这么点灵气来争。）'],
      ['旁白', '两天后，岛上一角荒山。韩立望着自己新开辟的临时洞府，心里满意之极。'],
      ['韩立', '（一个简易药园，两间隐秘的密室，够了。）'],
      ['旁白', '一套布阵器具摆下，一个普通的隐匿阵法封住了洞口。他又把两只血玉蜘蛛从灵兽皮袋里放出来——经过这些年调教，两只白蜘蛛已涨到头颅大小，连升两阶。'],
      ['韩立', '（守门。剩下的奇虫，还都留在小寰岛的真洞府里，听天由命吧。）'],
      ['旁白', '交代完，韩立与曲魂各自走进了一间密室。'],
      ['韩立', '（结丹不是十天半月的事，快的三五年，慢的难说。成败，就看这一回了。）'],
      ['旁白', '密室里，韩立先打坐数日，把全身真元调到最佳，才掏出盛天火液的小瓶，仰首滴入数滴。没多久，经脉滚烫起来，真元像沸水一样在体内乱窜。'],
      ['旁白', '他忙摸出一包灵药倒进嘴里，静心练起青元剑诀。第七层若能大成，结丹便有了指望。'],
      ['旁白', '在这之前，他已用神识吩咐隔壁的曲魂，服下天火液和别的灵药，再服一枚血凝五行丹，直接炼化丹力结煞丹。'],
      ['韩立', '（曲魂那身血炼神光，本是没有结丹指望的。有了血凝五行丹，就不一样了。）'],
      ['旁白', '石门落下，从此没有昼夜。春去冬来，时间对韩立失去了意义。'],
      ['旁白', '第三年，韩立停了功。三年服食灵药加炼气打坐，他不得不承认——这次结丹根本无望，连一丝真元凝固的迹象都没有。'],
      ['韩立', '（罢了。这四年，就当给曲魂护法，也为下次积点经验。）'],
      ['旁白', '他干脆停止了修炼，专心辅助曲魂。第四年，海猿岛的码头上正闹着海猿交配季，一帮低阶修士忙进忙出。'],
      ['旁白', '这日中午，荒山上空忽然风云色变。一大片黑压压的乌云罩下来，银色闪电如狂蛇乱舞，四面八方的灵气以荒山为中心旋转长鸣，汇成一个直径数里的漩涡。'],
      ['旁白', '一声清亮的凤鸣之后，灵气漩涡崩散开来，紊乱的灵气里隐隐映出五色霞光。接着云开雾散，雷电尽收，仍是个风和日丽的好天。'],
      ['旁白', '十几名散修刚飞到荒山附近，尚未靠近，耳边同时响起一句奇寒无比的话。'],
      ['韩立', '擅自靠近此山者，杀！'],
      ['旁白', '散修们脸色大变，纷纷掉头默然而返。谁都不知道，那荒山某处洞府里早已人去楼空。'],
      ['旁白', '真正结丹之人，正远在数千里外的高空飞着。韩立望了望身侧盘坐的曲魂，脸色如常，心里却露出欣慰之色。'],
      ['韩立', '（曲魂倒先凝了煞丹。一具傀儡，比我快。不过，总算有法宝能和结丹修士搏一搏了。）'],
      ['旁白', '一个多月后，两人回到小寰岛上空。韩立先用神识把四周搜了一遍，不见修士，才从码头进了岛，直往洞府所在的山峰飞去。'],
      ['韩立', '（奇了。真假两座洞府都安然无恙，连外头三座法阵都丝毫无损。）'],
      ['旁白', '这般诡异，反让他警惕心大起。进阵、穿地道、入真洞府，他大步走向喂养奇虫的密室，一瞧之下，却张大了嘴。'],
      ['旁白', '密室石门上全是密密麻麻的小孔，禁制荡然无存，石门被钻得千疮百孔。推门进去，空空如也。'],
      ['旁白', '他半蹲下来细看那破损的石门，小孔内里粗糙得很，不像法器所伤。心念一动，曲魂上前推开一扇扇石门，间间皆空，连两种奇虫榜上百名之内的奇虫密室也一样。'],
      ['旁白', '韩立忽然神色一动，睁眼起身，走向另一间空房，弯腰从青石地上捡起一物——一块豆粒大小的虫壳，银光灿灿，像纯银打造。'],
      ['韩立', '（这不是我养的奇虫外壳。）'],
      ['旁白', '他以密室为中心，神识在洞府里一寸寸搜。片刻后，在药园一株粗壮的花树下，找到一颗光灿灿的银球，有小孩头颅大小，妖异的银光惹眼得很。'],
      ['旁白', '他总觉得这东西在哪儿听过。脑中灵光一闪，忙从储物袋摸出一块绿色玉简——正是记着御灵宗育虫心得的那块，在奇虫榜第十二位上找到了。'],
      ['旁白', '「噬金虫，群聚凶虫，排名奇虫榜十二，爱分食奇虫，善吞五金与天地灵气，凶厉无比，水火不浸，好群聚于球体，栖居于灵木之下。玉木之物可困，蛛类奇虫互克。」'],
      ['韩立', '（那些精心养的奇虫没了，可要换来这排名还在金背刀螂之前的噬金虫，千肯万肯。）'],
      ['旁白', '按玉简所说，此虫除玉石和木头外几乎无物不食，捕捉不易。幸而他还有两头血玉蜘蛛。他招呼曲魂上前试探——曲魂身上血光一冒，大片深红血芒扑向银球，银球却像死物般没动静。'],
      ['旁白', '曲魂一抬手，一道绿诀打在血光上，血光转紫，熊熊烧成魔火。被魔火炙烤的银球这才起了变化，刹那分裂成点点银光，嗡嗡作响——一个个黄豆大的飞虫，只比普通甲虫多一对獠牙。'],
      ['韩立', '（不对。魔火里这些虫子非但不死，还在吞火？）'],
      ['旁白', '再看一会儿，韩立震惊起来：那些甲虫非但没被烧成灰，反而一口口吞着魔火，紫焰转眼就少了一小半。'],
      ['韩立', '（就是它了。活捉！）'],
      ['旁白', '他手一松皮袋口，两道白光飞出趴稳地面，正是那两头血玉蜘蛛。最后一点魔火被分食完的刹那，两道白液从白蜘蛛口中喷出，半空里化成两张直径过丈的蛛网，把银甲虫全罩了进去。'],
      ['旁白', '噬金虫化作银色箭矢激射而来，撞进蛛网被牢牢包住，尖鸣着撕咬蛛丝。白蜘蛛不停吐液，片刻间把它们包成一个巨大团子。'],
      ['旁白', '韩立知道这网困不住多久，忙取出一个玉匣，把软绵绵的网团塞进去，合上匣盖收进储物袋。'],
      ['韩立', '（噬金虫。这东西……能养。走，离开这西南海域。）'],
      ['旁白', '他不敢在洞府多留，收了真假洞府的三套布阵器具，冲天而去。']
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
    // 乱星海·古修遗址·玄骨：CH416~423（金青邀约→荒岛土山→石屋会面→封灵柱→曲魂推柱→
    // 地洞大厅七霞莲与骸骨→骸骨异动）。考据锚：
    // ch416：金青结丹修士、住韩立附近、邀他破古修遗址残阵；ch417《以阵破阵》胡月/石蝶（红月岛石真人
    // 女儿、筑基阵法高手）/简兄（结丹中期）三人先到；ch418：荒岛方圆千里土黄无树无灵脉、
    // 西百余里千丈黄土山狂风飞沙；ch421：封灵柱（两丈数人粗、巨力转三圈放倒，封印灵药或镇压鬼灵妖魔）；
    // ch422：封灵柱倒露大洞黑隆隆寒风、白石阶深入地下走一刻钟、二十余丈方形大厅夜明珠照乳白色、
    // 七霞莲三色花苞+上空七色彩虹+千年石乳池、洁白如玉骸骨半躺池边头颅插尺许翠绿小箭钉地；
    // ch423：那具骸骨异动，绿影（玄魂之体）窜出扑人 —— 收在此处进守阵战（boss=守阵古修遗骸）。
    // 玄骨夺舍曲魂、取肋骨里锦帕残图（指向虚天殿）这一段，留给 outro（guxiu_out，打完 boss 后播），
    // intro 不写夺舍，避免与 outro 重复。
    // 台词为实时场景演绎，canon 与原著略有铺陈出入，锚点事件（封灵柱、曲魂推柱、七霞莲、骸骨异动）均保留。
    guxiu: [
      ['旁白', '两个月前，结丹修士金青找上门来。他手上有一颗古珠，珠里藏着一幅古修士遗址的图样，请韩立同去破阵。'],
      ['金青', '两日后我来接你。破阵还差一个懂阵法的人，有你同去，把握大几分。'],
      ['韩立', '（金青为人还算正派，当年也给过我一点修炼上的照应。这趟，是还人情。）'],
      ['旁白', '次日，韩立与曲魂随金青出了天星城。乱星海某处偏僻海域，飞了两个月，眼前才浮出一座大岛。'],
      ['旁白', '此岛方圆千里，山丘土坡居多，一眼望去灰黄一片，寸草不生。'],
      ['韩立', '（没灵脉，连树都活不了。越是不寻常，越像真有古修士埋过东西。）'],
      ['金青', '往西再飞百余里，有一座黄土大土山，山脚下有大阵封着。'],
      ['旁白', '还没到山下，狂风大作、飞沙走石。众人撑起护体灵光，稳稳飞过风沙，落在几座灰白石屋前。'],
      ['旁白', '石门自行推开，一前一后走出两男一女。打头的是个白衫年轻修士，自称胡月，热情地迎上来。'],
      ['胡月', '金道友，你们也到了！这几位是石蝶仙子、简兄。石仙子是红月岛有名的阵法高手，简兄结丹中期。'],
      ['石蝶', '丑话说前面，我只管破阵，阵后有危险别指望我出手。得了东西，我先挑一件。'],
      ['金青', '（石真人早年对金某有恩，石姑娘的话，多担待些。）'],
      ['旁白', '商议已定。金青带着众人绕到土山背面，一堵山坡前，那封印大阵终于现了形。'],
      ['旁白', '阵后立着一根数人粗的封灵柱。此物古修士用来封灵气、镇压鬼灵妖魔，拔不开也搬不动。'],
      ['石蝶', '这封灵柱得用巨力转上三圈才能放倒。我等几个，还真没这把子力气。'],
      ['旁白', '韩立心里暗吩咐一声。曲魂站了出来。'],
      ['曲魂', '让我来。'],
      ['旁白', '曲魂身上黄光一闪，施了巨力符，双手抱住石柱。两丈高的石柱轰隆隆转了三圈，被他一把推倒，砸进地里一道深槽。'],
      ['旁白', '柱倒之处，露出一个黑隆隆的大洞，隐有寒风吹出，一道白石台阶直深入地下。'],
      ['旁白', '众人沿阶而下，走了一刻钟才到底。眼前霍然一亮——一座二十余丈的方形大厅，顶上夜明珠照得满室乳白。'],
      ['旁白', '大厅正中的水池边，半躺着一具洁白如玉的骸骨，头颅上插着一枚尺许长的翠绿小箭，死死钉在地上。'],
      ['胡月', '七霞莲！池里那朵三色花苞，还有这池千年石乳……我原以为只是传说。'],
      ['金青', '这骸骨又是什么人？莫非就是这座洞府的主人？'],
      ['旁白', '话音未落，那具骸骨忽然一阵模糊，一截枯白的指骨，极轻地动了一下。'],
      ['旁白', '一道绿影从白骨中窜出，直扑众人。'],
      ['韩立', '（鬼魅？不对，是玄魂之体——元婴期才炼得出来的东西。）']
    ],
    xutian: [
      ['旁白', '虚天殿。三百年一开。开殿那日，千丈高空之上悬着一座白玉宫殿，通体罩在一层金光里。'],
      ['旁白', '殿门上方三个斗大的银色古字——虚天殿。望得久了，眼睛发疼。'],
      ['韩立', '（脚下连云都没有。这座殿是凭空悬着的，托着它的就是那层金光。）'],
      ['韩立', '（残图是越国皇宫那趟得的。黑煞教拿它当命根子，最后便宜了我。）'],
      ['旁白', '殿门内是一条两三丈宽、三四十丈高的玉壁通道。神识探出去，被禁制原样弹了回来。'],
      ['韩立', '（神识都伸不进去。三百年前那些老怪，也是从这条道走进去的。）'],
      ['旁白', '通道尽头是一片三四百丈见方的大厅。数十根数人粗的玉柱撑着殿顶，每一根刻的珍禽异兽都不重样。'],
      ['旁白', '先到的修士各自占了一根柱子，或站或坐，谁也不看谁一眼。'],
      ['韩立', '（几十根柱子，几十个人。乱星海结丹以上的，怕是有大半都在这儿了。）'],
      ['旁白', '角落里孤零零坐着一个少年模样的修士，一身青灰，没人过去搭话。'],
      ['韩立', '（玄骨上人。看着不过十六七岁，可那双眼睛里没有活人的东西。）'],
      ['旁白', '黄袍白眉的老儒生捧着一卷竹简踱进来，一路与人点头。有人低声称他青易居士。'],
      ['旁白', '另一边，一个洁白衣的中年美妇低头擦着一柄乌黑长剑，擦得极慢，像在数上面的纹。'],
      ['旁白', '忽然一道细如蚊蚋的声音，直直钻进韩立耳中。'],
      ['玄骨上人', '小友。你想不想结成元婴？'],
      ['韩立', '（传音。隔着半个大厅，他连头都没抬。）'],
      ['玄骨上人', '我要极阴的命。鼎归谁各凭本事，九曲灵参先给你。'],
      ['旁白', '九曲灵参——天地灵气所化，能变虫变兽，钻土入木。据说能倍增凝婴的把握。'],
      ['韩立', '（口头盟约。这种约，翻脸比翻书还快。）'],
      ['韩立', '成交。'],
      ['玄骨上人', '记住。在这殿里谁都别信。包括我。'],
      ['旁白', '殿门又是一暗。一个披发老者缓步进来，身后跟着个面色发青的年轻人。'],
      ['韩立', '（极阴祖师。他自己没来——这具身子是乌丑的。）'],
      ['旁白', '极阴祖师的脚步在大厅正中停住，转过头，目光落在韩立的袖口上。'],
      ['极阴祖师', '血玉蜘蛛。你身上有一只。'],
      ['韩立', '（他不看我的脸，看我的袖子。这老怪的眼睛，隔着储物袋都能看进去。）'],
      ['极阴祖师', '这东西比你的命值钱。留着它，你今日出不了这道门。'],
      ['旁白', '青易居士搁下竹简，慢悠悠地开了口。'],
      ['青易居士', '取虚天鼎，火蟒与金丝蚕都不如它。血玉蜘蛛天生能扯断禁制丝。极阴道友，你要鼎，还得要这个人。'],
      ['韩立', '（原来他从一开始就没打算杀我。）'],
      ['旁白', '殿顶两名白衣长老须发如银，缓缓落在半空。星宫的执法长老。'],
      ['星宫长老', '星宫只管外殿。恃强凌弱、杀人夺宝的，出去之后星宫追缉到底。内殿不进，遇难不救。'],
      ['玄骨上人', '（小友，听清了。星宫不是善碴——正魔哪边势大，他们就压哪边。）'],
      ['旁白', '第四日，白玉石门轰然落下，与外殿大门一同封死。'],
      ['旁白', '厅心石板上，一圈丈许宽的传送阵慢慢亮起白芒。'],
      ['旁白', '星宫长老先一步踏进阵中，白光一卷，人没了。万天明一伙跟了上去，玄骨混在里头先走一步。'],
      ['韩立', '（阵一关，就得再等一个月。进内殿的门，只开这一次。）'],
      ['旁白', '极阴祖师从他身边走过，脚步没停，只丢下一句。'],
      ['极阴祖师', '跟紧我。这一个月里，你比鼎还贵重。'],
      ['旁白', '阵光散去，眼前是一座大峡谷：青黑两色的巨山从正中一裂到底，裂到根基。'],
      ['旁白', '谷底两条道，各立一块石碑。一块刻「玄晶道」，一块刻「熔岩路」。'],
      ['韩立', '（玄晶道是白寒之气加厉风，熔岩路是炙热之风。踏进去就被禁制随机传送，飞不起来，只能走。）'],
      ['玄骨上人', '走熔岩路。你身上有辟火的东西。'],
      ['韩立', '（泰阳诀。还有从极阴那里讨来的白犀佩、从蛮胡子那里讨来的寒冰珠。）'],
      ['旁白', '他抬脚踏进那条通红的路。热气扑上来，把眉毛燎得发卷。'],
      ['韩立', '（进得去的，十不存三。那就看看，我算不算那三个。）']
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
    // 原著：第四卷 第五百一十六章《伴妖草》＋第五百四十二章《九级妖修》～第五百四十七章《雷鹏之骨》。
    // 考据锚：ch516 千叶露即伴妖草汁液、须取八级妖兽身畔所生、外星海黑石城见闻最高七级；
    // ch542 磷火潭礁石上守多日采草 → 身后淡淡一声 → 青袍妖修头束银冠脚穿麻鞋、两眼碧绿细小、
    // 长角质尖鼻，其余与人族男子无异 → 灵兽袋被劈手抢去又抛还 → 韩立吞乾蓝冰珠欲自爆 →
    // 「现在和你们人类开战的，只是附近海族的事情，风某可不受他们管辖。我只是喜欢这里的磷火潭」→
    // 青球带下深水潭（只有巴掌大的白色怪鱼）→ 巨大黑石门 → 嵌龙眼大珍珠的五光十色通道 →
    // 珊瑚装饰的艳丽大厅、洁白晶莹玉桌、四角古鼎插黑色香烛；
    // ch543「在下风希」/韩立自报姓厉 → 道破敛气术乃本族故人秘传、真正未动手的原因是木属性功法精纯 →
    // 金壶白玉杯注入碧绿碧焰酒（百余年一坛、须化形阶妖丹做主料、只裂风兽一族酿得）+「对修为有一点点增益」→
    // 软威胁原句「怎么！害怕风某在酒中做什么手脚？……弹指之间的功夫！」「执意不喝此酒的话，后果怎样」→
    // 「我若饮下此酒，还无法突破瓶颈呢？」「那厉道友就没有什么用处了……就拿道友的性命来抵偿一二吧」→
    // 「好，我喝！」→ 火红珊瑚礁削成的石壁、丈许宽洞口、半年为期；
    // ch544 丹火全开＋万年灵液续火、乾蓝冰珠不稳→以碧焰酒裹珠→意外突破结丹后期（二十四柄青竹蜂云剑）、半年期满；
    // ch545 二妖登场（蛟首钢尾浑身血红鳞片的毒蛟、龟壳青面身材高大的龟妖，皆八级天地灵族真海族）+
    // 「见了他们尽量少说话」→ 毒蛟「人类，你以前见过我？」→ 韩立「在下是第一次见前辈」→ 捏碎硕大珍珠
    // 「人类个个都是狡诈狡猾之辈」→ 风雷翅来历（古修士遗址里化形末期雷鹏银色骸骨、残存骨翅仍含惊人雷电之力、
    // 「学人类法宝一样将这对雷翅安在身上」、须掺风属性才好操纵）→ 三妖分工（毒蛟龟妖土属性法阵融合雷力、
    // 风希风属性相合、韩立木属性中和细微差别）→ 钩子「人类喝了年许之后，体内就会多出一丝混沌邪气出来……
    // 最终灵力自爆而亡」、条件=翅炼成方解、失败则「在下发泄怒气的第一个祭品」；
    // ch546 风希支走韩立巩固境界、当面再点混沌魔气（击杀魔道修士炼化而来）；ch547 青色玉璧拱形小门 →
    // 地火炼器室（十余丈方形台子、地火池、复杂巨大炼制法阵）→ 风希抛储物袋放出一对丈许大小白骨磷磷的骨翅
    // （一只缺上半截翅尖、一只破烂残缺、残骨银光闪闪威压庞大）→ 三妖白蓝黄三色妖气施法、火团包裹、
    // 蓝黄灵丝补成完整形态、白球雷鸣化银白灵丝、五色光罩罩下 → 韩立盘坐一角同样被光罩困住、灵力被缓缓吸去
    // （「只是把他当作一块巨大灵石来使用」）。
    // intro 收在「三妖施法、韩立被困在光罩里被吸灵力、袖中扣着那只小瓶」——暗算（ch549）／风灵劲／
    // 万年灵乳骗三妖分饮／噬蛟（ch551）／夺翅／被风希与妙鹤追半个外星海，全留给 outro（waihai_out）。
    // 游戏 desc「这里的海水是黑的」原著 #516–#560 无据（#595「浑浊暗黄」说的是无边海），属附加口径，未动数据。
    waihai: [
      ['旁白', '他要的是长在八级妖兽身畔的伴妖草。外星海，磷火潭。'],
      ['旁白', '他在礁石上守了半个多月，才等到那几株草抽出细白的花。连根带泥，装盒。'],
      ['风希', '你在附近逗留了这么长时间，就是为了这几株草木。人类修士还真是有点奇怪。'],
      ['旁白', '身后站着一个青袍妖修：头束银冠，脚穿麻鞋，两眼碧绿细小，长着一只角质的尖鼻。除此之外，和人类男子一般无二。'],
      ['韩立', '（这般几乎完全化形的，哪是什么八级。九级。）'],
      ['风希', '你刚来那一天，我就发现了。后来你竟在礁石上不走了，这让风某起了一点兴趣。'],
      ['旁白', '韩立喷出十几道青芒护身，灵兽袋刚要祭出——眼前一花，手上一轻。妖修看也不看，又把它抛了回来。'],
      ['韩立', '（裂风兽。这个距离，它的速度和瞬移差不多。）'],
      ['旁白', '他摸出一枚金丝球一口吞下。乾蓝冰珠——死之前，他要它陪葬。'],
      ['风希', '道友有没有兴趣，去在下真正的洞府坐客？这可是风某头一次请人类修士。'],
      ['旁白', '青色光球涨大罩住两人，直直沉进水潭。一顿饭的功夫，一扇巨大的黑石门自行开了。'],
      ['旁白', '门里是一条五光十色的通道，石壁嵌满龙眼大的珍珠。尽头是珊瑚装饰的艳丽大厅，白玉桌、白玉椅，四角古鼎插着黑色香烛。'],
      ['风希', '道友请坐。风某还没请教道友贵姓？在下风希。'],
      ['韩立', '在下姓厉。'],
      ['风希', '若是别的人类出现在风某眼前，十有八九一爪抓毙。风某没动手，是因为阁下修的是精纯之极的木属性功法。'],
      ['旁白', '妖修手掌一翻：一只古朴金壶，一只白玉杯。碧绿的液体注进杯里，酒香一下灌满大厅。'],
      ['风希', '尝尝风某自制的碧焰酒。百余年才酿得一坛，说不定能借机破了阁下的瓶颈。'],
      ['风希', '怎么！害怕风某在酒中做什么手脚？不要忘了，在下真想取道友性命，只是弹指之间的功夫！'],
      ['韩立', '前辈说得不错。但晚辈还是想先弄明白，不杀在下的真正原因。'],
      ['风希', '这酒要用一颗化形阶妖丹做主料，只有我裂风兽一族酿得出来。风某要借阁下的木属性功法办一件事。'],
      ['风希', '结丹中期太低了。厉道友执意不喝此酒的话，后果怎样，道友应该很清楚吧！'],
      ['韩立', '我若饮下此酒，还无法突破瓶颈呢？'],
      ['风希', '嘿嘿。那厉道友就没有什么用处了。碧焰酒炼制不易，就拿道友的性命来抵偿一二吧。'],
      ['旁白', '厅里静了一瞬。'],
      ['韩立', '好，我喝！'],
      ['旁白', '他单掌往桌面一拍，杯中碧绿一线飞进嘴里，连滋味都没尝出来。'],
      ['旁白', '一面火红的石壁——竟是一座巨大珊瑚礁削成的。风希一按，壁上开出一个丈许宽的洞口。'],
      ['风希', '就在里面炼化此酒，至多半年。半年之后，我自会放开禁制。'],
      ['旁白', '洞口在他身后消失了。密室里只有一块青光闪闪的玉榻，室壁满是麻点一样的小圆坑。'],
      ['韩立', '（神识弹回来，一层压一层的禁制。噬金虫啃得开，可啃开之前，那妖修早来了。那就先炼。）'],
      ['旁白', '半年。丹火日夜不停，万年灵液一滴一滴往嘴里送。'],
      ['韩立', '（二十四柄飞剑，同时出。结丹后期。）'],
      ['旁白', '半年之期刚过几日，珊瑚壁上准时开了一个孔洞。'],
      ['风希', '厉道友出来吧，时间差不多了。不知道友修为，可有精进？'],
      ['旁白', '风希上下打量了一番，抚掌大笑。恭喜道友进入后期——看来风某的碧焰酒并没有浪费。'],
      ['风希', '跟我来。我给道友介绍另外两位挚友，此事要你们三位合力，才有成功的希望。'],
      ['风希', '都是化形初阶，你们人类口中的八级。见了他们尽量少说话，他二人是货真价实的海族。'],
      ['旁白', '大厅里多出两个身影。一个蛟首钢尾，浑身血红鳞片；另一个龟壳青面，身材高大异常。'],
      ['韩立', '（毒蛟。雾海那边跟人类大打出手的就是它。另一头，是刚渡完劫的那只巨龟。）'],
      ['毒蛟', '人类，你以前见过我？'],
      ['韩立', '在下是第一次见前辈。只是晚辈见识浅薄，从没见过真正的蛟龙，所以有些失态。'],
      ['旁白', '毒蛟手里把玩着一颗硕大的珍珠，五指一用力，珍珠化成了一堆粉末。'],
      ['毒蛟', '哼！人类个个都是狡诈狡猾之辈。以后少耍小聪明。'],
      ['风希', '风某要炼的是一对通灵之翅。不再是风火翅——是风雷翅。'],
      ['风希', '前些年在古修士遗址里，我找到一具上古巨鸟的残骸。只剩银色骨架，那对骨翅里还含着惊人的雷电之力。'],
      ['风希', '化形末期的雷鹏。展翅雷遁快如雷光电火，我裂风族也远远不及。我要学人类法宝一样，把这双雷翅安在身上。'],
      ['风希', '两位贤弟的土属性功法在法阵里融合雷力，我的风属性相合，最后还要厉道友的木属性来中和那一点细微差别。'],
      ['旁白', '风希嘴唇微动，向二妖传音。韩立坐在一旁，桌下的双手搅到了一起。'],
      ['风希', '厉道友，风某忘了告诉你。你饮下的碧焰酒，人类喝了年许之后，体内就会多出一丝混沌邪气。'],
      ['风希', '现在看起来无害。不久之后，邪气扩散、真元混杂——最终灵力自爆而亡。'],
      ['韩立', '风前辈怎样才会帮在下消除邪气，就直说了吧。是不是翅炼成，厉某才有一条活路。'],
      ['风希', '嘿嘿。翅炼成，我自会替你解除后患。若是失败，道友自然就是在下发泄怒气的第一个祭品。'],
      ['风希', '也别想自己化解。就是元婴期修士出手，同样根除不了这混沌邪气。'],
      ['韩立', '我知道该怎么做。'],
      ['韩立', '（翅出炉之时，怕也是我小命不保之刻。这两件事，得一起办。）'],
      ['旁白', '两日后。青色玉璧上裂开一扇拱形小门，门里通红一片，炙热扑面。'],
      ['旁白', '十余丈大的方形台子，中间是翻腾的地火池。台子四周，一座复杂巨大的炼制法阵已经布好。'],
      ['风希', '厉道友只要站在法阵的角落里，什么都不用做，源源不断给阵法提供木灵力即可。'],
      ['旁白', '韩立走到法阵一角，盘膝坐下。'],
      ['旁白', '风希一拍储物袋，袋口倒转，一片霞光喷出——银光由小变大，化为一对丈许大小、白骨磷磷的骨翅。'],
      ['旁白', '一只缺了上半截翅尖，另一只破烂残缺。可这些残骨银光闪闪，透出一股庞大的威压。'],
      ['毒蛟', '这就是雷鹏之翅！虽然坏得厉害，看起来的确非同一般。不愧为蛮荒奇鸟。'],
      ['旁白', '三妖低吟，身上白蓝黄三色妖气腾起。法阵嗡鸣，地火池火浪翻滚。'],
      ['旁白', '一团头颅大的火球裹住骨翅。蓝黄两色灵丝密如细雨，把残破的骨翅补成了完整形态。'],
      ['旁白', '数十颗白色光球落入火中，刺耳的雷鸣乍起。五道彩色光柱从池边斜射而来，在骨翅上汇成一点——一个凝厚的五色光罩罩了下来。'],
      ['旁白', '五色光罩成形的同时，韩立盘坐之处也生出一个同样的罩子，把他困在里面，一分也动不了。'],
      ['旁白', '光罩一明一暗。他身上浮起浅淡的青光——灵力正自行逸散出去，被那罩子缓缓吸走。'],
      ['韩立', '（三妖根本不让我插手。我只是被当成一块巨大灵石在用。）'],
      ['韩立', '（他们不会永远困着我。迟早，要让我出手。）'],
      ['旁白', '他神色如常，心里冷笑一声。宽大的袖口里，那只小瓶一直扣在掌心。']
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
      ['旁白', '矿洞塌了半截。韩立被埋在土石里，靠一群傀儡兽轮着挖，才挖出一条道。'],
      ['旁白', '道尽头是座钟乳洞。灵石原矿堆里，簇着一座六角传送阵。'],
      ['旁白', '阵边一具五色骸骨，手里捧着一枚蓝灿灿的令牌。'],
      ['韩立', '（吕天蒙和宣乐都为了那枚令牌来的。一洞灵石，不值它一个角。）'],
      ['旁白', '白蜘蛛扑出来的时候，他们还在争。等吕天蒙的半截身子落了地，令牌还捧在骸骨手里。'],
      ['旁白', '宣乐的头颅滚下来，韩立才走近那座阵，把令牌从骸骨手里取了下来。'],
      ['旁白', '尸身上的储物袋逐个翻过。灵兽山修士的袋里，有只灵兽皮袋，装着两枚蜘蛛卵。'],
      ['韩立', '（大挪移令要带走。这卵……是那只白蜘蛛的，灵眼之泉养得活它。）']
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
        ['韩立', '（林师兄。谷里的老弟子，从不提自己的师承，也少与人来往。）'],
        ['林师兄', '百药园这地方清静。清静得连夜里都没人走动。'],
        ['韩立', '（他看人的眼神不像看同门，像在估一件器物的成色。）'],
        ['林师兄', '韩师弟的洞府，选在哪儿？'],
        ['韩立', '（问得太随意了。随意得像在记路。）'],
        ['韩立', '太岳山脉，外围。'],
        ['旁白', '他点了点头，没再说什么，转身走了。'],
        ['韩立', '（我站在田埂上，忽然觉得护府的大阵该早些布起来。）']
      ],
      unlock: 'linxiong',
      reward: { stones: 0 }
    },
    {
      id: 'e_liujing', map: 'yanjia', name: '三师兄 刘靖', spr: 'disciple', scale: 1.9,
      cond: { level: 36, cleared: ['zhuji'] },
      lines: [
        ['旁白', '堡后偏院，一个黄枫谷弟子负手立在廊下，袖口缝着内门的青线。'],
        ['刘靖', '韩师弟。你也来了。'],
        ['韩立', '（刘靖。三师兄。七派小辈里出了名的血手煞星，死在他手里的邪修不计其数。）'],
        ['刘靖', '越京传来消息。黑煞教血祭修士，老巢就在皇宫大内。'],
        ['韩立', '七派弟子的禁地。'],
        ['刘靖', '正是禁地，才藏得住。宋师弟、钟师妹那边，我已经知会过了。'],
        ['刘靖', '私闯皇宫的罪名，由我刘靖一力承担。'],
        ['韩立', '（李化元门下，他的修为不是最高的。可他认定了的事，谁也劝不回。）'],
        ['韩立', '什么时候动身？']
      ],
      unlock: 'heisha',
      reward: { stones: 120 }
    },
    {
      id: 'e_captain', map: 'yanjia', name: '掩月宗 宣乐', spr: 'disciple', scale: 1.85,
      cond: { level: 38, cleared: ['yanjia'] },
      lines: [
        ['旁白', '堡外荒道上，一队修士迎面截住去路。为首的男人取出一卷令箭。'],
        ['宣乐', '黄枫谷韩师弟？在下宣乐，掩月宗对外管事。'],
        ['韩立', '（宣乐。血色试炼时见过一面。他手里那卷，是七派掌门联署的征调令。）'],
        ['宣乐', '魔道六宗犯境。前头有座灵石矿，守卫单薄，我得再添几个人手。'],
        ['韩立', '（征调令都亮出来了。抗命不从的帽子，扣上就摘不掉。）'],
        ['宣乐', '韩师弟放心，只是去加强警备。矿在荒原的深谷里，原有天阙堡的人守着。'],
        ['韩立', '（不是去跟魔道硬拼。这趟，还能走。）'],
        ['韩立', '遵命。']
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
        ['韩立', '（元瑶。这附近岛屿上的散修，与妍丽并称双娇。）'],
        ['元瑶', '我不抢你的。只要一株，够配一炉药就行。'],
        ['韩立', '（一株草，换一个散修的人情。不亏。）'],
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

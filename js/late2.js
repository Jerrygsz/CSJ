// ============================================================================
// 第三部：元婴 · 化神（天南篇 / 大晋篇 / 人界之巅）
//
// 依《凡人修仙传》原著第 5-7 卷编排，接在奇渊岛之后：
//   阴冥之地（法力尽失 / 啼魂兽）→ 无边海 → 回天南 → 落云宗 → 尸魈 → 三派试剑
//   → 银月认主 → 结婴（217 岁）→ 灭付家 → 回乡 → 天南交易会 → 苍坤洞府
//   → 掩月宗救南宫婉 → 黄龙山（从仲神师手中逃脱）
//   → 慕兰边界大战（血罗罩）→ 阴罗宗四长老 → 极西之地（大衍神君）
//   → 坠魔谷（灵烛果 / 血焰）→ 灵渺园（27 年 · 元婴中期）
//   → 慕兰草原被打残（五鬼锁魂）→ 大晋佛宗（金刚舍利）→ 昆吾山（乾老魔）
//   → 镇魔塔（银月身份）→ 小极宫 → 虚天殿闭关 80 年（元婴后期）
//   → 星宫三次出手 → 鲲鹏之羽 → 落云宗立威 → 星宫之战（六道已先陨）
//   → 芥子空间 二百多年（化神 · 离开落云宗三百年后）→ 飞升
//
// 只往表里追加，不改前两部。
// ============================================================================
(function () {

  // ========================= 一、境界：元婴 / 化神 =========================
  window.REALM_LAYERS.push(
    { lv: 82,  name: '元婴初期', hp: 420,  dmg: 0.30, atk: 0.18, spd: 0.05, skill: 'sword', note: '元婴离体，寿元千载' },
    { lv: 92,  name: '元婴中期', hp: 560,  dmg: 0.34, atk: 0.20, spd: 0.06, skill: 'nova',  note: '婴变日熟，神通渐成' },
    { lv: 102, name: '元婴后期', hp: 720,  dmg: 0.38, atk: 0.22, spd: 0.06, skill: 'frost', note: '大修士之列，一方称雄' },
    { lv: 112, name: '化神初期', hp: 1000, dmg: 0.45, atk: 0.26, spd: 0.07, skill: 'fire',  note: '可调天地元气，呼风唤雨' },
    { lv: 122, name: '化神中期', hp: 1300, dmg: 0.50, atk: 0.28, spd: 0.07, skill: 'fansheng', note: '神念化虚，隔空取物' },
    { lv: 132, name: '化神后期', hp: 1700, dmg: 0.56, atk: 0.30, spd: 0.08, skill: 'nova',  note: '人界之巅，只待飞升' }
  );

  // ========================= 二、材料 =========================
  window.MATERIALS.push(
    { id: 'm_gengjing', name: '庚精',       icon: '⚙', rarity: 4, desc: '金气凝成的硬块，炼飞剑的骨。天道盟拿它当赌注。' },
    // 天南交易会（阗天城）上流通的东西：韩立此行要换庚精，换到三千年赤精芝、紫铖兜与上古傀儡
    { id: 'm_chijingzhi', name: '三千年赤精芝', icon: '🍄', rarity: 4, desc: '赤精芝里的极品，足有三千年道行，只长在熔岩地火之内，仅次于化形的九曲灵参。元婴老怪拿它当硬通货。' },
    { id: 'm_kuilei',   name: '上古傀儡核', icon: '⚫', rarity: 4, desc: '上古傀儡留下的核，附一份元婴傀儡的炼制之法。阗天城晶龙阁的拍卖品。' },
    { id: 'm_lingzhu',  name: '灵烛果',     icon: '🕯', rarity: 4, desc: '果身像一截白烛，点在暗处会自己亮。服之可预尝下一层境界。' },
    { id: 'm_yinzhi',   name: '阴芝马',     icon: '🐴', rarity: 3, desc: '长成马形的阴芝，跑得比人快。养元培元的一味好药。' },
    { id: 'm_gangyin',  name: '罡银沙',     icon: '🌪', rarity: 4, desc: '沙粒里裹着罡风，一撮能压塌半间石室。' },
    { id: 'm_huodan',   name: '火蟾兽内丹', icon: '🔥', rarity: 4, desc: '上古火蟾腹里那枚内丹。原著里是用来化解封魂印毒咒的外物（第727章），坠魔谷才有的硬货。' },
    { id: 'm_hanhuo',   name: '五色寒焰',   icon: '❄', rarity: 4, desc: '五种极寒之焰各取一缕，封在玉瓶里。化神那一关就靠它。' },
    { id: 'm_jingang',  name: '金刚舍利',   icon: '🛕', rarity: 4, desc: '佛宗高僧坐化后留下的骨珠。镇煞气，也镇心神。' },
    { id: 'm_kunpeng',  name: '鲲鹏之羽',   icon: '🪶', rarity: 4, desc: '游天鲲鹏落下的一根。轻得没有重量，风一过就自己动。' },
    { id: 'm_xuanbing', name: '万年玄冰',   icon: '🧊', rarity: 4, desc: '小极宫冰窟底下凿出来的，凿一尺要烧掉半块灵石。' }
  );

  // ========================= 三、成品 =========================
  window.ITEMS.push(
    // ---- 功法 / 秘术 ----
    // 高阶功法：学会一门功法，不是加一层属性 —— 之后靠练层往上磨
    { id: 'dayan2',   name: '大衍诀·后三层', rarity: 4, icon: '📘', req: 82, teach: 'dayan2', desc: '习得《大衍诀》后三层。大衍神君亲手补全的那半卷', unique: true },
    { id: 'yuanci',   name: '元磁神光',     rarity: 4, icon: '🌌', req: 102, teach: 'yuanci', desc: '习得《元磁神光》。元磁山炼化之后的神通，近身领域的极致', unique: true },
    // ---- 丹药（剧情所得，无丹方） ----
    // 造化丹的定义与丹方统一收在 value.js（造化果炼），此处不再重复定义（曾致 id 重复）。
    { id: 'moyuan',   name: '魔元丹',       rarity: 4, icon: '😈', req: 108, desc: '伤害 +45%，上限 +160。上古失传的「魔炼天元丹」。韩立拿万年玄玉从呼老魔手里换来三颗——化神那一关就多一分希望', effect: { dmg: 0.45, maxhp: 160 } },
    // ---- 兵器 / 护甲 ----
    { id: 'w_xuemo',  name: '血魔剑',       rarity: 4, icon: '🗡', slot: 'weapon', req: 82, desc: '伤害 +42%，重击 +10%。掩月宗大长老的佩剑，剑身有血色纹路', effect: { dmg: 0.42, crit: 0.10 }, unique: true },
    { id: 'a_xuemo',  name: '玄玉甲',       rarity: 4, icon: '🥷', slot: 'armor', req: 82, desc: '上限 +130，减伤 18%。万年玄玉磨片缀成的内甲，寒气自里往外透。小极宫玄玉洞里取的料子', effect: { maxhp: 130, armor: 0.18 }, unique: true },
    { id: 'a_jiaolong', name: '蛟龙甲',     rarity: 4, icon: '🐉', slot: 'armor', req: 92, desc: '上限 +160，减伤 20%。坠魔谷蟒兽的皮，水火都咬不穿', effect: { maxhp: 160, armor: 0.20 }, unique: true },
    { id: 'a_tiancan', name: '冰蚕衣',      rarity: 4, icon: '👘', slot: 'armor', req: 102, desc: '上限 +190，减伤 22%。百年冰蚕丝织就，等闲火焰近不得身——原著里玉真人那件辟火宝衣就是这个路子', effect: { maxhp: 190, armor: 0.22 }, unique: true },
    // ---- 法宝 ----
    { id: 't_yanghuan', name: '阳环',       rarity: 4, icon: '💍', slot: 'trinket', req: 82, desc: '伤害 +20%，重击 +8%。两仪环的阳面，压得住北极元光', effect: { dmg: 0.20, crit: 0.08 }, unique: true },
    { id: 't_guiluo', name: '鬼罗幡',       rarity: 4, icon: '🏴', slot: 'trinket', req: 92, desc: '伤害 +24%，拾取 +30%。阴罗宗四长老的幡，幡下养着鬼', effect: { dmg: 0.24, pickup: 0.3 }, unique: true },
    { id: 't_yinluo', name: '阴罗幡',       rarity: 4, icon: '🪢', slot: 'trinket', req: 92, desc: '上限 +120，减伤 12%。阴罗宗至宝，缠上就挣不开', effect: { maxhp: 120, armor: 0.12 }, unique: true },
    { id: 't_wuzi',   name: '五子同心魔',   rarity: 4, icon: '👥', slot: 'talisman', req: 102, desc: '伤害 +30%，重击 +10%。五个元婴级魔头，认主之后只认一个', effect: { dmg: 0.30, crit: 0.10 }, unique: true },
    { id: 't_yuanci', name: '元磁山',       rarity: 4, icon: '⛰', slot: 'talisman', req: 112, desc: '减伤 20%，上限 +200。整座山炼化了收在体内，压得人喘不过气', effect: { armor: 0.20, maxhp: 200 }, unique: true },
    { id: 'fb_sanyan', name: '三焰扇',      rarity: 4, icon: '🪭', slot: 'talisman', req: 96, desc: '伤害 +34%，重击 +8%。七焰扇的仿品，三味真火轮着扇', effect: { dmg: 0.34, crit: 0.08 }, craftOnly: 'forge' },
    { id: 't_pojie',  name: '破界符',       rarity: 4, icon: '📜', slot: 'trinket', req: 112, desc: '移速 +18%，减伤 8%。玲珑留下的，撕开空间就走', effect: { spd: 0.18, armor: 0.08 }, unique: true }
  );

  window.ALL_ITEMS = window.ITEMS.concat(window.MATERIALS);

  // ========================= 四、配方 =========================
  window.RECIPES.push(
    { id: 'r_sanyan', kind: 'forge', name: '三焰扇', out: 'fb_sanyan', outN: 1, cost: 5200, req: 96, rate: 0.45,
      mats: [['m_huodan', 1], ['m_gangyin', 2], ['m_gengjing', 2], ['m_yusui', 5]],
      desc: '七焰扇的仿品。真品扇七味真火，这把只扇三味，也够烧穿元婴。' },
    { id: 'r_yuanying_kui', kind: 'forge', name: '元婴后期傀儡', out: 't_kui', outN: 1, cost: 6800, req: 102, rate: 0.35,
      mats: [['m_gangyin', 3], ['m_gengjing', 3], ['m_yanghun', 2], ['m_yaodan', 6]],
      desc: '大衍神君最后的遗作。傀儡成的那天，他连最后一点神念都用尽了。' }
  );

  // ========================= 五、灵宠 =========================
  // 都是原著里跟着韩立的：啼魂兽、六翼霜蚣、噬金虫、银月、元婴后期傀儡、冰凤
  window.PETS = [
    { id: 'p_tihun', icon: '🐾', name: '啼魂兽', spr: 'tihun', scale: 1.5, dmg: 0.5, rate: 1.0, cat: 'pet',
      desc: '元瑶在乱星海所赠的小兽，叫声能震散阴魂。', from: '乱星海·元瑶相赠' },
    { id: 'p_shijin', icon: '🐛', name: '噬金虫', spr: 'shijin', scale: 1.35, dmg: 0.42, rate: 0.8, cat: 'pet',
      desc: '一窝金虫，见石就啃。养到后来，连法宝都咬。', from: '海猿岛' },
    { id: 'p_liuyi', icon: '🦂', name: '六翼霜蚣', spr: 'liuyi', scale: 1.6, dmg: 0.62, rate: 1.1, cat: 'pet',
      desc: '背生六翼的霜蚣，飞过之处结霜。', from: '御灵宗·柳玉处得虫卵' },
    { id: 'p_yinyue', icon: '🌙', name: '银月', spr: 'yinyuepet', scale: 1.5, dmg: 0.7, rate: 0.9, cat: 'spirit',
      desc: '器灵之身。一只银白小狼，跟着他很多年。', from: '落云宗' },
    { id: 'p_kui', icon: '🤖', name: '元婴后期傀儡', spr: 'kui', scale: 1.7, dmg: 0.9, rate: 1.3, cat: 'puppet',
      desc: '大衍神君毕生心血。不会说话，只服从一个人。', from: '极西之地' },
    { id: 'p_bingfeng', icon: '🕊', name: '冰凤', spr: 'bingfeng', scale: 1.8, dmg: 1.0, rate: 1.2, cat: 'pet',
      desc: '十级冰凤，性子傲。小极宫时为敌，后于灵界互下禁制、结伴而行。', from: '小极宫·灵界结伴' }
  ];

  // ========================= 六、敌人 =========================
  Object.assign(window.ENEMY_TYPES, {
    guiwu:   { name: '阴兽', hp: 620, spd: 66, dmg: 40, r: 11, xp: 14, spr: 'guixiu',  drop: 0.09, tier: 0, mats: ['m_yanghun', 'm_xueyu'] },
    shixiao: { name: '尸魈',     hp: 700, spd: 58, dmg: 44, r: 12, xp: 15, spr: 'ghoul',    drop: 0.09, tier: 0, dash: true, mats: ['m_shihui', 'm_yusui'] },
    moxiu2:  { name: '魔修', hp: 760, spd: 62, dmg: 46, r: 11, xp: 16, spr: 'mo',       drop: 0.10, tier: 0, mats: ['m_xueyu', 'm_hantie'] },
    fashi:   { name: '慕兰法士', hp: 820, spd: 70, dmg: 50, r: 11, xp: 17, spr: 'neimen',   drop: 0.09, tier: 0, mats: ['m_yusui', 'm_xuantie'] },
    dajinxiu:{ name: '散修', hp: 900, spd: 64, dmg: 52, r: 11, xp: 18, spr: 'rogue',    drop: 0.10, tier: 0, mats: ['m_xuantie', 'm_yusui'] },
    yaoshou2:{ name: '妖兽', hp: 1000, spd: 60, dmg: 56, r: 13, xp: 20, spr: 'beast4', drop: 0.11, tier: 0, mats: ['m_yaodan', 'm_banyao'] },
    yaoxiu:  { name: '妖修',   hp: 980, spd: 66, dmg: 54, r: 11, xp: 19, spr: 'mo',       drop: 0.10, tier: 0, mats: ['m_zhenlinglin', 'm_yaodan'] },
    gui2:    { name: '魔物', hp: 1200, spd: 54, dmg: 62, r: 14, xp: 24, spr: 'mo',       drop: 0.12, tier: 0, mats: ['m_xueyu', 'm_yanghun'] },
    kui2:    { name: '傀儡', hp: 1100, spd: 40, dmg: 58, r: 14, xp: 22, spr: 'kui',      drop: 0.12, tier: 0, mats: ['m_gangyin', 'm_xuantie'] },
    // 天南本土修士：落云宗 / 天阙堡 / 御灵宗 / 掩月宗 / 元武付家 等，
    // 与「慕兰法士」「散修」区分开，免得天南地图冒出外域修士
    zhengdao:{ name: '修士', hp: 880, spd: 66, dmg: 48, r: 11, xp: 17, spr: 'neimen',   drop: 0.09, tier: 0, mats: ['m_yusui', 'm_xuantie'] }
  });

  // ========================= 七、洞府 =========================
  Object.assign(window.CAVES, {
    luoyun: {
      id: 'luoyun', name: '落云宗洞府', pos: '天南·云梦山 落云宗 天泉峰 小石山', from: 'luoyunyaoyuan',
      desc: '药园后那座无名小石山，他自己用青竹蜂云剑一凿一凿劈出来的石室；外头布着隐匿阵与拘灵阵，元婴修士不细看，也瞧不出端倪。',
      quote: '药园是差事，这洞府是自己的。',
      capLevel: 98, restStone: 420, restXp: 0.22,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '云梦山灵脉甲于天南，坐一日抵得上别处十日。',
      // 原著第 604 章：韩立在药园后小石山劈出石室、将九曲灵参移入洞府小药园、洞府外布下拘灵阵
      gardens: [{
        id: 'luoyun', name: '天泉峰药园', from: 'luoyunyaoyuan',
        tip: '小石山前一片园子，百余丈，四周下着禁制；雾散开才看得见里头那几畦。',
        pool: ['m_huangjingzhi', 'm_jinjingshen', 'm_qixingcao', 'm_sanwucao', 'm_kulianhua', 'm_wangyouguo']
      }]
    },
    foxin: {
      id: 'foxin', name: '大晋·佛宗别院', pos: '大晋·南疆 佛宗', from: 'dajin',
      desc: '佛宗借他的一处别院，院里有口古井。井水镇煞，比什么灵药都管用。',
      quote: '煞气在身的时候，只有这里坐得住。',
      capLevel: 112, restStone: 560, restXp: 0.20,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '佛音入定，煞气不往上走。'
    },
    jiezi: {
      id: 'jiezi', name: '坠魔谷·芥子空间', pos: '天南·坠魔谷 内谷', from: 'jiezi',
      desc: '灵渺园改出来的芥子空间，一亩地，灵气温润得不像人界。药园里那株玄天仙藤还在长。',
      quote: '把一座园子收进袖里，天下就没有比这更静的地方。',
      capLevel: 140, restStone: 700, restXp: 0.18,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '芥子里的灵气温而不燥，坐多久都不伤本。',
      // 原著：『将那座天机府放出……并修建好了一座药园，将从子母峰带出的玄天仙藤、龙鳞果树等移植进去』
      gardens: [{
        id: 'jiezi', name: '芥子药园', from: 'jiezi',
        tip: '一亩地里挤着玄天仙藤与龙鳞果树，灵气润得不像人界。老藤偶尔结一枚，摘了要等很久。',
        pool: ['m_longlin', 'm_xuantianteng', 'm_huangjingzhi', 'm_jinjingshen', 'm_qixingcao', 'm_sanwucao']
      }]
    }
  });

  // ========================= 八、篇章 =========================
  window.MAP_ARCS.push(
    { id: 'F', name: '天南·落云', note: '重回故土，云梦山结婴' },
    { id: 'G', name: '大晋·昆吾', note: '通天灵宝，元婴纵横' },
    { id: 'H', name: '人界之巅', note: '化神飞升，去时无声' }
  );

})();

// ============================================================================
// 第五卷 · 名震一方（元婴初期）
// ============================================================================
(function () {
  // 补一件炼器产物（元婴后期傀儡，配方在上一段）
  window.ITEMS.push({ id: 't_kui', name: '元婴后期傀儡', rarity: 4, icon: '🤖', slot: 'trinket', req: 102, desc: '伤害 +28%，上限 +100，减伤 8%。大衍神君毕生心血，不会说话', effect: { dmg: 0.28, maxhp: 100, armor: 0.08 }, unique: true });
  // 阗天城交易会/晶龙阁拍卖上的两件：紫铖兜（防御）、北极元光指环（攻防一环）
  window.ITEMS.push(
    { id: 't_zicheng', name: '紫铖兜', rarity: 4, icon: '🟣', slot: 'trinket', req: 84, desc: '减伤 12%，上限 +70。元婴修士的旧物，兜面一层暗紫流光', effect: { armor: 0.12, maxhp: 70 }, unique: true },
    { id: 't_beiji',   name: '北极元光指环', rarity: 4, icon: '💍', slot: 'trinket', req: 84, desc: '伤害 +18%，拾取 +15%。指环里锁着一缕北极元光，攻防都补上一环', effect: { dmg: 0.18, pickup: 0.15 }, unique: true }
  );
  window.ALL_ITEMS = window.ITEMS.concat(window.MATERIALS);

  window.MAPS.push(
    {
      id: 'yinming', name: '阴冥之地', pos: '阴冥之地·鬼雾深处', arc: 'F',
      type: 'combat', tag: '战斗',
      desc: '百年一遇的绝灵之气把鬼雾撕开，人被吞了进去。落地那一刻，丹田是空的。',
      startLevel: 80, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'yuanyao', next: 'bianhai',
      diff: 2.5, bossAt: 120,
      enemies: ['guiwu', 'guixiu', 'ghoul'],
      elites: ['阴雾鬼将', '六道随从'],
      mats: ['m_yanghun', 'm_xueyu', 'm_lingmo', 'm_fuzhi'],
      boss: { kind: 'mo', name: '六道传人', hp: 12000, spd: 62, dmg: 44, r: 20, spr: 'liudao', scale: 5.2 },
      reward: { stones: 2200, pets: ['p_tihun'], mats: [['m_yanghun', 2], ['m_xueyu', 3]] },
      outro: 'yinming_out',
      clearTitle: '自阴冥之地出',
      clearDesc: '法力是空的，人是活的。那只小兽跟了一路，从鬼雾里也没跑。'
    },
    {
      id: 'bianhai', name: '无边海', pos: '天南外海·无边海', arc: 'F',
      type: 'story', tag: '剧情',
      desc: '鬼雾散尽，眼前是一望无际的黑水。往西走，就是天南。',
      startLevel: 80, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'yinming', next: 'luoyun',
      reward: { stones: 600, mats: [['m_yaodan', 3]] },
      clearTitle: '天南在望',
      clearDesc: '海风是咸的，和越国的风一个味道。走了这么多年，绕了一大圈又回来了。'
    },
    {
      id: 'luoyun', name: '落云宗', pos: '天南·云梦山', arc: 'F',
      type: 'story', tag: '剧情',
      desc: '云梦山灵气圣脉，百巧院以炼器闻名，落云宗占东峰。他压着修为，以炼气弟子的身份混进去，只求一处灵脉结婴。',
      startLevel: 80, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'bianhai', next: 'shixiao',
      reward: { stones: 800, mats: [['m_yusui', 4], ['m_lingmo', 4]] },
      clearTitle: '入落云宗',
      clearDesc: '分到天泉峰，做了外事弟子。师门只当他是炼气期的散修，学了些杂学，没人多问。'
    },
    {
      id: 'luoyunyaoyuan', side: true, sorder: 12, sideOf: 'luoyun', arc: 'F',
      name: '天泉峰·药园', pos: '落云宗·天泉峰 半山 无名小石山',
      type: 'story', tag: '支线',
      desc: '慕沛灵带他到的那片药园：百余丈，三间茅屋，园后一座无名小石山。看管药园的差事接下了，往后的时日便是自己的。',
      startLevel: 76, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: null, next: null,
      // 原著第 604 章：韩立在药园后小石山用飞剑劈出石室、布隐匿阵与拘灵阵 —— 通关即成本命洞府
      cave: 'luoyun',
      reward: { stones: 300, mats: [['m_lingmo', 2]] },
      clearTitle: '洞府初成',
      clearDesc: '石室里还落着新凿的石粉。药园四周的浓雾重新合上，从外头看，这座小石山再寻常不过。'
    },
    {
      id: 'shixiao', name: '禁地·尸魈', pos: '落云宗·云梦山 药园左近 禁地', arc: 'F',
      type: 'combat', tag: '战斗',
      desc: '药园左近一处禁地，青金石砌就的石室。那只雪云狐一路把他引到这里——石台上锁着一头被金符与银链镇住的尸魈。',
      startLevel: 80, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'luoyun', next: 'yinyue',
      diff: 2.45, bossAt: 110,
      enemies: ['shixiao', 'ghoul', 'guiwu'],
      elites: ['百年尸魈'],
      mats: ['m_shihui', 'm_xueyu', 'm_yusui'],
      // 原著第 612-613 章：尸魈被金符封印在青金石石室，幻化黑衣少妇诱人开盒；韩立以金符/真火制住，取走玉盒(精魂)与灵眼之玉
      boss: { kind: 'blood', name: '尸魈', hp: 11000, spd: 56, dmg: 42, r: 20, spr: 'ghoul', scale: 5.0 },
      reward: { stones: 1400, mats: [['m_shihui', 4], ['m_yusui', 3]] },
      clearTitle: '禁地已出',
      clearDesc: '金符的符文落尽，绿烟散去。他没打算恋战——玉盒与灵眼之玉到手，土遁而出。'
    },
    {
      // 原著第 615-616 章《银月狼族》《主仆与器灵》：白狐器灵现形、自取名「银月」、与韩立定主仆之约，
      // 都发生在第 618 章《试剑大会》之前。此前把银月认主排在试剑之后，时序反了。
      id: 'yinyue', name: '银月认主', pos: '天南·云梦山 洞府', arc: 'F',
      type: 'story', tag: '剧情',
      desc: '玉如意里的器灵，借那只四瞳灵狐的身子现了形。她给自己取名——银月。',
      startLevel: 81, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'shixiao', next: 'sanjian',
      reward: { stones: 400, pets: ['p_yinyue'], mats: [['m_yanghun', 1]] },
      clearTitle: '银月相随',
      clearDesc: '她说自己记不清从前的事，只记得是银月狼族的一员。银月这个名字，是她自己取的。'
    },
    {
      id: 'sanjian', name: '三派试剑', pos: '天南·云梦山 剑坪', arc: 'F',
      type: 'combat', tag: '战斗',
      desc: '云梦山三派——落云宗、古剑门、百巧院——为新进弟子办的试剑大会，实为瓜分灵眼之树醇液。他不动声色，只想进前十，取那洗目的明清灵水。',
      startLevel: 81, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'yinyue', next: 'jieying',
      diff: 2.5, bossAt: 100,
      enemies: ['zhengdao', 'moxiu2', 'assassin'],
      elites: ['古剑门剑修', '百巧院弟子'],
      mats: ['m_yusui', 'm_xuantie', 'm_lingmo'],
      // 原著第 618-620 章：试剑大会由落云宗/古剑门/百巧院三派新进弟子参加，古剑门剑修历来夺冠；韩立只求进前十，取明清灵水
      boss: { kind: 'mo', name: '古剑门·领剑弟子', hp: 11500, spd: 64, dmg: 44, r: 19, spr: 'neimen', scale: 5.0 },
      reward: { stones: 1600, mats: [['m_yusui', 3], ['m_xuantie', 3]] },
      clearTitle: '试剑已毕',
      clearDesc: '他收着剑，停在第十。古剑门照旧夺冠，明清灵水的份例，却有一份落进他手里。'
    },
    {
      id: 'jieying', name: '云梦山·结婴', pos: '天南·云梦山 洞府', arc: 'F',
      type: 'story', tag: '剧情',
      desc: '灵脉、丹药、心境，三样都齐了。这一关过了，天南就再没人能随手捏死他。',
      startLevel: 81, endLevel: 82, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 4 },
      unlock: 'sanjian', next: 'jiaoyihui',
      reward: { stones: 1200, mats: [['m_yusui', 5], ['m_yanghun', 2]] },
      clearTitle: '元婴已成',
      clearDesc: '二百一十七岁，元婴成型。丹田里那个小小的人睁开眼，和他对视了一瞬。',
      clearTitleLock: '石门未落',
      clearDescLock: '九曲灵参丹、定灵丹、补天丹，三样没齐。碎丹成婴，少一样都不成 —— 闭关的事，往后推。',
      clearTitleFail: '元婴未成',
      clearDescFail: '金丹碎了，婴却没坐起来，神识还受了损。云梦山的雾重新合上，还得再坐几年。'
    },
    {
      id: 'jiaoyihui', name: '天南交易会', pos: '天南·阗天城', arc: 'F',
      type: 'market', tag: '坊市',
      desc: '天南各派三年一次的交易日。元婴修士有元婴修士的场子。',
      startLevel: 82, startSkills: { sword: 6, fire: 4, orb: 5, nova: 4, frost: 5 },
      unlock: 'jieying', next: 'cangkun',
      reward: { stones: 0 },
      clearTitle: '交易会一游',
      clearDesc: '庚精、赤精芝、上古傀儡术。天南的东西，比乱星海讲究。'
    },
    {
      id: 'cangkun', name: '苍坤上人洞府', pos: '天南·大草原 苍坤洞府', arc: 'F',
      type: 'combat', tag: '战斗',
      desc: '南陇侯邀他探一处上古洞府。破禁的活他来干，分东西的时候再看人心。',
      startLevel: 84, startSkills: { sword: 6, fire: 5, orb: 5, nova: 4, frost: 5 },
      unlock: 'jiaoyihui', next: 'yanyue',
      diff: 2.6, bossAt: 120,
      enemies: ['kui2', 'dajinxiu', 'ghoul'],
      elites: ['守洞傀儡', '灵傀'],
      mats: ['m_gengjing', 'm_yusui', 'm_xuantie', 'm_gangyin'],
      boss: { kind: 'mo', name: '禁制灵傀', hp: 14000, spd: 58, dmg: 48, r: 20, spr: 'guixiu', scale: 5.2 },
      reward: { stones: 2400, mats: [['m_gengjing', 2], ['m_gangyin', 1]] },
      clearTitle: '洞府已破',
      clearDesc: '南陇侯分了他一半，心里不服，脸上不显。这一趟的账，往后还要算。'
    },
    {
      id: 'yanyue', name: '掩月宗', pos: '天南·掩月宗 山门', arc: 'F',
      type: 'combat', tag: '战斗',
      desc: '南宫婉被逼嫁给化意门长老。他化形入山，只带了一柄剑。',
      startLevel: 86, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'cangkun', next: 'huanglong',
      diff: 2.7, bossAt: 120, intro: 'yanyue', outro: 'yanyue_out',
      enemies: ['zhengdao', 'moxiu2', 'assassin'],
      elites: ['掩月宗执事', '化意门护卫'],
      mats: ['m_yusui', 'm_xuantie', 'm_hanhuo'],
      boss: { kind: 'mo', name: '掩月宗大长老', hp: 16000, spd: 60, dmg: 52, r: 21, spr: 'yanyue', scale: 5.4 },
      reward: { stones: 3000, items: ['w_xuemo', 'a_xuemo', 't_yanghuan'], mats: [['m_yusui', 4]] },
      clearTitle: '人已带走',
      clearDesc: '血魔剑、阳环，连人一起带下山。掩月宗的账，往后慢慢算。'
    },
    {
      id: 'huanglong', name: '黄龙山大战', pos: '天南·黄龙山', arc: 'F',
      type: 'chase', tag: '追击',
      desc: '魔道六宗的仲神师亲至。这一仗打不得——他要做的，是活着退下去。',
      startLevel: 88, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'yanyue', next: 'bianjie',
      diff: 2.8, escapeAt: 95,
      enemies: ['moxiu2', 'gui2', 'fashi', 'moxiu', 'guiling'],
      elites: ['魔道长老', '仲神师随从'],
      mats: ['m_xueyu', 'm_hantie', 'm_yusui', 'm_lingmo'],
      // 原著（五卷 729–735 章）：慕兰三大神师之一仲神师亲至，带两个元婴化身追杀。
      // 逃亡图不设主 Boss（撑到 escapeAt 脱身），追兵做成定时现身的强敌，打不打得过
      // 都不影响脱身 —— 但想全身而退，得先扛住这一波。
      chaseBoss: [
        { at: 42, kind: 'mo', name: '仲神师·化身甲', spr: 'fashi', scale: 4.0, hpMul: 0.8, dmgMul: 0.9 },
        { at: 70, kind: 'mo', name: '仲神师·化身乙', spr: 'fashi', scale: 4.0, hpMul: 0.8, dmgMul: 0.9 }
      ],
      reward: { stones: 2600, mats: [['m_xueyu', 4], ['m_hantie', 3]] },
      outro: 'huanglong_out',
      clearTitle: '全身而退',
      clearDesc: '从仲神师手里退下来，天南就传开了。有人说是运气，有人说是本事。'
    }
  );
})();

// ============================================================================
// 第五卷 · 剧情与场景
// ============================================================================
(function () {
  Object.assign(window.MAP_SCENERY, {
    yinming:   { bg: { base: '#252c28', a: '#2d3531', b: '#1c221f' }, decor: [['rock', 0.34], ['tuft', 0.06]] },
    bianhai:   { bg: { base: '#141d26', a: '#1a2632', b: '#0d151c' }, decor: [['rock', 0.24], ['tuft', 0.04]] },
    luoyun:    { bg: { base: '#28362f', a: '#314238', b: '#1f2a24' }, decor: [['tree', 0.20], ['rock', 0.20], ['tuft', 0.14]] },
    luoyunyaoyuan: { bg: { base: '#2f4a35', a: '#37573d', b: '#263c2b' }, decor: [['tuft', 0.34], ['tree', 0.18], ['rock', 0.12]] },
    shixiao:   { bg: { base: '#2f2a26', a: '#3a332e', b: '#241f1c' }, decor: [['rock', 0.40], ['tuft', 0.05]] },
    sanjian:   { bg: { base: '#343a40', a: '#3d444b', b: '#282d33' }, decor: [['rock', 0.36], ['tuft', 0.05]] },
    yinyue:    { bg: { base: '#242a3a', a: '#2c3446', b: '#1a1f2c' }, decor: [['rock', 0.26], ['tuft', 0.06]] },
    jieying:   { bg: { base: '#3a3226', a: '#463c2d', b: '#2c261c' }, decor: [['rock', 0.28], ['tuft', 0.05]] },
    jiaoyihui: { bg: { base: '#3d352b', a: '#484032', b: '#2e281f' }, decor: [['rock', 0.22], ['tuft', 0.10]] },
    cangkun:   { bg: { base: '#3a3024', a: '#463a2b', b: '#2c241a' }, decor: [['rock', 0.40], ['tuft', 0.05]] },
    yanyue:    { bg: { base: '#2a2f3a', a: '#333a46', b: '#1e222b' }, decor: [['tree', 0.14], ['rock', 0.28], ['tuft', 0.08]] },
    huanglong: { bg: { base: '#33231f', a: '#3f2b26', b: '#261a17' }, decor: [['rock', 0.38], ['tuft', 0.04]] }
  });

  Object.assign(window.MAP_STORIES, {
    yinming_out: [
      ['旁白', '鬼雾散了。喘过气来的第一件事，是摸丹田——空的。'],
      ['韩立', '（百年一遇的绝灵之气。法力被抽干，一丝也不剩。）'],
      ['旁白', '紫灵和元瑶从雾里跌出来，一个比一个狼狈。三人谁也没说话。'],
      ['韩立', '（六道传人的尸身还热着。鬼雾里能活着出来，靠的是元瑶那枚鸣魂珠。）'],
      ['旁白', '元瑶把一只巴掌大的小兽和一枚珠子塞给他，转身没再看。'],
      ['韩立', '（啼魂兽。元瑶相谢的东西，先养着。）']
    ],
    bianhai: [
      ['旁白', '风暴把三人送出了鬼雾，落在无边海上。水的颜色不对，是一整片的黑。'],
      ['元瑶', '这水……一直流到天南。'],
      ['韩立', '（天南。绕了这么一大圈，从越国到乱星海，又要回去了。）'],
      ['旁白', '他站在水面上，任海风把衣裳吹得贴在身上。'],
      ['韩立', '（修为没掉，只是法力散了。回去，重新攒。）'],
      ['韩立', '（越国那些年的事，也该收个尾了。）']
    ],
    luoyun: [
      ['旁白', '天南·云梦山，灵气圣脉。古剑门、落云宗、百巧院三家共占此山；百巧院以炼器闻名，落云宗占东峰。'],
      ['旁白', '他压着修为，敛息诀把一身气息掩得干净，以炼气期弟子的身份来报名——图的不是名分，是这里的灵脉。'],
      ['旁白', '肩上贴了问心符。苗师兄问了十个问题，三句虚言便要打回。'],
      ['韩立', '（问心符也问不出真话。他答的那些，本就是连自己都不全信的话。）'],
      ['旁白', '掌门魏一鸣分派弟子。他与一个络腮胡大汉，被分去了天泉峰，做外事弟子。'],
      ['旁白', '天泉峰的师祖把他交给了五师姐慕沛灵——一个筑基中期、冷着脸的女子。'],
      ['慕沛灵', '看管药园，还是跟我学炼丹？药园每年交定量的药材，余下的时日，随你。'],
      ['韩立', '（看管药园。药材寻常，无人来扰，正好一心修炼。）'],
      ['旁白', '百余丈的药园，三间茅屋，园后一座没有名字的小石山。']
    ],
    luoyunyaoyuan: [
      ['旁白', '药园后那座小石山，没有名字。'],
      ['韩立', '（药园的差事接了。地方虽小，胜在清静。要结婴，总得有个谁也瞧不见的去处。）'],
      ['旁白', '他放出十几口飞剑。剑光绕着石山一转，石屑如雪；数个时辰，一座洞府自石腹里开出来。'],
      ['韩立', '（石室几间，虫室、灵兽室各一。布上隐匿阵，再叠一层拘灵阵。）'],
      ['旁白', '药园四周的浓雾重新合上。从外头看，这座小石山再寻常不过。'],
      ['韩立', '（往后这里，就是我的洞府了。）']
    ],
    shixiao: [
      ['旁白', '药园左近一处禁地，青金石砌的石室。那只雪云狐一路把他引到这里。'],
      ['旁白', '石台上锁着个人形的东西，浑身绿毛，被一道金符与银链死死镇着。'],
      ['尸魈', '道友……替我把那玉盒打开，可好？'],
      ['韩立', '（尸魈。典籍里说它半人半尸，最会幻化诱人。那玉盒里锁的，是它的精魂。）'],
      ['旁白', '金符的符文落下去，绿烟滚滚。他没打算炼化——玉盒与灵眼之玉到手，土遁而出。']
    ],
    sanjian: [
      ['旁白', '云梦山三派试剑大会，剑坪上站了三百多人——落云宗、古剑门、百巧院的新进弟子。'],
      ['旁白', '王师兄说，这大会照着灵眼之树流醇液的日子办；夺魁的一派，独得一半醇液。'],
      ['韩立', '（定灵丹、明清灵水。他不显山露水，只消进前十就够了。）'],
      ['旁白', '古剑门是剑修，剑器犀利，同阶难敌——历来夺魁的都是他们。'],
      ['韩立', '（剑收三分，停在前十。这一场，不赢。）'],
      ['旁白', '三剑过后，剑坪上静得能听见风。他收剑退了一步，名次停在第十。']
    ],
    yinyue: [
      ['旁白', '那只雪云狐伏在洞府地上，忽然褪了白毛，化作一个拖着狐尾的少妇。'],
      ['银月', '别怕。我是你玉如意里的那道器灵——借了这只四瞳灵狐的身子，才现得了形。'],
      ['韩立', '（玉如意的器灵。她竟能以灵魂吞噬，夺舍妖狐。）'],
      ['韩立', '你叫什么名字？'],
      ['银月', '记不清了。只记得，是银月狼族的一员。'],
      ['旁白', '她扬了扬脸。名字，是她自己起的。'],
      ['韩立', '那就叫银月。'],
      ['银月', '……随你。']
    ],
    // 结婴：只演到「要成了」。成不成归破境判定，由 jieying_win / jieying_fail 说。
    jieying: [
      ['旁白', '云梦山洞府，石门落下。灵脉从脚底往上顶，一层一层撞在丹田上。'],
      ['韩立', '（二百一十七岁。炼气那段日子像是上辈子的事。）'],
      ['旁白', '一年，三年，七年。丹田里那团灵气越转越急，最后缩成一个点。'],
      ['韩立', '（碎丹成婴。九曲灵参丹增望，定灵丹安魂，补天丹稳根 —— 三样缺一，这一步都走不成。）'],
      ['韩立', '（要成了。）']
    ],
    // 元婴门三样没齐：不能演「元婴」。原著里碎丹时神识一散就是爆体，他比谁都清楚。
    jieying_lock: [
      ['旁白', '云梦山洞府。石门落下之前，他把三样东西摆在了石台上：九曲灵参丹、定灵丹、补天丹。'],
      ['韩立', '（碎丹成婴，少一样都成不了。）'],
      ['韩立', '（定灵丹是安魂的。少了它，碎丹那一刻神识溃散，便是爆体而亡。）'],
      ['韩立', '（补天丹只有虚天殿那一枚，提纯灵根、稳固元婴。这三样不齐，石门不能落。）'],
      ['旁白', '他把石台上的东西一样样收回去。闭关的事，往后推。']
    ],
    jieying_win: [
      ['旁白', '那一点炸开的时候，一个巴掌大的小人从里面坐了起来，睁眼看他。'],
      ['韩立', '（元婴。）'],
      ['韩立', '（从今日起，天南再没人能随手捏死我。）']
    ],
    jieying_fail: [
      ['旁白', '碎丹那一瞬，神识像被人从里头撕开。他死死守住灵台，把崩散的丹气一点点拢回来。'],
      ['韩立', '（差着一线。再散半分，人就没了。）'],
      ['旁白', '石门开了一条缝。云梦山的雾涌进来，丹田里那个小小的人影，终究没能坐起来。']
    ],
    // ── 掩月宗（第五卷 ch711 / 714 / 715 / 717 / 718 / 720）──
    // 旧版三处偏差已纠：①「化形混进去」→ 原著是**掐诀显出真容**（进门时只是易容）；
    // ②删掉「后山禁地坐在冰上」——原著是在洞府大厅里抚剑入匣；
    // ③删掉「先破他的阵」——大长老是**师姐**（冰冷女子），不是「他」，且戏是设伏擒人不是破阵硬闯。
    // intro 收在「先断了她催动令牌的工夫」（ch717 末尾），接 boss 战；
    // 血魔剑 / 凝光宝镜 / 轮回神光 / 紫铖兜 / 困心术令牌 / 乌黑指环全留 yanyue_out（ch718~720）。
    yanyue: [
      ['旁白', '玲珑山在北凉国最西边。六派退回九国盟之后，掩月宗把新山门修在了这里。'],
      ['旁白', '山门沿着灵脉一层层砌上去，楼阁殿堂、禁制大阵，围着这座灵山铺开。'],
      ['韩立', '（三个月后的庆典。魏离辰。掩月宗上下，都当这是一桩好买卖。）'],
      ['旁白', '他换了张脸，从侧门进去。引路的是个黄衫女修，一路没回头看他。'],
      ['玉儿', '师祖在厅里。她说，只许你一个人进去。'],
      ['韩立', '（她知道我要来。）'],
      ['旁白', '厅外的青石阶一层层往上。阶尽头那道山门收得很窄，门楣上两个字被日光压得发白。'],
      ['旁白', '大厅里没有别人。白衣女子正把一柄银剑放回木匣，指尖在剑身上停了一下。'],
      ['南宫婉', '玉儿，你先下去。我要单独和此人谈谈。'],
      ['旁白', '黄衫女修退了出去。厅门合上，四下静得能听见青石地面上的脚步声。'],
      ['旁白', '他盯着那张脸看了很久。然后两手一掐诀，体内一阵爆响，身形长了数寸，面上青光一晃。'],
      ['南宫婉', '真的是你。韩立。'],
      ['韩立', '你……你知道我会来。'],
      ['南宫婉', '你呀。叫我婉儿就行了。'],
      ['韩立', '婉儿。'],
      ['南宫婉', '我有什么好看的。难道比你那位新收的侍妾还耐看？'],
      ['韩立', '侍妾。这你也知道。'],
      ['南宫婉', '落云宗的新进长老，二百多年就结婴的修士。我怎会不知道。'],
      ['韩立', '（唐师侄的传音符。她从那时候起就全知道了。）'],
      ['南宫婉', '好了。我并不是对你收侍妾有埋怨。我自己不也要嫁人了吗。'],
      ['韩立', '这到底怎么回事。难道你真打算嫁给那人。'],
      ['南宫婉', '在回答之前，婉儿想问一句。你这次来，是要阻止我嫁人，还是只想看看我就走。'],
      ['韩立', '当然是带你走。我要你做我韩立的妻子。不管谁要横刀夺爱，都先问过我同不同意。'],
      ['南宫婉', '你想得倒美。我什么时候答应要嫁给你了。'],
      ['旁白', '她脸上红了一下，别过头去。片刻之后，神情才正回来。'],
      ['南宫婉', '你知道吗。当年在血色试炼的禁地里，我失身给你之后，第一个念头，是把你斩成无数截。'],
      ['韩立', '……这么说，我当年还真差点一命呜呼。'],
      ['南宫婉', '要不是我鬼使神差心软，放过了你，你以为一位结丹修士的便宜，是这么好占的？'],
      ['南宫婉', '后来我回到宗内。无论修炼还是打坐，总也摆脱不掉你的影子。出现得越来越清楚，越来越频繁。'],
      ['南宫婉', '那时我才知道，你成了我命中的魔障。不设法摆脱，修为终生都难再精进。'],
      ['南宫婉', '消除魔障只有两条路。一是嫁给你。二是你从这世上消失。'],
      ['韩立', '（所以那时候，她对我动过杀心。）'],
      ['南宫婉', '后来魔道六宗来犯。我在七派营地又见到你，你已是筑基修士。刚下的决心，又动摇了。'],
      ['南宫婉', '再往后灵兽山背叛，七派大败。我从黄枫谷一位好友那里，隐隐知道了令狐老祖的撤离计划。'],
      ['南宫婉', '我不知为何，心里只剩一个念头，回去救你。等我赶到，战斗已经结束。'],
      ['南宫婉', '这世上并没有南宫屏。那是我易容改扮的。我不是不想以真面目见你，只是……'],
      ['韩立', '（她特意回来救我。还取走了我大半修为。）'],
      ['南宫婉', '我提过要你跟我回掩月宗。你只要点一下头，我就会显出真容，助你结丹，然后嫁给你。'],
      ['南宫婉', '谁成想，你硬是只要了点灵石就算了。'],
      ['韩立', '（……原来那一趟，我错过了这个。）'],
      ['南宫婉', '后来我回到掩月宗。等本宗在北凉国站稳脚，又潜入越国找过你一次。'],
      ['南宫婉', '得到的消息很糟。只知道你被鬼灵门追杀过一次，具体的情形却无从得知。'],
      ['南宫婉', '再后来我被魔道的人发现，不得不退回九国盟。之后就一直没你的消息。'],
      ['南宫婉', '我以为你陨落了。有关你的心魔，也渐渐消褪。再往后侥幸结婴，成了掩月宗长老。'],
      ['韩立', '（她说得平静。这些年，她一个人走过来的。）'],
      ['韩立', '那魏离辰是怎么回事。'],
      ['南宫婉', '数年前外出游历，无意中遇见的。此人表面风度翩翩，背地里一肚子男盗女娼。'],
      ['南宫婉', '听说光女弟子就有七八名，还偷偷修炼过采阴补阳之术。第一次求婚，我一口就回绝了。'],
      ['韩立', '回绝了？那现在怎会变成这样。'],
      ['南宫婉', '你知不知道天南三大修士。'],
      ['韩立', '正魔和九国盟各有一个元婴后期。我们九国盟，是一对精通联手术的元婴中期夫妇。'],
      ['南宫婉', '魏离辰的亲叔祖，就是三大修士里的魏无涯。'],
      ['韩立', '（九国盟太上长老。毒道功法，举手之间取人性命于无形。）'],
      ['南宫婉', '现在掩月宗的大长老，不是以前那位了，换上了我昔日的一位师姐。'],
      ['南宫婉', '这位师姐修为不低，利心却重。我们平常就多有不和。'],
      ['南宫婉', '我一连数次拒了魏离辰。不知他用了什么法子，竟请动了魏无涯，找上我这位师姐。'],
      ['南宫婉', '半年后，在我素女轮回功法的轮回期内，她突然出手制住了我，逼我嫁给魏离辰。'],
      ['韩立', '用这种手段对付同门的元婴修士。她脑子没坏吧。'],
      ['南宫婉', '魏无涯提的条件，确实很难让她拒绝。只要掩月宗答应这门亲事，就允许掩月宗甚至六派跳出北凉国发展。'],
      ['南宫婉', '魏离辰还愿意娶我之后，脱离化意门，加入掩月宗来。一箭双雕。难怪她不惜一切手段。'],
      ['南宫婉', '她不管我答不答应，先放出了我同意双修的消息，还要办庆典。想生米做成熟饭。'],
      ['韩立', '（原来她从来没答应过。）'],
      ['南宫婉', '我虽然被软禁在洞府里，但知道此事的只有几个高层。普通弟子并不知情。'],
      ['南宫婉', '为了怕我逃，他们在我身上下了好几种禁制。那些普通禁制，困不住我。'],
      ['南宫婉', '唯有师姐亲手下的困心术，不太好破解。她准备在大典上用，万一我不肯答应，就用此术操纵我。'],
      ['南宫婉', '这禁制的关键，在一块令牌上。不毁掉那令牌，我只要在百里之内，就不得不受她控制。'],
      ['韩立', '困心术。除了毁掉令牌，没有别的解法。'],
      ['南宫婉', '我原想临近大典前几天，趁他们最松懈时恢复法力，远远逃掉。现在你来了，这事就交给你了。'],
      ['韩立', '不就是一块令牌。它在你师姐手上吧。我去取来。'],
      ['南宫婉', '我只是试试你的心意。师姐已是元婴中期，不是我们初期修士可比的。我们还是偷偷溜走。'],
      ['韩立', '试试看再说。有我在，即使你身上带着禁制，我也能带你冲出去。'],
      ['南宫婉', '那好。你不用主动去找她。落云殿禁制重重，我把她引到这里来，借洞府的禁制擒下她。'],
      ['韩立', '这方法更稳妥。不过你这洞府的禁制还能用吗。我进来就发现，好像残缺不全。'],
      ['南宫婉', '表面几处被她毁了。但我还有一道隐秘禁制，没被她发现。'],
      ['韩立', '我身上带了几套布阵器具。设下之后，也能牵制一二。'],
      ['南宫婉', '先给我小半日，让我破掉身上其它禁制，恢复法力。你先布阵。'],
      ['旁白', '韩立在大厅四周游走，阵旗阵盘不停飞射而出。五颜六色的光一闪，全钻进了厅堂各处。'],
      ['旁白', '他袖袍一甩，一道白光落地，化出一只白狐。又祭出灵兽袋，大片三色飞虫飞上屋顶，气息全无。'],
      ['银月', '主人，你唤我出来，就不怕南宫女主人吃醋。'],
      ['韩立', '你一个器灵，吃什么醋。这一次对付的是元婴中期，不能让她跑掉。'],
      ['旁白', '半日之后，厅外传来脚步声。厅门被人从外面推开，一名面色冰冷的女子走了进来。'],
      ['旁白', '引路的黄衫女修跟在她身后。走到厅中，少女忽然抬首，诡异一笑，身形一矮，没入青石地下。'],
      ['大长老', '南宫师妹。这人和刚才假冒玉儿的女子，是谁。'],
      ['旁白', '她单手往腰间一摸，一块红色令牌出现在手中。'],
      ['韩立', '禁制令牌。'],
      ['大长老', '这是我们掩月宗门内之事。道友及早收手，否则就要同时面对六派追杀。'],
      ['南宫婉', '师姐何必危言耸听。你以为我会给你发动令牌的时间吗。'],
      ['旁白', '一柄数丈长的青色巨剑从门外呼啸飞来，迎头一斩。女子十指连弹，十道寒芒迎上。'],
      ['旁白', '巨剑散成数十口飞剑，上下盘旋。剑阵中间，现出一个人来。'],
      ['韩立', '（令牌在她手上。先断了她催动令牌的工夫。）']
    ],
    yanyue_out: [
      ['旁白', '大长老倒在阵眼上。元婴被那轮红月锁住，逃不出来。'],
      ['旁白', '黑白双剑化出阴阳光罩，银钟的音波落进去，像泥牛入海。'],
      ['旁白', '南宫婉的朱雀环炸成一团火，火里却射出一道碗口粗的五色光柱，把满厅光霞一扫而空。'],
      ['韩立', '（凝光宝镜。）'],
      ['旁白', '她要往厅顶遁走。顶上忽然嗡的一声，三色飞虫聚成一面巨盾，把路堵死。'],
      ['旁白', '南宫婉甩出一面红色小旗，旗化红烟钻入地下。整间大厅红光一闪，墙壁、屋顶、青石地面同时浮起一层光幕。'],
      ['旁白', '黄光撞上光幕，被红光团团裹住。她弹出一道白色剑芒，破开禁制，钻进厅顶。'],
      ['旁白', '紫光一闪。一张紫网罩下，把她从厅顶硬拽了回来。'],
      ['银月', '收。'],
      ['旁白', '紫网收紧。她周身灵光暴涨，目中泛起血色。'],
      ['南宫婉', '不要害她性命。交给我就行了。'],
      ['旁白', '一轮赤红圆月从下往上跃出，把女子罩在其中。红晕一圈圈荡开，满厅都是迷离的月影。'],
      ['韩立', '（轮回神光。怪不得她这么忌惮。）'],
      ['旁白', '一盏茶后，红月溃散成星光。女子昏迷不醒，脸上还挂着一丝诡异的笑。'],
      ['南宫婉', '被轮回神光困住的人，元婴也逃不出去。她的神智，暂时迷失了。'],
      ['韩立', '若不是要留她一命，何必这么麻烦。'],
      ['南宫婉', '灭杀大长老，掩月宗就散了。当年那位大长老，对我有恩。'],
      ['旁白', '她从师姐身上摸出储物袋，袋口朝下一抖，一大堆东西落在地上。'],
      ['旁白', '困心术的令牌，一下就被翻了出来。'],
      ['旁白', '韩立伸手一招，一样东西飞进掌心。是一枚乌黑无光的小指环。'],
      ['南宫婉', '你拿此物做什么。看起来只是件普通法器。'],
      ['旁白', '韩立从腰间取出一只玉盒，盒盖打开，里面放着一枚一模一样的乌黑指环。'],
      ['韩立', '（两枚一样。另一枚，是从哪里来的……）'],
      ['旁白', '他把两枚指环一同收进玉盒，没有再说话。'],
      ['南宫婉', '走吧。下山。'],
      ['旁白', '两人下山的时候，天已经亮了。掩月宗的钟声，响了十七下。']
    ],
    huanglong_out: [
      ['旁白', '仲神师没有追。他站在黄龙山顶，看着那道遁光一路往南。'],
      ['韩立', '（元婴初期，从一个化神修士手里退下来。）'],
      ['韩立', '（不是打赢了，是活下来了。这就够了。）'],
      ['旁白', '这一战之后，天南的宗门再提起落云宗，语气都不一样了。'],
      ['韩立', '（名声这东西，能挡不少麻烦，也能招不少。）']
    ]
  });
})();

// ============================================================================
// 第六卷 · 通天灵宝（元婴中后期）
// ============================================================================
(function () {
  window.MAPS.push(
    {
      id: 'bianjie', name: '慕兰边界大战', pos: '天南·慕兰草原 边界', arc: 'G',
      type: 'boss', tag: '剧情战',
      desc: '慕兰下战书，十场生死赌战同时开。天南各派押上俘虏与庚精，在边界立阵。',
      startLevel: 88, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'huanglong', next: 'yinluo',
      diff: 2.85, bossAt: 0, intro: 'bianjie', outro: 'bianjie_out',
      enemies: ['fashi', 'moxiu2', 'gui2'],
      elites: ['慕兰法士首领', '血罗罩阵眼'],
      mats: ['m_yusui', 'm_xuantie', 'm_gengjing', 'm_hanhuo'],
      boss: { kind: 'blood', name: '陆夫人', hp: 18000, spd: 60, dmg: 56, r: 21, spr: 'lufuren', scale: 5.4 },
      reward: { stones: 3600, mats: [['m_gengjing', 2], ['m_hanhuo', 1]] },
      clearTitle: '元明灯已夺',
      clearDesc: '陆夫人死在辟邪神雷下，元明灯到手。突兀人却已断了慕兰后路。'
    },
    {
      id: 'yinluo', name: '阴罗宗四长老', pos: '天南·落云宗 外山', arc: 'G',
      type: 'boss', tag: '剧情战',
      desc: '南宫婉被封魂咒，自封于冰中。下咒的人留了战书，等他赴约。',
      startLevel: 90, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'bianjie', next: 'jixi',
      diff: 2.9, bossAt: 0, intro: 'yinluo', outro: 'yinluo_out',
      enemies: ['gui2', 'moxiu2', 'dajinxiu'],
      elites: ['阴罗宗执事', '炼尸'],
      mats: ['m_xueyu', 'm_yanghun', 'm_gengjing'],
      boss: { kind: 'mo', name: '阴罗宗四长老', hp: 20000, spd: 62, dmg: 58, r: 21, spr: 'mo', scale: 4.7 },
      reward: { stones: 3800, items: ['t_guiluo', 't_yinluo'], mats: [['m_yanghun', 3]] },
      clearTitle: '咒未解，仇先了',
      clearDesc: '鬼罗幡、阴罗蟠都到手了。可封魂咒的解药在大晋，不在天南。'
    },
    {
      id: 'jixi', name: '极西之地', pos: '极西之地·千竹教故地', arc: 'G',
      type: 'story', tag: '剧情',
      desc: '为《大衍诀》的后三层，他一路往西。千竹教的废墟里，有个东西等了一万年。',
      startLevel: 90, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'yinluo', next: 'zhuimo',
      reward: { stones: 2000, items: ['dayan2'], pets: ['p_kui'], mats: [['m_gangyin', 2], ['m_gengjing', 2]] },
      clearTitle: '后三层已得',
      clearDesc: '大衍神君把最后一点神念用完了。傀儡立在墙角，从此只听一个人的话。'
    },
    {
      id: 'zhuimo', name: '坠魔谷', pos: '天南·坠魔谷', arc: 'G',
      type: 'combat', tag: '战斗',
      desc: '天南第一凶地。灵烛果长在内谷，可谷里压着的东西，不止一颗果子。',
      startLevel: 90, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'jixi', next: 'lingmiao',
      diff: 2.95, bossAt: 130, intro: 'zhuimo', outro: 'zhuimo_out',
      enemies: ['yaoshou2', 'gui2', 'shixiao', 'moxiu2'],
      elites: ['古魔分魂', '古魔'],
      mats: ['m_lingzhu', 'm_huodan', 'm_gangyin', 'm_gengjing'],
      boss: { kind: 'blood', name: '古魔主魂', hp: 24000, spd: 58, dmg: 62, r: 22, spr: 'mo', scale: 5.8 },
      // 原著（六卷 838–858 章「双魔会」）：古魔主魂带两个分魂同时现身，慕兰仲神师与
      // 一众元婴老怪围着打，原文说它「神通犹在上古修士之上」。分魂与主魂同场。
      coBoss: [
        { kind: 'blood', name: '古魔·分魂甲', spr: 'mo', scale: 4.2, hpMul: 0.78, dmgMul: 0.9 },
        { kind: 'blood', name: '古魔·分魂乙', spr: 'mo', scale: 4.2, hpMul: 0.78, dmgMul: 0.9 }
      ],
      reward: { stones: 4200, items: ['a_jiaolong'], mats: [['m_lingzhu', 1], ['m_huodan', 1], ['m_gangyin', 2]] },
      clearTitle: '灵烛果已摘',
      clearDesc: '果子摘到了，魔也放出来了。空间裂缝一开，人就被卷了进去。'
    },
    {
      id: 'lingmiao', name: '灵渺园', pos: '坠魔谷·灵渺园 芥子空间', arc: 'G',
      type: 'story', tag: '剧情',
      desc: '上古修士种灵草的园子，被空间裂缝封在里面。出不去，正好闭关。',
      startLevel: 90, endLevel: 92, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'zhuimo', next: 'mulan',
      reward: { stones: 2600, mats: [['m_lingzhu', 1], ['m_yusui', 6]] },
      clearTitle: '二十七年',
      clearDesc: '空间裂缝破开的那天，他已经元婴中期。外头的天南，等他去收场。'
    },
    {
      id: 'mulan', name: '天澜草原·重伤', pos: '天澜草原 苍鹭部左近', arc: 'G',
      type: 'chase', tag: '追击',
      desc: '往大晋去，要从天澜草原过。噬金虫在草原上露了相，突兀人的仙师一路追下来——这一仗赢不了。',
      startLevel: 94, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'lingmiao', next: 'dajin',
      diff: 3.0, escapeAt: 90,
      enemies: ['fashi', 'moxiu2', 'gui2', 'moxiu'],
      elites: ['突兀人仙师', '草原追兵'],
      mats: ['m_xueyu', 'm_hanhuo', 'm_yusui'],
      // 原著（六卷 880–884 章）：突兀人上阶仙师（元婴）一路追杀，呼大仙师趁隙偷袭重伤韩立。
      // 逃亡图不设主 Boss，追兵强敌定时现身；seal 的「修为封四成」仍由脱身结算给。
      chaseBoss: [
        { at: 38, kind: 'mo', name: '突兀人·上阶仙师', spr: 'fashi', scale: 4.2, hpMul: 0.85, dmgMul: 0.92 },
        { at: 66, kind: 'mo', name: '呼大仙师', spr: 'moxiu', scale: 4.4, hpMul: 0.9, dmgMul: 0.95 }
      ],
      reward: {
        stones: 1800, mats: [['m_xueyu', 3]],
        seal: { name: '五鬼锁魂', dmg: 0.45, hp: 0.45, note: '煞气封体，修为只剩四成' }
      },
      outro: 'mulan_out',
      clearTitle: '重伤脱身',
      clearDesc: '呼大仙师那一记偷袭落在背心，坠魔谷带出来的煞气跟着反噬。他把修为自己封了四成，混进苍鹭部，扮成一个炼气期的散修。'
    },
    {
      id: 'dajin', name: '大晋·佛宗', pos: '大晋·南疆 佛宗', arc: 'G',
      type: 'story', tag: '剧情', cave: 'foxin',
      desc: '大晋南疆，上古炫烨王巨墓旁的冯家故地。金刚舍利与明王诀镇得住煞气。',
      startLevel: 94, startSkills: { sword: 6, fire: 4, orb: 5, nova: 4, frost: 5 },
      unlock: 'mulan', next: 'kunwu',
      reward: { stones: 2400, unseal: true, mats: [['m_jingang', 1], ['m_yusui', 5]] },
      clearTitle: '煞气已镇',
      clearDesc: '五鬼锁魂解了。修为回来的时候，比封之前还厚了一分。'
    },
    {
      id: 'kunwu', name: '昆吾山', pos: '大晋·昆吾山', arc: 'G',
      type: 'boss', tag: '剧情战',
      desc: '大晋第一名山。叶家开了封印，三十八个元婴进去，出来的没几个。',
      startLevel: 96, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'dajin', next: 'zhenmo',
      diff: 3.1, bossAt: 0, intro: 'kunwu', outro: 'kunwu_out',
      enemies: ['kui2', 'dajinxiu', 'gui2'],
      elites: ['木魁', '阴罗宗长老'],
      mats: ['m_gangyin', 'm_gengjing', 'm_xuanbing', 'm_yanghun'],
      boss: { kind: 'mo', name: '阴罗宗大长老·乾老魔', hp: 30000, spd: 60, dmg: 70, r: 22, spr: 'qianlaomo', scale: 5.8 },
      extraBoss: [{ kind: 'beast', name: '银翅夜叉', hp: 27000, spd: 64, dmg: 78, r: 21, spr: 'yinchiyecha', scale: 5.4, summon: '' }],
      reward: { stones: 5000, items: ['t_wuzi'], mats: [['m_gangyin', 3], ['m_gengjing', 3]] },
      clearTitle: '乾老魔已灭',
      clearDesc: '五子同心魔认了新主。封魂咒的解术，也从他脑子里搜出来了。'
    },
    {
      id: 'zhenmo', name: '镇魔塔', pos: '昆吾山·镇魔塔 第九层', arc: 'G',
      type: 'boss', tag: '剧情战',
      desc: '塔底下压着元刹圣祖的分魂。银月站在塔前，第一次不肯往前走。',
      startLevel: 98, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'kunwu', next: 'xiaoji',
      diff: 3.15, bossAt: 0, intro: 'zhenmo', outro: 'zhenmo_out',
      enemies: ['gui2', 'kui2', 'dajinxiu'],
      elites: ['叶家元婴', '元刹魔像'],
      mats: ['m_gangyin', 'm_yanghun', 'm_xuanbing'],
      boss: { kind: 'blood', name: '元刹圣祖分魂', hp: 34000, spd: 62, dmg: 76, r: 23, spr: 'yuansha', scale: 6.2 },
      extraBoss: [{ kind: 'mo', name: '敖啸老祖', hp: 31000, spd: 60, dmg: 82, r: 21, spr: 'aoxiao', scale: 5.4, summon: '' }],
      reward: { stones: 6000, items: ['t_pojie'], mats: [['m_gangyin', 4], ['m_yanghun', 4]] },
      clearTitle: '塔已塌',
      clearDesc: '玲珑走了，逆星盘的光一闪就没了。破界符留在手里，沉甸甸的。'
    },
    {
      id: 'xiaoji', name: '小极宫', pos: '北夜·小极宫', arc: 'G',
      type: 'combat', tag: '战斗',
      desc: '北方冰原上的小极宫，和虚天殿是一脉。冰窟底下冻着万年玄冰。',
      startLevel: 100, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'zhenmo', next: 'xutian2',
      diff: 3.2, bossAt: 120, intro: 'xiaoji', outro: 'xiaoji_out',
      enemies: ['yaoshou2', 'kui2', 'dajinxiu'],
      // 硬度性格：傀儡最厚（慢、硬），妖兽居中，散修最薄。整图平均归一，不改整图难度。
      hulMap: { yaoshou2: 1.05, kui2: 1.30, dajinxiu: 0.85 },
      elites: ['妖族先锋', '小极宫弟子'],
      mats: ['m_xuanbing', 'm_hanhuo', 'm_gangyin', 'm_yusui'],
      boss: { kind: 'mo', name: '寒骊上人', hp: 32000, spd: 58, dmg: 72, r: 21, spr: 'hanlishang', scale: 5.6 },
      extraBoss: [{ kind: 'beast', name: '冰凤', hp: 30000, spd: 70, dmg: 80, r: 21, spr: 'bingfeng', scale: 5.4, summon: '' }],
      reward: { stones: 5200, pets: ['p_bingfeng'], mats: [['m_xuanbing', 3], ['m_hanhuo', 2]] },
      clearTitle: '冰凤照面',
      clearDesc: '小极宫塌了。冰凤破冰而起，只留下一句：节点前再会。'
    },
    {
      id: 'xutian2', name: '虚天殿·闭关', pos: '乱星海·虚天殿', arc: 'G',
      type: 'story', tag: '剧情',
      desc: '借小极宫的传送阵落到虚天殿。殿外三百年才浮一次，他索性在这里闭关。',
      startLevel: 102, endLevel: 104, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'xiaoji', next: 'xinggong',
      reward: { stones: 4000, items: ['a_tiancan'], mats: [['m_gangyin', 4]] },
      clearTitle: '三百年',
      clearDesc: '三百六十岁，元婴后期。天南那三位大修士，如今要算上他了。'
    }
  );
})();

// ============================================================================
// 第六卷 · 剧情与场景
// ============================================================================
(function () {
  Object.assign(window.MAP_SCENERY, {
    bianjie: { bg: { base: '#3a2c24', a: '#45342b', b: '#2c211b' }, decor: [['rock', 0.34], ['tuft', 0.08]] },
    yinluo:  { bg: { base: '#2b2429', a: '#352c32', b: '#201a1e' }, decor: [['rock', 0.36], ['tuft', 0.05]] },
    jixi:    { bg: { base: '#332c22', a: '#3e3529', b: '#26201a' }, decor: [['rock', 0.42], ['tuft', 0.04]] },
    zhuimo:  { bg: { base: '#2e1f1c', a: '#3a2723', b: '#221614' }, decor: [['rock', 0.44], ['tuft', 0.03]] },
    lingmiao:{ bg: { base: '#2c3a2a', a: '#354632', b: '#212c20' }, decor: [['tree', 0.22], ['tuft', 0.24], ['rock', 0.10]] },
    mulan:   { bg: { base: '#33342a', a: '#3d3f32', b: '#26271f' }, decor: [['tuft', 0.28], ['rock', 0.18]] },
    dajin:   { bg: { base: '#33322c', a: '#3d3c35', b: '#262520' }, decor: [['tree', 0.18], ['rock', 0.22], ['tuft', 0.10]] },
    kunwu:   { bg: { base: '#2a2a3a', a: '#333347', b: '#1e1e2b' }, decor: [['rock', 0.46], ['tuft', 0.03]] },
    zhenmo:  { bg: { base: '#231c26', a: '#2c2231', b: '#18131c' }, decor: [['rock', 0.40], ['tuft', 0.02]] },
    xiaoji:  { bg: { base: '#2a3540', a: '#334150', b: '#1e2731' }, decor: [['rock', 0.30], ['tuft', 0.03]] },
    xutian2: { bg: { base: '#2a2434', a: '#342c42', b: '#201b29' }, decor: [['rock', 0.32], ['tuft', 0.04]] }
  });

  Object.assign(window.MAP_STORIES, {
    bianjie: [
      ['旁白', '慕兰草原边界。天南各派的大营，沿着枯河两岸扎出去十几里。'],
      ['旁白', '七日前，慕兰的挑战书送到：十场生死赌战，同时开。'],
      ['韩立', '（十场。每一场都押上百余名俘虏，输一场就少一百个人。）'],
      ['韩立', '（至阳上人与魏无涯各出一块庚精，这场赌局才立得起来。）'],
      ['旁白', '至阳上人把战书按在案上，指节压着那行字。'],
      ['韩立', '（飞剑扣在袖里，先看那一层罩子。）'],
      ['旁白', '天南凑出十名元婴。庚精压在阵前，谁也不敢先退。'],
      ['韩立', '（钟声一响，十场同时开，谁也顾不上谁。）'],
      ['旁白', '次日晌午，天南钟声一响，十道惊虹从两侧同时掠出。'],
      ['旁白', '场子中央先起一层白罩，罩壁上有如无有地泛着光。'],
      ['韩立', '（白罩。先困人，不动手。）'],
      ['旁白', '阵中一名黑袍法士抬手，袖里飞出十几只储物袋。'],
      ['韩立', '（袋里是血尸。）'],
      ['旁白', '血尸在半空自爆，血沫糊上罩壁，白罩一寸寸染成血色。'],
      ['韩立', '（血罗罩。只困不伤，能把元婴困上半天。）'],
      ['旁白', '罩子合拢，十场赌战同时封死，罩里罩外只剩血色。'],
      ['旁白', '罩里禁制珠、飞剑、千重峰轮着上，血罗罩纹丝不动。'],
      ['韩立', '（紫罗天火也不行。）'],
      ['旁白', '他取出那枚青色灯焰炼过的雷珠，按在罩壁上。'],
      ['韩立', '（破不了罩，就先破它的眼。）'],
      ['旁白', '雷珠炸开，血罗罩裂出一道口子。'],
      ['韩立', '（罩破了，人才出得去。）'],
      ['旁白', '罩外天南的修士已经倒了两个，血水顺着草根往低处流。'],
      ['韩立', '（十场里，我这一场先破。）'],
      ['旁白', '罩破的同时，法士阵中走出一名绿衫女子，托起一盏青铜古灯；灯影一晃，九盏古灯排成品字。'],
      ['韩立', '（元明灯。慕兰族的传承之宝。）'],
      ['旁白', '九朵灯焰汇成一团青焰，一只青孔雀在火里浮现，方圆十里的火灵气往它身上灌。'],
      ['韩立', '（圣禽。乐上师把它召来了。）'],
      ['旁白', '阴罗宗的黑袍女子在阵后放出一队队铜甲炼尸，为首三具尸王已有结丹修为。'],
      ['韩立', '（陆夫人。阴罗宗宗主的伴侣。）'],
      ['旁白', '啼魂兽化出黑色巨猿，把满阵尸气尽数吸进肚里，铜甲尸成片坠下。'],
      ['韩立', '（先杀陆夫人，再动那盏灯。）']
    ],
    bianjie_out: [
      ['旁白', '陆夫人的肉身化成冰像，元婴在辟邪神雷里散尽。'],
      ['韩立', '（太真七修撑不住了。那九盏灯，得由我来动。）'],
      ['旁白', '傀儡人引开乐上师，一只黑红大手从雷光里探出，把元明灯的主灯一把捞走。'],
      ['韩立', '（灯一离手，九盏灯焰全灭。）'],
      ['旁白', '圣禽青孔雀的灵力飞快流失，被阴阳双魔一扑，炸成漫天青光。'],
      ['旁白', '阴罗宗宗主在云中怒吼，问是谁杀了他的夫人；同一刻，突兀人断了慕兰后路的急报到了。']
    ],
    yinluo: [
      ['旁白', '落云宗外山。一个黑袍老者站在石上，手里拿着一卷战书。'],
      ['阴罗宗四长老', '封魂咒是我下的。你若解得了，我这条命给你。'],
      ['韩立', '（南宫婉自封在冰里，一百年。这笔账，我等不到一百年。）'],
      ['韩立', '书我接了。'],
      ['旁白', '老者的黑袍鼓起来，鬼气从袖口往外涌。']
    ],
    yinluo_out: [
      ['旁白', '四长老倒在自己的鬼气里。鬼罗幡、阴罗蟠，一起落在地上。'],
      ['韩立', '（幡下养着鬼，蟠上缠着魂。阴罗宗的东西，一件比一件脏。）'],
      ['韩立', '（咒解不了。他只是下咒的人，解咒的法门在大晋。）'],
      ['旁白', '他回头看了一眼落云宗的方向。冰里的那个人，还要再等几年。'],
      ['韩立', '（大晋。）']
    ],
    jixi: [
      ['旁白', '极西之地。风里全是沙，走了三个月才看见千竹教的废墟。'],
      ['旁白', '一具通灵傀儡坐在殿中，眼睛的位置亮着两点幽光。'],
      ['大衍神君', '一个元婴小辈，敢闯到这里。'],
      ['韩立', '（大衍神君。《大衍诀》前四层在我身上，他一定看得出来。）'],
      ['大衍神君', '前四层。你练到第几层了？'],
      ['韩立', '第四层。'],
      ['大衍神君', '……你这身子骨，倒比我想的结实。'],
      ['旁白', '一具傀儡从殿后走出来，停在他面前，低下了头。'],
      ['大衍神君', '后三层给你。它也跟着你。'],
      ['韩立', '（一万年。他把最后一点神念，全填在这具傀儡里了。）']
    ],
    zhuimo: [
      ['旁白', '坠魔谷。血雾从谷口往外流，像一条活的河。'],
      ['韩立', '（灵烛果在内谷。南陇侯他们往另一边去了，说好半个时辰会合。）'],
      ['旁白', '半个时辰之后，谷里传来一声闷响。'],
      ['韩立', '（封印破了。）'],
      ['旁白', '血雾翻上来，一道人影在雾里成形，比他见过的任何东西都高。'],
      ['韩立', '（古魔主魂。这谷里压了上千年的，就是它。）'],
      ['韩立', '（这东西不是我这个境界能打的。可它挡在出去的路上。）']
    ],
    zhuimo_out: [
      ['旁白', '古魔主魂退了，可空间也被撕开了一道口子。'],
      ['韩立', '（吸力太大，退不开。）'],
      ['旁白', '白光一闪，人没了。谷口只剩一柄插在石缝里的剑。'],
      ['韩立', '（这是什么地方……灵草，一望无际的灵草。）'],
      ['韩立', '（出不去了。那就修。）']
    ],
    lingmiao: [
      ['旁白', '灵渺园。上古修士种灵草的园子，被空间裂缝封在这里不知多少年。'],
      ['韩立', '（灵气比外头浓三倍。这地方，是关人的牢，也是最好的洞府。）'],
      ['旁白', '他盘膝坐下。第一年，第三年，第十年。'],
      ['韩立', '（元婴中期。再往上，得等裂缝自己松。）'],
      ['旁白', '第二十七年，那道裂缝终于裂开了一线。'],
      ['韩立', '（天南那边，古魔分魂还在。该回去了。）']
    ],
    mulan_out: [
      ['旁白', '天澜草原。风把草压成一片一片的浪，追兵的旗子从浪里冒出来。'],
      ['韩立', '（噬金虫在草上露了相。从坠魔谷出来，就没打算让人看见。）'],
      ['旁白', '呼大仙师一直落在后头。等他察觉时，那一记偷袭已经进了背心。'],
      ['韩立', '（骨头断了三根。煞气顺着伤往里钻。）'],
      ['旁白', '他咬破舌尖，把五鬼锁魂的符按在自己丹田上。'],
      ['韩立', '（封了四成修为，煞气就上不去。剩这些，够跑到大晋。）'],
      ['旁白', '他混进苍鹭部的帐子，换了一身旧皮袍，扮成炼气散修。'],
      ['韩立', '（活着就好。修为，还能修回来。）']
    ],
    dajin: [
      ['旁白', '大晋南疆，上古巨墓外的一处别院。他在门口坐了三天，才有人来开门。'],
      ['旁白', '冯家旧人看了他一眼，什么也没问，把他让进了后院。'],
      ['冯家旧人', '施主身上的东西，比明王诀还重。'],
      ['韩立', '（煞气在经脉里走。五鬼锁魂封得住一时，封不住十年。）'],
      ['旁白', '一颗金刚舍利放在他手里，凉得像水。'],
      ['韩立', '（明王诀配舍利镇煞。这一关，绕了这么远才找到门。）'],
      ['韩立', '（解了。修为回来了，还厚了一分。）']
    ],
    kunwu: [
      ['旁白', '昆吾山。叶家开了封印，山门一开，三十八个元婴往里走。'],
      ['韩立', '（阴芝马没找到，倒被卷进这里。这山的味道，和坠魔谷一样。）'],
      ['旁白', '山腹里到处是禁制。北极元光的磁力把人的法宝一件件吸走。'],
      ['韩立', '（两仪环。阳环压得住这东西。）'],
      ['旁白', '深处传来一声闷响。有人先动了手。'],
      ['韩立', '（乾老魔。阴罗宗大长老，元婴后期。）'],
      ['韩立', '（打不过他。可这山里的禁制，不是他的。）']
    ],
    kunwu_out: [
      ['旁白', '乾老魔的元婴从躯壳里逃出来，撞在北极元光上，散成了五道。'],
      ['韩立', '（五子同心魔。五个元婴级的魔头，认了新主。）'],
      ['旁白', '搜魂之后，地上多了一段记忆。封魂咒的解术，写在一张残页上。'],
      ['韩立', '（南宫婉有救了。）'],
      ['韩立', '（塔里还有东西。银月刚才一直在看那个方向。）']
    ],
    zhenmo: [
      ['旁白', '镇魔塔第九层。祭坛上封着一团黑气，黑气里有个人形。'],
      ['银月', '……我想起来了。'],
      ['韩立', '（她的手在抖。器灵没有实体，可她在抖。）'],
      ['银月', '那是我。塔底下那个，是我。'],
      ['旁白', '祭坛裂开。一双眼睛在黑暗里睁开，看的是银月。'],
      ['元刹圣祖分魂', '玲珑。你终于回来了。'],
      ['韩立', '（玲珑。银月狼族的第一公主。）'],
      ['韩立', '（她要走。）']
    ],
    zhenmo_out: [
      ['旁白', '元刹分魂灭了。玲珑重夺肉身，站在祭坛上，衣裳是银白的。'],
      ['玲珑', '我得回去了。灵界那边，还有人在等我。'],
      ['韩立', '（她不是银月了。银月是我想出来的名字。）'],
      ['玲珑', '空间节点的位置给你。破界符也给你。'],
      ['玲珑', '飞升的时候，用得上。'],
      ['旁白', '逆星盘的光一闪。塔里只剩他一个人，和一地碎石。'],
      ['韩立', '（走了。）']
    ],
    xiaoji: [
      ['旁白', '北夜冰原。小极宫建在冰窟上头，宫门冻得发青。'],
      ['韩立', '（和虚天殿一脉的东西。冰魄仙子留在这里的，不止一处。）'],
      ['旁白', '冰窟底下，一口复制品的虚天鼎压着，鼎边是一缕乾蓝的焰。'],
      ['韩立', '（乾蓝冰焰。真品在我手里，这缕是仿的。）'],
      ['旁白', '妖族在攻山。小极宫的大长老在阵眼里，眼睛盯着他袖口。'],
      ['寒骊上人', '道友袖里那口鼎，借我一用。'],
      ['韩立', '（借。这字在修仙界，从来不还。）']
    ],
    xiaoji_out: [
      ['旁白', '小极宫塌了半边。冰窟裂开，一头十级冰凤从里头冲出来。'],
      ['旁白', '它在半空盘了一圈，冷冷看了他一眼，没有落地。'],
      ['韩立', '（不是此刻。要同行，也得等飞升节点前互下禁制。）'],
      ['韩立', '（传送阵还在。通往虚天殿。）'],
      ['旁白', '虚天殿三百年才浮出水面。这一坐，就是三百年。']
    ],
    xutian2: [
      ['旁白', '虚天殿。小极宫的传送阵把他送到这里，殿外三百年才浮一次。'],
      ['韩立', '（三百年。正好。）'],
      ['旁白', '前一个百年补根基，中间百年磨剑阵，后一个百年冲后期。'],
      ['韩立', '（大庚剑阵成了。青竹蜂云剑七十二口，一口一雷。）'],
      ['旁白', '第三百年，殿门开了一线。'],
      ['韩立', '（元婴后期。三百六十岁。）'],
      ['韩立', '（乱星海那边，还有笔账没算。）']
    ]
  });
})();

// ============================================================================
// 第七卷 · 纵横人界（元婴后期 → 化神）
// ============================================================================
(function () {
  window.MAPS.push(
    {
      id: 'xinggong', name: '乱星海·星宫', pos: '乱星海·天星城 星宫', arc: 'H',
      type: 'story', tag: '剧情',
      desc: '凌玉灵以家父旧约相请：三次出手，救她三次。他答应了；元磁神光另有来路。',
      startLevel: 104, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'xutian2', next: 'kunpeng',
      reward: { stones: 5000, mats: [['m_gengjing', 3], ['m_gangyin', 3]] },
      clearTitle: '三次出手',
      clearDesc: '星宫欠他三条命。元磁神光，还得靠元磁山自己参悟。'
    },
    {
      id: 'kunpeng', name: '鲲鹏之战', pos: '乱星海·外海', arc: 'H',
      type: 'story', tag: '剧情',
      desc: '韩立在外星海见过游天鲲鹏跨界异动，事后得了一根鲲鹏灵羽。',
      startLevel: 106, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'xinggong', next: 'luoyun2',
      reward: { stones: 3000, mats: [['m_kunpeng', 1], ['m_yaodan', 6]] },
      clearTitle: '一根羽毛',
      clearDesc: '游天鲲鹏的灵羽。炼化了它，遁速能再快一倍。'
    },
    {
      id: 'luoyun2', name: '落云宗立威', pos: '天南·云梦山 落云宗', arc: 'H',
      type: 'boss', tag: '剧情战',
      desc: '天南两个元婴后期联手压落云宗。他回来了，只站了一场。',
      startLevel: 108, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'kunpeng', next: 'tianlan',
      diff: 3.3, bossAt: 0, intro: 'luoyun2', outro: 'luoyun2_out',
      enemies: ['zhengdao', 'moxiu2', 'kui2'],
      elites: ['大修士护卫', '元婴后期修士'],
      mats: ['m_gengjing', 'm_gangyin', 'm_yusui'],
      // 原著：天道盟第一大宗鸾鸣门有「联手双修夫妇」，两人合击勉强抵住一名元婴后期 —— 「合击」的原型即此
      boss: { kind: 'mo', name: '鸾鸣门·双修夫妇', hp: 40000, spd: 62, dmg: 84, r: 22, spr: 'luanming', scale: 5.8 },
      extraBoss: [{ kind: 'mo', name: '至阳上人', hp: 37000, spd: 60, dmg: 90, r: 21, spr: 'zhiyang', scale: 5.4, summon: '' }],
      reward: { stones: 7000, mats: [['m_gengjing', 4], ['m_gangyin', 4]] },
      clearTitle: '落云宗立住了',
      clearDesc: '鸾鸣门那对双修夫妇联手也没挡住。落云宗从此是天南第一门。'
    },
    {
      id: 'tianlan', name: '天澜圣兽·雷劫', pos: '天澜草原·圣山', arc: 'H',
      type: 'story', tag: '剧情',
      desc: '天澜圣兽渡化形雷劫。它求韩立替它挡下最后三波雷劫。',
      startLevel: 110, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'luoyun2', next: 'liudao',
      reward: { stones: 4000, mats: [['m_hanhuo', 2], ['m_gangyin', 2]] },
      clearTitle: '三波雷',
      clearDesc: '雷劈完了，圣兽化形。草原上多了一个盟友，也多了一条去大晋的路。'
    },
    {
      id: 'liudao', name: '乱星海·星宫之战', pos: '乱星海·天星城', arc: 'H',
      type: 'boss', tag: '剧情战',
      desc: '六道极圣已与天星双圣同归于尽。如今掌逆星盟的是万天明，三次出手用在这一战。',
      startLevel: 110, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'tianlan', next: 'jiezi',
      diff: 3.4, bossAt: 0, intro: 'liudao', outro: 'liudao_out',
      enemies: ['gui2', 'kui2', 'dajinxiu'],
      elites: ['逆星盟修士', '星宫修士'],
      mats: ['m_gangyin', 'm_gengjing', 'm_yanghun'],
      boss: { kind: 'mo', name: '万天明', hp: 46000, spd: 64, dmg: 92, r: 23, spr: 'liudao', scale: 6.0 },
      reward: { stones: 8000, mats: [['m_gangyin', 5], ['m_gengjing', 5]] },
      clearTitle: '逆星盟退',
      clearDesc: '星宫的账清了。紫灵那边，也该有个说法了。'
    },
    {
      id: 'jiezi', name: '坠魔谷·芥子空间', pos: '天南·坠魔谷 内谷', arc: 'H',
      type: 'story', tag: '剧情', cave: 'jiezi',
      desc: '把灵渺园炼成芥子空间。石门一落，这一闭关就是二百多年。',
      startLevel: 111, endLevel: 112, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'liudao', next: 'feisheng',
      reward: { stones: 6000, items: ['yuanci', 'moyuan', 't_yuanci', 'jipin'], mats: [['m_hanhuo', 2]] },
      clearTitle: '化神',
      clearDesc: '离开落云宗三百年之后。魔元丹、极品灵石、五色寒焰，三样齐了；芥子空间里那座元磁山，也一并炼化入体。这一关过去了。',
      clearTitleLock: '石门未落',
      clearDescLock: '魔元丹、五色寒焰、元磁神山核心，还没齐。元磁神光没修到大成，石门落下去也是空坐。',
      clearTitleFail: '化神未成',
      clearDescFail: '元婴站了起来，却没能推开泥丸宫那扇门。元神散了又聚，人界之巅还隔着一层。'
    },
    {
      id: 'feisheng', name: '五龙海·飞升', pos: '五龙海·空间节点', arc: 'H',
      type: 'story', tag: '剧情',
      desc: '银月留下的空间节点在五龙海。人界的事都了了，该走了。',
      startLevel: 126, endLevel: 132, startSkills: { sword: 6, fire: 5, orb: 5, nova: 5, frost: 5 },
      unlock: 'jiezi', next: null,
      reward: { stones: 12000, mats: [['m_kunpeng', 1]] },
      clearTitle: '人界已远',
      clearDesc: '一道白光冲天而起。人界再没有韩立这个人，灵界多了一个青冥卫。'
    },

    // ---------------- 支线 ----------------
    {
      id: 'fujia', side: true, sorder: 11, name: '元武国·付家', pos: '元武国·付家堡',
      type: 'combat', tag: '支线', unlockBy: 'e_fujia', arc: 'F',
      desc: '辛如音临终托付的那件事。付家嫡系伏诛，外堡凡人与外系弟子未动。',
      startLevel: 84, startSkills: { sword: 6, fire: 5, orb: 4, nova: 4, frost: 5 },
      unlock: null, next: null,
      diff: 2.65, bossAt: 110,
      enemies: ['zhengdao', 'moxiu2', 'kui'],
      elites: ['付家修士', '付家子弟'],
      mats: ['m_xuantie', 'm_gengjing', 'm_yusui'],
      boss: { kind: 'mo', name: '付家家主', hp: 15000, spd: 60, dmg: 50, r: 20, spr: 'fujia', scale: 5.2 },
      reward: { stones: 2600, pets: ['p_liuyi'], mats: [['m_gengjing', 2], ['m_yusui', 4]] },
      outro: 'fujia_out',
      clearTitle: '旧诺已了',
      clearDesc: '付家嫡系灭了。辛如音的骨灰坛只在无名小山旧居，不在付家堡。'
    },
    {
      id: 'huixiang', side: true, sorder: 13, name: '越国·五里沟', pos: '越国·镜州 五里沟',
      type: 'story', tag: '支线', unlockBy: 'e_huixiang', arc: 'F',
      desc: '走了这么多年，旧村已经换成瓦房大院。此行是回韩家祠祭祖。',
      startLevel: 82, startSkills: { sword: 6, fire: 4, orb: 4, nova: 4, frost: 4 },
      unlock: null, next: null,
      reward: { stones: 800, mats: [['m_yusui', 3]] },
      clearTitle: '尘缘已了',
      clearDesc: '韩家祠上了香。韩家如今是越国的望族，没人认得他。'
    },
    {
      id: 'zijian', side: true, sorder: 14, name: '大晋·紫灵', pos: '大晋·魔陀山 魔宫',
      type: 'story', tag: '支线', unlockBy: 'e_zijian', arc: 'H',
      desc: '紫灵困在大晋魔陀山魔宫，呼老魔索两件灵宝。韩立以寒髓和硬接一击换人。',
      startLevel: 92, startSkills: { sword: 6, fire: 5, orb: 5, nova: 4, frost: 5 },
      unlock: null, next: null,
      reward: { stones: 3000, mats: [['m_yaodan', 5], ['m_gangyin', 2]] },
      clearTitle: '旧人已去',
      clearDesc: '她走了，去魔界找自己的路。这一别，是很多年以后才再见。'
    }
  );
})();

// ============================================================================
// 第七卷 · 剧情、际遇与收尾
// ============================================================================
(function () {
  Object.assign(window.MAP_SCENERY, {
    xinggong: { bg: { base: '#33302a', a: '#3d3932', b: '#262420' }, decor: [['rock', 0.24], ['tuft', 0.08]] },
    kunpeng:  { bg: { base: '#131d28', a: '#192634', b: '#0c141c' }, decor: [['rock', 0.22], ['tuft', 0.03]] },
    luoyun2:  { bg: { base: '#28362f', a: '#314238', b: '#1f2a24' }, decor: [['tree', 0.20], ['rock', 0.20], ['tuft', 0.14]] },
    tianlan:  { bg: { base: '#333a2c', a: '#3d4634', b: '#262c20' }, decor: [['tuft', 0.30], ['rock', 0.16]] },
    liudao:   { bg: { base: '#2b2330', a: '#342b3a', b: '#1f1a24' }, decor: [['rock', 0.38], ['tuft', 0.04]] },
    jiezi:    { bg: { base: '#2c3a2a', a: '#354632', b: '#212c20' }, decor: [['tree', 0.24], ['tuft', 0.26], ['rock', 0.10]] },
    feisheng: { bg: { base: '#1c2438', a: '#242e46', b: '#141a28' }, decor: [['rock', 0.18], ['tuft', 0.04]] },
    fujia:    { bg: { base: '#34302a', a: '#3e3932', b: '#27241f' }, decor: [['tree', 0.20], ['rock', 0.26], ['tuft', 0.10]] },
    huixiang: { bg: { base: '#2f3a2b', a: '#374433', b: '#263023' }, decor: [['tree', 0.30], ['tuft', 0.20], ['rock', 0.06]] },
    zijian:   { bg: { base: '#2a3038', a: '#333a44', b: '#1f242a' }, decor: [['rock', 0.24], ['tuft', 0.10]] }
  });

  Object.assign(window.MAP_STORIES, {
    xinggong: [
      ['旁白', '星宫大殿。坐在上头的是新任宫主凌玉灵——天星双圣，已经不在了。'],
      ['凌玉灵', '家父当年与道友订下的，是三次出手。道友替我出手一次，便算履过一次。'],
      ['韩立', '（我答应令尊的，是在你性命危险时，救你三次。）'],
      ['凌玉灵', '家父旧约，只换三次出手。旁的，本宫不敢许。'],
      ['韩立', '（星宫要的是刀，不是客。）'],
      ['韩立', '成交。']
    ],
    kunpeng: [
      ['旁白', '外星海。天是黑的，云压得很低。云端那道巨大妖影，正要穿过界壁。'],
      ['韩立', '（游天鲲鹏。罗睺是它天生的死敌——这一次异动，不是谁都能插手的。）'],
      ['旁白', '一根灵羽从云缝里落下来，扎进海里，溅起的水有三丈高。'],
      ['韩立', '（一根羽毛。鲲鹏的。）'],
      ['韩立', '（这东西，炼化了能换一条命。）']
    ],
    luoyun2: [
      ['旁白', '落云宗山门。两个元婴后期站在云台上，身后是十几个宗门的人。'],
      ['天南修士', '落云宗占了云梦山这么多年，也该让让了。'],
      ['韩立', '（一个守，一个攻。配合得挺熟。）'],
      ['韩立', '（他们两个加起来，不如我一个。）'],
      ['旁白', '云台上的风停了。']
    ],
    luoyun2_out: [
      ['旁白', '一个走了。另一个站着，站了很久，最后拱手。'],
      ['韩立', '（天南第一门。这个名头，落云宗担得起。）'],
      ['韩立', '（南宫婉该出来了。）'],
      ['旁白', '冰里的那个人睁开眼的时候，外头已经过了快一百年。'],
      ['南宫婉', '……你又老了。'],
      ['韩立', '（修仙的人，老得很慢。）']
    ],
    tianlan: [
      ['旁白', '天澜圣山。云层里滚着雷，一波比一波粗。'],
      ['天澜圣兽', '最后三波。替我挡下来，我化形之后就跟你。'],
      ['韩立', '（化形雷劫。这东西我挡得住，但不好受。）'],
      ['韩立', '站到我后面去。'],
      ['旁白', '前几波他自己扛；最后两波，韩立用银色小盾挡了大半，圣兽以妖丹抵下余威。'],
      ['韩立', '（骨头又断了两根。值。）']
    ],
    liudao: [
      ['旁白', '天星城。城墙塌了一段，星宫的旗子倒着插在瓦砾里。'],
      ['旁白', '六道极圣已与天星双圣同归于尽。如今掌逆星盟的，是万天明。'],
      ['凌玉灵', '韩道友，第三次出手，就用在这一战。'],
      ['韩立', '（三次出手，一次不剩。）'],
      ['韩立', '（这一战之后，乱星海该换旗帜了。）'],
      ['旁白', '城门口的地砖，一块一块浮了起来。']
    ],
    liudao_out: [
      ['旁白', '万天明战死。逆星盟的旗子从城头落下来，星宫的旗重新升起。'],
      ['韩立', '（星宫的账清了。三次出手，一次不剩。）'],
      ['旁白', '天星城的一条巷子里，一个女人站在屋檐下，看着他。'],
      ['紫灵', '这么多年，你还是这个样子。'],
      ['韩立', '（她老了些。凡人的老法。）'],
      ['韩立', '（妙音门散了。她一个人撑了这么久。）']
    ],
    // 化神：同样只演到闭关将满。化神是成是败由判定说（jiezi_win / jiezi_fail）。
    jiezi: [
      ['旁白', '坠魔谷内谷。灵渺园被炼成了一方芥子，收在他袖里。'],
      ['韩立', '（魔元丹、极品灵石、五色寒焰。三样都齐了。）'],
      ['旁白', '石门落下。这一次闭关，是二百多年。'],
      ['韩立', '（元磁神光要修到大成，得把整座元磁山炼化。）'],
      ['旁白', '一百年，两百年。山从外头被收进体内，人也从里头换了一层。'],
      ['韩立', '（二百多年。等出去，外头已是离开落云宗三百年后了。）']
    ],
    jiezi_lock: [
      ['旁白', '坠魔谷内谷。灵渺园已被炼成一枚芥子，收在他袖里。'],
      ['韩立', '（魔元丹、极品灵石、五色寒焰 —— 三样齐了才谈得上化神。如今还差着。）'],
      ['韩立', '（元磁神光要修到大成，得把整座元磁山炼化入体。这一步没走完，石门落下去也是空坐。）'],
      ['旁白', '他把袖里那方芥子掂了掂，转身出了内谷。']
    ],
    jiezi_win: [
      ['旁白', '那一天，丹田里的元婴站了起来，睁开眼，抬手推开了石门。'],
      ['韩立', '（化神。）'],
      ['韩立', '（人界到这儿，就没有更高的地方了。）']
    ],
    jiezi_fail: [
      ['旁白', '那一步终究没能迈过去。元婴缩回丹田，元神散了又聚，聚了又散。'],
      ['韩立', '（差一点。二百多年的功夫，就差这一点。）'],
      ['旁白', '石门开着，外头还是坠魔谷的雾。人界之巅，还隔着一层。']
    ],
    feisheng: [
      ['旁白', '五龙海。海面上一座古阵，阵眼对着天。'],
      ['韩立', '（银月留下的空间节点。从这里走，能偷渡到灵界。）'],
      ['旁白', '他把该留的东西留下，该带走的东西带走。'],
      ['韩立', '（落云宗、南宫婉、紫灵、银月、大衍神君……）'],
      ['韩立', '（都了了。）'],
      ['旁白', '阵纹亮起。一道白光冲天而起，海面上什么都没剩下。'],
      ['韩立', '（我叫韩立。从一个连饭都吃不饱的村子里出来的。）'],
      ['韩立', '（这一走，就再没回来过。）']
    ],
    fujia_out: [
      ['旁白', '付家内堡烧了三天。嫡系的尸身摆在院子里，一个没少。'],
      ['韩立', '（辛如音。你托我的事，办到了。）'],
      ['旁白', '外堡的凡人和外系弟子，安然无恙。'],
      ['韩立', '（当年修那座古阵，你把命填进去了。我欠你一条命。）'],
      ['韩立', '（今日还了。）']
    ]
  });

  // ---------------- 际遇 ----------------
  window.ENCOUNTERS.push(
    {
      id: 'e_fujia', map: 'sanjian', name: '辛如音的旧识', spr: 'nvxiu', scale: 1.8,
      cond: { level: 80, cleared: ['jieying'] },
      lines: [
        ['旁白', '剑坪外头的茶棚里，一个女修站起来，看了他很久才敢认。'],
        ['旧识', '你是……韩立？辛师姐提过你。'],
        ['韩立', '（辛如音。修古传送阵那个。她早就不在了。）'],
        ['旧识', '她临终前留了话。付家的事，她到死都没放下。'],
        ['韩立', '（当年她把命填进那座阵里。我欠她的。）'],
        ['韩立', '付家在哪。']
      ],
      unlock: 'fujia',
      reward: { stones: 200 }
    },
    {
      id: 'e_huixiang', map: 'sanjian', name: '越国来的散修', spr: 'rogue', scale: 1.8,
      cond: { level: 82, cleared: ['jieying'] },
      lines: [
        ['旁白', '一个从越国来的散修，说起镜州出了个韩家，如今是当地的望族。'],
        ['散修', '韩家？听说祖上出过一个修仙的，再没回来过。'],
        ['韩立', '（韩家。我家。）'],
        ['韩立', '（父母走的时候，我没在。）'],
        ['韩立', '（该回去一趟了。）']
      ],
      unlock: 'huixiang',
      reward: { stones: 0 }
    },
    {
      id: 'e_zijian', map: 'zhuimo', name: '妙音门 紫灵', spr: 'ziling', scale: 1.8,
      cond: { level: 90, cleared: ['jixi'] },
      lines: [
        ['旁白', '坠魔谷外的石亭里，一个女修在等。纱帘后头的眼睛，还是那么静。'],
        ['紫灵', '灵烛果的事，我出消息，你出手。'],
        ['韩立', '（紫灵。妙音门如今全靠她一个人撑着。）'],
        ['韩立', '分我几成？'],
        ['紫灵', '果子归你，谷里的东西归我。'],
        ['韩立', '（她开价一向公道。公道到让人不敢信。）'],
        ['韩立', '成交。']
      ],
      unlock: 'zijian',
      reward: { stones: 300 }
    }
  );
})();

// ============================================================================
// 收尾：把场景底色挂到地图上，重算主线数
// ============================================================================
(function () {
  for (const m of window.MAPS) {
    const sc = window.MAP_SCENERY[m.id];
    if (sc) { m.bg = sc.bg; m.decorScheme = sc.decor; }
    if (!m.arc) m.arc = m.side ? 'X' : 'B';
  }
  window.MAIN_MAP_COUNT = window.MAPS.filter(m => !m.side).length;
  window.SIDE_MAP_COUNT = window.MAPS.filter(m => m.side).length;
})();

// ============================================================================
// 支线剧情（回乡 / 紫灵）
// ============================================================================
(function () {
  Object.assign(window.MAP_STORIES, {
    huixiang: [
      ['旁白', '越国·镜州。五里沟的旧村不见了，只剩韩家堡和祠堂。'],
      ['韩立', '（村口那棵老树没了。当年的一方黄土，也换成了卵石路。）'],
      ['旁白', '祠堂里挂着韩家先祖的牌位。他没有上前自称后人。'],
      ['韩立', '（祭祖就祭祖。认不认我，都不打紧。）'],
      ['旁白', '他把灵石交给村里管事的，只说是门里发的赏。'],
      ['韩立', '（韩家如今是这一带的望族。没人认得我。）'],
      ['韩立', '（不认得，也好。）']
    ],
    zijian: [
      ['旁白', '大晋·魔陀山。魔宫大殿里，紫灵被呼老魔留在身边。'],
      ['旁白', '紫灵站在殿中，衣裳旧了，人还是那个样子。'],
      ['紫灵', '呼老魔拿我当侍妾，索两件灵宝。我等的是有人来换。'],
      ['韩立', '（寒髓加硬接一击。换她自由，值。）'],
      ['紫灵', '既然来了，我该走了。'],
      ['韩立', '去哪。'],
      ['紫灵', '魔界。有些路，只能自己走。'],
      ['旁白', '她把一枚玉简放在他手里，转身走出殿门。'],
      ['韩立', '（很多年以后，还会再见。）']
    ]
  });
})();

// ============================================================================
// 功法秘籍：没学过的，可以买来学（学会了才谈得上装配）
// ============================================================================
(function () {
  window.ITEMS.push(
    { id: 'sk_swift',  name: '罗烟步·法诀', rarity: 1, icon: '📕', req: 1,  teach: 'swift',  desc: '习得《罗烟步》第一层。血色禁地所得身法真传，步法如烟，移速大增。' },
    { id: 'sk_fire',   name: '火弹术·法诀', rarity: 2, icon: '📕', req: 5,  teach: 'fire',   desc: '习得《火弹术》第一层。韩立早年期自炼符箓，放出追踪火蛇。' },
    { id: 'sk_orb',    name: '金光罩·法诀', rarity: 2, icon: '📕', req: 8, teach: 'orb',   desc: '习得《金光罩》第一层。庚金玄罡环绕周身，触敌即伤。' },
    { id: 'sk_nova',   name: '定神符·法诀', rarity: 3, icon: '📕', req: 12, teach: 'nova',   desc: '习得《定神符》第一层。韩立常用的金光类符箓，周期性金光爆发。' },
    { id: 'sk_haste',  name: '御风诀·法诀', rarity: 3, icon: '📕', req: 15, teach: 'haste',  desc: '习得《御风诀》。长春功所含三法术之一，御风而行，法力不竭则身不停。' },
    { id: 'sk_frost',  name: '冰冻术·法诀', rarity: 3, icon: '📕', req: 20, teach: 'frost',  desc: '习得《冰冻术》第一层。韩立参悟的冰霜符箓，减速近身之敌。' },
    // ---- 按原著补的各境界功法：买到或搜出来，回去逐个学 ----
    { id: 'sk_changchun', name: '长春功·法诀',     rarity: 2, icon: '📕', req: 1,   teach: 'changchun', desc: '习得《长春功》。墨大夫传授的引气吐纳根基，韩立炼气期的根本功法' },
    { id: 'sk_sanyan',    name: '三焰扇·扇法',     rarity: 4, icon: '📕', req: 82,  teach: 'sanyan',    desc: '习得《三焰扇》。仿七焰扇而制，大衍神君改制三十一种材料，韩立元婴后期才炼成' },
    { id: 'sk_jianfen',   name: '剑影分光术·法诀', rarity: 4, icon: '📕', req: 56,  teach: 'jianfen', desc: '习得《剑影分光术》。青元剑诀第三层神通，一剑化数影' },
    { id: 'sk_shayao',    name: '煞妖诀·法诀',     rarity: 4, icon: '📕', req: 56,  teach: 'shayao',  desc: '习得《煞妖诀》。玄阴经里炼煞气为攻杀的一路，煞气绕身触者即伤' },
    { id: 'sk_xueling',   name: '血灵钻·法诀',     rarity: 4, icon: '📕', req: 60,  teach: 'xueling', desc: '习得《血灵钻》。精血凝钻，指劲破体，专破护体灵光' },
    { id: 'sk_mingwang',  name: '明王诀·法诀',     rarity: 4, icon: '📕', req: 64,  teach: 'mingwang', desc: '习得《明王诀》。佛门炼体，借煞气淬身，肉身自成一重法宝' },
    { id: 'sk_jifeng',    name: '疾风九变·法诀',   rarity: 4, icon: '📕', req: 60,  teach: 'jifeng',  desc: '习得《疾风九变》。妖族禽修身法，九转身形如风' },
    { id: 'sk_xuelian', name: '血炼神光·法诀', rarity: 4, icon: '📕', req: 56,  teach: 'xuelian', desc: '习得《血炼神光》。越皇所修血炼之法，血光沾身即夺精血，三成五回补己身' },
    { id: 'sk_dageng',  name: '大庚剑阵·法诀', rarity: 4, icon: '📕', req: 82,  teach: 'dageng',  desc: '习得《大庚剑阵》。庚精为骨、青竹蜂云剑为引，五道剑气齐出' },
    { id: 'sk_tiandu',  name: '天都尸火·法诀', rarity: 4, icon: '📕', req: 82,  teach: 'tiandu',  desc: '习得《天都尸火》。魔道阴火，焚魂不焚身' },
    { id: 'sk_cuigu',   name: '淬骨诀·法诀',   rarity: 4, icon: '📕', req: 82,  teach: 'cuigu',   desc: '习得《淬骨诀》。骨如法宝，气血与自愈俱增' },
    { id: 'sk_tuotian', name: '托天魔功·法诀', rarity: 4, icon: '📕', req: 86,  teach: 'tuotian', desc: '习得《托天魔功》。皮下覆金鳞，硬抗寻常法宝' },
    { id: 'sk_xueying', name: '血影遁·法诀',   rarity: 4, icon: '📕', req: 86,  teach: 'xueying', desc: '习得《血影遁》。燃血一遁百里，逃命第一' },
    { id: 'sk_shishen', name: '失神刺·法诀', rarity: 4, icon: '📕', req: 102, teach: 'shishen', desc: '习得《失神刺》。参照惊神刺自创的简化版，一击扎进识海，之后自己也头晕' },
    { id: 'sk_huashen', name: '身外化身·法诀', rarity: 4, icon: '📕', req: 110, teach: 'huashen', desc: '习得《身外化身》。玄阴经分神之法，养出一具化身替你出手' },
    { id: 'sk_jzhen',    name: '青蟠剑阵·法诀',   rarity: 4, icon: '📕', req: 112, teach: 'jzhen',    desc: '习得《青蟠剑阵》。青元剑诀最后一门剑阵，飞剑绕身成绝地' },
    { id: 'sk_heisha',   name: '黑煞修罗功·法诀', rarity: 4, icon: '📕', req: 102, teach: 'heisha',   desc: '习得《黑煞修罗功》。黑煞鼓到极处炸开，三尺内成血雾' },
    { id: 'sk_jinshen',  name: '禁神术·法诀',     rarity: 4, icon: '📕', req: 112, teach: 'jinshen',  desc: '习得《禁神术》。锁神不伤身，念头动不了' },
    { id: 'sk_lihun',    name: '离魂术·法诀',     rarity: 4, icon: '📕', req: 102, teach: 'lihun',    desc: '习得《离魂术》。勾魂一把，对方愣神' },
    { id: 'sk_mengyin',  name: '梦引术·法诀',     rarity: 4, icon: '📕', req: 110, teach: 'mengyin',  desc: '习得《梦引术》。玄阴经秘功，一缕引梦之气过去，把对方这一段记忆悄悄抹了' },
    { id: 'sk_huanxing', name: '换形诀·法诀',     rarity: 4, icon: '📕', req: 112, teach: 'huanxing', desc: '习得《换形诀》。换一副皮相行走，气息身形俱改；只是施术时法力只动得七成' },
    { id: 'sk_fansheng', name: '梵圣真魔功·法诀', rarity: 4, icon: '📕', req: 112, teach: 'fansheng', desc: '习得《梵圣真魔功》。佛魔同体，肉身与法力压进骨里' },
    { id: 'sk_shadan',   name: '煞丹术·法诀',     rarity: 4, icon: '📕', req: 112, teach: 'shadan',   desc: '习得《煞丹术》。以煞凝丹的备用法门' },
    { id: 'sk_sanzhuan',  name: '三转重元功·法诀', rarity: 4, icon: '📕', req: 50,  teach: 'sanzhong',  desc: '习得《三转重元功》。青元剑诀附带的辅助法门，散功重修三轮，把真元压实' },
    { id: 'sk_fenglei',   name: '风雷翅·炼法',     rarity: 4, icon: '📕', req: 56,  teach: 'fenglei',   desc: '习得《风雷翅》。乱星海炼器所得飞行翼，移速大增' },
    { id: 'sk_tongbao',   name: '洞漩金光·法诀',   rarity: 4, icon: '📕', req: 82,  teach: 'tongbao',   desc: '习得《洞漩金光》。梵圣金身的金光神通——掌中一团金色漩涡，四周空气一紧，被吸住的不容易出来' },
    { id: 'sk_leishen',   name: '辟邪神雷·雷诀',   rarity: 4, icon: '📕', req: 56,  teach: 'leishen',   desc: '习得《辟邪神雷》。青竹蜂云剑以金雷竹炼成，剑身自蕴此雷，专克魔道鬼道' },
    { id: 'sk_qinxian',   name: '惊神刺·阵图',   rarity: 4, icon: '📕', req: 82,  teach: 'qinxian',   desc: '习得《惊神刺》。大衍诀的神识杀招——神念凝成尖刺扎进识海，余波远近皆受' },
    { id: 'sk_xuanyin',   name: '玄阴经·残卷',     rarity: 4, icon: '📕', req: 56,  teach: 'xuanyin',   desc: '习得《玄阴经》。乱星海顶级魔道功法，玄骨、极阴一脉所修' },
    { id: 'sk_wuzi',      name: '五子同心魔·魔诀', rarity: 4, icon: '📕', req: 102, teach: 'wuzi',      desc: '习得《五子同心魔》。昆吾山所得子母魔头操控法' },
    { id: 'sk_pojie',     name: '破界符',   rarity: 4, icon: '📕', req: 112, teach: 'pojie',     desc: '习得《破界符》。玲珑所留的飞升之凭' }
  );
  window.ALL_ITEMS = window.ITEMS.concat(window.MATERIALS);

  window.SHOP_STOCK.push(
    { id: 'sk_swift',  price: 300,  cat: 'skill' },
    { id: 'sk_fire',   price: 420,  cat: 'skill' },
    { id: 'sk_orb',    price: 560,  cat: 'skill' },
    { id: 'sk_nova',   price: 1500, cat: 'skill' },
    { id: 'sk_haste',  price: 1600, cat: 'skill' },
    { id: 'sk_frost',  price: 2200, cat: 'skill' },
    { id: 'sk_changchun', price: 260,  cat: 'skill' },
    { id: 'sk_sanyan',    price: 3000, cat: 'skill' },
    { id: 'sk_sanzhuan',  price: 3400, cat: 'skill' },
    { id: 'sk_fenglei',   price: 2800, cat: 'skill' },
    { id: 'sk_xuanyin',   price: 2800, cat: 'skill' },
    { id: 'sk_tongbao',   price: 4200, cat: 'skill' },
    { id: 'dayan2',       price: 6400, cat: 'skill' },
    { id: 'sk_leishen',   price: 5200, cat: 'skill' },
    { id: 'sk_qinxian',   price: 5600, cat: 'skill' },
    { id: 'sk_wuzi',      price: 7200, cat: 'skill' },
    { id: 'sk_pojie',     price: 8800, cat: 'skill' }
  );

  // 太南小会是炼气散修的摊子，只卖低阶法诀
  const TN = window.MAPS.find(m => m.id === 'tainan');
  // 散修摊子上有的是低阶法诀；**长春功不在此列**——那是墨大夫私下传给韩立的，摊子上不该有
  if (TN) TN.shop = TN.shop.concat(['sk_swift', 'sk_fire', 'sk_orb']);
  // 天星城是乱星海第一大市，中高阶法诀也上摊
  const TX = window.MAPS.find(m => m.id === 'tianxing');
  if (TX) TX.shop = TX.shop.concat(['sk_nova', 'sk_haste', 'sk_frost']);

  // 天南交易会（九国盟·阗天城）：原著里百年一届、元婴老怪戴面具置换宝物的地方，
  // 「珍稀灵药、法宝、功法及情报」都在这流通，晶龙阁内另有拍卖（天晶真人主持，入场赠面具掩身份）。
  // 炼气期那些符箓法器，不会摆到这种台面上来。
  const JY = window.MAPS.find(m => m.id === 'jiaoyihui');
  if (JY) {
    JY.shopSub = '九国盟阗天城，百年一届。元婴老怪戴面具换物，晶龙阁里另有拍卖。';
    JY.shop = [
      // 高阶符箓与灵石（元婴身家）
      'bichen', 'chuansong', 'baoliebao', 'tishen', 'jipin', 'lianqi',   // 破禁符：太南小会撤柜后，落到这里
      // 元婴期法诀（原著：交易会是功法与情报的核心平台）
      'sk_sanyan', 'sk_sanzhuan', 'sk_fenglei', 'sk_xuanyin', 'sk_tongbao', 'sk_leishen', 'sk_qinxian',
      // 元婴级灵物与法宝料：韩立此行要换的庚精、换到的三千年赤精芝
      'm_gengjing', 'm_chijingzhi', 'm_yaodan',
      // 镇宗灵丹
      'peiyin'
    ];
    // 晶龙阁拍卖：原著里韩立在此换得赤精芝、紫铖兜、上古傀儡（元婴傀儡炼制之法）、北极元光指环
    JY.auction = [
      { id: 't_zicheng', price: 9000,  note: '紫铖兜 · 元婴修士旧物，防御一件' },
      { id: 'm_kuilei',  price: 15000, note: '上古傀儡核 · 附元婴傀儡炼制之法' },
      { id: 't_beiji',   price: 12000, note: '北极元光指环 · 完善攻防一环' },
      { id: 'm_chijingzhi', price: 16000, note: '三千年赤精芝 · 仅次于化形九曲灵参' }
    ];
  }
})();

// ============================================================================
// 高阶符箓 / 灵石：结丹以后才用得上的消耗
// 坊市买得到，服下催动是「限时增益」—— 一段时间属性见长，时辰一过自散
// ============================================================================
(function () {
  window.SHOP_STOCK.push(
    { id: 'bichen',    price: 1200, cat: 'fu' },
    { id: 'chuansong', price: 2600, cat: 'fu' },
    { id: 'baoliebao', price: 3000, cat: 'fu' },
    { id: 'tishen',    price: 2400, cat: 'fu' },   // 替身傀儡：催动即用，与避尘/传送同柜；它是消耗品，不是可佩法器
    { id: 'jipin',     price: 4200, cat: 'dan' },   // 极品灵石：化开供闭关，是「服下即用」的东西，归丹药柜；它本身不是炼器材料
    // 元婴级灵物（天南交易会才见得到）：庚精是韩立此行要换的，赤精芝是他换到的
    { id: 'm_gengjing',   price: 9000,  cat: 'cai' },
    { id: 'm_chijingzhi', price: 16000, cat: 'cai' }
  );
})();

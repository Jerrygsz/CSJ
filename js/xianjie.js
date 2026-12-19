// ============================================================================
// 第六部：仙界篇（飞升之后）
//
// 依《凡人修仙之仙界篇》原著：
//   X1 风起灵寰  X2 重回仙界  X3 时空迷踪  X4 大罗之争  X5 大道归一
//
// 本轮落地：① 卷一《风起灵寰》六图（灵寰界 → 苏醒 → 冷焰宗 → 掌天瓶 → 天鬼 → 破碎虚空）
//          ② 金仙破境关（lv460，天人有五衰 + 三十六仙窍）
//          ③ 仙界材料与仙界功法（逆丹诀、小挪移空间术）
//
// 重要背景（原著 X1C11-C12）：韩立飞升仙界后被打落，记忆残缺、流落灵寰界，
//   化名柳石，被柳乐儿唤作「石头哥哥」。真仙的身份必须藏住——
//   所以卷一整卷他都在躲，而不是在打。
//
// 依据见 canon/仙界篇-蓝图.md、canon/progression.md、canon/plot.md
// ============================================================================
(function () {

  // ========================= 一、仙界材料与成品 =========================
  // 仙元石 627 次（X2C138《仙元石和地丹师》）—— 仙界通用之物，催傀儡、买符买丹都靠它。
  // 玄黄之气 5 次（X1C65《玄黄之索》）。
  // 玄黄之索 / 灵婴剑符 / 天外飞豆 均为卷一一次性宝物。
  window.MATERIALS.push(
    { id: 'm_xianyuanshi', name: '仙元石', icon: '💠', rarity: 4, desc: '仙界通用之物。催动仙傀儡、买符买丹都用它（X2C138，627 次）。' },
    { id: 'm_xuanhuang', name: '玄黄之气', icon: '🌀', rarity: 4, desc: '玄黄法则凝出的一缕气机（X1C65《玄黄之索》，5 次）。' },
    // 时间法则之物（X3C515《暴富》，43 次）——仙界卷三的主角：有了它，
    // 《大五行幻世诀》（198 次）才不必一点一滴慢慢磨。
    { id: 'm_shijian', name: '时间法则之物', icon: '⏳', rarity: 5, desc: '蕴含时间法则之力之物（X3C515《暴富》，43 次）。修大五行幻世诀的辅物，坊市上一枚就要天价' }
  );

  window.ITEMS.push(
    { id: 't_xuanhuangs', name: '玄黄之索', rarity: 5, icon: '🪢', req: 430, noDrop: true,
      desc: '抽自玄黄之气的一根索（X1C65《玄黄之索》）。缠上便挣不开——卷一里唯一能锁住天鬼的东西',
      effect: { maxhp: 260, armor: 0.10 } },
    { id: 't_lingyingjianfu', name: '灵婴剑符', rarity: 4, icon: '🗡', req: 430,
      desc: '一道化三道的剑符（X1C66《灵婴剑符》，3 次）。钉住退路用的',
      effect: { dmg: 0.30, atkSpd: 0.08 } },
    { id: 't_tianwaifeidou', name: '天外飞豆', rarity: 5, icon: '🫘', req: 440, noDrop: true,
      desc: '一把撒出去便能挪走的豆子（X1C70《天外飞豆》）。逃命比杀人好用',
      effect: { spd: 0.14, regen: 0.6 } },
    // 太蜚独目（X3C831《寻医问药》）：韩立在帝江坊买到的。
    // 原著原句：「这眼球绝对不是普通太蜚独目，其中蕴含的时间力量，是他最早得到的那颗的数倍都不止」。
    { id: 't_taifeidumu', name: '太蜚独目', rarity: 5, icon: '👁', req: 520, unique: true, noDrop: true,
      desc: '一枚眼球，瞳孔处有一圈极细的金环（X3C831《寻医问药》）。其中蕴含的时间力量，是他最早得到的那颗的数倍',
      effect: { xpMul: 0.20, crit: 0.08 } },
    // 星斗盾（X3C909《星器》，21 次）：六花夫人以玄城星辰之力炼制的最高级武器，
    // 原著原句：「所谓星器，是六花夫人利用此地的星辰之力，炼制出来的一种最高级别的武器」。
    { id: 't_xingqidun', name: '星斗盾', rarity: 5, icon: '🛡', req: 520, unique: true, noDrop: true,
      desc: '一件星器（X3C909《星器》）。六花夫人以星辰之力炼制，威力极强，更有增幅自身实力的效果',
      effect: { armor: 0.22, maxhp: 460 } },
    // 卷三档可随机掉的成品：仙界档（arc M）首领的池子原先只有灵界那几件，
    // 补这两件之后，520 段才掉得出「这一档该掉的东西」。
    { id: 't_zhongshuileizhu', name: '重水雷珠', rarity: 4, icon: '🔮', req: 520,
      desc: '以黑海重水凝成的雷珠（X2C151《重水雷珠》，27 次）。仙界里少见的雷属性重器',
      effect: { dmg: 0.24, atkSpd: 0.08 } },
    { id: 't_gengyuanfalian', name: '隔元法链', rarity: 4, icon: '⛓', req: 540,
      desc: '一条隔开元气的法链（X2C202《重水真轮》，50 次）。链一缠上，遁速就先去了三分',
      effect: { armor: 0.16, spd: 0.10 } },
    // ---- 闲云山四友的往来（X3C603–C604）----
    // 五石丹 6 次：「厉道友，五石丹……每人一颗，多了可就没有了」——金仙级别的丹药，
    //   稳固境界、提升修为，韩立一炉炼出几颗，四友一人一颗。
    // 绿醅酒 5 次：景阳上人「揉和了一百多味仙芝灵草精华」酿的醇酒，数量极少，
    //   原著原句「价值之高不在五石丹之下」，韩立拿它换丹。
    { id: 't_wushidan', name: '五石丹', rarity: 5, icon: '💊', req: 460,
      desc: '金仙级别的丹药（X3C604《闲云野鹤》，6 次）。稳固境界、提升修为，一炉也出不了几颗',
      effect: { xpMul: 0.38, maxhp: 300 } },
    { id: 't_lvpeijiu', name: '绿醅酒', rarity: 4, icon: '🍶', req: 460,
      desc: '景阳上人揉和一百多味仙芝灵草酿的醇酒（X3C604，5 次）。数量极少，价值不在五石丹之下',
      effect: { regen: 1.8, spd: 0.10 } },
    // ---- 弥罗老祖那一场讲道的余泽（X3C669《缘法天地间》）----
    // 讲道无字可抄，能带走的只有那一线时间法则的余韵。
    { id: 't_fayantiandi', name: '法言天地', rarity: 5, icon: '☯', req: 470, unique: true, noDrop: true,
      desc: '石台上刻着的四个金篆大字（X3C669，35 次）。弥罗老祖当年就在这方石台上讲道，听满八句半，周身神通自转',
      effect: { xpMul: 0.26, crit: 0.09 } }
  );

  // ---- 卷四 / 卷五 的三件仙器（后传专名，频次均已核）----
  // ① 岁月神灯 182 次：太岁仙尊一生心血所炼（X4C1042《破阵》），X4C1128《入手神灯》到付。
  // ② 幽冥鬼爪 28 次：鎏金城万宝节拍卖之物（X4C1200《竞价》），啼魂想要的两件仙器之一。
  // ③ 阎罗之鼎 25 次：通体刻着「阎罗之府」四字的铭文（X4C1214《初临九元城》），
  //    一条通往南宫婉下落的线，韩立追了很久才追到。
  window.ITEMS.push(
    { id: 't_suiyueshendeng', name: '岁月神灯', rarity: 5, icon: '🕯', req: 580, unique: true, noDrop: true,
      desc: '太岁仙尊花费一生心血炼制的仙器（X4C1042《破阵》，182 次）。灯芯一动，周围的时间就慢下来',
      effect: { dmg: 0.34, xpMul: 0.22, crit: 0.08 } },
    { id: 't_youmingguizhua', name: '幽冥鬼爪', rarity: 5, icon: '🐾', req: 584, unique: true, noDrop: true,
      desc: '一只黑色巨爪（X4C1200《竞价》，28 次）。爪过之处不只碎，连切口都在腐蚀——啼魂要的就是它',
      effect: { dmg: 0.30, armor: -0.06, crit: 0.10 } },
    { id: 't_yanluozhiding', name: '阎罗之鼎', rarity: 5, icon: '⚱', req: 596, unique: true, noDrop: true,
      desc: '一只来路不明的小鼎，鼎身铭文里写着「阎罗之府」四字（X4C1214《初临九元城》，25 次）',
      effect: { maxhp: 620, armor: 0.14 } }
  );

  // ========================= 二、仙界篇敌人（灵寰界档） =========================
  // 卷一韩立带伤藏拙，打的都是灵寰界本土的东西：化神级宗门弟子、妖修、一只天鬼。
  Object.assign(window.ENEMY_TYPES, {
    // 仙界档（卷二往后）：仙元石级的东西，量级远高于灵寰界
    xj_lunhui:   { name: '轮回殿要犯', hp: 240000, spd: 82, dmg: 300, r: 24, xp: 900, spr: 'assassin', drop: 0.4, tier: 2, mats: ['m_xianyuanshi'] },
    xj_tianwei:  { name: '天庭金仙道主', hp: 210000, spd: 86, dmg: 275, r: 23, xp: 850, spr: 'neimen', drop: 0.4, tier: 2, mats: ['m_xianyuanshi', 'm_xuanhuang'] },
    xj_daozhu:   { name: '烛龙道长老', hp: 190000, spd: 76, dmg: 260, r: 23, xp: 760, spr: 'disciple', drop: 0.35, tier: 1, mats: ['m_xianyuanshi'] },
    // 卷三档（大墟 / 五城会武 / 魔域）
    xj_shimei:   { name: '尸魅', hp: 240000, spd: 84, dmg: 290, r: 23, xp: 880, spr: 'shigui', drop: 0.35, tier: 1, mats: ['m_xianyuanshi'] },
    xj_xuechi:   { name: '血池傀儡', hp: 260000, spd: 80, dmg: 305, r: 24, xp: 940, spr: 'assassin', drop: 0.4, tier: 2, mats: ['m_xianyuanshi', 'm_shijian'] },
    xj_linv:     { name: '鳞犼守门', hp: 300000, spd: 78, dmg: 330, r: 26, xp: 1100, spr: 'beast4', drop: 0.45, tier: 2, mats: ['m_xianyuanshi', 'm_shijian'] },
    xj_yizhou:   { name: '灰界傀儡', hp: 180000, spd: 70, dmg: 250, r: 24, xp: 700, spr: 'kui', drop: 0.35, tier: 1, mats: ['m_xianyuanshi'] },
    lh_xiongshou: { name: '灵寰凶兽', hp: 9000, spd: 46, dmg: 120, r: 15, xp: 40, spr: 'wolf', drop: 0.10, tier: 0, mats: ['m_xianyuanshi'] },
    lh_hanbing:   { name: '冷焰宗弟子', hp: 13000, spd: 54, dmg: 155, r: 15, xp: 55, spr: 'disciple', drop: 0.12, tier: 0, mats: ['m_xianyuanshi'] },
    lh_lingzhu:   { name: '灵寰灵族', hp: 17000, spd: 60, dmg: 185, r: 16, xp: 70, spr: 'neimen', drop: 0.12, tier: 0, mats: ['m_xianyuanshi', 'm_xuanhuang'] },
    lh_baishi:    { name: '冷焰宗·执事', hp: 62000, spd: 68, dmg: 230, r: 23, xp: 300, spr: 'hermit', drop: 0.5, tier: 2, mats: ['m_xianyuanshi', 'm_xuanhuang'] },
    lh_tiangui:   { name: '百目天鬼', hp: 88000, spd: 74, dmg: 268, r: 25, xp: 420, spr: 'baimu', drop: 0.6, tier: 2, mats: ['m_xianyuanshi', 'm_xuanhuang'] },
    // 卷四档（太岁府 / 虫巢 / 九元城）：此时韩立仍是太乙巅峰，对手已经开始是大罗的东西。
    // 九元观影卫（X4C1035，4 次）、金仙修士（金仙 1333 次；五子作精英名）、火岁萤虫（114 次）、
    // 金甲道兵（X4C1109《道兵阵》，10 次）。
    x4_yingwei:   { name: '九元观影卫', hp: 320000, spd: 96, dmg: 350, r: 24, xp: 1200, spr: 'assassin', drop: 0.42, tier: 2, mats: ['m_xianyuanshi'] },
    x4_tianyin:   { name: '金仙修士', hp: 300000, spd: 90, dmg: 344, r: 24, xp: 1150, spr: 'disciple', drop: 0.42, tier: 2, mats: ['m_xianyuanshi', 'm_shijian'] },
    x4_huosui:    { name: '火岁萤虫', hp: 290000, spd: 106, dmg: 330, r: 18, xp: 1080, spr: 'shijin', drop: 0.40, tier: 1, mats: ['m_xianyuanshi'] },
    x4_daobing:   { name: '金甲道兵', hp: 350000, spd: 84, dmg: 362, r: 25, xp: 1260, spr: 'kui', drop: 0.45, tier: 2, mats: ['m_xianyuanshi'] },
    // 卷五档（幽冥 / 十方万仙）：后缀都是鬼。荒魂（24 次）、鬼兵（19 次）、鬼物（225 次）。
    x5_guiwu:     { name: '鬼物', hp: 380000, spd: 92, dmg: 392, r: 24, xp: 1400, spr: 'guixiu', drop: 0.45, tier: 2, mats: ['m_xianyuanshi'] },
    x5_guibing:   { name: '鬼兵', hp: 360000, spd: 88, dmg: 382, r: 24, xp: 1350, spr: 'guixiu', drop: 0.45, tier: 2, mats: ['m_xianyuanshi'] },
    x5_huanghun:  { name: '荒魂', hp: 420000, spd: 98, dmg: 412, r: 26, xp: 1500, spr: 'shigui', drop: 0.48, tier: 2, mats: ['m_xianyuanshi', 'm_shijian'] },
    // 卷三中期补齐（X3C578–C754）：原先 huijie(C454) 之后直接跳到 taiyi(C775)，
    // 中间三百多章是空的 —— 而热火仙尊 / 景阳上人 / 弥罗老祖 / 柳岐老祖四个都在这一段。
    // 深渊崖台上「散落着数十具枯骨」（X3C578 原句），煞气一浸，骨头自己会动。
    yj_guhai:     { name: '骸骨', hp: 250000, spd: 74, dmg: 300, r: 24, xp: 920, spr: 'shigui', drop: 0.38, tier: 1, mats: ['m_xianyuanshi'] },
    // 九幽族（131 次）：九幽域的统领种族，洗煞雷池是他们的禁地。
    // 「黑袍幽奴」66 次（X3C725 起，鬼木身边传令跑腿的都是这个）；
    // 「九幽族修士」8 次（原文「九幽族修士驻守，就在这里动手吧」）。
    jy_younu:     { name: '幽奴', hp: 280000, spd: 90, dmg: 322, r: 24, xp: 1030, spr: 'assassin', drop: 0.44, tier: 2, mats: ['m_xianyuanshi', 'm_shijian'] },
    jy_xiushi:    { name: '九幽族修士', hp: 300000, spd: 86, dmg: 336, r: 25, xp: 1100, spr: 'guixiu', drop: 0.46, tier: 2, mats: ['m_xianyuanshi', 'm_shijian'] }
  });

  // ========================= 三、卷一《风起灵寰》六图 =========================
  window.MAPS.push(
    {
      id: 'linghuan', name: '灵寰界·荒地', pos: '仙界·灵寰界 荒地', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '灰白的荒地，遍地的石头和黄尘。一个六七岁的女童攥着拨浪鼓在跑，草丛里躺着一个人。',
      startLevel: 420, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'xianjie', next: 'suxing',
      reward: { stones: 120000, mats: [['m_xianyuanshi', 2]] },
      clearTitle: '石头哥哥',
      clearDesc: '她不知道他是谁，只知道他会教她把拨浪鼓上的青光变成蛇。他也没告诉她，他连自己是谁都想不起来了。'
    },
    {
      id: 'suxing', name: '苏醒·我是韩立', pos: '仙界·灵寰界 旧屋', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '他醒过来，头疼欲裂。记忆像碎掉的镜子，一片一片自己浮上来。',
      startLevel: 420, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'linghuan', next: 'lingyan',
      reward: { stones: 140000 },
      clearTitle: '我是韩立',
      clearDesc: '人族第一修士，灵界第一大乘。飞升过。至于为什么会躺在这里——他想不起来。'
    },
    {
      id: 'lingyan', name: '灵焰山脉·通易谷', pos: '仙界·灵寰界 冷焰宗', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '冷焰宗的藏经阁嵌在崖壁上，禁制一层套一层。他不是来打架的，他是来偷书的。',
      startLevel: 420, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'suxing', next: 'xiaoping',
      diff: 4.0, bossAt: 0, intro: 'lingyan', outro: 'lingyan_out',
      enemies: ['lh_hanbing', 'lh_xiongshou', 'lh_lingzhu'],
      elites: ['冷焰宗·护法', '灵寰散修'],
      mats: ['m_xianyuanshi', 'm_xuanhuang'],
      // 守内阁的是两名炼虚修士（X1C36：「白胖僧人」「高瘦男子」），不是白石真人——
      // 白石真人是天鬼宗外门长老（X1C18 出场），跟冷焰宗藏经阁没有关系。
      boss: { kind: 'mo', name: '白胖僧人', hp: 62000, spd: 68, dmg: 230, r: 23, spr: 'hermit', scale: 5.4 },
      extraBoss: [{ kind: 'mo', name: '高瘦男子', hp: 58000, spd: 62, dmg: 240, r: 22, spr: 'lengyan', scale: 6.4, summon: '' }],
      // 原著（X1C33–C36《先天紫气》《失窃》《瞒天过海》《偷梁换柱》）：他先用迷魂术问出藏经阁
      // 内外两阁布局，再化为一团虚无飘进去；钟鸣示警、「有人闯入藏经阁了」之后，他也
      // 「丝毫没有理会外面两个炼虚修士」，继续挨个石柜看玉简。所以这一关不是打赢守阁人，
      // 是把玉简看完再脱身——贴到守卫眼皮底下会攒侦测，满了就只能强闯。
      mode: { kind: 'stealth', sec: 42, seenR: 130, seenRate: 26, seenDecay: 14, escapeSec: 18,
        tip: '潜行 · 别贴到巡阁人身边',
        win: '瞒天过海 · 玉简看完，人已出阁',
        winCaught: '警钟已响 · 强闯出阁' },
      reward: { stones: 160000, mats: [['m_xianyuanshi', 4], ['m_xuanhuang', 2]] },
      clearTitle: '瞒天过海',
      clearDesc: '典籍到手，人也全身而退。只是那一下撞上来的神念，让他明白两件事：自己伤没好，这地方藏不住多久。'
    },
    {
      id: 'xiaoping', name: '掌天瓶·失而复得', pos: '仙界·灵寰界 旧屋', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '袖中忽然一热。他摸出来一只巴掌大的青瓶，瓶身墨绿灵纹一道道亮着。',
      startLevel: 420, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'lingyan', next: 'tiangui',
      reward: { stones: 180000, mats: [['m_xianyuanshi', 3]] },
      clearTitle: '它回来了',
      clearDesc: '一路走到这里，他把最后一点东西都丢了。原来是这个。丢了它，他连自己是谁都快忘了。'
    },
    {
      id: 'tiangui', name: '天鬼出世', pos: '仙界·灵寰界 天鬼宗', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '天鬼宗的峡谷里，血雾散开，走出来一个形体，每一只眼睛都在看。',
      startLevel: 420, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'xiaoping', next: 'poxu',
      diff: 4.2, bossAt: 0, intro: 'tiangui', outro: 'tiangui_out',
      enemies: ['lh_lingzhu', 'lh_hanbing', 'lh_xiongshou'],
      elites: ['天鬼·分魂', '凶兽'],
      mats: ['m_xianyuanshi', 'm_xuanhuang'],
      boss: { kind: 'ghost', name: '百目天鬼', hp: 88000, spd: 74, dmg: 268, r: 25, spr: 'baimu', scale: 5.8 },
      reward: { stones: 200000, items: ['t_xuanhuangs', 't_lingyingjianfu'], mats: [['m_xianyuanshi', 5], ['m_xuanhuang', 3]] },
      clearTitle: '天鬼认主',
      clearDesc: '玄黄之索缠上去，百目天鬼不再挣扎。连同那具大乘傀儡，一起收进了袖里。'
    },
    {
      // 破碎虚空（X2C88–C92）：北斗异象，天裂一线，气泡把人裹出灵寰界。
      // 这一跳是灵寰界→黑风海域的过渡，排在 tiangui 之后、wumengdao 之前。
      id: 'poxu', name: '破碎虚空·神秘气泡', pos: '仙界·灵寰界 界壁', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '北斗异象。天空裂开一道缝，缝里不是星，是一层薄薄的膜。这方世界留不住了。',
      startLevel: 420, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'tiangui', next: 'wumengdao',
      reward: { stones: 220000, items: ['t_tianwaifeidou'], mats: [['m_xianyuanshi', 6], ['m_xuanhuang', 2]] },
      clearTitle: '气泡',
      clearDesc: '气泡从虚空里浮出来，裹住一个人，慢慢往上。他还不知道，外面等着他的是什么。'
    },
    {
      // 金仙破境图（后传 X2C93–C100）：乌蒙岛，承认身份 + 三十六仙窍 + 天人有五衰。
      // 原著里韩立是在乌蒙岛外被三人围住、对方按黑风海域规矩「承认他对乌蒙岛的控制权」，
      // 他才借这个台阶不再藏；随后三十六仙窍点亮的第三十四个，天色暗了——五衰来了。
      id: 'wumengdao', name: '乌蒙岛·承认身份', pos: '仙界·黑风海域 乌蒙岛', arc: 'M',
      type: 'story', tag: '破境',
      desc: '气泡散尽时，他已站在一片陌生的海上。岛外站着三个人，等他给一个说法。',
      startLevel: 420, endLevel: 460, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      // 原著里三人围岛只为「承认身份」，没有真正交手。这里只留两名祖神随侍做威压余波，
      // 清完即收，不把这场写成另一个 Boss 图。
      trial: { label: '黑风海域·围岛', unit: '祖神随侍', tail: '规矩认下，再论其他', need: 2,
        enemies: ['xj_tianwei', 'x4_yingwei'] },
      unlock: 'poxu', next: 'chulong',
      reward: { stones: 260000, mats: [['m_xianyuanshi', 6], ['m_xuanhuang', 3]] },
      clearTitle: '金仙',
      clearDesc: '三十六仙窍尽亮，五衰扛过去了。从今往后，他不叫柳石。'
    },
    {
      // 卷二《重回仙界》最密的一段（X2C315–C345）：烛龙道第一道主百里炎闭关不出，
      // 宗门实际由欧阳奎山等十位金仙道主掌控；天庭的人（银须男子萧晋寒）借内乱插手，
      // 而韩立恰好站在白玉峰顶。轮回殿要犯、烛龙道、天庭三股势力挤在一处。
      id: 'chulong', name: '烛龙道·第一道主', pos: '仙界·烛龙道 白玉峰', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '白玉峰顶站着十位金仙道主。峰外又来了一位银须男子——天庭的人，比道主更讲规矩。',
      startLevel: 460, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'wumengdao', next: 'huijie',
      diff: 5.1, bossAt: 0, intro: 'chulong', outro: 'chulong_out',
      enemies: ['xj_lunhui', 'xj_tianwei', 'xj_daozhu'],
      elites: ['烛龙道·长老', '轮回殿·影卫'],
      mats: ['m_xianyuanshi', 'm_xuanhuang'],
      boss: { kind: 'mo', name: '萧晋寒·天庭使者', hp: 330000, spd: 92, dmg: 360, r: 28, spr: 'xiaojinhan', scale: 8.5 },
      reward: { stones: 320000, mats: [['m_xianyuanshi', 8], ['m_xuanhuang', 4]] },
      clearTitle: '烛龙道',
      clearDesc: '第一道主还在，天庭与道主们还在互相掣肘。他从峰顶退出去时，谁也没多看他一眼。'
    },
    {
      // 冥寒仙府（X2C454《相助》–C467《凝煞破境》）：渠灵的灰色灵域把韩立逼进一处定格的废墟，
      //   C456 原句「残损的亭台楼阁虽然崩裂成了无数碎片，但却没有散落一地，
      //   就仿佛被定格在了崩塌的瞬间」。
      // C464《天纵之才》里那两尊石雕（老年道士「颌下一缕山羊胡须」、宫装女子「身形竟比男子还高」）、
      //   被他随手一掌打散的白玉骨架、寄居其间的无生道人残魂，都在这一张里。
      // 「灰界」是这一章才由无生道人解释出来的概念（「天庭一直刻意隐瞒灰界的存在」），
      //   真正的灰界要到 X3C708 之后才进得去——所以这张的地名是冥寒仙府，不是灰界。
      id: 'huijie', name: '冥寒仙府·石中坐客', pos: '仙界·冥寒仙域 冥寒仙府', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '整座府邸定格在崩塌的那一刻。碎瓦悬在半空，石像立在长廊两侧，一动不动。',
      startLevel: 460, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'chulong', next: 'shijin',
      reward: { stones: 340000, mats: [['m_xianyuanshi', 8], ['m_xuanhuang', 5]] },
      clearTitle: '冥寒仙府',
      clearDesc: '一具白玉骨架散在墙根，一缕残魂从骨粉里浮起来，絮絮叨叨骂了半个时辰。'
    },
    {
      // 卷三深渊（X3C578《下探》–C602）：这一段原著里韩立是往下走，不是往外走。
      // C578 原句：「飞身落在一座突起于外的山崖平台，袖袍一挥，将散落在其上的数十具枯骨扫落，
      //   大片幽绿磷火立即飞舞半空」；他召出蟹道人、金童、白玉貔貅守在崖上——
      //   「好重的煞气……」蟹道人开口说的第一句话就是这句。
      // 韩立自己下更深处闭关，噬金仙追下来：金童替他挡了一记五彩晶矛，
      //   蟹道人提着「斩霆」战刀接战，一记「旱地升雷」劈在深渊谷底。
      id: 'shijin', name: '深渊·噬金仙', pos: '仙界·积鳞空境 深渊', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '下探近千丈，山崖平台上散着数十具枯骨。幽绿磷火顺着煞气，一点点往深渊下方飘。',
      startLevel: 460, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'huijie', next: 'xianyun',
      diff: 5.2, bossAt: 0, intro: 'shijin', outro: 'shijin_out',
      enemies: ['yj_guhai', 'x5_guibing', 'xj_shimei', 'xj_yizhou'],
      elites: ['骸骨', '傀儡'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      // 太乙境噬金仙：甲虫身、五彩晶光、钢矛般的前肢。它是这一卷里第一个「打不动」的东西。
      boss: { kind: 'beast', name: '太乙境噬金仙', hp: 400000, spd: 96, dmg: 420, r: 28, spr: 'shijin', scale: 7.6, summon: '' },
      // 原著（X3C562–564 虫兽大战 / C578–580 深渊）：同期有太乙玉仙与真灵九尾青狐
      // 一同被卷进这场厮杀，「威压远在太乙噬金仙之上」。补两只同场强敌，让深渊不再是
      // 一只怪的木桩图；金童、蟹道人是友军，不做成敌人。
      coBoss: [
        { kind: 'mo', name: '太乙玉仙', spr: 'xj_tianwei', scale: 6.8, hpMul: 0.88, dmgMul: 0.92 },
        { kind: 'beast', name: '九尾青狐·真灵', spr: 'beast4', scale: 7.2, hpMul: 0.95, dmgMul: 0.98 }
      ],
      // 原著 X3C568《夺路狂奔》/C574《濒临极限》：这一战的胜负是「甩不甩得掉」，不是打死它。
      // 替代胜利条件：撑过 75 息脱身（Boss 与同场强敌照打，打死仍按原链路结算）。
      mode: { kind: 'escape', sec: 75, tip: '别回头 · 熬过追猎', win: '甩开噬金仙 · 脱身' },
      reward: { stones: 380000, mats: [['m_xianyuanshi', 10], ['m_shijian', 2]] },
      clearTitle: '深渊',
      clearDesc: '神念囚笼碎了，可它也没能站起来。金童的嘴角还挂着血，蟹道人的刀已经卷了口。'
    },
    {
      // 闲云山·野鹤谷（X3C603《对弈》–C604《闲云野鹤》）：韩立化名「厉飞雨」在黑山仙域
      //   浮云山脉躲着炼丹的那段日子。巨石上常年坐着四个人：
      //   热火仙尊（白发老叟，金仙后期，本地中等宗门太上长老，懒，把担子丢给师弟）、
      //   段与哉（黑发老者，金仙初期，山野散修，虎口夺食一路杀出来的）、
      //   虞子期（弹琴男子，真仙后期）、景阳上人（褐衣老者，金仙后期，酿绿醅酒）。
      //   另有莫无雪（金仙初期），在清风崖上坐枯禅，一发能发上十年百年。
      // 山里立着一条规矩：「不问过往，不涉争端，不为外扰」。
      // 这一段的用处不是打——是让玩家知道韩立也有过几天不看人脸色、只下棋喝酒的日子。
      id: 'xianyun', name: '闲云山·野鹤谷', pos: '仙界·黑山仙域 浮云山脉', arc: 'M',
      type: 'market', tag: '隐居',
      shop: ['t_wushidan', 't_lvpeijiu', 'm_xianyuanshi', 'm_shijian', 'jipin', 'qiannian'],
      desc: '浮云山脉深处的一座山。山下有块大石，四个人常年坐在上面，下棋、弹琴、喝酒。',
      shopSub: '山里有条规矩：不问过往，不涉争端，不为外扰。谁犯了，当年那位散修一个人也能灭一门。',
      startLevel: 460, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'shijin', next: 'shuiyan',
      reward: { stones: 0, items: ['t_lvpeijiu'], mats: [['m_shijian', 1]] },
      clearTitle: '野鹤谷',
      clearDesc: '一壶绿醅酒换一颗五石丹，谁也不欠谁。四个人照旧下他们的棋——他在这座山里，只是个丹师。'
    },
    {
      // 水衍宫·法言天地（X3C642《不凑热闹》–C669《缘法天地间》）：弥罗老祖的遗迹。
      //   殿里那尊大头童子的石像，「身形外貌」跟当年围坐在大耳僧身边的五个人之一一样；
      //   殿后石台上刻着「法言天地」四个金篆大字——正是韩立当年透过晶壁看到的讲道之处。
      //   他听了八句半讲经，周身神通自行运转，一口气连开八处仙窍。
      //   弥罗老祖人早已不在，留下的是石台、云海，和那部《大五行幻世诀》。
      id: 'shuiyan', name: '水衍宫·法言天地', pos: '仙界·真言门遗址', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '殿里立着一尊大头童子的石像，脚边是一截被斩断的巨型石墩。殿后一座石台，四面云海无边。',
      startLevel: 460, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'xianyun', next: 'xisha',
      reward: { stones: 420000, items: ['t_fayantiandi'], mats: [['m_shijian', 3], ['m_xianyuanshi', 10]] },
      clearTitle: '法言天地',
      clearDesc: '石台上没有人。可他一站上去，身上八处仙窍自己转了起来——那句讲经，隔了这么多年还在这里。'
    },
    {
      // 灰界·洗煞雷池（X3C738《坎坷经历》–C754《天狐老祖》）：
      //   修罗城地底巨厅，四座雷池翻着青、紫、银、金四色雷光，地上遍刻阵纹；
      //   池中央一座十字木架，捆着四根粗大锁链，上头坐着九条尾巴的雪白巨狐——柳岐老祖，
      //   天狐族的道祖，被九幽族囚在这里多年。
      //   啼魂在这一段与韩立重逢（C738）：「啼魂，是你！」她当年被真仙界的人召唤飞升，
      //   却在灰界当了能呼风唤雨的那一位，还掏出一枚浣金雷珠替他破丹田禁制。
      //   追着他们进来的九幽族是鬼木（「鬼木大人」，124 次）与镇守此处的阴墟长老。
      // 这一关的正事有两件：洗去一身煞气，把那只老狐狸放下来。
      id: 'xisha', name: '灰界·洗煞雷池', pos: '仙界·灰界 修罗城', arc: 'M',
      type: 'combat', tag: '剧情战',
      desc: '地底巨厅，四座雷池翻着青、紫、银、金四色雷光。池中央的十字木架上，坐着九尾雪白的巨狐。',
      startLevel: 460, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'shuiyan', next: 'taiyi',
      diff: 5.4, bossAt: 60, intro: 'xisha', outro: 'xisha_out',
      enemies: ['jy_younu', 'jy_xiushi', 'xj_yizhou', 'x5_guibing'],
      // 硬度性格：幽奴是快攻刺客（薄、快、狠），九幽族修士是正面修士（厚）。
      // 两者 def.hp 只差 7%，开方后几乎一样；这里按角色重标，整图平均归一，不改整图难度。
      hulMap: { jy_younu: 0.80, jy_xiushi: 1.20 },
      elites: ['九幽族长老', '九幽族修士'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      // 鬼木：九幽族大罗。八张黑色符箓化八根漆黑巨兵，「每一根散发的气息，都不逊于一件入品仙器」。
      boss: { kind: 'ghost', name: '鬼木', hp: 440000, spd: 92, dmg: 440, r: 27, spr: 'guimu', scale: 8.2 },
      // 原著（X3C725–754）：鬼木、阴栝（煞雷法则大罗）、幽络（本命法则强者）三位九幽族
      // 大罗同时围住韩立一行；啼魂与柳岐老祖是友军，不做敌人。两位同场强敌按主将派生。
      coBoss: [
        { kind: 'mo', name: '阴栝', spr: 'guixiu', scale: 7.0, hpMul: 0.9, dmgMul: 0.95 },
        { kind: 'mo', name: '幽络', spr: 'assassin', scale: 6.4, hpMul: 0.82, dmgMul: 0.9 }
      ],
      // 洗煞池洗的是煞气。身上若还压着「五鬼锁魂」这类煞气封印，这一池水一并洗掉。
      reward: { stones: 480000, unseal: true, mats: [['m_xianyuanshi', 14], ['m_shijian', 4]] },
      clearTitle: '洗煞',
      clearDesc: '四色雷光熄了，煞气随着池水一寸寸退下去。木架上的锁链断开时，那只老狐狸只睁了一下眼。'
    },
    {
      // 太乙破境图（后传 X3C775《进阶太乙》）：青黑山谷遍地铁兽残尸，血汇成湖；
      // 湖心漂着精纯仙灵力凝成的白色莲苞，里面的人要拿它硬扛一劫。
      id: 'taiyi', name: '进阶太乙', pos: '仙界·青黑山谷', arc: 'M',
      type: 'story', tag: '破境',
      desc: '遍地异兽残尸，血液汇成近百里的湖。湖心漂着一朵合拢的白色莲苞。',
      startLevel: 460, endLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'xisha', next: 'dijiang',
      reward: { stones: 400000, mats: [['m_xianyuanshi', 10], ['m_xuanhuang', 6]] },
      clearTitle: '太乙',
      clearDesc: '莲苞开的时候，谷外最后一只雪蟾也倒下了。这一关不是打出来的，是熬出来的。'
    },
    {
      // 卷三《时空迷踪》前半（X3C776–C831）：韩立入魔域，入夜阳城。
      // 帝江坊是摩诃区内八座最大的坊市之一；城内所有坊市都不许驾车入内（大皇子定的规矩）。
      // 仙灵阁的采购目录上记的东西，十有八九都是时间法则之物——他在为《大五行幻世诀》备料。
      // 原著原句：「这眼球绝对不是普通太蜚独目，其中蕴含的时间力量，是他最早得到的那颗的数倍都不止」。
      id: 'dijiang', name: '帝江坊·夜阳城', pos: '仙界·魔域 摩诃区 夜阳城', arc: 'M',
      type: 'market', tag: '坊市',
      // shop 列表必须显式给：没有它 renderShop 会回退到全局 SHOP_STOCK，
      // 玩家在仙界坊市里就能买到人界的精铁短剑。
      shop: ['m_xianyuanshi', 'm_shijian', 'm_xuanhuang', 'jipin', 'huiqi', 'qiannian', 'sk_dawuxing', 'sk_zhenyan'],
      desc: '魔域最大的一座坊市。过了通济桥就不许驾车入内，这是大皇子定下的规矩。',
      shopSub: '时间法则之物在这儿论价论斤地摆着。魔域的货，比烛龙道宗门坊市还杂。',
      startLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'taiyi', next: 'xingqi',
      reward: { stones: 0, items: ['t_taifeidumu'] },
      clearTitle: '帝江坊',
      clearDesc: '一枚独目到手。魔域的规矩多，但货也真。'
    },
    {
      // 卷三中段（X3C892–C913）：五城会武、玄城、修罗场。
      // 厄脍城主停下五城会武，带进入十六强的人同探积鳞空境深处的秘境。
      // 风无尘手中有一对星器；韩立拿到的星斗盾还要用精血祭炼才认得了。
      id: 'xingqi', name: '星器·五城会武', pos: '仙界·玄城 玄斗场', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '玄斗场上的号角响过三遍。厄脍城主叫停了会武，宣布带人进积鳞空境深处的秘境。',
      startLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'dijiang', next: 'dadi',
      reward: { stones: 460000, items: ['t_xingqidun'], mats: [['m_xianyuanshi', 10], ['m_shijian', 2]] },
      clearTitle: '星器',
      clearDesc: '星器认主要用精血。刀还在鞘里，得先祭炼几天。'
    },
    {
      // 卷三高潮（X3C917《大墟》–C958《泣血阵图》）：大墟。
      // 厄脍城主带队进的秘境：一进去就是无边无际的昏黄戈壁，遍地黑黄碎石。
      // 往里有血门、五角深坑、埋骨之地、血池，最后是泣血阵图。
      // 注意 X3C957《鳞犼守门》：鳞犼是**石像**——「抬起手掌在鳞犼雕像的两根外翻的兽牙上，
      //   分别按动了两下」，四根兽齿倒退，露出洞口。它不是活物，不该写成会「掂量来人」的野兽。
      // 血池边的五座雕像则是血祭大阵的五个阵脚（X3C955/C959），被催动后通体由黑转血红、
      //   双目射出血光——这一张的「守门」按这个写。
      id: 'dadi', name: '大墟', pos: '仙界·积鳞空境 大墟', arc: 'M',
      type: 'boss', tag: '秘境战',
      desc: '一脚踏进去，五感全失，眼前漆黑。等恢复过来，脚下已是无边无际的昏黄戈壁。',
      startLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'xingqi', next: 'xiedao',
      diff: 5.4, bossAt: 0, intro: 'dadi', outro: 'dadi_out',
      enemies: ['xj_shimei', 'xj_xuechi', 'xj_linv'],
      elites: ['大墟炼尸', '血门守卫'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'beast', name: '血池·鳞犼像', hp: 420000, spd: 94, dmg: 400, r: 29, spr: 'beast4', scale: 6.2 },
      reward: { stones: 560000, mats: [['m_xianyuanshi', 14], ['m_shijian', 4]] },
      clearTitle: '大墟',
      clearDesc: '血池见了底，五座石像的鳞纹还红着。真正的门在它们身后。'
    },
    {
      // 卷三收尾（X3C989《道天大劫》）——注意：这一场劫是蟹道人的，不是韩立的。
      // 原著里蟹道人在积鳞空境的地底大殿主动迎劫，韩立只是站在看得见的地方，
      // 连近九百个玄窍都开满了，还是被余威一冲就昏迷过去。
      // 「道天大劫」这四个字在卷五还会出现一次（X5C1382），那一次才是韩立自己的。
      id: 'xiedao', name: '积鳞空境·天变了', pos: '仙界·积鳞空境 地底大殿', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '殿里金光正盛。蟹道人忽然仰起头——他好像一直在等这一刻。',
      startLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      // 这一劫是蟹道人的，韩立只是旁观。用脚本战承接天劫余威 + 黑灵傀儡的敌意，
      // 不设主 Boss、不写「韩立迎劫」，免得与 X5C1382 他自己的那场串台。
      trial: { label: '天劫余威', unit: '黑色傀儡虚影', tail: '余威散尽，再记住那片天色',
        banner: '天劫余威 · 法力不通，熬过这一场便过去', need: 3,
        enemies: ['x5_guiwu', 'xj_yizhou', 'x5_huanghun'] },
      // 原著 X3C846《冒险》法力魔气全禁、C856《打不过就跑》：这一场靠熬，不靠清怪。
      mode: { kind: 'survive', sec: 42, tip: '法力不通 · 熬过这一场', win: '天色压下来，又过去了' },
      unlock: 'dadi', next: 'jingong',
      reward: { stones: 620000, mats: [['m_xianyuanshi', 12], ['m_shijian', 4]] },
      clearTitle: '别人的劫',
      clearDesc: '这是别人的劫。他站在最近的边上，替自己记住了那个天色——灰黑是从上面压下来的，不是从地上长出来的。'
    },

    // ========================= 三(2)、卷四《大罗之争》 =========================
    // 原著密度：X4 是全书最密的一卷（全面开战）。但「密」不等于一路平推——
    // 这一卷的波形是：杀进别人的家 → 千人破阵看戏 → 退无可退 → 抢灯 → 闭关 → 买东西 → 再钻下去。
    {
      // 卷四开篇（X4C1019–C1025）：东方白以青狐族五万七千三百条人命设局，被韩立反手踩住。
      // 原著原句：「你日前无故屠戮青狐一族，全族上下五万七千三百人全部罹难，罪恶滔天，
      // 今日便是你的死期！」（X4C1022《独闯仙宫》）
      // 天阴五子各戴一枚黑玉戒指，戒面上分刻虎、鹿、熊、猿、鹰五字（X4C1024《诛五恶》）。
      id: 'jingong', name: '独闯仙宫·诛五恶', pos: '仙界·大金源仙域 金源仙宫', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '宫门大开着。他一个人走进去，像走进自己家的院子。',
      startLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'xiedao', next: 'taisui',
      diff: 5.6, bossAt: 0, intro: 'jingong', outro: 'jingong_out',
      enemies: ['x4_yingwei', 'x4_tianyin', 'xj_tianwei'],
      elites: ['金源仙宫·侍卫', '天阴五子'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'mo', name: '东方白·金源宫主', hp: 520000, spd: 98, dmg: 440, r: 30, spr: 'dongfangbai', scale: 9.4 },
      // X4C1022《独闯仙宫》：宫门外逾百仙宫修士结阵，另有五名太乙黑袍老者；
      // X4C1024《诛五恶》：天阴五子各戴一枚黑玉戒指，刻虎、鹿、熊、猿、鹰。
      // 正好五人同场，卡满 CO_MAX=5；份额压低到主将的 1/7 上下，守 TTK 带宽。
      coBoss: [
        { kind: 'mo', name: '天阴五子·虎', spr: 'mo2', scale: 6.2, hpMul: 0.15, dmgMul: 0.62 },
        { kind: 'mo', name: '天阴五子·鹿', spr: 'xuangu', scale: 6.0, hpMul: 0.15, dmgMul: 0.62 },
        { kind: 'mo', name: '天阴五子·熊', spr: 'xj_tianwei', scale: 6.4, hpMul: 0.16, dmgMul: 0.64 },
        { kind: 'mo', name: '天阴五子·猿', spr: 'ape', scale: 6.2, hpMul: 0.15, dmgMul: 0.62 },
        { kind: 'mo', name: '天阴五子·鹰', spr: 'assassin', scale: 5.8, hpMul: 0.14, dmgMul: 0.6 }
      ],
      reward: { stones: 720000, mats: [['m_xianyuanshi', 16], ['m_shijian', 3]] },
      clearTitle: '诛五恶',
      clearDesc: '五枚戒指上刻着五个字。五个人的账，他一笔一笔算完，然后推开里面那扇门。'
    },
    {
      // 太岁府（X4C1033–C1042）：秘境出世，各方云集。
      // 通天剑派副掌门雷玉策与文仲在石门前画出黑白双生的阴阳双鱼法阵，每阵需五十人催动，
      // 塔前群修千余。他们要的是岁月神灯——太岁仙尊一生心血炼出的仙器（X4C1042《破阵》）。
      id: 'taisui', name: '太岁府·各方云集', pos: '仙界·大金源仙域 太岁府', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '秘境正中是一道古朴石门，金柱刚散。门前聚了一千多人，没有一个人肯站到第一排。',
      startLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'jingong', next: 'chongchao',
      reward: { stones: 760000, mats: [['m_xianyuanshi', 16], ['m_shijian', 5]] },
      clearTitle: '千人破阵',
      clearDesc: '黑白两个法阵转起来的时候，站在阵里的那五十个人并不知道自己在替谁开门。'
    },
    {
      // 虫巢（X4C1056–C1065）：火岁萤虫一路追到底，虫群却停在洞口一步不进；
      // 里面是赤红岩浆湖、天王塑像与降魔杵，再往下是十八层囚塔和大罗鬼王。
      id: 'chongchao', name: '虫巢·大罗鬼王', pos: '仙界·大金源仙域 虫巢', arc: 'M',
      type: 'boss', tag: '秘境战',
      desc: '身后是铺天盖地的虫群，前面是一片赤红的岩浆湖。没有第三个方向。',
      startLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'taisui', next: 'suidian',
      diff: 5.8, bossAt: 0, intro: 'chongchao', outro: 'chongchao_out',
      enemies: ['x4_huosui', 'x4_yingwei', 'x5_guiwu'],
      elites: ['火岁萤虫', '十八层守卫'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'ghost', name: '大罗鬼王', hp: 620000, spd: 100, dmg: 470, r: 32, spr: 'guixiu', scale: 8.6 },
      reward: { stones: 840000, mats: [['m_xianyuanshi', 18], ['m_shijian', 5]] },
      clearTitle: '虫巢',
      clearDesc: '虫群停在洞口，一步也不敢进。他回头看了一眼，把这件事记住了。'
    },
    {
      // 岁月殿（X4C1104–C1130）：三十六柄石剑堵门 → 金甲道兵借祭坛之力 → 双灵域重合断其联系
      // → 五色融光把奇摩子从大罗一路打回太乙 → 入手神灯。天煞镇狱功正是在这一役里动用的。
      id: 'suidian', name: '岁月殿·夺灯', pos: '仙界·大金源仙域 岁月殿', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '殿门半掩，缝里透出耀眼金光。门前立着三十六柄石剑，剑尖一律朝上。',
      startLevel: 520, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'chongchao', next: 'daluo',
      diff: 6.0, bossAt: 0, intro: 'suidian', outro: 'suidian_out',
      enemies: ['x4_daobing', 'x4_yingwei', 'x5_guiwu'],
      elites: ['岁月殿·金甲道兵', '石剑残影'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'mo', name: '奇摩子', hp: 780000, spd: 104, dmg: 500, r: 32, spr: 'qimozi', scale: 10.3 },
      // 原著（X4C1119–1124）：奇摩子、黑天魔祖（「大罗境内堪称无敌」）、柳自在、石穿空
      // 同时在岁月殿夺灯。黑天、柳自在仍走续战（保既有顺序），这里把同场的太岁残灵与
      // 被提及的赤融道祖一并请出，群雄夺灯的场面就齐了。
      coBoss: [
        { kind: 'mo', name: '太岁残灵·石穿空', spr: 'xj_lunhui', scale: 8.4, hpMul: 0.8, dmgMul: 0.92 },
        { kind: 'mo', name: '赤融道祖', spr: 'xj_daozhu', scale: 9.0, hpMul: 0.95, dmgMul: 1.0 }
      ],
      extraBoss: [{ kind: 'mo', name: '黑天魔祖', hp: 720000, spd: 100, dmg: 520, r: 30, spr: 'heitian', scale: 10.4, summon: '' }, { kind: 'mo', name: '柳自在', hp: 820000, spd: 102, dmg: 540, r: 31, spr: 'liuzizai', scale: 8.8, summon: '' }],
      reward: { stones: 980000, items: ['t_suiyueshendeng'], mats: [['m_xianyuanshi', 20], ['m_shijian', 8]] },
      clearTitle: '入手神灯',
      clearDesc: '五色融光散尽的时候，一个大罗从头开始，一点一点跌回太乙。'
    },
    {
      // 大罗破境图（后传 X4C1194《进阶大罗》/ X4C1195《天人境》）：
      // 蛮荒界域，花枝洞天。银色光门二十年一动不动，一朝打开，万里云海被搅成云雾龙卷倒灌进来。
      // 重申：X3C989 那一场「道天大劫」是蟹道人的（见 xiedao），不是韩立的，两处不可混写。
      id: 'daluo', name: '进阶大罗·天人境', pos: '仙界·蛮荒界域 花枝洞天', arc: 'M',
      type: 'story', tag: '破境',
      desc: '花枝洞天的银色光门外，万里云海被搅成一道巨龙卷，从高天上垂落下来。',
      startLevel: 520, endLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'suidian', next: 'wubao',
      reward: { stones: 1100000, mats: [['m_xianyuanshi', 18], ['m_shijian', 8]] },
      clearTitle: '大罗',
      clearDesc: '二十年时间不够解释这件事。他推开的那扇门后面，是另一层东西。'
    },
    {
      // 万宝节（X4C1198–C1200）：鎏金城。与大金源仙域另外三座巨城（九元城、百造城、金源城）不同，
      // 鎏金城背后没有庞大势力，由日月盟（36 次）辖下的一批中小势力凑成的联盟自保。
      // 拍卖由日月阁（20 次）主持，规矩是：但凡攻击性仙器，一律当场试演。
      // 幽冥鬼爪（28 次）在这一场登场——啼魂想要的两件仙器之一。
      id: 'wubao', name: '鎏金城·万宝节', pos: '仙界·大金源仙域 鎏金城', arc: 'M',
      type: 'market', tag: '坊市',
      // shop 必须显式给：没有它 renderShop 会回退全局 SHOP_STOCK，仙界玩家会买到前传的东西。
      shop: ['m_xianyuanshi', 'm_shijian', 'm_xuanhuang', 'jipin', 'huiqi', 'qiannian', 'sk_tiansha', 'sk_zhenyan'],
      desc: '鎏金城没有主人。九层酒楼的雅间里坐着三个人，一个是他，另外两个不太像人。',
      shopSub: '万宝节这一个月，日月阁把仙器摆上拍卖台。攻击性仙器一律当场试演——台上那块黑石就是试的。',
      startLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'daluo', next: 'jiuyuan',
      reward: { stones: 0, items: ['t_youmingguizhua'] },
      clearTitle: '万宝节',
      clearDesc: '日月盟的地盘上没有九元观的人。所以这一个月，他过得挺像普通人。'
    },
    {
      // 卷四收尾（X4C1214–C1239）：阎罗之鼎上的「阎罗之府」四字，是他找了很久的一条线。
      // 一路追到九元城底下，是鬼阵、巨大鬼脸和鬼灵子（X4C1236–C1239）。
      // 原著细节：那张鬼脸的犬齿牙缝间，隐隐嵌着他的青竹蜂云剑。
      id: 'jiuyuan', name: '九元城·鬼阵', pos: '仙界·大金源仙域 九元城', arc: 'M',
      type: 'boss', tag: '秘境战',
      desc: '鼎身上的铭文只有四个字。为了这四个字，他一路追到了九元城的底下。',
      startLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'wubao', next: 'zaimiao',
      diff: 6.2, bossAt: 0, intro: 'jiuyuan', outro: 'jiuyuan_out',
      enemies: ['x5_guiwu', 'x5_guibing', 'x4_yingwei'],
      elites: ['鬼阵·鬼兵', '九元城守卫'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'ghost', name: '鬼灵子', hp: 880000, spd: 106, dmg: 540, r: 33, spr: 'guilingzi', scale: 9.4 },
      reward: { stones: 1300000, items: ['t_yanluozhiding'], mats: [['m_xianyuanshi', 22], ['m_shijian', 10]] },
      clearTitle: '阎罗之府',
      clearDesc: '墙上那张脸笑起来的时候很像人。笑完，把他的青竹蜂云剑也一起笑进去了。'
    },

    // ========================= 三(3)、卷五《大道归一》 =========================
    // 波形反过来用：X5 只有一场定生死，所以前面四张都得收着写——
    // 甩不掉的人 → 拆一半的自己 → 替别人抢轮回 → 收剑 → 赴约 → 然后才是宴。
    {
      // 再战妙法（X5C1250–C1258）：妙法仙尊以灵域封锁百里，端坐在形如莲花的水晶王座上追来。
      // 这一役代表着：跑了几百年的那个人，终于有一次不跑了。
      id: 'zaimiao', name: '再战妙法', pos: '仙界·大金源仙域 林间凉亭', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '银色光门在同伴身后合上。门外，方圆百里已经冻成了一片冰雪。',
      startLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'jiuyuan', next: 'zhanshi',
      diff: 6.4, bossAt: 0, intro: 'zaimiao', outro: 'zaimiao_out',
      enemies: ['x4_yingwei', 'xj_xuechi', 'x5_guiwu'],
      elites: ['九元观·影卫', '妙法座下'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'mo', name: '妙法仙尊', hp: 960000, spd: 108, dmg: 560, r: 33, spr: 'miaofa', scale: 11.0 },
      reward: { stones: 1500000, mats: [['m_xianyuanshi', 22], ['m_shijian', 10]] },
      clearTitle: '不留情面',
      clearDesc: '这一回他没有跑。跑了几百年，总得有一次把话说清楚。'
    },
    {
      // 斩尸（X5C1273）：恶尸占着地仙之躯，韩立用阴阳双鱼符阵加虚光锁链把它拆出来。
      // 膻中、百汇、丹田——这些正是恶尸改造那具躯壳的重要关隘。
      id: 'zhanshi', name: '斩尸', pos: '仙界·天霜岛 祭坛', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '坛上有两个人面对面坐着。其中一个，坐的是他的旧躯壳。',
      startLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      // X5C1273：恶尸占着旧躯壳，韩立以阴阳双鱼符阵 + 虚光锁链拆出三尸；
      // X5C1092/1098 还有水元幻阵与火元宫禁制。做成幻境脚本战，主题与「斩尸」一致。
      trial: { label: '祭坛·斩尸', unit: '幻阵恶尸', banner: '斩尸 · 站进膻中、百汇、丹田三处符位',
        tail: '三处钉满，账才算清', need: 3,
        enemies: ['x5_huanghun', 'x5_guiwu', 'xj_shimei'] },
      // 原著这一战的重点不是杀多少只：中层符阵射出的虚光锁链要一根根钉进
      // 「膻中，百汇，丹田等大穴」——「这些地方都是恶尸改造地仙之躯的重要关隘，
      // 必须先将这些地方控制起来」。所以做成三处符位轮流站桩，钉满即斩尸成。
      mode: { kind: 'seal', sec: 60, tip: '虚光锁链 · 钉住三处大穴', win: '三处钉满 · 恶尸脱壳',
        nodeSec: 5, nodeR: 72, nodeDist: 160, nodes: ['膻中', '百汇', '丹田'] },
      unlock: 'zaimiao', next: 'youming',
      reward: { stones: 1600000, mats: [['m_xianyuanshi', 22], ['m_shijian', 10]] },
      clearTitle: '斩尸',
      clearDesc: '一半留在这里做人，一半放出去做别的。从此往后，账才终于算得清楚。'
    },
    {
      // 幽冥（X5C1279–C1308）：探幽冥 → 桥上石雕 → 转轮王 → 三王 → 奈何竹 → 刑兽之怒
      // → 岛中鬼殿 → 轮回 → 骨皇 → 轮回之争 → 殿主现身。整整三十章的东西压在这一张上。
      id: 'youming', name: '幽冥·骨皇', pos: '仙界·幽冥 岛中鬼殿', arc: 'M',
      type: 'boss', tag: '秘境战',
      desc: '门楣上没有匾额，只有两扇紧闭的门。门前站着两个不太像人的东西。',
      startLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'zhanshi', next: 'leihai',
      diff: 6.6, bossAt: 0, intro: 'youming', outro: 'youming_out',
      enemies: ['x5_guiwu', 'x5_guibing', 'x5_huanghun'],
      elites: ['鬼将', '骨皇卫士'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'ghost', name: '骨皇', hp: 1150000, spd: 110, dmg: 600, r: 34, spr: 'guhuang', scale: 11.4 },
      reward: { stones: 1800000, mats: [['m_xianyuanshi', 24], ['m_shijian', 12]] },
      clearTitle: '轮回之争',
      clearDesc: '轮回大阵顶得住骨皇，不是因为阵有多强——是阵里站的那两个人，谁也没打算先走。'
    },
    {
      // 雷海（X5C1323《巨目真身》–C1326）：从古云大陆往荒澜大陆去，海域水色由青蓝转成幽黑淡紫，
      // 「一团团乌云凝聚…与海面之间的距离不过六七十丈」，雷电光柱砸落——原著里这地方就叫「雷海」，
      // 没有「无尽」这个前缀。雷夔巨兽被天道吞噬之前留下的最后一枚雷电之眼（道祖遗物）；
      // 青竹蜂云剑一柄一柄沉进雷海——后世口中玄天剑灵的开头，就在这无人看的几天里。
      id: 'leihai', name: '雷海炼剑', pos: '仙界·荒澜大陆 雷海', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '雷夔的影像散尽时，天上有门。门没开，只从里面漏出来一点威势。',
      startLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      // X5C1324：雷夔之眼里纯粹是雷电能量，没有神念意志；炼化时一头头雷夔虚影
      // 从眼中凝出、裹着金雷撞丹炉。韩立稳坐八角光盘（炉盖）上，「不能有丝毫分神，
      // 必须严格控制所有飞剑和阵图，否则一旦被雷夔冲击而出，整个八卦丹炉炸裂」。
      // 做成「护炉炼化」的脚本战：坐在炉盖上推进炼化，雷影撞炉掉炉体。
      trial: { label: '雷海·炼剑', unit: '雷夔虚影', banner: '雷海炼剑 · 稳坐炉盖，别让雷影撞炉',
        tail: '剑成，眼还在', need: 4,
        enemies: ['lh_tiangui', 'x4_tianyin', 'x5_huanghun', 'x4_yingwei'] },
      mode: { kind: 'forge', sec: 44, tip: '稳坐炉盖 · 剑守为攻，大炼玄空', win: '剑成 · 雷眼封炉',
        radius: 132, objR: 96, objRate: 13, brokeSec: 12, winBroke: '丹炉裂了 · 强撑到剑成' },
      unlock: 'youming', next: 'fuyao',
      reward: { stones: 1900000, mats: [['m_xianyuanshi', 24], ['m_shijian', 12]] },
      clearTitle: '雷海',
      clearDesc: '上一任雷之道祖被天道吞了，留下这枚眼。眼还在，人没了。'
    },
    {
      // 赴约 / 仙界大劫（X5C1327–C1332）：轮回殿主的判断是「他已斩去善尸，从大罗中期突破了后期」；
      // 水之本源道祖陈如烟（59 次）头顶生着两只龙角，把他的道侣先带走、再送回来。
      id: 'fuyao', name: '赴约·仙界大劫', pos: '仙界·龙渊仙域', arc: 'M',
      type: 'story', tag: '剧情',
      desc: '约的地方很远。来的人，比约定的多了一个。',
      startLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'leihai', next: 'shifang',
      reward: { stones: 2000000, mats: [['m_xianyuanshi', 26], ['m_shijian', 14]] },
      clearTitle: '赴约',
      clearDesc: '她把人送回来了。送去又送回这件事本身，就是一句威胁。'
    },
    {
      // 十方万仙「阵」——不是宴（X5C1355《十方万仙》–C1371《步步紧逼》）。
      // 原著：韩立与金童在龙渊仙域被四位跨界而来的道祖（东离虎、紫杉、朱颜与另一人）联手，
      //   以十方万仙阵连人带海传送到一片未知界域，「方圆百万里区域，顿时化作一片绝地」；
      //   阵以十个仙域做阵脚，「每个仙域都由数十大罗修士，数百太乙玉仙，数千金仙镇守」。
      // 「菩提宴」才是天庭那场宴（X4C1171《菩提盛宴》首现，每五百万年一次），
      //   两个名字不能互换——上一版把阵写成了宴，还让古或今坐进了阵里，两处都错。
      id: 'shifang', name: '十方万仙阵', pos: '仙界·未知界域 十方万仙阵', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '四道银光柱落下，方圆百万里化作绝地。神识往外扩，千万里外是一面空间壁垒。',
      startLevel: 580, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'fuyao', next: 'daotian',
      diff: 6.8, bossAt: 0, intro: 'shifang', outro: 'shifang_out',
      enemies: ['x5_huanghun', 'x5_guibing', 'x4_daobing', 'x4_tianyin'],
      elites: ['天庭·仙使', '天道七君座下'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'mo', name: '东离虎·道祖', hp: 1400000, spd: 112, dmg: 640, r: 35, spr: 'donglihu', scale: 12.1 },
      // 原著（X5C1355–1356）：紫杉、东离虎、朱颜三位道祖同设十方万仙阵，「每个仙域由
      // 数十大罗、数百太乙、数千金仙镇守」。三道祖仍走续战，这里补两位镇阵大罗同场，
      // 让「群仙列阵」的量级先立起来。
      coBoss: [
        { kind: 'mo', name: '镇阵大罗·左', spr: 'xj_tianwei', scale: 8.0, hpMul: 0.72, dmgMul: 0.88 },
        { kind: 'mo', name: '镇阵大罗·右', spr: 'xj_tianwei', scale: 8.0, hpMul: 0.72, dmgMul: 0.88 }
      ],
      extraBoss: [{ kind: 'mo', name: '紫杉', hp: 1250000, spd: 110, dmg: 610, r: 32, spr: 'neimen', scale: 9.8, summon: '' },
        { kind: 'mo', name: '朱颜', hp: 1250000, spd: 108, dmg: 620, r: 32, spr: 'guixiu', scale: 9.8, summon: '' }],
      reward: { stones: 2400000, mats: [['m_xianyuanshi', 30], ['m_shijian', 16]] },
      clearTitle: '破阵',
      clearDesc: '十扇天窗一扇接一扇熄了。阵破得比设阵的那四个人想的快。'
    },
    {
      // 道祖破境图（后传 X5C1382《道天大劫》）——这才是韩立自己的那一劫，与 X3C989 那场同名而不同事。
      // 原著：不是在闭关里，是在打的过程中。五股时间法则之力化为金色洪流倒灌回来，
      // 「轰」的一声，眼前金光一片，像是推开某扇大门，迈入了一个全新境界。
      // 之后他会亲手把这一层放回去（X5C1392《自由》：修为回落到大罗境巅峰）。
      id: 'daotian', name: '道天大劫', pos: '仙界·天庭', arc: 'M',
      type: 'story', tag: '破境',
      desc: '不是在闭关里，是在打着的中间。五感先走，然后是那一扇门。',
      startLevel: 580, endLevel: 640, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      // X5C1382：道天大劫不是在闭关里，是在打的过程中。灰云（勾动心魔）先来，
      // 再是红莲神雷（灭魂）。两段天劫做成脚本战，结算仍走破境图的原有账。
      trial: { label: '道天大劫', unit: '天劫雷影', tail: '门后面还有人在等',
        banner: '道天大劫 · 无法抵御，熬到门开', need: 4,
        enemies: ['x5_huanghun', 'x4_daobing', 'xj_daozhu', 'x5_guibing'] },
      // 原著 X3C989《道天大劫》：韩立「根本无法抵御」，二话不说转身飞遁，被威压击晕。
      // 这不是打赢的仗，是撑过去的劫 —— 撑过 55 息，门自己开。
      mode: { kind: 'survive', sec: 55, tip: '无法抵御 · 熬到门开', win: '劫云散 · 门后有人在等' },
      unlock: 'shifang', next: 'daoyi',
      reward: { stones: 2600000, mats: [['m_xianyuanshi', 30], ['m_shijian', 16]] },
      clearTitle: '道祖',
      clearDesc: '门后面站着的东西跟他想的不太一样。他想起的第一件事，是还有人在等他。'
    },
    {
      // 大道归一 / 夺瓶 / 伏诛（X5C1385–C1390）：三千大道居然都在掌天瓶里。
      // 混沌法则从中牵出千丝万缕的丝线，把三千大道连成一张网；韩立与时间法则相连，
      // 成了这张网里的一份子。外面古或今正在炼化那只瓶子。
      id: 'daoyi', name: '大道归一·夺瓶', pos: '仙界·天庭 小瓶世界', arc: 'M',
      type: 'boss', tag: '剧情战',
      desc: '小瓶世界里一共有三千团光。他只有一个人在里面走。',
      startLevel: 640, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      // X5C1385：三千大道都在瓶里，各色光团按五行归本源、五行归三大至尊法则（时间 / 空间 / 轮回），
      // 「最后终于所以法则合而为一，融入了那团混沌法则之中」。
      // 归一之前古或今在瓶外，隔着瓶壁打不动他；归一之后混沌护体自散 —— 这时才轮到夺瓶、伏诛。
      mode: { kind: 'merge', tip: '三千大道 · 收拢法则光团', win: '三千归一 · 混沌护体自散',
        spread: 470, orbs: ['金', '木', '水', '火', '土', '雷', '时间', '空间', '轮回'] },
      unlock: 'daotian', next: 'feiyu',
      diff: 7.0, bossAt: 0, intro: 'daoyi', outro: 'daoyi_out',
      enemies: ['x5_huanghun', 'x5_guiwu', 'x4_daobing'],
      elites: ['天道残影', '混沌化身'],
      mats: ['m_xianyuanshi', 'm_shijian'],
      boss: { kind: 'mo', name: '古或今·混沌之身', hp: 1800000, spd: 116, dmg: 700, r: 36, spr: 'guhuojin', scale: 12.8 },
      reward: { stones: 3200000, mats: [['m_xianyuanshi', 36], ['m_shijian', 20]] },
      clearTitle: '大道归一',
      clearDesc: '三千大道拧成一股的时候，站在正中间的那个人，开始不太像人了。'
    },
    {
      // 大结局（X5C1391《弃道》–C1394《飞羽（大结局）》）：四段，顺序不能乱。
      //   ① 弃道：时间法则注入瓶内，修为回落大罗巅峰。
      //   ② 自由：瓶碎、瓶灵脱困、瓶灵问「你心里还有一个遗憾」→ 想到元瑶 →
      //      给一枚透明小瓶（掌天瓶最后一丝法力），「留不住太久，快些」。
      //   ③ 无憾：先落偏到一片沙漠（「这里不是灵界」），再修正到灵界雷鸣大陆；
      //      无涯海小岛看元瑶渡飞升劫，金色古镜护住她，没有现真身；
      //      再到天南附近的无边海（当年与紫灵从罗睺腹中飞出之处）；
      //      彩霞山七玄门看少年厉飞雨练刀，弹一道黑光入其眉心；
      //      最后看见少年时的自己，虚踢一脚把掌天瓶挪了几寸——瓶子碎，通道把他卷走。
      //   ④ 飞羽：万年之后黑土仙域飞升台，接引仙使高升对着一个叫厉飞羽的青年说
      //      「那位尊讳，上韩下立」；山谷里落雪，他吹出一口气，雪花如同飞羽。
      // 上一版把③跳成「灵界 → 无边海 → 七玄门」三跳，漏了元瑶和踢瓶子两段，
      // 还把灵界雷鸣大陆和天南无边海写成了同一个地方——两界相隔，不能连写。
      id: 'feiyu', name: '飞羽', pos: '人界·天南 无边海', arc: 'M',
      type: 'story', tag: '结局',
      desc: '海风很咸。这片地方灵气匮乏，他的神魂却异常舒坦。',
      startLevel: 640, startSkills: { sword: 6, fire: 6, orb: 6, nova: 6, frost: 6 },
      unlock: 'daoyi', next: null,
      reward: { stones: 0 },
      clearTitle: '飞羽',
      clearDesc: '瓶子没有了，境界也放回去了。他用一辈子换来的，是想在回的时候还能回来。'
    }
  );

  // ========================= 四、境界层与破境关 =========================
  // 金仙：仙界第一层。原著口径是「打通周身三十六仙窍」，且每次大境界要历「天人有五衰」。
  window.REALM_LAYERS.push(
    { lv: 460, name: '金仙', hp: 72000, dmg: 3.00, atk: 1.60, spd: 0.22, skill: 'nova', note: '仙界第一层，三十六仙窍' },
    { lv: 520, name: '太乙', hp: 118000, dmg: 3.60, atk: 1.90, spd: 0.24, skill: 'sword', note: '法则入门，仙灵莲苞护体' },
    { lv: 580, name: '大罗', hp: 186000, dmg: 4.30, atk: 2.30, spd: 0.26, skill: 'nova', note: '时间法则成形，天地之间有了一处属于自己的位置（X4C1194《进阶大罗》）' },
    // 道祖：后传最后一层。原著里这一层是「借来的」——X5C1382《道天大劫》在决战中途推开，
    // X5C1392《自由》又亲手松了手，修为回落至大罗境巅峰。
    { lv: 640, name: '道祖', hp: 300000, dmg: 5.20, atk: 2.90, spd: 0.28, skill: 'nova', note: '三千大道归一，也是他最后放回原地的一层（X5C1382 / X5C1392）' }
  );

  // 天人有五衰（X2C327，24 次）：仙界四道大境界关不是凑齐就必成 —— 每逢大境界都要历一次五衰，
  // 且「前面两衰的降临与修行时间有关」（X2C328），躲不掉，只能扛。
  // 参数口径：五道衰里最多能避开 3 道（canAvoid）；每押一档仙元石，把握 +step，可避开的衰少一道。
  // 押到顶 = 必成但五道全扛；不押 = 只扛两道却要赌一把。字段含义见 game.js 的 wuRate / wuTake。
  window.BREAKTHROUGH.push({
    lv: 640, realm: '道祖', from: '大罗期',
    tip: '从大罗到道祖，不是修炼出来的，是在打的过程中被推过去的（X5C1382《道天大劫》）。' +
      '原著里五感先走，然后五股时间法则之力倒灌回来，「轰」的一声推开某扇门，迈入一个全新境界。' +
      '要提前说清楚的是：这一层他最后会亲手放回去（X5C1392《自由》）——所以这一关的衰，扛得比谁都狠。',
    items: [],
    mats: [['m_xianyuanshi', 30], ['m_shijian', 16]],
    stones: 2400000,
    chance: { min: 1 },
    // 终局关：把握给得高一点（那时他已无退路），但代价也重
    wushuai: { pay: 'm_xianyuanshi', per: 8, base: 0.60, step: 0.14, canAvoid: 3, cost: 6 },
    story: [{ id: 'shifang', name: '十方万仙阵' }],
    lines: [
      ['韩立', '（这是怎么回事……莫非我即将归墟，融入这世界了吗？）'],
      ['韩立', '（这一生自踏入修仙之途伊始，谨小慎微，不敢有一丝懈怠，到头来，终究难逃这一劫……）'],
      ['韩立', '（婉儿，对不起……）'],
      ['韩立', '（如果有来世……不如为俗世一介凡人，虽无缘长生，但却可图得天伦，又何须羡仙？）'],
      ['旁白', '周围虚空中泛起一道道金光，正是一缕缕时间法则之力，迅疾无比地朝着他的身体汇聚而来。'],
      ['旁白', '这五股时间法则之力，是他苦修多年的大五行幻世诀。失去的，重新得来。'],
      ['旁白', '五股时间法则之力在他体内疯狂运转，如狂风巨浪，荡涤全身。'],
      ['旁白', '大五行幻世诀的口诀从他脑海流淌而过，对于这门功法的认知，前所未有的深刻。'],
      ['旁白', '"轰"的一声，眼前金光一片，仿佛推开某扇大门，迈入了一个全新境界。']
    ]
  });

  window.BREAKTHROUGH.push({
    lv: 580, realm: '大罗', from: '太乙期',
    tip: '从太乙到大罗，靠的是「时间法则」——不是把力量堆上去，是让力量成形。' +
      '原著里这一关是闷出来的：花枝洞天的银色光门二十年不响，一响就把万里云海搅成了龙卷（X4C1194《进阶大罗》）。' +
      '注意：X3C989 那一场《道天大劫》是蟹道人的，不是韩立的，两处不可混写。',
    items: [],
    mats: [['m_xianyuanshi', 18], ['m_shijian', 8]],
    stones: 980000,
    chance: { min: 1 },
    wushuai: { pay: 'm_xianyuanshi', per: 6, base: 0.55, step: 0.15, canAvoid: 3, cost: 4 },
    story: [{ id: 'suidian', name: '仙界·岁月殿' }],
    lines: [
      ['旁白', '蛮荒界域，一片浓雾缭绕的山脉上空，一道道五彩惊雷炸裂不停，天地之间轰鸣不断。'],
      ['旁白', '天幕高处的万里云海被一股强大无比的力量搅动，化作一道巨大的云雾龙卷从高空垂落。'],
      ['旁白', '银色光门大开，汹涌而来的天地元气如蛟龙过境，发出阵阵龙吟般的巨大声响。'],
      ['小白', '这才不过区区二十年，就要突破到大罗境界了，这也太厉害了……'],
      ['旁白', '花枝空间内也是风云激变。空间竹林"簌簌"抖动，根根灵竹之上亮起光芒。'],
      ['旁白', '灵药园里，久未出苗的灵种破土而出，尚未开花的灵药绽放花瓣。'],
      ['旁白', '种着金莲的水池如同沸腾一般剧烈起伏，表面冒出一个个硕大的水泡。'],
      ['韩立', '（二十年前连想都不敢想的东西，今天就在门里面。）'],
      ['旁白', '"轰"的一声。云龙散了，山门还是那座山门。']
    ]
  });

  window.BREAKTHROUGH.push({
    lv: 520, realm: '太乙', from: '金仙期',
    tip: '从金仙到太乙，靠的是「法则」二字——不是把力量堆上去，是让力量有形（X2C464 灰界《天纵之才》）。' +
      '原著里这一关是熬出来的：精纯仙灵力凝成的白色莲苞裹着人身，谷外几百头异兽轮番冲击（X3C775《进阶太乙》）。' +
      '天人有五衰（X2C327）：前两道衰与修行时间有关，躲不掉；能避的只有后三道，且押得越多避得越少。',
    items: [],
    mats: [['m_xianyuanshi', 10], ['m_xuanhuang', 6]],
    stones: 420000,
    chance: { min: 1 },
    wushuai: { pay: 'm_xianyuanshi', per: 5, base: 0.60, step: 0.14, canAvoid: 3, cost: 3 },
    story: [{ id: 'xisha', name: '仙界·灰界 修罗城 洗煞雷池' }],
    lines: [
      ['旁白', '青黑山谷里，遍地是支离破碎的异兽残尸。'],
      ['旁白', '乌黑的血液到处横流，汇成一片方圆近百里的血湖，浮尸无数。'],
      ['旁白', '湖心漂着一朵白色莲苞，叶瓣合拢。精纯的仙灵力在瓣上流转。'],
      ['韩立', '（要用它硬扛一劫。扛过去，就是太乙。）'],
      ['旁白', '谷外，蟹道人的长刀还滴着血。石穿空浑身浴血，符箓与阵盘都已耗尽。'],
      ['石穿空', '（还能撑多久。）'],
      ['旁白', '一只百丈之巨的白色雪蟾跃入高空，螺旋状的极寒风暴喷涌而出。'],
      ['旁白', '莲苞一瓣一瓣地开。血湖在抖，山谷在响。'],
      ['韩立', '（这一关不是打出来的，是熬出来的。）'],
      ['旁白', '莲苞完全绽开时，谷外最后一只雪蟾也倒了下去。']
    ]
  });

  window.BREAKTHROUGH.push({
    lv: 460, realm: '金仙', from: '真仙期',
    tip: '从真仙到金仙，靠的是打通周身三十六仙窍，再以法则之力撑住仙窍（X2C151《重水雷珠》）。' +
      '但每逢大境界，天人都要历一次「五衰」（X2C327《天人有五衰》）——躲不掉，只能扛过去。',
    items: [],
    mats: [['m_xianyuanshi', 6], ['m_xuanhuang', 3]],
    stones: 260000,
    chance: { min: 1 },
    // 金仙是仙界第一道大境界，也是他第一次历完整的五衰（原著就写在这一段：三十六仙窍亮到
    // 第三十四个时天色暗了）。给得宽松些：把握起点高、代价轻。
    wushuai: { pay: 'm_xianyuanshi', per: 3, base: 0.65, step: 0.12, canAvoid: 3, cost: 2 },
    story: [{ id: 'poxu', name: '灵寰界·破碎虚空' }],
    lines: [
      ['韩立', '（三十六仙窍，一个一个亮。亮到第三十四个，天色暗了。）'],
      ['旁白', '五衰。第一道衰来时，他听见了自己牙齿的声音。'],
      ['韩立', '（扛过去。飞升过来那一次，我都扛过来了。）'],
      ['旁白', '第二道衰落下时，海面上的水幕一寸寸碎成白沫。'],
      ['旁白', '五衰尽处，仙窍圆满。金仙二字，落在他身上。'],
      ['韩立', '（灵寰界也好，仙界也罢——从今往后，我不叫柳石。）']
    ]
  });

  // 破境门一律按原著境界次序定序：真仙 → 金仙 → 太乙 → 大罗 → 道祖
  //（仙界篇设定；游戏里对应 Lv420 / 460 / 520 / 580 / 640）。
  // 上面四道门是按「回望终局」的落笔顺序倒着 push 的（640→580→520→460），但
  // BREAKTHROUGH 是全局按等级递增被遍历的：洞府「进阶」页按数组顺序渲染，
  // 「当前该破哪一关」也取数组里第一个未过的关。写反了，玩家在真仙期一进进阶页
  // 先看见的是「大罗期 → 道祖」，默认展开的也是终局关，真正该走的
  //「真仙期 → 金仙」反倒压在最底下。此处统一按 lv 升序定序，数据文件的书写顺序
  // 从此不再影响任何界面与判定；后面若再有关卡乱序 push，game.js 的渲染层还会再排一次兜底。
  window.BREAKTHROUGH.sort((a, b) => (a.lv || 0) - (b.lv || 0));

  // ========================= 五、仙界功法（卷一两门） =========================
  // 逆丹诀 X1C32（4 次）、小挪移空间术 X1C51（2 次）。
  window.SKILLS.push(
    { id: 'niandan', name: '逆丹诀', icon: '🔄', max: 6, minLv: 420, type: 'passive',
      effect: { xpMul: 0.06 },
      desc: '逆丹诀（X1C32）：灵界偶得的一门偏门秘术，能将丹药逆向炼制、分解——推不出丹方，却能辨出所用药材；服丹时每层约半成把握把这一枚原样倒炼回来，一枚不耗' },
    { id: 'nuoyi', name: '小挪移空间术', icon: '✨', max: 6, minLv: 420, type: 'passive',
      effect: { spd: 0.14, armor: 0.05 },
      desc: '小挪移空间术（X1C51/52）：冷焰宗长老借小挪移虚灵盘布下的空间挪移之术，银霞罩住百余丈，人便被摄到别处；石穿空手里的小挪移转轮盘也是同一路短距传送（X3C724）' },
    // 大五行幻世诀（X3C642，198 次）：卷三主角功法。有时间法则之物相助，修炼速度能快上数倍。
    { id: 'dawuxing', name: '大五行幻世诀', icon: '☯️', max: 6, minLv: 460, type: 'passive',
      effect: { dmg: 0.22, maxhp: 260 },
      desc: '弥罗老祖所留的真言门最高秘典（X3C674）：以《须弥感应篇》为总纲，将真言化轮经、幻辰宝典、水衍四时诀、东乙枯荣经、断时流火集五部时间功法合而为一（X3C795/796）' },
    // 真言化轮经（X2C197，1218 次）：仙界最常见也最重的根本经文。
    { id: 'zhenyan', name: '真言化轮经', icon: '☸️', max: 6, minLv: 420, type: 'passive',
      effect: { maxhp: 340, armor: 0.12 },
      desc: '真言门的时间功法（X2C197）：以凝练真言宝轮为第一关，九成修炼者都卡在这儿；修到第三重始能领悟时间法则。真言门另辟蹊径仿铸宝轮实物，改称《无相真轮经》' },
    // 天煞镇狱功（150 次）：五件时间法则具象之物融成一记五色融光之后，
    // 韩立就是凭着它与真灵血脉同转，变作三头六臂的神魔形态，一拳一爪取了奇摩子（X4C1128）。
    { id: 'tiansha', name: '天煞镇狱功', icon: '⛓️', max: 6, minLv: 520, type: 'passive',
      effect: { dmg: 0.26, maxhp: 320 },
      desc: '天煞镇狱功（X3C890）：共十二层，可打通四百五十处玄窍，并载有彻底炼化真灵血脉之法；真灵血脉同转、以气血之力化形，人身便化作三头六臂（X3C988）' },
    // ===== Y 版补遗：原著有、此前漏做的仙界十三门（X1–X5） =====
    // 小北斗星元功 X1C38 章名（46 命中）：冷焰宗玉简所载炼体功法，韩立在灵寰界修的那一门
    { id: 'xiaobeidou', name: '小北斗星元功', icon: '⭐', max: 6, minLv: 420, type: 'passive',
      effect: { maxhp: 180, armor: 0.06 },
      desc: '冷焰宗玉简所载的炼体功法（X1C38）：引北斗星力入体、一窍一窍地开。韩立在灵寰界失了法力，就是从这一门重新练起' },
    // 大周天星元功 X2C295 章名（93 命中）：冷焰老祖所留石板，小北斗星元功的完整篇
    { id: 'dazhoutian', name: '大周天星元功', icon: '🌌', max: 6, minLv: 420, type: 'passive',
      effect: { maxhp: 300, armor: 0.10 },
      desc: '冷焰老祖所留的上半部星元功法石板（X2C295），后于幽寒宫取回下半部玉简才凑齐全篇（X2C400/444）：小北斗只开一隅，大周天才把周天星辰之力尽数纳入窍中，肉身脱胎换骨' },
    // 玄煞暝灵功 X2C466（19 命中）：炼煞气开仙窍
    { id: 'xuanming', name: '玄煞暝灵功', icon: '🌘', max: 6, minLv: 460, type: 'passive',
      effect: { dmg: 0.10, maxhp: 150 },
      desc: '从老道处得来的偏门煞气功法（X2C466）：引煞气入体、汇成洪流冲击仙窍，快是快，痛楚也成倍增长（X3C581/582）' },
    // 羽化飞升功 X3C856（60 命中）：专炼双腿玄窍
    { id: 'yuhua', name: '羽化飞升功', icon: '🕊️', max: 6, minLv: 520, type: 'passive',
      effect: { spd: 0.10, maxhp: 240 },
      desc: '专炼双腿玄窍的功法（X3C856）：两腿窍门一开，身轻如羽、一步跨出便是半空；名字起得大，修起来是实打实的苦功' },
    // 大力金刚诀 X3C876（22 命中）：专炼双臂玄窍
    { id: 'dalijingang', name: '大力金刚诀', icon: '💪', max: 6, minLv: 520, type: 'passive',
      effect: { armor: 0.10, maxhp: 260 },
      desc: '专炼双臂玄窍的功法（X3C876）：双臂窍门一开，拳掌便有千钧之力，硬接法宝也不吃亏' },
    // 神念囚笼 X3C580（32 命中）：炼神术第四层神通，神念凝成囚笼困敌
    { id: 'shennianqiu', name: '神念囚笼', icon: '🔮', max: 6, minLv: 460, type: 'ranged',
      atk: { kind: 'homing', base: 48, perLv: 18, cd: 2.8, countBase: 1, countPerLv: 0.34, range: 540, life: 2.4, vfx: 'soul', stun: 1.2 },
      desc: '炼神术第四层修成的神通（X3C580）：神念离体凝成一座无形囚笼，兜头罩下；人还站着，神念已被困在笼里挣不出来' },
    // 通天剑阵 X4C1068（64 命中）：太岁府所得阵图，剑阵通天
    { id: 'tongtian', name: '通天剑阵', icon: '🗡️', max: 6, minLv: 520, type: 'aura',
      atk: { kind: 'orbit', base: 46, perLv: 18, rad: 92, countBase: 5, countPerLv: 0.5, cdHit: 0.32, vfx: 'swordarray' },
      desc: '太岁府阵图所载的剑阵（X4C1068）：剑光层层叠起、上冲如虹，故名通天。人立阵中，四面八方都是剑' },
    // 不朽金云 X4C1148（15 命中）：真言门第一防护神通
    { id: 'buxiu', name: '不朽金云', icon: '☁️', max: 6, minLv: 520, type: 'aura',
      atk: { kind: 'orbit', base: 40, perLv: 15, rad: 58, countBase: 0, countPerLv: 1, cdHit: 0.4, vfx: 'goldcloud' },
      desc: '真言门诸多神通中防护第一（X4C1148）：一朵金云悬在身周，万邪不侵、诸法不破，须时间功法足够深厚才驾驭得住；金云绕身，近身者撞上云气也要吃亏' },
    // 真言转灵法 X4C1158（9 命中）：真言门功法，转灵化力
    { id: 'zhuanling', name: '真言转灵法', icon: '🔄', max: 6, minLv: 520, type: 'passive',
      effect: { xpMul: 0.10, dmg: 0.08 },
      desc: '弥罗老祖所传的秘术（X4C1158）：以神魂之力为媒介，用自身的一种法则之力模拟另一种法则之力；经念得越熟，转得越快' },
    // 五雷正法真经 X4C1123/1157（19 命中）：诸天雷法总纲
    { id: 'wulei', name: '五雷正法真经', icon: '⚡', max: 6, minLv: 520, type: 'ranged_aoe',
      atk: { kind: 'thunder', base: 110, perLv: 36, cd: 2.2, countBase: 2, countPerLv: 0.34, range: 660, vfx: 'thunder' },
      desc: '黑天魔祖所赠的雷法真经（X4C1123）：此界诸天雷法的总纲，蕴含无上雷道法则；一经催动，数道天雷齐落，专劈邪魔外道' },
    // 都天神雷 X4C1191（19 命中）：青竹蜂云剑雷力进阶
    { id: 'dutian', name: '都天神雷', icon: '🌩️', max: 6, minLv: 520, type: 'ranged_aoe',
      atk: { kind: 'thunder', base: 140, perLv: 45, cd: 2.6, countBase: 2, countPerLv: 0.34, range: 680, vfx: 'thunder' },
      desc: '青竹蜂云剑重炼之后，剑内雷电法则大增，进化成三十六天雷中的都天神雷（X4C1191）——传闻是三十六天雷里破坏力最强的一种，足可毁灭一切' },
    // 灭时神光 X4C1151：时间法则的攻杀神通
    { id: 'mieshi', name: '灭时神光', icon: '⏳', max: 6, minLv: 520, type: 'ranged',
      atk: { kind: 'beam', base: 120, perLv: 40, cd: 2.4, countBase: 1, countPerLv: 0.34, range: 560, pierceBase: 3, life: 1.4, vfx: 'time' },
      desc: '时间法则凝成的攻杀神通（X4C1151）：神光过处，光阴如被削去一截；光不烈，却让人避无可避' },
    // 大五行灭绝拳 X5C1331（9 命中）：五行之力汇成一记金色巨拳
    { id: 'wujiemie', name: '大五行灭绝拳', icon: '✊', max: 6, minLv: 580, type: 'ranged_aoe',
      atk: { kind: 'burst', base: 280, perLv: 100, cdBase: 4.4, cdPerLv: 0.3, cdMin: 2.4, radBase: 130, radPerLv: 18, range: 9999, vfx: 'fist' },
      desc: '五行之力汇于一拳的神通（X5C1331）：金木水火土五色归一，凝成一只金色巨拳砸下；拳落之处，五行俱灭' }
  );

  // 灵界 / 仙界功法的属性（原著明写的那几门）——
  // skills.js 的 stampSkillAttr 只在人界 45 门加载时跑过；这两卷是后 push 进来的，漏了挂属性，
  // 结果金罡灭魔神雷「专劈魔道」却吃不到雷克魔的 1.5 倍、剑阵与念剑诀也不算剑、神念囚笼不算神识。
  (function stampLateAttrs() {
    const T = {
      // 雷法：祭雷术 / 金罡灭魔神雷 / 五雷正法真经 / 都天神雷，雷克魔、煞、阴、血
      jilei: 'lei', jingang2: 'lei', wulei: 'lei', dutian: 'lei',
      // 青元剑诀一脉的剑阵与念剑诀
      chunli: 'jian', nianjian: 'jian', tongtian: 'jian',
      // 神念囚笼是炼神术第四层的神识神通
      shennianqiu: 'shen',
      // 不朽金云：防护金光，金光压阴物
      buxiu: 'guang',
      // 逆灵真阴大法：真阴之气倒卷成域
      niling: 'yin'
    };
    for (const s of window.SKILLS) {
      const a = T[s.id]; if (!a) continue;
      s.attr = a; if (s.atk) s.atk.attr = a;
    }
  })();

  window.ITEMS.push(
    { id: 'sk_niandan', name: '逆丹诀·法诀', rarity: 4, icon: '📕', req: 420, teach: 'niandan',
      desc: '习得《逆丹诀》（X1C32）。灵界偶得的一门偏门秘术，能倒炼丹药、辨其药材' },
    { id: 'sk_nuoyi', name: '小挪移空间术·法诀', rarity: 4, icon: '📕', req: 420, teach: 'nuoyi',
      desc: '习得《小挪移空间术》（X1C51《小挪移空间术》）。挪一步，换个地方' }
  );

  window.ITEMS.push(
    { id: 'sk_dawuxing', name: '大五行幻世诀·法诀', rarity: 5, icon: '📜', req: 460, teach: 'dawuxing',
      desc: '习得《大五行幻世诀》（X3C642《不凑热闹》）。真言门遗迹中所求的最高秘典' },
    { id: 'sk_zhenyan', name: '真言化轮经·法诀', rarity: 5, icon: '📕', req: 420, teach: 'zhenyan',
      desc: '习得《真言化轮经》（X2C197《真言化轮经》，1218 次）。仙界人人都念的那部经' },
    { id: 'sk_tiansha', name: '天煞镇狱功·法诀', rarity: 5, icon: '📕', req: 520, teach: 'tiansha',
      desc: '习得《天煞镇狱功》（X3C890《天煞镇狱功》）。可开四百五十处玄窍，化三头六臂（X3C988）' },
    // ---- Y 版补遗：仙界十三门法诀 ----
    { id: 'sk_xiaobeidou', name: '小北斗星元功·玉简', rarity: 4, icon: '📕', req: 420, teach: 'xiaobeidou',
      desc: '习得《小北斗星元功》（X1C38《小北斗星元功》，46 次）。冷焰宗炼体玉简' },
    { id: 'sk_dazhoutian', name: '大周天星元功·石板', rarity: 5, icon: '📜', req: 420, teach: 'dazhoutian',
      desc: '习得《大周天星元功》（X2C295《大周天星元功》）。冷焰老祖所留上半部石板，下半部在幽寒宫（X2C400）' },
    { id: 'sk_xuanming', name: '玄煞暝灵功·法诀', rarity: 5, icon: '📕', req: 460, teach: 'xuanming',
      desc: '习得《玄煞暝灵功》（X2C466）。从老道处得来的偏门煞气功法，引煞冲窍' },
    { id: 'sk_yuhua', name: '羽化飞升功·法诀', rarity: 5, icon: '📕', req: 520, teach: 'yuhua',
      desc: '习得《羽化飞升功》（X3C856，60 次）。专炼双腿玄窍' },
    { id: 'sk_dalijingang', name: '大力金刚诀·法诀', rarity: 5, icon: '📕', req: 520, teach: 'dalijingang',
      desc: '习得《大力金刚诀》（X3C876，22 次）。专炼双臂玄窍' },
    { id: 'sk_shennianqiu', name: '神念囚笼·法诀', rarity: 5, icon: '📕', req: 460, teach: 'shennianqiu',
      desc: '习得神念囚笼（X3C580，32 次）。炼神术第四层神通，神念化笼困敌' },
    { id: 'sk_tongtian', name: '通天剑阵·阵图', rarity: 5, icon: '📜', req: 520, teach: 'tongtian',
      desc: '习得《通天剑阵》（X4C1068，64 次）。太岁府所得阵图，剑光上冲如虹' },
    { id: 'sk_buxiu', name: '不朽金云·法诀', rarity: 5, icon: '📕', req: 520, teach: 'buxiu',
      desc: '习得《不朽金云》（X4C1148，15 次）。真言门第一防护神通' },
    { id: 'sk_zhuanling', name: '真言转灵法·法诀', rarity: 5, icon: '📕', req: 520, teach: 'zhuanling',
      desc: '习得《真言转灵法》（X4C1158，9 次）。真言门转灵化力之法' },
    { id: 'sk_wulei', name: '五雷正法真经·雷卷', rarity: 5, icon: '📕', req: 520, teach: 'wulei',
      desc: '习得《五雷正法真经》（X4C1123/1157，19 次）。诸天雷法总纲' },
    { id: 'sk_dutian', name: '都天神雷·雷诀', rarity: 5, icon: '📕', req: 520, teach: 'dutian',
      desc: '习得都天神雷（X4C1191，19 次）。青竹蜂云剑雷力推到极处的神通' },
    { id: 'sk_mieshi', name: '灭时神光·法诀', rarity: 5, icon: '📕', req: 520, teach: 'mieshi',
      desc: '习得灭时神光（X4C1151）。时间法则凝成的攻杀神通' },
    { id: 'sk_wujiemie', name: '大五行灭绝拳·法诀', rarity: 5, icon: '📕', req: 580, teach: 'wujiemie',
      desc: '习得大五行灭绝拳（X5C1331，9 次）。五行归一，凝成金色巨拳' }
  );

  // 功法出处：卷一通关给；天煞镇狱功从岁月殿（X4C1128）出来
  // Y 版补遗十三门：按原著卷次落在对应图上（X1C38 灵寰界、X2C295 仙域、X3 太乙、X4 大罗、X5 金仙）
  const GIVE = {
    lingyan: ['sk_niandan', 'sk_xiaobeidou'], tiangui: 'sk_nuoyi', suidian: 'sk_tiansha',
    xiedao: 'sk_dazhoutian', dijiang: 'sk_xuanming', xingqi: 'sk_yuhua', shifang: 'sk_dalijingang',
    chongchao: 'sk_shennianqiu', youming: 'sk_tongtian', zaimiao: 'sk_buxiu', zhanshi: 'sk_zhuanling',
    jiuyuan: 'sk_wulei', wubao: 'sk_dutian', daoyi: 'sk_mieshi', feiyu: 'sk_wujiemie'
  };
  for (const mid in GIVE) {
    const m = window.MAPS.find(x => x.id === mid);
    if (!m) continue;
    m.reward = m.reward || {};
    const gs = Array.isArray(GIVE[mid]) ? GIVE[mid] : [GIVE[mid]];
    m.reward.items = (m.reward.items || []).concat(gs);
  }

  // ========================= 六、对白 =========================
  window.MAP_STORIES.linghuan = [
    ['旁白', '灰白的荒地。遍地石头，漫天黄尘。骄阳悬空，炙烤着大地。'],
    ['旁白', '一个六七岁的女童在跑。鹅黄罗衣，头上两个小髻，右手攥着一只巴掌大的拨浪鼓。'],
    ['旁白', '鼓面一转，一线青光飞出，落在草丛上。草丛动了动，射出五六条青蛇。'],
    ['旁白', '后方十余丈，尘土飞扬，一个提朴刀的虬髯大汉追了上来。'],
    ['柳乐儿', '妖孽，哪里跑！'],
    ['旁白', '草丛深处还躺着一个人，身上盖着破布，一动不动。他醒着，只是不想动。'],
    ['旁白', '带刀的人搜了一圈，只找到一地青蛇，没有再往深处看。'],
    ['柳乐儿', '（石头哥哥今天不能被找到。）'],
    ['旁白', '远处的号角响了起来。不是一个人，是一整支队伍。'],
    ['柳乐儿', '（不好。族里出事了。）'],
    ['旁白', '她回头看了一眼草丛，还是走了。破布底下的人，一直没睁眼。']
  ];

  window.MAP_STORIES.suxing = [
    ['旁白', '他醒过来的时候，头疼得像被人从后面敲过。'],
    ['韩立', '（我是谁。灵寰界。冷焰宗。都不是我的东西。）'],
    ['旁白', '记忆像碎掉的镜子，一片一片自己浮上来。'],
    ['韩立', '（我想起来了……）'],
    ['韩立', '（是了，我想起来……我……我是韩立，人族第一修士，灵界第一大乘！）'],
    ['旁白', '话一出口，他自己先愣住了。这句话，好像不是第一次在心里说。'],
    ['韩立', '（飞升过。我飞升过。可我怎么会躺在这里。）'],
    ['韩立', '（……不。先想清楚我是谁，再说旁的。）'],
    ['旁白', '屋外，拨浪鼓的声音又响起来了。一下，两下。'],
    ['柳乐儿', '石头哥哥，你醒了吗？'],
    ['韩立', '（石头哥哥。她叫我石头哥哥。）'],
    ['韩立', '（这个名字，先用着。）']
  ];

  window.MAP_STORIES.lingyan = [
    ['旁白', '灵焰山脉，通易谷。冷焰宗的藏经阁嵌在崖壁上，禁制一层套一层。'],
    ['韩立', '（逆丹诀，先天紫气。要拿，就一次拿够。）'],
    ['旁白', '瞒天过海，偷梁换柱。阁里的玉简被换成废石，等禁制被人碰过，人才发觉少了东西。'],
    ['旁白', '一团金光从崖顶压下来。是冷焰老祖的神念所化虚影。'],
    ['冷焰老祖', '这些都是本宗的秘传功法玉简，怎会都落在你手里！大胆，也敢和老夫平辈论交！'],
    ['韩立', '（一具虚影而已。撞上去，先碎的是它。）'],
    ['旁白', '金色光柱撞在无形波纹上，层层碎裂。虚空晃了晃，又平了。'],
    ['冷焰老祖', '怎……怎么可能？阁下是谪仙？'],
    ['韩立', '韩某因为一些缘故，偶然流落到这灵寰界，对于贵宗并无恶意。'],
    ['韩立', '不过我此刻有伤在身，手中又没有合适的丹药，才到贵宗拿了一些典籍，想要参详一二的。'],
    ['冷焰老祖', '流落？有伤在身？'],
    ['韩立', '（伤是真的。谪仙的身份也是真的。但有伤在身的谪仙，和一个元婴修士，价钱差得很远。）'],
    ['旁白', '这件事没有下文。冷焰宗要的只是台阶，他给的也正是台阶。'],
    ['韩立', '（得走了。这地方藏不住多久。）']
  ];
  window.MAP_STORIES.lingyan_out = [
    ['旁白', '典籍到手，他一步没停地往谷外退。宗内护法追了半程，撞上那道无形的界壁，闷哼着退了回去。'],
    ['韩立', '（一具虚影能撞碎，十几个真人呢？不知道。）'],
    ['旁白', '他不知道的是，那道光柱撞碎之后，冷焰老祖在祖殿里坐了整整一夜。']
  ];

  window.MAP_STORIES.xiaoping = [
    ['旁白', '袖中忽然一热。'],
    ['韩立', '（什么——）'],
    ['旁白', '他摸出来的是一只巴掌大的青瓶。瓶身墨绿灵纹，一道道亮着。'],
    ['韩立', '（掌天瓶。）'],
    ['韩立', '（它回来了。）'],
    ['旁白', '瓶口朝上，一片青光升起又落下。三滴绿色液体凝在瓶底。'],
    ['韩立', '（一路走到这里，我把最后一点东西都丢了。原来是这个。）'],
    ['韩立', '（丢了它，我连自己是谁都快忘了。）'],
    ['旁白', '他把瓶子贴额收好。这东西不能让任何人看见——在灵寰界，它比他的命值钱。'],
    ['柳乐儿', '石头哥哥，你今天捡到什么了？'],
    ['韩立', '（这丫头。）'],
    ['韩立', '（捡到一件不能告诉你的东西。）']
  ];

  window.MAP_STORIES.tiangui = [
    ['旁白', '黑雾散开一线，百目天鬼从里面走出来。每一只眼睛，都在看。'],
    ['韩立', '（不能看它的眼。看一眼，魂就散一半。）'],
    ['旁白', '玄黄之索自袖中飞出，缠上那具躯体；灵婴剑符一化为三道，钉住它的退路。'],
    ['旁白', '那东西挣了七下，第八下不动了。'],
    ['韩立', '（认主。）'],
    ['旁白', '认主之后，它缩成一只巴掌大的黑虫，落在掌心。'],
    ['旁白', '连那具大乘级的傀儡也一并收了。涅槃圣体一开，肩上的伤自己合上。'],
    ['韩立', '（伤没好，但至少不漏了。）'],
    ['旁白', '远处有人在喊：在那边！追！'],
    ['旁白', '银月那边也出了变故。消息传到一半就断了。'],
    ['韩立', '（先出去。账，留着以后算。）']
  ];
  window.MAP_STORIES.tiangui_out = [
    ['旁白', '收尾时顺手捡到的两件异宝：一件银色鳞片，一件青铜小瓶。'],
    ['旁白', '鳞片上的古文他认得——那是一句邀约。'],
    ['韩立', '（又是这玩意儿。它到底是谁的。）'],
    ['旁白', '他没时间细看。天上已经裂了。']
  ];

  window.MAP_STORIES.chulong = [
    ['旁白', '白玉峰顶，十名金仙道主分坐两侧。呼言道人与云霓站在人群里，脸色都变了。'],
    ['旁白', '一个银须男子从虚空里走了出来，身后还跟着人。'],
    ['萧晋寒', '烛龙道第一道主，百里炎。仙界的秩序，不该由你们来破。'],
    ['旁白', '百里炎被困在阵中，看着狼狈，底子却一点没伤——他只是闭关太久，出来时天庭的人已经站在峰顶。'],
    ['韩立', '（十位金仙道主，加一个天庭的。烛龙道这是内乱，被人顺手插了一脚。）'],
    ['旁白', '更远处有影卫在动，来路很杂——轮回殿的悬赏，烛龙道的人，天庭的差，最后全搅到了一座峰上。'],
    ['韩立', '（我认得这股气息。轮回殿，那伙被天庭追着跑的人。）'],
    ['旁白', '百里炎是烛龙道第一道主，修为最高，却常年闭关不管事；真正掌控宗门和资源的是那十位道主。'],
    ['萧晋寒', '今日之事，与道友无关，站远些。'],
    ['韩立', '（我站哪儿都不要紧。要紧的是——别挡我的路。）']
  ];
  window.MAP_STORIES.chulong_out = [
    ['旁白', '第一道主还在，阵还在，天庭的人还在。'],
    ['旁白', '他从峰顶退出去的时候，没有一个人多看他一眼。'],
    ['韩立', '（烛龙道欠下的账，自有人来收。我只记住谁在峰上、谁没在峰上。）'],
    ['韩立', '（冥寒仙府。该去见见那位坐客了。）']
  ];
  window.MAP_STORIES.huijie = [
    ['旁白', '整座府邸定格在崩塌的那一刻。碎瓦悬在半空，一盏也没有落下来。'],
    // 原著（X2C392）：三人假扮散修混进冥寒仙府——「假扮成三名散修潜入」「暴露的可能性更大」。
    ['旁白', '三个人一路假扮散修，贴着残破禁制往里走。走错一步，身份就露了。'],
    ['旁白', '长廊两侧立着石像。一尊老年道士，颌下一缕山羊胡须，道袍褶皱，衣袂飘摇。'],
    ['旁白', '一尊宫装女子，身形竟比男子还高，面容不俗，只是线条硬朗，英姿勃发。'],
    ['韩立', '（换上合体甲胄，倒更衬这身段。）'],
    ['旁白', '他随手一掌，罡气把墙根一具莹白如玉的骨架打得散架，摔在墙上。'],
    ['无生道人', '哎呦喂……你个混小子，一巴掌就把道爷这副骨头打成了齑粉。'],
    ['韩立', '（骨粉里浮起一缕残魂。模样身形，跟廊下那尊石像一模一样。）'],
    ['无生道人', '小子你听好了，道爷便是无生剑宗的创派祖师，无生道人是也。'],
    ['韩立', '（冥寒仙府。这地方连一块碎瓦都还记得自己是怎么碎的。）'],
    ['旁白', '老道絮絮叨叨，说天庭一直刻意隐瞒灰界的存在，说界与界之外还有别的界。'],
    ['无生道人', '追你那丫头，就是灰界来的太乙灰仙。灰界生物修炼得道，便叫灰仙。'],
    ['韩立', '（灰界。原来这位太乙灰仙本不是仙域的人。这笔账，往后再算。）'],
    ['旁白', '他往府邸深处去了。残魂临别只丢下一句：界外还有界，别把这一界当全了。'],
    ['韩立', '（黑山仙域在蛮荒界域那头。要过去，得从积鳞空境的深渊里走。）']
  ];
  window.MAP_STORIES.shijin = [
    ['旁白', '下探近千丈。山崖平台上散着数十具枯骨，一脚踩下去，骨粉混着幽绿磷火飘了起来。'],
    ['旁白', '他挥袖把枯骨扫落崖下，三道光同时落在台上：两金一白。'],
    ['蟹道人', '好重的煞气……'],
    ['金童', '大叔，这里是……'],
    ['韩立', '（蟹道人，金童，白玉貔貅。煞气到了这里，他们还顶得住。）'],
    ['韩立', '我们已经身处在深渊中了。你们暂且留在这里，我还要往更深处闭关。'],
    ['金童', '大叔，你就放心在下面修炼，上面交给我们。'],
    ['旁白', '他往下去了。崖台上的磷火，一盏一盏自己亮起来。'],
    ['旁白', '三日后，深渊上方传来一声闷响。崖壁被撞开，一只金色的东西挤了进来。'],
    ['旁白', '甲壳，六足，两只前肢像钢矛。'],
    ['韩立', '（太乙境噬金仙。它怎么会追到这里。）'],
    ['金童', '大叔——！'],
    ['旁白', '一道五彩晶矛破空而至。金童横身挡在他前面，骨骼碎裂的声音很轻。'],
    ['韩立', '（不能让它近身。真言宝轮——定。）']
  ];
  window.MAP_STORIES.shijin_out = [
    ['旁白', '神念囚笼崩碎的那一刻，他自己的神识也见了底。'],
    ['旁白', '蟹道人刀尖朝天，一记「旱地升雷」从谷底升起，把整条深渊照成金色。'],
    ['蟹道人', '韩道友，斩霆只出得了这一刀。'],
    ['韩立', '（够了。金童已经钻进去了。）'],
    ['旁白', '金色的甲壳从里面裂开。噬金仙一声长啸，栽进煞气里。'],
    ['韩立', '（太乙后期。它还差半步。这半步，够它死很多次。）'],
    ['旁白', '金童从血里爬出来，肩上那个洞还在冒光。蟹道人收了刀，站在崖边没说话。']
  ];
  window.MAP_STORIES.xianyun = [
    ['旁白', '浮云山脉深处有一座山，山下有一块大石。'],
    ['旁白', '石上四个人：热火仙尊在等棋，段与哉对着棋盘想了半个时辰，虞子期在弹琴，景阳上人抱着酒壶。'],
    ['热火仙尊', '厉道友近来忙于炼丹，误了诸位的邀约，还请见谅。'],
    ['旁白', '韩立上前一一见礼。他在这座山里的名字叫厉飞雨，是个丹师。'],
    ['热火仙尊', '无妨，无妨。你毕竟是个丹师，炼丹才是正事——不像我们这些老家伙，整日游手好闲。'],
    ['韩立', '（热火仙尊。金仙后期，本地一座中等宗门的太上长老。嫌管宗门麻烦，担子全丢给师弟了。）'],
    ['段与哉', '这一手我想了半个时辰，还是没想出破法。厉道友，你来替我看看？'],
    ['景阳上人', '风花雪月可不是一个人能独享的乐趣，须得子期你帮上一把。'],
    ['虞子期', '你这酒鬼，又要人替你弹琴。'],
    ['韩立', '（这四个人，没有一个问过他的来历。）'],
    ['旁白', '山脚下有一块碑，上头只刻了一行字：不问过往，不涉争端，不为外扰。'],
    ['韩立', '（在这座山里，我只是个炼丹的。）']
  ];
  window.MAP_STORIES.shuiyan = [
    ['旁白', '殿里立着一尊石像。大头童子，身形矮小，头却比身子还大。'],
    ['韩立', '（眼熟。在哪里见过。）'],
    ['旁白', '石像脚边是一截被斩断的巨型石墩，断口和底座吻合——它原本是立在这儿的。'],
    ['韩立', '（想起来了。晶壁里那位大耳僧讲道，身边围着五个人，其中就有一个头大身小的童子。）'],
    ['韩立', '（弥罗老祖。真言门的那位。）'],
    ['旁白', '殿后一片云海。云海里浮着一座石台，藤蔓底下压着几个金篆大字。'],
    ['韩立', '法言天地。'],
    ['韩立', '（就是这里。当年我不过听了八句半讲经，周身神通自行运转，一口气开了八处仙窍。）'],
    ['旁白', '石台上没有人。他站上去，把手一摊，真言宝轮浮了出来。'],
    ['韩立', '（今日选个好方位，看全了它。）'],
    ['旁白', '宝轮转起来的那一刻，云海动了。八句半讲经，一个字一个字自己浮上来。']
  ];
  window.MAP_STORIES.xisha = [
    ['旁白', '修罗城的地底下，是一座巨厅。'],
    ['旁白', '四座雷池，分别翻着青、紫、银、金四色雷光，像四条怒龙在水里滚。'],
    ['旁白', '地上遍刻阵纹。雷一溢出池外，阵纹里就涌出一股白雾，把它顶回去。'],
    ['旁白', '四池中央的地面上立着一根巨大的十字木架。架上坐着一头巨兽，浑身雪白皮毛，九条长尾无力垂着。'],
    ['旁白', '四根粗大锁链绕着它缠了几圈，把它牢牢缚在架上。'],
    ['韩立', '（柳岐老祖。天狐族的道祖，被锁在这里多少年了。）'],
    ['旁白', '一道黑影掠到池边。三目，头生怪角。'],
    ['啼魂', '主人。'],
    ['韩立', '啼魂，是你！'],
    ['啼魂', '看来我们分开太久，主人早已将我忘记了……'],
    ['韩立', '（当年她被真仙界的人召唤飞升。怎么会落在灰界。）'],
    ['啼魂', '此事稍后再说。主人先用这枚浣金雷珠破开丹田禁制。'],
    ['旁白', '一枚鸡蛋大小的金色雷珠递过来，珠身刻满雷电纹路，不停喷出细密金弧。'],
    ['韩立', '（浣骨金雷。阴栝煞雷的克星。）'],
    ['柳岐老祖', '真仙界之人……你们怎么会来到这个地方？'],
    ['韩立', '（四座洗煞雷池。这地方，正好洗我一身煞气。）']
  ];
  window.MAP_STORIES.xisha_out = [
    ['旁白', '鬼木的八根巨兵碎在地上，一根一根变回黑符，烧成了灰。'],
    ['旁白', '啼魂扯断最后一根锁链。四色雷光熄了大半。'],
    ['柳岐老祖', '这四座洗煞雷池，你下去洗一洗。'],
    ['韩立', '（一身煞气，从灵界带到仙界，压得太久了。）'],
    ['旁白', '池水没到胸口，雷光一寸寸把黑色的东西从他身上剥下来。'],
    ['柳岐老祖', '洗完了就走吧。此处不宜久留。'],
    ['韩立', '（老狐狸不想说当年的事。也罢。）'],
    ['旁白', '他上岸的时候，骨头缝里都是轻的。']
  ];
  // 太乙破境图（X3C775《进阶太乙》）：青黑山谷遍地异兽残尸，乌血汇成近百里的湖，
  // 湖心一朵精纯仙灵力凝成的白莲合着瓣，人坐进莲心硬扛一劫。石穿空与蟹道人在谷口挡着。
  // 十句；没备齐那一版 taiyi_lock 也是十句（舞台的 stepsLock 按同一组 li 排）。
  window.MAP_STORIES.taiyi = [
    ['旁白', '青黑山谷里，遍地是支离破碎的异兽残尸。'],
    ['旁白', '乌黑的血到处横流，汇成一片方圆近百里的湖。湖心浮着一朵合拢的白莲。'],
    ['韩立', '（精纯仙灵力凝成的莲苞。外头打得再凶，它替我挡着。）'],
    ['旁白', '他踏水走到湖心，盘膝坐进莲瓣之间。'],
    ['石穿空', '谷口还有东西在往里冲。你只管冲关，剩下的交给我。'],
    ['韩立', '（金仙的仙窍早开满了。太乙这一步，差的是「法则」两个字。）'],
    ['旁白', '谷外一声闷响。百丈高的雪蟾跃上半空，极寒的风暴从它背脊上卷下来。'],
    ['蟹道人', '刀还在，就还轮不到它进谷。'],
    ['旁白', '莲苞一瓣一瓣地开。血湖在抖，山谷在响，精纯仙灵力顺着瓣缝灌进四肢百骸。'],
    ['韩立', '（太乙。法则入门——从今往后，这天地间有我一句话的分量。）']
  ];
  window.MAP_STORIES.taiyi_lock = [
    ['旁白', '青黑山谷里，遍地是支离破碎的异兽残尸。'],
    ['旁白', '乌黑的血汇成一片湖。湖心那朵白莲合着瓣，一动不动。'],
    ['韩立', '（莲苞护得住人，护不住一双空着的手。）'],
    ['旁白', '他立在水边，把储物袋里的东西一样一样点过去。'],
    ['石穿空', '谷口那些东西还没退。你要在这儿等，我就陪你等。'],
    ['韩立', '（仙窍开满了，仙元石与玄黄之气还差着；太乙要的是「法则」，不是拿石头堆出来的。）'],
    ['旁白', '谷外的白影退回去半里，又在雾里压上来。'],
    ['蟹道人', '刀先收着。今日不冲关。'],
    ['旁白', '莲苞的瓣合得更紧，血湖平下去，只剩湖心一线细纹在打转。'],
    ['韩立', '（太乙。再等等——先把那道法则摸到手里。）']
  ];
  window.MAP_STORIES.dijiang = [
    ['旁白', '夜阳城的马车上了通济桥。过了桥就是帝江坊，坊内一律不许驾车入内。'],
    ['胡菁菁', '前辈，这是大皇子定下的规矩，在城内所有坊市之中，全都适用。'],
    ['韩立', '（摩诃区。魔域的地界。异国他乡，先把规矩摸清。）'],
    ['旁白', '桥身宽阔，车水马龙。河道里一头头凫水异兽，或背或牵引着楼船，来往穿梭。'],
    ['旁白', '仙灵阁的伙计捧来一份采购目录。上头记的物件，十有八九都是时间法则之物。'],
    ['韩立', '（大五行幻世诀。若有法则之物相助，修炼速度能快上数倍。）'],
    ['旁白', '临江一座黑石建筑，店门对着江水，不朝正街。匾额上写着三个字：经物坊。'],
    ['旁白', '柜上一只木匣。匣中一枚眼球，瞳孔处有一圈极细的金环。'],
    ['旁白', '这眼球绝不是普通太蜚独目，其中蕴含的时间力量，是他最早得到的那颗的数倍都不止。'],
    ['韩立', '（慧眼识珠。这一枚，够用很久了。）'],
    ['旁白', '他没有再问价——问价就等于承认自己不懂。']
  ];
  window.MAP_STORIES.xingqi = [
    ['旁白', '玄斗场的号角响过三遍。厄脍城主站在高处，抬手往下压了压。'],
    ['厄脍城主', '五城会武，到此为止。'],
    ['旁白', '台下数千人一静。'],
    ['旁白', '「积鳞空境深处有一处秘境现世，秘境内珍宝无数，乃是百万年难得一遇的大机缘。厄脍城主决定停下五城会武，带领进入十六强的人一同探索此地。」'],
    ['韩立', '（百万年难得一遇。这是把刀递到我们手里，还是把刀架到脖子上。）'],
    ['旁白', '别苑偏厅里，晨阳把一枚东西推过来。'],
    ['晨阳', '此物名为星斗盾，也是一件星器。星器需要用精血长时间温养才能逐步掌握。你马上用精血祭炼，这几日好好温养一下。'],
    ['韩立', '（所谓星器，是六花夫人利用此地的星辰之力，炼制出来的一种最高级别的武器。威力极其强大，更有增幅我等实力的效果。）'],
    ['旁白', '精血滴上盾面。一道极细的星光纹路亮了起来，然后沉寂下去。'],
    ['韩立', '（刀还在鞘里，得先祭炼几天。）']
  ];
  window.MAP_STORIES.dadi = [
    ['旁白', '一脚踏进去，两耳嗡鸣乱响，无数古怪声音朝脑子里钻。五感全失，眼前漆黑。'],
    ['旁白', '等他恢复过来，身体已重重砸在一处坚硬之地，半边身子剧痛。'],
    ['旁白', '入眼的，是一片昏黄的地面。无数大大小小的黑黄碎石凌乱散落，四面八方都是一望无际的荒原。'],
    ['韩立', '（戈壁。这地方大得没有边。）'],
    ['旁白', '地平线上立着一道血色的门。门前蹲着一尊鳞犼石像，口中衔着四根兽齿。'],
    ['旁白', '他抬手在两根外翻的兽牙上各按两下。四根兽齿同时倒退，露出一个黑幽幽的洞口。'],
    ['韩立', '（鳞犼守门。玉简里说的就是这个地方。）'],
    ['旁白', '门后是五角深坑。坑底一片血池，池水翻着泡，底下层层白骨叠着白骨。'],
    ['韩立', '（埋骨之地。上一个进来的人，就埋在这下面。）'],
    ['厄脍城主', '这血池本就建在一座血祭大阵上，周围五座雕像，便是五处阵脚。'],
    ['旁白', '五座石像吸尽了池水。黑红的鳞纹亮起来，双目各射出两道血光。'],
    ['韩立', '（这一趟不是来寻宝的。是来开路的。）']
  ];
  window.MAP_STORIES.dadi_out = [
    ['旁白', '泣血阵图的最后一笔落下，血色光幕终于合拢。'],
    ['旁白', '戈壁尽头，一座祭坛的轮廓在昏黄的天光下露出来。'],
    ['韩立', '（第二把钥匙。前面那座祭坛，是要靠它开的。）'],
    ['旁白', '天色沉下来。他抬头看了看——云是黄的，可云层深处，隐隐有灰在动。']
  ];
  // ---- X3 收尾：蟹道人的道天大劫（X3C989）——劫是别人的，他只是站在最近的边上 ----
  window.MAP_STORIES.xiedao = [
    ['旁白', '地底大殿内，随着蟹道人的身影消失，充斥整座殿内的夺目金光也随之消失无踪。'],
    ['旁白', '蟹道人此刻正双手垂于身体两侧，仰头望天，眼中透出些许激动，也带着些许期待。'],
    ['旁白', '原本明亮的天空，突然变得阴沉。原本密布的黄云也以肉眼可见速度变成了灰黑之色。'],
    ['旁白', '这股压力高如皇天，重如厚土，浩浩荡荡，无可抵挡。'],
    ['韩立', '（这是天地大劫的气息！）'],
    ['旁白', '这劫比他以前经历的任何雷劫都厉害了不知多少倍，便是方才透露出的些许征兆，便已令他无法抵御。'],
    ['旁白', '体表金色雷光闪动，他退出数百里。可千里之外，天空仍旧漆黑一片。'],
    ['旁白', '乌云剧烈翻滚着朝某处汇聚，形成一个巨大无比的漩涡，漩涡中心出现一个漆黑窟窿。'],
    ['旁白', '一股比之前庞大了不知多少倍的可怖威压从漩涡中透出，附近虚空剧烈震荡，尽数扭曲。'],
    ['韩立', '（避不开。）'],
    ['旁白', '即便此刻已经开启了近九百个玄窍，在这股巨力面前他仍旧是蝼蚁，眼前一黑，昏迷了过去。'],
    ['旁白', '昏迷之前，他眼角余光看到巨大漩涡中心飞出一片灰云，朝着蟹道人罩去。'],
    ['旁白', '同一刻，魔域夜阳城。魔主缓缓站起了身体："这是从积鳞空境那里传来的，莫非……"']
  ];

  // ---- 卷四《大罗之争》 ----
  window.MAP_STORIES.jingong = [
    ['旁白', '金源仙宫。东方白把赴援的人一一安排停当，心里还拟了几十个讨债的法子。'],
    ['旁白', '殿外的天空暗了一下。来的不是援兵。'],
    ['韩立', '东方白，你自己出来，倒是省了我的手脚！'],
    ['韩立', '你日前无故屠戮青狐一族，全族上下五万七千三百人全部罹难，罪恶滔天，今日便是你的死期！'],
    ['东方白', '（怎么会是他……金瀚仙宫的人呢？）'],
    ['旁白', '楼下站着五名容貌相似的老者，手上都戴着一枚黑玉戒指。'],
    ['韩立', '你们就是天阴五子？各自报上自己的姓名。'],
    ['阴天虎', '在下阴天虎，还望韩道友手下留情，阁下与东方宫主之事，我等其实并不知情的。'],
    ['阴天鹿', '在下阴天鹿，见过韩道友。'],
    ['阴天熊', '阴天熊。'],
    ['阴天猿', '哼！老子是阴天猿，既然技不如人，要杀要剐悉听尊便。'],
    ['旁白', '最后一人身上血光大盛，身躯骤然缩小了倍许，化为一道血影朝远处电射而去。'],
    ['旁白', '那道电弧剑芒一闪凭空出现在他身边，以比他逃遁快了数倍的速度，从其身上一划而过。'],
    ['旁白', '"砰"的一声，一团血雾炸开，什么也没剩下。'],
    ['韩立', '（跑得最快的那个，已经没了。剩下的，一个一个来。）']
  ];
  window.MAP_STORIES.jingong_out = [
    ['旁白', '五枚戒指，一枚不落。'],
    ['旁白', '宫主殿的门从里面被推开——推门的不是侍卫，是他自己。'],
    ['韩立', '东方白，受死！'],
    ['旁白', '半日之后，这座仙宫换了当家人。他走出宫门时，没人拦，也没人喊。'],
    ['韩立', '（太岁府那边有秘境现世。人多的时候，最容易藏人。）']
  ];
  window.MAP_STORIES.taisui = [
    ['旁白', '冲天异象之后，各方云集。秘境出世，宝物在前，蝇营狗苟之辈自然蜂拥而至。'],
    ['蓝颜', '哥哥，你说那韩立会在这里吗？'],
    ['蓝元子', '按照常理来说，一般人确实会想方设法躲起来。不过根据我看此人心智绝非常人。'],
    ['旁白', '石门前，雷玉策和文仲并肩而立。'],
    ['文仲', '雷道友，你这个方法，究竟有几分把握？'],
    ['雷玉策', '就算没有九成九，六成七成还是有的。为了得到岁月神灯，哪怕只有一成机会，我也要试上一试。'],
    ['文仲', '据说岁月神灯乃是太岁仙尊花费了一生心血，炼制出的仙器。你可不要因为私情耽误了正事。'],
    ['旁白', '半日之后，石门前绘刻出一黑一白两个巨大法阵，彼此协调，呈现出阴阳双鱼的情况。'],
    ['文仲', '此为盟主所设计之双生法阵，每个法阵需要五十名道友进阵催动。接下来我来遴选名单，被点到的人出列。'],
    ['旁白', '门前约莫千余群修，闻言一阵骚动，却没有一个人敢出声，只在心里暗暗祈祷莫要点到自己。'],
    ['韩立', '（一千个人挑一百个。挑中的要进阵，挑不中的，未必就安全。）'],
    ['旁白', '名单念到一半，门里传出了动静——不是禁制破开的声音。']
  ];
  window.MAP_STORIES.chongchao = [
    ['旁白', '身后赶来的火岁萤虫到了此处，突然尽数停下，在洞外盘旋不前，却不敢踏足洞穴半步。'],
    ['苏荌茜', '此地不宜久留，我和石道友布下的冰墙阻挡不了外面的火岁萤虫多久，快往深处去！'],
    ['旁白', '这座洞穴足有数千丈之广，一半的区域是一片赤红岩浆湖泊，不停翻滚着火红色的浆泡。'],
    ['旁白', '岩浆上方有一个红色平台，平台尽头连接着另一条通道，里面隐隐有道道暗红光芒透出。'],
    ['韩立', '（虫走到洞口就不动了。里面有什么，它比我们清楚。）'],
    ['旁白', '通道尽头立着一尊天王塑像。降魔杵已举过头顶，杵上阴煞之气凝结，尖端处凝着一团幽紫磷火。'],
    ['旁白', '一道劲风呼啸而至，巨大的降魔杵当头砸落下来。'],
    ['旁白', '他没有避让，双足一跺大地，身形直冲而上，迎着降魔杵上去。'],
    ['旁白', '他没有以力相抗，而是身形一错，双手直接环抱住那急速坠落的降魔杵，腰身骤然发力一拧。'],
    ['旁白', '看似势不可挡的降魔杵，被硬生生扭转了方向，反朝那天王塑像飞砸过去。'],
    ['韩立', '（真正的麻烦不在前面。还在更深的地方。）']
  ];
  window.MAP_STORIES.chongchao_out = [
    ['旁白', '"砰砰砰"一串闷响，天王塑像被自己的降魔杵砸得连连后退。'],
    ['旁白', '十八层的塔，从这里开始往下数。'],
    ['旁白', '走到洞口回望，虫群还在原地盘旋，一步也没敢进。'],
    ['韩立', '（神灯在前。往下。）']
  ];
  window.MAP_STORIES.suidian = [
    ['旁白', '大殿正上方悬挂着一面巨大匾额，上书「岁月殿」三个大字。'],
    ['旁白', '殿门半虚半掩，缝隙中透出耀眼金光，里面还掺杂着几股强大的气息。'],
    ['旁白', '门前广场上耸立着一柄柄土黄色石剑，剑尖向上，剑柄向下，每一柄都有百丈大小。'],
    ['旁白', '三十六柄石剑错落分布，隐隐形成一个剑阵，将岁月殿大门严严实实地堵住。'],
    ['旁白', '殿里立着一片金甲道兵，甲上的光芒正一圈一圈地变亮。'],
    ['韩立', '蛟三道友，这些道兵能够从祭坛借取力量，如若不设法阻隔，只会越来越麻烦。'],
    ['蛟三', '韩道友，有什么法子但说无妨。'],
    ['韩立', '我想尝试以灵域阻隔这层联系，只是单凭我的灵域恐怕不够，需要你助我一臂之力。'],
    ['蛟三', '可以。只要释放出灵域就可以了吗？'],
    ['韩立', '灵域范围不宜过大，先集中隔绝这些金甲道兵，破了其一，便可破其余。'],
    ['旁白', '一道金色灵域骤然一收，一道暗红灵域骤然一张，两者范围几乎完全重合。'],
    ['旁白', '两种灵域重合之后，其上生出一层古怪至极的气息，光芒俱是暴涨数倍。'],
    ['旁白', '五色祭坛上，金甲道兵齐齐一滞——它们借不到力了。']
  ];
  window.MAP_STORIES.suidian_out = [
    ['旁白', '真言宝轮、光阴净瓶、幻辰沙海等时间法则具象之物尽数浮现，将那个人围在中央。'],
    ['旁白', '一根根时间法则晶丝从其中飞射而出，在虚空中相互融合，绽放出一团耀眼的五色融光。'],
    ['旁白', '五色融光中的那人神色一僵，身上的虚影一个接一个，如朽木般化作烟尘湮灭。'],
    ['旁白', '他的修为气息正在一点一滴消退，竟是从大罗境界一路跌落，变作了太乙修士。'],
    ['韩立', '老匹夫，时辰到了！'],
    ['旁白', '真灵血脉与天煞镇狱功同时运转，他变作三头六臂的神魔形象，一拳一爪同时探出。'],
    ['旁白', '五色融光彻底散尽时，殿里只剩下一盏灯。']
  ];
  // 大罗破境图（X4C1194《进阶大罗》/ X4C1195《天人境》）：蛮荒界域花枝洞天，银色光门
  // 二十年没响，一朝开便搅动万里云海。九句；lock 版同样九句，只演「门还关着」。
  // 重申：X3C989 那场《道天大劫》是蟹道人的，不是韩立的（见 xiedao），两处不混写。
  window.MAP_STORIES.daluo = [
    ['旁白', '蛮荒界域，花枝洞天外。那扇银色光门二十年没有响过。'],
    ['韩立', '（二十年。时间法则不是攒出来的，是让它自己成形。）'],
    ['旁白', '天幕高处的万里云海被什么搅动了，化作一道巨大的云雾龙卷，从高空垂落。'],
    ['小白', '这才不过二十年，就要进大罗了？门里门外，究竟隔的是什么？'],
    ['韩立', '（门里二十年，门外一瞬间。灵竹、灵药、池里那几株金莲，都替我记着。）'],
    ['旁白', '银色光门大开，汹涌而来的天地元气如蛟龙过境，龙吟般的声响压过整条山脉。'],
    ['韩立', '（二十年前连想都不敢想的东西，今天就在门里面。）'],
    ['旁白', '山脊上五色惊雷连炸。云龙散了，山门还是那座山门。'],
    ['韩立', '（大罗。从今往后，这天地间有我一个位置。）']
  ];
  window.MAP_STORIES.daluo_lock = [
    ['旁白', '蛮荒界域，花枝洞天外。那扇银色光门二十年没有响过。'],
    ['韩立', '（二十年。门不开，是里面还没成形。）'],
    ['旁白', '云海压在山脊上，转不起来；天地元气到了门外，又一层层散回去。'],
    ['小白', '二十年都等过来了，再多等几年又怎样？'],
    ['韩立', '（门里二十年，门外一瞬间。急的不是我，是外头这些东西。）'],
    ['旁白', '他把手按在门框上。光门一动不动，只在掌心留下一层凉。'],
    ['韩立', '（时间法则成形，靠的是那点「悟」，不是仙元石堆出来的。）'],
    ['旁白', '云散了一半。山门还是那座山门，关着。'],
    ['韩立', '（大罗。再等等——这一扇门，得自己开。）']
  ];
  window.MAP_STORIES.wubao = [
    ['旁白', '鎏金城背后没有一个庞大势力统治，由一个名叫日月盟的联盟自居，与三大势力鼎足而立。'],
    ['旁白', '九层酒楼的雅间里坐着三个人。一个黑裙少女，一个白袍少年，还有一个。'],
    ['小白', '想不到大金源仙域还有这么一个地方，既没有九元观，也没有金源仙宫的人。'],
    ['韩立', '也不要大意。谁知道九元观和金源仙宫有没有在这里安插暗眼，还是小心些好。'],
    ['旁白', '万宝节的日子里，日月阁把仙器一件一件摆上拍卖台。'],
    ['旁白', '按照日月阁的惯例，但凡拍卖攻击性仙器，都要当场试演。台边那块数十丈高的黑石就是试的。'],
    ['旁白', '「噗嗤」一声轻响，仿佛烧红的刀子斩在牛油上——黑石轻易碎裂成十几截。'],
    ['旁白', '切口呈现出腐蚀融化的趋势，还冒着青烟。台下众人倒吸一口凉气。'],
    ['旁白', '一旁的啼魂双眸泛起阵阵异彩，娇躯也一下绷紧了。'],
    ['韩立', '（她想要的东西不多，想要的时候也从不掩饰。）'],
    ['旁白', '竞价一路往上抬。他举了一次牌，就没有再举第二次——有些账要留在后头算。']
  ];
  window.MAP_STORIES.jiuyuan = [
    ['韩立', '这阎罗之鼎，你是从何处得的？'],
    ['灰袍老者', '禀前辈，此鼎是晚辈在天殇仙域的一处遗迹内得到的。'],
    ['韩立', '（天殇仙域？以我对仙界诸多仙域的了解，并没有听说过这个地方。）'],
    ['灰袍老者', '那是一个小仙域，灵力稀薄，物产也少，所以罕有人知晓。'],
    ['韩立', '我在鼎身上的铭文中看到了阎罗之府这个地名，你可知道这个地方？'],
    ['旁白', '自从上次穿梭时空返回，他四处寻找关于阎罗之府的消息，可惜怎么打探都找不到。'],
    ['灰袍老者', '阎罗之府？或许是天殇仙域的某个地方吧。那里据说靠近九幽阎罗之地。'],
    ['旁白', '地下深处，一道金光雷柱迸发，在被禁锢的鬼物当中轰开一条数十丈的通道。'],
    ['旁白', '透过通道，他看清了墙上那张巨大的鬼脸——头戴古怪冠冕，前后珠玉垂帘，像凡俗帝王的顶冠。'],
    ['旁白', '血口上下各有两对尖锐犬齿。犬齿的牙缝之间，隐约可见点点金光。'],
    ['韩立', '（不对。那不是光。）'],
    ['旁白', '那是一柄柄金色小剑，上面还闪着雷光——那是他的青竹蜂云剑。'],
    ['鬼灵子', '桀桀……正等着你呢。']
  ];
  window.MAP_STORIES.jiuyuan_out = [
    ['旁白', '剑镇判官，一记绝杀。地上的鬼阵散得像被人踩过的蛛网。'],
    ['旁白', '手里多了一只鼎。鼎身上的字他一个都不认识——可这一次，他知道该去哪儿问。'],
    ['旁白', '身后追来的人比想象中快。还没出九元城，四周的灵气就变了味。']
  ];

  // ---- 卷五《大道归一》 ----
  window.MAP_STORIES.zaimiao = [
    ['旁白', '小白刚一脚踏入光门，身后一声爆鸣，银色光门未等人进来便直接关闭了。'],
    ['金童', '（怎么回事。）'],
    ['旁白', '与此同时，林间凉亭之外方圆百里的空间已经被寒冰封锁，化作一片冰雪皑皑的世界。'],
    ['旁白', '地面上早已被一层厚厚的坚冰覆盖，上面更有一根根寒冰尖锥冲天而起，直刺苍穹。'],
    ['金童', '哼！这家伙真是跟狗皮膏药一样，甩不掉了……'],
    ['韩立', '是祸躲不过，看来免不了一战了。'],
    ['旁白', '参天古木尽数冻结成冰晶，纷纷崩碎成晶粉，中间让出一条宽敞通道。'],
    ['旁白', '一道绿衫女子身影端坐在形如莲花的水晶王座上，一路前冲而至，速度快若迅雷。'],
    ['妙法仙尊', '贼子，我已经以灵域封锁了四周，这次看你还在怎么逃？'],
    ['韩立', '（逃。逃了这么多年，账一分没少。）']
  ];
  window.MAP_STORIES.zaimiao_out = [
    ['旁白', '这一仗打完，天边颜色都变了。'],
    ['旁白', '他没有追。他从来不追已经躺下去的人。'],
    ['韩立', '（接下来那件事，得回到祭坛上去做。）']
  ];
  window.MAP_STORIES.zhanshi = [
    ['旁白', '他将盘膝而坐的地仙之躯移到法阵正中央的阴鱼图中，位置稍稍与图中的阳眼错开来。'],
    ['旁白', '他自己则相对坐在阳鱼图这边，同样与阴眼错开了些许位置。'],
    ['旁白', '静坐之后，他开始平缓心境，所有气息尽数沉寂，几乎与那具地仙之躯一般无二。'],
    ['旁白', '祭坛最外层的环形符阵最先亮起一片金光，佛家真言一枚枚浮现，撑开一道半球状光幕。'],
    ['旁白', '中层回形符纹上的七八种宝物同时亮起，升起或结冰、或腾焰、或缠电的通天光柱。'],
    ['旁白', '虚光锁链从光柱上射出，一根一根刺入地仙之躯的膻中、百汇、丹田等大穴。'],
    ['旁白', '这些地方，都是恶尸改造地仙之躯的重要关隘。'],
    ['旁白', '等第三层把那具躯壳钉满锁链，最中央的阴阳双鱼符阵才亮起一层薄薄的光芒。'],
    ['韩立', '（留了这么久的东西，今天一次性用完。）'],
    ['韩立', '（再来。）']
  ];
  window.MAP_STORIES.youming = [
    ['旁白', '宫殿正门前，烟波浩渺。除了随处可见的大批鬼兵，还站着两个身形极高的魁梧鬼将。'],
    ['旁白', '一个虽有人身，却生着一颗硕大无比的狰狞牛首，手中一根镌有骷髅鬼纹的镔铁棍。'],
    ['旁白', '另一个生着一张狭长丑陋的马面，一手拎红色晶石锁链，一手握白森森的剥皮鬼爪。'],
    ['旁白', '两扇巨大的门扉紧紧闭合着，门楣之上，没有挂任何匾额。'],
    ['旁白', '地下极深处有一座方圆千丈的六角石台，正中凹陷成一个六边坑池，盛满暗红色的水液。'],
    ['旁白', '水液之上悬空漂浮着一个巨大的六角轮盘，上面刻满符纹，散发出与天地相携的古怪气息。'],
    ['旁白', '一个头戴斗笠、黑纱垂面的高大男子站在石台边缘，明明气息内敛，气势却压过六角圆盘一筹。'],
    ['旁白', '一阵脚步声从远处传来，一名黑裙女子手挽着一名蓝衣宫装女子，踏上石台。'],
    ['啼魂', '（这里就是我们要找的地方。）']
  ];
  window.MAP_STORIES.youming_out = [
    ['旁白', '那轮翻滚的暗红骄阳突然疯狂颤动起来，涨缩不停，节奏越来越快。'],
    ['旁白', '骄阳表面骤然爆发出大片白光，整个骄阳瞬间裂成两半，化为道道残光飘散。'],
    ['旁白', '从里面出来的人全身毫发无损，眼中的魂火却不再如前——他已经不打算小看这两个人了。'],
    ['旁白', '他们虽然看来都只是大罗修为，但凭借轮回大阵，竟已能和对方抗衡。'],
    ['旁白', '黑纱之下的那个人始终没有说话。他只是抬了抬斗笠，看向石台的那一边。']
  ];
  window.MAP_STORIES.leihai = [
    ['旁白', '雷夔的影像消散时，天门之中传出无尽威势，让他久久没能回过神来。'],
    ['韩立', '这眼睛……竟然是道祖遗物！'],
    ['旁白', '至今世间不曾听说过有雷电道祖存在。这头雷夔巨兽天生雷体，可肆意纵横九天神雷之中。'],
    ['旁白', '可随着它与天地雷法之契合走到尽头，最终的归宿，是被天道吞噬进去，成了天地的一部分。'],
    ['旁白', '这枚雷电之眼，便是它被吞噬之前，强行留在真仙界的最后一丝遗存。'],
    ['韩立', '（若是这巨眼里还有神念残留，早该重新修炼，东山再起了。天道吞噬之下，又怎么可能留下神念。）'],
    ['旁白', '眼中没有意志，只剩磅礴到令人发麻的纯粹雷电之力。'],
    ['旁白', '他托着那枚橘黄巨眼凝视了片刻，打了一个响指。'],
    ['旁白', '青竹蜂云剑一柄一柄沉进雷海，再浮起来的时候，剑身已经不是原来的颜色。'],
    ['旁白', '很多年之后，人们会叫它玄天剑灵。眼下它还只是剑。']
  ];
  window.MAP_STORIES.fuyao = [
    ['甘九真', '他现在给我的感觉很可怕，和以前截然不同，如渊如海也不足以形容。'],
    ['轮回殿主', '如果我没有猜错的话，他已斩去了善尸，实力比起我来，已差得不多了。'],
    ['甘九真', '当真？也就是说，这么短时间，他已从大罗境中期，突破到了后期？'],
    ['轮回殿主', '至尊法则之所以被称为至尊，便是其更接近于天道本源。'],
    ['旁白', '他掐诀一招，分布在龙渊仙域各处的青竹蜂云剑尽数飞射而回，鱼贯飞入袖中。'],
    ['旁白', '可来的人不是约好的人。她头上生着两只龙角，走近了才看清那是长出来的。'],
    ['陈如烟', '小女子名叫陈如烟，忝居水之本源道祖的位置，韩道友不必客气，叫我如烟即可。'],
    ['韩立', '（道祖。这个称呼，以前只在别人的转述里听过。）'],
    ['陈如烟', '小女子虽然抓了韩道友的道侣，不过也是奉命而为，刚刚已经送还给你了。'],
    ['韩立', '据那冯清水所说，不是已经将婉儿送去天庭了吗？怎么会在你那里？'],
    ['旁白', '她嘻嘻一笑，没有回答。'],
    ['旁白', '她也不需要回答——答案写在她敢一个人站在这里这件事上。']
  ];
  window.MAP_STORIES.shifang = [
    ['旁白', '龙渊仙域的海面上，四道银光柱同时亮起，从东南西北四面打向天幕。'],
    ['旁白', '碎镜般的银色光幕与海底光阵相合，方圆百万里区域，顿时化作一片绝地。'],
    ['韩立', '（空间被封禁了，雷阵之术无法离开。）'],
    ['金童', '无妨，那就打穿它。'],
    ['旁白', '神识往外扩到千万里，虚空中凝着一面巨大的空间壁垒——他们被围在一处牢笼里。'],
    ['韩立', '（围而不攻。是想把我们囚在这里，别让我们去天庭。）'],
    ['金童', '你如今已经斩却三尸，天庭的道祖被你击败了两个，其中一个还是天道七君里的轩辕杰。'],
    ['金童', '他们这么重视你，我可一点儿都不意外，还觉得他们太草率了。'],
    ['旁白', '阵外，四名道祖悬在结界之外，瞪着眼睛盯着里面。'],
    ['东离虎', '紫杉，你说他们有没有可能破开这「十方万仙阵」？'],
    ['紫杉', '十方万仙阵，就是我们四人一起被困在其中，也未必有能耐破得开。'],
    ['朱颜', '凝聚十个仙域的界域之力，以十个仙域作阵脚，每域数十大罗、数百太乙、数千金仙镇守。'],
    ['韩立', '（十个仙域做阵脚。好大的手笔。）'],
    ['旁白', '他抬起头。漆黑的天幕上开着十扇巨大的天窗，每一扇后面都是一座仙域。']
  ];
  window.MAP_STORIES.shifang_out = [
    ['旁白', '阵破了。天庭瑶池胜境上，菩提宴还没散。'],
    ['旁白', '七股蕴含无上法则的洪流从四面八方朝古或今席卷而至。'],
    ['旁白', '他坐在轮椅上，除了面上多了一分凝重之外，并未有丝毫慌乱。'],
    ['旁白', '就在洪流即将淹没他的时候，他整个人只是略一模糊，便已现身于万里之外。'],
    ['旁白', '暗红巨掌之上，轮回殿主的身形浮现。他比之前瘦削了不少，衣袍迎风，有些空空荡荡。'],
    ['轮回殿主', '诸位，古或今已被我暂时困住，别再吝惜你们的法则了，成败在此一举！'],
    ['旁白', '这句话说完之后，天就开始不对了。']
  ];
  window.MAP_STORIES.daoyi = [
    ['韩立', '三千大道，竟然都在这掌天瓶中……'],
    ['旁白', '意念化作微尘，在小瓶世界里遨游。他发现周围的光团并非静止，而是各自以轨迹上下浮动。'],
    ['旁白', '那种各自运行的状态，便是天道轮回的纲常。'],
    ['旁白', '一番飞掠之后，他心里有些焦急起来：这大道三千，自己如何能够炼化？'],
    ['旁白', '越往中心，光团越少，其中蕴含的法则之力却越浓郁，直到最中心处是一团巨大的混沌云团。'],
    ['旁白', '四周还悬浮着金、银、暗红三团最大的光团，分别是时间，空间和轮回法则。'],
    ['旁白', '其中时间法则与他最是亲近。方一靠近，就有丝丝缕缕时间法则之力涌入神念。'],
    ['旁白', '混沌法则之中延伸出千丝万缕的隐约丝线，将三千大道连成一张巨大无比的网。'],
    ['旁白', '他与时间法则相连，成了这张网里的一份子。'],
    ['韩立', '（外面那只瓶子，有人正伸手过来。）'],
    ['韩立', '不好，他这是想要炼化掌天瓶，得马上阻止他！'],
    ['魔主', '他的混沌法则已经成事，肉身近乎不死不灭，要如何阻止？'],
    ['轮回殿主', '我还有一法可以试试，如若不成，那便无计了……'],
    ['旁白', '轮回殿主说完，脸上多了几分洒脱笑意，身形蓦地一纵，主动迎了上去。'],
    ['轮回殿主', '先前你笑我不知道祖境界的风光，今日我便窥一窥这上面的风光。']
  ];
  window.MAP_STORIES.daoyi_out = [
    ['旁白', '数十个金色漩涡骤然合而为一，化为遮天蔽日的巨大漩涡，朝着所有人罩下。'],
    ['旁白', '一股庞大无匹的时间法则笼罩了所有人，他们的身体尽数动弹不得。'],
    ['旁白', '这只是一瞬。金色漩涡泡沫般飘散而开，天空恢复清朗，碎裂的虚空也飞快恢复如初。'],
    ['旁白', '在场众人却没法把刚刚发生的一切，真当成梦幻一场。'],
    ['旁白', '那似乎就是最本源的天道。李元究等道祖看向他的眼神，已带着一种由衷的敬畏。'],
    ['韩立', '你们各自带着自己的人离开吧。']
  ];
  window.MAP_STORIES.feiyu = [
    ['旁白', '最后一团金光从他掌心射出，身上剧烈波动的金光陡然消散。修为跌回了大罗境巅峰。'],
    ['韩立', '瓶灵前辈，多谢相助。'],
    ['旁白', '「砰」的一声，掌天瓶爆裂而开，化成无数墨绿光团，聚成一个八岁模样的绿发童子。'],
    ['瓶灵', '哈哈，多少年了，终于摆脱了那该死的瓶子，恢复了自由之身。'],
    ['瓶灵', '不过你方才迟疑那么久，心里该还留着一件事。'],
    ['韩立', '（元瑶。无涯海那一场劫，我一直没赶上。）'],
    ['瓶灵', '掌天瓶最后一丝法力都在这小瓶里了。时间点你自己找得准，就是留不住太久，快些。'],
    ['旁白', '瓶灵挥了挥手就去了，眨眼没了影。他捏着那枚透明小瓶，一头扎进时空通道。'],
    ['旁白', '第一次落点偏在一片无边沙漠。他摇了摇头，重新掐诀——这一次对了。'],
    ['旁白', '灵界雷鸣大陆，雷光一闪，身形浮现。神识铺开，瞬间覆盖了整个灵界。'],
    ['旁白', '无涯海的小岛上空压着五色劫云。七十二柄青色飞剑绕着一个人转，剑莲已现裂纹。'],
    ['旁白', '紫色雷球砸穿剑莲。一面金色古镜凭空浮现，撑起一人多高的护罩，把雷尽数接了下来。'],
    ['元瑶', '多谢上仙出手相助。不知可否现出真容，小女子定然永记于心。'],
    ['旁白', '他没有现出真身。白色光柱落下，把她接了上去。'],
    ['旁白', '再往前，是天南附近的无边海——当年他和紫灵从一头罗睺腹中飞出，就落在这里。'],
    ['旁白', '彩霞山，七玄门。山谷里一个黑衣少年挥刀练功，刀风呼啸，隐有风雷之声。正是厉飞雨。'],
    ['旁白', '他抬手一点，一道黑光没入少年眉心。转身要走，却看见了另一个黑肤少年。'],
    ['旁白', '那少年本该从掌天瓶旁边直接走过去。他抬腿虚踢一脚，瓶子偏了几寸。'],
    ['旁白', '「哎呦！」少年抱着脚丫坐倒在地——瓶子被踢到了。瓶子一碎，时空通道便把他卷了回去。'],
    ['高升', '在下高升，恭迎道友飞升黑土仙域。道友这名字，和韩天尊当年的化名厉飞雨只差一个字——雨是下雨之雨，羽是羽毛之羽。那位韩天尊，尊讳上韩下立。'],
    ['旁白', '不知多少万年之后。山谷里落着雪，一个青袍人抬眼看天，吹出一口气，雪花纷飞，如同飞羽。']
  ];

  // 道祖破境图（X5C1382《道天大劫》）——这一场才是韩立自己的，X3C989 那场是蟹道人的（见 xiedao）。
  window.MAP_STORIES.daotian = [
    ['韩立', '（这是怎么回事……莫非我即将归墟，融入这世界了吗？）'],
    ['韩立', '（没想到，这一生自踏入修仙之途伊始，谨小慎微，不敢有一丝懈怠，到头来，终究难逃这一劫……）'],
    ['韩立', '（既然如此，与那些由于各种缘故早早陨灭于修行途中的修士们相比，我不过也就是虚增了些岁月罢了……）'],
    ['韩立', '（婉儿，对不起……）'],
    ['韩立', '（如果有来世……不如为俗世一介凡人，虽无缘长生，但却可图得天伦，又何须羡仙？）'],
    ['旁白', '就在此刻，周围虚空中泛起一道道金光，正是一缕缕时间法则之力，迅疾无比地朝着他的身体汇聚而来。'],
    ['旁白', '金光化为五道金色洪流，融入他的体内。'],
    ['旁白', '这五股时间法则之力他再熟悉不过，正是他苦修多年的大五行幻世诀。'],
    ['旁白', '失去的，重新得来。他体内的时间法则之力再次飞快变得充盈，五感之能也恢复过来。'],
    ['旁白', '五股时间法则之力在他体内疯狂运转，如狂风巨浪，荡涤全身。'],
    ['旁白', '大五行幻世诀的口诀从他脑海流淌而过，对于这门功法的认知，前所未有的深刻。'],
    ['旁白', '"轰"的一声，眼前金光一片，仿佛推开某扇大门，迈入了一个全新境界。']
  ];
  window.MAP_STORIES.wumengdao = [
    ['旁白', '气泡散尽时，他已站在一片陌生的海上。海风很咸，天很低。'],
    ['旁白', '乌蒙岛。岛外水幕垂下，站着三个人——陆坤老祖、鹄骨夫人、寒丘。'],
    ['鹄骨夫人', '道友既有此等实力，按照黑风海域规矩，我们愿意承认阁下对乌蒙岛的控制权。'],
    ['寒丘', '今日之争斗也算是一场误会，再继续下去对谁都没好处。'],
    ['韩立', '（柳石。这是这具身体的名字。）'],
    ['韩立', '（原来灵寰界叫灵寰界，这边叫黑风海域。）'],
    ['寒丘', '道友年纪轻轻就修炼到如此境界，日后大有希望能突破金仙境界，对法则之力也需要多加了解才行。'],
    ['韩立', '（法则之力。三位道友倒是提醒了我。）'],
    ['旁白', '三人一拱手，退回岛上。他没有追。'],
    ['韩立', '（承认了身份，反而松了口气——从今往后，不用再躲了。）'],
    ['旁白', '三十六仙窍，一个一个亮起来。亮到第三十四个时，天色暗了。'],
    ['旁白', '五衰。来了。']
  ];
  window.MAP_STORIES.wumengdao_out = [
    ['旁白', '五衰尽处，海面重新平静。'],
    ['韩立', '（金仙。）'],
    ['旁白', '他站在乌蒙岛上，脚下是别人的岛，头顶是自己的天。'],
    ['韩立', '（接下来该去见见那些人了。轮回殿、天庭、烛龙道……名字我都听过。）']
  ];

  window.MAP_STORIES.poxu = [
    ['旁白', '北斗异象。天空裂开一道缝，缝里不是星，是一层薄薄的膜。'],
    ['韩立', '（界壁在收。这方世界留不住了。）'],
    ['旁白', '灵寰界的修士们疯了一样往裂缝里冲。冲进去的，没一个回来。'],
    ['韩立', '（他们不知道膜的另一头是什么。我也不知道。）'],
    ['旁白', '他把最后一点力气压进那一击。虚空碎开，碎片像倒流的雨。'],
    ['旁白', '破碎虚空。'],
    ['旁白', '一个气泡从虚空里浮出来，裹住一个人，慢慢往上。'],
    ['韩立', '（总有一天，我会回来把这条路走完。）'],
    ['旁白', '气泡里，韩立闭上眼。'],
    ['旁白', '他还不知道，外面等着他的是另一片海，和一整个叫「仙界」的地方。']
  ];

  // ========================= 七、场景底色 =========================
  window.MAP_SCENERY.linghuan = { bg: { base: '#3a3a2c', a: '#454536', b: '#2b2b20' }, decor: [['rock', 0.30], ['tuft', 0.16]] };
  window.MAP_SCENERY.suxing   = { bg: { base: '#2f2c26', a: '#3a362e', b: '#232019' }, decor: [['rock', 0.14], ['tuft', 0.08]] };
  window.MAP_SCENERY.lingyan  = { bg: { base: '#3a2a24', a: '#45332c', b: '#2b1f1a' }, decor: [['rock', 0.28], ['tuft', 0.05]] };
  window.MAP_SCENERY.xiaoping = { bg: { base: '#26303a', a: '#2f3a46', b: '#1b2229' }, decor: [['rock', 0.10], ['tuft', 0.06]] };
  window.MAP_SCENERY.tiangui  = { bg: { base: '#221d28', a: '#2b2532', b: '#17131c' }, decor: [['rock', 0.24], ['tuft', 0.04]] };
  window.MAP_SCENERY.poxu     = { bg: { base: '#1c2430', a: '#242e3c', b: '#131a23' }, decor: [['rock', 0.08], ['tuft', 0.02]] };
  window.MAP_SCENERY.wumengdao= { bg: { base: '#1f2c38', a: '#283744', b: '#161f28' }, decor: [['rock', 0.12], ['tuft', 0.04]] };
  window.MAP_SCENERY.chulong  = { bg: { base: '#2a3040', a: '#343b4d', b: '#1d222e' }, decor: [['rock', 0.16], ['tuft', 0.06]] };
  window.MAP_SCENERY.huijie   = { bg: { base: '#2e2f2c', a: '#383935', b: '#20211f' }, decor: [['rock', 0.24], ['tuft', 0.02]] };
  window.MAP_SCENERY.taiyi    = { bg: { base: '#3a2020', a: '#452727', b: '#2a1616' }, decor: [['rock', 0.20], ['tuft', 0.02]] };
  window.MAP_SCENERY.dijiang  = { bg: { base: '#39323f', a: '#443c4b', b: '#28222d' }, decor: [['rock', 0.10], ['tuft', 0.08]] };
  window.MAP_SCENERY.xingqi   = { bg: { base: '#2b3340', a: '#353e4d', b: '#1e242e' }, decor: [['rock', 0.14], ['tuft', 0.06]] };
  window.MAP_SCENERY.dadi     = { bg: { base: '#3f3527', a: '#4b4030', b: '#2c251b' }, decor: [['rock', 0.30], ['tuft', 0.03]] };
  window.MAP_SCENERY.daotian  = { bg: { base: '#2a2a30', a: '#33333a', b: '#1d1d21' }, decor: [['rock', 0.18], ['tuft', 0.03]] };
  // 卷三收尾 / 卷四 / 卷五
  window.MAP_SCENERY.xiedao   = { bg: { base: '#2b2b33', a: '#34343e', b: '#1e1e24' }, decor: [['rock', 0.26], ['tuft', 0.02]] };
  window.MAP_SCENERY.jingong  = { bg: { base: '#3a2f2a', a: '#453a33', b: '#291f1c' }, decor: [['rock', 0.14], ['tuft', 0.03]] };
  window.MAP_SCENERY.taisui   = { bg: { base: '#33322b', a: '#3d3c33', b: '#23221d' }, decor: [['rock', 0.20], ['tuft', 0.04]] };
  window.MAP_SCENERY.chongchao= { bg: { base: '#3a2320', a: '#472b27', b: '#281614' }, decor: [['rock', 0.30], ['tuft', 0.02]] };
  window.MAP_SCENERY.suidian  = { bg: { base: '#3b3524', a: '#474028', b: '#2a2518' }, decor: [['rock', 0.22], ['tuft', 0.02]] };
  window.MAP_SCENERY.daluo    = { bg: { base: '#25323a', a: '#2e3d47', b: '#192328' }, decor: [['rock', 0.10], ['tuft', 0.14]] };
  window.MAP_SCENERY.wubao    = { bg: { base: '#3a3040', a: '#463a4d', b: '#28212d' }, decor: [['rock', 0.08], ['tuft', 0.08]] };
  window.MAP_SCENERY.jiuyuan  = { bg: { base: '#22262e', a: '#2b303a', b: '#171a20' }, decor: [['rock', 0.24], ['tuft', 0.02]] };
  window.MAP_SCENERY.zaimiao  = { bg: { base: '#26333a', a: '#2f3e47', b: '#1a2329' }, decor: [['rock', 0.12], ['tuft', 0.10]] };
  window.MAP_SCENERY.zhanshi  = { bg: { base: '#2b2b30', a: '#34343a', b: '#1d1d21' }, decor: [['rock', 0.16], ['tuft', 0.03]] };
  window.MAP_SCENERY.youming  = { bg: { base: '#1f2626', a: '#272f2f', b: '#151a1a' }, decor: [['rock', 0.28], ['tuft', 0.02]] };
  window.MAP_SCENERY.leihai   = { bg: { base: '#232a3a', a: '#2b3448', b: '#181d28' }, decor: [['rock', 0.10], ['tuft', 0.02]] };
  window.MAP_SCENERY.fuyao    = { bg: { base: '#2d2f3a', a: '#373947', b: '#1f2129' }, decor: [['rock', 0.14], ['tuft', 0.06]] };
  window.MAP_SCENERY.shifang  = { bg: { base: '#3c3430', a: '#483f3a', b: '#2a2421' }, decor: [['rock', 0.12], ['tuft', 0.04]] };
  window.MAP_SCENERY.daoyi    = { bg: { base: '#2d2a34', a: '#373340', b: '#1f1d24' }, decor: [['rock', 0.18], ['tuft', 0.02]] };
  window.MAP_SCENERY.feiyu    = { bg: { base: '#27333b', a: '#313f49', b: '#1a232a' }, decor: [['rock', 0.10], ['tuft', 0.12]] };
  // 下面四张原批次漏写 MAP_SCENERY（D5：M 弧后期图），金皮会回退默认绿底。补上同篇章冷暗色。
  window.MAP_SCENERY.shijin   = { bg: { base: '#22262e', a: '#2b323c', b: '#161b21' }, decor: [['rock', 0.24], ['tuft', 0.06]] };
  window.MAP_SCENERY.xianyun  = { bg: { base: '#2a2a30', a: '#33333a', b: '#1d1d21' }, decor: [['rock', 0.14], ['tuft', 0.10]] };
  window.MAP_SCENERY.shuiyan  = { bg: { base: '#1c2430', a: '#242e3c', b: '#131a23' }, decor: [['rock', 0.20], ['tuft', 0.04]] };
  window.MAP_SCENERY.xisha    = { bg: { base: '#24282e', a: '#2d333c', b: '#181c21' }, decor: [['rock', 0.22], ['tuft', 0.05]] };

  // 早期批次用白名单逐 id 回填，新增图漏列就静默跳过。改为全量循环（见 lingjie.js 同款修复）。
  for (const m of window.MAPS) {
    const sc = window.MAP_SCENERY[m.id];
    if (sc) { m.bg = sc.bg; m.decorScheme = sc.decor; }
  }

  // ============================================================================
  // 批次1（P0-2 / P0-3）：地图场景「分得开」
  // 1) 水墨皮推进序墨阶：按主线 next 链算推进序，亮纸→重墨斜坡 + 轻微交替，
  //    保证相邻必差一档、越往后越沉。只给 guigu 用，与金皮原底色解耦。
  // 2) 金皮相邻明度差：相邻主线图 bg.base 明度差 <18 时，把后一张沿 hue 等比推到 ≥18，
  //    钳在暗部带（保留金皮深色基调，不越 0.42 阈值以免墨皮误判）。零差必清。
  // 两者都在全量回填之后运行，m.bg 已就绪。
  //
  // ★ 篇章衔接必须在这里（算推进序之前）赋值：下面按 next 链走主线，
  //   若把 xianjie 的 next 留在补丁之后，链会在这里断掉，仙界篇 34 张
  //   （linghuan…feiyu）全部落进「支线」分支取同一个墨档 —— 换图时画面
  //   几乎不变，但没有任何一层会报错。第113轮实测屏幕平均亮度差只有 0.3~0.8。
  // 前传终点接上仙界篇：飞升仙界之后不是结束，是跌落
  const xj = window.MAPS.find(x => x.id === 'xianjie');
  if (xj) {
    xj.next = 'linghuan';
    xj.clearTitle = '飞升';
    xj.clearDesc = '门开了。他一脚迈过去，脚下不是仙界——是灵寰界的一片荒地。他连自己是谁，都还没记起来。';
  }

  (function () {
    const byId = new Map(window.MAPS.map(m => [m.id, m]));
    const root = window.MAPS.find(m => !m.side && !m.unlock);
    const spine = []; const seen = new Set(); let cur = root;
    while (cur && !seen.has(cur.id)) { seen.add(cur.id); spine.push(cur); cur = cur.next ? byId.get(cur.next) : null; }
    // 链完整性兜底：next 链若中途断开（篇章衔接漏赋值、或以后新增篇章没接上），
    // 剩余主线图会全被当成「支线」取同一个墨档 —— 整段几十张同色且全程静默。
    // 宁可顺序粗略，不可静默同档：按 MAPS 主线顺序把漏网的补到链尾。
    {
      const mainTotal = window.MAPS.filter(m => !m.side).length;
      if (spine.length < mainTotal) {
        for (const m of window.MAPS) if (!m.side && !seen.has(m.id)) { seen.add(m.id); spine.push(m); }
      }
    }
    const N = Math.max(1, spine.length - 1);

    // 水墨皮 7 档同色系纸/墨（暖中性，不偏色相）
    const PALETTE = [
      { base: '#e9e3d4', a: '#f1ecdf', b: '#ddd6c4' },
      { base: '#ddd6c3', a: '#e6e0cf', b: '#d0c8b2' },
      { base: '#d1c9b6', a: '#dad2c0', b: '#c4bba5' },
      { base: '#c5bca8', a: '#cfc6b3', b: '#b8ae97' },
      { base: '#b6ac96', a: '#c1b7a1', b: '#a89e86' },
      { base: '#a79c84', a: '#b3a890', b: '#998d73' },
      { base: '#979075', a: '#a49a80', b: '#8a7e63' }
    ];
    // 斜坡（越往后越沉）+ 轻微交替（保证相邻必差一档；单图视角下交替不可见，只提供局部层次）
    const toneOf = (frac, idx) => {
      const ripple = (idx % 2 === 0) ? 0.5 : -0.5;
      return PALETTE[Math.floor(Math.max(0, Math.min(6, 0.5 + frac * 5.5 + ripple)))];
    };
    // 相邻必差一档：下面 ripple（±0.5）只是让斜坡有呼吸感，靠它去「保证」相邻不同档并不可靠 ——
    // u±0.5 一旦双双落进同一个整数区间，前后两张就是同一个墨色（第113轮实测 147 对里有 3 对：
    // yinming→bianhai / moban→huangquan / diyi→huimoyuan）。这里直接对结果去重：
    // 与链上前一张同档就往上挪一档，已到最沉一档则往下挪。
    spine.forEach((m, i) => {
      let t = Math.floor(Math.max(0, Math.min(6, 0.5 + (i / N) * 5.5 + ((i % 2 === 0) ? 0.5 : -0.5))));
      if (i > 0 && spine[i - 1].inkBg && PALETTE[t].base === spine[i - 1].inkBg.base) {
        t = (t < 6) ? t + 1 : t - 1;
      }
      m.inkBg = PALETTE[t];
    });

    // 支线图：取所属篇章在主线中出现位置的色调
    const arcOrder = []; const arcSeen = new Set();
    for (const m of spine) if (m.arc && !arcSeen.has(m.arc)) { arcSeen.add(m.arc); arcOrder.push(m.arc); }
    const numArc = Math.max(1, arcOrder.length - 1);
    for (const m of window.MAPS) {
      if (m.side || m.inkBg) continue;
      const ai = arcOrder.indexOf(m.arc);
      m.inkBg = toneOf(ai < 0 ? 0.5 : ai / numArc, 0);
    }

    // 金皮相邻明度差微调（hue 等比缩放，钳暗部带）
    const lumY = (h) => { const n = parseInt(h.slice(1), 16); return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); };
    const clampY = (y) => Math.max(22, Math.min(100, y));
    const hexOf = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const shiftY = (hex, targetY) => {
      const n = parseInt(hex.slice(1), 16);
      const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      const y = lumY(hex) || 1; const f = targetY / y;
      return hexOf(r * f, g * f, b * f);
    };
    for (let i = 1; i < spine.length; i++) {
      const p = spine[i - 1], q = spine[i];
      if (!p.bg || !q.bg) continue;
      const y0 = lumY(p.bg.base), y1 = lumY(q.bg.base);
      if (Math.abs(y1 - y0) < 18) {
        // 目标差取 19 而不是 18：hexOf 是 8bit 量化，按 18 推的实际会落到 17.0~17.99，
        // 逐对都差一口气 —— 第113轮实测 41/147 对卡在这个区间，通过率被压到 47.6%。
        // 撞到钳位带边缘时朝反方向推：暗部段连续好几张都贴着 22 的下界，单向往暗推谁都推不动。
        const dir = (y1 >= y0) ? 1 : -1;
        let target = clampY(y0 + dir * 19);
        if (Math.abs(target - y0) < 18.5) target = clampY(y0 - dir * 19);
        const newBase = shiftY(q.bg.base, target);
        q.bg = { base: newBase, a: shiftY(q.bg.a || newBase, target), b: shiftY(q.bg.b || newBase, target) };
      }
    }
    window.__SCENERY_DONE = true;
  })();

  // ========================= 七(2)、仙界坊市「帝江坊」货架 =========================
  // 后传的坊市与前传不同：这里卖的是「法则之物」与魔族特有的灵材丹药，
  // 计价用仙元石（X2C138，627 次）。
  // 天东商号是前传的（安远城），后传 0 次——这里的商号叫仙灵阁（X3C829）。
  const DJ_SHOP = ['m_xianyuanshi', 'm_shijian', 'm_xuanhuang', 'jipin', 'huiqi', 'qiannian', 'sk_dawuxing', 'sk_zhenyan'];
  // 地图上的 shop 列表与货架常量必须一致（地图那处是硬编码的同一份内容）
  const DJ_PRICE = {
    m_xianyuanshi: 80000, m_shijian: 260000, m_xuanhuang: 90000,
    jipin: 120000, huiqi: 2000, qiannian: 95000, sk_dawuxing: 380000, sk_zhenyan: 420000
  };
  const DJ_CAT = {
    m_xianyuanshi: 'cai', m_shijian: 'cai', m_xuanhuang: 'cai',
    jipin: 'dan', huiqi: 'dan', qiannian: 'fu', sk_dawuxing: 'skill', sk_zhenyan: 'skill'
  };
  for (const id of DJ_SHOP) {
    if (window.SHOP_STOCK.some(s => s.id === id)) continue;   // 已被别处上架的不重复挂
    window.SHOP_STOCK.push({ id: id, price: DJ_PRICE[id], cat: DJ_CAT[id] });
  }

  // ========================= 七(3)、鎏金城万宝节（X4C1200）货架 =========================
  // 第二处仙界坊市：万宝节由日月阁（20 次）主持，一个月里什么东西都能摆上台。
  // 天煞镇狱功（150 次）的法诀在这里有价——岁月殿那一役之后懂得这门功法的人，比想象中多。
  const WB_SHOP = ['m_xianyuanshi', 'm_shijian', 'm_xuanhuang', 'jipin', 'huiqi', 'qiannian', 'sk_tiansha', 'sk_zhenyan'];
  const WB_PRICE = {
    m_xianyuanshi: 80000, m_shijian: 260000, m_xuanhuang: 90000,
    jipin: 120000, huiqi: 2000, qiannian: 95000, sk_tiansha: 460000, sk_zhenyan: 420000
  };
  const WB_CAT = {
    m_xianyuanshi: 'cai', m_shijian: 'cai', m_xuanhuang: 'cai',
    jipin: 'dan', huiqi: 'dan', qiannian: 'fu', sk_tiansha: 'skill', sk_zhenyan: 'skill'
  };
  for (const id of WB_SHOP) {
    if (window.SHOP_STOCK.some(s => s.id === id)) continue;
    window.SHOP_STOCK.push({ id: id, price: WB_PRICE[id], cat: WB_CAT[id] });
  }

  // ========================= 七(4)、闲云山「野鹤谷」的往来（X3C603–C604）=========================
  // 这里不是坊市，是四个隐士的大石。摆出来的只有两样东西：
  //   五石丹（韩立自己炼的，一炉几颗，四友一人一颗）、绿醅酒（景阳上人酿的，数量极少）。
  // 原著里这两样是拿物换物，游戏里折成仙元石——反正韩立也不缺这几个钱。
  const XY_SHOP = ['t_wushidan', 't_lvpeijiu', 'm_xianyuanshi', 'm_shijian', 'jipin', 'qiannian'];
  const XY_PRICE = {
    t_wushidan: 300000, t_lvpeijiu: 260000,
    m_xianyuanshi: 80000, m_shijian: 260000, jipin: 120000, qiannian: 95000
  };
  const XY_CAT = {
    t_wushidan: 'dan', t_lvpeijiu: 'dan',
    m_xianyuanshi: 'cai', m_shijian: 'cai', jipin: 'dan', qiannian: 'fu'
  };
  for (const id of XY_SHOP) {
    if (window.SHOP_STOCK.some(s => s.id === id)) continue;
    window.SHOP_STOCK.push({ id: id, price: XY_PRICE[id], cat: XY_CAT[id] });
  }

  // ========================= 六、仙界洞府（原著依据） =========================
  // 花枝洞天（仙界篇 55 次）：「退出了花枝洞天，返回了洞府密室之内」——
  //   里头有紫竹阁楼、雷泽灵田、新药园，是韩立大罗期真正安顿下来的家。
  // 乌蒙岛（仙界篇 223 次）：韩立「飞出了海面，正要返回岛上小院」，
  //   后来又成了乌蒙岛的祖神，海底禁地里还供着那颗雕像头颅。
  window.CAVES = window.CAVES || {};
  Object.assign(window.CAVES, {
    huazhi: {
      id: 'huazhi', name: '花枝洞天', pos: '仙界·蛮荒界域 花枝洞天', from: 'daluo',
      desc: '一方洞天，紫竹阁楼、雷泽灵田、新开的药园各有其位。洞天之外是洞府密室，再往外才是蛮荒。',
      quote: '把一座洞天收拾成这个样子，用了不止一千年。',
      // 花枝洞天是大罗期的洞府，大罗这一境一直顶到道祖关(640)之前；上限若只到 580，
      // 走到「道天大劫」时还差着近六十级，仙界小怪每只才八九百修为，靠战斗根本磨不到 639 ——
      // 会把玩家堵在道祖关前。故抬到能修至道祖关前（静修是昂贵但可行的退路，战斗仍可照常推）。
      capLevel: 640, restStone: 9000, restXp: 0.09,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '洞天里的时间是自己的，坐一年，外面未必过了一月。'
    },
    wumeng: {
      id: 'wumeng', name: '乌蒙岛·岛上小院', pos: '仙界·黑风海域 乌蒙岛', from: 'wumengdao',
      desc: '岛上靠海的一处小院，屋后就是通往海底禁地的路。院墙不高，潮声整夜不歇。',
      quote: '祖神也好，客卿也罢，总得有个能落脚的地方。',
      capLevel: 520, restStone: 6800, restXp: 0.10,
      crafts: ['alchemy', 'forge', 'talisman'],
      restTip: '黑海重水压着岛脉，灵气沉而厚，正合打坐。'
    }
  });
  // 打通这两张图即得洞府（与其它剧情图同一机制：finishMap 认 m.cave）
  { const m = window.MAPS.find(x => x.id === 'daluo'); if (m) m.cave = 'huazhi'; }
  { const m = window.MAPS.find(x => x.id === 'wumengdao'); if (m) m.cave = 'wumeng'; }

  // 仙界篇物品是后加的，索引要重建一次
  window.ALL_ITEMS = window.ITEMS.concat(window.MATERIALS);

  // 新图计入主线数
  window.MAIN_MAP_COUNT = window.MAPS.filter(m => !m.side).length;

  // 修行图的分章标题：arc M（仙界篇）原先没登记，34 张图在图板上会掉进「其余行迹」那一堆，
  // 玩家看不出「飞升之后还有一整个仙界」——这里补上，note 按后传五卷的顺序写。
  if (window.MAP_ARCS && !window.MAP_ARCS.some(a => a.id === 'M')) {
    window.MAP_ARCS.push({ id: 'M', name: '仙界·飞升之后', note: '灵寰界落难，烛龙道，灰界，积鳞空境，天庭' });
  }

  // 战斗内定时剧情：17 条旧节点全在 A–E 段，F 段以后打 Boss 只有血条没有叙事节拍。
  // 这里只给四张重头 boss 图补戏，台词都取原著实有场面；muteStory(true) 会整段绕过，
  // 不污染 QA 的伤害计量。
  window.STORY.push(
    {
      id: 'xs_fight', map: 'xisha', t: 86, lines: [
        ['旁白', '四座雷池同时翻起青紫银金四色雷光。鬼木的八张黑符化成八根漆黑巨兵，每一根的气息都不下于一件仙器。'],
        ['韩立', '（阴栝、幽络也到了。三位九幽族大罗，一起围上来。）'],
        ['旁白', '啼魂在池边抬手，金雷落进池心。洗煞之前，先得站住脚。']
      ]
    },
    {
      id: 'sj_fight', map: 'shijin', t: 88, lines: [
        ['旁白', '山崖平台上散着数十具枯骨，幽绿磷火顺着煞气往深渊下飘。'],
        ['旁白', '噬金仙的五色晶矛刺来，金童挡在前面，嘴角见血。'],
        ['旁白', '蟹道人提起「斩霆」战刀，一记旱地升雷劈进谷底。']
      ]
    },
    {
      id: 'sd_fight', map: 'suidian', t: 92, lines: [
        ['旁白', '三十六柄石剑堵在殿门前，剑尖一律朝上。'],
        ['旁白', '金甲道兵借祭坛之力合拢。双灵域一重合，他们与祭坛的联系断了。'],
        ['韩立', '（神灯就在里面。奇摩子还没退。）']
      ]
    },
    {
      id: 'sf_fight', map: 'shifang', t: 96, lines: [
        ['旁白', '四道银光柱落下，方圆百万里化作绝地。'],
        ['旁白', '十扇天窗里各坐着数位大罗、数百太乙、数千金仙——这座阵是拿仙域做阵脚的。'],
        ['韩立', '（不是宴。是阵。）']
      ]
    }
  );

})();

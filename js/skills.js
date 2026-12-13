// 功法（可升级技能）定义 —— 按《凡人修仙传》人界五境排列，每门都带"怎么用"的属性
//
// type 决定这门功法在战斗里怎么走（落实「该近战就近战、该远程就远程」）：
//   passive    常驻被动：学会即在身上运着，不占装配槽（回血/移速/爆发概率一类）
//   ranged     远程定向弹道（飞剑、剑气、血煞）—— 瞄准最近之敌打出去
//   ranged_aoe 远程群攻（追踪火蛇 / 中心爆发 / 扇形喷射 / 天雷）
//   aura       近身领域：环绕护体 或 踏地领域（贴身才生效，真近战）
//
// atk   = 进攻参数（只有 ranged / ranged_aoe / aura 用得上）
//   kind      beam 定向多段 | homing 追踪 | spread 扇形 | burst 中心爆发 | thunder 天落雷 | orbit 环绕 | field 领域
//   base/perLv      伤害 = base + perLv × 层数
//   cd              间隔秒数；cdBase/cdPerLv/cdMin 用于随层数缩短的间隔
//   countBase/countPerLv 弹数 / 落雷数；pierceBase/piercePerLv 穿透
//   range      锁敌范围；home 是否追踪；life 弹寿命；spread 扇形张角
//   rad        环绕轨道半径；radBase/radPerLv 爆发/领域半径
//   slow       领域减速比例（0~1）；cdHit 领域/环绕每次命中同一敌人的间隔
// effect= 被动加成（只有 passive 用得上，按「层数」累加）
//   spd atkSpd pickup regen xpMul dmg crit maxhp armor herb
//
// minLv: 入门最低境界等级 —— 境界不到，连门都入不了
// 层数上限另受境界封顶（realmSkillCap）：炼气 3、筑基 4、结丹 5、元婴 6、化神 7、炼虚/合体 8、大乘/渡劫 9、真仙 10、金仙 11、太乙 12、大罗 13
// 学过 ≠ 身上在用：ipher actives 要装到身上才起效；passive 学会即常驻。
// 大境界一破，身上的旧功法自动卸下，只留一门主力。

window.SKILLS = [
  // ============ 炼气期：七玄门根基 → 太南小会 → 血色禁地 → 天星城 ============
  { id: 'sword', name: '驱物术', icon: '💫', max: 6, minLv: 1, main: true, type: 'ranged',
    atk: { kind: 'beam', base: 8, perLv: 3, cd: 0.85, countBase: 1, countPerLv: 0.34, pierceBase: 3, piercePerLv: 1 / 3, range: 360, home: false, life: 1.4, vfx: 'qingmang' },
    desc: '以神念御物，一道青光直取最近的敌人；同一缕神念也顺手把四周的灵物摄来，修得越深，神念所及越广。与御风诀、定神符同属长春功所含的三门基础法术，韩立起步就靠它' },
  { id: 'fire', name: '火弹术', icon: '☄️', max: 5, minLv: 5, type: 'ranged_aoe',
    atk: { kind: 'beam', base: 14, perLv: 6, cd: 1.5, countBase: 1, countPerLv: 0.5, range: 520, home: false, life: 1.5, pierceBase: 1, vfx: 'fire' },
    desc: '长春功所含的基础法术：弹出一团红火球，直直打出去。韩立最早会的攻击手段' },
  { id: 'orb', name: '金光罩', icon: '🌟', max: 5, minLv: 8, type: 'aura',
    atk: { kind: 'orbit', base: 6, perLv: 3, rad: 36, countBase: 0, countPerLv: 1, cdHit: 0.4, vfx: 'gold' },
    desc: '金光上人那门护体金光：一层金罩绕身流转，本是护体，近身者也要挨一记。韩立夺来改成了自己的' },
  { id: 'nova', name: '定神符', icon: '🪬', max: 5, minLv: 12, type: 'ranged_aoe',
    atk: { kind: 'burst', base: 10, perLv: 5, cdBase: 4.5, cdPerLv: 0.3, cdMin: 2.5, radBase: 80, radPerLv: 10, range: 9999, vfx: 'gold' },
    desc: '定神符一抖，金色符光炸开，近身者心神一荡。长春功中所含的安神破幻之符' },
  { id: 'frost', name: '冰冻术', icon: '❄️', max: 5, minLv: 20, type: 'aura',
    atk: { kind: 'field', base: 2, perLv: 1, radBase: 60, radPerLv: 8, slow: 0.45, cdHit: 0.5, vfx: 'ice' },
    desc: '长春功所含冰冻术：身周五丈寒气凝结，踏入者行动迟滞' },
  { id: 'changchun', name: '长春功', icon: '🌿', max: 6, minLv: 1, type: 'passive',
    effect: { regen: 0.5, xpMul: 0.05 },
    desc: '墨大夫传授的引气吐纳根基，韩立炼气期的根本功法。缓缓回血，修为略进' },
  { id: 'swift', name: '罗烟步', icon: '💨', max: 5, minLv: 1, type: 'passive',
    effect: { spd: 0.09 },
    desc: '血色禁地所得身法真传，步法如烟，移速大增' },
  { id: 'haste', name: '御风诀', icon: '🌬️', max: 5, minLv: 15, type: 'passive',
    effect: { spd: 0.08 },
    desc: '长春功所含的三门基础法术之一：御风而行，法力不竭则身不停，长途赶路最省力。韩立起步就靠它' },

  // ============ 筑基期：地火之屋 → 乱星海 ============
  { id: 'qingyuan', name: '青元剑诀', icon: '🎋', max: 7, minLv: 36, type: 'passive',
    effect: { dmg: 0.05, atkSpd: 0.02 },
    desc: '青元子创立的剑道根本，韩立筑基后期补全。御剑更利、出手更疾，是刻在他一辈子里的剑法' },
  { id: 'dayan', name: '大衍诀', icon: '🧠', max: 7, minLv: 36, type: 'passive',
    effect: { xpMul: 0.05, crit: 0.015 },
    desc: '元神培炼之法，前四层。神识大增，出手更狠' },

  // ============ 结丹期：乱星海 → 虚天殿 ============
  { id: 'jianfen', name: '剑影分光术', icon: '🗡️', max: 6, minLv: 56, type: 'ranged',
    enlighten: true, prereq: 'qingyuan',   // 原著：青元剑诀第三层神通，可由青元剑诀顿悟进阶
    atk: { kind: 'beam', base: 6, perLv: 2.5, cd: 1.5, countBase: 2, countPerLv: 0.5, range: 460, spread: 0.26, pierceBase: 2, life: 1.3, vfx: 'swordarray' },
    desc: '青元剑诀第三层神通：一剑化数影，同出同归。剑影初成不过本体十之一二，修到九层才有三分之一，影多而每影皆轻' },
  { id: 'shayao', name: '煞妖诀', icon: '🦇', max: 6, minLv: 56, type: 'aura',
    atk: { kind: 'orbit', base: 8, perLv: 4, rad: 42, countBase: 1, countPerLv: 1, cdHit: 0.45, vfx: 'shasha' },
    desc: '玄阴经里炼煞气为攻杀的一路：煞气绕身，触者即伤。修得越深，环越宽' },
  { id: 'xueling', name: '血灵钻', icon: '💢', max: 6, minLv: 60, type: 'ranged',
    atk: { kind: 'beam', base: 26, perLv: 10, cd: 2.4, countBase: 1, countPerLv: 0.34, range: 520, pierceBase: 3, life: 1.2, vfx: 'drill' },
    desc: '煞丹术体系的杀招：精血凝成一枚钻，指劲打出，专破护体灵光' },
  // 原著 V6C914–915《明王诀》：大晋佛宗冯家先祖的玉简，韩立元婴期才得、参研数年。
  { id: 'mingwang', name: '明王诀', icon: '🧘', max: 5, minLv: 82, type: 'passive',
    effect: { armor: 0.05, maxhp: 60 },
    desc: '佛门炼体之法，借煞气淬身、化煞不伤神。痛是真痛，扛过去肉身就是一重法宝' },
  // 原著 V5C605《血影遁》：乱星海兽皮书上的妖族身法，韩立元婴期才得。
  { id: 'jifeng', name: '疾风九变', icon: '🌪️', max: 5, minLv: 82, type: 'passive',
    effect: { spd: 0.07, atkSpd: 0.04 },
    desc: '妖族禽修的身法：九转之间身形如风，配风雷翅可再快一线' },
  { id: 'xuelian', name: '血炼神光', icon: '🩸', max: 6, minLv: 56, type: 'ranged',
    atk: { kind: 'beam', base: 18, perLv: 7, cd: 1.8, countBase: 1, countPerLv: 0.34, range: 480, pierceBase: 2, life: 1.3, leech: 0.35, vfx: 'blood' },
    desc: '越皇所修的血炼之法：一道血光打出去，沾者精血被夺，三成五化回己身' },
  // 原著 V6C861《重返落云》：大衍神君改制三十一种材料，韩立**元婴后期**才炼成 —— 结丹期学不到。
  { id: 'sanyan', name: '三焰扇', icon: '🪭', max: 6, minLv: 82, type: 'ranged_aoe',
    atk: { kind: 'spread', base: 11, perLv: 4, cd: 2.6, countBase: 3, countPerLv: 0.5, range: 480, home: false, life: 1.2, spread: 0.5, pierceBase: 1, vfx: 'fan' },
    desc: '虚天殿所得古宝扇形仿法，三色火扇一扇到底，正面一片都过不去' },
  { id: 'fenglei', name: '风雷翅', icon: '🪽', max: 6, minLv: 56, type: 'passive',
    effect: { spd: 0.12 },
    desc: '乱星海炼器所得飞行翼，背生双翼，闪转腾挪都快人一线' },
  // 原著 V9C1737《戎族》：梵圣金身的金光神通，要到炼虚之后才由金身显出 —— 结丹期不该有。
  { id: 'tongbao', name: '洞漩金光', icon: '🕳️', max: 6, minLv: 150, type: 'aura',
    atk: { kind: 'field', base: 14, perLv: 6, radBase: 70, radPerLv: 10, slow: 0.6, cdHit: 0.45, vfx: 'gold' },
    desc: '梵圣金身的神通：掌中一团金色漩涡，四周空气一紧，遁光都动不得。被吸住的，多半出不来' },

  // ============ 元婴期：天南 → 坠魔谷 → 大晋 ============
  { id: 'dageng', name: '大庚剑阵', icon: '⚔️', max: 7, minLv: 82, type: 'ranged',
    atk: { kind: 'beam', base: 20, perLv: 8, cd: 2.2, countBase: 4, countPerLv: 0.34, range: 560, spread: 0.3, pierceBase: 3, life: 1.5, vfx: 'swordarray' },
    desc: '庚精入剑，青竹蜂云剑为骨：一阵五道剑气齐出，元婴期的主杀招' },
  { id: 'tiandu', name: '天都尸火', icon: '🔥', max: 7, minLv: 82, type: 'ranged_aoe',
    atk: { kind: 'burst', base: 22, perLv: 9, cdBase: 5.0, cdPerLv: 0.3, cdMin: 3.0, radBase: 110, radPerLv: 12, range: 9999, vfx: 'corpsefire' },
    desc: '魔道尸火，焚的是魂不是身。一团绿黑阴火落下去，方圆十丈自燃' },
  // 原著 V7C1255《力压二妖》：金蛟王身上夺来，韩立化神之后才炼（元婴期拿不到）。
  { id: 'cuigu', name: '淬骨诀', icon: '🦴', max: 5, minLv: 112, type: 'passive',
    effect: { maxhp: 130, regen: 0.6 },
    desc: '金蛟王身上夺来的炼体法：把骨头当法宝淬，淬成了，单臂举万斤' },
  { id: 'tuotian', name: '托天魔功', icon: '🗿', max: 5, minLv: 86, type: 'passive',
    effect: { armor: 0.08, maxhp: 50 },
    desc: '乱星海的防御魔功：覆一层金鳞在皮肉下，寻常法宝打上去只留一道白痕' },
  { id: 'xueying', name: '血影遁', icon: '🌫️', max: 5, minLv: 86, type: 'passive',
    effect: { spd: 0.12, armor: 0.03 },
    desc: '燃精血换一线生机：一遁百里，回头时只剩一道血影' },
  { id: 'dayan2', name: '大衍诀·后三层', icon: '🔮', max: 7, minLv: 82, type: 'passive',
    effect: { xpMul: 0.06, crit: 0.02 },
    desc: '大衍神君亲手补全的那半卷。神识通天，看一眼就能想明白对方下一招往哪去' },
  { id: 'leishen', name: '辟邪神雷', icon: '🌩️', max: 7, minLv: 82, type: 'ranged_aoe',
    atk: { kind: 'thunder', base: 14, perLv: 6, cd: 2.4, countBase: 1, countPerLv: 0.34, range: 560, vfx: 'thunder' },
    desc: '韩立专修克制魔功的神雷，以金雷竹为引，自天劈落。魔道见此雷，先矮三分' },
  { id: 'qinxian', name: '惊神刺', icon: '🪡', max: 7, minLv: 82, type: 'ranged_aoe',
    atk: { kind: 'burst', base: 26, perLv: 9, cdBase: 4.2, cdPerLv: 0.25, cdMin: 2.6, radBase: 120, radPerLv: 16, range: 9999, vfx: 'soul' },
    desc: '大衍诀演出的神识杀招：一道神念凝成尖刺扎进识海，荡开的余波远近皆受' },
  { id: 'shishen', name: '失神刺', icon: '🔱', max: 7, minLv: 102, type: 'ranged',
    enlighten: true, prereq: 'qinxian',   // 原著：参照惊神刺自创的简化版，可由惊神刺顿悟进阶
    atk: { kind: 'homing', base: 9, perLv: 4, cd: 2.6, countBase: 1, countPerLv: 0.34, range: 520, pierce: 1, life: 2.2, vfx: 'soul', stun: 0.65 },
    desc: '参照惊神刺自创的简化版：一缕神念扎进识海，人不伤，神先懵。一击之后自己也头晕，再无力补第二下' },
  { id: 'huashen', name: '身外化身', icon: '👥', max: 5, minLv: 110, type: 'passive',
    effect: { dmg: 0.04 }, avatar: true,
    desc: '玄阴经里的分神之法：以曲魂养出一具化身，替你出手。它打它的，你打你的' },
  // 原著 V9C1526 / V10C1755《念剑诀》：青元剑诀最后一门剑阵，韩立**合体期**才布得出。
  { id: 'jzhen', name: '青蟠剑阵', icon: '🐍', max: 7, minLv: 200, type: 'aura',
    atk: { kind: 'orbit', base: 12, perLv: 5, rad: 78, countBase: 4, countPerLv: 0.5, cdHit: 0.35, vfx: 'swordarray' },
    desc: '青蟠剑阵成了：四柄飞剑绕身不急不缓，进圈的就挨剑。剑阵一圆，人便是一处绝地' },
  { id: 'heisha', name: '黑煞修罗功', icon: '👹', max: 7, minLv: 102, type: 'ranged_aoe',
    atk: { kind: 'burst', base: 20, perLv: 8, cdBase: 4.8, cdPerLv: 0.3, cdMin: 2.8, radBase: 100, radPerLv: 11, range: 9999, vfx: 'shasha' },
    desc: '玄阴经里的修罗一路：一身黑煞鼓到极处炸开，三尺之内尽成血雾' },
  { id: 'jinshen', name: '禁神术', icon: '🔒', max: 7, minLv: 112, type: 'ranged',
    atk: { kind: 'homing', base: 10, perLv: 4, cd: 3.2, countBase: 1, countPerLv: 0.2, range: 520, life: 2.4, vfx: 'seal', stun: 1.15 },
    desc: '锁神而非伤身：一道禁制扣住对方神识，人还站着，念头动不了' },
  { id: 'lihun', name: '离魂术', icon: '👁️', max: 6, minLv: 102, type: 'ranged',
    atk: { kind: 'homing', base: 11, perLv: 5, cd: 2.2, countBase: 2, countPerLv: 0.34, range: 480, life: 2.0, vfx: 'soul', stun: 0.45 },
    desc: '阴术之一：把魂往外勾一把，对方愣神的工夫，够你走完一招' },
  { id: 'mengyin', name: '梦引术', icon: '💤', max: 6, minLv: 110, type: 'ranged',
    atk: { kind: 'homing', base: 7, perLv: 3, cd: 2.0, countBase: 1, countPerLv: 0.34, range: 500, life: 2.2, vfx: 'dream', stun: 0.55 },
    desc: '玄阴经所载的秘功：一缕引梦之气渡过去，把对方这一段记忆悄悄抹了。人还醒着，却忘了刚才要做什么' },
  { id: 'huanxing', name: '换形诀', icon: '🎭', max: 5, minLv: 112, type: 'passive',
    effect: { armor: 0.05, spd: 0.08 },
    desc: '换一副皮相行走：气息身形都能改。只是术一施开，一身法力只动得七成' },
  // 原著 V8C1351《百脉炼宝诀》：佛魔同源的炼体法，灵界才见（人界大晋佛宗只有金刚诀一脉）。
  { id: 'fansheng', name: '梵圣真魔功', icon: '🕉️', max: 6, minLv: 150, type: 'passive',
    enlighten: true, prereq: 'mingwang',  // 原著：明王诀走到尽头的模样，可由明王诀顿悟进阶
    effect: { armor: 0.06, maxhp: 110, dmg: 0.03 },
    desc: '明王诀走到尽头的模样：佛魔同体，肉身与法力一起压进骨头里' },
  { id: 'shadan', name: '煞丹术', icon: '🔴', max: 5, minLv: 112, type: 'passive',
    effect: { dmg: 0.07, maxhp: 60 },
    desc: '以煞凝丹的备用法门：正路走不通时，拿一身煞气硬压出一颗丹来' },
  { id: 'yuanci', name: '元磁神光', icon: '🧲', max: 7, minLv: 102, type: 'aura',
    atk: { kind: 'field', base: 10, perLv: 8, radBase: 90, radPerLv: 14, slow: 0.62, cdHit: 0.4, vfx: 'magnet' },
    desc: '元磁山炼化之后的重力神光，破化神的门。场中人动不了，还得一直挨' },
  { id: 'wuzi', name: '五子同心魔', icon: '🖐️', max: 7, minLv: 102, type: 'passive',
    effect: { crit: 0.05, dmg: 0.05 },
    desc: '昆吾山所得子母魔头操控法，五魔分神助战，出手更毒' },
  { id: 'xuanyin', name: '玄阴经', icon: '📕', max: 6, minLv: 56, type: 'passive',
    effect: { dmg: 0.06, armor: 0.04 },
    desc: '乱星海顶级魔道功法，玄骨、极阴一脉所修。出手更狠、护体更厚；煞妖诀、血炼神光、天都尸火皆由此经而出' },

  // ============ 化神期：人界之巅，只待飞升 ============
  { id: 'pojie', name: '破界符', icon: '🌀', max: 7, minLv: 112, type: 'passive',
    effect: { xpMul: 0.05, pickup: 0.25 },
    desc: '玲珑所留的飞升之凭，空间之力加身。握着它，才知道什么叫界外还有界' }
];

// ---------- 属性（P1-2 神通克制） ----------
// 为什么单列一张表，而不是往每门功法的 atk 里塞一个 attr：
// ① 这张表一眼能读完「哪门克哪路」，改平衡时不用在两百行里翻；
// ② 没登记的功法就是无属性（不吃加成也不吃亏）—— 将来加新功法忘了登记，不会算错。
// 只给**原著有明说**的功法挂属性。克制倍率表在 game.js 的 COUNTER。
window.SKILL_ATTR = {
  // 剑：驱物术、青元剑诀一路的飞剑，对修士最利
  sword: 'jian', jianfen: 'jian', dageng: 'jian', jzhen: 'jian',
  // 火 / 冰：长春功所含的基础法术
  fire: 'huo', sanyan: 'huo', frost: 'bing',
  // 金光罩 / 洞漩金光 / 元磁神光：护体类神通，压得住阴物
  orb: 'guang', tongbao: 'guang', yuanci: 'guang',
  // 符：定神符一抖，金色符光炸开
  nova: 'fu',
  // 阴 / 煞：玄阴经一脉。天都尸火焚的是魂，故归阴
  shayao: 'sha', heisha: 'sha', tiandu: 'yin',
  // 血：血炼神光夺精血，对人最利
  xuelian: 'xue',
  // 血灵钻：原著「专破护体灵光」—— 除了血属性，另给一道破罩加成（wardK）
  xueling: { attr: 'xue', wardK: 2.5 },
  // 神识：惊神刺一脉，克灵体
  qinxian: 'shen', shishen: 'shen', jinshen: 'shen', lihun: 'shen', mengyin: 'shen',
  // 辟邪神雷：韩立专修克制魔功的神雷。雷对魔/煞/阴/血 1.5 倍，是这套系统的头一条
  leishen: 'lei'
};
(function stampSkillAttr() {
  const T = window.SKILL_ATTR || {};
  for (const s of window.SKILLS) {
    const v = T[s.id];
    if (!v) continue;
    const attr = typeof v === 'string' ? v : v.attr;
    s.attr = attr;
    if (s.atk) {
      s.atk.attr = attr;
      if (typeof v === 'object' && v.wardK) s.atk.wardK = v.wardK;
    }
  }
})();

// 境界封顶：一门功法能练到第几层，看人在哪一层
window.realmSkillCap = function (lv) {
  if (lv >= 580) return 13;  // 大罗（仙界篇）
  if (lv >= 520) return 12;  // 太乙（仙界篇）
  if (lv >= 460) return 11;  // 金仙（仙界篇）
  if (lv >= 420) return 10;  // 真仙
  if (lv >= 330) return 9;   // 渡劫
  if (lv >= 260) return 9;   // 大乘
  if (lv >= 200) return 8;   // 合体
  if (lv >= 150) return 8;   // 炼虚
  if (lv >= 112) return 7;   // 化神
  if (lv >= 82) return 6;    // 元婴
  if (lv >= 56) return 5;    // 结丹
  if (lv >= 36) return 4;    // 筑基
  return 3;                  // 炼气
};
window.skillCapById = function (id, lv) {
  const s = window.SKILLS.find(x => x.id === id);
  if (!s) return 0;
  return Math.min(s.max, window.realmSkillCap(lv));
};

// 身上能同时运几门「进攻型」功法：境界越高，能同时运转的越多
// 被动功法不占槽，学会即在身上运转
window.skillSlots = function (lv) {
  if (lv >= 580) return 11;  // 大罗（仙界篇）
  if (lv >= 520) return 10;  // 太乙（仙界篇）
  if (lv >= 460) return 9;   // 金仙（仙界篇）
  if (lv >= 330) return 8;   // 渡劫
  if (lv >= 260) return 7;   // 大乘
  if (lv >= 200) return 7;   // 合体
  if (lv >= 150) return 6;   // 炼虚
  if (lv >= 112) return 5;   // 化神
  if (lv >= 82) return 4;    // 元婴
  if (lv >= 56) return 3;    // 结丹
  if (lv >= 36) return 2;    // 筑基
  return 1;                  // 炼气：只运得动一门
};
window.skillById = function (id) { return window.SKILLS.find(x => x.id === id) || null; };window.isPassiveSkill = function (id) {
  const s = window.skillById(id);
  return !!(s && s.type === 'passive');
};

// ---------- 射程模型：100px → 内切屏幕的椭圆 ----------
// 旧做法是每门功法写死 range 360~640，全部超过屏幕半宽 240 —— 等于一直在打屏幕外的目标。
// 现在改成一条曲线：起步横半轴 100，满进度正好内切屏幕四边，任何方向都不出屏。
//
// 为什么是椭圆不是圆：视口 480×864，玩家居中，横向只剩 240、纵向有 432。
// 用圆（上限 240）会让屏幕上下边缘 432px 处的怪「看得见打不着」，纵向白白浪费一半。
// 椭圆形状恒定，只缩放一个参数，纵半轴 = 横半轴 × (H/W)，所以换设备比例也不会变形。
window.rangeModel = {
  A0: 100,                                    // 起步横半轴（用户定的 100px）
  BANDS: [36, 56, 82, 112, 200, 260, 460],    // 进入下一大境界的最低等级
  MAX_IDX: 7,
  realmIdx(lv) {                              // 0 炼气 … 7 金仙
    let i = 0;
    for (const b of this.BANDS) { if (lv >= b) i++; else break; }
    return i;
  },
  // 进度 t：境界占大头，功法层数在境界之上再补最多 45%。
  // 为什么功法不能独占：功法 max 只有 5~7 层，一局却跨 8 个大境界。
  // 让层数单独决定进度，炼气期把驱物术练满就顶到全屏，后面七个境界没有成长可给了。
  t(lv, max, realmIdx) {
    const r = Math.min(this.MAX_IDX, Math.max(0, realmIdx || 0));
    const baseR = Math.pow(r / this.MAX_IDX, 0.6);   // 指数 0.6：前期涨得快，别让前期太苦
    const sk = Math.min(1, Math.max(0, (lv || 0) / Math.max(1, max || 6)));
    return Math.min(1, baseR + (1 - baseR) * sk * 0.45);
  },
  // 返回椭圆两轴。hw/hh 是屏幕半宽/半高，也是硬上限 —— 屏幕装不下的不硬塞。
  // k 是射程类被动的乘数（祭炼/顿悟），作用在进度上而不是像素上；
  // 进度已经到 1 时它自然归零，收益递减到 0 —— 这是「不超出屏幕」的必然代价。
  axes(lv, max, realmIdx, hw, hh, k) {
    const W2 = hw || 240, H2 = hh || 432;
    let t = this.t(lv, max, realmIdx) * (k || 1);
    t = Math.min(1, Math.max(0, t));
    const ax = Math.min(W2, this.A0 + (W2 - this.A0) * Math.pow(t, 0.75));
    return { ax, ay: Math.min(H2, ax * (H2 / W2)) };
  }
};

// 进攻参数换算：数值由「层数」决定，练熟练层是真能变强的
window.skillAtk = {
  dmg(a, lv) { return (a.base || 0) + (a.perLv || 0) * lv; },
  count(a, lv) { return Math.max(1, Math.floor((a.countBase == null ? 1 : a.countBase) + (a.countPerLv || 0) * lv)); },
  pierce(a, lv) { return Math.max(1, Math.floor((a.pierceBase == null ? 1 : a.pierceBase) + (a.piercePerLv || 0) * lv)); },
  rad(a, lv) { return a.rad != null ? a.rad : ((a.radBase || 60) + (a.radPerLv || 0) * lv); },
  cd(a, lv) {
    if (a.cdBase != null) return Math.max(a.cdMin == null ? 0.3 : a.cdMin, a.cdBase - (a.cdPerLv || 0) * lv);
    return a.cd || 1;
  }
};

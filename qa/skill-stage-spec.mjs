// 功法「修为阶段」规格表（AD 版）
// 回答唯一一个问题：什么人、在什么境界、能学/能用哪些功法，攻击力 / 被动加成 / 特效各自该是什么样。
//
// 口径：
//   1) minLv = 该功法在原著里「第一次落到韩立手里/他够格修炼」的那个境界起点（不是第一次听说的章）。
//      境界阶梯见 REALM_LAYERS（js/maps.js）：炼气 1–35、筑基 36–55、结丹 56–81、元婴 82–111、
//      化神 112–149、炼虚 150–199、合体 200–259、大乘 260–329、渡劫 330–419、真仙 420–459、
//      金仙 460–519、太乙 520–579、大罗 580–639、道祖 640。
//   2) 法诀书 req === minLv；发这本书的图（通关等级）不得低于 minLv（qa/verify-canon-combat B 组）。
//   3) 进攻型（atk）走装配槽 skillSlots(lv)；被动（passive）学会即常驻、不占槽，经 PASSIVE_SOFT_CAP 双曲软封顶。
//   4) 攻击力：ACTIVE_SPEC.band 是「满层单体 DPS」的合理带（口径：beam/homing/spread/thunder = 单发伤×枚数÷冷却；
//      burst = 单发伤÷冷却；orbit/field = 每跳伤÷命中间隔）。带子按「功法解锁所在大境界」给，防止一门功法跨境界碾压。
//   5) 美术：ATTRIBUTE_VFX 锁「属性 → 允许的 vfx」——雷必金白雷弧、剑必青碧/金剑、神识必魂/符/梦、阴必尸火/冰/冥斩…
//      vfx 是否真有绘制分支由 qa/verify-skill-vfx.mjs 守；本表只守「哪门功法该长什么样」。
//
// 改动指南：改任何功法的 minLv / 数值 / 属性 / vfx，都要同步这张表并过 node qa/verify-skill-stage.mjs。

// 十四大境界的探针节点（取该境界最后一层：此时该境界的功法应全数解锁）
export const STAGES = [
  { key: 'lianqi',  name: '炼气期', lv: 35,  slots: 1,  cap: 3 },
  { key: 'zhuji',   name: '筑基期', lv: 48,  slots: 2,  cap: 4 },
  { key: 'jiedan',  name: '结丹期', lv: 72,  slots: 3,  cap: 5 },
  { key: 'yuanying', name: '元婴期', lv: 102, slots: 4,  cap: 6 },
  { key: 'huashen', name: '化神期', lv: 132, slots: 5,  cap: 7 },
  { key: 'lianxu',  name: '炼虚期', lv: 180, slots: 6,  cap: 8 },
  { key: 'heti',    name: '合体期', lv: 240, slots: 7,  cap: 8 },
  { key: 'dacheng', name: '大乘期', lv: 300, slots: 7,  cap: 9 },
  { key: 'dujie',   name: '渡劫期', lv: 330, slots: 8,  cap: 9 },
  { key: 'zhenxian', name: '真仙',  lv: 420, slots: 8,  cap: 10 },
  { key: 'jinxian', name: '金仙',   lv: 460, slots: 9,  cap: 11 },
  { key: 'taiyi',   name: '太乙',   lv: 520, slots: 10, cap: 12 },
  { key: 'daluo',   name: '大罗',   lv: 580, slots: 11, cap: 13 },
  { key: 'daozu',   name: '道祖',   lv: 640, slots: 11, cap: 13 }
];

// 全 77 门：id → { lv: minLv, t: 'A' 进攻型 / 'P' 被动, ref: 原著卷章引文（须在 desc 里出现）, note }
export const STAGE_SPEC = {
  // ---- 炼气期（1–35）----
  changchun:  { lv: 1,  t: 'P', ref: 'V1C30',  note: '长春功：七玄门墨大夫所授起手吐纳诀' },
  swift:      { lv: 1,  t: 'P', ref: 'V1C40',  note: '罗烟步：长春功附术' },
  sword:      { lv: 1,  t: 'A', ref: 'V1C67',  note: '驱物术：韩立第一门主攻' },
  fire:       { lv: 5,  t: 'A', ref: 'V1C67',  note: '火弹术' },
  tianyan:    { lv: 7,  t: 'P', ref: 'V1C67',  note: '天眼术' },
  orb:        { lv: 8,  t: 'A', ref: 'V1C88',  note: '金光罩' },
  nova:       { lv: 12, t: 'A', ref: 'V1C54/57', note: '定神符' },
  haste:      { lv: 15, t: 'P', ref: 'V1C67',  note: '御风诀' },
  frost:      { lv: 20, t: 'A', ref: 'V2C138', note: '冰冻术（太南小会八法之一）' },
  // ---- 筑基期（36–55；带 56–81 结丹）----
  dayan:      { lv: 36, t: 'P', ref: 'V3C232', note: '大衍诀' },
  qingyuan:   { lv: 36, t: 'P', ref: 'V3C217', note: '青元剑诀' },
  heisha:     { lv: 38, t: 'A', ref: 'V3C299/330', note: '黑煞修罗功' },
  shadan:     { lv: 38, t: 'P', ref: 'V3C330', note: '煞丹术' },
  shayao:     { lv: 38, t: 'A', ref: 'V3C330', note: '煞妖诀' },
  xuelian:    { lv: 38, t: 'A', ref: 'V3C330', note: '血炼神光' },
  xueling:    { lv: 38, t: 'A', ref: 'V3C326', note: '血灵钻' },
  hutijian:   { lv: 42, t: 'A', ref: 'V3C216', note: '护体剑盾' },
  sanzhong:   { lv: 42, t: 'P', ref: 'V3C241', note: '三转重元功' },
  // ---- 结丹期（56–81）----
  fenglei:    { lv: 56, t: 'P', ref: 'V4C545', note: '风雷翅' },
  huanxing:   { lv: 56, t: 'P', ref: 'V4C534', note: '换形诀：V4C534 结丹中期已在修（AD 由 82 下调 56）' },
  jianfen:    { lv: 56, t: 'A', ref: 'V3C217', note: '剑影分光术：V3C217 筑基初期已提，结丹前可学' },
  leishen:    { lv: 56, t: 'A', ref: 'V4C426/444', note: '辟邪神雷：V4C424 结丹期剑上已控着雷（AD 由 82 下调 56）' },
  xuanyin:    { lv: 56, t: 'P', ref: 'V4C519', note: '玄阴经' },
  jifeng:     { lv: 76, t: 'P', ref: 'V5C605', note: '疾风九变：结丹后期兽皮书' },
  xueying:    { lv: 76, t: 'P', ref: 'V5C605', note: '血影遁：与疾风九变同书（AD 由 86 下调 76）' },
  // ---- 元婴期（82–111）----
  dageng:     { lv: 82, t: 'A', ref: 'V5C759', note: '大庚剑阵' },
  dayan2:     { lv: 82, t: 'P', ref: 'V6C945', note: '大衍诀·后三层' },
  huashen:    { lv: 82, t: 'P', ref: 'V4C373', note: '身外化身：原著「只能筑基后修士才可修炼」' },
  jinshen:    { lv: 82, t: 'A', ref: 'V4C406', note: '禁神术：V4C406 元婴才能施' },
  lihun:      { lv: 82, t: 'A', ref: 'V5C793', note: '离魂术' },
  mengyin:    { lv: 82, t: 'A', ref: 'V5C657', note: '梦引术' },
  mingwang:   { lv: 82, t: 'P', ref: 'V6C915', note: '明王诀：人界佛宗一脉（原作最早见）' },
  pojie:      { lv: 82, t: 'P', ref: 'V6C1120', note: '破界符' },
  qinxian:    { lv: 82, t: 'A', ref: 'V6C947', note: '惊神刺' },
  sanyan:     { lv: 82, t: 'A', ref: 'V6C822/861', note: '三焰扇' },
  shishen:    { lv: 82, t: 'A', ref: 'V6C1046', note: '失神刺' },
  tiandu:     { lv: 82, t: 'A', ref: 'V4C406/519', note: '天都尸火：V4C406 元婴才能施' },
  wuzi:       { lv: 82, t: 'P', ref: 'V6C1002', note: '五子同心魔' },
  xuanmu:     { lv: 82, t: 'P', ref: 'V5C657/671', note: '玄牡化婴大法' },
  yinmo:      { lv: 82, t: 'A', ref: 'V4C573', note: '阴魔斩：V4C573 元婴才有资格' },
  tuotian:    { lv: 86, t: 'P', ref: 'V4C457', note: '托天魔功' },
  jingang:    { lv: 102, t: 'P', ref: 'V7C1196', note: '金刚诀：元婴后期得' },
  yuanci:     { lv: 102, t: 'A', ref: 'V7C1210', note: '元磁神光' },
  cuigu:      { lv: 110, t: 'P', ref: 'V7C1256', note: '淬骨诀：V7C1256' },
  // ---- 化神期（112–149）----
  baimai:     { lv: 132, t: 'P', ref: 'V8C1351', note: '百脉炼宝诀：V8C1351 化神后期灵地金阙玉书所得（AD 由 150 下调 132）' },
  chunli:     { lv: 132, t: 'A', ref: 'V9C1526', note: '春黎剑阵：青蟠剑阵残篇，化神中后期（AD 由 150 下调 132）' },
  fansheng:   { lv: 132, t: 'P', ref: 'V8C1351', note: '梵圣真魔功：与百脉炼宝诀同源（AD 由 150 下调 132）' },
  fenglei3:   { lv: 132, t: 'P', ref: 'V9C1392', note: '三炼风雷翅：V9C1392 化神后期（AD 由 200 下调 132）' },
  jilei:      { lv: 132, t: 'A', ref: 'V9C1473', note: '祭雷术：V9C1473（AD 由 150 下调 132）' },
  jingzhe:    { lv: 132, t: 'P', ref: 'V9C1425', note: '惊蛰十二变：V9C1425（AD 由 165 下调 132）' },
  // ---- 炼虚期（150–199）----
  jzhen:      { lv: 150, t: 'A', ref: 'V10C1755', note: '青蟠剑阵：V10C1755 炼虚期已能布下（AD 由 200 下调 150）' },
  tongbao:    { lv: 150, t: 'A', ref: 'V9C1738', note: '洞漩金光：V9C1738/1739' },
  lianshen:   { lv: 180, t: 'P', ref: 'V9C1740', note: '炼神术：V9C1740（AD 由 200 下调 180）' },
  nianjian:   { lv: 180, t: 'A', ref: 'V10C1755', note: '念剑诀：V10C1755 炼虚后期（AD 由 200 下调 180）' },
  // ---- 合体期（200–259）----
  niling:     { lv: 200, t: 'A', ref: 'V10C1824', note: '逆灵真阴大法：V10C1824 合体（AD 由 420 下调 200）' },
  wandu:      { lv: 200, t: 'P', ref: 'V10C1840', note: '万毒混元身：V10C1840（AD 由 260 下调 200）' },
  wangqing:   { lv: 220, t: 'P', ref: 'V10C1970', note: '忘情诀：V10C1970 合体中（AD 由 330 下调 220）' },
  jingang2:   { lv: 240, t: 'A', ref: 'V10C1861', note: '金罡灭魔神雷：V10C1861 合体后期（AD 由 260 下调 240）' },
  wuzang:     { lv: 260, t: 'P', ref: 'V11C2334', note: '五藏锻元功：V11C2334 大乘' },
  // ---- 仙界：真仙（420–459）/ 金仙（460–519）/ 太乙（520–579）/ 大罗（580–639）----
  dazhoutian: { lv: 420, t: 'P', ref: 'X2C295', note: '大周天星元功：X2C295（AD 由 460 下调 420）' },
  niandan:    { lv: 420, t: 'P', ref: 'X1C32',  note: '逆丹诀：X1C32 真仙（AD 由 430 下调 420）' },
  nuoyi:      { lv: 420, t: 'P', ref: 'X1C51/52', note: '小挪移空间术：X1C51/52（AD 由 440 下调 420）' },
  xiaobeidou: { lv: 420, t: 'P', ref: 'X1C38',  note: '小北斗星元功：X1C38 真仙' },
  zhenyan:    { lv: 420, t: 'P', ref: 'X2C197', note: '真言化轮经：X2C197（AD 由 540 下调 420）' },
  dawuxing:   { lv: 460, t: 'P', ref: 'X3C674', note: '大五行幻世诀：X3C674（AD 由 520 下调 460）' },
  shennianqiu: { lv: 460, t: 'A', ref: 'X3C580', note: '神念囚笼：X3C580（AD 由 520 下调 460）' },
  xuanming:   { lv: 460, t: 'P', ref: 'X2C466', note: '玄煞暝灵功：X2C466 金仙' },
  buxiu:      { lv: 520, t: 'A', ref: 'X4C1148', note: '不朽金云：X4C1148（AD 由 580 下调 520）' },
  dalijingang: { lv: 520, t: 'P', ref: 'X3C876', note: '大力金刚诀：X3C876' },
  dutian:     { lv: 520, t: 'A', ref: 'X4C1191', note: '都天神雷：X4C1191（AD 由 580 下调 520）' },
  mieshi:     { lv: 520, t: 'A', ref: 'X4C1151', note: '灭时神光：X4C1151（AD 由 580 下调 520）' },
  tiansha:    { lv: 520, t: 'P', ref: 'X3C890', note: '天煞镇狱功：X3C890（AD 由 560 下调 520）' },
  tongtian:   { lv: 520, t: 'A', ref: 'X4C1068', note: '通天剑阵：X4C1068（AD 由 580 下调 520）' },
  wulei:      { lv: 520, t: 'A', ref: 'X4C1123', note: '五雷正法真经：X4C1123（AD 由 580 下调 520）' },
  yuhua:      { lv: 520, t: 'P', ref: 'X3C856', note: '羽化飞升功：X3C856' },
  zhuanling:  { lv: 520, t: 'P', ref: 'X4C1158', note: '真言转灵法：X4C1158（AD 由 580 下调 520）' },
  wujiemie:   { lv: 580, t: 'A', ref: 'X5C1331', note: '大五行灭绝拳：X5C1331 大罗（AD 由 640 下调 580）' }
};

// 36 门进攻型：形态 / 属性 / 特效 / 满层单体 DPS 合理带
export const ACTIVE_SPEC = {
  sword:      { kind: 'beam',    attr: 'jian',  vfx: 'qingmang',    band: [10, 110] },
  fire:       { kind: 'beam',    attr: 'huo',   vfx: 'fire',        band: [10, 110] },
  orb:        { kind: 'orbit',   attr: 'guang', vfx: 'gold',        band: [10, 110] },
  nova:       { kind: 'burst',   attr: 'fu',    vfx: 'gold',        band: [10, 110] },
  frost:      { kind: 'field',   attr: 'bing',  vfx: 'ice',         band: [10, 110] },
  heisha:     { kind: 'burst',   attr: 'sha',   vfx: 'shasha',      band: [20, 140] },
  shayao:     { kind: 'orbit',   attr: 'sha',   vfx: 'shasha',      band: [20, 140] },
  xuelian:    { kind: 'beam',    attr: 'xue',   vfx: 'blood',       band: [20, 140] },
  xueling:    { kind: 'beam',    attr: 'xue',   vfx: 'drill',       band: [20, 140] },
  hutijian:   { kind: 'orbit',   attr: 'jian',  vfx: 'swordshield', band: [20, 140] },
  jianfen:    { kind: 'beam',    attr: 'jian',  vfx: 'swordarray',  band: [20, 140] },
  leishen:    { kind: 'thunder', attr: 'lei',   vfx: 'thunder',     band: [20, 140] },
  dageng:     { kind: 'beam',    attr: 'jian',  vfx: 'swordarray',  band: [10, 230] },
  jinshen:    { kind: 'homing',  attr: 'shen',  vfx: 'seal',        band: [10, 230] },
  lihun:      { kind: 'homing',  attr: 'shen',  vfx: 'soul',        band: [10, 230] },
  mengyin:    { kind: 'homing',  attr: 'shen',  vfx: 'dream',       band: [10, 230] },
  qinxian:    { kind: 'burst',   attr: 'shen',  vfx: 'soul',        band: [10, 230] },
  sanyan:     { kind: 'spread',  attr: 'huo',   vfx: 'fan',         band: [10, 230] },
  shishen:    { kind: 'homing',  attr: 'shen',  vfx: 'soul',        band: [10, 230] },
  tiandu:     { kind: 'burst',   attr: 'yin',   vfx: 'corpsefire',  band: [10, 230] },
  yinmo:      { kind: 'beam',    attr: 'yin',   vfx: 'nether',      band: [10, 230] },
  yuanci:     { kind: 'field',   attr: 'guang', vfx: 'magnet',      band: [10, 230] },
  chunli:     { kind: 'orbit',   attr: 'jian',  vfx: 'swordarray',  band: [100, 250] },
  jilei:      { kind: 'thunder', attr: 'lei',   vfx: 'thunder',     band: [100, 250] },
  jzhen:      { kind: 'orbit',   attr: 'jian',  vfx: 'swordarray',  band: [100, 360] },
  tongbao:    { kind: 'field',   attr: 'guang', vfx: 'gold',        band: [100, 360] },
  nianjian:   { kind: 'beam',    attr: 'jian',  vfx: 'gold',        band: [100, 360] },
  niling:     { kind: 'field',   attr: 'yin',   vfx: 'ice',         band: [150, 450] },
  jingang2:   { kind: 'thunder', attr: 'lei',   vfx: 'thunder',     band: [150, 450] },
  shennianqiu: { kind: 'homing', attr: 'shen',  vfx: 'soul',        band: [140, 300] },
  buxiu:      { kind: 'orbit',   attr: 'guang', vfx: 'goldcloud',   band: [300, 660] },
  dutian:     { kind: 'thunder', attr: 'lei',   vfx: 'thunder',     band: [300, 660] },
  mieshi:     { kind: 'beam',    attr: null,    vfx: 'time',        band: [300, 660] },
  tongtian:   { kind: 'orbit',   attr: 'jian',  vfx: 'swordarray',  band: [300, 660] },
  wulei:      { kind: 'thunder', attr: 'lei',   vfx: 'thunder',     band: [300, 660] },
  wujiemie:   { kind: 'burst',   attr: null,    vfx: 'fist',        band: [300, 400] }
};

// 41 门被动：只允许加这些字段（每层数值有上限，见 PASSIVE_PER_LAYER_MAX）
export const PASSIVE_SPEC = {
  changchun: ['regen', 'xpMul'],
  swift: ['spd'],
  tianyan: ['crit', 'xpMul'],
  haste: ['spd'],
  dayan: ['xpMul', 'crit'],
  qingyuan: ['dmg', 'atkSpd'],
  shadan: ['dmg', 'maxhp'],
  sanzhong: ['xpMul', 'regen'],
  fenglei: ['spd'],
  huanxing: ['armor', 'spd'],
  xuanyin: ['dmg', 'armor'],
  jifeng: ['spd', 'atkSpd'],
  xueying: ['spd', 'armor'],
  dayan2: ['xpMul', 'crit'],
  huashen: ['dmg'],
  mingwang: ['armor', 'maxhp'],
  pojie: ['xpMul', 'pickup'],
  wuzi: ['crit', 'dmg'],
  xuanmu: ['maxhp', 'regen'],
  tuotian: ['armor', 'maxhp'],
  jingang: ['maxhp', 'armor'],
  cuigu: ['maxhp', 'regen'],
  baimai: ['maxhp', 'armor'],
  fansheng: ['armor', 'maxhp', 'dmg'],
  fenglei3: ['atkSpd', 'spd'],
  jingzhe: ['spd', 'atkSpd'],
  lianshen: ['xpMul', 'crit'],
  wandu: ['maxhp', 'armor'],
  wangqing: ['xpMul', 'crit', 'dmg'],
  wuzang: ['maxhp', 'dmg', 'regen'],
  dazhoutian: ['maxhp', 'armor'],
  niandan: ['xpMul'],
  nuoyi: ['spd', 'armor'],
  xiaobeidou: ['maxhp', 'armor'],
  zhenyan: ['maxhp', 'armor'],
  dawuxing: ['dmg', 'maxhp'],
  xuanming: ['dmg', 'maxhp'],
  dalijingang: ['armor', 'maxhp'],
  tiansha: ['dmg', 'maxhp'],
  yuhua: ['spd', 'maxhp'],
  zhuanling: ['xpMul', 'dmg']
};

// 被动每层单项上限（「兼具娱乐性」的底线：任何一门被动单层都不该超过这些数）
export const PASSIVE_PER_LAYER_MAX = {
  dmg: 0.3, crit: 0.06, armor: 0.15, maxhp: 400, spd: 0.15, atkSpd: 0.12,
  regen: 1.0, xpMul: 0.12, pickup: 0.3
};

// 被动全域软封顶（双曲：eff = raw / (1 + raw / cap)）—— 学满四十一门也不无限膨胀
export const PASSIVE_SOFT_CAP = {
  dmg: 1.6, crit: 0.6, armor: 0.6, maxhp: 6000, spd: 1.0, atkSpd: 0.5,
  regen: 8, xpMul: 1.0, pickup: 1.0, herb: 0.2, drop: 0.1, leech: 0.2
};

// 属性 → 允许的特效（美术气质守原著）
export const ATTRIBUTE_VFX = {
  jian: ['qingmang', 'swordarray', 'gold', 'swordshield'],
  huo: ['fire', 'fan'],
  guang: ['gold', 'magnet', 'goldcloud', 'swordshield'],
  fu: ['gold'],
  bing: ['ice'],
  sha: ['shasha'],
  xue: ['blood', 'drill'],
  shen: ['soul', 'seal', 'dream'],
  yin: ['corpsefire', 'ice', 'nether'],
  lei: ['thunder'],
  __none: ['time', 'fist']
};

// 灵界 / 仙界功法是否真挂上了属性（AD 版补盖：此前 10 门全是无属性）
export const STAGE_ATTR_LOCK = {
  jilei: 'lei', jingang2: 'lei', wulei: 'lei', dutian: 'lei',
  chunli: 'jian', nianjian: 'jian', tongtian: 'jian',
  shennianqiu: 'shen', buxiu: 'guang', niling: 'yin'
};

// 派生：某等级段该境界能用的进攻型 / 被动 id 清单
export function unlockedAt(lv) {
  const act = [], pas = [];
  for (const id in STAGE_SPEC) {
    const s = STAGE_SPEC[id];
    if (s.lv <= lv) (s.t === 'A' ? act : pas).push(id);
  }
  return { act: act.sort(), pas: pas.sort() };
}

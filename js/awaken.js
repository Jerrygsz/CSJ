// 玩法第二批（20261219J）：功法觉醒 · 流派共鸣 · 本命法相
// 纯数据与规则表：引擎消费点全在 game.js ——
//   awakenPatch(s, a)：进攻型功法觉醒后改一份出手配置副本（不改原表）；被动觉醒在 passiveSumRaw 里按 1.5 倍累加；
//   resonancesOf(skills)：身上运转的功法里同系满 3 门成一派（剑鸣 / 雷动 / 煞渊 / 不灭 / 通玄 / 五行），由 charmBonus 汇总消费；
//   本命法相：常数在此，记账（save.phases）与定时现身都在 game.js。

window.AWAKEN_KINDS = {
  beam:    { name: '分光', desc: '弹道多一道，贯穿 +2' },
  homing:  { name: '追魂', desc: '多追一道，出手更疾' },
  spread:  { name: '漫天', desc: '多扇两道' },
  thunder: { name: '连锁', desc: '多落一道' },
  orbit:   { name: '罡环', desc: '多绕一枚，环径更阔' },
  field:   { name: '天罗', desc: '领域更宽，迟滞更深' },
  burst:   { name: '镇岳', desc: '范围 +18，伤害 +20%' },
  passive: { name: '圆满', desc: '被动效果 +50%' }
};
window.awakenKindOf = function (s) {
  if (!s) return null;
  if (s.type === 'passive' || !s.atk) return 'passive';
  return window.AWAKEN_KINDS[s.atk.kind] ? s.atk.kind : 'beam';
};
window.awakenInfoOf = function (s) {
  const k = window.awakenKindOf(s);
  const d = window.AWAKEN_KINDS[k] || window.AWAKEN_KINDS.beam;
  return { kind: k, name: d.name, desc: d.desc };
};
// 觉醒质变：只动这一份副本；弹数 / 穿透 / 范围 / 间隔都落在 skillAtk 的既有字段上
window.awakenPatch = function (s, a) {
  if (!a) return a;
  const k = window.awakenKindOf(s);
  const o = Object.assign({}, a);
  if (k === 'beam') {
    o.countBase = (o.countBase == null ? 1 : o.countBase) + 1;
    o.pierceBase = (o.pierceBase == null ? 1 : o.pierceBase) + 2;
  } else if (k === 'homing') {
    o.countBase = (o.countBase == null ? 1 : o.countBase) + 1;
    if (o.cd != null) o.cd *= 0.9;
    if (o.cdBase != null) o.cdBase *= 0.9;
  } else if (k === 'spread') {
    o.countBase = (o.countBase == null ? 1 : o.countBase) + 2;
  } else if (k === 'thunder') {
    o.countBase = (o.countBase == null ? 1 : o.countBase) + 1;
  } else if (k === 'orbit') {
    o.countBase = (o.countBase == null ? 1 : o.countBase) + 1;
    if (o.rad != null) o.rad = o.rad * 1.12;
    if (o.cdHit != null) o.cdHit *= 0.85;
  } else if (k === 'field') {
    o.radBase = (o.radBase || 60) + 12;
    o.slow = Math.min(0.75, (o.slow || 0.4) + 0.15);
    if (o.cdHit != null) o.cdHit *= 0.85;
  } else if (k === 'burst') {
    o.radBase = (o.radBase || 60) + 18;
    o.base = (o.base || 0) * 1.2;
    o.perLv = (o.perLv || 0) * 1.2;
    if (o.stun) o.stun += 0.15;
  }
  return o;
};

// ---------- 流派共鸣：六系，身上运转（含被动）同系满 3 门即成一套 ----------
window.SCHOOLS = [
  { id: 'sword',   name: '剑修', res: '剑鸣', desc: '全伤害 +8%',    bonus: { dmg: 0.08 },     color: '#9ad8ff' },
  { id: 'thunder', name: '雷修', res: '雷动', desc: '出手间隔 -8%',  bonus: { atkSpd: 0.08 },  color: '#c9b6ff' },
  { id: 'sha',     name: '煞修', res: '煞渊', desc: '煞气所得 +25%', bonus: { shaGain: 0.25 }, color: '#ff8a7a' },
  { id: 'body',    name: '体修', res: '不灭', desc: '减伤 +8%',      bonus: { armor: 0.08 },   color: '#ffc46b' },
  { id: 'spirit',  name: '神修', res: '通玄', desc: '暴击 +10%',     bonus: { crit: 0.10 },    color: '#9fe0c0' },
  { id: 'five',    name: '五行', res: '五行', desc: '气血上限 +12%', bonus: { maxhp: 0.12 },   color: '#e8d79a' }
];
window.SCHOOL_NEED = 3;
window.SCHOOL_OF = {
  // 剑修（9）
  sword: 'sword', qingyuan: 'sword', jianfen: 'sword', dageng: 'sword', jzhen: 'sword',
  hutijian: 'sword', nianjian: 'sword', chunli: 'sword', tongtian: 'sword',
  // 雷修（7）
  fenglei: 'thunder', fenglei3: 'thunder', leishen: 'thunder', jingang2: 'thunder',
  jilei: 'thunder', wulei: 'thunder', dutian: 'thunder',
  // 煞修（11）
  shayao: 'sha', xueling: 'sha', xuelian: 'sha', xueying: 'sha', heisha: 'sha',
  shadan: 'sha', xuanyin: 'sha', yinmo: 'sha', tiansha: 'sha', xuanming: 'sha', niling: 'sha',
  // 体修（15）
  swift: 'body', haste: 'body', mingwang: 'body', jifeng: 'body', cuigu: 'body',
  tuotian: 'body', huanxing: 'body', fansheng: 'body', jingzhe: 'body', jingang: 'body',
  wandu: 'body', wuzang: 'body', dalijingang: 'body', sanzhong: 'body', baimai: 'body',
  // 神修（20）
  dayan: 'spirit', dayan2: 'spirit', qinxian: 'spirit', shishen: 'spirit', huashen: 'spirit',
  jinshen: 'spirit', lihun: 'spirit', mengyin: 'spirit', wuzi: 'spirit', pojie: 'spirit',
  tianyan: 'spirit', xuanmu: 'spirit', wangqing: 'spirit', lianshen: 'spirit', nuoyi: 'spirit',
  zhenyan: 'spirit', yuhua: 'spirit', shennianqiu: 'spirit', zhuanling: 'spirit', mieshi: 'spirit',
  // 五行（15）
  fire: 'five', orb: 'five', nova: 'five', frost: 'five', changchun: 'five',
  sanyan: 'five', tongbao: 'five', tiandu: 'five', yuanci: 'five', niandan: 'five',
  dawuxing: 'five', xiaobeidou: 'five', dazhoutian: 'five', buxiu: 'five', wujiemie: 'five'
};
window.schoolById = function (id) {
  return (window.SCHOOLS || []).find(function (s) { return s && s.id === id; }) || null;
};
window.resonancesOf = function (skills) {
  if (!skills) return [];
  const cnt = {};
  for (const id in skills) {
    if (!(skills[id] > 0)) continue;
    const sc = window.SCHOOL_OF[id];
    if (sc) cnt[sc] = (cnt[sc] || 0) + 1;
  }
  const out = [];
  for (const s of (window.SCHOOLS || [])) {
    const n = cnt[s.id] || 0;
    if (n >= window.SCHOOL_NEED) {
      out.push({ id: s.id, name: s.name, res: s.res, desc: s.desc, color: s.color, count: n, bonus: s.bonus });
    }
  }
  return out;
};

// ---------- 本命法相（每尊常驻加成 + 战斗中定时现身） ----------
window.PHASE_PER = 0.015;   // 每尊：全伤害 / 气血上限 +1.5%
window.PHASE_CAP = 0.30;    // 加成封顶 +30%（二十尊封顶）
window.PHASE_CD = 12;       // 现身间隔（秒）
window.PHASE_R = 96;        // 现身一击的波及半径

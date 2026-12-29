// 天时异变 · 三关试炼（20261219I）
// 天时：每次入战斗地图（combat / boss / chase）抽一条时令规则，进图前在战前面板可见。
// 三关试炼：每张战斗图三枚星印 —— 通关 / 历练 / 破法；只记最好成绩，不重复发奖，不进主线门槛。
// 数值全部走 game.js 的消费点（damageEnemy / hitPlayer / makeEnemy / spawnBossFrom / gainSha /
// killEnemy / dropStone / resetRun 的精英时间），这里只做数据与规则表，不碰引擎状态。

window.WEATHERS = [
  {
    id: 'thunder', name: '雷雨', tag: '雷', color: '#9ad0ff',
    short: '雷法增威，妖物缓行',
    desc: '墨云压山，雷雨将至：雷法伤害 +25%，妖物遁速 -10%。',
    attrBoost: { lei: 1.25 }, enemySpd: 0.9
  },
  {
    id: 'bloodmoon', name: '血月', tag: '血', color: '#ff8a7a',
    short: '妖物凶猛，所落更厚',
    desc: '月色如血：妖物出手 +20%，掉落与灵石 +30%。',
    enemyDmg: 1.2, dropMul: 1.3, stoneMul: 1.3
  },
  {
    id: 'fog', name: '雾瘴', tag: '瘴', color: '#b6c8a8',
    short: '煞气来得快，妖物借雾欺近',
    desc: '白雾塞谷：煞气所得 +35%，妖物遁速 +8%。',
    shaGain: 1.35, enemySpd: 1.08
  },
  {
    id: 'shatide', name: '煞潮', tag: '煞', color: '#c59bff',
    short: '煞气翻涌，妖物出手更狠',
    desc: '地脉煞动：煞气所得 +20%，妖物出手 +10%。',
    shaGain: 1.2, enemyDmg: 1.1
  },
  {
    id: 'beastking', name: '妖王巡山', tag: '王', color: '#ffc46b',
    short: '精英早至，斩杀多得灵石',
    desc: '妖王巡山：第一只精英提前至 60 息，灵石所得 +25%。',
    eliteAtMul: 0.6, stoneMul: 1.25
  }
];
window.weatherById = function (id) {
  return (window.WEATHERS || []).find(function (w) { return w && w.id === id; }) || null;
};
window.pickWeatherFor = function (m) {
  const W = window.WEATHERS || [];
  if (!W.length) return null;
  // 只有战斗图（combat / boss / chase）抽天时；剧情/坊市/洞府图一律不抽
  if (!m || !(m.type === 'combat' || m.type === 'boss' || m.type === 'chase')) return null;
  if (m.trial) return null;   // 教学战不添乱：先让人看清兵器
  return W[Math.floor(Math.random() * W.length)] || W[0];
};

// ---------- 三关试炼 ----------
// 只有战斗地图有试炼：combat / boss / chase（含 modeRun 变体）。
window.isBattleTrialMap = function (m) {
  return !!m && (m.type === 'combat' || m.type === 'boss' || m.type === 'chase');
};
window.trialFamilyOf = function (m) {
  if (!m) return 'combat';
  if (m.type === 'chase' || m.escapeAt) return 'evade';
  if (m.mode && m.mode.kind) {
    // 潜入 / 脱身类守则：不被逮住、不倒；其余守阵 / 斩尸 / 守住 / 归一同样以「不倒」见真章
    return 'mode';
  }
  if (m.boss || m.extraBoss || m.outroBoss) return 'boss';
  return 'combat';
};
// 历练星的限时线（息）：按该图自身节奏给，不用统一秒表硬卡。
// 第133轮：对决三轮导演图（对决开启的 combat 图）三轮总时长比旧节奏长，限时线统一 ×1.1
// （口径由 game.js 的 window.duelDirectorOn(m) 提供；?duel=0 / ?test=1 基线时它恒为 false，旧口径不动）。
window.trialParTimeOf = function (m) {
  if (!m) return 70;
  let par;
  if (m.mode && m.mode.sec) par = Math.round(m.mode.sec + 15);
  else if (m.escapeAt) par = Math.round(m.escapeAt + 12);
  else if (m.bossAt) par = Math.round(Math.max(45, Math.min(110, m.bossAt * 0.85)));
  else par = 70;
  if (window.duelDirectorOn && window.duelDirectorOn(m)) par = Math.round(par * 1.1);
  return par;
};
// 破法星的目标：按图族给「这一仗最该做的那件事」，人话写清判定。
window.trialGoalOf = function (m) {
  const fam = window.trialFamilyOf(m);
  if (fam === 'boss') {
    return { key: 'boss', name: '破法', desc: '格开一次，或打断首领蓄势', hint: '弹反 / 破绽' };
  }
  if (fam === 'evade') {
    return { key: 'evade', name: '脱身', desc: '全程未倒地', hint: '不倒' };
  }
  if (fam === 'mode') {
    return { key: 'mode', name: '守约', desc: '全程未倒地', hint: '不倒' };
  }
  return { key: 'combat', name: '破法', desc: '弹反格开两次', hint: '弹反 ×2' };
};
window.trialMaskOf = function (m, st, time) {
  const s = st || {};
  const par = window.trialParTimeOf(m);
  const s1 = 1;
  const s2 = ((s.dmgTaken || 0) === 0 || (time || 0) <= par) ? 1 : 0;
  const fam = window.trialFamilyOf(m);
  let s3 = 0;
  if (fam === 'boss') s3 = ((s.parry || 0) > 0 || (s.bossBreak || 0) > 0) ? 1 : 0;
  else if (fam === 'combat') s3 = (s.parry || 0) >= 2 ? 1 : 0;
  else s3 = (s.downs || 0) === 0 ? 1 : 0;
  return s1 | (s2 << 1) | (s3 << 2);
};

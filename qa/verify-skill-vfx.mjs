#!/usr/bin/env node
// 功法施法特效守门 —— 每门进攻功法必须有 vfx，vfx 必须真的被画出来，命中色必须跟上。
// 缘起：给功法补专属施法效果时发现，五门功法的效果与原著错位
//（血灵钻画成剑芒、黑煞画成血红、禁神术只是一颗金点、梦引术和惊神刺同紫）。
// 这一轮把「原著依据」锁成断言：以后谁改 vfx 字段，改错了这里直接红。
import fs from 'fs';

let pass = 0, fail = 0;
const ok = (cond, msg, extra) => {
  if (cond) { pass++; console.log(`  ✓ ${msg}`); }
  else { fail++; console.log(`  ✗ ${msg}${extra != null ? '  → ' + JSON.stringify(extra) : ''}`); }
};
console.log('【功法施法特效】\n');

const skillsSrc = fs.readFileSync('js/skills.js', 'utf8');
const gameSrc = fs.readFileSync('js/game.js', 'utf8');

// ---- 从 skills.js 抓每门功法的 id / type / vfx（定义跨两行，按 { id: ... } 块切）----
const skills = [];
{
  const blocks = skillsSrc.split(/\n(?=\s*\{ id: ')/);
  for (const b of blocks) {
    const id = b.match(/\{ id: '([a-z0-9]+)',/);
    if (!id) continue;
    skills.push({
      id: id[1],
      type: (b.match(/type: '(\w+)'/) || [])[1],
      vfx: (b.match(/vfx: '(\w+)'/) || [])[1],
      kind: (b.match(/kind: '(\w+)'/) || [])[1],
    });
  }
}
const actives = skills.filter(s => s.type && s.type !== 'passive');

// ---- 【1】每门进攻功法都有 vfx ----
console.log('【1】进攻功法必须声明 vfx');
for (const s of actives) ok(!!s.vfx, `${s.id} 有 vfx`, s);

// ---- 【2】声明了的 vfx 必须真的被画出来 ----
// 判据：game.js 里有 `vfx === 'x'` 的绘制分支，或该 vfx 走的是「默认分支」。
// 默认分支白名单：thunder（天雷走 drawBolt）、ice（drawField 的 else 分支就是完整冰域）
const DEFAULT_OK = new Set(['thunder', 'ice']);
console.log('\n【2】vfx 必须有对应的绘制分支');
for (const s of actives) {
  if (!s.vfx) continue;
  const drawn = gameSrc.includes(`vfx === '${s.vfx}'`) || gameSrc.includes(`o.vfx === '${s.vfx}'`);
  ok(drawn || DEFAULT_OK.has(s.vfx), `${s.id} → ${s.vfx} 有绘制代码`);
}

// ---- 【3】VFX_HIT_COLOR 必须覆盖全部 vfx 键（打中时连是什么颜色都不知道 = 白打）----
console.log('\n【3】命中色表覆盖全部 vfx');
{
  const fi = gameSrc.indexOf('const VFX_HIT_COLOR = {');
  const seg = gameSrc.slice(fi, gameSrc.indexOf('};', fi));
  for (const s of actives) {
    if (!s.vfx) continue;
    const hasKey = new RegExp(`(^|[\\s,{])${s.vfx}:`).test(seg);
    ok(hasKey, `VFX_HIT_COLOR 有 ${s.vfx}`);
  }
}

// ---- 【4】原著依据锁死：这几门的对应关系是逐句核对过原文的，不许改回 ----
console.log('\n【4】原著依据（逐句核对过原文，不许改回）');
const CANON = [
  ['shayao', 'shasha', '煞妖诀：「炼煞气为攻杀」（V3C330）——黑煞绕身，不是血红'],
  ['heisha', 'shasha', '黑煞修罗功：黑煞教小王子魔功，一身煞气、急功反噬（V3C299/330）——黑主红辅'],
  ['xueling', 'drill', '血灵钻：「真元凝练压缩数十倍，暗藏体内出其不意杀人」（V3C326）——钻，不是剑芒'],
  ['jinshen', 'seal', '禁神术：「施下禁神术」「禁制扣住神识」（V4C406/644）——金符禁制，不是金珠'],
  ['mengyin', 'dream', '梦引术：施法时「脸上青气一闪」（V5C657）——青魂光，不与惊神刺同紫'],
  ['xuelian', 'blood', '血炼神光：「一道血光打出去，沾者精血被夺」（V3C330）——血光成立'],
  ['leishen', 'thunder', '辟邪神雷：青竹蜂云剑剑身自蕴淡金色雷弧（V4C426/444）——金雷成立'],
  ['tiandu', 'corpsefire', '天都尸火：「一团漆黑如墨的火球」「黑色火球」（V4C406）——漆黑阴火成立'],
  ['sanyan', 'fan', '三焰扇：扇面金银红三色，一扇出三色火凤（V6C991）——三色火凤成立'],
  ['orb', 'gold', '金光罩：黄符拍身、寸许金芒厚如盔甲（V1C88）——暗金护体，不是玄罡绿气'],
  ['yuanci', 'magnet', '元磁神光：借元磁山修炼，大成后神光转为灰色（V7C1210/1263）——灰色磁域成立'],
];
for (const [id, vfx, why] of CANON) {
  const s = actives.find(x => x.id === id);
  ok(s && s.vfx === vfx, `${id} → ${vfx}（${why}）`, s && s.vfx);
}

// ---- 【4b】原著特效细节锁死（V 版按原著校正的部分）----
console.log('\n【4b】原著特效细节（施法形态按原文逐句对过）');
const fanSeg = gameSrc.slice(gameSrc.indexOf("vfx === 'fan'"), gameSrc.indexOf("vfx === 'gold'", gameSrc.indexOf("vfx === 'fan'")));
ok(fanSeg.includes("'#ffd76a'") && fanSeg.includes("'#e6ecf2'") && fanSeg.includes("'#ff5a3c'"),
  '三焰扇火凤用金 / 银 / 红三色（V6C991 扇面金银红三色）');
ok(fanSeg.includes('const flap') && fanSeg.includes('quadraticCurveTo'), '三焰扇画的是振翅火凤（不是圆火球）');
ok(!fanSeg.includes("'#a45cff'"), '三焰扇不再用旧紫火轮配色');
const fieldSeg = gameSrc.slice(gameSrc.indexOf("fd.vfx === 'magnet'"), gameSrc.indexOf("fd.vfx === 'gravity'"));
ok(fieldSeg.includes("'#d6dae0'") && fieldSeg.includes("'#b8bec6'") && fieldSeg.includes("'#7c8088'"),
  '元磁神光是灰色磁域（V7C1263 大成后神光转为灰色）');
ok(!fieldSeg.includes("'#e0d49a'") && fieldSeg.includes('1 - ph * 0.65'), '元磁波纹向内摄拢、不再画成灰金外扩');
const orbSeg = gameSrc.slice(gameSrc.indexOf("o.vfx === 'gold'"), gameSrc.indexOf("o.vfx === 'shasha'"));
ok(orbSeg.includes("'#ffe98a'") && orbSeg.includes("'#fff3c0'") && orbSeg.includes('i < 8'),
  '金光罩画成贴身金芒（8 道短芒），不是透明气泡');
ok(!orbSeg.includes('arc(o.x, o.y, 10'), '金光罩不再画成半径 10 的气泡圈');
const tsSeg = gameSrc.slice(gameSrc.indexOf('function thunderStrike'), gameSrc.indexOf('function novaBlast'));
ok(tsSeg.includes('function thunderStrike(x, y, dmg, target, fromX, fromY)'), 'thunderStrike 接收来源坐标');
ok(tsSeg.includes('x0: from ? from.x : x') && tsSeg.includes('sky: !from'), '辟邪神雷记下来源（离剑）/ 天落两种轨迹');
ok(gameSrc.includes('thunderStrike(pool[i].x, pool[i].y, dmg, pool[i], p.x, p.y - 16)'),
  '玩家施放辟邪神雷从剑身离剑劈出（V4C426/444）');
const boltSeg = gameSrc.slice(gameSrc.indexOf('function drawBolt'), gameSrc.indexOf('const VFX_HIT_COLOR'));
ok(boltSeg.includes('pt.x0 != null') && boltSeg.includes('if (pt.sky)'),
  'drawBolt 支持离剑雷弧，只有天落才画落点光柱');
const goldSeg = gameSrc.slice(gameSrc.indexOf("vfx === 'gold'", gameSrc.indexOf("vfx === 'fan'")), gameSrc.indexOf("vfx === 'fire'", gameSrc.indexOf("vfx === 'fan'")));
ok(goldSeg.includes('念剑诀') && goldSeg.includes('rgba(255,250,220') && goldSeg.includes('vfxTrail'),
  '念剑诀的金色弹道画成金剑光（V10C1755），不是一颗金珠');
const novaSeg = gameSrc.slice(gameSrc.indexOf('function novaBlast'), gameSrc.indexOf('function updateAuras'));
ok(novaSeg.includes("'#15121c'") && novaSeg.includes("'#5e3a6e'"), '天都尸火爆开有墨黑/暗紫相间的焰条（V4C406 漆黑如墨）');
ok(novaSeg.includes("'#e6d4ff'") && novaSeg.includes("'#b48cff'"), '惊神刺爆开有淡紫神念尖刺');
ok(!gameSrc.includes("vfx === 'snake'") && !skillsSrc.includes("vfx: 'snake'"), '已清掉原著不存在的「火蛇」弹道');
{
  const fi = gameSrc.indexOf('const VFX_HIT_COLOR = {');
  const seg = gameSrc.slice(fi, gameSrc.indexOf('};', fi));
  ok(!seg.includes('snake:'), 'VFX_HIT_COLOR 不含 snake');
  ok(seg.includes("magnet: '#c6cad0'"), '元磁命中色是灰色（#c6cad0）');
}

// ---- 【5】vfx 与 kind 的组合必须有实际处理 ----
// orbit 的环绕物（drawOrb）和弹道（drawBulletVfx）是两套代码，novaBlast 又是一套。
// 同一 vfx 挂到多类 kind 不算错（剑阵本来就是「弹道是剑、环绕也是剑」），
// 算错的是：某一组合没有任何处理，默默走默认分支，长得不对却没人发现。
console.log('\n【5】vfx × kind 每个组合都有实际处理');
const KIND_OF = {};
for (const s of actives) {
  if (!s.vfx) continue;
  KIND_OF[s.vfx] = KIND_OF[s.vfx] || new Set();
  if (s.kind) KIND_OF[s.vfx].add(s.kind);
}
// 有意走默认分支的组合（都写明为什么）：
//   swordarray×beam：剑影/剑气弹道就是剑形（drawSpr('sword')），环绕才是剑阵小剑
//   gold×burst：novaBlast 默认金色环+光条
//   thunder：drawBolt 专用路径
const DEFAULT_OK_PAIR = new Set(['swordarray|beam', 'gold|burst', 'thunder|thunder', 'ice|field']);
for (const [vfx, kinds] of Object.entries(KIND_OF)) {
  for (const k of kinds) {
    const pair = `${vfx}|${k}`;
    if (DEFAULT_OK_PAIR.has(pair)) { ok(true, `${pair} 走文档化的默认分支`); continue; }
    let handled = false;
    if (k === 'orbit') handled = gameSrc.includes(`o.vfx === '${vfx}'`);
    else if (k === 'burst') handled = gameSrc.includes(`vfx === '${vfx}' ?`) || gameSrc.includes(`if (vfx === '${vfx}')`);
    else handled = gameSrc.includes(`vfx === '${vfx}'`);
    ok(handled, `${pair} 有实际处理`);
  }
}

// ---- 【6】锁定类功法必须带 stun：锁神的功法必须有锁定时间，否则和伤害功法没差别 ----
console.log('\n【6】锁定类功法必须带 stun');
{
  for (const id of ['shishen', 'jinshen', 'lihun', 'mengyin']) {
    const m = skillsSrc.match(new RegExp(`\\{ id: '${id}'[\\s\\S]*?stun: ([\\d.]+)`));
    ok(m && +m[1] > 0, `${id} 带 stun`);
  }
}

console.log(`\n${fail ? `${fail} 项失败` : `全部 ${pass} 项通过`}`);
process.exit(fail ? 1 : 0);

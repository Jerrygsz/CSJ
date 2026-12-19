// 功法特效守门（浏览器实机）：每门功法各自一套表现 + 施法效果按原著核过
//
// 为什么要有这一套：功法特效被若干次重构后，最容易出三类问题——
//   1) skills.js 里某门功法的 vfx 字段写错，运行时掉回默认剑光，看着像「所有功法都长一个样」；
//   2) 某个 vfx 分支在 draw 函数里被改丢（比如重构 drawBulletVfx 时把 'drill' 漏了）；
//   3) 辟邪神雷的「克魔」逻辑悄悄退化：雷网更密不再跟 isEvil 走、克制倍率脱离 COUNTER 表。
//
// 全部断言都在页面内把比较算完、只回传布尔/数字，绝不把函数身份或画布跨边界比。
// 用法：node qa/verify-skillfx.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import http from 'node:http';
import fs from 'node:fs';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const PORT = 8998;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };

const server = http.createServer((rq, rs) => {
  let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
  rs.writeHead(200, { 'Content-Type': MIME[f.substring(f.lastIndexOf('.'))] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(rs);
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 420, height: 820 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

await page.goto(`http://127.0.0.1:${PORT}/index.html?test=1`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__FR);

// 进入一张能打的图，保证 G.player / 渲染链都就绪
await page.evaluate(() => {
  window.__FR.enterMap('houshan', 'easy');
  window.__FR.skipStory();
  window.__FR.muteStory(true);
  const g = window.__FR.G;
  g.enemies.length = 0; g.bullets.length = 0; g.parts.length = 0; g.ebullets.length = 0;
  g.state = 'play';
  window.__FR.tickFrames(2, 0.05);
});

console.log('\n== 1. 每门功法的 vfx 字段都接对了 ==');
const S = await page.evaluate(() => {
  const out = {};
  const SK = window.SKILLS;
  const get = id => SK.find(s => s.id === id);
  const map = {
    sword: 'qingmang', xueling: 'drill', fire: 'fire', sanyan: 'fan', jianfen: 'swordarray', shayao: 'shasha',
    dageng: 'swordarray', tiandu: 'corpsefire', xuelian: 'blood',
    jzhen: 'swordarray', heisha: 'shasha', jinshen: 'seal',
    nova: 'gold', qinxian: 'soul', frost: 'ice', yuanci: 'magnet',
    orb: 'gold', leishen: 'thunder', dril: null
  };
  delete map.dril;
  for (const id in map) {
    const s = get(id);
    out['vfx_' + id] = !!(s && s.atk && s.atk.vfx === map[id]);
  }
  return out;
});
ok(S.vfx_sword, '驱物术(sword) → qingmang');
ok(S.vfx_xueling, '血灵钻(xueling) → drill（血色尖锥，不是剑芒）');
ok(S.vfx_jianfen, '剑影分光术(jianfen) → swordarray');
ok(S.vfx_shayao, '煞妖诀(shayao) → shasha（黑煞绕身）');
ok(S.vfx_dageng, '大庚剑阵(dageng) → swordarray');
ok(S.vfx_tiandu, '天都尸火(tiandu) → corpsefire（漆黑阴火，V4C406）');
ok(S.vfx_xuelian, '血炼神光(xuelian) → blood');
ok(S.vfx_jzhen, '青蟠剑阵(jzhen) → swordarray（飞剑绕身）');
ok(S.vfx_heisha, '黑煞修罗功(heisha) → shasha（黑煞带血，V3C299/330）');
ok(S.vfx_jinshen, '禁神术(jinshen) → seal（金符禁制）');
ok(S.vfx_fire, '火弹术(fire) → fire（直线火球）');
ok(S.vfx_sanyan, '三焰扇(sanyan) → fan（三色火凤）');
ok(S.vfx_nova, '定神符(nova) → gold');
ok(S.vfx_qinxian, '惊神刺(qinxian) → soul（无形神识）');
ok(S.vfx_frost, '冰冻术(frost) → ice');
ok(S.vfx_yuanci, '元磁神光(yuanci) → magnet（灰色磁域）');
ok(S.vfx_orb, '金光罩(orb) → gold（贴身金芒）');
ok(S.vfx_leishen, '辟邪神雷(leishen) → thunder（离剑金雷）');

console.log('\n== 2. drawBulletVfx 的弹道分支都在，火蛇已清 ==');
const B = await page.evaluate(() => {
  const src = window.__FR.src('drawBulletVfx') || '';
  return {
    qingmang: src.includes("vfx === 'qingmang'"),
    blood: src.includes("vfx === 'blood'"),
    fan: src.includes("vfx === 'fan'"),
    gold: src.includes("vfx === 'gold'"),
    fire: src.includes("vfx === 'fire'"),
    drill: src.includes("vfx === 'drill'"),
    seal: src.includes("vfx === 'seal'"),
    dream: src.includes("vfx === 'dream'"),
    soul: src.includes("vfx === 'soul'"),
    corpsefire: src.includes("vfx === 'corpsefire'"),
    no_snake: !src.includes("vfx === 'snake'"),
    qingmang_green: src.includes('rgba(120,240,196') && src.includes('rgba(235,255,247'),
    blood_red: src.includes("'#7a0f1e'"),
    fan_gold_silver_red: src.includes("'#ffd76a'") && src.includes("'#e6ecf2'") && src.includes("'#ff5a3c'"),
    fan_phoenix: src.includes('const flap') && src.includes('quadraticCurveTo')
  };
});
ok(B.qingmang && B.blood && B.fan && B.gold && B.fire, 'drawBulletVfx 有 qingmang/blood/fan/gold/fire 分支');
ok(B.drill && B.seal && B.dream && B.soul && B.corpsefire, 'drawBulletVfx 有 drill/seal/dream/soul/corpsefire 分支');
ok(B.no_snake, '原著没有「火蛇」弹道，snake 分支已清掉');
ok(B.qingmang_green, 'qingmang 画的是青碧光刃+白芯（不是旧白剑）');
ok(B.blood_red, 'blood 带暗红血雾外层');
ok(B.fan_gold_silver_red && B.fan_phoenix, '三焰扇画金银红三色火凤（V6C991）');

console.log('\n== 3. 领域分支：元磁灰域 vs 玄冰寒域 ==');
const F = await page.evaluate(() => {
  const src = window.__FR.src('drawField') || '';
  return {
    magnet: src.includes("fd.vfx === 'magnet'"),
    magnet_grey: src.includes("'#d6dae0'") && src.includes("'#b8bec6'") && src.includes("'#7c8088'"),
    magnet_inward: src.includes('1 - ph * 0.65'),
    old_gold_magnet: src.includes("'#e0d49a'"),
    ice: src.includes("'#a8e2ff'") || src.includes('rgba(140,215,255'),
    gravity_legacy: src.includes("fd.vfx === 'gravity'")
  };
});
ok(F.magnet, 'drawField 有 magnet（元磁神光）分支');
ok(F.magnet_grey && !F.old_gold_magnet, '元磁神光用灰色磁波（V7C1263 大成后神光转为灰色）');
ok(F.magnet_inward, '元磁磁波向内摄拢（磁力摄物，不是向外扩的波纹）');
ok(F.ice, 'drawField 的 else 分支画玄冰寒域（冷色）');

console.log('\n== 4. 金光罩在 drawOrb 里是贴身金芒，不是气泡 ==');
const O = await page.evaluate(() => {
  const src = window.__FR.src('drawOrb') || '';
  return {
    gold_rays: src.includes("'#ffe98a'") && src.includes("'#fff3c0'") && src.includes('i < 8'),
    not_bubble: !src.includes('arc(o.x, o.y, 10'),
    gang_fill: src.includes("'#dfefc0'"),
    gang_ring: src.includes("'#eaf6d0'"),
    sword: src.includes('rgba(120,240,200'),
    shasha: src.includes("'#241a2e'")
  };
});
ok(O.gold_rays && O.not_bubble, '金光罩画成 8 道贴身金芒（V1C88 寸许金芒如盔甲）');
ok(O.gang_fill && O.gang_ring && O.sword && O.shasha, '剑阵青碧飞剑 / 煞气黑团 / 默认玄罡各自有绘制');

console.log('\n== 5. 辟邪神雷：离剑雷弧 + 克魔走 COUNTER 表 ==');
const T = await page.evaluate(() => {
  const src = window.__FR.src('thunderStrike') || '';
  const fa = window.__FR.src('fireActive') || '';
  return {
    passes_origin: fa.includes('thunderStrike(pool[i].x, pool[i].y, dmg, pool[i], p.x, p.y - 16)'),
    sig: src.includes('function thunderStrike(x, y, dmg, target, fromX, fromY)'),
    uses_isEvil: src.includes('isEvil'),
    spawns_web: src.includes('spawnWeb'),
    no_1_6: !/dmg\s*\*\s*1\.6/.test(src),
    attr_lei: src.includes("{ attr: 'lei' }"),
    gold_glow: src.includes("'#ffe08a'") && src.includes("'#fff6d8'"),
    web_evil: src.includes('evil ? 40 : 26'),
    from_arc: src.includes('x0: from ? from.x : x') && src.includes('sky: !from')
  };
});
ok(T.uses_isEvil, 'thunderStrike 先用 isEvil 判魔道');
ok(T.spawns_web, 'thunderStrike 落点会撒雷网（spawnWeb）');
ok(T.no_1_6 && T.attr_lei, '克制倍率统一由 COUNTER 表结算（不在雷里另乘 1.6）');
ok(T.gold_glow, '辟邪神雷用金白辉光（#ffe08a / #fff6d8）');
ok(T.web_evil, '魔道身上雷网更密更大（evil ? 40 : 26）');
ok(T.sig && T.from_arc, '雷弧可从剑身离剑劈出（V4C426/444），也可自天落');
ok(T.passes_origin, '玩家施放辟邪神雷时把剑身坐标传给 thunderStrike');

console.log('\n== 6. drawBolt 金白折线，支持离剑轨迹 ==');
const L = await page.evaluate(() => {
  const src = window.__FR.src('drawBolt') || '';
  return {
    no_blue1: !src.includes('#4f8fe0'),
    no_blue2: !src.includes('#cfeeff'),
    no_blue3: !src.includes('#dcf3ff'),
    gold_present: (src.includes('rgba(255,190,70') || src.includes('rgba(255,205,95')) && src.includes("'#fff3c8'"),
    arc: src.includes('pt.x0 != null') && src.includes('if (pt.sky)')
  };
});
ok(L.no_blue1 && L.no_blue2 && L.no_blue3, 'drawBolt 不含旧蓝色');
ok(L.gold_present, 'drawBolt 是金辉+冷白芯（金白雷）');
ok(L.arc, 'drawBolt 按来源画离剑雷弧，仅天落画落点光柱');

console.log('\n== 7. VFX_HIT_COLOR：元磁灰、玄罡金青、神雷金白，都不回退成蓝 ==');
const V = await page.evaluate(() => {
  const c = window.__FR.VFX_HIT_COLOR;
  return {
    gravity: c.gravity, gang: c.gang, thunder: c.thunder, magnet: c.magnet, snake: c.snake,
    none_blue: c.gravity !== '#4f8fe0' && c.gang !== '#4f8fe0' && c.thunder !== '#4f8fe0'
  };
});
ok(V.gravity === '#b49cff', 'VFX_HIT_COLOR.gravity = #b49cff', V.gravity);
ok(V.gang === '#dfefc0', 'VFX_HIT_COLOR.gang = #dfefc0', V.gang);
ok(V.thunder === '#ffe08a', 'VFX_HIT_COLOR.thunder = #ffe08a', V.thunder);
ok(V.magnet === '#c6cad0', 'VFX_HIT_COLOR.magnet = #c6cad0（元磁灰）', V.magnet);
ok(V.snake === undefined, 'VFX_HIT_COLOR 不含 snake');
ok(V.none_blue, '三色都不回退成蓝');

console.log('\n== 8. 运行时：辟邪神雷打魔道（三类魔道源 / 普通对照 / 离剑轨迹）==');
const R = await page.evaluate(() => {
  const F = window.__FR, g = F.G, p = g.player;
  p.x = 240; p.y = 480; p.skills = {};
  const x = p.x, y = p.y - 60;
  const mk = o => Object.assign({ x, y, r: 12, hp: 1000, maxhp: 1000, _dead: false }, o);
  const moBoss = mk({ kind: 'mo' });
  const bloodBoss = mk({ kind: 'blood' });
  const moMob = mk({ spr: 'mo', type: 'moxiu' });
  const normal = mk({ spr: 'wolf', type: 'wolf' });
  const res = {
    moBoss: F.thunderOnce(x, y, 10, moBoss),
    bloodBoss: F.thunderOnce(x, y, 10, bloodBoss),
    moMob: F.thunderOnce(x, y, 10, moMob),
    normal: F.thunderOnce(x, y, 10, normal),
    isEvilNormal: F.isEvil(normal),
    isEvilMo: F.isEvil(moBoss)
  };
  // 离剑轨迹：给了来源坐标，雷弧应记下 x0 且不是天落
  g.parts.length = 0;
  F.thunderOnce(x, y, 10, mk({ kind: 'mo' }), x - 80, y - 20);
  const arcBolt = g.parts.find(q => q.bolt);
  res.arcX0 = arcBolt && arcBolt.x0; res.arcSky = arcBolt && arcBolt.sky;
  // 不给来源：仍按天落画
  g.parts.length = 0;
  F.thunderOnce(x, y, 10, mk({ kind: 'mo' }));
  const skyBolt = g.parts.find(q => q.bolt);
  res.skyY0 = skyBolt && skyBolt.y0; res.skyFlag = skyBolt && skyBolt.sky;
  res.x = x; res.y = y;
  return res;
});
// 魔道：判定为真、雷网更密（≥3 段，普通为 2 段）、克制 ×1.5（COUNTER.lei）
ok(R.moBoss.evil === true, 'boss kind:"mo" 被判为魔道', R.moBoss);
ok(R.moBoss.webCount >= 3, '魔道落点雷网更密（≥3 段，普通为 2）', R.moBoss.webCount);
ok(Math.abs(R.moBoss.dealt - R.moBoss.expectedDealt) < 1e-6 && R.moBoss.mult === 1.5,
  '魔道伤害按 COUNTER 表 ×1.5', R.moBoss);
ok(R.bloodBoss.evil === true, 'boss kind:"blood" 被判为魔道', R.bloodBoss);
ok(R.bloodBoss.webCount >= 3 && R.bloodBoss.mult === 1.5, '血道同样触发 ×1.5', R.bloodBoss);
ok(R.moMob.evil === true, 'mob spr:"mo" 被判为魔道', R.moMob);
ok(R.moMob.webCount >= 3 && R.moMob.mult === 1.5, '魔道小怪同样触发 ×1.5', R.moMob);
ok(R.isEvilNormal === false, '正常妖狼 isEvil()=false', R.isEvilNormal);
ok(R.isEvilMo === true, 'isEvil 对魔道返回 true', R.isEvilMo);
ok(R.normal.evil === false, '正常妖狼不触发克魔', R.normal);
ok(R.normal.webCount === 2, '正常敌人雷网是基础 2 段', R.normal);
ok(Math.abs(R.normal.dealt - R.normal.expectedDealt) < 1e-6 && R.normal.mult === 1,
  '正常敌人无加伤（倍率=1）', R.normal);
ok(R.arcX0 === R.x - 80 && R.arcSky === false, '离剑雷弧记下来源坐标、非天落', { x0: R.arcX0, sky: R.arcSky });
ok(R.skyFlag === true && R.skyY0 === R.y - 240, '未给来源时仍自天而降', { y0: R.skyY0, sky: R.skyFlag });

console.log('\n== 9. 击杀碎裂碎的是当前帧，不是 idle 整图 ==');
const SH = await page.evaluate(() => {
  const out = {};
  const runSprites = Object.keys(window.__FR.frames('run') || {}).filter(s => window.__FR.frames('run')[s]);
  out.frameCases = runSprites.map(spr => {
    const r = window.__FR.shatterOnce(spr, {});
    return { spr, usedFrame: r.usedFrame };
  });
  out.noFrame = window.__FR.shatterOnce('wolf', {});
  const hurtSprites = Object.keys(window.__FR.frames('hurt') || {}).filter(s => window.__FR.frames('hurt')[s]);
  const hitSpr = (hurtSprites.find(s => runSprites.includes(s))) || hurtSprites[0] || null;
  out.hitSpr = hitSpr;
  out.hit = hitSpr ? window.__FR.shatterOnce(hitSpr, { hitFlash: 0.1 }) : null;
  return out;
});
for (const c of SH.frameCases) ok(c.usedFrame === true, `击杀碎裂抓到 ${c.spr} 的当前帧（非 idle 整图）`);
ok(SH.noFrame.usedFrame === false, '无手绘帧的 wolf 碎裂回退到自身整图');
if (SH.hit) ok(SH.hit.usedFrame === true, `受击死亡碎裂同样抓到当前帧（${SH.hitSpr}）`);
else ok(true, '无受击手绘帧的精灵，受击碎裂分支不适用（跳过）');

console.log('\n== 10. 全程零报错 ==');
ok(errs.length === 0, '页面没有抛异常', errs.slice(0, 3));

console.log('\n========================================');
console.log(`  功法特效守门：${pass} 通过 / ${fail} 失败`);
console.log('========================================');

await b.close();
server.close();
process.exit(fail ? 1 : 0);

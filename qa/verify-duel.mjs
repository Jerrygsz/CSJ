// 对决节奏 P1 回归闸门（第129轮 · ?duel=1 灰度）
//
// 验的东西（与 js/duel.js 数据层配套的 runtime 接线）：
//   招生：Boss / 精英 / 同场强敌生成时挂上四色标记（b.duel.colors 与 kit.skills 同下标）
//   表现：红 / 黑招前摇 ≥0.8s、红圈 + 屏边泛红 + 右侧「闪」圈、读条清零闪身 CD 一次、招名标「必杀 / 全力」
//   判定：parryResolve 对红 / 黑直接失效（点按=硬吃）；长按护硬接吃六成（黑五成）并掉煞气；
//         闪身无敌帧（0.30s）内吃住 = 看破（免伤 + 破绽 3.5s + 削罩 22% + 回煞 12）
//   守门：不带 ?duel=1 时全部关掉，旧节奏与在册 43 闸零影响（对照组实机验证）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import fs from 'node:fs';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);

let pass = 0, fail = 0;
const bad = [];
function ok(cond, msg, extra) {
  if (cond) { pass++; console.log('  ✓ ' + msg); return true; }
  fail++; bad.push(msg + (extra !== undefined ? '  → ' + JSON.stringify(extra) : ''));
  console.log('  ✗ ' + msg + (extra !== undefined ? '  → ' + JSON.stringify(extra) : ''));
  return false;
}
const near = (a, b, eps) => Math.abs(a - b) <= (eps == null ? 0.6 : eps);

const html = fs.readFileSync(join(root, 'index.html'), 'utf8');
const game = fs.readFileSync(join(root, 'js/game.js'), 'utf8');
const css = fs.readFileSync(join(root, 'css/style.css'), 'utf8');

console.log('== 静态守门 ==');
const iDuel = html.indexOf('js/duel.js'),
      iGame = html.indexOf('js/game.js');
ok(iDuel > 0 && iGame > 0 && iDuel < iGame, 'index.html：js/duel.js 在 js/game.js 之前加载', { iDuel, iGame });
ok(/const DUEL_FLAG = \/\[\?&\]duel=1\/\.test\(location\.search\);/.test(game), 'game.js：?duel=1 灰度开关（默认关闭）');
ok(/function duelOn\(\) \{ return !!\(DUEL_FLAG && window\.DUEL\); \}/.test(game), 'game.js：duelOn() 作为唯一总闸');
const prFn = (game.match(/function parryResolve\(dmg, skLike, src\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
ok(/if \(duelOn\(\) && duelDanger\(duelHitColor\(skLike, src\)\)\) return null;/.test(prFn), 'parryResolve：红 / 黑招直接判不了（不可弹）');
ok(/duelDanger\(_dcol\) && \(G\.time - \(G\.dashAt == null \? -99 : G\.dashAt\)\) <= DASH_IV \+ 0\.02/.test(game) && /function duelKanpo\(src\)/.test(game),
  'hitPlayer：闪身无敌帧内吃住红 / 黑招 → 看破（duelKanpo）');
ok(/duelDanger\(_dcol\) && G\.parry && G\.parry\.state === 'hold'/.test(game) && /N\.red\.guardDmgPct/.test(game), 'hitPlayer：长按护硬接红招六成、黑招五成并掉煞气');
const ukFn = (game.match(/function updateBossKit\(b, kit, dt\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
ok(/if \(_dred\) tele = Math\.max\(tele, window\.DUEL\.NUM\.red\.teleMin\);/.test(ukFn), 'updateBossKit：红 / 黑招前摇底线 0.8s');
ok(/if \(_dred\) \{[\s\S]*?G\.dashCd = 0;/.test(ukFn), 'updateBossKit：红招读条清零闪身 CD 一次');
ok(/const _tcol = _dred \? \(_dcol === 'black' \? '#b878ff' : '#ff3524'\) : '#ff7a52';/.test(ukFn), 'updateBossKit：红圈 / 紫黑圈颜色区别于普通橙色预警');
ok(/if \(duelOn\(\) && _col\) \{[\s\S]*?b2\.dcol = _col;/.test(game), 'castBossSkill：红 / 黑招新生的弹幕 / 地面招式 / 持续区打 dcol 标签');
ok(/id="duelDodge"/.test(html) && /id="duelRedEdge"/.test(html), 'index.html：含「闪」圈按钮与屏边泛红层');
ok(/\.duel-dodge\.on \{ display: flex;/.test(css) && /#duelRedEdge\.on \{ opacity: 1;/.test(css), 'style.css：闪圈 / 屏边泛红只在 .on 时出现');
ok(/<script src="js\/duel\.js\?v=/.test(html), 'index.html：duel.js 走版本号缓存（?v=）');

console.log('\n== 真实页面 · ?duel=1 ==');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageErrs = [];
page.on('pageerror', e => pageErrs.push(String(e)));
await page.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=1');
await page.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });

const A = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  const out = {};
  function setup() {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false); if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
    F.boss();
    const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
    if (G.boss) G.boss.spd = 0;
    return p;
  }
  out.audit = (() => { const a = window.DUEL.audit(); return { ok: a.ok, kits: a.kits, colors: a.colors, violations: a.violations.slice(0, 3) }; })();
  // 1) 招生：Boss 四色标记
  let p = setup();
  const b = G.boss;
  out.marks = b ? { name: b.name, has: !!b.duel, len: b.duel ? b.duel.colors.length : 0, kitLen: b.kit ? b.kit.skills.length : 0,
    colors: b.duel ? b.duel.colors.slice() : null, red: b.duel ? b.duel.red.slice() : null, black: b.duel ? b.duel.black : -2 } : null;
  out.duelState = F.duel();
  // 2) 招生：精英挂 marks
  try {
    F.elite(0);
    const el = G.enemies.find(e => e && e.kit);
    out.elite = el ? { name: el.name, has: !!el.duel, len: el.duel ? el.duel.colors.length : 0, kitLen: el.kit.skills.length } : null;
  } catch (e) { out.elite = { err: String(e && e.message || e) }; }

  // 3) 红招读条表现
  p = setup();
  G.dashCd = 1.5; G.tells.length = 0; G.texts.length = 0;
  const sk0 = G.boss.kit.skills, ri = G.boss.duel.red[0];
  G.boss.kit.skills.forEach((s, i) => { G.boss.cds[i] = i === ri ? 0 : 99; });
  G.boss.pending = null;
  F.tickFrames(1, 0.01);
  out.tell = {
    skill: sk0[ri].n, fx: sk0[ri].fx,
    pending: G.boss.pending ? { n: G.boss.pending.sk.n, t: +G.boss.pending.t.toFixed(2) } : null,
    tells: G.tells.map(t => ({ col: t.col || '', name: t.duelName || '', color: t.color, t: +t.t.toFixed(2) })),
    cdAfter: +G.dashCd.toFixed(2),
    texts: G.texts.map(t => t.text || t.s || '').join('|').slice(0, 120),
    err: F.lastError().err
  };
  window.__duelGateMapId = 'mishi';
  return out;
});

ok(A.audit.ok === true && A.audit.kits > 100, 'DUEL.audit() 全表自检通过', A.audit);
ok(A.duelState.on === true, '?duel=1 下 duelOn() = true', A.duelState.on);
ok(A.marks && A.marks.has && A.marks.len === A.marks.kitLen && A.marks.len > 0,
  'Boss 生成即挂四色标记（colors 长度 = 招式数）', A.marks);
ok(A.marks && A.marks.colors && A.marks.colors.indexOf('red') >= 0 && A.marks.colors.indexOf('black') >= 0,
  '墨大夫：红（魔银手）+ 黑（神识夺舍）都在标记里', A.marks && A.marks.colors);
ok(!!A.elite && A.elite.has && A.elite.len === A.elite.kitLen, '精英生成即挂四色标记', A.elite);
ok(A.tell && A.tell.pending && A.tell.pending.n === A.tell.skill && A.tell.pending.t >= 0.79,
  '红招起手：前摇 ≥ 0.8s（墨大夫 · 魔银手）', A.tell && A.tell.pending);
ok(A.tell && A.tell.tells.length === 1 && A.tell.tells[0].col === 'red' && A.tell.tells[0].color === '#ff3524' && A.tell.tells[0].name === A.tell.skill,
  '红招预警圈：标记 col=red / 色 #ff3524 / 带招名', A.tell && A.tell.tells);
ok(A.tell && A.tell.cdAfter === 0, '红招读条清零闪身 CD（原 1.5s → 0）', A.tell && A.tell.cdAfter);
ok(A.tell && /必杀/.test(A.tell.texts) && !A.tell.err, '红招招名标「必杀」且无异常', A.tell && A.tell.texts);

// 等真实主循环跑几帧，让 updateHUD → updateDuelHud 点亮「闪」圈与屏边泛红
await page.waitForTimeout(130);
const dom = await page.evaluate(() => {
  const el = document.getElementById('duelDodge'), ed = document.getElementById('duelRedEdge');
  const r = el ? el.getBoundingClientRect() : null;
  return { on: el ? el.classList.contains('on') : null, cls: el ? el.className : null,
    edge: ed ? ed.classList.contains('on') : null, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0,
    rt: window.__FR.duel().redTell, err: window.__FR.lastError().err };
});
ok(dom.on === true && dom.w > 30 && dom.h > 30, '红招读条中「闪」圈浮出（.on，有实际尺寸）', dom);
ok(dom.edge === true, '红招读条中屏边泛红 .on', dom.edge);
ok(dom.rt && dom.rt.col === 'red' && dom.rt.name === '魔银手', '探针读到进行中的红招读条', dom.rt);

// 点「闪」圈 = 闪身（看破前置动作）
const beforeClick = await page.evaluate(() => { const G = window.__FR.G, p = G.player; return { x: p.x, y: p.y, cd: +G.dashCd.toFixed(2) }; });
await page.locator('#duelDodge').dispatchEvent('pointerdown');
const afterClick = await page.evaluate(() => {
  const F = window.__FR, G = F.G, p = G.player;
  return { moved: +Math.hypot(p.x - 0, p.y - 0).toFixed(0), cd: +G.dashCd.toFixed(2), dashAt: +G.dashAt.toFixed(2), t: +G.time.toFixed(2), err: F.lastError().err };
});
ok(afterClick.cd > 2.0 && Math.abs(afterClick.dashAt - afterClick.t) < 0.15, '点「闪」圈触发 dashPlayer（CD 回到 2.5s，dashAt 记时）', afterClick);
ok(afterClick.err === '', '点闪圈后无异常', afterClick.err);

const B = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  const out = {};
  function setup() {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false); if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
    F.boss();
    const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
    if (G.boss) G.boss.spd = 0;
    return p;
  }
  setup();
  const armor = F.combatNums().armor, shaNeed = (G.sha && G.sha.need) || 120;
  function reset() {
    const p = G.player, b = G.boss;
    p.hp = p.maxhp = 100000; p.iv = 0;
    G.parry.state = 'idle'; G.parry.cd = 0; G.parry.chain = 0; G.parry.chainT = 0; G.parry.vulnT = 0; G.parry.vulnE = null;
    G.hitStop = 0;
    if (G.sha) G.sha.v = shaNeed;
    if (b) { b.ward = b.wardMax; b.stunT = 0; b.hp = b.maxhp; }
  }
  // 4) 命中矩阵
  setup(); reset(); out.redTap = F.duelHitTest(300, 'red', 'tap');
  setup(); reset(); out.redHold = F.duelHitTest(300, 'red', 'hold');
  setup(); reset(); if (G.sha) G.sha.v = 0; out.redDodge = F.duelHitTest(300, 'red', 'dodge');
  setup(); reset(); out.blackHold = F.duelHitTest(300, 'black', 'hold');
  setup(); reset(); out.blueTap = F.duelHitTest(300, 'blue', 'tap');
  out.armor = armor; out.shaNeed = shaNeed;
  out.wardMax = G.boss ? G.boss.wardMax : 0;

  // 5) 红招真正落地：魔银手（palm）生成的地面招式带 dcol=red，并打进 hitPlayer 走红招结算
  setup();
  {
    const b = G.boss, p = G.player;
    b.kit.skills.forEach((s, i) => { b.cds[i] = i === b.duel.red[0] ? 0 : 99; });
    b.pending = null; b.ward = b.wardMax;
    G.parry.state = 'arming'; G.parry.pressT = G.time; G.parry.cd = 0; p.iv = 0;
    G.hazards.length = 0;
    F.tickFrames(1, 0.01);            // 起手：pending
    F.tickFrames(95, 0.01);           // 前摇走完 → palm 落地 + tick 开始
    const hz = G.hazards.filter(h => h.dcol === 'red');
    out.cast = { pending: !!b.pending, hazardRed: hz.length, hazardKind: hz[0] ? hz[0].kind : null,
      hp: Math.round(p.hp), parries: G.stats ? G.stats.parry : -1, err: F.lastError().err };
  }

  // 6) 真实弹幕路径：红弹撞上 arming 的玩家 → 不给弹反、照常掉血
  setup();
  {
    const p = G.player;
    p.maxhp = 100000; p.hp = 100000; p.iv = 0;
    G.parry.state = 'arming'; G.parry.pressT = G.time; G.parry.cd = 0; G.parry.chain = 0;
    const parry0 = G.stats.parry;
    G.ebullets.length = 0;
    G.ebullets.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: 6, dmg: 200, life: 2, dcol: 'red' });
    F.tickFrames(1, 0.01);
    out.redBullet = { taken: +(100000 - p.hp).toFixed(1), parried: G.stats.parry - parry0, err: F.lastError().err };
  }
  return out;
});

ok(near(B.redTap.taken, 300 * (1 - B.armor)) && B.redTap.parried === 0 && B.redTap.chain === 0,
  '红招点按「护」= 弹反失效、硬吃满伤（300）', B.redTap);
ok(near(B.redHold.taken, 300 * 0.6 * (1 - B.armor)) && B.redHold.parried === 0 && near(B.redHold.sha, -0.30 * B.shaNeed),
  '红招长按「护」：吃六成（180）且煞气 -30%', B.redHold);
ok(B.redDodge.taken === 0 && near(B.redDodge.vulnT, 3.5, 0.01) && near(B.redDodge.sha, 12, 0.01) &&
   near(B.redDodge.ward, B.wardMax * 0.78, 0.5),
  '闪身无敌帧内吃住红招 = 看破：免伤 + 破绽 3.5s + 削罩 22% + 回煞 12', B.redDodge);
ok(near(B.blackHold.taken, 300 * 0.5 * (1 - B.armor)) && near(B.blackHold.sha, -0.60 * B.shaNeed),
  '黑招长按「护」：吃五成（150）且煞气 -60%', B.blackHold);
ok(B.blueTap.parried === 1 && B.blueTap.taken < 5, '蓝招仍走原弹反链（点按格开生效）', B.blueTap);
ok(B.cast.hazardRed >= 1 && B.cast.hazardKind === 'palm' && B.cast.err === '', '红招真正落地：魔银手地面招式带 dcol=red', B.cast);
ok(B.redBullet.taken > 100 && B.redBullet.parried === 0 && B.redBullet.err === '',
  '真实弹幕路径：红弹撞上弹反态 → 不格开、照常扣血', B.redBullet);

ok(pageErrs.length === 0, '?duel=1 页面零未捕获异常', pageErrs.slice(0, 2));
ok((await page.evaluate(() => window.__FR.lastError().err)) === '', '?duel=1 主循环 lastErr 为空');

console.log('\n== 对照组 · 不带 ?duel=1（旧节奏零影响）==');
const page2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
const page2Errs = [];
page2.on('pageerror', e => page2Errs.push(String(e)));
await page2.goto('file://' + join(root, 'index.html') + '?test=1&duelgate=0');
await page2.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const C = await page2.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  if (F.setSpawn) F.setSpawn(false);
  G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
  G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
  F.boss();
  const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
  if (G.boss) G.boss.spd = 0;
  out.on = F.duel().on;
  out.bossDuel = !!(G.boss && G.boss.duel);
  out.btn = document.getElementById('duelDodge') ? document.getElementById('duelDodge').classList.contains('on') : null;
  // 同样一颗带 dcol:red 的弹，旧节奏下仍然照常弹反
  G.parry.state = 'arming'; G.parry.pressT = G.time; G.parry.cd = 0; G.parry.chain = 0;
  const parry0 = G.stats.parry;
  G.ebullets.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: 6, dmg: 200, life: 2, dcol: 'red' });
  F.tickFrames(1, 0.01);
  out.parried = G.stats.parry - parry0;
  out.taken = +(100000 - p.hp).toFixed(1);
  out.err = F.lastError().err;
  return out;
});
ok(C.on === false, '无 ?duel=1：duelOn() = false', C.on);
ok(C.bossDuel === false && C.btn === false, '无 ?duel=1：Boss 不挂标记、「闪」圈不亮', C);
ok(C.parried === 1 && C.taken < 5, '无 ?duel=1：红标记弹仍走旧弹反（格开成功、不掉血）', C);
ok(page2Errs.length === 0 && C.err === '', '对照组页面零异常', { page2Errs, err: C.err });

await browser.close();
console.log('\n  结果: ' + pass + ' 通过 / ' + fail + ' 失败');
if (fail) { console.log('  失败项:\n   - ' + bad.join('\n   - ')); process.exit(1); }
console.log('对决节奏 P1 回归：' + pass + ' 通过，0 失败');

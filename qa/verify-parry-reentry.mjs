// 回归测试（第128轮）：弹反清场与弹幕 / 地面招式循环的「同帧重入」崩溃
//
// 背景（真机反馈）：战斗里偶发「脚本出错 · 已跳过这一帧」。对齐异常栈落在
// updateEBullets 的 `b.x += b.vx * dt` —— b 是 undefined。
// 根因：弹幕撞上「正握着弹反」的主角 → hitPlayer → 弹反格开 → parryBlast 同步把半径内
// 的 G.ebullets / G.hazards / G.zones 全部 splice 掉（含当前这一发）。返回外层循环后：
//   ① updateEBullets 还照旧下标 `G.ebullets.splice(i, 1)` —— 可能误删别的弹；
//   ② for 循环的 i 只减 1，而数组已被截短 → 下一轮 G.ebullets[i] 是 undefined → TypeError。
// updateHazards 里的 hitPlayer（光柱 / 横扫 / 地刺）走的是同一套结构，同样会中招。
// 修法：两处循环都跳过越界项；子弹命中后按引用（indexOf）决定是否还要移除，并重新对齐下标。
//
// 本闸门既做静态守门，也在真实页面里复现「弹反扫掉多颗弹幕 / 多个地面招式」的场景，
// 确认不再抛异常、不再误删远处的弹。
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

const game = fs.readFileSync(join(root, 'js/game.js'), 'utf8');

console.log('== 静态守门 ==');
const ebFn = (game.match(/function updateEBullets\(dt\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
const hzFn = (game.match(/function updateHazards\(dt\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
ok(ebFn.length > 500, '找到 updateEBullets 函数体', ebFn.length);
ok(/for \(let i = G\.ebullets\.length - 1; i >= 0; i--\) \{\s*const b = G\.ebullets\[i\];\s*if \(!b\) continue;/.test(ebFn),
  'updateEBullets：越界 / 空项直接跳过（弹反清场截短数组后不再读到 undefined）');
ok(/hitPlayer\(b\.dmg, b, null\);\s*(?:\/\/[^\n]*\n\s*)*const j = G\.ebullets\.indexOf\(b\);\s*if \(j >= 0\) G\.ebullets\.splice\(j, 1\);/.test(ebFn),
  'updateEBullets：命中后按引用 indexOf(b) 移除（parryBlast 已清走就不动，不误删别的弹）');
ok(!/hitPlayer\(b\.dmg, b, null\);\s*G\.ebullets\.splice\(i, 1\);/.test(ebFn),
  'updateEBullets：不再在 hitPlayer 之后无条件按旧下标 splice(i,1)');
ok(/if \(i > G\.ebullets\.length\) i = G\.ebullets\.length;/.test(ebFn),
  'updateEBullets：回调后把循环下标对齐到新长度（下一轮 i-1 恰是当前最后一发）');
ok(hzFn.length > 500, '找到 updateHazards 函数体', hzFn.length);
ok(/for \(let i = G\.hazards\.length - 1; i >= 0; i--\) \{\s*const h = G\.hazards\[i\];\s*if \(!h\) continue;/.test(hzFn),
  'updateHazards：越界 / 空项直接跳过（光柱 / 横扫 / 地刺触发弹反清场后不越界）');
ok((hzFn.match(/hitPlayer\(h\.dmg, h, h\.src\)/g) || []).length === 2,
  'updateHazards 仍保留地刺与持续招两处 hitPlayer 判定', (hzFn.match(/hitPlayer\(h\.dmg, h, h\.src\)/g) || []).length);

console.log('\n== 真实页面复现 ==');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageErrs = [];
page.on('pageerror', e => pageErrs.push(String(e)));
await page.goto('file://' + join(root, 'index.html') + '?test=1&parryreentry=1');
await page.waitForFunction(() => !!window.__FR, null, { timeout: 15000 });

const res = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  const out = {};
  function setup(mapId) {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
    F.enterMap(mapId, 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setSpawn) F.setSpawn(false);
    G.bossSpawned = true; G.bossActive = false; G.boss = null;
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    const p = G.player;
    p.maxhp = 100000; p.hp = 100000; p.iv = 0;
    return p;
  }
  function arm() {
    const pr = G.parry;
    pr.state = 'arming'; pr.pressT = G.time; pr.cd = 0; pr.holdT = 0; pr.chain = 0; pr.chainT = 0;
  }
  // A. 两颗近弹 + 一颗远弹：格开后远弹必须还在，且不能抛异常 / 不能少删错删
  {
    const p = setup('yelang');
    arm();
    const farX = p.x + 110, farY = p.y + 150;
    G.ebullets.push({ x: farX, y: farY, vx: 0, vy: 0, r: 6, dmg: 10, life: 4 });
    G.ebullets.push({ x: p.x + 6, y: p.y, vx: 0, vy: 0, r: 6, dmg: 10, life: 4 });
    G.ebullets.push({ x: p.x - 6, y: p.y, vx: 0, vy: 0, r: 6, dmg: 10, life: 4 });
    const parry0 = G.stats.parry;
    let threw = '';
    try { F.tickFrames(1, 0.01); } catch (e) { threw = String(e && e.message || e); }
    out.bulletsNear = {
      threw,
      left: G.ebullets.length,
      farAlive: G.ebullets.some(b => b && b.x === farX && b.y === farY),
      parried: (G.stats.parry - parry0),
      hp: G.player.hp,
      err: F.lastError().err
    };
  }
  // B. 近弹在前、远弹在后：按引用移除，不再误删远弹（旧代码在 hitPlayer 后仍 splice(i,1)）
  {
    const p = setup('yelang');
    arm();
    const farX = p.x + 150, farY = p.y - 110;
    G.ebullets.push({ x: p.x + 8, y: p.y, vx: 0, vy: 0, r: 6, dmg: 10, life: 4 });
    G.ebullets.push({ x: farX, y: farY, vx: 0, vy: 0, r: 6, dmg: 10, life: 4 });
    let threw = '';
    try { F.tickFrames(1, 0.01); } catch (e) { threw = String(e && e.message || e); }
    out.bulletsHigh = {
      threw,
      left: G.ebullets.length,
      farAlive: G.ebullets.some(b => b && b.x === farX && b.y === farY)
    };
  }
  // C. 连续弹幕（每帧都撞上弹反）：多帧跑下来不能有异常
  {
    const p = setup('yelang');
    const parry0 = G.stats.parry;
    let threw = '';
    for (let k = 0; k < 40; k++) {
      arm();
      for (let j = 0; j < 3; j++) G.ebullets.push({ x: p.x + (j - 1) * 7, y: p.y, vx: 0, vy: 0, r: 6, dmg: 10, life: 4 });
      G.ebullets.push({ x: p.x + 110, y: p.y + 150, vx: 0, vy: 0, r: 6, dmg: 10, life: 4 });
      G.hitStop = 0;   // 清掉上一记弹反的顿帧，否则这一 tick 世界是停的
      try { F.tickFrames(1, 0.01); } catch (e) { threw = String(e && e.message || e) + ' @' + k; break; }
      G.ebullets.length = 0;
    }
    out.bulletStream = { threw, parried: G.stats.parry - parry0, err: F.lastError().err };
  }
  // D. 地面招式（光柱）连中：一次格开把多个光柱全扫掉，旧代码扫完下一项就是 undefined
  {
    const p = setup('yelang');
    arm();
    const mk = (dx, dy) => ({ kind: 'pillar', x: p.x + dx, y: p.y + dy, r: 24, h: 100, dmg: 12, t: 5, dur: 5,
      age: 0.05, tick: 0.4, tickT: 0, hit: false, src: null, skN: '测试光柱', color: '#fff' });
    G.hazards.push(mk(10, 0), mk(-10, 0), mk(0, 12));
    const parry0 = G.stats.parry;
    let threw = '';
    try { F.tickFrames(1, 0.01); } catch (e) { threw = String(e && e.message || e); }
    out.hazards = { threw, left: G.hazards.length, parried: (G.stats.parry - parry0), err: F.lastError().err };
  }
  // E. 地刺：同一地刺的多枚点位同时踩中（一次格开扫掉整根地刺 + 其它地面招式）
  {
    const p = setup('yelang');
    arm();
    const pts = [];
    for (let j = 0; j < 4; j++) pts.push({ x: p.x + (j - 1.5) * 4, y: p.y, r: 30, d: 0, age: 0.2, hit: false });
    G.hazards.push({ kind: 'pillar', x: p.x + 12, y: p.y, r: 24, h: 100, dmg: 12, t: 5, dur: 5, age: 0.05, tick: 0.4, tickT: 0, hit: false, src: null, color: '#fff' });
    G.hazards.push({ kind: 'spike', x: p.x, y: p.y, r: 0, t: 2, dur: 2, age: 0.1, tick: 0.4, tickT: 0, hit: false,
      dmg: 12, color: '#e8c88a', skN: '测试地刺', src: null, pts: pts });
    let threw = '';
    try { F.tickFrames(1, 0.01); } catch (e) { threw = String(e && e.message || e); }
    out.spike = { threw, left: G.hazards.length, err: F.lastError().err };
  }
  // 收尾：清掉测试残留，保持页面后续可用
  try { G.ebullets.length = 0; G.hazards.length = 0; G.zones.length = 0; } catch (e) {}
  return out;
});

ok(res.bulletsNear.threw === '', 'A 近弹 ×2 + 远弹 ×1：格开这一帧不抛异常', res.bulletsNear.threw);
ok(res.bulletsNear.parried >= 1 && res.bulletsNear.hp === 100000, 'A 弹幕被格开（不计伤）', res.bulletsNear);
ok(res.bulletsNear.left === 1 && res.bulletsNear.farAlive, 'A 半径内两颗弹被清掉，远处那颗弹仍在（不再被旧下标误删）', res.bulletsNear);
ok(res.bulletsNear.err === '', 'A G.lastErr 为空（主循环未记录异常）', res.bulletsNear.err);

ok(res.bulletsHigh.threw === '', 'B 近弹在前 + 远弹在后：不抛异常', res.bulletsHigh.threw);
ok(res.bulletsHigh.left === 1 && res.bulletsHigh.farAlive, 'B 近弹清掉、远弹保留（不再被旧下标 splice 误删）', res.bulletsHigh);

ok(res.bulletStream.threw === '', 'C 连续 40 帧弹幕撞弹反：无异常', res.bulletStream.threw);
ok(res.bulletStream.parried >= 30 && res.bulletStream.err === '', 'C 期间多次成功格开且无主循环错误', res.bulletStream);

ok(res.hazards.threw === '', 'D 光柱 ×3 同时触发弹反：不抛异常', res.hazards.threw);
ok(res.hazards.left === 0 && res.hazards.parried >= 1 && res.hazards.err === '', 'D 光柱被清场扫掉、状态干净', res.hazards);

ok(res.spike.threw === '', 'E 地刺多点位同时命中：不抛异常', res.spike.threw);
ok(res.spike.left === 0 && res.spike.err === '', 'E 地刺多点位命中后地刺与邻近光柱都被扫掉', res.spike);

ok(pageErrs.length === 0, '页面全程无未捕获异常', pageErrs.slice(0, 3));

await browser.close();
console.log('\n弹反清场重入回归：' + pass + ' 通过，' + fail + ' 失败');
if (fail) { console.log('\n失败项：'); for (const b of bad) console.log(' · ' + b); process.exit(1); }

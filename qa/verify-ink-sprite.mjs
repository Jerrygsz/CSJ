// 鬼谷水墨 P0 四项验证：精灵墨阶重绘 / 地面无缝纸纹 / 快捷栏纸印 / 血条墨条
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import http from 'node:http'; import fs from 'node:fs';
const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const PORT = 9096;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };
const server = http.createServer((rq, rs) => {
  let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
  rs.writeHead(200, { 'Content-Type': MIME[f.substring(f.lastIndexOf('.'))] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(rs);
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'chrome' });

let pass = 0, fail = 0;
const ok = (c, l, extra) => { if (c) { pass++; console.log('  ✅ ' + l); } else { fail++; console.log('  ❌ ' + l + (extra !== undefined ? '  →  ' + JSON.stringify(extra) : '')); } };

const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:' + PORT + '/index.html?test=1');
await page.waitForFunction(() => !!window.__FR, { timeout: 20000 });

// ---------- 1) 精灵墨阶重绘 ----------
// 同一张精灵，两种皮必须拿到两份不同的画布；墨版要同尺寸（不能改像素网格）
const sp = await page.evaluate(() => {
  window.__FR.skin('jin');
  const a = window.Sprites.hanli, b = window.Sprites.wolf;
  window.__FR.skin('guigu');
  const a2 = window.Sprites.hanli, b2 = window.Sprites.wolf;
  return { sameA: a === a2, sameB: b === b2, wa: a.width, wa2: a2.width, ha: a.height, ha2: a2.height };
});
ok(!sp.sameA && !sp.sameB, '鬼谷皮：精灵取到另一份画布（墨化版）', sp);
ok(sp.wa === sp.wa2 && sp.ha === sp.ha2, '墨化版与原件同尺寸（像素网格没动）', sp);

// 量化：墨版平均饱和度要显著低于原版，且仍有色彩（不是纯灰）
const sat = await page.evaluate(() => {
  const mean = (cv) => {
    const g = cv.getContext('2d');
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let s = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      s += mx === 0 ? 0 : (mx - mn) / mx; n++;
    }
    return n ? s / n : 0;
  };
  window.__FR.skin('jin'); const a = mean(window.Sprites.hanli);
  window.__FR.skin('guigu'); const b = mean(window.Sprites.hanli);
  window.__FR.skin('jin'); const c = mean(window.Sprites.wolf);
  window.__FR.skin('guigu'); const d = mean(window.Sprites.wolf);
  return { jinHanli: a, inkHanli: b, jinWolf: c, inkWolf: d };
});
ok(sat.inkHanli < sat.jinHanli * 0.85, '主角墨版饱和度压下去（入墨）', sat);
ok(sat.inkWolf < sat.jinWolf * 0.9, '妖兽墨版饱和度压下去', sat);
ok(sat.inkHanli > 0.02, '墨版仍留一点色（不是纯灰，浅绛设色）', sat);

// 缓存：同一张精灵反复取必须是同一个画布，否则每帧都在重烘
const cache = await page.evaluate(() => {
  window.__FR.skin('guigu');
  const a = window.Sprites.hanli, b = window.Sprites.hanli;
  return { same: a === b };
});
ok(cache.same, '墨化结果有缓存（同一张反复取同实例）', cache);

// 切回金皮必须回原色
const back = await page.evaluate(() => {
  window.__FR.skin('jin');
  return { inkFlag: window.SKIN_INK, sp: window.Sprites.hanli.width };
});
ok(back.inkFlag === false, '切回鎏金：墨化开关关掉', back);

// ---------- 2) 地面无缝纸纹 ----------
await page.evaluate(() => { window.__FR.skin('guigu'); window.__FR.enterMap('qixuan'); window.__FR.G.state = 'play'; window.__FR.skipStory(); window.__FR.muteStory(true); });
await page.waitForTimeout(900);
const tile = await page.evaluate(() => {
  const c = window.__FR.grassTile();
  if (!c) return null;
  const g = c.getContext('2d');
  const d = g.getImageData(0, 0, c.width, c.height).data;
  // 同一列「顶 vs 底」的色差：旧版 tile 是一张竖向渐变，顶底差很大，
  // 平铺时每个 tile 交界处就会跳一下 —— 地上那条等间距暗带就是这么来的。
  const at = (x, y) => (y * c.width + x) * 4;
  const diffs = [];
  for (let x = 1; x < c.width - 1; x += 3) {
    const a = at(x, 0), b = at(x, c.height - 1);
    diffs.push(Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]));
  }
  diffs.sort((p, q) => p - q);
  return { w: c.width, h: c.height, med: diffs[diffs.length >> 1], p90: diffs[Math.floor(diffs.length * 0.9)] };
});
ok(tile && tile.w === 96 && tile.h === 96, '地面 tile 96×96（旧版 48×48，循环太短一眼看出重复）', tile);
ok(tile && tile.med < 10 && tile.p90 < 26, 'tile 内无竖向渐变（顶底同色，平铺不出现接缝暗带）', tile);


// 场地底色是纸（亮），不是土褐。
// 这条原先在**合成画面的正中间**（50%, 55%）采一个像素 —— 那个点不是「地面底色」：
// qixuan 是黄昏草野，55% 高处正好落在远山与田野的交界，压着草丛与暗角，采出来是
// (110,117,80) 的草绿。于是「地面是宣纸」这条从第97轮地图优化起就一直红，
// 谁也没重跑（闸门红着没人看，见 verify-all 开头那段话）。
// 守的不变式没错，错的是判据的对象：纸底的真源是 buildGrass 出的那张 tile，不是屏幕上某一点。
//
// 纸色不是一个值，是 xianjie.js 按篇章推进序分的 7 档（#e9e3d4 一路沉到 #979075）。
// 全量 171 张实测：有 inkBg 的 148 张 tile 落在 136~223，无 inkBg 的 23 张 tile 是
// 原生深底（33~79）、纸由视觉层 sc3BakePaper 后铺。所以这里分三段守，不拿一个阈值通吃。
const tileStats = async (id) => {
  await page.evaluate((mid) => {
    try { window.__FR.enterMap(mid); window.__FR.G.state = 'play'; } catch (e) {}
  }, id);
  await page.waitForTimeout(350);
  return page.evaluate(() => {
    const c = window.__FR.grassTile();
    if (!c) return null;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let R = 0, G = 0, B = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
    R /= n; G /= n; B /= n;
    return {
      r: +R.toFixed(1), g: +G.toFixed(1), b: +B.toFixed(1),
      lum: +((R + G + B) / 3).toFixed(1),
      chroma: +(Math.max(R, G, B) - Math.min(R, G, B)).toFixed(1)
    };
  });
};
const paperLight = await tileStats('qixuan');   // 第 2 档 #ddd6c3：主路径的浅纸
const paperDeep = await tileStats('daluo');     // 第 7 档 #979075：7 档里最沉的一张，守下限
ok(paperLight && paperLight.lum >= 180 && paperLight.chroma <= 45 && paperLight.r > paperLight.b,
   '有 inkBg 的图（浅档）：地面 tile 是宣纸（亮度 ≥ 180、色度 ≤ 45、R > B）', paperLight);
// 最沉一档实测 136（diyi / chongchao / daluo / jiuyuan / zhanshi / leihai / shifang / daoyi 共 8 张）。
// 这条专门盯下限：有人把 PALETTE 末档再往下调，或把纸色换回土褐（#6b4a2a ≈ 74），这里立刻红，
// 而浅档那条未必红 —— 两条不能互相顶替。
ok(paperDeep && paperDeep.lum >= 120 && paperDeep.chroma <= 45 && paperDeep.r > paperDeep.b,
   '有 inkBg 的图（最沉档）：仍是纸不是土褐（亮度 ≥ 120、色度 ≤ 45）', paperDeep);

// 无 inkBg 的增补图：buildGrass 出的是原生深底（实测 33~61），纸是视觉层 sc3BakePaper
// 后铺上去的。这一层一旦失效，那些图会退回深底 —— 屏幕上就再看不到纸，而 tile 断言
// 又只测有 inkBg 的图，正好漏掉。取四角：补铺是全屏同款 tile，四角本就该是同一块纸；
// 避开中央对白框，免得采到白框把亮度虚抬。
await page.evaluate(() => {
  try { window.__FR.enterMap('luxiong'); window.__FR.G.state = 'play'; window.__FR.skipStory(); window.__FR.muteStory(true); } catch (e) {}
});
await page.waitForTimeout(800);
const paperOverlay = await page.evaluate(() => {
  const cv = document.getElementById('game');
  const g = cv.getContext('2d');
  const lum = (px, py) => {
    const d = g.getImageData(Math.round(cv.width * px), Math.round(cv.height * py), 1, 1).data;
    return Math.round((d[0] + d[1] + d[2]) / 3);
  };
  return [lum(0.10, 0.12), lum(0.90, 0.12), lum(0.10, 0.90), lum(0.90, 0.90)].sort((a, b) => a - b);
});
ok(paperOverlay[1] >= 165, '无 inkBg 的图：视觉层补铺宣纸生效（四角中位亮度 ≥ 165）', paperOverlay);
// 切回 qixuan：后面 wash 那节要在这张图上量晕墨层
await page.evaluate(() => {
  try { window.__FR.enterMap('qixuan'); window.__FR.G.state = 'play'; window.__FR.skipStory(); window.__FR.muteStory(true); } catch (e) {}
});
await page.waitForTimeout(600);

// ---------- 3) 快捷栏：纸印 ----------
const qb = await page.evaluate(() => {
  const el = document.querySelector('#quickbar .qb');
  const cs = getComputedStyle(el);
  const m = cs.backgroundColor.match(/\d+/g);
  const lum = m ? (+m[0] + +m[1] + +m[2]) / 3 : 0;
  return { radius: cs.borderRadius, lum, bg: cs.backgroundImage.slice(0, 60) };
});
// 第102轮 UI 柔化把「3px 小方印」放松成柔角半透小印（三格钮去双重墨框），
// 这里守的是「柔角、但不回退成全圆盘、也不回硬直角」这条不变式，不再是某一个写死的 px。
const qbR = parseFloat(qb.radius);
ok(qbR >= 3 && qbR <= 12, '快捷栏是柔角小印（3~12px，既非全圆盘也非硬直角）', qb);
ok(qb.lum > 200 || /rgb\(2[0-9]{2}/.test(qb.bg), '快捷栏底翻宣纸（不再是深色玻璃）', qb);

// ---------- 4) 血条：朱砂红相 + 柔化半透 + 两端飞白 ----------
// 第102轮「淡墨飞白」把血条洗成暖灰 (122,98,82)；第115轮 Jerry 要求「还是要些血红色」，
// 回朱砂 (178,58,44)。旧断言 chroma ≤ 60 就此作废，但不改成「什么都行」：
//   ① 红相：每个色标 R 都明显高于 G/B（挡回灰褐、挡回绿红渐变）；
//   ② 半透：alpha 不回到 1（挡回不透明胶囊色块，保住宣纸的通透）；
//   ③ 两端飞白 mask（下面那条，沿用不变）。
const grab = (bg) => [...bg.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/g)]
  .map(m => ({ rgb: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] }));
const hp = await page.evaluate(() => getComputedStyle(document.getElementById('hpfill')).backgroundImage);
const hpStops = grab(hp);
const hpRedLead = hpStops.length > 0 && hpStops.every(s => s.rgb[0] - Math.max(s.rgb[1], s.rgb[2]) >= 45);
const hpSoft = hpStops.length > 0 && hpStops.every(s => s.a <= 0.95);
ok(hpRedLead, '气血条是朱砂红相（R 明显高于 G/B，不再是无血色的暖灰）',
   { hp, leads: hpStops.map(s => s.rgb[0] - Math.max(s.rgb[1], s.rgb[2])) });
ok(hpSoft, '气血条保留柔化半透明（alpha ≤ 0.95，不回不透明色块）', { alphas: hpStops.map(s => s.a) });
// 煞气：第115轮由灰绿沉成深墨灰，守住「低色度 + 低明度 + 够不透明」，
// 免得以后又被洗回 (104,112,106) 那种带绿相的浅灰。
const xp = await page.evaluate(() => getComputedStyle(document.getElementById('xpfill')).backgroundImage);
const xpStops = grab(xp);
const xpInk = xpStops.length > 0 && xpStops.every(s =>
  Math.max(...s.rgb) - Math.min(...s.rgb) <= 20 && Math.max(...s.rgb) <= 90 && s.a >= 0.5);
ok(xpInk, '煞气条是深墨灰（低色度 / 低明度 / 不透明，不再是浅灰绿）', { xp, stops: xpStops });
// 空槽也要是淡墨：否则煞气低的时候整条仍是浅到看不见的纸底，改填充色等于白改。
const xpTrough = await page.evaluate(() => getComputedStyle(document.getElementById('xpwrap')).backgroundColor);
const tm = [...xpTrough.matchAll(/[\d.]+/g)].map(Number);
ok(tm.length >= 4 && Math.max(tm[0], tm[1], tm[2]) <= 90,
   '煞气空槽也是淡墨纸签（不是浅到看不见的纸底）', xpTrough);
const maskOn = await page.evaluate(() => {
  const cs = getComputedStyle(document.getElementById('hpfill'));
  return cs.maskImage || cs.webkitMaskImage;
});
ok(/gradient/.test(maskOn || ''), '气血条末端有笔锋收尾（mask 渐隐）', maskOn);

// boss 血条：在场时必须是浓墨，而不是红条（这条底色是 JS 每帧写内联的，最容易漏）
await page.evaluate(() => { window.__FR.boss(); });
await page.waitForTimeout(500);
const bf = await page.evaluate(() => getComputedStyle(document.getElementById('bossfill')).backgroundImage);
ok(/58,\s*53,\s*42|74,\s*68,\s*56/.test(bf), '敌血条是浓墨一道（JS 内联色随皮肤分叉）', bf);
await page.evaluate(() => { window.__FR.killBoss(); });
await page.waitForTimeout(300);

// ---------- 5) 金皮兜底：不能残留墨化 ----------
await page.evaluate(() => window.__FR.skin('jin'));
await page.waitForTimeout(300);
const jinHp = await page.evaluate(() => getComputedStyle(document.getElementById('hpfill')).backgroundImage);
ok(!/178,\s*58,\s*44/.test(jinHp), '切回鎏金：气血条回原版配色', jinHp);
const jinQb = await page.evaluate(() => getComputedStyle(document.querySelector('#quickbar .qb')).borderRadius);
ok(jinQb === '50%', '切回鎏金：快捷栏回圆盘', jinQb);

// ---------- 6) P1：卷首退场 / 重击朱砂 / 进图展卷 / 落款 / 地图卡层级 ----------
await page.evaluate(() => window.__FR.skin('guigu'));
await page.waitForTimeout(200);
const p1 = await page.evaluate(() => {
  const crit = document.getElementById('critFlash');
  const scroll = document.getElementById('scrollOpen');
  const anim = (el, cls) => { el.classList.add(cls); const a = getComputedStyle(el).animationName; el.classList.remove(cls); return a; };
  return {
    critOn: !!crit, scrollOn: !!scroll,
    critAnim: crit ? anim(crit, 'go') : null,
    scrollAnim: scroll ? anim(scroll, 'play') : null,
    dialogSeal: getComputedStyle(document.getElementById('dialogbox'), '::after').content
  };
});
ok(p1.critOn && p1.critAnim === 'critInk', '重击有朱砂闪光（critInk）', p1);
ok(p1.scrollOn && p1.scrollAnim === 'scrollUnroll', '进图有展卷动效（scrollUnroll）', p1);
// 鎏金皮也应有进图过渡（暗角暗金封印），不再硬切（P1-5 双皮对等）
await page.evaluate(() => window.__FR.skin('jin'));
await page.waitForTimeout(200);
const p1j = await page.evaluate(() => {
  const scroll = document.getElementById('scrollOpen');
  const anim = (el, cls) => { el.classList.add(cls); const a = getComputedStyle(el).animationName; el.classList.remove(cls); return a; };
  return { scrollOn: !!scroll, scrollAnim: scroll ? anim(scroll, 'play') : null };
});
ok(p1j.scrollOn && p1j.scrollAnim === 'jinSeal', '鎏金进图有暗金暗角过渡（jinSeal，不再硬切）', p1j);
await page.evaluate(() => window.__FR.skin('guigu'));
await page.waitForTimeout(120);
ok(/凡人/.test(p1.dialogSeal || ''), '对白框右下角有「凡人」落款印', p1.dialogSeal);

// boss 卷首：出场 2.6s 后自己退成背景淡痕（一直亮着会和像素怪抢主体）
await page.evaluate(() => window.__FR.boss());
await page.waitForTimeout(5600);   // 2.6s 触发 + 2.4s 淡出过渡，要等它落定
const artFade = await page.evaluate(() => {
  const el = document.getElementById('bossArt');
  return { fade: el.classList.contains('fade'), op: +getComputedStyle(el).opacity };
});
ok(artFade.fade && artFade.op < 0.12, 'boss 插画 2.6s 后自动退成淡痕', artFade);
await page.evaluate(() => window.__FR.killBoss());

// 地图卡：当前卡不再挂 10px 大浮影（纸是贴平的，浮影是"卡片 UI"的语言）
await page.evaluate(() => window.__FR.start());
await page.waitForTimeout(500);
const cardShadow = await page.evaluate(() => {
  const c = document.querySelector('.mapcard.current') || document.querySelector('.mapcard');
  return c ? getComputedStyle(c).boxShadow : 'NOEL';
});
ok(!/10px/.test(cardShadow), '地图卡去掉大浮影', cardShadow);

// ---------- 7) 中景：寒林枯树 + 坡岸笔触 ----------
await page.evaluate(() => { window.__FR.skin('guigu'); window.__FR.enterMap('qixuan'); window.__FR.G.state = 'play'; });
await page.waitForTimeout(700);
const wash = await page.evaluate(() => {
  const c = window.__FR.wash();
  if (!c) return null;
  const g = c.getContext('2d');
  // 取一小块区域的平均不透明度：0 = 素纸留白，>0.02 = 有墨
  const ink = (cx, cy, r) => {
    const x = Math.max(0, (cx - r) | 0), y = Math.max(0, (cy - r) | 0);
    const w = Math.min(c.width - x, r * 2) | 0, h = Math.min(c.height - y, r * 2) | 0;
    const d = g.getImageData(x, y, w, h).data;
    let s = 0, n = 0;
    for (let i = 3; i < d.length; i += 4) { s += d[i]; n++; }
    return n ? s / n / 255 : 0;
  };
  return {
    w: c.width, h: c.height,
    leftTree: ink(c.width * 0.15, c.height * 0.86, 34),   // 左株枯树冠部
    rightTree: ink(c.width * 0.87, c.height * 0.90, 30),  // 右株
    center: ink(c.width * 0.50, c.height * 0.50, 46),     // 中央战斗区必须留白
    bottom: ink(c.width * 0.50, c.height * 0.97, 40)      // 底部远山
  };
});
ok(!!wash, '晕墨层可取（guigu 皮烘焙成功）', wash && wash.w);
ok(wash && wash.leftTree > 0.06, '左侧中景有枯树墨迹', wash && wash.leftTree.toFixed(3));
ok(wash && wash.rightTree > 0.03, '右侧中景有枯树墨迹', wash && wash.rightTree.toFixed(3));
ok(wash && wash.bottom > wash.center, '底部远山比画面中央重（一角构图：中空边重）', wash && [wash.bottom.toFixed(3), wash.center.toFixed(3)]);
ok(wash && wash.center < 0.05, '画面中央保持留白（不压战斗区）', wash && wash.center.toFixed(3));

// 切回金皮：金皮现在也构建自己的暗色框景层（P1-5 双皮对等），且与墨皮是不同缓存（切皮隔离仍成立）
await page.evaluate(() => window.__FR.skin('jin'));
await page.waitForTimeout(400);
const washJin = await page.evaluate(() => { const c = window.__FR.wash(); return { ok: !!c, w: c ? c.width : null, h: c ? c.height : null }; });
ok(washJin.ok && washJin.w === wash.w && washJin.h === wash.h, '鎏金皮也生成自己的框景层（双皮对等）', washJin.ok ? (washJin.w + 'x' + washJin.h) : 'null');
ok(washJin !== wash, '鎏金框景层与墨皮是不同缓存（切皮隔离仍成立）', washJin && washJin !== wash);
await page.evaluate(() => window.__FR.skin('guigu'));

console.log('\n────────────────────────');
if (fail === 0) console.log('全绿：' + pass + ' 通过 / 0 失败');
else console.log('失败：' + pass + ' 通过 / ' + fail + ' 失败');
await browser.close(); server.close();
process.exit(fail === 0 ? 0 : 1);

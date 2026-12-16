// 校验「虞阳城·炼体士之城（圣塔 / 灵具）+ 演武台」（按 V8C1292《虞阳城》整图改写）
// 用法：在仓库根目录(fanren/)执行  node qa/verify-yuyang.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import http from 'node:http';
import fs from 'node:fs';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const PORT = 8988;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };

const server = http.createServer((rq, rs) => {
  let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end('404'); return; }
  rs.writeHead(200, { 'Content-Type': MIME[f.substring(f.lastIndexOf('.'))] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(rs);
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m, x === undefined ? '' : JSON.stringify(x)); } };

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://127.0.0.1:' + PORT + '/index.html?test=1');
await page.waitForTimeout(1200);

// ============ 1) 奇遇 e_yuyang 接线 ============
const ENC = await page.evaluate(() => {
  const e = (window.ENCOUNTERS || []).find(x => x.id === 'e_yuyang');
  return e ? { map: e.map, unlock: e.unlock, name: e.name, text: (e.lines || []).map(x => x[1]).join('') } : null;
});
ok(!!ENC, '奇遇 e_yuyang 已定义', ENC);
ok(ENC && ENC.map === 'liangzu', 'e_yuyang 挂在主线图 liangzu（天渊城·人妖边城）', ENC);
ok(ENC && ENC.unlock === 'yuyang', 'e_yuyang 解锁目标 = yuyang（虞阳城）', ENC);
ok(ENC && /炼体士比修士还多/.test(ENC.text) && /圣塔/.test(ENC.text) && /灵具师/.test(ENC.text),
  'e_yuyang 台词讲的是炼体士之城 / 圣塔 / 灵具师（V8C1292）', ENC && ENC.text.slice(0, 40));

// ============ 2) 虞阳城（炼体士之城）市场图字段 ============
const YY = await page.evaluate(() => {
  const W = window;
  const m = W.MAPS.find(x => x.id === 'yuyang');
  const dou = W.MAPS.find(x => x.id === 'yuyang_dou');
  const stock = (W.SHOP_STOCK || []).map(s => s.id);
  return {
    yuyang: m ? { type: m.type, side: !!m.side, shop: m.shop || [], next: m.next, unlock: m.unlock,
      desc: m.desc || '', sub: m.shopSub || '', clearTitle: m.clearTitle } : null,
    dou: dou ? { type: dou.type, side: !!dou.side, name: dou.name, boss: dou.boss ? dou.boss.name : null,
      enemies: dou.enemies || [], elites: dou.elites || [], mats: dou.mats || [],
      reward: (dou.reward && dou.reward.mats) || [], desc: dou.desc || '', next: dou.next, unlock: dou.unlock } : null,
    stock
  };
});
ok(!!YY.yuyang && YY.yuyang.type === 'market' && YY.yuyang.side, 'yuyang：炼体士之城·支线·market 类型', YY.yuyang);
// 按原著（1047 岁）虞阳城在「初入灵界」，安远城城破后落脚；原来靠大后期的 e_yuyang 奇遇引出，已改为主链解锁
ok(YY.yuyang && YY.yuyang.unlock === 'anyuan', 'yuyang.unlock = anyuan（安远城之后即开，符合原著时序）', YY.yuyang);
ok(YY.yuyang && YY.yuyang.next === 'yuyang_dou', 'yuyang.next = yuyang_dou（坊市之后接演武台）', YY.yuyang);
ok(YY.yuyang && /炼体士/.test(YY.yuyang.desc) && /圣塔/.test(YY.yuyang.desc) && /灵具/.test(YY.yuyang.desc),
  'yuyang desc 写炼体士 / 圣塔 / 灵具制造（V8C1292）', YY.yuyang.desc);
ok(YY.yuyang && !/妖族|兽骨|伴妖草|妖丹/.test(YY.yuyang.desc + YY.yuyang.sub + (YY.yuyang.clearTitle || '')),
  'yuyang 不再写成妖族坊市（妖族/兽骨/伴妖草/妖丹 全去）', YY.yuyang.sub);
ok(YY.yuyang && ['w_lingju', 'sk_cuigu', 'm_gangyin', 'm_yinzhi'].every(id => YY.yuyang.shop.indexOf(id) >= 0),
  'yuyang 货架 = 蛟纹灵具 / 淬骨诀法诀 / 罡银沙 / 阴芝马', YY.yuyang && YY.yuyang.shop);
ok(YY.yuyang && !['m_banyao', 'm_yaodan', 'm_zhenlingxue', 'sk_xueying'].some(id => YY.yuyang.shop.indexOf(id) >= 0),
  'yuyang 货架已撤掉妖族硬通货（伴妖草/妖丹/真灵之血/血影遁）', YY.yuyang && YY.yuyang.shop);
ok(YY.dou && YY.dou.type === 'boss' && YY.dou.side, 'yuyang_dou：演武台·支线·boss 类型', YY.dou);
ok(YY.dou && YY.dou.boss === '虞阳城·高阶炼体士', 'yuyang_dou Boss = 虞阳城·高阶炼体士', YY.dou && YY.dou.boss);
ok(YY.dou && /演武台/.test(YY.dou.desc) && /炼体士/.test(YY.dou.desc) && !/妖族/.test(YY.dou.desc),
  'yuyang_dou desc 是城中炼体士演武台，不再有妖族', YY.dou && YY.dou.desc);
ok(YY.dou && YY.dou.next === null && YY.dou.unlock === null, 'yuyang_dou：链尾（unlock/next 均为 null）', YY.dou);
// 货架全部已上架 SHOP_STOCK
ok(['w_lingju', 'sk_cuigu', 'm_gangyin', 'm_yinzhi'].every(id => YY.stock.indexOf(id) >= 0),
  'YY_SHOP 四件货全部已入 SHOP_STOCK（可真实购买）', YY.stock.filter(i => ['w_lingju', 'sk_cuigu', 'm_gangyin', 'm_yinzhi'].includes(i)));

// ============ 3) 场景底色 / 场景映射已落地 ============
const SC = await page.evaluate(() => {
  const W = window;
  const m = W.MAPS.find(x => x.id === 'yuyang');
  const d = W.MAPS.find(x => x.id === 'yuyang_dou');
  return {
    yuyangBg: !!(m && m.bg), yuyangDouBg: !!(d && d.bg),
    scYuyang: !!(W.MAP_SCENERY && W.MAP_SCENERY.yuyang), scYuyangDou: !!(W.MAP_SCENERY && W.MAP_SCENERY.yuyang_dou)
  };
});
ok(SC.yuyangBg && SC.scYuyang, 'yuyang 场景底色已定义并应用', SC);
ok(SC.yuyangDouBg && SC.scYuyangDou, 'yuyang_dou 场景底色已定义并应用', SC);

// ============ 4) 货架真能买：蛟纹灵具 / 淬骨诀法诀 ============
const BUY = await page.evaluate(() => {
  const F = window.__FR;
  F.clearProgress(); F.setLevel(132); F.setStones(100000); F.unlockAll();
  F.enterMap('yuyang', 'easy');
  const q = [...document.querySelectorAll('#shopCats button')].find(x => x.textContent === '法器');
  if (q) q.click();
  const btn = document.querySelector('#shopList button[data-buy="w_lingju"]');
  if (!btn) return { found: false, state: F.info().state, cats: [...document.querySelectorAll('#shopCats button')].map(x => x.textContent) };
  btn.click();
  const bag1 = F.bag();
  const afterBuy = F.info().stones;
  const sk = [...document.querySelectorAll('#shopCats button')].find(x => x.textContent === '功法');
  if (sk) sk.click();
  const sbtn = document.querySelector('#shopList button[data-buy="sk_cuigu"]');
  if (sbtn) sbtn.click();
  const bag2 = F.bag();
  return { found: true, state: F.info().state, afterBuy, stones: F.info().stones,
    lingju: bag1.w_lingju || 0, cuigu: bag2.sk_cuigu || 0 };
});
ok(BUY.found === true && BUY.state === 'shop', '虞阳城进得去坊市（state=shop）且法器柜有蛟纹灵具', BUY);
ok(BUY.lingju >= 1 && BUY.afterBuy === 48000, '买入蛟纹灵具扣 52000 灵石入袋', BUY);
ok(BUY.cuigu >= 1 && BUY.stones === 26000, '买入《淬骨诀》法诀扣 22000 灵石入袋', BUY);

// ============ 5) 端到端：打通坊市 → 解锁演武台 → 打赢 Boss → 奖励进背包 ============
const SIM = await page.evaluate(() => {
  const W = window, F = W.__FR;
  F.clearProgress(); F.setLevel(132); F.god(true); F.unlockAll();
  // 虞阳城（market）：进场即商店，finishMapNow 直接结算 → 触发 next 解锁
  F.enterMap('yuyang', 'easy');
  const stateAfterEnter = F.info().state;            // 预期 'shop'
  F.finishMapNow();
  const afterMarket = {
    yuyangCleared: F.info().cleared.indexOf('yuyang') >= 0,
    yuyang_douUnlocked: F.info().unlocked.indexOf('yuyang_dou') >= 0
  };
  // 演武台（boss）：进场演过场 → 击杀 Boss → 结算
  F.enterMap('yuyang_dou', 'easy');
  F.skipStory(); F.tickFrames(3);
  const binfo = F.info().boss;
  const bossName = binfo && binfo.name;
  if (binfo) F.killBoss();
  for (let k = 0; k < 90; k++) { F.skipStory(); F.tickFrames(3); if (F.info().state === 'levelup') F.insightAuto(); }
  const bag = F.bag();
  const dou = {
    cleared: F.info().cleared.indexOf('yuyang_dou') >= 0,
    bossName,
    gangyin: bag['m_gangyin'] || 0,
    yinzhi: bag['m_yinzhi'] || 0
  };
  return { stateAfterEnter, afterMarket, dou };
});
ok(SIM.stateAfterEnter === 'shop', '进入虞阳城→直接进坊市(shop 状态)', SIM.stateAfterEnter);
ok(SIM.afterMarket.yuyangCleared, '打通虞阳城坊市→标记 cleared', SIM.afterMarket);
ok(SIM.afterMarket.yuyang_douUnlocked, '打通坊市→next 链解锁演武台(yuyang_dou)', SIM.afterMarket);
ok(SIM.dou.bossName === '虞阳城·高阶炼体士', '演武台 Boss 实刷出「虞阳城·高阶炼体士」', SIM.dou.bossName);
ok(SIM.dou.cleared, '打通演武台→标记 cleared', SIM.dou);
ok(SIM.dou.gangyin >= 2 && SIM.dou.yinzhi >= 1, '演武台奖励(罡银沙×2+阴芝马×1)进背包', SIM.dou);

// ============ 6) 版本串 ============
const VER = await page.evaluate(() => { const el = document.getElementById('ver'); return el ? el.textContent : null; });
ok(/^v\d{8}[a-zA-Z]$/.test(VER), '页面版本串格式正确（v+日期+小版本字母）', VER);

ok(errors.length === 0, '页面无 JS 报错', errors);

console.log('\n  结果:', pass + ' 通过 / ' + fail + ' 失败');
await browser.close(); server.close();
process.exit(fail ? 1 : 0);

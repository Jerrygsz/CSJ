// 校验灵界篇（化神之后）：地图链、炼虚突破关、原著灵物、备齐判定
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

const run = (body) => page.evaluate(`(()=>{const F=window.__FR;${body}})()`);

// ---- 1) 地图存在与 chain ----
const ALL_IDS = ['qinluo', 'anyuan', 'luori', 'shanku', 'tianyuan', 'lingdi', 'muzu', 'zhenchan', 'tianpeng', 'minghe',
  'lianxu', 'fengyuan', 'huohu', 'shisan', 'mojin', 'guanghan', 'heti_guan',
  'liangzu', 'jiuxian', 'heiyu', 'longjia', 'shengdao', 'zhenling', 'mojie', 'diyuan2',
  'moban', 'huangquan', 'yitian', 'tianzhan', 'xueya', 'huanxiao', 'moyuan', 'modajie', 'lanpu', 'muzu2',
  'sanjie', 'dashengdian', 'shiyin', 'lingzu', 'xiaoxiuluo', 'qingyuangong', 'minghe2', 'helian',
  'tiandinggong', 'xuetian', 'qiangzhe', 'xiaoling', 'zhenxian', 'jiujie', 'qunqiang', 'xianshi', 'zhangtianping', 'zhanxian',
  'diyi', 'huimoyuan', 'daoguo', 'renzu', 'fsjie', 'xianjie'];
const maps = await page.evaluate((ids) => window.MAPS.filter(m => ids.includes(m.id))
  .map(m => ({ id: m.id, type: m.type, unlock: m.unlock, next: m.next, startLevel: m.startLevel, endLevel: m.endLevel })), ALL_IDS);
ok(maps.length === 59, '灵界五十九张主线图已注册', maps);
const chain = await page.evaluate((ids) => {
  const g = id => window.MAPS.find(m => m.id === id) || {};
  const o = { fs: g('feisheng').next };
  for (const id of ids) o[id] = g(id);
  o.ql = g('qinluo'); o.ay = g('anyuan'); o.lo = g('luori'); o.sk = g('shanku');
  o.ld = g('lingdi'); o.mz = g('muzu'); o.zc = g('zhenchan'); o.tp = g('tianpeng'); o.mh = g('minghe');
  o.lx = g('lianxu');
  o.fy = g('fengyuan'); o.hu = g('huohu'); o.ss = g('shisan'); o.mj = g('mojin');
  o.gh = g('guanghan'); o.hg = g('heti_guan');
  return o;
}, ALL_IDS);
ok(chain.fs === 'qinluo', '飞升图 next 已接青罗沙漠（原著落点）', chain.fs);
ok(chain.ql.unlock === 'feisheng' && chain.ql.next === 'anyuan', '青罗沙漠 unlock=飞升 / next=安远城', chain.ql);
ok(chain.ay.unlock === 'qinluo' && chain.ay.next === 'luori', '安远城 unlock=青罗沙漠 / next=落日之墓（兽潮城破后西行）', chain.ay);
ok(chain.lo.unlock === 'anyuan' && chain.lo.next === 'shanku', '落日之墓 unlock=安远城 / next=山腹', chain.lo);
ok(chain.sk.unlock === 'luori' && chain.sk.next === 'tianyuan', '山腹 unlock=落日之墓 / next=天渊城（天渊卫引渡）', chain.sk);
ok(chain.ld.unlock === 'tianyuan' && chain.ld.next === 'muzu', '灵地·金阙玉书 unlock=天渊城 / next=木族', chain.ld);
ok(chain.mz.unlock === 'lingdi' && chain.mz.next === 'zhenchan', '木族 unlock=灵地 / next=碧眼真蟾', chain.mz);
ok(chain.zc.unlock === 'muzu' && chain.zc.next === 'tianpeng', '碧眼真蟾 unlock=木族 / next=天鹏圣地', chain.zc);
ok(chain.tp.unlock === 'zhenchan' && chain.tp.next === 'minghe', '天鹏圣地 unlock=碧眼真蟾 / next=冥河', chain.tp);
ok(chain.mh.unlock === 'tianpeng' && chain.mh.next === 'lianxu', '冥河 unlock=天鹏圣地 / next=炼虚关', chain.mh);
ok(chain.lx && chain.lx.unlock === 'minghe', '炼虚关 unlock=冥河之地', chain.lx);
ok(chain.lx && chain.lx.endLevel === 150, '破境图 lianxu 的 endLevel=150（洞府突破可反查）', chain.lx);
ok(chain.lx && chain.lx.next === 'fengyuan', '炼虚关 next=黑隐山脉', chain.lx);
ok(chain.fy && chain.fy.next === 'huohu', '黑隐山脉 next=火瑚群岛（玄天之争后被空间裂缝抛去雷鸣海域）', chain.fy);
ok(chain.hu && chain.hu.unlock === 'fengyuan' && chain.hu.next === 'shisan', '火瑚群岛 unlock=黑隐山脉 / next=天云十三族', chain.hu);
ok(chain.ss && chain.ss.unlock === 'huohu' && chain.ss.next === 'mojin', '天云十三族 unlock=火瑚群岛 / next=魔金山脉', chain.ss);
ok(chain.mj && chain.mj.unlock === 'shisan' && chain.mj.next === 'guanghan', '魔金山脉 unlock=天云十三族 / next=广寒界', chain.mj);
ok(chain.gh && chain.gh.unlock === 'mojin' && chain.gh.next === 'heti_guan', '广寒界 unlock=魔金山脉 / next=合体关', chain.gh);
ok(chain.hg && chain.hg.unlock === 'guanghan', '合体关 unlock=广寒界', chain.hg);
ok(chain.hg && chain.hg.endLevel === 200, '破境图 heti_guan 的 endLevel=200（洞府突破可反查）', chain.hg);

// V10–V12 链（V10 按原著重排成 19 图；小灵天挪到三劫之后，属大乘期一段）
const LINKS = [
  ['heti_guan', 'liangzu', 200], ['liangzu', 'jiuxian', null], ['jiuxian', 'heiyu', null],
  ['heiyu', 'longjia', null], ['longjia', 'shengdao', null], ['shengdao', 'zhenling', null],
  ['zhenling', 'mojie', null], ['mojie', 'diyuan2', null],
  ['diyuan2', 'moban', null], ['moban', 'huangquan', null], ['huangquan', 'yitian', null],
  ['yitian', 'tianzhan', null], ['tianzhan', 'xueya', 240], ['xueya', 'huanxiao', null],
  ['huanxiao', 'moyuan', null], ['moyuan', 'modajie', null],
  ['modajie', 'lanpu', null], ['lanpu', 'muzu2', null], ['muzu2', 'sanjie', null],
  ['sanjie', 'dashengdian', 260], ['dashengdian', 'shiyin', null], ['shiyin', 'lingzu', null],
  ['lingzu', 'xiaoxiuluo', null], ['xiaoxiuluo', 'qingyuangong', null], ['qingyuangong', 'minghe2', null],
  ['minghe2', 'helian', null], ['helian', 'tiandinggong', null], ['tiandinggong', 'xuetian', null],
  ['xuetian', 'qiangzhe', null], ['qiangzhe', 'xiaoling', null],
  ['xiaoling', 'zhenxian', null], ['zhenxian', 'jiujie', null], ['jiujie', 'qunqiang', null],
  ['qunqiang', 'xianshi', null], ['xianshi', 'zhangtianping', null],
  ['zhangtianping', 'zhanxian', null], ['zhanxian', 'diyi', null],
  ['diyi', 'huimoyuan', null],
  ['huimoyuan', 'daoguo', null], ['daoguo', 'renzu', null], ['renzu', 'fsjie', null],
  ['fsjie', 'xianjie', null]
];
for (const [from, to, endLv] of LINKS) {
  ok(chain[from] && chain[from].next === to, `${from} next=${to}`, chain[from]);
  if (endLv) ok(chain[from].endLevel === endLv, `破境图 ${from} endLevel=${endLv}`, chain[from]);
  ok(chain[to] && chain[to].unlock === from, `${to} unlock=${from}（入口与前驱对齐）`, chain[to]);
}
ok(chain.xianjie && chain.xianjie.next === 'linghuan', '飞升仙界不是终点：接仙界篇·灵寰界', chain.xianjie);

// 过场节点：都是 story 图，且都有对白（没有对白就是空图，等于白走一趟）
const PASSING = ['liangzu', 'jiuxian', 'heiyu', 'shengdao', 'mojie', 'moban', 'xueya', 'moyuan', 'xiaoling'];
const passInfo = await page.evaluate((ids) => {
  const o = {};
  for (const id of ids) {
    const m = window.MAPS.find(x => x.id === id) || {};
    o[id] = { type: m.type, name: m.name, lines: (window.MAP_STORIES[id] || []).length };
  }
  const fs = window.MAPS.find(x => x.id === 'fsjie') || {};
  o.fsjie = { type: fs.type, name: fs.name, lines: (window.MAP_STORIES['fsjie'] || []).length, boss: fs.boss && fs.boss.name };
  return o;
}, PASSING);
for (const id of PASSING) {
  ok(passInfo[id].type === 'story' && passInfo[id].lines >= 6, `过场节点 ${id} 有完整对白`, passInfo[id]);
}
ok(passInfo.fsjie.type === 'boss' && passInfo.fsjie.lines >= 6, '飞升之劫是独立关卡（boss 图 + 开场对白）', passInfo.fsjie);
ok(/天外魔君/.test(passInfo.fsjie.boss || ''), '飞升之劫的对手是天外魔君（原著 C2445 阻劫）', passInfo.fsjie.boss);

// ---- 2) 炼虚突破关 ----
const b150 = await page.evaluate(() => {
  const b = (window.BREAKTHROUGH || []).find(x => x.lv === 150);
  return b ? { realm: b.realm, items: b.items, story: b.story, stones: b.stones } : null;
});
ok(!!b150, 'BREAKTHROUGH 含 lv150', b150);
ok(b150 && b150.realm === '炼虚初期', 'lv150 = 炼虚初期', b150 && b150.realm);
ok(b150 && b150.items && b150.items[0] && b150.items[0][0] === 'tenglong', '炼虚关需要腾龙丹', b150 && b150.items);
ok(b150 && b150.story && b150.story[0] && b150.story[0].id === 'minghe', '炼虚关需已通冥河之地（种剑百年的前一段）', b150 && b150.story);

const b200 = await page.evaluate(() => {
  const b = (window.BREAKTHROUGH || []).find(x => x.lv === 200);
  return b ? { realm: b.realm, items: b.items, mats: b.mats, story: b.story, stones: b.stones } : null;
});
ok(!!b200, 'BREAKTHROUGH 含 lv200', b200);
ok(b200 && b200.realm === '合体初期', 'lv200 = 合体初期', b200 && b200.realm);
ok(b200 && b200.items && b200.items[0] && b200.items[0][0] === 'heti', '合体关需要万妙丹（广寒界玉台所得）', b200 && b200.items);
ok(b200 && b200.mats && b200.mats[0] && b200.mats[0][0] === 'm_zhenlingxue', '合体关需要真灵之血', b200 && b200.mats);
ok(b200 && b200.story && b200.story[0] && b200.story[0].id === 'tianyuan', '合体关落在天渊城洞府（原著 1565 岁闭关半年进阶）', b200 && b200.story);

const high = await page.evaluate(() => [260, 330, 420].map(lv => {
  const b = (window.BREAKTHROUGH || []).find(x => x.lv === lv);
  return b ? { lv, realm: b.realm, mats: b.mats, story: b.story, stones: b.stones } : null;
}));
ok(high.every(Boolean), 'BREAKTHROUGH 含 260 / 330 / 420', high);
ok(high[0] && high[0].realm === '大乘期', 'lv260 = 大乘期', high[0]);
ok(high[1] && high[1].realm === '渡劫期', 'lv330 = 渡劫期', high[1]);
ok(high[2] && high[2].realm === '真仙', 'lv420 = 真仙', high[2]);
ok(high[0] && high[0].mats.some(m => m[0] === 'm_wuxingzhenguang') && high[0].mats.some(m => m[0] === 'm_zhenlingxue'), '大乘关需阴阳大五行真光（第三座极山）+ 真灵之血', high[0]);
ok(high[0] && high[0].story[0].id === 'sanjie', '大乘关落在翻天台（三劫）', high[0]);
ok(high[1] && high[1].story[0].id === 'qiangzhe', '渡劫关需已通强者之战', high[1]);
ok(high[2] && high[2].story[0].id === 'renzu', '真仙关需已了人族之变（九劫已挪回马良一段）', high[2]);
ok(await page.evaluate(() => (window.BREAKTHROUGH || []).some(x => x.lv === 260) &&
  !(window.BREAKTHROUGH || []).some(x => ['dachengdan', 'dujiedan', 'lianxudan'].includes(x.items && x.items[0] && x.items[0][0]))),
  '无自造丹（大乘丹/渡劫丹/炼虚丹）');

// ---- 3) 原著灵物 ----
const its = await page.evaluate(() => ['tenglong', 'm_zhenlingxue', 'm_zhenlinglin', 'heti', 't_xuantianjian']
  .map(id => ({ id, ok: !!(window.ALL_ITEMS || []).find(x => x.id === id) })));
ok(its.every(x => x.ok), '原著灵物已入库（腾龙丹/真灵之血/真灵鳞片/合体丹/玄天斩灵剑）', its);

// ---- 4) 「备齐」判定 ----
await run(`F.clearProgress();F.setLevel(149);F.god(true);F.clearMap('minghe');F.addItem('tenglong',1);F.setStones(20000);F.learn('baimai');`);
ok(await page.evaluate(() => window.__FR.breakCan(150)) === true, '修为149 + 腾龙丹 + 已过冥河 + 百脉炼宝诀 → breakCan(150)=true');

await run(`F.clearProgress();F.setLevel(149);F.clearMap('minghe');F.setStones(20000);`);
ok(await page.evaluate(() => window.__FR.breakCan(150)) === false, '缺腾龙丹 → breakCan(150)=false');

await run(`F.clearProgress();F.setLevel(149);F.addItem('tenglong',1);F.setStones(20000);`);
ok(await page.evaluate(() => window.__FR.breakCan(150)) === false, '未过冥河 → breakCan(150)=false');

await run(`F.clearProgress();F.setLevel(140);F.clearMap('minghe');F.addItem('tenglong',1);F.setStones(20000);`);
ok(await page.evaluate(() => window.__FR.breakCan(150)) === false, '修为未到化神后期(149) → breakCan(150)=false');

// ---- 4b) 合体关（200）备齐判定 ----
await run(`F.clearProgress();F.setLevel(199);F.god(true);F.clearMap('tianyuan');F.addItem('heti',1);F.addItem('m_zhenlingxue',2);F.setStones(35000);`);
ok(await page.evaluate(() => window.__FR.breakCan(200)) === true, '修为199 + 合体丹 + 真灵之血×2 + 已通广寒界 → breakCan(200)=true');

await run(`F.clearProgress();F.setLevel(199);F.clearMap('tianyuan');F.addItem('m_zhenlingxue',2);F.setStones(35000);`);
ok(await page.evaluate(() => window.__FR.breakCan(200)) === false, '缺合体丹 → breakCan(200)=false');

await run(`F.clearProgress();F.setLevel(199);F.addItem('heti',1);F.addItem('m_zhenlingxue',2);F.setStones(35000);`);
ok(await page.evaluate(() => window.__FR.breakCan(200)) === false, '未通广寒界 → breakCan(200)=false');

await run(`F.clearProgress();F.setLevel(190);F.clearMap('tianyuan');F.addItem('heti',1);F.addItem('m_zhenlingxue',2);F.setStones(35000);`);
ok(await page.evaluate(() => window.__FR.breakCan(200)) === false, '修为未到炼虚后期(199) → breakCan(200)=false');

// ---- 4c) 260 / 330 / 420 备齐判定 ----
await run(`F.clearProgress();F.setLevel(259);F.god(true);F.clearMap('sanjie');F.addItem('m_wuxingzhenguang',1);F.addItem('m_zhenlingxue',3);F.setStones(65000);`);
ok(await page.evaluate(() => window.__FR.breakCan(260)) === true, '260 备齐（五行真光+真灵血+翻天台已开）→ true');
await run(`F.clearProgress();F.setLevel(259);F.clearMap('sanjie');F.addItem('m_zhenlingxue',3);F.setStones(65000);`);
ok(await page.evaluate(() => window.__FR.breakCan(260)) === false, '260 缺阴阳大五行真光 → false');

await run(`F.clearProgress();F.setLevel(329);F.god(true);F.clearMap('qiangzhe');F.addItem('m_xuantianteng',2);F.addItem('m_zhenlingxue',4);F.setStones(110000);`);
ok(await page.evaluate(() => window.__FR.breakCan(330)) === true, '330 备齐（仙藤×2+真灵血×4+通强者之战）→ true');
await run(`F.clearProgress();F.setLevel(329);F.addItem('m_xuantianteng',2);F.addItem('m_zhenlingxue',4);F.setStones(110000);`);
ok(await page.evaluate(() => window.__FR.breakCan(330)) === false, '330 未通强者之战 → false');

await run(`F.clearProgress();F.setLevel(419);F.god(true);F.clearMap('renzu');F.addItem('m_xuantianteng',3);F.addItem('m_zhenlingxue',5);F.setStones(190000);`);
ok(await page.evaluate(() => window.__FR.breakCan(420)) === true, '420 备齐（仙藤×3+真灵血×5+已了人族之变）→ true');
await run(`F.clearProgress();F.setLevel(419);F.addItem('m_xuantianteng',3);F.addItem('m_zhenlingxue',5);F.setStones(190000);`);
ok(await page.evaluate(() => window.__FR.breakCan(420)) === false, '420 未了人族之变 → false');

// ---- 5) 地图可进入 ----
await run(`F.clearProgress();F.setLevel(132);F.god(true);F.enterMap('anyuan');`);
await page.waitForTimeout(300);
const i1 = await page.evaluate(() => window.__FR.info());
ok(i1.mapId === 'anyuan', '可进入安远城', i1.mapId);
ok(i1.state === 'dialog', '安远城开场对白已播', i1.state);

await run(`F.clearProgress();F.setLevel(132);F.god(true);F.enterMap('muzu');`);
await page.waitForTimeout(300);
const i2 = await page.evaluate(() => window.__FR.info());
ok(i2.mapId === 'muzu', '可进入木族领地', i2.mapId);
ok(i2.state === 'dialog', '木族开场对白已播', i2.state);

await run(`F.clearProgress();F.setLevel(149);F.god(true);F.clearMap('minghe');F.addItem('tenglong',1);F.setStones(20000);F.enterMap('lianxu');`);
await page.waitForTimeout(300);
const i3 = await page.evaluate(() => window.__FR.info());
ok(i3.mapId === 'lianxu', '可进入炼虚破境图', i3.mapId);
ok(i3.state === 'dialog', '炼虚关开场对白已播', i3.state);

for (const mid of ['tianyuan', 'fengyuan', 'huohu', 'shisan', 'mojin', 'guanghan', 'heti_guan',
  'liangzu', 'shengdao', 'mojie', 'moban', 'yitian', 'huangquan', 'moyuan', 'xiaoling',
  'modajie', 'sanjie', 'dashengdian', 'shiyin', 'lingzu', 'xiaoxiuluo', 'qingyuangong', 'minghe2', 'helian',
  'tiandinggong', 'xuetian', 'qiangzhe', 'xiaoling', 'qunqiang', 'xianshi', 'zhangtianping', 'zhanxian', 'diyi',
  'huimoyuan', 'daoguo', 'renzu', 'jiujie', 'zhenxian', 'fsjie', 'xianjie']) {
  await run(`F.clearProgress();F.setLevel(419);F.god(true);F.enterMap('${mid}');`);
  await page.waitForTimeout(200);
  const im = await page.evaluate(() => window.__FR.info());
  ok(im.mapId === mid, '可进入 ' + mid, im.mapId);
}

// ---- 5b) 新增过场节点：不是摆设，真的能走完 ----
for (const mid of ['liangzu', 'moban', 'moyuan']) {
  await run(`F.clearProgress();F.setLevel(419);F.god(true);F.enterMap('${mid}');`);
  await page.waitForTimeout(200);
  await run(`for(let k=0;k<12;k++){F.skipStory();F.tickFrames(2);}`);
  const done = await page.evaluate((id) => window.__FR.info().cleared.indexOf(id) >= 0, mid);
  ok(done, '过场节点 ' + mid + ' 能走完并记入已通关');
}

// 飞升之劫是独立战斗关：开场对白 → 天外魔君 → 打完结算
await run(`F.clearProgress();F.setLevel(419);F.god(true);F.setStones(300000);F.enterMap('fsjie','easy');`);
await page.waitForTimeout(300);
await run(`for(let k=0;k<14;k++){F.skipStory();F.tickFrames(2);}`);
const fboss = await page.evaluate(() => { const F = window.__FR; const b = F.boss(); return b && b !== 'fail' ? b : null; });
ok(!!fboss, '飞升之劫里天外魔君会现身', fboss);
await run(`window.__FR.killBoss();for(let k=0;k<40;k++){F.skipStory();F.tickFrames(3);}`);
const fdone = await page.evaluate(() => ({ cleared: window.__FR.info().cleared.indexOf('fsjie') >= 0, unlocked: window.__FR.info().unlocked.indexOf('xianjie') >= 0 }));
ok(fdone.cleared, '飞升之劫打完记入已通关', fdone);
ok(fdone.unlocked, '飞升之劫通关后飞升仙界显现', fdone);

// ---- 7) 后期支线（side 图 + 奇遇解锁） ----
const SIDE = [
  { id: 'linghuang', e: 'e_linghuang', lv: 200 },
  { id: 'zhandacheng', e: 'e_zhandacheng', lv: 260 },
  { id: 'heihu', e: 'e_heihu', lv: 260 },
  { id: 'baiguang', e: 'e_baiguang', lv: 260 },
  { id: 'tianmo', e: 'e_tianmo', lv: 330 },
  { id: 'huirenjie', e: 'e_huirenjie', lv: 420 }
];
const sides = await page.evaluate((ids) => ids.map(id => {
  const m = window.MAPS.find(x => x.id === id);
  return m ? { id, side: !!m.side, unlockBy: m.unlockBy, type: m.type } : null;
}), SIDE.map(s => s.id));
ok(sides.every(x => x && x.side), '六条后期支线已注册为 side 图', sides);
const encs = await page.evaluate((pairs) => pairs.map(p => {
  const e = (window.ENCOUNTERS || []).find(x => x.id === p.e);
  return { e: p.e, ok: !!e, unlock: e && e.unlock, map: e && e.map };
}), SIDE);
ok(encs.every(x => x.ok && x.unlock === SIDE.find(s => s.e === x.e).id),
  '六条奇遇均指向对应支线图', encs);
for (const s of SIDE) {
  await run(`F.clearProgress();F.setLevel(${s.lv});F.god(true);`);
  const u = await page.evaluate((id) => window.__FR.unlockSide(id), s.id);
  ok(u === s.id, '支线可由奇遇式解锁 ' + s.id, u);
  await run(`F.enterMap('${s.id}');`);
  await page.waitForTimeout(200);
  const im = await page.evaluate(() => window.__FR.info());
  ok(im.mapId === s.id, '可进入支线 ' + s.id, im.mapId);
}

// ---- 7b) 斩大乘 → 圣岛使者线（不靠奇遇，靠上一张支线的 next 接出来） ----
const ss = await page.evaluate(() => {
  const m = window.MAPS.find(x => x.id === 'shengshi') || {};
  const z = window.MAPS.find(x => x.id === 'zhandacheng') || {};
  return { side: !!m.side, type: m.type, next: z.next, lines: (window.MAP_STORIES['shengshi'] || []).length };
});
ok(ss.side && ss.type === 'story', '圣岛使者线是 side 剧情图', ss);
ok(ss.next === 'shengshi', '斩大乘打通后接出圣岛使者线（zhandacheng.next）', ss);
ok(ss.lines >= 6, '圣岛使者线有完整对白', ss);
await run(`F.clearProgress();F.setLevel(260);F.god(true);F.unlockSide('zhandacheng');F.enterMap('zhandacheng');F.finishMapNow();`);
const afterZ = await page.evaluate(() => window.__FR.info());
ok(afterZ.unlocked.indexOf('shengshi') >= 0, '斩大乘通关后圣岛使者线自动显现', afterZ.unlocked.slice(-4));
await run(`F.enterMap('shengshi');`);
await page.waitForTimeout(200);
const iSS = await page.evaluate(() => window.__FR.info());
ok(iSS.mapId === 'shengshi', '可进入圣岛使者线', iSS.mapId);

// ---- 5b·2) V10 收束图「苦灵岛·洗灵池」 ----
const MDJ = await page.evaluate(() => {
  const W = window, F = W.__FR;
  const m = W.MAPS.find(x => x.id === 'modajie') || {};
  const g = W.BREAKTHROUGH.find(x => x.lv === 260) || {};
  F.clearProgress(); F.setLevel(259); F.god(true); F.unlockAll();
  F.enterMap('modajie', 'easy');
  for (let k = 0; k < 20; k++) { F.skipStory(); F.tickFrames(2); }
  const boss = F.boss();
  F.killBoss();
  for (let k = 0; k < 40; k++) { F.skipStory(); F.tickFrames(3); }
  const info = F.info();
  return {
    id: m.id, name: m.name, type: m.type, unlock: m.unlock, next: m.next,
    bossName: (m.boss && m.boss.name) || null, startLevel: m.startLevel,
    gateStage: (g.story && g.story[0] && g.story[0].id) || null,
    lineCount: (W.MAP_STORIES['modajie'] || []).length + (W.MAP_STORIES['modajie_out'] || []).length,
    boss: boss, cleared: info.cleared.indexOf('modajie') >= 0, unlockedNext: info.unlocked.indexOf('lanpu') >= 0
  };
});
ok(MDJ.type === 'boss' && MDJ.startLevel === 245, '苦灵岛是 245 级剧情战', MDJ);
ok(MDJ.unlock === 'moyuan' && MDJ.next === 'lanpu', '苦灵岛串在魔源海与蓝瀑城之间（合体期 19 图链）', MDJ);
ok(/元魇始祖/.test(MDJ.bossName || ''), '对手是元魇始祖化身（苦灵岛守池者）', MDJ.bossName);
ok(MDJ.lineCount >= 10, '苦灵岛开场+收尾对白齐备', MDJ.lineCount);
ok(MDJ.gateStage === 'sanjie', '大乘关落在三劫（翻天台）', MDJ.gateStage);
ok(!!MDJ.boss, '苦灵岛首领能刷出来', MDJ.boss);
ok(MDJ.cleared, '苦灵岛能打通并记入已通关', { cleared: MDJ.cleared });
ok(MDJ.unlockedNext, '打通苦灵岛 → 蓝瀑城显现', { unlockedNext: MDJ.unlockedNext });

// ---- 5b·3) 天云十三族（韩立 1463 岁入雷鸣大陆，广寒令；无战斗的市井图） ----
const SSN = await page.evaluate(() => {
  const W = window, F = W.__FR;
  const m = W.MAPS.find(x => x.id === 'shisan') || {};
  const lines = (W.MAP_STORIES['shisan'] || []);
  F.clearProgress(); F.setLevel(150); F.god(true); F.unlockAll();
  F.enterMap('shisan');
  const state0 = F.info().state;
  for (let k = 0; k < 20; k++) { F.skipStory(); F.tickFrames(2); }
  return {
    type: m.type, name: m.name, pos: m.pos, unlock: m.unlock, next: m.next, boss: !!m.boss,
    lines: lines.length,
    speakers: [...new Set(lines.map(x => x[0]))],
    text: lines.map(x => x[1]).join(''),
    state0, cleared: F.info().cleared.indexOf('shisan') >= 0,
    nextOpen: F.info().unlocked.indexOf('mojin') >= 0
  };
});
ok(SSN.type === 'story' && !SSN.boss, '天云十三族是无战斗的市井图（原著这一段是买甲、遇人、得令）', SSN);
ok(SSN.name === '天云十三族' && SSN.pos === '灵界·雷鸣大陆 天云城' && SSN.unlock === 'huohu' && SSN.next === 'mojin',
  '天云十三族串在火瑚群岛与魔金山脉之间（雷鸣大陆）', SSN);
ok(SSN.lines >= 8, '天云城对白够一段（9 行）', SSN.lines);
ok(SSN.speakers.indexOf('摊主') >= 0, '天云城旧货摊主登场（卖破损天外魔甲）', SSN.speakers);
ok(/广寒令/.test(SSN.text), '在城里无意激发广寒令（进广寒界的由来）', SSN.text.slice(-40));
ok(SSN.state0 === 'dialog', '进场即播天云城对白', SSN.state0);
ok(SSN.cleared && SSN.nextOpen, '走完天云城 → 通关并开出魔金山脉', { cleared: SSN.cleared, nextOpen: SSN.nextOpen });

// ---- 5b·3·4) 群强之陨（V12C2423）+ 420 段成品池 ----
const QQ = await page.evaluate(() => {
  const W = window, F = W.__FR;
  const M = id => W.MAPS.find(m => m.id === id) || {};
  const get = id => (W.ALL_ITEMS || []).find(x => x.id === id) || null;
  F.clearProgress(); F.setLevel(329); F.god(true); F.unlockAll();
  F.enterMap('qunqiang');
  for (let k = 0; k < 24; k++) { F.skipStory(); F.tickFrames(2); if (F.info().state === 'levelup') F.insightAuto(); }
  const bag = F.bag();
  const text = (W.MAP_STORIES['qunqiang'] || []).map(x => x[1]).join('');
  // 420 段成品池
  F.enterMap('zhanxian');
  for (let k = 0; k < 12; k++) { F.skipStory(); F.tickFrames(2); if (F.info().state === 'levelup') F.insightAuto(); }
  const floor = F.lootFloor();
  const pool = [0, 1, 2, 3, 4].flatMap(r => F.dropPool(r).map(i => i.req));
  return {
    type: M('qunqiang').type, lv: M('qunqiang').startLevel,
    unlock: M('qunqiang').unlock, next: M('qunqiang').next, text,
    cleared: F.info().cleared.indexOf('qunqiang') >= 0,
    spoils: ['t_yuanhejiwu', 't_liangyiwuchen'].map(id => ({ id, n: bag[id] || 0, item: get(id) ? get(id).name : null })),
    zhihun: get('dan_zhihun') ? get('dan_zhihun').name : null,
    jingling: get('t_jinglinglian') ? get('t_jinglinglian').name : null,
    floor, poolMin: pool.length ? Math.min(...pool) : null, poolMax: pool.length ? Math.max(...pool) : null
  };
});
ok(QQ.type === 'story' && QQ.lv === 336 && QQ.unlock === 'jiujie' && QQ.next === 'xianshi',
  '群强之陨串在九劫现与献祭之间（V12C2423，2482 岁）', QQ);
ok(/仗已经打完了/.test(QQ.text) && /明尊/.test(QQ.text) && /九劫真焰/.test(QQ.text) && /元合五极山/.test(QQ.text),
  '群强之陨是「赶到时仗已打完」（原著韩立不在现场），写的是明尊/九劫真焰/元合五极山', QQ.text.slice(0, 24));
ok(QQ.spoils.every(s => s.n >= 1 && s.item), '群强之陨给出元合五极山与两仪微尘阵', QQ.spoils);
ok(QQ.cleared, '群强之陨能通关', { cleared: QQ.cleared });
ok(!!QQ.zhihun && !!QQ.jingling, '真魂丹与净灵莲已入库（斩仙 / 洗灵池出处）', { zhihun: QQ.zhihun, jingling: QQ.jingling });
ok(QQ.floor === 296, '斩仙段成品门槛 296（356 级 −60）', QQ.floor);
ok(QQ.poolMin === null || QQ.poolMin >= 260, '斩仙段成品池里没有 req<260 的东西', { min: QQ.poolMin, max: QQ.poolMax });

// ---- 5b·3·45) 献祭（V12C2424）+ 掌天瓶（V12C2425）：瓶入韩立之手的因果 ----
const XS = await page.evaluate(() => {
  const W = window, F = W.__FR;
  const M = id => W.MAPS.find(m => m.id === id) || {};
  const get = id => (W.ALL_ITEMS || []).find(x => x.id === id) || null;
  F.clearProgress(); F.setLevel(329); F.god(true); F.unlockAll();
  // ① 献祭：剧情图
  F.enterMap('xianshi');
  // 对白后新增一场「古镜余烬」脚本战：多跑几帧清掉金甲士残影再验结算。
  // 上限给 2400（命中即 break）：三只残影逐只刷出，329 级平砍要跑到约 1000 帧才清完，600 拍是贴边的（曾偶发红）。
  for (let k = 0; k < 2400; k++) {
    F.skipStory(); F.tickFrames(2);
    if (F.info().state === 'levelup') F.insightAuto();
    if (F.info().cleared.indexOf('xianshi') >= 0) break;
  }
  const xsText = (W.MAP_STORIES['xianshi'] || []).map(x => x[1]).join('');
  const xsCleared = F.info().cleared.indexOf('xianshi') >= 0;
  const zsOpen = F.info().unlocked.indexOf('zhenxian') >= 0;
  // ② 掌天瓶：战斗图
  F.clearProgress(); F.setLevel(419); F.god(true); F.unlockAll();
  F.enterMap('zhangtianping', 'easy');
  for (let k = 0; k < 24; k++) { F.skipStory(); F.tickFrames(2); if (F.info().state === 'levelup') F.insightAuto(); }
  const boss = F.boss();
  F.killBoss();
  for (let k = 0; k < 60; k++) { F.skipStory(); F.tickFrames(3); if (F.info().state === 'levelup') F.insightAuto(); }
  for (let k = 0; k < 12; k++) { F.skipStory(); F.tickFrames(2); if (F.info().state === 'levelup') F.insightAuto(); }
  const bag = F.bag();
  const intro = (W.MAP_STORIES['zhangtianping'] || []).map(x => x[1]).join('');
  const outro = (W.MAP_STORIES['zhangtianping_out'] || []).map(x => x[1]).join('');
  return {
    xs: { type: M('xianshi').type, lv: M('xianshi').startLevel, unlock: M('xianshi').unlock,
      next: M('xianshi').next, pos: M('xianshi').pos, text: xsText, cleared: xsCleared, nextOpen: zsOpen },
    ztp: { type: M('zhangtianping').type, lv: M('zhangtianping').startLevel, unlock: M('zhangtianping').unlock,
      next: M('zhangtianping').next,
      bossName: (M('zhangtianping').boss || {}).name, bossHp: (M('zhangtianping').boss || {}).hp,
      intro, outro },
    spoils: ['t_zhangtianping', 't_daotianping'].map(id => ({ id, n: bag[id] || 0, item: get(id) ? get(id).name : null,
      noDrop: get(id) ? !!get(id).noDrop : null })),
    boss
  };
});
ok(XS.xs.type === 'story' && XS.xs.lv === 342 && XS.xs.unlock === 'qunqiang' && XS.xs.next === 'zhangtianping',
  '献祭串在群强之陨与掌天瓶之间（V12C2424）', XS.xs);
ok(/献祭|风元大陆/.test(XS.xs.pos + XS.xs.text) === false || /祭坛/.test(XS.xs.text),
  '献祭是鸣煞之地的祭坛场景', XS.xs.pos);
ok(/青色古镜/.test(XS.xs.text) && /银色法盘/.test(XS.xs.text) && /噬金虫王|金虫/.test(XS.xs.text)
  && /玄天之宝的替代之物/.test(XS.xs.text),
  '献祭对白用原著实词：青色古镜/银色法盘/噬金虫王/玄天之宝的替代之物', XS.xs.text.slice(0, 24));
ok(/没有喊停/.test(XS.xs.text), '韩立知情不阻止（他事先安排了虫王去牵制马良）', '');
ok(XS.xs.cleared && XS.xs.nextOpen, '走完献祭 → 通关并开出掌天瓶', { c: XS.xs.cleared, o: XS.xs.nextOpen });
ok(XS.ztp.type === 'boss' && XS.ztp.lv === 348 && XS.ztp.unlock === 'xianshi' && XS.ztp.next === 'zhanxian',
  '掌天瓶串在献祭与斩仙之间（V12C2425）', XS.ztp);
ok(/掌天瓶/.test(XS.ztp.intro) && /盗天瓶/.test(XS.ztp.intro) && /瓶灵/.test(XS.ztp.intro)
  && /只是一个外壳/.test(XS.ztp.intro),
  '掌天瓶对白用原著实词：掌天瓶/盗天瓶/瓶灵/只是一个外壳', XS.ztp.intro.slice(-24));
ok(/原来它有名字/.test(XS.ztp.outro), '结尾点题：「掌天瓶」这个名字是这一战才有的', XS.ztp.outro.slice(0, 20));
ok(!!XS.boss, '掌天瓶首领能刷出来', XS.boss);
ok(XS.spoils.every(sp => sp.n >= 1 && sp.item && sp.noDrop), '掌天瓶与盗天瓶入库且不落随机池', XS.spoils);

// ---- 5b·3·5) 斩仙（V12C2426–C2429）：前传最后一战 ----
const ZX = await page.evaluate(() => {
  const W = window, F = W.__FR;
  const M = id => W.MAPS.find(m => m.id === id) || {};
  const get = id => (W.ALL_ITEMS || []).find(x => x.id === id) || null;
  F.clearProgress(); F.setLevel(419); F.god(true); F.unlockAll();
  F.enterMap('zhanxian', 'easy');
  for (let k = 0; k < 24; k++) { F.skipStory(); F.tickFrames(2); if (F.info().state === 'levelup') F.insightAuto(); }
  const boss = F.boss();
  F.killBoss();
  for (let k = 0; k < 60; k++) { F.skipStory(); F.tickFrames(3); if (F.info().state === 'levelup') F.insightAuto(); }
  for (let k = 0; k < 12; k++) { F.skipStory(); F.tickFrames(2); if (F.info().state === 'levelup') F.insightAuto(); }
  const bag = F.bag();
  const intro = (W.MAP_STORIES['zhanxian'] || []).map(x => x[1]).join('');
  const outro = (W.MAP_STORIES['zhanxian_out'] || []).map(x => x[1]).join('');
  return {
    type: M('zhanxian').type, arc: M('zhanxian').arc, lv: M('zhanxian').startLevel,
    unlock: M('zhanxian').unlock, next: M('zhanxian').next,
    bossName: (M('zhanxian').boss || {}).name, bossHp: (M('zhanxian').boss || {}).hp,
    diff: M('zhanxian').diff,
    intro, outro,
    cleared: F.info().cleared.indexOf('zhanxian') >= 0,
    nextOpen: F.info().unlocked.indexOf('huimoyuan') >= 0,
    spoils: ['t_wanlingxueyi', 't_moguang', 't_huoxuzi'].map(id => ({ id, n: bag[id] || 0, item: get(id) ? get(id).name : null, noDrop: get(id) ? !!get(id).noDrop : null })),
    sword: !!get('t_xuantianjian'),
    tianmoText: (W.MAP_STORIES['tianmo'] || []).map(x => x[1]).join('')
  };
});
ok(ZX.type === 'boss' && ZX.arc === 'L' && ZX.lv === 356, '斩仙是 356 级终局战（arc L，不进仙界篇）', ZX);
ok(ZX.unlock === 'zhangtianping' && ZX.next === 'diyi', '斩仙串在掌天瓶与青元宫·第一大乘之间（V12C2426–2429）', ZX);
ok(ZX.bossName === '马良·九元观真仙', '对手是九元观真仙马良', ZX.bossName);
ok(ZX.bossHp >= 300000 && ZX.diff >= 5, '斩仙是前传血量最高的 Boss（不低于飞升之劫）', { hp: ZX.bossHp, diff: ZX.diff });
ok(/万灵血玺|血龙/.test(ZX.intro) && /梵圣魔神/.test(ZX.intro) && /洞漩金光/.test(ZX.intro) && /墨绿细线/.test(ZX.intro),
  '斩仙对白用原著实词：万灵血玺/血龙、梵圣魔神、洞漩金光、墨绿细线', ZX.intro.slice(0, 26));
ok(/头颅滚落/.test(ZX.intro) && /元婴/.test(ZX.outro), '斩首与元婴被震碎都写进去了', '');
ok(/天魔契约/.test(ZX.outro) && /火须子/.test(ZX.outro) && /储物镯/.test(ZX.outro),
  '战后收尾按原著：储物镯、魔光天魔契约、火须子认主', ZX.outro.slice(0, 24));
ok(ZX.spoils.every(s => s.n >= 1 && s.item && s.noDrop), '三件战利品入库且不落随机池', ZX.spoils);
ok(ZX.sword, '玄天斩灵剑仍在册（斩首就靠它）', ZX.sword);
ok(ZX.cleared && ZX.nextOpen, '斩仙能打通并开出再回魔源', { cleared: ZX.cleared, nextOpen: ZX.nextOpen });
ok(/签。/.test(ZX.tianmoText) && !/不签。/.test(ZX.tianmoText), '天魔契约支线按原著改为「签了」（原来写成不签）', '');

// ---- 5b·4) V12 终局段：再回魔源 → 道果大会 → 人族之变 → 飞升之劫（波浪节奏）----
const END2 = await page.evaluate(() => {
  const W = window, F = W.__FR;
  const M = id => W.MAPS.find(m => m.id === id) || {};
  const it = (W.ALL_ITEMS || []).find(x => x.id === 'dan_guangling');
  const inPool = [0, 1, 2, 3, 4].some(r => W.Items.dropPool(r, { minReq: 0 }).some(x => x.id === 'dan_guangling'));
  F.clearProgress(); F.setLevel(419); F.god(true); F.unlockAll();

  // ① 再回魔源：剧情，瓶灵回归（无战斗，但是有对峙张力）
  F.enterMap('huimoyuan');
  const s1 = F.info().state;
  // 「魔源海·掠过」新增轻量拦截：清完脚本战才结算。
  for (let k = 0; k < 600; k++) {
    F.skipStory(); F.tickFrames(2);
    if (F.info().cleared.indexOf('huimoyuan') >= 0) break;
  }
  const c1 = F.info().cleared.indexOf('huimoyuan') >= 0;
  const o1 = F.info().unlocked.indexOf('daoguo') >= 0;
  const fruitAfterHui = F.bag().dan_guangling || 0;

  // ② 道果大会：真有战斗（V12C2440 天象尊者 / 道牌）
  F.enterMap('daoguo', 'easy');
  for (let k = 0; k < 30; k++) { F.skipStory(); F.tickFrames(2); }
  const boss = F.boss();
  F.killBoss();
  for (let k = 0; k < 40; k++) { F.skipStory(); F.tickFrames(3); }
  const c2 = F.info().cleared.indexOf('daoguo') >= 0;
  const o2 = F.info().unlocked.indexOf('renzu') >= 0;
  const bagMid = F.bag();

  // ③ 人族之变：剧情，龙族背着韩立议论
  F.enterMap('renzu');
  for (let k = 0; k < 30; k++) { F.skipStory(); F.tickFrames(2); }
  const renText = (W.MAP_STORIES['renzu'] || []).map(x => x[1]).join('');
  const renSpeakers = [...new Set((W.MAP_STORIES['renzu'] || []).map(x => x[0]))];

  return {
    hui: { type: M('huimoyuan').type, pos: M('huimoyuan').pos, unlock: M('huimoyuan').unlock, next: M('huimoyuan').next,
      lines: (W.MAP_STORIES['huimoyuan'] || []).length,
      text: (W.MAP_STORIES['huimoyuan'] || []).map(x => x[1]).join('') },
    dao: { type: M('daoguo').type, lv: M('daoguo').startLevel, unlock: M('daoguo').unlock, next: M('daoguo').next,
      bossName: (M('daoguo').boss && M('daoguo').boss.name) || null,
      lines: (W.MAP_STORIES['daoguo'] || []).length + (W.MAP_STORIES['daoguo_out'] || []).length,
      text: (W.MAP_STORIES['daoguo'] || []).map(x => x[1]).join('') },
    ren: { type: M('renzu').type, unlock: M('renzu').unlock, next: M('renzu').next,
      lines: (W.MAP_STORIES['renzu'] || []).length, speakers: renSpeakers },
    renText,
    wave: ['huimoyuan', 'daoguo', 'renzu', 'fsjie', 'xianjie'].map(id => M(id).type),
    item: it ? { id: it.id, name: it.name, req: it.req, rarity: it.rarity, unique: !!it.unique } : null,
    inPool, s1, c1, o1, c2, o2, boss,
    fruitAfterHui,
    fruitAfterDao: (bagMid.dan_guangling || 0),
    daopai: (bagMid.m_daopai || 0),
    fsjieOpen: F.info().unlocked.indexOf('fsjie') >= 0
  };
});
ok(END2.wave.join(',') === 'story,boss,story,boss,story',
  '终局段是波浪节奏（剧情→战斗→剧情→战斗→收尾），不是「4 张空白再塞战斗」', END2.wave);
ok(END2.hui.type === 'story' && /苦灵谷/.test(END2.hui.pos), '再回魔源是苦灵谷剧情图（V12C2434-2435）', END2.hui);
ok(END2.hui.unlock === 'diyi' && END2.hui.next === 'daoguo', '再回魔源接在青元宫·第一大乘之后、指向道果大会', END2.hui);
ok(/瓶灵|灵霄天柱/.test(END2.hui.text) && /元魇/.test(END2.hui.text) && /蟹道人/.test(END2.hui.text),
  '再回魔源写进了「灵霄天柱 / 瓶灵 / 元魇被蟹道人挡下」的原著实际内容', END2.hui.text.slice(-30));
ok(END2.dao.type === 'boss' && END2.dao.lv === 378 && END2.dao.unlock === 'huimoyuan' && END2.dao.next === 'renzu',
  '道果大会是 378 级剧情战，夹在再回魔源与人族之变之间（V12C2439-2440）', END2.dao);
ok(END2.dao.bossName === '天象尊者', '道果大会的对手是天象尊者（原著在位者）', END2.dao.bossName);
ok(END2.dao.lines >= 15 && /道牌/.test(END2.dao.text) && /化木为灵/.test(END2.dao.text),
  '道果大会有争夺过程（化木为灵 / 道牌），不是一句旁白带过', { n: END2.dao.lines });
ok(!!END2.boss, '道果大会首领真的能刷出来', END2.boss);
ok(END2.c2 && END2.o2, '打通道果大会 → 通关并开出人族之变', { c2: END2.c2, o2: END2.o2 });
ok(END2.fruitAfterHui === 0 && END2.fruitAfterDao >= 1, '道果在道果大会拿到（不在再回魔源）',
  { hui: END2.fruitAfterHui, dao: END2.fruitAfterDao });
ok(END2.daopai >= 1, '道果大会掉道牌（V12C2440）', END2.daopai);
ok(END2.ren.type === 'story' && END2.ren.unlock === 'daoguo' && END2.ren.next === 'fsjie',
  '人族之变接在道果大会之后、飞升之劫之前（V12C2441）', END2.ren);
ok(END2.ren.lines >= 14, '人族之变对白够一段', END2.ren.lines);
ok(/神识|神念/.test(END2.renText) && /闭关/.test(END2.renText) && /劫云/.test(END2.renText),
  '人族之变把「神念隐患 → 闭关 → 劫云」这条线走完', END2.renText.slice(0, 24));
ok(/不知此人自己|是否知道这隐患/.test(END2.renText) && END2.ren.speakers.indexOf('金长老') >= 0,
  '神念隐患由龙族在韩立走后议论（原著如此），不是当面点破', END2.ren.speakers);
ok(!/多谢前辈直言/.test(END2.renText), '删掉了「当面告知」的自造对白（原著韩立并不知情）', END2.renText.length);
ok(!!END2.item && END2.item.unique && END2.item.req === 420 && END2.item.rarity === 5,
  '广灵道果已入库（unique / req420 / 仙品）', END2.item);
ok(END2.inPool === false, '广灵道果不进随机池', END2.inPool);
ok(END2.s1 === 'dialog', '再回魔源进场即播对白', END2.s1);
ok(END2.c1 && END2.o1, '走完再回魔源 → 通关并开出道果大会', { c1: END2.c1, o1: END2.o1 });
ok(END2.fsjieOpen, '走完人族之变 → 开出飞升之劫', END2.fsjieOpen);

// ---- 5c) 灵界功法线（req 150→420）+ 天渊坊市 ----
const FX = await page.evaluate(() => {
  const W = window;
  const ids = ['baimai', 'jingzhe', 'fenglei3', 'nianjian', 'jingang2', 'wangqing', 'niling'];
  const skills = ids.map(id => { const s = W.SKILLS.find(x => x.id === id); return s ? { id, minLv: s.minLv, type: s.type } : null; });
  const items = ids.map(id => { const it = (W.ALL_ITEMS || []).find(x => x.id === 'sk_' + id); return it ? { id, req: it.req, teach: it.teach } : null; });
  return {
    skills, items,
    slots: [W.skillSlots(112), W.skillSlots(150), W.skillSlots(200), W.skillSlots(260), W.skillSlots(420)],
    caps: [W.realmSkillCap(112), W.realmSkillCap(150), W.realmSkillCap(420)],
    cats: (W.SHOP_CATS || []).map(c => c.id),
    tyShop: (W.MAPS.find(m => m.id === 'tianyuan') || {}).shop || [],
    hasTeng: ((W.MAPS.find(m => m.id === 'tianyuan') || {}).shop || []).indexOf('m_xuantianteng') >= 0
  };
});
ok(FX.skills.every(Boolean), '灵界七门功法已注册', FX.skills);
// AD 版：按原著阶段下放（化神后期 132 / 炼虚 150–180 / 合体 200–240）；逐门出处见 qa/skill-stage-spec.mjs
ok(FX.skills.map(s => s && s.minLv).join(',') === '132,132,132,180,240,220,200', '灵界七门功法按原著阶段落位（化神 132 → 合体 240）', FX.skills.map(s => s && s.minLv));
ok(FX.items.every(x => x && x.req && x.teach), '七门功法都有对应法诀道具', FX.items);
ok(FX.slots.join(',') === '5,6,7,7,8', '功法位随境界扩到 8（化神5→炼虚6→合体7→渡劫8）', FX.slots);
ok(FX.caps.join(',') === '7,8,10', '功法层数上限随境界放开（化神7→炼虚8→真仙10）', FX.caps);
ok(FX.cats.indexOf('skill') >= 0, '坊市有「功法」柜（此前 24 条法诀无页签可点）', FX.cats);
ok(FX.tyShop.length >= 5 && !FX.hasTeng, '天渊城上架灵界货（真灵鳞/血/丹药/符/丹方），但玄天仙藤不上架', FX.tyShop);

// 原著里两门高阶法诀都不是买来的：《百脉炼宝诀》出自金阙玉书外七十二页（灵地图），
// 《惊蛰十二变》出自天鹏族地渊试炼（天鹏圣地）。天渊城的「功法」柜因此是空的。
await run(`F.clearProgress();F.setLevel(150);F.setStones(200000);F.unlockAll();F.enterMap('tianyuan');`);
await page.waitForTimeout(300);
await run(`for(let i=0;i<30;i++){F.skipStory();}`);
await page.waitForTimeout(300);
const sh = await page.evaluate(() => ({ state: window.__FR.info().state, tabs: [...document.querySelectorAll('#shopCats button')].map(b => b.textContent) }));
ok(sh.state === 'shop', '天渊城进得去（摆摊状态）', sh.state);
ok(sh.tabs.indexOf('功法') >= 0, '坊市页签里有「功法」（虞阳城卖炼体法诀用得上）', sh.tabs);
await page.evaluate(() => { const b = [...document.querySelectorAll('#shopCats button')].find(x => x.textContent === '功法'); if (b) b.click(); });
await page.waitForTimeout(250);
const tySkill = await page.evaluate(() => ({
  rows: document.querySelectorAll('#shopList button[data-buy]').length,
  txt: document.querySelector('#shopList').textContent
}));
ok(tySkill.rows === 1 && /洞漩金光/.test(tySkill.txt) && !/百脉|惊蛰/.test(tySkill.txt),
  '天渊城功法柜只卖洞漩金光·法诀，不卖百脉/惊蛰（各有正途）', tySkill);

// 换一份干净存档：灵地·金阙玉书走完即得《百脉炼宝诀》（章节赠予的法诀当场化开）
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForTimeout(1200);
await run(`F.clearProgress();F.setLevel(150);F.unlockAll();F.god(true);F.enterMap('lingdi');`);
await page.waitForTimeout(300);
await run(`for(let i=0;i<30;i++){F.skipStory();}`);
await page.waitForTimeout(300);
const jinkui = await page.evaluate(() => {
  const F = window.__FR, i = F.info();
  return { cleared: i.cleared.indexOf('lingdi') >= 0, learned: !!(F.skillState().learned || {}).baimai,
    bag: (i.inventory || {}).sk_baimai || 0 };
});
ok(jinkui.cleared && jinkui.learned, '通关灵地·金阙玉书 → 《百脉炼宝诀》当场习得（金阙玉书外七十二页）', jinkui);

// 功法到手 + 腾龙丹 + 已过冥河 → 炼虚关齐备（不再是死锁）
await run(`F.clearMap('minghe');F.addItem('tenglong',1);F.setStones(20000);`);
ok(await page.evaluate(() => window.__FR.breakCan(150)) === true,
  '金阙玉书 → 百脉炼宝诀 → 炼虚关（腾龙丹 + 冥河）齐备，无死锁');

// 坊市里仍可买到的法诀（虞阳城·圣塔城下流通的《淬骨诀》抄本）走老路：买入入袋 → 洞府「学习」化开
await run(`F.setLevel(150);F.setStones(200000);F.unlockAll();F.enterMap('yuyang');`);
await page.waitForTimeout(400);
await page.evaluate(() => { const b=[...document.querySelectorAll('#shopCats button')].find(x=>x.textContent==='功法'); if(b)b.click(); });
await page.waitForTimeout(250);
const buy = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('#shopList button[data-buy]')].find(b => b.getAttribute('data-buy') === 'sk_cuigu');
  if (!btn) return { ok: false, rows: document.querySelectorAll('#shopList .shoprow').length };
  btn.click();
  const F = window.__FR;
  return { ok: true, learned: !!(F.skillState().learned || {}).cuigu, stones: F.info().stones,
    bag: (F.info().inventory || {}).sk_cuigu || 0 };
});
ok(buy.ok, '虞阳城「功法」柜里能点出《淬骨诀》（炼体士之城卖炼体法诀）', buy);
ok(buy.learned === false && buy.bag >= 1, '买法诀当时未自动习得（改入储物袋）', buy);
ok(buy.stones === 178000, '买法诀扣灵石（200000−22000）', buy.stones);

await run(`F.cave('tycave');F.caveTab('skill');`);
await page.waitForTimeout(200);
const learnUI = await page.evaluate(() => {
  const F = window.__FR;
  const btn = [...document.querySelectorAll('#caveBody button[data-learn]')].find(b => b.getAttribute('data-learn') === 'sk_cuigu');
  if (!btn) return { hasBtn: false, learned: !!(F.skillState().learned || {}).cuigu };
  btn.click();
  const stillUnlearned = !!([...document.querySelectorAll('#caveBody button[data-learn]')].find(b => b.getAttribute('data-learn') === 'sk_cuigu'));
  const invLeft = (F.info().inventory || {}).sk_cuigu || 0;
  return { hasBtn: true, learned: !!(F.skillState().learned || {}).cuigu, stillUnlearned, invLeft };
});
ok(learnUI.hasBtn, '洞府「功法」页有「学习」按钮（未习法诀·藏经）', learnUI);
ok(learnUI.learned === true, '洞府点「学习」→ 习得淬骨诀', learnUI);
ok(learnUI.invLeft === 0, '研习即化开手册：手中那本被用掉（袋中余 0）', learnUI);
ok(learnUI.stillUnlearned === false, '研习后不再出现「学习」按钮', learnUI);

// 弃去手册（未学习的）：从储物袋移除，不影响已习得
const discarded = await page.evaluate(() => {
  const F = window.__FR;
  F.addItem('sk_cuigu', 1);        // 再给一本（尚未研习）
  F.caveTab('skill');
  const btn = [...document.querySelectorAll('#caveBody button[data-discard]')].find(b => b.getAttribute('data-discard') === 'sk_cuigu');
  if (!btn) return { gone: false, learned: !!(F.skillState().learned || {}).cuigu };
  btn.click();
  const still = [...document.querySelectorAll('#caveBody button[data-discard],#caveBody button[data-learn]')].find(b => (b.getAttribute('data-discard')||b.getAttribute('data-learn')) === 'sk_cuigu');
  return { gone: !still, learned: !!(F.skillState().learned || {}).cuigu };
});
ok(discarded.gone, '「弃」后法诀手册移出储物袋', discarded);
ok(discarded.learned === true, '弃手册不影响已习得状态', discarded);

// ---- 5d) 掉落池按 arc 分段：灵界不掉人界低阶成品 ----
const L1 = await page.evaluate(() => {
  const F = window.__FR;
  const tally = (n, tier) => {
    const a = { mats: 0, items: 0, reqs: [], ids: [] };
    for (let i = 0; i < n; i++) {
      const d = F.simDrop(tier); if (!d) continue;
      if (d.mat) { a.mats++; continue; }
      a.items++; if (d.item) { a.ids.push(d.item); a.reqs.push(d.req); }
    }
    a.uniq = [...new Set(a.ids)];
    a.minReq = a.reqs.length ? Math.min(...a.reqs) : null;
    return a;
  };
  F.clearProgress(); F.setLevel(150); F.unlockAll(); F.god(true);
  F.enterMap('muzu');
  const era = F.lootEra(), floor = F.lootFloor();
  const small = tally(12, 0), boss = tally(12, 2);
  return {
    era, floor, small: { mats: small.mats, items: small.items }, boss,
    pools: [0, 1, 2, 3, 4].map(r => F.dropPool(r).map(i => i.req)),
    tenglong: [0, 1, 2, 3, 4].some(r => F.dropPool(r, 0).some(i => i.id === 'tenglong')),
    heti: [0, 1, 2, 3, 4].some(r => F.dropPool(r, 0).some(i => i.id === 'heti'))
  };
});
ok(L1.era === 'lingjie' && L1.floor === 72, '灵界图判定为 lingjie 且门槛 72（化神旧宝）', { era: L1.era, floor: L1.floor });
ok(L1.small.items === 0 && L1.small.mats > 0, '灵界小怪只掉灵物，不再掉人界成品', L1.small);
ok(L1.boss.items > 0 && L1.boss.minReq >= 72, '灵界首领只掉化神以上的旧宝', { minReq: L1.boss.minReq, uniq: L1.boss.uniq });
const flatReq = [].concat.apply([], L1.pools);
ok(flatReq.every(r => r >= 72), '灵界成品池里没有低于 72 的东西（精铁短剑/粗布道袍已排除）', flatReq.sort((a, b) => a - b).slice(0, 5));
ok(!L1.tenglong && !L1.heti, '腾龙丹/合体丹不进任何随机池（破境丹只走剧情）', { tenglong: L1.tenglong, heti: L1.heti });

const RB = await page.evaluate(() => {
  const F = window.__FR;
  F.clearProgress(); F.setLevel(66); F.unlockAll(); F.god(true);
  F.enterMap('yanwu');
  const era = F.lootEra(), floor = F.lootFloor();
  let items = 0;
  for (let i = 0; i < 12; i++) { const d = F.simDrop(0); if (d && !d.mat && d.item) items++; }
  return { era, floor, items };
});
ok(RB.era === 'renjie' && RB.floor === 0, '人界图仍是 renjie、门槛 0（旧行为不变）', RB);
ok(RB.items > 0, '人界小怪照常掉成品', RB.items);

// ---- 5e) 灵界成品 + 灵界洞府 ----
const GEAR = await page.evaluate(() => {
  const W = window, F = W.__FR;
  // 鲲鹏舍利是天鹏族给的机缘（V9C1423），不进随机池，单独在下面守
  const ids = ['w_wulongzha', 'w_xuejing', 't_wansen', 't_qingtian'];
  const rows = ids.map(id => {
    const it = (W.ALL_ITEMS || []).find(x => x.id === id);
    return it ? { id, name: it.name, req: it.req, rarity: it.rarity, slot: it.slot || null,
      droppable: !it.unique && !it.craftOnly && !it.noDrop && !it.teach } : null;
  });
  // 上下限：初入灵界不该出大乘器物，小灵天不该再出化神旧宝
  const pool = (mid, lv) => {
    F.clearProgress(); F.setLevel(lv); F.god(true); F.unlockAll(); F.enterMap(mid);
    return [0, 1, 2, 3, 4].flatMap(r => F.dropPool(r)).map(x => x.req);
  };
  const hei = pool('muzu', 150), xiao = pool('xiaoling', 260);
  return { rows, hei: { min: Math.min.apply(null, hei), max: Math.max.apply(null, hei) },
    xiao: { min: Math.min.apply(null, xiao), max: Math.max.apply(null, xiao) } };
});
ok(GEAR.rows.every(x => x && x.req >= 150 && x.rarity === 4 && x.droppable),
  '四件灵界成品已入库且可随机掉（五龙铡/血晶摩诃剑/万森法盘/擎天巨舟）', GEAR.rows);
ok(await page.evaluate(() => {
  const it = (window.ALL_ITEMS || []).find(x => x.id === 'dan_kunpeng');
  return !!it && !!it.noDrop && !(window.Items.dropPool(4, { minReq: 0, maxReq: 999 }).some(x => x.id === 'dan_kunpeng'));
}), '鲲鹏舍利只走天鹏族的机缘 reward，不进随机池（原著 V9C1423）');
ok(GEAR.hei.max <= 172, '初入灵界（木族）不会掉出高一个大境界的东西（池子上限 172）', GEAR.hei);
ok(GEAR.xiao.min >= 160, '小灵天之后不再掉化神旧宝（池子下限 160）', GEAR.xiao);

const CAVE = await page.evaluate(() => {
  const W = window, F = W.__FR;
  const c1 = W.CAVES.tycave, c2 = W.CAVES.xlcave;
  const br = W.BREAKTHROUGH.filter(x => x.lv >= 150).map(x => ({ lv: x.lv, cave: x.canonCave || null }));
  // 打通两族大乘 → 得洞府
  F.clearProgress(); F.setLevel(200); F.god(true); F.unlockAll();
  F.enterMap('liangzu'); F.finishMapNow();
  const got1 = F.info().caves.indexOf('tycave') >= 0;
  F.enterMap('xiaoling'); F.finishMapNow();
  const got2 = F.info().caves.indexOf('xlcave') >= 0;
  return {
    caves: [c1 && { id: c1.id, name: c1.name, pos: c1.pos, cap: c1.capLevel, crafts: c1.crafts.length },
      c2 && { id: c2.id, name: c2.name, pos: c2.pos, cap: c2.capLevel, crafts: c2.crafts.length }],
    br, got1, got2,
    mapCave: { liangzu: (W.MAPS.find(m => m.id === 'liangzu') || {}).cave, xiaoling: (W.MAPS.find(m => m.id === 'xiaoling') || {}).cave }
  };
});
ok(CAVE.caves.every(c => c && c.crafts >= 2), '两座灵界洞府已建（天渊城洞府 / 小灵天洞府）', CAVE.caves);
ok(CAVE.mapCave.liangzu === 'tycave' && CAVE.mapCave.xiaoling === 'xlcave', '洞府挂在对应剧情图上', CAVE.mapCave);
// lv200 合体关落在天渊城洞府（原著 1565 岁：走回天渊城，闭关半年，炼神术第一层成）
ok(CAVE.br.filter(x => x.lv <= 420).every(x => x.cave && ['tycave', 'yuangong', 'xlcave'].indexOf(x.cave) >= 0),
  '五道灵界关都指到了洞府（不再吃不到 +30%）', CAVE.br.filter(x => x.lv <= 420));
ok(CAVE.br.filter(x => x.lv > 420).every(x => !x.cave),
  '仙界关（460）不吃洞府 +30%：灵寰界没有原著洞府，韩立只是借住', CAVE.br.filter(x => x.lv > 420));
ok(CAVE.got1 && CAVE.got2, '打通两族大乘/小灵天即得洞府', { got1: CAVE.got1, got2: CAVE.got2 });

const BONUS = await page.evaluate(() => {
  const F = window.__FR;
  F.clearProgress(); F.setLevel(149); F.god(true);
  F.clearMap('minghe'); F.addItem('tenglong', 1); F.setStones(20000);
  const plain = F.breakRate(150).rate;      // 别处冲关
  F.cave('tycave');                          // 从天渊城洞府出关
  const inCave = F.breakRate(150).rate;
  return { plain, inCave };
});
ok(Math.abs(BONUS.plain - 0.5) < 0.001, '腾龙丹一枚：炼虚关基础把握五成', BONUS.plain);
ok(Math.abs(BONUS.inCave - 0.8) < 0.001, '在天渊城洞府冲关：把握 +30%（0.5→0.8）', BONUS.inCave);

// ---- 6) 洞府冲关入口 + 真实突破 ----
await run(`F.clearProgress();F.setLevel(149);F.god(true);F.clearMap('minghe');F.addItem('tenglong',1);F.setStones(20000);F.learn('baimai');`);
const st = await page.evaluate(() => window.__FR.startBreak(150));
ok(st && st.map === 'lianxu', '洞府「突破」入口反查到炼虚关（lianxu）', st);

await run(`F.clearProgress();F.setLevel(149);F.god(true);F.clearMap('minghe');F.addItem('tenglong',3);F.setStones(20000);F.learn('baimai');`);
const br = await page.evaluate(() => window.__FR.breakNow(150));
ok(br && br.cult === 150, 'breakNow(150) 成功推进到炼虚（cultivate=150）', br);

await run(`F.clearProgress();F.setLevel(199);F.god(true);F.clearMap('tianyuan');F.addItem('heti',1);F.addItem('m_zhenlingxue',2);F.setStones(35000);`);
const st2 = await page.evaluate(() => window.__FR.startBreak(200));
ok(st2 && st2.map === 'heti_guan', '洞府「突破」入口反查到合体关（heti_guan）', st2);

await run(`F.clearProgress();F.setLevel(199);F.god(true);F.clearMap('tianyuan');F.addItem('heti',3);F.addItem('m_zhenlingxue',2);F.setStones(35000);`);
const br2 = await page.evaluate(() => window.__FR.breakNow(200));
ok(br2 && br2.cult === 200, 'breakNow(200) 成功推进到合体（cultivate=200）', br2);

const HIGH = [
  { lv: 260, map: 'sanjie', lvBefore: 259, story: 'sanjie', mat: 'm_wuxingzhenguang', n: 1, xue: 3, stones: 65000 },
  { lv: 330, map: 'qiangzhe', lvBefore: 329, story: 'qiangzhe', mat: 'm_xuantianteng', n: 2, xue: 4, stones: 110000 },
  { lv: 420, map: 'renzu', lvBefore: 419, story: 'renzu', mat: 'm_xuantianteng', n: 3, xue: 5, stones: 190000 }
];
for (const h of HIGH) {
  await run(`F.toTitle();F.clearProgress();F.setLevel(${h.lvBefore});F.god(true);F.clearMap('${h.story}');F.addItem('${h.mat}',${h.n});F.addItem('m_zhenlingxue',${h.xue});F.setStones(${h.stones});`);
  const stH = await page.evaluate((lv) => window.__FR.startBreak(lv), h.lv);
  ok(stH && stH.map === h.map, `startBreak(${h.lv}) → ${h.map}`, stH);

  await run(`F.clearProgress();F.setLevel(${h.lvBefore});F.god(true);F.clearMap('${h.story}');F.addItem('${h.mat}',${h.n});F.addItem('m_zhenlingxue',${h.xue});F.setStones(${h.stones});`);
  const brH = await page.evaluate((lv) => window.__FR.breakNow(lv), h.lv);
  ok(brH && brH.cult === h.lv, `breakNow(${h.lv}) 推进到 ${h.lv}`, brH);
}

ok(errors.length === 0, '页面无 JS 报错', errors);

console.log('\n  结果:', pass + ' 通过 / ' + fail + ' 失败');
await browser.close(); server.close();
process.exit(fail ? 1 : 0);

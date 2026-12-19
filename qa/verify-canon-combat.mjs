// 战斗配置守原著（20261211Q 新增）
//
// 动机：171 张图的 Boss / 小怪 / 掉落 / 功法此前分散在五个地图文件与两张招式表里，
// 没有人从「原著这一阶段该有什么」的角度把它们放在一起看过。于是攒下三类偏差：
//   ① 功法越阶 —— 结丹期就能学灵界才有的洞漩金光、青蟠剑阵；
//   ② 招式族错配 —— 傀儡用飞剑与遁光、魔族矿场执事用虫海、血云血祭用御剑；
//   ③ 小怪错位 —— 百药园里站岗的是死士与尸傀，三派试剑台上混进魔修。
// 本闸门把这三类钉死，改回旧口径必红。
//
// 五组：
//   A 功法 minLv ≥ 原著首现卷的境界（表里逐条写卷章，改数值不查原著会红）
//   B 法诀物品（书）的门槛不得低于它教的功法（书能买、技能不能运是最绕的坑）
//   C 小怪：不重复、引用存在、人界九种基础怪不得跨到灵界/仙界
//   D Boss 族与身份一致（傀儡不御剑、血云不飞剑、鬼物不走魔修那套）
//   E 召群不跨境界（大乘 Boss 不能从地下唤出 9 血的恶狼）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import http from 'node:http'; import fs from 'node:fs';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url)); const root = dirname(here);
const PORT = 9161;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png' };
const server = http.createServer((rq, rs) => {
  let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
  rs.writeHead(200, { 'Content-Type': MIME[f.substring(f.lastIndexOf('.'))] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(rs);
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({ viewport: { width: 430, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${PORT}/index.html?test=1`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__FR);

let pass = 0, fail = 0;
const ok = (cond, name, detail) => {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail !== undefined ? '  → ' + JSON.stringify(detail) : '')); }
};

const D = await page.evaluate(() => {
  const E = window.ENEMY_TYPES || {};
  const skill = {}; for (const s of window.SKILLS || []) skill[s.id] = s.minLv;
  return {
    enemies: Object.keys(E).map(k => ({ id: k, name: E[k].name, hp: E[k].hp })),
    skills: (window.SKILLS || []).map(s => ({ id: s.id, name: s.name, minLv: s.minLv })),
    items: (window.ALL_ITEMS || []).filter(i => i.teach).map(i => ({ id: i.id, req: i.req || 1, teach: i.teach })),
    maps: (window.MAPS || []).map(m => ({ id: m.id, arc: m.arc || 'A', lv: m.startLevel, end: m.endLevel || 0, type: m.type,
      enemies: m.enemies || [], elites: m.elites || [], boss: m.boss || null, reward: (m.reward && m.reward.items) || [],
      outroBoss: m.outroBoss || null })),
    storyKeys: Object.keys(window.MAP_STORIES || {}),
    layers: (window.REALM_LAYERS || []).filter(r => r.skill).map(r => ({ lv: r.lv, skill: r.skill, name: r.name })),
    kinds: Object.keys(window.BOSS_KIT_KIND || {}),
    // 小怪手法表（js/arts.js 的 TRASH_ARTS）的键要在页面里取，Node 侧没有 window
    trashArts: Object.keys(window.TRASH_ARTS || {}),
    kindSkills: Object.fromEntries(Object.entries(window.BOSS_KIT_KIND || {}).map(([k, v]) => [k, (v.skills || []).map(s => s.n)])),
    kits: Object.keys(window.BOSS_KITS || {}).concat(Object.keys(window.BOSS_KIT_MORE || {})),
    // AA 版：功法文案（desc）导出 —— 文案有没有写错原著、有没有跟引擎拧着来
    skDesc: Object.fromEntries((window.SKILLS || []).map(s => [s.id, s.desc || ''])),
    // Z 版：Boss 招式表逐条导出（招名 + fx），供「原著功法不缺 + fx 拼写不漏」两处静态检查
    kitSkills: Object.fromEntries([['BOSS_KITS', window.BOSS_KITS], ['BOSS_KIT_MORE', window.BOSS_KIT_MORE]]
      .map(([tag, obj]) => [tag, Object.fromEntries(Object.entries(obj || {}).map(([n, k]) => [n, (k.skills || []).map(s => [s.n, s.fx])]))])),
  };
});

// ---------- A 功法不越阶 ----------
console.log('\n【A · 功法 minLv 不早于原著首现卷】');
// 每条都是「原著首现 → 该卷境界 → 游戏下限」。下限取该原著境界在游戏里的起始等级
//（炼气1 筑基36 结丹56 元婴82 化神112 炼虚150 合体200 大乘260 渡劫330 真仙420 金仙460 太乙520 大罗580 道祖640）；
// 逐门 77 条的完整阶段表见 qa/skill-stage-spec.mjs（verify-skill-stage 守全表）。
const FLOOR = [
  ['mingwang', 82, 'V6C914《入密窟》元婴期才得明王诀'],
  ['jifeng', 76, 'V5C605《血影遁》时韩立尚在结丹后期（结婴在 V5C637），外星海兽皮书到手即入册；改修需明王诀+风雷翅另见 V7C1195（H 组锁 desc）'],
  ['sanyan', 82, 'V6C861《重返落云》元婴后期才炼成三焰扇'],
  ['cuigu', 110, 'V7C1255–1256《力压二妖》夺自金蛟王储物袋，时元婴后期（V7C1257 才进阶化神）'],
  ['tongbao', 150, 'V9C1737《戎族》梵圣金身的神通，炼虚之后'],
  ['fansheng', 112, 'V8C1351《百脉炼宝诀》灵界佛魔同源，化神期所得'],
  ['jzhen', 150, 'V10C1755《念剑诀》：韩立时在炼虚期，「以他现在的修为，早就可以修炼…青蟠剑阵」——不是合体才能布'],
  // 灵界七门（AD 版按原著阶段下放，见 qa/skill-stage-spec.mjs）
  ['baimai', 112, 'V8C1351《百脉炼宝诀》化神期所得'],
  ['jingzhe', 112, 'V9C1425《惊蛰十二变》化神后期所得'],
  ['fenglei3', 112, 'V9C1392《三炼风雷翅》化神后期所得'],
  ['jilei', 112, 'V9C1473《祭雷之术》化神后期所得'],
  ['chunli', 112, 'V9C1526《春黎剑阵》化神中后期可运用'],
  ['nianjian', 150, 'V10C1755《念剑诀》悟于炼虚后期'],
  ['lianshen', 150, 'V9C1740《炼神术》炼虚期所得'],
  ['jingang2', 200, 'V10C1861 金罡灭魔神雷：合体后期之后才谈得上准备'],
  ['wangqing', 200, 'V10C1970《忘情诀》合体期所得'],
  ['niling', 200, 'V10C1824《逆灵真阴大法》合体期所得'],
  // Y 版补遗：原著有、此前漏做的 23 门（人界 4 / 灵界 6 / 仙界 13）
  ['tianyan', 7, 'V1C67 长春功五法之一，七玄门入门即学'],
  ['hutijian', 42, 'V3C216–217 青元剑诀中三层神通，筑基期默记练成'],
  ['yinmo', 82, 'V4C573 玄阴经秘术，元婴期才炼'],
  ['xuanmu', 82, 'V5C657/671 辛如音玉简，元婴期所得'],
  ['jingang', 82, 'V7C1196 灵界凡人炼体，元婴后期飞升灵界后所学'],
  ['wandu', 200, 'V10C1840 万毒混元身，合体期所得'],
  ['wuzang', 260, 'V11C2334 五藏锻元功，大乘期'],
  ['xiaobeidou', 420, 'X1C38 小北斗星元功，真仙期'],
  ['dazhoutian', 420, 'X2C295 大周天星元功，真仙期上半部石板'],
  ['xuanming', 460, 'X2C466 玄煞暝灵功，金仙期'],
  ['yuhua', 520, 'X3C856 羽化飞升功，太乙期'],
  ['dalijingang', 520, 'X3C876 大力金刚诀，太乙期'],
  ['shennianqiu', 460, 'X3C580 神念囚笼（炼神术第四层神通），金仙期'],
  ['tongtian', 520, 'X4C1068 通天剑阵，太乙期'],
  ['buxiu', 520, 'X4C1148 不朽金云（真言门第一防护神通），太乙期'],
  ['zhuanling', 520, 'X4C1158 真言转灵法，太乙期'],
  ['wulei', 520, 'X4C1123 五雷正法真经，太乙期'],
  ['dutian', 520, 'X4C1191 都天神雷，太乙期（大罗自 X4C1194 起）'],
  ['mieshi', 520, 'X4C1150 灭时神光，太乙期'],
  ['wujiemie', 580, 'X5C1331 大五行灭绝拳，大罗期（道祖自 X5C1382 道天大劫起）'],
  // 人界 / 仙界按原著阶段回收的几门（AD 版）
  ['huanxing', 56, 'V4C534 结丹中期闭关修习换形诀'],
  ['leishen', 56, 'V4C424 结丹期青竹蜂云剑上已控着辟邪神雷'],
  ['xueying', 56, 'V5C605 兽皮书与疾风九变同得，结丹期带修'],
  ['dawuxing', 460, 'X3C642《大五行幻世诀》金仙期所得'],
  ['zhenyan', 420, 'X2C197《真言化轮经》真仙期所得'],
  ['tiansha', 520, 'X3C890《天煞镇狱功》太乙期所得'],
  ['niandan', 420, 'X1C32《逆丹诀》真仙期所得'],
  ['nuoyi', 420, 'X1C51《小挪移空间术》真仙期所得'],
];
const getMin = id => (D.skills.find(s => s.id === id) || {}).minLv;
for (const [id, floor, note] of FLOOR) {
  const v = getMin(id);
  ok(v !== undefined && v >= floor, `${id} minLv ≥ ${floor}（${note}）`, v);
}
// 反例哨兵：这几门本来就该在人界低阶（别为了对齐把整表抬平）
ok(getMin('changchun') === 1 && getMin('sword') === 1 && getMin('fire') === 5,
  '炼气期根基三门仍从 lv1~5 起（不是整体抬平）', [getMin('changchun'), getMin('sword'), getMin('fire')]);
// Y 版补遗：23 门原著功法入库且每门都有对应法诀书
const Y_NEW = ['tianyan', 'hutijian', 'yinmo', 'xuanmu', 'jingang', 'jilei', 'chunli', 'lianshen', 'wandu', 'wuzang',
  'xiaobeidou', 'dazhoutian', 'xuanming', 'yuhua', 'dalijingang', 'shennianqiu', 'tongtian', 'buxiu', 'zhuanling', 'wulei', 'dutian', 'mieshi', 'wujiemie'];
ok(Y_NEW.every(id => getMin(id) !== undefined), 'Y 版补遗 23 门原著功法已入库', Y_NEW.filter(id => getMin(id) === undefined));
{
  const yBooks = D.items.filter(i => i.teach && Y_NEW.indexOf(i.teach) >= 0);
  ok(yBooks.length === Y_NEW.length && yBooks.every(i => i.req === getMin(i.teach)),
    'Y 版补遗每门功法都有法诀书且书门槛与功法同阶', { got: yBooks.length, want: Y_NEW.length });
}
// 境界升级不得「送」一门本境界还没到的功法：REALM_LAYERS.skill 的 minLv 必须 ≤ 该层 lv
const earlyGift = D.layers.filter(r => getMin(r.skill) !== undefined && getMin(r.skill) > r.lv);
ok(earlyGift.length === 0, '境界升级授予的功法都已到 minLv（不越过原著阶段送法）',
  earlyGift.map(r => `${r.lv}${r.name}→${r.skill}(${getMin(r.skill)})`));

// ---------- B 书与功法同门槛 ----------
console.log('\n【B · 法诀物品门槛不得低于功法】');
const bookEarly = D.items.filter(i => getMin(i.teach) !== undefined && i.req < getMin(i.teach));
ok(bookEarly.length === 0, '法诀物品的 req 不低于它教的功法的 minLv（书能买、技能不能运是坑）',
  bookEarly.map(i => `${i.id}(${i.req})<${i.teach}(${getMin(i.teach)})`));
const bookLate = D.items.filter(i => getMin(i.teach) !== undefined && i.req > getMin(i.teach));
ok(bookLate.length === 0, '法诀物品的门槛与功法一致（不出现「书要 200、技能 150」的错位）',
  bookLate.map(i => `${i.id}(${i.req})>${i.teach}(${getMin(i.teach)})`));
// 书从哪张图给：通关那张图的等级（有 endLevel 取 end，否则 startLevel）不得低于该功法的 minLv ——
// 否则「图都打完了、书也到手了，功法却因境界不到运不起来」（AD 版查出 6 处：lingdi/tianpeng/lingyan/tiangui/qingyuangong/suidian）
{
  const bookByMap = [];
  for (const m of D.maps) {
    for (const it of ((m.reward && m.reward.items) || [])) {
      const bk = D.items.find(x => x.id === it && x.teach);
      if (!bk) continue;
      const sk = D.skills.find(s => s.id === bk.teach);
      if (!sk) continue;
      const giveLv = m.end || m.lv || 1;
      if (sk.minLv > giveLv) bookByMap.push(`${m.id}(lv${giveLv})→${bk.teach}(${sk.minLv})`);
    }
  }
  ok(bookByMap.length === 0, '发法诀书的图（通关等级）不得低于该功法的 minLv（书到手即运得起来）', bookByMap);
}

// ---------- C 小怪 ----------
console.log('\n【C · 小怪不重复、不跨境界】');
const dupEnemy = [];
for (const m of D.maps) {
  const seen = {};
  for (const t of m.enemies) { if (seen[t]) dupEnemy.push(m.id + ':' + t); seen[t] = 1; }
}
ok(dupEnemy.length === 0, '同一张图的小怪列表没有重复项（重复会静默改变刷怪比例）', dupEnemy);
const eSet = new Set(D.enemies.map(e => e.id));
const miss = [];
for (const m of D.maps) for (const t of m.enemies) if (!eSet.has(t)) miss.push(m.id + ':' + t);
ok(miss.length === 0, '小怪引用的 id 都真实存在', miss);
// 人界基础九种（七玄门/越国那批）不该出现在灵界与仙界
const HUMAN_BASE = ['wolf', 'snake', 'bat', 'boar', 'bandit', 'assassin', 'ghoul', 'disciple', 'shigui'];
const LATE_ARCS = ['I', 'J', 'K', 'L', 'M'];
const cross = [];
for (const m of D.maps) {
  if (LATE_ARCS.indexOf(m.arc) < 0) continue;
  for (const t of m.enemies) if (HUMAN_BASE.indexOf(t) >= 0) cross.push(m.id + '@' + m.arc + ':' + t);
}
ok(cross.length === 0, '灵界/仙界地图不刷人界基础怪（后山恶狼/马贼不会走到天渊城）', cross.slice(0, 8));
// 每种小怪都要有一门「贴身怎么打」的手法（js/arts.js 的 TRASH_ARTS）：
// 没有手法的怪只会撞人，画面上没有招——新增怪种最容易漏这一步。
const artSet = new Set(D.trashArts);
const noArt = D.enemies.filter(e => !artSet.has(e.id)).map(e => e.id);
ok(noArt.length === 0, '每种小怪都登记了攻击手法（不会只剩碰撞伤害）', noArt);

// ---------- D Boss 族与身份 ----------
console.log('\n【D · Boss 招式族与身份一致】');
const LEGAL = ['mo', 'beast', 'swarm', 'blood', 'puppet', 'ghost'];
const bosses = D.maps.filter(m => m.boss);
const badKind = bosses.filter(m => LEGAL.indexOf(m.boss.kind) < 0);
ok(badKind.length === 0, 'Boss 族只用六种（mo / beast / swarm / blood / puppet / ghost）',
  badKind.map(m => m.id + ':' + m.boss.kind));
// 招式表真源在 bgiskit + arts 两处：先按名找专属表，找不到才按族走通用表。
// 所以「Boss 用了原著没有的功法」只在两处可能出错：专属表写错，或走通用表时族选错。
// 下面三组分别钉：覆盖（不许有哑巴）→ 身份与族 → 傀儡/血云/鬼类的招名不得沾剑与遁。
const named = new Set(D.kits);
const bossKit = await page.evaluate(() => {
  const out = {};
  for (const m of window.MAPS || []) {
    if (!m.boss) continue;
    const n = m.boss.name;
    const k = (window.BOSS_KITS || {})[n] || (window.BOSS_KIT_MORE || {})[n]
      || (window.BOSS_KIT_KIND || {})[m.boss.kind] || null;
    out[m.id] = { name: n, kind: m.boss.kind, skills: k ? (k.skills || []).map(s => s.n) : [], named: !!((window.BOSS_KITS || {})[n] || (window.BOSS_KIT_MORE || {})[n]) };
  }
  return out;
});
const rows = Object.values(bossKit);
const mute = rows.filter(r => !r.skills.length);
ok(mute.length === 0, '每个 Boss 都解析得出招式表（没有哑巴关底）', mute.map(r => r.name));
const thin = rows.filter(r => r.skills.length > 0 && r.skills.length < 2);
ok(thin.length === 0, '每张招式表至少 2 招（一招到底的 Boss 打不出原著那种来回）', thin.map(r => r.name));

// 身份与族：只看没有专属表的那一只（有专属表的，族名已经无所谓，招式是手写的）
const generic = rows.filter(r => !r.named);
function wantKind(name) {
  const t = /·/.test(name) ? name.split('·').pop() : name;
  if (/傀儡|傀/.test(t)) return ['puppet'];
  if (/鬼王|骨皇|天鬼|鬼灵子|鬼木|阴魂|鬼将/.test(t)) return ['ghost'];
  if (/血云|血祭/.test(t)) return ['blood'];
  if (/兽|猿|蟒|蛟|蛛|蟾|虫|犼|鲤|鹏/.test(t)) return ['beast'];
  if (/执事|长老|修士|真人|上人|老祖|散修|弟子|魔|圣祖|尊者|夫人|王|将|僧|子/.test(t)) return ['mo', 'blood'];
  return null;
}
const badIdentity = generic.filter(r => {
  const want = wantKind(r.name);
  return want && want.indexOf(r.kind) < 0;
});
ok(badIdentity.length === 0, '走通用表的 Boss：族与身份对得上（傀儡不御剑、鬼王不走魔修、执事不下虫海）',
  badIdentity.map(r => r.name + '=' + r.kind + ' 应为 ' + wantKind(r.name).join('/')));

// 傀儡 / 血云 / 鬼道这三类，原著里都不出飞剑、不踩遁光 —— 招名沾「剑」「遁」就是穿帮
const KITRULE = [
  [/傀儡|傀/, /剑|遁/, '傀儡不御剑、不遁光（原著只动禁制/灵光/机关）'],
  [/血云|血祭/, /剑|遁/, '血祭大阵不飞剑、不遁光（血柱、血雾、吸元）'],
  [/鬼王|骨皇|天鬼|鬼灵子|鬼木/, /飞剑|遁光|剑/, '鬼物不出飞剑（阴气、鬼爪、召魂）'],
];
for (const [who, forbid, label] of KITRULE) {
  const hit = rows.filter(r => who.test(r.name) && r.skills.some(n => forbid.test(n)));
  ok(hit.length === 0, label, hit.map(r => r.name + '：' + r.skills.join('/')));
}

// 新增的两族必须真有分支，不许「登记了族却没招式」
ok(D.kinds.indexOf('puppet') >= 0 && (D.kindSkills.puppet || []).length >= 3,
  '傀儡族有 ≥3 招（否则静默退回旧四系）', D.kindSkills.puppet);
ok(D.kinds.indexOf('ghost') >= 0 && (D.kindSkills.ghost || []).length >= 3,
  '鬼道族有 ≥3 招', D.kindSkills.ghost);
// 收场追袭 Boss（m.outroBoss）：对白演到一半接的那场真打（如燕家堡·王蝉血云追袭）——
// 配置要完整：BOSS 有专属招式表（不落回通用族），后段收场台词 key 真实存在。
const obMaps = D.maps.filter(m => m.outroBoss);
const obBad = [];
for (const m of obMaps) {
  const ob = m.outroBoss;
  if (!ob.boss || !ob.boss.name) obBad.push(m.id + ':缺 boss');
  else if (D.kits.indexOf(ob.boss.name) < 0) obBad.push(m.id + ':专属招式表缺 ' + ob.boss.name);
  if (!ob.outro || D.storyKeys.indexOf(ob.outro) < 0) obBad.push(m.id + ':缺后段收场 ' + ob.outro);
}
ok(obMaps.length >= 1 && obBad.length === 0, '收场追袭 Boss（outroBoss）齐备：专属招式表 + 后段收场台词', obBad);

// ---------- F 精英与通关奖励不越位 ----------
console.log('\n【F · 精英不张冠李戴、通关奖励不越阶】');
// 精英名与同图 Boss 同名 → 图鉴与招式表会撞在一起（shiku 曾有「魔道执事」双重身份）
const eliteDup = [];
for (const m of D.maps) {
  const seen = {};
  for (const e of m.elites) { if (seen[e]) eliteDup.push(m.id + ':' + e + '（同图重复）'); seen[e] = 1; }
  if (m.boss && m.elites.indexOf(m.boss.name) >= 0) eliteDup.push(m.id + ':' + m.boss.name + '（精英=关底）');
}
ok(eliteDup.length === 0, '同图精英不重名，也不与关底同名', eliteDup);

// 炼气期的图（门槛 < 36 筑基）不许发筑基期以上的法诀书 ——
// 血色禁地（lv28）曾顺手发《青元剑诀》（req 36）：炼气弟子在禁地里捡到筑基功法，
// 而原著那张金页是筑基成功、拜李化元为师之后在藏书室挑的（ch239–240），
// 本作把它放在 zhuji（地火之屋 35→36 通关）。灵界/仙界的图另有一套门槛，不在此列。
const itemReq = {};
for (const i of D.items) itemReq[i.id] = { req: i.req, teach: i.teach };
const qiBook = [];
for (const m of D.maps) {
  // 破境图的等级取「打完落地之后」的 endLevel —— 地火之屋打完就是筑基（36），发的正是金页
  const top = Math.max(m.end || 0, m.lv || 0);
  if (top >= 36) continue;
  for (const id of m.reward) {
    const it = itemReq[id];
    if (it && it.teach && it.req >= 36) qiBook.push(`${m.id}(lv${top})→${id}(req ${it.req})`);
  }
}
ok(qiBook.length === 0, '炼气期的图不发筑基期以上的法诀书（不在该阶段拿到不该有的功法）', qiBook);
// 人界图（arc 不在灵界 I–M）发法诀书：书门槛不得高于该图到达的境界 ——
// 拿到手就该学得动。灵界/仙界诸图开局同标 lv132（初入灵界）/ lv420（仙界），高阶功法按卷次保门槛，不在此列。
const LATE_ARC = ['I', 'J', 'K', 'L', 'M'];
const humanBook = [];
for (const m of D.maps) {
  if (LATE_ARC.indexOf(m.arc) >= 0) continue;
  const top = Math.max(m.end || 0, m.lv || 0);
  for (const id of m.reward) {
    const it = itemReq[id];
    if (it && it.teach && it.req > top) humanBook.push(m.id + '(lv' + top + ')→' + id + '(req ' + it.req + ')');
  }
}
ok(humanBook.length === 0, '人界图发的法诀书，门槛不高于该图到达境界（到手即学得动，不压箱底）', humanBook);

// X 版：黑煞教一脉五门（原著 V3C326 血灵钻 / V3C330 煞妖诀·血炼神光·黑煞修罗功·煞丹术）是越国段的筑基魔功 ——
// 原著原话「筑基期就是他们功法的最高层次」。这批书曾整批压在星宫之战（lv104）才发，越国段整段学不到；
// 钉住：书回越国京城 heisha（lv38），门槛 ≤ 38，不再拖到元婴后期。
const hei = D.maps.find(m => m.id === 'heisha');
const heiRw = (hei && hei.reward) || [];
const heiIds = ['sk_shayao', 'sk_xueling', 'sk_xuelian', 'sk_heisha', 'sk_shadan'];
ok(heiIds.every(id => heiRw.indexOf(id) >= 0), '黑煞教一脉五本法诀书发在越国京城 heisha（V3C326/330，不再压到星宫之战）',
  heiIds.filter(id => heiRw.indexOf(id) < 0));
const heiEarly = ['shayao', 'xueling', 'xuelian', 'heisha', 'shadan'].filter(id => !(getMin(id) <= 38));
ok(heiEarly.length === 0, '黑煞教一脉五门 minLv ≤ 38（原著：筑基期功法，最高只到筑基）', heiEarly.map(id => id + '=' + getMin(id)));

// ---------- G Boss 原著功法（Z 版） ----------
console.log('\n【G · Boss 原著功法不漏、同场强敌不走通用表】');
// 口径：原著明写「谁修什么功法 / 用什么招」的 Boss，专属表里必须找得到那一招；
//       同场强敌/追兵若原著写了功法，也要立专属表（不再走同族通用的「飞剑攒射+遁光」）。
const KA = D.kitSkills.BOSS_KITS || {}, KM = D.kitSkills.BOSS_KIT_MORE || {};
function kitOf(name) {
  if (KA[name]) return KA[name];
  if (KM[name]) return KM[name];
  for (const k in KM) if (name.indexOf(k) === 0 || k.indexOf(name) === 0) return KM[k];
  for (const k in KA) if (name.indexOf(k) === 0 || k.indexOf(name) === 0) return KA[k];
  return [];
}
// [Boss 名（按图里写的那个）, 招式名里必须出现的字样, 原著出处]
const BOSS_CANON = [
  ['墨大夫·墨居仁', '魔银手', 'V1C47 墨大夫成名绝技魔银手（V1C49 刀枪不入、锁拿兵刃）'],
  ['鬼灵门少主·王蝉', '血灵大法', 'V3C261 鬼灵门血灵大法'],
  ['越皇', '血炼神光', 'V3C330 越皇修炼的则是血炼神光'],
  ['玄骨上人', '玄魂阴火', 'V4C491–492 玄骨玄魂阴火'],
  ['玄骨上人', '修罗圣火', 'V4C491–492 三火合一修罗圣火'],
  ['六道传人', '六极真魔功', 'V4C572–573 乱星海第一魔功六极真魔功'],
  ['阴罗宗大长老·乾老魔', '五子魔', 'V6C1000/1016 乾老魔五子魔（白影灰气、附体不死）'],
  ['蛮胡子', '托天魔掌', 'V4C457/475 蛮胡子托天魔功（同场强敌专属表）'],
  ['九级裂风兽·风希', '裂风爪', 'V4C542–547 裂风兽风希（同场强敌专属表）'],
  ['九级裂风兽·风希', '碧焰酒', 'V4C543/546 碧焰酒混沌魔气'],
  ['古魔·分魂甲', '魔气贯体', 'V6C838–858 古魔分魂同古魔主魂魔气'],
  ['冰凤', '撕空', 'V6C1097 冰凤一族天生撕破空间'],
];
const missCanon = BOSS_CANON.filter(([who, key]) => !kitOf(who).some(([sn]) => sn.indexOf(key) >= 0));
ok(missCanon.length === 0, 'Boss 原著功法在专属招式表里找得到（逐条对过原著卷章）',
  missCanon.map(x => x[0] + ' 缺「' + x[1] + '」'));
// 同场强敌要真的有专属表（不是靠前缀蹭到别人的表，也不是落回通用族）
const namedCo = ['蛮胡子', '九级裂风兽·风希', '古魔·分魂甲', '古魔·分魂乙'];
const noOwn = namedCo.filter(n => !KA[n] && !KA[Object.keys(KA).find(k => n.indexOf(k) === 0)]);
ok(noOwn.length === 0, '同场强敌（蛮胡子/风希/古魔分魂）各自取到专属表', noOwn);
// 招式的 fx 拼错会静默不出招：所有表的 fx 必须在引擎 castBossSkill 的分支清单内
const FX_KNOWN = ['fan', 'ring', 'beam', 'rain', 'mist', 'pillar', 'sweep', 'spike', 'dash', 'blink', 'summon', 'trap', 'chill', 'pull', 'nova', 'heal', 'palm'];
const badFx = [];
for (const tag of ['BOSS_KITS', 'BOSS_KIT_MORE']) {
  for (const [n, arr] of Object.entries(D.kitSkills[tag] || {})) for (const [sn, fx] of arr) if (FX_KNOWN.indexOf(fx) < 0) badFx.push(n + ':' + sn + '=' + fx);
}
ok(badFx.length === 0, 'Boss 招式 fx 全部在引擎分支清单内（含 Z 版新增巨掌 palm）', badFx);
const newFxUsed = BOSS_CANON.some(([who, key]) => kitOf(who).some(([sn, fx]) => sn.indexOf(key) >= 0 && fx === 'palm'));
ok(newFxUsed, '魔银手 / 托天魔掌走新增的巨掌招式（palm），不是复用旧弹幕');

// ---------- H 功法文案与原著/引擎逐句对齐（AA 版） ----------
console.log('\n【H · 文案不写错原著，也不与引擎拧着来】');
const SKD = D.skDesc || {};
const has = (id, re) => re.test(SKD[id] || '');
const not = (id, re) => !re.test(SKD[id] || '');
const CITE = id => /[VX]\d+C\d+/.test(SKD[id] || '');
// 1) 惊蛰十二变：原著是天鹏族红云融汇真灵变化所创的十二种真灵形态（X9C1425），不是「遁法」
ok(has('jingzhe', /真灵/) && has('jingzhe', /十二/) && not('jingzhe', /遁法/) && has('jingzhe', /V9C1425/),
  '惊蛰十二变写的是十二种真灵变化（V9C1425），不是「灵界顶层的遁法」', SKD.jingzhe);
// 2) 真言转灵法：原著「以神魂之力为媒介，用一种法则之力模拟另一种法则之力」（X4C1158）
ok(has('zhuanling', /法则/) && has('zhuanling', /神魂/) && not('zhuanling', /天地灵气/),
  '真言转灵法写的是以神魂为媒、法则模拟法则（X4C1158），不是「把天地灵气一转」', SKD.zhuanling);
// 3) 不朽金云：真言门诸多神通中防护第一、万邪不侵诸法不破，须时间功法够深（X4C1148）
ok(has('buxiu', /防护第一/) && has('buxiu', /万邪不侵/) && has('buxiu', /诸法不破/),
  '不朽金云写的是真言门防护第一、万邪不侵诸法不破（X4C1148）', SKD.buxiu);
// 4) 五雷正法真经：黑天魔祖所赠，「这一界的诸天雷法总纲，蕴含无上雷道法则」（X4C1123）
ok(has('wulei', /诸天雷法/) && has('wulei', /总纲/) && has('wulei', /黑天魔祖/),
  '五雷正法真经写明黑天魔祖所赠、诸天雷法总纲蕴含无上雷道法则（X4C1123）', SKD.wulei);
// 5) 都天神雷：青竹蜂云剑重炼后剑内雷电进化为三十六天雷中的都天神雷，破坏力最强（X4C1191）
ok(has('dutian', /三十六天雷/) && has('dutian', /青竹蜂云剑/) && has('dutian', /破坏力最强/),
  '都天神雷写明是三十六天雷之一、青竹蜂云剑雷电进化而成（X4C1191）', SKD.dutian);
// 6) 金罡灭魔神雷：对付域外天魔的利器，合体后期之后才谈得上准备（X10C1861）
ok(has('jingang2', /域外天魔/) && has('jingang2', /V10C1861/),
  '金罡灭魔神雷写明是域外天魔的克星并带出处（V10C1861）', SKD.jingang2);
// 7) 忘情诀：银月所修的上古秘术，威力奇大、七情六欲皆忘（X10C1970）
ok(has('wangqing', /银月/) && has('wangqing', /V10C1970/),
  '忘情诀写明敖啸老祖所传、银月所修的上古秘术（V10C1970）', SKD.wangqing);
// 8) 三炼风雷翅：第三次重炼加入天凤之翎与风属性极品灵石（X9C1392）
ok(has('fenglei3', /天凤之翎/) && has('fenglei3', /V9C1392/) && not('fenglei3', /风雷自成一头/),
  '三炼风雷翅写的是天凤之翎与风属性灵石重炼（V9C1392）', SKD.fenglei3);
// 9) 补遗的灵界/仙界文案一律带卷章出处（改了名字没出处 = 没法查）
{
  const need = ['baimai', 'jingzhe', 'fenglei3', 'nianjian', 'jingang2', 'wangqing', 'niling',
    'sanzhong', 'dawuxing', 'zhenyan', 'zhuanling', 'buxiu', 'wulei', 'dutian'];
  const noCite = need.filter(id => !CITE(id));
  ok(noCite.length === 0, '灵界/仙界补遗文案逐条带卷章出处（可查）', noCite);
}
// 10) 疾风九变：原著兽皮书首现于结丹后期（V5C605），但修成须明王诀炼体第三层 + 风雷翅（X7C1195），desc 要把这条写明
ok(has('jifeng', /明王诀/) && has('jifeng', /风雷翅/) && has('jifeng', /V7C1195|X7C1195/),
  '疾风九变 desc 写明改修前提：明王诀炼体 + 风雷翅（V5C605/V7C1195）', SKD.jifeng);
// 11) 万天明是万法门门主、正道元婴，修天罗功（V4C483 紫色火龙 / V4C487–488 天罗真雷），不许再挂六道魔功的旧表
{
  const wk = (KM['万天明'] || []).map(x => x[0]);
  const bad = ['六道轮转', '魔焰攒射', '轮回牵引'].filter(n => wk.indexOf(n) >= 0);
  ok(wk.indexOf('天罗真雷') >= 0 && wk.indexOf('紫焰火龙') >= 0 && bad.length === 0,
    '万天明走万法门天罗功（紫焰火龙/天罗真雷/御剑），不再误挂六道传人的三招', wk);
}
// 11b) 黄元子是冥河劫的大乘散修，原著用子母尸阴雷与牌楼（X11C2306/2314–2319）；元磁神光是星宫/韩立的功法（X7C1210）
{
  const hk = (KM['黄元子'] || []).map(x => x[0]);
  ok(hk.indexOf('子母尸阴雷') >= 0 && hk.indexOf('元磁神光') < 0,
    '黄元子走子母尸阴雷/牌楼（X11C2306/2314–2319），不再误挂星宫的元磁神光', hk);
}
// 11c) 金光上人：原著一张金符护体（金光罩 X1C88）+ 黑匣灰芒飞剑（X1C90）；金砖是韩立的符宝（X3C184），不归他
{
  const gk = (KM['金光上人'] || []).map(x => x[0]);
  ok(gk.indexOf('灰芒飞剑') >= 0 && gk.join('').indexOf('金砖') < 0,
    '金光上人走金光罩+灰芒飞剑（X1C88/90），不再误把韩立的金光砖安给他', gk);
}
// 12) 天罗真雷是紫色雷云与紫色雷珠（V4C487–488）：nova 爆发支持招式自带色 sk.c
{
  const GSRC = fs.readFileSync(join(root, 'js/game.js'), 'utf8');
  ok(/case 'nova':[\s\S]{0,700}?ringBurst\(b\.x, b\.y, sk\.num \|\| 18, sk\.spd \|\| 190, dmg, 'heavy', sk\.c\)/.test(GSRC),
    'nova 爆发支持招式自带色 sk.c（天罗真雷紫色雷珠）', null);
}

// ---------- I 其余 Boss 表按原著复核（AB 版） ----------
console.log('\n【I · 其余 Boss 表按原著复核：族属 / 功法 / 误挂逐条钉死】');
const kitNames = (n) => kitOf(n).map(x => x[0]);
const kitAny = (n, re) => re.test(kitNames(n).join('/'));
// 1) 敖啸老祖：银月狼族大乘（V6C1064 元刹魔像称「敖啸那头老狼」；V10C1766 银月狼族），不是蛟龙
ok(kitAny('敖啸老祖', /银月|狼/) && !kitAny('敖啸老祖', /龙息|蛟尾|水龙卷/),
  '敖啸老祖走银月狼族（狼/银月），不出蛟龙龙息蛟尾', kitNames('敖啸老祖'));
// 2) 血光圣祖座下三魔（V10C1888–1892）：米尊者秃头肉须、黑气化乌盾；蓝尊者蓝电肉翅 + 蓝蛇袋；力尊者黑棍 + 三头六臂
ok(kitAny('米尊者', /盾|须|黑气/) && !kitAny('米尊者', /佛光|金刚掌|定身咒/),
  '米尊者是血光圣祖座下魔尊（黑气乌盾/肉须 V10C1888–1892），不是佛门金刚', kitNames('米尊者'));
ok(kitAny('蓝尊者', /蓝电|肉翼/) && kitAny('蓝尊者', /蓝蛇/) && !kitAny('蓝尊者', /焚身|蓝纹缠绕/),
  '蓝尊者走蓝电肉翅与蓝蛇袋（V10C1889/1892），不再空造蓝焰焚身', kitNames('蓝尊者'));
ok(kitAny('力尊者', /黑棍/) && kitAny('力尊者', /三头六臂/),
  '力尊者有黑色长棍与三头六臂（V10C1890）', kitNames('力尊者'));
// 3) 萧晋寒：北寒仙宫之主、冰之法则（X2C329–332/480），不是雷法
ok(kitAny('萧晋寒·天庭使者', /冰|寒/) && !kitAny('萧晋寒·天庭使者', /雷|天罚/),
  '萧晋寒走北寒冰法（冰剑/冰轮/冰峰/金符），不出天罚雷柱', kitNames('萧晋寒·天庭使者'));
// 4) 天象尊者：化木为灵（V12C2440），不是星辰陨星
ok(kitAny('天象尊者', /木/) && !kitAny('天象尊者', /星辰|陨星|天象轮转/),
  '天象尊者走化木为灵（V12C2440），不出星辰陨星', kitNames('天象尊者'));
// 5) 奇摩子：真言门二弟子叛投天庭（X4C1012/1095），金焰火把 + 黑色短斧（X4C1027/1099），不是魔道
ok(kitAny('奇摩子', /金焰|短斧/) && !kitAny('奇摩子', /魔焰|魔气|魔影/),
  '奇摩子走真言门一脉金焰/短斧（X4C1012/1027），不按魔道写', kitNames('奇摩子'));
// 6) 鬼灵子：九元观四大圣使之首、鬼道法则（X4C1171/1233）；幽冥鬼爪是啼魂的仙器（X4C1199）
ok(kitAny('鬼灵子', /鬼道|召魂|鬼域/) && !kitAny('鬼灵子', /幽冥鬼爪/),
  '鬼灵子走鬼道法则与召魂（X4C1171/1233），不误挂啼魂的幽冥鬼爪', kitNames('鬼灵子'));
// 7) 柳自在：天狐一族、柳岐老祖三尸、幻之法则（X4C1076/1124），不是柳叶飞剑
ok(kitAny('柳自在', /幻/) && !kitAny('柳自在', /柳叶|剑光/),
  '柳自在走天狐幻之法则（X4C1076/1124），不出柳叶飞剑', kitNames('柳自在'));
// 8) 宝花圣祖：成名指法「怜花指」（V10C2096）
ok(kitAny('宝花圣祖', /怜花指/),
  '宝花圣祖有原著指法「怜花指」（V10C2096）', kitNames('宝花圣祖'));
// 9) 马良：万灵血玺 / 血河 / 金符 / 真仙之身（V11C2413–2420、V12C2419–2420）；九元观不修真言
for (const mn of ['马良·真仙之身', '马良·九元观真仙']) {
  ok(kitAny(mn, /万灵血玺/) && kitAny(mn, /血河/) && kitAny(mn, /金符/) && kitAny(mn, /真仙之身/)
    && !kitAny(mn, /九元真言|真言|仙灵攒射|法相降临/),
    mn + ' 走万灵血玺/血河/金符/真仙之身，不写「九元真言」（九元观非真言门）', kitNames(mn));
}
// 10) 青龙上人：九星宗合体大长老，七口黑色小剑化血光 + 两口青蛟飞剑（V10C1912/1916）
ok(kitAny('青龙上人', /七口|血剑/) && kitAny('青龙上人', /青蛟|青龙/) && !kitAny('青龙上人', /剑域/),
  '青龙上人走七口血剑与青蛟飞剑（V10C1912/1916），不是空泛剑域', kitNames('青龙上人'));

// ===== F 组：功法文案 / 原著名实与功效落地（AC 版） =====
console.log('\n【F · 功法文案与功效守原著】');
const gameSrc = fs.readFileSync(join(root, 'js/game.js'), 'utf8');
const F = await page.evaluate(() => {
  const SK = window.SKILLS || [];
  const S = {}; for (const s of SK) S[s.id] = s;
  const refs = [], bad = [];
  // 原著分卷章上限（与 fanren/raw 索引一致）：卷 n 的章号落在 (前一卷上限, 本卷上限]
  const VMAX = [0, 99, 171, 363, 595, 795, 1124, 1265, 1357, 1754, 2170, 2415, 2446];
  const XMAX = [0, 80, 512, 999, 1242, 1394];
  for (const s of SK) {
    const re = /([VX])(\d+)C(\d+)/g; let m;
    while ((m = re.exec(s.desc || ''))) {
      const arr = m[1] === 'V' ? VMAX : XMAX;
      const v = +m[2], c = +m[3];
      refs.push(s.id + ':' + m[0]);
      if (!(v >= 1 && v < arr.length && c > arr[v - 1] && c <= arr[v])) bad.push(s.id + ' ' + m[0]);
    }
  }
  const kinds = new Set(), vfxs = new Set(), effKeys = new Set();
  for (const s of SK) {
    const a = s.atk || {};
    if (a.kind) kinds.add(a.kind);
    if (a.vfx) vfxs.add(a.vfx);
    for (const k in (s.effect || {})) effKeys.add(k);
  }
  const D = id => (S[id] && S[id].desc) || '';
  return {
    total: SK.length, refs: refs.length, bad,
    kinds: [...kinds], vfxs: [...vfxs], effKeys: [...effKeys],
    d: {
      tiandu: D('tiandu'), heisha: D('heisha'), wuzi: D('wuzi'), niandan: D('niandan'), nuoyi: D('nuoyi'),
      xuanming: D('xuanming'), dawuxing: D('dawuxing'), wangqing: D('wangqing'), dazhoutian: D('dazhoutian'),
      tiansha: D('tiansha'), sanzhong: D('sanzhong'), wandu: D('wandu'), fenglei: D('fenglei'), shishen: D('shishen'), changchun: D('changchun')
    },
    niandanEffect: (S.niandan && S.niandan.effect) || null
  };
});
ok(F.total === 77, '功法全集 77 门', F.total);
ok(F.bad.length === 0 && F.refs >= 90, '全部功法 desc 的 V/X 卷章引文都落在原著有效卷章内（共 ' + F.refs + ' 条；无 X8–X11 误写）', F.bad);
ok(/漆黑如墨/.test(F.d.tiandu) && !/绿焰|绿黑|焚的是魂/.test(F.d.tiandu), '天都尸火：一团漆黑如墨的火球（V4C406），不再写绿焰黑火/焚魂不焚身');
ok(!/三尺之内|血雾|鼓到极处/.test(F.d.heisha) && /反噬/.test(F.d.heisha) && /V3C299\/330/.test(F.d.heisha), '黑煞修罗功：入血牢修炼、急功反噬（V3C299/330），不再虚构三尺血雾');
ok(/无名魔经/.test(F.d.wuzi) && /储物袋/.test(F.d.wuzi) && !/昆吾山/.test(F.d.wuzi), '五子同心魔：乾老魔储物袋中黑色玉简无名魔经（V6C1078），不写昆吾山灭魔后');
ok(/逆向炼制/.test(F.d.niandan) && /X1C32/.test(F.d.niandan) && !/丹力倒着/.test(F.d.niandan) && F.niandanEffect && F.niandanEffect.xpMul > 0 && !F.niandanEffect.dmg, '逆丹诀：原著逆向炼制分解丹药（X1C32），不再是丹力倒逼回经脉的加伤被动');
ok(/虚灵盘/.test(F.d.nuoyi) && /摄/.test(F.d.nuoyi) && /转轮盘/.test(F.d.nuoyi), '小挪移空间术：冷焰宗虚灵盘摄人 / 石穿空转轮盘（X1C51/52、X3C724）');
ok(/老道/.test(F.d.xuanming) && !/玄煞一脉/.test(F.d.xuanming), '玄煞暝灵功：从老道处得来的偏门煞气功法（X2C466），不写玄煞一脉');
ok(/五部|须弥感应篇/.test(F.d.dawuxing) && !/磨上千年|以五行演/.test(F.d.dawuxing), '大五行幻世诀：五部时间功法按须弥感应篇合而为一（X3C795/796）');
ok(/敖啸/.test(F.d.wangqing) && /V10C1970/.test(F.d.wangqing) && /V10C2147/.test(F.d.wangqing), '忘情诀：敖啸老祖所得上古秘术传银月（V10C1970/2147），不是银月自创');
ok(/上半部/.test(F.d.dazhoutian) && /下半部/.test(F.d.dazhoutian) && /X2C295/.test(F.d.dazhoutian), '大周天星元功：上半部石板 + 下半部玉简（X2C295/400/444）');
ok(/X3C890/.test(F.d.tiansha) && /X3C988/.test(F.d.tiansha) && /四百五十/.test(F.d.tiansha), '天煞镇狱功：十二层、四百五十玄窍、三头六臂（X3C890/988）');
ok(/V3C241/.test(F.d.sanzhong) && !/X3C241/.test(F.d.sanzhong), '三转重元功引文 V3C241（不是 X3C241）');
ok(/V10C1840/.test(F.d.wandu) && !/百种/.test(F.d.wandu), '万毒混元身：剧毒灵液涂抹全身、后三层取材难（V10C1840），不写百种剧毒');
ok(/V4C545/.test(F.d.fenglei) && /V6C1046/.test(F.d.shishen) && /V1C30/.test(F.d.changchun), '风雷翅（V4C545）/ 失神刺（V6C1046）/ 长春功（V1C30）补全出处');
// 功效字段必须真被引擎消费
const KIND_OK = ['beam', 'orbit', 'burst', 'field', 'spread', 'thunder', 'homing'];
ok(F.kinds.every(k => KIND_OK.includes(k)), '全部攻击功法 kind 都是引擎实现了的七种（' + F.kinds.join('/') + '）', F.kinds);
ok(F.effKeys.every(k => gameSrc.includes("passiveSum('" + k + "')")), '全部被动 effect 键都被 passiveSum 真消费（' + F.effKeys.join('/') + '）', F.effKeys);
{
  const fi = gameSrc.indexOf('const VFX_HIT_COLOR = {');
  const seg = gameSrc.slice(fi, gameSrc.indexOf('};', fi));
  const miss = F.vfxs.filter(v => !new RegExp('(^|[\\s,{])' + v + ':').test(seg));
  ok(miss.length === 0, '全部 vfx 都有命中色（共 ' + F.vfxs.length + ' 种）', miss);
}
ok(gameSrc.includes("corpsefire: '#b89cff'") && gameSrc.includes("'#15121c'") && gameSrc.includes("'#5e3a6e'") && !gameSrc.includes('#5fe08a'), '天都尸火 VFX 改为墨黑/暗紫（V4C406），不再画成绿焰');
// 逆丹诀功能实装：服丹触发倒炼则不扣丹，未触发正常扣
const ND = await page.evaluate(() => {
  const F = window.__FR;
  F.learn('niandan'); F.addItem('huiqi', 3);
  const orig = Math.random;
  Math.random = () => 0; const kept = F.useBag('huiqi');
  Math.random = () => 0.999999; const used = F.useBag('huiqi');
  Math.random = orig;
  return { kept, used };
});
ok(ND.kept.used === 0 && ND.kept.after === 3, '逆丹诀实战：触发倒炼时这一枚不耗（3→3）', ND.kept);
ok(ND.used.used === 1 && ND.used.after === 2, '逆丹诀实战：未触发时正常扣一枚（3→2）', ND.used);

ok(errs.length === 0, '全程无 JS 报错', errs.slice(0, 3));

console.log('\n通过 ' + pass + '　失败 ' + fail);
await b.close(); server.close();
process.exit(fail ? 1 : 0);

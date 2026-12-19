// 功法「修为阶段」全表回归（AD 版）
// 守 qa/skill-stage-spec.mjs：
//   A 全 77 门：minLv / 被动或进攻 / 原著引文在文案里 / 法诀书 req === minLv / max 层数
//   B 十四大境界：这一阶段能学能抽的进攻型 & 被动清单 = 规格（升级池真接口，不靠随机）
//   C 阶段实机：装配槽只装进攻型且不超 slotSlots；被动学会即常驻、不占槽、真生效受软封顶
//   D 攻击力：36 门进攻型满层单体 DPS 落在该阶段带内（按引擎 skillAtk 口径现算）
//   E 被动加成：41 门键集与每层上限 + PASSIVE_SOFT_CAP 逐项锁
//   F 美术/属性：属性 → 特效配对、灵界/仙界 10 门补挂属性、VFX 命中色都有
// 用法：node qa/verify-skill-stage.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import http from 'node:http'; import fs from 'node:fs';
import {
  STAGES, STAGE_SPEC, ACTIVE_SPEC, PASSIVE_SPEC, PASSIVE_PER_LAYER_MAX,
  PASSIVE_SOFT_CAP, ATTRIBUTE_VFX, STAGE_ATTR_LOCK, unlockedAt
} from './skill-stage-spec.mjs';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url)); const root = dirname(here);
const PORT = 9133;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((rq, rs) => {
  let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
  rs.writeHead(200, { 'Content-Type': MIME[f.substring(f.lastIndexOf('.'))] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(rs);
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

let pass = 0, fail = 0;
const fails = [];
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; fails.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
const eqSet = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({ viewport: { width: 430, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e) + ' || ' + ((e.stack || '').split('\n')[1] || '')));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/index.html?test=1`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__FR);

// ---------- A 全表 ----------
console.log('\n【A · 七十七门功法阶段表】');
const A = await page.evaluate(() => {
  const byId = {}; for (const s of window.SKILLS) byId[s.id] = s;
  const books = {}; for (const it of window.ITEMS) if (it.teach) books[it.teach] = it;
  const rows = window.SKILLS.map(s => {
    const a = s.atk || null;
    return {
      id: s.id, name: s.name, minLv: s.minLv || 0, type: s.type, max: s.max,
      passive: s.type === 'passive', desc: s.desc || '',
      attr: s.attr || (a && a.attr) || null,
      atkAttr: a ? (a.attr || null) : null,
      effect: s.effect ? JSON.parse(JSON.stringify(s.effect)) : null,
      atk: a ? {
        kind: a.kind, vfx: a.vfx || null, base: a.base || 0, perLv: a.perLv || 0,
        cdBase: a.cdBase != null ? a.cdBase : null, cd: a.cd != null ? a.cd : null, cdPerLv: a.cdPerLv || 0,
        cdMin: a.cdMin != null ? a.cdMin : null, countBase: a.countBase == null ? 1 : a.countBase,
        countPerLv: a.countPerLv || 0, cdHit: a.cdHit != null ? a.cdHit : null
      } : null,
      book: books[s.id] ? { req: books[s.id].req, name: books[s.id].name } : null
    };
  });
  return { rows, vfxKeys: Object.keys(window.__FR.VFX_HIT_COLOR || {}), soft: window.PASSIVE_SOFT_CAP || null };
});
const idsInGame = A.rows.map(r => r.id).sort();
const idsInSpec = Object.keys(STAGE_SPEC).sort();
ok(eqSet(idsInSpec, idsInGame), '规格表与游戏内功法集一致（77 门）', { spec: idsInSpec.length, game: idsInGame.length, onlySpec: idsInSpec.filter(x => !idsInGame.includes(x)), onlyGame: idsInGame.filter(x => !idsInSpec.includes(x)) });
const badLv = [], badType = [], badRef = [], badBook = [], badMax = [];
// 开局白送的驱物术没有法诀书（剧情起手），其余每门都有书
const NO_BOOK = new Set(['sword']);
for (const r of A.rows) {
  const sp = STAGE_SPEC[r.id]; if (!sp) continue;
  if (r.minLv !== sp.lv) badLv.push({ id: r.id, got: r.minLv, want: sp.lv });
  if ((sp.t === 'P') !== r.passive) badType.push({ id: r.id, want: sp.t, type: r.type });
  if (!r.desc.includes(sp.ref)) badRef.push({ id: r.id, ref: sp.ref });
  if (!NO_BOOK.has(r.id) && (!r.book || r.book.req !== sp.lv)) badBook.push({ id: r.id, book: r.book && r.book.req, want: sp.lv });
  if (!(r.max >= 3 && r.max <= 7)) badMax.push({ id: r.id, max: r.max });
}
ok(badLv.length === 0, '每门 minLv 与规格表逐门一致（按原著首现境界起点）', badLv);
ok(badType.length === 0, '每门进攻型 / 被动归类与规格表一致', badType);
ok(badRef.length === 0, '每门 desc 里都带着规格表那条原著卷章引文', badRef);
ok(badBook.length === 0, '每门法诀书 req === 功法 minLv（书到手就运得起来，不早不晚；驱物术起手无书）', badBook);
ok(badMax.length === 0, '每门层数上限在 3–7 重之间', badMax);

// ---------- B 阶段清单 ----------
console.log('\n【B · 十四大境界：这一阶段只能学/用这些】');
const B = await page.evaluate((lvs) => {
  const F = window.__FR;
  const out = {};
  for (const s of lvs) {
    out[s.lv] = {
      pool: F.levelPool(s.lv).sort(),
      slots: window.skillSlots ? window.skillSlots(s.lv) : null,
      cap: window.realmSkillCap ? window.realmSkillCap(s.lv) : null
    };
  }
  return out;
}, STAGES);
for (const st of STAGES) {
  const exp = unlockedAt(st.lv);
  const expAll = exp.act.concat(exp.pas).sort();
  const got = B[st.lv];
  ok(eqSet(got.pool, expAll), `${st.name}（Lv${st.lv}）：升级池 = ${exp.act.length} 门进攻型 + ${exp.pas.length} 门被动`,
    { onlyGot: got.pool.filter(x => !expAll.includes(x)), onlyExp: expAll.filter(x => !got.pool.includes(x)) });
  ok(got.slots === st.slots && got.cap === st.cap, `${st.name}（Lv${st.lv}）：装配槽 ${st.slots} / 单门封顶 ${st.cap}`, got);
}

// ---------- C 阶段实机 ----------
console.log('\n【C · 阶段实机：槽位只装进攻型、被动常驻不占槽、软封顶生效】');
for (const st of STAGES) {
  const exp = unlockedAt(st.lv);
  const res = await page.evaluate(({ lv, act, pas }) => {
    const F = window.__FR;
    F.clearProgress(); F.setLevel(lv); F.unlockAll();
    F.enterMap('houshan', 'easy'); F.skipStory();
    for (const id of act) F.learn(id);
    for (const id of pas) F.learn(id);
    F.enterMap('houshan', 'easy'); F.skipStory();
    const codes = {};
    for (const id of act) codes[id] = F.setSkill(id, true);
    const stt = F.skillState();
    const sums1 = F.passiveSums();
    const learned1 = JSON.stringify(stt.learned);
    // 再次进图：不得把装配洗成只剩主力，也不得重发境界功法 / 多叠被动
    F.enterMap('houshan', 'easy'); F.skipStory();
    const st2 = F.skillState();
    const sums2 = F.passiveSums();
    return { codes, equipped: stt.equipped.slice(), slots: stt.slots, sums: sums1,
      again: { eq: st2.equipped.slice(), sameLearned: JSON.stringify(st2.learned) === learned1, sums: sums2 } };
  }, { lv: st.lv, act: exp.act, pas: exp.pas });
  const badEquip = res.equipped.filter(id => !exp.act.includes(id));
  ok(res.equipped.length === st.slots && badEquip.length === 0,
    `${st.name}（Lv${st.lv}）：装配 ${res.equipped.length}/${st.slots} 门进攻型，无被动混入`,
    { eq: res.equipped, bad: badEquip });
  ok(res.again.sameLearned && JSON.stringify(res.again.eq) === JSON.stringify(res.equipped),
    `${st.name}（Lv${st.lv}）：再次进图装配不洗、已学功法层数不被重发`,
    { before: res.equipped, after: res.again.eq, sameLearned: res.again.sameLearned });
  ok(!Object.values(res.codes).includes('none') && !Object.values(res.codes).includes('passive'),
    `${st.name}（Lv${st.lv}）：已学进攻型点「运起」不出错（不出现未习得/被动错位）`,
    Object.entries(res.codes).filter(([, v]) => v === 'none' || v === 'passive').slice(0, 4));
  // 被动原始累加 = 已解锁被动 effect × 1 层；生效值 = 双曲软封顶
  const rawExp = {};
  for (const id of exp.pas) {
    const r = A.rows.find(x => x.id === id);
    for (const k in r.effect) rawExp[k] = (rawExp[k] || 0) + r.effect[k];
  }
  const badRaw = [], badEff = [];
  for (const k of Object.keys(PASSIVE_SOFT_CAP)) {
    const want = rawExp[k] || 0, got = res.sums[k] || { raw: 0, eff: 0, cap: 0 };
    if (Math.abs(got.raw - want) > 1e-6) badRaw.push({ k, want: +want.toFixed(4), raw: got.raw });
    const cap = PASSIVE_SOFT_CAP[k];
    const wantEff = cap && want > 0 ? want / (1 + want / cap) : want;
    if (Math.abs(got.eff - wantEff) > 1e-3) badEff.push({ k, want: +wantEff.toFixed(4), eff: got.eff });
  }
  ok(badRaw.length === 0, `${st.name}（Lv${st.lv}）：${exp.pas.length} 门被动全部常驻生效（raw 与规格逐项相等）`, badRaw);
  ok(badEff.length === 0, `${st.name}（Lv${st.lv}）：被动生效值 = 双曲软封顶（不越 cap）`, badEff);
}

// ---------- D 攻击力 ----------
console.log('\n【D · 三十六门进攻型：满层单体 DPS 阶段带】');
const activeRows = A.rows.filter(r => r.atk);
ok(activeRows.length === 36 && eqSet(activeRows.map(r => r.id).sort(), Object.keys(ACTIVE_SPEC).sort()),
  '进攻型 36 门与 ACTIVE_SPEC 一一对应', { n: activeRows.length });
const dpsOut = [];
for (const r of activeRows) {
  const sp = ACTIVE_SPEC[r.id]; if (!sp) continue;
  const a = r.atk, mx = r.max;
  const dmg = a.base + a.perLv * mx;
  const cnt = Math.max(1, Math.floor(a.countBase + a.countPerLv * mx));
  let dps, mode;
  if (a.kind === 'orbit') { dps = dmg / (a.cdHit || 0.4); mode = 'orbit'; }
  else if (a.kind === 'field') { dps = dmg / (a.cdHit || 0.5); mode = 'field'; }
  else {
    const cd = a.cdBase != null ? Math.max(a.cdMin == null ? 0.3 : a.cdMin, a.cdBase - a.cdPerLv * mx) : (a.cd || 1);
    dps = (a.kind === 'burst' ? dmg : dmg * cnt) / cd; mode = a.kind;
  }
  dpsOut.push({ id: r.id, name: r.name, lv: r.minLv, dps: Math.round(dps * 10) / 10, band: sp.band, mode });
}
const dpsBad = dpsOut.filter(x => x.dps < x.band[0] - 0.5 || x.dps > x.band[1] + 0.5);
ok(dpsBad.length === 0, '36 门满层单体 DPS 全部落在自己解锁阶段的合理带内', dpsBad);
const dpsBadShape = activeRows.filter(r => {
  const a = r.atk;
  return !(a.base > 0 && a.perLv > 0 && ['beam', 'orbit', 'burst', 'field', 'spread', 'thunder', 'homing'].includes(a.kind));
});
ok(dpsBadShape.length === 0, '每门进攻型都有正的 base / perLv，且形态在引擎七种之内', dpsBadShape.map(r => r.id));
const dp = await page.evaluate(() => {
  const F = window.__FR; F.clearProgress(); F.setLevel(640); F.unlockAll();
  F.enterMap('houshan', 'easy'); F.skipStory();
  for (const s of window.SKILLS) if (s.type === 'passive') { F.learn(s.id); F.addSkill(s.id, s.max); }
  F.tickFrames ? F.tickFrames(2, 0.05) : null;
  return F.passiveSums();
});
ok(dp.dmg && dp.dmg.raw > dp.dmg.cap && dp.dmg.eff < dp.dmg.cap,
  '道祖全被动满层：伤害原始累加被软封顶压回 cap 内（不无限膨胀）', dp.dmg);
ok(Object.keys(PASSIVE_SOFT_CAP).every(k => dp[k] && dp[k].eff <= PASSIVE_SOFT_CAP[k] + 1e-6),
  '道祖全被动满层：逐项生效值都不越软封顶', Object.keys(PASSIVE_SOFT_CAP).filter(k => !dp[k] || dp[k].eff > PASSIVE_SOFT_CAP[k] + 1e-6));

// ---------- E 被动加成 ----------
console.log('\n【E · 四十一门被动：加成键集 / 每层上限 / 软封顶表】');
const pasRows = A.rows.filter(r => r.passive);
ok(pasRows.length === 41 && eqSet(pasRows.map(r => r.id).sort(), Object.keys(PASSIVE_SPEC).sort()),
  '被动 41 门与 PASSIVE_SPEC 一一对应', { n: pasRows.length });
const badKeys = [], badVal = [], badConsume = [];
for (const r of pasRows) {
  const want = (PASSIVE_SPEC[r.id] || []).slice().sort();
  const got = Object.keys(r.effect || {}).sort();
  if (!eqSet(got, want)) badKeys.push({ id: r.id, got, want });
  for (const k in (r.effect || {})) {
    const v = r.effect[k];
    if (!(v > 0) || (PASSIVE_PER_LAYER_MAX[k] != null && v > PASSIVE_PER_LAYER_MAX[k])) badVal.push({ id: r.id, k, v });
    if (!(k in PASSIVE_SOFT_CAP)) badConsume.push({ id: r.id, k });
  }
}
ok(badKeys.length === 0, '41 门被动各自加的字段与规格一致（不多加不吃空转字段）', badKeys);
ok(badVal.length === 0, '41 门被动每层单项数值都为正且不超过规格上限', badVal);
ok(badConsume.length === 0, '被动 effect 的每个键都被 PASSIVE_SOFT_CAP 消费（不存在吃不到的加成）', badConsume);
const softBad = Object.keys(PASSIVE_SOFT_CAP).filter(k => !A.soft || A.soft[k] !== PASSIVE_SOFT_CAP[k]);
ok(softBad.length === 0 && Object.keys(A.soft || {}).length === Object.keys(PASSIVE_SOFT_CAP).length,
  'PASSIVE_SOFT_CAP 逐项与规格一致', { bad: softBad, game: A.soft });

// ---------- F 属性与美术 ----------
console.log('\n【F · 属性 → 美术气质（守原著）】');
const vfxSet = new Set(A.vfxKeys);
const ATTRS_OK = ['jian', 'huo', 'bing', 'lei', 'shen', 'guang', 'xue', 'sha', 'yin', 'fu'];
const badAttr = [], badAtkAttr = [], badVfx = [], badPair = [], badHit = [];
for (const r of activeRows) {
  const sp = ACTIVE_SPEC[r.id]; if (!sp) continue;
  if ((r.attr || null) !== sp.attr) badAttr.push({ id: r.id, got: r.attr, want: sp.attr });
  if (sp.attr && r.atkAttr !== sp.attr) badAtkAttr.push({ id: r.id, atkAttr: r.atkAttr, want: sp.attr });
  if (r.atk.vfx !== sp.vfx) badVfx.push({ id: r.id, got: r.atk.vfx, want: sp.vfx });
  const allow = ATTRIBUTE_VFX[sp.attr || '__none'] || [];
  if (!allow.includes(r.atk.vfx)) badPair.push({ id: r.id, attr: sp.attr, vfx: r.atk.vfx });
  if (sp.attr && !ATTRS_OK.includes(sp.attr)) badAttr.push({ id: r.id, attr: sp.attr, why: '未登记的属性' });
  if (!vfxSet.has(r.atk.vfx)) badHit.push({ id: r.id, vfx: r.atk.vfx });
}
ok(badAttr.length === 0 && badAtkAttr.length === 0, '36 门进攻型属性与规格一致且都挂在技能 / 攻击参数上', { badAttr, badAtkAttr });
ok(badVfx.length === 0, '36 门进攻型 vfx 与规格一致（雷=金白雷、剑=青碧/金剑、神识=魂/符/梦…）', badVfx);
ok(badPair.length === 0, '每门功法的属性与特效配对都在 ATTRIBUTE_VFX 允许集内', badPair);
ok(badHit.length === 0, '每门进攻型 vfx 都在 VFX_HIT_COLOR 里有命中色', badHit);
const lateBad = Object.keys(STAGE_ATTR_LOCK).filter(id => {
  const r = A.rows.find(x => x.id === id);
  return !r || r.attr !== STAGE_ATTR_LOCK[id] || r.atkAttr !== STAGE_ATTR_LOCK[id];
});
ok(lateBad.length === 0, '灵界七门 + 仙界补遗十门全部补挂属性（雷/剑/神/光/阴，不再是无属性）', lateBad);
ok(!errs.length, '全程无 JS 报错', errs.slice(0, 5));

await b.close(); server.close();
console.log('\n===================================');
console.log(`  通过 ${pass}  失败 ${fail}`);
if (fail) console.log('  失败项（前 12）：\n   - ' + fails.slice(0, 12).join('\n   - '));
console.log('===================================');
process.exit(fail ? 1 : 0);

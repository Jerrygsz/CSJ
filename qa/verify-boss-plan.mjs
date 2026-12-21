// Boss plan gate (AF): every boss entity in the game has its own rule / guide / badge / detail
// (81 main + 21 extraBoss + 26 coBoss + 1 outroBoss + 4 chaseBoss = 133 slots / 130 names),
// and the rules really change combat in js/game.js (armor, interrupt, bond, wardregen,
// rage, thorns, swift, standard). Static scans + live checks through window.__FR.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import fs from 'node:fs';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);

let pass = 0, fail = 0;
const fails = [];
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  + ' + name); }
  else { fail++; fails.push(name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); console.log('  x ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

const g = fs.readFileSync(join(root, 'js/game.js'), 'utf8');
const html = fs.readFileSync(join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(join(root, 'css/style.css'), 'utf8');

console.log('== static wiring ==');
ok(fs.existsSync(join(root, 'js/bossplan.js')) && fs.existsSync(join(root, 'js/bossdetail.js')), 'data files exist');
const planSrc = fs.readFileSync(join(root, 'js/bossplan.js'), 'utf8');
const detailSrc = fs.readFileSync(join(root, 'js/bossdetail.js'), 'utf8');
ok(/window\.BOSS_PLAN_RULES\s*=/.test(planSrc) && /window\.BOSS_PLAN\s*=/.test(planSrc) && /window\.BOSS_DETAIL\s*=/.test(detailSrc), 'globals exported');
const iPlan = html.indexOf('js/bossplan.js'), iDetail = html.indexOf('js/bossdetail.js'), iGame = html.indexOf('js/game.js');
ok(iPlan > 0 && iDetail > 0 && iPlan < iGame && iDetail < iGame, 'scripts loaded before game.js', { iPlan, iDetail, iGame });
ok(/id="bosstip"/.test(html) && /#bosstip\s*\{/.test(css), 'HUD #bosstip present');
ok(/function bossPlanTick\(/.test(g) && /bossPlanTick\(b, dt\);/.test(g), 'bossPlanTick wired in updateBoss');
ok(/function bossPlanOnDead\(/.test(g) && /bossPlanOnDead\(_deadBoss\)/.test(g), 'onBossDead settles badge/loot');
ok(/b\.plan\.r === 'interrupt'/.test(g) && /pending\.inter/.test(g), 'interrupt lead-skill hook present');
ok(/summonedBy = b\._id/.test(g) && /e\.summonedBy === b\._id/.test(g), 'bond minions tagged');
ok(/bossBadges: \{\}/.test(g) && /bossBadges: \(function \(\)/.test(g), 'save symmetry fields present');
ok(/attachBossPlan\(G\.boss, cfg\.name, _planRole\)/.test(g) && /attachBossPlan\(e, c\.name, _coRole\)/.test(g), 'one plan attach path shared by boss-slot and enemy-slot bosses');
// AG 起第 4 参 noSub=true：续战 Boss 落地时不再抢放现身字幕，改由 kill 的 2.1 秒后补 extra 字幕
ok(/spawnBossFrom\(cfg, true, 'extra'(?:, true)?\)/.test(g) && /spawnBossFrom\(ob\.boss, true, 'outro'\)/.test(g), 'extra / outro spawn paths pass their role');
ok(/if \(e\.plan\) bossPlanTick\(e, dt\)/.test(g) && /e !== G\.boss && e\.plan\) bossPlanOnDead\(e\)/.test(g), 'coBoss / chaseBoss entities tick their plan and settle badge on death');
ok(/G\.badgeList/.test(g) && /_key = _role === 'main' \? _mapId/.test(g) && /_mapId \+ '#' \+ b\.name/.test(g), 'multi-badge ledger keyed by map / map#name');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto('file://' + join(root, 'index.html') + '?test=1');
await page.waitForFunction(() => !!window.__FR, null, { timeout: 15000 });

console.log('\n== data: all bosses (main + extra + co + outro + chase) ==');
const data = await page.evaluate(() => {
  const P = window.BOSS_PLAN || {}, R = window.BOSS_PLAN_RULES || {}, D = window.BOSS_DETAIL || {};
  const ALLOW = {
    standard: { open: [1.08, 1.4], openSec: [1.2, 4.0] },
    armor: { keep: [0.5, 0.75], open: [1.08, 1.4], openSec: [1.6, 3.4] },
    interrupt: { teleAdd: [0.14, 0.4], needPct: [0.03, 0.085], stun: [0.7, 1.7], openSec: [2.0, 3.6], open: [1.08, 1.4] },
    bond: { keep: [0.55, 0.78], regenPct: [0.001, 0.005], openSec: [3.5, 6.0], open: [1.08, 1.4] },
    wardregen: { regenPct: [0.03, 0.07], every: [0.8, 1.5], lockSec: [5.5, 8.5], openSec: [1.8, 2.8], open: [1.08, 1.4] },
    rage: { at: [22, 45], step: [10, 16], max: [3, 5], dmg: [0.1, 0.2], spd: [0.05, 0.12], p2: [0.75, 1.0] },
    thorns: { first: [3, 5], every: [8, 12], dur: [2.0, 3.2], pct: [0.1, 0.22], gap: [0.24, 0.4], p2: [0.75, 1.0] },
    swift: { first: [3, 5], every: [7, 11], dist: [160, 220], vuln: [1.6, 2.2], open: [1.2, 1.35], p2: [0.75, 1.0] }
  };
  const C = { noHit: 1, fast: 1, interrupt: 1, parry: 1, break: 1, clear: 1, clean: 1 };
  const LEAD = { pillar: 1, sweep: 1, nova: 1, rain: 1, trap: 1, spike: 1, beam: 1 };
  const maps = window.MAPS || [];
  const kits = Object.assign({}, window.BOSS_KITS || {}, window.BOSS_KIT_MORE || {});
  const kindFx = window.BOSS_KIT_KIND || {};
  function kitOf(name, kind) {
    if (kits[name]) return kits[name];
    for (const k in kits) if (name.indexOf(k) === 0 || k.indexOf(name) === 0) return kits[k];
    return kindFx[kind] || null;
  }
  // 名单：主线 + extraBoss 续战 + coBoss 同场 + outroBoss 收场追袭 + chaseBoss 追兵，一只不漏
  const roster = [];
  for (const m of maps) {
    if (m.boss && (m.type === 'combat' || m.type === 'boss')) roster.push({ role: 'main', mapId: m.id, name: m.boss.name, kind: m.boss.kind, cfg: m.boss, mats: m.mats || [] });
    for (const x of (m.extraBoss || [])) roster.push({ role: 'extra', mapId: m.id, name: x.name, kind: x.kind, cfg: x, mats: m.mats || [] });
    for (const x of (m.coBoss || [])) roster.push({ role: 'co', mapId: m.id, name: x.name, kind: x.kind || 'mo', cfg: x, mats: m.mats || [] });
    if (m.outroBoss && m.outroBoss.boss) roster.push({ role: 'outro', mapId: m.id, name: m.outroBoss.boss.name, kind: m.outroBoss.boss.kind, cfg: m.outroBoss.boss, mats: m.mats || [] });
    for (const x of (m.chaseBoss || [])) roster.push({ role: 'chase', mapId: m.id, name: x.name, kind: x.kind || 'mo', cfg: x, mats: m.mats || [] });
  }
  const probs = [], combo = new Set(), ruleCount = {}, roleCount = {}, roleRules = {}, names = new Set();
  // 同名跨角色复用（万天明 / 陇家老祖 / 天外魔君·化身）在几张图都出现：它那条档案的素材允许取自任一出场图的池子
  const matsByName = {};
  for (const it of roster) {
    const set0 = matsByName[it.name] || (matsByName[it.name] = new Set());
    for (const id of it.mats) set0.add(id);
  }
  let detailN = 0;
  for (const it of roster) {
    const nm = it.name, role = it.role, p = P[nm], d = D[nm];
    names.add(nm);
    roleCount[role] = (roleCount[role] || 0) + 1;
    if (!p) { probs.push('plan-missing ' + role + ' ' + nm); continue; }
    if (!d) { probs.push('detail-missing ' + role + ' ' + nm); continue; }
    detailN++;
    ruleCount[p.r] = (ruleCount[p.r] || 0) + 1;
    (roleRules[role] = roleRules[role] || {})[p.r] = ((roleRules[role] || {})[p.r] || 0) + 1;
    if (!R[p.r]) { probs.push('rule-bad ' + nm + ' ' + p.r); continue; }
    if (typeof p.g !== 'string' || p.g.length < 8) probs.push('g ' + nm);
    const b = p.b || {};
    if (!C[b.c]) probs.push('cond ' + nm + ' ' + b.c);
    if (typeof b.l !== 'string' || !b.l) probs.push('l ' + nm);
    if (!(b.st > 0 && b.st <= 500)) probs.push('st ' + nm);
    if (!Array.isArray(b.mat) || typeof b.mat[0] !== 'string' || !(b.mat[1] > 0)) probs.push('badge-mat ' + nm);
    const localOk = (id) => it.mats.indexOf(id) >= 0 || (matsByName[nm] && matsByName[nm].has(id));
    if (b.mat && !localOk(b.mat[0])) probs.push('mat-not-local ' + nm + ' ' + b.mat[0]);
    if (!Array.isArray(p.loot) || !p.loot.length) probs.push('loot ' + nm);
    else for (const id of p.loot) { if (!localOk(id)) probs.push('loot-not-local ' + nm + ' ' + id); }
    combo.add(p.r + '/' + b.c + '/' + (b.sec || b.n || b.pct || '') + '/' + (b.mat ? b.mat[0] : ''));
    if (b.c === 'interrupt' && p.r !== 'interrupt') probs.push('cond-r ' + nm);
    if (b.c === 'break' && (b.n || 1) > 1 && p.r !== 'wardregen') probs.push('cond-break ' + nm);
    if (b.c === 'clear' && p.r !== 'bond') probs.push('cond-clear ' + nm);
    const allow = ALLOW[p.r];
    let diff = 0;
    for (const key in (d.k || {})) {
      if (!(key in allow)) { probs.push('k-key ' + nm + ' ' + key); continue; }
      const v = d.k[key];
      if (typeof v !== 'number' || !isFinite(v) || v < allow[key][0] || v > allow[key][1]) probs.push('k-range ' + nm + ' ' + key + ' ' + v);
      if (v !== R[p.r][key]) diff++;
    }
    if (diff < 2) probs.push('k-diff ' + nm + ' ' + diff);
    const kk = kitOf(nm, it.kind);
    const skills = (kk && kk.skills) || [];
    const sn = skills.map(s => s.n).filter(Boolean);
    const dd = d.d || '';
    if (sn.length && !sn.some(x => dd.indexOf(x) >= 0)) probs.push('d-move ' + nm);
    // 规则可行性：蓄势必须有领招；羁绊/清光必须有召群能力；同场强敌与追兵不吃羁绊（它们不召爪牙）
    if (p.r === 'interrupt' && !skills.some(s => LEAD[s.fx])) probs.push('interrupt-no-lead ' + nm);
    const hasSummon = !!((it.cfg && it.cfg.summon) || skills.some(s => s.fx === 'summon'));
    if ((p.r === 'bond' || b.c === 'clear') && !hasSummon) probs.push('bond-no-summon ' + nm);
    if ((role === 'co' || role === 'chase') && (p.r === 'bond' || b.c === 'clear')) probs.push('co-bond ' + nm);
    if ([...dd].length < 34 || [...dd].length > 100) probs.push('d-len ' + nm);
    if (!Array.isArray(d.s) || d.s.length !== 3) probs.push('s-len ' + nm);
    else d.s.forEach((x, i) => { if (typeof x !== 'string' || [...x].length < 8 || [...x].length > 30) probs.push('s ' + nm + i); });
    if (typeof d.t !== 'string' || [...d.t].length < 4 || [...d.t].length > 24) probs.push('t-len ' + nm);
    const txt = [dd, d.t].concat(d.s || []).join('|');
    if (/[^\x20-\x7E\u3000-\u303F\u4E00-\u9FFF\uFF00-\uFFEF·×—→「」]/.test(txt)) probs.push('weird ' + nm);
    const c = b.c, t = d.t || '';
    if (c === 'fast' && t.indexOf(String(b.sec || 30)) < 0) probs.push('t-num ' + nm);
    if ((c === 'interrupt' || c === 'parry' || c === 'break') && t.indexOf(String(b.n || 1)) < 0) probs.push('t-num ' + nm);
    if (c === 'clean' && t.indexOf(String(Math.round((b.pct || 0.5) * 100))) < 0) probs.push('t-num ' + nm);
  }
  return { probs: probs, roster: roster.length, uniq: names.size, detailN: detailN, totalPlan: Object.keys(P).length, totalDetail: Object.keys(D).length, combos: combo.size, rules: Object.keys(ruleCount).sort(), ruleCount: ruleCount, roleCount: roleCount, roleRules: roleRules };
});

ok(data.probs.length === 0, 'data checks clean for every boss entity', data.probs.slice(0, 10));
ok(data.roster === 133 && data.uniq === 130 && data.detailN === 133 && data.totalPlan === 130 && data.totalDetail === 130, 'all 133 boss slots / 130 names covered (main 81 + extra 21 + co 26 + outro 1 + chase 4)', { roster: data.roster, uniq: data.uniq, detailN: data.detailN, totalPlan: data.totalPlan, totalDetail: data.totalDetail });
ok(data.roleCount.main === 81 && data.roleCount.extra === 21 && data.roleCount.co === 26 && data.roleCount.outro === 1 && data.roleCount.chase === 4, 'role split 81/21/26/1/4', data.roleCount);
ok(data.rules.length === 8, 'all 8 rule types used', data.rules);
ok(data.combos >= 45, 'many distinct rule+condition combos', data.combos);

console.log('\n== live: rules in combat ==');
async function enter(id) {
  return page.evaluate(({ id }) => {
    const F = window.__FR;
    F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
    F.enterMap(id, 'easy');
    for (let i = 0; i < 16 && F.G.state === 'dialog'; i++) F.skipStory();
    return { mid: F.G.mapId, state: F.G.state };
  }, { id });
}
async function setup(id, pad) {
  await enter(id);
  return page.evaluate(({ pad }) => {
    const F = window.__FR, G = F.G;
    F.setGod(true);
    G.bonus.crit = -1e9;
    const bn = F.boss();
    F.tickFrames(2, 0.01);
    if (pad && G.boss) F.padBoss(pad);
    if (G.boss && G.boss.kit) {
      G.boss.cds = {};
      G.boss.kit.skills.forEach((s, i) => { G.boss.cds[i] = 9999; });
      G.boss.pending = null;
    }
    return { bn: bn, plan: F.bossPlan() };
  }, { pad: pad || 1 });
}

await setup('yanwu', 10);
await page.waitForFunction(() => {
  const el = document.getElementById('bosstip');
  return !!(el && el.textContent && el.textContent.length > 5);
}, null, { timeout: 3000 }).catch(() => {});
const tip = await page.evaluate(() => {
  const F = window.__FR;
  const el = document.getElementById('bosstip');
  const st = F.bossPlan();
  return { r: st.r, tag: st.tag, g: st.g, tip: el ? el.textContent : '' };
});
ok(tip.r === 'standard' && !!tip.tag && tip.tip.indexOf(tip.tag) >= 0 && tip.tip.indexOf(tip.g) >= 0 && tip.tip.length > tip.g.length + 10, 'HUD tip shows tag + guide + steps', tip);

await setup('mkuang', 100000);
const arm = await page.evaluate(() => {
  const F = window.__FR, G = F.G, b = G.boss, r = b.planRule;
  // 量铁壁前把这条之外的所有易伤源清干净（前序随机战况可能留着破绽窗 / 破罩易伤窗）
  if (G.parry) { G.parry.vulnT = 0; G.parry.vulnE = null; }
  G.edgeT = 0; F.setTime(0);
  b.planTicks.openT = 0; b.planTicks.openMul = 1;
  b.ward = 0; b.wardT = 0;
  const closed = F.hitBoss(500);
  b.ward = 20; b.wardT = 0;
  const broke = F.hitBoss(500);
  const open = F.hitBoss(500);
  const st = F.bossPlan();
  return { r: r, closed: closed.dealt, broke: broke.broke, open: open.dealt, ratio: open.dealt / closed.dealt, want: r.open * 1.35 / r.keep, openT: st.openT, time: st.time, openMul: st.openMul, pstat: st.pstat };
});
ok(arm.broke === true && arm.pstat.break === 1, 'armor: ward break counted and opens', arm);
ok(Math.abs(arm.ratio - arm.want) < 0.03 && arm.openMul === arm.r.open && arm.openT > arm.time, 'armor: closed eat keep, open window eat full + bonus', arm);

await setup('houshan', 1000);
const rage = await page.evaluate(() => {
  const F = window.__FR, G = F.G, b = G.boss, r = b.planRule, out = [];
  for (let i = 0; i < 6; i++) {
    F.setTime(b.planTicks.rageAt + 0.05);
    F.tickFrames(1, 0.02);
    const st = F.bossPlan();
    out.push({ n: st.rageN, dmgMul: st.dmgMul, spdMul: st.spdMul });
  }
  return { r: r, first: out[0], last: out[out.length - 1] };
});
ok(rage.first.n === 1 && Math.abs(rage.first.dmgMul - (1 + rage.r.dmg)) < 0.01, 'rage: first stack adds dmg', rage);
ok(rage.last.n === rage.r.max && Math.abs(rage.last.dmgMul - (1 + rage.r.max * rage.r.dmg)) < 0.01 && Math.abs(rage.last.spdMul - (1 + rage.r.max * rage.r.spd)) < 0.01, 'rage: caps at max stacks', rage.last);

await setup('yelang', 100000);
const wr = await page.evaluate(() => {
  const F = window.__FR, G = F.G, b = G.boss, r = b.planRule;
  b.ward = 5; b.wardT = 0;
  const brk = F.hitBoss(500);
  const p1 = F.bossPlan();
  F.tickFrames(40, 0.05);
  const p2 = F.bossPlan();
  F.setTime(p1.wardLock + 0.05);
  F.tickFrames(25, 0.05);
  const p3 = F.bossPlan();
  return { r: r, broke: brk.broke, lock: p1.wardLock, time0: p1.time, breakN: p1.pstat.break, w0: p1.ward, w2: p2.ward, w3: p3.ward, time2: p2.time, wantLock: p1.time + r.lockSec };
});
ok(wr.broke && wr.breakN === 1 && Math.abs(wr.lock - wr.wantLock) < 0.1, 'wardregen: break counted, regen locked for lockSec', wr);
ok(wr.w2 === 0 && wr.w3 > 0, 'wardregen: no refill during lock, refills after', wr);

await setup('xuese', 100000);
const th = await page.evaluate(() => {
  const F = window.__FR, G = F.G, b = G.boss, r = b.planRule, p = G.player;
  b.ward = 0; b.wardT = 0;
  F.setTime(b.planTicks.thornAt + 0.05);
  F.tickFrames(1, 0.02);
  const st = F.bossPlan();
  F.setGod(false);
  p.iv = 0; p.hp = p.maxhp;
  const hp0 = p.hp;
  F.hitBoss(500);
  const hp1 = p.hp;
  p.iv = 0;
  F.hitBoss(500, { noVuln: true });
  const hp2 = p.hp;
  return { r: r, till: st.thornTill, time: st.time, hp0: hp0, hp1: hp1, hp2: hp2 };
});
ok(th.till > th.time && th.hp1 < th.hp0 - 0.5, 'thorns: active window reflects damage to player', th);
ok(Math.abs(th.hp2 - th.hp1) < 0.001, 'thorns: noVuln counter does not trigger reflect', th);

await setup('mishi', 100000);
const bond = await page.evaluate(() => {
  const F = window.__FR, G = F.G, b = G.boss, r = b.planRule;
  b.ward = 0; b.wardT = 0;
  G.enemies.length = 0;
  const sk = b.kit.skills;
  let si = -1;
  for (let i = 0; i < sk.length; i++) if (sk[i].fx === 'summon') { si = i; break; }
  if (si < 0) return { noSkill: true };
  b.cds = {};
  sk.forEach((s, i) => { b.cds[i] = i === si ? 0 : 9999; });
  b.pending = null;
  for (let k = 0; k < 40 && F.bossPlan().bondMinions === 0; k++) F.tickFrames(1, 0.05);
  G.enemies.forEach(e => { if (e.summonedBy === b._id) { e.maxhp = 1e9; e.hp = 1e9; } });
  F.tickFrames(1, 0.02);
  b.planTicks.openT = 0; b.planTicks.openMul = 1;
  const st1 = F.bossPlan();
  const closed = F.hitBoss(500);
  G.enemies.forEach(e => { if (e.summonedBy === b._id) { e._dead = true; e.hp = 0; } });
  F.tickFrames(1, 0.02);
  const st2 = F.bossPlan();
  const open = F.hitBoss(500);
  return { r: r, minions: st1.bondMinions, closed: closed.dealt, open: open.dealt, ratio: open.dealt / closed.dealt, want: r.open / r.keep, openT: st2.openT, openMul: st2.openMul, time: st2.time };
});
ok(bond.minions > 0 && bond.openMul === bond.r.open && bond.openT > bond.time, 'bond: minions clear opens window', bond);
ok(Math.abs(bond.ratio - bond.want) < 0.03, 'bond: kept while minions live, full + bonus after clear', bond);

await setup('luxiong', 1000);
const intr = await page.evaluate(() => {
  const F = window.__FR, G = F.G, b = G.boss, r = b.planRule;
  b.ward = 0; b.wardT = 0;
  const lead = { pillar: 1, sweep: 1, nova: 1, rain: 1, trap: 1, spike: 1, beam: 1 };
  const sk = b.kit.skills;
  let si = -1;
  for (let i = 0; i < sk.length; i++) if (lead[sk[i].fx]) { si = i; break; }
  if (si < 0) return { noSkill: true };
  b.cds = {};
  sk.forEach((s, i) => { b.cds[i] = i === si ? 0 : 9999; });
  b.pending = null;
  F.tickFrames(1, 0.02);
  const p1 = F.bossPlan();
  const baseTele = sk[si].tele === undefined ? 0.5 : sk[si].tele;
  let hits = 0;
  while (F.bossPlan().pending && hits < 80) {
    F.hitBoss(b.maxhp * 0.002);
    hits++;
  }
  const p2 = F.bossPlan();
  return { r: r, fx: sk[si].fx, baseTele: baseTele, p1: p1.pending, expectT: +(baseTele + r.teleAdd).toFixed(2), hits: hits, after: p2.pending, stun: p2.stun, openT: p2.openT, openMul: p2.openMul, time: p2.time, pstat: p2.pstat };
});
ok(intr.p1 && intr.p1.inter === true && Math.abs(intr.p1.t - intr.expectT) < 0.03, 'interrupt: lead cast gets longer tell and is breakable', intr);
ok(intr.after === null && intr.stun > 0 && intr.pstat.interrupt === 1 && intr.openT > intr.time && intr.openMul === intr.r.open, 'interrupt: windup damage breaks cast + stuns + opens', intr);

await setup('yanjia', 1000);
const sw = await page.evaluate(() => {
  const F = window.__FR, G = F.G, b = G.boss, r = b.planRule, p = G.player;
  b.ward = 0; b.wardT = 0;
  F.setTime(b.planTicks.swiftAt - 0.01);
  F.tickFrames(2, 0.02);
  const st = F.bossPlan();
  return { r: r, distToPlayer: Math.round(Math.hypot(b.x - p.x, b.y - p.y)), openT: st.openT, openMul: st.openMul, time: st.time };
});
ok(Math.abs(sw.distToPlayer - sw.r.dist) < 40 && sw.openMul === sw.r.open && sw.openT > sw.time, 'swift: blinks to dist and lands with opens window', sw);

console.log('\n== live: badge / loot / save ==');
await enter('yanwu');
const bg = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.setGod(true);
  F.boss(); F.tickFrames(2, 0.01);
  const b = G.boss;
  const c = b.plan.b;
  const pool = b.plan.loot;
  const lootBefore = G.loot.length;
  const i0 = F.info();
  F.killBoss();
  const pend = F.badgePending();
  const newMats = G.loot.slice(lootBefore).filter(x => x.mat && x.item).map(x => x.item.id);
  const fin = F.finishMapNow();
  const i1 = F.info();
  const b1 = F.badges();
  const dom1 = (document.getElementById('victoryLoot') || {}).innerHTML || '';
  F.enterMap('yanwu', 'easy');
  for (let i = 0; i < 16 && G.state === 'dialog'; i++) F.skipStory();
  F.setGod(true);
  F.boss(); F.tickFrames(2, 0.01);
  F.killBoss();
  F.finishMapNow();
  const i2 = F.info();
  const b2 = F.badges();
  const dom2 = (document.getElementById('victoryLoot') || {}).innerHTML || '';
  return { c: c, pool: pool, pend: pend, newMats: newMats, finState: fin.state, i0: { stones: i0.stones, inv: i0.inventory[c.mat[0]] || 0 }, i1: { stones: i1.stones, inv: i1.inventory[c.mat[0]] || 0 }, b1: b1, dom1Badge: dom1.indexOf('破法') >= 0 && dom1.indexOf(c.l) >= 0, i2: { stones: i2.stones, inv: i2.inventory[c.mat[0]] || 0 }, b2: b2, dom2Repeat: dom2.indexOf('已领过') >= 0 };
});
ok(bg.pend && bg.pend.ok === true, 'badge: noHit achieved on clean kill', bg.pend);
ok(bg.pend && bg.pend.loot && bg.pend.loot.length === 3 && bg.pend.loot.every(id => bg.pool.indexOf(id) >= 0) && bg.pend.loot.every(id => bg.newMats.indexOf(id) >= 0), 'guaranteed loot: 3 mats from own pool', { loot: bg.pend && bg.pend.loot, pool: bg.pool, newMats: bg.newMats });
ok(bg.finState === 'victory' && bg.b1.yanwu && bg.b1.yanwu.l === bg.c.l && bg.b1.yanwu.st === bg.c.st && bg.b1.yanwu.mat === bg.c.mat[0], 'badge: first clear grants and records', bg.b1);
ok(bg.i1.stones >= bg.i0.stones + bg.c.st && bg.i1.inv >= bg.i0.inv + bg.c.mat[1] && bg.dom1Badge, 'badge: stones + mat granted and shown', { i0: bg.i0, i1: bg.i1, dom1Badge: bg.dom1Badge });
ok(bg.dom2Repeat && bg.i2.stones === bg.i1.stones && bg.i2.inv === bg.i1.inv && Object.keys(bg.b2).length === Object.keys(bg.b1).length, 'badge: replay does not pay twice', { dom2Repeat: bg.dom2Repeat, i1: bg.i1, i2: bg.i2 });

await page.reload();
await page.waitForFunction(() => !!window.__FR, null, { timeout: 15000 });
const sv = await page.evaluate(() => {
  const F = window.__FR;
  return { badges: F.badges(), hasKey: F.saveDefaultKeys().indexOf('bossBadges') >= 0 && F.saveKeys().indexOf('bossBadges') >= 0, cleared: F.info().cleared.indexOf('yanwu') >= 0 };
});
ok(sv.hasKey && sv.badges.yanwu && sv.badges.yanwu.l === bg.c.l, 'save: bossBadges round-trips through loadSave', sv);
console.log('\n== live: extraBoss (continuation) ==');
await enter('houshan');
const ex1 = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.setGod(true); G.bonus.crit = -1e9;
  // 煞气跨档会弹顿悟面板把主循环冻在 levelup（random 前序累积导致偶发）：计时前先把它点掉
  const clearLu = () => {
    for (let g = 0; g < 8 && G.state === 'levelup'; g++) {
      if (F.insightAuto && F.insightAuto()) continue;
      const c = document.querySelector('#levelup .card');
      if (c) c.click(); else break;
    }
  };
  F.boss(); F.tickFrames(2, 0.01);
  clearLu();
  const freeze = () => { if (G.boss && G.boss.kit) { G.boss.cds = {}; G.boss.kit.skills.forEach((s, i) => { G.boss.cds[i] = 9999; }); G.boss.pending = null; } };
  freeze();
  const mainNm = G.boss.name;
  F.hitBoss(G.boss.hp + 1);   // 主线倒下 -> onBossDead 接续战 extraBoss
  G.hitStop = 0; F.tickFrames(1, 0.02);
  clearLu();
  freeze();
  const st = F.bossPlan();
  const list0 = F.badgeList();
  F.setTime(G.boss.planTicks.rageAt + 0.05);
  F.tickFrames(1, 0.02);
  clearLu();
  const st2 = F.bossPlan();
  return { mainNm: mainNm, now: G.boss && G.boss.name, role: G.boss && G.boss.planRole, st: st && { r: st.r, tag: st.tag, c: st.c }, list0: list0.map(x => ({ name: x.name, role: x.role, key: x.key, ok: x.ok })), rageN: st2.rageN, dmgMul: st2.dmgMul, r2: st2.rule };
});
ok(ex1.mainNm === '狼妖' && ex1.now === '山贼头目' && ex1.role === 'extra' && ex1.st && ex1.st.r === 'rage', 'extraBoss: spawns after main with its own plan attached', ex1);
ok(ex1.list0.length === 1 && ex1.list0[0].role === 'main' && ex1.list0[0].key === 'houshan', 'extraBoss: main badge stays in ledger after extra spawns', ex1.list0);
ok(ex1.rageN === 1 && Math.abs(ex1.dmgMul - (1 + ex1.r2.dmg)) < 0.01, 'extraBoss: its rage rule ticks for real', ex1);
const ex2 = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  G.boss.pstat.parry = 1;      // 满足该只彩头（弹反 1 次）
  F.killBoss();
  G.hitStop = 0;
  const pend = F.badgePending();
  F.finishMapNow();
  const list = F.badgeList();
  const badges = F.badges();
  const dom = (document.getElementById('victoryLoot') || {}).innerHTML || '';
  return { pend: pend && { name: pend.name, role: pend.role, key: pend.key, ok: pend.ok, loot: pend.loot.length }, list: list.map(x => ({ name: x.name, role: x.role, key: x.key, ok: x.ok, claimed: !!x.claimed })), badgeKeys: Object.keys(badges), domExtra: dom.indexOf('刀下留人') >= 0 && dom.indexOf('山贼头目') >= 0 };
});
ok(ex2.pend && ex2.pend.name === '山贼头目' && ex2.pend.role === 'extra' && ex2.pend.key === 'houshan#山贼头目' && ex2.pend.ok === true && ex2.pend.loot === 3, 'extraBoss: its own badge condition and 3-mat guaranteed loot settle on death', ex2.pend);
ok(ex2.list.length === 2 && ex2.list[1].claimed === true && ex2.badgeKeys.indexOf('houshan') >= 0 && ex2.badgeKeys.indexOf('houshan#山贼头目') >= 0, 'extraBoss: first clear grants both main and extra badges under separate keys', ex2);
ok(ex2.domExtra, 'extraBoss: victory panel lists the extra badge by name', { domExtra: ex2.domExtra });

console.log('\n== live: coBoss (same-field rivals) ==');
await enter('xutian');
const co1 = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.setGod(true); G.bonus.crit = -1e9;
  F.boss(); F.tickFrames(2, 0.01);
  if (G.boss && G.boss.kit) { G.boss.cds = {}; G.boss.kit.skills.forEach((s, i) => { G.boss.cds[i] = 9999; }); G.boss.pending = null; }
  const plans = F.coPlans();
  return { boss: G.boss.name, plans: plans.map(p => ({ name: p.name, role: p.role, r: p.r, tag: p.tag, c: p.c, hp: p.hp })) };
});
ok(co1.plans.length === 2 && co1.plans[0].role === 'co' && co1.plans[0].name === '蛮胡子' && co1.plans[0].r === 'armor' && co1.plans[1].name === '万天明' && co1.plans[1].r === 'interrupt', 'coBoss: rivals spawn with own plans (蛮胡子 armor / 万天明 interrupt)', co1);
await page.waitForFunction(() => {
  const el = document.getElementById('bosstip');
  return !!(el && el.textContent && el.textContent.indexOf('同场') >= 0);
}, null, { timeout: 3000 }).catch(() => {});
const tipCo = await page.evaluate(() => ({ tip: (document.getElementById('bosstip') || {}).textContent || '' }));
ok(tipCo.tip.indexOf('同场') >= 0 && tipCo.tip.indexOf('蛮胡子') >= 0 && tipCo.tip.indexOf('铁壁') >= 0, 'coBoss: HUD tip lists same-field rival + its rule tag', tipCo);
const coArm = await page.evaluate(() => {
  const F = window.__FR, G = F.G, e = G.enemies.find(x => x.name === '蛮胡子');
  if (!e) return { none: true };
  if (G.parry) { G.parry.vulnT = 0; G.parry.vulnE = null; }
  G.edgeT = 0; F.setTime(0);
  e.planTicks.openT = 0; e.planTicks.openMul = 1;
  e.ward = 0; e.wardT = 0;
  const closed = F.hitCo('蛮胡子', 500);
  e.ward = 20; e.wardT = 0;
  const broke = F.hitCo('蛮胡子', 500);
  const open = F.hitCo('蛮胡子', 500);
  return { r: e.planRule, tag: e.planRule.tag, closed: closed.dealt, broke: broke.broke, open: open.dealt, ratio: open.dealt / closed.dealt, want: e.planRule.open * 1.35 / e.planRule.keep, pstat: e.pstat };
});
ok(coArm.broke === true && coArm.pstat.break === 1 && Math.abs(coArm.ratio - coArm.want) < 0.03, 'coBoss: armor keep / break-opens / full+bonus applies per entity', coArm);
const co2 = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  const e = G.enemies.find(x => x.name === '蛮胡子');
  if (e) e.pstat.parry = 2;
  const k = F.killCo('蛮胡子');
  F.finishMapNow();
  const list = F.badgeList();
  const badges = F.badges();
  const dom = (document.getElementById('victoryLoot') || {}).innerHTML || '';
  return { k: k, list: list.map(x => ({ name: x.name, role: x.role, key: x.key, ok: x.ok, loot: x.loot.length, claimed: !!x.claimed })), badgeKeys: Object.keys(badges), dom: dom.indexOf('金鳞不乱') >= 0 && dom.indexOf('蛮胡子') >= 0 };
});
ok(co2.k && co2.k.dead === true && co2.list.length === 1 && co2.list[0].key === 'xutian#蛮胡子' && co2.list[0].ok === true && co2.list[0].loot === 2 && co2.list[0].claimed === true, 'coBoss: death evaluates badge, drops 2 mats, claims under map#name', co2.list);
ok(co2.badgeKeys.indexOf('xutian#蛮胡子') >= 0 && co2.dom, 'coBoss: badge recorded in save and shown in victory panel', { badgeKeys: co2.badgeKeys, dom: co2.dom });

console.log('\n== live: outroBoss / chaseBoss ==');
await enter('yanjia');
const ob = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.setGod(true); G.bonus.crit = -1e9;
  const cfg = G.map.outroBoss && G.map.outroBoss.boss;
  const r = F.spawnPlanBoss(cfg, 'outro');
  G.hitStop = 0; F.tickFrames(2, 0.01);
  if (G.boss && G.boss.kit) { G.boss.cds = {}; G.boss.kit.skills.forEach((s, i) => { G.boss.cds[i] = 9999; }); G.boss.pending = null; }
  const st = F.bossPlan();
  const role = G.boss && G.boss.planRole;
  F.killBoss();
  G.hitStop = 0;
  F.finishMapNow();
  const badges = F.badges();
  return { cfg: cfg && cfg.name, r: r, st: st && { r: st.r, tag: st.tag, c: st.c }, role: role, badgeKeys: Object.keys(badges) };
});
ok(ob.cfg === '鬼灵门少主·王蝉·血云追袭' && ob.r && ob.r.role === 'outro' && ob.role === 'outro' && ob.st && ob.st.r === 'rage', 'outroBoss: 血云追袭 spawns with its own plan and role', ob);
ok(ob.badgeKeys.indexOf('yanjia#鬼灵门少主·王蝉·血云追袭') >= 0, 'outroBoss: its badge claims under map#name on clear', ob.badgeKeys);

await enter('huanglong');
const ch1 = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.setGod(true); G.bonus.crit = -1e9;
  F.setTime(45); F.tickFrames(3, 0.02);
  const plans = F.coPlans();
  return { plans: plans.map(p => ({ name: p.name, role: p.role, r: p.r, tag: p.tag, c: p.c })) };
});
ok(ch1.plans.length === 1 && ch1.plans[0].role === 'chase' && ch1.plans[0].name === '仲神师·化身甲' && ch1.plans[0].r === 'swift', 'chaseBoss: 追兵 spawns on timer with own plan (swift)', ch1);
const ch2 = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  const e = G.enemies.find(x => x && x.plan && x.planRole === 'chase');
  if (!e) return { none: true };
  F.setTime(e.planTicks.swiftAt - 0.01); F.tickFrames(2, 0.02);
  const p = F.coPlans().find(x => x.name === e.name);
  return { dist: Math.round(Math.hypot(e.x - G.player.x, e.y - G.player.y)), openT: p && p.openT, openMul: p && p.openMul, time: p && p.time, want: e.planRule };
});
ok(!ch2.none && ch2.openT > ch2.time && ch2.openMul === ch2.want.open && Math.abs(ch2.dist - ch2.want.dist) < 40, 'chaseBoss: its swift rule blinks and opens a vulnerability window', ch2);

ok(errors.length === 0, 'no page errors during boss plan run', errors.slice(0, 3));
console.log('\n' + (fail === 0 ? 'PASS' : 'FAIL') + ' boss-plan: ' + pass + ' passed, ' + fail + ' failed');
if (fail) console.log(fails.join('\n'));
await browser.close();
process.exit(fail ? 1 : 0);

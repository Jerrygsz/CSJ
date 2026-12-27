// Battle subtitle gate (AG): every combat map (combat / boss / chase) has its own
// canon subtitle set (BATTLE_SUBS in js/battlesub.js) — core events / original lines /
// narration / classic quotes / boss quotes keyed by battle phase (open / mid / boss /
// extra / phase2 / break / chase / escape / kill / clear). The bottom #bsub bar is the
// only combat subtitle surface; old combat banners were removed. Static wiring + data
// coverage + live switching through window.__FR.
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
const subPath = join(root, 'js/battlesub.js');
const subSrc = fs.existsSync(subPath) ? fs.readFileSync(subPath, 'utf8') : '';

console.log('== static wiring ==');
ok(subSrc.length > 0 && /window\.BATTLE_SUBS\s*=\s*\{/.test(subSrc), 'js/battlesub.js exists and exports window.BATTLE_SUBS');
const iSub = html.indexOf('js/battlesub.js'), iGame = html.indexOf('js/game.js');
ok(iSub > 0 && iGame > 0 && iSub < iGame, 'battlesub.js loaded before game.js', { iSub, iGame });
ok(/id="bsub"[^>]*aria-live="polite"/.test(html) && /class="bsub-head"/.test(html) && /class="bsub-who"/.test(html) && /class="bsub-ref"/.test(html) && /class="bsub-t"/.test(html) && /class="bsub-note"/.test(html), '#bsub DOM (who / ref / text / note) present in index.html');
ok(/#bsub\s*\{[\s\S]*?position:\s*absolute[\s\S]*?pointer-events:\s*none/.test(css) && /#bsub\.on\s*\{[\s\S]*?display:\s*block/.test(css) && /@keyframes bsubIn\s*\{/.test(css), 'CSS: absolute pointer-events:none bar + .on state + bsubIn animation');
ok(/body\[data-skin="guigu"\] #bsub\s*\{[\s\S]*?rgba\(244,241,232/.test(css) && /body\[data-skin="guigu"\] #bsub\.boss \.bsub-t\s*\{/.test(css) && /body\[data-skin="guigu"\] #bsub \.bsub-note\s*\{/.test(css), 'CSS: guigu paper skin overrides for #bsub (bar / boss quote / note)');
ok(/body\.break-omen-on #bsub/.test(css) && /body\.parry-drag #bsub\s*\{\s*display:\s*none;\s*\}/.test(css), 'CSS: hidden during break-omen / parry drag');
ok(/function bsubData\(/.test(g) && /function bsubPickIdx\(/.test(g) && /function bsubRender\(/.test(g) && /function battleSub\(/.test(g) && /function bsubNote\(/.test(g) && /function bsubTick\(/.test(g) && /function resetBattleSub\(/.test(g), 'engine functions present in game.js');
ok(/bsubTick\(dt\);/.test(g) && /resetBattleSub\(\);/.test(g), 'bsubTick wired in update() and resetBattleSub in resetRun()');
ok(/if \(elBsub && elBsub\.classList\.contains\('on'\) && G\.state !== 'play' && G\.state !== 'down'\) bsubHide\(\);/.test(g), 'frame entry hides #bsub outside play/down');
ok(/battleSub\('open', \{ note: _tb \}\)\) banner\(_tb\);/.test(g), 'modeRun / trial start uses battleSub(open) with banner fallback');
ok(/if \(!noSub\) battleSub\(\(_planRole === 'extra'\) \? 'extra' : 'boss', \{ boss: cfg\.name \}\);/.test(g), 'boss spawn fires boss / extra subtitle');
ok(/battleSub\('chase', \{ boss: c\.name \}\);/.test(g) && /battleSub\('escape', \{ note: '追兵已远 · 脱身' \}\);/.test(g), 'chase spawn and escape fire their subtitles');
ok(/battleSub\('phase2', \{ boss: b\.name, note:/.test(g) && /battleSub\('break', \{ boss: b\.name, note:/.test(g), 'phase2 and break-cast fire their subtitles');
ok(/battleSub\('kill', \{ boss: name, note:/.test(g) && /battleSub\('extra', \{ boss: cfg\.name \}\)/.test(g) && /battleSub\('clear', \{ note: winTxt \}\)/.test(g), 'kill / extra / clear fire their subtitles');
const legacy = g.match(/banner\([^\n]*(⚔[^'\n]*现身|⚠ 二阶段|断招 ·|已伏诛|追兵已近|狂性大发|反噬护体|孤立无援)/g) || [];
ok(legacy.length === 0, 'old combat banners removed (no legacy combat lines passed to banner())', legacy.slice(0, 5));
ok(/bsub\(\)\s*\{/.test(g) && /bsubFire\(ev, bossName\)/.test(g) && /bsubNote\(text\)\s*\{/.test(g) && /bsubHide\(\)\s*\{/.test(g), '__FR probes bsub / bsubFire / bsubNote / bsubHide exposed');
ok(!/\uFFFD/.test(subSrc), 'battlesub.js has no replacement-char mojibake');
// AG 补：旧战斗时段 banner()/notify() 全部收口到字幕条小字（境界压制 / 境界进阶 / 小境界关口 /
// 三选一卡反馈 / 祭炼 / 自动战斗开关 / 进图提示 / 际遇 / 灵宠 / 快速栏提示）
ok(/const stB = G\.state === 'play' \|\| G\.state === 'down' \|\| G\.state === 'levelup' \|\| G\.state === 'pause'/.test(g), 'bsubNote gates on battle states and falls back to banner otherwise');
ok(/bsubNote\('境界压制 · 此间妖物遁速与施法皆慢半拍', 3200\)/.test(g) && /bsubNote\('境界 · ' \+ curRealmName\(\)/.test(g) && /bsubNote\('修为已至 ' \+ mn\.realm \+ ' 关口/.test(g) && /if \(!silent\) bsubNote\(text, 3600\)/.test(g), 'rank pressure / realm / minor-gate / realm-layer notices go to subtitle notes');
ok(/bsubNote\(c\.name \+ ' · 本局生效'\)/.test(g) && /bsubNote\(c\.name \+ ' · 已运起'\)/.test(g) && /bsubNote\('祭炼 ' \+ c\.name/.test(g) && /bsubNote\('清场 · ' \+ n/.test(g), 'insight/refine card feedback goes to subtitle notes');
ok(/bsubNote\('自动战斗 · 开启[^\n]*\)/.test(g) && /bsubNote\('际遇 · ' \+ def\.name\)/.test(g) && /bsubNote\('灵润 · 绿液入土/.test(g) && /bsubNote\(\(d \? d\.name : '灵宠'\) \+ ' 长进/.test(g), 'auto toggle / encounter / map-entry / pet notices routed to subtitle notes');
ok(!/banner\('境界压制|banner\('自动战斗|banner\('际遇 · |banner\('境界 · |banner\('灵润|banner\('修为已至 ' \+ mn|banner\('清场 · |banner\('祭炼 ' \+ c\.name/.test(g), 'legacy battle-time banner() calls removed at those sites');
ok(/bsubNote\('未佩护体法宝/.test(g) && /bsubNote\('共斗默契/.test(g) && /bsubNote\('队友开了支线/.test(g) && /bsubNote\('袋中无回血丹药/.test(g) && /bsubNote\('此格空着/.test(g), 'parry / coop / quick-bar prompts during battle go to subtitle notes');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto('file://' + join(root, 'index.html') + '?test=1&bsubgate=1');
await page.waitForFunction(() => !!window.__FR, null, { timeout: 15000 });

console.log('\n== data: 83 combat maps x canon cues ==');
const data = await page.evaluate(() => {
  const S = window.BATTLE_SUBS || {};
  const maps = window.MAPS || [];
  const combat = maps.filter(m => m.type === 'combat' || m.type === 'boss' || m.type === 'chase');
  const ids = combat.map(m => m.id);
  const keys = Object.keys(S);
  const probs = [];
  const atN = {};
  let cues = 0;
  const whoBad = [], refBad = [];
  const AT = { open: 1, mid: 1, boss: 1, extra: 1, phase2: 1, break: 1, chase: 1, escape: 1, kill: 1, clear: 1 };
  const byId = {};
  for (const m of maps) byId[m.id] = m;
  for (const id of ids) {
    const arr = S[id];
    if (!arr) { probs.push('missing ' + id); continue; }
    if (!Array.isArray(arr) || arr.length < 10 || arr.length > 20) { probs.push('len ' + id + ' ' + (arr && arr.length)); continue; }
    const seen = {};
    const ats = {};
    for (const c of arr) {
      cues++;
      if (!c || !AT[c.at]) { probs.push('at ' + id + ' ' + (c && c.at)); continue; }
      ats[c.at] = (ats[c.at] || 0) + 1;
      atN[c.at] = (atN[c.at] || 0) + 1;
      if (typeof c.who !== 'string' || [...c.who].length < 2 || [...c.who].length > 5) probs.push('who ' + id);
      if (typeof c.ref !== 'string' || [...c.ref].length < 4 || [...c.ref].length > 30) probs.push('ref ' + id);
      if (typeof c.text !== 'string' || [...c.text].length < 4 || [...c.text].length > 60) probs.push('text-len ' + id + ' ' + (c.text && [...c.text].length));
      if (typeof c.text !== 'string' || /\uFFFD|[\x00-\x08\x0B-\x1F]/.test(c.text) || /\uFFFD/.test(c.who || '') || /\uFFFD/.test(c.ref || '')) probs.push('mojibake ' + id);
      if (seen[c.text]) probs.push('dup-text ' + id);
      seen[c.text] = 1;
      if (!/(^本图)/.test(c.ref || '') && !/第.+章/.test(c.ref || '')) refBad.push(id + ' ' + c.ref);
      if (c.who !== '旁白' && c.who !== '原著' && !/本图|第.+章/.test(c.ref || '')) whoBad.push(id + ' ' + c.who);
    }
    const m = byId[id] || {};
    if (!ats.open) probs.push('no-open ' + id);
    if (!ats.mid) probs.push('no-mid ' + id);
    if (!ats.clear) probs.push('no-clear ' + id);
    if (m.boss && !ats.boss) probs.push('no-boss ' + id);
    if (m.boss && !ats.kill) probs.push('no-kill ' + id);
    if ((m.chaseBoss || []).length && (!ats.chase || !ats.escape)) probs.push('no-chase-escape ' + id);
    if (!ats.mid || ats.mid < 6) probs.push('mid-pool ' + id + ' ' + (ats.mid || 0));
    for (const k in ats) if (k !== 'mid' && ats[k] > 2) probs.push('at-dup ' + id + ' ' + k + ' ' + ats[k]);
  }
  const extra = keys.filter(id => ids.indexOf(id) < 0);
  // 第127轮：全表去重复核 —— 图内近重复（去标点后公共子串 ≥ 8 字）、跨图同句（8-gram 命中）、纯拟声短句
  const norm = t => String(t || '').replace(/[“”‘’"'「」『』，。！？、；：…—\-\s（）()《》]/g, '');
  const lcs = (a, b) => {
    let best = 0, bi = 0; const m = a.length, n = b.length;
    let prev = new Uint16Array(n + 1), cur = new Uint16Array(n + 1);
    for (let i2 = 1; i2 <= m; i2++) {
      for (let j = 1; j <= n; j++) {
        if (a[i2 - 1] === b[j - 1]) { cur[j] = prev[j - 1] + 1; if (cur[j] > best) { best = cur[j]; bi = i2; } } else cur[j] = 0;
      }
      const t = prev; prev = cur; cur = t; cur.fill(0);
    }
    return { len: best, sub: a.slice(bi - best, bi) };
  };
  let nearWorst = 0, nearPair = null, over8 = 0, sfx = 0, cross = 0;
  const crossPair = [];
  const gmap = new Map();
  for (const id of ids) {
    const arr = S[id] || [], ns = arr.map(c => norm(c.text));
    for (let a = 0; a < ns.length; a++) {
      if (ns[a].length <= 10 && /^(?:轰|砰|噗|嗤|啪|呼啦|咔嚓|嗡|咻)/.test(ns[a])) sfx++;
      for (let b = a + 1; b < ns.length; b++) {
        const r = lcs(ns[a], ns[b]);
        if (r.len >= 8) over8++;
        if (r.len > nearWorst) { nearWorst = r.len; nearPair = { id, a: arr[a].text, b: arr[b].text, sub: r.sub }; }
      }
      for (let p = 0; p + 8 <= ns[a].length; p++) {
        const g = ns[a].slice(p, p + 8);
        const hit = gmap.get(g);
        if (!hit) gmap.set(g, { id, text: arr[a].text });
        else if (hit.id !== id) { cross++; if (crossPair.length < 4) crossPair.push([hit.text, arr[a].text, g]); }
      }
    }
  }
  const near = { over8, worst: nearWorst, pair: nearPair, sfx, cross, crossPair };
  return { combatN: ids.length, keys: keys.length, cues, atN, probs, extra, refBad: refBad.slice(0, 5), whoBad: whoBad.slice(0, 5), near };
});
ok(data.probs.length === 0, 'cue field / phase coverage checks clean for all combat maps', data.probs.slice(0, 10));
ok(data.combatN === 83 && data.keys === 83 && data.extra.length === 0, 'BATTLE_SUBS keys == the 83 combat/boss/chase maps', { combatN: data.combatN, keys: data.keys, extra: data.extra });
ok(data.cues === 930, '930 canon cues authored across 83 maps (467 base + 463 extra mid lines)', { cues: data.cues });
ok(data.atN.open === 83 && data.atN.mid === 546 && data.atN.clear === 83 && data.atN.boss === 81 && data.atN.kill === 81 && data.atN.chase === 2 && data.atN.escape === 2 && data.atN.phase2 === 48 && data.atN.break === 4, 'phase key counts (open 83 / mid 546 / clear 83 / boss 81 / kill 81 / phase2 48 / break 4 / chase 2 / escape 2)', data.atN);
ok(data.refBad.length === 0 && data.whoBad.length === 0, 'every cue cites a volume/chapter or marks 本图', { refBad: data.refBad, whoBad: data.whoBad });
ok(data.near.over8 === 0, 'no within-map near-duplicate cues (stripped common substring >= 8 chars)', { over8: data.near.over8, worst: data.near.worst, pair: data.near.pair });
ok(data.near.sfx === 0, 'no bare onomatopoeia-only cue left in the table', { sfx: data.near.sfx });
ok(data.near.cross === 0, 'no 8-char sentence fragment shared across two maps', data.near.crossPair);

async function enter(id) {
  return page.evaluate(({ id }) => {
    const F = window.__FR;
    F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
    F.enterMap(id, 'easy');
    for (let i = 0; i < 16 && F.G.state === 'dialog'; i++) F.skipStory();
    return { mid: F.G.mapId, state: F.G.state };
  }, { id });
}

console.log('\n== live: mishi (boss map) open -> boss -> phase2 -> break -> kill ==');
const en = await enter('mishi');
ok(en.mid === 'mishi' && en.state === 'play', 'mishi enters play', en);
await page.waitForTimeout(120);
const s1 = await page.evaluate(() => {
  const F = window.__FR;
  F.setGod(true); F.G.bonus.crit = -1e9;
  F.boss(); F.tickFrames(3, 0.05);
  const b = F.bsub();
  const el = document.getElementById('bsub');
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const data = (window.BATTLE_SUBS.mishi || []).filter(c => c.at === b.cur.ev);
  const match = data.some(c => c.text === b.cur.text && c.who === b.cur.who && c.ref === b.cur.ref);
  return { ev: b.cur && b.cur.ev, on: b.on, bossCls: b.boss, who: b.who, text: b.text, ref: b.ref, note: b.note, noteOn: b.noteOn,
    cur: b.cur, match, used: Object.keys(b.used).length,
    rect: { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }, vw: innerWidth, vh: innerHeight,
    pe: cs.pointerEvents, z: cs.zIndex, pos: cs.position };
});
ok(s1.on && s1.cur && s1.cur.ev === 'boss' && s1.match, 'entering a boss map fires the boss cue first (intro path) and DOM text == canon cue', s1.cur);
ok(s1.on && s1.who === s1.cur.who && s1.text === s1.cur.text && s1.ref === s1.cur.ref && s1.who.length > 0 && s1.text.length > 4, 'subtitle bar renders who / text / ref', { who: s1.who, text: s1.text, ref: s1.ref });
ok(s1.bossCls === (s1.cur.who !== '旁白' && s1.cur.who !== '原著'), 'boss class follows speaker (non-narrator gets gold quote style)', { bossCls: s1.bossCls, who: s1.cur.who });
ok(s1.rect.l >= -1 && s1.rect.r <= s1.vw + 1 && s1.rect.b <= s1.vh + 1 && s1.rect.t >= s1.vh * 0.5 && s1.rect.w <= s1.vw - 12, 'bar sits in the lower half, inside the 390px viewport', s1.rect);
ok(s1.pe === 'none' && s1.pos === 'absolute', 'bar never intercepts clicks (pointer-events none)', { pe: s1.pe, pos: s1.pos });

const s2 = await page.evaluate(() => {
  const F = window.__FR;
  F.phase2();
  const b = F.bsub();
  return { ev: b.cur && b.cur.ev, note: b.note, noteOn: b.noteOn, boss: F.info().boss };
});
ok(s2.ev === 'phase2' && s2.noteOn && s2.note.indexOf('二阶段') >= 0, 'phase2 fires phase2 cue + note line (二阶段 …)', s2);

const s3 = await page.evaluate(() => {
  const F = window.__FR;
  const r = F.bsubFire('break');
  const b = F.bsub();
  return { r, ev: b.cur && b.cur.ev, used: Object.keys(b.used).length };
});
ok(s3.r === true && s3.ev === 'break', 'break (断招破绽) switches to the break cue', s3);

const s4 = await page.evaluate(() => {
  const F = window.__FR;
  F.killBoss();
  const b = F.bsub();
  return { ev: b.cur && b.cur.ev, note: b.note, noteOn: b.noteOn, state: F.info().state };
});
ok(s4.ev === 'kill' && s4.noteOn && s4.note.indexOf('已伏诛') >= 0, 'boss death switches to kill cue + 已伏诛 note', s4);

console.log('\n== live: no subtitle repeats within one battle ==');
const nr = await page.evaluate(() => {
  const F = window.__FR;
  F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  F.enterMap('yanwu', 'easy');
  for (let i = 0; i < 16 && F.G.state === 'dialog'; i++) F.skipStory();
  F.setGod(true); F.G.bonus.crit = -1e9;
  F.tickFrames(2, 0.05);
  const evs = ['clear', 'kill', 'boss', 'phase2', 'break', 'extra', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid'];
  const texts = [];
  const b0 = F.bsub();
  if (b0.cur && b0.cur.text) texts.push(b0.cur.text);        // 开场那条已先上屏
  let distinct = true, stoppedAt = -1;
  for (let i = 0; i < evs.length; i++) {
    const r = F.bsubFire(evs[i]);
    if (!r) { stoppedAt = i; break; }
    const b = F.bsub();
    if (!b.cur || !b.cur.text || texts.indexOf(b.cur.text) >= 0) distinct = false;
    else texts.push(b.cur.text);
  }
  const arr = window.BATTLE_SUBS.yanwu || [];
  return { distinct, fired: texts.length, unique: new Set(texts).size, pool: arr.length, firstEv: b0.cur && b0.cur.ev,
    midPool: arr.filter(c => c.at === 'mid').length, used: Object.keys(F.bsub().used).length, stoppedAt };
});
ok(nr.firstEv === 'open' && nr.fired > 1, 'yanwu opens with the open cue then exercises every event type', nr);
ok(nr.distinct && nr.unique === nr.fired && nr.fired > 0, 'every cue fired inside one battle is distinct (never replays an earlier line)', nr);
ok(nr.fired === nr.pool && nr.used === nr.pool && nr.midPool >= 6, 'the whole pool exhausts once, then stops silent instead of repeating', nr);
ok((await page.evaluate(() => window.__FR.bsubFire('mid'))) === false, 'after the pool is exhausted battleSub returns false (no repeat loop)');

console.log('\n== live: two skins on #bsub ==');
const sk = await page.evaluate(() => {
  const F = window.__FR, el = document.getElementById('bsub');
  F.enterMap('yanwu', 'easy');
  for (let i = 0; i < 16 && F.G.state === 'dialog'; i++) F.skipStory();
  F.tickFrames(2, 0.05);
  const b = F.bsub();
  document.body.removeAttribute('data-skin');
  const a = getComputedStyle(el);
  const dark = { bg: a.backgroundColor + '|' + a.backgroundImage, color: getComputedStyle(el.querySelector('.bsub-t')).color };
  document.body.setAttribute('data-skin', 'guigu');
  const c = getComputedStyle(el);
  const guigu = { bg: c.backgroundColor + '|' + c.backgroundImage, color: getComputedStyle(el.querySelector('.bsub-t')).color, who: getComputedStyle(el.querySelector('.bsub-who')).color };
  document.body.removeAttribute('data-skin');
  return { ev: b.cur && b.cur.ev, on: b.on, dark, guigu, hasWho: b.who.length > 0 };
});
ok(sk.on && sk.ev === 'open' && sk.hasWho, 'yanwu (plain combat map) opens with the open cue', sk);
ok(sk.dark.bg !== sk.guigu.bg && sk.dark.color !== sk.guigu.color, 'guigu paper skin genuinely repaints bar + text', { dark: sk.dark, guigu: sk.guigu });

console.log('\n== live: time-driven mid / chase / escape ==');
const yw = await page.evaluate(() => {
  const F = window.__FR;
  F.setGod(true); F.G.bonus.crit = -1e9;
  F.tickFrames(2, 0.05);
  const a = F.bsub();
  F.setTime(9.2); F.tickFrames(1, 0.05);
  const b = F.bsub();
  return { a: a.cur && a.cur.ev, b: b.cur && b.cur.ev, midN: F.G.bsub.midN, used: Object.keys(b.used).length };
});
ok(yw.a === 'open' && yw.b === 'mid' && yw.midN === 2 && yw.used === 2, 'mid cue plays once clock passes 9s (after open, without repeating open)', yw);

await enter('huanglong');
const hl = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.setGod(true); G.bonus.crit = -1e9;
  F.tickFrames(2, 0.05);
  const a = F.bsub();
  F.setTime(43); F.tickFrames(3, 0.05);
  const b = F.bsub();
  const m = (window.MAPS || []).find(x => x.id === 'huanglong') || {};
  F.setTime((m.escapeAt || 60) + 0.5); F.tickFrames(3, 0.05);
  const c = F.bsub();
  return { a: a.cur && a.cur.ev, b: b.cur && b.cur.ev, c: c.cur && c.cur.ev, cNote: c.note, cNoteOn: c.noteOn, escapeAt: m.escapeAt };
});
ok(hl.a === 'open' && hl.b === 'chase', 'huanglong (chase map): open then chase cue when 仲神师 appears at 43s', hl);
ok(hl.c === 'escape' && hl.cNoteOn && hl.cNote.indexOf('脱身') >= 0, 'huanglong: escape cue + 追兵已远 · 脱身 note at escapeAt', hl);

console.log('\n== live: hide rules / banner still for non-combat ==');
const pz = await page.evaluate(() => {
  const F = window.__FR;
  F.enterMap('yanwu', 'easy');
  for (let i = 0; i < 16 && F.G.state === 'dialog'; i++) F.skipStory();
  F.setGod(true);
  F.tickFrames(2, 0.05);
  const a = F.bsub();
  return { ev: a.cur && a.cur.ev, on: a.on, state: F.pause() };
});
const pz2 = await page.evaluate(() => new Promise(res => {
  // 帧入口收起字幕条：等几个真实 rAF 帧（后台/无头下 rAF 会被节流，不能靠墙钟）
  let n = 0;
  function step() {
    n++;
    if (n < 8) { requestAnimationFrame(step); return; }
    const F = window.__FR, b = F.bsub();
    const out = { on: b.on, cur: b.cur, noteOn: b.noteOn };
    F.resume();
    res(out);
  }
  requestAnimationFrame(step);
}));
ok(pz.on && pz.state === 'pause' && pz2.on === false && pz2.cur === null, 'pausing hides the subtitle bar; no stale cue left', { pz, pz2 });

console.log('\n== live: no old #banner left in combat ==');
const clean = await page.evaluate(async () => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 30 && G.state === 'dialog'; i++) F.skipStory();
  F.setGod(true); G.bonus.crit = -1e9;
  const elB = document.getElementById('banner'), elS = document.getElementById('bsub');
  const seen = [], notes = [];
  const mo = new MutationObserver(() => {
    if (elB.style.display === 'block' && (G.state === 'play' || G.state === 'levelup' || G.state === 'down')) seen.push(G.state + '|' + elB.textContent);
  });
  mo.observe(elB, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  const mo2 = new MutationObserver(() => { const n = elS.querySelector('.bsub-note'); if (n && n.textContent) notes.push(n.textContent); });
  mo2.observe(elS, { childList: true, characterData: true, subtree: true });
  const flush = () => new Promise(r => setTimeout(r, 0));
  F.tickFrames(3, 0.05); await flush();
  const picks = [];
  for (let k = 0; k < 12; k++) {
    F.sha(99999); F.tickFrames(8, 0.05);
    if (G.state === 'levelup') { picks.push(F.autoPick()); await flush(); }   // 点完先让观察器收下选卡那句（功法觉醒 / 后续战况可能同帧改写同一行）
    F.tickFrames(4, 0.05); await flush();
    if (G.state !== 'play') break;
  }
  mo.disconnect(); mo2.disconnect();
  return { seen: [...new Set(seen)], notes: [...new Set(notes)], picks: picks.length, anyPick: picks.some(Boolean) };
}).catch(e => ({ err: String(e) }));
ok(clean && clean.err === undefined && clean.seen.length === 0, 'during battle play no legacy #banner pops (rank pressure / card pick / phase / kill all silent)', clean);
ok(clean && clean.anyPick && clean.notes.some(t => t.indexOf('本局生效') >= 0 || t.indexOf('已运起') >= 0) && clean.notes.some(t => t.indexOf('境界压制') >= 0), 'old banners now live as subtitle notes (境界压制 / 本局生效 …)', clean && clean.notes.slice(0, 8));

console.log('\n== live: hide rules / banner still for non-combat ==');
const nc0 = await page.evaluate(() => {
  const F = window.__FR;
  const m = (window.MAPS || []).find(x => !(x.type === 'combat' || x.type === 'boss' || x.type === 'chase'));
  F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  F.enterMap(m.id, 'easy');
  for (let i = 0; i < 16 && F.G.state === 'dialog'; i++) F.skipStory();
  F.tickFrames(2, 0.05);
  const fire = F.bsubFire('open');
  const a = F.bsub();
  const bn = F.bsubNote('非战斗提示');
  const el = document.getElementById('banner');
  const bsubOn = document.getElementById('bsub').classList.contains('on');
  const hid = F.bsubHide();
  return { mapId: m.id, type: m.type, fire, on: a.on, bn, bannerOn: !!(el && el.style.display === 'block'), bsubOn, hid };
});
ok(nc0.fire === false && nc0.on === false && nc0.bsubOn === false, 'non-combat map never fires battle subtitles', nc0);
ok(nc0.bn === false && nc0.bannerOn === true && nc0.hid === true, 'non-combat note falls back to the classic #banner', nc0);

const hd = await page.evaluate(() => {
  const F = window.__FR;
  const r = F.bsubHide();
  return { r, on: F.bsub().on };
});
ok(hd.r === true && hd.on === false, 'bsubHide clears the bar', hd);

ok(errors.length === 0, 'no page errors during battle subtitle run', errors.slice(0, 3));
console.log('\n' + (fail === 0 ? 'PASS' : 'FAIL') + ' battle-sub: ' + pass + ' passed, ' + fail + ' failed');
if (fail) console.log(fails.join('\n'));
await browser.close();
process.exit(fail ? 1 : 0);

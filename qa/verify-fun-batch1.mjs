// Fun batch 1 gate (20261219I): 天时异变 + 三关试炼 + 伏诛演出
// Weather: one rule-level omen per battle-map run (雷雨 / 血月 / 雾瘴 / 煞潮 / 妖王巡山) with
// real combat hooks (attr boost / enemy damage / enemy speed / sha gain / drops / elite timing)
// and a HUD tag + prefight line. Trials: three stars per battle map (通关 / 历练 / 破法) saved
// as best per map, shown on victory panel and world-map cards. Kill scene: main-boss death
// plays a ~1.6s ink-slash + 伏诛 seal + canon quote overlay without changing the ending flow.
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
const sw = fs.readFileSync(join(root, 'sw.js'), 'utf8');
const trPath = join(root, 'js/trials.js');
const trSrc = fs.existsSync(trPath) ? fs.readFileSync(trPath, 'utf8') : '';

console.log('== static wiring ==');
ok(trSrc.length > 0 && /window\.WEATHERS\s*=\s*\[/.test(trSrc) && /window\.trialMaskOf\s*=/.test(trSrc) && !/\uFFFD/.test(trSrc), 'js/trials.js exists, exports WEATHERS + trialMaskOf, no mojibake');
const ver = (html.match(/id="ver">v([^<]+)/) || [])[1] || '';
const vCount = (html.match(new RegExp('\\?v=' + ver, 'g')) || []).length;
ok(!!ver && vCount >= 40 && (html.match(new RegExp('v' + ver, 'g')) || []).length === 1, 'index.html version bumped (?v= entries + #ver)', { ver, vCount });
ok(new RegExp("const BUILD = '" + ver + "'").test(sw), 'sw.js BUILD matches page version', { ver });
const iTr = html.indexOf('js/trials.js'), iGame = html.indexOf('js/game.js');
ok(iTr > 0 && iGame > 0 && iTr < iGame, 'trials.js loaded before game.js', { iTr, iGame });
ok(/id="weatherTag"[^>]*aria-live="polite"/.test(html) && /id="buffrow"[^<]*<\/div>\s*<!-- 天时：/.test(html), '#weatherTag in topbar after #buffrow');
ok(/id="victoryTrial"/.test(html) && /id="killScene"[\s\S]*?class="ks-seal">伏诛<\/div>[\s\S]*?class="ks-name"[\s\S]*?class="ks-quote"/.test(html), '#victoryTrial + #killScene DOM present');
ok(/#weatherTag\s*\{[\s\S]*?display:\s*none/.test(css) && /#weatherTag\.on\s*\{[\s\S]*?display:\s*inline-flex/.test(css) && /body\[data-skin="guigu"\] #weatherTag/.test(css), 'CSS: weather tag hidden by default + .on + guigu skin');
ok(/#victoryTrial\s*\{[\s\S]*?display:\s*none/.test(css) && /#victoryTrial \.vt-star\.got/.test(css) && /body\[data-skin="guigu"\] #victoryTrial/.test(css), 'CSS: trial stars panel + got state + guigu skin');
ok(/#killScene\s*\{[\s\S]*?pointer-events:\s*none[\s\S]*?z-index:\s*calc\(var\(--z-banner\) \+ 1\)/.test(css) && /#killScene\.on\s*\{[\s\S]*?display:\s*block/.test(css) && /@keyframes ksSlash/.test(css) && /@keyframes ksBody/.test(css), 'CSS: kill scene overlay + animations');
ok(/function isBattleRunMap\(/.test(g) && /function weatherMod\(/.test(g) && /function weatherAttrBoost\(/.test(g) && /function renderWeather\(/.test(g), 'weather helpers present in game.js');
ok(/function trialGoalsFor\(/.test(g) && /function evalTrials\(/.test(g) && /function trialStarsHtml\(/.test(g) && /function renderVictoryTrials\(/.test(g), 'trial helpers present in game.js');
ok(/function killQuoteOf\(/.test(g) && /function killScenePlay\(/.test(g) && /function killSceneHide\(/.test(g), 'kill scene helpers present in game.js');
ok(/d \*= weatherAttrBoost\(atkAttr\)/.test(g) && /if \(G\.weather && G\.weather\.enemyDmg\) dmg \*= G\.weather\.enemyDmg/.test(g), 'weather hooks: attr boost in damageEnemy + enemy damage in hitPlayer');
ok(/pressureInfo\(\)\.spd \* weatherMod\('enemySpd'\)/.test(g) && /cfg\.spd \* \(dm\.spd \|\| 1\) \* weatherMod\('enemySpd'\)/.test(g) && /\(c\.spd \|\| 62\) \* \(curDiff\(\)\.spd \|\| 1\) \* weatherMod\('enemySpd'\)/.test(g), 'weather hooks: enemy speed on trash / boss / co-boss');
ok(/\* weatherMod\('shaGain'\)/.test(g) && /\* weatherMod\('dropMul'\)/.test(g) && /weatherMod\('stoneMul'\)/.test(g), 'weather hooks: sha gain / drop rate / stone count');
ok(/G\.weather && G\.weather\.eliteAtMul\) G\.nextEliteT = Math\.min\(G\.nextEliteT, Math\.round\(100 \* G\.weather\.eliteAtMul\)\)/.test(g), 'weather hook: elite timing from eliteAtMul');
ok(/G\.stats = \{ parry: 0, dmgTaken: 0, downs: 0, bossBreak: 0, eliteKills: 0 \}/.test(g), 'G.stats initialized per run');
ok(/pr\.type === 'tap' && G\.stats\) G\.stats\.parry\+\+/.test(g) && /G\.stats\.dmgTaken \+= taken/.test(g) && /G\.stats\.downs\+\+/.test(g) && /G\.stats\.bossBreak\+\+/.test(g), 'trial stats hooks: parry / damage taken / downs / boss break');
ok(/G\.trialResult = isBattleRunMap\(m\) \? evalTrials\(m, blocked\) : null/.test(g) && /renderVictoryTrials\(\);/.test(g) && /trialStarsHtml\(m\)/.test(g), 'trials evaluated in finishMap, rendered on victory + map cards');
ok(/killScenePlay\(name, killQuoteOf\(/.test(g) && /killSceneHide\(\);/.test(g), 'kill scene fired on main boss death and hidden on reset/victory');
ok(/trials: \{\}/.test(g) && /trials:\s*\(s\.trials && typeof s\.trials === 'object'/.test(g), 'save.trials present in defaultSave + loadSave');
ok(/weather\(\)\s*\{/.test(g) && /setWeather\(id\)\s*\{/.test(g) && /trialInfo\(\)\s*\{/.test(g) && /trialStats\(\)\s*\{/.test(g) && /rawHit\(dmg\)\s*\{/.test(g) && /killScene\(\)\s*\{/.test(g) && /weatherTag\(\)\s*\{/.test(g), '__FR probes for weather / trials / kill scene exposed');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto('file://' + join(root, 'index.html') + '?test=1&funbatch=1');
await page.waitForFunction(() => !!window.__FR, null, { timeout: 15000 });

console.log('\n== data: weathers + trial rules ==');
const data = await page.evaluate(() => {
  const W = window.WEATHERS || [];
  const ids = W.map(w => w.id);
  const fields = W.every(w => w.id && w.name && w.tag && w.short && w.desc && w.color);
  const maps = (window.MAPS || []).filter(m => m.type === 'combat' || m.type === 'boss' || m.type === 'chase');
  const fam = {}; const badFam = []; let badPar = 0, badGoal = 0;
  maps.forEach(m => {
    const f = window.trialFamilyOf(m);
    fam[f] = (fam[f] || 0) + 1;
    if (['boss', 'combat', 'mode', 'evade'].indexOf(f) < 0) badFam.push(m.id);
    if (!(window.trialParTimeOf(m) > 0)) badPar++;
    const go = window.trialGoalOf(m);
    if (!go || !go.name || !go.desc) badGoal++;
  });
  const story = (window.MAPS || []).find(m => m.type === 'story' && window.pickWeatherFor(m) !== null);
  const combat = (window.MAPS || []).find(m => m.type === 'combat');
  let picksOk = true;
  for (let i = 0; i < 24; i++) { const w = window.pickWeatherFor(combat); if (!w || ids.indexOf(w.id) < 0) picksOk = false; }
  const mk = (m, st, t) => window.trialMaskOf(m, st, t);
  const mBoss = maps.find(m => window.trialFamilyOf(m) === 'boss') || { type: 'boss', boss: { name: 'x' } };
  const mCombat = { type: 'combat' };
  const mMode = { type: 'combat', mode: { kind: 'survive', sec: 40 } };
  const mEvade = { type: 'chase', escapeAt: 80 };
  return {
    weatherN: W.length, idsUnique: new Set(ids).size === ids.length, fields,
    attr: (window.weatherById('thunder') || {}).attrBoost || {},
    mapsN: maps.length, fam, badFam, badPar, badGoal, storyBad: !!story, picksOk,
    masks: {
      bossFull: mk(mBoss, { parry: 1, dmgTaken: 0, downs: 0, bossBreak: 0 }, 20),
      bossNone: mk(mBoss, { parry: 0, dmgTaken: 5, downs: 0, bossBreak: 0 }, 200),
      bossBreak: mk(mBoss, { parry: 0, dmgTaken: 0, downs: 0, bossBreak: 1 }, 20),
      combat2: mk(mCombat, { parry: 2, dmgTaken: 0, downs: 0 }, 30),
      combatHurt: mk(mCombat, { parry: 2, dmgTaken: 10, downs: 0 }, 200),
      combat1: mk(mCombat, { parry: 1, dmgTaken: 0, downs: 0 }, 20),
      modeOk: mk(mMode, { parry: 0, dmgTaken: 0, downs: 0 }, 30),
      modeHurtLate: mk(mMode, { parry: 0, dmgTaken: 8, downs: 0 }, 200),
      modeDown: mk(mMode, { parry: 0, dmgTaken: 0, downs: 1 }, 20),
      evadeOk: mk(mEvade, { parry: 0, dmgTaken: 0, downs: 0 }, 200),
      fastTrain: mk(mCombat, { parry: 0, dmgTaken: 9, downs: 0 }, 30)
    }
  };
});
ok(data.weatherN === 5 && data.idsUnique && data.fields, '5 unique weathers with complete fields', data);
ok(data.attr.lei === 1.25 && !data.attr.thunder, 'thunder weather boosts lei (雷) by +25%', data.attr);
ok(data.mapsN === 83 && data.badFam.length === 0 && data.badPar === 0 && data.badGoal === 0, 'all 83 battle maps have a valid trial family / par time / goal', { n: data.mapsN, fam: data.fam, badFam: data.badFam, badPar: data.badPar, badGoal: data.badGoal });
ok(data.fam.boss > 0 && data.fam.mode > 0 && data.fam.evade > 0 && Object.keys(data.fam).every(k => ['boss', 'combat', 'mode', 'evade'].indexOf(k) >= 0), 'trial families assigned to battle maps (boss / mode / evade present; combat fallback verified below)', data.fam);
ok(!data.storyBad && data.picksOk, 'no weather on story maps; battle maps always draw a valid weather');
ok(data.masks.bossFull === 7 && data.masks.bossBreak === 7 && data.masks.bossNone === 1, 'boss trial mask: parry/break -> 7, none -> 1', data.masks);
ok(data.masks.combat2 === 7 && data.masks.combatHurt === 5 && data.masks.combat1 === 3, 'combat trial mask: parry×2 clean -> 7, hurt/late -> 5, parry×1 -> 3', data.masks);
ok(data.masks.modeOk === 7 && data.masks.modeHurtLate === 5 && data.masks.modeDown === 3 && data.masks.evadeOk === 7 && data.masks.fastTrain === 3, 'mode/evade: down loses goal star; hurt+late loses 历练; fast clear still earns it', data.masks);

console.log('\n== prefight weather + HUD tag ==');
const pf = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  F.prefight('mishi', 'easy');
  const txt = (document.getElementById('pfSub') || {}).textContent || '';
  const pw = G._pendingWeather;
  document.getElementById('pfGo').click();
  const w = F.weather(); const tag = F.weatherTag();
  return { txt, pw, w, tag, state: G.state };
});
ok(/天时 · /.test(pf.txt) && pf.pw && pf.pw.w, 'prefight panel shows the drawn 天时', pf);
ok(pf.w && pf.w.id === pf.pw.w && pf.tag && pf.tag.on && pf.tag.text.indexOf(pf.w.name) >= 0, 'entering the map keeps the prefight weather and lights the HUD tag', pf);

console.log('\n== weather combat hooks (live) ==');
const hooks = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  for (let i = 0; i < 20 && G.state === 'dialog'; i++) F.skipStory();
  F.setGod(true); G.bonus.crit = -1e9; G.spawnOff = true;
  F.tickFrames(2, 0.05);
  F.boss(); F.tickFrames(2, 0.05);
  F.padBoss(1000);
  G.boss.ward = 0; G.boss.wardMax = 0; G.boss.plan = null; G.boss.planRule = null;
  F.setWeather(null);
  const l0 = F.hitBoss(1000, { attr: 'lei' }).dealt, h0 = F.hitBoss(1000, { attr: 'huo' }).dealt;
  F.setWeather('thunder');
  const l1 = F.hitBoss(1000, { attr: 'lei' }).dealt, h1 = F.hitBoss(1000, { attr: 'huo' }).dealt;
  const thunderLei = +(l1 / l0).toFixed(3), thunderHuo = +(h1 / h0).toFixed(3);
  // enemyDmg via rawHit
  F.setGod(false); G.player.hp = G.player.maxhp; G.player.iv = 0;
  F.setWeather(null); const t0 = F.rawHit(100).taken;
  G.player.hp = G.player.maxhp; G.player.iv = 0;
  F.setWeather('bloodmoon'); const t1 = F.rawHit(100).taken;
  const dmgRatio = +(t1 / t0).toFixed(3);
  // shaGain (neutralize need so nothing is consumed by pending insight)
  F.setGod(true);
  const shaBefore = G.sha ? { v: G.sha.v, need: G.sha.need, pending: G.sha.pending } : null;
  if (G.sha) { G.sha.v = 0; G.sha.need = 1e9; G.sha.pending = 0; }
  F.setWeather(null); const s0 = F.sha(1).v;
  if (G.sha) { G.sha.v = 0; G.sha.need = 1e9; G.sha.pending = 0; }
  F.setWeather('fog'); const s1 = F.sha(1).v;
  const shaRatio = +(s1 / s0).toFixed(3);
  if (G.sha && shaBefore) { G.sha.v = shaBefore.v; G.sha.need = shaBefore.need; G.sha.pending = shaBefore.pending; }
  // enemy speed: same spawn under two weathers
  F.setWeather(null); F.clear(); F.spawn('wolf', 1); const sp0 = G.enemies[G.enemies.length - 1].spd;
  F.setWeather('fog'); F.clear(); F.spawn('wolf', 1); const sp1 = G.enemies[G.enemies.length - 1].spd;
  const spdRatio = +(sp1 / sp0).toFixed(3);
  F.clear();
  return { thunderLei, thunderHuo, dmgRatio, shaRatio, spdRatio };
});
ok(hooks.thunderLei === 1.25 && hooks.thunderHuo === 1, 'thunder weather: lei hit ×1.25, other attr unchanged', hooks);
ok(hooks.dmgRatio === 1.2, 'bloodmoon weather: incoming damage ×1.2', hooks);
ok(hooks.shaRatio === 1.35, 'fog weather: sha gain ×1.35', hooks);
ok(hooks.spdRatio === 1.08, 'fog weather: enemy speed ×1.08', hooks);

const bossW = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  G._pendingWeather = { id: 'mishi', w: 'beastking' };
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 20 && G.state === 'dialog'; i++) F.skipStory();
  return { w: F.weather(), nextEliteT: G.nextEliteT };
});
ok(bossW.w && bossW.w.id === 'beastking' && bossW.nextEliteT === 60, 'beastking weather pulls first elite to 60s', bossW);

console.log('\n== trials + kill scene (live run to victory) ==');
const run = await page.evaluate(async () => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 20 && G.state === 'dialog'; i++) F.skipStory();
  G.spawnOff = true; F.setGod(true); G.bonus.crit = -1e9;
  F.tickFrames(2, 0.05);
  // earn one real parry (god off briefly)
  F.setGod(false); G.player.iv = 0; G.player.hp = G.player.maxhp;
  const parryBefore = F.trialStats().parry;
  F.parryHitTest(60, -1);
  const parryAfter = F.trialStats().parry;
  F.setGod(true);
  F.boss(); F.tickFrames(2, 0.05);
  const bossName = (G.boss && G.boss.name) || '';
  F.killBoss();
  const ks = F.killScene();
  const st = F.G.state;
  const clearGate = () => {
    if (G.state === 'dialog') F.skipStory();
    else if (G.state === 'levelup') {
      if (!F.insightAuto()) { const c = document.querySelector('#levelup .card'); if (c) c.click(); }
    }
  };
  let guard = 0;
  for (let k = 0; k < 120; k++) {
    clearGate();
    F.tickFrames(4, 0.05);
    if (G.state === 'victory') break;
    guard++;
  }
  const info = F.trialInfo();
  const vt = document.getElementById('victoryTrial');
  const vtText = vt ? vt.innerText : '';
  const stateNow = G.state;
  const ksNow = F.killScene();
  F.worldmap();
  const card = document.querySelector('[data-map="mishi"] .mc-trials');
  return {
    parryBefore, parryAfter, bossName, ks, st, state: stateNow, info, guard,
    vt: { display: vt ? vt.style.display : null, text: vtText },
    ksAfter: ksNow,
    card: card ? card.textContent : null
  };
});
ok(run.parryBefore === 0 && run.parryAfter === 1, 'a real tap parry increments G.stats.parry', { before: run.parryBefore, after: run.parryAfter });
ok(run.ks && run.ks.on && run.ks.name === run.bossName && run.ks.quote.length > 0, 'main boss death plays kill scene with boss name + canon kill quote', { ks: run.ks, bossName: run.bossName });
ok(run.state === 'victory' && run.info.result && run.info.result.stars === 3 && run.info.result.mask === 7, 'run reaches victory with 3/3 trial stars (parry + no damage + clear)', { state: run.state, result: run.info.result });
ok(run.info.saved && run.info.saved.m === 7 && run.info.saved.bestT > 0, 'best trial mask persisted to save.trials[mishi]', run.info.saved);
ok(run.vt.display === 'block' && /三关试炼/.test(run.vt.text) && /通关/.test(run.vt.text) && /历练/.test(run.vt.text) && /破法/.test(run.vt.text), 'victory panel renders the three trial stars', run.vt);
ok(run.ksAfter && run.ksAfter.on === false, 'kill scene is hidden once victory panel shows', run.ksAfter);
ok(run.card && /试炼/.test(run.card) && /★★★/.test(run.card), 'world-map card shows earned trial stars (★★★)', run.card);

console.log('\n== non-battle map isolation ==');
const nb = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  F.enterMap('qixuan');
  for (let i = 0; i < 16 && G.state === 'dialog'; i++) F.skipStory();
  F.tickFrames(2, 0.05);
  return { w: F.weather(), tag: F.weatherTag(), info: F.trialInfo() };
});
ok(nb.w === null && nb.tag && nb.tag.on === false, 'story map draws no weather and hides the weather tag', nb);
ok(nb.info.result === null && nb.info.starsOn === false, 'story map has no trial result / panel', nb.info);

ok(errors.length === 0, 'no page errors during fun-batch run', errors.slice(0, 3));
console.log('\n' + (fail === 0 ? 'PASS' : 'FAIL') + ' fun-batch: ' + pass + ' passed, ' + fail + ' failed');
if (fail) console.log(fails.join('\n'));
await browser.close();
process.exit(fail ? 1 : 0);

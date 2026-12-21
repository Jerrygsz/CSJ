// Fun batch 2 gate (20261219J): 功法觉醒 + 流派共鸣 + 本命法相
// 功法觉醒：一门功法在本境界练到封顶（skillCapById）即质变，永久记入 save.awakens；
//   进攻型按施法形态改出手配置（分光 / 追魂 / 漫天 / 连锁 / 罡环 / 天罗 / 镇岳），被动型效果 ×1.5（圆满）。
// 流派共鸣：身上运转（含被动）同系满 3 门成一派（六系：剑鸣 / 雷动 / 煞渊 / 不灭 / 通玄 / 五行），
//   charmBonus 统一消费到 dmgMul / atkMul / critChance / armorRate / recalcMaxhp / gainSha。
// 本命法相：首通带首领的战斗图铸一尊（save.phases），每尊全伤害与气血 +1.5%（上限 +30%），
//   战斗中每 12 息现身一击；结算题一行 + 修行图卡小注。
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
const awPath = join(root, 'js/awaken.js');
const aw = fs.existsSync(awPath) ? fs.readFileSync(awPath, 'utf8') : '';

console.log('== static wiring ==');
ok(aw.length > 0 && /window\.AWAKEN_KINDS\s*=/.test(aw) && /window\.awakenPatch\s*=/.test(aw) && /window\.SCHOOLS\s*=/.test(aw) && /window\.resonancesOf\s*=/.test(aw) && !/\uFFFD/.test(aw), 'js/awaken.js exists with AWAKEN_KINDS / awakePatch / SCHOOLS / resonancesOf, no mojibake');
const ver = (html.match(/id="ver">v([^<]+)/) || [])[1] || '';
const vCount = (html.match(new RegExp('\\?v=' + ver, 'g')) || []).length;
ok(!!ver && vCount >= 41 && (html.match(new RegExp('v' + ver, 'g')) || []).length === 1, 'index.html version bumped (?v= entries + #ver)', { ver, vCount });
ok(new RegExp("const BUILD = '" + ver + "'").test(sw), 'sw.js BUILD matches page version', { ver });
const iAw = html.indexOf('js/awaken.js'), iTr = html.indexOf('js/trials.js'), iGame = html.indexOf('js/game.js');
ok(iAw > 0 && iTr > 0 && iGame > 0 && iTr < iAw && iAw < iGame, 'awaken.js loaded after trials.js and before game.js', { iTr, iAw, iGame });
ok(/id="weatherTag"[^>]*><\/div>\s*(?:<!--[^>]*-->\s*)?<div id="schoolTag"[^>]*aria-live="polite"/.test(html), '#schoolTag in topbar after #weatherTag');
ok(/<div id="victoryTrial"><\/div>\s*(?:<!--[^>]*-->\s*)?<div id="victoryPhase"><\/div>/.test(html), '#victoryPhase present after #victoryTrial');
ok(/#schoolTag\s*\{[\s\S]*?display:\s*none/.test(css) && /#schoolTag\.on\s*\{[\s\S]*?display:\s*inline-flex/.test(css) && /body\[data-skin="guigu"\] #schoolTag/.test(css), 'CSS: school tag hidden by default + .on + guigu skin');
ok(/#victoryPhase\s*\{[\s\S]*?display:\s*none/.test(css) && /#victoryPhase \.vp-head/.test(css) && /body\[data-skin="guigu"\] #victoryPhase/.test(css) && /\.mc-phase\s*\{/.test(css), 'CSS: victory phase line + map-card marker (+ guigu)');
ok(/function isAwakened\(/.test(g) && /function checkAwaken\(/.test(g) && /function checkAwakens\(/.test(g) && /function awakenAtk\(/.test(g), 'awaken helpers present in game.js');
ok(/function activeResonances\(/.test(g) && /function charmBonus\(/.test(g) && /function renderCharms\(/.test(g) && /function phaseCount\(/.test(g), 'resonance / charm helpers present in game.js');
ok(/function renderVictoryPhase\(/.test(g) && /function phaseCardHtml\(/.test(g) && /function doPhaseStrike\(/.test(g) && /function tickPhase\(/.test(g), 'phase helpers present in game.js');
ok(/e\.s\.effect\[field\] \* e\.lv \* \(isAwakened\(e\.id\) \? 1\.5 : 1\)/.test(g), 'passive awakening ×1.5 in passiveSumRaw');
ok(/awakenAtk\(e\.id, insightAtk\(e\.id, a\)\)/.test(g) && /awakenAtk\(e\.id, insightAtk\(e\.id, e\.s\.atk\)\)/.test(g), 'awakenAtk applied in fireWeapons and updateAuras');
ok(/charmBonus\('atkSpd'\)/.test(g) && /charmBonus\('dmg'\)/.test(g) && /charmBonus\('crit'\)/.test(g) && /charmBonus\('armor'\)/.test(g) && /charmBonus\('maxhp'\)/.test(g) && /charmBonus\('shaGain'\)/.test(g), 'charmBonus consumed by atkMul / dmgMul / critChance / armorRate / recalcMaxhp / gainSha');
ok(/awakes: \{\}|awakens: \{\}/.test(g) && /phases: \{\}/.test(g) && /awakens: \(s\.awakens && typeof s\.awakens === 'object'/.test(g) && /phases: \(s\.phases && typeof s\.phases === 'object'/.test(g), 'save.awakens + save.phases in defaultSave + loadSave');
ok(/G\.phaseNew = null;[\s\S]{0,300}save\.phases\[m\.id\] = \{ n: bn/.test(g) && /renderVictoryPhase\(\);/.test(g) && /phaseCardHtml\(m\)/.test(g), 'phase granted on first boss clear and rendered on victory + map cards');
ok(/tickPhase\(dt\);\s*\/\/ 本命法相/.test(g) && /checkAwakens\(\);\s*\/\/ 功法觉醒/.test(g) && /renderCharms\(\);\s*\/\/ 顶栏/.test(g), 'tickPhase in update + checkAwakens / renderCharms at startMap');
ok(/awakenInfo\(\)\s*\{/.test(g) && /checkAwakenNow\(\)\s*\{/.test(g) && /resonances\(\)\s*\{/.test(g) && /charms\(\)\s*\{/.test(g) && /schoolTag\(\)\s*\{/.test(g) && /phaseInfo\(\)\s*\{/.test(g) && /phaseStrike\(\)\s*\{/.test(g) && /victoryPhase\(\)\s*\{/.test(g), '__FR probes for awakens / resonances / phases exposed');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto('file://' + join(root, 'index.html') + '?test=1&funbatch=2');
await page.waitForFunction(() => !!window.__FR, null, { timeout: 15000 });

console.log('\n== data: schools + awakening kinds + patches ==');
const data = await page.evaluate(() => {
  const S = window.SKILLS || [];
  const miss = S.filter(s => !window.SCHOOL_OF[s.id]).map(s => s.id);
  const extra = Object.keys(window.SCHOOL_OF).filter(k => !S.some(s => s.id === k));
  const cnt = {};
  for (const s of S) { const c = window.SCHOOL_OF[s.id]; cnt[c] = (cnt[c] || 0) + 1; }
  const schoolOk = (window.SCHOOLS || []).length === 6 && (window.SCHOOLS || []).every(x => x.id && x.name && x.res && x.desc && x.color && x.bonus && Object.keys(x.bonus).length === 1);
  const res = (obj) => window.resonancesOf(obj);
  const rTwo = res({ sword: 1, qingyuan: 1 });
  const rThree = res({ sword: 1, qingyuan: 1, jianfen: 1 });
  const rFour = res({ sword: 1, qingyuan: 1, jianfen: 1, dageng: 1 });
  const rMix = res({ sword: 1, qingyuan: 1, fire: 1 });
  const pick = (sc, n) => Object.keys(window.SCHOOL_OF).filter(k => window.SCHOOL_OF[k] === sc).slice(0, n).reduce((o, k) => { o[k] = 1; return o; }, {});
  const six = {};
  for (const s of window.SCHOOLS) {
    const r = res(pick(s.id, 3));
    six[s.id] = r.length === 1 ? { res: r[0].res, bonus: Object.assign({}, r[0].bonus), count: r[0].count } : null;
  }
  const kinds = {};
  let awBad = 0;
  for (const s of S) {
    const info = window.awakenInfoOf(s);
    if (!info || !info.name || !info.desc || !info.kind) awBad++;
    else kinds[info.kind] = (kinds[info.kind] || 0) + 1;
  }
  const find = id => S.find(s => s.id === id);
  const atkOf = id => find(id).atk;
  const p = id => window.awakenPatch(find(id), find(id).atk);
  const swp = p('sword'), shishen = p('shishen'), sanyan = p('sanyan'), leishen = p('leishen'), orb = p('orb'), frost = p('frost'), nova = p('nova');
  return {
    n: S.length, miss, extra, cnt, schoolOk, need: window.SCHOOL_NEED,
    rTwo: rTwo.length, rThree: rThree.map(r => ({ id: r.id, count: r.count, bonus: r.bonus })), rFour: rFour.map(r => r.count), rMix: rMix.length, six,
    awBad, kinds,
    patches: {
      swordCount: [atkOf('sword').countBase, swp.countBase], swordPierce: [atkOf('sword').pierceBase, swp.pierceBase],
      homingCount: [atkOf('shishen').countBase, shishen.countBase], homingCd: +(shishen.cd / atkOf('shishen').cd).toFixed(3),
      spreadCount: [atkOf('sanyan').countBase, sanyan.countBase],
      thunderCount: [atkOf('leishen').countBase, leishen.countBase],
      orbCount: [atkOf('orb').countBase, orb.countBase], orbRad: +(orb.rad / atkOf('orb').rad).toFixed(3),
      frostRad: [atkOf('frost').radBase, frost.radBase], frostSlow: [+(atkOf('frost').slow).toFixed(2), frost.slow],
      novaRad: [atkOf('nova').radBase, nova.radBase], novaStun: [+(atkOf('nova').stun).toFixed(2), nova.stun], novaBase: +(nova.base / atkOf('nova').base).toFixed(3),
      origUntouched: atkOf('sword').countBase === 1 && atkOf('sword').pierceBase === 3
    },
    phase: { cd: window.PHASE_CD, per: window.PHASE_PER, cap: window.PHASE_CAP, r: window.PHASE_R }
  };
});
ok(data.n === 77 && data.miss.length === 0 && data.extra.length === 0, 'all 77 skills mapped to a school, no extras', { n: data.n, miss: data.miss, extra: data.extra });
ok(data.schoolOk && Object.keys(data.cnt).length === 6 && Object.values(data.cnt).every(c => c >= 7), '6 schools, each with ≥7 skills', data.cnt);
ok(data.need === 3 && data.rTwo === 0 && data.rMix === 0 && data.rThree.length === 1 && data.rThree[0].id === 'sword' && data.rThree[0].count === 3 && data.rThree[0].bonus.dmg === 0.08 && data.rFour.length === 1 && data.rFour[0] === 4, 'resonance needs 3 same-school skills; 4 same-school still one resonance (count 4)', { rThree: data.rThree, rFour: data.rFour });
ok(data.six.sword && data.six.sword.res === '剑鸣' && data.six.sword.bonus.dmg === 0.08
  && data.six.thunder && data.six.thunder.res === '雷动' && data.six.thunder.bonus.atkSpd === 0.08
  && data.six.sha && data.six.sha.res === '煞渊' && data.six.sha.bonus.shaGain === 0.25
  && data.six.body && data.six.body.res === '不灭' && data.six.body.bonus.armor === 0.08
  && data.six.spirit && data.six.spirit.res === '通玄' && data.six.spirit.bonus.crit === 0.10
  && data.six.five && data.six.five.res === '五行' && data.six.five.bonus.maxhp === 0.12, 'six resonances carry the right bonus each', data.six);
ok(data.awBad === 0 && data.kinds.beam > 0 && data.kinds.homing > 0 && data.kinds.spread > 0 && data.kinds.thunder > 0 && data.kinds.orbit > 0 && data.kinds.field > 0 && data.kinds.burst > 0 && data.kinds.passive > 0, 'every skill has an awakening kind + name/desc', data.kinds);
ok(data.patches.swordCount[1] === 2 && data.patches.swordPierce[1] === 5 && data.patches.origUntouched, 'awaken patch beam: +1 projectile, +2 pierce, original table untouched', data.patches);
ok(data.patches.homingCount[1] === data.patches.homingCount[0] + 1 && data.patches.homingCd === 0.9 && data.patches.spreadCount[1] === data.patches.spreadCount[0] + 2 && data.patches.thunderCount[1] === data.patches.thunderCount[0] + 1, 'awaken patch homing/spread/thunder', data.patches);
ok(data.patches.orbCount[1] === data.patches.orbCount[0] + 1 && data.patches.orbRad === 1.12 && data.patches.frostRad[1] === data.patches.frostRad[0] + 12 && data.patches.frostSlow[1] === data.patches.frostSlow[0] + 0.15, 'awaken patch orbit/field', data.patches);
ok(data.patches.novaRad[1] === data.patches.novaRad[0] + 18 && data.patches.novaBase === 1.2 && data.patches.novaStun[1] === data.patches.novaStun[0] + 0.15, 'awaken patch burst', data.patches);
ok(data.phase.cd === 12 && data.phase.per === 0.015 && data.phase.cap === 0.30 && data.phase.r === 96, 'phase constants (12s / +1.5% / cap 30% / r96)', data.phase);

console.log('\n== live: awakening on first map (natural level) ==');
const awLive = await page.evaluate(async () => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.unlockAll(); F.muteStory(true);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 24 && G.state === 'dialog'; i++) F.skipStory();
  const ai = F.awakenInfo();
  return { state: G.state, lv: G.player.level, saved: ai.saved, sword: ai.list.find(x => x.id === 'sword') };
});
ok(awLive.saved.indexOf('sword') >= 0 && awLive.sword && awLive.sword.on === true && awLive.sword.lv === awLive.sword.cap && awLive.sword.name === '分光', 'entering mishi (炼气 cap 3, startSkills sword 3) awakens 驱物术 · 分光', awLive);

console.log('\n== live: passive awakening ×1.5 ==');
const passAw = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 24 && G.state === 'dialog'; i++) F.skipStory();
  const cap = window.skillCapById('qingyuan', G.player.level);
  F.addSkill('qingyuan', cap);
  F.clearAwakens();
  const num0 = F.combatNums();
  const n = F.checkAwakenNow();
  const saved = F.awakenInfo().saved;
  F.clearAwakens();
  const numOff = F.combatNums();
  F.setAwaken('qingyuan');
  const numOn = F.combatNums();
  return { cap, n, saved, dmgOff: numOff.dmgMul, dmgOn: numOn.dmgMul, ratio: +(numOn.dmgMul / numOff.dmgMul).toFixed(3), num0: num0.dmgMul };
});
ok(passAw.n >= 1 && passAw.saved.indexOf('qingyuan') >= 0 && passAw.ratio > 1.03 && passAw.ratio < 1.25, 'passive awakening (青元剑诀 圆满) raises dmgMul by its ×1.5 passive share', passAw);

console.log('\n== live: six resonances → charmBonus → real multipliers ==');
const resLive = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.clearAwakens(); F.setLevel(100); F.unlockAll(); F.muteStory(true);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 24 && G.state === 'dialog'; i++) F.skipStory();
  F.setWeather(null);
  F.tickFrames(2, 0.05);
  const base = { res: F.resonances().map(r => r.id), nums: F.combatNums(), charms: F.charms(), skills: Object.keys(G.player.skills) };
  if (G.sha) { G.sha.v = 0; G.sha.need = 1e9; G.sha.pending = 0; G.sha.x2T = 0; G.sha.dmgT = 0; }
  const sha0 = F.sha(100).v;
  // 剑修：三门进攻型（剑影分光 / 大庚剑阵 / 念剑诀），不改被动，只看 剑鸣 +8%
  F.addSkill('jianfen', 1); F.addSkill('dageng', 1); F.addSkill('nianjian', 1);
  F.renderCharmsNow();
  const r1 = { res: F.resonances().map(r => ({ id: r.id, count: r.count })), nums: F.combatNums(), dmgRatio: +(F.combatNums().dmgMul / base.nums.dmgMul).toFixed(3), tag: F.schoolTag(), charms: F.charms() };
  // 雷修：风雷翅（只加遁速）+ 辟邪神雷 + 祭雷术
  F.addSkill('fenglei', 1); F.addSkill('leishen', 1); F.addSkill('jilei', 1);
  const atkBase = r1.nums.atkMul;
  const r2 = { atkRatio: +(F.combatNums().atkMul / atkBase).toFixed(3), charms: F.charms(), res: F.resonances().map(r => r.id) };
  // 煞修：煞妖诀 + 黑煞修罗功（血灵钻已在身）
  F.addSkill('shayao', 1); F.addSkill('heisha', 1);
  if (G.sha) { G.sha.v = 0; G.sha.need = 1e9; G.sha.pending = 0; }
  const sha1 = F.sha(100).v;
  // 体修：罗烟步 + 疾风九变 + 三转重元功（都不带护甲被动）
  const armorPrev = F.combatNums().armor;
  F.addSkill('swift', 1); F.addSkill('jifeng', 1); F.addSkill('sanzhong', 1);
  const rBody = { armor: F.combatNums().armor, delta: +(F.combatNums().armor - armorPrev).toFixed(3), charm: F.charms().armor };
  // 神修：惊神刺 + 失神刺 + 禁神术（都不带暴击被动）
  const critPrev = F.combatNums().crit;
  F.addSkill('qinxian', 1); F.addSkill('shishen', 1); F.addSkill('jinshen', 1);
  const rSpirit = { crit: F.combatNums().crit, delta: +(F.combatNums().crit - critPrev).toFixed(3), charm: F.charms().crit };
  // 五行：境界所授 fire / orb / nova / frost 已在身 → 基底即生效
  F.renderCharmsNow();
  const rFive = { charm: F.charms().maxhp, baseCharm: base.charms.maxhp, baseRes: base.res, tag: F.schoolTag() };
  return {
    base, sha0, sha1, shaRatio: +(sha1 / sha0).toFixed(3), r1, r2, rBody, rSpirit, rFive,
    allRes: F.resonances().map(r => r.id).sort()
  };
});
ok(resLive.base.res.indexOf('sword') < 0 && resLive.r1.res.length === 2 && resLive.r1.res.every(r => r.id === 'sword' || r.id === 'five') && resLive.r1.res.some(r => r.id === 'sword' && r.count === 4) && resLive.r1.dmgRatio === 1.08 && resLive.r1.tag.on && /剑鸣/.test(resLive.r1.tag.text), 'sword ×3 → 剑鸣 lights HUD tag and raises dmgMul ×1.08', { base: resLive.base, r1: resLive.r1 });
ok(resLive.r2.atkRatio === 0.92 && resLive.r2.charms.atkSpd === 0.08 && resLive.r2.res.indexOf('thunder') >= 0, 'thunder ×3 → 雷动 cuts atkMul ×0.92', resLive.r2);
ok(resLive.shaRatio === 1.25 && resLive.sha0 === 100 && resLive.sha1 === 125, 'sha ×3 → 煞渊 raises sha gain ×1.25', { sha0: resLive.sha0, sha1: resLive.sha1, ratio: resLive.shaRatio });
ok(resLive.rBody.charm === 0.08 && resLive.rBody.delta === 0.08, 'body ×3 → 不灭 adds +0.08 armor', resLive.rBody);
ok(resLive.rSpirit.charm === 0.1 && resLive.rSpirit.delta === 0.1, 'spirit ×3 → 通玄 adds +0.10 crit', resLive.rSpirit);
ok(resLive.rFive.baseCharm === 0.12 && resLive.rFive.baseRes.indexOf('five') >= 0 && resLive.rFive.charm === 0.12 && /五行/.test(resLive.rFive.tag.text) && /共鸣/.test(resLive.rFive.tag.text), 'five ×3 → 五行 adds +12% maxhp and shows in HUD tag', resLive.rFive);
ok(resLive.allRes.join(',') === 'body,five,sha,spirit,sword,thunder', 'all six resonances active together', resLive.allRes);

console.log('\n== live: 本命法相 forged on first clear + strike in battle ==');
const phaseRun = await page.evaluate(async () => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.clearAwakens(); F.unlockAll(); F.muteStory(true);
  const clearGate = () => {
    if (G.state === 'dialog') F.skipStory();
    else if (G.state === 'levelup') {
      if (!F.insightAuto()) { const c = document.querySelector('#levelup .card'); if (c) c.click(); }
    }
  };
  const runOne = (id) => {
    F.enterMap(id, 'easy');
    for (let i = 0; i < 30 && G.state === 'dialog'; i++) F.skipStory();
    G.spawnOff = true; F.setGod(true); G.bonus.crit = -1e9;
    F.tickFrames(2, 0.05);
    F.boss(); F.tickFrames(2, 0.05);
    const bossName = (G.boss && G.boss.name) || '';
    F.killBoss();
    for (let k = 0; k < 140; k++) {
      clearGate();
      F.tickFrames(4, 0.05);
      if (G.state === 'victory') break;
    }
    return { state: G.state, bossName, phase: F.phaseInfo(), vp: F.victoryPhase() };
  };
  const first = runOne('mishi');
  F.worldmap();
  const card = document.querySelector('[data-map="mishi"] .mc-phase');
  const cardText = card ? card.textContent : null;
  const second = runOne('mishi');
  // 法相加成：1 尊 → dmg/maxhp +1.5%
  const ch = F.charms();
  const bDmg = F.charmBonus('dmg');
  // 进 houshan 让法相现身一击（先 pad 住 Boss）
  F.enterMap('houshan', 'easy');
  for (let i = 0; i < 30 && G.state === 'dialog'; i++) F.skipStory();
  G.spawnOff = true; F.setGod(true); G.bonus.crit = -1e9;
  F.tickFrames(2, 0.05);
  F.boss(); F.tickFrames(2, 0.05);
  F.padBoss(50000);
  if (G.boss) { G.boss.ward = 0; G.boss.wardMax = 0; }
  const hpBefore = (G.boss && G.boss.hp) || 0;
  const struck = F.phaseStrike();
  const hpAfter = (G.boss && G.boss.hp) || 0;
  const strikes1 = F.phaseInfo().strikes;
  G.phaseCd = 0.01;
  F.tickFrames(2, 0.05);
  const strikes2 = F.phaseInfo().strikes;
  return {
    first: { state: first.state, fresh: first.phase.fresh, saved: first.phase.saved, vp: first.vp, bossName: first.bossName },
    cardText, second: { state: second.state, fresh: second.phase.fresh, n: second.phase.n },
    ch, bDmg, struck, hpBefore, hpAfter, strikes1, strikes2
  };
});
ok(phaseRun.first.state === 'victory' && phaseRun.first.fresh && phaseRun.first.fresh.id === 'mishi' && phaseRun.first.fresh.name === phaseRun.first.bossName && phaseRun.first.fresh.n === 1, 'first clear of mishi forges a phase named after 墨大夫·墨居仁', phaseRun.first);
ok(phaseRun.first.saved.indexOf('mishi') >= 0 && phaseRun.first.vp && phaseRun.first.vp.shown && /本命法相/.test(phaseRun.first.vp.text) && /墨大夫/.test(phaseRun.first.vp.text) && /第 1 尊/.test(phaseRun.first.vp.text), 'victory panel shows the new phase line', phaseRun.first.vp);
ok(phaseRun.cardText && /法相/.test(phaseRun.cardText) && /墨大夫/.test(phaseRun.cardText), 'world-map card shows the forged phase note', phaseRun.cardText);
ok(phaseRun.second.state === 'victory' && phaseRun.second.fresh === null && phaseRun.second.n === 1, 'second clear does not forge a duplicate', phaseRun.second);
ok(phaseRun.ch.phases === 1 && Math.abs(phaseRun.bDmg - 0.015) < 1e-6 && Math.abs(phaseRun.ch.dmg - 0.015) < 1e-6 && Math.abs(phaseRun.ch.maxhp - 0.015) < 1e-6, 'one phase grants +1.5% dmg and +1.5% maxhp', { ch: phaseRun.ch, bDmg: phaseRun.bDmg });
ok(phaseRun.struck === true && phaseRun.strikes1 === 1 && phaseRun.hpAfter < phaseRun.hpBefore, 'phase strike hits enemies around the target', { struck: phaseRun.struck, before: phaseRun.hpBefore, after: phaseRun.hpAfter });
ok(phaseRun.strikes2 === 2, 'tickPhase fires again once the cooldown runs out', { s1: phaseRun.strikes1, s2: phaseRun.strikes2 });

ok(errors.length === 0, 'no page errors during the whole run', errors.slice(0, 3));

console.log('\n== RESULT: ' + pass + ' passed, ' + fail + ' failed ==');
if (fail) { console.log('FAILS:'); for (const f of fails) console.log('  x ' + f); }
await browser.close();
process.exit(fail ? 1 : 0);

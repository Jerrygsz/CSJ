// 剧情层覆盖率清单：把「地图承诺要演的过场」与「STAGES 里真有舞台的」对齐。
//
// 判据全部抄自 js/game.js，不是猜的 —— 这里有两条完全不同的路径：
//
//   ① type === 'story'（剧情图，破境图也走这条）　　game.js:11637~11664
//      台词取 storyLinesOf()：无 endLevel → MAP_STORIES[m.id]；
//      有 endLevel → MAP_STORIES[m.id] 或 MAP_STORIES[m.id + '_lock']（破境料没齐）
//      舞台键固定取 **m.id**。**完全不看 intro 字段。**
//
//   ② 其余（combat / boss / chase / market / side）　game.js:11755~11771、11934~11988
//      进图：仅当 m.intro && MAP_STORIES[m.intro] 才起过场，舞台键取 **m.id**
//      收场：key = m.outro || 旧字段表；舞台键取 **key**
//      zhuji 另有 6 个分支键（按修为 / 破境之物分流）
//
// 四类缺口：
//   TEXT_ONLY     有台词、没舞台 → 玩家看到的是一行行纯文字
//   UNHOOKED      有舞台、有台词，但没有任何地图/剧情图能走到它 → 布景白建
//   DANGLING      承诺了要演，台词却不存在 → 起段是空的
//   EMPTY_STAGE   有舞台、连台词都没有
//
// 用法：node qa/scan-story-coverage.mjs [--json] [--all]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS, STORIES } from './scan-story-data.mjs';

const ROOT = process.env.CSJ_ROOT || process.cwd();
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// ── STAGES：顶层四空格键 + 步数
const stageSrc = read('js/storyStage.js');
const stageAt = stageSrc.indexOf('var STAGES = {');
if (stageAt < 0) throw new Error('找不到 var STAGES');
const stageTail = stageSrc.slice(stageAt);
const STAGES = new Map();
{
  const marks = [...stageTail.matchAll(/^    ([a-z0-9_]+): \{/gm)];
  for (let i = 0; i < marks.length; i++) {
    const from = marks[i].index;
    const to = i + 1 < marks.length ? marks[i + 1].index : stageTail.length;
    STAGES.set(marks[i][1], { steps: (stageTail.slice(from, to).match(/\{ t: '/g) || []).length });
  }
}

// ── CUTSCENES：剧场回看那 29 段，走 cutscene.js 自己的 shots，不占 StoryStage
const csSrc = read('js/cutscene.js');
const csAt = csSrc.indexOf('var CUTSCENES = {');
const CUTSCENES = new Set();
if (csAt >= 0) {
  for (const m of csSrc.slice(csAt).matchAll(/^    ([a-z0-9_]+): \{/gm)) CUTSCENES.add(m[1]);
}

// ── game.js 里被点名过的键（硬编码支线的证据）
const gameSrc = read('js/game.js');
const namedInGame = (k) => new RegExp(`['"]${k}['"]`).test(gameSrc);

const LEGACY_OUTRO = { houshan: 'houtro', mishi: 'moutro', yaoyuan: 'yooutro', xuese: 'xsoutro' };
const ZHUGI_KEYS = ['zhuji_out', 'zhuji_out_ready', 'zhuji_out_ask', 'zhuji_out_lock', 'zhuji_out_lock_lv', 'zhuji_out_fail'];
// 收场按 id 兜底之外，还有几张图在 game.js 里走硬编码链（tainan/wagang/jiayuan/mofu/...）

const textOnly = [];
const unHooked = [];
const dangling = [];
const emptyStage = [];
const reachable = new Set();   // 实际能被玩家走到的舞台键

for (const m of MAPS) {
  if (!m || !m.id) continue;

  // ───── ① 剧情图：舞台键 = m.id，不看 intro ─────
  if (m.type === 'story') {
    const lockKey = m.id + '_lock';
    const mainLines = STORIES[m.id] ? STORIES[m.id].length : 0;
    const lockLines = STORIES[lockKey] ? STORIES[lockKey].length : 0;
    if (STAGES.has(m.id)) reachable.add(m.id);
    if (!mainLines && !lockLines) {
      dangling.push({ file: 'story', id: m.id, name: m.name, key: m.id, kind: '剧情图', note: '台词一条都没有' });
      continue;
    }
    if (!STAGES.has(m.id)) {
      textOnly.push({
        file: 'story', id: m.id, name: m.name, key: m.id,
        lines: mainLines, lock: lockLines, kind: '剧情图'
      });
    }
    continue;
  }

  // ───── ② 普通图：进图 ─────
  if (m.intro) {
    if (!STORIES[m.intro] || !STORIES[m.intro].length) {
      dangling.push({ file: 'intro', id: m.id, name: m.name, key: m.intro, kind: '进图' });
    } else if (!STAGES.has(m.id)) {
      textOnly.push({ file: 'intro', id: m.id, name: m.name, key: m.intro, lines: STORIES[m.intro].length, kind: '进图' });
    } else reachable.add(m.id);
  }

  // ───── ② 普通图：收场 ─────
  const outKey = m.outro || LEGACY_OUTRO[m.id] || null;
  if (outKey) {
    if (!STORIES[outKey] || !STORIES[outKey].length) {
      dangling.push({ file: 'outro', id: m.id, name: m.name, key: outKey, kind: '收场' });
    } else if (!STAGES.has(outKey)) {
      textOnly.push({ file: 'outro', id: m.id, name: m.name, key: outKey, lines: STORIES[outKey].length, kind: '收场' });
    } else reachable.add(outKey);
  }

  // ───── 地火之屋：六个分支键 ─────
  if (m.id === 'zhuji') {
    for (const k of ZHUGI_KEYS) {
      if (!STORIES[k] || !STORIES[k].length) dangling.push({ file: 'outro', id: m.id, name: m.name, key: k, kind: '收场·分支' });
      else if (!STAGES.has(k)) textOnly.push({ file: 'outro', id: m.id, name: m.name, key: k, lines: STORIES[k].length, kind: '收场·分支' });
      else reachable.add(k);
    }
  }
}

// ───── ③ 舞台侧：哪些键谁也走不到 ─────
for (const [k, info] of STAGES) {
  if (reachable.has(k)) continue;
  if (CUTSCENES.has(k)) continue;          // 剧场回看，cutscene.js 自己的 shots
  if (namedInGame(k)) continue;            // game.js 里点过名的硬编码链
  const lines = STORIES[k] ? STORIES[k].length : 0;
  if (!lines) emptyStage.push({ file: 'storyStage', id: '-', name: '', key: k, steps: info.steps, kind: '舞台' });
  else unHooked.push({ file: 'storyStage', id: '-', name: '', key: k, steps: info.steps, lines, kind: '舞台' });
}

// ===== 输出 =====
const fmt = (r) => {
  const a = (r.file || '').padEnd(7);
  const b = String(r.id === '-' ? r.key : r.id).padEnd(14);
  const c = (r.kind || '').padEnd(7);
  const num = r.lines ? `${r.lines} 句` : '';
  const num2 = r.steps ? `${r.steps} 拍` : '';
  const k = r.id === '-' ? '' : String(r.key).padEnd(18);
  return `  ${a} ${b} ${c} ${k} ${(num || num2).padEnd(6)} ${r.name || ''}${r.note ? ' · ' + r.note : ''}${r.lock ? ' · lock ' + r.lock + ' 句' : ''}`;
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({
    counts: { textOnly: textOnly.length, unHooked: unHooked.length, dangling: dangling.length, emptyStage: emptyStage.length },
    textOnly, unHooked, dangling, emptyStage
  }, null, 2));
} else {
  const storyN = MAPS.filter((m) => m && m.type === 'story').length;
  console.log(`地图 ${MAPS.length} 张（剧情图 ${storyN}） · 台词 ${Object.keys(STORIES).length} 条 · 舞台 ${STAGES.size} 个 · 剧场回看 ${CUTSCENES.size} 段\n`);
  const dump = (title, arr, hint) => {
    console.log(`【${title}】${arr.length} 条${hint ? '　— ' + hint : ''}`);
    if (!arr.length) console.log('  （无）');
    arr.forEach((r) => console.log(fmt(r)));
    console.log('');
  };
  dump('A 裸播：有台词、没舞台', textOnly, '玩家看到的是一行行纯文字');
  dump('B 白建：有舞台、走不到', unHooked, '铺了布景，没人能触发');
  dump('C 断链：说好要演、台词是空的', dangling, '');
  dump('D 空壳：有舞台、没台词', emptyStage, '');
  console.log(`合计缺口 ${textOnly.length + unHooked.length + dangling.length} 条（空壳另计 ${emptyStage.length}）`);
  if (process.argv.includes('--all')) {
    console.log('\n【可达的舞台】' + reachable.size + ' 个');
    console.log('  ' + [...reachable].join(' '));
  }
}

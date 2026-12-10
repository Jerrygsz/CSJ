import fs from 'fs';
const maps = new Map();  // id -> {intro, outro, file}
for (const f of fs.readdirSync('js')) {
  if (!/\.js$/.test(f) || !/^(maps|late)/.test(f)) continue;
  const s = fs.readFileSync('js/' + f, 'utf8');
  // 每个地图对象：找 id: 'xxx' 后面的 intro/outro
  const blocks = s.split(new RegExp("id:\\s*'")).slice(1);
  for (const b of blocks) {
    const id = (b.match(/^([a-z0-9_]+)'/) || [])[1];
    if (!id) continue;
    const head = b.slice(0, 900);
    const intro = (head.match(new RegExp("intro:\\s*'([a-z0-9_]+)'")) || [])[1] || null;
    const outro = (head.match(new RegExp("outro:\\s*'([a-z0-9_]+)'")) || [])[1] || null;
    if (intro || outro) maps.set(id, { intro, outro, file: f });
  }
}
const st = fs.readFileSync('js/storyStage.js', 'utf8');
const keys = new Set([...st.slice(st.indexOf('STAGES = {')).matchAll(new RegExp('^ {4}([a-z0-9_]+): \\{$', 'gm'))].map(m => m[1]));
const missIntro = [...maps.entries()].filter(([id, v]) => v.intro && !keys.has(v.intro)).map(([id, v]) => id + ' -> ' + v.intro);
console.log('有 intro 的地图', [...maps.values()].filter(v => v.intro).length);
console.log('intro 缺 STAGES 的：');
missIntro.forEach(x => console.log('  ', x));

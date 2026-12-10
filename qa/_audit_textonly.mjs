import fs from 'fs';
const st = fs.readFileSync('js/storyStage.js', 'utf8');
const stageKeys = new Set([...st.slice(st.indexOf('STAGES = {')).matchAll(/^ {4}([a-z0-9_]+): \{$/gm)].map(m => m[1]));

const storyKeys = new Map();
for (const f of fs.readdirSync('js')) {
  if (!/\.js$/.test(f)) continue;
  const s = fs.readFileSync('js/' + f, 'utf8');
  const re = /MAP_STORIES\.([a-z0-9_]+)\s*=\s*\[/g;
  let m;
  while ((m = re.exec(s))) storyKeys.set(m[1], f);
}
console.log('MAP_STORIES 键', storyKeys.size);
const miss = [...storyKeys.keys()].filter(k => !stageKeys.has(k)).sort();
console.log('有台词但无 STAGES 段（纯文字）', miss.length);
miss.forEach(k => console.log('  ', k, '<-', storyKeys.get(k)));

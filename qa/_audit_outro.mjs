import fs from 'fs';
const outs = new Map();
for (const f of fs.readdirSync('js')) {
  if (!/\.js$/.test(f) || !/^(maps|late)/.test(f)) continue;
  const s = fs.readFileSync('js/' + f, 'utf8');
  const re = new RegExp("outro:\\s*'([a-z0-9_]+)'", 'g');
  let m;
  while ((m = re.exec(s))) {
    const id = m[1];
    if (!outs.has(id)) outs.set(id, []);
    outs.get(id).push(f);
  }
}
const st = fs.readFileSync('js/storyStage.js', 'utf8');
const i = st.indexOf('STAGES = {');
const seg = st.slice(i);
const keys = new Set([...seg.matchAll(new RegExp('^ {4}([a-z0-9_]+): \\{$', 'gm'))].map(m => m[1]));
const miss = [...outs.keys()].filter(k => !keys.has(k)).sort();
console.log('地图引用 outro 共', outs.size, '段');
console.log('已实现', outs.size - miss.length, '缺', miss.length);
if (miss.length) miss.forEach(k => console.log('  缺:', k, '<-', outs.get(k).join(',')));

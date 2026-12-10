import fs from 'fs';
const j = JSON.parse(fs.readFileSync('codex/novel-index.json', 'utf8'));
const chs = j.ren.chapters;
const want = [96, 97, 98, 99, 100];
for (const n of want) {
  const c = chs.find(x => x.n === n);
  if (c) console.log(n, c.vol, c.title, 'lines', c.start, '-', c.end);
}

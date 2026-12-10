import fs from 'fs';
import zlib from 'zlib';

const file = process.argv[2];
const pts = process.argv.slice(3).map(s => s.split(',').map(Number)); // x,y (logic 480 wide)
const buf = fs.readFileSync(file);
let off = 8, W = 0, H = 0, bd = 0, ct = 0;
const idat = [];
while (off < buf.length) {
  const len = buf.readUInt32BE(off);
  const type = buf.toString('ascii', off + 4, off + 8);
  const data = buf.subarray(off + 8, off + 8 + len);
  if (type === 'IHDR') { W = data.readUInt32BE(0); H = data.readUInt32BE(4); bd = data[8]; ct = data[9]; }
  else if (type === 'IDAT') idat.push(data);
  off += 12 + len;
}
if (bd !== 8 || (ct !== 2 && ct !== 6)) { console.log('unsupported', bd, ct); process.exit(1); }
const bpp = ct === 6 ? 4 : 3;
const raw = zlib.inflateSync(Buffer.concat(idat));
const stride = W * bpp;
const out = Buffer.alloc(H * stride);
let p = 0;
for (let y = 0; y < H; y++) {
  const ft = raw[p++];
  const line = raw.subarray(p, p + stride); p += stride;
  const cur = out.subarray(y * stride, (y + 1) * stride);
  const prev = y ? out.subarray((y - 1) * stride, y * stride) : Buffer.alloc(stride);
  for (let x = 0; x < stride; x++) {
    const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
    let v = line[x];
    if (ft === 1) v += a;
    else if (ft === 2) v += b;
    else if (ft === 3) v += (a + b) >> 1;
    else if (ft === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
    cur[x] = v & 255;
  }
}
const scale = W / 480;
console.log('img', W, 'x', H, 'scale', scale);
for (const [x, y] of pts) {
  const px = Math.round(x * scale), py = Math.round(y * scale);
  const i = py * stride + px * bpp;
  console.log(`(${x},${y}) -> ${out[i]}/${out[i + 1]}/${out[i + 2]}`);
}
// 顺便沿一条竖线报色带变化，找硬边
for (const x of [60, 200, 460]) {
  let prev = null; const edges = [];
  for (let y = 100; y < 620; y += 2) {
    const px = Math.round(x * scale), py = Math.round(y * scale);
    const i = py * stride + px * bpp;
    const c = [out[i], out[i + 1], out[i + 2]];
    if (prev) {
      const d = Math.abs(c[0] - prev[0]) + Math.abs(c[1] - prev[1]) + Math.abs(c[2] - prev[2]);
      if (d > 26) edges.push(y + ':' + d);
    }
    prev = c;
  }
  console.log('col x=' + x + ' edges', edges.join(' '));
}

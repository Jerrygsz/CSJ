// 在沙箱里按 index.html 的顺序真跑一遍数据脚本，拿到 window.MAPS 与 window.MAP_STORIES。
// 正则解析地图块容易串到下一张图，这里直接吃真对象。
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// 仓库根：优先 CSJ_ROOT，其次从本文件所在目录向上找 index.html（qa/ → 根）
function findRoot() {
  if (process.env.CSJ_ROOT) return process.env.CSJ_ROOT;
  let d = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 4; i++) {
    try { if (readFileSync(join(d, 'index.html'), 'utf8').length) return d; } catch {}
    d = dirname(d);
  }
  return process.cwd();
}
const ROOT = findRoot();

// 万能桩：任何属性访问都返回可调用的 Proxy，document/canvas 的调用不会真炸
function anyStub() {
  const fn = function () { return anyStub(); };
  return new Proxy(fn, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'length') return 0;
      if (k === 'then') return undefined;
      return anyStub();
    },
    apply() { return anyStub(); },
    construct() { return anyStub(); },
    set() { return true; }
  });
}

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const order = [...html.matchAll(/<script src="js\/([a-z0-9_.]+\.js)\?/g)].map((m) => m[1]);
// 只跑到地图数据齐为止（maps-order 之后都是战斗/引擎逻辑，与本次扫描无关）
const stopAt = order.indexOf('maps-order.js');
const load = stopAt >= 0 ? order.slice(0, stopAt + 1) : order;

const sandbox = {
  console: { log() {}, warn() {}, error() {} },
  document: anyStub(),
  navigator: { userAgent: 'node' },
  performance: { now: () => 0 },
  localStorage: { getItem: () => null, setItem() {} },
  setTimeout, clearTimeout, requestAnimationFrame: () => 0,
  addEventListener() {}, removeEventListener() {},
  location: { href: '', search: '' },
  Image: function () { return anyStub(); },
  Audio: function () { return anyStub(); },
  Math, Date, JSON, parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);

const errors = [];
for (const f of load) {
  try {
    vm.runInContext(readFileSync(join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  } catch (e) {
    errors.push(`${f}: ${e.message}`);
  }
}

const MAPS = Array.isArray(sandbox.MAPS) ? sandbox.MAPS : [];
const STORIES = sandbox.MAP_STORIES || {};

export { MAPS, STORIES, errors, load };

// 主画布剧情层守门（StoryStage 第一版）：
//   ①qixuan / houshan 两段落点按原著，台词只写 li，逐句同源 MAP_STORIES；
//   ②建筑 / 石墙 / 遗迹真挡路，石阶 / 药畦 / 山涧 / 天气真改移速；
//   ③dialog 态冻结世界但主画布照常渲染，韩立被剧情挪位、镜头随分镜走；
//   ④skip 与换图清场不残影，既有 Cutscene / 自动化对白通道不被顶掉。
// 用法：node qa/verify-storystage.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import http from 'node:http';
import fs from 'node:fs';
import vm from 'node:vm';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const PORT = 9012;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((rq, rs) => {
  let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end('404'); return; }
  rs.writeHead(200, { 'Content-Type': MIME[f.substring(f.lastIndexOf('.'))] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(rs);
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

const html = fs.readFileSync(join(root, 'index.html'), 'utf8');
const game = fs.readFileSync(join(root, 'js', 'game.js'), 'utf8');
const stageSrc = fs.readFileSync(join(root, 'js', 'storyStage.js'), 'utf8');

console.log('\n== 1. 结构真源 ==');
const scriptAt = html.indexOf('js/storyStage.js');
const gameAt = html.indexOf('js/game.js');
ok(scriptAt > 0 && scriptAt < gameAt && gameAt > 0, 'storyStage.js 在 game.js 之前加载', { scriptAt, gameAt });
ok(!stageSrc.includes('\r'), 'storyStage.js 保持 LF（Windows 回写不污染发布）', null);
ok(/window\.StoryStage\s*=\s*API/.test(stageSrc), '模块挂 window.StoryStage，不引入外部依赖', null);
ok(/window\.StoryStage\.start\(id, sc\.lines/.test(game) && /window\.StoryStage\.start\(id, hsLines/.test(game),
   'qixuan / houshan 首进都接进主画布剧情层', null);
ok(/var wdx = .*s\.to\[0\].*w\.x/.test(stageSrc) && /w\.dir = wdx < 0/.test(stageSrc),
   'walk 起步先朝向目标，穿门拍不再背对山门', null);
ok(!/p\.atkAnim = Math\.max/.test(stageSrc),
   '剧情动作不再借主画布错位的 atkAnim 剑弧', null);
ok(/storyStage\(\)\s*\{\s*return window\.StoryStage/.test(game) && /storyStageTick/.test(game),
   '探针只转发，状态真源仍在 StoryStage', null);
ok(/id === 'qixuan' && window\.Cutscene && window\.Cutscene\.force/.test(game)
   && /else if \(hsLines\.length && !\(window\.__CSJ_QA__ \|\| \(typeof navigator !== 'undefined' && navigator\.webdriver\)\)\)/.test(game),
   '旧 Cutscene / 自动化 showLines 分流原样保留', null);
ok(/function replayStoryLive/.test(game)
   && /replayStoryLive\(csId\)/.test(game) && /replayStoryLive\(id\)/.test(game),
   '洞府「重温此段 / 剧情回顾」都经 replayStoryLive 分流', null);
ok(/sb\.id = 'storyStageSkipBtn'/.test(stageSrc) && /sb\.addEventListener\('click'/.test(stageSrc)
   && /function placeSkip/.test(stageSrc),
   '剧情层自带可点的「跳过」，并按舞台缩放定位', null);
ok(/story-stage-on #topbar/.test(stageSrc) && /classList\.add\('story-stage-on'\)/.test(stageSrc)
   && /classList\.remove\('story-stage-on'\)/.test(stageSrc),
   '剧情层独占画面：战斗 HUD 暂隐，收层后恢复', null);

// ---- 数据真源：在 Node 里只跑数据层，不碰 DOM ----
const sandbox = { window: { addEventListener() {} }, console: { warn() {} } };
vm.runInNewContext(fs.readFileSync(join(root, 'js', 'maps.js'), 'utf8'), sandbox);
// 后期篇章的台词在 late.js 里追加（地火之屋起的地图都在那儿）。late.js 是个依赖半套游戏
// 运行时的 IIFE，在 Node 里整体执行等于要造一个假引擎 —— 这里只从源码里把需要的数组
// 字面量原样切出来求值，取到的那一份就是线上跑的那一份，不做任何转写。
{
  // 从 late.js / late2.js 里按 [ ] 配平切出数组字面量（跳过单引号字符串里的括号）。
  // 每加一段后期台词就把它加到这个清单里 —— 漏一个，对应的段在沙箱里就是空的，
  // 断言会报「stories.xxx 为空」，看起来像台词没写。
  const CUT_KEYS = ['heiyin', 'heiyin_out', 'lin', 'lin_out', 'zhuji', 'zhuji_out', 'zhuji_out_ready', 'zhuji_out_ask', 'zhuji_out_lock', 'zhuji_out_lock_lv', 'zhuji_out_fail', 'yanjia', 'yanjia_out', 'yanjia_out_b', 'jingu', 'guchuan', 'kuixing', 'haian', 'guxiu', 'xutian', 'waihai', 'yanyue', 'yanyue_out', 'huanglong', 'huanglong_out', 'mulan_out', 'bianjie', 'bianjie_out', 'lianxu', 'lianxu_lock', 'huohu', 'huohu_out', 'heti_guan', 'heti_guan_lock'];
  const CUT_SRC = [join(root, 'js', 'late.js'), join(root, 'js', 'late2.js'), join(root, 'js', 'lingjie.js')];
  // 仙界篇的台词不写在对象字面量里，是逐条挂上去的（window.MAP_STORIES.taiyi = [ ... ]）。
  // 单列一份键：两种写法都要能被沙箱按源码原样取到，否则断言只会看到「台词是空的」。
  const XJ_KEYS = ['taiyi', 'taiyi_lock', 'daluo', 'daluo_lock'];
  const xjSrc = fs.readFileSync(join(root, 'js', 'xianjie.js'), 'utf8');
  for (const key of XJ_KEYS) {
    if (sandbox.window.MAP_STORIES[key]) continue;
    const KEY = 'window.MAP_STORIES.' + key + ' = [';
    const at = xjSrc.indexOf(KEY);
    if (at < 0) continue;
    let i = at + KEY.length - 1, depth = 0, quote = false, end = -1;
    for (let j = i; j < xjSrc.length; j++) {
      const ch = xjSrc[j];
      if (quote) { if (ch === "'" && xjSrc[j - 1] !== '\\') quote = false; continue; }
      if (ch === "'") { quote = true; continue; }
      if (ch === '[') depth++;
      else if (ch === ']') { depth--; if (depth === 0) { end = j; break; } }
    }
    if (end > i) {
      const arr = vm.runInNewContext('(' + xjSrc.slice(i, end + 1) + ')', {});
      sandbox.window.MAP_STORIES[key] = arr;
    }
  }
  for (const file of CUT_SRC) {
    const src = fs.readFileSync(file, 'utf8');
    for (const key of CUT_KEYS) {
      if (sandbox.window.MAP_STORIES[key]) continue;
      const KEY = '    ' + key + ': [';
      const at = src.indexOf(KEY);
      if (at < 0) continue;
      let i = at + KEY.length - 1, depth = 0, quote = false, end = -1;
      for (let j = i; j < src.length; j++) {
        const ch = src[j];
        if (quote) { if (ch === "'" && src[j - 1] !== '\\') quote = false; continue; }
        if (ch === "'") { quote = true; continue; }
        if (ch === '[') depth++;
        else if (ch === ']') { depth--; if (depth === 0) { end = j; break; } }
      }
      if (end > i) {
        const arr = vm.runInNewContext('(' + src.slice(i, end + 1) + ')', {});
        sandbox.window.MAP_STORIES[key] = arr;
      }
    }
  }
}
vm.runInNewContext(stageSrc, sandbox);
const stories = sandbox.window.MAP_STORIES;
const stages = sandbox.window.StoryStage.stages();
const DATA = {};
console.log('\n== 2. 原著剧情与地形数据 ==');
for (const id of ['linxiong', 'lin_out', 'huanglong', 'qixuan', 'houshan', 'chuisui', 'mishi', 'wagang', 'tainan', 'jiayuan', 'mofu', 'xiaoxiang', 'duba', 'yaoyuan', 'yaopu', 'huangfeng', 'zhangtie', 'heixiang', 'yelang', 'yelang_out', 'xuesestory', 'zhuji', 'zhuji_out', 'zhuji_out_ready', 'zhuji_out_ask', 'zhuji_out_lock', 'zhuji_out_lock_lv', 'zhuji_out_fail', 'yanjia', 'yanjia_out', 'yanjia_out_b', 'jingu', 'guchuan', 'kuixing', 'haian', 'guxiu', 'xutian', 'waihai', 'yanyue', 'yanyue_out', 'huanglong_out', 'fengyuan', 'heiyin_out', 'mulan_out', 'bianjie', 'lianxu', 'huohu', 'huohu_out', 'heti_guan', 'taiyi', 'daluo', 'houtro', 'moutro', 'yooutro', 'xsoutro']) {
  const st = stages[id];
  DATA[id] = st;
  const li = st.steps.filter(s => s.t === 'say').reduce((a, s) => a.concat(s.li || []), []);
  // linxiong 是地图 id（linxiong），台词真源仍挂在 m.intro 的 key（lin）上 ——
  // 一个舞台两个名字，闸门这里补一行映射，别为了对齐去复制一份台词。
  // fengyuan 同理：地图 id fengyuan / 台词 key heiyin。舞台键必须跟地图 id 走，否则进图取不到。
  const SK = { linxiong: 'lin', fengyuan: 'heiyin' };
  const n = (stories[SK[id] || id] || []).length;
  ok(!!st && !!st.canon && /原著|第一卷|第二卷/.test(st.canon), id + ' 标注原著卷章锚', st && st.canon);
  ok(n > 0 && li.length === n && li.every((x, i) => x === i),
     id + ' 的 ' + n + ' 句按 0..' + (n - 1) + ' 顺序引用，无自写台词', { li, n });
  ok(st.steps.filter(s => s.t === 'say').every(s => s.li && s.text == null),
     id + ' say 步只有 li，没有另写正文', null);
  ok(st.zones.some(z => z.block) && st.zones.some(z => z.speed),
     id + ' 同时有阻挡区与速度区', st.zones.map(z => ({ kind: z.kind, block: !!z.block, speed: z.speed || null })));
  ok(st.steps.some(s => s.t === 'walk') && st.steps.some(s => s.t === 'act') && st.steps.some(s => s.t === 'cam'),
     id + ' 含走位 / 动作 / 镜头三类演出', null);
  const kinds = st.zones.map(z => z.kind);
  if (id === 'qixuan') {
    ok(kinds.includes('bamboo') && kinds.includes('cliff') && kinds.includes('rope'),
       'qixuan 有竹林 / 炼骨崖岩壁 / 打结麻绳', kinds);
    ok(st.steps.some(s => s.t === 'act' && s.anim === 'climb') && st.steps.some(s => s.t === 'act' && s.anim === 'point'),
       '岳堂主抬手一指与韩立攀崖都有贴身动作', null);
  } else if (id === 'houshan') {
    ok(kinds.includes('stoneDoor') && kinds.includes('waterfall'),
       'houshan 有石室青石门与赤水峰瀑布', kinds);
    ok(st.steps.some(s => s.t === 'act' && s.anim === 'pulse') && st.steps.some(s => s.t === 'travel'),
       '半年把脉与回药庐的跟镜回程都有', null);
    const zt = st.steps.findIndex(s => s.t === 'walk' && s.who === 'zhangtie');
    const lift = st.steps.findIndex(s => s.t === 'act' && s.anim === 'lift');
    ok(zt > 0 && lift > zt, '张铁先走到瀑布下再演顶水冲练', { zt, lift });
  } else if (id === 'yelang') {
    const spr = st.actors.map(a => a.spr);
    ok(['jinguangshangren','jiatianlong','lanyizhifa','wangqinxin','huishishu','rushishu','luosaihu',
        'lizhanglao','marong','zhangxiuer','hanxiaomei'].every(x => spr.includes(x)),
       '七玄门后期 11 张精灵作为群众演员接入野狼帮之围（金光上人 / 三师叔 / 李长老 / 传令亲信 / 返乡小妹）', spr);
    ok(!spr.includes('zhaozhanglao') && !spr.includes('yunchi'),
       '赵长老（ch69–72）与云翅鸟（韩立肩头）未混入野狼帮之围', spr);
    ok(spr.includes('lifeiyu') && spr.includes('quhun'),
       '厉飞雨（ch77 唯一逃回的报信人）与曲魂（ch64 张铁躯壳）接入野狼帮之围', spr);
    ok(kinds.includes('stele'), '断碑用 stele 立在地上（pillar 的椭圆当碑会像一面镜子）', kinds);
    {
      const txt = (stories.yelang || []).map(l => l[1]).join('');
      ok(/加强型军用连弩/.test(txt), '厉飞雨报丧点出「加强型军用连弩」（ch77 原文）', txt.slice(0, 40));
      const fy = st.steps.findIndex(s => s.t === 'say' && s.li && s.li[0] === 2);
      const yy = st.steps.findIndex(s => s.t === 'say' && s.li && s.li[0] === 4);
      ok(fy > 0 && yy > fy, '先由厉飞雨报丧、再让贾天龙亮阵（时间线不倒错）', { fy, yy });
      const qh = st.steps.findIndex(s => s.t === 'actor' && s.who === 'quhun' && s.show);
      const at = st.steps.findIndex(s => s.t === 'act' && s.anim === 'throw');
      ok(qh > 0 && qh < at, '曲魂在韩立出手之前跟到阵前', { qh, at });
    }
    const wq = st.actors.find(a => a.id === 'wangqinxin');
    const wqStep = st.steps.find(s => s.t === 'actor' && s.who === 'wangqinxin');
    ok(wq && wq.x > 0 && wq.dir === -1 && wqStep && /七玄门/.test(wqStep.label),
       '王门主亲信归七玄门一侧，不站进野狼帮列阵', { wq, wqStep });
    ok(st.actors.filter(a => a.id !== 'hanli').every(a => a.show === false),
       '群众演员默认隐匿，按分镜依次现身，不抢开场', null);
  } else if (id === 'yelang_out') {
    // 七玄门收场（ch96~99）：山门焦尸与升仙令 → 落日峰那场交易 → 峰顶远望 → 村口小妹出阁。
    ok(kinds.filter(k => k === 'ground').length >= 3 && kinds.filter(k => k === 'inkbg').length >= 3,
       '三屏各自铺地铺天（ground×3 / inkbg×3）——少一屏的天，那屏上半就是宣纸白', kinds);
    ok(kinds.includes('sectgate') && kinds.includes('stele'),
       '场一山门用 sectgate 门楼 + 断碑；旧 yelang 那套 house/wall/gate 在 480 宽里只剩两根黑条', kinds);
    ok(kinds.includes('house') && kinds.includes('banner') && kinds.includes('flowertree'),
       '场二王门主居所、场三土院与院门红绸 banner、村口大树都在', kinds);
    const yoSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(['jinguangshangren', 'wangjuechu', 'lifeiyu', 'chefu', 'quhun', 'hanxiaomei', 'sanshu', 'shusheng'].every(x => yoSpr.includes(x)),
       '金光上人焦尸 / 王绝楚 / 厉飞雨 / 车夫 / 曲魂 / 嫁衣小妹 / 三叔 / 书生都上场', yoSpr);
    ok(yoSpr.includes('cunfu') && yoSpr.includes('cunpo'),
       '父母与村民用 cunfu / cunpo 群演，不另造精灵', yoSpr);
    // 焦尸：倒地动作 + 绕脚底旋转，缺任一项都只是「站着的人被点暗」
    const yoFall = st.steps.some(s => s.t === 'act' && s.who === 'jinguang' && s.anim === 'fall');
    const yoRot = st.steps.some(s => s.t === 'actor' && s.who === 'jinguang' && typeof s.rot === 'number');
    ok(yoFall && yoRot, '金光上人 fall + rot 倒地成焦尸（只调暗不转，读成站着）', { yoFall, yoRot });
    const yoProps = st.steps.filter(s => s.t === 'prop' && s.n).map(s => s.n);
    ok(yoProps.includes('ember') && yoProps.includes('token7'),
       '身下余火 ember 与升仙令 token7 两件实物都有', yoProps);
    const yoCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx);
    ok(yoCams.indexOf(940) >= 0 && yoCams.indexOf(1740) >= 0 && yoCams.indexOf(1780) >= 0,
       '三屏各自搬镜头（940 落日峰 / 1740 古道 / 1780 村口）——outro 的 P.cam 从 0 起，不写就整段演在山门', yoCams);
    {
      const yoTxt = (stories.yelang_out || []).map(l => l[1]).join('');
      ok(/升仙/.test(yoTxt), '升仙令「正面刻着升仙二字」（ch96 收遗物）', yoTxt.slice(0, 30));
      ok(/二十丈/.test(yoTxt) && /吃法力|法力/.test(yoTxt),
         '灰芒符箓三处缺陷点出「太吃法力、二十丈外发僵」（ch96）', null);
      ok(/鸟尽弓藏/.test(yoTxt) && /过河拆桥/.test(yoTxt),
         '背后交易前先提醒自己「鸟尽弓藏、过河拆桥」（ch97）', null);
      ok(/厉飞雨/.test(yoTxt) && /张袖儿/.test(yoTxt) && /三叔/.test(yoTxt),
         '三件事：厉飞雨升堂主、张家亲事、照看三叔（ch97~98）', null);
      ok(/一路走好/.test(yoTxt), '厉飞雨在峰顶那句「希望你保重，一路走好」（ch98）', null);
      ok(/韩家四丫头/.test(yoTxt) && /女大十八变/.test(yoTxt),
         '村口村民那句「韩家四丫头」与「女大十八变」（ch99）', null);
      ok(/两鬓灰白/.test(yoTxt) && /腰/.test(yoTxt),
         '父母苍老落在「两鬓灰白」与「腰躬下去」两处（ch99）', null);
      ok(/再走出这个村口/.test(yoTxt) && /不后悔/.test(yoTxt),
         '收在「再走出这个村口」与「是祸是福都不后悔」', null);
    }
    {
      const smShow = st.steps.findIndex(s => s.t === 'actor' && s.who === 'xiaomei' && s.show);
      const smWalk = st.steps.findIndex(s => s.t === 'walk' && s.who === 'xiaomei');
      ok(smShow > 0 && smWalk > smShow, '小妹先现身行礼、再上彩车走远（时间线不倒错）', { smShow, smWalk });
      const hli2 = st.steps.filter(s => s.t === 'walk' && s.who === 'hanli').map(s => s.to[0]);
      ok(hli2.some(x => x < 1500), '韩立最后往回走（离开村子，不是往院里凑）', hli2);
    }
  } else if (id === 'xuesestory') {
    const spr = st.actors.map(a => a.spr);
    ok(['xiangzhili','fengyue','zhongwu'].every(x => spr.includes(x)),
       '禁地试炼三人上场（绿波洞三师兄不在这半场）', spr);
    const show = st.steps.filter(s => s.t === 'actor' && s.show).map(s => s.who);
    ok(['xiangzhili','fengyue','zhongwu'].every(x => show.includes(x)),
       '禁地试炼者三人依次露面', show);
    // 收徒在出禁地之后（xsoutro），进图这半场不能提前演 —— 原先这里 yukun/songmeng/wuxuan
    // 全上了场、li10/li11 还把「记名弟子」说完了，玩家进禁地前就被收了一次徒。
    ok(!show.some(x => ['yukun','songmeng','wuxuan'].includes(x)),
       '绿波洞三师兄不在进图段露面（原著收徒在出禁地之后）', show);
    const xst = (stories.xuesestory || []).map(l => l[1]).join('');
    ok(!/记名弟子|你叫什么名字/.test(xst),
       '进图段不得把「收徒」提前说出口（收场 xsoutro 才收）', xst.slice(-46));
  } else if (id === 'chuisui') {
    const spr = st.actors.map(a => a.spr);
    ok(spr.includes('hanli') && spr.includes('lifeiyu'),
       '松林小溪两人到位：韩立与厉飞雨', spr);
    ok(kinds.includes('stream') && kinds.includes('pine'),
       '溪谷用 stream + pine（松林与竹林不是一回事，别拿 bamboo 顶）', kinds);
    const txt = (stories.chuisui || []).map(l => l[1]).join('');
    ok(/抽髓丸/.test(txt) && /二十三种/.test(txt) && /十年/.test(txt),
       '台词守住抽髓丸三处硬点：药名 / 二十三种罕见物 / 十年必死', txt.slice(0, 40));
    ok(/发个毒誓/.test(txt) && /厉飞雨欠你/.test(txt),
       '「你发个毒誓」与自报姓名「我厉飞雨」两句原话都在', null);
    const wr = st.steps.findIndex(s => s.t === 'act' && s.anim === 'writhe');
    const th = st.steps.findIndex(s => s.t === 'act' && s.anim === 'threaten');
    ok(wr > 0 && th > wr, '先毒发抽搐，后刀架颈（时间线不倒错）', { wr, th });
    const vi = st.steps.findIndex(s => s.t === 'prop' && s.n === 'vial');
    const pi = st.steps.findIndex(s => s.t === 'prop' && s.n === 'pill');
    ok(vi > 0 && pi > vi, '先摸出小白玉瓶，再夹起粉红药丸', { vi, pi });
    const pink = st.steps.find(s => s.t === 'prop' && s.n === 'pill');
    ok(pink && pink.tint === 'pink', '抽髓丸是粉红丸子（原著「粉红色、奇异腥臭」，不是白丸）', pink);
    const lie = st.actors.find(a => a.id === 'lifeiyu');
    const up = st.steps.findIndex(s => s.t === 'actor' && s.who === 'lifeiyu' && s.rot === 0);
    ok(lie && typeof lie.rot === 'number' && lie.rot !== 0 && up > 0,
       '厉飞雨先横躺（rot）后站起来（rot 归零），不是站着发抖', { rot: lie && lie.rot, up });
  } else if (id === 'mishi') {
    const spr = st.actors.map(a => a.spr);
    ok(['hanli','mo','quhun','yuzitong'].every(x => spr.includes(x)),
       '墨府密谋四人到位：韩立 / 墨居仁 / 铁奴（张铁躯壳）/ 余子童元神', spr);
    ok(kinds.includes('lamp') && kinds.includes('stoneDoor'),
       'mishi 有满屋灯烛与封闭石门（原著「四壁无窗、灯烛辉煌」）', kinds);
    const txt = (stories.mishi || []).map(l => l[1]).join('');
    ok(/三十七/.test(txt) && /尸虫丸/.test(txt) && /第六层/.test(txt),
       '台词守住三处原著硬点：三十七岁 / 尸虫丸 / 第六层', txt.slice(0, 60));
    ok(!/三十年/.test(txt) && !/七盏灯/.test(txt),
       '不写「困在凡躯三十年」与「七盏油灯」这两处旧偏差', null);
    const gi = st.steps.findIndex(s => s.t === 'act' && s.anim === 'give');
    const box = st.steps.findIndex(s => s.t === 'prop' && s.n === 'box');
    const qh = st.steps.findIndex(s => s.t === 'actor' && s.who === 'quhun' && s.show);
    ok(box > 0 && gi > box, '先取檀木盒，再递到韩立面前', { box, gi });
    ok(qh > gi, '铁奴在摊牌之后才踏进石门（不提前到摊牌拍）', { qh, gi });
    const ghost = st.actors.find(a => a.id === 'yuzitong');
    ok(ghost && ghost.ghost === true, '余子童以元神的半透明幽影出现，不做成活人', ghost);
  } else if (id === 'wagang') {
    const spr = st.actors.map(a => a.spr);
    ok(spr.includes('hanli') && spr.includes('wanshanxiao'),
       '怪坡两人到位：韩立与白衣少年万小山', spr);
    ok(kinds.includes('mist') && kinds.includes('pine'),
       '谷外用 mist 白雾 + pine 松林（怪坡「常年被浓浓白雾笼罩」是这场的招牌）', kinds);
    const txt = (stories.wagang || []).map(l => l[1]).join('');
    ok(/枯崖山/.test(txt) && /万小山/.test(txt) && /通音符/.test(txt),
       '台词守住三处原著硬点：枯崖山万家 / 万小山 / 通音符', txt.slice(0, 40));
    // 考据红线：第126~128章韩立并不知道身上那块令牌叫「升仙令」，万小山也没看过它。
    // 升仙令是第141章《青溪笔录》才揭出的事，一句都不许前移到这里。
    ok(!/升仙令/.test(txt) && !/认令不认人/.test(txt),
       '怪坡段不得出现「升仙令 / 七派认令不认人」（那是 ch141 才揭出的事，时间线红线）', null);
    const md = st.steps.findIndex(s => s.t === 'act' && s.anim === 'meditate');
    const wj = st.steps.findIndex(s => s.t === 'prop' && s.n === 'warmjade');
    ok(wj > 0 && md > wj, '先取出暖阳宝玉，再盘坐拔寒毒', { wj, md });
    const arrive = st.steps.findIndex(s => s.t === 'actor' && s.who === 'wanshanxiao' && s.show);
    const lead = st.steps.findIndex(s => s.t === 'act' && s.who === 'hanli' && s.anim === 'point');
    ok(arrive > md && lead > arrive, '万小山先跑来拜门，韩立才抬手带路（原著是韩立领路）', { arrive, lead });
    const toss = st.steps.findIndex(s => s.t === 'act' && s.anim === 'throw');
    ok(toss > lead, '带路之后才抛通音符开雾', { toss, lead });
  } else if (id === 'tainan') {
    const spr = st.actors.map(a => a.spr);
    ok(['hanli','wanshanxiao','qingyan'].every(x => spr.includes(x)),
       '广场三人到位：韩立 / 万小山 / 青颜真人', spr);
    ok(kinds.includes('paved') && kinds.includes('stall') && kinds.includes('stonelamp'),
       '谷内用 paved 青砖广场 + stall 货摊 + stonelamp 灵石灯', kinds);
    ok(st.tone === 'dusk', '太南小会是入夜戏，用 dusk 场调（天光退了靠灵石灯照）', st.tone);
    const txt = (stories.tainan || []).map(l => l[1]).join('');
    ok(/青颜真人/.test(txt) && /第八层/.test(txt) && /木属性/.test(txt),
       '台词守住三处原著硬点：青颜真人 / 木属性 / 已到第八层', txt.slice(0, 40));
    ok(!/升仙令/.test(txt) && !/认令不认人/.test(txt),
       '谷内段同样不得出现「升仙令 / 认令不认人」', null);
    ok(/白石/.test(txt) && /不放油/.test(txt),
       '灯盏里不放灯油、托一块拳头大的白石（ch129 原文）', null);
    const gz = st.steps.findIndex(s => s.t === 'act' && s.anim === 'gaze');
    const lv = st.steps.findIndex(s => s.t === 'say' && s.li && s.li[0] === 8);
    ok(gz > 0 && lv > gz, '青颜真人先审视，再说破第八层', { gz, lv });
    const gone = st.steps.findIndex(s => s.t === 'walk' && s.who === 'wanshanxiao' && s.to && s.to[0] > 150);
    ok(gone > lv, '说破修为之后万小山才被带回族中长辈处', { gone, lv });
  } else if (id === 'jiayuan') {
    const spr = st.actors.map(a => a.spr);
    ok(['hanli','quhun','sunergou','heixiong'].every(x => spr.includes(x)),
       '码头上四人到位：韩立 / 曲魂 / 孙二狗 / 黑熊', spr);
    ok(kinds.includes('river') && kinds.includes('dock') && kinds.includes('shed') && kinds.includes('crate'),
       '小码头用 river 河面 + dock 木栈 + shed 竹棚 + crate 烂筐破袋（ch100 原样）', kinds);
    ok(kinds.includes('wall'), '黑水巷两岸是 wall 高墙，人贴着墙根走', kinds);
    const txt = (stories.jiayuan || []).map(l => l[1]).join('');
    ok(/四平帮/.test(txt) && /铁拳会/.test(txt) && /孙二狗/.test(txt) && /黑熊/.test(txt),
       '台词守住码头那一场的原著硬点：四平帮 / 铁拳会 / 孙二狗 / 黑熊', txt.slice(0, 40));
    ok(/腐心丸/.test(txt) && /解药/.test(txt),
       '收服的手段是那颗「腐心丸」与一月一次的解药（ch103）', null);
    ok(/杀了他们，不用留手/.test(txt), '曲魂出手是韩立亲口下的令（ch102 原话）', null);
    // 时间线红线：暖阳宝玉这会儿还在墨府，码头这一场谁都还没见着它 ——
    // 只允许「遗书说它在墨府」那一句提到名字，不许有第二处，更不许墨彩环/欧阳飞天提前登场。
    const jyLines = (stories.jiayuan || []).map(l => l[1]);
    ok(!jyLines.some(t => /墨彩环/.test(t)) && !jyLines.some(t => /欧阳飞天/.test(t))
       && jyLines.filter(t => /暖阳宝玉/.test(t)).length === 1,
       '码头段不得提前出现墨彩环 / 欧阳飞天；暖阳宝玉只在「遗书说它在墨府」那一句被提到', null);
    const palm = st.steps.findIndex(s => s.t === 'act' && s.who === 'quhun' && s.anim === 'palm');
    const thrust = st.steps.findIndex(s => s.t === 'act' && s.who === 'hanli' && s.anim === 'thrust');
    ok(palm > 0 && thrust > palm, '曲魂先屠场，韩立才一剑穿黑熊的喉咙', { palm, thrust });
    const pill = st.steps.findIndex(s => s.t === 'prop' && s.n === 'pill');
    const sw2 = st.steps.findIndex(s => s.t === 'act' && s.who === 'sunergou' && s.anim === 'swallow');
    ok(pill > thrust && sw2 > pill, '先杀黑熊、再递药丸，孙二狗最后才吞下去', { pill, sw2 });
    ok(st.steps.some(s => s.t === 'fade' && s.from === 0 && s.to === 1)
       && st.steps.some(s => s.t === 'actor' && s.who === 'hanli' && s.x === 736),
       '码头与黑水巷之间用 fade + 挪位换场（两条街不在同一个地方）', null);
    // 镜头红线：黑水巷在世界坐标的另一头（x≈700~1100），cam.dx 不离位的话，
    // 这一整场围杀都演在画外 —— 标签、动作、台词的闸门全绿，实拍出来只有一片空码头。
    const jyCams = st.steps.filter(s => s.t === 'cam');
    ok(jyCams.some(s => (s.dx || 0) >= 800),
       '有一拍 cam 把机位从码头搬到黑水巷（dx ≥ 800）', jyCams.map(s => s.dx));
  } else if (id === 'mofu') {
    const spr = st.actors.map(a => a.spr);
    ok(['hanli','yanfuren','mocaihuan','lieru','liuru','wangru'].every(x => spr.includes(x)),
       '墨府五人到位：韩立 / 严氏 / 墨彩环 / 二夫人李氏 / 三夫人刘氏 / 五夫人王氏', spr);
    ok(kinds.includes('floor') && kinds.includes('table') && kinds.includes('screen')
       && kinds.includes('candle') && kinds.includes('lamp'),
       '小楼内室用 floor 石砖 + table 案几 + screen 折屏 + candle 白蜡烛 + lamp 灯烛', kinds);
    ok(kinds.includes('herb') && kinds.includes('bamboo'),
       '后院那一片药草与竹林都在（ch108 先闻出药草香）', kinds);
    const txt = (stories.mofu || []).map(l => l[1]).join('');
    ok(/纹龙戒/.test(txt) && /弟子韩立/.test(txt),
       '认亲靠那枚纹龙戒与「弟子韩立，奉墨师之命」（ch109 原话）', txt.slice(0, 40));
    ok(/千人醉/.test(txt) && /清灵散/.test(txt),
       '蜡烛里是迷药千人醉，韩立事先吃过清灵散（ch116~117）', null);
    ok(/修仙者/.test(txt) && /欧阳飞天/.test(txt) && /吴剑鸣/.test(txt),
       '修仙者身份被叫破、要杀的是欧阳飞天、吴剑鸣是他派来的七弟子', null);
    // 考据红线：墨府早就识破吴剑鸣是冒牌货（ch108 严氏亲口），不能写成「墨府被骗了」
    ok(/冒牌货/.test(txt) && /破绽/.test(txt),
       '严氏与墨彩环那场夜谈要点明「冒牌货」与「别让他看出破绽」（墨府在做戏，不是被骗）', null);
    // 交玉的是严氏：ch126 回述「严氏确认完首级后，当场就把宝玉拿出来」
    ok(!/嫁妆/.test(txt)
       && !(stories.mofu || []).some(l => /墨彩环/.test(l[0]) && /宝玉/.test(l[1])),
       '墨彩环不得当场把宝玉当嫁妆塞给韩立（交玉的是严氏，ch126 回述）', null);
    const rg = st.steps.findIndex(s => s.t === 'prop' && s.n === 'ring');
    const thr = st.steps.findIndex(s => s.t === 'act' && s.anim === 'throw');
    ok(rg > 0 && thr > rg, '先摸出纹龙戒，再隔着窗纸扔进屋', { rg, thr });
    const fl = st.steps.findIndex(s => s.t === 'act' && s.anim === 'flame');
    const cry = st.steps.findIndex(s => s.t === 'say' && s.li && s.li[0] === 19);
    ok(fl > 0 && cry > fl, '指尖先腾起火球，李氏才叫出「修仙者！」', { fl, cry });
    const mao = st.steps.findIndex(s => s.t === 'say' && s.li && s.li[0] === 25);
    const wu = st.steps.findIndex(s => s.t === 'say' && s.li && s.li[0] === 26);
    ok(mao > 0 && wu > mao, '先点出欧阳飞天，再补一句吴剑鸣是他派来的', { mao, wu });
    ok(st.steps.some(s => s.t === 'act' && s.anim === 'sneak'),
       '夜入后院那一段用 sneak 贴着墙根走（不是大摇大摆走进去）', null);
    // 同上：小楼内室在世界坐标 x≈700~1260，机位不搬过去，整场「火弹术翻脸」都在画外
    const mfCams = st.steps.filter(s => s.t === 'cam');
    ok(mfCams.some(s => (s.dx || 0) >= 800),
       '有一拍 cam 把机位从后院搬到小楼内室（dx ≥ 800）', mfCams.map(s => s.dx));
  } else if (id === 'xiaoxiang') {
    const spr = st.actors.map(a => a.spr);
    ok(['hanli','shenzhongshan','xiaojinzhi','qianjin','fanju','shensan'].every(x => spr.includes(x)),
       '潇湘院六人到场：韩立 / 沈重山 / 小金芝 / 钱进 / 范沮 / 沈三', spr);
    ok(['pei1','pei2','pei3'].every(x => st.actors.some(a => a.id === x)),
       '三大护法身边各有一名陪酒女子（ch121 原话「怀内都有一位面貌姣好的女子坐陪着」）', null);
    ok(kinds.includes('floor') && kinds.includes('table') && kinds.includes('chair')
       && kinds.includes('screen') && kinds.includes('candle') && kinds.includes('lamp'),
       '包房用 floor 石砖 + table 矮桌 + chair 交椅 + screen 折屏 + candle 红烛 + lamp 灯烛', kinds);
    ok(kinds.includes('paved') && kinds.includes('post'),
       '檐下是青砖 + 檐柱（人要站在屋外等那一盏茶的工夫）', kinds);
    const txt = (stories.xiaoxiang || []).map(l => l[1]).join('');
    ok(/全杀了就是/.test(txt) && /引魂钟/.test(txt) && /曲魂/.test(txt),
       '定计那一截必须有「全杀了就是」、曲魂与引魂钟（ch120 原话）', null);
    ok(/李二/.test(txt), '冒名顶替的由头是替「李二」跑腿（ch122 原话，不是「小六子」之类自造）', null);
    ok(/笑魂散/.test(txt) && /清灵散/.test(txt),
       '毒是笑魂散、韩立事先吃过清灵散（ch122）', null);
    ok(/王嬷嬷/.test(txt), '小金芝抬出王嬷嬷挡驾（ch121 原话）', null);
    ok(/数百口人/.test(txt), '小金芝那句「潇湘院上上下下数百口人」，不是「几十人」', null);
    // 考据红线：本段只该是四平帮与天霸门的事，不能把欧阳飞天 / 墨府的人和这一场搅在一起
    ok(!/欧阳飞天/.test(txt) && !/墨彩环/.test(txt) && !/严氏/.test(txt),
       '潇湘院这一场不得混入欧阳飞天 / 墨彩环 / 严氏（那是墨府那一段的人物）', null);
    // 五人说话：少一个，包房里那场「试吃」的推诿就立不住
    const who = new Set((stories.xiaoxiang || []).map(l => l[0]));
    ok(['钱进','范沮','小金芝','沈重山','沈三','韩立','孙二狗'].every(x => who.has(x)),
       '七个说话人到齐（孙二狗只在客栈与收场露面）', [...who]);
    // 时序红线：先试吃、再毒发；先钱进、再沈重山；范沮与沈三最后冲到门口才倒
    const idxOf = (pred) => st.steps.findIndex(pred);
    const drink = idxOf(s => s.t === 'act' && s.anim === 'drink');
    const writhe = idxOf(s => s.t === 'act' && s.anim === 'writhe');
    const qFall = idxOf(s => s.t === 'actor' && s.who === 'qianjin' && s.rot != null);
    const sFall = idxOf(s => s.t === 'actor' && s.who === 'shenzhongshan' && s.rot != null);
    const fFall = idxOf(s => s.t === 'actor' && s.who === 'fanju' && s.rot != null);
    ok(drink > 0 && writhe > drink, '先当着满屋人的面喝下那杯酒，毒发才在门后发生', { drink, writhe });
    ok(qFall > writhe && sFall > qFall, '钱进喝得最多先倒，沈重山第二个倒（ch122 原话顺序）', { qFall, sFall });
    ok(fFall > sFall, '范沮与沈三要到门口才滑倒 —— 不能跟钱进一起倒', { fFall, sFall });
    // 镜头红线：包房 / 檐下 / 正堂分别在世界坐标 x≈1500 / 2300 / 3190，
    // 三处都得有 cam 把机位搬过去，否则整段演在画外（jiayuan / mofu 都栽过这一跤）
    const xxCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx || 0);
    ok(xxCams.filter(v => v >= 800).length >= 3,
       '机位分别搬到包房 / 檐下 / 正堂（≥800 的 cam 至少三拍）', xxCams);
    ok(xxCams.indexOf(0) < 0, '第一场客栈就在开演机位上，不需要 dx:0 的归位拍（原地不动才对）', xxCams);
    // 檐下与包房之间是来回剪的：出屋、剪回屋里看毒发、再剪回檐下、再进屋察看
    let cut = 0, last = null;
    for (const s of st.steps) {
      if (s.t !== 'cam') continue;
      const v = s.dx || 0;
      if (last != null && Math.abs(v - last) > 400) cut++;
      last = v;
    }
    ok(cut >= 3, '包房与檐下之间至少三次大跨度切镜（出屋 / 看毒发 / 回檐下 / 再进屋）', cut);
    ok(st.steps.some(s => s.t === 'prop' && s.n === 'tray')
       && st.steps.some(s => s.t === 'prop' && s.n === 'flagon')
       && st.steps.some(s => s.t === 'prop' && s.n === 'silver'),
       '托盘 / 酒壶 / 二两银子三件道具都要真上场（不是只登记在 PROPS 里）', null);
  } else if (id === 'duba') {
    const spr = st.actors.map(a => a.spr);
    ok(spr.includes('ouyangfeitian') && st.actors.some(a => a.id === 'yanfuren'),
       '欧阳飞天与严氏都要真人到场（剑符削的是他，交玉的是她）', spr);
    ok(kinds.includes('pine') && kinds.includes('wall') && kinds.includes('table') && kinds.includes('chair'),
       '庭园有松林与围墙，正厅有条案与交椅（赏月与交玉两处都不能是空场）', kinds);
    const txt = (stories.duba || []).map(l => l[1]).join('');
    ok(/赏月/.test(txt) && /剑符/.test(txt) && /胎记/.test(txt),
       '削头三件套：赏月良机 / 剑符 / 验旧伤与胎记（ch126 回述原文）', null);
    ok(/霸王甲/.test(txt) && /暗器/.test(txt),
       '霸王甲刀枪不入、他多半把剑符当了暗器没躲（ch126 原文）', null);
    ok(/暖阳宝玉/.test(txt) && /两讫/.test(txt),
       '交玉：严氏验毕首级当场两讫（不是先给玉再办事）', null);
    const who = new Set((stories.duba || []).map(l => l[0]));
    ok(!who.has('墨彩环') && !who.has('孙二狗'),
       '回述段不得混入墨彩环 / 孙二狗（那两段各有各的场）', [...who]);
    const slash = st.steps.findIndex(s => s.t === 'act' && s.anim === 'slash');
    const ofall = st.steps.findIndex(s => s.t === 'actor' && s.who === 'ouyang' && s.rot != null);
    ok(slash > 0 && ofall > slash, '剑符先出鞘，人头才落地', { slash, ofall });
    const jadeGive = st.steps.findIndex(s => s.t === 'prop' && s.n === 'warmjade' && s.who === 'yanfuren');
    const jadeTake = st.steps.findIndex(s => s.t === 'prop' && s.n === 'warmjade' && s.who === 'hanli');
    ok(jadeGive > 0 && jadeTake > jadeGive, '宝玉先托在严氏掌上，再交到韩立手上', { jadeGive, jadeTake });
    const dbCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx || 0);
    ok(dbCams.some(v => v >= 800),
       '有一拍 cam 把机位从庭园搬到墨府正厅（dx ≥ 800）', dbCams);
    ok(dbCams.indexOf(0) < 0, '第一场庭园就在开演机位上，不需要 dx:0 的归位拍', dbCams);
  } else if (id === 'yaoyuan') {
    const spr = st.actors.map(a => a.spr);
    ok(spr.includes('mashibo') && spr.includes('yuzhishi'),
       '马师伯与于执事都要真人到场（考较与领差两场缺一不可）', spr);
    ok(kinds.includes('herb') && kinds.includes('shed'),
       '药田畦与园中茅屋都要在（ch151「数间茅草屋位于园子中央」）', kinds);
    const txt = (stories.yaoyuan || []).map(l => l[1]).join('');
    ok(/子夜花/.test(txt) && /白鹤芝/.test(txt) && /十分之一/.test(txt),
       '认药考较三件套：报偏门药名 + 「十分之一」原话（ch151 原文）', null);
    ok(/法宝残片/.test(txt) && /绿液/.test(txt),
       '埋瓶遮掩要提法宝残片；绿液口径与 yaoshan 捡瓶 / yaopu 绿液区一致', null);
    const who = new Set((stories.yaoyuan || []).map(l => l[0]));
    ok(!who.has('吴风') && !who.has('叶师叔'),
       '传功师兄吴风与叶师叔不进这场戏（叶师叔换丹在 huangfeng 段已演过）', [...who]);
    const dig = st.steps.findIndex(s => s.t === 'act' && s.anim === 'dig');
    const bottle = st.steps.findIndex(s => s.t === 'prop' && s.n === 'bottle');
    ok(dig > 0 && bottle > dig, '先挖坑再埋瓶', { dig, bottle });
    const yyCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx || 0);
    ok(yyCams.some(v => v >= 800),
       '有一拍 cam 把机位从园门口搬到药田角（dx ≥ 800）', yyCams);
  } else if (id === 'huangfeng') {
    const spr = st.actors.map(a => a.spr);
    ok(spr.includes('yeshishu') && st.actors.some(a => a.id === 'zhishi'),
       '叶师叔与测灵执事都要真人到场（ch144~145 换丹与入门两场缺一不可）', spr);
    ok(spr.includes('bandit') && st.actors.some(a => a.id === 'wanshanxiao'),
       '山道劫杀三名散修与万小山都要到场（补写演绎，canon 注明非原著原文）', spr);
    ok(kinds.includes('stele') && kinds.includes('paved') && kinds.includes('floor'),
       '测灵碑 / 山门广场 / 客舍地板三处布景都要在（测灵与换丹不能站在野地里）', kinds);
    const txt = (stories.huangfeng || []).map(l => l[1]).join('');
    ok(/升仙令/.test(txt) && /四灵根/.test(txt) && /伪灵根/.test(txt),
       '入门三件套：升仙令 / 四灵根 / 伪灵根（ch141~144 原著口径）', null);
    ok(/陆鸣远/.test(txt) && /百药园/.test(txt),
       '换丹两件套：丹是给陆鸣远留的 / 差事挑了百药园（ch144~145 原著口径）', null);
    const orderOut = st.steps.findIndex(s => s.t === 'prop' && s.n === 'order' && s.who === 'hanli');
    const bowZhi = st.steps.findIndex(s => s.t === 'act' && s.who === 'zhishi' && s.anim === 'bow');
    ok(orderOut > 0 && bowZhi > orderOut, '升仙令先出袖，执事脸色才变', { orderOut, bowZhi });
    const yeIn = st.steps.findIndex(s => s.t === 'actor' && s.who === 'yeshishu' && s.show);
    const fistMe = st.steps.findIndex(s => s.t === 'act' && s.who === 'hanli' && s.anim === 'fist');
    ok(yeIn > 0 && fistMe > yeIn, '叶师叔先到场，韩立才抱拳应下差事', { yeIn, fistMe });
    const hfCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx || 0);
    ok(hfCams.some(v => v >= 800) && hfCams.some(v => v >= 1800),
       '三场两跳：山道 → 山门（dx ≥ 800）→ 客舍（dx ≥ 1800）', hfCams);
    ok(st.actors.some(a => a.id === 'ze3') && st.steps.some(s => s.t === 'walk' && s.who === 'ze3'),
       '第三个散修是走进林子而不是原地消失（原著口径：一人逃进林子）', null);
  } else if (id === 'zhangtie') {
    // 支线：韩立回后山收旧物。张铁此时已是尸傀（曲魂），不能当活人站上台。
    ok(kinds.includes('ruin') && kinds.includes('stoneblock'),
       '半塌石室与练功石两样都要在（石室不能画成完整房子，练功石不能画成方框）', kinds);
    ok(st.actors.length === 1 && st.actors[0].id === 'hanli',
       '只有韩立一人到场（张铁已成尸傀，本段不出场）', st.actors.map(a => a.id));
    const ztTxt = (stories.zhangtie || []).map(l => l[1]).join('');
    ok(/象甲功/.test(ztTxt) && /赤水峰/.test(ztTxt) && /尸傀/.test(ztTxt),
       '三处原著锚点：象甲功 / 赤水峰顶水 / 墨居仁要一具尸傀', null);
    const ztPick = st.steps.findIndex(s => s.t === 'act' && s.anim === 'pickup');
    const ztClear = st.steps.findIndex(s => s.t === 'prop' && s.clear);
    const ztHand = st.steps.findIndex(s => s.t === 'prop' && s.who === 'hanli' && s.n === 'token7');
    ok(ztPick > 0 && ztClear > ztPick && ztHand > ztClear,
       '先拾牌 → 石面清空 → 才拿在手里翻看（石面上不能还压着那块牌）', { ztPick, ztClear, ztHand });
  } else if (id === 'heixiang') {
    ok(kinds.includes('lane') && kinds.includes('wall') && kinds.includes('table'),
       '夯土巷 + 巷底砖墙 + 摊桌（后巷要夹得出巷子，摊桌要有腿）', kinds);
    ok(st.actors.some(a => a.id === 'sanxiu' && a.spr === 'daoshi')
       && st.steps.some(s => s.t === 'actor' && s.who === 'sanxiu' && s.show),
       '散修从棚影里现身（散修道士精灵）', st.actors.map(a => a.id));
    const hxTxt = (stories.heixiang || []).map(l => l[1]).join('');
    ok(/玄铁/.test(hxTxt) && /寒铁/.test(hxTxt) && /筑基/.test(hxTxt),
       '玄铁 / 寒铁 / 筑基之前（补写演绎，原著此处买的是符材与种子）', null);
    const hxOre = st.steps.findIndex(s => s.t === 'prop' && s.n === 'ore');
    const hxSay = st.steps.findIndex(s => s.t === 'say' && (stories.heixiang[s.li[0]] || [])[1]
      && /玄铁三块/.test(stories.heixiang[s.li[0]][1]));
    const hxClear = st.steps.findIndex(s => s.t === 'prop' && s.clear);
    ok(hxOre > 0 && hxSay > hxOre && hxClear > hxSay,
       '黑铁先摊上桌，散修才报价，拿了铁再清摊（顺序反了就成空桌报价）', { hxOre, hxSay, hxClear });
  } else if (id === 'yaopu') {
    ok(kinds.includes('herb') && kinds.includes('hut') && kinds.includes('table'),
       '药畦 / 园中茅屋 / 畦边药案三样都要在（绿液区得看得见畦和屋）', kinds);
    ok(st.actors.some(a => a.spr === 'ape' && !a.show)
       && st.steps.some(s => s.t === 'actor' && s.who === 'ape' && s.show),
       '灵猿先藏在画外，收场才摸进来（它是本图 boss，不能一开演就站在畦里）', st.actors.map(a => a.id));
    const ypTxt = (stories.yaopu || []).map(l => l[1]).join('');
    ok(/这不可能/.test(ypTxt) && /二十多株/.test(ypTxt) && /记名弟子/.test(ypTxt),
       '马师伯「见了鬼」三处原著措辞：这不可能 / 二十多株灵药 / 记名弟子（ch212）', null);
    ok(/玉髓芝/.test(ypTxt) && /紫猴花/.test(ypTxt) && /天灵果/.test(ypTxt),
       '筑基丹三主药齐名（原著：整个黄枫谷一株都没有）', null);
    ok(/黄龙草/.test(ypTxt) && /九个花瓣/.test(ypTxt) && /忘忧果/.test(ypTxt),
       'ch25 原文三样征状：黄龙草发紫 / 苦莲花九瓣 / 忘忧果皮黑', null);
    const ypBottle = st.steps.findIndex(s => s.t === 'prop' && s.who === 'hanli' && s.n === 'bottle');
    const ypPut = st.steps.findIndex((s, k) => k > ypBottle && s.t === 'prop' && s.who === 'hanli' && s.n === null);
    const ypApe = st.steps.findIndex(s => s.t === 'actor' && s.who === 'ape' && s.show);
    ok(ypBottle > 0 && ypPut > ypBottle && ypApe > ypPut,
       '先取瓶滴绿液 → 瓶收回怀里 → 夜里灵猿才摸进来（顺序反了就成了当着人偷药）', { ypBottle, ypPut, ypApe });
    ok(st.steps.filter(s => s.t === 'weather').map(s => s.kind).includes('mist'),
       '入夜改换雾气（本段不设 night 场调，夜里靠黑场与雾交代）',
       st.steps.filter(s => s.t === 'weather').map(s => s.kind));
  } else if (id === 'zhuji') {
    // 主线第十图：地火之屋（筑基）。两场一条长带 + cam dx 换镜。
    ok(kinds.includes('rockfloor') && kinds.includes('firemouth') && kinds.includes('stoneDoor'),
       '坞石地 / 八龙首地火口 / 石门三样都要在（ch214 靠这三样才认得出是地火之屋）', kinds);
    ok(st.actors.some(a => a.spr === 'zayi' && !a.show) && st.actors.some(a => a.spr === 'hanli'),
       '管地火的丑汉用 CROWD 的 zayi 杂役装，且默认藏在画外、由分镜请出来',
       st.actors.map(a => a.id));
    ok(typeof st.opaque === 'string' && /^#/.test(st.opaque),
       'opaque 给的是坞石底色（室内暗场），不是宣纸 true —— 否则整屏发白', st.opaque);
    const zjTxt = (stories.zhuji || []).map(l => l[1]).join('');
    ok(/三年/.test(zjTxt) && /一枚筑基丹/.test(zjTxt) && /孝敬/.test(zjTxt),
       'ch213 三处硬点：三年备料 / 王师叔只送来一枚筑基丹 / 李师祖改成「孝敬」', null);
    ok(/三十六间/.test(zjTxt) && /十九号/.test(zjTxt) && /屋门一关/.test(zjTxt),
       'ch214 三处硬点：三十六间地火间 / 十九号屋子 / 屋门一关就断了联系', null);
    ok(/八个龙首/.test(zjTxt) && /紫色火苗/.test(zjTxt) && /银丝鼎/.test(zjTxt),
       'ch214 器物名：八个龙首 / 紫色火苗 / 银丝鼎（鼎名是原文，别写成「丹炉」了事）', null);
    ok(/火灵/.test(zjTxt), '本图 boss 是地火凝成的火灵，收场必须点名', null);
    // 顺序：丑汉先领路 → 退出通道 → 才换镜到十九号石屋
    const zjChou = st.steps.findIndex(s => s.t === 'actor' && s.who === 'chou' && s.show);
    const zjChouOut = st.steps.findIndex(s => s.t === 'actor' && s.who === 'chou' && !s.show);
    const zjCam = st.steps.findIndex(s => s.t === 'cam' && s.dx > 800);
    ok(zjChou > 0 && zjChouOut > zjChou && zjCam > zjChouOut,
       '丑汉先进场领路、退出通道之后镜头才换到十九号石屋（人还在通道里就换镜=人凭空消失）',
       { zjChou, zjChouOut, zjCam });
    // 顺序：掐诀点火 → 控火炼丹 → 火灵撞炉
    const zjSeal = st.steps.findIndex(s => s.t === 'act' && s.anim === 'seal');
    const zjRefine = st.steps.findIndex(s => s.t === 'act' && s.anim === 'refine');
    const zjEmber = st.steps.findIndex(s => s.t === 'prop' && s.n === 'ember');
    ok(zjSeal > zjCam && zjRefine > zjSeal && zjEmber > zjRefine,
       '掐诀点地火 → 掌压炉口控火 → 火灵才翻上来（顺序反了就成了先炸后炼）',
       { zjSeal, zjRefine, zjEmber });
    const zjPot = st.steps.findIndex(s => s.t === 'prop' && s.n === 'cauldron');
    ok(zjPot > 0 && zjPot < zjSeal, '丹炉先悬在圆敦上方，掐诀之前就得在画里', { zjPot, zjSeal });
  } else if (id === 'yanjia') {
    // 主线第十一图：燕家堡（燕翎堡）。三场一条长带：接引峰 → 堡门 → 竞武场。
    ok(kinds.includes('rampart') && kinds.includes('wardome') && kinds.includes('banner'),
       '城墙垛口 / 白色光罩 / 招旗三样都要在（ch247 就是靠这三样认出「燕家堡在比试」）', kinds);
    ok(typeof st.opaque === 'string' && /^#/.test(st.opaque),
       'opaque 给的是山间天色 —— 露天戏不铺宣纸白底，否则三场一起变成晴空白日', st.opaque);
    const yjCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(yjCams.length >= 2 && yjCams[1] > yjCams[0],
       '三场靠 cam dx 换镜，且越换越远（接引峰 0 → 堡门 → 竞武场）', yjCams);
    const yjTxt = (stories.yanjia || []).map(l => l[1]).join('');
    ok(/乾坤塔/.test(yjTxt) && /蔺州/.test(yjTxt) && /陆续失踪/.test(yjTxt),
       'ch245~246 三处硬点：头名彩头乾坤塔 / 燕家根基在蔺州燕梁山 / 近来有修士陆续失踪', null);
    ok(/双首/.test(yjTxt) && /请帖/.test(yjTxt) && /五色毫光/.test(yjTxt),
       'ch247 三处硬点：双首骛接引 / 验请帖 / 五色毫光散尽现堡', null);
    ok(/鬼灵门/.test(yjTxt) && /败了四场/.test(yjTxt) && /血修士/.test(yjTxt),
       'ch249 三处硬点：鬼灵门 / 燕家五场败四场 / 少门主点出自家血修士', null);
    ok(/魔道六宗/.test(yjTxt) && /掩月宗/.test(yjTxt),
       'ch253 鬼灵门的来头：天罗国魔道六宗之一、比越国最强的掩月宗还强三分', null);
    ok(st.actors.some(a => a.spr === 'yanling'), '燕铃（ch247 燕家小妹）在册', st.actors.map(a => a.spr));
    // 顺序：验帖注灵力 → 换镜进堡 → 光罩里斗法 → 堂兄倒下 → 少门主才开口
    const yjSeal = st.steps.findIndex(s => s.t === 'act' && s.anim === 'seal');
    const yjDome = st.steps.findIndex(s => s.t === 'cam' && s.dx > 1000);
    const yjFlame = st.steps.findIndex(s => s.t === 'act' && s.anim === 'flame');
    const yjFall = st.steps.findIndex(s => s.t === 'act' && s.anim === 'fall');
    const yjShao = st.steps.findIndex(s => s.t === 'actor' && s.who === 'shao' && s.show);
    ok(yjSeal > 0 && yjDome > yjSeal && yjFlame > yjDome && yjFall > yjFlame && yjShao > yjFall,
       '注灵力破禁 → 换镜进堡 → 绿袍人放黑气 → 堂兄被击落 → 少门主才开口（顺序乱了就成了先说话后动手）',
       { yjSeal, yjDome, yjFlame, yjFall, yjShao });
    // 跌倒不能只播一个 fall 动作：动作只是地上一道线与起尘，精灵本身仍旧站着。
    ok(st.steps.some(s => s.t === 'actor' && s.who === 'tang' && s.rot != null),
       '燕家堂兄被打落之后要把人放倒（rot），否则画面里「败了」的那个人还站着', null);
    ok(st.actors.some(a => a.spr === 'wangchan' && !a.show),
       '银鬼脸少门主默认藏在画外，由分镜请出来（一开场就在场，就没了「忽然开口」的分量）',
       st.actors.map(a => ({ id: a.id, show: !!a.show })));
    ok(st.steps.some(s => s.t === 'actor' && s.who === 'zhang' && s.show),
       '燕家长老要有人请上场（漏了这一步，台上只有两伙人对峙，没人喊「败了四场」）', null);
  } else if (id === 'yanjia_out') {
    // 燕家堡收场前段（ch253）：只演到报名为止；血云压顶那一下交给地图的追袭 Boss 战（outroBoss）。
    const yoKinds = st.zones.map(z => z.kind);
    ok(yoKinds.includes('ground') && yoKinds.filter(k => k === 'wall').length >= 2 && yoKinds.includes('mist'),
       '血灵阵缺口：石地 + 两道残墙 + 血雾（余烟用 mist 压住）', yoKinds);
    ok((stories.yanjia_out || []).length === 5 && st.steps.filter(s => s.t === 'say').length === 5,
       '前段 5 句：缺口退出 → 王蝉喝问 → 记名字 → 报「黄枫谷厉飞雨」→「厉飞雨。好。」', null);
    ok(st.steps.some(s => s.t === 'walk' && s.who === 'wangchan') && st.steps[st.steps.length - 1].t === 'fade',
       '收在王蝉压上来、镜头压黑接战（不把「打退」提前写在念白里）', null);
    const yoW = st.actors.find(a => a.id === 'wangchan');
    ok(yoW && yoW.show === false, '王蝉默认藏在画外，由分镜请出来', yoW);
  } else if (id === 'yanjia_out_b') {
    // 燕家堡收场后段（ch261~262）：打退追袭王蝉之后才演 —— 符箓炸云、墨蛟丹毒、金骷髅符宝。
    const ybKinds = st.zones.map(z => z.kind);
    ok(ybKinds.includes('ground') && ybKinds.filter(k => k === 'wall').length >= 2 && ybKinds.includes('mist'),
       '堡外乱石地 + 残墙 + 残血雾', ybKinds);
    ok((stories.yanjia_out_b || []).length === 6 && st.steps.filter(s => s.t === 'say').length === 6,
       '后段 6 句：符箓炸缝 → 毒雾吸回 →「……你！」→ 金骷髅咬黄芒 → 毒不致命 → 白捡一件符宝', null);
    const ybProps = st.steps.filter(s => s.t === 'prop').map(s => s.n);
    ok(ybProps.includes('talisman') && ybProps.includes('gold'),
       '七十余张符箓（talisman）与金骷髅符宝（gold）都有实物', ybProps);
    ok(st.steps.some(s => s.t === 'act' && s.who === 'wangchan' && s.anim === 'fall')
       && st.steps.some(s => s.t === 'walk' && s.who === 'wangchan'),
       '王蝉是毒发倒飞而走（fall + walk 出画），不是被剑光劈退', null);
    const ybW = st.actors.find(a => a.id === 'wangchan');
    ok(ybW && ybW.show === false, '后段开场王蝉同样藏画外、待分镜请出', ybW);
  } else if (id === 'jingu') {
    // 主线第十二图：金鼓原（ch272《一年》）。三场一条长带：七派营垒 → 原心乱石 → 阵裂。
    ok(kinds.filter(k => k === 'house').length >= 6,
       '营地要有成排的「大小不一的木屋石屋」（ch272 原文），至少六间才排得出前后层次', kinds);
    ok(st.zones.some(z => z.fill === '#c9a24a'),
       '金黄大屋（ch272「浑身涂成了金黄色…竟如同纯金制成一般」）必须上色，不能只是一间暗块', null);
    const jgMist = st.zones.filter(z => z.kind === 'mist' && z.tint);
    ok(jgMist.length >= 2,
       '薄雾 / 扬尘 / 黑气共用 mist，只换 tint —— 三处都得给色，否则全是同一条白雾', jgMist.map(z => z.tint));
    const jgDark = st.zones.filter(z => z.kind === 'banner' && z.dark);
    const jgLight = st.zones.filter(z => z.kind === 'banner' && !z.dark && !z.broken);
    ok(jgDark.length >= 3 && jgLight.length >= 1,
       '六宗的黑旗要成排（三面），不能只剩一两面挂在角落', { dark: jgDark.length, light: jgLight.length });
    ok(st.zones.some(z => z.kind === 'banner' && z.broken),
       '断旗要有一面（outro「只剩尸身与断旗」，也在这一图里先立起来）', null);
    ok(typeof st.opaque === 'string' && /^#/.test(st.opaque),
       'opaque 给的是扬尘天色 —— 荒原不铺宣纸白底', st.opaque);
    ok(st.tone === 'dusk',
       '场调走 dusk（ch272 金黄大屋「在落日的照射下」），压边一点暖才不像郊游', st.tone);
    const jgCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(jgCams.length >= 2 && jgCams[1] > jgCams[0],
       '三场靠 cam dx 换镜，且越换越远（营垒 0 → 原心 → 阵前）', jgCams);
    const jgTxt = (stories.jingu || []).map(l => l[1]).join('');
    ok(/金鼓原/.test(jgTxt) && /越国/.test(jgTxt) && /车骑国/.test(jgTxt),
       'ch272 地理硬点：越国与车骑国交界的金鼓原', null);
    ok(/高级炮灰/.test(jgTxt) && /灵石/.test(jgTxt) && /留下/.test(jgTxt),
       'ch272 身份硬点：押送灵石来此后被留下、成了七派的「高级炮灰」', null);
    ok(/一月一大打/.test(jgTxt) && /每日都小打/.test(jgTxt),
       'ch272 战争形态硬点：一月一大打、每日都小打', null);
    ok(/结丹修士/.test(jgTxt) && /一个都没少/.test(jgTxt),
       'ch272 消耗硬点：筑基各折数百，结丹修士一个都没少', null);
    ok(/灵兽山/.test(jgTxt) && /御灵宗/.test(jgTxt),
       'ch265 灵兽山本是魔道御灵宗的分支（韩立在矿底「已渐渐了解到了」）', null);
    ok(/争三日/.test(jgTxt),
       'ch346 令狐老祖「顶多为我们争取两三天的时间」——落成令文就是「争三日」', null);
    ok(/禁制大阵/.test(jgTxt) && /按门派/.test(jgTxt),
       'ch272 营地：在禁制大阵中若隐若现、按门派分片', null);
    ok(st.actors.some(a => a.spr === 'chenpangzi'),
       '陈胖子（ch272 金黄大屋里的胖摊主、ch273 揭出是陈巧倩的五伯）在册', st.actors.map(a => a.spr));
    ok(st.actors.some(a => a.spr === 'songmeng'),
       '四师兄宋蒙在册（ch273「双臂抱肩的站在屋外…仿佛放哨站岗一样」）', st.actors.map(a => a.spr));
    ok(st.actors.filter(a => !a.show).length >= 3,
       '原心与阵前的魔修、撤下来的弟子都默认藏在画外，由分镜请出来', st.actors.map(a => ({ id: a.id, show: !!a.show })));
    // 顺序：营地说完 → 换镜到原心 → 才换镜到阵前（先换镜后说话=话落在空场上）
    const jgCampSay = st.steps.findIndex(s => s.t === 'say' && s.li && s.li[0] === 3);
    const jgCam1 = st.steps.findIndex(s => s.t === 'cam' && s.dx === jgCams[0]);
    const jgCam2 = st.steps.findIndex(s => s.t === 'cam' && s.dx === jgCams[1]);
    ok(jgCampSay > 0 && jgCam1 > jgCampSay && jgCam2 > jgCam1,
       '营地那句在营垒里说、换到原心才讲原心、最后才到阵前', { jgCampSay, jgCam1, jgCam2 });
    // 跌倒不能只播 fall：动作只画地上一道线与起尘，精灵本身还站着。
    ok(st.steps.some(s => s.t === 'actor' && s.who === 'pa1' && s.rot != null)
       && st.steps.some(s => s.t === 'actor' && s.who === 'pa2' && s.rot != null),
       '原心被劈倒的七派修士、阵前被截住的弟子都要 rot 放倒（只播 fall 的话人还站着）', null);
    ok(st.steps.some(s => s.t === 'act' && s.anim === 'seal') && st.steps.some(s => s.t === 'act' && s.anim === 'gaze'),
       '传令符碎（掐诀）与看那道口子（审视）都有贴身动作', null);
  } else if (id === 'guchuan') {
    // 主线第十三图：古传送阵（ch268 钟乳洞 → ch271 破损的阵 → ch363《传送》）。
    // 与前面十九段最大的不同：这场戏在地底下，没有天空、没有地平线、没有可当背景的远景，
    // 全靠「掏出来的洞窟」本身撑 —— 所以地形是全新的一套，不能拿 wall / rockfloor 套。
    ok(kinds.filter(k => k === 'cavern').length >= 3,
       '三场各要一段 cavern（洞顶参差的下缘 + 远壁层理 + 往黑里没下去的地脚），少一段就散', kinds);
    ok(kinds.filter(k => k === 'cavefloor').length >= 3,
       '三场各要一段 cavefloor（湿黑岩地面），只铺洞顶不铺地，人是站在一片黑里的', kinds);
    ok(kinds.filter(k => k === 'stalactite').length >= 8,
       '钟乳石 / 石笋要够密：齐刷刷两根就是一排牙，撑不出「四通八达的钟乳洞」（ch268）',
       kinds.filter(k => k === 'stalactite').length);
    ok(st.zones.some(z => z.kind === 'stalactite' && z.up),
       '石笋要从地面往上戳（up）—— 全是倒挂的，洞里就只有洞顶没有地面', null);
    const gcArray = st.zones.filter(z => z.kind === 'array');
    ok(gcArray.length === 2 && gcArray.every(z => !!z.name),
       '两座阵台各给一个 name：分镜要靠 name 点灯（低阶灵石那一下 / 换中阶之后 / 收场黄光大涨）',
       gcArray.map(z => z.name));
    ok(gcArray[0].lit === 0 && gcArray[1].lit >= 1,
       '场一那座开场是灭的（未通电），场三那座开场就是亮的', gcArray.map(z => z.lit));
    ok(kinds.filter(k => k === 'skylight').length === 1,
       '洞顶破口只有一处（ch363「不知被什么法器彻底掀开了」）', kinds);
    const gcDome = st.zones.filter(z => z.kind === 'wardome');
    ok(gcDome.length === 1 && gcDome[0].five === true,
       '颠倒五行阵是「五色的光幕」（ch363），wardome 必须开 five；只给白罩描彩边读成白灯罩挂彩带',
       gcDome.map(z => ({ five: !!z.five })));
    ok(st.tone === 'cave',
       '场调走 cave：indoor 的暖褐会把钟乳染成土墙，night 的冷蓝像露天地面', st.tone);
    ok(typeof st.opaque === 'string' && /^#/.test(st.opaque),
       'opaque 先铺一层近黑底（地下没有天光），再把洞窟画上去', st.opaque);
    const gcCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(gcCams.length >= 2 && gcCams[0] >= 700 && gcCams[1] > gcCams[0],
       '三场靠 cam dx 换镜（0 → 洞顶 → 阵心），演员被挪到世界另一头就必须补 cam，'
       + '否则整场戏演在画外', gcCams);
    // ── 原著硬点（逐句有锚，写错就是张冠李戴）──
    const gcTxt = (stories.guchuan || []).map(l => l[1]).join('');
    // 有些硬点是「谁在说」而不是「说了什么」（王蝉这两个字只出现在说话人栏里），
    // 单独拼一份带说话人的全文来断言，别把说话人当台词查。
    const gcAll = (stories.guchuan || []).map(l => l[0] + '：' + l[1]).join('');
    ok(/钟乳洞/.test(gcTxt),
       'ch268 地形硬点：被魔道逼进的是一处「四通八达的钟乳洞」', null);
    ok(/缺了一角|破损/.test(gcTxt),
       'ch271 器物硬点：「传送阵的一角已破损掉了」—— 阵必须是坏的，开场就全好，后头描阵纹那七天没由头', null);
    ok(/六七天/.test(gcTxt) && /辛如音|如音/.test(gcTxt),
       'ch363 时长硬点：六七天日夜不眠照着辛如音修好的阵图补纹', null);
    ok(/黄芒/.test(gcTxt) && /白花花/.test(gcTxt) && /低阶灵石/.test(gcTxt),
       'ch363 因果硬点：低阶灵石只让阵黄芒一闪，拔出来白花花、灵气全无 —— '
       + '缺这一环，「换中阶灵石」就成了随手加码', null);
    ok(/颠倒五行阵/.test(gcTxt) && /五色/.test(gcTxt),
       'ch363 护身硬点：简化的颠倒五行阵、五色光幕', null);
    ok(/大挪移令/.test(gcTxt) && /蓝/.test(gcTxt),
       'ch271/363 令牌硬点：大挪移令，且是「蓝灿灿的」—— 蓝不是青、不是金（金的那件是升仙令）', null);
    ok(/王蝉/.test(gcAll) && /又是你/.test(gcTxt),
       'ch363 人物硬点：王蝉在燕翎堡之后第二次照面，「又是你？」', null);
    ok(/李氏兄弟|一老一少/.test(gcAll) && /古传送阵！/.test(gcTxt),
       'ch363 人物硬点：李氏兄弟一老一少，一眼认出古传送阵', null);
    ok(/虚空/.test(gcTxt),
       'ch363 收场硬点：「各种攻击，全都击到了一片虚空处」', null);
    // 台词里不许张冠李戴：这段只该出现矿底 / 传送这一条线
    ok(!/升仙令|燕翎堡堡主|黄枫谷/.test(gcTxt),
       'guchuan 台词没混进别的图的专名（升仙令 / 堡主 / 黄枫谷）', null);
    const gcSpr = st.actors.map(a => a.spr);
    ok(['wangchan', 'hermit', 'jintongzi', 'quhun'].every(x => gcSpr.includes(x)),
       '银面王蝉 / 白发老者（hermit）/ 锦衣幼童（jintongzi）/ 曲魂 四张精灵都复用既有素材，不新增',
       gcSpr);
    ok(!gcSpr.includes('liyitong') && !gcSpr.includes('yanling'),
       '燕翎堡的人没跟到矿底来（这一场只该有王蝉与李氏兄弟）', gcSpr);
    // ── 机制：这一图新增了 zone 步与 hold，都是必须的，不是顺手 ──
    const gcZoneSteps = st.steps.filter(s => s.t === 'zone');
    ok(gcZoneSteps.length >= 3 && gcZoneSteps.filter(s => s.lit != null).length >= 3,
       '低阶灵石点亮 → 灭掉 → 换中阶再亮，必须能运行时改同一座阵的 lit；'
       + '两座阵叠着演会同时亮，黑场硬切会把因果切掉', gcZoneSteps.map(s => s.label));
    ok(gcZoneSteps.some(s => s.show === false && /光幕/.test(s.name)),
       '五色光幕「爆裂了开来」之后要真的撤掉，不能只是台词说它碎了', null);
    ok(st.steps.some(s => s.t === 'prop' && s.n === 'order' && s.tint === 'blue'),
       '大挪移令是蓝色的（ch271「令牌蓝灿灿的」），金色那件是升仙令', null);
    ok(st.steps.some(s => s.t === 'act' && s.anim === 'sit' && s.hold),
       '曲魂「盘坐在传送阵边，一动不动」—— 盘坐只演 dur 秒就自动清掉，会变成站起来又坐下', null);
    ok(st.steps.filter(s => s.t === 'act' && s.hold).length >= 3,
       '蹲着描纹 / 盘坐 / 闭目掐诀这几拍都要 hold，撑过后头十几句台词', null);
    ok(st.steps.some(s => s.t === 'walk' && s.who === 'hanli'),
       '「退开两步」要真退：只播一个 guard 动作，人钉在阵边不动，光冲起来像没砸到他', null);
    ok(st.steps.filter(s => s.t === 'actor' && s.show === false).length >= 2,
       '传送之后韩立与曲魂都要从画面里消失（ch363「攻击全都击到虚空处」）', null);
    ok(st.steps.some(s => s.t === 'actor' && s.act === ''),
       '从洞窟盘坐挪到阵心时要把姿势清掉，否则曲魂一路盘着腿被挪过去', null);
    // 顺序：先把阵点着 → 才切洞顶 → 才切阵心（跳着来就变成先跑后点灯）
    const gcLit = st.steps.findIndex(s => s.t === 'zone' && s.lit === 1);
    const gcCam1 = st.steps.findIndex(s => s.t === 'cam' && s.dx === gcCams[0]);
    const gcCam2 = st.steps.findIndex(s => s.t === 'cam' && s.dx === gcCams[1]);
    ok(gcLit > 0 && gcLit < gcCam1 && gcCam1 < gcCam2,
       '阵先点亮 → 洞顶才被掀开 → 最后落回阵心传送', { gcLit, gcCam1, gcCam2 });
  } else if (id === 'kuixing') {
    // 主线第十四图：乱星海开篇（ch364《孤岛、巨舟》/ ch365《王长青》）。
    // 与 guchuan 正相反：这一场从「地底下」一路走到「大白天望海」，同一条带子里换昼夜，
    // 所以场调不能钉死在 stage 上，必须能中途切；也因此新增了 sea / cliffedge / boat /
    // sunhole / boulder 五件地形 —— 没有海，乱星海这一整批图都只能画成灰地。
    ok(kinds.filter(k => k === 'sea').length >= 3,
       '场三（崖顶望海）/ 场四（外海巨舟）/ 场五（船舷外）各要一段 sea，少一段就露出底下的实色底',
       kinds);
    ok(st.zones.filter(z => z.kind === 'sea').every(z => z.sun != null && z.horizon != null),
       '每片海都要给 sun 与 horizon：没有日头的天是一块灰板，没有水平线的海是一块蓝墙', null);
    const kxBoat = st.zones.filter(z => z.kind === 'boat');
    ok(kxBoat.length === 1 && kxBoat[0].tow >= 2,
       '巨舟只一艘，且必须带拖鱼（ch365「十几只…巨大鱼类，在拉着此船飞驰前进」）',
       kxBoat.map(z => ({ tow: z.tow, bow: z.bow })));
    // 原著明写「没有一根桅杆和一条船帆」—— 船上唯一立着的东西只能是一面小旗。
    const kxTxt = (stories.kuixing || []).map(l => l[1]).join('');
    ok(/没有一根桅杆/.test(kxTxt) && /没有一条船帆/.test(kxTxt),
       'ch365 船形硬点：巨舟「没有一根桅杆和一条船帆」—— 旧稿「一道巨帆从海面驶来」与原著正相反',
       null);
    ok(!/巨帆/.test(kxTxt),
       '不许再写「巨帆」：原著那艘船恰恰无桅无帆，写成巨帆就是与原文对撞', null);
    ok(/十几条巨鱼|巨鱼/.test(kxTxt),
       'ch365 拖行硬点：船头前头的巨鱼在拉它（不是划桨、不是风帆）', null);
    const kxHole = st.zones.filter(z => z.kind === 'sunhole');
    // 只数 block:true 的那一块 —— 崖顶还散着几颗碎石，那些是点缀，不挡路
    const kxBoulder = st.zones.filter(z => z.kind === 'boulder' && z.block);
    ok(kxHole.length === 1 && kxBoulder.length === 1,
       'ch364「一块巨大的山石，堵住了圆形出口」：洞口 + 一块挡路的巨石，巨石要真挡（block）',
       { hole: kxHole.length, boulder: kxBoulder.length });
    ok(kxBoulder[0].w > kxHole[0].w && kxBoulder[0].h > kxHole[0].h,
       '巨石要比洞口大一圈：塞得比洞口还小的石头，实拍是「洞眼里镶了一枚圆石奖章」——'
       + '石头盖住洞口、四边各留一线白光，才读得出「一块大石堵死了一个口」',
       { bw: kxBoulder[0].w, hw: kxHole[0].w });
    ok(kxHole[0].lit < 0.5,
       '开场洞口只漏一圈光（lit 低）—— 读者先看见「缝里有光」，劈开才炸满', kxHole[0].lit);
    ok(kinds.filter(k => k === 'cliffedge').length === 1,
       'ch364「身处一处颇高的峭壁上」：要一段 cliffedge（崖顶石台 + 压黑的崖壁 + 崖脚白浪），'
       + '拿一段 cliff 平铺顶上只是一片带纹的灰', kinds);
    ok(st.zones.some(z => z.kind === 'stair' && z.stone === true),
       'ch364「长长的青石阶梯」：stair 要开 stone（踏面受光 + 踢面背光 + 错开的石缝），'
       + '默认那版只是几条等距横线，读成一把贴在墙上的梯子', null);
    ok(st.tone === 'cave' && st.steps.some(s => s.t === 'tone' && s.v === 'none'),
       '开场在洞里（cave），巨石一劈开必须切到 none —— 场调钉死的话，洞外白昼的骄阳就白给了',
       { tone: st.tone, toneSteps: st.steps.filter(s => s.t === 'tone').map(s => s.v) });
    const kxCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(kxCams.length >= 4 && kxCams.every((v, i) => i === 0 || v > kxCams[i - 1]) && kxCams[0] >= 700,
       '五场靠 cam dx 逐段推进（0 → 石阶 → 崖顶 → 外海 → 船头），演员挪到世界另一头就必须补 cam，'
       + '否则整场戏演在画外', kxCams);
    // ── 原著硬点（逐句有锚）──
    ok(/月光石/.test(kxTxt),
       'ch364 道具硬点：「从储物袋中摸出了块月光石，屋内变得清晰可见了」', null);
    ok(/尘土/.test(kxTxt) && /腐烂/.test(kxTxt),
       'ch364 气味硬点：久无人来的废屋，「一股浓浓的腐烂味」+「厚厚一层尘土」', null);
    ok(/阵的一角|阵角/.test(kxTxt) && /曲魂/.test(kxTxt),
       'ch364 破坏硬点：曲魂「一剑剑的把传送阵的一角，砍得稀巴烂」—— 断掉追兵这条路', null);
    ok(/咸味/.test(kxTxt),
       'ch364 感官硬点：空气「微潮」「一点淡淡的咸味」（他此前从未见过海）', null);
    ok(/碧蓝/.test(kxTxt) && /望不到头/.test(kxTxt),
       'ch364 海景硬点：「到处都是碧蓝的无限水色」+「一眼望不到头」', null);
    ok(/孤岛/.test(kxTxt) && /方圆十几里/.test(kxTxt),
       'ch364 地理硬点：正下方是「方圆十几里的孤岛」', null);
    ok(/真元被南宫屏吸干/.test(kxTxt) && /修为跌回炼气/.test(kxTxt),
       'ch361/364 因果硬点：真元被南宫屏吸干，修为跌回炼气（不是被打残、不是掉海）', null);
    ok(/王长青/.test(kxTxt) && /顾东主/.test(kxTxt),
       'ch365 人物硬点：通译王长青 + 顾东主（船主）两位都到场，缺一位船头那场就推不下去', null);
    ok(/魁星岛/.test(kxTxt) && /尾星岛/.test(kxTxt) && /桑星岛/.test(kxTxt),
       'ch365 地名硬点：附近「尾星岛、魁星岛、桑星岛等三座大岛」', null);
    ok(/乱星海/.test(kxTxt) && /西南角/.test(kxTxt),
       'ch365 定位硬点：此处是「乱星海的西南角」', null);
    ok(!/水遁符|老船工|落海/.test(kxTxt),
       'kuixing 台词没退回旧说（落海 / 水遁符 / 老船工指路）', null);
    // ── 素材：船头那两位必须是具名精灵，不能拿路人顶 ──
    const kxSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(kxSpr.includes('wangchangqing') && kxSpr.includes('gudongzhu'),
       '王长青 / 顾东主 各要一张具名精灵（灰发白须的老者 / 衣饰最华贵的船主），'
       + '拿「船夫 / 坊市摊主」顶上，船头那场就认不出谁在翻译', kxSpr);
    ok(!kxSpr.includes('liyitong') && !kxSpr.includes('wangchan'),
       '天南的追兵没跟到乱星海来（这一场只该有韩立与曲魂）', kxSpr);
    // ── 机制：阵是「砍出来」的，不是一进洞就烂着 ──
    const kxArray = st.zones.filter(z => z.kind === 'array');
    ok(kxArray.length === 1 && kxArray[0].broken != null && kxArray[0].broken < 0.3,
       '开场那座阵只崩了一小块（broken 小）—— 阵是曲魂在戏里一剑一剑砍烂的，'
       + '进洞就摆一座烂阵，因果就断了', kxArray.map(z => z.broken));
    const kxBreak = st.steps.filter(s => s.t === 'zone' && s.broken != null).map(s => s.broken);
    ok(kxBreak.length >= 3 && kxBreak[kxBreak.length - 1] === 1
       && kxBreak.every((v, i) => i === 0 || v > kxBreak[i - 1]),
       '三剑下去缺口一级一级变大，最后一剑砍到 1（「砍得稀烂」）', kxBreak);
    ok(st.steps.filter(s => s.t === 'act' && s.anim === 'slash').length >= 3,
       '「一剑一剑」要真砍三下：只播一刀，台词里的「稀烂」就没有着落', null);
    ok(st.steps.some(s => s.t === 'act' && s.anim === 'sit' && s.hold),
       'ch364 他一抬腿就天旋地转、双腿一软坐倒在地 —— 坐姿要 hold，'
       + '不压 hold 的话下一句还没说完人就站回去了', null);
    ok(st.steps.some(s => s.t === 'prop' && s.n === 'moonstone'),
       '月光石是这段唯一的光源，必须真的摸出来（ch364），不能只写在台词里', null);
    ok(st.steps.some(s => s.t === 'zone' && s.show === false && /巨石/.test(s.name || '')),
       '巨石「劈成了数瓣」之后要真的撤掉，不能只让台词说它碎了', null);
    ok(st.steps.some(s => s.t === 'zone' && s.lit >= 1 && /洞口/.test(s.name || '')),
       '巨石一撤，洞口要真的亮起来（lit → 1），否则外面还是黑的，「日光射进来」全靠嘴说', null);
    // 顺序：先砍阵 → 才推石门 → 才劈石 → 才见海（跳着来就成了先见海后砍阵）
    const kxBreakLast = st.steps.map(s => s.t === 'zone' && s.broken === 1).lastIndexOf(true);
    const kxCam0 = st.steps.findIndex(s => s.t === 'cam' && s.dx === kxCams[0]);
    const kxHoleOn = st.steps.findIndex(s => s.t === 'zone' && s.lit >= 1 && /洞口/.test(s.name || ''));
    ok(kxBreakLast > 0 && kxBreakLast < kxCam0 && kxCam0 < kxHoleOn,
       '砍烂阵（洞里）→ 才换镜到石阶 → 才劈开巨石见天日', { kxBreakLast, kxCam0, kxHoleOn });
  } else if (id === 'haian') {
    // 主线第十五图：海猿岛闭关（ch385《海猿岛》/ ch386《四年结丹》/ ch387《噬金虫》）。
    // 首个纯 story 破境图（scene 通道，无 endLevel）；四场跨海岛 / 荒山 / 密室 / 药园，
    // 一条长带连播。结丹成功的是曲魂（结煞丹），不是韩立 —— 这是全段最不能写错的一点。
    const hxTxt = (stories.haian || []).map(l => l[1]).join('');
    ok(/曲魂/.test(hxTxt) && /煞丹/.test(hxTxt) && /血凝五行丹/.test(hxTxt),
       'ch386 结丹硬点：曲魂服「血凝五行丹」结煞丹（不是韩立结丹）', null);
    ok(/结丹无望|真元凝固|一丝真元/.test(hxTxt),
       'ch386 韩立三年后承认「结丹根本无望，连一丝真元凝固的迹象都没有」—— 不许替韩立宣布结丹成功',
       null);
    ok(/擅自靠近此山者，杀/.test(hxTxt),
       'ch386 喝退散修的原话「擅自靠近此山者，杀！」一字不差', null);
    ok(/血玉蜘蛛/.test(hxTxt) && /海猿/.test(hxTxt),
       'ch385 灵兽硬点：血玉蜘蛛守门 + 海猿岛得名妖兽都到场', null);
    ok(/噬金虫/.test(hxTxt) && /奇虫榜十二/.test(hxTxt),
       'ch387 噬金虫硬点：御灵宗玉简「排名奇虫榜十二」', null);
    ok(/群聚凶虫|善吞五金|蛛类奇虫互克/.test(hxTxt),
       'ch387 玉简原句「善吞五金」「蛛类奇虫互克」进台词', null);
    ok(/银色|银光|银球/.test(hxTxt),
       'ch387 银球 / 银灿灿虫壳的「银」字硬点（噬金虫是银色，不是金色）', null);
    ok(/两个月/.test(hxTxt) && /自由之地/.test(hxTxt),
       'ch385 地理硬点：两个月海上跋涉 + 海猿岛是「自由之地」', null);
    ok(!/结丹成功.*韩立|韩立.*结丹成功/.test(hxTxt),
       '全段不许出现「韩立结丹成功」（成的是曲魂，韩立的成败由 jiedan 判定）', null);
    // 地形：天劫异象 / 花树 / 银球 / 海 / 崖顶 / 药园 六件关键地形都要有
    ok(kinds.includes('tribulation') && kinds.includes('flowertree') && kinds.includes('silverball'),
       '新增三件地形：tribulation（天劫异象）+ flowertree（花树）+ silverball（噬金虫银球）', kinds);
    ok(kinds.includes('sea') && kinds.includes('cliffedge') && kinds.includes('herb'),
       '海猿岛 / 荒山 / 药园三处都有对应地形（sea / cliffedge / herb）', kinds);
    // 天劫异象是「演出来的」：lit 从 0（晴天）推到 1（风云色变），再 glow 出五色霞光
    const hxTri = st.zones.filter(z => z.kind === 'tribulation');
    ok(hxTri.length === 1 && hxTri[0].lit === 0,
       '天劫异象开场 lit=0（万里无云），由戏里推到 1 —— 不是一进图就满天乌云', hxTri.map(z => z.lit));
    const hxTriSteps = st.steps.filter(s => s.t === 'zone' && /天劫|异象/.test(s.name || ''));
    ok(hxTriSteps.some(s => s.lit === 1) && hxTriSteps.some(s => s.glow != null),
       '天劫分两步演：先 lit→1（乌云银雷漩涡），再 glow 出五色霞光（ch386「凤鸣…五色的霞光」）',
       hxTriSteps.map(s => ({ lit: s.lit, glow: s.glow })));
    // 银球是「逼散」的：lit 从 0（聚成一团）到 1（炸成银点），不是一开始就散着
    const hxBall = st.zones.filter(z => z.kind === 'silverball');
    ok(hxBall.length === 1 && hxBall[0].lit === 0,
       '银球开场 lit=0（聚成一团），魔火一烤才炸成银点', hxBall.map(z => z.lit));
    ok(st.steps.some(s => s.t === 'zone' && s.lit === 1 && /银球|噬金虫/.test(s.name || '')),
       '魔火逼散银球要真触发（zone lit→1），不能只靠台词说「分裂成了点点银光」', null);
    // 盘坐：闭关的核心动作，韩立要 meditate 且 hold（撑过后头十几句）
    ok(st.steps.some(s => s.t === 'act' && s.anim === 'meditate' && s.hold),
       'ch386 韩立盘坐闭关要 meditate 且 hold —— 不 hold 下一句还没说完人就站起来了', null);
    // 血玉蜘蛛要真的出场（守门 + 吐网），不是只写台词
    const hxSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(hxSpr.filter(x => x === 'xueyuzhizhu').length >= 2,
       '两只血玉蜘蛛都上精灵（ch385「两只血玉蜘蛛…涨到了头颅般大小」），吐网活捉也要它们出场', hxSpr);
    // 四场靠 cam dx 逐段推进（0 → 荒山 → 密室 → 药园）
    const hxCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(hxCams.length >= 3 && hxCams.every((v, i) => i === 0 || v > hxCams[i - 1]) && hxCams[0] >= 700,
       '四场靠 cam dx 逐段推进（0 → 荒山 → 密室 → 药园），演员挪到世界另一头必须补 cam', hxCams);
    // 天劫异象过后要收场：lit 回到 0，别让乌云永远罩着
    ok(st.steps.some(s => s.t === 'zone' && s.lit === 0 && /天劫|异象/.test(s.name || '')),
       '凤鸣霞光之后天劫异象要收（lit→0 回到晴天），别让乌云永远罩着荒山', null);
  } else if (id === 'guxiu') {
    // 主线第十六图：古修遗址·玄骨（ch416~423）。boss 图 intro（intro:guxiu 通道），
    // 四场一条长带：荒岛土山石屋会面 → 封灵柱大阵 → 地洞大厅七霞莲与骸骨 → 骸骨异动。
    // 玄骨夺舍曲魂、取锦帕残图这段留给 outro（guxiu_out），intro 不写夺舍 —— 这是全段最不能写错的一点。
    const gxTxt = (stories.guxiu || []).map(l => l[1]).join('');
    ok(/封灵柱/.test(gxTxt) && /转三圈|三圈/.test(gxTxt),
       'ch421 封灵柱硬点：两丈巨柱、巨力转三圈放倒', null);
    ok(/曲魂/.test(gxTxt) && /巨力|推倒|放倒/.test(gxTxt),
       'ch421 曲魂施巨力符推柱（韩立暗吩咐，曲魂主动揽下）', null);
    ok(/七霞莲/.test(gxTxt) && /千年石乳|石乳/.test(gxTxt),
       'ch422 七霞莲 + 千年石乳池硬点', null);
    ok(/骸骨/.test(gxTxt) && /翠绿小箭|绿小箭/.test(gxTxt),
       'ch422 洁白骸骨头颅插翠绿小箭钉地', null);
    ok(/绿影/.test(gxTxt) && /玄魂之体/.test(gxTxt),
       'ch423 绿影（玄魂之体）窜出扑人', null);
    ok(/金青/.test(gxTxt) && /胡月/.test(gxTxt) && /石蝶/.test(gxTxt),
       'ch416~417 人物硬点：金青（邀约）+ 胡月/石蝶（会面）都到场', null);
    ok(/荒岛|方圆千里|土黄/.test(gxTxt),
       'ch418 地理硬点：荒岛方圆千里、土黄无树无灵脉', null);
    ok(!/夺舍/.test(gxTxt) && !/锦帕|残图/.test(gxTxt),
       'intro 不写夺舍曲魂、不写锦帕残图 —— 那段留给 outro（guxiu_out），避免与 boss 战后重复', null);
    // 地形：封灵柱 / 骸骨 / 七霞莲 三件新地形都要有
    ok(kinds.includes('sealpillar') && kinds.includes('skeleton') && kinds.includes('qixialian'),
       '新增三件地形：sealpillar（封灵柱）+ skeleton（洁白骸骨）+ qixialian（七霞莲）', kinds);
    ok(kinds.includes('array') && kinds.includes('cavern') && kinds.includes('cavefloor'),
       '封印大阵（array）+ 地洞大厅（cavern+cavefloor）都有对应地形', kinds);
    // 封灵柱是「推倒」的：lit 从 0（立着）到 1（放倒），不是一开始就倒着
    const gxPillar = st.zones.filter(z => z.kind === 'sealpillar');
    ok(gxPillar.length === 1 && gxPillar[0].lit === 0,
       '封灵柱开场 lit=0（立着），由曲魂在戏里推倒 —— 不是一进图就倒着', gxPillar.map(z => z.lit));
    ok(st.steps.some(s => s.t === 'zone' && s.lit === 1 && /封灵柱/.test(s.name || '')),
       '曲魂推柱要真触发（zone lit→1），不能只靠台词说「推倒」', null);
    // 骸骨是「异动」的：lit 从 0（静静半躺）到 1（眼眶点绿、指骨颤），不是一进图就动
    const gxSk = st.zones.filter(z => z.kind === 'skeleton');
    ok(gxSk.length >= 2 && gxSk.some(z => z.lit === 0),
       '骸骨开场 lit=0（静静半躺），异动那一下才点绿（ch423「骸骨忽然一阵模糊」）', gxSk.map(z => z.lit));
    ok(st.steps.some(s => s.t === 'zone' && s.lit === 1 && /骸骨/.test(s.name || '')),
       '骸骨异动要真触发（zone lit→1），不能只靠台词说「动了一下」', null);
    // 金青 / 曲魂上精灵（韩立、曲魂、金青、胡月、石蝶、简兄六人）
    const gxSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(gxSpr.includes('jinqing') && gxSpr.includes('quhun') && gxSpr.includes('hanli'),
       '金青（新增精灵）+ 曲魂 + 韩立都上精灵，不是只写台词', gxSpr);
    // 四场靠 cam dx 逐段推进（0 → 封灵柱 → 大厅 → 骸骨近景）
    const gxCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(gxCams.length >= 3 && gxCams.every((v, i) => i === 0 || v > gxCams[i - 1]) && gxCams[0] >= 700,
       '四场靠 cam dx 逐段推进（0 → 封灵柱 → 大厅 → 骸骨），演员挪到世界另一头必须补 cam', gxCams);
  } else if (id === 'xutian') {
    // 主线第十七图：虚天殿（ch431~436 + ch458）。五场一条长带，全靠新加的四件地形撑起来。
    ok(['skyhall', 'jadecorr', 'jadehall', 'jadedoor', 'canyon'].every(k => kinds.includes(k)),
       '千丈天上的白玉宫殿（skyhall）+ 玉壁通道（jadecorr）+ 玉柱大厅（jadehall）'
       + ' + 白玉石门（jadedoor）+ 冰火道大峡谷（canyon）五件地形都有', kinds);
    const xtSky = st.zones.filter(z => z.kind === 'skyhall');
    ok(xtSky.length === 1 && xtSky[0].block === true && +xtSky[0].lit === 1,
       '白玉宫殿是殿体本身挡路（block），金色光罩开场就亮着（lit=1）', xtSky.map(z => ({ b: !!z.block, lit: z.lit })));
    // 玉壁通道「两三丈宽、三四十丈高」：洞口占宽必须窄，写成 0.3 就成了大厅立面
    const xtCorr = st.zones.filter(z => z.kind === 'jadecorr');
    ok(xtCorr.length === 1 && +xtCorr[0].mouth <= 0.16,
       '玉壁通道洞口只占宽度一小截（mouth ≤ 0.16）—— 两三丈宽、三四十丈高，不是大厅', xtCorr.map(z => z.mouth));
    // 白玉石门：第四日才落下，必须是一步 zone lit 推上去，不是一进图就封死
    const xtDoor = st.zones.filter(z => z.kind === 'jadedoor');
    ok(xtDoor.length === 1 && +xtDoor[0].lit === 0,
       '白玉石门开场 lit=0（门洞开着），第四日才由 zone 步砸下来', xtDoor.map(z => z.lit));
    ok(st.steps.some(s => s.t === 'zone' && +s.lit === 1 && /石门/.test(s.name || '')),
       '石门落下要真触发（zone lit→1），不能只靠台词说「轰然落下」', null);
    // 传送阵：阵纹亮起才成路
    ok(st.zones.some(z => z.kind === 'array' && +z.lit === 0)
       && st.steps.some(s => s.t === 'zone' && +s.lit === 1 && /传送阵/.test(s.name || '')),
       '厅心传送阵开场暗着、亮起那一拍才成路（array lit 0 → 1）', null);
    // 三位新老怪都得上精灵，不能只写台词
    const xtSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(['jiyin', 'qingyi', 'xinggong', 'xuangu', 'hanli'].every(x => xtSpr.includes(x)),
       '极阴祖师 / 青易居士 / 星宫执法长老三张新精灵 + 玄骨 + 韩立全部上场', xtSpr);
    // 五场靠 cam dx 逐段推进（殿外 0 → 通道 → 大厅 → 另一角 → 峡谷）
    const xtCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(xtCams.length >= 4 && xtCams.every((v, i) => i === 0 || v > xtCams[i - 1]) && xtCams[0] >= 700,
       '五场靠 cam dx 逐段推进（0 → 玉壁通道 → 玉柱大厅 → 大厅另一角 → 冰火道），'
       + '演员挪到世界另一头必须补 cam', xtCams);
    {
      const xtTxt = (stories.xutian || []).map(l => l[1]).join('');
      // 原著六处硬锚点，少一处这段就白写了
      ok(/三百年一开/.test(xtTxt) && /虚天殿/.test(xtTxt) && /玉壁/.test(xtTxt),
         '虚天殿三处开场锚点：三百年一开 / 三个斗大银字 / 玉壁通道', xtTxt.slice(0, 40));
      ok(/血玉蜘蛛/.test(xtTxt) && /九曲灵参/.test(xtTxt) && /星宫/.test(xtTxt),
         '三处关键情节锚点：极阴认出「血玉蜘蛛」/ 玄骨以「九曲灵参」换联手 / 星宫只监督外殿', null);
      ok(/玄晶道/.test(xtTxt) && /熔岩路/.test(xtTxt),
         '内殿冰火道两条道名按原著写全（玄晶道 / 熔岩路）', null);
      // 旧版把取鼎的由头写反了：原著是极阴要借韩立的血玉蜘蛛取鼎、以乌丑为徒，
      // 「联手除极阴、给你九曲灵参」是玄骨开出的价码。不能再写回「拜我为师」。
      ok(!/拜我为师/.test(xtTxt),
         '不写「拜我为师。这鼎你替我取」—— 原著里极阴要的是那只蜘蛛，玄骨才是联手除极阴的一方', null);
      // outro（xutian_out）已经写玄骨散、乾蓝冰焰裹鼎、四家争鼎、遇元瑶，intro 不许重复
      ok(!/玄骨散|乾蓝冰焰|元瑶/.test(xtTxt),
         'intro 不写玄骨散 / 乾蓝冰焰裹鼎 / 元瑶 —— 那段留给 outro（xutian_out），避免与 boss 战后重复', null);
    }
  } else if (id === 'waihai') {
    // 主线第十八图：外星海·风希（ch516 + ch542~547）。四条 band + 四件新地形 + 雷鹏骨翅。
    ok(['reef', 'pearlcorr', 'coralhall', 'forge', 'bones'].every(k => kinds.includes(k)),
       '磷火潭环礁（reef）+ 珍珠通道（pearlcorr）+ 珊瑚大厅（coralhall）'
       + ' + 地火炼器室（forge）+ 雷鹏骨翅（bones）五件地形都有', kinds);
    const whReef = st.zones.filter(z => z.kind === 'reef');
    ok(whReef.length === 1 && whReef[0].horizon > 0.2 && whReef[0].horizon < 0.5
       && whReef[0].shore > 0.4 && whReef[0].shore < 0.7,
       '磷火潭的海天线压在中上部（horizon 0.2~0.5）、人物脚下的礁盘落在 mid（shore 0.4~0.7）'
       + ' —— 天太高就读成海景，礁盘太低人就站在水上', whReef.map(z => ({ h: z.horizon, s: z.shore })));
    // 通道：「两三丈宽、三四十丈高」的走廊，mouth 只能窄
    const whCorr = st.zones.filter(z => z.kind === 'pearlcorr');
    ok(whCorr.length === 1 && +whCorr[0].mouth <= 0.24,
       '珍珠通道洞口只占宽度一小截（mouth ≤ 0.24），是走廊不是大厅立面', whCorr.map(z => z.mouth));
    // 珊瑚大厅 + 密室：同一 band 里叠两套布景，全靠 zone show 互换（读作「半年过去」）
    const whHidden = st.zones.filter(z => z.hidden).map(z => z.name);
    ok(['密室石壁', '密室地面', '玉榻'].every(n => whHidden.includes(n)),
       '珊瑚壁密室三件（石壁 / 地面 / 玉榻）开场全部藏起来，人还在大厅', whHidden);
    ok(st.steps.some(s => s.t === 'zone' && s.name === '珊瑚大厅' && s.show === false)
       && st.steps.some(s => s.t === 'zone' && s.name === '珊瑚大厅' && s.show === true)
       && st.steps.some(s => s.t === 'zone' && s.name === '密室石壁' && s.show === true),
       '珊瑚大厅 ↔ 密室靠 zone show 互换（黑场里盖一开，不是另拉一条长带）', null);
    // 地火室：台 + 池 + 门三件要各有参数，光给一个色块就成不了「炼器室」
    const whForge = st.zones.filter(z => z.kind === 'forge');
    ok(whForge.length === 1 && whForge[0].pitTop > 0.2 && whForge[0].pitTop < 0.6
       && whForge[0].floorFrac > 0.4 && whForge[0].floorFrac < 0.7,
       '地火室带 refine 台面高度（pitTop）与地墙分界（floorFrac）两处参数', whForge.map(z => ({ p: z.pitTop, f: z.floorFrac })));
    // 骨翅：开场藏着，风希一拍储物袋才放出来
    const whBones = st.zones.filter(z => z.kind === 'bones');
    ok(whBones.length === 1 && whBones[0].hidden === true
       && st.steps.some(s => s.t === 'zone' && s.name === '雷鹏骨翅' && s.show === true),
       '雷鹏骨翅开场藏着（hidden），风希抛储物袋那一拍才放出来（zone show）', whBones.map(z => z.hidden));
    // 五色光罩：罩骨翅一层 + 罩韩立一层，收口那一拍必须有画面（只有台词等于收了个空口）
    const whDome = st.zones.filter(z => z.kind === 'wardome');
    ok(whDome.length === 2 && whDome.every(z => z.five === true && z.hidden === true)
       && st.steps.some(s => s.t === 'zone' && s.name === '五色光罩' && s.show === true)
       && st.steps.some(s => s.t === 'zone' && s.name === '韩立身上那层罩' && s.show === true),
       '五色光罩两件（罩住骨翅 + 罩住韩立）开场藏着，施法那一拍才落下才是 ch547 的收口', whDome.map(z => z.name));
    // 二妖站位：y 必须跟人一个量级，给 0~8 就是飘在珊瑚丛里
    const whDm = st.actors.filter(a => a.id === 'wujiao' || a.id === 'guiyao');
    const whDmY = whDm.map(a => a.y).concat(st.steps
      .filter(s => s.t === 'actor' && (s.who === 'wujiao' || s.who === 'guiyao') && s.y != null)
      .map(s => s.y));
    ok(whDmY.length > 0 && whDmY.every(y => +y >= 90),
       '毒蛟龟妖每一次落点的 y 都 ≥ 90（和韩立同一个地面）—— 站到 y≈0 上就是飘在半空', whDmY);
    // 三张新精灵都要上场
    const whSpr = st.actors.map(a => a.spr).filter(Boolean);    ok(['fengxi', 'wujiao', 'guiyao', 'hanli'].every(x => whSpr.includes(x)),
       '风希 / 毒蛟 / 龟妖三张新精灵 + 韩立全部上场（不是只写台词）', whSpr);
    // 四条 band 逐段推进（0 → 水底 → 珊瑚大厅/密室 → 地火室）
    const whCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(whCams.length >= 3 && whCams.every((v, i) => i === 0 || v > whCams[i - 1]) && whCams[0] >= 700,
       '四条 band 靠 cam dx 逐段推进（0 → 珍珠通道 → 珊瑚大厅 → 地火炼器室），'
       + '演员挪到世界另一头必须补 cam', whCams);
    {
      const whTxt = (stories.waihai || []).map(l => l[1]).join('');
      // 开场与入洞
      ok(/伴妖草/.test(whTxt) && /八级妖兽/.test(whTxt),
         '由头按原著写：千叶露要用长在八级妖兽身畔的伴妖草（不是「海水是黑的」）', whTxt.slice(0, 40));
      ok(/银冠/.test(whTxt) && /麻鞋/.test(whTxt) && /碧绿/.test(whTxt) && /角质的?尖鼻/.test(whTxt),
         '风希的化形外观四处锚点照抄原著：银冠 / 麻鞋 / 碧绿细小眼 / 角质尖鼻', null);
      // 碧焰酒：三句必须原样保住，这是全段张力的来源
      ok(/在下风希/.test(whTxt) && /在下姓厉/.test(whTxt),
         '通名两句按原著：「在下风希」「在下姓厉」', null);
      ok(/弹指之间/.test(whTxt) && /抵偿一二/.test(whTxt) && /好，我喝/.test(whTxt),
         '碧焰酒三处原句必须保住：软威胁「弹指之间的功夫」/「拿性命抵偿」/「好，我喝」', null);
      ok(!/送(你|他)一场造化|绿液/.test(whTxt),
         '不写「你给我炼翅，我送你一场造化」「你身上有绿液」—— 原著里是软威胁加邪气钩子，不是恩赐；'
         + '绿液（掌天瓶稀释液）这句在当时风希无从看出', null);
      // 二妖与风雷翅
      ok(/蛟首/.test(whTxt) && /血红鳞片/.test(whTxt) && /龟壳青面/.test(whTxt),
         '二妖按原著写形：蛟首钢尾、浑身血红鳞片的毒蛟 + 龟壳青面、身材高大的龟妖', null);
      ok(/人类，你以前见过我/.test(whTxt) && /第一次见前辈/.test(whTxt) && /狡诈狡猾/.test(whTxt),
         '毒蛟试探「人类，你以前见过我」→韩立「在下是第一次见前辈」→「人类个个都是狡诈狡猾之辈」三拍不能省', null);
      ok(/风雷翅/.test(whTxt) && /雷鹏/.test(whTxt) && /化形末期/.test(whTxt) && /木属性/.test(whTxt),
         '风雷翅的来历与分工按原著：化形末期雷鹏骸骨 / 学人类法宝安在身上 / 木属性中和细微差别', null);
      ok(/混沌邪气/.test(whTxt) && /自爆/.test(whTxt) && /祭品/.test(whTxt),
         '钩子三件：混沌邪气 / 灵力自爆 / 失败即是「发泄怒气的第一个祭品」', null);
      // outro（waihai_out）已经写暗算、噬蛟、夺翅、追杀，intro 不许提前演
      ok(!/暗算|风灵劲|皇鳞甲|追了/.test(whTxt),
         'intro 不写暗算 / 风灵劲 / 皇鳞甲 / 追杀 —— 那段留给 outro（waihai_out）', null);
      // 收口必须是「被困在光罩里被吸灵力」，不是「已经夺了翅」
      ok(/巨大灵石/.test(whTxt) && /光罩|罩子/.test(whTxt),
         '收口停在「只是被当成一块巨大灵石在用」，翅还在天上 —— 留钩子给 boss 战', null);
    }
  } else if (id === 'yanyue') {
    // 主线第十九图（顺序在 bianjie 之前）：掩月宗（五卷 ch711/714/715/717）。两条 band：山门 / 洞府大厅。
    ok(['ground', 'inkbg', 'sectgate', 'boulder', 'mist', 'hall', 'screen', 'table', 'lamp', 'banner', 'silverball', 'sealglow'].every(k => kinds.includes(k)),
       '山门 草坡 ground + 天幕 inkbg + 门楼 sectgate + 碎石 boulder，大厅 hall + 折屏 + 木几 + 壁灯，阵旗 banner（带 glow）+ 噬金虫 silverball + 禁制 sealglow 都在', kinds);
    const yyGate = st.zones.filter(z => z.kind === 'sectgate');
    ok(yyGate.length === 1 && yyGate[0].block === true,
       '山门是硬阻挡（block），人从阶下走过不会穿门而过', yyGate.map(z => z.block));
    const yyHall = st.zones.filter(z => z.kind === 'hall');
    ok(yyHall.length === 1 && yyHall[0].speed > 0,
       '大厅用独立 hall（后壁 + 厅柱 + 青石地），并给了 speed', yyHall.map(z => ({ f: z.floorFrac, s: z.speed })));
    const yyCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx);
    ok(yyCams.length >= 1 && yyCams.indexOf(800) >= 0,
       '山门（cam 0）→ 洞府大厅（cam 800）两段靠 cam 交镜', yyCams);
    const yySpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(['hanli', 'nangongwan', 'yanyue', 'nvxiu', 'yinyuepet'].every(x => yySpr.includes(x)),
       '韩立 / 南宫婉 / 掩月宗大长老 / 黄衫女修 / 银月五张精灵上场', yySpr);
    const yyProps = st.steps.filter(s => s.t === 'prop' && s.n).map(s => s.n);
    ok(['box', 'token7'].every(x => yyProps.includes(x)),
       '剑匣 box 与禁制令牌 token7 都有实物', yyProps);
    {
      const yyTxt = (stories.yanyue || []).map(l => l[1]).join('');
      ok(/玲珑山/.test(yyTxt) && /北凉国/.test(yyTxt) && /灵脉/.test(yyTxt),
         '开场按 ch711：玲珑山 / 北凉国最西 / 沿灵脉砌山门', null);
      ok(/掐诀/.test(yyTxt) && /真容/.test(yyTxt),
         '韩立是「掐诀显出真容」，不是化形混进去（ch714）', null);
      ok(/叫我婉儿/.test(yyTxt),
         '「叫我婉儿就行了」这句原著原话必须在', null);
      ok(/南宫屏/.test(yyTxt) && /易容/.test(yyTxt),
         '南宫屏 = 易容的南宫婉，这条旧事要讲（ch715）', null);
      ok(/魏离辰/.test(yyTxt) && /魏无涯/.test(yyTxt) && /采阴补阳/.test(yyTxt),
         '魏离辰 / 魏无涯 / 采阴补阳三件按 ch715 写全', null);
      ok(/困心术/.test(yyTxt) && /令牌/.test(yyTxt) && /轮回/.test(yyTxt),
         '困心术绑在禁制令牌上，且发生在素女轮回期内', null);
      ok(/土遁|没入青石/.test(yyTxt) && /巨剑/.test(yyTxt),
         '黄衫女修土遁 + 青色巨剑拦门（ch717）', null);
      ok(!/化形混进|坐在冰上|先破他的阵/.test(yyTxt),
         '不写旧版三处偏差：化形混进 / 后山冰上 / 先破他的阵', null);
      ok(/先断了她催动令牌的工夫/.test(yyTxt),
         '收口停在「先断了她催动令牌的工夫」—— 斗法留给 boss 战', null);
    }
    const yyOut = (stories.yanyue_out || []).map(l => l[1]).join('');
    ok(/凝光宝镜/.test(yyOut) && /轮回神光/.test(yyOut) && /紫/.test(yyOut),
       'outro 才写凝光宝镜 / 轮回神光 / 紫铖兜（ch718~720）', yyOut.slice(0, 40));
    ok(/指环/.test(yyOut) && /一模一样|一样/.test(yyOut),
       '那枚乌黑指环与玉盒里那枚一模一样（后续大晋线的伏笔）', null);
    ok(/十七下/.test(yyOut),
       '收在下山时钟声十七下', null);
  } else if (id === 'yanyue_out') {
    // 掩月宗收尾（ch718~720）：斗法收网 → 取令牌 → 乌黑指环 → 下山。
    const yoSel = st.zones.filter(z => z.kind === 'sealglow');
    ok(yoSel.length === 1 && yoSel[0].on === 0
       && st.steps.some(s => s.t === 'zone' && s.name === '洞府隐秘禁制' && s.on === 1),
       '隐秘禁制开场不亮（on 0），南宫婉甩红旗下地那一拍才 on 1', yoSel.map(z => z.on));
    const yoNet = st.zones.filter(z => z.kind === 'purplenet');
    ok(yoNet.length === 1 && yoNet[0].hidden === true
       && st.steps.some(s => s.t === 'zone' && s.name === '紫铖兜' && s.tight >= 0.9),
       '紫铖兜藏着，银月从厅顶现身才放出，最后收紧（tight ≥ 0.9）', yoNet.map(z => z.tight));
    const yoMoon = st.zones.filter(z => z.kind === 'redmoon');
    ok(yoMoon.length === 1 && yoMoon[0].hidden === true
       && st.steps.some(s => s.t === 'zone' && s.name === '轮回神光' && s.show === true),
       '轮回神光开场藏着，南宫婉「不要害她性命」之后才升月', yoMoon.map(z => z.hidden));
    const yoProps = st.steps.filter(s => s.t === 'prop' && s.n).map(s => s.n);
    ok(['token7', 'ring', 'box'].every(x => yoProps.includes(x)),
       '困心术令牌 token7 / 乌黑指环 ring / 玉盒 box 三件都有实物', yoProps);
    const yoEnd = st.steps.filter(s => s.t === 'cam').map(s => s.dx);
    ok(yoEnd.indexOf(0) >= 0, '收尾把镜头交回山门（cam 0）', yoEnd);
    {
      const yoTxt = (stories.yanyue_out || []).map(l => l[1]).join('');
      ok(/凝光宝镜/.test(yoTxt) && /轮回神光/.test(yoTxt) && /紫/.test(yoTxt),
         'outro 才写凝光宝镜 / 轮回神光 / 紫铖兜（ch718~720）', yoTxt.slice(0, 40));
      ok(/指环/.test(yoTxt) && /一模一样|一样/.test(yoTxt),
         '那枚乌黑指环与玉盒里那枚一模一样（后续大晋线的伏笔）', null);
      ok(/十七下/.test(yoTxt), '收在下山时钟声十七下', null);
    }
  } else if (id === 'huanglong_out') {
    // 黄龙山逃亡（ch746~748）：雾海夺灯 → 神师现身 → 四天四夜 → 三次血影遁 → 山腹闭关半年。
    ok(kinds.filter(k => k === 'ground').length >= 3 && kinds.filter(k => k === 'inkbg').length >= 3,
       '三处野外屏各自铺地铺天（ground×3 / inkbg×3）——少一屏的天，那屏上半就是宣纸白', kinds);
    ok(kinds.includes('cavern') && kinds.includes('cavefloor') && kinds.includes('stalactite'),
       '山腹石室用 cavern 岩腔 + cavefloor 湿岩地 + stalactite 石笋，不拿砖地当石室', kinds);
    ok(kinds.filter(k => k === 'mist').length >= 3,
       '绿雾两层（远雾 / 脚下）+ 血影遁血雾一摊 —— 绿雾是这一场的题眼', kinds);
    const hlCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx);
    ok([940, 1740, 2340].every(d => hlCams.indexOf(d) >= 0),
       '四屏各自搬镜头（940 荒野 / 1740 山沟 / 2340 山腹）——不写就整段演在山顶', hlCams);
    const hlSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(hlSpr.filter(x => x === 'zhongshenshi').length >= 4,
       '仲神师本体 + 两具化身 + 荒野追兵用四张同精灵（ch746「左右银光一闪，多出两个一模一样的人」）', hlSpr);
    ok(hlSpr.includes('leshanshi') && hlSpr.includes('rushishu'),
       '乐上师（夺灯对手）与马长老（断臂报信）都上场', hlSpr);
    const hlLamp = st.steps.filter(s => s.t === 'prop' && (s.n === 'bronzelamp' || s.n === 'lamp') && s.who).map(s => s.who);
    ok(hlLamp.join('>') === 'leshanshi>yinyue>zhong',
       '古灯三次转手：乐上师 → 银月（紫铖兜） → 仲神师（银手抓走）', hlLamp);
    ok(kinds.includes('silverball') && st.steps.some(s => s.t === 'zone' && s.name === '银色大手' && s.show === true),
       '虚空一击要有具体的银光（silverball 银球 + 外晕），只写 act palm 实拍就是「抬了下手」', kinds);
    ok(st.steps.some(s => s.t === 'zone' && s.name === '血影遁血雾' && s.a >= 0.2),
       '血影遁那团血雾由 zone 步推起来（平时 a=0），不常驻在四天四夜那一路上', null);
    const hlFall = st.steps.some(s => s.t === 'act' && s.who === 'yinyue' && s.anim === 'fall');
    const hlRot = st.steps.some(s => s.t === 'actor' && s.who === 'yinyue' && typeof s.rot === 'number');
    ok(hlFall && hlRot, '银月被虚空一击打倒：fall + 绕脚底旋转，缺一项都只是「站着的女人被点暗」', { hlFall, hlRot });
    {
      const hlTxt = (stories.huanglong_out || []).map(l => l[1]).join('');
      ok(/元明灯/.test(hlTxt) && /紫铖兜|紫网/.test(hlTxt),
         '元明灯与紫铖兜（ch746 原物）', null);
      ok(/虚空一击/.test(hlTxt) && /雷遁/.test(hlTxt),
         '虚空一击与雷遁术（ch746 原文）', null);
      ok(/四天四夜/.test(hlTxt) && /血影遁/.test(hlTxt) && /三次|第三遁/.test(hlTxt),
         '四天四夜 + 连施三次血影遁甩掉神识锁定（ch747）', null);
      ok(/阗天城/.test(hlTxt) && /北凉国/.test(hlTxt),
         '半年后阗天城失守、九国盟退北凉国（ch748）', null);
      ok(/三口精血/.test(hlTxt) && /名声|名头/.test(hlTxt),
         '收在「三口精血换来的名声」——不是白捡的', null);
    }
  } else if (id === 'mulan_out') {
    // 天澜草原重伤（六卷 ch879~884）：噬金虫露相 → 众仙师追杀 → 呼大仙师一掌 →
    // 五鬼锁神大法 → 苍鹭部车队。四屏一条带，最难的是「七个必写瞬间」全要用雾与暗场交代。
    ok(kinds.filter(k => k === 'ground').length >= 4 && kinds.filter(k => k === 'inkbg').length >= 4,
       '四屏野外各自铺地铺天（ground×4 / inkbg×4）——少一屏的天，那屏上半就是宣纸白', kinds);
    const mlCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx);
    ok([940, 1740, 2340].every(d => mlCams.indexOf(d) >= 0),
       '四屏各自搬镜头（940 夜追 / 1740 灌木 / 2340 官道）——不写就整段演在草原上', mlCams);
    ok(!kinds.includes('tuft'),
       '荒草一律 reeds：`tuft` 是战斗地图的 decor，剧情层没有分支，写了不画', kinds);
    ok(kinds.filter(k => k === 'reeds').length >= 5,
       '过人高的荒草 / 一人来高的灌木 / 路边草全用 reeds 立起来', kinds);
    const mlCav = st.zones.filter(z => z.kind === 'cavalry');
    ok(mlCav.length === 1 && mlCav[0].a === 0
       && st.steps.some(s => s.t === 'zone' && s.name === '地平线上的骑队' && s.a >= 0.8),
       '追兵骑队从 a=0 由 zone 步推起来（常驻的话「跑没几日」那一屏先有人了）', mlCav.map(z => z.a));
    const mlSwarm = st.zones.filter(z => z.kind === 'swarm').map(z => z.name);
    ok(['噬金虫群·外', '噬金虫群·芯', '木遁绿气', '煞气'].every(n => mlSwarm.indexOf(n) >= 0),
       '虫群两层 + 木遁绿气 + 煞气全用 swarm 点云（mist 的三条叠带在短距离里读成色块，不是气）', mlSwarm);
    const mlMist = st.zones.filter(z => z.kind === 'mist').map(z => z.name);
    ok(['血影遁血雾'].every(n => mlMist.indexOf(n) >= 0),
       '血影遁那一摊仍用 mist（夜色里 a 只到 .26，叠带看不出来）', mlMist);
    ok(st.zones.filter(z => z.kind === 'mist').every(z => z.a === 0),
       '五层雾平时全 a=0，各自由 zone 步推到位置（雾先摆着＝整段都在冒）', null);
    const mlSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(mlSpr.filter(x => x === 'tuwu').length >= 5,
       '突兀人一张精灵演五角：长老 / 上阶仙师 / 呼大仙师 / 土猛 / 英鹭', mlSpr);
    ok(!mlSpr.includes('yunchi'),
       '被追的妖禽只写台词不上场：yunchi 那张是七玄门的小宠，放半空读成一只浮着的黄面具', mlSpr);
    ok(mlSpr.filter(x => x === 'hanli').length >= 4,
       '四屏各备一个韩立（换屏不换人，靠 show 切换）', mlSpr);
    ok(kinds.includes('shed') && kinds.includes('crate') && st.zones.filter(z => z.block).length >= 1,
       '篷车用 shed（两道立柱 + 一张席篷）才像车；crate 是烂筐，铺一排就是滚了一地的木桶', kinds);
    const mlProps = st.steps.filter(s => s.t === 'prop' && s.n).map(s => s.n);
    ok(['chest', 'talisman'].every(n => mlProps.indexOf(n) >= 0) && mlProps.indexOf('stone') < 0,
       '玉盒 / 盒上几道白光符箓都落地；灵石不用 stone 摆 —— 那枚菱形搁在空地上就是一枚浮着的准星', mlProps);
    ok(st.steps.some(s => s.t === 'actor' && s.who === 'hanli4' && s.show === false)
       && mlProps.indexOf('chest') >= 0,
       '他上了车就没再下来：人从场上撤掉，只剩车与那双盒（ch881~883 全在车里）', null);
    ok(st.steps.some(s => s.t === 'act' && s.who === 'hanli3' && s.anim === 'meditate')
       && st.steps.some(s => s.t === 'act' && s.who === 'tuwu4' && s.anim === 'refuse'),
       '灌木里盘坐掐诀 + 土猛倒退三步（ch881 分开灌木那一下）', null);
    {
      const mlTxt = (stories.mulan_out || []).map(l => l[1]).join('');
      const mlWho = (stories.mulan_out || []).map(l => l[0]).join('|');
      ok(/噬金虫/.test(mlTxt) && /圣女/.test(mlTxt),
         '噬金虫露相、长老要他「随我去见圣女」（ch882 原文）', null);
      ok(/一分为七/.test(mlTxt) && /木遁/.test(mlTxt),
         '元婴一分为七、个个通木遁，只逃出一枚（ch882 原文）', null);
      ok(/万年灵液/.test(mlTxt) && /血影遁/.test(mlTxt) && /三次/.test(mlTxt),
         '万年灵液灌下去、血影遁连施三次（ch882 原文）', null);
      ok(/五鬼锁神大法/.test(mlTxt) && /十之八九/.test(mlTxt) && /筑基/.test(mlTxt),
         '五鬼锁神大法（大衍神君所传）封去十之八九修为、只剩筑基中期（ch881~882）', null);
      ok(/苍鹭部/.test(mlTxt) && /英鹭/.test(mlTxt) && /二十五块灵石/.test(mlTxt),
         '苍鹭部英鹭以二十五块灵石雇佣（ch881 原文数目）', null);
      ok(/天澜圣殿/.test(mlTxt) && /大晋/.test(mlTxt),
         '收在「天澜圣殿正好在往大晋的路上」——最危险的地方最安全（ch882）', null);
      ok(/呼大仙师/.test(mlWho) && /突兀人长老/.test(mlWho) && /土猛/.test(mlWho) && /黎仙师/.test(mlWho),
         '具名角色都有台词身份：呼大仙师 / 突兀人长老 / 土猛 / 黎仙师', mlWho);
      ok(!/慕兰/.test(mlTxt),
         '天澜草原段不写「慕兰」——这片草原已经是突兀人的（ch880）', null);
    }
  } else if (id === 'huanglong') {
    // 进图：ch729《黄龙山》~ ch732《火灵化蛟》。原来这张图连 intro 都没有。
    const hlTxt = (stories[id] || []).map(x => x[1]).join('');
    const hlWho = (stories[id] || []).map(x => x[0]).join('|');
    const hlSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(kinds.includes('hall'),
       '大厅用 hall（顶梁 + 两对厅柱 + 侧门 + 青石地）—— 琼台楼阁是砌起来的，不是掏出来的石屋', kinds);
    {
      // 绿雾的判定按通道比大小，不按色值字面 —— 写死 1xx,1xx,1xx 会把 96,150,96 这种也算漏。
      const hlGreen = st.zones.filter(z => {
        if (z.kind !== 'mist') return false;
        const t = String(z.tint || '').split(',').map(Number);
        return t.length === 3 && t[1] > t[0] + 20 && t[1] > t[2] + 20;
      });
      ok(st.zones.filter(z => z.kind === 'mist').length >= 4 && hlGreen.length >= 3,
         '绿雾海是这个场景的题眼，至少三片绿 tint 的 mist（一片一色块，整屏读成一块绿板）', hlGreen.map(z => z.name));
    }
    const hlDoor = st.steps.filter(s => s.t === 'zone' && s.name === '阵门雾').map(s => s.a);
    ok(hlDoor.length >= 2 && hlDoor[0] < 0.1 && hlDoor[hlDoor.length - 1] > 0.2,
       '通道要靠「阵门雾」的浓度一开一合 —— 只写「绿雾裂开一条通道」，实拍就是原地站着看雾', hlDoor);
    ok(hlSpr.includes('luohong'),
       '陆泓要有自己的精灵（秃眉大汉）—— 拿络腮胡老者顶，「秃眉」这个唯一的记忆点就没了', hlSpr);
    ok(/新进的同道/.test(hlTxt) && /失望/.test(hlTxt),
       '「哦，原来是新进的同道啊」+ 脸上一丝失望 —— 这一章最有人味的一笔（ch731）', null);
    ok(/天台谷/.test(hlTxt) && /巨兽/.test(hlTxt) && /禁法/.test(hlTxt),
       '天台谷已破、上古巨兽皮糙肉厚还加了禁法（ch731 的形势交代，战斗强度的由来）', null);
    ok(/拜火部/.test(hlTxt) && /窟耀/.test(hlTxt) && /一对一/.test(hlTxt),
       '拜火部大上师窟耀一句「一对一」叫阵（ch732 原话，也是这场追击战的开场）', null);
    ok(hlWho.indexOf('陆泓') >= 0 && hlWho.indexOf('马长老') >= 0
       && hlWho.indexOf('冲云子') >= 0 && hlWho.indexOf('窟耀') >= 0,
       '四个具名角色各要有台词身份：陆泓 / 马长老 / 冲云子 / 窟耀', hlWho);
    ok(!/仲神师/.test(hlTxt) && !/青铜古灯/.test(hlTxt) && !/血影遁/.test(hlTxt),
       '进图不能提前抖 outro 的包袱：仲神师现身、夺青铜古灯、血影遁三遁都是 huanglong_out 的戏', null);
    {
      const cams = st.steps.filter(s => s.t === 'cam').map(s => s.dx);
      ok(cams.indexOf(940) >= 0 && cams.indexOf(1740) >= 0,
         '三屏各要自己写机位（大阵外 0 / 大厅 940 / 雾海外 1740）—— 不写就是对着世界 x −240~240 的一片空', cams);
    }
    {
      // 接线：地图上真的有 intro 字段，否则铺了段玩家也看不到（lin 那一轮的老坑）。
      const late2Src = fs.readFileSync(join(root, 'js', 'late2.js'), 'utf8');
      const hlAt = late2Src.indexOf("id: 'huanglong'");
      const hlNext = late2Src.indexOf("id: '", hlAt + 12);
      const hlBlk = late2Src.slice(hlAt, hlNext > hlAt ? hlNext : hlAt + 2000);
      ok(/intro: 'huanglong'/.test(hlBlk),
         'huanglong 地图必须声明 intro: \'huanglong\' —— 这张图原来一句交代都没有，点进去直接开打', null);
    }
  } else if (id === 'linxiong') {
    // 支线：洞府夜变（第二卷 ch231《惹祸上门》/ ch232《大衍诀》）。
    const lsTxt = (stories[SK[id]] || []).map(x => x[1]).join('');
    const lsWho = (stories[SK[id]] || []).map(x => x[0]).join('|');
    ok(kinds.includes('stoneDoor') && kinds.includes('cavern') && kinds.includes('cavefloor'),
       '洞府夜变：石门 / 岩腔 / 湿岩地三件都在（白天野外那套布景不能拿来演石室）', kinds);
    const lsPop = st.zones.filter(z => z.kind === 'spiritburst' && /爆点/.test(z.name || ''));
    ok(lsPop.length >= 2 && lsPop.every(z => z.a === 0),
       '光箭砸在阵上的爆点平时 a=0、由 zone 步点起来（护府大阵不画实体罩：wardome 一圈套一圈，mist 又是一条横带）', lsPop);
    const lsSoul = st.zones.filter(z => z.kind === 'spiritburst' && /元神|绿光/.test(z.name || ''));
    ok(lsSoul.length >= 2 && lsSoul.every(z => z.a === 0) && /15[0-9],2[0-9][0-9],1[0-9][0-9]/.test(lsSoul[0].tint || ''),
       '元神是「绿幽幽的一团」，平时 a=0、由 zone 步点起来 —— 一上场就摆着，整场在冒绿光', lsSoul);
    ok(st.steps.some(s => s.t === 'zone' && s.name === '林师兄元神' && s.show === true)
       && st.steps.some(s => s.t === 'zone' && s.name === '攥在手里的绿光' && s.show === true),
       '绿光从怀里窜出、被攥进手里两步都要有（只写一句「一把攥住」，实拍就是原地站着）', null);
    const lsLin = st.actors.find(a => a.spr === 'linmo');
    ok(!!lsLin && lsLin.rot != null,
       '尸体是躺着的（linmo 带 rot）；立着摆就成了「林师兄站在门口跟你聊天」', lsLin);
    ok(st.steps.some(s => s.t === 'actor' && s.who === 'linmo' && s.rot < 0),
       '还要从脸朝下翻成脸朝天 —— 原著是「翻过来才看见满脸乌黑七窍流血」', null);
    ok(/大衍诀/.test(lsTxt) && /前四层/.test(lsTxt) && /结丹/.test(lsTxt) && /金南天/.test(lsTxt),
       '大衍诀 / 前四层 / 结丹 / 金南天 四个考据点都在（ch232 的三层设定与教中流言）', null);
    ok(/林师兄/.test(lsWho) && /韩立/.test(lsWho),
       '谈判是林师兄的元神与韩立两个人，不是旁白自说自话', lsWho);
    ok(!/石门被人从外头推开/.test(lsTxt),
       '不能写成「石门被推开、林师兄走进来」—— 原著里他是毒发身亡、元神出体扑脸的（ch231）', null);
  } else if (id === 'lin_out') {
    // 支线收场：ch233《雷万鹤》/ ch234《禁制、灵药》。
    const loTxt = (stories[id] || []).map(x => x[1]).join('');
    const loWho = (stories[id] || []).map(x => x[0]).join('|');
    const loSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(loSpr.includes('leiwanhe'),
       '雷万鹤要有自己的精灵（肥肉满身 / 两眼只剩两条细缝）—— 拿陈胖子顶，一开口就是「摊主」', loSpr);
    ok(kinds.includes('silverball') && kinds.includes('spiritburst'),
       '六七道银光灭敌要落到画面上（十余丈银光 + 炸开的银点），只写台词实拍就是黑天', kinds);
    ok(/蛊毒宗/.test(loTxt) && /雷万鹤/.test(loTxt) && /金大教主/.test(loTxt),
       '蛊毒宗验尸 / 雷万鹤报名 / 金大教主 三处原著细节都在（ch233）', null);
    ok(/元神/.test(loTxt) && /迷失在阵里/.test(loTxt),
       '雷万鹤问元神、韩立一口咬定没见过、胖子说「大概自己迷失在阵里散了」（ch234）', null);
    ok(/禁断神识/.test(loTxt) && /药草/.test(loTxt),
       '禁断神识掩住储藏室与灵眼之泉、拿六七百年的药草把师伯请进大厅（ch234）', null);
    ok(loWho.indexOf('雷万鹤') >= 0 && loWho.indexOf('韩立') >= 0,
       '大厅那几句是雷万鹤与韩立对答，不是旁白转述', loWho);
    ok(st.steps.some(s => s.t === 'prop' && s.n === 'jade')
       && st.steps.some(s => s.t === 'prop' && s.n === 'chest'),
       '册子（jade）与玉诀之外的玉盒（chest）各要落地一次', null);
  } else if (id === 'zhuji_out') {
    // 筑基收场主线：第215章就地服丹 → 出关 → 李化元赐《青元剑诀》残卷、指内门洞府。
    const zoTxt = (stories[id] || []).map(x => x[1]).join('');
    const zoWho = (stories[id] || []).map(x => x[0]).join('|');
    const zoSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(zoSpr.includes('lihuayuan'),
       '李化元要有自己的精灵（玉冠灰发白须赭黄袍）—— 这一场是他第一次站到台上', zoSpr);
    ok(kinds.includes('firemouth') && kinds.includes('table'),
       '丹房那座八龙首地火口与掌事厅石案都要落地', kinds);
    ok(/青元剑诀/.test(zoTxt) && /残卷/.test(zoTxt) && /内门/.test(zoTxt),
       '《青元剑诀》残卷 / 内门洞府两样赏赐都在（原著里这剑诀本就是残卷）', null);
    ok(zoWho.indexOf('李化元') >= 0 && zoWho.indexOf('韩立') >= 0,
       '召见那几句是李化元与韩立对答，不是旁白转述', zoWho);
    ok(st.steps.some(s => s.t === 'prop' && s.who === 'lihua' && s.n === 'jade'),
       '剑诀要递到李化元手上（prop 挂手），不能只写一句台词', null);
    const zoCams = st.steps.filter(s => s.t === 'cam').map(s => s.dx);
    ok(zoCams.includes(1300) && zoCams.includes(2200),
       '丹房（cam 1300）与掌事厅（cam 2200）两屏都要有 —— 别让李化元在石屋门口说话', zoCams);
  } else if (/^zhuji_out_(ready|ask|lock|lock_lv|fail)$/.test(id)) {
    // 四条分支短信：同一间丹房，各自一句结论。重点不是布景多细，是「别只剩文字」。
    const zbTxt = (stories[id] || []).map(x => x[1]).join('');
    ok(st.steps.length >= 6 && st.steps.some(s => s.t === 'fade'),
       id + ' 不能只有 say —— 起幕收幕都要有 fade', st.steps.length);
    ok(st.steps[0].t === 'cam' && st.steps[0].dx === 1300,
       id + ' 第一拍要自己写机位（_out 不进进图流程，cam 从 0 起，石屋在 980 外）', st.steps[0]);
    ok(zbTxt.length > 0, id + ' 台词非空', null);
  } else if (id === 'bianjie') {
    // 主线第十九图：慕兰边界大战（五卷 ch758~776）。四条 band + 血罗罩 + 九盏元明灯。
    ok(['ground', 'house', 'stele', 'banner', 'blooddome', 'lamprack', 'boulder'].every(k => kinds.includes(k)),
       '大营 ground/house/banner + 分界 stele + 血罗罩 blooddome + 九盏元明灯 lamprack + 巨石 boulder 都有', kinds);
    const bjDome = st.zones.filter(z => z.kind === 'blooddome');
    ok(bjDome.length === 2 && bjDome.every(z => z.hidden === true)
       && st.steps.some(s => s.t === 'zone' && s.name === '血罗罩·阵前' && s.a === 1)
       && st.steps.some(s => s.t === 'zone' && s.name === '血罗罩·罩内' && s.hole === 1),
       '血罗罩两场（阵前白→血 a=1、罩内雷珠破罩 hole=1）都从藏到显', bjDome.map(z => z.name));
    const bjLamp = st.zones.filter(z => z.kind === 'lamprack');
    ok(bjLamp.length === 1, '九盏元明灯用独立 lamprack，不用普通 lamp 顶', bjLamp.map(z => z.name));
    const bjSpr = st.actors.map(a => a.spr).filter(Boolean);
    ok(['hanli', 'zhiyang', 'lufuren', 'tongjia', 'leshanshi', 'shengqin'].every(x => bjSpr.includes(x)),
       '至阳 / 陆夫人 / 铜甲炼尸 / 乐上师 / 青孔雀五张新老精灵加韩立全部上场', bjSpr);
    const bjCams = st.steps.filter(s => s.t === 'cam' && s.dx > 0).map(s => s.dx);
    ok(bjCams.length >= 3 && bjCams.every((v, i) => i === 0 || v > bjCams[i - 1]) && bjCams[0] >= 700,
       '四条 band 靠 cam dx 逐段推进（0 → 阵前 → 罩内 → 灯下）', bjCams);
    ok(st.steps.some(s => s.t === 'prop' && s.n === 'thunderball'),
       '雷珠破罩有道具（不是只有一句台词）', null);
    ok(st.steps.some(s => s.t === 'zone' && s.name === '九盏元明灯' && s.show === false) === false
       && st.zones.some(z => z.name === '九盏元明灯' && !z.hidden),
       '九盏元明灯开场就燃着，不靠中途开关', null);
    {
      const bjTxt = (stories.bianjie || []).map(l => l[1]).join('');
      ok(/十场/.test(bjTxt) && /庚精/.test(bjTxt) && /俘虏/.test(bjTxt),
         '赌战按原著：十场同时开 / 每场押百余名俘虏 / 至阳与魏无涯各出庚精', bjTxt.slice(0, 40));
      ok(/白罩/.test(bjTxt) && /血尸/.test(bjTxt) && /血罗罩/.test(bjTxt) && /只困不伤/.test(bjTxt),
         '白罩 → 血尸自爆 → 血罗罩，且写明「只困不伤」', null);
      ok(/雷珠/.test(bjTxt) && /紫罗天火/.test(bjTxt) && /禁制珠/.test(bjTxt),
         '禁制珠 / 紫罗天火皆无效、青色灯焰炼的雷珠破罩', null);
      ok(/九盏/.test(bjTxt) && /元明灯/.test(bjTxt) && /圣禽/.test(bjTxt) && /铜甲炼尸/.test(bjTxt),
         '九盏元明灯 / 圣禽 / 铜甲炼尸三件按 ch774~776 写全', null);
      ok(/阴罗宗/.test(bjTxt) && /陆夫人/.test(bjTxt),
         '陆夫人标明是阴罗宗的人，不是慕兰法士', null);
      ok(!/各出三人|三场定输赢/.test(bjTxt),
         '不写旧版的「各出三人，三场定输赢」——原著是十场', null);
      ok(!/圣禽溃散|突兀人/.test(bjTxt),
         'intro 不写圣禽溃散 / 突兀人抄后路 —— 那段留给 outro', null);
    }
    const bjOut = (stories.bianjie_out || []).map(l => l[1]).join('');
    ok(/元明灯/.test(bjOut) && /圣禽/.test(bjOut) && /突兀人/.test(bjOut),
       'outro 才写抢灯、圣禽散、突兀人抄后路', bjOut.slice(0, 40));
  }
}

// ---- 动作库 / 道具库 ----
// 守的是「演出素材」本身：动作够不够用、道具有没有登记、挂点是不是脚底基准。
// 曾经动作偏移按 34px 人高写死，实际精灵只有 20~24px，所有线都飘到头顶上方。
const actBlock = stageSrc.slice(stageSrc.indexOf('var ACTS = {'), stageSrc.indexOf('function drawAct('));
const actNames = [...actBlock.matchAll(/^ {4}([a-zA-Z]+): function \(x, y, dir, k\)/gm)].map(m => m[1]);
const propBlock = stageSrc.slice(stageSrc.indexOf('var PROPS = {'), stageSrc.indexOf('function drawProp(n, x, y'));
const propNames = [...propBlock.matchAll(/^ {4}([a-zA-Z0-9]+): function/gm)].map(m => m[1]);

ok(actNames.length >= 24, '剧情动作库至少 24 式（礼 / 战 / 活三组）', actNames);
ok(['bow','fist','kneel','point','refuse','beckon','taunt'].every(x => actNames.includes(x)),
   '礼组齐全：作揖 / 抱拳 / 跪 / 指 / 摆手 / 招手 / 轻慢', actNames);
ok(['guard','slash','thrust','palm','seal','throw','block','fall'].every(x => actNames.includes(x)),
   '战组齐全：横剑 / 劈 / 刺 / 掌 / 掐诀 / 抛掷 / 格挡 / 跌倒', actNames);
ok(['herb','dig','carry','wipe','drink','read','pour','refine','pickup','climb','lift','pulse'].every(x => actNames.includes(x)),
   '活组齐全：采药 / 掘土 / 挑担 / 抹汗 / 饮 / 展卷 / 斟倒 / 控火 / 拾取 / 攀崖 / 顶水 / 按脉', actNames);
ok(['give','swallow','clench'].every(x => actNames.includes(x)),
   '密谋组齐全：递物 / 吞服 / 握拳（尸虫丸那段全靠这三式）', actNames);
ok(['writhe','threaten'].every(x => actNames.includes(x)),
   '溪边组齐全：毒发抽动 / 刀架颈（厉飞雨那段全靠这两式）', actNames);
ok(['meditate','gaze'].every(x => actNames.includes(x)),
   '入道组齐全：盘坐打坐 / 审视看破（太南山那两段全靠这两式）', actNames);
ok(['sneak','flame'].every(x => actNames.includes(x)),
   '嘉元城组齐全：贴墙潜行 / 指尖火弹（夜入墨府与露修仙者身份全靠这两式）', actNames);
ok(propNames.includes('ring'),
   '纹龙戒已登记（墨府认亲全靠那枚龙戒）', propNames);
ok(propNames.includes('warmjade'),
   '暖阳宝玉已登记（拔寒毒与解尸虫丸之毒全靠它）', propNames);
ok(propNames.length >= 14, '剧情道具库至少 14 件', propNames);
ok(['bottle','order','jade','map','talisman','sword','blade','token7','chest','hoe','basket','stone','pouch','cauldron','gold'].every(x => propNames.includes(x)),
   '原著关键道具齐备：小绿瓶 / 升仙令 / 玉简 / 舆图 / 符纸 / 剑 / 刀 / 铁牌 / 药箱 / 药锄 / 药篓 / 灵石 / 储物袋 / 丹炉 / 金砖', propNames);
ok(['box','pill','lamp'].every(x => propNames.includes(x)),
   '密室道具齐备：檀木盒 / 白丸 / 油灯', propNames);
ok(propNames.includes('vial'), '溪边道具齐备：小白玉瓶（装抽髓丸那只）', propNames);

// 剧情里用到的道具必须都在库里，不能写个空气名字
const usedProps = [];
for (const id of ['huanglong', 'qixuan', 'houshan', 'chuisui', 'mishi', 'wagang', 'tainan', 'jiayuan', 'mofu', 'xiaoxiang', 'duba', 'yaoyuan', 'yaopu', 'huangfeng', 'zhangtie', 'heixiang', 'yelang', 'yelang_out', 'xuesestory', 'zhuji', 'yanjia', 'yanjia_out', 'yanjia_out_b', 'jingu', 'guchuan', 'kuixing', 'haian', 'guxiu', 'xutian', 'waihai', 'yanyue', 'yanyue_out', 'huanglong_out', 'fengyuan', 'heiyin_out', 'mulan_out', 'bianjie', 'lianxu', 'huohu', 'huohu_out', 'heti_guan', 'houtro', 'moutro', 'yooutro', 'xsoutro']) {
  for (const s of (sandbox.window.StoryStage.steps(id) || [])) {
    if (s.t === 'prop' && s.n) usedProps.push(s.n);
  }
  for (const a of ((sandbox.window.StoryStage.stages()[id] || {}).actors || [])) {
    if (a.prop && a.prop.n) usedProps.push(a.prop.n);
  }
}
ok(usedProps.length > 0 && usedProps.every(n => propNames.includes(n)),
   '五段剧情用到的道具全部在库里登记', usedProps);

ok(/ctx\.translate\(x, y\);\s*\n\s*ctx\.scale\(dir \* K, K\)/.test(stageSrc),
   '动作线以脚底为锚并整体缩放到实际精灵高度（不再飘在头顶）', null);
ok(/var footY = y \+ ch \/ 2 \+ oy/.test(stageSrc),
   '手持道具挂在脚底基准的手位上', null);
ok(!/rgba\(208,214,220/.test(stageSrc),
   '刀剑线已改深色，不再用浅灰在米色地面上消失', null);

const twoStories = JSON.stringify({ q: stories.qixuan, h: stories.houshan });
ok(!/摸骨|举石锁|同村|按月查问|山贼脚印|药篓/.test(twoStories),
   '两段台词已去掉非原著概括', twoStories.slice(0, 120));
ok(/炼骨崖/.test(stories.qixuan[2][1]) && /麻绳/.test(stories.qixuan[3][1])
   && /赤水峰/.test(stories.houshan[4][1]) && !/小绿瓶/.test(stories.houshan[7][1]),
   '炼骨崖 / 结绳 / 赤水峰三个原著锚点进入台词；小绿瓶已移出开场', null);
const storySrc = fs.readFileSync(join(root, 'js', 'story.js'), 'utf8');
ok(/id: 'hs_clue'/.test(storySrc) && /落叶堆/.test(storySrc) && /小瓶/.test(storySrc),
   '小绿瓶只在战斗内 hs_clue 交代，落在原著的山路落叶堆', null);
ok(sandbox.window.StoryStage.blockedAt('qixuan', 600, -100) === true
   && sandbox.window.StoryStage.blockedAt('qixuan', 800, 0) === false,
   '山门左崖挡路，门洞留得出通道', null);
ok(sandbox.window.StoryStage.blockedAt('houshan', 200, -120) === true
   && sandbox.window.StoryStage.blockedAt('houshan', 170, 60) === false,
   '山径石壁挡路，山涧可走', null);

// ---- 实机 ----
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/index.html?t=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__FR && !!window.StoryStage);

await page.evaluate(() => {
  window.__ssRun = async function (stopKind, max) {
    const F = window.__FR;
    for (let i = 0; i < (max || 120); i++) {
      const s = F.storyStage();
      if (!s || !s.active) return F.storyStage();
      if (s.kind === stopKind) return s;
      if (s.kind === 'say') { F.advanceDialog(); await new Promise(r => setTimeout(r, 0)); }
      else { F.storyStageTick(0.05); await new Promise(r => setTimeout(r, 0)); }
    }
    return F.storyStage();
  };
});

// 布景 kind 必须有实现分支：写了却不认的 kind 是静默死代码，闸门与实拍都看不出来。
// 一坑（全库级）：`rock` 三十多处、`tuft` 两处从来没有分支 —— 摆与不摆一个样，
// 只有实拍里「少了一块石头」时才会觉得哪里不对。now rock 已补实现，一律 reeds 顶 tuft。
{
  const handledKinds = new Set([...stageSrc.matchAll(/\.kind === '([a-zA-Z0-9_]+)'/g)].map(m => m[1]));
  const usedKinds = [];
  for (const id2 in DATA) for (const z2 of (DATA[id2].zones || [])) usedKinds.push(z2.kind);
  const deadKinds = [...new Set(usedKinds)].filter(k => !handledKinds.has(k));
  ok(deadKinds.length === 0, '每个布景 kind 都有实现分支（写错名字不会静默消失）', deadKinds);
  ok(handledKinds.has('rock'), 'rock（散落碎石）已实现：扁、无天光回边、只贴脚一圈落地影', null);
}

// 进图 / 收场两个取键口：game.js 用 m.id 取进图舞台、m.outro 取收场舞台，都不看 m.intro。
// 黑隐山脉曾经叫 STAGES.heiyin —— 与台词 key 同名，看着像一对，实际进图永远取不到（m.id 是
// fengyuan），带布景的 22 拍一份没演，玩家只见纯文字。下面四条盯住「舞台键 = 地图 id」。
{
  const ling = fs.readFileSync(join(root, 'js', 'lingjie.js'), 'utf8');
  const fyAt = ling.indexOf("id: 'fengyuan'");
  const fySrc = fyAt >= 0 ? ling.slice(fyAt, fyAt + 900) : '';
  ok(fyAt >= 0 && /intro: 'heiyin'/.test(fySrc) && /outro: 'heiyin_out'/.test(fySrc),
     '黑隐山脉：intro=heiyin（台词 key）/ outro=heiyin_out', fySrc.slice(0, 120));
  const S = sandbox.window.StoryStage;
  ok(S.canPlay('fengyuan'),
     '进图能取到舞台：STAGES 键 = 地图 id fengyuan（改回 heiyin 立刻红）',
     Object.keys(stages).filter(k => /heiyin|fengyuan/.test(k)));
  ok(S.canPlay('heiyin_out') && stories.heiyin_out.length === 5,
     '收场能取到舞台：STAGES.heiyin_out 与 m.outro 同名，五句台词齐全', stories.heiyin_out && stories.heiyin_out.length);
  ok(!S.canPlay('heiyin'), '不留 heiyin 孤儿键（同名撞车会让后来人以为台词 key 就是舞台键）', null);
}

// P2 三段：lianxu / heti_guan 都是破境图，台词有两版 —— 备齐演正剧（含破境），
// 没备齐演 <id>_lock + stepsLock（只有苦守）。判据要能同时抓到两种半截活：
// 只做了正剧（lock 时雷落屋顶掀）、只做了 lock（备齐了却什么都没发生）。
{
  const S = sandbox.window.StoryStage;
  ok(S.canPlay('lianxu') && S.canPlay('heti_guan') && S.canPlay('huohu') && S.canPlay('huohu_out'),
     'P2 三段舞台齐全（lianxu / heti_guan / huohu / huohu_out）',
     { lianxu: S.canPlay('lianxu'), heti: S.canPlay('heti_guan'), huohu: S.canPlay('huohu'), huohuOut: S.canPlay('huohu_out') });
  for (const [id, n] of [['lianxu', 9], ['heti_guan', 10], ['taiyi', 10], ['daluo', 9]]) {
    const full = S.steps(id), lock = S.steps(id, true);
    ok((stories[id] || []).length === n && (stories[id + '_lock'] || []).length === n,
       id + '：正剧与 lock 台词各 ' + n + ' 句（少一句，分镜就空演一拍）',
       { full: (stories[id] || []).length, lock: (stories[id + '_lock'] || []).length });
    ok(lock.length > 0 && JSON.stringify(lock) !== JSON.stringify(full),
       id + '：stepsLock 已配（没配就照正剧演，没备齐也雷落屋顶掀）', { lock: lock.length, full: full.length });
    // 破境异象只该出现在正剧：lock 里出现任何一条，就是「没成也天雷滚滚」
    const bad = lock.filter(s => s.t === 'zone' && /灵气冲顶|压在城头的雷云|被雷掀开的屋顶/.test(s.name || ''));
    ok(bad.length === 0, id + '：lock 版不演破境异象（灵气冲顶 / 雷云 / 掀屋顶）', bad.map(s => s.name));
    const need = id === 'lianxu' ? '山腹灵脉'
      : id === 'heti_guan' ? '压在城头的雷云'
      : id === 'taiyi' ? '仙灵白莲'
      : '山脊五色惊雷';
    ok(full.some(s => s.t === 'zone' && s.name === need),
       id + '：正剧有破境异象的开关（' + need + '）', null);
  }
  ok(S.steps('lianxu').some(s => s.t === 'prop' && s.n === 'bamboo'),
     '炼虚：种剑要有剑胚实体（道具名写错就是空手站着）', null);
  // P3 两段（仙界两张破境图）：布景与配角都得真在——莲苞 / 血湖 / 残尸、光门 / 云龙卷 / 银光。
  // 这两张图原先台词为零，「说好要演」却一条也播不出来（进图直接结算）。
  {
    const ty = stages.taiyi, dl = stages.daluo;
    const tyKinds = ty.zones.map(z => z.kind), dlKinds = dl.zones.map(z => z.kind);
    ok(tyKinds.includes('bloodlake') && tyKinds.includes('lotusbud') && tyKinds.includes('inkbg'),
       '太乙：血湖 + 仙灵白莲 + 天幕三样齐（少一样「湖心漂着莲苞」就只剩台词）', tyKinds);
    ok(ty.steps.some(s => s.t === 'prop' && s.n === 'carcass'),
       '太乙：谷里要有异兽残尸（道具名写错就是一片空地）', null);
    ok(ty.steps.some(s => s.t === 'zone' && s.name === '仙灵白莲' && s.open === 1),
       '太乙：莲苞由 zone 步 open 0→1 开（拿 lit 代开会把「开」演成「变亮」）', null);
    ok(dlKinds.includes('silvergate') && dlKinds.includes('swarm') && dlKinds.includes('bamboo'),
       '大罗：银色光门 + 云雾龙卷 + 竹林三样齐', dlKinds);
    ok(S.steps('daluo').some(s => s.t === 'zone' && s.name === '银色的光门' && s.lit === 1)
       && !S.steps('daluo', true).some(s => s.t === 'zone' && s.name === '银色的光门' && s.lit > 0.5),
       '大罗：正剧光门大开、lock 版不许开（没备齐却门开，等于替玩家把「成了」说出口）', null);
    ok(ty.actors.some(a => a.spr === 'lunhui') && ty.actors.some(a => a.spr === 'xiedaoren'),
       '太乙：石穿空与蟹道人都在台上（谷口那句「剩下的交给我」才有人接）',
       ty.actors.map(a => a.spr));
  }

  // 火瑚群岛是 story 图，不走 startOutro —— huohu_out 那四句必须由进图分支显式接上
  ok(/StoryStage\.start\('huohu_out'/.test(game),
     '火瑚群岛收场接进进图流程（没人起就是四句死台词）', null);
  ok(/steps: function \(id, lock\)/.test(stageSrc),
     'steps() 支持取 lock 分镜（实拍与闸门看两版都要靠它）', null);
}

// 四条旧字段收场：houshan / mishi / yaoyuan / xuese 的地图数据里没有 outro，收场 key 由
// game.js startOutro 的一串三元表达式兜出来（houtro / moutro / yooutro / xsoutro）。
// 这条链一直只走 showLines —— 玩家打完看到的是结算底图上的纯文字。补上同名 STAGES 之后，
// startOutro 里 stageOutro 那段会自动接过去，不需要再改 game.js。
{
  const S = sandbox.window.StoryStage;
  for (const [k, mapId] of [['houtro', 'houshan'], ['moutro', 'mishi'], ['yooutro', 'yaoyuan'], ['xsoutro', 'xuese']]) {
    ok(S.canPlay(k) && (stories[k] || []).length > 0,
       '旧字段收场 ' + mapId + ' → ' + k + '：台词与舞台同名（缺一样就退回纯文字）',
       { canPlay: S.canPlay(k), lines: (stories[k] || []).length });
  }
  ok(/m\.id === 'houshan' \? 'houtro'/.test(game) && /m\.id === 'xuese' \? 'xsoutro'/.test(game),
     'startOutro 的旧字段取键还在（这里改名，上面四段就白铺）', null);
  // 收场这几段最容易被做成「人站着、尸体没躺下」：站姿精灵不 rot 就只是被点暗。
  ok(stages.houtro.actors.some(a => a.spr === 'wolf' && typeof a.rot === 'number'),
     '后山收场：狼妖横躺（rot 缺了就是一匹站着的狼）',
     stages.houtro.actors.map(a => ({ spr: a.spr, rot: a.rot })));
  ok(stages.moutro.actors.some(a => a.spr === 'quhun' && typeof a.rot === 'number'),
     '密室收场：铁奴软倒（rot 缺了就是一个笔直立着的傀儡）',
     stages.moutro.actors.map(a => ({ spr: a.spr, rot: a.rot })));
  ok(stages.moutro.steps.some(s => s.t === 'prop' && s.n === 'mask'),
     '密室收场：那张脱落的铁面具在画面里（否则「面具脱落」只剩台词）', null);
  ok(stages.yooutro.steps.some(s => s.t === 'prop' && s.n === 'snakecarcass'),
     '百药园收场：蟒尸用手绘道具（snake 精灵放大十倍是一块绿斑）', null);
  const xoSpr = stages.xsoutro.actors.map(a => a.spr);
  ok(['hanli', 'lihuayuan', 'yukun', 'songmeng', 'wuxuan'].every(x => xoSpr.includes(x)),
     '禁地口收场：李化元与绿波洞三师兄都在（收徒在这里发生）', xoSpr);
  const xoShow = stages.xsoutro.steps.filter(s => s.t === 'actor' && s.show).map(s => s.who);
  ok(['lihua', 'yukun', 'songmeng', 'wuxuan'].every(x => xoShow.includes(x)),
     '李化元与三位师兄依次露面', xoShow);
}

console.log('\n== 3. qixuan 主画布演出 ==');
await page.evaluate(() => {
  const F = window.__FR;
  F.clearProgress();
  F.storyStageForce(true);
  F.enterMap('qixuan');   // 真进图才有主角落点；force 让自动化也走新层
});
await page.waitForFunction(() => {
  const s = window.__FR.storyStage();
  const t = document.getElementById('dialogText');
  return s && s.active && t && t.textContent.trim().length > 1;
}, null, { timeout: 10000 });
const Q0 = await page.evaluate(() => ({
  s: window.__FR.storyStage(),
  dialog: document.getElementById('dialogSpeaker').textContent + '|' + document.getElementById('dialogText').textContent,
  want: window.MAP_STORIES.qixuan[0].join('|'),
  canvas: (() => { const c = document.getElementById('storyStage'); return !!c && getComputedStyle(c).display !== 'none'; })(),
  backdrop: !!document.getElementById('storyStageBackdrop')
}));
ok(Q0.s && Q0.s.active && Q0.s.mapId === 'qixuan' && Q0.s.gameState === 'dialog', '首拍挂主画布层，世界进 dialog 冻结', Q0.s);
ok(Q0.s.zones >= 9 && Q0.s.blockers >= 5, '地形区真挂上（石墙 / 山门 / 石阶 / 药庐）', Q0.s);
ok(Q0.dialog === Q0.want, '对白逐字等于 MAP_STORIES.qixuan[0]', { got: Q0.dialog, want: Q0.want });
ok(Q0.canvas && Q0.backdrop, '独立画布可见，且对话遮罩已撤成透明让地形透出', { canvas: Q0.canvas, backdrop: Q0.backdrop });
await page.screenshot({ path: join(here, 'shots', 'story-stage-dialog.png') });

const Q1 = await page.evaluate(async () => {
  const F = window.__FR;
  F.advanceDialog(); await new Promise(r => setTimeout(r, 0));
  const before = F.storyStage();
  await window.__ssRun('say', 120);
  return { before, after: F.storyStage() };
});
ok(Q1.before && Q1.before.kind === 'walk' && Q1.after.hero.x < -40,
   '韩立按分镜从村口往山门走（不是原地念对白）', { before: Q1.before, after: Q1.after });

const Q2 = await page.evaluate(async () => {
  const F = window.__FR;
  const trace = [];
  for (let i = 0; i < 320; i++) {
    const s = F.storyStage();
    if (i % 20 === 0) trace.push({ i, kind: s.kind, step: s.step, t: s.stepT, x: s.hero && s.hero.x, z: s.zhangtie });
    if (!s || !s.active || s.hero.x >= 795) break;
    if (s.kind === 'say') { F.advanceDialog(); await new Promise(r => setTimeout(r, 0)); }
    else { F.storyStageTick(0.05); await new Promise(r => setTimeout(r, 0)); }
  }
  return { s: F.storyStage(), stairSpeed: window.StoryStage.speedAtRel(830, 0), trace };
});
ok(Q2.s.hero.x >= 795 && Q2.s.hero.x <= 860, '穿过山门门洞到石阶（没被两侧崖壁卡住）', Q2.trace);
ok(Q2.stairSpeed > 0.6 && Q2.stairSpeed < 0.75, '石阶 + 晨雾确实减速', Q2.stairSpeed);
await page.screenshot({ path: join(here, 'shots', 'story-stage-390.png') });

const Q3 = await page.evaluate(() => {
  const F = window.__FR;
  F.storyStageSkip();
  return { s: F.storyStage(), state: F.G.state, dialog: getComputedStyle(document.getElementById('dialog')).display };
});
ok(Q3.s && !Q3.s.active && Q3.state !== 'dialog' && Q3.dialog === 'none', '跳过即收层、复原主角与镜头', Q3);

console.log('\n== 4. houshan 地形速度 ==');
const H0 = await page.evaluate(() => {
  window.__FR.storyStageStart('houshan');
  return {
    s: window.__FR.storyStage(),
    stream: window.StoryStage.speedAtRel(170, 60),
    herb: window.StoryStage.speedAtRel(-100, 36),
    wall: window.StoryStage.blockedAt('houshan', 200, -120)
  };
});
ok(H0.s && H0.s.active && H0.s.mapId === 'houshan' && H0.s.zones >= 7, '后山段落点与原著药庐 / 北麓区一致', H0.s);
ok(H0.stream > 1 && H0.herb < 1, '山涧加速、药畦减速（是真的速度区，不是装饰）', { stream: H0.stream, herb: H0.herb });
ok(H0.wall === true, '山径石壁真挡路', H0.wall);
const H1 = await page.evaluate(() => { window.__FR.storyStageSkip(); return window.__FR.storyStage(); });
ok(H1 && !H1.active, '后山层也能干净收掉', H1);

console.log('\n== 4b. 野狼帮之围 / 血色禁地两段实机 ==');
const Y0 = await page.evaluate(async () => {
  window.__FR.storyStageStart('yelang');
  await new Promise(r => setTimeout(r, 30));   // weather 首拍经 setTimeout 才进 say
  const s = window.__FR.storyStage();
  return { s, first: document.getElementById('dialogText').textContent,
           want: window.MAP_STORIES.yelang[0][1],
           gate: window.StoryStage.blockedAt('yelang', -110, -100),
           gap: window.StoryStage.blockedAt('yelang', -110, 0) };
});
ok(Y0.s && Y0.s.active && Y0.s.mapId === 'yelang' && Y0.s.zones >= 7,
   '野狼帮之围段落点挂上，台词取 MAP_STORIES.yelang[0]', { s: Y0.s, first: Y0.first });
ok(Y0.first === Y0.want, '开场白逐字同源', { got: Y0.first, want: Y0.want });
ok(Y0.gate === true && Y0.gap === false, '山门左墙真挡、门洞留通道', { gate: Y0.gate, gap: Y0.gap });
const Y1 = await page.evaluate(async () => { await window.__ssRun('fade', 200); return window.__FR.storyStage(); });
ok(Y1 && Y1.step >= 20, '野狼帮之围能一路演到收场（群众演员逐拍现身不卡住）', Y1 && { step: Y1.step, total: Y1.total });
await page.evaluate(() => window.__FR.storyStageSkip());

const X0 = await page.evaluate(async () => {
  window.__FR.storyStageStart('xuesestory');
  await new Promise(r => setTimeout(r, 30));   // weather 首拍经 setTimeout 才进 say
  const s = window.__FR.storyStage();
  return { s, first: document.getElementById('dialogText').textContent,
           want: window.MAP_STORIES.xuesestory[0][1],
           pillar: window.StoryStage.blockedAt('xuesestory', 70, -20),
           herb: window.StoryStage.speedAtRel(90, 50) };
});
ok(X0.s && X0.s.active && X0.s.mapId === 'xuesestory' && X0.s.zones >= 7,
   '血色禁地段落点挂上，台词取 MAP_STORIES.xuesestory[0]', { s: X0.s, first: X0.first });
ok(X0.first === X0.want, '开场白逐字同源', { got: X0.first, want: X0.want });
ok(X0.pillar === true && X0.herb < 1, '断柱真挡、灵药凹地减速', { pillar: X0.pillar, herb: X0.herb });
const X1 = await page.evaluate(async () => { await window.__ssRun('fade', 300); return window.__FR.storyStage(); });
ok(X1 && X1.step >= 30, '血色禁地能一路演到收场（六人依次上场不卡住）', X1 && { step: X1.step, total: X1.total });
await page.evaluate(() => window.__FR.storyStageSkip());

console.log('\n== 4c. 墨府密谋实机 ==');
const M0 = await page.evaluate(async () => {
  window.__FR.storyStageStart('mishi');
  await new Promise(r => setTimeout(r, 30));   // weather 首拍经 setTimeout 才进 say
  const s = window.__FR.storyStage();
  return { s, first: document.getElementById('dialogText').textContent,
           want: window.MAP_STORIES.mishi[0][1],
           door: window.StoryStage.blockedAt('mishi', 230, -30),
           stair: window.StoryStage.speedAtRel(140, 70),
           ghost: (window.StoryStage.stages().mishi.actors.find(a => a.id === 'yuzitong') || {}).ghost };
});
ok(M0.s && M0.s.active && M0.s.mapId === 'mishi' && M0.s.zones >= 6,
   '墨府密谋段落点挂上，台词取 MAP_STORIES.mishi[0]', { s: M0.s, first: M0.first });
ok(M0.first === M0.want, '开场白逐字同源', { got: M0.first, want: M0.want });
ok(M0.door === true && M0.stair < 1, '封闭石门真挡、门内石阶减速', { door: M0.door, stair: M0.stair });
ok(M0.ghost === true, '余子童元神带 ghost 标记（半透明幽影）', M0.ghost);
const M1 = await page.evaluate(async () => { await window.__ssRun('fade', 400); return window.__FR.storyStage(); });
ok(M1 && M1.step >= 34, '墨府密谋能一路演到收场（摊牌→吞丸→一年后铁奴）', M1 && { step: M1.step, total: M1.total });
await page.evaluate(() => window.__FR.storyStageSkip());

console.log('\n== 5. 洞府回顾改走战斗地图剧情层 ==');
const seenOf = () => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('fanren_save_v1') || '{}').seen || []));
const SEEN0 = await seenOf();
await page.evaluate(() => {
  const F = window.__FR;
  F.storyStageForce(true);
  F.cave('qixuan');
  F.caveTab('story');
  document.querySelector('#caveBody button[data-story="qixuan"]').click();
});
await page.waitForFunction(() => {
  const s = window.__FR.storyStage();
  const sp = document.getElementById('dialogSpeaker');
  const tx = document.getElementById('dialogText');
  const want = window.MAP_STORIES.qixuan[0];
  return s && s.active && s.replay === true && sp && tx &&
    sp.textContent === want[0] && tx.textContent === want[1];
}, null, { timeout: 10000 });
const R0 = await page.evaluate(() => {
  const F = window.__FR;
  const s = F.storyStage();
  const btn = document.getElementById('storyStageSkipBtn');
  const r = btn.getBoundingClientRect();
  const tb = document.getElementById('topbar').getBoundingClientRect();
  return {
    s, cs: window.Cutscene.active(), csHost: document.getElementById('csHost').style.display,
    cave: document.getElementById('cave').style.display, mapId: F.G.mapId,
    skip: { text: btn.textContent, display: getComputedStyle(btn).display,
            y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
            topbarBottom: Math.round(tb.bottom) },
    linesSame: (document.getElementById('dialogSpeaker').textContent + '|' + document.getElementById('dialogText').textContent)
      === window.MAP_STORIES.qixuan[0].join('|'),
    hud: ['topbar', 'quickbar', 'parryBtn', 'chatBtn', 'skillrow', 'banner', 'fsHint', 'ver'].reduce((o, id) => {
      o[id] = +getComputedStyle(document.getElementById(id)).opacity; return o;
    }, {})
  };
});
ok(R0.s && R0.s.active && R0.s.replay === true && R0.s.mapId === 'qixuan' && R0.s.gameState === 'dialog',
   '点「回看」进的是主画布层（replay 标记），不是 dialog 插画', R0.s);
ok(R0.cs === false && R0.csHost === 'none' && R0.cave === 'none' && R0.mapId === 'qixuan',
   '旧插画层没建，洞府收起，背景换成目标图', { cs: R0.cs, host: R0.csHost, cave: R0.cave, map: R0.mapId });
ok(R0.linesSame, '回放台词仍逐字来自 MAP_STORIES.qixuan', R0.linesSame);
ok(R0.skip.display === 'block' && /跳过/.test(R0.skip.text) && R0.skip.y >= R0.skip.topbarBottom + 4
   && R0.skip.w >= 44 && R0.skip.h >= 20,
   '跳过按钮可见、够点、且不压顶栏素签', R0.skip);
ok(Object.values(R0.hud).every(v => v === 0), '剧情中战斗 HUD 全隐，只留跳过', R0.hud);
ok(await seenOf() === SEEN0, '回放不写 save.seen，账本不变', null);
await page.screenshot({ path: join(here, 'shots', 'story-stage-replay.png') });

await page.click('#storyStageSkipBtn');
await page.waitForTimeout(120);
const R1 = await page.evaluate(() => ({
  s: window.__FR.storyStage(), cs: window.Cutscene.active(), state: window.__FR.G.state,
  cave: document.getElementById('cave').style.display,
  skip: getComputedStyle(document.getElementById('storyStageSkipBtn')).display,
  hud: ['topbar', 'quickbar', 'parryBtn', 'chatBtn', 'skillrow', 'banner', 'ver'].reduce((o, id) => {
    o[id] = +getComputedStyle(document.getElementById(id)).opacity; return o;
  }, {})
}));
ok(!R1.s.active && R1.cs === false && R1.state === 'cave' && R1.cave === 'flex' && R1.skip === 'none',
   '点跳过只收层并回洞府，不进战斗、不留残影', R1);
ok(Object.values(R1.hud).every(v => v === 1), '收层后战斗 HUD 原样恢复', R1.hud);
ok(await seenOf() === SEEN0, '跳过后账本仍不变', null);

const R2 = await page.evaluate(() => {
  document.getElementById('caveStory').click();
  const s = window.__FR.storyStage();
  return { s, cs: window.Cutscene.active() };
});
ok(R2.s && R2.s.active && R2.s.replay === true && R2.cs === false,
   '「重温此段」同样走主画布剧情层', R2.s);
await page.click('#storyStageSkipBtn');
await page.waitForTimeout(120);

const R3 = await page.evaluate(() => {
  const F = window.__FR;
  F.cave('qixuan'); F.caveTab('story');
  document.querySelector('#caveBody button[data-story="houshan"]').click();
  return { s: F.storyStage(), cs: window.Cutscene.active(), mapId: F.G.mapId };
});
ok(R3.s && R3.s.active && R3.s.mapId === 'houshan' && R3.s.replay === true
   && R3.mapId === 'houshan' && R3.cs === false,
   '后山回看也用后山背景演后山剧情，不叠在上一张图上', R3);
await page.click('#storyStageSkipBtn');
await page.waitForTimeout(120);

// 血色试炼剧目 id（xuesestory）与地图 id（xuese）不同名：回看要铺禁地背景、仍不写 seen。
const R4 = await page.evaluate(() => {
  const F = window.__FR;
  F.cave('xuese'); F.caveTab('story');
  const btn = document.querySelector('#caveBody button[data-story="xuesestory"]');
  if (btn) btn.click();
  return { s: F.storyStage(), cs: window.Cutscene.active(), mapId: F.G.mapId,
           names: Array.from(document.querySelectorAll('#caveBody .cs-nm')).map(x => x.textContent) };
});
ok(R4.s && R4.s.active && R4.s.replay === true && R4.s.mapId === 'xuesestory'
   && R4.mapId === 'xuese' && R4.cs === false,
   '血色试炼回看铺禁地背景（剧目 id 与地图 id 分离），不弹旧插画层', R4);
ok(R4.names.indexOf('血色禁地·中心区') >= 0, '回顾列表用中文剧目名，不裸显 xuesestory', R4.names);
await page.click('#storyStageSkipBtn');
await page.waitForTimeout(120);
ok(await seenOf() === SEEN0, '新增剧目回看仍不写账本', null);

// 回顾列表已改成读 StoryStage 的分镜（不再是旧 Cutscene 登记表）：
// ①列表里每一个「回看」都必须真有分镜（混进没铺台的空 id 会静默点不动）；
// ②点一段带收场的剧目，正剧自然演完后要自己接上收场，收完回洞府 —— 只演半场戏是回归。
const RP = await page.evaluate(async () => {
  const F = window.__FR, S = window.StoryStage;
  F.cave('qixuan'); F.caveTab('story');
  const btns = [...document.querySelectorAll('#caveBody button[data-story]')];
  const ids = btns.map(b => b.getAttribute('data-story'));
  const dead = btns.filter(b => !S.canPlay(b.getAttribute('data-story')))
    .map(b => b.getAttribute('data-story'));
  // 变体段（破境另一版 / 收场 / 成败分支）不该单独出一条：回顾恒播「已成」的正剧
  const badIds = ids.filter(id => /_(lock|out|ready|ask|fail|dead|lv)$/.test(id)).slice(0, 6);
  const segs = [];
  const before = F.G.mapId;
  document.querySelector('#caveBody button[data-story="mkuang"]').click();
  const t0 = Date.now();
  while (Date.now() - t0 < 70000) {
    const s = F.storyStage();
    if (!s.active) break;
    if (segs[segs.length - 1] !== s.mapId) segs.push(s.mapId);
    if (s.kind === 'say') F.advanceDialog();
    await new Promise(r => setTimeout(r, 50));
  }
  return { total: btns.length, dead: dead.slice(0, 6), deadN: dead.length, segs: segs,
           badIds: badIds,
           active: F.storyStage().active, state: F.G.state, before: before,
           cave: document.getElementById('cave') ? document.getElementById('cave').style.display : '',
           mapId: F.G.mapId };
});
ok(RP.total === 157 && RP.deadN === 0,
   '回顾列表里每一段都真有分镜（没有点不动的死条目）', { total: RP.total, dead: RP.dead });
ok(RP.badIds.length === 0,
   '回顾列表不混入破境另一版/收场/成败分支（每段只出一条正剧）', RP.badIds);
ok(RP.segs.join(',') === 'mkuang,mkuang_out' && !RP.active && RP.state === 'cave'
   && RP.cave === 'flex' && RP.mapId === RP.before,
   '回看一段带收场的剧目：正剧自然演完自动接收场，演完回洞府、地图复原', RP);

// 太南小会：独霸山庄回述 duba（ch126 补述）→ 谷外 wagang → 谷内 tainan 的三段链式。
// market 分支不走 showLines 通道，只有真进图才验得到「先放回述、再演怪坡、再演广场、
// 中间不弹商店」这条路径。
console.log('\n== 4d. 太南谷入谷链式（回述 duba → 谷外 wagang → 谷内 tainan）==');
const W0 = await page.evaluate(async () => {
  const F = window.__FR;
  F.clearProgress(); F.unlockAll();
  F.storyStageForce(true);
  F.enterMap('tainan');
  await new Promise(r => setTimeout(r, 160));
  return {
    s: F.storyStage(), map: F.G.mapId, state: F.G.state,
    shop: document.getElementById('shop').style.display
  };
});
ok(W0.s && W0.s.active && W0.s.mapId === 'duba',
   '进太南小会先演独霸山庄回述（duba），不直接跳买入面板', W0.s);
ok(W0.shop !== 'flex' && W0.state === 'dialog',
   '剧情层占画面时不弹商店（G.state 冻结在 dialog）', { shop: W0.shop, state: W0.state });

const W1 = await page.evaluate(async () => {
  const F = window.__FR;
  for (let i = 0; i < 900; i++) {
    const s = F.storyStage();
    if (!s || !s.active || s.mapId === 'tainan') break;
    if (s.kind === 'say') F.advanceDialog();
    else F.storyStageTick(0.05);
    await new Promise(r => setTimeout(r, 0));
  }
  await new Promise(r => setTimeout(r, 60));
  // tainan 第一拍是 weather、第二拍是 fade，要再拨到第一句 say 才读得到台词
  for (let i = 0; i < 80; i++) {
    const s = F.storyStage();
    if (!s || !s.active || s.kind === 'say') break;
    F.storyStageTick(0.05);
    await new Promise(r => setTimeout(r, 0));
  }
  return {
    s: F.storyStage(),
    first: document.getElementById('dialogText').textContent,
    want: window.MAP_STORIES.tainan[0][1]
  };
});
ok(W1.s && W1.s.active && W1.s.mapId === 'tainan',
   '回述与怪坡都收场后链式接上 tainan（三段一气呵成，中间不跳回战斗）', W1.s);
ok(W1.first === W1.want, '谷内开场白逐字同源 MAP_STORIES.tainan[0]', { got: W1.first, want: W1.want });
await page.evaluate(() => window.__FR.storyStageSkip());
await page.waitForTimeout(120);

// 嘉元城：码头 jiayuan → 墨府 mofu → 潇湘院 xiaoxiang 的链式。story 分支同样不走 showLines 通道，
// 只有真进图才验得到「先在码头收服孙二狗、再进墨府谈条件、最后去潇湘院毒杀沈重山，中间不跳回战斗」这条路径。
console.log('\n== 4e. 嘉元城三场链式（码头 jiayuan → 墨府 mofu → 潇湘院 xiaoxiang）==');
const J0 = await page.evaluate(async () => {
  const F = window.__FR;
  F.clearProgress(); F.unlockAll();
  F.storyStageForce(true);
  F.enterMap('jiayuan');
  await new Promise(r => setTimeout(r, 160));
  return {
    s: F.storyStage(), map: F.G.mapId, state: F.G.state,
    got: document.getElementById('dialogText').textContent,
    want: window.MAP_STORIES.jiayuan[0][1]
  };
});
ok(J0.s && J0.s.active && J0.s.mapId === 'jiayuan',
   '进嘉元城先演码头那一场（jiayuan），不直接跳墨府', J0.s);
ok(J0.got === J0.want, '码头开场白逐字同源 MAP_STORIES.jiayuan[0]', { got: J0.got, want: J0.want });

const J1 = await page.evaluate(async () => {
  const F = window.__FR;
  for (let i = 0; i < 1600; i++) {
    const s = F.storyStage();
    if (!s || !s.active || s.mapId === 'mofu') break;
    if (s.kind === 'say') F.advanceDialog();
    else F.storyStageTick(0.05);
    await new Promise(r => setTimeout(r, 0));
  }
  await new Promise(r => setTimeout(r, 60));
  // mofu 第一拍是 weather，要再拨到第一句 say 才读得到台词
  for (let i = 0; i < 80; i++) {
    const s = F.storyStage();
    if (!s || !s.active || s.kind === 'say') break;
    F.storyStageTick(0.05);
    await new Promise(r => setTimeout(r, 0));
  }
  return {
    s: F.storyStage(),
    got: document.getElementById('dialogText').textContent,
    want: window.MAP_STORIES.mofu[0][1]
  };
});
ok(J1.s && J1.s.active && J1.s.mapId === 'mofu',
   '码头收场后链式接上墨府（同一次进城的第二场，中间不跳回战斗）', J1.s);
ok(J1.got === J1.want, '墨府开场白逐字同源 MAP_STORIES.mofu[0]', { got: J1.got, want: J1.want });

// 第三场：墨府散场后必须接着演潇湘院。这一截最容易漏 —— 只改 game.js 的链式不做断言的话，
// 墨府演完直接进战斗，孙二狗从脚夫变帮主就没人讲了。
const J1b = await page.evaluate(async () => {
  const F = window.__FR;
  for (let i = 0; i < 2400; i++) {
    const s = F.storyStage();
    if (!s || !s.active || s.mapId === 'xiaoxiang') break;
    if (s.kind === 'say') F.advanceDialog();
    else F.storyStageTick(0.05);
    await new Promise(r => setTimeout(r, 0));
  }
  await new Promise(r => setTimeout(r, 60));
  for (let i = 0; i < 80; i++) {
    const s = F.storyStage();
    if (!s || !s.active || s.kind === 'say') break;
    F.storyStageTick(0.05);
    await new Promise(r => setTimeout(r, 0));
  }
  return {
    s: F.storyStage(),
    got: document.getElementById('dialogText').textContent,
    want: window.MAP_STORIES.xiaoxiang[0][1]
  };
});
ok(J1b.s && J1b.s.active && J1b.s.mapId === 'xiaoxiang',
   '墨府收场后链式接上潇湘院（第三场，毒杀沈重山那一夜的前半）', J1b.s);
ok(J1b.got === J1b.want, '潇湘院开场白逐字同源 MAP_STORIES.xiaoxiang[0]', { got: J1b.got, want: J1b.want });

await page.evaluate(() => window.__FR.storyStageSkip());
await page.waitForTimeout(180);
const J2 = await page.evaluate(() => {
  const s = window.__FR.storyStage();
  return { active: !!(s && s.active), state: window.__FR.G.state };
});
ok(!J2.active, '跳过之后剧情层收干净，不留残影', J2);

// 筑基收场的两条接线路：光有 STAGES 不够 —— 走不到段上，玩家看到的还是纯文字。
// 1) 玩家在 _ask 里选「就此进阶」→ zhujiCommitBreak → breakSceneThen → 成功/失败两条都要起情节层；
// 2) startOutro 的 stage 分支不能无条件 finishMap —— 那等于替玩家答了「要不要破境」。
{
  const gsrc = fs.readFileSync(join(root, 'js', 'game.js'), 'utf8');
  ok(/StoryStage\.start\(outKey, outLines/.test(gsrc),
     '「就此进阶」成功那条主路径也走剧情层（原先直接 showLines，玩家看不到分镜）', null);
  ok(/outKey = ok \? 'zhuji_out' : 'zhuji_out_fail'/.test(gsrc),
     '破境成败两条各自对应一个段（成 zhuji_out / 败 zhuji_out_fail）', null);
  ok(/const afterStage = askBreak[\s\S]{0,200}zhujiAskBreak\(m\)/.test(gsrc),
     '剧情层收场后按分支走：抉择那条要弹 zhujiAskBreak，不能 finishMap 替玩家决定', null);
  ok(!/StoryStage\.start\(key, lines, \(\) => \{ storyMarkSeen\(outroKey\); finishMap\(m\); \}\);/.test(gsrc),
     '旧的无条件 finishMap 收场已经拆掉（只剩一条真走不通的路径）', null);
}


ok(errs.length === 0, '全程零报错', errs.slice(0, 4));
await b.close(); server.close();
console.log(`\n通过 ${pass}  失败 ${fail}`);
process.exit(fail ? 1 : 0);

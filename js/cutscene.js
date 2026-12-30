/* 凡人·长生劫 —— 剧情动画（独立过场层）
 *
 * 来源：preview/cutscene-qixuan.html 原型（9 拍 / 28.4s），演出与程序化场景原样搬入。
 *   - 已接入：qixuan 七玄门·山门（第一张）、houshan 七玄门·后山（第二张）；
 *     CUTSCENES 是分镜表，新增一张图只需加一段 shots + 一段 MAP_STORIES 台词。
 *   - Shadow DOM 挂载，CSS / id / class 与主游戏完全隔离，零冲突。
 *   - 台词不写死：play(lines, onEnd, 'map:<id>') 按 li 索引从 MAP_STORIES.<id> 逐字取用，严格同源；
 *     剧场回看用 'replay:<id>'，只播不记账。
 *   - 人物读 window.Sprites：startMap() 已调 applyHeroSprite()，Sprites.hanli 就是当前护甲，
 *     过场与随后的战斗读同一张图，衣着天然一致。
 *   - 只读 window.SKIN_INK，不改写：双皮跟主游戏走，无副作用。
 *   - 自动化回归（navigator.webdriver）走原对白通道，不影响既有闸门；
 *     新守门脚本置 force=true 即可完整验收动画链路。
 */
(function () {
  'use strict';

  var CSS = "  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }\n  html, .csBody { margin: 0; min-height: 100%; background: #0d0f12; }\n  .csBody {\n    font-family: \"KaiTi\", \"STKaiti\", \"Kaiti SC\", \"Source Han Serif SC\", \"Noto Serif SC\", serif;\n    color: #f2e8d5; -webkit-user-select: none; user-select: none;\n  }\n  button { font-family: inherit; cursor: pointer; }\n\n  .csBody {\n    --gold: #c9a24a; --gold-soft: rgba(201,162,74,.30);\n    --panel: #191d25; --panel2: #222834; --line: rgba(201,162,74,.22);\n    --t1: #f2e8d5; --t2: #cfc6b2; --t3: #9a927f;\n    --ok: #6fe08a; --warn: #ffb060;\n  }\n  header {\n    display: flex; flex-wrap: wrap; align-items: center; gap: 10px;\n    padding: 12px 18px; border-bottom: 1px solid var(--line); background: #12151b;\n  }\n  header h1 { margin: 0; font-size: 16px; font-weight: normal; letter-spacing: 1px; color: #e8d4a8; }\n  header .tag { font-size: 11px; color: #0d0f12; background: var(--gold); border-radius: 4px; padding: 2px 7px; letter-spacing: .5px; }\n  header .spacer { flex: 1; }\n  .seg { display: inline-flex; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }\n  .seg button {\n    border: 0; background: transparent; color: var(--t3); font-size: 12px;\n    padding: 6px 11px; letter-spacing: .5px;\n  }\n  .seg button + button { border-left: 1px solid var(--line); }\n  .seg button.on { background: var(--gold); color: #201804; }\n\n  main { display: flex; gap: 22px; padding: 20px; align-items: flex-start; justify-content: center; flex-wrap: wrap; }\n  #stageWrap { width: 480px; height: 864px; position: relative; flex: 0 0 auto; }\n  #stage {\n    position: absolute; left: 0; top: 0; width: 480px; height: 864px;\n    transform-origin: top left; overflow: hidden; background: #11141a;\n    border: 1px solid var(--line); box-shadow: 0 18px 60px rgba(0,0,0,.6);\n  }\n  #scene { position: absolute; left: 0; top: 0; width: 480px; height: 864px; transform-origin: 50% 42%; will-change: transform; }\n  #grain { position: absolute; inset: 0; pointer-events: none; opacity: .16; mix-blend-mode: overlay; }\n  #vignette { position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 130px 40px rgba(0,0,0,.55); }\n  #dim { position: absolute; inset: 0; pointer-events: none; background: rgba(8,10,14,.0); transition: background .5s ease; }\n  #wipe {\n    position: absolute; inset: 0; pointer-events: none; opacity: 0;\n    background: #14161c; clip-path: circle(150% at 50% 44%);\n  }\n  #wipe.on { animation: inkOpen .58s cubic-bezier(.22,.7,.3,1) forwards; }\n  @keyframes inkOpen {\n    0%   { opacity: 1; clip-path: circle(150% at 50% 44%); }\n    100% { opacity: 1; clip-path: circle(0% at 50% 44%); }\n  }\n  #seal { position: absolute; right: 24px; top: 112px; width: 58px; height: 50px; border: 3px solid #a8402f;\n          color: #a8402f; font-size: 15px; line-height: 44px; text-align: center; padding: 0;\n          letter-spacing: 0; white-space: nowrap; opacity: 0; transform: rotate(-8deg) scale(1.4); transition: all .5s ease; pointer-events: none; }\n  #seal.on { opacity: .88; transform: rotate(-8deg) scale(1); }\n\n  .actor { position: absolute; bottom: 214px; width: 190px; height: 320px; opacity: 0; pointer-events: none;\n           transition: opacity .62s ease, transform .72s cubic-bezier(.2,.8,.25,1); }\n  .actor canvas { width: 100%; height: 100%; display: block; }\n  #actorL { left: -8px; transform: translateX(-46px); }\n  #actorR { right: -8px; transform: translateX(46px); }\n  .actor.in { opacity: .96; transform: translateX(0); }\n  /* ID 选择器优先级高于 .actor.in，入画归位必须再显式压一次，否则人物会一直偏移被舞台裁掉 */\n  #actorL.in, #actorR.in { transform: translateX(0); }\n\n  #chapter { position: absolute; left: 0; right: 0; top: 300px; text-align: center; opacity: 0; pointer-events: none;\n             transition: opacity .7s ease; }\n  #chapter.on { opacity: 1; }\n  #chapter .ct { font-size: 34px; letter-spacing: 9px; color: #efe4cd; text-shadow: 0 3px 18px rgba(0,0,0,.8); }\n  #chapter .cs { margin-top: 14px; font-size: 15px; letter-spacing: 4px; color: #cfc6b2; }\n  #chapter .cr { margin: 22px auto 0; width: 96px; height: 1px; background: var(--gold); }\n\n  #subBox {\n    position: absolute; left: 0; right: 0; bottom: 0; height: 236px; padding: 30px 30px 26px;\n    background: linear-gradient(to bottom, rgba(10,12,16,0), rgba(10,12,16,.88) 26%, rgba(10,12,16,.97));\n    display: flex; flex-direction: column; justify-content: flex-end;\n  }\n  #spkRow { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; min-height: 34px; }\n  #face { width: 42px; height: 49px; image-rendering: pixelated; display: none; border: 1px solid var(--line); background: rgba(0,0,0,.25); }\n  #spk { font-size: 18px; color: #e0b24a; letter-spacing: 2px; }\n  #txt { font-size: 19px; line-height: 1.85; color: #f2e8d5; min-height: 105px; letter-spacing: .5px; }\n  #subBox.narration #spkRow { display: none; }\n  #subBox.narration #txt { color: #d8cfba; font-size: 18px; border-left: 2px solid var(--gold-soft); padding-left: 14px; }\n  #hint { text-align: right; font-size: 12px; color: #8f8878; margin-top: 10px; letter-spacing: 1px; }\n\n  #progress { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: rgba(255,255,255,.08); }\n  #progress i { display: block; height: 100%; width: 0; background: var(--gold); }\n  #shotNo { position: absolute; left: 18px; top: 16px; font-size: 12px; letter-spacing: 2px; color: rgba(242,232,213,.55); }\n\n  #battleMock { position: absolute; inset: 0; display: none; background: #22301f; }\n  #battleMock.on { display: block; }\n  #battleMock canvas { width: 100%; height: 100%; display: block; }\n  #bmNote { position: absolute; left: 26px; right: 26px; top: 92px; text-align: center; color: #f7ecd7;\n            font-size: 17px; letter-spacing: 2px; padding: 9px 6px; border-radius: 6px;\n            background: rgba(8,12,8,.62); text-shadow: 0 1px 4px #000; }\n  #bmSub { position: absolute; left: 26px; right: 26px; top: 138px; text-align: center; color: #cfc6b2;\n           font-size: 12.5px; letter-spacing: 1px; padding: 6px; background: rgba(8,12,8,.48); border-radius: 6px; }\n  #bmHud { position: absolute; left: 18px; top: 18px; font-size: 12px; color: #9fe0c0; letter-spacing: 1px;\n           background: rgba(8,12,8,.55); padding: 5px 9px; border-radius: 5px; }\n\n  .csBody[data-skin=\"paper\"] #stage { background: #efe4cd; }\n  .csBody[data-skin=\"paper\"] #vignette { box-shadow: inset 0 0 120px 30px rgba(90,74,48,.30); }\n  .csBody[data-skin=\"paper\"] #wipe { background: #efe4cd; }\n  .csBody[data-skin=\"paper\"] #subBox { background: linear-gradient(to bottom, rgba(239,228,205,0), rgba(239,228,205,.94) 26%, rgba(239,228,205,.99)); }\n  .csBody[data-skin=\"paper\"] #txt { color: #2a1c06; }\n  .csBody[data-skin=\"paper\"] #subBox.narration #txt { color: #4a3c22; border-left-color: rgba(154,116,38,.5); }\n  .csBody[data-skin=\"paper\"] #spk { color: #8a5e1c; }\n  .csBody[data-skin=\"paper\"] #hint { color: #7a6f58; }\n  .csBody[data-skin=\"paper\"] #chapter .ct { color: #2a1c06; text-shadow: none; }\n  .csBody[data-skin=\"paper\"] #chapter .cs { color: #5c5240; }\n  .csBody[data-skin=\"paper\"] #shotNo { color: rgba(42,28,6,.5); }\n\n  aside { width: 346px; flex: 0 0 346px; display: flex; flex-direction: column; gap: 12px; }\n  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 13px 14px; }\n  .card h2 { margin: 0 0 10px; font-size: 13px; font-weight: normal; letter-spacing: 1px; color: #e8d4a8; }\n  .row { display: flex; gap: 7px; flex-wrap: wrap; }\n  .btn { flex: 1; min-width: 66px; padding: 9px 6px; border: 1px solid var(--line); border-radius: 8px;\n         background: var(--panel2); color: var(--t2); font-size: 12px; letter-spacing: .5px; }\n  .btn:hover { border-color: var(--gold); color: #fff; }\n  .btn.primary { background: var(--gold); color: #201804; border-color: var(--gold); }\n  .btn.primary:hover { color: #201804; filter: brightness(1.08); }\n  .kv { display: flex; justify-content: space-between; font-size: 12px; padding: 4px 0; color: var(--t3); }\n  .kv b { font-weight: normal; color: var(--t2); font-family: ui-monospace, Menlo, Consolas, monospace; }\n  .kv b.g { color: var(--ok); } .kv b.w { color: var(--warn); }\n  .shots { display: flex; flex-direction: column; gap: 3px; max-height: 210px; overflow-y: auto; }\n  .shots div { display: flex; gap: 8px; align-items: baseline; font-size: 11.5px; color: var(--t3);\n               padding: 5px 7px; border-radius: 6px; cursor: pointer; line-height: 1.4; }\n  .shots div:hover { background: rgba(201,162,74,.10); color: var(--t2); }\n  .shots div.on { background: rgba(201,162,74,.20); color: #f2e8d5; }\n  .shots div span { color: var(--gold); font-family: ui-monospace, Menlo, Consolas, monospace; flex: 0 0 34px; }\n  pre { margin: 0; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11px; line-height: 1.55;\n        color: #9fb0a6; white-space: pre-wrap; word-break: break-all; max-height: 150px; overflow-y: auto; }\n  .note { font-size: 11.5px; line-height: 1.75; color: var(--t3); }\n  .note em { color: var(--gold); font-style: normal; }\n  @media (max-width: 900px) {\n    main { gap: 14px; padding: 12px; }\n    aside { width: 100%; flex: 1 1 100%; max-width: 480px; }\n  }\n/* ---- 主游戏内嵌态：全屏铺满、隐藏测试面板 ---- */\n.csBody { position: fixed; inset: 0; width: 100%; height: 100%; overflow: hidden;\n          display: flex; align-items: center; justify-content: center; background: #0d0f12; }\n.csBody header, .csBody aside { display: none !important; }\n.csBody main { padding: 0; margin: 0; gap: 0; width: 100%; height: 100%;\n               align-items: center; justify-content: center; }\n#csSkipBtn { position: absolute; right: 18px; top: 18px; z-index: 30;\n             background: rgba(8,11,15,.74); color: #e9dfc8;\n             border: 1px solid rgba(201,162,74,.55); border-radius: 6px;\n             padding: 7px 14px; font-size: 13px; letter-spacing: 1px; font-family: inherit; }\n.csBody[data-skin=\"paper\"] #csSkipBtn { background: rgba(239,228,205,.86); color: #2a2418; border-color: rgba(154,116,38,.6); }\n";
  var BODY = "\n<header>\n  <h1>剧情动画原型 · 七玄门·山门</h1>\n  <span class=\"tag\">本地测试页 · 不上线</span>\n  <span class=\"spacer\"></span>\n  <div class=\"seg\" id=\"segMode\"><button data-v=\"solo\" class=\"on\">单机</button><button data-v=\"coop\">联机</button></div>\n  <div class=\"seg\" id=\"segSkin\"><button data-v=\"ink\" class=\"on\">水墨·夜</button><button data-v=\"paper\">诡谷·纸</button></div>\n  <div class=\"seg\" id=\"segRate\"><button data-v=\"1\" class=\"on\">1×</button><button data-v=\"1.5\">1.5×</button><button data-v=\"2\">2×</button></div>\n  <div class=\"seg\" id=\"segSfx\"><button data-v=\"on\" class=\"on\">音效</button><button data-v=\"off\">静音</button></div>\n</header>\n\n<main>\n  <div id=\"stageWrap\">\n    <div id=\"stage\">\n      <canvas id=\"scene\" width=\"480\" height=\"864\"></canvas>\n      <canvas id=\"grain\" width=\"480\" height=\"864\"></canvas>\n      <div id=\"vignette\"></div>\n      <div id=\"dim\"></div>\n      <div id=\"wipe\"></div>\n      <div id=\"seal\">七玄</div>\n      <div class=\"actor\" id=\"actorL\"><canvas width=\"190\" height=\"320\"></canvas></div>\n      <div class=\"actor\" id=\"actorR\"><canvas width=\"190\" height=\"320\"></canvas></div>\n      <div id=\"chapter\"><div class=\"ct\">卷一 · 七玄门</div><div class=\"cs\">越国 · 镜州 彩霞山</div><div class=\"cr\"></div></div>\n      <div id=\"subBox\">\n        <div id=\"spkRow\"><canvas id=\"face\" width=\"12\" height=\"14\"></canvas><span id=\"spk\"></span></div>\n        <div id=\"txt\"></div>\n        <div id=\"hint\">点击画面推进一拍 ▸</div>\n      </div>\n      <div id=\"shotNo\"></div>\n      <div id=\"progress\"><i></i></div>\n      <button id=\"csSkipBtn\" type=\"button\">跳过 ▸▸</button>\n      <div id=\"battleMock\">\n        <canvas width=\"480\" height=\"864\"></canvas>\n        <div id=\"bmHud\">共斗中 · 房主</div>\n        <div id=\"bmNote\">已跳过全部剧情对白，直接开打</div>\n        <div id=\"bmSub\">qixuan 为剧情图：此处以战斗画面示意「不建过场层」</div>\n      </div>\n    </div>\n  </div>\n\n  <aside>\n    <div class=\"card\">\n      <h2>播放控制（剧场模式 · 可随时重看）</h2>\n      <div class=\"row\" style=\"margin-bottom:7px\">\n        <button class=\"btn primary\" id=\"bPlay\">▶ 播放</button>\n        <button class=\"btn\" id=\"bNext\">下一拍</button>\n        <button class=\"btn\" id=\"bSkip\">跳过全片</button>\n        <button class=\"btn\" id=\"bReplay\">↺ 重播</button>\n      </div>\n      <div class=\"row\">\n        <button class=\"btn\" id=\"bCoop\">模拟联机进图</button>\n      </div>\n    </div>\n\n    <div class=\"card\">\n      <h2>运行状态</h2>\n      <div class=\"kv\"><span>时间轴</span><b id=\"sTime\">0.0 / 28.4s</b></div>\n      <div class=\"kv\"><span>当前拍</span><b id=\"sShot\">—</b></div>\n      <div class=\"kv\"><span>帧率</span><b id=\"sFps\">—</b></div>\n      <div class=\"kv\"><span>每帧 canvas 重绘</span><b class=\"g\" id=\"sDraw\">0</b></div>\n      <div class=\"kv\"><span>save.seen（演完才写）</span><b id=\"sSeen\">未写</b></div>\n      <div class=\"kv\"><span>剧情奖励</span><b id=\"sReward\">—</b></div>\n      <div class=\"kv\"><span>回看入口</span><b id=\"sReplay\">0 段</b></div>\n    </div>\n\n    <div class=\"card\">\n      <h2>分镜时间轴（点任意拍跳转）</h2>\n      <div class=\"shots\" id=\"shotList\"></div>\n    </div>\n\n    <div class=\"card\">\n      <h2>当前拍数据 · CUTSCENES.qixuan</h2>\n      <pre id=\"shotJson\">—</pre>\n    </div>\n\n    <div class=\"card note\">\n      <h2>这一版验证什么</h2>\n      <em>独立过场层</em>：不进主循环、不复用 showLines，自带 rAF；场景烘焙一次，每帧只改 transform 与文字。<br>\n      <em>连续时间轴</em>：镜头推拉摇、人物入画、墨迹转场、逐字字幕，数据可批量铺到 171 图。<br>\n      <em>单机 / 联机分流</em>：联机不建层、不写 seen、补发奖励、留回看入口。<br>\n      <em>人物</em>：直接调用主游戏 <code>js/sprites.js</code> 的 <code>window.Sprites</code> 精灵表（韩立 / 墨大夫 / 张铁，与 <code>NPC_FACE</code> 同一套）；内置预览沙箱取不到该文件时，用同像素镜像兜底。<br>\n      <em>双皮</em>：水墨·夜 / 诡谷·纸 各一套配色；人物随游戏原生 <code>SKIN_INK</code> 切墨版 / 原色，场景按皮重烘焙。<br>\n      零新增图片素材，除精灵表外不加载主游戏任何脚本。\n    </div>\n  </aside>\n</main>\n";
  var host = document.createElement('div');
  host.id = 'csHost';
  host.style.cssText = 'position:fixed;inset:0;z-index:99999;display:none;';
  document.body.appendChild(host);
  var root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + CSS + '</style><div class="csBody" data-skin="ink">' + BODY + '</div>';
  var D = {
    createElement: function (t) { return document.createElement(t); },
    getElementById: function (id) {
      return (root.getElementById ? root.getElementById(id) : null) || root.querySelector('#' + id);
    },
    querySelector: function (s) { return root.querySelector(s); },
    addEventListener: function (t, f) { return document.addEventListener(t, f); },
    body: { dataset: { skin: 'ink' } }
  };
  Object.defineProperty(D, 'hidden', { get: function () { return document.hidden; } });
  var LINES = [], onDone = null, active = false;
  function applyLines(lines) {
    LINES = lines || [];
    SHOTS.forEach(function (sh) { sh.line = (sh.li == null || !LINES[sh.li]) ? null : LINES[sh.li]; });
  }

  'use strict';

  // ===================== 主题 =====================
  var THEME = {
    ink:   { paper:'#11141a', sky:'#242a33', far:'#39414b', mid:'#2c333c', near:'#1b2028',
             ink:'#e9dfc8', line:'#8b8d86', gold:'#c9a24a', red:'#a8402f', wood:'#20262e', light:'#d8cfba' },
    paper: { paper:'#efe4cd', sky:'#e3d8bd', far:'#c4bda6', mid:'#a9a38e', near:'#7e7a68',
             ink:'#2a2418', line:'#6d6755', gold:'#9a7426', red:'#9d3a2c', wood:'#5b5340', light:'#fff8e6' }
  };
  var skin = 'ink', C = THEME.ink;

  // ===================== 分镜时间轴 =====================
  // 数据结构即未来铺 171 图的模板：每张图一段 shots，t/dur 秒，cam 为连续镜头参数。
  // CUTSCENES.<mapId> 由 play(..., id) 选中；台词只写 li 索引，正文运行时从 MAP_STORIES.<mapId> 注入，
  // 动画模块绝不另写一句台词。新增一张图 = 往这里加一个 shots 段 + 往 MAP_STORIES 加台词。
  var CUTSCENES = {
    qixuan: {
      title: '卷一 · 七玄门', sub: '越国 · 镜州 彩霞山', seal: '七玄',
      shots: [
        { id:0, t:0,    dur:2.4, kind:'chapter', scene:'village', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-8], y:[0,0] }, label:'卷一 · 七玄门' },
        { id:1, t:2.4,  dur:3.2, scene:'village', fx:'mist',
          li: 0,
          cam:{ z:[1.05,1.16], x:[-8,-18], y:[0,-10] } },
        { id:2, t:5.6,  dur:3.4, scene:'village', actors:[['hanli','L']], fx:'ink',
          li: 1,
          cam:{ z:[1.16,1.22], x:[-18,-6], y:[-10,4] } },
        { id:3, t:9.0,  dur:3.6, scene:'gate', fx:'unroll',
          li: 2,
          cam:{ z:[1.00,1.12], x:[16,-6], y:[0,-8] } },
        { id:4, t:12.6, dur:3.0, scene:'trial', actors:[['hanli','L'],['zhangtie','R']], fx:'ink',
          li: 3,
          cam:{ z:[1.02,1.15], x:[0,0], y:[0,-6] } },
        { id:5, t:15.6, dur:2.8, scene:'gate', actors:[['hanli','L'],['zhangtie','R']], fx:'dim',
          li: 4,
          cam:{ z:[1.15,1.09], x:[0,6], y:[-6,0] } },
        { id:6, t:18.4, dur:3.0, scene:'hut', actors:[['mo','R']], fx:'seal',
          li: 5,
          cam:{ z:[1.00,1.11], x:[10,0], y:[0,-4] } },
        { id:7, t:21.4, dur:3.2, scene:'hill', actors:[['hanli','L']], fx:'dim',
          li: 6,
          cam:{ z:[1.11,1.17], x:[0,-8], y:[-4,0] } }
      ]
    },
    houshan: {
      title: '卷一 · 后山采药', sub: '彩霞山北麓 · 神手谷', seal: '採藥',
      shots: [
        { id:0, t:0,    dur:2.4, kind:'chapter', scene:'forest', fx:'unroll',
          cam:{ z:[1.00,1.06], x:[0,-10], y:[0,0] }, label:'卷一 · 后山采药' },
        { id:1, t:2.4,  dur:3.2, scene:'forest', fx:'mist',
          li: 0,
          cam:{ z:[1.06,1.17], x:[-10,-20], y:[0,-12] } },
        { id:2, t:5.6,  dur:3.4, scene:'forest', actors:[['hanli','L'],['zhangtie','R']], fx:'ink',
          li: 1,
          cam:{ z:[1.17,1.21], x:[-20,-6], y:[-12,4] } },
        { id:3, t:9.0,  dur:3.6, scene:'hut', actors:[['mo','R']], fx:'unroll',
          li: 2,
          cam:{ z:[1.00,1.13], x:[14,-4], y:[0,-8] } },
        { id:4, t:12.6, dur:3.0, scene:'hut', actors:[['mo','R']], fx:'dim',
          li: 3,
          cam:{ z:[1.13,1.08], x:[-4,6], y:[-8,0] } },
        { id:5, t:15.6, dur:2.8, scene:'fall', fx:'ink',
          li: 4,
          cam:{ z:[1.02,1.16], x:[0,0], y:[0,-10] } },
        { id:6, t:18.4, dur:3.0, scene:'herb', actors:[['hanli','L']], fx:'glow',
          li: 5,
          cam:{ z:[1.16,1.20], x:[0,-8], y:[-10,0] } },
        { id:7, t:21.4, dur:3.2, scene:'cave', fx:'seal',
          li: 6,
          cam:{ z:[1.00,1.14], x:[10,-6], y:[0,-6] } },
        { id:8, t:24.6, dur:3.8, scene:'hill', fx:'roll',
          li: 7,
          cam:{ z:[1.20,1.00], x:[-10,0], y:[0,0] } }
      ]
    },
    // 墨府密谋（后山石屋）：第29~31章摊牌与尸虫丸、第47~57章铁奴与夺舍、第64章收曲魂。
    // 只作剧目登记 / 旧插画兜底；真实玩家与洞府回顾都由 StoryStage 分流到主画布层。
    mishi: {
      title: '卷一 · 墨府密谋', sub: '后山 · 墨大夫石屋', seal: '鬼手',
      shots: [
        { id:0, t:0,     dur:2.6, kind:'chapter', scene:'cave', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-6], y:[0,0] }, label:'卷一 · 墨府密谋' },
        { id:1, t:2.6,   dur:3.2, scene:'cave', fx:'ink', li: 0,
          cam:{ z:[1.05,1.12], x:[-6,0], y:[0,-4] } },
        { id:2, t:5.8,   dur:3.0, scene:'cave', actors:[['hanli','L'],['mo','R']], fx:'dim', li: 1,
          cam:{ z:[1.12,1.16], x:[0,6], y:[-4,0] } },
        { id:3, t:8.8,   dur:2.8, scene:'cave', actors:[['hanli','L'],['mo','R']], fx:'dim', li: 2,
          cam:{ z:[1.16,1.14], x:[6,2], y:[0,0] } },
        { id:4, t:11.6,  dur:3.0, scene:'cave', actors:[['mo','R']], fx:'ink', li: 3,
          cam:{ z:[1.14,1.20], x:[2,8], y:[0,-4] } },
        { id:5, t:14.6,  dur:3.0, scene:'cave', actors:[['mo','R']], fx:'dim', li: 4,
          cam:{ z:[1.20,1.18], x:[8,4], y:[-4,0] } },
        { id:6, t:17.6,  dur:3.0, scene:'cave', actors:[['mo','R']], fx:'dim', li: 5,
          cam:{ z:[1.18,1.16], x:[4,2], y:[0,0] } },
        { id:7, t:20.6,  dur:3.0, scene:'cave', actors:[['mo','R']], fx:'ink', li: 6,
          cam:{ z:[1.16,1.22], x:[2,6], y:[0,-6] } },
        { id:8, t:23.6,  dur:3.4, scene:'cave', actors:[['hanli','L'],['mo','R']], fx:'glow', li: 7,
          cam:{ z:[1.22,1.14], x:[6,0], y:[-6,0] } },
        { id:9, t:27.0,  dur:2.6, scene:'cave', actors:[['hanli','L']], fx:'dim', li: 8,
          cam:{ z:[1.14,1.18], x:[0,-4], y:[0,0] } },
        { id:10, t:29.6, dur:3.0, scene:'cave', actors:[['hanli','L'],['mo','R']], fx:'glow', li: 9,
          cam:{ z:[1.18,1.12], x:[-4,2], y:[0,-4] } },
        { id:11, t:32.6, dur:3.2, scene:'cave', actors:[['mo','R']], fx:'dim', li: 10,
          cam:{ z:[1.12,1.20], x:[2,8], y:[-4,0] } },
        { id:12, t:35.8, dur:3.0, scene:'cave', actors:[['hanli','L']], fx:'dim', li: 11,
          cam:{ z:[1.20,1.16], x:[8,2], y:[0,0] } },
        { id:13, t:38.8, dur:3.0, scene:'cave', actors:[['mo','R']], fx:'dim', li: 12,
          cam:{ z:[1.16,1.14], x:[2,4], y:[0,-4] } },
        { id:14, t:41.8, dur:3.0, scene:'cave', actors:[['hanli','L']], fx:'ink', li: 13,
          cam:{ z:[1.14,1.20], x:[4,-2], y:[-4,0] } },
        { id:15, t:44.8, dur:3.0, scene:'cave', fx:'dim', li: 14,
          cam:{ z:[1.20,1.10], x:[-2,4], y:[0,0] } },
        { id:16, t:47.8, dur:3.0, scene:'cave', actors:[['mo','R']], fx:'seal', li: 15,
          cam:{ z:[1.10,1.06], x:[4,0], y:[0,2] } },
        { id:17, t:50.8, dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'dim', li: 16,
          cam:{ z:[1.06,1.14], x:[0,-4], y:[2,0] } },
        { id:18, t:54.0, dur:3.4, scene:'cave', fx:'roll', li: 17,
          cam:{ z:[1.14,1.00], x:[-4,0], y:[0,0] } }
      ]
    },
    // 松林小溪：ch20~21 韩立救厉飞雨。同样只作剧目登记 / 旧插画兜底，
    // 真实玩家与洞府回顾由 StoryStage 分流到主画布层（见 game.js replayStoryLive）。
    chuisui: {
      title: '卷一 · 松林小溪', sub: '神手谷外 · 溪边', seal: '抽髓',
      shots: [
        { id:0, t:0,     dur:2.6, kind:'chapter', scene:'forest', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-6], y:[0,0] }, label:'卷一 · 松林小溪' },
        { id:1, t:2.6,   dur:3.0, scene:'forest', fx:'ink', li: 0,
          cam:{ z:[1.05,1.10], x:[-6,0], y:[0,-4] } },
        { id:2, t:5.6,   dur:3.0, scene:'forest', actors:[['hanli','L']], fx:'dim', li: 1,
          cam:{ z:[1.10,1.14], x:[0,4], y:[-4,0] } },
        { id:3, t:8.6,   dur:2.8, scene:'forest', actors:[['hanli','L'],['lifeiyu','R']], fx:'dim', li: 2,
          cam:{ z:[1.14,1.18], x:[4,0], y:[0,0] } },
        { id:4, t:11.4,  dur:3.2, scene:'forest', actors:[['hanli','L'],['lifeiyu','R']], fx:'dim', li: 3,
          cam:{ z:[1.18,1.22], x:[0,-2], y:[0,-4] } },
        { id:5, t:14.6,  dur:3.0, scene:'forest', actors:[['hanli','L'],['lifeiyu','R']], fx:'glow', li: 5,
          cam:{ z:[1.22,1.18], x:[-2,2], y:[-4,0] } },
        { id:6, t:17.6,  dur:3.4, scene:'forest', actors:[['hanli','L']], fx:'ink', li: 6,
          cam:{ z:[1.18,1.24], x:[2,4], y:[0,-4] } },
        { id:7, t:21.0,  dur:3.2, scene:'forest', actors:[['hanli','L'],['lifeiyu','R']], fx:'dim', li: 9,
          cam:{ z:[1.24,1.16], x:[4,0], y:[-4,0] } },
        { id:8, t:24.2,  dur:3.4, scene:'forest', actors:[['hanli','L'],['lifeiyu','R']], fx:'glow', li: 11,
          cam:{ z:[1.16,1.22], x:[0,2], y:[0,-4] } },
        { id:9, t:27.6,  dur:2.8, scene:'forest', actors:[['hanli','L'],['lifeiyu','R']], fx:'dim', li: 12,
          cam:{ z:[1.22,1.18], x:[2,0], y:[-4,0] } },
        { id:10, t:30.4, dur:3.0, scene:'forest', actors:[['hanli','L'],['lifeiyu','R']], fx:'dim', li: 15,
          cam:{ z:[1.18,1.14], x:[0,-2], y:[0,0] } },
        { id:11, t:33.4, dur:3.2, scene:'forest', actors:[['hanli','L'],['lifeiyu','R']], fx:'ink', li: 16,
          cam:{ z:[1.14,1.20], x:[-2,2], y:[0,-4] } },
        { id:12, t:36.6, dur:3.4, scene:'forest', fx:'roll', li: 17,
          cam:{ z:[1.20,1.00], x:[2,0], y:[-4,0] } }
      ]
    },
    // 太南山下·怪坡：入修仙界的门槛戏。真实玩家由 StoryStage 走 wagang 段，
    // 这里只作剧目登记 / 旧插画兜底（回顾列表按 CUTSCENES 的键枚举）。
    wagang: {
      title: '卷一 · 太南山下', sub: '怪坡 · 村口', seal: '入道',
      shots: [
        { id:0, t:0,     dur:2.6, kind:'chapter', scene:'hut', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-6], y:[0,0] }, label:'卷一 · 太南山下' },
        { id:1, t:2.6,   dur:3.2, scene:'forest', actors:[['hanli','L']], fx:'glow', li: 0,
          cam:{ z:[1.05,1.12], x:[-6,0], y:[0,-4] } },
        { id:2, t:5.8,   dur:3.0, scene:'forest', actors:[['hanli','L']], fx:'ink', li: 1,
          cam:{ z:[1.12,1.16], x:[0,2], y:[-4,0] } },
        { id:3, t:8.8,   dur:3.2, scene:'hut', actors:[['hanli','L'],['wanshanxiao','R']], fx:'ink', li: 3,
          cam:{ z:[1.16,1.20], x:[2,0], y:[0,-4] } },
        { id:4, t:12.0,  dur:3.0, scene:'forest', actors:[['hanli','L'],['wanshanxiao','R']], fx:'dim', li: 5,
          cam:{ z:[1.20,1.14], x:[0,-2], y:[0,0] } },
        { id:5, t:15.0,  dur:3.0, scene:'forest', actors:[['hanli','L'],['wanshanxiao','R']], fx:'ink', li: 6,
          cam:{ z:[1.14,1.18], x:[-2,2], y:[0,-4] } },
        { id:6, t:18.0,  dur:3.4, scene:'hill', actors:[['hanli','L'],['wanshanxiao','R']], fx:'dim', li: 8,
          cam:{ z:[1.18,1.22], x:[2,6], y:[-4,-6] } },
        { id:7, t:21.4,  dur:3.6, scene:'hill', actors:[['hanli','L'],['wanshanxiao','R']], fx:'ink', li: 9,
          cam:{ z:[1.22,1.16], x:[6,2], y:[-6,-2] } },
        { id:8, t:25.0,  dur:3.0, scene:'hill', actors:[['hanli','L'],['wanshanxiao','R']], fx:'dim', li: 11,
          cam:{ z:[1.16,1.20], x:[2,0], y:[0,-4] } },
        { id:9, t:28.0,  dur:3.2, scene:'forest', actors:[['hanli','L'],['wanshanxiao','R']], fx:'seal', li: 14,
          cam:{ z:[1.20,1.26], x:[0,4], y:[-4,-8] } },
        { id:10, t:31.2, dur:3.2, scene:'forest', fx:'glow', li: 16,
          cam:{ z:[1.26,1.18], x:[4,0], y:[-8,-2] } },
        { id:11, t:34.4, dur:3.4, scene:'forest', actors:[['hanli','L']], fx:'roll', li: 17,
          cam:{ z:[1.18,1.00], x:[0,-2], y:[-2,0] } }
      ]
    },
    // 太南谷·青砖广场：谷内那半场。同样只作登记 / 兜底。
    tainan: {
      title: '卷一 · 太南小会', sub: '太南谷 · 青砖广场', seal: '散修',
      shots: [
        { id:0, t:0,     dur:2.6, kind:'chapter', scene:'village', fx:'unroll',
          cam:{ z:[1.00,1.06], x:[0,4], y:[0,0] }, label:'卷一 · 太南小会' },
        { id:1, t:2.6,   dur:3.2, scene:'village', actors:[['hanli','L']], fx:'ink', li: 0,
          cam:{ z:[1.06,1.14], x:[4,0], y:[0,-4] } },
        { id:2, t:5.8,   dur:3.0, scene:'gate', actors:[['hanli','L']], fx:'dim', li: 1,
          cam:{ z:[1.14,1.18], x:[0,2], y:[-4,0] } },
        { id:3, t:8.8,   dur:3.2, scene:'gate', fx:'glow', li: 2,
          cam:{ z:[1.18,1.22], x:[2,4], y:[0,-6] } },
        { id:4, t:12.0,  dur:3.0, scene:'gate', actors:[['hanli','L']], fx:'dim', li: 3,
          cam:{ z:[1.22,1.16], x:[4,2], y:[-6,-2] } },
        { id:5, t:15.0,  dur:3.2, scene:'village', actors:[['hanli','L'],['wanshanxiao','R'],['qingyan','R']], fx:'ink', li: 6,
          cam:{ z:[1.16,1.20], x:[2,0], y:[0,-4] } },
        { id:6, t:18.2,  dur:3.0, scene:'village', actors:[['hanli','L'],['wanshanxiao','R'],['qingyan','R']], fx:'seal', li: 8,
          cam:{ z:[1.20,1.26], x:[0,4], y:[-4,-6] } },
        { id:7, t:21.2,  dur:2.8, scene:'village', actors:[['hanli','L'],['wanshanxiao','R'],['qingyan','R']], fx:'dim', li: 10,
          cam:{ z:[1.26,1.20], x:[4,2], y:[-6,-2] } },
        { id:8, t:24.0,  dur:2.8, scene:'village', actors:[['hanli','L'],['wanshanxiao','R'],['qingyan','R']], fx:'ink', li: 11,
          cam:{ z:[1.20,1.24], x:[2,0], y:[-2,-4] } },
        { id:9, t:26.8,  dur:3.0, scene:'village', actors:[['hanli','L'],['qingyan','R']], fx:'dim', li: 14,
          cam:{ z:[1.24,1.18], x:[0,-2], y:[-4,0] } },
        { id:10, t:29.8, dur:3.2, scene:'gate', actors:[['hanli','L']], fx:'ink', li: 16,
          cam:{ z:[1.18,1.12], x:[-2,0], y:[0,-4] } },
        { id:11, t:33.0, dur:3.4, scene:'gate', actors:[['hanli','L']], fx:'roll', li: 17,
          cam:{ z:[1.12,1.00], x:[0,2], y:[-4,0] } }
      ]
    },
    // 嘉元城·小码头与黑水巷：第二卷开篇那一场。真实玩家由 StoryStage 走 jiayuan 段，
    // 这里只作剧目登记 / 旧插画兜底（回顾列表按 CUTSCENES 的键枚举）。
    jiayuan: {
      title: '卷二 · 嘉元城', sub: '小码头 · 黑水巷', seal: '地头蛇',
      shots: [
        { id:0, t:0,     dur:2.6, kind:'chapter', scene:'village', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-4], y:[0,0] }, label:'卷二 · 嘉元城' },
        { id:1, t:2.6,   dur:3.2, scene:'village', actors:[['hanli','L']], fx:'ink', li: 0,
          cam:{ z:[1.05,1.12], x:[-4,0], y:[0,-4] } },
        { id:2, t:5.8,   dur:3.0, scene:'village', actors:[['hanli','L'],['sunergou','R'],['heixiong','R']], fx:'dim', li: 2,
          cam:{ z:[1.12,1.16], x:[0,2], y:[-4,0] } },
        { id:3, t:8.8,   dur:3.0, scene:'village', actors:[['hanli','L'],['sunergou','R'],['heixiong','R']], fx:'ink', li: 4,
          cam:{ z:[1.16,1.20], x:[2,0], y:[0,-4] } },
        { id:4, t:11.8,  dur:3.2, scene:'gate', actors:[['hanli','L']], fx:'dim', li: 6,
          cam:{ z:[1.20,1.24], x:[0,2], y:[-4,-6] } },
        { id:5, t:15.0,  dur:3.0, scene:'gate', actors:[['hanli','L'],['quhun','R']], fx:'ink', li: 8,
          cam:{ z:[1.24,1.18], x:[2,0], y:[-6,-2] } },
        { id:6, t:18.0,  dur:3.0, scene:'gate', actors:[['hanli','L'],['quhun','R'],['heixiong','R']], fx:'seal', li: 10,
          cam:{ z:[1.18,1.24], x:[0,4], y:[-2,-6] } },
        { id:7, t:21.0,  dur:3.2, scene:'gate', actors:[['quhun','L']], fx:'dim', li: 11,
          cam:{ z:[1.24,1.20], x:[4,2], y:[-6,-2] } },
        { id:8, t:24.2,  dur:3.0, scene:'gate', actors:[['hanli','L'],['heixiong','R']], fx:'ink', li: 13,
          cam:{ z:[1.20,1.26], x:[2,0], y:[-2,-8] } },
        { id:9, t:27.2,  dur:3.0, scene:'gate', actors:[['hanli','L'],['sunergou','R']], fx:'dim', li: 15,
          cam:{ z:[1.26,1.20], x:[0,-2], y:[-8,-2] } },
        { id:10, t:30.2, dur:3.2, scene:'gate', actors:[['hanli','L'],['sunergou','R']], fx:'ink', li: 18,
          cam:{ z:[1.20,1.24], x:[-2,0], y:[-2,-4] } },
        { id:11, t:33.4, dur:3.4, scene:'gate', actors:[['hanli','L'],['sunergou','R']], fx:'roll', li: 21,
          cam:{ z:[1.24,1.00], x:[0,2], y:[-4,0] } },
        { id:12, t:36.8, dur:3.0, scene:'village', actors:[['hanli','L']], fx:'ink', li: 23,
          cam:{ z:[1.00,1.06], x:[2,0], y:[0,-2] } }
      ]
    },
    // 嘉元城·墨府小楼：与 jiayuan 是同一次进城的后半场。同样只作登记 / 兜底。
    mofu: {
      title: '卷二 · 墨府', sub: '后院 · 小楼二层', seal: '缟素',
      shots: [
        { id:0, t:0,     dur:2.6, kind:'chapter', scene:'hut', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,4], y:[0,0] }, label:'卷二 · 墨府' },
        { id:1, t:2.6,   dur:3.2, scene:'herb', actors:[['hanli','L']], fx:'ink', li: 0,
          cam:{ z:[1.05,1.12], x:[4,0], y:[0,-4] } },
        { id:2, t:5.8,   dur:3.0, scene:'hut', fx:'dim', li: 2,
          cam:{ z:[1.12,1.16], x:[0,2], y:[-4,-2] } },
        { id:3, t:8.8,   dur:3.0, scene:'hut', fx:'ink', li: 5,
          cam:{ z:[1.16,1.20], x:[2,0], y:[-2,-4] } },
        { id:4, t:11.8,  dur:3.0, scene:'hut', fx:'glow', li: 7,
          cam:{ z:[1.20,1.24], x:[0,2], y:[-4,-6] } },
        { id:5, t:14.8,  dur:3.0, scene:'hut', actors:[['hanli','L'],['yanfuren','R']], fx:'dim', li: 10,
          cam:{ z:[1.24,1.18], x:[2,0], y:[-6,-2] } },
        { id:6, t:17.8,  dur:3.2, scene:'hut', actors:[['hanli','L'],['yanfuren','R'],['mocaihuan','R']], fx:'ink', li: 12,
          cam:{ z:[1.18,1.22], x:[0,2], y:[-2,-4] } },
        { id:7, t:21.0,  dur:3.2, scene:'hut', actors:[['hanli','L'],['yanfuren','R'],['lieru','R']], fx:'dim', li: 15,
          cam:{ z:[1.22,1.26], x:[2,4], y:[-4,-6] } },
        { id:8, t:24.2,  dur:3.0, scene:'hut', actors:[['hanli','L']], fx:'seal', li: 18,
          cam:{ z:[1.26,1.20], x:[4,2], y:[-6,-2] } },
        { id:9, t:27.2,  dur:3.0, scene:'hut', actors:[['hanli','L'],['yanfuren','R']], fx:'ink', li: 21,
          cam:{ z:[1.20,1.24], x:[2,0], y:[-2,-4] } },
        { id:10, t:30.2, dur:3.2, scene:'hut', actors:[['hanli','L'],['yanfuren','R'],['liuru','R']], fx:'dim', li: 24,
          cam:{ z:[1.24,1.18], x:[0,-2], y:[-4,-2] } },
        { id:11, t:33.4, dur:3.4, scene:'hill', actors:[['hanli','L']], fx:'roll', li: 27,
          cam:{ z:[1.18,1.00], x:[-2,0], y:[-2,0] } }
      ]
    },
    // 嘉元城·潇湘院：与 jiayuan / mofu 同一次进城的第三场。同样只作登记 / 兜底，
    // 真实玩家与洞府回顾都由 StoryStage 走 xiaoxiang 段（回顾列表按 CUTSCENES 的键枚举）。
    xiaoxiang: {
      title: '卷二 · 潇湘院', sub: '小厮 · 笑魂散', seal: '夺帮',
      shots: [
        { id:0, t:0,     dur:2.6, kind:'chapter', scene:'hut', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,2], y:[0,0] }, label:'卷二 · 潇湘院' },
        { id:1, t:2.6,   dur:3.0, scene:'hut', actors:[['hanli','L'],['sunergou','R']], fx:'ink', li: 1,
          cam:{ z:[1.05,1.12], x:[2,0], y:[0,-4] } },
        { id:2, t:5.6,   dur:3.0, scene:'hut', actors:[['hanli','L'],['quhun','R'],['sunergou','R']], fx:'dim', li: 4,
          cam:{ z:[1.12,1.16], x:[0,2], y:[-4,-2] } },
        { id:3, t:8.6,   dur:3.2, scene:'gate', actors:[['hanli','L']], fx:'ink', li: 7,
          cam:{ z:[1.16,1.20], x:[2,0], y:[-2,-4] } },
        { id:4, t:11.8,  dur:3.2, scene:'hut', actors:[['shenzhongshan','R'],['xiaojinzhi','R'],['qianjin','R']], fx:'dim', li: 8,
          cam:{ z:[1.20,1.24], x:[0,2], y:[-4,-6] } },
        { id:5, t:15.0,  dur:3.0, scene:'hut', actors:[['hanli','L'],['qianjin','R'],['shensan','R']], fx:'ink', li: 17,
          cam:{ z:[1.24,1.18], x:[2,0], y:[-6,-2] } },
        { id:6, t:18.0,  dur:3.0, scene:'hut', actors:[['hanli','L'],['shensan','R'],['fanju','R']], fx:'dim', li: 22,
          cam:{ z:[1.18,1.22], x:[0,2], y:[-2,-4] } },
        { id:7, t:21.0,  dur:3.2, scene:'hut', actors:[['hanli','L'],['qianjin','R']], fx:'ink', li: 28,
          cam:{ z:[1.22,1.26], x:[2,4], y:[-4,-6] } },
        { id:8, t:24.2,  dur:3.0, scene:'hill', actors:[['hanli','L']], fx:'seal', li: 33,
          cam:{ z:[1.26,1.20], x:[4,2], y:[-6,-2] } },
        { id:9, t:27.2,  dur:3.4, scene:'hut', actors:[['qianjin','R'],['shenzhongshan','R']], fx:'dim', li: 35,
          cam:{ z:[1.20,1.26], x:[2,0], y:[-2,-6] } },
        { id:10, t:30.6, dur:3.2, scene:'hut', actors:[['hanli','L']], fx:'ink', li: 43,
          cam:{ z:[1.26,1.22], x:[0,-2], y:[-6,-2] } },
        { id:11, t:33.8, dur:3.4, scene:'gate', actors:[['sunergou','L'],['quhun','R']], fx:'roll', li: 47,
          cam:{ z:[1.22,1.00], x:[-2,0], y:[-2,0] } }
      ]
    },
    // 独霸山庄·欧阳飞天（ch126 回述）：同上只作登记 / 兜底，真实玩家与洞府回顾由
    // StoryStage 走 duba 段。原著是补述——章节卡标注「回述」。
    duba: {
      title: '卷二 · 独霸山庄', sub: '赏月 · 剑符 · 回述', seal: '换玉',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'hill', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,2], y:[0,0] }, label:'卷二 · 独霸山庄（回述）' },
        { id:1, t:2.6,  dur:3.0, scene:'hill', actors:[['hanli','L']], fx:'ink', li: 1,
          cam:{ z:[1.05,1.10], x:[2,0], y:[0,-2] } },
        { id:2, t:5.6,  dur:3.2, scene:'hill', actors:[['hanli','L'],['ouyangfeitian','R']], fx:'dim', li: 3,
          cam:{ z:[1.10,1.16], x:[0,2], y:[-2,-4] } },
        { id:3, t:8.8,  dur:2.8, scene:'hill', actors:[['hanli','L']], fx:'seal', li: 5,
          cam:{ z:[1.16,1.22], x:[2,2], y:[-4,-6] } },
        { id:4, t:11.6, dur:3.2, scene:'hill', actors:[['hanli','L']], fx:'ink', li: 7,
          cam:{ z:[1.22,1.18], x:[2,0], y:[-6,-2] } },
        { id:5, t:14.8, dur:3.0, scene:'hut', actors:[['hanli','L'],['yanfuren','R']], fx:'dim', li: 9,
          cam:{ z:[1.18,1.22], x:[0,2], y:[-2,-4] } },
        { id:6, t:17.8, dur:3.0, scene:'hut', actors:[['hanli','L'],['yanfuren','R']], fx:'seal', li: 11,
          cam:{ z:[1.22,1.20], x:[2,0], y:[-4,-2] } },
        { id:7, t:20.8, dur:3.2, scene:'gate', actors:[['hanli','L']], fx:'roll', li: 13,
          cam:{ z:[1.20,1.00], x:[0,-2], y:[-2,0] } }
      ]
    },
    // 百药园：接管药园（马师伯考较扔令牌）→ 夜埋小绿瓶。同上只作剧目登记 / 旧插画兜底，
    // 真实玩家与洞府回顾由 StoryStage 分流到主画布层。
    yaoyuan: {
      title: '卷二 · 百药园', sub: '挑差 · 考较 · 绿液', seal: '管园',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'herb', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,2], y:[0,0] }, label:'卷二 · 百药园' },
        { id:1, t:2.6,  dur:3.0, scene:'herb', actors:[['hanli','L'],['yuzhishi','R']], fx:'ink', li: 2,
          cam:{ z:[1.05,1.10], x:[2,0], y:[0,-2] } },
        { id:2, t:5.6,  dur:3.2, scene:'hut', actors:[['hanli','L'],['mashibo','R']], fx:'dim', li: 5,
          cam:{ z:[1.10,1.16], x:[0,2], y:[-2,-4] } },
        { id:3, t:8.8,  dur:2.8, scene:'herb', actors:[['hanli','L']], fx:'ink', li: 8,
          cam:{ z:[1.16,1.20], x:[2,0], y:[-4,-2] } },
        { id:4, t:11.6, dur:3.0, scene:'hut', actors:[['hanli','L'],['mashibo','R']], fx:'seal', li: 10,
          cam:{ z:[1.20,1.16], x:[0,2], y:[-2,0] } },
        { id:5, t:14.6, dur:3.4, scene:'night', actors:[['hanli','L']], fx:'ink', li: 13,
          cam:{ z:[1.16,1.10], x:[2,0], y:[0,-2] } },
        { id:6, t:18.0, dur:3.2, scene:'herb', actors:[['hanli','L']], fx:'roll', li: 16,
          cam:{ z:[1.10,1.00], x:[0,-2], y:[-2,0] } }
      ]
    },
    // 百药园绿液区：禁地归来、马师伯「见了鬼」、三株主药苗下土。只作剧目登记 / 旧插画兜底，
    // 真实玩家与洞府回顾由 StoryStage 分流到主画布层（见 game.js replayStoryLive）。
    yaopu: {
      title: '卷二 · 百药园绿液区', sub: '禁地归来 · 栽苗 · 催熟', seal: '催药',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'herb', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,2], y:[0,0] }, label:'卷二 · 百药园绿液区' },
        { id:1, t:2.6,  dur:3.2, scene:'hut', actors:[['hanli','L'],['mashibo','R']], fx:'ink', li: 1,
          cam:{ z:[1.05,1.12], x:[2,0], y:[0,-2] } },
        { id:2, t:5.8,  dur:3.0, scene:'herb', actors:[['hanli','L']], fx:'dim', li: 4,
          cam:{ z:[1.12,1.16], x:[0,2], y:[-2,-4] } },
        { id:3, t:8.8,  dur:3.4, scene:'herb', actors:[['hanli','L']], fx:'glow', li: 6,
          cam:{ z:[1.16,1.22], x:[2,0], y:[-4,-2] } },
        { id:4, t:12.2, dur:3.0, scene:'herb', actors:[['hanli','L']], fx:'seal', li: 8,
          cam:{ z:[1.22,1.18], x:[0,2], y:[-2,0] } },
        { id:5, t:15.2, dur:3.0, scene:'herb', actors:[['hanli','L']], fx:'mist', li: 10,
          cam:{ z:[1.18,1.14], x:[2,0], y:[0,-2] } },
        { id:6, t:18.2, dur:3.2, scene:'forest', actors:[['hanli','L']], fx:'roll', li: 11,
          cam:{ z:[1.14,1.00], x:[0,-2], y:[-2,0] } }
      ]
    },
    // 黄枫谷山门：山道劫杀（补写）→ 测灵碑 → 叶师叔换丹挑差事。只作剧目登记 / 旧插画兜底，
    // 真实玩家与洞府回顾由 StoryStage 分流到主画布层。
    huangfeng: {
      title: '卷二 · 黄枫谷山门', sub: '测灵 · 换丹 · 挑差事', seal: '入园',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'hill', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-6], y:[0,0] }, label:'卷二 · 黄枫谷山门' },
        { id:1, t:2.6,  dur:3.0, scene:'hill', actors:[['hanli','L'],['wanshanxiao','R']], fx:'ink', li: 1,
          cam:{ z:[1.05,1.14], x:[-6,-14], y:[0,-6] } },
        { id:2, t:5.6,  dur:3.0, scene:'hill', actors:[['hanli','L']], fx:'seal', li: 4,
          cam:{ z:[1.14,1.18], x:[-14,-4], y:[-6,0] } },
        { id:3, t:8.6,  dur:3.0, scene:'gate', actors:[['hanli','L']], fx:'ink', li: 7,
          cam:{ z:[1.00,1.12], x:[8,-4], y:[0,-6] } },
        { id:4, t:11.6, dur:3.0, scene:'gate', actors:[['hanli','L'],['zhishi','R']], fx:'glow', li: 9,
          cam:{ z:[1.12,1.16], x:[-4,6], y:[-6,0] } },
        { id:5, t:14.6, dur:3.2, scene:'hut', actors:[['hanli','L'],['yeshishu','R']], fx:'dim', li: 13,
          cam:{ z:[1.02,1.12], x:[0,4], y:[0,-4] } },
        { id:6, t:17.8, dur:3.0, scene:'hut', actors:[['hanli','L'],['yeshishu','R']], fx:'ink', li: 15,
          cam:{ z:[1.12,1.18], x:[4,-4], y:[-4,0] } },
        { id:7, t:20.8, dur:3.2, scene:'hill', actors:[['hanli','L']], fx:'roll', li: 19,
          cam:{ z:[1.18,1.00], x:[-4,0], y:[0,0] } }
      ]
    },
    // 张铁的练功石（补写）：后山石室前收旧物、拾铁牌。只作剧目登记 / 旧插画兜底，
    // 真实玩家与洞府回顾都由 StoryStage 走 zhangtie 段（主画布层）。
    zhangtie: {
      title: '卷一 · 张铁的练功石', sub: '后山 · 松林边', seal: '收牌',
      shots: [
        { id:0, t:0,    dur:2.4, kind:'chapter', scene:'forest', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-6], y:[0,0] }, label:'卷一 · 张铁的练功石' },
        { id:1, t:2.4,  dur:3.0, scene:'forest', actors:[['hanli','L']], fx:'ink', li: 0,
          cam:{ z:[1.05,1.12], x:[-6,-10], y:[0,-2] } },
        { id:2, t:5.4,  dur:3.2, scene:'forest', actors:[['hanli','L']], fx:'dim', li: 1,
          cam:{ z:[1.12,1.16], x:[-10,-6], y:[-2,0] } },
        { id:3, t:8.6,  dur:3.0, scene:'forest', actors:[['hanli','L']], fx:'ink', li: 2,
          cam:{ z:[1.16,1.20], x:[-6,-2], y:[0,-4] } },
        { id:4, t:11.6, dur:3.2, scene:'hut', actors:[['hanli','L']], fx:'dim', li: 3,
          cam:{ z:[1.12,1.20], x:[0,6], y:[-2,-6] } },
        { id:5, t:14.8, dur:3.0, scene:'hut', actors:[['hanli','L']], fx:'seal', li: 4,
          cam:{ z:[1.20,1.24], x:[6,2], y:[-6,-4] } },
        { id:6, t:17.8, dur:3.0, scene:'hut', actors:[['hanli','L']], fx:'glow', li: 5,
          cam:{ z:[1.24,1.18], x:[2,-2], y:[-4,-2] } },
        { id:7, t:20.8, dur:3.2, scene:'forest', actors:[['hanli','L']], fx:'roll', li: 6,
          cam:{ z:[1.18,1.00], x:[-2,0], y:[-2,0] } }
      ]
    },
    // 太南小会后巷（补写）：玄铁寒铁黑市。只作剧目登记 / 旧插画兜底。
    heixiang: {
      title: '卷一 · 太南小会后巷', sub: '太南山 · 不问来路', seal: '收铁',
      shots: [
        { id:0, t:0,   dur:2.4, kind:'chapter', scene:'village', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-4], y:[0,0] }, label:'卷一 · 太南小会后巷' },
        { id:1, t:2.4, dur:3.0, scene:'village', actors:[['hanli','L'],['daoshi','R']], fx:'ink', li: 0,
          cam:{ z:[1.05,1.12], x:[-4,-8], y:[0,-2] } },
        { id:2, t:5.4, dur:3.2, scene:'village', actors:[['hanli','L'],['daoshi','R']], fx:'dim', li: 1,
          cam:{ z:[1.12,1.18], x:[-8,-4], y:[-2,-4] } },
        { id:3, t:8.6, dur:3.0, scene:'village', actors:[['hanli','L'],['daoshi','R']], fx:'glow', li: 2,
          cam:{ z:[1.18,1.22], x:[-4,0], y:[-4,-2] } },
        { id:4, t:11.6, dur:3.0, scene:'village', actors:[['hanli','L'],['daoshi','R']], fx:'ink', li: 3,
          cam:{ z:[1.22,1.16], x:[0,4], y:[-2,-4] } },
        { id:5, t:14.6, dur:3.2, scene:'village', actors:[['hanli','L']], fx:'roll', li: 4,
          cam:{ z:[1.16,1.00], x:[4,0], y:[-4,0] } }
      ]
    },
    // 野狼帮之围：七玄门后期人物在战斗地图当群众演员；这里只作剧目登记 / 旧插画兜底，
    // 真实玩家与洞府回顾都由 StoryStage 分流到主画布层（见 game.js replayStoryLive）。
    yelang: {
      title: '卷一 · 野狼帮之围', sub: '彩霞山 · 七玄门山门', seal: '解围',
      shots: [
        { id:0, t:0,    dur:2.4, kind:'chapter', scene:'gate', fx:'unroll',
          cam:{ z:[1.00,1.05], x:[0,-8], y:[0,0] }, label:'卷一 · 野狼帮之围' },
        { id:1, t:2.4,  dur:3.2, scene:'gate', fx:'ink', li: 0,
          cam:{ z:[1.05,1.14], x:[-8,-16], y:[0,-6] } },
        { id:2, t:5.6,  dur:3.4, scene:'gate', actors:[['hanli','L']], fx:'mist', li: 1,
          cam:{ z:[1.14,1.18], x:[-16,-6], y:[-6,4] } },
        { id:3, t:9.0,  dur:3.6, scene:'trial', actors:[['hanli','L'],['mo','R']], fx:'unroll', li: 2,
          cam:{ z:[1.00,1.12], x:[12,-4], y:[0,-8] } },
        { id:4, t:12.6, dur:3.0, scene:'trial', actors:[['mo','R']], fx:'dim', li: 3,
          cam:{ z:[1.12,1.08], x:[-4,6], y:[-8,0] } },
        { id:5, t:15.6, dur:2.8, scene:'gate', actors:[['hanli','L']], fx:'ink', li: 4,
          cam:{ z:[1.02,1.15], x:[0,0], y:[0,-8] } },
        { id:6, t:18.4, dur:3.0, scene:'hill', fx:'seal', li: 5,
          cam:{ z:[1.15,1.19], x:[0,-8], y:[-8,0] } },
        { id:7, t:21.4, dur:3.2, scene:'hill', actors:[['hanli','L']], fx:'glow', li: 6,
          cam:{ z:[1.19,1.16], x:[-8,0], y:[0,0] } },
        { id:8, t:24.6, dur:3.8, scene:'village', fx:'roll', li: 7,
          cam:{ z:[1.20,1.00], x:[-10,0], y:[0,0] } }
      ]
    },
    // 血色禁地：向之礼 / 封岳 / 钟吾 / 于坤 / 宋蒙 / 武炫在上场；只作剧目登记。
    xuesestory: {
      title: '卷二 · 血色试炼', sub: '越国 · 七派共管秘境', seal: '禁地',
      shots: [
        { id:0,  t:0,    dur:2.4, kind:'chapter', scene:'forest', fx:'unroll',
          cam:{ z:[1.00,1.06], x:[0,-10], y:[0,0] }, label:'卷二 · 血色试炼' },
        { id:1,  t:2.4,  dur:3.0, scene:'forest', fx:'mist', li: 0,
          cam:{ z:[1.06,1.15], x:[-10,-18], y:[0,-8] } },
        { id:2,  t:5.4,  dur:3.0, scene:'forest', actors:[['hanli','L']], fx:'ink', li: 1,
          cam:{ z:[1.15,1.18], x:[-18,-6], y:[-8,2] } },
        { id:3,  t:8.4,  dur:3.0, scene:'herb', actors:[['hanli','L']], fx:'unroll', li: 2,
          cam:{ z:[1.00,1.12], x:[10,-4], y:[0,-6] } },
        { id:4,  t:11.4, dur:2.8, scene:'herb', fx:'dim', li: 3,
          cam:{ z:[1.12,1.08], x:[-4,6], y:[-6,0] } },
        { id:5,  t:14.2, dur:3.0, scene:'trial', actors:[['hanli','L'],['mo','R']], fx:'ink', li: 4,
          cam:{ z:[1.02,1.14], x:[0,0], y:[0,-8] } },
        { id:6,  t:17.2, dur:2.8, scene:'trial', actors:[['mo','R']], fx:'seal', li: 5,
          cam:{ z:[1.14,1.10], x:[0,6], y:[-8,0] } },
        { id:7,  t:20.0, dur:2.8, scene:'trial', actors:[['hanli','L']], fx:'glow', li: 6,
          cam:{ z:[1.10,1.16], x:[6,-8], y:[0,0] } },
        { id:8,  t:22.8, dur:2.8, scene:'cave', fx:'ink', li: 7,
          cam:{ z:[1.16,1.20], x:[-8,0], y:[0,-4] } },
        { id:9,  t:25.6, dur:2.8, scene:'cave', fx:'mist', li: 8,
          cam:{ z:[1.20,1.14], x:[0,-6], y:[-4,0] } },
        { id:10, t:28.4, dur:2.8, scene:'hut', actors:[['hanli','L']], fx:'unroll', li: 9,
          cam:{ z:[1.02,1.12], x:[8,-4], y:[0,-6] } },
        { id:11, t:31.2, dur:3.2, scene:'hut', fx:'seal', li: 10,
          cam:{ z:[1.12,1.08], x:[-4,6], y:[-6,0] } },
        { id:12, t:34.4, dur:3.2, scene:'hill', fx:'roll', li: 11,
          cam:{ z:[1.18,1.00], x:[-10,0], y:[0,0] } }
      ]
    },
    // 地火之屋（筑基）：只作剧目登记 / 旧插画兜底 —— 真实玩家与洞府回顾由 StoryStage
    // 分流到主画布层（STAGES.zhuji 有布景）。场景键沿用 cave / trial 两张已有底板，
    // 不新增烘焙资源；丑汉在列里是 CROWD 的 zayi（杂役装），也就是原文那位「丑汉」。
    zhuji: {
      title: '卷三 · 地火之屋', sub: '借地火 · 一炉丹 · 筑基', seal: '筑基',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'cave', fx:'unroll',
          cam:{ z:[1.00,1.06], x:[0,-4], y:[0,0] }, label:'卷三 · 地火之屋' },
        { id:1, t:2.6,  dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'ink', li: 0,
          cam:{ z:[1.06,1.12], x:[-4,-10], y:[0,-4] } },
        { id:2, t:5.8,  dur:3.0, scene:'cave', fx:'dim', li: 2,
          cam:{ z:[1.12,1.16], x:[-10,-2], y:[-4,-6] } },
        { id:3, t:8.8,  dur:3.2, scene:'cave', actors:[['hanli','L'],['zayi','R']], fx:'ink', li: 3,
          cam:{ z:[1.16,1.20], x:[-2,4], y:[-6,-2] } },
        { id:4, t:12.0, dur:3.2, scene:'trial', actors:[['hanli','L']], fx:'glow', li: 5,
          cam:{ z:[1.20,1.24], x:[4,-2], y:[-2,-4] } },
        { id:5, t:15.2, dur:3.0, scene:'trial', fx:'seal', li: 8,
          cam:{ z:[1.24,1.18], x:[-2,2], y:[-4,-2] } },
        { id:6, t:18.2, dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'roll', li: 10,
          cam:{ z:[1.18,1.00], x:[2,-4], y:[-2,0] } }
      ]
    },
    yanjia: {
      title: '卷三 · 燕家堡', sub: '夺宝大会 · 绿袍 · 血灵阵', seal: '燕翎堡',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'hill', fx:'unroll',
          cam:{ z:[1.00,1.06], x:[0,-4], y:[0,0] }, label:'卷三 · 燕家堡' },
        { id:1, t:2.6,  dur:3.2, scene:'hill', actors:[['hanli','L'],['dongxuaner','R']], fx:'ink', li: 2,
          cam:{ z:[1.06,1.12], x:[-4,-10], y:[0,-4] } },
        { id:2, t:5.8,  dur:3.2, scene:'hill', actors:[['hanli','L'],['yanyu','R'],['yanling','R']], fx:'ink', li: 5,
          cam:{ z:[1.12,1.16], x:[-10,-2], y:[-4,-6] } },
        { id:3, t:9.0,  dur:3.0, scene:'gate', fx:'glow', li: 8,
          cam:{ z:[1.16,1.22], x:[-2,4], y:[-6,-2] } },
        { id:4, t:12.0, dur:3.2, scene:'gate', actors:[['hanli','L'],['dongxuaner','R']], fx:'ink', li: 10,
          cam:{ z:[1.22,1.26], x:[4,-2], y:[-2,-4] } },
        { id:5, t:15.2, dur:3.2, scene:'trial', actors:[['zhaozhanglao','L'],['guixiu','R']], fx:'dim', li: 13,
          cam:{ z:[1.26,1.20], x:[-2,2], y:[-4,-2] } },
        { id:6, t:18.4, dur:3.4, scene:'trial', actors:[['hanli','L'],['wangchan','R']], fx:'roll', li: 15,
          cam:{ z:[1.20,1.00], x:[2,-4], y:[-2,0] } }
      ]
    },
    // 金鼓原（ch272《一年》为主）：营地 / 原心互猎 / 阵裂。6 拍，台词索引对齐 MAP_STORIES.jingu。
    jingu: {
      title: '卷三 · 金鼓原', sub: '七派营垒 · 一月一大打 · 阵裂', seal: '金鼓原',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'hill', fx:'unroll',
          cam:{ z:[1.00,1.06], x:[0,-4], y:[0,0] }, label:'卷三 · 金鼓原' },
        { id:1, t:2.6,  dur:3.4, scene:'hut', actors:[['hanli','L'],['chenpangzi','R']], fx:'ink', li: 3,
          cam:{ z:[1.06,1.12], x:[-4,-10], y:[0,-4] } },
        { id:2, t:6.0,  dur:3.2, scene:'forest', actors:[['mo','L'],['guard','R']], fx:'ink', li: 5,
          cam:{ z:[1.12,1.16], x:[-10,-2], y:[-4,-6] } },
        { id:3, t:9.2,  dur:3.2, scene:'trial', actors:[['hanli','L'],['guard','R']], fx:'dim', li: 8,
          cam:{ z:[1.16,1.22], x:[-2,4], y:[-6,-2] } },
        { id:4, t:12.4, dur:3.2, scene:'trial', actors:[['hanli','L'],['mo','R']], fx:'ink', li: 9,
          cam:{ z:[1.22,1.26], x:[4,-2], y:[-2,-4] } },
        { id:5, t:15.6, dur:3.4, scene:'hill', actors:[['hanli','L']], fx:'roll', li: 12,
          cam:{ z:[1.26,1.00], x:[-2,-6], y:[-4,0] } }
      ]
    },
    // 古传送阵（ch363《传送》为主）：矿底钟乳洞 → 试灵石 → 洞顶掀开 → 传送。
    // 6 拍，台词索引对齐 MAP_STORIES.guchuan；用的是旧插画的 cave 底景（洞窟是现成的）。
    guchuan: {
      title: '卷三 · 古传送阵', sub: '灵石矿底 · 洞顶掀开 · 天南到此为止', seal: '传送',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'cave', fx:'unroll',
          cam:{ z:[1.00,1.04], x:[0,-4], y:[0,0] }, label:'卷三 · 古传送阵' },
        { id:1, t:2.6,  dur:3.4, scene:'cave', actors:[['hanli','L'],['quhun','R']], fx:'ink', li: 0,
          cam:{ z:[1.04,1.08], x:[-4,-8], y:[0,-3] } },
        { id:2, t:6.0,  dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'dim', li: 5,
          cam:{ z:[1.08,1.12], x:[-8,-4], y:[-3,-5] } },
        { id:3, t:9.2,  dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'ink', li: 8,
          cam:{ z:[1.12,1.16], x:[-4,0], y:[-5,-2] } },
        { id:4, t:12.4, dur:3.2, scene:'trial', actors:[['hanli','L'],['wangchan','R']], fx:'dim', li: 9,
          cam:{ z:[1.16,1.20], x:[0,4], y:[-2,-4] } },
        { id:5, t:15.6, dur:3.4, scene:'cave', actors:[['hanli','L']], fx:'roll', li: 15,
          cam:{ z:[1.20,1.00], x:[4,-4], y:[-4,0] } }
      ]
    },
    // 乱星海开篇（ch364《孤岛、巨舟》/ ch365《王长青》）：山石洞 → 青石阶 → 峭壁 → 巨舟。
    // 7 拍，台词索引对齐 MAP_STORIES.kuixing（23 句）；后三拍换到 sea 底景。
    // 这只是「主画布剧情层不可用时」的旧插画兜底，正常玩家走 StoryStage 的 kuixing 段。
    kuixing: {
      title: '卷三 · 乱星海', sub: '魁星岛 · 孤岛石屋 · 无桅巨舟', seal: '出海',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'cave', fx:'unroll',
          cam:{ z:[1.00,1.04], x:[0,-4], y:[0,0] }, label:'卷三 · 乱星海' },
        { id:1, t:2.6,  dur:3.2, scene:'cave', actors:[['hanli','L'],['quhun','R']], fx:'ink', li: 0,
          cam:{ z:[1.04,1.08], x:[-4,-8], y:[0,-3] } },
        { id:2, t:5.8,  dur:3.2, scene:'cave', actors:[['hanli','L'],['quhun','R']], fx:'seal', li: 1,
          cam:{ z:[1.08,1.12], x:[-8,-4], y:[-3,-5] } },
        { id:3, t:9.0,  dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'dim', li: 4,
          cam:{ z:[1.12,1.16], x:[-4,0], y:[-5,-2] } },
        { id:4, t:12.2, dur:3.2, scene:'cave', actors:[['hanli','L'],['quhun','R']], fx:'roll', li: 9,
          cam:{ z:[1.16,1.10], x:[0,4], y:[-2,-4] } },
        { id:5, t:15.4, dur:3.4, scene:'sea',  actors:[['hanli','L']], fx:'glow', li: 11,
          cam:{ z:[1.10,1.20], x:[4,-2], y:[-4,-1] } },
        { id:6, t:18.8, dur:3.6, scene:'sea',  actors:[['hanli','L']], fx:'ink', li: 16,
          cam:{ z:[1.20,1.00], x:[-2,-6], y:[-1,0] } }
      ]
    },
    // 海猿岛闭关（ch385《海猿岛》/ ch386《四年结丹》/ ch387《噬金虫》）：海岛 → 荒山 → 密室天劫 → 药园噬金虫。
    // 8 拍，台词索引对齐 MAP_STORIES.haian（46 句）；sea/forest 底景轮换。
    // 这只是「主画布剧情层不可用时」的旧插画兜底，正常玩家走 StoryStage 的 haian 段。
    haian: {
      title: '卷四 · 风起海外', sub: '海猿岛 · 四年结丹 · 噬金虫', seal: '闭关',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'sea', fx:'unroll',
          cam:{ z:[1.00,1.04], x:[0,-4], y:[0,0] }, label:'卷四 · 风起海外' },
        { id:1, t:2.6,  dur:3.4, scene:'sea', actors:[['hanli','L'],['quhun','R']], fx:'ink', li: 0,
          cam:{ z:[1.04,1.08], x:[-4,-8], y:[0,-3] } },
        { id:2, t:6.0,  dur:3.2, scene:'forest', actors:[['hanli','L']], fx:'dim', li: 4,
          cam:{ z:[1.08,1.12], x:[-8,-4], y:[-3,-5] } },
        { id:3, t:9.2,  dur:3.2, scene:'cave', actors:[['hanli','L'],['quhun','R']], fx:'ink', li: 9,
          cam:{ z:[1.12,1.16], x:[-4,0], y:[-5,-2] } },
        { id:4, t:12.4, dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'glow', li: 18,
          cam:{ z:[1.16,1.20], x:[0,4], y:[-2,-4] } },
        { id:5, t:15.6, dur:3.2, scene:'sea', actors:[['hanli','L']], fx:'dim', li: 21,
          cam:{ z:[1.20,1.16], x:[4,-2], y:[-4,-1] } },
        { id:6, t:18.8, dur:3.4, scene:'herb', actors:[['hanli','L'],['quhun','R']], fx:'roll', li: 30,
          cam:{ z:[1.16,1.22], x:[-2,-6], y:[-1,-3] } },
        { id:7, t:22.2, dur:3.6, scene:'herb', actors:[['hanli','L']], fx:'ink', li: 44,
          cam:{ z:[1.22,1.00], x:[-6,-8], y:[-3,0] } }
      ]
    },
    // 6 拍，台词索引对齐 MAP_STORIES.guxiu（26 句）；cave/sea 底景轮换。
    // 这只是「主画布剧情层不可用时」的旧插画兜底，正常玩家走 StoryStage 的 guxiu 段。
    guxiu: {
      title: '卷三 · 魔道入侵', sub: '古修遗址 · 封灵柱 · 玄骨', seal: '破阵',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'sea', fx:'unroll',
          cam:{ z:[1.00,1.04], x:[0,-4], y:[0,0] }, label:'卷三 · 魔道入侵' },
        { id:1, t:2.6,  dur:3.2, scene:'sea', actors:[['hanli','L'],['jinqing','R']], fx:'ink', li: 0,
          cam:{ z:[1.04,1.08], x:[-4,-8], y:[0,-3] } },
        { id:2, t:5.8,  dur:3.0, scene:'forest', actors:[['hanli','L'],['quhun','R']], fx:'dim', li: 6,
          cam:{ z:[1.08,1.12], x:[-8,-4], y:[-3,-5] } },
        { id:3, t:8.8,  dur:3.2, scene:'cave', actors:[['hanli','L'],['quhun','R']], fx:'ink', li: 12,
          cam:{ z:[1.12,1.16], x:[-4,0], y:[-5,-2] } },
        { id:4, t:12.0, dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'glow', li: 18,
          cam:{ z:[1.16,1.20], x:[0,4], y:[-2,-4] } },
        { id:5, t:15.2, dur:3.4, scene:'cave', actors:[['hanli','L'],['quhun','R']], fx:'dim', li: 20,
          cam:{ z:[1.20,1.16], x:[4,-2], y:[-4,-1] } },
        { id:6, t:18.6, dur:3.4, scene:'cave', actors:[['hanli','L']], fx:'roll', li: 24,
          cam:{ z:[1.16,1.22], x:[-2,-6], y:[-1,-3] } }
      ]
    },
    // 7 拍，台词索引对齐 MAP_STORIES.xutian（46 句）；gate/cave/hill 底景轮换。
    // 这只是「主画布剧情层不可用时」的旧插画兜底，正常玩家走 StoryStage 的 xutian 段。
    xutian: {
      title: '卷三 · 魔道入侵', sub: '虚天殿 · 血玉蜘蛛 · 冰火道', seal: '取鼎',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'sea', fx:'unroll',
          cam:{ z:[1.00,1.04], x:[0,-4], y:[0,0] }, label:'卷三 · 魔道入侵' },
        { id:1, t:2.6,  dur:3.2, scene:'gate', actors:[['hanli','L'],['quhun','R']], fx:'ink', li: 0,
          cam:{ z:[1.04,1.08], x:[-4,-8], y:[0,-3] } },
        { id:2, t:5.8,  dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'dim', li: 6,
          cam:{ z:[1.08,1.12], x:[-8,-4], y:[-3,-5] } },
        { id:3, t:9.0,  dur:3.2, scene:'cave', actors:[['hanli','L'],['xuangu','R']], fx:'ink', li: 14,
          cam:{ z:[1.12,1.16], x:[-4,0], y:[-5,-2] } },
        { id:4, t:12.2, dur:3.4, scene:'cave', actors:[['jiyin','R'],['hanli','L']], fx:'dim', li: 24,
          cam:{ z:[1.16,1.20], x:[0,4], y:[-2,-4] } },
        { id:5, t:15.6, dur:3.2, scene:'cave', actors:[['xinggong','R'],['hanli','L']], fx:'glow', li: 31,
          cam:{ z:[1.20,1.16], x:[4,-2], y:[-4,-1] } },
        { id:6, t:18.8, dur:3.6, scene:'hill', actors:[['hanli','L'],['jiyin','R']], fx:'roll', li: 39,
          cam:{ z:[1.16,1.22], x:[-2,-6], y:[-1,-3] } }
      ]
    },
    waihai: {
      title: '卷四 · 风雷翅', sub: '磷火潭 · 碧焰酒 · 雷鹏骨翅', seal: '炼翅',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'sea', fx:'unroll',
          cam:{ z:[1.00,1.04], x:[0,-4], y:[0,0] }, label:'卷四 · 风雷翅' },
        { id:1, t:2.6,  dur:3.2, scene:'sea', actors:[['hanli','R'],['fengxi','L']], fx:'ink', li: 2,
          cam:{ z:[1.04,1.10], x:[-4,-8], y:[0,-3] } },
        { id:2, t:5.8,  dur:3.2, scene:'cave', actors:[['hanli','L'],['fengxi','R']], fx:'dim', li: 12,
          cam:{ z:[1.10,1.14], x:[-8,-4], y:[-3,-5] } },
        { id:3, t:9.0,  dur:3.4, scene:'cave', actors:[['fengxi','R'],['hanli','L']], fx:'glow', li: 17,
          cam:{ z:[1.14,1.18], x:[-4,0], y:[-5,-2] } },
        { id:4, t:12.4, dur:3.2, scene:'cave', actors:[['hanli','L']], fx:'ink', li: 24,
          cam:{ z:[1.18,1.22], x:[0,4], y:[-2,-4] } },
        { id:5, t:15.6, dur:3.4, scene:'cave', actors:[['wujiao','R'],['hanli','L'],['guiyao','R']], fx:'dim', li: 48,
          cam:{ z:[1.22,1.18], x:[4,-2], y:[-4,-1] } },
        { id:6, t:19.0, dur:3.8, scene:'cave', actors:[['hanli','L'],['fengxi','R'],['wujiao','R']], fx:'roll', li: 59,
          cam:{ z:[1.18,1.24], x:[-2,-6], y:[-1,-3] } }
      ]
    },
    // 7 拍，台词索引对齐 MAP_STORIES.yanyue（90 句）；山门用 gate、洞府大厅用 hut。
    // 这只是「主画布剧情层不可用时」的旧插画兜底，正常玩家走 StoryStage 的 yanyue 段。
    yanyue: {
      title: '卷五 · 玲珑山', sub: '掩月宗 · 昔日之心 · 困心术', seal: '显真',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'gate', fx:'unroll',
          cam:{ z:[1.00,1.04], x:[0,-4], y:[0,0] }, label:'卷五 · 玲珑山掩月宗' },
        { id:1, t:2.6,  dur:3.2, scene:'gate', actors:[['hanli','L'],['nvxiu','R']], fx:'ink', li: 3,
          cam:{ z:[1.04,1.08], x:[-4,-8], y:[0,-3] } },
        { id:2, t:5.8,  dur:3.2, scene:'hut', actors:[['hanli','R'],['nangongwan','L']], fx:'dim', li: 8,
          cam:{ z:[1.08,1.12], x:[-8,-4], y:[-3,-5] } },
        { id:3, t:9.0,  dur:3.4, scene:'hut', actors:[['hanli','R'],['nangongwan','L']], fx:'glow', li: 22,
          cam:{ z:[1.12,1.16], x:[-4,0], y:[-5,-2] } },
        { id:4, t:12.4, dur:3.2, scene:'hut', actors:[['nangongwan','L']], fx:'ink', li: 35,
          cam:{ z:[1.16,1.20], x:[0,4], y:[-2,-4] } },
        { id:5, t:15.6, dur:3.4, scene:'hut', actors:[['nangongwan','L'],['yanyue','R']], fx:'dim', li: 64,
          cam:{ z:[1.20,1.16], x:[4,-2], y:[-4,-1] } },
        { id:6, t:19.0, dur:3.8, scene:'hut', actors:[['hanli','L'],['yanyue','R']], fx:'roll', li: 87,
          cam:{ z:[1.16,1.22], x:[-2,-6], y:[-1,-3] } }
      ]
    },
    // 7 拍，台词索引对齐 MAP_STORIES.bianjie（32 句）；草原边界整段用 hill 底景。
    // 这只是「主画布剧情层不可用时」的旧插画兜底，正常玩家走 StoryStage 的 bianjie 段。
    bianjie: {
      title: '卷五 · 慕兰边界', sub: '草原赌战 · 血罗罩 · 元明灯', seal: '夺灯',
      shots: [
        { id:0, t:0,    dur:2.6, kind:'chapter', scene:'hill', fx:'unroll',
          cam:{ z:[1.00,1.04], x:[0,-4], y:[0,0] }, label:'卷五 · 慕兰边界大战' },
        { id:1, t:2.6,  dur:3.2, scene:'hill', actors:[['hanli','L'],['zhiyang','R']], fx:'ink', li: 2,
          cam:{ z:[1.04,1.08], x:[-4,-8], y:[0,-3] } },
        { id:2, t:5.8,  dur:3.2, scene:'hill', actors:[['hanli','L'],['mo2','R']], fx:'dim', li: 8,
          cam:{ z:[1.08,1.12], x:[-8,-4], y:[-3,-5] } },
        { id:3, t:9.0,  dur:3.2, scene:'hill', actors:[['hanli','L'],['guixiu','R']], fx:'ink', li: 13,
          cam:{ z:[1.12,1.16], x:[-4,0], y:[-5,-2] } },
        { id:4, t:12.2, dur:3.2, scene:'hill', actors:[['hanli','L']], fx:'glow', li: 20,
          cam:{ z:[1.16,1.20], x:[0,4], y:[-2,-4] } },
        { id:5, t:15.4, dur:3.4, scene:'hill', actors:[['lufuren','R'],['hanli','L'],['tongjia','R']], fx:'dim', li: 27,
          cam:{ z:[1.20,1.16], x:[4,-2], y:[-4,-1] } },
        { id:6, t:18.8, dur:3.8, scene:'hill', actors:[['hanli','L'],['shengqin','R'],['leshanshi','R']], fx:'roll', li: 30,
          cam:{ z:[1.16,1.22], x:[-2,-6], y:[-1,-3] } }
      ]
    }
  };
  var curMap = 'qixuan', SHOTS = CUTSCENES.qixuan.shots;
  function totalOf() { return SHOTS[SHOTS.length-1].t + SHOTS[SHOTS.length-1].dur; }
  var TOTAL = totalOf();
  var SCENE_KEYS = ['village','gate','trial','hut','hill','forest','fall','herb','cave','sea'];
  // 过场像素密度：场景与立绘按 2 倍烘焙，CSS 上仍是 480×864。
  // 场景缓存只留最近 2 张（见 getScene）—— 10 张 2 倍底板同时驻留约 66MB，手机上太多。
  var CSPR = 2;

  // ===================== 程序化场景（烘焙一次） =====================
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function ridge(g, baseY, amp, color, seed, step) {
    var r = rnd(seed), pts = [];
    for (var x = -20; x <= 500; x += (step || 26)) {
      var y = baseY - Math.sin(x / 88 + seed) * amp * .55 - r() * amp * .45;
      pts.push([x, y]);
    }
    g.beginPath(); g.moveTo(-20, 864);
    for (var i = 0; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.lineTo(500, 864); g.closePath(); g.fillStyle = color; g.fill();
    g.strokeStyle = C.line; g.globalAlpha = .18; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
  }
  function mist(g, y, h, alpha) {
    var grd = g.createLinearGradient(0, y, 0, y + h);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(.5, C.sky);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = alpha == null ? .5 : alpha; g.fillStyle = grd; g.fillRect(0, y, 480, h); g.globalAlpha = 1;
  }
  function house(g, x, y, w, h) {
    g.fillStyle = C.wood; g.fillRect(x, y, w, h);
    g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + w / 2, y - h * .58); g.lineTo(x + w + 10, y); g.closePath();
    g.fillStyle = C.near; g.fill();
    g.strokeStyle = C.line; g.globalAlpha = .35; g.lineWidth = 1.4; g.stroke(); g.globalAlpha = 1;
    g.fillStyle = C.gold; g.globalAlpha = .42; g.fillRect(x + w * .36, y + h * .42, w * .26, h * .34); g.globalAlpha = 1;
  }
  function pine(g, x, y, s) {
    g.strokeStyle = C.near; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3 * s, y - 66 * s); g.stroke();
    for (var i = 0; i < 3; i++) {
      var yy = y - (34 + i * 20) * s, ww = (34 - i * 8) * s;
      g.beginPath(); g.ellipse(x, yy, ww, 9 * s, 0, 0, Math.PI * 2);
      g.fillStyle = C.mid; g.globalAlpha = .9; g.fill();
    }
    g.globalAlpha = 1;
  }
  function paperGrain(g, seed) {
    var r = rnd(seed);
    g.globalAlpha = .055;
    for (var i = 0; i < 1500; i++) {
      g.fillStyle = r() > .5 ? C.ink : '#000';
      g.fillRect(r() * 480, r() * 864, 1 + r() * 1.6, 1 + r() * 1.6);
    }
    g.globalAlpha = 1;
  }
  // 场景题跋印：原画在 (410,640)，既落进 #subBox（top=628）被字幕吃掉，又会被右侧人物立绘
  // 挡掉半个字。挪到左上天空 (26,232) —— 人物区从 y=330 起、字幕区从 628 起，两处都避开。
  // 字色也不能用 C.paper —— 墨皮下它是深墨，红底深字几乎不可读，改用双皮都亮的 C.light。
  function titleSeal(g, text) {
    g.fillStyle = C.red; g.globalAlpha = .72; g.fillRect(26, 232, 34, 34); g.globalAlpha = 1;
    g.fillStyle = C.light; g.font = '15px KaiTi, serif'; g.textAlign = 'center';
    g.fillText(text, 43, 255); g.textAlign = 'left';
  }
  // 天空留白：一轮淡月 + 云带，避免上半屏空掉
  function skyMark(g) {
    g.globalAlpha = skin === 'paper' ? .10 : .14; g.fillStyle = C.ink;
    g.beginPath(); g.arc(374, 126, 40, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.line; g.globalAlpha = .16; g.lineWidth = 2;
    for (var i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo(16, 176 + i * 28);
      g.bezierCurveTo(160, 154 + i * 28, 300, 198 + i * 28, 464, 170 + i * 28); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // 地面收口：字幕区上方铺一层墨色渐隐 + 横向皴笔，章节卡时下半屏也不空
  function ground(g) {
    var grd = g.createLinearGradient(0, 552, 0, 864);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, skin === 'paper' ? 'rgba(90,74,48,.28)' : 'rgba(0,0,0,.46)');
    g.fillStyle = grd; g.fillRect(0, 552, 480, 312);
    g.strokeStyle = C.line; g.globalAlpha = .15; g.lineWidth = 1.5;
    for (var i = 0; i < 5; i++) {
      g.beginPath(); g.moveTo(-20, 636 + i * 46);
      g.quadraticCurveTo(240, 614 + i * 46, 500, 650 + i * 46); g.stroke();
    }
    g.globalAlpha = 1;
  }

  function bake(key) {
    var c = D.createElement('canvas'); c.width = 480 * CSPR; c.height = 864 * CSPR;
    var g = c.getContext('2d');
    g.setTransform(CSPR, 0, 0, CSPR, 0, 0);   // 以下所有笔法仍写 480×864 逻辑坐标
    var grd = g.createLinearGradient(0, 0, 0, 864);
    grd.addColorStop(0, C.sky); grd.addColorStop(.48, C.paper); grd.addColorStop(1, C.paper);
    g.fillStyle = grd; g.fillRect(0, 0, 480, 864);
    skyMark(g);

    if (key === 'village') {
      ridge(g, 350, 92, C.far, 7); ridge(g, 452, 68, C.mid, 19); ridge(g, 540, 44, C.near, 31, 20);
      house(g, 74, 468, 92, 66); house(g, 196, 490, 66, 48); house(g, 300, 476, 104, 60);
      pine(g, 44, 556, 1.15); pine(g, 438, 540, .85);
      g.strokeStyle = C.line; g.globalAlpha = .22; g.lineWidth = 2;
      for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, 600 + i * 22); g.bezierCurveTo(160, 588 + i * 22, 320, 616 + i * 22, 480, 596 + i * 22); g.stroke(); }
      g.globalAlpha = 1; mist(g, 300, 130, .45); titleSeal(g, '青牛');
    } else if (key === 'gate') {
      ridge(g, 330, 108, C.far, 11); ridge(g, 470, 74, C.mid, 23);
      // 石阶
      g.fillStyle = C.near; g.globalAlpha = .55;
      for (var s = 0; s < 6; s++) g.fillRect(96 - s * 8, 596 + s * 26, 288 + s * 16, 12);
      g.globalAlpha = 1;
      // 牌坊
      g.fillStyle = C.wood; g.fillRect(126, 300, 22, 300); g.fillRect(332, 300, 22, 300);
      g.fillRect(104, 288, 272, 24); g.fillRect(96, 336, 288, 12);
      g.fillStyle = C.gold; g.globalAlpha = .5; g.fillRect(196, 344, 88, 40); g.globalAlpha = 1;
      g.strokeStyle = C.line; g.globalAlpha = .4; g.strokeRect(196, 344, 88, 40); g.globalAlpha = 1;
      g.fillStyle = C.ink; g.font = '22px KaiTi, serif'; g.textAlign = 'center'; g.fillText('七玄門', 240, 373); g.textAlign = 'left';
      pine(g, 52, 578, 1.3); pine(g, 430, 566, 1.0);
      mist(g, 420, 150, .4); titleSeal(g, '七玄');
    } else if (key === 'trial') {
      ridge(g, 344, 60, C.far, 13);
      g.fillStyle = C.mid; g.globalAlpha = .5; g.fillRect(0, 520, 480, 344); g.globalAlpha = 1;
      // 石锁原画在 y=470/486，正好被两位人物立绘（y≈450-630）整块挡住；
      // 上移到人物头顶上方，并按皮给高对比描边，墨皮下 C.wood 与地面同色的问题一并解决。
      var stone = skin === 'paper' ? 'rgba(74,62,42,.72)' : 'rgba(206,216,206,.40)';
      function lock(x, y, s) {
        g.fillStyle = C.wood; g.fillRect(x - 34 * s, y, 68 * s, 46 * s);
        g.strokeStyle = stone; g.lineWidth = 3 * s; g.globalAlpha = .85;
        g.strokeRect(x - 34 * s, y, 68 * s, 46 * s);
        g.beginPath(); g.arc(x, y, 26 * s, Math.PI, 0); g.stroke(); g.globalAlpha = 1;
      }
      lock(120, 348, 1.0); lock(352, 352, .78);
      g.strokeStyle = C.line; g.globalAlpha = .2; g.lineWidth = 2;
      for (var k = 0; k < 5; k++) { g.beginPath(); g.moveTo(0, 580 + k * 46); g.lineTo(480, 566 + k * 46); g.stroke(); }
      g.globalAlpha = 1; mist(g, 300, 110, .35); titleSeal(g, '入門');
    } else if (key === 'hut') {
      g.fillStyle = C.near; g.globalAlpha = .6; g.fillRect(0, 0, 480, 864); g.globalAlpha = 1;
      // 屋檐与门
      g.fillStyle = C.wood; g.fillRect(60, 250, 360, 18);
      g.beginPath(); g.moveTo(40, 250); g.lineTo(240, 196); g.lineTo(440, 250); g.closePath(); g.fill();
      g.fillRect(92, 268, 26, 330); g.fillRect(362, 268, 26, 330);
      // 窗光
      var lg = g.createRadialGradient(240, 400, 10, 240, 400, 180);
      lg.addColorStop(0, C.gold); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = .22; g.fillStyle = lg; g.fillRect(60, 220, 360, 400); g.globalAlpha = 1;
      // 窗光：原来是一块 180x220 的纯色矩形，像个贴片/关着的门板；
      // 改成半透明渐变 + 窗棂格线，让屋内层次透出来。
      var wg = g.createLinearGradient(150, 330, 330, 550);
      wg.addColorStop(0, skin === 'paper' ? 'rgba(255,250,232,.34)' : 'rgba(200,214,210,.12)');
      wg.addColorStop(1, skin === 'paper' ? 'rgba(120,100,70,.20)' : 'rgba(10,14,20,.30)');
      g.fillStyle = wg; g.fillRect(150, 330, 180, 220);
      g.strokeStyle = C.line; g.globalAlpha = .5; g.lineWidth = 3;
      g.strokeRect(150, 330, 180, 220);
      g.globalAlpha = .34; g.lineWidth = 2;
      g.beginPath(); g.moveTo(240, 330); g.lineTo(240, 550); g.moveTo(150, 440); g.lineTo(330, 440); g.stroke();
      g.globalAlpha = 1;
      // 药架
      for (var sh = 0; sh < 3; sh++) { g.fillStyle = C.wood; g.fillRect(60, 400 + sh * 54, 72, 8); }
      g.fillStyle = C.red; g.globalAlpha = .5;
      for (var b = 0; b < 6; b++) g.fillRect(70 + b * 11, 382, 7, 18);
      g.globalAlpha = 1; mist(g, 500, 180, .3); titleSeal(g, '藥廬');
    } else if (key === 'hill') {
      ridge(g, 300, 120, C.far, 5); ridge(g, 400, 96, C.mid, 17); ridge(g, 500, 70, C.near, 29, 22);
      // 山径
      g.beginPath(); g.moveTo(300, 864); g.bezierCurveTo(250, 720, 330, 640, 214, 520);
      g.strokeStyle = C.paper; g.globalAlpha = .35; g.lineWidth = 22; g.lineCap = 'round'; g.stroke(); g.globalAlpha = 1;
      // 两个背药篓的小人
      function walker(x, y, s) {
        g.fillStyle = C.wood;
        g.beginPath(); g.ellipse(x, y, 11 * s, 15 * s, 0, 0, Math.PI * 2); g.fill();
        g.fillRect(x - 9 * s, y + 12 * s, 18 * s, 30 * s);
        g.fillRect(x - 15 * s, y - 2 * s, 8 * s, 20 * s);
      }
      walker(232, 536, 1); walker(268, 552, .86);
      pine(g, 74, 590, 1.2); pine(g, 412, 570, .9);
      mist(g, 250, 170, .48); titleSeal(g, '後山');
    } else if (key === 'forest') {
      // 后山晨雾：三层远山 + 一排高对比近松。
      // 不能用 pine()：它拿 C.mid / C.near 画，墨皮下与背景同色，松林会整片消失。
      ridge(g, 320, 108, C.far, 3); ridge(g, 420, 82, C.mid, 23); ridge(g, 520, 56, C.near, 41, 18);
      var needle = skin === 'paper' ? 'rgba(58,48,30,.66)' : 'rgba(196,208,200,.40)';
      var trunk  = skin === 'paper' ? 'rgba(58,48,30,.50)' : 'rgba(206,216,206,.26)';
      function bpine(px, py, ps) {
        g.strokeStyle = trunk; g.lineWidth = 5 * ps;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px - 3 * ps, py - 78 * ps); g.stroke();
        g.fillStyle = needle;
        for (var pi = 0; pi < 4; pi++) {
          var pyy = py - (38 + pi * 22) * ps, pww = (40 - pi * 9) * ps;
          g.beginPath(); g.ellipse(px, pyy, pww, 10 * ps, 0, 0, Math.PI * 2); g.fill();
        }
      }
      bpine(46, 646, 1.5); bpine(132, 608, 1.1); bpine(358, 614, 1.25); bpine(444, 650, 1.55);
      g.strokeStyle = C.line; g.globalAlpha = .18; g.lineWidth = 2;
      for (var fi = 0; fi < 5; fi++) { g.beginPath(); g.moveTo(0, 620 + fi * 34); g.bezierCurveTo(150, 606 + fi * 34, 330, 636 + fi * 34, 480, 614 + fi * 34); g.stroke(); }
      g.globalAlpha = 1; mist(g, 280, 210, .55); mist(g, 500, 150, .35); titleSeal(g, '後山');
    } else if (key === 'fall') {
      // 赤水峰瀑布：岩壁按皮给对比色 + 分层皴笔，水帘上窄下宽带飞白。
      // 潭 / 涟漪 / 水雾原本画在 y=690-720，全落进 #subBox（top=628）被字幕吃掉；
      // 一律收进 y<610，并把「顶水冲练」的小剪影放进水帘，呼应本拍台词。
      ridge(g, 300, 96, C.far, 17);
      var cliff  = skin === 'paper' ? 'rgba(74,62,42,.78)' : 'rgba(28,34,42,.92)';
      var cliff2 = skin === 'paper' ? 'rgba(120,104,76,.42)' : 'rgba(150,166,176,.16)';
      g.fillStyle = cliff;
      g.beginPath(); g.moveTo(0, 232); g.lineTo(158, 214); g.lineTo(180, 420); g.lineTo(162, 616); g.lineTo(0, 636); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(480, 220); g.lineTo(322, 208); g.lineTo(300, 420); g.lineTo(318, 616); g.lineTo(480, 632); g.closePath(); g.fill();
      g.fillStyle = cliff2;
      g.beginPath(); g.moveTo(0, 300); g.lineTo(150, 282); g.lineTo(168, 400); g.lineTo(0, 424); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(480, 292); g.lineTo(330, 276); g.lineTo(312, 400); g.lineTo(480, 418); g.closePath(); g.fill();
      g.strokeStyle = C.line; g.globalAlpha = .30; g.lineWidth = 2;
      for (var ri = 0; ri < 7; ri++) {
        g.beginPath(); g.moveTo(8, 286 + ri * 48); g.lineTo(124 + (ri % 2) * 24, 268 + ri * 48); g.stroke();
        g.beginPath(); g.moveTo(472, 278 + ri * 48); g.lineTo(356 - (ri % 2) * 22, 262 + ri * 48); g.stroke();
      }
      g.globalAlpha = 1;
      var water  = skin === 'paper' ? 'rgba(255,253,244,.90)' : 'rgba(190,208,214,.60)';
      var water2 = skin === 'paper' ? 'rgba(176,164,132,.34)' : 'rgba(88,104,114,.34)';
      g.fillStyle = water;
      g.beginPath(); g.moveTo(168, 214); g.lineTo(312, 210); g.lineTo(326, 566); g.lineTo(154, 566); g.closePath(); g.fill();
      [[184,15],[214,7],[238,22],[272,9],[296,14]].forEach(function (f) {
        g.fillStyle = water2; g.fillRect(f[0], 222, f[1], 336);
      });
      // 张铁于瀑布底结跏趺坐、顶水冲练：坐姿剪影取代原先悬在水帘中段、上举双臂的 Y 形。
      // 先铺潭面，再让人物坐在潭中磐石上；水帘自两侧落到潭里，头顶补散开的飞白与一圈静气光晕。
      // 台词仍是原著「顶着水冲」，只改画面取境，不动 MAP_STORIES。
      var body = skin === 'paper' ? 'rgba(58,48,30,.76)' : 'rgba(10,16,22,.84)';
      var rim  = skin === 'paper' ? 'rgba(255,251,238,.72)' : 'rgba(196,214,220,.46)';
      // 潭 + 涟漪：全部落在字幕框上方（y<610）
      g.fillStyle = C.mid; g.globalAlpha = .85;
      g.beginPath(); g.ellipse(240, 572, 128, 26, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = water; g.globalAlpha = .60; g.lineWidth = 2;
      for (var wi2 = 0; wi2 < 3; wi2++) { g.beginPath(); g.ellipse(240, 572, 40 + wi2 * 36, 8 + wi2 * 5, 0, 0, Math.PI * 2); g.stroke(); }
      g.globalAlpha = 1;
      // 静气光晕：墨皮/纸皮各给对比色，避免同色糊进水帘
      var hg = g.createRadialGradient(240, 528, 6, 240, 528, 78);
      hg.addColorStop(0, skin === 'paper' ? 'rgba(255,252,238,.42)' : 'rgba(186,210,216,.24)');
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = hg; g.fillRect(162, 450, 156, 156);
      // 潭中磐石：给坐姿一个落点，不再悬空
      g.fillStyle = body; g.globalAlpha = .72;
      g.beginPath(); g.ellipse(240, 560, 44, 10, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = rim; g.globalAlpha = .65; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(240, 557, 44, 8, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke(); g.globalAlpha = 1;
      // 结跏趺坐：道髻 + 头 + 上窄下宽的坐身 + 盘腿横椭圆 + 双手搭膝（无上举笔画）
      g.fillStyle = body;
      g.beginPath(); g.ellipse(240, 498, 4, 3, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(240, 508, 10, 11, 0, 0, Math.PI * 2); g.fill();
      g.beginPath();
      g.moveTo(231, 520); g.lineTo(249, 520);
      g.quadraticCurveTo(254, 534, 256, 546); g.lineTo(224, 546);
      g.quadraticCurveTo(226, 534, 231, 520); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(240, 550, 30, 10, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = body; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(231, 524); g.quadraticCurveTo(220, 536, 214, 548);
      g.moveTo(249, 524); g.quadraticCurveTo(260, 536, 266, 548);
      g.stroke(); g.lineCap = 'butt';
      g.strokeStyle = rim; g.globalAlpha = .5; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(224, 551); g.quadraticCurveTo(240, 558, 256, 551); g.stroke(); g.globalAlpha = 1;
      // 水帘本身已直落到人物头顶，不再补散水笔画：对称斜线会读成举臂，短竖线像天线，都去掉。
      mist(g, 520, 110, .45); titleSeal(g, '赤水');
    } else if (key === 'herb') {
      // 神手谷药圃：田垄 + 药苗 + 亮色药架（墨皮下 C.wood 会没进背景，这里另给对比色）
      ridge(g, 340, 70, C.far, 29);
      g.fillStyle = C.mid; g.globalAlpha = .45; g.fillRect(0, 500, 480, 364); g.globalAlpha = 1;
      g.strokeStyle = C.line; g.globalAlpha = .3; g.lineWidth = 2;
      for (var hi = 0; hi < 6; hi++) { g.beginPath(); g.moveTo(0, 540 + hi * 52); g.bezierCurveTo(160, 528 + hi * 52, 320, 552 + hi * 52, 480, 536 + hi * 52); g.stroke(); }
      g.globalAlpha = 1;
      for (var hj = 0; hj < 7; hj++) {
        var hx = 42 + hj * 66, hy = 536 + (hj % 2) * 46;
        g.fillStyle = C.near; g.fillRect(hx - 3, hy - 16, 6, 20);
        g.fillStyle = C.gold; g.globalAlpha = .52;
        g.beginPath(); g.ellipse(hx, hy - 20, 9, 6, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      }
      var hb = skin === 'paper' ? 'rgba(74,62,42,.62)' : 'rgba(206,216,206,.30)';
      g.fillStyle = hb;
      g.fillRect(346, 316, 7, 150); g.fillRect(438, 316, 7, 150);
      g.fillRect(342, 344, 100, 8); g.fillRect(342, 392, 100, 8); g.fillRect(342, 440, 100, 8);
      g.fillStyle = C.gold; g.globalAlpha = .45;
      for (var hj2 = 0; hj2 < 6; hj2++) g.fillRect(352 + hj2 * 15, 330, 9, 14);
      g.globalAlpha = 1;
      house(g, 40, 430, 88, 60);
      mist(g, 260, 160, .4); titleSeal(g, '藥圃');
    } else if (key === 'cave') {
      // 山涧石缝：岩壁分三层 + 皴笔，天光带上亮下渐隐（原来是一整条纯色矩形贯到 864）。
      // 缝底碎石与那点青绿（掌天瓶伏笔，瓶由 hs_clue 交代）原在 y=660-742，全被字幕吃掉；上移到 540-600。
      ridge(g, 380, 80, C.far, 37);
      var rock  = skin === 'paper' ? 'rgba(74,62,42,.78)' : 'rgba(8,11,16,.88)';
      var rock2 = skin === 'paper' ? 'rgba(120,104,76,.40)' : 'rgba(74,88,98,.22)';
      var lit   = skin === 'paper' ? 'rgba(255,250,232,.70)' : 'rgba(196,210,214,.32)';
      g.fillStyle = rock;
      g.beginPath(); g.moveTo(0, 196); g.lineTo(184, 166); g.lineTo(204, 400); g.lineTo(188, 620); g.lineTo(0, 636); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(480, 184); g.lineTo(296, 160); g.lineTo(282, 400); g.lineTo(296, 620); g.lineTo(480, 634); g.closePath(); g.fill();
      g.fillStyle = rock2;
      g.beginPath(); g.moveTo(0, 250); g.lineTo(170, 224); g.lineTo(192, 396); g.lineTo(0, 420); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(480, 242); g.lineTo(310, 218); g.lineTo(292, 396); g.lineTo(480, 414); g.closePath(); g.fill();
      var sg = g.createLinearGradient(0, 166, 0, 616);
      sg.addColorStop(0, lit); sg.addColorStop(.72, lit); sg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sg;
      g.beginPath(); g.moveTo(184, 166); g.lineTo(296, 160); g.lineTo(286, 616); g.lineTo(192, 616); g.closePath(); g.fill();
      g.strokeStyle = C.ink; g.globalAlpha = .26; g.lineWidth = 2;
      g.beginPath(); g.moveTo(184, 166); g.lineTo(204, 400); g.lineTo(188, 616); g.stroke();
      g.beginPath(); g.moveTo(296, 160); g.lineTo(282, 400); g.lineTo(296, 616); g.stroke();
      for (var ci = 0; ci < 6; ci++) {
        g.beginPath(); g.moveTo(6, 250 + ci * 62); g.lineTo(140 - (ci % 3) * 22, 234 + ci * 62); g.stroke();
        g.beginPath(); g.moveTo(474, 240 + ci * 62); g.lineTo(340 + (ci % 3) * 20, 226 + ci * 62); g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = rock;
      [[198,556,24],[270,578,19],[226,598,16],[284,544,13]].forEach(function (s) {
        g.beginPath(); g.ellipse(s[0], s[1], s[2], s[2] * .55, 0, 0, Math.PI * 2); g.fill();
      });
      var jg = g.createRadialGradient(244, 558, 4, 244, 558, 84);
      jg.addColorStop(0, skin === 'paper' ? 'rgba(72,150,96,.80)' : 'rgba(127,214,160,.78)');
      jg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = jg; g.fillRect(160, 474, 168, 168);
      mist(g, 430, 150, .26); titleSeal(g, '山澗');
    } else if (key === 'sea') {
      // 乱星海（ch364「到处都是碧蓝的无限水色，一眼望不到头」/ ch365 巨舟）。
      // 与主画布 storyStage 的 sea 同一套口径：海是靠透视认出来的 ——
      // ①海天一亮一暗两道分界；②浪线越靠下越长越粗、间距越大（等长等距＝斑马线）；
      // ③巨舟**没有桅杆也没有帆**（原著特意写明的），靠船头前头的巨鱼拖行。
      var shz = 452;
      var sg2 = g.createLinearGradient(0, 0, 0, shz);
      sg2.addColorStop(0, skin === 'paper' ? 'rgba(206,220,222,1)' : 'rgba(13,22,32,1)');
      sg2.addColorStop(1, skin === 'paper' ? 'rgba(246,242,226,1)' : 'rgba(44,62,72,1)');
      g.fillStyle = sg2; g.fillRect(0, 0, 480, shz);
      // 日头
      var sx0 = 328, sy0 = 388;
      var sgr = g.createRadialGradient(sx0, sy0, 3, sx0, sy0, 132);
      sgr.addColorStop(0, skin === 'paper' ? 'rgba(255,252,236,.95)' : 'rgba(226,240,242,.82)');
      sgr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sgr; g.fillRect(sx0 - 132, sy0 - 132, 264, 264);
      g.fillStyle = skin === 'paper' ? 'rgba(255,253,240,1)' : 'rgba(238,248,248,1)';
      g.beginPath(); g.arc(sx0, sy0, 13, 0, 6.2832); g.fill();
      // 海
      var ow = g.createLinearGradient(0, shz, 0, 864);
      ow.addColorStop(0, skin === 'paper' ? 'rgba(152,174,170,1)' : 'rgba(26,42,56,1)');
      ow.addColorStop(0.30, skin === 'paper' ? 'rgba(104,136,140,1)' : 'rgba(19,43,59,1)');
      ow.addColorStop(1, skin === 'paper' ? 'rgba(62,90,98,1)' : 'rgba(9,25,38,1)');
      g.fillStyle = ow; g.fillRect(0, shz, 480, 864 - shz);
      // 海天分界：一亮一暗
      g.globalAlpha = .58; g.strokeStyle = skin === 'paper' ? 'rgba(255,255,250,.9)' : 'rgba(190,214,220,.8)';
      g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, shz + .8); g.lineTo(480, shz + .8); g.stroke();
      g.globalAlpha = .28; g.strokeStyle = C.ink;
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, shz + 3); g.lineTo(480, shz + 3); g.stroke();
      // 远礁
      g.globalAlpha = .32; g.fillStyle = C.mid;
      g.beginPath(); g.moveTo(48, shz + 1); g.quadraticCurveTo(62, shz - 13, 80, shz - 15);
      g.quadraticCurveTo(96, shz - 7, 108, shz + 1); g.closePath(); g.fill();
      // 浪纹：透视
      for (var wi2 = 0; wi2 < 17; wi2++) {
        var wt2 = wi2 / 16, wy2 = shz + (864 - shz) * Math.pow(wt2, 1.7);
        var len2 = 10 + wt2 * 94, step2 = len2 * (1.8 + wt2 * 1.4);
        var off2 = ((wi2 * 53) % 97) / 97;
        for (var wx3 = -off2 * step2; wx3 < 480; wx3 += step2) {
          g.globalAlpha = .10 + wt2 * .20;
          g.strokeStyle = C.ink; g.lineWidth = .8 + wt2 * 2.2;
          g.beginPath(); g.moveTo(wx3, wy2 + 1.4); g.lineTo(wx3 + len2, wy2 + 1.4); g.stroke();
          g.globalAlpha = .16 + wt2 * .32;
          g.strokeStyle = skin === 'paper' ? 'rgba(255,255,248,.95)' : 'rgba(176,204,214,.9)';
          g.lineWidth = .6 + wt2 * 1.8;
          g.beginPath(); g.moveTo(wx3, wy2); g.lineTo(wx3 + len2, wy2); g.stroke();
        }
      }
      g.globalAlpha = 1;
      // 拖鱼（在船首前头）：先画鱼，再画船，船头压在绳头上
      g.fillStyle = skin === 'paper' ? 'rgba(56,64,70,.9)' : 'rgba(8,12,18,.95)';
      for (var tf = 0; tf < 3; tf++) {
        var tfx = 176 - tf * 46, tfy = 588 + (tf % 2) * 9;
        g.beginPath();
        g.moveTo(tfx, tfy - 5);
        g.quadraticCurveTo(tfx - 26, tfy - 9, tfx - 48, tfy + 2);
        g.quadraticCurveTo(tfx - 24, tfy + 10, tfx, tfy + 5);
        g.closePath(); g.fill();
        g.globalAlpha = .44; g.strokeStyle = 'rgba(240,240,232,.85)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(tfx + 2, 570); g.lineTo(tfx - 22, tfy - 1); g.stroke();
        g.globalAlpha = 1;
      }
      // 巨舟：翘首船身 + 两层舱楼 + 一排小窗。**不许画桅杆和帆**。
      g.fillStyle = skin === 'paper' ? 'rgba(70,58,42,.94)' : 'rgba(13,17,23,.94)';
      g.beginPath();
      g.moveTo(194, 582); g.lineTo(210, 566); g.lineTo(392, 558); g.lineTo(410, 546);
      g.lineTo(410, 592); g.quadraticCurveTo(300, 630, 200, 600); g.closePath(); g.fill();
      g.fillRect(262, 512, 136, 46);
      g.fillRect(254, 505, 152, 8);
      g.fillStyle = skin === 'paper' ? 'rgba(250,232,190,.9)' : 'rgba(226,196,130,.72)';
      for (var bw3 = 0; bw3 < 5; bw3++) g.fillRect(272 + bw3 * 26, 523, 12, 8);
      g.globalAlpha = .5;
      g.strokeStyle = skin === 'paper' ? 'rgba(255,255,250,.9)' : 'rgba(200,222,226,.85)';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(198, 600); g.quadraticCurveTo(300, 632, 412, 596); g.stroke();
      g.globalAlpha = 1;
      mist(g, 300, 120, .28); titleSeal(g, '亂星');
    }
    ground(g);
    paperGrain(g, key.length * 37 + 11);
    return c;
  }

  // ===================== 人物图：直接调用主游戏 window.Sprites =====================
  // 与 js/game.js 的 NPC_FACE 一一对应：韩立→hanli、墨大夫→mo2、张铁→zhangtie。
  // js/sprites.js 是零依赖 IIFE，加载后 window.Sprites[key] 就是游戏里那张 12×14 像素精灵；
  // window.SKIN_INK = true 时其 Proxy 自动返回水墨墨版 —— 双皮直接复用游戏自己的机制。
  // quhun：曲魂（张铁尸身）在游戏精灵里早就有，映射上才不至于退回通用剪影。
  var ACTOR_SPRITE = { hanli: 'hanli', mo: 'mo2', zhangtie: 'zhangtie', quhun: 'quhun' };
  var FACE_SPRITE  = { '韩立': 'hanli', '墨大夫': 'mo2', '张铁': 'zhangtie' };
  function gameSprite(key) {
    try { var s = window.Sprites && window.Sprites[key]; return (s && s.width > 0) ? s : null; }
    catch (e) { return null; }
  }

  // 下面是旧的程序化水墨剪影，仅在精灵表没加载成功时兜底，画面不至于开天窗。
  var ACTOR_STYLE = {
    hanli:    { robe:'#5b6b70', trim:'#9fb4ae', hair:'#1d2126', skin:'#d9c7a8', tall:1.00, size:1.00 },
    mo:       { robe:'#3a3330', trim:'#8c7a5e', hair:'#20201f', skin:'#c9b797', tall:1.10, size:1.06 },
    zhangtie: { robe:'#6a5741', trim:'#a8916c', hair:'#242019', skin:'#cdb28c', tall:1.04, size:1.05 }
  };
  function bakeActorFallback(kind) {
    var st = ACTOR_STYLE[kind];
    var c = D.createElement('canvas'); c.width = 190 * CSPR; c.height = 320 * CSPR;
    var g = c.getContext('2d');
    g.setTransform(CSPR, 0, 0, CSPR, 0, 0);
    var s = st.size, cx = 95, base = 302, top = base - 232 * st.tall * s;
    // 袍身
    g.beginPath();
    g.moveTo(cx - 40 * s, top + 62 * s);
    g.quadraticCurveTo(cx - 62 * s, base - 30, cx - 66 * s, base);
    g.lineTo(cx + 66 * s, base);
    g.quadraticCurveTo(cx + 62 * s, base - 30, cx + 40 * s, top + 62 * s);
    g.closePath();
    g.fillStyle = st.robe; g.globalAlpha = .94; g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.globalAlpha = .28; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
    // 衣纹
    g.strokeStyle = st.trim; g.globalAlpha = .38; g.lineWidth = 2;
    for (var i = 0; i < 4; i++) {
      g.beginPath(); g.moveTo(cx - 34 * s + i * 6, top + 92 * s + i * 30);
      g.quadraticCurveTo(cx, top + 108 * s + i * 30, cx + 34 * s - i * 6, top + 92 * s + i * 30); g.stroke();
    }
    g.globalAlpha = 1;
    // 交领
    g.beginPath(); g.moveTo(cx - 26 * s, top + 62 * s); g.lineTo(cx, top + 96 * s); g.lineTo(cx + 26 * s, top + 62 * s);
    g.strokeStyle = st.trim; g.lineWidth = 4 * s; g.stroke();
    // 颈 / 头
    g.fillStyle = st.skin; g.fillRect(cx - 9 * s, top + 40 * s, 18 * s, 22 * s);
    g.beginPath(); g.ellipse(cx, top + 22 * s, 25 * s, 31 * s, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.globalAlpha = .35; g.lineWidth = 1.6; g.stroke(); g.globalAlpha = 1;
    // 发 / 冠
    g.fillStyle = st.hair;
    g.beginPath(); g.ellipse(cx, top + 2 * s, 26 * s, 18 * s, 0, Math.PI, Math.PI * 2); g.fill();
    g.fillRect(cx - 26 * s, top - 2 * s, 7 * s, 30 * s); g.fillRect(cx + 19 * s, top - 2 * s, 7 * s, 30 * s);
    if (kind === 'mo') {
      g.fillRect(cx - 12 * s, top - 22 * s, 24 * s, 22 * s);
      g.fillStyle = st.trim; g.globalAlpha = .8; g.fillRect(cx - 3 * s, top - 24 * s, 6 * s, 26 * s); g.globalAlpha = 1;
      g.strokeStyle = st.trim; g.lineWidth = 2; g.globalAlpha = .7;
      g.beginPath(); g.moveTo(cx - 8 * s, top + 42 * s); g.quadraticCurveTo(cx, top + 82 * s, cx + 8 * s, top + 42 * s); g.stroke(); g.globalAlpha = 1;
    } else {
      g.beginPath(); g.arc(cx, top - 12 * s, 9 * s, 0, Math.PI * 2); g.fill();
    }
    // 眉眼
    g.strokeStyle = skin === 'paper' ? '#1b1a14' : '#101216';
    g.fillStyle = skin === 'paper' ? '#1b1a14' : '#101216';
    g.globalAlpha = .85; g.lineWidth = 2.1;
    g.beginPath(); g.moveTo(cx - 15 * s, top + 20 * s); g.lineTo(cx - 6 * s, top + 19 * s);
    g.moveTo(cx + 6 * s, top + 19 * s); g.lineTo(cx + 15 * s, top + 20 * s); g.stroke();
    g.fillRect(cx - 9 * s, top + 22 * s, 3 * s, 3 * s); g.fillRect(cx + 6 * s, top + 22 * s, 3 * s, 3 * s);
    g.beginPath(); g.moveTo(cx - 4 * s, top + 38 * s); g.lineTo(cx + 4 * s, top + 38 * s); g.stroke();
    g.globalAlpha = 1;
    // 墨晕底
    var bg = g.createLinearGradient(0, base - 60, 0, base);
    bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, skin === 'paper' ? 'rgba(70,60,40,.22)' : 'rgba(0,0,0,.35)');
    g.fillStyle = bg; g.fillRect(0, base - 60, 190, 60);
    return c;
  }

  // 立绘真源：把游戏精灵按整数倍放大（关插值，保留游戏原本的像素颗粒）。
  // 画布尺寸、脚底基线 302、入画 / 退场动画全部沿用原样，所以时间轴与 CSS 一行都不用动。
  function bakeActor(kind) {
    var spr = gameSprite(ACTOR_SPRITE[kind]);
    if (!spr) return bakeActorFallback(kind);
    var c = D.createElement('canvas'); c.width = 190 * CSPR; c.height = 320 * CSPR;
    var g = c.getContext('2d');
    g.setTransform(CSPR, 0, 0, CSPR, 0, 0);   // 逻辑 190×320，像素小人仍是整数倍放大
    var k = Math.floor(Math.min(176 / spr.width, 250 / spr.height)) || 1;
    var w = spr.width * k, h = spr.height * k;
    var x = Math.round((190 - w) / 2), y = 302 - h;
    // 极淡墨晕，让像素小人「站」在场景里，而不是硬贴上去
    var bg = g.createLinearGradient(0, 302 - 76, 0, 302);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(1, skin === 'paper' ? 'rgba(70,60,40,.20)' : 'rgba(0,0,0,.34)');
    g.fillStyle = bg; g.fillRect(0, 302 - 76, 190, 76);
    g.imageSmoothingEnabled = false;
    g.drawImage(spr, x, y, w, h);
    return c;
  }

  // ===================== 像素小像：直接调用主游戏 12×14 精灵 =====================
  var FACES = {
    '韩立':    ['....kkkk....','...kkkkkk...','..kssssssk..','..kssssssk..','..kswsswsk..','..kssssssk..','...kssssk...','....kssk....','...rrrrrr...','..rrwwwwrr..','.rrwwwwwwrr.','.rrwwwwwwrr.','.rrrrrrrrrr.','.rr......rr.'],
    '墨大夫':  ['....kkkk....','...kkkkkk...','..kkkkkkkk..','..kssssssk..','..kswsswsk..','..kssssssk..','...kssssk...','....kssk....','...rrrrrr...','..rrwwwwrr..','.rrwwwwwwrr.','.rrwwwwwwrr.','.rrrrrrrrrr.','.rr......rr.'],
    '张铁':    ['....kkkk....','...kkkkkk...','..kssssssk..','..kssssssk..','..kswsswsk..','..kssssssk..','...kssssk...','....kssk....','...rrrrrr...','..rrwwwwrr..','.rrwwwwwwrr.','.rrwwwwwwrr.','.rrrrrrrrrr.','.rr......rr.']
  };
  function drawFaceFallback(who) {
    var cv = D.getElementById('face'), pat = FACES[who];
    if (!pat) { cv.style.display = 'none'; return; }
    cv.style.display = 'block';
    var g = cv.getContext('2d'); g.clearRect(0, 0, 12, 14);
    var col = { k:'#22252b', s:'#d9c7a8', w:'#1b1e23', r: who === '墨大夫' ? '#3a3330' : (who === '张铁' ? '#6a5741' : '#5b6b70') };
    for (var y = 0; y < pat.length; y++) for (var x = 0; x < pat[y].length; x++) {
      var ch = pat[y][x]; if (ch === '.') continue;
      g.fillStyle = col[ch] || '#555'; g.fillRect(x, y, 1, 1);
    }
  }

  // 对话名牌左侧小像：与 game.js 的 drawFace 同一口径（canvas 尺寸跟精灵走、关平滑）。
  // CSS 的 42×49 正好是 12×14 的 3.5 倍，比例不会变形。
  function drawFace(who) {
    var cv = D.getElementById('face');
    var spr = gameSprite(FACE_SPRITE[who]);
    if (!spr) { drawFaceFallback(who); return; }
    cv.style.display = 'block';
    if (cv.width !== spr.width || cv.height !== spr.height) { cv.width = spr.width; cv.height = spr.height; }
    var g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(spr, 0, 0);
  }

  // ===================== 烘焙缓存 =====================
  var sceneCache = {}, actorCache = {}, bakedGrain = null;
  var sceneOrder = [], actorOrder = [];
  // 小 LRU：场景只留最近 2 张、立绘留 4 张。过场换景本来就有墨迹转场盖着，
  // 现场重烘一张 2 倍底板不会露馅，比 10 张 2 倍底板常驻（约 66MB）稳得多。
  function cacheGet(cache, order, key, maker, keep) {
    var c = cache[key];
    if (!c) {
      c = cache[key] = maker(key);
      order.push(key);
      while (order.length > keep) {
        var old = order.shift();
        if (old !== key) delete cache[old];
      }
    }
    return c;
  }
  function getScene(key) { return cacheGet(sceneCache, sceneOrder, key, bake, 2); }
  function getActor(key) { return cacheGet(actorCache, actorOrder, key, bakeActor, 4); }
  // 舞台画布按 CSPR 扩到 960×1728，CSS 仍是 480×864（样式表写死了，不会被属性改到）；
  // 换皮 / 重播时尺寸不变就不重设，避免无谓重置上下文。
  function sizeStageCanvas() {
    var scv = D.getElementById('scene');
    if (scv && scv.width !== 480 * CSPR) { scv.width = 480 * CSPR; scv.height = 864 * CSPR; }
  }
  function rebake() {
    // 主游戏里只读全局 SKIN_INK：绝不改写，否则会污染主游戏自己的水墨/纸皮渲染。
    skin = window.SKIN_INK ? 'ink' : 'paper'; C = THEME[skin];
    sceneCache = {}; sceneOrder = []; actorCache = {}; actorOrder = [];
    sizeStageCanvas();
    // 只预热当前分镜的首景，其余按需烘；十张 2 倍底板一次烘完在手机上内存太重。
    getScene((SHOTS && SHOTS[0] && SHOTS[0].scene) || 'village');
    ['hanli','mo','zhangtie'].forEach(function (k) { getActor(k); });
    var gc = D.createElement('canvas'); gc.width = 480; gc.height = 864;
    var gg = gc.getContext('2d'), r = rnd(991);
    for (var i = 0; i < 2600; i++) {
      gg.fillStyle = r() > .5 ? '#ffffff' : '#000000';
      gg.globalAlpha = .05 + r() * .07; gg.fillRect(r() * 480, r() * 864, 1.4, 1.4);
    }
    bakedGrain = gc;
    D.getElementById('grain').getContext('2d').clearRect(0, 0, 480, 864);
    D.getElementById('grain').getContext('2d').drawImage(gc, 0, 0);
    drawBattleMock();
    if (curShot >= 0) {
      var sh = SHOTS[curShot];
      paintScene(sh, true);
      // 人物图随 SKIN_INK 换皮，重烘焙后必须重画到屏幕；
      // 只碰立绘与小像，不重设台词，避免打断正在进行的逐字播放。
      setActors(sh);
      if (sh.line && sh.line[0] !== '旁白') drawFace(sh.line[0]);
    }
  }

  // ===================== 联机战斗示意画面 =====================
  function drawBattleMock() {
    var cv = D.querySelector('#battleMock canvas'), g = cv.getContext('2d');
    g.fillStyle = '#2c3f28'; g.fillRect(0, 0, 480, 864);
    g.globalAlpha = .28; g.fillStyle = '#1d2c1b';
    for (var i = 0; i < 9; i++) g.fillRect(0, 120 + i * 80, 480, 24);
    g.globalAlpha = 1;
    // 玩家
    g.fillStyle = '#5b6b70'; g.beginPath(); g.arc(240, 560, 18, 0, Math.PI * 2); g.fill();
    // 怪
    for (var k = 0; k < 5; k++) {
      var x = 62 + k * 88, y = 260 + (k % 2) * 76;
      g.fillStyle = '#7a3b32'; g.beginPath(); g.arc(x, y, 14 + (k % 3) * 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8d4a8'; g.fillRect(x - 6, y - 3, 4, 4); g.fillRect(x + 2, y - 3, 4, 4);
    }
    g.strokeStyle = '#c9a24a'; g.lineWidth = 2; g.globalAlpha = .7;
    g.beginPath(); g.moveTo(240, 540); g.lineTo(150, 330); g.stroke(); g.globalAlpha = 1;
  }

  // ===================== 音效（WebAudio 合成，零素材） =====================
  var AC = null, muted = false, noiseBuf = null;
  function audio() {
    if (!AC) { var K = window.AudioContext || window.webkitAudioContext; if (K) AC = new K(); }
    return AC;
  }
  function noise(c) {
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }
  function sfx(kind) {
    if (muted) return;
    var c = audio(); if (!c) return;
    if (c.state === 'suspended') c.resume();
    var t = c.currentTime;
    if (kind === 'bell') {
      var o = c.createOscillator(), gg = c.createGain();
      o.type = 'sine'; o.frequency.value = 660;
      gg.gain.setValueAtTime(.0001, t); gg.gain.exponentialRampToValueAtTime(.13, t + .01);
      gg.gain.exponentialRampToValueAtTime(.0001, t + .8);
      o.connect(gg); gg.connect(c.destination); o.start(t); o.stop(t + .85); return;
    }
    var src = c.createBufferSource(), f = c.createBiquadFilter(), gg2 = c.createGain();
    src.buffer = noise(c);
    f.type = 'lowpass'; f.frequency.setValueAtTime(kind === 'unroll' ? 500 : 1100, t);
    f.frequency.exponentialRampToValueAtTime(kind === 'unroll' ? 2400 : 220, t + .35);
    gg2.gain.setValueAtTime(.0001, t);
    gg2.gain.exponentialRampToValueAtTime(kind === 'ink' ? .10 : .07, t + .02);
    gg2.gain.exponentialRampToValueAtTime(.0001, t + (kind === 'unroll' ? .55 : .30));
    src.connect(f); f.connect(gg2); gg2.connect(c.destination); src.start(t); src.stop(t + .6);
  }

  // ===================== 播放器 =====================
  var $ = function (id) { return D.getElementById(id); };
  var elScene = $('scene'), elSub = $('subBox'), elSpk = $('spk'), elTxt = $('txt');
  var elActorL = $('actorL'), elActorR = $('actorR'), elChapter = $('chapter'), elSeal = $('seal');
  var elWipe = $('wipe'), elDim = $('dim'), elShotNo = $('shotNo'), elBar = $('progress').firstElementChild;

  var t = 0, playing = false, rate = 1, mode = 'solo', curShot = -1, raf = null, lastTs = 0;
  var previewStatic = false;   // 点时间轴定点查看时显示完整台词，播放时才逐字
  var seen = false, reward = '—', replayCount = 0, frames = 0, fpsTs = 0, fps = 0, coopShown = false;

  function shotAt(time) {
    for (var i = SHOTS.length - 1; i >= 0; i--) if (time >= SHOTS[i].t) return i;
    return 0;
  }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  function paintScene(sh, force) {
    var key = sh.scene;
    if (force || elScene.dataset.scene !== key) {
      elScene.dataset.scene = key;
      var g = elScene.getContext('2d');
      g.setTransform(CSPR, 0, 0, CSPR, 0, 0);
      g.clearRect(0, 0, 480, 864);
      g.imageSmoothingEnabled = true;
      // SCENE_KEYS 只预烘那几张；后加的段用了表外的键（如 night）就按需补烘一张底板，
      // 否则取到 undefined，drawImage 直接抛错。
      g.drawImage(getScene(key), 0, 0, 480, 864);
    }
  }
  function setActors(sh) {
    var wantL = null, wantR = null;
    (sh.actors || []).forEach(function (a) { if (a[1] === 'L') wantL = a[0]; else wantR = a[0]; });
    function apply(el, want) {
      if (!want) { el.classList.remove('in'); return; }
      var cv = el.firstElementChild, g = cv.getContext('2d');
      if (cv.width !== 190 * CSPR) { cv.width = 190 * CSPR; cv.height = 320 * CSPR; }
      g.setTransform(CSPR, 0, 0, CSPR, 0, 0);
      g.clearRect(0, 0, 190, 320);
      // 演员按需烘焙：预烘的只有 hanli/mo/zhangtie，后加的段（mashibo / yuzhishi / yeshishu）
      // 若只在 act 里点名就会取到 undefined，drawImage 直接抛错。缺的在这儿补烘一次。
      g.drawImage(getActor(want), 0, 0, 190, 320);
      el.classList.add('in');
    }
    apply(elActorL, wantL); apply(elActorR, wantR);
  }
  function setLine(sh, p) {
    if (!sh.line) { elSub.style.opacity = '0'; return; }
    elSub.style.opacity = '1';
    var narration = sh.line[0] === '旁白';
    elSub.classList.toggle('narration', narration);
    if (!narration) { elSpk.textContent = sh.line[0]; drawFace(sh.line[0]); }
    var full = sh.line[1], n = full.length;
    var p2 = clamp01(p / .78);   // 切拍首帧就出字，不留空白；末尾 22% 留给读者看完整句
    elTxt.textContent = previewStatic ? full : full.slice(0, Math.floor(p2 * n));
  }
  function fireFx(name) {
    elSeal.classList.remove('on');
    if (name === 'unroll' || name === 'ink' || name === 'roll') sfx(name === 'unroll' ? 'unroll' : 'ink');
    if (name === 'seal') { elSeal.classList.add('on'); sfx('bell'); }
    if (name === 'dim') elDim.style.background = 'rgba(8,10,14,.30)';
    else elDim.style.background = 'rgba(8,10,14,0)';
    if (name === 'glow') sfx('bell');
  }
  function wipe() {
    elWipe.classList.remove('on'); void elWipe.offsetWidth; elWipe.classList.add('on');
  }

  function renderShot(idx, p, forceScene) {
    var sh = SHOTS[idx];
    if (idx !== curShot) {
      var changedScene = curShot < 0 || SHOTS[curShot].scene !== sh.scene;
      curShot = idx;
      paintScene(sh, true);
      if (changedScene && idx > 0) wipe();
      setActors(sh);
      elChapter.classList.toggle('on', sh.kind === 'chapter');
      fireFx(sh.fx);
      updateShotList();
      $('shotJson').textContent = JSON.stringify({
        id: sh.id, t: sh.t, dur: sh.dur, scene: sh.scene,
        cam: sh.cam, actors: sh.actors || [], fx: sh.fx,
        line: sh.line ? sh.line[0] + '：' + sh.line[1].slice(0, 18) + '…' : null
      }, null, 2);
      $('sShot').textContent = '#' + sh.id + ' / ' + (SHOTS.length - 1) + '  ' + (sh.label || sh.scene);
    } else if (forceScene) {
      paintScene(sh, true); setActors(sh);
    }
    var cam = sh.cam || { z: [1, 1], x: [0, 0], y: [0, 0] };
    var z = lerp(cam.z[0], cam.z[1], p) + .08;
    var x = lerp(cam.x[0], cam.x[1], p), y = lerp(cam.y[0], cam.y[1], p);
    elScene.style.transform = 'scale(' + z.toFixed(4) + ') translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    setLine(sh, p);
    elShotNo.textContent = '第 ' + (sh.id + 1) + ' 拍 / 共 ' + SHOTS.length + ' 拍';
    elBar.style.width = (t / TOTAL * 100).toFixed(2) + '%';
    $('sTime').textContent = t.toFixed(1) + ' / ' + TOTAL.toFixed(1) + 's';
  }

  function frame(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    var dt = Math.min(.05, (ts - lastTs) / 1000) * rate;
    lastTs = ts; t += dt;
    frames++;
    if (ts - fpsTs > 500) { fps = Math.round(frames * 1000 / (ts - fpsTs)); frames = 0; fpsTs = ts; $('sFps').textContent = fps + ' fps'; }
    if (t >= TOTAL) { t = TOTAL; renderShot(SHOTS.length - 1, 1); finish(); return; }
    var idx = shotAt(t), sh = SHOTS[idx];
    renderShot(idx, clamp01((t - sh.t) / sh.dur));
    raf = requestAnimationFrame(frame);
  }
  function setPlaying(v) {
    playing = v; lastTs = 0;
    $('bPlay').textContent = v ? '⏸ 暂停' : '▶ 播放';
    if (v) { if (!raf) raf = requestAnimationFrame(frame); }
    else if (raf) { cancelAnimationFrame(raf); raf = null; }
  }
  function finish() {
    setPlaying(false);
    if (!active) return;   // 自然播完 / 点跳过 / QA stop 三条路只准走一次
    active = false; host.style.display = 'none';
    var cb = onDone; onDone = null;
    if (cb) cb();
    if (mode === 'solo' && !seen) {
      seen = true; reward = '—（本图无剧情奖励）';
      $('sSeen').textContent = '演毕 · ' + curMap; $('sSeen').className = 'g';
      $('sReward').textContent = reward;
      sfx('bell');
    }
    $('hint').textContent = '演毕 · 点「↺ 重播」随时回看 ▸';
  }

  // ===================== 联机分流 =====================
  function enterCoop() {
    setPlaying(false);
    mode = 'coop'; coopShown = true;
    $('segMode').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === 'coop'); });
    $('battleMock').classList.add('on');
    elSub.style.opacity = '0';
    elChapter.classList.remove('on');
    elActorL.classList.remove('in'); elActorR.classList.remove('in');
    // 三条补偿：不写 seen / 补发奖励 / 留回看
    $('sSeen').textContent = '未写（留给单机首演）'; $('sSeen').className = 'w';
    $('sReward').textContent = '已补发 · 幂等'; $('sReward').className = 'g';
    replayCount = SHOTS.filter(function (s) { return s.line; }).length;
    $('sReplay').textContent = '+' + replayCount + ' 段可回看'; $('sReplay').className = 'g';
    $('sShot').textContent = '—（未建过场层）';
    elShotNo.textContent = '';
    $('shotJson').textContent = '// 联机：不进入 cutscene\n// showLines 未调用，Coop.sendDlg 未广播\n// onEnd 后果照走，但 storyMarkSeen 不执行\n{ "seen": false, "reward": "granted", "replay": ' + replayCount + ' }';
    $('hint').textContent = '联机模式：直接进战斗';
    updateShotList();
  }
  function enterSolo() {
    mode = 'solo'; coopShown = false;
    $('battleMock').classList.remove('on');
    $('segMode').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === 'solo'); });
    $('sReward').textContent = seen ? '—（本图无剧情奖励）' : '—';
    $('sReward').className = '';
    if (curShot >= 0) {
      var sh = SHOTS[curShot];
      $('shotJson').textContent = JSON.stringify({
        id: sh.id, t: sh.t, dur: sh.dur, scene: sh.scene, cam: sh.cam,
        actors: sh.actors || [], fx: sh.fx,
        line: sh.line ? sh.line[0] + '：' + sh.line[1].slice(0, 18) + '…' : null
      }, null, 2);
      previewStatic = true; renderShot(curShot, .4, true); updateShotList();
    }
  }

  // ===================== 控件 =====================
  function updateShotList(rebuild) {
    var box = $('shotList');
    if (rebuild) box.innerHTML = '';   // 换地图：分镜列表必须重建，否则还挂着上一张图的拍名
    if (!box.children.length) {
      SHOTS.forEach(function (sh) {
        var d = D.createElement('div');
        d.dataset.i = sh.id;
        d.innerHTML = '<span>' + sh.t.toFixed(1) + 's</span>' + (sh.label || (sh.line ? sh.line[0] + '｜' + sh.line[1].slice(0, 13) + '…' : sh.scene));
        d.addEventListener('click', function () { jump(sh.id); });
        box.appendChild(d);
      });
    }
    box.querySelectorAll('div').forEach(function (d) {
      d.classList.toggle('on', !coopShown && +d.dataset.i === curShot);
    });
  }
  // 切到某张图的分镜：换 shots / 总时长 / 章节卡 / 印章 / 拍序列表。
  // play() 每次都调，剧场回看与进图首演走同一条路，不会残留上一张图的分镜。
  function setCutscene(mapId) {
    var cs = CUTSCENES[mapId] || CUTSCENES.qixuan;
    curMap = CUTSCENES[mapId] ? mapId : 'qixuan';
    SHOTS = cs.shots; TOTAL = totalOf();
    root.querySelector('#chapter .ct').textContent = cs.title;
    root.querySelector('#chapter .cs').textContent = cs.sub;
    D.getElementById('seal').textContent = cs.seal;
    D.getElementById('bmSub').textContent = curMap + ' 剧情过场 · 联机不建层';
    updateShotList(true);
    $('sTime').textContent = '0.0 / ' + TOTAL.toFixed(1) + 's';
  }
  function jump(idx) {
    if (coopShown) enterSolo();
    setPlaying(false);
    previewStatic = true;
    t = SHOTS[idx].t + .001; curShot = -1;
    renderShot(idx, 0);
    $('hint').textContent = '剧情演出中 · 点右上角可跳过';
  }
  function start() {
    if (coopShown) enterSolo();
    previewStatic = false;
    if (t >= TOTAL - .01) { t = 0; curShot = -1; seen = false; $('sSeen').textContent = '未写'; $('sSeen').className = ''; }
    sfx('unroll'); setPlaying(true);
  }

  $('bPlay').addEventListener('click', function () { if (coopShown) enterSolo(); playing ? setPlaying(false) : start(); });
  $('bNext').addEventListener('click', function () {
    var n = Math.min(SHOTS.length - 1, (curShot < 0 ? 0 : curShot + 1)); jump(n);
  });
  $('bSkip').addEventListener('click', function () { previewStatic = false; t = TOTAL; renderShot(SHOTS.length - 1, 1); finish(); });
  $('bReplay').addEventListener('click', function () {
    if (coopShown) enterSolo();
    previewStatic = false;
    t = 0; curShot = -1; seen = false;
    $('sSeen').textContent = '未写'; $('sSeen').className = '';
    $('hint').textContent = '点击画面推进一拍 ▸';
    sfx('unroll'); renderShot(0, 0); setPlaying(true);
  });
  $('bCoop').addEventListener('click', enterCoop);
  $('stage').addEventListener('click', function () {
    if (coopShown) { enterSolo(); start(); return; }
    var n = Math.min(SHOTS.length - 1, (curShot < 0 ? 0 : curShot + 1));
    if (n === curShot && n === SHOTS.length - 1) { t = TOTAL; renderShot(n, 1); finish(); return; }
    jump(n);
  });

  function bindSeg(id, fn) {
    $(id).querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        $(id).querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on'); fn(b.dataset.v);
      });
    });
  }
  bindSeg('segMode', function (v) { v === 'coop' ? enterCoop() : enterSolo(); });
  bindSeg('segSkin', function (v) {
    skin = v; C = THEME[v]; D.body.dataset.skin = v; rebake(); sfx('ink');
  });
  bindSeg('segRate', function (v) { rate = +v; });
  bindSeg('segSfx', function (v) { muted = v === 'off'; if (!muted) sfx('bell'); });

  // ===================== 舞台自适应（同游戏 #stage 的 scale 口径） =====================
  function fit() {
    var wrap = $('stageWrap'), st = $('stage');
    // 舞台是 480x864 的定高竖屏：只按宽度缩放在矮窗口（1280x720 / 横屏 / 分屏）会把
    // 864 高的舞台顶出屏幕，字幕框和跳过按钮被裁掉。高度也要一起参与取最小缩放。
    var w = window.innerWidth, h = window.innerHeight;
    var s = Math.min(1, (w - 24) / 480, (h - 24) / 864);
    wrap.style.width = (480 * s) + 'px'; wrap.style.height = (864 * s) + 'px';
    st.style.transform = 'scale(' + s + ')';
  }
  window.addEventListener('resize', fit);
  D.addEventListener('visibilitychange', function () {
    if (D.hidden && playing) setPlaying(false);
  });

  // ===================== 启动 =====================
  rebake(); fit(); updateShotList(); renderShot(0, 0);
  $('sTime').textContent = '0.0 / ' + TOTAL.toFixed(1) + 's';
  $('sReplay').textContent = '0 段';

  // ===================== 对主游戏暴露的接口 =====================
  $('csSkipBtn').addEventListener('click', function () { finish(); });

  window.Cutscene = {
    root: root,
    host: host,
    get shots() { return SHOTS; },          // 当前分镜（随 mapId 切换），不是启动时那一份
    lines: function () { return LINES.slice(); },
    force: false,
    cutscenes: function () { return Object.keys(CUTSCENES); },
    // 洞府「剧情回顾」列表用：章节卡 / 地点 / 拍数 / 时长都从分镜表读，不在 UI 另写一份。
    meta: function (mapId) {
      var c = CUTSCENES[mapId];
      if (!c) return null;
      var sh = c.shots, last = sh[sh.length - 1];
      return { id: mapId, title: c.title, sub: c.sub, seal: c.seal,
               shots: sh.length, dur: +(last.t + last.dur).toFixed(1) };
    },
    mapId: function () { return curMap; },
    available: function () {
      if (this.force || window.__CSJ_CUTSCENE_FORCE__) return true;
      if (window.__CSJ_QA__) return false;
      if (typeof navigator !== 'undefined' && navigator.webdriver) return false;
      return true;
    },
    active: function () { return active; },
    play: function (lines, onEnd, id) {
      // id 形如 'map:qixuan' / 'replay:houshan'：分镜与台词都按 mapId 取，同源不串台。
      var mapId = (String(id || '').match(/^(?:map|replay):([A-Za-z0-9_]+)$/) || [])[1] || 'qixuan';
      setCutscene(mapId);
      applyLines(lines || (window.MAP_STORIES && window.MAP_STORIES[mapId]) || []);
      onDone = onEnd || null;
      active = true;
      mode = 'solo'; coopShown = false; seen = false;
      t = 0; curShot = -1; previewStatic = false; rate = 1;
      skin = window.SKIN_INK ? 'ink' : 'paper'; C = THEME[skin];
      D.body.dataset.skin = skin;
      root.querySelector('.csBody').dataset.skin = skin;
      host.style.display = 'block';
      $('shotNo').style.display = 'none';      // 主游戏里不露测试页的「第 N 拍」调试信息
      $('hint').textContent = '剧情演出中 · 点右上角可跳过';
      rebake(); fit(); updateShotList(); renderShot(0, 0);
      $('sTime').textContent = '0.0 / ' + TOTAL.toFixed(1) + 's';
      sfx('unroll');
      setPlaying(true);
      return true;
    },
    // 剧场回看：只播、不进地图、不写 save.seen、不动奖励（由调用方保证）。
    replay: function (mapId, onEnd) {
      return this.play((window.MAP_STORIES || {})[mapId] || [], onEnd || null, 'replay:' + mapId);
    },
    stop: function () {
      if (!active) return;
      setPlaying(false);
      active = false;
      host.style.display = 'none';
      onDone = null;
    }
  };

})();

/* 凡人·长生劫 —— StoryStage（主画布剧情层）
 *
 * 目标：不换引擎、不另起插画屏。人物就在战斗地图上按原著剧情走动、说话、做小动作；
 *       竹林 / 炼骨崖结绳 / 神手谷田园 / 赤水峰瀑布 / 石室 / 天气都是真实数据区，会挡路或改移速。
 *
 * 真源约束：
 *   - 台词只写 li，正文运行时从 window.MAP_STORIES.<mapId> 取，动画不另写一句；
 *   - 人物图读 window.Sprites，韩立仍由主画布 drawSpr 画，只是被本层临时挪位；
 *   - 世界冻结沿用 G.state==='dialog'（loop 只在 play 跑 update，render 照常跑）；
 *   - 镜头沿用 preview/camera-poc-runtime.js 验过的 render-time override：
 *     dialog 态每帧写 G.cam，主画布所有视差 / 裁剪 / 地标读者一起跟着走。
 *
 * 命令：weather / actor / say / walk / act / cam / wait / fade
 * 区域：zones[] 用相对进图时主角落点的坐标；block 真挡，speed 真改移速。
 */
(function () {
  'use strict';

  // 支线·后山废弃矿洞：剧情层与战斗层共用这一套矿口地形（mkuang / mkuang_out 两个 stage）。
  var MK_ZONES = [
    { kind: 'ground',  x: -340, y: -40,  w: 680, h: 900, speed: 0.94, name: '矿口土坡' },
    { kind: 'rockfloor', x: -340, y: 80, w: 680, h: 520, speed: 0.96, name: '矿道石地' },
    { kind: 'mist',    x: -340, y: -120, w: 680, h: 110, tint: '138,124,102', a: 0.16, name: '矿洞浮尘' },
    { kind: 'ruin',    x: 40,   y: -240, w: 300, h: 230, block: true, name: '坍塌矿口' },
    { kind: 'skylight', x: 90,  y: -250, w: 200, h: 240, a: 0.22, name: '塌口天光' },
    { kind: 'barricade', x: 70, y: -100, w: 16,  h: 120, block: true, name: '矿口木撑·左' },
    { kind: 'barricade', x: 290, y: -100, w: 16, h: 120, block: true, name: '矿口木撑·右' },
    { kind: 'boulder', x: -260, y: 90,   w: 120, h: 66,  seed: 4, name: '铁矿碎石' },
    { kind: 'boulder', x: 230,  y: 160,  w: 110, h: 62,  seed: 8, name: '矿渣堆' },
    { kind: 'stonelamp', x: 40, y: -60,  w: 36,  h: 72,  name: '矿口石灯' },
    { kind: 'stonelamp', x: 300, y: -60, w: 36,  h: 72,  name: '矿口石灯·右' },
    { kind: 'pine',    x: -430, y: -340, w: 220, h: 280, one: true, name: '矿口枯松' },
    { kind: 'reeds',   x: -340, y: 230,  w: 680, h: 90,  a: 0.18, name: '矿口荒草' }
  ];

  // 支线·灵石矿·魔道矿场：灵矿峡谷掏出的矿洞，正道突袭之后阵旗倒地、原矿成堆。
  // 收尾五句直接读 MAP_STORIES.shiku_out，不另写台词。
  var SH_ZONES = [
    { kind: 'cavern',   x: -420, y: -378, w: 1000, h: 900, ceil: 360, seed: 5, name: '灵矿矿洞' },
    { kind: 'cavefloor', x: -420, y: 22,  w: 1000, h: 820, speed: 0.95, name: '矿洞碎石地' },
    { kind: 'stalactite', x: -300, y: -430, w: 40, h: 220, name: '洞顶钟乳·左' },
    { kind: 'stalactite', x: -100, y: -452, w: 34, h: 180, name: '洞顶钟乳·中' },
    { kind: 'stalactite', x: 240,  y: -440, w: 44, h: 250, name: '洞顶钟乳·右' },
    { kind: 'ruin',     x: 60,   y: -220, w: 300, h: 230, block: true, name: '坍塌矿道' },
    { kind: 'skylight', x: 100,  y: -230, w: 220, h: 230, a: 0.16, name: '塌口微光' },
    { kind: 'stonelamp', x: -110, y: -40, w: 36, h: 72, name: '月光石灯·左' },
    { kind: 'stonelamp', x: 150,  y: -50, w: 36, h: 72, name: '月光石灯·右' },
    { kind: 'banner',   x: -190, y: -150, w: 56, h: 180, broken: true, dark: true, name: '倒下的魔道阵旗·左' },
    { kind: 'banner',   x: 180,  y: -160, w: 54, h: 176, broken: true, dark: true, name: '折断的旗杆·右' },
    { kind: 'boulder',  x: -250, y: 90,  w: 120, h: 66, seed: 4,  name: '原矿堆·左' },
    { kind: 'boulder',  x: 120,  y: 150, w: 120, h: 66, seed: 8,  name: '原矿堆·右' },
    { kind: 'crate',    x: -170, y: 60,  w: 86,  h: 36, name: '散落的矿石筐' },
    { kind: 'mist',     x: -420, y: 60,  w: 1000, h: 170, tint: '132,124,110', a: 0.12, name: '矿尘' }
  ];

  // 支线·越国京城皇宫：皇城底下的地宫，黑煞教在此血祭，教主就是越皇。
  // 收尾七句直接读 MAP_STORIES.heisha_out；原著决战在皇城小竹林，本图按地图设定落在地宫。
  var HE_ZONES = [
    { kind: 'wall',      x: -420, y: -378, w: 1000, h: 470, name: '地宫石壁' },
    { kind: 'floor',     x: -420, y: 60,   w: 1000, h: 800, speed: 0.96, name: '地宫石砖' },
    { kind: 'ruin',      x: -420, y: -280, w: 250,  h: 260, block: true, name: '塌了半边的宫墙' },
    { kind: 'post',      x: -210, y: -90,  w: 26,   h: 150, name: '盘龙柱·左' },
    { kind: 'post',      x: 180,  y: -90,  w: 26,   h: 150, name: '盘龙柱·右' },
    { kind: 'banner',    x: -160, y: -210, w: 50,   h: 190, red: true, name: '血幡·左' },
    { kind: 'banner',    x: 150,  y: -210, w: 50,   h: 190, red: true, name: '血幡·右' },
    { kind: 'bloodpool', x: -220, y: 100,  w: 440,  h: 130, a: 0.9,  name: '阵眼血水' },
    { kind: 'blooddome', x: -180, y: -70,  w: 340,  h: 240, a: 0.85, name: '颠倒五行阵·血罩' },
    { kind: 'candle',    x: -260, y: 62,   w: 100,  h: 30,  name: '白烛·左' },
    { kind: 'candle',    x: 120,  y: 62,   w: 90,   h: 28,  name: '白烛·右' },
    { kind: 'boulder',   x: -350, y: 180,  w: 110,  h: 60,  seed: 7,  name: '断石·左' },
    { kind: 'boulder',   x: 150,  y: 190,  w: 120,  h: 66,  seed: 12, name: '断石·右' },
    { kind: 'mist',      x: -420, y: 60,   w: 1000, h: 180, tint: '120,40,40', a: 0.10, name: '血气' }
  ];

  // 支线·元武国付家：辛如音临终托付的旧诺，付家嫡系灭门、外堡未动。
  // 收尾五句直接读 MAP_STORIES.fujia_out。
  var FJ_ZONES = [
    { kind: 'rampart',  x: -420, y: -350, w: 1000, h: 400, name: '付家内堡墙' },
    { kind: 'ground',   x: -420, y: 50,   w: 1000, h: 820, speed: 0.96, lit: 0.92, name: '内堡石地' },
    { kind: 'ruin',     x: 120,  y: -250, w: 260,  h: 240, block: true, name: '烧塌的阁楼' },
    { kind: 'pine',     x: -390, y: -280, w: 180,  h: 230, one: true, name: '堡后老树' },
    { kind: 'banner',   x: -170, y: -200, w: 52,   h: 190, broken: true, red: true, name: '付家断旗' },
    { kind: 'bloodpool', x: -230, y: 120, w: 260,  h: 85,  a: 0.6, name: '院内血迹·左' },
    { kind: 'bloodpool', x: 40,   y: 150, w: 220,  h: 72,  a: 0.5, name: '院内血迹·右' },
    { kind: 'table',    x: -70,  y: 50,   w: 100,  h: 36,  block: true, name: '石桌' },
    { kind: 'boulder',  x: 250,  y: 170,  w: 110,  h: 56,  seed: 6, name: '塌下的砖石' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 180, tint: '96,88,80', a: 0.14, name: '余烟' }
  ];

  // 乱星海·六连殿出海：外海捕妖之后，古长老倒在甲板上，混元钵滚在脚边。
  // 收尾四句直接读 MAP_STORIES.liulian_out。
  var LL_ZONES = [
    { kind: 'sea',     x: -420, y: -378, w: 1000, h: 1060, horizon: 0.24, lit: 1, name: '乱星海外海' },
    { kind: 'dock',    x: -420, y: 60,   w: 1000, h: 820, speed: 0.96, name: '海船甲板' },
    { kind: 'boulder', x: -360, y: 110,  w: 150,  h: 76,  seed: 9,  name: '压舱礁石' },
    { kind: 'crate',   x: -160, y: 66,   w: 84,   h: 36,  name: '渔具筐' },
    { kind: 'bloodpool', x: 40,  y: 140,  w: 240,  h: 76,  a: 0.7, name: '甲板上的血' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 160, tint: '214,224,230', a: 0.08, name: '贴海白雾' }
  ];

  // 乱星海·凝翠岛外海：红瑚岛环心孤礁，霓裳草催到百年展叶，妖丹堆在石台上。
  // 收尾四句直接读 MAP_STORIES.ningcui_out。
  var NC_ZONES = [
    { kind: 'sea',     x: -420, y: -378, w: 1000, h: 1060, horizon: 0.30, lit: 1, name: '凝翠岛外海' },
    { kind: 'ground',  x: -420, y: 50,   w: 1000, h: 820, speed: 0.95, lit: 0.95, name: '红瑚岛暗红沙地' },
    { kind: 'boulder', x: -330, y: 90,   w: 140,  h: 76,  seed: 5,  name: '珊瑚礁·左' },
    { kind: 'boulder', x: 200,  y: 120,  w: 150,  h: 80,  seed: 10, name: '珊瑚礁·右' },
    { kind: 'boulder', x: 50,   y: 20,   w: 120,  h: 70,  seed: 7,  name: '环心孤礁' },
    { kind: 'reeds',   x: 20,   y: 50,   w: 60,   h: 60,  a: 0.9, col: 'rgba(214,232,220,.85)', name: '十三叶霓裳草' },
    { kind: 'banner',  x: -220, y: -120, w: 52,   h: 180, dark: true, name: '颠倒五行阵阵旗' },
    { kind: 'banner',  x: 180,  y: -130, w: 52,   h: 180, dark: true, name: '天风狂烈阵阵旗' },
    { kind: 'table',   x: -90,  y: 80,   w: 110,  h: 36,  block: true, name: '堆妖丹的石台' },
    { kind: 'bloodpool', x: 120, y: 150, w: 180,  h: 60,  a: 0.45, name: '妖血' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 160, tint: '150,80,70', a: 0.16, name: '暗红沙尘' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '160,88,58', bot: '38,26,22', name: '暮色压海' }
  ];

  // 乱星海·天星城：租来的洞府，颠倒五行阵护府，雪灵水与天火液备齐，闭死关。
  // 开场四句直接读 MAP_STORIES.jiedan。
  var JD_ZONES = [
    { kind: 'cavern',   x: -420, y: -378, w: 1000, h: 900, ceil: 300, seed: 7, name: '租来的石室' },
    { kind: 'rockfloor', x: -420, y: 20,  w: 1000, h: 820, speed: 0.96, name: '石室地面' },
    { kind: 'stoneDoor', x: 120, y: -170, w: 160,  h: 250, pale: true, name: '石门' },
    { kind: 'wardome',  x: -250, y: -120, w: 500,  h: 330, five: true, a: 0.9, name: '颠倒五行阵' },
    { kind: 'stonelamp', x: -280, y: -40, w: 36,   h: 72,  name: '石灯·左' },
    { kind: 'stonelamp', x: 260,  y: -40, w: 36,   h: 72,  name: '石灯·右' },
    { kind: 'table',    x: -90,  y: 80,   w: 100,  h: 34,  block: true, name: '石桌' },
    { kind: 'boulder',  x: -330, y: 110,  w: 120,  h: 64,  seed: 3, name: '石墩' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 150, tint: '120,140,120', a: 0.10, name: '石室寒气' }
  ];

  // 乱星海·妙音门内海水寨：紫灵推货单、极阴岛吞货、天雷竹作名义长老的聘礼。
  // 开场九句直接读 MAP_STORIES.miaoyin。
  var MY_ZONES = [
    { kind: 'sea',     x: -420, y: -378, w: 1000, h: 1060, horizon: 0.28, lit: 1, name: '内海水面' },
    { kind: 'dock',    x: -420, y: 60,   w: 1000, h: 820, speed: 0.96, name: '水寨木排' },
    { kind: 'shed',    x: -260, y: -250, w: 230,  h: 240, block: true, name: '水寨木屋' },
    { kind: 'bamboo',  x: 120,  y: -260, w: 100,  h: 320, speed: 0.82, name: '一截天雷竹' },
    { kind: 'post',    x: -260, y: 80,   w: 26,   h: 120, name: '水寨木桩' },
    { kind: 'stonelamp', x: -250, y: -40, w: 36,  h: 72,  name: '水寨石灯·左' },
    { kind: 'stonelamp', x: 150,  y: -40, w: 36,  h: 72,  name: '水寨石灯·右' },
    { kind: 'banner',  x: 60,   y: -200, w: 52,   h: 180, red: true, name: '妙音门旗' },
    { kind: 'stall',   x: 120,  y: 150,  w: 90,   h: 56,  block: true, name: '货栈木架' },
    { kind: 'table',   x: -90,  y: 80,   w: 110,  h: 36,  block: true, name: '货单木桌' },
    { kind: 'crate',   x: -220, y: 70,   w: 80,   h: 34,  name: '没收的货箱' },
    { kind: 'crate',   x: 210,  y: 100,  w: 80,   h: 34,  name: '待发的货箱' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 160, tint: '200,220,230', a: 0.08, name: '内海薄雾' }
  ];

  // 乱星海·天星城外街：青竹小轩一间铺面，前头卖符箓法器，后院埋着天雷竹。
  // 开场八句直接读 MAP_STORIES.qingzhu。
  var QZ_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, name: '天星城外街' },
    { kind: 'paved',   x: -420, y: 20,   w: 1000, h: 820,  speed: 0.99, name: '外街青石' },
    { kind: 'wall',    x: -420, y: -378, w: 1000, h: 390,  name: '临街砖墙' },
    { kind: 'shed',    x: -180, y: -210, w: 250,  h: 100,  name: '青竹小轩铺面' },
    { kind: 'banner',  x: -20,  y: -255, w: 46,   h: 160,  red: true, name: '青竹小轩招子' },
    { kind: 'table',   x: -220, y: 70,   w: 130,  h: 40,   block: true, name: '铺面柜台' },
    { kind: 'stall',   x: 60,   y: 115,  w: 90,   h: 56,   block: true, name: '符箓货架' },
    { kind: 'crate',   x: -70,  y: 190,  w: 90,   h: 34,   name: '法器木箱' },
    { kind: 'crate',   x: 130,  y: 190,  w: 80,   h: 34,   name: '待发的货箱' },
    { kind: 'bamboo',  x: 150,  y: -120, w: 90,   h: 260,  speed: 0.84, name: '后院金雷竹' },
    { kind: 'reeds',   x: 145,  y: 30,   w: 100,  h: 110,  a: 0.85, col: 'rgba(196,224,158,.85)', name: '金雷竹新叶' },
    { kind: 'lamp',    x: -220, y: -160, w: 220,  h: 60,   name: '檐下挂灯' },
    { kind: 'herb',    x: -40,  y: 150,  w: 80,   h: 30,   name: '丹房药圃' },
    { kind: 'stonelamp', x: -120, y: -40, w: 36,  h: 72,   name: '街口石灯·左' },
    { kind: 'stonelamp', x: 120,  y: -30, w: 36,  h: 72,   name: '街口石灯·右' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 160,  tint: '150,140,120', a: 0.08, name: '街面浮尘' }
  ];

  // 乱星海·外星海雾中岛：礁石底下凿三间石室，玄阴经、补天丹、噬金虫都在这一间屋里。
  // 开场八句直接读 MAP_STORIES.wuzhong。
  var WZ_ZONES = [
    { kind: 'sea',      x: -420, y: -378, w: 1000, h: 1060, horizon: 0.30, lit: 0.95, name: '外星海' },
    { kind: 'ground',   x: -420, y: 30,  w: 1000, h: 850,  speed: 0.96, lit: 0.88, name: '雾岛礁石滩' },
    { kind: 'ruin',     x: -300, y: -290, w: 300,  h: 260,  block: true, name: '礁下石室口' },
    { kind: 'boulder',  x: -340, y: 60,   w: 150,  h: 80,   seed: 5,  name: '礁岩·左' },
    { kind: 'boulder',  x: 210,  y: 90,   w: 160,  h: 84,   seed: 9,  name: '礁岩·右' },
    { kind: 'boulder',  x: 60,   y: -60,  w: 120,  h: 66,   seed: 3,  name: '堵门的礁石' },
    { kind: 'table',    x: -80,  y: 70,   w: 120,  h: 38,   block: true, name: '石桌' },
    { kind: 'crate',    x: 150,  y: 80,   w: 80,   h: 34,   name: '药箱' },
    { kind: 'stonelamp', x: -260, y: -10, w: 36,  h: 72,   name: '石室灯·左' },
    { kind: 'stonelamp', x: 220,  y: -10, w: 36,  h: 72,   name: '石室灯·右' },
    { kind: 'beastshadow', x: 130, y: -220, w: 200, h: 230, a: 0.50, hidden: true, name: '雾中妖影' },
    { kind: 'reeds',    x: -420, y: 230,  w: 1000, h: 100, a: 0.32, name: '礁上荒草' },
    { kind: 'mist',     x: -420, y: -200, w: 1000, h: 320, tint: '205,214,214', a: 0.30, name: '岛外浓雾' },
    { kind: 'mist',     x: -420, y: 80,   w: 1000, h: 140, tint: '196,206,208', a: 0.10, name: '贴地水汽' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.20, top: '172,182,184', bot: '46,54,54', name: '雾天压光' }
  ];

  // 乱星海·无名荒岛：元瑶布四十九盏阴灯，为死去三十年的师姐妍丽施还魂术；
  // 第二夜温天仁寻来，斗法撞碎半边礁盘，海上起了一线鬼雾。
  // 开场九句直接读 MAP_STORIES.yuanyao。
  var YY_ZONES = [
    { kind: 'sea',      x: -420, y: -378, w: 1000, h: 1060, horizon: 0.26, lit: 1, name: '荒岛外海' },
    { kind: 'ground',   x: -420, y: 30,   w: 1000, h: 850,  speed: 0.96, lit: 0.92, name: '荒岛礁盘' },
    { kind: 'boulder',  x: -360, y: 100,  w: 150,  h: 78,   seed: 7,  name: '礁盘·左' },
    { kind: 'boulder',  x: 240,  y: 90,   w: 150,  h: 80,   seed: 11, name: '礁盘·右' },
    { kind: 'boulder',  x: 40,   y: 10,   w: 120,  h: 70,   seed: 3,  name: '阵眼孤礁' },
    { kind: 'table',    x: -110, y: 70,   w: 110,  h: 36,   block: true, name: '摆灯的石案' },
    { kind: 'lamp',     x: -330, y: 60,   w: 660,  h: 22,   name: '阴灯一列' },
    { kind: 'lamp',     x: -260, y: 95,   w: 520,  h: 22,   name: '阴灯二列' },
    { kind: 'lamp',     x: -190, y: 130,  w: 380,  h: 22,   name: '阴灯三列' },
    { kind: 'lamp',     x: -120, y: 165,  w: 240,  h: 22,   name: '阴灯四列' },
    { kind: 'banner',   x: -250, y: -120, w: 46,   h: 170,  dark: true, name: '引魂阵旗·左' },
    { kind: 'banner',   x: 180,  y: -130, w: 46,   h: 170,  dark: true, name: '引魂阵旗·右' },
    { kind: 'mist',     x: -420, y: -160, w: 1000, h: 260,  tint: '198,210,218', a: 0.20, name: '海面薄雾' },
    { kind: 'mist',     x: -420, y: -140, w: 1000, h: 190,  tint: '22,24,28', a: 0.55, hidden: true, name: '海上鬼雾' }
  ];

  // 阴冥之地·鬼雾深处：绝灵之气抽干法力，六道传人死在脚边，元瑶把啼魂兽与鸣魂珠塞给他。
  // 收尾六句直接读 MAP_STORIES.yinming_out。
  var YM_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.92, lit: 0.45, name: '阴冥荒原' },
    { kind: 'boulder',  x: -360, y: 60,   w: 160,  h: 84,   seed: 4,  name: '焦黑乱石·左' },
    { kind: 'boulder',  x: 250,  y: 40,   w: 170,  h: 88,   seed: 8,  name: '焦黑乱石·右' },
    { kind: 'boulder',  x: -90,  y: -40,  w: 130,  h: 70,   seed: 6,  name: '塌下的石堆' },
    { kind: 'bloodpool', x: 150, y: 120,  w: 220,  h: 80,   a: 0.35, name: '六道传人的血' },
    { kind: 'reeds',    x: -420, y: 200,  w: 1000, h: 110,  a: 0.16, name: '枯败荒草' },
    { kind: 'mist',     x: -420, y: -378, w: 1000, h: 520,  tint: '120,132,134', a: 0.22, name: '绝灵鬼雾' },
    { kind: 'mist',     x: -420, y: 70,   w: 1000, h: 220,  tint: '96,104,106', a: 0.16, name: '贴地阴气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.30, top: '90,96,98', bot: '12,14,15', name: '绝灵压光' }
  ];

  // 天南外海·无边海：风暴把三人送出鬼雾，落在无边黑水上；往西就是天南。
  // 开场六句直接读 MAP_STORIES.bianhai。
  var BH_ZONES = [
    { kind: 'sea',     x: -420, y: -378, w: 1000, h: 1060, horizon: 0.24, isles: [0.16, 0.34, 0.71], name: '无边海·黑水' },
    { kind: 'boulder', x: -360, y: 90,   w: 150,  h: 78,   seed: 5,  name: '漂礁·左' },
    { kind: 'boulder', x: 260,  y: 110,  w: 160,  h: 82,   seed: 9,  name: '漂礁·右' },
    { kind: 'boulder', x: -30,  y: 214,  w: 130,  h: 66,   seed: 3,  name: '浮木残板' },
    { kind: 'boulder', x: 120,  y: 246,  w: 100,  h: 52,   seed: 7,  name: '断木·近' },
    { kind: 'boulder', x: -150, y: 236,  w: 90,   h: 46,   seed: 2,  name: '漂来的残板' },
    { kind: 'mist',    x: -420, y: -378, w: 1000, h: 560,  tint: '136,148,158', a: 0.24, name: '压海阴云' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 180,  tint: '200,212,218', a: 0.10, name: '贴海白雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.56, top: '38,50,64', bot: '3,6,9', name: '黑水压光' }
  ];

  // 天南·云梦山 落云宗东峰：灵气圣脉，山门石阶、外事殿、分派名册案。
  // 开场九句直接读 MAP_STORIES.luoyun。
  var LY_ZONES = [
    { kind: 'rampart',  x: -420, y: -378, w: 1000, h: 430, name: '落云宗山门墙' },
    { kind: 'paved',    x: -420, y: 40,   w: 1000, h: 830, speed: 0.98, name: '东峰石阶' },
    { kind: 'hut',      x: -290, y: -210, w: 300,  h: 230, fill: '#7a6a52', roof: '#544434', block: true, name: '外事殿' },
    { kind: 'post',     x: -300, y: -80,  w: 26,   h: 150, name: '殿前立柱·左' },
    { kind: 'post',     x: 280,  y: -80,  w: 26,   h: 150, name: '殿前立柱·右' },
    { kind: 'banner',   x: -180, y: -220, w: 50,   h: 180, red: true, name: '落云宗旗·左' },
    { kind: 'banner',   x: 150,  y: -220, w: 50,   h: 180, red: true, name: '落云宗旗·右' },
    { kind: 'table',    x: -90,  y: 70,   w: 120,  h: 38,  block: true, name: '分派名册案' },
    { kind: 'stonelamp', x: -250, y: -40, w: 36,  h: 72,  name: '石灯·左' },
    { kind: 'stonelamp', x: 220,  y: -40, w: 36,  h: 72,  name: '石灯·右' },
    { kind: 'pine',     x: -400, y: -330, w: 190,  h: 280, one: true, name: '峰顶老松' },
    { kind: 'pine',     x: 260,  y: -310, w: 170,  h: 255, one: true, name: '东峰松' },
    { kind: 'mist',     x: -420, y: -378, w: 1000, h: 480, tint: '190,204,206', a: 0.20, name: '云梦山云气' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 160, tint: '206,216,214', a: 0.08, name: '石阶薄雾' }
  ];

  // 落云宗·天泉峰药园：百余丈园子、三间茅屋，园后一座无名小石山；
  // 韩立在此放出飞剑，凿出石室，布隐匿阵与拘灵阵。
  // 开场六句直接读 MAP_STORIES.luoyunyaoyuan。
  var TQ_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, name: '天泉峰半山' },
    { kind: 'ground',  x: -420, y: 40,   w: 1000, h: 830, speed: 0.94, name: '药园园土' },
    { kind: 'hut',     x: -280, y: -190, w: 220,  h: 175, fill: '#8a7358', roof: '#5c4a38', block: true, name: '园中茅屋·一' },
    { kind: 'hut',     x: -70,  y: -175, w: 180,  h: 160, fill: '#836c53', roof: '#564636', block: true, name: '园中茅屋·二' },
    { kind: 'boulder', x: 30,   y: -120, w: 220,  h: 250, seed: 6, name: '无名小石山' },
    { kind: 'stoneDoor', x: 70, y: -30, w: 90,   h: 145, pale: true, hidden: true, name: '洞府石门' },
    { kind: 'array',   x: 20,   y: -110, w: 260,  h: 230, lit: 0.34, hidden: true, name: '隐匿阵' },
    { kind: 'herb',    x: -330, y: -20,  w: 170,  h: 100, name: '园西一畦' },
    { kind: 'herb',    x: -150, y: -10,  w: 170,  h: 100, name: '园中一畦' },
    { kind: 'herb',    x: 30,   y: 160,  w: 150,  h: 90,  name: '园东一畦' },
    { kind: 'bamboo',  x: -390, y: -320, w: 80,   h: 350, speed: 0.84, name: '园边竹丛' },
    { kind: 'pine',    x: 280,  y: -360, w: 190,  h: 290, one: true, name: '山后老松' },
    { kind: 'table',   x: -260, y: 150,  w: 100,  h: 34,  block: true, name: '畦边药案' },
    { kind: 'mist',    x: -420, y: -378, w: 1000, h: 540, tint: '196,206,206', a: 0.22, name: '园中浓雾' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 200, tint: '204,214,212', a: 0.10, name: '贴地雾气' }
  ];

  // 落云宗·云梦山洞府（银月认主）：石门落下，石室、石柱、石灯、拘灵阵；
  // 雪云狐伏地褪毛，化作拖着狐尾的少妇。开场八句直接读 MAP_STORIES.yinyue。
  var YY2_ZONES = [
    { kind: 'cavern',   x: -420, y: -378, w: 1000, h: 1060, seed: 4, ceil: 0.24, name: '云梦山洞府' },
    { kind: 'cavefloor', x: -420, y: 40,  w: 1000, h: 830, speed: 0.96, name: '石室地面' },
    { kind: 'stoneDoor', x: -75, y: -150, w: 150,  h: 195, name: '落下的石门' },
    { kind: 'pillar',   x: -200, y: -330, w: 46,   h: 380, name: '石柱·左' },
    { kind: 'pillar',   x: 160,  y: -330, w: 46,   h: 380, name: '石柱·右' },
    { kind: 'stalactite', x: -150, y: -376, w: 24, h: 92, name: '钟乳·一' },
    { kind: 'stalactite', x: 150,  y: -376, w: 24, h: 92, name: '钟乳·二' },
    { kind: 'stalactite', x: 10,   y: -376, w: 20, h: 70, name: '钟乳·三' },
    { kind: 'stonelamp', x: -190, y: -20, w: 36,  h: 72,  name: '石灯·左' },
    { kind: 'stonelamp', x: 150,  y: -20, w: 36,  h: 72,  name: '石灯·右' },
    { kind: 'table',    x: -60,  y: 130,  w: 100,  h: 34,  block: true, name: '石桌' },
    { kind: 'array',    x: -110, y: -10,  w: 300,  h: 210, lit: 0.18, name: '拘灵阵' },
    { kind: 'mist',     x: -180, y: -80,  w: 440,  h: 280, tint: '128,102,64', a: 0.12, name: '灯下暖光' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 200, tint: '170,180,190', a: 0.10, name: '地气' }
  ];

  // 落云宗·云梦山洞府（结婴）：与银月认主同一间石室，但这次是韩立盘坐闭关。
  // 灵脉阵从脚底往上顶，丹田里那团灵气越转越急。开场五句读 MAP_STORIES.jieying，
  // 能不能成归破境判定，由 jieying_win / jieying_fail 说。
  var JY_ZONES = [
    { kind: 'cavern',   x: -420, y: -378, w: 1000, h: 1060, seed: 7, ceil: 0.24, name: '云梦山洞府' },
    { kind: 'cavefloor', x: -420, y: 40,  w: 1000, h: 830, speed: 0.96, name: '石室地面' },
    { kind: 'stoneDoor', x: -75, y: -150, w: 150,  h: 195, name: '落下的石门' },
    { kind: 'pillar',   x: -200, y: -330, w: 46,   h: 380, name: '石柱·左' },
    { kind: 'pillar',   x: 160,  y: -330, w: 46,   h: 380, name: '石柱·右' },
    { kind: 'stalactite', x: -150, y: -376, w: 24, h: 92, name: '钟乳·一' },
    { kind: 'stalactite', x: 150,  y: -376, w: 24, h: 92, name: '钟乳·二' },
    { kind: 'stalactite', x: 10,   y: -376, w: 20, h: 70, name: '钟乳·三' },
    { kind: 'stonelamp', x: -190, y: -20, w: 36,  h: 72,  name: '石灯·左' },
    { kind: 'stonelamp', x: 150,  y: -20, w: 36,  h: 72,  name: '石灯·右' },
    { kind: 'table',    x: -60,  y: 130,  w: 100,  h: 34,  block: true, name: '石桌' },
    { kind: 'array',    x: -110, y: -10,  w: 300,  h: 210, lit: 0.12, name: '灵脉阵' },
    { kind: 'mist',     x: -180, y: -80,  w: 440,  h: 280, tint: '128,102,64', a: 0.10, name: '灯下暖光' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 200, tint: '170,180,190', a: 0.08, name: '地气' }
  ];

  // 越国·镜州 五里沟（回乡祭祖）：旧村只剩韩家堡与祠堂，村口那棵老树换成了卵石路。
  // 开场七句直接读 MAP_STORIES.huixiang。
  var HX_ZONES = [
    { kind: 'ground', x: -420, y: -378, w: 1000, h: 1060, speed: 1, name: '五里沟土场' },
    { kind: 'lane',   x: -420, y: 40,   w: 1000, h: 820, speed: 0.99, name: '村前卵石路' },
    { kind: 'wall',   x: -420, y: -378, w: 1000, h: 290, name: '韩家堡院墙' },
    // 祠堂：三开间瓦房 + 三级石阶；牌位用 stele 立在供桌后，韩立只在外头拜
    { kind: 'house',  x: -200, y: -300, w: 300, h: 220, fill: '#6d6055', roof: '#463d34', block: true, name: '韩家祠堂' },
    { kind: 'table',  x: -120, y: -70,  w: 170, h: 36, block: true, name: '祠堂供桌' },
    { kind: 'candle', x: -80,  y: -96,  w: 60,  h: 26, name: '供桌香烛' },
    { kind: 'stele',  x: -70,  y: -126, w: 26,  h: 56, name: '韩家先祖牌位' },
    { kind: 'stele',  x: -120, y: -122, w: 22,  h: 52, name: '先祖牌位·左' },
    { kind: 'stele',  x: -18,  y: -122, w: 22,  h: 52, name: '先祖牌位·右' },
    { kind: 'lamp',   x: -300, y: -60,  w: 70,  h: 40, name: '祠堂灯烛·左' },
    { kind: 'lamp',   x: 120,  y: -60,  w: 70,  h: 40, name: '祠堂灯烛·右' },
    { kind: 'stele',  x: -330, y: 50,   w: 26,  h: 58, block: true, name: '韩家堡界石' },
    { kind: 'boulder', x: 200, y: 120,  w: 140, h: 64, seed: 6, name: '井台石' },
    { kind: 'hut',    x: 150,  y: -280, w: 200, h: 120, fill: '#6a5d4c', roof: '#443a30', name: '堡里瓦房' },
    { kind: 'pine',   x: -470, y: -340, w: 210, h: 300, one: true, name: '堡外老松' },
    { kind: 'pine',   x: 290,  y: -330, w: 190, h: 280, one: true, name: '堡外老松·右' },
    { kind: 'mist',   x: -420, y: -378, w: 1000, h: 220, tint: '206,200,182', a: 0.10, name: '村中炊烟' },
    { kind: 'mist',   x: -420, y: 60,   w: 1000, h: 170, tint: '214,208,192', a: 0.07, name: '午后地气' }
  ];

  // 坠魔谷·灵渺园（芥子空间前身）：上古修士的灵草园被空间裂缝封在里头，
  // 灵气浓得化不开，一坐二十七年。开场六句直接读 MAP_STORIES.lingmiao。
  var LM_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 0.98, name: '灵渺园园土' },
    { kind: 'boulder', x: -430, y: -210, w: 230, h: 160, seed: 7,  name: '园门残石·左' },
    { kind: 'boulder', x: 170,  y: -200, w: 220, h: 150, seed: 12, name: '园门残石·右' },
    { kind: 'herb',    x: -330, y: -30,  w: 180, h: 100, name: '灵草一畦' },
    { kind: 'herb',    x: -130, y: -20,  w: 180, h: 100, name: '灵草一畦·中' },
    { kind: 'herb',    x: 70,   y: -30,  w: 170, h: 96,  name: '灵草一畦·右' },
    { kind: 'herb',    x: -70,  y: 110,  w: 200, h: 110, name: '近前一畦灵草' },
    { kind: 'bamboo',  x: -440, y: -340, w: 100, h: 340, speed: 0.84, name: '园边竹丛·左' },
    { kind: 'bamboo',  x: 320,  y: -330, w: 100, h: 330, speed: 0.84, name: '园边竹丛·右' },
    { kind: 'pine',    x: 250,  y: -370, w: 200, h: 300, one: true, name: '园后老松' },
    { kind: 'table',   x: 140,  y: 150,  w: 100, h: 34,  block: true, name: '畦边石案' },
    { kind: 'stoneblock', x: -40, y: 46, w: 120, h: 60, name: '韩立打坐的石台' },
    { kind: 'mist',    x: -70,  y: -378, w: 80,   h: 430, tint: '236,244,226', a: 0, name: '裂缝漏下的天光' },
    { kind: 'mist',    x: -420, y: -150, w: 1000, h: 300, tint: '198,214,196', a: 0.20, name: '灵气' },
    { kind: 'mist',    x: -420, y: 80,   w: 1000, h: 180, tint: '208,222,206', a: 0.10, name: '草间灵气' }
  ];

  // 大晋·南疆 佛宗别院（冯家故地）：上古巨墓旁的一处别院。
  // 金刚舍利配明王诀镇煞气，煞一解，修为比封之前还厚。开场七句直接读 MAP_STORIES.dajin。
  var DJ_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 1, name: '别院后院土场' },
    { kind: 'paved',   x: -420, y: 30,   w: 1000, h: 830, speed: 0.99, name: '后院青石地' },
    { kind: 'wall',    x: -420, y: -378, w: 1000, h: 300, name: '佛宗院墙' },
    { kind: 'house',   x: -230, y: -290, w: 330, h: 230, fill: '#6b6250', roof: '#403a30', block: true, name: '别院正殿' },
    { kind: 'stele',   x: -300, y: 30,  w: 28,  h: 66, block: true, name: '佛宗石碑' },
    { kind: 'stonelamp', x: -140, y: -50, w: 36, h: 74, name: '石灯·左' },
    { kind: 'stonelamp', x: 190,  y: -50, w: 36, h: 74, name: '石灯·右' },
    { kind: 'table',   x: -120, y: 10,  w: 150, h: 34, block: true, name: '石案' },
    { kind: 'candle',  x: -86,  y: -16, w: 60,  h: 26, name: '案上香烛' },
    { kind: 'stele',   x: 60,   y: 40,  w: 26,  h: 58, block: true, name: '明王诀碑' },
    { kind: 'boulder', x: 150,  y: 130, w: 150, h: 70, seed: 11, name: '古井石台' },
    { kind: 'pine',    x: -470, y: -340, w: 200, h: 300, one: true, name: '院后古松' },
    { kind: 'pine',    x: 270,  y: -330, w: 190, h: 290, one: true, name: '院后古松·右' },
    { kind: 'mist',    x: -420, y: -60,  w: 1000, h: 220, tint: '204,198,178', a: 0.10, name: '香火气' }
  ];

  // 大晋·昆吾山山腹（重慈山门），北极元光的磁力把法宝一件件吸走。开场七句读 MAP_STORIES.kunwu。
  var KW_ZONES = [
    { kind: 'cavern',   x: -420, y: -378, w: 1000, h: 1060, seed: 9, ceil: 0.22, name: '昆吾山腹' },
    { kind: 'cavefloor', x: -420, y: 40, w: 1000, h: 830, speed: 0.95, name: '山腹石地' },
    { kind: 'stalactite', x: -300, y: -376, w: 30, h: 120, name: '钟乳·左' },
    { kind: 'stalactite', x: 210,  y: -376, w: 26, h: 96,  name: '钟乳·右' },
    { kind: 'pillar',   x: -250, y: -330, w: 46, h: 370, name: '禁制石柱·左' },
    { kind: 'pillar',   x: 160,  y: -330, w: 46, h: 370, name: '禁制石柱·右' },
    { kind: 'array',    x: -170, y: -10, w: 360, h: 220, lit: 0.45, name: '北极元光禁制' },
    { kind: 'boulder',  x: -380, y: 130, w: 140, h: 70, seed: 5, name: '断石·左' },
    { kind: 'boulder',  x: 180,  y: 150, w: 130, h: 66, seed: 8, name: '断石·右' },
    { kind: 'mist',     x: -420, y: -120, w: 1000, h: 320, tint: '152,188,216', a: 0.16, name: '元光寒气' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 180, tint: '122,146,170', a: 0.10, name: '山腹阴雾' }
  ];

  // 大晋·昆吾山 镇魔塔第九层：祭坛上封着元刹圣祖分魂，银月在这里想起自己是谁。
  // 开场八句读 MAP_STORIES.zhenmo，收尾七句读 zhenmo_out。
  var ZM_ZONES = [
    { kind: 'rockfloor', x: -420, y: 20,  w: 1000, h: 850, speed: 0.96, name: '塔顶石地' },
    { kind: 'wall',     x: -420, y: -378, w: 1000, h: 410, name: '镇魔塔石壁' },
    { kind: 'pillar',   x: -280, y: -330, w: 44,  h: 380, name: '塔柱·左' },
    { kind: 'pillar',   x: 190,  y: -330, w: 44,  h: 380, name: '塔柱·右' },
    { kind: 'sealpillar', x: -110, y: -120, w: 34, h: 190, name: '封灵柱·左' },
    { kind: 'sealpillar', x: 110,  y: -120, w: 34, h: 190, name: '封灵柱·右' },
    { kind: 'stoneblock', x: -90, y: 30, w: 200, h: 60, name: '祭坛石台' },
    { kind: 'candle',   x: -170, y: 20,  w: 70,  h: 30, name: '坛前白烛·左' },
    { kind: 'candle',   x: 100,  y: 20,  w: 70,  h: 30, name: '坛前白烛·右' },
    { kind: 'mist',     x: -130, y: -200, w: 300, h: 280, tint: '58,44,66', a: 0.34, name: '祭坛黑气' },
    { kind: 'mist',     x: -420, y: 80,  w: 1000, h: 180, tint: '120,104,120', a: 0.10, name: '塔内阴气' }
  ];

  // 北夜冰原 小极宫（冰窟）：宫建在冰窟上头，底下压着一口仿制的虚天鼎与乾蓝冰焰。
  // 开场七句读 MAP_STORIES.xiaoji，收尾五句读 xiaoji_out。
  var XJ_ZONES = [
    { kind: 'cavern',   x: -420, y: -378, w: 1000, h: 1060, seed: 5, ceil: 0.24, name: '小极宫冰窟' },
    { kind: 'cavefloor', x: -420, y: 30, w: 1000, h: 840, speed: 0.95, name: '冰窟地面' },
    { kind: 'stalactite', x: -300, y: -376, w: 30, h: 150, name: '冰棱·左' },
    { kind: 'stalactite', x: 210,  y: -376, w: 26, h: 118, name: '冰棱·右' },
    { kind: 'icestatue', x: -260, y: -180, w: 90, h: 200, a: 0.92, name: '冰雕·左' },
    { kind: 'icestatue', x: 180,  y: -170, w: 86, h: 190, a: 0.92, name: '冰雕·右' },
    { kind: 'array',    x: -140, y: -10, w: 300, h: 210, lit: 0.40, name: '守宫大阵' },
    { kind: 'boulder',  x: -380, y: 130, w: 140, h: 70, seed: 6, name: '碎冰·左' },
    { kind: 'boulder',  x: 190,  y: 150, w: 130, h: 66, seed: 9, name: '碎冰·右' },
    { kind: 'mist',     x: -420, y: -120, w: 1000, h: 320, tint: '176,206,224', a: 0.18, name: '冰窟寒气' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 180, tint: '150,180,200', a: 0.10, name: '贴地冷雾' }
  ];

  // 灵界·天元境 青罗沙漠：空间节点把人吐在黄沙上，冰凤失踪、禁制反噬，法力散尽。
  // 开场八句直接读 MAP_STORIES.qinluo。
  var QL_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 0.94, name: '青罗沙漠' },
    { kind: 'boulder', x: -380, y: -140, w: 220, h: 150, seed: 5,  name: '风蚀岩·左' },
    { kind: 'boulder', x: 190,  y: -120, w: 210, h: 140, seed: 11, name: '风蚀岩·右' },
    { kind: 'reeds',   x: -420, y: 60,   w: 1000, h: 90, a: 0.16, name: '沙间枯草' },
    { kind: 'crate',   x: 120,  y: 126,  w: 90,  h: 38, hidden: true, name: '商队货箱' },
    { kind: 'banner',  x: 150,  y: -160, w: 54,  h: 190, red: true, hidden: true, name: '天东商号旗' },
    { kind: 'mist',    x: -420, y: -180, w: 1000, h: 300, tint: '214,198,164', a: 0.24, name: '流沙尘' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 180, tint: '206,190,156', a: 0.12, name: '贴地沙雾' }
  ];

  // 灵界·天元境 安远城：黄土城墙，兽潮撞塌西墙；韩立法力未复，靠金刚诀炼体死守缺口。
  // 开场十一句直接读 MAP_STORIES.anyuan。
  var AY_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 0.96, name: '安远城土街' },
    { kind: 'rampart', x: -420, y: -378, w: 1000, h: 380, name: '黄土城墙' },
    { kind: 'ruin',    x: -60,  y: -340, w: 300, h: 340, hidden: true, name: '塌了的西墙' },
    { kind: 'banner',  x: -190, y: -230, w: 54, h: 190, red: true, hidden: true, name: '天东商号旗' },
    { kind: 'boulder', x: -370, y: 120, w: 150, h: 76, seed: 5, name: '塌下的夯土·左' },
    { kind: 'boulder', x: 200,  y: 150, w: 140, h: 70, seed: 9, name: '塌下的夯土·右' },
    { kind: 'bloodpool', x: -40, y: 140, w: 240, h: 76, a: 0, name: '缺口处的血' },
    { kind: 'mist',    x: -420, y: -160, w: 1000, h: 320, tint: '206,186,152', a: 0.22, name: '兽潮烟尘' },
    { kind: 'mist',    x: -420, y: 80,   w: 1000, h: 170, tint: '198,180,150', a: 0.10, name: '街面浮土' }
  ];

  // 灵界·荒山 山腹：天然石腹封口闭关，一百余年元婴重凝，引来两色雷劫，天渊卫自雷云中现身。
  // 开场十一句直接读 MAP_STORIES.shanku。
  var SK_ZONES = [
    { kind: 'cavern',    x: -420, y: -378, w: 1000, h: 1060, seed: 8, ceil: 0.24, name: '荒山石腹' },
    { kind: 'cavefloor', x: -420, y: 30,  w: 1000, h: 840, speed: 0.96, name: '石腹地面' },
    { kind: 'stalactite', x: -260, y: -376, w: 28, h: 120, name: '钟乳·左' },
    { kind: 'stalactite', x: 200,  y: -376, w: 24, h: 96,  name: '钟乳·右' },
    { kind: 'stoneblock', x: -300, y: 60, w: 130, h: 110, name: '封住的石口' },
    { kind: 'boulder',   x: -360, y: 120, w: 140, h: 70, seed: 4, name: '碎石·左' },
    { kind: 'boulder',   x: 190,  y: 150, w: 130, h: 66, seed: 7, name: '碎石·右' },
    { kind: 'mist',      x: -420, y: -120, w: 1000, h: 320, tint: '180,172,160', a: 0.12, name: '石腹尘气' },
    { kind: 'tribulation', x: -420, y: -378, w: 1000, h: 430, lit: 0, hidden: true, name: '两色雷劫' }
  ];

  // 灵界·虞阳城 城斗场：妖族城里的斗场，石砖被踩裂，彩头堆在石桌后。
  // 开场四句读 MAP_STORIES.yuyang_dou，收尾三句读 yuyang_dou_out。
  var YYD_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 1, name: '斗场外场' },
    { kind: 'rockfloor', x: -420, y: 30, w: 1000, h: 840, speed: 0.98, name: '斗场石砖' },
    { kind: 'rampart', x: -420, y: -378, w: 1000, h: 360, name: '看台石墙' },
    { kind: 'banner',  x: -240, y: -250, w: 54,  h: 200, red: true, name: '妖族斗场旗·左' },
    { kind: 'banner',  x: 180,  y: -250, w: 54,  h: 200, red: true, name: '妖族斗场旗·右' },
    { kind: 'stonelamp', x: -280, y: -60, w: 36, h: 74, name: '斗场石灯·左' },
    { kind: 'stonelamp', x: 240,  y: -60, w: 36, h: 74, name: '斗场石灯·右' },
    { kind: 'table',   x: 130,  y: 120, w: 120, h: 40, block: true, name: '押彩的石桌' },
    { kind: 'crate',   x: 140,  y: 100, w: 90,  h: 36, name: '彩头木箱' },
    { kind: 'boulder', x: -370, y: 150, w: 130, h: 66, seed: 6, name: '踩裂的碎石' },
    { kind: 'bloodpool', x: -30, y: 170, w: 200, h: 60, a: 0.35, name: '场心旧血' },
    { kind: 'mist',    x: -420, y: 60,  w: 1000, h: 200, tint: '200,186,160', a: 0.12, name: '场中浮尘' }
  ];

  // 灵界·落日城外 荒原古墓：半座墓塌在荒原上，墓口石缝里透出三千年没灭的火光。
  // 开场六句读 MAP_STORIES.luori。
  var LR_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '落日荒原' },
    { kind: 'ruin',    x: -280, y: -240, w: 420, h: 250, name: '塌了半边的墓门' },
    { kind: 'stoneDoor', x: -50, y: -230, w: 130, h: 190, pale: true, name: '墓门石缝' },
    { kind: 'reeds',   x: -420, y: 60,  w: 1000, h: 90, a: 0.14, name: '墓前荒草' },
    { kind: 'boulder', x: -390, y: 120, w: 160, h: 80, seed: 5, name: '墓前断石·左' },
    { kind: 'boulder', x: 200,  y: 150, w: 140, h: 70, seed: 9, name: '墓前断石·右' },
    { kind: 'pine',    x: 250,  y: -340, w: 190, h: 300, one: true, name: '荒原枯树' },
    { kind: 'mist',    x: -90,  y: -220, w: 210, h: 220, tint: '232,150,70', a: 0.30, name: '墓口火光' },
    { kind: 'mist',    x: -420, y: 80,  w: 1000, h: 190, tint: '190,178,158', a: 0.12, name: '荒原尘' }
  ];

  // 灵界·落日之墓 墓室深处：太阴真火与太阳精火在此合一，淬成一团青白。
  // 收尾七句直接读 MAP_STORIES.luori_out。
  var LRS_ZONES = [
    { kind: 'cavern',   x: -420, y: -378, w: 1000, h: 1060, seed: 4, ceil: 0.2, name: '墓室穹顶' },
    { kind: 'cavefloor', x: -420, y: 30, w: 1000, h: 840, speed: 0.96, name: '墓室石地' },
    { kind: 'boulder',  x: -200, y: -30, w: 320, h: 120, seed: 10, name: '棺后石台' },
    { kind: 'stele',    x: -300, y: 40,  w: 28,  h: 66, name: '守墓石碑' },
    { kind: 'candle',   x: -120, y: 20,  w: 70,  h: 30, name: '墓前长明烛·左' },
    { kind: 'candle',   x: 90,   y: 20,  w: 70,  h: 30, name: '墓前长明烛·右' },
    { kind: 'boulder',  x: 210,  y: 140, w: 140, h: 70, seed: 7, name: '塌下的墓石' },
    { kind: 'mist',     x: -140, y: -200, w: 300, h: 220, tint: '232,146,64', a: 0.30, name: '太阴真火' },
    { kind: 'mist',     x: -90,  y: -190, w: 200, h: 190, tint: '214,238,236', a: 0, name: '噬灵天火' },
    { kind: 'mist',     x: -420, y: 80,  w: 1000, h: 180, tint: '150,132,120', a: 0.10, name: '墓室烟' }
  ];

  // 灵界·天渊城 山腰灵地：药圃边埋着监视法阵，阵盘一响，脚印一直伸进山壁。
  // 追进去是没有上下之分的灰白空间缝隙，金阙玉书外七十二页悬在风暴眼里。
  // 开场九句直接读 MAP_STORIES.lingdi。
  var LJG_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 860,  speed: 0.95, name: '灵地山坡' },
    { kind: 'boulder',  x: -420, y: -240, w: 430,  h: 310,  seed: 3, name: '山壁·左' },
    { kind: 'boulder',  x: -10,  y: -260, w: 450,  h: 330,  seed: 8, name: '山壁·右' },
    { kind: 'boulder',  x: -170, y: -40,  w: 180,  h: 110,  seed: 6, name: '山壁脚下的碎石' },
    { kind: 'herb',     x: -330, y: 40,   w: 190,  h: 100,  name: '药圃·西畦' },
    { kind: 'herb',     x: -110, y: 60,   w: 190,  h: 100,  name: '药圃·中畦' },
    { kind: 'herb',     x: 110,  y: 40,   w: 180,  h: 96,   name: '药圃·东畦' },
    { kind: 'array',    x: -200, y: 120,  w: 120,  h: 80,   lit: 0.34, name: '监视法阵阵盘' },
    { kind: 'stoneDoor', x: 0,   y: -200, w: 100,  h: 190,  hidden: true, name: '山壁裂口' },
    { kind: 'boulder',  x: -380, y: 170,  w: 150,  h: 76,  seed: 5, name: '灵地断石·左' },
    { kind: 'boulder',  x: 210,  y: 185,  w: 140,  h: 70,  seed: 9, name: '灵地断石·右' },
    { kind: 'pine',     x: 250,  y: -300, w: 160,  h: 240, one: true, name: '灵地老松' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 190, tint: '196,212,196', a: 0.10, name: '灵地灵气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0, hidden: true, top: '228,230,228', bot: '198,202,204', name: '空间缝隙' },
    { kind: 'mist',     x: -420, y: -378, w: 1000, h: 1060, tint: '238,242,242', a: 0, hidden: true, name: '空间白雾' },
    { kind: 'spiritburst', x: -80, y: -110, w: 240, h: 220, a: 0, hidden: true, name: '风暴眼' },
    { kind: 'boulder',  x: -230, y: -60,  w: 120,  h: 70,  seed: 3, hidden: true, name: '悬浮碎石·左' },
    { kind: 'boulder',  x: 120,  y: 30,   w: 110,  h: 64,  seed: 8, hidden: true, name: '悬浮碎石·右' }
  ];

  // 灵界·蛮荒 木族领地：灵舟被云里的巨爪拍断，四人坠在山坳；
  // 坳中一株芝龙果由变异巨蜥与未成年千目巨人守着，归途又撞上影族赤影与银阶木族。
  // 开场十二句读 MAP_STORIES.muzu，收尾六句读 muzu_out。
  var MUZ_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '山坳坡地' },
    { kind: 'boulder',  x: -400, y: -200, w: 300,  h: 220,  seed: 2,  name: '蛮荒古岩·左' },
    { kind: 'boulder',  x: 150,  y: -220, w: 320,  h: 240,  seed: 11, name: '蛮荒古岩·右' },
    { kind: 'pine',     x: -410, y: -250, w: 170,  h: 220,  one: true, name: '蛮荒古松·左' },
    { kind: 'pine',     x: 290,  y: -240, w: 160,  h: 210,  one: true, name: '蛮荒古松·右' },
    { kind: 'pine',     x: 30,   y: -190, w: 180,  h: 250,  one: true, name: '芝龙果树' },
    { kind: 'mist',     x: 40,   y: -200, w: 170,  h: 200,  tint: '120,190,120', a: 0.18, name: '芝龙果灵气' },
    { kind: 'reeds',    x: -420, y: 140,  w: 1000, h: 100,  a: 0.20, name: '山坳荒草' },
    { kind: 'boulder',  x: -370, y: 150,  w: 150,  h: 76,   seed: 5, name: '巨兽踩出的坑·左' },
    { kind: 'boulder',  x: 200,  y: 165,  w: 140,  h: 70,   seed: 9, name: '巨兽踩出的坑·右' },
    { kind: 'crate',    x: -300, y: 80,   w: 84,   h: 36,   name: '断舟碎板·左' },
    { kind: 'crate',    x: -190, y: 104,  w: 76,   h: 32,   name: '断舟碎板·右' },
    { kind: 'banner',   x: -330, y: -170, w: 50,   h: 160,  red: true, broken: true, name: '断了的舟旗' },
    { kind: 'bloodpool', x: -60, y: 170,  w: 220,  h: 70,   a: 0.35, name: '坠地血迹' },
    { kind: 'beastshadow', x: -310, y: 20, w: 200, h: 190, a: 0, hidden: true, name: '变异巨蜥' },
    { kind: 'beastshadow', x: 120,  y: -140, w: 280, h: 240, a: 0, hidden: true, name: '千目巨人' },
    { kind: 'silverball', x: 100, y: -20, w: 110, h: 100, lit: 0, hidden: true, name: '噬金虫银光' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 190, tint: '190,180,150', a: 0.12, name: '山坳尘' }
  ];

  // 灵界·风元大陆边缘半岛 荒谷：一伙飞升修士聚在谷里合力收碧眼真蟾，谷底压着一座旧传送阵。
  // 蟾还没收干净，夜叉族先围上来；抢到一窝蟾的人踩着阵心走了。
  // 开场六句读 MAP_STORIES.zhenchan，收尾六句读 zhenchan_out。
  var ZH_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '荒谷坡地' },
    { kind: 'boulder',  x: -420, y: -240, w: 400,  h: 280,  seed: 3,  name: '荒谷石壁·左' },
    { kind: 'boulder',  x: 30,   y: -250, w: 400,  h: 290,  seed: 9,  name: '荒谷石壁·右' },
    { kind: 'boulder',  x: -260, y: 150,  w: 160,  h: 80,   seed: 5,  name: '谷底断石·左' },
    { kind: 'boulder',  x: 220,  y: 160,  w: 150,  h: 76,   seed: 11, name: '谷底断石·右' },
    { kind: 'reeds',    x: -420, y: 140,  w: 1000, h: 100,  a: 0.22, name: '谷底荒草' },
    { kind: 'beastshadow', x: 40, y: 0,   w: 180,  h: 170,  a: 0, hidden: true, name: '碧眼真蟾' },
    { kind: 'array',    x: -220, y: 30,   w: 290,  h: 170,  lit: 0.10, name: '谷底旧传送阵' },
    { kind: 'bloodpool', x: 10,  y: 145,  w: 210,  h: 72,   a: 0.30, name: '蟾血' },
    { kind: 'bloodpool', x: 150, y: 108,  w: 160,  h: 60,   a: 0, hidden: true, name: '夜叉族踏出的血' },
    { kind: 'banner',   x: 90,   y: -210, w: 50,   h: 170,  dark: true, hidden: true, name: '夜叉族旗' },
    { kind: 'spiritburst', x: -270, y: -30, w: 320, h: 250, a: 0, hidden: true, name: '传送阵白光' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 180,  tint: '176,178,160', a: 0.12, name: '荒谷瘴气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.12, top: '136,138,124', bot: '48,52,44', name: '荒谷压光' }
  ];

  // 灵界·风元大陆边缘半岛 黑隐山脉：传送白光散尽，脚下换成一片海，山腹里留着前人的旧洞府。
  // 一窝真蟾、一甲子苦修、七十二口剑化进骨头，三次撞化神后期的瓶颈都退回来。
  // 收尾六句读 MAP_STORIES.zhenchan_out。
  var ZHO_ZONES = [
    { kind: 'sea',      x: -420, y: -378, w: 1000, h: 1060, horizon: 0.26, lit: 0.95, name: '边缘半岛外海' },
    { kind: 'ground',   x: -420, y: 60,   w: 1000, h: 820,  speed: 0.95, name: '山脚滩地' },
    { kind: 'boulder',  x: -420, y: -210, w: 420,  h: 310,  seed: 4,  name: '黑隐山壁·左' },
    { kind: 'boulder',  x: 30,   y: -230, w: 420,  h: 330,  seed: 11, name: '黑隐山壁·右' },
    { kind: 'boulder',  x: -270, y: 160,  w: 150,  h: 76,   seed: 6,  name: '滩上黑石·左' },
    { kind: 'boulder',  x: 230,  y: 170,  w: 140,  h: 70,   seed: 9,  name: '滩上黑石·右' },
    { kind: 'stoneDoor', x: -40, y: -110, w: 130,  h: 200,  hidden: true, name: '旧洞府石门' },
    { kind: 'cavern',   x: -420, y: -420, w: 1000, h: 900,  ceil: 300, seed: 6, hidden: true, name: '洞府穹顶' },
    { kind: 'cavefloor', x: -420, y: 10,  w: 1000, h: 820,  speed: 0.95, hidden: true, name: '洞府石地' },
    { kind: 'table',    x: 70,   y: 80,   w: 120,  h: 40,   hidden: true, name: '前人的石床' },
    { kind: 'stonelamp', x: -190, y: -40, w: 36,   h: 76,   hidden: true, name: '洞府石灯·左' },
    { kind: 'stonelamp', x: 160,  y: -40, w: 36,   h: 76,   hidden: true, name: '洞府石灯·右' },
    { kind: 'array',    x: -130, y: 50,   w: 280,  h: 160,  lit: 0, hidden: true, name: '青竹蜂云剑阵' },
    { kind: 'mist',     x: -120, y: 20,   w: 360,  h: 220,  tint: '196,150,96', a: 0, hidden: true, name: '石灯暖光' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 170,  tint: '198,208,214', a: 0.10, name: '海上白雾' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 140,  tint: '120,130,124', a: 0, hidden: true, name: '洞府潮气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0, hidden: true, top: '34,40,48', bot: '10,12,14', name: '山腹无光' }
  ];

  // 灵界·飞灵族 天鹏圣地：圣地筑在山腹之上，石阶、巨柱、石碑，旗是金鹏展翼的样子。
  // 地渊是圣地底下的试炼场，没有光，只有阴寒与白骨，豹麟兽伏在石上吞寒气。
  // 开场十句读 MAP_STORIES.tianpeng，收尾五句读 tianpeng_out。
  var TP_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '圣地石台' },
    { kind: 'paved',    x: -420, y: 20,   w: 1000, h: 820,  speed: 0.99, name: '圣地石阶' },
    { kind: 'boulder',  x: -420, y: -260, w: 380,  h: 300,  seed: 4,  name: '圣地巨岩·左' },
    { kind: 'boulder',  x: 60,   y: -270, w: 380,  h: 300,  seed: 10, name: '圣地巨岩·右' },
    { kind: 'post',     x: -210, y: -110, w: 26,   h: 230,  name: '天鹏石柱·左' },
    { kind: 'post',     x: 190,  y: -110, w: 26,   h: 230,  name: '天鹏石柱·右' },
    { kind: 'stele',    x: -40,  y: -170, w: 30,   h: 82,   name: '圣地石碑' },
    { kind: 'stonelamp', x: -140, y: -40, w: 36,   h: 78,   name: '圣地石灯·左' },
    { kind: 'stonelamp', x: 130,  y: -40, w: 36,   h: 78,   name: '圣地石灯·右' },
    { kind: 'banner',   x: -40,  y: -210, w: 52,   h: 180,  red: true, name: '天鹏族旗' },
    { kind: 'spiritburst', x: 10, y: -130, w: 240, h: 230, a: 0, hidden: true, name: '封印金影' },
    { kind: 'cavern',   x: -420, y: -420, w: 1000, h: 900,  ceil: 340, seed: 7, hidden: true, name: '地渊穹顶' },
    { kind: 'cavefloor', x: -420, y: 10, w: 1000, h: 820,  speed: 0.94, hidden: true, name: '地渊石地' },
    { kind: 'boulder',  x: -210, y: 70,  w: 190,  h: 88,   hidden: true, seed: 6,  name: '地渊碎石·左' },
    { kind: 'boulder',  x: 60,   y: 100, w: 180,  h: 82,   hidden: true, seed: 13, name: '地渊碎石·右' },
    { kind: 'beastshadow', x: 110, y: 10, w: 170, h: 170,  a: 0, hidden: true, name: '豹麟兽' },
    { kind: 'stonelamp', x: -280, y: -40, w: 36,  h: 76,   hidden: true, name: '地渊石灯·左' },
    { kind: 'stonelamp', x: 200,  y: -40, w: 36,  h: 76,   hidden: true, name: '地渊石灯·右' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 190,  tint: '150,168,186', a: 0.12, name: '圣地云气' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 200,  tint: '80,96,120', a: 0, hidden: true, name: '地渊阴寒' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.16, top: '104,118,136', bot: '36,44,54', name: '圣地压光' }
  ];

  // 灵界·地渊谷口：真血化开，巨鹏法相遮住半个地渊；出谷时妖王木青已经等在谷口，
  // 手里把玩着一截金雷竹，只说了一句「跟我走一趟」。
  // 收尾五句读 MAP_STORIES.tianpeng_out。
  var TPO_ZONES = [
    { kind: 'cavern',   x: -420, y: -420, w: 1000, h: 980,  ceil: 340, seed: 7, name: '地渊穹顶' },
    { kind: 'cavefloor', x: -420, y: 10, w: 1000, h: 860,  speed: 0.94, name: '地渊石地' },
    { kind: 'boulder',  x: -420, y: -260, w: 380,  h: 320,  seed: 5,  name: '谷口石壁·左' },
    { kind: 'boulder',  x: 60,   y: -280, w: 380,  h: 340,  seed: 12, name: '谷口石壁·右' },
    { kind: 'boulder',  x: -220, y: 70,  w: 190,  h: 86,   seed: 6,  name: '地渊碎石·左' },
    { kind: 'bamboo',   x: 158,  y: -20, w: 34,   h: 120,  speed: 0.86, hidden: true, name: '木青手里的金雷竹' },
    { kind: 'spiritburst', x: -120, y: -180, w: 380, h: 360, a: 0, hidden: true, name: '巨鹏法相' },
    { kind: 'mist',     x: -140, y: -150, w: 320,  h: 300, tint: '226,196,120', a: 0, hidden: true, name: '法相金光' },
    { kind: 'stonelamp', x: -180, y: -40, w: 36,  h: 76,   name: '谷口石灯' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 200, tint: '80,96,120', a: 0.14, name: '地渊阴寒' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '30,36,48', bot: '8,10,12', name: '地渊夜色' }
  ];

  // 灵界·地渊 冥河之地：河上没有船，只有一层浮着的黑雾，雾里伸着手；
  // 元瑶在雾边等他，破禁、取物、布转轮聚阴阵，阵成拔掉四合体老妖下的印记，
  // 黑雾一卷，再睁眼是青元子那间摆满药架的石室。
  // 开场九句读 MAP_STORIES.minghe。
  var MH_ZONES = [
    { kind: 'cavern',   x: -420, y: -420, w: 1000, h: 900,  ceil: 320, seed: 9, name: '冥河穹顶' },
    { kind: 'cavefloor', x: -420, y: 90, w: 1000, h: 740,  speed: 0.95, name: '冥河石岸' },
    { kind: 'river',    x: -420, y: -260, w: 1000, h: 360, name: '冥河黑水' },
    { kind: 'boulder',  x: -400, y: 120, w: 180,  h: 84,   seed: 6,  name: '岸边断石·左' },
    { kind: 'boulder',  x: 230,  y: 150, w: 160,  h: 76,   seed: 12, name: '岸边断石·右' },
    { kind: 'stele',    x: -300, y: 40,  w: 30,   h: 72,   name: '冥河古碑' },
    { kind: 'reeds',    x: -420, y: 130, w: 1000, h: 90,   a: 0.20, name: '岸边枯苇' },
    { kind: 'stoneDoor', x: 190, y: -140, w: 130, h: 190,  hidden: true, name: '冥河禁制石门' },
    { kind: 'array',    x: -180, y: 60,  w: 300,  h: 180,  lit: 0, hidden: true, name: '转轮聚阴阵' },
    { kind: 'spiritburst', x: -120, y: -40, w: 280, h: 230, a: 0, hidden: true, name: '印记拔除' },
    { kind: 'mist',     x: -420, y: -140, w: 1000, h: 260, tint: '30,32,40', a: 0.44, name: '冥河黑雾' },
    { kind: 'mist',     x: -420, y: 60,  w: 1000, h: 160,  tint: '80,90,110', a: 0.12, name: '岸边阴气' },
    { kind: 'cavern',   x: -420, y: -420, w: 1000, h: 900, ceil: 280, seed: 4, hidden: true, name: '石室穹顶' },
    { kind: 'cavefloor', x: -420, y: 10, w: 1000, h: 820,  speed: 0.96, hidden: true, name: '石室石地' },
    { kind: 'table',    x: -250, y: 40,  w: 150,  h: 60,   hidden: true, name: '药架·左' },
    { kind: 'table',    x: 90,   y: 40,  w: 150,  h: 60,   hidden: true, name: '药架·右' },
    { kind: 'stonelamp', x: -140, y: -40, w: 36,  h: 76,   hidden: true, name: '石室石灯·左' },
    { kind: 'stonelamp', x: 170,  y: -40, w: 36,  h: 76,   hidden: true, name: '石室石灯·右' },
    { kind: 'duskmask', x: -420, y: -420, w: 1000, h: 1060, a: 0.42, top: '40,46,62', bot: '8,10,14', name: '河面无光' }
  ];

  // 灵界·雷鸣大陆 天云城：十三族的旗子插满城头，旧货摊最里头压着一件破损的天外魔甲；
  // 夜里客栈窗外，被夺舍的向之礼朝他一笑，怀里的旧令牌忽然发烫——广寒令。
  // 开场九句读 MAP_STORIES.shisan。
  var SS_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.97, name: '天云城土街' },
    { kind: 'paved',    x: -420, y: 30,   w: 1000, h: 830,  speed: 0.99, name: '天云城石街' },
    { kind: 'wall',     x: -420, y: -378, w: 1000, h: 340,  name: '天云城头' },
    { kind: 'banner',   x: -350, y: -300, w: 52,   h: 190,  red: true,  name: '十三族旗·赤' },
    { kind: 'banner',   x: -220, y: -310, w: 52,   h: 190,  dark: true, name: '十三族旗·墨' },
    { kind: 'banner',   x: 130,  y: -300, w: 52,   h: 190,  red: true,  name: '十三族旗·朱' },
    { kind: 'shed',     x: 40,   y: -200, w: 250,  h: 120,  name: '旧货摊的棚' },
    { kind: 'house',    x: -250, y: -270, w: 220,  h: 190,  block: true, fill: '#4a4038', roof: '#2e2822', name: '客栈门面' },
    { kind: 'table',    x: 60,   y: 60,   w: 140,  h: 40,   block: true, name: '旧货摊面' },
    { kind: 'stall',    x: 210,  y: 90,   w: 90,   h: 56,   block: true, name: '傀儡货架' },
    { kind: 'crate',    x: -60,  y: 130,  w: 86,   h: 34,   name: '没拆的货箱' },
    { kind: 'crate',    x: -280, y: 90,   w: 90,   h: 36,   name: '灵药箱' },
    { kind: 'lamp',     x: -120, y: -240, w: 240,  h: 60,   name: '客栈檐下灯' },
    { kind: 'stonelamp', x: -230, y: -40, w: 36,  h: 72,   name: '街口石灯·左' },
    { kind: 'stonelamp', x: 250,  y: -40, w: 36,  h: 72,   name: '街口石灯·右' },
    { kind: 'spiritburst', x: 70, y: -70, w: 190, h: 160, a: 0, hidden: true, name: '魔甲微光' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 170,  tint: '148,144,136', a: 0.10, name: '街面浮尘' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0, hidden: true, top: '34,38,58', bot: '10,12,20', name: '天云城的夜' }
  ];

  // 灵界·雷鸣大陆 魔金山脉：山是黑的，石缝里冒紫气；山坳里一头合体级魔猿，
  // 怀里抱着半截玄天残刃。开场六句读 MAP_STORIES.mojin，收尾五句读 mojin_out。
  var MJ_ZONES = [
    { kind: 'cavefloor', x: -420, y: -378, w: 1000, h: 1060, speed: 0.94, name: '魔金黑石山道' },
    { kind: 'boulder',  x: -420, y: -270, w: 420,  h: 340,  seed: 4,  block: true, name: '黑山绝壁·左' },
    { kind: 'boulder',  x: 40,   y: -290, w: 420,  h: 360,  seed: 11, block: true, name: '黑山绝壁·右' },
    { kind: 'boulder',  x: -320, y: 150,  w: 170,  h: 84,   seed: 6,  name: '山道碎石·左' },
    { kind: 'boulder',  x: 210,  y: 165,  w: 160,  h: 78,   seed: 9,  name: '山道碎石·右' },
    { kind: 'reeds',    x: -420, y: 120,  w: 1000, h: 100,  a: 0.14, name: '石缝枯草' },
    { kind: 'spiritburst', x: 60, y: -40, w: 200, h: 170,  a: 0, hidden: true, name: '残刃幽光' },
    { kind: 'mist',     x: -420, y: 40,   w: 1000, h: 200,  tint: '110,58,150', a: 0.11, name: '山缝紫气' },
    { kind: 'mist',     x: -420, y: 210,  w: 1000, h: 120,  tint: '90,50,120',  a: 0.07, name: '贴身紫雾' },
    { kind: 'mist',     x: 180,  y: 30,   w: 320,  h: 160,  tint: '132,66,168', a: 0, hidden: true, name: '山头紫气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.34, top: '40,26,52', bot: '8,6,10', name: '黑山压光' }
  ];

  // 灵界·广寒界：寒气三千年不散，寒玉台前一具青铜傀儡，守着一界的灵药与万妙丹；
  // 关在界里三年，出关时本体与第二元婴一齐到炼虚后期。开场七句读 MAP_STORIES.guanghan，
  // 收尾五句读 guanghan_out。
  var GH_ZONES = [
    { kind: 'cavern',    x: -420, y: -420, w: 1000, h: 980, ceil: 300, seed: 6, name: '广寒界冰穹' },
    { kind: 'paved',     x: -420, y: 40,  w: 1000, h: 820, speed: 0.92, jade: true, name: '广寒界玉台' },
    { kind: 'icestatue', x: -160, y: -200, w: 90,  h: 210, a: 0.94, name: '冰柱·左' },
    { kind: 'icestatue', x: 220,  y: -190, w: 86,  h: 200, a: 0.94, name: '冰柱·右' },
    { kind: 'boulder',   x: -330, y: 130,  w: 150, h: 76,  seed: 6,  pale: true, name: '冻石·左' },
    { kind: 'boulder',   x: 190,  y: 150,  w: 140, h: 70,  seed: 10, pale: true, name: '冻石·右' },
    { kind: 'stoneblock', x: -100, y: 20,  w: 220, h: 70,  name: '寒玉台' },
    { kind: 'stonelamp', x: -260, y: -40, w: 36,  h: 76,  name: '冰灯·左' },
    { kind: 'stonelamp', x: 240,  y: -40, w: 36,  h: 76,  name: '冰灯·右' },
    { kind: 'spiritburst', x: -60, y: -80, w: 190, h: 150, a: 0, hidden: true, name: '傀儡幽蓝' },
    { kind: 'rack',      x: -190, y: 20,  w: 96,  h: 46, hidden: true, name: '药架·左' },
    { kind: 'rack',      x: 130,  y: 20,  w: 96,  h: 46, hidden: true, name: '药架·右' },
    { kind: 'array',     x: -160, y: 80,  w: 320, h: 190, lit: 0, hidden: true, name: '跨大陆传送阵' },
    { kind: 'spiritburst', x: -140, y: -60, w: 280, h: 240, a: 0, hidden: true, name: '传送白光' },
    { kind: 'mist',      x: -420, y: 60,  w: 1000, h: 270, tint: '198,220,232', a: 0.16, name: '界中寒气' },
    { kind: 'mist',      x: -420, y: 260, w: 1000, h: 120, tint: '186,206,220', a: 0.09, name: '贴地霜气' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.16, top: '120,146,166', bot: '22,30,38', name: '寒气压光' }
  ];

  // 灵界·圣岛 灵皇大比擂场：百族的旗围着石台，台上只认胜负，不认来历。
  // 开场四句读 MAP_STORIES.linghuang，收尾四句读 linghuang_out。
  var LH_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.96, name: '圣岛石坪' },
    { kind: 'paved',    x: -420, y: 40,   w: 1000, h: 820,  speed: 0.99, name: '擂台青石' },
    { kind: 'rampart',  x: -420, y: -378, w: 1000, h: 320,  name: '擂台看台' },
    { kind: 'banner',   x: -160, y: -300, w: 52,   h: 190,  red: true,  name: '百族旗·赤' },
    { kind: 'banner',   x: -40,  y: -310, w: 52,   h: 190,  dark: true, name: '百族旗·墨' },
    { kind: 'banner',   x: 80,   y: -300, w: 52,   h: 190,  red: true,  name: '百族旗·朱' },
    { kind: 'banner',   x: 200,  y: -310, w: 52,   h: 190,  dark: true, name: '百族旗·玄' },
    { kind: 'post',     x: -190, y: -100, w: 26,   h: 160,  block: true, name: '擂台石柱·左' },
    { kind: 'post',     x: 190,  y: -100, w: 26,   h: 160,  block: true, name: '擂台石柱·右' },
    { kind: 'stonelamp', x: -260, y: -40, w: 36,  h: 76,   name: '看台石灯·左' },
    { kind: 'stonelamp', x: 250,  y: -40, w: 36,  h: 76,   name: '看台石灯·右' },
    { kind: 'table',    x: -90,  y: 190,  w: 120,  h: 38,   block: true, name: '台边石案' },
    { kind: 'boulder',  x: -340, y: 150,  w: 150,  h: 76,   seed: 5, name: '看台碎石·左' },
    { kind: 'boulder',  x: 210,  y: 170,  w: 140,  h: 70,   seed: 9, name: '看台碎石·右' },
    { kind: 'spiritburst', x: 60, y: -60, w: 200, h: 170,  a: 0, hidden: true, name: '灵光' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 170,  tint: '206,212,214', a: 0.10, name: '圣岛云气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.12, top: '140,142,140', bot: '44,46,44', name: '擂台压光' }
  ];

  // 灵界·天渊城 东面石壁洞府外：刚进阶合体，长老会与谷家前后脚上门；
  // 名册、帖子、灵皇大比请柬三张纸压在石案上。开场七句读 MAP_STORIES.liangzu。
  var LZ_ZONES = [
    { kind: 'ground',    x: -420, y: -378, w: 1000, h: 1060, speed: 0.96, name: '天渊城石壁下' },
    { kind: 'rockfloor', x: -420, y: 40,   w: 1000, h: 820,  speed: 0.97, name: '洞府前石坪' },
    { kind: 'wall',      x: -420, y: -378, w: 1000, h: 340,  name: '天渊城石壁' },
    { kind: 'stoneDoor', x: -60,  y: -150, w: 130,  h: 210,  pale: true, name: '东面洞府石门' },
    { kind: 'stonelamp', x: -220, y: -40,  w: 36,   h: 76,   name: '洞府石灯·左' },
    { kind: 'stonelamp', x: 150,  y: -40,  w: 36,   h: 76,   name: '洞府石灯·右' },
    { kind: 'banner',    x: 30,   y: -240, w: 50,   h: 180,  red: true, hidden: true, name: '谷家旗' },
    { kind: 'stoneblock', x: -180, y: 100, w: 90,  h: 40,  block: true, name: '洞府石案' },
    { kind: 'crate',     x: 200,  y: 120,  w: 86,   h: 34,   hidden: true, name: '长老会的名册箱' },
    { kind: 'mist',      x: -420, y: 60,   w: 1000, h: 170,  tint: '150,152,148', a: 0.10, name: '石壁浮尘' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.14, top: '150,150,146', bot: '52,52,50', name: '午后压光' }
  ];

  // 灵界·九仙山 万宝大会：摊子从山脚排到半山；海大少拉客、白果儿冰髓之体、
  // 器灵子护师姐，山那头还有一位天元圣皇。开场八句读 MAP_STORIES.jiuxian。
  var JX_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '九仙山脚' },
    { kind: 'paved',    x: -420, y: 40,   w: 1000, h: 820,  speed: 0.99, name: '大会石道' },
    { kind: 'stall',    x: -180, y: 40,   w: 100,  h: 60,   block: true, name: '灵药摊' },
    { kind: 'stall',    x: -20,  y: 30,   w: 100,  h: 60,   block: true, name: '法宝摊' },
    { kind: 'stall',    x: 140,  y: 50,   w: 100,  h: 60,   block: true, name: '傀儡摊' },
    { kind: 'banner',   x: -120, y: -240, w: 50,   h: 180,  red: true, name: '万宝大会旗' },
    { kind: 'banner',   x: 60,   y: -250, w: 50,   h: 180,  dark: true, name: '万宝大会旗·墨' },
    { kind: 'stall',    x: -240, y: 120,  w: 100,  h: 60,   block: true, name: '符箓摊' },
    { kind: 'stall',    x: 60,   y: 140,  w: 100,  h: 60,   block: true, name: '妖丹摊' },
    { kind: 'table',    x: -300, y: 120,  w: 120,  h: 38,   block: true, name: '摊边石案' },
    { kind: 'herb',     x: -260, y: 150,  w: 90,   h: 40,   name: '摊上灵草' },
    { kind: 'crate',    x: 200,  y: 150,  w: 86,   h: 34,   name: '待卖的货箱' },
    { kind: 'stonelamp', x: -240, y: -40, w: 36,  h: 76,   name: '山道石灯·左' },
    { kind: 'stonelamp', x: 180,  y: -40, w: 36,  h: 76,   name: '山道石灯·右' },
    { kind: 'boulder',  x: -380, y: 170,  w: 150,  h: 76,   seed: 7, name: '山脚碎石·左' },
    { kind: 'boulder',  x: 220,  y: 180,  w: 140,  h: 70,   seed: 11, name: '山脚碎石·右' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 170,  tint: '200,196,180', a: 0.10, name: '山岚' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.10, top: '150,146,132', bot: '52,50,46', name: '午后天光' }
  ];

  // 灵界·黑域交换会：没有城，只有一片石屋；台上摆的东西一件比一件邪门。
  // 韩立换副面孔又遮住身形进场，齐天锣被秦氏姐妹换走，散场时有人提了一句冰凤。
  // 开场八句读 MAP_STORIES.heiyu。
  var HYU_ZONES = [
    { kind: 'wall',      x: -420, y: -378, w: 1000, h: 380,  name: '黑域石屋壁' },
    { kind: 'rockfloor', x: -420, y: 40,  w: 1000, h: 820,  speed: 0.97, name: '交换会石地' },
    { kind: 'stoneblock', x: -100, y: 60, w: 220, h: 60,   block: true, name: '交换石台' },
    { kind: 'banner',    x: -300, y: -250, w: 50,  h: 180,  dark: true, name: '黑域旗·左' },
    { kind: 'banner',    x: 210,  y: -250, w: 50,  h: 180,  dark: true, name: '黑域旗·右' },
    { kind: 'crate',     x: -260, y: 120,  w: 86,  h: 34,   name: '台下的货箱·左' },
    { kind: 'crate',     x: 180,  y: 140,  w: 86,  h: 34,   name: '台下的货箱·右' },
    { kind: 'table',     x: 60,   y: 150,  w: 120, h: 38,   block: true, name: '秦氏姐妹的货案' },
    { kind: 'stonelamp', x: -150, y: -40, w: 36,  h: 76,   name: '石屋灯·左' },
    { kind: 'stonelamp', x: 180,  y: -40, w: 36,  h: 76,   name: '石屋灯·右' },
    { kind: 'spiritburst', x: -20, y: 10, w: 180, h: 150,  a: 0, hidden: true, name: '齐天锣雷音' },
    { kind: 'mist',      x: -420, y: 60,  w: 1000, h: 190,  tint: '96,92,104', a: 0.16, name: '石屋阴气' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.18, top: '44,40,52', bot: '10,9,12', name: '黑域压光' }
  ];

  // 灵界·陇家祖地：护山大阵被撕开一道口子，阵里祭坛捆着器灵子；
  // 坛后站起来须发皆白的陇家老祖，巨猿真身，气息比山还沉。
  // 开场六句读 MAP_STORIES.longjia，收尾三句读 longjia_out。
  var LJ_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '陇家祖地山场' },
    { kind: 'rampart',  x: -420, y: -378, w: 1000, h: 360,  name: '陇家山门墙' },
    { kind: 'boulder',  x: -420, y: -250, w: 360,  h: 300,  seed: 5,  name: '祖地山壁·左' },
    { kind: 'boulder',  x: 70,   y: -260, w: 360,  h: 310,  seed: 12, name: '祖地山壁·右' },
    { kind: 'banner',   x: -190, y: -260, w: 50,   h: 180,  dark: true, name: '陇家旗·左' },
    { kind: 'banner',   x: 160,  y: -270, w: 50,   h: 180,  dark: true, name: '陇家旗·右' },
    { kind: 'array',    x: -240, y: -20,  w: 480,  h: 220,  lit: 0.18, broken: 0.55, name: '护山大阵残纹' },
    { kind: 'stoneblock', x: -80, y: 20, w: 200, h: 76,    block: true, name: '血祭石坛' },
    { kind: 'bloodpool', x: -120, y: 120, w: 300,  h: 90,  a: 0.5,  name: '坛前血水' },
    { kind: 'boulder',  x: 150,  y: -30,  w: 200,  h: 110, hidden: true, seed: 7, name: '塌下的山石·一' },
    { kind: 'boulder',  x: 210,  y: 70,   w: 160,  h: 90,  hidden: true, seed: 3, name: '塌下的山石·二' },
    { kind: 'mist',     x: 60,   y: 40,   w: 420,  h: 160, tint: '150,142,130', a: 0, hidden: true, name: '山门烟尘' },
    { kind: 'stonelamp', x: -260, y: -40, w: 36,  h: 76,   name: '祖地石灯·左' },
    { kind: 'stonelamp', x: 220,  y: -40, w: 36,  h: 76,   name: '祖地石灯·右' },
    { kind: 'spiritburst', x: 40, y: -60, w: 240, h: 200,  a: 0, hidden: true, name: '巨猿法相' },
    { kind: 'reeds',    x: -420, y: 200,  w: 1000, h: 100,  a: 0.16, name: '山场荒草' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 180,  tint: '104,96,110', a: 0.14, name: '祖地阴气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.22, top: '60,52,64', bot: '14,12,16', name: '祖地压光' }
  ];

  // 灵界·圣岛 迷天楼：楼身白得晃眼，一层比一层难上；四层上两名女修自报姓秦，
  // 用广寒界灵药换他手里那面齐天锣，秤上一枚真灵之魄压得秤杆抬不起头。
  // 开场七句读 MAP_STORIES.shengdao。
  var SD_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.97, name: '圣岛石地' },
    { kind: 'paved',    x: -420, y: 40,   w: 1000, h: 820,  speed: 0.99, jade: true, name: '迷天楼四层' },
    { kind: 'wall',     x: -420, y: -378, w: 1000, h: 330,  name: '白玉楼墙' },
    { kind: 'table',    x: -60,  y: 70,   w: 140,  h: 40,   block: true, name: '换货柜台' },
    { kind: 'table',    x: 120,  y: 130,  w: 110,  h: 36,   block: true, name: '灵药货案' },
    { kind: 'crate',    x: -250, y: 110,  w: 86,   h: 34,   name: '没拆的货箱' },
    { kind: 'crate',    x: 210,  y: 160,  w: 86,   h: 34,   name: '广寒界灵药箱' },
    { kind: 'stonelamp', x: -200, y: -40, w: 36,  h: 76,   name: '楼灯·左' },
    { kind: 'stonelamp', x: 220,  y: -40, w: 36,  h: 76,   name: '楼灯·右' },
    { kind: 'spiritburst', x: 0, y: 20,  w: 160, h: 130,  a: 0, hidden: true, name: '真灵之魄' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 150,  tint: '210,212,206', a: 0.08, name: '楼中云气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.06, top: '200,200,194', bot: '120,120,116', name: '楼光' }
  ];

  // 灵界·万灵台 真灵世家大典：三层高台，台心一道血槽从台顶流到台脚；
  // 台上放出万灵兽，四足踏地，血槽里的血跟着一荡。开场六句读 MAP_STORIES.zhenling，
  // 收尾四句读 zhenling_out。
  var ZL_ZONES = [
    { kind: 'ground',    x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '万灵台广场' },
    { kind: 'paved',     x: -420, y: 40,   w: 1000, h: 820,  speed: 0.99, name: '台前青石' },
    { kind: 'rampart',   x: -420, y: -378, w: 1000, h: 330,  name: '世家看台' },
    { kind: 'stoneblock', x: -120, y: 30,  w: 280,  h: 80,   block: true, name: '万灵台' },
    { kind: 'bloodpool', x: -120, y: 104,  w: 280,  h: 24,   a: 0.88, name: '台心血槽' },
    { kind: 'bloodpool', x: -100, y: 128,  w: 240,  h: 56,   a: 0.45, name: '槽下血渍' },
    { kind: 'banner',    x: -330, y: -300, w: 50,   h: 180,  red: true, name: '世家旗·赤' },
    { kind: 'banner',    x: -200, y: -310, w: 50,   h: 180,  dark: true, name: '世家旗·墨' },
    { kind: 'banner',    x: 120,  y: -300, w: 50,   h: 180,  red: true, name: '世家旗·朱' },
    { kind: 'banner',    x: 250,  y: -310, w: 50,   h: 180,  dark: true, name: '世家旗·玄' },
    { kind: 'post',      x: -190, y: -100, w: 26,   h: 160,  block: true, name: '台柱·左' },
    { kind: 'post',      x: 200,  y: -100, w: 26,   h: 160,  block: true, name: '台柱·右' },
    { kind: 'beastshadow', x: 40, y: 90, w: 240,  h: 200,  a: 0, hidden: true, name: '万灵兽' },
    { kind: 'spiritburst', x: 40, y: -40, w: 220, h: 180,  a: 0, hidden: true, name: '万灵兽灵光' },
    { kind: 'stonelamp', x: -260, y: -40, w: 36,  h: 76,   name: '看台石灯·左' },
    { kind: 'stonelamp', x: 240,  y: -40, w: 36,  h: 76,   name: '看台石灯·右' },
    { kind: 'mist',      x: -420, y: 60,  w: 1000, h: 170,  tint: '120,110,120', a: 0.12, name: '台上血气' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.22, top: '70,62,70', bot: '16,14,18', name: '大典压光' }
  ];

  // 灵界·天渊城 议事厅：十个人族、灵族合体围着一张长案，桌上摊开魔界草图；
  // 洗灵池在苦灵岛，池里一天抵外面一年，岛上有两位始祖镇守。开场六句读 MAP_STORIES.mojie。
  var MJG_ZONES = [
    { kind: 'wall',      x: -420, y: -378, w: 1000, h: 400,  name: '议事厅石壁' },
    { kind: 'rockfloor', x: -420, y: 40,  w: 1000, h: 820,  speed: 0.97, name: '议事厅石地' },
    { kind: 'table',     x: -60,  y: 90,  w: 360,  h: 50,   block: true, name: '议事长案' },
    { kind: 'banner',    x: -330, y: -250, w: 50,  h: 180,  dark: true, name: '魔界旗·左' },
    { kind: 'banner',    x: 250,  y: -250, w: 50,  h: 180,  red: true,  name: '魔界旗·右' },
    { kind: 'stonelamp', x: -260, y: -40, w: 36,  h: 76,   name: '厅中石灯·左' },
    { kind: 'stonelamp', x: 240,  y: -40, w: 36,  h: 76,   name: '厅中石灯·右' },
    { kind: 'crate',     x: -300, y: 150, w: 86,  h: 34,   name: '卷宗箱' },
    { kind: 'spiritburst', x: 60, y: 10, w: 200, h: 150,  a: 0, hidden: true, name: '草图幽光' },
    { kind: 'mist',      x: -420, y: 60,  w: 1000, h: 160,  tint: '120,112,120', a: 0.10, name: '厅中烟气' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.18, top: '60,54,64', bot: '14,12,16', name: '议事压光' }
  ];

  // 灵界·地渊 冥河河滩：河心洞府还亮着灯，河滩上伏着守了几百年的刑兽；
  // 他把材料一样一样摆开。开场五句读 MAP_STORIES.diyuan2，收尾三句读 diyuan2_out。
  var DY2_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 0.94, name: '冥河河滩' },
    { kind: 'stream',  x: -420, y: -220, w: 1000, h: 180,  name: '冥河' },
    { kind: 'boulder', x: -360, y: 150,  w: 160,  h: 80,   seed: 5,  name: '礁石·左' },
    { kind: 'boulder', x: 180,  y: 170,  w: 160,  h: 80,   seed: 9,  name: '礁石·右' },
    { kind: 'reeds',   x: -420, y: 220,  w: 1000, h: 100,  a: 0.18, name: '河滩枯苇' },
    { kind: 'beastshadow', x: 40, y: 60, w: 220, h: 190,  a: 0, hidden: true, name: '刑兽' },
    { kind: 'table',   x: -120, y: 80,   w: 130,  h: 40,   block: true, name: '摊材料的石案' },
    { kind: 'spiritburst', x: 20, y: -20, w: 200, h: 180,  a: 0, hidden: true, name: '冥河幽光' },
    { kind: 'stonelamp', x: -240, y: -20, w: 36,  h: 76,   name: '河滩石灯·左' },
    { kind: 'stonelamp', x: 130,  y: -20, w: 36,  h: 76,   name: '河滩石灯·右' },
    { kind: 'mist',    x: -420, y: 40,   w: 1000, h: 160,  tint: '110,120,130', a: 0.16, name: '河雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '40,44,56', bot: '10,11,14', name: '地渊压光' }
  ];

  // 灵界·天渊城外荒原：出城三日，天上裂出一块黑斑，不散也不动，像贴在天空上的疤；
  // 海大少、白果儿、器灵子都在，黑斑正悬在倚天城方向。开场九句读 MAP_STORIES.moban。
  var MB_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 0.96, name: '天渊城外荒原' },
    { kind: 'boulder', x: -360, y: 150,  w: 160,  h: 80,   seed: 6,  block: true, name: '荒原石·左' },
    { kind: 'boulder', x: 200,  y: 170,  w: 150,  h: 76,   seed: 10, block: true, name: '荒原石·右' },
    { kind: 'reeds',   x: -420, y: 210,  w: 1000, h: 110,  a: 0.18, name: '荒原枯草' },
    { kind: 'beastshadow', x: 40, y: -310, w: 190, h: 180, a: 0, hidden: true, name: '魔斑' },
    { kind: 'spiritburst', x: 130, y: -320, w: 140, h: 190, a: 0, hidden: true, name: '魔斑幽光' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 170,  tint: '176,166,146', a: 0.10, name: '荒原尘雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.10, top: '170,160,140', bot: '60,54,44', name: '天光压暗' }
  ];

  // 灵界·去倚天城的路上：三头魔尊从云里压下来，为首的力尊者提着一把黑锁；
  // 锁里传出一个很轻的声音。开场五句读 MAP_STORIES.huangquan，收尾五句读 huangquan_out。
  var HQ_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '魔云下的荒路' },
    { kind: 'boulder', x: -420, y: -280, w: 340,  h: 300,  seed: 4,  block: true, name: '云下石崖·左' },
    { kind: 'boulder', x: 80,   y: -290, w: 340,  h: 310,  seed: 12, block: true, name: '云下石崖·右' },
    { kind: 'reeds',   x: -420, y: 200,  w: 1000, h: 110,  a: 0.16, name: '荒路枯草' },
    { kind: 'spiritburst', x: 60, y: -60, w: 220, h: 180, a: 0, hidden: true, name: '黑锁魔光' },
    { kind: 'stonelamp', x: -240, y: -40, w: 36,  h: 76,   name: '荒路石灯·左' },
    { kind: 'stonelamp', x: 220,  y: -40, w: 36,  h: 76,   name: '荒路石灯·右' },
    { kind: 'mist',    x: -420, y: 40,   w: 1000, h: 200,  tint: '70,60,86', a: 0.12, name: '魔气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.18, top: '34,28,44', bot: '8,6,10', name: '魔云压光' }
  ];

  // 灵界·倚天城：三十丈城墙下堆的不是尸首，是被抽干了血的壳子；烟尊者踏空而下，
  // 阴刹与阳刹一前一后围上来。开场五句读 MAP_STORIES.yitian，收尾四句读 yitian_out。
  var YT_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '倚天城下荒场' },
    { kind: 'rampart',  x: -420, y: -378, w: 1000, h: 380,  name: '倚天城墙' },
    { kind: 'bloodpool', x: -300, y: 150, w: 500,  h: 100,  a: 0.55, name: '城下血泊' },
    { kind: 'bones',    x: -420, y: 200,  w: 1000, h: 90,   a: 0.60, name: '抽干的壳子' },
    { kind: 'banner',   x: -150, y: -300, w: 50,   h: 180,  dark: true, name: '魔族旗·左' },
    { kind: 'banner',   x: 210,  y: -300, w: 50,   h: 180,  red: true,  name: '魔族旗·右' },
    { kind: 'boulder',  x: -360, y: 120,  w: 150,  h: 76,   seed: 6,  block: true, name: '城下碎石·左' },
    { kind: 'boulder',  x: 220,  y: 140,  w: 140,  h: 70,   seed: 9,  name: '城下碎石·右' },
    { kind: 'ruin',     x: 40,   y: -260, w: 320,  h: 250,  hidden: true, name: '塌了的城墙' },
    { kind: 'stonelamp', x: -260, y: -40, w: 36,  h: 76,   name: '城下石灯·左' },
    { kind: 'stonelamp', x: 240,  y: -40, w: 36,  h: 76,   name: '城下石灯·右' },
    // 城破之后：箭筐倒在血泊边上，甲士的尸身没人收
    { kind: 'skeleton',  x: 54,   y: 148, w: 76,  h: 46,   lit: 0, name: '甲士遗骸' },
    { kind: 'crate',     x: -150, y: 250, w: 120, h: 32,   name: '散落的箭筐' },
    { kind: 'banner',   x: -330, y: -296, w: 46,  h: 150,  broken: true, dark: true, name: '折断的倚天门旗' },
    { kind: 'spiritburst', x: 60, y: -60, w: 220, h: 180,  a: 0, hidden: true, name: '血光' },
    { kind: 'mist',     x: -420, y: 40,   w: 1000, h: 180,  tint: '120,50,60', a: 0.16, name: '血气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '60,34,40', bot: '12,8,10', name: '血云压光' }
  ];

  // 灵界·天渊城头：逃进蛮荒与雷云子摆下双重雷阵后回城，城头坐着穿得比谁都干净的青龙上人。
  // 开场五句读 MAP_STORIES.tianzhan，收尾四句读 tianzhan_out。
  var TZ_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.97, name: '天渊城头石坪' },
    { kind: 'rampart',  x: -420, y: -378, w: 1000, h: 360,  name: '天渊城头' },
    { kind: 'banner',   x: -150, y: -300, w: 50,   h: 180,  red: true,  name: '天渊城旗' },
    { kind: 'banner',   x: 210,  y: -300, w: 50,   h: 180,  dark: true, name: '魔族旗' },
    { kind: 'boulder',  x: -360, y: 140,  w: 150,  h: 76,   seed: 5,  block: true, name: '城头碎石·左' },
    { kind: 'stonelamp', x: -240, y: -40, w: 36,  h: 76,   name: '城头石灯·左' },
    { kind: 'stonelamp', x: 230,  y: -40, w: 36,  h: 76,   name: '城头石灯·右' },
    { kind: 'bloodpool', x: -200, y: 170, w: 400,  h: 90,   a: 0.40, name: '城头血渍' },
    // 城头不是空坪：阵台还在，箭筐堆在墙根
    { kind: 'array',    x: -90,  y: 40,   w: 270,  h: 130, lit: 0.10, broken: 0, name: '城头阵台' },
    { kind: 'crate',    x: 278,  y: 150, w: 116, h: 32,   name: '守城箭筐' },
    { kind: 'spiritburst', x: 60, y: -50, w: 220, h: 170,  a: 0, hidden: true, name: '青龙法相' },
    { kind: 'mist',     x: -420, y: 50,   w: 1000, h: 170,  tint: '110,120,140', a: 0.14, name: '城头云气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.20, top: '90,96,110', bot: '20,22,28', name: '夜战压光' }
  ];

  // 魔界·血鸦城：伪魔珠压着气息，压不住城里的味道；集市上卖异魔金，也卖刚剥下来的皮；
  // 兽潮来得比消息快，城墙一破，街上全是爬的飞的；角落里还躲着一个活的朱果儿。
  // 开场七句读 MAP_STORIES.xueya。
  var XY_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.96, name: '血鸦城土街' },
    { kind: 'paved',    x: -420, y: 40,   w: 1000, h: 820,  speed: 0.99, name: '血鸦城石街' },
    { kind: 'wall',     x: -420, y: -378, w: 1000, h: 360,  name: '魔界石墙' },
    // 街口两栋楼：一间客栈、一间赤红魔铺 —— 集市是挤在这些楼底下的一条窄街
    { kind: 'house',    x: -312, y: -252, w: 152,  h: 172,  fill: '#5c3a3a', roof: '#2e1f22', block: true, name: '血鸦城客栈' },
    { kind: 'house',    x: 178,  y: -244, w: 148,  h: 164,  fill: '#6a3330', roof: '#331d1c', name: '赤红魔铺' },
    { kind: 'banner',   x: -150, y: -232, w: 50,   h: 156,  dark: true, name: '血鸦旗·左' },
    { kind: 'banner',   x: 96,   y: -300, w: 50,   h: 180,  dark: true, name: '血鸦旗·右' },
    { kind: 'banner',   x: -284, y: -60,  w: 34,   h: 108,  dark: true, name: '杂料摊幌子' },
    { kind: 'banner',   x: 246,  y: -56,  w: 34,   h: 104,  red: true,  name: '魔铺幌子' },
    { kind: 'stall',    x: -200, y: 50,   w: 100,  h: 60,   block: true, name: '异魔金摊' },
    { kind: 'stall',    x: 120,  y: 40,   w: 100,  h: 60,   block: true, name: '剥皮摊' },
    { kind: 'rack',     x: 190,  y: 120,  w: 96,   h: 46,   block: true, name: '晾皮的架子' },
    // 窄街两侧摊挤着摊：左边杂料，右边魔器，摊后还堆着没出手的血光晶
    { kind: 'stall',    x: -352, y: 130,  w: 88,   h: 52,   block: true, name: '杂料摊' },
    { kind: 'stall',    x: 292,  y: 118,  w: 88,   h: 52,   block: true, name: '魔器摊' },
    { kind: 'crate',    x: 248,  y: 62,   w: 104,  h: 30,   name: '血光晶货箱' },
    { kind: 'bones',    x: -420, y: 200,  w: 1000, h: 90,   a: 0.55, name: '剥下来的骨与皮' },
    { kind: 'bloodpool', x: -260, y: 150, w: 320,  h: 80,   a: 0.40, name: '摊前的血' },
    { kind: 'crate',    x: -60,  y: 140,  w: 86,   h: 34,   name: '魔金货箱' },
    { kind: 'beastshadow', x: -100, y: 110, w: 160,  h: 150,  a: 0, hidden: true, name: '兽潮·左' },
    { kind: 'beastshadow', x: 240,  y: 120, w: 150,  h: 140,  a: 0, hidden: true, name: '兽潮·右' },
    { kind: 'stonelamp', x: -240, y: -40, w: 36,  h: 76,   name: '街口魔灯·左' },
    { kind: 'stonelamp', x: 230,  y: -40, w: 36,  h: 76,   name: '街口魔灯·右' },
    // 城就修在血光晶矿脉上：街底一层暗红，是矿脉透上来的光
    { kind: 'mist',     x: -420, y: -60,  w: 1000, h: 170,  tint: '148,58,66', a: 0.10, name: '矿脉红光' },
    { kind: 'mist',     x: -420, y: 40,   w: 1000, h: 180,  tint: '96,70,90', a: 0.14, name: '城里的腥气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.24, top: '56,34,48', bot: '12,8,12', name: '魔界压光' }
  ];

  // 魔界·幻啸沙漠：风会叫，叫着叫着风里就长出兽来；青鸾真血在沙底下，
  // 兽尊殿的魔尊比我先到。开场四句读 MAP_STORIES.huanxiao，收尾三句读 huanxiao_out。
  var HX_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, speed: 0.94, name: '幻啸沙漠' },
    { kind: 'boulder', x: -360, y: 140,  w: 170,  h: 80,   seed: 6,  block: true, name: '风蚀石·左' },
    { kind: 'boulder', x: 190,  y: 160,  w: 160,  h: 76,   seed: 10, block: true, name: '风蚀石·右' },
    // 禁地不是一片空沙：前石后石错着叠，沙面上散着一层旧骨
    { kind: 'boulder', x: -330, y: 96,   w: 104,  h: 50,   seed: 4,  name: '风蚀石·后左' },
    { kind: 'boulder', x: 296,  y: 92,   w: 100,  h: 48,   seed: 8,  name: '风蚀石·后右' },
    { kind: 'bones',   x: -420, y: 96,   w: 1000, h: 66,   a: 0.32, name: '沙面散骨' },
    { kind: 'bones',   x: -420, y: 210,  w: 1000, h: 90,   a: 0.35, name: '沙下兽骨' },
    { kind: 'reeds',   x: -420, y: 190,  w: 1000, h: 100,  a: 0.10, name: '沙边枯草' },
    { kind: 'spiritburst', x: 0, y: 10,  w: 200, h: 160,  a: 0, hidden: true, name: '青鸾真血' },
    { kind: 'mist',    x: -420, y: 40,   w: 1000, h: 220,  tint: '196,172,128', a: 0.14, name: '幻啸风沙' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.14, top: '176,150,108', bot: '64,50,34', name: '沙暴压光' }
  ];

  // 魔界·魔源海 雷海之禁：雷不是从天上落，是从海里往上冒；雷海尽头趴着一座「山」，
  // 走近了才看清是只黄金壳的大螃蟹，真灵一级。开场六句读 MAP_STORIES.moyuan。
  var LEI_ZONES = [
    { kind: 'sea',     x: -420, y: -378, w: 1000, h: 1060, horizon: 0.30, lit: 1, sun: 0.72, isles: [0.68, 0.78], name: '魔源海雷海' },
    { kind: 'boulder', x: -390, y: 130,  w: 170,  h: 84,  seed: 6,  block: true, name: '雷海礁石·左' },
    { kind: 'boulder', x: 230,  y: 160,  w: 150,  h: 76,  seed: 11, name: '雷海礁石·右' },
    { kind: 'boulder', x: -170, y: 118,  w: 110,  h: 54,  seed: 4,  name: '礁石碎块' },
    // 雷柱：从海面往上顶的电光，不画成从天而降
    { kind: 'spiritburst', x: -330, y: -90, w: 80,  h: 210, a: 0.55, name: '海上雷柱·左' },
    { kind: 'spiritburst', x: 140,  y: -70, w: 100, h: 230, a: 0.50, name: '海上雷柱·右' },
    { kind: 'spiritburst', x: -60,  y: -80, w: 70,  h: 180, a: 0.34, name: '远处雷柱' },
    { kind: 'giantcrab', x: 10, y: -110, w: 400, h: 250, a: 1, hidden: true, name: '雷海巨蟹' },
    { kind: 'mist',    x: -420, y: -70,  w: 1000, h: 150, tint: '150,190,208', a: 0.12, name: '雷海电雾' },
    { kind: 'mist',    x: -420, y: 40,   w: 1000, h: 180, tint: '70,96,112',   a: 0.14, name: '海面寒气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.40, top: '30,44,58', bot: '5,8,12', name: '雷云压海' }
  ];

  // 魔界·苦灵岛：雾是灰的，岛上没有草木，只有一座石阵；洗灵池在阵底下，
  // 阵外站着两位始祖，同队十人已倒下七个。开场九句读 MAP_STORIES.modajie，
  // 收尾四句读 modajie_out。
  var KL_ZONES = [
    { kind: 'sea',      x: -420, y: -378, w: 1000, h: 1060, horizon: 0.28, lit: 0.8, isles: [0.22, 0.86], name: '苦灵岛灰海' },
    { kind: 'ground',   x: -420, y: 40,   w: 1000, h: 840,  speed: 0.94, name: '苦灵岛灰石地' },
    { kind: 'boulder',  x: -380, y: 120,  w: 160,  h: 80,   seed: 6,  block: true, name: '岛边礁石·左' },
    { kind: 'boulder',  x: 220,  y: 150,  w: 150,  h: 76,   seed: 10, name: '岛边礁石·右' },
    { kind: 'array',    x: -190, y: 40,   w: 360,  h: 180,  lit: 0.18, name: '洗灵池石阵' },
    { kind: 'spiritpool', x: -130, y: 88, w: 210,  h: 84,   a: 1, name: '洗灵池' },
    { kind: 'stonelamp', x: -300, y: -40, w: 36,   h: 76,   name: '岛上石灯·左' },
    { kind: 'stonelamp', x: 270,  y: -40, w: 36,   h: 76,   name: '岛上石灯·右' },
    { kind: 'bones',    x: -420, y: 190,  w: 1000, h: 80,   a: 0.50, name: '岛上尸骨' },
    { kind: 'skeleton', x: -270, y: 150,  w: 70,   h: 44,   lit: 0, name: '倒下的同队修士·左' },
    { kind: 'skeleton', x: 168,  y: 168,  w: 70,   h: 44,   lit: 0, name: '倒下的同队修士·右' },
    { kind: 'giantcrab', x: 90, y: -60, w: 320, h: 200, a: 1, hidden: true, name: '雷海巨蟹' },
    { kind: 'spiritburst', x: -130, y: 30, w: 220, h: 190, a: 0, hidden: true, name: '洗灵池青光' },
    { kind: 'mist',     x: -420, y: -378, w: 1000, h: 430,  tint: '150,158,160', a: 0.30, name: '苦灵岛灰雾天' },
    { kind: 'mist',     x: -420, y: -40,  w: 1000, h: 160,  tint: '176,186,190', a: 0.16, name: '苦灵岛灰雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.42, top: '58,64,70', bot: '14,16,18', name: '灰雾压光' }
  ];

  // 魔界·蓝瀑城：瀑布是倒着流的；城东广源斋的柜台后头站着紫灵。
  // 城外私矿塌了一角，磁光兽拱出来，身上流着阴阳大五行真光。开场六句读 MAP_STORIES.lanpu，
  // 收尾五句读 lanpu_out。
  var LP_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '蓝瀑城地面' },
    { kind: 'paved',    x: -420, y: 20,   w: 1000, h: 820,  speed: 0.98, name: '蓝瀑城青石街' },
    { kind: 'waterfall', x: 150, y: -368, w: 110,  h: 428,  name: '倒流的蓝瀑' },
    { kind: 'mist',     x: 110,  y: -378, w: 200,  h: 440,  tint: '150,208,224', a: 0.16, name: '蓝瀑远雾' },
    { kind: 'house',    x: -70,  y: -250, w: 310,  h: 240,  block: true,
      fill: 'rgba(104,92,72,.98)', roof: 'rgba(72,60,48,.98)', name: '广源斋' },
    { kind: 'shed',     x: -50,  y: -122, w: 280,  h: 132,  name: '广源斋檐棚' },
    { kind: 'banner',   x: -112, y: -200, w: 46,   h: 190,  red: true, name: '广源斋招子' },
    { kind: 'table',    x: -200, y: 60,   w: 140,  h: 40,   block: true, name: '广源斋柜台' },
    { kind: 'stall',    x: 72,   y: 128,  w: 100,  h: 56,   block: true, name: '街边灵材摊' },
    { kind: 'crate',    x: -330, y: 60,   w: 80,   h: 34,   name: '待运的灵材箱' },
    { kind: 'stonelamp', x: -344, y: -40, w: 36,   h: 72,   name: '街灯·左' },
    { kind: 'stonelamp', x: 160,  y: -40, w: 36,   h: 72,   name: '街灯·右' },
    { kind: 'spiritburst', x: 160, y: 10, w: 200, h: 180, a: 0, hidden: true, name: '五色真光' },
    { kind: 'mist',     x: 180,  y: -372, w: 220,  h: 110,  tint: '178,222,234', a: 0.30, name: '瀑口上喷的水雾' },
    { kind: 'mist',     x: 170,  y: 16,   w: 240,  h: 110,  tint: '190,226,236', a: 0.20, name: '瀑脚水雾' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 180,  tint: '188,208,218', a: 0.08, name: '城中水汽' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.28, top: '58,82,98', bot: '14,18,22', name: '魔界暮色' }
  ];

  // 灵界·木族 木棉城：圣树遮了半座城，城头三十六天绝阵全开，二号阵眼还缺一个人。
  // 开场六句读 MAP_STORIES.muzu2，收尾四句读 muzu2_out。
  var MZ2_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '木棉城地面' },
    { kind: 'paved',    x: -420, y: 40,   w: 1000, h: 800,  speed: 0.97, name: '木棉城长街' },
    { kind: 'rampart',  x: -420, y: -352, w: 1000, h: 372,  name: '木棉城头' },
    { kind: 'flowertree', x: -310, y: -330, w: 400, h: 392, name: '木棉圣树' },
    { kind: 'house',    x: 90,   y: -240, w: 300,  h: 232,  block: true, name: '木族大殿' },
    { kind: 'array',    x: -190, y: 20,   w: 380,  h: 200,  lit: 0.5, name: '木界三十六天绝阵' },
    { kind: 'wardome',  x: -150, y: -90,  w: 300,  h: 270,  a: 0.32, name: '阵光护罩' },
    { kind: 'banner',   x: -34,  y: -212, w: 48,   h: 170,  name: '木族圣旗·左' },
    { kind: 'banner',   x: 74,   y: -222, w: 48,   h: 170,  name: '木族圣旗·右' },
    { kind: 'boulder',  x: -386, y: 160,  w: 130,  h: 68,   seed: 6,  name: '城根石·左' },
    { kind: 'boulder',  x: 240,  y: 168,  w: 140,  h: 72,   seed: 11, name: '城根石·右' },
    { kind: 'ruin',     x: -320, y: -238, w: 330,  h: 230,  hidden: true, name: '圣树残骸' },
    { kind: 'spiritburst', x: -300, y: -180, w: 280, h: 260, a: 0, hidden: true, name: '圣树崩光' },
    { kind: 'mist',     x: -420, y: -60,  w: 1000, h: 180,  tint: '154,184,142', a: 0.14, name: '木棉飞絮' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.30, top: '48,64,50', bot: '14,18,14', name: '魔云压城' }
  ];

  // 灵界·荒原 翻天台：三层石台，台下灵潮翻涌；五行之劫、真雷劫、心魔之劫依次落下。
  // 开场六句读 MAP_STORIES.sanjie。
  var SJ_ZONES = [
    { kind: 'tribulation', x: -420, y: -378, w: 1000, h: 540, lit: 0.65, seed: 7, name: '劫云' },
    { kind: 'ground',   x: -420, y: 60,   w: 1000, h: 820,  speed: 0.95, name: '翻天台荒原' },
    { kind: 'stoneblock', x: -150, y: -110, w: 300, h: 90,  name: '翻天台·上层' },
    { kind: 'stoneblock', x: -190, y: -40, w: 380, h: 100,  name: '翻天台·中层' },
    { kind: 'stoneblock', x: -230, y: 40,  w: 460, h: 110,  name: '翻天台·下层' },
    { kind: 'array',    x: -130, y: -120, w: 260,  h: 110,  lit: 0.45, name: '翻天台阵纹' },
    { kind: 'spiritburst', x: -130, y: 40, w: 260, h: 200,  a: 0.18, name: '台下灵潮' },
    { kind: 'boulder',  x: -360, y: 140,  w: 130,  h: 70,   seed: 5,  name: '荒原石·左' },
    { kind: 'boulder',  x: 230,  y: 150,  w: 140,  h: 72,   seed: 9,  name: '荒原石·右' },
    { kind: 'beastshadow', x: 90, y: -120, w: 280, h: 240,  a: 0, hidden: true, name: '心魔' },
    { kind: 'mist',     x: -420, y: 40,   w: 1000, h: 200,  tint: '150,210,220', a: 0.12, name: '灵潮雾气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '42,56,72', bot: '12,14,18', name: '劫云压原' }
  ];

  // 灵界·天渊城头：大乘庆典，红绸从城门铺到议事厅；城头红绸旗、石灯、观礼的人。
  // 开场五句读 MAP_STORIES.dashengdian，收尾四句读 dashengdian_out。
  var DSD_ZONES = [
    { kind: 'paved',    x: -420, y: -378, w: 1000, h: 1060, speed: 0.97, name: '天渊城头石坪' },
    { kind: 'rampart',  x: -420, y: -340, w: 1000, h: 360,  gate: true, gw: 150, name: '天渊城头' },
    { kind: 'banner',   x: -330, y: -150, w: 48,   h: 170,  red: true, name: '庆典红绸旗·一' },
    { kind: 'banner',   x: -256, y: -142, w: 44,   h: 160,  red: true, name: '庆典红绸旗·二' },
    { kind: 'banner',   x: 208,  y: -150, w: 48,   h: 170,  red: true, name: '庆典红绸旗·三' },
    { kind: 'banner',   x: 276,  y: -142, w: 44,   h: 160,  red: true, name: '庆典红绸旗·四' },
    { kind: 'stonelamp', x: -200, y: -58, w: 36,   h: 72,   name: '城头石灯·左' },
    { kind: 'stonelamp', x: 180,  y: -58, w: 36,   h: 72,   name: '城头石灯·右' },
    { kind: 'mist',     x: -420, y: -20,  w: 1000, h: 170,  tint: '214,196,176', a: 0.06, name: '城头浮尘' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.22, top: '96,74,60', bot: '18,14,12', name: '庆典暮色' }
  ];

  // 魔界·始印之地：一口倒扣的井，井底封印阵正在往回缩（螟虫之母在吃阵）。
  // 开场六句读 MAP_STORIES.shiyin，收尾五句读 shiyin_out。
  var SY_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '始印之地岩底' },
    { kind: 'cliff',    x: -420, y: -320, w: 200,  h: 430,  name: '井壁·左' },
    { kind: 'cliff',    x: 220,  y: -320, w: 200,  h: 430,  name: '井壁·右' },
    { kind: 'pitfall',  x: -170, y: 40,   w: 340,  h: 180,  lit: 1, name: '倒扣的井口' },
    { kind: 'array',    x: -210, y: 20,   w: 420,  h: 220,  lit: 0.65, name: '螟母封印阵' },
    { kind: 'sealpillar', x: -276, y: -80, w: 44,  h: 170,  name: '封印柱·左' },
    { kind: 'sealpillar', x: 232,  y: -80, w: 44,  h: 170,  name: '封印柱·右' },
    { kind: 'mist',     x: -420, y: -40,  w: 1000, h: 220,  tint: '132,168,150', a: 0.16, name: '井底魔雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.38, top: '30,42,36', bot: '8,10,9', name: '边荒无天' }
  ];

  // 灵界·灵族圣城：灵王的殿里没有阶，只有一池水；水面浮着两枚雷霄符的影子。
  // 开场五句读 MAP_STORIES.lingzu。
  var LZ2_ZONES = [
    { kind: 'jadefloor', x: -420, y: -378, w: 1000, h: 1060, name: '灵王殿玉地面' },
    { kind: 'jadehall',  x: -420, y: -360, w: 1000, h: 430,  name: '灵王殿' },

    { kind: 'pillar',    x: -310, y: -260, w: 46,   h: 310,  name: '玉柱·左' },
    { kind: 'pillar',    x: 264,  y: -260, w: 46,   h: 310,  name: '玉柱·右' },
    { kind: 'spiritpool', x: -150, y: 70,  w: 300,  h: 150,  name: '灵池' },
    { kind: 'spiritburst', x: -96, y: 58,  w: 120,  h: 90,   a: 0.22, name: '雷霄符影·一' },
    { kind: 'spiritburst', x: 6,   y: 64,  w: 110,  h: 84,   a: 0.18, name: '雷霄符影·二' },
    { kind: 'mist',      x: -420, y: 0,    w: 1000, h: 200,  tint: '208,240,232', a: 0.12, name: '殿中灵雾' }
  ];

  // 小修罗界·寒潭：紫天无日月，寒潭底压着空鱼一族的圣物；潭边站着修罗蛛一族。
  // 开场五句读 MAP_STORIES.xiaoxiuluo，收尾四句读 xiaoxiuluo_out。
  var XXL_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '小修罗界紫土' },
    { kind: 'river',    x: -420, y: -140, w: 1000, h: 200,  name: '寒潭' },
    { kind: 'boulder',  x: -386, y: 148,  w: 130,  h: 66,   seed: 13, name: '潭岸石·左' },
    { kind: 'boulder',  x: 248,  y: 158,  w: 140,  h: 70,   seed: 21, name: '潭岸石·右' },
    { kind: 'mist',     x: -420, y: -20,  w: 1000, h: 240,  tint: '150,120,180', a: 0.18, name: '紫天寒气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.32, top: '64,40,78', bot: '12,6,16', name: '无日月' }
  ];

  // 灵界·无涯海 元合岛：青元宫落成那日，千里之外有人在渡大天劫。
  // 开场六句读 MAP_STORIES.qingyuangong。
  var QYG_ZONES = [
    { kind: 'sea',      x: -420, y: -378, w: 1000, h: 1060, horizon: 0.24, sun: 0.72, name: '无涯海' },
    { kind: 'tribulation', x: -420, y: -378, w: 1000, h: 240, lit: 0.9, seed: 13, name: '千里外的天劫' },
    { kind: 'ground',   x: -250, y: 60,   w: 500,  h: 360,  name: '元合岛' },
    { kind: 'boulder',  x: -320, y: 124,  w: 120,  h: 60,   seed: 17, name: '岛岸石·左' },
    { kind: 'boulder',  x: 196,  y: 132,  w: 130,  h: 64,   seed: 23, name: '岛岸石·右' },
    { kind: 'house',    x: -130, y: -172, w: 280,  h: 232,  block: true,
      fill: 'rgba(198,196,186,.98)', roof: 'rgba(78,74,68,.98)', name: '青元宫' },
    { kind: 'stoneDoor', x: -52, y: -52,  w: 104,  h: 122,  name: '青元宫门' },
    { kind: 'post',     x: -214, y: -120, w: 26,   h: 190,  name: '宫前廊柱·左' },
    { kind: 'post',     x: 172,  y: -120, w: 26,   h: 190,  name: '宫前廊柱·右' },
    { kind: 'stonelamp', x: -262, y: -30, w: 34,   h: 70,   name: '宫前石灯' },
    { kind: 'mist',     x: -420, y: 40,   w: 1000, h: 190,  tint: '200,224,232', a: 0.10, name: '海上水汽' }
  ];

  // 灵界·冥河之地：常年不晴，青元子的雷劫正落在河面上，三个大乘踩着劫云来了。
  // 开场四句读 MAP_STORIES.minghe2，收尾四句读 minghe2_out。
  var MH2_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '冥河岸' },
    { kind: 'tribulation', x: -420, y: -378, w: 1000, h: 480, lit: 0.9, seed: 11, name: '雷劫' },
    { kind: 'river',    x: -420, y: -120, w: 1000, h: 220,  name: '冥河' },
    { kind: 'cliff',    x: -420, y: -170, w: 150,  h: 270,  name: '河岸石·左' },
    { kind: 'cliff',    x: 262,  y: -170, w: 160,  h: 270,  name: '河岸石·右' },
    { kind: 'mist',     x: -420, y: 20,   w: 1000, h: 230,  tint: '150,170,180', a: 0.20, name: '河面阴雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.30, top: '40,46,54', bot: '10,12,14', name: '冥河不晴' }
  ];

  // 灵界·雷鸣大陆 天云城：赫连商盟拍卖会，人从禁制里穿过去；台上第一件是一页金书，
  // 偏厅里田飞儿握着龙鳞堵住他。开场六句读 MAP_STORIES.helian。
  var HL_ZONES = [
    { kind: 'paved',    x: -420, y: -378, w: 1000, h: 1060, speed: 0.98, name: '天云城会场石地' },
    { kind: 'wall',     x: -420, y: -360, w: 1000, h: 340,  name: '会场高墙' },
    { kind: 'post',     x: -300, y: -200, w: 26,   h: 250,  name: '廊柱·左' },
    { kind: 'post',     x: 274,  y: -200, w: 26,   h: 250,  name: '廊柱·右' },
    { kind: 'stonelamp', x: -252, y: -40, w: 34,   h: 72,   name: '会场石灯·左' },
    { kind: 'stonelamp', x: 222,  y: -40, w: 34,   h: 72,   name: '会场石灯·右' },
    { kind: 'stoneblock', x: -96, y: -28, w: 270,  h: 92,   name: '拍卖台' },
    { kind: 'table',    x: -238, y: 92,   w: 120,  h: 40,   block: true, name: '验货案' },
    { kind: 'stall',    x: 66,   y: 122,  w: 110,  h: 58,   block: true, name: '偏厅货摊' },
    { kind: 'crate',    x: 176,  y: 118,  w: 80,   h: 34,   name: '待拍木箱' },
    { kind: 'lamprack', x: -348, y: -60,  w: 40,   h: 122,  name: '灯架·左' },
    { kind: 'lamprack', x: 306,  y: -60,  w: 40,   h: 122,  name: '灯架·右' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.18, top: '90,80,66', bot: '16,14,12', name: '会场灯火' }
  ];

  // 血天大陆 天鼎宫：沉在地底，宫门开着，里头没有活人，只有第九重殿一座还在转的鼎。
  // 开场五句读 MAP_STORIES.tiandinggong，收尾三句读 tiandinggong_out。
  var TDG_ZONES = [
    { kind: 'forge',    x: -420, y: -378, w: 1000, h: 780,  lit: 0.8, name: '天鼎宫第九重殿' },
    { kind: 'bones',    x: -286, y: 148,  w: 180,  h: 50,   seed: 3, name: '铺路的尸骨·左' },
    { kind: 'bones',    x: 132,  y: 166,  w: 180,  h: 54,   seed: 7, name: '铺路的尸骨·右' },
    { kind: 'mist',     x: -420, y: 30,   w: 1000, h: 240,  tint: '180,120,100', a: 0.10, name: '殿中炙气' },
    { kind: 'mist',     x: -420, y: -378, w: 1000, h: 300,  tint: '200,60,50', a: 0, hidden: true, name: '宫外红光' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '60,30,26', bot: '10,6,6', name: '地底无光' }
  ];

  // 血天大陆·血河：天是红的，一亿人的精血往一处汇；天上悬着一枚血玺。
  // 开场五句读 MAP_STORIES.xuetian。
  var XT_ZONES = [
    { kind: 'ground',    x: -420, y: -378, w: 1000, h: 1060, name: '血天焦土' },
    { kind: 'bloodpool', x: -420, y: -120, w: 1000, h: 270,  name: '血河' },
    { kind: 'blooddome', x: -150, y: -330, w: 340,  h: 250,  a: 0.9, name: '万灵血玺' },
    { kind: 'bones',     x: -330, y: 160,  w: 150,  h: 44,   seed: 5, name: '尸骸·左' },
    { kind: 'bones',     x: 186,  y: 172,  w: 160,  h: 48,   seed: 9, name: '尸骸·右' },
    { kind: 'mist',      x: -420, y: 0,    w: 1000, h: 250,  tint: '190,70,60', a: 0.18, name: '血雾' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.36, top: '130,36,26', bot: '22,6,6', name: '血天' }
  ];

  // 血天大陆·浮空战场：强者之战不讲规矩，只讲谁站到最后；石台一块块往下沉。
  // 开场四句读 MAP_STORIES.qiangzhe，收尾四句读 qiangzhe_out。
  var QZ2_ZONES = [
    { kind: 'ground',    x: -420, y: -378, w: 1000, h: 1060, name: '浮空战场外沿' },
    { kind: 'stoneblock', x: -120, y: -170, w: 240,  h: 80,   name: '远处浮台' },
    { kind: 'stoneblock', x: -230, y: -70,  w: 460,  h: 150,  name: '主石台' },
    { kind: 'stoneblock', x: -410, y: 96,   w: 150,  h: 80,   name: '碎石台·左' },
    { kind: 'stoneblock', x: 258,  y: 104,  w: 160,  h: 84,   name: '碎石台·右' },
    { kind: 'bones',     x: -330, y: 118,  w: 140,  h: 40,   seed: 4, name: '台上的尸骨·左' },
    { kind: 'bones',     x: 196,  y: 128,  w: 150,  h: 42,   seed: 8, name: '台上的尸骨·右' },
    { kind: 'banner',    x: -300, y: -60,  w: 44,   h: 150,  dark: true, name: '血骨门旗·左' },
    { kind: 'banner',    x: 258,  y: -60,  w: 44,   h: 150,  dark: true, name: '血骨门旗·右' },
    { kind: 'mist',      x: -420, y: 0,    w: 1000, h: 260,  tint: '150,150,160', a: 0.18, name: '浮空云气' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.30, top: '60,58,70', bot: '12,12,16', name: '无底虚空' }
  ];

  // 小灵天：藏在界面夹缝里的一方天，一口井，一炉将熄的火；南宫婉背对着他坐在井边。
  // 开场六句读 MAP_STORIES.xiaoling。
  var XL_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '小灵天土地' },
    { kind: 'pitfall',  x: -120, y: 60,   w: 180,  h: 100,  lit: 1, name: '井' },
    { kind: 'stonelamp', x: 148, y: 92,   w: 36,   h: 76,   name: '一炉将熄的火' },
    { kind: 'boulder',  x: -320, y: 140,  w: 120,  h: 60,   seed: 15, name: '井边石·左' },
    { kind: 'boulder',  x: 200,  y: 150,  w: 130,  h: 64,   seed: 19, name: '井边石·右' },
    { kind: 'mist',     x: -420, y: -40,  w: 1000, h: 260,  tint: '220,200,170', a: 0.12, name: '天光很低' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.22, top: '120,96,70', bot: '18,14,12', name: '界缝薄暮' }
  ];

  // 灵界·荒原：两仪微尘阵里，马良抖开金符，金霞蓝焰交叠，一步化作千余丈金色巨人。
  // 开场六句读 MAP_STORIES.zhenxian。
  var ZX_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '血河荒原' },
    { kind: 'array',    x: -220, y: 20,   w: 440,  h: 240,  lit: 0.7, name: '两仪微尘阵' },
    { kind: 'boulder',  x: -360, y: 150,  w: 130,  h: 66,   seed: 6, name: '荒原石·左' },
    { kind: 'boulder',  x: 246,  y: 160,  w: 140,  h: 70,   seed: 12, name: '荒原石·右' },
    { kind: 'mist',     x: -120, y: -170, w: 380,  h: 330,  tint: '248,222,140', a: 0, hidden: true, name: '金霞' },
    { kind: 'wardome',  x: -170, y: -130, w: 400,  h: 340,  a: 0, hidden: true, name: '灵域' },
    { kind: 'mist',     x: -420, y: 0,    w: 1000, h: 260,  tint: '210,180,120', a: 0.16, name: '血河热气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '96,60,40', bot: '14,10,8', name: '血河上空' }
  ];

  // 灵界·劫云下：血玺压下来，轩九灵化作灰袍男子贴到金色巨人身前，自爆一条手臂，
  // 九色光焰把真仙身躯裹成一团火。开场六句读 MAP_STORIES.jiujie。
  var JJ_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '劫云下荒原' },
    { kind: 'tribulation', x: -420, y: -378, w: 1000, h: 480, lit: 0.85, seed: 17, name: '劫云' },
    { kind: 'bloodpool', x: -420, y: -100, w: 1000, h: 240, name: '血河' },
    { kind: 'blooddome', x: -150, y: -320, w: 340, h: 240, a: 0.85, name: '万灵血玺' },
    { kind: 'boulder',  x: -372, y: 150,  w: 120,  h: 64,   seed: 14, name: '荒原石·左' },
    { kind: 'boulder',  x: 250,  y: 160,  w: 130,  h: 68,   seed: 18, name: '荒原石·右' },
    { kind: 'mist',     x: -170, y: -160, w: 380,  h: 300,  tint: '240,150,190', a: 0, hidden: true, name: '九色光焰' },
    { kind: 'mist',     x: -420, y: 0,    w: 1000, h: 250,  tint: '190,90,70', a: 0.20, name: '血雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.32, top: '110,40,30', bot: '16,8,8', name: '血色天' }
  ];

  // 灵界·金色世界：他赶到时仗已打完，坑底还立着金色巨人；只剩元合五极山与两仪微尘阵。
  // 开场十三句读 MAP_STORIES.qunqiang。
  var QQ_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '金色世界残土' },
    { kind: 'array',    x: -210, y: 30,   w: 420,  h: 220,  lit: 0.5, name: '两仪微尘阵' },
    { kind: 'stoneblock', x: -226, y: 118, w: 110, h: 70,   name: '元合五极山' },
    { kind: 'bones',    x: -80,  y: 150,  w: 150,  h: 40,   seed: 6, name: '强者尸骨' },
    { kind: 'bones',    x: 160,  y: 160,  w: 150,  h: 42,   seed: 10, name: '真兽残骨' },
    { kind: 'mist',     x: -420, y: -20,  w: 1000, h: 260,  tint: '220,190,120', a: 0.14, name: '金色尘雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '120,96,50', bot: '20,16,10', name: '金色世界' }
  ];

  // 灵界·鸣煞之地：祭坛下方悬着一面青色古镜；镜中虫王与金甲士缠斗，
  // 银色法盘往法阵里灌符文，血幕落下把云淡、月梳困在下面。开场十九句读 MAP_STORIES.xianshi。
  var XS_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '鸣煞之地' },
    { kind: 'array',    x: -260, y: 20,   w: 520,  h: 260,  lit: 0.7, name: '祭坛大阵' },
    { kind: 'sealpillar', x: -306, y: -60, w: 44,  h: 180,  name: '圆柱·一' },
    { kind: 'sealpillar', x: 256,  y: -60, w: 44,  h: 180,  name: '圆柱·二' },
    { kind: 'blooddome', x: -180, y: -60, w: 360, h: 300,  a: 0.9, name: '血色光幕' },
    { kind: 'silverball', x: 96, y: -206, w: 132,  h: 132,  lit: 0.3, name: '青色古镜' },
    { kind: 'silverball', x: -56, y: -168, w: 40,  h: 40,   name: '银色法盘' },
    { kind: 'mist',     x: -420, y: 0,    w: 1000, h: 260,  tint: '120,140,160', a: 0.16, name: '祭坛阴雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.30, top: '50,50,64', bot: '10,10,14', name: '鸣煞之地' }
  ];

  // 灵界·鸣煞盆地：晶丝白炙光柱扫过，甲士溃散、古镜爆裂，盆地低下去十几丈；
  // 只剩一颗焦黑圆球与一枚紫金巨晶。开场十七句读 MAP_STORIES.zhangtianping。
  var ZTP_ZONES = [
    { kind: 'ground',    x: -420, y: -378, w: 1000, h: 1060, name: '鸣煞盆地' },
    { kind: 'stoneblock', x: -306, y: 120, w: 140, h: 60,   name: '坑底碎石' },
    { kind: 'boulder',   x: 178,  y: 148,  w: 122,  h: 58,   seed: 11, name: '焦黑圆球' },
    { kind: 'sealpillar', x: 44,  y: -70,  w: 54,   h: 182,  name: '紫金巨晶' },
    { kind: 'mist',      x: 4,    y: -130, w: 150,  h: 270,  tint: '235,200,140', a: 0.28, name: '紫金晶光' },
    { kind: 'mist',      x: -60,  y: -140, w: 300,  h: 280,  tint: '150,220,210', a: 0, hidden: true, name: '青瓶幽光' },
    { kind: 'mist',      x: -420, y: 0,    w: 1000, h: 260,  tint: '210,190,140', a: 0.14, name: '晶光余烬' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.28, top: '70,60,40', bot: '12,10,8', name: '焦土' }
  ];

  // 灵界·血河：血河从天上落下来，一落地就成了八条五爪血龙；马良、蟹道人、火须子、
  // 天外魔头先后现身。开场十六句读 MAP_STORIES.zhanxian，收尾十句读 zhanxian_out。
  var ZX2_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '血河荒原' },
    { kind: 'bloodpool', x: -420, y: -280, w: 1000, h: 300, name: '血河落天' },
    { kind: 'blooddome', x: -150, y: -120, w: 340, h: 260,  a: 0.9, name: '万灵血玺' },
    { kind: 'bones',    x: -300, y: 160,  w: 140,  h: 40,   seed: 13, name: '荒原白骨' },
    { kind: 'mist',     x: -420, y: -20,  w: 1000, h: 300,  tint: '190,60,50', a: 0.22, name: '血雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.44, top: '150,40,28', bot: '28,6,6', name: '血天' }
  ];

  // 灵界·青元宫外荒原：白发老者拦在路中央，手里没有法宝，气息压得荒原发沉。
  // 开场四句读 MAP_STORIES.diyi，收尾四句读 diyi_out。
  var DI_ZONES = [
    { kind: 'ground',    x: -420, y: -378, w: 1000, h: 1060, name: '青元宫外荒原' },
    { kind: 'stele',     x: 150,  y: 60,   w: 90,   h: 150,  name: '宫外石碑' },
    { kind: 'boulder',   x: -300, y: 150,  w: 120,  h: 60,   seed: 3,  name: '荒原乱石·左' },
    { kind: 'boulder',   x: 210,  y: 170,  w: 130,  h: 64,   seed: 9,  name: '荒原乱石·右' },
    { kind: 'stonelamp', x: -120, y: -40,  w: 36,   h: 72,   name: '宫外石灯·左' },
    { kind: 'stonelamp', x: 90,   y: -40,  w: 36,   h: 72,   name: '宫外石灯·右' },
    { kind: 'mist',      x: -420, y: 20,   w: 1000, h: 240,  tint: '150,150,140', a: 0.10, name: '荒原风尘' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.22, top: '90,86,78', bot: '26,24,20', name: '暮色' }
  ];

  // 魔界·苦灵谷：灵霄天柱自己冲出来，黄瓶落地化成另一只小瓶，冲了十几次都被弹开，
  // 最后沉进青瓶。元魇圣祖迈出半步，被蟹道人挡在阵前。开场十四句读 MAP_STORIES.huimoyuan。
  var HM2_ZONES = [
    { kind: 'ground',    x: -420, y: -378, w: 1000, h: 1060, name: '苦灵谷荒原' },
    { kind: 'sealpillar', x: 30,  y: -90,  w: 60,   h: 220,  name: '灵霄天柱' },
    { kind: 'mist',      x: 0,    y: -110, w: 160,  h: 260,  tint: '235,230,200', a: 0.30, name: '天柱乳白光' },
    { kind: 'mist',      x: 30,   y: 40,   w: 110,  h: 96,   tint: '240,215,120', a: 0, hidden: true, name: '黄瓶黄光' },
    { kind: 'boulder',   x: -300, y: 140,  w: 130,  h: 66,   seed: 5,  name: '谷中乱石·左' },
    { kind: 'boulder',   x: 190,  y: 160,  w: 120,  h: 58,   seed: 11, name: '谷中乱石·右' },
    { kind: 'stonelamp', x: -140, y: -30,  w: 36,   h: 72,   name: '谷口石灯' },
    { kind: 'mist',      x: -420, y: 20,   w: 1000, h: 260,  tint: '170,170,168', a: 0.16, name: '灰濛濛的荒原' },
    { kind: 'duskmask',  x: -420, y: -378, w: 1000, h: 1060, a: 0.26, top: '96,94,92', bot: '22,22,22', name: '魔界灰天' }
  ];

  // 真龙之岛·禁制山林：禁制一开是一整片看不见边的密林，几棵大树化作百丈光头巨人；
  // 白象冲出、瓶口青光锁象、天象尊者认输递道牌。开场十三句读 MAP_STORIES.daoguo。
  var DG2_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, name: '禁制山林' },
    { kind: 'array',   x: -260, y: 60,   w: 600,  h: 220,  broken: 0, name: '龙族禁制' },
    { kind: 'pine',    x: -400, y: -140, w: 240,  h: 260,  one: true, name: '林中巨木·左' },
    { kind: 'pine',    x: 150,  y: -150, w: 240,  h: 270,  one: true, name: '林中巨木·右' },
    { kind: 'pine',    x: -160, y: -130, w: 210,  h: 250,  one: true, name: '林中巨木·中' },
    { kind: 'boulder', x: 200,  y: 160,  w: 120,  h: 58,   seed: 6,  name: '塌落的土块' },
    { kind: 'mist',    x: -420, y: 0,    w: 1000, h: 260,  tint: '120,150,110', a: 0.14, name: '林间青雾' }
  ];

  // 真龙之岛·高台：几头真龙目送青虹远去，金长老说破「神识已超界面承受的极限」；
  // 白虹破空，轩辕杰落台，一年后韩立回青元宫闭关，出关那日劫云聚起。
  // 开场十六句读 MAP_STORIES.renzu。
  var RZ2_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '真龙之岛' },
    { kind: 'paved',    x: -420, y: 40,   w: 1000, h: 820,  jade: true, speed: 0.98, name: '高台玉阶' },
    { kind: 'banner',   x: -224, y: -140, w: 46,   h: 170,  red: true, name: '龙族旗·左' },
    { kind: 'banner',   x: 178,  y: -140, w: 46,   h: 170,  red: true, name: '龙族旗·右' },
    { kind: 'post',     x: -250, y: -120, w: 26,   h: 190,  name: '台边廊柱·左' },
    { kind: 'post',     x: 224,  y: -120, w: 26,   h: 190,  name: '台边廊柱·右' },
    { kind: 'stonelamp', x: -262, y: -40, w: 36,   h: 72,   name: '台边石灯·左' },
    { kind: 'stonelamp', x: 232,  y: -40, w: 36,   h: 72,   name: '台边石灯·右' },
    { kind: 'tribulation', x: -420, y: -378, w: 1000, h: 300, lit: 0.9, seed: 19, hidden: true, name: '劫云' },
    { kind: 'mist',     x: -420, y: 20,   w: 1000, h: 220,  tint: '200,214,210', a: 0.10, name: '海上云气' }
  ];

  // 灵界·荒原：飞升之劫正午落下，劫云里翻出一张脸——不是雷，是魔。
  // 开场七句读 MAP_STORIES.fsjie，收尾五句读 fsjie_out。
  var FS2_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '飞升荒原' },
    { kind: 'tribulation', x: -420, y: -378, w: 1000, h: 560, lit: 1, seed: 23, name: '飞升之劫' },
    { kind: 'boulder',  x: -336, y: 150,  w: 120,  h: 60,   seed: 21, name: '荒原石·左' },
    { kind: 'boulder',  x: 230,  y: 160,  w: 130,  h: 66,   seed: 27, name: '荒原石·右' },
    { kind: 'mist',     x: -420, y: 20,   w: 1000, h: 240,  tint: '150,150,140', a: 0.12, name: '雷后的尘' }
  ];

  // 真仙界·接引台：云上白得像一块没有字的碑；台上没有接引的人，只有一道门。
  // 开场五句读 MAP_STORIES.xianjie。
  var XJ2_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '云海' },
    { kind: 'paved',    x: -420, y: 20,   w: 1000, h: 840,  jade: true, lit: 1, name: '接引台' },
    { kind: 'stele',    x: 150,  y: 50,   w: 90,   h: 150,  name: '无字碑' },
    { kind: 'mist',     x: -420, y: -60,  w: 1000, h: 320,  tint: '240,244,250', a: 0.30, name: '云上白光' },
    { kind: 'mist',     x: -120, y: -150, w: 260,  h: 230,  tint: '255,250,230', a: 0.28, name: '门后的光' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.12, top: '220,228,240', bot: '120,130,150', name: '云上天光' }
  ];

  // 灵界·荒原：同为大乘的青袍人来试手，输了留下随身带的玄天仙藤。
  // 开场四句读 MAP_STORIES.zhandacheng，收尾三句读 zhandacheng_out。
  var ZD_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '荒原' },
    { kind: 'boulder',  x: -336, y: 150,  w: 120,  h: 60,   seed: 7,  name: '荒原石·左' },
    { kind: 'boulder',  x: 240,  y: 160,  w: 130,  h: 66,   seed: 11, name: '荒原石·右' },
    { kind: 'boulder',  x: -60,  y: -160, w: 150,  h: 70,   seed: 19, name: '远处乱石' },
    { kind: 'mist',     x: -420, y: 20,   w: 1000, h: 240,  tint: '150,150,140', a: 0.12, name: '荒原风尘' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.20, top: '90,88,80', bot: '24,22,18', name: '暮色' }
  ];

  // 灵界·荒原（尸首旁）：白袍使者不问罪，只问一句「你还要往上走吗」。
  // 开场八句读 MAP_STORIES.shengshi。
  var SS2_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, name: '荒原' },
    { kind: 'bloodpool', x: -200, y: 118, w: 380,  h: 92,   a: 0.8, name: '那滩血' },
    { kind: 'bones',    x: 60,   y: 152,  w: 140,  h: 40,   seed: 5, name: '尸首' },
    { kind: 'boulder',  x: -336, y: 150,  w: 120,  h: 60,   seed: 7, name: '荒原石·左' },
    { kind: 'boulder',  x: 240,  y: 166,  w: 130,  h: 66,   seed: 11, name: '荒原石·右' },
    { kind: 'mist',     x: -420, y: 20,   w: 1000, h: 240,  tint: '150,150,140', a: 0.12, name: '荒原风尘' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.22, top: '90,88,80', bot: '24,22,18', name: '暮色' }
  ];

  // 魔界·黑葫城：没有城墙，只有一圈黑石；城门口没人盘问，也没人抬眼。
  // 开场四句读 MAP_STORIES.heihu；买藤与付灵石都落在同一张摊桌上，一手交石一手交货。
  var HH_ZONES = [
    { kind: 'ground',   x: -420, y: -700, w: 1100, h: 1400, name: '城下黑土' },
    { kind: 'paved',    x: -420, y: -160, w: 1100, h: 800,  speed: 0.98, name: '黑石街面' },
    // 「一圈黑石」只在街底排一道矮石带 —— 拿两块大石压上去，实拍读成两只扣在地上的黑锅
    { kind: 'boulder',  x: -400, y: -232, w: 190,  h: 86,   seed: 6,  name: '黑石圈·一' },
    { kind: 'boulder',  x: -210, y: -244, w: 200,  h: 92,   seed: 13, name: '黑石圈·二' },
    { kind: 'boulder',  x: -10,  y: -236, w: 210,  h: 88,   seed: 21, name: '黑石圈·三' },
    { kind: 'boulder',  x: 200,  y: -248, w: 200,  h: 94,   seed: 27, name: '黑石圈·四' },
    { kind: 'table',    x: -80,  y: 40,   w: 150,  h: 46,   block: true, name: '卖仙藤的摊桌' },
    { kind: 'rack',     x: 132,  y: 58,   w: 96,   h: 76,   name: '卖丹药的摊架' },
    { kind: 'stonelamp', x: -186, y: -40, w: 36,   h: 72,   name: '街口石灯·左' },
    { kind: 'stonelamp', x: 186,  y: -30, w: 36,   h: 72,   name: '街口石灯·右' },
    { kind: 'mist',     x: -420, y: 10,   w: 1100, h: 260,  tint: '118,108,120', a: 0.16, name: '街上黑尘' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.48, top: '64,54,48', bot: '12,10,14', name: '魔界暮色' }
  ];

  // 白光界：天是白的，地也是白的；金差、石定两位大乘盘坐在一旁议螟虫之母的封印。
  // 开场五句读 MAP_STORIES.baiguang，收尾三句读 baiguang_out。
  // 土皇钉不在这一界（台词原话「还钉在螟虫之母身上」），所以只留一案一图，不摆钉子。
  // 「裂缝合上」用白光浓淡收 —— 白光涨满再退下，比硬画一道裂口干净。
  var BG_ZONES = [
    { kind: 'ground',   x: -420, y: -760, w: 1100, h: 1440, name: '白光界地基' },
    { kind: 'paved',    x: -420, y: -760, w: 1100, h: 1440, jade: true, lit: 1, speed: 0.99, name: '白光界地面' },
    { kind: 'table',    x: -80,  y: 132,  w: 150,  h: 40,   block: true, name: '会商石案' },
    { kind: 'mist',     x: -460, y: -820, w: 1200, h: 600,  tint: '250,252,255', a: 0.98, name: '天上白光' },
    { kind: 'mist',     x: -420, y: -378, w: 1100, h: 700,  tint: '246,249,255', a: 0.28, name: '白光' },
    { kind: 'mist',     x: -420, y: 40,   w: 1100, h: 260,  tint: '255,255,255', a: 0.18, name: '贴地白气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.10, top: '244,247,252', bot: '196,204,214', name: '白光压色' }
  ];

  // 灵界·荒原（天魔契约）：黑肤青年从魔焰里走出来，手里还捏着一缕神魂。
  // 开场八句读 MAP_STORIES.tianmo；契约用一张符纸摊在两人之间，末尾阵光一亮一暗。
  var TM_ZONES = [
    { kind: 'ground',   x: -420, y: -700, w: 1100, h: 1400, name: '荒原' },
    { kind: 'array',    x: -160, y: 60,   w: 320,  h: 180,  lit: 0.22, name: '魔焰地阵' },
    { kind: 'bloodpool', x: -90, y: 150,  w: 220,  h: 74,   a: 0.38, name: '烧焦的土' },
    { kind: 'boulder',  x: -360, y: -60,  w: 180,  h: 84,   seed: 7,  name: '荒原石·左' },
    { kind: 'boulder',  x: 180,  y: -70,  w: 190,  h: 88,   seed: 11, name: '荒原石·右' },
    { kind: 'mist',     x: -420, y: 20,   w: 1100, h: 260,  tint: '104,56,66', a: 0.16, name: '魔气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.30, top: '72,42,54', bot: '12,9,12', name: '夜色' }
  ];

  // 人界·五里沟旧居：旧村换成了瓦房大院，只有韩家祠堂还是老样子。
  // 开场五句读 MAP_STORIES.huirenjie；村人路过只当他是过路散修。
  var HR_ZONES = [
    { kind: 'ground',   x: -420, y: -700, w: 1100, h: 1400, name: '五里沟土路' },
    { kind: 'lane',     x: -420, y: -220, w: 1100, h: 920,  speed: 0.96, name: '村中土路' },
    { kind: 'house',    x: -330, y: -250, w: 220,  h: 130,  fill: 'rgba(126,104,78,1)', roof: 'rgba(74,62,48,1)', name: '瓦房·左' },
    { kind: 'house',    x: 90,   y: -238, w: 240,  h: 140,  fill: 'rgba(134,112,84,1)', roof: 'rgba(80,66,50,1)', name: '瓦房·右' },
    // 祠堂：门开在正中，台阶下一方石碑 —— 全村只有这一间还是老样子
    { kind: 'house',    x: -90,  y: -300, w: 190,  h: 150,  fill: 'rgba(112,96,76,1)', roof: 'rgba(62,54,44,1)', name: '韩家祠堂' },
    { kind: 'stele',    x: 30,   y: -62,  w: 44,   h: 84,   name: '祠堂碑' },
    { kind: 'candle',   x: -56,  y: -44,  w: 76,   h: 40,   name: '香火' },
    { kind: 'stonelamp', x: 30,   y: -62,  w: 36,   h: 72,   name: '祠前石灯' },
    { kind: 'reeds',    x: -420, y: 210,  w: 1100, h: 80,   a: 0.32, name: '路旁荒草' },
    { kind: 'mist',     x: -420, y: 20,   w: 1100, h: 220,  tint: '208,198,176', a: 0.12, name: '午后尘土' }
  ];

  // 仙界·灵寰界荒地：灰白荒地、遍地石头、漫天黄尘；女童攥着拨浪鼓在前头跑，
  // 提朴刀的虬髯大汉在后头追，草丛里还躺着一个人。
  // 开场十一句读 MAP_STORIES.linghuan。
  var LHN_ZONES = [
    { kind: 'ground',   x: -420, y: -760, w: 1100, h: 1440, name: '灰白荒地' },
    { kind: 'boulder',  x: -330, y: -150, w: 150,  h: 76,   seed: 4,  name: '荒地石·左' },
    { kind: 'boulder',  x: 120,  y: -170, w: 170,  h: 84,   seed: 9,  name: '荒地石·右' },
    { kind: 'boulder',  x: -160, y: 212,  w: 160,  h: 72,   seed: 15, name: '脚边碎石' },
    { kind: 'boulder',  x: 260,  y: 190,  w: 140,  h: 66,   seed: 22, name: '荒石·又一' },
    { kind: 'reeds',    x: -150, y: 118,  w: 210,  h: 84,   a: 0.95, col: 'rgba(74,102,58,.95)', name: '青草丛' },
    { kind: 'mist',     x: -420, y: -300, w: 1100, h: 460,  tint: '206,188,146', a: 0.28, name: '漫天黄尘' },
    { kind: 'mist',     x: -420, y: 40,   w: 1100, h: 240,  tint: '214,198,158', a: 0.16, name: '贴地黄土' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.28, top: '196,190,172', bot: '128,118,100', name: '黄天' }
  ];

  // 仙界·灵寰界土屋：他醒过来时头疼得像被人从后面敲过，记忆一片片浮上来。
  // 开场十二句读 MAP_STORIES.suxing；拨浪鼓在屋外响，柳乐儿在门口叫他。
  var SX_ZONES = [
    { kind: 'ground',   x: -420, y: -700, w: 1100, h: 1400, name: '土屋外' },
    { kind: 'floor',    x: -420, y: -460, w: 1100, h: 960,  speed: 0.94, name: '土屋地面' },
    { kind: 'wall',     x: -420, y: -460, w: 1100, h: 400,  name: '土坯墙' },
    { kind: 'stoneDoor', x: -250, y: -180, w: 130,  h: 180,  name: '里屋门' },
    { kind: 'bed',      x: 100,  y: 56,   w: 170,  h: 54,   name: '土炕' },
    { kind: 'table',    x: -170, y: 88,   w: 110,  h: 36,   name: '木桌' },
    { kind: 'candle',   x: -150, y: 44,   w: 76,   h: 38,   name: '桌上油灯' },
    { kind: 'crate',    x: 250,  y: 120,  w: 90,   h: 34,   name: '墙角木箱' },
    { kind: 'mist',     x: -420, y: 20,   w: 1100, h: 180,  tint: '156,134,110', a: 0.10, name: '屋内浮尘' }
  ];

  // 灵焰山脉·通易谷：冷焰宗的藏经阁嵌在崖壁上，禁制一层套一层；玉简被换成废石，
  // 崖顶压下冷焰老祖的神念虚影，金色光柱撞在无形波纹上层层碎裂。
  // 开场十三句读 MAP_STORIES.lingyan，收尾三句读 lingyan_out。
  var LY2_ZONES = [
    { kind: 'ground',   x: -420, y: -700, w: 1100, h: 1400, name: '通易谷山道' },
    { kind: 'boulder',  x: -400, y: -340, w: 360,  h: 300,  seed: 5,  name: '崖壁·左' },
    { kind: 'boulder',  x: 60,   y: -350, w: 380,  h: 310,  seed: 12, name: '崖壁·右' },
    { kind: 'stoneDoor', x: -60, y: -220, w: 150,  h: 230,  pale: true, name: '藏经阁石门' },
    { kind: 'array',    x: -170, y: 70,   w: 340,  h: 170,  lit: 0.28, name: '阁前禁制' },
    { kind: 'banner',   x: 168,  y: -230, w: 52,   h: 180,  red: true, name: '冷焰宗旗' },
    { kind: 'stonelamp', x: -256, y: -40, w: 36,   h: 72,   name: '阁前石灯·左' },
    { kind: 'stonelamp', x: 200,  y: -40, w: 36,   h: 72,   name: '阁前石灯·右' },
    { kind: 'mist',     x: -420, y: 0,    w: 1100, h: 260,  tint: '184,152,110', a: 0.14, name: '谷中山岚' }
  ];

  // 灵寰界坡地：袖中忽然一热，摸出一只巴掌大的青瓶；瓶口朝上，青光起落，三滴绿液凝在瓶底。
  // 开场十二句读 MAP_STORIES.xiaoping。
  var XP_ZONES = [
    { kind: 'ground',   x: -420, y: -700, w: 1100, h: 1400, name: '灵寰界坡地' },
    { kind: 'boulder',  x: -360, y: -150, w: 180,  h: 80,   seed: 4,  name: '坡上石·左' },
    { kind: 'boulder',  x: 120,  y: -175, w: 190,  h: 86,   seed: 10, name: '坡上石·右' },
    { kind: 'reeds',    x: -420, y: 200,  w: 1100, h: 80,   a: 0.30, name: '坡下荒草' },
    { kind: 'mist',     x: -420, y: 0,    w: 1100, h: 240,  tint: '202,192,162', a: 0.14, name: '坡间浮尘' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.20, top: '200,194,178', bot: '130,120,102', name: '暮光' }
  ];

  // 灵寰界·黑雾荒滩：黑雾散开一线，百目天鬼从里面走出来；玄黄之索缠身、灵婴剑符钉退路，
  // 挣了七下，第八下认了主。开场十一句读 MAP_STORIES.tiangui，收尾四句读 tiangui_out。
  var TG_ZONES = [
    { kind: 'ground',   x: -420, y: -700, w: 1100, h: 1400, name: '黑雾荒滩' },
    { kind: 'boulder',  x: -360, y: -180, w: 180,  h: 86,   seed: 8,  name: '荒滩石·左' },
    { kind: 'boulder',  x: 170,  y: -200, w: 190,  h: 90,   seed: 16, name: '荒滩石·右' },
    { kind: 'bones',    x: -170, y: 158,  w: 170,  h: 44,   seed: 4,  name: '滩上白骨' },
    { kind: 'mist',     x: -420, y: -360, w: 1100, h: 480,  tint: '42,38,46', a: 0.22, name: '黑雾' },
    { kind: 'mist',     x: -420, y: 40,   w: 1100, h: 220,  tint: '54,48,58', a: 0.20, name: '贴地黑气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.38, top: '38,32,40', bot: '10,8,10', name: '夜色' }
  ];

  // 仙界·破碎虚空：北斗异象，天空裂开一道缝，缝里不是星，是一层薄薄的膜；
  // 最后一击把虚空打碎，一个气泡从虚空里浮出来，裹住一个人慢慢往上。
  // 开场十句读 MAP_STORIES.poxu。
  var PX_ZONES = [
    { kind: 'ground',   x: -420, y: -760, w: 1100, h: 1440, name: '灵寰界荒原' },
    { kind: 'tribulation', x: -420, y: -378, w: 1100, h: 600, lit: 1, seed: 31, name: '天裂' },
    { kind: 'boulder',  x: -350, y: -170, w: 180,  h: 84,   seed: 6,  name: '荒原石·左' },
    { kind: 'boulder',  x: 160,  y: -190, w: 190,  h: 88,   seed: 17, name: '荒原石·右' },
    { kind: 'mist',     x: -420, y: -60,  w: 1100, h: 320,  tint: '96,92,104', a: 0.20, name: '虚空寒气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.34, top: '54,50,64', bot: '12,10,16', name: '异象夜色' }
  ];

  // 仙界·黑风海域 乌蒙岛：气泡散尽，他站在陌生的海上；岛外水幕垂着，三个人等他给一个说法。
  // 承认了身份，反而松了口气；三十六仙窍亮到第三十四，五衰来了。开场十二句读 MAP_STORIES.wumengdao。
  var WM_ZONES = [
    { kind: 'sea',      x: -420, y: -378, w: 1100, h: 1060, horizon: 0.26, lit: 1, name: '黑风海域' },
    { kind: 'ground',   x: -420, y: 40,   w: 1100, h: 840,  speed: 0.96, lit: 0.90, name: '乌蒙岛岸' },
    { kind: 'boulder',  x: -370, y: 108,  w: 160,  h: 80,   seed: 9,  name: '岛脚礁石·左' },
    { kind: 'boulder',  x: 250,  y: 98,   w: 160,  h: 82,   seed: 14, name: '岛脚礁石·右' },
    { kind: 'spiritburst', x: -60, y: -130, w: 260, h: 270, a: 0, hidden: true, name: '仙窍' },
    { kind: 'mist',     x: -420, y: 6,    w: 1100, h: 96,   tint: '214,224,232', a: 0.46, name: '岸线水汽' },
    { kind: 'mist',     x: -420, y: -40,  w: 1100, h: 240,  tint: '198,212,222', a: 0.18, name: '海面薄雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.46, top: '58,64,84', bot: '12,14,20', name: '暮色' }
  ];

  // 仙界·烛龙道 白玉峰顶：十名金仙道主分坐两侧，萧晋寒从虚空里走出来，身后还跟着人。
  // 阵困着百里炎，影卫来路很杂；他只记住谁在峰上、谁没在峰上。
  // 开场十句读 MAP_STORIES.chulong，收尾四句读 chulong_out。
  var CL_ZONES = [
    { kind: 'ground',   x: -420, y: -700, w: 1100, h: 1400, name: '白玉峰顶' },
    { kind: 'paved',    x: -420, y: 20,   w: 1100, h: 820,  speed: 0.98, name: '白玉阶面' },
    { kind: 'pillar',   x: -320, y: -300, w: 46,   h: 360,  name: '白玉柱·左' },
    { kind: 'pillar',   x: 280,  y: -300, w: 46,   h: 360,  name: '白玉柱·右' },
    { kind: 'boulder',  x: 60,   y: -180, w: 200,  h: 90,   seed: 21, name: '峰顶孤石' },
    { kind: 'wardome',  x: -170, y: -30,  w: 340,  h: 210,  a: 0.28, name: '合击阵' },
    { kind: 'mist',     x: -420, y: -60,  w: 1100, h: 260,  tint: '214,224,236', a: 0.55, name: '云海' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.22, top: '96,104,124', bot: '24,26,34', name: '天色' }
  ];

  // 仙界·冥寒仙府：整座府邸定格在崩塌那一刻，碎瓦悬在半空，一盏也没落下来。
  // 长廊两侧立着石像，墙根一具莹白骨架被打散，骨粉里浮起无生道人的残魂。
  // 开场十五句读 MAP_STORIES.huijie。
  var HJ_ZONES = [
    { kind: 'floor',    x: -420, y: -378, w: 1100, h: 1060, speed: 0.96, name: '仙府玉砖' },
    { kind: 'ruin',     x: -420, y: -280, w: 280,  h: 270,  block: true, name: '塌了半边的宫墙' },
    { kind: 'ruin',     x: 170,  y: -260, w: 280,  h: 250,  block: true, name: '定格的残阁' },
    { kind: 'stoneblock', x: -100, y: 60, w: 220,  h: 70,   block: true, name: '碎瓦石台' },
    { kind: 'icestatue', x: -310, y: -190, w: 92,  h: 210,  a: 0.94, name: '石像·老年道士' },
    { kind: 'icestatue', x: 240,  y: -180, w: 88,  h: 200,  a: 0.94, name: '石像·宫装女子' },
    { kind: 'skeleton', x: 30,   y: 152,  w: 76,   h: 46,   lit: 0, name: '莹白骨架' },
    { kind: 'mist',     x: -420, y: -100, w: 1100, h: 300,  tint: '150,160,178', a: 0.16, name: '定格尘雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.30, top: '44,48,58', bot: '10,12,16', name: '府内暗' }
  ];

  // 仙界·积鳞空境 深渊崖台：下探近千丈，数十具枯骨，骨粉混着幽绿磷火。
  // 三道光落台上；三日后崖壁被撞开，一只金色的东西挤进来。
  // 开场十四句读 MAP_STORIES.shijin，收尾七句读 shijin_out。
  var SJ2_ZONES = [
    { kind: 'cavefloor', x: -420, y: -378, w: 1100, h: 1060, speed: 0.95, name: '崖台碎石' },
    { kind: 'boulder',  x: 230,  y: 60,   w: 120,  h: 62,   seed: 18, name: '崖台落石' },
    { kind: 'stalactite', x: -260, y: -410, w: 40, h: 220,  name: '钟乳·左' },
    { kind: 'stalactite', x: 240,  y: -420, w: 44, h: 240,  name: '钟乳·右' },
    { kind: 'bones',    x: -190, y: 150,  w: 200,  h: 50,   seed: 6,  name: '崖台枯骨' },
    { kind: 'skeleton', x: 130,  y: 142,  w: 76,   h: 46,   lit: 0,  name: '倒在台上的遗骸' },
    { kind: 'mist',     x: -420, y: 60,   w: 1100, h: 260,  tint: '96,128,104', a: 0.22, name: '煞气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.40, top: '30,34,30', bot: '8,10,8', name: '深渊暗' }
  ];

  // 仙界·水衍宫 法言天地：殿里立着一尊大头童子石像，脚边一截被斩断的石墩；
  // 殿后一片云海，云海浮着一座石台，藤蔓下压着「法言天地」四个金篆字。
  // 开场十一句读 MAP_STORIES.shuiyan。
  var SY2_ZONES = [
    { kind: 'floor',    x: -420, y: -378, w: 1100, h: 1060, speed: 0.96, name: '水衍宫殿砖' },
    { kind: 'stoneblock', x: -230, y: 80, w: 110, h: 44,   block: true, name: '断石墩' },
    { kind: 'mist',     x: -420, y: 40,   w: 1100, h: 220,  tint: '206,216,228', a: 0.30, name: '云海' },
    { kind: 'mist',     x: -420, y: 90,   w: 1100, h: 140,  tint: '220,228,238', a: 0.22, name: '云海·下沿' },
    { kind: 'stoneblock', x: 10,  y: 60,  w: 240, h: 70,   block: true, name: '法言石台' },
    { kind: 'spiritburst', x: 60, y: -90, w: 220, h: 240,  a: 0, hidden: true, name: '真言宝轮' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.26, top: '54,58,70', bot: '12,14,18', name: '殿内暗' }
  ];

  // 灰界·修罗城地底 洗煞雷池：四座雷池翻着青紫银金四色雷光，地上遍刻阵纹；
  // 中央一根巨大十字木架，缚着一头雪白九尾巨狐（柳岐老祖）。开场十七句读 MAP_STORIES.xisha，
  // 收尾八句读 xisha_out。
  var XS2_ZONES = [
    { kind: 'cavefloor', x: -420, y: -378, w: 1100, h: 1060, speed: 0.95, name: '巨厅石地' },
    { kind: 'array',    x: -260, y: 20,   w: 560,  h: 260,  lit: 0.30, name: '洗煞阵纹' },
    { kind: 'spiritpool', x: -330, y: -60, w: 170,  h: 80,  a: 0.95, name: '雷池·青' },
    { kind: 'spiritpool', x: -330, y: 110, w: 170,  h: 80,  a: 0.95, name: '雷池·紫' },
    { kind: 'spiritpool', x: 170,  y: -60, w: 170,  h: 80,  a: 0.95, name: '雷池·银' },
    { kind: 'spiritpool', x: 170,  y: 110, w: 170,  h: 80,  a: 0.95, name: '雷池·金' },
    { kind: 'pillar',   x: -60,  y: -220, w: 40,   h: 300,  name: '十字木架' },
    { kind: 'beastshadow', x: -10, y: -180, w: 240, h: 230, a: 0.55, name: '九尾白狐' },
    { kind: 'banner',   x: -250, y: -160, w: 46,   h: 160,  dark: true, name: '修罗城旗·左' },
    { kind: 'banner',   x: 210,  y: -170, w: 46,   h: 160,  dark: true, name: '修罗城旗·右' },
    { kind: 'mist',     x: -420, y: -20,  w: 1100, h: 300,  tint: '214,220,232', a: 0.20, name: '池外白雾' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.36, top: '40,34,46', bot: '10,8,12', name: '地底暗' }
  ];

  // 仙界·星器 五城会武：玄斗场号角三遍，城主宣布停下会武、带十六强去探秘境；
  // 别苑偏厅里，晨阳把一枚星斗盾推过来——星器要用精血长期温养。
  // 开场十句读 MAP_STORIES.xingqi。
  var XQ_ZONES = [
    { kind: 'floor',    x: -420, y: -378, w: 1100, h: 1060, speed: 0.96, name: '别苑青砖' },
    { kind: 'screen',   x: -300, y: -230, w: 240,  h: 300,  name: '山水屏风' },
    { kind: 'table',    x: -110, y: 40,   w: 220,  h: 60,   block: true, name: '偏厅矮案' },
    { kind: 'candle',   x: -200, y: -20,  w: 24,   h: 52,   name: '案头灯·左' },
    { kind: 'candle',   x: 90,   y: -20,  w: 24,   h: 52,   name: '案头灯·右' },
    { kind: 'pillar',   x: 220,  y: -260, w: 44,   h: 340,  name: '廊柱' },
    { kind: 'mist',     x: -420, y: 60,   w: 1100, h: 220,  tint: '186,196,210', a: 0.16, name: '厅内浮尘' },
    { kind: 'duskmask', x: -420, y: -378, w: 1100, h: 1060, a: 0.28, top: '48,50,62', bot: '12,12,18', name: '厅内暗' }
  ];

  // 灵界·风元大陆 黑隐山脉：他在这片半岛住了百年，山腹里埋着一根金雷竹；
  // 玄天果实熟的那夜，血云从四面压来，血祭大阵要把玄天之宝唤走。
  // 开场七句读 MAP_STORIES.heiyin，收尾五句读 heiyin_out。
  var HY_ZONES = [
    { kind: 'ground',   x: -420, y: -378, w: 1000, h: 1060, speed: 0.95, name: '黑隐山坡' },
    { kind: 'boulder',  x: -420, y: -250, w: 400,  h: 320,  seed: 5,  name: '黑隐山壁·左' },
    { kind: 'boulder',  x: 40,   y: -260, w: 400,  h: 330,  seed: 12, name: '黑隐山壁·右' },
    { kind: 'stoneDoor', x: -60, y: -120, w: 130,  h: 200,  name: '山腹洞府石门' },
    { kind: 'array',    x: -150, y: 50,  w: 280,  h: 170,  lit: 0.12, name: '灵脉剑阵' },
    { kind: 'stonelamp', x: -230, y: -40, w: 36,  h: 76,   name: '洞府石灯·左' },
    { kind: 'stonelamp', x: 150,  y: -40, w: 36,  h: 76,   name: '洞府石灯·右' },
    { kind: 'spiritburst', x: -140, y: -120, w: 300, h: 260, a: 0, hidden: true, name: '玄天果实光' },
    { kind: 'mist',     x: -420, y: 60,  w: 1000, h: 190,  tint: '170,178,190', a: 0.10, name: '山岚' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0, hidden: true, top: '190,62,52', bot: '54,18,16', name: '血云' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.16, top: '96,104,116', bot: '34,40,46', name: '山头压光' }
  ];

  // 天南·云梦山 落云宗山门：云台石地、山门石柱、护宗旗。
  // 两名元婴后期在此压宗，韩立只站了一场；开场五句与收尾六句都直接读
  // MAP_STORIES.luoyun2 / luoyun2_out，不另写台词。
  var L2_ZONES = [
    { kind: 'rampart',  x: -420, y: -378, w: 1000, h: 420, name: '落云宗山门墙' },
    { kind: 'paved',    x: -420, y: 30,   w: 1000, h: 840, speed: 0.98, name: '山门云台石地' },
    { kind: 'stoneDoor', x: 20,  y: -160, w: 140,  h: 210, pale: true, block: true, name: '落云宗山门' },
    { kind: 'post',     x: -190, y: -90,  w: 26,   h: 160, block: true, name: '山门石柱·左' },
    { kind: 'post',     x: 190,  y: -90,  w: 26,   h: 160, block: true, name: '山门石柱·右' },
    { kind: 'banner',   x: -160, y: -230, w: 50,   h: 185, red: true, name: '落云宗旗·左' },
    { kind: 'banner',   x: 150,  y: -230, w: 50,   h: 185, red: true, name: '落云宗旗·右' },
    { kind: 'stonelamp', x: -150, y: -40, w: 36,   h: 78,  name: '云台石灯·左' },
    { kind: 'stonelamp', x: 120,  y: -40, w: 36,   h: 78,  name: '云台石灯·右' },
    { kind: 'boulder',  x: -360, y: 90,   w: 130,  h: 70,  seed: 6, name: '云台断石·左' },
    { kind: 'boulder',  x: 200,  y: 160,  w: 120,  h: 66,  seed: 9, name: '云台断石·右' },
    { kind: 'pine',     x: -400, y: -330, w: 200,  h: 290, one: true, name: '山门老松·左' },
    { kind: 'pine',     x: 300,  y: -320, w: 180,  h: 270, one: true, name: '山门老松·右' },
    { kind: 'mist',     x: -420, y: -378, w: 1000, h: 500, tint: '188,202,204', a: 0.18, name: '云梦山云气' },
    { kind: 'mist',     x: -420, y: 60,   w: 1000, h: 170, tint: '204,214,212', a: 0.09, name: '云台薄雾' }
  ];

  // 天澜草原·圣山：圣兽在此渡化形雷劫，黑云压顶、银雷乱舞；
  // 韩立以银色小盾替它挡下最后两波。开场六句直接读 MAP_STORIES.tianlan。
  var TL_ZONES = [
    { kind: 'ground',  x: -420, y: -378, w: 1000, h: 1060, name: '圣山草坡' },
    { kind: 'reeds',   x: -420, y: 150,  w: 1000, h: 120, a: 0.24, name: '坡上荒草' },
    { kind: 'boulder', x: -300, y: 40,   w: 190,  h: 110, seed: 3,  name: '圣山立石·左' },
    { kind: 'boulder', x: 200,  y: 70,   w: 180,  h: 100, seed: 11, name: '圣山立石·右' },
    { kind: 'boulder', x: -150, y: -20,  w: 230,  h: 130, seed: 5,  name: '圣山巨石' },
    { kind: 'pine',    x: -235, y: -190, w: 210,  h: 300, one: true, name: '圣山孤松·左' },
    { kind: 'pine',    x: 300,  y: -320, w: 170,  h: 260, one: true, name: '圣山孤松·右' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 200, tint: '150,160,150', a: 0.14, name: '雷雨前的白气' },
    { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 1060, a: 0.22, top: '42,48,58', bot: '20,24,22', name: '雷云压顶' }
  ];

  // 乱星海·天星城城门：城墙塌了一段，逆星盟旗倒插在瓦砾里；
  // 万天明在此伏诛，星宫旗重新升起，巷口屋檐下站着紫灵。
  // 开场六句与收尾六句都直接读 MAP_STORIES.liudao / liudao_out。
  var LD_ZONES = [
    { kind: 'paved',    x: -420, y: 30,   w: 1320, h: 840, speed: 0.98, name: '天星城石街' },
    { kind: 'rampart',  x: -420, y: -378, w: 900,  h: 420, name: '塌了一段的城墙' },
    { kind: 'ruin',     x: -200, y: -250, w: 260,  h: 230, block: true, name: '塌口瓦砾' },
    { kind: 'stoneDoor', x: -30, y: -180, w: 130,  h: 210, pale: true, block: true, name: '城门洞' },
    { kind: 'banner',   x: -220, y: -200, w: 50,   h: 180, dark: true, broken: true, name: '倒插的逆星盟旗' },
    { kind: 'banner',   x: 120,  y: -210, w: 50,   h: 185, red: true, hidden: true, name: '星宫旗' },
    { kind: 'shed',     x: 30,   y: -80,  w: 250,  h: 190, name: '巷口屋檐' },
    { kind: 'stonelamp', x: -120, y: -40, w: 36,   h: 80,  name: '城门石灯·左' },
    { kind: 'stonelamp', x: 200,  y: -40, w: 36,   h: 80,  name: '城门石灯·右' },
    { kind: 'boulder',  x: -330, y: 80,   w: 140,  h: 75,  seed: 4, name: '塌下的城砖·左' },
    { kind: 'boulder',  x: 260,  y: 120,  w: 130,  h: 70,  seed: 8, name: '塌下的城砖·右' },
    { kind: 'bloodpool', x: -120, y: 120, w: 220,  h: 70,  a: 0.5, name: '城门前的血' },
    { kind: 'mist',     x: -420, y: 60,   w: 1320, h: 180, tint: '120,120,130', a: 0.12, name: '战后烟尘' },
    { kind: 'array',    x: -20,  y: 40,   w: 260,  h: 160, lit: 0, hidden: true, name: '浮起的地砖' }
  ];

  // 坠魔谷·芥子空间：灵渺园炼成的一方芥子，一亩园土、一座石门、一株玄天仙藤、
  // 一棵龙鳞果树，元磁山缩在园角等人炼化。开场六句直接读 MAP_STORIES.jiezi。
  var JZ_ZONES = [
    { kind: 'ground',  x: -420, y: -470, w: 1000, h: 1150, grass: true, name: '芥子远坡' },
    { kind: 'ground',  x: -420, y: 30,   w: 1000, h: 850, speed: 0.95, name: '一亩园土' },
    { kind: 'mist',    x: -420, y: -470, w: 1000, h: 390, tint: '200,218,198', a: 0.34, name: '芥子里的天光' },
    { kind: 'mist',    x: -420, y: 30,   w: 1000, h: 150, tint: '206,222,206', a: 0.10, name: '园中灵雾' },
    { kind: 'reeds',   x: -420, y: 180,  w: 1000, h: 110, a: 0.20, name: '园边莽草' },
    { kind: 'herb',    x: -280, y: 40,   w: 160,  h: 100, name: '西头一畦' },
    { kind: 'herb',    x: -100, y: 50,   w: 150,  h: 95,  name: '园心一畦' },
    { kind: 'herb',    x: -260, y: 200,  w: 150,  h: 95,  name: '近前一畦' },
    { kind: 'bamboo',  x: -240, y: -250, w: 120,  h: 360, speed: 0.84, name: '玄天仙藤' },
    { kind: 'flowertree', x: 70, y: -80, w: 170,  h: 190, name: '龙鳞果树' },
    { kind: 'stoneDoor', x: -100, y: -70, w: 100, h: 180, pale: true, hidden: true, name: '芥子石门' },
    { kind: 'array',   x: -190, y: 30,   w: 260,  h: 150, lit: 0.18, name: '园心阵纹' },
    { kind: 'table',   x: -250, y: 74,   w: 110,  h: 36,  block: true, name: '园中石案' },
    { kind: 'stonelamp', x: -200, y: 32, w: 36,   h: 78,  name: '石灯·左' },
    { kind: 'stonelamp', x: 170,  y: 32, w: 36,   h: 78,  name: '石灯·右' },
    { kind: 'boulder', x: 60,   y: 150,  w: 190,  h: 120, seed: 7, name: '缩小的元磁山' },
    { kind: 'duskmask', x: -420, y: -470, w: 1000, h: 1150, a: 0.10, top: '48,58,46', bot: '20,26,20', name: '岁月' }
  ];

  // 大晋·魔陀山魔宫：石殿、盘柱、魔旗、白烛；紫灵被困在殿中，呼老魔坐镇。
  // 开场九句直接读 MAP_STORIES.zijian。
  var ZJ_ZONES = [
    { kind: 'wall',    x: -420, y: -470, w: 1000, h: 492, name: '魔宫后壁' },
    { kind: 'floor',   x: -420, y: 20,   w: 1000, h: 820, speed: 0.97, name: '魔宫石地' },
    { kind: 'lamp',    x: -200, y: -330, w: 330,  h: 110, name: '殿上灯烛·左' },
    { kind: 'lamp',    x: 110,  y: -310, w: 300,  h: 100, name: '殿上灯烛·右' },
    { kind: 'post',    x: -210, y: -190, w: 30,   h: 300, name: '盘魔柱·左' },
    { kind: 'post',    x: 190,  y: -190, w: 30,   h: 300, name: '盘魔柱·右' },
    { kind: 'banner',  x: -150, y: -230, w: 56,   h: 200, dark: true, name: '呼老魔的魔旗' },
    { kind: 'banner',  x: 120,  y: -230, w: 52,   h: 190, red: true,  name: '魔宫血幡' },
    { kind: 'screen',  x: 150,  y: 38,   w: 120,  h: 72,  name: '主位折屏' },
    { kind: 'candle',  x: -250, y: 62,   w: 100,  h: 30,  name: '白烛·左' },
    { kind: 'candle',  x: 90,   y: 62,   w: 90,   h: 28,  name: '白烛·右' },
    { kind: 'stonelamp', x: -330, y: 30, w: 36,   h: 80,  name: '殿角石灯·左' },
    { kind: 'stonelamp', x: 310,  y: 30, w: 36,   h: 80,  name: '殿角石灯·右' },
    { kind: 'table',   x: -40,  y: -10,  w: 120,  h: 36,  block: true, name: '殿中石案' },
    { kind: 'mist',    x: -420, y: 20,   w: 1000, h: 160, tint: '118,64,120', a: 0.10, name: '殿内魔气' },
    { kind: 'duskmask', x: -420, y: -470, w: 1000, h: 1150, a: 0.22, top: '56,38,62', bot: '20,17,24', name: '魔宫阴色' }
  ];

  // 五龙海：海面上一座古阵，阵眼对着天；银月留下的空间节点就在这里。
  // 开场八句直接读 MAP_STORIES.feisheng。
  var FS_ZONES = [
    { kind: 'sea',     x: -420, y: -470, w: 1000, h: 1150, horizon: 0.26, sun: 0.30, isles: [0.16, 0.74], glitter: 12, name: '五龙海' },
    { kind: 'array',   x: -160, y: 20,   w: 320,  h: 180, lit: 0, broken: 0, name: '银月留下的古阵' },
    { kind: 'boulder', x: -360, y: 120,  w: 170,  h: 90,  seed: 6, pale: true, shadowA: 0.30, name: '阵边礁石·左' },
    { kind: 'boulder', x: 250,  y: 150,  w: 130,  h: 70,  seed: 9, pale: true, shadowA: 0.30, name: '阵边礁石·右' },
    { kind: 'mist',    x: -420, y: -140, w: 1000, h: 150, tint: '238,242,246', a: 0.10, name: '海上薄云' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 160, tint: '214,224,230', a: 0.08, name: '贴海白雾' },
    { kind: 'spiritburst', x: -60, y: -320, w: 240, h: 320, a: 0, name: '冲天白光' },
    { kind: 'duskmask', x: -420, y: -470, w: 1000, h: 1150, a: 0.24, top: '40,52,72', bot: '12,16,22', name: '海上暮色' }
  ];

  // 乱星海·虚天殿内殿：三百年一开的殿门落着，玉柱大厅里只剩长明灯。
  // 韩立借小极宫的传送阵落回这里，前一百年补根基、中间磨剑阵、后一百年冲后期。
  // 开场七句直接读 MAP_STORIES.xutian2。
  var XT2_ZONES = [
    { kind: 'jadehall', x: -420, y: -378, w: 1000, h: 900, cols: 5, lit: 1, speed: 0.96, name: '虚天殿·内殿' },
    { kind: 'jadedoor', x: 150, y: -132, w: 124, h: 242, lit: 1, name: '殿门' },
    { kind: 'array',    x: -200, y: 30,  w: 300,  h: 170, lit: 0.12, name: '大庚剑阵' },
    { kind: 'array',    x: -270, y: -40, w: 210,  h: 130, lit: 0.10, name: '青竹蜂云剑' },
    { kind: 'stoneblock', x: -120, y: 140, w: 200, h: 56, name: '打坐石台' },
    { kind: 'lamp',     x: -250, y: -310, w: 280, h: 100, name: '长明灯·左' },
    { kind: 'lamp',     x: 60,   y: -320, w: 260, h: 95,  name: '长明灯·右' },
    { kind: 'stonelamp', x: -330, y: 30, w: 36,   h: 80,  name: '殿角石灯·左' },
    { kind: 'stonelamp', x: 300,  y: 30, w: 36,   h: 80,  name: '殿角石灯·右' },
    { kind: 'mist',     x: -420, y: 20,  w: 1000, h: 160, tint: '126,144,152', a: 0.08, name: '殿内寒气' },
    { kind: 'duskmask', x: -420, y: -470, w: 1000, h: 1150, a: 0.12, top: '36,40,54', bot: '12,14,20', name: '三百年' }
  ];

  // 乱星海·星宫大殿：星宫新任宫主凌玉灵坐在主位，天星双圣已不在。
  // 家父旧约只换三次出手，韩立要的不是客位，最后仍是一句「成交」。
  // 开场六句直接读 MAP_STORIES.xinggong。
  var XG_ZONES = [
    { kind: 'wall',    x: -420, y: -470, w: 1000, h: 492, name: '星宫大殿壁' },
    { kind: 'floor',   x: -420, y: 20,   w: 1000, h: 820, speed: 0.97, name: '星宫玉砖地' },
    { kind: 'post',    x: -250, y: -170, w: 30,   h: 280, name: '殿柱·左' },
    { kind: 'post',    x: 250,  y: -170, w: 30,   h: 280, name: '殿柱·右' },
    { kind: 'screen',  x: 180,  y: 38,   w: 120,  h: 72,  name: '宫主主位折屏' },
    { kind: 'lamp',    x: -240, y: -300, w: 280,  h: 100, name: '殿上宫灯·左' },
    { kind: 'lamp',    x: 40,   y: -310, w: 260,  h: 95,  name: '殿上宫灯·右' },
    { kind: 'banner',  x: -160, y: -230, w: 52,   h: 190, red: true, name: '星宫旗' },
    { kind: 'stonelamp', x: -330, y: 30, w: 36,   h: 80,  name: '殿角石灯·左' },
    { kind: 'stonelamp', x: 310,  y: 30, w: 36,   h: 80,  name: '殿角石灯·右' },
    { kind: 'mist',    x: -420, y: 20,   w: 1000, h: 160, tint: '150,146,132', a: 0.08, name: '殿内香雾' },
    { kind: 'duskmask', x: -420, y: -470, w: 1000, h: 1150, a: 0.18, top: '44,42,52', bot: '16,16,22', name: '殿内暗处' }
  ];

  // 乱星海·外星海：天黑云低，云端那道巨大妖影正要穿过界壁；一根灵羽从云缝落进海里。
  // 开场五句直接读 MAP_STORIES.kunpeng。
  var KP_ZONES = [
    { kind: 'sea',     x: -420, y: -470, w: 1000, h: 1150, horizon: 0.30, isles: [0.14, 0.78], glitter: 8, lit: 0.62, name: '外星海' },
    { kind: 'mist',    x: -420, y: -470, w: 1000, h: 250, tint: '56,70,94', a: 0.62, name: '压得很低的黑云' },
    { kind: 'mist',    x: -420, y: -300, w: 1000, h: 150, tint: '40,52,74', a: 0.46, name: '云层下缘' },
    { kind: 'mist',    x: 0,    y: 110,  w: 140,  h: 70,  tint: '214,230,238', a: 0, name: '落羽溅起的水' },
    { kind: 'mist',    x: -420, y: 60,   w: 1000, h: 160, tint: '170,186,204', a: 0.10, name: '海面薄雾' },
    { kind: 'duskmask', x: -420, y: -470, w: 1000, h: 1150, a: 0.40, top: '16,22,36', bot: '6,9,14', name: '外星海夜色' },
    { kind: 'spiritburst', x: -50, y: -400, w: 220, h: 320, a: 0, name: '界壁裂光' }
  ];

  // 黄枫谷·下山岔道：林密路窄，陈巧倩倒在草里，陆师兄正在解储物袋。
  // 开场八句与收尾六句都直接读 MAP_STORIES.luxiong / luxiong_out，不另写台词。
  var LX_ZONES = [
    { kind: 'ground',  x: -340, y: -40,  w: 680, h: 900, speed: 0.94, name: '岔道土路' },
    { kind: 'mist',    x: -340, y: -120, w: 680, h: 120, tint: '110,124,100', a: 0.18, name: '林间暮霭' },
    { kind: 'bamboo',  x: -340, y: -300, w: 130, h: 400, speed: 0.80, name: '岔道密林·左' },
    { kind: 'pine',    x: -300, y: -340, w: 190, h: 280, one: true, name: '岔道老松·左' },
    { kind: 'pine',    x: 200,  y: -320, w: 180, h: 260, one: true, name: '岔道老松·右' },
    { kind: 'bamboo',  x: 250,  y: -260, w: 120, h: 340, speed: 0.80, name: '岔道密林·右' },
    { kind: 'reeds',   x: -340, y: 120,  w: 680, h: 90,  a: 0.18, name: '路旁荒草' },
    { kind: 'boulder', x: -230, y: 70,   w: 110, h: 60,  seed: 2, name: '路旁卧石·左' },
    { kind: 'boulder', x: 230,  y: 80,   w: 100, h: 56,  seed: 5, name: '路旁卧石·右' }
  ];

  // 百药园西北角：一片园子分三段机位（园口 / 绿液畦 / 晨光与夜雾），
  // 开场十二句与收尾五句都直接读 MAP_STORIES.yaopu / yaopu_out。
  var YP_ZONES = [
    { kind: 'ground',  x: -420, y: -60,  w: 940,  h: 980, speed: 0.93, name: '百药园夯土' },
    { kind: 'hut',     x: -300, y: -260, w: 190,  h: 170, block: true, name: '园中茅屋' },
    { kind: 'pine',    x: -400, y: -430, w: 230,  h: 310, one: true, name: '园西老松' },
    { kind: 'bamboo',  x: -370, y: -220, w: 80,   h: 300, speed: 0.82, name: '园西竹丛' },
    { kind: 'herb',    x: -300, y: -100, w: 150,  h: 120, name: '园口老畦' },
    { kind: 'herb',    x: -120, y: -90,  w: 160,  h: 120, name: '绿液区这一畦' },
    { kind: 'herb',    x: 40,   y: -80,  w: 160,  h: 120, name: '东头新畦' },
    { kind: 'herb',    x: 200,  y: -70,  w: 160,  h: 110, name: '夜雾西畦' },
    { kind: 'table',   x: -90,  y: 50,   w: 100,  h: 34,  block: true, name: '畦边药案' },
    { kind: 'boulder', x: 20,   y: 40,   w: 70,   h: 40,  seed: 3, name: '药篓石台' },
    { kind: 'pine',    x: 480,  y: -420, w: 220,  h: 300, one: true, name: '园东老松' },
    { kind: 'mist',    x: -420, y: -80,  w: 940,  h: 120, tint: '120,150,130', a: 0.16, name: '园中白雾' },
    { kind: 'reeds',   x: -420, y: 170,  w: 940,  h: 100, a: 0.16, name: '园边荒草' }
  ];

  var STAGES = {
    qixuan: {
      canon: '第一卷·七玄门（第1~8章：五里沟少年入山、彩霞山落日、竹林—岩壁—炼骨崖入门试、'
        + '正午前登顶者入内门、韩立与张铁收作记名弟子、墨大夫带入神手谷药庐，授无名口诀〈后称长春功〉；'
        + '张铁另练象甲功）。考据锚：ch2 青牛镇；ch3 彩霞山原名落凤山，落日如彩霞，主峰落日峰奇高陡峭，'
        + '山底到峰顶只有一条路，沿路十三处明暗哨卡；ch4 入门考核自竹林小路起，经岩壁地带登炼骨崖；'
        + 'ch5~10 神手谷田园、半年把脉、赤水峰瀑布顶水、小绿瓶。',
      title: '越国 · 彩霞山',
      opaque: '#1a1510',
      tone: 'dusk',
      // 四条 cam 带：五里沟 / 山门石阶 / 炼骨崖 / 神手谷
      // 屏幕位 ≈ 世界 x + 240 − cam.dx；站立的人 y≈112，脚落在 sy≈505。
      battleScenery: true,
      zones: [
        // ── 场一：五里沟村口 ──
        { kind: 'ground', x: -420, y: -378, w: 1000, h: 900, lit: 0.96, speed: 0.98, grass: true, name: '五里沟村口' },
        { kind: 'inkbg', x: -420, y: -378, w: 1000, h: 380, mode: 'dusk', moonX: 0.20, moonY: 0.52, blend: '132,108,76', name: '五里沟暮色' },
        { kind: 'house', x: -280, y: -80, w: 150, h: 130, block: true, name: '五里沟旧屋' },
        { kind: 'house', x: -100, y: -100, w: 120, h: 110, block: true, name: '邻家土房' },
        { kind: 'bamboo', x: 120, y: -140, w: 100, h: 220, speed: 0.82, name: '村口竹林' },
        { kind: 'boulder', x: -330, y: 60, w: 90, h: 80, block: true, seed: 3, name: '村口卧石' },
        { kind: 'reeds', x: -420, y: 250, w: 1000, h: 115, a: 0.50, name: '村前荒草' },
        { kind: 'mist', x: -420, y: 100, w: 1000, h: 90, tint: '150,140,110', a: 0.18, name: '晨雾' },

        // ── 场二：彩霞山山门 · 石阶 ──
        { kind: 'ground', x: 560, y: -378, w: 1000, h: 900, lit: 1, speed: 0.97, name: '山门石地' },
        { kind: 'inkbg', x: 560, y: -378, w: 1000, h: 380, mode: 'dusk', moonX: 0.70, moonY: 0.52, blend: '145,112,76', name: '彩霞落日' },
        { kind: 'cliff', x: 560, y: -140, w: 120, h: 300, block: true, name: '山门左崖' },
        { kind: 'cliff', x: 900, y: -140, w: 120, h: 300, block: true, name: '山门右崖' },
        { kind: 'gate', x: 760, y: -80, w: 100, h: 150, name: '彩霞山山门' },
        { kind: 'stair', x: 780, y: -110, w: 120, h: 240, speed: 0.72, name: '上山石阶' },
        { kind: 'bamboo', x: 600, y: -150, w: 110, h: 240, speed: 0.80, name: '竹林小路' },
        { kind: 'bamboo', x: 1000, y: -130, w: 100, h: 220, speed: 0.80, name: '坡上长竹' },
        { kind: 'banner', x: 880, y: -200, w: 52, h: 170, dark: true, name: '七玄门旗' },
        { kind: 'pillar', x: 720, y: -40, w: 22, h: 90, block: true, name: '哨卡石柱·左' },
        { kind: 'mist', x: 560, y: 100, w: 1000, h: 80, tint: '150,140,110', a: 0.16, name: '山道薄雾' },

        // ── 场三：炼骨崖 ──
        { kind: 'ground', x: 1360, y: -378, w: 1000, h: 900, lit: 0.98, speed: 0.95, name: '炼骨崖下' },
        { kind: 'inkbg', x: 1360, y: -378, w: 1000, h: 380, mode: 'dusk', moonX: 0.30, moonY: 0.52, blend: '124,100,72', name: '崖上暮色' },
        { kind: 'bamboo', x: 1400, y: -140, w: 100, h: 230, speed: 0.80, name: '崖下竹林' },
        { kind: 'cliff', x: 1560, y: -100, w: 100, h: 220, speed: 0.70, name: '岩壁地带' },
        { kind: 'cliff', x: 1660, y: -60, w: 220, h: 240, speed: 0.70, name: '炼骨崖' },
        { kind: 'rope', x: 1720, y: -60, w: 8, h: 180, name: '打结麻绳' },
        { kind: 'boulder', x: 1780, y: -70, w: 40, h: 30, block: true, seed: 2, name: '崖顶石锁' },
        { kind: 'boulder', x: 1600, y: 150, w: 110, h: 80, block: true, seed: 9, name: '崖脚乱石' },
        { kind: 'mist', x: 1360, y: 120, w: 1000, h: 90, tint: '150,140,110', a: 0.20, name: '崖下薄雾' },

        // ── 场四：神手谷药庐 ──
        { kind: 'ground', x: 2160, y: -378, w: 1000, h: 900, lit: 0.95, speed: 0.98, grass: true, name: '神手谷药田' },
        { kind: 'inkbg', x: 2160, y: -378, w: 1000, h: 380, mode: 'dusk', moonX: 0.70, moonY: 0.52, blend: '112,100,74', name: '神手谷暮色' },
        { kind: 'hut', x: 2300, y: -100, w: 160, h: 110, block: true, name: '药庐草舍' },
        { kind: 'herb', x: 2220, y: 50, w: 180, h: 55, speed: 0.60, name: '药圃' },
        { kind: 'herb', x: 2400, y: 60, w: 160, h: 55, speed: 0.60, name: '药圃·右' },
        { kind: 'bamboo', x: 2180, y: -140, w: 100, h: 230, speed: 0.82, name: '谷口竹丛' },
        { kind: 'bamboo', x: 2500, y: -130, w: 100, h: 220, speed: 0.82, name: '药庐后竹' },
        { kind: 'boulder', x: 2580, y: 60, w: 110, h: 80, block: true, seed: 11, name: '谷中卧石' },
        { kind: 'reeds', x: 2160, y: 250, w: 1000, h: 115, a: 0.50, name: '谷口荒草' },
        { kind: 'mist', x: 2160, y: 100, w: 1000, h: 80, tint: '140,150,110', a: 0.14, name: '药田水汽' },

        // 晚霞 / 暮色（横跨四带）
        { kind: 'duskmask', x: -420, y: -378, w: 3400, h: 300, a: 0.30, top: '150,85,45', bot: '90,55,35', name: '五彩晚霞' },
        { kind: 'duskmask', x: -420, y: -40, w: 3400, h: 560, a: 0.20, top: '60,46,32', bot: '18,14,10', name: '暮色压地' }
      ],
      actors: [
        { id: 'hanli', x: -60, y: 112, dir: 1, spr: 'hanli', scale: 2.30, show: true,
          prop: { n: 'basket', hand: -1, s: 0.9 } },
        { id: 'zhangtie', x: 0, y: 112, dir: 1, spr: 'zhangtie', scale: 2.20, show: true },
        { id: 'wuyan', x: 1770, y: -40, dir: -1, spr: 'wuyan', scale: 2.10, show: false },
        { id: 'mo', x: 1800, y: -30, dir: -1, spr: 'mo', scale: 2.50, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '五里沟 · 晨' },
        { t: 'weather', kind: 'mist', speed: 0.90, label: '山边晨雾' },
        { t: 'say', li: [0], label: '五里沟' },
        { t: 'walk', who: 'hanli', to: [-110, 112], speed: 70, dur: 1.4, label: '韩立背篓上路' },
        { t: 'walk', who: 'zhangtie', to: [-40, 112], speed: 70, dur: 1.4, label: '张铁并肩' },
        { t: 'say', li: [1], label: '三叔捎话' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立望向山外' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '五日后 · 彩霞山' },
        { t: 'cam', dx: 800, dy: 0, dur: 0.2, label: '镜头交到山门' },
        { t: 'actor', who: 'hanli', x: 700, y: 112, act: '', label: '韩立到山门' },
        { t: 'actor', who: 'zhangtie', x: 750, y: 112, act: '', label: '张铁到山门' },
        { t: 'weather', kind: 'clear', speed: 1, label: '彩霞山落日' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '落日峰下' },
        { t: 'say', li: [2], label: '彩霞山入门试' },
        { t: 'walk', who: 'hanli', to: [800, 112], speed: 64, dur: 1.4, label: '穿过山门' },
        { t: 'walk', who: 'zhangtie', to: [840, 112], speed: 64, dur: 1.4, label: '张铁跟进' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 0.9, label: '入门行礼' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '竹林 · 岩壁 · 炼骨崖' },
        { t: 'cam', dx: 1600, dy: 0, dur: 0.2, label: '镜头交到炼骨崖' },
        { t: 'actor', who: 'hanli', x: 1500, y: 112, act: '', label: '韩立到崖下' },
        { t: 'actor', who: 'zhangtie', x: 1560, y: 130, act: '', label: '张铁在崖下护着' },
        { t: 'actor', who: 'wuyan', show: true, x: 1770, y: -40, dir: -1, label: '舞岩先到崖顶' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '炼骨崖' },
        { t: 'say', li: [3], label: '炼骨崖 · 结绳攀崖' },
        { t: 'act', who: 'wuyan', anim: 'taunt', dir: -1, dur: 0.8, label: '舞岩伸出小拇指' },
        { t: 'walk', who: 'hanli', to: [1660, 110], speed: 76, dur: 1.6, label: '韩立走到崖脚' },
        { t: 'act', who: 'zhangtie', anim: 'lift', dir: 1, hold: true, label: '张铁在崖下张手护着' },
        { t: 'act', who: 'hanli', anim: 'climb', dir: 1, dur: 1.2, label: '抓住麻绳' },
        { t: 'walk', who: 'hanli', to: [1740, -40], speed: 46, dur: 2.6, label: '攀上炼骨崖' },
        { t: 'actor', who: 'wuyan', show: false, label: '舞岩下山' },
        { t: 'say', li: [4], label: '只做记名弟子' },
        { t: 'actor', who: 'zhangtie', x: 1560, y: 130, act: '', label: '张铁落下手' },
        { t: 'walk', who: 'zhangtie', to: [1700, -30], speed: 50, dur: 2.2, label: '张铁也攀上崖顶' },
        { t: 'actor', who: 'mo', show: true, x: 1800, y: -30, dir: -1, label: '墨大夫开口' },
        { t: 'prop', who: 'mo', n: 'chest', hand: 1, s: 1, label: '墨大夫手边一只旧药箱' },
        { t: 'say', li: [5], label: '留下罢' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 0.9, label: '韩立行礼' },
        { t: 'act', who: 'zhangtie', anim: 'nod', dir: 1, dur: 0.8, label: '张铁咧嘴' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '神手谷' },
        { t: 'cam', dx: 2400, dy: 0, dur: 0.2, label: '镜头交到药庐' },
        { t: 'actor', who: 'hanli', x: 2260, y: 112, act: '', label: '韩立进神手谷' },
        { t: 'actor', who: 'zhangtie', x: 2310, y: 112, act: '', label: '张铁跟进' },
        { t: 'actor', who: 'mo', x: 2420, y: 110, label: '墨大夫在药庐前' },
        { t: 'weather', kind: 'clear', speed: 1, label: '谷中雾散' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '神手谷药庐' },
        { t: 'say', li: [6], label: '神手谷' },
        { t: 'walk', who: 'hanli', to: [2360, 112], speed: 64, dur: 1.4, label: '走到药庐前' },
        { t: 'walk', who: 'zhangtie', to: [2390, 112], speed: 64, dur: 1.4, label: '张铁跟着' },
        { t: 'act', who: 'mo', anim: 'point', dir: -1, dur: 1.0, label: '墨大夫指药圃' },
        { t: 'say', li: [7], label: '无名口诀 / 象甲功' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.0, label: '韩立拜入药庐' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    houshan: {
      canon: '第一卷·后山药庐（第5~10章：神手谷田园与房舍、墨大夫只教采药炼药、半年把脉验功、'
        + '张铁在赤水峰数十米瀑布下顶水练象甲功、定时泡药汁受木棒敲打淬骨、石室药汤与一盏灯、'
        + '韩立去赤水峰看张铁时踢到巴掌大的小绿瓶）。三条 cam 带：神手谷田园 → 赤水峰瀑布 → 药庐石室。',
      title: '七玄门 · 神手谷 / 赤水峰',
      opaque: '#2a3724',
      // 屏幕位 ≈ 世界 x + 240 − cam.dx；站立的人 y≈110，脚落在 sy≈505。
      // 带 A：神手谷田园（x -340~300）；带 B：赤水峰瀑布（x 300~740）；带 C：药庐石室（x 760~1180）。
      battleScenery: true,
      zones: [
        // ---- 带 A：神手谷田园 ----
        { kind: 'ground',  x: -340, y: -40,  w: 640, h: 900, speed: 0.95, name: '神手谷土坡' },
        { kind: 'mist',    x: -340, y: -378, w: 640, h: 220, tint: '170,186,150', a: 0.20, name: '谷口晨光' },
        { kind: 'hut',     x: -310, y: -150, w: 150, h: 96,  block: true, name: '神手谷房舍' },
        { kind: 'stoneDoor', x: -250, y: -64, w: 60, h: 50, block: true, name: '药庐石室门' },
        { kind: 'stonelamp', x: -230, y: -30, w: 36, h: 72, name: '药庐门前石灯' },
        { kind: 'herb',    x: -240, y: 22,   w: 200, h: 56,  speed: 0.62, name: '药草田园' },
        { kind: 'table',   x: 40,   y: 28,   w: 64,  h: 30,  block: true, name: '晒药石案' },
        { kind: 'hut',     x: 150,  y: -160, w: 130, h: 80,  block: true, name: '谷右房舍' },
        { kind: 'stream',  x: 150,  y: 20,   w: 48,  h: 180, speed: 1.25, name: '药田水渠' },
        { kind: 'boulder', x: 210,  y: 130,  w: 110, h: 64,  seed: 7, name: '谷口卧石' },
        { kind: 'pine',    x: -430, y: -370, w: 230, h: 300, one: true, name: '谷口老松' },
        { kind: 'pine',    x: 210,  y: -350, w: 190, h: 270, one: true, name: '药田边松' },
        { kind: 'reeds',   x: -340, y: 230,  w: 640, h: 100, a: 0.24, name: '田埂荒草' },
        { kind: 'mist',    x: -340, y: -90,  w: 640, h: 96,  tint: '188,176,150', a: 0.16, name: '谷中晨雾' },
        // ---- 带 B：赤水峰瀑布 ----
        { kind: 'ground',  x: 300,  y: -40,  w: 440, h: 900, speed: 0.94, name: '赤水峰石坡' },
        { kind: 'mist',    x: 300,  y: -378, w: 440, h: 220, tint: '186,198,192', a: 0.18, name: '峰顶水汽' },
        { kind: 'cliff',   x: 300,  y: -210, w: 120, h: 170, block: true, name: '左崖' },
        { kind: 'cliff',   x: 680,  y: -210, w: 120, h: 170, block: true, name: '右崖' },
        { kind: 'waterfall', x: 514, y: -170, w: 50, h: 210, speed: 0.72, name: '赤水峰瀑布' },
        { kind: 'stream',  x: 470,  y: 40,   w: 140, h: 90,  speed: 1.18, name: '瀑布水潭' },
        { kind: 'stair',   x: 620,  y: -60,  w: 100, h: 200, speed: 0.80, name: '上山石阶' },
        { kind: 'boulder', x: 390,  y: 130,  w: 110, h: 62,  seed: 2, name: '潭边卧石' },
        { kind: 'boulder', x: 620,  y: 120,  w: 100, h: 60,  seed: 4, name: '潭边碎石' },
        { kind: 'pine',    x: 300,  y: -370, w: 160, h: 270, one: true, name: '崖上孤松' },
        { kind: 'mist',    x: 300,  y: -80,  w: 440, h: 100, tint: '196,204,200', a: 0.22, name: '瀑布水汽' },
        // ---- 带 C：药庐石室 ----
        { kind: 'floor',   x: 760,  y: -60,  w: 420, h: 520, name: '石室地面' },
        { kind: 'wall',    x: 760,  y: -378, w: 420, h: 318, block: true, name: '石室顶壁' },
        { kind: 'wall',    x: 760,  y: -60,  w: 420, h: 48,  block: true, name: '石室后壁' },
        { kind: 'wall',    x: 760,  y: -60,  w: 40,  h: 520, block: true, name: '石室左壁' },
        { kind: 'wall',    x: 1140, y: -60,  w: 40,  h: 520, block: true, name: '石室右壁' },
        { kind: 'stoneDoor', x: 770, y: 20,  w: 60,  h: 54,  block: true, name: '石室门' },
        { kind: 'table',   x: 900,  y: 26,   w: 70,  h: 32,  block: true, name: '药案' },
        { kind: 'bed',     x: 1030, y: 60,   w: 100, h: 44,  block: true, name: '石床' },
        { kind: 'rack',    x: 980,  y: -20,  w: 100, h: 40,  block: true, name: '药架' },
        { kind: 'lamp',    x: 840,  y: -20,  w: 260, h: 46,  name: '药庐灯烛' }
      ],
      actors: [
        { id: 'hanli',    x: -20, y: 20,  dir: 1,  spr: 'hanli',    scale: 2.30, show: true,
          prop: { n: 'basket', hand: -1, s: 0.95 } },
        { id: 'zhangtie', x: -120, y: 30,  dir: 1,  spr: 'zhangtie', scale: 2.30, show: true },
        { id: 'mo',       x: -90, y: -20, dir: 1,  spr: 'mo',       scale: 2.30, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'mist', speed: 0.90, label: '神手谷晨雾' },
        { t: 'say', li: [0], label: '神手谷田园与房舍' },
        { t: 'walk', who: 'hanli', to: [-60, 26], speed: 60, dur: 1.6, label: '走进药田' },
        { t: 'act', who: 'hanli', anim: 'herb', dir: 1, dur: 1.2, label: '蹲身认药' },
        { t: 'walk', who: 'zhangtie', to: [-100, 36], speed: 60, dur: 1.2, label: '张铁在田里除草' },
        { t: 'act', who: 'zhangtie', anim: 'herb', dir: 1, dur: 1.2, label: '张铁蹲下除草' },
        { t: 'say', li: [1], label: '只教采药炼药' },
        { t: 'actor', who: 'mo', show: true, x: -90, y: -20, dir: 1, label: '墨大夫从药庐出来' },
        { t: 'prop', who: 'mo', n: 'chest', hand: 1, s: 1, label: '手边一只旧药箱' },
        { t: 'walk', who: 'hanli', to: [-50, 12], speed: 60, dur: 1.2, label: '韩立走到阶前' },
        { t: 'say', li: [2], label: '把手伸出来' },
        { t: 'act', who: 'mo', anim: 'pulse', dir: 1, dur: 1.2, label: '墨大夫按脉门' },
        { t: 'weather', kind: 'clear', speed: 1, label: '半年后' },
        { t: 'say', li: [3], label: '半年把脉，放声大笑' },
        { t: 'act', who: 'mo', anim: 'fist', dir: 1, dur: 1.0, label: '墨大夫大笑' },
        { t: 'actor', who: 'mo', show: false, label: '墨大夫回药庐' },
        // ---- 转场：赤水峰 ----
        { t: 'fade', from: 0, to: 1, dur: 0.28, label: '转场' },
        { t: 'cam', dx: 500, dy: 0, dur: 0.5, label: '镜头移向赤水峰' },
        { t: 'actor', who: 'zhangtie', x: 540, y: 32, show: true, label: '张铁在瀑布下' },
        { t: 'actor', who: 'hanli', x: 430, y: 40, show: true, label: '韩立沿山路上来' },
        { t: 'fade', from: 1, to: 0, dur: 0.35, label: '赤水峰水汽' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '瀑布水汽' },
        { t: 'say', li: [4], label: '象甲功，瀑布顶水' },
        { t: 'act', who: 'zhangtie', anim: 'lift', dir: 1, dur: 1.3, label: '顶水冲练' },
        { t: 'say', li: [5], label: '皮糙肉厚' },
        { t: 'walk', who: 'hanli', to: [470, 44], speed: 60, dur: 1.4, label: '韩立走近看' },
        // ---- 转场：药庐石室 ----
        { t: 'fade', from: 0, to: 1, dur: 0.28, label: '转场' },
        { t: 'cam', dx: 920, dy: 0, dur: 0.5, label: '镜头移回药庐石室' },
        { t: 'actor', who: 'hanli', x: 860, y: 30, show: true, label: '韩立在石室打坐' },
        { t: 'prop', who: 'hanli', n: null, label: '卸下药篓' },
        { t: 'fade', from: 1, to: 0, dur: 0.35, label: '石室灯下' },
        { t: 'weather', kind: 'clear', speed: 1, label: '石室灯下' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.6, label: '对着药汤打坐' },
        { t: 'prop', x: 920, y: 30, n: 'bowl', s: 1.4, label: '案边一碗药汤' },
        { t: 'say', li: [6], label: '药汁木棒与石室' },
        // ---- 转场：回赤水峰 ----
        { t: 'fade', from: 0, to: 1, dur: 0.28, label: '转场' },
        { t: 'cam', dx: 500, dy: 0, dur: 0.5, label: '镜头回赤水峰' },
        { t: 'actor', who: 'hanli', x: 470, y: 40, show: true, label: '韩立回到瀑布边' },
        { t: 'fade', from: 1, to: 0, dur: 0.35, label: '瀑布边' },
        { t: 'weather', kind: 'clear', speed: 1, label: '瀑布边' },
        { t: 'say', li: [7], label: '踢到小绿瓶' },
        { t: 'walk', who: 'hanli', to: [540, 36], speed: 54, dur: 1.2, label: '脚下一滑' },
        { t: 'act', who: 'hanli', anim: 'bottle', dir: 1, dur: 0.8, label: '踢到小绿瓶' },
        { t: 'prop', x: 570, y: 36, n: 'bottle', s: 1.2, label: '脚边一点青光' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.9, label: '弯腰捡起' },
        { t: 'prop', clear: true, label: '地上清空' },
        { t: 'prop', who: 'hanli', n: 'bottle', hand: 1, s: 1, label: '小绿瓶入手' },
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '收场' }
      ]
    },
    mishi: {
      canon: '第一卷·墨府密谋（第29~31章：墨居仁自陈三十七岁、岚州鬼手、被亲信下毒；要练至第四层者运功推拿；以尸虫丸与家人相挟。第43章韩立已秘练至第六层。第47~57章魔银手对罗烟步、铁奴出手、夺舍失败身死；第59章夺舍三大铁则。第64章韩立收张铁躯壳为曲魂）',
      title: '七玄门 · 墨大夫密室',
      tone: 'indoor',
      battleScenery: true,
      zones: [
        { kind: 'floor',     x: -280, y: -480, w: 560, h: 960, name: '石屋地面' },
        { kind: 'wall',      x: -280, y: -480, w: 560, h: 38,  block: true, name: '石屋后壁' },
        { kind: 'wall',      x: -280, y: -480, w: 44,  h: 960, block: true, name: '石屋左壁' },
        { kind: 'wall',      x: 226,  y: -480, w: 44,  h: 960, block: true, name: '石屋右壁' },
        { kind: 'stoneDoor', x: 190,  y: -70,  w: 54,  h: 56,  block: true, name: '封闭石门' },
        { kind: 'bed',       x: -196, y: 52,   w: 96,  h: 44,  block: true, name: '石床' },
        { kind: 'rack',      x: -150, y: -150, w: 96,  h: 40,  block: true, name: '药架' },
        { kind: 'lamp',      x: -140, y: -80,  w: 250, h: 40,  name: '满屋灯烛' },
        { kind: 'lamp',      x: -140, y: 150,  w: 250, h: 36,  name: '地角灯烛' },
        { kind: 'table',     x: 104,  y: -78,  w: 46,  h: 26,  block: true, name: '石桌' },
        { kind: 'stair',     x: 96,   y: 60,   w: 100, h: 70,  speed: 0.80, name: '石门内石阶' }
      ],
      actors: [
        { id: 'hanli',    x: 0,   y: 0,   dir: 1,  spr: 'hanli',    scale: 1.7, show: true },
        { id: 'mo',       x: 62,  y: -14, dir: -1, spr: 'mo',       scale: 1.8, show: false },
        { id: 'quhun',    x: 148, y: 10,  dir: -1, spr: 'quhun',    scale: 2.3, show: false },
        { id: 'yuzitong', x: 26,  y: -52, dir: 1,  spr: 'yuzitong', scale: 1.5, show: false, ghost: true }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '石屋 · 灯烛通明' },
        { t: 'say', li: [0], label: '后山石屋，四壁无窗' },
        { t: 'walk', who: 'hanli', to: [34, 6], speed: 56, dur: 1.8, label: '被让到石桌前站定' },
        { t: 'actor', who: 'mo', show: true, x: 62, y: -14, dir: -1, label: '墨大夫从桌后转出' },
        { t: 'cam', dx: 26, dy: -8, dur: 0.9, label: '镜头推近灯下' },
        { t: 'say', li: [1], label: '你猜我多大岁数' },
        { t: 'say', li: [2], label: '看面相六十有余' },
        { t: 'say', li: [3], label: '我今年三十七' },
        { t: 'act', who: 'mo', anim: 'fist', dir: -1, dur: 0.8, label: '自陈岚州鬼手' },
        { t: 'say', li: [4], label: '黑白两道，顺我者生' },
        { t: 'say', li: [5], label: '被亲信下毒' },
        { t: 'act', who: 'mo', anim: 'clench', dir: -1, dur: 1.1, label: '指甲插进掌心' },
        { t: 'say', li: [6], label: '那双手泛着青黑' },
        { t: 'say', li: [7], label: '只差一个第四层的人推拿' },
        { t: 'say', li: [8], label: '他算的是第四层' },
        { t: 'prop', who: 'mo', n: 'box', hand: 1, s: 1, label: '取出四角檀木盒' },
        { t: 'act', who: 'mo', anim: 'give', dir: -1, dur: 0.9, label: '递到韩立面前' },
        { t: 'say', li: [9], label: '盒中一粒白丸' },
        { t: 'say', li: [10], label: '尸虫丸，一年为期' },
        { t: 'prop', who: 'mo', n: null, label: '盒收回袖中' },
        { t: 'prop', who: 'hanli', n: 'pill', hand: 1, s: 1.1, label: '指间捏起白丸' },
        { t: 'act', who: 'hanli', anim: 'swallow', dir: 1, dur: 1.0, label: '当着他的面吞下' },
        { t: 'prop', who: 'hanli', n: null, label: '药丸入口' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '强压怒火' },
        { t: 'say', li: [11], label: '他以为我两年没进境' },
        { t: 'say', li: [12], label: '你家里银子够用吗' },
        { t: 'say', li: [13], label: '比尸虫丸更毒' },
        // 一年之期：灯烛不灭，人换了进来
        { t: 'weather', kind: 'clear', speed: 1, label: '一年后的夜里' },
        { t: 'say', li: [14], label: '石门再开，进来的是铁奴' },
        { t: 'actor', who: 'quhun', show: true, x: 142, y: 12, dir: -1, label: '铁奴踏进石门' },
        { t: 'act', who: 'quhun', anim: 'guard', dir: -1, dur: 1.1, label: '铁塔般堵在门口' },
        { t: 'say', li: [15], label: '铁奴，拿下他' },
        { t: 'act', who: 'mo', anim: 'seal', dir: -1, dur: 0.9, label: '七鬼噬魂' },
        { t: 'actor', who: 'yuzitong', show: true, x: 26, y: -52, dir: 1, label: '灯影里浮起一团模糊人影' },
        { t: 'act', who: 'quhun', anim: 'slash', dir: -1, dur: 1.0, label: '铁奴扑上来' },
        { t: 'say', li: [16], label: '成名绝技魔银手' },
        { t: 'say', li: [17], label: '他借来的法力压不住第六层' },
        { t: 'say', li: [18], label: '墨居仁没能走出石屋' },
        { t: 'cam', dx: 0, dy: 0, dur: 0.8, label: '镜头拉回全景' },
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '收场' }
      ]
    },
    chuisui: {
      canon: '第一卷·七玄门中期（第20~21章：韩立在山崖下小溪边救起毒发的厉飞雨；抽髓丸由二十三种罕见物炼成、粉红腥臭、以寿命换功力；韩立自陈也吃过一粒分十份当药引；「给我一个不杀你的理由」「你发个毒誓」；结尾约定明天午时神手谷门口取药）',
      title: '七玄门 · 松林小溪',
      opaque: '#26321f',
      zones: [
        { kind: 'ground', x: -340, y: -40,  w: 680, h: 900, speed: 0.95, name: '松林溪谷土坡' },
        { kind: 'mist',   x: -340, y: -140, w: 680, h: 110, tint: '168,184,158', a: 0.18, name: '溪谷水汽' },
        { kind: 'stream', x: -170, y: -240, w: 70,  h: 420, speed: 1.18, name: '崖下小溪' },
        { kind: 'cliff',  x: -320, y: -260, w: 160, h: 180, block: true, name: '上游崖壁' },
        { kind: 'pine',   x: -330, y: 30,   w: 190, h: 230, speed: 0.84, name: '岸边松林' },
        { kind: 'pine',   x: 90,   y: -220, w: 190, h: 240, speed: 0.86, name: '来路松林' },
        { kind: 'pillar', x: -100, y: 10,   w: 28,  h: 18,  block: true, name: '溪边砭石' },
        { kind: 'herb',   x: -80,  y: -70,  w: 64,  h: 38,  name: '水边野草' },
        { kind: 'boulder', x: 80,  y: 120,  w: 110, h: 62,  seed: 9, name: '溪石' },
        { kind: 'boulder', x: -240, y: 120, w: 100, h: 58,  seed: 3, name: '岸边卧石' },
        { kind: 'reeds',  x: -340, y: 230,  w: 680, h: 90,  a: 0.22, name: '溪边荒草' }
      ],
      actors: [
        { id: 'hanli',   x: 44,  y: 12,   dir: -1, spr: 'hanli',   scale: 2.30, show: true },
        // 厉飞雨：毒发趴在溪边，靠 rot 让他真的横躺下去（精灵只有站姿）
        { id: 'lifeiyu', x: -86, y: -34,  dir: 1,  spr: 'lifeiyu', scale: 2.30, show: false, rot: -1.42 }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '松林外的溪谷' },
        { t: 'say', li: [0], label: '出松林，一条小溪' },
        { t: 'walk', who: 'hanli', to: [10, 6], speed: 58, dur: 2.0, label: '韩立走到溪边' },
        { t: 'say', li: [1], label: '上游有人趴在水边' },
        { t: 'actor', who: 'lifeiyu', show: true, x: -86, y: -34, dir: 1, rot: -1.42, label: '厉飞雨趴在水边抽动' },
        { t: 'act', who: 'lifeiyu', anim: 'writhe', dir: 1, dur: 1.4, label: '四肢抽搐' },
        { t: 'say', li: [2], label: '是厉师兄' },
        { t: 'cam', dx: -60, dy: -10, dur: 0.9, label: '镜头推向上游' },
        { t: 'walk', who: 'hanli', to: [-62, -20], speed: 76, dur: 2.2, label: '韩立跑过去' },
        { t: 'act', who: 'hanli', anim: 'kneel', dir: -1, dur: 0.9, label: '跪在水边' },
        { t: 'prop', who: 'hanli', n: 'box', hand: 1, s: 1.4, label: '取出檀木针盒' },
        { t: 'prop', who: 'hanli', n: 'needle', hand: 1, s: 1.5, label: '抽出银针' },
        { t: 'act', who: 'hanli', anim: 'pulse', dir: -1, dur: 1.2, label: '银针扎进背心穴位' },
        { t: 'say', li: [3], label: '神手谷的，别说话' },
        { t: 'say', li: [4], label: '药……在……' },
        { t: 'prop', who: 'hanli', n: null, label: '收起针' },
        { t: 'say', li: [5], label: '摸出一只小白玉瓶' },
        { t: 'prop', who: 'hanli', n: 'vial', hand: 1, s: 1.5, label: '手里是那只白玉瓶' },
        { t: 'say', li: [6], label: '抽髓丸，二十三种东西炼的' },
        { t: 'say', li: [7], label: '血色褪干净' },
        { t: 'say', li: [8], label: '我也吃过一粒' },
        { t: 'say', li: [9], label: '吃还是扔' },
        { t: 'prop', who: 'hanli', n: 'pill', hand: 1, s: 1.8, tint: 'pink', label: '指间夹起粉红药丸' },
        { t: 'say', li: [10], label: '死死盯着那粒药' },
        { t: 'actor', who: 'lifeiyu', rot: -1.10, label: '撑起上身' },
        { t: 'act', who: 'hanli', anim: 'give', dir: -1, dur: 0.9, label: '把药丸塞进他嘴里' },
        { t: 'prop', who: 'hanli', n: null, label: '药已入口' },
        { t: 'act', who: 'lifeiyu', anim: 'swallow', dir: 1, dur: 1.1, label: '干咽下去' },
        { t: 'say', li: [11], label: '药力上来，长刀已架上脖子' },
        { t: 'actor', who: 'lifeiyu', rot: 0, x: -84, y: -20, dir: 1, label: '厉飞雨站起来' },
        { t: 'prop', who: 'lifeiyu', n: 'blade', hand: 1, s: 1.8, label: '抽出长刀' },
        { t: 'act', who: 'lifeiyu', anim: 'threaten', dir: 1, dur: 1.0, label: '刀架在韩立颈侧' },
        { t: 'say', li: [12], label: '给我一个不杀你的理由' },
        { t: 'say', li: [13], label: '救你一命算不算' },
        { t: 'say', li: [14], label: '你发个毒誓' },
        { t: 'say', li: [15], label: '刀收回鞘，颈上一道血痕' },
        { t: 'prop', who: 'lifeiyu', n: null, label: '刀收回鞘' },
        { t: 'act', who: 'hanli', anim: 'wipe', dir: 1, dur: 0.9, label: '摸了一把脖子' },
        { t: 'act', who: 'lifeiyu', anim: 'fist', dir: -1, dur: 1.0, label: '抱拳立誓' },
        { t: 'say', li: [16], label: '我厉飞雨欠你一个人情' },
        { t: 'say', li: [17], label: '明天午时，谷口等我' },
        { t: 'cam', dx: 0, dy: 0, dur: 0.8, label: '镜头拉回' },
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '收场' }
      ]
    },
    mkuang: {
      canon: '支线·后山废弃矿洞（地图设定，非原著主线：山塌半边、铁矿石外露、石甲兽把矿道当成窝；与地图 desc / clearDesc 同源）',
      title: '七玄门 · 后山废弃矿洞',
      opaque: '#17130e',
      tone: 'indoor',
      battleScenery: true,
      zones: MK_ZONES,
      actors: [
        { id: 'hanli',  x: -60, y: 20,  dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'shigui', x: 150, y: -10, dir: -1, spr: 'shigui', scale: 2.80, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'mist', speed: 0.90, label: '矿洞浮尘' },
        { t: 'say', li: [0], label: '山塌了半边' },
        { t: 'walk', who: 'hanli', to: [-10, 20], speed: 60, dur: 1.4, label: '走到矿口' },
        { t: 'say', li: [1], label: '矿道深处的爪子声' },
        { t: 'actor', who: 'shigui', show: true, x: 150, y: -10, dir: -1, label: '石甲兽堵在矿口' },
        { t: 'act', who: 'shigui', anim: 'threaten', dir: -1, dur: 1.0, label: '石甲兽低吼' },
        { t: 'say', li: [2], label: '铁矿石够打两件好器' },
        { t: 'actor', who: 'shigui', show: false, label: '石甲兽退进矿道' },
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '进矿洞' }
      ]
    },
    mkuang_out: {
      canon: '支线·后山废弃矿洞收尾（矿道已清，碎石堆里的铁够打两件好器；与 clearDesc 同源）',
      title: '七玄门 · 后山废弃矿洞',
      opaque: '#17130e',
      tone: 'indoor',
      zones: MK_ZONES,
      actors: [
        { id: 'hanli', x: -40, y: 20, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '矿洞尘埃落定' },
        { t: 'say', li: [0], label: '矿道通了' },
        { t: 'act', who: 'hanli', anim: 'wipe', dir: 1, dur: 0.9, label: '拍掉身上的矿灰' },
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '收场' }
      ]
    },
    shiku_out: {
      canon: '第三卷·魔道入侵（第263章「去加强一个储量较大的灵石矿的警备」、第267章地下隧道地动、'
        + '第268章塌方后爬进「四通八达的钟乳洞」托月光石照明；血玉蜘蛛虫卵见第268章白蜘蛛一段）。'
        + '矿监的箱子、大挪移令为游戏增补，卵与原著相合。',
      title: '越国边境 · 灵矿脉',
      opaque: '#101011',
      tone: 'cave',
      zones: SH_ZONES,
      actors: [
        { id: 'hanli', x: -40, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '矿洞 · 尘埃落定' },
        { t: 'weather', kind: 'clear', speed: 1, label: '喊杀声退到洞外' },
        { t: 'say', li: [0], label: '阵旗倒了，原矿堆了半座山' },
        { t: 'act', who: 'hanli', anim: 'wipe', dir: 1, dur: 0.9, label: '拍掉剑上的矿灰' },
        { t: 'say', li: [1], label: '正道只管杀人，没人管矿' },
        { t: 'walk', who: 'hanli', to: [-60, 110], speed: 58, dur: 1.4, label: '走到矿监的箱子前' },
        { t: 'act', who: 'hanli', anim: 'kneel', dir: 1, dur: 0.9, label: '蹲下去掀开箱盖' },
        { t: 'prop', x: -115, y: 96, n: 'box', s: 2.4, label: '箱盖开着，里头两样东西' },
        { t: 'say', li: [2], label: '一枚令牌，一只封着血丝的卵' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.8, label: '先拿起令牌' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 1.8, label: '手里是一枚大挪移令' },
        { t: 'act', who: 'hanli', anim: 'read', dir: 1, dur: 1.0, label: '凑到月光石下看清铭文' },
        { t: 'say', li: [3], label: '大挪移令，古传送阵上用得着' },
        { t: 'prop', who: 'hanli', n: null, label: '令牌收进储物袋' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '把那只卵也收好' },
        { t: 'say', li: [4], label: '今日还不知有什么用。收着' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    heisha_out: {
      canon: '第三卷·京城黑煞教（第324~327章：教主实为越皇，筑基后期；血光罩住皇城竹林，青白光幕托阵）。'
        + '原著决战在皇城小竹林上空，本图按「皇宫地宫」地图设定收束；龙袍泡血、刘靖战死、钟卫娘拾符宝补击、'
        + '虚天残图为游戏把后期道具归并到本关。',
      title: '越国京城 · 皇宫地宫',
      opaque: '#170d0e',
      tone: 'night',
      zones: HE_ZONES,
      actors: [
        { id: 'hanli',  x: -80, y: 110, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'zhong',  x: 130, y: 110, dir: -1, spr: 'nvxiu',  scale: 2.20, show: false },
        { id: 'liujing', x: 85, y: 150, dir: 1,  spr: 'liujing', scale: 2.15, show: true, rot: -1.50 },
        { id: 'yuehuang', x: -10, y: 150, dir: -1, spr: 'yuehuang', scale: 2.55, show: true, rot: 1.50 }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '地宫 · 血光未散' },
        { t: 'weather', kind: 'clear', speed: 1, label: '阵旗倒了一地' },
        { t: 'say', li: [0], label: '地宫塌了半边，越皇尸身压在阵眼上' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立看着阵眼' },
        { t: 'say', li: [1], label: '颠倒五行阵，绕着洞府' },
        { t: 'actor', who: 'zhong', show: true, x: 130, y: 110, dir: -1, label: '钟卫娘从断墙后出来' },
        { t: 'walk', who: 'zhong', to: [70, 110], speed: 54, dur: 1.2, label: '走到刘靖尸身旁' },
        { t: 'act', who: 'zhong', anim: 'kneel', dir: -1, dur: 0.9, label: '蹲下去拾符宝' },
        { t: 'say', li: [2], label: '刘靖被从背后穿了心' },
        { t: 'prop', who: 'zhong', n: 'talisman', hand: 1, s: 1.7, label: '钟卫娘拾起刘靖遗下的符宝' },
        { t: 'say', li: [3], label: '钟卫娘补上最后一击' },
        { t: 'act', who: 'zhong', anim: 'slash', dir: -1, dur: 1.0, label: '符宝朝教主一斩' },
        { t: 'say', li: [4], label: '刘靖。你这人一辈子不肯退' },
        { t: 'prop', who: 'zhong', n: null, label: '符宝碎在血水里' },
        { t: 'walk', who: 'hanli', to: [-20, 110], speed: 56, dur: 1.2, label: '走到越皇尸身旁' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.9, label: '翻出越皇的储物袋' },
        { t: 'say', li: [5], label: '《玄阴经》残本，还有一角残图' },
        { t: 'prop', x: 10, y: 96, n: 'map', s: 2.0, label: '一角酥了的残图摊在手里' },
        { t: 'act', who: 'hanli', anim: 'read', dir: 1, dur: 1.0, label: '凑到烛火下辨认阵纹' },
        { t: 'say', li: [6], label: '虚天残图，和古传送阵是一路' },
        { t: 'prop', who: 'hanli', n: 'map', hand: 1, s: 1.6, label: '残图收进储物袋' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    fujia_out: {
      canon: '第五卷·第655~656章：付家内堡「空空如也，除了地面上残留下的一滩滩血迹」；'
        + '只灭嫡系，外堡凡人与外系弟子安然无恙；韩立把付家老祖首级装盒交差，了却辛如音旧诺。'
        + '「烧了三天」为游戏补写。',
      title: '元武国 · 付家内堡',
      opaque: '#1a1614',
      tone: 'dusk',
      zones: FJ_ZONES,
      actors: [
        { id: 'hanli',  x: -140, y: 110, dir: 1, spr: 'hanli',  scale: 2.30, show: true },
        { id: 'fujia',  x: 60,  y: 150, dir: -1, spr: 'fujia',  scale: 2.50, show: true, rot: 1.50 },
        { id: 'clan',   x: 150, y: 140, dir: 1,  spr: 'neimen', scale: 2.10, show: true, rot: -1.50 }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '内堡 · 余烟未散' },
        { t: 'weather', kind: 'clear', speed: 1, label: '烧了三日的余烟' },
        { t: 'say', li: [0], label: '嫡系尸身摆在院里，一个没少' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立扫过院子' },
        { t: 'say', li: [1], label: '辛如音，你托我的事办到了' },
        { t: 'walk', who: 'hanli', to: [-90, 110], speed: 56, dur: 1.2, label: '走到石桌前' },
        { t: 'act', who: 'hanli', anim: 'kneel', dir: 1, dur: 0.9, label: '把首级装进木盒' },
        { t: 'prop', x: -60, y: 96, n: 'box', s: 2.3, label: '石桌上摆着檀木盒' },
        { t: 'say', li: [2], label: '外堡的凡人和外系弟子安然无恙' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.8, label: '盒盖扣死' },
        { t: 'say', li: [3], label: '当年修那座古阵，你把命填进去了' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.1, label: '朝旧居方向一揖' },
        { t: 'say', li: [4], label: '今日还了' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    liulian_out: {
      canon: '第四卷·第378~380章：六连殿雇散修出海捕六级妖兽婴鲤兽；六名筑基后期修士各执两丈蓝旗，'
        + '脚踩法器漂在海面围成六遁水波大阵；白雾贴水、婴儿啼哭。古长老与混元钵为游戏增补的收束。',
      title: '乱星海 · 外海甲板',
      opaque: '#101d26',
      tone: 'night',
      zones: LL_ZONES,
      actors: [
        { id: 'hanli', x: -80, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'gu',    x: 120, y: 150, dir: -1, spr: 'mo', scale: 2.50, show: true, rot: 1.50 }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '外海 · 浪未平' },
        { t: 'weather', kind: 'clear', speed: 1, label: '白雾贴着海面' },
        { t: 'say', li: [0], label: '古长老倒在浪里，混元钵浮上来' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立立在甲板边' },
        { t: 'walk', who: 'hanli', to: [30, 110], speed: 58, dur: 1.5, label: '走到古长老尸身旁' },
        { t: 'prop', x: 50, y: 108, n: 'bowl', s: 2.0, label: '混元钵滚在甲板上' },
        { t: 'say', li: [1], label: '结丹初期。今日死的是我' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.8, label: '拾起混元钵' },
        { t: 'prop', who: 'hanli', n: 'bowl', hand: 1, s: 1.5, label: '混元钵入手' },
        { t: 'say', li: [2], label: '降尘丹、混元钵，还有几页手记' },
        { t: 'act', who: 'hanli', anim: 'read', dir: 1, dur: 1.0, label: '翻看袖里手记' },
        { t: 'say', li: [3], label: '这趟出海，本是为了一枚妖丹' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.8, label: '把钵收进储物袋' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    ningcui_out: {
      canon: '第四卷·第393/395章：天星城星空殿传送阵通往妖兽岛；红瑚岛为不规则环形珊瑚礁，暗红沙粒铺地；'
        + '环心孤礁移栽单茎十三叶霓裳草，滴绿液催百年展叶散味，三座大阵堵路，等妖兽自投。'
        + '妖丹数量与「五年」为游戏补写。',
      title: '乱星海 · 凝翠岛外海',
      opaque: '#12201f',
      tone: 'dusk',
      zones: NC_ZONES,
      actors: [
        { id: 'hanli', x: -140, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'beast', x: 170, y: 150, dir: -1, spr: 'haishou', scale: 2.80, show: true, rot: 1.50 }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '红瑚岛 · 潮声' },
        { t: 'weather', kind: 'clear', speed: 1, label: '海面空得发慌' },
        { t: 'say', li: [0], label: '妖丹堆在石台上，够炼三十炉' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立看着石台' },
        { t: 'walk', who: 'hanli', to: [-40, 110], speed: 58, dur: 1.3, label: '走到石台前' },
        { t: 'prop', x: -70, y: 72, n: 'jade', s: 1.6, label: '石台上堆着妖丹' },
        { t: 'say', li: [1], label: '杀妖取丹，五年' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.8, label: '拈起一枚妖丹' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 1.6, label: '妖丹在掌心发亮' },
        { t: 'say', li: [2], label: '可妖丹只是料' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '望向霓裳草' },
        { t: 'say', li: [3], label: '降尘丹洗髓，颠倒五行阵护法' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.8, label: '该走了' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    jiedan: {
      canon: '第四卷·第376章「必须服用雪灵水与天火液，否则结丹率远低于百分之一」；第386章海猿岛坐四年一无所成；'
        + '第363章颠倒五行阵五色光幕。闭府六十年与结丹成败交给破境判定，本场只演「石门落下之前」。',
      title: '天星城 · 租来的洞府',
      opaque: '#0f1110',
      tone: 'cave',
      zones: JD_ZONES,
      actors: [
        { id: 'hanli', x: -20, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '石室 · 阵纹初亮' },
        { t: 'weather', kind: 'clear', speed: 1, label: '石室里没有昼夜' },
        { t: 'say', li: [0], label: '天星城，租来的一间洞府' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立环视石室' },
        { t: 'walk', who: 'hanli', to: [-60, 110], speed: 58, dur: 1.2, label: '走到石桌前' },
        { t: 'prop', x: -115, y: 62, n: 'bottle', s: 1.7, label: '雪灵水，透明如水' },
        { t: 'prop', x: -55,  y: 70, n: 'bottle', s: 1.7, label: '天火液，装在另一只瓶里' },
        { t: 'say', li: [1], label: '雪灵水与天火液，各一份' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.8, label: '把两只瓶子摆正' },
        { t: 'say', li: [2], label: '这回换条路走' },
        { t: 'act', who: 'hanli', anim: 'sit', dir: 1, dur: 1.0, label: '在石桌前盘膝坐下' },
        { t: 'say', li: [3], label: '石门落下，阵纹一亮即暗' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.2, label: '闭目' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '石门落下' }
      ]
    },
    miaoyin: {
      canon: '第四卷结丹后：妙音门内海水寨，紫灵请韩立讨被极阴岛吞掉的货；极阴老祖亲至，去的人只回来四个。'
        + '紫灵以一截天雷竹聘他做名义长老。天雷竹为三大神木之一，青竹蜂云剑的材料。台词全读 MAP_STORIES.miaoyin。',
      title: '乱星海 · 妙音门内海水寨',
      opaque: '#12202a',
      tone: 'dusk',
      zones: MY_ZONES,
      actors: [
        { id: 'hanli',  x: -150, y: 110, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'ziling', x: -10,  y: 110, dir: -1, spr: 'ziling', scale: 2.25, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '水寨 · 暮色' },
        { t: 'weather', kind: 'clear', speed: 1, label: '内海无风' },
        { t: 'say', li: [0], label: '紫灵把货单推过来' },
        { t: 'act', who: 'ziling', anim: 'point', dir: 1, dur: 0.9, label: '紫灵一根手指按在货单上' },
        { t: 'prop', x: -80, y: 72, n: 'order', s: 1.8, label: '三十七件，被人吞了' },
        { t: 'say', li: [1], label: '出手的是极阴岛的人' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立听着' },
        { t: 'say', li: [2], label: '结丹之后头一桩差事' },
        { t: 'act', who: 'ziling', anim: 'refuse', dir: -1, dur: 0.8, label: '紫灵别过脸' },
        { t: 'say', li: [3], label: '货没讨回来，只回来四个' },
        { t: 'act', who: 'ziling', anim: 'point', dir: 1, dur: 0.9, label: '指过去' },
        { t: 'say', li: [4], label: '这一截天雷竹，压箱底的东西' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立看向竹子' },
        { t: 'say', li: [5], label: '三大神木之一' },
        { t: 'act', who: 'ziling', anim: 'beckon', dir: 1, dur: 0.9, label: '紫灵抬手' },
        { t: 'say', li: [6], label: '缺个名义长老' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.8, label: '韩立掂量' },
        { t: 'say', li: [7], label: '她要的是我这个人能替她挡什么' },
        { t: 'say', li: [8], label: '竹子我收。门里的事，我不管' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.0, label: '一礼，算应下' },
        { t: 'fade', from: 0, to: 1, dur: 0.6, label: '收场' }
      ]
    },
    qingzhu: {
      canon: '第四卷结丹后：紫灵以妙音门名义长老之位留韩立于天星城，外街开青竹小轩，前铺卖符箓法器、后院设丹房。'
        + '那截天雷竹以绿液浇养二十余年，养成万年金雷竹，锯七十二截炼成青竹蜂云剑（147 岁）。'
        + '台词全读 MAP_STORIES.qingzhu。',
      title: '天星城 · 青竹小轩',
      opaque: '#141a14',
      tone: 'dusk',
      zones: QZ_ZONES,
      actors: [
        { id: 'hanli',  x: -130, y: 110, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'ziling', x: 20,   y: 110, dir: -1, spr: 'ziling', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '天星城外街 · 铺面挂灯' },
        { t: 'weather', kind: 'clear', speed: 1, label: '街上人来人往' },
        { t: 'say', li: [0], label: '木牌挂上：青竹小轩' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立看了看那块牌子' },
        { t: 'say', li: [1], label: '名义长老的差事，就是把这间铺子开下去' },
        { t: 'actor', who: 'ziling', show: true, x: 20, y: 110, dir: -1, label: '紫灵从街口进来' },
        { t: 'say', li: [2], label: '铺子归你，货归我' },
        { t: 'act', who: 'ziling', anim: 'point', dir: -1, dur: 0.9, label: '紫灵指了指柜台' },
        { t: 'prop', x: -180, y: 62, n: 'order', s: 1.7, label: '柜台上压着一叠货单' },
        { t: 'say', li: [3], label: '三根天雷竹，有一根过了万年' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立望向后院' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '二十年过去' },
        { t: 'actor', who: 'ziling', show: false, label: '紫灵已不在铺里' },
        { t: 'actor', who: 'hanli', x: 60, y: 110, dir: 1, label: '韩立站在后院门口' },
        { t: 'cam', dx: 150, dy: 0, dur: 1.0, label: '镜头移向后院' },
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '丹房灯还亮着' },
        { t: 'say', li: [4], label: '铺子开了二十余年' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '看着街上的人' },
        { t: 'say', li: [5], label: '入世也是修行' },
        { t: 'walk', who: 'hanli', to: [150, 110], speed: 54, dur: 1.4, label: '走到后院竹前' },
        { t: 'prop', x: 150, y: 66, n: 'bottle', s: 1.7, label: '手里那瓶绿液' },
        { t: 'say', li: [6], label: '天雷竹成了金雷竹' },
        { t: 'act', who: 'hanli', anim: 'pour', dir: 1, dur: 1.0, label: '最后一滴绿液浇下去' },
        { t: 'say', li: [7], label: '青竹蜂云剑，七十二口' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立握了握拳' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场' }
      ]
    },
    wuzhong: {
      canon: '第四卷虚天殿后：星宫悬赏内海，韩立贿赂执事远遁外星海，在雾中岛凿石室闭关数十年；'
        + '玄阴经练至第三层，以补天丹改灵根，噬金虫中出了三色；195 岁破结丹中期。'
        + '岛外龟妖渡化形雷劫为一夜亲见。台词全读 MAP_STORIES.wuzhong。',
      title: '外星海 · 雾中岛',
      opaque: '#141d21',
      tone: 'dusk',
      zones: WZ_ZONES,
      actors: [
        { id: 'hanli', x: -120, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '雾中岛 · 潮声闷在雾里' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '雾贴在海面上' },
        { t: 'say', li: [0], label: '悬赏贴遍内海，连夜出海' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立望着岛外' },
        { t: 'say', li: [1], label: '雾里一座岛，连妖兽都不爱来' },
        { t: 'walk', who: 'hanli', to: [-90, 110], speed: 52, dur: 1.2, label: '转身进石室' },
        { t: 'say', li: [2], label: '三间石室，三样东西' },
        { t: 'prop', x: -115, y: 60, n: 'jade', s: 1.5, label: '玄阴经玉简' },
        { t: 'prop', x: -55,  y: 64, n: 'box',  s: 1.5, label: '檀木盒里的补天丹' },
        { t: 'prop', x: 5,    y: 60, n: 'bowl', s: 1.4, label: '噬金虫的虫碗' },
        { t: 'say', li: [3], label: '补天丹提灵根' },
        { t: 'act', who: 'hanli', anim: 'read', dir: 1, dur: 1.2, label: '展开玄阴经' },
        { t: 'say', li: [4], label: '几十年，虫子出了三色' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立合上玉简' },
        { t: 'say', li: [5], label: '结丹中期，一层层堆上来的' },
        { t: 'walk', who: 'hanli', to: [150, 110], speed: 58, dur: 1.3, label: '走到洞口看海' },
        { t: 'cam', dx: 120, dy: -10, dur: 1.0, label: '镜头移向岛外' },
        { t: 'weather', kind: 'rain', speed: 1.4, label: '雷雨压下来了' },
        { t: 'zone', name: '雾中妖影', show: true, label: '雾里立起一只龟妖' },
        { t: 'say', li: [6], label: '龟妖渡化形雷劫' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立躲在礁石后看' },
        { t: 'say', li: [7], label: '妖兽的路和人不一样，尽头一样' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场' }
      ]
    },
    yuanyao: {
      canon: '第四卷：元瑶为死去三十年的师姐妍丽施还魂术，请韩立护法三日；法术惊动方圆千里，'
        + '散修与结丹修士先后寻来，最后到的是六道极圣传人温天仁；斗法撞碎半边礁盘，海上起了一线鬼雾。'
        + '台词全读 MAP_STORIES.yuanyao。',
      title: '乱星海 · 无名荒岛',
      opaque: '#131a1e',
      tone: 'night',
      zones: YY_ZONES,
      actors: [
        { id: 'hanli',      x: -150, y: 110, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'yuanyao',    x: -20,  y: 110, dir: -1, spr: 'yuanyao', scale: 2.30, show: true },
        { id: 'wentianren', x: 170,  y: 110, dir: -1, spr: 'mo2',  scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '荒岛 · 四十九盏阴灯' },
        { t: 'weather', kind: 'clear', speed: 1, label: '海上没有风' },
        { t: 'say', li: [0], label: '礁石上布了七七四十九盏灯' },
        { t: 'act', who: 'yuanyao', anim: 'seal', dir: -1, dur: 1.2, label: '元瑶掐诀引灯' },
        { t: 'prop', x: -120, y: 62, n: 'bowl',  s: 1.4, label: '石案上的引魂碗' },
        { t: 'prop', x: -70,  y: 60, n: 'talisman', s: 1.4, label: '压阵的符纸' },
        { t: 'say', li: [1], label: '师姐死了三十年' },
        { t: 'say', li: [2], label: '逆天改命，千里都看得见' },
        { t: 'act', who: 'yuanyao', anim: 'point', dir: -1, dur: 0.9, label: '元瑶指向阵心' },
        { t: 'say', li: [3], label: '护法三日' },
        { t: 'say', li: [4], label: '三日我守' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 1.0, label: '韩立抱拳应下' },
        { t: 'fade', from: 0, to: 1, dur: 0.6, label: '第一夜过去' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '第二夜' },
        { t: 'say', li: [5], label: '海上来了人' },
        { t: 'actor', who: 'wentianren', show: true, x: 170, y: 110, dir: -1, label: '温天仁踏上海礁' },
        { t: 'say', li: [6], label: '韩立。乱星海找你的人不少' },
        { t: 'say', li: [7], label: '六道极圣的传人' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 1.0, label: '韩立横剑当胸' },
        { t: 'act', who: 'wentianren', anim: 'slash', dir: -1, dur: 1.0, label: '温天仁先动手' },
        { t: 'say', li: [8], label: '斗法撞碎半边礁盘' },
        { t: 'zone', name: '海上鬼雾', show: true, label: '海上起了一线黑影' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    yinming_out: {
      canon: '第五卷阴冥之地：百年一遇的绝灵之气抽干法力，韩立与紫灵、元瑶自鬼雾中跌出；'
        + '六道传人伏诛，尸身尚热；元瑶以鸣魂珠相谢，并把啼魂兽交他收养。'
        + '台词全读 MAP_STORIES.yinming_out。',
      title: '阴冥之地 · 鬼雾深处',
      opaque: '#0d1010',
      tone: 'night',
      zones: YM_ZONES,
      actors: [
        { id: 'hanli',   x: -120, y: 110, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'ziling',  x: 10,   y: 110, dir: 1,  spr: 'ziling',  scale: 2.30, show: false },
        { id: 'yuanyao', x: 110,  y: 110, dir: -1, spr: 'yuanyao', scale: 2.30, show: false },
        { id: 'liudao',  x: 200,  y: 150, dir: -1, spr: 'liudao',  scale: 2.20, rot: 1.50, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '鬼雾散了一线' },
        { t: 'weather', kind: 'mist', speed: 0.82, label: '雾里没有灵气' },
        { t: 'say', li: [0], label: '喘过气来，先摸丹田' },
        { t: 'act', who: 'hanli', anim: 'kneel', dir: 1, dur: 1.0, label: '韩立撑膝跪起' },
        { t: 'say', li: [1], label: '法力被抽干，一丝不剩' },
        { t: 'actor', who: 'ziling', show: true, x: 10, y: 110, dir: 1, label: '紫灵从雾里跌出来' },
        { t: 'act', who: 'ziling', anim: 'fall', dir: 1, dur: 1.0, label: '紫灵跌坐在乱石间' },
        { t: 'actor', who: 'yuanyao', show: true, x: 110, y: 110, dir: -1, label: '元瑶跟着跌出来' },
        { t: 'act', who: 'yuanyao', anim: 'fall', dir: -1, dur: 1.0, label: '元瑶扶住石堆' },
        { t: 'say', li: [2], label: '三个人谁也没说话' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立看向那具尸身' },
        { t: 'say', li: [3], label: '六道传人的尸身还热着' },
        { t: 'say', li: [4], label: '元瑶把小兽与珠子塞过来' },
        { t: 'act', who: 'yuanyao', anim: 'give', dir: -1, dur: 1.0, label: '元瑶递出鸣魂珠' },
        { t: 'prop', who: 'yuanyao', n: 'jade', hand: 1, s: 1.2, label: '鸣魂珠' },
        { t: 'act', who: 'yuanyao', anim: 'refuse', dir: 1, dur: 0.8, label: '元瑶别过脸' },
        { t: 'actor', who: 'yuanyao', show: false, label: '元瑶转身没再看' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 1.2, label: '珠子到了韩立手里' },
        { t: 'say', li: [5], label: '啼魂兽，先养着' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立把珠子收进袖里' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    bianhai: {
      canon: '第五卷：百年一遇的风暴把韩立与紫灵、元瑶送出阴冥之地的鬼雾，落在无边海上；'
        + '此海横亘天南与乱星海之间，水色发黑、灵气稀薄；韩立法力虽散、修为未落，'
        + '决意西行回天南，把越国旧事收个尾。台词全读 MAP_STORIES.bianhai。',
      title: '天南外海 · 无边海',
      opaque: '#0b1014',
      tone: 'night',
      zones: BH_ZONES,
      actors: [
        { id: 'hanli',   x: -90,  y: 110, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'yuanyao', x: 80,   y: 110, dir: -1, spr: 'yuanyao', scale: 2.30, show: true },
        { id: 'ziling',  x: -165, y: 116, dir: 1,  spr: 'ziling',  scale: 2.20, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '无边海 · 黑水' },
        { t: 'weather', kind: 'mist', speed: 1.15, label: '风暴刚过，海上还在翻' },
        { t: 'say', li: [0], label: '风暴把三人送出了鬼雾' },
        { t: 'act', who: 'hanli', anim: 'kneel', dir: 1, dur: 1.0, label: '韩立在水面撑起身' },
        { t: 'act', who: 'yuanyao', anim: 'fall', dir: -1, dur: 0.9, label: '元瑶扶住漂礁站稳' },
        { t: 'say', li: [1], label: '这水一直流到天南' },
        { t: 'act', who: 'yuanyao', anim: 'point', dir: -1, dur: 0.9, label: '元瑶指向西边' },
        { t: 'say', li: [2], label: '绕了一大圈，又要回去了' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立望向海天尽头' },
        { t: 'say', li: [3], label: '他站在水面上，任海风把衣裳吹贴' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立攥了攥拳' },
        { t: 'say', li: [4], label: '修为没掉，法力散了' },
        { t: 'say', li: [5], label: '越国那些年的事，该收个尾了' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    luoyun: {
      canon: '第五卷：韩立压着修为、以炼气期弟子身份入云梦山落云宗，图的只是东峰灵脉；'
        + '肩上贴问心符过苗师兄十问，被掌门魏一鸣与一个络腮胡大汉一同分去天泉峰做外事弟子；'
        + '五师姐慕沛灵冷着脸，把看管药园的差事交给他。台词全读 MAP_STORIES.luoyun。',
      title: '天南 · 云梦山 落云宗',
      opaque: '#10161a',
      tone: 'day',
      zones: LY_ZONES,
      actors: [
        { id: 'hanli',     x: -120, y: 110, dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        { id: 'luosaihu',  x: -190, y: 112, dir: 1,  spr: 'luosaihu',  scale: 2.20, show: false },
        { id: 'mupeiling', x: 90,   y: 110, dir: -1, spr: 'nangongwan', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '云梦山 · 落云宗东峰' },
        { t: 'weather', kind: 'mist', speed: 0.90, label: '山间云气未散' },
        { t: 'say', li: [0], label: '三家共占此山' },
        { t: 'say', li: [1], label: '压着修为，以炼气弟子报名' },
        { t: 'prop', x: -86, y: 66, n: 'order', s: 1.2, flat: true, label: '名册案上的册子' },
        { t: 'prop', who: 'hanli', n: 'talisman', hand: -1, s: 1.1, label: '肩上贴了问心符' },
        { t: 'say', li: [2], label: '苗师兄十问，三句虚言便打回' },
        { t: 'say', li: [3], label: '问心符也问不出真话' },
        { t: 'say', li: [4], label: '掌门分派，与络腮胡大汉同去天泉峰' },
        { t: 'actor', who: 'luosaihu', show: true, x: -190, y: 112, dir: 1, label: '络腮胡大汉站到一旁' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.9, label: '韩立躬身应下' },
        { t: 'say', li: [5], label: '五师姐慕沛灵，冷着脸' },
        { t: 'actor', who: 'mupeiling', show: true, x: 90, y: 110, dir: -1, label: '慕沛灵走过来' },
        { t: 'act', who: 'mupeiling', anim: 'point', dir: -1, dur: 0.9, label: '慕沛灵指向药园方向' },
        { t: 'say', li: [6], label: '看管药园，还是跟我学炼丹' },
        { t: 'say', li: [7], label: '药材寻常，无人来扰，正好修炼' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.9, label: '韩立应下药园的差事' },
        { t: 'say', li: [8], label: '百余丈药园，三间茅屋' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    luoyunyaoyuan: {
      canon: '第五卷：天泉峰半山百余丈药园，三间茅屋，园后一座无名小石山；'
        + '韩立接下看管药园的差事，放出十几口飞剑凿开石腹，辟出石室、虫室、灵兽室，'
        + '布隐匿阵、叠拘灵阵，把此地做了本命洞府。台词全读 MAP_STORIES.luoyunyaoyuan。',
      title: '落云宗 · 天泉峰药园',
      opaque: '#11170f',
      tone: 'day',
      zones: TQ_ZONES,
      actors: [
        { id: 'hanli', x: -80, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '天泉峰 · 药园' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '园中浓雾' },
        { t: 'say', li: [0], label: '园后那座小石山，没有名字' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立望向小石山' },
        { t: 'say', li: [1], label: '药园差事接了，要结婴总得有个去处' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.2, label: '韩立掐诀放出飞剑' },
        { t: 'prop', x: 70,  y: 10,  n: 'sword', s: 1.2, label: '飞剑绕石一转' },
        { t: 'prop', x: 125, y: -30, n: 'sword', s: 1.1, label: '第二口飞剑' },
        { t: 'prop', x: 168, y: 20,  n: 'sword', s: 1.0, label: '第三口飞剑' },
        { t: 'say', li: [2], label: '剑光绕石，石屑如雪' },
        { t: 'zone', name: '洞府石门', show: true, label: '一座洞府自石腹里开出来' },
        { t: 'say', li: [3], label: '石室几间，布隐匿阵、拘灵阵' },
        { t: 'zone', name: '隐匿阵', show: true, label: '石山外浮起阵纹' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.9, label: '韩立收剑' },
        { t: 'say', li: [4], label: '浓雾重新合上，从外头看再寻常不过' },
        { t: 'say', li: [5], label: '往后这里，就是我的洞府了' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    luoyun2: {
      canon: '原著第六卷·天南篇（落云宗立威）：鸾鸣门双修夫妇与至阳上人两名元婴后期联手压落云宗，'
        + '韩立自星宫归来，只站了一场，把落云宗的天南第一门之名立住。台词全读 MAP_STORIES.luoyun2。',
      title: '天南 · 落云宗山门',
      opaque: '#151b18',
      tone: 'day',
      zones: L2_ZONES,
      actors: [
        { id: 'hanli',    x: -120, y: 110, dir: 1,  spr: 'hanli',    scale: 2.30, show: true },
        { id: 'zhiyang',  x: 30,   y: 110, dir: -1, spr: 'zhiyang',  scale: 2.35, show: true },
        { id: 'luanming', x: 150,  y: 110, dir: -1, spr: 'luanming', scale: 2.35, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '落云宗山门 · 云台' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '云梦山的云压得很低' },
        { t: 'say', li: [0], label: '两个元婴后期站在云台上' },
        { t: 'act', who: 'zhiyang', anim: 'point', dir: -1, dur: 1.0, label: '至阳上人抬手点向山门' },
        { t: 'say', li: [1], label: '「也该让让了」' },
        { t: 'act', who: 'luanming', anim: 'guard', dir: -1, dur: 0.9, label: '双修夫妇一攻一守' },
        { t: 'say', li: [2], label: '一个守，一个攻' },
        { t: 'cam', dx: 34, dy: 0, dur: 1.0, label: '镜头压向云台' },
        { t: 'walk', who: 'hanli', to: [-30, 110], speed: 44, dur: 1.4, label: '韩立往前站了一步' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立抬眼' },
        { t: 'say', li: [3], label: '「他们两个加起来，不如我一个」' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立握了一下拳' },
        { t: 'weather', kind: 'clear', speed: 1, label: '云台上的风停了' },
        { t: 'say', li: [4], label: '风停了' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    luoyun2_out: {
      canon: '原著第六卷·天南篇（立威之后）：一人退走、一人拱手；韩立回身，南宫婉自冰壁中醒来，'
        + '此时距其被封已近百年。台词全读 MAP_STORIES.luoyun2_out。',
      title: '天南 · 落云宗山门',
      opaque: '#151b18',
      tone: 'day',
      zones: L2_ZONES.concat([
        { kind: 'icestatue', x: -190, y: -80, w: 120, h: 190, a: 0.9, name: '南宫婉·冰壁' }
      ]),
      actors: [
        { id: 'hanli',      x: -40,  y: 110, dir: 1,  spr: 'hanli',      scale: 2.30, show: true },
        { id: 'zhiyang',    x: 90,   y: 110, dir: -1, spr: 'zhiyang',    scale: 2.35, show: true },
        { id: 'luanming',   x: 160,  y: 110, dir: -1, spr: 'luanming',   scale: 2.35, show: true },
        { id: 'nangongwan', x: -130, y: 110, dir: 1,  spr: 'nangongwan', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '云台上的风还没起' },
        { t: 'weather', kind: 'clear', speed: 1, label: '一场打完，云散了' },
        { t: 'walk', who: 'luanming', to: [330, 110], speed: 105, dur: 1.6, label: '鸾鸣门的人先下山' },
        { t: 'actor', who: 'luanming', show: false, label: '那道影子出了山门' },
        { t: 'say', li: [0], label: '一个走了，另一个站着' },
        { t: 'act', who: 'zhiyang', anim: 'fist', dir: -1, dur: 1.0, label: '至阳上人拱手' },
        { t: 'cam', dx: 26, dy: -4, dur: 1.0, label: '镜头移向韩立' },
        { t: 'say', li: [1], label: '天南第一门，落云宗担得起' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.0, label: '韩立看向山门后' },
        { t: 'say', li: [2], label: '该出来了' },
        { t: 'walk', who: 'hanli', to: [-52, 110], speed: 52, dur: 1.5, label: '韩立走到冰壁前' },
        { t: 'say', li: [3], label: '冰里的那个人睁开眼' },
        { t: 'zone', name: '南宫婉·冰壁', show: false, label: '冰壁自内裂开' },
        { t: 'actor', who: 'nangongwan', show: true, x: -130, y: 110, dir: 1, label: '南宫婉从冰里走出来' },
        { t: 'act', who: 'nangongwan', anim: 'gaze', dir: 1, dur: 1.1, label: '她看着韩立' },
        { t: 'say', li: [4], label: '「……你又老了」' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: -1, dur: 0.9, label: '韩立笑了一下' },
        { t: 'say', li: [5], label: '修仙的人，老得很慢' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    tianlan: {
      canon: '原著第六卷·天澜草原（天澜圣兽渡化形雷劫）：雷云自圣山顶上滚下来，一波比一波粗；'
        + '圣兽求韩立替它挡最后三波，前几波自扛，最后两波以银色小盾挡下大半。台词全读 MAP_STORIES.tianlan。',
      title: '天澜草原 · 圣山',
      opaque: '#1a211c',
      tone: 'dusk',
      zones: TL_ZONES,
      actors: [
        { id: 'hanli',    x: -120, y: 110, dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        { id: 'shengshou', x: 150, y: 110, dir: -1, spr: 'beast4big', scale: 4.00, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '天澜圣山' },
        { t: 'weather', kind: 'rain', speed: 1.15, label: '雷雨压着草尖' },
        { t: 'say', li: [0], label: '云层里滚着雷' },
        { t: 'zone', name: '雷云压顶', a: 0.46, label: '黑云压到山顶' },
        { t: 'say', li: [1], label: '「最后三波」' },
        { t: 'act', who: 'shengshou', anim: 'taunt', dir: -1, dur: 1.0, label: '圣兽伏低身子' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立抬眼看了看云' },
        { t: 'say', li: [2], label: '化形雷劫' },
        { t: 'walk', who: 'hanli', to: [30, 110], speed: 48, dur: 1.4, label: '韩立走到圣兽前头' },
        { t: 'say', li: [3], label: '「站到我后面去」' },
        { t: 'zone', name: '雷云压顶', a: 0.62, label: '最后两波压下来' },
        { t: 'prop', x: 80,  y: -300, n: 'thunderball', s: 2.0, label: '第一道银雷' },
        { t: 'prop', x: 145, y: -250, n: 'thunderball', s: 1.7, label: '第二道银雷' },
        { t: 'act', who: 'hanli', anim: 'shield', dir: 1, dur: 1.3, label: '韩立撑起银色小盾' },
        { t: 'say', li: [4], label: '前几波自扛，最后两波挡下大半' },
        { t: 'act', who: 'hanli', anim: 'kneel', dir: 1, dur: 1.0, label: '韩立单膝跪地' },
        { t: 'say', li: [5], label: '骨头又断了两根' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    liudao: {
      canon: '原著第六卷·乱星海（星宫之战）：六道极圣已与天星双圣同归于尽，掌逆星盟的是万天明；'
        + '凌玉灵请韩立把第三次出手用在这一战，城门地砖一块块浮起。台词全读 MAP_STORIES.liudao。',
      title: '乱星海 · 天星城',
      opaque: '#191a22',
      tone: 'dusk',
      zones: LD_ZONES,
      actors: [
        { id: 'hanli',     x: -100, y: 110, dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        { id: 'lingyuling', x: 60,  y: 110, dir: -1, spr: 'lingyuling', scale: 2.30, show: true },
        { id: 'liudao',    x: 170,  y: 110, dir: -1, spr: 'liudao',    scale: 2.40, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '天星城城门' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '战后烟尘还没落' },
        { t: 'say', li: [0], label: '城墙塌了一段，星宫旗倒插在瓦砾里' },
        { t: 'say', li: [1], label: '掌逆星盟的是万天明' },
        { t: 'act', who: 'lingyuling', anim: 'point', dir: -1, dur: 1.0, label: '凌玉灵指向城门' },
        { t: 'say', li: [2], label: '「第三次出手」' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立看着城门' },
        { t: 'say', li: [3], label: '三次出手，一次不剩' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立握了握拳' },
        { t: 'say', li: [4], label: '这一战之后，乱星海该换旗帜' },
        { t: 'cam', dx: 26, dy: -2, dur: 1.0, label: '镜头压向城门' },
        { t: 'zone', name: '浮起的地砖', lit: 0.42, show: true, label: '地砖一块一块浮起来' },
        { t: 'act', who: 'liudao', anim: 'seal', dir: -1, dur: 1.2, label: '万天明掐诀' },
        { t: 'say', li: [5], label: '城门口的地砖浮起' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    liudao_out: {
      canon: '原著第六卷·乱星海（星宫之战收尾）：万天明战死，逆星盟旗落、星宫旗升起；'
        + '天星城巷口屋檐下，紫灵站在那里看着他。台词全读 MAP_STORIES.liudao_out。',
      title: '乱星海 · 天星城',
      opaque: '#191a22',
      tone: 'dusk',
      zones: LD_ZONES,
      actors: [
        { id: 'hanli',   x: 20,  y: 110, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'liudao',  x: -80, y: 130, dir: -1, spr: 'liudao', scale: 2.20, rot: 1.50, show: true },
        { id: 'ziling',  x: 140, y: 110, dir: -1, spr: 'ziling', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '城门前的血还没干' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '烟尘往下沉' },
        { t: 'say', li: [0], label: '万天明战死，星宫旗重新升起' },
        { t: 'zone', name: '倒插的逆星盟旗', show: false, label: '逆星盟的旗子落下来' },
        { t: 'zone', name: '星宫旗', show: true, label: '星宫旗升上城头' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.0, label: '韩立看了一眼地上的尸身' },
        { t: 'say', li: [1], label: '星宫的账清了' },
        { t: 'cam', dx: -34, dy: 0, dur: 1.1, label: '镜头移向巷口' },
        { t: 'actor', who: 'ziling', show: true, x: 140, y: 110, dir: -1, label: '屋檐下站着紫灵' },
        { t: 'act', who: 'ziling', anim: 'gaze', dir: -1, dur: 1.0, label: '紫灵看着他' },
        { t: 'say', li: [2], label: '一个女人站在屋檐下' },
        { t: 'say', li: [3], label: '「这么多年，你还是这个样子」' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立看着她' },
        { t: 'say', li: [4], label: '她老了些，凡人的老法' },
        { t: 'act', who: 'ziling', anim: 'bow', dir: -1, dur: 0.9, label: '紫灵轻轻欠身' },
        { t: 'say', li: [5], label: '妙音门散了，她一个人撑着' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    jiezi: {
      canon: '原著第七卷·人界之巅（化神）：坠魔谷的灵渺园炼成一方芥子空间，'
        + '韩立携魔元丹、极品灵石、五色寒焰入内闭死关二百余年，将整座元磁山炼化入体、元磁神光大成，'
        + '元婴推开石门，一步化神。台词全读 MAP_STORIES.jiezi。',
      title: '坠魔谷 · 芥子空间',
      opaque: '#121a12',
      tone: 'day',
      zones: JZ_ZONES,
      actors: [
        { id: 'hanli', x: -110, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '坠魔谷 · 内谷' },
        { t: 'weather', kind: 'mist', speed: 0.62, label: '芥子里没有风，雾自己浮着' },
        { t: 'say', li: [0], label: '灵渺园被炼成了一方芥子' },
        { t: 'walk', who: 'hanli', to: [-40, 110], speed: 46, dur: 2.0, label: '韩立踏进园心' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.2, label: '韩立掐诀点阵' },
        { t: 'say', li: [1], label: '「三样都齐了」' },
        { t: 'zone', name: '芥子石门', show: true, label: '石门自园头落下来' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.6, label: '韩立盘坐园心' },
        { t: 'say', li: [2], label: '石门落下，这一次闭关是二百多年' },
        { t: 'cam', dx: 22, dy: -4, dur: 1.2, label: '镜头压向园角那座小山' },
        { t: 'say', li: [3], label: '元磁神光要大成，得把整座元磁山炼化' },
        { t: 'zone', name: '缩小的元磁山', show: false, label: '山一寸寸收进他体内' },
        { t: 'zone', name: '岁月', a: 0.34, label: '一百年过去了' },
        { t: 'say', li: [4], label: '山从外头被收进体内' },
        { t: 'zone', name: '岁月', a: 0.16, label: '又一百年，园里还是这个样子' },
        { t: 'zone', name: '园心阵纹', lit: 0.72, label: '阵纹亮了一层' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.6, label: '韩立睁开眼' },
        { t: 'say', li: [5], label: '「外头已是三百年后了」' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    zijian: {
      canon: '原著第七卷·大晋篇（魔陀山）：紫灵被呼老魔扣在魔宫，老魔索两件灵宝才肯放人；'
        + '韩立以寒髓加硬接一击换她自由。紫灵不跟他走，转赴魔界，临走留下一枚玉简。'
        + '台词全读 MAP_STORIES.zijian。',
      title: '大晋 · 魔陀山魔宫',
      opaque: '#161018',
      tone: 'cave',
      zones: ZJ_ZONES,
      actors: [
        { id: 'hanli', x: -120, y: 110, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'ziling', x: 40,  y: 110, dir: -1, spr: 'ziling', scale: 2.30, show: true },
        { id: 'mohu',  x: 210,  y: 110, dir: -1, spr: 'mo2',    scale: 2.55, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '魔陀山 · 魔宫大殿' },
        { t: 'weather', kind: 'mist', speed: 0.70, label: '殿里的魔气贴着地走' },
        { t: 'say', li: [0], label: '紫灵被呼老魔留在身边' },
        { t: 'say', li: [1], label: '衣裳旧了，人还是那个样子' },
        { t: 'act', who: 'ziling', anim: 'gaze', dir: -1, dur: 1.1, label: '紫灵抬眼' },
        { t: 'say', li: [2], label: '「我等的是有人来换」' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立握了握拳' },
        { t: 'prop', who: 'hanli', n: 'bottle', hand: 1, s: 1.1, label: '掌心托出一瓶寒髓' },
        { t: 'say', li: [3], label: '「寒髓加硬接一击，值」' },
        { t: 'act', who: 'mohu', anim: 'point', dir: -1, dur: 1.1, label: '呼老魔抬手收了两件灵宝' },
        { t: 'say', li: [4], label: '「既然来了，我该走了」' },
        { t: 'walk', who: 'ziling', to: [150, 110], speed: 54, dur: 2.2, label: '紫灵转身往外走' },
        { t: 'say', li: [5], label: '「去哪」' },
        { t: 'act', who: 'ziling', anim: 'gaze', dir: -1, dur: 1.0, label: '紫灵回过头' },
        { t: 'say', li: [6], label: '「魔界。有些路，只能自己走」' },
        { t: 'prop', who: 'ziling', n: 'order', hand: 1, s: 0.9, label: '手里一枚玉简' },
        { t: 'act', who: 'ziling', anim: 'give', dir: -1, dur: 1.0, label: '她把玉简放进他掌心' },
        { t: 'say', li: [7], label: '玉简落在手里，人走出殿门' },
        { t: 'walk', who: 'ziling', to: [400, 110], speed: 96, dur: 2.6, label: '那道影子出了殿' },
        { t: 'actor', who: 'ziling', show: false, label: '殿门那头空了' },
        { t: 'say', li: [8], label: '「很多年以后，还会再见」' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    feisheng: {
      canon: '原著第七卷收尾（五龙海·飞升）：银月留下的空间节点在五龙海海面一座古阵上，'
        + '韩立把该留的东西留下、该带走的带走，踏阵而起；人界再没有韩立这个人。'
        + '台词全读 MAP_STORIES.feisheng。',
      title: '五龙海 · 空间节点',
      opaque: '#0b1018',
      tone: 'dusk',
      zones: FS_ZONES,
      actors: [
        { id: 'hanli', x: -190, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '五龙海 · 海面古阵' },
        { t: 'weather', kind: 'mist', speed: 0.66, label: '海上起了一层白雾' },
        { t: 'say', li: [0], label: '海面上一座古阵，阵眼对着天' },
        { t: 'walk', who: 'hanli', to: [-10, 110], speed: 76, dur: 2.8, label: '韩立走到阵眼上' },
        { t: 'say', li: [1], label: '「银月留下的空间节点」' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立抬头看天' },
        { t: 'prop', x: -190, y: 140, n: 'box', s: 1.4, label: '该留的东西留在礁石上' },
        { t: 'say', li: [2], label: '留下的留下，带走的带走' },
        { t: 'say', li: [3], label: '「落云宗、南宫婉、紫灵、银月、大衍神君……」' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.0, label: '韩立朝岸的方向拱手' },
        { t: 'say', li: [4], label: '「都了了」' },
        { t: 'zone', name: '银月留下的古阵', lit: 0.55, label: '阵纹一层层亮起来' },
        { t: 'zone', name: '银月留下的古阵', lit: 1, label: '整座阵全亮' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.3, label: '韩立掐诀催阵' },
        { t: 'say', li: [5], label: '一道白光冲天而起' },
        { t: 'zone', name: '冲天白光', a: 1, label: '白光炸满海面' },
        { t: 'actor', who: 'hanli', show: false, label: '阵上已经没有人' },
        { t: 'weather', kind: 'clear', speed: 1, label: '海面重新静下来' },
        { t: 'say', li: [6], label: '「我叫韩立」' },
        { t: 'say', li: [7], label: '「这一走，就再没回来过」' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    xutian2: {
      canon: '原著第三卷·虚天殿（第431~436章 三百年一开）之后：借小极宫的传送阵落回虚天殿，'
        + '殿外三百年才浮出水面一次，他索性在殿里闭死关；前一百年补根基，中间一百年磨大庚剑阵'
        + '（青竹蜂云剑七十二口，一口一雷），后一百年冲元婴后期；三百六十岁出关。'
        + '台词全读 MAP_STORIES.xutian2。',
      title: '乱星海 · 虚天殿内殿',
      opaque: '#2a2434',
      tone: 'none',
      zones: XT2_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '虚天殿 · 内殿' },
        { t: 'weather', kind: 'mist', speed: 0.52, label: '殿里没有风，只有长明灯' },
        { t: 'say', li: [0], label: '传送阵把他送回虚天殿' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立抬头看殿顶' },
        { t: 'say', li: [1], label: '「三百年。正好」' },
        { t: 'walk', who: 'hanli', to: [-60, 110], speed: 40, dur: 1.8, label: '韩立走到石台前' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.6, label: '韩立盘坐石台' },
        { t: 'zone', name: '三百年', a: 0.26, label: '头一个百年，补根基' },
        { t: 'say', li: [2], label: '前一百年补根基，中间百年磨剑阵' },
        { t: 'zone', name: '青竹蜂云剑', lit: 0.85, label: '七十二口飞剑铺开' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.2, label: '韩立掐诀催剑' },
        { t: 'zone', name: '大庚剑阵', lit: 0.62, label: '剑阵起了一层雷光' },
        { t: 'say', li: [3], label: '「大庚剑阵成了」' },
        { t: 'zone', name: '大庚剑阵', lit: 1, label: '剑阵满亮，一口一雷' },
        { t: 'zone', name: '三百年', a: 0.10, label: '后一个百年，冲后期' },
        { t: 'zone', name: '殿门', lit: 0.34, label: '第三百年，殿门开了一线' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立睁开眼' },
        { t: 'say', li: [4], label: '殿门开了一线，外头是第三百年' },
        { t: 'say', li: [5], label: '「元婴后期。三百六十岁」' },
        { t: 'walk', who: 'hanli', to: [40, 110], speed: 44, dur: 1.6, label: '韩立起身往殿门走' },
        { t: 'cam', dx: 26, dy: 0, dur: 1.0, label: '镜头压向那线门缝' },
        { t: 'say', li: [6], label: '乱星海那边还有笔账' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    xinggong: {
      canon: '原著第七卷·乱星海星宫：天星双圣已陨，凌玉灵继任宫主；她以家父旧约相请——'
        + '道友替她出手一次，便算履过一次，旁的星宫不敢许；韩立清楚星宫要的是刀、不是客，'
        + '仍应下这一句。台词全读 MAP_STORIES.xinggong。',
      title: '乱星海 · 星宫大殿',
      opaque: '#33302a',
      tone: 'none',
      zones: XG_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 110, dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        { id: 'lingyuling', x: 120, y: 110, dir: -1, spr: 'lingyuling', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '星宫大殿' },
        { t: 'weather', kind: 'clear', speed: 1, label: '殿里点着宫灯' },
        { t: 'say', li: [0], label: '主位上坐着新任宫主' },
        { t: 'cam', dx: 0, dy: -6, dur: 1.0, label: '镜头抬向主位' },
        { t: 'act', who: 'lingyuling', anim: 'gaze', dir: -1, dur: 1.0, label: '凌玉灵抬眼' },
        { t: 'say', li: [1], label: '「家父订下的是三次出手」' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立看着她' },
        { t: 'say', li: [2], label: '「我答应的是救你三次」' },
        { t: 'act', who: 'lingyuling', anim: 'lift', dir: -1, dur: 0.9, label: '凌玉灵抬手按住案角' },
        { t: 'say', li: [3], label: '「旁的，本宫不敢许」' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立手指收紧' },
        { t: 'say', li: [4], label: '「星宫要的是刀，不是客」' },
        { t: 'walk', who: 'hanli', to: [20, 110], speed: 46, dur: 2.0, label: '韩立上前两步' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 1.0, label: '韩立抱拳' },
        { t: 'say', li: [5], label: '「成交」' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    kunpeng: {
      canon: '原著第七卷·外星海：天是黑的、云压得很低，云端那道巨大妖影正要穿过界壁；'
        + '游天鲲鹏与罗睺是天生对头，这一次异动旁人插不上手；一根灵羽从云缝里落下来扎进海里，'
        + '韩立拾羽，只想着炼化了能换一条命。台词全读 MAP_STORIES.kunpeng。',
      title: '外星海 · 界壁异动',
      opaque: '#131d28',
      tone: 'none',
      zones: KP_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '外星海 · 夜' },
        { t: 'weather', kind: 'mist', speed: 0.8, label: '海面上起着一层白雾' },
        { t: 'say', li: [0], label: '天黑云低，云端那道妖影要穿界壁' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立抬头看云缝' },
        { t: 'zone', name: '界壁裂光', a: 0.42, label: '云缝里透出一道白光' },
        { t: 'say', li: [1], label: '「游天鲲鹏。罗睺是它天生的死敌」' },
        { t: 'zone', name: '界壁裂光', a: 0.86, label: '白光撑开，界壁在裂' },
        { t: 'cam', dx: 20, dy: -10, dur: 1.1, label: '镜头跟着那道光往上去' },
        { t: 'prop', x: 30, y: 96, n: 'feather', s: 2.6, label: '一根灵羽从云缝落下来' },
        { t: 'zone', name: '落羽溅起的水', a: 0.34, label: '羽尖扎进海里，水溅起三丈' },
        { t: 'say', li: [2], label: '一根灵羽落进海里' },
        { t: 'zone', name: '界壁裂光', a: 0.20, label: '云缝慢慢合上' },
        { t: 'walk', who: 'hanli', to: [20, 110], speed: 42, dur: 2.0, label: '韩立走到羽落处' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 1.0, label: '韩立俯身把灵羽捞起来' },
        { t: 'prop', who: 'hanli', n: 'feather', hand: 1, s: 1.4, label: '灵羽托在掌心' },
        { t: 'say', li: [3], label: '「一根羽毛。鲲鹏的」' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立捏着羽轴看' },
        { t: 'say', li: [4], label: '「炼化了能换一条命」' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    yinyue: {
      canon: '第五卷：云梦山洞府中，韩立从乱星海带回的雪云狐（四瞳灵狐）忽然褪去白毛，'
        + '化作一个拖着狐尾的少妇——正是玉如意里的器灵，以灵魂吞噬夺舍了妖狐之身。'
        + '她记不清前事，只记得是银月狼族一员；韩立为她取名银月。台词全读 MAP_STORIES.yinyue。',
      title: '云梦山洞府 · 银月认主',
      opaque: '#161a22',
      tone: 'dusk',
      zones: YY2_ZONES,
      actors: [
        { id: 'hanli',  x: -110, y: 110, dir: 1,  spr: 'hanli',      scale: 2.30, show: true },
        { id: 'fox',    x: 40,   y: 122, dir: -1, spr: 'yinyuepet',  scale: 1.55, show: true },
        { id: 'yinyue', x: 60,   y: 110, dir: -1, spr: 'nangongwan', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '云梦山洞府 · 石门落下' },
        { t: 'act', who: 'fox', anim: 'writhe', dir: -1, dur: 1.2, label: '雪云狐伏地褪去白毛' },
        { t: 'say', li: [0], label: '雪云狐化作拖着狐尾的少妇' },
        { t: 'actor', who: 'fox', show: false, label: '狐形散去' },
        { t: 'actor', who: 'yinyue', show: true, x: 60, y: 110, dir: -1, label: '少妇现形' },
        { t: 'say', li: [1], label: '我是你玉如意里的那道器灵' },
        { t: 'say', li: [2], label: '玉如意的器灵，夺舍妖狐' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 1.2, label: '韩立握着玉如意' },
        { t: 'say', li: [3], label: '你叫什么名字' },
        { t: 'act', who: 'yinyue', anim: 'gaze', dir: -1, dur: 1.0, label: '银月抬眼' },
        { t: 'say', li: [4], label: '只记得，是银月狼族的一员' },
        { t: 'say', li: [5], label: '她扬了扬脸，名字是自己起的' },
        { t: 'act', who: 'yinyue', anim: 'taunt', dir: -1, dur: 0.9, label: '银月扬了扬脸' },
        { t: 'say', li: [6], label: '那就叫银月' },
        { t: 'say', li: [7], label: '……随你' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    jieying: {
      canon: '第五卷：云梦山洞府闭关。灵脉自脚底上冲，丹田灵气越转越急、缩成一点；'
        + '九曲灵参丹增望、定灵丹安魂、补天丹稳根，三样齐才谈碎丹成婴。'
        + '开场只演到「要成了」，成不成归破境判定。台词全读 MAP_STORIES.jieying。',
      title: '云梦山洞府 · 结婴',
      opaque: '#141821',
      tone: 'dusk',
      zones: JY_ZONES,
      actors: [
        { id: 'hanli', x: 30, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '云梦山洞府 · 石门落下' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, hold: true, label: '韩立盘坐闭关' },
        { t: 'prop', x: -100, y: 120, n: 'pill', s: 1.0, tint: 'gold', label: '九曲灵参丹' },
        { t: 'prop', x: -70,  y: 120, n: 'pill', s: 1.0, label: '定灵丹' },
        { t: 'prop', x: -40,  y: 120, n: 'pill', s: 1.0, tint: 'blue', label: '补天丹' },
        { t: 'say', li: [0], label: '灵脉从脚底往上顶' },
        { t: 'say', li: [1], label: '二百一十七岁' },
        { t: 'cam', dx: -26, dy: -8, dur: 0.9, label: '镜头推近丹田' },
        { t: 'say', li: [2], label: '灵气越转越急，缩成一个点' },
        { t: 'zone', name: '灵脉阵', lit: 0.9, label: '灵脉阵亮起' },
        { t: 'say', li: [3], label: '碎丹成婴，三样缺一都不成' },
        { t: 'zone', name: '灵脉阵', lit: 1.0, label: '灵气聚到极处' },
        { t: 'say', li: [4], label: '要成了' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    huixiang: {
      canon: '支线·越国镜州五里沟（本图设定：回乡祭祖）。原著韩立结婴后回越国，'
        + '旧村已换瓦房大院、韩家成了当地望族，他没有认亲，只在祠堂外上了一炷香便走。'
        + '开场七句直接读 MAP_STORIES.huixiang。',
      title: '越国 · 五里沟韩家祠',
      opaque: '#1b2118',
      tone: 'day',
      zones: HX_ZONES,
      actors: [
        { id: 'hanli', x: -180, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 村里管事的：收下那份「门里发的赏」，始终没认出这位本家
        { id: 'guan',  x: 120,  y: 112, dir: -1, spr: 'cunfu', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '五里沟 · 旧村只剩韩家堡' },
        { t: 'weather', kind: 'clear', speed: 1, label: '镜州的午后' },
        { t: 'say', li: [0], label: '旧村不见了，只剩韩家堡和祠堂' },
        { t: 'walk', who: 'hanli', to: [-60, 118], speed: 58, dur: 2.0, label: '沿卵石路走进院子' },
        { t: 'say', li: [1], label: '村口那棵老树没了' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '抬头看祠堂' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.0, label: '朝祠堂一揖' },
        { t: 'say', li: [2], label: '牌位挂着，他没自称后人' },
        { t: 'say', li: [3], label: '祭祖就祭祖' },
        { t: 'actor', who: 'guan', show: true, x: 130, y: 112, dir: -1, label: '管事的从侧屋出来' },
        { t: 'walk', who: 'guan', to: [70, 112], speed: 46, dur: 1.2, label: '管事迎上来' },
        { t: 'prop', who: 'hanli', n: 'stone', hand: 1, s: 0.9, label: '一袋灵石托在手里' },
        { t: 'say', li: [4], label: '只说是门里发的赏' },
        { t: 'prop', who: 'hanli', n: null, label: '灵石递出去' },
        { t: 'prop', who: 'guan', n: 'stone', hand: 1, s: 0.9, label: '管事双手收下' },
        { t: 'act', who: 'guan', anim: 'bow', dir: 1, dur: 0.9, label: '管事连连作揖' },
        { t: 'say', li: [5], label: '韩家如今是这一带的望族' },
        { t: 'cam', dx: -18, dy: -6, dur: 0.9, label: '镜头推向祠堂' },
        { t: 'say', li: [6], label: '不认得，也好' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.1, label: '最后再拜一次' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    lingmiao: {
      canon: '原著第六卷·坠魔谷（空间裂缝把韩立吸进灵渺园：上古修士种灵草的园子，'
        + '灵气浓于外间三倍，出不去，就地在园中闭关；晋元婴中期，一坐二十七年，裂缝自松才回天南）。'
        + '开场六句直接读 MAP_STORIES.lingmiao。',
      title: '坠魔谷 · 灵渺园',
      opaque: '#16200f',
      tone: 'day',
      zones: LM_ZONES,
      actors: [
        { id: 'hanli', x: 60, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '灵渺园 · 一望无际的灵草' },
        { t: 'weather', kind: 'clear', speed: 1, label: '封在裂缝里的园子' },
        { t: 'say', li: [0], label: '上古修士种灵草的园子' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '环顾这片园子' },
        { t: 'say', li: [1], label: '灵气比外头浓三倍' },
        { t: 'walk', who: 'hanli', to: [0, 116], speed: 44, dur: 1.6, label: '走到园心石台' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, hold: true, label: '盘膝坐下' },
        { t: 'say', li: [2], label: '第一年，第三年，第十年' },
        { t: 'zone', name: '灵气', a: 0.26, label: '灵气一层压一层' },
        { t: 'tone', v: 'night', label: '一坐就是十年' },
        { t: 'say', li: [3], label: '元婴中期' },
        { t: 'tone', v: 'day', label: '又是十年' },
        { t: 'say', li: [4], label: '第二十七年，裂缝裂开一线' },
        { t: 'zone', name: '裂缝漏下的天光', a: 0.62, label: '裂缝漏下一线天光' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '抬头看那道缝' },
        { t: 'say', li: [5], label: '天南那边，古魔分魂还在' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 0.9, label: '朝园子一揖，谢这二十七年' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    dajin: {
      canon: '原著第七卷·大晋篇（天澜草原受五鬼锁魂之伤后遁入大晋南疆，'
        + '在冯家故地的一处别院求得金刚舍利，明王诀配舍利镇住经脉里的煞气，修为尽复而更厚一分）。'
        + '开场七句直接读 MAP_STORIES.dajin。',
      title: '大晋 · 佛宗别院',
      opaque: '#1d211a',
      tone: 'day',
      zones: DJ_ZONES,
      actors: [
        { id: 'hanli', x: 40,  y: 118, dir: -1, spr: 'hanli', scale: 2.30, show: true },
        // 冯家旧人：只看出他身上那点东西比明王诀还重，多余一句也没问
        { id: 'feng',  x: 130, y: 112, dir: -1, spr: 'cunfu', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '大晋南疆 · 别院门前' },
        { t: 'weather', kind: 'clear', speed: 1, label: '坐了三日的门前' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.8, label: '在门口盘坐三日' },
        { t: 'say', li: [0], label: '他在门口坐了三天' },
        { t: 'say', li: [1], label: '什么也没问，让进后院' },
        { t: 'actor', who: 'feng', show: true, x: 130, y: 112, dir: -1, label: '冯家旧人开了门' },
        { t: 'walk', who: 'feng', to: [96, 112], speed: 40, dur: 1.0, label: '旧人退到院中' },
        { t: 'say', li: [2], label: '施主身上的东西，比明王诀还重' },
        { t: 'say', li: [3], label: '煞气在经脉里走' },
        { t: 'prop', who: 'feng', n: 'moonstone', hand: 1, s: 0.75, label: '一颗金刚舍利捏在指间' },
        { t: 'prop', who: 'feng', n: null, label: '舍利递过来' },
        { t: 'prop', who: 'hanli', n: 'moonstone', hand: 1, s: 0.75, label: '凉得像水' },
        { t: 'say', li: [4], label: '一颗金刚舍利放在他手里' },
        { t: 'cam', dx: -16, dy: -6, dur: 0.9, label: '镜头推近掌心' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, hold: true, label: '就地在石案前入定' },
        { t: 'say', li: [5], label: '明王诀配舍利镇煞' },
        { t: 'say', li: [6], label: '解了，修为回来了' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    kunwu: {
      canon: '原著第七卷·大晋篇（叶家开昆吾山封印，三十八名元婴入山；山腹禁制重重，'
        + '北极元光的磁力把法宝一件件吸走，韩立以两仪环阳环压住；深处阴罗宗大长老乾老魔先动了手）。'
        + '开场七句直接读 MAP_STORIES.kunwu。',
      title: '昆吾山 · 山腹禁制',
      opaque: '#12101a',
      tone: 'cave',
      zones: KW_ZONES,
      actors: [
        { id: 'hanli', x: -40, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '昆吾山 · 封印开了' },
        { t: 'say', li: [0], label: '三十八个元婴往里走' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '看清山腹的禁制' },
        { t: 'say', li: [1], label: '这山的味道，和坠魔谷一样' },
        { t: 'zone', name: '北极元光禁制', lit: 0.8, label: '元光亮起来' },
        { t: 'say', li: [2], label: '法宝被磁力一件件吸走' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 1.1, label: '两仪环阳环在手' },
        { t: 'say', li: [3], label: '阳环压得住这东西' },
        { t: 'cam', dx: -20, dy: -6, dur: 0.9, label: '镜头压向深处' },
        { t: 'say', li: [4], label: '深处一声闷响' },
        { t: 'act', who: 'hanli', anim: 'point', dir: 1, dur: 0.9, label: '转向响处' },
        { t: 'say', li: [5], label: '乾老魔' },
        { t: 'zone', name: '元光寒气', a: 0.24, label: '寒气更重' },
        { t: 'say', li: [6], label: '打不过他，可这山的禁制不是他的' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    kunwu_out: {
      canon: '原著第七卷·大晋篇（昆吾山收尾：乾老魔元婴撞在北极元光上散作五道，被韩立以五子同心魔收认；'
        + '搜魂得封魂咒解术残页，南宫婉有救；银月始终望着镇魔塔方向）。'
        + '收尾五句直接读 MAP_STORIES.kunwu_out。',
      title: '昆吾山 · 五子同心魔',
      opaque: '#12101a',
      tone: 'cave',
      zones: KW_ZONES,
      actors: [
        { id: 'hanli', x: 20, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'mo1', x: -150, y: 112, dir: 1, spr: 'mo', scale: 2.05, show: false },
        { id: 'mo2', x: -80,  y: 108, dir: 1, spr: 'mo', scale: 2.00, show: false },
        { id: 'mo3', x: 100,  y: 110, dir: -1, spr: 'mo', scale: 2.00, show: false },
        { id: 'mo4', x: 165,  y: 114, dir: -1, spr: 'mo', scale: 1.95, show: false },
        { id: 'mo5', x: 130,  y: 100, dir: -1, spr: 'mo', scale: 1.90, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '元光下的残局' },
        { t: 'zone', name: '北极元光禁制', lit: 0.95, label: '元光收不住' },
        { t: 'say', li: [0], label: '元婴撞在元光上，散成五道' },
        { t: 'actor', who: 'mo1', show: true, x: -150, y: 112, dir: 1, label: '五道魔气落下' },
        { t: 'actor', who: 'mo2', show: true, x: -80, y: 108, dir: 1, label: '第二道' },
        { t: 'actor', who: 'mo3', show: true, x: 100, y: 110, dir: -1, label: '第三道' },
        { t: 'actor', who: 'mo4', show: true, x: 165, y: 114, dir: -1, label: '第四道' },
        { t: 'actor', who: 'mo5', show: true, x: 130, y: 100, dir: -1, label: '第五道' },
        { t: 'say', li: [1], label: '五个元婴级的魔头认了新主' },
        { t: 'prop', x: -10, y: 96, n: 'jade', s: 1.2, label: '搜魂后落下一张残页' },
        { t: 'say', li: [2], label: '封魂咒的解术写在残页上' },
        { t: 'walk', who: 'hanli', to: [-10, 118], speed: 42, dur: 1.2, label: '俯身拾起残页' },
        { t: 'prop', x: -10, y: 96, n: null, label: '残页收起' },
        { t: 'say', li: [3], label: '南宫婉有救了' },
        { t: 'cam', dx: 30, dy: -8, dur: 1.0, label: '镜头转向镇魔塔' },
        { t: 'say', li: [4], label: '塔里还有东西' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    zhenmo: {
      canon: '原著第七卷·大晋篇（昆吾山镇魔塔第九层：祭坛封着元刹圣祖分魂，银月在此认出自己'
        + '正是玲珑——银月狼族第一公主；分魂开口唤她玲珑，她第一次不肯往前走）。'
        + '开场八句直接读 MAP_STORIES.zhenmo。',
      title: '镇魔塔 · 第九层',
      opaque: '#160f18',
      tone: 'cave',
      zones: ZM_ZONES,
      actors: [
        { id: 'hanli',   x: 30,  y: 118, dir: -1, spr: 'hanli',     scale: 2.30, show: true },
        // 银月：器灵之身，仍是那副银白衣裳，站在祭坛前发抖
        { id: 'yinyue',  x: -90, y: 112, dir: 1,  spr: 'nangongwan', scale: 2.30, show: true },
        // 元刹分魂：黑气里那团人形，只在末段开口
        { id: 'yuanmo',  x: 120, y: 108, dir: -1, spr: 'yuansha',   scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '镇魔塔 · 第九层' },
        { t: 'say', li: [0], label: '祭坛上封着一团黑气' },
        { t: 'zone', name: '祭坛黑气', a: 0.46, label: '黑气里的人形' },
        { t: 'act', who: 'yinyue', anim: 'writhe', dir: 1, dur: 1.1, label: '银月的手在抖' },
        { t: 'say', li: [1], label: '……我想起来了' },
        { t: 'say', li: [2], label: '器灵没有实体，可她在抖' },
        { t: 'say', li: [3], label: '那是我。塔底下那个，是我' },
        { t: 'zone', name: '祭坛黑气', a: 0.52, label: '祭坛上一层黑气涌起' },
        { t: 'zone', name: '塔内阴气', a: 0.18, label: '塔内阴气沉下来' },
        { t: 'say', li: [4], label: '一双眼睛在黑暗里睁开' },
        { t: 'actor', who: 'yuanmo', show: true, x: 120, y: 108, dir: -1, label: '黑气里走出人形' },
        { t: 'say', li: [5], label: '玲珑。你终于回来了' },
        { t: 'act', who: 'yinyue', anim: 'gaze', dir: 1, dur: 0.9, label: '银月抬头' },
        { t: 'say', li: [6], label: '玲珑。银月狼族的第一公主' },
        { t: 'say', li: [7], label: '她要走' },
        { t: 'cam', dx: 26, dy: -8, dur: 0.9, label: '镜头追着她的背影' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    zhenmo_out: {
      canon: '原著第七卷·大晋篇（镇魔塔收尾：元刹分魂灭，玲珑重夺肉身，银白衣裳立在祭坛上；'
        + '她留下空间节点坐标与破界符，逆星盘光一闪即去，塔里只剩碎石灰尘）。'
        + '收尾七句直接读 MAP_STORIES.zhenmo_out。',
      title: '镇魔塔 · 玲珑归去',
      opaque: '#171018',
      tone: 'cave',
      zones: ZM_ZONES,
      actors: [
        { id: 'hanli',    x: 40, y: 118, dir: -1, spr: 'hanli',      scale: 2.30, show: true },
        { id: 'linglong', x: -80, y: 112, dir: 1, spr: 'nangongwan', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '塔顶只剩两个人' },
        { t: 'zone', name: '祭坛黑气', a: 0.08, label: '黑气散了' },
        { t: 'say', li: [0], label: '玲珑重夺肉身，衣裳是银白的' },
        { t: 'say', li: [1], label: '我得回去了。灵界那边，还有人在等我' },
        { t: 'say', li: [2], label: '她不是银月了' },
        { t: 'prop', who: 'linglong', n: 'talisman', hand: 1, s: 1.2, label: '一张破界符捏在指间' },
        { t: 'say', li: [3], label: '空间节点的位置给你。破界符也给你' },
        { t: 'say', li: [4], label: '飞升的时候，用得上' },
        { t: 'prop', who: 'linglong', n: null, label: '符递过来' },
        { t: 'prop', who: 'hanli', n: 'talisman', hand: 1, s: 1.2, label: '破界符入他手' },
        { t: 'zone', name: '祭坛黑气', show: false, label: '黑气散尽' },
        { t: 'say', li: [5], label: '逆星盘的光一闪' },
        { t: 'actor', who: 'linglong', show: false, label: '塔里只剩他一个人' },
        { t: 'cam', dx: -18, dy: 0, dur: 0.8, label: '镜头落在碎石上' },
        { t: 'say', li: [6], label: '走了' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.0, label: '朝空处一揖' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    xiaoji: {
      canon: '原著第七卷·大晋篇（北夜冰原小极宫：与虚天殿一脉，冰窟底下压着一口仿制的虚天鼎、'
        + '鼎边一缕乾蓝冰焰；妖族攻山，大长老寒骊上人盯着韩立袖里的真鼎开口借用）。'
        + '开场七句直接读 MAP_STORIES.xiaoji。',
      title: '小极宫 · 冰窟',
      opaque: '#101c22',
      tone: 'cave',
      zones: XJ_ZONES,
      actors: [
        { id: 'hanli', x: -20, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        // 寒骊上人：小极宫大长老，眼睛只落在袖口那口鼎上
        { id: 'hanli2', x: 140, y: 112, dir: -1, spr: 'hermit', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '北夜冰原 · 小极宫' },
        { t: 'say', li: [0], label: '宫门冻得发青' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '看冰窟里的陈设' },
        { t: 'say', li: [1], label: '冰魄仙子留在这里的，不止一处' },
        { t: 'prop', x: -80, y: 134, n: 'cauldron', s: 1.8, label: '一口仿制虚天鼎压在冰上' },
        { t: 'say', li: [2], label: '鼎边一缕乾蓝的焰' },
        { t: 'prop', x: 40, y: 126, n: 'jade', s: 1.0, tint: 'blue', label: '乾蓝冰焰' },
        { t: 'say', li: [3], label: '真品在我手里，这缕是仿的' },
        { t: 'cam', dx: -16, dy: -6, dur: 0.9, label: '镜头推向阵眼' },
        { t: 'zone', name: '守宫大阵', lit: 0.85, label: '守宫大阵亮起' },
        { t: 'say', li: [4], label: '妖族在攻山' },
        { t: 'actor', who: 'hanli2', show: true, x: 140, y: 112, dir: -1, label: '大长老从阵眼后转出来' },
        { t: 'say', li: [5], label: '道友袖里那口鼎，借我一用' },
        { t: 'say', li: [6], label: '借这个字，从来不还' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    xiaoji_out: {
      canon: '原著第七卷·大晋篇（小极宫收尾：宫塌半边，冰窟裂开，十级冰凤冲出盘旋一圈即去；'
        + '传送阵仍在，通往虚天殿，一坐三百年）。收尾五句直接读 MAP_STORIES.xiaoji_out。',
      title: '小极宫 · 冰凤出世',
      opaque: '#0e1a20',
      tone: 'cave',
      zones: XJ_ZONES,
      actors: [
        { id: 'hanli', x: -40, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'bingfeng', x: 120, y: 44, dir: -1, spr: 'bingfeng', scale: 2.40, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '塌了半边的冰窟' },
        { t: 'say', li: [0], label: '宫塌半边，冰窟裂开' },
        { t: 'actor', who: 'bingfeng', show: true, x: 120, y: 44, dir: -1, label: '十级冰凤冲出来' },
        { t: 'walk', who: 'bingfeng', to: [40, 30], speed: 70, dur: 1.4, label: '在冰窟里盘了一圈' },
        { t: 'say', li: [1], label: '冷冷看了他一眼，没有落地' },
        { t: 'act', who: 'bingfeng', anim: 'gaze', dir: -1, dur: 0.9, label: '冰凤低头看他' },
        { t: 'say', li: [2], label: '不是此刻' },
        { t: 'say', li: [3], label: '传送阵还在，通往虚天殿' },
        { t: 'cam', dx: 24, dy: -10, dur: 1.0, label: '镜头跟着冰凤往上' },
        { t: 'say', li: [4], label: '这一坐，就是三百年' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.0, label: '韩立朝阵眼一揖' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    qinluo: {
      canon: '原著灵界篇开卷（1007 岁：与冰凤联手渡空间节点入灵界，落点天元境青罗沙漠；'
        + '空间风暴冲散两人，互下禁制反噬，只能把元婴与第二元婴精元散入肉身保命，法力尽失；'
        + '天东商号路过，管事扔给他半袋水，捎他去安远城）。开场八句直接读 MAP_STORIES.qinluo。',
      title: '灵界 · 青罗沙漠',
      opaque: '#8a7a5e',
      tone: 'day',
      zones: QL_ZONES,
      actors: [
        { id: 'hanli', x: -30, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        // 天东商号管事：旗子一露，先扔过来半袋水
        { id: 'guan',  x: 160, y: 112, dir: -1, spr: 'chefu', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '空间节点 · 黄沙' },
        { t: 'weather', kind: 'clear', speed: 1, label: '灰白的天' },
        { t: 'act', who: 'hanli', anim: 'writhe', dir: 1, dur: 1.2, label: '摔在沙上' },
        { t: 'say', li: [0], label: '灵气浓得烧喉咙' },
        { t: 'say', li: [1], label: '人界的元气像井水比江海' },
        { t: 'say', li: [2], label: '冰凤不见了，禁制往经脉深处钻' },
        { t: 'say', li: [3], label: '再硬扛，这具身子要炸开' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.4, label: '盘坐散精元' },
        { t: 'say', li: [4], label: '修为像退潮，退到见底' },
        { t: 'zone', name: '流沙尘', a: 0.32, label: '风沙压下来' },
        { t: 'say', li: [5], label: '先学会从头做人' },
        { t: 'zone', name: '天东商号旗', show: true, label: '沙丘后竖起一面旗' },
        { t: 'zone', name: '商队货箱', show: true, label: '商队的货箱' },
        { t: 'actor', who: 'guan', show: true, x: 170, y: 112, dir: -1, label: '管事走过来' },
        { t: 'walk', who: 'guan', to: [110, 112], speed: 46, dur: 1.3, label: '在沙里站住' },
        { t: 'say', li: [6], label: '欠身扔过来半袋水' },
        { t: 'act', who: 'guan', anim: 'throw', dir: -1, dur: 0.9, label: '半袋水扔过来' },
        { t: 'say', li: [7], label: '上车吧，捎你到安远城' },
        { t: 'cam', dx: -16, dy: -4, dur: 0.9, label: '镜头拉近两人' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    anyuan: {
      canon: '原著灵界篇（随天东商号至安远城，遇兽潮城破；法力尽失，靠金刚诀炼体在西墙缺口死守半个时辰；'
        + '从废墟梁下救出人族与黑凤族混血女童黛儿，背她出西门走三日，交黑凤族黑袍人带走，'
        + '临走赠一方绘着南宫婉的手帕）。开场十一句直接读 MAP_STORIES.anyuan。',
      title: '灵界 · 安远城兽潮',
      opaque: '#6b5b46',
      tone: 'day',
      zones: AY_ZONES,
      actors: [
        { id: 'hanli',  x: -120, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        // 城中修士：喊完那句就上了城头
        { id: 'xiushi', x: 150,  y: 112, dir: -1, spr: 'neimen', scale: 2.30, show: false },
        // 黛儿：额上一道黑羽纹的半妖女童
        { id: 'daier',  x: 60,   y: 128, dir: -1, spr: 'tongzi', scale: 1.90, show: false },
        // 黑凤族黑袍人
        { id: 'heipao1', x: 210, y: 112, dir: -1, spr: 'mo', scale: 2.20, show: false },
        { id: 'heipao2', x: 260, y: 116, dir: -1, spr: 'mo', scale: 2.15, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '安远城 · 城门口' },
        { t: 'weather', kind: 'clear', speed: 1, label: '卸货卸了半日的午后' },
        { t: 'say', li: [0], label: '街上忽然静了' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立抬头' },
        { t: 'say', li: [1], label: '城外有东西，很多' },
        { t: 'zone', name: '兽潮烟尘', a: 0.34, label: '烟尘翻上城墙' },
        { t: 'say', li: [2], label: '第一波撞上城墙' },
        { t: 'zone', name: '塌了的西墙', show: true, label: '西墙塌了一段' },
        { t: 'zone', name: '缺口处的血', a: 0.5, label: '缺口处见了血' },
        { t: 'actor', who: 'xiushi', show: true, x: 160, y: 112, dir: -1, label: '城中修士上了城头' },
        { t: 'say', li: [3], label: '散修都上城' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 1.0, label: '韩立攥了攥拳' },
        { t: 'say', li: [4], label: '法力没回来，金刚诀还在' },
        { t: 'cam', dx: 16, dy: -6, dur: 1.0, label: '镜头压向城墙缺口' },
        { t: 'say', li: [5], label: '站了半个时辰，城墙还是塌了' },
        { t: 'say', li: [6], label: '废墟里压着一个小女孩' },
        { t: 'actor', who: 'daier', show: true, x: 70, y: 128, dir: -1, label: '梁下的女童' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 0.8, label: '一块手帕' },
        { t: 'say', li: [7], label: '我娘说，等黑凤族来接我' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 0.9, label: '韩立蹲下身' },
        { t: 'say', li: [8], label: '半妖的孩子，这城里养不活' },
        { t: 'say', li: [9], label: '背她出了西门，走了三日' },
        { t: 'actor', who: 'heipao1', show: true, x: 200, y: 112, dir: -1, label: '荒岭上下来几个黑袍人' },
        { t: 'actor', who: 'heipao2', show: true, x: 258, y: 116, dir: -1, label: '黑袍人接走孩子' },
        { t: 'actor', who: 'daier', show: false, label: '孩子被抱走' },
        { t: 'say', li: [10], label: '帕上的人，也许再也见不着了' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    shanku: {
      canon: '原著灵界篇（荒山山腹闭关：金刚诀/明王诀续炼，一百余年后散入肉身的元婴重新凝形，'
        + '引来两色雷劫；天渊卫赵无归自雷云中现身，渡劫之后招他回天渊城）。'
        + '开场十一句直接读 MAP_STORIES.shanku。',
      title: '荒山 · 山腹闭关',
      opaque: '#131313',
      tone: 'cave',
      zones: SK_ZONES,
      actors: [
        { id: 'hanli', x: 0, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        // 天渊卫：两名青袍，雷散之后才落地
        { id: 'zhao',  x: 120, y: 112, dir: -1, spr: 'qingyi', scale: 2.30, show: false },
        { id: 'wei2',  x: 180, y: 116, dir: -1, spr: 'qingyi', scale: 2.25, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '荒山石腹 · 封口' },
        { t: 'say', li: [0], label: '石口封了，只留一线透气' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, hold: true, label: '盘坐炼体' },
        { t: 'say', li: [1], label: '法力可以慢慢养，肉身不能等' },
        { t: 'say', li: [2], label: '一年，十年，五十年' },
        { t: 'zone', name: '石腹尘气', a: 0.2, label: '石壁上刻痕一道道压着' },
        { t: 'say', li: [3], label: '明王诀第七层' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '元婴在丹田里重新凝形' },
        { t: 'say', li: [4], label: '凝成的那一刻，天顶压下一片雷云' },
        { t: 'zone', name: '两色雷劫', show: true, lit: 0.55, label: '雷云压下来' },
        { t: 'say', li: [5], label: '灵界连天劫都比人界多一色' },
        { t: 'zone', name: '两色雷劫', lit: 1.0, label: '雷光劈开石腹' },
        { t: 'say', li: [6], label: '硬接了三道' },
        { t: 'actor', who: 'zhao', show: true, x: 120, y: 112, dir: -1, label: '两道青袍身影穿出雷云' },
        { t: 'actor', who: 'wei2', show: true, x: 180, y: 116, dir: -1, label: '另一名天渊卫' },
        { t: 'say', li: [7], label: '散修渡劫，倒是少见' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 0.9, label: '韩立起身看向青袍' },
        { t: 'say', li: [8], label: '天渊卫。人界传说里的东西' },
        { t: 'zone', name: '两色雷劫', show: false, label: '雷云散尽' },
        { t: 'say', li: [9], label: '两个青袍人上下打量他' },
        { t: 'say', li: [10], label: '跟我们回天渊城。那儿缺人' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    yuyang_dou: {
      canon: '原著灵界篇（虞阳城妖族斗场：城斗规矩只有一条，下场的人输赢自己认；'
        + '韩立法力未复，靠炼体硬接妖族拳脚，赢下押满石桌的彩头）。开场四句直接读 MAP_STORIES.yuyang_dou。',
      title: '虞阳城 · 城斗场',
      opaque: '#6a5f4e',
      tone: 'day',
      zones: YYD_ZONES,
      actors: [
        { id: 'hanli',  x: -140, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 城斗魁首：赤膊妖族大汉，臂上两道兽筋
        { id: 'dahan', x: 90,   y: 112, dir: -1, spr: 'bandit', scale: 2.60, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '虞阳城 · 斗场' },
        { t: 'weather', kind: 'clear', speed: 1, label: '场边一圈妖修' },
        { t: 'say', li: [0], label: '斗场中央的妖族大汉' },
        { t: 'actor', who: 'dahan', show: true, x: 90, y: 112, dir: -1, label: '大汉转过身来' },
        { t: 'act', who: 'dahan', anim: 'fist', dir: -1, dur: 1.0, label: '兽筋缠紧' },
        { t: 'say', li: [1], label: '外乡人，下场？' },
        { t: 'walk', who: 'hanli', to: [-10, 118], speed: 52, dur: 1.6, label: '韩立走进场心' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '抬眼看了看石砖' },
        { t: 'say', li: [2], label: '拳头比名帖好使' },
        { t: 'cam', dx: 14, dy: -6, dur: 0.9, label: '镜头压近两人' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 1.0, label: '韩立攥拳' },
        { t: 'say', li: [3], label: '下' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    yuyang_dou_out: {
      canon: '原著灵界篇（虞阳城斗场收尾：一记重拳把魁首掀翻，围观妖族静一息即散，'
        + '没人赖账也没人围上来；彩头归他，城西坊市的伴妖草气味顺风飘过来）。'
        + '收尾三句直接读 MAP_STORIES.yuyang_dou_out。',
      title: '虞阳城 · 彩头归他',
      opaque: '#6a5f4e',
      tone: 'day',
      zones: YYD_ZONES,
      actors: [
        { id: 'hanli',  x: -10, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'dahan',  x: 80,  y: 126, dir: -1, spr: 'bandit', scale: 2.55, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '场心 · 一拳之后' },
        { t: 'say', li: [0], label: '大汉被掀翻，半天没爬起来' },
        { t: 'act', who: 'dahan', anim: 'writhe', dir: -1, dur: 1.2, label: '大汉倒在石砖上' },
        { t: 'actor', who: 'dahan', show: false, label: '被人扶下场' },
        { t: 'say', li: [1], label: '没人赖账，也没人围上来' },
        { t: 'zone', name: '场中浮尘', a: 0.2, label: '尘土慢慢落下' },
        { t: 'walk', who: 'hanli', to: [90, 118], speed: 50, dur: 1.4, label: '走到石桌后' },
        { t: 'prop', x: 150, y: 116, n: 'stone', s: 1.1, label: '彩头灵石堆在桌上' },
        { t: 'say', li: [2], label: '彩头归他，坊市的伴妖草味飘过来' },
        { t: 'prop', x: 150, y: 116, n: null, label: '灵石收起' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 0.9, label: '回头看了眼场外' },
        { t: 'cam', dx: -20, dy: -6, dur: 0.9, label: '镜头随他转身' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场' }
      ]
    },
    luori: {
      canon: '原著灵界篇（青罗沙漠挖出储物袋，六翼霜蚣已互相吞食遁走；西行数年入落日城，'
        + '以银芯石凑出灵具；出城半月见荒原半座古墓，墓口石缝透出三千年不灭的火光——太阴真火）。'
        + '开场六句直接读 MAP_STORIES.luori。',
      title: '落日之墓 · 荒原墓口',
      opaque: '#5c5346',
      tone: 'dusk',
      zones: LR_ZONES,
      actors: [
        { id: 'hanli', x: -30, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '落日荒原 · 古墓' },
        { t: 'weather', kind: 'clear', speed: 1, label: '天光正往西落' },
        { t: 'say', li: [0], label: '虫壳底下空了' },
        { t: 'say', li: [1], label: '东西还在，就够了' },
        { t: 'walk', who: 'hanli', to: [-70, 118], speed: 50, dur: 1.4, label: '往西走到墓前' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '看墓门石缝' },
        { t: 'say', li: [2], label: '落日城·银芯石凑出一套灵具' },
        { t: 'say', li: [3], label: '灵界炼器的手艺得学' },
        { t: 'zone', name: '墓口火光', a: 0.4, label: '石缝里火光跳了一下' },
        { t: 'say', li: [4], label: '出城半月，荒原上半座古墓' },
        { t: 'say', li: [5], label: '太阴真火。人界养不出来' },
        { t: 'cam', dx: 18, dy: -8, dur: 1.0, label: '镜头推向墓门' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    luori_out: {
      canon: '原著灵界篇（落日之墓收尾：太阴真火吞太阳精火、再吞守墓灵族噬炎本源，'
        + '烧成青白的噬灵天火；豹形小兽钻出绕脚两圈，棺后石台一滴金色灵族神血入瓶，'
        + '墓外两道炼虚灵压压来，他抱兽退入荒山）。收尾七句直接读 MAP_STORIES.luori_out。',
      title: '落日之墓 · 噬灵天火',
      opaque: '#141210',
      tone: 'cave',
      zones: LRS_ZONES,
      actors: [
        { id: 'hanli', x: -20, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        // 豹麟兽：巴掌大的豹形小兽，认人比人界快
        { id: 'bao',   x: 110, y: 126, dir: -1, spr: 'tihun', scale: 1.9, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '墓室深处' },
        { t: 'say', li: [0], label: '双火合一，烧成一团青白' },
        { t: 'zone', name: '太阴真火', a: 0.14, label: '赤火收进青白里' },
        { t: 'zone', name: '噬灵天火', a: 0.34, label: '噬灵天火成形' },
        { t: 'say', li: [1], label: '往后炼器、斗法，都靠它' },
        { t: 'actor', who: 'bao', show: true, x: 110, y: 126, dir: -1, label: '石缝里钻出豹形小兽' },
        { t: 'walk', who: 'bao', to: [20, 126], speed: 34, dur: 1.2, label: '绕着他的脚转了两圈' },
        { t: 'say', li: [2], label: '巴掌大的小兽绕脚转圈' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 0.9, label: '低头看它' },
        { t: 'say', li: [3], label: '豹麟兽。认人比人界快' },
        { t: 'prop', x: -110, y: 96, n: 'jade', s: 1.1, label: '石台上一滴金色的血' },
        { t: 'say', li: [4], label: '刚收进瓶里，墓外两道灵压压下来' },
        { t: 'prop', x: -110, y: 96, n: null, label: '金血入瓶' },
        { t: 'zone', name: '墓室烟', a: 0.2, label: '墓外灵压透进来' },
        { t: 'say', li: [5], label: '两个炼虚' },
        { t: 'walk', who: 'hanli', to: [-160, 118], speed: 54, dur: 1.4, label: '抱起小兽往墓后退' },
        { t: 'say', li: [6], label: '身后的遁光，越来越近' },
        { t: 'cam', dx: -26, dy: -6, dur: 1.0, label: '镜头追着背影' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    lingdi: {
      canon: '原著灵界篇（天渊城玉阙阁分到山腰灵地，布下监视法阵；第三个月阵盘响，'
        + '脚印一直伸进山壁。他追进空间缝隙，在空间风暴眼里得金阙玉书外七十二页，'
        + '七十二页讲的只有一件事——把法宝炼进肉身，以肉身为炉；从中参出《百脉炼宝诀》，'
        + '决意法体双修，修梵圣真魔功）。开场九句直接读 MAP_STORIES.lingdi。',
      title: '灵地 · 金阙玉书',
      opaque: '#7c8478',
      tone: 'day',
      zones: LJG_ZONES,
      actors: [
        { id: 'hanli', x: -120, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '灵地 · 药圃' },
        { t: 'weather', kind: 'clear', speed: 1, label: '山腰灵地' },
        { t: 'say', li: [0], label: '阵盘响了' },
        { t: 'zone', name: '监视法阵阵盘', lit: 0.8, label: '阵盘亮起来' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '看向药圃边上的脚印' },
        { t: 'say', li: [1], label: '山壁后面还有路' },
        { t: 'zone', name: '山壁裂口', show: true, label: '山壁上露出一道裂口' },
        { t: 'walk', who: 'hanli', to: [20, 118], speed: 52, dur: 1.3, label: '追到山壁前' },
        { t: 'say', li: [2], label: '脚下忽然一空' },
        { t: 'zone', name: '空间缝隙', a: 0.45, label: '四周翻成灰白' },
        { t: 'zone', name: '空间白雾', show: true, a: 0.30, label: '灰白里浮起白雾' },
        { t: 'say', li: [3], label: '空间风暴' },
        { t: 'zone', name: '空间缝隙', a: 0.96, label: '上下之分没了' },
        { t: 'zone', name: '风暴眼', show: true, a: 0.5, label: '风暴眼里亮起来' },
        { t: 'zone', name: '悬浮碎石·左', show: true, label: '碎石浮在半空' },
        { t: 'zone', name: '悬浮碎石·右', show: true, label: '另一块碎石也浮着' },
        { t: 'prop', x: -150, y: -20, n: 'jade', s: 1.1, label: '玉页·一' },
        { t: 'prop', x: -40, y: 40, n: 'jade', s: 1.1, label: '玉页·二' },
        { t: 'prop', x: 80, y: -10, n: 'jade', s: 1.1, label: '玉页·三' },
        { t: 'prop', x: 180, y: 50, n: 'jade', s: 1.1, label: '玉页·四' },
        { t: 'say', li: [4], label: '一叠玉页悬在风暴眼里' },
        { t: 'cam', dx: 16, dy: -6, dur: 1.0, label: '镜头推向玉页' },
        { t: 'say', li: [5], label: '金阙玉书外七十二页' },
        { t: 'zone', name: '风暴眼', a: 0.24, label: '风暴慢下来' },
        { t: 'say', li: [6], label: '七十二页拼起来' },
        { t: 'say', li: [7], label: '百脉炼宝诀' },
        { t: 'zone', name: '空间缝隙', a: 0, label: '灰白退去' },
        { t: 'zone', name: '空间白雾', a: 0, label: '白雾散尽' },
        { t: 'zone', name: '风暴眼', show: false, label: '风暴眼熄了' },
        { t: 'zone', name: '悬浮碎石·左', show: false, label: '碎石落回山壁' },
        { t: 'zone', name: '悬浮碎石·右', show: false, label: '另一块也落下' },
        { t: 'prop', clear: true, label: '玉页收起' },
        { t: 'prop', x: -60, y: 120, n: 'ore', s: 1.2, label: '拆开的青竹蜂云剑' },
        { t: 'prop', x: 60, y: 130, n: 'ore', s: 1.1, label: '第二截剑身' },
        { t: 'act', who: 'hanli', anim: 'refine', dir: 1, dur: 1.6, hold: true, label: '照着玉页往骨骼里炼' },
        { t: 'say', li: [8], label: '出关那日' },
        { t: 'cam', dx: -10, dy: -4, dur: 0.9, label: '镜头收到他身上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    muzu: {
      canon: '原著灵界篇（接天渊城任务往木族一行，同行真龙世家陇东、天凤世家叶颖、黑凤族筱虹；'
        + '灵舟在蛮荒上空被变异巨蜥的爪子拍成两截，众人坠在山坳。坳中一株芝龙果'
        + '由变异巨蜥与未成年千目巨人守着，他先让两头巨兽互斗，再借风雷翅从爪缝里摘下果子，'
        + '四人各分一枚。归途撞见影族赤影与银阶木族，筱虹替叶颖挡了一击）。'
        + '开场十二句直接读 MAP_STORIES.muzu。',
      title: '木族领地 · 芝龙果',
      opaque: '#5d6650',
      tone: 'day',
      zones: MUZ_ZONES,
      actors: [
        { id: 'hanli',   x: -180, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 真龙世家陇东：青袍世家子，先看出打不了
        { id: 'longdong', x: -60, y: 112, dir: 1,  spr: 'fengxi', scale: 2.28, show: true },
        // 天凤世家叶颖：白袍女修，一眼认出芝龙果
        { id: 'yeying',  x: 30,  y: 116, dir: 1,  spr: 'yanyue', scale: 2.24, show: true },
        // 黑凤族筱虹：暗紫劲装，归途上没再起来
        { id: 'xiaohong', x: 110, y: 120, dir: 1,  spr: 'linmo', scale: 2.22, show: true },
        // 影族赤影：贴地掠过来的黑影
        { id: 'chiying', x: -290, y: 112, dir: 1,  spr: 'assassin', scale: 2.20, show: false },
        // 银阶木族：树皮一样的甲，boss 战就接在它身上
        { id: 'muzuBoss', x: 250, y: 118, dir: -1, spr: 'woodling', scale: 2.55, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '灵舟 · 蛮荒' },
        { t: 'weather', kind: 'clear', speed: 1, label: '蛮荒上空的天' },
        { t: 'say', li: [0], label: '任务牌上写着侦察木族' },
        { t: 'say', li: [1], label: '三个世家子弟，一个散修' },
        { t: 'zone', name: '变异巨蜥', show: true, a: 0.45, label: '云里伸下一只爪子' },
        { t: 'zone', name: '千目巨人', show: true, a: 0.40, label: '坳里还有一头千目巨人' },
        { t: 'act', who: 'hanli', anim: 'writhe', dir: 1, dur: 1.2, label: '坠在山坳里' },
        { t: 'say', li: [2], label: '船脊被拍成两截' },
        { t: 'say', li: [3], label: '坳中央一株果树' },
        { t: 'act', who: 'yeying', anim: 'point', dir: -1, dur: 0.9, label: '叶颖指向果树' },
        { t: 'say', li: [4], label: '芝龙果，三万年一结' },
        { t: 'say', li: [5], label: '两头炼虚级的畜生' },
        { t: 'act', who: 'longdong', anim: 'point', dir: -1, dur: 0.9, label: '陇东拦住众人' },
        { t: 'say', li: [6], label: '得让它们自己先打起来' },
        { t: 'say', li: [7], label: '互下禁制，这规矩我认' },
        { t: 'cam', dx: 14, dy: -6, dur: 0.9, label: '镜头压向果树' },
        { t: 'act', who: 'hanli', anim: 'sneak', dir: 1, dur: 1.0, label: '风雷翅一展' },
        { t: 'prop', x: 40, y: -30, n: 'ore', s: 1.1, label: '墨绿的果子到手' },
        { t: 'say', li: [8], label: '从两只巨兽的爪缝里摘下来' },
        { t: 'zone', name: '变异巨蜥', a: 0.20, label: '巨蜥扑了个空' },
        { t: 'zone', name: '千目巨人', a: 0.18, label: '千目巨人撞上它的背' },
        { t: 'act', who: 'xiaohong', anim: 'gaze', dir: 1, dur: 0.9, label: '筱虹打量他一眼' },
        { t: 'say', li: [9], label: '人族的身法，倒是不慢' },
        { t: 'tone', v: 'dusk', label: '归途 · 天色沉下来' },
        { t: 'zone', name: '变异巨蜥', show: false, label: '巨兽被甩在山坳里' },
        { t: 'zone', name: '千目巨人', show: false, label: '千目巨人也远了' },
        { t: 'actor', who: 'chiying', show: true, x: -290, y: 112, dir: 1, label: '影族赤影贴地掠来' },
        { t: 'actor', who: 'muzuBoss', show: true, x: 250, y: 118, dir: -1, label: '银阶木族挡在归途上' },
        { t: 'say', li: [10], label: '归途撞见赤影与银阶木族' },
        { t: 'act', who: 'muzuBoss', anim: 'slash', dir: -1, dur: 1.0, label: '木族一爪扫向叶颖' },
        { t: 'walk', who: 'muzuBoss', to: [150, 118], speed: 48, dur: 1.0, label: '扑到近前' },
        { t: 'act', who: 'xiaohong', anim: 'fall', dir: -1, dur: 1.2, label: '筱虹替叶颖挡了一击' },
        { t: 'act', who: 'yeying', anim: 'kneel', dir: -1, dur: 1.2, label: '叶颖跪下去扶她' },
        { t: 'say', li: [11], label: '她的储物镯，我替她带回黑凤族' },
        { t: 'cam', dx: -20, dy: -4, dur: 1.0, label: '镜头退开一步' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    muzu_out: {
      canon: '原著灵界篇（木族领地收尾：银阶木族伏地，噬金虫从它的孔窍里钻出来，一片金光；'
        + '他收了筱虹的储物镯，镯里有极品风属性灵石与三颗黑炎丹；芝龙果一枚、腾龙丹方一卷，'
        + '炼虚那一步就在这枚果子上；回城的灵舟上，叶颖递来一根天凤之翎，谢他替筱虹收了尸）。'
        + '收尾六句直接读 MAP_STORIES.muzu_out。',
      title: '木族领地 · 噬金虫',
      opaque: '#3c4038',
      tone: 'dusk',
      zones: MUZ_ZONES,
      actors: [
        { id: 'hanli',   x: -120, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'yeying',  x: 130,  y: 116, dir: -1, spr: 'yanyue', scale: 2.24, show: true },
        // 银阶木族倒地：绕脚底转倒，横在山坳里
        { id: 'muzuBoss', x: 60,  y: 126, dir: -1, spr: 'woodling', scale: 2.50, show: true, rot: -1.35 }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '山坳 · 战后' },
        { t: 'say', li: [0], label: '银阶木族倒下' },
        { t: 'zone', name: '噬金虫银光', show: true, lit: 0.85, label: '虫从孔窍里钻出来，一片金光' },
        { t: 'say', li: [1], label: '这一战靠的是虫' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 0.9, label: '低头看那具尸身' },
        { t: 'prop', x: 100, y: 130, n: 'ring', s: 1.3, label: '筱虹的储物镯' },
        { t: 'say', li: [2], label: '镯里有风属性灵石与黑炎丹' },
        { t: 'prop', clear: true, label: '镯子收进储物袋' },
        { t: 'prop', x: -30, y: 120, n: 'ore', s: 1.1, label: '芝龙果一枚' },
        { t: 'prop', x: 30, y: 130, n: 'map', s: 1.1, label: '腾龙丹方一卷' },
        { t: 'say', li: [3], label: '炼虚那一步，就在这枚果子上' },
        { t: 'prop', clear: true, label: '果子与丹方收起' },
        { t: 'walk', who: 'yeying', to: [-60, 116], speed: 46, dur: 1.2, label: '叶颖走过来' },
        { t: 'prop', who: 'yeying', n: 'feather', hand: 1, s: 1.1, label: '手里一根天凤之翎' },
        { t: 'say', li: [4], label: '回城的灵舟上，她把翎递过来' },
        { t: 'prop', who: 'yeying', n: null, label: '翎递到韩立手上' },
        { t: 'prop', who: 'hanli', n: 'feather', hand: 1, s: 1.1, label: '韩立接过天凤之翎' },
        { t: 'say', li: [5], label: '天凤之翎，鲲鹏之羽' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '看向自己的风雷翅' },
        { t: 'cam', dx: 14, dy: -6, dur: 1.0, label: '镜头收到翎上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    zhenchan: {
      canon: '原著灵界篇（木族事了，他到飞升修士聚集之处，与众人合力收取碧眼真蟾；'
        + '蟾未收尽，夜叉族先围上来，为首那个的灵压是合体期；他与肖姓道友各凭本事，'
        + '抢了一窝真蟾后退到谷底旧传送阵，把灵石一颗颗按进凹槽，借阵遁走）。'
        + '开场六句直接读 MAP_STORIES.zhenchan。',
      title: '荒谷 · 碧眼真蟾',
      opaque: '#63665a',
      tone: 'day',
      zones: ZH_ZONES,
      actors: [
        { id: 'hanli', x: -190, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 肖姓道友：同为飞升修士，先喊散伙的那一句
        { id: 'xiao',  x: -95,  y: 112, dir: 1,  spr: 'qingyi', scale: 2.26, show: true },
        // 夜叉族战将
        { id: 'yecha2', x: 130, y: 112, dir: -1, spr: 'yecha', scale: 2.20, show: false },
        // 夜叉王：合体期的灵压，boss 战接在它身上
        { id: 'yechaBoss', x: 175, y: 116, dir: -1, spr: 'yecha', scale: 2.45, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '荒谷 · 蟾窝' },
        { t: 'weather', kind: 'clear', speed: 1, label: '荒谷的天' },
        { t: 'say', li: [0], label: '一伙飞升修士合力收蟾' },
        { t: 'zone', name: '碧眼真蟾', show: true, a: 0.45, label: '蟾窝里立起一头碧眼真蟾' },
        { t: 'say', li: [1], label: '人一多就有人惦记别人那一份' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立往蟾窝看了一眼' },
        { t: 'zone', name: '碧眼真蟾', a: 0.26, label: '真蟾往草里缩了缩' },
        { t: 'actor', who: 'yecha2', show: true, x: 130, y: 112, dir: -1, label: '夜叉族战将先到' },
        { t: 'actor', who: 'yechaBoss', show: true, x: 175, y: 116, dir: -1, label: '夜叉王压在谷口' },
        { t: 'zone', name: '夜叉族旗', show: true, label: '谷口立起夜叉族的旗' },
        { t: 'say', li: [2], label: '蟾没收拾干净，夜叉族先到了' },
        { t: 'act', who: 'xiao', anim: 'point', dir: -1, dur: 0.9, label: '肖姓道友指向谷口' },
        { t: 'say', li: [3], label: '散了吧，各凭本事跑' },
        { t: 'act', who: 'hanli', anim: 'sneak', dir: 1, dur: 1.0, label: '韩立先动' },
        { t: 'say', li: [4], label: '跑，也得有跑的路' },
        { t: 'zone', name: '夜叉族踏出的血', show: true, a: 0.40, label: '谷底见了血' },
        { t: 'zone', name: '碧眼真蟾', show: false, label: '一窝真蟾到他手上' },
        { t: 'walk', who: 'hanli', to: [-185, 118], speed: 54, dur: 1.4, label: '退到谷底的旧传送阵上' },
        { t: 'zone', name: '谷底旧传送阵', lit: 0.55, label: '阵纹亮起一层' },
        { t: 'prop', x: -250, y: 132, n: 'stone', s: 1.0, label: '灵石按进凹槽·一' },
        { t: 'prop', x: -160, y: 148, n: 'stone', s: 1.0, label: '灵石按进凹槽·二' },
        { t: 'say', li: [5], label: '一颗颗按进凹槽' },
        { t: 'zone', name: '谷底旧传送阵', lit: 1, label: '整座阵全亮' },
        { t: 'zone', name: '传送阵白光', show: true, a: 0.60, label: '阵心腾起白光' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '白光罩住他' },
        { t: 'zone', name: '传送阵白光', a: 1, label: '白光炸满荒谷' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    zhenchan_out: {
      canon: '原著灵界篇（传送白光散尽，脚下换了一片海，风里有铁锈味，远处的山脉是黑的；'
        + '山腹里一处旧洞府，石床上还留着前人的蒲团；他把两大七小九只真蟾取出来，'
        + '一甲子苦修梵圣真魔功，七十二口青竹蜂云剑一口口熔进骨头；'
        + '三十年过去，三次冲化神后期的瓶颈都退回来）。'
        + '收尾六句直接读 MAP_STORIES.zhenchan_out。',
      title: '黑隐山脉 · 旧洞府',
      opaque: '#28303a',
      tone: 'dusk',
      zones: ZHO_ZONES,
      actors: [
        { id: 'hanli', x: -160, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '边缘半岛 · 海岸' },
        { t: 'weather', kind: 'clear', speed: 1, label: '海风里有铁锈味' },
        { t: 'say', li: [0], label: '白光散尽，脚下换了一片海' },
        { t: 'say', li: [1], label: '风元大陆，边缘半岛' },
        { t: 'cam', dx: 14, dy: -6, dur: 1.0, label: '镜头抬向黑山' },
        { t: 'zone', name: '旧洞府石门', show: true, label: '山腹里开出一座旧洞府' },
        { t: 'walk', who: 'hanli', to: [-40, 118], speed: 50, dur: 1.4, label: '走进洞府' },
        { t: 'zone', name: '边缘半岛外海', show: false, label: '海被石壁挡住' },
        { t: 'zone', name: '山脚滩地', show: false, label: '脚下换成石地' },
        { t: 'zone', name: '黑隐山壁·左', show: false, label: '外头的山壁退开' },
        { t: 'zone', name: '黑隐山壁·右', show: false, label: '另一侧也退开' },
        { t: 'zone', name: '滩上黑石·左', show: false, label: '滩石不见' },
        { t: 'zone', name: '滩上黑石·右', show: false, label: '滩石不见' },
        { t: 'zone', name: '海上白雾', a: 0, label: '海雾散尽' },
        { t: 'zone', name: '洞府穹顶', show: true, label: '洞府穹顶压下来' },
        { t: 'zone', name: '洞府石地', show: true, label: '脚下是洞府石地' },
        { t: 'zone', name: '前人的石床', show: true, label: '石床上还留着前人的蒲团' },
        { t: 'zone', name: '洞府石灯·左', show: true, label: '石灯·左' },
        { t: 'zone', name: '洞府石灯·右', show: true, label: '石灯·右' },
        { t: 'zone', name: '石灯暖光', show: true, a: 0.22, label: '灯光落在石壁上' },
        { t: 'zone', name: '山腹无光', a: 0.20, label: '山腹里没有光' },
        { t: 'say', li: [2], label: '旧洞府，九只真蟾' },
        { t: 'prop', x: -110, y: 150, n: 'box', s: 1.8, label: '装着九只真蟾的灵兽袋' },
        { t: 'prop', x: -20,  y: 160, n: 'bowl', s: 1.6, label: '一碗蟾血' },
        { t: 'say', li: [3], label: '一甲子，够推到第七层' },
        { t: 'prop', clear: true, label: '蛙与血都收起来' },
        { t: 'walk', who: 'hanli', to: [30, 118], speed: 50, dur: 1.3, label: '走到石床前' },
        { t: 'prop', x: -60, y: 132, n: 'sword', s: 1.2, label: '青竹蜂云剑·一' },
        { t: 'prop', x: 40,  y: 142, n: 'sword', s: 1.2, label: '青竹蜂云剑·二' },
        { t: 'say', li: [4], label: '一口一口熔进骨头里' },
        { t: 'zone', name: '青竹蜂云剑阵', show: true, lit: 0.55, label: '七十二口剑在身周铺开' },
        { t: 'act', who: 'hanli', anim: 'refine', dir: 1, dur: 1.8, hold: true, label: '就着石灯炼剑' },
        { t: 'prop', clear: true, label: '剑都化进体内' },
        { t: 'zone', name: '青竹蜂云剑阵', lit: 0.24, label: '剑阵收进骨里' },
        { t: 'zone', name: '山腹无光', a: 0.34, label: '不知过了多少年' },
        { t: 'say', li: [5], label: '三次撞瓶颈，三次退回来' },
        { t: 'act', who: 'hanli', anim: 'writhe', dir: 1, dur: 1.2, label: '第三次冲关又退回来' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    tianpeng: {
      canon: '原著灵界篇（他借风雷翅上那根鲲鹏真羽的气息混进天鹏圣地外围，真羽自亮，'
        + '惊动了被封印的鲲鹏灵魂，身份被天鹏族大长老金悦识破；交易是冒充圣子替天鹏族'
        + '去地渊走一趟。地渊底下没有光，豹麟兽伏在石上吞寒气；试炼尽头金悦把一滴真血、'
        + '一枚舍利与《惊蛰十二诀》交到他手上）。开场十句直接读 MAP_STORIES.tianpeng。',
      title: '天鹏圣地 · 地渊',
      opaque: '#5a6672',
      tone: 'day',
      zones: TP_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 天鹏族卫士：站在石阶上看着这个「圣子」
        { id: 'guard',  x: 130,  y: 114, dir: -1, spr: 'qingyi', scale: 2.22, show: true },
        // 大长老金悦：识破身份的那一位
        { id: 'jinyue', x: 25,   y: 112, dir: -1, spr: 'nvxiu', scale: 2.26, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天鹏圣地 · 外围' },
        { t: 'weather', kind: 'clear', speed: 1, label: '圣地外围' },
        { t: 'say', li: [0], label: '借真羽的气息混进圣地' },
        { t: 'act', who: 'hanli', anim: 'sneak', dir: 1, dur: 1.1, label: '贴着石阶往里走' },
        { t: 'say', li: [1], label: '只差一层窗户纸' },
        { t: 'zone', name: '封印金影', show: true, a: 0.42, label: '翅上的真羽自己亮了' },
        { t: 'say', li: [2], label: '圣地深处睁开一只眼' },
        { t: 'actor', who: 'jinyue', show: true, x: 25, y: 112, dir: -1, label: '金悦从石柱后出来' },
        { t: 'act', who: 'jinyue', anim: 'point', dir: -1, dur: 0.9, label: '金悦指着他' },
        { t: 'say', li: [3], label: '你不是天鹏族的人' },
        { t: 'say', li: [4], label: '瞒不住' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立沉肩戒备' },
        { t: 'zone', name: '封印金影', a: 0.24, label: '金影收进圣地深处' },
        { t: 'say', li: [5], label: '冒充圣子，替我族去地渊走一趟' },
        { t: 'say', li: [6], label: '地渊，天鹏族的坟场' },
        { t: 'tone', v: 'dusk', label: '转场 · 地渊' },
        { t: 'zone', name: '圣地石台', show: false, label: '圣地退到身后' },
        { t: 'zone', name: '圣地石阶', show: false, label: '石阶到底了' },
        { t: 'zone', name: '圣地巨岩·左', show: false, label: '巨岩不见' },
        { t: 'zone', name: '圣地巨岩·右', show: false, label: '巨岩不见' },
        { t: 'zone', name: '天鹏石柱·左', show: false, label: '石柱不见' },
        { t: 'zone', name: '天鹏石柱·右', show: false, label: '石柱不见' },
        { t: 'zone', name: '圣地石碑', show: false, label: '石碑不见' },
        { t: 'zone', name: '圣地石灯·左', show: false, label: '石灯灭' },
        { t: 'zone', name: '圣地石灯·右', show: false, label: '石灯灭' },
        { t: 'zone', name: '天鹏族旗', show: false, label: '旗子不见' },
        { t: 'zone', name: '圣地云气', a: 0, label: '云气散尽' },
        { t: 'zone', name: '圣地压光', a: 0, label: '天光被地底吃掉' },
        { t: 'zone', name: '地渊穹顶', show: true, label: '地渊穹顶' },
        { t: 'zone', name: '地渊石地', show: true, label: '地渊石地' },
        { t: 'zone', name: '地渊碎石·左', show: true, label: '石上堆着碎骨与乱石' },
        { t: 'zone', name: '地渊碎石·右', show: true, label: '另一堆碎石' },
        { t: 'zone', name: '地渊石灯·左', show: true, label: '地底亮起一盏冷灯' },
        { t: 'zone', name: '地渊石灯·右', show: true, label: '另一盏也亮了' },
        { t: 'zone', name: '地渊阴寒', a: 0.22, label: '阴寒从脚底漫上来' },
        { t: 'actor', who: 'guard', show: false, label: '卫士留在圣地石阶上' },
        { t: 'walk', who: 'hanli', to: [-60, 118], speed: 50, dur: 1.3, label: '往地渊深处走' },
        { t: 'zone', name: '豹麟兽', show: true, a: 0.45, label: '豹麟兽伏在石上吞寒气' },
        { t: 'say', li: [7], label: '地渊底下没有光' },
        { t: 'zone', name: '豹麟兽', a: 0.18, label: '它让开一条路' },
        { t: 'act', who: 'jinyue', anim: 'lift', dir: -1, dur: 1.0, label: '金悦把东西按在他掌心' },
        { t: 'prop', who: 'hanli',  n: 'pill', hand: 1, s: 1.3, tint: 'pink', label: '一滴鲲鹏真血' },
        { t: 'prop', who: 'jinyue', n: 'jade', hand: 1, s: 1.2, label: '一枚舍利' },
        { t: 'prop', who: 'jinyue', n: 'map',  hand: 1, s: 1.1, label: '一卷《惊蛰十二诀》' },
        { t: 'say', li: [8], label: '真血、舍利、惊蛰十二诀' },
        { t: 'act', who: 'hanli', anim: 'refine', dir: 1, dur: 1.6, hold: true, label: '真血化开' },
        { t: 'say', li: [9], label: '化神后期那道瓶颈裂了一缝' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头收到他胸前' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    tianpeng_out: {
      canon: '原著灵界篇（真血化开，他胸前浮起一尊巨鹏法相，翼展遮住半个地渊；'
        + '出地渊时妖王木青正等在谷口，它没动手，只把玩着手里一截金雷竹，'
        + '只说了一句「跟我走一趟」；打不过，他便跟着走，看它要去哪）。'
        + '收尾五句直接读 MAP_STORIES.tianpeng_out。',
      title: '地渊 · 木青',
      opaque: '#1a2028',
      tone: 'cave',
      zones: TPO_ZONES,
      actors: [
        { id: 'hanli',  x: -100, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 妖王木青：树皮色的妖王，手里一截金雷竹
        { id: 'muqing', x: 250,  y: 116, dir: -1, spr: 'woodling', scale: 2.45, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '地渊 · 真血化开' },
        { t: 'zone', name: '巨鹏法相', show: true, a: 0.90, label: '胸前浮起一尊巨鹏法相' },
        { t: 'zone', name: '法相金光', show: true, a: 0.20, label: '金光撑开半个地渊' },
        { t: 'say', li: [0], label: '翼展遮住半个地渊' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 1.1, label: '他抬眼看那尊法相' },
        { t: 'say', li: [1], label: '变的是形，借的是真灵的天赋' },
        { t: 'zone', name: '巨鹏法相', a: 0.20, label: '法相收进体内' },
        { t: 'zone', name: '法相金光', a: 0.06, label: '金光也收进骨里' },
        { t: 'walk', who: 'hanli', to: [-40, 118], speed: 50, dur: 1.3, label: '出地渊' },
        { t: 'actor', who: 'muqing', show: true, x: 250, y: 116, dir: -1, label: '妖王木青等在谷口' },
        { t: 'walk', who: 'muqing', to: [140, 116], speed: 46, dur: 1.2, label: '它走过来' },
        { t: 'zone', name: '木青手里的金雷竹', show: true, label: '手里把玩着一截金雷竹' },
        { t: 'say', li: [2], label: '它没动手' },
        { t: 'say', li: [3], label: '跟我走一趟' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: -1, dur: 0.9, label: '韩立没有动' },
        { t: 'say', li: [4], label: '打不过，那就跟着走' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: -1, dur: 1.0, label: '他跟了上去' },
        { t: 'walk', who: 'hanli', to: [80, 118], speed: 46, dur: 1.2, label: '两人一前一后出谷' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    minghe: {
      canon: '原著灵界篇（木青要去的是冥河；河上没有船，只有一层浮着的黑雾，雾里伸着手。'
        + '元瑶在雾边等他，说清脱身的法子：破禁、取物、布转轮聚阴阵，一步都不能错。'
        + '禁制一层层破开，冥河水翻上来把追兵隔在岸那边；阵成，四合体老妖下的印记'
        + '像烧红的针被抽出去。黑雾一卷，再睁眼是青元子的石室，架上全是药）。'
        + '开场九句直接读 MAP_STORIES.minghe。',
      title: '冥河之地 · 转轮聚阴阵',
      opaque: '#2a3038',
      tone: 'cave',
      zones: MH_ZONES,
      actors: [
        { id: 'hanli',   x: -180, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 元瑶：在雾边等他的那一个
        { id: 'yuanyao', x: 20,   y: 116, dir: -1, spr: 'yuanyao', scale: 2.26, show: false },
        // 雾里伸出来的手：两道贴地的影子
        { id: 'ghost1',  x: -300, y: 104, dir: 1,  spr: 'assassin', scale: 2.10, show: false },
        { id: 'ghost2',  x: 120,  y: 100, dir: -1, spr: 'assassin', scale: 2.05, show: false },
        // 青元子：半透明的人影，坐在药架后
        { id: 'qingyuan', x: 60,  y: 112, dir: -1, spr: 'hermit', scale: 2.30, show: false, ghost: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '地渊 · 冥河' },
        { t: 'weather', kind: 'mist', speed: 0.90, label: '河上浮着黑雾' },
        { t: 'say', li: [0], label: '河上没有船' },
        { t: 'zone', name: '冥河黑雾', a: 0.58, label: '雾贴着水皮压过来' },
        { t: 'actor', who: 'ghost1', show: true, x: -300, y: 104, dir: 1, label: '雾里伸出一只手' },
        { t: 'actor', who: 'ghost2', show: true, x: 120, y: 100, dir: -1, label: '另一侧也有' },
        { t: 'say', li: [1], label: '谁都揣着自己的算盘' },
        { t: 'actor', who: 'yuanyao', show: true, x: 20, y: 116, dir: -1, label: '元瑶在雾边等他' },
        { t: 'act', who: 'yuanyao', anim: 'bow', dir: -1, dur: 0.9, label: '她把脱身的法子低声说了一遍' },
        { t: 'say', li: [2], label: '破禁、取物、布阵，一步都不能错' },
        { t: 'walk', who: 'hanli', to: [-120, 118], speed: 50, dur: 1.2, label: '往禁制那边走' },
        { t: 'zone', name: '冥河禁制石门', show: true, label: '河底立着一道禁制石门' },
        { t: 'say', li: [3], label: '转轮聚阴阵' },
        { t: 'zone', name: '冥河禁制石门', broken: true, label: '禁制一层层破开' },
        { t: 'prop', x: 150, y: 96, n: 'jade', s: 1.2, label: '禁里的东西到手' },
        { t: 'say', li: [4], label: '冥河水翻上来，把追兵隔在岸那边' },
        { t: 'zone', name: '转轮聚阴阵', show: true, lit: 0.35, label: '阵纹从他脚底铺开' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.2, label: '双手结印' },
        { t: 'say', li: [5], label: '阵光起时，印记被抽出去' },
        { t: 'zone', name: '转轮聚阴阵', lit: 1, label: '整座阵全亮' },
        { t: 'zone', name: '印记拔除', show: true, a: 0.65, label: '身上的印记浮出来' },
        { t: 'act', who: 'hanli', anim: 'writhe', dir: 1, dur: 1.2, label: '像一根烧红的针被抽走' },
        { t: 'say', li: [6], label: '成了。走。' },
        { t: 'zone', name: '冥河黑雾', a: 1, label: '黑雾忽然一卷' },
        { t: 'actor', who: 'yuanyao', show: false, label: '元瑶还留在雾边' },
        { t: 'actor', who: 'ghost1', show: false, label: '雾里的手隐去' },
        { t: 'actor', who: 'ghost2', show: false, label: '另一只也隐去' },
        { t: 'zone', name: '冥河黑水', show: false, label: '河不见了' },
        { t: 'zone', name: '冥河石岸', show: false, label: '石岸不见了' },
        { t: 'zone', name: '岸边断石·左', show: false, label: '断石隐去' },
        { t: 'zone', name: '岸边断石·右', show: false, label: '断石隐去' },
        { t: 'zone', name: '冥河古碑', show: false, label: '古碑隐去' },
        { t: 'zone', name: '岸边枯苇', show: false, label: '枯苇隐去' },
        { t: 'zone', name: '冥河禁制石门', show: false, label: '石门隐去' },
        { t: 'zone', name: '转轮聚阴阵', show: false, label: '阵光隐去' },
        { t: 'zone', name: '印记拔除', show: false, label: '印记散尽' },
        { t: 'zone', name: '冥河黑雾', a: 0, label: '黑雾散开' },
        { t: 'zone', name: '岸边阴气', a: 0, label: '阴气散了' },
        { t: 'zone', name: '石室穹顶', show: true, label: '再睁眼是一间石室' },
        { t: 'zone', name: '石室石地', show: true, label: '脚下是石室地面' },
        { t: 'zone', name: '药架·左', show: true, label: '架上全是药' },
        { t: 'zone', name: '药架·右', show: true, label: '另一排药架' },
        { t: 'zone', name: '石室石灯·左', show: true, label: '石灯·左' },
        { t: 'zone', name: '石室石灯·右', show: true, label: '石灯·右' },
        { t: 'zone', name: '河面无光', a: 0, label: '河上的黑气退尽' },
        { t: 'say', li: [7], label: '黑雾一卷，再睁眼是石室' },
        { t: 'actor', who: 'qingyuan', show: true, x: 60, y: 112, dir: -1, label: '药架后坐着一个半透明的人影' },
        { t: 'say', li: [8], label: '能从冥河爬出来的，不多' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头收到药架上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    heiyin: {
      canon: '原著灵界篇（黑隐山脉的风里有铁腥味，这片半岛他住了百年，山腹里埋着金雷竹；'
        + '种剑百年等的就是今日，储物袋里那枚棍状果实自行飞起，墨绿纹路一层层亮；'
        + '山外天色忽然压低，血云从四面聚来，云里翻着妖兽、异族、飞灵人的影子；'
        + '血云中央浮出一枚血色符文，照着果实顶门压下来）。'
        + '开场七句直接读 MAP_STORIES.heiyin。',
      title: '黑隐山脉 · 玄天果实',
      opaque: '#5a6258',
      tone: 'day',
      zones: HY_ZONES,
      actors: [
        { id: 'hanli', x: -120, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '黑隐山脉 · 山头' },
        { t: 'weather', kind: 'clear', speed: 1, label: '风里有铁腥味' },
        { t: 'say', li: [0], label: '这片半岛他住了百年' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '他往山腹看了一眼' },
        { t: 'say', li: [1], label: '种剑百年，等的就是今日' },
        { t: 'zone', name: '玄天果实光', show: true, a: 0.45, label: '果实自行飞起' },
        { t: 'prop', x: 20, y: 40, n: 'ore', s: 2.2, label: '悬在半空的果实' },
        { t: 'say', li: [2], label: '果皮上的墨绿纹路一层层亮起来' },
        { t: 'act', who: 'hanli', anim: 'point', dir: 1, dur: 0.9, label: '韩立抬手' },
        { t: 'say', li: [3], label: '绿液催了几百年' },
        { t: 'zone', name: '玄天果实光', a: 0.70, label: '果实的光压不住' },
        { t: 'say', li: [4], label: '血色云气从四面聚来' },
        { t: 'zone', name: '血云', show: true, a: 0.20, label: '天上压低一片血云' },
        { t: 'zone', name: '山头压光', a: 0.30, label: '山头暗下来' },
        { t: 'say', li: [5], label: '血祭' },
        { t: 'zone', name: '血云', a: 0.34, label: '云里翻着扭曲的影子' },
        { t: 'zone', name: '灵脉剑阵', lit: 0.55, label: '山腹里的剑阵跟着亮' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立挡在果实前' },
        { t: 'say', li: [6], label: '血色符文照着果实顶门压来' },
        { t: 'zone', name: '血云', a: 0.48, label: '符文压到顶门' },
        { t: 'zone', name: '玄天果实光', a: 1, label: '果实亮到极处' },
        { t: 'cam', dx: 12, dy: -8, dur: 1.0, label: '镜头压向果实' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    heiyin_out: {
      canon: '原著灵界篇（符文碎成血雾，果实已不在原处，只剩一柄巴掌长的小剑，剑身无光；'
        + '玄天斩灵剑自己认了主；远处的血云还在聚，更多影子从海里、从天上赶来；'
        + '他一步踏空，身后裂开一道空间缝隙，再睁眼时风里全是咸味）。'
        + '收尾五句直接读 MAP_STORIES.heiyin_out。',
      title: '黑隐山脉 · 玄天斩灵剑',
      opaque: '#3c4038',
      tone: 'dusk',
      zones: HY_ZONES,
      actors: [
        { id: 'hanli', x: -100, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '血雾散处' },
        { t: 'zone', name: '血云', a: 0.18, label: '血雾还在飘' },
        { t: 'say', li: [0], label: '果实已不在原处' },
        { t: 'zone', name: '玄天果实光', show: false, label: '果实的光灭了' },
        { t: 'prop', x: -20, y: 120, n: 'sword', s: 1.4, label: '巴掌长的小剑，剑身无光' },
        { t: 'say', li: [1], label: '玄天斩灵剑，它自己认了主' },
        { t: 'walk', who: 'hanli', to: [-40, 118], speed: 46, dur: 1.2, label: '他走过去' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 1.0, label: '把小剑拾在掌心' },
        { t: 'say', li: [2], label: '远处的血云还在聚' },
        { t: 'zone', name: '血云', a: 0.34, label: '更多影子从海里赶来' },
        { t: 'say', li: [3], label: '这剑一现世，灵界就没有我站的地方' },
        { t: 'zone', name: '山头压光', a: 0.46, label: '四面都是影子' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: -1, dur: 0.9, label: '他退了半步' },
        { t: 'say', li: [4], label: '他一步踏空' },
        { t: 'zone', name: '血云', a: 0.60, label: '身后裂开一道缝' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    shisan: {
      canon: '原著灵界篇（火瑚群岛的传送阵把他送到雷鸣大陆，进天云城；十三族的旗子插满城头，'
        + '街上从灵药卖到傀儡；旧货摊最里头压着一件破损的天外魔甲，摊主说买得起也没人修得起；'
        + '夜里客栈窗外，街对面站着被夺舍的向之礼，朝他一笑便走进人群；'
        + '怀里那枚刚收来的旧令牌忽然发烫——广寒令）。'
        + '开场九句直接读 MAP_STORIES.shisan。',
      title: '天云城 · 广寒令',
      opaque: '#4a4e56',
      tone: 'dusk',
      zones: SS_ZONES,
      actors: [
        { id: 'hanli', x: -120, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 旧货摊的摊主：天外魔甲就压在他摊子最里头
        { id: 'tan',   x: 35,   y: 118, dir: 1,  spr: 'mo',     scale: 2.20, show: true },
        // 向之礼：人界那个向之礼的壳子，里头换了人
        { id: 'xiangzhili', x: 150, y: 112, dir: -1, spr: 'xiangzhili', scale: 2.26, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '雷鸣大陆 · 天云城' },
        { t: 'weather', kind: 'clear', speed: 1, label: '城头插满十三族的旗' },
        { t: 'say', li: [0], label: '天云城比天渊城还挤' },
        { t: 'cam', dx: 10, dy: -4, dur: 1.0, label: '镜头扫过城头' },
        { t: 'say', li: [1], label: '不问出身，只问灵石' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立看向旧货摊' },
        { t: 'walk', who: 'hanli', to: [-40, 118], speed: 52, dur: 1.4, label: '走到旧货摊前' },
        { t: 'zone', name: '魔甲微光', show: true, a: 0.35, label: '摊底透出一点亮' },
        { t: 'prop', x: 100, y: 30, n: 'ore', s: 1.5, label: '甲片似的东西' },
        { t: 'say', li: [2], label: '一件甲片似的东西在发光' },
        { t: 'act', who: 'tan', anim: 'point', dir: -1, dur: 0.9, label: '摊主抬手指了指' },
        { t: 'say', li: [3], label: '天外魔甲，破损的' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立盯着那片甲' },
        { t: 'say', li: [4], label: '这东西在灵界不算买卖，算机缘' },
        { t: 'prop', clear: true, label: '甲片收进储物袋' },
        { t: 'zone', name: '魔甲微光', show: false, label: '摊底的光灭了' },
        { t: 'walk', who: 'hanli', to: [-110, 118], speed: 50, dur: 1.2, label: '他退回客栈檐下' },
        { t: 'zone', name: '天云城的夜', show: true, a: 0.30, label: '天黑了' },
        { t: 'tone', v: 'night', label: '夜色压下来' },
        { t: 'say', li: [5], label: '夜里他推开客栈的窗' },
        { t: 'actor', who: 'xiangzhili', show: true, x: 150, y: 112, dir: -1, label: '街对面站着一个人' },
        { t: 'say', li: [6], label: '向之礼。可这具身子，不是他的了' },
        { t: 'act', who: 'xiangzhili', anim: 'bow', dir: -1, dur: 0.9, label: '那人朝他笑了笑' },
        { t: 'say', li: [7], label: '转身走进人群' },
        { t: 'actor', who: 'xiangzhili', show: false, label: '那人没入人群' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 0.9, label: '怀里那枚旧令牌烫了一下' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 0.9, label: '他把令牌取在手里' },
        { t: 'say', li: [8], label: '广寒令。原来是这么用的' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到令牌上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    mojin: {
      canon: '原著灵界篇（入魔金山脉，山石发黑、石缝冒紫气，越往里走兽吼越少——都被一样东西压住了；'
        + '山坳里站起一头合体级魔猿，肩高数丈，怀里抱着半截玄天残刃（乃宝花圣祖自爆的如意刃碎片被盗走）；'
        + '魔猿捶胸，满山紫气都往它身上收；山岳巨猿真血就在这一头身上）。'
        + '开场六句直接读 MAP_STORIES.mojin。',
      title: '魔金山脉 · 合体魔猿',
      opaque: '#241c28',
      tone: 'dusk',
      zones: MJ_ZONES,
      actors: [
        { id: 'hanli',  x: -150, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        // 合体级魔猿：肩高数丈，比人高出两头还多
        { id: 'moyuan', x: 120,  y: 112, dir: -1, spr: 'moyuanbeast', scale: 4.60, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '魔金山脉 · 山道' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '石缝里往外冒紫气' },
        { t: 'say', li: [0], label: '山是黑的，兽吼越往里越少' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头往山坳里推' },
        { t: 'say', li: [1], label: '整座山脉，只养得起一头' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立往山坳看一眼' },
        { t: 'actor', who: 'moyuan', show: true, x: 120, y: 112, dir: -1, label: '山坳里站起一头魔猿' },
        { t: 'zone', name: '残刃幽光', show: true, a: 0.45, label: '它怀里那截断刃泛着幽光' },
        { t: 'prop', who: 'moyuan', n: 'sword', hand: 1, s: 1.4, label: '怀里抱着一截断刃' },
        { t: 'say', li: [2], label: '肩高数丈，怀里抱着一截断刃' },
        { t: 'act', who: 'moyuan', anim: 'fist', dir: -1, dur: 0.9, label: '魔猿捶胸' },
        { t: 'say', li: [3], label: '那截残刃，不是它该有的东西' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立横剑在手' },
        { t: 'zone', name: '山缝紫气', a: 0.28, label: '满山的紫气往它身上收' },
        { t: 'say', li: [4], label: '魔猿捶了一下胸口' },
        { t: 'act', who: 'moyuan', anim: 'fist', dir: -1, dur: 0.9, label: '又捶了一下' },
        { t: 'zone', name: '残刃幽光', a: 0.72, label: '刃口的幽光压不住' },
        { t: 'say', li: [5], label: '山岳巨猿的真血。这一趟，值' },
        { t: 'walk', who: 'hanli', to: [-120, 118], speed: 46, dur: 1.2, label: '他往前踏了一步' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向山坳' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    mojin_out: {
      canon: '原著灵界篇（魔猿倒下，怀里那截玄天残刃叮的一声落地，紫气散尽，一滴赤金色的'
        + '山岳巨猿真血浮在半空；他伸手去拿残刃，指尖刚碰到，刃身忽然自己颤起来；'
        + '山脉另一头紫气重新聚起，像有人在那里睁开了眼——宝花由此醒来）。'
        + '收尾五句直接读 MAP_STORIES.mojin_out。',
      title: '魔金山脉 · 玄天残刃',
      opaque: '#1e1824',
      tone: 'dusk',
      zones: MJ_ZONES,
      actors: [
        { id: 'hanli',  x: -140, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'moyuan', x: 120,  y: 112, dir: -1, spr: 'moyuanbeast', scale: 4.60, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '魔金山脉 · 山坳' },
        { t: 'weather', kind: 'mist', speed: 0.84, label: '紫气还浮在山坳里' },
        { t: 'say', li: [0], label: '魔猿倒下时，残刃叮的一声落地' },
        { t: 'act', who: 'moyuan', anim: 'fall', dir: -1, dur: 1.2, hold: true, label: '魔猿栽进碎石里' },
        { t: 'actor', who: 'moyuan', rot: 1.5, label: '魔猿横倒在碎石里' },
        { t: 'zone', name: '残刃幽光', show: false, label: '怀里的幽光脱了手' },
        { t: 'prop', clear: true, label: '断刃脱手' },
        { t: 'prop', x: 60, y: 150, n: 'sword', s: 2.0, label: '残刃落在地上' },
        { t: 'zone', name: '残刃幽光', show: true, a: 0.38, label: '刃身还泛着幽光' },
        { t: 'say', li: [1], label: '山岳巨猿的真血。玄天残刃' },
        { t: 'zone', name: '山缝紫气', a: 0.08, label: '满山的紫气散尽' },
        { t: 'prop', x: 20, y: 70, n: 'pill', s: 1.8, label: '一滴赤金色的血浮在半空' },
        { t: 'say', li: [2], label: '他伸手去拿残刃' },
        { t: 'walk', who: 'hanli', to: [0, 118], speed: 48, dur: 1.2, label: '走到残刃前' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 0.9, label: '伸手去拿' },
        { t: 'say', li: [3], label: '指尖刚碰到，刃身自己颤了起来' },
        { t: 'zone', name: '残刃幽光', a: 0.75, label: '刃身自己颤起来' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: -1, dur: 0.9, label: '他退了半步' },
        { t: 'say', li: [4], label: '山脉另一头，紫气重新聚起' },
        { t: 'zone', name: '山缝紫气', a: 0.32, label: '紫气从山那头重新浮起' },
        { t: 'zone', name: '山头紫气', show: true, a: 0.32, label: '像有人在那里睁开了眼' },
        { t: 'cam', dx: -10, dy: -6, dur: 1.0, label: '镜头甩向山脉另一头' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    guanghan: {
      canon: '原著灵界篇（持广寒令入广寒界，寒气三千年不散，走了半里眉毛就结霜；'
        + '寒玉台前一具青铜色的通灵傀儡缓缓站起，关节干涩作响，还有神智；'
        + '它说过了这一关，界里的东西随你搬；寒气骤紧，傀儡双眼亮起两点幽蓝）。'
        + '开场七句直接读 MAP_STORIES.guanghan。',
      title: '广寒界 · 通灵傀儡',
      opaque: '#2c3a46',
      tone: 'cave',
      zones: GH_ZONES,
      actors: [
        { id: 'hanli',    x: -140, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        // 通灵傀儡：青铜色，比人高出一头，立在寒玉台前
        { id: 'guanghan', x: 60,   y: 110, dir: -1, spr: 'guanghan', scale: 4.20, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '广寒界 · 界门内' },
        { t: 'weather', kind: 'snow', speed: 0.90, label: '寒气不是冷，是往骨头缝里钻' },
        { t: 'say', li: [0], label: '走了半里，眉毛上已结了霜' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过冰穹' },
        { t: 'say', li: [1], label: '三千年不散的寒气' },
        { t: 'walk', who: 'hanli', to: [-60, 118], speed: 48, dur: 1.4, label: '他往寒玉台走' },
        { t: 'zone', name: '傀儡幽蓝', show: true, a: 0.35, label: '寒玉台前亮起一点幽蓝' },
        { t: 'actor', who: 'guanghan', show: true, x: 60, y: 110, dir: -1, label: '青铜傀儡缓缓站起' },
        { t: 'say', li: [2], label: '关节转动时发出干涩的响声' },
        { t: 'say', li: [3], label: '又有人持令而来' },
        { t: 'act', who: 'guanghan', anim: 'gaze', dir: -1, dur: 0.9, label: '傀儡抬眼' },
        { t: 'say', li: [4], label: '它还有神智' },
        { t: 'zone', name: '傀儡幽蓝', a: 0.62, label: '寒气骤然收紧' },
        { t: 'say', li: [5], label: '过了我这一关，界里的东西随你搬' },
        { t: 'zone', name: '界中寒气', a: 0.34, label: '满界的寒气压下来' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立横剑在手' },
        { t: 'say', li: [6], label: '青铜傀儡的双眼亮起两点幽蓝' },
        { t: 'zone', name: '傀儡幽蓝', a: 0.85, label: '两点幽蓝亮到极处' },
        { t: 'cam', dx: 6, dy: -4, dur: 1.0, label: '镜头压向寒玉台' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    guanghan_out: {
      canon: '原著灵界篇（傀儡碎了，最后一缕神智散在寒气里；殿后是满界的灵药，'
        + '玉台上躺着一枚万妙丹；他在寒玉台上坐了三年，把太乙青山与两卷炼神诀一并收了，'
        + '出关时本体与第二元婴一齐立到炼虚后期巅峰；跨大陆传送阵在白光里亮起，'
        + '阵的另一头是风元大陆）。收尾五句直接读 MAP_STORIES.guanghan_out。',
      title: '广寒界 · 万妙丹',
      opaque: '#2a3844',
      tone: 'cave',
      zones: GH_ZONES,
      actors: [
        { id: 'hanli',    x: -140, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'guanghan', x: 60,   y: 110, dir: -1, spr: 'guanghan', scale: 4.20, rot: 1.5, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '寒玉台前' },
        { t: 'weather', kind: 'snow', speed: 0.86, label: '寒气还没散' },
        { t: 'say', li: [0], label: '傀儡碎了，最后一缕神智散在寒气里' },
        { t: 'zone', name: '傀儡幽蓝', a: 0.14, label: '幽蓝只剩一点余烬' },
        { t: 'prop', clear: true, label: '台前的碎屑扫开' },
        { t: 'prop', x: 20, y: 150, n: 'stone', s: 1.4, label: '傀儡的碎片·一' },
        { t: 'prop', x: 80, y: 162, n: 'stone', s: 1.1, label: '傀儡的碎片·二' },
        { t: 'say', li: [1], label: '万妙丹。太乙青山。还有那两卷炼神诀' },
        { t: 'zone', name: '药架·左', show: true, label: '殿后一排药架' },
        { t: 'zone', name: '药架·右', show: true, label: '另一排药架' },
        { t: 'prop', x: 40, y: 40, n: 'pill', s: 1.6, label: '玉台上躺着一枚万妙丹' },
        { t: 'walk', who: 'hanli', to: [0, 48], speed: 48, dur: 1.2, label: '他走上寒玉台' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 0.9, label: '把万妙丹拾在掌心' },
        { t: 'say', li: [2], label: '他在寒玉台上坐了三年' },
        { t: 'prop', clear: true, label: '丹药与碎片都收起来' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 2.0, hold: true, label: '就着寒气闭关三年' },
        { t: 'say', li: [3], label: '炼虚后期。再往上一步是合体' },
        { t: 'zone', name: '药架·左', show: false, label: '界里的灵药都搬空了' },
        { t: 'zone', name: '药架·右', show: false, label: '另一排也空了' },
        { t: 'zone', name: '跨大陆传送阵', show: true, lit: 0.40, label: '跨大陆传送阵铺开' },
        { t: 'say', li: [4], label: '传送阵在白光里亮起' },
        { t: 'zone', name: '跨大陆传送阵', lit: 1, label: '整座阵全亮' },
        { t: 'zone', name: '传送白光', show: true, a: 0.65, label: '白光罩住他' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头抬向阵心' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    linghuang: {
      canon: '原著灵界篇（灵皇大比在圣岛擂场，四周插满百族的旗；台上没有规矩，只有胜负；'
        + '妖修先拿人族的名分开涮，擂主一道灵光直取面门）。'
        + '开场四句直接读 MAP_STORIES.linghuang。',
      title: '圣岛 · 灵皇大比',
      opaque: '#4a4c48',
      tone: 'day',
      zones: LH_ZONES,
      actors: [
        { id: 'hanli',     x: -150, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 妖修：台下先开涮的那一个
        { id: 'yaoxiu',    x: 40,   y: 112, dir: -1, spr: 'yecha', scale: 2.28, show: false },
        // 擂主·灵将：这一场打到 boss 身上的那位
        { id: 'lingjiang', x: 150,  y: 110, dir: -1, spr: 'neimen', scale: 2.90, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '圣岛 · 擂场' },
        { t: 'weather', kind: 'clear', speed: 1, label: '四周围着百族的旗' },
        { t: 'say', li: [0], label: '擂场四周围着百族的旗' },
        { t: 'cam', dx: 14, dy: -6, dur: 1.0, label: '镜头扫过看台' },
        { t: 'say', li: [1], label: '人族的名分，都是靠嘴争的' },
        { t: 'actor', who: 'yaoxiu', show: true, x: 40, y: 112, dir: -1, label: '妖修在台边开口' },
        { t: 'act', who: 'yaoxiu', anim: 'taunt', dir: -1, dur: 0.9, label: '妖修朝台上抬了抬下巴' },
        { t: 'say', li: [2], label: '台上只认胜负' },
        { t: 'actor', who: 'lingjiang', show: true, x: 150, y: 110, dir: -1, label: '擂主站上台心' },
        { t: 'zone', name: '灵光', show: true, a: 0.40, label: '一道灵光聚在擂主指间' },
        { t: 'say', li: [3], label: '擂主先动，一道灵光直取面门' },
        { t: 'act', who: 'lingjiang', anim: 'point', dir: -1, dur: 0.9, label: '擂主抬手一指' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立横剑挡下' },
        { t: 'walk', who: 'hanli', to: [-90, 118], speed: 52, dur: 1.2, label: '他踏上擂台' },
        { t: 'zone', name: '灵光', a: 0.72, label: '灵光直取面门' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向台心' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    linghuang_out: {
      canon: '原著灵界篇（擂主倒下，四周静了一瞬，接着压不住的议论声；'
        + '圣岛使者只说了四个字：名分，有了；他把剑收回鞘里，没看台下的旗）。'
        + '收尾四句直接读 MAP_STORIES.linghuang_out。',
      title: '圣岛 · 擂主已下',
      opaque: '#46484a',
      tone: 'day',
      zones: LH_ZONES,
      actors: [
        { id: 'hanli',     x: -90,  y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'lingjiang', x: 150,  y: 110, dir: -1, spr: 'neimen', scale: 2.90, rot: 1.5, show: true },
        { id: 'shizhe',    x: 30,   y: 112, dir: -1, spr: 'hermit', scale: 2.26, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '擂场 · 胜负已分' },
        { t: 'weather', kind: 'clear', speed: 1, label: '台上只剩他一个人站着' },
        { t: 'say', li: [0], label: '擂主倒下去的时候，四周静了一瞬' },
        { t: 'zone', name: '灵光', a: 0.12, label: '灵光散成一线' },
        { t: 'say', li: [1], label: '名分，有了' },
        { t: 'actor', who: 'shizhe', show: true, x: 30, y: 112, dir: -1, label: '圣岛使者上台' },
        { t: 'act', who: 'shizhe', anim: 'bow', dir: -1, dur: 0.9, label: '使者拱了拱手' },
        { t: 'say', li: [2], label: '名分这种东西，打出来比求来快' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 0.9, label: '他看向台下的旗' },
        { t: 'say', li: [3], label: '他把剑收回鞘里，没看台下的旗' },
        { t: 'actor', who: 'hanli', act: '', label: '收剑入鞘' },
        { t: 'zone', name: '灵光', show: false, label: '最后一点灵光灭尽' },
        { t: 'cam', dx: -10, dy: -6, dur: 1.0, label: '镜头退到看台上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    liangzu: {
      canon: '原著灵界篇（V10C1758《来客》/ C1759《邀请与灵皇大比》：刚进阶合体，'
        + '天渊城长老会与谷家前后脚上门；长老会差一席，谷家缺一个能上台的人；'
        + '名册上压着帖子，帖子底下还压着第三张——灵皇大比的请柬）。'
        + '开场七句直接读 MAP_STORIES.liangzu。',
      title: '天渊城 · 来客',
      opaque: '#4c4c48',
      tone: 'day',
      zones: LZ_ZONES,
      actors: [
        { id: 'hanli',  x: -120, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        // 谷长老：捧着长老会名册的那一位
        { id: 'guzhang', x: 60,  y: 112, dir: -1, spr: 'hermit', scale: 2.26, show: false },
        // 谷家使者：帖子在他手上
        { id: 'shizhe', x: 150, y: 114, dir: -1, spr: 'qingyi', scale: 2.22, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天渊城 · 东面石壁' },
        { t: 'weather', kind: 'clear', speed: 1, label: '洞府外来了两拨人' },
        { t: 'say', li: [0], label: '一拨捧着名册，一拨捧着帖子' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过石门' },
        { t: 'actor', who: 'guzhang', show: true, x: 60, y: 112, dir: -1, label: '谷长老先开口' },
        { t: 'say', li: [1], label: '长老会还差一席' },
        { t: 'act', who: 'guzhang', anim: 'bow', dir: -1, dur: 0.9, label: '谷长老拱了拱手' },
        { t: 'say', li: [2], label: '这城里的事，比荒原上的妖还难缠' },
        { t: 'say', li: [3], label: '在下一心求道，入不得会' },
        { t: 'actor', who: 'shizhe', show: true, x: 150, y: 114, dir: -1, label: '谷家使者上前一步' },
        { t: 'zone', name: '谷家旗', show: true, label: '石壁下展开一面谷家旗' },
        { t: 'zone', name: '长老会的名册箱', show: true, label: '名册箱搁在石阶上' },
        { t: 'say', li: [4], label: '真灵世家大典，谷家缺一个能上台的人' },
        { t: 'act', who: 'shizhe', anim: 'point', dir: -1, dur: 0.9, label: '使者把帖子递上来' },
        { t: 'say', li: [5], label: '帖子底下还压着第三张' },
        { t: 'prop', who: 'hanli', n: 'map', hand: 1, s: 1.0, label: '三张纸到了韩立手里' },
        { t: 'act', who: 'hanli', anim: 'read', dir: 1, dur: 1.1, label: '他低头看了一眼' },
        { t: 'say', li: [6], label: '合体之后的第一件事，原来是下山走动' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到请柬上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    jiuxian: {
      canon: '原著灵界篇（九仙山万宝大会，摊子从山脚排到半山，灵药、法宝、傀儡、妖丹都有；'
        + '海大少拦住他兜售；摊后蹲着为了一株草争价的少年，旁边是脸色发青的白果儿，'
        + '冰髓之体再拖三日就废；器灵子护着师姐；山那头还坐着一位天元圣皇）。'
        + '开场八句直接读 MAP_STORIES.jiuxian。',
      title: '九仙山 · 万宝大会',
      opaque: '#4e4a40',
      tone: 'day',
      zones: JX_ZONES,
      actors: [
        { id: 'hanli',      x: -160, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        // 海大少：一路追着喊「前辈留步」的那位
        { id: 'haidaishao', x: -20,  y: 110, dir: -1, spr: 'tongzi', scale: 2.22, show: false },
        // 白果儿：冰髓之体，脸色发青
        { id: 'baiguoer',   x: 70,   y: 128, dir: -1, spr: 'nvxiu',  scale: 2.16, rot: 1.5, show: false },
        // 器灵子：护着师姐的少年
        { id: 'qilingzi',   x: 120,  y: 112, dir: -1, spr: 'qingyi', scale: 2.20, show: false },
        // 天元圣皇：隔着人群看了一眼，没上前
        { id: 'shenghuang', x: 230,  y: 110, dir: -1, spr: 'hermit', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '九仙山 · 山脚' },
        { t: 'weather', kind: 'clear', speed: 1, label: '摊子从山脚排到半山' },
        { t: 'say', li: [0], label: '灵药、法宝、傀儡、妖丹，什么都有' },
        { t: 'cam', dx: 14, dy: -6, dur: 1.0, label: '镜头顺着摊子扫过去' },
        { t: 'actor', who: 'haidaishao', show: true, x: -20, y: 110, dir: -1, label: '海大少追上来' },
        { t: 'act', who: 'haidaishao', anim: 'taunt', dir: -1, dur: 0.9, label: '他扬了扬手里的东西' },
        { t: 'say', li: [1], label: '前辈！前辈留步' },
        { t: 'say', li: [2], label: '这句话，今天已经是第三次听见了' },
        { t: 'actor', who: 'baiguoer', show: true, x: 70, y: 128, dir: -1, label: '摊后躺着一个脸色发青的姑娘' },
        { t: 'actor', who: 'qilingzi', show: true, x: 120, y: 112, dir: -1, label: '少年蹲在摊后争价' },
        { t: 'say', li: [3], label: '摊后蹲着一个嘴硬的少年' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立往摊后看了一眼' },
        { t: 'walk', who: 'hanli', to: [-100, 118], speed: 52, dur: 1.3, label: '他往摊子那边走' },
        { t: 'say', li: [4], label: '冰髓之体' },
        { t: 'act', who: 'qilingzi', anim: 'guard', dir: -1, dur: 0.9, label: '器灵子挡在师姐身前' },
        { t: 'say', li: [5], label: '你、你做什么？她是我师姐' },
        { t: 'say', li: [6], label: '让开。我救她，不收钱' },
        { t: 'act', who: 'hanli', anim: 'palm', dir: 1, dur: 1.0, label: '韩立抬手按向姑娘腕脉' },
        { t: 'actor', who: 'shenghuang', show: true, x: 250, y: 110, dir: -1, label: '山那头还坐着一位天元圣皇' },
        { t: 'say', li: [7], label: '他隔着人群看了一眼，没上前' },
        { t: 'cam', dx: 6, dy: -4, dur: 1.0, label: '镜头收到摊后' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    heiyu: {
      canon: '原著灵界篇（V10C1811–C1812：黑域没有城，只有一片石屋，交换会不看修为只看货；'
        + '黑域自有压制神念的禁制，韩立进场前又换了一副面孔、施法遮住身形；'
        + '台上有齐天锣、聚灵桩、万森法盘；秦氏姐妹用一袋天狐族材料换走齐天锣；'
        + '散场时有人低声提起冰凤的下落）。开场八句直接读 MAP_STORIES.heiyu。',
      title: '黑域 · 交换会',
      opaque: '#2c2830',
      tone: 'day',
      zones: HYU_ZONES,
      actors: [
        { id: 'hanli', x: -150, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 秦氏姐妹：推一袋天狐族材料上台换锣的两位
        { id: 'qin1',  x: 90,   y: 112, dir: -1, spr: 'nvxiu', scale: 2.20, show: false },
        { id: 'qin2',  x: 140,  y: 114, dir: -1, spr: 'nvxiu', scale: 2.16, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '黑域 · 石屋' },
        { t: 'weather', kind: 'clear', speed: 1, label: '一片石屋，没有城' },
        { t: 'say', li: [0], label: '交换会不看修为，只看货' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过交换台' },
        { t: 'say', li: [1], label: '换了一副面孔，又施法遮住身形' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.2, label: '韩立抬手遮住身形' },
        { t: 'say', li: [2], label: '齐天锣、聚灵桩、万森法盘' },
        { t: 'prop', x: -20, y: 70, n: 'ring', s: 1.8, label: '台上摆着一面铜锣' },
        { t: 'zone', name: '齐天锣雷音', show: true, a: 0.45, label: '铜锈里还压着雷音' },
        { t: 'say', li: [3], label: '台角抬上一面齐天锣' },
        { t: 'say', li: [4], label: '锣身上的雷纹是真的' },
        { t: 'actor', who: 'qin1', show: true, x: 90, y: 112, dir: -1, label: '秦氏姐妹上前' },
        { t: 'actor', who: 'qin2', show: true, x: 140, y: 114, dir: -1, label: '姐姐在前，师妹在后' },
        { t: 'act', who: 'qin1', anim: 'bow', dir: -1, dur: 0.9, label: '把一袋天狐族材料推上台' },
        { t: 'say', li: [5], label: '一袋天狐族材料，换走了它' },
        { t: 'prop', clear: true, label: '齐天锣被换走' },
        { t: 'zone', name: '齐天锣雷音', show: false, label: '台上的雷音灭了' },
        { t: 'actor', who: 'qin1', show: false, label: '秦氏姐妹先离场' },
        { t: 'actor', who: 'qin2', show: false, label: '师妹跟着走' },
        { t: 'say', li: [6], label: '散场时，有人低声提了一句冰凤的下落' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 0.9, label: '韩立往声音那头看了一眼' },
        { t: 'say', li: [7], label: '冰凤的下落……记下' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到空台上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    longjia: {
      canon: '原著灵界篇（陇家祖地的护山大阵被撕开一道口子，阵里祭坛捆着器灵子，'
        + '陇家要拿他的血开坛；坛后站起来须发皆白的陇家老祖，巨猿真身，气息比山还沉；'
        + '一个合体初期闯进祖地，老祖只当是送上门来）。'
        + '开场六句直接读 MAP_STORIES.longjia。',
      title: '陇家祖地 · 血祭石坛',
      opaque: '#2e2834',
      tone: 'dusk',
      zones: LJ_ZONES,
      actors: [
        { id: 'hanli',    x: -150, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        // 器灵子：被捆在血祭石坛上
        { id: 'qilingzi', x: 0,    y: 10,  dir: 1,  spr: 'qingyi', scale: 2.10, show: false },
        // 陇家老祖：巨猿真身，须发皆白
        { id: 'ljboss',   x: 130,  y: 112, dir: -1, spr: 'longjia', scale: 3.40, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '陇家祖地 · 阵口' },
        { t: 'weather', kind: 'clear', speed: 1, label: '护山大阵被撕开一道口子' },
        { t: 'say', li: [0], label: '阵里是一座祭坛，坛上捆着一个人' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头推进阵口' },
        { t: 'actor', who: 'qilingzi', show: true, x: 0, y: 10, dir: 1, label: '器灵子被捆在坛上' },
        { t: 'act', who: 'qilingzi', anim: 'kneel', dir: 1, dur: 1.0, hold: true, label: '他挣了两下没挣开' },
        { t: 'say', li: [1], label: '前辈！他们要用我的血开坛' },
        { t: 'say', li: [2], label: '这孩子的灵根被人看上了' },
        { t: 'say', li: [3], label: '祭坛后头站起来一个老者' },
        { t: 'actor', who: 'ljboss', show: true, x: 130, y: 112, dir: -1, label: '陇家老祖从坛后站起' },
        { t: 'zone', name: '巨猿法相', show: true, a: 0.40, label: '老祖背后浮起巨猿法相' },
        { t: 'say', li: [4], label: '一个合体初期，也敢闯陇家祖地' },
        { t: 'act', who: 'ljboss', anim: 'palm', dir: -1, dur: 1.0, label: '老祖抬手就压' },
        { t: 'zone', name: '护山大阵残纹', lit: 0.55, label: '残阵跟着亮了一线' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立横剑挡下' },
        { t: 'say', li: [5], label: '巨猿真身。这一记，得让他退半步' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向石坛' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    longjia_out: {
      canon: '原著灵界篇（山门塌了半边，陇家老祖退了半步——就这半步，够他把器灵子拎出来；'
        + '器灵子趴在他背上，一路没敢出声）。收尾三句直接读 MAP_STORIES.longjia_out。',
      title: '陇家祖地 · 山门塌了',
      opaque: '#2a2632',
      tone: 'dusk',
      zones: LJ_ZONES,
      actors: [
        { id: 'hanli',    x: -120, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'qilingzi', x: -70,  y: 116, dir: 1,  spr: 'qingyi', scale: 2.10, show: true },
        { id: 'ljboss',   x: 180,  y: 112, dir: -1, spr: 'longjia', scale: 3.40, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '陇家祖地 · 山门' },
        { t: 'weather', kind: 'clear', speed: 1, label: '烟尘还没落' },
        { t: 'say', li: [0], label: '山门塌了半边' },
        { t: 'zone', name: '塌下的山石·一', show: true, label: '半边山门塌下来' },
        { t: 'zone', name: '塌下的山石·二', show: true, label: '碎石滚到坛前' },
        { t: 'zone', name: '山门烟尘', show: true, a: 0.30, label: '烟尘还没落' },
        { t: 'act', who: 'ljboss', anim: 'guard', dir: -1, dur: 0.9, label: '老祖退了半步' },
        { t: 'actor', who: 'ljboss', x: 220, dir: -1, label: '他退到阵口外' },
        { t: 'zone', name: '巨猿法相', a: 0.12, label: '法相收了回去' },
        { t: 'say', li: [1], label: '陇家的账，记下了' },
        { t: 'walk', who: 'hanli', to: [-40, 118], speed: 48, dur: 1.2, label: '韩立转身就走' },
        { t: 'actor', who: 'qilingzi', show: false, label: '器灵子趴到他背上' },
        { t: 'prop', who: 'hanli', n: 'box', hand: -1, s: 0.9, label: '背上的小包袱' },
        { t: 'say', li: [2], label: '器灵子趴在他背上，一路没敢出声' },
        { t: 'zone', name: '护山大阵残纹', lit: 0.05, label: '残阵彻底熄了' },
        { t: 'cam', dx: -8, dy: -4, dur: 1.0, label: '镜头跟着走出山门' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    shengdao: {
      canon: '原著灵界篇（圣岛在海中央，白得晃眼；迷天楼七层，一层比一层难上；'
        + '四层上两名女修拦住他、自报姓秦，说广寒界带出来的灵药换他手里那面锣；'
        + '她们知道他从广寒界出来；一枚真灵之魄落在秤上，压得秤杆抬不起头）。'
        + '开场七句直接读 MAP_STORIES.shengdao。',
      title: '圣岛 · 迷天楼四层',
      opaque: '#8c8c86',
      tone: 'day',
      zones: SD_ZONES,
      actors: [
        { id: 'hanli', x: -150, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'qin1',  x: 40,   y: 112, dir: -1, spr: 'nvxiu', scale: 2.22, show: false },
        { id: 'qin2',  x: 110,  y: 114, dir: -1, spr: 'nvxiu', scale: 2.16, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '圣岛 · 迷天楼' },
        { t: 'weather', kind: 'clear', speed: 1, label: '楼身白得晃眼' },
        { t: 'say', li: [0], label: '一层比一层难上' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过四层' },
        { t: 'say', li: [1], label: '楼上摆的东西，楼下连名字都叫不出' },
        { t: 'walk', who: 'hanli', to: [-80, 118], speed: 50, dur: 1.3, label: '他往柜台走' },
        { t: 'say', li: [2], label: '两名女修拦住他' },
        { t: 'actor', who: 'qin1', show: true, x: 40, y: 112, dir: -1, label: '秦氏姐妹上前' },
        { t: 'actor', who: 'qin2', show: true, x: 110, y: 114, dir: -1, label: '师妹跟在后面' },
        { t: 'act', who: 'qin1', anim: 'point', dir: -1, dur: 0.9, label: '她指了指他腰间' },
        { t: 'say', li: [3], label: '广寒界的灵药，换那面锣' },
        { t: 'say', li: [4], label: '她们知道我从广寒界出来' },
        { t: 'prop', who: 'hanli', n: 'ring', hand: 1, s: 1.6, label: '齐天锣到了她手里' },
        { t: 'say', li: [5], label: '换' },
        { t: 'prop', clear: true, label: '锣换了出去' },
        { t: 'prop', x: 0, y: 60, n: 'pill', s: 1.6, label: '一枚真灵之魄落在秤上' },
        { t: 'zone', name: '真灵之魄', show: true, a: 0.55, label: '真灵之魄压得秤杆一沉' },
        { t: 'say', li: [6], label: '那杆秤抬不起头' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到秤上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    zhenling: {
      canon: '原著灵界篇（万灵台三层高，台心一道血槽从台顶流到台脚；真灵世家大典'
        + '血祭、比斗、分果一样不少；谷家老者请韩立代手；台上放出一头万灵兽，'
        + '四足踏地，血槽里的血跟着一荡）。开场六句直接读 MAP_STORIES.zhenling。',
      title: '万灵台 · 真灵世家大典',
      opaque: '#3c3038',
      tone: 'dusk',
      zones: ZL_ZONES,
      actors: [
        { id: 'hanli', x: -150, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        // 谷家老者：请韩立代手
        { id: 'gujia', x: -40,  y: 112, dir: -1, spr: 'hermit', scale: 2.20, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '万灵台 · 大典' },
        { t: 'weather', kind: 'clear', speed: 1, label: '三层高台，台心血槽流到台脚' },
        { t: 'say', li: [0], label: '台心一道血槽，从台顶一直流到台脚' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头顺着血槽推上去' },
        { t: 'say', li: [1], label: '血祭、比斗、分果' },
        { t: 'actor', who: 'gujia', show: true, x: -40, y: 112, dir: -1, label: '谷家老者上前' },
        { t: 'act', who: 'gujia', anim: 'bow', dir: -1, dur: 0.9, label: '他拱了拱手' },
        { t: 'say', li: [2], label: '谷家这一场，请韩道友代手' },
        { t: 'say', li: [3], label: '代谁出手，就得罪另一边' },
        { t: 'zone', name: '万灵兽', show: true, a: 0.88, label: '台上放出万灵兽' },
        { t: 'zone', name: '万灵兽灵光', show: true, a: 0.45, label: '万灵兽四足踏地' },
        { t: 'say', li: [4], label: '血槽里的血跟着一荡' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立看向台心' },
        { t: 'say', li: [5], label: '上台' },
        { t: 'walk', who: 'hanli', to: [-60, 118], speed: 50, dur: 1.2, label: '他踏上擂台' },
        { t: 'zone', name: '台上血气', a: 0.20, label: '台上的血气浓了一分' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向台心' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    zhenling_out: {
      canon: '原著灵界篇（血槽流了三日，他从台上走下来，衣角没沾一滴；'
        + '陇家老祖开口：魔界的门要开了，一起去看；他没答也没拒，'
        + '回头看了一眼万灵台——台底下埋着多少届的世家子弟）。'
        + '收尾四句直接读 MAP_STORIES.zhenling_out。',
      title: '万灵台 · 血槽流了三日',
      opaque: '#38303a',
      tone: 'dusk',
      zones: ZL_ZONES,
      actors: [
        { id: 'hanli',  x: -60,  y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        // 陇家老祖：开口邀他去看魔界的门
        { id: 'ljlaozu', x: 160, y: 112, dir: -1, spr: 'longjia', scale: 3.00, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '万灵台 · 三日之后' },
        { t: 'weather', kind: 'clear', speed: 1, label: '血槽还在流' },
        { t: 'say', li: [0], label: '血槽流了三日，他衣角没沾一滴' },
        { t: 'zone', name: '台心血槽', a: 0.95, label: '血槽涨了一线' },
        { t: 'zone', name: '槽下血渍', a: 0.62, label: '台脚的血渍扩大了' },
        { t: 'say', li: [1], label: '魔界的门要开了，一起去看' },
        { t: 'actor', who: 'ljlaozu', show: true, x: 160, y: 112, dir: -1, label: '陇家老祖走上台前' },
        { t: 'act', who: 'ljlaozu', anim: 'point', dir: -1, dur: 0.9, label: '他往西边指了指' },
        { t: 'say', li: [2], label: '这邀约来得太顺' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 0.9, label: '他回头看万灵台' },
        { t: 'walk', who: 'hanli', to: [-110, 118], speed: 46, dur: 1.2, label: '他退开半步' },
        { t: 'say', li: [3], label: '那台底下，埋着多少届的世家子弟' },
        { t: 'zone', name: '台上血气', a: 0.24, label: '台上血气更重了' },
        { t: 'cam', dx: -8, dy: -4, dur: 1.0, label: '镜头抬向高台' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    mojie: {
      canon: '原著灵界篇（议事厅里坐满了人：人族的、灵族的，个个合体；桌上摊着一张魔界草图；'
        + '十个人去魔界找洗灵池和净灵莲；洗灵池在苦灵岛，池里一天抵外面一年；'
        + '草图角落写着苦灵岛，旁边一行小字——两位始祖镇守）。'
        + '开场六句直接读 MAP_STORIES.mojie。',
      title: '天渊城 · 魔界之约',
      opaque: '#33303a',
      tone: 'cave',
      zones: MJG_ZONES,
      actors: [
        { id: 'hanli',   x: -150, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        // 陇家老祖：摊开草图的那一位
        { id: 'ljlaozu', x: 120,  y: 112, dir: -1, spr: 'longjia', scale: 2.90, show: false },
        // 与会的两位合体：人族一位、灵族一位，只坐着不说话
        { id: 'zuo1',    x: 20,   y: 116, dir: 1,  spr: 'qingyi', scale: 2.20, show: true },
        { id: 'zuo2',    x: 200,  y: 114, dir: -1, spr: 'hermit', scale: 2.22, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天渊城 · 议事厅' },
        { t: 'weather', kind: 'clear', speed: 1, label: '长案上摊着一张魔界草图' },
        { t: 'say', li: [0], label: '人族、灵族，个个合体' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头顺着长案扫过去' },
        { t: 'say', li: [1], label: '十个人去魔界找洗灵池和净灵莲' },
        { t: 'actor', who: 'ljlaozu', show: true, x: 120, y: 112, dir: -1, label: '陇家老祖开口' },
        { t: 'say', li: [2], label: '洗灵池在苦灵岛，池里一天抵外面一年' },
        { t: 'act', who: 'ljlaozu', anim: 'point', dir: -1, dur: 0.9, label: '他指了指草图角落' },
        { t: 'say', li: [3], label: '我要的就是这池子' },
        { t: 'prop', x: 40, y: 60, n: 'map', s: 1.5, label: '桌上摊开魔界草图' },
        { t: 'say', li: [4], label: '苦灵岛，旁边一行小字——两位始祖镇守' },
        { t: 'zone', name: '草图幽光', show: true, a: 0.40, label: '草图角落亮起一点幽光' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立盯着那三个字' },
        { t: 'say', li: [5], label: '十个人进，能有几个出来' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到草图上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    diyuan2: {
      canon: '原著灵界篇（再回天鹏圣城，再下地渊；冥河还是那条河，河心的洞府还亮着灯；'
        + '河滩上伏着一头刑兽，鳞甲上全是旧伤，见人便起；'
        + '韩立把带来的材料摊在河滩上，一样一样摆开）。开场五句直接读 MAP_STORIES.diyuan2。',
      title: '地渊 · 冥河河滩',
      opaque: '#282c38',
      tone: 'cave',
      zones: DY2_ZONES,
      actors: [
        { id: 'hanli',    x: -160, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        // 青元子：洞府里的那个人，隔着冥河
        { id: 'qingyuan', x: 205,  y: 112, dir: -1, spr: 'hermit', scale: 2.26, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '地渊 · 冥河' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '河心的洞府还亮着灯' },
        { t: 'say', li: [0], label: '冥河还是那条河' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头往河心推' },
        { t: 'say', li: [1], label: '几十年前欠下的那笔交易' },
        { t: 'zone', name: '刑兽', show: true, a: 0.88, label: '河滩上伏着一头刑兽' },
        { t: 'say', li: [2], label: '鳞甲上全是旧伤，见人便起' },
        { t: 'zone', name: '冥河幽光', show: true, a: 0.35, label: '洞府的灯映在河面上' },
        { t: 'say', li: [3], label: '守了几百年，就为替主人挡这一下' },
        { t: 'walk', who: 'hanli', to: [-90, 118], speed: 48, dur: 1.2, label: '他走到河滩边' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 0.9, label: '他把材料摊开' },
        { t: 'prop', x: -100, y: 70, n: 'ore', s: 1.5, label: '材料·一' },
        { t: 'prop', x: -60,  y: 100, n: 'box', s: 1.2, label: '材料·二' },
        { t: 'prop', x: -30,  y: 70, n: 'herb', s: 1.2, label: '材料·三' },
        { t: 'say', li: [4], label: '一样一样摆开' },
        { t: 'cam', dx: 6, dy: -4, dur: 1.0, label: '镜头收到河滩上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    diyuan2_out: {
      canon: '原著灵界篇（刑兽伏在河边不动了；洞府里那个人收下材料，'
        + '把冥河神乳和一册育虫王之法推过来——噬金虫王，原来真能育出来）。'
        + '收尾四句直接读 MAP_STORIES.diyuan2_out。',
      title: '地渊 · 冥河神乳',
      opaque: '#262a34',
      tone: 'cave',
      zones: DY2_ZONES,
      actors: [
        { id: 'hanli',    x: -90,  y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'qingyuan', x: 205,  y: 112, dir: -1, spr: 'hermit', scale: 2.26, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '冥河河滩' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '河雾贴着水面' },
        { t: 'say', li: [0], label: '刑兽伏在河边不动了' },
        { t: 'zone', name: '刑兽', show: true, a: 0.30, label: '刑兽伏下不动' },
        { t: 'prop', clear: true, label: '材料都收了过去' },
        { t: 'prop', x: -70, y: 60, n: 'pill', s: 1.4, label: '一瓶冥河神乳' },
        { t: 'prop', x: -40, y: 90, n: 'box',  s: 1.2, label: '一册育虫王之法' },
        { t: 'act', who: 'qingyuan', anim: 'point', dir: -1, dur: 0.9, label: '青元子把两样东西推过来' },
        { t: 'say', li: [1], label: '冥河神乳。还有一册育虫王之法' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 0.9, label: '韩立接过玉瓶与玉册' },
        { t: 'say', li: [2], label: '噬金虫王，原来真能育出来' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 0.9, label: '他往上游看了一眼' },
        { t: 'zone', name: '河雾', a: 0.30, label: '上游的雾里有人影一晃而过' },
        { t: 'say', li: [3], label: '气息比他见过的任何合体都深' },
        { t: 'zone', name: '冥河幽光', a: 0.50, label: '洞府的灯又亮了一分' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到玉瓶上' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    moban: {
      canon: '原著灵界篇（出城三日，荒原上空裂出一块黑斑，不散也不动，像贴在天空上的疤；'
        + '海大少脸都白了——魔劫降临前的魔斑；白果儿说离魔族能进来起码还有半年；'
        + '器灵子主张等天渊城正式确认；韩立抬头看了很久，黑斑正悬在倚天城方向）。'
        + '开场九句直接读 MAP_STORIES.moban。',
      title: '天渊城外 · 魔斑降世',
      opaque: '#565044',
      tone: 'day',
      zones: MB_ZONES,
      actors: [
        { id: 'hanli',      x: -160, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'haidaishao', x: -20,  y: 112, dir: -1, spr: 'tongzi', scale: 2.22, show: true },
        { id: 'baiguoer',   x: 70,   y: 112, dir: -1, spr: 'nvxiu',  scale: 2.16, show: true },
        { id: 'qilingzi',   x: 130,  y: 112, dir: -1, spr: 'qingyi', scale: 2.20, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天渊城外 · 荒原' },
        { t: 'weather', kind: 'clear', speed: 1, label: '出城三日' },
        { t: 'say', li: [0], label: '荒原上空裂出一块黑斑' },
        { t: 'cam', dx: 10, dy: -8, dur: 1.0, label: '镜头抬起' },
        { t: 'zone', name: '魔斑', show: true, a: 0.9, label: '天上贴着一块黑斑' },
        { t: 'zone', name: '魔斑幽光', show: true, a: 0.30, label: '黑斑边缘浮着一圈幽光' },
        { t: 'say', li: [1], label: '魔斑！魔劫降临前的魔斑！' },
        { t: 'say', li: [2], label: '海大少脸都白了' },
        { t: 'act', who: 'haidaishao', anim: 'guard', dir: -1, dur: 0.9, label: '海大少退了一步' },
        { t: 'say', li: [3], label: '离魔族能进来，起码还有半年' },
        { t: 'act', who: 'baiguoer', anim: 'point', dir: -1, dur: 0.9, label: '白果儿抬手指向黑斑' },
        { t: 'say', li: [4], label: '这半年，是给人准备的，也是给魔族准备的' },
        { t: 'say', li: [5], label: '是不是真的魔斑，还得等天渊城确认' },
        { t: 'say', li: [6], label: '真要是魔斑，整个地域就不会只有这一处' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.2, label: '韩立抬头看了很久' },
        { t: 'say', li: [7], label: '那道黑斑正悬在倚天城的方向' },
        { t: 'say', li: [8], label: '倚天城。那就先去倚天城' },
        { t: 'cam', dx: 4, dy: -10, dur: 1.2, label: '镜头定在黑斑上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    huangquan: {
      canon: '原著灵界篇（去倚天城的路上，三头魔尊从云里压下来，为首的力尊者手里提着一把黑锁；'
        + '「天渊城的人？正好，锁里还缺一个」；锁链一响，锁里传出一个很轻的声音：'
        + '小心那口锁，别让它碰到你；锁里有活人）。开场五句直接读 MAP_STORIES.huangquan。',
      title: '魔云下 · 三尊者',
      opaque: '#2a2434',
      tone: 'dusk',
      zones: HQ_ZONES,
      actors: [
        { id: 'hanli',  x: -160, y: 118, dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        // 力尊者：提着黑锁，三头里为首的那个
        { id: 'lizun',  x: 90,   y: 110, dir: -1, spr: 'yecha', scale: 3.10, show: false },
        { id: 'zun2',   x: 160,  y: 112, dir: -1, spr: 'yecha', scale: 2.40, show: false },
        { id: 'zun3',   x: 220,  y: 114, dir: -1, spr: 'yecha', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '去倚天城的路上' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '云压得很低' },
        { t: 'say', li: [0], label: '三头魔尊从云里压下来' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头抬向云下' },
        { t: 'actor', who: 'lizun', show: true, x: 90, y: 110, dir: -1, label: '力尊者踏出云外' },
        { t: 'actor', who: 'zun2', show: true, x: 160, y: 112, dir: -1, label: '左边一头魔尊' },
        { t: 'actor', who: 'zun3', show: true, x: 220, y: 114, dir: -1, label: '右边那头也落下' },
        { t: 'say', li: [1], label: '天渊城的人？正好，锁里还缺一个' },
        { t: 'act', who: 'lizun', anim: 'point', dir: -1, dur: 0.9, label: '力尊者提起黑锁' },
        { t: 'zone', name: '黑锁魔光', show: true, a: 0.45, label: '锁身上浮起一层魔光' },
        { t: 'prop', who: 'lizun', n: 'ring', hand: 1, s: 1.8, label: '手里提着一把黑锁' },
        { t: 'say', li: [2], label: '三头。得先断他们互相之间的照应' },
        { t: 'say', li: [3], label: '锁链一响，锁里传出一个很轻的声音' },
        { t: 'zone', name: '黑锁魔光', a: 0.75, label: '锁里的声音更清楚了' },
        { t: 'say', li: [4], label: '锁里有活人' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立横剑在手' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向黑锁' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    huangquan_out: {
      canon: '原著灵界篇（三头魔尊都倒下了，黑锁落进他手里，锁身上刻着两个字：镇魔；'
        + '锁里的分魂开口：放我出去，我教你炼混沌二气——这买卖不亏；'
        + '能被人封进镇魔锁的，来头不会小；那人自称车骑恭）。'
        + '收尾五句直接读 MAP_STORIES.huangquan_out。',
      title: '荒路 · 镇魔锁',
      opaque: '#282232',
      tone: 'dusk',
      zones: HQ_ZONES,
      actors: [
        { id: 'hanli', x: -120, y: 118, dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        { id: 'lizun', x: 90,   y: 110, dir: -1, spr: 'yecha', scale: 3.10, rot: 1.5, show: true },
        { id: 'zun2',  x: 170,  y: 112, dir: -1, spr: 'yecha', scale: 2.40, rot: 1.5, show: true },
        { id: 'zun3',  x: 230,  y: 114, dir: -1, spr: 'yecha', scale: 2.30, rot: 1.5, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '荒路 · 三尊者倒地' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '魔云散了一半' },
        { t: 'say', li: [0], label: '三头魔尊都倒下了' },
        { t: 'zone', name: '黑锁魔光', a: 0.20, label: '黑锁滚落在地' },
        { t: 'prop', clear: true, label: '黑锁脱手' },
        { t: 'prop', x: 20, y: 120, n: 'ring', s: 2.0, label: '锁身上刻着两个字：镇魔' },
        { t: 'walk', who: 'hanli', to: [-40, 118], speed: 50, dur: 1.2, label: '他走过去把锁拾起' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 0.9, label: '把黑锁提在手里' },
        { t: 'say', li: [1], label: '放我出去，我教你炼混沌二气' },
        { t: 'zone', name: '黑锁魔光', a: 0.55, label: '锁里透出一点魔光' },
        { t: 'say', li: [2], label: '锁里封着一道分魂' },
        { t: 'act', who: 'hanli', anim: 'read', dir: 1, dur: 1.0, label: '他低头看锁身上的字' },
        { t: 'say', li: [3], label: '先说说，你叫什么' },
        { t: 'say', li: [4], label: '车骑恭' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到黑锁上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    yitian: {
      canon: '原著灵界篇（倚天城的城墙有三十丈高，城下堆着的不是尸首，是被抽干了血的壳子；'
        + '血光圣祖要的从来不是这座城，是城里这些人的血；烟尊者踏空而下，'
        + '阴刹与阳刹一前一后围上来；先断阴刹——她最弱，也最缠人）。'
        + '开场五句直接读 MAP_STORIES.yitian。',
      title: '倚天城 · 城破',
      opaque: '#3a2a2a',
      tone: 'dusk',
      zones: YT_ZONES,
      actors: [
        { id: 'hanli',   x: -160, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'yanzun',  x: 60,   y: 110, dir: -1, spr: 'yecha',  scale: 2.70, show: false },
        { id: 'yincha',  x: 130,  y: 112, dir: -1, spr: 'nvxiu',  scale: 2.22, show: false },
        { id: 'yangcha', x: 200,  y: 112, dir: -1, spr: 'yanyue', scale: 2.26, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '倚天城 · 城下' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '城下堆着抽干了血的壳子' },
        { t: 'say', li: [0], label: '三十丈高的城墙' },
        { t: 'cam', dx: 12, dy: -8, dur: 1.0, label: '镜头顺着城墙往上' },
        { t: 'say', li: [1], label: '血光圣祖要的是城里这些人的血' },
        { t: 'actor', who: 'yanzun', show: true, x: 60, y: 110, dir: -1, label: '烟尊者踏空而下' },
        { t: 'actor', who: 'yincha', show: true, x: 130, y: 112, dir: -1, label: '阴刹从左围上来' },
        { t: 'actor', who: 'yangcha', show: true, x: 200, y: 112, dir: -1, label: '阳刹从右堵住退路' },
        { t: 'say', li: [2], label: '城头一声巨响，三尊合围' },
        { t: 'act', who: 'yanzun', anim: 'point', dir: -1, dur: 0.9, label: '烟尊者抬手指向他' },
        { t: 'say', li: [3], label: '先断阴刹' },
        { t: 'act', who: 'hanli', anim: 'slash', dir: 1, dur: 0.8, label: '韩立一剑斩向阴刹' },
        { t: 'act', who: 'yincha', anim: 'fall', dir: -1, dur: 0.8, hold: true, label: '阴刹的头颅落地' },
        { t: 'actor', who: 'yincha', rot: 1.5, label: '阴刹倒下' },
        { t: 'say', li: [4], label: '阳刹忽然笑了，不像她自己的声音' },
        { t: 'act', who: 'yangcha', anim: 'taunt', dir: -1, dur: 1.0, label: '阳刹笑得不正常' },
        { t: 'zone', name: '血光', show: true, a: 0.40, label: '阳刹身上透出血光' },
        { t: 'zone', name: '血气', a: 0.26, label: '城下血气浓了一层' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向阳刹' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    yitian_out: {
      canon: '原著灵界篇（血光从阳刹的身体里降下来，三十丈的城墙从他脚下一段一段塌；'
        + '打不过，只能退；他退到城外三十里，回头看了一眼——倚天城塌了；'
        + '灵界的第一场大败）。收尾四句直接读 MAP_STORIES.yitian_out。',
      title: '倚天城 · 三十丈城墙塌了',
      opaque: '#332526',
      tone: 'dusk',
      zones: YT_ZONES,
      actors: [
        { id: 'hanli',   x: -160, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'yangcha', x: 130,  y: 112, dir: -1, spr: 'yanyue', scale: 2.26, rot: 1.5, show: true },
        { id: 'xueguang', x: 190, y: 108, dir: -1, spr: 'linmo',  scale: 3.10, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '倚天城 · 血光降世' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '血云压到城头' },
        { t: 'say', li: [0], label: '血光从阳刹的身体里降下来' },
        { t: 'actor', who: 'xueguang', show: true, x: 190, y: 108, dir: -1, label: '血光圣祖借体降世' },
        { t: 'zone', name: '血光', show: true, a: 0.85, label: '血光罩住整段城墙' },
        { t: 'zone', name: '塌了的城墙', show: true, label: '三十丈城墙一段一段塌' },
        { t: 'say', li: [1], label: '打不过。这一战，只能退' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: -1, dur: 0.9, label: '韩立且战且退' },
        { t: 'say', li: [2], label: '退到城外三十里，回头看了一眼' },
        { t: 'walk', who: 'hanli', to: [-230, 118], speed: 66, dur: 1.4, label: '退到城外三十里' },
        { t: 'zone', name: '塌了的城墙', show: true, label: '倚天城塌了' },
        { t: 'cam', dx: -14, dy: -6, dur: 1.2, label: '镜头退回城外' },
        { t: 'say', li: [3], label: '灵界的第一场大败。记着' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    tianzhan: {
      canon: '原著灵界篇（逃进蛮荒，撞上被宝花追杀的雷云子，两人一起摆下双重雷阵，'
        + '才把那条路断掉；回到天渊城，城头坐着一个人，穿得比谁都干净——'
        + '青龙上人：等你很久了，你死了，这城就好办了；内鬼，比城外的魔族更该先杀）。'
        + '开场五句直接读 MAP_STORIES.tianzhan。',
      title: '天渊城头 · 青龙上人',
      opaque: '#2c3038',
      tone: 'night',
      zones: TZ_ZONES,
      actors: [
        { id: 'hanli',    x: -160, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'qinglong', x: 70,   y: 112, dir: -1, spr: 'hermit', scale: 2.26, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天渊城头' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '城头云气很重' },
        { t: 'say', li: [0], label: '逃进蛮荒，摆下双重雷阵' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过城头' },
        { t: 'say', li: [1], label: '玄天残刃落在宝花手里了' },
        { t: 'actor', who: 'qinglong', show: true, x: 70, y: 112, dir: -1, label: '城头坐着一个人' },
        { t: 'act', who: 'qinglong', anim: 'bow', dir: -1, dur: 1.0, label: '他穿得比谁都干净' },
        { t: 'say', li: [2], label: '等你很久了' },
        { t: 'say', li: [3], label: '你死了，这城就好办了' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立按住剑柄' },
        { t: 'zone', name: '青龙法相', show: true, a: 0.40, label: '青龙上人身后浮起一道法相' },
        { t: 'say', li: [4], label: '内鬼，比城外的魔族更该先杀' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向城头' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    tianzhan_out: {
      canon: '原著灵界篇（青龙上人倒了；魔族总攻那一夜，他又斩了血光一具分身与第一魔尊；'
        + '冰凤在洞府外守了半年，他出来时气息沉了一整层——合体后期；'
        + '混沌二气在经脉里转，伪魔珠一入腹，连气息都变了）。'
        + '收尾四句直接读 MAP_STORIES.tianzhan_out。',
      title: '天渊城头 · 青龙已倒',
      opaque: '#2a2e36',
      tone: 'night',
      zones: TZ_ZONES,
      actors: [
        { id: 'hanli',    x: -120, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'qinglong', x: 70,   y: 112, dir: -1, spr: 'hermit', scale: 2.26, rot: 1.5, show: true },
        { id: 'bingfeng', x: 180,  y: 114, dir: -1, spr: 'yanyue', scale: 2.24, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天渊城头 · 夜战' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '魔气还没散' },
        { t: 'say', li: [0], label: '青龙上人倒了' },
        { t: 'zone', name: '青龙法相', a: 0.10, label: '法相散尽' },
        { t: 'say', li: [1], label: '冰凤在洞府外守了半年' },
        { t: 'actor', who: 'bingfeng', show: true, x: 180, y: 114, dir: -1, label: '冰凤在洞府外守着' },
        { t: 'act', who: 'bingfeng', anim: 'gaze', dir: -1, dur: 0.9, label: '她没说话' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.4, hold: true, label: '他闭关半年' },
        { t: 'say', li: [2], label: '合体后期。该去魔界了' },
        { t: 'walk', who: 'hanli', to: [-60, 118], speed: 46, dur: 1.1, label: '他出关' },
        { t: 'prop', who: 'hanli', n: 'thunderball', hand: 1, s: 1.2, label: '伪魔珠一入腹' },
        { t: 'say', li: [3], label: '连气息都变了' },
        { t: 'zone', name: '青龙法相', show: false, label: '城头的残余气息压住' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到城头' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    xueya: {
      canon: '原著灵界篇（V10C1868–C1870：伪魔珠压着气息，压不住城里的味道；血鸦城的集市'
        + '卖异魔金，也卖刚剥下来的皮；兽潮来得比消息快，城墙一破，街上全是爬的飞的钻地的；'
        + '角落里还躲着一个活的——朱果儿，小灵天来的，那里还有个姓南宫的姐姐）。'
        + '开场七句直接读 MAP_STORIES.xueya。',
      title: '魔界 · 血鸦城',
      opaque: '#3a2a32',
      tone: 'dusk',
      zones: XY_ZONES,
      actors: [
        { id: 'hanli',    x: -160, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        // 朱果儿：缩在摊子角落里那个活人
        { id: 'zhuguoer', x: 130,  y: 120, dir: -1, spr: 'nvxiu', scale: 2.16, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '魔界 · 血鸦城' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '城里的味道压不住' },
        { t: 'say', li: [0], label: '集市上卖异魔金，也卖刚剥下来的皮' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过集市' },
        { t: 'say', li: [1], label: '药灵遗骨、圣砖、异魔金' },
        { t: 'say', li: [2], label: '兽潮来得比消息快' },
        { t: 'zone', name: '兽潮·左', show: true, a: 0.80, label: '街口涌进一片兽影' },
        { t: 'zone', name: '兽潮·右', show: true, a: 0.80, label: '另一头也有兽影' },
        { t: 'say', li: [3], label: '那个角落里还有个活的' },
        { t: 'walk', who: 'hanli', to: [-80, 118], speed: 50, dur: 1.2, label: '他往角落走' },
        { t: 'actor', who: 'zhuguoer', show: true, x: 130, y: 120, dir: -1, label: '角落里缩着一个人' },
        { t: 'say', li: [4], label: '别、别过来——我会素女功' },
        { t: 'act', who: 'zhuguoer', anim: 'guard', dir: -1, dur: 0.9, label: '她往墙根缩了缩' },
        { t: 'say', li: [5], label: '素女功。人族的功法，怎么会在魔界' },
        { t: 'say', li: [6], label: '我叫朱果儿。小灵天来的' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立收了剑' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到墙根' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    huanxiao: {
      canon: '原著灵界篇（幻啸沙漠的风会叫，叫着叫着，风里就长出兽来；青鸾真血就在沙底下；'
        + '兽尊殿的人比我先到；惊蛰十二变差的就是这一口，抢了它十二变才圆满）。'
        + '开场四句直接读 MAP_STORIES.huanxiao。',
      title: '魔界 · 幻啸沙漠',
      opaque: '#6a5638',
      tone: 'day',
      zones: HX_ZONES,
      actors: [
        { id: 'hanli', x: -160, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'shouzun', x: 100, y: 112, dir: -1, spr: 'yecha', scale: 2.60, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '幻啸沙漠' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '风在叫' },
        { t: 'say', li: [0], label: '叫着叫着，风里就长出兽来' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过沙丘' },
        { t: 'say', li: [1], label: '青鸾真血就在沙底下' },
        { t: 'actor', who: 'shouzun', show: true, x: 100, y: 112, dir: -1, label: '兽尊殿的魔尊先到' },
        { t: 'act', who: 'shouzun', anim: 'point', dir: -1, dur: 0.9, label: '他抬手拦住去路' },
        { t: 'zone', name: '青鸾真血', show: true, a: 0.35, label: '沙底下透出一点青光' },
        { t: 'say', li: [2], label: '一个灵界修士，也敢来抢真血' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立按住剑柄' },
        { t: 'say', li: [3], label: '抢了它，十二变才圆满' },
        { t: 'walk', who: 'hanli', to: [-90, 118], speed: 48, dur: 1.2, label: '他往沙丘走' },
        { t: 'zone', name: '幻啸风沙', a: 0.22, label: '风沙更急了' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向沙丘' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    huanxiao_out: {
      canon: '原著灵界篇（一滴青鸾真血落在掌心，烫得整条手臂都在响；十二变在经脉里滚了一圈，'
        + '这一层成了；沙漠尽头，海是灰的，海上没有岛，只有雾）。'
        + '收尾三句直接读 MAP_STORIES.huanxiao_out。',
      title: '幻啸沙漠 · 青鸾真血',
      opaque: '#5e4c32',
      tone: 'day',
      zones: HX_ZONES,
      actors: [
        { id: 'hanli',   x: -120, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'shouzun', x: 100,  y: 112, dir: -1, spr: 'yecha',  scale: 2.60, rot: 1.5, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '幻啸沙漠 · 沙丘' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '风还没停' },
        { t: 'say', li: [0], label: '一滴青鸾真血落在掌心' },
        { t: 'zone', name: '青鸾真血', show: true, a: 0.60, label: '真血烫得手臂都在响' },
        { t: 'prop', x: -100, y: 80, n: 'jade', s: 1.5, label: '掌心一滴青鸾真血' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 0.9, label: '他把真血托在掌心' },
        { t: 'say', li: [1], label: '十二变在经脉里滚了一圈，这一层成了' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.4, hold: true, label: '就地炼化真血' },
        { t: 'say', li: [2], label: '沙漠尽头，海是灰的' },
        { t: 'zone', name: '幻啸风沙', a: 0.26, label: '风把沙吹向远处的海' },
        { t: 'prop', clear: true, label: '真血已炼入经脉' },
        { t: 'cam', dx: 10, dy: -4, dur: 1.1, label: '镜头推向沙海尽头' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    moyuan: {
      canon: '原著灵界篇（V10C1901–C1910：魔源海外围一圈雷海，雷从海里往上冒；'
        + '雷海尽头趴着一座山，走近了才看清是一只黄金壳的大螃蟹，真灵一级；'
        + '打是打不过的，只能谈——「我要进苦灵岛，你去不去？」螃蟹抬了一下钳子，雷海就静了）。'
        + '开场六句直接读 MAP_STORIES.moyuan。',
      title: '魔源海 · 雷海之禁',
      opaque: '#0d141a',
      tone: 'night',
      zones: LEI_ZONES,
      actors: [
        { id: 'hanli',  x: -160, y: 118, dir: 1,  spr: 'hanli',     scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '魔源海 · 雷海' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '雷从海里往上冒' },
        { t: 'say', li: [0], label: '一圈雷海，雷从海上顶上来' },
        { t: 'cam', dx: 12, dy: -8, dur: 1.0, label: '镜头扫过海面' },
        { t: 'zone', name: '海上雷柱·右', show: true, a: 0.55, label: '一道雷柱从海面顶上来' },
        { t: 'say', li: [1], label: '洗灵池在苦灵岛，苦灵岛在雷海尽头' },
        { t: 'cam', dx: 10, dy: -4, dur: 1.0, label: '镜头推向海尽头' },
        { t: 'zone', name: '雷海巨蟹', show: true, label: '雷海尽头趴着一座山' },
        { t: 'say', li: [2], label: '走近了才看清，那是只螃蟹' },
        { t: 'cam', dx: 8, dy: -2, dur: 0.9, label: '镜头压到蟹壳上' },
        { t: 'say', li: [3], label: '真灵一级。打是打不过的' },
        { t: 'walk', who: 'hanli', to: [-70, 118], speed: 48, dur: 1.2, label: '他朝那团山影走过去' },
        { t: 'say', li: [4], label: '我要进苦灵岛。你去不去？' },
        { t: 'zone', name: '雷海巨蟹', a: 0.72, label: '大螃蟹抬了一下钳子' },
        { t: 'zone', name: '海上雷柱·左', a: 0.16, label: '雷海静了' },
        { t: 'say', li: [5], label: '雷海就静了' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到蟹壳上' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    modajie: {
      canon: '原著灵界篇（V10C1911–C1930：苦灵岛在魔源海最深处，雾是灰的，岛上只有一座石阵；'
        + '洗灵池在阵底下，阵外站着元魇与宝花两位始祖；同队十人已倒下七个；'
        + '硬拼是死路，只能谈——两株广寒界的灵药换洗灵池三日，「十分之一的机会，你赌得起？」「赌得起」）。'
        + '开场九句直接读 MAP_STORIES.modajie。',
      title: '苦灵岛 · 洗灵池',
      opaque: '#20262a',
      tone: 'dusk',
      zones: KL_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'yuanyan', x: 70,   y: 112, dir: -1, spr: 'yuanyan', scale: 3.00, show: false },
        { id: 'baohua',  x: 180,  y: 114, dir: -1, spr: 'baohua',  scale: 2.55, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '苦灵岛 · 灰雾' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '雾是灰的' },
        { t: 'say', li: [0], label: '岛上没有草木，只有一座石阵' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过石阵' },
        { t: 'say', li: [1], label: '洗灵池在阵底下' },
        { t: 'actor', who: 'yuanyan', show: true, x: 70, y: 112, dir: -1, label: '阵外站着黑袍青年' },
        { t: 'actor', who: 'baohua', show: true, x: 180, y: 114, dir: -1, label: '白衣女子始终在笑' },
        { t: 'say', li: [2], label: '同队的十个人，已经倒下七个' },
        { t: 'zone', name: '岛上尸骨', a: 0.55, label: '阵外的尸骨还没人收' },
        { t: 'say', li: [3], label: '灵界的合体修士，也敢闯苦灵岛' },
        { t: 'act', who: 'baohua', anim: 'gaze', dir: -1, dur: 1.0, label: '宝花始终在笑' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立按住气息' },
        { t: 'say', li: [4], label: '硬拼是死路。只能谈' },
        { t: 'say', li: [5], label: '他身上有两株广寒界的灵药' },
        { t: 'say', li: [6], label: '两株都给你。我要洗灵池三日' },
        { t: 'act', who: 'yuanyan', anim: 'point', dir: -1, dur: 0.9, label: '元魇抬起手' },
        { t: 'say', li: [7], label: '十分之一的机会。你赌得起？' },
        { t: 'say', li: [8], label: '赌得起' },
        { t: 'zone', name: '洗灵池青光', show: true, a: 0.40, label: '阵底透出一点青光' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头压向阵心' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    modajie_out: {
      canon: '原著灵界篇（池里三日，抵外面三年；净灵莲入腹，洗髓易骨，合体后期那一道关松了；'
        + '出岛时涅槃圣祖的化身拦在海面上，那只大螃蟹一钳子夹下去，海面塌了一块——'
        + '这笔买卖原来还附了一头蟹）。收尾四句直接读 MAP_STORIES.modajie_out。',
      title: '苦灵岛 · 出岛',
      opaque: '#1e2428',
      tone: 'dusk',
      zones: KL_ZONES,
      actors: [
        { id: 'hanli',  x: -150, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'niepan', x: 80,   y: 110, dir: -1, spr: 'linmo', scale: 2.90, rot: 1.5, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '苦灵岛 · 三日之后' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '池上的青光还没散' },
        { t: 'say', li: [0], label: '池里三日，抵外面三年' },
        { t: 'zone', name: '洗灵池青光', show: true, a: 0.75, label: '净灵莲入腹，骨头缝里都在响' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.4, hold: true, label: '他坐在池边洗髓易骨' },
        { t: 'say', li: [1], label: '合体后期那一道关，松了' },
        { t: 'zone', name: '雷海巨蟹', show: true, label: '那只大螃蟹守在岛外' },
        { t: 'actor', who: 'niepan', show: true, x: 80, y: 110, dir: -1, label: '涅槃圣祖的化身拦在海面上' },
        { t: 'say', li: [2], label: '出岛时，化身拦在海面上' },
        { t: 'zone', name: '雷海巨蟹', a: 0.85, label: '大螃蟹一钳子夹下去' },
        { t: 'act', who: 'niepan', anim: 'fall', dir: -1, dur: 0.8, hold: true, label: '化身被夹碎' },
        { t: 'actor', who: 'niepan', rot: 1.5, label: '海面塌了一块' },
        { t: 'zone', name: '洗灵池青光', a: 0.30, label: '青光收回池底' },
        { t: 'say', li: [3], label: '这笔买卖，原来还附了一头蟹' },
        { t: 'cam', dx: 10, dy: -4, dur: 1.1, label: '镜头收到岛外海面' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    lanpu: {
      canon: '原著灵界篇（V10C1931–C1945：蓝瀑城的瀑布是倒着流的；城东广源斋柜台后头站着紫灵，'
        + '「你来得比我算的晚」；城外私矿塌了一角，磁光兽从矿脉里拱出来，身上流着阴阳大五行真光——'
        + '第三座极山的主料）。开场六句直接读 MAP_STORIES.lanpu。',
      title: '蓝瀑城 · 广源斋',
      opaque: '#141c24',
      tone: 'dusk',
      zones: LP_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'ziling', x: 30,   y: 112, dir: -1, spr: 'ziling',      scale: 2.30, show: false },
        { id: 'beast',  x: 208,  y: 116, dir: -1, spr: 'moyuanbeast', scale: 3.40, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '蓝瀑城 · 青石街' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '瀑布是倒着流的' },
        { t: 'say', li: [0], label: '倒着流的蓝瀑，广源斋在城东' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头扫过倒瀑' },
        { t: 'say', li: [1], label: '紫灵。几百年了，她还在这条街上' },
        { t: 'actor', who: 'ziling', show: true, x: 30, y: 112, dir: -1, label: '柜台后头站着一个人' },
        { t: 'say', li: [2], label: '你来得比我算的晚' },
        { t: 'act', who: 'ziling', anim: 'gaze', dir: -1, dur: 1.0, label: '她抬眼看过来' },
        { t: 'say', li: [3], label: '她知道我会来' },
        { t: 'actor', who: 'beast', show: true, x: 208, y: 116, dir: -1, label: '城外私矿塌了一角' },
        { t: 'say', li: [4], label: '磁光兽从矿脉里拱出来' },
        { t: 'zone', name: '五色真光', show: true, a: 0.55, label: '五色真光在它身上流' },
        { t: 'act', who: 'beast', anim: 'slash', dir: -1, dur: 0.9, label: '磁光兽拱出矿口' },
        { t: 'say', li: [5], label: '阴阳大五行真光。第三座极山的料' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到矿口' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    lanpu_out: {
      canon: '原著灵界篇（磁光兽倒在矿脉底下，五色真光收进玉瓶，血牙米装了满满一袋；'
        + '紫灵说「我被困在这城里，出不去」，韩立应下「等我脱了身，来接你」；'
        + '紫灵笑了一下，没说是，也没说不是）。收尾五句直接读 MAP_STORIES.lanpu_out。',
      title: '蓝瀑城 · 矿脉',
      opaque: '#141c24',
      tone: 'dusk',
      zones: LP_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'ziling', x: 30,   y: 112, dir: -1, spr: 'ziling',      scale: 2.30, show: true },
        { id: 'beast',  x: 214,  y: 118, dir: -1, spr: 'moyuanbeast', scale: 3.20, rot: 1.7, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '矿脉底下' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '矿尘还没落' },
        { t: 'say', li: [0], label: '磁光兽倒了，五色真光收进玉瓶' },
        { t: 'zone', name: '五色真光', show: true, a: 0.35, label: '玉瓶里还亮着一点五色' },
        { t: 'act', who: 'ziling', anim: 'gaze', dir: 1, dur: 1.0, label: '紫灵站在斋门口' },
        { t: 'say', li: [1], label: '我被困在这城里，出不去' },
        { t: 'say', li: [2], label: '她说的困，不是城' },
        { t: 'walk', who: 'hanli', to: [-40, 118], speed: 46, dur: 1.1, label: '他往前走了两步' },
        { t: 'say', li: [3], label: '等我脱了身，来接你' },
        { t: 'say', li: [4], label: '紫灵笑了一下，没说是，也没说不是' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到两个人之间' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    muzu2: {
      canon: '原著灵界篇（V10C1946–C1960：归途撞上跨界通道异变，元刹本体拦路，蟹道人与韩立并肩撑到敖啸老祖赶到，'
        + '一声「元刹，退」惊走元刹；银月被忘情诀所困；木棉城圣树遮了半座城，城头三十六天绝阵已开，二号阵眼还缺一个人；'
        + '莫简离点破魔族要的是圣树底下的螟虫之母）。开场六句直接读 MAP_STORIES.muzu2。',
      title: '木棉城 · 三十六天绝阵',
      opaque: '#1a241a',
      tone: 'dusk',
      zones: MZ2_ZONES,
      actors: [
        { id: 'hanli',    x: -170, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'mo',       x: 60,   y: 110, dir: -1, spr: 'guixiu',  scale: 3.00, show: false },
        { id: 'aoxiao',   x: 168,  y: 108, dir: -1, spr: 'aoxiao',  scale: 2.75, show: false },
        { id: 'mojianli', x: -40,  y: 112, dir: 1,  spr: 'hermit',  scale: 2.40, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '跨界通道 · 木棉城' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '通道异变' },
        { t: 'say', li: [0], label: '出来时撞上元刹本体' },
        { t: 'actor', who: 'mo', show: true, x: 60, y: 110, dir: -1, label: '元刹本体拦在通道口' },
        { t: 'actor', who: 'aoxiao', show: true, x: 168, y: 108, dir: -1, label: '敖啸老祖赶到' },
        { t: 'say', li: [1], label: '元刹，退' },
        { t: 'act', who: 'aoxiao', anim: 'point', dir: -1, dur: 0.8, label: '敖啸一指点出' },
        { t: 'actor', who: 'mo', show: false, label: '元刹退走' },
        { t: 'actor', who: 'aoxiao', show: false, label: '敖啸也走了' },
        { t: 'say', li: [2], label: '银月还被忘情诀困在里头' },
        { t: 'cam', dx: 12, dy: -6, dur: 1.0, label: '镜头转向木棉城' },
        { t: 'zone', name: '木界三十六天绝阵', lit: 0.85, label: '城头三十六天绝阵已开' },
        { t: 'say', li: [3], label: '圣树遮了半座城，二号阵眼还缺一个人' },
        { t: 'actor', who: 'mojianli', show: true, x: -40, y: 112, dir: 1, label: '莫简离在阵眼上等他' },
        { t: 'say', li: [4], label: '魔族要的不是木族，是圣树底下的东西' },
        { t: 'say', li: [5], label: '螟虫之母。这一场魔劫从头到尾都是为它打的' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头压到阵心' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    muzu2_out: {
      canon: '原著灵界篇（V10C1946–C1960：二号阵眼守住了，圣树没守住；吞天圣祖从城后绕进来，'
        + '一击把圣树与木族大长老一起抹了；木族自爆木界三十六天绝阵，从此灵界再无木族）。'
        + '收尾四句直接读 MAP_STORIES.muzu2_out。',
      title: '木棉城 · 木族没落',
      opaque: '#1a241a',
      tone: 'dusk',
      zones: MZ2_ZONES,
      actors: [
        { id: 'hanli',    x: -170, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'mojianli', x: -40,  y: 112, dir: 1,  spr: 'hermit',  scale: 2.40, show: true },
        { id: 'tuntian',  x: 190,  y: 112, dir: -1, spr: 'tuntian', scale: 3.40, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '木棉城 · 城破' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '飞絮里全是灰' },
        { t: 'actor', who: 'tuntian', show: true, x: 190, y: 112, dir: -1, label: '吞天圣祖从城后绕进来' },
        { t: 'say', li: [0], label: '二号阵眼守住了，圣树没守住' },
        { t: 'act', who: 'tuntian', anim: 'slash', dir: -1, dur: 0.9, label: '一击抹了圣树与大长老' },
        { t: 'zone', name: '木棉圣树', show: false, label: '圣树被抹了' },
        { t: 'zone', name: '圣树残骸', show: true, label: '只剩一截断根' },
        { t: 'zone', name: '圣树崩光', show: true, a: 0.65, label: '崩光冲起' },
        { t: 'say', li: [1], label: '木族没了。他们自己炸了三十六天绝阵' },
        { t: 'say', li: [2], label: '往后灵界，只剩人、妖两族扛' },
        { t: 'say', li: [3], label: '该冲大乘了' },
        { t: 'cam', dx: 10, dy: -5, dur: 1.1, label: '镜头收到断树' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    sanjie: {
      canon: '原著灵界篇（2467–2468 岁，V11：荒原上一座三层高的翻天台，台下灵潮翻涌；'
        + '五行之劫先落，金木水火土轮着劈；真雷劫是黑白雷球，靠金身、三座极山、噬金虫与涅槃圣体硬接；'
        + '心魔之劫最后到，天外魔君本体顺着劫云压下来，金罡灭魔雷一出才退走；'
        + '三阳灌体，重铸肉身，真元沉成一片海——大乘）。开场六句直接读 MAP_STORIES.sanjie。',
      title: '荒原 · 翻天台三劫',
      opaque: '#141a24',
      tone: 'night',
      zones: SJ_ZONES,
      actors: [
        { id: 'hanli', x: -30, y: -104, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '荒原 · 翻天台' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '台下灵潮翻涌' },
        { t: 'say', li: [0], label: '三层高的翻天台，五行之劫先落' },
        { t: 'zone', name: '劫云', lit: 0.85, label: '劫云压顶' },
        { t: 'zone', name: '台下灵潮', a: 0.42, label: '金木水火土轮着劈' },
        { t: 'say', li: [1], label: '金身硬接，三座极山抵真雷' },
        { t: 'act', who: 'hanli', anim: 'block', dir: 1, dur: 1.1, label: '他抬手硬接' },
        { t: 'say', li: [2], label: '心魔之劫最后到，天外魔君压下来' },
        { t: 'zone', name: '心魔', show: true, a: 0.85, label: '魔君本体顺着劫云压下来' },
        { t: 'say', li: [3], label: '上百次轮回的幻象，都在里头' },
        { t: 'zone', name: '心魔', a: 0, label: '金罡灭魔雷一出，魔君退走' },
        { t: 'zone', name: '劫云', lit: 0.25, label: '劫云散开' },
        { t: 'say', li: [4], label: '三阳灌体，重铸肉身' },
        { t: 'zone', name: '台下灵潮', a: 0.9, label: '三阳灌体' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 1.4, hold: true, label: '真元沉成一片海' },
        { t: 'say', li: [5], label: '大乘' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    dashengdian: {
      canon: '原著灵界篇（2469 岁，V11：出关回天渊城，办大乘庆典；红绸从城门一直铺到议事厅，'
        + '灵界各族都派人来，来的人里有一半不是来道贺的；夜叉族黑枭王上前一步，'
        + '「新晋大乘？我来试试这「大乘」二字，是不是写错了」）。开场五句直接读 MAP_STORIES.dashengdian。',
      title: '天渊城头 · 大乘圣典',
      opaque: '#1a1512',
      tone: 'dusk',
      zones: DSD_ZONES,
      actors: [
        { id: 'hanli',   x: -150, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'heixiao', x: 96,   y: 112, dir: -1, spr: 'yecha',  scale: 2.95, show: false },
        { id: 'guest1',  x: -212, y: 116, dir: 1,  spr: 'nvxiu',  scale: 2.20, show: true },
        { id: 'guest2',  x: 200,  y: 116, dir: -1, spr: 'hermit', scale: 2.20, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天渊城头 · 红绸' },
        { t: 'weather', kind: 'clear', speed: 1, label: '庆典这日没风' },
        { t: 'say', li: [0], label: '红绸从城门铺到议事厅' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头扫过城头红绸' },
        { t: 'say', li: [1], label: '摆出来是给人看的' },
        { t: 'actor', who: 'heixiao', show: true, x: 96, y: 112, dir: -1, label: '夜叉族黑枭王出列' },
        { t: 'walk', who: 'heixiao', to: [10, 112], speed: 42, dur: 1.0, label: '他上前一步' },
        { t: 'say', li: [2], label: '连客套都省了' },
        { t: 'say', li: [3], label: '新晋大乘？我来试试这两个字' },
        { t: 'say', li: [4], label: '他先动的手。那就好办' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到两人之间' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    dashengdian_out: {
      canon: '原著灵界篇（2469 岁，V11：三招，黑枭王的护体神光碎了两次，第三次没敢再用，'
        + '只余一句「……受教」；韩立重创他而未杀——庆典不是战场，这一手是给整个灵界看的）。'
        + '收尾四句直接读 MAP_STORIES.dashengdian_out。',
      title: '天渊城头 · 三招',
      opaque: '#1a1512',
      tone: 'dusk',
      zones: DSD_ZONES,
      actors: [
        { id: 'hanli',   x: -150, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'heixiao', x: 10,   y: 112, dir: -1, spr: 'yecha',  scale: 2.95, show: true },
        { id: 'guest1',  x: -212, y: 116, dir: 1,  spr: 'nvxiu',  scale: 2.20, show: true },
        { id: 'guest2',  x: 200,  y: 116, dir: -1, spr: 'hermit', scale: 2.20, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '城头 · 三招之后' },
        { t: 'weather', kind: 'clear', speed: 1, label: '红绸还在响' },
        { t: 'say', li: [0], label: '三招，护体神光碎了两次' },
        { t: 'cam', dx: 8, dy: -3, dur: 0.9, label: '镜头往两人之间推' },
        { t: 'act', who: 'heixiao', anim: 'writhe', dir: -1, dur: 0.9, label: '第三次他没敢再用' },
        { t: 'act', who: 'guest2', anim: 'gaze', dir: -1, dur: 1.0, label: '观礼的人都没出声' },
        { t: 'say', li: [1], label: '……受教' },
        { t: 'say', li: [2], label: '重创，却没杀' },
        { t: 'cam', dx: -6, dy: -2, dur: 0.9, label: '镜头退回城头' },
        { t: 'say', li: [3], label: '这一手给出去，往后省很多麻烦' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.0, label: '镜头收到城头' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    shiyin: {
      canon: '原著灵界篇（2469 岁，V11：魔族为加固螟虫之母的封印，反被螟母吞了阵眼，'
        + '莫简离与敖啸都被困在始印之地；始印之地是一口倒扣的井，井底法阵正往回缩；'
        + '仙界使者何康出面，要开这道锁得有人先替阵眼挨一记）。开场六句直接读 MAP_STORIES.shiyin。',
      title: '始印之地 · 倒扣的井',
      opaque: '#0c100c',
      tone: 'cave',
      zones: SY_ZONES,
      actors: [
        { id: 'hanli',    x: -170, y: 118, dir: 1,  spr: 'hanli',    scale: 2.30, show: true },
        { id: 'mojianli', x: -20,  y: 112, dir: 1,  spr: 'hermit',   scale: 2.35, show: false },
        { id: 'aoxiao',   x: 50,   y: 108, dir: 1,  spr: 'aoxiao',   scale: 2.60, show: false },
        { id: 'hekang',   x: 126,  y: 106, dir: -1, spr: 'hermit',   scale: 2.45, show: false },
        { id: 'mingchong', x: 88,  y: 104, dir: -1, spr: 'mingchong', scale: 3.60, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '魔界边荒 · 始印之地' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '边荒没有天' },
        { t: 'say', li: [0], label: '一口倒扣的井，法阵正在往回缩' },
        { t: 'actor', who: 'mojianli', show: true, x: -20, y: 112, dir: 1, label: '莫简离被困在阵里' },
        { t: 'actor', who: 'aoxiao', show: true, x: 50, y: 108, dir: 1, label: '敖啸也在里头' },
        { t: 'say', li: [1], label: '这道锁，本是我们加固上去的' },
        { t: 'say', li: [2], label: '螟虫之母在吸封印，它是在吃阵' },
        { t: 'actor', who: 'hekang', show: true, x: 126, y: 106, dir: -1, label: '青袍老者从阵纹里走出来' },
        { t: 'say', li: [3], label: '一身仙气不与魔气冲' },
        { t: 'say', li: [4], label: '要开这道锁，得有人先替阵眼挨一记' },
        { t: 'say', li: [5], label: '这笔账算得过来' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头压到井口' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    shiyin_out: {
      canon: '原著灵界篇（2469 岁，V11：螟母元神被银纱女子从躯壳里拖出，何康一剑落下，'
        + '井底的阵松了；出井时宝花站在雾里，紫灵站得更远，只摇了摇头——她修的是大道，不是他这条路）。'
        + '收尾五句直接读 MAP_STORIES.shiyin_out。',
      title: '始印之地 · 始印已开',
      opaque: '#0c100c',
      tone: 'cave',
      zones: SY_ZONES,
      actors: [
        { id: 'hanli',    x: -170, y: 118, dir: 1,  spr: 'hanli',    scale: 2.30, show: true },
        { id: 'mojianli', x: -100, y: 112, dir: 1,  spr: 'hermit',   scale: 2.35, show: true },
        { id: 'aoxiao',   x: -40,  y: 108, dir: 1,  spr: 'aoxiao',   scale: 2.60, show: true },
        { id: 'mingchong', x: 30,  y: 104, dir: -1, spr: 'mingchong', scale: 3.60, show: true },
        { id: 'hekang',   x: 100,  y: 106, dir: -1, spr: 'hermit',   scale: 2.45, show: true },
        { id: 'baohua',   x: 160,  y: 110, dir: -1, spr: 'baohua',   scale: 2.55, show: false },
        { id: 'ziling',   x: 212,  y: 120, dir: -1, spr: 'ziling',   scale: 2.20, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '始印之地 · 阵松了' },
        { t: 'weather', kind: 'mist', speed: 0.82, label: '井底魔雾未散' },
        { t: 'say', li: [0], label: '螟母元神被拖出躯壳，何康一剑落下' },
        { t: 'act', who: 'hekang', anim: 'slash', dir: -1, dur: 0.9, label: '何康那一剑' },
        { t: 'act', who: 'mingchong', anim: 'fall', dir: -1, dur: 0.8, hold: true, label: '螟母的躯壳倒了' },
        { t: 'actor', who: 'mingchong', rot: 1.55, label: '元神出壳' },
        { t: 'say', li: [1], label: '我这条命——' },
        { t: 'say', li: [2], label: '走。外头还有人等着' },
        { t: 'actor', who: 'baohua', show: true, x: 160, y: 110, dir: -1, label: '宝花站在雾里' },
        { t: 'actor', who: 'ziling', show: true, x: 212, y: 120, dir: -1, label: '紫灵站在更远的地方' },
        { t: 'say', li: [3], label: '紫灵只摇了摇头' },
        { t: 'say', li: [4], label: '她修的是大道，不是我这条路' },
        { t: 'cam', dx: 10, dy: -5, dur: 1.1, label: '镜头收到井口外' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    lingzu: {
      canon: '原著灵界篇（2470 岁：为救敖啸的天劫，去灵族向灵王求三清雷霄符；'
        + '灵王的价码是光阴之丝——一缕丝换一枚符，丝要小修罗界的修罗蛛晶核才炼得出来；'
        + '「那里的修罗蛛，比魔界的圣祖更不讲道理」）。开场五句直接读 MAP_STORIES.lingzu。',
      title: '灵族圣城 · 灵王殿',
      opaque: '#101a18',
      tone: 'none',
      zones: LZ2_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1, spr: 'hanli',  scale: 2.30, show: true },
        { id: 'lingwang', x: 60,  y: 112, dir: -1, spr: 'hermit', scale: 2.55, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '灵族圣城 · 灵王殿' },
        { t: 'say', li: [0], label: '灵族不设王座，只有一池灵水' },
        { t: 'actor', who: 'lingwang', show: true, x: 60, y: 112, dir: -1, label: '灵王坐在池边' },
        { t: 'say', li: [1], label: '三清雷霄符，我这里有两枚' },
        { t: 'say', li: [2], label: '一缕丝换一枚符，可天劫等不了这么久' },
        { t: 'say', li: [3], label: '他答得很快：小修罗界，他自己去' },
        { t: 'say', li: [4], label: '那里的修罗蛛，比圣祖更不讲道理' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.0, label: '镜头收到池面' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    xiaoxiuluo: {
      canon: '原著灵界篇（2470 岁：小修罗界没有日月，紫天之下连影子都是淡的；寒潭边站着修罗蛛一族，'
        + '樱仙子开出十二枚晶核的价，换空鱼一族沉在潭底的圣物；潭底那头背甲刻满古纹的龟兽翻上来，'
        + '甲上的字比这座界面还老——玄武真血原来在这里）。开场五句直接读 MAP_STORIES.xiaoxiuluo。',
      title: '小修罗界 · 寒潭',
      opaque: '#160e1c',
      tone: 'dusk',
      zones: XXL_ZONES,
      actors: [
        { id: 'hanli',      x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'yingxianzi', x: 40,   y: 112, dir: -1, spr: 'nvxiu',       scale: 2.35, show: false },
        { id: 'xiuluo',     x: 118,  y: 110, dir: -1, spr: 'xiuluo',      scale: 2.70, show: true },
        { id: 'guishou',    x: 196,  y: 108, dir: -1, spr: 'moyuanbeast', scale: 3.30, show: false },
        { id: 'lanyao',     x: 88,   y: 124, dir: 1,  spr: 'nvxiu',       scale: 1.60, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '小修罗界 · 紫天' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '紫天之下没有影子' },
        { t: 'say', li: [0], label: '寒潭边站着修罗蛛一族' },
        { t: 'cam', dx: 10, dy: -5, dur: 1.0, label: '镜头扫过潭面' },
        { t: 'actor', who: 'yingxianzi', show: true, x: 40, y: 112, dir: -1, label: '樱仙子在潭边等着' },
        { t: 'say', li: [1], label: '十二枚晶核，换潭底那件圣物' },
        { t: 'say', li: [2], label: '潭底有东西在看我们' },
        { t: 'actor', who: 'guishou', show: true, x: 196, y: 108, dir: -1, label: '龟兽从潭底翻上来' },
        { t: 'act', who: 'guishou', anim: 'climb', dir: -1, dur: 1.2, label: '背甲刻满古纹' },
        { t: 'say', li: [3], label: '甲上的字比这座界面还老' },
        { t: 'say', li: [4], label: '玄武真血。原来在这里' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到潭心' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    xiaoxiuluo_out: {
      canon: '原著灵界篇（2470 岁：玄武真血入瓶，元魂灯浮在潭面上被一并收了；'
        + '洞天圣物叫山海珠，海里的东西认韩立不认修罗蛛一族；空鱼一族齐齐俯首，'
        + '族长把女儿蓝药推到他面前行拜师礼）。收尾四句直接读 MAP_STORIES.xiaoxiuluo_out。',
      title: '小修罗界 · 山海珠',
      opaque: '#160e1c',
      tone: 'dusk',
      zones: XXL_ZONES,
      actors: [
        { id: 'hanli',      x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'yingxianzi', x: 40,   y: 112, dir: -1, spr: 'nvxiu',       scale: 2.35, show: true },
        { id: 'guishou',    x: 196,  y: 108, dir: -1, spr: 'moyuanbeast', scale: 3.30, rot: 1.6, show: true },
        { id: 'lanyao',     x: 88,   y: 124, dir: 1,  spr: 'nvxiu',       scale: 1.60, show: false },
        { id: 'kongyu1',    x: 142,  y: 120, dir: 1,  spr: 'nvxiu',       scale: 1.80, show: false },
        { id: 'kongyu2',    x: 186,  y: 126, dir: 1,  spr: 'nvxiu',       scale: 1.70, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '寒潭 · 真血入瓶' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '潭面上浮着灯' },
        { t: 'say', li: [0], label: '玄武真血入瓶，元魂灯一并收了' },
        { t: 'say', li: [1], label: '洞天圣物叫山海珠' },
        { t: 'say', li: [2], label: '空鱼一族齐齐俯首' },
        { t: 'actor', who: 'lanyao', show: true, x: 88, y: 124, dir: 1, label: '族长把女儿蓝药推出来' },
        { t: 'actor', who: 'kongyu1', show: true, x: 142, y: 120, dir: 1, label: '空鱼一族俯首' },
        { t: 'actor', who: 'kongyu2', show: true, x: 186, y: 126, dir: 1, label: '行的是拜师礼' },
        { t: 'act', who: 'lanyao', anim: 'kneel', dir: 1, dur: 1.0, hold: true, label: '蓝药跪下' },
        { t: 'say', li: [3], label: '十二枚晶核，两枚符。这一趟够了' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到潭边' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    qingyuangong: {
      canon: '原著灵界篇（2470 岁同年：敖啸等不到雷霄符，提前渡大天劫陨落；'
        + '韩立在无涯海元合岛立青元宫；2476 岁把灵芝化身交给银月，才了结忘情诀那桩事）。'
        + '开场六句直接读 MAP_STORIES.qingyuangong。',
      title: '无涯海 · 青元宫',
      opaque: '#101a20',
      tone: 'dusk',
      zones: QYG_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'yinyue', x: 40,   y: 112, dir: -1, spr: 'nvxiu',  scale: 2.35, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '无涯海 · 元合岛' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '浪一圈圈围着岛' },
        { t: 'say', li: [0], label: '青元宫落成那日，千里外的天黑了' },
        { t: 'cam', dx: -10, dy: -5, dur: 1.1, label: '镜头转向天边劫云' },
        { t: 'say', li: [1], label: '符……来不及了' },
        { t: 'say', li: [2], label: '两枚雷霄符揣在袖里，晚了三日' },
        { t: 'actor', who: 'yinyue', show: true, x: 40, y: 112, dir: -1, label: '银月从殿里走出来' },
        { t: 'say', li: [3], label: '眼神平得像一潭水' },
        { t: 'say', li: [4], label: '忘情诀。她把自己那点东西全炼没了' },
        { t: 'act', who: 'hanli', anim: 'give', dir: 1, dur: 1.2, label: '他把灵芝化身递过去' },
        { t: 'act', who: 'yinyue', anim: 'gaze', dir: -1, dur: 1.2, label: '她接了，指尖顿了一下' },
        { t: 'say', li: [5], label: '很短的一下' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.0, label: '镜头收到两人之间' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    minghe2: {
      canon: '原著灵界篇（2476 岁：携血魂等去冥河之地探青元子，正逢其渡劫；'
        + '黄元子、不灭天尊、三全道人趁劫寻仇——黄元子与不灭天尊被斩，三全道人遁走，'
        + '噬金虫王首次现出王相）。开场四句直接读 MAP_STORIES.minghe2。',
      title: '冥河之地 · 青元子渡劫',
      opaque: '#0e1214',
      tone: 'dusk',
      zones: MH2_ZONES,
      actors: [
        { id: 'hanli',      x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'qingyuanzi', x: 10,   y: 112, dir: 1,  spr: 'qingyuanzi',  scale: 2.50, show: false },
        { id: 'huangyuanzi', x: 92,  y: 110, dir: -1, spr: 'huangyuanzi', scale: 2.70, show: false },
        { id: 'bumie',      x: 152,  y: 108, dir: -1, spr: 'bumietianzun', scale: 2.80, show: false },
        { id: 'sanquan',    x: 206,  y: 108, dir: -1, spr: 'hermit',      scale: 2.30, show: false },
        { id: 'chongwang',  x: 54,   y: 118, dir: 1,  spr: 'shijin',      scale: 2.40, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '冥河之地 · 雷劫' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '常年不晴' },
        { t: 'say', li: [0], label: '雷劫正落在河面上' },
        { t: 'actor', who: 'qingyuanzi', show: true, x: 10, y: 112, dir: 1, label: '青元子在劫下' },
        { t: 'actor', who: 'huangyuanzi', show: true, x: 92, y: 110, dir: -1, label: '黄元子踏云而来' },
        { t: 'actor', who: 'bumie', show: true, x: 152, y: 108, dir: -1, label: '不灭天尊跟在后面' },
        { t: 'say', li: [1], label: '青元子，旧账该清了' },
        { t: 'say', li: [2], label: '专挑渡劫最紧的一刻来' },
        { t: 'zone', name: '雷劫', lit: 1, label: '雷劫压到河面' },
        { t: 'actor', who: 'chongwang', show: true, x: 54, y: 118, dir: 1, label: '噬金虫群聚成一团金的' },
        { t: 'act', who: 'chongwang', anim: 'pulse', dir: 1, dur: 1.0, label: '虫群嗡的一声' },
        { t: 'say', li: [3], label: '河底雷光里，虫群聚成一团金的' },
        { t: 'actor', who: 'sanquan', show: true, x: 206, y: 108, dir: -1, label: '三全道人在云外' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头拉开到河面' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    minghe2_out: {
      canon: '原著灵界篇（2476 岁：黄元子与不灭天尊沉进河底，三全道人跑了；'
        + '噬金虫王第一次现出王相，甲壳上浮着细密的金纹；青元子半天说出一句'
        + '「你这一身……已不是合体了」，韩立只答「来讨一杯酒」）。收尾四句直接读 MAP_STORIES.minghe2_out。',
      title: '冥河之地 · 三敌已退',
      opaque: '#0e1214',
      tone: 'dusk',
      zones: MH2_ZONES,
      actors: [
        { id: 'hanli',      x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'qingyuanzi', x: 10,   y: 112, dir: 1,  spr: 'qingyuanzi',  scale: 2.50, show: true },
        { id: 'huangyuanzi', x: 92,  y: 110, dir: -1, spr: 'huangyuanzi', scale: 2.70, rot: 1.6, show: true },
        { id: 'bumie',      x: 152,  y: 108, dir: -1, spr: 'bumietianzun', scale: 2.80, rot: 1.6, show: true },
        { id: 'sanquan',    x: 206,  y: 108, dir: -1, spr: 'hermit',      scale: 2.30, show: false },
        { id: 'chongwang',  x: 54,   y: 118, dir: 1,  spr: 'shijin',      scale: 2.60, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '冥河 · 劫散' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '河面平得像镜子' },
        { t: 'say', li: [0], label: '两死一逃，虫王现出王相' },
        { t: 'act', who: 'chongwang', anim: 'pulse', dir: 1, dur: 1.1, label: '甲壳上浮着细密的金纹' },
        { t: 'zone', name: '雷劫', lit: 0.25, label: '劫云散尽' },
        { t: 'act', who: 'huangyuanzi', anim: 'fall', dir: -1, dur: 0.8, hold: true, label: '黄元子沉进河底' },
        { t: 'act', who: 'bumie', anim: 'fall', dir: -1, dur: 0.8, hold: true, label: '不灭天尊也沉了' },
        { t: 'say', li: [1], label: '你这一身……已不是合体了' },
        { t: 'say', li: [2], label: '来讨一杯酒' },
        { t: 'act', who: 'qingyuanzi', anim: 'bow', dir: 1, dur: 1.0, label: '青元子点了下头' },
        { t: 'say', li: [3], label: '雷劫散尽，河面平得像一面镜子' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头收到河面' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    helian: {
      canon: '原著灵界篇（2476 岁：雷鸣大陆赫连商盟拍卖会，得金阙玉书内页《五藏锻元功》；'
        + '真龙族田飞儿以魇龙之血与「道果」的用处为价，换他带自己过跨大陆传送阵）。'
        + '开场六句直接读 MAP_STORIES.helian。',
      title: '天云城 · 赫连商盟拍卖会',
      opaque: '#181410',
      tone: 'dusk',
      zones: HL_ZONES,
      actors: [
        { id: 'hanli',    x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'host',     x: 16,   y: -30, dir: 1,  spr: 'hermit', scale: 1.95, show: true },
        { id: 'tianfeier', x: 46,  y: 112, dir: -1, spr: 'nvxiu',  scale: 2.30, show: false },
        { id: 'buyer1',   x: 150,  y: 122, dir: -1, spr: 'hermit', scale: 1.90, show: true },
        { id: 'buyer2',   x: -330, y: 122, dir: 1,  spr: 'nvxiu',  scale: 1.85, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天云城 · 会场' },
        { t: 'weather', kind: 'clear', speed: 1, label: '会场里的灯压得很低' },
        { t: 'say', li: [0], label: '门是空的，人从禁制里穿过去' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头推到拍卖台' },
        { t: 'say', li: [1], label: '金阙玉书内页·五藏锻元功' },
        { t: 'say', li: [2], label: '偏厅里有人堵住他' },
        { t: 'actor', who: 'tianfeier', show: true, x: 46, y: 112, dir: -1, label: '田飞儿握着龙鳞' },
        { t: 'prop', who: 'tianfeier', n: 'feather', hand: 1, s: 1.1, label: '手里是一枚龙鳞' },
        { t: 'act', who: 'tianfeier', anim: 'threaten', dir: -1, dur: 1.0, label: '龙气压得廊下的灯都暗了' },
        { t: 'say', li: [3], label: '带我过传送阵，我就说' },
        { t: 'say', li: [4], label: '真龙族的人' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到偏厅' },
        { t: 'say', li: [5], label: '第二天，跨大陆传送阵亮了一整夜' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    tiandinggong: {
      canon: '原著灵界篇（2477 岁：血天大陆天鼎宫沉在地底，宫门开着，里头没有活人，只有一座还在转的鼎；'
        + '路是用尸骨铺的，第九重殿里困着冰魄仙子，已承天鼎真人衣钵、进阶大乘；'
        + '她把「提炼雷之力」的秘术交了出来）。开场五句直接读 MAP_STORIES.tiandinggong。',
      title: '血天大陆 · 天鼎宫',
      opaque: '#140c0a',
      tone: 'cave',
      zones: TDG_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'bingpo', x: 46,   y: 112, dir: -1, spr: 'nvxiu',  scale: 2.35, show: false },
        { id: 'kui1',   x: -60,  y: 116, dir: -1, spr: 'guixiu', scale: 2.60, show: false },
        { id: 'kui2',   x: 148,  y: 112, dir: -1, spr: 'guixiu', scale: 2.70, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天鼎宫 · 地底' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '殿里只有火声' },
        { t: 'say', li: [0], label: '宫门开着，里头只有一座还在转的鼎' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头推过尸骨路' },
        { t: 'say', li: [1], label: '第九重殿里困着一个人' },
        { t: 'actor', who: 'bingpo', show: true, x: 46, y: 112, dir: -1, label: '冰魄仙子从殿里出来' },
        { t: 'say', li: [2], label: '天鼎真人的衣钵，我接了' },
        { t: 'say', li: [3], label: '提炼雷之力' },
        { t: 'act', who: 'bingpo', anim: 'point', dir: -1, dur: 1.0, label: '她指向那座鼎' },
        { t: 'say', li: [4], label: '鼎转了一格，殿里的傀儡全活了' },
        { t: 'actor', who: 'kui1', show: true, x: -60, y: 116, dir: -1, label: '傀儡从殿角站起来' },
        { t: 'actor', who: 'kui2', show: true, x: 148, y: 112, dir: -1, label: '守鼎尸傀也动了' },
        { t: 'act', who: 'kui1', anim: 'pulse', dir: -1, dur: 1.0, label: '傀儡眼里亮起火光' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.0, label: '镜头收到鼎前' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    tiandinggong_out: {
      canon: '原著灵界篇（2477 岁：冰魄仙子把玉简递过来时，宫外的天已经红了——那不是晚霞；'
        + '「有人在血天大陆上，杀了一整片生灵」；韩立明白那是真仙下界）。'
        + '收尾三句直接读 MAP_STORIES.tiandinggong_out。',
      title: '天鼎宫 · 宫外天红',
      opaque: '#140c0a',
      tone: 'cave',
      zones: TDG_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'bingpo', x: 46,   y: 112, dir: -1, spr: 'nvxiu',  scale: 2.35, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '天鼎宫 · 玉简' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '鼎停了一格' },
        { t: 'act', who: 'bingpo', anim: 'give', dir: -1, dur: 1.1, label: '冰魄仙子把玉简递过来' },
        { t: 'say', li: [0], label: '宫外的天已经红了——那不是晚霞' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 1.1, label: '玉简落进他手里' },
        { t: 'act', who: 'bingpo', anim: 'gaze', dir: 1, dur: 1.0, label: '冰魄仙子也看向宫门' },
        { t: 'zone', name: '宫外红光', show: true, a: 0.4, label: '红光从宫门透进来' },
        { t: 'say', li: [1], label: '有人在血天大陆上，杀了一整片生灵' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他抬头看向宫门' },
        { t: 'say', li: [2], label: '真仙下界' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头收到宫门' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    xuetian: {
      canon: '原著灵界篇（2477 岁：真仙马良下界，血祭血天大陆亿万生灵祭炼万灵血玺，瞬杀三名大乘；'
        + '血天大陆的天是红的，不是因为它叫血天——是这一整片生灵，在这三天里被抽干了）。'
        + '开场五句直接读 MAP_STORIES.xuetian。',
      title: '血天大陆 · 万灵血玺',
      opaque: '#1a0806',
      tone: 'dusk',
      zones: XT_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'dc1',   x: 20,   y: 112, dir: -1, spr: 'hermit', scale: 2.30, show: true },
        { id: 'dc2',   x: 74,   y: 110, dir: -1, spr: 'nvxiu',  scale: 2.25, show: true },
        { id: 'dc3',   x: 128,  y: 108, dir: -1, spr: 'yecha',  scale: 2.35, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '血天大陆 · 血河' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '天是红的' },
        { t: 'say', li: [0], label: '这一整片生灵，三天里被抽干了' },
        { t: 'cam', dx: 10, dy: -8, dur: 1.1, label: '镜头上抬到血玺' },
        { t: 'say', li: [1], label: '一亿人的精血往一处汇' },
        { t: 'say', li: [2], label: '真仙。被界面之力压着，还有这种威势' },
        { t: 'act', who: 'dc1', anim: 'thrust', dir: -1, dur: 0.9, label: '三名大乘迎上去' },
        { t: 'act', who: 'dc2', anim: 'thrust', dir: -1, dur: 0.9, label: '三息之内' },
        { t: 'act', who: 'dc3', anim: 'fall', dir: -1, dur: 0.7, hold: true, label: '只剩三片血雾' },
        { t: 'zone', name: '血雾', a: 0.45, label: '血雾漫开' },
        { t: 'say', li: [3], label: '三息，只剩三片血雾' },
        { t: 'say', li: [4], label: '这不是能硬打的东西。先退，先看清' },
        { t: 'actor', who: 'dc1', show: false, label: '人已经没了' },
        { t: 'actor', who: 'dc2', show: false, label: '尸骨都没落下' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头退开百里' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    qiangzhe: {
      canon: '原著灵界篇（2479 岁：应碧影之约参加强者之战，杀凶司王、击败佛骨王，得仙界秘术《元罡罩》；'
        + '「剩下一句：剩下的，你最好别掺和」）。开场四句直接读 MAP_STORIES.qiangzhe。',
      title: '浮空战场 · 强者之战',
      opaque: '#141418',
      tone: 'dusk',
      zones: QZ2_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'biying', x: 30,   y: 110, dir: -1, spr: 'nvxiu',       scale: 2.30, show: false },
        { id: 'xiong',  x: 100,  y: 108, dir: -1, spr: 'xiongsiwang', scale: 2.80, show: false },
        { id: 'foku',   x: 168,  y: 106, dir: -1, spr: 'neimen',      scale: 2.70, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '浮空石台' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '石台一块块往下沉' },
        { t: 'say', li: [0], label: '碧影指着最前头的两个人' },
        { t: 'actor', who: 'biying', show: true, x: 30, y: 110, dir: -1, label: '碧影在台边等着' },
        { t: 'cam', dx: 10, dy: -5, dur: 1.0, label: '镜头扫过石台' },
        { t: 'say', li: [1], label: '你只要撑到最后，元罡罩归你' },
        { t: 'say', li: [2], label: '仙界秘术。这一趟冲的是它' },
        { t: 'actor', who: 'xiong', show: true, x: 100, y: 108, dir: -1, label: '凶司王在前' },
        { t: 'actor', who: 'foku', show: true, x: 168, y: 106, dir: -1, label: '佛骨王在后' },
        { t: 'act', who: 'xiong', anim: 'thrust', dir: -1, dur: 0.9, label: '凶司王先动了' },
        { t: 'say', li: [3], label: '石台往下沉，凶司王先动了' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.0, label: '镜头推到台心' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    qiangzhe_out: {
      canon: '原著灵界篇（2479 岁：凶司王倒了，佛骨王的佛身碎了一地；碧影把一枚玉简抛过来，'
        + '只说「剩下的，你最好别掺和」；血骨门随后召集灭魔会，全灭）。'
        + '收尾四句直接读 MAP_STORIES.qiangzhe_out。',
      title: '浮空战场 · 元罡罩',
      opaque: '#141418',
      tone: 'dusk',
      zones: QZ2_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'biying', x: 30,   y: 110, dir: -1, spr: 'nvxiu',       scale: 2.30, show: true },
        { id: 'xiong',  x: 100,  y: 108, dir: -1, spr: 'xiongsiwang', scale: 2.80, rot: 1.6, show: true },
        { id: 'foku',   x: 168,  y: 106, dir: -1, spr: 'neimen',      scale: 2.70, rot: 1.5, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '石台 · 战后' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '石台还在往下沉' },
        { t: 'say', li: [0], label: '凶司王倒了，佛骨王的佛身碎了一地' },
        { t: 'act', who: 'biying', anim: 'throw', dir: -1, dur: 0.9, label: '碧影把一枚玉简抛过来' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 1.1, label: '玉简落进他手里' },
        { t: 'say', li: [1], label: '剩下的，你最好别掺和' },
        { t: 'act', who: 'biying', anim: 'gaze', dir: 1, dur: 1.0, label: '碧影没再多说' },
        { t: 'cam', dx: -6, dy: -3, dur: 0.9, label: '镜头收回台面' },
        { t: 'say', li: [2], label: '血骨门在召集灭魔会' },
        { t: 'say', li: [3], label: '明知是死局还去。这种人不多了' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头收到台边' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    xiaoling: {
      canon: '原著灵界篇（2480 岁：循上古祭坛算出的入口进小灵天，与南宫婉重逢；'
        + '小灵天藏在界面的夹缝里，一方天，一口井，一炉火）。开场六句直接读 MAP_STORIES.xiaoling。',
      title: '小灵天 · 井边',
      opaque: '#1a140e',
      tone: 'dusk',
      zones: XL_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'nangong', x: 96,   y: 120, dir: 1,  spr: 'nvxiu',  scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '小灵天 · 界缝' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '天很低' },
        { t: 'say', li: [0], label: '一方天，一口井，一炉火' },
        { t: 'cam', dx: 10, dy: -5, dur: 1.0, label: '镜头扫过井口' },
        { t: 'say', li: [1], label: '都指向这里' },
        { t: 'actor', who: 'nangong', show: true, x: 96, y: 120, dir: 1, label: '井边坐着一个人，背对着他' },
        { t: 'say', li: [2], label: '她手里拨着一炉将熄的火' },
        { t: 'act', who: 'nangong', anim: 'gaze', dir: -1, dur: 1.0, label: '她回过头来' },
        { t: 'say', li: [3], label: '你来晚了' },
        { t: 'say', li: [4], label: '几百年的话，到嘴边只剩一句' },
        { t: 'walk', who: 'hanli', to: [-40, 118], speed: 48, dur: 1.1, label: '他往前走了几步' },
        { t: 'say', li: [5], label: '我来接你了' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.0, label: '镜头收到井边' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    zhenxian: {
      canon: '原著 V12C2419–2420《真仙之身（上）（下）》：两仪微尘阵里，马良抖开金符，'
        + '金虹绕身、黑白二气翻涌，金霞与蓝焰层层交叠；一步化作千余丈金色巨人，'
        + '另一股法则之力罩住天空，两仪微尘阵被冲得紊乱——灵域，这才是真仙之身。'
        + '开场六句直接读 MAP_STORIES.zhenxian。',
      title: '血河上空 · 真仙之身',
      opaque: '#180e08',
      tone: 'dusk',
      zones: ZX_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'maliang', x: 68,   y: 110, dir: -1, spr: 'maliang', scale: 4.20, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '血河上空 · 阵外' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '气息忽然一沉' },
        { t: 'say', li: [0], label: '阵里，马良把那张金符抖开了' },
        { t: 'cam', dx: 12, dy: -8, dur: 1.1, label: '镜头抬向阵心' },
        { t: 'actor', who: 'maliang', show: true, x: 68, y: 110, dir: -1, label: '马良立在阵心' },
        { t: 'zone', name: '金霞', show: true, a: 0.42, label: '金霞与蓝焰层层交叠' },
        { t: 'say', li: [1], label: '一层金霞，一层蓝焰' },
        { t: 'say', li: [2], label: '这气息不是灵界该有的' },
        { t: 'act', who: 'maliang', anim: 'pulse', dir: -1, dur: 1.2, label: '一步化作千余丈' },
        { t: 'say', li: [3], label: '金霞凝成一色，身躯暴涨成千余丈' },
        { t: 'zone', name: '灵域', show: true, a: 0.34, label: '另一股法则之力罩住天空' },
        { t: 'zone', name: '两仪微尘阵', lit: 0.3, label: '阵被冲得紊乱' },
        { t: 'say', li: [4], label: '两仪微尘阵几乎维持不住' },
        { t: 'say', li: [5], label: '灵域。这才是真仙之身' },
        { t: 'cam', dx: 10, dy: -8, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    jiujie: {
      canon: '原著 V12C2422《九劫现》：血玺压下来，几名大乘化血雾；一颗黑影避开血丝欺到金色巨人身前，'
        + '化作灰袍男子；轩九灵自爆一条手臂，九色光焰把真仙身躯裹成一团火。'
        + '开场六句直接读 MAP_STORIES.jiujie。',
      title: '劫云下 · 九劫现',
      opaque: '#180c08',
      tone: 'dusk',
      zones: JJ_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'juren', x: 84,   y: 110, dir: -1, spr: 'maliang', scale: 4.20, show: true },
        { id: 'xuan',  x: 150,  y: 108, dir: -1, spr: 'hermit',  scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '劫云下' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '血玺压下来' },
        { t: 'say', li: [0], label: '几名强者吭也没吭一声就化成血雾' },
        { t: 'cam', dx: 10, dy: -7, dur: 1.1, label: '镜头扫过血河' },
        { t: 'actor', who: 'xuan', show: true, x: 150, y: 108, dir: -1, label: '一颗黑影欺到巨人身前' },
        { t: 'walk', who: 'xuan', to: [112, 108], speed: 60, dur: 0.8, label: '化作灰袍男子' },
        { t: 'say', li: [1], label: '面容普通的灰袍男子' },
        { t: 'say', li: [2], label: '九劫灭灵大法！' },
        { t: 'act', who: 'xuan', anim: 'thrust', dir: -1, dur: 0.9, label: '一条手臂贴上去' },
        { t: 'say', li: [3], label: '手臂干瘪、自行爆裂，九色光焰涌出' },
        { t: 'zone', name: '九色光焰', show: true, a: 0.5, label: '巨人大半身躯裹成一团火' },
        { t: 'say', li: [4], label: '九种火属性真灵的本命之火' },
        { t: 'say', li: [5], label: '隔得远，只看得清那团火是九种颜色' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    qunqiang: {
      canon: '原著 V12C2423《群强之陨》：韩立赶到时仗已打完；三名大乘、七头真兽加上轩九灵全灭，'
        + '坑底只剩元合五极山与两仪微尘阵；金色巨人从虚空里捞出个尺许高的噬金仙。'
        + '开场十三句直接读 MAP_STORIES.qunqiang。',
      title: '金色世界 · 群强之陨',
      opaque: '#1a1408',
      tone: 'dusk',
      zones: QQ_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'juren', x: 86,   y: 110, dir: -1, spr: 'maliang', scale: 4.20, show: true },
        { id: 'chong', x: 138,  y: 124, dir: 1,  spr: 'shijin',  scale: 1.00, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '金色世界残土' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '边缘还在往下塌' },
        { t: 'say', li: [0], label: '他赶到的时候，仗已经打完了' },
        { t: 'cam', dx: 10, dy: -7, dur: 1.1, label: '镜头扫过坑底' },
        { t: 'say', li: [1], label: '血雾一缕一缕挂在空中' },
        { t: 'say', li: [2], label: '坑底立着一个金色巨人' },
        { t: 'say', li: [3], label: '三名大乘、七头真兽，都死了' },
        { t: 'say', li: [4], label: '轩九灵自爆了一条手臂' },
        { t: 'say', li: [5], label: '九劫灭灵大法，一击烧掉一个真仙' },
        { t: 'say', li: [6], label: '七座血玺落下，化成飞灰' },
        { t: 'say', li: [7], label: '银色巨人被八座火山困在中心' },
        { t: 'say', li: [8], label: '群强赢了，也赢得一个都不剩' },
        { t: 'actor', who: 'chong', show: true, x: 138, y: 124, dir: 1, label: '巨人从虚空里捞出个尺许高的小人' },
        { t: 'say', li: [9], label: '寸发不生，口鼻全无，一双眼睛晶莹' },
        { t: 'say', li: [10], label: '噬金仙。虫王一脉的' },
        { t: 'zone', name: '两仪微尘阵', lit: 0.8, label: '坑底还有一座小阵' },
        { t: 'say', li: [11], label: '坑底只剩两样东西' },
        { t: 'say', li: [12], label: '元合五极山与两仪微尘阵' },
        { t: 'cam', dx: -8, dy: -5, dur: 1.1, label: '镜头收到坑底' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    xianshi: {
      canon: '原著 V12C2424《献祭》：明尊要用整个风元大陆换一座两仪微尘阵来对付马良；'
        + '云淡、月梳被安排在「阵眼」，实为绝地；韩立事先吩咐噬金虫王去牵制马良，'
        + '法盘灌符文时他没有喊停。开场十九句直接读 MAP_STORIES.xianshi。',
      title: '鸣煞之地 · 献祭',
      opaque: '#0e1014',
      tone: 'dusk',
      zones: XS_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'yundan', x: 30,  y: 112, dir: -1, spr: 'hermit', scale: 2.35, show: false },
        { id: 'yueshu', x: 92,  y: 110, dir: -1, spr: 'nvxiu',  scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '鸣煞之地 · 祭坛' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '祭坛下方' },
        { t: 'say', li: [0], label: '一面青色古镜悬在半空' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.0, label: '镜头推向古镜' },
        { t: 'say', li: [1], label: '镜中金虫与金色甲士缠斗' },
        { t: 'say', li: [2], label: '这只虫王是我暗中吩咐过去的' },
        { t: 'say', li: [3], label: '天上一座昏暗的大殿，人影叹了口气' },
        { t: 'say', li: [4], label: '银色法盘光芒大放' },
        { t: 'zone', name: '银色法盘', lit: 0.8, label: '符文往法阵里狂涌' },
        { t: 'say', li: [5], label: '该出手了' },
        { t: 'say', li: [6], label: '明尊要拿整个风元大陆，换一座阵' },
        { t: 'say', li: [7], label: '八只圆柱与祭坛同时爆发法则波动' },
        { t: 'say', li: [8], label: '血光一闪，血色光幕像一只巨碗扣下来' },
        { t: 'actor', who: 'yundan', show: true, x: 30, y: 112, dir: -1, label: '云淡被扣在光幕下' },
        { t: 'say', li: [9], label: '不好，从地下走！' },
        { t: 'act', who: 'yundan', anim: 'thrust', dir: -1, dur: 0.9, label: '金色长戈往下一扎' },
        { t: 'say', li: [10], label: '地表符文闪动，完好无损' },
        { t: 'actor', who: 'yueshu', show: true, x: 92, y: 110, dir: -1, label: '月梳在旁' },
        { t: 'say', li: [11], label: '怎么可能！' },
        { t: 'say', li: [12], label: '我们都上了明尊那老匹夫的大当' },
        { t: 'say', li: [13], label: '他真敢如此做！' },
        { t: 'say', li: [14], label: '镜面那头，虫王在掉皮，甲士在碎裂' },
        { t: 'say', li: [15], label: '云淡、月梳被当作玄天之宝的替代之物' },
        { t: 'say', li: [16], label: '韩立没有喊停，古镜也没有灭' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头收到古镜' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    zhangtianping: {
      canon: '原著 V12C2432–2433《掌天瓶》：晶丝白炙光柱淹没万里，甲士溃散、古镜爆裂，'
        + '盆地低十几丈，只剩焦黑圆球与紫金巨晶；马良赤身现身，两瓶互感，'
        + '掌天瓶的名字与「瓶灵」第一次被说破。开场十七句直接读 MAP_STORIES.zhangtianping。',
      title: '鸣煞盆地 · 掌天瓶',
      opaque: '#161209',
      tone: 'dusk',
      zones: ZTP_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'maliang', x: 96,   y: 112, dir: -1, spr: 'maliang', scale: 3.20, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '鸣煞盆地' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '白光刚过' },
        { t: 'say', li: [0], label: '白炙光柱淹没方圆万里' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.1, label: '镜头扫过盆地' },
        { t: 'say', li: [1], label: '金虫蜷成一颗金灿灿圆球' },
        { t: 'say', li: [2], label: '青色古镜爆裂而开' },
        { t: 'say', li: [3], label: '鸣煞之地低矮了十几丈' },
        { t: 'say', li: [4], label: '只剩焦黑圆球与紫金巨晶' },
        { t: 'say', li: [5], label: '巨晶寸寸碎裂，马良赤身现身' },
        { t: 'actor', who: 'maliang', show: true, x: 96, y: 112, dir: -1, label: '马良寸缕没有' },
        { t: 'say', li: [6], label: '看阁下样子，反噬之力不轻吧' },
        { t: 'say', li: [7], label: '金色甲虫化光射进袖中' },
        { t: 'zone', name: '青瓶幽光', show: true, a: 0.34, label: '胸前浮出瓶形青光' },
        { t: 'say', li: [8], label: '一股清鸣直冲九霄' },
        { t: 'say', li: [9], label: '马良袖中一个墨绿小瓶飞出' },
        { t: 'say', li: [10], label: '掌天瓶！此瓶竟然在你手中' },
        { t: 'say', li: [11], label: '掌天瓶？你在说什么' },
        { t: 'say', li: [12], label: '盗天瓶只是仿制之物' },
        { t: 'say', li: [13], label: '他抬手往胸前虚空一抓' },
        { t: 'say', li: [14], label: '两瓶一般无二，只是颜色稍浅' },
        { t: 'say', li: [15], label: '你手中只是一个外壳，没有瓶灵' },
        { t: 'say', li: [16], label: '瓶灵？这又是什么' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头收到两瓶之间' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    zhangtianping_out: {
      canon: '原著 V12C2433：两瓶嗡鸣如同隔水相唤；「原来它有名字。掌天瓶。」'
        + '「他要找的东西就在我身上。这一战躲不过去了。」收尾四句直接读 MAP_STORIES.zhangtianping_out。',
      title: '鸣煞盆地 · 两瓶相唤',
      opaque: '#161209',
      tone: 'dusk',
      zones: ZTP_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'maliang', x: 96,   y: 112, dir: -1, spr: 'maliang', scale: 3.20, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '两瓶相唤' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '嗡鸣越来越响' },
        { t: 'zone', name: '青瓶幽光', show: true, a: 0.34, label: '青瓶浮在胸前' },
        { t: 'say', li: [0], label: '像两头隔着水面互相呼唤的兽' },
        { t: 'prop', who: 'hanli', n: 'vial', hand: 1, s: 1.15, label: '翠盈盈的小瓶落进掌心' },
        { t: 'act', who: 'maliang', anim: 'point', dir: -1, dur: 1.0, label: '马良盯着那只瓶' },
        { t: 'say', li: [1], label: '原来它有名字。掌天瓶' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他把瓶按回袖里' },
        { t: 'say', li: [2], label: '他要找的东西，就在我身上' },
        { t: 'act', who: 'maliang', anim: 'thrust', dir: -1, dur: 0.8, label: '马良往前半步' },
        { t: 'say', li: [3], label: '一黑一青，谁都没有先动' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    zhanxian: {
      canon: '原著 V12C2426–C2429《斩仙》：血河落天化八条五爪血龙；蟹道人化巨蟹、韩立开青蟠剑阵、'
        + '火须子挡五件重兵；天外魔头洞穿梵圣魔神；洞漩金光定住马良，玄天斩灵剑墨绿细线一闪，头颅落地。'
        + '开场十六句直接读 MAP_STORIES.zhanxian，收尾十句读 zhanxian_out。',
      title: '血河 · 斩仙',
      opaque: '#180806',
      tone: 'dusk',
      zones: ZX2_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'maliang', x: 96,   y: 112, dir: -1, spr: 'maliang',     scale: 3.20, show: false },
        { id: 'xiedao',  x: 20,   y: 114, dir: -1, spr: 'hermit',      scale: 2.25, show: false },
        { id: 'huoxu',   x: 158,  y: 108, dir: -1, spr: 'moyuanbeast', scale: 2.90, show: false },
        { id: 'hei',     x: 40,   y: 100, dir: 1,  spr: 'heitian',     scale: 2.60, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '血河落天' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '血河从天上落下来' },
        { t: 'say', li: [0], label: '一落地，就成了八条五爪血龙' },
        { t: 'actor', who: 'maliang', show: true, x: 96, y: 112, dir: -1, label: '马良立在血河前' },
        { t: 'say', li: [1], label: '你不知道瓶灵？' },
        { t: 'say', li: [2], label: '抓住你搜完魂，就送你去九泉' },
        { t: 'say', li: [3], label: '九元观。仙界下来的真仙' },
        { t: 'say', li: [4], label: '血玺一抛，八条血龙一齐扑来' },
        { t: 'actor', who: 'xiedao', show: true, x: 20, y: 114, dir: -1, label: '蟹道人就地一滚' },
        { t: 'say', li: [5], label: '化作一头金黄巨蟹，两颗雷球砸向血龙' },
        { t: 'say', li: [6], label: '青蟠剑阵嗡鸣，冲出一条青色蟠龙' },
        { t: 'say', li: [7], label: '一根手指化为赤金之色' },
        { t: 'say', li: [8], label: '一根手指落地。墨绿细线，是玄天斩灵剑' },
        { t: 'actor', who: 'huoxu', show: true, x: 158, y: 108, dir: -1, label: '火须子化作百余丈怪蛟' },
        { t: 'say', li: [9], label: '挡下五件重兵' },
        { t: 'actor', who: 'hei', show: true, x: 40, y: 100, dir: 1, label: '一个肌肤黝黑如墨的青年' },
        { t: 'say', li: [10], label: '魔焰一卷，从梵圣魔神身上洞穿而过' },
        { t: 'say', li: [11], label: '天外魔头' },
        { t: 'act', who: 'hanli', anim: 'pulse', dir: 1, dur: 1.1, label: '再化出三头六臂虚影' },
        { t: 'say', li: [12], label: '一具三头六臂的虚影，十丈之高' },
        { t: 'say', li: [13], label: '洞漩金光' },
        { t: 'say', li: [14], label: '金光罩住虚空，墨绿细线一闪而过' },
        { t: 'say', li: [15], label: '一颗头颅滚落而下' },
        { t: 'act', who: 'maliang', anim: 'fall', dir: -1, dur: 0.8, hold: true, label: '无头身躯翻身栽倒' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头收到血河前' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    zhanxian_out: {
      canon: '原著 V12C2429–C2430《天魔契约》：元婴被震碎；韩立收起储物镯；魔光以精血为价签下天魔契约，'
        + '契约期间身死则神魂尽归其所有、再无轮回；火须子为取回本命晶珠认主。'
        + '收尾十句直接读 MAP_STORIES.zhanxian_out。',
      title: '血河 · 天魔契约',
      opaque: '#180806',
      tone: 'dusk',
      zones: ZX2_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'maliang', x: 96,   y: 112, dir: -1, spr: 'maliang',     scale: 3.20, rot: 1.6, show: true },
        { id: 'hei',     x: 40,   y: 100, dir: 1,  spr: 'heitian',     scale: 2.60, show: false },
        { id: 'huoxu',   x: 158,  y: 108, dir: -1, spr: 'moyuanbeast', scale: 2.90, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '血河 · 尸身' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '血雾慢慢散' },
        { t: 'say', li: [0], label: '元婴被震得粉碎' },
        { t: 'say', li: [1], label: '在灵界，界面之力压着，它慢了半拍' },
        { t: 'say', li: [2], label: '他收起一只金灿灿的储物镯' },
        { t: 'actor', who: 'hei', show: true, x: 40, y: 100, dir: 1, label: '魔光从血雾里聚成形' },
        { t: 'say', li: [3], label: '神魂味道果然美味至极' },
        { t: 'say', li: [4], label: '每隔一段时间，贡献一份精血' },
        { t: 'say', li: [5], label: '契约期间身死，神魂尽归我' },
        { t: 'say', li: [6], label: '再无轮回' },
        { t: 'actor', who: 'huoxu', show: true, x: 158, y: 108, dir: -1, label: '火须子一言不发' },
        { t: 'say', li: [7], label: '它要取回本命晶珠，就得认主' },
        { t: 'say', li: [8], label: '一个吞过真仙的，一个要回仙界的' },
        { t: 'say', li: [9], label: '再没有人敢提「人族第一修士」' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头收到血河边' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    diyi: {
      canon: '原著（2483 岁）青元宫尽败灵界顶尖高手，被誉为「灵界第一大乘」：'
        + '白发老者拦在路中央，手里没有法宝，气息压得荒原发沉。开场四句直接读 MAP_STORIES.diyi。',
      title: '青元宫外 · 第一大乘',
      opaque: '#141311',
      tone: 'dusk',
      zones: DI_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'first', x: 60,   y: 112, dir: -1, spr: 'hermit', scale: 2.45, show: true },
        { id: 'hufa',  x: 168,  y: 110, dir: -1, spr: 'yecha',  scale: 2.25, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '青元宫外荒原' },
        { t: 'weather', kind: 'mist', speed: 0.8, label: '荒原风' },
        { t: 'say', li: [0], label: '白发老者拦在路中央' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头推近' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立停下' },
        { t: 'say', li: [1], label: '你若要往上走，先过我这关' },
        { t: 'say', li: [2], label: '第一大乘。这一战，是他等我' },
        { t: 'say', li: [3], label: '请' },
        { t: 'actor', who: 'hufa', show: true, x: 168, y: 110, dir: -1, label: '护法在后' },
        { t: 'act', who: 'first', anim: 'thrust', dir: -1, dur: 0.9, label: '老者抬手' },
        { t: 'cam', dx: 6, dy: -4, dur: 1.0, label: '镜头压到两人之间' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    diyi_out: {
      canon: '原著：他退了半步，抬手止住还想再上的护法，「……名号归你」。'
        + '收尾四句直接读 MAP_STORIES.diyi_out。',
      title: '青元宫外 · 名号归你',
      opaque: '#141311',
      tone: 'dusk',
      zones: DI_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'first', x: 60,   y: 112, dir: -1, spr: 'hermit', scale: 2.45, show: true },
        { id: 'hufa',  x: 168,  y: 110, dir: -1, spr: 'yecha',  scale: 2.25, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '名号归你' },
        { t: 'weather', kind: 'mist', speed: 0.8, label: '荒原风重又吹起来' },
        { t: 'act', who: 'first', anim: 'stepback', dir: -1, dur: 0.9, label: '他退了半步' },
        { t: 'say', li: [0], label: '抬手止住还想再上的护法' },
        { t: 'say', li: [1], label: '……名号归你' },
        { t: 'say', li: [2], label: '他输得不服，可他不赖' },
        { t: 'say', li: [3], label: '灵界第一大乘，换了人' },
        { t: 'act', who: 'hufa', anim: 'guard', dir: -1, dur: 0.9, label: '护法收势' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 0.9, label: '韩立还了一礼' },
        { t: 'weather', kind: 'mist', speed: 0.7, label: '风从荒原那头过来' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    huimoyuan: {
      canon: '原著 V12C2434–C2435《再回魔源》《瓶灵回归》：鳞片上传出「两年后·真龙之岛·广灵道果大会」；'
        + '苦灵谷灵霄天柱自开，黄瓶与青瓶相冲十几次，末了沉进青瓶；元魇圣祖迈出半步，被蟹道人挡回。'
        + '开场十四句直接读 MAP_STORIES.huimoyuan。',
      title: '苦灵谷 · 瓶灵回归',
      opaque: '#171717',
      tone: 'dusk',
      zones: HM2_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 118, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'yuanyan', x: 150,  y: 112, dir: -1, spr: 'yuanyan', scale: 3.10, show: false },
        { id: 'xiedao',  x: 20,   y: 114, dir: -1, spr: 'hermit',  scale: 2.25, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '苦灵谷' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '灰濛濛的荒原' },
        { t: 'say', li: [0], label: '银色鳞片浮出一行古文' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头推向天柱' },
        { t: 'say', li: [1], label: '广灵道果。服下可暂凝广灵道体' },
        { t: 'say', li: [2], label: '他把行程划给南宫婉' },
        { t: 'say', li: [3], label: '……小心' },
        { t: 'say', li: [4], label: '她从不劝我别去。只说小心' },
        { t: 'say', li: [5], label: '魔界荒原上，一道墨绿剑光裂开' },
        { t: 'say', li: [6], label: '瓶子在这里有感应。瓶灵，就在这一界' },
        { t: 'say', li: [7], label: '苦灵谷上空，灵霄天柱自己冲了出来' },
        { t: 'zone', name: '黄瓶黄光', show: true, a: 0.34, label: '黄光落地化作淡黄小瓶' },
        { t: 'say', li: [8], label: '两颗豆粒大的黑眼珠直直盯着它' },
        { t: 'say', li: [9], label: '它想合进来。可这躯壳在我手里' },
        { t: 'say', li: [10], label: '冲了十几次，都被墨绿光纹弹开' },
        { t: 'actor', who: 'yuanyan', show: true, x: 150, y: 112, dir: -1, label: '元魇圣祖自谷外走近' },
        { t: 'say', li: [11], label: '这等异宝，竟在我苦灵岛下藏了几万年' },
        { t: 'actor', who: 'xiedao', show: true, x: 20, y: 114, dir: -1, label: '蟹道人挪到阵前' },
        { t: 'say', li: [12], label: '银弧一阵缭绕，一言不发' },
        { t: 'say', li: [13], label: '那半步收了回去' },
        { t: 'say', li: [14], label: '黄瓶沉进青瓶，掌天瓶又全了' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头收到两瓶合一' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    daoguo: {
      canon: '原著 V12C2439–C2440《交易、大会》《得果》：龙族以禁制圈出山林，'
        + '「抢到手的，才算自己的」；大树化为光头巨人、白象冲出，天象尊者认输递道牌。'
        + '开场十三句直接读 MAP_STORIES.daoguo，收尾四句读 daoguo_out。',
      title: '真龙之岛 · 广灵道果大会',
      opaque: '#121709',
      tone: 'day',
      zones: DG2_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',         scale: 2.30, show: true },
        { id: 'jin',    x: 120,  y: 112, dir: -1, spr: 'hermit',        scale: 2.40, show: false },
        { id: 'xiang',  x: 40,   y: 110, dir: -1, spr: 'beast4big',    scale: 3.30, show: false },
        { id: 'seng',   x: 40,   y: 112, dir: -1, spr: 'mo',            scale: 2.35, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '禁制山林' },
        { t: 'weather', kind: 'mist', speed: 0.8, label: '林间青雾' },
        { t: 'say', li: [0], label: '禁制一开，里面是一整片看不见边的密林' },
        { t: 'actor', who: 'jin', show: true, x: 120, y: 112, dir: -1, label: '金长老立在林口' },
        { t: 'say', li: [1], label: '道果就在林中。抢到手的，才算自己的' },
        { t: 'say', li: [2], label: '丰月真君、天雀子、般若散人……都是老怪物' },
        { t: 'say', li: [3], label: '几棵大树一模糊，化作百丈光头巨人' },
        { t: 'say', li: [4], label: '来得好' },
        { t: 'say', li: [5], label: '剑光绞开雷火，三头六臂魔神冲出' },
        { t: 'say', li: [6], label: '数里外的巨树上传来一声惊咦' },
        { t: 'actor', who: 'xiang', show: true, x: 40, y: 110, dir: -1, label: '千丈白象冲出地面' },
        { t: 'say', li: [7], label: '地面塌出一个光滑的巨大盆地' },
        { t: 'say', li: [8], label: '原来是天象尊者。怪不得有这一手化木为灵' },
        { t: 'say', li: [9], label: '瓶口青光一闪，墨绿锁链绕上象身' },
        { t: 'actor', who: 'xiang', show: false, label: '巨象寸寸碎裂' },
        { t: 'actor', who: 'seng', show: true, x: 40, y: 112, dir: -1, label: '露出一个身披白袈裟的僧人' },
        { t: 'say', li: [10], label: '住手！贫僧认输——道牌给你' },
        { t: 'say', li: [11], label: '一枚淡银牌子飞了过来' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头收到林中' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    daoguo_out: {
      canon: '原著 V12C2440《得果》：道果只有一枚，他捏在掌心看了一眼便收进储物镯；'
        + '「飞升之劫前，配合他物一同服下方才稳妥」。收尾四句直接读 MAP_STORIES.daoguo_out。',
      title: '真龙之岛 · 得果',
      opaque: '#121709',
      tone: 'day',
      zones: DG2_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'jin',   x: 120,  y: 112, dir: -1, spr: 'hermit', scale: 2.40, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '得果' },
        { t: 'weather', kind: 'mist', speed: 0.75, label: '林间青雾' },
        { t: 'zone', name: '龙族禁制', show: true, a: 0.5, label: '禁制还未全收' },
        { t: 'say', li: [0], label: '道果只有一枚，他捏在掌心看了一眼' },
        { t: 'prop', who: 'hanli', n: 'pill', hand: 1, s: 1.2, label: '掌心那一枚道果' },
        { t: 'say', li: [1], label: '韩道友，倒是沉得住气' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他把道果收进镯中' },
        { t: 'say', li: [2], label: '收好才是正理——飞升之劫前，配合他物一同服下' },
        { t: 'act', who: 'jin', anim: 'nod', dir: -1, dur: 0.9, label: '金长老捻须' },
        { t: 'say', li: [3], label: '龙族长老们面面相觑' },
        { t: 'say', li: [4], label: '下一场要来的是谁，与我无关了' },
        { t: 'say', li: [5], label: '青虹冲天而起' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    renzu: {
      canon: '原著 V12C2441：高台上真龙目送青虹，金长老道破「神念已超出界面生灵承受的极限，根基看似稳固，'
        + '实则隐患重重」；轩辕杰以白虹落地，一年后韩立回青元宫闭关，出关那日劫云聚起。'
        + '开场十六句直接读 MAP_STORIES.renzu。',
      title: '真龙之岛 · 人族之变',
      opaque: '#12180f',
      tone: 'day',
      zones: RZ2_ZONES,
      actors: [
        { id: 'jin',  x: 10,   y: 112, dir: -1, spr: 'hermit', scale: 2.35, show: true },
        { id: 'bai',  x: 92,   y: 110, dir: -1, spr: 'nvxiu',  scale: 2.30, show: true },
        { id: 'lv',   x: -110, y: 110, dir: -1, spr: 'yecha',  scale: 2.30, show: true },
        { id: 'xuan', x: 158,  y: 112, dir: -1, spr: 'hermit', scale: 1.90, show: false },
        { id: 'hanli', x: -170, y: 118, dir: 1, spr: 'hanli',  scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '真龙之岛高台' },
        { t: 'weather', kind: 'clear', speed: 1, label: '海上晴' },
        { t: 'say', li: [0], label: '几头真龙目送那道青虹远去' },
        { t: 'cam', dx: 10, dy: -5, dur: 1.0, label: '镜头扫过台上' },
        { t: 'say', li: [1], label: '你们觉得，此人的神识如何' },
        { t: 'say', li: [2], label: '很强大。数一数二的存在' },
        { t: 'say', li: [3], label: '何止如此' },
        { t: 'say', li: [4], label: '这怎么可能' },
        { t: 'say', li: [5], label: '怕是只有真正神念的一小部分' },
        { t: 'say', li: [6], label: '超出我等界面生灵承受的极限' },
        { t: 'say', li: [7], label: '若无妥当之策，连性命都无法保住' },
        { t: 'say', li: [8], label: '不知此人自己，是否知道这隐患' },
        { t: 'say', li: [9], label: '就算现在不知，过些年也该发觉' },
        { t: 'actor', who: 'xuan', show: true, x: 158, y: 112, dir: -1, label: '一道白虹落在台前' },
        { t: 'say', li: [10], label: '天边另一道蛟龙般的白虹破空而来' },
        { t: 'say', li: [11], label: '轩辕族轩辕杰，拜见诸位龙族道友' },
        { t: 'say', li: [12], label: '长老们的目光全落到少年身上' },
        { t: 'actor', who: 'jin', show: false, label: '台上的人散了' },
        { t: 'actor', who: 'bai', show: false, label: '' },
        { t: 'actor', who: 'lv', show: false, label: '' },
        { t: 'actor', who: 'xuan', show: false, label: '' },
        { t: 'actor', who: 'hanli', show: true, x: -170, y: 118, dir: 1, label: '一年后回到无涯海' },
        { t: 'say', li: [13], label: '这两百年里，人族变了' },
        { t: 'say', li: [14], label: '我在关里坐着，外面已经换了一个人族' },
        { t: 'zone', name: '劫云', show: true, lit: 0.9, label: '出关那日，劫云聚起' },
        { t: 'say', li: [15], label: '飞升之劫，来了' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头抬高' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    fsjie: {
      canon: '原著 V12C2442–2443《飞升之劫》：正午阳气最浓，劫云压到头顶百丈；云里翻出一张脸，'
        + '天外魔君践诺而来。开场七句直接读 MAP_STORIES.fsjie，收尾五句读 fsjie_out。',
      title: '荒原 · 飞升之劫',
      opaque: '#0d1014',
      tone: 'storm',
      zones: FS2_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'mojun', x: 96,   y: 110, dir: -1, spr: 'heitian', scale: 3.00, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '飞升之劫' },
        { t: 'weather', kind: 'storm', speed: 1.1, label: '正午，阳气最浓' },
        { t: 'say', li: [0], label: '劫云压到头顶百丈' },
        { t: 'cam', dx: 10, dy: -8, dur: 1.1, label: '镜头上抬到劫云' },
        { t: 'say', li: [1], label: '大劫都过了。这一劫，不一样' },
        { t: 'say', li: [2], label: '云里翻出一张脸。不是雷，是魔' },
        { t: 'actor', who: 'mojun', show: true, x: 96, y: 110, dir: -1, label: '天外魔君落在荒原上' },
        { t: 'say', li: [3], label: '你渡飞升之劫，本座必来' },
        { t: 'say', li: [4], label: '天外魔君。当年那句话，他记到今天' },
        { t: 'say', li: [5], label: '来了，就别走了' },
        { t: 'act', who: 'hanli', anim: 'thrust', dir: 1, dur: 1.0, label: '劫雷与魔气一齐落下' },
        { t: 'say', li: [6], label: '荒原上，只剩一个人还站着' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    fsjie_out: {
      canon: '原著 V12C2443：魔君化身散去，最后一道劫雷也散了；金罡灭魔神雷还剩三成；'
        + '天上裂开一道门，门里只有光。收尾五句直接读 MAP_STORIES.fsjie_out。',
      title: '荒原 · 接引台',
      opaque: '#0d1014',
      tone: 'storm',
      zones: FS2_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'mojun', x: 96,   y: 110, dir: -1, spr: 'heitian', scale: 3.00, rot: 1.6, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '劫散' },
        { t: 'weather', kind: 'clear', speed: 0.8, label: '荒原安静下来' },
        { t: 'say', li: [0], label: '魔君的化身散了，劫雷也散了' },
        { t: 'say', li: [1], label: '金罡灭魔神雷还剩三成。够了' },
        { t: 'zone', name: '飞升之劫', lit: 0.3, label: '劫云散尽' },
        { t: 'say', li: [2], label: '天上裂开一道门。门里只有光' },
        { t: 'cam', dx: 8, dy: -8, dur: 1.2, label: '镜头抬向那道门' },
        { t: 'say', li: [3], label: '接引台。原来在这里' },
        { t: 'act', who: 'hanli', anim: 'step', dir: 1, dur: 1.0, label: '他抬脚往光里走' },
        { t: 'say', li: [4], label: '身后的三界，一下子远了' },
        { t: 'fade', from: 0, to: 1, dur: 1.3, label: '收场' }
      ]
    },
    xianjie: {
      canon: '原著 V12C2444《仙界·接引台》：接引台在云上，白得像一块没有字的碑；'
        + '台上没有接引的人，只有一道门，门后是光。开场五句直接读 MAP_STORIES.xianjie。',
      title: '真仙界 · 接引台',
      opaque: '#c8d0dc',
      tone: 'day',
      zones: XJ2_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.4, label: '真仙界 · 接引台' },
        { t: 'weather', kind: 'clear', speed: 0.8, label: '云上无风' },
        { t: 'say', li: [0], label: '接引台在云上，白得像一块没有字的碑' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.2, label: '镜头推上台面' },
        { t: 'say', li: [1], label: '人界、灵界、魔界。走了一辈子，只为站到这里' },
        { t: 'say', li: [2], label: '台上没有接引的人，只有一道门' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他看着门后的光' },
        { t: 'say', li: [3], label: '走了' },
        { t: 'act', who: 'hanli', anim: 'step', dir: 1, dur: 1.4, label: '他跨进门里' },
        { t: 'zone', name: '门后的光', a: 0.55, label: '光把台面吞了' },
        { t: 'say', li: [4], label: '身后的三界，一下子远了' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.2, label: '镜头退到云上' },
        { t: 'fade', from: 0, to: 1, dur: 1.4, label: '收场' }
      ]
    },
    zhandacheng: {
      canon: '原著后期支线：荒原上青袍人拦住新晋大乘试手，「同为大乘。这一战，躲不过」。'
        + '开场四句直接读 MAP_STORIES.zhandacheng，收尾三句读 zhandacheng_out。',
      title: '荒原 · 战大乘',
      opaque: '#141311',
      tone: 'dusk',
      zones: ZD_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'qing',  x: 60,   y: 112, dir: -1, spr: 'hermit', scale: 2.45, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '荒原 · 青袍人' },
        { t: 'weather', kind: 'mist', speed: 0.8, label: '荒原风' },
        { t: 'say', li: [0], label: '荒原上站着一个青袍人' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.0, label: '镜头推近' },
        { t: 'act', who: 'qing', anim: 'fist', dir: -1, dur: 0.9, label: '青袍人抱拳' },
        { t: 'say', li: [1], label: '新晋的大乘？我来试试' },
        { t: 'say', li: [2], label: '同为大乘。这一战，躲不过' },
        { t: 'say', li: [3], label: '出手吧' },
        { t: 'act', who: 'qing', anim: 'thrust', dir: -1, dur: 1.0, label: '青袍人先出手' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 0.9, label: '韩立抬手' },
        { t: 'cam', dx: 6, dy: -4, dur: 1.0, label: '镜头压到两人之间' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    zhandacheng_out: {
      canon: '原著后期支线：青袍人退了三步，血从袖口滴下来，看了韩立很久，转身走了；'
        + '地上落着一截玄天仙藤。收尾三句直接读 MAP_STORIES.zhandacheng_out。',
      title: '荒原 · 玄天仙藤',
      opaque: '#141311',
      tone: 'dusk',
      zones: ZD_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'qing',  x: 60,   y: 112, dir: -1, spr: 'hermit', scale: 2.45, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '战后' },
        { t: 'weather', kind: 'mist', speed: 0.78, label: '风把尘土压下去' },
        { t: 'say', li: [0], label: '青袍人退了三步，血从袖口滴下来' },
        { t: 'act', who: 'qing', anim: 'wipe', dir: -1, dur: 1.0, label: '他抹了一把袖口' },
        { t: 'act', who: 'qing', anim: 'gaze', dir: -1, dur: 1.2, hold: true, label: '他看了韩立很久' },
        { t: 'say', li: [1], label: '同为大乘，他输在准备不足' },
        { t: 'prop', who: 'hanli', n: 'feather', hand: 0, s: 1.1, label: '地上落着一截玄天仙藤' },
        { t: 'say', li: [2], label: '是他随身带的' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头落到地上' },
        { t: 'walk', who: 'qing', to: [196, 108], speed: 62, dur: 1.8, label: '青袍人转身走了' },
        { t: 'actor', who: 'qing', show: false, label: '荒原上只剩他一个' },
        { t: 'zone', name: '暮色', a: 0.30, label: '天色沉下去' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    shengshi: {
      canon: '原著后期支线：白袍使者站在大乘尸首旁，「圣岛不问对错，只问一句——你还要往上走吗」；'
        + '走前留一句：飞升那日，天外魔君会来。开场八句直接读 MAP_STORIES.shengshi。',
      title: '荒原 · 圣岛使者',
      opaque: '#141311',
      tone: 'dusk',
      zones: SS2_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 118, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'shizhe', x: 60,   y: 112, dir: -1, spr: 'hermit', scale: 2.35, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '荒原 · 尸首旁' },
        { t: 'weather', kind: 'mist', speed: 0.8, label: '风从尸首上刮过' },
        { t: 'say', li: [0], label: '白袍使者站在那具尸首旁边' },
        { t: 'actor', who: 'shizhe', show: true, x: 60, y: 112, dir: -1, label: '使者看了很久那滩血' },
        { t: 'say', li: [1], label: '死的是大乘。灵界的大乘，一只手数得过来' },
        { t: 'say', li: [2], label: '他不是来问罪的。他是来称我的斤两' },
        { t: 'say', li: [3], label: '他要试我，我奉陪' },
        { t: 'say', li: [4], label: '圣岛不问对错，只问一句——你还要往上走吗' },
        { t: 'say', li: [5], label: '往上。往上是什么，他比我清楚' },
        { t: 'say', li: [6], label: '走' },
        { t: 'act', who: 'shizhe', anim: 'bow', dir: -1, dur: 0.9, label: '使者拱了拱手' },
        { t: 'say', li: [7], label: '飞升那日，天外魔君会来' },
        { t: 'cam', dx: 8, dy: -5, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    heihu: {
      canon: '原著后期支线：黑葫城没有城墙，只有一圈黑石；城门口没人盘问，也没人抬眼。'
        + '韩立在城里走了一圈，用一笔不小的灵石买下一截玄天仙藤——这地方的规矩只有一条：付得起，就没人问你从哪来。'
        + '开场四句直接读 MAP_STORIES.heihu。',
      title: '魔界 · 黑葫城',
      opaque: '#141217',
      tone: 'night',
      zones: HH_ZONES,
      actors: [
        { id: 'hanli', x: -30, y: 92, dir: -1, spr: 'hanli',  scale: 2.30, show: true },
        { id: 'tan',   x: 96,  y: 60, dir: -1, spr: 'bandit', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '魔界边城' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '街上起了黑尘' },
        { t: 'say', li: [0], label: '没有城墙，只有一圈黑石' },
        { t: 'cam', dx: 10, dy: -4, dur: 1.1, label: '镜头推近摊前' },
        { t: 'say', li: [1], label: '什么都卖，什么都不问来路' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '他盯着摊上那截藤' },
        { t: 'prop', who: 'hanli', n: 'stone', hand: 1, s: 1.15, label: '数出一把灵石' },
        { t: 'act', who: 'hanli', anim: 'give', dir: 1, dur: 1.0, label: '灵石推过去' },
        { t: 'prop', who: 'hanli', n: null, label: '灵石脱手' },
        { t: 'prop', x: 10, y: 44, n: 'feather', s: 1.5, label: '摊上那一截玄天仙藤' },
        { t: 'say', li: [2], label: '一截藤，一笔不小的灵石' },
        { t: 'act', who: 'tan', anim: 'refuse', dir: -1, dur: 0.9, label: '摊主收了灵石，不抬眼' },
        { t: 'prop', who: 'hanli', n: 'pouch', hand: 1, s: 1.0, label: '仙藤揣进袖里' },
        { t: 'say', li: [3], label: '付得起，就没人问你从哪来' },
        { t: 'walk', who: 'hanli', to: [128, 98], speed: 66, dur: 1.5, label: '他往街心走' },
        { t: 'cam', dx: -6, dy: 3, dur: 1.1, label: '镜头跟着街面' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    baiguang: {
      canon: '原著后期支线：白光界天是白的、地也是白的；金差、石定两位大乘并坐，议的是螟虫之母的封印。'
        + '宝花的土皇钉还钉在螟虫之母身上，这里不是拔钉子的地方；金差只丢下一句「……出去」。'
        + '开场五句直接读 MAP_STORIES.baiguang。',
      title: '白光界 · 会商',
      opaque: '#e6ebf2',
      tone: 'day',
      zones: BG_ZONES,
      actors: [
        { id: 'hanli',   x: -170, y: 130, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'jindai',  x: -80,  y: 96,  dir: 1,  spr: 'hermit', scale: 2.30, show: false },
        { id: 'shiding', x: 50,   y: 100, dir: -1, spr: 'hermit', scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.4, label: '白光界' },
        { t: 'weather', kind: 'clear', speed: 0.8, label: '白得没有影子' },
        { t: 'say', li: [0], label: '天是白的，地也是白的' },
        { t: 'actor', who: 'jindai', show: true, x: -80, y: 96, dir: 1, label: '金差盘坐在案后' },
        { t: 'actor', who: 'shiding', show: true, x: 50, y: 100, dir: -1, label: '石定盘坐在另一旁' },
        { t: 'act', who: 'jindai', anim: 'sit', dur: 2.4, hold: true, label: '金差盘膝不动' },
        { t: 'act', who: 'shiding', anim: 'sit', dur: 2.4, hold: true, label: '石定也不动' },
        { t: 'cam', dx: -8, dy: 6, dur: 1.2, label: '镜头推近两位大乘' },
        { t: 'say', li: [1], label: '这一界并非我来的地方' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他看向案上' },
        { t: 'prop', x: -50, y: 122, n: 'map', s: 1.25, label: '案上摊开封印舆图' },
        { t: 'say', li: [2], label: '土皇钉还钉着。这里不是拔钉子的地方' },
        { t: 'act', who: 'jindai', anim: 'refuse', dir: 1, dur: 0.9, label: '金差抬手一挥' },
        { t: 'say', li: [3], label: '……出去。' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.9, label: '韩立拱了拱手' },
        { t: 'say', li: [4], label: '先问清封印，再走' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.1, label: '镜头退回白光里' },
        { t: 'fade', from: 0, to: 1, dur: 1.4, label: '收场' }
      ]
    },
    baiguang_out: {
      canon: '原著后期支线：会商散了，白光界的裂缝合上；韩立退出来时手里多了一截仙藤，'
        + '身后像什么都没发生过。收尾三句直接读 MAP_STORIES.baiguang_out。',
      title: '白光界 · 裂缝',
      opaque: '#e6ebf2',
      tone: 'day',
      zones: BG_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 130, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.0, label: '会商散了' },
        { t: 'weather', kind: 'clear', speed: 0.8, label: '白光里没有风' },
        { t: 'zone', name: '白光', a: 0.95, label: '白光涨满，裂缝合上' },
        { t: 'cam', dx: -8, dy: 4, dur: 1.2, label: '镜头对着那片白光' },
        { t: 'say', li: [0], label: '韩立退出来时，手里多了一截仙藤' },
        { t: 'prop', who: 'hanli', n: 'feather', hand: 1, s: 1.3, label: '袖口露出那一截藤' },
        { t: 'act', who: 'hanli', anim: 'wipe', dir: 1, dur: 1.0, label: '他把藤往里按了按' },
        { t: 'prop', who: 'hanli', n: 'pouch', hand: 1, s: 1.0, label: '揣进袖里' },
        { t: 'say', li: [1], label: '（险。）' },
        { t: 'zone', name: '白光', a: 0.28, label: '白光退下去' },
        { t: 'say', li: [2], label: '像什么都没发生过' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.2, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    tianmo: {
      canon: '原著后期支线：荒原上黑肤青年从魔焰里走出，手里捏着一缕近乎透明的神魂；'
        + '他要韩立签下契约——此后做他的影子，代价是每隔一段时间献一份精血，'
        + '若在契约期间意外身死，神魂力量便全归他吸纳，从此再无轮回。开场八句直接读 MAP_STORIES.tianmo。',
      title: '荒原 · 天魔契约',
      opaque: '#1a1216',
      tone: 'night',
      zones: TM_ZONES,
      actors: [
        { id: 'hanli', x: -150, y: 118, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'mogu',  x: 80,   y: 112, dir: -1, spr: 'mo2',   scale: 2.55, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '荒原 · 魔焰' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '风里全是焦味' },
        { t: 'say', li: [0], label: '黑肤青年从魔焰里走出来' },
        { t: 'actor', who: 'mogu', show: true, x: 80, y: 112, dir: -1, label: '他手里捏着一缕神魂' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头推到两人之间' },
        { t: 'say', li: [1], label: '这名修士的神魂，味道果然美味' },
        { t: 'say', li: [2], label: '这东西跟着我，比跟着别人好' },
        { t: 'act', who: 'mogu', anim: 'point', dir: -1, dur: 0.9, label: '他指了指自己的影子' },
        { t: 'say', li: [3], label: '签了它。此后我做你的影子' },
        { t: 'prop', x: 0, y: 140, n: 'talisman', s: 3.2, label: '契约摊在两人之间' },
        { t: 'say', li: [4], label: '代价：精血，还有神魂' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立低头看着那张符' },
        { t: 'say', li: [5], label: '（再无轮回。）' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.9, label: '他把拳一收' },
        { t: 'say', li: [6], label: '签。' },
        { t: 'zone', name: '魔焰地阵', lit: 0.85, label: '墨迹亮了一下' },
        { t: 'zone', name: '魔焰地阵', lit: 0.18, label: '又暗下去' },
        { t: 'say', li: [7], label: '它已经在生效了' },
        { t: 'cam', dx: -6, dy: 4, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    huirenjie: {
      canon: '原著后期·重回人界：五里沟旧居早已换了瓦房大院，只有韩家祠堂还是老样子；'
        + '村人只当他是过路的散修，没人认出一个姓韩的。他在祠前站了很久，走的时候没有回头。'
        + '开场五句直接读 MAP_STORIES.huirenjie。',
      title: '人界 · 五里沟旧居',
      opaque: '#2f2a22',
      tone: 'day',
      zones: HR_ZONES,
      actors: [
        { id: 'hanli', x: -30,  y: 120, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'cunren', x: 150, y: 66,  dir: -1, spr: 'cunfu', scale: 2.20, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '五里沟' },
        { t: 'weather', kind: 'clear', speed: 0.9, label: '午后的村子' },
        { t: 'say', li: [0], label: '旧村换了瓦房，祠堂还是老样子' },
        { t: 'cam', dx: -6, dy: 2, dur: 1.1, label: '镜头落到祠堂前' },
        { t: 'say', li: [1], label: '村子反倒比记忆里小' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他抬眼看了看门楣' },
        { t: 'walk', who: 'hanli', to: [-20, 74], speed: 46, dur: 1.5, label: '他往祠前走' },
        { t: 'say', li: [2], label: '没人认出一个姓韩的' },
        { t: 'walk', who: 'cunren', to: [-170, 62], speed: 40, dur: 2.0, label: '村人挑着担子过去' },
        { t: 'act', who: 'cunren', anim: 'gaze', dir: 1, dur: 1.0, label: '他只当是个过路散修' },
        { t: 'say', li: [3], label: '先去上柱香吧' },
        { t: 'act', who: 'hanli', anim: 'kneel', dir: 1, dur: 1.8, label: '他在祠前跪下' },
        { t: 'cam', dx: 4, dy: -4, dur: 1.2, label: '镜头压到香火' },
        { t: 'say', li: [4], label: '站了很久。走的时候，没有回头' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.2, label: '他叩了三个头' },
        { t: 'walk', who: 'hanli', to: [200, 112], speed: 58, dur: 1.8, label: '起身出村' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    linghuan: {
      canon: '仙界篇·灵寰界荒地：灰白荒地、遍地石头、漫天黄尘，骄阳炙烤；六七岁的柳乐儿'
        + '（鹅黄罗衣、双髻、手攥拨浪鼓）在前头跑，提朴刀的虬髯大汉在后头追；'
        + '草丛深处还躺着一个人，身上盖着破布。开场十一句直接读 MAP_STORIES.linghuan。',
      title: '灵寰界 · 荒地',
      opaque: '#8c8574',
      tone: 'day',
      zones: LHN_ZONES,
      actors: [
        { id: 'hanli', x: -80,  y: 128, dir: 1,  spr: 'hanli', scale: 2.30, rot: 1.55, show: true },
        { id: 'leer',  x: 150,  y: 110, dir: -1, spr: 'tongzi', scale: 1.80, show: false },
        { id: 'dahan', x: 210,  y: 104, dir: -1, spr: 'bandit', scale: 2.45, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.0, label: '灵寰界 · 荒地' },
        { t: 'weather', kind: 'mist', speed: 1.05, label: '黄尘漫天' },
        { t: 'say', li: [0], label: '灰白的荒地。遍地石头，漫天黄尘' },
        { t: 'actor', who: 'leer', show: true, x: 150, y: 110, dir: -1, label: '一个女童在跑' },
        { t: 'walk', who: 'leer', to: [-120, 112], speed: 120, dur: 1.6, label: '鹅黄罗衣，两个小髻' },
        { t: 'say', li: [1], label: '她右手攥着一只拨浪鼓' },
        { t: 'act', who: 'leer', anim: 'throw', dir: -1, dur: 0.8, label: '鼓面一转，一线青光飞出' },
        { t: 'say', li: [2], label: '草丛动了动，射出五六条青蛇' },
        { t: 'actor', who: 'dahan', show: true, x: 210, y: 104, dir: -1, label: '提朴刀的大汉追上来' },
        { t: 'walk', who: 'dahan', to: [120, 106], speed: 90, dur: 1.4, label: '尘土飞扬' },
        { t: 'say', li: [3], label: '十余丈外，一个虬髯大汉' },
        { t: 'act', who: 'dahan', anim: 'threaten', dir: -1, dur: 0.9, label: '他提刀喝了一声' },
        { t: 'say', li: [4], label: '妖孽，哪里跑！' },
        { t: 'cam', dx: 6, dy: 6, dur: 1.2, label: '镜头压向草丛' },
        { t: 'say', li: [5], label: '草丛深处还躺着一个人。他醒着，只是不想动' },
        { t: 'act', who: 'dahan', anim: 'gaze', dir: -1, dur: 1.0, hold: true, label: '带刀的人搜了一圈' },
        { t: 'say', li: [6], label: '只找到一地青蛇，没有再往深处看' },
        { t: 'say', li: [7], label: '（石头哥哥今天不能被找到。）' },
        { t: 'say', li: [8], label: '远处的号角响了起来' },
        { t: 'say', li: [9], label: '（不好。族里出事了。）' },
        { t: 'walk', who: 'dahan', to: [-200, 100], speed: 80, dur: 1.6, label: '追兵先退了' },
        { t: 'actor', who: 'dahan', show: false, label: '荒地上只剩风' },
        { t: 'say', li: [10], label: '她回头看了一眼草丛，还是走了' },
        { t: 'walk', who: 'leer', to: [-200, 108], speed: 70, dur: 1.6, label: '女童也跟着走了' },
        { t: 'actor', who: 'leer', show: false, label: '破布底下的人，一直没睁眼' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    suxing: {
      canon: '仙界篇·苏醒：他醒过来时头疼得像被人从后面敲过，记忆像碎掉的镜子一片片浮上来；'
        + '想起自己是灵界第一大乘、飞升过，却不知怎么会躺在这里。屋外拨浪鼓一响，柳乐儿在门口叫「石头哥哥」。'
        + '开场十二句直接读 MAP_STORIES.suxing。',
      title: '灵寰界 · 土屋',
      opaque: '#241c14',
      tone: 'indoor',
      zones: SX_ZONES,
      actors: [
        { id: 'hanli', x: 175,   y: 100, dir: -1, spr: 'hanli',  scale: 2.30, show: true },
        { id: 'leer',  x: -185,  y: 60,  dir: 1,  spr: 'tongzi', scale: 1.80, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.2, label: '土屋 · 醒来' },
        { t: 'weather', kind: 'clear', speed: 0.8, label: '屋里没有风' },
        { t: 'act', who: 'hanli', anim: 'writhe', dir: -1, dur: 1.4, hold: true, label: '头疼得像被人敲过' },
        { t: 'say', li: [0], label: '他醒过来的时候，头疼欲裂' },
        { t: 'act', who: 'hanli', anim: 'sit', dir: -1, dur: 1.6, hold: true, label: '他撑着坐起来' },
        { t: 'say', li: [1], label: '（我是谁。灵寰界。冷焰宗。）' },
        { t: 'say', li: [2], label: '记忆像碎掉的镜子' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.0, label: '他盯着自己的手' },
        { t: 'say', li: [3], label: '（我想起来了……）' },
        { t: 'say', li: [4], label: '（我是韩立，人族第一修士）' },
        { t: 'cam', dx: -6, dy: 4, dur: 1.2, label: '镜头推近' },
        { t: 'say', li: [5], label: '这话好像不是第一次在心里说' },
        { t: 'say', li: [6], label: '（飞升过。可我怎么会躺在这里。）' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: -1, dur: 1.0, label: '他把手攥了一下' },
        { t: 'say', li: [7], label: '（先想清楚我是谁，再说旁的。）' },
        { t: 'say', li: [8], label: '屋外，拨浪鼓的声音又响起来' },
        { t: 'actor', who: 'leer', show: true, x: -185, y: 60, dir: 1, label: '门口探出一个女童' },
        { t: 'say', li: [9], label: '石头哥哥，你醒了吗？' },
        { t: 'say', li: [10], label: '（石头哥哥。她叫我石头哥哥。）' },
        { t: 'say', li: [11], label: '（这个名字，先用着。）' },
        { t: 'cam', dx: 8, dy: -4, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    lingyan: {
      canon: '仙界篇·灵焰山脉通易谷：冷焰宗的藏经阁嵌在崖壁上，禁制一层套一层；韩立以瞒天过海'
        + '把阁里的玉简换成废石，崖顶压下冷焰老祖的神念虚影，金色光柱撞在无形波纹上层层碎裂。'
        + '他以「谪仙、有伤在身」给足对方台阶。开场十三句直接读 MAP_STORIES.lingyan。',
      title: '灵焰山脉 · 通易谷',
      opaque: '#2b2620',
      tone: 'dusk',
      zones: LY2_ZONES,
      actors: [
        { id: 'hanli', x: -150, y: 120, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'laozu', x: 70,   y: 92,  dir: -1, spr: 'hermit', scale: 2.70, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.0, label: '通易谷' },
        { t: 'weather', kind: 'clear', speed: 0.8, label: '谷里没有风' },
        { t: 'say', li: [0], label: '藏经阁嵌在崖壁上，禁制一层套一层' },
        { t: 'cam', dx: -6, dy: -4, dur: 1.2, label: '镜头抬向崖壁' },
        { t: 'say', li: [1], label: '（逆丹诀，先天紫气。要拿，就一次拿够。）' },
        { t: 'act', who: 'hanli', anim: 'read', dir: 1, dur: 1.4, label: '他把玉简一枚枚换出来' },
        { t: 'prop', who: 'hanli', n: 'jade', hand: 1, s: 1.1, label: '手里攥着两枚功法玉简' },
        { t: 'say', li: [2], label: '瞒天过海，偷梁换柱' },
        { t: 'actor', who: 'laozu', show: true, x: 70, y: 92, dir: -1, label: '一团金光从崖顶压下来' },
        { t: 'act', who: 'laozu', anim: 'threaten', dir: -1, dur: 0.9, label: '神念虚影现出人形' },
        { t: 'say', li: [3], label: '是冷焰老祖的神念所化虚影' },
        { t: 'cam', dx: 8, dy: -6, dur: 1.1, label: '镜头推近虚影' },
        { t: 'say', li: [4], label: '这些都是本宗的秘传功法玉简' },
        { t: 'say', li: [5], label: '（一具虚影而已。撞上去，先碎的是它。）' },
        { t: 'act', who: 'laozu', anim: 'thrust', dir: -1, dur: 1.0, label: '金色光柱压下来' },
        { t: 'say', li: [6], label: '光柱撞在无形波纹上，层层碎裂' },
        { t: 'zone', name: '阁前禁制', a: 0.85, label: '禁制波纹亮起' },
        { t: 'say', li: [7], label: '怎……怎么可能？阁下是谪仙？' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他收起玉简，站定' },
        { t: 'say', li: [8], label: '偶然流落到这灵寰界，对于贵宗并无恶意' },
        { t: 'say', li: [9], label: '有伤在身，才来拿一些典籍参详一二' },
        { t: 'say', li: [10], label: '流落？有伤在身？' },
        { t: 'say', li: [11], label: '（有伤在身的谪仙，和一个元婴修士，价钱差得很远。）' },
        { t: 'say', li: [12], label: '这件事没有下文。他给的正是台阶' },
        { t: 'walk', who: 'hanli', to: [180, 118], speed: 58, dur: 1.8, label: '他往谷外退' },
        { t: 'say', li: [13], label: '（得走了。这地方藏不住多久。）' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    lingyan_out: {
      canon: '仙界篇·通易谷收尾：典籍到手，韩立一步没停地往谷外退；宗内护法追了半程，'
        + '撞上那道无形的界壁，闷哼着退了回去。收尾三句直接读 MAP_STORIES.lingyan_out。',
      title: '通易谷 · 界壁',
      opaque: '#2b2620',
      tone: 'dusk',
      zones: LY2_ZONES,
      actors: [
        { id: 'hanli', x: -150, y: 120, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'hufa',  x: 200,  y: 106, dir: -1, spr: 'guard', scale: 2.35, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '典籍到手' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '谷口起雾' },
        { t: 'say', li: [0], label: '他一步没停地往谷外退' },
        { t: 'actor', who: 'hufa', show: true, x: 200, y: 106, dir: -1, label: '宗内护法追了上来' },
        { t: 'walk', who: 'hufa', to: [-20, 110], speed: 120, dur: 1.4, label: '追了半程' },
        { t: 'zone', name: '阁前禁制', a: 0.9, label: '无形界壁亮起' },
        { t: 'act', who: 'hufa', anim: 'refuse', dir: -1, dur: 1.0, label: '撞上界壁，闷哼一声' },
        { t: 'walk', who: 'hufa', to: [200, 108], speed: 96, dur: 1.2, label: '被弹了回去' },
        { t: 'say', li: [1], label: '（一具虚影能撞碎，十几个真人呢？不知道。）' },
        { t: 'actor', who: 'hufa', show: false, label: '谷口没人了' },
        { t: 'zone', name: '阁前禁制', a: 0.28, label: '界壁暗下去' },
        { t: 'say', li: [2], label: '冷焰老祖在祖殿里坐了整整一夜' },
        { t: 'cam', dx: -8, dy: 4, dur: 1.2, label: '镜头退向谷外' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    xiaoping: {
      canon: '仙界篇·掌天瓶失而复得：袖中忽然一热，他摸出一只巴掌大的青瓶，瓶身墨绿灵纹一道道亮着；'
        + '瓶口朝上，一片青光升起又落下，三滴绿色液体凝在瓶底。他把瓶子贴额收好——在灵寰界，它比他的命值钱。'
        + '开场十二句直接读 MAP_STORIES.xiaoping。',
      title: '灵寰界 · 掌天瓶',
      opaque: '#262019',
      tone: 'dusk',
      zones: XP_ZONES,
      actors: [
        { id: 'hanli', x: -80, y: 120, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'leer',  x: 120, y: 114, dir: -1, spr: 'tongzi', scale: 1.80, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '灵寰界 · 坡地' },
        { t: 'weather', kind: 'clear', speed: 0.85, label: '坡上没什么风' },
        { t: 'say', li: [0], label: '袖中忽然一热' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 1.1, label: '他往袖里一摸' },
        { t: 'prop', who: 'hanli', n: 'bottle', hand: 1, s: 2.6, label: '摸出一只巴掌大的青瓶' },
        { t: 'say', li: [1], label: '（什么——）' },
        { t: 'say', li: [2], label: '瓶身墨绿灵纹，一道道亮着' },
        { t: 'cam', dx: 6, dy: -4, dur: 1.2, label: '镜头推近瓶身' },
        { t: 'say', li: [3], label: '（掌天瓶。）' },
        { t: 'say', li: [4], label: '（它回来了。）' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 1.0, label: '瓶口朝上' },
        { t: 'say', li: [5], label: '一片青光升起又落下，三滴绿液凝在瓶底' },
        { t: 'say', li: [6], label: '（原来是这个。）' },
        { t: 'say', li: [7], label: '（丢了它，我连自己是谁都快忘了。）' },
        { t: 'act', who: 'hanli', anim: 'wipe', dir: 1, dur: 1.0, label: '他把瓶子贴额收好' },
        { t: 'prop', who: 'hanli', n: null, label: '青瓶进了袖里' },
        { t: 'say', li: [8], label: '这东西不能让任何人看见' },
        { t: 'actor', who: 'leer', show: true, x: 120, y: 114, dir: -1, label: '柳乐儿从坡下跑上来' },
        { t: 'say', li: [9], label: '石头哥哥，你今天捡到什么了？' },
        { t: 'say', li: [10], label: '（这丫头。）' },
        { t: 'say', li: [11], label: '（捡到一件不能告诉你的东西。）' },
        { t: 'cam', dx: -6, dy: 2, dur: 1.1, label: '镜头拉开' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    tiangui: {
      canon: '仙界篇·天鬼出世：黑雾散开一线，百目天鬼走出来，每一只眼睛都在看；不能看它的眼，'
        + '看一眼魂就散一半。玄黄之索缠身、灵婴剑符一化三道钉住退路，它挣了七下，第八下认主，'
        + '缩成一只巴掌大的黑虫。开场十一句直接读 MAP_STORIES.tiangui。',
      title: '灵寰界 · 百目天鬼',
      opaque: '#141117',
      tone: 'night',
      zones: TG_ZONES,
      actors: [
        { id: 'hanli', x: -150, y: 120, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'tiangui', x: 70,  y: 108, dir: -1, spr: 'guiyao', scale: 2.85, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.1, label: '黑雾荒滩' },
        { t: 'weather', kind: 'mist', speed: 1.0, label: '黑雾压得很低' },
        { t: 'say', li: [0], label: '黑雾散开一线，百目天鬼走出来' },
        { t: 'actor', who: 'tiangui', show: true, x: 70, y: 108, dir: -1, label: '每一只眼睛都在看' },
        { t: 'say', li: [1], label: '（不能看它的眼。看一眼，魂就散一半。）' },
        { t: 'act', who: 'hanli', anim: 'throw', dir: 1, dur: 1.0, label: '玄黄之索自袖中飞出' },
        { t: 'act', who: 'tiangui', anim: 'writhe', dir: -1, dur: 1.2, label: '灵婴剑符钉住它的退路' },
        { t: 'say', li: [2], label: '缠上躯体，一化为三道' },
        { t: 'say', li: [3], label: '它挣了七下，第八下不动了' },
        { t: 'say', li: [4], label: '（认主。）' },
        { t: 'act', who: 'tiangui', anim: 'writhe', dir: -1, dur: 0.7, label: '第八下没挣动' },
        { t: 'actor', who: 'tiangui', show: false, label: '它缩成一只巴掌大的黑虫' },
        { t: 'cam', dx: 6, dy: -4, dur: 1.1, label: '镜头压到他掌心' },
        { t: 'say', li: [5], label: '落在掌心' },
        { t: 'say', li: [6], label: '连那具大乘级的傀儡也一并收了' },
        { t: 'say', li: [7], label: '（伤没好，但至少不漏了。）' },
        { t: 'say', li: [8], label: '远处有人在喊：在那边！追！' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他往声来处看了一眼' },
        { t: 'say', li: [9], label: '银月那边也出了变故，消息传到一半就断了' },
        { t: 'say', li: [10], label: '（先出去。账，留着以后算。）' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    tiangui_out: {
      canon: '仙界篇·天鬼收尾：收尾时顺手捡到两件异宝——一件银色鳞片、一件青铜小瓶；'
        + '鳞片上的古文是一句邀约。他没时间细看，天上已经裂了。收尾四句直接读 MAP_STORIES.tiangui_out。',
      title: '灵寰界 · 两件异宝',
      opaque: '#141117',
      tone: 'night',
      zones: TG_ZONES,
      actors: [
        { id: 'hanli', x: -60, y: 122, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '两件异宝' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '黑雾还没散' },
        { t: 'say', li: [0], label: '一件银色鳞片，一件青铜小瓶' },
        { t: 'prop', x: -110, y: 136, n: 'feather', s: 1.6, label: '地上一件银色鳞片' },
        { t: 'prop', x: -20,  y: 140, n: 'bottle',  s: 1.2, label: '还有一件青铜小瓶' },
        { t: 'say', li: [1], label: '鳞片上的古文他认得——那是一句邀约' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 1.1, label: '他弯腰拾起鳞片' },
        { t: 'cam', dx: 6, dy: -4, dur: 1.1, label: '镜头压到掌心' },
        { t: 'say', li: [2], label: '（又是这玩意儿。它到底是谁的。）' },
        { t: 'say', li: [3], label: '他没时间细看。天上已经裂了' },
        { t: 'zone', name: '夜色', a: 0.55, label: '天上裂开一线' },
        { t: 'cam', dx: -8, dy: -6, dur: 1.2, label: '镜头抬向天' },
        { t: 'fade', from: 0, to: 1, dur: 1.0, label: '收场' }
      ]
    },
    poxu: {
      canon: '仙界篇·破碎虚空：北斗异象，天空裂开一道缝，缝里不是星，是一层薄薄的膜；界壁在收，'
        + '这方世界留不住了。他把最后一点力气压进一击，虚空碎开，碎片像倒流的雨；'
        + '一个气泡从虚空里浮出来，裹住他慢慢往上。开场十句直接读 MAP_STORIES.poxu。',
      title: '灵寰界 · 破碎虚空',
      opaque: '#15121a',
      tone: 'night',
      zones: PX_ZONES,
      actors: [
        { id: 'hanli', x: -60, y: 120, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.2, label: '北斗异象' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '荒原上起了寒气' },
        { t: 'say', li: [0], label: '天空裂开一道缝，缝里不是星' },
        { t: 'cam', dx: 0, dy: -12, dur: 1.3, label: '镜头抬向那道缝' },
        { t: 'say', li: [1], label: '（界壁在收。这方世界留不住了。）' },
        { t: 'say', li: [2], label: '修士们疯了一样往裂缝里冲' },
        { t: 'say', li: [3], label: '（膜的另一头是什么，我也不知道。）' },
        { t: 'act', who: 'hanli', anim: 'thrust', dir: 1, dur: 1.2, label: '他把最后一点力气压进一击' },
        { t: 'say', li: [4], label: '虚空碎开，碎片像倒流的雨' },
        { t: 'say', li: [5], label: '破碎虚空' },
        { t: 'zone', name: '天裂', glow: 0.85, label: '天裂透出一线亮' },
        { t: 'say', li: [6], label: '一个气泡从虚空里浮出来' },
        { t: 'act', who: 'hanli', anim: 'sit', dir: 1, dur: 1.8, hold: true, label: '气泡裹住他，慢慢往上' },
        { t: 'say', li: [7], label: '（总有一天，我会回来把这条路走完。）' },
        { t: 'say', li: [8], label: '气泡里，韩立闭上眼' },
        { t: 'say', li: [9], label: '外面等着他的，是一整个叫「仙界」的地方' },
        { t: 'cam', dx: 8, dy: -8, dur: 1.3, label: '镜头跟着气泡上浮' },
        { t: 'fade', from: 0, to: 1, dur: 1.4, label: '收场' }
      ]
    },
    wumengdao: {
      canon: '仙界篇·乌蒙岛：气泡散尽，他已站在一片陌生的海上。岛外水幕垂着，陆坤老祖、鹄骨夫人、'
        + '寒丘三人等他给一个说法——「按照黑风海域规矩，我们愿意承认阁下对乌蒙岛的控制权」。'
        + '这一场没有真打：承认了身份，反而松了口气。三十六仙窍亮到第三十四，天色暗了，五衰来了。'
        + '开场十二句直接读 MAP_STORIES.wumengdao。',
      title: '黑风海域 · 乌蒙岛',
      opaque: '#1b2230',
      tone: 'dusk',
      zones: WM_ZONES,
      actors: [
        { id: 'hanli',  x: -190, y: 132, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'lu',     x: -50,  y: 96,  dir: -1, spr: 'hermit',  scale: 2.60, show: false },
        { id: 'hu',     x: 50,   y: 86,  dir: -1, spr: 'lufuren', scale: 2.20, show: false },
        { id: 'hanqiu', x: 150,  y: 92,  dir: -1, spr: 'qingyi',  scale: 2.30, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.2, label: '黑风海域' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '海面上起了薄雾' },
        { t: 'say', li: [0], label: '气泡散尽，他站在一片陌生的海上' },
        { t: 'actor', who: 'lu', show: true, x: -50, y: 96, dir: -1, label: '陆坤老祖' },
        { t: 'actor', who: 'hu', show: true, x: 50, y: 86, dir: -1, label: '鹄骨夫人' },
        { t: 'actor', who: 'hanqiu', show: true, x: 150, y: 92, dir: -1, label: '寒丘' },
        { t: 'say', li: [1], label: '岛外水幕垂下，站着三个人' },
        { t: 'act', who: 'hu', anim: 'bow', dir: -1, dur: 0.9, label: '鹄骨夫人先拱手' },
        { t: 'say', li: [2], label: '「我们愿意承认阁下对乌蒙岛的控制权」' },
        { t: 'act', who: 'hanqiu', anim: 'nod', dir: -1, dur: 0.8, label: '寒丘跟着点头' },
        { t: 'say', li: [3], label: '「今日之争斗也算是一场误会」' },
        { t: 'say', li: [4], label: '（柳石。这是这具身体的名字。）' },
        { t: 'say', li: [5], label: '（原来这边叫黑风海域。）' },
        { t: 'act', who: 'hanqiu', anim: 'point', dir: -1, dur: 1.0, label: '寒丘谈起法则之力' },
        { t: 'say', li: [6], label: '「对法则之力也需要多加了解才行」' },
        { t: 'say', li: [7], label: '（法则之力。三位道友倒是提醒了我。）' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他抬头看天' },
        { t: 'say', li: [8], label: '三人一拱手，退回岛上' },
        { t: 'walk', who: 'lu', to: [-60, 40], speed: 74, dur: 1.2, label: '陆坤退回岛上' },
        { t: 'walk', who: 'hu', to: [40, 30], speed: 74, dur: 1.2, label: '鹄骨夫人退回岛上' },
        { t: 'walk', who: 'hanqiu', to: [160, 36], speed: 74, dur: 1.2, label: '寒丘退回岛上' },
        { t: 'actor', who: 'lu', show: false, label: '水幕落下' },
        { t: 'actor', who: 'hu', show: false, label: '' },
        { t: 'actor', who: 'hanqiu', show: false, label: '' },
        { t: 'say', li: [9], label: '（不用再躲了。）' },
        { t: 'zone', name: '仙窍', glow: 0.85, a: 0.9, label: '三十六仙窍逐个亮起' },
        { t: 'say', li: [10], label: '亮到第三十四个时，天色暗了' },
        { t: 'zone', name: '暮色', a: 0.62, label: '天色压下来' },
        { t: 'say', li: [11], label: '五衰。来了。' },
        { t: 'cam', dx: 10, dy: -8, dur: 1.3, label: '镜头推向他' },
        { t: 'fade', from: 0, to: 1, dur: 1.4, label: '收场' }
      ]
    },
    chulong: {
      canon: '仙界篇·烛龙道白玉峰顶：十名金仙道主分坐两侧，呼言道人与云霓站在人群里脸色都变了；'
        + '萧晋寒带着天庭的人从虚空里走出来。百里炎是烛龙道第一道主，修为最高却常年闭关不管事，'
        + '真正掌控宗门与资源的是那十位道主。影卫来路很杂：轮回殿的悬赏、烛龙道的人、天庭的差，'
        + '最后全搅到一座峰上。开场十句读 MAP_STORIES.chulong，收尾四句读 chulong_out。',
      title: '烛龙道 · 白玉峰顶',
      opaque: '#2a2e3a',
      tone: 'day',
      zones: CL_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 126, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        { id: 'baili',  x: 20,   y: -10, dir: -1, spr: 'hermit',      scale: 2.70, show: true },
        { id: 'xiao',   x: 150,  y: -30, dir: -1, spr: 'xiaojinhan',  scale: 3.10, show: false },
        { id: 'huyan',  x: -190, y: 46,  dir: 1,  spr: 'daoshi',      scale: 2.15, show: true },
        { id: 'yunni',  x: -150, y: 64,  dir: 1,  spr: 'yanfuren',    scale: 2.00, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.2, label: '白玉峰顶' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '峰顶云海翻着' },
        { t: 'say', li: [0], label: '十名金仙道主分坐两侧' },
        { t: 'cam', dx: 0, dy: -10, dur: 1.2, label: '镜头扫过两侧道主' },
        { t: 'say', li: [1], label: '一个银须男子从虚空里走了出来' },
        { t: 'actor', who: 'xiao', show: true, x: 150, y: -30, dir: -1, label: '身后还跟着人' },
        { t: 'act', who: 'xiao', anim: 'point', dir: -1, dur: 1.0, label: '萧晋寒指过来' },
        { t: 'say', li: [2], label: '「仙界的秩序，不该由你们来破。」' },
        { t: 'say', li: [3], label: '百里炎被困在阵中' },
        { t: 'zone', name: '合击阵', glow: 0.55, label: '阵光亮起' },
        { t: 'say', li: [4], label: '（烛龙道这是内乱，被人顺手插了一脚。）' },
        { t: 'say', li: [5], label: '更远处有影卫在动，来路很杂' },
        { t: 'say', li: [6], label: '（轮回殿，那伙被天庭追着跑的人。）' },
        { t: 'say', li: [7], label: '真正掌控宗门和资源的是那十位道主' },
        { t: 'act', who: 'xiao', anim: 'taunt', dir: -1, dur: 0.9, label: '萧晋寒抬手一让' },
        { t: 'say', li: [8], label: '「今日之事，与道友无关，站远些。」' },
        { t: 'act', who: 'hanli', anim: 'stepback', dir: 1, dur: 1.0, label: '他退了半步' },
        { t: 'say', li: [9], label: '（要紧的是——别挡我的路。）' },
        { t: 'cam', dx: -10, dy: 6, dur: 1.2, label: '镜头退开' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    chulong_out: {
      canon: '仙界篇·烛龙道收尾：第一道主还在，阵还在，天庭的人还在；他从峰顶退出去的时候，'
        + '没有一个人多看他一眼。他记住的是谁在峰上、谁没在峰上。四句读 chulong_out。',
      title: '烛龙道 · 退峰',
      opaque: '#2a2e3a',
      tone: 'dusk',
      zones: CL_ZONES,
      actors: [
        { id: 'hanli', x: -40, y: 126, dir: -1, spr: 'hanli',      scale: 2.30, show: true },
        { id: 'baili', x: 190, y: -10, dir: -1, spr: 'hermit',     scale: 2.70, show: true },
        { id: 'xiao',  x: 160,  y: -30, dir: -1, spr: 'xiaojinhan', scale: 3.10, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '峰顶还在' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '云海还在' },
        { t: 'zone', name: '合击阵', glow: 0.55, label: '阵还亮着' },
        { t: 'say', li: [0], label: '第一道主还在，阵还在' },
        { t: 'act', who: 'hanli', anim: 'stepback', dir: -1, dur: 1.1, label: '他往峰下退' },
        { t: 'walk', who: 'hanli', to: [-260, 140], speed: 90, dur: 1.4, label: '从峰顶退出去' },
        { t: 'say', li: [1], label: '没有一个人多看他一眼' },
        { t: 'say', li: [2], label: '（我只记住谁在峰上、谁没在峰上。）' },
        { t: 'say', li: [3], label: '（冥寒仙府。该去见见那位坐客了。）' },
        { t: 'cam', dx: -12, dy: 4, dur: 1.3, label: '镜头跟着他下峰' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    huijie: {
      canon: '仙界篇·冥寒仙府：整座府邸定格在崩塌那一刻，碎瓦悬在半空；三人假扮散修贴着残破禁制往里走。'
        + '长廊两侧立着石像——一尊老年道士，一尊宫装女子。他随手一掌把墙根一具莹白骨架打散，'
        + '骨粉里浮起无生道人的残魂，自称无生剑宗创派祖师，说天庭一直隐瞒灰界的存在。'
        + '开场十五句读 MAP_STORIES.huijie。',
      title: '冥寒仙府 · 石中坐客',
      opaque: '#191b20',
      tone: 'cave',
      zones: HJ_ZONES,
      actors: [
        { id: 'hanli', x: -60, y: 126, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'wusheng', x: 150, y: 40, dir: -1, spr: 'daoshi', scale: 1.70, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.2, label: '冥寒仙府' },
        { t: 'weather', kind: 'mist', speed: 0.6, label: '府里没有风' },
        { t: 'say', li: [0], label: '整座府邸定格在崩塌那一刻' },
        { t: 'cam', dx: 0, dy: -10, dur: 1.3, label: '镜头抬起，碎瓦悬在半空' },
        { t: 'say', li: [1], label: '三个人假扮散修往里走' },
        { t: 'act', who: 'hanli', anim: 'sneak', dir: 1, dur: 1.2, label: '贴着禁制走' },
        { t: 'say', li: [2], label: '长廊两侧立着石像' },
        { t: 'say', li: [3], label: '一尊宫装女子，身形比男子还高' },
        { t: 'say', li: [4], label: '（换上合体甲胄，倒更衬这身段。）' },
        { t: 'act', who: 'hanli', anim: 'palm', dir: 1, dur: 1.0, label: '随手一掌' },
        { t: 'zone', name: '莹白骨架', a: 0.35, label: '骨架被打得散架' },
        { t: 'say', li: [5], label: '罡气把墙根一具骨架打得散架' },
        { t: 'actor', who: 'wusheng', show: true, x: 150, y: 40, dir: -1, label: '骨粉里浮起一缕残魂' },
        { t: 'say', li: [6], label: '「一巴掌就把道爷这副骨头打成了齑粉。」' },
        { t: 'say', li: [7], label: '（模样身形，跟廊下那尊石像一模一样。）' },
        { t: 'act', who: 'wusheng', anim: 'taunt', dir: -1, dur: 0.9, label: '老道一甩袖子' },
        { t: 'say', li: [8], label: '「道爷便是无生剑宗的创派祖师。」' },
        { t: 'say', li: [9], label: '（这地方连一块碎瓦都记得自己是怎么碎的。）' },
        { t: 'say', li: [10], label: '老道絮絮叨叨，说天庭隐瞒灰界' },
        { t: 'say', li: [11], label: '「灰界生物修炼得道，便叫灰仙。」' },
        { t: 'say', li: [12], label: '（这笔账，往后再算。）' },
        { t: 'say', li: [13], label: '界外还有界，别把这一界当全了' },
        { t: 'actor', who: 'wusheng', show: false, label: '残魂散了' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他往府邸深处去了' },
        { t: 'say', li: [14], label: '（要过去，得从积鳞空境的深渊里走。）' },
        { t: 'cam', dx: 12, dy: 0, dur: 1.3, label: '镜头跟着他往深处' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    shijin: {
      canon: '仙界篇·积鳞空境深渊：下探近千丈，崖台上散着数十具枯骨，一脚踩下去骨粉混着幽绿磷火。'
        + '他把枯骨扫落崖下，三道光落台——蟹道人、金童、白玉貔貅。他还要往更深处闭关，'
        + '三日后崖壁被撞开，太乙境噬金仙挤了进来；五彩晶矛破空，金童横身挡在他前面。'
        + '开场十四句读 MAP_STORIES.shijin，收尾七句读 shijin_out。',
      title: '积鳞空境 · 深渊崖台',
      opaque: '#12140f',
      tone: 'night',
      zones: SJ2_ZONES,
      actors: [
        { id: 'hanli',  x: -170, y: 126, dir: 1,  spr: 'hanli',    scale: 2.30, show: true },
        { id: 'xie',    x: -30,  y: 100, dir: -1, spr: 'daoshi',   scale: 2.20, show: true },
        { id: 'jintong', x: 90,  y: 108, dir: -1, spr: 'jintongzi', scale: 1.90, show: true },
        { id: 'shijin', x: 130,  y: -10, dir: -1, spr: 'shijin',   scale: 5.00, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.2, label: '深渊崖台' },
        { t: 'weather', kind: 'mist', speed: 0.7, label: '磷火飘起来' },
        { t: 'say', li: [0], label: '下探近千丈，台上散着数十具枯骨' },
        { t: 'act', who: 'hanli', anim: 'wipe', dir: 1, dur: 1.2, label: '挥袖把枯骨扫落崖下' },
        { t: 'zone', name: '崖台枯骨', a: 0.25, label: '枯骨滚下崖去' },
        { t: 'say', li: [1], label: '三道光同时落在台上' },
        { t: 'say', li: [2], label: '「好重的煞气……」' },
        { t: 'say', li: [3], label: '「大叔，这里是……」' },
        { t: 'say', li: [4], label: '（煞气到了这里，他们还顶得住。）' },
        { t: 'say', li: [5], label: '「你们暂且留在这里，我还要往更深处闭关。」' },
        { t: 'say', li: [6], label: '「上面交给我们。」' },
        { t: 'act', who: 'hanli', anim: 'step', dir: -1, dur: 1.0, label: '他往下去了' },
        { t: 'say', li: [7], label: '崖台上的磷火，一盏一盏自己亮起来' },
        { t: 'say', li: [8], label: '三日后，深渊上方传来一声闷响' },
        { t: 'zone', name: '煞气', glow: 0.5, label: '崖壁被撞开' },
        { t: 'actor', who: 'shijin', show: true, x: 130, y: -10, dir: -1, label: '一只金色的东西挤了进来' },
        { t: 'act', who: 'shijin', anim: 'taunt', dir: -1, dur: 1.0, label: '六足，前肢像钢矛' },
        { t: 'say', li: [9], label: '太乙境噬金仙' },
        { t: 'say', li: [10], label: '（它怎么会追到这里。）' },
        { t: 'say', li: [11], label: '「大叔——！」' },
        { t: 'walk', who: 'jintong', to: [-10, 118], speed: 130, dur: 1.1, label: '金童横身挡在他前面' },
        { t: 'say', li: [12], label: '一道五彩晶矛破空而至' },
        { t: 'say', li: [13], label: '（不能让它近身。真言宝轮——定。）' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.2, hold: true, label: '真言宝轮' },
        { t: 'cam', dx: -12, dy: -6, dur: 1.2, label: '镜头推向那只甲壳' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    shijin_out: {
      canon: '仙界篇·深渊收尾：神念囚笼崩碎，他自己神识也见了底；蟹道人刀尖朝天一记「旱地升雷」，'
        + '把整条深渊照成金色，「斩霆只出得了这一刀」。金色甲壳从里面裂开，噬金仙栽进煞气里。'
        + '金童从血里爬出来，肩上那个洞还在冒光。七句读 shijin_out。',
      title: '积鳞空境 · 旱地升雷',
      opaque: '#12140f',
      tone: 'night',
      zones: SJ2_ZONES,
      actors: [
        { id: 'hanli',  x: -190, y: 126, dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        { id: 'xie',    x: -40,  y: 96,  dir: -1, spr: 'daoshi',    scale: 2.20, show: true },
        { id: 'jintong', x: 90,  y: 112, dir: -1, spr: 'jintongzi', scale: 1.90, show: true },
        { id: 'shijin', x: 120,  y: -10, dir: -1, spr: 'shijin',    scale: 5.00, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '神念囚笼崩碎' },
        { t: 'weather', kind: 'mist', speed: 0.8, label: '煞气翻涌' },
        { t: 'say', li: [0], label: '他自己的神识也见了底' },
        { t: 'act', who: 'xie', anim: 'thrust', dir: -1, dur: 1.2, label: '刀尖朝天' },
        { t: 'zone', name: '煞气', glow: 0.8, label: '一记「旱地升雷」从谷底升起' },
        { t: 'say', li: [1], label: '把整条深渊照成金色' },
        { t: 'say', li: [2], label: '「斩霆只出得了这一刀。」' },
        { t: 'say', li: [3], label: '（够了。金童已经钻进去了。）' },
        { t: 'act', who: 'shijin', anim: 'writhe', dir: -1, dur: 1.3, label: '金色甲壳从里面裂开' },
        { t: 'say', li: [4], label: '噬金仙一声长啸，栽进煞气里' },
        { t: 'actor', who: 'shijin', show: false, label: '栽下去了' },
        { t: 'say', li: [5], label: '（太乙后期。它还差半步。）' },
        { t: 'walk', who: 'jintong', to: [20, 126], speed: 80, dur: 1.2, label: '金童从血里爬出来' },
        { t: 'say', li: [6], label: '肩上那个洞还在冒光' },
        { t: 'cam', dx: 10, dy: 6, dur: 1.3, label: '镜头落到崖边' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    shuiyan: {
      canon: '仙界篇·水衍宫：殿里一尊大头童子石像，脚边一截被斩断的石墩，断口和底座吻合；'
        + '它原本是立在这儿的。想起晶壁里大耳僧讲道，身边围着的五个人里就有这个头大身小的童子——'
        + '弥罗老祖，真言门的。殿后一片云海，石台藤蔓下压着「法言天地」四个金篆字；'
        + '当年不过听了八句半讲经，一口气开了八处仙窍。开场十一句读 MAP_STORIES.shuiyan。',
      title: '水衍宫 · 法言天地',
      opaque: '#191c22',
      tone: 'cave',
      zones: SY2_ZONES,
      actors: [
        { id: 'hanli', x: -180, y: 122, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'dxtong', x: -60, y: 40, dir: -1, spr: 'tongzi', scale: 3.20, show: true },
        { id: 'hanli2', x: 60, y: 96, dir: 1, spr: 'hanli', scale: 2.20, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.2, label: '水衍宫' },
        { t: 'weather', kind: 'mist', speed: 0.55, label: '殿里没有风' },
        { t: 'say', li: [0], label: '殿里立着一尊石像' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '他抬头看那尊石像' },
        { t: 'say', li: [1], label: '（眼熟。在哪里见过。）' },
        { t: 'say', li: [2], label: '石像脚边是一截被斩断的巨型石墩' },
        { t: 'say', li: [3], label: '（晶壁里那位大耳僧讲道）' },
        { t: 'say', li: [4], label: '（弥罗老祖。真言门的那位。）' },
        { t: 'cam', dx: 14, dy: -10, dur: 1.4, label: '镜头转向殿后云海' },
        { t: 'say', li: [5], label: '云海里浮着一座石台' },
        { t: 'say', li: [6], label: '法言天地。' },
        { t: 'act', who: 'hanli2', show: true, x: 60, y: 96, dir: 1, label: '他站上石台' },
        { t: 'say', li: [7], label: '（当年不过听了八句半讲经）' },
        { t: 'say', li: [8], label: '石台上没有人。他站上去，把手一摊' },
        { t: 'zone', name: '真言宝轮', a: 0.9, glow: 0.7, label: '真言宝轮浮出来' },
        { t: 'say', li: [9], label: '（今日选个好方位，看全了它。）' },
        { t: 'weather', kind: 'mist', speed: 1.1, label: '云海动了' },
        { t: 'say', li: [10], label: '八句半讲经，一个字一个字自己浮上来' },
        { t: 'cam', dx: -8, dy: 8, dur: 1.3, label: '镜头退回殿中' },
        { t: 'fade', from: 0, to: 1, dur: 1.4, label: '收场' }
      ]
    },
    xisha: {
      canon: '仙界篇·灰界修罗城：地底巨厅里四座雷池翻着青紫银金四色雷光，地上遍刻阵纹，'
        + '雷一溢出池外阵纹就涌出白雾顶回去。四池中央立着巨大十字木架，缚着一头雪白九尾巨狐——'
        + '柳岐老祖。黑影掠到池边，三目怪角，是啼魂。开场十七句读 MAP_STORIES.xisha。',
      title: '灰界 · 洗煞雷池',
      opaque: '#141018',
      tone: 'night',
      zones: XS2_ZONES,
      actors: [
        { id: 'hanli',  x: -190, y: 126, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'tihun',  x: 20,   y: 116, dir: -1, spr: 'tihun', scale: 2.10, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.3, label: '修罗城地底' },
        { t: 'weather', kind: 'mist', speed: 0.8, label: '池上白雾翻着' },
        { t: 'say', li: [0], label: '修罗城的地底下，是一座巨厅' },
        { t: 'cam', dx: -12, dy: -8, dur: 1.3, label: '镜头扫过四座雷池' },
        { t: 'say', li: [1], label: '四座雷池，青紫银金四色雷光' },
        { t: 'zone', name: '洗煞阵纹', glow: 0.7, label: '雷溢出池外，阵纹亮起' },
        { t: 'say', li: [2], label: '一股白雾把雷顶回去' },
        { t: 'say', li: [3], label: '四池中央立着巨大的十字木架' },
        { t: 'zone', name: '九尾白狐', a: 0.8, label: '架上那头雪白巨兽' },
        { t: 'say', li: [4], label: '四根粗大锁链把它缚在架上' },
        { t: 'say', li: [5], label: '（柳岐老祖。天狐族的道祖。）' },
        { t: 'say', li: [6], label: '一道黑影掠到池边' },
        { t: 'actor', who: 'tihun', show: true, x: 20, y: 116, dir: -1, label: '三目，头生怪角' },
        { t: 'say', li: [7], label: '「主人。」' },
        { t: 'say', li: [8], label: '啼魂，是你！' },
        { t: 'say', li: [9], label: '「分开太久，主人早已将我忘记了……」' },
        { t: 'say', li: [10], label: '（当年她被真仙界的人召唤飞升。）' },
        { t: 'prop', who: 'tihun', n: 'thunderball', hand: 1, s: 1.4, label: '递过一枚浣金雷珠' },
        { t: 'say', li: [11], label: '「先用这枚浣金雷珠破开丹田禁制。」' },
        { t: 'say', li: [12], label: '一枚鸡蛋大小的金色雷珠' },
        { t: 'say', li: [13], label: '（浣骨金雷。阴栝煞雷的克星。）' },
        { t: 'say', li: [14], label: '「真仙界之人……怎么会来到这个地方？」' },
        { t: 'say', li: [15], label: '（四座洗煞雷池。）' },
        { t: 'cam', dx: 8, dy: 6, dur: 1.2, label: '镜头落到池边' },
        { t: 'fade', from: 0, to: 1, dur: 1.3, label: '收场' }
      ]
    },
    xisha_out: {
      canon: '仙界篇·洗煞雷池收尾：鬼木的八根巨兵碎在地上，一根一根变回黑符烧成灰；啼魂扯断最后一根锁链，'
        + '四色雷光熄了大半。柳岐老祖让他下池洗一洗——一身煞气从灵界带到仙界，压得太久。'
        + '八句读 xisha_out。',
      title: '灰界 · 洗煞',
      opaque: '#141018',
      tone: 'night',
      zones: XS2_ZONES,
      actors: [
        { id: 'hanli', x: -60, y: 126, dir: 1,  spr: 'hanli', scale: 2.30, show: true },
        { id: 'tihun', x: 150, y: 110, dir: -1, spr: 'tihun', scale: 2.10, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.9, label: '巨兵碎了' },
        { t: 'weather', kind: 'mist', speed: 0.7, label: '白雾还在翻' },
        { t: 'say', li: [0], label: '鬼木的八根巨兵碎在地上' },
        { t: 'zone', name: '九尾白狐', a: 0.8, label: '架上那头巨兽还缚着' },
        { t: 'say', li: [1], label: '啼魂扯断最后一根锁链' },
        { t: 'act', who: 'tihun', anim: 'clench', dir: -1, dur: 1.0, label: '她扯断锁链' },
        { t: 'zone', name: '雷池·金', a: 0.35, label: '四色雷光熄了大半' },
        { t: 'say', li: [2], label: '「这四座洗煞雷池，你下去洗一洗。」' },
        { t: 'say', li: [3], label: '（一身煞气，压得太久了。）' },
        { t: 'act', who: 'hanli', anim: 'sit', dir: 1, dur: 1.6, hold: true, label: '池水没到胸口' },
        { t: 'say', li: [4], label: '雷光一寸寸把黑色的东西剥下来' },
        { t: 'say', li: [5], label: '「洗完了就走吧。此处不宜久留。」' },
        { t: 'say', li: [6], label: '（老狐狸不想说当年的事。也罢。）' },
        { t: 'say', li: [7], label: '他上岸的时候，骨头缝里都是轻的' },
        { t: 'cam', dx: 10, dy: -6, dur: 1.3, label: '镜头随他上岸' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    xingqi: {
      canon: '仙界篇·星器：玄斗场号角三遍，厄脍城主宣布五城会武到此为止——积鳞空境深处有秘境现世，'
        + '要带十六强一同探索。别苑偏厅里，晨阳把一枚星斗盾推过来：星器要用精血长时间温养才能掌握。'
        + '精血滴上盾面，一道极细的星光纹路亮起又沉寂。开场十句读 MAP_STORIES.xingqi。',
      title: '帝江坊 · 星斗盾',
      opaque: '#1a1a22',
      tone: 'indoor',
      zones: XQ_ZONES,
      actors: [
        { id: 'hanli', x: -170, y: 126, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'chen',  x: 40,   y: 112, dir: -1, spr: 'qingyan', scale: 2.20, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 1.2, label: '玄斗场' },
        { t: 'weather', kind: 'clear', speed: 0.9, label: '夜里没什么风' },
        { t: 'say', li: [0], label: '玄斗场的号角响过三遍' },
        { t: 'say', li: [1], label: '「五城会武，到此为止。」' },
        { t: 'say', li: [2], label: '台下数千人一静' },
        { t: 'say', li: [3], label: '「秘境现世，珍宝无数，百万年难得一遇。」' },
        { t: 'say', li: [4], label: '（这是把刀递到我们手里，还是架到脖子上。）' },
        { t: 'cam', dx: 12, dy: 4, dur: 1.2, label: '镜头转到别苑偏厅' },
        { t: 'say', li: [5], label: '晨阳把一枚东西推过来' },
        { t: 'prop', who: 'chen', n: 'silver', hand: 1, s: 1.5, label: '推过一枚星斗盾' },
        { t: 'say', li: [6], label: '「此物名为星斗盾，也是一件星器。」' },
        { t: 'act', who: 'hanli', anim: 'lift', dir: 1, dur: 1.0, label: '他接过盾' },
        { t: 'say', li: [7], label: '（所谓星器，用星辰之力炼成。）' },
        { t: 'say', li: [8], label: '精血滴上盾面，一道极细的星光纹路亮起' },
        { t: 'prop', who: 'hanli', n: 'silver', hand: 1, s: 1.5, label: '盾面亮了一线' },
        { t: 'say', li: [9], label: '（刀还在鞘里，得先祭炼几天。）' },
        { t: 'cam', dx: -10, dy: 0, dur: 1.2, label: '镜头收住' },
        { t: 'fade', from: 0, to: 1, dur: 1.2, label: '收场' }
      ]
    },
    wagang: {
      canon: '第一卷·入修仙界（第126~128章：韩立在太南山脚树林用暖阳宝玉拔完寒毒；村口遇枯崖山万家的白衣少年万小山，对方自来熟求同行；一路套问境界/寿元/散修与世家；万小山报出自己的家当把韩立听得脸白；少年抛通音符，怪坡白雾裂开一条小路。此处韩立尚不知身上令牌是升仙令——那是第141章《青溪笔录》才揭出的事）',
      title: '太南山下 · 怪坡',
      zones: [
        // 地面排第一：先铺实色土色，再往上放雾与树；漏了它就会透出别的地图的装饰和战斗圈
        { kind: 'ground', x: -340, y: -440, w: 680, h: 886, speed: 0.92, name: '村口土路' },
        { kind: 'mist',   x: -340, y: -440, w: 680, h: 232, name: '远景雾带' },
        { kind: 'hut',    x: -300, y: -128, w: 150, h: 96,  block: true, name: '村口农舍' },
        { kind: 'pine',   x: -300, y: 12,   w: 168, h: 224, speed: 0.86, name: '村口松林' },
        { kind: 'pine',   x: -120, y: -168, w: 190, h: 158, speed: 0.88, name: '北去松林' },
        { kind: 'mist',   x: 26,   y: -300, w: 300, h: 290, name: '怪坡白雾' },
        { kind: 'herb',   x: -84,  y: 62,   w: 74,  h: 34,  name: '路边野草' },
        { kind: 'stele',  x: -196, y: 104,  w: 22,  h: 42,  block: true, name: '村口界石' }
      ],
      actors: [
        // 韩立：开场盘坐在树下拔毒（meditate 自带下沉，动作收了他自己会站起来）
        { id: 'hanli', x: -76, y: 8, dir: 1, spr: 'hanli', scale: 1.7, show: true },
        // 万小山：ch126「身穿白衣的十五六岁少年」，比韩立矮半个头，从村口方向跑来
        { id: 'wanshanxiao', x: -206, y: 26, dir: 1, spr: 'wanshanxiao', scale: 1.48, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '太南山脚的午后' },
        { t: 'prop', who: 'hanli', n: 'warmjade', hand: 1, s: 1.15, label: '暖阳宝玉贴在丹田' },
        { t: 'act', who: 'hanli', anim: 'meditate', dir: 1, dur: 2.2, label: '盘坐树下拔寒毒' },
        { t: 'say', li: [0], label: '往北那片坡常年罩雾' },
        { t: 'say', li: [1], label: '毒拔干净了' },
        { t: 'prop', who: 'hanli', n: null, label: '把宝玉贴身收好' },
        { t: 'walk', who: 'hanli', to: [-40, 12], speed: 52, dur: 1.6, label: '起身往村口走' },
        { t: 'actor', who: 'wanshanxiao', show: true, x: -206, y: 26, dir: 1, label: '村口冒出一个白衣少年' },
        { t: 'walk', who: 'wanshanxiao', to: [-124, 26], speed: 96, dur: 1.8, label: '少年一溜烟跑过来' },
        { t: 'act', who: 'wanshanxiao', anim: 'fist', dir: 1, dur: 0.9, label: '自报家门' },
        { t: 'say', li: [2], label: '白得像刚出匣的瓷人' },
        { t: 'say', li: [3], label: '枯崖山万家万小山' },
        { t: 'say', li: [4], label: '他连太南谷在哪儿都不知道' },
        { t: 'say', li: [5], label: '第一次离家这么远' },
        { t: 'cam', dx: -14, dy: -4, dur: 0.8, label: '镜头拉近两人' },
        { t: 'act', who: 'hanli', anim: 'point', dir: 1, dur: 0.9, label: '往北一指' },
        { t: 'say', li: [6], label: '跟我来吧，我带你走' },
        { t: 'walk', who: 'hanli', to: [56, 10], speed: 62, dur: 2.4, label: '两人往北走' },
        { t: 'walk', who: 'wanshanxiao', to: [18, 24], speed: 62, dur: 2.4, label: '少年跟在后头' },
        { t: 'say', li: [7], label: '一路问，一路答' },
        { t: 'say', li: [8], label: '筑基就能活两百多岁' },
        { t: 'say', li: [9], label: '少年掰着手指报家当' },
        { t: 'say', li: [10], label: '我身上只有两张符' },
        { t: 'say', li: [11], label: '大哥你脸色怎么这么白' },
        { t: 'say', li: [12], label: '进谷一定要带东西吗' },
        { t: 'say', li: [13], label: '那倒没这规定' },
        { t: 'prop', who: 'wanshanxiao', n: 'talisman', hand: 1, s: 1.1, label: '摸出一张通音符' },
        { t: 'act', who: 'wanshanxiao', anim: 'throw', dir: 1, dur: 1.0, label: '往空里一抛' },
        { t: 'prop', who: 'wanshanxiao', n: null, label: '符已离手' },
        { t: 'cam', dx: 34, dy: -6, dur: 1.0, label: '镜头推向白雾' },
        { t: 'say', li: [14], label: '一道火光钻进雾中' },
        { t: 'say', li: [15], label: '通音符' },
        { t: 'say', li: [16], label: '白雾让出一条小路' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.8, label: '韩立拱手作别此前的山林' },
        { t: 'say', li: [17], label: '这就是修仙界' },
        { t: 'cam', dx: 0, dy: 0, dur: 0.8, label: '镜头拉回' },
        { t: 'fade', from: 0, to: 1, dur: 0.45, label: '两人走进雾里' }
      ]
    },
    tainan: {
      canon: '第一卷·入修仙界（第128~129章：迷雾裂开一条小路通往上百亩的谷地，中央是宫殿楼阁与宽阔的青砖广场，散修围着广场摆「回」字形货摊；天暗后青铜灯盏里不放油、托一块拳头大的白石照明；青颜真人一眼看出韩立木属性功法已到第八层；万小山被带回族中长辈处，青颜真人话里暗指韩立是「心术不正的修仙者」）',
      title: '太南谷 · 青砖广场',
      tone: 'dusk',
      zones: [
        // 广场地面必须排第一：它在 zones 里先画，后面的楼阁 / 摊位才压得上去
        // 同时兼作速度区：人挤着看货，走不快（speed 只降步速，不挡人）
        { kind: 'paved', x: -340, y: -250, w: 680, h: 900, speed: 0.94, name: '青砖广场' },
        { kind: 'house', x: 118,  y: -352, w: 240, h: 186, block: true, name: '谷中楼阁' },
        { kind: 'house', x: -344, y: -340, w: 190, h: 156, block: true, name: '西侧楼阁' },
        { kind: 'stonelamp', x: -150, y: -170, w: 132, h: 62, name: '青铜灯盏' },
        { kind: 'stonelamp', x: 52,   y: -206, w: 132, h: 62, name: '廊下灯盏' },
        { kind: 'stall',  x: -230, y: 172, w: 92,  h: 56, block: true, name: '散修货摊' },
        { kind: 'stall',  x: -230, y: 252, w: 92,  h: 56, block: true, name: '散修货摊' },
        { kind: 'stall',  x: 150,  y: 168, w: 92,  h: 56, block: true, name: '散修货摊' },
        { kind: 'herb',   x: -60,  y: -120, w: 70, h: 30, name: '阶前花草' }
      ],
      actors: [
        // 起点让开货摊（摊位都在 y>160 的下半场）：人若卡在摊子里，walk 会被 block 判成走不动，整段停在原地
        { id: 'hanli', x: -198, y: 8, dir: 1, spr: 'hanli', scale: 1.7, show: true },
        // 万小山与青颜真人：一个白衣少年，一个青衫瘦高老者（脸有青斑），都朝西面向韩立
        { id: 'wanshanxiao', x: 62, y: 0, dir: -1, spr: 'wanshanxiao', scale: 1.48, show: false },
        { id: 'qingyan', x: 120, y: -12, dir: -1, spr: 'qingyan', scale: 1.86, show: false },
        // 广场上的散修：道士、背刀大胡子、带疤少妇 —— 只作背景人气，不给台词
        { id: 'daoshi', x: -164, y: 178, dir: 1, spr: 'daoshi', scale: 1.5, show: false },
        { id: 'luosaihu', x: -142, y: 258, dir: 1, spr: 'luosaihu', scale: 1.6, show: false },
        { id: 'nvxiu', x: -100, y: 300, dir: -1, spr: 'nvxiu', scale: 1.42, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '谷里的傍晚' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '从雾里走出来' },
        { t: 'say', li: [0], label: '上百亩的山谷' },
        { t: 'walk', who: 'hanli', to: [-118, 16], speed: 54, dur: 2.4, label: '韩立走进广场' },
        { t: 'actor', who: 'daoshi', show: true, label: '摊前站着几个散修' },
        { t: 'actor', who: 'luosaihu', show: true, label: '背刀大胡子' },
        { t: 'actor', who: 'nvxiu', show: true, label: '带疤少妇' },
        { t: 'say', li: [1], label: '这里的人全都是修仙者' },
        { t: 'say', li: [2], label: '青铜灯盏托着白石' },
        { t: 'cam', dx: 18, dy: -10, dur: 1.0, label: '镜头抬向灯盏' },
        { t: 'say', li: [3], label: '灵石原来是这么用的' },
        { t: 'actor', who: 'wanshanxiao', show: true, x: 74, y: 0, dir: -1, label: '万小山在楼阁前招手' },
        { t: 'actor', who: 'qingyan', show: true, x: 132, y: -12, dir: -1, label: '身边一位青衫老者' },
        { t: 'say', li: [4], label: '这边，韩大哥' },
        { t: 'cam', dx: 22, dy: 0, dur: 0.9, label: '镜头移向楼阁' },
        { t: 'say', li: [5], label: '少年站在老者身侧' },
        { t: 'act', who: 'wanshanxiao', anim: 'beckon', dir: -1, dur: 0.9, label: '招手' },
        { t: 'say', li: [6], label: '青颜真人，与万家是至交' },
        { t: 'say', li: [7], label: '瘦高、肩宽手长、脸有青斑' },
        { t: 'act', who: 'qingyan', anim: 'gaze', dir: -1, dur: 1.2, label: '青颜真人只扫了一眼' },
        { t: 'say', li: [8], label: '第八层' },
        { t: 'say', li: [9], label: '他只看了一眼' },
        { t: 'act', who: 'qingyan', anim: 'point', dir: -1, dur: 0.8, label: '转向万小山' },
        { t: 'say', li: [10], label: '家里几位都来了' },
        { t: 'say', li: [11], label: '七姐和九哥也来了吧' },
        { t: 'say', li: [12], label: '你说呢' },
        { t: 'say', li: [13], label: '当然不行' },
        { t: 'say', li: [14], label: '话里带刺' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.9, label: '韩立抱拳告退' },
        { t: 'say', li: [15], label: '在下先自己转转' },
        { t: 'walk', who: 'wanshanxiao', to: [176, -18], speed: 44, dur: 2.0, label: '少年被带走' },
        { t: 'walk', who: 'qingyan', to: [216, -26], speed: 44, dur: 2.0, label: '老者随行' },
        { t: 'say', li: [16], label: '一路回头' },
        { t: 'walk', who: 'hanli', to: [-72, 24], speed: 40, dur: 2.0, label: '韩立一个人走向摊位' },
        { t: 'say', li: [17], label: '不问来路，只问价钱' },
        { t: 'cam', dx: 0, dy: 0, dur: 0.8, label: '镜头拉回' },
        { t: 'fade', from: 0, to: 1, dur: 0.45, label: '收场' }
      ]
    },
    jiayuan: {
      canon: '第二卷·嘉元城（第100~103章：韩立与曲魂搭扁叶小舟在岚州嘉元城那个又破又偏的小码头下船；'
        + '本地规矩是不管东西多少都要出钱雇一名脚夫；西城四平帮的孙二狗与铁拳会的黑熊把这只「肥羊」'
        + '交给两个脚夫引进黑水巷；曲魂屠尽二十余人，韩立一剑穿了黑熊的喉咙；孙二狗吞下「腐心丸」，'
        + '被银子与解药两头牵住，从此成了韩立在嘉元城的地头蛇）',
      title: '嘉元城 · 小码头与黑水巷',
      zones: [
        // 兜底土色排第一：小码头与黑水巷分别落在世界坐标的两头，中间不能露出这张图自己的野外地表
        { kind: 'ground', x: -420, y: -660, w: 1800, h: 1280, speed: 1, name: '城南土路' },
        // 码头：上面是河，中间一整片木栈，人站在栈上；栈面接近实色，才压得住河水的波纹
        { kind: 'river',  x: -420, y: -660, w: 860,  h: 400, name: '乡鲁大运河' },
        // 栈面一直铺到画面下沿：码头下面还给「城南土路」的话，屏幕上就横着一道生硬的接缝
        { kind: 'dock',   x: -420, y: -260, w: 860,  h: 760, name: '小码头木栈' },
        { kind: 'shed',   x: -330, y: -252, w: 178, h: 108, block: true, name: '码头竹棚' },
        { kind: 'shed',   x: 18,   y: -252, w: 178, h: 108, block: true, name: '码头竹棚' },
        { kind: 'crate',  x: -368, y: -26,  w: 150, h: 40, name: '烂筐破袋' },
        { kind: 'crate',  x: 210,  y: -12,  w: 118, h: 36, name: '烂筐破袋' },
        // 黑水巷：两岸高墙夹一条臭巷，人贴着墙根走。墙上墙下都留不得大空 ——
        // 墙脚离人两百多像素的话，这条「巷子」看着就是一片空场，围杀也没了压迫感。
        // 巷底铺夯土压石：一层夯土色夹在两道砖墙中间会亮成一条空白的带子，
        // 满是方砖又会冷成一块板子 —— lane 是「压实的土 + 几块半埋石头」。
        { kind: 'lane',   x: 620,  y: -120, w: 620, h: 260, name: '黑水巷石街' },
        { kind: 'wall',   x: 700,  y: -560, w: 520, h: 440, speed: 0.88, name: '巷口高墙' },
        { kind: 'wall',   x: 700,  y: 140,  w: 520, h: 330, block: true, name: '巷尾石墙' },
        { kind: 'crate',  x: 756,  y: 104,  w: 150, h: 34, name: '墙根破筐' },
        { kind: 'stele',  x: 1148, y: -40,  w: 22,  h: 44, block: true, name: '巷尾界石' }
      ],
      actors: [
        { id: 'hanli',    x: -168, y: 44,  dir: 1,  spr: 'hanli',    scale: 1.70, show: true },
        // 曲魂：ch100「比普通人高出两头还要多的巨汉」，头戴斗篷、绿袍，替韩立背着那个大包
        { id: 'quhun',    x: -112, y: 56,  dir: 1,  spr: 'quhun',    scale: 2.10, show: true },
        { id: 'sunergou', x: 40,   y: 26,  dir: -1, spr: 'sunergou', scale: 1.60, show: false },
        { id: 'heixiong', x: 92,   y: 20,  dir: -1, spr: 'heixiong', scale: 1.86, show: false },
        { id: 'ku1',      x: -40,  y: 6,   dir: -1, spr: 'kuli',     scale: 1.48, show: false },
        { id: 'ku2',      x: 0,    y: 40,  dir: -1, spr: 'kuli',     scale: 1.44, show: false },
        { id: 'th1',      x: 820,  y: -44, dir: 1,  spr: 'bandit',   scale: 1.54, show: false },
        { id: 'th2',      x: 868,  y: -2,  dir: 1,  spr: 'bandit',   scale: 1.50, show: false },
        { id: 'th3',      x: 824,  y: 58,  dir: 1,  spr: 'bandit',   scale: 1.56, show: false },
        { id: 'th4',      x: 878,  y: 26,  dir: 1,  spr: 'bandit',   scale: 1.52, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '岚州城南的小码头' },
        { t: 'say', li: [0], label: '嘉元城' },
        { t: 'say', li: [1], label: '三个月路，遗书只有一处' },
        { t: 'actor', who: 'sunergou', show: true, label: '孙二狗在竹棚下' },
        { t: 'actor', who: 'heixiong', show: true, label: '对头的黑熊' },
        { t: 'actor', who: 'ku1', show: true, label: '棚下的脚夫' },
        { t: 'actor', who: 'ku2', show: true, label: '棚下的脚夫' },
        { t: 'say', li: [2], label: '破码头与雇脚夫的规矩' },
        { t: 'act', who: 'hanli', anim: 'beckon', dir: 1, dur: 0.9, label: '招呼脚夫' },
        { t: 'say', li: [3], label: '我要雇脚夫' },
        { t: 'say', li: [4], label: '两帮对骂，这趟轮到黑熊的人接' },
        { t: 'walk', who: 'ku1', to: [10, 18], speed: 84, dur: 1.3, label: '一个汉子跑来抢包裹' },
        { t: 'say', li: [5], label: '一个人搬不了' },
        { t: 'act', who: 'ku1', anim: 'carry', dir: -1, dur: 1.2, label: '扛大包，脸涨红' },
        { t: 'say', li: [6], label: '只好又叫一人，把肥羊引进黑巷' },
        { t: 'cam', dx: -16, dy: 0, dur: 0.8, label: '镜头跟到巷口' },
        { t: 'fade', from: 0, to: 1, dur: 0.45, label: '跟着脚夫拐进巷子' },
        // 换场：黑水巷在世界的另一头，人是被「领过去」的，挪过去再亮灯，不做长距离走路
        { t: 'actor', who: 'hanli', x: 736, y: 24, dir: 1, label: '韩立被领进黑水巷' },
        { t: 'actor', who: 'quhun', x: 792, y: 36, dir: 1, label: '曲魂背着大包跟进来' },
        { t: 'actor', who: 'ku1', x: 868, y: 4, dir: -1, label: '脚夫在前头' },
        { t: 'actor', who: 'ku2', x: 902, y: 48, dir: -1, label: '另一个脚夫' },
        { t: 'actor', who: 'sunergou', x: 1010, y: 28, dir: -1, label: '孙二狗堵住巷尾' },
        { t: 'actor', who: 'heixiong', x: 1074, y: 20, dir: -1, label: '黑熊也在' },
        { t: 'actor', who: 'th1', show: true, label: '十几条大汉闪出来' },
        { t: 'actor', who: 'th2', show: true, label: '铁棒尖刀' },
        { t: 'actor', who: 'th3', show: true, label: '堵住来路' },
        { t: 'actor', who: 'th4', show: true, label: '一个活口也不打算留' },
        // 黑水巷在世界坐标的另一头（x≈700~1100），镜头必须跟着搬过去：
        // cam 的 dx 是相对开演时那台机位的偏移，不离位就整段打斗都发生在画外。
        // 取景宽度就一屏：机位落点要罩住 688（黑熊摸到背后）到 1010（孙二狗）这一段，
        // dx 大了黑熊被切在左沿，小了孙二狗跑出右沿。
        { t: 'cam', dx: 860, dy: -8, dur: 0.3, label: '镜头跟到黑水巷' },
        { t: 'fade', from: 1, to: 0, dur: 0.45, label: '巷子里的光' },
        { t: 'say', li: [7], label: '越走越偏' },
        { t: 'say', li: [8], label: '十几条大汉，一身血腥味' },
        { t: 'say', li: [9], label: '黑熊：要怪就怪你命不好' },
        { t: 'say', li: [10], label: '杀了他们，不用留手' },
        { t: 'walk', who: 'quhun', to: [866, 26], speed: 160, dur: 0.9, label: '曲魂冲进人群' },
        { t: 'act', who: 'quhun', anim: 'palm', dir: 1, dur: 1.0, label: '一拳打在头颅上' },
        { t: 'say', li: [11], label: '那人飞出去撞在石墙上' },
        { t: 'act', who: 'th1', anim: 'fall', dir: -1, dur: 0.7, label: '脑瓜只剩半边' },
        { t: 'actor', who: 'th1', rot: -1.44, y: -30, label: '倒在墙根' },
        { t: 'act', who: 'quhun', anim: 'slash', dir: 1, dur: 0.8, label: '左右开弓' },
        { t: 'act', who: 'th2', anim: 'fall', dir: -1, dur: 0.6, label: '铁棒脱手' },
        { t: 'actor', who: 'th2', rot: -1.40, y: -52, label: '横飞出去' },
        { t: 'actor', who: 'th3', show: false, label: '剩下的人不敢上前' },
        { t: 'actor', who: 'th4', show: false, label: '' },
        // 黑熊绕到背后 —— 他看准这年轻人才是正主，想挟人质逃命（ch102）
        { t: 'actor', who: 'heixiong', x: 688, y: 40, dir: 1, label: '黑熊悄悄绕到背后' },
        { t: 'act', who: 'heixiong', anim: 'palm', dir: 1, dur: 0.9, label: '两只黑毛大手抓过去' },
        { t: 'say', li: [12], label: '黑熊摸到背后' },
        { t: 'actor', who: 'hanli', x: 740, y: 18, dir: -1, label: '人忽然不见了' },
        { t: 'prop', who: 'hanli', n: 'sword', hand: 1, s: 1.05, label: '腰间抽出软剑' },
        { t: 'act', who: 'hanli', anim: 'thrust', dir: -1, dur: 0.7, label: '一剑穿喉' },
        { t: 'say', li: [13], label: '剑尖从喉咙处伸出来' },
        { t: 'act', who: 'heixiong', anim: 'fall', dir: 1, dur: 0.8, label: '血从指缝里冒出来' },
        { t: 'actor', who: 'heixiong', rot: -1.50, y: -34, label: '瘫倒在地上' },
        { t: 'prop', who: 'hanli', n: null, label: '收剑' },
        { t: 'say', li: [14], label: '软剑比刀省事' },
        { t: 'actor', who: 'quhun', x: 810, y: 30, dir: 1, label: '曲魂抱着肩立定' },
        { t: 'say', li: [15], label: '二十余人全躺在地上' },
        { t: 'act', who: 'sunergou', anim: 'kneel', dir: -1, dur: 1.0, label: '孙二狗瘫软下去' },
        { t: 'say', li: [16], label: '我投降，我通晓大小消息' },
        { t: 'walk', who: 'hanli', to: [948, 26], speed: 70, dur: 1.6, label: '韩立走到他跟前' },
        { t: 'say', li: [17], label: '先暂且住手' },
        { t: 'say', li: [18], label: '一草一木都了如指掌' },
        { t: 'prop', who: 'hanli', n: 'vial', hand: 1, s: 1.15, label: '从怀里掏出一只瓷瓶' },
        { t: 'say', li: [19], label: '要么服下它，要么死' },
        { t: 'prop', who: 'hanli', n: 'pill', hand: 1, s: 1.25, label: '倒出一颗龙眼大的白药丸' },
        { t: 'act', who: 'hanli', anim: 'give', dir: 1, dur: 0.9, label: '递过去' },
        { t: 'prop', who: 'hanli', n: null, label: '药丸到了对方手里' },
        { t: 'say', li: [20], label: '哆嗦了几下，还是吞了' },
        { t: 'act', who: 'sunergou', anim: 'swallow', dir: 1, dur: 1.0, label: '仰头吞下' },
        { t: 'say', li: [21], label: '腐心丸，一月一次解药' },
        { t: 'say', li: [22], label: '不吞是死，吞了还有个盼头' },
        { t: 'prop', who: 'hanli', n: 'pouch', hand: 1, s: 1.1, label: '甩出一袋碎银' },
        { t: 'say', li: [23], label: '这里处理干净，明天一早来客栈找我' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.8, label: '韩立转身出巷' },
        // 收场直接黑场：不要在这里把镜头一路摇回码头，中间那九百步全是空路，会像幻灯片
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    mofu: {
      canon: '第二卷·墨府（第108~118章：韩立午夜潜入墨府后院，隔窗听见严氏与墨彩环谈暗舵利银、骂那个冒牌货；'
        + '投进纹龙戒认亲；次日几位夫人一身缟素——墨居仁那封信里藏着暗信，她们已经知道他死了；'
        + '一枚火弹露了修仙者的底，蜡烛里的迷药千人醉对清灵散无效；最后谈成只杀一个首脑：欧阳飞天。'
        + '吴剑鸣是欧阳飞天派来的七弟子，墨府早已识破他在做戏，这是严氏亲口说的）',
      title: '嘉元城 · 墨府小楼',
      // 午夜潜入墨府（ch108「夜色里看不清颜色」）：整段都按深夜调压，
      // 后院的月光与楼里的灯烛才分得开 —— dusk 那点边角压暗是压不住亮土色的。
      tone: 'night',
      zones: [
        { kind: 'ground', x: -420, y: -660, w: 1800, h: 1280, speed: 1, name: '墨府后院' },
        // 后院：竹林、药圃、老松，主楼在后头压住画面
        { kind: 'house',  x: -380, y: -430, w: 320, h: 210, block: true, name: '墨府主楼' },
        { kind: 'bamboo', x: -330, y: -300, w: 190, h: 270, speed: 0.90, name: '后院竹林' },
        { kind: 'herb',   x: -250, y: -70,  w: 150, h: 40,  name: '后院药圃' },
        { kind: 'herb',   x: 20,   y: -130, w: 130, h: 36,  name: '后院药圃' },
        { kind: 'pine',   x: 110,  y: -330, w: 176, h: 226, speed: 0.86, name: '院角老松' },
        // 小楼内室：实色石砖地压住屋外的院子，家具才像摆在屋里
        { kind: 'floor',  x: 700,  y: -520, w: 560, h: 1040, name: '小楼二层内室' },
        // 里墙：屋里不画墙，画面上半截就是一片空地，看不出这是间屋子
        { kind: 'wall',   x: 660,  y: -520, w: 620, h: 150,  name: '内室里墙' },
        { kind: 'lamp',   x: 726,  y: -300, w: 150, h: 90,  name: '满屋灯烛' },
        { kind: 'rack',   x: 712,  y: -190, w: 92,  h: 126, block: true, name: '药架' },
        { kind: 'screen', x: 1092, y: -72,  w: 124, h: 72,  block: true, name: '绢面折屏' },
        { kind: 'table',  x: 812,  y: -46,  w: 116, h: 36,  block: true, name: '案几' },
        // 白日点着的那一对白蜡烛 —— 迷药千人醉就藏在蜡芯里（ch116）
        { kind: 'candle', x: 838,  y: -60,  w: 72,  h: 44,  name: '白蜡烛' },
        // 交椅就摆在严氏脚下：椅面挡掉她下半身，这个「坐着」才算立住
        { kind: 'chair',  x: 922,  y: -4,   w: 40,  h: 14,  name: '交椅' }
      ],
      actors: [
        { id: 'hanli',     x: -180, y: 24,  dir: 1,  spr: 'hanli',     scale: 1.70, show: true },
        { id: 'yanfuren',  x: 942,  y: 4,   dir: -1, spr: 'yanfuren',  scale: 1.74, show: false },
        { id: 'mocaihuan', x: 872,  y: 26,  dir: -1, spr: 'mocaihuan', scale: 1.48, show: false },
        { id: 'lieru',     x: 1010, y: -8,  dir: -1, spr: 'lieru',     scale: 1.66, show: false },
        { id: 'liuru',     x: 1046, y: 10,  dir: -1, spr: 'liuru',     scale: 1.68, show: false },
        { id: 'wangru',    x: 1080, y: 34,  dir: -1, spr: 'wangru',    scale: 1.62, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '墨府后院的半夜' },
        { t: 'say', li: [0], label: '后院种着罕见花草' },
        { t: 'walk', who: 'hanli', to: [-96, 18], speed: 48, dur: 1.8, label: '顺着园中小路潜进去' },
        { t: 'act', who: 'hanli', anim: 'sneak', dir: 1, dur: 1.4, label: '贴着墙根，避开暗哨' },
        { t: 'say', li: [1], label: '小楼二层还亮着灯' },
        { t: 'cam', dx: 34, dy: -8, dur: 0.9, label: '镜头抬向小楼' },
        { t: 'say', li: [2], label: '暗舵解送的银子一个月比一个月少' },
        { t: 'say', li: [3], label: '那个冒牌货真讨厌' },
        { t: 'say', li: [4], label: '名义上是你未来姐夫，别让他看出破绽' },
        { t: 'say', li: [5], label: '墨府早就知道吴剑鸣是假的' },
        { t: 'say', li: [6], label: '为了争取时间，牺牲你大姐的名誉' },
        { t: 'prop', who: 'hanli', n: 'ring', hand: 1, s: 1.2, label: '摸出那枚龙形戒指' },
        { t: 'act', who: 'hanli', anim: 'throw', dir: 1, dur: 0.9, label: '隔着窗纸扔进屋' },
        { t: 'prop', who: 'hanli', n: null, label: '戒指脱手' },
        { t: 'say', li: [7], label: '当的一声落在地上' },
        { t: 'say', li: [8], label: '怎么是枚戒指——和娘你戴的好像' },
        { t: 'say', li: [9], label: '纹龙戒！' },
        { t: 'cam', dx: 0, dy: 0, dur: 0.4, label: '镜头归位' },
        { t: 'say', li: [10], label: '弟子韩立，奉墨师之命' },
        { t: 'fade', from: 0, to: 1, dur: 0.45, label: '屋门开了' },
        // 换场：从后院挪到楼内。几位夫人的孝服与妆扮在这里才第一次照面
        { t: 'actor', who: 'hanli', x: 748, y: 30, dir: 1, label: '韩立进了屋' },
        { t: 'actor', who: 'yanfuren', show: true, label: '严氏坐在椅上' },
        { t: 'actor', who: 'mocaihuan', show: true, label: '墨彩环站在她背后' },
        { t: 'actor', who: 'lieru', show: true, label: '二夫人李氏' },
        { t: 'actor', who: 'liuru', show: true, label: '三夫人刘氏' },
        { t: 'actor', who: 'wangru', show: true, label: '五夫人王氏' },
        { t: 'cam', dx: 920, dy: -8, dur: 0.2, label: '镜头交到屋里' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '屋里的灯' },
        { t: 'say', li: [11], label: '两只戒指的龙纹严丝合缝' },
        { t: 'say', li: [12], label: '信物是真的，亲笔信呢' },
        { t: 'say', li: [13], label: '次日清晨，一身缟素' },
        { t: 'act', who: 'yanfuren', anim: 'gaze', dir: -1, dur: 1.1, label: '严氏冷眼看着他' },
        { t: 'say', li: [14], label: '你胆子很大啊' },
        { t: 'act', who: 'lieru', anim: 'point', dir: -1, dur: 0.9, label: '李氏再忍不住' },
        { t: 'say', li: [15], label: '是不是死在你这逆徒手上' },
        { t: 'say', li: [16], label: '可以说死在我手上，也可以说是自杀的' },
        { t: 'say', li: [17], label: '我一只手就可以杀个鸡犬不留' },
        { t: 'act', who: 'hanli', anim: 'flame', dir: -1, dur: 1.3, label: '指尖腾起一团火球' },
        { t: 'say', li: [18], label: '满屋骤然像进了酷暑' },
        { t: 'say', li: [19], label: '修仙者！' },
        { t: 'act', who: 'liuru', anim: 'fall', dir: -1, dur: 0.7, label: '刘氏脸都白了' },
        { t: 'say', li: [20], label: '这是迷药千人醉' },
        { t: 'say', li: [21], label: '清灵散事先吃过一颗' },
        { t: 'say', li: [22], label: '只有好好谈谈了' },
        { t: 'act', who: 'yanfuren', anim: 'gaze', dir: -1, dur: 1.0, label: '严氏恢复了当家人的神色' },
        { t: 'say', li: [23], label: '灭了五色门和独霸山庄，宝玉双手奉上' },
        { t: 'act', who: 'hanli', anim: 'refuse', dir: -1, dur: 0.9, label: '韩立摆手' },
        { t: 'say', li: [24], label: '只出手一次，只杀一个首脑' },
        { t: 'act', who: 'yanfuren', anim: 'point', dir: -1, dur: 0.9, label: '严氏点出一个名字' },
        { t: 'say', li: [25], label: '独霸山庄的庄主，欧阳飞天' },
        { t: 'say', li: [26], label: '吴剑鸣就是欧阳飞天派来的' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: -1, dur: 0.9, label: '韩立抱拳应下' },
        { t: 'say', li: [27], label: '备一匹好马，再备一副画像' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    // 独霸山庄·欧阳飞天（ch126 回述）。原著里这段是韩立坐在太南山脚拔毒时的补述，
    // 不是实时戏——canon 里注明「回述」，剧情也按「先交代、再回放」的顺序讲：
    // 赏月夜袭一场按 night 调压，墨府交玉一场按 indoor 压暗。
    duba: {
      canon: '第二卷·嘉元城收尾（第126章回述：韩立快马十日到独霸山庄，连探数日抓庄主独自赏月'
        + '的良机，一道剑符削掉「怒狮」欧阳飞天的脑袋；验旧伤与胎记确认没杀错；首级送回墨府，'
        + '严氏验毕当场以暖阳宝玉交换尸虫丸解药；谢绝挽留，当夜出城往太南山——wagang 开场'
        + '「宝玉贴了半个月丹田」由此接上）。这是回述，不是实时。',
      title: '独霸山庄 · 赏月夜袭',
      tone: 'night',
      zones: [
        /* ── 一·独霸山庄庭园 ── */
        { kind: 'ground', x: -300, y: -520, w: 760, h: 1040, name: '独霸山庄庭园' },
        { kind: 'wall',   x: -320, y: -520, w: 800, h: 170,  block: true, name: '庄园围墙' },
        { kind: 'pine',   x: -150, y: -260, w: 190, h: 260,  speed: 0.88, name: '月下老松' },
        { kind: 'pine',   x: 200,  y: -230, w: 170, h: 230,  speed: 0.86, name: '庭中孤松' },
        { kind: 'table',  x: 60,   y: -18,  w: 110, h: 34,   name: '庭中石桌' },
        { kind: 'lamp',   x: 330,  y: -320, w: 140, h: 90,   name: '廊下灯笼' },
        /* ── 二·墨府正厅 ── */
        // floor 要铺到机位视野左缘之外：zone 只到 x=700 的话，画面左半截露出底下
        // 的野外背景，正厅就成了「半间砖房半间荒地」
        { kind: 'floor',  x: 600,  y: -520, w: 760, h: 1040, name: '墨府正厅' },
        { kind: 'wall',   x: 580,  y: -520, w: 800, h: 170,  block: true, name: '正厅后壁' },
        { kind: 'table',  x: 760,  y: -20,  w: 110, h: 34,   block: true, name: '厅中条案' },
        { kind: 'candle', x: 778,  y: -66,  w: 72,  h: 42,   name: '案上红烛' },
        { kind: 'chair',  x: 1000, y: -6,   w: 44,  h: 16,   name: '主位交椅' },
        { kind: 'screen', x: 1180, y: -72,  w: 100, h: 72,   block: true, name: '厅后折屏' },
        { kind: 'lamp',   x: 710,  y: -330, w: 150, h: 95,   name: '厅上灯烛' }
      ],
      actors: [
        { id: 'hanli', x: -80, y: 24, dir: 1, spr: 'hanli', scale: 1.70, show: true },
        { id: 'ouyang', x: 184, y: 26, dir: -1, spr: 'ouyangfeitian', scale: 1.92, show: false },
        { id: 'yanfuren', x: 1002, y: 8, dir: -1, spr: 'yanfuren', scale: 1.62, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '独霸山庄的夜' },
        { t: 'say', li: [0], label: '快马十日，独霸山庄到了' },
        { t: 'say', li: [1], label: '连探五夜，行踪摸清' },
        { t: 'act', who: 'hanli', anim: 'sneak', dir: 1, dur: 1.4, label: '贴着游廊避开庄丁' },
        { t: 'say', li: [2], label: '霸王甲刀枪不入，好在他没把我当修仙的看' },
        { t: 'actor', who: 'ouyang', show: true, label: '欧阳飞天独自赏月' },
        { t: 'say', li: [3], label: '这一夜，庄主独自赏月' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.8, label: '盯住他的背影' },
        { t: 'say', li: [4], label: '就是现在' },
        { t: 'walk', who: 'hanli', to: [140, 26], speed: 150, dur: 1.5, label: '欺近到庄主身后' },
        { t: 'act', who: 'hanli', anim: 'slash', dir: 1, dur: 0.9, label: '剑符出鞘' },
        { t: 'actor', who: 'ouyang', rot: -1.50, y: -26, label: '人头落地' },
        { t: 'say', li: [5], label: '白光一闪，满园死寂' },
        { t: 'say', li: [6], label: '顺利得让人心里发毛' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '蹲身验旧伤与胎记' },
        { t: 'say', li: [7], label: '没杀错——他多半把剑符当了暗器' },
        { t: 'prop', who: 'hanli', n: 'box', hand: 1, s: 1.1, label: '首级装匣' },
        { t: 'say', li: [8], label: '快马返回嘉元城' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '离了独霸山庄' },
        // 换场：庭园挪到墨府正厅。收束这段回述，交玉换解药
        { t: 'actor', who: 'hanli', x: 860, y: 26, dir: 1, label: '首级送到墨府正厅' },
        { t: 'actor', who: 'yanfuren', show: true, label: '严氏坐在主位' },
        { t: 'cam', dx: 860, dy: -8, dur: 0.2, label: '镜头交到正厅' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '正厅的灯' },
        { t: 'say', li: [9], label: '公子好手段' },
        { t: 'act', who: 'yanfuren', anim: 'gaze', dir: -1, dur: 0.9, label: '严氏冷眼打量' },
        { t: 'say', li: [10], label: '侥幸而已。说好的东西——' },
        { t: 'say', li: [11], label: '暖阳宝玉在此，当场两讫' },
        { t: 'prop', who: 'yanfuren', n: 'warmjade', hand: 1, s: 1.2, label: '暖阳宝玉托在掌上' },
        { t: 'act', who: 'yanfuren', anim: 'give', dir: -1, dur: 0.9, label: '双手奉上' },
        { t: 'prop', who: 'yanfuren', n: null, label: '宝玉离手' },
        { t: 'prop', who: 'hanli', n: 'warmjade', hand: 1, s: 1.2, label: '韩立接过宝玉' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: -1, dur: 0.8, label: '谢绝挽留，长身一揖' },
        { t: 'say', li: [12], label: '当夜出城，往太南山去' },
        { t: 'say', li: [13], label: '剩下半个月，慢慢拔毒吧' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    yaoyuan: {
      canon: '第二卷·黄枫谷（第149/151/152章：百机堂领竹简挑杂务，叶师叔特批种植类任挑；韩立挑中人人躲着走的'
        + '青石岭百药园；禁制白光拦路、玉牌绿芒开门；马师伯嫌他年轻功力差，韩立开口就报规矩，又一路报出'
        + '子夜花/黄球草/白鹤芝/望月草等偏门药名，小老头扔下禁制令牌走人；当夜把小绿瓶埋进药田角、盖上'
        + '法宝残片遮掩灵气迹象，绿液一滴，翌日药苗疯长——此后两年谷里没人记得这个弟子。掌天瓶口径与'
        + 'yaoshan 捡瓶、yaopu 绿液区一致；结尾雾气里的动静交给本图战斗层的银色巨蟒）',
      title: '黄枫谷 · 百药园',
      zones: [
        /* ── 一·园门外 ── */
        // dusk：赶路进门是傍晚的事。两座山丘间一块盆地，白光禁制拦在园门上
        { kind: 'ground', x: -300, y: -520, w: 780, h: 1040, name: '青石岭山道' },
        { kind: 'bamboo', x: -180, y: -300, w: 170, h: 300, speed: 0.90, name: '岭上竹丛' },
        { kind: 'mist',   x: 170,  y: -320, w: 110, h: 460,  block: true, name: '园门禁制白光' },
        { kind: 'ground', x: 480,  y: -520, w: 700, h: 1040, name: '百药园' },
        { kind: 'herb',   x: 540,  y: -180, w: 260, h: 300,  name: '灵田一畦' },
        { kind: 'herb',   x: 820,  y: -60,  w: 280, h: 320,  name: '灵田二畦' },
        { kind: 'herb',   x: 520,  y: 220,  w: 620, h: 180,  name: '灵田三畦' },
        // 园中央数间茅草屋（ch151「数间茅草屋位于园子的中央」）；x 要留在机位 dx:800
        // 的视野内，摆到 1000 开外马师伯出场时茅屋就在画外了
        { kind: 'shed',   x: 760,  y: -186, w: 210, h: 150,  name: '园中茅屋' },
        { kind: 'table',  x: 900,  y: -20,  w: 108, h: 34,   name: '屋前条凳' },
        /* ── 二·药田角 ── */
        // floor 换 ground：夜里挖坑埋瓶在西北角那半畦，土色要跟药田分开
        { kind: 'ground', x: 800,  y: -520, w: 780, h: 1040, name: '药田西北角' },
        { kind: 'herb',   x: 860,  y: -180, w: 300, h: 340,  name: '遮掩角的药苗' },
        { kind: 'herb',   x: 1240, y: -40,  w: 260, h: 300,  name: '隔壁老畦' },
        { kind: 'bamboo', x: 1078, y: -330, w: 160, h: 260,  speed: 0.88, name: '篱边竹丛' }
      ],
      actors: [
        { id: 'hanli', x: -60, y: 24, dir: 1, spr: 'hanli', scale: 1.70, show: true },
        { id: 'zhishi', x: -140, y: 30, dir: 1, spr: 'yuzhishi', scale: 1.58, show: true },
        { id: 'mashi', x: 900, y: 20, dir: -1, spr: 'mashibo', scale: 1.66, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'dusk', speed: 1, label: '青石岭的傍晚' },
        { t: 'say', li: [0], label: '百机堂，竹简摊了一案' },
        { t: 'say', li: [1], label: '于执事让韩立慢慢看' },
        { t: 'act', who: 'hanli', anim: 'read', dir: 1, dur: 1.2, label: '翻竹简' },
        { t: 'say', li: [2], label: '韩立挑中百药园' },
        { t: 'say', li: [3], label: '于执事：可真会挑' },
        { t: 'walk', who: 'hanli', to: [110, 22], speed: 130, dur: 1.4, label: '走到园门禁制前' },
        { t: 'say', li: [4], label: '禁制白光拦路，玉牌开门' },
        { t: 'act', who: 'hanli', anim: 'point', dir: 1, dur: 0.9, label: '玉牌绿芒照进禁制' },
        { t: 'actor', who: 'zhishi', show: false, label: '于执事留步' },
        { t: 'actor', who: 'hanli', x: 640, y: 24, dir: 1, label: '进园' },
        { t: 'cam', dx: 800, dy: -8, dur: 0.3, label: '镜头跟进园门' },
        { t: 'actor', who: 'mashi', show: true, label: '马师伯在茅屋前等着' },
        { t: 'say', li: [5], label: '马师伯嫌他年轻功力差' },
        { t: 'say', li: [6], label: '韩立开口就报规矩' },
        { t: 'say', li: [7], label: '马师伯：这些草药你能认出多少' },
        { t: 'say', li: [8], label: '十分之一——子夜花、黄球草、白鹤芝、望月草' },
        { t: 'walk', who: 'hanli', to: [760, 26], speed: 120, dur: 1.6, label: '园内漫步辨药' },
        { t: 'act', who: 'hanli', anim: 'herb', dir: 1, dur: 1.0, label: '抬手报药名' },
        { t: 'say', li: [9], label: '报的都是偏门药名' },
        { t: 'say', li: [10], label: '马师伯扔下禁制令牌' },
        { t: 'act', who: 'mashi', anim: 'throw', dir: -1, dur: 0.8, label: '墨绿木牌抛过来' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.7, label: '韩立伸手接住' },
        { t: 'say', li: [11], label: '这位比叶师叔强多了' },
        { t: 'actor', who: 'mashi', show: false, label: '马师伯飞天而去' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '天黑了' },
        // 换场：傍晚的园门口挪到夜里的药田角。埋瓶是这场戏真正的心事
        { t: 'actor', who: 'hanli', x: 900, y: 30, dir: 1, label: '夜里潜到药田角' },
        { t: 'cam', dx: 860, dy: -8, dur: 0.2, label: '镜头交到药田角' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '夜里的药田' },
        { t: 'weather', kind: 'clear', speed: 1, label: '子夜' },
        { t: 'act', who: 'hanli', anim: 'dig', dir: 1, dur: 1.3, label: '挖个浅坑' },
        { t: 'prop', who: 'hanli', n: 'bottle', hand: 1, s: 1.0, label: '小绿瓶' },
        { t: 'act', who: 'hanli', anim: 'give', dir: 1, dur: 0.9, label: '瓶子埋进土里，盖上法宝残片' },
        { t: 'prop', who: 'hanli', n: null, label: '瓶离手' },
        { t: 'say', li: [12], label: '埋瓶遮掩灵气迹象' },
        { t: 'say', li: [13], label: '子夜，瓶口凝出一滴绿液' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '盯着那一角' },
        { t: 'say', li: [14], label: '明天早上，这一畦就不是今天这一畦了' },
        { t: 'say', li: [15], label: '翌日药苗疯长；两年后，没人记得这个弟子' },
        { t: 'say', li: [16], label: '雾气里，有东西在动' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    yaopu: {
      canon: '第二卷·黄枫谷（第212章《恍然》：禁地归来、马师伯「如同见了鬼一样」、百药园重新交予韩立；'
        + '第152章黄铜瓶只能把绿液从一刻钟存到一整天；第25章原文「黄龙草叶子有些发紫，苦莲花竟然开了'
        + '九个花瓣，忘忧果的果皮变成了黑色」；第221章「从百药园里搜集的奇花异草种子」另辟药园）。'
        + '补写演绎两处：本图把玉髓芝、紫猴花、天灵果三株主药苗栽进西北角这一畦、以及灵猿摸进来扒土 —— '
        + '原著没有这两笔，灵猿是本图 boss，栽苗是照「主药一株都没有」做的推演，均非原著原文',
      title: '青石岭 · 百药园西北角',
      opaque: '#24382c',
      battleScenery: true,
      zones: YP_ZONES,
      actors: [
        { id: 'hanli', x: -20, y: 20, dir: 1,  spr: 'hanli',   scale: 2.30, show: true },
        { id: 'mashi', x: -160, y: 0, dir: 1,  spr: 'mashibo', scale: 2.25, show: true },
        { id: 'ape',   x: 250,  y: 10, dir: -1, spr: 'ape',     scale: 2.80, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'mist', speed: 0.90, label: '禁地回来的第二日' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '白雾重新围拢' },
        { t: 'say', li: [0], label: '禁地回来第二日，马师伯等在园里' },
        { t: 'act', who: 'mashi', anim: 'point', dir: 1, dur: 1.2, label: '枯手指着他，瞪眼' },
        { t: 'say', li: [1], label: '「你不但没死，还上交了二十多株灵药」' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.0, label: '韩立拱手' },
        { t: 'say', li: [2], label: '「弟子只是运气好」' },
        { t: 'act', who: 'mashi', anim: 'throw', dir: 1, dur: 0.9, label: '把禁制令牌扔回来' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.8, label: '伸手接住' },
        { t: 'say', li: [3], label: '「园子还交给你，你自个儿看着办」' },
        { t: 'actor', who: 'mashi', show: false, label: '马师伯飞天而去' },
        { t: 'cam', dx: 140, dy: 0, dur: 0.9, label: '镜头移到西北角' },
        { t: 'walk', who: 'hanli', to: [70, 20], speed: 55, dur: 1.8, label: '走到绿液畦前' },
        { t: 'say', li: [4], label: '西北角那片土，草木比别处高出一头' },
        { t: 'say', li: [5], label: '「三味主药我一株都不敢露在外头」' },
        { t: 'act', who: 'hanli', anim: 'dig', dir: 1, dur: 1.3, label: '在畦边挖开三个小坑' },
        { t: 'prop', who: 'hanli', n: 'bottle', hand: 1, s: 1.0, label: '取出巴掌大的小瓶' },
        { t: 'say', li: [6], label: '三株药苗栽下，一滴绿液落进土里' },
        { t: 'act', who: 'hanli', anim: 'pour', dir: 1, dur: 1.2, label: '一滴绿液落下去' },
        { t: 'prop', who: 'hanli', n: null, label: '瓶收回怀里' },
        { t: 'say', li: [7], label: '「这一畦要是成了，筑基丹就不必看人脸色」' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '一夜过去' },
        { t: 'cam', dx: -60, dy: 0, dur: 0.8, label: '镜头回到绿液畦' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '翌日清晨' },
        { t: 'say', li: [8], label: '黄龙草泛紫、苦莲花九瓣、忘忧果皮黑如墨' },
        { t: 'act', who: 'hanli', anim: 'herb', dir: 1, dur: 1.2, label: '蹲下去拨开草叶' },
        { t: 'say', li: [9], label: '「这瓶子催得动的不只是辅药」' },
        { t: 'fade', from: 0, to: 1, dur: 0.45, label: '入夜' },
        { t: 'weather', kind: 'mist', speed: 1, label: '夜雾漫进园子' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '当夜' },
        { t: 'say', li: [10], label: '那一角的土是松的' },
        { t: 'actor', who: 'ape', show: true, x: 250, y: 10, dir: -1, label: '林子里摸进来一团影子' },
        { t: 'walk', who: 'ape', to: [180, 10], speed: 180, dur: 1.6, label: '蹲到畦边' },
        { t: 'act', who: 'ape', anim: 'dig', dir: -1, dur: 1.5, label: '爪子插进土里' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立回头' },
        { t: 'say', li: [11], label: '「灵猿。它知道这底下有什么」' },
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '收场' }
      ]
    },
    yaopu_out: {
      canon: '第二卷·黄枫谷·百药园支线收尾（补写演绎：灵猿退走、三株主药苗未伤、重新培土压残片；原著无此收尾，按本图设定收束）',
      title: '青石岭 · 百药园西北角',
      opaque: '#24382c',
      zones: YP_ZONES,
      actors: [
        { id: 'hanli', x: 70, y: 20, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '灵猿退走' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '园子静下来' },
        { t: 'say', li: [0], label: '那一畦药苗还在' },
        { t: 'say', li: [1], label: '它要的不是草，是土里的绿液' },
        { t: 'act', who: 'hanli', anim: 'herb', dir: 1, dur: 1.0, label: '蹲下查看根须' },
        { t: 'say', li: [2], label: '重新培土，压下法宝残片' },
        { t: 'act', who: 'hanli', anim: 'dig', dir: 1, dur: 1.1, label: '把土重新培好' },
        { t: 'say', li: [3], label: '百药园的差事还得做' },
        { t: 'weather', kind: 'mist', speed: 1, label: '雾重新合拢' },
        { t: 'say', li: [4], label: '园子里只剩药叶上的水声' },
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '收场' }
      ]
    },

    luxiong: {
      canon: '第二卷·黄枫谷支线（下山岔道救陈巧倩：陆师兄在林中劫财下药，韩立出手；地图 desc / clearDesc 与 MAP_STORIES 同源，属地图支线演绎，非原著逐字）',
      title: '黄枫谷 · 下山岔道',
      opaque: '#1b2118',
      tone: 'dusk',
      battleScenery: true,
      zones: LX_ZONES,
      actors: [
        { id: 'hanli', x: 0,   y: 20,  dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        { id: 'chen',  x: 65,  y: 20,  dir: 1,  spr: 'chenruyan', scale: 2.10, show: false },
        { id: 'luxiong', x: 175, y: 10, dir: -1, spr: 'luxiong', scale: 2.50, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'mist', speed: 0.85, label: '林间暮霭' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '入林' },
        { t: 'say', li: [0], label: '林中一声闷响' },
        { t: 'actor', who: 'chen', show: true, x: 65, y: 20, dir: 1, label: '陈巧倩倒在草里' },
        { t: 'act', who: 'chen', anim: 'fall', dir: 1, dur: 0.9, label: '人已经软了' },
        { t: 'say', li: [1], label: '内门弟子在解储物袋' },
        { t: 'actor', who: 'luxiong', show: true, x: 175, y: 10, dir: -1, label: '陆师兄俯身' },
        { t: 'act', who: 'luxiong', anim: 'pickup', dir: -1, dur: 0.9, label: '手停在储物袋上' },
        { t: 'say', li: [2], label: '「谁？」' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.8, label: '韩立看清了人' },
        { t: 'cam', dx: 80, dy: 0, dur: 0.9, label: '镜头推近' },
        { t: 'say', li: [3], label: '陈巧倩，脸上泛红' },
        { t: 'say', li: [4], label: '催情迷药' },
        { t: 'act', who: 'luxiong', anim: 'threaten', dir: -1, dur: 0.9, label: '陆师兄抬眼' },
        { t: 'say', li: [5], label: '「你一个药农，也敢管我的事？」' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 0.9, label: '韩立握紧剑柄' },
        { t: 'say', li: [6], label: '这一次不能忍' },
        { t: 'act', who: 'luxiong', anim: 'slash', dir: -1, dur: 0.9, label: '陆师兄拔剑' },
        { t: 'prop', x: 190, y: 0, n: 'blade', s: 1.4, label: '新剑，鞘上挂着丹房牌子' },
        { t: 'say', li: [7], label: '剑是新的，牌子还在' },
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '动手' }
      ]
    },
    luxiong_out: {
      canon: '第二卷·黄枫谷支线收尾（陆师兄伏诛、储物袋散落、陈巧倩被喂药睡去、埋人收剑；与 clearDesc 同源）',
      title: '黄枫谷 · 下山岔道',
      opaque: '#1b2118',
      tone: 'dusk',
      zones: LX_ZONES,
      actors: [
        { id: 'hanli', x: 0,   y: 20,  dir: 1,  spr: 'hanli',     scale: 2.30, show: true },
        { id: 'chen',  x: 65,  y: 20,  dir: 1,  spr: 'chenruyan', scale: 2.10, show: false },
        { id: 'luxiong', x: 175, y: 10, dir: -1, spr: 'luxiong', scale: 2.50, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '岔道已静' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '收剑' },
        { t: 'actor', who: 'luxiong', show: true, x: 175, y: 10, dir: -1, label: '陆师兄倒在草里' },
        { t: 'act', who: 'luxiong', anim: 'fall', dir: -1, dur: 0.9, label: '人已经没气了' },
        { t: 'say', li: [0], label: '储物袋散开，灵药滚出来' },
        { t: 'say', li: [1], label: '紫猴花、天灵果、玉髓芝' },
        { t: 'actor', who: 'chen', show: true, x: 65, y: 20, dir: 1, label: '陈巧倩醒来' },
        { t: 'act', who: 'chen', anim: 'sit', dir: 1, dur: 0.9, label: '眼神是散的' },
        { t: 'act', who: 'hanli', anim: 'give', dir: 1, dur: 0.9, label: '喂下一粒丹药' },
        { t: 'say', li: [2], label: '她睡过去' },
        { t: 'say', li: [3], label: '这一夜的事，她不必记得' },
        { t: 'act', who: 'hanli', anim: 'dig', dir: 1, dur: 1.0, label: '把人埋进岔道边的土里' },
        { t: 'prop', x: 190, y: 0, n: 'blade', s: 1.4, label: '剑收进储物袋' },
        { t: 'prop', x: 205, y: -4, n: 'token', s: 1.1, label: '丹房牌子摘下来' },
        { t: 'say', li: [4], label: '人埋了，剑收了，牌子扔了' },
        { t: 'prop', clear: true, label: '地上清空' },
        { t: 'say', li: [5], label: '谷里少一个内门弟子' },
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '收场' }
      ]
    },
    huangfeng: {
      canon: '第二卷·入黄枫谷（第144~145章原著：王师弟引见叶姓老者——黄枫谷实权筑基修士，掌门钟灵道'
        + '让出一粒筑基丹，叶师叔以灵石法器换丹、许韩立自择一门差事，韩立挑了人人躲着走的青石岭'
        + '百药园。开场六句「万小山散会山道被劫」为本作补写演绎，原著中万家自太南谷后无下文，'
        + '用作「修仙界第一课」的转折铺垫；测灵碑 / 四灵根伪灵根 / 升仙令入门为原著口径）',
      title: '黄枫谷 · 山门与换丹',
      zones: [
        /* ── 一·太南谷外山道（黄昏，劫道） ── */
        { kind: 'ground', x: -360, y: -560, w: 900, h: 1200, name: '太南山道' },
        { kind: 'pine',   x: -300, y: -300, w: 170, h: 240, speed: 0.86, name: '道旁老松' },
        { kind: 'pine',   x: 260,  y: -260, w: 150, h: 210, speed: 0.88, name: '林口孤松' },
        /* ── 二·黄枫谷山门（另一头，测灵） ── */
        /* ── 二·黄枫谷山门（另一头，测灵）── 屏幕位 ≈ zone.x + 240 - dx(dx=820) */
        { kind: 'paved',  x: 500,  y: -300, w: 760, h: 1000, speed: 0.96, name: '山门广场' },
        { kind: 'wall',   x: 480,  y: -420, w: 800, h: 260, block: true, name: '黄枫谷照壁' },
        { kind: 'stele',  x: 750,  y: -120, w: 60,  h: 96,  block: true, name: '测灵碑' },
        { kind: 'stall',  x: 640,  y: 160,  w: 92,  h: 56,  block: true, name: '山门杂摊' },
        /* ── 三·山门客舍（室内，换丹）── 屏幕位 ≈ zone.x + 240 - dx(dx=1860) */
        { kind: 'floor',  x: 1540, y: -520, w: 800, h: 1040, name: '山门客舍' },
        { kind: 'wall',   x: 1520, y: -520, w: 840, h: 170, block: true, name: '客舍后壁' },
        { kind: 'table',  x: 1720, y: -20,  w: 110, h: 34,  block: true, name: '客舍条案' },
        { kind: 'candle', x: 1738, y: -66,  w: 72,  h: 42,  name: '案上红烛' },
        { kind: 'chair',  x: 1960, y: -6,   w: 44,  h: 16,  name: '客位交椅' },
        { kind: 'screen', x: 2120, y: -72,  w: 100, h: 72,  block: true, name: '厅后折屏' },
        { kind: 'lamp',   x: 1650, y: -330, w: 150, h: 95,  name: '舍上灯烛' }
      ],
      actors: [
        { id: 'hanli',       x: -180, y: 20, dir: 1,  spr: 'hanli',       scale: 1.70, show: true },
        { id: 'wanshanxiao', x: -96,  y: 30, dir: 1,  spr: 'wanshanxiao', scale: 1.48, show: false },
        { id: 'ze1',         x: -30,  y: 12, dir: -1, spr: 'bandit',      scale: 1.54, show: false },
        { id: 'ze2',         x: 30,   y: 26, dir: -1, spr: 'bandit',      scale: 1.50, show: false },
        { id: 'ze3',         x: 84,   y: 18, dir: -1, spr: 'bandit',      scale: 1.52, show: false },
        { id: 'zhishi',      x: 860,  y: 16, dir: -1, spr: 'zhishi',      scale: 1.52, show: false },
        { id: 'yeshishu',    x: 1940, y: 20, dir: -1, spr: 'yeshishu',    scale: 1.78, show: false }
      ],
      steps: [
        /* ── 一·山道黄昏 ── */
        { t: 'weather', kind: 'clear', speed: 1, label: '散会那日的山道' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '亮灯' },
        { t: 'actor', who: 'wanshanxiao', show: true, x: -96, y: 30, rot: 1.42, label: '万小山趴在石头边上' },
        { t: 'prop',  x: -76, y: 40, n: 'pouch', s: 1.1, label: '包袱被人扯开' },
        { t: 'say', li: [0], label: '一声闷响' },
        { t: 'say', li: [1], label: '韩立认出万小山' },
        { t: 'walk', who: 'hanli', to: [-110, 16], speed: 110, dur: 1.4, label: '韩立赶上前' },
        { t: 'actor', who: 'ze1', show: true, label: '三个散修' },
        { t: 'actor', who: 'ze2', show: true, label: '劫道的' },
        { t: 'actor', who: 'ze3', show: true, label: '一人逃进林子' },
        { t: 'say', li: [2], label: '小子，装没看见，走你的路' },
        { t: 'act',  who: 'hanli', anim: 'slash', dir: 1, dur: 0.9, label: '先动手的那一个没料到韩立会出手' },
        { t: 'actor', who: 'ze2', rot: 1.5, y: 10, label: '第一个倒下' },
        { t: 'actor', who: 'ze1', rot: -1.5, y: -6, label: '第二个倒下' },
        { t: 'walk', who: 'ze3', to: [330, -60], speed: 190, dur: 1.5, label: '一人钻进林子' },
        { t: 'actor', who: 'ze3', show: false, label: '没进林子' },
        { t: 'say', li: [3], label: '三个人，先动手的没料到' },
        { t: 'say', li: [4], label: '还望多照应——这话说出去才几日' },
        { t: 'act',  who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '盯着林口' },
        { t: 'say', li: [5], label: '修仙界的第一课' },
        { t: 'fade', from: 0, to: 1, dur: 0.45, label: '离了山道' },
        /* ── 二·黄枫谷山门 ── */
        { t: 'actor', who: 'hanli', x: 760, y: 30, dir: 1, label: '韩立到黄枫谷山门' },
        { t: 'actor', who: 'wanshanxiao', show: false, label: '万小山不再出场' },
        { t: 'prop', clear: true, label: '清道具' },
        { t: 'actor', who: 'zhishi', show: true, label: '执事在测灵碑前' },
        { t: 'cam', dx: 820, dy: 0, dur: 0.2, label: '镜头交到山门' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '山门的日光' },
        { t: 'say', li: [6], label: '黄枫谷，测灵碑泛着微光' },
        { t: 'act',  who: 'zhishi', anim: 'refuse', dir: -1, dur: 1.0, label: '执事摇头，手抬起来要摆手' },
        { t: 'say', li: [7], label: '四灵根，缺金，伪灵根' },
        { t: 'prop', who: 'hanli', n: 'order', hand: 1, s: 1.15, label: '升仙令出袖' },
        { t: 'say', li: [8], label: '七派认令不认人' },
        { t: 'act',  who: 'zhishi', anim: 'bow', dir: -1, dur: 0.9, label: '执事脸色变了' },
        { t: 'say', li: [9], label: '持令入门，配发筑基丹，自择差事' },
        { t: 'say', li: [10], label: '丹还没到手，先来了人' },
        { t: 'fade', from: 0, to: 1, dur: 0.45, label: '进客舍' },
        /* ── 三·山门客舍，换丹 ── */
        { t: 'actor', who: 'hanli', x: 1860, y: 28, dir: 1, label: '韩立立在客舍中' },
        { t: 'actor', who: 'zhishi', show: false, label: '执事不进客舍' },
        { t: 'prop', who: 'hanli', n: null, label: '令牌收袖' },
        { t: 'actor', who: 'yeshishu', show: true, label: '叶师叔到了' },
        { t: 'cam', dx: 1860, dy: -8, dur: 0.2, label: '镜头交到客舍' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '客舍的灯' },
        { t: 'say', li: [11], label: '这枚丹，陆鸣远正等着' },
        { t: 'act',  who: 'yeshishu', anim: 'gaze', dir: -1, dur: 1.0, label: '打量韩立' },
        { t: 'say', li: [12], label: '灰衣老者，姓叶，筑基修士' },
        { t: 'say', li: [13], label: '一枚丹，换灵石法器，差事任挑' },
        { t: 'act',  who: 'yeshishu', anim: 'point', dir: -1, dur: 0.9, label: '这买卖不亏' },
        { t: 'say', li: [14], label: '不亏？我算了三息' },
        { t: 'act',  who: 'hanli', anim: 'fist', dir: 1, dur: 0.9, label: '差事我自己挑' },
        { t: 'say', li: [15], label: '差事我自己挑' },
        { t: 'say', li: [16], label: '挑了青石岭百药园' },
        { t: 'act',  who: 'yeshishu', anim: 'refuse', dir: -1, dur: 0.9, label: '叶师叔略一错愕，随即应下' },
        { t: 'say', li: [17], label: '躲着走才好' },
        { t: 'walk', who: 'yeshishu', to: [2300, 6], speed: 46, dur: 1.8, label: '叶师叔告辞' },
        { t: 'actor', who: 'yeshishu', show: false, label: '灵石后来只给了一半' },
        { t: 'say', li: [18], label: '灵石法器只给了一半' },
        { t: 'act',  who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '没去要' },
        { t: 'say', li: [19], label: '等我结丹再说' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    zhangtie: {
      canon: '第一卷·七玄门（第1~8章与张铁同入七玄门；第43~57章张铁为墨居仁所害、尸身被炼作傀儡，第64章韩立收其躯壳为曲魂）。'
        + '本段是补写的一场：韩立回后山收旧物、拾铁牌 —— 练功石与铁牌细节非原著原文，张铁被害、尸身成曲魂为原著口径。'
        + '张铁本人不出场，只以旧物与韩立的独白交代，避免把尸傀当成活人。',
      title: '彩霞山北麓 · 张铁的练功石',
      opaque: '#b9b2a1',
      tone: 'dusk',
      zones: [
        { kind: 'inkbg', x: -420, y: -378, w: 1000, h: 380, mode: 'dusk', moonX: 0.30, moonY: 0.55, blend: '120,96,70', name: '后山暮色' },
        { kind: 'ground', x: -420, y: -40, w: 1000, h: 900, speed: 0.97, name: '松林土坡' },
        { kind: 'mist', x: -240, y: -260, w: 400, h: 240, tint: '200,170,120', a: 0.18, name: '石室后的天光' },
        { kind: 'ruin', x: -180, y: -240, w: 260, h: 220, block: true, name: '半塌石室' },
        { kind: 'stoneblock', x: -80, y: -30, w: 200, h: 45, name: '石室阶前平台' },
        { kind: 'stair', x: -60, y: -40, w: 170, h: 40, speed: 0.86, name: '阶前石阶' },
        { kind: 'stoneblock', x: -20, y: 110, w: 120, h: 50, block: true, name: '练功石' },
        { kind: 'boulder', x: -300, y: 160, w: 110, h: 66, seed: 3, name: '坡边卧石' },
        { kind: 'boulder', x: 170, y: 190, w: 110, h: 60, seed: 5, name: '阶下卧石' },
        { kind: 'stoneblock', x: 300, y: 180, w: 110, h: 55, name: '林口碎石' },
        { kind: 'pine', x: -420, y: -360, w: 220, h: 280, one: true, name: '石室后松' },
        { kind: 'pine', x: 300, y: -340, w: 180, h: 260, one: true, name: '林口孤松' },
        { kind: 'reeds', x: -420, y: 240, w: 1000, h: 100, a: 0.22, name: '坡前荒草' },
        { kind: 'mist', x: -180, y: 0, w: 500, h: 140, tint: '200,162,112', a: 0.14, name: '阶前暮霭' },
        { kind: 'mist', x: -420, y: -80, w: 1000, h: 90, tint: '184,168,140', a: 0.18, name: '林间薄雾' },
        { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 900, a: 0.10, top: '70,52,36', bot: '14,10,8', name: '暮色压地' }
      ],
      actors: [
        { id: 'hanli', x: -80, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '后山，松林边上' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '林间起了一层薄雾' },
        { t: 'prop', x: -180, y: 120, n: 'sword', s: 2.2, label: '旧木剑靠在石室墙根' },
        { t: 'prop', x: 20, y: 108, n: 'token7', s: 2.6, flat: true, label: '铁牌压在练功石上' },
        { t: 'say', li: [0], label: '半塌的石室，阶前一块练功石' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.2, label: '韩立站在阶前' },
        { t: 'say', li: [1], label: '张铁每日去赤水峰瀑布下顶水' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: -1, dur: 1.0, label: '朝石室欠身' },
        { t: 'say', li: [2], label: '「他说皮肉练得像铁，就替我把剑练出来」' },
        { t: 'walk', who: 'hanli', to: [-40, 110], speed: 28, dur: 1.0, label: '走到练功石前' },
        { t: 'act', who: 'hanli', anim: 'kneel', dir: 1, dur: 1.4, label: '单膝点地蹲下' },
        { t: 'cam', dx: 8, dy: 8, dur: 0.9, label: '镜头压到石面' },
        { t: 'say', li: [3], label: '铁牌压在石台上，边角磨得发亮' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.2, label: '盯着那块牌子' },
        { t: 'say', li: [4], label: '「墨居仁要一具尸傀，就把他拿走了」' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: -1, dur: 1.1, label: '探手把铁牌拾起来' },
        { t: 'prop', clear: true, label: '石面上空了' },
        { t: 'prop', x: -180, y: 120, n: 'sword', s: 2.2, label: '旧木剑还在原处' },
        { t: 'prop', who: 'hanli', n: 'token7', hand: 1, s: 1.1, label: '铁牌捏在指间，翻过来' },
        { t: 'say', li: [5], label: '背面刻着一个「铁」字' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.0, label: '把牌子收进掌心' },
        { t: 'say', li: [6], label: '「这牌子我收着」' },
        { t: 'prop', who: 'hanli', n: null, label: '铁牌收进怀里' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场' }
      ]
    },
    heixiang: {
      canon: '第一卷·太南小会（第128~130章：太南谷散修聚市、明面上禁卖之物在后巷交易）。'
        + '玄铁、寒铁换购与「筑基之前谁不是这么过来」的一段是补写演绎，非原著原文；'
        + '原著此处韩立买的是制符材料与灵药种子',
      title: '太南山 · 小会后巷',
      tone: 'dusk',
      zones: [
        // 巷子要「横向」才夹得出来：巷底砖墙是一条横带压在画面上三分之一，
        // 棚子搭在墙根，摊子摆在巷心，人沿巷横着走 —— 两侧立两片窄墙只会全在画外。
        // 机位底线在 x=-150（主角起点 90），屏幕位 ≈ 世界 x + 150。
        { kind: 'ground',    x: -300, y: -640, w: 900,  h: 1240, name: '巷外土坡' },
        { kind: 'lane',      x: -300, y: -110, w: 800,  h: 700,  speed: 0.90, name: '后巷夯土' },
        { kind: 'wall',      x: -300, y: -520, w: 800,  h: 410,  name: '巷底砖墙' },
        // 棚子是「檐」不是「帐篷」：h 一高，尖顶就顶到画面上沿，棚变成了大三角。
        // 压到 80 上下，只留一道矮檐和四根短柱，人才站得进去。
        { kind: 'shed',      x: -84,  y: -190, w: 188,  h: 80,   name: '东头竹棚' },
        { kind: 'shed',      x: 120,  y: -182, w: 164,  h: 72,   name: '西头竹棚' },
        // 摊桌用 table：stall 是一根挑杆 + 一道横杆，正对着看就是一个空画框。
        // table 的 y 就是桌面高度，腿到 y+h —— 让 y+h 等于人的落脚线，桌子才不悬空。
        { kind: 'table',     x: -60,  y: 14,   w: 130,  h: 46,   block: true, name: '散修摊桌' },
        { kind: 'crate',     x: 150,  y: 62,   w: 120,  h: 36,   name: '墙角烂筐' },
        { kind: 'crate',     x: -180, y: 132,  w: 110,  h: 34,   name: '墙根破袋' }
      ],
      actors: [
        { id: 'hanli',  x: 50,  y: 44,  dir: -1, spr: 'hanli',  scale: 1.7,  show: true },
        { id: 'sanxiu', x: -30, y: -6,  dir: 1,  spr: 'daoshi', scale: 1.55, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '天暗了，后巷才开张' },
        { t: 'say', li: [0], label: '两张棚子，摆的都是明面上不许摆的' },
        { t: 'actor', who: 'sanxiu', show: true, label: '散修从棚影里探出身' },
        { t: 'act', who: 'sanxiu', anim: 'beckon', dir: 1, dur: 1.0, label: '招手示意他近前' },
        { t: 'cam', dx: -10, dy: 8, dur: 0.9, label: '镜头压到摊前' },
        { t: 'prop', x: 6, y: 3, n: 'ore', s: 1.5, label: '摊布上摊开四块黑铁' },
        { t: 'say', li: [1], label: '「玄铁三块，寒铁一块」' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.1, label: '目光扫过袖口那截冷光' },
        { t: 'say', li: [2], label: '「玄铁是真的，寒铁泛着冷光」' },
        { t: 'prop', who: 'hanli', n: 'stone', hand: 1, s: 1.15, label: '取出灵石' },
        { t: 'act', who: 'hanli', anim: 'give', dir: -1, dur: 1.0, label: '灵石推过去' },
        { t: 'say', li: [3], label: '一手交石，一手揣铁，一句不问' },
        { t: 'prop', who: 'hanli', n: null, label: '灵石脱手' },
        { t: 'prop', clear: true, label: '摊布空了' },
        { t: 'prop', who: 'hanli', n: 'pouch', hand: 1, s: 1.0, label: '黑铁揣进怀里' },
        { t: 'act', who: 'sanxiu', anim: 'refuse', dir: -1, dur: 0.9, label: '散修收了灵石，不再多话' },
        { t: 'say', li: [4], label: '「筑基之前，谁不是这么过来的」' },
        { t: 'walk', who: 'hanli', to: [236, 50], speed: 148, dur: 1.6, label: '转身出巷' },
        { t: 'actor', who: 'hanli', show: false, label: '巷口没人了' },
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '收场' }
      ]
    },
    xiaoxiang: {
      canon: '第二卷·嘉元城（第119~122章：孙二狗打探到沈重山每日下午必去西城潇湘院；韩立一句「全杀了就是」定下夺帮之计，'
        + '把曲魂与引魂钟交给孙二狗，又放云翅鸟盯着他；韩立扮作替李二跑腿的小厮，捧托盘送酒菜进包房，'
        + '飞刀沈三起疑，毒秀才范沮献计「让此人试吃」，黑胖子钱进最先毒发、沈重山第二、范沮与沈三冲到门口才滑倒；'
        + '次日四平帮落在孙二狗身上）',
      title: '嘉元城 · 潇湘院',
      // 五场里没有一处露天：客栈客房、潇湘院后廊、包房、檐下、四平帮正堂。
      // 全部按 indoor 压暗，既省掉野外亮土色，也让「檐下等毒发」那一段自然读成傍晚。
      tone: 'indoor',
      zones: [
        /* ── 一·客栈客房 ── */
        // 折屏与床都按「落地」摆：screen / bed 的 y 是顶边、往下画到 y+h，
        // 挂在 y=-330 的话整架屏就漂在人头顶，实拍读成三扇高窗。
        { kind: 'floor', x: -300, y: -520, w: 620, h: 1040, name: '客栈客房' },
        { kind: 'wall',  x: -320, y: -520, w: 660, h: 150, block: true, name: '客栈里墙' },
        { kind: 'bed',   x: -236, y: -40,  w: 126, h: 100,  name: '客栈木床' },
        { kind: 'screen', x: -96, y: -66,  w: 96,  h: 66,   block: true, name: '客房折屏' },
        { kind: 'table', x: 100,  y: -18,  w: 112, h: 34,   block: true, name: '客房方桌' },
        // 桌上那盏油灯：客房只有一盏灯，人是就着这一点光在说事
        { kind: 'candle', x: 118, y: -56,  w: 72,  h: 38,   name: '桌上油灯' },
        { kind: 'lamp',  x: 10,   y: -330, w: 140, h: 90,   name: '客房灯烛' },
        /* ── 二·潇湘院后廊 ── */
        // 木廊比外头的青砖平整，走起来略快一档（speed 是行速修正，不是视差）
        { kind: 'floor',  x: 600,  y: -520, w: 520, h: 1040, speed: 1.05, name: '潇湘院后廊' },
        { kind: 'wall',   x: 580,  y: -520, w: 560, h: 170,  block: true, name: '后廊花墙' },
        { kind: 'lamp',   x: 620,  y: -320, w: 140, h: 90,   name: '廊下灯笼' },
        { kind: 'post',   x: 1072, y: -330, w: 20,  h: 330,  name: '后廊廊柱' },
        /* ── 三·包房 ── */
        { kind: 'floor',  x: 1500, y: -520, w: 500, h: 1040, name: '潇湘院包房' },
        { kind: 'wall',   x: 1480, y: -520, w: 540, h: 170,  block: true, name: '包房里墙' },
        { kind: 'table',  x: 1660, y: -22,  w: 116, h: 36,   block: true, name: '酒菜矮桌' },
        // 交椅：沈重山整场都是坐着的，靠椅面挡掉他下半身
        { kind: 'chair',  x: 1636, y: -6,   w: 40,  h: 14,   name: '主位交椅' },
        { kind: 'lamp',   x: 1520, y: -330, w: 150, h: 95,   name: '满屋灯烛' },
        { kind: 'candle', x: 1704, y: -64,  w: 72,  h: 42,   name: '桌上红烛' },
        // 折屏摆在主位背后：青楼包房的主位后头一定有一架屏，摆到右沿会被画框切掉半架
        { kind: 'screen', x: 1594, y: -68,  w: 100, h: 68,   block: true, name: '主位后折屏' },
        /* ── 四·檐下 ── */
        { kind: 'paved',  x: 2300, y: -520, w: 520, h: 1040, name: '潇湘院檐下青砖' },
        { kind: 'wall',   x: 2280, y: -520, w: 560, h: 190,  block: true, name: '潇湘院楼墙' },
        { kind: 'post',   x: 2320, y: -340, w: 20,  h: 340,  name: '檐柱' },
        { kind: 'post',   x: 2704, y: -340, w: 20,  h: 340,  name: '檐柱' },
        // 灯笼挂在门边：人退出来就站在这一点光下面，画面里才有「谁在等」
        { kind: 'lamp',   x: 2396, y: -320, w: 140, h: 90,   name: '檐下灯笼' },
        /* ── 五·四平帮正堂 ── */
        { kind: 'floor',  x: 3190, y: -520, w: 520, h: 1040, name: '四平帮正堂' },
        { kind: 'wall',   x: 3170, y: -520, w: 560, h: 180,  block: true, name: '正堂后壁' },
        { kind: 'chair',  x: 3362, y: -6,   w: 44,  h: 16,   name: '帮主大椅' },
        { kind: 'table',  x: 3226, y: -20,  w: 110, h: 34,   block: true, name: '堂前长案' },
        { kind: 'lamp',   x: 3210, y: -330, w: 150, h: 95,   name: '堂上灯烛' },
        // 堂口该有兵器架：四平帮是打出来的帮会，一面空墙不像话
        { kind: 'rack',   x: 3478, y: -250, w: 90,  h: 122,  block: true, name: '堂上木架' }
      ],
      actors: [
        { id: 'hanli', x: -66, y: 24, dir: 1, spr: 'hanli', scale: 1.70, show: true },
        { id: 'sunergou', x: 30, y: 26, dir: -1, spr: 'sunergou', scale: 1.60, show: true },
        { id: 'quhun', x: 190, y: 30, dir: -1, spr: 'quhun', scale: 2.06, show: false },
        // 包房里一共八个人：沈重山与三大护法各拥一名女子，加上门口的小厮。
        // 间距压到 40~50px，靠「一男一女错开半个身位」把座位关系画出来。
        { id: 'shenzhongshan', x: 1650, y: 6,  dir: -1, spr: 'shenzhongshan', scale: 1.96, show: false },
        { id: 'xiaojinzhi',    x: 1672, y: 10, dir: -1, spr: 'xiaojinzhi',    scale: 1.56, show: false },
        { id: 'qianjin',       x: 1730, y: 30, dir: -1, spr: 'qianjin',       scale: 1.74, show: false },
        { id: 'fanju',         x: 1798, y: 4,  dir: -1, spr: 'fanju',         scale: 1.64, show: false },
        { id: 'shensan',       x: 1866, y: 28, dir: -1, spr: 'shensan',       scale: 1.66, show: false },
        { id: 'pei1', x: 1752, y: 54, dir: -1, spr: 'peijiu1', scale: 1.44, show: false },
        { id: 'pei2', x: 1822, y: 52, dir: -1, spr: 'peijiu2', scale: 1.42, show: false },
        { id: 'pei3', x: 1890, y: 56, dir: -1, spr: 'peijiu1', scale: 1.40, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '客栈客房 · 定计' },
        { t: 'say', li: [0], label: '孙二狗一条条报消息' },
        { t: 'say', li: [1], label: '想不想做帮主' },
        { t: 'act', who: 'sunergou', anim: 'wipe', dir: 1, dur: 1.0, label: '孙二狗擦汗' },
        { t: 'say', li: [2], label: '莫要戏耍小人' },
        { t: 'act', who: 'hanli', anim: 'point', dir: 1, dur: 0.9, label: '韩立轻描淡写' },
        { t: 'say', li: [3], label: '全杀了就是' },
        { t: 'act', who: 'hanli', anim: 'point', dir: 1, dur: 0.8, label: '把曲魂派给你' },
        { t: 'say', li: [4], label: '让曲魂处理干净' },
        { t: 'act', who: 'hanli', anim: 'point', dir: 1, dur: 0.7, label: '三下轻敲隔壁' },
        { t: 'actor', who: 'quhun', show: true, label: '隔壁的曲魂走出来' },
        { t: 'prop', who: 'hanli', n: 'token7', hand: 1, s: 1.15, label: '掏出引魂钟' },
        { t: 'act', who: 'hanli', anim: 'give', dir: 1, dur: 0.9, label: '把引魂钟交给孙二狗' },
        { t: 'prop', who: 'hanli', n: null, label: '引魂钟脱手' },
        { t: 'prop', who: 'sunergou', n: 'token7', hand: 1, s: 1.0, label: '孙二狗贴身收好' },
        { t: 'say', li: [5], label: '铁奴从此听他的号令' },
        // 换场：客栈 → 潇湘院。中间隔着半座城，不做长距离走路。
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '关了屋门' },
        { t: 'actor', who: 'sunergou', show: false, label: '' },
        { t: 'actor', who: 'quhun', show: false, label: '' },
        { t: 'prop', who: 'sunergou', n: null, label: '' },
        { t: 'actor', who: 'hanli', x: 720, y: 24, dir: 1, label: '韩立换了小厮衣裳' },
        { t: 'prop', who: 'hanli', n: 'tray', hand: 1, s: 1.0, label: '捧起一副托盘' },
        { t: 'cam', dx: 850, dy: -8, dur: 0.2, label: '镜头交到潇湘院后廊' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '后廊' },
        { t: 'say', li: [6], label: '沈重山每日下午都来' },
        { t: 'say', li: [7], label: '天霸门的产业' },
        { t: 'walk', who: 'hanli', to: [900, 22], speed: 52, dur: 2.0, label: '端着托盘走到包房门口' },
        // 换场：廊里 → 包房内。门一开，八个人一并亮相。
        { t: 'fade', from: 0, to: 1, dur: 0.4, label: '门里' },
        { t: 'actor', who: 'hanli', x: 1560, y: 22, dir: 1, label: '韩立立在门口' },
        { t: 'actor', who: 'shenzhongshan', show: true, label: '沈重山拥着小金芝' },
        { t: 'actor', who: 'xiaojinzhi', show: true, label: '头牌小金芝' },
        { t: 'actor', who: 'qianjin', show: true, label: '黑胖子钱进' },
        { t: 'actor', who: 'fanju', show: true, label: '毒秀才范沮' },
        { t: 'actor', who: 'shensan', show: true, label: '黑衣人沈三' },
        { t: 'actor', who: 'pei1', show: true, label: '三名陪酒女子' },
        { t: 'actor', who: 'pei2', show: true, label: '' },
        { t: 'actor', who: 'pei3', show: true, label: '' },
        { t: 'cam', dx: 1750, dy: -8, dur: 0.2, label: '镜头进包房' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '包房里的灯' },
        { t: 'say', li: [8], label: '钱进劝金芝从了帮主' },
        { t: 'say', li: [9], label: '范沮算这五天的银子' },
        { t: 'act', who: 'xiaojinzhi', anim: 'refuse', dir: -1, dur: 0.9, label: '小金芝两眼雾气' },
        { t: 'say', li: [10], label: '冤枉金芝了' },
        { t: 'say', li: [11], label: '身子是潇湘院的' },
        { t: 'say', li: [12], label: '三大护法' },
        { t: 'say', li: [13], label: '咚咚，敲门' },
        { t: 'act', who: 'hanli', anim: 'point', dir: 1, dur: 0.8, label: '韩立在门上敲了两下' },
        { t: 'say', li: [14], label: '钱进问是谁' },
        { t: 'say', li: [15], label: '送酒水的' },
        { t: 'say', li: [16], label: '快送进来' },
        { t: 'walk', who: 'hanli', to: [1620, 22], speed: 46, dur: 1.4, label: '小厮捧托盘进来' },
        { t: 'say', li: [17], label: '饭菜和两壶酒' },
        { t: 'act', who: 'qianjin', anim: 'lift', dir: -1, dur: 0.9, label: '钱进一见酒两眼放光' },
        { t: 'say', li: [18], label: '先尝尝味道' },
        // 托盘放在桌上：酒壶与菜碟一起落地，之后单独把酒壶递给钱进
        { t: 'prop', who: 'hanli', n: null, label: '托盘离手' },
        { t: 'prop', x: 1686, y: -25, n: 'tray', s: 1.0, label: '托盘搁在桌上' },
        { t: 'prop', x: 1712, y: -17, n: 'cup', s: 1.0, label: '一只酒盅摆在桌上' },
        { t: 'prop', who: 'qianjin', n: 'flagon', hand: 1, s: 1.05, label: '钱进一把抓起酒壶' },
        { t: 'act', who: 'shensan', anim: 'point', dir: -1, dur: 0.9, label: '沈三按住刀囊站起来' },
        { t: 'say', li: [19], label: '慢着，胖子' },
        { t: 'prop', who: 'qianjin', n: null, label: '酒壶停在半空' },
        { t: 'say', li: [20], label: '上菜的人不是你' },
        { t: 'say', li: [21], label: '李二给别的厢房跑腿去了' },
        { t: 'say', li: [22], label: '金姑娘可认识这人' },
        { t: 'say', li: [23], label: '看着眼生，可也不稀奇' },
        { t: 'act', who: 'shenzhongshan', anim: 'taunt', dir: -1, dur: 1.1, label: '沈重山满不在乎' },
        { t: 'say', li: [24], label: '难道他是杀手不成' },
        { t: 'say', li: [25], label: '刀口上混饭吃的，小心点好' },
        { t: 'act', who: 'fanju', anim: 'point', dir: -1, dur: 1.0, label: '范沮冷笑献计' },
        { t: 'say', li: [26], label: '我有法辨认真伪' },
        { t: 'say', li: [27], label: '让他全都试吃一口' },
        { t: 'say', li: [28], label: '喝一口，再吃菜' },
        // 试吃：一杯酒、几口菜。清灵散压在心里，脸上要哭丧着。
        { t: 'act', who: 'hanli', anim: 'pour', dir: 1, dur: 1.0, label: '给自己斟了一杯' },
        { t: 'act', who: 'hanli', anim: 'drink', dir: 1, dur: 0.9, label: '仰头喝下去' },
        { t: 'say', li: [29], label: '满屋人盯着他' },
        { t: 'act', who: 'hanli', anim: 'swallow', dir: 1, dur: 1.0, label: '又夹了几口菜' },
        { t: 'act', who: 'fanju', anim: 'taunt', dir: -1, dur: 1.0, label: '范沮得意' },
        { t: 'say', li: [30], label: '沈老弟谨慎过头了' },
        { t: 'act', who: 'shenzhongshan', anim: 'taunt', dir: -1, dur: 0.9, label: '沈重山哈哈大笑' },
        { t: 'say', li: [31], label: '这锭银子赏你的' },
        { t: 'prop', who: 'shenzhongshan', n: 'silver', hand: 1, s: 1.2, label: '摸出一块二两银子' },
        { t: 'act', who: 'shenzhongshan', anim: 'throw', dir: -1, dur: 0.7, label: '扔给小厮' },
        { t: 'prop', who: 'shenzhongshan', n: null, label: '银子脱手' },
        { t: 'prop', x: 1608, y: 2, n: 'silver', s: 1.15, label: '银子落在他脚边' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 0.9, label: '小厮千恩万谢' },
        { t: 'say', li: [32], label: '那小的就告退了' },
        { t: 'walk', who: 'hanli', to: [1544, 22], speed: 44, dur: 1.5, label: '退到门外，顺手带上门' },
        // 换场：包房 → 檐下。毒发之前，先给一段「什么都不发生」的等待。
        { t: 'fade', from: 0, to: 1, dur: 0.45, label: '门合上了' },
        { t: 'actor', who: 'hanli', x: 2480, y: 22, dir: -1, label: '站到屋檐下' },
        { t: 'cam', dx: 2550, dy: -8, dur: 0.2, label: '镜头交到檐下' },
        { t: 'fade', from: 1, to: 0, dur: 0.5, label: '檐下的光' },
        { t: 'say', li: [33], label: '像一截影子似的站着' },
        { t: 'say', li: [34], label: '一盏茶的功夫' },
        // 毒发在屋里，人在屋外：镜头剪回包房去拍那四声笑
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '屋里' },
        { t: 'cam', dx: 1750, dy: -8, dur: 0.15, label: '镜头剪回包房' },
        { t: 'fade', from: 1, to: 0, dur: 0.4, label: '灯下' },
        { t: 'say', li: [35], label: '钱进先叫起来' },
        { t: 'act', who: 'qianjin', anim: 'writhe', dir: -1, dur: 1.0, label: '钱进笑得直不起腰' },
        { t: 'actor', who: 'qianjin', rot: 1.52, y: -30, label: '黑胖子先栽下去' },
        { t: 'say', li: [36], label: '诡异大笑两声，气息全无' },
        { t: 'act', who: 'shenzhongshan', anim: 'writhe', dir: -1, dur: 1.0, label: '沈重山惊怒交加' },
        { t: 'say', li: [37], label: '贱人，竟敢谋害本帮主' },
        { t: 'actor', who: 'shenzhongshan', rot: -1.50, y: -28, label: '第二个倒地' },
        { t: 'say', li: [38], label: '干笑两声，栽倒在地' },
        { t: 'act', who: 'shensan', anim: 'point', dir: -1, dur: 0.8, label: '沈三猛地站起来' },
        { t: 'say', li: [39], label: '那小厮，是他下的毒' },
        { t: 'say', li: [40], label: '那小厮，肯定有解药' },
        { t: 'walk', who: 'shensan', to: [1640, 26], speed: 120, dur: 1.2, label: '两人往门口冲' },
        // 两人一起冲：只让沈三跑、范沮还坐在原处倒下，就跟旁白「两人…向门口冲去」对不上
        { t: 'walk', who: 'fanju', to: [1666, 0], speed: 118, dur: 1.2, label: '范沮也扑向门口' },
        { t: 'act', who: 'fanju', anim: 'fall', dir: -1, dur: 0.8, label: '范沮刚到门边就滑倒' },
        { t: 'actor', who: 'fanju', rot: 1.44, y: -32, label: '倒在门边' },
        { t: 'actor', who: 'shensan', rot: 1.48, y: -34, label: '沈三也倒了' },
        { t: 'say', li: [41], label: '哈哈两声，慢慢滑倒' },
        // 笑魂散不分男女：ch122「连小金芝和其他三名陪酒的女子，也早已气绝身亡」。
        // 只让四个男人倒、女子还站着，后面那句旁白就成了瞎话。
        { t: 'actor', who: 'xiaojinzhi', rot: -1.50, y: -26, label: '小金芝伏在案边' },
        { t: 'actor', who: 'pei1', rot: 1.50, y: -28, label: '陪酒女子也倒了' },
        { t: 'actor', who: 'pei2', rot: -1.52, y: -26, label: '' },
        { t: 'actor', who: 'pei3', rot: 1.48, y: -28, label: '' },
        // 剪回檐下：韩立把「笑魂散」与「清灵散」这两笔在心里对完
        { t: 'fade', from: 0, to: 1, dur: 0.35, label: '屋外' },
        { t: 'cam', dx: 2550, dy: -8, dur: 0.15, label: '镜头剪回檐下' },
        { t: 'fade', from: 1, to: 0, dur: 0.45, label: '檐下' },
        { t: 'say', li: [42], label: '一滴入口也必死' },
        // 再进包房：推门、察看、确认无活口
        { t: 'fade', from: 0, to: 1, dur: 0.4, label: '推门' },
        { t: 'actor', who: 'hanli', x: 1546, y: 22, dir: 1, label: '韩立推门进来' },
        { t: 'cam', dx: 1750, dy: -8, dur: 0.15, label: '镜头跟着进屋' },
        { t: 'fade', from: 1, to: 0, dur: 0.45, label: '屋里已无一盏活人的灯' },
        { t: 'walk', who: 'hanli', to: [1616, 22], speed: 40, dur: 1.4, label: '绕过门口的两具尸首' },
        { t: 'say', li: [43], label: '连小金芝与三名陪酒女子也气绝' },
        { t: 'say', li: [44], label: '不过是江湖仇杀' },
        // 换场：次日清晨的四平帮正堂
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '一夜过去' },
        { t: 'actor', who: 'hanli', show: false, label: '' },
        { t: 'actor', who: 'sunergou', x: 3384, y: 8, dir: 1, show: true, label: '孙二狗坐上主位' },
        { t: 'actor', who: 'quhun', x: 3436, y: -18, dir: -1, show: true, label: '曲魂立在他背后' },
        { t: 'cam', dx: 3440, dy: -8, dur: 0.2, label: '镜头交到四平帮正堂' },
        { t: 'fade', from: 1, to: 0, dur: 0.55, label: '次日清晨' },
        { t: 'say', li: [45], label: '为那个位子火拼了一夜' },
        { t: 'say', li: [46], label: '落到一个毫不起眼的小头目身上' },
        { t: 'act', who: 'sunergou', anim: 'fist', dir: 1, dur: 1.0, label: '孙二狗拍胸脯' },
        { t: 'say', li: [47], label: '那位见了男女神仙的家伙' },
        { t: 'say', li: [48], label: '替他把人都处理干净了' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '收场' }
      ]
    },
    yelang: {
      canon: '第一卷·七玄门后期（第74~99章：野狼帮围山门、金光上人逞威、韩立反杀得升仙令；落日峰三位师叔、李长老、马荣、蓝衣执法、王门主传令亲信、张袖儿、返乡小妹均在此时出场）',
      title: '七玄门 · 野狼帮之围',
      zones: [
        { kind: 'house',     x: -260, y: -110, w: 96, h: 74,  block: true, name: '五里沟旧屋' },
        { kind: 'wall',      x: -122, y: -150, w: 18,  h: 130, block: true, name: '山门左墙' },
        { kind: 'wall',      x: -122, y: 30,   w: 18,  h: 130, block: true, name: '山门右墙' },
        { kind: 'gate',      x: -130, y: -56,  w: 40,  h: 106, name: '七玄门山门' },
        { kind: 'stele',     x: -104, y: -36,  w: 24,  h: 46,  block: true, name: '断碑' },
        { kind: 'stair',     x: 60,   y: -100, w: 100, h: 200, speed: 0.76, name: '山门石阶' },
        { kind: 'house',     x: 168,  y: -96,  w: 92,  h: 70,  block: true, name: '七玄门演武堂' },
        { kind: 'bamboo',    x: 250,  y: -70,  w: 64,  h: 140, speed: 0.82, name: '山后竹林' }
      ],
      actors: [
        { id: 'hanli',      x: 0,    y: 0,    dir: 1,  spr: 'hanli',           scale: 1.7, show: true },
        // 厉飞雨：谈判队全灭后唯一逃回山的报信人（ch77）；曲魂是他亲眼见过的那个巨汉（ch64）
        { id: 'lifeiyu',    x: -30,  y: 8,    dir: -1, spr: 'lifeiyu',         scale: 1.6, show: false,
          prop: { n: 'blade', hand: 1, s: 1 } },
        { id: 'quhun',      x: -8,   y: 22,   dir: -1, spr: 'quhun',           scale: 2.2, show: false },
        // 七玄门一侧：三位师叔 + 李长老 + 马荣 + 张袖儿 + 王门主传令亲信，山门后列阵（群众演员，不抢台词）
        { id: 'huishishu',  x: 64,   y: -22,  dir: -1, spr: 'huishishu',       scale: 1.5, show: false,
          prop: { n: 'sword', hand: 1, s: 0.9 } },
        { id: 'rushishu',   x: 96,   y: -8,   dir: -1, spr: 'rushishu',        scale: 1.5, show: false,
          prop: { n: 'sword', hand: 1, s: 0.9 } },
        { id: 'luosaihu',   x: 128,  y: 6,    dir: -1, spr: 'luosaihu',        scale: 1.6, show: false,
          prop: { n: 'sword', hand: 1, s: 1 } },
        { id: 'lizhanglao', x: 162,  y: -14,  dir: -1, spr: 'lizhanglao',      scale: 1.5, show: false },
        { id: 'wangqinxin', x: 196,  y: 4,    dir: -1, spr: 'wangqinxin',      scale: 1.6, show: false,
          prop: { n: 'token7', hand: 1, s: 1 } },
        { id: 'marong',     x: 230,  y: -8,   dir: -1, spr: 'marong',          scale: 1.5, show: false },
        { id: 'zhangxiuer', x: 264,  y: 8,    dir: -1, spr: 'zhangxiuer',      scale: 1.4, show: false },
        // 野狼帮一侧：蓝衣执法 + 贾天龙（复用既有）+ 金光上人
        { id: 'lanyizhifa', x: -96,  y: -14,  dir: 1,  spr: 'lanyizhifa',      scale: 1.5, show: false,
          prop: { n: 'blade', hand: 1, s: 0.95 } },
        { id: 'jialong',    x: -60,  y: -4,   dir: 1,  spr: 'jiatianlong',     scale: 1.7, show: false,
          prop: { n: 'blade', hand: 1, s: 1.1 } },
        { id: 'jinguang',   x: -34,  y: -26,  dir: 1,  spr: 'jinguangshangren',scale: 1.4, show: false,
          prop: { n: 'gold', hand: 1, s: 1 } },
        // 返乡：韩家小妹嫁衣（ch99），收场闪回一列；云翅鸟在 ch98 属韩立肩头，不与此列混写
        { id: 'xiaomei',    x: 232,  y: 14,   dir: -1, spr: 'hanxiaomei',      scale: 1.4, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'mist', speed: 0.90, label: '围山第三日 · 晨雾' },
        { t: 'say', li: [0], label: '山门被围三日' },
        { t: 'walk', who: 'hanli', to: [-70, 14], speed: 74, dur: 2.4, label: '韩立绕到山门侧' },
        { t: 'say', li: [1], label: '墨居仁死了半年' },
        // 厉飞雨：谈判队全灭，只有他一个逃回来报信（ch77）
        { t: 'actor', who: 'lifeiyu', show: true, x: -30, y: 8, dir: -1, label: '厉飞雨一身血污跑回来' },
        { t: 'walk', who: 'hanli', to: [-66, 15], speed: 40, dur: 0.7, label: '韩立回过身来' },
        { t: 'act', who: 'lifeiyu', anim: 'guard', dir: -1, dur: 0.9, label: '扶着断碑喘' },
        { t: 'say', li: [2], label: '谈判的人一个都没回来' },
        { t: 'say', li: [3], label: '只回来他一个' },
        // 野狼帮一列依次亮相（群众演员入场）
        { t: 'actor', who: 'lanyizhifa', show: true, label: '蓝衣执法列阵' },
        { t: 'actor', who: 'jialong', show: true, label: '贾天龙出阵' },
        { t: 'cam', dx: 40, dy: 0, dur: 0.9, label: '镜头扫向阵前' },
        { t: 'say', li: [4], label: '贾天龙阵前' },
        { t: 'say', li: [5], label: '贾天龙请金光上人出手' },
        { t: 'actor', who: 'jinguang', show: true, x: -34, y: -26, dir: 1, label: '金光上人脚不沾地' },
        { t: 'act', who: 'jinguang', anim: 'seal', dir: 1, dur: 0.9, label: '金光上人掐诀逞威' },
        { t: 'say', li: [6], label: '金光上人：一帮凡人' },
        { t: 'say', li: [7], label: '韩立认出灵气' },
        // 七玄门一列：三位师叔 / 李长老 / 王门主传令亲信 / 马荣 / 张袖儿守在石阶后
        { t: 'actor', who: 'huishishu', show: true, label: '灰衣剑客师叔守山' },
        { t: 'actor', who: 'rushishu', show: true, label: '儒衫师叔守山' },
        { t: 'actor', who: 'luosaihu', show: true, label: '络腮胡师叔守山' },
        { t: 'actor', who: 'lizhanglao', show: true, label: '李长老' },
        { t: 'actor', who: 'wangqinxin', show: true, label: '七玄门 · 王门主传令亲信现身' },
        { t: 'actor', who: 'marong', show: true, label: '马荣' },
        { t: 'actor', who: 'zhangxiuer', show: true, label: '张袖儿' },
        { t: 'cam', dx: 150, dy: 0, dur: 1.0, label: '镜头移向七玄门列阵' },
        // 曲魂随行：张铁的身子里住着的那个东西，厉飞雨是亲眼见过的（ch64 / ch77）
        { t: 'actor', who: 'quhun', show: true, x: -8, y: 22, dir: -1, label: '斗篷下的巨汉跟出来' },
        { t: 'say', li: [8], label: '曲魂随行' },
        { t: 'say', li: [9], label: '长春功第九层' },
        { t: 'walk', who: 'hanli', to: [-16, 2], speed: 80, dur: 2.2, label: '韩立走到石碑前' },
        { t: 'say', li: [10], label: '手心捏起火弹' },
        { t: 'prop', who: 'hanli', n: 'talisman', hand: 1, s: 1.1, label: '指间夹起火弹符' },
        { t: 'act', who: 'hanli', anim: 'throw', dir: -1, dur: 0.9, label: '火弹甩向阵前' },
        { t: 'actor', who: 'xiaomei', show: true, label: '返乡 · 小妹嫁衣' },
        { t: 'cam', dx: 235, dy: 0, dur: 0.9, label: '镜头掠返乡一列' },
        { t: 'fade', from: 0, to: 1, dur: 0.3, label: '收场' }
      ]
    },
    xuesestory: {
      canon: '第二卷·血色试炼（约第170~211章：七派禁地混战，向之礼攒弱者联盟、封岳黄雀、钟吾 ch193 换中心区资料；约第231~247章：出禁地后李化元收徒，于坤/宋蒙/武炫为绿波洞同门）',
      title: '血色禁地 · 中心区',
      zones: [
        { kind: 'house',     x: -250, y: -110, w: 92, h: 70,  block: true, name: '禁地口石屋' },
        { kind: 'wall',      x: -140, y: -120, w: 22, h: 150, block: true, name: '灰白迷雾石壁' },
        { kind: 'gate',      x: -150, y: -50,  w: 40, h: 100, name: '禁地入口' },
        { kind: 'herb',      x: -30,  y: 34,   w: 120, h: 38, speed: 0.64, name: '灵药凹地' },
        { kind: 'pillar',    x: 60,   y: -30,  w: 24, h: 24,  block: true, name: '断裂石柱' },
        { kind: 'stair',     x: 110,  y: -96,  w: 96, h: 190, speed: 0.74, name: '中心区石阶' },
        { kind: 'stoneDoor', x: 208,  y: -40,  w: 58, h: 50,  block: true, name: '中心区禁制门' },
        { kind: 'stream',    x: 260,  y: -20,  w: 54, h: 130, speed: 1.22, name: '山涧急流' }
      ],
      actors: [
        { id: 'hanli',      x: 0,   y: 0,   dir: 1,  spr: 'hanli',          scale: 1.7, show: true },
        // 禁地同场试炼者：向之礼 / 封岳 / 钟吾
        { id: 'xiangzhili', x: -92, y: -12, dir: 1,  spr: 'xiangzhili',    scale: 1.5, show: false,
          prop: { n: 'jade', hand: 1, s: 1 } },
        { id: 'fengyue',    x: 96,  y: -8,  dir: -1, spr: 'fengyue',        scale: 1.7, show: false,
          prop: { n: 'sword', hand: 1, s: 1 } },
        { id: 'zhongwu',    x: 168, y: 12,  dir: -1, spr: 'zhongwu',        scale: 1.6, show: false,
          prop: { n: 'map', hand: 1, s: 1 } },
        // 绿波洞同门（收场才露面）：于坤 / 宋蒙 / 武炫
        { id: 'yukun',      x: 262, y: -10, dir: -1, spr: 'yukun',          scale: 1.5, show: false },
        { id: 'songmeng',   x: 284, y: 8,   dir: -1, spr: 'songmeng',       scale: 1.6, show: false },
        { id: 'wuxuan',     x: 306, y: -6,  dir: -1, spr: 'wuxuan',         scale: 1.5, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'mist', speed: 0.88, label: '禁地 · 灰白迷雾' },
        { t: 'say', li: [0], label: '七派弟子各占一方' },
        { t: 'walk', who: 'hanli', to: [-44, 26], speed: 72, dur: 2.2, label: '韩立蹲下探路' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 0.9, label: '捻起一撮灰土' },
        { t: 'say', li: [1], label: '看清地面' },
        { t: 'actor', who: 'xiangzhili', show: true, label: '向之礼凑上来' },
        { t: 'walk', who: 'xiangzhili', to: [-20, 14], speed: 66, dur: 1.4, label: '老滑头靠近' },
        { t: 'say', li: [2], label: '弱者联盟' },
        { t: 'act', who: 'xiangzhili', anim: 'bow', dir: 1, dur: 0.7, label: '笑得圆滑' },
        { t: 'say', li: [3], label: '眼睛瞟储物袋' },
        { t: 'actor', who: 'xiangzhili', show: false, label: '向之礼走开' },
        { t: 'cam', dx: 40, dy: 0, dur: 1.0, label: '镜头移向西边' },
        { t: 'actor', who: 'fengyue', show: true, label: '封岳挡路' },
        { t: 'walk', who: 'fengyue', to: [12, 20], speed: 70, dur: 1.6, label: '封岳逼到近前' },
        { t: 'say', li: [4], label: '疤脸蓝袍中年人' },
        { t: 'act', who: 'fengyue', anim: 'taunt', dir: -1, dur: 0.8, label: '鹰勾鼻狞笑' },
        { t: 'act', who: 'fengyue', anim: 'guard', dir: -1, dur: 1.0, label: '横剑拦住去路' },
        { t: 'say', li: [5], label: '把东西留下' },
        { t: 'say', li: [6], label: '十三层狂人，先稳住' },
        { t: 'actor', who: 'fengyue', show: false, label: '封岳退场' },
        { t: 'cam', dx: 150, dy: 0, dur: 1.0, label: '镜头转向麻子丑汉' },
        { t: 'actor', who: 'zhongwu', show: true, label: '钟吾凑过来' },
        { t: 'walk', who: 'zhongwu', to: [146, 8], speed: 68, dur: 1.4, label: '大小眼滴溜溜' },
        { t: 'say', li: [7], label: '满脸麻子的丑汉' },
        { t: 'say', li: [8], label: '换图' },
        { t: 'say', li: [9], label: '各留一手' },
        { t: 'weather', kind: 'clear', speed: 1, label: '迷雾散去' },
        // 收场：镜头掠到禁地口，李化元收徒，三位同门依次露面
        { t: 'cam', dx: 285, dy: 0, dur: 1.1, label: '镜头回禁地口' },
        { t: 'actor', who: 'yukun', show: true, label: '于坤引路' },
        { t: 'act', who: 'yukun', anim: 'beckon', dir: -1, dur: 0.9, label: '于坤招手引路' },
        { t: 'actor', who: 'songmeng', show: true, label: '宋蒙冷眼' },
        { t: 'act', who: 'songmeng', anim: 'guard', dir: -1, dur: 1.0, label: '宋蒙抱剑不语' },
        { t: 'actor', who: 'wuxuan', show: true, label: '武炫别过脸' },
        { t: 'act', who: 'wuxuan', anim: 'refuse', dir: -1, dur: 0.9, label: '武炫摆手别过脸' },
        { t: 'say', li: [10], label: '记名弟子韩立' },
        { t: 'say', li: [11], label: '黄枫谷的门开了' },
        { t: 'fade', from: 0, to: 1, dur: 0.3, label: '收场' }
      ]
    },
    // 主线第十图：黄枫谷·地火之屋（筑基）。
    // 这是整条主线第一次「进门之前」也要交代的段落 —— 玩家在血色禁地打完，手里只有
    // 三味主药和一枚奖赏下来的筑基丹；原著还要过三年（ch213）才凑得齐一炉料，
    // 再凭李化元的名号去岳麓殿借地火（ch213 末）。所以分两场：
    //   一·岳麓殿圆厅（丑汉领路、讲十九号石屋的规矩）
    //   二·十九号石屋（八龙首地火口、银丝鼎、废丹再炼、地火暴动）
    // 两场都在室内，opaque 用近黑的坞石底色而不是宣纸 —— 地火之屋的战场底图是岩石地表，
    // 一透上来就成了「站在野外炼丹」。
    zhuji: {
      canon: '第三卷·筑基（第213章《准备》：禁地回来后一觉睡到次日中午、三味主药催熟、'
        + '「最起码也要花费数年的光景」才备齐一炉料、王师叔「真的只带来了一枚筑基丹」、'
        + '李师祖取走灵药的说辞「改成了是做弟子的应尽孝敬」、岳麓殿前抬李化元名号并出示'
        + '《青元剑诀》亲笔署名；第214章《地火之屋》：坞石通道、直径四五十丈的圆形大厅、'
        + '「一共在此开辟了三十六间炼器炼丹的地火间」、十九号屋、「屋门一经关闭后，就和外界'
        + '断绝一切联系了」、「八个火红色迷你型龙首……正好对准圆敦中心的上空，做喷吐姿势」、'
        + '银丝鼎打漂浮术悬在圆敦上方、地火为紫色火苗；第215章《炼丹与筑基》：前二十几次'
        + '凝丹不成、废丹倒进玉盒收着、半年炼出二十几颗、就地服丹筑基）。'
        + '本段未补写原著之外的情节；「丑汉」是原文对该管事的称呼，非外号',
      title: '岳麓殿 · 地火之屋',
      opaque: '#1c1a18',
      tone: 'indoor',
      zones: [
        // 场一（cam dx=0）：可见世界 x 只有 -240~240，屏幕位 ≈ 世界 x + 240。
        // 层次（实拍第一版踩过）：地面铺满整屏时，画面上半也全是砖缝，整间石厅读成一张砖纸，
        // 人和门都浮在砖上。这里把地面压到下半屏（y=-120 起），上半交给坞石墙，
        // 石屋门立在墙上 —— 墙 / 地 / 门三层分开，才看得出「站在一间砌石的屋子里」。
        { kind: 'wall',      x: -560, y: -420, w: 1100, h: 300,  name: '坞石壁' },
        { kind: 'rockfloor', x: -560, y: -120, w: 1100, h: 900,  speed: 0.98, name: '坞石通道' },
        { kind: 'stoneDoor', x: -176, y: -268, w: 96,   h: 148,  lit: true, name: '十六号石屋' },
        { kind: 'stoneDoor', x: -26,  y: -268, w: 96,   h: 148,  lit: true, name: '十七号石屋' },
        { kind: 'stoneDoor', x: 124,  y: -268, w: 96,   h: 148,  lit: true, name: '十八号石屋' },
        // 大厅中央那座地火口（ch214「这个大厅下面就地火最旺盛的聚集地」）。
        // 原先这里只铺了一片空砖，两个人站在空地上像在野外；补上台子，
        // 「一圈石门 + 中央地火」这个圆厅格局才立得住。灵石灯试过一版，
        // 灯杆只有一像素、在深色坞石上读成两点白光飘着，撤了。
        { kind: 'firemouth', x: -100, y: 116,  w: 200,  h: 112,  name: '圆厅中央地火口' },
        // 场二（cam dx=1300）：可见 x 1060~1540。圆敦在人物身后偏右，门在最右的墙上。
        { kind: 'wall',      x: 980,  y: -420, w: 900,  h: 300,  block: true, name: '石屋后壁' },
        { kind: 'rockfloor', x: 980,  y: -120, w: 900,  h: 900,  speed: 0.94, name: '十九号石屋' },
        { kind: 'firemouth', x: 1200, y: -100, w: 112,  h: 74,   name: '八龙首地火口' },
        { kind: 'stoneDoor', x: 1440, y: -268, w: 96,   h: 148,  lit: true, name: '十九号屋门（已封）' }
      ],
      actors: [
        { id: 'hanli', x: -150, y: 20, dir: 1,  spr: 'hanli', scale: 1.70, show: true },
        { id: 'chou',  x: -30,  y: 26, dir: -1, spr: 'zayi',  scale: 1.56, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '坞石通道里没风' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '亮灯' },
        { t: 'actor', who: 'chou', show: true, label: '丑汉领着路' },
        { t: 'say', li: [0], label: '三年。三味主药才长成' },
        { t: 'say', li: [1], label: '王师叔只送来一枚筑基丹' },
        { t: 'say', li: [2], label: '圆厅三十六间地火间' },
        { t: 'act', who: 'chou', anim: 'point', dir: -1, dur: 1.0, label: '丑汉指路' },
        { t: 'say', li: [3], label: '十九号屋子，门一关就断' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 0.9, label: '韩立拱手' },
        { t: 'say', li: [4], label: '正好，最怕有人敲门' },
        { t: 'walk', who: 'chou', to: [430, -6], speed: 120, dur: 1.6, label: '丑汉退出通道' },
        { t: 'actor', who: 'chou', show: false, label: '门在身后合上' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '进十九号石屋' },
        // ── 场二 ──
        { t: 'actor', who: 'hanli', x: 1180, y: 30, dir: 1, scale: 2.05, label: '韩立立在圆敦前' },
        { t: 'cam', dx: 1300, dy: -50, dur: 0.2, label: '镜头交到石屋' },
        { t: 'prop', x: 1256, y: -108, n: 'cauldron', s: 2.0, label: '银丝鼎悬在圆敦上方' },
        { t: 'prop', x: 1160, y: 48, n: 'box', s: 1.2, label: '装废丹的玉盒搁在脚边' },
        { t: 'prop', x: 1134, y: 52, n: 'pouch', s: 1.1, label: '储物袋放在地上' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '石屋里只有地火的紫光' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.3, label: '掐诀，八道红光打在龙首上' },
        { t: 'say', li: [5], label: '八个龙首喷出紫色火苗' },
        { t: 'say', li: [6], label: '三味主药，一炉丹' },
        { t: 'act', who: 'hanli', anim: 'refine', dir: 1, dur: 1.8, label: '掌压炉口，控火' },
        { t: 'say', li: [7], label: '废丹倒进玉盒，再炼' },
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '三日过去' },
        { t: 'cam', dx: 1306, dy: -4, dur: 0.5, label: '火色比先前亮了一档' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '第四日' },
        { t: 'say', li: [8], label: '地火忽然往上翻' },
        { t: 'act', who: 'hanli', anim: 'block', dir: 1, dur: 1.0, label: '韩立抬臂挡热浪' },
        { t: 'say', li: [9], label: '火脉乱了' },
        { t: 'prop', x: 1256, y: -128, n: 'ember', s: 2.6, label: '地火凝成一头火灵' },
        { t: 'say', li: [10], label: '火灵撞在丹炉上' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 1.0, label: '横剑挡在炉前' },
        { t: 'say', li: [11], label: '丹在炉里，炉在我身后' },
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '收场，接战' }
      ]
    },
    // 主线第十一图：燕家堡（燕翎堡）。
    // 原著这一趟是两层：进堡前「越国第一家族待客」，进堡后堡角竞武场已经在流血。
    // 三场一条长带：接引峰（古松下候接、验帖）→ 堡门前（令牌破禁、五色毫光散尽现堡）
    // → 竞武场（白色光罩里燕家弟子连败四场）。红绸挂在城门上是全图的主色 ——
    // 「喜庆底下是圈套」，这条红比任何旁白都省事。
    yanjia: {
      canon: '第三卷·燕家堡（第245章《远行与意外》：李化元与红拂商定，派韩立陪董萱儿'
        + '代表二人赴燕家夺宝大会、头名彩头为符宝「乾坤塔」、临行叮嘱「最近的修仙界'
        + '似乎不太平静了，经常有修仙者陆续失踪……连筑基期的修士，都有人出了意外」；'
        + '第246章《董萱儿》：燕家根基在越国十三州中最不起眼的蔺州、青良城外的燕梁山、'
        + '家族重地燕翎堡、董萱儿倚在古松下伸懒腰、在接引山峰候了大半日；'
        + '第247章《燕氏兄妹》：燕雨与燕铃骑双首骛来接、验过请帖、燕雨双手握令牌狂注灵力'
        + '射出黄濛濛华光、「五色光芒一散尽……一座雄伟之极的古堡，出现在了原本空旷的'
        + '山梁之间」、「高达三四十丈的巨大城墙」、堡角比武场上的巨型白色光罩、'
        + '对峙的燕家褐衣大汉与「卷曲胡子，灰眼黄发，皮肤黝黑」的青绿长袍怪人、'
        + '绿袍人打伤接待客人的小十五小十六、一比十场全由筑基期弟子比试；'
        + '第249章《比试》：燕家长老「鬼灵门的玄法果然精妙绝伦，我们燕家竟然在五场中'
        + '败了四场」、银鬼脸少门主「久闻燕家血修士的大名」；第253章《鬼灵门》：'
        + '无游子「鬼灵门，天罗国魔道六宗之一，擅长驱鬼役妖之术，也精通毒术和一些'
        + '暗术……比我们越国实力最大的掩月宗还强盛三分」。本段未补写原著之外的情节',
      title: '燕翎堡 · 竞武场',
      // 接引峰那一场是天光下的山脊，上半屏得有一层天色。不铺 opaque 时，
      // 战斗地图的房子、枯树和淡蓝战斗圈会整片透到地平线以上（实拍第一版就是这样）。
      // 灰调宣纸色，不是亮白 —— 亮白会把三场戏一起提亮成「晴空白日」，原著那几天是雾天。
      opaque: '#d3cfbe',
      // 三场共用一条长带。屏幕位：场一 ≈ 世界 x + 278，场二 = 世界 x − 660，
      // 场三 = 世界 x − 1532（cam 依次 0 / 900 / 1810，都是实拍量的）。
      zones: [
        // ── 场一：接引峰 ──
        { kind: 'ground', x: -520, y: -40, w: 1040, h: 900, speed: 0.98, name: '接引峰土坡' },
        // 候客的那一株古松（ch246「整个人正依靠在一颗古松之下伸了伸懒腰」）：
        // 只画一株，董萱儿就站在树右侧。
        { kind: 'pine',   x: -220, y: -240, w: 110, h: 280, one: true, name: '峰上古松' },
        { kind: 'stoneblock', x: 150,  y: 140, w: 64, h: 36, block: true, name: '坡上块石' },
        { kind: 'stoneblock', x: -60,  y: 168, w: 50, h: 28, block: true, name: '碎石' },
        // 地平线那道硬缝：一条薄雾压上去，天与地才接得住（松树也一并从雾里长出来）
        { kind: 'mist',   x: -520, y: -96, w: 1040, h: 76, name: '山脊薄雾' },
        // ── 场二：燕翎堡门前 ──
        { kind: 'rampart', x: 380, y: -370, w: 1100, h: 300, gate: true, gw: 112, name: '燕翎堡城墙' },
        { kind: 'paved',   x: 620, y: -100, w: 990,  h: 900, speed: 0.98, name: '堡门青石路' },
        { kind: 'banner',  x: 686, y: -186, w: 76,   h: 178, red: true, name: '堡门招旗' },
        { kind: 'banner',  x: 1052, y: -186, w: 76,  h: 178, red: true, name: '堡门招旗' },
        // ── 场三：竞武场 ──
        { kind: 'rampart', x: 1400, y: -370, w: 900, h: 300, name: '城墙内角' },
        { kind: 'paved',   x: 1400, y: -100, w: 1000, h: 900, speed: 0.97, name: '竞武场平台' },
        { kind: 'wardome', x: 1672, y: -190, w: 220, h: 240, name: '白色光罩' },
        { kind: 'banner',  x: 1556, y: -206, w: 60,  h: 188, name: '抽签招旗' }
      ],
      actors: [
        { id: 'hanli',   x: 60,   y: 58, dir: 1,  spr: 'hanli',       scale: 2.30, show: true },
        // 董萱儿倚在古松下伸懒腰（ch246），一开始就站在树右侧
        { id: 'dong',    x: -70,  y: 78, dir: -1, spr: 'dongxuaner',  scale: 2.20, show: true },
        { id: 'yanyu',   x: 160,  y: 44, dir: -1, spr: 'yanyu',       scale: 2.26, show: false },
        { id: 'yanling', x: 190,  y: 92, dir: -1, spr: 'yanling',     scale: 2.00, show: false },
        // 城门两侧的守门弟子（ch247「这里原有燕家弟子在等候贵客的」）
        { id: 'wei1',    x: 872,  y: 26, dir: 1,  spr: 'guard',       scale: 1.90, show: true },
        { id: 'wei2',    x: 988,  y: 36, dir: -1, spr: 'guard',       scale: 1.90, show: true },
        // 罩里斗法的两方：燕家演武堂的堂兄 / 鬼灵门的绿袍人
        { id: 'tang',    x: 1722, y: 24, dir: 1,  spr: 'zhaozhanglao', scale: 2.20, show: false },
        { id: 'gui',     x: 1842, y: 16, dir: -1, spr: 'guixiu',       scale: 2.30, show: false },
        { id: 'zhang',   x: 1900, y: 58, dir: -1, spr: 'lizhanglao',   scale: 2.10, show: false },
        { id: 'shao',    x: 1946, y: 34, dir: -1, spr: 'wangchan',     scale: 2.20, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'mist', speed: 0.90, label: '燕梁山 · 接引峰' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '亮天' },
        { t: 'say', li: [0], label: '李化元把这差事派了下来' },
        { t: 'say', li: [1], label: '头名彩头是乾坤塔' },
        { t: 'say', li: [2], label: '蔺州燕梁山，藏着燕翎堡' },
        { t: 'act', who: 'dong', anim: 'lift', dir: -1, dur: 1.2, label: '董萱儿倚松伸个懒腰' },
        { t: 'say', li: [3], label: '燕家大门口能有什么危险' },
        { t: 'say', li: [4], label: '近来有修士陆续失踪' },
        // 候了大半日，燕家接引的人才到
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '候了大半日' },
        { t: 'actor', who: 'yanyu', show: true, label: '燕雨落地' },
        { t: 'actor', who: 'yanling', show: true, label: '燕铃跟着落下来' },
        { t: 'act', who: 'yanyu', anim: 'bow', dir: -1, dur: 0.8, label: '燕雨赔礼' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '双首骛落在峰上' },
        { t: 'say', li: [5], label: '双首骛落下，验过请帖' },
        { t: 'walk', who: 'yanyu', to: [108, 6], speed: 70, dur: 1.0, label: '燕雨上前两步' },
        { t: 'act', who: 'yanyu', anim: 'seal', dir: -1, dur: 1.4, label: '双手握令牌狂注灵力' },
        { t: 'say', li: [6], label: '两位稍候' },
        // ── 场二：黄光扫过虚空，古堡现形 ──
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '黄光扫过虚空' },
        { t: 'actor', who: 'yanyu', x: 830, y: 8, dir: -1, label: '燕雨落在堡门前引路' },
        { t: 'actor', who: 'yanling', x: 892, y: 44, dir: -1, label: '燕铃跟在后头' },
        { t: 'actor', who: 'hanli', x: 950, y: 26, dir: 1, label: '韩立立在青石路上' },
        { t: 'actor', who: 'dong', x: 1012, y: 64, dir: -1, label: '董萱儿落在右侧' },
        { t: 'cam', dx: 900, dy: 0, dur: 0.2, label: '镜头交到堡门' },
        { t: 'weather', kind: 'clear', speed: 1, label: '雾散' },
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '五色毫光散尽，古堡现形' },
        { t: 'say', li: [7], label: '令牌上的黄光扫过虚空' },
        { t: 'say', li: [8], label: '三四十丈高的城墙' },
        { t: 'say', li: [9], label: '董萱儿先看见了' },
        // ── 场三：竞武场 ──
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '转去堡角' },
        { t: 'actor', who: 'dong', x: 1592, y: 112, dir: 1, scale: 2.20, label: '董萱儿挤在左侧' },
        { t: 'actor', who: 'hanli', x: 1642, y: 92, dir: 1, scale: 2.30, label: '韩立站到场边' },
        { t: 'actor', who: 'yanyu', x: 1692, y: 72, dir: 1, label: '燕雨陪着' },
        { t: 'actor', who: 'yanling', x: 1734, y: 84, dir: 1, label: '燕铃挤到前头' },
        { t: 'actor', who: 'tang', show: true, label: '罩里燕家堂兄已在对峙' },
        { t: 'actor', who: 'gui', show: true, label: '绿袍人立在对面' },
        { t: 'actor', who: 'zhang', show: true, label: '燕家长老立在场边' },
        { t: 'cam', dx: 1810, dy: -20, dur: 0.2, label: '镜头交到竞武场' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '光罩里的斗法' },
        { t: 'say', li: [10], label: '白罩罩着两道人影' },
        { t: 'act', who: 'gui', anim: 'flame', dir: -1, dur: 1.4, label: '绿袍人放出黑气' },
        { t: 'act', who: 'tang', anim: 'block', dir: 1, dur: 1.0, label: '燕家堂兄举臂格挡' },
        { t: 'say', li: [11], label: '燕铃气得攥拳头' },
        { t: 'say', li: [12], label: '这些不是燕家的客人' },
        { t: 'act', who: 'tang', anim: 'fall', dir: 1, dur: 0.9, label: '堂兄被击穿护风' },
        { t: 'actor', who: 'tang', rot: -1.15, label: '堂兄跌在罩里' },
        { t: 'say', li: [13], label: '五场败了四场' },
        { t: 'say', li: [14], label: '鬼灵门，天罗国魔道六宗' },
        { t: 'actor', who: 'shao', show: true, label: '银鬼脸的少门主开口' },
        { t: 'act', who: 'shao', anim: 'beckon', dir: -1, dur: 0.9, label: '少门主一转身' },
        { t: 'say', li: [15], label: '剩下五场，等生死堂弟子到了再比' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.2, label: '韩立盯着那群绿袍' },
        { t: 'say', li: [16], label: '这堡里的人，还当这是场热闹' },
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '收场，接战' }
      ]
    },

    // 金鼓原（第十二图，燕家堡之后）：营地 → 原心 → 阵裂，一条长带三场。
    // 这一图进图即 Boss（七派阵势已经裂了），所以演的是「我怎么被留在这里」，
    // 不是「怎么打这一仗」——最后一拍把人推向灵石矿，接 guchuan 那座古传送阵。
    jingu: {
      canon: '第三卷·金鼓原。第265章《战况》：韩立在灵石矿底听出「七派中的灵兽山，'
        + '竟然原本是魔道御灵宗的一个分支。是数千年前魔道中人提前就埋在越国的一个潜伏暗桩」，'
        + '「如今韩立已渐渐了解到了」；第271章《大挪移令和古传送阵》：矿底洞中发现一角破损的'
        + '上古传送阵、蓝色大挪移令、两枚蜘蛛妖兽卵，把传送阵的样式花纹「复制了下来」；'
        + '第272章《一年》：「七派与六宗的主战场，越国与车骑国交界的金鼓原某一片乱石中」、'
        + '「一年前，他奉命和其他人押送一批灵石来到此地，然后就被留在了此地，成为了七派的'
        + '一名高级炮灰」、「一月一大打，每日都小打」、「凌晨到傍晚时间留给筑基期修士互相'
        + '厮杀。到了晚上，则双方结丹高手才会出动」、「双方的筑基期修士都损伤了数百人，'
        + '而结丹期修士却一个都没有少」、「至于炼气期修士，因为法力低微，只能作为预备力量，'
        + '反而保存的十分完整」、「一间间大小不一的木屋、石屋在禁制大阵中若隐若现，排列的'
        + '乱七八糟…当然，这是要按门派来划分区域的」、金黄木屋交易所「浑身涂成了金黄色…'
        + '竟如同纯金制成一般」与「胖乎乎的筑基中期修士」陈姓摊主；第346章《令狐老祖》：'
        + '「前方的残余修士，顶多为我们争取两三天的时间」。另取第3xx章御灵宗修士口述：'
        + '「七派和其他两国修士联军，正布下大阵和魔道六宗对决时…将在灵兽山的倒戈一击下，'
        + '能轻易的撕裂七派的阵势」。两处演绎：①阵中「让开一道口子」只写现场所见的现象，'
        + '不点名倒戈（原著那句是事后由御灵宗修士讲给韩立听的）；②传令符上「替大队争三日」'
        + '是把第346章「争取两三天」落成令文措辞。',
      title: '金鼓原 · 七派营垒',
      // 扬尘天色：荒原不是晴空白日，亮白会把三场一起提亮成「野外郊游」。
      opaque: '#cbc3ae',
      // 落日（ch272 金黄大屋「在落日的照射下…如同纯金制成」）：dusk 只压边，
      // 中心留一点暖，人还看得清。
      tone: 'dusk',
      // 三场共用一条长带。cam 依次 0 / 900 / 1800，屏幕位按实拍校准 ——
      // 场一人物落在世界 x −280~200，场二 700~1050，场三 1560~2000。
      // 屋群与乱石一律三层错落（远处小、近处大），底线不对齐：
      // 齐着一条线排开，一排房子就成了一堵墙、一排石墩就成了马路牙子（实拍前两版）。
      zones: [
        // ── 场一：七派营垒（ch272 营地）──
        { kind: 'ground', x: -560, y: -40, w: 1180, h: 900, speed: 0.98, name: '金鼓原荒土' },
        // 「在禁制大阵中若隐若现」：薄雾必须画在屋群之前（数组顺序=绘制顺序）。
        // 画在后面就是一条白带横切房屋腰线 —— 一排房子从中间被切开（实拍第一版）。
        { kind: 'mist', x: -560, y: -112, w: 1180, h: 96, tint: '236,230,214', a: 0.24, name: '禁制大阵的薄雾' },
        // 屋群：远处两间小的、中景三间、前沿一间大的（木屋石屋混着，谁先来谁占）
        { kind: 'house', x: -96,  y: -170, w: 62,  h: 46,  fill: '#7e6a52', roof: '#5c4c3a', name: '木屋·远处' },
        { kind: 'house', x: 74,   y: -162, w: 56,  h: 40,  fill: '#8a8478', roof: '#5e5a52', name: '石屋·远处' },
        { kind: 'house', x: -330, y: -142, w: 80,  h: 62,  fill: '#8a8478', roof: '#5e5a52', name: '石屋·营角' },
        // 金黄大屋：营内交易所（「五六十丈之广，浑身涂成了金黄色…如同纯金制成一般」）
        { kind: 'house', x: -60,  y: -156, w: 160, h: 116, fill: '#c9a24a', roof: '#e2bf63', name: '金黄大屋·交易所' },
        { kind: 'house', x: 150,  y: -112, w: 92,  h: 72,  fill: '#8e7554', roof: '#6a5540', name: '木屋' },
        { kind: 'house', x: -120, y: -46,  w: 104, h: 84,  fill: '#8e7554', roof: '#6a5540', name: '木屋·前沿' },
        { kind: 'house', x: -440, y: -180, w: 120, h: 100, fill: '#7e6a52', roof: '#5c4c3a', name: '木屋·营尾' },
        // 营旗只留一面：七派的旗在这一场本就剩得不多，六宗的旗在后一场才是成排压上来
        { kind: 'banner', x: -252, y: -186, w: 54, h: 164, red: true, name: '七派联军营旗' },
        { kind: 'stoneblock', x: 52,   y: 236, w: 150, h: 82, name: '近景碎石堆' },
        { kind: 'stoneblock', x: -330, y: 300, w: 170, h: 92, name: '近景碎石堆' },

        // ── 场二：原心乱石（ch272「某一片乱石中」）──
        { kind: 'ground', x: 620, y: -40, w: 820, h: 900, speed: 0.99, name: '原心荒土' },
        { kind: 'stoneblock', x: 646,  y: -78,  w: 58,  h: 34, block: true, name: '远处乱石' },
        { kind: 'stoneblock', x: 752,  y: -92,  w: 72,  h: 42, block: true, name: '远处乱石' },
        { kind: 'stoneblock', x: 968,  y: -72,  w: 54,  h: 32, block: true, name: '远处乱石' },
        { kind: 'stoneblock', x: 700,  y: 40,   w: 92,  h: 54, block: true, name: '乱石' },
        { kind: 'stoneblock', x: 880,  y: 8,    w: 74,  h: 44, block: true, name: '乱石' },
        { kind: 'stoneblock', x: 1052, y: 62,   w: 100, h: 58, block: true, name: '乱石' },
        { kind: 'stoneblock', x: 632,  y: 232,  w: 130, h: 74, name: '近景石堆' },
        { kind: 'stoneblock', x: 1092, y: 264,  w: 140, h: 80, name: '近景石堆' },

        // ── 场三：阵裂（灵兽山让开口子的那一段）──
        { kind: 'ground', x: 1400, y: -40, w: 1000, h: 900, speed: 0.97, name: '阵裂处荒土' },
        // 黑气先铺在背景层（写在旗与人的前面）：压在魔修后头，
        // 铺到人身上就把人糊成一团灰 —— 这是「身后一片黑气」，不是「人被雾盖住」。
        { kind: 'mist', x: 1690, y: 70,  w: 620, h: 170, tint: '54,44,50', a: 0.52, name: '魔道黑气·贴地' },
        { kind: 'mist', x: 1770, y: -30, w: 430, h: 130, tint: '62,52,60', a: 0.34, name: '魔道黑气·上浮' },
        { kind: 'banner', x: 1588, y: -176, w: 50,  h: 140, red: true, name: '七派阵旗' },
        { kind: 'banner', x: 1618, y: -168, w: 46,  h: 132, name: '七派阵旗' },
        { kind: 'banner', x: 1650, y: -96,  w: 56,  h: 196, red: true, name: '七派阵旗·近' },
        // 折断的那一面正落在「让开的那道口子」上：阵破不是一句台词，是中间的旗先倒了
        { kind: 'banner', x: 1742, y: -118, w: 52,  h: 170, broken: true, name: '折断的阵旗' },
        { kind: 'banner', x: 1866, y: -190, w: 56,  h: 150, dark: true, name: '六宗黑旗' },
        { kind: 'banner', x: 1922, y: -182, w: 50,  h: 142, dark: true, name: '六宗黑旗' },
        { kind: 'banner', x: 1976, y: -110, w: 60,  h: 200, dark: true, name: '六宗黑旗·近' },
        { kind: 'stoneblock', x: 1430, y: 250, w: 150, h: 84, name: '近景石堆' }
      ],
      actors: [
        // 场一：营垒（ch273 宋蒙「双臂抱肩的站在屋外…仿佛放哨站岗一样」）
        { id: 'hanli', x: -100, y: 158, dir: 1,  spr: 'hanli',      scale: 2.30, show: true },
        { id: 'song',  x: -206, y: 132, dir: 1,  spr: 'songmeng',   scale: 2.26, show: true },
        { id: 'pang',  x: 16,   y: 66,  dir: -1, spr: 'chenpangzi', scale: 2.26, show: true },
        { id: 'xiu1',  x: -262, y: 54,  dir: 1,  spr: 'daoshi',     scale: 1.94, show: true },
        { id: 'xiu2',  x: 116,  y: 104, dir: -1, spr: 'shusheng',   scale: 1.92, show: true },
        // 场二：原心那一场互猎（ch272 韩立围杀一名鬼灵门筑基弟子）。
        // 鬼灵门弟子用鬼修皮（面无血色、深袍、空眼窝）—— 白发白须那位读成老者，不像魔修。
        { id: 'mo1',   x: 830,  y: 26,  dir: 1,  spr: 'guixiu',    scale: 1.80, show: false },
        { id: 'pa1',   x: 1010, y: 44,  dir: -1, spr: 'guard',      scale: 1.78, show: false },
        // 场三：往后撤的七派弟子 / 压上来的魔道（压阵的是暗术一路，所以有一个黑衣）
        { id: 'pa2',   x: 1640, y: 116, dir: -1, spr: 'guard',      scale: 2.02, show: false },
        // 从缺口里第一个踏进来的那个 —— 站得最近、最大，阵破才有分量
        { id: 'mo4',   x: 1798, y: 244, dir: -1, spr: 'guixiu',     scale: 2.34, show: false },
        { id: 'mo2',   x: 1914, y: 32,  dir: -1, spr: 'guixiu',     scale: 2.26, show: false },
        { id: 'mo3',   x: 1988, y: 86,  dir: -1, spr: 'assassin',   scale: 2.10, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'mist', speed: 0.72, label: '金鼓原 · 扬尘' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '亮天' },
        { t: 'say', li: [0], label: '越国与车骑国交界，金鼓原' },
        { t: 'say', li: [1], label: '押一批灵石来，人就被留下了' },
        { t: 'say', li: [2], label: '七派的一名高级炮灰' },
        { t: 'act', who: 'pang', anim: 'beckon', dir: -1, dur: 1.0, label: '陈胖子在金黄大屋前招手' },
        { t: 'say', li: [3], label: '营地木屋石屋按门派分片' },
        { t: 'act', who: 'song', anim: 'fist', dir: 1, dur: 0.9, label: '宋蒙抱肩站着' },
        { t: 'say', li: [4], label: '一月一大打，每日都小打' },
        // ── 场二：原心乱石 ──
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '转去原心' },
        { t: 'actor', who: 'hanli', x: 716, y: 196, dir: 1, label: '韩立伏在乱石后' },
        { t: 'actor', who: 'mo1', show: true, label: '一名鬼灵门弟子' },
        { t: 'actor', who: 'pa1', show: true, label: '被围住的七派修士' },
        { t: 'cam', dx: 900, dy: 0, dur: 0.2, label: '镜头交到原心' },
        { t: 'weather', kind: 'clear', speed: 1, label: '雾收' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '乱石原心' },
        { t: 'say', li: [5], label: '天亮到天黑，原心归筑基修士' },
        { t: 'act', who: 'mo1', anim: 'slash', dir: 1, dur: 0.8, label: '魔道修士一刀劈下' },
        { t: 'act', who: 'pa1', anim: 'block', dir: -1, dur: 0.8, label: '七派修士横剑去挡' },
        { t: 'say', li: [6], label: '入夜才轮到结丹修士' },
        { t: 'act', who: 'pa1', anim: 'fall', dir: -1, dur: 0.9, label: '横剑的修士倒下' },
        { t: 'actor', who: 'pa1', rot: -1.2, label: '倒在乱石之间' },
        { t: 'say', li: [7], label: '一年下来，结丹修士一个都没少' },
        // ── 场三：阵裂 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '转去阵前' },
        { t: 'actor', who: 'hanli', x: 1716, y: 186, dir: 1, label: '韩立退回阵中' },
        { t: 'actor', who: 'pa2', show: true, label: '七派弟子往后撤' },
        { t: 'actor', who: 'mo1', show: false, label: '原心那一场收掉' },
        { t: 'actor', who: 'mo4', show: true, label: '缺口里先踏进来一个' },
        { t: 'actor', who: 'mo2', show: true, label: '黑气里压上来一名魔修' },
        { t: 'actor', who: 'mo3', show: true, label: '后头还跟着一名' },
        { t: 'cam', dx: 1800, dy: -10, dur: 0.2, label: '镜头交到阵前' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '六宗的旗压上来' },
        { t: 'say', li: [8], label: '七派阵中忽然让开一道口子' },
        { t: 'act', who: 'pa2', anim: 'fall', dir: -1, dur: 0.9, label: '撤到一半的弟子被截住' },
        { t: 'actor', who: 'pa2', rot: 1.1, label: '倒在一面断旗底下' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立盯着那道口子' },
        { t: 'say', li: [9], label: '灵兽山，七派里人人都疑过' },
        { t: 'prop', who: 'hanli', n: 'talisman', hand: 1, s: 1, label: '传令符递到掌心' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.0, label: '传令符在掌心碎掉' },
        { t: 'prop', clear: true, label: '符已成粉' },
        { t: 'say', li: [10], label: '令上只有一句：替大队争三日' },
        { t: 'say', li: [11], label: '三日之后谁来接？令上没写' },
        { t: 'act', who: 'mo2', anim: 'thrust', dir: -1, dur: 0.9, label: '魔修刃锋递到阵前' },
        { t: 'act', who: 'hanli', anim: 'block', dir: 1, dur: 0.8, label: '韩立横剑挡住' },
        { t: 'say', li: [12], label: '要跑就往灵石矿跑' },
        { t: 'walk', who: 'hanli', to: [1642, 196], speed: 120, dur: 1.0, label: '韩立往阵外撤' },
        { t: 'fade', from: 0, to: 1, dur: 0.6, label: '收场，接战' }
      ]
    },

    // 主线第十三图：古传送阵（灵石矿底的钟乳洞）。
    // 三场一条长带：洞窟阵台（补阵纹、试低阶灵石）→ 洞顶破口（阳光灌下、魔道压顶）
    // → 阵心（举大挪移令、五色光幕爆裂、传送）。
    // 这一图是全篇的转折：在这儿之前是「在越国怎么活」，过了这一图就是「在乱星海怎么重来」。
    guchuan: {
      canon: '第三卷·古传送阵。第268章《白蜘蛛》：韩立被魔道逼进「四通八达的钟乳洞」，'
        + '一路穿行走风的方向才摸到地表；第271章《大挪移令和古传送阵》：「传送阵的一角已破损掉了，'
        + '虽然损坏的不多，但也足以让传送阵无法正常使用了」、「令牌蓝灿灿的，放射着淡淡的莹光」、'
        + '「一股庞大的吸力从令牌上传来，让他体内的灵力大量脱体而出」、「将传送阵的样式、花纹复制'
        + '了下来」、石柱后的蜘蛛卵；第277~278章：辛如音一眼认出「古传送阵」、「这的确是货真价实的'
        + '古传送阵…它毁坏的地方很少，只是其中的一小角而已」，约定半年修好阵图；第351章《齐云霄之死》：'
        + '「未亡人辛氏」——齐云霄被元武国付家追杀、逃到辛如音住处即咽气，辛如音「自愿过门给齐公子'
        + '守寡」，交出两只玉匣（《云霄心得》与炼器典籍／阵法心血与道书），并说「再给一个月的时间'
        + '就可彻底完工」；第352章《承诺》：她要韩立「有一天真能进入结丹期」时替她夫妇灭付家一族；'
        + '第363章《传送》：曲魂「盘坐在传送阵边，一动不动」、六七天日夜不眠补完阵纹、'
        + '低阶灵石只让阵「黄芒一闪…犹如昙花一现」、拔出来「白花花的，早已没了一丝灵气」、'
        + '换中阶灵石后「一股刺目的黄芒，从洞窟上方穿透而出」、洞顶「不知被什么法器彻底掀开了」、'
        + '王蝉「脸带银色面具」并喝问「又是你？」、李氏兄弟「一老一少」惊呼「古传送阵！」、'
        + '老者认出「大挪移令！这小子，真的有这法器？」、简化的颠倒五行阵「五色的光幕，爆裂了开来」、'
        + '韩立「手举一件令牌状的法器，双目紧闭，口中念念有词」、睁眼吐出「传送！」、'
        + '「各种攻击，全都击到了一片虚空处」。'
        + '本段未补写原著之外的情节；王蝉的银面由台词交代，不另做精灵（画面里只有二十来个像素高，'
        + '画了也读不出是面具）',
      title: '灵石矿底 · 古传送阵',
      // 地下没有天光：底色先压成近黑，再用 cave 场调把四边压死。
      opaque: '#141317',
      tone: 'cave',
      // 三场共用一条长带，cam 依次 0 / 780 / 1560（屏幕位 ≈ 世界 x + 240 − cam）。
      // 洞窟不是「围起来的」，是「掏出来的」：每场各铺一段 cavern（洞顶参差的下缘 +
      // 远壁层理 + 往黑里没下去的地脚），再叠 cavefloor（湿黑岩地面）。
      zones: [
        // 竖向口径（cam 不动时 sy = 378 + 局部 y）：dialog 框顶在 sy≈575，
        // 所以「人的脚」必须落在 sy≈505、阵台中心 sy≈420 —— 第一版把脚放在 sy 614，
        // 人被对话框下半截整个切掉，实拍一看就废。
        // ── 场一：洞窟 · 阵台（阵纹缺一角，还没通电）──
        { kind: 'cavern', x: -240, y: -700, w: 960, h: 1000, ceil: 432, seed: 3, name: '钟乳洞·岩腔' },
        { kind: 'cavefloor', x: -240, y: 22, w: 960, h: 820, speed: 0.97, name: '洞底湿黑岩' },
        // 钟乳：从岩檐往下垂的四根，长短不一。齐刷刷一样长就是一排牙
        { kind: 'stalactite', x: -180, y: -470, w: 40, h: 250, name: '钟乳石' },
        { kind: 'stalactite', x: -90,  y: -460, w: 34, h: 200, name: '钟乳石' },
        { kind: 'stalactite', x: 60,   y: -470, w: 46, h: 280, name: '钟乳石' },
        { kind: 'stalactite', x: 180,  y: -480, w: 30, h: 170, name: '钟乳石' },
        // 石笋：ch271 那根「粗状的石柱」—— 天生的一块，不是砌的柱子。
        // 两根都算实体：它们是洞里唯一挡得住人的东西（block 只按矩形判，不按视觉遮挡）。
        { kind: 'stalactite', x: -215, y: -50,  w: 48, h: 130, up: true, block: true, name: '石笋' },
        { kind: 'stalactite', x: 212,  y: -120, w: 52, h: 190, up: true, block: true, name: '粗石柱' },
        // 古传送阵：半塌的石台。beam 给足，点亮时黄芒要顶到洞顶之上
        { kind: 'array', x: -170, y: -67, w: 320, h: 210, beam: 560, lit: 0, name: '古传送阵·阵台' },
        // 洞里不要 stoneblock：那是张铁练功石（顶面磨亮、四四方方），
        // 摆在洞窟里读成「水泥墩」。碎石交给 cavefloor 自己撒。

        // ── 场二：洞顶破口 ──
        { kind: 'cavern', x: 700, y: -700, w: 960, h: 1000, ceil: 400, seed: 7, name: '洞顶·岩腔' },
        { kind: 'cavefloor', x: 700, y: 22, w: 960, h: 820, speed: 0.97, name: '洞底湿黑岩' },
        // 「刺眼的阳光毫不客气的照射了下来」：破口在洞顶正中偏上，光斜着切到地面偏左
        { kind: 'skylight', x: 560, y: -320, w: 420, h: 442, name: '洞顶破口·天光' },
        { kind: 'stalactite', x: 500, y: -470, w: 40, h: 230, name: '断口旁的钟乳' },
        { kind: 'stalactite', x: 1000, y: -480, w: 44, h: 250, name: '断口旁的钟乳' },

        // ── 场三：阵心 · 传送 ──
        { kind: 'cavern', x: 1500, y: -700, w: 960, h: 1000, ceil: 432, seed: 11, name: '阵心·岩腔' },
        { kind: 'cavefloor', x: 1500, y: 22, w: 960, h: 820, speed: 0.97, name: '洞底湿黑岩' },
        { kind: 'stalactite', x: 1360, y: -470, w: 38, h: 240, name: '钟乳石' },
        { kind: 'stalactite', x: 1470, y: -460, w: 30, h: 190, name: '钟乳石' },
        { kind: 'stalactite', x: 1650, y: -465, w: 26, h: 150, name: '钟乳石' },
        { kind: 'stalactite', x: 1750, y: -475, w: 42, h: 260, name: '钟乳石' },
        { kind: 'array', x: 1390, y: -67, w: 320, h: 210, lit: 1, beam: 620, name: '古传送阵·阵心' },
        // 颠倒五行阵：五色光幕罩着阵台（ch363「一片五色的光幕竟然当下了乌光」）。
        // 罩子要比阵台小一圈才「罩住」阵台，比阵台大一圈就成了套在洞里的一个气泡。
        { kind: 'wardome', x: 1380, y: -170, w: 340, h: 330, five: true, name: '颠倒五行阵·光幕' }
      ],
      actors: [
        // 场一：韩立蹲在阵边描阵纹，曲魂盘坐在阵边（ch363「盘坐在传送阵边，一动不动」）
        { id: 'hanli', x: -150, y: 127, dir: 1,  spr: 'hanli',  scale: 2.30, show: true },
        { id: 'quhun', x: 148,  y: 133, dir: -1, spr: 'quhun',  scale: 2.10, show: true },
        // 场二：破口外悬在空中的魔道。人必须落在破口里（衬着天光才是「半空中」），
        // 且要前后错开两排 —— 排成一条水平线，读成「站在洞口边上的一排人」。
        // 「又是你？」那位是银面王蝉，身后李氏兄弟一老一少 —— 老者用 hermit（白发灰袍），
        // 幼童用 jintongzi（锦衣、身量矮一格）。
        { id: 'mo_b1',   x: 660, y: -312, dir: 1,  spr: 'guixiu',    scale: 1.45, show: true },
        { id: 'mo_b2',   x: 700, y: -300, dir: 1,  spr: 'assassin',  scale: 1.40, show: true },
        { id: 'wangchan',x: 790, y: -290, dir: -1, spr: 'wangchan',  scale: 1.55, show: true },
        { id: 'hermit',  x: 845, y: -278, dir: -1, spr: 'hermit',    scale: 1.45, show: true },
        { id: 'jintongzi', x: 885, y: -266, dir: -1, spr: 'jintongzi', scale: 1.30, show: true },
        // 场三：阵心里的两个人，和光幕外压上来的魔修（光幕右缘 screen≈400，
        // 两个魔修要压在 400 以外，否则读成「他自己人站在罩子里」）
        { id: 'mo_c1', x: 1745, y: 150, dir: -1, spr: 'guixiu',  scale: 2.15, show: true },
        { id: 'mo_c2', x: 1785, y: 90,  dir: -1, spr: 'assassin', scale: 2.00, show: true }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '洞窟里连风都没有' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '灵石矿底 · 钟乳洞' },
        { t: 'say', li: [0], label: '石台上一座古传送阵，阵纹缺了一角' },
        { t: 'act', who: 'hanli', anim: 'kneel', hold: true, dir: 1, label: '韩立蹲在阵边，照着阵图描纹' },
        { t: 'say', li: [1], label: '再补一处，这古阵就全了' },
        { t: 'act', who: 'quhun', anim: 'sit', hold: true, dir: -1, label: '曲魂盘坐在阵边' },
        { t: 'say', li: [2], label: '和昨日那个姿势一模一样' },
        { t: 'say', li: [3], label: '如音自己过门，替云霄守了寡' },
        { t: 'say', li: [4], label: '两个玉匣，我还没敢翻' },
        { t: 'prop', who: 'hanli', n: 'stone', hand: 1, s: 1.0, label: '摸出几块低阶灵石' },
        { t: 'act', who: 'hanli', anim: 'dig', hold: true, dir: 1, label: '把低阶灵石一块块嵌进阵周' },
        { t: 'zone', name: '古传送阵·阵台', lit: 0.55, label: '古阵嗡了一声' },
        { t: 'say', li: [5], label: '黄芒一闪，随即灭了' },
        { t: 'zone', name: '古传送阵·阵台', lit: 0, label: '黄芒灭了' },
        { t: 'act', who: 'hanli', anim: 'pickup', dir: 1, dur: 1.0, label: '把灵石拔出来，白花花的' },
        { t: 'say', li: [6], label: '不是阵坏了，是低阶灵石喂不动' },
        { t: 'prop', who: 'hanli', n: 'stone', hand: 1, s: 1.45, label: '换上中阶灵石' },
        { t: 'act', who: 'hanli', anim: 'dig', hold: true, dir: 1, label: '把中阶灵石按进阵心' },
        { t: 'prop', who: 'hanli', clear: true, label: '灵石嵌稳' },
        { t: 'zone', name: '古传送阵·阵台', lit: 1, label: '黄芒从阵心冲起，直透洞顶' },
        // 「退开两步」得真退：只播一个 guard 动作，人是钉在阵边不动的，光冲起来像没砸到他。
        // 退的方向是右下（朝画面外/观者一侧），往左退会把自己退出画面。
        { t: 'walk', who: 'hanli', to: [-151, 176], speed: 40, dur: 1.4, label: '韩立退开两步' },
        { t: 'act', who: 'hanli', anim: 'guard', dir: 1, dur: 1.1, label: '横臂挡光' },
        { t: 'say', li: [7], label: '颠倒五行阵的禁制，一分都没拦下' },
        // ── 场二：洞顶破口 ──
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '轰' },
        { t: 'cam', dx: 780, dy: 0, dur: 0.2, label: '镜头交到洞顶' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '阳光灌下来' },
        { t: 'say', li: [8], label: '洞窟顶部被法器整个掀开' },
        { t: 'say', li: [9], label: '王蝉：又是你？' },
        { t: 'act', who: 'wangchan', anim: 'point', dir: -1, dur: 1.0, label: '银面少主抬手一指' },
        { t: 'say', li: [10], label: '一老一少，燕翎堡见过的那对' },
        { t: 'say', li: [11], label: '李氏兄弟：古传送阵！' },
        { t: 'act', who: 'hermit', anim: 'threaten', dir: -1, dur: 0.9, label: '老者脸色骤变' },
        // ── 场三：阵心 · 传送 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '镜头落回阵心' },
        { t: 'cam', dx: 1560, dy: 0, dur: 0.2, label: '镜头交到阵心' },
        { t: 'actor', who: 'hanli', x: 1500, y: 127, dir: 1, act: '', label: '韩立站进阵心' },
        { t: 'actor', who: 'quhun', x: 1600, y: 133, dir: -1, act: '', label: '曲魂站到阵心' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '五色光幕' },
        { t: 'act', who: 'hanli', anim: 'beckon', dir: 1, dur: 0.9, label: '韩立朝曲魂一招手' },
        { t: 'prop', who: 'hanli', n: 'order', hand: 1, s: 1.2, tint: 'blue', label: '手举大挪移令' },
        { t: 'act', who: 'hanli', anim: 'seal', hold: true, dir: 1, label: '闭目掐诀，口中念念有词' },
        { t: 'say', li: [12], label: '大挪移令！这小子，真的有这法器' },
        { t: 'act', who: 'mo_c1', anim: 'slash', dir: -1, dur: 0.9, label: '魔修的法宝砸在光幕上' },
        { t: 'say', li: [13], label: '五色光幕晃了几晃，爆裂开来' },
        { t: 'zone', name: '颠倒五行阵·光幕', show: false, label: '光幕碎了' },
        { t: 'say', li: [14], label: '睁眼吐出两个字：传送' },
        { t: 'zone', name: '古传送阵·阵心', lit: 1.7, label: '黄光大涨' },
        { t: 'actor', who: 'hanli', show: false, label: '人影在黄芒里不见了' },
        { t: 'actor', who: 'quhun', show: false, label: '曲魂也不见了' },
        { t: 'say', li: [15], label: '所有攻击都落在虚空处' },
        { t: 'say', li: [16], label: '天南，到此为止了' },
        // 收场前留一拍空镜：人没了、光还在、洞窟上空一片死寂。
        // 直接切黑场，「所有攻击落在虚空处」这句就没了落点。
        { t: 'wait', dur: 1.1, label: '洞窟上空一片死寂' },
        { t: 'fade', from: 0, to: 1, dur: 0.6, label: '收场，接战' }
      ]
    },
    kuixing: {
      canon: '第三卷·乱星海开篇。第364章《孤岛、巨舟》：传送后「出现在了一个黒糊糊的地方」，'
        + '「一抬腿就要走出法阵…一阵天旋地转，双腿一软的坐在了地上」——长距离传送的后劲，'
        + '「完全是因为他此时的修为太低了」；随即「赶紧向曲魂下了破坏传送阵的命令」，曲魂'
        + '「抽出他所给的银色巨剑，一剑剑的把传送阵的一角，砍得稀巴烂」；「此处仿佛是一间废弃的屋子」，'
        + '「一股浓浓的腐烂之味」、「地上厚厚的一层尘土」；「摸出了块月光石」、「一间久无人来的石屋」，'
        + '「只有一扇石门横在了身前」；石门一推就开，「一个长长的青石阶梯，缓缓的向上延伸而去」，'
        + '「阶梯上同样灰尘一层」；回头看「所谓的石屋，其实只是一个不大的山石洞而已」；'
        + '「一块巨大的山石，堵住了圆形出口」→「劈开它！」→ 曲魂「犹如切豆腐一样将这巨石三下五除二的'
        + '劈成了数瓣」，「从外面射进来了耀眼的日光」，空气「微潮」「一点淡淡的咸味」；'
        + '「到处都是碧蓝的无限水色」；「身处一处颇高的峭壁上」，底下「一波接一波的巨大海浪不停的'
        + '击打着岸边的礁石」；神识扫过一盏茶，放出神风舟冲天而起，「正下方则是一个方圆十几里的孤岛」，'
        + '岛上「除了石头树木和几条小蛇外，一个活着的动物都没有」，灵气稀薄；飞回山洞睡了一天一夜，'
        + '醒来把洞口重新堵死，认准太阳落下的方向飞去。第365章《王长青》：大半日后发现巨船，'
        + '「船体竟然没有一根桅杆和一条船帆。而在船头处，有十几只…巨大鱼类，在拉着此船飞驰前进」；'
        + '船头「涌出来一大群人，足有二三百名之多」，纷纷躬身施礼；「衣饰最华贵的中年人」说话一句'
        + '也听不懂，换了几种古语后「一名灰发老者神色终于动了一下」，自称「老朽王长青」；'
        + '顾东主「打算邀请仙师去他居住的魁星岛居住，他愿意供应仙师修行的一切费用和开销」；'
        + '此处是「乱星海的西南角」，附近有「尾星岛、魁星岛、桑星岛等三座大岛」。'
        + '本段未补写原著之外的情节；ch361 真元被南宫屏吸干跌回炼气本身就发生在传送前，'
        + '故只由韩立一句内心话带过，不再画。',
      title: '乱星海 · 魁星岛孤岛',
      // 石头洞里没有天光：先给一层近黑的实底，再用 cave 场调把四边压死。
      // 场二巨石一破就切到 tone:'none'（洞外的骄阳），一条带子走完「昼与夜」。
      opaque: '#0b0a0c',
      tone: 'cave',
      // 五场一条长带，cam 依次 0 / 780 / 1560 / 2340 / 3120
      // （屏幕位 ≈ 世界 x + 240 − cam）。竖向 sy = 378 + 局部 y，对白框顶在 sy≈575：
      // 人的脚落在 sy 505~530，超过 575 就被对白框吃掉。
      zones: [
        // ── 场一：山石洞 · 破损的古阵 ──
        { kind: 'cavern', x: -240, y: -600, w: 960, h: 900, ceil: 330, seed: 5, name: '山石洞·岩腔' },
        { kind: 'cavefloor', x: -240, y: 22, w: 960, h: 760, speed: 0.97, name: '洞底湿黑岩' },
        { kind: 'stalactite', x: -190, y: -420, w: 34, h: 180, name: '钟乳石' },
        { kind: 'stalactite', x: 150, y: -430, w: 42, h: 240, name: '钟乳石' },
        // 石笋：洞里只有倒挂的钟乳，上半屏是黑的、下半屏是空的，看不出「是个洞」
        { kind: 'stalactite', x: -216, y: -30, w: 46, h: 128, up: true, block: true, name: '石笋' },
        { kind: 'stalactite', x: -146, y: 40, w: 34, h: 82, up: true, name: '石笋' },
        // 古阵：开演只崩了一小块（broken .12）—— 阵是曲魂在戏里一剑一剑砍烂的，
        // 进洞就摆一座烂阵，因果就断了。
        { kind: 'array', x: -175, y: -60, w: 330, h: 215, lit: 0.65, broken: 0.12, name: '古传送阵·残阵' },
        // pale：洞壁近黑，深色门扇根本看不见（试过，整场没露过面）
        { kind: 'stoneDoor', x: 130, y: 4, w: 62, h: 118, pale: true, name: '唯一的石门' },

        // ── 场二：青石阶梯 · 被巨石堵住的圆形出口 ──
        { kind: 'cavern', x: 540, y: -600, w: 960, h: 900, ceil: 320, seed: 9, name: '阶顶·岩腔' },
        { kind: 'cavefloor', x: 540, y: 22, w: 960, h: 760, speed: 0.97, name: '洞底湿黑岩' },
        // bank：石阶是从岩体里凿出来的，不画阶上那道岩壁就是一片斜搭在空中的板。
        // topFrac：阶口（最下面一级的踏面）落在带子高度的几成处 —— 要和演员的
        // 站位（620,140）→（862,96）那条线对得上，否则人站在阶外悬着。
        // 左端 500：镜头左沿在 540，阶的起点要落在画框外 —— 落在框里就是一道
        // 笔直的竖边（压黑更糟：左边是浅岩、压黑的一侧是黑的，边界反而更显眼）。
        // topFrac 0.743 是跟着 x 一起挪的：阶面那条斜线还要穿过两个演员的脚。
        { kind: 'stair', x: 500, y: 40, w: 720, h: 170, stone: true, skew: 0.18, stepW: 40,
          topFrac: 0.743, bank: true, speed: 0.86, seed: 2, name: '青石阶梯' },
        // 洞口先 lit:.22 —— 巨石堵着时只有洞缘一圈白光，读者先看见「缝里有光」。
        { kind: 'sunhole', x: 850, y: -190, w: 164, h: 180, lit: 0.22, seed: 4, name: '圆形洞口' },
        // 巨石要比洞口整整大一圈：石头塞得比洞口小，实拍就是「洞眼里镶了一枚
        // 圆石奖章」—— 只留四边各一线白光，才读得出「一块大石堵死了一个口」。
        // 巨石要明显大于洞口：它是一块「堵」在口外的山石，不是「镶」在口里的塞子。
        // 小了就整片盖在洞口上，那圈缝里漏光被压没，只剩一颗浮着的贴纸。
        { kind: 'boulder', x: 826, y: -226, w: 216, h: 250, block: true, seed: 6, name: '堵住出口的巨石' },

        // ── 场三：峭壁 · 大海 ──
        { kind: 'sea', x: 1300, y: -430, w: 620, h: 1060, horizon: 0.20, sun: 0.62,
          isles: [0.30, 0.80], glitter: 15, name: '望不到头的大海' },
        // 崖顶就是「地面」，只是这块地面的远沿就是断口；左边坐一座圆肩石山
        // （他刚钻出来的那个山包）。peak/pkw 是「高 / 宽」—— 高宽比过了 1:1.4
        // 就成了插在海里的黑色尖片，实拍验证过。
        { kind: 'cliffedge', x: 1300, y: 30, w: 520, h: 640, peak: 0.17, pkw: 0.46, seed: 3, name: '峭壁崖顶' },
        // 崖顶不能是一片空场：左下角压一块出画的大石、右边点两颗小的，
        // 前后才有层次（实拍：只有一片平灰地，人像站在水泥地上）。
        { kind: 'boulder', x: 1296, y: 486, w: 236, h: 210, seed: 9, pale: true, shadowA: 0.30, name: '崖顶·脚边大石' },
        { kind: 'boulder', x: 1694, y: 150, w: 104, h: 86, seed: 5, pale: true, shadowA: 0.30, name: '崖顶·右首碎石' },
        { kind: 'boulder', x: 1318, y: 250, w: 92, h: 74, seed: 7, pale: true, shadowA: 0.30, name: '崖顶·左首碎石' },

        // ── 场四：海面 · 顾家巨舟（远景）──
        { kind: 'sea', x: 2080, y: -430, w: 620, h: 1060, horizon: 0.18, sun: 0.30,
          isles: [0.12], glitter: 12, name: '外海' },
        // 舟的位置按「拖鱼要进画」定：鱼在船首外 0.055~0.30 个船宽处，
        // 船太靠左，鱼就整排切在画框外，只剩三根缆绳。
        { kind: 'boat', x: 2260, y: -30, w: 310, h: 240, bow: 'left', tow: 3, name: '顾家巨舟·远景' },

        // ── 场五：船头 · 三人 ──
        { kind: 'sea', x: 2840, y: -430, w: 620, h: 1060, horizon: 0.26, sun: 0.62,
          isles: [0.12], glitter: 13, name: '舷外的海' },
        { kind: 'dock', x: 2840, y: 120, w: 620, h: 400, rail: true, name: '船头甲板' }
      ],
      actors: [
        // 场一：他跌坐在阵边，曲魂站在阵角
        { id: 'hanli', x: -40, y: 118, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'quhun', x: 90, y: 118, dir: -1, spr: 'quhun', scale: 2.10, show: true },
        // 场五的三位：王长青（灰发老者）与顾东主先不显示，到船头才放出来
        { id: 'wangchangqing', x: 3140, y: 130, dir: -1, spr: 'wangchangqing', scale: 2.20, show: false },
        { id: 'gudongzhu', x: 3252, y: 130, dir: -1, spr: 'gudongzhu', scale: 2.20, show: false }
      ],
      steps: [
        { t: 'weather', kind: 'clear', speed: 1, label: '洞里连风都没有' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '黄光散尽 · 山石洞' },
        { t: 'say', li: [0], label: '天旋地转，双腿一软坐倒在地' },
        // 落地就瘫：得真坐下去。只播一个 sit 不压 hold，下一句还没说完人就站回去了。
        { t: 'act', who: 'hanli', anim: 'sit', hold: true, dir: 1, label: '坐在阵边，半天回不过神' },
        { t: 'zone', name: '古传送阵·残阵', lit: 0, label: '阵上的黄光灭了' },
        { t: 'say', li: [1], label: '曲魂一剑一剑，把阵角砍得稀烂' },
        { t: 'act', who: 'quhun', anim: 'slash', dur: 0.7, dir: -1, label: '曲魂抽出银色巨剑' },
        { t: 'zone', name: '古传送阵·残阵', broken: 0.45, label: '一剑下去，崩掉一块' },
        { t: 'act', who: 'quhun', anim: 'slash', dur: 0.7, dir: -1, label: '第二剑' },
        { t: 'zone', name: '古传送阵·残阵', broken: 0.75, label: '又崩掉一块' },
        { t: 'act', who: 'quhun', anim: 'slash', dur: 0.7, dir: -1, label: '第三剑' },
        { t: 'zone', name: '古传送阵·残阵', broken: 1, label: '阵角砍得稀烂' },
        { t: 'say', li: [2], label: '断了这条路，就追不过来' },
        { t: 'say', li: [3], label: '一股浓浓的腐烂味，地上厚厚一层尘土' },
        { t: 'prop', who: 'hanli', n: 'moonstone', hand: 1, s: 1.0, label: '摸出一块月光石' },
        { t: 'actor', who: 'hanli', act: '', label: '他撑着地站起身来' },
        // 「走到石门前，尝试的略用力一推」：起身要真走两步。
        // 只播一个动作、人钉在原地，下一拍石门就开了，读成「隔空推门」。
        { t: 'walk', who: 'hanli', to: [88, 112], speed: 96, dur: 1.5, label: '他撑着地站起身，走到石门前' },
        { t: 'say', li: [4], label: '月光石一亮，屋里四壁空空' },

        // ── 场二：青石阶 · 出口 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '石门一推就开' },
        { t: 'cam', dx: 780, dy: 0, dur: 0.2, label: '镜头交到青石阶' },
        { t: 'actor', who: 'hanli', x: 620, y: 140, dir: 1, act: '', label: '他站在阶底' },
        { t: 'actor', who: 'quhun', x: 700, y: 140, dir: 1, label: '曲魂寸步不离' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '长长的青石阶梯' },
        { t: 'say', li: [5], label: '一级一级往上，不知有多长' },
        { t: 'say', li: [6], label: '所谓石屋，不过一个不大的山石洞' },
        { t: 'say', li: [7], label: '一块巨大的山石堵住了圆形的出口' },
        { t: 'say', li: [8], label: '劈开它' },
        // 「曲魂却一个大步上前」：这一大步必须真走，动作再漂亮，人离那块石头还有两百像素
        { t: 'walk', who: 'quhun', to: [862, 96], speed: 128, dur: 1.5, label: '曲魂一大步上前' },
        { t: 'act', who: 'quhun', anim: 'lift', dur: 0.8, dir: 1, label: '曲魂高举银剑' },
        { t: 'act', who: 'quhun', anim: 'slash', dur: 0.8, dir: 1, label: '像切豆腐一样劈下去' },
        { t: 'zone', name: '堵住出口的巨石', show: false, label: '三下五除二，劈成数瓣' },
        { t: 'zone', name: '圆形洞口', lit: 1, label: '耀眼的日光射进来' },
        // 洞口一破，整屏的场调从「洞里」切成「洞外」—— 不切，白昼的骄阳就白给了。
        { t: 'tone', v: 'none', label: '外面的天亮了' },
        { t: 'say', li: [9], label: '日光与微潮的空气一起涌进来' },
        { t: 'say', li: [10], label: '空气里有股淡淡的咸味' },

        // ── 场三：峭壁 · 大海 ──
        { t: 'fade', from: 0, to: 1, dur: 0.6, label: '走出洞口' },
        { t: 'cam', dx: 1560, dy: 0, dur: 0.2, label: '镜头交到崖顶' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '海上的薄雾' },
        { t: 'actor', who: 'hanli', x: 1408, y: 86, dir: 1, act: '', label: '他站到崖沿' },
        { t: 'actor', who: 'quhun', x: 1336, y: 92, dir: 1, label: '曲魂跟在身后' },
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '碧蓝的水色，一眼望不到头' },
        { t: 'say', li: [11], label: '碧蓝的水色，一眼望不到头' },
        { t: 'act', who: 'hanli', anim: 'gaze', hold: true, dir: 1, label: '半眯着眼睛迎向骄阳' },
        { t: 'say', li: [12], label: '这就是书上说的大海' },
        { t: 'say', li: [13], label: '崖底下不远就是海，巨浪拍着礁石' },
        { t: 'say', li: [14], label: '神风舟冲天而起，正下方是一座孤岛' },
        { t: 'say', li: [15], label: '岛上没活物，灵气稀薄；修为跌回炼气' },

        // ── 场四：海面 · 巨舟（远景）──
        { t: 'fade', from: 0, to: 1, dur: 0.6, label: '半日之后' },
        { t: 'cam', dx: 2340, dy: 0, dur: 0.2, label: '镜头交到海面' },
        { t: 'actor', who: 'hanli', show: false, label: '巨舟从海平线上压过来' },
        { t: 'actor', who: 'quhun', show: false, label: '曲魂落在舟上' },
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '海面上出现一只巨大的海船' },
        { t: 'say', li: [16], label: '大半日后，海面上出现一只巨大的海船' },
        { t: 'say', li: [17], label: '没有桅杆，没有船帆；十几条巨鱼拖着它飞驰' },

        // ── 场五：船头 ──
        { t: 'fade', from: 0, to: 1, dur: 0.6, label: '船头' },
        { t: 'cam', dx: 3120, dy: 0, dur: 0.2, label: '镜头交到船头' },
        { t: 'weather', kind: 'clear', speed: 1, label: '船头风静' },
        { t: 'actor', who: 'hanli', show: true, x: 2960, y: 130, dir: 1, act: '', scale: 2.30, label: '他落到船头' },
        { t: 'actor', who: 'quhun', show: true, x: 2900, y: 130, dir: 1, scale: 2.05, label: '曲魂跟下来' },
        { t: 'actor', who: 'wangchangqing', show: true, x: 3140, y: 130, dir: -1, act: '', label: '灰发老者站了出来' },
        { t: 'actor', who: 'gudongzhu', show: true, x: 3252, y: 130, dir: -1, act: '', label: '顾东主跟在后头' },
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '船舷外就是海' },
        { t: 'say', li: [18], label: '二三百人躬身施礼，为首的说的话一句也听不懂' },
        { t: 'act', who: 'gudongzhu', anim: 'bow', dur: 1.0, dir: -1, label: '顾东主上前一揖' },
        { t: 'say', li: [19], label: '换了几种古语，一名灰发老者站了出来' },
        { t: 'walk', who: 'wangchangqing', to: [3082, 130], speed: 62, dur: 1.1, label: '老者上前两步' },
        { t: 'act', who: 'wangchangqing', anim: 'bow', dur: 1.1, dir: -1, label: '老者躬身' },
        { t: 'say', li: [20], label: '老朽王长青' },
        { t: 'act', who: 'hanli', anim: 'beckon', dur: 0.9, dir: 1, label: '韩立抬手示意' },
        { t: 'say', li: [21], label: '顾东主想请仙师去魁星岛居住' },
        { t: 'say', li: [22], label: '这里是乱星海的西南角' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场，接结算' }
      ]
    },
    haian: {
      canon: '第四卷·风起海外。第385章《海猿岛》：两个月海上跋涉（「遇见荒岛就暂时落脚，恢复下法力，'
        + '遇见有修士和人占据的岛屿，则马上避开」），抵达海猿岛（「比一般的小岛大的多，勉强能挤进中型岛屿之列」'
        + '「自由之地」）；因附近海域产低阶妖兽「海猿」得名，海猿「会使用低阶法术水箭术」「灵智相当的高」。'
        + '两天后在荒山开临时洞府（「除了一个简易的药园和两个隐秘的密室外，没有什么复杂的其他结构」），'
        + '「用了一套布阵器具…设了一个普通的隐匿阵法封住了洞口」，放出两只「血玉蜘蛛」守门（'
        + '「个头已经涨到了头颅般大小…升了两阶，到了一级上阶的水准」）。'
        + '第386章《四年结丹》：韩立服「天火液」+不知名灵药，练青元剑诀第七层（「第七层剑诀大成之时，'
        + '也就是韩立结丹成功之日」）；曲魂服天火液+「血凝五行丹」直接炼化丹力结煞丹（「速成的魔道功法」'
        + '「正常情况下根本没有可能结丹」）。三年后韩立停功，承认「这次结丹根本无望成功，连一丝真元凝固的'
        + '迹象都没有」，转辅助曲魂。第四年天降异象：「一大片黑压压的乌云」「银色闪电，震耳欲聋的惊雷，'
        + '如狂蛇般乱舞」「四面八方的天地灵气以荒山为中心…形成了一个直径数里的巨大漩涡」；'
        + '「一声清亮的凤鸣声后，就彻底崩散了开来…隐隐映出了五色的霞光」；喝退散修「擅自靠近此山者，杀！」。'
        + '结丹成功的是曲魂（结煞丹），不是韩立。第387章《噬金虫》：回小寰岛真洞府无恙，奇虫密室'
        + '「禁制荡然无存」「石门更是蜂窝般的千疮百孔」，捡到「一块豆粒般大小的虫壳，银光灿灿」；'
        + '药园「某株粗壮的花树下…一颗光灿灿的银球」；御灵宗玉简「噬金虫，群聚凶虫，排名奇虫榜十二，'
        + '爱分食奇虫，善吞五金与天地灵气…好群聚于球体，栖居于灵木之下。玉木之物可困，蛛类奇虫互克」；'
        + '曲魂魔火试探→银球「分裂成了点点银光」→血玉蜘蛛吐网活捉装玉匣。'
        + '本段为实时场景演绎，四场空间（海岛/荒山/密室/药园）在原著里跨了数月甚至数年，'
        + '此处并成一条长带连播；台词不替韩立宣布结丹成败（成败由 jiedan 判定）。',
      title: '乱星海 · 海猿岛闭关',
      // 四场一条长带，cam 依次 0 / 780 / 1560 / 2340（屏幕位 ≈ 世界 x + 240 − cam）。
      // 竖向口径（cam 不动时 sy = 378 + 局部 y）：dialog 框顶在 sy≈575，人的脚落在 sy≈505。
      // 室外段（海岛/荒山/药园）自带地面，不依赖战斗地图背景 → opaque 铺宣纸底；
      // 场三密室用 cavern+cavefloor，场二洞口用 cliffedge 荒山 + cavern 洞腔。
      opaque: true,
      tone: 'none',
      zones: [
        // ── 场一：海上抵达海猿岛（远景）──
        // 海天一线 + 日头 + 几块远礁；岛的剪影用 sea 的 isles，人站在左侧崖顶远眺。
        // 一坑：cliffedge 只铺左半屏，右半屏就露一长条深蓝海 —— 崖顶是「人站着的地」，
        // 得横贯大半屏宽，只留右缘一线海透出去，才读成「崖伸进海里」而不是「海缺了一块」。
        { kind: 'sea', x: -240, y: -470, w: 780, h: 1000, horizon: 0.30, sun: 0.30,
          isles: [0.16, 0.30, 0.72], glitter: 14, name: '海猿岛外的海' },
        // 荒山崖顶：人站的地方（韩立+曲魂抵达后落脚远眺的岸）
        { kind: 'cliffedge', x: -240, y: 26, w: 520, h: 520, peak: 0.16, pkw: 0.34, seed: 3, name: '海猿岛·荒山崖顶' },
        // 崖顶不能是一片空场：左下角压一块出画的大石、右边点两颗小的，前后才有层次。
        { kind: 'boulder', x: -244, y: 250, w: 236, h: 210, seed: 9, pale: true, shadowA: 0.30, name: '崖顶·脚边大石' },
        { kind: 'boulder', x: 150, y: 150, w: 104, h: 86, seed: 5, pale: true, shadowA: 0.30, name: '崖顶·右首碎石' },
        { kind: 'boulder', x: -220, y: 60, w: 92, h: 74, seed: 7, pale: true, shadowA: 0.30, name: '崖顶·左首碎石' },

        // ── 场二：荒山 · 开洞府 ──
        // 荒山崖顶扩宽，作为「荒山」地面；洞口用 stoneDoor 嵌在崖壁里（不是整间洞腔）。
        // 一坑①：场二只铺地面不铺天，画面上半屏就是一片宣纸底（实拍：左侧米白一大片空）。
        // 海猿岛是海边孤岛，荒山背后就是海天 —— 用 sea 只取「天」的部分，
        // horizon 抬得够高，海水那一截被下面的崖顶地面整个盖掉。
        // 一坑②：把洞口画成整间 cavern（洞腔）会是一块浮在半空的深黑形状，压在亮海天上
        // 像贴纸。洞口在崖壁上是「一个掏出来的门洞」，用 stoneDoor 的 pale 门洞进深才对。
        { kind: 'sea', x: 540, y: -560, w: 720, h: 1000, horizon: 0.58, sun: 0.34,
          isles: [0.24, 0.68], glitter: 10, name: '荒山外的天' },
        { kind: 'cliffedge', x: 540, y: 26, w: 720, h: 520, peak: 0.15, pkw: 0.30, seed: 5, speed: 0.97, name: '荒山·山腰空地' },
        // 洞口：崖壁上一个掏出来的门洞（洞府入口）
        { kind: 'stoneDoor', x: 760, y: -20, w: 92, h: 150, pale: true, name: '临时洞府·洞口' },
        // 隐匿阵：洞口前一个淡淡的阵纹（封住洞口那套普通隐匿阵）
        { kind: 'array', x: 700, y: -60, w: 300, h: 200, lit: 0.25, name: '隐匿阵' },
        // 简易药园：洞口旁一畦畦灵田
        { kind: 'herb', x: 520, y: 150, w: 200, h: 120, name: '简易药园' },
        // 洞口旁一块大石：荒山开洞凿出来的碎石，挡在洞口一侧
        { kind: 'boulder', x: 980, y: 130, w: 130, h: 110, block: true, seed: 4, name: '洞口碎石' },

        // ── 场三：荒山 · 结丹天劫异象 ──
        // 天劫是「天上的事」，不是「洞里的」：ch386「四面八方的天地灵气以荒山为中心」——
        // 异象罩在荒山头顶，人在山下闭关。一坑：把天劫画在 cavern（洞腔）里，
        // 洞顶把天空整个盖掉，tone:'cave' 再把天压成近黑，实拍就是一片死黑、异象全无。
        // 正解：天劫在碧空里，底下是荒山地面（他们闭关的那座山），人才盘坐在山脚。
        // 二坑：tribulation 摆太高（y=-760）会把整片乌云顶到画面外（sy 只到 -454），
        // 实拍只剩半截淡蓝天、异象全无 —— 云底（y+h*0.34）要落在天区里（sy≈-120~90，
        // 即世界 y≈-490），乌云银雷才进得了画。
        { kind: 'tribulation', x: 1280, y: -490, w: 800, h: 800, lit: 0, seed: 9, name: '结丹天劫·异象' },
        // 荒山地面：天劫「以荒山为中心」，脚下就铺一片暗色荒山（不是崖顶那种临海灰岩，
        // 用较暗的冷褐，天劫压下来时地也跟着暗）。
        { kind: 'cliffedge', x: 1280, y: 30, w: 760, h: 520, peak: 0.15, pkw: 0.30, seed: 11, name: '荒山·闭关山脚' },
        { kind: 'boulder', x: 1284, y: 300, w: 236, h: 210, seed: 9, pale: true, shadowA: 0.30, name: '山脚·脚边大石' },
        { kind: 'boulder', x: 1800, y: 200, w: 104, h: 86, seed: 5, pale: true, shadowA: 0.30, name: '山脚·右首碎石' },

        // ── 场四：小寰岛 · 药园 + 噬金虫 ──
        // 药园：一畦畦灵田铺底，一株花树，树下挂银球。
        // 药园是露天的，头顶也要有天，不然上半屏又是一片宣纸底。
        { kind: 'sea', x: 2050, y: -560, w: 700, h: 1000, horizon: 0.58, sun: 0.40,
          isles: [0.20, 0.72], glitter: 9, name: '药园外的天' },
        { kind: 'herb', x: 2050, y: 40, w: 700, h: 260, name: '小寰岛·药园' },
        { kind: 'flowertree', x: 2420, y: -180, w: 220, h: 300, name: '花树' },
        { kind: 'silverball', x: 2380, y: -20, w: 60, h: 60, lit: 0, name: '噬金虫·银球' }
      ],
      actors: [
        // 场一：韩立与曲魂落在荒山崖顶，远眺海面
        { id: 'hanli', x: -140, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'quhun', x: -60, y: 116, dir: 1, spr: 'quhun', scale: 2.10, show: true },
        // 场二：血玉蜘蛛两只守门（头颅大小，缩到 0.9）
        { id: 'zhizhu1', x: 760, y: 100, dir: 1, spr: 'xueyuzhizhu', scale: 0.95, show: false },
        { id: 'zhizhu2', x: 830, y: 106, dir: -1, spr: 'xueyuzhizhu', scale: 0.95, show: false },
        // 场四：血玉蜘蛛移到药园里吐网（复用两只）
        { id: 'zhizhu3', x: 2250, y: 120, dir: 1, spr: 'xueyuzhizhu', scale: 0.95, show: false },
        { id: 'zhizhu4', x: 2310, y: 126, dir: -1, spr: 'xueyuzhizhu', scale: 0.95, show: false }
      ],
      steps: [
        // ── 场一：海上抵达 ──
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '两个月后 · 海猿岛' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '海上的薄雾' },
        { t: 'say', li: [0], label: '两个月跋涉，终于到了' },
        { t: 'act', who: 'hanli', anim: 'gaze', hold: true, dir: 1, label: '韩立远眺海岛' },
        { t: 'say', li: [1], label: '比魁星岛小得多，自由之地' },
        { t: 'say', li: [2], label: '海猿妖兽，会水箭术' },
        { t: 'say', li: [3], label: '海猿岛，灵脉够大' },
        { t: 'act', who: 'hanli', act: '', label: '韩立收回目光' },

        // ── 场二：荒山开洞府 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '两天后 · 荒山' },
        { t: 'cam', dx: 780, dy: 0, dur: 0.2, label: '镜头交到荒山' },
        { t: 'weather', kind: 'clear', speed: 1, label: '雾散' },
        { t: 'actor', who: 'hanli', x: 560, y: 112, dir: 1, act: '', label: '韩立站在新洞府前' },
        { t: 'actor', who: 'quhun', x: 660, y: 116, dir: 1, label: '曲魂跟在身后' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '新开辟的临时洞府' },
        { t: 'say', li: [4], label: '荒山新洞府，满意之极' },
        { t: 'say', li: [5], label: '一个药园，两间密室' },
        { t: 'say', li: [6], label: '隐匿阵封洞口，放出血玉蜘蛛' },
        { t: 'actor', who: 'zhizhu1', show: true, label: '一只白蜘蛛趴在洞口' },
        { t: 'actor', who: 'zhizhu2', show: true, label: '另一只守在另一边' },
        { t: 'say', li: [7], label: '守门' },
        { t: 'say', li: [8], label: '各进一间密室' },
        { t: 'walk', who: 'hanli', to: [660, 108], speed: 84, dur: 1.4, label: '韩立走向洞口' },
        { t: 'actor', who: 'hanli', show: false, label: '韩立走进密室' },
        { t: 'actor', who: 'quhun', show: false, label: '曲魂也进了密室' },
        { t: 'actor', who: 'zhizhu1', show: false, label: '蜘蛛收回' },
        { t: 'actor', who: 'zhizhu2', show: false, label: '蜘蛛收回' },

        // ── 场三：荒山 · 结丹天劫 ──
        // 天劫是户外的事：人在山脚闭关，异象在头顶的碧空里聚散。
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '荒山 · 闭关' },
        { t: 'cam', dx: 1560, dy: 0, dur: 0.2, label: '镜头交到荒山' },
        { t: 'tone', v: 'none', label: '山脚的天光' },
        { t: 'actor', who: 'hanli', show: true, x: 1470, y: 128, dir: 1, scale: 2.30, label: '韩立盘坐山脚' },
        { t: 'actor', who: 'quhun', show: true, x: 1660, y: 130, dir: -1, scale: 2.05, label: '曲魂在旁闭关' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '结丹，成败就看这一回' },
        { t: 'say', li: [9], label: '结丹三五年，成败就看这回' },
        { t: 'act', who: 'hanli', anim: 'meditate', hold: true, dir: 1, label: '韩立盘膝打坐' },
        { t: 'say', li: [10], label: '服天火液，经脉滚烫' },
        { t: 'say', li: [11], label: '练青元剑诀第七层' },
        { t: 'say', li: [12], label: '曲魂服血凝五行丹结煞丹' },
        { t: 'say', li: [13], label: '血炼神光本无结丹指望' },
        { t: 'say', li: [14], label: '石门落下，没有昼夜' },
        { t: 'act', who: 'hanli', act: '', label: '韩立停功' },
        { t: 'say', li: [15], label: '第三年，结丹无望' },
        { t: 'say', li: [16], label: '罢了，给曲魂护法' },
        { t: 'say', li: [17], label: '第四年，海猿交配季' },
        // 天劫异象：tribulation 的 lit 从 0 推到 1，乌云银雷漩涡全亮
        { t: 'say', li: [18], label: '天降异象，乌云银雷漩涡' },
        { t: 'zone', name: '结丹天劫·异象', lit: 1, label: '风云色变' },
        { t: 'wait', dur: 0.8, label: '银雷乱舞' },
        { t: 'say', li: [19], label: '凤鸣霞光，云开雾散' },
        { t: 'zone', name: '结丹天劫·异象', lit: 0, glow: 0.8, label: '五色霞光' },
        { t: 'wait', dur: 0.7, label: '霞光散尽' },
        { t: 'say', li: [20], label: '散修赶到' },
        { t: 'say', li: [21], label: '擅自靠近此山者，杀' },
        { t: 'act', who: 'hanli', anim: 'threaten', dur: 1.2, dir: 1, label: '韩立喝退散修' },
        { t: 'say', li: [22], label: '散修掉头' },
        { t: 'say', li: [23], label: '人去楼空，远走高飞' },
        { t: 'act', who: 'hanli', act: '', label: '韩立收势' },
        { t: 'say', li: [24], label: '曲魂倒先凝了煞丹' },

        // ── 场四：小寰岛药园 + 噬金虫 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '一个多月后 · 小寰岛' },
        { t: 'cam', dx: 2340, dy: 0, dur: 0.2, label: '镜头交到药园' },
        { t: 'tone', v: 'none', label: '洞外的天光' },
        { t: 'actor', who: 'hanli', show: true, x: 2120, y: 118, dir: 1, scale: 2.30, label: '韩立进真洞府' },
        { t: 'actor', who: 'quhun', show: true, x: 2230, y: 122, dir: 1, scale: 2.05, label: '曲魂跟在身后' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '真洞府安然无恙' },
        { t: 'say', li: [25], label: '回小寰岛，神识搜索' },
        { t: 'say', li: [26], label: '真假洞府都无恙' },
        { t: 'say', li: [27], label: '走向密室，张大了嘴' },
        { t: 'say', li: [28], label: '石门千疮百孔' },
        { t: 'say', li: [29], label: '半蹲细看小孔' },
        { t: 'say', li: [30], label: '捡起银灿灿虫壳' },
        { t: 'say', li: [31], label: '不是我的奇虫外壳' },
        { t: 'say', li: [32], label: '药园花树下银球' },
        { t: 'actor', who: 'hanli', x: 2360, y: 116, dir: 1, label: '韩立走到花树下' },
        { t: 'say', li: [33], label: '玉简噬金虫榜十二' },
        { t: 'say', li: [34], label: '噬金虫介绍' },
        { t: 'say', li: [35], label: '千肯万肯' },
        { t: 'say', li: [36], label: '曲魂血光试探，银球没动静' },
        { t: 'act', who: 'quhun', anim: 'palm', dur: 0.9, dir: 1, label: '曲魂血光一冒' },
        { t: 'say', li: [37], label: '魔火逼散银球' },
        { t: 'zone', name: '噬金虫·银球', lit: 1, label: '银球分裂成点点银光' },
        { t: 'say', li: [38], label: '非但不死还吞火' },
        { t: 'say', li: [39], label: '再看不烧反吞火' },
        { t: 'say', li: [40], label: '就是它，活捉' },
        { t: 'actor', who: 'zhizhu3', show: true, label: '血玉蜘蛛放出' },
        { t: 'actor', who: 'zhizhu4', show: true, label: '另一只血玉蜘蛛' },
        { t: 'say', li: [41], label: '血玉蜘蛛吐网' },
        { t: 'say', li: [42], label: '噬金虫箭矢撞网' },
        { t: 'say', li: [43], label: '玉匣装走' },
        { t: 'actor', who: 'zhizhu3', show: false, label: '蜘蛛收回' },
        { t: 'actor', who: 'zhizhu4', show: false, label: '蜘蛛收回' },
        { t: 'say', li: [44], label: '噬金虫，能养' },
        { t: 'say', li: [45], label: '收阵冲天而去' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场，接结算' }
      ]
    },
    guxiu: {
      canon: '原著第三卷·魔道入侵。第416~423章（金青邀约→荒岛土山→石屋会面→封灵柱→曲魂推柱→'
        + '地洞大厅七霞莲与骸骨→骸骨异动）。考据锚：'
        + 'ch416：金青结丹修士、住韩立附近、为人正派，邀韩立破古修遗址残阵（还人情）；'
        + 'ch417《以阵破阵》：胡月（白衫结丹修士，与金青同发现两颗古珠）、石蝶（红月岛石真人女儿、'
        + '筑基阵法高手、神情倨傲）、简兄（结丹中期高瘦修士）三人先到石屋会面；'
        + 'ch418：荒岛方圆千里、山丘土坡、土黄一片、无树无灵脉；往西百余里千丈黄土山、狂风飞沙走石；'
        + 'ch421：封灵柱（高约两丈、数人粗、巨力转三圈放倒，古修士封灵气或镇压鬼灵妖魔）；'
        + 'ch422《七霞莲》：封灵柱倒露大洞、黑隆隆寒风、白石阶深入地下走一刻钟；二十余丈方形大厅、'
        + '夜明珠照成乳白；七霞莲三色花苞+上空七色彩虹+千年石乳池；洁白如玉骸骨半躺池边、'
        + '头颅插尺许翠绿小箭钉地；ch423：骸骨异动，绿影（玄魂之体）窜出扑人。'
        + '玄骨夺舍曲魂、取肋骨里锦帕残图（指向虚天殿）这一段留给 outro（guxiu_out，打完 boss 后播），'
        + 'intro 不写夺舍，避免重复。本段为实时场景演绎，跨月/跨千里的路程并成一条长带连播。',
      title: '乱星海 · 古修遗址',
      // 四场一条长带，cam 依次 0 / 780 / 1560 / 2340（屏幕位 ≈ 世界 x + 240 − cam）。
      // 竖向口径（cam 不动时 sy = 378 + 局部 y）：dialog 框顶在 sy≈575，人的脚落在 sy≈505。
      // 场一/场二在荒岛土山（户外，opaque 铺土黄色），场三/场四在洞窟大厅（cavern+cavefloor，
      // 中途 tone 切 'cave' 把四边压暗）。
      opaque: '#c7b98f',
      tone: 'none',
      zones: [
        // ── 场一：荒岛土山 · 石屋会面 ──
        // 荒岛是「土山」，不是临海崖 —— 头顶就是天，底下铺黄土，几座灰白石屋。
        // 一坑：只铺地面不铺天，画面上半屏就是宣纸底 —— 用 sea 只取「天」，
        // horizon 抬得够高，海水那一截被黄土地面整个盖掉。
        { kind: 'sea', x: -240, y: -560, w: 720, h: 1000, horizon: 0.60, sun: 0.42,
          isles: [], glitter: 0, name: '荒岛的天' },
        // 黄土山：ch418「浑身土黄，不见一丝绿色」—— 土黄地面，不是海边的灰岩崖顶。
        { kind: 'ground', x: -240, y: -30, w: 720, h: 900, speed: 0.97, name: '荒岛黄土坡' },
        // 灰白石屋：ch418「几座石屋…颜色全都是千篇一律的灰白之色」—— 石化之术点化。
        { kind: 'house', x: -170, y: -150, w: 130, h: 96, fill: '#b8b4a8', roof: '#9a968c', block: true, name: '石屋' },
        { kind: 'house', x: 70, y: -140, w: 110, h: 86, fill: '#b8b4a8', roof: '#9a968c', block: true, name: '石屋' },
        { kind: 'house', x: 210, y: -70, w: 150, h: 110, fill: '#b0aca0', roof: '#8e8a80', block: true, name: '石屋·近' },
        // 飞沙：ch418「狂风大作，飞沙走石」—— 土黄尘雾，不是白雾
        { kind: 'mist', x: -240, y: -130, w: 720, h: 90, tint: '196,178,132', a: 0.28, name: '飞沙走石' },
        // 荒坡上的几块碎石，前后层次
        { kind: 'stoneblock', x: -200, y: 210, w: 110, h: 60, name: '荒坡碎石' },
        { kind: 'stoneblock', x: 180, y: 250, w: 130, h: 70, name: '荒坡碎石' },

        // ── 场二：土山背面 · 封灵柱大阵 ──
        // 封印大阵（array 古阵）+ 阵后一根封灵柱。柱要立在大阵之后，曲魂上前推柱。
        { kind: 'sea', x: 540, y: -560, w: 720, h: 1000, horizon: 0.60, sun: 0.40,
          isles: [], glitter: 0, name: '土山背面的天' },
        { kind: 'ground', x: 540, y: -160, w: 720, h: 980, speed: 0.97, name: '土山背面荒土' },
        // 封印大阵：一座压在山坡前的古阵，阵纹还亮着（ch421「大阵封印」）
        { kind: 'array', x: 620, y: -30, w: 320, h: 210, lit: 0.45, name: '封印大阵' },
        // 封灵柱：立在大阵正中偏后（阵眼上「压着一样东西」），cam 780 时屏幕位≈世界x-540，
        // 所以必须落在 540~1020 之间才拍得到 —— 原先写 1080 整根出画只露一条边。
        { kind: 'sealpillar', x: 810, y: -170, w: 54, h: 210, lit: 0, name: '封灵柱' },
        // 柱倒之洞：柱倒后才露出来（lit 0 → 1，由 zone 步触发）
        { kind: 'pitfall', x: 710, y: 40, w: 200, h: 170, lit: 0, name: '柱倒之洞' },
        // 阵前碎石
        { kind: 'stoneblock', x: 590, y: 200, w: 120, h: 66, name: '阵前碎石' },
        { kind: 'stoneblock', x: 950, y: 230, w: 130, h: 70, name: '柱旁碎石' },

        // ── 场三：地洞大厅 · 七霞莲与骸骨 ──
        // 洞窟大厅：cavern（岩腔顶）+ cavefloor（洞底），夜明珠照乳白（lamp 提亮）。
        // 一坑：把大厅画成室外的房子就错了 —— 它在地下，用 cavern+cavefloor 才有「洞」感。
        { kind: 'cavern', x: 1320, y: -700, w: 960, h: 1000, ceil: 400, seed: 7, name: '地洞大厅·岩腔' },
        { kind: 'cavefloor', x: 1320, y: 22, w: 960, h: 820, speed: 0.97, name: '大厅湿黑岩' },
        { kind: 'stalactite', x: 1340, y: -470, w: 40, h: 230, name: '洞顶钟乳' },
        { kind: 'stalactite', x: 2140, y: -480, w: 44, h: 250, name: '洞顶钟乳' },
        { kind: 'stalactite', x: 1500, y: -460, w: 34, h: 200, name: '洞顶钟乳' },
        // 夜明珠：大厅顶上的几颗，照成乳白（用 lamp 灯烛提亮）
        { kind: 'lamp', x: 1400, y: -360, w: 200, h: 90, name: '夜明珠·乳白光' },
        { kind: 'lamp', x: 1980, y: -370, w: 180, h: 84, name: '夜明珠·乳白光' },
        // 七霞莲 + 千年石乳池：大厅正中的水池（cam 1560 时屏幕位≈世界x-1320，必须落 1320~1800）
        { kind: 'qixialian', x: 1480, y: -20, w: 70, h: 76, name: '七霞莲' },
        // 洁白骸骨：半躺水池边，头颅插翠绿小箭（尺寸按人体比例，不能比活人大好几倍）
        { kind: 'skeleton', x: 1596, y: 6, w: 110, h: 68, lit: 0, name: '洁白骸骨' },

        // ── 场四：骸骨异动 · 绿影窜出 ──
        // 复用场三的大厅布景（同一空间），镜头推近骸骨，绿影（玄魂之体）窜出。
        { kind: 'cavern', x: 2100, y: -700, w: 960, h: 1000, ceil: 400, seed: 11, name: '大厅·近景岩腔' },
        { kind: 'cavefloor', x: 2100, y: 22, w: 960, h: 820, speed: 0.97, name: '大厅湿黑岩' },
        { kind: 'stalactite', x: 2120, y: -470, w: 40, h: 230, name: '洞顶钟乳' },
        { kind: 'lamp', x: 2140, y: -360, w: 180, h: 84, name: '夜明珠·乳白光' },
        // 骸骨推近（同一具，位置靠中），异动时 lit 拉到 1
        { kind: 'skeleton', x: 2368, y: 24, w: 128, h: 78, lit: 0, name: '异动的骸骨' }
      ],
      actors: [
        // 场一：韩立、曲魂、金青、胡月、石蝶、简兄（会面）
        { id: 'hanli', x: -120, y: 60, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'quhun', x: -40, y: 64, dir: 1, spr: 'quhun', scale: 2.10, show: true },
        { id: 'jinqing', x: -170, y: 40, dir: -1, spr: 'jinqing', scale: 2.20, show: true },
        { id: 'huyue', x: 60, y: 40, dir: -1, spr: 'shusheng', scale: 2.15, show: true },
        { id: 'shidie', x: 120, y: 46, dir: -1, spr: 'yanruyan', scale: 2.10, show: true },
        { id: 'jianxiong', x: 180, y: 40, dir: -1, spr: 'daoshi', scale: 2.20, show: true },
        // 场二：韩立曲魂绕到土山背面（金青等暂隐）
        // 场三/场四：进洞大厅
      ],
      steps: [
        // ── 场一：荒岛土山 · 石屋会面 ──
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '两个月后 · 荒岛' },
        { t: 'weather', kind: 'clear', speed: 1, label: '荒岛无风' },
        { t: 'say', li: [0], label: '金青找上门，古珠藏图样' },
        { t: 'act', who: 'jinqing', anim: 'beckon', dur: 1.1, dir: -1, label: '金青抬手相邀' },
        { t: 'say', li: [1], label: '两日后我来接你' },
        { t: 'say', li: [2], label: '这趟是还人情' },
        { t: 'say', li: [3], label: '飞了两个月，一座大岛' },
        { t: 'say', li: [4], label: '方圆千里，寸草不生' },
        { t: 'say', li: [5], label: '没灵脉，越不寻常越像有遗址' },
        { t: 'say', li: [6], label: '往西百余里，黄土大土山' },
        { t: 'say', li: [7], label: '狂风飞沙，落在石屋前' },
        { t: 'say', li: [8], label: '石门推开，走出两男一女' },
        { t: 'act', who: 'huyue', anim: 'bow', dur: 1.0, dir: -1, label: '胡月热情迎上' },
        { t: 'say', li: [9], label: '金道友，你们也到了' },
        { t: 'say', li: [10], label: '石蝶丑话说前面' },
        { t: 'say', li: [11], label: '金青传音，多担待' },

        // ── 场二：土山背面 · 封灵柱 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '绕到土山背面' },
        { t: 'cam', dx: 780, dy: 0, dur: 0.2, label: '镜头交到封灵柱' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '飞沙走石' },
        { t: 'actor', who: 'hanli', x: 620, y: 100, dir: 1, act: '', label: '韩立站到阵前' },
        { t: 'actor', who: 'quhun', x: 700, y: 100, dir: 1, label: '曲魂跟在身后' },
        { t: 'actor', who: 'jinqing', show: false, label: '金青等在阵外' },
        { t: 'actor', who: 'huyue', show: false, label: '胡月等在阵外' },
        { t: 'actor', who: 'shidie', show: false, label: '石蝶等在阵外' },
        { t: 'actor', who: 'jianxiong', show: false, label: '简兄等在阵外' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '封印大阵现形' },
        { t: 'say', li: [12], label: '阵后立着封灵柱' },
        { t: 'say', li: [13], label: '封灵柱封灵气、镇妖魔' },
        { t: 'say', li: [14], label: '石蝶说柱得转三圈' },
        { t: 'say', li: [15], label: '韩立暗吩咐，曲魂站出' },
        { t: 'say', li: [16], label: '曲魂说让我来' },
        // 曲魂推柱：上前 + 施巨力符 + 转柱
        { t: 'walk', who: 'quhun', to: [800, 96], speed: 128, dur: 1.5, label: '曲魂大步上前' },
        { t: 'act', who: 'quhun', anim: 'lift', dur: 0.9, dir: 1, label: '曲魂抱住石柱' },
        { t: 'say', li: [17], label: '转三圈，一把推倒' },
        { t: 'zone', name: '封灵柱', lit: 1, label: '石柱轰然倒地' },
        { t: 'zone', name: '柱倒之洞', lit: 1, label: '露出黑隆隆的大洞' },
        // 停留一拍：洞刚露出来那一下要让人看清（零时长的 zone 步一闪就过，
        // 实拍和实际播放都来不及看）
        { t: 'wait', dur: 1.4, label: '黑洞开着，石阶往下' },
        { t: 'zone', name: '封印大阵', lit: 0, label: '阵纹熄灭' },
        { t: 'say', li: [18], label: '柱倒露出大洞' },

        // ── 场三：地洞大厅 · 七霞莲与骸骨 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '沿阶而下' },
        { t: 'cam', dx: 1560, dy: 0, dur: 0.2, label: '镜头交到大厅' },
        { t: 'tone', v: 'cave', label: '深入地底，四边压暗' },
        { t: 'actor', who: 'hanli', x: 1440, y: 120, dir: 1, act: '', label: '韩立走进大厅' },
        { t: 'actor', who: 'quhun', x: 1520, y: 122, dir: 1, label: '曲魂跟着下来' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '夜明珠照得满室乳白' },
        { t: 'say', li: [19], label: '走一刻钟，方形大厅' },
        { t: 'say', li: [20], label: '水池边半躺一具骸骨' },
        { t: 'say', li: [21], label: '七霞莲，千年石乳' },
        { t: 'say', li: [22], label: '骸骨是什么人' },

        // ── 场四：骸骨异动 · 绿影窜出 ──
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '镜头推近骸骨' },
        { t: 'cam', dx: 2340, dy: 0, dur: 0.25, label: '镜头交到骸骨' },
        { t: 'actor', who: 'hanli', x: 2260, y: 130, dir: 1, act: '', label: '韩立盯着骸骨' },
        { t: 'actor', who: 'quhun', x: 2320, y: 132, dir: 1, label: '曲魂护在身侧' },
        { t: 'fade', from: 1, to: 0, dur: 0.6, label: '骸骨忽然动了一下' },
        { t: 'say', li: [23], label: '骸骨一阵模糊，指骨动了一下' },
        { t: 'zone', name: '异动的骸骨', lit: 1, label: '眼眶里点起一点绿' },
        { t: 'say', li: [24], label: '一道绿影窜出' },
        { t: 'say', li: [25], label: '玄魂之体，元婴期才炼得出' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场，接守阵战' }
      ]
    },
    xutian: {
      canon: '原著第三卷·魔道入侵。第431~436章 + 第458章（千丈天上的白玉宫殿→玉壁通道→'
        + '玉柱大厅群修→玄骨传音联手→极阴祖师认出血玉蜘蛛→星宫执法长老只管外殿→'
        + '第四日白玉石门落下、传送阵→内殿冰火道大峡谷）。考据锚：'
        + 'ch431《虚天殿》：三百年一开；百余丈白玉宫殿悬千丈高空、外罩金色光罩；'
        + '殿门上方三个斗大银色古文「虚天殿」，望久则目痛；入门两三丈宽、三四十丈高的玉壁通道，'
        + '神识探去被禁制弹回；尽头三四百丈大厅、数十根数人粗玉柱刻珍禽异兽各不相同，'
        + '修士各占一柱或站或坐；'
        + 'ch432《极阴祖师》：玄骨上人少年形孤坐一角；青易居士黄袍白眉捧竹简；'
        + '温夫人洁白衣擦乌黑长剑；六连殿苗长老；'
        + 'ch433《九曲灵参》：玄骨传音「你想不想结成元婴」→提议联手除极阴、以九曲灵参为酬'
        + '（天地灵气所化，能变幻动物昆虫、钻土入木，倍增凝婴把握）；'
        + 'ch435《虚天鼎、补天丹》：极阴祖师（附身乌丑）入厅；青易居士道破血玉蜘蛛是取虚天鼎'
        + '最佳灵兽（远胜火蟒与金丝蚕）、极阴遂不敢杀韩立；星宫两位白衣执法长老只监督外殿、'
        + '内殿不进、遇难不救；玄骨提醒「星宫不是善碴，正魔势大就打压谁」；'
        + 'ch436《紫灵再遇》：第四日白玉石门落下封厅、地面石板升起丈许传送阵，'
        + '星宫长老先走、万天明一伙跟走、玄骨混在其中；阵一消失要一个月后才再现；'
        + 'ch458：冰火道大峡谷，青黑两色巨山自中间一裂到底，两条通道各立石碑「玄晶道」'
        + '（白寒之气 + 厉风）与「熔岩路」（炙热之风），踏入即被禁制随机传送、不能腾空只能步行。'
        + '玄骨散、乾蓝冰焰裹鼎、补天丹与玄阴经、四家争鼎、二层偏殿遇元瑶这一段'
        + '全部留给 outro（xutian_out，打完 boss 后播），intro 收在「踏进熔岩路」这个钩子上。'
        + '本段为实时场景演绎，跨四处地界并成一条长带连播。',
      title: '乱星海 · 虚天殿',
      // 五场一条长带，cam 依次 0 / 900 / 1800 / 2600 / 3500
      // （屏幕位 ≈ 世界 x + 240 − cam.dx，所以每场取景带是 [dx−240, dx+240]）。
      // 竖向口径（cam 不动时 sy = 378 + 局部 y）：dialog 框顶在 sy≈575，
      // 脚落在 sy≈505 → 站立的人 y≈110（ch/2 ≈ 16）。
      opaque: '#8496a8',
      tone: 'none',
      zones: [
        // ── 场一：千丈天上 · 虚天殿外 ──
        // 宫殿悬在千丈空中：底下没有地，只有几带云托着殿基，所以只刷「殿前玉阶平台」。
        // 一坑：先画 skyhall 再画平台 —— 反过来云带会压到台上，殿就像坐在云里。
        { kind: 'skyhall', x: -500, y: -320, w: 1000, h: 380, lit: 1, block: true, name: '虚天殿·千丈天上' },
        { kind: 'paved', x: -500, y: 60, w: 1000, h: 640, speed: 0.96, jade: true, name: '殿前玉阶平台' },

        // ── 场二：玉壁通道 ──
        // 两三丈宽、三四十丈高：洞口宽只占 0.10（写成 0.30 就成了「大厅立面」）。
        { kind: 'jadecorr', x: 400, y: -378, w: 1000, h: 900, mouth: 0.11, topFrac: 0.10, botFrac: 0.54,
          lit: 1, speed: 0.94, name: '玉壁通道' },

        // ── 场三：玉柱大厅（群修各占一柱） ──
        { kind: 'jadehall', x: 1300, y: -378, w: 1000, h: 900, cols: 5, lit: 1, speed: 0.96, name: '玉柱大厅' },

        // ── 场四：大厅另一角（极阴入厅 / 星宫长老 / 石门落下 / 传送阵） ──
        { kind: 'jadehall', x: 2100, y: -378, w: 1000, h: 900, cols: 4, lit: 1, speed: 0.96, name: '大厅另一角' },
        // 白玉石门：lit 0 是门洞开着，lit 1 是门板落到底（第四日封厅）
        { kind: 'jadedoor', x: 2478, y: -152, w: 124, h: 242, lit: 0, name: '白玉石门' },
        // 传送阵：石板上的古阵，阵纹亮起才成路
        { kind: 'array', x: 2596, y: 96, w: 244, h: 150, lit: 0, name: '厅心传送阵' },

        // ── 场五：内殿 · 冰火道大峡谷 ──
        // 青黑两色巨山自中间一裂到底；左冷（玄晶道）右热（熔岩路），靠色温分左右。
        { kind: 'canyon', x: 3000, y: -378, w: 1000, h: 900, split: 0.46, horizon: 0.42, lit: 1, speed: 0.92, name: '冰火道大峡谷' },
        { kind: 'stele', x: 3258, y: 26, w: 34, h: 88, name: '玄晶道石碑' },
        { kind: 'stele', x: 3612, y: 22, w: 34, h: 88, name: '熔岩路石碑' },
        { kind: 'mist', x: 3006, y: -210, w: 430, h: 130, tint: '208,236,246', a: 0.30, name: '玄晶道寒气' },
        { kind: 'mist', x: 3470, y: -180, w: 430, h: 120, tint: '228,148,92', a: 0.24, name: '熔岩路热风' }
      ],
      actors: [
        // 场一：韩立与曲魂踏进殿门
        { id: 'hanli', x: -80, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'quhun', x: -10, y: 112, dir: 1, spr: 'quhun', scale: 2.10, show: true },
        // 场三：大厅群像（先到的修士各占一柱 + 三位老怪）。默认隐匿，按分镜逐个现身。
        { id: 'xuangu', x: 1620, y: 96, dir: 1, spr: 'xuangu', scale: 2.30, show: false },
        { id: 'qingyi', x: 1876, y: 104, dir: -1, spr: 'qingyi', scale: 2.20, show: false },
        { id: 'wenfuren', x: 1948, y: 100, dir: -1, spr: 'yanruyan', scale: 2.15, show: false },
        { id: 'manhuzi', x: 1586, y: 92, dir: 1, spr: 'mo2', scale: 2.35, show: false },
        { id: 'sanxiu1', x: 1660, y: 86, dir: 1, spr: 'daoshi', scale: 2.00, show: false },
        { id: 'sanxiu2', x: 2004, y: 84, dir: -1, spr: 'shusheng', scale: 1.95, show: false },
        // 场四：极阴祖师（附身乌丑）+ 星宫两位执法长老
        { id: 'jiyin', x: 2408, y: 104, dir: 1, spr: 'jiyin', scale: 2.30, show: false },
        { id: 'wuchou', x: 2470, y: 108, dir: 1, spr: 'mo', scale: 2.10, show: false },
        { id: 'zg1', x: 2642, y: 84, dir: -1, spr: 'xinggong', scale: 2.10, show: false },
        { id: 'zg2', x: 2706, y: 84, dir: -1, spr: 'xinggong', scale: 2.10, show: false }
      ],
      steps: [
        // ── 场一：千丈天上 · 白玉宫殿 ──
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '虚天殿 · 三百年一开' },
        { t: 'weather', kind: 'clear', speed: 1, label: '千丈高空，无风' },
        { t: 'say', li: [0], label: '千丈天上悬着一座白玉宫殿' },
        { t: 'say', li: [1], label: '门楣三个斗大银字' },
        { t: 'say', li: [2], label: '凭空悬着，托着的是金光' },
        { t: 'say', li: [3], label: '残图的来路' },
        { t: 'walk', who: 'hanli', to: [-30, 110], speed: 74, dur: 1.2, label: '韩立走向殿门' },
        { t: 'act', who: 'hanli', anim: 'gaze', dur: 1.0, dir: 1, label: '抬头看那三个银字' },

        // ── 场二：玉壁通道 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '踏进殿门' },
        { t: 'cam', dx: 900, dy: 0, dur: 0.2, label: '镜头交到玉壁通道' },
        { t: 'actor', who: 'hanli', x: 840, y: 112, dir: 1, act: '', label: '韩立走进玉壁通道' },
        { t: 'actor', who: 'quhun', x: 900, y: 114, dir: 1, label: '曲魂跟在身后' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '玉壁通道，神识被弹回' },
        { t: 'say', li: [4], label: '两三丈宽、三四十丈高的玉壁通道' },
        { t: 'say', li: [5], label: '神识都伸不进去' },

        // ── 场三：玉柱大厅 · 群修与三位老怪 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '通道尽头一亮' },
        { t: 'cam', dx: 1800, dy: 0, dur: 0.22, label: '镜头交到玉柱大厅' },
        { t: 'actor', who: 'hanli', x: 1700, y: 112, dir: 1, act: '', label: '韩立走进大厅' },
        { t: 'actor', who: 'quhun', x: 1760, y: 114, dir: 1, label: '曲魂跟在侧后' },
        { t: 'actor', who: 'sanxiu1', show: true, label: '柱后立着一个先到的散修' },
        { t: 'actor', who: 'sanxiu2', show: true, label: '另一根柱子下也坐着人' },
        { t: 'actor', who: 'manhuzi', show: true, label: '蛮胡子独占一根柱子' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '三四百丈大厅，数十根玉柱' },
        { t: 'say', li: [6], label: '三四百丈大厅，数十根玉柱' },
        { t: 'say', li: [7], label: '各占一柱，谁也不看谁' },
        { t: 'say', li: [8], label: '乱星海结丹大半在此' },
        { t: 'actor', who: 'xuangu', show: true, label: '角落里的少年修士' },
        { t: 'say', li: [9], label: '角落孤零零坐着一个少年模样的修士' },
        { t: 'say', li: [10], label: '玄骨上人，眼里没有活人的东西' },
        { t: 'act', who: 'xuangu', anim: 'gaze', dur: 1.1, dir: 1, label: '玄骨抬眼' },
        { t: 'actor', who: 'qingyi', show: true, label: '黄袍白眉的老儒生踱进来' },
        { t: 'say', li: [11], label: '黄袍白眉老儒生，青易居士' },
        { t: 'act', who: 'qingyi', anim: 'read', dur: 1.2, dir: -1, label: '青易居士翻那卷竹简' },
        { t: 'actor', who: 'wenfuren', show: true, label: '另一边白衣美妇在擦剑' },
        { t: 'say', li: [12], label: '白衣美妇低头擦乌黑长剑' },
        { t: 'act', who: 'wenfuren', anim: 'wipe', dur: 1.3, dir: -1, label: '擦得极慢，像在数纹' },
        { t: 'say', li: [13], label: '一道传音钻进耳中' },

        // ── 场三续：玄骨传音 · 九曲灵参 ──
        { t: 'act', who: 'hanli', anim: 'refuse', dur: 0.9, dir: 1, label: '韩立脚步一顿' },
        { t: 'say', li: [14], label: '你想不想结成元婴' },
        { t: 'say', li: [15], label: '隔着半个大厅，他连头都没抬' },
        { t: 'say', li: [16], label: '我要极阴的命，九曲灵参归你' },
        { t: 'say', li: [17], label: '九曲灵参，天地灵气所化' },
        { t: 'say', li: [18], label: '口头盟约，翻脸比翻书快' },
        { t: 'act', who: 'hanli', anim: 'fist', dur: 0.9, dir: 1, label: '韩立抱拳应下' },
        { t: 'say', li: [19], label: '成交' },
        { t: 'say', li: [20], label: '在这殿里谁都别信，包括我' },

        // ── 场四：极阴祖师 · 血玉蜘蛛 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '殿门又是一暗' },
        { t: 'cam', dx: 2600, dy: 0, dur: 0.25, label: '镜头交到大厅另一角' },
        { t: 'actor', who: 'hanli', x: 2560, y: 112, dir: -1, act: '', label: '韩立退到柱侧' },
        { t: 'actor', who: 'quhun', x: 2600, y: 114, dir: -1, label: '曲魂护在身侧' },
        { t: 'actor', who: 'xuangu', show: false, label: '玄骨退回暗处' },
        { t: 'actor', who: 'qingyi', show: false, label: '青易居士退开半步' },
        { t: 'actor', who: 'wenfuren', show: false, label: '温夫人不再抬头' },
        { t: 'actor', who: 'manhuzi', show: false, label: '蛮胡子靠回柱上' },
        { t: 'actor', who: 'jiyin', show: true, label: '披发老者缓步进来' },
        { t: 'actor', who: 'wuchou', show: true, label: '身后跟着面色发青的年轻人' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '极阴祖师入厅' },
        { t: 'say', li: [21], label: '披发老者进来，跟着面色发青的年轻人' },
        { t: 'say', li: [22], label: '极阴祖师，附身乌丑' },
        { t: 'act', who: 'jiyin', anim: 'point', dur: 1.1, dir: 1, label: '极阴抬手一指韩立袖口' },
        { t: 'say', li: [23], label: '目光落在袖口上' },
        { t: 'say', li: [24], label: '血玉蜘蛛，你身上有一只' },
        { t: 'say', li: [25], label: '他不看我的脸，看我的袖子' },
        { t: 'say', li: [26], label: '这东西比你的命值钱' },
        { t: 'actor', who: 'qingyi', show: true, label: '青易居士搁下竹简' },
        { t: 'say', li: [27], label: '青易居士慢悠悠开了口' },
        { t: 'say', li: [28], label: '血玉蜘蛛天生能扯断禁制丝' },
        { t: 'say', li: [29], label: '原来他从一开始就没打算杀我' },
        { t: 'actor', who: 'zg1', show: true, label: '殿顶落下一名白衣长老' },
        { t: 'actor', who: 'zg2', show: true, label: '另一名长老落在半空' },
        { t: 'say', li: [30], label: '两名白衣长老，须发如银' },
        { t: 'say', li: [31], label: '星宫只管外殿，内殿不进' },
        { t: 'say', li: [32], label: '星宫不是善碴，正魔谁势大就压谁' },

        // ── 场四续：白玉石门落下 · 传送阵 ──
        { t: 'zone', name: '白玉石门', lit: 1, label: '第四日，白玉石门轰然落下' },
        { t: 'say', li: [33], label: '第四日白玉石门落下' },
        { t: 'zone', name: '厅心传送阵', lit: 1, label: '石板上的阵纹亮起白芒' },
        { t: 'say', li: [34], label: '厅心石板上传送阵亮起白芒' },
        { t: 'say', li: [35], label: '星宫长老先走，玄骨混在里头' },
        { t: 'say', li: [36], label: '阵一关，再等一个月' },
        { t: 'walk', who: 'jiyin', to: [2536, 108], speed: 92, dur: 1.0, label: '极阴从韩立身边走过' },
        { t: 'say', li: [37], label: '极阴祖师从他身边走过' },
        { t: 'say', li: [38], label: '跟紧我，你比鼎还贵重' },

        // ── 场五：内殿 · 冰火道 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '阵光散去' },
        { t: 'cam', dx: 3500, dy: 0, dur: 0.25, label: '镜头交到冰火大峡谷' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '谷里一半寒气一半热风' },
        { t: 'actor', who: 'hanli', x: 3380, y: 112, dir: 1, act: '', label: '韩立落在谷口' },
        { t: 'actor', who: 'quhun', x: 3432, y: 114, dir: 1, label: '曲魂跟在身后' },
        { t: 'actor', who: 'jiyin', x: 3320, y: 104, dir: 1, label: '极阴祖师已在谷口' },
        { t: 'actor', who: 'xuangu', x: 3462, y: 98, dir: 1, show: true, label: '玄骨也在' },
        { t: 'actor', who: 'wuchou', x: 3372, y: 106, dir: 1, label: '乌丑紧跟极阴' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '青黑两色的巨山一裂到底' },
        { t: 'say', li: [39], label: '青黑两色的巨山一裂到底' },
        { t: 'say', li: [40], label: '两块石碑，玄晶道与熔岩路' },
        { t: 'say', li: [41], label: '被禁制随机传送，只能走' },
        { t: 'say', li: [42], label: '走熔岩路，你身上有辟火的东西' },
        { t: 'say', li: [43], label: '泰阳诀、白犀佩、寒冰珠' },
        { t: 'walk', who: 'hanli', to: [3560, 120], speed: 86, dur: 1.4, label: '韩立抬脚踏进那条通红的路' },
        { t: 'say', li: [44], label: '热气扑上来，把眉毛燎得发卷' },
        { t: 'say', li: [45], label: '十不存三，看看我算不算那三个' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '收场，接玄骨战' }
      ]
    },
    waihai: {
      canon: '原著第四卷·风雷翅。第516章（千叶露须取八级妖兽身畔的伴妖草；外星海黑石城见闻最高七级）'
        + ' + 第542~547章（磷火潭礁石上撞见九级裂风兽风希→请入洞府→碧焰酒与软威胁→'
        + '珊瑚壁密室半年→意外突破结丹后期→毒蛟龟妖登场→风雷翅的来历与三妖分工→'
        + '混沌邪气的钩子→地火炼器室与雷鹏骨翅）。考据锚：'
        + 'ch542：青袍妖修头束银冠、脚穿麻鞋、两眼碧绿细小、长有角质尖鼻，其余与人族男子无异；'
        + '「刚刚经历完化形的第二阶」=九级；灵兽袋被劈手抢去又抛还；韩立吞乾蓝冰珠欲自爆；'
        + '「现在和你们人类开战的，只是附近海族的事情，风某可不受他们管辖。我只是喜欢这里的磷火潭」；'
        + '青球带下深水潭，水下只有巴掌大的白色怪鱼；巨大黑石门；嵌龙眼大珍珠的五光十色通道'
        + '（珠取自活了上千年的通灵贝类）；珊瑚装饰的艳丽大厅、洁白晶莹玉桌、四角古鼎插黑色香烛；'
        + 'ch543：「在下风希」/韩立自报姓厉；道破敛气术乃本族故人秘传；未动手的真正原因是木属性功法精纯；'
        + '金壶白玉杯倒碧绿碧焰酒，百余年一坛、须化形阶妖丹做主料、只裂风兽一族酿得；'
        + '软威胁原句「怎么！害怕风某在酒中做什么手脚？……弹指之间的功夫！」；'
        + '「厉道友执意不喝此酒的话，后果怎样，道友应该很清楚吧！」；'
        + '「我若饮下此酒，还无法突破瓶颈呢？」→「那厉道友就没有什么用处了……就拿道友的性命来抵偿一二吧」；'
        + '「好，我喝！」；火红石壁（巨大珊瑚礁削成）上的丈许洞口，半年为期；'
        + 'ch544：丹火全开＋万年灵液续火；乾蓝冰珠在腹中不稳，情急以碧焰酒裹珠；'
        + '意外突破结丹后期，可同时喷二十四柄青竹蜂云剑；半年期满；'
        + 'ch545：二妖登场（蛟首钢尾、浑身血红鳞片的毒蛟，龟壳青面、身材高大异常的龟妖，皆八级天地灵族真海族）；'
        + '「见了他们尽量少说话」；毒蛟「人类，你以前见过我？」→韩立「在下是第一次见前辈」→'
        + '捏碎硕大珍珠「人类个个都是狡诈狡猾之辈」；风雷翅来历（古修士遗址里化形末期雷鹏的银色骸骨、'
        + '残存骨翅仍含惊人雷电之力、「学人类法宝一样将这对雷翅安在身上」、须掺风属性才好操纵）；'
        + '三妖分工（毒蛟龟妖土属性法阵融合雷力、风希风属性相合、韩立木属性中和细微差别）；'
        + '钩子「人类喝了年许之后，体内就会多出一丝混沌邪气出来……最终灵力自爆而亡」、'
        + '条件=翅炼成方解、失败则「在下发泄怒气的第一个祭品」；'
        + 'ch546：当面再点混沌魔气（击杀魔道修士炼化而来）、支走韩立巩固境界；'
        + 'ch547：青色玉璧上的拱形小门→地火炼器室（十余丈方形台子、池中火红之焰、台周已布好炼制法阵）→'
        + '风希抛储物袋放出一对丈许大小白骨磷磷的骨翅（一只缺上半截翅尖、一只破烂残缺、残骨银光闪闪威压庞大）→'
        + '三妖白蓝黄三色妖气施法、火团包裹、蓝黄灵丝补成完整形态、白球雷鸣化银白灵丝、五色光罩罩下→'
        + '韩立盘坐一角同样被光罩困住、灵力被缓缓吸去（「只是把他当作一块巨大灵石来使用」）。'
        + '暗算（ch549）／风灵劲／万年灵乳骗三妖分饮／噬蛟（ch551）／夺翅／被风希与妙鹤追半个外星海，'
        + '全部留给 outro（waihai_out，打完 boss 后播），intro 收在「三妖施法、韩立被困在光罩里」这个钩子上。'
        + '本段为实时场景演绎，跨四处地界（磷火潭礁石 → 珍珠通道 → 珊瑚大厅／珊瑚密室 → 地火炼器室）连播。',
      title: '乱星海 · 外星海',
      // 四条 band，cam 依次 0 / 800 / 1600 / 2400
      // （屏幕位 ≈ 世界 x + 240 − cam.dx，所以每场取景带是 [dx−240, dx+240]）。
      // 竖向口径（cam 不动时 sy = 378 + 局部 y）：dialog 框顶在 sy≈575，
      // 脚落在 sy≈505 → 站立的人 y≈110（ch/2 ≈ 16）。
      // 场三 一间屋两套布景：珊瑚大厅与珊瑚密室叠在同一 band 里，靠 zone show 互换
      // （黑场一盖一开，读作「半年过去」），省掉一条多余的长带。
      opaque: '#1a2430',
      tone: 'none',
      zones: [
        // ── 场一：外星海 · 磷火潭礁石滩 ──
        { kind: 'reef', x: -420, y: -378, w: 1000, h: 900, horizon: 0.33, shore: 0.545, lit: 1, name: '磷火潭' },

        // ── 场二：水下 · 黑石门与珍珠通道 ──
        // mouth 0.20 → 0.17：洞口再窄一档，两侧壁才收得出「通道」的透视
        { kind: 'pearlcorr', x: 560, y: -378, w: 480, h: 900, mouth: 0.24, topFrac: 0.16, botFrac: 0.46,
          lit: 1, speed: 0.94, name: '珍珠通道' },

        // ── 场三A：珊瑚大厅（碧焰酒 / 二妖 / 风雷翅 / 混沌魔气） ──
        { kind: 'coralhall', x: 1260, y: -378, w: 620, h: 900, floorFrac: 0.555,
          tableX: 0.50, tableW: 0.24, lit: 1, speed: 0.96, name: '珊瑚大厅' },

        // ── 场三B：珊瑚壁里的密室（半年） ── 先藏，进洞后调出来盖住大厅
        { kind: 'jadecell', x: 1260, y: -378, w: 620, h: 420, hidden: true, block: true, name: '密室石壁' },
        { kind: 'jadefloor', x: 1260, y: 42, w: 620, h: 520, hidden: true, speed: 0.96, name: '密室地面' },
        { kind: 'jadetai', x: 1500, y: 56, w: 150, h: 70, hidden: true, name: '玉榻' },

        // ── 场四：地火炼器室（雷鹏骨翅） ──
        // doorX 0.10 时拱门正好卡在画幅左缘（只露半个），挪到 0.26 才在画里
        { kind: 'forge', x: 2160, y: -378, w: 480, h: 900, pitTop: 0.395, floorFrac: 0.555,
          doorX: 0.105, lit: 0.7, speed: 0.94, name: '地火炼器室' },
        // 骨翅：立在地火池上方，二妖施法之后才放出来
        { kind: 'bones', x: 2210, y: -304, w: 380, h: 340, lit: 1, hidden: true, name: '雷鹏骨翅' },
        // 五色光罩：罩住骨翅的那一层（大）+ 罩住韩立的那一层（小）。
        // 原著 ch547 的两句「五色光罩罩了下来」和「同样的罩子也生在他身上」是这一段的收口，
        // 第一版只有台词没有画面，收口成了两句空话。
        { kind: 'wardome', x: 2222, y: -276, w: 356, h: 300, five: true, hidden: true, name: '五色光罩' },
        { kind: 'wardome', x: 2266, y: 18, w: 108, h: 150, five: true, hidden: true, name: '韩立身上那层罩' }
      ],
      actors: [
        { id: 'hanli', x: 60, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'fengxi', x: -90, y: 110, dir: 1, spr: 'fengxi', scale: 2.55, show: false },
        // 二妖：化形初阶的八级妖修。y 必须跟人一个量级（110 上下）——
        // 第一版给的是 0~8，站到离地一百像素的半空，实拍就是两个飘在珊瑚丛里的影子。
        // 龟妖「身材高大异常」，scale 给到 3.10，比人高出一头才符合原文。
        { id: 'wujiao', x: 1450, y: 106, dir: 1, spr: 'wujiao', scale: 2.90, show: false },
        { id: 'guiyao', x: 1690, y: 104, dir: -1, spr: 'guiyao', scale: 3.10, show: false }
      ],
      steps: [
        // ── 场一：磷火潭 · 礁石上 ──
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '磷火潭 · 外星海' },
        { t: 'weather', kind: 'mist', speed: 0.85, label: '海上起了一层雾' },
        { t: 'say', li: [0], label: '他要的是长在八级妖兽身畔的伴妖草' },
        { t: 'say', li: [1], label: '礁石上守了半个多月' },
        { t: 'actor', who: 'fengxi', show: true, label: '身后多了一个人' },
        { t: 'actor', who: 'hanli', dir: -1, label: '韩立转身' },
        { t: 'say', li: [2], label: '你在附近逗留了这么长时间' },
        { t: 'say', li: [3], label: '银冠、麻鞋、碧绿细眼、角质尖鼻' },
        { t: 'say', li: [4], label: '哪是什么八级，九级' },
        { t: 'act', who: 'fengxi', anim: 'gaze', dur: 1.1, dir: 1, label: '风希眯着眼看他' },
        { t: 'say', li: [5], label: '你刚来那一天我就发现了' },
        { t: 'act', who: 'hanli', anim: 'palm', dur: 0.9, dir: -1, label: '十几道青芒护身' },
        { t: 'say', li: [6], label: '灵兽袋被抢走，又抛了回来' },
        { t: 'say', li: [7], label: '裂风兽。速度和瞬移差不多' },
        { t: 'act', who: 'hanli', anim: 'swallow', dur: 1.0, dir: -1, label: '一口吞下乾蓝冰珠' },
        { t: 'say', li: [8], label: '死之前，他要它陪葬' },
        { t: 'act', who: 'fengxi', anim: 'beckon', dur: 1.1, dir: 1, label: '风希抬手相邀' },
        { t: 'say', li: [9], label: '去在下真正的洞府坐客' },

        // ── 场二：水下 · 黑石门 → 珍珠通道 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '青球罩住两人，沉进水潭' },
        { t: 'cam', dx: 800, dy: 0, dur: 0.2, label: '镜头交到水底' },
        { t: 'actor', who: 'hanli', x: 750, y: 110, dir: 1, act: '', label: '韩立随光球下落' },
        { t: 'actor', who: 'fengxi', x: 682, y: 110, dir: 1, label: '风希在前引路' },
        { t: 'weather', kind: 'clear', speed: 1, label: '水底没有风' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '一顿饭的功夫，黑石门自行开了' },
        { t: 'say', li: [10], label: '一顿饭的功夫，黑石门自行开了' },
        { t: 'say', li: [11], label: '五光十色的通道，嵌满龙眼大的珍珠' },

        // ── 场三A：珊瑚大厅 · 碧焰酒 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '通道尽头是珊瑚装饰的大厅' },
        { t: 'cam', dx: 1600, dy: 0, dur: 0.25, label: '镜头交到珊瑚大厅' },
        { t: 'actor', who: 'hanli', x: 1640, y: 110, dir: -1, act: '', label: '韩立站到玉桌这一侧' },
        { t: 'actor', who: 'fengxi', x: 1500, y: 104, dir: 1, label: '风希立在对侧' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '珊瑚装饰的艳丽大厅' },
        { t: 'say', li: [12], label: '道友请坐，在下风希' },
        { t: 'act', who: 'fengxi', anim: 'sit', dur: 1.2, dir: 1, hold: true, label: '风希先坐下' },
        { t: 'act', who: 'hanli', anim: 'sit', dur: 1.2, dir: -1, hold: true, label: '韩立依言坐在对面' },
        { t: 'say', li: [13], label: '在下姓厉' },
        { t: 'say', li: [14], label: '没动手，是因为阁下修的是木属性功法' },
        { t: 'act', who: 'fengxi', anim: 'pour', dur: 1.3, dir: 1, label: '金壶白玉杯，注出碧绿一线' },
        { t: 'say', li: [15], label: '金壶白玉杯，酒香灌满大厅' },
        { t: 'say', li: [16], label: '百余年才酿得一坛' },
        { t: 'act', who: 'fengxi', anim: 'point', dur: 1.0, dir: 1, label: '风希眼中寒光一闪' },
        { t: 'say', li: [17], label: '害怕风某在酒中做什么手脚' },
        { t: 'say', li: [18], label: '晚辈还是想先弄明白' },
        { t: 'say', li: [19], label: '化形阶妖丹做主料，只有裂风族酿得出来' },
        { t: 'say', li: [20], label: '执意不喝的话，后果怎样' },
        { t: 'say', li: [21], label: '我若饮下此酒，还无法突破瓶颈呢' },
        { t: 'act', who: 'fengxi', anim: 'taunt', dur: 1.0, dir: 1, label: '风希冷笑一声' },
        { t: 'say', li: [22], label: '就拿道友的性命来抵偿一二吧' },
        { t: 'say', li: [23], label: '厅里静了一瞬' },
        { t: 'act', who: 'hanli', anim: 'fist', dur: 0.9, dir: -1, label: '韩立深吸一口气' },
        { t: 'say', li: [24], label: '好，我喝' },
        { t: 'act', who: 'hanli', anim: 'swallow', dur: 1.1, dir: -1, label: '单掌一拍桌面，碧绿一线入口' },
        { t: 'say', li: [25], label: '连滋味都没尝出来' },
        { t: 'say', li: [26], label: '一面火红的石壁，是珊瑚礁削成的' },
        { t: 'say', li: [27], label: '就在里面炼化，至多半年' },

        // ── 场三B：珊瑚密室 · 半年 ── 黑场里一换布景
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '洞口在他身后消失了' },
        { t: 'zone', name: '珊瑚大厅', show: false, label: '珊瑚壁合上了' },
        { t: 'zone', name: '密室石壁', show: true, label: '四壁满是麻点一样的小圆坑' },
        { t: 'zone', name: '密室地面', show: true, label: '室里的地面' },
        { t: 'zone', name: '玉榻', show: true, label: '只有一块青光闪闪的玉榻' },
        { t: 'actor', who: 'fengxi', show: false, label: '外面只剩风希' },
        { t: 'actor', who: 'hanli', x: 1575, y: 100, dir: 1, act: '', label: '韩立走到玉榻前' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '密室里只有一块玉榻' },
        { t: 'act', who: 'hanli', anim: 'sit', dur: 1.2, dir: 1, hold: true, label: '盘膝坐下' },
        { t: 'say', li: [28], label: '神识弹回来，禁制一层压一层' },
        { t: 'say', li: [29], label: '那就先炼' },
        { t: 'fade', from: 0, to: 1, dur: 0.6, label: '半年' },
        { t: 'say', li: [30], label: '半年。丹火日夜不停' },
        { t: 'act', who: 'hanli', anim: 'flame', dur: 1.4, dir: 1, label: '青色丹火裹住碧绿酒液' },
        { t: 'act', who: 'hanli', anim: 'pulse', dur: 1.3, dir: 1, label: '二十四柄青竹蜂云剑同时出' },
        { t: 'say', li: [31], label: '二十四柄青竹蜂云剑，结丹后期' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '半年之期刚过几日' },
        { t: 'actor', who: 'fengxi', x: 1700, y: 110, dir: -1, show: true, act: '', label: '珊瑚壁上开了一个孔洞' },
        { t: 'say', li: [32], label: '珊瑚壁上准时开了一个孔洞' },
        { t: 'say', li: [33], label: '厉道友出来吧，时间差不多了' },
        { t: 'say', li: [34], label: '恭喜道友进入后期' },
        { t: 'say', li: [35], label: '介绍另外两位挚友' },
        { t: 'say', li: [36], label: '见了他们尽量少说话' },

        // ── 场三C：回珊瑚大厅 · 二妖登场 ──
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '回到大厅' },
        { t: 'zone', name: '密室石壁', show: false, label: '石壁退开' },
        { t: 'zone', name: '密室地面', show: false, label: '地面换了' },
        { t: 'zone', name: '玉榻', show: false, label: '玉榻不在' },
        { t: 'zone', name: '珊瑚大厅', show: true, label: '珊瑚大厅回来了' },
        { t: 'actor', who: 'hanli', x: 1640, y: 110, dir: -1, act: '', label: '韩立回到玉桌前' },
        { t: 'actor', who: 'fengxi', x: 1500, y: 104, dir: 1, label: '风希招呼他坐下' },
        { t: 'actor', who: 'wujiao', show: true, label: '桌对面多了一条蛟' },
        { t: 'actor', who: 'guiyao', show: true, label: '还有一个龟壳青面的' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '大厅里多出两个身影' },
        { t: 'say', li: [37], label: '一个蛟首钢尾，一个龟壳青面' },
        { t: 'say', li: [38], label: '毒蛟。雾海那边就是它' },
        { t: 'act', who: 'wujiao', anim: 'gaze', dur: 1.1, dir: 1, label: '毒蛟绿眼寒光一闪' },
        { t: 'say', li: [39], label: '人类，你以前见过我' },
        { t: 'act', who: 'hanli', anim: 'bow', dur: 1.1, dir: -1, label: '韩立把姿态放低' },
        { t: 'say', li: [40], label: '在下是第一次见前辈' },
        { t: 'act', who: 'wujiao', anim: 'clench', dur: 1.0, dir: 1, label: '五指一用力，珍珠化成粉末' },
        { t: 'say', li: [41], label: '一颗硕大的珍珠被捏成粉末' },
        { t: 'say', li: [42], label: '人类个个都是狡诈狡猾之辈' },

        // ── 场三C续：风雷翅与混沌魔气 ──
        { t: 'say', li: [43], label: '风某要炼的是一对通灵之翅' },
        { t: 'say', li: [44], label: '古修士遗址里一具上古巨鸟的残骸' },
        { t: 'say', li: [45], label: '化形末期的雷鹏' },
        { t: 'say', li: [46], label: '土属性融合雷力，木属性中和差别' },
        { t: 'act', who: 'fengxi', anim: 'seal', dur: 1.1, dir: 1, label: '风希嘴唇微动，向二妖传音' },
        { t: 'say', li: [47], label: '向二妖传音，桌下双手搅到一起' },
        { t: 'say', li: [48], label: '人类喝了年许，体内会多出一丝混沌邪气' },
        { t: 'say', li: [49], label: '邪气扩散，最终灵力自爆而亡' },
        { t: 'say', li: [50], label: '是不是翅炼成才有一条活路' },
        { t: 'say', li: [51], label: '若是失败，就是第一个祭品' },
        { t: 'say', li: [52], label: '元婴期修士也根除不了' },
        { t: 'say', li: [53], label: '我知道该怎么做' },
        { t: 'say', li: [54], label: '翅出炉之时，怕也是我小命不保之刻' },

        // ── 场四：地火炼器室 · 雷鹏骨翅 ──
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '两日后，青色玉璧裂开一扇拱形小门' },
        { t: 'cam', dx: 2400, dy: 0, dur: 0.25, label: '镜头交到地火炼器室' },
        { t: 'actor', who: 'hanli', x: 2240, y: 110, dir: 1, act: '', label: '韩立踏进地火室' },
        { t: 'actor', who: 'fengxi', x: 2450, y: 108, dir: -1, act: '', label: '风希已在室内' },
        { t: 'actor', who: 'wujiao', x: 2340, y: 106, dir: -1, label: '毒蛟站在阵眼上' },
        { t: 'actor', who: 'guiyao', x: 2520, y: 104, dir: -1, label: '龟妖站在另一侧' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '门里通红一片，炙热扑面' },
        { t: 'say', li: [55], label: '门里通红一片，炙热扑面' },
        { t: 'say', li: [56], label: '十余丈大的方形台子，中间是地火池' },
        { t: 'say', li: [57], label: '站在法阵的角落，提供木灵力即可' },
        { t: 'walk', who: 'hanli', to: [2320, 110], speed: 44, dur: 1.4, label: '韩立走到法阵一角' },
        { t: 'act', who: 'hanli', anim: 'sit', dur: 1.2, dir: 1, hold: true, label: '盘膝坐下' },
        { t: 'say', li: [58], label: '韩立走到法阵一角，盘膝坐下' },
        { t: 'act', who: 'fengxi', anim: 'throw', dur: 1.1, dir: -1, label: '风希一拍储物袋' },
        { t: 'zone', name: '雷鹏骨翅', show: true, label: '银光由小变大' },
        { t: 'say', li: [59], label: '一对丈许大小、白骨磷磷的骨翅' },
        { t: 'say', li: [60], label: '一只缺了上半截翅尖' },
        { t: 'say', li: [61], label: '这就是雷鹏之翅' },
        { t: 'zone', name: '地火炼器室', lit: 1, label: '法阵嗡鸣起来' },
        { t: 'say', li: [62], label: '三妖低吟，三色妖气腾起' },
        { t: 'say', li: [63], label: '火球裹住骨翅，灵丝补成完整形态' },
        { t: 'act', who: 'fengxi', anim: 'seal', dur: 1.4, dir: -1, label: '五道彩光汇成一点' },
        { t: 'zone', name: '五色光罩', show: true, label: '五道彩光汇成一点，罩了下来' },
        { t: 'zone', name: '韩立身上那层罩', show: true, label: '同样的罩子也生在他身上' },
        { t: 'say', li: [64], label: '五色光罩罩了下来' },
        { t: 'say', li: [65], label: '同样的罩子也生在他身上' },
        { t: 'say', li: [66], label: '灵力自行逸散，被罩子吸走' },
        { t: 'say', li: [67], label: '被当成一块巨大灵石在用' },
        { t: 'say', li: [68], label: '迟早，要让我出手' },
        { t: 'say', li: [69], label: '袖口里那只小瓶一直扣在掌心' },
        { t: 'fade', from: 0, to: 1, dur: 0.85, label: '收场，接毒蛟战' }
      ]
    },
    bianjie: {
      canon: '原著第五卷·慕兰边界大战。第758章（慕兰下挑战书、七日后决战）'
        + ' + 第759章（十场生死赌战同时开、每场押百余名俘虏、至阳与魏无涯各出一块庚精参战）'
        + ' + 第767章（天南钟声、修士化惊虹、杀气先起）'
        + ' + 第768~769章（场中先起白罩；阴罗宗房宗主放十名血尸自爆，血沫爬壁成血罗罩，只困不伤、可困十元婴半日）'
        + ' + 第770~772章（禁制珠 / 飞剑 / 千重峰 / 乾蓝冰焰 / 紫罗天火全无效，青色灯焰炼的雷珠破罩）'
        + ' + 第775章（乐上师以婴火点燃青铜古灯，九盏古灯排成品字，九朵灯焰汇成青焰，召出圣禽青孔雀）'
        + ' + 第777~778章（陆夫人放数千铜甲炼尸，三具尸王已结丹；啼魂兽化巨猿吸尽尸气）'
        + ' + 第779章（韩立以乾蓝冰焰与辟邪神雷灭杀陆夫人肉身与元婴）。考据锚：'
        + 'ch758 慕兰法士下书、约七日后再战；ch759 十场赌战同时开、各押百余名俘虏、'
        + '韩立因至阳上人与魏无涯各出一块庚精而参战；ch767 天南钟声一响、十道惊虹掠出、杀气先至；'
        + 'ch768 白罩先落、血尸自爆后血沫沿罩壁往上爬；ch769 血罗罩成形、阴罗宗房宗主所为、'
        + '十名血尸、只困不伤、可困元婴半日；ch770~772 诸般法宝与乾蓝冰焰、紫罗天火皆破不得，'
        + '唯青色灯焰所炼雷珠可破；ch775 乐上师燃九盏元明灯、青孔雀自灯焰升起；'
        + 'ch777~778 陆夫人放铜甲炼尸、啼魂兽吸尸气；ch779 韩立灭陆夫人。'
        + '抢灯（ch780~781）与圣禽溃散、突兀人断后（ch781~783）留给 outro（bianjie_out），'
        + 'intro 收在「先杀陆夫人、再动那盏灯」这个钩子上。本段为实时场景演绎，跨四处地界连播。',
      title: '天南 · 慕兰草原边界',
      // 四条 band，cam 依次 0 / 800 / 1600 / 2400
      // （屏幕位 ≈ 世界 x + 240 − cam.dx，每场取景带 [dx−240, dx+240]）。
      // 竖向口径同 waihai：站立的人 y≈110，脚落在 sy≈505，对白框顶在 sy≈575。
      opaque: '#1c2418',
      tone: 'none',
      zones: [
        // ── 场一：天南大营 ──
        { kind: 'ground', x: -420, y: -378, w: 1000, h: 900, lit: 1, speed: 0.98, grass: true, name: '草原大营地面' },
        { kind: 'house', x: -170, y: -132, w: 210, h: 100, fill: '#6e5a3f', roof: '#4a3c2a', block: true, name: '中军帐' },
        { kind: 'barricade', x: -30, y: 70, w: 120, h: 26, block: true, name: '营前拒马' },
        { kind: 'banner', x: -280, y: -196, w: 56, h: 168, red: true, name: '天南军旗' },
        { kind: 'crate', x: -360, y: 44, w: 130, h: 36, block: true, name: '军械筐' },
        { kind: 'crate', x: 110, y: 150, w: 80, h: 40, block: true, name: '军械箱' },

        // ── 场二：阵前 · 白罩与血变 ──
        { kind: 'ground', x: 560, y: -378, w: 1000, h: 900, lit: 1, speed: 0.97, grass: true, name: '阵前草地' },
        { kind: 'stele', x: 700, y: 20, w: 30, h: 92, block: true, name: '两军分界石碑' },
        { kind: 'barricade', x: 880, y: 130, w: 120, h: 26, block: true, name: '阵前拒马' },
        { kind: 'banner', x: 620, y: -200, w: 52, h: 160, red: true, name: '天南阵旗' },
        { kind: 'banner', x: 1260, y: -196, w: 54, h: 166, dark: true, name: '慕兰黑旗' },
        { kind: 'blooddome', x: 690, y: -150, w: 360, h: 340, hidden: true, a: 0, hole: 0, name: '血罗罩·阵前' },

        // ── 场三：血罗罩内 ──
        { kind: 'ground', x: 1360, y: -378, w: 1000, h: 900, lit: 1, speed: 0.96, grass: true, blood: true, name: '罩内草地' },
        { kind: 'mist', x: 1360, y: 120, w: 620, h: 240, tint: '96,54,48', a: 0.34, name: '罩内血雾·下' },
        { kind: 'blooddome', x: 1370, y: -190, w: 620, h: 460, hidden: true, a: 1, hole: 0, name: '血罗罩·罩内' },
        { kind: 'banner', x: 2200, y: -150, w: 56, h: 160, broken: true, name: '折断的天南阵旗' },
        { kind: 'boulder', x: 2280, y: 40, w: 120, h: 90, block: true, seed: 4, name: '草原巨石' },

        // ── 场四：陆夫人 · 九盏元明灯 ──
        // 布景顺序：草地 → 暮色天幕（盖住上半截）→ 地平线尘雾 → 血水 → 灯架 → 巨猿影
        { kind: 'ground', x: 2050, y: -378, w: 1200, h: 900, lit: 0.9, speed: 0.95, grass: true, blood: true, name: '灯下草地' },
        { kind: 'inkbg', x: 2050, y: -378, w: 1200, h: 390, mode: 'dusk', moonX: 0.18, moonY: 0.16, blend: '118,124,90', name: '暮色天幕' },
        { kind: 'duskmask', x: 2050, y: -30, w: 1200, h: 570, a: 0.42, top: '18,24,26', bot: '10,12,9', name: '暮色压地' },
        { kind: 'mist', x: 2050, y: -60, w: 1200, h: 90, tint: '122,106,86', a: 0.30, name: '地平线尘雾' },
        { kind: 'bloodpool', x: 2150, y: 190, w: 470, h: 150, hazard: true, name: '灯下血水' },
        { kind: 'lamprack', x: 2370, y: -210, w: 150, h: 290, block: true, hazard: true, name: '九盏元明灯' },
        { kind: 'beastshadow', x: 2110, y: -40, w: 180, h: 230, a: 0, name: '啼魂兽·巨猿影' },
        { kind: 'spiritburst', x: 2380, y: -270, w: 150, h: 150, a: 0, hidden: true, name: '青焰·圣禽现形' },
        { kind: 'reeds', x: 2050, y: 250, w: 1200, h: 115, a: 0.88, name: '前景草丛' },
        { kind: 'banner', x: 2175, y: -200, w: 60, h: 180, dark: true, name: '慕兰法旗' },
        { kind: 'boulder', x: 2600, y: 60, w: 140, h: 100, block: true, seed: 7, name: '灯下黑石' }
      ],
      actors: [
        { id: 'hanli', x: -40, y: 112, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'zhiyang', x: -150, y: 110, dir: 1, spr: 'zhiyang', scale: 2.55, show: true },
        { id: 'guard', x: 60, y: 112, dir: -1, spr: 'guard', scale: 2.20, show: true },
        { id: 'mo2', x: 930, y: 110, dir: -1, spr: 'mo2', scale: 2.50, show: false },
        { id: 'guixiu', x: 1740, y: 110, dir: -1, spr: 'guixiu', scale: 2.40, show: false },
        { id: 'lufuren', x: 2280, y: 110, dir: -1, spr: 'lufuren', scale: 2.60, show: false },
        { id: 'tongjia1', x: 2360, y: 110, dir: -1, spr: 'tongjia', scale: 2.70, show: false },
        { id: 'tongjia2', x: 2400, y: 108, dir: -1, spr: 'tongjia', scale: 2.70, show: false },
        { id: 'leshanshi', x: 2520, y: 110, dir: 1, spr: 'leshanshi', scale: 2.50, show: false },
        { id: 'shengqin', x: 2470, y: -190, dir: 1, spr: 'shengqin', scale: 3.20, show: false }
      ],
      steps: [
        // ── 场一：大营 · 挑战书 ──
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '慕兰草原边界 · 天南大营' },
        { t: 'weather', kind: 'mist', speed: 0.90, label: '草原上起了薄雾' },
        { t: 'say', li: [0], label: '枯河两岸扎着天南各派的大营' },
        { t: 'say', li: [1], label: '七日前慕兰的挑战书送到' },
        { t: 'act', who: 'zhiyang', anim: 'point', dur: 1.0, dir: 1, label: '至阳上人指案上战书' },
        { t: 'say', li: [2], label: '十场，每场押百余名俘虏' },
        { t: 'say', li: [3], label: '你替我压阵，庚精我出' },
        { t: 'act', who: 'hanli', anim: 'bow', dur: 1.0, dir: 1, label: '韩立应下' },
        { t: 'walk', who: 'hanli', to: [20, 112], speed: 70, dur: 1.6, label: '韩立上前一步' },
        { t: 'say', li: [4], label: '晚辈明白' },
        { t: 'prop', x: -50, y: 104, n: 'jade', s: 1.1, label: '案上摊着挑战书' },
        { t: 'say', li: [5], label: '十名元婴，两块庚精' },
        { t: 'act', who: 'zhiyang', anim: 'seal', dur: 1.1, dir: 1, label: '至阳抬手压住案角' },
        { t: 'say', li: [6], label: '钟声一响，十场同时开' },
        { t: 'prop', clear: true, label: '战书收起' },
        // 大营试手：帐前拒马是硬阻挡，军械箱也挡；两人只走位过招，不放弹道。
        // 起点用韩立/传令当前站位，避免入戏时瞬移；人物尺寸在 0.35 秒内缓到战斗尺寸。
        { t: 'duel', dur: 6.0, phase: 'ground', label: '大营 · 帐前试手',
          bounds: { x0: -210, x1: 210, y0: 10, y1: 240 },
          units: [
            { who: 'hanli', r: 16, spd: 210, side: 'a', aura: 'wood', scale: 3.00,
              keys: [{ t: 0, x: 20, y: 112 }, { t: 1.4, x: -60, y: 150 }, { t: 2.6, x: -70, y: 100 },
                     { t: 4.0, x: 30, y: 130 }, { t: 5.4, x: -40, y: 175 }],
              atk: [{ t: 2.8, dir: 1 }, { t: 4.9, dir: 1 }] },
            { who: 'guard', r: 15, spd: 190, side: 'a', aura: 'metal', scale: 2.80,
              keys: [{ t: 0, x: 60, y: 112 }, { t: 1.4, x: 40, y: 80 }, { t: 2.8, x: -30, y: 130 },
                     { t: 4.4, x: 60, y: 190 }, { t: 5.6, x: 130, y: 120 }],
              atk: [{ t: 3.6, dir: -1 }, { t: 5.1, dir: -1 }] }
          ],
          fx: [
            { t: 1.9, type: 'dust', x: 36, y: 86, life: 0.7 },
            { t: 2.8, type: 'slash', x: -58, y: 90, dir: 1, color: '#7ECE96' },
            { t: 3.6, type: 'slash', x: -74, y: 142, dir: -1, color: '#E2E8EE' },
            { t: 4.9, type: 'slash', x: 34, y: 122, dir: 1, color: '#7ECE96' }
          ] },
        { t: 'actor', who: 'guard', show: false, label: '传令退到帐后' },
        { t: 'say', li: [7], label: '袖里飞剑先按住' },

        // ── 场二：阵前 · 白罩 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '次日晌午' },
        { t: 'cam', dx: 800, dy: 0, dur: 0.2, label: '镜头交到阵前' },
        { t: 'actor', who: 'hanli', x: 790, y: 112, dir: 1, act: '', label: '韩立站到阵前' },
        { t: 'actor', who: 'zhiyang', x: 1010, y: 110, dir: 1, label: '至阳在罩外压阵' },
        { t: 'actor', who: 'mo2', show: true, label: '对面一名黑袍法士' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '杀气先到，雾往两边退' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '天南钟声一响' },
        { t: 'say', li: [8], label: '十道惊虹从两侧同时掠出' },
        { t: 'zone', name: '血罗罩·阵前', show: true, label: '场子中央先起一层白罩' },
        { t: 'say', li: [9], label: '白罩罩下来，壁上如有如无' },
        { t: 'say', li: [10], label: '先困人，不动手' },
        // 传令从阵外跟进来，先站到分界石侧后；入罩后不突兀出现。
        { t: 'actor', who: 'guard', show: true, x: 560, y: 112, dir: 1, label: '天南传令从阵外跟进' },
        { t: 'walk', who: 'guard', to: [660, 112], speed: 82, dur: 1.2, label: '守在分界石侧后' },
        { t: 'walk', who: 'hanli', to: [830, 112], speed: 68, dur: 1.6, label: '韩立踏进罩里' },
        { t: 'act', who: 'mo2', anim: 'throw', dur: 1.1, dir: -1, label: '黑袍法士袖口一抖' },
        { t: 'say', li: [11], label: '袖里飞出十几只储物袋' },
        { t: 'prop', x: 930, y: 96, n: 'pouch', s: 1.1, label: '储物袋落在地上' },
        { t: 'say', li: [12], label: '袋里是血尸' },
        { t: 'zone', name: '血罗罩·阵前', a: 1, label: '血尸自爆，血沫爬满罩壁' },
        { t: 'say', li: [13], label: '白罩一寸寸染成血色' },
        { t: 'prop', clear: true, label: '地上空袋被血水冲开' },
        { t: 'say', li: [14], label: '血罗罩，只困不伤' },
        { t: 'act', who: 'hanli', anim: 'palm', dur: 0.9, dir: 1, label: '韩立一掌拍上罩壁' },
        { t: 'say', li: [15], label: '十场赌战同时封死' },
        // 白罩内地面战：黑袍法士 mo2 对韩立，传令 guard 侧翼。
        // 石碑与阵前拒马都是硬阻挡，弹道会被石碑吃掉。
        { t: 'duel', dur: 7.0, phase: 'ground', label: '阵前 · 白罩内战',
          bounds: { x0: 600, x1: 1020, y0: 30, y1: 220 },
          units: [
            { who: 'hanli', r: 16, spd: 220, side: 'a', aura: 'wood', scale: 2.90,
              keys: [{ t: 0, x: 830, y: 112 }, { t: 1.2, x: 760, y: 110 }, { t: 2.2, x: 800, y: 130 },
                     { t: 3.0, x: 850, y: 110 }, { t: 4.2, x: 820, y: 180 }, { t: 5.8, x: 760, y: 140 }],
              atk: [{ t: 2.4, dir: 1 }, { t: 3.1, dir: 1 }, { t: 4.6, dir: 1 }] },
            { who: 'mo2', r: 16, spd: 205, side: 'b', aura: 'demon', scale: 2.90,
              keys: [{ t: 0, x: 930, y: 110 }, { t: 1.4, x: 860, y: 60 }, { t: 2.6, x: 700, y: 60 },
                     { t: 3.2, x: 840, y: 100 }, { t: 4.2, x: 930, y: 160 }, { t: 6.0, x: 990, y: 110 }],
              atk: [{ t: 2.8, dir: -1 }, { t: 3.5, dir: -1 }, { t: 5.2, dir: -1 }] },
            { who: 'guard', r: 15, spd: 200, side: 'a', aura: 'metal', scale: 2.70,
              keys: [{ t: 0, x: 660, y: 112 }, { t: 1.8, x: 740, y: 160 }, { t: 3.4, x: 860, y: 180 },
                     { t: 5.2, x: 700, y: 140 }],
              atk: [{ t: 4.2, dir: 1 }] }
          ],
          shots: [
            { t: 0.8, x: 1000, y: 80, ang: 2.83, spd: 280, r: 4, color: '#807494', side: 'b' },
            { t: 2.2, x: 780, y: 150, ang: -0.34, spd: 300, r: 3.5, color: '#7ECE96', side: 'a' },
            { t: 4.0, x: 740, y: 60, ang: 0.98, spd: 270, r: 4, color: '#807494', side: 'b' },
            { t: 5.0, x: 700, y: 140, ang: 0.10, spd: 300, r: 3.5, color: '#E2E8EE', side: 'a' }
          ],
          fx: [
            { t: 2.0, type: 'dust', x: 744, y: 62, life: 0.75 },
            { t: 2.4, type: 'slash', x: 794, y: 120, dir: 1, color: '#7ECE96' },
            { t: 2.8, type: 'slash', x: 806, y: 84, dir: -1, color: '#807494' },
            { t: 3.1, type: 'slash', x: 844, y: 100, dir: 1, color: '#7ECE96' },
            { t: 4.6, type: 'slash', x: 816, y: 168, dir: 1, color: '#7ECE96' }
          ] },
        { t: 'actor', who: 'mo2', show: false, label: '黑袍法士退进血雾' },

        // ── 场三：血罗罩内 ──
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '罩里罩外只剩血色' },
        { t: 'cam', dx: 1600, dy: 0, dur: 0.2, label: '镜头交到罩内' },
        { t: 'actor', who: 'hanli', x: 1580, y: 112, dir: 1, act: '', label: '韩立退到罩心' },
        { t: 'actor', who: 'guard', x: 1790, y: 112, dir: -1, label: '天南传令被血水逼到角落' },
        { t: 'actor', who: 'guixiu', show: true, label: '一名慕兰法士追进来' },
        { t: 'zone', name: '血罗罩·阵前', show: false, label: '场外那层收了' },
        { t: 'zone', name: '血罗罩·罩内', show: true, label: '四面都是血壁' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '罩里起了一层血雾' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '禁制一件件砸上去' },
        { t: 'say', li: [16], label: '禁制珠飞剑千重峰轮着上' },
        // 罩内改空中战：血壁之内不限足下，韩立木、传令金、慕兰法士阴。
        // 只保留外圈包围盒，不做地面阻挡；三层托浮在血雾里分色。
        { t: 'duel', dur: 8.0, phase: 'air', label: '血罗罩内 · 御器缠斗',
          bounds: { x0: 1400, x1: 1810, y0: -180, y1: 250 },
          units: [
            { who: 'hanli', r: 16, spd: 300, side: 'a', aura: 'wood', scale: 3.00,
              keys: [{ t: 0, x: 1580, y: 112 }, { t: 1.8, x: 1560, y: 10 }, { t: 3.6, x: 1585, y: -85 },
                     { t: 5.4, x: 1660, y: 20 }, { t: 7.2, x: 1560, y: 110 }],
              atk: [{ t: 2.6, dir: 1 }, { t: 5.6, dir: 1 }] },
            { who: 'guard', r: 15, spd: 235, side: 'a', aura: 'metal', scale: 2.80,
              keys: [{ t: 0, x: 1790, y: 112 }, { t: 1.8, x: 1720, y: 40 }, { t: 3.6, x: 1620, y: -60 },
                     { t: 5.4, x: 1500, y: 60 }, { t: 7.0, x: 1760, y: 100 }],
              atk: [{ t: 3.8, dir: -1 }, { t: 6.2, dir: 1 }] },
            { who: 'guixiu', r: 16, spd: 260, side: 'b', aura: 'demon', scale: 2.90,
              keys: [{ t: 0, x: 1740, y: 110 }, { t: 1.8, x: 1700, y: -40 }, { t: 3.6, x: 1625, y: -75 },
                     { t: 5.4, x: 1640, y: -40 }, { t: 7.2, x: 1740, y: 90 }],
              atk: [{ t: 3.0, dir: -1 }, { t: 5.0, dir: -1 }, { t: 7.1, dir: -1 }] }
          ],
          shots: [
            { t: 1.0, x: 1800, y: 40, ang: 2.85, spd: 300, r: 4, color: '#807494', side: 'b' },
            { t: 2.4, x: 1500, y: 130, ang: -0.79, spd: 330, r: 3.5, color: '#7ECE96', side: 'a' },
            { t: 3.8, x: 1620, y: -60, ang: -0.51, spd: 320, r: 3.5, color: '#E2E8EE', side: 'a' },
            { t: 5.0, x: 1640, y: -40, ang: 2.52, spd: 300, r: 4, color: '#807494', side: 'b' },
            { t: 6.4, x: 1660, y: 20, ang: 0.72, spd: 330, r: 3.5, color: '#7ECE96', side: 'a' }
          ],
          fx: [
            { t: 1.4, type: 'wind', x: 1660, y: -10, dir: 1 },
            { t: 3.0, type: 'slash', x: 1712, y: -52, dir: -1, color: '#807494' },
            { t: 3.8, type: 'slash', x: 1626, y: -72, dir: 1, color: '#E2E8EE' },
            { t: 5.0, type: 'slash', x: 1650, y: -28, dir: -1, color: '#807494' },
            { t: 5.8, type: 'wind', x: 1580, y: 30, dir: -1 },
            { t: 7.1, type: 'slash', x: 1740, y: 78, dir: -1, color: '#807494' }
          ] },
        { t: 'actor', who: 'hanli', x: 1580, y: 112, dir: 1, label: '韩立落回罩心' },
        { t: 'actor', who: 'guard', x: 1790, y: 112, dir: -1, label: '传令退到角落' },
        { t: 'actor', who: 'guixiu', x: 1740, y: 110, dir: -1, label: '法士退回罩壁' },
        { t: 'act', who: 'hanli', anim: 'flame', dur: 1.2, dir: 1, label: '紫罗天火贴住罩壁' },
        { t: 'say', li: [17], label: '紫罗天火也不行' },
        { t: 'prop', who: 'hanli', n: 'thunderball', hand: 1, s: 1, label: '掌心扣着一枚雷珠' },
        { t: 'say', li: [18], label: '青色灯焰炼过的雷珠' },
        { t: 'say', li: [19], label: '破不了罩，就先破它的眼' },
        { t: 'act', who: 'hanli', anim: 'throw', dur: 1.1, dir: 1, label: '雷珠按上罩壁' },
        { t: 'zone', name: '血罗罩·罩内', hole: 1, label: '雷珠炸开一道裂口' },
        { t: 'say', li: [20], label: '血罗罩裂开一道口子' },
        { t: 'say', li: [21], label: '罩破了，人才出得去' },
        { t: 'act', who: 'guard', anim: 'writhe', dur: 1.0, dir: -1, label: '传令倒在血水里' },
        { t: 'say', li: [22], label: '天南已倒了两个' },
        { t: 'say', li: [23], label: '十场里，我这一场先破' },

        // ── 场四：陆夫人 · 九盏元明灯 ──
        { t: 'fade', from: 0, to: 1, dur: 0.5, label: '裂口外透进一片青光' },
        { t: 'tone', v: 'dusk', label: '暮色压下来' },
        { t: 'cam', dx: 2360, dy: 0, dur: 0.55, label: '镜头交到灯下' },
        { t: 'actor', who: 'hanli', x: 2195, y: 112, dir: 1, act: '', label: '韩立提剑走出裂口' },
        { t: 'actor', who: 'leshanshi', show: true, x: 2530, y: 110, dir: -1, label: '乐上师立在灯架前' },
        { t: 'prop', who: 'leshanshi', n: 'bronzelamp', hand: 1, ho: 3, dy: 2, s: 1.7, label: '乐上师掌中托起青铜古灯' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '血雾压着地面走' },
        { t: 'fade', from: 1, to: 0, dur: 0.75, label: '九盏古灯同时燃起' },
        { t: 'say', li: [24], label: '乐上师托起青铜古灯，九盏排成品字' },
        { t: 'cam', dx: 2390, dy: 0, dur: 2.4, label: '镜头缓缓推过九盏灯' },
        { t: 'say', li: [25], label: '元明灯，慕兰族的传承之宝' },
        { t: 'zone', name: '青焰·圣禽现形', show: true, a: 1, label: '九朵灯焰汇成青焰' },
        { t: 'actor', who: 'shengqin', show: true, x: 2445, y: -230, label: '青孔雀在火里浮现' },
        { t: 'walk', who: 'shengqin', to: [2445, -282], speed: 26, dur: 1.6, label: '青孔雀自灯焰里升起' },
        { t: 'say', li: [26], label: '青孔雀吸着火灵气现形' },
        { t: 'act', who: 'leshanshi', anim: 'seal', dur: 1.2, dir: -1, label: '乐上师掐诀守住古灯' },
        { t: 'say', li: [27], label: '圣禽被乐上师召来了' },
        { t: 'actor', who: 'lufuren', show: true, x: 2345, y: 110, dir: -1, label: '陆夫人从阵后走出' },
        { t: 'actor', who: 'tongjia1', show: true, x: 2260, y: 110, dir: -1, label: '一队铜甲炼尸踏着血水' },
        { t: 'actor', who: 'tongjia2', show: true, x: 2300, y: 108, dir: -1, label: '三具尸王走在最前' },
        { t: 'act', who: 'lufuren', anim: 'point', dur: 1.1, dir: -1, label: '陆夫人抬手放出铜甲尸' },
        { t: 'say', li: [28], label: '铜甲炼尸，为首三具尸王' },
        // 灯下守灯战：四拍「拉角 → 断势 → 破中 → 灯前合围」。
        // 关键帧用「短促位移 + 同点停留」做出出招前的顿感，不再是全程匀速漂移；
        // 尸王一具被血池拖住、一具从灯侧绕后，最后一拍才形成夹击。
        // 灯楼是硬阻挡 + 灯焰危险区，血池是危险区（踏进去会被弹开、拖慢）。
        { t: 'duel', dur: 8.0, phase: 'ground', label: '灯下 · 守灯',
          bounds: { x0: 2150, x1: 2600, y0: 30, y1: 230 },
          units: [
            { who: 'hanli', r: 16, spd: 225, side: 'a', aura: 'wood', scale: 2.90,
              keys: [{ t: 0, x: 2195, y: 112 }, { t: 1.2, x: 2228, y: 118 },
                     { t: 2.2, x: 2265, y: 138 }, { t: 2.8, x: 2265, y: 138 },
                     { t: 3.05, x: 2295, y: 165 }, { t: 3.8, x: 2295, y: 165 },
                     { t: 4.25, x: 2340, y: 145 }, { t: 5.2, x: 2340, y: 145 },
                     { t: 5.7, x: 2385, y: 145 }, { t: 6.8, x: 2385, y: 145 },
                     { t: 7.05, x: 2395, y: 150 }, { t: 8.0, x: 2395, y: 150 }],
              atk: [{ t: 3.65, dir: 1, color: '#7ECE96' }, { t: 5.0, dir: 1, color: '#7ECE96' },
                    { t: 7.2, dir: 1, color: '#7ECE96' }] },
            { who: 'lufuren', r: 16, spd: 210, side: 'b', aura: 'demon', scale: 2.90,
              keys: [{ t: 0, x: 2345, y: 110 }, { t: 1.2, x: 2360, y: 145 },
                     { t: 3.2, x: 2360, y: 145 }, { t: 3.9, x: 2405, y: 135 },
                     { t: 4.8, x: 2415, y: 130 }, { t: 6.2, x: 2430, y: 120 },
                     { t: 8.0, x: 2430, y: 120 }],
              atk: [{ t: 1.6, dir: -1, color: '#807494' }, { t: 5.9, dir: -1, color: '#807494' }] },
            { who: 'tongjia1', r: 15, spd: 190, side: 'b', aura: 'earth', scale: 2.70,
              keys: [{ t: 0, x: 2260, y: 110 }, { t: 1.35, x: 2295, y: 130 },
                     { t: 1.85, x: 2295, y: 130 }, { t: 2.55, x: 2315, y: 160 },
                     { t: 3.1, x: 2315, y: 160 }, { t: 3.45, x: 2335, y: 196 },
                     { t: 4.9, x: 2335, y: 196 }, { t: 5.4, x: 2355, y: 175 },
                     { t: 6.4, x: 2350, y: 170 }, { t: 8.0, x: 2350, y: 170 }],
              atk: [{ t: 1.9, dir: -1, color: '#C6AA70' }, { t: 6.6, dir: 1, color: '#C6AA70' }] },
            { who: 'tongjia2', r: 15, spd: 185, side: 'b', aura: 'earth', scale: 2.70,
              keys: [{ t: 0, x: 2300, y: 108 }, { t: 1.2, x: 2230, y: 165 },
                     { t: 2.6, x: 2230, y: 165 }, { t: 2.9, x: 2245, y: 170 },
                     { t: 3.4, x: 2245, y: 205 }, { t: 4.4, x: 2335, y: 228 },
                     { t: 5.2, x: 2390, y: 215 }, { t: 6.3, x: 2410, y: 200 }, { t: 6.7, x: 2425, y: 168 },
                     { t: 8.0, x: 2440, y: 180 }],
              atk: [{ t: 3.2, dir: 1, color: '#C6AA70' }, { t: 7.0, dir: -1, color: '#C6AA70' }] }
          ],
          shots: [
            { t: 1.4, x: 2360, y: 145, ang: -3.00, spd: 300, r: 4, color: '#807494', side: 'b' },
            { t: 4.9, x: 2342, y: 148, ang: -0.24, spd: 330, r: 3.5, color: '#7ECE96', side: 'a' },
            { t: 5.4, x: 2420, y: 126, ang: 2.86, spd: 290, r: 4, color: '#807494', side: 'b' }
          ],
          fx: [
            { t: 1.9, type: 'slash', x: 2280, y: 140, dir: -1, color: '#C6AA70' },
            { t: 3.65, type: 'slash', x: 2320, y: 178, dir: 1, color: '#7ECE96' },
            { t: 4.25, type: 'wind', x: 2332, y: 148, dir: 1 },
            { t: 5.0, type: 'slash', x: 2360, y: 142, dir: 1, color: '#7ECE96' },
            { t: 6.3, type: 'slash', x: 2410, y: 132, dir: 1, color: '#807494' },
            { t: 7.0, type: 'slash', x: 2420, y: 166, dir: -1, color: '#C6AA70' }
          ] },
        { t: 'act', who: 'hanli', anim: 'gaze', dur: 1.0, dir: 1, label: '韩立看清她的袍色' },
        { t: 'say', li: [29], label: '陆夫人，阴罗宗宗主的伴侣' },
        { t: 'zone', name: '啼魂兽·巨猿影', show: true, a: 0.42, label: '啼魂兽化出黑色巨猿' },
        { t: 'say', li: [30], label: '啼魂兽化巨猿吸尽尸气' },
        { t: 'act', who: 'hanli', anim: 'clench', dur: 0.9, dir: 1, label: '韩立握紧剑柄' },
        { t: 'say', li: [31], label: '先杀陆夫人，再动那盏灯' },
        { t: 'fade', from: 0, to: 1, dur: 0.85, label: '收场，接陆夫人战' }
      ]
    },

    // 战后收场（ch779~783）：陆夫人化冰 → 傀儡人引开乐上师 → 黑红大手抢灯 →
    // 九灯灭 → 圣禽溃散 → 突兀人断后。这一段的画面以前只是压在战斗地图上的对白，
    // 现在是独立的一镜夜戏：血色草地、九盏将灭的青灯、远山与骑队。
    // 坐标取一段 480 宽的 band（cam 0），与 bianjie 场四同一套竖向口径。
    bianjie_out: {
      canon: '原著第五卷·慕兰边界。第779章（陆夫人肉身化冰、元婴灭于辟邪神雷）'
        + ' + 第780~781章（太真七修不支、韩立以傀儡人与变异噬金虫引开乐上师、'
        + '黑红大手抢走元明灯主灯、九灯全灭、圣禽灵力流失后被阴阳双魔扑至自爆）'
        + ' + 第782~783章（阴罗宗宗主怒吼、突兀人断慕兰后路、双方罢战）。'
        + '本段为实时场景演绎：intro 收在「先杀陆夫人、再动那盏灯」，抢灯与断后全部落在这一镜。',
      title: '慕兰草原 · 战后',
      opaque: '#0d1117',
      tone: 'night',
      zones: [
        { kind: 'ground', x: -420, y: -378, w: 1000, h: 900, lit: 0.8, speed: 0.95, grass: true, blood: true, name: '灯下草地' },
        { kind: 'inkbg', x: -420, y: -378, w: 1000, h: 400, mode: 'night', moonX: 0.30, moonY: 0.18, blend: '50,56,44', name: '夜色天幕' },
        { kind: 'duskmask', x: -420, y: -30, w: 1000, h: 560, a: 0.30, top: '12,18,24', bot: '8,10,8', name: '夜色压地' },
        { kind: 'mist', x: -420, y: -60, w: 1000, h: 90, tint: '58,68,78', a: 0.34, name: '地平线夜雾' },
        { kind: 'bloodpool', x: -260, y: 190, w: 470, h: 150, hazard: true, name: '灯下血水' },
        { kind: 'lamprack', x: -10, y: -210, w: 170, h: 290, block: true, hazard: true, name: '九盏元明灯' },
        { kind: 'icestatue', x: -150, y: -70, w: 90, h: 180, a: 0.9, name: '陆夫人·冰像' },
        { kind: 'demonhand', x: -30, y: -390, w: 240, h: 330, a: 0, hidden: true, name: '黑红大手' },
        { kind: 'spiritburst', x: 20, y: -300, w: 180, h: 160, a: 0, hidden: true, name: '青焰·圣禽溃散' },
        { kind: 'cavalry', x: 60, y: -40, w: 330, h: 120, a: 0, hidden: true, name: '突兀人骑队' },
        { kind: 'reeds', x: -420, y: 300, w: 1000, h: 100, a: 0.85, name: '前景草丛' },
        { kind: 'banner', x: 185, y: -200, w: 60, h: 180, dark: true, name: '慕兰法旗' },
        { kind: 'boulder', x: -250, y: 70, w: 140, h: 100, block: true, seed: 7, name: '灯下黑石' }
      ],
      actors: [
        { id: 'hanli', x: -190, y: 112, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'leshanshi', x: 90, y: 110, dir: -1, spr: 'leshanshi', scale: 2.50, show: true },
        { id: 'shengqin', x: 100, y: -250, dir: 1, spr: 'shengqin', scale: 3.20, show: false },
        { id: 'mo2', x: -230, y: 110, dir: 1, spr: 'mo2', scale: 2.40, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '战后 · 血水未干' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '夜雾压着灯焰' },
        { t: 'say', li: [0], label: '陆夫人的肉身化成冰像' },
        { t: 'act', who: 'hanli', anim: 'gaze', dur: 1.1, dir: -1, label: '韩立看着灯下的冰像' },
        { t: 'say', li: [1], label: '太真七修撑不住了，灯得我来动' },
        { t: 'actor', who: 'mo2', show: true, x: -230, y: 110, dir: 1, label: '一道傀儡人影子从暗处抢出' },
        { t: 'walk', who: 'mo2', to: [-60, 110], speed: 220, dur: 0.9, label: '傀儡人扑向灯架' },
        { t: 'walk', who: 'leshanshi', to: [165, 110], speed: 110, dur: 1.4, label: '乐上师被引开' },
        // 守灯战：傀儡人 mo2 与乐上师在灯架前短促换手。
        // 灯楼硬挡、灯焰与脚下血水都是危险区，抢灯路线会被逼着绕开。
        { t: 'duel', dur: 6.0, phase: 'ground', label: '守灯 · 傀儡夺灯',
          bounds: { x0: -220, x1: 220, y0: 30, y1: 230 },
          units: [
            { who: 'mo2', r: 15, spd: 210, side: 'b', aura: 'demon', scale: 2.70,
              keys: [{ t: 0, x: -60, y: 110 }, { t: 1.4, x: 20, y: 60 }, { t: 2.8, x: 60, y: 140 },
                     { t: 4.2, x: -40, y: 150 }, { t: 5.4, x: 20, y: 100 }],
              atk: [{ t: 2.2, dir: 1 }, { t: 4.6, dir: -1 }] },
            { who: 'leshanshi', r: 16, spd: 195, side: 'a', aura: 'fire', scale: 2.80,
              keys: [{ t: 0, x: 165, y: 110 }, { t: 1.6, x: 120, y: 60 }, { t: 3.0, x: 60, y: 130 },
                     { t: 4.4, x: 150, y: 160 }, { t: 5.6, x: 100, y: 120 }],
              atk: [{ t: 1.6, dir: -1 }, { t: 3.8, dir: -1 }] }
          ],
          shots: [
            { t: 0.8, x: 165, y: 110, ang: 3.14, spd: 300, r: 4, color: '#E07E5C', side: 'a' },
            { t: 2.0, x: 20, y: 60, ang: 0.00, spd: 290, r: 4, color: '#807494', side: 'b' },
            { t: 3.6, x: 60, y: 130, ang: 2.94, spd: 300, r: 4, color: '#E07E5C', side: 'a' },
            { t: 4.8, x: -40, y: 150, ang: 0.05, spd: 280, r: 4, color: '#807494', side: 'b' }
          ],
          fx: [
            { t: 1.2, type: 'dust', x: 30, y: 92, life: 0.7 },
            { t: 1.6, type: 'slash', x: 118, y: 48, dir: -1, color: '#E07E5C' },
            { t: 2.2, type: 'slash', x: 32, y: 72, dir: 1, color: '#807494' },
            { t: 3.8, type: 'slash', x: 72, y: 120, dir: -1, color: '#E07E5C' }
          ] },
        { t: 'zone', name: '黑红大手', show: true, a: 0.96, label: '黑红大手从雷光里探下' },
        { t: 'zone', name: '九盏元明灯', out: 1, label: '主灯被一把捞走' },
        { t: 'say', li: [2], label: '傀儡人引开乐上师，黑红大手抢走主灯' },
        { t: 'zone', name: '九盏元明灯', out: 9, lit: 0.35, label: '九盏灯焰同时熄灭' },
        { t: 'say', li: [3], label: '灯一离手，九盏灯焰全灭' },
        { t: 'zone', name: '黑红大手', a: 0.22, label: '黑红大手没入雷光' },
        { t: 'actor', who: 'shengqin', show: true, x: 100, y: -250, label: '青孔雀在灯焰里现形' },
        { t: 'zone', name: '青焰·圣禽溃散', show: true, a: 1, label: '圣禽的灵力炸成青光' },
        { t: 'say', li: [4], label: '圣禽溃散' },
        { t: 'actor', who: 'shengqin', show: false, label: '青孔雀在青光里散了' },
        { t: 'zone', name: '青焰·圣禽溃散', a: 0.16, label: '青光散尽' },
        { t: 'cam', dx: 110, dy: 0, dur: 1.8, label: '镜头转向草原尽头' },
        { t: 'zone', name: '突兀人骑队', show: true, a: 0.92, label: '突兀人的骑队抄到后路' },
        { t: 'say', li: [5], label: '突兀人断了慕兰后路' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },
    // 落云宗外山（ch784~792）：南宫婉被阴罗宗封魂咒所困，以秘术自封于冰中；
    // 下咒的长老在沼泽边缘的石碑上留了话，约他单独赴约。
    // 原著是「石碑留言」，本作用「战书」作可拿在手里的同一件事：
    // 画面里石碑立在沼泽边，老者手里另卷着一封战书，台词仍只念 MAP_STORIES.yinluo。
    // 竖向口径同 bianjie：站立的人 y≈110，脚落 sy≈505，对白框顶 sy≈575。
    yinluo: {
      canon: '原著第五卷·落云宗外山。第784章（南宫婉化作七八岁女童、被封在冒寒气的冰壁内，'
        + '中了阴罗宗封魂咒，只能以秘术自封） + 第787章（黑袍青年在沼泽边缘的石碑上留言，'
        + '约韩立单独赴约；此地淤泥水坑、潮湿异常，不远处矮树林与湖波）'
        + ' + 第790章（韩立斩下长老，只从神识里得知解咒法诀在宗主与大长老手中）。'
        + '本段为实时场景演绎：潮雾、淤泥水洼、矮树林与石碑都在场上，收在「书我接了」后的第一次换手。',
      title: '落云宗 · 外山沼泽',
      opaque: '#0b0f0e',
      tone: 'night',
      zones: [
        { kind: 'ground', x: -420, y: -378, w: 1000, h: 900, lit: 0.72, speed: 0.92, name: '沼泽淤泥地' },
        { kind: 'inkbg', x: -420, y: -378, w: 1000, h: 400, mode: 'night', moonX: 0.74, moonY: 0.18, blend: '42,52,48', name: '外山夜色' },
        { kind: 'duskmask', x: -420, y: -20, w: 1000, h: 560, a: 0.38, top: '10,14,18', bot: '6,8,7', name: '夜色压地' },
        { kind: 'mist', x: -420, y: -40, w: 1000, h: 96, tint: '74,88,84', a: 0.32, name: '沼泽潮雾' },
        { kind: 'mist', x: -420, y: 214, w: 1000, h: 90, tint: '66,80,74', a: 0.20, name: '贴地水气' },
        { kind: 'stream', x: -268, y: 256, w: 168, h: 64, name: '淤泥水洼·左' },
        { kind: 'stream', x: -38, y: 336, w: 196, h: 70, name: '淤泥水洼·中' },
        { kind: 'stream', x: 176, y: 238, w: 136, h: 58, name: '淤泥水洼·右' },
        { kind: 'stele', x: 34, y: -44, w: 28, h: 96, block: true, name: '沼泽边石碑留言' },
        { kind: 'boulder', x: 106, y: -24, w: 118, h: 90, block: true, seed: 12, name: '老者立身的黑石' },
        { kind: 'pine', x: -408, y: -150, w: 116, h: 206, name: '矮树林·左' },
        { kind: 'pine', x: 306, y: -164, w: 104, h: 196, name: '矮树林·右' },
        { kind: 'mist', x: 120, y: -30, w: 320, h: 190, tint: '92,74,116', a: 0, hidden: true, name: '袖口鬼气' },
        { kind: 'reeds', x: -420, y: 302, w: 1000, h: 108, a: 0.82, name: '前景芦苇' }
      ],
      actors: [
        { id: 'hanli', x: -110, y: 112, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'yinluo4', x: 165, y: -20, dir: -1, spr: 'mo', scale: 2.55, show: true,
          prop: { n: 'jade', hand: 1, s: 1 } },
        { id: 'guixiu1', x: 224, y: 62, dir: -1, spr: 'guixiu', scale: 2.35, show: false, ghost: true },
        { id: 'guixiu2', x: 206, y: 150, dir: -1, spr: 'guixiu', scale: 2.25, show: false, ghost: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '夜 · 落云宗外山沼泽' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '潮雾从水洼上浮起来' },
        { t: 'say', li: [0], label: '黑袍老者站在石上，手里一卷战书' },
        { t: 'cam', dx: 38, dy: 0, dur: 1.1, label: '镜头略推近石碑' },
        { t: 'act', who: 'yinluo4', anim: 'gaze', dir: -1, dur: 1.0, label: '老者低头看韩立' },
        { t: 'say', li: [1], label: '封魂咒是我下的' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 1.1, label: '韩立袖里的手攥紧' },
        { t: 'say', li: [2], label: '南宫婉自封在冰里，一百年' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.9, label: '韩立抱拳应下' },
        { t: 'say', li: [3], label: '书我接了' },
        { t: 'say', li: [4], label: '老者的黑袍鼓起来，鬼气从袖口往外涌' },
        { t: 'zone', name: '袖口鬼气', show: true, a: 0.52, label: '紫黑鬼气漫出袖口' },
        { t: 'actor', who: 'guixiu1', show: true, x: 224, y: 62, dir: -1, label: '第一只鬼物从鬼气里探身' },
        { t: 'actor', who: 'guixiu2', show: true, x: 206, y: 150, dir: -1, label: '第二只鬼物贴地爬出' },
        // 沼泽换手：石碑与黑石真挡路，水洼降低移速；韩立木属性剑气对长老与两只鬼物。
        // 只是开场第一次交手，不演胜负 —— 收在这里，正好接本图的战斗。
        { t: 'duel', dur: 6.4, phase: 'ground', label: '沼泽 · 战书第一次换手',
          bounds: { x0: -230, x1: 230, y0: 30, y1: 240 },
          units: [
            { who: 'hanli', r: 16, spd: 210, side: 'a', aura: 'wood', scale: 3.00,
              keys: [{ t: 0, x: -110, y: 112 }, { t: 1.2, x: -158, y: 152 }, { t: 2.4, x: -58, y: 120 },
                     { t: 3.8, x: -150, y: 92 }, { t: 5.2, x: -72, y: 172 }, { t: 6.2, x: -120, y: 132 }],
              atk: [{ t: 2.6, dir: 1 }, { t: 4.6, dir: 1 }] },
            { who: 'yinluo4', r: 17, spd: 192, side: 'b', aura: 'demon', scale: 2.95,
              keys: [{ t: 0, x: 165, y: -20 }, { t: 0.9, x: 112, y: 82 }, { t: 2.1, x: 40, y: 142 },
                     { t: 3.3, x: -18, y: 82 }, { t: 4.5, x: 52, y: 162 }, { t: 6.0, x: 0, y: 112 }],
              atk: [{ t: 2.1, dir: -1 }, { t: 5.0, dir: -1 }] },
            { who: 'guixiu1', r: 14, spd: 176, side: 'b', aura: 'demon', scale: 2.55,
              keys: [{ t: 0, x: 224, y: 62 }, { t: 1.5, x: 82, y: 150 }, { t: 3.0, x: -58, y: 172 },
                     { t: 4.6, x: 62, y: 202 }, { t: 6.1, x: 2, y: 150 }],
              atk: [{ t: 3.0, dir: -1 }, { t: 5.4, dir: -1 }] },
            { who: 'guixiu2', r: 14, spd: 168, side: 'b', aura: 'demon', scale: 2.45,
              keys: [{ t: 0, x: 206, y: 150 }, { t: 1.8, x: 102, y: 92 }, { t: 3.4, x: -40, y: 70 },
                     { t: 4.8, x: 82, y: 122 }, { t: 6.2, x: 22, y: 92 }],
              atk: [{ t: 3.4, dir: -1 }, { t: 5.6, dir: -1 }] }
          ],
          shots: [
            { t: 0.7, x: 112, y: 82, ang: 2.94, spd: 300, r: 4, color: '#9A86C8', side: 'b' },
            { t: 1.8, x: -158, y: 152, ang: -0.35, spd: 310, r: 4, color: '#7ECE96', side: 'a' },
            { t: 2.9, x: 82, y: 150, ang: 3.02, spd: 290, r: 4, color: '#6E5C92', side: 'b' },
            { t: 4.2, x: -18, y: 82, ang: 0.12, spd: 300, r: 4, color: '#9A86C8', side: 'b' },
            { t: 5.3, x: 102, y: 202, ang: -2.95, spd: 300, r: 4, color: '#7ECE96', side: 'a' }
          ],
          fx: [
            { t: 0.9, type: 'dust', x: 120, y: 62, life: 0.7 },
            { t: 1.2, type: 'slash', x: -152, y: 146, dir: 1, color: '#7ECE96' },
            { t: 2.1, type: 'slash', x: 46, y: 134, dir: -1, color: '#9A86C8' },
            { t: 2.9, type: 'spark', x: 76, y: 144, color: '#9A86C8' },
            { t: 4.0, type: 'slash', x: -12, y: 76, dir: -1, color: '#9A86C8' },
            { t: 5.2, type: 'slash', x: 108, y: 196, dir: 1, color: '#7ECE96' }
          ] },
        { t: 'actor', who: 'guixiu1', show: false, label: '鬼物退回鬼气里' },
        { t: 'actor', who: 'guixiu2', show: false, label: '第二只鬼物也散了' },
        { t: 'zone', name: '袖口鬼气', a: 0.26, label: '鬼气只剩薄薄一层' },
        { t: 'fade', from: 0, to: 1, dur: 0.85, label: '收场，接阴罗宗四长老战' }
      ]
    },

    // 战后收场（ch784 / ch862）：回到落云宗禁地密室。
    // 南宫婉化作七八岁女童，被封在冒寒气的冰壁里；屋顶嵌着月光石，屋内一尘不染。
    // 韩立把鬼罗幡、阴罗蟠丢在脚边，回头看一眼落云宗的方向 —— 解咒的法门在大晋。
    yinluo_out: {
      canon: '原著第五卷·落云宗禁地密室。第784章（南宫婉化作七八岁女童，被封在一面冒着丝丝寒气的'
        + '冰壁内，双目紧闭） + 第790章（韩立斩下下咒长老，只从其神识得知解咒法诀在阴罗宗宗主与'
        + '大长老手中） + 第六卷第862章（密室屋顶嵌月光石，并不昏暗；因禁制所在，屋内始终洁净如初）。'
        + '本段为实时场景演绎：冰壁、石门、月光石灯与脚边两件阴罗宗遗物都在场上。',
      title: '落云宗 · 禁地密室',
      opaque: '#0a0c10',
      tone: 'cave',
      zones: [
        { kind: 'floor', x: -300, y: -480, w: 600, h: 960, speed: 0.98, name: '密室石地' },
        { kind: 'wall', x: -300, y: -480, w: 600, h: 40, block: true, name: '密室后壁' },
        { kind: 'wall', x: -300, y: -480, w: 46, h: 960, block: true, name: '密室左壁' },
        { kind: 'wall', x: 254, y: -480, w: 46, h: 960, block: true, name: '密室右壁' },
        { kind: 'stoneDoor', x: 170, y: -26, w: 56, h: 66, block: true, name: '禁地石门' },
        { kind: 'duskmask', x: -300, y: -480, w: 600, h: 960, a: 0.18, top: '20,30,44', bot: '8,12,20', name: '密室冷光' },
        { kind: 'icestatue', x: -158, y: -200, w: 176, h: 246, a: 0.95, name: '南宫婉·冰壁' },
        { kind: 'stonelamp', x: -264, y: 40, w: 82, h: 62, name: '月光石灯·左' },
        { kind: 'stonelamp', x: 150, y: 40, w: 82, h: 62, name: '月光石灯·右' },
        { kind: 'mist', x: -300, y: 54, w: 600, h: 136, tint: '154,198,216', a: 0.16, name: '冰壁寒气' },
        { kind: 'banner', x: -216, y: -52, w: 48, h: 152, dark: true, broken: true, name: '倒地的鬼罗幡' }
      ],
      actors: [
        { id: 'hanli', x: 54, y: 104, dir: -1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '落云宗禁地 · 冰壁前' },
        { t: 'weather', kind: 'clear', speed: 1, label: '密室无风，只有冰壁的寒气' },
        { t: 'say', li: [0], label: '四长老倒在自己的鬼气里，两件遗物落在地上' },
        { t: 'prop', x: -8, y: 116, n: 'jade', s: 0.95, label: '阴罗蟠落在脚边' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.2, label: '韩立看着地上的幡与蟠' },
        { t: 'say', li: [1], label: '幡下养着鬼，蟠上缠着魂' },
        { t: 'cam', dx: -30, dy: -4, dur: 1.1, label: '镜头移向冰壁' },
        { t: 'say', li: [2], label: '咒解不了，解咒的法门在大晋' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: -1, dur: 1.0, label: '韩立攥了一下拳' },
        { t: 'walk', who: 'hanli', to: [24, 104], speed: 42, dur: 1.2, label: '韩立走到冰壁前' },
        { t: 'say', li: [3], label: '他回头看了一眼落云宗的方向' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立回头望向落云宗' },
        { t: 'say', li: [4], label: '大晋' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },

    // 极西之地（ch792 / ch798~799 / ch968）：穿越万里大沙漠，到千竹教故地。
    // 考据场景是「半埋石柱、断墙门洞、沙丘残石、几无草木」——不画绿竹，
    // 千竹教的名字留在门洞与断柱上。大衍神君以通灵傀儡现身，补全《大衍诀》后三层，
    // 再把一具傀儡交给他；一万年的神念，最后全填进了这具傀儡。
    jixi: {
      canon: '原著第五卷·第七百九十二章《极西之地》（先过正道盟诸国，再穿万里大沙漠）'
        + ' + 第六卷·第七百九十八章《大衍神君》 + 第七百九十九章《寄神术》'
        + '（大衍神君自创《大衍诀》、一手创立千竹教，以寄神术把神念寄在尺许长黄竹筒里）'
        + ' + 第九百六十八章《傀儡大成》（银色人形傀儡炼成）。'
        + '场景取考据的「半埋石柱、断墙门洞、沙丘残石」，殿基只剩残石，四野无草木。',
      title: '极西之地 · 千竹教故地',
      opaque: '#1a1611',
      tone: 'dusk',
      zones: [
        { kind: 'ground', x: -420, y: -378, w: 1000, h: 900, lit: 0.90, speed: 0.90, name: '黄沙与残石' },
        { kind: 'inkbg', x: -420, y: -378, w: 1000, h: 300, mode: 'dusk', blend: '112,84,54', name: '沙尘天光' },
        { kind: 'duskmask', x: -420, y: -40, w: 1000, h: 560, a: 0.22, top: '64,48,30', bot: '28,22,16', name: '落日压沙' },
        { kind: 'mist', x: -420, y: -20, w: 1000, h: 120, tint: '168,138,96', a: 0.30, name: '风沙·上层' },
        { kind: 'mist', x: -420, y: 230, w: 1000, h: 110, tint: '150,120,82', a: 0.20, name: '风沙·贴地' },
        { kind: 'wall', x: -320, y: -70, w: 230, h: 150, block: true, name: '断墙·左' },
        { kind: 'wall', x: 120, y: -70, w: 230, h: 150, block: true, name: '断墙·右' },
        { kind: 'ruin', x: -300, y: 20, w: 140, h: 92, block: true, name: '殿前残墙' },
        { kind: 'ruin', x: 150, y: 10, w: 130, h: 102, block: true, name: '殿前残墙·右' },
        { kind: 'stele', x: -210, y: -20, w: 26, h: 120, block: true, name: '半埋石柱' },
        { kind: 'pillar', x: 200, y: -40, w: 28, h: 130, block: true, name: '断柱' }
      ],
      actors: [
        { id: 'hanli', x: -170, y: 112, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'dayan', x: -30, y: 52, dir: -1, spr: 'kui', scale: 3.05, show: true },
        { id: 'kui2', x: 70, y: 38, dir: -1, spr: 'kui', scale: 2.55, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '极西之地 · 千竹教故地' },
        { t: 'weather', kind: 'mist', speed: 0.88, label: '风沙从断墙间穿过' },
        { t: 'say', li: [0], label: '走了三个月才看见千竹教的废墟' },
        { t: 'cam', dx: 34, dy: 0, dur: 1.1, label: '镜头推向殿中' },
        { t: 'say', li: [1], label: '一具通灵傀儡坐在殿中' },
        { t: 'act', who: 'dayan', anim: 'sit', dir: -1, hold: true, label: '傀儡在残石上坐定' },
        { t: 'say', li: [2], label: '一个元婴小辈，敢闯到这里' },
        { t: 'say', li: [3], label: '大衍神君。前四层在我身上' },
        { t: 'say', li: [4], label: '前四层。你练到第几层了' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.8, label: '韩立答得干脆' },
        { t: 'say', li: [5], label: '第四层' },
        { t: 'say', li: [6], label: '你这身子骨，倒比我想的结实' },
        { t: 'act', who: 'dayan', anim: 'lift', dir: -1, dur: 1.0, label: '傀儡抬手一招' },
        { t: 'act', who: 'dayan', anim: 'sit', dir: -1, hold: true, label: '又坐回残石上' },
        { t: 'actor', who: 'kui2', show: true, x: 70, y: 38, dir: -1, label: '殿后走出一具傀儡' },
        { t: 'walk', who: 'kui2', to: [-130, 142], speed: 62, dur: 2.4, label: '傀儡停到韩立面前' },
        { t: 'say', li: [7], label: '一具傀儡从殿后走出来，停在他面前，低下了头' },
        { t: 'act', who: 'kui2', anim: 'bow', dir: -1, dur: 1.2, label: '傀儡低头' },
        { t: 'say', li: [8], label: '后三层给你。它也跟着你' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立看向那具傀儡' },
        { t: 'say', li: [9], label: '一万年。他把最后一点神念，全填在这具傀儡里了' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },

    // 坠魔谷（ch796 / ch807 / ch816）：万岭山脉瘴气封山，谷口血雾外流。
    // 开场只演到「古魔主魂在雾里成形」——真正的打斗交给本图战斗层；
    // 收尾演「裂缝撕开、韩立被吸走、剑留在石缝里」，灵草甸留给下一图灵渺园。
    zhuimo: {
      canon: '原著第六卷·第七百九十六章《坠魔之地》（万岭山脉长年被五色瘴气封锁，坠魔谷为天南第一凶地）'
        + ' + 第八百零七章《入谷》 + 第八百一十六章《内谷之地》（内谷山岭、山崖洞口、空间裂缝密布）。'
        + '本段取谷口：血雾外流、封印破开、古魔主魂在雾里成形。',
      title: '天南 · 坠魔谷',
      opaque: '#120b0c',
      tone: 'dusk',
      zones: [
        { kind: 'ground', x: -420, y: -378, w: 1000, h: 900, lit: 0.94, speed: 0.88, blood: true, name: '谷口碎石' },
        { kind: 'inkbg', x: -420, y: -378, w: 1000, h: 340, mode: 'dusk', moonX: 0.70, moonY: 0.16, blend: '130,64,52', name: '瘴气封山' },
        { kind: 'duskmask', x: -420, y: -40, w: 1000, h: 560, a: 0.24, top: '90,34,28', bot: '22,9,9', name: '血腥暮色' },
        { kind: 'mist', x: -420, y: -20, w: 1000, h: 120, tint: '150,64,60', a: 0.26, name: '瘴气·上层' },
        { kind: 'mist', x: -160, y: 96, w: 400, h: 64, tint: '190,68,60', a: 0.38, name: '谷口血雾' },
        { kind: 'cliff', x: -340, y: -120, w: 200, h: 300, block: true, name: '谷口崖壁·左' },
        { kind: 'cliff', x: 180, y: -140, w: 200, h: 320, block: true, name: '谷口崖壁·右' },
        { kind: 'pine', x: -300, y: -30, w: 140, h: 190, one: true, name: '崖上枯松' },
        { kind: 'pine', x: 230, y: -50, w: 140, h: 200, one: true, name: '崖上枯松·右' },
        { kind: 'boulder', x: -270, y: 130, w: 100, h: 85, block: true, seed: 4, name: '谷口乱石' },
        { kind: 'boulder', x: 180, y: 120, w: 120, h: 90, block: true, seed: 9, name: '谷口乱石·右' }
      ],
      actors: [
        { id: 'hanli', x: -150, y: 120, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'mo', x: 20, y: 80, dir: -1, spr: 'mo', scale: 7.4, show: false, ghost: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '坠魔谷 · 谷口' },
        { t: 'weather', kind: 'mist', speed: 0.90, label: '血雾从谷口往外流' },
        { t: 'say', li: [0], label: '血雾像一条活的河' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立望向内谷' },
        { t: 'say', li: [1], label: '说好半个时辰会合' },
        { t: 'cam', dx: 18, dy: 0, dur: 1.2, label: '镜头压向谷内' },
        { t: 'say', li: [2], label: '谷里传来一声闷响' },
        { t: 'act', who: 'hanli', anim: 'fist', dir: 1, dur: 0.8, label: '韩立身形一紧' },
        { t: 'say', li: [3], label: '封印破了' },
        { t: 'zone', name: '谷口血雾', a: 0.66, label: '血雾翻涌' },
        { t: 'zone', name: '瘴气·上层', a: 0.34, label: '瘴气压下来' },
        { t: 'cam', dx: -20, dy: -8, dur: 1.0, label: '镜头仰起' },
        { t: 'actor', who: 'mo', show: true, x: 20, y: 80, dir: -1, label: '古魔主魂在雾里成形' },
        { t: 'say', li: [4], label: '一道人影比山还高' },
        { t: 'cam', dx: 0, dy: 0, dur: 1.2, label: '镜头回落' },
        { t: 'say', li: [5], label: '韩立认得它' },
        { t: 'act', who: 'hanli', anim: 'clench', dir: 1, dur: 1.0, label: '韩立握紧剑' },
        { t: 'say', li: [6], label: '它挡在出去的路上' },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '收场' }
      ]
    },

    // 收尾：古魔主魂退去，空间裂缝撕开。白光是整屏 duskmask，韩立在同一拍隐去；
    // 剑落在石缝里，最后两句内心独白压到黑场，接下一图灵渺园。
    zhuimo_out: {
      canon: '原著第六卷·第八三八至八五八章「双魔会」之后：古魔主魂退去，空间裂缝撕开，韩立被吸进灵渺园。'
        + '灵渺园是上古修士种灵草的芥子空间，下一图展开。',
      title: '天南 · 坠魔谷 谷口',
      opaque: '#100a0b',
      tone: 'dusk',
      zones: [
        { kind: 'ground', x: -420, y: -378, w: 1000, h: 900, lit: 0.90, speed: 0.90, blood: true, name: '谷口碎石' },
        { kind: 'inkbg', x: -420, y: -378, w: 1000, h: 340, mode: 'dusk', moonX: 0.70, moonY: 0.16, blend: '120,56,48', name: '瘴气封山' },
        { kind: 'duskmask', x: -420, y: -40, w: 1000, h: 560, a: 0.28, top: '80,30,26', bot: '18,8,8', name: '血腥暮色' },
        { kind: 'mist', x: -420, y: -20, w: 1000, h: 110, tint: '130,56,54', a: 0.14, name: '残雾' },
        { kind: 'mist', x: -160, y: 96, w: 400, h: 64, tint: '150,54,50', a: 0.16, name: '退去的血雾' },
        { kind: 'mist', x: 14, y: -180, w: 26, h: 300, tint: '190,218,230', a: 0.34, name: '空间裂缝' },
        { kind: 'mist', x: 24, y: -200, w: 8, h: 330, tint: '230,244,250', a: 0.22, name: '裂缝白芯' },
        { kind: 'cliff', x: -340, y: -120, w: 200, h: 300, block: true, name: '谷口崖壁·左' },
        { kind: 'cliff', x: 180, y: -140, w: 200, h: 320, block: true, name: '谷口崖壁·右' },
        { kind: 'pine', x: -300, y: -30, w: 140, h: 190, one: true, name: '崖上枯松' },
        { kind: 'pine', x: 230, y: -50, w: 140, h: 200, one: true, name: '崖上枯松·右' },
        { kind: 'boulder', x: -130, y: 130, w: 110, h: 90, block: true, seed: 6, name: '裂石' },
        { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 900, a: 0, hidden: true, top: '255,255,255', bot: '255,255,255', name: '白光' }
      ],
      actors: [
        { id: 'hanli', x: -170, y: 120, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '坠魔谷 · 谷口' },
        { t: 'weather', kind: 'mist', speed: 0.92, label: '血雾退去，裂缝还在' },
        { t: 'say', li: [0], label: '空间被撕开一道口子' },
        { t: 'cam', dx: 28, dy: 0, dur: 1.0, label: '镜头推向裂缝' },
        { t: 'say', li: [1], label: '吸力太大' },
        { t: 'act', who: 'hanli', anim: 'fall', dir: 1, dur: 0.6, label: '吸力把他扯离地面' },
        { t: 'zone', name: '白光', show: true, a: 0.94, label: '白光炸开' },
        { t: 'actor', who: 'hanli', show: false, label: '人没了' },
        { t: 'wait', dur: 0.22, label: '白' },
        { t: 'zone', name: '白光', a: 0, label: '白光散去' },
        { t: 'prop', x: -72, y: 132, n: 'sword', s: 2.2, label: '剑插在石缝里' },
        { t: 'wait', dur: 0.15, label: '谷口空了' },
        { t: 'say', li: [2], label: '谷口只剩一柄剑' },
        { t: 'cam', dx: -18, dy: 8, dur: 1.1, label: '镜头落到剑上' },
        { t: 'fade', from: 0, to: 1, dur: 0.8, label: '眼前一白' },
        { t: 'say', li: [3], label: '一望无际的灵草' },
        { t: 'say', li: [4], label: '出不去了，那就修' }
      ]
    },

    // ── 收尾补全：燕家堡（ch253《鬼灵门》之后）──────────────
    // 血灵阵破角 → 王蝉问名 → 厉飞雨 → 七十余张符箓 → 墨蛟丹毒 → 金骷髅符宝。
    // 王蝉不是被打退的，是被毒逼退的；符宝是白捡的，这两层都留在画面上。
    yanjia_out: {
      canon: '承第253章《鬼灵门》燕家堡之变：血灵阵破了一角，韩立拽着董萱儿从缺口退出；'
        + '王蝉问名，韩立报「黄枫谷，厉飞雨」；王蝉踩巨叉追上，七十余张符箓在血云里炸开一条缝；'
        + '护身毒雾掺了血色禁地墨蛟的丹毒，王蝉运功反把毒吸回体内；金骷髅符宝咬住黄芒，'
        + '王蝉连符宝都顾不上收，裹着血云倒飞而走。',
      title: '燕翎堡 · 血灵阵缺口',
      opaque: '#2a1c1a',
      tone: 'dusk',
      zones: [
        { kind: 'ground', x: -420, y: -40, w: 1000, h: 900, speed: 0.98, name: '竞武场石地' },
        { kind: 'wall', x: -420, y: -370, w: 340, h: 300, block: true, name: '血灵阵残墙·左' },
        { kind: 'wall', x: 80, y: -370, w: 340, h: 300, block: true, name: '血灵阵残墙·右' },
        { kind: 'stoneblock', x: -190, y: 170, w: 130, h: 70, name: '塌下的砖石·左' },
        { kind: 'stoneblock', x: 150, y: 210, w: 150, h: 80, name: '塌下的砖石·右' },
        { kind: 'banner', x: 150, y: -200, w: 60, h: 180, broken: true, red: true, name: '烧断的堡旗' },
        { kind: 'banner', x: -240, y: -190, w: 54, h: 166, dark: true, name: '鬼灵门黑旗' },
        { kind: 'mist', x: -70, y: -220, w: 140, h: 300, tint: '80,32,30', a: 0.30, name: '缺口血烟' },
        { kind: 'mist', x: -200, y: 60, w: 400, h: 180, tint: '126,38,36', a: 0.26, name: '血灵阵残雾' },
        { kind: 'mist', x: -420, y: -120, w: 1000, h: 140, tint: '56,40,36', a: 0.20, name: '残烟' },
        { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 900, a: 0.20, top: '70,30,26', bot: '12,8,8', name: '火光压暗' }
      ],
      actors: [
        { id: 'hanli', x: -40, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'dong', x: -52, y: 114, dir: 1, spr: 'dongxuaner', scale: 2.20, show: true },
        { id: 'wangchan', x: 250, y: 100, dir: -1, spr: 'wangchan', scale: 2.40, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '血灵阵破了一角' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '火起，血雾从地缝里冒出来' },
        { t: 'say', li: [0], label: '从缺口退出去' },
        { t: 'actor', who: 'wangchan', show: true, label: '王蝉踩着巨叉追上来' },
        { t: 'act', who: 'wangchan', anim: 'gaze', dir: -1, dur: 1.0, label: '王蝉站住' },
        { t: 'say', li: [1], label: '站住。报个名字。' },
        { t: 'say', li: [2], label: '他问名字，是打算记着' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 0.9, label: '韩立回头' },
        { t: 'say', li: [3], label: '在下黄枫谷，厉飞雨' },
        { t: 'act', who: 'wangchan', anim: 'beckon', dir: -1, dur: 0.9, label: '王蝉记下这个名字' },
        { t: 'say', li: [4], label: '厉飞雨。好。' },
        { t: 'walk', who: 'wangchan', to: [170, 100], speed: 64, dur: 1.0, label: '王蝉压上来' },
        { t: 'act', who: 'hanli', anim: 'palm', dir: 1, dur: 0.9, label: '韩立甩出七十余张符箓' },
        { t: 'prop', x: 30, y: 64, n: 'talisman', s: 1.8, label: '符箓在血云里炸开' },
        { t: 'zone', name: '血灵阵残雾', a: 0.42, label: '血云翻涌' },
        { t: 'say', li: [5], label: '符箓炸开一条缝' },
        { t: 'say', li: [6], label: '护身毒雾里掺了墨蛟丹毒' },
        { t: 'act', who: 'wangchan', anim: 'block', dir: -1, dur: 0.8, label: '王蝉把毒吸回体内' },
        { t: 'say', li: [7], label: '……你！' },
        { t: 'act', who: 'wangchan', anim: 'fall', dir: -1, dur: 0.7, label: '王蝉连符宝都顾不上收' },
        { t: 'walk', who: 'wangchan', to: [360, 100], speed: 120, dur: 0.8, label: '裹着血云倒飞而走' },
        { t: 'actor', who: 'wangchan', show: false, label: '血云远去' },
        { t: 'say', li: [8], label: '金骷髅符宝咬住黄芒' },
        { t: 'say', li: [9], label: '毒不致命，但够他记很多年' },
        { t: 'prop', x: -20, y: 132, n: 'gold', s: 2.2, label: '白捡一件符宝' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立收起金骷髅' },
        { t: 'say', li: [10], label: '金骷髅。白捡一件符宝。' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场' }
      ]
    },

    // ── 收尾补全：金鼓原（ch272《一年》战后）──────────────
    // 阵列尽没，断旗插在焦土里；韩立撕下袖口染血的谷徽埋掉，从今日起不再是黄枫谷的人。
    jingu_out: {
      canon: '承第272章《一年》金鼓原战后：阵列没了，只剩尸身与断旗；黄枫谷高层先走，'
        + '留下的都是没人要的；七派散了，越国也就没了。谷徽埋土、脱离黄枫谷为本段收束。',
      title: '金鼓原 · 战后',
      opaque: '#8a7a5e',
      tone: 'dusk',
      zones: [
        { kind: 'ground', x: -420, y: -40, w: 1000, h: 900, speed: 0.99, name: '金鼓原焦土' },
        { kind: 'stoneblock', x: -220, y: 40, w: 120, h: 66, block: true, name: '乱石' },
        { kind: 'stoneblock', x: 180, y: 120, w: 150, h: 80, block: true, name: '乱石' },
        { kind: 'stoneblock', x: 40, y: 220, w: 160, h: 74, name: '尸身旁的碎石' },
        { kind: 'boulder', x: 270, y: 180, w: 110, h: 80, seed: 4, name: '焦土孤石' },
        { kind: 'banner', x: -160, y: -190, w: 50, h: 160, broken: true, red: true, name: '折断的七派阵旗' },
        { kind: 'banner', x: -90, y: -180, w: 44, h: 150, dark: true, name: '六宗黑旗' },
        { kind: 'banner', x: 200, y: -180, w: 54, h: 150, dark: true, name: '六宗黑旗·右' },
        { kind: 'mist', x: -420, y: 20, w: 1000, h: 110, tint: '150,132,100', a: 0.18, name: '焦土低尘' },
        { kind: 'mist', x: -420, y: -60, w: 1000, h: 120, tint: '168,148,110', a: 0.22, name: '焦土薄尘' },
        { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 900, a: 0.18, top: '60,42,30', bot: '14,10,8', name: '暮色压地' }
      ],
      actors: [
        { id: 'hanli', x: 0, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '金鼓原 · 战后' },
        { t: 'weather', kind: 'mist', speed: 0.95, label: '焦土上的风' },
        { t: 'say', li: [0], label: '阵列没了，只剩尸身与断旗' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.1, label: '韩立站在断旗间' },
        { t: 'say', li: [1], label: '黄枫谷的高层早走了' },
        { t: 'say', li: [2], label: '七派散了，越国也就没了' },
        { t: 'act', who: 'hanli', anim: 'bow', dir: 1, dur: 1.2, label: '撕下袖口染血的谷徽，埋进土里' },
        { t: 'say', li: [3], label: '谷徽埋进土里' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.2, label: '韩立直起身' },
        { t: 'say', li: [4], label: '从今日起，我不再是黄枫谷的人' },
        { t: 'walk', who: 'hanli', to: [180, 110], speed: 46, dur: 1.4, label: '韩立往灵石矿方向走' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场' }
      ]
    },

    // ── 收尾补全：古修遗址（ch423 骸骨异动之后）──────────────
    // 玄骨残魂没有扑向韩立，扑向曲魂；曲魂走进石壁，石台上只剩一件洪荒古宝。
    guxiu_out: {
      canon: '承第423章 骸骨异动：枯骨支起，玄骨残魂（绿影）扑向曲魂，夺舍后带走了韩立半个底牌；'
        + '石台上只剩一件洪荒古宝；虚天殿三百年一开，肋骨里的锦帕残图少了一角，留给后文。',
      title: '古修遗址 · 地洞大厅',
      opaque: '#07090b',
      tone: 'cave',
      zones: [
        { kind: 'cavern', x: -420, y: -378, w: 1000, h: 900, ceil: 360, seed: 7, name: '地洞大厅' },
        { kind: 'cavefloor', x: -420, y: 22, w: 1000, h: 820, speed: 0.97, name: '大厅湿黑岩' },
        { kind: 'stalactite', x: -300, y: -430, w: 40, h: 230, name: '洞顶钟乳' },
        { kind: 'stalactite', x: 280, y: -440, w: 44, h: 250, name: '洞顶钟乳' },
        { kind: 'lamp', x: -160, y: -330, w: 190, h: 86, name: '夜明珠·乳白' },
        { kind: 'lamp', x: -20, y: -320, w: 280, h: 110, name: '夜明珠·顶光' },
        { kind: 'lamp', x: 220, y: -330, w: 200, h: 90, name: '夜明珠·右' },
        { kind: 'qixialian', x: -180, y: 30, w: 66, h: 72, name: '七霞莲' },
        { kind: 'skeleton', x: 70, y: 24, w: 120, h: 78, lit: 1, name: '洁白骸骨' },
        { kind: 'mist', x: -420, y: 100, w: 1000, h: 140, tint: '96,112,124', a: 0.08, name: '洞底薄雾' }
      ],
      actors: [
        { id: 'hanli', x: -80, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'quhun', x: 0, y: 112, dir: 1, spr: 'quhun', scale: 2.10, show: true },
        { id: 'xuangu', x: 70, y: 98, dir: -1, spr: 'xuangu', scale: 2.20, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '地洞大厅' },
        { t: 'weather', kind: 'clear', speed: 1, label: '夜明珠照着乳白' },
        { t: 'say', li: [0], label: '枯骨支起身子' },
        { t: 'actor', who: 'xuangu', show: true, label: '绿影从骸骨里窜出' },
        { t: 'act', who: 'xuangu', anim: 'gaze', dir: -1, dur: 1.0, label: '颌骨开合' },
        { t: 'say', li: [1], label: '三百年了。多谢小友。' },
        { t: 'say', li: [2], label: '残魂比整座遗址都沉' },
        { t: 'walk', who: 'xuangu', to: [0, 98], speed: 54, dur: 0.9, label: '残魂扑向曲魂' },
        { t: 'act', who: 'quhun', anim: 'block', dir: 1, dur: 0.7, label: '曲魂被缠住' },
        { t: 'say', li: [3], label: '残魂没有扑向韩立' },
        { t: 'act', who: 'hanli', anim: 'palm', dir: 1, dur: 0.8, label: '韩立出手不及' },
        { t: 'say', li: [4], label: '曲魂！' },
        { t: 'act', who: 'xuangu', anim: 'seal', dir: -1, dur: 1.1, label: '玄骨夺舍' },
        { t: 'say', li: [5], label: '这具身子，比你合用。' },
        { t: 'zone', name: '洁白骸骨', show: false, label: '骸骨散了' },
        { t: 'actor', who: 'quhun', rot: 0.18, label: '曲魂的眼窝亮了一下' },
        { t: 'act', who: 'quhun', anim: 'gaze', dir: 1, dur: 0.9, label: '曲魂站直' },
        { t: 'say', li: [6], label: '曲魂转身走进石壁' },
        { t: 'walk', who: 'quhun', to: [360, 112], speed: 52, dur: 1.2, label: '走进石壁' },
        { t: 'actor', who: 'quhun', show: false, label: '曲魂没入石壁' },
        { t: 'prop', x: 0, y: 84, n: 'jade', s: 2.0, label: '石台上只剩一件洪荒古宝' },
        { t: 'say', li: [7], label: '它带走了我半个底牌' },
        { t: 'say', li: [8], label: '虚天殿三百年一开' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场' }
      ]
    },

    // ── 收尾补全：虚天殿（ch435~436 夺鼎之后）──────────────
    // 玄骨散，乾蓝冰焰裹虚天鼎落在石台；四家旗动；镜头转到二层偏殿，遇元瑶。
    // 元瑶暂无独立立绘，借素衣女修的通用身位代位，台词与站位按原文。
    xutian_out: {
      canon: '承第435~436章 虚天殿：玄骨散，乾蓝冰焰裹着虚天鼎落在石台上；补天丹、《玄阴经》、'
        + '九曲灵参入袋；殿外极阴祖师、妙鹤真人、万法门与星宫的旗子同时动了；'
        + '二层偏殿里遇元瑶，她怀里抱着木匣（万年灵乳、养魂木）。',
      title: '虚天殿 · 石台与二层偏殿',
      opaque: '#8496a8',
      tone: 'none',
      zones: [
        // 场一：石台（鼎落处）
        { kind: 'jadehall', x: -420, y: -378, w: 1000, h: 900, cols: 4, lit: 1, speed: 0.96, name: '虚天殿·石台' },
        { kind: 'stoneblock', x: -60, y: 150, w: 220, h: 60, name: '落鼎石台' },
        { kind: 'banner', x: -260, y: -210, w: 54, h: 180, red: true, name: '极阴一脉的旗' },
        { kind: 'banner', x: -190, y: -200, w: 50, h: 170, dark: true, name: '万法门的旗' },
        { kind: 'banner', x: 190, y: -210, w: 54, h: 180, dark: true, name: '星宫的旗' },
        { kind: 'banner', x: 260, y: -198, w: 50, h: 168, red: true, name: '妙鹤真人的旗' },
        { kind: 'mist', x: -20, y: 40, w: 280, h: 150, tint: '116,176,214', a: 0.36, name: '乾蓝冰焰' },

        // 场二：二层偏殿（元瑶）
        { kind: 'jadehall', x: 560, y: -378, w: 1000, h: 900, cols: 3, lit: 1, speed: 0.96, name: '二层偏殿' },
        { kind: 'jadedoor', x: 940, y: -152, w: 124, h: 242, lit: 1, name: '偏殿石门' },
        { kind: 'stoneblock', x: 780, y: 150, w: 120, h: 60, name: '偏殿石凳' },
        { kind: 'lamp', x: 660, y: -220, w: 210, h: 100, name: '偏殿长明灯' }
      ],
      actors: [
        { id: 'hanli', x: -80, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'yuan', x: 720, y: 112, dir: -1, spr: 'yanruyan', scale: 2.20, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '虚天殿 · 石台' },
        { t: 'weather', kind: 'clear', speed: 1, label: '殿内无风' },
        { t: 'prop', x: 30, y: 150, n: 'cauldron', s: 5.0, label: '乾蓝冰焰裹着虚天鼎' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: 1, dur: 1.0, label: '韩立看着石台上的鼎' },
        { t: 'say', li: [0], label: '玄骨散了，鼎落在石台上' },
        { t: 'say', li: [1], label: '补天丹、玄阴经、九曲灵参' },
        { t: 'say', li: [2], label: '殿外四家的旗子同时动了' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.0, label: '韩立按住鼎' },
        { t: 'say', li: [3], label: '四家都要这口鼎' },

        // 转二层偏殿
        { t: 'fade', from: 0, to: 1, dur: 0.55, label: '转去二层偏殿' },
        { t: 'cam', dx: 560, dy: 0, dur: 0.22, label: '镜头交到偏殿' },
        { t: 'actor', who: 'hanli', x: 640, y: 112, dir: 1, label: '韩立走进偏殿' },
        { t: 'actor', who: 'yuan', show: true, label: '女修靠着石壁喘气' },
        { t: 'fade', from: 1, to: 0, dur: 0.7, label: '二层偏殿' },
        { t: 'say', li: [4], label: '一个女修抱着木匣' },
        { t: 'act', who: 'yuan', anim: 'lift', dir: -1, dur: 0.9, label: '元瑶抬起头' },
        { t: 'say', li: [5], label: '道友也是被追进来的？' },
        { t: 'say', li: [6], label: '万年灵乳，养魂木' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场' }
      ]
    },

    // ── 收尾补全：外星海（ch547~551 夺翅之后）──────────────
    // 毒蛟沉海、龟妖背裂；半成品风雷翅带韩立冲出水面；风希追一万里，到内海边上才收住。
    waihai_out: {
      canon: '承第547~551章 风雷翅：毒蛟尸身沉海，龟妖背上裂开一道口子，血染红半片海；'
        + '半成品的风雷翅张开，带着韩立冲出水面；风希追了他一万里，追到内海边上才收住；'
        + '韩立决定回内星海，走妙音门那条传送阵。',
      title: '外星海 · 海面',
      opaque: '#1a2430',
      tone: 'none',
      zones: [
        { kind: 'reef', x: -420, y: -378, w: 1000, h: 900, horizon: 0.33, shore: 0.545, lit: 1, name: '外星海·海面' },
        { kind: 'bones', x: -180, y: -250, w: 360, h: 330, lit: 1, hidden: true, name: '半成品风雷翅' },
        { kind: 'mist', x: -420, y: 150, w: 1000, h: 110, tint: '120,38,36', a: 0.20, name: '海面血雾' },
        { kind: 'mist', x: -200, y: 230, w: 400, h: 80, tint: '90,28,28', a: 0.16, name: '近处血水' },
        { kind: 'mist', x: -220, y: 60, w: 440, h: 110, tint: '210,226,232', a: 0.18, name: '出水浪沫' },
        { kind: 'duskmask', x: -420, y: -378, w: 1000, h: 900, a: 0.16, top: '28,40,52', bot: '8,12,16', name: '海天压暗' }
      ],
      actors: [
        { id: 'hanli', x: 0, y: 110, dir: 1, spr: 'hanli', scale: 2.30, show: true },
        { id: 'fengxi', x: 180, y: 100, dir: -1, spr: 'fengxi', scale: 2.55, show: false }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '外星海 · 海面' },
        { t: 'weather', kind: 'mist', speed: 0.9, label: '海上血雾未散' },
        { t: 'say', li: [0], label: '毒蛟沉下去，龟妖背上裂开一道口子' },
        { t: 'zone', name: '半成品风雷翅', show: true, label: '风雷翅张开' },
        { t: 'actor', who: 'hanli', y: 40, label: '韩立被带出水面' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.0, label: '韩立稳住身形' },
        { t: 'say', li: [1], label: '半成品的风雷翅，带他冲出水面' },
        { t: 'actor', who: 'fengxi', show: true, label: '风希追到海面' },
        { t: 'act', who: 'fengxi', anim: 'gaze', dir: -1, dur: 1.0, label: '风希立在浪尖' },
        { t: 'say', li: [2], label: '……你跑不掉。' },
        { t: 'act', who: 'hanli', anim: 'gaze', dir: -1, dur: 1.0, label: '韩立回头' },
        { t: 'say', li: [3], label: '翅是残的。风是它的。' },
        { t: 'say', li: [4], label: '风希追了他一万里' },
        { t: 'walk', who: 'fengxi', to: [340, 100], speed: 80, dur: 1.0, label: '风希追到内海边上' },
        { t: 'act', who: 'hanli', anim: 'seal', dir: 1, dur: 1.1, label: '韩立往内星海去' },
        { t: 'say', li: [5], label: '外星海待不下去了' },
        { t: 'fade', from: 0, to: 1, dur: 0.7, label: '收场' }
      ]
    },

    // ── 战斗原型（非正式剧情）───────────────────────────────
    // 目的：先让「打斗」在剧情层里成立，再谈接 bianjie。
    //   · 地面带（cam 0）：草场 + 两块真挡路的巨石。人按关键帧走位，
    //     每帧做「圆 vs 阻挡矩形」推出与「圆 vs 圆」分离 —— 石头会真的把人挡住，
    //     两个敌人也不会叠在主角身上。
    //   · 空中带（cam 820）：云上天幕，无阻挡，四人自由穿插，靠分离约束不穿模。
    // 入口由文件末尾的 ?demo=combat 临时挂载，不进任何正式场次。
    combat_demo: {
      canon: '战斗原型（非正式剧情）：地面借石走位 / 空中自由机动；确认后再接入 bianjie。',
      title: '战斗原型 · 地面 / 空中',
      opaque: '#0b0e12',
      tone: 'dusk',
      zones: [
        // 地面带：暮色草场
        { kind: 'ground', x: -280, y: -230, w: 620, h: 900, grass: true, name: '草场地面' },
        { kind: 'inkbg', x: -280, y: -430, w: 620, h: 320, mode: 'dusk', moonX: 0.28, moonY: 0.20, blend: '62,66,52', name: '暮色天幕' },
        { kind: 'mist', x: -280, y: -96, w: 620, h: 84, tint: '64,72,60', a: 0.30, name: '地平线薄雾' },
        { kind: 'boulder', x: -74, y: -14, w: 148, h: 110, block: true, seed: 5, name: '挡路巨石' },
        { kind: 'boulder', x: 148, y: 116, w: 104, h: 82, block: true, seed: 11, name: '半埋石' },
        { kind: 'banner', x: -242, y: -176, w: 54, h: 158, dark: true, name: '断旗' },
        { kind: 'reeds', x: -280, y: 286, w: 620, h: 92, a: 0.80, name: '前景草丛' },
        // 空中带：第二 band（cam 820），云海 + 夜色，不放任何 block
        { kind: 'inkbg', x: 552, y: -500, w: 620, h: 640, mode: 'night', moonX: 0.24, moonY: 0.16, moonR: 0.05, blend: '52,58,66', name: '云上天幕' },
        { kind: 'mist', x: 552, y: -190, w: 620, h: 500, tint: '76,90,104', a: 0.72, name: '云海' },
        { kind: 'mist', x: 552, y: -260, w: 620, h: 110, tint: '64,78,92', a: 0.30, name: '高云' },
        { kind: 'mist', x: 552, y: 180, w: 620, h: 900, tint: '44,54,66', a: 0.88, name: '下层云海' }
      ],
      actors: [
        { id: 'hanli', x: -150, y: 118, dir: 1, spr: 'hanli', scale: 3.00, show: true },
        { id: 'g1', x: 152, y: 58, dir: -1, spr: 'bandit', scale: 2.75, show: true },
        { id: 'g2', x: 108, y: 222, dir: -1, spr: 'bandit', scale: 2.70, show: true },
        // 空中四人（x 已落在第二 band 内，地面镜头下在画面外）
        { id: 'a1', x: 910, y: -106, dir: -1, spr: 'assassin', scale: 2.85, show: true },
        { id: 'a2', x: 946, y: 170, dir: -1, spr: 'blacklord', scale: 2.90, show: true },
        { id: 'a3', x: 812, y: -252, dir: -1, spr: 'disciple', scale: 2.80, show: true }
      ],
      steps: [
        { t: 'fade', from: 1, to: 0, dur: 0.8, label: '原型 · 地面' },
        { t: 'weather', kind: 'mist', speed: 0.90, label: '暮色草场，两块巨石' },
        { t: 'wait', dur: 0.5, label: '起手' },
        // 地面：g1 直线冲主角，路线穿过巨石 → 被右缘挡住并沿石面下滑；
        // g2 从右下抄近身，靠分离约束不叠到主角身上；弹道一发打石、一发擦过。
        { t: 'duel', dur: 9.2, phase: 'ground',
          units: [
            { who: 'hanli', r: 15, spd: 235, side: 'a',
              keys: [{ t: 0, x: -150, y: 118 }, { t: 1.8, x: -118, y: 62 }, { t: 3.2, x: -136, y: 150 },
                     { t: 4.6, x: -56, y: 164 }, { t: 6.2, x: -118, y: 118 }, { t: 8.0, x: -168, y: 150 }],
              atk: [{ t: 3.7, dir: 1 }, { t: 6.5, dir: 1 }] },
            { who: 'g1', r: 14, spd: 200, side: 'b',
              keys: [{ t: 0, x: 152, y: 58 }, { t: 1.6, x: 0, y: 42 }, { t: 3.4, x: -110, y: 152 },
                     { t: 5.2, x: -74, y: 120 }, { t: 7.0, x: -126, y: 158 }],
              atk: [{ t: 4.4, dir: -1 }, { t: 7.2, dir: -1 }] },
            { who: 'g2', r: 14, spd: 190, side: 'b',
              keys: [{ t: 0, x: 108, y: 222 }, { t: 1.8, x: 6, y: 206 }, { t: 3.6, x: -86, y: 150 },
                     { t: 5.4, x: -142, y: 112 }, { t: 7.4, x: -96, y: 176 }],
              atk: [{ t: 5.6, dir: -1 }] }
          ],
          shots: [
            { t: 0.9, x: 150, y: 58, ang: 3.02, spd: 250, r: 4, color: '#e0a050', side: 'b' },   // 打向主角，先撞巨石
            { t: 2.6, x: 20, y: 206, ang: 3.93, spd: 230, r: 4, color: '#e0a050', side: 'b' },   // 从石下掠过
            { t: 5.9, x: -80, y: 128, ang: -2.88, spd: 260, r: 4, color: '#e0a050', side: 'b' }
          ],
          fx: [
            { t: 1.42, type: 'ring', x: 88, y: 58, color: '#e0a050', life: 0.80 },
            { t: 1.42, type: 'spark', x: 88, y: 58, color: '#e0a050', life: 0.55 },
            { t: 1.45, type: 'dust', x: 88, y: 58, life: 1.00 },                       // 撞上石面的一脚
            { t: 1.70, type: 'dust', x: 86, y: 62, life: 0.90 },
            { t: 3.75, type: 'slash', x: -118, y: 128, dir: 1, color: '#bfe9ff' },
            { t: 4.45, type: 'slash', x: -95, y: 125, dir: -1, color: '#ffb060' },
            { t: 5.6, type: 'slash', x: -132, y: 120, dir: -1, color: '#ffb060' },
            { t: 6.5, type: 'slash', x: -100, y: 130, dir: 1, color: '#bfe9ff' }
          ] },
        { t: 'cam', dx: 820, dy: -20, dur: 1.6, label: '镜头摇向空中' },
        { t: 'tone', v: 'night', label: '入夜 · 云上' },
        { t: 'weather', kind: 'mist', speed: 0.86, label: '云海翻涌' },
        // 空中：无阻挡，四人按大跨度关键帧自由穿插；分离约束保证两两不穿模。
        { t: 'duel', dur: 9.6, phase: 'air', bounds: { x0: 600, x1: 1040, y0: -340, y1: 300 },
          units: [
            { who: 'hanli', r: 14, spd: 300, side: 'a', aura: 'wood',
              keys: [{ t: 0, x: 760, y: 90 }, { t: 1.8, x: 862, y: -46 }, { t: 3.4, x: 772, y: -178 },
                     { t: 5.2, x: 922, y: -38 }, { t: 7.0, x: 838, y: 126 }, { t: 8.8, x: 968, y: -104 }],
              atk: [{ t: 3.6, dir: 1 }, { t: 7.1, dir: 1 }] },
            { who: 'a1', r: 14, spd: 235, side: 'b', aura: 'demon',
              keys: [{ t: 0, x: 910, y: -106 }, { t: 1.6, x: 792, y: -146 }, { t: 3.2, x: 708, y: -58 },
                     { t: 4.8, x: 858, y: 44 }, { t: 6.6, x: 962, y: -62 }, { t: 8.4, x: 780, y: -132 }],
              atk: [{ t: 3.0, dir: -1 }, { t: 6.4, dir: -1 }] },
            { who: 'a2', r: 14, spd: 215, side: 'b', aura: 'fire',
              keys: [{ t: 0, x: 946, y: 170 }, { t: 1.8, x: 860, y: 114 }, { t: 3.4, x: 926, y: -16 },
                     { t: 5.0, x: 790, y: 58 }, { t: 7.2, x: 716, y: 168 }, { t: 9.0, x: 916, y: 128 }],
              atk: [{ t: 5.0, dir: -1 }] },
            { who: 'a3', r: 13, spd: 250, side: 'b', aura: 'metal',
              keys: [{ t: 0, x: 812, y: -252 }, { t: 1.8, x: 932, y: -196 }, { t: 3.6, x: 1010, y: -118 },
                     { t: 5.4, x: 940, y: -36 }, { t: 7.4, x: 808, y: -96 }, { t: 9.2, x: 966, y: -212 }],
              atk: [{ t: 7.5, dir: -1 }] }
          ],
          shots: [
            { t: 1.0, x: 910, y: -106, ang: 2.55, spd: 300, r: 4, color: '#9ad8ff', side: 'b' },
            { t: 2.2, x: 946, y: 170, ang: -2.40, spd: 310, r: 4, color: '#9ad8ff', side: 'b' },
            { t: 3.1, x: 812, y: -252, ang: 1.90, spd: 290, r: 4, color: '#9ad8ff', side: 'b' },
            { t: 4.2, x: 830, y: -40, ang: 0.10, spd: 360, r: 3.5, color: '#ffffff', side: 'a' },
            { t: 5.6, x: 900, y: 0, ang: 2.60, spd: 300, r: 4, color: '#9ad8ff', side: 'b' },
            { t: 6.6, x: 850, y: 110, ang: 0.15, spd: 360, r: 3.5, color: '#ffffff', side: 'a' },
            { t: 7.8, x: 960, y: -120, ang: 2.90, spd: 320, r: 4, color: '#9ad8ff', side: 'b' }
          ],
          fx: [
            { t: 1.5, type: 'wind', x: 860, y: -20, dir: -1 },
            { t: 3.0, type: 'slash', x: 792, y: -158, dir: -1, color: '#9ad8ff' },
            { t: 3.6, type: 'slash', x: 790, y: -170, dir: 1, color: '#ffffff' },
            { t: 5.0, type: 'slash', x: 810, y: 50, dir: -1, color: '#9ad8ff' },
            { t: 5.8, type: 'wind', x: 900, y: 10, dir: 1 },
            { t: 7.1, type: 'slash', x: 850, y: 115, dir: 1, color: '#ffffff' },
            { t: 7.5, type: 'slash', x: 810, y: -96, dir: -1, color: '#ffb060' }
          ] },
        { t: 'fade', from: 0, to: 1, dur: 0.9, label: '原型收场' }
      ]
    }
  };

  var P = null;
  var cv = null, ctx = null, styleEl = null, raf = 0, lastT = 0, nextQueued = false;
  var fadeToken = 0;   // 收场淡出期间若又开了新剧情，旧定时器不能把新画布一起藏掉
  // 剧情图接战：把开演时的世界原点记下来，战斗背板（drawBattleScene）按同一坐标系画
  var battleOrigin = {};
  var battleBake = null;   // { mapId, cv, x, y, w, h, scale }：剧情布景烘焙成的战斗底图

  var API = {
    force: false,
    available: function () {
      return !!(window.__FR && window.__FR.G && window.__FR.G.player);
    },
    canPlay: function (id) { return !!STAGES[id]; },
    blockedAt: function (id, x, y) {
      var st = STAGES[id]; if (!st) return false;
      for (var i = 0; i < st.zones.length; i++) if (st.zones[i].block && hitRect(x, y, 0.1, st.zones[i])) return true;
      return false;
    },
    speedAtRel: function (x, y) {
      if (!P) return 1;
      return +speedAt(x, y).toFixed(3);
    },
    stages: function () { return STAGES; },
    zones: function (id) { return (STAGES[id] && STAGES[id].zones) || []; },
    steps: function (id) { return (STAGES[id] && STAGES[id].steps) || []; },
    // 这张图是否有「剧情同款战斗背板」。game.js 只有拿到 true 才把战斗底图换成剧情 zones。
    battleScenery: function (id) { return !!(STAGES[id] && STAGES[id].battleScenery); },
    start: start,
    replay: replay,
    stop: stop,
    skip: skip,
    tick: tick,
    state: state,
    duel: duelProbe,
    // 灵气托浮配色表（属性 key → 主色/亮核/说明），接 bianjie 时直接取用
    auras: function () { return JSON.parse(JSON.stringify(DUEL_AURA)); },
    // 剧情布景战斗背板：把 zones 直接画进主画布（世界坐标系，主画布已 translate 到世界）。
    // 用于「剧情演完紧接着战斗」的图（battleScenery: true）：战斗不再打在地图原生地形上，
    // 而是沿用剧情动画里的同一片布景 —— 该小范围战斗的就小地图，按原著口径。
    drawBattleScene: function (tc, mapId, vw, vh) {      var st = STAGES[mapId];
      if (!st || !st.battleScenery || !tc) return false;
      var o = battleOrigin[mapId];
      if (!o) {
        // 兜底：QA/webdriver 通道没走过 StoryStage.start，就用当前主角落点当原点
        // （进图原点本来就是固定的地图出生点，两者一致）
        var f2 = FR(), g2 = f2 && f2.G, pp = g2 && g2.player;
        if (!pp) return false;
        o = { x: pp.x, y: pp.y };
        battleOrigin[mapId] = o;
      }
      var saved = ctx; ctx = tc;
      try {
        // 剧情布景自带底色（st.opaque）：战斗背板先铺同一层底，否则地图原生亮纸会从
        // 布景缝里透上来，上半屏亮、下半屏暗，比切图还难看。
        var g3 = G();
        var fw = +vw || (tc.canvas ? tc.canvas.width : 480);
        var fh = +vh || (tc.canvas ? tc.canvas.height : 864);
        if (st.opaque) {
          tc.fillStyle = typeof st.opaque === 'string' ? st.opaque : '#ddd6c3';
          tc.fillRect((g3 ? g3.cam.x : 0) - 8, (g3 ? g3.cam.y : 0) - 8, fw + 16, fh + 16);
        }
        for (var i = 0; i < st.zones.length; i++) {
          var z = st.zones[i];
          drawZone(z, o.x + z.x, o.y + z.y);
        }
      } finally { ctx = saved; }
      return true;
    },
    // 把剧情布景烘焙成一张「战斗底图」：以出生点为中心取 2.4 屏宽 × 1.8 屏高，
    // 一次性画进离屏画布；战斗每帧只 blit 可见的一块，比逐帧重画整片 zones 便宜一个量级，
    // 而且剧情与战斗真的是同一张背景图 —— 演完剧情不换底、不跳色。
    // 返回 { cv, x, y, w, h, scale }：x/y/w/h 是世界坐标，scale 是底图像素密度。
    battleBackdrop: function (mapId, vw, vh) {
      var st = STAGES[mapId];
      if (!st || !st.battleScenery) return null;
      var f = FR(), g = f && f.G, p = g && g.player;
      if (!p) return null;
      var o = battleOrigin[mapId] || { x: p.x, y: p.y };
      battleOrigin[mapId] = o;
      vw = +vw || 480; vh = +vh || 864;
      var w = Math.round(vw * 2.4), h = Math.round(vh * 1.8);
      var x = Math.round(o.x - w / 2), y = Math.round(o.y - h * 0.62);
      var skinKey = window.SKIN_INK ? 'ink' : 'paper';   // 换皮要重烘，否则底图还是旧配色
      if (battleBake && battleBake.mapId === mapId && battleBake.skin === skinKey &&
          battleBake.x === x && battleBake.y === y && battleBake.w === w && battleBake.h === h) {
        return battleBake;
      }
      var scale = 1.5;                       // 2 倍画布下略软，但换掉每帧重画几十个 zone，值
      var cv2 = document.createElement('canvas');
      cv2.width = Math.round(w * scale); cv2.height = Math.round(h * scale);
      var g2 = cv2.getContext('2d');
      var saved = ctx; ctx = g2;
      try {
        g2.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
        if (st.opaque) {
          g2.fillStyle = typeof st.opaque === 'string' ? st.opaque : '#ddd6c3';
          g2.fillRect(x, y, w, h);
        }
        for (var i = 0; i < st.zones.length; i++) {
          var z = st.zones[i];
          drawZone(z, o.x + z.x, o.y + z.y);
        }
        // 地平线柔化：剧情里靠场调把 ground 顶边的硬线压住；烘焙图没有逐帧场调，
        // 用剧情底色在上沿铺一条渐隐雾，避免战斗里出现一条齐整的「一刀切」。
        if (st.opaque && typeof st.opaque === 'string' && st.opaque.charAt(0) === '#') {
          var gz = null;
          for (var gi = 0; gi < st.zones.length; gi++) {
            if (st.zones[gi].kind === 'ground') { gz = st.zones[gi]; break; }
          }
          if (gz) {
            var gy = o.y + gz.y;
            var hr = parseInt(st.opaque.substr(1, 2), 16) || 0;
            var hg = parseInt(st.opaque.substr(3, 2), 16) || 0;
            var hb = parseInt(st.opaque.substr(5, 2), 16) || 0;
            var hgd = g2.createLinearGradient(0, gy - 6, 0, gy + 104);
            hgd.addColorStop(0, 'rgba(' + hr + ',' + hg + ',' + hb + ',.58)');
            hgd.addColorStop(1, 'rgba(' + hr + ',' + hg + ',' + hb + ',0)');
            g2.fillStyle = hgd;
            g2.fillRect(x, gy - 6, w, 112);
          }
        }
      } finally { ctx = saved; }
      battleBake = { mapId: mapId, skin: skinKey, cv: cv2, x: x, y: y, w: w, h: h, scale: scale };
      return battleBake;
    }
  };

  function cloneZone(z) {
    var o = {};
    for (var k in z) if (Object.prototype.hasOwnProperty.call(z, k)) o[k] = z[k];
    return o;
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function actor(id) {
    if (!P) return null;
    for (var i = 0; i < P.actors.length; i++) if (P.actors[i].id === id) return P.actors[i];
    return null;
  }
  function FR() { return window.__FR || null; }
  function G() { return (FR() && FR().G) || null; }

  function mount() {
    fadeToken++;   // 新剧情开演：作废上一段收场淡出的定时器
    var stage = document.getElementById('style') ? document.getElementById('style').parentNode : null;
    stage = document.getElementById('stage') || stage;
    if (!stage) return false;
    cv = document.getElementById('storyStage');
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'storyStage';
      var game = document.getElementById('game');
      if (game && game.nextSibling) stage.insertBefore(cv, game.nextSibling);
      else stage.appendChild(cv);
    }
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;' +
      'pointer-events:none;z-index:0;display:block;';
    cv.style.opacity = '1';
    cv.style.transition = 'none';
    ctx = cv.getContext('2d');
    // 真实玩家的收场口：旧插画层右上角有「跳过」，新层也得有，且不能穿透到战斗输入。
    // 必须挂在 body：#stage 有 transform 会自成层叠上下文，放里面会被 #dialog(z=40) 盖住点不到。
    var sb = document.getElementById('storyStageSkipBtn');
    if (!sb) {
      sb = document.createElement('button');
      sb.id = 'storyStageSkipBtn';
      sb.type = 'button';
      sb.textContent = '跳过 »';
      sb.style.cssText = 'position:fixed;z-index:9999;' +
        'border:1px solid rgba(201,162,74,.55);border-radius:5px;' +
        'background:rgba(12,14,17,.72);color:#e9dfc8;font-family:"KaiTi","STKaiti",serif;' +
        'letter-spacing:1px;cursor:pointer;-webkit-tap-highlight-color:transparent;';
      sb.addEventListener('click', function (e) { e.stopPropagation(); skip(); });
      document.body.appendChild(sb);
    }
    sb.style.display = 'block';
    placeSkip();
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'storyStageBackdrop';
      // 过场时只撤掉对话遮罩，让主画布地形透出来；破境题款有自己的类，不碰。
      styleEl.textContent = '#dialog{background:transparent !important;}' +
        'body[data-skin="guigu"] #dialog:not(.break-scene){background:transparent !important;}' +
        // 剧情层是独占演出：战斗 HUD 全退，只留「跳过」，收层后随类一并恢复。
        'body.story-stage-on #topbar,body.story-stage-on #quickbar,' +
        'body.story-stage-on #parryBtn,body.story-stage-on #chatBtn,' +
        'body.story-stage-on #skillrow,body.story-stage-on #banner,' +
        'body.story-stage-on #combo,body.story-stage-on #fsHint,body.story-stage-on #ver,' +
        'body.story-stage-on #bosswrap,body.story-stage-on #bossArt' +
        '{opacity:0 !important;pointer-events:none !important;}';
      // 构图：对话框压扁、走到下半部中间（不贴底），画面让给剧情主体。
      // 样式本体在 css/style.css 全局生效（战斗图对白与剧情对白同一套）；
      // 这里只保留剧情层特有的：遮罩透地 + 战斗 HUD 全退。
      document.head.appendChild(styleEl);
    }
    document.body.classList.add('story-stage-on');
    resize();
    return true;
  }

  function resize() {
    if (!cv || !P) return;
    var stage = document.getElementById('stage');
    var w = (stage && stage.clientWidth) || 480;
    var h = (stage && stage.clientHeight) || 864;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    P.view = { w: w, h: h, dpr: dpr };
    placeSkip();
  }

  // 跳过按钮跟着 #stage 的实际缩放走：逻辑坐标 right:14 / top:96 换算成屏幕 px。
  // 96 是故意压过顶栏「大衍 / 禁制」两枚素签的，真机上不跟它们叠在一起。
  function placeSkip() {
    var sb = document.getElementById('storyStageSkipBtn');
    var stage = document.getElementById('stage');
    if (!sb || !stage || sb.style.display === 'none') return;
    var r = stage.getBoundingClientRect();
    var sc = (r.width || 480) / 480;
    sb.style.top = (r.top + 96 * sc) + 'px';
    sb.style.right = Math.max(0, window.innerWidth - r.right + 14 * sc) + 'px';
    sb.style.fontSize = Math.max(10, 12 * sc) + 'px';
    sb.style.padding = (5 * sc) + 'px ' + (10 * sc) + 'px';
  }

  function applyHero() {
    if (!P || !FR()) return;
    var g = G(), p = g && g.player;
    var a = actor('hanli');
    if (!p || !a) return;
    p.x = P.origin.x + a.x; p.y = P.origin.y + a.y;
    p.dir = a.dir < 0 ? -1 : 1;
    p.moving = !!a.moving;
    if (typeof a.gait === 'number') p.gait = a.gait;
  }

  // 构图上抬：对话框压在中下部后，把整台演出往上挪，人物落在画面中上部，
  // 下沿留给对白 —— 台上是景，台下是词，两不相压。
  // 只动镜头（cam 是主画布与剧情层共用的），世界坐标、走位、挡路判定全不碰。
  var FRAME_LIFT = 72;
  function applyCam() {
    var g = G();
    if (!P || !g) return;
    g.cam.x = P.baseCam.x + P.cam.x;
    g.cam.y = P.baseCam.y + P.cam.y + FRAME_LIFT;
  }

  function inRect(x, y, z) { return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h; }
  function hitRect(x, y, r, z) {
    var nx = clamp(x, z.x, z.x + z.w), ny = clamp(y, z.y, z.y + z.h);
    var dx = x - nx, dy = y - ny;
    return dx * dx + dy * dy < r * r;
  }
  function blocked(x, y, r) {
    if (!P) return false;
    for (var i = 0; i < P.zones.length; i++) {
      var z = P.zones[i];
      if (z.block && hitRect(x, y, r == null ? 12 : r, z)) return true;
    }
    return false;
  }
  function speedAt(x, y) {
    var mul = 1;
    if (!P) return mul;
    for (var i = 0; i < P.zones.length; i++) {
      var z = P.zones[i];
      if (z.speed && inRect(x, y, z)) mul *= z.speed;
    }
    if (P.weather && P.weather.speed) mul *= P.weather.speed;
    return clamp(mul, 0.35, 1.8);
  }

  function moveStep(a, s, dt) {
    var tx = s.to[0], ty = s.to[1];
    var dx = tx - a.x, dy = ty - a.y;
    var d = Math.hypot(dx, dy);
    if (d < 5) { a.moving = false; if (a.id === 'hanli') applyHero(); return true; }
    var speed = (s.speed || 76) * speedAt(a.x, a.y);
    var step = Math.min(d, speed * dt);
    var ux = dx / d, uy = dy / d;
    var nx = a.x + ux * step, ny = a.y + uy * step;
    if (!blocked(nx, ny)) { a.x = nx; a.y = ny; }
    else if (!blocked(nx, a.y)) { a.x = nx; }
    else if (!blocked(a.x, ny)) { a.y = ny; }
    a.dir = ux < -0.2 ? -1 : (ux > 0.2 ? 1 : a.dir);
    a.moving = true;
    a.gait = (a.gait || 0) + dt * 9.5;
    if (a.id === 'hanli') applyHero();
    return Math.hypot(tx - a.x, ty - a.y) < 5;
  }

  function pickLines(li, lines) {
    if (li == null) return [];
    var idx = Array.isArray(li) ? li : [li];
    var out = [];
    for (var i = 0; i < idx.length; i++) {
      var n = idx[i];
      if (lines && lines[n]) out.push(lines[n]);
    }
    return out;
  }

  function sayStep(s, i) {
    var lines = pickLines(s.li, P.lines);
    if (!lines.length) { next(); return; }
    var f = FR();
    if (!f || typeof f.showLines !== 'function') { next(); return; }
    var g = G();
    g.state = 'dialog';
    f.showLines(lines, function () { next(); }, 'stage:' + P.mapId + ':' + i);
  }

  // ── duel：剧情层里的「真打斗」原型 ─────────────────────────
  // 只给 combat_demo 用；正式场次不动。每个单位按 keys 关键帧走位，
  // 每帧做「圆 vs 阻挡矩形」推出 + 「圆 vs 圆」分离，再写回舞台演员。

  // 灵气托浮配色表：属性 key → 主色 / 亮核 / 对应功法与 bianjie 用法。
  // 只用于空中战的脚下托浮；地面战不画灵光，只留落地影。
  // 后面接 bianjie 时，角色/单位只写 aura:'wood' 这样的 key，颜色统一从这里取。
  var DUEL_AURA = {
    wood:    { name: '木',    rgb: '126,206,150', core: '216,246,218', hex: '#7ECE96', note: '长春功 · 木灵根 / 草木生气' },
    fire:    { name: '火',    rgb: '224,126,92',  core: '255,216,182', hex: '#E07E5C', note: '火系法术 · 魔焰 / 慕兰火法' },
    metal:   { name: '金',    rgb: '226,232,238', core: '255,255,255', hex: '#E2E8EE', note: '剑修 · 金刃 / 太白剑气' },
    water:   { name: '水',    rgb: '118,176,214', core: '208,238,250', hex: '#76B0D6', note: '水遁 · 寒焰 / 冰属性法术' },
    earth:   { name: '土',    rgb: '198,170,112', core: '242,226,186', hex: '#C6AA70', note: '土遁 · 御土 / 突兀人萨满' },
    demon:   { name: '魔/阴', rgb: '128,116,148', core: '200,188,220', hex: '#807494', note: '魔道 · 阴罗宗 / 幽冥鬼气' },
    thunder: { name: '雷',    rgb: '168,142,222', core: '232,218,255', hex: '#A88EDE', note: '雷法 · 辟邪神雷 / 天雷子' },
    wind:    { name: '风',    rgb: '150,204,196', core: '222,246,240', hex: '#96CCC4', note: '风遁 · 罗烟步 / 御风术' }
  };

  function duelTarget(u, t) {
    var ks = u.keys;
    if (!ks || !ks.length) return { x: u.x, y: u.y };
    if (t <= ks[0].t) return ks[0];
    for (var i = 1; i < ks.length; i++) {
      if (t <= ks[i].t) {
        var a = ks[i - 1], b = ks[i];
        var k = (t - a.t) / Math.max(0.001, b.t - a.t);
        return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
      }
    }
    return ks[ks.length - 1];
  }

  function duelPushOut(u) {
    if (!P) return;
    for (var i = 0; i < P.zones.length; i++) {
      var z = P.zones[i];
      if (z.block) {
        var nx = clamp(u.x, z.x, z.x + z.w);
        var ny = clamp(u.y, z.y, z.y + z.h);
        var dx = u.x - nx, dy = u.y - ny;
        var d2 = dx * dx + dy * dy;
        if (d2 < u.r * u.r) {
          if (d2 > 0.0001) {
            var d = Math.sqrt(d2);
            u.x = nx + dx / d * (u.r + 0.01);
            u.y = ny + dy / d * (u.r + 0.01);
          } else {
            // 圆心已在矩形内：朝最近的一条边推出去
            var l = u.x - z.x, rr = z.x + z.w - u.x, tp = u.y - z.y, bt = z.y + z.h - u.y;
            var m = Math.min(l, rr, tp, bt);
            if (m === l) u.x = z.x - u.r;
            else if (m === rr) u.x = z.x + z.w + u.r;
            else if (m === tp) u.y = z.y - u.r;
            else u.y = z.y + z.h + u.r;
          }
        }
      }
      // 危险区（血水 / 灯焰）：不做硬推，免得把人从另一侧推回同伴身上；
      // 只拖慢半拍 + 出灼烧/血纹，身体仍由圆与圆分离约束，不穿模。
      if (z.hazard) {
        var hx = clamp(u.x, z.x, z.x + z.w);
        var hy = clamp(u.y, z.y, z.y + z.h);
        var hdx = u.x - hx, hdy = u.y - hy;
        var hd2 = hdx * hdx + hdy * hdy;
        var mar = u.r + 5;
        if (hd2 < mar * mar) {
          u.slowT = Math.max(u.slowT || 0, 0.55);
          var D = P.duel;
          u.haz = u.haz || {};
          if (D && (!u.haz[i] || D.t - u.haz[i] > 0.9)) {
            u.haz[i] = D.t;
            var hc = z.hazColor || (z.kind === 'bloodpool' ? '#e07060' : '#8fd8e0');
            D.fx.push({ type: 'ring', x: u.x, y: u.y + 8, color: hc, life: 0.55, maxlife: 0.55 });
            D.fx.push({ type: 'spark', x: u.x, y: u.y + 6, color: hc, life: 0.3, maxlife: 0.3 });
          }
        }
      }
    }
  }

  function duelSeparate(list) {
    // 多推几轮：贴在同一块石头 / 危险区边上的两个人，会被墙推回彼此身上，
    // 两轮不够（实测还差 0.6px）。六轮能把这种夹缝收敛到零重叠。
    for (var pass = 0; pass < 6; pass++) {
      for (var i = 0; i < list.length; i++) {
        for (var j = i + 1; j < list.length; j++) {
          var a = list[i], b = list[j];
          var dx = b.x - a.x, dy = b.y - a.y;
          var rr = a.r + b.r, d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) continue;
          var d = Math.sqrt(d2), push = (rr - d) * 0.5 + 0.08;
          if (d < 0.001) { dx = 1; dy = 0; d = 1; push = rr * 0.5; }
          dx /= d; dy /= d;
          a.x -= dx * push; a.y -= dy * push;
          b.x += dx * push; b.y += dy * push;
        }
      }
      for (var k = 0; k < list.length; k++) duelPushOut(list[k]);
    }
  }

  function duelStart(s) {
    if (!P) return;
    var D = { s: s, t: 0, phase: s.phase || 'ground', units: [], shots: [], fx: [], fired: {}, zapped: 0,
      auraA: 0, recovering: false, recoverT: 0 };
    for (var i = 0; i < (s.units || []).length; i++) {
      var ud = s.units[i], a = actor(ud.who);
      if (!a) continue;
      var k0 = (ud.keys && ud.keys[0]) || { x: a.x, y: a.y };
      var u = {
        who: ud.who, r: ud.r || 10, spd: ud.spd || 210, side: ud.side || 'b',
        aura: ud.aura || null,
        scale0: a.scale || 1.6, scale: ud.scale || a.scale || 1.6, scaleA: 0,
        keys: ud.keys || [], atk: ud.atk || [],
        x: k0.x, y: k0.y, px: k0.x, py: k0.y,
        dir: (function () {
          var k1 = ud.keys && ud.keys[1];
          if (!k1) return a.dir || 1;
          return k1.x < k0.x ? -1 : 1;
        })(), moving: false, acted: {}, slowT: 0, haz: {}
      };
      // 碰撞半径跟精灵实际宽度走：mo2 这类宽袍精灵比韩立宽一截，
      // 仍用固定 16 会在近身时露出像素边缘互相压住。
      var sp = (window.Sprites || {})[a.spr || ud.who];
      if (sp && sp.width) u.r = Math.max(u.r, Math.min(24, sp.width * u.scale * 0.5));
      // 不从目标尺寸硬切：先保持原尺寸，入戏 0.35 秒内缓到战斗尺寸，收尾再缓回去。
      a.show = true; a.scale = u.scale0; a.x = u.x; a.y = u.y;
      a.dir = ud.dir || u.dir; a.moving = false; a.act = ''; a.actT = 0;
      D.units.push(u);
    }
    P.duel = D;
  }

  function duelAdvance(s, dt) {
    var D = P && P.duel;
    if (!D) return true;
    D.t += dt;
    var t = D.t, i, u;
    // 收尾：不把放大的人一寸切回原尺寸，用 0.38 秒缓落；灵气同步收干净。
    if (D.recovering) {
      D.recoverT += dt;
      var rk = ease(Math.min(1, D.recoverT / 0.38));
      D.auraA = Math.max(0, 1 - rk);
      for (i = 0; i < D.units.length; i++) {
        var ru = D.units[i], ra = actor(ru.who);
        if (ra) { ra.scale = lerp(ru.scale, ru.scale0, rk); ra.moving = false; }
      }
      if (D.recoverT >= 0.38) { duelRestore(); return true; }
      return false;
    }
    D.auraA = Math.min(1, D.auraA + dt / 0.4);
    for (i = 0; i < D.units.length; i++) {
      u = D.units[i];
      u.px = u.x; u.py = u.y;
      var tg = duelTarget(u, t);
      var dx = tg.x - u.x, dy = tg.y - u.y, d = Math.hypot(dx, dy);
      if (u.slowT > 0) u.slowT = Math.max(0, u.slowT - dt);
      if (d > 1.2) {
        var step = Math.min(d, u.spd * (u.slowT > 0 ? 0.55 : 1) * dt);
        u.x += dx / d * step; u.y += dy / d * step;
        if (Math.abs(dx) > 0.5) u.dir = dx < 0 ? -1 : 1;
        u.moving = step > 0.35;
      } else u.moving = false;
      if (D.phase === 'air' && s.bounds) {
        u.x = clamp(u.x, s.bounds.x0, s.bounds.x1);
        u.y = clamp(u.y, s.bounds.y0, s.bounds.y1);
      }
      duelPushOut(u);
    }
    duelSeparate(D.units);
    for (i = 0; i < D.units.length; i++) {
      u = D.units[i];
      var a = actor(u.who);
      if (!a) continue;
      var bob = (D.phase === 'air') ? Math.sin((P.clock || 0) * 2.3 + i * 1.7) * 3.5 : 0;
      u.scaleA = Math.min(1, u.scaleA + dt / 0.35);
      a.scale = lerp(u.scale0, u.scale, ease(u.scaleA));
      a.x = u.x; a.y = u.y + bob; a.dir = u.dir; a.moving = u.moving;
      if (u.moving) a.gait = (a.gait || 0) + dt * 9.5;
    }
    // 出招：到点就在身前补一道刀光，不等到命中才给反馈
    for (i = 0; i < D.units.length; i++) {
      u = D.units[i];
      for (var ai = 0; ai < u.atk.length; ai++) {
        var at = u.atk[ai];
        if (t < at.t || u.acted[ai]) continue;
        u.acted[ai] = 1;
        var dir = at.dir || u.dir;
        D.fx.push({ type: 'slash', x: u.x + dir * 9, y: u.y - 12, dir: dir,
          color: at.color || (D.phase === 'air' ? '#bfe9ff' : '#ffd9a0'), life: 0.24, maxlife: 0.24 });
      }
    }
    for (var si = 0; si < (s.shots || []).length; si++) {
      var sd = s.shots[si], sk = 's' + si;
      if (t < sd.t || D.fired[sk]) continue;
      D.fired[sk] = 1;
      D.shots.push({ x: sd.x, y: sd.y,
        vx: Math.cos(sd.ang) * (sd.spd || 240), vy: Math.sin(sd.ang) * (sd.spd || 240),
        r: sd.r || 4, life: sd.life || 3, color: sd.color || '#ffb060', side: sd.side || 'b' });
    }
    for (var fi = 0; fi < (s.fx || []).length; fi++) {
      var fd = s.fx[fi], fk = 'f' + fi;
      if (t < fd.t || D.fired[fk]) continue;
      D.fired[fk] = 1;
      D.fx.push({ type: fd.type || 'spark', x: fd.x, y: fd.y, dir: fd.dir || 1,
        color: fd.color || '#cfd8ff', life: fd.life || 0.5, maxlife: fd.life || 0.5 });
    }
    // 弹道：撞石先炸，再判人；两侧都吃分离，不会穿模
    for (i = D.shots.length - 1; i >= 0; i--) {
      var b = D.shots[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      var hit = false;
      for (var zi = 0; zi < P.zones.length; zi++) {
        var z = P.zones[zi];
        if (z.block && hitRect(b.x, b.y, b.r, z)) { hit = true; break; }
      }
      if (hit) {
        D.zapped++;
        D.fx.push({ type: 'spark', x: b.x, y: b.y, color: b.color, life: 0.26, maxlife: 0.26 });
        D.shots.splice(i, 1); continue;
      }
      for (var ui = 0; ui < D.units.length; ui++) {
        var tu = D.units[ui];
        if (tu.side === b.side) continue;
        if (Math.hypot(tu.x - b.x, tu.y - b.y) < tu.r + b.r) {
          D.fx.push({ type: 'hit', x: b.x, y: b.y, color: b.color, life: 0.3, maxlife: 0.3 });
          D.shots.splice(i, 1); hit = true; break;
        }
      }
      if (hit) continue;
      if (b.life <= 0 || b.x < -400 || b.x > 1400 || b.y < -700 || b.y > 700) D.shots.splice(i, 1);
    }
    for (i = D.fx.length - 1; i >= 0; i--) {
      D.fx[i].life -= dt;
      if (D.fx[i].life <= 0) D.fx.splice(i, 1);
    }
    if (t >= (s.dur || 6)) {
      D.recovering = true; D.recoverT = 0;
      for (i = 0; i < D.units.length; i++) {
        var ea = actor(D.units[i].who);
        if (ea) ea.moving = false;
      }
      return false;
    }
    return false;
  }

  function duelRestore() {
    var D = P && P.duel;
    if (!D) return;
    for (var i = 0; i < D.units.length; i++) {
      var a = actor(D.units[i].who);
      if (a && D.units[i].scale0) a.scale = D.units[i].scale0;
      if (a) { a.moving = false; a.x = D.units[i].x; a.y = D.units[i].y; }
    }
  }

  // 空中托浮：一层极淡椭圆 + 两道慢转细弧 + 三点缓移灵屑。
  // 刻意不做大光晕：中心低 alpha、边缘收干净，靠细线与慢动读“灵气在流”。
  function duelDrawAuras(g) {
    var D = P && P.duel;
    if (!D) return;
    var A = D.auraA == null ? 1 : D.auraA;
    if (A <= 0.01) return;
    var clock = P.clock || 0;
    for (var i = 0; i < D.units.length; i++) {
      var u = D.units[i];
      if (!u.aura) continue;
      var a = actor(u.who);
      if (!a || !a.show) continue;
      var c = (window.Sprites || {})[a.spr || u.who];
      var sc = a.scale || 1.6, ch = (c ? c.height : 14) * sc;
      var x = sx(u.x, g), y = sy(u.y, g) + ch * 0.5 + 2;
      if (x < -70 || x > P.view.w + 70 || y < -60 || y > P.view.h + 80) continue;
      var pal = DUEL_AURA[u.aura] || DUEL_AURA.wood;
      var ph = clock * 0.55 + i * 1.9;
      var rx = ch * 0.40 + Math.sin(ph * 0.7) * 1.3, ry = rx * 0.32;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.36);
      var grd = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
      grd.addColorStop(0, 'rgba(' + pal.rgb + ',' + (0.28 * A).toFixed(3) + ')');
      grd.addColorStop(0.58, 'rgba(' + pal.rgb + ',' + (0.13 * A).toFixed(3) + ')');
      grd.addColorStop(1, 'rgba(' + pal.rgb + ',0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 0.48 * A;
      ctx.strokeStyle = 'rgba(' + pal.rgb + ',.95)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, rx * 0.76, ph, ph + 1.45); ctx.stroke();
      ctx.globalAlpha = 0.24 * A;
      ctx.beginPath(); ctx.arc(0, 0, rx * 0.94, -ph * 1.25, -ph * 1.25 + 1.05); ctx.stroke();
      ctx.restore();
      for (var j = 0; j < 3; j++) {
        var ang = ph * 0.75 + j * 2.094;
        var mx = x + Math.cos(ang) * rx * 0.82;
        var my = y + Math.sin(ang) * ry * 0.82 - 1.4 - Math.sin(ph * 1.5 + j) * 1.1;
        ctx.save();
        ctx.globalAlpha = (0.30 + 0.20 * Math.sin(ph * 1.2 + j * 1.7)) * A;
        ctx.fillStyle = 'rgba(' + pal.core + ',.95)';
        ctx.beginPath(); ctx.arc(mx, my, 1.3, 0, 6.283); ctx.fill();
        ctx.restore();
      }
    }
  }

  function duelDrawShadows(g) {
    var D = P && P.duel;
    if (!D) return;
    if (D.phase === 'air') { duelDrawAuras(g); return; }
    for (var i = 0; i < D.units.length; i++) {
      var u = D.units[i], a = actor(u.who);
      if (!a || !a.show) continue;
      var c = (window.Sprites || {})[a.spr || u.who];
      var sc = a.scale || 1.6, ch = (c ? c.height : 14) * sc;
      var x = sx(u.x, g), y = sy(u.y, g) + ch * 0.5;
      if (x < -60 || x > P.view.w + 60) continue;
      ctx.save();
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = 'rgba(6,8,10,.95)';
      ctx.beginPath(); ctx.ellipse(x, y, ch * 0.30, ch * 0.09, 0, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  function duelDrawFx(g) {
    var D = P && P.duel;
    if (!D) return;
    var i, j;
    // 空中：身后的风线 —— 看得出人在飞，而不是站在空气里
    if (D.phase === 'air') {
      ctx.save();
      ctx.lineCap = 'round';
      for (i = 0; i < D.units.length; i++) {
        var u = D.units[i];
        var mx = u.x - u.px, my = u.y - u.py;
        if (mx * mx + my * my < 1.2) continue;
        var ax = sx(u.x, g), ay = sy(u.y, g);
        var bx = sx(u.px, g), by = sy(u.py, g);
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = 'rgba(170,206,226,.95)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx, by - 10); ctx.lineTo(ax, ay - 10); ctx.stroke();
        ctx.globalAlpha = 0.12;
        ctx.beginPath(); ctx.moveTo(bx, by + 8); ctx.lineTo(ax, ay + 8); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.lineCap = 'round';
    for (i = 0; i < D.shots.length; i++) {
      var b = D.shots[i];
      var x = sx(b.x, g), y = sy(b.y, g);
      var tx = sx(b.x - b.vx * 0.05, g), ty = sy(b.y - b.vy * 0.05, g);
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.r * 1.1;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = 0.20;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(x, y, b.r * 2.4, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, b.r * 0.55, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    for (i = 0; i < D.fx.length; i++) {
      var f = D.fx[i];
      var k = clamp(f.life / (f.maxlife || 0.4), 0, 1);
      var fx0 = sx(f.x, g), fy0 = sy(f.y, g);
      ctx.save();
      if (f.type === 'slash') {
        ctx.globalAlpha = k;
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 2.6;
        ctx.translate(fx0, fy0);
        ctx.scale(f.dir < 0 ? -1 : 1, 1);
        ctx.beginPath(); ctx.arc(0, 0, 17, -1.15, 0.85); ctx.stroke();
        ctx.globalAlpha = k * 0.5;
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(0, 0, 10, -1.0, 0.7); ctx.stroke();
      } else if (f.type === 'spark') {
        ctx.globalAlpha = k;
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 1.6;
        for (j = 0; j < 6; j++) {
          var a0 = j / 6 * 6.283 + (Math.abs(f.x) % 1);
          var r0 = 3, r1 = 3 + 12 * (1 - k);
          ctx.beginPath();
          ctx.moveTo(fx0 + Math.cos(a0) * r0, fy0 + Math.sin(a0) * r0);
          ctx.lineTo(fx0 + Math.cos(a0) * r1, fy0 + Math.sin(a0) * r1);
          ctx.stroke();
        }
      } else if (f.type === 'hit') {
        ctx.globalAlpha = k;
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(fx0, fy0, 4 + 14 * (1 - k), 0, 6.283); ctx.stroke();
        ctx.globalAlpha = k * 0.8;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(fx0, fy0, 2.4 * k + 1, 0, 6.283); ctx.fill();
      } else if (f.type === 'dust') {
        var p = 1 - k;
        ctx.globalAlpha = k * 0.5;
        ctx.strokeStyle = 'rgba(206,196,170,.95)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(fx0, fy0, 8 + p * 26, (8 + p * 26) * 0.32, 0, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = k * 0.22;
        ctx.fillStyle = 'rgba(196,184,150,.95)';
        ctx.beginPath(); ctx.ellipse(fx0, fy0 - 2, 10 + p * 18, (10 + p * 18) * 0.24, 0, 0, 6.283); ctx.fill();
      } else if (f.type === 'wind') {
        ctx.globalAlpha = k * 0.45;
        ctx.strokeStyle = 'rgba(186,214,232,.95)';
        ctx.lineWidth = 1.4;
        for (j = 0; j < 3; j++) {
          var wy = fy0 + (j - 1) * 9;
          ctx.beginPath();
          ctx.moveTo(fx0 - f.dir * 6, wy);
          ctx.lineTo(fx0 + f.dir * (24 + j * 8), wy);
          ctx.stroke();
        }
      } else if (f.type === 'ring') {
        ctx.globalAlpha = k * 0.6;
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(fx0, fy0, 6 + (1 - k) * 42, 0, 6.283); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function duelProbe() {
    if (!P || !P.duel) return null;
    var D = P.duel, units = [], minGap = 999, blocked = 0;
    for (var i = 0; i < D.units.length; i++) {
      var u = D.units[i];
      units.push({ who: u.who, x: +u.x.toFixed(1), y: +u.y.toFixed(1), r: u.r, aura: u.aura || null,
        slow: +(u.slowT || 0).toFixed(2), haz: Object.keys(u.haz || {}).length });
      for (var zi = 0; zi < P.zones.length; zi++) {
        var z = P.zones[zi];
        if (z.block && hitRect(u.x, u.y, u.r - 0.5, z)) blocked++;
      }
      for (var j = i + 1; j < D.units.length; j++) {
        var v = D.units[j];
        var gap = Math.hypot(u.x - v.x, u.y - v.y) - (u.r + v.r);
        if (gap < minGap) minGap = gap;
      }
    }
    return { phase: D.phase, t: +D.t.toFixed(2), units: units,
      minGap: +minGap.toFixed(2), blocked: blocked, shots: D.shots.length, fx: D.fx.length };
  }

  function enterStep(i) {
    if (!P || !P.active || P.finished) return;
    if (i >= P.steps.length) { finish('normal'); return; }
    P.i = i; P.stepT = 0;
    var s = P.steps[i];
    if (s.t === 'weather') {
      P.weather = { kind: s.kind || 'clear', speed: s.speed == null ? 1 : s.speed, t: 0 };
      next();
    } else if (s.t === 'actor') {
      var a = actor(s.who);
      if (a) {
        if (s.show != null) a.show = !!s.show;
        if (s.x != null) a.x = s.x;
        if (s.y != null) a.y = s.y;
        if (s.dir != null) a.dir = s.dir;
        if (s.rot != null) a.rot = s.rot;   // 绕脚底旋转，演倒地 / 倚靠
        // act：改 / 清当前姿势。hold 摆下的盘坐要能在换场时收掉 ——
        // 不然曲魂从洞窟盘坐到阵心，还是那一副盘腿。
        if (s.act != null) { a.act = s.act; a.actT = 0; }
        // scale：同一段里换景别（大远景 → 近景）。两场戏共用一张长带时，
        // 只在 actors 定义里给一个 scale，人就永远是同一个大小，远处那场会空得看不见人。
        if (s.scale != null) a.scale = s.scale;
      }
      next();
    } else if (s.t === 'say') {
      sayStep(s, i);
    } else if (s.t === 'walk') {
      var w = actor(s.who);
      if (!w) { next(); return; }
      // 起步前先朝向目标：否则上一拍往左走，下一拍「穿门向右」截出来是背对山门。
      var wdx = (s.to && s.to[0] != null) ? s.to[0] - w.x : 0;
      if (Math.abs(wdx) > 2) w.dir = wdx < 0 ? -1 : 1;
      w.moving = true;
    } else if (s.t === 'act') {
      var b = actor(s.who);
      if (b) {
        b.act = s.anim || 'bow'; b.actT = 0; b.actDur = s.dur || 0.6;
        if (s.dir != null) b.dir = s.dir;
        // 不再借主画布 atkAnim：那道剑弧按战斗朝向画，跟「行礼」对不上，会飘在人物旁边。
        // 动作全交给本层 drawAct，位置永远贴着剧情人物。
      }
    } else if (s.t === 'prop') {
      // 两种用法：
      //   { t:'prop', who:'hanli', n:'bottle', hand:1, s:1 }  手持（跟人走，自动镜像）
      //   { t:'prop', x:120, y:-6, n:'order', s:1.2 }         落地（场景坐标，留在原地）
      if (s.who) {
        var pa = actor(s.who);
        if (pa) {
          pa.prop = s.n ? { n: s.n, hand: s.hand == null ? 1 : s.hand, ho: s.ho == null ? 1 : s.ho, dy: s.dy == null ? 0 : s.dy, s: s.s == null ? 1 : s.s, tint: s.tint || null } : null;
        }
      } else if (s.n) {
        P.props.push({ x: s.x || 0, y: s.y || 0, n: s.n, s: s.s == null ? 1 : s.s, t: 0, tint: s.tint || null, flat: !!s.flat });
      } else if (s.clear) {
        P.props.length = 0;
      }
      next();
    } else if (s.t === 'cam') {
      P.camFrom = { x: P.cam.x, y: P.cam.y };
      P.camTo = { x: s.dx || 0, y: s.dy || 0 };
    } else if (s.t === 'fade') {
      P.fade = s.from || 0;
    } else if (s.t === 'wait') {
      // 只有计时，没有副作用
    } else if (s.t === 'zone') {
      // 改场上某一块东西的参数（按 zone 的 name 找）。
      // 没有这一条，「低阶灵石闪一下就灭 → 换中阶灵石 → 黄芒冲顶」只能靠
      // 两座阵叠着演（会同时亮）或黑场硬切（因果就断了）。
      // 目前只放六个开关：lit（亮度）/ show（显不显示）/ a（浓度）/ broken（阵缺角多大）
      // / glow（霞光强度，tribulation 结丹天劫收尾的五色霞光用）/ out（九盏灯灭了几盏）。
      for (var zi = 0; zi < P.zones.length; zi++) {
        var zn = P.zones[zi];
        if (!s.name || zn.name !== s.name) continue;
        if (s.lit != null) zn.lit = s.lit;
        if (s.out != null) zn.out = s.out;
        if (s.glow != null) zn.glow = s.glow;
        if (s.a != null) zn.a = s.a;
        if (s.broken != null) zn.broken = s.broken;
        if (s.hole != null) zn.hole = s.hole;
        if (s.show != null) zn.hidden = !s.show;
      }
      next();
    } else if (s.t === 'duel') {
      duelStart(s);
    } else if (s.t === 'tone') {
      // 中途换场调。kuixing 一条带子里走完「山洞 → 石阶 → 崖顶 → 海上」，
      // 场调要是钉死在 stage 上，出了洞口整屏还是洞里的冷黑，白昼的骄阳就白给了。
      P.tone = s.v || 'none';
      toneKey = '';                 // 换调必须让离屏缓存重画
      next();
    } else {
      console.warn('[StoryStage] 未实现的命令：', s.t);
      next();
    }
  }

  function advance(dt) {
    if (!P || !P.active || P.finished) return;
    var s = P.steps[P.i];
    if (!s) { finish('normal'); return; }
    P.stepT += dt;
    P.clock = (P.clock || 0) + dt;
    if (P.weather) P.weather.t += dt;
    if (P.props && P.props.length) {
      for (var pi = 0; pi < P.props.length; pi++) P.props[pi].t += dt;
    }

    var done = false;
    if (s.t === 'walk') {
      var a = actor(s.who);
      done = !a || moveStep(a, s, dt) || P.stepT >= (s.dur || 3) + 0.8;
      if (done && a) a.moving = false;
    } else if (s.t === 'act') {
      var b = actor(s.who);
      if (b) b.actT = Math.min(b.actDur || 0.6, P.stepT);
      // hold：这一拍只负责「摆姿势」，不陪着等它演完。
      // 盘坐、拄剑站着这类姿势要撑过后头十几句台词，按 dur 自动清掉等于没摆。
      done = s.hold ? P.stepT >= 0.02 : P.stepT >= (s.dur || 0.6);
      if (done && b && !s.hold) { b.act = ''; b.actT = 0; }
    } else if (s.t === 'cam') {
      var k = ease(P.stepT / (s.dur || 1));
      P.cam.x = lerp(P.camFrom.x, P.camTo.x, k);
      P.cam.y = lerp(P.camFrom.y, P.camTo.y, k);
      done = P.stepT >= (s.dur || 1);
    } else if (s.t === 'fade') {
      var kf = ease(P.stepT / (s.dur || 0.4));
      P.fade = lerp(s.from || 0, s.to || 0, kf);
      done = P.stepT >= (s.dur || 0.4);
    } else if (s.t === 'wait') {
      done = P.stepT >= (s.dur || 0.5);
    } else if (s.t === 'duel') {
      done = duelAdvance(s, dt);
      if (done) P.duel = null;
    }
    if (done) next();
  }

  function next() {
    if (!P || !P.active || P.finished || nextQueued) return;
    nextQueued = true;
    // 用一次性排队代替「忙标志丢弃」：同一拍里 onEnd 与计时完成可能都叫 next，
    // 旧写法会把后一次直接丢掉，步子就永远停在这一拍。
    setTimeout(function () {
      nextQueued = false;
      if (!P || !P.active || P.finished) return;
      enterStep(P.i + 1);
    }, 0);
  }

  function tick(dt) {
    if (!P || !P.active || P.finished) return false;
    var d = clamp(+dt || 0, 0, 0.05);
    advance(d);
    applyCam();
    draw();
    return true;
  }

  function frame(t) {
    if (!P || !P.active) return;
    var dt = 0;
    if (lastT) dt = clamp((t - lastT) / 1000, 0, 0.05);
    lastT = t;
    if (document.visibilityState !== 'hidden') advance(dt);
    applyCam();
    draw();
    raf = requestAnimationFrame(frame);
  }

  // 场调层：预渲染到离屏画布，只在尺寸 / 种类变化时重建（每帧都要贴一次）
  var toneCv = null, toneKey = '';
  function drawTone(w, h) {
    if (!P.tone || P.tone === 'none') return;
    // 版本前缀：改了配色/参数一定换 key，否则旧场调会被缓存一直贴下去
    var isDusk = P.tone === 'dusk';
    var isNight = P.tone === 'night';
    // 洞窟：地下没有天光，四周要压到近黑；但中心不能压 —— 人还得看得清。
    // 用「indoor 的暖褐」会把钟乳石染成土墙，用「night 的冷蓝」又像露天地面，
    // 所以单开一档：冷墨（近黑偏蓝灰）+ 中心一层极弱的冷白，像洞壁的湿光。
    var isCave = P.tone === 'cave';
    var key = 't3:' + P.tone + ':' + w + 'x' + h;
    if (key !== toneKey || !toneCv) {
      toneKey = key;
      toneCv = document.createElement('canvas');
      toneCv.width = w; toneCv.height = h;
      var t2 = toneCv.getContext('2d');
      var cx = w / 2, cy = h * 0.56;
      // 只压边缘、中心留透：人物要看得清，整屏压暗会把他们一起吃掉。
      var grd = t2.createRadialGradient(cx, cy, Math.min(w, h) * 0.16, cx, cy, Math.max(w, h) * 0.80);
      if (isNight) {
        // 深夜：先整屏压一层冷蓝（地表本来偏亮，只靠边缘晕压不下来），再叠暗角。
        t2.fillStyle = 'rgba(16,21,40,.34)';
        t2.fillRect(0, 0, w, h);
        grd.addColorStop(0, 'rgba(12,16,32,0)');
        grd.addColorStop(0.42, 'rgba(10,14,28,.26)');
        grd.addColorStop(0.76, 'rgba(6,9,20,.56)');
        grd.addColorStop(1, 'rgba(3,4,10,.84)');
      } else if (isCave) {
        // 洞窟：离天光最远的地方。整屏那层别压太狠 —— 洞壁与洞底本身已经是近黑，
        // 再叠 .42 就只剩一片糊；真正要压的是四边（暗角），中心留给洞壁反光。
        t2.fillStyle = 'rgba(12,14,18,.14)';
        t2.fillRect(0, 0, w, h);
        grd.addColorStop(0, 'rgba(14,16,20,0)');
        grd.addColorStop(0.40, 'rgba(12,14,19,.12)');
        grd.addColorStop(0.74, 'rgba(8,10,14,.38)');
        grd.addColorStop(1, 'rgba(4,5,8,.74)');
      } else if (isDusk) {
        // 傍晚的广场：天光退了，照明全靠青铜灯盏里的白石（ch129）。
        // 冷蓝紫压边，中心留一点暖 —— 压得太黑就看不出是「灯火通明」。
        grd.addColorStop(0, 'rgba(28,32,56,0)');
        grd.addColorStop(0.45, 'rgba(24,28,52,.14)');
        grd.addColorStop(0.78, 'rgba(16,19,38,.44)');
        grd.addColorStop(1, 'rgba(9,11,22,.72)');
      } else {
        // 室内：四壁压暗，模拟只有一盏盏灯烛照着的封闭石屋
        grd.addColorStop(0, 'rgba(44,28,16,0)');
        grd.addColorStop(0.45, 'rgba(38,25,14,.10)');
        grd.addColorStop(0.78, 'rgba(26,17,10,.40)');
        grd.addColorStop(1, 'rgba(14,9,6,.66)');
      }
      t2.fillStyle = grd;
      t2.fillRect(0, 0, w, h);
      // 中心光：室内是油灯火色，傍晚是灵石那层冷白，都是很轻的一层气氛
      var warm = t2.createRadialGradient(cx, cy, 8, cx, cy, Math.min(w, h) * 0.42);
      if (isDusk || isNight || isCave) {
        // 洞窟中心只留一层「洞壁反光」级别的冷白：给多了，钟乳石和人都被洗成灰的；
        // 给没了，画面正中就是一块死黑，人物站进去像剪影。
        var cw = isCave ? 0.070 : (isNight ? 0.06 : 0.10);
        warm.addColorStop(0, 'rgba(214,226,236,' + cw + ')');
        warm.addColorStop(0.55, 'rgba(176,196,222,' + (cw * 0.5) + ')');
        warm.addColorStop(1, 'rgba(160,186,214,0)');
      } else {
        warm.addColorStop(0, 'rgba(246,192,104,.16)');
        warm.addColorStop(0.55, 'rgba(232,166,76,.07)');
        warm.addColorStop(1, 'rgba(226,164,80,0)');
      }
      t2.fillStyle = warm;
      t2.fillRect(0, 0, w, h);
    }
    ctx.drawImage(toneCv, 0, 0);
  }

  function draw() {
    if (!ctx || !P || !P.view) return;
    var g = G();
    if (!g) return;
    var w = P.view.w, h = P.view.h;
    ctx.clearRect(0, 0, w, h);
    // 自带纸底的段落（opaque:true）：先铺一层不透明的宣纸。
    // 地面那块 zone 本身是半透明的，不垫纸，底下战斗地图的羊皮纸、山形、
    // 甚至灵草名字的小标签都会整片透上来（实拍里「子夜花」就悬在药案前）。
    // 也可以给一个颜色字符串（opaque:'#2a2622'）：室内暗场用宣纸那种亮黄底会整屏发白，
    // 地火之屋这类坞石石室要的是近乎全黑的底子。
    if (P.opaque) {
      var pp = typeof P.opaque === 'string'
        ? P.opaque
        : ((window.MAP_CODEX_STYLE && window.MAP_CODEX_STYLE.paper && window.MAP_CODEX_STYLE.paper.base) || '#ddd6c3');
      ctx.fillStyle = pp;
      ctx.fillRect(0, 0, w, h);
    }
    drawZones(g);
    // 场调压在「地面之后、人物之前」：地面是不透明的，场调画在前面会被整片盖掉
    // （曾经 indoor / dusk 一点效果都没有，就是因为顺序反了）；放在人物之前，
    // 剪影不被压暗，台上一眼还看得清谁在说话。
    drawTone(w, h);
    drawProps(g);
    duelDrawShadows(g);
    drawActors(g);
    duelDrawFx(g);
    drawPropLight(g);
    drawWeather(Math.min(w, h));
    if (P.fade > 0.001) {
      ctx.globalAlpha = clamp(P.fade, 0, 1);
      ctx.fillStyle = '#05070a';
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }

  function sx(x, g) { return P.origin.x + x - g.cam.x; }
  function sy(y, g) { return P.origin.y + y - g.cam.y; }

  function drawZones(g) {
    for (var i = 0; i < P.zones.length; i++) {
      var z = P.zones[i];
      if (z.hidden) continue;                       // zone 步可以中途藏起 / 放出某一块
      var x = sx(z.x, g), y = sy(z.y, g);
      if (x + z.w < -40 || y + z.h < -40 || x > P.view.w + 40 || y > P.view.h + 40) continue;
      drawZone(z, x, y);
    }
  }

  // 手持光源在场景里的照度：月光石一出，整间石屋要「亮起来」（ch364「屋内变得
  // 清晰可见了」）。只给道具本体画一圈光晕是不够的 —— 人手上亮着一颗，
  // 四壁照旧漆黑，读成「他拿着一颗发光的小石头站着」，不是「屋里亮了」。
  // 注意：手持道具挂在 actor.prop 上（不是 P.props，那个是落地道具）。
  function drawPropLight(g) {
    if (!P || !P.actors) return;
    var lights = [];
    for (var i = 0; i < P.actors.length; i++) {
      var a = P.actors[i];
      if (!a || !a.show || !a.prop || a.prop.n !== 'moonstone') continue;
      lights.push(a);
    }
    if (!lights.length) return;
    var prev = ctx.globalCompositeOperation;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var li = 0; li < lights.length; li++) {
      var ac = lights[li];
      var cx = sx(ac.x || 0, g), cy = sy(ac.y || 0, g) - 14 * (ac.scale || 1) * 0.5;
      var rr = 96 + 110 * (ac.scale || 1) * 0.5;
      var fl = 0.88 + Math.abs(Math.sin((P.clock || 0) * 1.1 + li)) * 0.12;
      var lg = ctx.createRadialGradient(cx, cy, 5, cx, cy, rr);
      lg.addColorStop(0, 'rgba(158,192,212,' + (0.34 * fl) + ')');
      lg.addColorStop(0.42, 'rgba(126,166,192,' + (0.15 * fl) + ')');
      lg.addColorStop(1, 'rgba(104,146,176,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    ctx.globalCompositeOperation = prev;
  }

  // 水墨远山：一条由正弦叠加出来的山脊，填到 zone 底。
  // 单画一层是「一排锯齿」，三层错开、越远越淡，才有纵深。
  function inkRange(c, x, y, w, h, baseFrac, ampFrac, alpha, col, seed) {
    var baseY = y + h * baseFrac;
    c.globalAlpha = alpha;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x - 2, y + h + 2);
    c.lineTo(x - 2, baseY);
    var seg = 14;
    for (var i = 0; i <= seg; i++) {
      var rx = x + (w * i) / seg;
      var rh = Math.sin(i * 0.9 + seed) * 0.5 + Math.sin(i * 2.3 + seed * 1.7) * 0.3 + Math.sin(i * 4.1 + seed * 0.6) * 0.2;
      c.lineTo(rx, baseY - h * ampFrac * (0.35 + rh * 0.65));
    }
    c.lineTo(x + w + 2, y + h + 2);
    c.closePath();
    c.fill();
  }

  function drawZone(z, x, y) {
    var c = ctx;
    c.save();
    c.globalAlpha = 0.72;
    c.lineWidth = 1.2;
    c.strokeStyle = 'rgba(28,24,20,.62)';
    c.fillStyle = 'rgba(28,24,20,.30)';
    if (z.kind === 'house' || z.kind === 'hut' || z.kind === 'ruin') {
      if (z.kind === 'ruin') {
        // 半塌石室：画成「一整间带屋顶的房子」就再没有塌的意思了。
        // 只留三面断墙 —— 顶边参差（缺口高低不齐）、右上一角整块塌掉、墙脚一堆碎石。
        var ry = y + z.h * 0.16, rh = z.h * 0.84;
        var segN = Math.max(3, Math.round(z.w / 42));
        c.globalAlpha = 0.92;
        var rgd = c.createLinearGradient(0, ry, 0, ry + rh);
        rgd.addColorStop(0, 'rgba(112,106,96,1)');
        rgd.addColorStop(1, 'rgba(76,70,62,1)');
        c.fillStyle = rgd;
        c.beginPath();
        c.moveTo(x, ry + rh);
        c.lineTo(x, ry + 4);
        // 断口：一块高一块低，最后一截塌到墙腰
        for (var ri = 0; ri < segN; ri++) {
          var rx0 = x + z.w * ri / segN, rx1 = x + z.w * (ri + 1) / segN;
          var cut = ri === segN - 1 ? rh * 0.62
                  : rh * (ri % 2 ? 0.14 : 0.26) * (0.7 + (ri % 3) * 0.18);
          c.lineTo(rx0 + 3, ry + cut);
          c.lineTo(rx1 - 3, ry + cut * 0.82 + rh * 0.06);
        }
        c.lineTo(x + z.w, ry + rh);
        c.closePath();
        c.fill();
        c.globalAlpha = 0.42; c.strokeStyle = 'rgba(34,30,26,.9)';
        c.lineWidth = 1.2;
        c.stroke();
        // 石砌横缝：只画在墙身里，不越过断口
        c.globalAlpha = 0.18;
        for (var ry2 = ry + rh * 0.22; ry2 < ry + rh - 4; ry2 += 15) {
          c.beginPath(); c.moveTo(x + 2, ry2); c.lineTo(x + z.w - 2, ry2); c.stroke();
        }
        // 门洞：塌了半边，黑洞只到墙腰（别开成整面墙的方口，那是城门不是石室）
        c.globalAlpha = 0.80;
        c.fillStyle = 'rgba(26,22,18,1)';
        c.fillRect(x + z.w * 0.47, ry + rh * 0.46, z.w * 0.22, rh * 0.54);
        // 塌落的一根横梁：从断口斜搭到门框上 —— 这一笔才把「塌」讲清楚
        c.globalAlpha = 0.86;
        c.strokeStyle = 'rgba(74,60,44,1)';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(x + z.w * 0.62, ry + rh * 0.06);
        c.lineTo(x + z.w * 0.50, ry + rh * 0.50);
        c.stroke();
        c.lineWidth = 1.2;
        // 断梁下缘一道亮边，读得出是木料不是裂缝
        c.globalAlpha = 0.40;
        c.strokeStyle = 'rgba(160,140,110,.9)';
        c.beginPath();
        c.moveTo(x + z.w * 0.64, ry + rh * 0.09);
        c.lineTo(x + z.w * 0.52, ry + rh * 0.50);
        c.stroke();
        // 墙脚碎石：三块大小不一的落石
        c.globalAlpha = 0.80;
        c.fillStyle = 'rgba(124,118,106,1)';
        c.strokeStyle = 'rgba(40,36,30,.9)';
        for (var rk = 0; rk < 3; rk++) {
          var kx2 = x + z.w * (0.06 + rk * 0.30) + (rk % 2) * 10;
          var kw2 = 12 + (rk % 3) * 5, kh2 = 6 + (rk % 2) * 3;
          c.beginPath();
          c.moveTo(kx2, ry + rh);
          c.lineTo(kx2 + kw2 * 0.2, ry + rh - kh2);
          c.lineTo(kx2 + kw2 * 0.8, ry + rh - kh2 * 0.8);
          c.lineTo(kx2 + kw2, ry + rh);
          c.closePath(); c.fill(); c.stroke();
        }
      } else {
        // 木屋 / 石屋（ch272 营地：「一间间大小不一的木屋、石屋在禁制大阵中若隐若现」）：
        // 默认那层半透明暗块只够当远景剪影 —— 一排房子挨着排，会糊成一道灰墙。
        // 近景给 fill（墙）与 roof（屋顶）两个色，再挖一个门洞：
        // 认得出「这一间朝哪边开门」，营地「按门派分片、排列乱七八糟」才立得住。
        var hF = z.fill || null, hR = z.roof || null;
        if (hF) { c.globalAlpha = 0.96; c.fillStyle = hF; }
        c.fillRect(x, y + 10, z.w, z.h - 10);
        c.beginPath();
        c.moveTo(x - 8, y + 12); c.lineTo(x + z.w / 2, y - z.h * 0.34); c.lineTo(x + z.w + 8, y + 12);
        c.closePath();
        if (hR) { c.globalAlpha = 0.96; c.fillStyle = hR; }
        c.fill();
        c.globalAlpha = hF ? 0.42 : c.globalAlpha;
        if (hF) c.strokeStyle = 'rgba(30,24,18,.88)';
        c.stroke();
        if (hF) {
          // 墙脚一道暗边：屋从地上「立」起来靠的就是这一道
          c.globalAlpha = 0.26;
          c.fillStyle = 'rgba(20,16,12,1)';
          c.fillRect(x, y + z.h - 5, z.w, 5);
          // 门洞 + 一扇小窗：门开在正中，窗偏左（近景才看得出门朝人）
          c.globalAlpha = 0.74;
          c.fillStyle = 'rgba(26,20,14,1)';
          var hDW = Math.max(12, z.w * 0.20), hDH = Math.min(z.h * 0.48, 36);
          c.fillRect(x + z.w * 0.5 - hDW / 2, y + z.h - hDH, hDW, hDH);
          c.globalAlpha = 0.44;
          c.fillRect(x + z.w * 0.16, y + z.h * 0.36, z.w * 0.15, z.h * 0.11);
        }
      }
    } else if (z.kind === 'wall') {
      // 高墙：黑水巷两岸、七玄门山门都用这个。整块压暗 + 错缝石砌 + 墙头压顶。
      // 不描外框 —— 一圈矩形边框看着像木板围栏，不像砖石墙。
      c.globalAlpha = 0.72;
      var wgd = c.createLinearGradient(0, y, 0, y + z.h);
      wgd.addColorStop(0, 'rgba(64,56,48,1)');
      wgd.addColorStop(1, 'rgba(42,36,30,1)');
      c.fillStyle = wgd; c.fillRect(x, y, z.w, z.h);
      c.globalAlpha = 0.24; c.strokeStyle = 'rgba(20,16,12,.9)';
      var wrow = 0;
      for (var wy = 0; wy < z.h; wy += 18, wrow++) {
        c.beginPath(); c.moveTo(x, y + wy); c.lineTo(x + z.w, y + wy); c.stroke();
        for (var wx = (wrow % 2) * 22; wx < z.w; wx += 44) {
          c.beginPath(); c.moveTo(x + wx, y + wy); c.lineTo(x + wx, y + wy + 18); c.stroke();
        }
      }
      // 墙头压顶一道略亮的石条，墙脚一道暗影 —— 墙才有「立起来」的高度
      c.globalAlpha = 0.34; c.fillStyle = 'rgba(148,136,114,.95)';
      c.fillRect(x, y, z.w, 4);
      c.globalAlpha = 0.30; c.fillStyle = 'rgba(14,10,8,1)';
      c.fillRect(x, y + z.h - 5, z.w, 5);
    } else if (z.kind === 'gate') {
      c.globalAlpha = 0.5;
      c.beginPath(); c.moveTo(x - 10, y + z.h); c.lineTo(x + 4, y - 12); c.stroke();
      c.beginPath(); c.moveTo(x + z.w - 4, y - 12); c.lineTo(x + z.w + 10, y + z.h); c.stroke();
    } else if (z.kind === 'stair') {
      if (z.stone) {
        // 青石阶（ch364「长长的青石阶梯，缓缓向上延伸而去，也不知道有多长」）。
        // 一坑（实拍两轮才认出来）：把每级踏面都画成「从画面左端拉到右端的一条斜带」，
        // 整片就读成一条**斑马纹斜坡 / 一条贴着地的传送带** —— 一级台阶也数不出来，
        // 而且带状条纹一路糊到人物脚下，人像站在条纹地毯上。
        // 台阶唯一的辨识点是**锯齿状轮廓**：踏面横、踢面竖，两者都短。
        // 做法：按级数把这条带子切成一段段「横一竖」，先描出锯齿轮廓，再把轮廓以下
        // 填成石体；每级只画三笔（踏面亮带 / 踢面暗竖 / 前沿影）。
        var qsN = Math.max(8, Math.round(z.w / (z.stepW || 26)));
        var qsRx = z.w / qsN;
        var qsSlope = z.slope == null ? (z.skew == null ? 0.18 : +z.skew) : +z.slope;
        var qsRise = z.w * qsSlope / qsN;
        var qsTop = y + z.h * (z.topFrac == null ? 0.62 : z.topFrac);
        var qsPath = [[x, qsTop]];
        for (var qi = 0; qi < qsN; qi++) {
          var qxe = x + (qi + 1) * qsRx;
          var qyt = qsTop - qi * qsRise;
          qsPath.push([qxe, qyt]);
          if (qi < qsN - 1) qsPath.push([qxe, qyt - qsRise]);
        }
        // 阶上那道岩壁（bank）：石阶是从岩体里凿出来的，不画就是一片斜搭在空中的板。
        // 填法：从锯齿轮廓往上一直填到这条带子的顶，下缘就贴着锯齿走。
        if (z.bank !== false) {
          c.globalAlpha = 0.96;
          var qsBankG = c.createLinearGradient(0, y - z.h * 0.20, 0, qsTop);
          qsBankG.addColorStop(0, 'rgba(20,19,20,0)');
          qsBankG.addColorStop(0.10, 'rgba(24,23,24,.72)');
          qsBankG.addColorStop(0.32, 'rgba(29,27,28,.94)');
          qsBankG.addColorStop(1, 'rgba(25,24,25,1)');
          c.fillStyle = qsBankG;
          c.beginPath();
          c.moveTo(x, y - z.h * 0.20);
          c.lineTo(x + z.w, y - z.h * 0.20);
          for (var qb = qsPath.length - 1; qb >= 0; qb--) c.lineTo(qsPath[qb][0] - 2.6, qsPath[qb][1] - 2.6);
          c.closePath(); c.fill();
          // 岩壁层理：三道，顺着阶的斜率，不能长过整条带子（通长直线 = 划痕）
          for (var ql = 0; ql < 3; ql++) {
            var qly = y - z.h * (0.02 + ql * 0.055);
            c.globalAlpha = 0.09;
            c.strokeStyle = 'rgba(132,124,112,.95)';
            c.lineWidth = 2.2;
            c.beginPath();
            c.moveTo(x, qly);
            c.lineTo(x + z.w * 0.72, qly - z.w * 0.72 * qsSlope * 0.9);
            c.stroke();
            c.globalAlpha = 0.26;
            c.strokeStyle = 'rgba(9,8,9,.95)';
            c.lineWidth = 1.3;
            c.beginPath();
            c.moveTo(x, qly + 2.6);
            c.lineTo(x + z.w * 0.72, qly + 2.6 - z.w * 0.72 * qsSlope * 0.9);
            c.stroke();
          }
        }
        // 石体：锯齿轮廓以下整块填掉（越往下越暗 —— 近处背光）
        c.globalAlpha = 1;
        var qsMassG = c.createLinearGradient(0, qsTop - qsRise * qsN * 0.5, 0, y + z.h);
        qsMassG.addColorStop(0, 'rgba(104,99,89,1)');
        qsMassG.addColorStop(0.35, 'rgba(80,76,68,1)');
        qsMassG.addColorStop(0.72, 'rgba(38,36,33,1)');
        qsMassG.addColorStop(1, 'rgba(26,25,25,1)');
        c.fillStyle = qsMassG;
        c.beginPath();
        c.moveTo(qsPath[0][0], qsPath[0][1]);
        for (var qm = 1; qm < qsPath.length; qm++) c.lineTo(qsPath[qm][0], qsPath[qm][1]);
        c.lineTo(x + z.w, y + z.h + 150);
        c.lineTo(x, y + z.h + 150);
        c.closePath(); c.fill();
        // 一级一级：踏面亮带 / 踢面暗竖 / 前沿影
        for (var qs = 0; qs < qsN; qs++) {
          var qxs = x + qs * qsRx, qxe2 = qxs + qsRx;
          var qy = qsTop - qs * qsRise;
          var qThick = 1.8 + (qs / qsN) * 1.5;              // 越往下（越近）踏面越厚
          c.globalAlpha = 0.62;
          c.fillStyle = 'rgba(158,151,136,1)';
          c.fillRect(qxs, qy - qThick, qsRx, qThick);
          c.globalAlpha = 0.80;
          c.fillStyle = 'rgba(26,25,24,.95)';
          c.fillRect(qxs, qy, 2.4, qsRise);                 // 踢面（竖）
          c.globalAlpha = 0.16;
          c.fillStyle = 'rgba(12,11,11,.95)';
          c.fillRect(qxs, qy + 0.4, qsRx, 3.0);             // 前沿影
          c.globalAlpha = 0.30;
          c.strokeStyle = 'rgba(224,218,200,.95)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(qxs, qy - qThick + 0.5);
          c.lineTo(qxe2, qy - qThick + 0.5);
          c.stroke();
          // 踏面上的石缝：一级一道，位置错开，不然是一片网格
          c.globalAlpha = 0.16;
          c.strokeStyle = 'rgba(22,21,21,.95)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(qxs + qsRx * ((qs % 3) * 0.29 + 0.16), qy);
          c.lineTo(qxs + qsRx * ((qs % 3) * 0.29 + 0.16), qy - qThick);
          c.stroke();
        }
        // 灰尘：久无人走（「阶梯上同样灰尘一层」）—— 撮在踏面上，不是白点乱飘
        c.globalAlpha = 0.12;
        c.fillStyle = 'rgba(218,212,196,.95)';
        for (var qd = 0; qd < 22; qd++) {
          var qdi = (qd * 7) % qsN;
          var qdx = x + (qdi + 0.5 + Math.sin(qd * 2.1) * 0.30) * qsRx;
          var qdy = qsTop - qdi * qsRise - 1.3;
          c.beginPath();
          c.ellipse(qdx, qdy, 3 + (qd % 3) * 2.2, 1.0, 0, 0, 6.283);
          c.fill();
        }
      } else {
        c.globalAlpha = 0.32;
        for (var t = 0; t < z.h; t += 16) { c.beginPath(); c.moveTo(x, y + t); c.lineTo(x + z.w, y + t - 5); c.stroke(); }
      }
    } else if (z.kind === 'bamboo') {
      // 竹丛：光杆细线远看是篱笆桩。竿要分节（一道道亮档），顶部要压叶簇，
      // 底下再铺一层落竹叶 —— 三样齐了才读得出「竹」。
      c.globalAlpha = 0.50;
      for (var bx = 8; bx < z.w; bx += 15) {
        var lean = (bx % 3) * 2 - 2;
        var top = y - 6;
        // 竿：一节一个色阶，节间一道亮档
        c.strokeStyle = 'rgba(58,74,50,.85)';
        c.beginPath(); c.moveTo(x + bx, y + z.h); c.lineTo(x + bx + lean, top); c.stroke();
        c.strokeStyle = 'rgba(118,138,96,.9)';
        for (var seg = 1; seg <= 3; seg++) {
          var sy = y + z.h - (z.h + 6) * seg / 4;
          c.beginPath(); c.moveTo(x + bx - 2.4, sy); c.lineTo(x + bx + lean + 2.4, sy); c.stroke();
        }
        // 叶簇：竿顶三两笔斜叶，左右各一撇；中段再压一簇 —— 光顶上有一撮，
        // 中段光杆一排还是栅栏
        c.strokeStyle = 'rgba(74,96,60,.92)';
        c.beginPath(); c.moveTo(x + bx + lean, top); c.lineTo(x + bx + lean + 11, top - 7); c.stroke();
        c.beginPath(); c.moveTo(x + bx + lean, top + 4); c.lineTo(x + bx + lean - 10, top - 4); c.stroke();
        c.beginPath(); c.moveTo(x + bx + lean, top + 9); c.lineTo(x + bx + lean + 9, top + 2); c.stroke();
        var mid2 = y + z.h * 0.42;
        c.beginPath(); c.moveTo(x + bx + lean, mid2); c.lineTo(x + bx + lean - 10, mid2 - 8); c.stroke();
        c.beginPath(); c.moveTo(x + bx + lean, mid2 + 5); c.lineTo(x + bx + lean + 10, mid2 - 3); c.stroke();
        // 落叶：竿脚一小片
        c.globalAlpha = 0.24;
        c.strokeStyle = 'rgba(74,96,60,.9)';
        c.beginPath(); c.moveTo(x + bx - 7, y + z.h - 2); c.lineTo(x + bx + 8, y + z.h - 5); c.stroke();
        c.globalAlpha = 0.50;
      }
    } else if (z.kind === 'cliff') {
      c.globalAlpha = 0.50;
      c.fillStyle = 'rgba(44,40,35,.26)';
      c.fillRect(x, y, z.w, z.h);
      c.strokeStyle = 'rgba(28,24,20,.62)';
      for (var ry = 10; ry < z.h; ry += 22) {
        c.beginPath(); c.moveTo(x + 4 + (ry % 3) * 3, y + ry); c.lineTo(x + z.w - 6, y + ry - 7); c.stroke();
      }
    } else if (z.kind === 'rope') {
      c.globalAlpha = 0.72;
      c.strokeStyle = 'rgba(190,164,116,.9)';
      c.beginPath(); c.moveTo(x + z.w / 2, y); c.lineTo(x + z.w / 2, y + z.h); c.stroke();
      for (var ky = 14; ky < z.h; ky += 17) {
        c.beginPath(); c.arc(x + z.w / 2, y + ky, 3.2, 0, 6.283); c.stroke();
      }
    } else if (z.kind === 'stoneDoor') {
      c.globalAlpha = 0.62;
      c.fillStyle = 'rgba(34,32,29,.62)';
      c.fillRect(x, y + 8, z.w, z.h - 8);
      c.strokeRect(x, y + 8, z.w, z.h - 8);
      c.beginPath(); c.moveTo(x + z.w / 2, y + 8); c.lineTo(x + z.w / 2, y + z.h); c.stroke();
      // pale：洞里的石门（kuixing 场一「只有一扇石门横在了身前」）。
      // 洞壁本身就近黑，再画一块深色矩形等于没画 —— 实拍里那扇门整场都没露过面。
      // 会透出月光的石头门扇要比洞壁亮一档，靠一圈更亮的门框认出来。
      if (z.pale) {
        // 门洞的进深：先掏一圈比门更大的暗，门才「嵌」在墙里
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(9,8,8,1)';
        c.fillRect(x - 9, y - 8, z.w + 18, z.h + 16);
        // 门楣 / 门槛：一上一下两道石头，门才有框
        c.globalAlpha = 0.94;
        c.fillStyle = 'rgba(74,69,60,1)';
        c.fillRect(x - 9, y - 8, z.w + 18, 9);
        c.fillRect(x - 9, y + z.h + 1, z.w + 18, 7);
        c.globalAlpha = 0.36;
        c.strokeStyle = 'rgba(198,190,170,.95)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(x - 9, y - 8); c.lineTo(x + z.w + 9, y - 8);
        c.stroke();
        // 门扇：会透月光的青石，横向渐变（左边受光）
        c.globalAlpha = 1;
        var sdG = c.createLinearGradient(x, 0, x + z.w, 0);
        sdG.addColorStop(0, 'rgba(112,106,94,1)');
        sdG.addColorStop(0.55, 'rgba(98,92,81,1)');
        sdG.addColorStop(1, 'rgba(82,77,68,1)');
        c.fillStyle = sdG;
        c.fillRect(x, y, z.w, z.h);
        // 两道铁箍（不是三等分的格 —— 画成等距横线，实拍读成「墙上的储物柜」）
        for (var sdl = 0; sdl < 2; sdl++) {
          var sdy = y + z.h * (0.17 + sdl * 0.56);
          c.globalAlpha = 0.62;
          c.fillStyle = 'rgba(46,43,38,1)';
          c.fillRect(x + 1, sdy, z.w - 2, 4);
          c.globalAlpha = 0.26;
          c.strokeStyle = 'rgba(226,218,198,.95)';
          c.lineWidth = 1;
          c.beginPath(); c.moveTo(x + 1, sdy + 0.5); c.lineTo(x + z.w - 1, sdy + 0.5); c.stroke();
        }
        // 门环
        c.globalAlpha = 0.72;
        c.strokeStyle = 'rgba(58,54,46,.95)';
        c.lineWidth = 2.2;
        c.beginPath();
        c.ellipse(x + z.w * 0.72, y + z.h * 0.50, z.w * 0.10, z.h * 0.045, 0, 0, 6.283);
        c.stroke();
        // 门缝在右侧，底下漏一线月光
        c.globalAlpha = 0.44;
        c.strokeStyle = 'rgba(30,28,25,.95)';
        c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(x + z.w - 1, y + 2); c.lineTo(x + z.w - 1, y + z.h); c.stroke();
        c.globalAlpha = 0.42;
        c.fillStyle = 'rgba(226,230,214,.95)';
        c.fillRect(x + 3, y + z.h + 2, z.w - 6, 2);
      }
      // lit：门后就是地火间，门框与门缝透出一线红光。
      // 坞石墙本身近黑，石门只画一块深色矩形会和墙糊成一片（实拍里三扇门读成「墙上的暗块」）；
      // 靠这道门缝的红光，才认得出「一排地火间」。
      if (z.lit) {
        // 门扇本身要压到几乎全黑，和墙拉开：只描一圈亮框、里面照旧是墙色，
        // 读出来是「墙上的三个橙色空画框」（实拍踩过）。
        c.globalAlpha = 0.94;
        c.fillStyle = 'rgba(14,12,11,1)';
        c.fillRect(x + 2, y + 10, z.w - 4, z.h - 12);
        c.globalAlpha = 0.82;
        c.strokeStyle = 'rgba(176,96,64,.9)';
        c.lineWidth = 1.8;
        c.strokeRect(x - 1, y + 7, z.w + 2, z.h - 5);
        c.globalAlpha = 0.68;
        c.strokeStyle = 'rgba(246,150,86,.92)';
        c.beginPath(); c.moveTo(x + z.w / 2, y + 13); c.lineTo(x + z.w / 2, y + z.h - 3); c.stroke();
        c.globalAlpha = 0.26;
        c.fillStyle = 'rgba(226,110,64,.95)';
        c.fillRect(x - 3, y + z.h - 4, z.w + 6, 3);
        c.lineWidth = 1.2;
      }
    } else if (z.kind === 'herb') {
      // 灵田：只画竖苗线就是一排篱笆桩。先铺一整块畦底（比地面深一档），
      // 苗画成簇状短撇、按垄排布，垄间留出沟 —— 这样才读得出「一畦一畦的药田」。
      c.globalAlpha = 0.30;
      c.fillStyle = 'rgba(58,66,44,1)';
      c.fillRect(x, y, z.w, z.h);
      c.globalAlpha = 0.34;
      c.strokeStyle = 'rgba(30,36,24,.9)';
      for (var fy = y + 12; fy < y + z.h; fy += 26) {
        c.beginPath(); c.moveTo(x, fy); c.lineTo(x + z.w, fy); c.stroke();
      }
      c.globalAlpha = 0.60;
      c.strokeStyle = 'rgba(96,116,64,.95)';
      for (var hx = 6; hx < z.w; hx += 14) {
        var hbase = y + 14 + ((hx / 14 | 0) % 2) * 13;
        for (var hy = hbase; hy < y + z.h - 6; hy += 26) {
          c.beginPath(); c.moveTo(x + hx, hy + 5); c.lineTo(x + hx + 3, hy - 2); c.stroke();
          c.beginPath(); c.moveTo(x + hx + 3, hy + 5); c.lineTo(x + hx, hy - 1); c.stroke();
        }
      }
    } else if (z.kind === 'stream') {
      // 溪流：先铺一条淡水带，再叠几道慢波纹。
      // 只画波纹会变成一堆横线，看不出是水。
      c.globalAlpha = 0.15;
      c.fillStyle = 'rgba(176,206,212,.95)';
      c.fillRect(x, y, z.w, z.h);
      c.globalAlpha = 0.30;
      c.strokeStyle = 'rgba(146,182,194,.95)';
      for (var sy2 = 16; sy2 < z.h; sy2 += 36) {
        c.beginPath();
        c.moveTo(x + 3, y + sy2);
        c.bezierCurveTo(x + z.w * 0.3, y + sy2 - 11, x + z.w * 0.7, y + sy2 + 11, x + z.w - 3, y + sy2);
        c.stroke();
      }
    } else if (z.kind === 'spiritpool') {
      // 洗灵池（V10C1911–C1930）：石阵底下一泓青碧色的池水，水心浮着净灵莲。
      // 池沿压一圈石，水面由青转深，再叠几道淡波纹与一点自下而上的青光 ——
      // 只铺一块青矩形会读成「地上刷了块绿漆」。
      var spA = z.a == null ? 1 : clamp(+z.a, 0, 1);
      var pcx = x + z.w * 0.5, pcy = y + z.h * 0.52;
      c.save();
      c.globalAlpha = spA;
      // 池沿
      c.fillStyle = 'rgba(82,84,78,.95)';
      c.beginPath(); c.ellipse(pcx, pcy, z.w * 0.50, z.h * 0.50, 0, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(56,58,54,.98)';
      c.beginPath(); c.ellipse(pcx, pcy + 2, z.w * 0.46, z.h * 0.44, 0, 0, 6.283); c.fill();
      // 水面
      var spg = c.createRadialGradient(pcx, pcy - z.h * 0.10, 2, pcx, pcy, z.w * 0.44);
      spg.addColorStop(0, 'rgba(104,186,176,.98)');
      spg.addColorStop(0.50, 'rgba(40,106,106,.98)');
      spg.addColorStop(1, 'rgba(16,48,52,.99)');
      c.fillStyle = spg;
      c.beginPath(); c.ellipse(pcx, pcy, z.w * 0.42, z.h * 0.38, 0, 0, 6.283); c.fill();
      // 波纹
      c.globalAlpha = 0.30 * spA;
      c.strokeStyle = 'rgba(178,236,226,.9)';
      c.lineWidth = 1;
      for (var spi = 0; spi < 3; spi++) {
        var spr = 0.22 + spi * 0.12;
        c.beginPath();
        c.ellipse(pcx, pcy, z.w * 0.42 * spr, z.h * 0.38 * spr, 0, 0, 6.283);
        c.stroke();
      }
      // 净灵莲：三朵小白莲浮在水心
      c.globalAlpha = 0.92 * spA;
      c.fillStyle = 'rgba(230,242,234,.96)';
      for (var spl = 0; spl < 3; spl++) {
        var llx = pcx + (spl - 1) * z.w * 0.17;
        var lly = pcy - z.h * 0.04 + (spl % 2) * z.h * 0.10;
        for (var spe = 0; spe < 5; spe++) {
          var spa2 = -Math.PI / 2 + (spe - 2) * 0.44;
          c.beginPath();
          c.ellipse(llx + Math.cos(spa2) * 5, lly + Math.sin(spa2) * 3.4,
            3.2, 1.6, spa2 + Math.PI / 2, 0, 6.283);
          c.fill();
        }
      }
      // 池底透上来的青光
      c.globalCompositeOperation = 'lighter';
      var spgl = c.createRadialGradient(pcx, pcy, 2, pcx, pcy, z.w * 0.30);
      spgl.addColorStop(0, 'rgba(168,244,232,' + (0.20 * spA) + ')');
      spgl.addColorStop(1, 'rgba(80,180,170,0)');
      c.fillStyle = spgl;
      c.beginPath(); c.arc(pcx, pcy, z.w * 0.30, 0, 6.283); c.fill();
      c.restore();
    } else if (z.kind === 'waterfall') {
      c.globalAlpha = 0.38;
      c.strokeStyle = 'rgba(202,220,226,.95)';
      for (var wx = 5; wx < z.w; wx += 7) {
        c.beginPath(); c.moveTo(x + wx, y); c.lineTo(x + wx - 2, y + z.h); c.stroke();
      }
      c.globalAlpha = 0.22;
      c.fillStyle = 'rgba(226,235,236,.5)';
      c.fillRect(x - 4, y + z.h - 10, z.w + 8, 10);
    } else if (z.kind === 'pillar') {
      c.fillStyle = 'rgba(32,28,24,.55)'; c.beginPath(); c.ellipse(x + z.w / 2, y + z.h / 2, z.w / 2, z.h / 2, 0, 0, 6.283); c.fill(); c.stroke();
    } else if (z.kind === 'post') {
      // 廊柱：柱础 + 柱身 + 柱头。用 pillar 的椭圆当柱子是不行的 —— 那是个竖着的灰眼睛，
      // 立在檐下像飘着一枚瓜子；柱子必须有础有顶，才在画面里「落地」。
      var pcx = x + z.w / 2, pw = Math.max(7, z.w * 0.62);
      c.globalAlpha = 0.9;
      // 柱础
      c.fillStyle = 'rgba(96,92,84,.95)';
      c.strokeStyle = 'rgba(32,28,24,.9)';
      c.beginPath(); c.rect(pcx - pw * 0.95, y + z.h - 6, pw * 1.9, 6); c.fill(); c.stroke();
      // 柱身：一根竖向木柱，左缘一道亮、右缘一道暗，才有圆柱的转折
      c.fillStyle = 'rgba(126,92,58,1)';
      c.fillRect(pcx - pw / 2, y + 8, pw, z.h - 14);
      c.strokeRect(pcx - pw / 2, y + 8, pw, z.h - 14);
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(214,176,124,1)';
      c.fillRect(pcx - pw / 2 + 1, y + 9, 2, z.h - 16);
      c.globalAlpha = 0.4;
      c.fillStyle = 'rgba(42,32,22,1)';
      c.fillRect(pcx + pw / 2 - 2.5, y + 9, 2, z.h - 16);
      // 柱头
      c.globalAlpha = 0.9;
      c.fillStyle = 'rgba(142,104,66,1)';
      c.fillRect(pcx - pw * 0.8, y + 2, pw * 1.6, 7);
      c.strokeRect(pcx - pw * 0.8, y + 2, pw * 1.6, 7);
    } else if (z.kind === 'stele') {
      // 断碑：石座 + 碑身 + 崩口 + 刻痕。pillar 的椭圆立在地上像一面镜子，当碑不能用
      var scx = x + z.w / 2, sbw = z.w * 0.66, sby = y + z.h * 0.10, sbh = z.h * 0.90;
      c.globalAlpha = 0.72;
      c.fillStyle = 'rgba(70,66,60,.80)';
      c.fillRect(x, y + sbh, z.w, z.h - sbh);
      c.fillStyle = 'rgba(102,98,90,.86)';
      c.strokeStyle = 'rgba(34,30,26,.9)';
      c.beginPath();
      c.moveTo(scx - sbw / 2, y + sbh);
      c.lineTo(scx - sbw / 2 + 1, sby + sbh * 0.30);
      c.lineTo(scx - sbw * 0.16, sby);
      c.lineTo(scx + sbw * 0.24, sby + sbh * 0.11);
      c.lineTo(scx + sbw / 2 - 1, sby + sbh * 0.36);
      c.lineTo(scx + sbw / 2, y + sbh);
      c.closePath(); c.fill(); c.stroke();
      c.globalAlpha = 0.52;
      c.fillStyle = 'rgba(44,40,34,.85)';
      c.fillRect(scx - 3, sby + sbh * 0.40, 6, 2);
      c.fillRect(scx - 4, sby + sbh * 0.56, 8, 2);
      c.fillRect(scx - 2, sby + sbh * 0.72, 4, 2);
    } else if (z.kind === 'pine') {
      // 松树：细直干 + 三层填充的针叶伞。用线画三层会叠成栅栏，必须填充。
      // alpha 低于 .35 时在宣纸米底上几乎只剩树干轮廓，看着像一排空心三角，别往下调。
      // one:true —— 只画一株，且针叶按整幅宽度算（默认一株只占 46px 宽，
      // 放大到 280 高以后树干还在，针叶却缩成顶上三个小三角，读成一串浮着的标志）。
      var pnum = z.one ? 1 : Math.max(1, Math.round(z.w / 46));
      for (var pi = 0; pi < pnum; pi++) {
        var pcx = x + z.w * (pi + 0.5) / pnum;
        var pph = z.h * (z.one ? 0.95 : (0.72 + (pi % 3) * 0.10));
        var pby = y + z.h;
        c.globalAlpha = 0.34;
        c.strokeStyle = 'rgba(46,44,38,.95)';
        c.lineWidth = z.one ? 2.4 : 1.2;
        // 树干只画到树冠下缘 —— 直接画到树顶会有一根线从三角中间穿出来，像旗杆
        c.beginPath(); c.moveTo(pcx, pby); c.lineTo(pcx, pby - pph * (z.one ? 0.55 : 0.42)); c.stroke();
        c.lineWidth = 1.2;
        c.globalAlpha = 0.40;
        c.fillStyle = 'rgba(46,58,44,.95)';
        // 单独一株时三层要挤紧（0.15 而不是 0.24）：针叶伞放大后，按小树的间距排，
        // 层与层之间留出 50 多像素的空白，整棵树就读成「三个浮着的三角」。
        var plStep = z.one ? 0.20 : 0.24;
        for (var pl = 0; pl < 3; pl++) {
          var ply = pby - pph + pl * pph * plStep;
          var plw = (12 + pl * 8) * (z.w / (z.one ? 58 : 130));
          c.beginPath();
          c.moveTo(pcx - plw, ply + plw * 0.40);
          c.lineTo(pcx, ply - plw * 0.72);
          c.lineTo(pcx + plw, ply + plw * 0.40);
          c.closePath(); c.fill();
        }
      }
    } else if (z.kind === 'floor') {
      // 室内石砖地：把战斗地图的野外地表压住，才有「屋里的地」这一层
      // 室内石砖地：这里要「压住」战斗地图的野外地表，必须接近实色，
      // 否则远山、树、屋舍会从砖缝里透出来，一眼就露馅。
      c.globalAlpha = 1;
      var fg = c.createLinearGradient(0, y, 0, y + z.h);
      fg.addColorStop(0, 'rgba(148,130,106,1)');
      fg.addColorStop(0.55, 'rgba(136,118,96,1)');
      fg.addColorStop(1, 'rgba(118,102,84,1)');
      c.fillStyle = fg;
      c.fillRect(x, y, z.w, z.h);
      // 砖缝错开画：横竖都拉通就成了一页方格纸，纵横各错开半格才像铺的石砖
      c.globalAlpha = 0.22;
      c.strokeStyle = 'rgba(56,44,32,.9)';
      var frow = 0;
      for (var fy = 0; fy < z.h; fy += 22, frow++) {
        c.beginPath(); c.moveTo(x, y + fy); c.lineTo(x + z.w, y + fy); c.stroke();
        for (var fx = (frow % 2) * 17; fx < z.w; fx += 34) {
          c.beginPath(); c.moveTo(x + fx, y + fy); c.lineTo(x + fx, y + fy + 22); c.stroke();
        }
      }
    } else if (z.kind === 'inkbg') {
      // 水墨天幕（bianjie 场四 / outro）：暮色或夜色 + 三层远山 + 薄云 + 月。
      // 没有它，草原就是一块平涂的绿板子 —— 「氛围」全靠天幕与雾把纵深拉开。
      var inkNight = z.mode === 'night';
      var pclock0 = (P && P.clock) || 0;
      c.globalAlpha = 1;
      var ikg = c.createLinearGradient(0, y, 0, y + z.h);
      if (inkNight) {
        ikg.addColorStop(0, 'rgba(9,12,19,1)');
        ikg.addColorStop(0.42, 'rgba(16,23,34,1)');
        ikg.addColorStop(0.74, 'rgba(30,38,48,1)');
        ikg.addColorStop(1, 'rgba(48,52,56,1)');
      } else {
        ikg.addColorStop(0, 'rgba(35,45,55,1)');
        ikg.addColorStop(0.40, 'rgba(57,66,71,1)');
        ikg.addColorStop(0.70, 'rgba(102,94,80,1)');
        ikg.addColorStop(1, 'rgba(144,120,90,1)');
      }
      c.fillStyle = ikg;
      c.fillRect(x, y, z.w, z.h);
      // 星：只在夜里点几粒，别铺成噪点
      if (inkNight) {
        c.globalAlpha = 0.42;
        c.fillStyle = 'rgba(226,236,240,.95)';
        for (var sk = 0; sk < 24; sk++) {
          var stx = x + ((sk * 137 + 31) % Math.max(1, Math.round(z.w)));
          var sty = y + ((sk * 61 + 17) % Math.max(1, Math.round(z.h * 0.50)));
          c.fillRect(stx, sty, 1.3, 1.3);
        }
      }
      // 月：一层大晕 + 一枚淡月，压在山脊后头
      var mkx = x + z.w * (z.moonX == null ? 0.72 : z.moonX);
      var mky = y + z.h * (z.moonY == null ? 0.22 : z.moonY);
      var mkr = (z.moonR == null ? 0.055 : z.moonR) * z.w;
      var mkg = c.createRadialGradient(mkx, mky, mkr * 0.2, mkx, mky, mkr * 4.6);
      mkg.addColorStop(0, inkNight ? 'rgba(206,222,226,.45)' : 'rgba(244,222,188,.34)');
      mkg.addColorStop(0.34, inkNight ? 'rgba(176,196,204,.20)' : 'rgba(238,202,156,.13)');
      mkg.addColorStop(1, 'rgba(220,200,170,0)');
      c.globalAlpha = 1;
      c.fillStyle = mkg;
      c.beginPath(); c.arc(mkx, mky, mkr * 4.6, 0, 6.283); c.fill();
      c.fillStyle = inkNight ? 'rgba(222,232,228,.84)' : 'rgba(248,232,202,.90)';
      c.beginPath(); c.arc(mkx, mky, mkr, 0, 6.283); c.fill();
      // 薄云：横着几条淡带，压住月的下缘
      c.globalAlpha = inkNight ? 0.16 : 0.22;
      c.fillStyle = inkNight ? 'rgba(116,132,142,.95)' : 'rgba(228,206,176,.95)';
      for (var ck = 0; ck < 3; ck++) {
        c.beginPath();
        c.ellipse(x + z.w * (0.20 + ck * 0.29), y + z.h * (0.28 + ck * 0.10),
          z.w * (0.20 - ck * 0.03), z.h * 0.013, 0, 0, 6.283);
        c.fill();
      }
      // 暮色：贴地平线留一道暖光，别让天一路灰到地上
      if (!inkNight) {
        var ikw = c.createLinearGradient(0, y + z.h * 0.42, 0, y + z.h * 0.74);
        ikw.addColorStop(0, 'rgba(206,150,96,0)');
        ikw.addColorStop(0.55, 'rgba(206,150,96,.20)');
        ikw.addColorStop(1, 'rgba(196,132,78,0)');
        c.globalAlpha = 1;
        c.fillStyle = ikw;
        c.fillRect(x, y + z.h * 0.42, z.w, z.h * 0.32);
      }
      // 远山三层：越远越淡、越高
      inkRange(c, x, y, z.w, z.h, 0.56, 0.17, 0.34, 'rgba(52,58,62,.95)', 1.7);
      inkRange(c, x, y, z.w, z.h, 0.64, 0.14, 0.52, 'rgba(38,44,48,.95)', 4.2);
      inkRange(c, x, y, z.w, z.h, 0.72, 0.11, 0.74, 'rgba(25,30,34,.96)', 7.9);
      // 地平线雾气：把山脚化开，接上草地
      var ikh = c.createLinearGradient(0, y + z.h * 0.62, 0, y + z.h);
      ikh.addColorStop(0, inkNight ? 'rgba(44,54,62,0)' : 'rgba(160,140,112,0)');
      ikh.addColorStop(0.55, inkNight ? 'rgba(44,54,62,.30)' : 'rgba(160,140,112,.26)');
      ikh.addColorStop(1, 'rgba(160,140,112,0)');
      c.globalAlpha = 1;
      c.fillStyle = ikh;
      c.fillRect(x, y + z.h * 0.62, z.w, z.h * 0.38);
      // 底部融进草地：不融这一道，天幕就是一块贴上去的方板（左/右/下三条硬边）
      var ikBlend = z.blend || (inkNight ? '44,50,40' : '108,114,82');
      var ikb = c.createLinearGradient(0, y + z.h - 110, 0, y + z.h);
      ikb.addColorStop(0, 'rgba(' + ikBlend + ',0)');
      ikb.addColorStop(0.62, 'rgba(' + ikBlend + ',.72)');
      ikb.addColorStop(1, 'rgba(' + ikBlend + ',.99)');
      c.globalAlpha = 1;
      c.fillStyle = ikb;
      c.fillRect(x, y + z.h - 110, z.w, 110);
    } else if (z.kind === 'bloodpool') {
      // 血水洼（ch781「地面已经被血水淹没」）：暗红水面 + 灯焰的青色倒影。
      var bpA = z.a == null ? 1 : clamp(+z.a, 0, 1);
      var bpc = (P && P.clock) || 0;
      c.globalAlpha = 0.82 * bpA;
      var bpG = c.createLinearGradient(0, y, 0, y + z.h);
      bpG.addColorStop(0, 'rgba(58,16,18,.94)');
      bpG.addColorStop(1, 'rgba(24,9,11,.97)');
      c.fillStyle = bpG;
      c.beginPath();
      c.ellipse(x + z.w * 0.5, y + z.h * 0.55, z.w * 0.46, z.h * 0.36, 0, 0, 6.283);
      c.fill();
      // 边沿：几团暗红，把「一摊规整的椭圆」打碎
      c.globalAlpha = 0.48 * bpA;
      c.fillStyle = 'rgba(96,20,20,.92)';
      for (var bpk = 0; bpk < 5; bpk++) {
        c.beginPath();
        c.ellipse(x + z.w * (0.12 + bpk * 0.19), y + z.h * (0.40 + (bpk % 2) * 0.20),
          z.w * 0.075, z.h * 0.11, 0, 0, 6.283);
        c.fill();
      }
      // 灯焰倒影：三道竖条，加色叠加，随灯焰轻晃
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (var rf = 0; rf < 3; rf++) {
        var rx2 = x + z.w * (0.30 + rf * 0.20);
        var rfl = 0.7 + Math.abs(Math.sin(bpc * 1.7 + rf)) * 0.3;
        var rg = c.createLinearGradient(0, y + z.h * 0.22, 0, y + z.h * 0.90);
        rg.addColorStop(0, 'rgba(120,226,214,0)');
        rg.addColorStop(0.48, 'rgba(120,226,214,' + (0.22 * rfl * bpA) + ')');
        rg.addColorStop(1, 'rgba(120,226,214,0)');
        c.fillStyle = rg;
        c.fillRect(rx2 - z.w * 0.018, y + z.h * 0.22, z.w * 0.036, z.h * 0.68);
      }
      c.restore();
      // 水面高光：两道横向的碎光
      c.globalAlpha = 0.26 * bpA;
      c.strokeStyle = 'rgba(212,192,172,.85)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + z.w * 0.22, y + z.h * 0.52); c.lineTo(x + z.w * 0.46, y + z.h * 0.50);
      c.moveTo(x + z.w * 0.58, y + z.h * 0.62); c.lineTo(x + z.w * 0.78, y + z.h * 0.60);
      c.stroke();
    } else if (z.kind === 'spiritburst') {
      // 九朵灯焰汇成的一团青焰 / 圣禽溃散的青光：加色光晕 + 放射光丝。
      var sbA0 = z.a == null ? 0 : clamp(+z.a, 0, 1);
      if (sbA0 > 0.01) {
        var sbc = (P && P.clock) || 0;
        var sbA = sbA0 * (0.66 + Math.abs(Math.sin(sbc * 2.1)) * 0.34);
        c.save();
        c.globalCompositeOperation = 'lighter';
        var bcx = x + z.w * 0.5, bcy = y + z.h * 0.5;
        var bgr = c.createRadialGradient(bcx, bcy, 2, bcx, bcy, Math.max(z.w, z.h) * 0.55);
        bgr.addColorStop(0, 'rgba(170,244,232,' + (0.34 * sbA) + ')');
        bgr.addColorStop(0.42, 'rgba(90,206,196,' + (0.14 * sbA) + ')');
        bgr.addColorStop(1, 'rgba(60,150,150,0)');
        c.fillStyle = bgr;
        c.beginPath(); c.arc(bcx, bcy, Math.max(z.w, z.h) * 0.55, 0, 6.283); c.fill();
        c.strokeStyle = 'rgba(186,248,238,' + (0.30 * sbA) + ')';
        c.lineWidth = 1.1;
        for (var sb = 0; sb < 12; sb++) {
          var ang = (sb / 12) * 6.283 + sbc * 0.22;
          var r1 = Math.min(z.w, z.h) * 0.16;
          var r2 = Math.max(z.w, z.h) * (0.30 + (sb % 3) * 0.07);
          c.beginPath();
          c.moveTo(bcx + Math.cos(ang) * r1, bcy + Math.sin(ang) * r1 * 0.7);
          c.lineTo(bcx + Math.cos(ang) * r2, bcy + Math.sin(ang) * r2 * 0.7);
          c.stroke();
        }
        c.restore();
      }
    } else if (z.kind === 'beastshadow') {
      // 啼魂兽化出的黑色巨猿（ch778）：弓背、前探的头、垂到地面的长臂。
      // 只给剪影与两点暗金眼；背脊加一圈冷边光，才不会读成一团黑雾。
      var bsA = z.a == null ? 0 : clamp(+z.a, 0, 1);
      if (bsA > 0.01) {
        var bx0 = x + z.w * 0.50, by0 = y + z.h;
        var bw = z.w, bh = z.h;
        c.globalAlpha = bsA;
        var bsg = c.createLinearGradient(0, by0 - bh, 0, by0);
        bsg.addColorStop(0, 'rgba(12,14,16,.96)');
        bsg.addColorStop(1, 'rgba(6,8,9,.98)');
        c.fillStyle = bsg;
        // 躯干：背脊先拱起，腰再收
        c.beginPath();
        c.moveTo(bx0 - bw * 0.22, by0);
        c.quadraticCurveTo(bx0 - bw * 0.34, by0 - bh * 0.40, bx0 - bw * 0.24, by0 - bh * 0.62);
        c.quadraticCurveTo(bx0 - bw * 0.16, by0 - bh * 0.78, bx0 - bw * 0.02, by0 - bh * 0.78);
        c.quadraticCurveTo(bx0 + bw * 0.16, by0 - bh * 0.76, bx0 + bw * 0.24, by0 - bh * 0.56);
        c.quadraticCurveTo(bx0 + bw * 0.32, by0 - bh * 0.34, bx0 + bw * 0.24, by0);
        c.closePath();
        c.fill();
        // 头：前探、压着眉脊
        c.beginPath();
        c.ellipse(bx0 - bw * 0.02, by0 - bh * 0.66, bw * 0.12, bh * 0.10, -0.12, 0, 6.283);
        c.fill();
        // 背脊毛刺
        c.strokeStyle = 'rgba(10,12,14,.95)';
        c.lineWidth = Math.max(2, bw * 0.018);
        for (var bf = 0; bf < 9; bf++) {
          var bang = -2.5 + bf * 0.20;
          var brx = bx0 + Math.cos(bang) * bw * 0.21;
          var bry = by0 - bh * 0.58 + Math.sin(bang) * bh * 0.17;
          c.beginPath();
          c.moveTo(brx, bry);
          c.lineTo(brx - bw * 0.05, bry - bh * 0.05);
          c.stroke();
        }
        // 双臂：肘部外撑，手撑到地面
        c.lineWidth = Math.max(7, bw * 0.075);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(bx0 - bw * 0.20, by0 - bh * 0.56);
        c.quadraticCurveTo(bx0 - bw * 0.35, by0 - bh * 0.30, bx0 - bw * 0.26, by0 - bh * 0.05);
        c.moveTo(bx0 + bw * 0.20, by0 - bh * 0.54);
        c.quadraticCurveTo(bx0 + bw * 0.35, by0 - bh * 0.28, bx0 + bw * 0.27, by0 - bh * 0.05);
        c.stroke();
        // 背脊冷边光
        c.strokeStyle = 'rgba(104,124,120,.30)';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(bx0 - bw * 0.21, by0 - bh * 0.20);
        c.quadraticCurveTo(bx0 - bw * 0.31, by0 - bh * 0.46, bx0 - bw * 0.20, by0 - bh * 0.64);
        c.stroke();
        // 眼
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(196,150,72,.9)';
        c.beginPath(); c.arc(bx0 - bw * 0.035, by0 - bh * 0.70, 2.0, 0, 6.283); c.fill();
        c.beginPath(); c.arc(bx0 + bw * 0.045, by0 - bh * 0.70, 2.0, 0, 6.283); c.fill();
        c.restore();
      }
    } else if (z.kind === 'giantcrab') {
      // 魔源海尽头那只「山一样的螃蟹」（V10C1901–C1910）：黄金壳、宽扁的背甲、
      // 一对举起来比船还大的钳子，六条腿踩进海里。只画侧影与壳面亮边，
      // 放在海平线上读作「远处趴着的一座山」，走近了才认出是蟹。
      var gcA = z.a == null ? 1 : clamp(+z.a, 0, 1);
      if (gcA > 0.01) {
        var gx = x + z.w * 0.62, gy = y + z.h;
        var gw = z.w, gh = z.h;
        c.save();
        c.globalAlpha = gcA;
        // 腿：壳两侧各三条，折角踩进海里
        c.strokeStyle = 'rgba(54,44,24,.98)';
        c.lineWidth = Math.max(4, gw * 0.026);
        c.lineCap = 'round';
        for (var gl = 0; gl < 3; gl++) {
          var gly = gy - gh * (0.30 - gl * 0.09);
          c.beginPath();
          c.moveTo(gx - gw * 0.28, gly);
          c.lineTo(gx - gw * (0.44 + gl * 0.03), gly - gh * 0.06);
          c.lineTo(gx - gw * (0.50 + gl * 0.04), gy - gh * 0.02);
          c.stroke();
          c.beginPath();
          c.moveTo(gx + gw * 0.24, gly);
          c.lineTo(gx + gw * (0.40 + gl * 0.03), gly - gh * 0.06);
          c.lineTo(gx + gw * (0.46 + gl * 0.04), gy - gh * 0.02);
          c.stroke();
        }
        // 背甲：宽扁的圆拱，上亮下暗
        var gcg = c.createLinearGradient(0, gy - gh * 0.70, 0, gy - gh * 0.02);
        gcg.addColorStop(0, 'rgba(156,122,58,.98)');
        gcg.addColorStop(0.55, 'rgba(112,86,40,.98)');
        gcg.addColorStop(1, 'rgba(62,48,24,.99)');
        c.fillStyle = gcg;
        c.beginPath();
        c.moveTo(gx - gw * 0.34, gy - gh * 0.05);
        c.quadraticCurveTo(gx - gw * 0.40, gy - gh * 0.56, gx - gw * 0.04, gy - gh * 0.64);
        c.quadraticCurveTo(gx + gw * 0.34, gy - gh * 0.58, gx + gw * 0.32, gy - gh * 0.05);
        c.closePath(); c.fill();
        // 壳面两道横纹 + 背脊亮边
        c.strokeStyle = 'rgba(196,158,88,.30)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(gx - gw * 0.28, gy - gh * 0.22);
        c.quadraticCurveTo(gx, gy - gh * 0.30, gx + gw * 0.27, gy - gh * 0.22);
        c.moveTo(gx - gw * 0.24, gy - gh * 0.38);
        c.quadraticCurveTo(gx, gy - gh * 0.44, gx + gw * 0.23, gy - gh * 0.38);
        c.stroke();
        c.strokeStyle = 'rgba(232,200,132,.38)';
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(gx - gw * 0.30, gy - gh * 0.40);
        c.quadraticCurveTo(gx - gw * 0.36, gy - gh * 0.55, gx - gw * 0.06, gy - gh * 0.62);
        c.stroke();
        // 眼柄：两根细柱顶出壳外
        c.strokeStyle = 'rgba(74,60,32,.98)';
        c.lineWidth = Math.max(2, gw * 0.012);
        for (var ge = 0; ge < 2; ge++) {
          var gex = gx - gw * (0.12 + ge * 0.10);
          c.beginPath();
          c.moveTo(gex, gy - gh * 0.58);
          c.lineTo(gex - gw * 0.02, gy - gh * 0.74);
          c.stroke();
          c.fillStyle = 'rgba(198,226,224,.92)';
          c.beginPath();
          c.arc(gex - gw * 0.02, gy - gh * 0.76, Math.max(2, gw * 0.013), 0, 6.283);
          c.fill();
        }
        // 双钳：左钳举起，右钳垂在壳边
        c.fillStyle = 'rgba(128,98,46,.98)';
        c.beginPath();
        c.ellipse(gx - gw * 0.43, gy - gh * 0.48, gw * 0.11, gh * 0.06, -0.55, 0, 6.283);
        c.fill();
        c.fillStyle = 'rgba(72,56,26,.98)';
        c.beginPath();
        c.moveTo(gx - gw * 0.50, gy - gh * 0.55);
        c.lineTo(gx - gw * 0.58, gy - gh * 0.44);
        c.lineTo(gx - gw * 0.46, gy - gh * 0.45);
        c.closePath(); c.fill();
        c.fillStyle = 'rgba(128,98,46,.98)';
        c.beginPath();
        c.ellipse(gx + gw * 0.37, gy - gh * 0.30, gw * 0.09, gh * 0.05, 0.45, 0, 6.283);
        c.fill();
        c.fillStyle = 'rgba(72,56,26,.98)';
        c.beginPath();
        c.moveTo(gx + gw * 0.43, gy - gh * 0.36);
        c.lineTo(gx + gw * 0.50, gy - gh * 0.27);
        c.lineTo(gx + gw * 0.38, gy - gh * 0.26);
        c.closePath(); c.fill();
        c.restore();
      }
    } else if (z.kind === 'demonhand') {
      // 黑红大手（ch781）：从雷光里探下来，五指扣向主灯。剪影 + 一道暗红边光。
      var dhA = z.a == null ? 0 : clamp(+z.a, 0, 1);
      if (dhA > 0.01) {
        var dhx = x + z.w * 0.5;
        c.save();
        c.globalAlpha = dhA;
        c.fillStyle = 'rgba(18,10,12,.97)';
        // 腕：从画面上方压下来的一团黑
        c.beginPath();
        c.moveTo(dhx - z.w * 0.22, y - z.h * 0.4);
        c.quadraticCurveTo(dhx - z.w * 0.27, y + z.h * 0.12, dhx - z.w * 0.16, y + z.h * 0.26);
        c.lineTo(dhx + z.w * 0.16, y + z.h * 0.26);
        c.quadraticCurveTo(dhx + z.w * 0.27, y + z.h * 0.10, dhx + z.w * 0.22, y - z.h * 0.4);
        c.closePath();
        c.fill();
        // 掌
        c.beginPath();
        c.ellipse(dhx, y + z.h * 0.34, z.w * 0.22, z.h * 0.12, 0, 0, 6.283);
        c.fill();
        // 五指：两节，指尖向灯心收拢，才像「扣住」而不是五根平行棍
        c.strokeStyle = 'rgba(20,10,12,.98)';
        c.fillStyle = 'rgba(20,10,12,.98)';
        c.lineCap = 'round';
        for (var df = 0; df < 4; df++) {
          var fx0 = dhx + z.w * (-0.17 + df * 0.105);
          var tipX = dhx + z.w * (-0.10 + df * 0.06);
          var tipY = y + z.h * (0.64 + (df === 1 || df === 2 ? 0.06 : 0));
          c.lineWidth = z.w * 0.034;
          c.beginPath();
          c.moveTo(fx0, y + z.h * 0.44);
          c.quadraticCurveTo(fx0 + z.w * 0.02, y + z.h * 0.54, tipX, tipY);
          c.stroke();
          c.beginPath(); c.arc(tipX, tipY, z.w * 0.018, 0, 6.283); c.fill();
        }
        // 拇指：从掌左缘斜扣下来
        c.lineWidth = z.w * 0.038;
        c.beginPath();
        c.moveTo(dhx - z.w * 0.19, y + z.h * 0.34);
        c.quadraticCurveTo(dhx - z.w * 0.30, y + z.h * 0.46, dhx - z.w * 0.22, y + z.h * 0.60);
        c.stroke();
        // 指尖一点暗红：黑手在夜里也要看得出「扣住了」
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(170,44,38,.42)';
        for (var dg = 0; dg < 4; dg++) {
          var gx2 = dhx + z.w * (-0.10 + dg * 0.06);
          var gy2 = y + z.h * (0.64 + (dg === 1 || dg === 2 ? 0.06 : 0));
          c.beginPath(); c.arc(gx2, gy2, z.w * 0.020, 0, 6.283); c.fill();
        }
        // 掌缘暗红边光
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(158,40,36,.38)';
        c.lineWidth = 1.8;
        c.beginPath();
        c.ellipse(dhx, y + z.h * 0.36, z.w * 0.235, z.h * 0.135, 0, 0.18, 3.10);
        c.stroke();
        // 暗红边光
        c.globalAlpha = dhA * 0.55;
        c.globalCompositeOperation = 'lighter';
        var rgg = c.createRadialGradient(dhx, y + z.h * 0.30, 4, dhx, y + z.h * 0.30, z.w * 0.58);
        rgg.addColorStop(0, 'rgba(150,32,32,.22)');
        rgg.addColorStop(1, 'rgba(120,20,20,0)');
        c.fillStyle = rgg;
        c.beginPath(); c.arc(dhx, y + z.h * 0.30, z.w * 0.58, 0, 6.283); c.fill();
        c.restore();
      }
    } else if (z.kind === 'cavalry') {
      // 突兀人断后（ch782~783）：地平线上的骑队剪影 + 一道扬尘。
      var cvA = z.a == null ? 0 : clamp(+z.a, 0, 1);
      if (cvA > 0.01) {
        c.globalAlpha = cvA;
        for (var ch2 = 0; ch2 < 5; ch2++) {
          var hx = x + z.w * (0.10 + ch2 * 0.19);
          var hy = y + z.h * (0.70 + (ch2 % 2) * 0.06);
          var hs = 0.72 + (ch2 % 3) * 0.14;
          c.fillStyle = 'rgba(32,28,28,.94)';
          c.strokeStyle = 'rgba(32,28,28,.94)';
          c.beginPath();
          c.ellipse(hx, hy, 13 * hs, 5 * hs, 0, 0, 6.283);
          c.fill();
          c.lineWidth = 2 * hs;
          c.beginPath();
          c.moveTo(hx - 8 * hs, hy + 3 * hs); c.lineTo(hx - 10 * hs, hy + 13 * hs);
          c.moveTo(hx - 3 * hs, hy + 4 * hs); c.lineTo(hx - 2 * hs, hy + 14 * hs);
          c.moveTo(hx + 4 * hs, hy + 4 * hs); c.lineTo(hx + 5 * hs, hy + 14 * hs);
          c.moveTo(hx + 9 * hs, hy + 3 * hs); c.lineTo(hx + 12 * hs, hy + 13 * hs);
          c.stroke();
          c.beginPath();
          c.moveTo(hx + 10 * hs, hy - 1 * hs);
          c.quadraticCurveTo(hx + 17 * hs, hy - 9 * hs, hx + 19 * hs, hy - 14 * hs);
          c.lineTo(hx + 23 * hs, hy - 12 * hs);
          c.lineTo(hx + 18 * hs, hy - 6 * hs);
          c.closePath();
          c.fill();
          c.beginPath();
          c.ellipse(hx + 2 * hs, hy - 9 * hs, 3.4 * hs, 5 * hs, 0, 0, 6.283);
          c.fill();
          c.beginPath(); c.arc(hx + 2 * hs, hy - 15 * hs, 2.6 * hs, 0, 6.283); c.fill();
          c.lineWidth = 1.4 * hs;
          c.beginPath();
          c.moveTo(hx + 4 * hs, hy - 14 * hs); c.lineTo(hx + 20 * hs, hy - 24 * hs);
          c.stroke();
        }
        c.globalAlpha = cvA * 0.34;
        c.fillStyle = 'rgba(150,132,108,.95)';
        for (var du = 0; du < 7; du++) {
          c.beginPath();
          c.ellipse(x + z.w * (0.06 + du * 0.14), y + z.h * (0.84 + (du % 2) * 0.04),
            z.w * 0.09, z.h * 0.035, 0, 0, 6.283);
          c.fill();
        }
      }
    } else if (z.kind === 'icestatue') {
      // 陆夫人肉身化的冰像（ch779「整个人化为了一座冰雕」）：一块薄透的冰棱。
      var isA = z.a == null ? 0 : clamp(+z.a, 0, 1);
      if (isA > 0.01) {
        var icx = x + z.w * 0.5, iby = y + z.h;
        c.globalAlpha = isA;
        var icg = c.createLinearGradient(0, y, 0, iby);
        icg.addColorStop(0, 'rgba(198,234,242,.74)');
        icg.addColorStop(0.55, 'rgba(150,204,220,.62)');
        icg.addColorStop(1, 'rgba(108,158,178,.52)');
        c.fillStyle = icg;
        c.beginPath();
        c.moveTo(icx - z.w * 0.18, iby);
        c.lineTo(icx - z.w * 0.22, iby - z.h * 0.42);
        c.lineTo(icx - z.w * 0.10, iby - z.h * 0.78);
        c.lineTo(icx + z.w * 0.02, iby - z.h * 0.96);
        c.lineTo(icx + z.w * 0.16, iby - z.h * 0.70);
        c.lineTo(icx + z.w * 0.22, iby - z.h * 0.34);
        c.lineTo(icx + z.w * 0.12, iby);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(226,248,252,.8)';
        c.lineWidth = 1;
        c.stroke();
        c.globalAlpha = isA * 0.5;
        c.beginPath();
        c.moveTo(icx - z.w * 0.02, iby - z.h * 0.86);
        c.lineTo(icx + z.w * 0.05, iby - z.h * 0.30);
        c.stroke();
      }
    } else if (z.kind === 'duskmask') {
      // 暮色/夜色压地：天幕与地面之间要有一层过渡，否则草地亮得像白天。
      // 只压中下部，顶部透明 —— 远山不能再被压黑一层。
      var dmA = z.a == null ? 0.4 : clamp(+z.a, 0, 1);
      var dmTop = z.top || '20,26,28';
      var dmBot = z.bot || '12,14,10';
      var dmg = c.createLinearGradient(0, y, 0, y + z.h);
      dmg.addColorStop(0, 'rgba(' + dmTop + ',0)');
      dmg.addColorStop(0.30, 'rgba(' + dmTop + ',' + (0.50 * dmA).toFixed(3) + ')');
      dmg.addColorStop(1, 'rgba(' + dmBot + ',' + (0.90 * dmA).toFixed(3) + ')');
      c.globalAlpha = 1;
      c.fillStyle = dmg;
      c.fillRect(x, y, z.w, z.h);
    } else if (z.kind === 'reeds') {
      // 前景芦苇剪影：给平铺的草地一道近景，人物与地面才分得开。
      // 只放在脚线以下（不会盖到人），穗头高低错落。
      var rdA = z.a == null ? 0.9 : clamp(+z.a, 0, 1);
      var rdN = Math.max(10, Math.round(z.w / 18));
      var rdCol = z.col || 'rgba(16,20,14,.92)';
      c.globalAlpha = rdA;
      c.strokeStyle = rdCol;
      c.lineWidth = 1.6;
      c.lineCap = 'round';
      for (var ri = 0; ri < rdN; ri++) {
        var rrx = x + z.w * (ri + 0.5) / rdN + Math.sin(ri * 2.1) * 6;
        var rrh = z.h * (0.35 + ((ri * 37) % 60) / 100);
        var rrb = y + z.h;
        c.beginPath();
        c.moveTo(rrx, rrb);
        c.quadraticCurveTo(rrx + Math.sin(ri) * 10, rrb - rrh * 0.6, rrx + Math.sin(ri * 1.7) * 18, rrb - rrh);
        c.stroke();
        if (ri % 3 === 0) {
          c.fillStyle = rdCol;
          c.beginPath();
          c.ellipse(rrx + Math.sin(ri * 1.7) * 18, rrb - rrh, 1.8, 4.5, 0.2, 0, 6.283);
          c.fill();
        }
      }
    } else if (z.kind === 'ground') {
      // 野外实色地面：谷外戏是铺在别的地图上的，地上会透出那张图的枯树 / 山丘 / 战斗圈，
      // 一层土色压下去才像「村口的地」，而不是「太南小会地图上贴了两个人」。
      c.globalAlpha = 1;
      var gg2 = c.createLinearGradient(0, y, 0, y + z.h);
      // grass：慕兰草原的草皮（黄绿到枯黄）。不另起 kind —— 只是同一块「野外地面」
      // 换一组色标，能少一份逐帧重复的斑驳 / 碎石代码。
      if (z.grass) {
        gg2.addColorStop(0, 'rgba(126,132,96,1)');
        gg2.addColorStop(0.55, 'rgba(112,120,82,1)');
        gg2.addColorStop(1, 'rgba(96,102,70,1)');
      } else {
        gg2.addColorStop(0, 'rgba(150,144,120,1)');
        gg2.addColorStop(0.55, 'rgba(138,132,108,1)');
        gg2.addColorStop(1, 'rgba(120,114,94,1)');
      }
      c.fillStyle = gg2;
      c.fillRect(x, y, z.w, z.h);
      // 土色斑驳：固定伪随机（同一 zone 每帧一致，不会闪）。密度得跟着面积走 ——
      // 固定四十来摊涂在 1800×1280 上等于没涂，整片地就成了一块纯色板。
      var gn = Math.min(260, Math.max(40, Math.round(z.w * z.h / 11000)));
      c.globalAlpha = 0.10;
      c.fillStyle = 'rgba(84,74,56,.95)';
      for (var ci = 0; ci < gn; ci++) {
        var ccx = x + ((ci * 97) % Math.max(Math.round(z.w), 1));
        var ccy = y + ((ci * 173) % Math.max(Math.round(z.h), 1));
        c.beginPath(); c.ellipse(ccx, ccy, 7 + (ci % 4) * 4, 2.6, 0, 0, 6.283); c.fill();
      }
      // 一层碎石子：更小更亮，压住那片土的空
      c.globalAlpha = 0.13;
      c.fillStyle = 'rgba(202,194,170,.95)';
      for (var gi = 0; gi < gn; gi++) {
        var gsx = x + ((gi * 211 + 53) % Math.max(Math.round(z.w), 1));
        var gsy = y + ((gi * 89 + 31) % Math.max(Math.round(z.h), 1));
        c.beginPath(); c.ellipse(gsx, gsy, 1.6 + (gi % 3), 1.3, 0, 0, 6.283); c.fill();
      }
      // blood：赌战打完的地面。几摊暗红压进土里，边沿晕开 ——
      // 不画这一层，场三说「血水顺着草根流」就只剩台词。
      if (z.blood) {
        var bn2 = Math.max(3, Math.round(z.w / 190));
        c.globalAlpha = 0.34;
        c.fillStyle = 'rgba(96,22,20,.95)';
        for (var bi2 = 0; bi2 < bn2; bi2++) {
          var blx = x + ((bi2 * 233 + 71) % Math.max(Math.round(z.w), 1));
          var bly = y + z.h * (0.58 + (bi2 % 4) * 0.09);
          c.beginPath(); c.ellipse(blx, bly, 34 + (bi2 % 3) * 14, 7 + (bi2 % 2) * 3, 0, 0, 6.283); c.fill();
        }
      }
    } else if (z.kind === 'lane') {
      // 城中小巷的地面（黑水巷 ch101）。夯土压实 + 几块半埋的石头 + 墙根潮气。
      // 不要铺满方砖：满格青砖夹在两道暖色砖墙中间会亮成一块冷板子，像泳池不像巷子。
      c.globalAlpha = 1;
      var lgd = c.createLinearGradient(0, y, 0, y + z.h);
      lgd.addColorStop(0, 'rgba(100,92,76,1)');
      lgd.addColorStop(0.5, 'rgba(114,104,86,1)');
      lgd.addColorStop(1, 'rgba(92,84,70,1)');
      c.fillStyle = lgd; c.fillRect(x, y, z.w, z.h);
      // 半埋的石头：手画的不规则边，别用矩形，一水儿方块就又成了砖
      var ln = Math.max(3, Math.round(z.w / 58));
      for (var li2 = 0; li2 < ln; li2++) {
        var lbx = x + ((li2 * 137) % Math.max(1, Math.round(z.w)));
        var lby = y + ((li2 * 71 + 19) % Math.max(1, Math.round(z.h)));
        var lbw = 24 + (li2 % 4) * 9, lbh = 10 + (li2 % 3) * 4;
        c.globalAlpha = 0.34;
        c.fillStyle = 'rgba(140,142,132,.95)';
        c.beginPath();
        c.moveTo(lbx, lby + lbh * 0.24);
        c.lineTo(lbx + lbw * 0.24, lby);
        c.lineTo(lbx + lbw * 0.76, lby + lbh * 0.14);
        c.lineTo(lbx + lbw, lby + lbh * 0.58);
        c.lineTo(lbx + lbw * 0.68, lby + lbh);
        c.lineTo(lbx + lbw * 0.16, lby + lbh * 0.82);
        c.closePath(); c.fill();
        // 石头下沿一道暗影：不画就是几片贴纸
        c.globalAlpha = 0.16;
        c.strokeStyle = 'rgba(40,34,26,.9)';
        c.beginPath();
        c.moveTo(lbx + lbw * 0.16, lby + lbh * 0.86);
        c.lineTo(lbx + lbw * 0.68, lby + lbh + 1.5);
        c.lineTo(lbx + lbw, lby + lbh * 0.62);
        c.stroke();
      }
      // 潮气：两道横向的水痕，靠中间亮一点，边缘化开
      c.globalAlpha = 0.10;
      c.fillStyle = 'rgba(58,62,56,.95)';
      for (var lw = 0; lw < 2; lw++) {
        var lwy = y + z.h * (0.36 + lw * 0.26);
        c.beginPath();
        c.ellipse(x + z.w * (0.34 + lw * 0.28), lwy, z.w * 0.20, 5.5, 0, 0, 6.283);
        c.fill();
      }
    } else if (z.kind === 'paved') {
      // 青砖广场：太南谷那片上百亩谷地中央的广场（ch128「宽阔的青砖广场」）。
      // 与室内 floor 的暖石色分开——广场是青灰方砖，一冷一暖，一眼能分出屋里屋外。
      // jade：虚天殿殿前那片白玉平台（ch431）。同一个「铺地」，只换色温与砖缝密度 ——
      // 另起一个 kind 就是把两块填色抄一遍。玉砖要更浅、缝更细、横线按透视收，
      // 等距方格会读成「棋盘」，那是广场不是殿前。
      var pJade = !!z.jade;
      c.globalAlpha = 1;
      var pg = c.createLinearGradient(0, y, 0, y + z.h);
      if (pJade) {
        pg.addColorStop(0, 'rgba(232,234,230,1)');
        pg.addColorStop(0.45, 'rgba(216,219,214,1)');
        pg.addColorStop(1, 'rgba(186,190,186,1)');
      } else {
        pg.addColorStop(0, 'rgba(112,120,114,1)');
        pg.addColorStop(0.5, 'rgba(126,134,126,1)');
        pg.addColorStop(1, 'rgba(102,110,104,1)');
      }
      c.fillStyle = pg;
      c.fillRect(x, y, z.w, z.h);
      c.globalAlpha = pJade ? 0.16 : 0.28;
      c.strokeStyle = pJade ? 'rgba(96,100,96,.9)' : 'rgba(56,62,58,.9)';
      if (pJade) {
        // 玉砖：横缝按透视递增，竖缝跟着横缝的高度收间距
        var jAcc = 14, jGap = 74;
        for (var jyy = y; jyy < y + z.h; jyy += jAcc) {
          c.beginPath(); c.moveTo(x, jyy); c.lineTo(x + z.w, jyy); c.stroke();
          for (var jxx = x + (jGap * 0.5); jxx < x + z.w; jxx += jGap) {
            c.beginPath(); c.moveTo(jxx, jyy); c.lineTo(jxx, jyy + jAcc); c.stroke();
          }
          jAcc *= 1.22; jGap *= 1.06;
        }
      } else {
        for (var py = 0; py < z.h; py += 30) {
          c.beginPath(); c.moveTo(x, y + py); c.lineTo(x + z.w, y + py); c.stroke();
        }
        for (var pxx = 0; pxx < z.w; pxx += 30) {
          c.beginPath(); c.moveTo(x + pxx, y); c.lineTo(x + pxx, y + z.h); c.stroke();
        }
      }
    } else if (z.kind === 'table') {
      // 案几：一条实木桌面 + 两条腿，侧视才像桌子（不要用 pillar 的椭圆，会像一摊水）
      c.globalAlpha = 0.94;
      c.fillStyle = 'rgba(102,76,48,1)';
      c.strokeStyle = 'rgba(30,22,14,.9)';
      c.fillRect(x, y, z.w, 9); c.strokeRect(x, y, z.w, 9);
      // 桌面一道高光 + 下沿一道暗：桌子才有厚度，不然是一条贴上去的横线
      c.globalAlpha = 0.32;
      c.fillStyle = 'rgba(186,148,98,1)';
      c.fillRect(x + 1, y + 1, z.w - 2, 1.6);
      c.globalAlpha = 0.5;
      c.fillStyle = 'rgba(30,22,14,1)';
      c.fillRect(x, y + 8, z.w, 2);
      // 桌牙：两腿之间那道横撑。省掉它，腿就像两根钉子钉在桌面底下
      c.globalAlpha = 0.72;
      c.fillStyle = 'rgba(86,62,38,1)';
      c.fillRect(x + 6, y + 10, z.w - 12, 3);
      c.globalAlpha = 0.92;
      c.beginPath();
      c.moveTo(x + 6, y + 10); c.lineTo(x + 6, y + z.h);
      c.moveTo(x + z.w - 6, y + 10); c.lineTo(x + z.w - 6, y + z.h);
      c.stroke();
      // 桌上一只药碗
      c.globalAlpha = 0.6;
      c.beginPath(); c.arc(x + z.w * 0.32, y + 1, 3.2, Math.PI, 0); c.stroke();
    } else if (z.kind === 'bed') {
      // 石床：整块石台，一头堆着薄被
      c.globalAlpha = 0.54;
      c.fillStyle = 'rgba(96,86,72,.55)';
      c.fillRect(x, y, z.w, z.h);
      c.strokeRect(x, y, z.w, z.h);
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(198,188,168,.62)';
      c.fillRect(x + 6, y + z.h * 0.50, z.w - 12, z.h * 0.44);
      c.globalAlpha = 0.26;
      c.beginPath(); c.moveTo(x + 9, y + z.h * 0.72); c.lineTo(x + z.w - 9, y + z.h * 0.64); c.stroke();
    } else if (z.kind === 'rack') {
      // 药架：三层格，摆着一排小瓶。fill 半透会变成一只空心方框，
      // 架上得有实木色、有厚隔板、瓶子要有瓶颈，才像件家具。
      c.globalAlpha = 0.92;
      c.strokeStyle = 'rgba(30,24,18,.9)';
      c.fillStyle = 'rgba(84,66,46,1)';
      c.fillRect(x, y, z.w, z.h); c.strokeRect(x, y, z.w, z.h);
      c.fillStyle = 'rgba(118,96,68,1)';
      for (var r = 1; r <= 2; r++) {
        c.fillRect(x + 2, y + z.h * r / 3 - 2, z.w - 4, 4);
      }
      c.fillStyle = 'rgba(200,192,168,.95)';
      for (var p = 0; p < 6; p++) {
        var rpx = x + 8 + p * (z.w - 18) / 5;
        var rpy = y + (p % 3) * z.h / 3 + 6;
        c.fillRect(rpx, rpy, 4, 6);
        c.fillRect(rpx + 1.4, rpy - 2, 1.4, 2);
      }
    } else if (z.kind === 'chair') {
      // 交椅：靠背 + 椅面 + 椅腿。靠背要做成「两根立柱 + 一道顶档」的框，
      // 实心一大块就成床头柜了。椅面顶边压在人身高一半偏下，人站在这个坐标上，
      // 被椅面挡掉下半身，就读成「坐着」。
      c.globalAlpha = 0.94;
      c.strokeStyle = 'rgba(30,22,14,.9)';
      c.fillStyle = 'rgba(92,68,44,1)';
      var chb = z.h * 1.7;                    // 靠背高度（在椅面之上）
      c.fillRect(x + 5, y - chb, 3, chb);
      c.fillRect(x + z.w - 8, y - chb, 3, chb);
      c.fillRect(x + 5, y - chb, z.w - 10, 3);
      // 椅面：一块略厚的板，前沿一道暗
      c.fillStyle = 'rgba(112,84,54,1)';
      c.fillRect(x, y, z.w, 5);
      c.globalAlpha = 0.45;
      c.fillStyle = 'rgba(30,22,14,1)';
      c.fillRect(x, y + 4, z.w, 1.6);
      c.globalAlpha = 0.94;
      // 四条腿（前后各两条，侧视只看得见前后各一）
      c.beginPath();
      c.moveTo(x + 3, y + 5); c.lineTo(x + 2, y + z.h);
      c.moveTo(x + z.w - 3, y + 5); c.lineTo(x + z.w - 2, y + z.h);
      c.stroke();
    } else if (z.kind === 'lamp') {
      // 满屋灯烛：一排小盏 + 暖黄火点，室内戏的主要光源
      c.globalAlpha = 0.82;
      var ln = Math.max(2, Math.round(z.w / 26));
      for (var li = 0; li < ln; li++) {
        var lx = x + (z.w / (ln + 1)) * (li + 1);
        var ly = y + z.h * (0.34 + (li % 3) * 0.16);
        c.strokeStyle = 'rgba(170,156,132,.95)';
        c.fillStyle = 'rgba(86,76,62,.72)';
        c.beginPath(); c.ellipse(lx, ly, 3.2, 1.8, 0, 0, 6.283); c.fill(); c.stroke();
        c.fillStyle = 'rgba(244,196,104,.95)';
        c.beginPath(); c.ellipse(lx, ly - 4.4, 1.5, 3, 0, 0, 6.283); c.fill();
        c.globalAlpha = 0.34;
        // 光用填不用描：一道圆环摆在平面上就是个铁圈，一团晕才像光
        var lgl = c.createRadialGradient(lx, ly - 4, 1, lx, ly - 4, 15);
        lgl.addColorStop(0, 'rgba(252,214,142,.55)');
        lgl.addColorStop(1, 'rgba(252,214,142,0)');
        c.fillStyle = lgl;
        c.beginPath(); c.arc(lx, ly - 4, 15, 0, 6.283); c.fill();
        c.globalAlpha = 0.82;
      }
    } else if (z.kind === 'mist') {
      // 白雾：太南山北那道「常年不散、伸手不见五指」的怪雾（ch126）。
      // 只画在人物之下当背景墙 —— 盖到人脸上就成了马赛克，不是雾。
      // 每条雾带左右用横向渐变收边、上下用正弦起伏；硬边矩形一眼就是贴上去的白纸。
      // tint 给的是 rgb 分量串（'96,80,62' 这样的土黄）：金鼓原那种尘土 / 魔道黑气
      // 都要用同一条雾形带，只换颜色与浓度，另起一个 kind 就是抄一遍正弦。
      var mTint = z.tint || '240,238,230';
      var mA0 = z.a != null ? +z.a : 0.52;
      for (var mi = 0; mi < 3; mi++) {
        var my0 = y + z.h * (mi * 0.24);
        var mh = z.h * 0.38;
        c.globalAlpha = mA0 - mi * (mA0 * 0.21);
        var mgx = c.createLinearGradient(x, 0, x + z.w, 0);
        mgx.addColorStop(0, 'rgba(' + mTint + ',0)');
        mgx.addColorStop(0.20, 'rgba(' + mTint + ',.96)');
        mgx.addColorStop(0.80, 'rgba(' + mTint + ',.96)');
        mgx.addColorStop(1, 'rgba(' + mTint + ',0)');
        c.fillStyle = mgx;
        c.beginPath();
        c.moveTo(x, my0 + 14);
        for (var mx = 0; mx <= z.w; mx += 7) {
          c.lineTo(x + mx, my0 + 14 + Math.sin((mx / Math.max(z.w, 1)) * 6.283 + mi * 1.7) * 7);
        }
        for (var mx2 = z.w; mx2 >= 0; mx2 -= 7) {
          c.lineTo(x + mx2, my0 + mh - 8 + Math.sin((mx2 / Math.max(z.w, 1)) * 5.1 + mi) * 6);
        }
        c.closePath();
        c.fill();
      }
    } else if (z.kind === 'stonelamp') {
      // 灵石灯：ch129「一米来高的青铜灯盏，盏里不放灯油，托一块拳头大的白石」。
      // 太南小会夜里那片广场全靠它照亮，是这场戏最认得出的一件布景。
      var sln = Math.max(1, Math.round(z.w / 62));
      for (var si = 0; si < sln; si++) {
        var scx = x + z.w * (si + 0.5) / sln;
        var shy = y + z.h;
        c.globalAlpha = 0.9;
        // 柱身
        c.strokeStyle = 'rgba(96,86,66,.95)';
        c.beginPath(); c.moveTo(scx, shy); c.lineTo(scx, shy - z.h * 0.72); c.stroke();
        // 底座与盏口
        c.beginPath(); c.moveTo(scx - 6, shy); c.lineTo(scx + 6, shy); c.stroke();
        c.beginPath(); c.moveTo(scx - 5, shy - z.h * 0.72); c.lineTo(scx + 5, shy - z.h * 0.72); c.stroke();
        // 白石
        c.fillStyle = 'rgba(246,244,232,.96)';
        c.beginPath(); c.arc(scx, shy - z.h * 0.86, 4.2, 0, 6.283); c.fill();
        // 光
        c.globalAlpha = 0.30;
        var lg = c.createRadialGradient(scx, shy - z.h * 0.86, 2, scx, shy - z.h * 0.86, 22);
        lg.addColorStop(0, 'rgba(252,246,216,.85)');
        lg.addColorStop(1, 'rgba(252,246,216,0)');
        c.fillStyle = lg;
        c.beginPath(); c.arc(scx, shy - z.h * 0.86, 22, 0, 6.283); c.fill();
        c.globalAlpha = 0.9;
      }
    } else if (z.kind === 'stall') {
      // 散修货摊：一张矮桌 + 摊布 + 桌上几件小物 + 一支挑杆（ch128「像小商贩一样摆起小货摊」）
      var stw = z.w;
      c.globalAlpha = 0.9;
      c.strokeStyle = 'rgba(104,88,66,.95)';
      // 挑杆与横杆
      c.beginPath(); c.moveTo(x + 2, y + z.h); c.lineTo(x + 2, y - 22); c.stroke();
      c.beginPath(); c.moveTo(x + 2, y - 22); c.lineTo(x + stw - 4, y - 16); c.stroke();
      // 桌面
      c.fillStyle = 'rgba(150,126,96,.9)';
      c.beginPath(); c.rect(x + 3, y + z.h - 12, stw - 8, 5); c.fill(); c.stroke();
      // 桌腿
      c.beginPath(); c.moveTo(x + 7, y + z.h - 7); c.lineTo(x + 7, y + z.h); c.stroke();
      c.beginPath(); c.moveTo(x + stw - 9, y + z.h - 7); c.lineTo(x + stw - 9, y + z.h); c.stroke();
      // 摊布（垂在前面的一道浅色）
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(214,200,172,.95)';
      c.beginPath(); c.rect(x + 4, y + z.h - 8, stw - 10, 7); c.fill();
      // 桌上小物：三只小方件，高低错开
      c.globalAlpha = 0.86;
      c.fillStyle = 'rgba(196,178,132,.95)';
      for (var sti = 0; sti < 3; sti++) {
        var stx = x + 10 + sti * (stw - 24) / 3;
        c.beginPath(); c.rect(stx, y + z.h - 19 - (sti % 2) * 3, 7, 7 + (sti % 2) * 3); c.fill(); c.stroke();
      }
    } else if (z.kind === 'river') {
      // 河面：乡鲁大运河从嘉元城城心穿过（ch100）。水面必须接近实色，
      // 否则这张图自己的野外地表会从水纹缝里透出来，一眼就露馅。
      c.globalAlpha = 1;
      var rgd = c.createLinearGradient(0, y, 0, y + z.h);
      rgd.addColorStop(0, 'rgba(128,146,148,1)');
      rgd.addColorStop(0.50, 'rgba(110,132,138,1)');
      rgd.addColorStop(1, 'rgba(92,114,122,1)');
      c.fillStyle = rgd; c.fillRect(x, y, z.w, z.h);
      c.strokeStyle = 'rgba(214,228,230,.6)';
      for (var rv = 12; rv < z.h; rv += 16) {
        c.globalAlpha = 0.10 + (rv / z.h) * 0.16;
        c.beginPath();
        for (var rx = 0; rx <= z.w; rx += 14) {
          var ryy = y + rv + Math.sin(rx / 26 + rv * 0.7) * 1.7;
          if (rx === 0) c.moveTo(x + rx, ryy); else c.lineTo(x + rx, ryy);
        }
        c.stroke();
      }
    } else if (z.kind === 'dock') {
      // 木栈码头：ch100「整个码头全部都用简易的木板搭制而成，脏乱无比」。
      // 一坑：相邻两行明暗交替 + 竖缝画实 = 砖墙，人像站在墙上。板子是同一种木料、
      // 顺着河岸一路铺过去，行与行只差一点点色，靠一道细缝分开，再加沿板长的木纹。
      c.globalAlpha = 1;
      var dgd = c.createLinearGradient(0, y, 0, y + z.h);
      dgd.addColorStop(0, 'rgba(152,130,100,1)');
      dgd.addColorStop(1, 'rgba(126,106,80,1)');
      c.fillStyle = dgd; c.fillRect(x, y, z.w, z.h);
      var prow = 22, pidx = 0;
      for (var dy2 = 0; dy2 < z.h; dy2 += prow, pidx++) {
        // 同色系微差（±5%）：只在整块里造一点不匀，不做明暗交替
        var jt = (((pidx * 37) % 7) / 7) - 0.5;
        c.globalAlpha = 0.04 + Math.abs(jt) * 0.05;
        c.fillStyle = jt > 0 ? 'rgba(228,206,170,.9)' : 'rgba(52,38,26,.9)';
        c.fillRect(x, y + dy2, z.w, prow);
        // 板缝：细、浅，只落在行脚
        c.globalAlpha = 0.15;
        c.strokeStyle = 'rgba(50,38,26,.9)';
        c.beginPath(); c.moveTo(x, y + dy2); c.lineTo(x + z.w, y + dy2); c.stroke();
        // 木纹：两道沿板长方向拉开的淡痕，凑近才看得见
        c.globalAlpha = 0.06;
        for (var gr2 = 1; gr2 <= 2; gr2++) {
          var gy2 = y + dy2 + prow * (gr2 / 3) + jt * 2;
          c.beginPath(); c.moveTo(x, gy2); c.lineTo(x + z.w, gy2); c.stroke();
        }
      }
      // 板头：隔很远才有一道接头，错开半个板宽 —— 只画一短截，不留通长的竖缝
      c.globalAlpha = 0.12;
      c.strokeStyle = 'rgba(48,36,24,.9)';
      for (var dj = 0; dj < z.w; dj += 196) {
        var drow = (Math.floor(dj / 196) % 2) * prow;
        c.beginPath(); c.moveTo(x + dj, y + drow); c.lineTo(x + dj, y + drow + prow); c.stroke();
      }
      // 靠水那一侧的栈沿与木桩：桩要扎进河里，码头才不像一块铺开的地毯
      c.globalAlpha = 0.56; c.strokeStyle = 'rgba(70,56,40,.95)';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + z.w, y); c.stroke();
      for (var dp = 14; dp < z.w; dp += 48) {
        c.beginPath(); c.moveTo(x + dp, y); c.lineTo(x + dp, y - 12); c.stroke();
      }
      // rail：船舷的栏。甲板上没有这道横木，脚下一片板地读成「站在码头上」，
      // 加一根通长横木 + 几根立柱，才知道自己是在船上、栏外就是海。
      if (z.rail) {
        c.globalAlpha = 0.88;
        c.strokeStyle = 'rgba(92,68,44,.95)';
        c.lineWidth = 4.2;
        c.beginPath(); c.moveTo(x, y - 22); c.lineTo(x + z.w, y - 22); c.stroke();
        c.lineWidth = 3;
        for (var dr = 12; dr < z.w; dr += 62) {
          c.beginPath(); c.moveTo(x + dr, y - 22); c.lineTo(x + dr, y + 3); c.stroke();
        }
        // 横木上沿的一道高光：只给暗木会读成「一根黑铁管」
        c.globalAlpha = 0.32;
        c.strokeStyle = 'rgba(240,226,196,.95)';
        c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(x, y - 23.8); c.lineTo(x + z.w, y - 23.8); c.stroke();
        // 舱口与盘绳：船头甲板不能是一整片光板 —— 人站在最上沿、下面一大块空板，
        // 实拍整场读成「四个人站在一块棕色的地板上」。给它两件船上的东西做落点。
        // 舱口：0.52 太靠右，实拍被画框切掉一半；挪到 0.30，左边留给那盘缆绳
        var dhX = x + z.w * 0.30, dhY = y + z.h * 0.17, dhW = z.w * 0.34, dhH = z.h * 0.10;
        // 围板（舱口的木框）：先一圈比开口大的浅木，舱口才不是「甲板上挖的黑洞」
        c.globalAlpha = 0.86;
        c.fillStyle = 'rgba(146,118,84,.95)';
        c.fillRect(dhX - 6, dhY - 5, dhW + 12, dhH + 12);
        // 开口要真的黑：0.34 压在浅木框上是一块中褐色木板（实拍读成「甲板上放着个箱子」）
        c.globalAlpha = 0.86;
        c.fillStyle = 'rgba(26,20,14,.95)';
        c.fillRect(dhX, dhY, dhW, dhH);
        c.globalAlpha = 0.5;
        c.fillStyle = 'rgba(6,5,4,1)';
        c.fillRect(dhX, dhY, dhW, dhH * 0.34);
        c.globalAlpha = 0.80;
        c.strokeStyle = 'rgba(96,74,48,.95)';
        c.lineWidth = 2.6;
        c.strokeRect(dhX, dhY, dhW, dhH);
        // 横梁：格栅是横的（竖条读成「一排板缝」）
        c.globalAlpha = 0.34;
        c.lineWidth = 2;
        for (var dh = 1; dh < 4; dh++) {
          c.beginPath();
          c.moveTo(dhX + 2, dhY + dhH * dh / 4); c.lineTo(dhX + dhW - 2, dhY + dhH * dh / 4);
          c.stroke();
        }
        // 甲板越靠前越暗：不压一道，整块板地是平的
        c.globalAlpha = 1;
        var dkG = c.createLinearGradient(0, y + z.h * 0.10, 0, y + z.h);
        dkG.addColorStop(0, 'rgba(14,10,6,0)');
        dkG.addColorStop(1, 'rgba(14,10,6,.34)');
        c.fillStyle = dkG;
        c.fillRect(x, y + z.h * 0.10, z.w, z.h * 0.90);
        // 一盘缆绳：同心几圈 + 一道回头的绳尾
        var drX = x + z.w * 0.20, drY = y + z.h * 0.22;
        c.globalAlpha = 0.62;
        c.strokeStyle = 'rgba(176,150,110,.95)';
        c.lineWidth = 1.8;
        for (var dc = 0; dc < 3; dc++) {
          c.beginPath();
          c.ellipse(drX, drY, 13 - dc * 3.4, 5.2 - dc * 1.4, 0, 0, 6.283);
          c.stroke();
        }
        c.beginPath();
        c.moveTo(drX + 12, drY + 1);
        c.quadraticCurveTo(drX + 24, drY + 6, drX + 30, drY - 2);
        c.stroke();
      }
    } else if (z.kind === 'shed') {
      // 竹棚：ch100「码头上搭建的唯一两座竹棚内，各站着数十名精壮的汉子」。
      // 只画一个三角形就是一面旗 —— 必须有填充、有檐口厚边、柱子顶到檐下。
      var rh2 = z.h * 0.40, top2 = y - 14, eave = y + rh2;
      c.globalAlpha = 0.9;
      c.strokeStyle = 'rgba(96,80,58,.95)';
      c.beginPath(); c.moveTo(x + 8, y + z.h); c.lineTo(x + 8, eave); c.stroke();
      c.beginPath(); c.moveTo(x + z.w - 8, y + z.h); c.lineTo(x + z.w - 8, eave); c.stroke();
      c.fillStyle = 'rgba(178,154,114,.95)';
      c.beginPath();
      c.moveTo(x - 12, eave); c.lineTo(x + z.w / 2, top2);
      c.lineTo(x + z.w + 12, eave); c.closePath();
      c.fill(); c.stroke();
      c.globalAlpha = 0.74;
      c.fillStyle = 'rgba(146,124,90,.95)';
      c.beginPath(); c.rect(x - 12, eave, z.w + 24, 5); c.fill(); c.stroke();
      // 席纹：顺着斜面横压四道
      c.globalAlpha = 0.22;
      for (var sh2 = 1; sh2 <= 4; sh2++) {
        var shp = sh2 / 5;
        c.beginPath();
        c.moveTo(x - 12 + (z.w / 2 + 12) * shp, eave + (top2 - eave) * shp);
        c.lineTo(x + z.w + 12 - (z.w / 2 + 12) * shp, eave + (top2 - eave) * shp);
        c.stroke();
      }
      // 棚下挂的一块破幔
      c.globalAlpha = 0.20;
      c.fillStyle = 'rgba(208,194,166,.9)';
      c.beginPath();
      c.moveTo(x + 12, eave + 7); c.lineTo(x + z.w * 0.54, eave + 7);
      c.lineTo(x + z.w * 0.48, eave + 27); c.lineTo(x + 14, eave + 23);
      c.closePath(); c.fill();
    } else if (z.kind === 'barricade') {
      // 拒马：三组交叉木桩撑一道横杆。只留暗木轮廓与一点受光，夜里不抢人。
      var bqy = y + z.h;
      c.save();
      c.globalAlpha = 0.92;
      c.strokeStyle = 'rgba(58,44,30,.95)';
      c.lineWidth = 3.2;
      c.beginPath(); c.moveTo(x + 2, bqy - z.h * 0.55); c.lineTo(x + z.w - 2, bqy - z.h * 0.66); c.stroke();
      for (var bqi = 0; bqi < 3; bqi++) {
        var bpx = x + z.w * (0.18 + bqi * 0.32);
        c.lineWidth = 3.2;
        c.beginPath(); c.moveTo(bpx - 7, bqy); c.lineTo(bpx + 7, bqy - z.h); c.stroke();
        c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(bpx + 7, bqy); c.lineTo(bpx - 7, bqy - z.h); c.stroke();
        // 受光的一小段木棱：把拒马从夜色里挑出来
        c.globalAlpha = 0.40;
        c.strokeStyle = 'rgba(198,178,142,.9)';
        c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(bpx - 7, bqy); c.lineTo(bpx - 3, bqy - z.h * 0.72); c.stroke();
        c.globalAlpha = 0.92;
        c.strokeStyle = 'rgba(58,44,30,.95)';
      }
      c.restore();
    } else if (z.kind === 'crate') {
      // 烂筐破袋：ch100「东一处西一角的堆得到处是烂筐、破袋子」。
      // 只描一个椭圆边框就是水洼：必须有实底、有敞口的暗、有一道亮起来的筐沿。
      var crn = Math.max(1, Math.round(z.w / 34));
      for (var ci3 = 0; ci3 < crn; ci3++) {
        // 四只里少一只、大小高低再错开：等距等大摆一排，看着像四只碗摆在柜台上
        if (ci3 % 4 === 3) continue;
        var ccx2 = x + z.w * (ci3 + 0.5) / crn;
        var crw = (z.w / (crn * 2.3)) * (0.90 + ((ci3 * 3) % 4) * 0.07);
        var crh = z.h * (0.66 + (ci3 % 3) * 0.16);
        var ccy = y + z.h - crh * 0.5 + (((ci3 * 7) % 5) - 2) * 2.4;
        c.strokeStyle = 'rgba(58,44,30,.9)';
        // 筐身：实底
        c.globalAlpha = 0.86;
        c.fillStyle = 'rgba(152,128,94,1)';
        c.beginPath(); c.ellipse(ccx2, ccy, crw, crh * 0.5, 0, 0, 6.283);
        c.fill(); c.stroke();
        // 敞口的暗：上半个椭圆灌暗色，才有「口是开着的」
        c.globalAlpha = 0.30;
        c.fillStyle = 'rgba(40,30,20,1)';
        c.beginPath(); c.ellipse(ccx2, ccy - crh * 0.14, crw * 0.66, crh * 0.26, 0, 0, 6.283);
        c.fill();
        // 筐沿：一道亮起来的边，把它从地面抬起来
        c.globalAlpha = 0.50;
        c.strokeStyle = 'rgba(206,182,140,.95)';
        c.beginPath(); c.ellipse(ccx2, ccy, crw, crh * 0.5, 0, 3.34, 6.08); c.stroke();
        // 编纹：短竖道，比通长的横线更像编出来的
        c.globalAlpha = 0.16;
        c.strokeStyle = 'rgba(48,36,24,.9)';
        for (var bd = -2; bd <= 2; bd++) {
          var bx2 = ccx2 + bd * crw * 0.36;
          c.beginPath();
          c.moveTo(bx2, ccy - crh * 0.10);
          c.lineTo(bx2, ccy + crh * 0.44);
          c.stroke();
        }
      }
    } else if (z.kind === 'screen') {
      // 绢面折屏：三扇，绢上两笔墨竹。室内戏靠它挡住背后那片空。
      var scr = 3, scw = z.w / scr;
      for (var si3 = 0; si3 < scr; si3++) {
        var scx2 = x + si3 * scw;
        c.globalAlpha = 0.68;
        c.fillStyle = 'rgba(198,186,158,.5)';
        c.strokeStyle = 'rgba(48,38,28,.9)';
        c.beginPath(); c.rect(scx2 + 2, y, scw - 4, z.h); c.fill(); c.stroke();
        c.globalAlpha = 0.24;
        c.beginPath(); c.moveTo(scx2 + scw * 0.44, y + z.h * 0.84); c.lineTo(scx2 + scw * 0.56, y + z.h * 0.18); c.stroke();
        c.beginPath(); c.moveTo(scx2 + scw * 0.54, y + z.h * 0.46); c.lineTo(scx2 + scw * 0.80, y + z.h * 0.38); c.stroke();
        c.beginPath(); c.moveTo(scx2 + scw * 0.52, y + z.h * 0.62); c.lineTo(scx2 + scw * 0.26, y + z.h * 0.56); c.stroke();
      }
    } else if (z.kind === 'candle') {
      // 白蜡烛：ch116「多出一对点了一小半的白色蜡烛」，蜡芯里就是迷药千人醉。
      // 白日点蜡本身就是破绽，所以它在画面里得显眼：白蜡身 + 一点黄火 + 一圈光。
      var cdn2 = Math.max(1, Math.round(z.w / 34));
      for (var cdi2 = 0; cdi2 < cdn2; cdi2++) {
        var cdx2 = x + z.w * (cdi2 + 0.5) / cdn2;
        var cdb = y + z.h;
        c.globalAlpha = 0.9;
        c.fillStyle = 'rgba(238,232,216,.96)';
        c.strokeStyle = 'rgba(74,64,50,.9)';
        c.beginPath(); c.rect(cdx2 - 3.2, cdb - z.h * 0.74, 6.4, z.h * 0.74); c.fill(); c.stroke();
        c.fillStyle = 'rgba(122,104,72,.9)';
        c.beginPath(); c.ellipse(cdx2, cdb, 7.5, 2.6, 0, 0, 6.283); c.fill(); c.stroke();
        c.fillStyle = 'rgba(246,208,122,.95)';
        c.beginPath(); c.ellipse(cdx2, cdb - z.h * 0.80, 1.8, 4, 0, 0, 6.283); c.fill();
        // 光晕走径向渐变：一版是纯色圆片，两支蜡烛并排就成了两个白气球挂在墙上
        var cgl2 = c.createRadialGradient(cdx2, cdb - z.h * 0.78, 1, cdx2, cdb - z.h * 0.78, 21);
        cgl2.addColorStop(0, 'rgba(250,226,158,.40)');
        cgl2.addColorStop(0.5, 'rgba(248,218,146,.15)');
        cgl2.addColorStop(1, 'rgba(246,214,140,0)');
        c.globalAlpha = 0.72;
        c.fillStyle = cgl2;
        c.beginPath(); c.arc(cdx2, cdb - z.h * 0.78, 21, 0, 6.283); c.fill();
      }
    } else if (z.kind === 'stoneblock') {
      // 练功石：一块半人高的方石。z 的框是「石头占的地面范围」——
      // 上三成是顶面（被掌印磨得发亮），下七成是朝人的前壁，脚下一圈暗影。
      // 只描一个方框就成了一块贴纸，必须顶面亮 / 前壁暗 / 落脚有影三层。
      var kx = x + z.w * 0.06, kw = z.w * 0.88;
      var kty = y + z.h * 0.06, kfy = y + z.h * 0.34, kby = y + z.h;
      c.globalAlpha = 0.22;
      c.fillStyle = 'rgba(24,20,16,1)';
      c.beginPath();
      c.ellipse(x + z.w * 0.5, kby - 1, kw * 0.58, 4.2, 0, 0, 6.283); c.fill();
      // 前壁
      c.globalAlpha = 0.9;
      var kgd = c.createLinearGradient(0, kfy, 0, kby);
      kgd.addColorStop(0, 'rgba(96,90,80,1)');
      kgd.addColorStop(1, 'rgba(72,68,60,1)');
      c.fillStyle = kgd;
      c.beginPath();
      c.moveTo(kx, kfy); c.lineTo(kx + kw, kfy - 2);
      c.lineTo(kx + kw - 2, kby); c.lineTo(kx + 2, kby);
      c.closePath(); c.fill();
      c.globalAlpha = 0.34; c.strokeStyle = 'rgba(28,24,20,.9)';
      c.beginPath(); c.moveTo(kx + 1, kfy + 2); c.lineTo(kx + kw - 1, kfy); c.stroke();
      // 顶面：磨亮的一片，比前壁亮两档
      c.globalAlpha = 0.94;
      c.fillStyle = 'rgba(164,156,138,1)';
      c.beginPath();
      c.moveTo(kx, kfy + 1);
      c.lineTo(kx + kw * 0.10, kty);
      c.lineTo(kx + kw * 0.94, kty + 1);
      c.lineTo(kx + kw, kfy - 2);
      c.closePath(); c.fill();
      c.globalAlpha = 0.5; c.strokeStyle = 'rgba(214,206,186,.95)';
      c.beginPath(); c.moveTo(kx + kw * 0.10, kty + 0.6); c.lineTo(kx + kw * 0.94, kty + 1.6); c.stroke();
      // 掌印：石面被掌根磨出的几处浅坑
      c.globalAlpha = 0.20; c.fillStyle = 'rgba(80,74,64,1)';
      for (var kp = 0; kp < 3; kp++) {
        c.beginPath();
        c.ellipse(kx + kw * (0.28 + kp * 0.22), kty + z.h * 0.10 + (kp % 2) * 2.2,
                  3.4 - kp * 0.5, 1.6, 0, 0, 6.283);
        c.fill();
      }
    } else if (z.kind === 'rockfloor') {
      // 坞石地（ch214）：地火之地通铺的黑石，「滑腻冰凉」，不怕地火熔炼。
      // 这段戏的地面必须接近实色压住战斗地图 —— 地火之屋的战场底图是岩石地表，
      // 一透上来就成了「站在野外炼丹」。
      c.globalAlpha = 1;
      var rg2 = c.createLinearGradient(0, y, 0, y + z.h);
      rg2.addColorStop(0, 'rgba(52,48,46,1)');
      rg2.addColorStop(0.5, 'rgba(44,41,39,1)');
      rg2.addColorStop(1, 'rgba(33,31,30,1)');
      c.fillStyle = rg2; c.fillRect(x, y, z.w, z.h);
      // 错缝石砖：横缝贯通、竖缝各错半格。坞石的缝比青砖细，压得也更深
      c.globalAlpha = 0.55;
      c.strokeStyle = 'rgba(18,16,15,.9)';
      var rr = 0;
      for (var ry2 = 0; ry2 < z.h; ry2 += 30, rr++) {
        c.beginPath(); c.moveTo(x, y + ry2); c.lineTo(x + z.w, y + ry2); c.stroke();
        for (var rx = (rr % 2) * 23; rx < z.w; rx += 46) {
          c.beginPath(); c.moveTo(x + rx, y + ry2); c.lineTo(x + rx, y + ry2 + 30); c.stroke();
        }
      }
      // 石面反光：滑腻的「凉光」只给砖的右下角一点点，多了整片地就成了湿的
      c.globalAlpha = 0.12;
      c.strokeStyle = 'rgba(196,198,196,.9)';
      for (var ry3 = 0, r3 = 0; ry3 < z.h; ry3 += 30, r3++) {
        for (var rx3 = (r3 % 2) * 23; rx3 < z.w; rx3 += 46) {
          c.beginPath();
          c.moveTo(x + rx3 + 6, y + ry3 + 26);
          c.lineTo(x + rx3 + 38, y + ry3 + 26);
          c.stroke();
        }
      }
      // 砖缝里透出来的地火：按面积给（固定 7 处涂在 900×900 上等于没有），
      // 下半屏那片空地全靠这点暗红撑起来 —— 没有它，石屋读成一块空砖纸。
      var rn = Math.min(34, Math.max(6, Math.round(z.w * z.h / 40000)));
      c.globalAlpha = 0.18;
      for (var ri = 0; ri < rn; ri++) {
        var rix = x + ((ri * 191 + 63) % Math.max(1, Math.round(z.w)));
        var riy = y + ((ri * 137 + 41) % Math.max(1, Math.round(z.h)));
        var rgl = c.createRadialGradient(rix, riy, 1, rix, riy, 30 + (ri % 3) * 10);
        rgl.addColorStop(0, 'rgba(218,78,44,.95)');
        rgl.addColorStop(1, 'rgba(218,78,44,0)');
        c.fillStyle = rgl;
        c.beginPath(); c.arc(rix, riy, 34 + (ri % 3) * 10, 0, 6.283); c.fill();
      }
    } else if (z.kind === 'firemouth') {
      // 地火口（ch214）：半尺来高的坞石圆敦，外壁嵌八个火红迷你龙首，
      // 龙口微抬对准圆敦中心，做喷吐姿势。
      // 只画台面 + 火苗会读成一圈蜡烛 —— 必须有「台身侧壁 + 八个凸起的龙首 +
      // 中心那圈烧穿的熔口」这三层，才看得出是个地火口。
      var fmx = x + z.w * 0.5, fmyb = y + z.h;           // 圆心 / 台底
      var frx = z.w * 0.46, fry = z.h * 0.20;            // 台面椭圆半径
      var fmcy = fmyb - z.h * 0.30;                      // 台面椭圆中心
      var clock = P.clock || 0;
      // 落脚暗影
      c.globalAlpha = 0.3;
      c.fillStyle = 'rgba(10,8,7,1)';
      c.beginPath(); c.ellipse(fmx, fmyb - 2, frx * 1.04, fry * 0.7, 0, 0, 6.283); c.fill();
      // 台身侧壁（台面到下沿之间那圈）
      c.globalAlpha = 0.96;
      var fwg = c.createLinearGradient(0, fmcy, 0, fmyb);
      fwg.addColorStop(0, 'rgba(88,80,74,1)');
      fwg.addColorStop(1, 'rgba(48,44,41,1)');
      c.fillStyle = fwg;
      c.beginPath();
      c.moveTo(fmx - frx, fmcy);
      c.lineTo(fmx - frx, fmyb - fry * 0.5);
      c.ellipse(fmx, fmyb - fry * 0.5, frx, fry * 0.5, 0, Math.PI, 0, true);
      c.lineTo(fmx + frx, fmcy);
      c.closePath(); c.fill();
      // 台面
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(104,96,88,1)';
      c.beginPath(); c.ellipse(fmx, fmcy, frx, fry, 0, 0, 6.283); c.fill();
      c.globalAlpha = 0.34; c.strokeStyle = 'rgba(186,180,164,.9)';
      c.beginPath(); c.ellipse(fmx, fmcy, frx * 0.99, fry * 0.97, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      // 中心熔口：烧穿的一圈，内红外黑
      var mrx = frx * 0.34, mry = fry * 0.52;
      c.globalAlpha = 1;
      var mgl = c.createRadialGradient(fmx, fmcy, 1, fmx, fmcy, mrx);
      mgl.addColorStop(0, 'rgba(255,232,186,1)');
      mgl.addColorStop(0.32, 'rgba(246,150,58,1)');
      mgl.addColorStop(0.72, 'rgba(190,62,30,1)');
      mgl.addColorStop(1, 'rgba(70,26,18,1)');
      c.fillStyle = mgl;
      c.beginPath(); c.ellipse(fmx, fmcy, mrx, mry, 0, 0, 6.283); c.fill();
      // 八个龙首：沿台面前缘均分，口部朝中心抬起来
      for (var di = 0; di < 8; di++) {
        var dao = Math.PI * 0.10 + (Math.PI * 0.80) * di / 7;   // 只排在朝向观众的这半圈
        var dlx = fmx + Math.cos(dao) * frx * 0.94;
        var dly = fmcy + Math.sin(dao) * fry * 0.94;
        c.globalAlpha = 0.98;
        c.fillStyle = 'rgba(122,54,40,1)';
        c.beginPath(); c.ellipse(dlx, dly, 5.4, 3.4, 0, 0, 6.283); c.fill();
        c.globalAlpha = 0.85;
        c.fillStyle = 'rgba(196,86,52,1)';
        c.beginPath(); c.ellipse(dlx, dly - 1.6, 3.1, 1.7, 0, 0, 6.283); c.fill();
        // 火苗：一道细紫火，随时间抖动；越靠中心越高
        // 火苗长度要跟着 z.h 走：写死 10~18px 时，台子一缩小就只剩几根白线贴着台面。
        var fh = z.h * (0.40 + (di % 3) * 0.10) * (1 + Math.sin(clock * 2.4 + di * 1.1) * 0.22);
        c.globalAlpha = 0.80;
        var fgr = c.createLinearGradient(0, dly - 2, 0, dly - 2 - fh);
        fgr.addColorStop(0, 'rgba(232,180,255,.95)');
        fgr.addColorStop(0.45, 'rgba(178,108,236,.78)');
        fgr.addColorStop(1, 'rgba(128,70,200,0)');
        c.strokeStyle = fgr; c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(dlx, dly - 2);
        c.quadraticCurveTo(dlx + Math.sin(clock * 3.1 + di) * 3.4, dly - 2 - fh * 0.55,
                           fmx + (dlx - fmx) * 0.34, fmcy - fh * 0.85);
        c.stroke();
        c.lineWidth = 1.2;
      }
      // 熔口上方的热晕：紫红一团，压住八道火苗的收口
      c.globalAlpha = 0.20 + Math.sin(clock * 1.6) * 0.04;
      var hg = c.createRadialGradient(fmx, fmcy - z.h * 0.22, 2, fmx, fmcy - z.h * 0.22, z.w * 0.46);
      hg.addColorStop(0, 'rgba(244,170,120,.9)');
      hg.addColorStop(0.5, 'rgba(206,96,168,.34)');
      hg.addColorStop(1, 'rgba(150,60,180,0)');
      c.fillStyle = hg;
      c.beginPath(); c.arc(fmx, fmcy - z.h * 0.22, z.w * 0.46, 0, 6.283); c.fill();
    } else if (z.kind === 'rampart') {
      // 燕翎堡城墙（ch247「高达三四十丈的巨大城墙，还有墙内望去数不清的高大古式建筑」）。
      // 光一块灰墙铺在宣纸上读成天幕 —— 必须有墙头垛口，才认得出这是城墙不是背景板；
      // 城门洞开在正中，门楣横一道红绸：夺宝大会的喜气挂在门上，「喜庆底下是圈套」的底色也在门上。
      var rpW = z.w, rpH = z.h;
      c.globalAlpha = 1;
      var rpG = c.createLinearGradient(0, y, 0, y + rpH);
      rpG.addColorStop(0, 'rgba(128,122,108,1)');
      rpG.addColorStop(0.42, 'rgba(110,104,92,1)');
      rpG.addColorStop(1, 'rgba(74,70,62,1)');
      c.fillStyle = rpG; c.fillRect(x, y, rpW, rpH);
      // 石砌：横缝贯通、竖缝错半格。压得很浅 —— 城墙在远处，砖缝一黑就读成一排栅栏。
      c.globalAlpha = 0.20;
      c.strokeStyle = 'rgba(32,28,24,.9)';
      var rpRow = 0;
      for (var rpY = 0; rpY < rpH; rpY += 22, rpRow++) {
        c.beginPath(); c.moveTo(x, y + rpY); c.lineTo(x + rpW, y + rpY); c.stroke();
        for (var rpX = (rpRow % 2) * 26; rpX < rpW; rpX += 52) {
          c.beginPath(); c.moveTo(x + rpX, y + rpY); c.lineTo(x + rpX, y + rpY + 22); c.stroke();
        }
      }
      // 墙头垛口：一排凸起的垛子，垛间凹口露出后头的天
      var rpMW = 30, rpMG = 20;
      var rpN = Math.max(1, Math.floor((rpW + rpMG) / (rpMW + rpMG)));
      for (var rpI = 0; rpI < rpN; rpI++) {
        var rpX2 = x + rpI * (rpMW + rpMG);
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(136,130,114,1)';
        c.fillRect(rpX2, y - 24, rpMW, 28);
        c.globalAlpha = 0.30;
        c.fillStyle = 'rgba(228,222,202,.9)';
        c.fillRect(rpX2, y - 24, rpMW, 3);
      }
      // 墙脚厚暗影：墙从地面上「立」起来靠的就是这一道
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(16,13,10,1)';
      c.fillRect(x, y + rpH - 8, rpW, 8);
      if (z.gate) {
        var rpCX = x + rpW * 0.5;
        var rpGW = z.gw || Math.min(rpW * 0.18, 150);
        var rpGH = rpH * 0.56;
        var rpGB = y + rpH;
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(26,22,20,1)';
        c.beginPath();
        c.moveTo(rpCX - rpGW / 2, rpGB);
        c.lineTo(rpCX - rpGW / 2, rpGB - rpGH + rpGW * 0.30);
        c.quadraticCurveTo(rpCX, rpGB - rpGH - rpGW * 0.04, rpCX + rpGW / 2, rpGB - rpGH + rpGW * 0.30);
        c.lineTo(rpCX + rpGW / 2, rpGB);
        c.closePath(); c.fill();
        // 门洞里透出一点堡内的暖光 —— 堡里住着十几万口人，不是一座空城
        c.globalAlpha = 0.22;
        // 暖光要一直透到拱顶 —— 只铺到门洞矩形上沿时，拱顶那一顶会留成纯黑，
        // 门洞读成「扣了个黑锅盖」（实拍第一版）。
        var rpGS = c.createLinearGradient(0, rpGB, 0, rpGB - rpGH - rpGW * 0.12);
        rpGS.addColorStop(0, 'rgba(240,206,150,1)');
        rpGS.addColorStop(1, 'rgba(200,150,90,0)');
        c.fillStyle = rpGS;
        c.fillRect(rpCX - rpGW / 2 + 3, rpGB - rpGH - rpGW * 0.12, rpGW - 6, rpGH + rpGW * 0.12);
        // 门框两道浅石边
        c.globalAlpha = 0.46;
        c.strokeStyle = 'rgba(196,188,166,.9)'; c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(rpCX - rpGW / 2, rpGB);
        c.lineTo(rpCX - rpGW / 2, rpGB - rpGH + rpGW * 0.30);
        c.stroke();
        c.beginPath();
        c.moveTo(rpCX + rpGW / 2, rpGB);
        c.lineTo(rpCX + rpGW / 2, rpGB - rpGH + rpGW * 0.30);
        c.stroke();
        c.lineWidth = 1.2;
        // 挂红：门楣横一道，两端各垂一段
        var rpRY = rpGB - rpGH + rpGW * 0.30;
        c.globalAlpha = 0.9;
        c.fillStyle = 'rgba(186,52,42,.92)';
        c.fillRect(rpCX - rpGW / 2 - 26, rpRY, rpGW + 52, 12);
        c.fillRect(rpCX - rpGW / 2 - 26, rpRY, 10, 46);
        c.fillRect(rpCX + rpGW / 2 + 16, rpRY, 10, 46);
        c.globalAlpha = 0.30;
        c.fillStyle = 'rgba(255,214,180,.9)';
        c.fillRect(rpCX - rpGW / 2 - 26, rpRY, rpGW + 52, 2.5);
      }
    } else if (z.kind === 'banner') {
      // 招旗（mapCodex landmarks「夺宝大会抽签招旗」）：一根长杆 + 一面竖旗。
      // 旗面上不写字 —— 十来像素的字在 480 宽的舞台上糊成一团，只留两道褶和下缘流苏。
      // 金鼓原另加两档：dark 是六宗那种近乎黑的旗，broken 是折断的旗杆 ——
      // 只把整根杆照画、旗降一半，读出来是「降旗」；杆从中段斜折的那一笔，
      // 才读得出「这一阵已经败了」（outro「只剩尸身与断旗」）。
      var bnX = x + z.w * 0.5, bnB = y + z.h;
      var bnBroken = !!z.broken;
      var bnPoleH = bnBroken ? z.h * 0.58 : z.h;
      c.globalAlpha = 0.9;
      c.strokeStyle = 'rgba(58,46,34,.95)'; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(bnX, bnB); c.lineTo(bnX, bnB - bnPoleH); c.stroke();
      if (bnBroken) {
        // 折断的那半截：斜着插回地里，杆要粗、要长 —— 画细画短了，
        // 读出来只是「一根歪掉的杆」，看不出是折的。
        c.globalAlpha = 0.88;
        c.lineWidth = 3.6;
        c.beginPath();
        c.moveTo(bnX, bnB - bnPoleH);
        c.lineTo(bnX + z.w * 0.62, bnB - z.h * 0.06);
        c.stroke();
      }
      c.lineWidth = 1.2;
      var bnW = z.w * 0.66, bnH = bnBroken ? z.h * 0.34 : z.h * 0.52;
      var bnTop = bnB - bnPoleH + 6;
      c.globalAlpha = 0.88;
      c.fillStyle = z.dark ? 'rgba(40,34,42,.95)'
                  : (z.red ? 'rgba(158,38,32,.95)' : 'rgba(170,138,56,.95)');
      c.beginPath();
      c.moveTo(bnX + 2, bnTop);
      c.lineTo(bnX + 2 + bnW, bnTop + 8);
      if (bnBroken) {
        // 垂下来的旗面：底边斜着、右下角还缺一块 —— 一块平底的小旗读成「矮旗」，
        // 缺角加斜底才读成「撕下来的半幅」。
        c.lineTo(bnX + 2 + bnW, bnTop + 8 + bnH * 0.52);
        c.lineTo(bnX + 2 + bnW * 0.50, bnTop + 8 + bnH);
        c.lineTo(bnX + 2, bnTop + bnH);
      } else {
        c.lineTo(bnX + 2 + bnW, bnTop + 8 + bnH);
        c.lineTo(bnX + 2, bnTop + bnH);
      }
      c.closePath(); c.fill();
      c.globalAlpha = 0.28;
      c.strokeStyle = 'rgba(24,14,10,.9)';
      c.beginPath(); c.moveTo(bnX + 2 + bnW * 0.34, bnTop + 3); c.lineTo(bnX + 2 + bnW * 0.34, bnTop + 3 + bnH); c.stroke();
      c.beginPath(); c.moveTo(bnX + 2 + bnW * 0.68, bnTop + 5); c.lineTo(bnX + 2 + bnW * 0.68, bnTop + 5 + bnH); c.stroke();
      c.globalAlpha = 0.5;
      for (var bnI = 0; bnI < 5; bnI++) {
        var bnFx = bnX + 6 + bnI * (bnW - 8) / 4;
        c.beginPath(); c.moveTo(bnFx, bnTop + bnH); c.lineTo(bnFx, bnTop + bnH + 7); c.stroke();
      }
    } else if (z.kind === 'wardome') {
      // 竞武场的光罩（ch247「在他们的四周则有一个巨型的白色光罩，若有如无的闪烁着」）。
      // 「若有如无」是这句的要点：填太实就成了一盏白灯罩，把罩里斗法的两个人糊没了。
      // 只给极淡的一层 + 一圈亮边 + 内里几道扫描弧 —— 罩要「看得见、但不挡人」。
      var wdX = x + z.w * 0.5, wdY = y + z.h * 0.60;
      var wdRx = z.w * 0.5, wdRy = z.h * 0.46;
      var wdClk = P.clock || 0;
      var wdP = 0.86 + Math.sin(wdClk * 1.7) * 0.14;
      // five：颠倒五行阵的五色光幕（ch363「一片五色的光幕竟然当下了乌光」）。
      // 只给白罩描五道彩边最省事，可那样读出来是「白灯罩挂了彩带」——
      // 所以罩面整层换色（青碧底），罩边按五行轮着上色，才看得出是「阵」不是「罩」。
      var wdFive = !!z.five;
      // 洞里天光极弱，罩子第一版按「明处」的浓度给（填充 .14 / 彩边 .30），
      // 实拍几乎看不见，只剩一圈淡到发虚的细线 —— 洞窟场要给足，才立得住「挡了几十人齐攻」。
      c.globalAlpha = (wdFive ? 0.24 : 0.14) * wdP;
      var wdG = c.createRadialGradient(wdX, wdY - wdRy * 0.3, 4, wdX, wdY, wdRx);
      if (wdFive) {
        wdG.addColorStop(0, 'rgba(196,232,224,1)');
        wdG.addColorStop(0.55, 'rgba(168,208,206,.55)');
        wdG.addColorStop(1, 'rgba(146,182,190,.15)');
      } else {
        wdG.addColorStop(0, 'rgba(238,244,248,1)');
        wdG.addColorStop(0.7, 'rgba(214,228,238,.55)');
        wdG.addColorStop(1, 'rgba(196,216,232,.15)');
      }
      c.fillStyle = wdG;
      c.beginPath(); c.ellipse(wdX, wdY, wdRx, wdRy, 0, 0, 6.283); c.fill();
      // 亮边：上缘实、下缘虚（落到地面那一截若也画实，罩子会像贴在土上的一片玻璃）
      c.globalAlpha = 0.72 * wdP;
      c.strokeStyle = wdFive ? 'rgba(206,236,230,.9)' : 'rgba(240,248,252,.9)';
      c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(wdX, wdY, wdRx, wdRy, 0, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
      c.globalAlpha = 0.30;
      c.beginPath(); c.ellipse(wdX, wdY, wdRx, wdRy, 0, -0.10, Math.PI * 1.02); c.stroke();
      c.lineWidth = 1.2;
      // 五色的那一层：沿罩面上缘分五段，青赤黄白黑轮流。
      // 画满一圈会变成彩虹气球 —— 只走上半圈。
      // 但「淡」不等于「没画」：只描一道彩边在洞里认不出来。
      // 也不能从罩心往外铺扇形 —— 五个扇形在中心叠成一团脏色（实拍成了「罩顶一团灰」）。
      // 所以只画靠近罩缘的一道环形带，五段各自独立，才看得出是五行轮转。
      if (wdFive) {
        var wdC5 = ['96,190,178', '206,92,72', '222,186,86', '228,230,222', '120,116,150'];
        var wdR0 = 0.74, wdR1 = 0.99;
        for (var w5 = 0; w5 < 5; w5++) {
          var a0 = Math.PI * (1.02 + w5 * 0.192), a1 = a0 + Math.PI * 0.176;
          c.globalAlpha = 0.30 * wdP;
          c.fillStyle = 'rgba(' + wdC5[w5] + ',1)';
          c.beginPath();
          c.moveTo(wdX + Math.cos(a0) * wdRx * wdR0, wdY + Math.sin(a0) * wdRy * wdR0);
          c.lineTo(wdX + Math.cos(a0) * wdRx * wdR1, wdY + Math.sin(a0) * wdRy * wdR1);
          c.ellipse(wdX, wdY, wdRx * wdR1, wdRy * wdR1, 0, a0, a1);
          c.lineTo(wdX + Math.cos(a1) * wdRx * wdR0, wdY + Math.sin(a1) * wdRy * wdR0);
          c.ellipse(wdX, wdY, wdRx * wdR0, wdRy * wdR0, 0, a1, a0, true);
          c.closePath(); c.fill();
          c.globalAlpha = 0.62 * wdP;
          c.strokeStyle = 'rgba(' + wdC5[w5] + ',.98)';
          c.lineWidth = 2.6;
          c.beginPath(); c.ellipse(wdX, wdY, wdRx, wdRy, 0, a0, a1); c.stroke();
        }
        c.lineWidth = 1.2;
      }
      // 扫描弧：三道细弧沿着罩面上下走，罩才「活着」
      for (var wdI = 0; wdI < 3; wdI++) {
        var wdF = ((wdClk * 0.24 + wdI * 0.33) % 1);
        var wdY2 = wdY - wdRy * 0.82 + wdRy * 1.5 * wdF;
        var wdW2 = wdRx * Math.sqrt(Math.max(0, 1 - Math.pow((wdY2 - wdY) / wdRy, 2))) * 0.96;
        c.globalAlpha = 0.10 + 0.10 * Math.sin(wdF * Math.PI);
        c.beginPath(); c.ellipse(wdX, wdY2, wdW2, wdW2 * 0.16, 0, 0, Math.PI); c.stroke();
      }
      // 落脚亮斑：罩子压在地面上那一圈。压得太淡时光罩读成「浮在空中的气泡」，
      // 罩内那两个人也就跟着浮起来了 —— 这一圈是唯一把罩子「钉」在地上的东西。
      c.globalAlpha = 0.22 * wdP;
      c.fillStyle = 'rgba(236,244,250,.9)';
      c.beginPath(); c.ellipse(wdX, wdY + wdRy * 0.98, wdRx * 0.80, wdRy * 0.14, 0, 0, 6.283); c.fill();
      c.globalAlpha = 0.14 * wdP;
      c.beginPath(); c.ellipse(wdX, wdY + wdRy * 0.98, wdRx * 1.02, wdRy * 0.20, 0, 0, 6.283); c.fill();
    } else if (z.kind === 'blooddome') {
      // 血罗罩（五卷 ch768~772）：开场是一层白罩；血尸自爆、血沫爬上罩壁后才染成血色。
      // z.a 0→1 就是「白罩 → 血罩」，z.hole 0→1 是雷珠炸开的那道裂口。
      // 只困不伤是原著的要点，所以罩面始终留一层透光，不能画成实心红墙。
      var bdX = x + z.w * 0.5, bdY = y + z.h * 0.58;
      var bdRx = z.w * 0.5, bdRy = z.h * 0.46;
      var bdA = clamp(z.a == null ? 0 : +z.a, 0, 1);
      var bdP = 0.88 + Math.sin((P.clock || 0) * 1.5) * 0.12;
      var bdG = c.createRadialGradient(bdX, bdY - bdRy * 0.28, 4, bdX, bdY, bdRx);
      if (bdA < 0.5) {
        bdG.addColorStop(0, 'rgba(232,238,240,1)');
        bdG.addColorStop(0.68, 'rgba(206,218,224,.52)');
        bdG.addColorStop(1, 'rgba(186,200,210,.12)');
      } else {
        bdG.addColorStop(0, 'rgba(150,36,34,1)');
        bdG.addColorStop(0.62, 'rgba(120,24,24,.62)');
        bdG.addColorStop(1, 'rgba(78,16,18,.16)');
      }
      c.globalAlpha = (0.16 + bdA * 0.18) * bdP;
      c.fillStyle = bdG;
      c.beginPath(); c.ellipse(bdX, bdY, bdRx, bdRy, 0, 0, 6.283); c.fill();
      c.globalAlpha = 0.62 * bdP;
      c.strokeStyle = bdA < 0.5 ? 'rgba(238,246,250,.9)' : 'rgba(178,54,48,.92)';
      c.lineWidth = 2.2;
      c.beginPath(); c.ellipse(bdX, bdY, bdRx, bdRy, 0, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
      // 血纹：只染血之后才从罩壁往下爬
      if (bdA >= 0.5) {
        c.globalAlpha = 0.28 * bdP;
        var brN = Math.max(5, Math.round(z.w / 48));
        for (var brI = 0; brI < brN; brI++) {
          var brA = Math.PI * (1.04 + brI * 0.94 / brN);
          var brX = bdX + Math.cos(brA) * bdRx * 0.92;
          var brY = bdY + Math.sin(brA) * bdRy * 0.92;
          c.beginPath();
          c.moveTo(brX, brY);
          c.lineTo(brX + Math.sin(brA) * 8, brY + 16 + (brI % 3) * 9);
          c.stroke();
        }
      }
      // 裂口：雷珠炸开的一道光缝，hole 越大越开
      var bdH = clamp(z.hole == null ? 0 : +z.hole, 0, 1);
      if (bdH > 0.01) {
        var bdCy = bdY + bdRy * 0.42;
        c.globalAlpha = 0.30 + bdH * 0.45;
        c.strokeStyle = 'rgba(238,246,252,.96)';
        c.lineWidth = 2 + bdH * 3;
        c.beginPath();
        c.moveTo(bdX - bdRx * 0.30, bdCy - 26);
        c.lineTo(bdX - bdRx * 0.10, bdCy - 4);
        c.lineTo(bdX + bdRx * 0.06, bdCy - 18);
        c.lineTo(bdX + bdRx * 0.26, bdCy + 10);
        c.stroke();
        c.globalAlpha = 0.14 + bdH * 0.18;
        c.fillStyle = 'rgba(198,236,244,.95)';
        c.beginPath(); c.ellipse(bdX, bdCy, bdRx * (0.16 + bdH * 0.14), bdRy * 0.10, 0, 0, 6.283); c.fill();
      }
    } else if (z.kind === 'lamprack') {
      // 九盏元明灯（ch775）：青铜灯架 + 三三成阵的九点青焰。
      // 旧版只有一个三角架子 + 九个绿点，读成「九个萤火虫悬在半空」。
      // 这一版分四层：① 架下血水里的青光池；② 青铜架（立柱 / 三道横梁 / 架脚）；
      // ③ 九盏灯（未点的也画盏，才数得出九盏）；④ 每盏灯在血水里的倒影。
      var lrN = 3;
      var lrClock = P.clock || 0;
      var lrLit = z.lit == null ? 1 : clamp(+z.lit, 0, 1);
      var lrA = z.a == null ? 1 : clamp(+z.a, 0, 1);
      var lrOut = clamp(z.out == null ? 0 : +z.out, 0, 9);
      var lrX = function (fx) { return x + z.w * fx; };
      var lrY = function (fy) { return y + z.h * fy; };

      // ① 地面光池
      c.save();
      c.globalCompositeOperation = 'lighter';
      var lrPool = c.createRadialGradient(lrX(0.5), lrY(0.99), 6, lrX(0.5), lrY(0.99), z.w * 0.66);
      lrPool.addColorStop(0, 'rgba(126,226,214,' + (0.24 * lrLit * lrA) + ')');
      lrPool.addColorStop(0.46, 'rgba(76,166,166,' + (0.10 * lrLit * lrA) + ')');
      lrPool.addColorStop(1, 'rgba(40,96,104,0)');
      c.fillStyle = lrPool;
      c.beginPath(); c.ellipse(lrX(0.5), lrY(0.99), z.w * 0.66, z.h * 0.13, 0, 0, 6.283); c.fill();
      c.restore();

      // 架底投影：没有这一道，灯架像浮在草地上
      c.globalAlpha = 0.38 * lrA;
      c.fillStyle = 'rgba(8,10,8,.9)';
      c.beginPath(); c.ellipse(lrX(0.5), lrY(1.005), z.w * 0.50, 5.5, 0, 0, 6.283); c.fill();
      // 底座石台
      c.globalAlpha = 0.92 * lrA;
      c.fillStyle = 'rgba(50,42,34,.96)';
      c.beginPath(); c.ellipse(lrX(0.5), lrY(1.0), z.w * 0.50, 4.2, 0, 0, 6.283); c.fill();

      // ② 青铜架
      c.globalAlpha = 0.95 * lrA;
      // 架顶：一片上翘的檐 + 顶珠，读成「灯楼」而不是货架
      c.fillStyle = 'rgba(56,44,32,.98)';
      c.strokeStyle = 'rgba(198,158,96,.62)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(lrX(-0.06), lrY(0.12));
      c.quadraticCurveTo(lrX(0.50), lrY(-0.04), lrX(1.06), lrY(0.12));
      c.lineTo(lrX(0.94), lrY(0.20));
      c.quadraticCurveTo(lrX(0.50), lrY(0.09), lrX(0.06), lrY(0.20));
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = 'rgba(198,158,96,.92)';
      c.beginPath(); c.arc(lrX(0.5), lrY(0.005), 3.4, 0, 6.283); c.fill();
      // 立柱
      c.strokeStyle = 'rgba(64,52,38,.98)';
      c.lineWidth = 3.4;
      c.beginPath();
      c.moveTo(lrX(0.10), lrY(0.96)); c.lineTo(lrX(0.10), lrY(0.20));
      c.moveTo(lrX(0.90), lrY(0.96)); c.lineTo(lrX(0.90), lrY(0.20));
      c.stroke();
      // 立柱受光侧：一道暖青铜高光，架子才不会是一排黑棍
      c.strokeStyle = 'rgba(188,150,88,.62)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(lrX(0.10) + 2, lrY(0.94)); c.lineTo(lrX(0.10) + 2, lrY(0.24));
      c.moveTo(lrX(0.90) + 2, lrY(0.94)); c.lineTo(lrX(0.90) + 2, lrY(0.24));
      c.stroke();
      // 三道横梁（灯就坐在梁上）
      for (var lrTier = 0; lrTier < 3; lrTier++) {
        var ty = lrY(0.30 + lrTier * 0.22);
        c.strokeStyle = 'rgba(72,58,42,.98)';
        c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(lrX(0.08), ty); c.lineTo(lrX(0.92), ty); c.stroke();
        c.strokeStyle = 'rgba(182,144,84,.5)';
        c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(lrX(0.08), ty - 1.7); c.lineTo(lrX(0.92), ty - 1.7); c.stroke();
      }
      // 架脚：两道外撇的弧，落地才稳
      c.strokeStyle = 'rgba(60,48,36,.95)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(lrX(0.10), lrY(0.96)); c.quadraticCurveTo(lrX(0.05), lrY(0.99), lrX(0.02), lrY(1.01));
      c.moveTo(lrX(0.90), lrY(0.96)); c.quadraticCurveTo(lrX(0.95), lrY(0.99), lrX(0.98), lrY(1.01));
      c.stroke();

      // ③ 九盏灯：3×3 品字
      var lrIdx = 0;
      for (var lrRow = 0; lrRow < lrN; lrRow++) {
        for (var lrCol = 0; lrCol < lrN; lrCol++) {
          var lcx = lrX(0.22 + lrCol * 0.28);
          var lcy = lrY(0.30 + lrRow * 0.22) - 4;
          var lrOn = lrIdx < 9 - lrOut ? 1 : 0;
          lrIdx++;
          // 灯盏：青铜小碗 + 三足。未点的也画，才数得出「九盏」
          c.globalAlpha = 0.94 * lrA;
          c.fillStyle = 'rgba(54,44,32,.98)';
          c.strokeStyle = 'rgba(196,158,96,.78)';
          c.lineWidth = 1;
          c.beginPath(); c.ellipse(lcx, lcy + 3.2, 6.0, 2.0, 0, 0, 6.283); c.fill(); c.stroke();
          c.beginPath();
          c.moveTo(lcx - 2.4, lcy + 3.4); c.lineTo(lcx - 1.6, lcy + 7.6);
          c.moveTo(lcx + 2.4, lcy + 3.4); c.lineTo(lcx + 1.6, lcy + 7.6);
          c.stroke();
          if (!lrOn || lrLit <= 0.02) continue;
          var lf = (0.72 + Math.abs(Math.sin(lrClock * 1.9 + lrCol * 1.3 + lrRow * 0.7)) * 0.28) * lrLit;
          // 外晕 + 焰心：加色叠，才有「照出来」的青光
          c.save();
          c.globalCompositeOperation = 'lighter';
          var lrHalo = c.createRadialGradient(lcx, lcy - 8, 1, lcx, lcy - 8, 21);
          lrHalo.addColorStop(0, 'rgba(150,240,228,' + (0.32 * lf * lrA) + ')');
          lrHalo.addColorStop(0.5, 'rgba(86,196,188,' + (0.13 * lf * lrA) + ')');
          lrHalo.addColorStop(1, 'rgba(60,150,150,0)');
          c.fillStyle = lrHalo;
          c.beginPath(); c.arc(lcx, lcy - 8, 21, 0, 6.283); c.fill();
          c.fillStyle = 'rgba(200,252,244,' + (0.92 * lf) + ')';
          c.beginPath();
          c.moveTo(lcx, lcy - 19);
          c.quadraticCurveTo(lcx + 3.2, lcy - 8, lcx, lcy - 2.0);
          c.quadraticCurveTo(lcx - 3.2, lcy - 8, lcx, lcy - 19);
          c.fill();
          c.restore();
          // ④ 血水倒影：一盏灯一条竖晕
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = 0.10 * lf * lrA;
          c.fillStyle = 'rgba(150,240,228,.95)';
          c.beginPath();
          c.ellipse(lcx, lrY(0.995), 2.2, 10 + Math.abs(Math.sin(lrClock * 1.4 + lrCol)) * 6, 0, 0, 6.283);
          c.fill();
          c.restore();
        }
      }
      // 整架一层极淡的青色泛光：把灯架从夜色里托出来
      c.save();
      c.globalCompositeOperation = 'lighter';
      var lrGlow = c.createRadialGradient(lrX(0.5), lrY(0.52), 8, lrX(0.5), lrY(0.52), z.w * 0.54);
      lrGlow.addColorStop(0, 'rgba(110,220,208,' + (0.10 * lrLit * lrA) + ')');
      lrGlow.addColorStop(1, 'rgba(70,160,170,0)');
      c.fillStyle = lrGlow;
      c.beginPath(); c.arc(lrX(0.5), lrY(0.52), z.w * 0.54, 0, 6.283); c.fill();
      c.restore();
    } else if (z.kind === 'cavern') {
      // 洞窟岩腔（ch268「四通八达的钟乳洞」／ch271「巨大洞穴」）：古传送阵那一整场的底子。
      // 之前所有室内戏都有墙（坞石壁 / 砖墙），洞窟没有墙 —— 它不是「围起来」的，
      // 是「掏出来」的：顶上要有一道参差的岩檐（钟乳就长在那上头），
      // 中间是拿不准深浅的远壁，脚下一道往黑里没下去的过渡。
      // 三层缺一层就散：只铺一片深色，读成「夜里站在野外」；只画岩檐不画远壁，
      // 上半屏就空成一块黑板。
      c.globalAlpha = 1;
      var cvG = c.createLinearGradient(0, y, 0, y + z.h);
      cvG.addColorStop(0, 'rgba(26,25,27,1)');
      cvG.addColorStop(0.30, 'rgba(46,43,44,1)');
      cvG.addColorStop(0.62, 'rgba(38,36,37,1)');
      cvG.addColorStop(1, 'rgba(20,19,21,1)');
      c.fillStyle = cvG; c.fillRect(x, y, z.w, z.h);
      // 远壁的层理：几道斜下去的水痕 / 岩层，走向不一致才不像棚布。
      // 只压深色层是看不见的（底本身就是深的）—— 必须一亮一暗成对画，
      // 亮的那道贴着暗的那道，石头才有「面」。
      var cvN = Math.max(5, Math.round(z.w / 130));
      for (var ci2 = 0; ci2 < cvN; ci2++) {
        var cvX = x + ((ci2 * 211 + 37) % Math.max(1, Math.round(z.w)));
        var cvY = y + z.h * (0.22 + (ci2 % 5) * 0.13);
        var cvW2 = z.w * (0.06 + (ci2 % 3) * 0.03);
        c.lineWidth = 5 + (ci2 % 3) * 3;
        c.globalAlpha = 0.16;
        c.strokeStyle = 'rgba(96,91,86,.95)';
        c.beginPath();
        c.moveTo(cvX, cvY);
        c.quadraticCurveTo(cvX + cvW2 * 0.5, cvY + z.h * 0.05, cvX + cvW2, cvY + z.h * 0.028);
        c.stroke();
        c.lineWidth = 1.5 + (ci2 % 3) * 0.7;
        c.globalAlpha = 0.42;
        c.strokeStyle = 'rgba(13,12,14,.95)';
        c.beginPath();
        c.moveTo(cvX + 3, cvY + 3);
        c.quadraticCurveTo(cvX + cvW2 * 0.5, cvY + z.h * 0.05 + 3, cvX + cvW2, cvY + z.h * 0.028 + 3);
        c.stroke();
      }
      c.lineWidth = 1.2;
      // 岩檐：顶上一道参差的下缘。振幅给足 —— 平的下缘立刻读成天花板。
      // 檐下再压一道更黑的反影，钟乳从这道反影里伸出来才「长在岩上」。
      var cvCeil = z.ceil == null ? z.h * 0.26 : +z.ceil;
      var cvSeg = Math.max(8, Math.round(z.w / 34));
      c.globalAlpha = 0.94;
      c.fillStyle = 'rgba(14,13,15,1)';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + z.w, y);
      c.lineTo(x + z.w, y + cvCeil * 0.6);
      for (var si2 = cvSeg; si2 >= 0; si2--) {
        var sxp = x + z.w * si2 / cvSeg;
        var jag = Math.abs(Math.sin(si2 * 1.7 + (z.seed || 3))) * 0.55
                + Math.abs(Math.sin(si2 * 0.61 + (z.seed || 3))) * 0.45;
        c.lineTo(sxp, y + cvCeil * (0.72 + jag * 0.36));
      }
      c.closePath(); c.fill();
      c.globalAlpha = 0.20;
      c.fillStyle = 'rgba(150,146,140,.9)';
      c.beginPath();
      for (var si3 = 0; si3 <= cvSeg; si3++) {
        var sxp3 = x + z.w * si3 / cvSeg;
        var jag3 = Math.abs(Math.sin(si3 * 1.7 + (z.seed || 3))) * 0.55
                 + Math.abs(Math.sin(si3 * 0.61 + (z.seed || 3))) * 0.45;
        var yy3 = y + cvCeil * (0.72 + jag3 * 0.36);
        if (si3 === 0) c.moveTo(sxp3, yy3); else c.lineTo(sxp3, yy3);
      }
      c.stroke();
      // 地面过渡：底部往黑里没下去，石头地面压上来时才有「深」的感觉
      var cvFoot = c.createLinearGradient(0, y + z.h * 0.78, 0, y + z.h);
      cvFoot.addColorStop(0, 'rgba(12,11,13,0)');
      cvFoot.addColorStop(1, 'rgba(10,9,11,.82)');
      c.globalAlpha = 1;
      c.fillStyle = cvFoot;
      c.fillRect(x, y + z.h * 0.78, z.w, z.h * 0.22);
    } else if (z.kind === 'cavefloor') {
      // 湿黑岩地面：洞窟的地，不是坞石砖（砖缝一画就成了矿道里的人工砌石）。
      // 三层：整片湿岩 / 散落碎石 / 低处的几摊水光。
      c.globalAlpha = 1;
      var cfG = c.createLinearGradient(0, y, 0, y + z.h);
      cfG.addColorStop(0, 'rgba(48,45,44,1)');
      cfG.addColorStop(0.35, 'rgba(38,36,36,1)');
      cfG.addColorStop(1, 'rgba(24,23,24,1)');
      c.fillStyle = cfG; c.fillRect(x, y, z.w, z.h);
      // 顶边：地面与远壁的接缝，一道暗影压住，人才站得住
      var cfEdge = c.createLinearGradient(0, y - 26, 0, y + 22);
      cfEdge.addColorStop(0, 'rgba(10,9,11,0)');
      cfEdge.addColorStop(0.5, 'rgba(10,9,11,.55)');
      cfEdge.addColorStop(1, 'rgba(10,9,11,0)');
      c.fillStyle = cfEdge; c.fillRect(x, y - 26, z.w, 48);
      // 碎石：大小混着撒，密度跟面积走
      var cfN = Math.min(220, Math.max(26, Math.round(z.w * z.h / 5200)));
      for (var fi = 0; fi < cfN; fi++) {
        var fx2 = x + ((fi * 173 + 61) % Math.max(1, Math.round(z.w)));
        var fy2 = y + ((fi * 97 + 43) % Math.max(1, Math.round(z.h)));
        var fr2 = 1.6 + (fi % 4) * 1.5;
        c.globalAlpha = 0.24;
        c.fillStyle = 'rgba(126,124,118,.95)';
        c.beginPath(); c.ellipse(fx2, fy2, fr2, fr2 * 0.62, 0, 0, 6.283); c.fill();
        c.globalAlpha = 0.16;
        c.fillStyle = 'rgba(8,8,10,.95)';
        c.beginPath(); c.ellipse(fx2, fy2 + fr2 * 0.7, fr2 * 0.9, fr2 * 0.34, 0, 0, 6.283); c.fill();
      }
      // 水光：低处几摊，横着拉长、极淡。没有这几摊，湿黑岩读成「灰土地」
      c.globalAlpha = 0.13;
      for (var wi2 = 0; wi2 < 3; wi2++) {
        var wx2 = x + z.w * (0.18 + wi2 * 0.31);
        var wy2 = y + z.h * (0.30 + (wi2 % 2) * 0.34);
        var wg2 = c.createRadialGradient(wx2, wy2, 1, wx2, wy2, z.w * 0.16);
        wg2.addColorStop(0, 'rgba(196,204,208,1)');
        wg2.addColorStop(1, 'rgba(196,204,208,0)');
        c.fillStyle = wg2;
        c.beginPath(); c.ellipse(wx2, wy2, z.w * 0.16, 7, 0, 0, 6.283); c.fill();
      }
    } else if (z.kind === 'stalactite') {
      // 钟乳石 / 石笋（up:true 就是石笋，从地面往上戳）。
      // 一律画成「上粗下尖的一条」，中途两处收腰、贴着一条亮边 ——
      // 只画一个三角，一根钟乳就成了挂着的纸旗。
      var stTop = z.up ? y + z.h : y;
      var stBot = z.up ? y : y + z.h;
      var stSgn = z.up ? -1 : 1;            // 尖头朝哪边
      var stX = x + z.w * 0.5;
      var stHalf = z.w * 0.5;
      c.globalAlpha = 0.92;
      var stG = c.createLinearGradient(stX - stHalf, 0, stX + stHalf, 0);
      stG.addColorStop(0, 'rgba(34,32,33,1)');
      stG.addColorStop(0.42, 'rgba(64,60,58,1)');
      stG.addColorStop(1, 'rgba(28,27,28,1)');
      c.fillStyle = stG;
      c.beginPath();
      c.moveTo(stX - stHalf, stTop);
      c.quadraticCurveTo(stX - stHalf * 0.72, stTop + stSgn * z.h * 0.46, stX - stHalf * 0.10, stBot);
      c.quadraticCurveTo(stX + stHalf * 0.66, stTop + stSgn * z.h * 0.44, stX + stHalf, stTop);
      c.closePath(); c.fill();
      // 亮边：朝光的那一侧。石笋朝上就反过来
      c.globalAlpha = 0.26;
      c.strokeStyle = 'rgba(178,176,168,.95)';
      c.beginPath();
      c.moveTo(stX + stHalf * 0.62, stTop + stSgn * 4);
      c.quadraticCurveTo(stX + stHalf * 0.42, stTop + stSgn * z.h * 0.44, stX + stHalf * 0.08, stBot - stSgn * 3);
      c.stroke();
      // 尖头一滴水光
      c.globalAlpha = 0.30;
      c.fillStyle = 'rgba(206,214,216,.95)';
      c.beginPath(); c.arc(stX, stBot - stSgn * 2, Math.max(1.2, z.w * 0.06), 0, 6.283); c.fill();
    } else if (z.kind === 'array') {
      // 古传送阵（ch271「一圈圈的阵纹」／ch363「完整的古传送阵」）：
      // 地面上的一座圆石台。难点全在透视 —— 阵纹是画在「地上」的，
      // 所以同心圆一律压成椭圆、放射线一律收进椭圆里，不能按正圆画。
      var arX = x + z.w * 0.5;
      var arCY = y + z.h * 0.52;
      var arRx = z.w * 0.5, arRy = z.h * 0.30;
      var arLit = z.lit == null ? 0 : +z.lit;        // 0 暗 / 1 全亮
      var arClk = P.clock || 0;
      // 台身：椭圆的下半截往下拉出台厚，再压一道底部暗影
      c.globalAlpha = 0.30;
      c.fillStyle = 'rgba(6,6,8,1)';
      c.beginPath(); c.ellipse(arX, arCY + z.h * 0.20, arRx * 0.94, arRy * 0.52, 0, 0, 6.283); c.fill();
      c.globalAlpha = 0.96;
      var arSide = c.createLinearGradient(0, arCY, 0, arCY + z.h * 0.20);
      arSide.addColorStop(0, 'rgba(56,52,46,1)');
      arSide.addColorStop(1, 'rgba(28,27,25,1)');
      c.fillStyle = arSide;
      c.beginPath();
      c.moveTo(arX - arRx, arCY);
      c.lineTo(arX - arRx, arCY + z.h * 0.16);
      c.quadraticCurveTo(arX, arCY + z.h * 0.30, arX + arRx, arCY + z.h * 0.16);
      c.lineTo(arX + arRx, arCY);
      c.closePath(); c.fill();
      // 台面
      c.globalAlpha = 0.98;
      var arTop = c.createRadialGradient(arX, arCY - arRy * 0.30, 2, arX, arCY, arRx);
      arTop.addColorStop(0, 'rgba(112,106,94,1)');
      arTop.addColorStop(0.72, 'rgba(88,82,72,1)');
      arTop.addColorStop(1, 'rgba(62,58,52,1)');
      c.fillStyle = arTop;
      c.beginPath(); c.ellipse(arX, arCY, arRx, arRy, 0, 0, 6.283); c.fill();
      // 阵纹：三圈同心 + 十六条放射 + 中心一块符座
      c.globalAlpha = 0.30 + arLit * 0.50;
      c.strokeStyle = arLit > 0.4 ? 'rgba(252,226,138,.98)' : 'rgba(206,196,166,.9)';
      for (var ari = 0; ari < 3; ari++) {
        var arr2 = 0.30 + ari * 0.30;
        c.lineWidth = ari === 1 ? 1.8 : 1.1;
        c.beginPath(); c.ellipse(arX, arCY, arRx * arr2, arRy * arr2, 0, 0, 6.283); c.stroke();
      }
      c.lineWidth = 1;
      for (var arj = 0; arj < 16; arj++) {
        var arA = arj * 6.283 / 16;
        c.beginPath();
        c.moveTo(arX + Math.cos(arA) * arRx * 0.30, arCY + Math.sin(arA) * arRy * 0.30);
        c.lineTo(arX + Math.cos(arA) * arRx * 0.90, arCY + Math.sin(arA) * arRy * 0.90);
        c.stroke();
      }
      // 缺的那一角：ch271「传送阵的一角已破损掉了」。做法是掏掉一块扇形 ——
      // 第一版填了一个平涂的深色四边形，压在台缘上，实拍读成「台面上贴了一块黑板」。
      // 第二版补了新茬与碎屑，但碎屑用了亮色，在黑缺口里变成一把白点，更像贴纸。
      // 现在三件一起给：①缺口填洞底岩色（带一点上下渐变，别是死黑）；
      // ②沿缺口的外弧补一道「台身断面」—— 石板是有厚度的，断口露出一条侧面才叫崩了；
      // ③碎屑用暗色，只落在缺口外侧的地面上。
      // broken（0~1）：缺口大小。kuixing 要在戏里「由曲魂一剑一剑砍出来」——
      // 开演只崩了一小块（0.15），砍完才拉到 1，否则因果就断了（进洞时阵已经烂了）。
      var arBk = z.broken == null ? 1 : clamp(+z.broken, 0, 1);
      var arWid = 0.10 + arBk * 0.90;
      var arMid = (-0.40 + 0.26) * 0.5, arHalf = (0.26 - (-0.40)) * 0.5;
      var arNotch0 = arMid - arHalf * arWid, arNotch1 = arMid + arHalf * arWid;  // 缺口占的椭圆角区间（右前方）
      var arNotchR = 0.52;                        // 缺口内缘半径（台心符座要留着）
      var arN0x = Math.cos(arNotch0), arN0y = Math.sin(arNotch0);
      var arN1x = Math.cos(arNotch1), arN1y = Math.sin(arNotch1);
      // 缺口内缘要参差：给一段平滑圆弧，读成「台面上放了一块扇形的东西」；
      // 参差的内缘才读成「这里本来有石头，崩了」。
      var arJag = [0.50, 0.66, 0.46, 0.60, 0.52];
      c.globalAlpha = 1;
      var arHole = c.createLinearGradient(0, arCY - arRy, 0, arCY + arRy);
      arHole.addColorStop(0, 'rgba(38,35,35,1)');
      arHole.addColorStop(1, 'rgba(24,23,24,1)');
      c.fillStyle = arHole;
      c.beginPath();
      c.moveTo(arX + arN0x * arRx * arNotchR, arCY + arN0y * arRy * arNotchR);
      c.lineTo(arX + arN0x * arRx * 1.02, arCY + arN0y * arRy * 1.02);
      c.ellipse(arX, arCY, arRx * 1.02, arRy * 1.02, 0, arNotch0, arNotch1);
      for (var aj = arJag.length - 1; aj >= 0; aj--) {
        var ajt = arNotch1 + (arNotch0 - arNotch1) * (aj / (arJag.length - 1));
        c.lineTo(arX + Math.cos(ajt) * arRx * arJag[aj], arCY + Math.sin(ajt) * arRy * arJag[aj]);
      }
      c.closePath(); c.fill();
      // 断面：沿缺口外弧的一条石色厚带，即「台身厚度」—— 断口露一条侧面才有立体感。
      // 别画亮：描一道浅色轮廓，整个缺口就读成「台面上摆着一块石板」。
      c.globalAlpha = 0.5 * Math.min(1, arBk * 1.6);
      c.strokeStyle = 'rgba(64,59,52,.95)';
      c.lineWidth = 1.6 + 2.9 * arBk;
      c.beginPath();
      c.ellipse(arX, arCY, arRx * 0.99, arRy * 0.99, 0, arNotch0, arNotch1);
      c.stroke();
      // 崩到台外的碎屑：暗色，落在缺口右下方的地面上
      c.globalAlpha = 0.55;
      c.fillStyle = 'rgba(52,48,44,.95)';
      for (var arChip = 0; arChip < Math.round(4 * arBk); arChip++) {
        var arCt = arNotch0 + (arNotch1 - arNotch0) * (0.20 + arChip * 0.22);
        var arCr = 1.10 + (arChip % 2) * 0.16;
        var arCxp = arX + Math.cos(arCt) * arRx * arCr;
        var arCyp = arCY + Math.sin(arCt) * arRy * arCr;
        c.beginPath();
        c.moveTo(arCxp - 3.0, arCyp + 1.4);
        c.lineTo(arCxp + 0.5, arCyp - 2.4);
        c.lineTo(arCxp + 3.4, arCyp + 1.8);
        c.closePath(); c.fill();
      }
      // 符座：中心一小块，点亮时从这儿起黄芒
      c.globalAlpha = 0.34 + arLit * 0.60;
      c.fillStyle = arLit > 0.4 ? 'rgba(255,238,176,.98)' : 'rgba(140,132,108,.9)';
      c.beginPath(); c.ellipse(arX, arCY, arRx * 0.15, arRy * 0.15, 0, 0, 6.283); c.fill();
      // 点亮：径向黄芒 + 一圈慢慢转的光带 + 直上洞顶的黄柱
      if (arLit > 0.01) {
        var arP = arLit * (0.88 + Math.sin(arClk * 2.1) * 0.12);
        c.globalAlpha = 0.42 * arP;
        var arGlow = c.createRadialGradient(arX, arCY, 2, arX, arCY, arRx * 1.9);
        arGlow.addColorStop(0, 'rgba(255,238,170,1)');
        arGlow.addColorStop(0.45, 'rgba(236,196,86,.62)');
        arGlow.addColorStop(1, 'rgba(210,168,60,0)');
        c.fillStyle = arGlow;
        c.beginPath(); c.ellipse(arX, arCY, arRx * 1.9, arRy * 2.4, 0, 0, 6.283); c.fill();
        // 立柱：「黄芒从阵心直透洞顶」。柱宽只有台的六成，顶到 z.beam 为止 ——
        // 柱脚不落在阵心上就成了天上掉下来的一根光棒。
        // 必须用叠加（lighter）：普通混合下黄光一层层压上去会变成一根灰褐色石柱，
        // 实拍第一版就是「洞里立了一根水泥柱」。
        var arBH = z.beam == null ? 420 : +z.beam;
        // 柱子的高度跟着亮度走：低阶灵石那一下只让阵「黄芒一闪」，
        // 光柱要是照旧顶穿洞顶，「一闪」就成了「点着了」，后头换中阶灵石那一下也就没了分量。
        arBH = arBH * Math.pow(Math.min(1.2, Math.max(0.05, arLit)), 1.6);
        var arPrev = c.globalCompositeOperation;
        c.globalCompositeOperation = 'lighter';
        // 叠加混合下 alpha 就是「加多少光」：.30 加出来的是一根灰褐柱子（实拍两版都是），
        // 真正的光要加到 .5 以上，且靠下端最亮 —— 光是从阵心射出来的。
        // 三档由宽到窄叠着画会露出「一节一节」的边；改成六层等浓度叠加，
        // 叠加混合把中轴加亮、两侧留薄，边缘才化得开。
        // 每一层都要乘 arP：漏乘的话阵只亮一半时柱子也是满的（实拍 gc-stone 抓到的）。
        var arBands = [1.00, 0.86, 0.72, 0.58, 0.44, 0.30];
        for (var ab = 0; ab < arBands.length; ab++) {
          var abW = arBands[ab];
          c.globalAlpha = 0.115 * arP;
          var abG = c.createLinearGradient(0, arCY - arBH, 0, arCY);
          abG.addColorStop(0, 'rgba(255,232,140,0)');
          abG.addColorStop(0.42, 'rgba(255,226,120,.70)');
          abG.addColorStop(0.86, 'rgba(255,236,150,.92)');
          abG.addColorStop(1, 'rgba(255,244,186,1)');
          c.fillStyle = abG;
          c.beginPath();
          c.moveTo(arX - arRx * 0.30 * abW, arCY);
          c.lineTo(arX - arRx * 0.15 * abW, arCY - arBH);
          c.lineTo(arX + arRx * 0.17 * abW, arCY - arBH);
          c.lineTo(arX + arRx * 0.30 * abW, arCY);
          c.closePath(); c.fill();
        }
        c.globalCompositeOperation = arPrev;
        // 转着走的那圈光带：不动的话「亮」只是一个静态色块
        c.globalAlpha = 0.30 * arP;
        c.strokeStyle = 'rgba(255,246,210,.95)';
        c.lineWidth = 2;
        var arSw = (arClk * 0.9) % 6.283;
        c.beginPath(); c.ellipse(arX, arCY, arRx * 0.66, arRy * 0.66, 0, arSw, arSw + 1.5); c.stroke();
        c.lineWidth = 1.2;
      }
    } else if (z.kind === 'skylight') {
      // 洞顶破口 + 阳光斜灌（ch363「整个洞窟的顶部，不知被什么法器彻底掀开了，
      // 刺眼的阳光毫不客气的照射了下来」）。这一场要的就是「地下忽然有天光」。
      // 第一版把「天」画成一块灰蓝多边形、岩齿只排在它的下沿 —— 实拍读成
      // 「洞顶贴了一张灰纸，纸边上钉了一排黑三角」。三处修正：
      // ①天要近白（日光），不能是阴天的灰蓝；②岩齿要围满一圈（破口是四面崩的）；
      // ③光柱与落地亮斑一律叠加混合，否则一根灰柱。
      var skX = x + z.w * 0.5;
      var skW = z.w, skH = z.h;
      var skCY = y + skH * 0.045, skRx = skW * 0.38, skRy = skH * 0.145;
      // 破口轮廓：一圈带随机起伏的椭圆（种子固定，每帧不能抖）
      var skPts = [], skN = 26;
      for (var spi = 0; spi < skN; spi++) {
        var spa = spi / skN * 6.283;
        var spr = 1 + (Math.sin(spi * 2.7 + (z.seed || 5)) * 0.10)
                    + (Math.sin(spi * 1.13 + (z.seed || 5) * 2) * 0.07);
        skPts.push([skX + Math.cos(spa) * skRx * spr, skCY + Math.sin(spa) * skRy * spr]);
      }
      // 天：上暖下冷的日光，正中偏上压一颗日头
      c.globalAlpha = 1;
      var skSky2 = c.createLinearGradient(0, skCY - skRy, 0, skCY + skRy);
      skSky2.addColorStop(0, 'rgba(255,253,240,1)');
      skSky2.addColorStop(0.46, 'rgba(250,252,255,1)');
      skSky2.addColorStop(1, 'rgba(206,224,240,1)');
      c.fillStyle = skSky2;
      c.beginPath();
      c.moveTo(skPts[0][0], skPts[0][1]);
      for (var sp2 = 1; sp2 < skN; sp2++) c.lineTo(skPts[sp2][0], skPts[sp2][1]);
      c.closePath(); c.fill();
      // 日头：破口里那团白 —— 没有它，天上就是一块灰板
      var skSunX = skX - skRx * 0.10, skSunY = skCY - skRy * 0.34;
      var skSun = c.createRadialGradient(skSunX, skSunY, 2, skSunX, skSunY, skRx * 0.46);
      skSun.addColorStop(0, 'rgba(255,255,255,1)');
      skSun.addColorStop(0.30, 'rgba(255,252,232,.85)');
      skSun.addColorStop(1, 'rgba(255,250,226,0)');
      c.fillStyle = skSun;
      c.beginPath(); c.ellipse(skSunX, skSunY, skRx * 0.46, skRy * 0.78, 0, 0, 6.283); c.fill();
      // 云：两三道横着的淡白带。没有云，破口里就是一整块灰板 ——
      // 「天」是靠云和日头认出来的，不是靠颜色。
      c.globalAlpha = 0.55;
      c.fillStyle = 'rgba(255,255,255,.9)';
      for (var cl = 0; cl < 3; cl++) {
        var clx = skX + (cl - 1) * skRx * 0.44, cly = skCY - skRy * (0.06 + cl * 0.20);
        c.beginPath();
        c.ellipse(clx, cly, skRx * (0.30 - cl * 0.05), skRy * (0.14 - cl * 0.02), 0, 0, 6.283);
        c.fill();
      }
      // 破口的进深阴影：贴着一圈内缘压暗，天才是「在上头、有距离」，不是一张贴纸
      c.globalAlpha = 1;
      var skIn = c.createRadialGradient(skX, skCY, Math.min(skRx, skRy) * 0.55, skX, skCY, skRx * 1.04);
      skIn.addColorStop(0, 'rgba(40,40,44,0)');
      skIn.addColorStop(1, 'rgba(26,26,30,.55)');
      c.fillStyle = skIn;
      c.beginPath();
      c.moveTo(skPts[0][0], skPts[0][1]);
      for (var sp4 = 1; sp4 < skN; sp4++) c.lineTo(skPts[sp4][0], skPts[sp4][1]);
      c.closePath(); c.fill();
      // 岩口：沿轮廓压一条厚暗边（岩层的厚度），再怎么往内带一条受光的石口。
      // 之前每段轮廓都压一个朝内扎的小黑三角，26 段连起来是一枚齿轮；
      // 破口是「崩」的，不是「切」的 —— 齿要少、要大、长短错开。
      c.globalAlpha = 1;
      c.strokeStyle = 'rgba(13,12,14,1)';
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(skPts[0][0], skPts[0][1]);
      for (var sp3 = 1; sp3 < skN; sp3++) c.lineTo(skPts[sp3][0], skPts[sp3][1]);
      c.closePath(); c.stroke();
      // 崩口断面：贴着内缘的一道窄亮边（太阳照亮了上方的断面），
      // 只描下半圈 —— 上半圈的断面背光，描了就成了一个发亮的环。
      c.globalAlpha = 0.34;
      c.strokeStyle = 'rgba(150,142,126,.95)';
      c.lineWidth = 2.2;
      c.beginPath();
      for (var sh = 0; sh <= skN / 2; sh++) {
        var shp = skPts[(sh + Math.round(skN * 0.0)) % skN];
        if (sh === 0) c.moveTo(shp[0] + 2, shp[1] + 4); else c.lineTo(shp[0] + 2, shp[1] + 4);
      }
      c.stroke();
      // 崩落的岩檐：两块大的一块小的，从轮廓往破口里插
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(15,14,16,1)';
      var skLedge = [
        [0.08, 0.30, 0.56],   // [起始段, 结束段, 扎进去的深度系数]
        [0.40, 0.56, 0.40],
        [0.74, 0.96, 0.62]
      ];
      for (var kt = 0; kt < skLedge.length; kt++) {
        var li0 = Math.round(skLedge[kt][0] * skN) % skN;
        var li1 = Math.round(skLedge[kt][1] * skN) % skN;
        if (li1 <= li0) li1 += skN;
        var ldp = skLedge[kt][2] * skRy * 1.10;
        c.beginPath();
        c.moveTo(skPts[li0][0], skPts[li0][1]);
        for (var lj = li0 + 1; lj <= li1; lj++) {
          var lp = skPts[lj % skN];
          // 每个轮廓点往里挪一段（越靠中段扎得越深，形成一块「斜插进来的岩板」）
          var lf = (lj - li0) / (li1 - li0);
          var ld = ldp * (0.35 + Math.sin(lf * Math.PI) * 0.65);
          var lvx = skX - lp[0], lvy = skCY - lp[1];
          var lvl = Math.hypot(lvx, lvy) || 1;
          c.lineTo(lp[0] + lvx / lvl * ld, lp[1] + lvy / lvl * ld);
        }
        c.closePath(); c.fill();
      }
      // 光柱：从破口斜着切到地面偏左，越往下越淡（叠加混合）。
      // 顶边必须是淡出的 —— 从破口下沿硬切一刀，破口底下就多一条水平直线。
      // 横向也必须是软的：三层宽窄不同的梯形叠出来是一节一节的「玻璃板」，
      // 改成六层等浓度叠加，叠加混合会把中轴加亮、两侧留薄，边缘才化开。
      var skPrev = c.globalCompositeOperation;
      c.globalCompositeOperation = 'lighter';
      var skBx0 = skX - skW * 0.30, skBx1 = skX + skW * 0.16;
      var skLx0 = skX - skW * 0.52, skLx1 = skX - skW * 0.12;
      var skTopY = skCY - skRy * 0.30, skBotY = y + skH;
      var skBands = [1.00, 0.86, 0.72, 0.58, 0.44, 0.30];
      for (var sbi = 0; sbi < skBands.length; sbi++) {
        var sbW = skBands[sbi];
        c.globalAlpha = 0.095;
        var skBeam = c.createLinearGradient(0, skTopY, 0, skBotY);
        skBeam.addColorStop(0, 'rgba(255,252,230,0)');
        skBeam.addColorStop(0.16, 'rgba(255,252,230,.62)');
        skBeam.addColorStop(0.55, 'rgba(252,244,208,.38)');
        skBeam.addColorStop(1, 'rgba(246,234,196,0)');
        c.fillStyle = skBeam;
        c.beginPath();
        c.moveTo(skX + (skBx0 - skX) * sbW, skTopY);
        c.lineTo(skX + (skBx1 - skX) * sbW, skTopY);
        c.lineTo(skX + (skLx1 - skX) * sbW, skBotY);
        c.lineTo(skX + (skLx0 - skX) * sbW, skBotY);
        c.closePath(); c.fill();
      }      // 落地的亮斑：光要有落点，否则柱子悬在半空。
      // 别用「一个椭圆 + 径向渐变」：径向渐变是正圆、椭圆是扁的，两边先归零、上下还亮，
      // 画出来是一圈边缘清楚的灰环；也别用「若干同心椭圆叠」——那是梯田。
      // 正解是把画布按扁率缩一下，再画正圆渐变，晕开的形状就跟着变椭圆。
      var skPoolX = (skLx0 + skLx1) / 2;
      var skPoolRx = skW * 0.50, skPoolRy = skH * 0.072;
      c.save();
      c.translate(skPoolX, skBotY);
      c.scale(1, skPoolRy / skPoolRx);
      c.globalAlpha = 0.55;
      var skPool = c.createRadialGradient(0, 0, 2, 0, 0, skPoolRx);
      skPool.addColorStop(0, 'rgba(255,250,224,1)');
      skPool.addColorStop(0.34, 'rgba(252,240,196,.66)');
      skPool.addColorStop(0.68, 'rgba(250,238,196,.24)');
      skPool.addColorStop(1, 'rgba(250,238,196,0)');
      c.fillStyle = skPool;
      c.beginPath(); c.arc(0, 0, skPoolRx, 0, 6.283); c.fill();
      c.restore();
      // 光里的浮尘
      c.globalAlpha = 0.55;
      c.fillStyle = 'rgba(255,252,236,.95)';
      var skClk = P.clock || 0;
      for (var di = 0; di < 26; di++) {
        var df = (di * 0.37 + skClk * 0.06) % 1;
        var ddx = skBx1 - skW * 0.62 * df + Math.sin(di * 2.1 + skClk) * 5;
        var ddy = skTopY + (skBotY - skTopY) * (0.10 + df * 0.86);
        c.beginPath(); c.arc(ddx, ddy, 0.9 + (di % 3) * 0.5, 0, 6.283); c.fill();
      }
      c.globalCompositeOperation = skPrev;
    } else if (z.kind === 'sea') {
      // 大海（ch364「到处都是碧蓝的无限水色，一眼望不到头」「一波接一波的巨大海浪
      // 不停的击打着岸边的礁石」）：乱星海这一整批图的地基，liulian / haian / waihai
      // 都要靠它。一坑：一块蓝色矩形读成「一堵蓝墙」—— 海是靠透视认出来的，三条硬规矩：
      // ① 海天必须有分界：一亮一暗两道线，只画一条读成「贴了一根胶带」；
      // ② 浪纹必须横向，且越靠下越长、越粗、间距越大 —— 等长等距立刻变斑马线；
      // ③ 远海要淡、要细、要密（大气把它洗白了），近海才深、才亮。
      // 再加日光碎金（从日头正下方往下铺，近宽远窄）和天边几块远礁，才不像一块色板。
      var seaW = z.w, seaH = z.h;
      var seaHz = y + seaH * (z.horizon == null ? 0.26 : z.horizon);
      // 天：上冷下暖，压到水平线附近几乎发白
      c.globalAlpha = 1;
      var skyG = c.createLinearGradient(0, y, 0, seaHz);
      // 一坑：天蓝色放在渐变最上面（0 位），可镜头里能看到的那一段天往往只剩
      // 「靠水平线的后三分之一」，实拍就是一整片惨白 —— 天空带必须把蓝压到下面来。
      skyG.addColorStop(0, 'rgba(126,172,204,1)');
      skyG.addColorStop(0.30, 'rgba(148,188,214,1)');
      skyG.addColorStop(0.62, 'rgba(178,208,222,1)');
      skyG.addColorStop(0.86, 'rgba(216,230,230,1)');
      skyG.addColorStop(1, 'rgba(240,240,228,1)');
      c.fillStyle = skyG;
      c.fillRect(x, y, seaW, seaHz - y);
      // 日头：没有它，天就是一块灰板 —— 「天」是靠日头与云认出来的。
      // 高度按「天空带」算，不按整片海算：天只有一百多像素时，按海高算会把日头顶出画面。
      var sunX = null, sunY = null;
      if (z.sun != null) {
        sunX = x + seaW * z.sun;
        sunY = seaHz - (seaHz - y) * 0.42;
        var sunGlow = c.createRadialGradient(sunX, sunY, 3, sunX, sunY, seaW * 0.30);
        sunGlow.addColorStop(0, 'rgba(255,254,242,.92)');
        sunGlow.addColorStop(0.24, 'rgba(255,250,222,.40)');
        sunGlow.addColorStop(1, 'rgba(255,248,214,0)');
        c.fillStyle = sunGlow;
        c.beginPath(); c.arc(sunX, sunY, seaW * 0.30, 0, 6.283); c.fill();
        c.fillStyle = 'rgba(255,255,250,1)';
        c.beginPath(); c.arc(sunX, sunY, Math.max(4, (seaHz - y) * 0.075), 0, 6.283); c.fill();
      }
      // 云：横着几条淡白带（不能画成一团一团的棉花）
      c.globalAlpha = 0.44;
      c.fillStyle = 'rgba(252,252,248,.95)';
      for (var sc2 = 0; sc2 < 4; sc2++) {
        var clx2 = x + seaW * (0.08 + sc2 * 0.25) + ((sc2 % 2) ? 22 : -14);
        var cly2 = y + (seaHz - y) * (0.18 + (sc2 % 3) * 0.18);
        c.beginPath();
        c.ellipse(clx2, cly2, seaW * (0.14 - sc2 * 0.016), Math.max(2, (seaHz - y) * 0.026), 0, 0, 6.283);
        c.fill();
      }
      // 海：四段色。色阶按「能看见的那一段」压 —— 海面下面大半截被崖顶 / 甲板盖着，
      // 把深色全排在后半程，镜头里就只剩一片淡灰蓝（实拍：读成「一堵雾墙」）。
      var seaG = c.createLinearGradient(0, seaHz, 0, y + seaH);
      seaG.addColorStop(0, 'rgba(146,180,192,1)');
      seaG.addColorStop(0.06, 'rgba(88,140,168,1)');
      seaG.addColorStop(0.17, 'rgba(48,104,140,1)');
      seaG.addColorStop(0.32, 'rgba(30,80,116,1)');
      seaG.addColorStop(0.60, 'rgba(22,62,94,1)');
      seaG.addColorStop(1, 'rgba(16,46,72,1)');
      c.globalAlpha = 1;
      c.fillStyle = seaG;
      c.fillRect(x, seaHz, seaW, y + seaH - seaHz);
      // 水平线附近那条大气白带：有它，海才「远」，否则近海的浪一直贴到天边
      c.globalAlpha = 1;
      var seaHaze = c.createLinearGradient(0, seaHz, 0, seaHz + (y + seaH - seaHz) * 0.13);
      seaHaze.addColorStop(0, 'rgba(228,238,238,.72)');
      seaHaze.addColorStop(1, 'rgba(214,230,234,0)');
      c.fillStyle = seaHaze;
      c.fillRect(x, seaHz, seaW, (y + seaH - seaHz) * 0.13);
      // 海天分界：一亮一暗
      c.globalAlpha = 0.50;
      c.strokeStyle = 'rgba(248,250,242,.95)';
      c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x, seaHz + 0.8); c.lineTo(x + seaW, seaHz + 0.8); c.stroke();
      c.globalAlpha = 0.24;
      c.strokeStyle = 'rgba(24,56,80,.95)';
      c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x, seaHz + 3.0); c.lineTo(x + seaW, seaHz + 3.0); c.stroke();
      // 远礁：水平线上几块淡墨（有它，海才有「距离」）
      c.globalAlpha = 0.26;
      c.fillStyle = 'rgba(58,80,92,.95)';
      var isles = z.isles || [];
      for (var il = 0; il < isles.length; il++) {
        var ilx = x + seaW * isles[il], ilw = seaW * 0.052;
        var ilh = (seaHz - y) * 0.075;
        c.beginPath();
        c.moveTo(ilx - ilw, seaHz + 1);
        c.quadraticCurveTo(ilx - ilw * 0.30, seaHz - ilh, ilx + ilw * 0.12, seaHz - ilh * 1.06);
        c.quadraticCurveTo(ilx + ilw * 0.60, seaHz - ilh * 0.52, ilx + ilw, seaHz + 1);
        c.closePath(); c.fill();
      }
      // 浪纹：透视的 —— 越靠下越长、越粗、间距越大。
      // 一坑：远海那一段如果只有稀疏的短横，屏幕上看到的就是「一堆刮痕」。
      // 远的必须「细而密、几乎连成线」，近的才「粗而疏、断开」。所以间距系数
      // 随深度收得比长度慢一点：远段 → 一条虚线，近段 → 一根根粗浪。
      var waveN = 22;
      for (var wi = 0; wi < waveN; wi++) {
        var wt = wi / (waveN - 1);
        var wy = seaHz + (y + seaH - seaHz) * Math.pow(wt, 2.1);
        var segLen = seaW * (0.10 + wt * 0.34);
        var segStep = segLen * (1.06 + wt * 0.13);
        var wlw = 0.45 + wt * 2.4;
        var sd0 = ((wi * 53) % 97) / 97;
        for (var wx2 = x - sd0 * segStep; wx2 < x + seaW; wx2 += segStep) {
          var ry2 = wy + Math.sin(wx2 * 0.035 + wi * 1.3) * (0.4 + wt * 1.5);
          var sx2 = Math.max(x, wx2), ex2 = Math.min(x + seaW, wx2 + segLen);
          if (ex2 <= sx2) continue;
          // 每道浪要一亮一暗两条：只画亮线，屏幕上就只是一道道白杠
          c.globalAlpha = 0.09 + wt * 0.22;
          c.strokeStyle = 'rgba(18,50,72,.95)';
          c.lineWidth = wlw + 1.2;
          c.beginPath(); c.moveTo(sx2, ry2 + 1.2); c.lineTo(ex2, ry2 + 1.2); c.stroke();
          c.globalAlpha = 0.13 + wt * 0.38;
          c.strokeStyle = 'rgba(216,238,242,.95)';
          c.lineWidth = wlw;
          c.beginPath(); c.moveTo(sx2, ry2); c.lineTo(ex2, ry2); c.stroke();
        }
      }
      // 日光碎金：从日头正下方往下铺，近处宽、远处窄
      if (sunX != null) {
        var glit = z.glitter == null ? 15 : z.glitter;
        for (var gi = 0; gi < glit; gi++) {
          var gt = gi / (glit - 1);
          var gy2 = seaHz + (y + seaH - seaHz) * Math.pow(gt, 1.35);
          var gw2 = seaW * (0.008 + gt * 0.052);
          var gx2 = sunX + Math.sin(gi * 2.7 + (P.clock || 0) * 0.8) * seaW * (0.005 + gt * 0.028);
          c.globalAlpha = 0.28 + gt * 0.42;
          c.strokeStyle = 'rgba(255,252,226,.95)';
          c.lineWidth = 0.8 + gt * 2.0;
          c.beginPath(); c.moveTo(gx2 - gw2, gy2); c.lineTo(gx2 + gw2, gy2); c.stroke();
        }
      }
      // 脚下的白浪：礁石 / 船舷拍出来的那一排
      if (z.surf) {
        c.globalAlpha = 0.52;
        c.fillStyle = 'rgba(238,246,246,.95)';
        for (var sf2 = 0; sf2 < 11; sf2++) {
          var sfx = x + seaW * (0.02 + sf2 * 0.096);
          var sfy = y + seaH - seaH * 0.045 * (sf2 % 3);
          c.beginPath();
          c.ellipse(sfx, sfy, seaW * 0.058, Math.max(2, seaH * 0.013), 0, 0, 6.283);
          c.fill();
        }
      }
    } else if (z.kind === 'cliffedge') {
      // 峭壁崖顶（ch364「身处一处颇高的峭壁上，而在峭壁底部不远的地方，就是大海边」）。
      // 一坑：把「崖」画成一根立在画面左边的石柱（崖顶平台 + 侧壁 + 崖脚白浪），
      // 实拍读成「海上漂着的一块方石」—— 因为它的上缘是一道笔直的水平线，
      // 侧缘又是一道笔直的竖线，两块直角边凑成了个方盒子。
      // 正解：崖顶就是「地面」，只不过这块地面的远沿就是断口 ——
      //   ①远沿（上缘）必须参差，不能是一条直线；
      //   ②沿口压一道受光的亮边，有这道边才读得出「到这儿就断下去了」；
      //   ③左边竖一座起伏的岩体（peak），那是他刚钻出来的那座小石山，也是「高」的来处。
      // 崖壁不画：镜头就站在崖顶上，崖壁在脚下，本来就看不见。
      var clPeak = z.h * (z.peak == null ? 0.34 : z.peak);
      var clN = 14, clLip = [];
      for (var ci3 = 0; ci3 <= clN; ci3++) {
        var cjag = Math.abs(Math.sin(ci3 * 1.7 + (z.seed || 3))) * 0.62
                 + Math.abs(Math.sin(ci3 * 0.66 + (z.seed || 3) * 2)) * 0.38;
        clLip.push([x + z.w * (ci3 / clN), y + cjag * z.h * 0.05]);
      }
      // 左侧岩体：一座圆肩的小石山坐在崖顶上（他刚钻出来的那个山包）。
      // 一坑：把山脊画成「从左上斜插回崖沿」的一道楔形，收在一个尖 apex 上 ——
      // 实拍读成「海面上插着一片黑色的帆 / 一块撕开的铁皮」，因为它只有一个尖、
      // 两条硬直边、身上还挂着通长的斜纹（像涂花的划痕）。
      // 正解：①山包要「两头都落回崖沿」，是个鼓包不是尖角；
      //      ②受光在左上、背光在右下，用横向渐变给体积，不靠斜纹；
      //      ③层理只留三五道短弧，贴着山顶的轮廓走。
      c.globalAlpha = 1;
      var clPk = z.w * (z.pkw == null ? 0.40 : z.pkw);
      var clHump = [];
      for (var pk = 0; pk <= 10; pk++) {
        var pf = pk / 10;
        var phy = y - clPeak * Math.sin(Math.PI * Math.pow(pf, 0.62));
        clHump.push([x + clPk * pf, phy + Math.sin(pk * 2.1 + (z.seed || 3)) * z.h * 0.012]);
      }
      // 山包右肩收在沿口上：再往外伸一段会在地面上留一个黑方块（山体尾巴与
      // 参差的沿口对不齐），实拍比硬直边更难看。收在沿口就行。

      var clRock = c.createLinearGradient(x, 0, x + clPk, 0);
      clRock.addColorStop(0, 'rgba(114,110,102,1)');
      clRock.addColorStop(0.52, 'rgba(76,74,68,1)');
      clRock.addColorStop(1, 'rgba(46,45,42,1)');
      c.fillStyle = clRock;
      c.beginPath();
      c.moveTo(clHump[0][0], y + z.h * 0.02);
      for (var ph = 0; ph < clHump.length; ph++) c.lineTo(clHump[ph][0], clHump[ph][1]);
      c.lineTo(clHump[clHump.length - 1][0], y + z.h * 0.02);
      c.closePath(); c.fill();
      // 山脊的亮边：贴着轮廓压一条（只用一道，宽 1.8，别糊成一片白）
      c.globalAlpha = 0.36;
      c.strokeStyle = 'rgba(232,222,198,.95)';
      c.lineWidth = 1.9;
      c.beginPath();
      for (var pk2 = 1; pk2 < clHump.length - 1; pk2++) {
        if (pk2 === 1) c.moveTo(clHump[pk2][0], clHump[pk2][1] + 1);
        else c.lineTo(clHump[pk2][0], clHump[pk2][1] + 1);
      }
      c.stroke();
      // 石头的面：把峰的右半块压暗（边界就用山包自己的轮廓 —— 手画的折线会
      // 一头戳出石头、斜斜地划到海面上去，实拍是两道横在海上的划痕）
      var clPeakAt = 0;
      for (var pf2 = 0; pf2 < clHump.length; pf2++) {
        if (clHump[pf2][1] < clHump[clPeakAt][1]) clPeakAt = pf2;
      }
      c.globalAlpha = 0.24;
      c.fillStyle = 'rgba(10,9,9,.95)';
      c.beginPath();
      c.moveTo(clHump[clPeakAt][0], clHump[clPeakAt][1]);
      for (var pf3 = clPeakAt; pf3 < clHump.length; pf3++) c.lineTo(clHump[pf3][0], clHump[pf3][1]);
      c.lineTo(clHump[clHump.length - 1][0], y + z.h * 0.02);
      c.lineTo(clHump[clPeakAt][0], y + z.h * 0.02);
      c.closePath(); c.fill();
      // 山脚接线：石头坐在地上那道暗，不然山包是「贴」上去的
      c.globalAlpha = 0.40;
      c.strokeStyle = 'rgba(14,13,12,.95)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x, y + z.h * 0.02);
      c.lineTo(x + clPk, y + z.h * 0.02);
      c.stroke();
      // 崖顶石地：远沿参差，往下越靠前越暗（近处背光）。
      // 色偏要压冷一点：暖褐一律读成「干土坡」，海崖是灰岩。
      c.globalAlpha = 1;
      var clG = c.createLinearGradient(0, y, 0, y + z.h);
      clG.addColorStop(0, 'rgba(120,116,106,1)');
      clG.addColorStop(0.18, 'rgba(102,99,91,1)');
      clG.addColorStop(0.58, 'rgba(74,72,66,1)');
      clG.addColorStop(1, 'rgba(44,43,40,1)');
      c.fillStyle = clG;
      c.beginPath();
      c.moveTo(clLip[0][0], clLip[0][1]);
      for (var cli = 1; cli < clLip.length; cli++) c.lineTo(clLip[cli][0], clLip[cli][1]);
      c.lineTo(x + z.w, y + z.h);
      c.lineTo(x, y + z.h);
      c.closePath(); c.fill();
      // 沿口：先压一道暗（断口的厚度），再压一道亮（被天光照着的石灰边）
      c.globalAlpha = 0.34;
      c.strokeStyle = 'rgba(20,19,18,.95)';
      c.lineWidth = 3.2;
      c.beginPath();
      for (var clj = 0; clj < clLip.length; clj++) {
        if (clj === 0) c.moveTo(clLip[clj][0], clLip[clj][1] + 2.6);
        else c.lineTo(clLip[clj][0], clLip[clj][1] + 2.6);
      }
      c.stroke();
      c.globalAlpha = 0.46;
      c.strokeStyle = 'rgba(246,240,220,.95)';
      c.lineWidth = 1.8;
      c.beginPath();
      for (var clk = 0; clk < clLip.length; clk++) {
        if (clk === 0) c.moveTo(clLip[clk][0], clLip[clk][1] - 0.6);
        else c.lineTo(clLip[clk][0], clLip[clk][1] - 0.6);
      }
      c.stroke();
      // 台面：石缝 + 碎石 + 沿口的枯草（只有一片平滑的灰，读成「地板」；
      // 但石缝别画成一排等距竖线 —— 六道通长竖线实拍读成「爪痕」）
      c.globalAlpha = 0.14;
      c.strokeStyle = 'rgba(26,24,22,.95)';
      c.lineWidth = 1.2;
      for (var ck = 0; ck < 4; ck++) {
        var ckx = x + z.w * (0.08 + ck * 0.24);
        var cky = y + z.h * (0.16 + (ck % 2) * 0.10);
        c.beginPath();
        c.moveTo(ckx, cky);
        c.quadraticCurveTo(ckx + 26, cky + z.h * 0.03, ckx + 58, cky + z.h * 0.055);
        c.stroke();
      }
      c.globalAlpha = 0.32;
      c.fillStyle = 'rgba(66,60,52,.95)';
      for (var cg2 = 0; cg2 < 16; cg2++) {
        var cgx = x + z.w * (((cg2 * 41) % 89) / 89);
        var cgy = y + z.h * (0.10 + (((cg2 * 67) % 71) / 71) * 0.66);
        c.beginPath();
        c.moveTo(cgx - 3, cgy + 1.4); c.lineTo(cgx + 0.4, cgy - 2.2); c.lineTo(cgx + 3.2, cgy + 1.8);
        c.closePath(); c.fill();
      }
      // 沿口的枯草：海风大，草一律往右倒；贴着断口长，顺带把「到这儿就断了」讲清楚
      c.globalAlpha = 0.60;
      c.strokeStyle = 'rgba(112,106,72,.95)';
      c.lineWidth = 1.3;
      for (var cw = 0; cw < 18; cw++) {
        var cwf = ((cw * 29) % 97) / 97;
        var cwx = x + z.w * cwf;
        var cwy = clLip[Math.min(clLip.length - 1, Math.round(cwf * clN))][1] + 4;
        for (var cb2 = 0; cb2 < 4; cb2++) {
          c.beginPath();
          c.moveTo(cwx, cwy);
          c.quadraticCurveTo(cwx + 4 + cb2 * 1.8, cwy - 9 - cb2 * 2.6, cwx + 12 + cb2 * 4.2, cwy - 16 - cb2 * 3.6);
          c.stroke();
        }
      }
      // 日头在右上，崖沿这一带该是被晒着的：只铺沿口往里一小段，越往下越收。
      // 没有这层光，整片地面是一块死灰，人像站在水泥地上。
      c.globalAlpha = 0.12;
      var clSun = c.createLinearGradient(0, y - 6, 0, y + z.h * 0.46);
      clSun.addColorStop(0, 'rgba(255,248,220,1)');
      clSun.addColorStop(0.45, 'rgba(255,244,208,.45)');
      clSun.addColorStop(1, 'rgba(255,244,208,0)');
      c.fillStyle = clSun;
      c.fillRect(x, y - 6, z.w, z.h * 0.46);
    } else if (z.kind === 'sunhole') {
      // 圆形洞口 + 洞外的天光（ch364「那是一块巨大的山石，堵住了圆形出口」）。
      // lit 从 0 到 1：堵着石头时只有洞口缝里漏出来的一圈白光，石头一劈开就炸满整屏。
      // 一坑：把洞口画成一个亮圆，读成「墙上挂了一面白盘子」——
      // 光必须「溢出来」：洞缘要有参差的岩口、内侧压一圈暗（进深），
      // 外面再叠几道光柱和地上的一摊亮斑，才叫「光从洞口灌进来」。
      var shR = Math.min(z.w, z.h) * 0.5;
      var shCX = x + z.w * 0.5, shCY = y + z.h * 0.5;
      var shLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1.6);
      var shRh = z.w * 0.5, shRv = z.h * 0.5;
      // 岩口轮廓：带起伏的一圈（种子固定，每帧不能抖）。
      // 点不能太少：16 点配 9px 粗边，实拍读成一枚「齿轮」，24 点才开始像凿出来的口。
      var shN = 24, shPts = [];
      for (var shi = 0; shi < shN; shi++) {
        var sha = shi / shN * 6.283;
        var shr = 1 + Math.sin(shi * 2.3 + (z.seed || 4)) * 0.055
                    + Math.sin(shi * 1.07 + (z.seed || 4) * 2) * 0.035;
        shPts.push([shCX + Math.cos(sha) * shRh * shr, shCY + Math.sin(sha) * shRv * shr]);
      }
      // 洞外：一片近白的日光
      c.globalAlpha = 1;
      var shSky = c.createLinearGradient(0, shCY - shRv, 0, shCY + shRv);
      shSky.addColorStop(0, 'rgba(255,255,248,1)');
      shSky.addColorStop(0.50, 'rgba(255,253,238,1)');
      shSky.addColorStop(1, 'rgba(246,240,214,1)');
      c.fillStyle = shSky;
      c.beginPath();
      c.moveTo(shPts[0][0], shPts[0][1]);
      for (var shp2 = 1; shp2 < shN; shp2++) c.lineTo(shPts[shp2][0], shPts[shp2][1]);
      c.closePath(); c.fill();
      // 进深：贴内缘一圈暗，天才在「外头、有距离」
      var shIn = c.createRadialGradient(shCX, shCY, shR * 0.42, shCX, shCY, shR * 0.98);
      shIn.addColorStop(0, 'rgba(30,28,26,0)');
      shIn.addColorStop(1, 'rgba(24,22,20,' + (0.52 * Math.min(1, shLit * 1.4)) + ')');
      c.fillStyle = shIn;
      c.beginPath();
      c.moveTo(shPts[0][0], shPts[0][1]);
      for (var shp3 = 1; shp3 < shN; shp3++) c.lineTo(shPts[shp3][0], shPts[shp3][1]);
      c.closePath(); c.fill();
      // 岩口：厚暗边（岩石的厚度）。破口是「凿」出来的，齿要小、要密，边不能太粗。
      c.strokeStyle = 'rgba(14,13,14,1)';
      c.lineWidth = 6.5;
      c.beginPath();
      c.moveTo(shPts[0][0], shPts[0][1]);
      for (var shp4 = 1; shp4 < shN; shp4++) c.lineTo(shPts[shp4][0], shPts[shp4][1]);
      c.closePath(); c.stroke();
      // 光柱：从洞口往右下斜灌。叠加混合，否则是一根灰柱。
      var shPrev = c.globalCompositeOperation;
      c.globalCompositeOperation = 'lighter';
      var shBands = [1.00, 0.84, 0.68, 0.52, 0.36];
      for (var shb = 0; shb < shBands.length; shb++) {
        var shbW = shBands[shb];
        c.globalAlpha = 0.085 * clamp(shLit, 0, 1);
        var shBeam = c.createLinearGradient(0, shCY - shRv * 0.4, 0, y + z.h * 1.9);
        shBeam.addColorStop(0, 'rgba(255,252,226,.78)');
        shBeam.addColorStop(0.55, 'rgba(252,246,214,.46)');
        shBeam.addColorStop(1, 'rgba(248,238,200,0)');
        c.fillStyle = shBeam;
        c.beginPath();
        c.moveTo(shCX - shRh * 0.52 * shbW, shCY - shRv * 0.30 * shbW);
        c.lineTo(shCX + shRh * 0.46 * shbW, shCY - shRv * 0.24 * shbW);
        c.lineTo(shCX + shRh * 0.98 * shbW, y + z.h * 1.9);
        c.lineTo(shCX - shRh * 0.30 * shbW, y + z.h * 1.9);
        c.closePath(); c.fill();
      }
      // 地上的亮斑：把画布按扁率缩一下再画正圆渐变（见 skylight 的同一条坑）
      var shPoolRx = z.w * 0.78, shPoolRy = z.h * 0.085;
      c.save();
      c.translate(shCX + z.w * 0.10, y + z.h * 1.88);
      c.scale(1, shPoolRy / shPoolRx);
      c.globalAlpha = 0.42 * clamp(shLit, 0, 1);
      var shPool = c.createRadialGradient(0, 0, 2, 0, 0, shPoolRx);
      shPool.addColorStop(0, 'rgba(255,250,224,1)');
      shPool.addColorStop(0.40, 'rgba(252,242,200,.54)');
      shPool.addColorStop(1, 'rgba(250,238,196,0)');
      c.fillStyle = shPool;
      c.beginPath(); c.arc(0, 0, shPoolRx, 0, 6.283); c.fill();
      c.restore();
      c.globalCompositeOperation = shPrev;
      // 洞口缝里漏出来的那圈光：石头堵着时全靠它，人才知道外面是白天。
      // 不能描细边（描粗是一圈白边框 = 镶银边镜子；描细又被后面盖上去的巨石吞没）。
      // 正解：在洞口边缘「外」画一圈实体亮环（0.86~1.42 半径），不透明、近纯白 ——
      // 巨石（比洞口大）盖上去后，它四周自然露出这圈白光，读成「石头卡在一个亮口上」。
      // lighter 半透明晕会被洞壁的暗色吞掉（实拍：只剩一圈模糊灰晕，看不出光）。
      if (shLit < 0.9) {
        c.globalCompositeOperation = shPrev;
        c.globalAlpha = 1;
        var shRimA = (0.9 - shLit) * 0.92;
        var shRim = c.createRadialGradient(shCX, shCY, shR * 0.84, shCX, shCY, shR * 1.38);
        shRim.addColorStop(0, 'rgba(255,253,230,' + shRimA + ')');
        shRim.addColorStop(0.40, 'rgba(255,250,214,' + (shRimA * 0.82) + ')');
        shRim.addColorStop(1, 'rgba(255,246,200,0)');
        c.fillStyle = shRim;
        c.beginPath(); c.arc(shCX, shCY, shR * 1.38, 0, 6.283); c.fill();
      }
    } else if (z.kind === 'boulder') {
      // 堵住出口的巨石（ch364「那是一块巨大的山石，堵住了圆形出口」）。
      // 一坑：轮廓半径只抖 ±10% 再按椭圆连曲线 → 画出来是一颗「胶囊 / 药丸」，
      // 抹平了棱角就不叫石头。石头是靠「面」认出来的：点数少（9 点）、半径抖得狠
      // （0.78~1.00）、顶点之间一律直线，再按「朝左上的面亮、朝右下的面暗」逐面填色，
      // 一块有体积的岩块就出来了，一根描边线都不用。
      var boN = 11, boPts = [];
      for (var bi = 0; bi < boN; bi++) {
        // 角度也要抖：等分角度 + 只抖半径，11 个点连起来仍旧是一个正多边形，
        // 实拍读成「一块磨圆的石饼」。只有角与半径一起乱，轮廓才有凹有凸。
        var ba = (bi + (Math.sin(bi * 3.7 + (z.seed || 6)) * 0.34)) / boN * 6.283 - 0.42;
        var br = 0.74 + Math.abs(Math.sin(bi * 2.31 + (z.seed || 6))) * 0.26;
        boPts.push([x + z.w * 0.5 + Math.cos(ba) * z.w * 0.5 * br,
                    y + z.h * 0.5 + Math.sin(ba) * z.h * 0.5 * br]);
      }
      var boCx = x + z.w * 0.5, boCy = y + z.h * 0.5;
      // 石头的投影：它挡在洞口前面，身后那圈光被它压掉一块，不然石头是「贴」上去的
      // （露天场景阴影给淡一点：地面本来就暗，0.42 压下去石头成了地上的一个坑）
      c.globalAlpha = z.shadowA == null ? 0.42 : +z.shadowA;
      c.fillStyle = 'rgba(12,11,10,.95)';
      c.beginPath();
      c.ellipse(boCx + z.w * 0.06, boCy + z.h * 0.07, z.w * 0.54, z.h * 0.50, 0, 0, 6.283);
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = z.pale ? 'rgba(118,111,99,1)' : 'rgba(96,88,76,1)';
      c.beginPath();
      c.moveTo(boPts[0][0], boPts[0][1]);
      for (var bp2 = 1; bp2 < boN; bp2++) c.lineTo(boPts[bp2][0], boPts[bp2][1]);
      c.closePath(); c.fill();
      // 逐面明暗：法线大致朝左上的是受光面，朝右下的是背光面
      for (var bf = 0; bf < boN; bf++) {
        var bp0 = boPts[bf], bp1 = boPts[(bf + 1) % boN];
        var bmx = (bp0[0] + bp1[0]) * 0.5 - boCx;
        var bmy = (bp0[1] + bp1[1]) * 0.5 - boCy;
        var blit = (-bmx * 0.55 - bmy) / (z.h * 0.5 + 1);
        c.globalAlpha = blit > 0 ? 0.06 + blit * 0.30 : 0.06 + (-blit) * 0.30;
        c.fillStyle = blit > 0 ? 'rgba(232,220,196,.95)' : 'rgba(10,9,9,.95)';
        c.beginPath();
        c.moveTo(boCx, boCy);
        c.lineTo(bp0[0], bp0[1]);
        c.lineTo(bp1[0], bp1[1]);
        c.closePath(); c.fill();
      }
      // 下缘的天光回边：石头背着一个亮口，它的下缘该被身后的光勾亮一圈，
      // 这既是体积感，也把「外面是白天」讲出来（否则石头和洞壁同色，糊成一片）。
      c.globalAlpha = 0.46;
      c.strokeStyle = 'rgba(255,248,214,.95)';
      c.lineWidth = 2.2;
      for (var be = 0; be < boN; be++) {
        var bep0 = boPts[be], bep1 = boPts[(be + 1) % boN];
        var bemy = (bep0[1] + bep1[1]) * 0.5 - boCy;
        if (bemy < z.h * 0.08) continue;            // 只描法线朝下（朝光口）的那几段
        c.beginPath(); c.moveTo(bep0[0], bep0[1]); c.lineTo(bep1[0], bep1[1]); c.stroke();
      }
      // 裂：两三道斜着切过石面的暗纹（横纹会把它画成一只木桶）
      c.globalAlpha = 0.30;
      c.strokeStyle = 'rgba(14,13,12,.95)';
      c.lineWidth = 1.6;
      for (var bcr = 0; bcr < 3; bcr++) {
        var bcx0 = boCx + (bcr - 1) * z.w * 0.16;
        c.beginPath();
        c.moveTo(bcx0 - z.w * 0.10, boCy - z.h * 0.30);
        c.lineTo(bcx0 + z.w * 0.16, boCy + z.h * 0.26);
        c.stroke();
      }
      // 外轮廓：不描边（洞窟里描近黑边，衬在洞口白光上反成浅色贴纸边；
      // 描浅色受光沿，就是一圈「银边」）。石头靠两样和洞壁区分：
      // ① 底部压一道与洞壁同色的落地影（石头「坐」在岩壁上，不是浮着）；
      // ② 逐面明暗本身已经勾出了棱，再描就是画蛇添足。
      c.globalAlpha = 0.5;
      c.fillStyle = 'rgba(12,11,12,.95)';
      c.beginPath();
      c.moveTo(boPts[0][0], boPts[0][1]);
      for (var be2 = 1; be2 < boN; be2++) c.lineTo(boPts[be2][0], boPts[be2][1]);
      c.closePath();
      c.save();
      c.clip();
      c.fillRect(boCx - z.w * 0.62, boCy + z.h * 0.06, z.w * 1.24, z.h * 0.62);
      c.restore();
    } else if (z.kind === 'boat') {
      // 顾家巨舟（ch365「长达数丈的巨鱼」「船体竟然没有一根桅杆和一条船帆，
      // 而在船头处，有十几只…巨大鱼类，在拉着此船飞驰前进」）。
      // 这艘船的形状本身就是剧情：**绝不画桅杆、绝不画帆** —— 画了就与原著相反
      // （旧台词「一道巨帆从海面驶来」正是这么写错的）。
      // 三件东西撑起「巨舟」：翘起来的船首（鱼在拉它）、两层的舱楼与一排小窗、
      // 船首底下的白浪。拖鱼与缆绳单算：鱼在前、绳绷直，才读得出谁拉着谁。
      var boW = z.w, boH = z.h;
      var boBowL = z.bow !== 'right';
      var boPx = function (f) { return boBowL ? x + boW * f : x + boW * (1 - f); };
      var boGun = y + boH * 0.40;            // 舷缘（甲板面）所在的高度
      // 船体：一坑是「舷缘一条横线 + 底下一道弧」，画出来是一只浴缸 / 一条渡船。
      // 海船的辨识点是**舷弧**（sheer）—— 船首高高翘起、中段沉下去、船尾再抬一点，
      // 再加一条深色水线。三样齐了才有「巨舟」的分量。
      c.globalAlpha = 1;
      var boHull = c.createLinearGradient(0, boGun - boH * 0.48, 0, boGun + boH * 0.58);
      boHull.addColorStop(0, 'rgba(112,84,56,1)');
      boHull.addColorStop(0.42, 'rgba(76,56,37,1)');
      boHull.addColorStop(1, 'rgba(34,25,17,1)');
      c.fillStyle = boHull;
      c.beginPath();
      c.moveTo(boPx(0.00), boGun - boH * 0.48);                       // 船首尖（高翘）
      c.quadraticCurveTo(boPx(0.06), boGun - boH * 0.22, boPx(0.13), boGun - boH * 0.06);
      c.lineTo(boPx(0.30), boGun + boH * 0.00);                       // 舷弧最低处
      c.lineTo(boPx(0.76), boGun - boH * 0.01);
      c.lineTo(boPx(0.94), boGun - boH * 0.05);
      // 船尾要是一块平的尾封板，不是一个尖：f=1.00 与 f=0.99 之间跨 0.46h，
      // 收出来是一根竖着的刃（实拍读成「船尾挂了一把镰刀」）
      c.lineTo(boPx(1.00), boGun - boH * 0.11);                       // 尾楼角
      c.lineTo(boPx(1.00), boGun + boH * 0.30);                       // 尾封板
      c.quadraticCurveTo(boPx(0.62), boGun + boH * 0.60, boPx(0.09), boGun + boH * 0.44);
      c.closePath(); c.fill();
      // 舷缘的亮木条：一道通长的受光边，船才有「边」
      c.globalAlpha = 0.32;
      c.strokeStyle = 'rgba(216,186,140,.95)';
      c.lineWidth = 2.8;
      c.beginPath();
      c.moveTo(boPx(0.02), boGun - boH * 0.30);
      c.quadraticCurveTo(boPx(0.07), boGun - boH * 0.16, boPx(0.14), boGun - boH * 0.055);
      c.lineTo(boPx(0.30), boGun - boH * 0.004);
      c.lineTo(boPx(0.76), boGun - boH * 0.014);
      c.lineTo(boPx(0.94), boGun - boH * 0.054);
      c.stroke();
      // 水线：船身没在水里的那一段压深（没有它，船像搁在蓝纸上的模型）
      c.globalAlpha = 0.42;
      c.fillStyle = 'rgba(24,20,16,.95)';
      c.beginPath();
      c.moveTo(boPx(0.10), boGun + boH * 0.22);
      c.quadraticCurveTo(boPx(0.60), boGun + boH * 0.32, boPx(0.99), boGun + boH * 0.16);
      c.lineTo(boPx(0.99), boGun + boH * 0.31);
      c.quadraticCurveTo(boPx(0.62), boGun + boH * 0.61, boPx(0.09), boGun + boH * 0.45);
      c.closePath(); c.fill();
      // 船身的板缝：顺着舷弧走，不是横平竖直线
      c.globalAlpha = 0.16;
      c.strokeStyle = 'rgba(22,16,12,.95)';
      c.lineWidth = 1.3;
      for (var bh = 0; bh < 3; bh++) {
        var bho = 0.10 + bh * 0.12;
        c.beginPath();
        c.moveTo(boPx(0.09), boGun + boH * bho);
        c.quadraticCurveTo(boPx(0.60), boGun + boH * (bho + 0.10), boPx(0.98), boGun + boH * (bho - 0.02));
        c.stroke();
      }
      // 舱楼：两层，一排排小窗（「船舱内四通八达」是全船最显眼的体量）
      var boCabY = boGun - boH * 0.38;
      c.globalAlpha = 0.98;
      var boCab = c.createLinearGradient(0, boCabY, 0, boGun);
      boCab.addColorStop(0, 'rgba(102,78,52,1)');
      boCab.addColorStop(1, 'rgba(62,46,30,1)');
      c.fillStyle = boCab;
      c.fillRect(boPx(0.24), boCabY, Math.abs(boPx(0.96) - boPx(0.24)), boGun - boCabY);
      // 立柱：窗与窗之间要有木柱，否则一排黑方格读成「集装箱的开口」
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(36,26,16,.95)';
      for (var bcol = 0; bcol < 8; bcol++) {
        c.fillRect(boPx(0.255 + bcol * 0.089), boCabY, Math.max(2, boW * 0.006), boGun - boCabY);
      }
      // 檐口：一道出挑的横木（屋顶压边，防止舱楼读成一块方箱子）
      c.globalAlpha = 0.92;
      c.fillStyle = 'rgba(38,28,18,1)';
      c.fillRect(boPx(0.21), boCabY - boH * 0.045, Math.abs(boPx(0.99) - boPx(0.21)), boH * 0.05);
      c.globalAlpha = 0.28;
      c.strokeStyle = 'rgba(222,198,156,.95)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(boPx(0.21), boCabY - boH * 0.048);
      c.lineTo(boPx(0.99), boCabY - boH * 0.048);
      c.stroke();
      // 两层窗：上面一排小、下面一排大
      for (var br2 = 0; br2 < 2; br2++) {
        var bwRowY = boCabY + boH * (0.055 + br2 * 0.135);
        var bwH = boH * (0.055 + br2 * 0.020);
        for (var bw = 0; bw < 7; bw++) {
          var bwf = 0.285 + bw * 0.093;
          var bwX = boPx(bwf);
          var bwW = boW * (0.038 + br2 * 0.010);
          c.globalAlpha = 0.86;
          c.fillStyle = 'rgba(28,24,20,.95)';
          c.fillRect(bwX - bwW * 0.5, bwRowY, bwW, bwH);
          // 窗里透出的灯色：舱里住着人
          c.globalAlpha = 0.34;
          c.fillStyle = 'rgba(246,196,110,.95)';
          c.fillRect(bwX - bwW * 0.5 + 1, bwRowY + 1, bwW - 2, Math.max(1, bwH * 0.42));
        }
      }
      // 舱顶的一支小旗：认得出是「顾家的船」，又不是桅杆（杆只有半人高）
      var boFlX = boPx(0.52), boFlY = boCabY - boH * 0.045;
      c.globalAlpha = 0.9;
      c.strokeStyle = 'rgba(40,30,20,.95)';
      c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(boFlX, boFlY); c.lineTo(boFlX, boFlY - boH * 0.12); c.stroke();
      c.globalAlpha = 0.62;
      c.fillStyle = 'rgba(176,60,52,.95)';
      c.beginPath();
      c.moveTo(boFlX, boFlY - boH * 0.12);
      c.lineTo(boFlX + boW * 0.075, boFlY - boH * 0.095);
      c.lineTo(boFlX, boFlY - boH * 0.062);
      c.closePath(); c.fill();
      // 拖鱼与缆绳：鱼在船首前头的水里，绳从船首尖拉过去，必须绷直
      var boTow = z.tow == null ? 3 : Math.round(z.tow);
      var boWaterY = boGun + boH * 0.46;               // 吃水线：鱼得在水里，不能在船舷上
      for (var bt = 0; bt < boTow; bt++) {
        // 间距要大于鱼身长（0.176 个船宽）：挨太近三两条就叠成一堆石头
        var btX = boPx(-0.05 - bt * 0.19);             // 越靠后的鱼离船首越远
        var btY = boWaterY + boH * (0.05 + (bt % 2) * 0.045);
        // 绳
        c.globalAlpha = 0.44;
        c.strokeStyle = 'rgba(226,206,168,.95)';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(boPx(0.015), boGun + boH * 0.02);
        c.quadraticCurveTo((boPx(0.015) + btX) * 0.5, btY - boH * 0.10, btX, btY - boH * 0.01);
        c.stroke();
        // 鱼身：头大、口里满排尖牙、尾鳍摆动
        var btDir = boBowL ? -1 : 1;
        c.globalAlpha = 0.92;
        c.fillStyle = 'rgba(74,86,96,.95)';
        c.beginPath();
        c.moveTo(btX, btY - boH * 0.052);
        c.quadraticCurveTo(btX + btDir * boW * 0.086, btY - boH * 0.086,
                           btX + btDir * boW * 0.176, btY + boH * 0.006);
        c.quadraticCurveTo(btX + btDir * boW * 0.084, btY + boH * 0.066, btX, btY + boH * 0.044);
        c.closePath(); c.fill();
        // 腹线：一道浅色的肚子，鱼才有正反（全暗一块读成石头）
        c.globalAlpha = 0.40;
        c.strokeStyle = 'rgba(196,212,222,.95)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(btX + btDir * boW * 0.020, btY + boH * 0.030);
        c.quadraticCurveTo(btX + btDir * boW * 0.090, btY + boH * 0.050,
                           btX + btDir * boW * 0.160, btY + boH * 0.014);
        c.stroke();
        // 尾鳍
        c.beginPath();
        c.moveTo(btX, btY - boH * 0.006);
        c.lineTo(btX - btDir * boW * 0.040, btY - boH * 0.040);
        c.lineTo(btX - btDir * boW * 0.030, btY + boH * 0.034);
        c.closePath(); c.fill();
        // 口与牙
        c.globalAlpha = 0.72;
        c.strokeStyle = 'rgba(244,246,242,.95)';
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(btX + btDir * boW * 0.170, btY - boH * 0.008);
        c.lineTo(btX + btDir * boW * 0.100, btY + boH * 0.018);
        c.stroke();
        c.globalAlpha = 0.9;
        c.fillStyle = 'rgba(255,255,250,.95)';
        for (var btz = 0; btz < 3; btz++) {
          var btfx = btX + btDir * boW * (0.164 - btz * 0.020);
          var btfy = btY - boH * 0.007 + boH * 0.007 * btz;
          c.beginPath();
          c.moveTo(btfx, btfy); c.lineTo(btfx - btDir * 2.2, btfy + 3.2); c.lineTo(btfx + btDir * 1.2, btfy + 1.4);
          c.closePath(); c.fill();
        }
      }
      // 船首的白浪：船在走，鱼在拉，浪是唯一动起来的东西
      c.globalAlpha = 0.62;
      c.fillStyle = 'rgba(240,248,248,.95)';
      c.beginPath();
      c.ellipse(boPx(0.02), boWaterY + boH * 0.055, boW * 0.055, boH * 0.026, 0, 0, 6.283);
      c.fill();
      c.globalAlpha = 0.34;
      for (var bw2 = 0; bw2 < 4; bw2++) {
        c.beginPath();
        c.ellipse(boPx(0.16 + bw2 * 0.13), boWaterY + boH * (0.075 + (bw2 % 2) * 0.02),
                  boW * 0.070, boH * 0.018, 0, 0, 6.283);
        c.fill();
      }
      // 船尾的浪迹：往船尾方向拉长的一条
      c.globalAlpha = 0.30;
      c.beginPath();
      c.ellipse(boPx(1.06), boWaterY + boH * 0.085, boW * 0.10, boH * 0.022, 0, 0, 6.283);
      c.fill();
    } else if (z.kind === 'tribulation') {
      // 结丹天劫异象（ch386「一大片黑压压的乌云…银色闪电，震耳欲聋的惊雷，如狂蛇般乱舞。
      // 四面八方的天地灵气以荒山为中心，开始旋转长鸣着…形成了一个直径数里的巨大漩涡」；
      // 「一声清亮的凤鸣声后，就彻底崩散了开来…隐隐映出了五色的霞光」）。
      // 这是「天」不是「地」：整块填在画面上半的云层 + 云下转动的灵气漩涡 + 乱舞的银雷。
      // lit（0~1）控制异象强度：lit=0 是万里无云的碧空，lit 推到 1 才「风云色变」——
      // 戏里先晴天再慢慢聚雷，最后霞光一炸又回到晴天，全由 zone 的 lit 一步推进。
      // 一坑：乌云画成一块纯黑矩形会读成「一块黑板压在山上」—— 云要有参差的下缘、
      // 由外向内越来越黑、边缘翻着受光的亮边，才像「黑压压地罩下来」。
      var trLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var trCX = x + z.w * 0.5;
      var trTop = y;
      var trCloud = y + z.h * 0.34;      // 云底的高度（漩涡从这里往下旋）
      // 碧空底色：异象来之前是「万里无云」，来了以后也被云和霞光压着，只在边缘露一点
      c.globalAlpha = 1;
      var trSky = c.createLinearGradient(0, y, 0, y + z.h);
      trSky.addColorStop(0, 'rgba(120,168,204,1)');
      trSky.addColorStop(0.55, 'rgba(172,204,222,1)');
      trSky.addColorStop(1, 'rgba(224,234,232,1)');
      c.fillStyle = trSky;
      c.fillRect(x, y, z.w, z.h);
      // 乌云：一层层叠上去，由外向内加深。云底参差（种子固定）。
      var trN = 16, trLip = [];
      for (var ti = 0; ti <= trN; ti++) {
        var tjag = Math.abs(Math.sin(ti * 1.9 + (z.seed || 5))) * 0.5
                 + Math.abs(Math.sin(ti * 0.63 + (z.seed || 5) * 2)) * 0.5;
        trLip.push([x + z.w * ti / trN, trCloud + tjag * z.h * 0.14]);
      }
      c.globalAlpha = 0.30 + trLit * 0.70;
      var trCloudG = c.createLinearGradient(0, trTop, 0, trCloud);
      trCloudG.addColorStop(0, 'rgba(22,22,30,1)');
      trCloudG.addColorStop(0.55, 'rgba(34,32,42,1)');
      trCloudG.addColorStop(1, 'rgba(56,50,60,1)');
      c.fillStyle = trCloudG;
      c.beginPath();
      c.moveTo(x, trTop); c.lineTo(x + z.w, trTop);
      for (var tj = trLip.length - 1; tj >= 0; tj--) c.lineTo(trLip[tj][0], trLip[tj][1]);
      c.closePath(); c.fill();
      // 云底受光的亮边：压在参差下缘，云才「翻着白」
      c.globalAlpha = (0.20 + trLit * 0.30);
      c.strokeStyle = 'rgba(214,214,226,.9)';
      c.lineWidth = 1.6;
      c.beginPath();
      for (var tk = 0; tk < trLip.length; tk++) {
        if (tk === 0) c.moveTo(trLip[tk][0], trLip[tk][1]);
        else c.lineTo(trLip[tk][0], trLip[tk][1]);
      }
      c.stroke();
      c.lineWidth = 1.2;
      // 灵气漩涡：云下中心一个旋转的漏斗，几道螺旋弧往下收。lighter 叠加，alpha 乘 lit。
      var trPrev = c.globalCompositeOperation;
      c.globalCompositeOperation = 'lighter';
      var trSpin = 0.28 + trLit * 0.72;
      var trClk = P.clock || 0;
      for (var ts = 0; ts < 4; ts++) {
        var tsa = trClk * 0.7 + ts * 1.57;
        c.globalAlpha = (0.10 + 0.06 * ts) * trLit;
        c.strokeStyle = 'rgba(196,222,236,.95)';
        c.lineWidth = 2.0 - ts * 0.3;
        c.beginPath();
        var trR0 = z.w * 0.06, trR1 = z.w * (0.34 - ts * 0.05);
        c.moveTo(trCX + Math.cos(tsa) * trR0, trCloud + Math.sin(tsa) * trR0 * 0.35);
        c.quadraticCurveTo(
          trCX + Math.cos(tsa + 0.8) * trR1 * 0.6, trCloud + trR1 * 0.30,
          trCX + Math.cos(tsa + 1.5) * trR1, trCloud + trR1 * 0.82);
        c.stroke();
      }
      // 银雷：云底到地面的几道乱舞折线，只在异象最盛时亮
      var trRng = function (s2) { return Math.abs(Math.sin(s2 * 12.9898) * 43758.5453) % 1; };
      c.lineWidth = 1.4;
      for (var tl = 0; tl < 5; tl++) {
        var tlx = trCX + (trRng(tl * 7 + 3) - 0.5) * z.w * 0.8;
        var tly = trCloud + trRng(tl * 13 + 1) * z.h * 0.1;
        var flick = 0.5 + 0.5 * Math.sin(trClk * 9 + tl * 2.4);
        c.globalAlpha = (0.35 + 0.45 * flick) * trLit;
        c.strokeStyle = 'rgba(226,236,248,.95)';
        c.beginPath();
        c.moveTo(tlx, tly);
        var tlx2 = tlx + (trRng(tl * 5 + 2) - 0.5) * z.w * 0.16;
        var tly2 = tly + z.h * 0.30;
        c.lineTo(tlx2, tly2);
        c.lineTo(tlx2 + (trRng(tl * 9 + 4) - 0.5) * z.w * 0.10, tly2 + z.h * 0.22);
        c.stroke();
      }
      c.globalCompositeOperation = trPrev;
      // 五色霞光：异象收尾（lit 接近收束时由 step 单独控制）。此处只画「崩散后」的霞 ——
      // 一圈五色从漩涡中心往外晕，极淡，才「隐隐映出」。
      if (z.glow != null) {
        var trG = clamp(+z.glow, 0, 1);
        // 五色：青 / 赤 / 黄 / 白 / 紫。lighter 叠在亮天上会把颜色全洗成白，
        // 改用 source-over + 更饱和的色，一圈扇形排开才「五色可分」。
        var trW5 = ['rgba(64,186,176,.55)', 'rgba(214,84,70,.55)', 'rgba(230,178,60,.55)', 'rgba(240,240,236,.60)', 'rgba(140,118,184,.55)'];
        for (var tg = 0; tg < 5; tg++) {
          var gA = tg / 5 * 6.283 - 0.9;
          var gR = z.w * 0.20;
          var gx = trCX + Math.cos(gA) * gR;
          var gy = trCloud + z.h * 0.34 + Math.sin(gA) * gR * 0.5;
          c.globalAlpha = trG;
          c.fillStyle = trW5[tg];
          c.beginPath();
          c.ellipse(gx, gy, z.w * 0.13, z.h * 0.07, gA, 0, 6.283);
          c.fill();
        }
        c.globalAlpha = 1;
      }
    } else if (z.kind === 'flowertree') {
      // 药园里的花树（ch387「在某株粗壮的花树下，竟然悬挂着一颗光灿灿的银球」）。
      // 这棵树是「银球挂在哪」的定位物，必须立得住：粗干 + 一大片繁花树冠。
      // 一坑：树干画太细、树冠画太疏，读成「一根插在地上的扫帚」—— 花树要「繁」，
      // 树冠是一整团、压着许多深色的花点，才像一棵正在开花的树。
      var ftX = x + z.w * 0.5, ftBy = y + z.h;
      var ftH = z.h * 0.92;
      // 树干：一根略弯的粗干，下粗上细，带两道分杈
      c.globalAlpha = 0.9;
      c.strokeStyle = 'rgba(64,52,40,.95)';
      c.lineWidth = z.w * 0.11;
      c.beginPath();
      c.moveTo(ftX, ftBy);
      c.quadraticCurveTo(ftX + z.w * 0.06, ftBy - ftH * 0.55, ftX + z.w * 0.03, ftBy - ftH * 0.72);
      c.stroke();
      c.lineWidth = z.w * 0.05;
      c.beginPath();
      c.moveTo(ftX + z.w * 0.03, ftBy - ftH * 0.62);
      c.quadraticCurveTo(ftX + z.w * 0.16, ftBy - ftH * 0.70, ftX + z.w * 0.20, ftBy - ftH * 0.78);
      c.stroke();
      c.beginPath();
      c.moveTo(ftX + z.w * 0.02, ftBy - ftH * 0.50);
      c.quadraticCurveTo(ftX - z.w * 0.14, ftBy - ftH * 0.60, ftX - z.w * 0.18, ftBy - ftH * 0.68);
      c.stroke();
      c.lineWidth = 1.2;
      // 树冠：一整团繁花，浅粉底 + 深色花点
      var ftCrownY = ftBy - ftH;
      c.globalAlpha = 0.72;
      var ftC = c.createRadialGradient(ftX, ftCrownY + z.h * 0.10, 2, ftX, ftCrownY + z.h * 0.10, z.w * 0.52);
      ftC.addColorStop(0, 'rgba(232,204,200,1)');
      ftC.addColorStop(0.6, 'rgba(214,178,176,.85)');
      ftC.addColorStop(1, 'rgba(196,156,160,.55)');
      c.fillStyle = ftC;
      c.beginPath();
      c.ellipse(ftX, ftCrownY + z.h * 0.16, z.w * 0.52, z.h * 0.30, 0, 0, 6.283);
      c.fill();
      c.globalAlpha = 0.42;
      c.fillStyle = 'rgba(150,96,112,.95)';
      for (var fp = 0; fp < 22; fp++) {
        var fpa = (fp * 2.399) % 6.283;
        var fpr = Math.sqrt((fp * 1.7) % 1) * z.w * 0.44;
        c.beginPath();
        c.arc(ftX + Math.cos(fpa) * fpr, ftCrownY + z.h * 0.15 + Math.sin(fpa) * fpr * 0.55, 2.4 + (fp % 3), 0, 6.283);
        c.fill();
      }
    } else if (z.kind === 'silverball') {
      // 噬金虫银球（ch387「一颗光灿灿的银球…那种闪烁地妖异银光，实在是太惹眼了」；
      // 魔火一烤「刹那间就分裂成了点点银光，并发出了嗡嗡的响声」）。
      // lit 从 0 到 1：0 是聚成一团的银球，1 是炸开成一片银点（被魔火逼散）。
      // 一坑：只画一个银圆读成「一颗银弹珠」—— 妖异感来自「银光往外晕 + 表面密密的颗粒」。
      var svX = x + z.w * 0.5, svY = y + z.h * 0.5;
      var svR = Math.min(z.w, z.h) * 0.5;
      var svLit = clamp(z.lit == null ? 0 : +z.lit, 0, 1);
      var svClk = P.clock || 0;
      // 外晕：一圈银光，微微呼吸
      c.globalAlpha = 0.5 + 0.15 * Math.sin(svClk * 2.6);
      var svGlow = c.createRadialGradient(svX, svY, svR * 0.5, svX, svY, svR * 1.9);
      svGlow.addColorStop(0, 'rgba(224,232,240,.55)');
      svGlow.addColorStop(0.5, 'rgba(206,218,230,.28)');
      svGlow.addColorStop(1, 'rgba(196,210,226,0)');
      c.fillStyle = svGlow;
      c.beginPath(); c.arc(svX, svY, svR * 1.9, 0, 6.283); c.fill();
      if (svLit < 0.5) {
        // 聚成的银球：银白球体，表面一圈圈细颗粒 + 一块高光
        c.globalAlpha = 0.96;
        var svB = c.createRadialGradient(svX - svR * 0.3, svY - svR * 0.35, svR * 0.1, svX, svY, svR);
        svB.addColorStop(0, 'rgba(248,250,252,1)');
        svB.addColorStop(0.55, 'rgba(216,224,232,1)');
        svB.addColorStop(1, 'rgba(150,164,180,1)');
        c.fillStyle = svB;
        c.beginPath(); c.arc(svX, svY, svR, 0, 6.283); c.fill();
        // 颗粒：表面一圈密密的银点，才「群聚」
        c.globalAlpha = 0.5;
        c.fillStyle = 'rgba(168,182,196,.95)';
        for (var sg = 0; sg < 20; sg++) {
          var sga = (sg * 2.513) % 6.283;
          var sgr = svR * (0.55 + ((sg * 7) % 10) / 26);
          c.beginPath();
          c.arc(svX + Math.cos(sga) * sgr, svY + Math.sin(sga) * sgr * 0.92, 1.3 + (sg % 3) * 0.5, 0, 6.283);
          c.fill();
        }
        // 高光：左上一点白
        c.globalAlpha = 0.9;
        c.fillStyle = 'rgba(255,255,252,1)';
        c.beginPath();
        c.ellipse(svX - svR * 0.32, svY - svR * 0.38, svR * 0.18, svR * 0.12, -0.6, 0, 6.283);
        c.fill();
      } else {
        // 炸开的银点：一颗颗黄豆大的银虫散开，往外飘
        var svN = 16;
        for (var se = 0; se < svN; se++) {
          var sea2 = (se * 2.19) % 6.283;
          var ser = svR * (0.6 + svLit * 1.1 + ((se * 5) % 7) * 0.09);
          var sex = svX + Math.cos(sea2) * ser + Math.sin(svClk * 3 + se) * 3;
          var sey = svY + Math.sin(sea2) * ser * 0.9;
          c.globalAlpha = 0.9;
          c.fillStyle = 'rgba(226,232,240,.95)';
          c.beginPath(); c.arc(sex, sey, 2.2 + (se % 3) * 0.7, 0, 6.283); c.fill();
        }
      }
    } else if (z.kind === 'sealpillar') {
      // 封灵柱（ch421「两丈高」「数人粗」，古修士封灵气/镇鬼魔的巨柱，需巨力转三圈放倒）。
      // lit 0 → 立着；lit 1 → 绕柱底放倒横躺。第一版只画了「立着」，lit=1 时柱子纹丝
      // 不动，「石柱轰然倒地」这句就只剩台词 —— 改成整根按 lit 绕柱底旋转。
      var spX = x + z.w * 0.5;
      var spBot = y + z.h;
      var spH = z.h;
      var spHalf = z.w * 0.5;
      var spLit = clamp(z.lit == null ? 0 : +z.lit, 0, 1);
      var spClk = P.clock || 0;
      c.save();
      c.translate(spX, spBot);
      c.rotate(-spLit * Math.PI * 0.47);   // 负角 = 朝画面左边倒下
      c.lineCap = 'butt';
      // 柱身：上细下粗（局部坐标 y 从 -spH 到 0）
      c.globalAlpha = 0.96;
      var spG = c.createLinearGradient(-spHalf, 0, spHalf, 0);
      spG.addColorStop(0, 'rgba(90,82,66,1)');
      spG.addColorStop(0.40, 'rgba(138,126,100,1)');
      spG.addColorStop(1, 'rgba(74,68,54,1)');
      c.fillStyle = spG;
      c.beginPath();
      c.moveTo(-spHalf, -spH);
      c.lineTo(spHalf, -spH);
      c.lineTo(spHalf * 0.78, 0);
      c.lineTo(-spHalf * 0.78, 0);
      c.closePath(); c.fill();
      // 柱顶：一道浅色顶面
      c.globalAlpha = 0.9;
      c.fillStyle = 'rgba(168,156,128,1)';
      c.beginPath();
      c.moveTo(-spHalf, -spH);
      c.lineTo(spHalf, -spH);
      c.lineTo(spHalf * 0.80, -spH + 7);
      c.lineTo(-spHalf * 0.80, -spH + 7);
      c.closePath(); c.fill();
      // 柱身三道箍纹 + 中缝
      c.globalAlpha = 0.5;
      c.strokeStyle = 'rgba(58,52,40,.95)';
      c.lineWidth = 1.6;
      for (var spb = 0; spb < 3; spb++) {
        var spy = -spH * (0.72 - spb * 0.30);
        c.beginPath();
        c.moveTo(-spHalf * (0.78 + (spb === 1 ? 0.05 : 0)), spy);
        c.lineTo(spHalf * (0.78 + (spb === 1 ? 0.05 : 0)), spy);
        c.stroke();
      }
      c.globalAlpha = 0.4;
      c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(0, -spH + 7); c.lineTo(0, 0); c.stroke();
      c.restore();
      // 底部：一圈被土埋住的地脚 + 两侧翻起的土堆（不随旋转）
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(20,18,15,1)';
      c.beginPath(); c.ellipse(spX, spBot + 2, spHalf * 1.4, spH * 0.08, 0, 0, 6.283); c.fill();
      c.globalAlpha = 0.5;
      c.fillStyle = 'rgba(66,60,48,1)';
      c.beginPath(); c.ellipse(spX - spHalf * 0.9, spBot + 3, spHalf * 0.5, spH * 0.06, 0, 0, 6.283); c.fill();
      c.beginPath(); c.ellipse(spX + spHalf * 0.9, spBot + 3, spHalf * 0.5, spH * 0.06, 0, 0, 6.283); c.fill();
      // 转柱时的轻微颤抖
      if (spLit > 0 && spLit < 1) {
        c.globalAlpha = 0.3;
        c.strokeStyle = 'rgba(200,186,150,.8)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(spX, spBot - spH * 0.5, spHalf * (1.1 + Math.sin(spClk * 8) * 0.06), 0, 6.283);
        c.stroke();
      }
    } else if (z.kind === 'pitfall') {
      // 柱倒之洞（ch422「封灵柱被推倒之处，露出一个黑隆隆的大洞，隐有寒风吹出，
      // 一道白石台阶直深入地下」）。洞口是地上一个椭圆黑洞，往里一层层收窄的白石阶。
      // lit 0 = 柱还立着（洞没露），1 = 洞开着；用 lit 卡住，别让洞一开始就摆在那里。
      var pfX = x + z.w * 0.5, pfY = y + z.h * 0.5;
      var pfW = z.w, pfH = z.h;
      var pfOp = z.lit == null ? 1 : clamp(+z.lit, 0, 1);
      if (pfOp > 0.01) {
        // 洞口：中心的深黑（一眼看不到底）向外转到土色的洞沿
        c.globalAlpha = pfOp;
        var pfG = c.createRadialGradient(pfX, pfY - pfH * 0.08, pfW * 0.05, pfX, pfY, pfW * 0.52);
        pfG.addColorStop(0, 'rgba(6,6,5,1)');
        pfG.addColorStop(0.55, 'rgba(14,12,10,1)');
        pfG.addColorStop(1, 'rgba(46,40,31,1)');
        c.fillStyle = pfG;
        c.beginPath(); c.ellipse(pfX, pfY, pfW * 0.5, pfH * 0.32, 0, 0, 6.283); c.fill();
        // 洞沿：一圈被翻开的新土（亮一档，才显得是刚破开的）
        c.globalAlpha = pfOp * 0.5;
        c.strokeStyle = 'rgba(158,142,108,1)';
        c.lineWidth = 3.2;
        c.beginPath(); c.ellipse(pfX, pfY, pfW * 0.5, pfH * 0.32, 0, 0, 6.283); c.stroke();
        c.globalAlpha = pfOp * 0.28;
        c.strokeStyle = 'rgba(96,88,70,1)';
        c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(pfX, pfY, pfW * 0.60, pfH * 0.42, 0, 0, 6.283); c.stroke();
        // 白石台阶：从洞口近侧（下）往深处（上）一级级收窄，越深越暗
        for (var pfs = 0; pfs < 5; pfs++) {
          var pft = pfs / 5;
          var pfw = pfW * 0.32 * (1 - pft * 0.70);
          var pfy = pfY + pfH * 0.22 - pfs * (pfH * 0.098);
          c.globalAlpha = pfOp * (0.88 - pft * 0.52);
          c.fillStyle = (pfs % 2 === 0) ? 'rgba(198,192,178,1)' : 'rgba(168,162,148,1)';
          c.beginPath();
          c.moveTo(pfX - pfw, pfy);
          c.lineTo(pfX + pfw, pfy);
          c.lineTo(pfX + pfw * 0.93, pfy - pfH * 0.052);
          c.lineTo(pfX - pfw * 0.93, pfy - pfH * 0.052);
          c.closePath(); c.fill();
        }
      }
    } else if (z.kind === 'skeleton') {
      // 洁白如玉的骸骨（ch422「一具洁白如玉的骸骨半躺在…水池旁边，头颅上还插着一枚
      // 尺许长的翠绿小箭钉在地上」）。要点：读出来必须是一具「人形骨架」——
      // 头小、肋骨成笼、骨盆收腰、两条腿各带膝弯。第一版把头画得比躯干还大、
      // 脊椎画成一串珠、腿只有一根，实拍读成「蜗牛」，整块重画。
      var skX = x + z.w * 0.5, skY = y + z.h * 0.5;
      var skClk = P.clock || 0;
      var skW = z.w, skH = z.h;
      var skR = skW * 0.105;
      var hcx = skX - skW * 0.25, hcy = skY - skH * 0.25;   // 头颅（左上，半躺时头抬高）
      var pelX = skX + skW * 0.04, pelY = skY + skH * 0.14;  // 骨盆
      var skBone = 'rgba(232,226,212,1)';
      // —— 四肢与脊椎先铺（压在骨笼下面）——
      c.globalAlpha = 0.94;
      c.strokeStyle = skBone; c.lineWidth = Math.max(2.4, skR * 0.42); c.lineCap = 'round';
      // 脊椎：从头下往右下，一条略弯的线
      c.beginPath();
      c.moveTo(hcx + skR * 0.7, hcy + skR * 0.7);
      c.quadraticCurveTo(skX - skW * 0.06, skY - skH * 0.02, pelX, pelY);
      c.stroke();
      // 两腿：从骨盆向右下，各两段带膝弯
      c.beginPath();
      c.moveTo(pelX, pelY);
      c.lineTo(skX + skW * 0.22, skY + skH * 0.20);
      c.lineTo(skX + skW * 0.34, skY + skH * 0.36);
      c.moveTo(pelX, pelY);
      c.lineTo(skX + skW * 0.16, skY + skH * 0.32);
      c.lineTo(skX + skW * 0.26, skY + skH * 0.44);
      c.stroke();
      // 一条手臂：从肩往下，肘微屈
      c.beginPath();
      c.moveTo(skX - skW * 0.17, skY - skH * 0.08);
      c.lineTo(skX - skW * 0.25, skY + skH * 0.08);
      c.lineTo(skX - skW * 0.17, skY + skH * 0.22);
      c.stroke();
      // —— 肋骨笼：以脊椎为轴，几根向右弯的弧 ——
      c.lineWidth = Math.max(1.6, skR * 0.20);
      for (var rb = 0; rb < 4; rb++) {
        var rt = rb / 3;
        var rbx = hcx + skR * 0.85 + (pelX - hcx) * (0.32 + rt * 0.55);
        var rby = hcy + skR * 1.0 + (pelY - hcy) * (0.28 + rt * 0.55);
        var rw2 = skR * (1.45 - rt * 0.40);
        c.beginPath();
        c.moveTo(rbx, rby - skR * 0.28);
        c.quadraticCurveTo(rbx + rw2, rby + skR * 0.05, rbx + rw2 * 0.28, rby + skR * 0.72);
        c.stroke();
      }
      // 关节球：肩 / 肘 / 膝 / 踝各一颗，把细线串成「骨头」而不是「火柴人」
      c.globalAlpha = 0.95; c.fillStyle = skBone;
      var skJ = [
        [skX - skW * 0.17, skY - skH * 0.08], [skX - skW * 0.25, skY + skH * 0.08],
        [skX + skW * 0.22, skY + skH * 0.20], [skX + skW * 0.16, skY + skH * 0.32],
        [skX + skW * 0.34, skY + skH * 0.36], [skX + skW * 0.26, skY + skH * 0.44]
      ];
      for (var ji = 0; ji < skJ.length; ji++) {
        c.beginPath(); c.arc(skJ[ji][0], skJ[ji][1], skR * 0.24, 0, 6.283); c.fill();
      }
      // 骨盆
      c.globalAlpha = 0.95; c.fillStyle = skBone;
      c.beginPath(); c.ellipse(pelX, pelY, skR * 0.98, skR * 0.62, 0.42, 0, 6.283); c.fill();
      // —— 颅骨（比躯干小一档，才不会读成蜗牛壳）——
      c.globalAlpha = 0.97;
      var skGrad = c.createRadialGradient(hcx - skR * 0.3, hcy - skR * 0.35, skR * 0.2, hcx, hcy, skR);
      skGrad.addColorStop(0, 'rgba(248,244,234,1)');
      skGrad.addColorStop(0.7, 'rgba(224,216,200,1)');
      skGrad.addColorStop(1, 'rgba(190,180,164,1)');
      c.fillStyle = skGrad;
      c.beginPath(); c.arc(hcx, hcy, skR, 0, 6.283); c.fill();
      // 下颚
      c.fillStyle = 'rgba(206,198,182,1)';
      c.beginPath(); c.ellipse(hcx, hcy + skR * 0.72, skR * 0.50, skR * 0.32, 0, 0, 6.283); c.fill();
      // 眼窝两道深洞
      c.globalAlpha = 0.92; c.fillStyle = 'rgba(22,20,18,1)';
      c.beginPath(); c.ellipse(hcx - skR * 0.33, hcy - skR * 0.06, skR * 0.22, skR * 0.27, 0, 0, 6.283); c.fill();
      c.beginPath(); c.ellipse(hcx + skR * 0.33, hcy - skR * 0.06, skR * 0.22, skR * 0.27, 0, 0, 6.283); c.fill();
      // 鼻腔
      c.globalAlpha = 0.68;
      c.beginPath();
      c.moveTo(hcx, hcy + skR * 0.14);
      c.lineTo(hcx - skR * 0.10, hcy + skR * 0.44);
      c.lineTo(hcx + skR * 0.10, hcy + skR * 0.44);
      c.closePath(); c.fill();
      // 头顶斜插的翠绿小箭（钉在地上，尺许长）
      c.globalAlpha = 0.95; c.strokeStyle = 'rgba(48,138,86,1)';
      c.lineWidth = Math.max(2, skR * 0.22);
      c.beginPath();
      c.moveTo(hcx + skR * 0.16, hcy - skR * 1.55);
      c.lineTo(hcx + skR * 0.44, hcy - skR * 0.55);
      c.stroke();
      // 箭羽
      c.fillStyle = 'rgba(48,138,86,1)';
      c.beginPath();
      c.moveTo(hcx + skR * 0.16, hcy - skR * 1.55);
      c.lineTo(hcx + skR * 0.16 - 5, hcy - skR * 1.78);
      c.lineTo(hcx + skR * 0.16 + 5, hcy - skR * 1.70);
      c.closePath(); c.fill();
      // 异动（lit>0）：眼眶里点起一点绿
      if (z.lit > 0) {
        c.globalAlpha = 0.55 + 0.3 * Math.sin(skClk * 6);
        c.fillStyle = 'rgba(70,190,120,1)';
        c.beginPath(); c.ellipse(hcx - skR * 0.33, hcy - skR * 0.06, skR * 0.11, skR * 0.15, 0, 0, 6.283); c.fill();
        c.beginPath(); c.ellipse(hcx + skR * 0.33, hcy - skR * 0.06, skR * 0.11, skR * 0.15, 0, 0, 6.283); c.fill();
      }
    } else if (z.kind === 'qixialian') {
      // 七霞莲（ch422「一个花苞。此花竟有三种颜色，青红黄三色的光辉」「上空数寸处，
      // 一道小巧玲珑的七色彩虹」+「池水是白色的千年石乳」）。
      // 要点：花瓣要从花托向上、一层层往外张开才读成「莲」。
      // 第一版三片各自朝一个方向的花瓣实拍读成「彩色饺子」，改成青/黄/红三层、
      // 每层三瓣、外张角逐层收小；底下补一汪白色乳液的池子，彩虹贴着花顶。
      var qx = x + z.w * 0.5, qy = y + z.h * 0.5;
      var qr = Math.min(z.w, z.h) * 0.5;
      var qClk = P.clock || 0;
      var qBase = qy + qr * 0.42;   // 花托（贴着池面）
      // 千年石乳池：一汪白色乳液的扁池（比花略宽一圈）
      c.globalAlpha = 0.46;
      c.fillStyle = 'rgba(238,236,226,1)';
      c.beginPath(); c.ellipse(qx, qBase + qr * 0.10, qr * 1.16, qr * 0.30, 0, 0, 6.283); c.fill();
      c.globalAlpha = 0.28;
      c.fillStyle = 'rgba(255,255,252,1)';
      c.beginPath(); c.ellipse(qx, qBase + qr * 0.06, qr * 0.82, qr * 0.18, 0, 0, 6.283); c.fill();
      // 花瓣：外 4 瓣向外张开、中 3 瓣半开、内 3 瓣几乎直立。
      // 三层都从同一个点放射会读成「彩色爆炸 / 烟花」，必须让各层出发点抬高、开角逐层收小。
      var qLay = [
        { col: 'rgba(120,176,166,1)', n: 4, spread: 0.86, len: 1.02, waist: 0.56, lift: 0.00 },
        { col: 'rgba(230,198,106,1)', n: 3, spread: 0.62, len: 0.80, waist: 0.48, lift: 0.06 },
        { col: 'rgba(210,110,98,1)',  n: 3, spread: 0.34, len: 0.56, waist: 0.40, lift: 0.11 }
      ];
      for (var ql = 0; ql < qLay.length; ql++) {
        var L = qLay[ql];
        c.globalAlpha = 0.95;
        c.fillStyle = L.col;
        for (var pi = 0; pi < L.n; pi++) {
          var pa = (pi - (L.n - 1) / 2) * L.spread;
          var sway = Math.sin(qClk * 1.1 + pi + ql) * 0.015;
          var tipX = qx + Math.sin(pa + sway) * qr * L.len;
          var tipY = qBase - qr * L.lift - Math.cos(pa) * qr * L.len * 1.05;
          var wDx = Math.cos(pa + sway) * qr * L.waist;
          c.beginPath();
          c.moveTo(qx, qBase - qr * L.lift);
          c.quadraticCurveTo(qx + wDx, qBase - qr * (L.len * 0.52 + L.lift), tipX, tipY);
          c.quadraticCurveTo(qx - wDx * 0.5, qBase - qr * (L.len * 0.40 + L.lift), qx, qBase - qr * L.lift);
          c.closePath(); c.fill();
        }
      }
      // 三色光辉：一层极淡的青蓝晕，把花从黑地里托出来
      c.globalAlpha = 0.09 + 0.04 * Math.sin(qClk * 1.6);
      c.fillStyle = 'rgba(176,206,216,1)';
      c.beginPath(); c.arc(qx, qBase - qr * 0.35, qr * 1.10, 0, 6.283); c.fill();
      // 花心
      c.globalAlpha = 0.92;
      c.fillStyle = 'rgba(252,250,242,1)';
      c.beginPath(); c.ellipse(qx, qBase - qr * 0.16, qr * 0.16, qr * 0.13, 0, 0, 6.283); c.fill();
      // 花顶数寸处的七色小彩虹：短弧、饱和色、微微呼吸
      c.globalAlpha = 0.58 + 0.14 * Math.sin(qClk * 2);
      var rainbow = ['rgba(224,96,96,1)', 'rgba(232,168,80,1)', 'rgba(232,220,100,1)',
                     'rgba(120,200,120,1)', 'rgba(100,170,220,1)', 'rgba(140,120,210,1)'];
      var rar = qr * 0.62, raCx = qx, raCy = qBase - qr * 1.35;
      for (var rj = 0; rj < 6; rj++) {
        c.strokeStyle = rainbow[rj];
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(raCx, raCy, rar - rj * 1.5, Math.PI + 0.30, Math.PI * 1.70);
        c.stroke();
      }
        } else if (z.kind === 'skyhall') {
      // 虚天殿殿外（ch431「一座百余丈高的白玉宫殿」「殿外笼罩着一层金色的光罩」
      // 「殿门上方三个斗大的银色古文——虚天殿，望得久了眼睛发疼」）。
      // 「悬在千丈高空」靠两样讲：底下没有地，只有几带云托着殿基；罩子是半圆，
      // 落脚处一圈亮斑 —— 缺了亮斑，罩子和殿都浮着。
      // 三条坑（第一版全踩了）：①殿高按 z.h 百分比推，三层飞檐整片推到画外，
      // 实拍只剩一堵白墙；②银字直接写在白墙上，白字压白墙等于没写；
      // ③光罩/云带不乘 lit，zone 步一推就是「点着了」。
      var shLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var shCx = x + z.w * 0.5, shB = y + z.h;
      var shPH = z.h * 0.86;                  // 殿的总高（含檐）
      var shBaseH = z.h * 0.06;               // 台基
      var shBodyH = shPH * 0.52, shBodyW = z.w * 0.30;
      var shBodyTop = shB - shBaseH - shBodyH;
      var shPalTop = shB - shPH;
      var shEaveGap = (shBodyTop - shPalTop) / 3;
      var shEaveH = shEaveGap * 0.95;
      // 云海：三带横向云托住殿基。带距与正弦相位都要错开 —— 等距等长读成斑马线。
      for (var sk = 0; sk < 3; sk++) {
        var sky = shB - shPH * 0.22 + sk * (shPH * 0.09);
        c.globalAlpha = (0.40 - sk * 0.09) * shLit;
        var skg = c.createLinearGradient(x, 0, x + z.w, 0);
        skg.addColorStop(0, 'rgba(232,238,242,0)');
        skg.addColorStop(0.22, 'rgba(232,238,242,.95)');
        skg.addColorStop(0.78, 'rgba(232,238,242,.95)');
        skg.addColorStop(1, 'rgba(232,238,242,0)');
        c.fillStyle = skg;
        c.beginPath();
        c.moveTo(x, sky + 22);
        for (var sx2 = 0; sx2 <= z.w; sx2 += 20) {
          c.lineTo(x + sx2, sky + Math.sin(sx2 / (58 + sk * 19) + sk * 2.1) * (5 + sk * 2));
        }
        c.lineTo(x + z.w, sky + 28 + sk * 7);
        c.closePath(); c.fill();
      }
      // 殿身：白玉，左暗中间亮右缘灰（墙体转折），下缘压一道暗边才落地
      c.globalAlpha = 0.98;
      var sbg = c.createLinearGradient(shCx - shBodyW / 2, 0, shCx + shBodyW / 2, 0);
      sbg.addColorStop(0, 'rgba(198,200,194,1)');
      sbg.addColorStop(0.40, 'rgba(246,246,240,1)');
      sbg.addColorStop(1, 'rgba(176,178,174,1)');
      c.fillStyle = sbg;
      // 殿身要一直砌到最上一层的檐下：只砌到第一层檐口，三层檐之间就是三道空缝，
      // 实拍读成「三个白碟叠着飘」，不成楼阁。
      var shWallTop = shPalTop + shEaveH * 0.18;
      c.fillRect(shCx - shBodyW / 2, shWallTop, shBodyW, shB - shWallTop);
      // 台基：两级须弥座，一级比一级宽，每级下缘一道暗线
      for (var bk = 0; bk < 2; bk++) {
        var bw2 = shBodyW * (1.14 - bk * 0.20);
        c.globalAlpha = bk ? 0.97 : 0.93;
        c.fillStyle = bk ? 'rgba(240,240,234,1)' : 'rgba(206,208,202,1)';
        c.fillRect(shCx - bw2 / 2, shB - shBaseH + bk * (shBaseH / 2), bw2, shBaseH / 2);
        c.globalAlpha = 0.26;
        c.fillStyle = 'rgba(84,82,74,1)';
        c.fillRect(shCx - bw2 / 2, shB - shBaseH + bk * (shBaseH / 2) + shBaseH / 2 - 2, bw2, 2);
      }
      // 三重飞檐：左右两坡在正脊交会，檐口中间低、两头起翘。
      // 一坑：只画「一条下弯的弧 + 一条细檐身」，实拍读成三道白波浪（跟云带分不开）——
      // 必须补正脊（厚边）与檐下影，屋面才有厚度，才像屋顶不像水纹。
      for (var ek = 0; ek < 3; ek++) {
        var ew = shBodyW * (1.26 - ek * 0.10);
        var ey = shBodyTop - ek * shEaveGap;
        var eh = shEaveH;
        var ridgeY = ey - eh;
        c.globalAlpha = 0.98;
        var eg = c.createLinearGradient(0, ridgeY, 0, ey + 10);
        eg.addColorStop(0, 'rgba(250,250,246,1)');
        eg.addColorStop(0.60, 'rgba(224,226,220,1)');
        eg.addColorStop(1, 'rgba(180,182,176,1)');
        c.fillStyle = eg;
        c.beginPath();
        c.moveTo(shCx - ew / 2, ey - 12);
        c.quadraticCurveTo(shCx - ew * 0.34, ey + 10, shCx, ey + 10);
        c.quadraticCurveTo(shCx + ew * 0.34, ey + 10, shCx + ew / 2, ey - 12);
        c.lineTo(shCx + ew * 0.11, ridgeY);
        c.lineTo(shCx - ew * 0.11, ridgeY);
        c.closePath(); c.fill();
        // 正脊：一道厚边压住两坡，脊两端各起一个小翘
        c.globalAlpha = 0.94;
        c.fillStyle = 'rgba(236,238,232,1)';
        c.fillRect(shCx - ew * 0.14, ridgeY - 6, ew * 0.28, 8);
        c.globalAlpha = 0.28;
        c.fillStyle = 'rgba(58,56,50,1)';
        c.fillRect(shCx - ew * 0.14, ridgeY + 2, ew * 0.28, 2);
        c.globalAlpha = 0.30;
        c.strokeStyle = 'rgba(90,86,78,.95)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(shCx - ew * 0.14, ridgeY - 6); c.lineTo(shCx - ew * 0.14, ridgeY - 12);
        c.moveTo(shCx + ew * 0.14, ridgeY - 6); c.lineTo(shCx + ew * 0.14, ridgeY - 12);
        c.stroke();
        // 檐口：一道深线 + 檐下影（白檐压白殿，没有这两笔就是一坨白）
        c.globalAlpha = 0.46;
        c.strokeStyle = 'rgba(68,64,56,.95)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(shCx - ew / 2, ey - 12);
        c.quadraticCurveTo(shCx - ew * 0.34, ey + 10, shCx, ey + 10);
        c.quadraticCurveTo(shCx + ew * 0.34, ey + 10, shCx + ew / 2, ey - 12);
        c.stroke();
        c.globalAlpha = 0.15;
        c.fillStyle = 'rgba(30,30,34,1)';
        c.fillRect(shCx - ew * 0.44, ey + 10, ew * 0.88, 7);
      }
      // 殿身分间：四道竖向壁柱的暗边，一片白墙才读得出「几间」
      c.globalAlpha = 0.13;
      c.fillStyle = 'rgba(46,46,50,1)';
      for (var pg4 = 1; pg4 <= 3; pg4++) {
        var px4 = shCx - shBodyW / 2 + shBodyW * pg4 / 4;
        c.fillRect(px4 - 1.5, shBodyTop + 6, 3, shB - shBodyTop - 12);
      }
      // 墙脚一道暗：殿身与台基之间要有缝，不然整块浮着
      c.globalAlpha = 0.18;
      c.fillStyle = 'rgba(40,40,44,1)';
      c.fillRect(shCx - shBodyW / 2, shB - shBaseH - 4, shBodyW, 4);
      // 殿门：黑洞洞的拱门 + 门洞里透出来的那点金光（光罩透进去的那点亮）
      var shDW = shBodyW * 0.34, shDH = shBodyH * 0.60;
      var shDX = shCx - shDW / 2, shDY = shB - shBaseH - shDH;
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(30,30,38,1)';
      c.beginPath();
      c.moveTo(shDX, shB - shBaseH);
      c.lineTo(shDX, shDY + shDW * 0.5);
      c.arc(shCx, shDY + shDW * 0.5, shDW / 2, Math.PI, 0);
      c.lineTo(shDX + shDW, shB - shBaseH);
      c.closePath(); c.fill();
      c.globalAlpha = 0.42 * shLit;
      c.fillStyle = 'rgba(228,192,112,1)';
      c.beginPath();
      c.moveTo(shDX + 4, shB - shBaseH);
      c.lineTo(shDX + 4, shDY + shDW * 0.5);
      c.arc(shCx, shDY + shDW * 0.5, shDW / 2 - 4, Math.PI, 0);
      c.lineTo(shDX + shDW - 4, shB - shBaseH);
      c.closePath(); c.fill();
      // 门楣上的匾额：三个斗大银字必须压在深色匾上 —— 直接写白墙上等于没写
      var shPw = shDW * 1.36, shPh = shPH * 0.09;
      var shPy = shDY - shPh - shPH * 0.04;
      c.globalAlpha = 0.94;
      var shPg = c.createLinearGradient(0, shPy, 0, shPy + shPh);
      shPg.addColorStop(0, 'rgba(48,54,62,1)');
      shPg.addColorStop(1, 'rgba(26,30,36,1)');
      c.fillStyle = shPg;
      c.fillRect(shCx - shPw / 2, shPy, shPw, shPh);
      c.globalAlpha = 0.42;
      c.strokeStyle = 'rgba(206,178,110,.95)';
      c.lineWidth = 1.2;
      c.strokeRect(shCx - shPw / 2, shPy, shPw, shPh);
      c.save();
      var shFs = Math.max(9, Math.round(shPh * 0.72));
      c.font = 'bold ' + shFs + 'px serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = 0.92 * shLit;
      c.fillStyle = 'rgba(226,234,242,1)';
      for (var ti = 0; ti < 3; ti++) {
        c.fillText('虚天殿'.charAt(ti), shCx + (ti - 1) * shFs * 1.16, shPy + shPh * 0.54);
      }
      c.restore();
      // 金色光罩：半圆罩顶，只在近罩缘画亮环（从罩心铺扇形会叠成一团脏色）；
      // 椭圆一律 translate + scale(1, ry/rx) 再画正圆，直接画椭圆渐变会出同心灰环。
      var shRx = shBodyW * 0.95, shRy = shPH * 1.05;
      var shCy = shB;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.translate(shCx, shCy);
      c.scale(1, shRy / shRx);
      var dg = c.createRadialGradient(0, 0, shRx * 0.50, 0, 0, shRx);
      dg.addColorStop(0, 'rgba(226,186,96,0)');
      dg.addColorStop(0.70, 'rgba(226,186,96,' + (0.08 * shLit).toFixed(3) + ')');
      dg.addColorStop(0.93, 'rgba(240,208,128,' + (0.28 * shLit).toFixed(3) + ')');
      dg.addColorStop(1, 'rgba(240,208,128,0)');
      c.fillStyle = dg;
      c.beginPath();
      c.arc(0, 0, shRx, Math.PI, 0);
      c.closePath();
      c.fill();
      c.restore();
      // 罩底落脚亮斑：没有这一圈，罩子和殿都浮着
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.32 * shLit;
      c.translate(shCx, shB);
      c.scale(1, 0.14);
      var bg2 = c.createRadialGradient(0, 0, 1, 0, 0, shRx * 1.04);
      bg2.addColorStop(0, 'rgba(240,206,126,.58)');
      bg2.addColorStop(1, 'rgba(240,206,126,0)');
      c.fillStyle = bg2;
      c.beginPath(); c.arc(0, 0, shRx * 1.04, 0, 6.283); c.fill();
      c.restore();} else if (z.kind === 'jadecorr') {
      // 玉壁通道（ch431「一条两三丈宽、三四十丈高的玉壁通道」「神识往里一探，
      // 就被一层禁制原样弹了回来」）。透视全靠「两侧玉壁往内收」：
      // 画成一对等宽竖条就成了走廊立面图，走不进去。
      var jcLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var jcB = y + z.h;
      // mouth 是尽头洞口占整块宽度的比例：两三丈宽的通道要窄（0.10 上下），
      // 写成 0.30 就成了「大厅立面」，三四十丈的高却只画出一道矮门。
      var jcMouth = clamp(z.mouth == null ? 0.30 : +z.mouth, 0.06, 0.9);
      var jcL = x + z.w * (0.5 - jcMouth / 2), jcR = x + z.w * (0.5 + jcMouth / 2);
      var jcFT = y + z.h * (z.topFrac == null ? 0.30 : +z.topFrac);
      var jcFB = jcB - z.h * (z.botFrac == null ? 0.13 : +z.botFrac);
      // 尽头那点亮（通道出口的蓝芒）
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(28,34,40,1)';
      c.fillRect(x, y, z.w, z.h);
      var jgl = c.createLinearGradient(0, jcFT, 0, jcFB);
      jgl.addColorStop(0, 'rgba(126,168,196,' + (0.86 * jcLit).toFixed(3) + ')');
      jgl.addColorStop(1, 'rgba(196,222,232,' + (0.96 * jcLit).toFixed(3) + ')');
      c.fillStyle = jgl;
      c.fillRect(jcL, jcFT, jcR - jcL, jcFB - jcFT);
      // 侧壁：一块梯形（外缘贴画面边、内缘贴洞口），左壁亮、右壁暗
      function jcWall(xa, xb, bright) {
        c.globalAlpha = 0.98;
        var wgd = c.createLinearGradient(xa, 0, xb, 0);
        wgd.addColorStop(0, bright ? 'rgba(150,158,156,1)' : 'rgba(96,104,104,1)');
        wgd.addColorStop(0.55, bright ? 'rgba(198,206,202,1)' : 'rgba(126,134,134,1)');
        wgd.addColorStop(1, bright ? 'rgba(226,232,228,1)' : 'rgba(166,174,172,1)');
        c.fillStyle = wgd;
        c.beginPath();
        c.moveTo(xa, y);
        c.lineTo(xa, jcB);
        c.lineTo(xb, jcFB);
        c.lineTo(xb, jcFT);
        c.closePath(); c.fill();
        // 玉壁上的两道竖向接缝：没有缝，整面墙读成一块纸
        c.globalAlpha = 0.22;
        c.strokeStyle = 'rgba(52,58,58,.9)';
        c.lineWidth = 1.1;
        for (var js = 1; js <= 2; js++) {
          var jt = js / 3;
          c.beginPath();
          c.moveTo(xa + (xb - xa) * jt, y + (jcFT - y) * jt);
          c.lineTo(xa + (xb - xa) * jt, jcB + (jcFB - jcB) * jt);
          c.stroke();
        }
      }
      jcWall(x, jcL, true);
      jcWall(jcR, x + z.w, false);
      // 顶与地：两块梯形把上下封住
      c.globalAlpha = 0.96;
      c.fillStyle = 'rgba(70,76,78,1)';
      c.beginPath();
      c.moveTo(x, y); c.lineTo(jcL, jcFT); c.lineTo(jcR, jcFT); c.lineTo(x + z.w, y);
      c.closePath(); c.fill();
      var jfg = c.createLinearGradient(0, jcFB, 0, jcB);
      jfg.addColorStop(0, 'rgba(164,172,170,1)');
      jfg.addColorStop(1, 'rgba(120,128,126,1)');
      c.fillStyle = jfg;
      c.beginPath();
      c.moveTo(x, jcB); c.lineTo(jcL, jcFB); c.lineTo(jcR, jcFB); c.lineTo(x + z.w, jcB);
      c.closePath(); c.fill();
      // 出口那一束天光：光柱高度跟 lit 走，别一上来就顶到殿顶
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.34 * jcLit;
      var jlg = c.createLinearGradient(0, jcFT, 0, jcB);
      jlg.addColorStop(0, 'rgba(190,220,238,.62)');
      jlg.addColorStop(1, 'rgba(190,220,238,0)');
      c.fillStyle = jlg;
      c.beginPath();
      c.moveTo(jcL, jcFT);
      c.lineTo(jcR, jcFT);
      c.lineTo(jcR + (x + z.w - jcR) * 0.5, jcB);
      c.lineTo(jcL - (jcL - x) * 0.5, jcB);
      c.closePath(); c.fill();
      c.restore();
        } else if (z.kind === 'jadehall') {
      // 虚天殿大厅（ch431「一片三四百丈大小的厅堂」「数十根数人粗的玉柱，
      // 每一根上面雕的珍禽异兽都不相同」「先到的修士各自占了一根玉柱」）。
      // 一坑：`pillar` 是填色椭圆、`post` 是木柱 —— 玉柱必须自带柱础 + 柱身 + 柱头，
      // 而且每根刻纹不同；一排等距等长竖条会读成「栅栏」。
      // 二坑（第一版实拍）：柱脚线、地面底线、远壁交线全按 z.h 的同一套比例推，
      // 结果地面只铺到半屏就断了，下面露出一整片底色板 —— 三条线必须分开给。
      var jhLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var jhCols = Math.max(2, z.cols || 5);
      var jhB = y + z.h * (z.baseFrac == null ? 0.52 : +z.baseFrac);       // 柱脚线
      var jhFloorY = y + z.h * (z.floorFrac == null ? 0.26 : +z.floorFrac); // 远壁与地面交线
      var jhBot = y + z.h;                                                  // 地面一直铺到这儿
      var jhTop = y + z.h * 0.012;
      var jhCW = z.w / jhCols;
      var jhPW = Math.min(z.w * 0.048, jhCW * 0.34);
      // 殿顶：一片压暗的梁枋，越往下越亮（大厅是「仰头看不到顶」的）
      var jhg = c.createLinearGradient(0, y, 0, jhFloorY);
      jhg.addColorStop(0, 'rgba(26,28,32,1)');
      jhg.addColorStop(0.55, 'rgba(72,78,82,1)');
      jhg.addColorStop(1, 'rgba(146,152,152,1)');
      c.globalAlpha = 1;
      c.fillStyle = jhg;
      c.fillRect(x, y, z.w, jhFloorY - y);
      // 顶上一道斗拱：一排短斗 + 一道横枋，殿顶才有「结构」，不是一条渐变
      c.globalAlpha = 0.55;
      c.fillStyle = 'rgba(16,18,22,1)';
      c.fillRect(x, y + (jhFloorY - y) * 0.10, z.w, (jhFloorY - y) * 0.055);
      for (var dg3 = x + 18; dg3 < x + z.w - 10; dg3 += 46) {
        c.fillRect(dg3, y + (jhFloorY - y) * 0.155, 12, (jhFloorY - y) * 0.05);
      }
      // 地面：玉砖，横缝按透视递增（等距横线读成阶梯），一直铺到 z.h 底
      var jflg = c.createLinearGradient(0, jhFloorY, 0, jhBot);
      jflg.addColorStop(0, 'rgba(178,184,182,1)');
      jflg.addColorStop(0.55, 'rgba(160,166,164,1)');
      jflg.addColorStop(1, 'rgba(128,134,132,1)');
      c.fillStyle = jflg;
      c.fillRect(x, jhFloorY, z.w, jhBot - jhFloorY);
      c.globalAlpha = 0.22;
      c.strokeStyle = 'rgba(46,52,50,.9)';
      c.lineWidth = 1.1;
      var jhAcc = 4;
      for (var jy2 = jhFloorY; jy2 < jhBot; jy2 += jhAcc) {
        c.beginPath(); c.moveTo(x, jy2); c.lineTo(x + z.w, jy2); c.stroke();
        jhAcc *= 1.30;
      }
      // 两排玉柱：后排小而暗、错开半格，前排大而实
      for (var row = 1; row >= 0; row--) {
        var rowY = row ? jhFloorY + (jhB - jhFloorY) * 0.24 : jhB;
        var rowK = row ? 0.56 : 1;
        var rowA = row ? 0.50 : 1;
        var rowW = jhPW * rowK;
        var pH = (rowY - jhTop) * (row ? 0.58 : 0.96);
        var pTop = rowY - pH;
        for (var ci2 = 0; ci2 < jhCols + (row ? 1 : 0); ci2++) {
          var cx3 = x + jhCW * (ci2 + 0.5 - (row ? 0.5 : 0));
          if (cx3 - rowW * 0.9 < x || cx3 + rowW * 0.9 > x + z.w) continue;
          // 柱础
          c.globalAlpha = 0.95 * rowA;
          c.fillStyle = 'rgba(200,202,196,1)';
          c.fillRect(cx3 - rowW * 0.80, rowY - 7 * rowK, rowW * 1.60, 7 * rowK);
          // 柱身：左亮中高右灰（圆柱的转折全靠这三道）
          var pgx = c.createLinearGradient(cx3 - rowW / 2, 0, cx3 + rowW / 2, 0);
          pgx.addColorStop(0, 'rgba(196,199,193,1)');
          pgx.addColorStop(0.36, 'rgba(248,248,242,1)');
          pgx.addColorStop(1, 'rgba(166,169,164,1)');
          c.globalAlpha = 0.98 * rowA;
          c.fillStyle = pgx;
          c.fillRect(cx3 - rowW / 2, pTop + 9 * rowK, rowW, pH - 16 * rowK);
          // 柱头
          c.fillStyle = 'rgba(212,214,208,1)';
          c.fillRect(cx3 - rowW * 0.74, pTop, rowW * 1.48, 9 * rowK);
          // 柱身刻纹：六种轮着来（禽 / 兽 / 云 / 雷 / 水 / 火），别整排一个样
          c.globalAlpha = 0.42 * rowA;
          c.strokeStyle = 'rgba(64,68,62,.95)';
          c.lineWidth = 1.15;
          var mCx = cx3, mCy = pTop + pH * 0.44, mR = rowW * 0.32;
          var mot = (ci2 + (row ? 3 : 0)) % 6;
          if (mot === 0) {
            c.beginPath(); c.arc(mCx, mCy - mR, mR * 0.32, 0, 6.283); c.stroke();
            c.beginPath();
            c.moveTo(mCx, mCy - mR * 0.55); c.lineTo(mCx - mR, mCy + mR * 0.45);
            c.moveTo(mCx, mCy - mR * 0.55); c.lineTo(mCx + mR, mCy + mR * 0.45);
            c.stroke();
          } else if (mot === 1) {
            c.beginPath();
            c.moveTo(mCx - mR, mCy); c.quadraticCurveTo(mCx, mCy - mR * 1.1, mCx + mR, mCy);
            c.moveTo(mCx - mR, mCy); c.lineTo(mCx - mR, mCy + mR * 0.85);
            c.moveTo(mCx + mR, mCy); c.lineTo(mCx + mR, mCy + mR * 0.85);
            c.moveTo(mCx - mR * 0.34, mCy + 1); c.lineTo(mCx - mR * 0.34, mCy + mR * 0.8);
            c.moveTo(mCx + mR * 0.34, mCy + 1); c.lineTo(mCx + mR * 0.34, mCy + mR * 0.8);
            c.stroke();
          } else if (mot === 2) {
            for (var cu = 0; cu < 3; cu++) {
              c.beginPath();
              c.arc(mCx - mR * 0.3 + (cu % 2) * mR * 0.6, mCy - mR * 0.6 + cu * mR * 0.50,
                    mR * 0.34, Math.PI, 0);
              c.stroke();
            }
          } else if (mot === 3) {
            c.beginPath();
            c.moveTo(mCx - mR * 0.55, mCy - mR); c.lineTo(mCx + mR * 0.30, mCy);
            c.lineTo(mCx - mR * 0.30, mCy); c.lineTo(mCx + mR * 0.55, mCy + mR);
            c.stroke();
          } else if (mot === 4) {
            for (var wv = 0; wv < 3; wv++) {
              c.beginPath();
              c.moveTo(mCx - mR, mCy - mR * 0.55 + wv * mR * 0.55);
              c.quadraticCurveTo(mCx, mCy - mR * 0.95 + wv * mR * 0.55,
                                 mCx + mR, mCy - mR * 0.55 + wv * mR * 0.55);
              c.stroke();
            }
          } else {
            for (var fm = 0; fm < 3; fm++) {
              var fx2 = mCx - mR * 0.6 + fm * mR * 0.6;
              c.beginPath();
              c.moveTo(fx2, mCy + mR * 0.6);
              c.quadraticCurveTo(fx2 - mR * 0.34, mCy - mR * 0.35, fx2, mCy - mR);
              c.stroke();
            }
          }
        }
      }
      // 殿顶那点冷白（玉殿本身会发柔光）
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.13 * jhLit;
      c.fillStyle = 'rgba(226,234,238,1)';
      c.fillRect(x, jhFloorY - (jhFloorY - y) * 0.30, z.w, (jhFloorY - y) * 0.30);
      c.restore();} else if (z.kind === 'jadedoor') {
      // 白玉石门（ch436「第四日，白玉石门落下，厅堂与外殿一同封死」）。
      // lit=0 门洞开着（黑洞），lit=1 石门落到底 —— 用一步 zone 把门砸下来，
      // 别写两套 zone，那样「落下」这一下只剩台词。
      var jdLit = clamp(z.lit == null ? 0 : +z.lit, 0, 1);
      var jdX = x + z.w * 0.5;
      // 门框：白玉门楣 + 两侧门柱
      c.globalAlpha = 0.96;
      c.fillStyle = 'rgba(224,226,220,1)';
      c.fillRect(x, y, z.w, z.h * 0.10);
      c.fillRect(x, y + z.h * 0.10, z.w * 0.09, z.h * 0.90);
      c.fillRect(x + z.w * 0.91, y + z.h * 0.10, z.w * 0.09, z.h * 0.90);
      // 门洞：纯黑一块读成「贴了张黑纸」，要有一层往里收的暗（上深下浅）+ 门槛
      c.globalAlpha = 1;
      var jdHole = c.createLinearGradient(0, y + z.h * 0.10, 0, y + z.h);
      jdHole.addColorStop(0, 'rgba(14,14,18,1)');
      jdHole.addColorStop(1, 'rgba(34,36,44,1)');
      c.fillStyle = jdHole;
      c.fillRect(x + z.w * 0.09, y + z.h * 0.10, z.w * 0.82, z.h * 0.90);
      c.globalAlpha = 0.90;
      c.fillStyle = 'rgba(206,208,202,1)';
      c.fillRect(x + z.w * 0.05, y + z.h * 0.94, z.w * 0.90, z.h * 0.06);
      // 门板：从上往下压
      if (jdLit > 0.002) {
        var jdH2 = z.h * 0.90 * jdLit;
        var jdg = c.createLinearGradient(0, y + z.h * 0.10, 0, y + z.h * 0.10 + jdH2);
        jdg.addColorStop(0, 'rgba(248,248,242,1)');
        jdg.addColorStop(0.60, 'rgba(228,230,224,1)');
        jdg.addColorStop(1, 'rgba(200,202,196,1)');
        c.globalAlpha = 0.98;
        c.fillStyle = jdg;
        c.fillRect(x + z.w * 0.11, y + z.h * 0.10, z.w * 0.78, jdH2);
        // 门板中缝 + 两道横箍：一块整板读成「墙」，有缝有箍才是门
        c.globalAlpha = 0.28;
        c.strokeStyle = 'rgba(96,92,82,.95)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(jdX, y + z.h * 0.10); c.lineTo(jdX, y + z.h * 0.10 + jdH2);
        c.stroke();
        c.globalAlpha = 0.18;
        for (var jb2 = 1; jb2 <= 2; jb2++) {
          var jby = y + z.h * 0.10 + jdH2 * (jb2 / 3);
          c.beginPath(); c.moveTo(x + z.w * 0.11, jby); c.lineTo(x + z.w * 0.89, jby); c.stroke();
        }
        // 门板底缘一道落地的暗影：不压这道，门像贴在洞口上的白纸
        c.globalAlpha = 0.22;
        c.fillStyle = 'rgba(20,18,16,1)';
        c.fillRect(x + z.w * 0.11, y + z.h * 0.10 + jdH2 - 4, z.w * 0.78, 4);
      }
        } else if (z.kind === 'canyon') {
      // 冰火道大峡谷（ch458「一座大峡谷，青黑两色的巨山从正中一裂到底，裂到根基」
      // 「一边石碑刻着玄晶道，一边刻着熔岩路」「踏进去就被禁制随机传送，飞不起来，只能走」）。
      // 一坑（第一版实拍）：谷口开得太高、谷底又是一整片同色的暗灰，整块读成「一片泥地」，
      // 两座山只剩顶上两个三角。三处补救：谷口压低到 0.42（两面山壁占足上半屏）、
      // 谷底正中压一条更亮的路、左右山壁各给足色温（左霜白、右赤红）。
      var cyLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var cyCx = x + z.w * (z.split || 0.46);
      var cyB = y + z.h;
      var cyMidY = y + z.h * (z.horizon == null ? 0.42 : +z.horizon);   // 谷口（裂得最深处）
      var cyHalfW = z.w * 0.10;                                        // 谷口半宽
      // 谷底：整片暗，越靠下越亮（近处受光）
      var cyg = c.createLinearGradient(0, cyMidY, 0, cyB);
      cyg.addColorStop(0, 'rgba(44,44,48,1)');
      cyg.addColorStop(0.55, 'rgba(70,68,70,1)');
      cyg.addColorStop(1, 'rgba(104,100,98,1)');
      c.globalAlpha = 1;
      c.fillStyle = cyg;
      c.beginPath();
      c.moveTo(x, cyB); c.lineTo(cyCx - cyHalfW, cyMidY);
      c.lineTo(cyCx + cyHalfW, cyMidY); c.lineTo(x + z.w, cyB);
      c.closePath(); c.fill();
      // 谷底那条路：比两侧亮一档，人踩在上面才不是「站在一片黑里」
      var cyPath = c.createLinearGradient(0, cyMidY, 0, cyB);
      cyPath.addColorStop(0, 'rgba(120,118,116,1)');
      cyPath.addColorStop(1, 'rgba(150,146,142,1)');
      c.fillStyle = cyPath;
      c.beginPath();
      c.moveTo(cyCx - z.w * 0.32, cyB);
      c.lineTo(cyCx - cyHalfW * 0.7, cyMidY);
      c.lineTo(cyCx + cyHalfW * 0.7, cyMidY);
      c.lineTo(cyCx + z.w * 0.32, cyB);
      c.closePath(); c.fill();
      // 左山（青）：从画面左下角一路收到谷口，山脊参差
      var lg2 = c.createLinearGradient(x, cyMidY, x + z.w * 0.42, cyB);
      lg2.addColorStop(0, 'rgba(96,122,124,1)');
      lg2.addColorStop(0.55, 'rgba(66,88,92,1)');
      lg2.addColorStop(1, 'rgba(42,58,62,1)');
      c.globalAlpha = 1;
      c.fillStyle = lg2;
      c.beginPath();
      c.moveTo(x, cyB);
      c.lineTo(x, y - 10);
      c.lineTo(x + z.w * 0.08, y + z.h * 0.09);
      c.lineTo(x + z.w * 0.20, y + z.h * 0.03);
      c.lineTo(x + z.w * 0.31, y + z.h * 0.17);
      c.lineTo(cyCx - cyHalfW, cyMidY);
      c.closePath(); c.fill();
      // 右山（黑）：更高更陡，山脊压得更黑
      var rg2 = c.createLinearGradient(x + z.w, cyMidY, x + z.w * 0.58, cyB);
      rg2.addColorStop(0, 'rgba(62,54,58,1)');
      rg2.addColorStop(0.55, 'rgba(40,34,38,1)');
      rg2.addColorStop(1, 'rgba(24,20,24,1)');
      c.fillStyle = rg2;
      c.beginPath();
      c.moveTo(x + z.w, cyB);
      c.lineTo(x + z.w, y - 10);
      c.lineTo(x + z.w * 0.91, y + z.h * 0.07);
      c.lineTo(x + z.w * 0.77, y + z.h * 0.02);
      c.lineTo(x + z.w * 0.65, y + z.h * 0.20);
      c.lineTo(cyCx + cyHalfW, cyMidY);
      c.closePath(); c.fill();
      // 山脊的受光亮边：没有这道，两座山就是两块色板
      c.globalAlpha = 0.34;
      c.strokeStyle = 'rgba(206,232,238,.95)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x, y - 10);
      c.lineTo(x + z.w * 0.08, y + z.h * 0.09);
      c.lineTo(x + z.w * 0.20, y + z.h * 0.03);
      c.lineTo(x + z.w * 0.31, y + z.h * 0.17);
      c.lineTo(cyCx - cyHalfW, cyMidY);
      c.stroke();
      c.strokeStyle = 'rgba(226,140,96,.95)';
      c.beginPath();
      c.moveTo(x + z.w, y - 10);
      c.lineTo(x + z.w * 0.91, y + z.h * 0.07);
      c.lineTo(x + z.w * 0.77, y + z.h * 0.02);
      c.lineTo(x + z.w * 0.65, y + z.h * 0.20);
      c.lineTo(cyCx + cyHalfW, cyMidY);
      c.stroke();
      // 冰侧：白霜斑 + 厉风线（全部 lighter，逐层乘 lit）
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.30 * cyLit;
      c.fillStyle = 'rgba(214,238,246,1)';
      for (var fr = 0; fr < 16; fr++) {
        var frx = x + ((fr * 137) % Math.max(Math.round(z.w * 0.34), 1));
        var fry = cyMidY - z.h * 0.30 + ((fr * 91) % Math.max(Math.round(z.h * 0.28), 1));
        c.beginPath(); c.ellipse(frx, fry, 8 + (fr % 4) * 4, 2.2, 0.4, 0, 6.283); c.fill();
      }
      c.globalAlpha = 0.22 * cyLit;
      c.strokeStyle = 'rgba(226,244,250,1)';
      c.lineWidth = 1.2;
      for (var fw = 0; fw < 6; fw++) {
        var fwy = cyMidY - z.h * 0.24 + fw * z.h * 0.035;
        c.beginPath();
        c.moveTo(x + z.w * 0.02, fwy);
        c.quadraticCurveTo(x + z.w * 0.13, fwy - 6, x + z.w * (0.28 - fw * 0.02), fwy + 3);
        c.stroke();
      }
      // 火侧：谷底一片通红的热光 + 贴着右山壁上升的热浪
      var hgl = c.createLinearGradient(0, cyB, 0, cyB - z.h * 0.46);
      hgl.addColorStop(0, 'rgba(226,110,48,' + (0.40 * cyLit).toFixed(3) + ')');
      hgl.addColorStop(1, 'rgba(226,110,48,0)');
      c.fillStyle = hgl;
      c.fillRect(cyCx + cyHalfW, cyB - z.h * 0.46, z.w * 0.42, z.h * 0.46);
      c.globalAlpha = 0.34 * cyLit;
      c.strokeStyle = 'rgba(244,168,96,1)';
      c.lineWidth = 1.3;
      for (var hw = 0; hw < 7; hw++) {
        var hwx = x + z.w * (0.62 + hw * 0.05);
        var hwy = cyB - z.h * (0.04 + (hw % 3) * 0.05);
        c.beginPath();
        c.moveTo(hwx, hwy);
        c.quadraticCurveTo(hwx - 6, hwy - z.h * 0.10, hwx + 2, hwy - z.h * 0.19);
        c.stroke();
      }
      c.restore();
    } else if (z.kind === 'reef') {
      // 磷火潭（ch542「我只是喜欢这里的磷火潭，暂时定居此地而已」）：不闭合的环礁围出一片
      // 静水，水面浮着磷火，环心那个洞口就是通洞府的水潭。三条硬规矩：
      // ① 海天分界要一亮一暗两道（只一道读成「贴了根胶带」）；
      // ② 礁脊绝不能连成一圈 —— 连上了就成了「湖心岛」，留缺口才看得出是「礁围着的一片水」；
      // ③ 磷火不能等距排一行 —— 等距就是一串路灯，要成簇、大小差一档、各自明灭。
      // 落日压到近黑：磷火是这场的唯一冷光源，天色一亮它就没了。
      var rfLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var rfHz = y + z.h * (z.horizon == null ? 0.33 : +z.horizon);
      var rfB = y + z.h;
      var rfTop = y + z.h * (z.shore == null ? 0.545 : +z.shore);
      var rfClk = P.clock || 0;
      // 天
      var rfg = c.createLinearGradient(0, y, 0, rfHz);
      rfg.addColorStop(0, 'rgba(34,42,54,1)');
      rfg.addColorStop(0.44, 'rgba(56,66,78,1)');
      rfg.addColorStop(0.80, 'rgba(94,102,106,1)');
      rfg.addColorStop(1, 'rgba(138,140,130,1)');
      c.globalAlpha = 1;
      c.fillStyle = rfg; c.fillRect(x, y, z.w, rfHz - y);
      // 海天分界：一亮一暗
      c.globalAlpha = 0.30 * rfLit;
      c.strokeStyle = 'rgba(212,214,202,.95)';
      c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x, rfHz + 0.8); c.lineTo(x + z.w, rfHz + 0.8); c.stroke();
      c.globalAlpha = 0.42;
      c.strokeStyle = 'rgba(22,26,32,.9)';
      c.beginPath(); c.moveTo(x, rfHz + 2.6); c.lineTo(x + z.w, rfHz + 2.6); c.stroke();
      // 静水：远淡近深
      var rfw = c.createLinearGradient(0, rfHz, 0, rfB);
      rfw.addColorStop(0, 'rgba(104,120,126,1)');
      rfw.addColorStop(0.12, 'rgba(58,80,94,1)');
      rfw.addColorStop(0.42, 'rgba(32,50,64,1)');
      rfw.addColorStop(1, 'rgba(16,26,34,1)');
      c.globalAlpha = 1;
      c.fillStyle = rfw; c.fillRect(x, rfHz, z.w, rfB - rfHz);
      // 浪线：越靠下越长越粗、行距越大。等长等距就是一排斑马线，
      // 实拍第一版整片水没有任何横向笔触，读成一块塑料渐变。
      var rfWy = rfHz + 5, rfGap = 5.5, rfLen = 13, rfRow = 0;
      while (rfWy < rfB - 12 && rfRow < 15) {
        c.globalAlpha = (0.13 + rfRow * 0.008) * rfLit;
        c.strokeStyle = 'rgba(190,210,212,.95)';
        c.lineWidth = 0.5 + rfRow * 0.09;
        for (var rfwi = 0; rfwi < 7; rfwi++) {
          var rfwX = x + ((rfwi * 199 + rfRow * 71) % Math.max(1, Math.round(z.w)));
          var rfwL = rfLen * (0.40 + rfRow * 0.16) * (0.62 + ((rfwi * 53 + rfRow * 31) % 90) / 100);
          c.beginPath();
          c.moveTo(rfwX, rfWy);
          c.quadraticCurveTo(rfwX + rfwL * 0.5, rfWy - 0.8 - rfRow * 0.12, rfwX + rfwL, rfWy);
          c.stroke();
        }
        rfWy += rfGap + rfRow * 2.4;
        rfLen *= 1.20; rfRow++;
      }
      // 远景环礁：一圈断续的黑礁，两个缺口
      var rfN = Math.max(5, Math.round(z.w / 92));
      for (var rri = 0; rri < rfN; rri++) {
        if (rri === 2 || rri === rfN - 2) continue;
        var rrx = x + z.w * (rri + 0.5) / rfN;
        var rrw = (z.w / rfN) * (1.4 + (rri % 3) * 0.42);
        var rrh = 13 + (rri % 4) * 7;
        c.globalAlpha = 0.86;
        c.fillStyle = 'rgba(' + (32 + (rri % 3) * 6) + ',' + (36 + (rri % 3) * 6) + ',' + (40 + (rri % 3) * 5) + ',1)';
        c.beginPath();
        c.moveTo(rrx - rrw * 0.5, rfHz + 7);
        c.quadraticCurveTo(rrx - rrw * 0.28, rfHz - rrh, rrx - rrw * 0.04, rfHz - rrh * 0.55);
        c.quadraticCurveTo(rrx + rrw * 0.13, rfHz - rrh * 1.04, rrx + rrw * 0.33, rfHz - rrh * 0.44);
        c.quadraticCurveTo(rrx + rrw * 0.45, rfHz - rrh * 0.64, rrx + rrw * 0.5, rfHz + 7);
        c.closePath(); c.fill();
        // 礁顶受光的一道：暗礁没有它就成了剪影纸片
        c.globalAlpha = 0.20 * rfLit;
        c.strokeStyle = 'rgba(152,162,156,.9)';
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(rrx - rrw * 0.30, rfHz - rrh * 0.70);
        c.quadraticCurveTo(rrx - rrw * 0.06, rfHz - rrh * 0.96, rrx + rrw * 0.16, rfHz - rrh * 0.64);
        c.stroke();
      }
      // 磷火：七簇、簇内五点到七点、大小差一档、各自明灭。
      // 第一版 36 点按取模伪随机铺满整片水，读成「萤火虫」—— 磷火是「一簇一簇浮上来」的，
      // 而且必须有水里的倒影柱，否则读者不知道它在水上还是在天上。
      c.save();
      c.globalCompositeOperation = 'lighter';
      var rfClu = [[0.05, 0.28], [0.14, 0.62], [0.23, 0.30], [0.32, 0.72], [0.41, 0.26], [0.50, 0.58],
        [0.59, 0.34], [0.68, 0.74], [0.77, 0.30], [0.86, 0.60], [0.95, 0.26]];
      for (var rfc = 0; rfc < rfClu.length; rfc++) {
        var rfcx = x + z.w * rfClu[rfc][0];
        var rfcy = rfHz + (rfTop - rfHz) * rfClu[rfc][1];
        var rfDp = clamp((rfcy - rfHz) / Math.max(1, rfTop - rfHz), 0, 1);
        var rfn2 = 5 + (rfc % 3);
        for (var rfn = 0; rfn < rfn2; rfn++) {
          var rfx = rfcx + (((rfn * 137 + rfc * 61) % 92) - 46) * (0.5 + rfDp * 0.9);
          var rfy = rfcy + (((rfn * 83 + rfc * 29) % 34) - 17) * (0.35 + rfDp * 0.7);
          var rfR = 1.1 + rfDp * 2.5 + (rfn % 3) * 0.85;
          var rfF = 0.34 + 0.66 * Math.abs(Math.sin(rfClk * 1.25 + rfn * 1.9 + rfc * 0.7));
          // 倒影柱：一寸宽、三四寸高，越往下越淡
          var rfsg = c.createLinearGradient(0, rfy, 0, rfy + rfR * 6);
          rfsg.addColorStop(0, 'rgba(148,236,204,.30)');
          rfsg.addColorStop(1, 'rgba(148,236,204,0)');
          c.globalAlpha = 0.32 * rfF * rfLit;
          c.fillStyle = rfsg;
          c.fillRect(rfx - rfR * 0.42, rfy, rfR * 0.84, rfR * 6);
          // 晕
          var rfGl = c.createRadialGradient(rfx, rfy, 0.4, rfx, rfy, rfR * 3.4);
          rfGl.addColorStop(0, 'rgba(198,246,214,1)');
          rfGl.addColorStop(0.34, 'rgba(118,212,176,.42)');
          rfGl.addColorStop(1, 'rgba(76,178,156,0)');
          c.globalAlpha = (0.24 + 0.32 * rfDp) * rfF * rfLit;
          c.fillStyle = rfGl;
          c.beginPath(); c.arc(rfx, rfy, rfR * 3.4, 0, 6.283); c.fill();
          // 芯
          c.globalAlpha = (0.42 + 0.58 * rfF) * rfLit;
          c.fillStyle = 'rgba(234,252,240,.95)';
          c.beginPath(); c.arc(rfx, rfy, rfR * 0.40, 0, 6.283); c.fill();
        }
      }
      c.restore();
      // 海雾横带：压在环礁下沿，把「远处」与「近处的水」隔开
      var rfm = c.createLinearGradient(0, rfHz - 8, 0, rfHz + (rfB - rfHz) * 0.24);
      rfm.addColorStop(0, 'rgba(204,212,208,0)');
      rfm.addColorStop(0.42, 'rgba(204,212,208,.95)');
      rfm.addColorStop(1, 'rgba(204,212,208,0)');
      c.globalAlpha = 0.26 * rfLit;
      c.fillStyle = rfm;
      c.fillRect(x, rfHz - 8, z.w, (rfB - rfHz) * 0.24 + 8);
      // 近景礁盘：人脚下这块黑石。没有它，人就站在水上
      var rfSeg = Math.max(5, Math.round(z.w / 84));
      c.globalAlpha = 1;
      var rsg = c.createLinearGradient(0, rfTop, 0, rfB);
      rsg.addColorStop(0, 'rgba(58,58,56,1)');
      rsg.addColorStop(0.32, 'rgba(40,40,40,1)');
      rsg.addColorStop(1, 'rgba(20,20,22,1)');
      c.fillStyle = rsg;
      c.beginPath();
      c.moveTo(x, rfB);
      c.lineTo(x, rfTop + 10);
      // 岸线参差：等高的岸线读成一块台子
      for (var rsi = 0; rsi <= rfSeg; rsi++) {
        c.lineTo(x + z.w * rsi / rfSeg, rfTop + ((rsi * 37) % 19) - 9);
      }
      c.lineTo(x + z.w, rfB);
      c.closePath(); c.fill();
      // 岸沿湿光：浪打在石上不散
      c.globalAlpha = 0.24 * rfLit;
      c.strokeStyle = 'rgba(180,204,204,.95)';
      c.lineWidth = 1.6;
      c.beginPath();
      for (var rw2 = 0; rw2 <= rfSeg; rw2++) {
        var rwx = x + z.w * rw2 / rfSeg;
        var rwy = rfTop + ((rw2 * 37) % 19) - 9 + 1.6;
        if (rw2 === 0) c.moveTo(rwx, rwy); else c.lineTo(rwx, rwy);
      }
      c.stroke();
      // 石面裂纹：几道斜下短笔（等长等向会读成排线）
      c.globalAlpha = 0.18;
      c.strokeStyle = 'rgba(10,10,12,.9)';
      c.lineWidth = 1.1;
      for (var rc = 0; rc < 16; rc++) {
        var rcx = x + ((rc * 211 + 23) % Math.max(1, Math.round(z.w)));
        var rcy = rfTop + 16 + ((rc * 97) % Math.max(1, Math.round(rfB - rfTop - 28)));
        c.beginPath();
        c.moveTo(rcx, rcy);
        c.lineTo(rcx + 16 + (rc % 4) * 8, rcy + 5 + (rc % 3) * 4);
        c.stroke();
      }
      // 碎石：二十来粒，带上缘天光。石面大块面已撤 —— 实拍那是几片水渍，不是石
      // 岸脚几块大石：石滩上离水最近的一层，没有它，礁盘就是一整片黑。
      // 第一版画成「深色椭圆 + 上缘亮弧」，实拍读成石滩上四个水洼 ——
      // 石头得有受光的顶面和成棱的轮廓，暗底加亮边只会读成坑。
      for (var rfb = 0; rfb < 4; rfb++) {
        var rfbx = x + z.w * (0.08 + rfb * 0.24) + ((rfb * 37) % 20);
        var rfby = rfTop + 20 + (rfb % 2) * 9;
        var rfbr = 9 + (rfb % 3) * 4;
        var rfBg = c.createLinearGradient(0, rfby - rfbr, 0, rfby + rfbr * 0.7);
        rfBg.addColorStop(0, 'rgba(84,86,80,1)');
        rfBg.addColorStop(0.55, 'rgba(56,58,54,1)');
        rfBg.addColorStop(1, 'rgba(28,30,28,1)');
        c.globalAlpha = 0.9;
        c.fillStyle = rfBg;
        c.beginPath();
        c.moveTo(rfbx - rfbr * 1.7, rfby + rfbr * 0.55);
        c.lineTo(rfbx - rfbr * 1.25, rfby - rfbr * 0.62);
        c.lineTo(rfbx - rfbr * 0.30, rfby - rfbr * 1.02);
        c.lineTo(rfbx + rfbr * 0.85, rfby - rfbr * 0.74);
        c.lineTo(rfbx + rfbr * 1.62, rfby + rfbr * 0.20);
        c.lineTo(rfbx + rfbr * 0.9, rfby + rfbr * 0.56);
        c.closePath(); c.fill();
        // 顶棱受光：只描上缘那一段
        c.globalAlpha = 0.28 * rfLit;
        c.strokeStyle = 'rgba(184,196,190,.95)';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(rfbx - rfbr * 1.22, rfby - rfbr * 0.60);
        c.lineTo(rfbx - rfbr * 0.28, rfby - rfbr * 1.00);
        c.lineTo(rfbx + rfbr * 0.82, rfby - rfbr * 0.72);
        c.stroke();
      }
      // 湿石带：岸线以下第一条潮痕，永远比干石亮一档
      var rfWet = c.createLinearGradient(0, rfTop, 0, rfTop + (rfB - rfTop) * 0.20);
      rfWet.addColorStop(0, 'rgba(150,166,164,' + (0.16 * rfLit).toFixed(3) + ')');
      rfWet.addColorStop(1, 'rgba(150,166,164,0)');
      c.globalAlpha = 1;
      c.fillStyle = rfWet;
      c.fillRect(x, rfTop, z.w, (rfB - rfTop) * 0.20);
      for (var rfp = 0; rfp < 22; rfp++) {
        var rfpx = x + ((rfp * 173 + 37) % Math.max(1, Math.round(z.w)));
        var rfpy = rfTop + 16 + ((rfp * 89) % Math.max(1, Math.round(rfB - rfTop - 26)));
        var rfpr = 1.6 + (rfp % 4) * 1.2;
        c.globalAlpha = 0.32;
        c.fillStyle = 'rgba(48,50,48,1)';
        c.beginPath(); c.ellipse(rfpx, rfpy, rfpr * 1.5, rfpr, 0, 0, 6.283); c.fill();
        c.globalAlpha = 0.15 * rfLit;
        c.strokeStyle = 'rgba(166,178,174,.95)';
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(rfpx - rfpr, rfpy - rfpr * 0.35);
        c.lineTo(rfpx + rfpr * 0.70, rfpy - rfpr * 0.58);
        c.stroke();
      }
    } else if (z.kind === 'pearlcorr') {
      // 珍珠通道（ch542「一条五光十色的通道，石壁上镶嵌着各色的龙眼大珍珠，交相辉映，
      // 如同白昼一般」「这些圆珠……都是其深入海底深处，专门找活了上千年的通灵贝类下手」）。
      // 透视与玉壁通道同法（两侧壁往内收），材质换成黑石 + 珍珠。
      // 一坑：珍珠等距排一行 → 读成一串跑道灯。必须成簇、大小差一档、明暗不一。
      var pcLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var pcB = y + z.h;
      var pcMouth = clamp(z.mouth == null ? 0.20 : +z.mouth, 0.06, 0.9);
      var pcL = x + z.w * (0.5 - pcMouth / 2), pcR = x + z.w * (0.5 + pcMouth / 2);
      var pcFT = y + z.h * (z.topFrac == null ? 0.14 : +z.topFrac);
      var pcFB = pcB - z.h * (z.botFrac == null ? 0.50 : +z.botFrac);
      var pcClk = P.clock || 0;
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(14,14,18,1)';
      c.fillRect(x, y, z.w, z.h);
      // 尽头：门里透出珊瑚的红（洞口）
      var pdg = c.createLinearGradient(0, pcFT, 0, pcFB);
      pdg.addColorStop(0, 'rgba(112,56,52,' + (0.94 * pcLit).toFixed(3) + ')');
      pdg.addColorStop(1, 'rgba(202,124,96,' + (0.92 * pcLit).toFixed(3) + ')');
      c.fillStyle = pdg;
      c.fillRect(pcL, pcFT, pcR - pcL, pcFB - pcFT);
      // 门楣 + 门柱：尽头一块红矩形只是「贴了张红纸」，加一道门楣两根立柱才是门
      c.globalAlpha = 0.96;
      c.fillStyle = 'rgba(38,32,36,1)';
      c.fillRect(pcL - 7, pcFT - 17, (pcR - pcL) + 14, 19);
      c.fillRect(pcL - 9, pcFT - 17, 9, pcFB - pcFT + 17);
      c.fillRect(pcR, pcFT - 17, 9, pcFB - pcFT + 17);
      c.globalAlpha = 0.44 * pcLit;
      c.fillStyle = 'rgba(250,198,160,.95)';
      c.fillRect(pcL - 7, pcFT + 1, (pcR - pcL) + 14, 1.6);
      // 洞口的两道竖棱：没有它，尽头就是一面发红的墙而不是一个出口
      c.globalAlpha = 0.88 * pcLit;
      c.strokeStyle = 'rgba(12,10,14,.95)';
      c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(pcL, pcFT - 1); c.lineTo(pcL, pcFB); c.stroke();
      c.beginPath(); c.moveTo(pcR, pcFT - 1); c.lineTo(pcR, pcFB); c.stroke();
      // 内缘的一线暖光：洞口自己也在发光
      c.globalAlpha = 0.52 * pcLit;
      c.strokeStyle = 'rgba(250,198,160,.95)';
      c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(pcL + 2.6, pcFT + 2); c.lineTo(pcL + 2.6, pcFB); c.stroke();
      c.beginPath(); c.moveTo(pcR - 2.6, pcFT + 2); c.lineTo(pcR - 2.6, pcFB); c.stroke();
      // 侧壁：左亮右暗。壁是黑石 —— 第一版给了 126/116/116 的浅灰，
      // 结果整面墙比洞口的红光还亮，读成「一面贴了珍珠的灰板」。
      // 通道的光是珍珠给的，壁只能黑，珍珠才亮得出来。
      function pcWall(xa, xb, bright) {
        c.globalAlpha = 0.98;
        var wgd = c.createLinearGradient(xa, 0, xb, 0);
        wgd.addColorStop(0, bright ? 'rgba(32,28,35,1)' : 'rgba(36,32,40,1)');
        wgd.addColorStop(0.55, bright ? 'rgba(50,44,52,1)' : 'rgba(52,46,56,1)');
        wgd.addColorStop(1, bright ? 'rgba(74,64,70,1)' : 'rgba(72,62,72,1)');
        c.fillStyle = wgd;
        c.beginPath();
        c.moveTo(xa, y); c.lineTo(xa, pcB);
        c.lineTo(xb, pcFB); c.lineTo(xb, pcFT);
        c.closePath(); c.fill();
        // 石壁的横缝：横缝不随透视递增就成了一张纸
        c.globalAlpha = 0.30;
        c.strokeStyle = 'rgba(120,108,116,.75)';
        c.lineWidth = 1.1;
        for (var ps2 = 1; ps2 <= 4; ps2++) {
          var pt2 = ps2 / 5;
          c.beginPath();
          c.moveTo(xa, y + (pcB - y) * pt2);
          c.lineTo(xa + (xb - xa) * 0.92, pcFT + (pcFB - pcFT) * pt2);
          c.stroke();
        }
        // 竖缝：只有横缝的壁是一块布；竖缝越往里越密，才看得出「壁在往里收」
        c.globalAlpha = 0.30;
        for (var pv = 1; pv <= 3; pv++) {
          var pvf = pv / 4, pvs = 1 - pvf * 0.78;
          c.beginPath();
          c.moveTo(xa + (xb - xa) * pvf, y + (pcFT - y) * pvs);
          c.lineTo(xa + (xb - xa) * pvf, pcB + (pcFB - pcB) * pvs);
          c.stroke();
        }
        // 珍珠：三簇，簇内五颗大小不一；等距排一行就是一串跑道灯。
        // 落点必须按「壁面坐标」算（深度 f × 宽度 u × 高低 v）——
        // 第一版直接给世界坐标加偏移，一半珠子弹到壁外的虚空里，连成两道弧。
        var pcClu = [[0.10, 0.36], [0.36, 0.54], [0.64, 0.30]];
        for (var pcc = 0; pcc < pcClu.length; pcc++) {
          var pcf = pcClu[pcc][0];
          var pcv = pcClu[pcc][1];
          for (var pj = 0; pj < 5; pj++) {
            var pf2 = clamp(pcf + (((pj * 37 + pcc * 13) % 40) - 20) / 220, 0.03, 0.92);
            var pv2 = clamp(pcv + (((pj * 53 + pcc * 7) % 40) - 20) / 150, 0.10, 0.88);
            var pu2 = 0.22 + (((pj * 29 + pcc * 11) % 52) / 100);
            var pcInX = xa + (xb - xa) * (1 - pf2);
            var pcTopY = y + (pcFT - y) * (1 - pf2);
            var pcBotY = pcB + (pcFB - pcB) * (1 - pf2);
            var ppx = xa + (pcInX - xa) * pu2;
            var ppy = pcTopY + (pcBotY - pcTopY) * pv2;
            var ppr = (1.3 + (1 - pf2) * 2.4) * (0.82 + ((pj * 19) % 40) / 100);
            var pcol = ['244,236,206', '226,232,240', '240,214,206', '212,238,232', '238,226,246'][(pj + pcc) % 5];
            var pfl = 0.58 + 0.42 * Math.abs(Math.sin(pcClk * 0.9 + pj * 1.1 + pcc));
            c.globalAlpha = (0.36 + 0.46 * (1 - pf2)) * pfl * pcLit;
            var pgl = c.createRadialGradient(ppx, ppy, 0.3, ppx, ppy, ppr * 3.0);
            pgl.addColorStop(0, 'rgba(' + pcol + ',1)');
            pgl.addColorStop(1, 'rgba(' + pcol + ',0)');
            c.fillStyle = pgl;
            c.beginPath(); c.arc(ppx, ppy, ppr * 3.0, 0, 6.283); c.fill();
            c.globalAlpha = (0.74 + 0.26 * pfl) * pcLit;
            c.fillStyle = 'rgba(' + pcol + ',1)';
            c.beginPath(); c.arc(ppx, ppy, ppr, 0, 6.283); c.fill();
            // 高光点：珍珠没有高光就只是「亮点」
            c.globalAlpha = 0.6 * pfl * pcLit;
            c.fillStyle = 'rgba(255,255,255,.95)';
            c.beginPath(); c.arc(ppx - ppr * 0.32, ppy - ppr * 0.34, Math.max(0.5, ppr * 0.24), 0, 6.283); c.fill();
          }
        }
      }
      // 两壁都必须「先近后远」传参：第一版右壁把近远写反，
      // 多边形翻了个面，右下角漏出一块黑三角，透视也跟着塌了。
      pcWall(x, pcL, true);
      pcWall(x + z.w, pcR, false);
      // 顶与地
      c.globalAlpha = 0.96;
      c.fillStyle = 'rgba(26,24,30,1)';
      c.beginPath();
      c.moveTo(x, y); c.lineTo(pcL, pcFT); c.lineTo(pcR, pcFT); c.lineTo(x + z.w, y);
      c.closePath(); c.fill();
      var pfg = c.createLinearGradient(0, pcFB, 0, pcB);
      pfg.addColorStop(0, 'rgba(104,94,94,1)');
      pfg.addColorStop(1, 'rgba(62,56,60,1)');
      c.fillStyle = pfg;
      c.beginPath();
      c.moveTo(x, pcB); c.lineTo(pcL, pcFB); c.lineTo(pcR, pcFB); c.lineTo(x + z.w, pcB);
      c.closePath(); c.fill();
      // 尽头的红光铺在通道地上：没有它，洞口就是贴在墙上的一块红纸
      c.save();
      c.globalCompositeOperation = 'lighter';
      var prg = c.createLinearGradient(0, pcFB, 0, pcB);
      prg.addColorStop(0, 'rgba(224,128,96,' + (0.34 * pcLit).toFixed(3) + ')');
      prg.addColorStop(1, 'rgba(224,128,96,0)');
      c.fillStyle = prg;
      c.beginPath();
      c.moveTo(pcL, pcFB); c.lineTo(pcR, pcFB);
      c.lineTo(pcR + (x + z.w - pcR) * 0.7, pcB);
      c.lineTo(pcL - (pcL - x) * 0.7, pcB);
      c.closePath(); c.fill();
      c.restore();
    } else if (z.kind === 'coralhall') {
      // 珊瑚大厅（ch542「到了一处用各色珊瑚，装饰起来的艳丽大厅。厅内中心处，放着一张
      // 洁白晶莹的玉桌，还有数把同样用美玉雕成的椅子。四角则各有一件古色古香的小鼎，
      // 鼎中插着一只手指粗细的黑色香烛，隐隐有一股清香」）。
      // 这场的底不是「洞窟」也不是「殿堂」—— 它是「艳」：红珊瑚当墙饰，玉器当家具，
      // 黑香烛是唯一的暗点。少了那四支黑烛，整间就是一座红洞。
      var chLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var chB = y + z.h;
      var chClk = P.clock || 0;
      // 墙：暗紫底，越往下越暖
      var chg = c.createLinearGradient(0, y, 0, y + z.h);
      chg.addColorStop(0, 'rgba(34,22,32,1)');
      chg.addColorStop(0.42, 'rgba(52,30,38,1)');
      chg.addColorStop(0.72, 'rgba(44,26,32,1)');
      chg.addColorStop(1, 'rgba(26,18,22,1)');
      c.globalAlpha = 1;
      c.fillStyle = chg; c.fillRect(x, y, z.w, z.h);
      // 洞顶：上半屏不能空着。第一版整块只有渐变，实拍上半屏是一片空墙，
      // 「厅」的感觉全无 —— 补一道石穹 + 穹口一线受光，把空间圈起来。
      var chVault = y + z.h * 0.115;
      c.globalAlpha = 0.92;
      var chvg = c.createLinearGradient(0, y, 0, chVault + 34);
      chvg.addColorStop(0, 'rgba(18,11,16,1)');
      chvg.addColorStop(0.62, 'rgba(36,22,30,1)');
      chvg.addColorStop(1, 'rgba(50,29,37,1)');
      c.fillStyle = chvg;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + z.w, y);
      c.lineTo(x + z.w, chVault);
      for (var cvi = 12; cvi >= 0; cvi--) {
        c.lineTo(x + z.w * cvi / 12, chVault + Math.sin(cvi / 12 * Math.PI) * 34);
      }
      c.closePath(); c.fill();
      c.globalAlpha = 0.22 * chLit;
      c.strokeStyle = 'rgba(200,132,116,.95)';
      c.lineWidth = 2.2;
      c.beginPath();
      for (var cvj = 0; cvj <= 12; cvj++) {
        var cvX = x + z.w * cvj / 12;
        var cvY = chVault + Math.sin(cvj / 12 * Math.PI) * 34;
        if (cvj === 0) c.moveTo(cvX, cvY); else c.lineTo(cvX, cvY);
      }
      c.stroke();
      // 珊瑚：六丛长在墙脚，丛内四到七枝、基部粗顶端细、各自分叉。
      // 第一版 22 根等距从地板长到半空（最长 378px，比人高十倍），
      // 读成一片红芦苇 / 红栅栏 —— 珊瑚是「一丛一丛」的摆件，不是背景林。
      var chClump = [0.045, 0.185, 0.315, 0.665, 0.825, 0.955];
      var chBaseY = y + z.h * 0.596;
      c.lineCap = 'round';
      for (var cc = 0; cc < chClump.length; cc++) {
        var ccx = x + z.w * chClump[cc];
        var ccN = 4 + (cc % 4);
        var ccH = z.h * (0.078 + ((cc * 37) % 55) / 1300);
        for (var cb2 = 0; cb2 < ccN; cb2++) {
          var cdir = (cb2 % 2 ? 1 : -1);
          var csx = ccx + (cb2 - ccN / 2) * (2.4 + (cc % 3));
          var cH = ccH * (0.62 + ((cb2 * 41) % 60) / 130);
          var cBend = cdir * (6 + ((cb2 * 23) % 13));
          var ccol = ['176,66,68', '198,96,96', '148,58,72', '210,124,104', '164,74,96',
            '196,158,120', '178,130,158'][(cc + cb2) % 7];
          c.globalAlpha = (0.46 + ((cb2 * 17) % 34) / 100) * chLit;
          c.strokeStyle = 'rgba(' + ccol + ',1)';
          c.lineWidth = 4.6 - (cb2 % 3) * 1.1;
          c.beginPath();
          c.moveTo(csx, chBaseY);
          c.quadraticCurveTo(csx + cBend * 0.4, chBaseY - cH * 0.55, csx + cBend, chBaseY - cH);
          c.stroke();
          // 分叉：往外撇，长度逐级减半
          c.lineWidth = 2.4 - (cb2 % 2) * 0.5;
          for (var cbr = 1; cbr <= 2; cbr++) {
            var cbf = 0.34 + cbr * 0.26;
            var cmx = csx + cBend * cbf * 0.9;
            var cmy = chBaseY - cH * cbf;
            var cbl = cH * (0.32 - cbr * 0.055);
            c.beginPath();
            c.moveTo(cmx, cmy);
            c.quadraticCurveTo(cmx + cdir * cbl * 0.7, cmy - cbl * 0.2, cmx + cdir * cbl, cmy - cbl * 0.72);
            c.stroke();
          }
        }
      }
      c.lineCap = 'butt';
      // 地面：玉石反光的地砖
      var chFloor = y + z.h * (z.floorFrac == null ? 0.555 : +z.floorFrac);
      var chf = c.createLinearGradient(0, chFloor, 0, chB);
      chf.addColorStop(0, 'rgba(150,132,128,1)');
      chf.addColorStop(0.35, 'rgba(112,96,96,1)');
      chf.addColorStop(1, 'rgba(64,54,58,1)');
      c.globalAlpha = 1;
      c.fillStyle = chf; c.fillRect(x, chFloor, z.w, chB - chFloor);
      // 地砖横缝：按透视递增间距，等距就成棋盘
      c.globalAlpha = 0.16;
      c.strokeStyle = 'rgba(32,24,26,.9)';
      c.lineWidth = 1.1;
      var chAcc = 10;
      for (var chl = chFloor + chAcc; chl < chB; chAcc *= 1.24, chl += chAcc) {
        c.beginPath(); c.moveTo(x, chl); c.lineTo(x + z.w, chl); c.stroke();
      }
      // 墙脚一线暗影：地墙不分开，整间就糊成一片
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(18,12,14,1)';
      c.fillRect(x, chFloor - 4, z.w, 8);
      // 玉砖反光：地板占了下半屏，只有横缝的话读成一块木地板。
      // 铺一层从厅心往外衰减的冷光，再横着几道被拉长的反光条，才像「玉」。
      c.save();
      c.globalCompositeOperation = 'lighter';
      var chSheen = c.createRadialGradient(x + z.w * 0.5, chFloor + z.h * 0.09, 4,
        x + z.w * 0.5, chFloor + z.h * 0.09, z.w * 0.62);
      chSheen.addColorStop(0, 'rgba(176,196,196,' + (0.16 * chLit).toFixed(3) + ')');
      chSheen.addColorStop(0.55, 'rgba(150,168,172,' + (0.07 * chLit).toFixed(3) + ')');
      chSheen.addColorStop(1, 'rgba(140,156,164,0)');
      c.globalAlpha = 1;
      c.fillStyle = chSheen;
      c.fillRect(x, chFloor, z.w, chB - chFloor);
      for (var chSh = 0; chSh < 5; chSh++) {
        var chShY = chFloor + (chB - chFloor) * (0.08 + chSh * 0.13);
        c.globalAlpha = (0.10 - chSh * 0.014) * chLit;
        c.fillStyle = 'rgba(214,226,224,1)';
        c.beginPath();
        c.ellipse(x + z.w * 0.5, chShY, z.w * (0.24 + chSh * 0.07), 2.4 + chSh * 0.7, 0, 0, 6.283);
        c.fill();
      }
      c.restore();
      // 四角古鼎 + 黑香烛。第一版是一排四个无足的陶罐（底平、无耳、无腿），
      // 读成「四只花盆插着一根香」。鼎要三足 + 双耳 + 口沿，才认得出是鼎。
      function chDingAt(ddx, dby, ddw, dim) {
        var dh = ddw * 1.5;
        c.globalAlpha = (0.96 - dim * 0.28) * chLit;
        var dgd = c.createLinearGradient(ddx - ddw, dby - dh, ddx + ddw, dby);
        dgd.addColorStop(0, 'rgba(140,118,76,1)');
        dgd.addColorStop(1, 'rgba(56,46,32,1)');
        c.fillStyle = dgd;
        // 三足：先画，让鼎腹压住腿根
        for (var dl = -1; dl <= 1; dl++) {
          var dlx = ddx + dl * ddw * 0.60;
          c.beginPath();
          c.moveTo(dlx - ddw * 0.11, dby - dh * 0.34);
          c.lineTo(dlx + ddw * 0.11, dby - dh * 0.34);
          c.lineTo(dlx + ddw * 0.055, dby + dh * 0.40);
          c.lineTo(dlx - ddw * 0.055, dby + dh * 0.40);
          c.closePath(); c.fill();
        }
        // 鼓腹
        c.beginPath();
        c.moveTo(ddx - ddw, dby - dh * 0.92);
        c.quadraticCurveTo(ddx - ddw * 1.08, dby - dh * 0.30, ddx - ddw * 0.50, dby - dh * 0.04);
        c.lineTo(ddx + ddw * 0.50, dby - dh * 0.04);
        c.quadraticCurveTo(ddx + ddw * 1.08, dby - dh * 0.30, ddx + ddw, dby - dh * 0.92);
        c.closePath(); c.fill();
        // 双耳
        c.globalAlpha = (0.86 - dim * 0.28) * chLit;
        c.strokeStyle = 'rgba(154,130,86,1)';
        c.lineWidth = 1.8;
        c.beginPath(); c.arc(ddx - ddw * 0.84, dby - dh * 0.86, ddw * 0.26, 0.5, 4.3); c.stroke();
        c.beginPath(); c.arc(ddx + ddw * 0.84, dby - dh * 0.86, ddw * 0.26, 5.1, 2.6); c.stroke();
        // 口沿（两口：外沿亮、内沿暗，读得出「是空的」）
        c.globalAlpha = (0.92 - dim * 0.22) * chLit;
        c.fillStyle = 'rgba(162,138,92,1)';
        c.beginPath(); c.ellipse(ddx, dby - dh * 0.94, ddw * 1.04, ddw * 0.24, 0, 0, 6.283); c.fill();
        c.globalAlpha = 0.52;
        c.fillStyle = 'rgba(28,20,16,1)';
        c.beginPath(); c.ellipse(ddx, dby - dh * 0.96, ddw * 0.70, ddw * 0.15, 0, 0, 6.283); c.fill();
        // 黑香烛：手指粗，一点火头在顶
        c.globalAlpha = (0.94 - dim * 0.22) * chLit;
        c.fillStyle = 'rgba(20,16,18,1)';
        c.fillRect(ddx - ddw * 0.10, dby - dh * 1.66, ddw * 0.20, dh * 0.72);
        var dfl = 0.70 + 0.30 * Math.abs(Math.sin(chClk * 2.2 + ddx * 0.05));
        c.globalAlpha = 0.92 * dfl * chLit;
        c.fillStyle = 'rgba(252,198,114,1)';
        c.beginPath(); c.ellipse(ddx, dby - dh * 1.72, ddw * 0.10, ddw * 0.21, 0, 0, 6.283); c.fill();
        // 一线青烟：出得太长会读成一根绳子
        c.globalAlpha = 0.15 * chLit;
        c.strokeStyle = 'rgba(206,214,206,.95)';
        c.lineWidth = 1.0;
        c.beginPath();
        c.moveTo(ddx, dby - dh * 1.86);
        c.quadraticCurveTo(ddx + ddw * 0.66, dby - dh * 2.34, ddx - ddw * 0.24, dby - dh * 2.92);
        c.stroke();
      }
      chDingAt(x + z.w * 0.22, chBaseY + 5, 15, 0);
      chDingAt(x + z.w * 0.80, chBaseY + 5, 15, 0);
      // 厅心白玉桌 + 两把玉椅。桌面只有一条 3px 白线 + 两条细腿时，实拍读成
      // 「一张白长凳」；桌宽再一收、厚度给到 7px、补一道后沿透视面，才立得住。
      var tbW = z.w * (z.tableW == null ? 0.30 : +z.tableW);
      var tbX = x + z.w * (z.tableX == null ? 0.5 : +z.tableX) - tbW / 2;
      var tbTop = chFloor + z.h * 0.012;
      var tbThick = 7.5;
      var tbLegB = chFloor + z.h * 0.086;
      // 地面落影
      c.globalAlpha = 0.26;
      c.fillStyle = 'rgba(14,9,12,1)';
      c.beginPath();
      c.ellipse(tbX + tbW * 0.5, tbLegB + 2.5, tbW * 0.54, 6, 0, 0, 6.283);
      c.fill();
      // 后腿（压暗、内收，先画）
      c.globalAlpha = 0.55;
      c.fillStyle = 'rgba(168,180,174,1)';
      c.fillRect(tbX + 16, tbTop + tbThick, 4.6, tbLegB - tbTop - tbThick);
      c.fillRect(tbX + tbW - 21, tbTop + tbThick, 4.6, tbLegB - tbTop - tbThick);
      // 桌面：后沿那一条窄面（透视）+ 前立面
      c.globalAlpha = 0.95;
      c.fillStyle = 'rgba(228,236,230,1)';
      c.beginPath();
      c.moveTo(tbX + tbW * 0.07, tbTop - 4);
      c.lineTo(tbX + tbW * 0.93, tbTop - 4);
      c.lineTo(tbX + tbW, tbTop);
      c.lineTo(tbX, tbTop);
      c.closePath(); c.fill();
      c.globalAlpha = 0.99;
      var tbg = c.createLinearGradient(0, tbTop, 0, tbTop + tbThick);
      tbg.addColorStop(0, 'rgba(252,254,248,1)');
      tbg.addColorStop(1, 'rgba(186,198,194,1)');
      c.fillStyle = tbg;
      c.fillRect(tbX, tbTop, tbW, tbThick);
      // 桌牙：面板下一道浅槽，桌子的「下沿」才不是一条直线
      c.globalAlpha = 0.38;
      c.fillStyle = 'rgba(92,106,102,1)';
      c.fillRect(tbX + 6, tbTop + tbThick, tbW - 12, 1.8);
      // 前腿（外二，粗一档）
      c.globalAlpha = 0.94;
      c.fillStyle = 'rgba(222,230,224,1)';
      c.fillRect(tbX + 6, tbTop + tbThick, 6, tbLegB - tbTop - tbThick);
      c.fillRect(tbX + tbW - 12, tbTop + tbThick, 6, tbLegB - tbTop - tbThick);
      // 玉椅：左右各一（座面 + 椅背 + 两条腿）。椅背别画成 3px 的细杆，
      // 那个尺寸在 480 宽的画面里读成栅栏柱。
      for (var tci = 0; tci < 2; tci++) {
        var tcx = tbX + (tci ? tbW + 6 : -31);
        c.globalAlpha = 0.90;
        c.fillStyle = 'rgba(214,222,216,1)';
        c.fillRect(tcx, tbTop + 1, 25, 4.6);                     // 座面
        c.fillRect(tcx + (tci ? 20 : 0), tbTop - 19, 5, 20);      // 椅背（朝外）
        c.fillRect(tcx + 3, tbTop + 5, 4, tbLegB - tbTop - 4);    // 腿
        c.fillRect(tcx + 18, tbTop + 5, 4, tbLegB - tbTop - 4);
      }
    } else if (z.kind === 'forge') {
      // 地火炼器室（ch546「里面通红一片，隐隐有炙热之感从门内涌出」「一个十余丈大的方形台子，
      // 里面满是咆哮炙热的火红之焰在池内乱窜。而在平台的四周，已布置好了一个复杂巨大的炼制法阵」）。
      // 三层缺一层就散：① 墙 + 拱形小门（门是来路，没它读成野外）② 方形石台（台沿要厚）
      // ③ 池里的火（不能是一片红渐变，要火舌 + 台沿被烧红的亮边）。
      var fgLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var fgB = y + z.h;
      var fgClk = P.clock || 0;
      var fgFloor = y + z.h * (z.floorFrac == null ? 0.555 : +z.floorFrac);
      // 墙：暗红岩壁，上暗下亮
      var fgg = c.createLinearGradient(0, y, 0, fgFloor);
      fgg.addColorStop(0, 'rgba(38,24,22,1)');
      fgg.addColorStop(0.55, 'rgba(58,32,26,1)');
      fgg.addColorStop(1, 'rgba(74,42,32,1)');
      c.globalAlpha = 1;
      c.fillStyle = fgg; c.fillRect(x, y, z.w, fgFloor - y);
      // 岩层：一亮一暗成对，走向不一致才不像棚布
      for (var fi = 0; fi < 9; fi++) {
        var ffx = x + ((fi * 197 + 41) % Math.max(1, Math.round(z.w)));
        var ffy = y + (fgFloor - y) * (0.12 + (fi % 5) * 0.16);
        var ffw = z.w * (0.05 + (fi % 3) * 0.03);
        c.globalAlpha = 0.16;
        c.strokeStyle = 'rgba(112,66,48,.95)';
        c.lineWidth = 4 + (fi % 3) * 3;
        c.beginPath();
        c.moveTo(ffx, ffy);
        c.quadraticCurveTo(ffx + ffw * 0.5, ffy + 6, ffx + ffw, ffy + 3);
        c.stroke();
      }
      // 拱形小门：青玉璧上裂开的一道（lit 0 关门 / 1 门开）
      var dgX = x + z.w * (z.doorX == null ? 0.085 : +z.doorX);
      var dgW = z.w * 0.14, dgH = z.h * 0.125;
      var dgB = fgFloor + 2;
      c.globalAlpha = 0.96;
      c.fillStyle = 'rgba(60,72,66,1)';
      c.beginPath();
      c.moveTo(dgX - dgW / 2, dgB);
      c.lineTo(dgX - dgW / 2, dgB - dgH * 0.62);
      c.quadraticCurveTo(dgX, dgB - dgH * 1.16, dgX + dgW / 2, dgB - dgH * 0.62);
      c.lineTo(dgX + dgW / 2, dgB);
      c.closePath(); c.fill();
      var dLit = z.lit == null ? 1 : clamp(+z.lit, 0, 1);
      c.globalAlpha = 0.30 + 0.62 * dLit;
      var dgl = c.createLinearGradient(0, dgB - dgH, 0, dgB);
      dgl.addColorStop(0, 'rgba(226,132,86,' + (0.86 * dLit).toFixed(3) + ')');
      dgl.addColorStop(1, 'rgba(186,78,52,' + (0.90 * dLit).toFixed(3) + ')');
      c.fillStyle = dgl;
      c.beginPath();
      c.moveTo(dgX - dgW * 0.38, dgB);
      c.lineTo(dgX - dgW * 0.38, dgB - dgH * 0.60);
      c.quadraticCurveTo(dgX, dgB - dgH * 1.02, dgX + dgW * 0.38, dgB - dgH * 0.60);
      c.lineTo(dgX + dgW * 0.38, dgB);
      c.closePath(); c.fill();
      // 地面：石板，被地火映成暖灰
      var fgf = c.createLinearGradient(0, fgFloor, 0, fgB);
      fgf.addColorStop(0, 'rgba(104,82,74,1)');
      fgf.addColorStop(0.45, 'rgba(78,60,56,1)');
      fgf.addColorStop(1, 'rgba(48,36,34,1)');
      c.globalAlpha = 1;
      c.fillStyle = fgf; c.fillRect(x, fgFloor, z.w, fgB - fgFloor);
      // 石板缝：横缝贯通、竖缝各错半格
      c.globalAlpha = 0.30;
      c.strokeStyle = 'rgba(26,18,16,.9)';
      c.lineWidth = 1.1;
      var fAcc = 14, fRow = 0;
      for (var fy2 = fgFloor + fAcc; fy2 < fgB; fAcc *= 1.26, fRow++) {
        c.beginPath(); c.moveTo(x, fy2); c.lineTo(x + z.w, fy2); c.stroke();
        for (var fx2 = (fRow % 2) * 26; fx2 < z.w; fx2 += 52) {
          c.beginPath(); c.moveTo(x + fx2, fy2); c.lineTo(x + fx2, fy2 + fAcc); c.stroke();
        }
        fy2 += fAcc;
      }
      // 方形石台：顶面（梯形）+ 前壁（短一条）+ 边沿受光。
      // 第一版只画了一个梯形「前壁」，实拍读成一块竖着的灰板、火像贴在板前面。
      // 有顶面才叫「台」，池子才开得进台里。
      var ftTop = y + z.h * (z.pitTop == null ? 0.395 : +z.pitTop);
      var ftBot = fgFloor + z.h * 0.030;
      var ftDepth = z.h * 0.088;                        // 台顶进深（透视）
      var ftL = x + z.w * 0.20, ftR = x + z.w * 0.97;
      var ftIn = z.w * 0.075;
      // 台顶面
      c.globalAlpha = 0.99;
      var ftg2 = c.createLinearGradient(0, ftTop, 0, ftTop + ftDepth);
      ftg2.addColorStop(0, 'rgba(102,82,72,1)');
      ftg2.addColorStop(1, 'rgba(140,108,92,1)');
      c.fillStyle = ftg2;
      c.beginPath();
      c.moveTo(ftL + ftIn, ftTop);
      c.lineTo(ftR - ftIn, ftTop);
      c.lineTo(ftR, ftTop + ftDepth);
      c.lineTo(ftL, ftTop + ftDepth);
      c.closePath(); c.fill();
      // 前壁
      var fwg = c.createLinearGradient(0, ftTop + ftDepth, 0, ftBot);
      fwg.addColorStop(0, 'rgba(78,58,50,1)');
      fwg.addColorStop(1, 'rgba(44,32,28,1)');
      c.fillStyle = fwg;
      c.fillRect(ftL, ftTop + ftDepth, ftR - ftL, ftBot - ftTop - ftDepth);
      // 台壁砌石：一整块实色读成木箱，横竖错缝才读成石台
      c.globalAlpha = 0.26;
      c.strokeStyle = 'rgba(20,12,10,.9)';
      c.lineWidth = 1.1;
      var fRowN = 0;
      for (var fbye = ftTop + ftDepth + 20; fbye < ftBot; fbye += 24, fRowN++) {
        c.beginPath(); c.moveTo(ftL, fbye); c.lineTo(ftR, fbye); c.stroke();
        for (var fbx = ftL + (fRowN % 2) * 30; fbx < ftR; fbx += 60) {
          c.beginPath(); c.moveTo(fbx, fbye); c.lineTo(fbx, fbye + 24); c.stroke();
        }
      }
      // 台面：几道横缝顺着透视走
      c.globalAlpha = 0.18;
      for (var ftl = 1; ftl <= 3; ftl++) {
        var ftv = ftl / 4;
        c.beginPath();
        c.moveTo(ftL + ftIn * (1 - ftv), ftTop + ftDepth * ftv);
        c.lineTo(ftR - ftIn * (1 - ftv), ftTop + ftDepth * ftv);
        c.stroke();
      }
      // 台沿被地火烧红：顶面前沿最实，后沿虚一道
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.34 * fgLit;
      c.strokeStyle = 'rgba(250,156,98,1)';
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(ftL, ftTop + ftDepth + 1); c.lineTo(ftR, ftTop + ftDepth + 1); c.stroke();
      c.globalAlpha = 0.15 * fgLit;
      c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(ftL + ftIn, ftTop + 1); c.lineTo(ftR - ftIn, ftTop + 1); c.stroke();
      c.restore();
      // 火池：开在台顶面中间（不在前壁上）
      var fpCx = (ftL + ftR) / 2;
      var fpRx = (ftR - ftL) * 0.29, fpRy = fpRx * 0.30;
      var fpCy = ftTop + ftDepth * 0.54;
      // 池沿：外一圈暗边 + 内一圈烧红的砖
      c.globalAlpha = 0.94;
      c.fillStyle = 'rgba(30,14,10,1)';
      c.beginPath(); c.ellipse(fpCx, fpCy, fpRx * 1.10, fpRy * 1.10, 0, 0, 6.283); c.fill();
      c.globalAlpha = 0.42 * fgLit;
      c.strokeStyle = 'rgba(232,132,80,1)';
      c.lineWidth = 2.6;
      c.beginPath(); c.ellipse(fpCx, fpCy, fpRx * 1.10, fpRy * 1.10, 0, 0, 6.283); c.stroke();
      // 火：池内一团底火 + 五条高低不一的火舌
      // （等距七条读成一排栅栏）
      c.save();
      c.globalCompositeOperation = 'lighter';
      var fpg = c.createRadialGradient(fpCx, fpCy + fpRy * 0.2, 2, fpCx, fpCy, fpRx * 1.06);
      fpg.addColorStop(0, 'rgba(255,236,190,' + (0.90 * fgLit).toFixed(3) + ')');
      fpg.addColorStop(0.34, 'rgba(250,150,64,' + (0.62 * fgLit).toFixed(3) + ')');
      fpg.addColorStop(1, 'rgba(206,66,32,0)');
      c.globalAlpha = 1;
      c.fillStyle = fpg;
      c.beginPath(); c.ellipse(fpCx, fpCy, fpRx * 1.02, fpRy * 1.02, 0, 0, 6.283); c.fill();
      var fkPos = [-0.80, -0.52, -0.10, 0.34, 0.68];
      for (var fk = 0; fk < fkPos.length; fk++) {
        var fkx = fpCx + fpRx * fkPos[fk];
        var fkh = fpRy * (1.15 + ((fk * 47) % 100) / 100 * 1.05);
        var fkw = 0.72 + 0.28 * Math.sin(fgClk * 3.1 + fk * 1.7);
        c.globalAlpha = (0.30 + 0.26 * fkw) * fgLit;
        var fkg = c.createLinearGradient(0, fpCy, 0, fpCy - fkh);
        fkg.addColorStop(0, 'rgba(255,214,150,.95)');
        fkg.addColorStop(0.5, 'rgba(246,132,52,.55)');
        fkg.addColorStop(1, 'rgba(212,64,28,0)');
        c.fillStyle = fkg;
        c.beginPath();
        c.moveTo(fkx - 7 * fkw, fpCy + 2);
        c.quadraticCurveTo(fkx - 3, fpCy - fkh * 0.62, fkx + ((fk % 2) ? 4 : -4) * fkw, fpCy - fkh);
        c.quadraticCurveTo(fkx + 4, fpCy - fkh * 0.5, fkx + 7 * fkw, fpCy + 2);
        c.closePath(); c.fill();
      }
      // 炉火把台前的地面映红一片
      var flg = c.createRadialGradient(fpCx, ftBot, 6, fpCx, ftBot, z.w * 0.42);
      flg.addColorStop(0, 'rgba(236,110,52,' + (0.26 * fgLit).toFixed(3) + ')');
      flg.addColorStop(1, 'rgba(236,110,52,0)');
      c.globalAlpha = 1;
      c.fillStyle = flg;
      c.beginPath(); c.ellipse(fpCx, ftBot, z.w * 0.42, z.h * 0.16, 0, 0, 6.283); c.fill();
      c.restore();
      // 平台四周的炼制法阵：地上一圈大环 + 两圈内环 + 十个阵位。
      // 第一版贴着台子前沿画，读成一块紫边地毯 —— 环得铺在台前的地面上。
      var arCx = fpCx, arCy = ftBot + z.h * 0.105;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (var an2 = 0; an2 < 3; an2++) {
        var anRx = z.w * (0.455 - an2 * 0.062), anRy = z.h * (0.105 - an2 * 0.020);
        c.globalAlpha = (0.26 - an2 * 0.05) * fgLit;
        c.strokeStyle = 'rgba(196,150,236,1)';
        c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(arCx, arCy, anRx, anRy, 0, 0, 6.283); c.stroke();
      }
      for (var ap2 = 0; ap2 < 10; ap2++) {
        var apa = ap2 / 10 * 6.283;
        var apx = arCx + Math.cos(apa) * z.w * 0.455;
        var apy = arCy + Math.sin(apa) * z.h * 0.105;
        c.globalAlpha = (0.30 + 0.22 * Math.abs(Math.sin(fgClk * 1.5 + ap2))) * fgLit;
        c.fillStyle = 'rgba(212,178,246,1)';
        c.beginPath(); c.ellipse(apx, apy, 3.6, 1.7, 0, 0, 6.283); c.fill();
      }
      c.restore();
    } else if (z.kind === 'bones') {
      // 雷鹏骨翅（ch547「一对丈许大小、白骨磷磷的骨翅」「一只缺少上半截翅尖部分，
      // 另一只则破烂烂残缺不全」「这些残骨银光闪闪，散发出一股庞大的威压」）。
      // 一坑：画成一片白色羽翼就成了「天使翅膀」。骨翅只剩骨 —— 一根主骨 + 六根梁骨，
      // 梁骨之间必须空着。缺的半截翅尖要真的缺，否则「残缺不全」这句白写。
      var bnLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var bnClk = P.clock || 0;
      var bnCx = x + z.w * 0.5, bnBase = y + z.h * 0.94;
      // 尺寸按「丈许」收：第一版画到 306px 高（人的八倍），实拍成了一副撑在
      // 火池上方的 X 形脚手架。丈许约合人高的两倍，一百出头顶够。
      var bnSpan = z.w * 0.30, bnUp = z.h * 0.34;
      var bnPulse = 0.74 + 0.26 * Math.abs(Math.sin(bnClk * 0.9));
      // 银光垫在骨下面
      c.save();
      c.globalCompositeOperation = 'lighter';
      var bng = c.createRadialGradient(bnCx, bnBase - bnUp * 0.42, 3, bnCx, bnBase - bnUp * 0.42, bnSpan * 1.65);
      bng.addColorStop(0, 'rgba(198,222,236,' + (0.20 * bnLit * bnPulse).toFixed(3) + ')');
      bng.addColorStop(1, 'rgba(150,186,208,0)');
      c.globalAlpha = 1;
      c.fillStyle = bng;
      c.beginPath(); c.arc(bnCx, bnBase - bnUp * 0.42, bnSpan * 1.65, 0, 6.283); c.fill();
      c.restore();
      // 一只翅 = 前缘骨（臂 + 指）+ 腕点扇开的四根指骨 + 一层极淡的膜。
      // 第一版把梁骨从主骨上垂直挂下来，读成一把倒挂的伞骨；
      // 「翅」要成立，指骨必须全部从腕点张开，扇面才出得来。
      function bnWing(dir, cut) {
        var rootX = bnCx + dir * 7, rootY = bnBase;
        var wrX = bnCx + dir * bnSpan * 0.56, wrY = bnBase - bnUp * 0.74;
        var tipX = bnCx + dir * bnSpan * (cut ? 0.78 : 1.0);
        var tipY = bnBase - bnUp * (cut ? 0.90 : 1.0);
        // 膜：极淡一层银，先给个轮廓
        c.globalAlpha = 0.13 * bnLit;
        c.fillStyle = 'rgba(188,214,232,1)';
        c.beginPath();
        c.moveTo(rootX, rootY);
        c.quadraticCurveTo(bnCx + dir * bnSpan * 0.30, bnBase - bnUp * 0.40, wrX, wrY);
        c.lineTo(tipX, tipY);
        c.quadraticCurveTo(bnCx + dir * bnSpan * 0.86, bnBase - bnUp * 0.26, rootX, rootY);
        c.closePath(); c.fill();
        // 轮廓亮边
        c.globalAlpha = 0.34 * bnLit;
        c.strokeStyle = 'rgba(214,234,246,.95)';
        c.lineWidth = 1.9;
        c.beginPath();
        c.moveTo(rootX, rootY);
        c.lineTo(tipX, tipY);
        c.quadraticCurveTo(bnCx + dir * bnSpan * 0.88, bnBase - bnUp * 0.26, rootX, rootY);
        c.stroke();
        // 前缘骨：臂骨 + 指骨
        c.globalAlpha = 0.96 * bnLit;
        c.strokeStyle = 'rgba(244,246,238,.97)';
        c.lineCap = 'round';
        c.lineWidth = 3.4;
        c.beginPath();
        c.moveTo(rootX, rootY);
        c.quadraticCurveTo(bnCx + dir * bnSpan * 0.22, bnBase - bnUp * 0.42, wrX, wrY);
        c.stroke();
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(wrX, wrY);
        c.quadraticCurveTo(bnCx + dir * bnSpan * 0.84, bnBase - bnUp * 0.92, tipX, tipY);
        c.stroke();
        // 指骨：从腕点朝外下方张开 —— 扇面
        for (var bi = 0; bi < 4; bi++) {
          if (cut && bi >= 3) continue;
          var bang = 0.26 + bi * 0.40;
          var bfl = bnUp * (0.64 - bi * 0.085) * (cut ? 0.80 : 1);
          var bx2 = wrX + dir * Math.cos(bang) * bfl * 0.62;
          var by2 = wrY + Math.sin(bang) * bfl * 0.92;
          c.lineWidth = 2.3 - bi * 0.24;
          c.globalAlpha = (0.94 - bi * 0.10) * bnLit;
          c.beginPath();
          c.moveTo(wrX, wrY);
          c.quadraticCurveTo(wrX + dir * bfl * 0.34, wrY + bfl * 0.46, bx2, by2);
          c.stroke();
        }
        // 腕关节：没有它，指骨像几根白线
        c.globalAlpha = 0.92 * bnLit;
        c.fillStyle = 'rgba(248,248,240,.95)';
        c.beginPath(); c.arc(wrX, wrY, 2.8, 0, 6.283); c.fill();
        c.lineCap = 'butt';
        // 断口：这一只缺上半截翅尖 —— 补齐两道毛刺，才读得出「断了」而不是「画短了」
        if (cut) {
          c.globalAlpha = 0.72 * bnLit;
          c.strokeStyle = 'rgba(236,240,232,.95)';
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(tipX - dir * 4, tipY + 8);
          c.lineTo(tipX + dir * 3, tipY + 1);
          c.lineTo(tipX - dir * 2, tipY - 6);
          c.stroke();
          c.beginPath();
          c.moveTo(tipX - dir * 13, tipY + 21);
          c.lineTo(tipX - dir * 6, tipY + 14);
          c.stroke();
        }
      }
      bnWing(-1, 0.72);
      bnWing(1, 1);
      // 残骨里还含着的雷力：几道细电弧，隔一会儿闪一下
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(206,236,252,.9)';
      c.lineWidth = 0.9;
      for (var ae = 0; ae < 6; ae++) {
        if (Math.sin(bnClk * 3.4 + ae * 2.1) < 0.1) continue;
        var aex = bnCx + (ae % 2 ? 1 : -1) * bnSpan * (0.10 + ae * 0.075);
        var aey = bnBase - bnUp * (0.26 + (ae % 3) * 0.15);
        c.globalAlpha = 0.16 + 0.22 * bnLit;
        c.beginPath();
        c.moveTo(aex, aey);
        c.lineTo(aex + 4, aey - 5);
        c.lineTo(aex + 1, aey - 9);
        c.lineTo(aex + 6, aey - 14);
        c.stroke();
      }
      c.restore();
    } else if (z.kind === 'jadecell') {
      // 珊瑚壁里的密室（ch543「一面火红的石壁，是珊瑚礁削成的」「四壁满是麻点一样的小圆坑」
      // 「除了一块青光闪闪的玉榻外，再无他物」）。这里不是洞窟，也不是砖墙：
      // 整面是青玉，唯一的纹理就是麻点。第一版借了通用 wall（错缝石砌），
      // 实拍整间读成柴房 —— 砖缝一上，玉就没了。
      var jcLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      c.globalAlpha = 1;
      var jcg = c.createLinearGradient(0, y, 0, y + z.h);
      jcg.addColorStop(0, 'rgba(34,44,43,1)');
      jcg.addColorStop(0.45, 'rgba(50,64,61,1)');
      jcg.addColorStop(1, 'rgba(38,50,48,1)');
      c.fillStyle = jcg; c.fillRect(x, y, z.w, z.h);
      // 玉的絮纹：几道极淡的斜纹，走向、粗细都不一
      for (var jv = 0; jv < 7; jv++) {
        var jvx = x + z.w * ((jv * 137 + 29) % 100) / 100;
        var jvy = y + z.h * ((jv * 71 + 17) % 90) / 100;
        c.globalAlpha = 0.05 * jcLit;
        c.strokeStyle = 'rgba(160,192,182,.95)';
        c.lineWidth = 2 + (jv % 3) * 1.6;
        c.beginPath();
        c.moveTo(jvx, jvy);
        c.quadraticCurveTo(jvx + 20, jvy - 9, jvx + 46 + (jv % 3) * 14, jvy - 2);
        c.stroke();
      }
      // 麻点：暗芯 + 上缘一点亮边。等距排就是打孔板，位置必须乱
      // 取点必须散列：第一版用 (jp*167)%w / (jp*113)%h，两个取模都是线性步进，
      // 几百个点连成一条斜线，实拍就是「一串珠子挂在墙上」。
      function jHash(n) { var v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }
      var jpN = Math.min(80, Math.max(20, Math.round(z.w * z.h / 2200)));
      for (var jp = 0; jp < jpN; jp++) {
        var jpx = x + jHash(jp * 1.7 + 3.1) * z.w;
        var jpy = y + jHash(jp * 2.3 + 7.7) * z.h * 0.96;
        var jpr = 1.5 + jHash(jp * 3.7) * 2.3;
        c.globalAlpha = 0.52;
        c.fillStyle = 'rgba(14,22,22,1)';
        c.beginPath(); c.arc(jpx, jpy, jpr, 0, 6.283); c.fill();
        c.globalAlpha = 0.16 * jcLit;
        c.strokeStyle = 'rgba(190,216,206,.95)';
        c.lineWidth = 0.9;
        c.beginPath(); c.arc(jpx, jpy - 0.4, jpr * 1.06, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      }
      // 墙脚一线暗影
      c.globalAlpha = 0.30;
      c.fillStyle = 'rgba(10,14,14,1)';
      c.fillRect(x, y + z.h - 6, z.w, 6);
    } else if (z.kind === 'jadefloor') {
      // 密室的地：青玉砖。横缝按透视递增间距；竖缝不给 ——
      // 满格竖缝一加，玉砖立刻变回瓷砖地面。
      var jfLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      c.globalAlpha = 1;
      var jfg2 = c.createLinearGradient(0, y, 0, y + z.h);
      jfg2.addColorStop(0, 'rgba(44,56,54,1)');
      jfg2.addColorStop(0.5, 'rgba(34,44,43,1)');
      jfg2.addColorStop(1, 'rgba(22,30,30,1)');
      c.fillStyle = jfg2; c.fillRect(x, y, z.w, z.h);
      c.globalAlpha = 0.20;
      c.strokeStyle = 'rgba(12,18,18,.9)';
      c.lineWidth = 1.1;
      var jAcc = 12;
      for (var jl = y + jAcc; jl < y + z.h; jAcc *= 1.22, jl += jAcc) {
        c.beginPath(); c.moveTo(x, jl); c.lineTo(x + z.w, jl); c.stroke();
      }
      // 玉面反光：从室里那点青光散开
      c.save();
      c.globalCompositeOperation = 'lighter';
      var jsg = c.createRadialGradient(x + z.w * 0.5, y + z.h * 0.30, 4, x + z.w * 0.5, y + z.h * 0.30, z.w * 0.62);
      jsg.addColorStop(0, 'rgba(150,206,190,' + (0.14 * jfLit).toFixed(3) + ')');
      jsg.addColorStop(1, 'rgba(150,206,190,0)');
      c.globalAlpha = 1;
      c.fillStyle = jsg;
      c.fillRect(x, y, z.w, z.h);
      c.restore();
    } else if (z.kind === 'jadetai') {
      // 玉榻（ch543「除了一块青光闪闪的玉榻外，再无他物」）。
      // 原著是一方石台，不是床架 —— 台面 + 前立面 + 台身一层青光就够，
      // 加上床腿被褥，立刻读成「客栈的床」。
      var jtLit = clamp(z.lit == null ? 1 : +z.lit, 0, 1);
      var jtClk = P.clock || 0;
      var jtPulse = 0.72 + 0.28 * Math.abs(Math.sin(jtClk * 1.1));
      // 落地影
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(8,12,12,1)';
      c.beginPath(); c.ellipse(x + z.w * 0.5, y + z.h * 0.97, z.w * 0.52, 6, 0, 0, 6.283); c.fill();
      // 台身
      var jtg = c.createLinearGradient(0, y + z.h * 0.28, 0, y + z.h);
      jtg.addColorStop(0, 'rgba(198,238,224,1)');
      jtg.addColorStop(0.5, 'rgba(152,198,186,1)');
      jtg.addColorStop(1, 'rgba(84,120,114,1)');
      c.globalAlpha = 0.96;
      c.fillStyle = jtg;
      c.beginPath();
      c.moveTo(x + z.w * 0.04, y + z.h * 0.30);
      c.lineTo(x + z.w * 0.96, y + z.h * 0.30);
      c.lineTo(x + z.w, y + z.h);
      c.lineTo(x, y + z.h);
      c.closePath(); c.fill();
      // 台面：一道椭圆亮面，压出「上面是平的」
      c.globalAlpha = 0.92;
      c.fillStyle = 'rgba(226,252,242,1)';
      c.beginPath();
      c.ellipse(x + z.w * 0.5, y + z.h * 0.30, z.w * 0.46, z.h * 0.055, 0, 0, 6.283);
      c.fill();
      c.globalAlpha = 0.34;
      c.fillStyle = 'rgba(120,168,158,1)';
      c.beginPath();
      c.ellipse(x + z.w * 0.5, y + z.h * 0.32, z.w * 0.40, z.h * 0.040, 0, 0, 6.283);
      c.fill();
      // 青光：玉榻自己会发光，密室的冷光全从这儿来
      c.save();
      c.globalCompositeOperation = 'lighter';
      var jgg = c.createRadialGradient(x + z.w * 0.5, y + z.h * 0.32, 4, x + z.w * 0.5, y + z.h * 0.32, z.w * 0.80);
      jgg.addColorStop(0, 'rgba(140,240,206,' + (0.26 * jtPulse * jtLit).toFixed(3) + ')');
      jgg.addColorStop(1, 'rgba(140,240,206,0)');
      c.globalAlpha = 1;
      c.fillStyle = jgg;
      c.fillRect(x - z.w * 0.4, y - z.h * 0.4, z.w * 1.8, z.h * 1.8);
      c.restore();
    }
    c.restore();
  }

  // 需要压低身体的动作：剪影整体下沉，动作线才不会飘在半空
  var ACT_DROP = { kneel: 7, fall: 13, herb: 8, dig: 5, sit: 11, meditate: 11 };

  function drawProps(g) {
    if (!P.props || !P.props.length) return;
    // 落地道具的 y 也是人物中心坐标，要往下补半个身位才是地面
    var hh = (((window.Sprites || {}).hanli || { height: 14 }).height) * 1.7;
    var K = clamp(hh / 34, 0.42, 1);
    for (var i = 0; i < P.props.length; i++) {
      var p = P.props[i];
      var x = sx(p.x, g), y = sy(p.y, g) + hh / 2;
      if (x < -60 || x > P.view.w + 60 || y < -60 || y > P.view.h + 60) continue;
      drawProp(p.n, x, y, 1, (p.s || 1) * K, p.t || 0, p);
    }
  }

  function drawActors(g) {
    for (var i = 0; i < P.actors.length; i++) {
      var a = P.actors[i];
      if (!a.show) continue;
      var isHero = a.id === 'hanli';
      var x = sx(a.x, g), y = sy(a.y, g);
      if (x < -80 || x > P.view.w + 80 || y < -100 || y > P.view.h + 100) continue;
      var dir = a.dir < 0 ? -1 : 1;
      // 室内场调下主角也由本层画（地面实色会盖住主画布的主角）
      var c = (window.Sprites || {})[a.spr || a.id];
      if (isHero && !P.drawHero) c = null;
      var baseH = c ? c.height : (((window.Sprites || {}).hanli || { height: 14 }).height);
      var baseW = c ? c.width : 12;
      var sc = a.scale || 1.6;
      var cw = baseW * sc, ch = baseH * sc;
      var K = clamp(ch / 34, 0.42, 1);
      var oy = (ACT_DROP[a.act] || 0) * K;
      var footY = y + ch / 2 + oy;
      if (c) {
        // ghost：元神 / 幽影。半透明 + 极轻的上下浮动，不当作活人站着。
        var gop = a.ghost ? 0.40 : 0.96;
        var gy = a.ghost ? Math.sin((P.clock || 0) * 1.7 + a.x * 0.05) * 1.5 : 0;
        ctx.save();
        ctx.globalAlpha = gop;
        ctx.translate(x, y + ch / 2 + oy + gy);
        if (dir < 0) ctx.scale(-1, 1);
        // rot：绕脚底锚点旋转。精灵只有站姿，不转就演不出「趴在溪边」；
        // 配合 writhe 的贴地痉挛线，才像毒发倒地，而不是站着发抖。
        if (a.rot) ctx.rotate(a.rot);
        ctx.drawImage(c, -cw / 2, -ch, cw, ch);
        ctx.restore();
        if (a.ghost) {
          ctx.save();
          ctx.globalAlpha = 0.16;
          ctx.strokeStyle = 'rgba(196,214,222,.95)';
          ctx.beginPath(); ctx.ellipse(x, y + ch / 2 + oy + gy, cw * 0.6, 3, 0, 0, 6.283); ctx.stroke();
          ctx.restore();
        }
      }
      // 手持道具挂在前侧手上；背篓另挂在肩后，才不会被身体遮没
      if (a.prop) {
        var pn = a.prop.n;
        var px = x + dir * (a.prop.hand || 1) * 6 * K * (a.prop.ho || 1);
        var py = footY - 12 * K + (a.prop.dy || 0) * K;
        if (pn === 'basket') { px = x - dir * 6 * K; py = footY - 21 * K; }
        drawProp(pn, px, py, dir, (a.prop.s || 1) * K * 0.85, P.clock || 0, a.prop);
      }
      if (a.act) drawAct(x, footY, a, ch);
    }
  }

  // ── 剧情道具库 ───────────────────────────────────────────
  // 统一在「挂点」原点画：y 向上为负，x 正方向是人物前方（已按 dir 镜像）。
  // 尺寸都在 20px 内，线描为主 + 一点本色，和人物水墨剪影同一套语言。
  var PROPS = {
    bottle: function (t) {          // 小绿瓶：houshan 核心机缘
      var g2 = 0.26 + Math.abs(Math.sin(t * 2.2)) * 0.16;
      ctx.fillStyle = 'rgba(112,196,154,.32)';
      ctx.strokeStyle = 'rgba(150,224,180,.95)';
      ctx.beginPath(); ctx.ellipse(0, -4, 3.4, 4.6, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-1.3, -8.4); ctx.lineTo(-1.5, -11.4);
      ctx.moveTo(1.3, -8.4); ctx.lineTo(1.5, -11.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -11.6); ctx.lineTo(2, -11.6); ctx.stroke();
      ctx.globalAlpha *= g2;
      ctx.beginPath(); ctx.arc(0, -4, 8 + g2 * 6, 0, 6.283); ctx.stroke();
    },
    bronzelamp: function (t) {      // 青铜古灯：三足灯盏托一点青焰（bianjie 场四，ch775）
      var lf2 = 0.78 + Math.abs(Math.sin(t * 2.6)) * 0.22;
      ctx.fillStyle = 'rgba(92,74,50,.92)';
      ctx.strokeStyle = 'rgba(176,142,84,.95)';
      ctx.beginPath();
      ctx.moveTo(-4.6, -7.2); ctx.lineTo(4.6, -7.2); ctx.lineTo(3.2, -2.6); ctx.lineTo(-3.2, -2.6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3.2, -2.6); ctx.lineTo(-4.8, 1.6);
      ctx.moveTo(0, -2.6); ctx.lineTo(0, 1.2);
      ctx.moveTo(3.2, -2.6); ctx.lineTo(4.8, 1.6);
      ctx.stroke();
      ctx.globalAlpha *= 0.32 * lf2;
      ctx.fillStyle = 'rgba(122,232,220,.95)';
      ctx.beginPath(); ctx.ellipse(0, -11, 6.4, 8.4, 0, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 0.95 * lf2;
      ctx.fillStyle = 'rgba(192,250,242,.98)';
      ctx.beginPath();
      ctx.moveTo(0, -19); ctx.quadraticCurveTo(3.2, -11, 0, -6.2);
      ctx.quadraticCurveTo(-3.2, -11, 0, -19);
      ctx.fill();
    },
    hoe: function () {              // 药锄：短柄斜持，锄头一弯
      ctx.beginPath(); ctx.moveTo(-1, -12); ctx.lineTo(5, 3); ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(5, 3); ctx.lineTo(10, 0); ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(9.4, 3); ctx.stroke();
    },
    basket: function () {           // 药篓：梯形篾纹 + 顶上草叶
      ctx.strokeStyle = 'rgba(196,166,110,.95)';
      ctx.beginPath();
      ctx.moveTo(-6, -9); ctx.lineTo(6, -9); ctx.lineTo(4.4, 2); ctx.lineTo(-4.4, 2);
      ctx.closePath(); ctx.stroke();
      for (var i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * 3.4, -9); ctx.lineTo(i * 2.4, 2); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(126,176,128,.9)';
      ctx.beginPath(); ctx.moveTo(-2, -9); ctx.lineTo(-5, -15); ctx.moveTo(1, -9); ctx.lineTo(3, -16); ctx.stroke();
    },
    token7: function (t, o) {       // 七玄门铁牌：小方牌 + 穿绳孔；o.flat = 平放在石面上
      if (o && o.flat) {
        // 立着的牌位摆在石台上像一块小碑 —— 平放要压成斜四边形。
        // 描写是「铁牌」，所以牌身必须是深铁色；只在朝上的那条边留一道磨亮的高光，
        // 反过来把描边也画亮，石面上就只剩一道白痕（实拍踩过）。
        ctx.fillStyle = 'rgba(58,54,48,.96)';
        ctx.strokeStyle = 'rgba(34,30,26,.95)';
        ctx.beginPath();
        ctx.moveTo(-5.2, 0.4); ctx.lineTo(3.8, -1.8); ctx.lineTo(5.6, -5.0); ctx.lineTo(-3.4, -2.6);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha *= 0.72;
        ctx.strokeStyle = 'rgba(228,220,198,.95)';
        ctx.beginPath(); ctx.moveTo(-3.4, -2.6); ctx.lineTo(5.6, -5.0); ctx.stroke();
        // 绳孔：平放着是一点暗
        ctx.globalAlpha *= 1.3;
        ctx.fillStyle = 'rgba(18,16,14,.95)';
        ctx.beginPath(); ctx.arc(2.6, -3.6, 0.9, 0, 6.283); ctx.fill();
        return;
      }
      ctx.fillStyle = 'rgba(72,68,62,.75)';
      ctx.strokeStyle = 'rgba(206,198,178,.95)';
      ctx.beginPath(); ctx.rect(-3.6, -10, 7.2, 10); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -8.6, 1, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.8, -5); ctx.lineTo(1.8, -5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.8, -2.6); ctx.lineTo(1.8, -2.6); ctx.stroke();
    },
    order: function (t, o) {        // 升仙令：长条令牌 + 云头 + 金晕
      // tint='blue' 是大挪移令（ch271「令牌蓝灿灿的，放射着淡淡的莹光」）。
      // 两件都是「令牌状的法器」，形状可以照抄，颜色必须分开 ——
      // 金的那件是黄枫谷给的升仙令，蓝的这件是古修士超远距离传送用的，
      // 画成同一个色，ch363 老者一眼认出「大挪移令」那一下就没有由头了。
      var bl = !!(o && o.tint === 'blue');
      var g2 = 0.34 + Math.abs(Math.sin(t * 1.7)) * 0.2;
      ctx.fillStyle = bl ? 'rgba(96,150,196,.34)' : 'rgba(214,176,86,.30)';
      ctx.strokeStyle = bl ? 'rgba(158,206,232,.98)' : 'rgba(232,204,132,.98)';
      ctx.beginPath();
      ctx.moveTo(-3.2, 2); ctx.lineTo(-3.2, -12); ctx.quadraticCurveTo(0, -16, 3.2, -12);
      ctx.lineTo(3.2, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.4, -7.5); ctx.lineTo(1.4, -7.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -4); ctx.stroke();
      ctx.globalAlpha *= g2;
      ctx.strokeStyle = bl ? 'rgba(150,200,230,.9)' : 'rgba(232,204,132,.9)';
      ctx.beginPath(); ctx.arc(0, -6, 13 + g2 * 8, 0, 6.283); ctx.stroke();
    },
    thunderball: function (t) {     // 雷珠：青焰炼过的破罩雷珠，珠面有电纹
      var g2 = 0.5 + Math.abs(Math.sin(t * 3.1)) * 0.5;
      ctx.fillStyle = 'rgba(70,150,180,.42)';
      ctx.strokeStyle = 'rgba(190,236,244,.98)';
      ctx.beginPath(); ctx.arc(0, -7, 4.4, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = 'rgba(226,250,255,.95)';
      for (var i = 0; i < 3; i++) {
        var a = t * 2.6 + i * 2.09;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 4.4, -7 + Math.sin(a) * 4.4);
        ctx.lineTo(Math.cos(a) * 8.6, -7 + Math.sin(a) * 8.6);
        ctx.stroke();
      }
      ctx.globalAlpha *= g2;
      ctx.strokeStyle = 'rgba(150,220,238,.9)';
      ctx.beginPath(); ctx.arc(0, -7, 9 + g2 * 5, 0, 6.283); ctx.stroke();
    },
    sword: function () {            // 长剑：细长剑身 + 护手
      ctx.strokeStyle = 'rgba(62,78,92,.95)';
      ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(15, -13); ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(201,162,74,.95)';
      ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(5, 4); ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(-1, 5); ctx.stroke();
    },
    blade: function () {            // 鬼头刀：宽背弯刃
      ctx.strokeStyle = 'rgba(66,62,56,.95)';
      ctx.beginPath();
      ctx.moveTo(-2, 3); ctx.quadraticCurveTo(8, -8, 16, -14);
      ctx.moveTo(1, 5); ctx.quadraticCurveTo(10, -4, 16, -14);
      ctx.stroke();
      ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(150,110,64,.95)';
      ctx.beginPath(); ctx.moveTo(-2, 3); ctx.lineTo(-5, 6); ctx.stroke();
    },
    needle: function () {           // 银针：一根细针 + 针尖一点
      ctx.strokeStyle = 'rgba(222,228,232,.96)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(11, -9); ctx.stroke();
      ctx.fillStyle = 'rgba(226,232,236,.95)';
      ctx.beginPath(); ctx.arc(11.6, -9.6, 1.1, 0, 6.283); ctx.fill();
    },
    chest: function () {            // 药箱：木箱 + 铜扣
      ctx.strokeStyle = 'rgba(150,108,66,.95)';
      ctx.fillStyle = 'rgba(96,70,44,.55)';
      ctx.beginPath(); ctx.rect(-7, -10, 14, 11); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(7, -6); ctx.stroke();
      ctx.fillStyle = 'rgba(214,180,96,.9)';
      ctx.fillRect(-1.2, -7, 2.4, 3.2);
    },
    jade: function () {             // 玉简：窄长玉片 + 编绳 + 微光
      ctx.fillStyle = 'rgba(150,196,186,.30)';
      ctx.strokeStyle = 'rgba(180,224,212,.95)';
      for (var i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.rect(-3.2 + i * 2.4, -11, 1.7, 12); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(3, -9); ctx.stroke();
    },
    talisman: function () {         // 符纸：细长黄纸 + 朱砂竖笔
      ctx.fillStyle = 'rgba(214,190,120,.42)';
      ctx.strokeStyle = 'rgba(226,206,146,.95)';
      ctx.beginPath(); ctx.rect(-2.6, -12, 5.2, 13); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(186,72,52,.9)';
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.lineTo(0, -1);
      ctx.moveTo(-1.4, -8); ctx.lineTo(1.4, -8);
      ctx.moveTo(-1.2, -4); ctx.lineTo(1.2, -4);
      ctx.stroke();
    },
    stone: function (t) {           // 灵石：菱形 + 内里一点蓝
      var g2 = 0.3 + Math.abs(Math.sin(t * 2)) * 0.2;
      ctx.fillStyle = 'rgba(150,196,214,.36)';
      ctx.strokeStyle = 'rgba(186,220,232,.95)';
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(5, -5); ctx.lineTo(0, 2); ctx.lineTo(-5, -5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha *= g2;
      ctx.beginPath(); ctx.arc(0, -5, 9 + g2 * 5, 0, 6.283); ctx.stroke();
    },
    feather: function (t) {         // 鲲鹏灵羽：一根过掌的翎羽，羽轴微弯，羽枝斜分（kunpeng）
      // 羽面先铺一层薄青，再压羽轴与羽枝；末尾一点冷光是「灵羽」自己的亮，
      // 不然在夜色里只是一条白线。
      var sway = Math.sin(t * 1.6) * 0.8;
      ctx.strokeStyle = 'rgba(226,238,244,.95)';
      ctx.fillStyle = 'rgba(186,214,230,.30)';
      ctx.beginPath();
      ctx.moveTo(-3.4, 3.2);
      ctx.quadraticCurveTo(2 + sway, -8, 9.2 + sway, -15);
      ctx.quadraticCurveTo(2.4 + sway, -8.6, -3.4, 3.2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3.4, 3.2);
      ctx.quadraticCurveTo(2 + sway, -8, 9.2 + sway, -15);
      ctx.stroke();
      ctx.globalAlpha *= 0.70;
      for (var i = 1; i <= 5; i++) {
        var k = i / 6;
        var bx = -3.4 + (12.6 + sway) * k;
        var by = 3.2 - 18.2 * k;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 3.2, by - 1.8); ctx.stroke();
      }
      ctx.globalAlpha *= 0.62;
      ctx.strokeStyle = 'rgba(158,212,236,.85)';
      ctx.beginPath(); ctx.arc(3.6 + sway, -6, 8, 0, 6.283); ctx.stroke();
    },
    ore: function (t, o) {          // 玄铁 / 寒铁：几块压手的黑铁；o.cold = 那块寒铁
      // 散修摊上不许明着摆的东西。黑铁在暖褐的摊布上要压出「沉」的感觉：
      // 每块先铺实底，再在朝上的一边留一道亮棱 —— 只描轮廓就是几片碎纸。
      var CH = [[-9.5, -1.5, 7.5, 5.0], [-1.0, -3.0, 8.6, 5.6], [7.8, -0.6, 6.4, 4.2]];
      for (var i = 0; i < CH.length; i++) {
        var cx = CH[i][0], cy = CH[i][1], cw = CH[i][2], chh = CH[i][3];
        ctx.fillStyle = i === 0 ? 'rgba(52,54,58,.95)' : 'rgba(44,46,50,.95)';
        ctx.strokeStyle = 'rgba(28,28,30,.9)';
        ctx.beginPath();
        ctx.moveTo(cx - cw * 0.5, cy);
        ctx.lineTo(cx - cw * 0.14, cy - chh);
        ctx.lineTo(cx + cw * 0.46, cy - chh * 0.62);
        ctx.lineTo(cx + cw * 0.42, cy + chh * 0.16);
        ctx.lineTo(cx - cw * 0.10, cy + chh * 0.30);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha *= 0.78;
        ctx.strokeStyle = 'rgba(168,170,176,.95)';
        ctx.beginPath();
        ctx.moveTo(cx - cw * 0.14, cy - chh);
        ctx.lineTo(cx + cw * 0.46, cy - chh * 0.62);
        ctx.stroke();
        ctx.globalAlpha /= 0.55;
      }
      // 寒铁那一块：色偏冷，边上一道冷光 —— 韩立认的就是这截冷光
      var cg = 0.34 + Math.abs(Math.sin(t * 1.6)) * 0.24;
      ctx.fillStyle = 'rgba(88,102,112,.95)';
      ctx.strokeStyle = 'rgba(30,34,38,.95)';
      ctx.beginPath();
      ctx.moveTo(-1.6, -9.4); ctx.lineTo(6.4, -11.6); ctx.lineTo(8.4, -7.0); ctx.lineTo(0.6, -5.4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha *= cg + 0.35;
      ctx.strokeStyle = 'rgba(198,224,236,.95)';
      ctx.beginPath(); ctx.moveTo(-1.6, -9.4); ctx.lineTo(6.4, -11.6); ctx.stroke();
    },
    pouch: function () {            // 储物袋：束口布袋
      ctx.fillStyle = 'rgba(120,104,84,.55)';
      ctx.strokeStyle = 'rgba(198,178,146,.95)';
      ctx.beginPath();
      ctx.moveTo(-4, -10); ctx.lineTo(4, -10);
      ctx.quadraticCurveTo(7, -2, 4, 2); ctx.quadraticCurveTo(0, 5, -4, 2);
      ctx.quadraticCurveTo(-7, -2, -4, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4.4, -9); ctx.lineTo(4.4, -9); ctx.stroke();
    },
    cauldron: function (t) {        // 丹炉：三足圆炉 + 底火
      ctx.strokeStyle = 'rgba(180,150,110,.95)';
      ctx.fillStyle = 'rgba(84,66,48,.6)';
      ctx.beginPath(); ctx.ellipse(0, -6, 8, 6.5, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -12, 5.6, 2, 0, 0, 6.283); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -3); ctx.lineTo(-7.6, 2);
      ctx.moveTo(6, -3); ctx.lineTo(7.6, 2);
      ctx.moveTo(0, -2); ctx.lineTo(0, 3); ctx.stroke();
      ctx.fillStyle = 'rgba(214,138,66,.55)';
      var fh = 3 + Math.abs(Math.sin(t * 6)) * 4;
      ctx.beginPath(); ctx.ellipse(0, 1 - fh / 2, 3, fh, 0, 0, 6.283); ctx.fill();
    },
    gold: function () {             // 金砖：斜置梯形块
      ctx.fillStyle = 'rgba(214,176,86,.55)';
      ctx.strokeStyle = 'rgba(238,210,140,.98)';
      ctx.beginPath();
      ctx.moveTo(-8, 0); ctx.lineTo(7, -6); ctx.lineTo(9, -1); ctx.lineTo(-6, 5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha *= .6;
      ctx.beginPath(); ctx.moveTo(-5, -1); ctx.lineTo(6, -5); ctx.stroke();
    },
    // 托盘：ch121「双手捧着托盘，上面装有一些饭菜和两壶酒」。
    // 第一版把壶画成两个空心椭圆，实拍读成了首饰盒里的两只镯子 —— 壶必须是实心的，
    // 有颈有嘴；托盘本身要有厚边，才不像一条搁在桌上的浅色木条。
    tray: function (t) {
      // 一坑：浅木盘 + 两只深色壶，缩到十来像素就读成「一副眼镜」。
      // 反过来 —— 深木盘、浅瓷壶：亮的东西浮在暗底上，才数得出两壶一碟。
      ctx.fillStyle = 'rgba(66,44,26,.96)';
      ctx.strokeStyle = 'rgba(150,112,68,.9)';
      ctx.beginPath(); ctx.rect(-14, -5.5, 28, 6.5); ctx.fill(); ctx.stroke();
      ctx.globalAlpha *= .85;
      ctx.fillStyle = 'rgba(176,138,90,.85)';
      ctx.fillRect(-13, 0, 26, 1.2);
      ctx.globalAlpha /= .85;
      // 两只酒壶：浅青瓷，壶身 + 短颈 + 斜嘴
      for (var i = 0; i < 2; i++) {
        var bx = -8 + i * 7;
        ctx.fillStyle = 'rgba(206,212,206,.98)';
        ctx.strokeStyle = 'rgba(34,30,26,.92)';
        ctx.beginPath(); ctx.ellipse(bx, -10, 2.7, 3.8, 0, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(228,232,224,.98)';
        ctx.beginPath(); ctx.rect(bx - 1, -15, 2, 3.4); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + 2, -13.4); ctx.lineTo(bx + 4.6, -15.2); ctx.stroke();
      }
      // 一碟菜与一只小碗：右半边，同样是浅色浮在暗盘上
      ctx.fillStyle = 'rgba(216,210,192,.95)';
      ctx.strokeStyle = 'rgba(34,30,26,.85)';
      ctx.beginPath(); ctx.ellipse(6.2, -7.6, 4.4, 1.8, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(120,88,52,.95)';
      ctx.beginPath(); ctx.ellipse(6.2, -8, 2.4, 0.9, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(212,206,188,.95)';
      ctx.strokeStyle = 'rgba(34,30,26,.85)';
      ctx.beginPath(); ctx.arc(10.8, -6.8, 2.4, 0, Math.PI); ctx.fill(); ctx.stroke();
    },
    // 酒壶：试吃那一拍要单独递到嘴边，所以它得能脱离托盘拿在手上
    flagon: function (t) {
      ctx.fillStyle = 'rgba(98,104,112,.82)';
      ctx.strokeStyle = 'rgba(178,184,192,.96)';
      ctx.beginPath(); ctx.ellipse(0, -7, 4.6, 6, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.6, -12); ctx.lineTo(-1.6, -15); ctx.lineTo(1.6, -15); ctx.lineTo(1.6, -12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, -10); ctx.lineTo(8, -14); ctx.stroke();
      ctx.globalAlpha *= .55;
      ctx.beginPath(); ctx.arc(-1.4, -8, 2.2, -1.2, 1.2); ctx.stroke();
    },
    // 酒盅：喝过一口就搁在桌上，个头要小，不能和药碗混
    cup: function (t) {
      ctx.fillStyle = 'rgba(212,206,188,.42)';
      ctx.strokeStyle = 'rgba(226,220,202,.96)';
      ctx.beginPath();
      ctx.moveTo(-3.4, -7); ctx.lineTo(3.4, -7); ctx.lineTo(2.4, -2.6); ctx.lineTo(-2.4, -2.6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    },
    // 银子：ch122「摸出一块二两重的银子」—— 腰形锭，和「金砖」的斜梯形分开认
    silver: function () {
      ctx.fillStyle = 'rgba(206,210,216,.5)';
      ctx.strokeStyle = 'rgba(228,232,238,.98)';
      ctx.beginPath();
      ctx.moveTo(-6, -2); ctx.quadraticCurveTo(-3, -7, 0, -6);
      ctx.quadraticCurveTo(3, -7, 6, -2);
      ctx.quadraticCurveTo(3, 1, 0, 0);
      ctx.quadraticCurveTo(-3, 1, -6, -2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha *= .5;
      ctx.beginPath(); ctx.moveTo(-3, -3.4); ctx.lineTo(3, -3.4); ctx.stroke();
    },
    map: function (t) {             // 禁地舆图：展开卷轴 + 折线
      var w2 = 10 + Math.abs(Math.sin(t * 1.4)) * 2;
      ctx.fillStyle = 'rgba(206,190,150,.34)';
      ctx.strokeStyle = 'rgba(222,206,166,.95)';
      ctx.beginPath(); ctx.rect(-w2, -13, w2 * 2, 11); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-w2 + 3, -8); ctx.lineTo(-2, -10); ctx.lineTo(2, -6); ctx.lineTo(w2 - 3, -9);
      ctx.stroke();
      ctx.fillStyle = 'rgba(186,72,52,.85)';
      ctx.beginPath(); ctx.arc(w2 - 4, -4, 1.6, 0, 6.283); ctx.fill();
    },
    bowl: function (t) {            // 药碗：半圆碗 + 热气
      ctx.strokeStyle = 'rgba(196,200,196,.95)';
      ctx.fillStyle = 'rgba(60,64,62,.5)';
      ctx.beginPath(); ctx.arc(0, -6, 6, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha *= .45;
      for (var i = -1; i <= 1; i += 2) {
        ctx.beginPath();
        ctx.moveTo(i * 2, -8);
        ctx.quadraticCurveTo(i * 3 + Math.sin(t * 3) * 2, -12, i * 2, -15);
        ctx.stroke();
      }
    },
    box: function (t) {             // 檀木盒：四角方盒，盒盖半开透出一线白
      ctx.strokeStyle = 'rgba(150,104,66,.96)';
      ctx.fillStyle = 'rgba(96,62,36,.62)';
      ctx.beginPath(); ctx.rect(-6, -9, 12, 8); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6.6, -9.6); ctx.lineTo(6.6, -9.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, -4.4); ctx.lineTo(4, -4.4); ctx.stroke();
      ctx.globalAlpha *= 0.55 + Math.abs(Math.sin(t * 1.6)) * 0.3;
      ctx.strokeStyle = 'rgba(232,228,214,.95)';
      ctx.beginPath(); ctx.moveTo(-3.4, -10.4); ctx.lineTo(3.4, -10.4); ctx.stroke();
    },
    pill: function (t, o) {         // 药丸：默认白丸（尸虫丸）；o.tint='pink' 是抽髓丸（原著「粉红色、奇异腥臭」）
      var g2 = 0.3 + Math.abs(Math.sin(t * 2.4)) * 0.22;
      var pk = !!(o && o.tint === 'pink');
      ctx.fillStyle = pk ? 'rgba(230,158,166,.94)' : 'rgba(238,236,226,.9)';
      ctx.strokeStyle = pk ? 'rgba(200,116,126,.95)' : 'rgba(226,222,206,.95)';
      ctx.beginPath(); ctx.arc(0, -4, 2.4, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.globalAlpha *= g2;
      ctx.beginPath(); ctx.arc(0, -4, 5.4, 0, 6.283); ctx.stroke();
    },
    vial: function () {             // 白玉瓶：小瓷身 + 木塞（抽髓丸那只「名贵的小白玉瓶」）
      ctx.fillStyle = 'rgba(234,232,220,.78)';
      ctx.strokeStyle = 'rgba(248,246,236,.96)';
      ctx.beginPath();
      ctx.moveTo(-3, -4.4); ctx.lineTo(-3.6, -9); ctx.lineTo(3.6, -9); ctx.lineTo(3, -4.4);
      ctx.quadraticCurveTo(3.6, 2.2, 0, 2.8); ctx.quadraticCurveTo(-3.6, 2.2, -3, -4.4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -6.6); ctx.lineTo(2, -6.6); ctx.stroke();
      ctx.fillStyle = 'rgba(172,134,90,.92)';
      ctx.beginPath(); ctx.rect(-2.1, -11.6, 4.2, 2.6); ctx.fill();
    },
    warmjade: function (t) {        // 暖阳宝玉：ch126「青色美玉，纯净无暇，玉中深处隐隐透出几丝红光」
      var wg = 0.34 + Math.abs(Math.sin(t * 1.8)) * 0.2;
      ctx.fillStyle = 'rgba(122,188,170,.92)';
      ctx.strokeStyle = 'rgba(84,148,134,.96)';
      ctx.beginPath();
      ctx.moveTo(0, -9); ctx.lineTo(4.6, -4.4); ctx.lineTo(3.4, 2.2); ctx.lineTo(-3.4, 2.2); ctx.lineTo(-4.6, -4.4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 玉里那几丝红光 —— 认这块玉全靠它
      ctx.globalAlpha *= wg;
      ctx.strokeStyle = 'rgba(238,110,88,.95)';
      ctx.beginPath();
      ctx.moveTo(-1.6, -5.2); ctx.lineTo(0.7, -1.8); ctx.lineTo(-0.5, 1.4);
      ctx.stroke();
      ctx.globalAlpha *= 0.55;
      ctx.strokeStyle = 'rgba(154,210,194,.9)';
      ctx.beginPath(); ctx.arc(0, -3.4, 7.6, 0, 6.283); ctx.stroke();
    },
    ring: function (t) {            // 纹龙戒：墨居仁留给妻室的信物，一枚素圈上盘着一条龙
      var wg = 0.52 + Math.abs(Math.sin(t * 1.7)) * 0.24;
      ctx.strokeStyle = 'rgba(200,178,112,.95)';
      ctx.beginPath(); ctx.arc(0, -3, 3.6, 0, 6.283); ctx.stroke();
      // 龙纹：两段弧错开半圈，像一条绕圈的脊
      ctx.globalAlpha *= wg;
      ctx.beginPath(); ctx.arc(0, -3, 3.6, 0.35, 2.35); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -3, 3.6, 3.49, 5.49); ctx.stroke();
      ctx.globalAlpha *= 0.5;
      ctx.beginPath(); ctx.arc(0, -3, 6.6, 0, 6.283); ctx.stroke();
    },
    lamp: function (t) {            // 油灯：小盏 + 豆大火苗
      var f = 0.72 + Math.abs(Math.sin(t * 5.2)) * 0.28;
      ctx.strokeStyle = 'rgba(160,150,128,.9)';
      ctx.fillStyle = 'rgba(78,70,58,.6)';
      ctx.beginPath(); ctx.ellipse(0, -2, 3.4, 1.8, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(236,186,96,' + (0.6 + f * 0.3) + ')';
      ctx.beginPath(); ctx.ellipse(0, -6 - f * 2, 1.5, 3 * f, 0, 0, 6.283); ctx.fill();
      ctx.globalAlpha *= 0.34 * f;
      ctx.beginPath(); ctx.arc(0, -7, 8 + f * 4, 0, 6.283); ctx.stroke();
    },
    moonstone: function (t) {       // 月光石：ch364「从储物袋中摸出了块月光石，屋内变得清晰可见了」
      // 一件「照明的东西」，但不是火 —— 冷白、没有焰、光晕是圆的。
      // 一坑：画成一颗发光的小圆球，读成「手里捏着一颗珠子」；
      // 石头得有形（斜放的六面体），光要从石头里透出来而不是围着它转。
      var g2 = 0.74 + Math.abs(Math.sin(t * 1.6)) * 0.26;
      // 外晕：冷白，两层
      ctx.globalAlpha *= 0.30 * g2;
      var mg = ctx.createRadialGradient(0, -3, 1, 0, -3, 26);
      mg.addColorStop(0, 'rgba(232,244,250,.9)');
      mg.addColorStop(0.42, 'rgba(196,224,240,.34)');
      mg.addColorStop(1, 'rgba(180,214,236,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(0, -3, 26, 0, 6.283); ctx.fill();
      // 石身：一块斜放的六面体（顶面亮、侧面暗），石头才有块头
      ctx.globalAlpha *= 1.0;
      ctx.fillStyle = 'rgba(214,232,240,.92)';
      ctx.strokeStyle = 'rgba(120,152,172,.95)';
      ctx.beginPath();
      ctx.moveTo(-4.4, -7.2); ctx.lineTo(2.6, -9.2); ctx.lineTo(5.0, -4.2); ctx.lineTo(-1.6, -1.4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 侧面（压暗一档，才有厚度）
      ctx.globalAlpha *= 0.55;
      ctx.fillStyle = 'rgba(140,178,200,.95)';
      ctx.beginPath();
      ctx.moveTo(-1.6, -1.4); ctx.lineTo(5.0, -4.2); ctx.lineTo(4.4, -0.6); ctx.lineTo(-1.0, 1.6);
      ctx.closePath(); ctx.fill();
      // 透出来的光：石心一点近白
      ctx.globalAlpha *= 1.5;
      ctx.fillStyle = 'rgba(252,254,255,.95)';
      ctx.beginPath(); ctx.ellipse(0.4, -5.4, 1.7, 1.2, -0.3, 0, 6.283); ctx.fill();
    },
    ember: function (t) {           // 地火之灵：炉口翻上来的一团赤红火球（zhuji 收场）
      // 只描一个红圈读成「一个洞」。要有芯（近白）、有焰（橙红）、有热晕、有溅出来的火星。
      var f = 0.82 + Math.abs(Math.sin(t * 3.4)) * 0.18;
      // 热晕
      ctx.globalAlpha *= 0.34 + f * 0.1;
      var hg = ctx.createRadialGradient(0, -6, 1, 0, -6, 26);
      hg.addColorStop(0, 'rgba(252,196,132,.85)');
      hg.addColorStop(0.45, 'rgba(224,98,60,.42)');
      hg.addColorStop(1, 'rgba(180,60,40,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(0, -6, 26, 0, 6.283); ctx.fill();
      // 焰身：外焰宽、内焰窄，两层不同透明度
      ctx.globalAlpha *= 1.0;
      ctx.fillStyle = 'rgba(214,74,40,.72)';
      ctx.beginPath();
      ctx.moveTo(0, -30 * f);
      ctx.bezierCurveTo(11, -18, 12, -8, 0, -1);
      ctx.bezierCurveTo(-12, -8, -11, -18, 0, -30 * f);
      ctx.fill();
      ctx.fillStyle = 'rgba(246,158,68,.86)';
      ctx.beginPath();
      ctx.moveTo(0, -20 * f);
      ctx.bezierCurveTo(7, -13, 7.5, -6, 0, -1);
      ctx.bezierCurveTo(-7.5, -6, -7, -13, 0, -20 * f);
      ctx.fill();
      // 芯：近白的一点
      ctx.fillStyle = 'rgba(255,242,206,.95)';
      ctx.beginPath(); ctx.ellipse(0, -6, 2.6, 3.6 * f, 0, 0, 6.283); ctx.fill();
      // 溅出来的火星
      for (var i = 0; i < 5; i++) {
        var a2 = t * 1.6 + i * 1.35;
        var rr2 = 12 + (i % 3) * 5;
        ctx.globalAlpha *= 0.9;
        ctx.fillStyle = 'rgba(250,190,120,.8)';
        ctx.beginPath();
        ctx.arc(Math.cos(a2) * rr2, -8 - Math.abs(Math.sin(a2)) * rr2 * 0.8, 1.1, 0, 6.283);
        ctx.fill();
      }
    }
  };

  function drawProp(n, x, y, dir, s, t, o) {
    var fn = PROPS[n];
    if (!fn) return;
    ctx.save();
    ctx.translate(x, y);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.scale(s || 1, s || 1);
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 1.5 / Math.max(s || 1, 0.4);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(201,162,74,.92)';
    ctx.fillStyle = 'rgba(201,162,74,.18)';
    fn(t || 0, o || {});
    ctx.restore();
  }

  // ── 剧情动作库 ───────────────────────────────────────────
  // 礼（交往）/ 战（对峙出手）/ 活（劳作生活）三组，全部是贴身的几笔线：
  // 不借主画布战斗帧，位置永远跟着人。x,y 是脚下锚点，dir 朝向，k 是进度 0→1。
  var ACTS = {
    /* ─── 礼 ─── */
    bow: function (x, y, dir, k) {          // 拱手深揖
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 20);
      ctx.quadraticCurveTo(x, y - 5 - k * 4, x + 9, y - 20);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y - 24, 5 + k * 3, -0.2, Math.PI + 0.2); ctx.stroke();
    },
    fist: function (x, y, dir, k) {         // 抱拳：拳抵胸前，身微前倾
      var fx = x + dir * 5, fy = y - 17 - k * 1.5;
      ctx.beginPath(); ctx.moveTo(x + dir * 2, y - 12); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, 6.283); ctx.stroke();
      ctx.globalAlpha *= .55;
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 20); ctx.quadraticCurveTo(x, y - 16 - k * 2, x + 7, y - 20);
      ctx.stroke();
    },
    kneel: function (x, y, dir, k) {        // 单膝点地：一手撑在膝前
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 13); ctx.lineTo(x + dir * 11, y - 1); ctx.stroke();
      ctx.globalAlpha *= .45;
      ctx.beginPath(); ctx.moveTo(x - 12, y + 1); ctx.lineTo(x + 12, y + 1); ctx.stroke();
      for (var i = 0; i < 2; i++) {
        ctx.beginPath(); ctx.arc(x - dir * (5 + i * 5), y - 1, 2 + k * 2.4, 0, 6.283); ctx.stroke();
      }
    },
    sit: function (x, y, dir, k) {          // 盘坐：膝上一道横线 + 脚边两道盘起的弧
      // 精灵只有站姿。只把整张图往下压（ACT_DROP.sit）压完还是站着，只是矮了一截 ——
      // 必须补上「膝线 + 盘腿弧」，下身才收成一团。曲魂在传送阵边一坐就是十几句台词，
      // 这条配 hold:true 用（见 steps 里 act 的 hold）。
      ctx.beginPath(); ctx.moveTo(x - 8, y - 6); ctx.lineTo(x + 8, y - 6); ctx.stroke();
      for (var i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.ellipse(x - dir * 3, y - 1 + i * 2, 9 - i * 2.5, 3.2 - i * 0.8, 0, 0, 6.283);
        ctx.stroke();
      }
    },
    gaze: function (x, y, dir, k) {         // 抬眼盯着某处：极短的一道视线，不出画
      // 金鼓原「韩立盯着那道口子」当时写的 anim:'gaze'，动作表里根本没有这一条 ——
      // 闸门不校验动作名，实拍上也只是一动不动，等于白写了一拍。补上。
      ctx.globalAlpha *= 0.55;
      ctx.beginPath();
      ctx.moveTo(x + dir * 4, y - 30);
      ctx.lineTo(x + dir * (12 + k * 6), y - 33 - k * 2);
      ctx.stroke();
      ctx.globalAlpha /= 0.55;
      ctx.beginPath();
      ctx.arc(x + dir * (12 + k * 6), y - 33 - k * 2, 1.6, 0, 6.283);
      ctx.fill();
    },
    point: function (x, y, dir, k) {        // 抬手一指
      var ex = x + dir * (13 + k * 6), ey = y - 24 - k * 2;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 17); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, 1.8, 0, 6.283); ctx.fill();
    },
    refuse: function (x, y, dir, k) {       // 摆手：胸前横向摆开
      var sw = Math.sin(k * Math.PI * 2);
      var ex = x + dir * (8 + sw * 3), ey = y - 22;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 15); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, 2.4, 0, 6.283); ctx.stroke();
    },
    beckon: function (x, y, dir, k) {       // 招手：手举过肩往内勾
      var ex = x + dir * 9, ey = y - 30;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 14); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.globalAlpha *= .7;
      for (var i = 0; i < 2; i++) {
        ctx.beginPath(); ctx.arc(ex, ey - 2, 3 + i * 2.6 + k * 2, -1.1, 0.5); ctx.stroke();
      }
    },
    taunt: function (x, y, dir, k) {        // 小指轻慢：舞岩那一下
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + dir * 6, y - 24); ctx.lineTo(x + dir * 16, y - 28 - k * 3); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + dir * 17, y - 29 - k * 3, 2.2, 0, 6.283); ctx.stroke();
    },

    /* ─── 战 ─── */
    guard: function (x, y, dir, k) {        // 横剑当胸：剑身斜挡在身前
      ctx.strokeStyle = 'rgba(62,78,92,.94)';
      ctx.beginPath();
      ctx.moveTo(x - dir * 9, y - 32); ctx.lineTo(x + dir * (20 + k * 3), y - 13);
      ctx.stroke();
      ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(201,162,74,.95)';
      ctx.beginPath(); ctx.moveTo(x + dir * 2, y - 16); ctx.lineTo(x + dir * 5, y - 22); ctx.stroke();
    },
    slash: function (x, y, dir, k) {        // 挥剑：肩上起手，斜劈到膝前
      var e = ease(k);
      ctx.globalAlpha *= .42;
      ctx.beginPath();
      ctx.moveTo(x + dir * 10, y - 36);
      ctx.quadraticCurveTo(x + dir * 27, y - 24, x + dir * 21, y - 3);
      ctx.stroke();
      ctx.globalAlpha /= .42;
      ctx.strokeStyle = 'rgba(62,78,92,.95)';
      ctx.beginPath();
      ctx.moveTo(x + dir * 4, y - 19);
      ctx.lineTo(x + dir * (11 + e * 9), y - 35 + e * 31);
      ctx.stroke();
    },
    thrust: function (x, y, dir, k) {       // 前刺：一线直送
      var e = ease(k);
      var ex = x + dir * (10 + e * 20), ey = y - 22;
      ctx.strokeStyle = 'rgba(62,78,92,.95)';
      ctx.beginPath(); ctx.moveTo(x + dir * 2, y - 20); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + dir * 5, ey); ctx.stroke();
    },
    threaten: function (x, y, dir, k) {     // 刀架颈：横刃压到对方颈侧，手腕露出一截
      var ty = y - 26;
      ctx.strokeStyle = 'rgba(66,62,56,.95)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + dir * 5, ty + 2);
      ctx.lineTo(x + dir * 21, ty - 2);
      ctx.stroke();
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = 'rgba(150,110,64,.95)';
      ctx.beginPath(); ctx.moveTo(x + dir * 3, ty + 3); ctx.lineTo(x + dir * 7, ty + 1); ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.globalAlpha *= .5;
      ctx.strokeStyle = 'rgba(198,120,110,.9)';
      ctx.beginPath(); ctx.moveTo(x + dir * 12, ty + 3 + Math.sin(k * 5) * .5); ctx.lineTo(x + dir * 17, ty + 2); ctx.stroke();
    },
    meditate: function (x, y, dir, k) {      // 盘膝打坐：双手抱物贴丹田，气息一缕缕往上走
      var dy = y - 9;
      ctx.beginPath(); ctx.moveTo(x - 6, y - 13); ctx.lineTo(x - 2, dy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 6, y - 13); ctx.lineTo(x + 2, dy); ctx.stroke();
      // 掌间那件物事的微光（贴丹田来回滚动，不是悬在空中的光环）
      ctx.globalAlpha *= .48 + Math.abs(Math.sin(k * 3.1)) * .26;
      ctx.beginPath(); ctx.arc(x, dy, 2.6, 0, 6.283); ctx.stroke();
      // 气息：三道短弧，右高左低往上散
      ctx.globalAlpha *= .5;
      for (var mi2 = 0; mi2 < 3; mi2++) {
        ctx.beginPath();
        ctx.arc(x + Math.sin(mi2 * 2.1 + k * 2) * 3, y - 19 - mi2 * 6 - k * 3, 3.4, 3.34, 5.50);
        ctx.stroke();
      }
    },
    gaze: function (x, y, dir, k) {          // 审视：二指点在眉心，前方浮一道探视弧
      var ex = x + dir * 3, ey = y - 22;
      ctx.beginPath(); ctx.moveTo(x + dir * 8, y - 14); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, 1.8, 0, 6.283); ctx.fill();
      ctx.globalAlpha *= .42;
      ctx.beginPath(); ctx.arc(x + dir * 15, y - 19, 5 + k * 3, -0.95, 0.95); ctx.stroke();
    },
    flame: function (x, y, dir, k) {         // 火弹术：指尖托一团酒杯口大的火，四周一圈热晕
      var fe = ease(k), fx = x + dir * (10 + fe * 5), fy = y - 26;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 16); ctx.lineTo(fx, fy); ctx.stroke();
      var fr = 3 + fe * 3.6;
      ctx.globalAlpha *= .9;
      ctx.fillStyle = 'rgba(232,120,48,.85)';
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(252,214,120,.9)';
      ctx.beginPath(); ctx.arc(fx, fy, fr * .52, 0, 6.283); ctx.fill();
      // 热晕：两道往外涨的环，别做成一颗静止的圆点
      ctx.globalAlpha *= .38;
      ctx.strokeStyle = 'rgba(240,150,70,.9)';
      ctx.beginPath(); ctx.arc(fx, fy, fr * 2.4 + Math.sin(k * 9) * 1.6, 0, 6.283); ctx.stroke();
      ctx.globalAlpha *= .55;
      ctx.beginPath(); ctx.arc(fx, fy, fr * 3.8, 0, 6.283); ctx.stroke();
    },
    sneak: function (x, y, dir, k) {         // 潜行：贴墙压低，一手扶着墙沿，脚下两道轻痕
      var hx = x + dir * 9, hy = y - 21;
      ctx.beginPath(); ctx.moveTo(x - dir * 4, y - 12); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, hy, 1.7, 0, 6.283); ctx.stroke();
      ctx.globalAlpha *= .30;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y + 1); ctx.lineTo(x + dir * 16, y + 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + dir * 1, y + 5); ctx.lineTo(x + dir * 13, y + 5); ctx.stroke();
    },
    palm: function (x, y, dir, k) {         // 掌风：推掌 + 前方气环
      var px = x + dir * (11 + k * 6), py = y - 20;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 16); ctx.lineTo(px, py); ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py, 2.6, 0, 6.283); ctx.stroke();
      ctx.globalAlpha *= .5;
      for (var i = 0; i < 2; i++) {
        ctx.beginPath(); ctx.arc(px + dir * 4, py, 5 + i * 4 + k * 6, -0.9, 0.9); ctx.stroke();
      }
    },
    seal: function (x, y, dir, k) {         // 掐诀：双手胸前交叠，头顶三缕符气
      var cy = y - 19;
      ctx.beginPath(); ctx.moveTo(x - 5, y - 12); ctx.lineTo(x + dir * 2, cy);
      ctx.moveTo(x + 5, y - 12); ctx.lineTo(x + dir * 2, cy); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + dir * 2, cy - 3, 1.6 + k * 1.2, 0, 6.283); ctx.fill();
      ctx.globalAlpha *= .45;
      for (var i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 6, y - 29);
        ctx.lineTo(x + i * 6 + dir * 2, y - 37 - k * 5);
        ctx.stroke();
      }
    },
    throw: function (x, y, dir, k) {        // 抛掷：抬手甩出，物走抛物线
      var e = ease(k);
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 15); ctx.lineTo(x + dir * 12, y - 30); ctx.stroke();
      var tx = x + dir * (12 + e * 18), ty = y - 30 - Math.sin(e * 2.4) * 8 + e * 8;
      ctx.beginPath(); ctx.arc(tx, ty, 2.2, 0, 6.283); ctx.fill();
      ctx.globalAlpha *= .35;
      ctx.beginPath(); ctx.moveTo(x + dir * 12, y - 30); ctx.lineTo(tx, ty); ctx.stroke();
    },
    block: function (x, y, dir, k) {        // 举臂格挡
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 13); ctx.lineTo(x + dir * 6, y - 26 - k * 2);
      ctx.moveTo(x + 6, y - 13); ctx.lineTo(x + dir * 6, y - 26 - k * 2);
      ctx.stroke();
      ctx.globalAlpha *= .45;
      ctx.beginPath(); ctx.arc(x + dir * 7, y - 27 - k * 2, 8, -0.9, 0.9); ctx.stroke();
    },
    fall: function (x, y, dir, k) {         // 跌倒：地面一线 + 起尘
      ctx.globalAlpha *= .45;
      ctx.beginPath(); ctx.moveTo(x - 14, y + 1); ctx.lineTo(x + 14, y + 1); ctx.stroke();
      for (var i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(x - dir * (4 + i * 6), y - 2 - i * 2, 2 + k * 3, 0, 6.283); ctx.stroke();
      }
    },

    /* ─── 活 ─── */
    climb: function (x, y, dir, k) {        // 攀崖：双手交替抓结绳
      ctx.strokeStyle = 'rgba(205,176,118,.95)';
      ctx.beginPath(); ctx.moveTo(x - 7, y - 12 - k * 6); ctx.lineTo(x - 2, y - 34 - k * 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 7, y - 16 + k * 6); ctx.lineTo(x + 3, y - 38 + k * 10); ctx.stroke();
      ctx.beginPath(); ctx.arc(x - 2, y - 34 - k * 10, 2.6, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 3, y - 38 + k * 10, 2.6, 0, 6.283); ctx.stroke();
    },
    lift: function (x, y, dir, k) {         // 顶水：双臂上举 + 瀑布短弧
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 14); ctx.lineTo(x - 11, y - 34 - k * 8);
      ctx.moveTo(x + 7, y - 14); ctx.lineTo(x + 11, y - 34 - k * 8);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y - 38 - k * 8, 5 + k * 3, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,210,218,.72)';
      for (var wi = 0; wi < 3; wi++) {
        ctx.beginPath();
        ctx.moveTo(x - 14 + wi * 14, y - 46 - k * 6);
        ctx.quadraticCurveTo(x - 10 + wi * 14, y - 34, x - 14 + wi * 14, y - 22);
        ctx.stroke();
      }
    },
    pulse: function (x, y, dir, k) {        // 按脉：指端探向对方腕门
      ctx.strokeStyle = 'rgba(201,162,74,.82)';
      ctx.beginPath();
      ctx.moveTo(x + dir * 8, y - 20);
      ctx.quadraticCurveTo(x + dir * 28, y - 26, x + dir * 42 - k * 6, y - 18);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x + dir * 42 - k * 6, y - 18, 3 + k * 2, 0, 6.283); ctx.stroke();
    },
    herb: function (x, y, dir, k) {         // 蹲身采药：手探到草叶
      var hy = y - 5 + Math.sin(k * 5) * 1.2;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 12); ctx.lineTo(x + dir * 10, hy); ctx.stroke();
      ctx.strokeStyle = 'rgba(126,176,128,.9)';
      ctx.beginPath(); ctx.moveTo(x + dir * 10, hy); ctx.lineTo(x + dir * 12, hy - 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + dir * 10, hy); ctx.lineTo(x + dir * 13.5, hy - 2); ctx.stroke();
    },
    dig: function (x, y, dir, k) {          // 掘土：药锄下压
      var e = Math.sin(k * Math.PI);
      ctx.beginPath(); ctx.moveTo(x - dir * 4, y - 25); ctx.lineTo(x + dir * 10, y - 3 + e * 2); ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x + dir * 10, y - 3); ctx.lineTo(x + dir * 16, y + 2); ctx.stroke();
      ctx.globalAlpha *= .35;
      ctx.beginPath(); ctx.arc(x + dir * 16, y + 3, 4 + e * 4, 0, 6.283); ctx.stroke();
    },
    carry: function (x, y, dir, k) {        // 挑担：肩上一杆，两端垂筐
      var bob = Math.sin(k * 8) * 1.2;
      ctx.strokeStyle = 'rgba(205,176,118,.95)';
      ctx.beginPath(); ctx.moveTo(x - 16, y - 24 + bob); ctx.lineTo(x + 16, y - 24 + bob); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 24 + bob); ctx.lineTo(x - 14, y - 12 + bob);
      ctx.moveTo(x + 14, y - 24 + bob); ctx.lineTo(x + 14, y - 12 + bob);
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x - 14, y - 9 + bob, 4, 3, 0, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x + 14, y - 9 + bob, 4, 3, 0, 0, 6.283); ctx.stroke();
    },
    // 抹汗：手从额角带下来。注意本行不能把 var e 写在 // 后面 —— 它会被整行注释吃掉，
    // 一调用就 ReferenceError（潇湘院那段孙二狗擦汗才第一次真的用到这一式）。
    wipe: function (x, y, dir, k) {
      var e = ease(k);
      var wx = x + dir * (4 + e * 8), wy = y - 27 + e * 6;
      ctx.beginPath(); ctx.moveTo(x + dir * 2, y - 15); ctx.lineTo(wx, wy); ctx.stroke();
      ctx.globalAlpha *= .45;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + dir * 5, wy + 1); ctx.stroke();
    },
    drink: function (x, y, dir, k) {        // 仰头饮：抬手举壶到嘴边
      var ex = x + dir * 6, ey = y - 26;
      ctx.beginPath(); ctx.moveTo(x + dir * 2, y - 14); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(ex + dir * 2, ey - 4, 3, 4, dir * 0.4, 0, 6.283); ctx.stroke();
    },
    read: function (x, y, dir, k) {         // 展卷阅读：双手前举，卷面斜开
      var w2 = 11 + k * 4;
      ctx.beginPath(); ctx.moveTo(x - dir * 2, y - 15); ctx.lineTo(x + dir * 7, y - 22); ctx.stroke();
      ctx.strokeStyle = 'rgba(222,206,166,.95)';
      ctx.beginPath(); ctx.moveTo(x + dir * 7, y - 22); ctx.lineTo(x + dir * (7 + w2), y - 25); ctx.stroke();
      ctx.globalAlpha *= .55;
      ctx.beginPath(); ctx.moveTo(x + dir * 8, y - 22); ctx.lineTo(x + dir * (6 + w2), y - 17); ctx.stroke();
    },
    pour: function (x, y, dir, k) {         // 斟倒：倾壶，一线落下
      var ex = x + dir * 12, ey = y - 24;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 15); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(dir * 0.7);
      ctx.beginPath(); ctx.rect(-3, -4, 7, 8); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha *= .5;
      ctx.beginPath(); ctx.moveTo(ex + dir * 4, ey + 2); ctx.lineTo(ex + dir * 5, ey + 14); ctx.stroke();
    },
    refine: function (x, y, dir, k) {       // 控火炼药：掌压炉口，火舌跳动
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 14); ctx.lineTo(x + dir * 13, y - 7); ctx.stroke();
      ctx.fillStyle = 'rgba(214,138,66,.55)';
      var fh = 4 + Math.abs(Math.sin(k * 9)) * 5;
      ctx.beginPath(); ctx.ellipse(x + dir * 17, y - 2 - fh / 2, 3.2, fh, 0, 0, 6.283); ctx.fill();
    },
    pickup: function (x, y, dir, k) {       // 拾取：脚边一物，探手去够
      var bx = x + dir * 15, by = y - 3;
      ctx.beginPath(); ctx.ellipse(bx, by, 3.4 + k * 1.6, 2.6 + k, 0, 0, 6.283); ctx.stroke();
      ctx.globalAlpha *= .3;
      ctx.beginPath(); ctx.arc(bx, by, 7 + k * 5, 0, 6.283); ctx.stroke();
    },
    bottle: function (x, y, dir, k) {       // 踢到小绿瓶（旧名兼容，等同拾取带青光）
      ctx.strokeStyle = 'rgba(112,196,154,.95)';
      ctx.fillStyle = 'rgba(112,196,154,.30)';
      var bx = x + dir * 15, by = y - 3;
      ctx.beginPath(); ctx.ellipse(bx, by, 4 + k * 2, 3 + k, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by - 3 - k); ctx.lineTo(bx, by - 9 - k * 2); ctx.stroke();
      ctx.globalAlpha = 0.32;
      ctx.beginPath(); ctx.arc(bx, by, 9 + k * 5, 0, 6.283); ctx.stroke();
    },
    give: function (x, y, dir, k) {          // 递物：双手前伸，掌心托着一件小物
      var ex = x + dir * (11 + k * 5), ey = y - 17;
      ctx.beginPath(); ctx.moveTo(x + dir * 2, y - 15); ctx.lineTo(ex, ey - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + dir * 1, y - 13); ctx.lineTo(ex - dir, ey + 1); ctx.stroke();
      ctx.beginPath(); ctx.rect(ex - 3, ey - 5, 6, 4.6); ctx.stroke();
      ctx.globalAlpha *= .45;
      ctx.beginPath(); ctx.arc(ex, ey - 3, 8 + k * 5, 0, 6.283); ctx.stroke();
    },
    swallow: function (x, y, dir, k) {       // 吞服：仰头，一手抬到嘴边
      ctx.beginPath();
      ctx.moveTo(x + dir * 3, y - 16);
      ctx.quadraticCurveTo(x + dir * 9, y - 22 - k * 2, x + dir * 6, y - 26);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x + dir * 6, y - 27, 1.8, 0, 6.283); ctx.fill();
      ctx.globalAlpha *= .5;
      ctx.beginPath(); ctx.arc(x, y - 30, 6 + k * 4, 0.9, 2.2); ctx.stroke();
    },
    clench: function (x, y, dir, k) {        // 握拳：垂在身侧，指节绷紧
      var fx = x + dir * 8, fy = y - 12;
      ctx.beginPath(); ctx.moveTo(x + dir * 3, y - 15); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.beginPath(); ctx.arc(fx, fy, 2.8 + k * 0.8, 0, 6.283); ctx.stroke();
      ctx.globalAlpha *= .4;
      ctx.beginPath(); ctx.moveTo(fx - 3, fy - 5); ctx.lineTo(fx, fy - 9 - k * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + 3, fy - 5); ctx.lineTo(fx, fy - 9 - k * 2); ctx.stroke();
    },
    writhe: function (x, y, dir, k) {        // 毒发：贴地几道痉挛弧 + 汗点（人物靠 rot 横躺，这里只补痛感）
      ctx.globalAlpha *= .42;
      ctx.strokeStyle = 'rgba(92,80,66,.95)';
      for (var i = 0; i < 3; i++) {
        var a2 = k * 6.283 + i * 1.9;
        ctx.beginPath();
        ctx.arc(x - dir * (3 + i * 5), y - 2, 3.4 + i * 1.8, a2, a2 + 1.0);
        ctx.stroke();
      }
      ctx.globalAlpha *= .8;
      ctx.beginPath(); ctx.moveTo(x - 13, y + 1); ctx.lineTo(x + 13, y + 1); ctx.stroke();
      ctx.globalAlpha *= .55;
      ctx.fillStyle = 'rgba(120,110,96,.9)';
      for (var j = 0; j < 3; j++) {
        ctx.beginPath();
        ctx.arc(x - dir * (6 + j * 7), y - 4 - (j % 2) * 2, 1.2, 0, 6.283);
        ctx.fill();
      }
    }
  };

  function drawAct(x, y, a, h) {
    var fn = ACTS[a.act];
    var k = clamp((a.actT || 0) / (a.actDur || 0.6), 0, 1);
    var dir = a.dir < 0 ? -1 : 1;
    // 动作库按「34px 人高」写偏移；实际精灵只有 20~24px。
    // 统一缩到脚底基准，动作线才不会飘到人物头顶上去。
    var K = clamp((h || 24) / 34, 0.42, 1);
    ctx.save();
    ctx.globalAlpha = 0.82 * (1 - k * 0.35);
    ctx.translate(x, y);
    ctx.scale(dir * K, K);
    ctx.strokeStyle = 'rgba(201,162,74,.95)';
    ctx.fillStyle = 'rgba(201,162,74,.85)';
    ctx.lineWidth = 1.8 / K;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (fn) {
      fn(0, 0, 1, k);
    } else {
      ctx.beginPath(); ctx.arc(0, -12, 7 + k * 9, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawWeather(span) {
    if (!P.weather || P.weather.kind === 'clear') return;
    var kind = P.weather.kind, t = P.weather.t || 0;
    var n = kind === 'rain' ? 72 : 44;
    ctx.save();
    ctx.globalAlpha = kind === 'rain' ? 0.24 : 0.16;
    ctx.strokeStyle = kind === 'rain' ? 'rgba(190,208,220,.9)' : 'rgba(226,225,214,.9)';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 1;
    for (var i = 0; i < n; i++) {
      var seed = (i * 97) % 101;
      var x = ((seed * 13 + t * (kind === 'rain' ? 62 : 14)) % (span + 90)) - 45;
      var y = ((seed * 29 + t * (kind === 'rain' ? 380 : 22)) % (span + 90)) - 45;
      if (kind === 'rain') {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(x, y, 2 + (seed % 3), 0, 6.283); ctx.fill();
      }
    }
    ctx.restore();
  }

  function clearDialog() {
    var g = G();
    if (!g) return;
    var d = document.getElementById('dialog');
    if (d) d.style.display = 'none';
    g.dialogLines = null; g.dialogEnd = null; g.dialogMeta = null;
    g.dialogId = null; g.dialogIdx = 0; g.dialogSynced = false; g.dialogIsChoice = false;
  }

  function unmount() {
    fadeToken++;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (cv) {
      cv.style.display = 'none';
      cv.style.opacity = '1';
      cv.style.transition = 'none';
    }
    var sb = document.getElementById('storyStageSkipBtn');
    if (sb) sb.style.display = 'none';
    if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
    styleEl = null;
    document.body.classList.remove('story-stage-on');
  }

  // 自然收场：不立刻撤层，让剧情最后一帧在 0.55s 里交叉淡出到战斗底图。
  // 保留的是画布上已经画好的那一帧，不重绘 —— 收场时相机已复位，重绘会把背景拉回开场机位。
  function fadeOutStage() {
    if (!cv) { unmount(); return; }
    var my = ++fadeToken;
    var sb = document.getElementById('storyStageSkipBtn');
    if (sb) sb.style.display = 'none';
    cv.style.transition = 'opacity .55s ease';
    void cv.offsetWidth;              // 先把 transition 落进样式，再改 opacity 才会真的动
    cv.style.opacity = '0';
    setTimeout(function () { if (my === fadeToken) unmount(); }, 600);
  }

  function finish(kind) {
    if (!P || !P.active || P.finished) return false;
    P.finished = kind || 'normal';
    P.active = false;
    duelRestore();
    P.duel = null;
    clearDialog();
    var g = G(), p = g && g.player;
    if (p) {
      p.x = P.origin.x; p.y = P.origin.y; p.dir = P.heroDir || 1;
      p.moving = false;
    }
    if (g) { g.cam.x = P.baseCam.x; g.cam.y = P.baseCam.y; g.camLag = null; g.hideHero = false; g.storyClean = false; }
    // 自然收场走 0.55s 交叉淡出（剧情帧 → 战斗底图）；跳过/切图立即撤层，QA 闸门不变。
    if (P.finished === 'normal') fadeOutStage();
    else unmount();
    var f = P.onDone; P.onDone = null;
    if (f) f(kind);
    else if (g) g.state = 'play';
    return true;
  }

  function stop() {
    if (!P || !P.active) return false;
    P.finished = 'stop';
    P.active = false;
    duelRestore();
    P.duel = null;
    clearDialog();
    var g = G(), p = g && g.player;
    if (p) { p.x = P.origin.x; p.y = P.origin.y; p.dir = P.heroDir || 1; p.moving = false; }
    if (g) { g.cam.x = P.baseCam.x; g.cam.y = P.baseCam.y; g.camLag = null; g.hideHero = false; g.storyClean = false; }
    unmount();
    P.onDone = null;
    return true;
  }

  function skip() { return finish('skip'); }

  function start(mapId, lines, onDone, opts) {
    var st = STAGES[mapId];
    var f = FR(), g = G();
    if (!st || !f || !g || !g.player) { if (onDone) onDone('unavailable'); return false; }
    if (P && P.active) stop();

    opts = opts || {};
    var p = g.player;
    P = {
      mapId: mapId,
      stage: st,
      lines: lines || (window.MAP_STORIES && window.MAP_STORIES[mapId]) || [],
      steps: st.steps,
      zones: st.zones.map(cloneZone),
      actors: st.actors.map(function (a) {
        var o = {}; for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) o[k] = a[k];
        o.gait = 0; o.act = ''; o.actT = 0; o.actDur = 0; o.moving = false;
        // 手持道具：{n:'bottle',hand:-1|1,s:1}；null 表示空手
        o.prop = a.prop || null;
        return o;
      }),
      props: [],
      origin: { x: p.x, y: p.y },
      heroDir: p.dir || 1,
      baseCam: { x: g.cam.x, y: g.cam.y },
      battleOrigin: null,   // 记录在下方
      cam: { x: 0, y: 0 }, camFrom: { x: 0, y: 0 }, camTo: { x: 0, y: 0 },
      weather: null, fade: 0, clock: 0,
      // 场调：indoor 会把整屏压成暖褐暗场 + 中心灯烛光，室内戏才不像站在野地里
      tone: st.tone || '',
      // 纸底：默认透明，让没铺地面的段落（qixuan 山门 / yelang）继续用战斗地图当背景；
      // 自带地面的段落可以置 opaque:true（宣纸底）或 opaque:'#2a2622'（指定底色，
      // 室内暗场用），把底下的战斗地图彻底盖掉。
      opaque: st.opaque === true ? true : (typeof st.opaque === 'string' ? st.opaque : false),
      // 实色地面（floor 室内石砖 / paved 青砖广场）会整块盖住主画布画的主角，
      // 只留一个淡影 —— 凡是铺了实色地面的段落，韩立都交回本层自己画。
      drawHero: !!(st.tone || (st.zones || []).some(function (z) {
        return z.kind === 'floor' || z.kind === 'paved' || z.kind === 'ground';
      })),
      i: 0, stepT: 0, active: true, finished: null,
      onDone: onDone || null,
      replay: !!opts.replay,
      duel: null,
      view: null
    };
    // 剧情图接战：记下这局开演原点（同图重进会刷新），战斗背板用同一坐标系
    battleOrigin[mapId] = { x: P.origin.x, y: P.origin.y };
    g.state = 'dialog';
    if (P.drawHero) g.hideHero = true;
    // 地上不留战斗残留：灵石 / 灵草 / 掉落物都不该出现在小人剧情里
    g.storyClean = true;
    // 进图那一刻掉落物的飘字（「于夜花」之类）也一并掐掉 —— 它是 DOM 之上的浮字，
    // 剧情层盖不住它，实拍里就这么悬在药案前。
    if (g.texts) g.texts.length = 0;
    g.camLag = null; g.shake = 0; g.flash = 0;
    g.dialogLines = null; g.dialogEnd = null; g.dialogId = null; g.dialogIdx = 0;
    g.dialogSynced = false; g.dialogIsChoice = false;
    if (!mount()) { P.active = false; if (onDone) onDone('nomount'); return false; }
    applyHero(); applyCam(); draw();
    nextQueued = false; lastT = 0;
    enterStep(0);
    raf = requestAnimationFrame(frame);
    return true;
  }

  function replay(mapId, onDone) {
    return start(mapId, (window.MAP_STORIES || {})[mapId] || [], onDone, { replay: true });
  }

  function state() {
    if (!P || !P.active) return { active: false, mapId: null, step: 0, total: 0 };
    var a = actor('hanli') || {};
    var g = G();
    return {
      active: true,
      mapId: P.mapId,
      replay: !!P.replay,
      step: P.i + 1,
      total: P.steps.length,
      kind: (P.steps[P.i] || {}).t || null,
      label: (P.steps[P.i] || {}).label || '',
      hero: { x: +(a.x || 0).toFixed(1), y: +(a.y || 0).toFixed(1), dir: a.dir || 1 },
      zhangtie: (function () { var z = actor('zhangtie'); return z ? { x: +z.x.toFixed(1), y: +z.y.toFixed(1) } : null; })(),
      stepT: +P.stepT.toFixed(2),
      cam: { x: Math.round(P.cam.x), y: Math.round(P.cam.y) },
      gameCam: g ? { x: Math.round(g.cam.x), y: Math.round(g.cam.y) } : null,
      weather: P.weather ? P.weather.kind : null,
      speed: +speedAt(a.x || 0, a.y || 0).toFixed(3),
      zones: P.zones.length,
      blockers: P.zones.filter(function (z) { return !!z.block; }).length,
      fade: +P.fade.toFixed(3),
      gameState: g ? g.state : null,
      finished: P.finished
    };
  }

  window.addEventListener('resize', function () { if (P && P.active) resize(); });

  // 临时验收入口：index.html?demo=combat
  // 只在这条查询串下自动进图并播原型，不写进任何正式剧情链路。
  (function () {
    var q = null;
    try { q = new URLSearchParams(location.search); } catch (e) {}
    if (!q || q.get('demo') !== 'combat') return;
    var tries = 0, entered = false;
    function boot() {
      var f = window.__FR, g = f && f.G;
      // 标题页 G.player 可能还没立起来，不能拿它当就绪判据；先进图，再等人。
      if (!f || typeof f.enterMap !== 'function') { if (tries++ < 120) setTimeout(boot, 100); return; }
      if (!entered) {
        entered = true;
        // 自动化/预览环境下 navigator.webdriver 会把进图序章分流到 DOM 对白；
        // 临时验收入口强制走剧情层，stop() 才能把序章一起收干净。
        if (window.StoryStage) window.StoryStage.force = true;
        f.enterMap('qixuan', 'easy');
        setTimeout(boot, 450);
        return;
      }
      if (!g || !g.player) { if (tries++ < 120) setTimeout(boot, 100); return; }
      if (P && P.active) stop();
      g.state = 'play';
      start('combat_demo', [], null, {});
    }
    setTimeout(boot, 250);
  })();

  window.StoryStage = API;
})();
